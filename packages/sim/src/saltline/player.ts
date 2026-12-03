/**
 * Player movement: a fixed-step port of Saltline's movement update `N`
 * (packages/saltline/src/game/audio.js:2576–2672, inside the player controller `xE`).
 *
 * The port keeps the original's floating-point operations and their order, so with the same
 * world and commands it reproduces the original tick for tick (test/saltline/determinism.test.ts
 * replays golden traces recorded from the original). Differences from the original:
 * - It runs at a fixed TICK_DT, not once per render frame.
 * - View angles come from the command; the original reads mouse deltas and wraps yaw.
 * - The coyote, jump-buffer, air and since-damage timers count whole ticks. Their limits come
 *   from replaying the original's float accumulation (see `moveLimits`), so every timer test
 *   flips on the same tick as the original.
 * - The camera stays out: bob, roll, landing dip, shake, field of view, the death camera and
 *   footstep surfaces. While out of play the eye height holds still.
 * - On a rescue from the sea the original turns the view half a revolution. The port can't
 *   change the command's yaw, so it raises `rescued` and the client turns its own view.
 * - The original keeps a separate grounded flag for the body while out of play; the port updates
 *   `onGround` instead (nothing reads it until the reset that ends the out-of-play state).
 */

import type { PlayerState } from './state.ts';
import type { Command, Vec3 } from './types.ts';
import { Btn, TICK_DT } from './types.ts';
import { hypot2 } from './vec.ts';

/**
 * Movement and health tuning. The defaults equal Saltline's constants: `Nt` (audio.js:2374),
 * `zi` (common.js:18) and the literals inside `N`.
 */
export interface MoveTuning {
  /** Ground speeds, m/s (`Nt.walk`, `Nt.sprint`, `Nt.crouch`). */
  walkSpeed: number;
  sprintSpeed: number;
  crouchSpeed: number;
  /** Speed cap at full aim-down-sights blend, m/s (`Nt.ads`). */
  adsSpeed: number;
  /** Acceleration towards the wanted velocity, m/s² (`Nt.accelGround`, `Nt.decelGround`, `Nt.accelAir`). */
  accelGround: number;
  decelGround: number;
  accelAir: number;
  /** Horizontal slow-down in the air without input, m/s² (literal 0.6 in `N`). */
  dragAir: number;
  /** m/s², applied in two halves around the collision move (`Nt.gravity`). */
  gravity: number;
  /** Jump height, m (`Nt.jumpApex`); the jump speed is sqrt(2 · gravity · jumpApex). */
  jumpApex: number;
  /** Terminal falling speed, m/s (literal 40 in `N`). */
  maxFallSpeed: number;
  /** Seconds after leaving the ground that a jump still works (`Nt.coyote`). */
  coyoteTime: number;
  /** Seconds a jump press waits for the ground (`Nt.jumpBuffer`). */
  jumpBuffer: number;
  /** Collision capsule radius, m (`zi.radius`). */
  radius: number;
  /** Capsule heights, m (`Nt.standHeight`, `Nt.crouchHeight`, literal 0.6 out of play). */
  standHeight: number;
  crouchHeight: number;
  outHeight: number;
  /** Eye heights above the feet, m (`zi.eye`, `zi.crouchEye`), eased at `eyeRate` (`Nt.eyeRate`). */
  standEye: number;
  crouchEye: number;
  eyeRate: number;
  /** Pitch limit, rad (`Nt.pitchLimit`). */
  pitchLimit: number;
  /** Metres per footstep (`Nt.stride`). */
  strideWalk: number;
  strideSprint: number;
  strideCrouch: number;
  /** Air time that makes a touchdown count as a landing, s (literal 0.12 in `N`). */
  landMinAirTime: number;
  /** Landing faster than this hurts, m/s (literal 13), by `fallDamageScale` hp per m/s (literal 7). */
  fallDamageSpeed: number;
  fallDamageScale: number;
  /** Damage for falling into the sea, hp (literal 12). */
  rescueDamage: number;
  /** Health (`A.maxHealth`), regen delay after damage, s (`Nt.regenDelay`), regen hp/s (`Nt.regenRate`). */
  maxHealth: number;
  regenDelay: number;
  regenRate: number;
  /** Horizontal velocity decay rate while out of play, 1/s (literal 5 in `Z`). */
  outDrag: number;
}

