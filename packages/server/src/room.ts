/**
 * One room: up to 16 seats for people and bots, the match, and the 60 Hz step.
 *
 * Each step, in order:
 * 1. Bots think, all from the state the previous tick left, before anyone moves.
 * 2. Every seat applies one command: a bot's own, or the oldest one queued for a person. A person
 *    with no command (no input yet, away or detached) holds still for up to `STARVE_HOLD_TICKS`,
 *    then steps empty commands, so they fall and settle instead of hanging in the air; a linked
 *    person's next snapshot says `starved`. A seat that has just joined waits for the match to
 *    spawn it.
 * 3. Attacks are resolved after every seat moved, each against the targets rewound to its
 *    attacker's view tick (lagcomp.ts), so two players can eliminate each other in one tick.
 * 4. The match steps: eliminations, respawns, the arena edge and the phase clock (match.ts).
 * 5. Match events go to the seats that should hear them, and every pose is recorded.
 * 6. `match` and `roster` messages go out when they changed, and snapshots to the people whose
 *    turn it is: everyone gets one every `SNAPSHOT_INTERVAL_TICKS` ticks at their slot's phase
 *    (lagcomp.ts `snapshotPhase`). With `RoomOptions.snapshotStagger` off (the default) that is
 *    the same ticks for everyone, the even ones; on, even slots go on even ticks and odd ones on
 *    odd ticks, so the sends are spread over both, and a joining person takes a slot in the phase
 *    with the fewest people (`joinSlot`).
 * 7. When people joined or left, `fillBots` tops the room up.
 *
 * Nothing is allocated per tick, except the JSON messages when the match or roster changes.
 * Each step adds its phases' milliseconds to the caller's `StepTimes` (contracts.ts).
 *
 * Restarts: `save` gives the room's part of the state file when the server drains, and
 * `RoomOptions.restore` makes a room in the next process carry on from it. The restored room keeps
 * the phase, its time left, the arena, team scores and the seed. Its tick has moved on by the
 * restart, so resuming clients see time run on. Every person comes back in their slot with their
 * name, team, stats and token, detached (held for a resume) and joining, so they respawn on the
 * first step. A saved name that `checkName` now refuses (a newer cleaner or word filter) becomes
 * `FALLBACK_PERSON_NAME` rather than costing the whole room. Bots aren't saved: the bot fill adds
 * them again at once, before that first spawn, so tdm teams aren't rebalanced around a half-empty
 * room.
 */

import type { MatchMode, Team } from '@folktown/shared';
import {
  checkName,
  createNetEvent,
  createRemotePlayer,
  createSnapshot,
  dedupeName,
  ElimCause,
  EventType,
  encodeServerMessage,
  encodeSnapshot,
  isResumeToken,
  MAX_EVENTS_PER_SNAPSHOT,
  MAX_PLAYERS,
  type MatchInfo,
  type MatchPhase,
  type NetEvent,
  NO_SLOT,
  NO_WEAPON,
  PROTOCOL_VERSION,
  quantizeCommand,
  type RemotePlayer,
  type RosterEntry,
  SNAPSHOT_INTERVAL_TICKS,
  seqAfter,
  type WireCommand,
  Writer,
} from '@folktown/shared/net';
import {
  type AttackEvent,
  type BakeArena,
  type BakeLevel,
  type Command,
  clearMatchEvents,
  clearStepEvents,
  copyCommand,
  createCommand,
  createHitscanResult,
  createMatch,
  createPlayerState,
  createStepEvents,
  DEFAULT_TUNING,
  EliminationCause,
  type HitPose,
  HitscanKind,
  HitZone,
  joinMatch,
  leaveMatch,
  MATCH_PHASES,
  type MatchEvent,
  MatchEventType,
  type MatchRules,
  type MatchSeat,
  MatchSeatState,
  type MatchState,
  matchDamage,
  matchTeamSize,
  navFor,
  type PlayerState,
  Rng,
  resetPlayer,
  resolveAttack,
  type StepEvents,
  stepMatch,
  stepPlayer,
  stepWeapon,
  TICK_RATE,
  type Tuning,
  WeaponPhase,
  type World,
  writePlayerState,
} from '@folktown/sim/saltline';
import {
  type ClientLink,
  type RoomFactory,
  type RoomHandle,
  type RoomInfo,
  type RoomOptions,
  type SavedRoomState,
  type SavedSeat,
  type SeatRequest,
  SNAPSHOT_SKIP_BYTES,
  type StepTimes,
} from './contracts.ts';
import { createPoseBuffer, LagComp, snapshotPhase } from './lagcomp.ts';
import type { Logger } from './log.ts';
import type { LoadedWorld } from './world.ts';

/** Commands a person may have queued. Past this the oldest is dropped. */
export const COMMAND_QUEUE_LENGTH = 32;

/** Snapshot events waiting for one person. Past this the oldest is dropped. */
export const EVENT_QUEUE_LENGTH = 128;

/**
 * Ticks (200 ms) a person may be held still for missing input before they step empty commands.
 * Holding keeps the server level with the client's prediction through jitter, as the late
 * commands then replay exactly. Past it an empty command (no movement, no buttons, the current
 * aim) lets gravity and drag act, so a client that stops sending falls and settles instead of
 * hanging in the air. The allowance refills one tick per command applied, so a client that sends
 * now and then is held on at most half the ticks in the long run.
 */
export const STARVE_HOLD_TICKS = 12;

/** The name a bot gets when its name fails `checkName`. */
export const FALLBACK_BOT_NAME = 'Bot';

/** The name a restored person gets when their saved name now fails `checkName`. */
export const FALLBACK_PERSON_NAME = 'Player';

/** Where `step` adds its phase times when the caller passes none (tests). */
const SCRATCH_TIMES: StepTimes = { bots: 0, sim: 0, snapshots: 0, sends: 0 };

const MAX_U16 = 0xffff;

/** Bot errors logged per room before it stops logging them (they are still counted). */
const BOT_ERRORS_LOGGED = 5;

// ---------------------------------------------------------------------------------------------
// Bots

