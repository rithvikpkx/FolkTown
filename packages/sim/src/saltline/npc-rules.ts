/**
 * Shared NPC perception, damageability & mode-spawn matrix, stand-in name blocklist validator,
 * civilian & quest-giver safety invariants, and deterministic 24-hour Free Roam campus schedule
 * (`V-NPC-009`, `V-NPC-010`, `V-NPC-011`, `V-NPC-028`, `V-NPC-038`, `V-NPC-039`, `V-NPC-056`).
 *
 * Pure portable TypeScript rules module: zero DOM, Three.js, ws, node:*, wall-clock, or
 * unseeded randomness dependencies.
 */

import { Rng } from './rng.ts';
import type { Vec3 } from './types.ts';

// ---------------------------------------------------------------------------
// 1. Shared NPC Perception Model (`V-NPC-009`)
// ---------------------------------------------------------------------------

export type WeatherVisionState = 'clear' | 'cloudy' | 'light-rain' | 'heavy-rain' | 'snow' | 'fog';

export interface PerceptionEnvironment {
  readonly isNight?: boolean;
  readonly underLamp?: boolean;
  readonly targetUnderLamp?: boolean;
  readonly weather?: WeatherVisionState;
}

export interface NpcObserver {
  readonly eyePos: Vec3;
  readonly forward: Vec3;
  /** Total horizontal/conical field-of-view angle in radians (e.g. `2 * Math.PI / 3` for 120 deg). */
  readonly fovRad: number;
  /** Base clear-day sight distance in metres. */
  readonly sightRangeM: number;
}

export interface AabbVolume {
  readonly minX: number;
  readonly minY: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly maxZ: number;
}

export type OccluderKind = 'wall' | 'glass' | 'foliage';

export interface SightOccluder {
  readonly kind: OccluderKind;
  readonly box?: AabbVolume;
  /** Optional pre-evaluated intersection flag + ray thickness (m) when not using `box`. */
  readonly intersects?: boolean;
  readonly thicknessM?: number;
}

export interface SightEvaluation {
  readonly visible: boolean;
  readonly distanceM: number;
  readonly effectiveRangeM: number;
  readonly reason:
    | 'visible'
    | 'out-of-range'
    | 'outside-fov'
    | 'blocked-by-wall'
    | 'blocked-by-foliage';
}

export const NIGHT_UNLIT_SIGHT_SCALE = 0.6;
export const HEAVY_WEATHER_SIGHT_SCALE = 0.5;
export const MAX_TRANSPARENT_FOLIAGE_THICKNESS_M = 2.0;

/**
 * Computes effective sight range after applying night (`60%` away from lamps, `100%` under a lamp)
 * and heavy-weather (`50%` in heavy rain, snow, or fog) modifiers (`V-NPC-009`).
 */
export function computeEffectiveSightRangeM(
  baseSightRangeM: number,
  env: PerceptionEnvironment = {},
): number {
  if (!(baseSightRangeM > 0)) return 0;
  const lit = Boolean(env.underLamp ?? env.targetUnderLamp);
  const nightScale = env.isNight && !lit ? NIGHT_UNLIT_SIGHT_SCALE : 1.0;
  const weather = env.weather ?? 'clear';
  const weatherScale =
    weather === 'heavy-rain' || weather === 'snow' || weather === 'fog'
      ? HEAVY_WEATHER_SIGHT_SCALE
      : 1.0;
  return baseSightRangeM * nightScale * weatherScale;
}

function segmentAabbChordLengthM(p0: Vec3, p1: Vec3, box: AabbVolume): number {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const dz = p1.z - p0.z;
  const segLen = Math.hypot(dx, dy, dz);
  if (segLen <= 1e-9) return 0;

  let tMin = 0;
  let tMax = 1;

  const axes: ReadonlyArray<readonly [number, number, number, number]> = [
    [p0.x, dx, box.minX, box.maxX],
    [p0.y, dy, box.minY, box.maxY],
    [p0.z, dz, box.minZ, box.maxZ],
  ];

  for (const axis of axes) {
    const [origin, dir, lo, hi] = axis;
    if (Math.abs(dir) < 1e-12) {
      if (origin < lo || origin > hi) return 0;
    } else {
      const inv = 1 / dir;
      let t1 = (lo - origin) * inv;
      let t2 = (hi - origin) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return 0;
    }
  }

  return Math.max(0, tMax - tMin) * segLen;
}

/**
 * Shared eye-to-eye view-cone & line-of-sight check (`V-NPC-009`):
 * - Sees through `'glass'` windows and `'foliage'` cards `<= 2.0 m` thick.
 * - Blocked by `'wall'` colliders and `'foliage'` thicker than `2.0 m`.
 */
