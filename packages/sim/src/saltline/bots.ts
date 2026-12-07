/**
 * Bots for online play: Saltline's bot AI (enemies.js, `BotTune` and the bot director) rewritten as
 * a `Command` producer, so a bot moves and attacks through `stepPlayer` and `stepWeapon` exactly
 * like a person.
 *
 * - `Bot.think` is called every tick with the bot's own `PlayerState` and writes that tick's
 *   command (moveX, moveZ, yaw, pitch, buttons; never seq or viewTick). It plans (perception,
 *   decisions, paths) only on its own staggered ticks, every `every` ticks offset by `phase`, and
 *   steers every tick in between from the latest plan.
 * - Perception: `BotWorld.lineOfSight` from the bot's eye to an opponent's eye, within a sight
 *   range and view cone; hearing reads opponents' `weapon.sinceAttack`; damage reveals the
 *   attacker. Protected players (spawn protection) are never targets.
 * - Behaviour, as the original: roam on the nav grid, investigate sounds and damage, engage a
 *   target that stays in sight for the reaction time (move to an attack spot, aim, raise, attack
 *   in bursts, strafe between bursts, relocate), search where the target was last seen. A
 *   `BotDirector` limits how many bots attack one target at once and rallies teammates.
 * - Online additions: real weapons (a burst is a held attack; reloads and the sidearm are buttons),
 *   staying inside the arena (goals and paths are kept off its edge, and a bot near the edge walks
 *   back in), roaming the whole arena instead of patrolling, heading toward recent attacks, and
 *   facing a target it sees during the reaction time instead of its walk.
 * - Deterministic: every random draw comes from the bot's own `Rng`, seeded from (seed, slot), in a
 *   fixed order; no clocks. Planning and steering don't allocate.
 */
import { BODY_BOTTOM, crouchDrop } from './hitbox.ts';
import {
  createNavPath,
  createNavPoint,
  type Nav,
  type NavCircle,
  type NavPath,
  type NavPoint,
} from './nav.ts';
import { Rng } from './rng.ts';
import type { PlayerState } from './state.ts';
import { DEFAULT_TUNING, type Tuning } from './tuning.ts';
import { Btn, type Command, TICK_DT, type Vec3 } from './types.ts';
import { hypot2 } from './vec.ts';
import { currentAmmo, currentReserve, Slot, WeaponPhase, weaponDef } from './weapons.ts';

/** What a bot is doing. */
export const BotMode = { ROAM: 0, INVESTIGATE: 1, SEARCH: 2, ENGAGE: 3 } as const;

/** Steps of an engagement (the original's `es`). */
export const BotEngage = { MOVE: 0, AIM: 1, RAISE: 2, BURST: 3, COOL: 4 } as const;

/** Canonical difficulty levels (`V-GAME-038`). */
export const BOT_DIFFICULTIES = ['normal', 'hard', 'brutal'] as const;
export type BotDifficulty = (typeof BOT_DIFFICULTIES)[number];

/** Unsuppressed firearm vs quiet/suppressed/melee bot-alert radii in metres (`V-GAME-034`, `V-GAME-037`). */
export const BOT_HEAR_UNSUPPRESSED_METERS = 45;
export const BOT_HEAR_QUIET_METERS = 15;

/** Difficulty preset numbers (`V-GAME-038`). */
export interface BotDifficultyPreset {
  readonly difficulty: BotDifficulty;
  /** Bot spawn/max health (`100` / `115` / `130`). */
  readonly botHealth: number;
  /** Median unalerted bot reaction time in seconds (`0.45` / `0.38` / `0.30`). */
  readonly reactionTime: number;
  /** Maximum bots holding firing tokens against the same target simultaneously (`2` / `3` / `4`). */
  readonly maxSimultaneousAttackers: number;
  /** Player health regeneration delay after taking damage, in seconds (`4` / `5.5` / `7`). */
  readonly playerRegenDelay: number;
  /** Player health regeneration rate in hp/s (`25` / `16` / `10`). */
  readonly playerRegenRate: number;
}

/** Frozen difficulty preset table (`V-GAME-038`). */
export const DIFFICULTY_PRESETS: Readonly<Record<BotDifficulty, Readonly<BotDifficultyPreset>>> =
  Object.freeze({
    normal: Object.freeze({
      difficulty: 'normal',
      botHealth: 100,
      reactionTime: 0.45,
      maxSimultaneousAttackers: 2,
      playerRegenDelay: 4,
      playerRegenRate: 25,
    }),
    hard: Object.freeze({
      difficulty: 'hard',
      botHealth: 115,
      reactionTime: 0.38,
      maxSimultaneousAttackers: 3,
      playerRegenDelay: 5.5,
      playerRegenRate: 16,
    }),
    brutal: Object.freeze({
      difficulty: 'brutal',
      botHealth: 130,
      reactionTime: 0.3,
      maxSimultaneousAttackers: 4,
      playerRegenDelay: 7,
      playerRegenRate: 10,
    }),
  });

/** Type guard for `BotDifficulty`. */
export function isBotDifficulty(value: unknown): value is BotDifficulty {
  return value === 'normal' || value === 'hard' || value === 'brutal';
}

/** Returns the frozen `BotDifficultyPreset` for `difficulty` (`V-GAME-038`). */
export function botDifficultyPreset(difficulty: BotDifficulty): Readonly<BotDifficultyPreset> {
  return DIFFICULTY_PRESETS[difficulty];
}

/** Bot behaviour numbers. Times in seconds, distances in metres, speeds in m/s. */
export interface BotTune {
  // The original's BotTune (enemies.js).
  /** Attacks per burst: `burst`, plus one with chance `burstExtra`. */
  burst: number;
  burstExtra: number;
  /** From deciding to attack to the first attack (raising the weapon). */
  raise: number;
  /** Pause after a burst: cooldownMin + rnd x (cooldownMax - cooldownMin). */
  cooldownMin: number;
  cooldownMax: number;
  runSpeed: number;
  walkSpeed: number;
  strafeSpeed: number;
  /** Fastest turn, rad/s. */
  turnRate: number;
  /** Preferred distance to the target while engaging. */
  rangeMin: number;
  rangeMax: number;
  /** Aim error per direction component, at no exposure and at full exposure. */
  spreadFar: number;
  spreadNear: number;
  /** Paths are re-planned every replan + rnd x replanJitter. */
  replan: number;
  replanJitter: number;
  /** A roaming bot engages a target that stayed in sight this long (alerted: x 0.45). */
  reaction: number;

  // The original's bot director.
  sightRange: number;
  /** Cosine of half the view cone (the original's 200 degree cone). */
  sightConeCos: number;
  /** Seen whatever the facing within this distance. */
  sightNear: number;
  /** An engaged bot searches after this long without sight of its target. */
  loseSight: number;
  /** Searching lasts searchTime + rnd x 3. */
  searchTime: number;
  hearRadius: number;
  /**
   * Bots attacking one target at once; `maxTokensCrowd` when more than `crowd` bots are in
   * play.
   */
  maxTokens: number;
  maxTokensCrowd: number;
  crowd: number;
  /** Least time between two bots starting to attack the same target. */
  tokenGap: number;
  /** Exposure (0..1, sharpens aim) gained per second in sight and lost per second out of it. */
  exposureUp: number;
  exposureDown: number;
  /** Teammates within these distances are alerted on engaging and on being damaged (TDM). */
  rallyRadius: number;
  provokeRadius: number;

  // Online.
  /** Ticks between plans (the default `every` of a `Bot`). */
  thinkEvery: number;
  roamSpeed: number;
  /** Pause at a roam goal: roamWaitMin + rnd x roamWaitJitter. */
  roamWaitMin: number;
  roamWaitJitter: number;
  /** Roam goals fall within this fraction of the nav circle's radius. */
  roamFraction: number;
  /** Chance a roam goal is near the opponent who attacked last (within `huntRadius`). */
  huntChance: number;
  huntRadius: number;
  /** Paths, goals and attack spots stay this far inside the arena edge. */
  navMargin: number;
  /** A bot this close to the arena edge walks back in, until `returnDepth` inside it. */
  edgeMargin: number;
  returnDepth: number;
  /** An opponent's attack is heard for this many ticks. */
  hearTicks: number;
  /** Opponents checked for sight per look, besides the current target. */
  maxLooks: number;
  /** A bot out of danger reloads below this fraction of its weapon's `magSize`. */
  reloadFraction: number;
  /** A burst ends after this long even if not every attack happened. */
  burstTimeout: number;

  // Optional V-GAME-037 / V-GAME-038 extensions (omitted on legacy `BOT_TUNE` for bit-exactness).
  difficulty?: BotDifficulty;
  maxHealth?: number;
  reactionJitter?: number;
  quietHearRadius?: number;
  playerRegenDelay?: number;
  playerRegenRate?: number;
  senseMin?: number;
  senseJitter?: number;
}

