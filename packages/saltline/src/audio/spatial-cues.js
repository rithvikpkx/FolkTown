/**
 * Spatial audio cues for FolkTown (`V-GAME-034`):
 * - 3D enemy footstep audibility (`30 m` sprint, `15 m` walk, `5 m` crouch) with wall occlusion
 *   attenuation, low-pass filtering, and HRTF/stereo spatial panning.
 * - 7 distinct surface footstep sets (`stone`, `grass`, `wood`, `metal`, `tile`, `carpet`, `water`)
 *   with deterministic procedural WebAudio synthesis and legacy tag normalization.
 * - Arena-wide unsuppressed gunfire audibility and bot-alert radius rules (`45 m` unsuppressed,
 *   `15 m` quiet/suppressed/melee).
 */

const TAU = Math.PI * 2;

/**
 * Gain threshold at which a cue transitions from audible to inaudible (`V-GAME-034`).
 */
export const AUDIBILITY_GAIN_THRESHOLD = 0.01;

/**
 * Canonical unoccluded enemy footstep audibility distances in metres (`V-GAME-034`).
 */
export const FOOTSTEP_AUDIBLE_METERS = Object.freeze({
  sprint: 30,
  walk: 15,
  crouch: 5,
});

const BASE_FOOTSTEP_GAIN = Object.freeze({
  sprint: 1.0,
  walk: 0.72,
  crouch: 0.42,
});

/**
 * Multiplicative linear gain attenuation per occluding wall (~ -6.9 dB/wall).
 */
export const WALL_OCCLUSION_GAIN_PER_WALL = 0.45;

/**
 * Unoccluded vs occluded low-pass filter cutoffs in Hz.
 */
export const UNOCCLUDED_FILTER_HZ = 20_000;
export const MIN_OCCLUDED_FILTER_HZ = 280;

/**
 * Canonical 7 surface footstep sets (`V-GAME-034`).
 */
export const FOOTSTEP_SURFACES = Object.freeze([
  'stone',
  'grass',
  'wood',
  'metal',
  'tile',
  'carpet',
  'water',
]);

const FOOTSTEP_SURFACE_SET = new Set(FOOTSTEP_SURFACES);

/**
 * Legacy and campus ground tags mapped onto the 7 `V-GAME-034` footstep surfaces.
 */
export const LEGACY_SURFACE_MAP = Object.freeze({
  concrete: 'stone',
  asphalt: 'stone',
  brick: 'stone',
  brick_pavers: 'stone',
  paver: 'stone',
  pavers: 'stone',
  gravel: 'stone',
  rock: 'stone',
  masonry: 'stone',
  sidewalk: 'stone',
  road: 'stone',
  plaster: 'stone',
  lawn: 'grass',
  turf: 'grass',
  dirt: 'grass',
  dirt_mulch: 'grass',
  mulch: 'grass',
  leaves: 'grass',
  foliage: 'grass',
  snow: 'grass',
  plank: 'wood',
  deck: 'wood',
  timber: 'wood',
  hardwood: 'wood',
  steel: 'metal',
  iron: 'metal',
  grating: 'metal',
  metal_grating: 'metal',
  stair_metal: 'metal',
  linoleum: 'tile',
  tile_linoleum: 'tile',
  terrazzo: 'tile',
  ceramic: 'tile',
  marble: 'tile',
  glass: 'tile',
  rug: 'carpet',
  fabric: 'carpet',
  mat: 'carpet',
  puddle: 'water',
  shallow_water: 'water',
  river: 'water',
  wet: 'water',
});

/**
 * Sample/cue descriptors for each of the 7 `V-GAME-034` footstep surfaces.
 */
