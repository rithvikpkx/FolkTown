/**
 * Unified 16-type NPC data roster and deterministic, per-NPC seeded 60 Hz headless simulation
 * (`V-NPC-001`, `V-NPC-007`, `V-NPC-008`, `V-NPC-010`).
 *
 * Portable rules-core invariants (`forbidden-imports.test.ts`):
 * - Zero browser/DOM, three.js, ws, or Node imports.
 * - Zero ambient clocks (`Date.now`, `performance.now`) or `Math.random`.
 * - Erasable TypeScript only; zero per-tick heap allocations in `stepHeadlessNpcSession`.
 */
import { hash32, Rng } from './rng.ts';
import { TICK_DT } from './types.ts';
import { hypot2 } from './vec.ts';

// ---------------------------------------------------------------------------------------------
// 1. Canonical 16-type NPC roster & mode/damage rules (V-NPC-001, V-NPC-008, V-NPC-010)

export const NPC_TYPES = [
  'bot',
  'student',
  'staff',
  'vendor',
  'crowd',
  'campus-defence',
  'ironvale',
  'target',
  'bodyguard',
  'quest-giver',
  'lab-robot',
  'moonship',
  'drone',
  'driver',
  'pilot',
  'wildlife',
] as const;

export type NpcTypeId = (typeof NPC_TYPES)[number];

export const NPC_GAME_MODES = [
  'free_roam',
  'ffa',
  'tdm',
  'snd',
  'br',
  'last_stand',
  'sandbox',
] as const;

export type NpcGameMode = (typeof NPC_GAME_MODES)[number];

export const COMBAT_NPC_MODES: readonly NpcGameMode[] = [
  'ffa',
  'tdm',
  'snd',
  'br',
  'last_stand',
  'sandbox',
];

export type NpcDamageRule =
  | 'combat'
  | 'invulnerable_bollard'
  | 'civilian_push_only'
  | 'destructible_machine'
  | 'wildlife_flee';

export type NpcBehaviourId =
  | 'combat_bot'
  | 'campus_schedule'
  | 'vendor_stall'
  | 'crowd_mingle'
  | 'campus_patrol'
  | 'tactical_squad'
  | 'vip_evade'
  | 'vip_escort'
  | 'quest_station'
  | 'lab_patrol'
  | 'delivery_rover'
  | 'aerial_recon'
  | 'road_driver'
  | 'air_traffic'
  | 'campus_wildlife';

export type NpcSimTier = 'full' | 'reduced' | 'abstract';

export const NPC_TIER_FULL_RADIUS_M = 80;
export const NPC_TIER_REDUCED_RADIUS_M = 300;
export const NPC_REDUCED_STRIDE_TICKS = 6; // 10 Hz at 60 Hz
export const NPC_ABSTRACT_STRIDE_TICKS = 60; // 1 Hz at 60 Hz

export interface NpcAnimationSet {
  readonly idle: string;
  readonly move: string;
  readonly action: string;
  readonly react: string;
}

export interface NpcPerceptionSpec {
  readonly sightRangeM: number;
  readonly sightFovDeg: number;
  readonly hearingRangeM: number;
}

export interface NpcTierThresholds {
  readonly fullRadiusM: number;
  readonly reducedRadiusM: number;
}

export interface NpcTypeDef {
  readonly id: NpcTypeId;
  readonly index: number;
  readonly models: readonly string[];
  readonly animations: NpcAnimationSet;
  readonly perception: NpcPerceptionSpec;
  readonly damageRule: NpcDamageRule;
  readonly behaviour: NpcBehaviourId;
  readonly tier: NpcSimTier;
  readonly tierThresholds: NpcTierThresholds;
  readonly allowedModes: readonly NpcGameMode[];
  readonly maxHealth: number;
  readonly walkSpeedMps: number;
  readonly runSpeedMps: number;
  readonly attackDamage: number;
  readonly attackRangeM: number;
  readonly attackCooldownTicks: number;
}

const DEFAULT_TIER_THRESHOLDS: NpcTierThresholds = {
  fullRadiusM: NPC_TIER_FULL_RADIUS_M,
  reducedRadiusM: NPC_TIER_REDUCED_RADIUS_M,
};