/** Fresh, mutable defaults: the original's numbers plus the online ones. */
export function createBotTune(): BotTune {
  return {
    burst: 3,
    burstExtra: 0.5,
    raise: 0.3,
    cooldownMin: 0.9,
    cooldownMax: 1.9,
    runSpeed: 4.4,
    walkSpeed: 1.45,
    strafeSpeed: 2.1,
    turnRate: 7,
    rangeMin: 7,
    rangeMax: 26,
    spreadFar: 0.07,
    spreadNear: 0.028,
    replan: 0.6,
    replanJitter: 0.15,
    reaction: 0.45,

    sightRange: 45,
    sightConeCos: Math.cos((100 * Math.PI) / 180),
    sightNear: 3.5,
    loseSight: 4,
    searchTime: 8,
    hearRadius: 45,
    maxTokens: 2,
    maxTokensCrowd: 3,
    crowd: 5,
    tokenGap: 1.25,
    exposureUp: 0.1,
    exposureDown: 0.45,
    rallyRadius: 18,
    provokeRadius: 20,

    thinkEvery: 3,
    roamSpeed: 4.4,
    roamWaitMin: 0.4,
    roamWaitJitter: 1.2,
    roamFraction: 0.85,
    huntChance: 0.35,
    huntRadius: 15,
    navMargin: 4,
    edgeMargin: 2,
    returnDepth: 12,
    hearTicks: 12,
    maxLooks: 3,
    reloadFraction: 0.5,
    burstTimeout: 1.5,
  };
}

export const BOT_TUNE: Readonly<BotTune> = Object.freeze(createBotTune());

/** Fresh mutable `BotTune` configured for `difficulty` (`V-GAME-038`). */
export function createBotTuneForDifficulty(difficulty: BotDifficulty): BotTune {
  const preset = DIFFICULTY_PRESETS[difficulty];
  const tune = createBotTune();
  tune.difficulty = difficulty;
  tune.maxHealth = preset.botHealth;
  tune.reaction = preset.reactionTime;
  tune.reactionJitter = 0.015;
  tune.maxTokens = preset.maxSimultaneousAttackers;
  tune.maxTokensCrowd = preset.maxSimultaneousAttackers;
  tune.tokenGap = difficulty === 'brutal' ? 0.06 : difficulty === 'hard' ? 0.1 : 0.15;
  tune.quietHearRadius = BOT_HEAR_QUIET_METERS;
  tune.playerRegenDelay = preset.playerRegenDelay;
  tune.playerRegenRate = preset.playerRegenRate;
  tune.thinkEvery = 1;
  tune.senseMin = 0;
  tune.senseJitter = 0;
  if (difficulty === 'hard') {
    tune.spreadFar = 0.058;
    tune.spreadNear = 0.022;
    tune.raise = 0.25;
    tune.cooldownMin = 0.75;
    tune.cooldownMax = 1.55;
  } else if (difficulty === 'brutal') {
    tune.spreadFar = 0.046;
    tune.spreadNear = 0.016;
    tune.raise = 0.2;
    tune.cooldownMin = 0.6;
    tune.cooldownMax = 1.25;
  }
  return tune;
}

/** Frozen `BotTune` instances keyed by `BotDifficulty` (`V-GAME-038`). */
export const BOT_TUNES_BY_DIFFICULTY: Readonly<Record<BotDifficulty, Readonly<BotTune>>> =
  Object.freeze({
    normal: Object.freeze(createBotTuneForDifficulty('normal')),
    hard: Object.freeze(createBotTuneForDifficulty('hard')),
    brutal: Object.freeze(createBotTuneForDifficulty('brutal')),
  });

/** Sets `p.maxHealth` and `p.health` to `difficulty`'s bot health (`100` / `115` / `130`, `V-GAME-038`). */
export function applyBotDifficultyToPlayer(p: PlayerState, difficulty: BotDifficulty): void {
  const hp = DIFFICULTY_PRESETS[difficulty].botHealth;
  p.maxHealth = hp;
  p.health = hp;
}

/**
 * Returns a `Tuning` copy with human player health regeneration delay (`4` / `5.5` / `7` s) and
 * rate (`25` / `16` / `10` hp/s) set for `difficulty` (`V-GAME-038`).
 */
export function createPlayerTuningForDifficulty(
  difficulty: BotDifficulty,
  base: Readonly<Tuning> = DEFAULT_TUNING,
): Tuning {
  const preset = DIFFICULTY_PRESETS[difficulty];
  return {
    move: {
      ...base.move,
      regenDelay: preset.playerRegenDelay,
      regenRate: preset.playerRegenRate,
    },
    weapons: {
      ...base.weapons,
      primary: { ...base.weapons.primary },
      sidearm: { ...base.weapons.sidearm },
    },
  };
}

/** Optional quiet/suppressed/melee flags recognized on `WeaponDef` (`V-GAME-037`). */
interface QuietWeaponFlags {
  readonly quiet?: boolean;
  readonly suppressed?: boolean;
  readonly melee?: boolean;
}

/**
 * Computes the distance in metres within which `p`'s equipped attack alerts unengaged bots
 * (`45 m` unsuppressed firearms vs `15 m` quiet/suppressed weapons and melee, `V-GAME-037`).
 */
export function attackHearingRadius(
  p: Readonly<PlayerState>,
  tuning: Readonly<Tuning> = DEFAULT_TUNING,
  tune: Readonly<BotTune> = BOT_TUNE,
  quietOverride = false,
): number {
  const quietRadius = tune.quietHearRadius ?? BOT_HEAR_QUIET_METERS;
  if (quietOverride || p.weapon.slot >= 2) {
    return quietRadius;
  }
  const def = weaponDef(tuning.weapons, p.weapon.slot) as Readonly<
    ReturnType<typeof weaponDef> & QuietWeaponFlags
  >;
  if (def.quiet === true || def.suppressed === true || def.melee === true || def.range <= 4) {
    return quietRadius;
  }
  return tune.hearRadius;
}

/** What bots read from the collision world (`World` fits). */
export interface BotWorld {
  /** True when nothing blocks the segment a→b. */
  lineOfSight(a: Vec3, b: Vec3): boolean;
  /** Highest floor at (x, z) at or below maxY. */
  groundHeight(x: number, z: number, maxY?: number): number;
}

/** A bot's view of its room for one tick. One object can serve every bot of a room. */
export interface BotView {
  /** The tick whose command is being produced. */
  readonly tick: number;
  readonly world: BotWorld;
  /** Navigation on the level's grid; null: bots head straight for their goals. */
  readonly nav: Nav | null;
  /** The match's arena; null: no edge. */
  readonly arena: NavCircle | null;
  /** Seats are numbered 0..seats-1. */
  readonly seats: number;
  /** False outside the match's warm-up and live phases: bots then stand still. */
  readonly active: boolean;
  /** The player in a seat, or null for an empty seat. */
  player(slot: number): Readonly<PlayerState> | null;
  /** The seat's team, or -1 without teams (FFA) or for an empty seat. */
  team(slot: number): number;
  /** Who last damaged the seat's player, or -1. Without it a damaged bot guesses. */
  attacker?(slot: number): number;
  /** Optional: true when `slot`'s most recent attack was quiet/suppressed or melee (`15 m` alert). */
  isQuietAttack?(slot: number): boolean;
  /** Optional: explicit hearing radius in metres for `slot`'s most recent attack. */
  attackHearRadius?(slot: number): number;
}

export interface BotDirectorOptions {
  /** Optional preset enforcing `2` / `3` / `4` simultaneous firing tokens per target (`V-GAME-038`). */
  difficulty?: BotDifficulty;
  /** Optional hard cap on simultaneous tokens per target across all crowd sizes. */
  maxTokensPerTarget?: number;
}

export interface BotOptions {
  /** Optional difficulty preset (`normal` / `hard` / `brutal`) selecting `BOT_TUNES_BY_DIFFICULTY`. */
  difficulty?: BotDifficulty;
  tune?: Readonly<BotTune>;
  tuning?: Readonly<Tuning>;
  /** Shared by a room's bots; null: no attack limits and no rallies. */
  director?: BotDirector | null;
  /** Ticks between plans. Default `tune.thinkEvery`. */
  every?: number;
  /** Plans happen on ticks where (tick + phase) % every is 0. Default `slot % every`. */
  phase?: number;
}

// Perception (the director's numbers that BotTune doesn't hold).
/** Looks happen every SENSE_MIN + rnd x SENSE_JITTER seconds. */
const SENSE_MIN = 0.11;
const SENSE_JITTER = 0.08;
/** Seeing time lost per second out of sight. */
const SEE_DECAY = 0.6;
/** Reaction of an alerted bot, as a fraction of `reaction`. */
const ALERT_REACTION = 0.45;
/** An alert lasts ALERT_TIME + rnd x ALERT_JITTER; a provocation PROVOKE_TIME. */
const ALERT_TIME = 9;
const ALERT_JITTER = 4;
const PROVOKE_TIME = 10;
/** Seeing time a provocation grants, so a visible attacker is engaged at once. */
const PROVOKE_SEE = 1;
const SEARCH_JITTER = 3;
/** Hunting looks for attacks this recent, in ticks. */
const HUNT_TICKS = 240;

// Travel (the original's follow, plan and setGoal).
const WAYPOINT_REACH = 0.55;
const ARRIVE = 0.45;
const ARRIVE_SPEED = 0.5;
const ARRIVE_SLOPE = 2.2;
/** A new goal within 0.5 m of the current one is ignored (squared). */
const GOAL_SAME2 = 0.25;
/** A path's first waypoint within 0.6 m is skipped (squared). */
const PATH_SKIP2 = 0.36;
/** Goals stay this far inside the nav circle. */
const GOAL_INSET = 1.5;
/** Without an arena, roam goals fall within this distance of home (the original patrol radius). */
const PATROL_RADIUS = 9;
/** Return-from-edge goals and limits never go deeper than these fractions of the arena radius. */
const RETURN_END_MIN = 0.4;
const RETURN_GOAL_MIN = 0.3;
const RETURN_EXTRA = 2;

