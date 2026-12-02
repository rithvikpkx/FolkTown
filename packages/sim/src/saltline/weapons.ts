/**
 * Weapons: the primary and the sidearm, ported from Saltline's single-player weapon code.
 *
 * Sources (`packages/saltline/src/game/`):
 * - `hands.js:1595-1620, 2871-2896`: weapon definitions; `weapon.js:2586, 2643-2686`: switch and
 *   reload timings;
 * - `hands.js:3629-3765` (`O`): the per-frame attack loop; `hands.js:3471-3507` (`Q`): one attack;
 * - `hands.js:1640-1643, 2916-2917`: recoil kicks; `audio.js:2520-2529, 2696-2713`: `addRecoil` and
 *   the view's recoil spring.
 *
 * Differences from the original, all needed for prediction and snapshots:
 * - Every random draw that moves an attack (spread, kicks, the recoil wave phase) comes from the
 *   seeded `Rng` the caller passes, so client and server roll the same values.
 * - The recoil kept in the view (35% of each kick) is not written to `p.pitch`/`p.yaw`; it is
 *   reported in `ev.kickPitch`/`ev.kickYaw`, which the client adds to its own view angles once,
 *   after first predicting a command (not on replay), so later commands carry it. The other 65%
 *   drives the recoil spring here in `WeaponState`.
 * - State stays on exact grids so a snapshot round trip is lossless: timers count whole ticks or
 *   subticks (1/64 tick) instead of float seconds, and the blends (sprint, aim, spread, bloom,
 *   spring) are re-quantised to 16-bit fixed point each tick.
 * - The attack direction comes from the view angles plus the spring offset (`aimRay`); the camera's
 *   shake, bob and landing dip stay cosmetic.
 */
import type { Ray } from './hitbox.ts';
import type { Rng } from './rng.ts';
import { Btn, type Command, TICK_DT, TICK_RATE, type Vec3 } from './types.ts';

// ---------------------------------------------------------------------------------------------
// Constants

/** Weapon slots. */
export const Slot = { PRIMARY: 0, SIDEARM: 1 } as const;

/**
 * What a weapon is doing. `WeaponState.action` holds READY, RELOAD, HOLSTER or DRAW;
 * `WeaponState.phase` adds ATTACKING for 0.14 s after each attack (presentation).
 */
export const WeaponPhase = { READY: 0, ATTACKING: 1, RELOAD: 2, HOLSTER: 3, DRAW: 4 } as const;

/** A reserve value meaning "never runs out". */
export const UNLIMITED = -1;

/** Capacity of `WeaponEvents.attacks`: the most attacks one tick can produce. */
export const MAX_ATTACKS_PER_TICK = 3;

/** Subticks per tick: timers that need sub-tick precision count in 1/64 ticks. */
export const SUBTICKS = 64;

/** Bytes `writeWeaponState` writes. */
export const WEAPON_STATE_BYTES = 33;

/** Camera pitch limit (radians) once the spring offset is added (`audio.js:2711`). */
const VIEW_PITCH_LIMIT = 1.55;
/** How long the ATTACKING phase shows after an attack (s), as the original's "firing" state. */
const ATTACK_SHOW = 0.14;
/** Lowest a resting cooldown may sit, in subticks (the original clamps at -0.001 s). */
const COOLDOWN_FLOOR = -4;
/** Fixed-point scales: blends in [0, 1], the spread angle, spring angles (all powers of two). */
const BLEND_SCALE = 32768;
const SPREAD_SCALE = 262144;
const ANGLE_SCALE = 65536;
/** Largest spread the snapshot can carry (radians). */
const SPREAD_MAX = 65535 / SPREAD_SCALE;
/** Largest spring angle the snapshot can carry (radians). */
const ANGLE_MAX = 32767 / ANGLE_SCALE;
/** u8 reserve value on the wire for `UNLIMITED`. */
const WIRE_UNLIMITED = 255;
const TWO_PI = Math.PI * 2;

// ---------------------------------------------------------------------------------------------
// Tuning

/** One weapon's numbers. Times are seconds, angles radians. */
export interface WeaponDef {
  /** Rounds per magazine. */
  magSize: number;
  /** Starting reserve, or `UNLIMITED`. */
  reserve: number;
  /** Attacks per minute at most. */
  rpm: number;
  /** Damage per hit before the head multiplier. */
  damage: number;
  /** Metres an attack reaches. */
  range: number;
  /** True: holding attack repeats. False: one attack per press (buffered `semiBuffer` seconds). */
  auto: boolean;
  /** Seconds from hip to full aim-down-sights. */
  adsTime: number;
  /** Spread cone half-angle at rest, from the hip and aiming. */
  spreadHip: number;
  spreadAds: number;
  /** Extra spread at full movement speed, from the hip and aiming. */
  spreadMoveHip: number;
  spreadMoveAds: number;
  /** Extra spread at full bloom, from the hip and aiming. */
  spreadBloomHip: number;
  spreadBloomAds: number;
  /** Extra spread while airborne. */
  spreadAir: number;
  /** Spread removed while crouched (from the hip; none when aiming). */
  spreadCrouch: number;
  /** Bloom added per attack (bloom saturates at 1). */
  bloomPerAttack: number;
  /** Bloom lost per second. */
  bloomDecay: number;
  /** Reload duration with rounds left, and from empty. */
  reloadTac: number;
  reloadEmpty: number;
  /** When, during a reload, the rounds move from the reserve into the magazine. */
  reloadSeat: number;
  /** Upward kick per attack: recoilPitch x (recoilPitchMin + rnd x recoilPitchRange). */
  recoilPitch: number;
  recoilPitchMin: number;
  recoilPitchRange: number;
  /** After this many attacks in a burst, the upward kick is scaled by recoilLateScale. */
  recoilLateBurst: number;
  recoilLateScale: number;
  /** Sideways kick: random +-recoilYawEarly/2 for the first recoilWaveBurst-1 attacks... */
  recoilYawEarly: number;
  recoilWaveBurst: number;
  /** ...then a wave sin(burst x recoilWaveFreq + phase) x recoilWave plus +-recoilYawLate/2. */
  recoilWave: number;
  recoilWaveFreq: number;
  recoilYawLate: number;
}