/**
 * A server bot's brain (bots.ts). `think` is called once per tick for each of its seats, except
 * on the tick the seat joins, before any seat moves; it may skip work on most ticks and leave
 * `out` as it arrives. `out` arrives as an idle command facing the current view; the room sets
 * `seq` and `viewTick` itself and quantises the command as a client would.
 */
export interface BotBrain {
  think(view: RoomView, slot: number, out: Command): void;
  /**
   * Forget per-seat memory: the seat spawned or respawned, the match or arena changed, or the bot
   * is being removed. It may come more than once in a tick.
   */
  reset?(view: RoomView, slot: number): void;
}

/** What a bot brain may read. Slots are 0..15. */
export interface RoomView {
  /** The tick being stepped while bots think; between steps, the last tick stepped. */
  readonly tick: number;
  readonly world: World;
  /** Nav grid, spawn points and arenas. */
  readonly level: BakeLevel;
  /** The current match's arena. */
  readonly arena: Readonly<BakeArena>;
  readonly mode: MatchMode;
  readonly phase: MatchPhase;
  /** The room's seed (u32). */
  readonly seed: number;
  /** Seats in the room (16). */
  readonly capacity: number;
  /** Someone (person or bot) sits in `slot`. */
  seated(slot: number): boolean;
  /** The slot's player, or null for an empty seat. Read only. */
  player(slot: number): Readonly<PlayerState> | null;
  /** Spawned and in play (not joining, not waiting to respawn). */
  inPlay(slot: number): boolean;
  /** 0 or 1 in tdm; null in ffa and for an empty seat. */
  team(slot: number): Team | null;
  isBot(slot: number): boolean;
  /** The slot's name, or null for an empty seat. */
  name(slot: number): string | null;
  /** The seat that last damaged `slot` and would be credited with eliminating it, or -1. */
  lastAttacker(slot: number): number;
}

// ---------------------------------------------------------------------------------------------
// Factory

export interface RoomFactoryDeps {
  /** The collision world every room shares, read only. */
  readonly world: LoadedWorld;
  /** The mode for rooms whose `RoomOptions.mode` is unset; default 'tdm'. */
  readonly mode?: MatchMode;
  /** Default `DEFAULT_TUNING`. Sent to clients in `welcome`. */
  readonly tuning?: Readonly<Tuning>;
  /** Default `DEFAULT_MATCH_RULES`. Tests shorten the phases. */
  readonly rules?: Readonly<MatchRules>;
  /**
   * Tops the room up with bots (bots.ts): called at the end of a step after people joined or
   * left, with the number of players wanted (people + bots): `RoomOptions.botFill`, or 0 when no
   * person holds a seat. Without it the room has no bots.
   */
  readonly fillBots?: (room: Room, target: number) => void;
}

/**
 * Room.ts's `RoomFactory`, for `startServer`. Builds the world's bridged nav for the rooms'
 * capsule (sim nav.ts `navFor`: about 0.5 s on the campus) now, so no room pays for it in its
 * first spawn or bot think. Every room made here shares it.
 */
export function createRoomFactory(deps: RoomFactoryDeps): RoomFactory {
  navFor(deps.world.world, (deps.tuning ?? DEFAULT_TUNING).move);
  return (options) => new Room(options, deps);
}

// ---------------------------------------------------------------------------------------------
// Seats

class Seat {
  readonly slot: number;
  used = false;
  bot: BotBrain | null = null;
  /** When the bot was added (a room-wide count), so `botToEvict` can take the newest. */
  botOrder = 0;
  link: ClientLink | null = null;
  name = '';
  token = '';
  /** Mirrors the match seat's team after every change. */
  team: Team | null = null;
  away = false;
  readonly player: PlayerState;
  readonly ev: StepEvents = createStepEvents();
  /** Queued commands, oldest first: `queue[(qHead + i) % COMMAND_QUEUE_LENGTH]`, i < qLen. */
  readonly queue: Command[] = Array.from({ length: COMMAND_QUEUE_LENGTH }, createCommand);
  qHead = 0;
  qLen = 0;
  /** The newest seq queued on this link; 0 before the first. */
  lastSeq = 0;
  /** The seq of the last command applied on this link; 0 before the first. */
  ack = 0;
  /** The command applied this tick. A bot thinks into it. */
  readonly cmd: Command = createCommand();
  botSeq = 0;
  /** The next snapshot tells the client to snap to its own state. */
  teleport = false;
  /** A tick since the last snapshot had no command. */
  starved = false;
  /**
   * Ticks this person may still be held still for missing input (`STARVE_HOLD_TICKS`): a tick
   * held spends one, a command applied earns one back. Only a fresh seat starts full again.
   */
  holdBudget = STARVE_HOLD_TICKS;
  /**
   * Attacks made this tick and the tick before, for the attack effects others draw. Everyone gets
   * a snapshot every second tick, at their own phase, so the two add up to the attacks since that
   * person's last snapshot, and each attack shows once for everyone. Two ticks are one snapshot
   * interval only while `SNAPSHOT_INTERVAL_TICKS` is 2 (room.test.ts asserts it).
   */
  attacksNow = 0;
  attacksPrev = 0;
  /** Events for the next snapshots, oldest first, like `queue`. */
  readonly events: NetEvent[] = Array.from({ length: EVENT_QUEUE_LENGTH }, createNetEvent);
  evHead = 0;
  evLen = 0;

  constructor(slot: number, tuning: Readonly<Tuning>) {
    this.slot = slot;
    this.player = createPlayerState(tuning);
    this.player.alive = false;
  }

  get human(): boolean {
    return this.used && this.bot === null;
  }

  clearQueue(): void {
    this.qHead = 0;
    this.qLen = 0;
  }

  clearEvents(): void {
    this.evHead = 0;
    this.evLen = 0;
  }
}

// ---------------------------------------------------------------------------------------------
// Room

/** Counters for logs and tests. */
export interface RoomStats {
  /** Commands dropped because a queue was full. */
  commandsDropped: number;
  /** Events dropped because a person's event queue was full. */
  eventsDropped: number;
  /** Snapshots skipped because a socket was backed up. */
  snapshotsSkipped: number;
  /** Bot brain and `fillBots` exceptions. */
  botErrors: number;
}