export function evaluateNpcSight(
  observer: NpcObserver,
  targetEyePos: Vec3,
  env: PerceptionEnvironment = {},
  occluders: readonly SightOccluder[] = [],
): SightEvaluation {
  const dx = targetEyePos.x - observer.eyePos.x;
  const dy = targetEyePos.y - observer.eyePos.y;
  const dz = targetEyePos.z - observer.eyePos.z;
  const distanceM = Math.hypot(dx, dy, dz);
  const effectiveRangeM = computeEffectiveSightRangeM(observer.sightRangeM, env);

  if (distanceM > effectiveRangeM) {
    return { visible: false, distanceM, effectiveRangeM, reason: 'out-of-range' };
  }

  if (distanceM > 1e-9) {
    const fLen = Math.hypot(observer.forward.x, observer.forward.y, observer.forward.z) || 1;
    const cosTheta =
      (dx * observer.forward.x + dy * observer.forward.y + dz * observer.forward.z) /
      (distanceM * fLen);
    const cosHalfFov = Math.cos(Math.max(0, observer.fovRad) * 0.5);
    if (cosTheta < cosHalfFov - 1e-9) {
      return { visible: false, distanceM, effectiveRangeM, reason: 'outside-fov' };
    }
  }

  let totalFoliageThicknessM = 0;

  for (const occ of occluders) {
    let chordM = 0;
    let hit = false;
    if (occ.box) {
      chordM = segmentAabbChordLengthM(observer.eyePos, targetEyePos, occ.box);
      hit = chordM > 1e-6;
    } else if (occ.intersects) {
      hit = true;
      chordM = occ.thicknessM ?? 0;
    }

    if (!hit) continue;

    if (occ.kind === 'glass') {
      // Windows and glass partitions are optically transparent to NPC sight (`V-NPC-009`).
      continue;
    }
    if (occ.kind === 'wall') {
      return { visible: false, distanceM, effectiveRangeM, reason: 'blocked-by-wall' };
    }
    if (occ.kind === 'foliage') {
      const thickness = occ.thicknessM !== undefined ? occ.thicknessM : chordM;
      totalFoliageThicknessM += thickness;
      if (
        thickness > MAX_TRANSPARENT_FOLIAGE_THICKNESS_M ||
        totalFoliageThicknessM > MAX_TRANSPARENT_FOLIAGE_THICKNESS_M
      ) {
        return { visible: false, distanceM, effectiveRangeM, reason: 'blocked-by-foliage' };
      }
    }
  }

  return { visible: true, distanceM, effectiveRangeM, reason: 'visible' };
}

/**
 * Canonical outdoor hearing radii in metres (`V-NPC-009`).
 */
export const WEAPON_HEARING_RADIUS_M = {
  rifle: 150,
  pistol: 90,
  suppressed: 25,
  explosion: 300,
  vehicle_crash: 80,
} as const;

export type NpcSoundKind = keyof typeof WEAPON_HEARING_RADIUS_M;

export const WALL_HEARING_FACTOR = 0.3;

export interface NpcSoundEvent {
  readonly kind: NpcSoundKind;
  readonly pos: Vec3;
  readonly customRadiusM?: number;
}

export function effectiveNpcHearingRadiusM(
  kind: NpcSoundKind,
  wallCountBetween = 0,
  customRadiusM?: number,
): number {
  const base = customRadiusM ?? WEAPON_HEARING_RADIUS_M[kind];
  const walls = Math.max(0, wallCountBetween);
  return base * WALL_HEARING_FACTOR ** walls;
}

/**
 * Returns `true` when an NPC at `npcPos` hears `soundEvent` after `0.30 ** wallCountBetween`
 * attenuation (`V-NPC-009`).
 */
export function canNpcHearSound(
  npcPos: Vec3,
  soundEvent: NpcSoundEvent,
  wallCountBetween = 0,
): boolean {
  const dx = soundEvent.pos.x - npcPos.x;
  const dy = soundEvent.pos.y - npcPos.y;
  const dz = soundEvent.pos.z - npcPos.z;
  const dist = Math.hypot(dx, dy, dz);
  const maxR = effectiveNpcHearingRadiusM(
    soundEvent.kind,
    wallCountBetween,
    soundEvent.customRadiusM,
  );
  return dist <= maxR;
}

// ---------------------------------------------------------------------------
// 2. Damageability Matrix, Civilian Free-Roam Exclusivity & Quest Givers
//    (`V-NPC-010`, `V-NPC-038`, `V-NPC-039`, `V-NPC-056`)
// ---------------------------------------------------------------------------

