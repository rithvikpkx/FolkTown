/**
 * Session policy: which room a hello lands in, and what happens to its seat afterwards.
 *
 * - Room codes are six characters of `ROOM_CODE_ALPHABET`.
 * - Quick Play joins the public room with the most people that has space (the oldest on a tie),
 *   or starts a public room. `create` starts a room, public or private; `room` joins by code.
 * - Every seat has a resume token, rotated on each welcome. A valid token always wins over the
 *   hello's `join`: it takes the seat back, and if another socket still holds the seat, that
 *   socket is closed with 4001 (takeover).
 * - A dropped seat is held for 30 s, then freed.
 * - A connected seat that is away, or sends no commands, for the away timeout is closed with 4006
 *   and freed.
 * - A room with nobody in it closes after 60 s.
 *
 * Every room is stepped from `step()`, which the ticker calls 60 times a second; the timers above
 * are checked there too, against the injected clock. A room whose step throws is closed: its
 * sockets get 1011 and its seats are dropped.
 */
import { randomBytes, randomInt } from 'node:crypto';
import {
  AWAY_TIMEOUT_MS,
  CloseCode,
  type JoinRequest,
  normalizeRoomCode,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  SEAT_HOLD_MS,
  type WireCommand,
} from '@folktown/shared/net';
import type { ClientLink, RoomFactory, RoomHandle, RoomInfo } from './contracts.ts';
import { type Logger, plural } from './log.ts';
import type { Metrics } from './metrics.ts';

/** An empty room closes this long after the last person leaves. */
export const EMPTY_ROOM_MS = 60_000;

export interface RoomsOptions {
  factory: RoomFactory;
  log: Logger;
  metrics?: Metrics;
  /** Most rooms at once. */
  maxRooms: number;
  /** Bot fill target passed to each room. */
  botFill: number;
  /** Monotonic milliseconds. Default `performance.now`. */
  now?: () => number;
  awayTimeoutMs?: number;
  seatHoldMs?: number;
  emptyRoomMs?: number;
  /** A random integer in [0, max). Default `crypto.randomInt`. */
  randomInt?: (max: number) => number;
  /** A fresh resume token. Default 18 random bytes as base64url (24 characters). */
  randomToken?: () => string;
}

/** What a validated hello asks for. */
export interface JoinParams {
  join: JoinRequest;
  resume: string | null;
  /** The cleaned name, already accepted by `checkName`. */
  name: string;
}

/** A seated connection's handle on its seat. Calls after the seat is gone do nothing. */
export interface Session {
  readonly room: RoomHandle;
  readonly slot: number;
  /** The resume token this session was welcomed with. */
  readonly token: string;
  /** False once the seat was freed, taken over, or the socket dropped. */
  readonly current: boolean;
  /** New commands, as for `RoomHandle.commands`; they also reset the inactivity timer. */
  commands(cmds: readonly WireCommand[], count: number): void;
  away(): void;
  back(): void;
  /** A `leave`: frees the seat at once. The caller then closes the socket with 1000. */
  leave(): void;
  /** The socket closed or is being closed: the seat is held for a resume. */
  dropped(): void;
}

export type JoinResult =
  | { ok: true; session: Session }
  | { ok: false; code: number; reason: string; metric: string };

/** Accepts hellos. Implemented by `Rooms`; tests may fake it. */
export interface Lobby {
  join(link: ClientLink, params: JoinParams): JoinResult;
}

/** One room for `/metrics` and the console: the room's own info plus its sessions. */
export interface RoomSummary extends RoomInfo {
  connected: number;
  away: number;
  held: number;
}

interface RoomEntry {
  readonly room: RoomHandle;
  readonly code: string;
  readonly seats: Map<number, SeatRecord>;
  /** When the last person left, or null while anyone is seated. */
  emptySince: number | null;
}

interface SeatRecord {
  readonly entry: RoomEntry;
  readonly slot: number;
  token: string;
  /** Null while the seat is held after a drop. */
  link: ClientLink | null;
  session: SeatSession | null;
  heldUntil: number;
  away: boolean;
  awaySince: number;
  lastActive: number;
}