// Investigating.
const INVESTIGATE_NEAR = 2.2;
const INVESTIGATE_WALK = 10;
const INVESTIGATE_WALK_SCALE = 1.5;
const SCAN_RATE = 0.8;
const SCAN_SWING = 0.9;

// Engaging.
const MOVE_SETTLE = 1.2;
const MOVE_SETTLE_RATE = 0.8;
const MOVE_GIVE_UP = 7;
const MOVE_FACE = 14;
/** The target moved this far from where the attack spot was chosen (squared). */
const SPOT_DRIFT2 = 49;
const CROUCH_CHANCE = 0.35;
const STRAFE_MIN = 0.6;
const STRAFE_JITTER = 1.1;
/** Aim must be within this of the target (rad) to start a raise. */
const AIM_CONE = 0.3;
const TOO_CLOSE = 3;
const TOO_CLOSE_TIME = 0.8;
const AIM_LOST = 1.1;
const AIM_WAIT = 3.5;
/** Bursts from one attack position: BURSTS_MIN, plus one with chance BURSTS_EXTRA. */
const BURSTS_MIN = 2;
const BURSTS_EXTRA = 0.4;

// Choosing an attack spot (the original's spot pick, enemies.js:2107).
const SPOT_RANDOM = 6;
const SPOT_RING = 5;
const SPOT_RING_SPREAD = 2.4;
const SPOT_RING_BIAS = 1;
const SPOT_COST_DIST = 0.8;
const SPOT_COST_RAND = 3;
const SPOT_CROWD = 3;
const SPOT_CROWD_COST = 14;
const SPOT_HIDDEN_COST = 22;
const SPOT_EYE = 1.45;

// Aim and steering.
/** Height above the feet that bots aim at on a standing player: high on the body volume. */
const AIM_HEIGHT = 1.15;
const SPEED_SPREAD = 0.3;
const CROUCH_SPREAD = 0.8;
const TURN_GAIN = 8;
const TURN_EASE = 1 - Math.exp(-12 * TICK_DT);
const PITCH_EASE = 1 - Math.exp(-10 * TICK_DT);
const PITCH_MAX = 1.2;
/** Speed factors when not heading the way the bot faces (dot product below -0.2, below 0.5). */
const BACK_SLOW = 0.55;
const SIDE_SLOW = 0.75;
const SEPARATION = 1.1;
const SEPARATION_GAIN = 2.6;
const FEEL = 0.45;
const FEEL_PER_SPEED = 0.12;
const STRAFE_EDGE = 1.5;
/** Stuck: wanting over STUCK_WANT m/s but below STUCK_RATIO of it for STUCK_TIME seconds. */
const STUCK_WANT = 0.6;
const STUCK_RATIO = 0.3;
const STUCK_TIME = 0.5;
/** Sprinting needs this much of the wanted velocity forward, and this much forward input. */
const SPRINT_FORWARD = 0.86;
const SPRINT_INPUT = 0.56;
/** Longest planning step, in seconds. */
const MAX_DT = 0.25;
/** The bots' rng streams: seed(seed, BOT_STREAM + slot, 0). */
const BOT_STREAM = 0x20000;

const TWO_PI = Math.PI * 2;

/** What a bot faces while not attacking. */
const Face = { MOVE: 0, TARGET: 1, POINT: 2, SCAN: 3 } as const;

// Scratch for world queries (never kept across calls).
const eyeOf: Vec3 = { x: 0, y: 0, z: 0 };
const spot: Vec3 = { x: 0, y: 0, z: 0 };

/** Wraps an angle to [-π, π). */
function wrap(a: number): number {
  return a - TWO_PI * Math.floor((a + Math.PI) / TWO_PI);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : Math.min(v, hi);
}

/** The yaw that faces from (fx, fz) towards (tx, tz): forward is (-sin yaw, -cos yaw). */
function yawTo(fx: number, fz: number, tx: number, tz: number): number {
  return Math.atan2(fx - tx, fz - tz);
}

/**
 * Height above a player's feet that bots aim at. Crouching lowers the body volume's top as far as
 * it lowers the eye (hitbox.ts `crouchDrop`, which `bodySegment` uses too), so the aim drops as far
 * and stays on the same part of the body: about 0.52 m fully crouched with the default tuning,
 * mid-volume.
 */
function aimHeight(p: Readonly<PlayerState>, m: Readonly<Tuning['move']>): number {
  return Math.max(AIM_HEIGHT - crouchDrop(p.eye, m.standEye, m.crouchEye), BODY_BOTTOM);
}

function copyVec(dst: Vec3, src: Readonly<Vec3>): void {
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
}

/**
 * Shared by the bots of one room: limits how many bots attack one target at once (the original's
 * tokens, here one pool per target) and passes alerts between teammates.
 */
export class BotDirector {
  readonly bots: Bot[] = [];
  /** Tokens held per target seat. */
  readonly tokens: Int32Array;
  /** When (seconds) a token for each target seat was last granted. */
  readonly granted: Float64Array;
  /** Optional hard cap on simultaneous tokens per target (`-1` uses each bot's `BotTune`). */
  readonly maxTokensOverride: number;

  constructor(seats = 16, options: BotDirectorOptions = {}) {
    this.tokens = new Int32Array(seats);
    this.granted = new Float64Array(seats).fill(Number.NEGATIVE_INFINITY);
    this.maxTokensOverride =
      options.maxTokensPerTarget ??
      (options.difficulty !== undefined
        ? DIFFICULTY_PRESETS[options.difficulty].maxSimultaneousAttackers
        : -1);
  }

  add(bot: Bot): void {
    if (this.bots.indexOf(bot) < 0) this.bots.push(bot);
    bot.director = this;
  }

  remove(bot: Bot): void {
    this.releaseToken(bot);
    const i = this.bots.indexOf(bot);
    if (i >= 0) this.bots.splice(i, 1);
    if (bot.director === this) bot.director = null;
  }

  /** Bots in play. */
  inPlay(): number {
    let n = 0;
    for (let i = 0; i < this.bots.length; i++) if ((this.bots[i] as Bot).alive) n++;
    return n;
  }

  /**
   * The original's requestToken, per target: true if `bot` holds or now gets a token to attack
   * `target` at `time` (seconds). Denied while the target has its most attackers, or within
   * `tokenGap` of the target's last grant.
   */
  requestToken(bot: Bot, target: number, time: number): boolean {
    if (bot.tokenTarget === target && target >= 0) return true;
    this.releaseToken(bot);
    if (target < 0 || target >= this.tokens.length) return false;
    const t = bot.tune;
    const botMax = this.inPlay() > t.crowd ? t.maxTokensCrowd : t.maxTokens;
    const max = this.maxTokensOverride > 0 ? Math.min(botMax, this.maxTokensOverride) : botMax;
    if ((this.tokens[target] as number) >= max) return false;
    if (time - (this.granted[target] as number) < t.tokenGap) return false;
    this.tokens[target] = (this.tokens[target] as number) + 1;
    this.granted[target] = time;
    bot.tokenTarget = target;
    return true;
  }

  releaseToken(bot: Bot): void {
    const target = bot.tokenTarget;
    if (target < 0) return;
    bot.tokenTarget = -1;
    if (target < this.tokens.length) {
      this.tokens[target] = Math.max(0, (this.tokens[target] as number) - 1);
    }
  }

  /**
   * The original's rally: teammates of `from` (TDM only) in play, not engaged and within `radius`
   * go to investigate `at`, with `target` as their target.
   */
  rally(from: Bot, radius: number, at: Readonly<Vec3>, target: number): void {
    if (from.team < 0) return;
    const r2 = radius * radius;
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i] as Bot;
      if (b === from || !b.alive || b.team !== from.team || b.mode === BotMode.ENGAGE) continue;
      const dx = b.pos.x - from.pos.x;
      const dz = b.pos.z - from.pos.z;
      if (dx * dx + dz * dz <= r2) b.alert(at, target);
    }
  }

  /** Clears every token and grant time (a new match). */
  reset(): void {
    this.tokens.fill(0);
    this.granted.fill(Number.NEGATIVE_INFINITY);
    for (let i = 0; i < this.bots.length; i++) (this.bots[i] as Bot).tokenTarget = -1;
  }
}

/**
 * One bot's brain. Feed it the bot's own `PlayerState` every tick; it writes the tick's command.
 * Its fields are public for the director, tools and tests; treat them as read-only.
 */
export class Bot {
  readonly slot: number;
  readonly tune: Readonly<BotTune>;
  readonly tuning: Readonly<Tuning>;
  readonly every: number;
  readonly phase: number;
  readonly rng = new Rng();
  director: BotDirector | null = null;

  /** In play as of the last call. */
  alive = false;
  team = -1;
  mode: number = BotMode.ROAM;
  /** Seconds left investigating or searching. */
  modeT = 0;
  engage: number = BotEngage.MOVE;
  /** Seconds in the engage step (counting down while raising). */
  esT = 0;
  moveT = 0;
  bursts = 0;
  /** Seconds until the next burst may start. */
  cool = 0;
  /** Attacks planned for the current burst. */
  burstSize = 0;
  wantCrouch = false;
  strafeT = 0;
  strafeDir = 0;