export const DAMAGEABLE_COMBAT_NPC_TYPES = [
  'bot',
  'ironvale',
  'target',
  'bodyguard',
  'lab-robot',
  'moonship',
  'drone',
] as const;

export const INVULNERABLE_NON_CIVILIAN_NPC_TYPES = [
  'campus-defence',
  'quest-giver',
  'wildlife',
] as const;

export const CIVILIAN_NPC_TYPES = [
  'student',
  'staff',
  'vendor',
  'crowd',
  'driver',
  'pilot',
] as const;

export const ALL_NPC_TYPES = [
  ...DAMAGEABLE_COMBAT_NPC_TYPES,
  ...INVULNERABLE_NON_CIVILIAN_NPC_TYPES,
  ...CIVILIAN_NPC_TYPES,
] as const;

export type NpcType = (typeof ALL_NPC_TYPES)[number];

export const COMBAT_GAME_MODES = [
  'ffa',
  'tdm',
  'search-and-destroy',
  'battle-royale',
  'last-stand',
  'sandbox',
] as const;

export const ALL_GAME_MODES = [...COMBAT_GAME_MODES, 'free-roam'] as const;

export type GameModeId = (typeof ALL_GAME_MODES)[number];

const DAMAGEABLE_SET: ReadonlySet<string> = new Set(DAMAGEABLE_COMBAT_NPC_TYPES);
const CIVILIAN_SET: ReadonlySet<string> = new Set(CIVILIAN_NPC_TYPES);
const COMBAT_MODE_SET: ReadonlySet<string> = new Set(COMBAT_GAME_MODES);

const MODE_ALLOWED_NPCS: Readonly<Record<GameModeId, ReadonlySet<NpcType>>> = {
  ffa: new Set<NpcType>(['bot', 'campus-defence', 'wildlife']),
  tdm: new Set<NpcType>(['bot', 'campus-defence', 'wildlife']),
  'search-and-destroy': new Set<NpcType>(['bot', 'campus-defence', 'wildlife']),
  'battle-royale': new Set<NpcType>(['bot', 'ironvale', 'drone', 'campus-defence', 'wildlife']),
  'last-stand': new Set<NpcType>([
    'bot',
    'ironvale',
    'bodyguard',
    'lab-robot',
    'drone',
    'campus-defence',
    'wildlife',
  ]),
  sandbox: new Set<NpcType>([
    'bot',
    'ironvale',
    'target',
    'bodyguard',
    'lab-robot',
    'moonship',
    'drone',
    'campus-defence',
    'quest-giver',
    'wildlife',
  ]),
  'free-roam': new Set<NpcType>([
    'student',
    'staff',
    'vendor',
    'crowd',
    'driver',
    'pilot',
    'moonship',
    'campus-defence',
    'quest-giver',
    'wildlife',
  ]),
};

/**
 * Strictly peaceful civilian behaviour states (`V-NPC-038`): zero gunfire, panic, or
 * flee-from-shooter states exist anywhere in the civilian state table.
 */
export const CIVILIAN_BEHAVIOUR_STATES = [
  'idle',
  'walk',
  'study',
  'eat',
  'chat',
  'wait-crosswalk',
  'sit',
  'phone',
  'carry-tray',
  'ride-bike',
  'drive',
  'fly-circuit',
] as const;

export type CivilianBehaviourState = (typeof CIVILIAN_BEHAVIOUR_STATES)[number];

export function isCivilianNpcType(npcType: NpcType): boolean {
  return CIVILIAN_SET.has(npcType);
}

export function isCombatMode(modeId: GameModeId): boolean {
  return COMBAT_MODE_SET.has(modeId);
}

/**
 * Returns `true` if `npcType` is allowed to spawn in `modeId` (`V-NPC-010`, `V-NPC-038`).
 * Civilians spawn ONLY in `'free-roam'`.
 */
export function isNpcAllowedInMode(npcType: NpcType, modeId: GameModeId): boolean {
  return MODE_ALLOWED_NPCS[modeId]?.has(npcType) ?? false;
}

export function isCivilianTrafficAllowedInMode(modeId: GameModeId): boolean {
  return modeId === 'free-roam';
}

export function canNpcTakeDamageInMode(npcType: NpcType, modeId: GameModeId): boolean {
  if (modeId === 'free-roam') return false;
  if (!COMBAT_MODE_SET.has(modeId)) return false;
  return DAMAGEABLE_SET.has(npcType);
}

export type DamageSourceKind =
  | 'rifle'
  | 'pistol'
  | 'shotgun'
  | 'smg'
  | 'sniper'
  | 'lmg'
  | 'melee'
  | 'explosion'
  | 'fall'
  | 'fire'
  | 'vehicle'
  | 'player_push';

