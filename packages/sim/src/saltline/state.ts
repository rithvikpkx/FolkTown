/**
 * Player state: everything prediction replays for one player, and its snapshot layout.
 *
 * Field names follow audio.js `xE` where it has one (`A.pos`, `A.health`, …); the closure
 * variables of `N` get descriptive names (`r` → `coyoteTicks`, `f` → `stride`, …).
 */

import {
  clearMoveEvents,
  createMoveEvents,
  DAMAGE_TICKS_MAX,
  horizontalSpeed,
  type MoveEvents,
  TIMER_SPENT,
} from './player.ts';
import type { Tuning } from './tuning.ts';
import type { Vec3 } from './types.ts';
import {
  clearWeaponEvents,
  copyWeaponState,
  createWeaponEvents,
  createWeaponState,
  readWeaponState,
  resetWeapon,
  WEAPON_STATE_BYTES,
  type WeaponEvents,
  type WeaponState,
  writeWeaponState,
} from './weapons.ts';

export interface PlayerState {
  /** Feet position, m. */
  pos: Vec3;
  /** Velocity, m/s. */
  vel: Vec3;
  /** View yaw and pitch, rad. stepPlayer copies them from each command while in play. */
  yaw: number;
  pitch: number;
  onGround: boolean;
  crouching: boolean;
  sprinting: boolean;
  /** Horizontal speed after the last step, m/s; 0 while out of play. */
  speed: number;
  /** Eye height above the feet, m, easing between standing and crouched (`s` in audio.js). */
  eye: number;
  health: number;
  /** From `Tuning.move.maxHealth`; not part of the snapshot. */
  maxHealth: number;
  /** In play. False from elimination until `resetPlayer`. */
  alive: boolean;
  /** Spawn protection: damage is ignored. Set by the match rules. */
  invulnerable: boolean;
  /** Buttons of the previous command, for press detection. */
  buttons: number;
  /** Ticks since the coyote window was last refilled on the ground; TIMER_SPENT once used (`r`). */
  coyoteTicks: number;
  /** Ticks since jump was pressed; TIMER_SPENT when no press is buffered (`a`). */
  jumpTicks: number;
  /** Airborne ticks in a row, saturating at TIMER_SPENT (`c`). */
  airTicks: number;
  /** Fastest fall during the current airborne stretch, m/s (`u`). */
  fallSpeed: number;
  /** Footstep phase in strides (`f`). */
  stride: number;
  /** Ticks since damage, saturating at DAMAGE_TICKS_MAX; a reset starts it there (`T`). */
  damageTicks: number;
  /** Last grounded spot on dry land; a sea rescue returns here (`C`). */
  lastSafe: Vec3;
  weapon: WeaponState;
}