export const SURFACE_FOOTSTEP_CUES = Object.freeze({
  stone: Object.freeze({
    surface: 'stone',
    cueId: 'footstep_stone',
    bus: 'near',
    variants: 4,
    sampleRate: 32_000,
    durationSec: 0.14,
    peak: 0.62,
    dominantBandHz: Object.freeze([1_200, 3_600]),
  }),
  grass: Object.freeze({
    surface: 'grass',
    cueId: 'footstep_grass',
    bus: 'near',
    variants: 4,
    sampleRate: 32_000,
    durationSec: 0.2,
    peak: 0.44,
    dominantBandHz: Object.freeze([900, 4_500]),
  }),
  wood: Object.freeze({
    surface: 'wood',
    cueId: 'footstep_wood',
    bus: 'near',
    variants: 4,
    sampleRate: 32_000,
    durationSec: 0.18,
    peak: 0.58,
    dominantBandHz: Object.freeze([110, 460]),
  }),
  metal: Object.freeze({
    surface: 'metal',
    cueId: 'footstep_metal',
    bus: 'near',
    variants: 4,
    sampleRate: 32_000,
    durationSec: 0.24,
    peak: 0.68,
    dominantBandHz: Object.freeze([650, 3_500]),
  }),
  tile: Object.freeze({
    surface: 'tile',
    cueId: 'footstep_tile',
    bus: 'near',
    variants: 4,
    sampleRate: 32_000,
    durationSec: 0.12,
    peak: 0.6,
    dominantBandHz: Object.freeze([2_200, 6_200]),
  }),
  carpet: Object.freeze({
    surface: 'carpet',
    cueId: 'footstep_carpet',
    bus: 'near',
    variants: 4,
    sampleRate: 32_000,
    durationSec: 0.15,
    peak: 0.36,
    dominantBandHz: Object.freeze([60, 320]),
  }),
  water: Object.freeze({
    surface: 'water',
    cueId: 'footstep_water',
    bus: 'near',
    variants: 4,
    sampleRate: 32_000,
    durationSec: 0.28,
    peak: 0.56,
    dominantBandHz: Object.freeze([450, 2_400]),
  }),
});

/**
 * Bot-alert hearing radii in metres (`V-GAME-034`).
 */
export const BOT_ALERT_RADIUS_METERS = Object.freeze({
  unsuppressed: 45,
  quiet: 15,
});

/**
 * Default melee / inherently quiet weapon identifiers (`15 m` bot-alert radius).
 */
export const QUIET_WEAPON_IDS = Object.freeze([
  'hammer',
  'knife',
  'melee',
  'fists',
  'baton',
  'mp5sd',
]);

const QUIET_WEAPON_SET = new Set(QUIET_WEAPON_IDS);

function clamp(v, lo, hi) {
  return Math.min(Math.max(v, lo), hi);
}

function normalizeGait(gait) {
  if (typeof gait !== 'string') {
    throw new RangeError(`Unknown footstep gait: ${String(gait)}`);
  }
  const key = gait.trim().toLowerCase();
  if (key === 'run') return 'sprint';
  if (key === 'sprint' || key === 'walk' || key === 'crouch' || key === 'stationary') {
    return key;
  }
  throw new RangeError(`Unknown footstep gait: ${gait}`);
}

function resolveEffectiveWalls({ occluded = false, lineOfSight, wallCount } = {}) {
  const hasExplicitWalls = typeof wallCount === 'number' && Number.isFinite(wallCount);
  if (hasExplicitWalls && wallCount > 0) {
    return wallCount;
  }
  const isBlocked = Boolean(occluded || lineOfSight === false);
  if (hasExplicitWalls) {
    return isBlocked ? Math.max(1, wallCount) : 0;
  }
  return isBlocked ? 1 : 0;
}

/**
 * Computes linear footstep gain in `[0, 1]` as a function of 3D distance, gait, and wall occlusion.
 *
 * Unoccluded footsteps reach `AUDIBILITY_GAIN_THRESHOLD` (`0.01`) at exactly `30 m` (`sprint`),
 * `15 m` (`walk`), and `5 m` (`crouch`), and drop to `0` strictly past the audibility radius.
 * Wall occlusion (`occluded: true`, `lineOfSight: false`, or `wallCount > 0`) attenuates gain
 * per wall (`WALL_OCCLUSION_GAIN_PER_WALL ** wallCount`).
 */