export class Room implements RoomHandle, RoomView {
  readonly code: string;
  readonly isPrivate: boolean;
  readonly capacity = MAX_PLAYERS;
  readonly world: World;
  readonly level: BakeLevel;
  readonly mode: MatchMode;
  readonly tuning: Readonly<Tuning>;
  /** The match (match.ts). Read only outside this file. */
  readonly match: MatchState;
  readonly stats: RoomStats = {
    commandsDropped: 0,
    eventsDropped: 0,
    snapshotsSkipped: 0,
    botErrors: 0,
  };

  private readonly botFill: number;
  private readonly log: Logger;
  private readonly fillBots: ((room: Room, target: number) => void) | null;
  private readonly arenas: readonly BakeArena[];
  private readonly seats: Seat[];
  /** Slot-indexed, null for empty seats: what match.ts reads. */
  private readonly players: (PlayerState | null)[];
  private readonly stepEvents: (StepEvents | null)[];
  private readonly lagComp: LagComp;
  /** `RoomOptions.snapshotStagger`: each slot's snapshot phase (lagcomp.ts `snapshotPhase`). */
  private readonly stagger: boolean;
  /** Rewound targets for one attacker, with the room tuning's eye heights. */
  private readonly poses: HitPose[];
  private readonly hit = createHitscanResult();
  private readonly rng = new Rng();
  private readonly writer = new Writer();
  private readonly snapshot = createSnapshot();
  /** Every player others can see on this tick, in slot order. */
  private readonly remotes: RemotePlayer[] = Array.from(
    { length: MAX_PLAYERS },
    createRemotePlayer,
  );
  private currentTick = 0;
  private botCounter = 0;
  private rosterDirty = false;
  private matchDirty = false;
  /** People joined or left since `fillBots` last ran. */
  private seatsChanged = false;
  private disposed = false;

  constructor(options: RoomOptions, deps: RoomFactoryDeps) {
    this.code = options.code;
    this.stagger = options.snapshotStagger === true;
    this.lagComp = new LagComp(this.stagger);
    this.isPrivate = options.isPrivate;
    this.botFill = Math.max(0, Math.min(MAX_PLAYERS, Math.floor(options.botFill) || 0));
    this.log = options.log;
    this.fillBots = deps.fillBots ?? null;
    this.world = deps.world.world;
    this.level = deps.world.level;
    this.arenas = deps.world.level.arenas;
    this.mode = options.mode ?? deps.mode ?? 'tdm';
    this.tuning = deps.tuning ?? DEFAULT_TUNING;
    this.poses = createPoseBuffer(this.tuning.move.standEye, this.tuning.move.crouchEye);
    this.match = createMatch({
      mode: this.mode,
      seed: options.seed >>> 0,
      tick: 0,
      arenas: this.arenas,
      seats: MAX_PLAYERS,
      rules: deps.rules,
    });
    this.seats = Array.from({ length: MAX_PLAYERS }, (_, i) => new Seat(i, this.tuning));
    this.players = Array.from({ length: MAX_PLAYERS }, () => null);
    this.stepEvents = Array.from({ length: MAX_PLAYERS }, () => null);
    if (options.restore !== undefined) this.restore(options.restore);
  }

  // -------------------------------------------------------------------------------------------
  // RoomView

  get tick(): number {
    return this.currentTick;
  }

  get phase(): MatchPhase {
    return this.match.phase;
  }

  get seed(): number {
    return this.match.seed;
  }

  get arena(): Readonly<BakeArena> {
    return this.arenas[this.match.arenaIndex] as BakeArena;
  }

  seated(slot: number): boolean {
    return this.seats[slot]?.used === true;
  }

  player(slot: number): Readonly<PlayerState> | null {
    const seat = this.seats[slot];
    return seat?.used ? seat.player : null;
  }

  inPlay(slot: number): boolean {
    return this.seated(slot) && this.matchSeat(slot).state === MatchSeatState.IN_PLAY;
  }

  team(slot: number): Team | null {
    const seat = this.seats[slot];
    return seat?.used ? seat.team : null;
  }

  isBot(slot: number): boolean {
    const seat = this.seats[slot];
    return seat?.used === true && seat.bot !== null;
  }

  name(slot: number): string | null {
    const seat = this.seats[slot];
    return seat?.used ? seat.name : null;
  }

  lastAttacker(slot: number): number {
    return this.seated(slot) ? this.matchSeat(slot).lastDamager : -1;
  }

  // -------------------------------------------------------------------------------------------
  // RoomHandle: seats

  humanCount(): number {
    let n = 0;
    for (const seat of this.seats) if (seat.human) n++;
    return n;
  }

  botCount(): number {
    let n = 0;
    for (const seat of this.seats) if (seat.used && seat.bot !== null) n++;
    return n;
  }

  hasSpace(): boolean {
    return !this.disposed && (this.freeSlot() >= 0 || this.botCount() > 0);
  }

  join(link: ClientLink, request: SeatRequest): number {
    if (this.disposed) return -1;
    let slot = this.joinSlot();
    if (slot < 0) {
      slot = this.botToEvict();
      if (slot < 0) return -1;
      this.removeBot(slot);
    }
    const seat = this.seats[slot] as Seat;
    this.occupy(seat, request.name, null);
    seat.link = link;
    seat.token = request.token;
    this.sendWelcome(seat, link);
    this.rosterDirty = true;
    this.seatsChanged = true;
    return slot;
  }

  detach(slot: number): void {
    const seat = this.humanSeat(slot);
    if (!seat) return;
    seat.link = null;
    seat.clearQueue();
    seat.clearEvents();
    seat.starved = false;
    this.rosterDirty = true;
  }

