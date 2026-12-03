/**
 * The seam between the network layer (server.ts, connection.ts, rooms.ts) and the simulation
 * (room.ts): what a room may do to a connection (`ClientLink`), what rooms.ts needs from a room
 * (`RoomHandle`), and how rooms are made (`RoomFactory`).
 *
 * Who does what:
 * - connection.ts checks the hello (protocol, build, world hash, name), decodes frames, drops
 *   command seqs it has already passed on, applies the rate limits and answers pings itself.
 * - rooms.ts owns session policy: room codes and modes, Quick Play (by mode), private rooms,
 *   resume tokens and the 30 s seat hold, takeover (4001), the away timeout (4006), closing empty
 *   rooms after 60 s, sharing out the room slots (the per-address room limits, the slots kept for
 *   public rooms, reclaiming lonely private rooms), saving and restoring rooms across a restart,
 *   and stepping every room on the shared ticker.
 * - The room owns the match: seats, bots, the sim, welcome/roster/match messages and snapshots.
 *
 * Every call happens on the one Node thread. Joins, commands and controls arrive between steps.
 *
 * Restarts: on drain the server saves every room with people in it to the state file
 * (`SavedRooms`, statefile.ts) before closing the sockets with 1012; the next process opens those
 * rooms again (`RoomOptions.restore`) and holds their seats for the resuming clients.
 *
 * The bottom of the file holds a stub room for tests and for running the server without the sim.
 */