export function computeFootstepGain(opts = {}) {
  const { distance = 0, gait = 'walk', occluded = false, lineOfSight, wallCount } = opts;
  if (!Number.isFinite(distance) || distance < 0) return 0;

  const canonicalGait = normalizeGait(gait);
  if (canonicalGait === 'stationary') return 0;

  const maxRadius = FOOTSTEP_AUDIBLE_METERS[canonicalGait];
  const baseGain = BASE_FOOTSTEP_GAIN[canonicalGait];
  if (distance > maxRadius) return 0;

  const effectiveWalls = resolveEffectiveWalls({ occluded, lineOfSight, wallCount });
  const distanceRatio = distance / maxRadius;
  const unoccludedGain = baseGain * (AUDIBILITY_GAIN_THRESHOLD / baseGain) ** distanceRatio;
  const occlusionScale = effectiveWalls > 0 ? WALL_OCCLUSION_GAIN_PER_WALL ** effectiveWalls : 1;

  return unoccludedGain * occlusionScale;
}

/**
 * Returns the maximum distance in metres at which `computeFootstepGain` stays at or above
 * `AUDIBILITY_GAIN_THRESHOLD` (`0.01`) for the given gait and occlusion options.
 */
export function maxAudibleFootstepDistance(gait, opts = {}) {
  const canonicalGait = normalizeGait(gait);
  if (canonicalGait === 'stationary') return 0;

  const maxRadius = FOOTSTEP_AUDIBLE_METERS[canonicalGait];
  const baseGain = BASE_FOOTSTEP_GAIN[canonicalGait];
  const effectiveWalls = resolveEffectiveWalls(opts);
  if (effectiveWalls <= 0) return maxRadius;

  const occlusionScale = WALL_OCCLUSION_GAIN_PER_WALL ** effectiveWalls;
  if (baseGain * occlusionScale < AUDIBILITY_GAIN_THRESHOLD) return 0;

  const fraction =
    1 - Math.log(1 / occlusionScale) / Math.log(baseGain / AUDIBILITY_GAIN_THRESHOLD);
  return maxRadius * clamp(fraction, 0, 1);
}

/**
 * Computes a WebAudio low-pass `BiquadFilterNode` cutoff frequency (Hz) for wall occlusion.
 * Accepts either an options object `{ occluded, lineOfSight, wallCount }` or a boolean / wall count.
 */
export function computeOcclusionFilterHz(input = {}) {
  let effectiveWalls = 0;
  if (typeof input === 'boolean') {
    effectiveWalls = input ? 1 : 0;
  } else if (typeof input === 'number' && Number.isFinite(input)) {
    effectiveWalls = Math.max(0, input);
  } else if (input && typeof input === 'object') {
    effectiveWalls = resolveEffectiveWalls(input);
  }

  if (effectiveWalls <= 0) return UNOCCLUDED_FILTER_HZ;
  const cutoff = Math.round(2_200 * 0.45 ** effectiveWalls);
  return Math.max(MIN_OCCLUDED_FILTER_HZ, cutoff);
}

/**
 * Computes 3D listener-relative spatial direction and stereo/HRTF pan vector (`V-GAME-034`).
 *
 * Uses Saltline / Three.js world coordinates (`+X` east/right at `yaw = 0`, `+Y` up, `-Z` forward
 * at `yaw = 0`, yaw rotating counter-clockwise about `+Y`).
 * Wall occlusion never alters the 3D position or pan vector of the sound source.
 */