  reattach(slot: number, link: ClientLink, token: string): void {
    const seat = this.humanSeat(slot);
    if (!seat) return;
    seat.link = link;
    seat.token = token;
    seat.away = false;
    seat.clearQueue();
    seat.lastSeq = 0;
    seat.ack = 0;
    // An empty step before the new link's first command keeps seq = ack (the rng seed).
    seat.cmd.seq = 0;
    seat.clearEvents();
    seat.teleport = true;
    seat.starved = false;
    this.sendWelcome(seat, link);
    this.rosterDirty = true;
  }

  leave(slot: number): void {
    const seat = this.seats[slot];
    if (this.disposed || !seat?.used) return;
    const human = seat.bot === null;
    this.vacate(seat);
    this.rosterDirty = true;
    if (human) this.seatsChanged = true;
  }

  commands(slot: number, cmds: readonly WireCommand[], count: number): void {
    const seat = this.humanSeat(slot);
    if (!seat || seat.link === null || seat.away) return;
    const n = Math.min(count, cmds.length);
    for (let i = 0; i < n; i++) {
      const c = cmds[i] as WireCommand;
      const seq = c.seq >>> 0;
      // Repeats and stale seqs; the order holds across the u32 wrap.
      if (!seqAfter(seq, seat.lastSeq)) continue;
      seat.lastSeq = seq;
      let at = seat.qHead + seat.qLen;
      if (seat.qLen === COMMAND_QUEUE_LENGTH) {
        // Full: the newest overwrites the oldest.
        seat.qHead = (seat.qHead + 1) % COMMAND_QUEUE_LENGTH;
        this.stats.commandsDropped++;
      } else {
        seat.qLen++;
      }
      at %= COMMAND_QUEUE_LENGTH;
      const dst = copyCommand(seat.queue[at] as Command, c);
      dst.seq = seq;
      dst.buttons &= 0xff;
    }
  }

  setAway(slot: number, away: boolean): void {
    const seat = this.humanSeat(slot);
    if (!seat || seat.away === away) return;
    seat.away = away;
    if (away) {
      seat.clearQueue();
      seat.starved = false;
    }
    this.rosterDirty = true;
  }

  describe(): RoomInfo {
    return {
      code: this.code,
      isPrivate: this.isPrivate,
      mode: this.mode,
      phase: this.match.phase,
      arena: this.match.arenaId,
      tick: this.currentTick,
      humans: this.humanCount(),
      bots: this.botCount(),
    };
  }

  dispose(): void {
    if (this.disposed) return;
    for (const seat of this.seats) if (seat.used) this.vacate(seat);
    this.disposed = true;
    this.lagComp.reset();
  }

  // -------------------------------------------------------------------------------------------
  // RoomHandle: restarts

  /** The room's part of the state file: the tick, the match and every person's seat. */
  save(): SavedRoomState {
    const m = this.match;
    const seats: SavedSeat[] = [];
    for (const seat of this.seats) {
      if (!seat.human) continue;
      const ms = this.matchSeat(seat.slot);
      seats.push({
        slot: seat.slot,
        token: seat.token,
        name: seat.name,
        team: seat.team,
        eliminations: ms.eliminations,
        timesEliminated: ms.timesEliminated,
      });
    }
    return {
      tick: this.currentTick,
      match: {
        phase: m.phase,
        ticksLeft: Math.max(0, m.phaseEndTick - this.currentTick),
        matchIndex: m.matchIndex,
        arena: m.arenaId,
        teamScores: [m.teamScores[0] as number, m.teamScores[1] as number],
        winner: m.winner,
      },
      seats,
    };
  }

  /**
   * Carries on from `saved` (see the file header). Throws a RangeError before changing anything.
   */
  private restore(saved: SavedRoomState): void {
    const problem = this.restoreProblem(saved);
    if (problem !== null) throw new RangeError(`room ${this.code} can't be restored: ${problem}`);
    const m = this.match;
    const sm = saved.match;
    const index = this.arenas.findIndex((a) => a.id === sm.arena);
    const arena = this.arenas[index] as BakeArena;
    // As match.ts's setArena.
    m.arenaIndex = index;
    m.arenaId = arena.id;
    m.arenaX = arena.x;
    m.arenaZ = arena.z;
    m.arenaRadius = arena.radius;
    m.matchIndex = sm.matchIndex;
    m.phase = sm.phase;
    m.tick = saved.tick;
    m.phaseEndTick = saved.tick + Math.min(sm.ticksLeft, phaseTicks(m.rules, sm.phase));
    m.teamScores[0] = sm.teamScores[0];
    m.teamScores[1] = sm.teamScores[1];
    this.currentTick = saved.tick;
    for (const s of saved.seats) {
      const seat = this.seats[s.slot] as Seat;
      const check = checkName(s.name);
      this.occupy(seat, check.ok ? check.name : FALLBACK_PERSON_NAME, null);
      seat.token = s.token;
      const ms = this.matchSeat(s.slot);
      if (s.team !== null) ms.team = s.team;
      seat.team = toTeam(ms.team);
      ms.eliminations = s.eliminations;
      ms.timesEliminated = s.timesEliminated;
    }
    // An ffa winner is a seat, and a bot's seat comes back empty or with another bot.
    const lost = this.mode === 'ffa' && sm.winner >= 0 && !this.seats[sm.winner]?.human;
    m.winner = lost ? -1 : sm.winner;
    this.topUpBots();
  }

