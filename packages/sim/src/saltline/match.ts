/**
 * Match rules for online play: FFA and TDM scoring, elimination credit, respawn and spawn
 * protection, score and time limits, the arena-edge countdown and spawn choice.
 *
 * The server keeps one `MatchState` per room. Each tick it steps every seat, applies attack
 * damage with `matchDamage` (never a raw `damagePlayer`), then calls `stepMatch` once, drains
 * `m.events[0..m.eventCount)` and calls `clearMatchEvents`. Seats are the room's slots;
 * `players` and the step events are slot-indexed arrays with null for empty seats.
 *
 * Single-player's rules (`packages/saltline/src/modes/index.js`, `campus/hifi/arena.js`) differ:
 * there the player's eliminations are credited to the nearest bot, protection only times out,
 * the arena rotates every 180 s without an edge countdown, and there is no warm-up or scoreboard.
 * Online, credit goes to the last player who dealt damage (it lapses once health is full again),
 * attacking ends protection, each match keeps one arena, and leaving it starts a countdown.
 */
import { type Nav, type NavWorld, navFor } from './nav.ts';
import { damagePlayer } from './player.ts';
import { hash32, Rng } from './rng.ts';
import { type PlayerState, resetPlayer } from './state.ts';
import type { Tuning } from './tuning.ts';
import { Btn, TICK_RATE, type Vec3 } from './types.ts';
import { createMoveResult, type MoveResult, STEP_HEIGHT } from './world.ts';

export type MatchModeName = 'ffa' | 'tdm';
export type MatchPhaseName = 'warmup' | 'live' | 'scoreboard';

/** The phases in order. A PHASE event's `value` indexes this list. */
export const MATCH_PHASES: readonly MatchPhaseName[] = Object.freeze([
  'warmup',
  'live',
  'scoreboard',
]);

/**
 * Match event types. 1–5 equal the snapshot codec's `EventType` values; PHASE, SCORE and TEAM
 * mean the match info or the roster changed.
 */
export const MatchEventType = {
  HIT: 1,
  ELIMINATION: 2,
  RESPAWN: 3,
  PROTECTION_END: 4,
  ARENA_EDGE: 5,
  PHASE: 6,
  SCORE: 7,
  TEAM: 8,
} as const;

/** Why a player went out of play. Equal to the snapshot codec's `ElimCause` values. */
export const EliminationCause = { ATTACK: 0, FALL: 1, ARENA_EDGE: 2, OTHER: 3 } as const;

/** Seconds within which prior damage credits environmental kills and assists (V-GAME-023). */
export const CREDIT_WINDOW_SECONDS = 10;
/** Minimum damage dealt within `CREDIT_WINDOW_SECONDS` by a non-killer to earn an assist (V-GAME-023). */
export const ASSIST_DAMAGE_MIN = 25;
/** Optional button bit for throwing equipment/grenades (`Command.buttons`, V-GAME-027). */
export const BTN_THROW = 256;

/** Rich elimination cause categories for the kill feed, death card, and stats (V-GAME-024). */
export const EliminationCauseKind = {
  WEAPON: 'weapon',
  HEADSHOT: 'headshot',
  EXPLOSION: 'explosion',
  MELEE: 'melee',
  FALL: 'fall',
  ZONE: 'zone',
  RESCUE: 'rescue',
  VEHICLE: 'vehicle',
  SELF: 'self',
  TEAM_KILL: 'team_kill',
} as const;

export type EliminationCauseKindName =
  (typeof EliminationCauseKind)[keyof typeof EliminationCauseKind];

/** Canonical kill-feed icon identifier per `EliminationCauseKind` (V-GAME-024). */
export const ELIMINATION_ICON_IDS: Readonly<Record<EliminationCauseKindName, string>> =
  Object.freeze({
    weapon: 'icon-kill-weapon',
    headshot: 'icon-kill-headshot',
    explosion: 'icon-kill-explosion',
    melee: 'icon-kill-melee',
    fall: 'icon-kill-fall',
    zone: 'icon-kill-zone',
    rescue: 'icon-kill-rescue',
    vehicle: 'icon-kill-vehicle',
    self: 'icon-kill-self',
    team_kill: 'icon-kill-team',
  });

export function eliminationIconId(causeKind: EliminationCauseKindName): string {
  return ELIMINATION_ICON_IDS[causeKind];
}

/** Rich kill-feed / death-card elimination record (V-GAME-023, V-GAME-024, V-GAME-026). */
export interface KillFeedEntry {
  tick: number;
  victim: number;
  /** Credited killer seat (-1 when environmental without damager; `victim` on `self`; teammate on `team_kill`). */
  killer: number;
  /** Seat ids that earned an assist (entries `[0, assistCount)` are active, ascending slot order). */
  readonly assisters: number[];
  assistCount: number;
  /** Wire-compatible `EliminationCause` value. */
  cause: number;
  /** Rich cause category. */
  causeKind: EliminationCauseKindName;
  /** Kill-feed icon identifier. */
  iconId: string;
  /** Weapon slot (0 primary, 1 sidearm, -1 none). */
  weapon: number;
  /** Weapon/source identifier (e.g. 'm4a1', 'm17', 'frag', 'knife', '' when none). */
  weaponId: string;
  headshot: boolean;
  selfKill: boolean;
  teamKill: boolean;
  /** 3D distance between killer and victim, m (0 without a distinct killer). */
  distanceM: number;
  /** Killer's remaining health at elimination (0 without a distinct killer). */
  killerHealth: number;
  /** Respawn countdown in seconds. */
  respawnSeconds: number;
}

export function createKillFeedEntry(seatCapacity = 16): KillFeedEntry {
  return {
    tick: 0,
    victim: -1,
    killer: -1,
    assisters: new Array<number>(seatCapacity).fill(-1),
    assistCount: 0,
    cause: EliminationCause.OTHER,
    causeKind: EliminationCauseKind.FALL,
    iconId: ELIMINATION_ICON_IDS.fall,
    weapon: -1,
    weaponId: '',
    headshot: false,
    selfKill: false,
    teamKill: false,
    distanceM: 0,
    killerHealth: 0,
    respawnSeconds: 0,
  };
}

/** Returns an immutable snapshot copy of a pooled `KillFeedEntry` with `assisters` trimmed to `assistCount`. */
export function eliminationFeedEntry(entry: Readonly<KillFeedEntry>): KillFeedEntry {
  return {
    tick: entry.tick,
    victim: entry.victim,
    killer: entry.killer,
    assisters: entry.assisters.slice(0, entry.assistCount),
    assistCount: entry.assistCount,
    cause: entry.cause,
    causeKind: entry.causeKind,
    iconId: entry.iconId,
    weapon: entry.weapon,
    weaponId: entry.weaponId,
    headshot: entry.headshot,
    selfKill: entry.selfKill,
    teamKill: entry.teamKill,
    distanceM: entry.distanceM,
    killerHealth: entry.killerHealth,
    respawnSeconds: entry.respawnSeconds,
  };
}

export interface MatchDamageOptions {
  /** Optional weapon/source identifier (e.g. 'm4a1', 'm17', 'frag', 'knife', 'bus'). */
  weaponId?: string;
  /** Delivery category when not a standard firearm shot. */
  damageKind?: 'weapon' | 'explosion' | 'melee' | 'vehicle';
  /** True allows `actor === target` self-damage (e.g. own explosion/vehicle). */
  allowSelf?: boolean;
  /** Friendly-fire multiplier in TDM (> 0 enables team damage & team-kill tracking; default 0). */
  friendlyFireScale?: number;
}

/** Where a seat is in the respawn cycle. */
export const MatchSeatState = {
  /** Nobody in the seat. */
  EMPTY: 0,
  /** Joined; spawns at the next `stepMatch`. */
  JOINING: 1,
  /** Spawned and in play. */
  IN_PLAY: 2,
  /** Out of play, waiting for `respawnTick`. */
  OUT: 3,
} as const;