export const NPC_ROSTER: Readonly<Record<NpcTypeId, NpcTypeDef>> = {
  bot: {
    id: 'bot',
    index: 0,
    models: ['npc_combatant_gold', 'npc_combatant_black'],
    animations: { idle: 'rifle_idle', move: 'rifle_jog', action: 'rifle_fire', react: 'flinch' },
    perception: { sightRangeM: 95, sightFovDeg: 115, hearingRangeM: 150 },
    damageRule: 'combat',
    behaviour: 'combat_bot',
    tier: 'full',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: COMBAT_NPC_MODES,
    maxHealth: 100,
    walkSpeedMps: 4.5,
    runSpeedMps: 6.2,
    attackDamage: 24,
    attackRangeM: 75,
    attackCooldownTicks: 10,
  },
  student: {
    id: 'student',
    index: 1,
    models: ['npc_student_hoodie', 'npc_student_backpack', 'npc_student_jacket'],
    animations: {
      idle: 'phone_idle',
      move: 'campus_walk',
      action: 'chat_gesture',
      react: 'dive_aside',
    },
    perception: { sightRangeM: 45, sightFovDeg: 110, hearingRangeM: 60 },
    damageRule: 'civilian_push_only',
    behaviour: 'campus_schedule',
    tier: 'reduced',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['free_roam'],
    maxHealth: 100,
    walkSpeedMps: 1.45,
    runSpeedMps: 3.8,
    attackDamage: 0,
    attackRangeM: 0,
    attackCooldownTicks: 0,
  },
  staff: {
    id: 'staff',
    index: 2,
    models: ['npc_staff_grounds', 'npc_staff_faculty'],
    animations: {
      idle: 'clipboard_idle',
      move: 'staff_walk',
      action: 'sweep_work',
      react: 'step_aside',
    },
    perception: { sightRangeM: 45, sightFovDeg: 110, hearingRangeM: 60 },
    damageRule: 'civilian_push_only',
    behaviour: 'campus_schedule',
    tier: 'reduced',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['free_roam'],
    maxHealth: 100,
    walkSpeedMps: 1.35,
    runSpeedMps: 3.4,
    attackDamage: 0,
    attackRangeM: 0,
    attackCooldownTicks: 0,
  },
  vendor: {
    id: 'vendor',
    index: 3,
    models: ['npc_vendor_apron', 'npc_vendor_kiosk'],
    animations: {
      idle: 'counter_idle',
      move: 'short_step',
      action: 'serve_item',
      react: 'duck_counter',
    },
    perception: { sightRangeM: 30, sightFovDeg: 120, hearingRangeM: 45 },
    damageRule: 'civilian_push_only',
    behaviour: 'vendor_stall',
    tier: 'reduced',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['free_roam'],
    maxHealth: 100,
    walkSpeedMps: 1.0,
    runSpeedMps: 2.5,
    attackDamage: 0,
    attackRangeM: 0,
    attackCooldownTicks: 0,
  },
  crowd: {
    id: 'crowd',
    index: 4,
    models: ['npc_crowd_fan_gold', 'npc_crowd_fan_black', 'npc_crowd_visitor'],
    animations: {
      idle: 'mingle_idle',
      move: 'stroll_walk',
      action: 'cheer_wave',
      react: 'scatter',
    },
    perception: { sightRangeM: 35, sightFovDeg: 110, hearingRangeM: 55 },
    damageRule: 'civilian_push_only',
    behaviour: 'crowd_mingle',
    tier: 'abstract',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['free_roam'],
    maxHealth: 100,
    walkSpeedMps: 1.25,
    runSpeedMps: 3.5,
    attackDamage: 0,
    attackRangeM: 0,
    attackCooldownTicks: 0,
  },
  'campus-defence': {
    id: 'campus-defence',
    index: 5,
    models: ['npc_campus_defence_officer', 'npc_campus_defence_patrol'],
    animations: {
      idle: 'patrol_stand',
      move: 'patrol_walk',
      action: 'radio_check',
      react: 'brace_stance',
    },
    perception: { sightRangeM: 80, sightFovDeg: 120, hearingRangeM: 150 },
    damageRule: 'invulnerable_bollard',
    behaviour: 'campus_patrol',
    tier: 'full',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: NPC_GAME_MODES,
    maxHealth: 1000,
    walkSpeedMps: 1.6,
    runSpeedMps: 5.0,
    attackDamage: 0,
    attackRangeM: 0,
    attackCooldownTicks: 0,
  },
  ironvale: {
    id: 'ironvale',
    index: 6,
    models: ['npc_ironvale_operator', 'npc_ironvale_breacher', 'npc_ironvale_marksman'],
    animations: {
      idle: 'tactical_idle',
      move: 'tactical_run',
      action: 'carbine_burst',
      react: 'take_cover',
    },
    perception: { sightRangeM: 100, sightFovDeg: 120, hearingRangeM: 150 },
    damageRule: 'combat',
    behaviour: 'tactical_squad',
    tier: 'full',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['last_stand', 'sandbox', 'br'],
    maxHealth: 120,
    walkSpeedMps: 3.8,
    runSpeedMps: 5.8,
    attackDamage: 22,
    attackRangeM: 70,
    attackCooldownTicks: 12,
  },
  target: {
    id: 'target',
    index: 7,
    models: ['npc_vip_executive'],
    animations: {
      idle: 'vip_idle',
      move: 'vip_sprint',
      action: 'call_detail',
      react: 'cower_sprint',
    },
    perception: { sightRangeM: 75, sightFovDeg: 115, hearingRangeM: 130 },
    damageRule: 'combat',
    behaviour: 'vip_evade',
    tier: 'full',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['sandbox', 'snd', 'last_stand'],
    maxHealth: 150,
    walkSpeedMps: 2.2,
    runSpeedMps: 5.4,
    attackDamage: 16,
    attackRangeM: 35,
    attackCooldownTicks: 18,
  },
  bodyguard: {
    id: 'bodyguard',
    index: 8,
    models: ['npc_ironvale_bodyguard_suit', 'npc_ironvale_bodyguard_vest'],
    animations: {
      idle: 'escort_scan',
      move: 'escort_jog',
      action: 'smg_burst',
      react: 'shield_vip',
    },
    perception: { sightRangeM: 90, sightFovDeg: 125, hearingRangeM: 150 },
    damageRule: 'combat',
    behaviour: 'vip_escort',
    tier: 'full',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['sandbox', 'snd', 'last_stand'],
    maxHealth: 140,
    walkSpeedMps: 3.6,
    runSpeedMps: 5.9,
    attackDamage: 20,
    attackRangeM: 55,
    attackCooldownTicks: 10,
  },
  'quest-giver': {
    id: 'quest-giver',
    index: 9,
    models: ['npc_quest_mentor', 'npc_quest_researcher', 'npc_quest_coach'],
    animations: {
      idle: 'beckon_idle',
      move: 'station_shift',
      action: 'offer_briefing',
      react: 'unflinching',
    },
    perception: { sightRangeM: 25, sightFovDeg: 140, hearingRangeM: 35 },
    damageRule: 'invulnerable_bollard',
    behaviour: 'quest_station',
    tier: 'full',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: NPC_GAME_MODES,
    maxHealth: 1000,
    walkSpeedMps: 0,
    runSpeedMps: 0,
    attackDamage: 0,
    attackRangeM: 0,
    attackCooldownTicks: 0,
  },
  'lab-robot': {
    id: 'lab-robot',
    index: 10,
    models: ['npc_quadruped_lab_bot', 'npc_wheeled_lab_rover'],
    animations: {
      idle: 'servo_idle',
      move: 'trot_cycle',
      action: 'sensor_sweep',
      react: 'spark_stagger',
    },
    perception: { sightRangeM: 60, sightFovDeg: 160, hearingRangeM: 90 },
    damageRule: 'destructible_machine',
    behaviour: 'lab_patrol',
    tier: 'reduced',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['free_roam', 'sandbox', 'last_stand'],
    maxHealth: 180,
    walkSpeedMps: 2.0,
    runSpeedMps: 4.2,
    attackDamage: 15,
    attackRangeM: 30,
    attackCooldownTicks: 15,
  },
  moonship: {
    id: 'moonship',
    index: 11,
    models: ['npc_moonship_cooler_6w'],
    animations: {
      idle: 'flag_led_idle',
      move: 'six_wheel_roll',
      action: 'lid_chime',
      react: 'emergency_brake',
    },
    perception: { sightRangeM: 25, sightFovDeg: 180, hearingRangeM: 30 },
    damageRule: 'destructible_machine',
    behaviour: 'delivery_rover',
    tier: 'reduced',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['free_roam', 'sandbox'],
    maxHealth: 90,
    walkSpeedMps: 1.8,
    runSpeedMps: 2.4,
    attackDamage: 0,
    attackRangeM: 0,
    attackCooldownTicks: 0,
  },
  drone: {
    id: 'drone',
    index: 12,
    models: ['npc_quadcopter_recon', 'npc_quadcopter_ironvale'],
    animations: {
      idle: 'hover_stabilize',
      move: 'tilt_cruise',
      action: 'spotlight_ping',
      react: 'rotor_wobble',
    },
    perception: { sightRangeM: 110, sightFovDeg: 150, hearingRangeM: 80 },
    damageRule: 'destructible_machine',
    behaviour: 'aerial_recon',
    tier: 'full',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['sandbox', 'last_stand', 'br', 'snd'],
    maxHealth: 65,
    walkSpeedMps: 6.5,
    runSpeedMps: 11.0,
    attackDamage: 12,
    attackRangeM: 60,
    attackCooldownTicks: 15,
  },
  driver: {
    id: 'driver',
    index: 13,
    models: ['npc_commuter_driver', 'npc_transit_bus_driver'],
    animations: {
      idle: 'seated_wheel_idle',
      move: 'seated_steer',
      action: 'check_mirror',
      react: 'exit_walk_away',
    },
    perception: { sightRangeM: 70, sightFovDeg: 130, hearingRangeM: 60 },
    damageRule: 'civilian_push_only',
    behaviour: 'road_driver',
    tier: 'abstract',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['free_roam'],
    maxHealth: 100,
    walkSpeedMps: 8.5,
    runSpeedMps: 12.0,
    attackDamage: 0,
    attackRangeM: 0,
    attackCooldownTicks: 0,
  },
  pilot: {
    id: 'pilot',
    index: 14,
    models: ['npc_klaf_trainer_pilot'],
    animations: {
      idle: 'cockpit_idle',
      move: 'yoke_control',
      action: 'checklist_scan',
      react: 'steady_hold',
    },
    perception: { sightRangeM: 250, sightFovDeg: 140, hearingRangeM: 50 },
    damageRule: 'civilian_push_only',
    behaviour: 'air_traffic',
    tier: 'abstract',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: ['free_roam'],
    maxHealth: 100,
    walkSpeedMps: 28.0,
    runSpeedMps: 45.0,
    attackDamage: 0,
    attackRangeM: 0,
    attackCooldownTicks: 0,
  },
  wildlife: {
    id: 'wildlife',
    index: 15,
    models: ['npc_mall_squirrel', 'npc_campus_rabbit', 'npc_bog_goose'],
    animations: {
      idle: 'forage_nibble',
      move: 'scurry_hop',
      action: 'tail_flick',
      react: 'flee_dash',
    },
    perception: { sightRangeM: 22, sightFovDeg: 220, hearingRangeM: 40 },
    damageRule: 'wildlife_flee',
    behaviour: 'campus_wildlife',
    tier: 'reduced',
    tierThresholds: DEFAULT_TIER_THRESHOLDS,
    allowedModes: NPC_GAME_MODES,
    maxHealth: 100,
    walkSpeedMps: 1.6,
    runSpeedMps: 5.5,
    attackDamage: 0,
    attackRangeM: 0,
    attackCooldownTicks: 0,
  },
};

