/**
 * Session policy: which room a hello lands in, and what happens to its seat afterwards.
 *
 * - Room codes are six characters of `ROOM_CODE_ALPHABET`. Every room has a mode, fixed when it
 *   opens.
 * - Quick Play joins the public room of the requested mode with the most people that has space
 *   (the oldest on a tie), or opens a public room in that mode. With no mode requested any mode
 *   will do, and a new room gets `defaultMode`. Only when no room can be opened does a requested
 *   mode give way: Quick Play then takes the fullest public room of any mode with space.
 * - `create` opens a room of the hello's mode (`defaultMode` if it names none), public or private;
 *   `room` joins by code.
 * - Room slots (`maxRooms`) are shared out so that no one address can lock everyone out. Refusals
 *   close with 4008.
 *   - An address (`ipKey`: IPv4 as is, IPv6 by /64) may have at most `maxRoomsPerIp` open rooms
 *     that it created, public or private, and at most `maxPrivateRoomsPerIp` of them private. A
 *     room counts until it closes. Rooms that Quick Play opens count for no one: Quick Play fills
 *     a room with space before it opens one, so it can't stack them.
 *   - A private room is refused if opening it would leave fewer than `publicRoomReserve` free
 *     slots. Empty rooms count as free, since one is closed whenever its slot is needed.
 *   - A public room that finds every slot taken closes an empty room, or else reclaims the private
 *     room that has had at most one person in it for longest, once that has lasted
 *     `lonelyRoomMs` (5 minutes); that person gets 4005, so the client offers Quick Play. Private
 *     rooms never reclaim.
 * - An address may hold at most `maxSeatsPerIp` seats across all rooms, connected or held for a
 *   resume, so one address can't fill the server; another join, Quick Play or create is refused
 *   with 4008 'seat limit'. A resume or takeover is never refused, and counts the seat for the
 *   address it came from. Restored seats count for no address until they are resumed.
 * - Every seat has a resume token, rotated on each welcome. A valid token always wins over the
 *   hello's `join`: it takes the seat back, and if another socket still holds the seat, that
 *   socket is closed with 4001 (takeover).
 * - A seat keeps its last 8 retired tokens until it is freed, so a tab that comes back with a
 *   token from before the seat's last welcome can't open a second seat. If a socket holds the
 *   seat and has spoken since its welcome (a tab playing there), the newcomer is refused with
 *   4001; otherwise the newcomer takes the seat back, as after a lost welcome.
 * - A dropped seat is held for 30 s, then freed.
 * - A connected seat that is away, or sends no commands, for the away timeout is closed with 4006
 *   and freed.
 * - A room with nobody in it closes after 60 s.
 * - Restarts: `save` hands every room with people in it to the state file, on drain and every
 *   few seconds for the autosave (statefile.ts), and `restore` opens them again in the next
 *   process, with the same codes, and holds every saved seat for 60 s (`RESTORE_HOLD_MS`) under
 *   its saved token. Restored rooms count for no address, since addresses aren't saved. The
 *   autosave leaves a restored room out until someone comes back to it or joins it, so a room
 *   that crashes the server isn't brought back by every restart.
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
  type MatchMode,
  normalizeRoomCode,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  SEAT_HOLD_MS,
  type WireCommand,
} from '@folktown/shared/net';
import { TICK_RATE } from '@folktown/sim/saltline';
import type {
  ClientLink,
  RoomFactory,
  RoomHandle,
  RoomInfo,
  SavedRoom,
  SavedSeat,
  StepTimes,
} from './contracts.ts';
import { ipKey } from './ip.ts';
import { type Logger, plural } from './log.ts';
import type { Metrics } from './metrics.ts';
import { STATE_FILE_MAX_AGE_MS } from './statefile.ts';

/** An empty room closes this long after the last person leaves. */
export const EMPTY_ROOM_MS = 60_000;
/**
 * A restored seat is held this long from the restore. The client keeps retrying for about 90 s
 * after a drain's 1012 (26 attempts) and for 20 to 40 s after a crash (10 attempts), so a client
 * that is still trying is back long before the hold ends.
 */
export const RESTORE_HOLD_MS = 60_000;
/**
 * A private room that has had at most one person in it this long may be closed when a public
 * room needs its slot.
 */
export const LONELY_ROOM_MS = 5 * 60_000;
/**
 * Retired resume tokens a seat keeps, the newest. A tab's token is at most a few welcomes old:
 * each welcome rotates it, and a tab that has lost its link stops retrying after about 90 s.
 */