export interface DamageSource {
  readonly kind: DamageSourceKind;
  readonly amount: number;
  readonly attackerId?: string;
  readonly impulseDir?: Vec3;
  /** Vehicle or impact speed in km/h (e.g. `60` km/h). */
  readonly speedKmh?: number;
}

export interface NpcEntityState {
  readonly id: string;
  readonly type: NpcType;
  readonly health: number;
  readonly maxHealth: number;
  readonly pos: Vec3;
  readonly anchorPos?: Vec3;
}

export interface NpcDamageResolution {
  readonly allowedInMode: boolean;
  readonly damageDealt: number;
  readonly newHealth: number;
  readonly killed: boolean;
  readonly ragdoll: boolean;
  readonly knockback: Vec3;
  readonly newPos: Vec3;
  readonly displacedM: number;
  readonly hitMarker: 'hit' | 'kill' | null;
  readonly bloodDecal: boolean;
  readonly killFeedEvent: {
    readonly attackerId: string;
    readonly victimId: string;
    readonly weapon: DamageSourceKind;
  } | null;
  readonly crosshairState: 'hostile' | 'neutral' | 'no-target';
  readonly canFireAtTarget: boolean;
  readonly vehicleStoppedOnContact: boolean;
}

/**
 * Resolves weapon fire, explosions, falls, fire, player pushes, and vehicle contacts against an
 * NPC according to `V-NPC-010`, `V-NPC-038`, `V-NPC-039`, and `V-NPC-056`.
 */
export function resolveNpcInteractionAndDamage(
  npc: NpcEntityState,
  source: DamageSource,
  modeId: GameModeId,
  dtSeconds = 1.0,
): NpcDamageResolution {
  const allowedInMode = isNpcAllowedInMode(npc.type, modeId);
  const zeroVec: Vec3 = { x: 0, y: 0, z: 0 };

  // Quest givers (`V-NPC-056`): never harmed, never knocked back, never ragdolled, vehicles stop
  // on contact, crosshair shows `no-target`, and any external offset snaps back within <= 1 s.
  if (npc.type === 'quest-giver') {
    const anchor = npc.anchorPos ?? npc.pos;
    const returnBlend = Math.min(1, Math.max(0, dtSeconds) / 0.5);
    const nextPos: Vec3 =
      dtSeconds >= 1.0
        ? { x: anchor.x, y: anchor.y, z: anchor.z }
        : {
            x: npc.pos.x + (anchor.x - npc.pos.x) * returnBlend,
            y: npc.pos.y + (anchor.y - npc.pos.y) * returnBlend,
            z: npc.pos.z + (anchor.z - npc.pos.z) * returnBlend,
          };
    const remDist = Math.hypot(nextPos.x - anchor.x, nextPos.y - anchor.y, nextPos.z - anchor.z);
    return {
      allowedInMode,
      damageDealt: 0,
      newHealth: npc.health,
      killed: false,
      ragdoll: false,
      knockback: zeroVec,
      newPos: nextPos,
      displacedM: remDist,
      hitMarker: null,
      bloodDecal: false,
      killFeedEvent: null,
      crosshairState: 'no-target',
      canFireAtTarget: false,
      vehicleStoppedOnContact: source.kind === 'vehicle',
    };
  }

  // Civilians (`V-NPC-039`): exist only in Free Roam, take zero damage, never produce hit markers,
  // blood decals, or kill-feed events, and are gently pushed aside by vehicles/players.
  if (isCivilianNpcType(npc.type)) {
    let newPos: Vec3 = { x: npc.pos.x, y: npc.pos.y, z: npc.pos.z };
    let displacedM = 0;
    if (source.kind === 'vehicle' || source.kind === 'player_push') {
      const dir = source.impulseDir ?? { x: 1, y: 0, z: 0 };
      const horizLen = Math.hypot(dir.x, dir.z) || 1;
      const pushDist =
        source.kind === 'vehicle'
          ? Math.min(2.4, Math.max(0.8, ((source.speedKmh ?? 30) / 60) * 1.6))
          : 0.55;
      newPos = {
        x: npc.pos.x + (dir.x / horizLen) * pushDist,
        y: npc.pos.y,
        z: npc.pos.z + (dir.z / horizLen) * pushDist,
      };
      displacedM = pushDist;
    }
    return {
      allowedInMode,
      damageDealt: 0,
      newHealth: npc.health,
      killed: false,
      ragdoll: false,
      knockback: zeroVec,
      newPos,
      displacedM,
      hitMarker: null,
      bloodDecal: false,
      killFeedEvent: null,
      crosshairState: 'no-target',
      canFireAtTarget: false,
      vehicleStoppedOnContact: false,
    };
  }

  // Free Roam (`V-NPC-010`) or invulnerable non-civilians (`campus-defence`, `wildlife`)
  if (!canNpcTakeDamageInMode(npc.type, modeId)) {
    return {
      allowedInMode,
      damageDealt: 0,
      newHealth: npc.health,
      killed: false,
      ragdoll: false,
      knockback: zeroVec,
      newPos: { x: npc.pos.x, y: npc.pos.y, z: npc.pos.z },
      displacedM: 0,
      hitMarker: null,
      bloodDecal: false,
      killFeedEvent: null,
      crosshairState: 'neutral',
      canFireAtTarget: modeId !== 'free-roam',
      vehicleStoppedOnContact: false,
    };
  }

  // Damageable combat / robot NPC in a combat mode
  const rawDamage = Math.max(0, source.amount);
  const damageDealt = Math.min(npc.health, rawDamage);
  const newHealth = npc.health - damageDealt;
  const killed = npc.health > 0 && newHealth <= 0;
  const isHumanoidHostile =
    npc.type === 'bot' ||
    npc.type === 'ironvale' ||
    npc.type === 'target' ||
    npc.type === 'bodyguard';

  const dir = source.impulseDir ?? zeroVec;
  const dLen = Math.hypot(dir.x, dir.y, dir.z);
  const kbMag =
    source.kind === 'explosion' || source.kind === 'vehicle' ? 3.5 : damageDealt > 0 ? 0.35 : 0;
  const knockback: Vec3 =
    dLen > 1e-6 && kbMag > 0
      ? { x: (dir.x / dLen) * kbMag, y: (dir.y / dLen) * kbMag, z: (dir.z / dLen) * kbMag }
      : zeroVec;

  return {
    allowedInMode,
    damageDealt,
    newHealth,
    killed,
    ragdoll: killed && isHumanoidHostile,
    knockback,
    newPos: {
      x: npc.pos.x + knockback.x * 0.1,
      y: npc.pos.y,
      z: npc.pos.z + knockback.z * 0.1,
    },
    displacedM: Math.hypot(knockback.x * 0.1, knockback.z * 0.1),
    hitMarker: damageDealt > 0 ? (killed ? 'kill' : 'hit') : null,
    bloodDecal: false,
    killFeedEvent: killed
      ? {
          attackerId: source.attackerId ?? 'player',
          victimId: npc.id,
          weapon: source.kind,
        }
      : null,
    crosshairState: 'hostile',
    canFireAtTarget: true,
    vehicleStoppedOnContact: false,
  };
}