export const NPC_ROSTER_LIST: readonly NpcTypeDef[] = NPC_TYPES.map((id) => NPC_ROSTER[id]);

/** True when `typeId` is allowed to spawn in `mode` (`V-NPC-001`, `V-NPC-010`). */
export function isNpcAllowedInMode(typeId: NpcTypeId, mode: NpcGameMode): boolean {
  const allowed = NPC_ROSTER[typeId].allowedModes;
  for (let i = 0; i < allowed.length; i++) {
    if (allowed[i] === mode) return true;
  }
  return false;
}

/** True when `typeId` can lose health in `mode` (`V-NPC-010`). */
export function canNpcTakeDamage(typeId: NpcTypeId, mode: NpcGameMode): boolean {
  if (mode === 'free_roam') return false;
  const rule = NPC_ROSTER[typeId].damageRule;
  return rule === 'combat' || rule === 'destructible_machine';
}

/** Computes simulation tier (`'full' | 'reduced' | 'abstract'`) from distance & LOS (`V-NPC-008`). */
export function selectNpcSimTier(
  typeId: NpcTypeId,
  distToNearestObserverM: number,
  inSight = false,
): NpcSimTier {
  const t = NPC_ROSTER[typeId].tierThresholds;
  if (inSight || distToNearestObserverM <= t.fullRadiusM) return 'full';
  if (distToNearestObserverM <= t.reducedRadiusM) return 'reduced';
  return 'abstract';
}