export function computeSpatialPan(listenerPos, listenerYaw = 0, sourcePos) {
  const lx = listenerPos?.x ?? 0;
  const ly = listenerPos?.y ?? 0;
  const lz = listenerPos?.z ?? 0;
  const sx = sourcePos?.x ?? 0;
  const sy = sourcePos?.y ?? 0;
  const sz = sourcePos?.z ?? 0;

  const dx = sx - lx;
  const dy = sy - ly;
  const dz = sz - lz;
  const distance = Math.hypot(dx, dy, dz);
  const horizontalDist = Math.hypot(dx, dz);

  const sinYaw = Math.sin(listenerYaw);
  const cosYaw = Math.cos(listenerYaw);

  // Listener basis in Saltline world space: right = (cos, 0, -sin), forward = (-sin, 0, -cos), up = (0, 1, 0)
  const rightProj = dx * cosYaw - dz * sinYaw;
  const forwardProj = -dx * sinYaw - dz * cosYaw;
  const upProj = dy;

  if (distance <= 1e-9) {
    return {
      pan: 0,
      x: 0,
      y: 0,
      z: 0,
      right: 0,
      up: 0,
      forward: 0,
      azimuthRad: 0,
      elevationRad: 0,
      distance: 0,
      listenerForward: { x: -sinYaw, y: 0, z: -cosYaw },
    };
  }

  const invDist = 1 / distance;
  const localRight = rightProj * invDist;
  const localUp = upProj * invDist;
  const localForward = forwardProj * invDist;
  const pan = horizontalDist <= 1e-9 ? 0 : clamp(rightProj / distance, -1, 1);
  const azimuthRad = horizontalDist <= 1e-9 ? 0 : Math.atan2(rightProj, forwardProj);
  const elevationRad = Math.asin(clamp(localUp, -1, 1));

  return {
    pan,
    // Three.js / WebAudio camera-local coordinates (+X right, +Y up, -Z ahead)
    x: localRight,
    y: localUp,
    z: -localForward,
    right: localRight,
    up: localUp,
    forward: localForward,
    azimuthRad,
    elevationRad,
    distance,
    listenerForward: { x: -sinYaw, y: 0, z: -cosYaw },
  };
}

/**
 * Normalizes a surface tag (including legacy `'concrete'` and `'asphalt'` tags) onto one of
 * the 7 canonical `FOOTSTEP_SURFACES`.
 */
export function normalizeFootstepSurface(surface) {
  if (typeof surface !== 'string') {
    throw new RangeError(`Unknown footstep surface: ${String(surface)}`);
  }
  const key = surface.trim().toLowerCase();
  if (FOOTSTEP_SURFACE_SET.has(key)) return key;
  const mapped = LEGACY_SURFACE_MAP[key];
  if (mapped) return mapped;
  throw new RangeError(`Unknown footstep surface: ${surface}`);
}

/**
 * Returns the cue descriptor for a surface (after normalizing legacy aliases like `'concrete'`).
 */
export function getFootstepCueDescriptor(surface) {
  const canonical = normalizeFootstepSurface(surface);
  return SURFACE_FOOTSTEP_CUES[canonical];
}

/**
 * Evaluates a complete 3D footstep cue (gain, audibility, low-pass occlusion cutoff, surface
 * descriptor, and 3D stereo/HRTF spatial pan vector).
 */
export function evaluateFootstepCue({
  listenerPos,
  listenerYaw = 0,
  sourcePos,
  gait = 'walk',
  surface = 'stone',
  occluded = false,
  lineOfSight,
  wallCount,
} = {}) {
  const spatial = computeSpatialPan(listenerPos, listenerYaw, sourcePos);
  const gain = computeFootstepGain({
    distance: spatial.distance,
    gait,
    occluded,
    lineOfSight,
    wallCount,
  });
  const filterHz = computeOcclusionFilterHz({ occluded, lineOfSight, wallCount });
  const cue = getFootstepCueDescriptor(surface);

  return {
    audible: gain >= AUDIBILITY_GAIN_THRESHOLD,
    gain,
    filterHz,
    surface: cue.surface,
    cueId: cue.cueId,
    spatial,
  };
}

// ---------------------------------------------------------------------------
// Deterministic procedural WebAudio buffer synthesis for all 7 surfaces
// ---------------------------------------------------------------------------

function hashString(str) {
  let h = 2_166_136_261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16_777_619) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function onePoleLowPass(buf, sr, cutoffHz) {
  const a = 1 - Math.exp((-TAU * cutoffHz) / sr);
  let y = 0;
  for (let i = 0; i < buf.length; i++) {
    y += a * (buf[i] - y);
    buf[i] = y;
  }
  return buf;
}

function onePoleHighPass(buf, sr, cutoffHz) {
  const a = 1 - Math.exp((-TAU * cutoffHz) / sr);
  let y = 0;
  for (let i = 0; i < buf.length; i++) {
    y += a * (buf[i] - y);
    buf[i] -= y;
  }
  return buf;
}