/** All weapon tuning. `Tuning` (tuning.ts) holds one as `weapons`. */
export interface WeaponTuning {
  primary: WeaponDef;
  sidearm: WeaponDef;
  /** Damage multiplier on the head volume. */
  headMultiplier: number;
  /** Seconds to put the current weapon away, then to bring the next one up. */
  holster: number;
  draw: number;
  /** Seconds a semi-automatic press stays buffered while the weapon cycles. */
  semiBuffer: number;
  /** No attacking while the sprint blend is at or above this. */
  sprintLockout: number;
  /** No aiming down sights while the sprint blend is at or above this. */
  adsSprintLimit: number;
  /** Rate (1/s) at which the sprint blend follows sprinting. */
  sprintRate: number;
  /** Seconds without attacking before the burst (recoil pattern) restarts. */
  burstReset: number;
  /** Rate (1/s) at which the spread follows its target. */
  spreadRate: number;
  /** Horizontal speed (m/s) at which movement spread reaches its full value. */
  moveSpreadSpeed: number;
  /** Seconds a dry semi-automatic press blocks the next one. */
  dryCooldown: number;
  /** Seconds after a dry attack before an automatic reload (automatic, semi-automatic). */
  autoDryReload: number;
  semiDryReload: number;
  /** Most attacks one tick may produce (at most `MAX_ATTACKS_PER_TICK`). */
  maxAttacksPerTick: number;
  /** Recoil scale at full aim-down-sights, and while crouched. */
  recoilAds: number;
  recoilCrouch: number;
  /** Share of each kick kept in the view angles (reported in `ev.kickPitch/kickYaw`). */
  recoilKeep: number;
  /** Seconds the spring holds its target after a kick before recovering. */
  springHold: number;
  /** Rates (1/s): the spring target's recovery, and the visual offset following the target. */
  springRecover: number;
  springApply: number;
  /** Spring target limits (radians; at most 0.49). */
  springPitchMax: number;
  springYawMax: number;
  /** 1: attacks follow the spring's visual offset, as from the original's camera. 0: view only. */
  springAim: number;
  /** Range (radians) of the random phase of the primary's sideways recoil wave. */
  recoilPhaseRange: number;
}

/** Fresh default weapon tuning: the original's numbers. */
export function createWeaponTuning(): WeaponTuning {
  return {
    primary: {
      magSize: 30,
      reserve: 150,
      rpm: 720,
      damage: 26,
      range: 300,
      auto: true,
      adsTime: 0.18,
      spreadHip: 0.0125,
      spreadAds: 0.0012,
      spreadMoveHip: 0.013,
      spreadMoveAds: 0.004,
      spreadBloomHip: 0.0065,
      spreadBloomAds: 0.0022,
      spreadAir: 0.022,
      spreadCrouch: 0.002,
      bloomPerAttack: 0.17,
      bloomDecay: 1.5,
      reloadTac: 2.24,
      reloadEmpty: 2.72,
      reloadSeat: 1.44,
      recoilPitch: 0.0068,
      recoilPitchMin: 0.85,
      recoilPitchRange: 0.3,
      recoilLateBurst: 9,
      recoilLateScale: 0.38,
      recoilYawEarly: 0.0022,
      recoilWaveBurst: 4,
      recoilWave: 0.0042,
      recoilWaveFreq: 0.57,
      recoilYawLate: 0.002,
    },
    sidearm: {
      magSize: 15,
      reserve: UNLIMITED,
      rpm: 420,
      damage: 34,
      range: 120,
      auto: false,
      adsTime: 0.14,
      spreadHip: 0.0105,
      spreadAds: 0.0017,
      spreadMoveHip: 0.0065,
      spreadMoveAds: 0.003,
      spreadBloomHip: 0.0085,
      spreadBloomAds: 0.003,
      spreadAir: 0.018,
      spreadCrouch: 0.002,
      bloomPerAttack: 0.3,
      bloomDecay: 2.8,
      reloadTac: 1.5,
      reloadEmpty: 1.9,
      reloadSeat: 1.13,
      recoilPitch: 0.0092,
      recoilPitchMin: 0.9,
      recoilPitchRange: 0.2,
      recoilLateBurst: 9,
      recoilLateScale: 1,
      recoilYawEarly: 0.005,
      recoilWaveBurst: 4,
      recoilWave: 0,
      recoilWaveFreq: 0.57,
      recoilYawLate: 0.005,
    },
    headMultiplier: 2.2,
    holster: 0.28,
    draw: 0.32,
    semiBuffer: 0.13,
    sprintLockout: 0.45,
    adsSprintLimit: 0.35,
    sprintRate: 9,
    burstReset: 0.24,
    spreadRate: 18,
    moveSpreadSpeed: 6,
    dryCooldown: 0.12,
    autoDryReload: 0.32,
    semiDryReload: 0.28,
    maxAttacksPerTick: 3,
    recoilAds: 0.55,
    recoilCrouch: 0.85,
    recoilKeep: 0.35,
    springHold: 0.09,
    springRecover: 6.5,
    springApply: 34,
    springPitchMax: 0.3,
    springYawMax: 0.2,
    springAim: 1,
    recoilPhaseRange: 6.28,
  };
}