  /** Why this room can't carry on from `saved`, or null when it can. */
  private restoreProblem(saved: SavedRoomState): string | null {
    const sm = saved.match;
    if (!isU32(saved.tick)) return `bad tick ${String(saved.tick)}`;
    if (!MATCH_PHASES.includes(sm.phase)) return `unknown phase ${String(sm.phase)}`;
    if (!isCount(sm.ticksLeft) || !isCount(sm.matchIndex)) return 'bad phase clock';
    const arena = this.arenas.find((a) => a.id === sm.arena);
    if (arena === undefined) return `the world has no arena ${String(sm.arena)}`;
    // As match.ts: every arena counts when none is usable.
    if (arena.usable === false && this.arenas.some((a) => a.usable !== false)) {
      return `arena ${arena.id} is not usable`;
    }
    const scores = sm.teamScores;
    if (!Array.isArray(scores) || scores.length !== 2 || !scores.every(isCount)) {
      return 'bad team scores';
    }
    const tdm = this.mode === 'tdm';
    if (!Number.isInteger(sm.winner) || sm.winner < -1 || sm.winner >= (tdm ? 2 : MAX_PLAYERS)) {
      return `bad winner ${String(sm.winner)}`;
    }
    if (!Array.isArray(saved.seats) || saved.seats.length > MAX_PLAYERS) return 'bad seats';
    const slots = new Set<number>();
    for (const s of saved.seats) {
      const slot = s.slot;
      if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_PLAYERS || slots.has(slot)) {
        return `bad slot ${String(slot)}`;
      }
      slots.add(slot);
      if (typeof s.name !== 'string') return `seat ${slot}: bad name`;
      if (!isResumeToken(s.token)) return `seat ${slot}: bad token`;
      if (tdm ? s.team !== 0 && s.team !== 1 : s.team !== null) return `seat ${slot}: bad team`;
      if (!isCount(s.eliminations) || !isCount(s.timesEliminated)) return `seat ${slot}: bad stats`;
    }
    return null;
  }

  // -------------------------------------------------------------------------------------------
  // Bots (bots.ts calls these from `fillBots`, never from `think`)

  /** Seats a bot in a free seat and returns its slot, or -1 when none is free. */
  addBot(name: string, brain: BotBrain): number {
    if (this.disposed) return -1;
    const slot = this.freeSlot();
    if (slot < 0) return -1;
    const check = checkName(name);
    this.occupy(this.seats[slot] as Seat, check.ok ? check.name : FALLBACK_BOT_NAME, brain);
    this.rosterDirty = true;
    return slot;
  }

  /** Frees a bot's seat (its brain's `reset` runs first). Does nothing for a person's seat. */
  removeBot(slot: number): void {
    const seat = this.seats[slot];
    if (this.disposed || !seat?.used || seat.bot === null) return;
    this.vacate(seat);
    this.rosterDirty = true;
  }

  // -------------------------------------------------------------------------------------------
  // The step

  /**
   * One tick (see the file header). Adds each phase's milliseconds to `times`: bots (thinking,
   * and the bot fill), sim (players, attacks, the match, events and poses), snapshots (building
   * and encoding them and the match and roster messages) and sends (handing frames to links).
   * Without `times` (tests), they go to a scratch object.
   */
  step(times: StepTimes = SCRATCH_TIMES): void {
    if (this.disposed) return;
    const t0 = performance.now();
    const tick = (this.currentTick + 1) >>> 0;
    this.currentTick = tick;
    const m = this.match;
    const seats = this.seats;
    const world = this.world;
    const t = this.tuning;

    for (let i = 0; i < MAX_PLAYERS; i++) {
      const seat = seats[i] as Seat;
      if (seat.used && seat.bot !== null && this.matchSeat(i).state !== MatchSeatState.JOINING) {
        this.think(seat, tick);
      }
    }
    const t1 = performance.now();
    times.bots += t1 - t0;

    for (let i = 0; i < MAX_PLAYERS; i++) {
      const seat = seats[i] as Seat;
      if (!seat.used) continue;
      seat.attacksPrev = seat.attacksNow;
      seat.attacksNow = 0;
      const ev = seat.ev;
      if (this.matchSeat(i).state === MatchSeatState.JOINING) {
        clearStepEvents(ev);
        continue;
      }
      if (seat.bot === null) {
        if (seat.link === null || seat.away || seat.qLen === 0) {
          // Missing input. Through a short gap the player holds still, so the late commands
          // replay just as the client predicted them; stepping anything else would put the
          // server ahead of its prediction. Past `STARVE_HOLD_TICKS` they step an empty command
          // instead, so they fall and settle rather than hang (and the client is corrected).
          if (seat.link !== null && !seat.away) seat.starved = true;
          if (seat.holdBudget > 0) {
            seat.holdBudget--;
            clearStepEvents(ev);
            continue;
          }
          // The seq stays the last one applied, so the ack doesn't move.
          idleCommand(seat.cmd, seat.player);
          seat.cmd.viewTick = tick - 1;
          quantizeCommand(seat.cmd);
        } else {
          copyCommand(seat.cmd, seat.queue[seat.qHead] as Command);
          seat.qHead = (seat.qHead + 1) % COMMAND_QUEUE_LENGTH;
          seat.qLen--;
          seat.ack = seat.cmd.seq;
          if (seat.holdBudget < STARVE_HOLD_TICKS) seat.holdBudget++;
        }
      }
      const cmd = seat.cmd;
      stepPlayer(world, seat.player, cmd, t, ev);
      stepWeapon(seat.player, cmd, t, this.rng.seed(m.seed, i, cmd.seq), ev);
      seat.attacksNow = ev.attackCount;
    }

    for (let i = 0; i < MAX_PLAYERS; i++) {
      const seat = seats[i] as Seat;
      if (seat.used && seat.ev.attackCount > 0) this.resolveAttacks(seat, tick);
    }

    stepMatch(m, tick, world, this.players, this.stepEvents, t);
    this.syncTeams();
    this.routeEvents();
    this.lagComp.record(tick, seats);
    const t2 = performance.now();
    times.sim += t2 - t1;

    let sent = this.flushMessages();
    sent += this.sendSnapshots(tick);
    const t3 = performance.now();
    times.snapshots += t3 - t2 - sent;
    times.sends += sent;

    if (this.seatsChanged) {
      this.seatsChanged = false;
      this.topUpBots();
      times.bots += performance.now() - t3;
    }
  }

  private think(seat: Seat, tick: number): void {
    const cmd = seat.cmd;
    idleCommand(cmd, seat.player);
    try {
      (seat.bot as BotBrain).think(this, seat.slot, cmd);
    } catch (err) {
      this.botError(seat, 'think', err);
      idleCommand(cmd, seat.player);
    }
    seat.botSeq = (seat.botSeq + 1) >>> 0;
    cmd.seq = seat.botSeq;
    // A bot sees the newest state: no rewind.
    cmd.viewTick = tick - 1;
    quantizeCommand(cmd);
  }

  /** Every attack the seat made this tick, against the targets as its client drew them. */
  private resolveAttacks(seat: Seat, tick: number): void {
    const m = this.match;
    const slot = seat.slot;
    const team = this.matchSeat(slot).team;
    const poses = this.poses;
    if (this.lagComp.rewind(seat.cmd.viewTick, tick, slot, team, this.seats, poses) === 0) return;
    const ev = seat.ev;
    const hit = this.hit;
    const weapons = this.tuning.weapons;
    for (let k = 0; k < ev.attackCount; k++) {
      const a = ev.attacks[k] as AttackEvent;
      if (resolveAttack(this.world, a, weapons, poses, slot, team, hit) !== HitscanKind.PLAYER) {
        continue;
      }
      matchDamage(
        m,
        this.players,
        hit.target,
        slot,
        hit.damage,
        a.weapon,
        hit.zone === HitZone.HEAD,
      );
    }
  }

  private syncTeams(): void {
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const seat = this.seats[i] as Seat;
      if (!seat.used) continue;
      const team = toTeam(this.matchSeat(i).team);
      if (team !== seat.team) {
        seat.team = team;
        this.rosterDirty = true;
      }
    }
  }

  /** Routes this tick's match events to the snapshots of the people who should hear them. */
  private routeEvents(): void {
    const m = this.match;
    for (let k = 0; k < m.eventCount; k++) {
      const e = m.events[k] as MatchEvent;
      switch (e.type) {
        case MatchEventType.HIT:
          this.tell(e.target, e, EventType.HIT);
          if (e.actor >= 0 && e.actor !== e.target) this.tell(e.actor, e, EventType.HIT);
          break;
        case MatchEventType.ELIMINATION:
          this.tellAll(e, EventType.ELIMINATION);
          break;
        case MatchEventType.RESPAWN: {
          this.tellAll(e, EventType.RESPAWN);
          const seat = this.seats[e.target];
          if (seat?.used) {
            seat.teleport = true;
            if (seat.bot !== null) this.resetBot(seat);
          }
          break;
        }
        case MatchEventType.PROTECTION_END:
          this.tell(e.target, e, EventType.PROTECTION_END);
          break;
        case MatchEventType.ARENA_EDGE:
          this.tell(e.target, e, EventType.ARENA_EDGE);
          break;
        case MatchEventType.PHASE:
          this.matchDirty = true;
          this.rosterDirty = true;
          for (let i = 0; i < MAX_PLAYERS; i++) {
            const seat = this.seats[i] as Seat;
            if (seat.used && seat.bot !== null) this.resetBot(seat);
          }
          break;
        case MatchEventType.SCORE:
          this.rosterDirty = true;
          if (m.mode === 'tdm') this.matchDirty = true;
          break;
        case MatchEventType.TEAM:
          this.rosterDirty = true;
          break;
      }
    }
    clearMatchEvents(m);
  }

  /** Queues `e` for one person, as the codec's event `type` (the match's types differ). */
  private tell(slot: number, e: MatchEvent, type: EventType): void {
    const seat = this.seats[slot];
    if (seat?.used && seat.link !== null) this.queueEvent(seat, e, type);
  }

  private tellAll(e: MatchEvent, type: EventType): void {
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const seat = this.seats[i] as Seat;
      if (seat.used && seat.link !== null) this.queueEvent(seat, e, type);
    }
  }

  private queueEvent(seat: Seat, e: MatchEvent, type: EventType): void {
    let at = seat.evHead + seat.evLen;
    if (seat.evLen === EVENT_QUEUE_LENGTH) {
      seat.evHead = (seat.evHead + 1) % EVENT_QUEUE_LENGTH;
      this.stats.eventsDropped++;
    } else {
      seat.evLen++;
    }
    at %= EVENT_QUEUE_LENGTH;
    const d = seat.events[at] as NetEvent;
    d.type = type;
    d.target = e.target;
    d.actor = e.actor < 0 ? NO_SLOT : e.actor;
    d.damage = e.damage;
    d.dir = e.dir;
    d.head = e.head;
    d.lethal = e.lethal;
    d.cause = elimCause(e.cause);
    d.weapon = e.weapon < 0 ? NO_WEAPON : e.weapon;
    d.ticks = e.ticks;
  }

  /** Sends the match and roster messages that changed; returns the milliseconds spent sending. */
  private flushMessages(): number {
    let sent = 0;
    if (this.matchDirty) {
      this.matchDirty = false;
      sent += this.broadcast(encodeServerMessage({ t: 'match', match: this.matchInfo() }));
    }
    if (this.rosterDirty) {
      this.rosterDirty = false;
      sent += this.broadcast(encodeServerMessage({ t: 'roster', roster: this.rosterEntries() }));
    }
    return sent;
  }

  /** Sends `text` to every linked person; returns the milliseconds spent sending. */
  private broadcast(text: string): number {
    const start = performance.now();
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const link = (this.seats[i] as Seat).link;
      if (link !== null) link.sendText(text);
    }
    return performance.now() - start;
  }

  /**
   * Sends their snapshots to the linked people whose turn it is on `tick` (`snapshotPhase`);
   * returns the milliseconds spent sending.
   */
  private sendSnapshots(tick: number): number {
    const phase = tick % SNAPSHOT_INTERVAL_TICKS;
    const seats = this.seats;
    let due = false;
    for (let i = 0; i < MAX_PLAYERS && !due; i++) {
      const link = (seats[i] as Seat).link;
      due = link?.open === true && snapshotPhase(i, this.stagger) === phase;
    }
    if (!due) return 0;

    const remotes = this.remotes;
    let sent = 0;
    let count = 0;
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const seat = seats[i] as Seat;
      if (!seat.used || this.matchSeat(i).state === MatchSeatState.JOINING) continue;
      fillRemote(remotes[count] as RemotePlayer, seat);
      count++;
    }

    const s = this.snapshot;
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const seat = seats[i] as Seat;
      const link = seat.link;
      if (link === null || !link.open || snapshotPhase(i, this.stagger) !== phase) continue;
      if (link.bufferedAmount > SNAPSHOT_SKIP_BYTES) {
        // Flags and events carry over to the next snapshot this client gets.
        this.stats.snapshotsSkipped++;
        continue;
      }
      s.tick = tick;
      s.ack = seat.ack;
      s.queue = seat.qLen;
      s.teleport = seat.teleport;
      s.starved = seat.starved;
      s.ownLength = writePlayerState(s.ownView, 0, seat.player);
      let n = 0;
      for (let k = 0; k < count; k++) {
        const r = remotes[k] as RemotePlayer;
        if (r.slot !== i) copyRemote(s.players[n++] as RemotePlayer, r);
      }
      s.playerCount = n;
      let e = 0;
      while (seat.evLen > 0 && e < MAX_EVENTS_PER_SNAPSHOT) {
        copyEvent(s.events[e++] as NetEvent, seat.events[seat.evHead] as NetEvent);
        seat.evHead = (seat.evHead + 1) % EVENT_QUEUE_LENGTH;
        seat.evLen--;
      }
      s.eventCount = e;
      const bytes = encodeSnapshot(this.writer, s);
      const start = performance.now();
      link.sendBinary(bytes);
      sent += performance.now() - start;
      seat.teleport = false;
      seat.starved = false;
    }
    return sent;
  }

  private topUpBots(): void {
    if (this.fillBots === null) return;
    const target = this.humanCount() === 0 ? 0 : this.botFill;
    try {
      this.fillBots(this, target);
    } catch (err) {
      this.stats.botErrors++;
      this.log.warn(`room ${this.code}: fillBots threw: ${describeError(err)}`);
    }
  }

  // -------------------------------------------------------------------------------------------
  // Seat bookkeeping

  private matchSeat(slot: number): MatchSeat {
    return this.match.seats[slot] as MatchSeat;
  }

  private humanSeat(slot: number): Seat | null {
    const seat = this.seats[slot];
    return !this.disposed && seat?.human ? seat : null;
  }

  private freeSlot(): number {
    for (let i = 0; i < MAX_PLAYERS; i++) if (!(this.seats[i] as Seat).used) return i;
    return -1;
  }

  /**
   * The free slot a joining person takes, or -1 when none is free: the lowest free slot of the
   * snapshot phase (lagcomp.ts `snapshotPhase`) with the fewest people, among the phases with one
   * free, so each tick sends to about as many. Detached people count, as their slot waits for
   * them; bots don't, as they get no snapshots. On a tie it is the lowest free slot, so a room
   * without bots fills 0, 1, 2, …, and with the stagger off (one phase) it is always the lowest.
   */
  private joinSlot(): number {
    let best = -1;
    let fewest = MAX_PLAYERS + 1;
    for (let i = 0; i < MAX_PLAYERS; i++) {
      if ((this.seats[i] as Seat).used) continue;
      const people = this.peopleInPhase(snapshotPhase(i, this.stagger));
      if (people < fewest) {
        best = i;
        fewest = people;
      }
    }
    return best;
  }

  /** People (linked or detached) in the slots whose snapshots go out at `phase`. */
  private peopleInPhase(phase: number): number {
    let n = 0;
    for (let i = 0; i < MAX_PLAYERS; i++) {
      if ((this.seats[i] as Seat).human && snapshotPhase(i, this.stagger) === phase) n++;
    }
    return n;
  }

  /**
   * The bot a joining person replaces, or -1 when no bot is seated: the newest bot on the bigger
   * team (tdm), else the newest. In a full room, where the person takes that bot's slot, a bot in
   * the snapshot phase with fewer people goes before a newer one, as in `joinSlot` (only with the
   * stagger on: off, there is one phase); the team still comes first. bots.ts removes the same bot
   * when the room has too many.
   */
  botToEvict(): number {
    let team = -1;
    if (this.mode === 'tdm') {
      const a = matchTeamSize(this.match, 0);
      const b = matchTeamSize(this.match, 1);
      if (a !== b) team = a > b ? 0 : 1;
    }
    const full = this.freeSlot() < 0;
    let best = -1;
    let bestRank = -1;
    let bestOrder = 0;
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const seat = this.seats[i] as Seat;
      if (!seat.used || seat.bot === null) continue;
      // The team outranks the phase (a phase never has more than MAX_PLAYERS people); a tie
      // goes to the newest.
      let rank = team < 0 || seat.team === team ? 2 * MAX_PLAYERS : 0;
      if (full) rank += MAX_PLAYERS - this.peopleInPhase(snapshotPhase(i, this.stagger));
      if (rank > bestRank || (rank === bestRank && seat.botOrder > bestOrder)) {
        best = i;
        bestRank = rank;
        bestOrder = seat.botOrder;
      }
    }
    return best;
  }

  /** Seats someone fresh in `seat`: a new name, empty queues, and joining the match. */
  private occupy(seat: Seat, name: string, brain: BotBrain | null): void {
    const slot = seat.slot;
    const taken: string[] = [];
    for (const other of this.seats) if (other.used && other !== seat) taken.push(other.name);
    seat.used = true;
    seat.bot = brain;
    seat.botOrder = brain === null ? 0 : ++this.botCounter;
    seat.name = dedupeName(name, taken);
    seat.link = null;
    seat.token = '';
    seat.away = false;
    seat.clearQueue();
    seat.lastSeq = 0;
    seat.ack = 0;
    seat.botSeq = 0;
    copyCommand(seat.cmd, ZERO_COMMAND);
    seat.teleport = true;
    seat.starved = false;
    seat.holdBudget = STARVE_HOLD_TICKS;
    seat.attacksNow = 0;
    seat.attacksPrev = 0;
    seat.clearEvents();
    const p = seat.player;
    resetPlayer(p, 0, 0, 0, 0, this.tuning);
    // Not in play until the match spawns it at the end of the next step.
    p.alive = false;
    p.buttons = 0;
    p.weapon.prevButtons = 0;
    clearStepEvents(seat.ev);
    this.lagComp.clearSeat(slot);
    seat.team = toTeam(joinMatch(this.match, slot));
    this.players[slot] = p;
    this.stepEvents[slot] = seat.ev;
  }

  private vacate(seat: Seat): void {
    const slot = seat.slot;
    if (seat.bot !== null) this.resetBot(seat);
    leaveMatch(this.match, slot);
    this.lagComp.clearSeat(slot);
    seat.used = false;
    seat.bot = null;
    seat.botOrder = 0;
    seat.link = null;
    seat.name = '';
    seat.token = '';
    seat.team = null;
    seat.away = false;
    seat.clearQueue();
    seat.clearEvents();
    seat.teleport = false;
    seat.starved = false;
    seat.attacksNow = 0;
    seat.attacksPrev = 0;
    seat.player.alive = false;
    this.players[slot] = null;
    this.stepEvents[slot] = null;
  }

  private resetBot(seat: Seat): void {
    try {
      seat.bot?.reset?.(this, seat.slot);
    } catch (err) {
      this.botError(seat, 'reset', err);
    }
  }

  private botError(seat: Seat, what: string, err: unknown): void {
    this.stats.botErrors++;
    if (this.stats.botErrors <= BOT_ERRORS_LOGGED) {
      this.log.warn(
        `room ${this.code}: bot ${seat.slot} (${seat.name}) ${what} threw: ${describeError(err)}`,
      );
    }
  }

  // -------------------------------------------------------------------------------------------
  // Messages

  private sendWelcome(seat: Seat, link: ClientLink): void {
    link.sendJson({
      t: 'welcome',
      protocol: PROTOCOL_VERSION,
      id: seat.slot,
      room: this.code,
      private: this.isPrivate,
      tick: this.currentTick,
      match: this.matchInfo(),
      roster: this.rosterEntries(),
      tuning: this.tuning,
      resume: seat.token,
    });
  }

  private matchInfo(): MatchInfo {
    const m = this.match;
    const tdm = m.mode === 'tdm';
    return {
      mode: m.mode,
      phase: m.phase,
      arena: m.arenaId,
      seed: m.seed,
      phaseEndTick: m.phaseEndTick >>> 0,
      scoreLimit: Math.min(m.scoreLimit, MAX_U16),
      teamScores: tdm ? [u16(m.teamScores[0]), u16(m.teamScores[1])] : [0, 0],
      winner: m.phase === 'scoreboard' && m.winner >= 0 ? m.winner : null,
    };
  }

  private rosterEntries(): RosterEntry[] {
    const out: RosterEntry[] = [];
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const seat = this.seats[i] as Seat;
      if (!seat.used) continue;
      const ms = this.matchSeat(i);
      out.push({
        id: i,
        name: seat.name,
        team: seat.team,
        bot: seat.bot !== null,
        away: seat.bot === null && (seat.away || seat.link === null),
        eliminations: u16(ms.eliminations),
        timesEliminated: u16(ms.timesEliminated),
      });
    }
    return out;
  }
}