/**
 * Simulates `durationMinutes` of mode NPC & traffic spawning (`1` spawn wave check every `10 s`)
 * to verify `V-NPC-038` combat-mode civilian exclusion.
 */
export function simulateModeNpcSpawns(
  modeId: GameModeId,
  durationMinutes = 10,
  seed = 0x51a7114e,
): {
  readonly spawnedNpcs: readonly NpcType[];
  readonly civilianCount: number;
  readonly civilianTrafficCount: number;
} {
  const rng = new Rng(seed);
  const allowedPool = ALL_NPC_TYPES.filter((t) => isNpcAllowedInMode(t, modeId));
  const steps = Math.max(1, Math.round(durationMinutes * 6));
  const spawnedNpcs: NpcType[] = [];
  let civilianCount = 0;
  let civilianTrafficCount = 0;

  for (let step = 0; step < steps; step++) {
    if (allowedPool.length > 0) {
      const picked = allowedPool[rng.int(allowedPool.length)];
      if (picked !== undefined) {
        spawnedNpcs.push(picked);
        if (isCivilianNpcType(picked)) civilianCount++;
      }
    }
    if (isCivilianTrafficAllowedInMode(modeId)) {
      civilianTrafficCount += 1 + rng.int(3);
    }
  }

  return { spawnedNpcs, civilianCount, civilianTrafficCount };
}

// ---------------------------------------------------------------------------
// 3. Stand-in Names & Dialogue Blocklist Validator (`V-NPC-011`)
// ---------------------------------------------------------------------------

export const FICTIONAL_PMC_NAME = 'Ironvale Security';

const CALLSIGN_STEMS = [
  'Carry',
  'Airhart',
  'Tarkton',
  'Wily',
  'Hill',
  'Shrieve',
  'Windham',
  'McCutch',
  'Owens',
  'Gryphon',
  'Laurel',
  'Hawk',
  'Harris',
  'Merriweather',
  'Shelley',
  'Dewey',
] as const;

