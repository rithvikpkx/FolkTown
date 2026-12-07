/**
 * Hitscan & physical projectile ballistics (sniper rounds, RPG-7 rockets, frag/flash/smoke/C4),
 * 11-arena cover ammo-box resupply + 5 Battle Royale loot ammo types, mode weapon availability,
 * and Rivet Hammer melee + quick-swing + server hit validation (`V-WPN-010`, `V-WPN-013`,
 * `V-WPN-017`, `V-WPN-032`).
 *
 * Pure erasable TypeScript in the shared simulation rules core: zero browser, three.js, ws, Node,
 * or ambient clock/randomness imports.
 */

import { createVolumeHit, type HitPose, HitZone, rayPose, STAND_EYE } from './hitbox.ts';
import {
  createHitscanResult,
  HitscanKind,
  type HitscanResult,
  type HitscanWorld,
  hitscan,
} from './hitscan.ts';
import { TICK_DT, type Vec3 } from './types.ts';
import { hypot2 } from './vec.ts';
import { createRayHit, type RayHit } from './world.ts';

// ---------------------------------------------------------------------------
// 1. Canonical 19-weapon ballistics & damage falloff (V-WPN-010)
// ---------------------------------------------------------------------------

export const ALL_19_WEAPON_IDS = Object.freeze([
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

export type WeaponRosterId19 = (typeof ALL_19_WEAPON_IDS)[number];

export const LOADOUT_17_WEAPON_IDS = Object.freeze(
  ALL_19_WEAPON_IDS.filter((id) => id !== 'm82' && id !== 'rpg7'),
) as readonly Exclude<WeaponRosterId19, 'm82' | 'rpg7'>[];

export type BallisticsCategory =
  | 'hitscan'
  | 'sniper-projectile'
  | 'rocket-projectile'
  | 'throwable-projectile'
  | 'melee';

export interface WeaponBallisticsSpec {
  readonly id: WeaponRosterId19;
  readonly category: BallisticsCategory;
  readonly maxRangeM: number;
  readonly speedMps: number;
  readonly gravityMps2: number;
  readonly damage: number;
  readonly minDamage: number;
  readonly falloffStartM: number;
  readonly falloffEndM: number;
  readonly headMultiplier: number;
  readonly armDistanceM?: number;
  readonly splashMaxDamage?: number;
  readonly splashRadiusM?: number;
  readonly fuseS?: number;
  readonly sticksOnImpact?: boolean;
}

export const SNIPER_PROJECTILE_SPEED_MPS = 850;
export const SNIPER_PROJECTILE_GRAVITY_MPS2 = 9.8;
export const RPG7_SPEED_MPS = 115;
export const RPG7_ARM_DISTANCE_M = 5.0;
export const RPG7_DIRECT_DAMAGE = 150;
export const RPG7_SPLASH_MAX_DAMAGE = 120;
export const RPG7_SPLASH_RADIUS_M = 7.0;
export const THROW_OVERHAND_SPEED_MPS = 18;
export const THROW_UNDERHAND_SPEED_MPS = 9;

export const WEAPON_BALLISTICS_SPECS: Readonly<
  Record<WeaponRosterId19, Readonly<WeaponBallisticsSpec>>
> = Object.freeze({
  m4a1: Object.freeze({
    id: 'm4a1',
    category: 'hitscan',
    maxRangeM: 300,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 26,
    minDamage: 20,
    falloffStartM: 40,
    falloffEndM: 80,
    headMultiplier: 2.2,
  }),
  akm: Object.freeze({
    id: 'akm',
    category: 'hitscan',
    maxRangeM: 300,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 34,
    minDamage: 25,
    falloffStartM: 25,
    falloffEndM: 70,
    headMultiplier: 2.2,
  }),
  mp5: Object.freeze({
    id: 'mp5',
    category: 'hitscan',
    maxRangeM: 120,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 22,
    minDamage: 15,
    falloffStartM: 15,
    falloffEndM: 40,
    headMultiplier: 2.2,
  }),
  p90: Object.freeze({
    id: 'p90',
    category: 'hitscan',
    maxRangeM: 100,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 19,
    minDamage: 13,
    falloffStartM: 12,
    falloffEndM: 35,
    headMultiplier: 2.2,
  }),
  m870: Object.freeze({
    id: 'm870',
    category: 'hitscan',
    maxRangeM: 40,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 15,
    minDamage: 4,
    falloffStartM: 8,
    falloffEndM: 25,
    headMultiplier: 1.5,
  }),
  m1014: Object.freeze({
    id: 'm1014',
    category: 'hitscan',
    maxRangeM: 35,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 11,
    minDamage: 3,
    falloffStartM: 6,
    falloffEndM: 20,
    headMultiplier: 1.5,
  }),
  m249: Object.freeze({
    id: 'm249',
    category: 'hitscan',
    maxRangeM: 300,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 27,
    minDamage: 22,
    falloffStartM: 50,
    falloffEndM: 90,
    headMultiplier: 2.2,
  }),
  mk14: Object.freeze({
    id: 'mk14',
    category: 'hitscan',
    maxRangeM: 400,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 48,
    minDamage: 40,
    falloffStartM: 120,
    falloffEndM: 250,
    headMultiplier: 2.2,
  }),
  m24: Object.freeze({
    id: 'm24',
    category: 'sniper-projectile',
    maxRangeM: 900,
    speedMps: SNIPER_PROJECTILE_SPEED_MPS,
    gravityMps2: SNIPER_PROJECTILE_GRAVITY_MPS2,
    damage: 105,
    minDamage: 105,
    falloffStartM: 900,
    falloffEndM: 900,
    headMultiplier: 2.2,
  }),
  m82: Object.freeze({
    id: 'm82',
    category: 'sniper-projectile',
    maxRangeM: 1200,
    speedMps: SNIPER_PROJECTILE_SPEED_MPS,
    gravityMps2: SNIPER_PROJECTILE_GRAVITY_MPS2,
    damage: 160,
    minDamage: 160,
    falloffStartM: 1200,
    falloffEndM: 1200,
    headMultiplier: 2.2,
  }),
  rpg7: Object.freeze({
    id: 'rpg7',
    category: 'rocket-projectile',
    maxRangeM: 600,
    speedMps: RPG7_SPEED_MPS,
    gravityMps2: 0,
    damage: RPG7_DIRECT_DAMAGE,
    minDamage: RPG7_DIRECT_DAMAGE,
    falloffStartM: 600,
    falloffEndM: 600,
    headMultiplier: 1,
    armDistanceM: RPG7_ARM_DISTANCE_M,
    splashMaxDamage: RPG7_SPLASH_MAX_DAMAGE,
    splashRadiusM: RPG7_SPLASH_RADIUS_M,
  }),
  m17: Object.freeze({
    id: 'm17',
    category: 'hitscan',
    maxRangeM: 120,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 34,
    minDamage: 26,
    falloffStartM: 20,
    falloffEndM: 40,
    headMultiplier: 2.2,
  }),
  g18: Object.freeze({
    id: 'g18',
    category: 'hitscan',
    maxRangeM: 60,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 16,
    minDamage: 10,
    falloffStartM: 8,
    falloffEndM: 25,
    headMultiplier: 2.2,
  }),
  r686: Object.freeze({
    id: 'r686',
    category: 'hitscan',
    maxRangeM: 120,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 55,
    minDamage: 40,
    falloffStartM: 25,
    falloffEndM: 50,
    headMultiplier: 2.2,
  }),
  hammer: Object.freeze({
    id: 'hammer',
    category: 'melee',
    maxRangeM: 2.2,
    speedMps: Number.POSITIVE_INFINITY,
    gravityMps2: 0,
    damage: 70,
    minDamage: 70,
    falloffStartM: 2.2,
    falloffEndM: 2.2,
    headMultiplier: 1,
  }),
  frag: Object.freeze({
    id: 'frag',
    category: 'throwable-projectile',
    maxRangeM: 80,
    speedMps: THROW_OVERHAND_SPEED_MPS,
    gravityMps2: 9.8,
    damage: 140,
    minDamage: 0,
    falloffStartM: 1.5,
    falloffEndM: 6.5,
    headMultiplier: 1,
    splashMaxDamage: 140,
    splashRadiusM: 6.5,
    fuseS: 4.0,
  }),
  flash: Object.freeze({
    id: 'flash',
    category: 'throwable-projectile',
    maxRangeM: 80,
    speedMps: THROW_OVERHAND_SPEED_MPS,
    gravityMps2: 9.8,
    damage: 5,
    minDamage: 0,
    falloffStartM: 2,
    falloffEndM: 10,
    headMultiplier: 1,
    splashMaxDamage: 5,
    splashRadiusM: 10,
    fuseS: 1.5,
  }),
  smoke: Object.freeze({
    id: 'smoke',
    category: 'throwable-projectile',
    maxRangeM: 80,
    speedMps: THROW_OVERHAND_SPEED_MPS,
    gravityMps2: 9.8,
    damage: 0,
    minDamage: 0,
    falloffStartM: 0,
    falloffEndM: 8,
    headMultiplier: 1,
    splashMaxDamage: 0,
    splashRadiusM: 8,
    fuseS: 2.0,
  }),
  c4: Object.freeze({
    id: 'c4',
    category: 'throwable-projectile',
    maxRangeM: 10,
    speedMps: 11,
    gravityMps2: 9.8,
    damage: 220,
    minDamage: 0,
    falloffStartM: 2,
    falloffEndM: 7.5,
    headMultiplier: 1,
    splashMaxDamage: 220,
    splashRadiusM: 7.5,
    sticksOnImpact: true,
  }),
});

/** Computes linear distance-falloff damage for `spec` at `distanceM` (`V-WPN-008`, `V-WPN-010`). */
export function computeFalloffDamage(
  spec: Readonly<WeaponBallisticsSpec>,
  distanceM: number,
  isHeadshot = false,
): number {
  if (!(distanceM >= 0) || distanceM > spec.maxRangeM) return 0;
  let base = spec.damage;
  if (distanceM > spec.falloffStartM) {
    if (distanceM >= spec.falloffEndM || spec.falloffEndM <= spec.falloffStartM) {
      base = spec.minDamage;
    } else {
      const t = (distanceM - spec.falloffStartM) / (spec.falloffEndM - spec.falloffStartM);
      base = spec.damage + (spec.minDamage - spec.damage) * t;
    }
  }
  return isHeadshot ? base * spec.headMultiplier : base;
}

/**
 * Resolves a lag-compensated hitscan shot (`m17`, `m4a1`, `mp5`, `mk14`, etc.) (`V-WPN-010`).
 */
export function resolveLagCompensatedHitscan(
  world: HitscanWorld,
  weaponId: WeaponRosterId19,
  origin: Vec3,
  dir: Vec3,
  shooterId: number,
  shooterTeam: number,
  viewTimeS: number,
  getRewoundPoses: (viewTimeS: number) => ArrayLike<HitPose>,
  out: HitscanResult = createHitscanResult(),
): HitscanResult {
  const spec = WEAPON_BALLISTICS_SPECS[weaponId];
  if (spec.category !== 'hitscan') {
    throw new RangeError(`Weapon "${weaponId}" is ${spec.category}, not hitscan`);
  }
  const poses = getRewoundPoses(viewTimeS);
  const kind = hitscan(world, origin, dir, spec.maxRangeM, poses, shooterId, shooterTeam, out);
  if (kind === HitscanKind.PLAYER) {
    out.damage = computeFalloffDamage(spec, out.dist, out.zone === HitZone.HEAD);
  } else {
    out.damage = 0;
  }
  return out;
}

export interface SimulatedProjectile {
  readonly id: number;
  readonly weaponId: WeaponRosterId19;
  readonly ownerId: number;
  readonly ownerTeam: number;
  readonly originY: number;
  pos: Vec3;
  vel: Vec3;
  elapsedS: number;
  travelledM: number;
  remainingFuseS: number;
  stuck: boolean;
  alive: boolean;
}

export interface ProjectileImpactEvent {
  readonly projectileId: number;
  readonly weaponId: WeaponRosterId19;
  readonly hitKind: 'player' | 'world' | 'fuse' | 'expired';
  readonly targetPlayerId: number;
  readonly hitZone: number;
  readonly hitPoint: Vec3;
  readonly arrivalTimeS: number;
  /** Vertical drop below initial launch height at impact (`originY - hitPoint.y`). */
  readonly verticalDropM: number;
  readonly travelledM: number;
  readonly armed: boolean;
  readonly exploded: boolean;
  readonly directDamage: number;
  readonly splashDamages: ReadonlyArray<{ readonly playerId: number; readonly damage: number }>;
}

const projRayHit: RayHit = createRayHit();
const projVolHit = createVolumeHit();
const segDir: Vec3 = { x: 0, y: 0, z: -1 };
const nextPosScratch: Vec3 = { x: 0, y: 0, z: 0 };

/** Spawns a physical sniper, RPG-7, or throwable projectile (`V-WPN-010`). */
export function createProjectile(
  id: number,
  weaponId: WeaponRosterId19,
  ownerId: number,
  ownerTeam: number,
  origin: Readonly<Vec3>,
  unitDir: Readonly<Vec3>,
  options: { readonly underhand?: boolean; readonly cookedS?: number } = {},
): SimulatedProjectile {
  const spec = WEAPON_BALLISTICS_SPECS[weaponId];
  if (spec.category === 'hitscan' || spec.category === 'melee') {
    throw new RangeError(`Weapon "${weaponId}" does not spawn a physical projectile`);
  }
  const len = Math.sqrt(unitDir.x * unitDir.x + unitDir.y * unitDir.y + unitDir.z * unitDir.z) || 1;
  const speed =
    spec.category === 'throwable-projectile' && options.underhand && weaponId !== 'c4'
      ? THROW_UNDERHAND_SPEED_MPS
      : spec.speedMps;

  const baseFuse = spec.fuseS ?? -1;
  const remainingFuseS =
    baseFuse > 0 ? Math.max(0.05, baseFuse - Math.max(0, options.cookedS ?? 0)) : -1;

  return {
    id,
    weaponId,
    ownerId,
    ownerTeam,
    originY: origin.y,
    pos: { x: origin.x, y: origin.y, z: origin.z },
    vel: {
      x: (unitDir.x / len) * speed,
      y: (unitDir.y / len) * speed,
      z: (unitDir.z / len) * speed,
    },
    elapsedS: 0,
    travelledM: 0,
    remainingFuseS,
    stuck: false,
    alive: true,
  };
}

function computeSplashList(
  center: Readonly<Vec3>,
  spec: Readonly<WeaponBallisticsSpec>,
  poses: ArrayLike<HitPose>,
  ownerId: number,
  ownerTeam: number,
  excludeDirectTargetId: number,
): Array<{ readonly playerId: number; readonly damage: number }> {
  const radius = spec.splashRadiusM ?? 0;
  const maxSplash = spec.splashMaxDamage ?? 0;
  const out: Array<{ readonly playerId: number; readonly damage: number }> = [];
  if (radius <= 0 || maxSplash <= 0) return out;

  for (let i = 0; i < poses.length; i++) {
    const p = poses[i] as HitPose;
    if (!p.alive || p.id === excludeDirectTargetId) continue;
    if (ownerTeam >= 0 && p.team === ownerTeam && p.id !== ownerId) continue;
    const dx = p.x - center.x;
    const dy = p.y + 0.9 - center.y;
    const dz = p.z - center.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d <= radius) {
      const dmg = maxSplash * (1 - d / radius);
      if (dmg > 0) out.push({ playerId: p.id, damage: dmg });
    }
  }
  return out;
}

/**
 * Advances one `SimulatedProjectile` by `dt` seconds using exact parabolic kinematics and swept
 * segment intersection against `world` and `poses` (`V-WPN-010`).
 */
export function stepProjectile(
  proj: SimulatedProjectile,
  world: HitscanWorld,
  poses: ArrayLike<HitPose>,
  dt = TICK_DT,
): ProjectileImpactEvent | null {
  if (!proj.alive) return null;
  const spec = WEAPON_BALLISTICS_SPECS[proj.weaponId];

  // Timed fuse countdown on throwables (frag, flash, smoke).
  if (proj.remainingFuseS > 0) {
    if (proj.remainingFuseS <= dt) {
      const rem = proj.remainingFuseS;
      if (!proj.stuck) {
        proj.pos.x += proj.vel.x * rem;
        proj.pos.y += proj.vel.y * rem - 0.5 * spec.gravityMps2 * rem * rem;
        proj.pos.z += proj.vel.z * rem;
      }
      proj.elapsedS += rem;
      proj.remainingFuseS = 0;
      proj.alive = false;
      return {
        projectileId: proj.id,
        weaponId: proj.weaponId,
        hitKind: 'fuse',
        targetPlayerId: -1,
        hitZone: HitZone.NONE,
        hitPoint: { x: proj.pos.x, y: proj.pos.y, z: proj.pos.z },
        arrivalTimeS: proj.elapsedS,
        verticalDropM: proj.originY - proj.pos.y,
        travelledM: proj.travelledM,
        armed: true,
        exploded: true,
        directDamage: 0,
        splashDamages: computeSplashList(proj.pos, spec, poses, proj.ownerId, proj.ownerTeam, -1),
      };
    }
    proj.remainingFuseS -= dt;
  }

  if (proj.stuck) {
    proj.elapsedS += dt;
    return null;
  }

  // Exact parabolic kinematic step: y(t + dt) = y(t) + vy*dt - 0.5*g*dt^2
  const g = spec.gravityMps2;
  nextPosScratch.x = proj.pos.x + proj.vel.x * dt;
  nextPosScratch.y = proj.pos.y + proj.vel.y * dt - 0.5 * g * dt * dt;
  nextPosScratch.z = proj.pos.z + proj.vel.z * dt;

  const segX = nextPosScratch.x - proj.pos.x;
  const segY = nextPosScratch.y - proj.pos.y;
  const segZ = nextPosScratch.z - proj.pos.z;
  const segLen = Math.sqrt(segX * segX + segY * segY + segZ * segZ);

  if (segLen > 1e-9) {
    segDir.x = segX / segLen;
    segDir.y = segY / segLen;
    segDir.z = segZ / segLen;

    const wallHit = world.raycast(proj.pos, segDir, segLen, projRayHit);
    let bestDist = wallHit ? wallHit.dist : segLen;
    let hitPlayerId = -1;
    let hitZone: number = HitZone.NONE;

    if (spec.category !== 'throwable-projectile') {
      for (let i = 0; i < poses.length; i++) {
        const pose = poses[i] as HitPose;
        if (!pose.alive || pose.id === proj.ownerId) continue;
        if (proj.ownerTeam >= 0 && pose.team === proj.ownerTeam) continue;
        const z = rayPose(proj.pos, segDir, pose, bestDist, projVolHit);
        if (z !== HitZone.NONE && (hitPlayerId < 0 || projVolHit.dist < bestDist)) {
          bestDist = projVolHit.dist;
          hitPlayerId = pose.id;
          hitZone = z;
        }
      }
    }

    if (hitPlayerId >= 0 || wallHit !== null) {
      const frac = Math.min(1, Math.max(0, bestDist / segLen));
      const dtHit = frac * dt;
      const hitPoint: Vec3 = {
        x: proj.pos.x + proj.vel.x * dtHit,
        y: proj.pos.y + proj.vel.y * dtHit - 0.5 * g * dtHit * dtHit,
        z: proj.pos.z + proj.vel.z * dtHit,
      };

      // Bouncing vs sticking throwables
      if (spec.category === 'throwable-projectile' && wallHit !== null) {
        proj.pos.x = hitPoint.x + wallHit.normal.x * 0.02;
        proj.pos.y = hitPoint.y + wallHit.normal.y * 0.02;
        proj.pos.z = hitPoint.z + wallHit.normal.z * 0.02;
        proj.elapsedS += dt;
        proj.travelledM += bestDist;
        if (spec.sticksOnImpact) {
          proj.vel.x = 0;
          proj.vel.y = 0;
          proj.vel.z = 0;
          proj.stuck = true;
        } else {
          // Reflect & damp bounce (frag / flash / smoke)
          const vn =
            proj.vel.x * wallHit.normal.x +
            proj.vel.y * wallHit.normal.y +
            proj.vel.z * wallHit.normal.z;
          if (vn < 0) {
            proj.vel.x = (proj.vel.x - 2 * vn * wallHit.normal.x) * 0.45;
            proj.vel.y = (proj.vel.y - 2 * vn * wallHit.normal.y) * 0.45;
            proj.vel.z = (proj.vel.z - 2 * vn * wallHit.normal.z) * 0.45;
          }
        }
        return null;
      }

      // Sniper round or RPG-7 rocket impact
      const totalTravelled = proj.travelledM + bestDist;
      const arrivalTimeS = proj.elapsedS + dtHit;
      proj.pos.x = hitPoint.x;
      proj.pos.y = hitPoint.y;
      proj.pos.z = hitPoint.z;
      proj.travelledM = totalTravelled;
      proj.elapsedS = arrivalTimeS;
      proj.alive = false;

      const armDist = spec.armDistanceM ?? 0;
      const armed = totalTravelled >= armDist;
      const exploded = spec.category === 'rocket-projectile' && armed;

      let directDamage = 0;
      if (hitPlayerId >= 0) {
        if (spec.id === 'm24') {
          const targetPose = Array.from(poses).find((p) => p.id === hitPlayerId);
          const hitHeightAboveFeet = targetPose ? hitPoint.y - targetPose.y : 1.2;
          if (hitZone === HitZone.HEAD) {
            directDamage = spec.damage * spec.headMultiplier;
          } else if (hitHeightAboveFeet >= 1.0) {
            directDamage = 105; // Upper chest one-shot kill (`V-WPN-026`)
          } else {
            directDamage = 80; // Lower body / legs (`V-WPN-026`)
          }
        } else if (spec.category === 'rocket-projectile') {
          directDamage = armed ? spec.damage : 25;
        } else {
          directDamage = hitZone === HitZone.HEAD ? spec.damage * spec.headMultiplier : spec.damage;
        }
      }

      const splashDamages = exploded
        ? computeSplashList(hitPoint, spec, poses, proj.ownerId, proj.ownerTeam, hitPlayerId)
        : [];

      return {
        projectileId: proj.id,
        weaponId: proj.weaponId,
        hitKind: hitPlayerId >= 0 ? 'player' : 'world',
        targetPlayerId: hitPlayerId,
        hitZone,
        hitPoint,
        arrivalTimeS,
        verticalDropM: proj.originY - hitPoint.y,
        travelledM: totalTravelled,
        armed,
        exploded,
        directDamage,
        splashDamages,
      };
    }
  }

  proj.pos.x = nextPosScratch.x;
  proj.pos.y = nextPosScratch.y;
  proj.pos.z = nextPosScratch.z;
  proj.vel.y -= g * dt;
  proj.elapsedS += dt;
  proj.travelledM += segLen;

  if (proj.travelledM >= spec.maxRangeM && spec.category !== 'throwable-projectile') {
    proj.alive = false;
    return {
      projectileId: proj.id,
      weaponId: proj.weaponId,
      hitKind: 'expired',
      targetPlayerId: -1,
      hitZone: HitZone.NONE,
      hitPoint: { x: proj.pos.x, y: proj.pos.y, z: proj.pos.z },
      arrivalTimeS: proj.elapsedS,
      verticalDropM: proj.originY - proj.pos.y,
      travelledM: proj.travelledM,
      armed: true,
      exploded: false,
      directDamage: 0,
      splashDamages: [],
    };
  }

  return null;
}

/** Remote-detonates a planted C4 projectile (`V-WPN-010`, `V-WPN-036`). */
export function detonateC4Projectile(
  proj: SimulatedProjectile,
  poses: ArrayLike<HitPose>,
): ProjectileImpactEvent {
  const spec = WEAPON_BALLISTICS_SPECS.c4;
  proj.alive = false;
  return {
    projectileId: proj.id,
    weaponId: 'c4',
    hitKind: 'fuse',
    targetPlayerId: -1,
    hitZone: HitZone.NONE,
    hitPoint: { x: proj.pos.x, y: proj.pos.y, z: proj.pos.z },
    arrivalTimeS: proj.elapsedS,
    verticalDropM: proj.originY - proj.pos.y,
    travelledM: proj.travelledM,
    armed: true,
    exploded: true,
    directDamage: 0,
    splashDamages: computeSplashList(proj.pos, spec, poses, proj.ownerId, proj.ownerTeam, -1),
  };
}

// ---------------------------------------------------------------------------
// 2. 11-arena cover ammo resupply & Battle Royale 5-type loot ammo (V-WPN-013)
// ---------------------------------------------------------------------------

export const AMMO_BOX_RECHARGE_S = 30.0;

export const ARENA_IDS_11 = Object.freeze([
  'belltower',
  'union',
  'founders',
  'lawson',
  'honors',
  'krach',
  'stadium',
  'cary',
  'slayter',
  'statue',
  'third-west',
] as const);

export type ArenaId11 = (typeof ARENA_IDS_11)[number];

export interface ArenaAmmoBoxDef {
  readonly id: string;
  readonly arenaId: ArenaId11;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

function makeArenaBoxes(
  arenaId: ArenaId11,
  coords: ReadonlyArray<readonly [number, number, number]>,
): readonly ArenaAmmoBoxDef[] {
  return Object.freeze(
    coords.map(([x, y, z], idx) =>
      Object.freeze({
        id: `${arenaId}-ammo-${idx + 1}`,
        arenaId,
        x,
        y,
        z,
      }),
    ),
  );
}

/**
 * Verified walkable ground-level ammo box points inside the `80 m` minimum radius of all 11
 * campus arenas (`>= 4` per arena, `V-WPN-013`).
 */
export const ARENA_AMMO_BOXES: Readonly<Record<ArenaId11, readonly ArenaAmmoBoxDef[]>> =
  Object.freeze({
    belltower: makeArenaBoxes('belltower', [
      [42.1, -0.24, -33],
      [30, -0.48, -26],
      [16, -0.48, -40],
      [30, -0.48, -54],
    ]),
    union: makeArenaBoxes('union', [
      [194, -2.1, 270],
      [178.2, -0.3, 283.9],
      [166, -0.3, 270],
      [180, -1.25, 256],
    ]),
    founders: makeArenaBoxes('founders', [
      [-106.1, 0.14, 171.8],
      [-120, 0.26, 184],
      [-133.9, 0.26, 168.2],
      [-120, 0.17, 156],
    ]),
    lawson: makeArenaBoxes('lawson', [
      [-196, -0.32, -60],
      [-210, -0.32, -46],
      [-224, -0.67, -60],
      [-210, 0.82, -74],
    ]),
    honors: makeArenaBoxes('honors', [
      [-426, 0.24, 40],
      [-440, 0.24, 54],
      [-454, 0.29, 40],
      [-440, 0.24, 26],
    ]),
    krach: makeArenaBoxes('krach', [
      [-623, -0.6, -27.9],
      [-635.4, -0.6, -27.1],
      [-644, -0.78, -40],
      [-630, -1.02, -54],
    ]),
    stadium: makeArenaBoxes('stadium', [
      [-167, 3.36, -497.2],
      [-170, 3.22, -497],
      [-181.1, 3.61, -546.8],
      [-170, 3.61, -549],
    ]),
    cary: makeArenaBoxes('cary', [
      [-316, 2.67, -560],
      [-330, 2.67, -546],
      [-344, 2.67, -560],
      [-330, 2.67, -574],
    ]),
    slayter: makeArenaBoxes('slayter', [
      [-695, 2.33, -507],
      [-727.9, 3.46, -497.1],
      [-726.5, 3.6, -521.7],
      [-698.1, 2.69, -518.5],
    ]),
    statue: makeArenaBoxes('statue', [
      [-246.4, 6.83, -766.5],
      [-250, 9.75, -766],
      [-263.5, 13.19, -783.6],
      [-250, 12.71, -794],
    ]),
    'third-west': makeArenaBoxes('third-west', [
      [-1272, -2.56, 47],
      [-1322, -2.56, 94],
      [-1334.9, -2.56, -1.3],
      [-1322, -2.56, -3],
    ]),
  });

export interface AmmoBoxRuntime {
  readonly def: ArenaAmmoBoxDef;
  readyAtS: number;
}

export interface ArenaAmmoBoxState {
  readonly arenaId: ArenaId11;
  readonly enabled: boolean;
  readonly boxes: AmmoBoxRuntime[];
}

export interface CarriedAmmoSlot {
  reserve: number;
  readonly startingReserve: number;
}

export interface PlayerAmmoInventory {
  readonly slots: Record<string, CarriedAmmoSlot>;
}

/** Creates runtime ammo box state for `arenaId` (disabled in `'battle-royale'` and `'free-roam'`). */
export function createAmmoBoxState(
  arenaId: ArenaId11,
  modeId: CombatOrPeacefulModeId = 'ffa',
): ArenaAmmoBoxState {
  const enabled = modeId !== 'battle-royale' && modeId !== 'free-roam';
  const defs = enabled ? ARENA_AMMO_BOXES[arenaId] : [];
  return {
    arenaId,
    enabled,
    boxes: defs.map((def) => ({ def, readyAtS: 0 })),
  };
}

/**
 * Attempts to resupply `inventory` from `boxId` at timestamp `nowS` (`V-WPN-013`).
 * Refills all carried weapons and throwables to their starting reserve and enters a `30.0 s`
 * recharge cooldown.
 */
export function tryUseAmmoBox(
  state: ArenaAmmoBoxState,
  boxId: string,
  inventory: PlayerAmmoInventory,
  nowS: number,
): {
  readonly refilled: boolean;
  readonly remainingCooldownS: number;
  readonly nextReadyAtS: number | null;
} {
  if (!state.enabled) {
    return { refilled: false, remainingCooldownS: 0, nextReadyAtS: null };
  }
  const box = state.boxes.find((b) => b.def.id === boxId);
  if (!box) {
    throw new RangeError(`Unknown ammo box id "${boxId}" in arena "${state.arenaId}"`);
  }
  if (nowS + 1e-9 < box.readyAtS) {
    return {
      refilled: false,
      remainingCooldownS: box.readyAtS - nowS,
      nextReadyAtS: box.readyAtS,
    };
  }

  for (const slot of Object.values(inventory.slots)) {
    if (slot.startingReserve >= 0) {
      slot.reserve = slot.startingReserve;
    }
  }
  box.readyAtS = nowS + AMMO_BOX_RECHARGE_S;
  return {
    refilled: true,
    remainingCooldownS: AMMO_BOX_RECHARGE_S,
    nextReadyAtS: box.readyAtS,
  };
}

/** Five Battle Royale loot ammo types (`V-WPN-013`). */
export const BR_AMMO_TYPES = Object.freeze([
  'pistol',
  'smg',
  'rifle',
  'shotgun',
  'sniper',
] as const);

export type BrAmmoType = (typeof BR_AMMO_TYPES)[number];

export const BR_AMMO_MAX_CARRY: Readonly<Record<BrAmmoType, number>> = Object.freeze({
  pistol: 120,
  smg: 210,
  rifle: 210,
  shotgun: 48,
  sniper: 40,
});

export type BrAmmoPouch = Record<BrAmmoType, number>;

export function createBrAmmoPouch(): BrAmmoPouch {
  return { pistol: 0, smg: 0, rifle: 0, shotgun: 0, sniper: 0 };
}

export function pickupBrAmmoLoot(pouch: BrAmmoPouch, type: BrAmmoType, amount: number): number {
  const cap = BR_AMMO_MAX_CARRY[type];
  const before = pouch[type];
  const after = Math.min(cap, before + Math.max(0, Math.floor(amount)));
  pouch[type] = after;
  return after - before;
}

// ---------------------------------------------------------------------------
// 3. Weapon availability by mode, online & offline (V-WPN-017)
// ---------------------------------------------------------------------------

export type CombatOrPeacefulModeId =
  | 'ffa'
  | 'tdm'
  | 'search-and-destroy'
  | 'battle-royale'
  | 'last-stand'
  | 'sandbox'
  | 'free-roam';

export type PlayEnvironment = 'single-player' | 'online';

export interface ModeWeaponAvailability {
  readonly modeId: CombatOrPeacefulModeId;
  readonly environment: PlayEnvironment;
  readonly mechanism:
    | 'loadout'
    | 'loadout-no-heavy'
    | 'loot'
    | 'wave-progression'
    | 'armoury-unlimited'
    | 'weapon-free';
  readonly obtainableWeaponIds: readonly WeaponRosterId19[];
  readonly loadoutWeaponIds: readonly WeaponRosterId19[];
  readonly pickupOnlyWeaponIds: readonly WeaponRosterId19[];
  readonly unlimitedAmmo: boolean;
  readonly hammerAvailable: boolean;
}

const EMPTY_WEAPONS: readonly WeaponRosterId19[] = Object.freeze([]);
const HEAVY_PICKUPS: readonly WeaponRosterId19[] = Object.freeze(['m82', 'rpg7']);

/**
 * Returns authoritative weapon availability for `modeId` in `'single-player'` or `'online'`
 * (`V-WPN-017`). Online and offline availability sets match identically in every mode.
 */
export function getModeWeaponAvailability(
  modeId: CombatOrPeacefulModeId,
  environment: PlayEnvironment = 'online',
): ModeWeaponAvailability {
  switch (modeId) {
    case 'ffa':
    case 'tdm':
      return Object.freeze({
        modeId,
        environment,
        mechanism: 'loadout',
        obtainableWeaponIds: ALL_19_WEAPON_IDS,
        loadoutWeaponIds: LOADOUT_17_WEAPON_IDS,
        pickupOnlyWeaponIds: HEAVY_PICKUPS,
        unlimitedAmmo: false,
        hammerAvailable: true,
      });
    case 'search-and-destroy':
      return Object.freeze({
        modeId,
        environment,
        mechanism: 'loadout-no-heavy',
        obtainableWeaponIds: LOADOUT_17_WEAPON_IDS,
        loadoutWeaponIds: LOADOUT_17_WEAPON_IDS,
        pickupOnlyWeaponIds: EMPTY_WEAPONS,
        unlimitedAmmo: false,
        hammerAvailable: true,
      });
    case 'battle-royale':
      return Object.freeze({
        modeId,
        environment,
        mechanism: 'loot',
        obtainableWeaponIds: ALL_19_WEAPON_IDS,
        loadoutWeaponIds: EMPTY_WEAPONS,
        pickupOnlyWeaponIds: ALL_19_WEAPON_IDS,
        unlimitedAmmo: false,
        hammerAvailable: true,
      });
    case 'last-stand':
      return Object.freeze({
        modeId,
        environment,
        mechanism: 'wave-progression',
        obtainableWeaponIds: ALL_19_WEAPON_IDS,
        loadoutWeaponIds: LOADOUT_17_WEAPON_IDS,
        pickupOnlyWeaponIds: HEAVY_PICKUPS,
        unlimitedAmmo: false,
        hammerAvailable: true,
      });
    case 'sandbox':
      return Object.freeze({
        modeId,
        environment,
        mechanism: 'armoury-unlimited',
        obtainableWeaponIds: ALL_19_WEAPON_IDS,
        loadoutWeaponIds: ALL_19_WEAPON_IDS,
        pickupOnlyWeaponIds: ALL_19_WEAPON_IDS,
        unlimitedAmmo: true,
        hammerAvailable: true,
      });
    case 'free-roam':
      return Object.freeze({
        modeId,
        environment,
        mechanism: 'weapon-free',
        obtainableWeaponIds: EMPTY_WEAPONS,
        loadoutWeaponIds: EMPTY_WEAPONS,
        pickupOnlyWeaponIds: EMPTY_WEAPONS,
        unlimitedAmmo: false,
        hammerAvailable: false,
      });
  }
}

// ---------------------------------------------------------------------------
// 4. Rivet hammer melee, quick-swing V & server hit validation (V-WPN-032)
// ---------------------------------------------------------------------------

export const RIVET_HAMMER_TIMING = Object.freeze({
  windupS: 0.13,
  strikeS: 0.09,
  followThroughS: 0.12,
  recoverS: 0.26,
  totalS: 0.6,
  reachM: 2.2,
  ringHalfAngleRad: (7 * Math.PI) / 180,
  frontDamage: 70,
  backstabAngleDeg: 60,
});

export type HammerSwingPhase = 'idle' | 'windup' | 'strike' | 'follow-through' | 'recover';

export interface HammerSwingState {
  phase: HammerSwingPhase;
  elapsedS: number;
  strikeEvaluated: boolean;
  quickSwingReturnWeapon: string | null;
  prevSwingHeld: boolean;
  lastSwingStartTimeS: number;
}

export function createHammerSwingState(): HammerSwingState {
  return {
    phase: 'idle',
    elapsedS: 0,
    strikeEvaluated: false,
    quickSwingReturnWeapon: null,
    prevSwingHeld: false,
    lastSwingStartTimeS: -10,
  };
}

export interface HammerSwingInput {
  /** Dedicated hammer attack button (when slot 3 hammer is equipped) or quick-melee `V` key. */
  readonly primarySwing?: boolean;
  readonly quickMeleeKeyV?: boolean;
  readonly currentEquippedWeapon?: string | null;
}

/**
 * Steps the 4-stage rivet hammer swing state machine (`0.13 s` windup -> `0.09 s` strike ->
 * `0.12 s` follow-through -> `0.26 s` recover = `0.60 s` total, `V-WPN-032`).
 * Completely disabled in weapon-free `'free-roam'`.
 * Returns `{ strikeReadyThisTick: true }` on the exact tick the swing enters the `strike` window.
 */
export function stepHammerSwing(
  state: HammerSwingState,
  input: HammerSwingInput,
  dt = TICK_DT,
  modeId: CombatOrPeacefulModeId = 'ffa',
  nowS = 0,
): { readonly strikeReadyThisTick: boolean; readonly phase: HammerSwingPhase } {
  if (modeId === 'free-roam') {
    state.phase = 'idle';
    state.elapsedS = 0;
    state.strikeEvaluated = false;
    state.quickSwingReturnWeapon = null;
    state.prevSwingHeld = false;
    return { strikeReadyThisTick: false, phase: 'idle' };
  }

  const held = Boolean(input.primarySwing || input.quickMeleeKeyV);
  const pressed = held && !state.prevSwingHeld;
  state.prevSwingHeld = held;

  if (state.phase === 'idle' && pressed) {
    state.phase = 'windup';
    state.elapsedS = 0;
    state.strikeEvaluated = false;
    state.lastSwingStartTimeS = nowS;
    state.quickSwingReturnWeapon = input.quickMeleeKeyV
      ? (input.currentEquippedWeapon ?? 'm4a1')
      : null;
  }

  if (state.phase === 'idle') {
    return { strikeReadyThisTick: false, phase: 'idle' };
  }

  state.elapsedS += dt;
  const t = state.elapsedS;
  const { windupS, strikeS, followThroughS, totalS } = RIVET_HAMMER_TIMING;

  if (t + 1e-9 < windupS) {
    state.phase = 'windup';
    return { strikeReadyThisTick: false, phase: 'windup' };
  }

  if (t + 1e-9 < windupS + strikeS) {
    state.phase = 'strike';
    if (!state.strikeEvaluated) {
      state.strikeEvaluated = true;
      return { strikeReadyThisTick: true, phase: 'strike' };
    }
    return { strikeReadyThisTick: false, phase: 'strike' };
  }

  if (t + 1e-9 < windupS + strikeS + followThroughS) {
    state.phase = 'follow-through';
    return { strikeReadyThisTick: false, phase: 'follow-through' };
  }

  if (t + 1e-9 < totalS) {
    state.phase = 'recover';
    return { strikeReadyThisTick: false, phase: 'recover' };
  }

  state.phase = 'idle';
  state.elapsedS = 0;
  state.strikeEvaluated = false;
  state.quickSwingReturnWeapon = null;
  return { strikeReadyThisTick: false, phase: 'idle' };
}

export interface HammerAttackerPose {
  readonly id: number;
  readonly team: number;
  readonly pos: Readonly<Vec3>;
  readonly eyeHeight?: number;
  readonly yaw: number;
  readonly pitch?: number;
}

export interface HammerTargetCandidate extends HitPose {
  readonly health?: number;
  readonly armour?: number;
}

export interface HammerStrikeResult {
  readonly hit: boolean;
  readonly targetId: number;
  readonly distanceM: number;
  readonly isBackstab: boolean;
  readonly damage: number;
  readonly instantKill: boolean;
}

const hammerRayHit: RayHit = createRayHit();
const hammerVolHit = createVolumeHit();

function buildHammerViewRay(
  yaw: number,
  pitch: number,
  localX: number,
  localY: number,
  out: Vec3,
): void {
  const inv = 1 / Math.sqrt(localX * localX + localY * localY + 1);
  const x = localX * inv;
  const y = localY * inv;
  const z = -inv;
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

const RING_DIRECTIONS = 8;
const hammerDirScratch: Vec3 = { x: 0, y: 0, z: -1 };
const hammerOriginScratch: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * Evaluates a Rivet Hammer melee strike (`2.2 m` centre ray + `~7°` 8-ray ring, `V-WPN-032`):
 * - Hits the nearest unobstructed enemy target within `<= 2.2 m` (`2.0 m` hits; `2.4 m` misses).
 * - Deals `70` damage from the front/flank, or an instant backstab kill (`>= target HP + armour`)
 *   when striking from within `60°` of the victim's back.
 */
export function evaluateHammerStrike(
  attacker: HammerAttackerPose,
  targets: ArrayLike<HammerTargetCandidate>,
  world: HitscanWorld,
): HammerStrikeResult {
  const reach = RIVET_HAMMER_TIMING.reachM;
  const ringTan = Math.tan(RIVET_HAMMER_TIMING.ringHalfAngleRad);
  const pitch = attacker.pitch ?? 0;

  hammerOriginScratch.x = attacker.pos.x;
  hammerOriginScratch.y = attacker.pos.y + (attacker.eyeHeight ?? STAND_EYE);
  hammerOriginScratch.z = attacker.pos.z;

  let bestTarget: HammerTargetCandidate | null = null;
  let bestRayDist = reach + 1;
  let bestCenterDist = reach + 1;

  // Ray 0 = centre ray; rays 1..8 = 7-deg ring rays
  for (let r = 0; r <= RING_DIRECTIONS; r++) {
    let lx = 0;
    let ly = 0;
    if (r > 0) {
      const ang = ((r - 1) * Math.PI * 2) / RING_DIRECTIONS;
      lx = Math.cos(ang) * ringTan;
      ly = Math.sin(ang) * ringTan;
    }
    buildHammerViewRay(attacker.yaw, pitch, lx, ly, hammerDirScratch);

    const wall = world.raycast(hammerOriginScratch, hammerDirScratch, reach, hammerRayHit);
    const maxRay = wall !== null ? wall.dist : reach;

    for (let i = 0; i < targets.length; i++) {
      const t = targets[i] as HammerTargetCandidate;
      if (!t.alive || t.id === attacker.id) continue;
      if (attacker.team >= 0 && t.team === attacker.team) continue;

      // Enforce <= 2.2 m reach to target origin so a target at 2.4 m strictly misses (`V-WPN-032`).
      const centerDist = hypot2(t.x - attacker.pos.x, t.z - attacker.pos.z);
      const verticalGap = Math.max(0, attacker.pos.y - (t.y + 1.8), t.y - (attacker.pos.y + 1.8));
      const dist3d = Math.sqrt(centerDist * centerDist + verticalGap * verticalGap);
      if (dist3d > reach) continue;

      const zone = rayPose(hammerOriginScratch, hammerDirScratch, t, maxRay, hammerVolHit);
      if (zone !== HitZone.NONE && hammerVolHit.dist < bestRayDist) {
        bestRayDist = hammerVolHit.dist;
        bestCenterDist = dist3d;
        bestTarget = t;
      }
    }
  }

  if (!bestTarget) {
    return {
      hit: false,
      targetId: -1,
      distanceM: 0,
      isBackstab: false,
      damage: 0,
      instantKill: false,
    };
  }

  // Backstab check: within 60 deg of victim's rear direction (+sin(victim.yaw), +cos(victim.yaw)).
  const backX = Math.sin(bestTarget.yaw);
  const backZ = Math.cos(bestTarget.yaw);
  const toAttackerX = attacker.pos.x - bestTarget.x;
  const toAttackerZ = attacker.pos.z - bestTarget.z;
  const horizLen = hypot2(toAttackerX, toAttackerZ);

  let isBackstab = false;
  if (horizLen > 1e-6) {
    const cosAngle = (toAttackerX * backX + toAttackerZ * backZ) / horizLen;
    const cosLimit = Math.cos((RIVET_HAMMER_TIMING.backstabAngleDeg * Math.PI) / 180);
    isBackstab = cosAngle >= cosLimit - 1e-9;
  }

  const targetTotalPool = Math.max(100, (bestTarget.health ?? 100) + (bestTarget.armour ?? 0));
  const damage = isBackstab ? targetTotalPool : RIVET_HAMMER_TIMING.frontDamage;

  return {
    hit: true,
    targetId: bestTarget.id,
    distanceM: bestCenterDist,
    isBackstab,
    damage,
    instantKill: isBackstab,
  };
}

export interface ServerHammerMatchContext {
  readonly modeId: CombatOrPeacefulModeId;
  readonly lastAcceptedSwingTimeByAttacker: Map<number, number>;
}

/**
 * Authoritative online server validator for a client-reported Rivet Hammer strike (`V-WPN-032`).
 * Verifies mode rules, alive state, `0.60 s` swing cadence, lag-compensated `<= 2.2 m` reach, and
 * unobstructed world raycast.
 */
export function validateServerHammerHit(
  ctx: ServerHammerMatchContext,
  attacker: HammerAttackerPose & { readonly alive: boolean },
  claimTimeS: number,
  rewoundTargets: ArrayLike<HammerTargetCandidate>,
  world: HitscanWorld,
): {
  readonly accepted: boolean;
  readonly reason: string | null;
  readonly strike: HammerStrikeResult | null;
} {
  if (ctx.modeId === 'free-roam') {
    return { accepted: false, reason: 'weapons-disabled-in-free-roam', strike: null };
  }
  if (!attacker.alive) {
    return { accepted: false, reason: 'attacker-not-alive', strike: null };
  }

  const prevTime = ctx.lastAcceptedSwingTimeByAttacker.get(attacker.id);
  if (prevTime !== undefined && claimTimeS - prevTime + 1e-6 < RIVET_HAMMER_TIMING.totalS) {
    return { accepted: false, reason: 'swing-cooldown-violation', strike: null };
  }

  const strike = evaluateHammerStrike(attacker, rewoundTargets, world);
  if (!strike.hit) {
    return { accepted: false, reason: 'out-of-reach-or-obstructed', strike };
  }

  ctx.lastAcceptedSwingTimeByAttacker.set(attacker.id, claimTimeS);
  return { accepted: true, reason: null, strike };
}