  /** Target seat, or -1. */
  target = -1;
  /** The target was in sight at the last look. */
  los = false;
  seeT = 0;
  noSeeT = 0;
  senseT = 0;
  reactionTarget = 0.45;
  exposure = 0;
  readonly lastKnown: Vec3 = { x: 0, y: 0, z: 0 };

  /** Feet and eye as of the last plan. */
  readonly pos: Vec3 = { x: 0, y: 0, z: 0 };
  readonly eye: Vec3 = { x: 0, y: 0, z: 0 };
  /** Aim the bot steers (before taking out the weapon's spring offset), rad. */
  yaw = 0;
  pitch = 0;
  yawRate = 0;
  wantYaw = 0;

  readonly home: Vec3 = { x: 0, y: 0, z: 0 };
  readonly goal: NavPoint = createNavPoint();
  hasGoal = false;
  readonly path: NavPath = createNavPath(32);
  wp = 0;
  planT = 0;
  waitT = 0;
  scan = 0;
  /** Where the bot attacks from (feet). */
  readonly attackSpot: Vec3 = { x: 0, y: 0, z: 0 };
  /** Where the target stood when the attack spot was chosen. */
  readonly spotTarget: Vec3 = { x: 0, y: 0, z: 0 };
  stuckT = 0;
  stuckCount = 0;
  /** Walking back in from the arena edge. */
  returning = false;
  readonly retPath: NavPath = createNavPath(32);
  retWp = 0;
  retPlanT = 0;

  /** Holding attack for the current burst. */
  attacking = false;
  /** The weapon in hand when the burst started; a switch ends the burst. */
  burstWeapon = 0;
  /** `currentAmmo` at the burst's last count. */
  burstAmmo = 0;
  /** Attacks made so far in the current burst. */
  burstCount = 0;
  jitterX = 0;
  jitterY = 0;
  jitterZ = 0;
  /** Target seat of the held attack token, or -1. */
  tokenTarget = -1;

  // Steering, set by plans and read every tick.
  private face: number = Face.MOVE;
  private readonly facePoint: Vec3 = { x: 0, y: 0, z: 0 };
  private scanTurn = 0;
  private moving = false;
  private moveTX = 0;
  private moveTZ = 0;
  private wantSpeed = 0;
  private strafing = false;
  private sepX = 0;
  private sepZ = 0;
  /** Buttons held until the next plan, and buttons pressed for one tick. */
  private held = 0;
  private pressed = 0;
  private primed = false;
  private lastThink = 0;
  private readonly circle: NavCircle = { x: 0, z: 0, radius: 0 };
  private limit: NavCircle | null = null;
  private readonly point: NavPoint = createNavPoint();
  private readonly candSlot: Int32Array;
  private readonly candDist: Float64Array;
  private best = 0;

  constructor(slot: number, seed: number, options: BotOptions = {}) {
    this.slot = slot;
    this.tune =
      options.tune ??
      (options.difficulty !== undefined ? BOT_TUNES_BY_DIFFICULTY[options.difficulty] : BOT_TUNE);
    this.tuning = options.tuning ?? DEFAULT_TUNING;
    this.reactionTarget = this.tune.reaction;
    this.every = Math.max(1, Math.floor(options.every ?? this.tune.thinkEvery));
    this.phase = (((options.phase ?? slot) % this.every) + this.every) % this.every;
    this.rng.seed(seed, BOT_STREAM + slot, 0);
    const looks = Math.max(1, Math.floor(this.tune.maxLooks));
    this.candSlot = new Int32Array(looks);
    this.candDist = new Float64Array(looks);
    if (options.director) options.director.add(this);
  }

  /**
   * Writes this tick's command for the bot in `self` (moveX, moveZ, yaw, pitch, buttons). Out of
   * play, or while `view.active` is false, the command is idle.
   */
  think(self: Readonly<PlayerState>, view: BotView, out: Command): void {
    if (!self.alive || !view.active) {
      if (this.alive) this.leavePlay();
      out.moveX = 0;
      out.moveZ = 0;
      out.yaw = self.yaw;
      out.pitch = self.pitch;
      out.buttons = 0;
      return;
    }
    if (!this.alive) this.enterPlay(self);
    const tick = view.tick;
    const gap = tick - this.lastThink;
    const due =
      !this.primed ||
      gap < 0 ||
      (gap > 0 && (gap >= this.every || (tick + this.phase) % this.every === 0));
    if (due) {
      const ticks = this.primed && gap > 0 ? gap : this.every;
      this.primed = true;
      this.lastThink = tick;
      this.update(self, view, Math.min(MAX_DT, ticks * TICK_DT), ticks);
    }
    this.drive(self, view, out);
  }

  /** Alerts the bot to `at` (with `target` as its target, if given) unless it is engaged. */
  alert(at: Readonly<Vec3>, target = -1): void {
    if (!this.alive || this.mode === BotMode.ENGAGE) return;
    copyVec(this.lastKnown, at);
    if (target >= 0 && target !== this.slot && target !== this.target) {
      this.target = target;
      this.seeT = 0;
    }
    this.setMode(BotMode.INVESTIGATE, null);
    this.modeT = ALERT_TIME + this.rng.float() * ALERT_JITTER;
  }

  /** Starts the bot afresh at its next call (a new match or a reused seat). */
  reset(): void {
    this.leavePlay();
    this.primed = false;
  }

  /** Releases the bot's token and leaves the director. */
  dispose(): void {
    this.leavePlay();
    if (this.director) this.director.remove(this);
  }

  // -------------------------------------------------------------------------------------------
  // Life

  private enterPlay(self: Readonly<PlayerState>): void {
    this.releaseToken();
    this.alive = true;
    this.primed = false;
    this.mode = BotMode.ROAM;
    this.modeT = 0;
    this.engage = BotEngage.MOVE;
    this.esT = 0;
    this.moveT = 0;
    this.bursts = 0;
    this.cool = 0;
    this.burstSize = 0;
    this.wantCrouch = false;
    this.strafeT = 0;
    this.strafeDir = 0;
    this.target = -1;
    this.los = false;
    this.seeT = 0;
    this.noSeeT = 0;
    this.reactionTarget = this.tune.reaction;
    this.exposure = 0;
    const enterSenseJitter = this.tune.senseJitter ?? SENSE_JITTER;
    this.senseT = enterSenseJitter > 0 ? this.rng.float() * enterSenseJitter : 0;
    copyVec(this.pos, self.pos);
    copyVec(this.home, self.pos);
    copyVec(this.lastKnown, self.pos);
    copyVec(this.attackSpot, self.pos);
    copyVec(this.spotTarget, self.pos);
    this.eye.x = self.pos.x;
    this.eye.y = self.pos.y + self.eye;
    this.eye.z = self.pos.z;
    this.yaw = self.yaw;
    this.pitch = self.pitch;
    this.yawRate = 0;
    this.wantYaw = self.yaw;
    this.hasGoal = false;
    this.path.length = 0;
    this.wp = 0;
    this.planT = 0;
    this.waitT = 0;
    this.scan = 0;
    this.stuckT = 0;
    this.stuckCount = 0;
    this.returning = false;
    this.retPath.length = 0;
    this.retWp = 0;
    this.retPlanT = 0;
    this.attacking = false;
    this.burstCount = 0;
    this.face = Face.MOVE;
    this.moving = false;
    this.wantSpeed = 0;
    this.strafing = false;
    this.sepX = 0;
    this.sepZ = 0;
    this.held = 0;
    this.pressed = 0;
  }

  private leavePlay(): void {
    this.alive = false;
    this.attacking = false;
    this.los = false;
    this.hasGoal = false;
    this.moving = false;
    this.held = 0;
    this.pressed = 0;
    this.releaseToken();
  }

  // -------------------------------------------------------------------------------------------
  // Planning