/** The original's numbers, frozen (the weapon definitions too): use `createWeaponTuning` to change one. */
export const DEFAULT_WEAPON_TUNING: Readonly<WeaponTuning> = freezeTuning(createWeaponTuning());

function freezeTuning(t: WeaponTuning): Readonly<WeaponTuning> {
  Object.freeze(t.primary);
  Object.freeze(t.sidearm);
  return Object.freeze(t);
}

/** The definition of the weapon in `slot`. */
export function weaponDef(t: Readonly<WeaponTuning>, slot: number): WeaponDef {
  return slot === Slot.SIDEARM ? t.sidearm : t.primary;
}

// ---------------------------------------------------------------------------------------------
// State

/**
 * One player's weapons. Flat (no nested objects) so copies, snapshots and the wire codec stay
 * simple. Units are noted per field; every value stays on the grid the codec writes.
 */
export interface WeaponState {
  /** Equipped `Slot`. During a switch's holster phase this is still the outgoing weapon. */
  slot: number;
  /** Derived each tick: a `WeaponPhase` for presentation and snapshots. */
  phase: number;
  primaryAmmo: number;
  /** Rounds in reserve, or `UNLIMITED`. */
  primaryReserve: number;
  sidearmAmmo: number;
  sidearmReserve: number;
  /** `Btn` bits of the previous command, for press edges (attack, reload, slots). */
  prevButtons: number;
  /** Subticks until the next attack is allowed (<= 0: ready). */
  cooldown: number;
  /** Ticks a semi-automatic press stays buffered (0: none). */
  semiBuffer: number;
  /** A dry attack was already reported for this hold (automatic weapons). */
  dryDone: boolean;
  /** Ticks until an automatic reload after a dry attack (0: none). */
  autoReload: number;
  /** READY, RELOAD, HOLSTER or DRAW (`WeaponPhase`). */
  action: number;
  /** Subticks into the current action. */
  actionT: number;
  /** The current reload started from an empty magazine (the longer reload). */
  reloadEmpty: boolean;
  /** The current reload has already moved rounds into the magazine. */
  reloadSeated: boolean;
  /** The `Slot` a switch is heading to. */
  switchTo: number;
  /** Ticks since the last attack (saturates at 255). */
  sinceAttack: number;
  /** Attacks in the current burst (saturates at 255). */
  burst: number;
  /** Phase of the primary's sideways recoil wave, in 1/65536 of `recoilPhaseRange` (u16). */
  recoilPhase: number;
  /** Bloom, 0..1. */
  bloom: number;
  /** Spread cone half-angle (radians), following its target. */
  spread: number;
  /** Linear aim-down-sights progress, 0..1. */
  adsT: number;
  /** Eased aim-down-sights amount, 0..1, derived from `adsT`. Movement reads it. */
  ads: number;
  /** Sprint blend, 0..1. */
  sprint: number;
  /** Recoil spring targets (radians), where the visual offset is heading. */
  springPitch: number;
  springYaw: number;
  /** Recoil spring visual offsets (radians), added to the camera and (see `aimRay`) the aim. */
  viewPitch: number;
  viewYaw: number;
  /** Ticks before the spring targets start recovering (0: recovering). */
  springHold: number;
}

/** A player's weapons as at spawn: full magazines, primary equipped. */
export function createWeaponState(t: WeaponTuning): WeaponState {
  const w: WeaponState = {
    slot: Slot.PRIMARY,
    phase: WeaponPhase.READY,
    primaryAmmo: 0,
    primaryReserve: 0,
    sidearmAmmo: 0,
    sidearmReserve: 0,
    prevButtons: 0,
    cooldown: 0,
    semiBuffer: 0,
    dryDone: false,
    autoReload: 0,
    action: WeaponPhase.READY,
    actionT: 0,
    reloadEmpty: false,
    reloadSeated: false,
    switchTo: Slot.PRIMARY,
    sinceAttack: 255,
    burst: 0,
    recoilPhase: 0,
    bloom: 0,
    spread: 0,
    adsT: 0,
    ads: 0,
    sprint: 0,
    springPitch: 0,
    springYaw: 0,
    viewPitch: 0,
    viewYaw: 0,
    springHold: 0,
  };
  resetWeapon(w, t);
  return w;
}

/**
 * Restores spawn state (the original's `reset`): full magazines and reserves, primary equipped,
 * no reload, switch, cooldown, bloom, aim, sprint or recoil. Keeps the held buttons except attack,
 * so a key held through a respawn does not fire a press edge but a held attack does.
 */
export function resetWeapon(w: WeaponState, t: WeaponTuning): void {
  w.slot = Slot.PRIMARY;
  w.phase = WeaponPhase.READY;
  w.primaryAmmo = t.primary.magSize;
  w.primaryReserve = t.primary.reserve;
  w.sidearmAmmo = t.sidearm.magSize;
  w.sidearmReserve = t.sidearm.reserve;
  w.prevButtons &= ~Btn.ATTACK;
  w.cooldown = 0;
  w.semiBuffer = 0;
  w.dryDone = false;
  w.autoReload = 0;
  w.action = WeaponPhase.READY;
  w.actionT = 0;
  w.reloadEmpty = false;
  w.reloadSeated = false;
  w.switchTo = Slot.PRIMARY;
  w.sinceAttack = 255;
  w.burst = 0;
  w.recoilPhase = 0;
  w.bloom = 0;
  w.spread = quantize(Math.min(t.primary.spreadHip, SPREAD_MAX), SPREAD_SCALE);
  w.adsT = 0;
  w.ads = 0;
  w.sprint = 0;
  w.springPitch = 0;
  w.springYaw = 0;
  w.viewPitch = 0;
  w.viewYaw = 0;
  w.springHold = 0;
}

