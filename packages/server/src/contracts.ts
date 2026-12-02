/**
 * The seam between the network layer (server.ts, connection.ts, rooms.ts) and the simulation
 * (room.ts): what a room may do to a connection (`ClientLink`), what rooms.ts needs from a room
 * (`RoomHandle`), and how rooms are made (`RoomFactory`).
 *
 * Who does what:
 * - connection.ts checks the hello (protocol, build, world hash, name), decodes frames, drops
 *   command seqs it has already passed on, applies the rate limits and answers pings itself.
 * - rooms.ts owns session policy: room codes, Quick Play, private rooms, resume tokens and the
 *   30 s seat hold, takeover (4001), the away timeout (4006), closing empty rooms after 60 s,
 *   and stepping every room on the shared ticker.
 * - The room owns the match: seats, bots, the sim, welcome/roster/match messages and snapshots.
 *
 * Every call happens on the one Node thread. Joins, commands and controls arrive between steps.
 * The bottom of the file holds a stub room for tests and for running the server without the sim.
 */
import type { MatchMode } from '@folktown/shared';
import {
  createSnapshot,
  dedupeName,
  encodeServerMessage,
  encodeSnapshot,
  MAX_PLAYERS,
  type MatchInfo,
  type MatchPhase,
  PROTOCOL_VERSION,
  type RosterEntry,
  type ServerMessage,
  SNAPSHOT_INTERVAL_TICKS,
  type WireCommand,
  Writer,
} from '@folktown/shared/net';
import type { Logger } from './log.ts';

// ---------------------------------------------------------------------------------------------
// Connections

/**
 * A room skips a client's snapshot while more than this many bytes wait in its socket, and
 * carries that snapshot's events over to the next one.
 */
export const SNAPSHOT_SKIP_BYTES = 64 * 1024;

/**
 * A link whose socket holds more than this many unsent bytes is cut (the client sees 1006 and
 * resumes with its token): it has stopped reading.
 */
export const LINK_MAX_BUFFERED_BYTES = 1024 * 1024;

/** One client connection, as a room sees it. Implemented by connection.ts. */
export interface ClientLink {
  /** Unique per connection for the life of the process (1, 2, 3, …). For logs. */
  readonly id: number;
  /** The client's address after trusted-proxy resolution. For logs only. */
  readonly address: string;
  /** False once the socket is closing or closed. Sends on a closed link do nothing. */
  readonly open: boolean;
  /** Bytes queued in the socket but not yet sent. See `SNAPSHOT_SKIP_BYTES`. */
  readonly bufferedAmount: number;
  /**
   * Sends one binary frame. Copies `bytes` first, so a `Writer`'s output view can be passed and
   * the writer reused at once.
   */
  sendBinary(bytes: Uint8Array): void;
  /**
   * Sends one text frame, encoded and checked with `encodeServerMessage`. Throws `CodecError`
   * for an invalid message (a bug in the caller).
   */
  sendJson(message: ServerMessage): void;
  /**
   * Sends one text frame that is already `encodeServerMessage` output: a broadcast is encoded
   * once and sent to every link.
   */
  sendText(text: string): void;
  /** Closes the socket with a WebSocket close code. Idempotent. */
  close(code: number, reason?: string): void;
}

// ---------------------------------------------------------------------------------------------
// Rooms

/** A person rooms.ts wants seated. */
export interface SeatRequest {
  /**
   * The name from the hello, cleaned and already accepted by `checkName`. The room makes it
   * unique among its players with `dedupeName`.
   */
  readonly name: string;
  /** The seat's resume token, for `welcome.resume`. */
  readonly token: string;
}

/** One room, for `/metrics`, the `rooms` console command and logs. */
export interface RoomInfo {
  readonly code: string;
  readonly isPrivate: boolean;
  readonly mode: MatchMode;
  readonly phase: MatchPhase;
  readonly arena: string;
  /** The last tick stepped (u32). */
  readonly tick: number;
  /** Seats held by people: connected, away or held for a resume. */
  readonly humans: number;
  readonly bots: number;
}