/** Match settings, in seconds and metres. */
export interface MatchRules {
  /** FFA: eliminations that win the match. */
  ffaScoreLimit: number;
  /** TDM: team eliminations that win the match. */
  tdmScoreLimit: number;
  /** Length of the live phase, s. */
  timeLimit: number;
  /** Warm-up before each match (no scoring), s. */
  warmup: number;
  /** Scoreboard after each match, s. */
  scoreboard: number;
  /** From elimination to respawn, s. */
  respawnDelay: number;
  /** Spawn protection, s. Attacking ends it early. */
  protection: number;
  /** Time outside the arena before going out of play, s. */
  edgeCountdown: number;
  /** A spawn should be at least this far from every opponent (horizontally), m. */
  spawnMinDistance: number;
  /** Spawn points sampled per spawn. */
  spawnCandidates: number;
  /** Spawn points are sampled within this fraction of the arena radius. */
  spawnRadius: number;
  /** Line-of-sight rays the spawn checks may cast per tick, across all spawns of that tick. */
  spawnSightRays: number;
}

/** The defaults (fresh object, free to change). */
export function createMatchRules(): MatchRules {
  return {
    ffaScoreLimit: 30,
    tdmScoreLimit: 50,
    timeLimit: 600,
    warmup: 15,
    scoreboard: 10,
    respawnDelay: 3,
    protection: 2,
    edgeCountdown: 5,
    spawnMinDistance: 25,
    spawnCandidates: 40,
    spawnRadius: 0.7,
    spawnSightRays: 128,
  };
}

/** The defaults, frozen. */
export const DEFAULT_MATCH_RULES: Readonly<MatchRules> = Object.freeze(createMatchRules());

/** Where a match is played. bake.ts's `BakeArena` fits. */
export interface MatchArena {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  /** False skips the arena (arena.js `createArenas`); missing counts as usable. */
  readonly usable?: boolean;
}

/**
 * The part of the collision world the match rules use. world.ts's `World` satisfies it. It extends
 * the nav's world: spawn choice runs `moveCapsule` with no velocity to test that a standing player
 * fits, and hands the world to `navFor`.
 */
export interface MatchWorld extends NavWorld {
  lineOfSight(a: Vec3, b: Vec3): boolean;
  readonly terrain: { heightAt(x: number, z: number): number } | null;
  readonly bounds: { readonly min: Vec3; readonly max: Vec3 };
}

/** The step events `stepMatch` reads. state.ts's `StepEvents` satisfies it. */
export interface MatchStepEvents {
  /** Damage the movement step applied (falls, sea rescue), hp. */
  readonly damaged: number;
  /** Attacks made this tick. */
  readonly attackCount: number;
  /** Optional out-of-world / sea rescue flag (`MoveEvents.rescued`, V-GAME-024). */
  readonly rescued?: boolean;
  /** Optional throw/grenade action flag ending spawn protection early (V-GAME-027). */
  readonly threw?: boolean;
}

/** One seat's standing in the match. */
export interface MatchSeat {
  readonly id: number;
  /** A `MatchSeatState` value. */
  state: number;
  /** 0 or 1 in TDM; -1 in FFA and while empty. */
  team: number;
  /** Opponents this seat eliminated in the live phase. */
  eliminations: number;
  /** Assists (>= 25 damage within 10 s on an opponent eliminated by another player) in the live phase. */
  assists: number;
  /** Times this seat went out of play in the live phase. */
  timesEliminated: number;
  /** The last seat that damaged this one, credited with its elimination; -1 for none. */
  lastDamager: number;
  /** Tick when `lastDamager` most recently damaged this seat; -1 for none. */
  lastDamageTick: number;
  /** That seat's weapon (`Slot`), -1 for none. */
  lastWeapon: number;
  /** That damage hit the head. */
  lastHead: boolean;
  /** OUT: the tick it respawns at; -1 until `stepMatch` schedules it, and in other states. */
  respawnTick: number;
  /** The tick spawn protection ends at; -1 when unprotected. */
  protectionEndTick: number;
  /** Outside the arena: the tick it goes out of play at; -1 while inside. */
  edgeTick: number;
  /** The tick of the last spawn; -1 before the first. */
  spawnTick: number;
}

/**
 * One match event. Fields that don't apply to the type keep their defaults (-1 for seats and
 * weapons, 0, false). The fields follow the snapshot codec's `NetEvent`; -1 maps to `NO_SLOT` or
 * `NO_WEAPON`.
 */
export interface MatchEvent {
  /** A `MatchEventType` value. */
  type: number;
  /** The seat the event is about. -1 for PHASE. */
  target: number;
  /** HIT, ELIMINATION: the attacker (credit); SCORE: the seat that scored; -1 for none. */
  actor: number;
  /** HIT: damage dealt, hp. */
  damage: number;
  /** HIT: world yaw from the target toward the attacker, rad (0 without one). */
  dir: number;
  /** HIT, ELIMINATION: a head hit. */
  head: boolean;
  /** HIT: the hit eliminated the target. */
  lethal: boolean;
  /** ELIMINATION (and HIT): an `EliminationCause` value; OTHER elsewhere. */
  cause: number;
  /** HIT, ELIMINATION by attack: the weapon (`Slot`); -1 otherwise. */
  weapon: number;
  /** ARENA_EDGE: ticks left before going out of play; 0 = back inside. */
  ticks: number;
  /** PHASE: index into MATCH_PHASES; SCORE: the scorer's eliminations (TDM: its team's score);
   * TEAM: the new team. */
  value: number;
}

export function createMatchEvent(): MatchEvent {
  return {
    type: MatchEventType.HIT,
    target: -1,
    actor: -1,
    damage: 0,
    dir: 0,
    head: false,
    lethal: false,
    cause: EliminationCause.OTHER,
    weapon: -1,
    ticks: 0,
    value: 0,
  };
}

/** A room's match. Read the match info and roster straight off it. */
export interface MatchState {
  readonly rules: Readonly<MatchRules>;
  readonly mode: MatchModeName;
  phase: MatchPhaseName;
  /** The tick of the last `stepMatch` (the creation tick before it). */
  tick: number;
  /** The tick the current phase ends at. */
  phaseEndTick: number;
  /** The room's seed (u32). It stays the same for the room's lifetime. */
  readonly seed: number;
  /** Matches started in this room; 0 for the first. */
  matchIndex: number;
  readonly arenas: ArrayLike<MatchArena>;
  /** Index of the current arena in `arenas`. */
  arenaIndex: number;
  arenaId: string;
  arenaX: number;
  arenaZ: number;
  arenaRadius: number;
  /** Eliminations (FFA, per seat) or team eliminations (TDM) that win. */
  readonly scoreLimit: number;
  /** TDM team scores [team 0, team 1]; zeros in FFA. */
  readonly teamScores: number[];
  /** The winning seat (FFA) or team (TDM) once decided; -1 while undecided and on a draw. */
  winner: number;
  readonly seats: MatchSeat[];
  /** Event pool: entries [0, eventCount) are this tick's events, oldest first. */
  readonly events: MatchEvent[];
  eventCount: number;
  /** Kill-feed pool: entries [0, killFeedCount) are this tick's rich elimination records. */
  readonly killFeed: KillFeedEntry[];
  killFeedCount: number;
  /** Line-of-sight rays left for spawn checks this tick. */
  sightBudget: number;
}

export interface MatchOptions {
  mode: MatchModeName;
  /** The room's seed; it picks the first arena and seeds spawn choice. */
  seed: number;
  /** The tick the first warm-up starts at. */
  tick: number;
  /** At least one; the first usable arena is picked from the seed, then they rotate. */
  arenas: ArrayLike<MatchArena>;
  /** Seat count (default 16). */
  seats?: number;
  rules?: Readonly<MatchRules>;
}

const NONE = -1;
const EVENT_POOL = 64;
const ASSIST_RING = 128;
const CREDIT_WINDOW_TICKS = CREDIT_WINDOW_SECONDS * TICK_RATE;
const PROTECTION_CANCEL_BUTTONS = Btn.ATTACK | Btn.ADS | BTN_THROW;
/** Spawn streams use player ids above any seat's, so they never repeat a weapon stream. */
const SPAWN_STREAM = 0x10000;
/** Spawns keep this far inside the world bounds, m. */
const BOUNDS_MARGIN = 1;
/** A standing player at a spawn point may be pushed this far by solids and still fit, m. */
const SPAWN_PUSH_LIMIT = 0.01;
/** The fallback spawn search's lattice spacing without a nav grid, m (with one: its cells). */
const FALLBACK_STEP = 1;
/** Most standing-fit probes the fallback spawn search makes, after the candidates' own. */
const FALLBACK_PROBES = 512;
const UNSEEN = 0;
const SEEN = 1;
const UNKNOWN = 2;

