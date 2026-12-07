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

import {
  BODY_RADIUS,
  bodySegment,
  CROUCH_EYE,
  HEAD_RADIUS,
  type HitPose,
  headCenter,
  STAND_EYE,
} from './hitbox.ts';
import type { PlayerState } from './state.ts';
import type { Command, Vec3 } from './types.ts';
import { Btn, TICK_DT } from './types.ts';
import { hypot2 } from './vec.ts';
import { Slot } from './weapons.ts';
import type { TerrainSampler } from './world.ts';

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
  /** Backward movement speed multiplier (`V-GAME-004`, literal 0.82 in `N`). */
  backwardScale: number;
  /** Base movement mobility multiplier (`V-GAME-004`, default 1). */
  mobility: number;
  /** True cancels sprint immediately when the ADS button is held (`V-GAME-006`). */
  adsCancelsSprint?: boolean;
  /**
   * Maximum walkable terrain slope angle in degrees (`V-GAME-011`; undefined disables slope
   * sliding so Saltline's golden traces stay identical).
   */
  maxWalkSlopeDeg?: number;
  /**
   * Downhill slide acceleration scale in m/s² on terrain steeper than `maxWalkSlopeDeg`
   * (`V-GAME-011`, default `gravity`).
   */
  slopeSlideAccel?: number;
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
  /** Damage for falling into the sea or out-of-world rescue, hp (literal 12). */
  rescueDamage: number;
  /** Seconds stuck inside solid geometry before out-of-world rescue (`V-GAME-016`, default 2). */
  stuckRescueTime: number;
  /** Health (`A.maxHealth`), regen delay after damage, s (`Nt.regenDelay`), regen hp/s (`Nt.regenRate`). */
  maxHealth: number;
  regenDelay: number;
  regenRate: number;
  /** True enables health regeneration after `regenDelay` (`V-GAME-018`; false in BR and S&D). */
  regenEnabled: boolean;
  /** Horizontal velocity decay rate while out of play, 1/s (literal 5 in `Z`). */
  outDrag: number;
}

