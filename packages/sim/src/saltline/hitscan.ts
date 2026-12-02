/**
 * Hitscan: where one attack lands. The world is tested first, then the players' hit volumes up to
 * the first wall, as Saltline's `playerShot` does with `physics.raycast` and `enemies.raycast`
 * (`packages/saltline/src/game/audio.js:2749-2779`). A head hit multiplies the damage.
 *
 * Players come in as `HitPose`s, so the server's lag compensation can pass rewound poses. The
 * attacker is skipped, and in a team match so are its teammates: no friendly damage, and teammates
 * don't block attacks either. Nothing here allocates per call.
 */
import {
  BODY_RADIUS,
  bodySegment,
  createVolumeHit,
  type HitPose,
  HitZone,
  headCenter,
  rayPose,
} from './hitbox.ts';
import type { Vec3 } from './types.ts';
import { type AttackEvent, type WeaponTuning, weaponDef } from './weapons.ts';
import type { RayHit } from './world.ts';

/** The part of the collision world hitscan uses. world.ts's `World` satisfies it. */
export interface HitscanWorld {
  /** First hit along unit `dir` within `maxDist`, written into `out`; null for none. */
  raycast(origin: Vec3, dir: Vec3, maxDist: number, out: RayHit): RayHit | null;
}

/** What an attack struck. */
export const HitscanKind = { NONE: 0, WORLD: 1, PLAYER: 2 } as const;

/** Where an attack landed. */
export interface HitscanResult {
  /** A `HitscanKind` value. */
  kind: number;
  /** Distance from the origin to the hit; the range on a miss. */
  dist: number;
  /** The hit point; on a miss, the end of the range (where a tracer would stop). */
  point: Vec3;
  /** Unit surface normal at the hit: the wall's, or outward from the hit volume. -dir on a miss. */
  normal: Vec3;
  /** The wall's surface name on a world hit, '' otherwise. */
  surface: string;
  /** The `HitPose.id` of the player hit, or -1. */
  target: number;
  /** The `HitZone` of the player hit (NONE unless a player was hit). */
  zone: number;
  /** Damage to the player hit, head multiplier included (0 unless a player was hit). */
  damage: number;
}

/** A miss. */
export function createHitscanResult(): HitscanResult {
  return {
    kind: HitscanKind.NONE,
    dist: 0,
    point: { x: 0, y: 0, z: 0 },
    normal: { x: 0, y: 0, z: 0 },
    surface: '',
    target: -1,
    zone: HitZone.NONE,
    damage: 0,
  };
}

const rayOut: RayHit = {
  dist: 0,
  point: { x: 0, y: 0, z: 0 },
  normal: { x: 0, y: 0, z: 0 },
  surface: '',
  box: null,
};
const volume = createVolumeHit();
const segA: Vec3 = { x: 0, y: 0, z: 0 };
const segB: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * Casts a ray (unit `dir`) up to `range`: the world first, then every pose in play up to the
 * wall, skipping `shooterId` and, when `shooterTeam` >= 0, every pose on that team. The nearest
 * hit wins (a player exactly at the wall's distance wins over the wall; between poses at the same
 * distance, the earlier one). Fills `out` (damage 0) and returns its kind.
 */
export function hitscan(
  world: HitscanWorld,
  origin: Vec3,
  dir: Vec3,
  range: number,
  poses: ArrayLike<HitPose>,
  shooterId: number,
  shooterTeam: number,
  out: HitscanResult,
): number {
  const wall = world.raycast(origin, dir, range, rayOut);
  let best = wall !== null ? wall.dist : range;
  let target = -1;
  let zone: number = HitZone.NONE;
  let index = -1;
  for (let i = 0; i < poses.length; i++) {
    const pose = poses[i] as HitPose;
    if (!pose.alive || pose.id === shooterId) continue;
    if (shooterTeam >= 0 && pose.team === shooterTeam) continue;
    const z = rayPose(origin, dir, pose, best, volume);
    if (z !== HitZone.NONE && (index < 0 || volume.dist < best)) {
      best = volume.dist;
      target = pose.id;
      zone = z;
      index = i;
    }
  }

  out.damage = 0;
  if (index >= 0) {
    out.kind = HitscanKind.PLAYER;
    out.dist = best;
    out.surface = '';
    out.target = target;
    out.zone = zone;
    pointAlong(origin, dir, best, out.point);
    volumeNormal(poses[index] as HitPose, zone, out.point, dir, out.normal);
  } else if (wall !== null) {
    out.kind = HitscanKind.WORLD;
    out.dist = wall.dist;
    out.surface = wall.surface;
    out.target = -1;
    out.zone = HitZone.NONE;
    copy(out.point, wall.point);
    copy(out.normal, wall.normal);
  } else {
    out.kind = HitscanKind.NONE;
    out.dist = range;
    out.surface = '';
    out.target = -1;
    out.zone = HitZone.NONE;
    pointAlong(origin, dir, range, out.point);
    out.normal.x = -dir.x;
    out.normal.y = -dir.y;
    out.normal.z = -dir.z;
  }
  return out.kind;
}

/**
 * Resolves one `AttackEvent` from `stepWeapon`: `hitscan` with the weapon's range, then the
 * weapon's damage, times `t.headMultiplier` on the head. Fills `out` and returns its kind.
 */
export function resolveAttack(
  world: HitscanWorld,
  a: AttackEvent,
  t: Readonly<WeaponTuning>,
  poses: ArrayLike<HitPose>,
  shooterId: number,
  shooterTeam: number,
  out: HitscanResult,
): number {
  const def = weaponDef(t, a.weapon);
  const kind = hitscan(world, a.origin, a.dir, def.range, poses, shooterId, shooterTeam, out);
  if (kind === HitscanKind.PLAYER) {
    out.damage = def.damage * (out.zone === HitZone.HEAD ? t.headMultiplier : 1);
  }
  return kind;
}

function pointAlong(origin: Vec3, dir: Vec3, dist: number, out: Vec3): void {
  out.x = origin.x + dir.x * dist;
  out.y = origin.y + dir.y * dist;
  out.z = origin.z + dir.z * dist;
}

function copy(out: Vec3, v: Vec3): void {
  out.x = v.x;
  out.y = v.y;
  out.z = v.z;
}

/** Outward unit normal of the struck volume at `point`; -dir when it is degenerate. */
function volumeNormal(pose: HitPose, zone: number, point: Vec3, dir: Vec3, out: Vec3): void {
  let cx: number;
  let cy: number;
  let cz: number;
  if (zone === HitZone.HEAD) {
    headCenter(pose, segA);
    cx = segA.x;
    cy = segA.y;
    cz = segA.z;
  } else {
    // The nearest point of the capsule's segment.
    bodySegment(pose, segA, segB);
    const bx = segB.x - segA.x;
    const by = segB.y - segA.y;
    const bz = segB.z - segA.z;
    const bb = bx * bx + by * by + bz * bz;
    let s =
      bb > 0
        ? ((point.x - segA.x) * bx + (point.y - segA.y) * by + (point.z - segA.z) * bz) / bb
        : 0;
    s = Math.min(Math.max(s, 0), 1);
    cx = segA.x + bx * s;
    cy = segA.y + by * s;
    cz = segA.z + bz * s;
  }
  const nx = point.x - cx;
  const ny = point.y - cy;
  const nz = point.z - cz;
  const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (len > BODY_RADIUS * 1e-3) {
    out.x = nx / len;
    out.y = ny / len;
    out.z = nz / len;
  } else {
    out.x = -dir.x;
    out.y = -dir.y;
    out.z = -dir.z;
  }
}