/** A player in play at the origin, as `xE` creates it before its first reset. */
export function createPlayerState(t: Tuning): PlayerState {
  return {
    pos: { x: 0, y: 0, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    onGround: true,
    crouching: false,
    sprinting: false,
    speed: 0,
    eye: t.move.standEye,
    health: t.move.maxHealth,
    maxHealth: t.move.maxHealth,
    alive: true,
    invulnerable: false,
    buttons: 0,
    coyoteTicks: TIMER_SPENT,
    jumpTicks: TIMER_SPENT,
    airTicks: 0,
    fallSpeed: 0,
    stride: 0,
    damageTicks: DAMAGE_TICKS_MAX,
    lastSafe: { x: 0, y: 0, z: 0 },
    weapon: createWeaponState(t.weapons),
  };
}

/**
 * Puts the player back in play at a spawn point, like audio.js `reset()` (2469–2505), and resets
 * the weapon. `buttons` is kept, so a jump held through the respawn doesn't count as a press.
 */
export function resetPlayer(
  p: PlayerState,
  x: number,
  y: number,
  z: number,
  yaw: number,
  t: Tuning,
): void {
  p.pos.x = x;
  p.pos.y = y;
  p.pos.z = z;
  p.yaw = yaw;
  p.pitch = 0;
  p.vel.x = 0;
  p.vel.y = 0;
  p.vel.z = 0;
  p.maxHealth = t.move.maxHealth;
  p.health = p.maxHealth;
  p.alive = true;
  p.onGround = true;
  p.sprinting = false;
  p.crouching = false;
  p.invulnerable = false;
  p.speed = 0;
  p.eye = t.move.standEye;
  p.coyoteTicks = TIMER_SPENT;
  p.jumpTicks = TIMER_SPENT;
  p.airTicks = 0;
  p.fallSpeed = 0;
  p.stride = 0;
  p.damageTicks = DAMAGE_TICKS_MAX;
  p.lastSafe.x = x;
  p.lastSafe.y = y;
  p.lastSafe.z = z;
  resetWeapon(p.weapon, t.weapons);
}

/** Copies every field of `src` into `dst` (no allocation) and returns `dst`. */
export function copyPlayerState(dst: PlayerState, src: PlayerState): PlayerState {
  dst.pos.x = src.pos.x;
  dst.pos.y = src.pos.y;
  dst.pos.z = src.pos.z;
  dst.vel.x = src.vel.x;
  dst.vel.y = src.vel.y;
  dst.vel.z = src.vel.z;
  dst.yaw = src.yaw;
  dst.pitch = src.pitch;
  dst.onGround = src.onGround;
  dst.crouching = src.crouching;
  dst.sprinting = src.sprinting;
  dst.speed = src.speed;
  dst.eye = src.eye;
  dst.health = src.health;
  dst.maxHealth = src.maxHealth;
  dst.alive = src.alive;
  dst.invulnerable = src.invulnerable;
  dst.buttons = src.buttons;
  dst.coyoteTicks = src.coyoteTicks;
  dst.jumpTicks = src.jumpTicks;
  dst.airTicks = src.airTicks;
  dst.fallSpeed = src.fallSpeed;
  dst.stride = src.stride;
  dst.damageTicks = src.damageTicks;
  dst.lastSafe.x = src.lastSafe.x;
  dst.lastSafe.y = src.lastSafe.y;
  dst.lastSafe.z = src.lastSafe.z;
  copyWeaponState(dst.weapon, src.weapon);
  return dst;
}

/** Events of one tick: stepPlayer fills the movement fields, stepWeapon the weapon fields. */
export interface StepEvents extends MoveEvents, WeaponEvents {}

export function createStepEvents(): StepEvents {
  return Object.assign(createMoveEvents(), createWeaponEvents());
}

export function clearStepEvents(ev: StepEvents): void {
  clearMoveEvents(ev);
  clearWeaponEvents(ev);
}

const FLAG_ON_GROUND = 1;
const FLAG_CROUCHING = 2;
const FLAG_SPRINTING = 4;
const FLAG_ALIVE = 8;
const FLAG_INVULNERABLE = 16;
/** `speed` is 0; otherwise it equals horizontalSpeed(vel), which every step leaves it at. */
const FLAG_SPEED_ZERO = 32;

/**
 * Bytes of the movement part of the own-state block:
 *
 * | Offset | Type | Field |
 * |---|---|---|
 * | 0 | f64 × 3 | pos |
 * | 24 | f64 × 3 | vel |
 * | 48 | f64 | eye |
 * | 56 | f64 | health |
 * | 64 | f64 | fallSpeed |
 * | 72 | f64 | stride |
 * | 80 | f64 × 3 | lastSafe |
 * | 104 | u16 | damageTicks |
 * | 106 | u8 | coyoteTicks |
 * | 107 | u8 | jumpTicks |
 * | 108 | u8 | airTicks |
 * | 109 | u8 | buttons |
 * | 110 | u8 | flags: onGround 1, crouching 2, sprinting 4, alive 8, invulnerable 16, speed 0 32 |
 *
 * The weapon block follows. Little-endian throughout. `yaw` and `pitch` come from each command
 * and `maxHealth` from the tuning, so the block leaves them out.
 */
export const MOVE_STATE_BYTES = 111;

/** Bytes of the own-state block in a snapshot: movement, then the weapon block. */
export const PLAYER_STATE_BYTES = MOVE_STATE_BYTES + WEAPON_STATE_BYTES;

/** Writes the own-state block of `p` at `offset` and returns the offset just past it. */
export function writePlayerState(view: DataView, offset: number, p: PlayerState): number {
  view.setFloat64(offset, p.pos.x, true);
  view.setFloat64(offset + 8, p.pos.y, true);
  view.setFloat64(offset + 16, p.pos.z, true);
  view.setFloat64(offset + 24, p.vel.x, true);
  view.setFloat64(offset + 32, p.vel.y, true);
  view.setFloat64(offset + 40, p.vel.z, true);
  view.setFloat64(offset + 48, p.eye, true);
  view.setFloat64(offset + 56, p.health, true);
  view.setFloat64(offset + 64, p.fallSpeed, true);
  view.setFloat64(offset + 72, p.stride, true);
  view.setFloat64(offset + 80, p.lastSafe.x, true);
  view.setFloat64(offset + 88, p.lastSafe.y, true);
  view.setFloat64(offset + 96, p.lastSafe.z, true);
  view.setUint16(offset + 104, p.damageTicks, true);
  view.setUint8(offset + 106, p.coyoteTicks);
  view.setUint8(offset + 107, p.jumpTicks);
  view.setUint8(offset + 108, p.airTicks);
  view.setUint8(offset + 109, p.buttons);
  view.setUint8(
    offset + 110,
    (p.onGround ? FLAG_ON_GROUND : 0) |
      (p.crouching ? FLAG_CROUCHING : 0) |
      (p.sprinting ? FLAG_SPRINTING : 0) |
      (p.alive ? FLAG_ALIVE : 0) |
      (p.invulnerable ? FLAG_INVULNERABLE : 0) |
      (p.speed === 0 ? FLAG_SPEED_ZERO : 0),
  );
  return writeWeaponState(view, offset + MOVE_STATE_BYTES, p.weapon);
}

/**
 * Reads an own-state block written by `writePlayerState` into `p` and returns the offset just
 * past it. Leaves `yaw`, `pitch` and `maxHealth` alone.
 */
export function readPlayerState(view: DataView, offset: number, p: PlayerState): number {
  p.pos.x = view.getFloat64(offset, true);
  p.pos.y = view.getFloat64(offset + 8, true);
  p.pos.z = view.getFloat64(offset + 16, true);
  p.vel.x = view.getFloat64(offset + 24, true);
  p.vel.y = view.getFloat64(offset + 32, true);
  p.vel.z = view.getFloat64(offset + 40, true);
  p.eye = view.getFloat64(offset + 48, true);
  p.health = view.getFloat64(offset + 56, true);
  p.fallSpeed = view.getFloat64(offset + 64, true);
  p.stride = view.getFloat64(offset + 72, true);
  p.lastSafe.x = view.getFloat64(offset + 80, true);
  p.lastSafe.y = view.getFloat64(offset + 88, true);
  p.lastSafe.z = view.getFloat64(offset + 96, true);
  p.damageTicks = view.getUint16(offset + 104, true);
  p.coyoteTicks = view.getUint8(offset + 106);
  p.jumpTicks = view.getUint8(offset + 107);
  p.airTicks = view.getUint8(offset + 108);
  p.buttons = view.getUint8(offset + 109);
  const flags = view.getUint8(offset + 110);
  p.onGround = (flags & FLAG_ON_GROUND) !== 0;
  p.crouching = (flags & FLAG_CROUCHING) !== 0;
  p.sprinting = (flags & FLAG_SPRINTING) !== 0;
  p.alive = (flags & FLAG_ALIVE) !== 0;
  p.invulnerable = (flags & FLAG_INVULNERABLE) !== 0;
  p.speed = (flags & FLAG_SPEED_ZERO) !== 0 ? 0 : horizontalSpeed(p.vel);
  return readWeaponState(view, offset + MOVE_STATE_BYTES, p.weapon);
}