interface AssistBuffers {
  readonly seatCount: number;
  readonly ringTick: Int32Array;
  readonly ringActor: Int16Array;
  readonly ringDamage: Float64Array;
  readonly ringHead: Int32Array;
  readonly ringLen: Int32Array;
  readonly totals: Float64Array;
}

const assistBuffers = new WeakMap<MatchState, AssistBuffers>();

function getAssistBuffers(m: MatchState): AssistBuffers {
  let b = assistBuffers.get(m);
  if (b === undefined) {
    const n = m.seats.length;
    b = {
      seatCount: n,
      ringTick: new Int32Array(n * ASSIST_RING).fill(-1),
      ringActor: new Int16Array(n * ASSIST_RING).fill(-1),
      ringDamage: new Float64Array(n * ASSIST_RING),
      ringHead: new Int32Array(n),
      ringLen: new Int32Array(n),
      totals: new Float64Array(n),
    };
    assistBuffers.set(m, b);
  }
  return b;
}

function recordAssistHit(
  m: MatchState,
  target: number,
  actor: number,
  amount: number,
  hitTick: number,
): void {
  const b = getAssistBuffers(m);
  if (target < 0 || target >= b.seatCount) return;
  const base = target * ASSIST_RING;
  const head = b.ringHead[target] as number;
  const len = b.ringLen[target] as number;
  const writeIdx = len < ASSIST_RING ? (head + len) % ASSIST_RING : head;
  b.ringTick[base + writeIdx] = hitTick;
  b.ringActor[base + writeIdx] = actor;
  b.ringDamage[base + writeIdx] = amount;
  if (len < ASSIST_RING) {
    b.ringLen[target] = len + 1;
  } else {
    b.ringHead[target] = (head + 1) % ASSIST_RING;
  }
}

function clearTargetAssistRing(m: MatchState, target: number): void {
  const b = getAssistBuffers(m);
  if (target < 0 || target >= b.seatCount) return;
  b.ringHead[target] = 0;
  b.ringLen[target] = 0;
}

function clearAllAssistRings(m: MatchState): void {
  const b = getAssistBuffers(m);
  b.ringHead.fill(0);
  b.ringLen.fill(0);
}

function scrubLeaverFromAssists(m: MatchState, leaver: number): void {
  const b = getAssistBuffers(m);
  for (let t = 0; t < b.seatCount; t++) {
    const len = b.ringLen[t] as number;
    if (len === 0) continue;
    const base = t * ASSIST_RING;
    const head = b.ringHead[t] as number;
    for (let k = 0; k < len; k++) {
      const idx = base + ((head + k) % ASSIST_RING);
      if (b.ringActor[idx] === leaver) b.ringActor[idx] = -1;
    }
  }
}

function defaultWeaponIdForSlot(weapon: number): string {
  if (weapon === 0) return 'm4a1';
  if (weapon === 1) return 'm17';
  return '';
}

function recentDamager(s: MatchSeat, tick: number): number {
  if (s.lastDamager < 0) return NONE;
  if (s.lastDamageTick >= 0 && tick - s.lastDamageTick > CREDIT_WINDOW_TICKS) return NONE;
  return s.lastDamager;
}

function ticksOf(seconds: number): number {
  return Math.round(seconds * TICK_RATE);
}

/** A match in its first warm-up, with every seat empty. Throws without arenas. */
export function createMatch(o: MatchOptions): MatchState {
  if (o.arenas.length === 0) throw new RangeError('a match needs at least one arena');
  const rules = o.rules ?? DEFAULT_MATCH_RULES;
  const seatCount = o.seats ?? 16;
  const seats: MatchSeat[] = [];
  for (let i = 0; i < seatCount; i++) {
    seats.push({
      id: i,
      state: MatchSeatState.EMPTY,
      team: NONE,
      eliminations: 0,
      assists: 0,
      timesEliminated: 0,
      lastDamager: NONE,
      lastDamageTick: NONE,
      lastWeapon: NONE,
      lastHead: false,
      respawnTick: NONE,
      protectionEndTick: NONE,
      edgeTick: NONE,
      spawnTick: NONE,
    });
  }
  const events: MatchEvent[] = [];
  const killFeed: KillFeedEntry[] = [];
  for (let i = 0; i < EVENT_POOL; i++) {
    events.push(createMatchEvent());
    killFeed.push(createKillFeedEntry(seatCount));
  }
  const m: MatchState = {
    rules,
    mode: o.mode,
    phase: 'warmup',
    tick: o.tick,
    phaseEndTick: o.tick + ticksOf(rules.warmup),
    seed: o.seed >>> 0,
    matchIndex: 0,
    arenas: o.arenas,
    arenaIndex: 0,
    arenaId: '',
    arenaX: 0,
    arenaZ: 0,
    arenaRadius: 0,
    scoreLimit: o.mode === 'tdm' ? rules.tdmScoreLimit : rules.ffaScoreLimit,
    teamScores: [0, 0],
    winner: NONE,
    seats,
    events,
    eventCount: 0,
    killFeed,
    killFeedCount: 0,
    sightBudget: rules.spawnSightRays,
  };
  getAssistBuffers(m);
  const usable = usableArenaCount(o.arenas);
  setArena(m, nthUsableArena(o.arenas, hash32(m.seed) % usable));
  return m;
}

/** Empties the event and kill-feed lists; call after draining `m.events`. */
export function clearMatchEvents(m: MatchState): void {
  m.eventCount = 0;
  m.killFeedCount = 0;
}

/** Seats that aren't empty on `team`. */
export function matchTeamSize(m: MatchState, team: number): number {
  let n = 0;
  for (let i = 0; i < m.seats.length; i++) {
    const s = m.seats[i] as MatchSeat;
    if (s.state !== MatchSeatState.EMPTY && s.team === team) n++;
  }
  return n;
}

/**
 * Puts someone in seat `id`, with no score. In TDM it joins the smaller team (on a tie, the one
 * behind on score, then team 0). The next `stepMatch` spawns it. Returns its team (-1 in FFA).
 */
export function joinMatch(m: MatchState, id: number): number {
  const s = m.seats[id];
  if (s === undefined) throw new RangeError(`seat ${id} is out of range`);
  if (s.state !== MatchSeatState.EMPTY) return s.team;
  clearSeat(s);
  s.state = MatchSeatState.JOINING;
  if (m.mode === 'tdm') {
    const a = matchTeamSize(m, 0);
    const b = matchTeamSize(m, 1);
    const scoreA = m.teamScores[0] as number;
    const scoreB = m.teamScores[1] as number;
    s.team = a !== b ? (a < b ? 0 : 1) : scoreA !== scoreB ? (scoreA < scoreB ? 0 : 1) : 0;
  }
  return s.team;
}

/** Empties seat `id`. Credit and assist history others owed to it lapse. */
export function leaveMatch(m: MatchState, id: number): void {
  const s = m.seats[id];
  if (s === undefined || s.state === MatchSeatState.EMPTY) return;
  clearSeat(s);
  clearTargetAssistRing(m, id);
  scrubLeaverFromAssists(m, id);
  for (let i = 0; i < m.seats.length; i++) {
    const o = m.seats[i] as MatchSeat;
    if (o.lastDamager === id) clearCredit(o);
  }
}

/**
 * Applies attack damage from seat `actor` (-1 for none) to seat `target`. Ignored on the
 * scoreboard, for targets out of play or protected, against oneself (unless `opts.allowSelf`) and
 * between TDM teammates (unless `opts.friendlyFireScale > 0`). Records credit/assists and emits HIT;
 * a lethal hit also emits ELIMINATION (and SCORE in the live phase). Returns the damage applied.
 */