function applyEdgeFadesAndNormalize(buf, sr, targetPeak) {
  const fadeIn = Math.max(1, Math.round(sr * 0.0008));
  const fadeOut = Math.max(1, Math.round(sr * 0.008));
  for (let i = 0; i < fadeIn && i < buf.length; i++) {
    buf[i] *= i / fadeIn;
  }
  for (let i = 0; i < fadeOut && i < buf.length; i++) {
    const idx = buf.length - 1 - i;
    buf[idx] *= i / fadeOut;
  }

  let maxAbs = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs > 1e-9) {
    const scale = targetPeak / maxAbs;
    for (let i = 0; i < buf.length; i++) {
      buf[i] *= scale;
    }
  }
  if (buf.length > 0) {
    buf[0] = 0;
    buf[buf.length - 1] = 0;
  }
  return buf;
}

function synthStone(sr, rng, pitchScale) {
  const n = Math.max(16, Math.round(sr * 0.14));
  const grit = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const heel = Math.exp(-t / 0.011);
    const toe = t > 0.036 ? 0.55 * Math.exp(-(t - 0.036) / 0.014) : 0;
    grit[i] = (rng() * 2 - 1) * (heel + toe);
  }
  onePoleHighPass(grit, sr, 950 * pitchScale);
  onePoleLowPass(grit, sr, 4_200 * pitchScale);

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const soleThud = Math.sin(TAU * 145 * pitchScale * t) * Math.exp(-t / 0.018) * 0.42;
    out[i] = grit[i] * 0.85 + soleThud;
  }
  return out;
}

function synthGrass(sr, rng, pitchScale) {
  const n = Math.max(16, Math.round(sr * 0.2));
  const swish = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const env =
      Math.sin(Math.min(1, t / 0.045) * (Math.PI * 0.5)) *
      Math.exp(-Math.max(0, t - 0.02) / 0.065) *
      (0.75 + 0.25 * Math.sin(TAU * 34 * pitchScale * t));
    swish[i] = (rng() * 2 - 1) * env;
  }
  onePoleHighPass(swish, sr, 1_050 * pitchScale);
  onePoleLowPass(swish, sr, 4_800 * pitchScale);
  return swish;
}

function synthWood(sr, rng, pitchScale) {
  const n = Math.max(16, Math.round(sr * 0.18));
  const knock = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    knock[i] = (rng() * 2 - 1) * Math.exp(-t / 0.008);
  }
  onePoleLowPass(knock, sr, 800 * pitchScale);

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const m1 = Math.sin(TAU * 118 * pitchScale * t) * Math.exp(-t / 0.048) * 0.65;
    const m2 = Math.sin(TAU * 246 * pitchScale * t + 0.4) * Math.exp(-t / 0.032) * 0.45;
    const m3 = Math.sin(TAU * 412 * pitchScale * t + 1.1) * Math.exp(-t / 0.02) * 0.25;
    out[i] = m1 + m2 + m3 + knock[i] * 0.4;
  }
  return out;
}

function synthMetal(sr, rng, pitchScale) {
  const n = Math.max(16, Math.round(sr * 0.24));
  const click = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    click[i] = (rng() * 2 - 1) * Math.exp(-t / 0.004);
  }
  onePoleHighPass(click, sr, 1_600);

  const out = new Float32Array(n);
  const partials = [
    [685, 0.085, 0.48],
    [1_392, 0.07, 0.42],
    [2_248, 0.055, 0.34],
    [3_415, 0.04, 0.24],
  ];
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let ring = 0;
    for (let p = 0; p < partials.length; p++) {
      const [freq, tau, amp] = partials[p];
      ring += Math.sin(TAU * freq * pitchScale * t + p * 0.7) * Math.exp(-t / tau) * amp;
    }
    out[i] = ring + click[i] * 0.45;
  }
  return out;
}

function synthTile(sr, rng, pitchScale) {
  const n = Math.max(16, Math.round(sr * 0.12));
  const snap = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const primary = Math.exp(-t / 0.0045);
    const slapback = t > 0.018 ? 0.28 * Math.exp(-(t - 0.018) / 0.006) : 0;
    snap[i] = (rng() * 2 - 1) * (primary + slapback);
  }
  onePoleHighPass(snap, sr, 2_300 * pitchScale);
  onePoleLowPass(snap, sr, 6_500);

  for (let i = 0; i < n; i++) {
    const t = i / sr;
    snap[i] += Math.sin(TAU * 2_850 * pitchScale * t) * Math.exp(-t / 0.006) * 0.35;
  }
  return snap;
}

