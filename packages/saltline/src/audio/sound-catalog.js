/**
 * Multi-layer weapon shot catalog, distance crossfade curves, combat feedback cues, and 13-surface
 * footstep catalog + strict ground-material mapper (`V-AUD-007`, `V-AUD-010`, `V-AUD-012`,
 * `V-AUD-013`).
 *
 * Audible range constants come exclusively from `@folktown/shared/net` so client audio and server
 * fairness/relevance checks never diverge.
 */

import {
  FOOTSTEP_GAITS,
  FOOTSTEP_MUFFLED_SURFACE_SCALE,
  FOOTSTEP_MUFFLED_SURFACES,
  FOOTSTEP_RANGE_BY_GAIT_M,
  FOOTSTEP_SURFACES,
  isFootstepSurface,
  isMuffledFootstepSurface,
  isRemoteFootstepAudible,
  LEGACY_WEAPON_SLOT_IDS,
  PISTOL_AUDIBLE_RANGE_M,
  RIFLE_AUDIBLE_RANGE_M,
  remoteFootstepAudibleRangeM,
  WEAPON_AUDIBLE_RANGE_M,
  WEAPON_DISTANT_CROSSFADE_M,
  WEAPON_ROSTER_IDS,
  weaponAudibleRangeM,
} from '@folktown/shared/net';

export {
  FOOTSTEP_GAITS,
  FOOTSTEP_MUFFLED_SURFACE_SCALE,
  FOOTSTEP_MUFFLED_SURFACES,
  FOOTSTEP_RANGE_BY_GAIT_M,
  FOOTSTEP_SURFACES,
  isFootstepSurface,
  isMuffledFootstepSurface,
  isRemoteFootstepAudible,
  LEGACY_WEAPON_SLOT_IDS,
  PISTOL_AUDIBLE_RANGE_M,
  RIFLE_AUDIBLE_RANGE_M,
  remoteFootstepAudibleRangeM,
  WEAPON_AUDIBLE_RANGE_M,
  WEAPON_DISTANT_CROSSFADE_M,
  WEAPON_ROSTER_IDS,
  weaponAudibleRangeM,
};

/** Required layer keys for every weapon in `WEAPON_SOUND_CATALOG` (`V-AUD-007`). */
export const WEAPON_SOUND_LAYERS = Object.freeze([
  'close',
  'mid',
  'distant',
  'indoorTail',
  'outdoorTail',
]);

/**
 * Builds 4 distinct variation asset paths for a given prefix.
 * @param {string} baseDir
 * @param {string} layerName
 * @returns {readonly string[]}
 */
function fourVariations(baseDir, layerName) {
  return Object.freeze([
    `${baseDir}/${layerName}_01.ogg`,
    `${baseDir}/${layerName}_02.ogg`,
    `${baseDir}/${layerName}_03.ogg`,
    `${baseDir}/${layerName}_04.ogg`,
  ]);
}

/**
 * Builds one frozen weapon sound catalog entry sourcing `audibleRangeM` and
 * `distantCrossfadeStartM` directly from `@folktown/shared/net`.
 * @param {string} id
 * @param {string} category
 * @param {string} [voiceKey]
 */
function createWeaponSoundEntry(id, category, voiceKey = id) {
  const baseDir = `/audio/weapons/${voiceKey}`;
  const layers = Object.freeze({
    close: fourVariations(baseDir, 'close'),
    mid: fourVariations(baseDir, 'mid'),
    distant: fourVariations(baseDir, 'distant'),
    indoorTail: fourVariations(baseDir, 'indoor_tail'),
    outdoorTail: fourVariations(baseDir, 'outdoor_tail'),
  });
  return Object.freeze({
    id,
    category,
    bus: 'effects',
    audibleRangeM: weaponAudibleRangeM(id),
    distantCrossfadeStartM: WEAPON_DISTANT_CROSSFADE_M,
    layers,
  });
}

/**
 * Multi-layer shot catalog covering all 19 canonical weapons plus legacy Saltline tuning slots
 * (`V-AUD-007`). Every layer has >= 4 distinct recorded sample variations.
 */