/** Copies every field of `src` into `dst` and returns `dst`. */
export function copyWeaponState(dst: WeaponState, src: WeaponState): WeaponState {
  dst.slot = src.slot;
  dst.phase = src.phase;
  dst.primaryAmmo = src.primaryAmmo;
  dst.primaryReserve = src.primaryReserve;
  dst.sidearmAmmo = src.sidearmAmmo;
  dst.sidearmReserve = src.sidearmReserve;
  dst.prevButtons = src.prevButtons;
  dst.cooldown = src.cooldown;
  dst.semiBuffer = src.semiBuffer;
  dst.dryDone = src.dryDone;
  dst.autoReload = src.autoReload;
  dst.action = src.action;
  dst.actionT = src.actionT;
  dst.reloadEmpty = src.reloadEmpty;
  dst.reloadSeated = src.reloadSeated;
  dst.switchTo = src.switchTo;
  dst.sinceAttack = src.sinceAttack;
  dst.burst = src.burst;
  dst.recoilPhase = src.recoilPhase;
  dst.bloom = src.bloom;
  dst.spread = src.spread;
  dst.adsT = src.adsT;
  dst.ads = src.ads;
  dst.sprint = src.sprint;
  dst.springPitch = src.springPitch;
  dst.springYaw = src.springYaw;
  dst.viewPitch = src.viewPitch;
  dst.viewYaw = src.viewYaw;
  dst.springHold = src.springHold;
  return dst;
}

/** Rounds in the equipped weapon's magazine. */
export function currentAmmo(w: WeaponState): number {
  return w.slot === Slot.SIDEARM ? w.sidearmAmmo : w.primaryAmmo;
}

/** The equipped weapon's reserve, or `UNLIMITED`. */
export function currentReserve(w: WeaponState): number {
  return w.slot === Slot.SIDEARM ? w.sidearmReserve : w.primaryReserve;
}

/**
 * The slot button that swaps weapons (the original's swap key): SLOT2 when the primary is
 * equipped or being switched to, else SLOT1. Compute it once when the key goes down and hold that
 * same bit until release, because the answer changes as soon as the switch starts.
 */
export function swapButton(w: WeaponState): number {
  const target = w.action === WeaponPhase.HOLSTER ? w.switchTo : w.slot;
  return target === Slot.PRIMARY ? Btn.SLOT2 : Btn.SLOT1;
}

// ---------------------------------------------------------------------------------------------
// Snapshot codec

/**
 * Writes `w` as `WEAPON_STATE_BYTES` little-endian bytes at `offset`; returns the new offset.
 * Lossless for every state `stepWeapon`, `createWeaponState` and `resetWeapon` produce.
 */
export function writeWeaponState(view: DataView, offset: number, w: WeaponState): number {
  const o = offset;
  view.setUint8(
    o,
    (w.slot & 1) |
      ((w.switchTo & 1) << 1) |
      (w.dryDone ? 4 : 0) |
      (w.reloadEmpty ? 8 : 0) |
      (w.reloadSeated ? 16 : 0) |
      ((w.action & 7) << 5),
  );
  view.setUint8(o + 1, w.prevButtons);
  view.setUint8(o + 2, w.primaryAmmo);
  view.setUint8(o + 3, w.primaryReserve < 0 ? WIRE_UNLIMITED : w.primaryReserve);
  view.setUint8(o + 4, w.sidearmAmmo);
  view.setUint8(o + 5, w.sidearmReserve < 0 ? WIRE_UNLIMITED : w.sidearmReserve);
  view.setInt16(o + 6, w.cooldown, true);
  view.setUint16(o + 8, w.actionT, true);
  view.setUint8(o + 10, w.semiBuffer);
  view.setUint8(o + 11, w.autoReload);
  view.setUint8(o + 12, w.springHold);
  view.setUint8(o + 13, w.sinceAttack);
  view.setUint8(o + 14, w.burst);
  view.setUint16(o + 15, w.recoilPhase, true);
  view.setUint16(o + 17, Math.round(w.adsT * BLEND_SCALE), true);
  view.setUint16(o + 19, Math.round(w.sprint * BLEND_SCALE), true);
  view.setUint16(o + 21, Math.round(w.spread * SPREAD_SCALE), true);
  view.setUint16(o + 23, Math.round(w.bloom * BLEND_SCALE), true);
  view.setInt16(o + 25, Math.round(w.springPitch * ANGLE_SCALE), true);
  view.setInt16(o + 27, Math.round(w.springYaw * ANGLE_SCALE), true);
  view.setInt16(o + 29, Math.round(w.viewPitch * ANGLE_SCALE), true);
  view.setInt16(o + 31, Math.round(w.viewYaw * ANGLE_SCALE), true);
  return o + WEAPON_STATE_BYTES;
}