  private update(self: Readonly<PlayerState>, view: BotView, dt: number, ticks: number): void {
    const t = this.tune;
    this.team = view.team(this.slot);
    copyVec(this.pos, self.pos);
    this.eye.x = self.pos.x;
    this.eye.y = self.pos.y + self.eye;
    this.eye.z = self.pos.z;
    const arena = view.arena;
    if (arena) {
      this.circle.x = arena.x;
      this.circle.z = arena.z;
      this.circle.radius = Math.max(arena.radius * 0.5, arena.radius - t.navMargin);
      this.limit = this.circle;
    } else {
      this.limit = null;
    }

    // Damage since the last plan reveals the attacker.
    if (self.damageTicks < ticks && this.mode !== BotMode.ENGAGE) this.provoke(view, ticks);

    const wasLos = this.los;
    const prevTarget = this.target;

    // Looking, then hearing.
    this.senseT -= dt;
    if (this.senseT <= 0) {
      const sMin = t.senseMin ?? SENSE_MIN;
      const sJit = t.senseJitter ?? SENSE_JITTER;
      this.senseT = sMin + (sJit > 0 ? this.rng.float() * sJit : 0);
      this.sense(view);
    }
    if (this.mode !== BotMode.ENGAGE) this.listen(view);

    const tp = this.targetPlayer(view);
    if (!tp) this.los = false;
    if (this.los && tp) {
      if (t.difficulty !== undefined) {
        if (!wasLos || this.target !== prevTarget) {
          if (this.seeT === 0) {
            const jit = t.reactionJitter ?? 0;
            this.reactionTarget = t.reaction + (jit > 0 ? (this.rng.float() * 2 - 1) * jit : 0);
          }
        } else {
          this.seeT += dt;
        }
      } else {
        this.seeT += dt;
      }
      this.noSeeT = 0;
      copyVec(this.lastKnown, tp.pos);
      this.exposure = Math.min(1, this.exposure + t.exposureUp * dt);
    } else {
      this.noSeeT += dt;
      this.seeT = Math.max(0, this.seeT - SEE_DECAY * dt);
      this.exposure = Math.max(0, this.exposure - t.exposureDown * dt);
    }

    // The director's transitions.
    const baseReaction = t.difficulty !== undefined ? this.reactionTarget : t.reaction;
    const requiredSee = this.mode === BotMode.ROAM ? baseReaction : baseReaction * ALERT_REACTION;
    const reacted =
      t.difficulty !== undefined ? this.seeT + 0.5 * dt >= requiredSee : this.seeT > requiredSee;
    if (this.mode === BotMode.ENGAGE) {
      if (this.noSeeT > t.loseSight || !tp) {
        this.setMode(BotMode.SEARCH, view);
        this.modeT = t.searchTime + this.rng.float() * SEARCH_JITTER;
      }
    } else if (this.los && tp && reacted) {
      this.setMode(BotMode.ENGAGE, view);
      this.noSeeT = 0;
      if (this.director) this.director.rally(this, t.rallyRadius, tp.pos, this.target);
    } else if (this.mode !== BotMode.ROAM) {
      this.modeT -= dt;
      if (this.modeT <= 0) {
        this.setMode(BotMode.ROAM, view);
        copyVec(this.home, this.pos);
      }
    }
    this.cool -= dt;

    // The arena edge.
    if (arena) {
      const d = hypot2(this.pos.x - arena.x, this.pos.z - arena.z);
      if (!this.returning && d > arena.radius - t.edgeMargin) {
        this.returning = true;
        this.retPlanT = 0;
      } else if (
        this.returning &&
        d < Math.max(arena.radius * RETURN_END_MIN, arena.radius - t.returnDepth)
      ) {
        this.returning = false;
        if (this.mode === BotMode.ENGAGE && this.engage === BotEngage.MOVE) this.pickSpot(view);
        else this.hasGoal = false;
      }
    } else {
      this.returning = false;
    }

    this.reload(self);

    // What to do.
    this.face = Face.MOVE;
    this.moving = false;
    this.wantSpeed = 0;
    this.strafing = false;
    this.held = 0;
    if (this.mode === BotMode.ROAM) this.roam(view, dt);
    else if (this.mode !== BotMode.ENGAGE) this.investigate(view, dt);
    else {
      const p = this.targetPlayer(view);
      if (p) this.fight(self, view, p, dt);
    }
    // Reacting: a target in sight before the bot engages holds its eyes, so the reaction time can
    // run out. (The original's patrol kept facing its walk, and could walk the target out of view.)
    if (this.mode !== BotMode.ENGAGE && this.los && tp) this.face = Face.TARGET;

    if (this.strafing && arena) {
      // Don't strafe out of the arena.
      const ex = this.pos.x + Math.cos(this.yaw) * this.strafeDir * STRAFE_EDGE - arena.x;
      const ez = this.pos.z - Math.sin(this.yaw) * this.strafeDir * STRAFE_EDGE - arena.z;
      const r = arena.radius - t.edgeMargin - 1;
      if (ex * ex + ez * ez > r * r) this.strafeDir = -this.strafeDir;
    }
    this.separate(view);
    this.unstick(self, view, dt);
    if (this.returning) this.steerReturn(view, dt);
  }