export const WEAPON_SOUND_CATALOG = Object.freeze({
  m4a1: createWeaponSoundEntry('m4a1', 'rifle'),
  akm: createWeaponSoundEntry('akm', 'rifle'),
  mp5: createWeaponSoundEntry('mp5', 'smg'),
  p90: createWeaponSoundEntry('p90', 'smg'),
  m870: createWeaponSoundEntry('m870', 'shotgun'),
  m1014: createWeaponSoundEntry('m1014', 'shotgun'),
  m249: createWeaponSoundEntry('m249', 'lmg'),
  mk14: createWeaponSoundEntry('mk14', 'dmr'),
  m24: createWeaponSoundEntry('m24', 'sniper'),
  m82: createWeaponSoundEntry('m82', 'sniper'),
  rpg7: createWeaponSoundEntry('rpg7', 'launcher'),
  m17: createWeaponSoundEntry('m17', 'pistol'),
  g18: createWeaponSoundEntry('g18', 'pistol'),
  r686: createWeaponSoundEntry('r686', 'pistol'),
  hammer: createWeaponSoundEntry('hammer', 'melee'),
  frag: createWeaponSoundEntry('frag', 'ordnance'),
  flash: createWeaponSoundEntry('flash', 'ordnance'),
  smoke: createWeaponSoundEntry('smoke', 'ordnance'),
  c4: createWeaponSoundEntry('c4', 'ordnance'),
  // Legacy Saltline weapon tuning slot/preset identifiers
  primary: createWeaponSoundEntry('primary', 'rifle', 'legacy_primary_rifle'),
  sidearm: createWeaponSoundEntry('sidearm', 'pistol', 'legacy_sidearm_pistol'),
  rifle: createWeaponSoundEntry('rifle', 'rifle', 'legacy_rifle'),
  shotgun: createWeaponSoundEntry('shotgun', 'shotgun', 'legacy_shotgun'),
  pistol: createWeaponSoundEntry('pistol', 'pistol', 'legacy_pistol'),
});