export function matchDamage(
  m: MatchState,
  players: ArrayLike<PlayerState | null>,
  target: number,
  actor: number,
  amount: number,
  weapon: number,
  head: boolean,
  opts?: MatchDamageOptions,
): number {
  if (m.phase === 'scoreboard') return 0;
  const selfHit = actor >= 0 && actor === target;
  if (selfHit && !opts?.allowSelf) return 0;
  const s = m.seats[target];
  const p = players[target];
  if (s === undefined || s.state !== MatchSeatState.IN_PLAY || !p) return 0;
  const a = actor >= 0 ? m.seats[actor] : undefined;
  if (actor >= 0 && (a === undefined || a.state === MatchSeatState.EMPTY)) return 0;
  const teamHit = a !== undefined && !selfHit && m.mode === 'tdm' && a.team === s.team;
  let applied = amount;
  if (teamHit) {
    const ffScale = opts?.friendlyFireScale ?? 0;
    if (!(ffScale > 0) || !(amount > 0)) return 0;
    applied = Math.max(1, Math.round(amount * ffScale));
  }
  if (!damagePlayer(p, applied)) return 0;
  const hitTick = m.tick + 1;
  if (a !== undefined && !selfHit && !teamHit) {
    s.lastDamager = actor;
    s.lastDamageTick = hitTick;
    s.lastWeapon = weapon;
    s.lastHead = head;
    recordAssistHit(m, target, actor, applied, hitTick);
  }
  const e = pushEvent(m, MatchEventType.HIT, target);
  e.actor = a !== undefined ? actor : NONE;
  e.damage = applied;
  const q = a !== undefined ? players[actor] : null;
  e.dir = q && !selfHit ? Math.atan2(-(q.pos.x - p.pos.x), -(q.pos.z - p.pos.z)) : 0;
  e.head = head;
  e.lethal = !p.alive;
  e.cause = selfHit ? EliminationCause.OTHER : EliminationCause.ATTACK;
  e.weapon = a !== undefined ? weapon : NONE;
  if (!p.alive) {
    const kind = opts?.damageKind ?? 'weapon';
    let causeKind: EliminationCauseKindName;
    if (selfHit) causeKind = EliminationCauseKind.SELF;
    else if (teamHit) causeKind = EliminationCauseKind.TEAM_KILL;
    else if (kind === 'explosion') causeKind = EliminationCauseKind.EXPLOSION;
    else if (kind === 'melee') causeKind = EliminationCauseKind.MELEE;
    else if (kind === 'vehicle') causeKind = EliminationCauseKind.VEHICLE;
    else if (head) causeKind = EliminationCauseKind.HEADSHOT;
    else causeKind = EliminationCauseKind.WEAPON;
    const weaponId = opts?.weaponId ?? defaultWeaponIdForSlot(weapon);
    eliminate(m, players, target, e.actor, e.weapon, head, e.cause, causeKind, weaponId, hitTick);
  }
  return applied;
}

/**
 * Advances the match to `tick`, after every seat stepped and every attack was applied: world
 * damage and eliminations from the movement step, protection, the arena edge, the phase clock
 * and respawns (which move the player with `resetPlayer`; RESPAWN means teleport).
 */
export function stepMatch(
  m: MatchState,
  tick: number,
  world: MatchWorld,
  players: ArrayLike<PlayerState | null>,
  events: ArrayLike<MatchStepEvents | null>,
  t: Tuning,
): void {
  m.tick = tick;
  m.sightBudget = m.rules.spawnSightRays;
  const scoreboard = m.phase === 'scoreboard';
  const edgeR2 = m.arenaRadius * m.arenaRadius;
  for (let i = 0; i < m.seats.length; i++) {
    const s = m.seats[i] as MatchSeat;
    const p = players[i];
    if (!p || s.state === MatchSeatState.EMPTY || s.state === MatchSeatState.JOINING) continue;
    const ev = events[i] ?? null;
    const fresh = s.state === MatchSeatState.OUT && s.respawnTick < 0;
    if (ev !== null && ev.damaged > 0 && (s.state === MatchSeatState.IN_PLAY || fresh)) {
      const e = pushEvent(m, MatchEventType.HIT, i);
      e.damage = ev.damaged;
      e.lethal = s.state === MatchSeatState.IN_PLAY && !p.alive;
      e.cause = ev.rescued ? EliminationCause.OTHER : EliminationCause.FALL;
    }
    if (s.state === MatchSeatState.IN_PLAY) {
      if (!p.alive) {
        const rescued = ev?.rescued === true;
        const cause =
          !rescued && ev !== null && ev.damaged > 0
            ? EliminationCause.FALL
            : EliminationCause.OTHER;
        const damager = recentDamager(s, tick);
        const causeKind: EliminationCauseKindName = rescued
          ? EliminationCauseKind.RESCUE
          : ev !== null && ev.damaged > 0
            ? EliminationCauseKind.FALL
            : damager >= 0
              ? EliminationCauseKind.FALL
              : EliminationCauseKind.SELF;
        eliminate(m, players, i, damager, NONE, false, cause, causeKind, '', tick);
      } else {
        if (p.health >= p.maxHealth) {
          if (s.lastDamager >= 0) clearCredit(s);
          clearTargetAssistRing(m, i);
        } else if (
          s.lastDamager >= 0 &&
          s.lastDamageTick >= 0 &&
          tick - s.lastDamageTick > CREDIT_WINDOW_TICKS
        ) {
          clearCredit(s);
        }
        const acted =
          (p.buttons & PROTECTION_CANCEL_BUTTONS) !== 0 ||
          (ev !== null && (ev.attackCount > 0 || ev.threw === true));
        if (!scoreboard && s.protectionEndTick >= 0 && (tick >= s.protectionEndTick || acted)) {
          p.invulnerable = false;
          s.protectionEndTick = NONE;
          pushEvent(m, MatchEventType.PROTECTION_END, i);
        }
        if (!scoreboard) {
          const dx = p.pos.x - m.arenaX;
          const dz = p.pos.z - m.arenaZ;
          if (dx * dx + dz * dz > edgeR2) {
            if (s.edgeTick < 0) {
              s.edgeTick = tick + ticksOf(m.rules.edgeCountdown);
              pushEvent(m, MatchEventType.ARENA_EDGE, i).ticks = s.edgeTick - tick;
            } else if (tick >= s.edgeTick) {
              p.invulnerable = false;
              damagePlayer(p, p.health);
              const damager = recentDamager(s, tick);
              eliminate(
                m,
                players,
                i,
                damager,
                NONE,
                false,
                EliminationCause.ARENA_EDGE,
                EliminationCauseKind.ZONE,
                '',
                tick,
              );
            }
          } else if (s.edgeTick >= 0) {
            s.edgeTick = NONE;
            pushEvent(m, MatchEventType.ARENA_EDGE, i).ticks = 0;
          }
        }
      }
    }
    if (s.state === MatchSeatState.OUT && s.respawnTick < 0) {
      s.respawnTick = tick + ticksOf(m.rules.respawnDelay);
    }
  }

  if (m.phase === 'warmup') {
    if (tick >= m.phaseEndTick) startLive(m, tick, world, players, t);
  } else if (m.phase === 'live') {
    if (m.winner >= 0 || tick >= m.phaseEndTick) startScoreboard(m, tick, players);
  } else if (tick >= m.phaseEndTick) {
    startWarmup(m, tick, world, players, t);
  }

  for (let i = 0; i < m.seats.length; i++) {
    const s = m.seats[i] as MatchSeat;
    if (
      s.state === MatchSeatState.JOINING ||
      (s.state === MatchSeatState.OUT &&
        m.phase !== 'scoreboard' &&
        s.respawnTick >= 0 &&
        tick >= s.respawnTick)
    ) {
      spawnSeat(m, i, tick, world, players, t);
    }
  }
}

function clearCredit(s: MatchSeat): void {
  s.lastDamager = NONE;
  s.lastDamageTick = NONE;
  s.lastWeapon = NONE;
  s.lastHead = false;
}

function clearSeat(s: MatchSeat): void {
  s.state = MatchSeatState.EMPTY;
  s.team = NONE;
  s.eliminations = 0;
  s.assists = 0;
  s.timesEliminated = 0;
  clearCredit(s);
  s.respawnTick = NONE;
  s.protectionEndTick = NONE;
  s.edgeTick = NONE;
  s.spawnTick = NONE;
}

function pushEvent(m: MatchState, type: number, target: number): MatchEvent {
  if (m.eventCount === m.events.length) m.events.push(createMatchEvent());
  const e = m.events[m.eventCount++] as MatchEvent;
  e.type = type;
  e.target = target;
  e.actor = NONE;
  e.damage = 0;
  e.dir = 0;
  e.head = false;
  e.lethal = false;
  e.cause = EliminationCause.OTHER;
  e.weapon = NONE;
  e.ticks = 0;
  e.value = 0;
  return e;
}