function synthCarpet(sr, rng, pitchScale) {
  const n = Math.max(16, Math.round(sr * 0.15));
  const brush = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    brush[i] = (rng() * 2 - 1) * Math.exp(-t / 0.026);
  }
  onePoleLowPass(brush, sr, 320 * pitchScale);

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const att = Math.min(1, t / 0.006);
    const lowThud =
      (Math.sin(TAU * 72 * pitchScale * t) * 0.75 + Math.sin(TAU * 124 * pitchScale * t) * 0.3) *
      att *
      Math.exp(-t / 0.038);
    out[i] = lowThud + brush[i] * 0.35;
  }
  return out;
}

function synthWater(sr, rng, pitchScale) {
  const n = Math.max(16, Math.round(sr * 0.28));
  const spray = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.008) * Math.exp(-t / 0.075);
    spray[i] = (rng() * 2 - 1) * env;
  }
  onePoleHighPass(spray, sr, 550);
  onePoleLowPass(spray, sr, 2_900);

  const out = new Float32Array(n);
  let p1 = 0;
  let p2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const b1Env = t > 0.025 ? Math.exp(-(t - 0.025) / 0.032) : 0;
    const b2Env = t > 0.078 ? Math.exp(-(t - 0.078) / 0.028) : 0;
    const f1 = (460 + 980 * Math.min(1, Math.max(0, (t - 0.025) / 0.045))) * pitchScale;
    const f2 = (680 + 1_250 * Math.min(1, Math.max(0, (t - 0.078) / 0.04))) * pitchScale;
    p1 += (TAU * f1) / sr;
    p2 += (TAU * f2) / sr;
    out[i] = spray[i] * 0.65 + Math.sin(p1) * b1Env * 0.42 + Math.sin(p2) * b2Env * 0.34;
  }
  return out;
}

const SURFACE_SYNTHS = Object.freeze({
  stone: synthStone,
  grass: synthGrass,
  wood: synthWood,
  metal: synthMetal,
  tile: synthTile,
  carpet: synthCarpet,
  water: synthWater,
});

/**
 * Generates a deterministic mono `Float32Array` PCM footstep buffer for any of the 7
 * `FOOTSTEP_SURFACES` (plus legacy `'concrete'` / `'asphalt'` aliases).
 */
export function generateSurfaceFootstepBuffer(surface, variant = 0, sampleRate = 32_000) {
  const canonical = normalizeFootstepSurface(surface);
  const cue = SURFACE_FOOTSTEP_CUES[canonical];
  const sr =
    typeof sampleRate === 'number' && Number.isFinite(sampleRate) && sampleRate >= 8_000
      ? Math.round(sampleRate)
      : cue.sampleRate;
  const variantIndex = ((Math.trunc(variant) % cue.variants) + cue.variants) % cue.variants;
  const seed = hashString(`${canonical}:${variantIndex}:${sr}`);
  const rng = mulberry32(seed);
  const pitchOffsets = [1.0, 0.94, 1.06, 0.98];
  const pitchScale = pitchOffsets[variantIndex] ?? 1.0;

  const raw = SURFACE_SYNTHS[canonical](sr, rng, pitchScale);
  return applyEdgeFadesAndNormalize(raw, sr, cue.peak);
}

/**
 * Wraps `generateSurfaceFootstepBuffer` in a WebAudio `AudioBuffer` when an `AudioContext` /
 * `OfflineAudioContext` with `createBuffer` is supplied.
 */
export function createWebAudioFootstepBuffer(audioContext, surface, variant = 0, sampleRate) {
  const sr = sampleRate ?? audioContext?.sampleRate ?? 32_000;
  const pcm = generateSurfaceFootstepBuffer(surface, variant, sr);
  if (!audioContext || typeof audioContext.createBuffer !== 'function') {
    return { sampleRate: sr, length: pcm.length, duration: pcm.length / sr, channelData: pcm };
  }
  const buffer = audioContext.createBuffer(1, pcm.length, sr);
  buffer.getChannelData(0).set(pcm);
  return buffer;
}