// ---------------------------------------------------------------------------------------------
// 2. Deterministic, per-NPC seeded headless simulation (V-NPC-007, V-NPC-008)

export const NpcTierCode = {
  FULL: 0,
  REDUCED: 1,
  ABSTRACT: 2,
} as const;

export const NpcActivityCode = {
  IDLE: 0,
  PATROL: 1,
  ENGAGE: 2,
  EVADE: 3,
  DEAD: 4,
} as const;

export interface NpcSpawnEntry {
  readonly type: NpcTypeId;
  readonly count: number;
}

export interface HeadlessNpcSessionOptions {
  readonly seed: number;
  readonly mode: NpcGameMode;
  /** Custom NPC mix; defaults to 32 Bots for combat/sandbox or Full campus life (64 NPCs) for `free_roam`. */
  readonly spawns?: readonly NpcSpawnEntry[];
  /** Arena/campus radius in metres (defaults to `140` for combat, `420` for `free_roam`). */
  readonly radiusM?: number;
  /** Eliminations to end a combat match (`0` = time/last-standing only; defaults to `0` for timed sessions). */
  readonly scoreLimit?: number;
  /** Respawn eliminated combat NPCs (`true` by default; `false` for elimination/last-standing). */
  readonly respawn?: boolean;
  /** Respawn delay in ticks (`180` = 3.0 s at 60 Hz). */
  readonly respawnTicks?: number;
  /** Optional observer XZ probes driving distance-tier selection (`[x0, z0, x1, z1, ...]`). */
  readonly observerProbesXZ?: readonly number[];
}