function fail(code: number, reason: string, metric: string): JoinResult {
  return { ok: false, code, reason, metric };
}

function errorText(err: unknown): string {
  return err instanceof Error ? (err.stack ?? err.message) : String(err);
}

class SeatSession implements Session {
  readonly token: string;
  private readonly rooms: Rooms;
  private readonly rec: SeatRecord;

  constructor(rooms: Rooms, rec: SeatRecord) {
    this.rooms = rooms;
    this.rec = rec;
    this.token = rec.token;
  }

  get room(): RoomHandle {
    return this.rec.entry.room;
  }

  get slot(): number {
    return this.rec.slot;
  }

  get current(): boolean {
    return this.rec.session === this;
  }

  commands(cmds: readonly WireCommand[], count: number): void {
    if (!this.current || count <= 0) return;
    this.rec.lastActive = this.rooms.now();
    this.room.commands(this.rec.slot, cmds, count);
  }

  away(): void {
    if (!this.current || this.rec.away) return;
    this.rec.away = true;
    this.rec.awaySince = this.rooms.now();
    this.room.setAway(this.rec.slot, true);
  }

  back(): void {
    if (!this.current || !this.rec.away) return;
    this.rec.away = false;
    this.rec.lastActive = this.rooms.now();
    this.room.setAway(this.rec.slot, false);
  }

  leave(): void {
    if (!this.current) return;
    this.rooms.free(this.rec);
  }

  dropped(): void {
    if (!this.current) return;
    this.rooms.hold(this.rec);
  }
}

export class Rooms implements Lobby {
  readonly now: () => number;
  private readonly factory: RoomFactory;
  private readonly log: Logger;
  private readonly metrics: Metrics | undefined;
  private readonly maxRooms: number;
  private readonly botFill: number;
  private readonly awayTimeoutMs: number;
  private readonly seatHoldMs: number;
  private readonly emptyRoomMs: number;
  private readonly randomInt: (max: number) => number;
  private readonly randomToken: () => string;
  /** By code, oldest first. */
  private readonly rooms = new Map<string, RoomEntry>();
  private readonly tokens = new Map<string, SeatRecord>();
  private isDraining = false;

  constructor(options: RoomsOptions) {
    this.factory = options.factory;
    this.log = options.log;
    this.metrics = options.metrics;
    this.maxRooms = options.maxRooms;
    this.botFill = options.botFill;
    this.now = options.now ?? (() => performance.now());
    this.awayTimeoutMs = options.awayTimeoutMs ?? AWAY_TIMEOUT_MS;
    this.seatHoldMs = options.seatHoldMs ?? SEAT_HOLD_MS;
    this.emptyRoomMs = options.emptyRoomMs ?? EMPTY_ROOM_MS;
    this.randomInt = options.randomInt ?? ((max) => randomInt(max));
    this.randomToken = options.randomToken ?? (() => randomBytes(18).toString('base64url'));
  }

  get draining(): boolean {
    return this.isDraining;
  }

  /** Seats a hello: resumes its token's seat, or joins as `params.join` asks. */
  join(link: ClientLink, params: JoinParams): JoinResult {
    if (this.isDraining) return fail(CloseCode.SERVER_RESTART, 'server restarting', 'draining');
    const held = params.resume === null ? undefined : this.tokens.get(params.resume);
    if (held) return this.resume(held, link);
    const join = params.join;
    if (join.kind === 'room') {
      const code = normalizeRoomCode(join.code);
      const entry = code === null ? undefined : this.rooms.get(code);
      if (!entry) return fail(CloseCode.ROOM_NOT_FOUND, 'room not found', 'room-not-found');
      if (!entry.room.hasSpace()) return fail(CloseCode.ROOM_FULL, 'room full', 'room-full');
      return this.seat(entry, link, params.name);
    }
    if (join.kind === 'quick') {
      const entry = this.quickPlayRoom();
      if (entry) {
        const result = this.seat(entry, link, params.name);
        if (result.ok || result.code !== CloseCode.ROOM_FULL) return result;
      }
    }
    const created = this.create(join.kind === 'create' && join.private);
    if (!created) return fail(CloseCode.SERVER_FULL, 'server full', 'rooms-full');
    return this.seat(created, link, params.name);
  }