/** Reads what `writeWeaponState` wrote into `w` (recomputing `ads` and `phase`); returns the new offset. */
export function readWeaponState(view: DataView, offset: number, w: WeaponState): number {
  const o = offset;
  const flags = view.getUint8(o);
  w.slot = flags & 1;
  w.switchTo = (flags >> 1) & 1;
  w.dryDone = (flags & 4) !== 0;
  w.reloadEmpty = (flags & 8) !== 0;
  w.reloadSeated = (flags & 16) !== 0;
  w.action = (flags >> 5) & 7;
  w.prevButtons = view.getUint8(o + 1);
  w.primaryAmmo = view.getUint8(o + 2);
  const pr = view.getUint8(o + 3);
  w.primaryReserve = pr === WIRE_UNLIMITED ? UNLIMITED : pr;
  w.sidearmAmmo = view.getUint8(o + 4);
  const sr = view.getUint8(o + 5);
  w.sidearmReserve = sr === WIRE_UNLIMITED ? UNLIMITED : sr;
  w.cooldown = view.getInt16(o + 6, true);
  w.actionT = view.getUint16(o + 8, true);
  w.semiBuffer = view.getUint8(o + 10);
  w.autoReload = view.getUint8(o + 11);
  w.springHold = view.getUint8(o + 12);
  w.sinceAttack = view.getUint8(o + 13);
  w.burst = view.getUint8(o + 14);
  w.recoilPhase = view.getUint16(o + 15, true);
  w.adsT = view.getUint16(o + 17, true) / BLEND_SCALE;
  w.sprint = view.getUint16(o + 19, true) / BLEND_SCALE;
  w.spread = view.getUint16(o + 21, true) / SPREAD_SCALE;
  w.bloom = view.getUint16(o + 23, true) / BLEND_SCALE;
  w.springPitch = view.getInt16(o + 25, true) / ANGLE_SCALE;
  w.springYaw = view.getInt16(o + 27, true) / ANGLE_SCALE;
  w.viewPitch = view.getInt16(o + 29, true) / ANGLE_SCALE;
  w.viewYaw = view.getInt16(o + 31, true) / ANGLE_SCALE;
  w.ads = smootherstep(w.adsT);
  w.phase = derivePhase(w);
  return o + WEAPON_STATE_BYTES;
}

// ---------------------------------------------------------------------------------------------
// Events

/** One attack, carrying what hitscan needs. */
export interface AttackEvent {
  /** `Slot` of the weapon used. */
  weapon: number;
  /** Sequence number of the command that produced it. */
  seq: number;
  /** Eye position. */
  origin: Vec3;
  /** Unit direction, spread applied. */
  dir: Vec3;
}

/** What one `stepWeapon` call did. `StepEvents` (state.ts) extends this. */
export interface WeaponEvents {
  /** Attacks this tick; their data is in `attacks[0 .. attackCount - 1]`. */
  attackCount: number;
  /** Fixed-length (`MAX_ATTACKS_PER_TICK`) buffer, reused. */
  attacks: AttackEvent[];
  /** Recoil to add to the client's view pitch and yaw (radians), summed over this tick's attacks. */
  kickPitch: number;
  kickYaw: number;
  /** An attack found the magazine empty. */
  dry: boolean;
  reloadStarted: boolean;
  /** Rounds moved into the magazine. */
  reloadSeated: boolean;
  reloadDone: boolean;
  /** A switch began (holster). */
  switchStarted: boolean;
  /** The next weapon was equipped and is being drawn. */
  drawStarted: boolean;
}

/** Empty events with a preallocated attack buffer. */
export function createWeaponEvents(): WeaponEvents {
  const attacks: AttackEvent[] = [];
  for (let i = 0; i < MAX_ATTACKS_PER_TICK; i++) {
    attacks.push({ weapon: 0, seq: 0, origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: -1 } });
  }
  const ev: WeaponEvents = {
    attackCount: 0,
    attacks,
    kickPitch: 0,
    kickYaw: 0,
    dry: false,
    reloadStarted: false,
    reloadSeated: false,
    reloadDone: false,
    switchStarted: false,
    drawStarted: false,
  };
  return ev;
}

/** Clears the weapon fields of `ev` (stepWeapon does this itself first). */
export function clearWeaponEvents(ev: WeaponEvents): void {
  ev.attackCount = 0;
  ev.kickPitch = 0;
  ev.kickYaw = 0;
  ev.dry = false;
  ev.reloadStarted = false;
  ev.reloadSeated = false;
  ev.reloadDone = false;
  ev.switchStarted = false;
  ev.drawStarted = false;
}

// ---------------------------------------------------------------------------------------------
// Step

/** What `stepWeapon` and `aimRay` read from a player: a subset of `PlayerState` (state.ts). */
export interface WeaponPlayer {
  /** Feet position. */
  readonly pos: Vec3;
  readonly vel: Vec3;
  /** View angles (radians), copied from the command by stepPlayer. */
  readonly yaw: number;
  readonly pitch: number;
  /** Eye height above the feet. */
  readonly eye: number;
  readonly onGround: boolean;
  readonly crouching: boolean;
  readonly sprinting: boolean;
  readonly alive: boolean;
  readonly weapon: WeaponState;
}

/**
 * Advances `p.weapon` by one tick of command `c` (after stepPlayer), as the original's `O`:
 * slot buttons and switching, the sprint blend, reloads, attacks (one `AttackEvent` per attack;
 * hits are resolved by hitscan), recoil, aim-down-sights and spread. `rng` must be seeded for
 * this command (`rng.seed(matchSeed, playerId, c.seq)`). Out of play, only the buttons are tracked.
 */