function smoothstep01(t) {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/**
 * Computes per-layer linear gains for `weaponId` at `distanceM` metres (`V-AUD-007`):
 * - Returns all-zero gains (`audible: false`) beyond `audibleRangeM`.
 * - Within `0..150 m` (`WEAPON_DISTANT_CROSSFADE_M`), blends from `close` to `mid` with `distant = 0`.
 * - Beyond `150 m` up to `audibleRangeM`, crossfades smoothly from `close`/`mid` into `distant`.
 * - Routes reverberant tail to `indoorTail` when `indoor === true`, else `outdoorTail`.
 *
 * @param {string} weaponId
 * @param {number} distanceM
 * @param {{ indoor?: boolean }} [options]
 */
export function computeWeaponLayerGains(weaponId, distanceM, options = {}) {
  if (typeof weaponId !== 'string') {
    throw new RangeError(`Unknown weapon id: ${String(weaponId)}`);
  }
  const norm = weaponId.trim().toLowerCase();
  const entry = Object.hasOwn(WEAPON_SOUND_CATALOG, norm) ? WEAPON_SOUND_CATALOG[norm] : undefined;
  if (!entry) {
    throw new RangeError(`Unknown weapon id in WEAPON_SOUND_CATALOG: ${weaponId}`);
  }
  const indoor = Boolean(options?.indoor);
  const maxRange = entry.audibleRangeM;
  const crossfadeStart = entry.distantCrossfadeStartM;

  if (!(distanceM >= 0) || !Number.isFinite(distanceM) || distanceM > maxRange || maxRange <= 0) {
    return {
      audible: false,
      close: 0,
      mid: 0,
      distant: 0,
      indoorTail: 0,
      outdoorTail: 0,
    };
  }

  let close = 0;
  let mid = 0;
  let distant = 0;
  let tailGain = 0;

  if (maxRange <= crossfadeStart) {
    // Short-range melee or smoke canister whose total audible range is <= 150 m.
    const u = distanceM / maxRange;
    const atten = Math.max(0.05, 1 - 0.85 * u);
    close = (1 - 0.55 * u) * atten;
    mid = 0.55 * u * atten;
    distant = 0;
    tailGain = 0.4 * atten;
  } else if (distanceM <= crossfadeStart) {
    // Near-to-mid zone (0 .. 150 m): close crack transitions toward mid punch; distant stays 0.
    const u = distanceM / crossfadeStart;
    close = 1 - 0.85 * u;
    mid = 0.25 + 0.55 * Math.sin(u * Math.PI * 0.5);
    distant = 0;
    tailGain = 0.65 * (1 - 0.18 * u);
  } else {
    // Far zone (> 150 m .. audibleRangeM): crossfade smoothly from close/mid into distant thump.
    const t = (distanceM - crossfadeStart) / (maxRange - crossfadeStart);
    const s = smoothstep01(t);
    const atten = Math.max(0.08, 1 - 0.82 * t);
    close = 0.15 * Math.max(0, 1 - t * 3) * atten;
    mid = 0.8 * (1 - s) * atten;
    distant = Math.max(0.05 * atten, s * atten);
    tailGain = 0.53 * atten;
  }

  return {
    audible: true,
    close,
    mid,
    distant,
    indoorTail: indoor ? tailGain : 0,
    outdoorTail: indoor ? 0 : tailGain,
  };
}

/** Health threshold below which the low-health heartbeat loop activates (`V-AUD-010`). */
export const LOW_HEALTH_HEARTBEAT_THRESHOLD_HP = 30;

/** Default ear-ring duration at 100% camera shake (`V-AUD-010`). */
export const DEFAULT_EAR_RING_DURATION_S = 4.0;

/** Minimum ear-ring duration at 0% camera shake (`V-AUD-010`). */
export const MIN_EAR_RING_DURATION_S = 1.0;

/**
 * Computes explosion ear-ringing duration in seconds scaled by the user's shake setting
 * (`shakeScale` in `[0, 1]`, default `1.0` -> `4.0 s`; `0.0` -> `1.0 s`, `V-AUD-010`).
 * @param {number} [shakeScale=1.0]
 * @returns {number}
 */
export function computeEarRingDurationS(shakeScale = 1.0) {
  const s = Number.isFinite(shakeScale) ? Math.min(1, Math.max(0, shakeScale)) : 1.0;
  return MIN_EAR_RING_DURATION_S + (DEFAULT_EAR_RING_DURATION_S - MIN_EAR_RING_DURATION_S) * s;
}

/**
 * All 7 required combat-feedback sound definitions, each with a distinct sound id routed to the
 * `'effects'` bus (`V-AUD-010`).
 */
export const COMBAT_FEEDBACK_SOUNDS = Object.freeze({
  hit_marker: Object.freeze({
    event: 'hit_marker',
    soundId: 'sfx.combat.hit_marker',
    sample: '/audio/combat/hit_marker.ogg',
    bus: 'effects',
    baseDurationS: 0.09,
  }),
  headshot: Object.freeze({
    event: 'headshot',
    soundId: 'sfx.combat.headshot',
    sample: '/audio/combat/headshot_ding.ogg',
    bus: 'effects',
    baseDurationS: 0.16,
  }),
  kill_confirm: Object.freeze({
    event: 'kill_confirm',
    soundId: 'sfx.combat.kill_confirm',
    sample: '/audio/combat/kill_confirm.ogg',
    bus: 'effects',
    baseDurationS: 0.24,
  }),
  take_damage: Object.freeze({
    event: 'take_damage',
    soundId: 'sfx.combat.take_damage',
    sample: '/audio/combat/take_damage.ogg',
    bus: 'effects',
    baseDurationS: 0.18,
  }),
  armour_break: Object.freeze({
    event: 'armour_break',
    soundId: 'sfx.combat.armour_break',
    sample: '/audio/combat/armour_break.ogg',
    bus: 'effects',
    baseDurationS: 0.32,
  }),
  low_health_heartbeat: Object.freeze({
    event: 'low_health_heartbeat',
    soundId: 'sfx.combat.low_health_heartbeat',
    sample: '/audio/combat/low_health_heartbeat.ogg',
    bus: 'effects',
    baseDurationS: 0.85,
    thresholdHp: LOW_HEALTH_HEARTBEAT_THRESHOLD_HP,
  }),
  ear_ring: Object.freeze({
    event: 'ear_ring',
    soundId: 'sfx.combat.ear_ring',
    sample: '/audio/combat/ear_ring_tinnitus.ogg',
    bus: 'effects',
    baseDurationS: DEFAULT_EAR_RING_DURATION_S,
    minDurationS: MIN_EAR_RING_DURATION_S,
  }),
});

/**
 * Resolves a `V-AUD-010` combat-feedback event into its playback descriptor on `bus: 'effects'`.
 * @param {string} event
 * @param {{ shakeScale?: number, hp?: number }} [options]
 */
export function resolveCombatFeedbackEvent(event, options = {}) {
  if (typeof event !== 'string' || !Object.hasOwn(COMBAT_FEEDBACK_SOUNDS, event)) {
    throw new RangeError(`Unknown combat feedback event: ${String(event)}`);
  }
  const def = COMBAT_FEEDBACK_SOUNDS[event];
  const durationS =
    event === 'ear_ring' ? computeEarRingDurationS(options?.shakeScale ?? 1.0) : def.baseDurationS;
  const active =
    event === 'low_health_heartbeat' && typeof options?.hp === 'number'
      ? options.hp > 0 && options.hp < LOW_HEALTH_HEARTBEAT_THRESHOLD_HP
      : true;
  return {
    event: def.event,
    soundId: def.soundId,
    sample: def.sample,
    bus: def.bus,
    durationS,
    active,
  };
}

/** Required movement action sets per footstep surface (`V-AUD-012`). */
export const FOOTSTEP_ACTIONS = Object.freeze(['walk', 'run', 'crouch', 'jump', 'land']);

/**
 * Builds one frozen surface footstep entry with 4 variations for walk, run, crouch, jump, and land.
 * @param {string} surface
 */
function createFootstepSurfaceEntry(surface) {
  const baseDir = `/audio/footsteps/${surface}`;
  return Object.freeze({
    surface,
    bus: 'effects',
    walk: fourVariations(baseDir, 'walk'),
    run: fourVariations(baseDir, 'run'),
    crouch: fourVariations(baseDir, 'crouch'),
    jump: fourVariations(baseDir, 'jump'),
    land: fourVariations(baseDir, 'land'),
  });
}

/**
 * Complete 13-surface footstep catalog (`V-AUD-012`). Every surface has >= 4 variations for
 * `walk`, `run`, `crouch`, `jump`, and `land`.
 */
export const FOOTSTEP_SOUND_CATALOG = Object.freeze(
  Object.fromEntries(FOOTSTEP_SURFACES.map((s) => [s, createFootstepSurfaceEntry(s)])),
);

/**
 * Exhaustive explicit mapping from map/collider/landcover/interior ground materials to one of the
 * 13 `FOOTSTEP_SURFACES` (`V-AUD-012`). Unknown strings never fall back to `'concrete'`.
 */
export const GROUND_MATERIAL_TO_FOOTSTEP_SURFACE = Object.freeze({
  // 13 canonical V-AUD-012 surface identifiers
  concrete: 'concrete',
  brick_pavers: 'brick_pavers',
  asphalt: 'asphalt',
  grass: 'grass',
  dirt_mulch: 'dirt_mulch',
  gravel: 'gravel',
  wood: 'wood',
  metal_grating: 'metal_grating',
  tile_linoleum: 'tile_linoleum',
  carpet: 'carpet',
  shallow_water: 'shallow_water',
  snow: 'snow',
  leaves: 'leaves',

  // collision.bin.gz collider surfaces
  metal: 'metal_grating',
  brick: 'brick_pavers',
  stone: 'concrete',
  plaster: 'tile_linoleum',
  fabric: 'carpet',
  glass: 'tile_linoleum',

  // ctx/land.json feature categories and sub-tags
  fence: 'metal_grating',
  chain: 'metal_grating',
  rail: 'metal_grating',
  hedge: 'leaves',
  wall: 'brick_pavers',
  retain: 'concrete',
  cartpath: 'asphalt',
  holes: 'grass',
  play: 'asphalt',
  towers: 'metal_grating',
  mast: 'metal_grating',
  chimney: 'brick_pavers',
  water_tower: 'metal_grating',

  // data/zones/hifi-campus.json & OSM surface tags
  paved: 'asphalt',
  ground: 'dirt_mulch',
  unpaved: 'gravel',
  'concrete:lanes': 'concrete',
  paving_stones: 'brick_pavers',
  earth: 'dirt_mulch',
  woodchips: 'dirt_mulch',
  bricks: 'brick_pavers',
  tartan: 'asphalt',
  sand: 'dirt_mulch',

  // Campus exterior & interior floor material aliases
  sidewalk: 'concrete',
  cement: 'concrete',
  curb: 'concrete',
  plaza: 'brick_pavers',
  paver: 'brick_pavers',
  pavers: 'brick_pavers',
  brick_paver: 'brick_pavers',
  path: 'brick_pavers',
  cobblestone: 'brick_pavers',
  masonry: 'brick_pavers',
  road: 'asphalt',
  street: 'asphalt',
  parking: 'asphalt',
  tarmac: 'asphalt',
  blacktop: 'asphalt',
  lawn: 'grass',
  turf: 'grass',
  meadow: 'grass',
  field: 'grass',
  sod: 'grass',
  dirt: 'dirt_mulch',
  mulch: 'dirt_mulch',
  soil: 'dirt_mulch',
  mud: 'dirt_mulch',
  bark: 'dirt_mulch',
  pebbles: 'gravel',
  crushed_stone: 'gravel',
  ballast: 'gravel',
  plank: 'wood',
  hardwood: 'wood',
  deck: 'wood',
  plywood: 'wood',
  timber: 'wood',
  grating: 'metal_grating',
  stair_metal: 'metal_grating',
  metal_stairs: 'metal_grating',
  steel: 'metal_grating',
  aluminum: 'metal_grating',
  iron: 'metal_grating',
  terrazzo: 'tile_linoleum',
  linoleum: 'tile_linoleum',
  tile: 'tile_linoleum',
  ceramic: 'tile_linoleum',
  vinyl: 'tile_linoleum',
  marble: 'tile_linoleum',
  drywall: 'tile_linoleum',
  rug: 'carpet',
  mat: 'carpet',
  upholstery: 'carpet',
  water: 'shallow_water',
  puddle: 'shallow_water',
  fountain: 'shallow_water',
  river: 'shallow_water',
  stream: 'shallow_water',
  ice: 'snow',
  slush: 'snow',
  frost: 'snow',
  foliage: 'leaves',
  leaf_litter: 'leaves',
  autumn_leaves: 'leaves',
  brush: 'leaves',
  shrub: 'leaves',
});

/**
 * Maps a map/collider/interior ground material string to one of the 13 `FOOTSTEP_SURFACES`
 * (`V-AUD-012`). Never falls back to `'concrete'`: throws `RangeError` for empty, non-string, or
 * unmapped materials.
 *
 * @param {string} material
 * @returns {import('@folktown/shared/net').FootstepSurface}
 */
export function mapGroundMaterialToFootstepSurface(material) {
  if (typeof material !== 'string') {
    throw new RangeError(`Ground material must be a non-empty string, got ${typeof material}`);
  }
  const norm = material.trim().toLowerCase();
  if (!norm || !Object.hasOwn(GROUND_MATERIAL_TO_FOOTSTEP_SURFACE, norm)) {
    throw new RangeError(
      `Unmapped ground material for footsteps (no fallback allowed): "${material}"`,
    );
  }
  return GROUND_MATERIAL_TO_FOOTSTEP_SURFACE[norm];
}