  /** Being damaged while not engaged (the original's provoke). */
  private provoke(view: BotView, ticks: number): void {
    let a = view.attacker ? view.attacker(this.slot) : -1;
    let ap = a >= 0 && a !== this.slot ? view.player(a) : null;
    if (!ap?.alive || !this.isOpponent(view, a)) {
      // Guess: the nearest opponent that attacked since the last plan.
      a = -1;
      ap = null;
      let best = Number.POSITIVE_INFINITY;
      for (let s = 0; s < view.seats; s++) {
        if (s === this.slot) continue;
        const p = view.player(s);
        if (!p?.alive || p.weapon.sinceAttack > ticks || !this.isOpponent(view, s)) continue;
        const dx = p.pos.x - this.pos.x;
        const dz = p.pos.z - this.pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < best) {
          best = d2;
          a = s;
          ap = p;
        }
      }
    }
    if (!ap || a < 0) return;
    copyVec(this.lastKnown, ap.pos);
    this.target = a;
    this.setMode(BotMode.INVESTIGATE, view);
    this.modeT = PROVOKE_TIME;
    this.seeT = PROVOKE_SEE;
    this.senseT = 0;
    if (this.director) this.director.rally(this, this.tune.provokeRadius, ap.pos, a);
  }

  /** A look: the current target first, then the nearest other opponents in view. */
  private sense(view: BotView): void {
    this.los = false;
    const cur = this.target;
    const p = this.targetPlayer(view);
    if (p && this.inView(p) && this.lineTo(view, p)) {
      this.los = true;
      return;
    }
    const n = this.nearest(view, cur);
    for (let i = 0; i < n; i++) {
      const s = this.candSlot[i] as number;
      const p = view.player(s);
      if (p && this.lineTo(view, p)) {
        this.switchTarget(s, view);
        this.los = true;
        return;
      }
    }
  }

  /** Hearing: the nearest opponent that just attacked within its attack's hearing radius. */
  private listen(view: BotView): void {
    const t = this.tune;
    let best = Number.POSITIVE_INFINITY;
    let slot = -1;
    for (let s = 0; s < view.seats; s++) {
      if (s === this.slot) continue;
      const p = view.player(s);
      if (!p?.alive || p.weapon.sinceAttack > t.hearTicks || !this.isOpponent(view, s)) {
        continue;
      }
      const hearR = view.attackHearRadius
        ? view.attackHearRadius(s)
        : attackHearingRadius(
            p,
            this.tuning,
            t,
            view.isQuietAttack ? view.isQuietAttack(s) : false,
          );
      if (!(hearR > 0)) continue;
      const dx = p.pos.x - this.pos.x;
      const dy = p.pos.y - this.pos.y;
      const dz = p.pos.z - this.pos.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < hearR * hearR && d2 < best) {
        best = d2;
        slot = s;
      }
    }
    if (slot < 0) return;
    const p = view.player(slot);
    if (p) this.alert(p.pos, slot);
  }

  private switchTarget(slot: number, view: BotView): void {
    if (slot === this.target) return;
    this.target = slot;
    this.seeT = 0;
    if (this.mode === BotMode.ENGAGE) {
      this.setMode(BotMode.INVESTIGATE, view);
      this.modeT = ALERT_TIME + this.rng.float() * ALERT_JITTER;
    }
  }

  /** The original's mode-change hook. */
  private setMode(mode: number, view: BotView | null): void {
    if (mode === this.mode) return;
    if (this.mode === BotMode.ENGAGE) {
      if (this.engage === BotEngage.RAISE || this.engage === BotEngage.BURST) {
        this.engage = BotEngage.MOVE;
      }
      this.attacking = false;
      this.releaseToken();
    }
    this.mode = mode;
    this.hasGoal = false;
    this.path.length = 0;
    this.wp = 0;
    this.waitT = 0;
    if (mode === BotMode.ENGAGE && view) this.pickSpot(view);
  }

  private roam(view: BotView, dt: number): void {
    const t = this.tune;
    if (this.hasGoal) {
      if (this.follow(view, dt, t.roamSpeed)) {
        this.waitT = t.roamWaitMin + this.rng.float() * t.roamWaitJitter;
      }
    } else {
      this.waitT -= dt;
      if (this.waitT <= 0) this.pickRoam(view);
    }
  }

  /** A roam goal: near a recent attack sometimes, else anywhere in the arena. */
  private pickRoam(view: BotView): void {
    const t = this.tune;
    const c = this.limit;
    const hunt = this.rng.float() < t.huntChance ? this.loudest(view) : null;
    let cx = this.home.x;
    let cz = this.home.z;
    let r = PATROL_RADIUS;
    if (hunt) {
      cx = hunt.pos.x;
      cz = hunt.pos.z;
      r = t.huntRadius;
    } else if (c) {
      cx = c.x;
      cz = c.z;
      r = c.radius * t.roamFraction;
    }
    const pt = this.point;
    if (view.nav) view.nav.randomPoint(cx, cz, r, this.rng, pt, c);
    else this.discPoint(cx, cz, r, pt);
    this.setGoal(pt.x, pt.z, true);
  }

  /** The opponent in play whose last attack is the most recent (within HUNT_TICKS), or null. */
  private loudest(view: BotView): Readonly<PlayerState> | null {
    const t = this.tune;
    const quietCap = t.quietHearRadius ?? BOT_HEAR_QUIET_METERS;
    let best: Readonly<PlayerState> | null = null;
    let since = HUNT_TICKS;
    for (let s = 0; s < view.seats; s++) {
      if (s === this.slot) continue;
      const p = view.player(s);
      if (!p?.alive || p.weapon.sinceAttack >= since || !this.isOpponent(view, s)) continue;
      const hearR = view.attackHearRadius
        ? view.attackHearRadius(s)
        : attackHearingRadius(
            p,
            this.tuning,
            t,
            view.isQuietAttack ? view.isQuietAttack(s) : false,
          );
      if (hearR <= quietCap) {
        const dx = p.pos.x - this.pos.x;
        const dy = p.pos.y - this.pos.y;
        const dz = p.pos.z - this.pos.z;
        if (dx * dx + dy * dy + dz * dz >= hearR * hearR) continue;
      }
      since = p.weapon.sinceAttack;
      best = p;
    }
    return best;
  }

  private investigate(view: BotView, dt: number): void {
    const t = this.tune;
    const lk = this.lastKnown;
    this.face = Face.POINT;
    copyVec(this.facePoint, lk);
    const d = hypot2(lk.x - this.pos.x, lk.z - this.pos.z);
    if (d > INVESTIGATE_NEAR) {
      this.setGoal(lk.x, lk.z, false);
      this.follow(
        view,
        dt,
        d < INVESTIGATE_WALK ? t.walkSpeed * INVESTIGATE_WALK_SCALE : t.runSpeed,
      );
    } else {
      this.hasGoal = false;
      this.scan += dt;
      this.scanTurn = Math.sin(this.scan * SCAN_RATE) * SCAN_SWING;
      this.face = Face.SCAN;
    }
  }

  /** The original's engagement steps. */
  private fight(
    self: Readonly<PlayerState>,
    view: BotView,
    tp: Readonly<PlayerState>,
    dt: number,
  ): void {
    const t = this.tune;
    const q = hypot2(tp.pos.x - this.pos.x, tp.pos.z - this.pos.z);
    switch (this.engage) {
      case BotEngage.MOVE: {
        this.moveT += dt;
        const arrived = this.follow(view, dt, t.runSpeed);
        if (
          arrived ||
          (this.moveT > MOVE_SETTLE &&
            this.los &&
            q > t.rangeMin - 1 &&
            q < t.rangeMax + 4 &&
            this.rng.float() < dt * MOVE_SETTLE_RATE) ||
          this.moveT > MOVE_GIVE_UP
        ) {
          this.engage = BotEngage.AIM;
          this.esT = 0;
          this.hasGoal = false;
          this.moving = false;
          this.strafeT = 0;
          this.wantCrouch = this.rng.float() < CROUCH_CHANCE;
        } else {
          const fx = tp.pos.x - this.spotTarget.x;
          const fy = tp.pos.y - this.spotTarget.y;
          const fz = tp.pos.z - this.spotTarget.z;
          if (fx * fx + fy * fy + fz * fz > SPOT_DRIFT2) this.pickSpot(view);
        }
        if (q < MOVE_FACE && this.los) this.face = Face.TARGET;
        break;
      }
      case BotEngage.AIM:
      case BotEngage.COOL: {
        this.face = Face.TARGET;
        if (this.wantCrouch) this.held |= Btn.CROUCH;
        this.esT += dt;
        this.strafeT -= dt;
        if (this.strafeT <= 0) {
          this.strafeT = STRAFE_MIN + this.rng.float() * STRAFE_JITTER;
          this.strafeDir = this.wantCrouch ? 0 : ((this.rng.float() * 3) | 0) - 1;
        }
        this.strafing = this.strafeDir !== 0;
        if (this.los) {
          if (q < t.rangeMin - TOO_CLOSE && this.esT > TOO_CLOSE_TIME) {
            this.pickSpot(view);
          } else if (
            this.cool <= 0 &&
            Math.abs(wrap(yawTo(this.pos.x, this.pos.z, tp.pos.x, tp.pos.z) - this.yaw)) <
              AIM_CONE &&
            this.canAttack(self) &&
            this.requestToken(view)
          ) {
            this.engage = BotEngage.RAISE;
            this.esT = t.raise;
          }
        } else if (this.noSeeT > AIM_LOST || this.esT > AIM_WAIT) {
          this.pickSpot(view);
        }
        break;
      }
      case BotEngage.RAISE: {
        this.face = Face.TARGET;
        if (this.wantCrouch) this.held |= Btn.CROUCH;
        this.esT -= dt;
        if (this.esT <= 0) this.startBurst(self, tp);
        break;
      }
      default: {
        this.face = Face.TARGET;
        if (this.wantCrouch) this.held |= Btn.CROUCH;
        this.esT += dt;
        if (!this.attacking || this.esT > t.burstTimeout) this.endBurst(view);
      }
    }
  }

  private canAttack(self: Readonly<PlayerState>): boolean {
    const w = self.weapon;
    return (
      w.action === WeaponPhase.READY &&
      currentAmmo(w) > 0 &&
      (this.pressed & (Btn.RELOAD | Btn.SLOT1 | Btn.SLOT2)) === 0
    );
  }

  private startBurst(self: Readonly<PlayerState>, tp: Readonly<PlayerState>): void {
    const t = this.tune;
    const w = self.weapon;
    this.engage = BotEngage.BURST;
    this.esT = 0;
    this.burstSize = Math.round(t.burst) + (this.rng.float() < t.burstExtra ? 1 : 0);
    this.burstCount = 0;
    this.burstWeapon = w.slot;
    this.burstAmmo = currentAmmo(w);
    this.attacking = this.burstAmmo > 0 && w.action === WeaponPhase.READY;
    this.rollJitter(self, tp);
  }

  private endBurst(view: BotView): void {
    const t = this.tune;
    this.attacking = false;
    this.releaseToken();
    this.cool = t.cooldownMin + this.rng.float() * (t.cooldownMax - t.cooldownMin);
    this.bursts++;
    if (this.bursts >= BURSTS_MIN + (this.rng.float() < BURSTS_EXTRA ? 1 : 0)) {
      this.pickSpot(view);
    } else {
      this.engage = BotEngage.COOL;
      this.esT = 0;
    }
  }

  /** Aim error for the next attack (the original's jitter, rolled for each attack). */
  private rollJitter(self: Readonly<PlayerState>, tp: Readonly<PlayerState> | null): void {
    const t = this.tune;
    const f =
      (t.spreadFar + (t.spreadNear - t.spreadFar) * this.exposure) *
      (1 + (tp ? tp.speed : 0) * SPEED_SPREAD) *
      (self.crouching ? CROUCH_SPREAD : 1);
    this.jitterX = (this.rng.float() - 0.5) * 2 * f;
    this.jitterY = (this.rng.float() - 0.5) * 2 * f;
    this.jitterZ = (this.rng.float() - 0.5) * 2 * f;
  }

  /** Reload buttons: when a burst can't be finished, or below `reloadFraction` out of danger. */
  private reload(self: Readonly<PlayerState>): void {
    if (this.attacking) return;
    if (
      this.mode === BotMode.ENGAGE &&
      (this.engage === BotEngage.RAISE || this.engage === BotEngage.BURST)
    ) {
      return;
    }
    const w = self.weapon;
    if (w.action !== WeaponPhase.READY) return;
    const weapon = w.slot;
    const def = weaponDef(this.tuning.weapons, weapon);
    const ammo = currentAmmo(w);
    const reserve = currentReserve(w);
    if (reserve !== 0 && ammo < def.magSize) {
      const safe = this.mode !== BotMode.ENGAGE && !this.los;
      if (
        ammo <= Math.round(this.tune.burst) ||
        (safe && ammo < def.magSize * this.tune.reloadFraction)
      ) {
        this.pressed |= Btn.RELOAD;
      }
    } else if (weapon === Slot.PRIMARY && ammo <= 0 && reserve === 0) {
      this.pressed |= Btn.SLOT2;
    }
  }

  /** An attack spot in range, in sight of the target and not crowded (enemies.js:2107). */
  private pickSpot(view: BotView): void {
    const tp = this.targetPlayer(view);
    if (!tp) return;
    const t = this.tune;
    this.attacking = false;
    this.releaseToken();
    this.best = Number.POSITIVE_INFINITY;
    const pt = this.point;
    for (let i = 0; i < SPOT_RANDOM; i++) {
      if (view.nav) view.nav.randomPoint(tp.pos.x, tp.pos.z, t.rangeMax, this.rng, pt, this.limit);
      else this.discPoint(tp.pos.x, tp.pos.z, t.rangeMax, pt);
      this.consider(view, tp, pt.x, pt.z, 0);
    }
    const n = Math.atan2(this.pos.z - tp.pos.z, this.pos.x - tp.pos.x);
    for (let i = 0; i < SPOT_RING; i++) {
      const a = n + (this.rng.float() - 0.5) * SPOT_RING_SPREAD;
      const r = t.rangeMin + 1 + this.rng.float() * (t.rangeMax - t.rangeMin - 2);
      this.consider(
        view,
        tp,
        tp.pos.x + Math.cos(a) * r,
        tp.pos.z + Math.sin(a) * r,
        SPOT_RING_BIAS,
      );
    }
    if (this.best === Number.POSITIVE_INFINITY) copyVec(this.attackSpot, this.pos);
    copyVec(this.spotTarget, tp.pos);
    this.setGoal(this.attackSpot.x, this.attackSpot.z, true);
    this.engage = BotEngage.MOVE;
    this.esT = 0;
    this.moveT = 0;
    this.bursts = 0;
    this.wantCrouch = false;
  }

  private consider(
    view: BotView,
    tp: Readonly<PlayerState>,
    x: number,
    z: number,
    bias: number,
  ): void {
    const t = this.tune;
    const w = hypot2(x - tp.pos.x, z - tp.pos.z);
    if (w < t.rangeMin || w > t.rangeMax) return;
    if (view.nav ? !view.nav.isOpen(x, z, this.limit) : !this.inCircle(x, z)) return;
    let j =
      hypot2(x - this.pos.x, z - this.pos.z) * SPOT_COST_DIST +
      bias +
      this.rng.float() * SPOT_COST_RAND;
    const d = this.director;
    if (d) {
      for (let i = 0; i < d.bots.length; i++) {
        const o = d.bots[i] as Bot;
        if (o === this || !o.alive) continue;
        const e = o.mode === BotMode.ENGAGE && o.engage === BotEngage.MOVE ? o.attackSpot : o.pos;
        if (hypot2(x - e.x, z - e.z) < SPOT_CROWD) j += SPOT_CROWD_COST;
      }
    }
    if (j >= this.best) return;
    const y = view.world.groundHeight(x, z, tp.pos.y + 1);
    spot.x = x;
    spot.y = y + SPOT_EYE;
    spot.z = z;
    eyeOf.x = tp.pos.x;
    eyeOf.y = tp.pos.y + tp.eye;
    eyeOf.z = tp.pos.z;
    if (!view.world.lineOfSight(spot, eyeOf)) j += SPOT_HIDDEN_COST;
    if (j < this.best) {
      this.best = j;
      this.attackSpot.x = x;
      this.attackSpot.y = y;
      this.attackSpot.z = z;
    }
  }

  /**
   * The original's follow: steer along the path; true once the goal is reached (or there is
   * none).
   */
  private follow(view: BotView, dt: number, speed: number): boolean {
    if (!this.hasGoal) return true;
    if (this.returning) return false;
    this.planT -= dt;
    if (this.planT <= 0) this.plan(view);
    const px = this.pos.x;
    const pz = this.pos.z;
    let ax = this.goal.x;
    let az = this.goal.z;
    const path = this.path;
    if (path.length > 0) {
      const xz = path.xz;
      while (
        this.wp < path.length - 1 &&
        hypot2((xz[this.wp * 2] as number) - px, (xz[this.wp * 2 + 1] as number) - pz) <
          WAYPOINT_REACH
      ) {
        this.wp++;
      }
      const i = Math.min(this.wp, path.length - 1);
      ax = xz[i * 2] as number;
      az = xz[i * 2 + 1] as number;
    }
    const n = hypot2(this.goal.x - px, this.goal.z - pz);
    // A path that ends short of the goal (the goal isn't walkable) ends at its last waypoint.
    const last = path.length > 0 && this.wp >= path.length - 1 && hypot2(ax - px, az - pz) < ARRIVE;
    if (n < ARRIVE || last) {
      this.hasGoal = false;
      this.moving = false;
      return true;
    }
    this.moving = true;
    this.moveTX = ax;
    this.moveTZ = az;
    this.wantSpeed = Math.min(speed, ARRIVE_SPEED + n * ARRIVE_SLOPE);
    return false;
  }

  /** The original's plan, inside the nav circle when it can be. */
  private plan(view: BotView): void {
    const t = this.tune;
    this.planT = t.replan + this.rng.float() * t.replanJitter;
    this.wp = 0;
    const path = this.path;
    const nav = view.nav;
    if (!nav) {
      path.length = 0;
      return;
    }
    const px = this.pos.x;
    const pz = this.pos.z;
    if (!nav.findPath(px, pz, this.goal.x, this.goal.z, path, this.limit) && this.limit) {
      nav.findPath(px, pz, this.goal.x, this.goal.z, path, null);
    }
    if (path.length > 1) {
      const dx = (path.xz[0] as number) - px;
      const dz = (path.xz[1] as number) - pz;
      if (dx * dx + dz * dz < PATH_SKIP2) this.wp = 1;
    }
  }

  /** The original's setGoal, kept inside the nav circle. */
  private setGoal(x: number, z: number, force: boolean): void {
    let gx = x;
    let gz = z;
    const c = this.limit;
    if (c) {
      const dx = gx - c.x;
      const dz = gz - c.z;
      const d = hypot2(dx, dz);
      const r = Math.max(0, c.radius - GOAL_INSET);
      if (d > r && d > 0) {
        gx = c.x + (dx / d) * r;
        gz = c.z + (dz / d) * r;
      }
    }
    if (!force && this.hasGoal) {
      const dx = this.goal.x - gx;
      const dz = this.goal.z - gz;
      if (dx * dx + dz * dz < GOAL_SAME2) return;
    }
    this.goal.x = gx;
    this.goal.z = gz;
    this.hasGoal = true;
    this.planT = 0;
    this.stuckT = 0;
  }

  /** Walks back in from the arena edge, on a path that may leave the nav circle. */
  private steerReturn(view: BotView, dt: number): void {
    const a = view.arena;
    if (!a) return;
    const t = this.tune;
    let dx = this.pos.x - a.x;
    let dz = this.pos.z - a.z;
    const d = hypot2(dx, dz);
    if (d > 1e-6) {
      dx /= d;
      dz /= d;
    } else {
      dx = 1;
      dz = 0;
    }
    const r = Math.max(a.radius * RETURN_GOAL_MIN, a.radius - t.returnDepth - RETURN_EXTRA);
    const gx = a.x + dx * r;
    const gz = a.z + dz * r;
    const path = this.retPath;
    this.retPlanT -= dt;
    if (this.retPlanT <= 0) {
      this.retPlanT = t.replan;
      this.retWp = 0;
      if (!view.nav?.findPath(this.pos.x, this.pos.z, gx, gz, path, null)) {
        path.length = 0;
      }
    }
    let ax = gx;
    let az = gz;
    if (path.length > 0) {
      const xz = path.xz;
      while (
        this.retWp < path.length - 1 &&
        hypot2(
          (xz[this.retWp * 2] as number) - this.pos.x,
          (xz[this.retWp * 2 + 1] as number) - this.pos.z,
        ) < WAYPOINT_REACH
      ) {
        this.retWp++;
      }
      const i = Math.min(this.retWp, path.length - 1);
      ax = xz[i * 2] as number;
      az = xz[i * 2 + 1] as number;
    }
    this.moving = true;
    this.moveTX = ax;
    this.moveTZ = az;
    this.wantSpeed = t.runSpeed;
    this.strafing = false;
  }

  /** Steps away from players closer than SEPARATION (the original pushes bots apart). */
  private separate(view: BotView): void {
    let sx = 0;
    let sz = 0;
    for (let s = 0; s < view.seats; s++) {
      if (s === this.slot) continue;
      const p = view.player(s);
      if (!p?.alive) continue;
      const dx = this.pos.x - p.pos.x;
      const dz = this.pos.z - p.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= SEPARATION * SEPARATION || d2 < 1e-6) continue;
      const d = Math.sqrt(d2);
      const k = ((SEPARATION - d) * SEPARATION_GAIN) / d;
      sx += dx * k;
      sz += dz * k;
    }
    this.sepX = sx;
    this.sepZ = sz;
  }

  /** Not getting anywhere: re-plan, choose again, strafe the other way; jump the second time. */
  private unstick(self: Readonly<PlayerState>, view: BotView, dt: number): void {
    const want = this.returning
      ? this.tune.runSpeed
      : this.moving
        ? this.wantSpeed
        : this.strafing
          ? this.tune.strafeSpeed
          : 0;
    const walk = this.tuning.move.walkSpeed;
    if (want > STUCK_WANT && self.speed < STUCK_RATIO * Math.min(want, walk)) {
      this.stuckT += dt;
      if (this.stuckT > STUCK_TIME) {
        this.stuckT = 0;
        this.stuckCount++;
        this.planT = 0;
        this.retPlanT = 0;
        if (this.strafing) this.strafeDir = -this.strafeDir;
        if (this.mode === BotMode.ENGAGE && this.engage === BotEngage.MOVE) this.pickSpot(view);
        else if (this.mode === BotMode.ROAM && !this.returning) this.hasGoal = false;
        if (this.stuckCount >= 2) this.pressed |= Btn.JUMP;
      }
    } else {
      this.stuckT = 0;
      if (self.speed > STUCK_WANT) this.stuckCount = 0;
    }
  }

  // -------------------------------------------------------------------------------------------
  // Steering, every tick

  private drive(self: Readonly<PlayerState>, view: BotView, out: Command): void {
    const t = this.tune;
    const m = this.tuning.move;
    const w = self.weapon;
    const weapon = w.slot;
    const px = self.pos.x;
    const pz = self.pos.z;
    const tp =
      this.mode === BotMode.ENGAGE || this.attacking || this.face === Face.TARGET
        ? this.targetPlayer(view)
        : null;

    // The burst: count attacks, stop when done or when the weapon can't go on.
    if (this.attacking) {
      const ammo = currentAmmo(w);
      if (weapon === this.burstWeapon && ammo < this.burstAmmo) {
        this.burstCount += this.burstAmmo - ammo;
        this.burstAmmo = ammo;
        this.rollJitter(self, tp);
      }
      if (
        !tp ||
        this.burstCount >= this.burstSize ||
        ammo <= 0 ||
        w.action !== WeaponPhase.READY ||
        weapon !== this.burstWeapon
      ) {
        this.attacking = false;
      }
    }

    const ex = px;
    const ey = self.pos.y + self.eye;
    const ez = pz;
    if (this.attacking && tp) {
      // Attack straight at the target plus this attack's aim error, as the original
      // (enemies.js:2290), which normalises the way three.js does: times 1 / (length || 1).
      let dx = tp.pos.x - ex;
      let dy = tp.pos.y + aimHeight(tp, m) - ey;
      let dz = tp.pos.z - ez;
      const k = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
      dx = dx * k + this.jitterX;
      dy = dy * k + this.jitterY;
      dz = dz * k + this.jitterZ;
      this.yaw = Math.atan2(-dx, -dz);
      this.pitch = Math.atan2(dy, hypot2(dx, dz));
      this.wantYaw = this.yaw;
      this.yawRate = 0;
    } else {
      // Turn as the original: rate-limited, eased.
      switch (this.face) {
        case Face.TARGET:
          if (tp) this.wantYaw = yawTo(px, pz, tp.pos.x, tp.pos.z);
          break;
        case Face.POINT:
          this.wantYaw = yawTo(px, pz, this.facePoint.x, this.facePoint.z);
          break;
        case Face.SCAN:
          this.wantYaw = this.yaw + this.scanTurn;
          break;
        default:
          if (this.moving && this.wantSpeed > 0) {
            const mx = this.moveTX - px;
            const mz = this.moveTZ - pz;
            if (mx * mx + mz * mz > 1e-4) this.wantYaw = yawTo(px, pz, this.moveTX, this.moveTZ);
          }
      }
      const rate = clamp(wrap(this.wantYaw - this.yaw) * TURN_GAIN, -t.turnRate, t.turnRate);
      this.yawRate += (rate - this.yawRate) * TURN_EASE;
      this.yaw = wrap(this.yaw + this.yawRate * TICK_DT);
      let wantPitch = 0;
      if (tp) {
        wantPitch = Math.atan2(
          tp.pos.y + aimHeight(tp, m) - ey,
          hypot2(tp.pos.x - ex, tp.pos.z - ez),
        );
      } else if (this.mode === BotMode.INVESTIGATE || this.mode === BotMode.SEARCH) {
        const lk = this.lastKnown;
        const h = hypot2(lk.x - ex, lk.z - ez);
        if (h > 1) wantPitch = Math.atan2(lk.y + AIM_HEIGHT - ey, h);
      }
      wantPitch = clamp(wantPitch, -PITCH_MAX, PITCH_MAX);
      this.pitch += (wantPitch - this.pitch) * PITCH_EASE;
    }

    // The weapon adds its spring offset to the aim; take it back out.
    const springAim = this.tuning.weapons.springAim;
    const yaw = wrap(this.yaw - w.viewYaw * springAim);
    out.yaw = yaw;
    out.pitch = clamp(this.pitch - w.viewPitch * springAim, -m.pitchLimit, m.pitchLimit);

    // The wanted velocity on the ground.
    let vx = 0;
    let vz = 0;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    let reach = Number.POSITIVE_INFINITY;
    if (this.moving && this.wantSpeed > 0) {
      const dx = this.moveTX - px;
      const dz = this.moveTZ - pz;
      const d = hypot2(dx, dz);
      if (d > 0.05) {
        let s = this.wantSpeed;
        if (!this.returning) {
          const ahead = (-dx * sin - dz * cos) / d;
          s *= ahead < -0.2 ? BACK_SLOW : ahead < 0.5 ? SIDE_SLOW : 1;
        }
        vx = (dx / d) * s;
        vz = (dz / d) * s;
        reach = d;
      }
    } else if (this.strafing && this.strafeDir !== 0) {
      vx = cos * this.strafeDir * t.strafeSpeed;
      vz = -sin * this.strafeDir * t.strafeSpeed;
    }
    vx += this.sepX;
    vz += this.sepZ;

    // Feel ahead on the nav grid: slide along an axis, or stop, rather than walk off it.
    const nav = view.nav;
    let v = hypot2(vx, vz);
    if (nav && v > 0.05 && nav.isWalkable(px, pz)) {
      const r = Math.min(reach, FEEL + v * FEEL_PER_SPEED);
      const ux = (vx / v) * r;
      const uz = (vz / v) * r;
      if (!nav.isWalkable(px + ux, pz + uz)) {
        if (this.strafing) this.strafeDir = -this.strafeDir;
        if (nav.isWalkable(px + ux, pz)) vz = 0;
        else if (nav.isWalkable(px, pz + uz)) vx = 0;
        else {
          vx = 0;
          vz = 0;
        }
        v = hypot2(vx, vz);
      }
    }

    // Into stick input: right is (cos, -sin), forward is (-sin, -cos).
    let buttons = this.held | this.pressed;
    this.pressed = 0;
    const attack =
      this.attacking && (weaponDef(this.tuning.weapons, weapon).auto || (view.tick & 1) === 0);
    if (attack) buttons |= Btn.ATTACK;
    let mx = 0;
    let mz = 0;
    if (v > 0.01) {
      const right = vx * cos - vz * sin;
      const ahead = -vx * sin - vz * cos;
      const crouched = self.crouching || (buttons & Btn.CROUCH) !== 0;
      let cap = crouched ? m.crouchSpeed : m.walkSpeed;
      if (!crouched && !attack && v > m.walkSpeed + 0.05 && ahead > SPRINT_FORWARD * v) {
        buttons |= Btn.SPRINT;
        cap = m.sprintSpeed;
        mx = right / cap;
        mz = Math.max(SPRINT_INPUT, ahead / cap);
      } else {
        mx = right / cap;
        mz = ahead / cap;
      }
      const mag = hypot2(mx, mz);
      if (mag > 1) {
        mx /= mag;
        mz /= mag;
      }
    }
    out.moveX = mx;
    out.moveZ = mz;
    out.buttons = buttons;
  }

  // -------------------------------------------------------------------------------------------
  // Helpers

  /**
   * The target's player while it can be attacked: in play, an opponent and not protected. A
   * protected target counts as out of play, as the original treats a player out of play: an
   * engaged bot stops attacking and searches, looks for another target meanwhile, and takes this
   * one back once its protection ends.
   */
  private targetPlayer(view: BotView): Readonly<PlayerState> | null {
    const s = this.target;
    if (s < 0 || s === this.slot) return null;
    const p = view.player(s);
    return p?.alive && !p.invulnerable && this.isOpponent(view, s) ? p : null;
  }

  private isOpponent(view: BotView, slot: number): boolean {
    return slot !== this.slot && (this.team < 0 || view.team(slot) !== this.team);
  }

  /** Within sight range, and in the view cone unless near or engaged. */
  private inView(p: Readonly<PlayerState>): boolean {
    const t = this.tune;
    const dx = p.pos.x - this.eye.x;
    const dy = p.pos.y + p.eye - this.eye.y;
    const dz = p.pos.z - this.eye.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > t.sightRange * t.sightRange) return false;
    if (this.mode === BotMode.ENGAGE || d2 < t.sightNear * t.sightNear) return true;
    return this.inCone(dx, dz);
  }

  private inCone(dx: number, dz: number): boolean {
    const h = hypot2(dx, dz);
    if (h < 1e-6) return true;
    return (-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / h > this.tune.sightConeCos;
  }

  private lineTo(view: BotView, p: Readonly<PlayerState>): boolean {
    eyeOf.x = p.pos.x;
    eyeOf.y = p.pos.y + p.eye;
    eyeOf.z = p.pos.z;
    return view.world.lineOfSight(this.eye, eyeOf);
  }

  /** Up to `maxLooks` opponents in view (not `exclude`, not protected), nearest first. */
  private nearest(view: BotView, exclude: number): number {
    const max = this.candSlot.length;
    const slots = this.candSlot;
    const dists = this.candDist;
    let n = 0;
    for (let s = 0; s < view.seats; s++) {
      if (s === this.slot || s === exclude) continue;
      const p = view.player(s);
      if (!p?.alive || p.invulnerable || !this.isOpponent(view, s) || !this.inView(p)) {
        continue;
      }
      const dx = p.pos.x - this.pos.x;
      const dz = p.pos.z - this.pos.z;
      const d2 = dx * dx + dz * dz;
      if (n === max && d2 >= (dists[max - 1] as number)) continue;
      let i = n < max ? n++ : max - 1;
      while (i > 0 && (dists[i - 1] as number) > d2) {
        dists[i] = dists[i - 1] as number;
        slots[i] = slots[i - 1] as number;
        i--;
      }
      dists[i] = d2;
      slots[i] = s;
    }
    return n;
  }

  private requestToken(view: BotView): boolean {
    if (!this.director) {
      this.tokenTarget = this.target;
      return true;
    }
    return this.director.requestToken(this, this.target, view.tick * TICK_DT);
  }

  private releaseToken(): void {
    if (this.director) this.director.releaseToken(this);
    else this.tokenTarget = -1;
  }

  private inCircle(x: number, z: number): boolean {
    const c = this.limit;
    if (!c) return true;
    const dx = x - c.x;
    const dz = z - c.z;
    return dx * dx + dz * dz <= c.radius * c.radius;
  }

  /** A uniformly random point within `r` of (cx, cz), when there is no nav grid. */
  private discPoint(cx: number, cz: number, r: number, out: NavPoint): void {
    const a = this.rng.float() * TWO_PI;
    const d = Math.sqrt(this.rng.float()) * r;
    out.x = cx + Math.cos(a) * d;
    out.z = cz + Math.sin(a) * d;
  }
}
