/**
 * Shared 19-weapon roster handling, 6 presets + 5 custom loadout validator, holster+draw weapon
 * switching, tactical/empty seat-point & shell-by-shell reloading, seeded conical spread with
 * 18 /s easing, learnable recoil pattern with ADS/crouch/late-spray scaling & 6.5 /s recovery,
 * and optic FOV zoom, 4 s breath hold & > 40 m scope glint (`V-WPN-002`..`V-WPN-007`).
 *
 * Pure erasable TypeScript in the shared simulation rules core: zero browser, three.js, ws, Node,
 * or ambient clock/randomness imports.
 */

import type { Rng } from './rng.ts';
import { TICK_DT, type Vec3 } from './types.ts';

// ---------------------------------------------------------------------------
// Constants & canonical identifiers
// ---------------------------------------------------------------------------

export const UNLIMITED_RESERVE = -1;
export const MAX_CUSTOM_LOADOUT_SLOTS = 5;
export const AUTO_DRY_RELOAD_DELAY_S = 0.32;
export const SPREAD_EASE_RATE = 18;
export const MOVE_SPREAD_FULL_SPEED_MPS = 6;
export const RECOIL_ADS_SCALE = 0.55;
export const RECOIL_CROUCH_SCALE = 0.85;
export const RECOIL_HOLD_S = 0.09;
export const RECOIL_RECOVER_RATE = 6.5;
export const BURST_RESET_S = 0.24;
export const DEFAULT_HIP_FOV_DEG = 75;
export const BREATH_HOLD_MAX_S = 4.0;
export const BREATH_EXHAUSTED_DURATION_S = 2.0;
export const BREATH_EXHAUSTED_SWAY_MULTIPLIER = 2.0;
export const SCOPE_GLINT_MIN_DISTANCE_M = 40;