// ---------------------------------------------------------------------------
// Gunfire arena audibility & bot-alert distance rules (`V-GAME-034`)
// ---------------------------------------------------------------------------

/**
 * Returns `true` when a weapon/attack sound uses the quiet `15 m` bot-alert radius
 * (suppressed weapons, melee weapons like `'hammer'`, or explicit `isMelee: true`).
 */
export function isQuietWeaponSound({ weaponId = '', suppressed = false, isMelee = false } = {}) {
  if (suppressed || isMelee) return true;
  if (typeof weaponId !== 'string' || weaponId.length === 0) return false;
  const normalized = weaponId.trim().toLowerCase();
  if (QUIET_WEAPON_SET.has(normalized)) return true;
  return normalized.endsWith('_suppressed') || normalized.endsWith('-suppressed');
}

/**
 * Returns the bot-alert hearing radius in metres (`45 m` unsuppressed, `15 m` quiet/melee).
 */
export function botAlertRadiusForSound(opts = {}) {
  return isQuietWeaponSound(opts)
    ? BOT_ALERT_RADIUS_METERS.quiet
    : BOT_ALERT_RADIUS_METERS.unsuppressed;
}

/**
 * Determines whether a weapon/melee sound at `distance` metres alerts a bot (`V-GAME-034`):
 * - Unsuppressed gunfire alerts bots within `45 m` (`44 m` -> `true`, `46 m` -> `false`).
 * - Suppressed weapons and melee (`hammer`, `knife`, `isMelee: true`, `suppressed: true`)
 *   alert bots only within `15 m` (`14 m` -> `true`, `16 m` -> `false`).
 */
export function shouldAlertBotFromSound({
  weaponId = 'm4a1',
  suppressed = false,
  isMelee = false,
  distance,
  arenaRadius,
} = {}) {
  if (typeof distance !== 'number' || !Number.isFinite(distance) || distance < 0) {
    return false;
  }
  if (
    typeof arenaRadius === 'number' &&
    Number.isFinite(arenaRadius) &&
    arenaRadius > 0 &&
    distance > arenaRadius
  ) {
    return false;
  }
  const alertRadius = botAlertRadiusForSound({ weaponId, suppressed, isMelee });
  return distance <= alertRadius;
}

/**
 * Computes player-facing arena gunfire gain (`V-GAME-034`):
 * Unsuppressed gunfire remains audible (`>= AUDIBILITY_GAIN_THRESHOLD`) across the entire arena
 * (`distance <= arenaRadius`), whereas quiet/suppressed/melee sounds stay local.
 */
export function computeArenaGunfireGain({
  weaponId = 'm4a1',
  suppressed = false,
  isMelee = false,
  distance = 0,
  arenaRadius = 600,
} = {}) {
  if (typeof distance !== 'number' || !Number.isFinite(distance) || distance < 0) return 0;

  const quiet = isQuietWeaponSound({ weaponId, suppressed, isMelee });
  if (quiet) {
    const quietMaxRange = isMelee || QUIET_WEAPON_SET.has(String(weaponId).toLowerCase()) ? 15 : 45;
    if (distance > quietMaxRange) return 0;
    const base = 0.55;
    return base * (AUDIBILITY_GAIN_THRESHOLD / base) ** (distance / quietMaxRange);
  }

  const maxArena = Math.max(BOT_ALERT_RADIUS_METERS.unsuppressed, arenaRadius || 600);
  if (distance > maxArena) return 0;
  // Smooth rolloff from 1.0 at 0 m down to 0.025 at the far corner of the arena (>= 0.01 threshold)
  const farFloor = 0.025;
  return farFloor ** (distance / maxArena);
}

/**
 * Returns `true` if a weapon/melee sound at `distance` metres is audible to a human listener
 * in an arena of radius `arenaRadius` (`V-GAME-034`).
 */
export function isGunfireAudibleInArena(opts = {}) {
  return computeArenaGunfireGain(opts) >= AUDIBILITY_GAIN_THRESHOLD;
}