function pushKillFeed(m: MatchState): KillFeedEntry {
  if (m.killFeedCount === m.killFeed.length) {
    m.killFeed.push(createKillFeedEntry(m.seats.length));
  }
  const f = m.killFeed[m.killFeedCount++] as KillFeedEntry;
  f.tick = 0;
  f.victim = NONE;
  f.killer = NONE;
  f.assistCount = 0;
  f.cause = EliminationCause.OTHER;
  f.causeKind = EliminationCauseKind.FALL;
  f.iconId = ELIMINATION_ICON_IDS.fall;
  f.weapon = NONE;
  f.weaponId = '';
  f.headshot = false;
  f.selfKill = false;
  f.teamKill = false;
  f.distanceM = 0;
  f.killerHealth = 0;
  f.respawnSeconds = 0;
  return f;
}

/** Takes seat `id` out of play (its player already is), records kill-feed/assists, and scores it. */
function eliminate(
  m: MatchState,
  players: ArrayLike<PlayerState | null>,
  id: number,
  actor: number,
  weapon: number,
  head: boolean,
  cause: number,
  causeKind: EliminationCauseKindName,
  weaponId: string,
  elimTick: number,
): void {
  const s = m.seats[id] as MatchSeat;
  const selfKill = causeKind === EliminationCauseKind.SELF;
  const explicitTeamKill = causeKind === EliminationCauseKind.TEAM_KILL;
  const a = actor >= 0 && actor !== id ? m.seats[actor] : undefined;
  // Credit lapses if the damager left or (TDM, without friendly fire) has since switched to this seat's team.
  const teammate = a !== undefined && m.mode === 'tdm' && a.team === s.team;
  const credit =
    !selfKill &&
    !explicitTeamKill &&
    a !== undefined &&
    a.state !== MatchSeatState.EMPTY &&
    !teammate
      ? actor
      : NONE;

  // Compute non-killer assists (>= ASSIST_DAMAGE_MIN within CREDIT_WINDOW_TICKS) without allocations.
  const b = getAssistBuffers(m);
  const totals = b.totals;
  totals.fill(0);
  const ringLen = b.ringLen[id] as number;
  if (ringLen > 0) {
    const base = id * ASSIST_RING;
    const rHead = b.ringHead[id] as number;
    const minTick = elimTick - CREDIT_WINDOW_TICKS;
    for (let k = 0; k < ringLen; k++) {
      const idx = base + ((rHead + k) % ASSIST_RING);
      const tHit = b.ringTick[idx] as number;
      if (tHit < minTick) continue;
      const att = b.ringActor[idx] as number;
      if (att < 0 || att >= b.seatCount || att === id || att === credit) continue;
      if (explicitTeamKill && att === actor) continue;
      const attSeat = m.seats[att] as MatchSeat;
      if (attSeat.state === MatchSeatState.EMPTY) continue;
      if (m.mode === 'tdm' && attSeat.team === s.team) continue;
      totals[att] = (totals[att] as number) + (b.ringDamage[idx] as number);
    }
  }
  clearTargetAssistRing(m, id);

  s.state = MatchSeatState.OUT;
  s.respawnTick = NONE;
  s.protectionEndTick = NONE;
  s.edgeTick = NONE;
  clearCredit(s);

  const eventActor = explicitTeamKill && a !== undefined ? actor : credit;
  const e = pushEvent(m, MatchEventType.ELIMINATION, id);
  e.actor = eventActor;
  e.cause = cause;
  e.weapon = eventActor >= 0 ? weapon : NONE;
  e.head = eventActor >= 0 && head;
  e.lethal = true;

  const feed = pushKillFeed(m);
  feed.tick = elimTick;
  feed.victim = id;
  feed.killer = selfKill ? id : eventActor;
  feed.cause = cause;
  feed.causeKind = causeKind;
  feed.iconId = eliminationIconId(causeKind);
  feed.weapon = eventActor >= 0 ? weapon : NONE;
  feed.weaponId = weaponId;
  feed.headshot = eventActor >= 0 && head;
  feed.selfKill = selfKill;
  feed.teamKill = explicitTeamKill;
  feed.respawnSeconds = m.rules.respawnDelay;
  const victimPlayer = players[id];
  const killerPlayer = eventActor >= 0 ? players[eventActor] : null;
  if (victimPlayer && killerPlayer) {
    const dx = killerPlayer.pos.x - victimPlayer.pos.x;
    const dy = killerPlayer.pos.y - victimPlayer.pos.y;
    const dz = killerPlayer.pos.z - victimPlayer.pos.z;
    feed.distanceM = Math.hypot(dx, dy, dz);
    feed.killerHealth = killerPlayer.health;
  }

  let assistCount = 0;
  const liveScoring = m.phase === 'live' && m.winner < 0;
  for (let j = 0; j < b.seatCount; j++) {
    if ((totals[j] as number) >= ASSIST_DAMAGE_MIN) {
      feed.assisters[assistCount++] = j;
      if (liveScoring) (m.seats[j] as MatchSeat).assists++;
    }
  }
  feed.assistCount = assistCount;

  if (!liveScoring) return;
  s.timesEliminated++;
  let value = 0;
  if (explicitTeamKill && a !== undefined) {
    a.eliminations -= 1;
    value = a.eliminations;
  } else if (credit >= 0) {
    const c = m.seats[credit] as MatchSeat;
    c.eliminations++;
    if (m.mode === 'tdm' && c.team >= 0) {
      value = (m.teamScores[c.team] as number) + 1;
      m.teamScores[c.team] = value;
      if (value >= m.scoreLimit) m.winner = c.team;
    } else {
      value = c.eliminations;
      if (value >= m.scoreLimit) m.winner = credit;
    }
  }
  const sc = pushEvent(m, MatchEventType.SCORE, id);
  sc.actor = explicitTeamKill && a !== undefined ? actor : credit;
  sc.value = value;
}

function resetScores(m: MatchState): void {
  for (let i = 0; i < m.seats.length; i++) {
    const s = m.seats[i] as MatchSeat;
    s.eliminations = 0;
    s.assists = 0;
    s.timesEliminated = 0;
  }
  clearAllAssistRings(m);
  m.teamScores[0] = 0;
  m.teamScores[1] = 0;
  m.winner = NONE;
}

function pushPhase(m: MatchState): void {
  pushEvent(m, MatchEventType.PHASE, NONE).value = MATCH_PHASES.indexOf(m.phase);
}

function startLive(
  m: MatchState,
  tick: number,
  world: MatchWorld,
  players: ArrayLike<PlayerState | null>,
  t: Tuning,
): void {
  m.phase = 'live';
  m.phaseEndTick = tick + ticksOf(m.rules.timeLimit);
  resetScores(m);
  pushPhase(m);
  respawnAll(m, tick, world, players, t);
}

function startScoreboard(
  m: MatchState,
  tick: number,
  players: ArrayLike<PlayerState | null>,
): void {
  if (m.winner < 0) m.winner = decideWinner(m);
  m.phase = 'scoreboard';
  m.phaseEndTick = tick + ticksOf(m.rules.scoreboard);
  pushPhase(m);
  for (let i = 0; i < m.seats.length; i++) {
    const s = m.seats[i] as MatchSeat;
    if (s.state === MatchSeatState.EMPTY) continue;
    if (s.edgeTick >= 0) {
      s.edgeTick = NONE;
      pushEvent(m, MatchEventType.ARENA_EDGE, i).ticks = 0;
    }
    s.protectionEndTick = NONE;
    const p = players[i];
    if (p) p.invulnerable = true;
  }
}

function startWarmup(
  m: MatchState,
  tick: number,
  world: MatchWorld,
  players: ArrayLike<PlayerState | null>,
  t: Tuning,
): void {
  m.matchIndex++;
  setArena(m, nextUsableArena(m.arenas, m.arenaIndex));
  m.phase = 'warmup';
  m.phaseEndTick = tick + ticksOf(m.rules.warmup);
  resetScores(m);
  pushPhase(m);
  if (m.mode === 'tdm') rebalanceTeams(m);
  respawnAll(m, tick, world, players, t);
}