/** Saltline's movement constants. Frozen: copy it to change a value. */
export const DEFAULT_MOVE_TUNING: Readonly<MoveTuning> = Object.freeze({
  walkSpeed: 3.8,
  sprintSpeed: 6.4,
  crouchSpeed: 1.9,
  adsSpeed: 2.4,
  accelGround: 34,
  decelGround: 26,
  accelAir: 9,
  dragAir: 0.6,
  gravity: 21,
  jumpApex: 1,
  maxFallSpeed: 40,
  coyoteTime: 0.12,
  jumpBuffer: 0.13,
  radius: 0.32,
  standHeight: 1.8,
  crouchHeight: 1.15,
  outHeight: 0.6,
  standEye: 1.68,
  crouchEye: 1.05,
  eyeRate: 11,
  pitchLimit: 1.5,
  strideWalk: 1.55,
  strideSprint: 2.1,
  strideCrouch: 1.05,
  landMinAirTime: 0.12,
  fallDamageSpeed: 13,
  fallDamageScale: 7,
  rescueDamage: 12,
  maxHealth: 100,
  regenDelay: 4,
  regenRate: 25,
  outDrag: 5,
});

/** Movement events of one step. `stepPlayer` clears and fills only these fields. */
export interface MoveEvents {
  /** A jump started. */
  jumped: boolean;
  /** Touched down after more than `landMinAirTime` in the air. */
  landed: boolean;
  /** Impact speed of that landing, m/s (0 without a landing). */
  landSpeed: number;
  /** A footstep fell. */
  footstep: boolean;
  /** Damage the step itself applied (falls and sea rescue), hp. */
  damaged: number;
  /** Fell into the sea and was put back at the last safe spot; the view should turn by π. */
  rescued: boolean;
  /** Health reached 0 during the step. */
  eliminated: boolean;
}

export function createMoveEvents(): MoveEvents {
  return {
    jumped: false,
    landed: false,
    landSpeed: 0,
    footstep: false,
    damaged: 0,
    rescued: false,
    eliminated: false,
  };
}

export function clearMoveEvents(ev: MoveEvents): void {
  ev.jumped = false;
  ev.landed = false;
  ev.landSpeed = 0;
  ev.footstep = false;
  ev.damaged = 0;
  ev.rescued = false;
  ev.eliminated = false;
}

/** Collision result filled by `MoveWorld.moveCapsule` (same shape as world.ts's MoveResult). */
export interface MoveOut {
  onGround: boolean;
  hitWall: boolean;
  hitCeil: boolean;
  surface: string;
}

/** The parts of the collision world movement uses. world.ts's `World` satisfies it. */
export interface MoveWorld {
  /** Play area; the player's x and z stay 0.4 m inside it. */
  readonly bounds: { readonly min: Vec3; readonly max: Vec3 } | null;
  /** Sea level: falling 2.2 m below it triggers a rescue (`Kn.seaY`). */
  readonly seaY: number;
  /** Quay edge: only spots up to 1.2 m short of it count as safe (`Kn.quayX`). */
  readonly quayX: number;
  /** Moves a capsule with feet at `pos` by `vel · dt`, mutating both like mats.js `moveCapsule`. */
  moveCapsule(
    pos: Vec3,
    vel: Vec3,
    dt: number,
    radius: number,
    height: number,
    stepUp: boolean,
    out: MoveOut,
  ): MoveOut;
  /** True when a crouched player at `pos` has room to stand (audio.js `F`, 2545–2562). */
  headroom(pos: Vec3, radius: number, crouchHeight: number, standHeight: number): boolean;
}

/** Value of a tick timer once used up or never started. */
export const TIMER_SPENT = 255;
/** Saturation value of `PlayerState.damageTicks`; a reset starts it here. */
export const DAMAGE_TICKS_MAX = 65535;