import type { MatchMode, Team } from '@folktown/shared';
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
  /**
   * The client's address after trusted-proxy resolution. For logs, and rooms.ts keys the
   * per-address room limits on it (`ipKey`); a room shouldn't use it otherwise.
   */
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
 * Where one tick's room steps spent their time, in milliseconds. rooms.ts zeroes it before each
 * tick and passes it to every room's `step`, which adds its own time to each phase; metrics.ts
 * keeps a minute of them. The rest of the tick (rooms.ts's own work, the timing itself) the
 * metrics show as `other`.
 */
export interface StepTimes {
  /** Bot brains (`think`) and topping the room up with bots (`fillBots`). */
  bots: number;
  /** The sim: players, weapons, attacks with lag compensation, and the match. */
  sim: number;
  /** Building and encoding the snapshots, and the match and roster messages. */
  snapshots: number;
  /** Handing frames to the links (`sendBinary`, `sendText`, `sendJson`). */
  sends: number;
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
  /**
   * Advances one tick (60 Hz); sends snapshots on its own schedule. Adds the time each phase of
   * the step took to `times` (milliseconds from `performance.now()`), so the server can show where
   * its tick time goes. A room that doesn't measure leaves `times` alone.
   */
  step(times: StepTimes): void;
  /** Frees everything. rooms.ts has closed every link and calls nothing after this. */
  dispose(): void;
  describe(): RoomInfo;
  /**
   * The room's part of the state file, taken on drain after the last step and before any link
   * closes: the tick, the match, and every person's seat with its current token. `dispose`
   * follows. Throwing leaves this room out of the file.
   */
  save(): SavedRoomState;
}

/** What rooms.ts passes when it creates a room. */
export interface RoomOptions {
  readonly code: string;
  readonly isPrivate: boolean;
  /** Top the room up with server bots to this many players (0 = no bots). */
  readonly botFill: number;
  /**
   * Spread the snapshots over the ticks by slot (config SNAPSHOT_STAGGER; lagcomp.ts
   * `snapshotPhase`). Default false: every seat's snapshot on the same ticks.
   */
  readonly snapshotStagger?: boolean;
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
  /**
   * Carry on from the state file after a restart. `code`, `isPrivate`, `mode` and `seed` are the
   * saved ones. The room starts at `restore.tick`, puts the match back as saved, and seats every
   * saved person in their saved slot, detached (held for a resume and shown as away), with the
   * saved token, name (a stand-in name if checkName now refuses it), team and stats. They spawn as
   * a joining seat would, and bots come back through the bot fill at once, before anyone spawns.
   * Throws if the room can't carry on (an arena the world lacks, say): rooms.ts then leaves the
   * room out.
   */
  readonly restore?: SavedRoomState;
}

/** Makes rooms. main.ts passes room.ts's factory to `startServer`; tests pass stubs. */
export type RoomFactory = (options: RoomOptions) => RoomHandle;

// ---------------------------------------------------------------------------------------------
// Restarts

/** A person's seat in the state file. Bots aren't saved: the bot fill adds them again. */
export interface SavedSeat {
  /** 0..15. The seat comes back in the same slot, so the resuming client keeps its id. */
  readonly slot: number;
  /** The seat's current resume token: the one its last `welcome` carried. */
  readonly token: string;
  /** The roster name: clean (`checkName`) and unique in the room. */
  readonly name: string;
  /** 0 or 1 in tdm; null in ffa. */
  readonly team: Team | null;
  /** Opponents this seat eliminated in the live phase. */
  readonly eliminations: number;
  /** Times this seat went out of play in the live phase. */
  readonly timesEliminated: number;
}

/** The match, as a room needs it to carry on after a restart. */
export interface SavedMatch {
  readonly phase: MatchPhase;
  /**
   * Ticks left in the phase: `phaseEndTick - tick`, at least 0. The phase clock stands still
   * while the server restarts.
   */
  readonly ticksLeft: number;
  /** Matches started in the room before this one (match.ts `matchIndex`). */
  readonly matchIndex: number;
  /** The arena's id (`MatchInfo.arena`). */
  readonly arena: string;
  /** Team scores [team 0, team 1] in tdm; [0, 0] in ffa. */
  readonly teamScores: readonly [number, number];
  /** The winning seat (ffa) or team (tdm) once decided; -1 while undecided and on a draw. */
  readonly winner: number;
}

/**
 * A room's own part of the state file: `RoomHandle.save` gives it, `RoomOptions.restore` takes it.
 */
export interface SavedRoomState {
  /**
   * From `save`: the last tick stepped. In `restore`: the tick to carry on from, which is the
   * saved tick plus the ticks the restart took, so the clients' clocks run on as though the room
   * had kept stepping (u32).
   */
  readonly tick: number;
  readonly match: SavedMatch;
  /** Every person's seat (connected, away or held), in slot order. */
  readonly seats: readonly SavedSeat[];
}

/** One room in the state file: rooms.ts's part (code, privacy, mode, seed) and the room's own. */
export interface SavedRoom extends SavedRoomState {
  readonly code: string;
  readonly isPrivate: boolean;
  readonly mode: MatchMode;
  /** The room's seed (u32). */
  readonly seed: number;
}

/** `SavedRooms.format`. Bump it for any change an older server must not read. */
export const SAVED_ROOMS_FORMAT = 1;

/**
 * The state file (env `STATE_FILE`): every room with people in it, written on drain before the
 * sockets close with 1012, and read once by the next process (statefile.ts).
 */
export interface SavedRooms {
  /** `SAVED_ROOMS_FORMAT`. */
  readonly format: number;
  /** The server version that wrote it. Any version may restore it. */
  readonly version: string;
  /** The collision world's hash: only a server on the same world restores it. */
  readonly world: string;
  /** Wall-clock milliseconds when it was written. */
  readonly savedAt: number;
  readonly rooms: readonly SavedRoom[];
}

// ---------------------------------------------------------------------------------------------
// Stub room

/** The one arena the stub room knows. */
export const STUB_ARENA = 'stub';

interface StubSeat {
  name: string;
  token: string;
  team: Team | null;
  link: ClientLink | null;
  away: boolean;
  ack: number;
  teleport: boolean;
  eliminations: number;
  timesEliminated: number;
}

/**
 * A room with no sim, behind the same contract: it seats up to 16 people (teams by size in tdm),
 * sends `welcome` and `roster`, acks commands and sends empty snapshots every
 * `SNAPSHOT_INTERVAL_TICKS`. Its match never leaves the phase it starts in. It saves and restores
 * like a real room, and throws on a restore into any arena but `STUB_ARENA`, as room.ts does for
 * an arena its world lacks. For tests, and for running the server before room.ts is wired in.
 */
export function createStubRoomFactory(): RoomFactory {
  const writer = new Writer();
  const snapshot = createSnapshot();
  return (options) => {
    const seats: (StubSeat | null)[] = Array.from({ length: MAX_PLAYERS }, () => null);
    const restore = options.restore;
    if (restore && restore.match.arena !== STUB_ARENA) {
      throw new RangeError(`stub room ${options.code}: no arena '${restore.match.arena}'`);
    }
    let tick = restore ? restore.tick >>> 0 : 0;
    const saved = restore?.match;
    const phase: MatchPhase = saved?.phase ?? 'warmup';
    const phaseEndTick = saved ? (tick + saved.ticksLeft) >>> 0 : 0;
    const matchIndex = saved?.matchIndex ?? 0;
    const teamScores: [number, number] = saved
      ? [saved.teamScores[0], saved.teamScores[1]]
      : [0, 0];
    const winner = saved?.winner ?? -1;
    for (const s of restore?.seats ?? []) {
      if (seats[s.slot] !== null) throw new RangeError(`stub room ${options.code}: slot ${s.slot}`);
      seats[s.slot] = {
        name: s.name,
        token: s.token,
        team: s.team,
        link: null,
        away: false,
        ack: 0,
        teleport: true,
        eliminations: s.eliminations,
        timesEliminated: s.timesEliminated,
      };
    }

    const mode: MatchMode = options.mode ?? 'ffa';
    const match = (): MatchInfo => ({
      mode,
      phase,
      arena: STUB_ARENA,
      seed: options.seed >>> 0,
      phaseEndTick,
      scoreLimit: 0,
      teamScores: [teamScores[0], teamScores[1]],
      winner: winner < 0 ? null : winner,
    });
    /** The smaller team in tdm (team 0 on a tie); null in ffa. */
    const newTeam = (): Team | null => {
      if (mode !== 'tdm') return null;
      let balance = 0;
      for (const s of seats) {
        if (s?.team === 0) balance--;
        else if (s?.team === 1) balance++;
      }
      return balance < 0 ? 1 : 0;
    };
    const roster = (): RosterEntry[] => {
      const out: RosterEntry[] = [];
      seats.forEach((s, id) => {
        if (s === null) return;
        out.push({
          id,
          name: s.name,
          team: s.team,
          bot: false,
          away: s.away || s.link === null,
          eliminations: s.eliminations,
          timesEliminated: s.timesEliminated,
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
          team: newTeam(),
          link,
          away: false,
          ack: 0,
          teleport: true,
          eliminations: 0,
          timesEliminated: 0,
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
        phase,
        arena: STUB_ARENA,
        tick,
        humans: humans(),
        bots: 0,
      }),
      save() {
        const out: SavedSeat[] = [];
        seats.forEach((s, slot) => {
          if (s === null) return;
          const { name, token, team, eliminations, timesEliminated } = s;
          out.push({ slot, token, name, team, eliminations, timesEliminated });
        });
        const ticksLeft = phaseEndTick === 0 ? 0 : Math.max(0, (phaseEndTick - tick) | 0);
        const scores: [number, number] = [teamScores[0], teamScores[1]];
        return {
          tick,
          match: { phase, ticksLeft, matchIndex, arena: STUB_ARENA, teamScores: scores, winner },
          seats: out,
        };
      },
    };
  };
}