/** Time limit: FFA, most eliminations, then fewest times eliminated; TDM, the higher score. */
function decideWinner(m: MatchState): number {
  if (m.mode === 'tdm') {
    const a = m.teamScores[0] as number;
    const b = m.teamScores[1] as number;
    return a > b ? 0 : b > a ? 1 : NONE;
  }
  let best = NONE;
  let tie = false;
  for (let i = 0; i < m.seats.length; i++) {
    const s = m.seats[i] as MatchSeat;
    if (s.state === MatchSeatState.EMPTY) continue;
    if (best < 0) {
      best = i;
      continue;
    }
    const b = m.seats[best] as MatchSeat;
    const order =
      s.eliminations !== b.eliminations
        ? s.eliminations - b.eliminations
        : b.timesEliminated - s.timesEliminated;
    if (order > 0) {
      best = i;
      tie = false;
    } else if (order === 0) {
      tie = true;
    }
  }
  return tie ? NONE : best;
}

/** Moves seats from the bigger team, highest seat first, until the teams differ by at most 1. */
function rebalanceTeams(m: MatchState): void {
  for (;;) {
    const a = matchTeamSize(m, 0);
    const b = matchTeamSize(m, 1);
    if (Math.abs(a - b) < 2) return;
    const from = a > b ? 0 : 1;
    for (let i = m.seats.length - 1; i >= 0; i--) {
      const s = m.seats[i] as MatchSeat;
      if (s.state !== MatchSeatState.EMPTY && s.team === from) {
        s.team = 1 - from;
        pushEvent(m, MatchEventType.TEAM, i).value = s.team;
        break;
      }
    }
  }
}

function respawnAll(
  m: MatchState,
  tick: number,
  world: MatchWorld,
  players: ArrayLike<PlayerState | null>,
  t: Tuning,
): void {
  // Out of play first, so each spawn only avoids the seats already placed.
  for (let i = 0; i < m.seats.length; i++) {
    const s = m.seats[i] as MatchSeat;
    if (s.state === MatchSeatState.EMPTY) continue;
    s.state = MatchSeatState.OUT;
    s.respawnTick = tick;
    s.edgeTick = NONE;
    s.protectionEndTick = NONE;
  }
  for (let i = 0; i < m.seats.length; i++) {
    if ((m.seats[i] as MatchSeat).state === MatchSeatState.OUT) {
      spawnSeat(m, i, tick, world, players, t);
    }
  }
}

function spawnSeat(
  m: MatchState,
  id: number,
  tick: number,
  world: MatchWorld,
  players: ArrayLike<PlayerState | null>,
  t: Tuning,
): void {
  const s = m.seats[id] as MatchSeat;
  const p = players[id];
  if (!p) return;
  if (m.mode === 'tdm' && s.team >= 0) {
    const other = 1 - s.team;
    if (matchTeamSize(m, s.team) - matchTeamSize(m, other) >= 2) {
      s.team = other;
      pushEvent(m, MatchEventType.TEAM, id).value = other;
    }
  }
  chooseSpawn(m, id, tick, world, players, t.move);
  resetPlayer(p, spawn.x, spawn.y, spawn.z, spawn.yaw, t);
  p.invulnerable = true;
  s.state = MatchSeatState.IN_PLAY;
  s.respawnTick = NONE;
  s.edgeTick = NONE;
  s.protectionEndTick = tick + ticksOf(m.rules.protection);
  s.spawnTick = tick;
  clearCredit(s);
  clearTargetAssistRing(m, id);
  pushEvent(m, MatchEventType.RESPAWN, id);
}

const spawnRng = new Rng();
const spawn = { x: 0, y: 0, z: 0, yaw: 0 };
const eyeFrom: Vec3 = { x: 0, y: 0, z: 0 };
const eyeTo: Vec3 = { x: 0, y: 0, z: 0 };
const probePos: Vec3 = { x: 0, y: 0, z: 0 };
const probeVel: Vec3 = { x: 0, y: 0, z: 0 };
const probeOut: MoveResult = createMoveResult();
const MAX_CLOSE_CANDS = 256;
const closeCandX = new Float64Array(MAX_CLOSE_CANDS);
const closeCandY = new Float64Array(MAX_CLOSE_CANDS);
const closeCandZ = new Float64Array(MAX_CLOSE_CANDS);
const closeCandD2 = new Float64Array(MAX_CLOSE_CANDS);
const closeCandMateD2 = new Float64Array(MAX_CLOSE_CANDS);
const MAX_OPP_ORDER = 128;
const oppSlots = new Int32Array(MAX_OPP_ORDER);
const oppD2 = new Float64Array(MAX_OPP_ORDER);

/**
 * The yaw a player spawned at (x, z) faces: toward the arena's centre, forward being
 * (-sin yaw, -cos yaw); -π at the centre itself. Every spawn gets it (`chooseSpawn`). The server
 * never sends players their own facing, since their inputs carry their view, so a client calls this
 * on its own player's RESPAWN, with the spawn position and the arena `MatchInfo.arena` names.
 */
export function spawnYaw(x: number, z: number, arena: Pick<MatchArena, 'x' | 'z'>): number {
  return Math.atan2(-(arena.x - x), -(arena.z - z));
}

/**
 * Picks seat `id`'s spawn into `spawn`: up to `spawnCandidates` points sampled uniformly within
 * `spawnRadius` of the arena, inside the world bounds, on nav cells joined to the rest of the map
 * (`Nav.spawnable`, so never in a walled-in pocket) and where a standing player fits
 * (`spawnClear`). The first one at least `spawnMinDistance` from every opponent in play and
 * out of their sight wins; failing that, the one farthest from them. When no candidate fits, the
 * point nearest the arena centre that does wins (`nearestFit`); failing even that, the centre.
 * Faces the centre (`spawnYaw`).
 */