/**
 * Tick limits equivalent to the original's float timers at TICK_DT.
 * - `coyote`, `jumpBuffer`: the largest tick count for which the timer is still above 0.
 * - `landAir`: the air ticks after which a touchdown counts as a landing.
 * - `regen`: the ticks after damage from which health regenerates.
 */
export interface MoveLimits {
  coyote: number;
  jumpBuffer: number;
  landAir: number;
  regen: number;
}

const limits: MoveLimits = { coyote: 0, jumpBuffer: 0, landAir: 0, regen: 0 };
let limitsCoyote = Number.NaN;
let limitsJumpBuffer = Number.NaN;
let limitsLandAir = Number.NaN;
let limitsRegen = Number.NaN;

/**
 * Limits for `m`, recomputed only when one of its four timer values changes. The result is a
 * shared object: read it straight away.
 */
export function moveLimits(m: Readonly<MoveTuning>): Readonly<MoveLimits> {
  if (
    m.coyoteTime !== limitsCoyote ||
    m.jumpBuffer !== limitsJumpBuffer ||
    m.landMinAirTime !== limitsLandAir ||
    m.regenDelay !== limitsRegen
  ) {
    limitsCoyote = m.coyoteTime;
    limitsJumpBuffer = m.jumpBuffer;
    limitsLandAir = m.landMinAirTime;
    limitsRegen = m.regenDelay;
    limits.coyote = lastTickAboveZero(m.coyoteTime);
    limits.jumpBuffer = lastTickAboveZero(m.jumpBuffer);
    limits.landAir = firstTickAbove(m.landMinAirTime, TIMER_SPENT);
    limits.regen = firstTickAbove(m.regenDelay, DAMAGE_TICKS_MAX);
  }
  return limits;
}

/**
 * The largest k for which a timer set to `start`, then lowered k times by
 * `r = Math.max(0, r - TICK_DT)`, is still above 0 (-1 if `start` isn't). At most
 * TIMER_SPENT - 1, because TIMER_SPENT marks a spent timer.
 */
function lastTickAboveZero(start: number): number {
  if (!(start > 0)) return -1;
  let r = start;
  let k = 0;
  while (k < TIMER_SPENT - 1) {
    const next = Math.max(0, r - TICK_DT);
    if (!(next > 0)) break;
    r = next;
    k++;
  }
  return k;
}

/** The smallest k for which adding TICK_DT to 0 k times exceeds `limit`, at most `cap`. */
function firstTickAbove(limit: number, cap: number): number {
  let c = 0;
  let k = 0;
  while (!(c > limit) && k < cap) {
    c += TICK_DT;
    k++;
  }
  return k;
}

/** Horizontal speed of `v`, computed exactly as `stepPlayer` sets `PlayerState.speed`. */
export function horizontalSpeed(v: Vec3): number {
  return hypot2(v.x, v.z);
}

/**
 * Applies damage like audio.js `damage()` (2506–2516): ignored while out of play, while
 * invulnerable, or for amounts that aren't above 0. Restarts the regen delay; at 0 health the
 * player leaves play. Returns true when the damage was applied.
 */
export function damagePlayer(p: PlayerState, amount: number): boolean {
  if (!p.alive || p.invulnerable || !(amount > 0)) return false;
  p.health = Math.max(0, p.health - amount);
  p.damageTicks = 0;
  if (p.health <= 0) {
    p.alive = false;
    p.sprinting = false;
  }
  return true;
}

const moveOut: MoveOut = { onGround: false, hitWall: false, hitCeil: false, surface: '' };

/**
 * Advances `p` by one tick of command `c`. Clears and fills the movement fields of `ev`.
 * Reads the aim-down-sights blend from `p.weapon.ads`, which stepWeapon set on the previous tick
 * (single-player also runs the player before the weapon).
 */
