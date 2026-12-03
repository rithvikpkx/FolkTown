/**
 * Player hit volumes and exact ray tests against them.
 *
 * Each player has two volumes, sized from the original bot rig and its `_raycast`
 * (`packages/saltline/src/game/enemies.js:2064-2073`):
 * - a head sphere (r 0.135) centred at eye height: 1.68 m standing, 1.05 m crouched by default;
 * - a body capsule (r 0.24) from 0.24 m above the feet up to 1.28 m standing, its top leaning
 *   0.04 m toward where the player faces.
 *
 * Crouching lowers the capsule's top as far as it lowers the eye (standEye - crouchEye: 0.63 m by
 * default, so the top reaches 0.65 m), keeping the head just clear of the body as it is standing.
 * That matches the puppet that draws remote players (`createPuppetFactory` in saltline's
 * net/puppets.js), whose crouched head sits at the crouched eye; the single-player bot rig's
 * capsule drops only 0.38 m.
 *
 * Poses are plain records so the server's lag compensation can store rewound copies and pass them
 * to hitscan. Each pose carries its room's eye heights, since a room's tuning may change them.
 * Nothing here allocates per call.
 */
import type { Vec3 } from './types.ts';

/** Head sphere radius (m). */
export const HEAD_RADIUS = 0.135;
/** Body capsule radius (m). */
export const BODY_RADIUS = 0.24;
/** The default standing eye height above the feet (m), `DEFAULT_MOVE_TUNING.standEye`. */
export const STAND_EYE = 1.68;
/** The default crouched eye height above the feet (m), `DEFAULT_MOVE_TUNING.crouchEye`. */
export const CROUCH_EYE = 1.05;
/** Height of the capsule's lower end above the feet (m). */
export const BODY_BOTTOM = 0.24;
/** Height of the capsule's upper end above the feet when standing (m). */
export const BODY_TOP = 1.28;
/** How far the capsule's upper end leans toward the facing direction (m). */
export const BODY_LEAN = 0.04;

/** A ray: an origin and a unit direction. */
export interface Ray {
  origin: Vec3;
  dir: Vec3;
}

/** A zeroed ray pointing toward -z. */
export function createRay(): Ray {
  return { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: -1 } };
}

/** Where a player's hit volumes are at one tick. */
export interface HitPose {
  /** Player id (seat index). */
  id: number;
  /** Team index, or -1 for none (free-for-all). */
  team: number;
  /** False while out of play: hitscan skips the pose. */
  alive: boolean;
  /** Feet position. */
  x: number;
  y: number;
  z: number;
  /** Eye height above the feet: `standEye` standing, down to `crouchEye` fully crouched. */
  eye: number;
  /** The room tuning's standing eye height (`t.move.standEye`). */
  standEye: number;
  /** The room tuning's crouched eye height (`t.move.crouchEye`). */
  crouchEye: number;
  /** Facing yaw (radians; 0 looks toward -z). */
  yaw: number;
}

/**
 * A pose for player `id`, standing at the origin and in play, for a room with these eye heights
 * (the default tuning's unless given).
 */
export function createHitPose(id = 0, standEye = STAND_EYE, crouchEye = CROUCH_EYE): HitPose {
  return {
    id,
    team: -1,
    alive: true,
    x: 0,
    y: 0,
    z: 0,
    eye: standEye,
    standEye,
    crouchEye,
    yaw: 0,
  };
}

/** Copies every field of `src` into `dst` and returns `dst`. */
export function copyHitPose(dst: HitPose, src: HitPose): HitPose {
  dst.id = src.id;
  dst.team = src.team;
  dst.alive = src.alive;
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
  dst.eye = src.eye;
  dst.standEye = src.standEye;
  dst.crouchEye = src.crouchEye;
  dst.yaw = src.yaw;
  return dst;
}

/** Which volume a ray struck. */
export const HitZone = { NONE: 0, BODY: 1, HEAD: 2 } as const;

/** The result of `rayPose`. */
export interface VolumeHit {
  /** A `HitZone` value. */
  zone: number;
  /** Distance along the ray to the volume's surface, or -1 on a miss. */
  dist: number;
}

/** A miss. */
export function createVolumeHit(): VolumeHit {
  return { zone: HitZone.NONE, dist: -1 };
}

/**
 * 0 standing to 1 fully crouched, from the eye height and the room's standing and crouched eye
 * heights (the default tuning's unless given). Always 0 when they leave no room to crouch.
 */
export function crouchAmount(eye: number, standEye = STAND_EYE, crouchEye = CROUCH_EYE): number {
  const span = standEye - crouchEye;
  if (!(span > 0)) return 0;
  const c = (standEye - eye) / span;
  return Math.min(Math.max(c, 0), 1);
}

/**
 * How far crouching lowers the body volume's top (m): as far as the eye has dropped below
 * `standEye`, at most `standEye - crouchEye` (the default tuning's heights unless given). Bots aim
 * lower by the same amount, so their aim stays on the same part of the body.
 */
export function crouchDrop(eye: number, standEye = STAND_EYE, crouchEye = CROUCH_EYE): number {
  return (standEye - crouchEye) * crouchAmount(eye, standEye, crouchEye);
}