export const RETIRED_TOKENS_PER_SEAT = 8;
/** Default `RoomsOptions.maxRoomsPerIp` (env `MAX_ROOMS_PER_IP`). */
export const DEFAULT_MAX_ROOMS_PER_IP = 4;
/** Default `RoomsOptions.maxPrivateRoomsPerIp` (env `MAX_PRIVATE_ROOMS_PER_IP`). */
export const DEFAULT_MAX_PRIVATE_ROOMS_PER_IP = 3;
/** Default `RoomsOptions.publicRoomReserve` (env `PUBLIC_ROOM_RESERVE`). */
export const DEFAULT_PUBLIC_ROOM_RESERVE = 2;
/** Default `RoomsOptions.defaultMode` (env `DEFAULT_MODE`). */
export const DEFAULT_MATCH_MODE: MatchMode = 'tdm';

export interface RoomsOptions {
  factory: RoomFactory;
  log: Logger;
  metrics?: Metrics;
  /** Most rooms at once. */
  maxRooms: number;
  /**
   * Open rooms one address may have created, public or private. Default 4; 0 allows no creates,
   * while Quick Play still works.
   */
  maxRoomsPerIp?: number;
  /** Open private rooms one address may have created. Default 3; 0 turns private rooms off. */
  maxPrivateRoomsPerIp?: number;
  /** Free room slots a new private room must leave for public rooms. Default 2. */
  publicRoomReserve?: number;
  /**
   * Seats one address may hold across all rooms, connected or held for a resume. Default no
   * limit; the server passes `MAX_SEATS_PER_IP`.
   */
  maxSeatsPerIp?: number;
  /**
   * The mode of a room that Quick Play or `create` opens for a hello that names no mode. Default
   * 'tdm'.
   */
  defaultMode?: MatchMode;
  /** Bot fill target passed to each room. */
  botFill: number;
  /** Monotonic milliseconds. Default `performance.now`. */
  now?: () => number;
  awayTimeoutMs?: number;
  seatHoldMs?: number;
  emptyRoomMs?: number;
  /** Default `LONELY_ROOM_MS`. */
  lonelyRoomMs?: number;
  /** Default `RESTORE_HOLD_MS`. */
  restoreHoldMs?: number;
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

/** What `Rooms.restore` did. */
export interface RestoreSummary {
  /** Rooms opened again. */
  readonly rooms: number;
  /** Seats held in them for a resume. */
  readonly seats: number;
  /** Saved rooms left out: no room slot, a code or token already in use, or the room threw. */
  readonly skipped: number;
}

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
  readonly mode: MatchMode;
  /** The seed the room was made with (u32), for the state file. */
  readonly seed: number;
  /**
   * The `ipKey` of the address whose `create` opened the room; null if Quick Play opened it, or
   * it was restored.
   */
  readonly creator: string | null;
  readonly seats: Map<number, SeatRecord>;
  /** When the last person left, or null while anyone is seated. */
  emptySince: number | null;
  /** Since when the room has had at most one person in it, or null while it has more. */
  lonelySince: number | null;
  /**
   * Restored, and nobody has come back to it or joined it since: the autosave leaves it out
   * (`save` with `periodic`), so a room that crashes the server isn't restored on every start.
   */
  unclaimed: boolean;
  /** The autosave has logged that this room couldn't be saved whole; it says so only once. */
  saveTrouble: boolean;
}