export interface HeadlessNpcSession {
  readonly seed: number;
  readonly mode: NpcGameMode;
  readonly count: number;
  readonly scoreLimit: number;
  readonly respawn: boolean;
  readonly respawnTicks: number;
  radiusM: number;
  readonly initialRadiusM: number;
  tick: number;
  finished: boolean;
  winnerId: number;
  // Flat SOA buffers for zero-allocation 60 Hz stepping.
  readonly typeIndex: Uint8Array;
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly z: Float64Array;
  readonly vx: Float64Array;
  readonly vz: Float64Array;
  readonly yaw: Float64Array;
  readonly goalX: Float64Array;
  readonly goalZ: Float64Array;
  readonly health: Float64Array;
  readonly maxHealth: Float64Array;
  readonly alive: Uint8Array;
  readonly tier: Uint8Array;
  readonly activity: Uint8Array;
  readonly cooldown: Int32Array;
  readonly respawnTimer: Int32Array;
  readonly kills: Int32Array;
  readonly deaths: Int32Array;
  readonly rngs: readonly Rng[];
  readonly observerXZ: Float64Array;
}

const DEFAULT_FREE_ROAM_MIX: readonly NpcSpawnEntry[] = [
  { type: 'student', count: 22 },
  { type: 'staff', count: 6 },
  { type: 'vendor', count: 4 },
  { type: 'crowd', count: 8 },
  { type: 'campus-defence', count: 4 },
  { type: 'quest-giver', count: 4 },
  { type: 'lab-robot', count: 3 },
  { type: 'moonship', count: 4 },
  { type: 'driver', count: 4 },
  { type: 'pilot', count: 1 },
  { type: 'wildlife', count: 4 },
];

const DEFAULT_SANDBOX_MIX: readonly NpcSpawnEntry[] = [{ type: 'bot', count: 32 }];

function tierToCode(tier: NpcSimTier): number {
  return tier === 'full'
    ? NpcTierCode.FULL
    : tier === 'reduced'
      ? NpcTierCode.REDUCED
      : NpcTierCode.ABSTRACT;
}