/** The head sphere's centre. */
export function headCenter(pose: HitPose, out: Vec3): Vec3 {
  out.x = pose.x;
  out.y = pose.y + pose.eye;
  out.z = pose.z;
  return out;
}

/**
 * The body capsule's lower (`outA`) and upper (`outB`) segment ends. The upper end drops from
 * `BODY_TOP` as far as the eye has dropped below `standEye` (at most `standEye - crouchEye`), and
 * never below the lower end.
 */
export function bodySegment(pose: HitPose, outA: Vec3, outB: Vec3): void {
  const drop = crouchDrop(pose.eye, pose.standEye, pose.crouchEye);
  outA.x = pose.x;
  outA.y = pose.y + BODY_BOTTOM;
  outA.z = pose.z;
  outB.x = pose.x - Math.sin(pose.yaw) * BODY_LEAN;
  outB.y = pose.y + Math.max(BODY_TOP - drop, BODY_BOTTOM);
  outB.z = pose.z - Math.cos(pose.yaw) * BODY_LEAN;
}

/**
 * Distance along a ray (unit `dir`) to where it enters a sphere: 0 if `origin` is already inside,
 * -1 on a miss or when the entry lies beyond `maxDist`.
 */
export function raySphere(
  origin: Vec3,
  dir: Vec3,
  center: Vec3,
  radius: number,
  maxDist: number,
): number {
  const mx = origin.x - center.x;
  const my = origin.y - center.y;
  const mz = origin.z - center.z;
  const c = mx * mx + my * my + mz * mz - radius * radius;
  if (c <= 0) return 0;
  const b = mx * dir.x + my * dir.y + mz * dir.z;
  if (b >= 0) return -1;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t <= maxDist ? t : -1;
}

/**
 * Distance along a ray (unit `dir`) to where it enters the capsule around segment `a`-`b`: 0 if
 * `origin` is already inside, -1 on a miss or when the entry lies beyond `maxDist`. Exact: the
 * nearest of the cylinder side (within the segment) and the two end spheres.
 */
export function rayCapsule(
  origin: Vec3,
  dir: Vec3,
  a: Vec3,
  b: Vec3,
  radius: number,
  maxDist: number,
): number {
  const bax = b.x - a.x;
  const bay = b.y - a.y;
  const baz = b.z - a.z;
  const oax = origin.x - a.x;
  const oay = origin.y - a.y;
  const oaz = origin.z - a.z;
  const baba = bax * bax + bay * bay + baz * baz;
  const baoa = bax * oax + bay * oay + baz * oaz;
  const r2 = radius * radius;

  // Origin inside: its distance to the segment is within the radius.
  let s = baba > 0 ? baoa / baba : 0;
  s = Math.min(Math.max(s, 0), 1);
  const px = oax - bax * s;
  const py = oay - bay * s;
  const pz = oaz - baz * s;
  if (px * px + py * py + pz * pz <= r2) return 0;

  let best = Number.POSITIVE_INFINITY;
  const bard = bax * dir.x + bay * dir.y + baz * dir.z;
  const k2 = baba - bard * bard;
  if (k2 > 1e-12 * baba) {
    // The infinite cylinder's entry, kept only if it lies between the segment ends.
    const rdoa = dir.x * oax + dir.y * oay + dir.z * oaz;
    const oaoa = oax * oax + oay * oay + oaz * oaz;
    const k1 = baba * rdoa - baoa * bard;
    const k0 = baba * oaoa - baoa * baoa - r2 * baba;
    const h = k1 * k1 - k2 * k0;
    if (h >= 0) {
      const t = (-k1 - Math.sqrt(h)) / k2;
      const y = baoa + t * bard;
      if (t >= 0 && y > 0 && y < baba) best = t;
    }
  }
  const ta = raySphere(origin, dir, a, radius, best);
  if (ta >= 0 && ta < best) best = ta;
  const tb = raySphere(origin, dir, b, radius, best);
  if (tb >= 0 && tb < best) best = tb;
  return best <= maxDist ? best : -1;
}

const headScratch: Vec3 = { x: 0, y: 0, z: 0 };
const bodyA: Vec3 = { x: 0, y: 0, z: 0 };
const bodyB: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * Tests a ray against one pose's head sphere and body capsule, ignoring `alive` and teams (the
 * caller filters). The nearer volume wins, the head on a tie. Writes `out` and returns its zone.
 */
export function rayPose(
  origin: Vec3,
  dir: Vec3,
  pose: HitPose,
  maxDist: number,
  out: VolumeHit,
): number {
  let zone: number = HitZone.NONE;
  let dist = raySphere(origin, dir, headCenter(pose, headScratch), HEAD_RADIUS, maxDist);
  if (dist >= 0) zone = HitZone.HEAD;
  bodySegment(pose, bodyA, bodyB);
  const body = rayCapsule(origin, dir, bodyA, bodyB, BODY_RADIUS, maxDist);
  if (body >= 0 && (zone === HitZone.NONE || body < dist)) {
    zone = HitZone.BODY;
    dist = body;
  }
  out.zone = zone;
  out.dist = zone === HitZone.NONE ? -1 : dist;
  return zone;
}