function chooseSpawn(
  m: MatchState,
  id: number,
  tick: number,
  world: MatchWorld,
  players: ArrayLike<PlayerState | null>,
  move: Tuning['move'],
): void {
  const rules = m.rules;
  const nav = navFor(world, move);
  const reach = m.arenaRadius * rules.spawnRadius;
  const minD2 = rules.spawnMinDistance * rules.spawnMinDistance;
  const hasMates = m.mode === 'tdm' && hasAliveTeammate(m, id, players);
  spawnRng.seed(m.seed, SPAWN_STREAM + id, tick);
  let bestX = m.arenaX;
  let bestZ = m.arenaZ;
  let bestAnyX = m.arenaX;
  let bestAnyZ = m.arenaZ;
  let bestAnyD2 = -1;
  let bestMateD2 = Number.POSITIVE_INFINITY;
  let fitted = false;
  let found = false;
  let foundTier1 = false;
  let closeCount = 0;
  sharedSightStats.blocked = 0;
  sharedSightStats.lastSeer = NONE;
  sharedSightStats.exhausted = false;
  const sightStats = sharedSightStats;

  for (let k = 0; k < rules.spawnCandidates && !found; k++) {
    // Uniform in the unit disc by rejection: plain arithmetic, so every engine agrees. When a nav
    // grid is present, retry up to 4 disc draws so building footprints don't waste candidate slots.
    let x = m.arenaX;
    let z = m.arenaZ;
    let walkable = false;
    const maxDraws = nav === null ? 1 : 4;
    for (let draw = 0; draw < maxDraws && !walkable; draw++) {
      let u = 0;
      let v = 0;
      let inDisc = false;
      for (let tries = 0; tries < 8 && !inDisc; tries++) {
        u = spawnRng.float() * 2 - 1;
        v = spawnRng.float() * 2 - 1;
        inDisc = u * u + v * v <= 1;
      }
      if (!inDisc) continue;
      x = m.arenaX + u * reach;
      z = m.arenaZ + v * reach;
      walkable = spawnWalkable(world, nav, x, z);
    }
    if (!walkable) continue;
    const y = spawnHeight(world, x, z);
    if (!spawnClear(world, x, y, z, move)) continue;
    fitted = true;
    const d2 = nearestOpponentD2(m, id, players, x, z);
    if (d2 > bestAnyD2) {
      bestAnyD2 = d2;
      bestAnyX = x;
      bestAnyZ = z;
    }
    if (d2 >= minD2) {
      const s = sightOf(m, id, players, world, x, y + move.standEye, z, sightStats, false);
      if (s === UNSEEN) {
        if (!hasMates) {
          bestX = x;
          bestZ = z;
          found = true;
          foundTier1 = true;
        } else {
          const mateD2 = nearestTeammateD2(m, id, players, x, z);
          if (!foundTier1 || mateD2 < bestMateD2) {
            foundTier1 = true;
            bestMateD2 = mateD2;
            bestX = x;
            bestZ = z;
          }
        }
      } else if (s === UNKNOWN && closeCount < MAX_CLOSE_CANDS) {
        // Save budget-exhausted >=25 m candidates so worlds with cover still verify LOS on them.
        const mateD2 = hasMates
          ? nearestTeammateD2(m, id, players, x, z)
          : Number.POSITIVE_INFINITY;
        let ins = closeCount++;
        while (ins > 0 && (closeCandD2[ins - 1] as number) < d2) {
          closeCandX[ins] = closeCandX[ins - 1] as number;
          closeCandY[ins] = closeCandY[ins - 1] as number;
          closeCandZ[ins] = closeCandZ[ins - 1] as number;
          closeCandD2[ins] = closeCandD2[ins - 1] as number;
          closeCandMateD2[ins] = closeCandMateD2[ins - 1] as number;
          ins--;
        }
        closeCandX[ins] = x;
        closeCandY[ins] = y;
        closeCandZ[ins] = z;
        closeCandD2[ins] = d2;
        closeCandMateD2[ins] = mateD2;
      }
    } else if (closeCount < MAX_CLOSE_CANDS) {
      // Insertion-keep sorted by descending enemy distance so the farthest <25 m candidates
      // get line-of-sight tested first when no >=25 m candidate was out of enemy sight.
      const mateD2 = hasMates ? nearestTeammateD2(m, id, players, x, z) : Number.POSITIVE_INFINITY;
      let ins = closeCount++;
      while (ins > 0 && (closeCandD2[ins - 1] as number) < d2) {
        closeCandX[ins] = closeCandX[ins - 1] as number;
        closeCandY[ins] = closeCandY[ins - 1] as number;
        closeCandZ[ins] = closeCandZ[ins - 1] as number;
        closeCandD2[ins] = closeCandD2[ins - 1] as number;
        closeCandMateD2[ins] = closeCandMateD2[ins - 1] as number;
        ins--;
      }
      closeCandX[ins] = x;
      closeCandY[ins] = y;
      closeCandZ[ins] = z;
      closeCandD2[ins] = d2;
      closeCandMateD2[ins] = mateD2;
    }
  }

  if (!foundTier1) {
    // When rules allow LOS rays and the map has actual cover (`sightStats.blocked > 0`), never
    // skip LOS verification on the remaining candidates even if `sightBudget` hit 0 mid-tick.
    const forceCoverLos = rules.spawnSightRays > 0 && sightStats.blocked > 0;
    let foundUnseenClose = false;
    let bestUnseenCloseD2 = -1;
    let bestUnseenCloseMate = Number.POSITIVE_INFINITY;
    for (let i = 0; i < closeCount; i++) {
      if (m.sightBudget <= 0 && !forceCoverLos) break;
      const cx = closeCandX[i] as number;
      const cy = closeCandY[i] as number;
      const cz = closeCandZ[i] as number;
      const cd2 = closeCandD2[i] as number;
      const cmate = closeCandMateD2[i] as number;
      if (
        sightOf(m, id, players, world, cx, cy + move.standEye, cz, sightStats, forceCoverLos) ===
        UNSEEN
      ) {
        if (!hasMates) {
          bestX = cx;
          bestZ = cz;
          foundUnseenClose = true;
          break;
        }
        if (!foundUnseenClose || (cd2 > bestUnseenCloseD2 * 0.64 && cmate < bestUnseenCloseMate)) {
          foundUnseenClose = true;
          if (cd2 > bestUnseenCloseD2) bestUnseenCloseD2 = cd2;
          bestUnseenCloseMate = cmate;
          bestX = cx;
          bestZ = cz;
        }
      }
    }
    if (!foundUnseenClose && forceCoverLos) {
      // All random draws landed in sightlines on a map that has cover: scan a deterministic 64-point
      // golden-angle lattice (checking LOS before `spawnClear` so capsule probes stay minimal),
      // preferring >= minD2 first and farthest < minD2 second.
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      const phase = ((tick * 0x9e3779b1 + id * 0x85ebca6b) >>> 0) * (1 / 4294967296) * Math.PI * 2;
      let bestFallbackD2 = -1;
      for (let pass = 0; pass < 2 && bestFallbackD2 < 0; pass++) {
        for (let g = 0; g < 64; g++) {
          const rad = reach * Math.sqrt((g + 0.5) / 64);
          const ang = phase + g * goldenAngle;
          const gx = m.arenaX + Math.cos(ang) * rad;
          const gz = m.arenaZ + Math.sin(ang) * rad;
          if (!spawnWalkable(world, nav, gx, gz)) continue;
          const gd2 = nearestOpponentD2(m, id, players, gx, gz);
          if (pass === 0 ? gd2 < minD2 : gd2 >= minD2 || gd2 <= bestFallbackD2) continue;
          const gy = spawnHeight(world, gx, gz);
          if (
            sightOf(m, id, players, world, gx, gy + move.standEye, gz, sightStats, true) !== UNSEEN
          ) {
            continue;
          }
          if (!spawnClear(world, gx, gy, gz, move)) continue;
          bestX = gx;
          bestZ = gz;
          bestFallbackD2 = gd2;
          foundUnseenClose = true;
          if (pass === 0) break;
        }
      }
    }
    if (!foundUnseenClose) {
      bestX = bestAnyX;
      bestZ = bestAnyZ;
    }
  }

  spawn.x = bestX;
  spawn.z = bestZ;
  if (!fitted) nearestFit(m, world, nav, move);
  spawn.y = spawnHeight(world, spawn.x, spawn.z);
  spawn.yaw = spawnYaw(spawn.x, spawn.z, m.arenas[m.arenaIndex] as MatchArena);
}

/**
 * The spawn when no candidate fits: of the points inside the arena where `spawnWalkable` and
 * `spawnClear` pass, the one nearest its centre goes into `spawn.x` and `spawn.z`, which stay put
 * when there is none. The points are the nav grid's cell centres, or a lattice `FALLBACK_STEP`
 * apart around the centre without a grid. Square rings are scanned outward in a fixed order and
 * the first of equally near points is kept, so the choice is deterministic; at most
 * `FALLBACK_PROBES` points are probed for fit.
 */
function nearestFit(m: MatchState, world: MatchWorld, nav: Nav | null, move: Tuning['move']): void {
  const step = nav === null ? FALLBACK_STEP : nav.cell;
  // Lattice point (i, j) lies at (ox + i * step, oz + j * step); (ci, cj) is nearest the centre.
  const ox = nav === null ? m.arenaX : nav.minX + 0.5 * step;
  const oz = nav === null ? m.arenaZ : nav.minZ + 0.5 * step;
  const ci = Math.round((m.arenaX - ox) / step);
  const cj = Math.round((m.arenaZ - oz) / step);
  const r2 = m.arenaRadius * m.arenaRadius;
  const rings = Math.ceil(m.arenaRadius / step) + 1;
  let bestD2 = Number.POSITIVE_INFINITY;
  let probes = 0;
  for (let r = 0; r <= rings; r++) {
    // The centre lies within half a step of (ci, cj) on each axis, so ring r is at least
    // (r - 1) steps away: once that is farther than the best point, nothing nearer remains.
    const near = Math.max(r - 1, 0) * step;
    if (near * near > bestD2) break;
    for (let j = cj - r; j <= cj + r; j++) {
      const di = j === cj - r || j === cj + r ? 1 : 2 * r;
      for (let i = ci - r; i <= ci + r; i += di) {
        const x = ox + i * step;
        const z = oz + j * step;
        const dx = x - m.arenaX;
        const dz = z - m.arenaZ;
        const d2 = dx * dx + dz * dz;
        if (d2 > r2 || d2 >= bestD2 || !spawnWalkable(world, nav, x, z)) continue;
        if (spawnClear(world, x, spawnHeight(world, x, z), z, move)) {
          bestD2 = d2;
          spawn.x = x;
          spawn.z = z;
        }
        probes++;
        if (probes === FALLBACK_PROBES) return;
      }
    }
  }
}