/**
 * 128 fictional stand-in Bot callsigns derived from Folk University fictional hall stems (`V-NPC-011`).
 */
export const BOT_CALLSIGNS: readonly string[] = CALLSIGN_STEMS.flatMap((stem) =>
  ['01', '02', '03', '04', '05', '06', '07', '08'].map((num) => `${stem}-${num}`),
);

export const QUEST_GIVER_TITLES = [
  'the President',
  'the Dean',
  'the Coach',
  'the Flight Instructor',
  'the Lab Director',
  'the Archivist',
  'the Band Director',
  'the Quartermaster',
  'the Head Chef',
  'the Chief Engineer',
  'the Observatory Curator',
  'the Athletic Trainer',
] as const;

export const IRONVALE_OPERATOR_LABELS = [
  'Ironvale Security Vanguard',
  'Ironvale Security Marksman',
  'Ironvale Security Breacher',
  'Ironvale Security Specialist',
  'Ironvale Executive',
  'Ironvale Bodyguard',
] as const;

export const VENDOR_LABELS = [
  'Union Espresso Barista',
  'Carry Quad Snack Counter',
  'Folktown Bookshop Clerk',
  'Memorial Mall Cart Vendor',
] as const;

export const NPC_DIALOGUE_LINES = [
  'Meet me on the steps outside Holm Hall before the next bell chime.',
  'Deliver this telemetry crate to Aldrin Hall ahead of the Moonship courier.',
  'Ironvale Security patrols have locked down the south loading bay.',
  'Clear skies over the Folktown airfield — take the trainer up for one circuit.',
  'Grab a warm meal at Carry Quad South or Tarkton Hall before heading out.',
  'Campus Defence units are holding the perimeter around Folk Memorial Union.',
] as const;

export interface NamesJsonLike {
  readonly entries: ReadonlyArray<{
    readonly real: string;
    readonly folk?: string;
  }>;
}