interface SeatRecord {
  readonly entry: RoomEntry;
  readonly slot: number;
  token: string;
  /** Tokens from before the last welcomes, oldest first, until the seat is freed. */
  readonly retired: string[];
  /** Null while the seat is held after a drop. */
  link: ClientLink | null;
  /**
   * The `ipKey` of the address that took the seat or last resumed it, which `maxSeatsPerIp`
   * counts it under. Unset on a restored seat until it is resumed.
   */
  key?: string;
  /** The link has sent commands, `away` or `back` since its welcome. */
  heard: boolean;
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
    this.rec.heard = true;
    this.rec.lastActive = this.rooms.now();
    this.room.commands(this.rec.slot, cmds, count);
  }

  away(): void {
    if (!this.current) return;
    this.rec.heard = true;
    if (this.rec.away) return;
    this.rec.away = true;
    this.rec.awaySince = this.rooms.now();
    this.room.setAway(this.rec.slot, true);
  }

  back(): void {
    if (!this.current) return;
    this.rec.heard = true;
    if (!this.rec.away) return;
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
  private readonly maxRoomsPerIp: number;
  private readonly maxPrivateRoomsPerIp: number;
  private readonly publicRoomReserve: number;
  private readonly maxSeatsPerIp: number;
  private readonly defaultMode: MatchMode;
  private readonly botFill: number;
  private readonly awayTimeoutMs: number;
  private readonly seatHoldMs: number;
  private readonly emptyRoomMs: number;
  private readonly lonelyRoomMs: number;
  private readonly restoreHoldMs: number;
  private readonly randomInt: (max: number) => number;
  private readonly randomToken: () => string;
  /** By code, oldest first. */
  private readonly rooms = new Map<string, RoomEntry>();
  private readonly tokens = new Map<string, SeatRecord>();
  /** The retired tokens (`SeatRecord.retired`) of every seat in a room. */
  private readonly retired = new Map<string, SeatRecord>();
  private isDraining = false;
  /** Where the last `step`'s room steps spent their time, summed over the rooms. */
  readonly stepTimes: StepTimes = { bots: 0, sim: 0, snapshots: 0, sends: 0 };

  constructor(options: RoomsOptions) {
    this.factory = options.factory;
    this.log = options.log;
    this.metrics = options.metrics;
    this.maxRooms = options.maxRooms;
    this.maxRoomsPerIp = options.maxRoomsPerIp ?? DEFAULT_MAX_ROOMS_PER_IP;
    this.maxPrivateRoomsPerIp = options.maxPrivateRoomsPerIp ?? DEFAULT_MAX_PRIVATE_ROOMS_PER_IP;
    this.publicRoomReserve = options.publicRoomReserve ?? DEFAULT_PUBLIC_ROOM_RESERVE;
    this.maxSeatsPerIp = options.maxSeatsPerIp ?? Number.POSITIVE_INFINITY;
    this.defaultMode = options.defaultMode ?? DEFAULT_MATCH_MODE;
    this.botFill = options.botFill;
    this.now = options.now ?? (() => performance.now());
    this.awayTimeoutMs = options.awayTimeoutMs ?? AWAY_TIMEOUT_MS;
    this.seatHoldMs = options.seatHoldMs ?? SEAT_HOLD_MS;
    this.emptyRoomMs = options.emptyRoomMs ?? EMPTY_ROOM_MS;
    this.lonelyRoomMs = options.lonelyRoomMs ?? LONELY_ROOM_MS;
    this.restoreHoldMs = options.restoreHoldMs ?? RESTORE_HOLD_MS;
    this.randomInt = options.randomInt ?? ((max) => randomInt(max));
    this.randomToken = options.randomToken ?? (() => randomBytes(18).toString('base64url'));
  }

  get draining(): boolean {
    return this.isDraining;
  }

  /** Seats a hello: resumes its token's seat, or joins as `params.join` asks. */
  join(link: ClientLink, params: JoinParams): JoinResult {
    if (this.isDraining) return fail(CloseCode.SERVER_RESTART, 'server restarting', 'draining');
    if (params.resume !== null) {
      const held = this.tokens.get(params.resume);
      if (held) return this.resume(held, link);
      const old = this.retired.get(params.resume);
      if (old) {
        // A token from before the seat's last welcome: another tab has taken the seat over, or
        // this tab's welcome was lost. A socket that has spoken since its welcome is a tab
        // playing in the seat, and keeps it.
        if (old.link !== null && old.heard) {
          return fail(CloseCode.TAKEOVER, 'taken over', 'retired-token');
        }
        return this.resume(old, link);
      }
    }
    const join = params.join;
    // Everything below takes a new seat; a resume above never counts against the limit.
    const key = ipKey(link.address);
    if (this.seatsHeldBy(key) >= this.maxSeatsPerIp) {
      return fail(CloseCode.SERVER_FULL, 'seat limit', 'seat-limit');
    }
    if (join.kind === 'room') {
      const code = normalizeRoomCode(join.code);
      const entry = code === null ? undefined : this.rooms.get(code);
      if (!entry) return fail(CloseCode.ROOM_NOT_FOUND, 'room not found', 'room-not-found');
      if (!entry.room.hasSpace()) return fail(CloseCode.ROOM_FULL, 'room full', 'room-full');
      return this.seat(entry, link, params.name);
    }
    if (join.kind === 'quick') return this.quickPlay(link, params.name, join.mode ?? null);
    if (this.roomsCreatedBy(key, false) >= this.maxRoomsPerIp) {
      return fail(CloseCode.SERVER_FULL, 'room limit', 'room-limit');
    }
    if (join.private) {
      if (this.roomsCreatedBy(key, true) >= this.maxPrivateRoomsPerIp) {
        return fail(CloseCode.SERVER_FULL, 'private room limit', 'private-room-limit');
      }
      if (this.freeSlots() - 1 < this.publicRoomReserve) {
        return fail(CloseCode.SERVER_FULL, 'private rooms full', 'private-rooms-full');
      }
    }
    const created = this.openRoom(join.private, join.mode ?? this.defaultMode, key);
    if (!created) return fail(CloseCode.SERVER_FULL, 'server full', 'rooms-full');
    return this.seat(created, link, params.name);
  }

  /** Steps every room, then applies the hold, away and empty-room timers. */
  step(): void {
    const times = this.stepTimes;
    times.bots = 0;
    times.sim = 0;
    times.snapshots = 0;
    times.sends = 0;
    for (const entry of [...this.rooms.values()]) {
      try {
        entry.room.step(times);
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

  /**
   * Every room with people in it, for the state file: rooms.ts's part (code, privacy, mode, seed)
   * and the room's own (`RoomHandle.save`), with the tokens rooms.ts holds. A room whose `save`
   * throws is left out, with a log line. The drain calls it before `drain`. The autosave calls it
   * every second with `periodic`, which leaves out restored rooms nobody has come back to
   * (`RoomEntry.unclaimed`) and logs each room's trouble only once.
   */
  save(options: { readonly periodic?: boolean } = {}): SavedRoom[] {
    const periodic = options.periodic ?? false;
    const out: SavedRoom[] = [];
    for (const entry of this.rooms.values()) {
      if (entry.seats.size === 0 || (periodic && entry.unclaimed)) continue;
      // A drain logs every problem; the autosave, a room's first.
      const quiet = periodic && entry.saveTrouble;
      try {
        const state = entry.room.save();
        const seats: SavedSeat[] = [];
        for (const seat of state.seats) {
          const rec = entry.seats.get(seat.slot);
          if (rec) seats.push({ ...seat, token: rec.token });
        }
        if (seats.length < entry.seats.size) {
          if (!quiet) {
            this.log.warn(`room ${entry.code} saved ${seats.length} of ${entry.seats.size} seats`);
          }
          if (periodic) entry.saveTrouble = true;
        }
        if (seats.length === 0) continue;
        out.push({
          code: entry.code,
          isPrivate: entry.room.isPrivate,
          mode: entry.mode,
          seed: entry.seed,
          tick: state.tick,
          match: state.match,
          seats,
        });
      } catch (err) {
        if (!quiet) this.log.error(`room ${entry.code} wasn't saved: ${errorText(err)}`);
        if (periodic) entry.saveTrouble = true;
      }
    }
    return out;
  }

  /**
   * Opens the saved rooms again, with their codes, and holds every saved seat for
   * `restoreHoldMs` under its saved token, so the clients resume as after any drop. Each room
   * carries on from its saved tick plus the ticks in `elapsedMs` (wall-clock time since the save,
   * at most `STATE_FILE_MAX_AGE_MS`), so to the clients it looks as if it had kept stepping. A
   * saved room is left out, with a log line, when no room slot is free, its code or a token is
   * already in use, or the factory throws or doesn't seat everyone. Call it before handling any
   * connection.
   */
  restore(saved: readonly SavedRoom[], elapsedMs: number): RestoreSummary {
    const elapsed = Math.min(Math.max(elapsedMs, 0), STATE_FILE_MAX_AGE_MS);
    const ticks = Math.round((elapsed * TICK_RATE) / 1000);
    let rooms = 0;
    let seats = 0;
    let skipped = 0;
    for (const s of saved) {
      const why = this.restoreRoom(s, ticks);
      if (why === null) {
        rooms++;
        seats += s.seats.length;
      } else {
        skipped++;
        this.log.warn(`room ${s.code} not restored: ${why}`);
      }
    }
    return { rooms, seats, skipped };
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

  private quickPlay(link: ClientLink, name: string, mode: MatchMode | null): JoinResult {
    const entry = this.quickPlayRoom(mode);
    if (entry) {
      const result = this.seat(entry, link, name);
      if (result.ok || result.code !== CloseCode.ROOM_FULL) return result;
    }
    const created = this.openRoom(false, mode ?? this.defaultMode, null);
    if (created) return this.seat(created, link, name);
    // No slot for a room of the requested mode: any mode will do.
    const other = mode === null ? undefined : this.quickPlayRoom(null);
    if (other) {
      const result = this.seat(other, link, name);
      if (result.ok || result.code !== CloseCode.ROOM_FULL) return result;
    }
    return fail(CloseCode.SERVER_FULL, 'server full', 'rooms-full');
  }

  /** The public room with space and the most people, of `mode` (any mode for null). */
  private quickPlayRoom(mode: MatchMode | null): RoomEntry | undefined {
    let best: RoomEntry | undefined;
    let bestHumans = -1;
    for (const entry of this.rooms.values()) {
      if (entry.room.isPrivate || (mode !== null && entry.mode !== mode)) continue;
      if (!entry.room.hasSpace()) continue;
      const humans = entry.room.humanCount();
      if (humans > bestHumans) {
        best = entry;
        bestHumans = humans;
      }
    }
    return best;
  }

  /** Open rooms that `creator` created; only the private ones if `privateOnly`. */
  private roomsCreatedBy(creator: string, privateOnly: boolean): number {
    let n = 0;
    for (const entry of this.rooms.values()) {
      if (entry.creator === creator && (entry.room.isPrivate || !privateOnly)) n++;
    }
    return n;
  }

  /** Seats counted under `key`: connected, or held and not yet past their hold. */
  private seatsHeldBy(key: string): number {
    const now = this.now();
    let n = 0;
    for (const entry of this.rooms.values()) {
      for (const rec of entry.seats.values()) {
        if (rec.key === key && (rec.link !== null || now < rec.heldUntil)) n++;
      }
    }
    return n;
  }

  /** Room slots a new room could take without closing an occupied room. */
  private freeSlots(): number {
    let empty = 0;
    for (const entry of this.rooms.values()) if (entry.seats.size === 0) empty++;
    return this.maxRooms - this.rooms.size + empty;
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
      if (!this.tokenInUse(token)) return token;
    }
  }

  /** A seat's token now, or one of its retired tokens. */
  private tokenInUse(token: string): boolean {
    return this.tokens.has(token) || this.retired.has(token);
  }

  /**
   * Opens a room, or returns null when every slot is taken. At the cap it first closes the room
   * that has been empty longest; a public room may then reclaim a lonely private room.
   */
  private openRoom(isPrivate: boolean, mode: MatchMode, creator: string | null): RoomEntry | null {
    if (this.rooms.size >= this.maxRooms && !this.closeEmptyRoom()) {
      if (isPrivate || !this.reclaimLonelyRoom()) return null;
    }
    const code = this.newCode();
    const seed = this.randomInt(0x1_0000_0000) >>> 0;
    const room = this.factory({
      code,
      isPrivate,
      mode,
      botFill: this.botFill,
      seed,
      now: this.now,
      log: this.log,
    });
    const now = this.now();
    const entry: RoomEntry = {
      room,
      code,
      mode,
      seed,
      creator,
      seats: new Map(),
      emptySince: now,
      lonelySince: now,
      unclaimed: false,
      saveTrouble: false,
    };
    this.rooms.set(code, entry);
    this.log.info(`room ${code} opened (${isPrivate ? 'private' : 'public'} ${mode})`);
    return entry;
  }

  /** Closes the room that has been empty longest; false if no room is empty. */
  private closeEmptyRoom(): boolean {
    let oldest: RoomEntry | undefined;
    for (const entry of this.rooms.values()) {
      if (entry.seats.size > 0 || entry.emptySince === null) continue;
      if (oldest === undefined || entry.emptySince < (oldest.emptySince as number)) oldest = entry;
    }
    if (!oldest) return false;
    this.close(oldest, CloseCode.NORMAL, 'room closed');
    return true;
  }

  /**
   * Closes the private room that has had at most one person in it for longest, if that has
   * lasted `lonelyRoomMs`; false if there is none.
   */
  private reclaimLonelyRoom(): boolean {
    const now = this.now();
    let oldest: RoomEntry | undefined;
    for (const entry of this.rooms.values()) {
      const since = entry.lonelySince;
      if (!entry.room.isPrivate || since === null || now - since < this.lonelyRoomMs) continue;
      if (oldest === undefined || since < (oldest.lonelySince as number)) oldest = entry;
    }
    if (!oldest) return false;
    this.metrics?.roomReclaimed();
    // 4005, as for a room that has gone: the client offers Quick Play.
    this.close(oldest, CloseCode.ROOM_NOT_FOUND, 'room reclaimed');
    return true;
  }

  /** Opens one saved room and holds its seats; returns why it can't, or null. */
  private restoreRoom(s: SavedRoom, ticks: number): string | null {
    if (this.rooms.size >= this.maxRooms) return 'every room slot is taken';
    if (this.rooms.has(s.code)) return 'its code is in use';
    if (s.seats.some((seat) => this.tokenInUse(seat.token))) return 'a token is in use';
    let room: RoomHandle;
    try {
      room = this.factory({
        code: s.code,
        isPrivate: s.isPrivate,
        mode: s.mode,
        botFill: this.botFill,
        seed: s.seed,
        now: this.now,
        log: this.log,
        restore: { tick: (s.tick + ticks) >>> 0, match: s.match, seats: s.seats },
      });
    } catch (err) {
      return err instanceof Error ? err.message : String(err);
    }
    // Counted before `dispose`, which empties every seat.
    const seated = room.humanCount();
    if (seated !== s.seats.length) {
      try {
        room.dispose();
      } catch (err) {
        this.log.error(`room ${s.code}: dispose failed: ${errorText(err)}`);
      }
      return `the room seated ${seated} of ${s.seats.length} people`;
    }
    const now = this.now();
    const entry: RoomEntry = {
      room,
      code: s.code,
      mode: s.mode,
      seed: s.seed,
      creator: null,
      seats: new Map(),
      emptySince: now,
      lonelySince: now,
      unclaimed: true,
      saveTrouble: false,
    };
    for (const seat of s.seats) {
      const rec: SeatRecord = {
        entry,
        slot: seat.slot,
        token: seat.token,
        retired: [],
        link: null,
        heard: false,
        session: null,
        heldUntil: now + this.restoreHoldMs,
        away: false,
        awaySince: 0,
        lastActive: now,
      };
      entry.seats.set(seat.slot, rec);
      this.tokens.set(seat.token, rec);
    }
    this.occupancy(entry, now);
    this.rooms.set(s.code, entry);
    this.log.info(
      `room ${s.code} restored (${s.isPrivate ? 'private' : 'public'} ${s.mode}, ` +
        `${s.match.phase}, ${plural(s.seats.length, 'seat')} held)`,
    );
    return null;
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
      retired: [],
      link,
      key: ipKey(link.address),
      heard: false,
      session: null,
      heldUntil: 0,
      away: false,
      awaySince: 0,
      lastActive: now,
    };
    const session = new SeatSession(this, rec);
    rec.session = session;
    entry.seats.set(slot, rec);
    entry.unclaimed = false;
    this.occupancy(entry, now);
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
    this.retire(rec);
    rec.token = this.newToken();
    this.tokens.set(rec.token, rec);
    rec.link = link;
    rec.key = ipKey(link.address);
    rec.heard = false;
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
    entry.unclaimed = false;
    return { ok: true, session };
  }

  /** Moves the seat's token to its retired ones, keeping the newest `RETIRED_TOKENS_PER_SEAT`. */
  private retire(rec: SeatRecord): void {
    rec.retired.push(rec.token);
    this.retired.set(rec.token, rec);
    if (rec.retired.length > RETIRED_TOKENS_PER_SEAT) {
      const oldest = rec.retired.shift();
      if (oldest !== undefined) this.retired.delete(oldest);
    }
  }

  /** Drops the session and tokens; the room keeps the seat until `leaveRoom`. */
  private forget(rec: SeatRecord): void {
    rec.session = null;
    rec.link = null;
    this.tokens.delete(rec.token);
    for (const token of rec.retired) this.retired.delete(token);
    rec.retired.length = 0;
    rec.entry.seats.delete(rec.slot);
    this.occupancy(rec.entry, this.now());
  }

  /** Updates `emptySince` and `lonelySince` after a seat was taken or freed. */
  private occupancy(entry: RoomEntry, now: number): void {
    const people = entry.seats.size;
    if (people > 0) entry.emptySince = null;
    else entry.emptySince ??= now;
    if (people > 1) entry.lonelySince = null;
    else entry.lonelySince ??= now;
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
      if (entry.emptySince !== null && now - entry.emptySince >= this.emptyRoomMs) {
        this.close(entry, CloseCode.NORMAL, 'empty');
      }
    }
  }
}