// ---------------------------------------------------------------------------------------------
// Helpers

const ZERO_COMMAND: Readonly<Command> = Object.freeze(createCommand());

function toTeam(team: number): Team | null {
  return team === 0 || team === 1 ? team : null;
}

function isU32(v: unknown): v is number {
  return Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 0xffffffff;
}

function isCount(v: unknown): v is number {
  return Number.isSafeInteger(v) && (v as number) >= 0;
}

/** How long `phase` lasts under `rules`, in ticks (as match.ts counts them). */
function phaseTicks(rules: Readonly<MatchRules>, phase: MatchPhase): number {
  const seconds =
    phase === 'warmup' ? rules.warmup : phase === 'live' ? rules.timeLimit : rules.scoreboard;
  return Math.round(seconds * TICK_RATE);
}

function u16(v: number | undefined): number {
  return v === undefined || !(v > 0) ? 0 : Math.min(Math.floor(v), MAX_U16);
}

/** The snapshot codec's cause for a match.ts `EliminationCause`. */
function elimCause(cause: number): ElimCause {
  switch (cause) {
    case EliminationCause.ATTACK:
      return ElimCause.ATTACK;
    case EliminationCause.FALL:
      return ElimCause.FALL;
    case EliminationCause.ARENA_EDGE:
      return ElimCause.ARENA_EDGE;
    default:
      return ElimCause.OTHER;
  }
}