export const ROSTER_WEAPON_IDS = Object.freeze([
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

export type RosterWeaponId = (typeof ROSTER_WEAPON_IDS)[number];

export const PICKUP_ONLY_WEAPON_IDS = Object.freeze(['m82', 'rpg7'] as const);

export type LoadoutSlotName = 'primary' | 'sidearm' | 'melee' | 'lethal' | 'tactical';

export type OpticKind =
  | 'none'
  | 'iron'
  | 'red-dot'
  | 'holo'
  | 'scope-3.5x'
  | 'scope-6x'
  | 'scope-8x';

export const OPTIC_TARGET_FOV_DEG: Readonly<Record<OpticKind, number>> = Object.freeze({
  none: DEFAULT_HIP_FOV_DEG,
  iron: 52,
  'red-dot': 52,
  holo: 50,
  'scope-3.5x': 21,
  'scope-6x': 12.5,
  'scope-8x': 9.5,
});

/** Normalizes optic strings from `weapons.json` (`'3.5x'`, `'scope-3.5x'`, etc.) to `OpticKind`. */
export function normalizeOpticKind(raw: string | undefined): OpticKind {
  if (!raw) return 'iron';
  const norm = raw.trim().toLowerCase();
  if (norm === 'none') return 'none';
  if (norm === 'iron') return 'iron';
  if (norm === 'red-dot' || norm === 'red_dot' || norm === 'reddot') return 'red-dot';
  if (norm === 'holo' || norm === 'holographic') return 'holo';
  if (norm === '3.5x' || norm === 'scope-3.5x') return 'scope-3.5x';
  if (norm === '6x' || norm === 'scope-6x') return 'scope-6x';
  if (norm === '8x' || norm === 'scope-8x') return 'scope-8x';
  return 'iron';
}

/** True for scopes of `3.5x` magnification and above (`V-WPN-007`). */
export function isMagnifiedScope(optic: OpticKind): boolean {
  return optic === 'scope-3.5x' || optic === 'scope-6x' || optic === 'scope-8x';
}

// ---------------------------------------------------------------------------
// 19-weapon tuning schema & JSON loader (V-WPN-001..007, V-WPN-018..036)
// ---------------------------------------------------------------------------

export interface WeaponSpreadStats {
  readonly hip: number;
  readonly ads: number;
  readonly moveHip: number;
  readonly moveAds: number;
  readonly bloomHip: number;
  readonly bloomAds: number;
  readonly air: number;
  readonly crouch: number;
  readonly bloomPerShot: number;
  readonly bloomDecay: number;
}

export interface WeaponRecoilStats {
  readonly pitch: number;
  readonly pitchMin: number;
  readonly pitchRange: number;
  readonly lateBurst: number;
  readonly lateScale: number;
  readonly yawEarly: number;
  readonly waveBurst: number;
  readonly wave: number;
  readonly waveFreq: number;
  readonly yawLate: number;
}

export interface RosterWeaponStats {
  readonly id: RosterWeaponId;
  readonly slot: LoadoutSlotName;
  readonly loadoutAllowed: boolean;
  readonly auto: boolean;
  readonly rpm: number;
  readonly damage: number;
  readonly pellets: number;
  readonly magSize: number;
  readonly reserve: number;
  readonly reloadTac: number;
  readonly reloadEmpty: number;
  readonly reloadSeat: number;
  readonly shellReload: boolean;
  readonly shellLoadTime: number;
  readonly adsTime: number;
  readonly optic: OpticKind;
  readonly fovAds: number;
  readonly holster: number;
  readonly draw: number;
  readonly mobility: number;
  readonly spread: Readonly<WeaponSpreadStats>;
  readonly recoil: Readonly<WeaponRecoilStats>;
}

const ZERO_SPREAD: Readonly<WeaponSpreadStats> = Object.freeze({
  hip: 0,
  ads: 0,
  moveHip: 0,
  moveAds: 0,
  bloomHip: 0,
  bloomAds: 0,
  air: 0,
  crouch: 0,
  bloomPerShot: 0,
  bloomDecay: 1,
});

const ZERO_RECOIL: Readonly<WeaponRecoilStats> = Object.freeze({
  pitch: 0,
  pitchMin: 1,
  pitchRange: 0,
  lateBurst: 9,
  lateScale: 1,
  yawEarly: 0,
  waveBurst: 4,
  wave: 0,
  waveFreq: 0.57,
  yawLate: 0,
});

function freezeWeaponStats(s: RosterWeaponStats): Readonly<RosterWeaponStats> {
  Object.freeze(s.spread);
  Object.freeze(s.recoil);
  return Object.freeze(s);
}

/** Canonical 19-weapon roster tuning table (`V-WPN-018`..`V-WPN-036`). */
export const DEFAULT_ROSTER_WEAPON_STATS: Readonly<
  Record<RosterWeaponId, Readonly<RosterWeaponStats>>
> = Object.freeze({
  m4a1: freezeWeaponStats({
    id: 'm4a1',
    slot: 'primary',
    loadoutAllowed: true,
    auto: true,
    rpm: 720,
    damage: 26,
    pellets: 1,
    magSize: 30,
    reserve: 150,
    reloadTac: 2.24,
    reloadEmpty: 2.72,
    reloadSeat: 1.44,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.18,
    optic: 'red-dot',
    fovAds: 52,
    holster: 0.28,
    draw: 0.32,
    mobility: 1.0,
    spread: {
      hip: 0.0125,
      ads: 0.0012,
      moveHip: 0.013,
      moveAds: 0.004,
      bloomHip: 0.0065,
      bloomAds: 0.0022,
      air: 0.022,
      crouch: 0.002,
      bloomPerShot: 0.17,
      bloomDecay: 1.5,
    },
    recoil: {
      pitch: 0.0068,
      pitchMin: 0.85,
      pitchRange: 0.3,
      lateBurst: 9,
      lateScale: 0.38,
      yawEarly: 0.0022,
      waveBurst: 4,
      wave: 0.0042,
      waveFreq: 0.57,
      yawLate: 0.002,
    },
  }),
  akm: freezeWeaponStats({
    id: 'akm',
    slot: 'primary',
    loadoutAllowed: true,
    auto: true,
    rpm: 600,
    damage: 34,
    pellets: 1,
    magSize: 30,
    reserve: 120,
    reloadTac: 2.5,
    reloadEmpty: 3.0,
    reloadSeat: 1.65,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.21,
    optic: 'iron',
    fovAds: 52,
    holster: 0.3,
    draw: 0.34,
    mobility: 0.97,
    spread: {
      hip: 0.014,
      ads: 0.0016,
      moveHip: 0.015,
      moveAds: 0.005,
      bloomHip: 0.008,
      bloomAds: 0.003,
      air: 0.025,
      crouch: 0.0025,
      bloomPerShot: 0.2,
      bloomDecay: 1.4,
    },
    recoil: {
      pitch: 0.00884,
      pitchMin: 0.85,
      pitchRange: 0.3,
      lateBurst: 9,
      lateScale: 0.38,
      yawEarly: 0.003,
      waveBurst: 4,
      wave: 0.0052,
      waveFreq: 0.57,
      yawLate: 0.0028,
    },
  }),
  mp5: freezeWeaponStats({
    id: 'mp5',
    slot: 'primary',
    loadoutAllowed: true,
    auto: true,
    rpm: 850,
    damage: 22,
    pellets: 1,
    magSize: 30,
    reserve: 180,
    reloadTac: 2.0,
    reloadEmpty: 2.5,
    reloadSeat: 1.3,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.14,
    optic: 'iron',
    fovAds: 52,
    holster: 0.24,
    draw: 0.28,
    mobility: 1.06,
    spread: {
      hip: 0.00875,
      ads: 0.0018,
      moveHip: 0.009,
      moveAds: 0.0035,
      bloomHip: 0.0055,
      bloomAds: 0.0022,
      air: 0.018,
      crouch: 0.0018,
      bloomPerShot: 0.14,
      bloomDecay: 1.8,
    },
    recoil: {
      pitch: 0.0052,
      pitchMin: 0.85,
      pitchRange: 0.3,
      lateBurst: 9,
      lateScale: 0.38,
      yawEarly: 0.002,
      waveBurst: 4,
      wave: 0.0034,
      waveFreq: 0.6,
      yawLate: 0.0018,
    },
  }),
  p90: freezeWeaponStats({
    id: 'p90',
    slot: 'primary',
    loadoutAllowed: true,
    auto: true,
    rpm: 900,
    damage: 19,
    pellets: 1,
    magSize: 50,
    reserve: 150,
    reloadTac: 2.7,
    reloadEmpty: 3.2,
    reloadSeat: 1.85,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.15,
    optic: 'holo',
    fovAds: 50,
    holster: 0.25,
    draw: 0.29,
    mobility: 1.06,
    spread: {
      hip: 0.0095,
      ads: 0.002,
      moveHip: 0.0095,
      moveAds: 0.0035,
      bloomHip: 0.006,
      bloomAds: 0.0024,
      air: 0.019,
      crouch: 0.0018,
      bloomPerShot: 0.12,
      bloomDecay: 1.9,
    },
    recoil: {
      pitch: 0.0048,
      pitchMin: 0.85,
      pitchRange: 0.3,
      lateBurst: 9,
      lateScale: 0.38,
      yawEarly: 0.0022,
      waveBurst: 4,
      wave: 0.0036,
      waveFreq: 0.62,
      yawLate: 0.002,
    },
  }),
  m870: freezeWeaponStats({
    id: 'm870',
    slot: 'primary',
    loadoutAllowed: true,
    auto: false,
    rpm: 68,
    damage: 15,
    pellets: 8,
    magSize: 6,
    reserve: 30,
    reloadTac: 0.55,
    reloadEmpty: 0.55,
    reloadSeat: 0.55,
    shellReload: true,
    shellLoadTime: 0.55,
    adsTime: 0.2,
    optic: 'iron',
    fovAds: 52,
    holster: 0.28,
    draw: 0.32,
    mobility: 0.95,
    spread: {
      hip: 0.06,
      ads: 0.048,
      moveHip: 0.01,
      moveAds: 0.006,
      bloomHip: 0.01,
      bloomAds: 0.008,
      air: 0.02,
      crouch: 0.004,
      bloomPerShot: 0.35,
      bloomDecay: 2.2,
    },
    recoil: {
      pitch: 0.028,
      pitchMin: 0.9,
      pitchRange: 0.2,
      lateBurst: 9,
      lateScale: 1,
      yawEarly: 0.006,
      waveBurst: 4,
      wave: 0,
      waveFreq: 0.57,
      yawLate: 0.006,
    },
  }),
  m1014: freezeWeaponStats({
    id: 'm1014',
    slot: 'primary',
    loadoutAllowed: true,
    auto: false,
    rpm: 200,
    damage: 11,
    pellets: 8,
    magSize: 7,
    reserve: 28,
    reloadTac: 0.5,
    reloadEmpty: 0.5,
    reloadSeat: 0.5,
    shellReload: true,
    shellLoadTime: 0.5,
    adsTime: 0.2,
    optic: 'iron',
    fovAds: 52,
    holster: 0.28,
    draw: 0.32,
    mobility: 0.95,
    spread: {
      hip: 0.07,
      ads: 0.056,
      moveHip: 0.012,
      moveAds: 0.007,
      bloomHip: 0.012,
      bloomAds: 0.009,
      air: 0.022,
      crouch: 0.004,
      bloomPerShot: 0.3,
      bloomDecay: 2.4,
    },
    recoil: {
      pitch: 0.022,
      pitchMin: 0.9,
      pitchRange: 0.2,
      lateBurst: 9,
      lateScale: 1,
      yawEarly: 0.005,
      waveBurst: 4,
      wave: 0,
      waveFreq: 0.57,
      yawLate: 0.005,
    },
  }),
  m249: freezeWeaponStats({
    id: 'm249',
    slot: 'primary',
    loadoutAllowed: true,
    auto: true,
    rpm: 750,
    damage: 27,
    pellets: 1,
    magSize: 100,
    reserve: 200,
    reloadTac: 5.6,
    reloadEmpty: 6.4,
    reloadSeat: 4.2,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.38,
    optic: 'red-dot',
    fovAds: 52,
    holster: 0.45,
    draw: 0.55,
    mobility: 0.85,
    spread: {
      hip: 0.0175,
      ads: 0.0018,
      moveHip: 0.018,
      moveAds: 0.006,
      bloomHip: 0.009,
      bloomAds: 0.003,
      air: 0.03,
      crouch: 0.0045,
      bloomPerShot: 0.16,
      bloomDecay: 1.7,
    },
    recoil: {
      pitch: 0.0074,
      pitchMin: 0.85,
      pitchRange: 0.3,
      lateBurst: 9,
      lateScale: 0.38,
      yawEarly: 0.003,
      waveBurst: 4,
      wave: 0.0048,
      waveFreq: 0.55,
      yawLate: 0.0028,
    },
  }),
  mk14: freezeWeaponStats({
    id: 'mk14',
    slot: 'primary',
    loadoutAllowed: true,
    auto: false,
    rpm: 330,
    damage: 48,
    pellets: 1,
    magSize: 20,
    reserve: 80,
    reloadTac: 2.6,
    reloadEmpty: 3.1,
    reloadSeat: 1.75,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.28,
    optic: 'scope-3.5x',
    fovAds: 21,
    holster: 0.3,
    draw: 0.35,
    mobility: 0.93,
    spread: {
      hip: 0.018,
      ads: 0.0006,
      moveHip: 0.016,
      moveAds: 0.0045,
      bloomHip: 0.009,
      bloomAds: 0.0025,
      air: 0.028,
      crouch: 0.003,
      bloomPerShot: 0.28,
      bloomDecay: 2.2,
    },
    recoil: {
      pitch: 0.0135,
      pitchMin: 0.9,
      pitchRange: 0.2,
      lateBurst: 9,
      lateScale: 1,
      yawEarly: 0.0035,
      waveBurst: 4,
      wave: 0,
      waveFreq: 0.57,
      yawLate: 0.0035,
    },
  }),
  m24: freezeWeaponStats({
    id: 'm24',
    slot: 'primary',
    loadoutAllowed: true,
    auto: false,
    rpm: 45,
    damage: 105,
    pellets: 1,
    magSize: 5,
    reserve: 25,
    reloadTac: 0.6,
    reloadEmpty: 0.6,
    reloadSeat: 0.6,
    shellReload: true,
    shellLoadTime: 0.6,
    adsTime: 0.4,
    optic: 'scope-6x',
    fovAds: 12.5,
    holster: 0.35,
    draw: 0.42,
    mobility: 0.9,
    spread: {
      hip: 0.028,
      ads: 0.0002,
      moveHip: 0.022,
      moveAds: 0.008,
      bloomHip: 0.012,
      bloomAds: 0.003,
      air: 0.04,
      crouch: 0.004,
      bloomPerShot: 0.5,
      bloomDecay: 1.8,
    },
    recoil: {
      pitch: 0.032,
      pitchMin: 0.92,
      pitchRange: 0.16,
      lateBurst: 9,
      lateScale: 1,
      yawEarly: 0.004,
      waveBurst: 4,
      wave: 0,
      waveFreq: 0.57,
      yawLate: 0.004,
    },
  }),
  m82: freezeWeaponStats({
    id: 'm82',
    slot: 'primary',
    loadoutAllowed: false,
    auto: false,
    rpm: 60,
    damage: 160,
    pellets: 1,
    magSize: 10,
    reserve: 20,
    reloadTac: 4.0,
    reloadEmpty: 4.8,
    reloadSeat: 2.9,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.55,
    optic: 'scope-8x',
    fovAds: 9.5,
    holster: 0.48,
    draw: 0.58,
    mobility: 0.8,
    spread: {
      hip: 0.035,
      ads: 0.00025,
      moveHip: 0.028,
      moveAds: 0.01,
      bloomHip: 0.016,
      bloomAds: 0.004,
      air: 0.05,
      crouch: 0.006,
      bloomPerShot: 0.6,
      bloomDecay: 1.4,
    },
    recoil: {
      pitch: 0.045,
      pitchMin: 0.92,
      pitchRange: 0.16,
      lateBurst: 9,
      lateScale: 1,
      yawEarly: 0.006,
      waveBurst: 4,
      wave: 0,
      waveFreq: 0.57,
      yawLate: 0.006,
    },
  }),
  rpg7: freezeWeaponStats({
    id: 'rpg7',
    slot: 'primary',
    loadoutAllowed: false,
    auto: false,
    rpm: 20,
    damage: 150,
    pellets: 1,
    magSize: 1,
    reserve: 2,
    reloadTac: 3.5,
    reloadEmpty: 3.5,
    reloadSeat: 2.4,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.35,
    optic: 'iron',
    fovAds: 52,
    holster: 0.45,
    draw: 0.55,
    mobility: 0.85,
    spread: {
      hip: 0.02,
      ads: 0.003,
      moveHip: 0.02,
      moveAds: 0.008,
      bloomHip: 0.01,
      bloomAds: 0.004,
      air: 0.035,
      crouch: 0.004,
      bloomPerShot: 0.5,
      bloomDecay: 1.2,
    },
    recoil: {
      pitch: 0.038,
      pitchMin: 0.95,
      pitchRange: 0.1,
      lateBurst: 9,
      lateScale: 1,
      yawEarly: 0.005,
      waveBurst: 4,
      wave: 0,
      waveFreq: 0.57,
      yawLate: 0.005,
    },
  }),
  m17: freezeWeaponStats({
    id: 'm17',
    slot: 'sidearm',
    loadoutAllowed: true,
    auto: false,
    rpm: 420,
    damage: 34,
    pellets: 1,
    magSize: 15,
    reserve: UNLIMITED_RESERVE,
    reloadTac: 1.5,
    reloadEmpty: 1.9,
    reloadSeat: 1.13,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.14,
    optic: 'iron',
    fovAds: 52,
    holster: 0.28,
    draw: 0.32,
    mobility: 1.05,
    spread: {
      hip: 0.0105,
      ads: 0.0017,
      moveHip: 0.0065,
      moveAds: 0.003,
      bloomHip: 0.0085,
      bloomAds: 0.003,
      air: 0.018,
      crouch: 0.002,
      bloomPerShot: 0.3,
      bloomDecay: 2.8,
    },
    recoil: {
      pitch: 0.0092,
      pitchMin: 0.9,
      pitchRange: 0.2,
      lateBurst: 9,
      lateScale: 1,
      yawEarly: 0.005,
      waveBurst: 4,
      wave: 0,
      waveFreq: 0.57,
      yawLate: 0.005,
    },
  }),
  g18: freezeWeaponStats({
    id: 'g18',
    slot: 'sidearm',
    loadoutAllowed: true,
    auto: true,
    rpm: 1100,
    damage: 16,
    pellets: 1,
    magSize: 20,
    reserve: 100,
    reloadTac: 1.6,
    reloadEmpty: 2.0,
    reloadSeat: 1.15,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.13,
    optic: 'iron',
    fovAds: 52,
    holster: 0.24,
    draw: 0.28,
    mobility: 1.05,
    spread: {
      hip: 0.0168,
      ads: 0.003,
      moveHip: 0.01,
      moveAds: 0.004,
      bloomHip: 0.011,
      bloomAds: 0.004,
      air: 0.022,
      crouch: 0.002,
      bloomPerShot: 0.18,
      bloomDecay: 2.4,
    },
    recoil: {
      pitch: 0.0062,
      pitchMin: 0.85,
      pitchRange: 0.3,
      lateBurst: 9,
      lateScale: 0.38,
      yawEarly: 0.0038,
      waveBurst: 4,
      wave: 0.0045,
      waveFreq: 0.65,
      yawLate: 0.0034,
    },
  }),
  r686: freezeWeaponStats({
    id: 'r686',
    slot: 'sidearm',
    loadoutAllowed: true,
    auto: false,
    rpm: 160,
    damage: 55,
    pellets: 1,
    magSize: 6,
    reserve: 36,
    reloadTac: 2.8,
    reloadEmpty: 2.8,
    reloadSeat: 2.1,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.16,
    optic: 'iron',
    fovAds: 52,
    holster: 0.28,
    draw: 0.32,
    mobility: 1.05,
    spread: {
      hip: 0.012,
      ads: 0.0014,
      moveHip: 0.008,
      moveAds: 0.0035,
      bloomHip: 0.01,
      bloomAds: 0.0035,
      air: 0.022,
      crouch: 0.0022,
      bloomPerShot: 0.4,
      bloomDecay: 2.2,
    },
    recoil: {
      pitch: 0.024,
      pitchMin: 0.9,
      pitchRange: 0.2,
      lateBurst: 9,
      lateScale: 1,
      yawEarly: 0.006,
      waveBurst: 4,
      wave: 0,
      waveFreq: 0.57,
      yawLate: 0.006,
    },
  }),
  hammer: freezeWeaponStats({
    id: 'hammer',
    slot: 'melee',
    loadoutAllowed: true,
    auto: false,
    rpm: 100,
    damage: 70,
    pellets: 1,
    magSize: 1,
    reserve: UNLIMITED_RESERVE,
    reloadTac: 0,
    reloadEmpty: 0,
    reloadSeat: 0,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.1,
    optic: 'none',
    fovAds: DEFAULT_HIP_FOV_DEG,
    holster: 0.2,
    draw: 0.24,
    mobility: 1.0,
    spread: ZERO_SPREAD,
    recoil: ZERO_RECOIL,
  }),
  frag: freezeWeaponStats({
    id: 'frag',
    slot: 'lethal',
    loadoutAllowed: true,
    auto: false,
    rpm: 60,
    damage: 140,
    pellets: 1,
    magSize: 1,
    reserve: 1,
    reloadTac: 0,
    reloadEmpty: 0,
    reloadSeat: 0,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.1,
    optic: 'none',
    fovAds: DEFAULT_HIP_FOV_DEG,
    holster: 0.18,
    draw: 0.2,
    mobility: 1.0,
    spread: ZERO_SPREAD,
    recoil: ZERO_RECOIL,
  }),
  flash: freezeWeaponStats({
    id: 'flash',
    slot: 'tactical',
    loadoutAllowed: true,
    auto: false,
    rpm: 60,
    damage: 5,
    pellets: 1,
    magSize: 1,
    reserve: 1,
    reloadTac: 0,
    reloadEmpty: 0,
    reloadSeat: 0,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.1,
    optic: 'none',
    fovAds: DEFAULT_HIP_FOV_DEG,
    holster: 0.18,
    draw: 0.2,
    mobility: 1.0,
    spread: ZERO_SPREAD,
    recoil: ZERO_RECOIL,
  }),
  smoke: freezeWeaponStats({
    id: 'smoke',
    slot: 'tactical',
    loadoutAllowed: true,
    auto: false,
    rpm: 60,
    damage: 0,
    pellets: 1,
    magSize: 1,
    reserve: 1,
    reloadTac: 0,
    reloadEmpty: 0,
    reloadSeat: 0,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.1,
    optic: 'none',
    fovAds: DEFAULT_HIP_FOV_DEG,
    holster: 0.18,
    draw: 0.2,
    mobility: 1.0,
    spread: ZERO_SPREAD,
    recoil: ZERO_RECOIL,
  }),
  c4: freezeWeaponStats({
    id: 'c4',
    slot: 'lethal',
    loadoutAllowed: true,
    auto: false,
    rpm: 60,
    damage: 220,
    pellets: 1,
    magSize: 1,
    reserve: 1,
    reloadTac: 0,
    reloadEmpty: 0,
    reloadSeat: 0,
    shellReload: false,
    shellLoadTime: 0,
    adsTime: 0.1,
    optic: 'none',
    fovAds: DEFAULT_HIP_FOV_DEG,
    holster: 0.2,
    draw: 0.22,
    mobility: 1.0,
    spread: ZERO_SPREAD,
    recoil: ZERO_RECOIL,
  }),
});

/**
 * Loads a 19-weapon stats table from a parsed `weapons.json` object (supporting `.weapons` map or
 * top-level weapon entries), merging cleanly onto `DEFAULT_ROSTER_WEAPON_STATS` (`V-WPN-005`).
 */
export function loadWeaponStatsFromJson(
  rawJson: unknown,
): Readonly<Record<RosterWeaponId, Readonly<RosterWeaponStats>>> {
  const result = { ...DEFAULT_ROSTER_WEAPON_STATS };
  if (!rawJson || typeof rawJson !== 'object') return Object.freeze(result);

  const root = rawJson as Record<string, unknown>;
  const weaponsMap =
    root.weapons && typeof root.weapons === 'object'
      ? (root.weapons as Record<string, unknown>)
      : root;

  for (const id of ROSTER_WEAPON_IDS) {
    const raw = weaponsMap[id];
    if (!raw || typeof raw !== 'object') continue;
    const w = raw as Record<string, unknown>;
    const def = DEFAULT_ROSTER_WEAPON_STATS[id];

    const rawSpread =
      w.spread && typeof w.spread === 'object' ? (w.spread as Record<string, unknown>) : null;
    const rawRecoil =
      w.recoil && typeof w.recoil === 'object' ? (w.recoil as Record<string, unknown>) : null;

    const optic = typeof w.optic === 'string' ? normalizeOpticKind(w.optic) : def.optic;
    const shellReload = typeof w.shellReload === 'boolean' ? w.shellReload : def.shellReload;
    const reloadTac = typeof w.reloadTac === 'number' ? w.reloadTac : def.reloadTac;

    result[id] = freezeWeaponStats({
      id,
      slot: (typeof w.slot === 'string' ? w.slot : def.slot) as LoadoutSlotName,
      loadoutAllowed: typeof w.loadoutAllowed === 'boolean' ? w.loadoutAllowed : def.loadoutAllowed,
      auto: typeof w.auto === 'boolean' ? w.auto : def.auto,
      rpm: typeof w.rpm === 'number' ? w.rpm : def.rpm,
      damage: typeof w.damage === 'number' ? w.damage : def.damage,
      pellets: typeof w.pellets === 'number' ? w.pellets : def.pellets,
      magSize: typeof w.magSize === 'number' ? w.magSize : def.magSize,
      reserve: typeof w.reserve === 'number' ? w.reserve : def.reserve,
      reloadTac,
      reloadEmpty: typeof w.reloadEmpty === 'number' ? w.reloadEmpty : def.reloadEmpty,
      reloadSeat: typeof w.reloadSeat === 'number' ? w.reloadSeat : def.reloadSeat,
      shellReload,
      shellLoadTime:
        typeof w.shellLoadTime === 'number'
          ? w.shellLoadTime
          : shellReload
            ? reloadTac
            : def.shellLoadTime,
      adsTime: typeof w.adsTime === 'number' ? w.adsTime : def.adsTime,
      optic,
      fovAds: typeof w.fovAds === 'number' ? w.fovAds : OPTIC_TARGET_FOV_DEG[optic],
      holster: typeof w.holster === 'number' ? w.holster : def.holster,
      draw: typeof w.draw === 'number' ? w.draw : def.draw,
      mobility: typeof w.mobility === 'number' ? w.mobility : def.mobility,
      spread: {
        hip: typeof rawSpread?.hip === 'number' ? rawSpread.hip : def.spread.hip,
        ads: typeof rawSpread?.ads === 'number' ? rawSpread.ads : def.spread.ads,
        moveHip: typeof rawSpread?.moveHip === 'number' ? rawSpread.moveHip : def.spread.moveHip,
        moveAds: typeof rawSpread?.moveAds === 'number' ? rawSpread.moveAds : def.spread.moveAds,
        bloomHip:
          typeof rawSpread?.bloomHip === 'number' ? rawSpread.bloomHip : def.spread.bloomHip,
        bloomAds:
          typeof rawSpread?.bloomAds === 'number' ? rawSpread.bloomAds : def.spread.bloomAds,
        air: typeof rawSpread?.air === 'number' ? rawSpread.air : def.spread.air,
        crouch: typeof rawSpread?.crouch === 'number' ? rawSpread.crouch : def.spread.crouch,
        bloomPerShot:
          typeof rawSpread?.bloomPerShot === 'number'
            ? rawSpread.bloomPerShot
            : typeof rawSpread?.bloomPerAttack === 'number'
              ? rawSpread.bloomPerAttack
              : def.spread.bloomPerShot,
        bloomDecay:
          typeof rawSpread?.bloomDecay === 'number' ? rawSpread.bloomDecay : def.spread.bloomDecay,
      },
      recoil: {
        pitch: typeof rawRecoil?.pitch === 'number' ? rawRecoil.pitch : def.recoil.pitch,
        pitchMin:
          typeof rawRecoil?.pitchMin === 'number' ? rawRecoil.pitchMin : def.recoil.pitchMin,
        pitchRange:
          typeof rawRecoil?.pitchRange === 'number' ? rawRecoil.pitchRange : def.recoil.pitchRange,
        lateBurst:
          typeof rawRecoil?.lateBurst === 'number' ? rawRecoil.lateBurst : def.recoil.lateBurst,
        lateScale:
          typeof rawRecoil?.lateScale === 'number' ? rawRecoil.lateScale : def.recoil.lateScale,
        yawEarly:
          typeof rawRecoil?.yawEarly === 'number' ? rawRecoil.yawEarly : def.recoil.yawEarly,
        waveBurst:
          typeof rawRecoil?.waveBurst === 'number' ? rawRecoil.waveBurst : def.recoil.waveBurst,
        wave: typeof rawRecoil?.wave === 'number' ? rawRecoil.wave : def.recoil.wave,
        waveFreq:
          typeof rawRecoil?.waveFreq === 'number' ? rawRecoil.waveFreq : def.recoil.waveFreq,
        yawLate: typeof rawRecoil?.yawLate === 'number' ? rawRecoil.yawLate : def.recoil.yawLate,
      },
    });
  }

  return Object.freeze(result);
}

// ---------------------------------------------------------------------------
// 1. Loadout presets, validator & 5-slot profile store (V-WPN-002)
// ---------------------------------------------------------------------------

export interface LoadoutSpec {
  readonly primary: RosterWeaponId;
  readonly sidearm: RosterWeaponId;
  readonly melee: RosterWeaponId;
  readonly lethal: RosterWeaponId;
  readonly tactical: RosterWeaponId;
}

export type LoadoutPresetId = 'rifleman' | 'breacher' | 'runner' | 'marksman' | 'sniper' | 'gunner';

export const LOADOUT_PRESETS: Readonly<Record<LoadoutPresetId, Readonly<LoadoutSpec>>> =
  Object.freeze({
    rifleman: Object.freeze({
      primary: 'm4a1',
      sidearm: 'm17',
      melee: 'hammer',
      lethal: 'frag',
      tactical: 'flash',
    }),
    breacher: Object.freeze({
      primary: 'm870',
      sidearm: 'g18',
      melee: 'hammer',
      lethal: 'frag',
      tactical: 'flash',
    }),
    runner: Object.freeze({
      primary: 'mp5',
      sidearm: 'm17',
      melee: 'hammer',
      lethal: 'c4',
      tactical: 'smoke',
    }),
    marksman: Object.freeze({
      primary: 'mk14',
      sidearm: 'r686',
      melee: 'hammer',
      lethal: 'frag',
      tactical: 'smoke',
    }),
    sniper: Object.freeze({
      primary: 'm24',
      sidearm: 'm17',
      melee: 'hammer',
      lethal: 'c4',
      tactical: 'smoke',
    }),
    gunner: Object.freeze({
      primary: 'm249',
      sidearm: 'm17',
      melee: 'hammer',
      lethal: 'frag',
      tactical: 'smoke',
    }),
  });

export interface LoadoutValidationResult {
  readonly valid: boolean;
  readonly reason: string | null;
}

const pickupOnlySet: ReadonlySet<string> = new Set<string>(PICKUP_ONLY_WEAPON_IDS);

/**
 * Validates a 5-slot player loadout (`V-WPN-002`).
 * Strictly rejects `'m82'` and `'rpg7'` (pickup/supply-drop/Sandbox only) and wrong-slot items.
 */
export function validateLoadout(
  loadout: Partial<Record<LoadoutSlotName, string>> | null | undefined,
  weaponTable: Readonly<
    Record<RosterWeaponId, Readonly<RosterWeaponStats>>
  > = DEFAULT_ROSTER_WEAPON_STATS,
): LoadoutValidationResult {
  if (!loadout || typeof loadout !== 'object') {
    return { valid: false, reason: 'Loadout must be an object' };
  }

  const requiredSlots: readonly LoadoutSlotName[] = [
    'primary',
    'sidearm',
    'melee',
    'lethal',
    'tactical',
  ];

  for (const slot of requiredSlots) {
    const id = loadout[slot];
    if (typeof id !== 'string' || !id) {
      return { valid: false, reason: `Missing weapon id for slot "${slot}"` };
    }
    if (pickupOnlySet.has(id)) {
      return {
        valid: false,
        reason: `Weapon "${id}" is pickup-only and cannot be equipped in a loadout`,
      };
    }
    const stats = (weaponTable as Readonly<Record<string, RosterWeaponStats | undefined>>)[id];
    if (!stats) {
      return { valid: false, reason: `Unknown weapon id "${id}" in slot "${slot}"` };
    }
    if (!stats.loadoutAllowed) {
      return {
        valid: false,
        reason: `Weapon "${id}" is disallowed in loadouts`,
      };
    }
    if (stats.slot !== slot) {
      return {
        valid: false,
        reason: `Weapon "${id}" belongs to slot "${stats.slot}", not "${slot}"`,
      };
    }
  }

  return { valid: true, reason: null };
}

/** Profile-backed store for up to 5 validated custom loadout slots (`V-WPN-002`). */
export class CustomLoadoutStore {
  private readonly slots: Array<Readonly<LoadoutSpec> | null> = Array.from(
    { length: MAX_CUSTOM_LOADOUT_SLOTS },
    () => null,
  );
  private readonly weaponTable: Readonly<Record<RosterWeaponId, Readonly<RosterWeaponStats>>>;

  constructor(
    weaponTable: Readonly<
      Record<RosterWeaponId, Readonly<RosterWeaponStats>>
    > = DEFAULT_ROSTER_WEAPON_STATS,
  ) {
    this.weaponTable = weaponTable;
  }

  saveSlot(slotIndex: number, loadout: LoadoutSpec): LoadoutValidationResult {
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_CUSTOM_LOADOUT_SLOTS) {
      return {
        valid: false,
        reason: `Custom loadout slot index ${slotIndex} out of range 0..${MAX_CUSTOM_LOADOUT_SLOTS - 1}`,
      };
    }
    const check = validateLoadout(loadout, this.weaponTable);
    if (!check.valid) return check;
    this.slots[slotIndex] = Object.freeze({ ...loadout });
    return { valid: true, reason: null };
  }

  getSlot(slotIndex: number): Readonly<LoadoutSpec> | null {
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_CUSTOM_LOADOUT_SLOTS) {
      throw new RangeError(`Custom loadout slot index out of range: ${slotIndex}`);
    }
    return this.slots[slotIndex] ?? null;
  }

  toJSON(): ReadonlyArray<Readonly<LoadoutSpec> | null> {
    return [...this.slots];
  }

  loadFromJSON(raw: unknown): void {
    if (!Array.isArray(raw)) throw new TypeError('Serialized custom loadouts must be an array');
    for (let i = 0; i < MAX_CUSTOM_LOADOUT_SLOTS; i++) {
      const item = raw[i];
      if (!item) {
        this.slots[i] = null;
        continue;
      }
      const res = this.saveSlot(i, item as LoadoutSpec);
      if (!res.valid) {
        throw new RangeError(`Invalid custom loadout in slot ${i}: ${res.reason}`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 2–6. Weapon handling state machine: switch, reload, spread, recoil, optics
// ---------------------------------------------------------------------------

export type HandlingPhase = 'ready' | 'holster' | 'draw' | 'reload';

export interface WeaponSlotAmmoState {
  readonly weaponId: RosterWeaponId;
  mag: number;
  reserve: number;
}

export interface AimOpticsState {
  optic: OpticKind;
  isMagnifiedScope: boolean;
  adsProgress: number;
  currentFovDeg: number;
  fullScreenReticle: boolean;
  breathHeldS: number;
  breathExhausted: boolean;
  breathPenaltyRemainingS: number;
  swayMultiplier: number;
}

export interface FiredShotRecord {
  readonly weaponId: RosterWeaponId;
  readonly slot: LoadoutSlotName;
  readonly shotNumberInBurst: number;
  /** Magazine count immediately before consuming the round (`V-WPN-004`). */
  readonly preFireMag: number;
  readonly postFireMag: number;
  readonly spreadRad: number;
  readonly dir: Vec3;
  readonly kickPitchRad: number;
  readonly kickYawRad: number;
}

export interface WeaponRigState {
  readonly loadout: Readonly<LoadoutSpec>;
  readonly slots: Record<LoadoutSlotName, WeaponSlotAmmoState>;
  equippedSlot: LoadoutSlotName;
  pendingSlot: LoadoutSlotName | null;
  phase: HandlingPhase;
  switchElapsedS: number;
  holsterDurationS: number;
  drawDurationS: number;
  reloadElapsedS: number;
  reloadDurationS: number;
  reloadSeatS: number;
  reloadSeated: boolean;
  shellIntervalS: number;
  dryReloadTimerS: number;
  cooldownS: number;
  semiBufferS: number;
  prevFireHeld: boolean;
  prevReloadHeld: boolean;
  burstCount: number;
  sinceLastShotS: number;
  recoilWavePhaseRad: number;
  bloom: number;
  currentSpreadRad: number;
  recoilOffsetPitchRad: number;
  recoilOffsetYawRad: number;
  recoilHoldTimerS: number;
  optics: AimOpticsState;
}

export interface StepWeaponRigInput {
  readonly fire?: boolean;
  readonly aim?: boolean;
  readonly reload?: boolean;
  readonly holdBreath?: boolean;
  readonly switchToSlot?: LoadoutSlotName | null;
  readonly moveSpeedMps?: number;
  readonly airborne?: boolean;
  readonly crouching?: boolean;
  readonly viewYaw?: number;
  readonly viewPitch?: number;
}

/** Computes target spread angle in radians from weapon stats and movement/aim state (`V-WPN-005`). */
export function computeTargetSpreadRad(
  stats: Readonly<RosterWeaponStats>,
  params: {
    readonly adsProgress?: number;
    readonly moveSpeedMps?: number;
    readonly airborne?: boolean;
    readonly crouching?: boolean;
    readonly bloom?: number;
  } = {},
): number {
  const ads = Math.min(1, Math.max(0, params.adsProgress ?? 0));
  const moveRatio = Math.min(
    1,
    Math.max(0, (params.moveSpeedMps ?? 0) / MOVE_SPREAD_FULL_SPEED_MPS),
  );
  const bloom = Math.min(1, Math.max(0, params.bloom ?? 0));
  const s = stats.spread;

  const base = s.hip + (s.ads - s.hip) * ads;
  const move = (s.moveHip + (s.moveAds - s.moveHip) * ads) * moveRatio;
  const bloomExtra = (s.bloomHip + (s.bloomAds - s.bloomHip) * ads) * bloom;
  const air = params.airborne ? s.air : 0;
  const crouchSave = params.crouching ? s.crouch * (1 - ads) : 0;

  return Math.max(0, base + move + bloomExtra + air - crouchSave);
}

function viewSpaceToWorld(cx: number, cy: number, cz: number, yaw: number, pitch: number): Vec3 {
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  const sy = Math.sin(yaw);
  const cyaw = Math.cos(yaw);
  const y1 = cy * cp - cz * sp;
  const z1 = cy * sp + cz * cp;
  return {
    x: cx * cyaw + z1 * sy,
    y: y1,
    z: z1 * cyaw - cx * sy,
  };
}

/**
 * Samples a deterministic unit ray direction inside `spreadRad` cone using `rng` (`V-WPN-005`).
 * At `50 m` with `spreadRad = 0.0012` (`m4a1` ADS), all rays intersect `z = -50` within `0.06 m`.
 */
export function sampleShotDirectionInCone(spreadRad: number, rng: Rng, yaw = 0, pitch = 0): Vec3 {
  const phi = rng.float() * Math.PI * 2;
  const r = Math.max(0, spreadRad) * Math.sqrt(rng.float());
  const cx = Math.cos(phi) * r;
  const cy = Math.sin(phi) * r;
  const inv = 1 / Math.sqrt(cx * cx + cy * cy + 1);
  return viewSpaceToWorld(cx * inv, cy * inv, -inv, yaw, pitch);
}

/**
 * Computes the deterministic per-shot recoil kick `(kickPitchRad, kickYawRad)` for 1-based
 * `shotNumberInBurst` (`V-WPN-006`):
 * - Scaled by `0.55` at full ADS (`adsProgress = 1`) and `0.85` while crouched.
 * - Scaled by `lateScale` (`0.38`) after `lateBurst` (`9`) consecutive automatic shots.
 */
export function computeDeterministicRecoilKick(
  stats: Readonly<RosterWeaponStats>,
  shotNumberInBurst: number,
  rng: Rng,
  options: {
    readonly adsProgress?: number;
    readonly crouching?: boolean;
    readonly wavePhaseRad?: number;
  } = {},
): { readonly kickPitchRad: number; readonly kickYawRad: number } {
  const r = stats.recoil;
  const ads = Math.min(1, Math.max(0, options.adsProgress ?? 0));
  const adsMult = 1 + (RECOIL_ADS_SCALE - 1) * ads;
  const crouchMult = options.crouching ? RECOIL_CROUCH_SCALE : 1;
  const postureScale = adsMult * crouchMult;

  const lateMult = stats.auto && shotNumberInBurst > r.lateBurst ? r.lateScale : 1;
  const wavePhase = options.wavePhaseRad ?? 0;

  const rawYaw =
    shotNumberInBurst < r.waveBurst
      ? (rng.float() - 0.5) * r.yawEarly
      : Math.sin(shotNumberInBurst * r.waveFreq + wavePhase) * r.wave +
        (rng.float() - 0.5) * r.yawLate;
  const kickYawRad = rawYaw * postureScale;

  const kickPitchRad =
    r.pitch * lateMult * postureScale * (r.pitchMin + rng.float() * r.pitchRange);

  return { kickPitchRad, kickYawRad };
}

/**
 * True when an enemy at `distanceM` with line of sight sees scope lens glint (`V-WPN-007`):
 * requires aiming (`adsProgress >= 0.5`) a `>= 3.5x` scope with LOS beyond `40 m`.
 */
export function isScopeGlintVisibleToEnemy(
  optics: Pick<AimOpticsState, 'isMagnifiedScope' | 'adsProgress'>,
  distanceM: number,
  hasLineOfSight: boolean,
): boolean {
  return (
    optics.isMagnifiedScope &&
    optics.adsProgress >= 0.5 &&
    hasLineOfSight &&
    Number.isFinite(distanceM) &&
    distanceM > SCOPE_GLINT_MIN_DISTANCE_M
  );
}

/**
 * Spawns a fresh `WeaponRigState` from a preset ID (`'rifleman'`, `'breacher'`, etc.) or a
 * validated `LoadoutSpec` (`V-WPN-002`).
 */
export function createWeaponRigState(
  presetOrLoadout: LoadoutPresetId | LoadoutSpec = 'rifleman',
  weaponTable: Readonly<
    Record<RosterWeaponId, Readonly<RosterWeaponStats>>
  > = DEFAULT_ROSTER_WEAPON_STATS,
): WeaponRigState {
  const loadout: Readonly<LoadoutSpec> =
    typeof presetOrLoadout === 'string'
      ? LOADOUT_PRESETS[presetOrLoadout]
      : Object.freeze({ ...presetOrLoadout });

  const check = validateLoadout(loadout, weaponTable);
  if (!check.valid) {
    throw new RangeError(`Invalid loadout: ${check.reason}`);
  }

  function makeSlotState(id: RosterWeaponId): WeaponSlotAmmoState {
    const st = weaponTable[id];
    return {
      weaponId: id,
      mag: st.magSize,
      reserve: st.reserve,
    };
  }

  const primaryStats = weaponTable[loadout.primary];

  return {
    loadout,
    slots: {
      primary: makeSlotState(loadout.primary),
      sidearm: makeSlotState(loadout.sidearm),
      melee: makeSlotState(loadout.melee),
      lethal: makeSlotState(loadout.lethal),
      tactical: makeSlotState(loadout.tactical),
    },
    equippedSlot: 'primary',
    pendingSlot: null,
    phase: 'ready',
    switchElapsedS: 0,
    holsterDurationS: 0,
    drawDurationS: 0,
    reloadElapsedS: 0,
    reloadDurationS: 0,
    reloadSeatS: 0,
    reloadSeated: false,
    shellIntervalS: 0,
    dryReloadTimerS: -1,
    cooldownS: 0,
    semiBufferS: 0,
    prevFireHeld: false,
    prevReloadHeld: false,
    burstCount: 0,
    sinceLastShotS: 10,
    recoilWavePhaseRad: 0,
    bloom: 0,
    currentSpreadRad: primaryStats.spread.hip,
    recoilOffsetPitchRad: 0,
    recoilOffsetYawRad: 0,
    recoilHoldTimerS: 0,
    optics: {
      optic: primaryStats.optic,
      isMagnifiedScope: isMagnifiedScope(primaryStats.optic),
      adsProgress: 0,
      currentFovDeg: DEFAULT_HIP_FOV_DEG,
      fullScreenReticle: false,
      breathHeldS: 0,
      breathExhausted: false,
      breathPenaltyRemainingS: 0,
      swayMultiplier: 1,
    },
  };
}

function canReloadSlot(
  slotState: WeaponSlotAmmoState,
  stats: Readonly<RosterWeaponStats>,
): boolean {
  if (stats.magSize <= 0 || stats.reloadTac <= 0) return false;
  if (slotState.mag >= stats.magSize) return false;
  return slotState.reserve === UNLIMITED_RESERVE || slotState.reserve > 0;
}

function startReloadOnRig(
  rig: WeaponRigState,
  slotState: WeaponSlotAmmoState,
  stats: Readonly<RosterWeaponStats>,
): void {
  rig.phase = 'reload';
  rig.reloadElapsedS = 0;
  rig.dryReloadTimerS = -1;
  if (stats.shellReload) {
    rig.shellIntervalS = stats.shellLoadTime > 0 ? stats.shellLoadTime : stats.reloadTac;
    rig.reloadDurationS = rig.shellIntervalS;
    rig.reloadSeatS = rig.shellIntervalS;
    rig.reloadSeated = false;
  } else {
    const empty = slotState.mag === 0;
    rig.reloadDurationS = empty ? stats.reloadEmpty : stats.reloadTac;
    rig.reloadSeatS = stats.reloadSeat;
    rig.reloadSeated = false;
    rig.shellIntervalS = 0;
  }
}

/**
 * Steps `rig` by `dt` seconds (`V-WPN-003`..`V-WPN-007`), returning all shots fired during the tick.
 */
export function stepWeaponRig(
  rig: WeaponRigState,
  input: StepWeaponRigInput,
  rng: Rng,
  dt = TICK_DT,
  weaponTable: Readonly<
    Record<RosterWeaponId, Readonly<RosterWeaponStats>>
  > = DEFAULT_ROSTER_WEAPON_STATS,
): FiredShotRecord[] {
  const shots: FiredShotRecord[] = [];
  const fireHeld = Boolean(input.fire);
  const firePressed = fireHeld && !rig.prevFireHeld;
  const reloadHeld = Boolean(input.reload);
  const reloadPressed = reloadHeld && !rig.prevReloadHeld;
  rig.prevFireHeld = fireHeld;
  rig.prevReloadHeld = reloadHeld;

  if (firePressed) {
    rig.semiBufferS = 0.13;
  } else if (rig.semiBufferS > 0) {
    rig.semiBufferS = Math.max(0, rig.semiBufferS - dt);
  }

  if (rig.cooldownS > 0) {
    rig.cooldownS = Math.max(0, rig.cooldownS - dt);
  }

  // 1. Weapon switch request (`V-WPN-003`): cancels reload immediately & runs holster + draw.
  if (
    input.switchToSlot &&
    input.switchToSlot !== rig.equippedSlot &&
    rig.pendingSlot !== input.switchToSlot
  ) {
    const curStats = weaponTable[rig.slots[rig.equippedSlot].weaponId];
    const nextStats = weaponTable[rig.slots[input.switchToSlot].weaponId];
    rig.pendingSlot = input.switchToSlot;
    rig.phase = 'holster';
    rig.switchElapsedS = 0;
    rig.holsterDurationS = curStats.holster;
    rig.drawDurationS = nextStats.draw;
    // Cancel any active reload (unseated rounds stay in reserve; switching back restarts at 0 s).
    rig.reloadElapsedS = 0;
    rig.reloadSeated = false;
    rig.dryReloadTimerS = -1;
    rig.optics.adsProgress = 0;
  }

  // Advance active holster / draw switch (`V-WPN-003`).
  if (rig.phase === 'holster' || rig.phase === 'draw') {
    rig.switchElapsedS += dt;
    if (
      rig.phase === 'holster' &&
      rig.pendingSlot !== null &&
      rig.switchElapsedS + 1e-9 >= rig.holsterDurationS
    ) {
      rig.equippedSlot = rig.pendingSlot;
      rig.phase = 'draw';
      const nextStats = weaponTable[rig.slots[rig.equippedSlot].weaponId];
      rig.optics.optic = nextStats.optic;
      rig.optics.isMagnifiedScope = isMagnifiedScope(nextStats.optic);
      rig.currentSpreadRad = nextStats.spread.hip;
      rig.bloom = 0;
      rig.burstCount = 0;
    }
    if (
      rig.phase === 'draw' &&
      rig.switchElapsedS + 1e-9 >= rig.holsterDurationS + rig.drawDurationS
    ) {
      rig.phase = 'ready';
      rig.pendingSlot = null;
      rig.switchElapsedS = 0;
      rig.cooldownS = 0;
    }
  }

  const slotState = rig.slots[rig.equippedSlot];
  const stats = weaponTable[slotState.weaponId];

  // Manual reload start (`R`) before advancing reload so the press tick counts as its first dt.
  if (rig.phase === 'ready' && reloadPressed && canReloadSlot(slotState, stats)) {
    startReloadOnRig(rig, slotState, stats);
  }

  // 2. Active reload progression & shell-reload fire interrupt (`V-WPN-004`).
  if (rig.phase === 'reload') {
    if (stats.shellReload && (firePressed || fireHeld) && slotState.mag > 0) {
      // Interrupt shell-by-shell reload immediately to fire with current shells in tube!
      rig.phase = 'ready';
      rig.reloadElapsedS = 0;
    } else if (stats.shellReload) {
      rig.reloadElapsedS += dt;
      while (
        rig.reloadElapsedS + 1e-9 >= rig.shellIntervalS &&
        slotState.mag < stats.magSize &&
        (slotState.reserve === UNLIMITED_RESERVE || slotState.reserve > 0)
      ) {
        rig.reloadElapsedS -= rig.shellIntervalS;
        slotState.mag += 1;
        if (slotState.reserve !== UNLIMITED_RESERVE) slotState.reserve -= 1;
      }
      if (
        slotState.mag >= stats.magSize ||
        (slotState.reserve !== UNLIMITED_RESERVE && slotState.reserve <= 0)
      ) {
        rig.phase = 'ready';
        rig.reloadElapsedS = 0;
      }
    } else {
      rig.reloadElapsedS += dt;
      if (!rig.reloadSeated && rig.reloadElapsedS + 1e-9 >= rig.reloadSeatS) {
        const needed = stats.magSize - slotState.mag;
        if (slotState.reserve === UNLIMITED_RESERVE) {
          slotState.mag = stats.magSize;
        } else {
          const loaded = Math.min(needed, slotState.reserve);
          slotState.mag += loaded;
          slotState.reserve -= loaded;
        }
        rig.reloadSeated = true;
      }
      if (rig.reloadElapsedS + 1e-9 >= rig.reloadDurationS) {
        rig.phase = 'ready';
        rig.reloadElapsedS = 0;
        rig.reloadSeated = false;
      }
    }
  }

  // 3. Optics ADS zoom & breath-hold sway (`V-WPN-007`).
  rig.optics.optic = stats.optic;
  rig.optics.isMagnifiedScope = isMagnifiedScope(stats.optic);
  const wantAds = Boolean(input.aim) && rig.phase === 'ready' && stats.optic !== 'none';
  const adsStep = stats.adsTime > 0 ? dt / stats.adsTime : 1;
  rig.optics.adsProgress = wantAds
    ? Math.min(1, rig.optics.adsProgress + adsStep)
    : Math.max(0, rig.optics.adsProgress - adsStep);
  if (wantAds && rig.optics.adsProgress > 1 - 1e-7) rig.optics.adsProgress = 1;
  if (!wantAds && rig.optics.adsProgress < 1e-7) rig.optics.adsProgress = 0;

  const targetFov = OPTIC_TARGET_FOV_DEG[stats.optic];
  rig.optics.currentFovDeg =
    DEFAULT_HIP_FOV_DEG + (targetFov - DEFAULT_HIP_FOV_DEG) * rig.optics.adsProgress;
  rig.optics.fullScreenReticle = rig.optics.isMagnifiedScope && rig.optics.adsProgress >= 1;

  if (rig.optics.isMagnifiedScope && wantAds) {
    if (rig.optics.breathExhausted) {
      rig.optics.swayMultiplier = BREATH_EXHAUSTED_SWAY_MULTIPLIER;
      rig.optics.breathPenaltyRemainingS = Math.max(0, rig.optics.breathPenaltyRemainingS - dt);
      if (rig.optics.breathPenaltyRemainingS <= 1e-9) {
        rig.optics.breathPenaltyRemainingS = 0;
        rig.optics.swayMultiplier = 1;
        if (!input.holdBreath) {
          rig.optics.breathExhausted = false;
          rig.optics.breathHeldS = 0;
        }
      }
    } else if (input.holdBreath) {
      rig.optics.breathHeldS += dt;
      rig.optics.swayMultiplier = 0;
      if (rig.optics.breathHeldS + 1e-9 >= BREATH_HOLD_MAX_S) {
        rig.optics.breathExhausted = true;
        rig.optics.breathPenaltyRemainingS = BREATH_EXHAUSTED_DURATION_S;
      }
    } else {
      rig.optics.breathHeldS = Math.max(0, rig.optics.breathHeldS - dt);
      rig.optics.swayMultiplier = 1;
    }
  } else {
    rig.optics.breathHeldS = 0;
    rig.optics.breathExhausted = false;
    rig.optics.breathPenaltyRemainingS = 0;
    rig.optics.swayMultiplier = stats.optic === 'none' ? 0 : 1;
  }

  // 4. Firing, empty auto-reload (`0.32 s`), spread sampling & recoil kick (`V-WPN-004`..`006`).
  const wantsShot = stats.auto ? fireHeld : firePressed || rig.semiBufferS > 0;
  if (rig.phase === 'ready' && wantsShot && rig.cooldownS <= 1e-9) {
    if (slotState.mag > 0) {
      rig.dryReloadTimerS = -1;
      rig.semiBufferS = 0;
      const preFireMag = slotState.mag;
      slotState.mag -= 1;
      rig.burstCount += 1;
      rig.sinceLastShotS = 0;
      rig.cooldownS = stats.rpm > 0 ? 60 / stats.rpm : 0.5;

      const shotYaw = (input.viewYaw ?? 0) + rig.recoilOffsetYawRad;
      const shotPitch = (input.viewPitch ?? 0) + rig.recoilOffsetPitchRad;
      const spreadUsed = rig.currentSpreadRad;
      const dir = sampleShotDirectionInCone(spreadUsed, rng, shotYaw, shotPitch);

      const kick = computeDeterministicRecoilKick(stats, rig.burstCount, rng, {
        adsProgress: rig.optics.adsProgress,
        crouching: input.crouching,
        wavePhaseRad: rig.recoilWavePhaseRad,
      });

      rig.recoilOffsetPitchRad += kick.kickPitchRad;
      rig.recoilOffsetYawRad += kick.kickYawRad;
      rig.recoilHoldTimerS = RECOIL_HOLD_S;
      rig.bloom = Math.min(1, rig.bloom + stats.spread.bloomPerShot);

      shots.push({
        weaponId: slotState.weaponId,
        slot: rig.equippedSlot,
        shotNumberInBurst: rig.burstCount,
        preFireMag,
        postFireMag: slotState.mag,
        spreadRad: spreadUsed,
        dir,
        kickPitchRad: kick.kickPitchRad,
        kickYawRad: kick.kickYawRad,
      });
    } else if (canReloadSlot(slotState, stats) && rig.dryReloadTimerS < 0) {
      rig.dryReloadTimerS = 0;
    }
  }

  // Advance empty-magazine auto-reload timer (`0.32 s`, `V-WPN-004`).
  if (rig.phase === 'ready' && rig.dryReloadTimerS >= 0) {
    rig.dryReloadTimerS += dt;
    if (rig.dryReloadTimerS + 1e-9 >= AUTO_DRY_RELOAD_DELAY_S && canReloadSlot(slotState, stats)) {
      startReloadOnRig(rig, slotState, stats);
    }
  }

  // 5. Burst reset, bloom decay, spread easing (`18 /s`), and recoil recovery (`6.5 /s` after `0.09 s`).
  if (shots.length === 0) {
    rig.sinceLastShotS += dt;
    if (rig.sinceLastShotS > BURST_RESET_S && rig.burstCount > 0) {
      rig.burstCount = 0;
      rig.recoilWavePhaseRad = rng.float() * Math.PI * 2;
    }
    rig.bloom = Math.max(0, rig.bloom - stats.spread.bloomDecay * dt);
  }

  const targetSpread = computeTargetSpreadRad(stats, {
    adsProgress: rig.optics.adsProgress,
    moveSpeedMps: input.moveSpeedMps ?? 0,
    airborne: input.airborne,
    crouching: input.crouching,
    bloom: rig.bloom,
  });
  const nextSpread =
    targetSpread + (rig.currentSpreadRad - targetSpread) * Math.exp(-SPREAD_EASE_RATE * dt);
  rig.currentSpreadRad = Math.abs(nextSpread - targetSpread) < 1e-7 ? targetSpread : nextSpread;

  if (shots.length === 0) {
    if (rig.recoilHoldTimerS > 0) {
      rig.recoilHoldTimerS = Math.max(0, rig.recoilHoldTimerS - dt);
    } else {
      const decay = Math.exp(-RECOIL_RECOVER_RATE * dt);
      rig.recoilOffsetPitchRad *= decay;
      rig.recoilOffsetYawRad *= decay;
      if (Math.abs(rig.recoilOffsetPitchRad) < 1e-7) rig.recoilOffsetPitchRad = 0;
      if (Math.abs(rig.recoilOffsetYawRad) < 1e-7) rig.recoilOffsetYawRad = 0;
    }
  }

  return shots;
}
