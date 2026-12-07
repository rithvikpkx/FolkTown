/**
 * Shared weapon and remote-footstep audible-range constants (`V-AUD-007`, `V-AUD-012`, `V-AUD-013`).
 *
 * Single source of truth imported by both client spatial audio (`@folktown/saltline`) and server
 * fairness / relevance filtering (`@folktown/server`). Pure erasable TypeScript with zero host,
 * DOM, or Node-specific imports.
 */

/** Maximum audible distance for rifles, LMGs, DMRs, and sniper rifles in metres (`V-AUD-007`). */
export const RIFLE_AUDIBLE_RANGE_M = 600;

/** Maximum audible distance for pistols and submachine guns in metres (`V-AUD-007`). */
export const PISTOL_AUDIBLE_RANGE_M = 300;

/** Distance beyond which weapon shots crossfade into their distant layer in metres (`V-AUD-007`). */
export const WEAPON_DISTANT_CROSSFADE_M = 150;

/** Canonical 19-weapon roster identifiers (`V-WPN-001`, `V-AUD-007`). */
export const WEAPON_ROSTER_IDS = Object.freeze([
  'm4a1',
  'akm',
  'mp5',
  'p90',
  'm870',
  'm1014',
  'm249',
  'mk14',
  'm24',
  'm82',
  'rpg7',
  'm17',
  'g18',
  'r686',
  'hammer',
  'frag',
  'flash',
  'smoke',
  'c4',
] as const);

export type CanonicalWeaponId = (typeof WEAPON_ROSTER_IDS)[number];

/** Legacy Saltline weapon tuning slot/preset identifiers (`packages/sim/src/saltline/weapons.ts`). */
export const LEGACY_WEAPON_SLOT_IDS = Object.freeze([
  'primary',
  'sidearm',
  'rifle',
  'shotgun',
  'pistol',
] as const);

export type LegacyWeaponSlotId = (typeof LEGACY_WEAPON_SLOT_IDS)[number];

export type SharedWeaponAudioId = CanonicalWeaponId | LegacyWeaponSlotId;

/** Audible range in metres for every weapon in the roster and legacy tuning table (`V-AUD-007`). */
export const WEAPON_AUDIBLE_RANGE_M: Readonly<Record<SharedWeaponAudioId, number>> = Object.freeze({
  // Rifles, LMG, DMR, and sniper rifles (600 m)
  m4a1: RIFLE_AUDIBLE_RANGE_M,
  akm: RIFLE_AUDIBLE_RANGE_M,
  m249: RIFLE_AUDIBLE_RANGE_M,
  mk14: RIFLE_AUDIBLE_RANGE_M,
  m24: RIFLE_AUDIBLE_RANGE_M,
  m82: RIFLE_AUDIBLE_RANGE_M,
  // Submachine guns and pistols (300 m)
  mp5: PISTOL_AUDIBLE_RANGE_M,
  p90: PISTOL_AUDIBLE_RANGE_M,
  m17: PISTOL_AUDIBLE_RANGE_M,
  g18: PISTOL_AUDIBLE_RANGE_M,
  r686: PISTOL_AUDIBLE_RANGE_M,
  // Shotguns
  m870: 450,
  m1014: 450,
  // Launcher, ordnance, and melee
  rpg7: 800,
  frag: 700,
  c4: 800,
  flash: 500,
  smoke: 120,
  hammer: 25,
  // Legacy Saltline tuning keys
  primary: RIFLE_AUDIBLE_RANGE_M,
  rifle: RIFLE_AUDIBLE_RANGE_M,
  shotgun: 450,
  sidearm: PISTOL_AUDIBLE_RANGE_M,
  pistol: PISTOL_AUDIBLE_RANGE_M,
});

/**
 * Returns the authoritative audible range in metres for `weaponId` (`V-AUD-007`).
 * Throws `RangeError` when `weaponId` is unknown so unmapped ids never fail silently.
 */