export function stepWeapon(
  p: WeaponPlayer,
  c: Command,
  t: { readonly weapons: Readonly<WeaponTuning> },
  rng: Rng,
  ev: WeaponEvents,
): void {
  const wt = t.weapons;
  const w = p.weapon;
  clearWeaponEvents(ev);
  const buttons = c.buttons;
  if (!p.alive) {
    // The original skips the weapon while out of play and forgets the held attack.
    w.prevButtons = buttons & ~Btn.ATTACK;
    return;
  }
  const pressed = buttons & ~w.prevButtons;
  w.prevButtons = buttons;

  // The view's recoil spring, which the original updates just before the weapon each frame.
  stepSpring(w, wt);

  if (w.sinceAttack < 255) w.sinceAttack++;

  // Slot buttons, then switch progress (a switch begun this tick does not advance).
  let switchBegun = false;
  if (pressed & Btn.SLOT1) switchBegun = selectSlot(w, wt, Slot.PRIMARY, ev);
  else if (pressed & Btn.SLOT2) switchBegun = selectSlot(w, wt, Slot.SIDEARM, ev);
  if (w.action === WeaponPhase.HOLSTER || w.action === WeaponPhase.DRAW) {
    stepSwitch(w, wt, switchBegun, ev);
  }

  const def = weaponDef(wt, w.slot);
  const held = (buttons & Btn.ATTACK) !== 0;
  const press = (pressed & Btn.ATTACK) !== 0;
  const adsHeld = (buttons & Btn.ADS) !== 0;
  if (!held) w.dryDone = false;

  // Sprint blend (uses the reload state from before this tick's reload button).
  const wantSprint = p.sprinting && !held && !adsHeld && w.action !== WeaponPhase.RELOAD;
  w.sprint = approach(
    w.sprint,
    wantSprint ? 1 : 0,
    Math.exp(-wt.sprintRate * TICK_DT),
    BLEND_SCALE,
  );

  // Reload button, then the automatic reload after a dry attack (a reload begun this tick does
  // not advance).
  let reloadBegun = false;
  if (pressed & Btn.RELOAD) reloadBegun = startReload(w, def, ev);
  if (w.autoReload > 0) {
    w.autoReload--;
    if (w.autoReload === 0) reloadBegun = startReload(w, def, ev) || reloadBegun;
  }
  if (w.action === WeaponPhase.RELOAD) {
    if (!reloadBegun) w.actionT += SUBTICKS;
    if (!w.reloadSeated && w.actionT >= subticks(def.reloadSeat)) seatRounds(w, def, ev);
    if (w.actionT >= subticks(w.reloadEmpty ? def.reloadEmpty : def.reloadTac)) {
      w.action = WeaponPhase.READY;
      w.actionT = 0;
      w.reloadEmpty = false;
      w.reloadSeated = false;
      ev.reloadDone = true;
    }
  }

  w.cooldown -= SUBTICKS;
  const ready = w.action === WeaponPhase.READY && w.sprint < wt.sprintLockout;
  const reserve = currentReserve(w);
  if (def.auto) {
    if (held && ready) {
      if (currentAmmo(w) > 0) {
        const max = Math.min(wt.maxAttacksPerTick, MAX_ATTACKS_PER_TICK);
        let n = 0;
        while (w.cooldown <= 0 && currentAmmo(w) > 0 && n < max) {
          attack(p, w, def, wt, c, rng, ev);
          w.cooldown += subticks(60 / def.rpm);
          n++;
        }
      } else if (!w.dryDone) {
        w.dryDone = true;
        ev.dry = true;
        if (reserve !== 0) w.autoReload = triggerTicks(wt.autoDryReload);
      }
    }
  } else {
    if (press) w.semiBuffer = ceilTicks(wt.semiBuffer);
    else if (w.semiBuffer > 0) w.semiBuffer--;
    if (w.semiBuffer > 0 && ready && w.cooldown <= 0) {
      w.semiBuffer = 0;
      if (currentAmmo(w) > 0) {
        attack(p, w, def, wt, c, rng, ev);
        w.cooldown = subticks(60 / def.rpm);
      } else {
        ev.dry = true;
        w.cooldown = subticks(wt.dryCooldown);
        if (reserve !== 0) w.autoReload = triggerTicks(wt.semiDryReload);
      }
    }
  }
  if (w.cooldown < COOLDOWN_FLOOR) w.cooldown = COOLDOWN_FLOOR;

  // The burst ends after a pause; the next one gets a new sideways wave phase.
  if (w.sinceAttack * TICK_DT > wt.burstReset) {
    if (w.burst > 0) w.recoilPhase = rng.u32() >>> 16;
    w.burst = 0;
  }
  w.bloom = quantize(Math.max(0, w.bloom - TICK_DT * def.bloomDecay), BLEND_SCALE);

  // Aim down sights.
  const wantAds = adsHeld && w.action === WeaponPhase.READY && w.sprint < wt.adsSprintLimit;
  w.adsT = quantize(clamp01(w.adsT + (wantAds ? TICK_DT : -TICK_DT) / def.adsTime), BLEND_SCALE);
  w.ads = smootherstep(w.adsT);

  // Spread follows its target (on the snapshot grid, so it settles exactly there); attacks use the
  // value from the end of the previous tick.
  const ads = w.ads;
  const speed = Math.sqrt(p.vel.x * p.vel.x + p.vel.z * p.vel.z);
  const target =
    lerp(def.spreadHip, def.spreadAds, ads) +
    clamp01(speed / wt.moveSpreadSpeed) * lerp(def.spreadMoveHip, def.spreadMoveAds, ads) +
    w.bloom * lerp(def.spreadBloomHip, def.spreadBloomAds, ads) +
    (p.onGround ? 0 : def.spreadAir) -
    (p.crouching ? def.spreadCrouch * (1 - ads) : 0);
  const goal = quantize(Math.min(Math.max(target, 0), SPREAD_MAX), SPREAD_SCALE);
  w.spread = approach(w.spread, goal, Math.exp(-wt.spreadRate * TICK_DT), SPREAD_SCALE);

  w.springPitch = quantize(w.springPitch, ANGLE_SCALE);
  w.springYaw = quantize(w.springYaw, ANGLE_SCALE);
  w.phase = derivePhase(w);
}