/** Saltline's movement constants. Frozen: copy it to change a value. */
export const DEFAULT_MOVE_TUNING: Readonly<MoveTuning> = Object.freeze({
  walkSpeed: 3.8,
  sprintSpeed: 6.4,
  crouchSpeed: 1.9,
  adsSpeed: 2.4,
  backwardScale: 0.82,
  mobility: 1,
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
  stuckRescueTime: 2,
  maxHealth: 100,
  regenDelay: 4,
  regenRate: 25,
  regenEnabled: true,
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
  /** Optional flat ground height when `terrain` is absent (`World.groundY`, default 0). */
  readonly groundY?: number;
  /** Optional heightfield terrain sampler (`World.terrain`). */
  readonly terrain?: TerrainSampler | null;
  /** Optional surface height query (`World.groundHeight`). */
  groundHeight?(x: number, z: number, maxY?: number): number;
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

/** Fall damage dealt for landing at `impactSpeed` m/s (`V-GAME-021`). */
export function computeFallDamage(
  impactSpeed: number,
  m: Readonly<MoveTuning> = DEFAULT_MOVE_TUNING,
): number {
  return impactSpeed > m.fallDamageSpeed
    ? (impactSpeed - m.fallDamageSpeed) * m.fallDamageScale
    : 0;
}

/** Read-only interpolated view between two tick `PlayerState` snapshots (`V-GAME-002`). */
export interface InterpolatedPlayerView {
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  eye: number;
  speed: number;
  health: number;
  maxHealth: number;
  alive: boolean;
  onGround: boolean;
  crouching: boolean;
  sprinting: boolean;
  invulnerable: boolean;
}

export function createInterpolatedPlayerView(): InterpolatedPlayerView {
  return {
    pos: { x: 0, y: 0, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    eye: STAND_EYE,
    speed: 0,
    health: 100,
    maxHealth: 100,
    alive: true,
    onGround: true,
    crouching: false,
    sprinting: false,
    invulnerable: false,
  };
}

function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/**
 * Pure render-frame interpolation between two simulation tick states (`V-GAME-002`).
 * Never mutates `prev` or `curr`.
 */
export function interpolatePlayerState(
  prev: Readonly<PlayerState>,
  curr: Readonly<PlayerState>,
  alpha: number,
  out: InterpolatedPlayerView = createInterpolatedPlayerView(),
): InterpolatedPlayerView {
  const t = Math.min(1, Math.max(0, alpha));
  out.pos.x = prev.pos.x + (curr.pos.x - prev.pos.x) * t;
  out.pos.y = prev.pos.y + (curr.pos.y - prev.pos.y) * t;
  out.pos.z = prev.pos.z + (curr.pos.z - prev.pos.z) * t;
  out.vel.x = prev.vel.x + (curr.vel.x - prev.vel.x) * t;
  out.vel.y = prev.vel.y + (curr.vel.y - prev.vel.y) * t;
  out.vel.z = prev.vel.z + (curr.vel.z - prev.vel.z) * t;
  out.yaw = lerpAngle(prev.yaw, curr.yaw, t);
  out.pitch = prev.pitch + (curr.pitch - prev.pitch) * t;
  out.eye = prev.eye + (curr.eye - prev.eye) * t;
  out.speed = prev.speed + (curr.speed - prev.speed) * t;
  const discrete = t < 1 ? prev : curr;
  out.health = discrete.health;
  out.maxHealth = discrete.maxHealth;
  out.alive = discrete.alive;
  out.onGround = discrete.onGround;
  out.crouching = discrete.crouching;
  out.sprinting = discrete.sprinting;
  out.invulnerable = discrete.invulnerable;
  return out;
}

/** Cosmetic avatar metadata (`V-GAME-020`): ignored by hit-volume construction. */
export interface AvatarCosmeticDescriptor {
  readonly bodyPreset?: string;
  readonly headType?: 'default' | 'selfie-realistic' | 'selfie-stylised' | string;
  readonly skinId?: string;
  readonly scale?: number;
}

/** Hit-volume dimensions derived strictly from simulation state and tuning (`V-GAME-020`). */
export interface PlayerHitVolumeSummary {
  headCenter: Vec3;
  headRadius: number;
  bodyBottom: Vec3;
  bodyTop: Vec3;
  bodyRadius: number;
}

/** Fills `out` with `p`'s hit-volume pose using only simulation state and room eye tuning. */
export function fillHitPoseFromPlayer(
  p: Readonly<PlayerState>,
  out: HitPose,
  m: Pick<MoveTuning, 'standEye' | 'crouchEye'> = DEFAULT_MOVE_TUNING,
  id = 0,
  team = -1,
): HitPose {
  out.id = id;
  out.team = team;
  out.alive = p.alive;
  out.x = p.pos.x;
  out.y = p.pos.y;
  out.z = p.pos.z;
  out.eye = p.eye;
  out.standEye = m.standEye;
  out.crouchEye = m.crouchEye;
  out.yaw = p.yaw;
  return out;
}

const scratchPose: HitPose = {
  id: 0,
  team: -1,
  alive: true,
  x: 0,
  y: 0,
  z: 0,
  eye: STAND_EYE,
  standEye: STAND_EYE,
  crouchEye: CROUCH_EYE,
  yaw: 0,
};

/**
 * Computes exact head-sphere and body-capsule geometry for `p` (`V-GAME-020`).
 * Any cosmetic body preset, selfie head, or skin passed in `_cosmetic` is ignored so hit volumes
 * remain identical across all avatars.
 */
export function hitVolumesForPlayer(
  p: Readonly<PlayerState>,
  m: Pick<MoveTuning, 'standEye' | 'crouchEye'> = DEFAULT_MOVE_TUNING,
  _cosmetic?: AvatarCosmeticDescriptor,
): PlayerHitVolumeSummary {
  fillHitPoseFromPlayer(p, scratchPose, m);
  const head: Vec3 = { x: 0, y: 0, z: 0 };
  const bottom: Vec3 = { x: 0, y: 0, z: 0 };
  const top: Vec3 = { x: 0, y: 0, z: 0 };
  headCenter(scratchPose, head);
  bodySegment(scratchPose, bottom, top);
  return {
    headCenter: head,
    headRadius: HEAD_RADIUS,
    bodyBottom: bottom,
    bodyTop: top,
    bodyRadius: BODY_RADIUS,
  };
}

/** Tuning slice read by `stepPlayer`. */
export interface StepPlayerTuning {
  readonly move: Readonly<MoveTuning>;
  readonly weapons?: {
    readonly primary?: { readonly mobility?: number };
    readonly sidearm?: { readonly mobility?: number };
  };
}

const moveOut: MoveOut = { onGround: false, hitWall: false, hitCeil: false, surface: '' };
const probeOut: MoveOut = { onGround: false, hitWall: false, hitCeil: false, surface: '' };
const rescueProbePos: Vec3 = { x: 0, y: 0, z: 0 };
const rescueProbeVel: Vec3 = { x: 0, y: 0, z: 0 };
const stuckTicksByPlayer = new WeakMap<PlayerState, number>();

const RESCUE_RADII: readonly number[] = [0, 0.5, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24];
const RESCUE_DIRS = 8;

interface SteepSlopeSample {
  downX: number;
  downZ: number;
  grad: number;
  sinTheta: number;
  cosTheta: number;
}

const slopeSample: SteepSlopeSample = {
  downX: 0,
  downZ: 0,
  grad: 0,
  sinTheta: 0,
  cosTheta: 1,
};

const SLOPE_PROBE_EPS = 0.25;
const MAX_SLOPE_SLIDE_SPEED = 12;

function sampleSteepTerrain(
  w: MoveWorld,
  pos: Vec3,
  maxWalkSlopeDeg: number,
  out: SteepSlopeSample,
): boolean {
  const terrain = w.terrain;
  if (!terrain) return false;
  const terrainY = terrain.heightAt(pos.x, pos.z);
  if (Math.abs(pos.y - terrainY) > 0.08) return false;
  if (w.groundHeight) {
    const slabY = w.groundHeight(pos.x, pos.z, pos.y + 0.08);
    if (slabY > terrainY + 0.02 && pos.y >= slabY - 0.02) return false;
  }
  const dhdx =
    (terrain.heightAt(pos.x + SLOPE_PROBE_EPS, pos.z) -
      terrain.heightAt(pos.x - SLOPE_PROBE_EPS, pos.z)) /
    (2 * SLOPE_PROBE_EPS);
  const dhdz =
    (terrain.heightAt(pos.x, pos.z + SLOPE_PROBE_EPS) -
      terrain.heightAt(pos.x, pos.z - SLOPE_PROBE_EPS)) /
    (2 * SLOPE_PROBE_EPS);
  const grad = hypot2(dhdx, dhdz);
  const maxTan = Math.tan((maxWalkSlopeDeg * Math.PI) / 180);
  if (!(grad > maxTan + 1e-5)) return false;
  const normLen = hypot2(1, grad);
  out.downX = -dhdx / grad;
  out.downZ = -dhdz / grad;
  out.grad = grad;
  out.sinTheta = grad / normLen;
  out.cosTheta = 1 / normLen;
  return true;
}

/**
 * Advances `p` by one tick of command `c`. Clears and fills the movement fields of `ev`.
 * Reads the aim-down-sights blend from `p.weapon.ads`, which stepWeapon set on the previous tick
 * (single-player also runs the player before the weapon).
 */
export function stepPlayer(
  w: MoveWorld,
  p: PlayerState,
  c: Command,
  t: StepPlayerTuning,
  ev: MoveEvents,
): void {
  const m = t.move;
  const dt = TICK_DT;
  const buttons = c.buttons & 0xff;
  const pressed = buttons & ~p.buttons;
  p.buttons = buttons;
  clearMoveEvents(ev);

  if (!p.alive) {
    stuckTicksByPlayer.set(p, 0);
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
  const slotMobility =
    p.weapon.slot === Slot.SIDEARM ? t.weapons?.sidearm?.mobility : t.weapons?.primary?.mobility;
  const mobility = (m.mobility ?? 1) * (slotMobility ?? 1);
  const sprint =
    (buttons & Btn.SPRINT) !== 0 &&
    mz > 0.55 &&
    Math.abs(mx) < 0.6 &&
    !p.crouching &&
    ads < 0.35 &&
    (!m.adsCancelsSprint || (buttons & Btn.ADS) === 0) &&
    (buttons & Btn.ATTACK) === 0;
  const sprintFloor = mobility !== 1 ? m.walkSpeed * mobility * 0.6 : m.walkSpeed * 0.6;
  p.sprinting =
    (sprint && p.onGround && p.speed > sprintFloor) || (sprint && !p.onGround && p.sprinting);

  let speed = m.walkSpeed;
  if (p.crouching) speed = m.crouchSpeed;
  else if (sprint) speed = m.sprintSpeed;
  speed = speed + (Math.min(speed, m.adsSpeed) - speed) * ads;
  const backScale = m.backwardScale ?? 0.82;
  if (mz < 0) speed *= 1 + (backScale - 1) * -mz;
  if (mobility !== 1) speed *= mobility;

  const sin = Math.sin(p.yaw);
  const cos = Math.cos(p.yaw);
  let wantX = (mx * cos - mz * sin) * speed;
  let wantZ = (-mx * sin - mz * cos) * speed;
  const onSteepSlope =
    m.maxWalkSlopeDeg !== undefined &&
    p.onGround &&
    sampleSteepTerrain(w, p.pos, m.maxWalkSlopeDeg, slopeSample);
  let slopeSlideHoriz = 0;

  if (onSteepSlope) {
    const upWant = -(wantX * slopeSample.downX + wantZ * slopeSample.downZ);
    if (upWant > 0) {
      wantX += slopeSample.downX * upWant;
      wantZ += slopeSample.downZ * upWant;
    }
    let vDown = p.vel.x * slopeSample.downX + p.vel.z * slopeSample.downZ;
    let latX = p.vel.x - slopeSample.downX * vDown;
    let latZ = p.vel.z - slopeSample.downZ * vDown;
    if (vDown < 0) vDown = 0;
    const slideAccel =
      (m.slopeSlideAccel ?? m.gravity) * slopeSample.sinTheta * slopeSample.cosTheta;
    const maxHorizSlide = MAX_SLOPE_SLIDE_SPEED * slopeSample.cosTheta;
    vDown = Math.min(maxHorizSlide, vDown + slideAccel * dt);
    slopeSlideHoriz = vDown;

    const wantDown = wantX * slopeSample.downX + wantZ * slopeSample.downZ;
    const wantLatX = wantX - slopeSample.downX * wantDown;
    const wantLatZ = wantZ - slopeSample.downZ * wantDown;
    const dLatX = wantLatX - latX;
    const dLatZ = wantLatZ - latZ;
    const latDist = hypot2(dLatX, dLatZ);
    const latMaxChange = (moving ? m.accelAir : m.decelGround * 0.25) * dt;
    if (latDist <= latMaxChange || latDist < 1e-6) {
      latX = wantLatX;
      latZ = wantLatZ;
    } else {
      latX += (dLatX / latDist) * latMaxChange;
      latZ += (dLatZ / latDist) * latMaxChange;
    }
    p.vel.x = latX + slopeSample.downX * vDown;
    p.vel.z = latZ + slopeSample.downZ * vDown;
    p.sprinting = false;
  } else {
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
  }

  p.coyoteTicks = p.onGround && !onSteepSlope ? 0 : Math.min(TIMER_SPENT, p.coyoteTicks + 1);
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
  if (onSteepSlope && slopeSlideHoriz > 0) {
    p.vel.y = Math.min(p.vel.y, -slopeSlideHoriz * slopeSample.grad);
  }
  if (p.vel.y < -m.maxFallSpeed) p.vel.y = -m.maxFallSpeed;

  const preBounds = w.bounds;
  const outOfBoundsBeforeMove =
    preBounds !== null &&
    (p.pos.x < preBounds.min.x ||
      p.pos.x > preBounds.max.x ||
      p.pos.z < preBounds.min.z ||
      p.pos.z > preBounds.max.z);
  const belowSurfaceBeforeMove = isBelowWalkableFloor(w, p.pos);
  if (outOfBoundsBeforeMove || belowSurfaceBeforeMove) {
    rescueToNearestWalkable(w, p, m, ev);
    stuckTicksByPlayer.set(p, 0);
  } else {
    const impactVelY = p.vel.y;
    const hit = w.moveCapsule(p.pos, p.vel, dt, m.radius, height, wasGrounded, moveOut);
    if (!hit.onGround) p.vel.y -= m.gravity * dt * 0.5;
    const hitWall = hit.hitWall;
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
        const fallDmg = computeFallDamage(impact, m);
        if (fallDmg > 0) hurt(p, fallDmg, ev);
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

    if (p.alive && p.pos.y < w.seaY - 2.2) {
      p.pos.x = p.lastSafe.x;
      p.pos.y = p.lastSafe.y;
      p.pos.z = p.lastSafe.z;
      p.vel.x = 0;
      p.vel.y = 0;
      p.vel.z = 0;
      p.onGround = true;
      hurt(p, m.rescueDamage, ev);
      ev.rescued = true;
      stuckTicksByPlayer.set(p, 0);
    } else if (p.alive && hitWall && isEmbeddedInSolid(w, p.pos, m.radius, height)) {
      const nextStuck = (stuckTicksByPlayer.get(p) ?? 0) + 1;
      const stuckLimit = Math.max(1, Math.round((m.stuckRescueTime ?? 2) / dt));
      if (nextStuck >= stuckLimit) {
        stuckTicksByPlayer.set(p, 0);
        rescueToNearestWalkable(w, p, m, ev);
      } else {
        stuckTicksByPlayer.set(p, nextStuck);
      }
    } else if ((stuckTicksByPlayer.get(p) ?? 0) !== 0) {
      stuckTicksByPlayer.set(p, 0);
    }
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
  if (m.regenEnabled !== false && p.damageTicks >= lim.regen && p.health < p.maxHealth) {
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

function baseFloorAt(w: MoveWorld, x: number, z: number): number | null {
  if (w.terrain) return w.terrain.heightAt(x, z);
  if (x <= w.quayX) return w.groundY ?? 0;
  return null;
}

function isBelowWalkableFloor(w: MoveWorld, pos: Vec3): boolean {
  const floorY = baseFloorAt(w, pos.x, pos.z);
  return floorY !== null && pos.y < floorY - 1;
}

function isEmbeddedInSolid(w: MoveWorld, pos: Vec3, radius: number, height: number): boolean {
  const coreRadius = Math.max(0.05, radius - 0.05);
  rescueProbePos.x = pos.x;
  rescueProbePos.y = pos.y;
  rescueProbePos.z = pos.z;
  rescueProbeVel.x = 0;
  rescueProbeVel.y = 0;
  rescueProbeVel.z = 0;
  const hit = w.moveCapsule(rescueProbePos, rescueProbeVel, 0, coreRadius, height, true, probeOut);
  return hit.hitWall;
}

function clampToPlayArea(w: MoveWorld, x: number, z: number, out: Vec3): void {
  let cx = x;
  let cz = z;
  const b = w.bounds;
  if (b) {
    cx = Math.min(b.max.x - 0.4, Math.max(b.min.x + 0.4, cx));
    cz = Math.min(b.max.z - 0.4, Math.max(b.min.z + 0.4, cz));
  }
  if (Number.isFinite(w.quayX) && cx > w.quayX - 1.2) {
    cx = b ? Math.max(b.min.x + 0.4, w.quayX - 1.2) : w.quayX - 1.2;
  }
  out.x = cx;
  out.z = cz;
}

const candidatePos: Vec3 = { x: 0, y: 0, z: 0 };

function tryWalkableAt(
  w: MoveWorld,
  x: number,
  z: number,
  m: Readonly<MoveTuning>,
  out: Vec3,
): boolean {
  clampToPlayArea(w, x, z, candidatePos);
  const px = candidatePos.x;
  const pz = candidatePos.z;
  const baseY = w.terrain ? w.terrain.heightAt(px, pz) : (w.groundY ?? 0);
  candidatePos.y = baseY;
  if (
    !isEmbeddedInSolid(w, candidatePos, m.radius, m.standHeight) &&
    w.headroom(candidatePos, m.radius, m.crouchHeight, m.standHeight)
  ) {
    out.x = px;
    out.y = baseY;
    out.z = pz;
    return true;
  }
  if (w.groundHeight) {
    const slabY = w.groundHeight(px, pz, baseY + 1.2);
    if (slabY > baseY) {
      candidatePos.y = slabY;
      if (
        !isEmbeddedInSolid(w, candidatePos, m.radius, m.standHeight) &&
        w.headroom(candidatePos, m.radius, m.crouchHeight, m.standHeight)
      ) {
        out.x = px;
        out.y = slabY;
        out.z = pz;
        return true;
      }
    }
  }
  return false;
}

function rescueToNearestWalkable(
  w: MoveWorld,
  p: PlayerState,
  m: Readonly<MoveTuning>,
  ev: MoveEvents,
): void {
  const sx = p.pos.x;
  const sz = p.pos.z;
  let found = false;
  for (let ri = 0; ri < RESCUE_RADII.length && !found; ri++) {
    const r = RESCUE_RADII[ri] as number;
    if (r === 0) {
      found = tryWalkableAt(w, sx, sz, m, p.pos);
      continue;
    }
    for (let di = 0; di < RESCUE_DIRS; di++) {
      const angle = (di * Math.PI * 2) / RESCUE_DIRS;
      if (tryWalkableAt(w, sx + Math.cos(angle) * r, sz + Math.sin(angle) * r, m, p.pos)) {
        found = true;
        break;
      }
    }
  }
  if (!found) {
    p.pos.x = p.lastSafe.x;
    p.pos.y = p.lastSafe.y;
    p.pos.z = p.lastSafe.z;
  }
  p.vel.x = 0;
  p.vel.y = 0;
  p.vel.z = 0;
  p.onGround = true;
  p.airTicks = 0;
  p.fallSpeed = 0;
  hurt(p, m.rescueDamage, ev);
  ev.rescued = true;
}
