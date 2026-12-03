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
import { TICK_RATE, type Vec3 } from './types.ts';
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
  /** Times this seat went out of play in the live phase. */
  timesEliminated: number;
  /** The last seat that damaged this one, credited with its elimination; -1 for none. */
  lastDamager: number;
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
      timesEliminated: 0,
      lastDamager: NONE,
      lastWeapon: NONE,
      lastHead: false,
      respawnTick: NONE,
      protectionEndTick: NONE,
      edgeTick: NONE,
      spawnTick: NONE,
    });
  }
  const events: MatchEvent[] = [];
  for (let i = 0; i < EVENT_POOL; i++) events.push(createMatchEvent());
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
    sightBudget: rules.spawnSightRays,
  };
  const usable = usableArenaCount(o.arenas);
  setArena(m, nthUsableArena(o.arenas, hash32(m.seed) % usable));
  return m;
}

/** Empties the event list; call after draining `m.events`. */
export function clearMatchEvents(m: MatchState): void {
  m.eventCount = 0;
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

/** Empties seat `id`. Credit others owed to it lapses. */
export function leaveMatch(m: MatchState, id: number): void {
  const s = m.seats[id];
  if (s === undefined || s.state === MatchSeatState.EMPTY) return;
  clearSeat(s);
  for (let i = 0; i < m.seats.length; i++) {
    const o = m.seats[i] as MatchSeat;
    if (o.lastDamager === id) clearCredit(o);
  }
}

/**
 * Applies attack damage from seat `actor` (-1 for none) to seat `target`. Ignored on the
 * scoreboard, for targets out of play or protected, against oneself and between TDM teammates.
 * Records credit and emits HIT; a lethal hit also emits ELIMINATION (and SCORE in the live phase).
 * Returns the damage applied, 0 when ignored.
 */
export function matchDamage(
  m: MatchState,
  players: ArrayLike<PlayerState | null>,
  target: number,
  actor: number,
  amount: number,
  weapon: number,
  head: boolean,
): number {
  if (m.phase === 'scoreboard' || actor === target) return 0;
  const s = m.seats[target];
  const p = players[target];
  if (s === undefined || s.state !== MatchSeatState.IN_PLAY || !p) return 0;
  const a = actor >= 0 ? m.seats[actor] : undefined;
  if (actor >= 0 && (a === undefined || a.state === MatchSeatState.EMPTY)) return 0;
  if (a !== undefined && m.mode === 'tdm' && a.team === s.team) return 0;
  if (!damagePlayer(p, amount)) return 0;
  if (a !== undefined) {
    s.lastDamager = actor;
    s.lastWeapon = weapon;
    s.lastHead = head;
  }
  const e = pushEvent(m, MatchEventType.HIT, target);
  e.actor = a !== undefined ? actor : NONE;
  e.damage = amount;
  const q = a !== undefined ? players[actor] : null;
  e.dir = q ? Math.atan2(-(q.pos.x - p.pos.x), -(q.pos.z - p.pos.z)) : 0;
  e.head = head;
  e.lethal = !p.alive;
  e.cause = EliminationCause.ATTACK;
  e.weapon = a !== undefined ? weapon : NONE;
  if (!p.alive) eliminate(m, target, e.actor, e.weapon, head, EliminationCause.ATTACK);
  return amount;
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
      e.cause = EliminationCause.FALL;
    }
    if (s.state === MatchSeatState.IN_PLAY) {
      if (!p.alive) {
        const cause =
          ev !== null && ev.damaged > 0 ? EliminationCause.FALL : EliminationCause.OTHER;
        eliminate(m, i, s.lastDamager, NONE, false, cause);
      } else {
        if (s.lastDamager >= 0 && p.health >= p.maxHealth) clearCredit(s);
        if (
          !scoreboard &&
          s.protectionEndTick >= 0 &&
          (tick >= s.protectionEndTick || (ev !== null && ev.attackCount > 0))
        ) {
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
              eliminate(m, i, s.lastDamager, NONE, false, EliminationCause.ARENA_EDGE);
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
  s.lastWeapon = NONE;
  s.lastHead = false;
}

function clearSeat(s: MatchSeat): void {
  s.state = MatchSeatState.EMPTY;
  s.team = NONE;
  s.eliminations = 0;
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

/** Takes seat `id` out of play (its player already is) and scores it in the live phase. */
function eliminate(
  m: MatchState,
  id: number,
  actor: number,
  weapon: number,
  head: boolean,
  cause: number,
): void {
  const s = m.seats[id] as MatchSeat;
  const a = actor >= 0 && actor !== id ? m.seats[actor] : undefined;
  // Credit lapses if the damager left or (TDM) has since switched to this seat's team.
  const teammate = a !== undefined && m.mode === 'tdm' && a.team === s.team;
  const credit = a !== undefined && a.state !== MatchSeatState.EMPTY && !teammate ? actor : NONE;
  s.state = MatchSeatState.OUT;
  s.respawnTick = NONE;
  s.protectionEndTick = NONE;
  s.edgeTick = NONE;
  clearCredit(s);
  const e = pushEvent(m, MatchEventType.ELIMINATION, id);
  e.actor = credit;
  e.cause = cause;
  e.weapon = credit >= 0 ? weapon : NONE;
  e.head = credit >= 0 && head;
  e.lethal = true;
  if (m.phase !== 'live' || m.winner >= 0) return;
  s.timesEliminated++;
  let value = 0;
  if (credit >= 0) {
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
  sc.actor = credit;
  sc.value = value;
}

function resetScores(m: MatchState): void {
  for (let i = 0; i < m.seats.length; i++) {
    const s = m.seats[i] as MatchSeat;
    s.eliminations = 0;
    s.timesEliminated = 0;
  }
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
  pushEvent(m, MatchEventType.RESPAWN, id);
}

const spawnRng = new Rng();
const spawn = { x: 0, y: 0, z: 0, yaw: 0 };
const eyeFrom: Vec3 = { x: 0, y: 0, z: 0 };
const eyeTo: Vec3 = { x: 0, y: 0, z: 0 };
const probePos: Vec3 = { x: 0, y: 0, z: 0 };
const probeVel: Vec3 = { x: 0, y: 0, z: 0 };
const probeOut: MoveResult = createMoveResult();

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
  spawnRng.seed(m.seed, SPAWN_STREAM + id, tick);
  let bestX = m.arenaX;
  let bestZ = m.arenaZ;
  let bestD2 = -1;
  let fitted = false;
  let found = false;
  for (let k = 0; k < rules.spawnCandidates && !found; k++) {
    // Uniform in the unit disc by rejection: plain arithmetic, so every engine agrees. A
    // candidate whose 8 tries all miss the disc (p ≈ 5e-6) is skipped.
    let u = 0;
    let v = 0;
    let inDisc = false;
    for (let tries = 0; tries < 8 && !inDisc; tries++) {
      u = spawnRng.float() * 2 - 1;
      v = spawnRng.float() * 2 - 1;
      inDisc = u * u + v * v <= 1;
    }
    if (!inDisc) continue;
    const x = m.arenaX + u * reach;
    const z = m.arenaZ + v * reach;
    if (!spawnWalkable(world, nav, x, z)) continue;
    const y = spawnHeight(world, x, z);
    if (!spawnClear(world, x, y, z, move)) continue;
    fitted = true;
    const d2 = nearestOpponentD2(m, id, players, x, z);
    if (d2 >= minD2 && sightOf(m, id, players, world, x, y + move.standEye, z) === UNSEEN) {
      bestX = x;
      bestZ = z;
      found = true;
    }
    if (!found && d2 > bestD2) {
      bestD2 = d2;
      bestX = x;
      bestZ = z;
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

/** Whether any opponent in play sees the eye point (x, y, z), within this tick's ray budget. */
function sightOf(
  m: MatchState,
  id: number,
  players: ArrayLike<PlayerState | null>,
  world: MatchWorld,
  x: number,
  y: number,
  z: number,
): number {
  eyeTo.x = x;
  eyeTo.y = y;
  eyeTo.z = z;
  for (let j = 0; j < m.seats.length; j++) {
    const q = players[j];
    if (!q?.alive || !isOpponent(m, id, j)) continue;
    if (m.sightBudget <= 0) return UNKNOWN;
    m.sightBudget--;
    eyeFrom.x = q.pos.x;
    eyeFrom.y = q.pos.y + q.eye;
    eyeFrom.z = q.pos.z;
    if (world.lineOfSight(eyeFrom, eyeTo)) return SEEN;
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