function wrapAngle(a: number): number {
  let r = a;
  while (r >= Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function pickGoalInRadius(rng: Rng, radiusM: number, out: { x: number; z: number }): void {
  const angle = rng.float() * Math.PI * 2;
  const dist = Math.sqrt(rng.float()) * radiusM;
  out.x = Math.cos(angle) * dist;
  out.z = Math.sin(angle) * dist;
}

const TMP_GOAL = { x: 0, z: 0 };

/**
 * Creates a deterministic headless NPC simulation session (`V-NPC-007`).
 * Each NPC `i` receives its own `Rng` seeded strictly from `(seed, i, 0)`.
 */
export function createHeadlessNpcSession(options: HeadlessNpcSessionOptions): HeadlessNpcSession {
  const mode = options.mode;
  const mix =
    options.spawns ?? (mode === 'free_roam' ? DEFAULT_FREE_ROAM_MIX : DEFAULT_SANDBOX_MIX);

  let total = 0;
  for (let i = 0; i < mix.length; i++) {
    const entry = mix[i];
    if (!entry || entry.count <= 0) continue;
    if (!isNpcAllowedInMode(entry.type, mode)) {
      throw new RangeError(`NPC type "${entry.type}" is not allowed in mode "${mode}"`);
    }
    total += entry.count;
  }

  const radiusM = options.radiusM ?? (mode === 'free_roam' ? 420 : 140);
  const typeIndex = new Uint8Array(total);
  const x = new Float64Array(total);
  const y = new Float64Array(total);
  const z = new Float64Array(total);
  const vx = new Float64Array(total);
  const vz = new Float64Array(total);
  const yaw = new Float64Array(total);
  const goalX = new Float64Array(total);
  const goalZ = new Float64Array(total);
  const health = new Float64Array(total);
  const maxHealth = new Float64Array(total);
  const alive = new Uint8Array(total);
  const tier = new Uint8Array(total);
  const activity = new Uint8Array(total);
  const cooldown = new Int32Array(total);
  const respawnTimer = new Int32Array(total);
  const kills = new Int32Array(total);
  const deaths = new Int32Array(total);
  const rngs: Rng[] = new Array(total);

  let id = 0;
  for (let m = 0; m < mix.length; m++) {
    const entry = mix[m];
    if (!entry || entry.count <= 0) continue;
    const def = NPC_ROSTER[entry.type];
    for (let k = 0; k < entry.count; k++) {
      const rng = new Rng().seed(options.seed, id, 0);
      rngs[id] = rng;
      typeIndex[id] = def.index;
      pickGoalInRadius(rng, radiusM * 0.9, TMP_GOAL);
      x[id] = TMP_GOAL.x;
      y[id] = entry.type === 'drone' ? 8.0 : entry.type === 'pilot' ? 180.0 : 0.0;
      z[id] = TMP_GOAL.z;
      yaw[id] = (rng.float() * 2 - 1) * Math.PI;
      pickGoalInRadius(rng, radiusM * 0.9, TMP_GOAL);
      goalX[id] = TMP_GOAL.x;
      goalZ[id] = TMP_GOAL.z;
      health[id] = def.maxHealth;
      maxHealth[id] = def.maxHealth;
      alive[id] = 1;
      tier[id] = tierToCode(def.tier);
      activity[id] = def.walkSpeedMps > 0 ? NpcActivityCode.PATROL : NpcActivityCode.IDLE;
      id++;
    }
  }

  const observerXZ = new Float64Array(
    options.observerProbesXZ && options.observerProbesXZ.length >= 2
      ? options.observerProbesXZ
      : [0, 0],
  );

  return {
    seed: options.seed >>> 0,
    mode,
    count: total,
    scoreLimit: options.scoreLimit ?? 0,
    respawn: options.respawn ?? true,
    respawnTicks: options.respawnTicks ?? 180,
    radiusM,
    initialRadiusM: radiusM,
    tick: 0,
    finished: false,
    winnerId: -1,
    typeIndex,
    x,
    y,
    z,
    vx,
    vz,
    yaw,
    goalX,
    goalZ,
    health,
    maxHealth,
    alive,
    tier,
    activity,
    cooldown,
    respawnTimer,
    kills,
    deaths,
    rngs,
    observerXZ,
  };
}

function nearestObserverDist(session: HeadlessNpcSession, px: number, pz: number): number {
  const obs = session.observerXZ;
  let bestSq = Number.POSITIVE_INFINITY;
  for (let i = 0; i + 1 < obs.length; i += 2) {
    const dx = px - (obs[i] as number);
    const dz = pz - (obs[i + 1] as number);
    const dSq = dx * dx + dz * dz;
    if (dSq < bestSq) bestSq = dSq;
  }
  return Math.sqrt(bestSq);
}

function stepOneTick(session: HeadlessNpcSession): void {
  if (session.finished) return;
  const tick = ++session.tick;
  const n = session.count;
  const mode = session.mode;
  const combatMode = mode !== 'free_roam';

  // In non-respawn elimination modes, gently contract the engagement ring so final survivors meet.
  if (combatMode && !session.respawn && session.radiusM > 18) {
    session.radiusM = Math.max(18, session.initialRadiusM - tick * 0.025);
  }

  // Phase 1: Respawns, tier assignment, and deterministic steering/planning in fixed npcId order.
  for (let i = 0; i < n; i++) {
    const def = NPC_ROSTER_LIST[session.typeIndex[i] as number] as NpcTypeDef;
    const rng = session.rngs[i] as Rng;

    if (session.alive[i] === 0) {
      if (session.respawn) {
        const rem = (session.respawnTimer[i] as number) - 1;
        session.respawnTimer[i] = rem;
        if (rem <= 0) {
          pickGoalInRadius(rng, session.radiusM * 0.85, TMP_GOAL);
          session.x[i] = TMP_GOAL.x;
          session.z[i] = TMP_GOAL.z;
          session.vx[i] = 0;
          session.vz[i] = 0;
          session.health[i] = session.maxHealth[i] as number;
          session.alive[i] = 1;
          session.activity[i] = NpcActivityCode.PATROL;
          pickGoalInRadius(rng, session.radiusM * 0.85, TMP_GOAL);
          session.goalX[i] = TMP_GOAL.x;
          session.goalZ[i] = TMP_GOAL.z;
        }
      }
      continue;
    }

    const cd = session.cooldown[i] as number;
    if (cd > 0) session.cooldown[i] = cd - 1;

    const px = session.x[i] as number;
    const pz = session.z[i] as number;
    const obsDist = nearestObserverDist(session, px, pz);
    const tierName = selectNpcSimTier(def.id, obsDist, false);
    const tc = tierToCode(tierName);
    session.tier[i] = tc;

    const shouldPlan =
      tc === NpcTierCode.FULL ||
      (tc === NpcTierCode.REDUCED && (tick + i) % NPC_REDUCED_STRIDE_TICKS === 0) ||
      (tc === NpcTierCode.ABSTRACT && (tick + i) % NPC_ABSTRACT_STRIDE_TICKS === 0);

    if (shouldPlan && def.walkSpeedMps > 0) {
      let gx = session.goalX[i] as number;
      let gz = session.goalZ[i] as number;
      const toGoal = hypot2(gx - px, gz - pz);
      if (toGoal < 2.0 || hypot2(px, pz) > session.radiusM) {
        pickGoalInRadius(rng, session.radiusM * 0.85, TMP_GOAL);
        gx = TMP_GOAL.x;
        gz = TMP_GOAL.z;
        session.goalX[i] = gx;
        session.goalZ[i] = gz;
      }
      const dx = gx - px;
      const dz = gz - pz;
      const len = hypot2(dx, dz);
      if (len > 1e-6) {
        const speed = combatMode && def.attackDamage > 0 ? def.runSpeedMps : def.walkSpeedMps;
        session.vx[i] = (dx / len) * speed;
        session.vz[i] = (dz / len) * speed;
        session.yaw[i] = wrapAngle(Math.atan2(dx, dz));
      }
    }

    // Continuous integration every tick so tier transitions never pop or teleport (`V-NPC-008`).
    session.x[i] = px + (session.vx[i] as number) * TICK_DT;
    session.z[i] = pz + (session.vz[i] as number) * TICK_DT;
  }

  if (!combatMode) return;

  // Phase 2: Deterministic combat engagement in ascending attacker npcId order.
  for (let i = 0; i < n; i++) {
    if (session.alive[i] === 0) continue;
    const attackerDef = NPC_ROSTER_LIST[session.typeIndex[i] as number] as NpcTypeDef;
    if (attackerDef.attackDamage <= 0 || (session.cooldown[i] as number) > 0) continue;

    const ax = session.x[i] as number;
    const az = session.z[i] as number;
    const maxR = attackerDef.attackRangeM;
    const maxRSq = maxR * maxR;

    let bestTarget = -1;
    let bestDistSq = maxRSq;

    // Scan bounded window of opponents (or all when n <= 128) in deterministic order.
    for (let j = 0; j < n; j++) {
      if (j === i || session.alive[j] === 0) continue;
      const targetDef = NPC_ROSTER_LIST[session.typeIndex[j] as number] as NpcTypeDef;
      if (!canNpcTakeDamage(targetDef.id, mode)) continue;
      const dx = (session.x[j] as number) - ax;
      const dz = (session.z[j] as number) - az;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        bestTarget = j;
      }
    }

    if (bestTarget < 0) {
      session.activity[i] = NpcActivityCode.PATROL;
      continue;
    }

    session.activity[i] = NpcActivityCode.ENGAGE;
    session.cooldown[i] = attackerDef.attackCooldownTicks;
    const rng = session.rngs[i] as Rng;
    const dist = Math.sqrt(bestDistSq);
    const hitProb = Math.max(0.25, 0.82 - (dist / maxR) * 0.45);
    if (rng.float() < hitProb) {
      const nextHp = (session.health[bestTarget] as number) - attackerDef.attackDamage;
      if (nextHp <= 0) {
        session.health[bestTarget] = 0;
        session.alive[bestTarget] = 0;
        session.vx[bestTarget] = 0;
        session.vz[bestTarget] = 0;
        session.activity[bestTarget] = NpcActivityCode.DEAD;
        session.respawnTimer[bestTarget] = session.respawnTicks;
        session.deaths[bestTarget] = (session.deaths[bestTarget] as number) + 1;
        const k = (session.kills[i] as number) + 1;
        session.kills[i] = k;
        if (session.scoreLimit > 0 && k >= session.scoreLimit) {
          session.finished = true;
          session.winnerId = i;
          return;
        }
      } else {
        session.health[bestTarget] = nextHp;
      }
    }
  }

  if (!session.respawn) {
    let aliveCombatants = 0;
    let lastAliveId = -1;
    for (let i = 0; i < n; i++) {
      if (session.alive[i] === 1) {
        const def = NPC_ROSTER_LIST[session.typeIndex[i] as number] as NpcTypeDef;
        if (canNpcTakeDamage(def.id, mode)) {
          aliveCombatants++;
          lastAliveId = i;
        }
      }
    }
    if (aliveCombatants <= 1) {
      session.finished = true;
      session.winnerId = lastAliveId;
    }
  }
}

/** Steps `session` forward by `ticks` (`1` by default) at fixed `60 Hz` (`DT = 1/60`). */
export function stepHeadlessNpcSession(session: HeadlessNpcSession, ticks = 1): void {
  for (let t = 0; t < ticks && !session.finished; t++) {
    stepOneTick(session);
  }
}

/**
 * Computes a deterministic `u32` state hash over `session.tick`, `winnerId`, and every NPC's
 * quantized kinematics, health, tier, activity, score, and individual `Rng` state (`V-NPC-007`).
 */
export function hashHeadlessNpcState(session: Readonly<HeadlessNpcSession>): number {
  let h = hash32(session.tick | 0);
  h = hash32((h ^ (session.winnerId + 2)) | 0);
  for (let i = 0; i < session.count; i++) {
    const qx = Math.round((session.x[i] as number) * 1024) | 0;
    const qy = Math.round((session.y[i] as number) * 1024) | 0;
    const qz = Math.round((session.z[i] as number) * 1024) | 0;
    const qyaw = Math.round((session.yaw[i] as number) * 10_000) | 0;
    const qhp = Math.round((session.health[i] as number) * 16) | 0;
    const flags =
      ((session.alive[i] as number) & 1) |
      (((session.tier[i] as number) & 3) << 1) |
      (((session.activity[i] as number) & 7) << 3) |
      (((session.kills[i] as number) & 0xff) << 8) |
      (((session.deaths[i] as number) & 0xff) << 16);
    const rngState = (session.rngs[i] as Rng).state | 0;

    h = hash32(((h + qx) ^ 0x9e3779b9) | 0);
    h = hash32(((h + qy) ^ qz) | 0);
    h = hash32(((h + qyaw) ^ qhp) | 0);
    h = hash32(((h + flags) ^ rngState) | 0);
  }
  return h >>> 0;
}

export interface HeadlessFfaResult {
  readonly winnerId: number;
  readonly winnerKills: number;
  readonly ticks: number;
  readonly finalHash: number;
}

/**
 * Runs a complete headless `128`-Bot free-for-all match to a winner in pure sim (`V-NPC-007`).
 */
export function runHeadlessFfa128(
  seed = 0x2026_0128,
  maxTicks = 18_000,
  scoreLimit = 20,
): HeadlessFfaResult {
  const session = createHeadlessNpcSession({
    seed,
    mode: 'ffa',
    spawns: [{ type: 'bot', count: 128 }],
    radiusM: 120,
    scoreLimit,
    respawn: true,
    respawnTicks: 120,
  });

  stepHeadlessNpcSession(session, maxTicks);

  // If maxTicks elapsed before scoreLimit, crown the highest-kill bot (tie-broken by lowest npcId).
  if (session.winnerId < 0) {
    let bestId = 0;
    let bestKills = -1;
    for (let i = 0; i < session.count; i++) {
      const k = session.kills[i] as number;
      if (k > bestKills) {
        bestKills = k;
        bestId = i;
      }
    }
    session.winnerId = bestId;
    session.finished = true;
  }

  return {
    winnerId: session.winnerId,
    winnerKills: session.kills[session.winnerId] as number,
    ticks: session.tick,
    finalHash: hashHeadlessNpcState(session),
  };
}