const HARD_FORBIDDEN_PHRASES = [
  'Purdue',
  'Boilermaker',
  'Boilermakers',
  'Hoosier',
  'Hoosiers',
  'Indiana University',
  'Crimson State',
  'Hail Purdue',
  'West Lafayette',
] as const;

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractBlockedRealTerms(namesData: NamesJsonLike): string[] {
  const terms = new Set<string>(HARD_FORBIDDEN_PHRASES);
  for (const entry of namesData.entries) {
    const realRaw = entry.real.trim();
    const folkRaw = entry.folk?.trim() ?? '';
    const folkLower = folkRaw.toLowerCase();
    // Entries where `real === folk` (e.g. generic "Memorial Mall", "Bell Tower", "State Street")
    // are approved campus geography kept in `data/names.json`; all replaced `real` names are blocked.
    if (realRaw.length === 0 || realRaw.toLowerCase() === folkLower) {
      continue;
    }
    terms.add(realRaw);
    const strippedParen = realRaw
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (strippedParen.length >= 4 && strippedParen.toLowerCase() !== folkLower) {
      terms.add(strippedParen);

      // Also catch shortened directional complexes like "Cary Quadrangle" and "Hovde Hall"
      const withoutDir = strippedParen
        .replace(
          /\s+(?:Northeast|Northwest|Southeast|Southwest|North|South|East|West|Central|of\s+Administration)$/i,
          '',
        )
        .trim();
      if (withoutDir.length >= 6 && withoutDir.toLowerCase() !== folkLower) {
        terms.add(withoutDir);
      }
    }

    const donorHallMatch = /^([A-Z][A-Za-z'-]+)\s*\(([^)]+)\)\s*(?:Residence\s+)?Hall\b/.exec(
      realRaw,
    );
    if (donorHallMatch) {
      const surname = donorHallMatch[1] ?? '';
      const given = (donorHallMatch[2] ?? '').trim();
      if (surname.length >= 3 && !folkLower.includes(surname.toLowerCase())) {
        terms.add(`${surname} Hall`);
        if (given.length >= 2) {
          terms.add(`${given} ${surname}`);
        }
      }
    }
  }
  return Array.from(terms);
}

/**
 * Scans NPC names, titles, factions, and dialogue lines case-insensitively against all replaced
 * `real` entries in `data/names.json` plus explicit university/rival/song blocklist phrases (`V-NPC-011`).
 */
export function validateNpcTextAgainstBlocklist(
  strings: readonly string[],
  namesData: NamesJsonLike,
): { readonly ok: boolean; readonly violations: readonly string[] } {
  const blockedTerms = extractBlockedRealTerms(namesData);
  const patterns = blockedTerms.map((term) => ({
    term,
    regex: new RegExp(`(?<![a-z0-9])${escapeRegExp(term)}(?![a-z0-9])`, 'i'),
  }));

  const violations: string[] = [];
  for (const text of strings) {
    for (const { term, regex } of patterns) {
      if (regex.test(text)) {
        violations.push(`"${text}" matched forbidden term "${term}"`);
        break;
      }
    }
  }

  return {
    ok: violations.length === 0,
    violations,
  };
}

// ---------------------------------------------------------------------------
// 4. Deterministic 24-Hour Free Roam Campus Schedule (`V-NPC-028`)
// ---------------------------------------------------------------------------

export const SCHEDULE_POPULATION = {
  students: 4_000,
  staff: 300,
  maxDrawnAroundPlayer: 250,
} as const;

export interface DailyPopulationSchedule {
  readonly seed: number;
  readonly studentCount: number;
  readonly staffCount: number;
  readonly totalSimulated: number;
  /** Per-agent phase jitter in minutes (`[-8..+8]`), origin X/Z, and destination X/Z. */
  readonly jitterMin: Float32Array;
  readonly nightOwlRank: Uint16Array;
  readonly eveningRank: Uint16Array;
  readonly homeX: Float32Array;
  readonly homeZ: Float32Array;
  readonly destX: Float32Array;
  readonly destZ: Float32Array;
}

export interface PopulationSample {
  readonly minuteOfDay: number;
  readonly outdoorVisibleCount: number;
  readonly drawnCount: number;
  readonly abstractCount: number;
  readonly totalSimulated: number;
}

/**
 * Target outdoor fraction of total population (`4,300`) as a smooth function of weekday
 * `minuteOfDay` in `[0, 1440)`:
 * - Peaks at `0.50` (`~2,150` outdoor walkers) during class-change passing windows (`08:20–16:30`,
 *   specifically `:20` past the hour such as `11:20`, `12:20`, `13:20`).
 * - Evening (`19:00–22:00`): `0.175` of total = **`35%` of peak** (`~752` outdoor).
 * - Overnight (`02:00–06:00`): `0.025` of total = **`5%` of peak** (`~108` outdoor).
 */
function targetOutdoorFractionAtMinute(minuteOfDay: number): number {
  const m = ((minuteOfDay % 1_440) + 1_440) % 1_440;
  const peakFrac = 0.5;

  // Overnight 02:00 (120) .. 06:00 (360): 5% of peak (= 0.025)
  if (m >= 120 && m <= 360) {
    return peakFrac * 0.05;
  }
  // Late night transition 00:00 (0) .. 02:00 (120): 16% -> 5% of peak
  if (m < 120) {
    const u = m / 120;
    return peakFrac * (0.16 + (0.05 - 0.16) * u);
  }
  // Morning wakeup 06:00 (360) .. 08:00 (480): 5% -> 52% of peak
  if (m > 360 && m < 480) {
    const u = (m - 360) / 120;
    return peakFrac * (0.05 + (0.52 - 0.05) * u);
  }
  // Daytime academic window 08:00 (480) .. 16:50 (1010): baseline 55% of peak + passing surges to 100% of peak at :20
  if (m >= 480 && m <= 1_010) {
    const minuteInHour = m % 60;
    const distFromPassing = Math.abs(minuteInHour - 20);
    // Passing bell window centered at HH:20 (08:20, 09:20, ..., 16:20)
    const passingPulse =
      distFromPassing <= 14 ? Math.cos((distFromPassing / 14) * (Math.PI * 0.5)) : 0;
    // Midday quad/lunch lift between 11:10 and 14:30 ensures global peak lands squarely in 08:20..16:30
    const middayBonus = m >= 670 && m <= 870 ? 0.08 : 0;
    const relToPeak = Math.min(1.0, 0.54 + 0.38 * passingPulse + middayBonus);
    return peakFrac * relToPeak;
  }
  // Late afternoon / dinner 16:50 (1010) .. 19:00 (1140): 58% -> 35% of peak
  if (m > 1_010 && m < 1_140) {
    const u = (m - 1_010) / 130;
    return peakFrac * (0.58 + (0.35 - 0.58) * u);
  }
  // Evening 19:00 (1140) .. 22:00 (1320): steady ~35% of peak (with tiny natural +-1.5% ripple)
  if (m >= 1_140 && m <= 1_320) {
    const ripple = 0.012 * Math.sin(((m - 1_140) / 180) * Math.PI);
    return peakFrac * (0.345 + ripple);
  }
  // 22:00 (1320) .. 24:00 (1440): 35% -> 16% of peak
  const u = (m - 1_320) / 120;
  return peakFrac * (0.35 + (0.16 - 0.35) * u);
}

/**
 * Generates deterministic 24-hour weekday plans for `4,000` students and `300` staff (`V-NPC-028`).
 */
export function createDailyPopulationSchedule(seed = 0xf01c2028): DailyPopulationSchedule {
  const rng = new Rng(seed);
  const totalSimulated = SCHEDULE_POPULATION.students + SCHEDULE_POPULATION.staff;

  const jitterMin = new Float32Array(totalSimulated);
  const nightOwlRank = new Uint16Array(totalSimulated);
  const eveningRank = new Uint16Array(totalSimulated);
  const homeX = new Float32Array(totalSimulated);
  const homeZ = new Float32Array(totalSimulated);
  const destX = new Float32Array(totalSimulated);
  const destZ = new Float32Array(totalSimulated);

  // Create deterministic permutation of `[0..totalSimulated-1]` so each agent has a distinct
  // deterministic outdoor-activity propensity slot across the day.
  const order = new Uint16Array(totalSimulated);
  for (let i = 0; i < totalSimulated; i++) order[i] = i;
  for (let i = totalSimulated - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    const tmp = order[i] ?? 0;
    order[i] = order[j] ?? 0;
    order[j] = tmp;
  }

  const orderEvening = new Uint16Array(totalSimulated);
  for (let i = 0; i < totalSimulated; i++) orderEvening[i] = i;
  for (let i = totalSimulated - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    const tmp = orderEvening[i] ?? 0;
    orderEvening[i] = orderEvening[j] ?? 0;
    orderEvening[j] = tmp;
  }

  for (let i = 0; i < totalSimulated; i++) {
    jitterMin[i] = rng.range(-3.5, 3.5);
    nightOwlRank[i] = order[i] ?? i;
    eveningRank[i] = orderEvening[i] ?? i;
    // Residence halls / west campus parking (-950..-150, -650..+450) -> academic core (-150..+280, -350..+320)
    homeX[i] = rng.range(-950, -150);
    homeZ[i] = rng.range(-650, 450);
    destX[i] = rng.range(-150, 280);
    destZ[i] = rng.range(-350, 320);
  }

  return {
    seed,
    studentCount: SCHEDULE_POPULATION.students,
    staffCount: SCHEDULE_POPULATION.staff,
    totalSimulated,
    jitterMin,
    nightOwlRank,
    eveningRank,
    homeX,
    homeZ,
    destX,
    destZ,
  };
}

/**
 * Evaluates outdoor-and-visible headcount and drawn vs abstract entity counts at `minuteOfDay`
 * (`0..1440`) around `playerPos` (`V-NPC-028`).
 */
export function samplePopulationAtMinuteOfDay(
  schedule: DailyPopulationSchedule,
  minuteOfDay: number,
  playerPos: Vec3 = { x: 0, y: 0, z: 0 },
): PopulationSample {
  const total = schedule.totalSimulated;
  const rankTable = minuteOfDay >= 1_080 ? schedule.eveningRank : schedule.nightOwlRank;
  const nearRadiusSq = 180 * 180;

  let outdoorVisibleCount = 0;
  let nearbyOutdoorCount = 0;
  const travelAlpha = 0.5 + 0.5 * Math.sin((minuteOfDay / 60) * Math.PI);

  for (let i = 0; i < total; i++) {
    const agentMin = minuteOfDay + (schedule.jitterMin[i] ?? 0);
    const frac = targetOutdoorFractionAtMinute(agentMin);
    const thresholdRank = frac * total;
    const rank = rankTable[i] ?? 0;

    if (rank < thresholdRank) {
      outdoorVisibleCount++;
      const hx = schedule.homeX[i] ?? 0;
      const hz = schedule.homeZ[i] ?? 0;
      const ax = hx + ((schedule.destX[i] ?? 0) - hx) * travelAlpha;
      const az = hz + ((schedule.destZ[i] ?? 0) - hz) * travelAlpha;
      const dx = ax - playerPos.x;
      const dz = az - playerPos.z;
      if (dx * dx + dz * dz <= nearRadiusSq) {
        nearbyOutdoorCount++;
      }
    }
  }

  const candidateToDraw = Math.max(
    nearbyOutdoorCount,
    Math.min(outdoorVisibleCount, SCHEDULE_POPULATION.maxDrawnAroundPlayer),
  );
  const drawnCount = Math.min(
    SCHEDULE_POPULATION.maxDrawnAroundPlayer,
    outdoorVisibleCount,
    candidateToDraw,
  );
  const abstractCount = total - drawnCount;

  return {
    minuteOfDay,
    outdoorVisibleCount,
    drawnCount,
    abstractCount,
    totalSimulated: total,
  };
}