export function stepPlayer(
  w: MoveWorld,
  p: PlayerState,
  c: Command,
  t: { readonly move: Readonly<MoveTuning> },
  ev: MoveEvents,
): void {
  const m = t.move;
  const dt = TICK_DT;
  const buttons = c.buttons & 0xff;
  const pressed = buttons & ~p.buttons;
  p.buttons = buttons;
  clearMoveEvents(ev);

  if (!p.alive) {
    stepOutOfPlay(w, p, m, dt);
    return;
  }

  const lim = moveLimits(m);
  const ads = Math.min(1, Math.max(0, p.weapon.ads));
  const wasGrounded = p.onGround;

  p.yaw = c.yaw;
  p.pitch = Math.min(m.pitchLimit, Math.max(-m.pitchLimit, c.pitch));

  if ((buttons & Btn.CROUCH) !== 0) p.crouching = true;
  else if (p.crouching && w.headroom(p.pos, m.radius, m.crouchHeight, m.standHeight)) {
    p.crouching = false;
  }
  let height = p.crouching ? m.crouchHeight : m.standHeight;

  // The original's input layer caps the move vector at length 1 before `N` reads it
  // (audio.js:2356–2357, `Ue = Math.hypot(ye, Te)`); hypot2 is Math.hypot bit for bit.
  let mx = c.moveX;
  let mz = c.moveZ;
  const len = hypot2(mx, mz);
  if (len > 1) {
    mx /= len;
    mz /= len;
  }
  const moving = mx * mx + mz * mz > 0.01;
  const sprint =
    (buttons & Btn.SPRINT) !== 0 &&
    mz > 0.55 &&
    Math.abs(mx) < 0.6 &&
    !p.crouching &&
    ads < 0.35 &&
    (buttons & Btn.ATTACK) === 0;
  p.sprinting =
    (sprint && p.onGround && p.speed > m.walkSpeed * 0.6) || (sprint && !p.onGround && p.sprinting);

  let speed = m.walkSpeed;
  if (p.crouching) speed = m.crouchSpeed;
  else if (sprint) speed = m.sprintSpeed;
  speed = speed + (Math.min(speed, m.adsSpeed) - speed) * ads;
  if (mz < 0) speed *= 1 + (0.82 - 1) * -mz;

  const sin = Math.sin(p.yaw);
  const cos = Math.cos(p.yaw);
  const wantX = (mx * cos - mz * sin) * speed;
  const wantZ = (-mx * sin - mz * cos) * speed;
  const accel = p.onGround
    ? moving
      ? m.accelGround
      : m.decelGround
    : moving
      ? m.accelAir
      : m.dragAir;
  let dx = wantX - p.vel.x;
  let dz = wantZ - p.vel.z;
  if (!p.onGround && !moving) {
    dx = -p.vel.x;
    dz = -p.vel.z;
  }
  const dist = hypot2(dx, dz);
  const maxChange = accel * dt;
  if (dist <= maxChange || dist < 1e-6) {
    if (p.onGround || moving) {
      p.vel.x = wantX;
      p.vel.z = wantZ;
    }
  } else {
    p.vel.x += (dx / dist) * maxChange;
    p.vel.z += (dz / dist) * maxChange;
  }

  p.coyoteTicks = p.onGround ? 0 : Math.min(TIMER_SPENT, p.coyoteTicks + 1);
  p.jumpTicks = (pressed & Btn.JUMP) !== 0 ? 0 : Math.min(TIMER_SPENT, p.jumpTicks + 1);
  if (
    p.jumpTicks <= lim.jumpBuffer &&
    p.coyoteTicks <= lim.coyote &&
    (!p.crouching || w.headroom(p.pos, m.radius, m.crouchHeight, m.standHeight))
  ) {
    p.vel.y = Math.sqrt(2 * m.gravity * m.jumpApex);
    p.jumpTicks = TIMER_SPENT;
    p.coyoteTicks = TIMER_SPENT;
    p.onGround = false;
    p.crouching = false;
    height = m.standHeight;
    ev.jumped = true;
  }
  p.vel.y -= m.gravity * dt * 0.5;
  if (p.vel.y < -m.maxFallSpeed) p.vel.y = -m.maxFallSpeed;

  const impactVelY = p.vel.y;
  const hit = w.moveCapsule(p.pos, p.vel, dt, m.radius, height, wasGrounded, moveOut);
  if (!hit.onGround) p.vel.y -= m.gravity * dt * 0.5;
  const b = w.bounds;
  if (b) {
    p.pos.x = Math.min(b.max.x - 0.4, Math.max(b.min.x + 0.4, p.pos.x));
    p.pos.z = Math.min(b.max.z - 0.4, Math.max(b.min.z + 0.4, p.pos.z));
  }
  p.onGround = hit.onGround;

  if (p.onGround) {
    if (!wasGrounded && p.airTicks >= lim.landAir) {
      const impact = Math.max(0, -impactVelY, p.fallSpeed);
      ev.landed = true;
      ev.landSpeed = impact;
      if (impact > m.fallDamageSpeed) hurt(p, (impact - m.fallDamageSpeed) * m.fallDamageScale, ev);
      p.stride = 0.35;
    }
    p.airTicks = 0;
    p.fallSpeed = 0;
    if (p.pos.x <= w.quayX - 1.2 && p.pos.y > -0.5) {
      p.lastSafe.x = p.pos.x;
      p.lastSafe.y = p.pos.y;
      p.lastSafe.z = p.pos.z;
    }
  } else {
    p.airTicks = Math.min(TIMER_SPENT, p.airTicks + 1);
    p.fallSpeed = Math.max(p.fallSpeed, -p.vel.y);
  }

  if (p.pos.y < w.seaY - 2.2) {
    p.pos.x = p.lastSafe.x;
    p.pos.y = p.lastSafe.y;
    p.pos.z = p.lastSafe.z;
    p.vel.x = 0;
    p.vel.y = 0;
    p.vel.z = 0;
    p.onGround = true;
    hurt(p, m.rescueDamage, ev);
    ev.rescued = true;
  }
  p.speed = hypot2(p.vel.x, p.vel.z);

  const stride = p.crouching ? m.strideCrouch : p.sprinting ? m.strideSprint : m.strideWalk;
  if (p.onGround && p.speed > 0.5) {
    const before = p.stride;
    p.stride += (p.speed * dt) / stride;
    if (Math.floor(p.stride) > Math.floor(before)) ev.footstep = true;
  } else if (p.onGround) {
    const nearest = Math.round(p.stride);
    p.stride = nearest + (p.stride - nearest) * Math.exp(-8 * dt);
  }

  p.damageTicks = Math.min(DAMAGE_TICKS_MAX, p.damageTicks + 1);
  if (p.damageTicks >= lim.regen && p.health < p.maxHealth) {
    p.health = Math.min(p.maxHealth, p.health + m.regenRate * dt);
  }

  if (p.alive) {
    const eye = p.crouching ? m.crouchEye : m.standEye;
    p.eye = eye + (p.eye - eye) * Math.exp(-m.eyeRate * dt);
  }
}

/** Out of play: the body slides to a stop and falls (audio.js `Z`, 2673–2685). */
function stepOutOfPlay(w: MoveWorld, p: PlayerState, m: Readonly<MoveTuning>, dt: number): void {
  p.vel.x = 0 + (p.vel.x - 0) * Math.exp(-m.outDrag * dt);
  p.vel.z = 0 + (p.vel.z - 0) * Math.exp(-m.outDrag * dt);
  p.vel.y -= m.gravity * dt;
  const hit = w.moveCapsule(p.pos, p.vel, dt, m.radius, m.outHeight, p.onGround, moveOut);
  p.onGround = hit.onGround;
  if (p.pos.y < w.seaY - 1) {
    p.pos.y = w.seaY - 1;
    p.vel.y = 0;
  }
  p.speed = 0;
  p.sprinting = false;
}

function hurt(p: PlayerState, amount: number, ev: MoveEvents): void {
  if (!damagePlayer(p, amount)) return;
  ev.damaged += amount;
  if (!p.alive) ev.eliminated = true;
}
