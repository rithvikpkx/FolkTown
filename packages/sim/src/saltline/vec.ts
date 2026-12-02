// Small in-place helpers for plain `Vec3` objects, standing in for three.js's `Vector3` in the
// shared core. Each helper performs the same float operations, in the same order, as the
// three.js method it replaces (named in its comment), so ported code stays bit-identical.
import type { Vec3 } from './types.ts';

/** `new Vector3(x, y, z)`. Allocates: use outside per-tick paths. */
export function vec3(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z };
}

/** `out.set(x, y, z)`. */
export function setVec3(out: Vec3, x: number, y: number, z: number): Vec3 {
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}

/** `out.copy(a)`. */
export function copyVec3(out: Vec3, a: Vec3): Vec3 {
  out.x = a.x;
  out.y = a.y;
  out.z = a.z;
  return out;
}

/** `out.addVectors(a, b)`. */
export function addVec3(out: Vec3, a: Vec3, b: Vec3): Vec3 {
  out.x = a.x + b.x;
  out.y = a.y + b.y;
  out.z = a.z + b.z;
  return out;
}

/** `out.subVectors(a, b)`. */
export function subVec3(out: Vec3, a: Vec3, b: Vec3): Vec3 {
  out.x = a.x - b.x;
  out.y = a.y - b.y;
  out.z = a.z - b.z;
  return out;
}

/** `out.copy(a).multiplyScalar(s)`. */
export function scaleVec3(out: Vec3, a: Vec3, s: number): Vec3 {
  out.x = a.x * s;
  out.y = a.y * s;
  out.z = a.z * s;
  return out;
}

/** `out.addScaledVector(v, s)`: out += v * s. */
export function addScaledVec3(out: Vec3, v: Vec3, s: number): Vec3 {
  out.x += v.x * s;
  out.y += v.y * s;
  out.z += v.z * s;
  return out;
}

/** `a.dot(b)`. */
export function dotVec3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/** `a.lengthSq()`. */
export function lengthSqVec3(a: Vec3): number {
  return a.x * a.x + a.y * a.y + a.z * a.z;
}

/** `a.length()`. */
export function lengthVec3(a: Vec3): number {
  return Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
}

/** `a.distanceToSquared(b)`. */
export function distanceSqVec3(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

/** `a.distanceTo(b)`. */
export function distanceVec3(a: Vec3, b: Vec3): number {
  return Math.sqrt(distanceSqVec3(a, b));
}

/**
 * `out.copy(a).normalize()`: three.js divides by `length() || 1`, which it does as a multiply by
 * the reciprocal (`divideScalar` = `multiplyScalar(1 / s)`), so a zero vector stays zero.
 */
export function normalizeVec3(out: Vec3, a: Vec3): Vec3 {
  const s = 1 / (Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z) || 1);
  out.x = a.x * s;
  out.y = a.y * s;
  out.z = a.z * s;
  return out;
}

/**
 * `Math.hypot(a, b)` as V8 computes it (a Kahan sum normalised by the larger magnitude; for two
 * values the compensation terms are zero). It uses only correctly rounded operations, so every
 * engine gives V8's result; other engines' own `Math.hypot` can differ in the last bit.
 */
export function hypot2(a: number, b: number): number {
  const x = Math.abs(a);
  const y = Math.abs(b);
  const m = x > y || Number.isNaN(y) ? x : y;
  if (m === Number.POSITIVE_INFINITY) return m;
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.NaN;
  if (m === 0) return 0;
  const p = x / m;
  const q = y / m;
  return Math.sqrt(p * p + q * q) * m;
}

/** `out.lerpVectors(a, b, t)`: a + (b - a) * t per component. */
export function lerpVec3(out: Vec3, a: Vec3, b: Vec3, t: number): Vec3 {
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.z = a.z + (b.z - a.z) * t;
  return out;
}