/**
 * A room, as rooms.ts drives it. Implemented by room.ts. Slots are seat ids, 0..15.
 *
 * Links: the room keeps the link it gets from `join` or `reattach` and sends welcome, roster,
 * match and snapshot frames on it until `detach`, `leave` or `dispose`; after those it must not
 * touch that link again. The room never closes a link: rooms.ts does.
 *
 * Command seqs restart at 1 on every new link, so `join` and `reattach` reset the seat's command
 * queue and ack.
 */
export interface RoomHandle {
  /** Six characters of `ROOM_CODE_ALPHABET`. */
  readonly code: string;
  /** Private rooms are joined by code only; Quick Play never picks them. */
  readonly isPrivate: boolean;
  /** The last tick stepped (u32). Pongs carry it. */
  readonly tick: number;
  /** Seats held by people: connected, away or held for a resume. */
  humanCount(): number;
  botCount(): number;
  /** Whether a person can be seated now (bots give their seats up to people). */
  hasSpace(): boolean;
  /**
   * Seats a person on `link` and returns the slot, or -1 when the room is full. On success the
   * room sends `welcome` (with `resume` = `seat.token`) before any snapshot, and tells the
   * others with `roster`. On -1 it sends nothing.
   */
  join(link: ClientLink, seat: SeatRequest): number;
  /**
   * The slot's link dropped: the room stops sending to it and shows the player as away in the
   * roster. Like any player with no commands, the player is held still briefly and then steps
   * empty commands (no movement or buttons, so gravity still applies). The seat stays until
   * `reattach` or `leave`.
   */
  detach(slot: number): void;
  /**
   * A detached slot resumes on a new link: the room sends `welcome` (with `resume` = `token`),
   * then a teleport snapshot, and clears the away flag unless `setAway` says otherwise.
   * rooms.ts always calls `detach` first, including on a takeover.
   */
  reattach(slot: number, link: ClientLink, token: string): void;
  /** Frees the slot: a `leave`, an expired hold, the away timeout or a closed room. */
  leave(slot: number): void;
  /**
   * New commands for the slot, oldest first, with consecutive seqs never seen before on this
   * link: `cmds[0..count)`, at most `MAX_COMMANDS_PER_MESSAGE`. The array is reused: copy what
   * you keep. connection.ts has already applied the rate limit.
   */
  commands(slot: number, cmds: readonly WireCommand[], count: number): void;
  /**
   * The client's tab was hidden (`away`) or shown again (`back`). An away player is shown as away
   * and handled like a detached one; commands that arrive while away may be dropped.
   */
  setAway(slot: number, away: boolean): void;
  /** Advances one tick (60 Hz); sends snapshots on its own schedule. */
  step(): void;
  /** Frees everything. rooms.ts has closed every link and calls nothing after this. */
  dispose(): void;
  describe(): RoomInfo;
}

/** What rooms.ts passes when it creates a room. */
export interface RoomOptions {
  readonly code: string;
  readonly isPrivate: boolean;
  /** Top the room up with server bots to this many players (0 = no bots). */
  readonly botFill: number;
  /** Seeds the room's random numbers (u32). */
  readonly seed: number;
  /** Monotonic milliseconds, for logs and timing only: the match itself counts ticks. */
  readonly now: () => number;
  readonly log: Logger;
  /**
   * The room's match mode, fixed for its lifetime. rooms.ts always sets it: the join's mode, or
   * `DEFAULT_MODE` for a room Quick Play starts with no mode. Without it the factory decides
   * (room.ts: `RoomFactoryDeps.mode`, else 'tdm'; the stub: 'ffa').
   */
  readonly mode?: MatchMode;
}

/** Makes rooms. main.ts passes room.ts's factory to `startServer`; tests pass stubs. */
export type RoomFactory = (options: RoomOptions) => RoomHandle;

// ---------------------------------------------------------------------------------------------
// Stub room

/** The arena id the stub room reports. */
export const STUB_ARENA = 'stub';

interface StubSeat {
  name: string;
  token: string;
  link: ClientLink | null;
  away: boolean;
  ack: number;
  teleport: boolean;
}

/**
 * A room with no sim, behind the same contract: it seats up to 16 people, sends `welcome` and
 * `roster`, acks commands and sends empty snapshots every `SNAPSHOT_INTERVAL_TICKS`. For tests,
 * and for running the server before room.ts is wired in.
 */