  /** Steps every room, then applies the hold, away and empty-room timers. */
  step(): void {
    for (const entry of [...this.rooms.values()]) {
      try {
        entry.room.step();
      } catch (err) {
        this.log.error(`room ${entry.code} failed and was closed: ${errorText(err)}`);
        this.metrics?.roomError();
        this.close(entry, CloseCode.INTERNAL_ERROR, 'room error');
      }
    }
    this.housekeep();
  }

  roomCount(): number {
    return this.rooms.size;
  }

  /** People in rooms: connected, away or held. */
  playerCount(): number {
    return this.tokens.size;
  }

  describe(): RoomSummary[] {
    return [...this.rooms.values()].map((entry) => {
      let connected = 0;
      let away = 0;
      let held = 0;
      for (const rec of entry.seats.values()) {
        if (rec.link === null) held++;
        else if (rec.away) away++;
        else connected++;
      }
      return { ...entry.room.describe(), connected, away, held };
    });
  }

  /** One line per room, for the `rooms` console command. */
  describeLines(): string[] {
    return this.describe().map(
      (r) =>
        `${r.code} ${r.isPrivate ? 'private' : 'public'} ${r.mode} ${r.phase} ${r.arena} ` +
        `tick ${r.tick}: ${plural(r.humans, 'person', 'people')} (${r.connected} playing, ` +
        `${r.away} away, ${r.held} held), ${plural(r.bots, 'bot')}`,
    );
  }

  /** Stops new joins, closes every seated socket with 1012 and disposes every room. */
  drain(): void {
    this.isDraining = true;
    for (const entry of [...this.rooms.values()]) {
      this.close(entry, CloseCode.SERVER_RESTART, 'server restarting');
    }
  }

  // -------------------------------------------------------------------------------------------
  // Used by sessions

  /** Frees a seat now (a `leave`). */
  free(rec: SeatRecord): void {
    this.forget(rec);
    this.leaveRoom(rec);
  }

  /** The seat's socket dropped: hold the seat for a resume. */
  hold(rec: SeatRecord): void {
    rec.session = null;
    rec.link = null;
    rec.heldUntil = this.now() + this.seatHoldMs;
    rec.entry.room.detach(rec.slot);
  }

  // -------------------------------------------------------------------------------------------

  private quickPlayRoom(): RoomEntry | undefined {
    let best: RoomEntry | undefined;
    let bestHumans = -1;
    for (const entry of this.rooms.values()) {
      if (entry.room.isPrivate || !entry.room.hasSpace()) continue;
      const humans = entry.room.humanCount();
      if (humans > bestHumans) {
        best = entry;
        bestHumans = humans;
      }
    }
    return best;
  }