export function weaponAudibleRangeM(weaponId: string): number {
  const norm = weaponId.trim().toLowerCase();
  const map = WEAPON_AUDIBLE_RANGE_M as Readonly<Record<string, number | undefined>>;
  const range = Object.hasOwn(map, norm) ? map[norm] : undefined;
  if (typeof range !== 'number') {
    throw new RangeError(`Unknown weapon id for audible range: ${weaponId}`);
  }
  return range;
}

/** Canonical 13 footstep surfaces required by `V-AUD-012`. */
export const FOOTSTEP_SURFACES = Object.freeze([
  'concrete',
  'brick_pavers',
  'asphalt',
  'grass',
  'dirt_mulch',
  'gravel',
  'wood',
  'metal_grating',
  'tile_linoleum',
  'carpet',
  'shallow_water',
  'snow',
  'leaves',
] as const);

export type FootstepSurface = (typeof FOOTSTEP_SURFACES)[number];

/** Movement gaits governing remote footstep audibility (`V-AUD-013`). */
export const FOOTSTEP_GAITS = Object.freeze(['stationary', 'crouch', 'walk', 'sprint'] as const);

export type FootstepGait = (typeof FOOTSTEP_GAITS)[number];

/** Base remote footstep audible range in metres per gait (`V-AUD-013`). */
export const FOOTSTEP_RANGE_BY_GAIT_M: Readonly<Record<FootstepGait, number>> = Object.freeze({
  stationary: 0,
  crouch: 5,
  walk: 15,
  sprint: 30,
});

/** Surfaces that reduce remote footstep audible range by 20% (`V-AUD-013`). */
export const FOOTSTEP_MUFFLED_SURFACES = Object.freeze(['snow', 'grass'] as const);

/** Multiplier applied to remote footstep audible range on snow and grass (`0.8` = `-20%`). */
export const FOOTSTEP_MUFFLED_SURFACE_SCALE = 0.8;

const footstepSurfaceSet: ReadonlySet<string> = new Set<string>(FOOTSTEP_SURFACES);

/** True when `surface` is one of the 13 canonical `V-AUD-012` footstep surfaces. */
export function isFootstepSurface(surface: string): surface is FootstepSurface {
  return footstepSurfaceSet.has(surface);
}

/** True when `surface` muffles remote footsteps by 20% (`'snow'` or `'grass'`, `V-AUD-013`). */
export function isMuffledFootstepSurface(surface: FootstepSurface | string): boolean {
  return surface === 'snow' || surface === 'grass';
}

/**
 * Returns the maximum audible distance in metres for a remote player's footsteps at `gait` on
 * `surface` (`V-AUD-013`).
 */
export function remoteFootstepAudibleRangeM(
  gait: FootstepGait,
  surface: FootstepSurface = 'concrete',
): number {
  const gaitMap = FOOTSTEP_RANGE_BY_GAIT_M as Readonly<Record<string, number | undefined>>;
  const base = Object.hasOwn(gaitMap, gait) ? gaitMap[gait] : undefined;
  if (typeof base !== 'number') {
    throw new RangeError(`Unknown footstep gait: ${String(gait)}`);
  }
  if (!isFootstepSurface(surface)) {
    throw new RangeError(`Unknown footstep surface: ${String(surface)}`);
  }
  if (base === 0) return 0;
  return isMuffledFootstepSurface(surface) ? base * FOOTSTEP_MUFFLED_SURFACE_SCALE : base;
}

/**
 * True when a remote player's footsteps at `distanceM` metres are audible (`V-AUD-013`).
 * Stationary players (`range === 0`) are never audible even at `0 m`.
 */
export function isRemoteFootstepAudible(
  distanceM: number,
  gait: FootstepGait,
  surface: FootstepSurface = 'concrete',
): boolean {
  const range = remoteFootstepAudibleRangeM(gait, surface);
  if (!(distanceM >= 0) || !Number.isFinite(distanceM)) return false;
  return range > 0 && distanceM <= range;
}