export function createStubRoomFactory(): RoomFactory {
  const writer = new Writer();
  const snapshot = createSnapshot();
  return (options) => {
    const seats: (StubSeat | null)[] = Array.from({ length: MAX_PLAYERS }, () => null);
    let tick = 0;

    const mode: MatchMode = options.mode ?? 'ffa';
    const match = (): MatchInfo => ({
      mode,
      phase: 'warmup',
      arena: STUB_ARENA,
      seed: options.seed >>> 0,
      phaseEndTick: 0,
      scoreLimit: 0,
      teamScores: [0, 0],
      winner: null,
    });
    const roster = (): RosterEntry[] => {
      const out: RosterEntry[] = [];
      seats.forEach((s, id) => {
        if (s === null) return;
        out.push({
          id,
          name: s.name,
          team: null,
          bot: false,
          away: s.away || s.link === null,
          eliminations: 0,
          timesEliminated: 0,
        });
      });
      return out;
    };
    const broadcastRoster = (except: number): void => {
      const text = encodeServerMessage({ t: 'roster', roster: roster() });
      seats.forEach((s, id) => {
        if (s?.link && id !== except) s.link.sendText(text);
      });
    };
    const welcome = (slot: number, seat: StubSeat, link: ClientLink): void => {
      link.sendJson({
        t: 'welcome',
        protocol: PROTOCOL_VERSION,
        id: slot,
        room: options.code,
        private: options.isPrivate,
        tick,
        match: match(),
        roster: roster(),
        tuning: {},
        resume: seat.token,
      });
    };
    const seatAt = (slot: number): StubSeat => {
      const seat = seats[slot];
      if (!seat) throw new Error(`stub room ${options.code}: slot ${slot} is empty`);
      return seat;
    };
    const humans = (): number => seats.reduce((n, s) => (s === null ? n : n + 1), 0);

    return {
      code: options.code,
      isPrivate: options.isPrivate,
      get tick() {
        return tick;
      },
      humanCount: humans,
      botCount: () => 0,
      hasSpace: () => seats.includes(null),
      join(link, request) {
        const slot = seats.indexOf(null);
        if (slot < 0) return -1;
        const taken = seats.flatMap((s) => (s ? [s.name] : []));
        const seat: StubSeat = {
          name: dedupeName(request.name, taken),
          token: request.token,
          link,
          away: false,
          ack: 0,
          teleport: true,
        };
        seats[slot] = seat;
        welcome(slot, seat, link);
        broadcastRoster(slot);
        return slot;
      },
      detach(slot) {
        seatAt(slot).link = null;
        broadcastRoster(slot);
      },
      reattach(slot, link, token) {
        const seat = seatAt(slot);
        seat.link = link;
        seat.token = token;
        seat.ack = 0;
        seat.teleport = true;
        welcome(slot, seat, link);
        broadcastRoster(slot);
      },
      leave(slot) {
        seats[slot] = null;
        broadcastRoster(slot);
      },
      commands(slot, cmds, count) {
        const seat = seatAt(slot);
        const last = cmds[count - 1];
        if (count > 0 && last !== undefined && !seat.away) seat.ack = last.seq >>> 0;
      },
      setAway(slot, away) {
        const seat = seatAt(slot);
        if (seat.away === away) return;
        seat.away = away;
        broadcastRoster(-1);
      },
      step() {
        tick = (tick + 1) >>> 0;
        if (tick % SNAPSHOT_INTERVAL_TICKS !== 0) return;
        snapshot.tick = tick;
        for (const seat of seats) {
          if (!seat?.link || seat.link.bufferedAmount > SNAPSHOT_SKIP_BYTES) continue;
          snapshot.ack = seat.ack;
          snapshot.teleport = seat.teleport;
          seat.teleport = false;
          seat.link.sendBinary(encodeSnapshot(writer, snapshot));
        }
      },
      dispose() {
        seats.fill(null);
      },
      describe: () => ({
        code: options.code,
        isPrivate: options.isPrivate,
        mode,
        phase: 'warmup',
        arena: STUB_ARENA,
        tick,
        humans: humans(),
        bots: 0,
      }),
    };
  };
}