/** No movement, no buttons, facing where the player faces. */
function idleCommand(cmd: Command, p: PlayerState): void {
  cmd.moveX = 0;
  cmd.moveZ = 0;
  cmd.buttons = 0;
  cmd.yaw = p.yaw;
  cmd.pitch = p.pitch;
}

function fillRemote(r: RemotePlayer, seat: Seat): void {
  const p = seat.player;
  const w = p.weapon;
  r.slot = seat.slot;
  r.x = p.pos.x;
  r.y = p.pos.y;
  r.z = p.pos.z;
  r.yaw = p.yaw;
  r.pitch = p.pitch;
  r.crouch = p.crouching;
  r.ads = w.ads >= 0.5;
  r.weapon = w.slot === 1 ? 1 : 0;
  r.inPlay = p.alive;
  r.attacks = seat.attacksPrev + seat.attacksNow;
  r.reloading = w.phase === WeaponPhase.RELOAD;
  r.protection = p.invulnerable;
}

function copyRemote(d: RemotePlayer, s: RemotePlayer): void {
  d.slot = s.slot;
  d.x = s.x;
  d.y = s.y;
  d.z = s.z;
  d.yaw = s.yaw;
  d.pitch = s.pitch;
  d.crouch = s.crouch;
  d.ads = s.ads;
  d.weapon = s.weapon;
  d.inPlay = s.inPlay;
  d.attacks = s.attacks;
  d.reloading = s.reloading;
  d.protection = s.protection;
}

function copyEvent(d: NetEvent, s: NetEvent): void {
  d.type = s.type;
  d.target = s.target;
  d.actor = s.actor;
  d.damage = s.damage;
  d.dir = s.dir;
  d.head = s.head;
  d.lethal = s.lethal;
  d.cause = s.cause;
  d.weapon = s.weapon;
  d.ticks = s.ticks;
}

function describeError(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