/**
 * The attack ray without spread: from the eye along the view angles plus the recoil spring's
 * visual offset (scaled by `springAim`, as `WeaponTuning.springAim`), with the camera's pitch
 * limit. The client's camera should use the same angles so attacks land under the crosshair.
 */
export function aimRay(p: WeaponPlayer, out: Ray, springAim = 1): Ray {
  aimAngles(p, springAim);
  out.origin.x = p.pos.x;
  out.origin.y = p.pos.y + p.eye;
  out.origin.z = p.pos.z;
  viewToWorld(0, 0, -1, aimYaw, aimPitch, out.dir);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Internals

let aimYaw = 0;
let aimPitch = 0;

function aimAngles(p: WeaponPlayer, springAim: number): void {
  const pitch = p.pitch + p.weapon.viewPitch * springAim;
  aimPitch = Math.min(Math.max(pitch, -VIEW_PITCH_LIMIT), VIEW_PITCH_LIMIT);
  aimYaw = p.yaw + p.weapon.viewYaw * springAim;
}

/**
 * Rotates a camera-space vector (x right, y up, -z forward) by the view (three.js Euler order
 * YXZ: yaw about y, then pitch about x) into `out`.
 */
function viewToWorld(x: number, y: number, z: number, yaw: number, pitch: number, out: Vec3): void {
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  const y1 = y * cp - z * sp;
  const z1 = y * sp + z * cp;
  out.x = x * cy + z1 * sy;
  out.y = y1;
  out.z = z1 * cy - x * sy;
}

/** One attack (the original's `Q`): ammo, the spread cone, the event, recoil and bloom. */
function attack(
  p: WeaponPlayer,
  w: WeaponState,
  def: WeaponDef,
  wt: WeaponTuning,
  c: Command,
  rng: Rng,
  ev: WeaponEvents,
): void {
  if (w.slot === Slot.SIDEARM) w.sidearmAmmo--;
  else w.primaryAmmo--;
  if (w.burst < 255) w.burst++;
  w.sinceAttack = 0;

  // A random point in the spread cone, in camera space, then into the world.
  const angle = rng.float() * TWO_PI;
  const radius = Math.tan(w.spread) * Math.sqrt(rng.float());
  let cx = Math.cos(angle) * radius;
  let cy = Math.sin(angle) * radius;
  const inv = 1 / Math.sqrt(cx * cx + cy * cy + 1);
  cx *= inv;
  cy *= inv;
  const a = ev.attacks[ev.attackCount];
  if (a !== undefined) {
    aimAngles(p, wt.springAim);
    a.weapon = w.slot;
    a.seq = c.seq;
    a.origin.x = p.pos.x;
    a.origin.y = p.pos.y + p.eye;
    a.origin.z = p.pos.z;
    viewToWorld(cx, cy, -inv, aimYaw, aimPitch, a.dir);
    ev.attackCount++;
  }

  // Recoil (the original draws the sidearm's pitch first; the order only has to be fixed).
  const scale = lerp(1, wt.recoilAds, w.ads) * (p.crouching ? wt.recoilCrouch : 1);
  const b = w.burst;
  const kickYaw =
    (b < def.recoilWaveBurst
      ? (rng.float() - 0.5) * def.recoilYawEarly
      : Math.sin(b * def.recoilWaveFreq + w.recoilPhase * (wt.recoilPhaseRange / 65536)) *
          def.recoilWave +
        (rng.float() - 0.5) * def.recoilYawLate) * scale;
  const kickPitch =
    def.recoilPitch *
    (b <= def.recoilLateBurst ? 1 : def.recoilLateScale) *
    scale *
    (def.recoilPitchMin + rng.float() * def.recoilPitchRange);
  addRecoil(w, wt, kickPitch, kickYaw, ev);
  w.bloom = Math.min(1, w.bloom + def.bloomPerAttack);
}

/** The original's `addRecoil`: part of the kick stays in the view, the rest drives the spring. */
function addRecoil(
  w: WeaponState,
  wt: WeaponTuning,
  pitch: number,
  yaw: number,
  ev: WeaponEvents,
): void {
  const keep = wt.recoilKeep;
  ev.kickPitch += pitch * keep;
  ev.kickYaw += yaw * keep;
  const maxP = Math.min(wt.springPitchMax, ANGLE_MAX);
  const maxY = Math.min(wt.springYawMax, ANGLE_MAX);
  const sp = w.springPitch + pitch * (1 - keep);
  const sy = w.springYaw + yaw * (1 - keep);
  w.springPitch = Math.min(Math.max(sp, -maxP), maxP);
  w.springYaw = Math.min(Math.max(sy, -maxY), maxY);
  w.springHold = ceilTicks(wt.springHold);
}

/** The view's spring update: hold, then recover the target; the visual offset follows it. */
function stepSpring(w: WeaponState, wt: WeaponTuning): void {
  if (w.springHold > 0) w.springHold--;
  if (w.springHold === 0) {
    const k = Math.exp(-wt.springRecover * TICK_DT);
    w.springPitch = approach(w.springPitch, 0, k, ANGLE_SCALE);
    w.springYaw = approach(w.springYaw, 0, k, ANGLE_SCALE);
  }
  const k = Math.exp(-wt.springApply * TICK_DT);
  w.viewPitch = approach(w.viewPitch, w.springPitch, k, ANGLE_SCALE);
  w.viewYaw = approach(w.viewYaw, w.springYaw, k, ANGLE_SCALE);
}

/**
 * The original's `U`: asks for the weapon in `to`. Returns true when a switch (re)starts this
 * tick, so it does not advance until the next.
 */
function selectSlot(w: WeaponState, wt: WeaponTuning, to: number, ev: WeaponEvents): boolean {
  if (w.action === WeaponPhase.HOLSTER) {
    w.switchTo = to; // retarget, keeping the holster progress
    return false;
  }
  if (to === w.slot) return false;
  if (w.action === WeaponPhase.DRAW) {
    // Mid-draw: put it away from as far as it got.
    const drawn = clamp01(w.actionT / subticks(wt.draw));
    beginSwitch(w, to, Math.round(subticks(wt.holster) * (1 - drawn)), ev);
  } else {
    beginSwitch(w, to, 0, ev);
  }
  return true;
}

/** The original's `L`: cancels any reload and starts holstering toward `to`. */
function beginSwitch(w: WeaponState, to: number, t0: number, ev: WeaponEvents): void {
  // A cancelled reload keeps rounds it already seated.
  w.reloadEmpty = false;
  w.reloadSeated = false;
  w.autoReload = 0;
  w.semiBuffer = 0;
  w.action = WeaponPhase.HOLSTER;
  w.actionT = t0;
  w.switchTo = to;
  ev.switchStarted = true;
}

/** The original's `k`: holster, equip, draw. */
function stepSwitch(w: WeaponState, wt: WeaponTuning, begun: boolean, ev: WeaponEvents): void {
  if (!begun) w.actionT += SUBTICKS;
  if (w.action === WeaponPhase.HOLSTER) {
    const holster = subticks(wt.holster);
    if (w.actionT >= holster) {
      equip(w, w.switchTo);
      w.action = WeaponPhase.DRAW;
      w.actionT = Math.min(w.actionT - holster, subticks(wt.draw * 0.5));
      ev.drawStarted = true;
    }
  } else if (w.actionT >= subticks(wt.draw)) {
    w.action = WeaponPhase.READY;
    w.actionT = 0;
  }
}

/** The original's `_`: makes `slot` current and clears per-weapon timing. */
function equip(w: WeaponState, slot: number): void {
  w.slot = slot;
  w.cooldown = 0;
  w.semiBuffer = 0;
  w.dryDone = false;
  w.burst = 0;
  w.bloom = 0;
  w.adsT = 0;
  w.ads = 0;
  w.autoReload = 0;
}

/** The original's `z`: starts a reload if one is possible. */
function startReload(w: WeaponState, def: WeaponDef, ev: WeaponEvents): boolean {
  if (w.action !== WeaponPhase.READY) return false;
  const ammo = currentAmmo(w);
  if (ammo >= def.magSize || currentReserve(w) === 0) return false;
  w.action = WeaponPhase.RELOAD;
  w.actionT = 0;
  w.reloadEmpty = ammo <= 0;
  w.reloadSeated = false;
  w.autoReload = 0;
  ev.reloadStarted = true;
  return true;
}

/** Moves rounds from the reserve into the magazine (the original's "magin" moment). */
function seatRounds(w: WeaponState, def: WeaponDef, ev: WeaponEvents): void {
  const ammo = currentAmmo(w);
  const reserve = currentReserve(w);
  const room = def.magSize - ammo;
  const n = reserve < 0 ? room : Math.min(room, reserve);
  if (w.slot === Slot.SIDEARM) {
    w.sidearmAmmo = ammo + n;
    if (reserve >= 0) w.sidearmReserve = reserve - n;
  } else {
    w.primaryAmmo = ammo + n;
    if (reserve >= 0) w.primaryReserve = reserve - n;
  }
  w.reloadSeated = true;
  ev.reloadSeated = true;
}

function derivePhase(w: WeaponState): number {
  if (w.action !== WeaponPhase.READY) return w.action;
  return w.sinceAttack * TICK_DT < ATTACK_SHOW ? WeaponPhase.ATTACKING : WeaponPhase.READY;
}

/** Seconds to subticks. */
function subticks(sec: number): number {
  return Math.round(sec * TICK_RATE * SUBTICKS);
}

/** Ticks a countdown stays positive when it must cover `sec` seconds (valid while > 0). */
function ceilTicks(sec: number): number {
  return Math.ceil(sec * TICK_RATE - 1e-9);
}

/** Ticks until a countdown of `sec` seconds goes negative (the tick it would trigger). */
function triggerTicks(sec: number): number {
  return Math.floor(sec * TICK_RATE + 1e-9) + 1;
}

/**
 * Rounds `x` to a multiple of 1/`scale` (a power of two, so the result is exact). `+ 0` turns -0
 * into 0, as the snapshot decodes it.
 */
function quantize(x: number, scale: number): number {
  return Math.round(x * scale) / scale + 0;
}

/**
 * Exponential approach of `cur` toward `target` by factor `k` per tick (the original's `j0`), with
 * the remaining gap truncated onto the 1/`scale` grid so it reaches `target` exactly. Both inputs
 * must already lie on the grid. Never returns -0.
 */
function approach(cur: number, target: number, k: number, scale: number): number {
  return target + Math.trunc((cur - target) * k * scale) / scale + 0;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(x: number): number {
  return Math.min(Math.max(x, 0), 1);
}

/** The original's `Ot`: smootherstep of clamp01(x). */
function smootherstep(x: number): number {
  const n = clamp01(x);
  return n * n * n * (n * (6 * n - 15) + 10);
}