/**
 * Inside the world bounds and, with a nav grid, on a cell of its main component (bridges
 * included): someone standing there can walk to and from the rest of the map. The out-of-sight
 * rule would otherwise favour islands, such as a walled-in pocket.
 */
function spawnWalkable(world: MatchWorld, nav: Nav | null, x: number, z: number): boolean {
  const b = world.bounds;
  if (x < b.min.x + BOUNDS_MARGIN || x > b.max.x - BOUNDS_MARGIN) return false;
  if (z < b.min.z + BOUNDS_MARGIN || z > b.max.z - BOUNDS_MARGIN) return false;
  return nav === null || nav.spawnable(x, z);
}

/**
 * Whether a player standing at (x, y, z) fits: the movement's push-out, run with no velocity,
 * moves the capsule at most `SPAWN_PUSH_LIMIT`. The nav grid only knows building footprints and
 * trees, and `spawnHeight` only takes floors up to a step above the ground, so without this check
 * players spawn under raised floors or inside benches, planters and low walls, and get shoved
 * metres or stuck.
 */
function spawnClear(
  world: MatchWorld,
  x: number,
  y: number,
  z: number,
  move: Tuning['move'],
): boolean {
  probePos.x = x;
  probePos.y = y;
  probePos.z = z;
  probeVel.x = 0;
  probeVel.y = 0;
  probeVel.z = 0;
  world.moveCapsule(probePos, probeVel, 0, move.radius, move.standHeight, true, probeOut);
  const dx = probePos.x - x;
  const dz = probePos.z - z;
  return dx * dx + dz * dz <= SPAWN_PUSH_LIMIT * SPAWN_PUSH_LIMIT;
}

/** Feet height at (x, z): the ground, or a floor at most a step above it. */
function spawnHeight(world: MatchWorld, x: number, z: number): number {
  const base =
    world.terrain !== null ? world.terrain.heightAt(x, z) : world.groundHeight(x, z, -Infinity);
  return world.groundHeight(x, z, base + STEP_HEIGHT);
}

function isOpponent(m: MatchState, id: number, other: number): boolean {
  if (other === id) return false;
  const o = m.seats[other] as MatchSeat;
  if (o.state !== MatchSeatState.IN_PLAY) return false;
  return m.mode !== 'tdm' || o.team !== (m.seats[id] as MatchSeat).team;
}

/** Squared horizontal distance to the nearest opponent in play; Infinity with none. */
function nearestOpponentD2(
  m: MatchState,
  id: number,
  players: ArrayLike<PlayerState | null>,
  x: number,
  z: number,
): number {
  let best = Number.POSITIVE_INFINITY;
  for (let j = 0; j < m.seats.length; j++) {
    const q = players[j];
    if (!q?.alive || !isOpponent(m, id, j)) continue;
    const dx = q.pos.x - x;
    const dz = q.pos.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < best) best = d2;
  }
  return best;
}

function isTeammate(m: MatchState, id: number, other: number): boolean {
  if (other === id || m.mode !== 'tdm') return false;
  const selfTeam = (m.seats[id] as MatchSeat).team;
  if (selfTeam < 0) return false;
  const o = m.seats[other] as MatchSeat;
  return o.state === MatchSeatState.IN_PLAY && o.team === selfTeam;
}

function hasAliveTeammate(
  m: MatchState,
  id: number,
  players: ArrayLike<PlayerState | null>,
): boolean {
  for (let j = 0; j < m.seats.length; j++) {
    if (players[j]?.alive && isTeammate(m, id, j)) return true;
  }
  return false;
}

function nearestTeammateD2(
  m: MatchState,
  id: number,
  players: ArrayLike<PlayerState | null>,
  x: number,
  z: number,
): number {
  let best = Number.POSITIVE_INFINITY;
  for (let j = 0; j < m.seats.length; j++) {
    const q = players[j];
    if (!q?.alive || !isTeammate(m, id, j)) continue;
    const dx = q.pos.x - x;
    const dz = q.pos.z - z;
    const d2 = dx * dx + dz * dz;
    // Avoid stacking right on top of a teammate (< 2 m counts as slightly worse than 2..12 m).
    const eff = d2 < 4 ? 144 + (4 - d2) : d2;
    if (eff < best) best = eff;
  }
  return best;
}

interface SightStats {
  blocked: number;
  lastSeer: number;
  exhausted: boolean;
}

const sharedSightStats: SightStats = { blocked: 0, lastSeer: NONE, exhausted: false };

/**
 * Whether any opponent in play sees the eye point (x, y, z), within this tick's ray budget (unless
 * `ignoreBudget` is set for fallback LOS safety on cover maps). Tests `lastSeer` and nearest
 * opponents first so visible points fail in ~1 ray.
 */
function sightOf(
  m: MatchState,
  id: number,
  players: ArrayLike<PlayerState | null>,
  world: MatchWorld,
  x: number,
  y: number,
  z: number,
  stats: SightStats,
  ignoreBudget: boolean,
): number {
  let count = 0;
  const limit = Math.min(m.seats.length, MAX_OPP_ORDER);
  for (let j = 0; j < limit; j++) {
    const q = players[j];
    if (!q?.alive || !isOpponent(m, id, j)) continue;
    const dx = q.pos.x - x;
    const dz = q.pos.z - z;
    // Test the last opponent who saw the previous candidate first (priority -1).
    const d2 = j === stats.lastSeer ? -1 : dx * dx + dz * dz;
    let ins = count++;
    while (ins > 0 && (oppD2[ins - 1] as number) > d2) {
      oppSlots[ins] = oppSlots[ins - 1] as number;
      oppD2[ins] = oppD2[ins - 1] as number;
      ins--;
    }
    oppSlots[ins] = j;
    oppD2[ins] = d2;
  }
  eyeTo.x = x;
  eyeTo.y = y;
  eyeTo.z = z;
  for (let k = 0; k < count; k++) {
    if (!ignoreBudget) {
      if (m.sightBudget <= 0) {
        stats.exhausted = true;
        return UNKNOWN;
      }
      m.sightBudget--;
    } else if (m.sightBudget > 0) {
      m.sightBudget--;
    }
    const slot = oppSlots[k] as number;
    const q = players[slot] as PlayerState;
    eyeFrom.x = q.pos.x;
    eyeFrom.y = q.pos.y + q.eye;
    eyeFrom.z = q.pos.z;
    if (world.lineOfSight(eyeFrom, eyeTo)) {
      stats.lastSeer = slot;
      return SEEN;
    }
    stats.blocked++;
  }
  return UNSEEN;
}

function usableArenaCount(arenas: ArrayLike<MatchArena>): number {
  let n = 0;
  for (let i = 0; i < arenas.length; i++) if ((arenas[i] as MatchArena).usable !== false) n++;
  return n > 0 ? n : arenas.length;
}

function arenaUsable(arenas: ArrayLike<MatchArena>, i: number, all: boolean): boolean {
  return all || (arenas[i] as MatchArena).usable !== false;
}

/** Index of the `n`th usable arena (every arena counts when none is usable). */
function nthUsableArena(arenas: ArrayLike<MatchArena>, n: number): number {
  const all = usableArenaCount(arenas) === arenas.length;
  let seen = 0;
  for (let i = 0; i < arenas.length; i++) {
    if (!arenaUsable(arenas, i, all)) continue;
    if (seen === n) return i;
    seen++;
  }
  return 0;
}

/** The next usable arena after `from`, wrapping around. */
function nextUsableArena(arenas: ArrayLike<MatchArena>, from: number): number {
  const all = usableArenaCount(arenas) === arenas.length;
  for (let k = 1; k <= arenas.length; k++) {
    const i = (from + k) % arenas.length;
    if (arenaUsable(arenas, i, all)) return i;
  }
  return from;
}

function setArena(m: MatchState, index: number): void {
  const a = m.arenas[index] as MatchArena;
  m.arenaIndex = index;
  m.arenaId = a.id;
  m.arenaX = a.x;
  m.arenaZ = a.z;
  m.arenaRadius = a.radius;
}