  private newCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        code += ROOM_CODE_ALPHABET[this.randomInt(ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
  }

  private newToken(): string {
    for (;;) {
      const token = this.randomToken();
      if (!this.tokens.has(token)) return token;
    }
  }

  /** A new room, or null at the room cap (after closing an empty room to make space). */
  private create(isPrivate: boolean): RoomEntry | null {
    if (this.rooms.size >= this.maxRooms) {
      const empty = [...this.rooms.values()].find((e) => e.seats.size === 0);
      if (!empty) return null;
      this.close(empty, CloseCode.NORMAL, 'room closed');
    }
    const code = this.newCode();
    const room = this.factory({
      code,
      isPrivate,
      botFill: this.botFill,
      seed: this.randomInt(0x1_0000_0000) >>> 0,
      now: this.now,
      log: this.log,
    });
    const entry: RoomEntry = { room, code, seats: new Map(), emptySince: this.now() };
    this.rooms.set(code, entry);
    this.log.info(`room ${code} opened (${isPrivate ? 'private' : 'public'})`);
    return entry;
  }

  private seat(entry: RoomEntry, link: ClientLink, name: string): JoinResult {
    const token = this.newToken();
    let slot: number;
    try {
      slot = entry.room.join(link, { name, token });
    } catch (err) {
      this.log.error(`room ${entry.code}: join failed: ${errorText(err)}`);
      return fail(CloseCode.INTERNAL_ERROR, 'join failed', 'join-error');
    }
    if (slot < 0) return fail(CloseCode.ROOM_FULL, 'room full', 'room-full');
    const now = this.now();
    const rec: SeatRecord = {
      entry,
      slot,
      token,
      link,
      session: null,
      heldUntil: 0,
      away: false,
      awaySince: 0,
      lastActive: now,
    };
    const session = new SeatSession(this, rec);
    rec.session = session;
    entry.seats.set(slot, rec);
    entry.emptySince = null;
    this.tokens.set(token, rec);
    return { ok: true, session };
  }

  private resume(rec: SeatRecord, link: ClientLink): JoinResult {
    const entry = rec.entry;
    const old = rec.link;
    if (old !== null) {
      // Takeover: the seat is still connected elsewhere.
      rec.session = null;
      old.close(CloseCode.TAKEOVER, 'taken over');
      entry.room.detach(rec.slot);
    }
    this.tokens.delete(rec.token);
    rec.token = this.newToken();
    this.tokens.set(rec.token, rec);
    rec.link = link;
    rec.away = false;
    rec.lastActive = this.now();
    const session = new SeatSession(this, rec);
    rec.session = session;
    try {
      entry.room.reattach(rec.slot, link, rec.token);
    } catch (err) {
      this.log.error(`room ${entry.code}: resume failed: ${errorText(err)}`);
      this.free(rec);
      return fail(CloseCode.INTERNAL_ERROR, 'resume failed', 'join-error');
    }
    return { ok: true, session };
  }

  /** Drops the session and token; the room keeps the seat until `leaveRoom`. */
  private forget(rec: SeatRecord): void {
    rec.session = null;
    rec.link = null;
    this.tokens.delete(rec.token);
    rec.entry.seats.delete(rec.slot);
    if (rec.entry.seats.size === 0) rec.entry.emptySince = this.now();
  }

  private leaveRoom(rec: SeatRecord): void {
    try {
      rec.entry.room.leave(rec.slot);
    } catch (err) {
      this.log.error(`room ${rec.entry.code}: leave failed: ${errorText(err)}`);
    }
  }

  /** Closes a room: its sockets get `code`, its seats and tokens go, and it is disposed. */
  private close(entry: RoomEntry, code: number, reason: string): void {
    this.rooms.delete(entry.code);
    for (const rec of [...entry.seats.values()]) {
      const link = rec.link;
      this.forget(rec);
      link?.close(code, reason);
    }
    try {
      entry.room.dispose();
    } catch (err) {
      this.log.error(`room ${entry.code}: dispose failed: ${errorText(err)}`);
    }
    this.log.info(`room ${entry.code} closed (${reason})`);
  }

  private housekeep(): void {
    const now = this.now();
    for (const entry of [...this.rooms.values()]) {
      for (const rec of [...entry.seats.values()]) {
        if (rec.link === null) {
          if (now >= rec.heldUntil) this.free(rec);
          continue;
        }
        const idleSince = rec.away ? rec.awaySince : rec.lastActive;
        if (now - idleSince >= this.awayTimeoutMs) {
          const link = rec.link;
          this.free(rec);
          link.close(CloseCode.AWAY_TOO_LONG, 'away too long');
        }
      }
      if (entry.seats.size > 0) {
        entry.emptySince = null;
      } else if (entry.emptySince === null) {
        entry.emptySince = now;
      } else if (now - entry.emptySince >= this.emptyRoomMs) {
        this.close(entry, CloseCode.NORMAL, 'empty');
      }
    }
  }
}
