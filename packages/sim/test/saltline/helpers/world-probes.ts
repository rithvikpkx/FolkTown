// Seeded probes that run the same queries on a port world and Saltline's original world (mats.js
// `v_`, helpers/original-world.ts) and collect every result that is not bit-identical. Shared by
// world.test.ts (port built directly) and bake.test.ts (port loaded from a bake).
import { expect } from 'vitest';
import type { Vec3 } from '../../../src/saltline/types.ts';
import { createMoveResult, createRayHit, type World } from '../../../src/saltline/world.ts';
import { type OriginalWorld, zi } from './original-world.ts';
import { Mismatches, makeRng, moveKey, moveProbe, rayKey, rayProbe } from './world-fixtures.ts';

export interface Area {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export const HARBOUR: Area = { x0: -55, z0: -42, x1: 52, z1: 38 };
export const TERRAIN: Area = { x0: -95, z0: -72, x1: 95, z1: 72 };
export const RANDOM: Area = { x0: -75, z0: -65, x1: 75, z1: 65 };

/** How often the probes reached each kind of outcome (so a green run means something). */
export interface Coverage {
  wall: number;
  ceil: number;
  ground: number;
  boxHit: number;
  prismHit: number;
  groundHit: number;
  seaHit: number;
  miss: number;
  blocked: number;
  cramped: number;
}

export function newCoverage(): Coverage {
  return {
    wall: 0,
    ceil: 0,
    ground: 0,
    boxHit: 0,
    prismHit: 0,
    groundHit: 0,
    seaHit: 0,
    miss: 0,
    blocked: 0,
    cramped: 0,
  };
}

/** Random moves, rays, ground heights, lines of sight and headroom checks on both worlds. */
export function probe(
  world: World,
  orig: OriginalWorld,
  seed: number,
  n: number,
  area: Area,
  cov: Coverage = newCoverage(),
): Mismatches {
  const mm = new Mismatches();
  const rng = makeRng(seed);
  const hit = createRayHit();
  const res = createMoveResult();
  const c = cov;
  for (let i = 0; i < n; i++) {
    const m = moveProbe(rng, world, area);
    const pp = { ...m.pos };
    const pv = { ...m.vel };
    const op = { ...m.pos };
    const ov = { ...m.vel };
    const r1 = world.moveCapsule(pp, pv, m.dt, m.radius, m.height, m.stepUp, res);
    const r2 = orig.moveCapsule(op, ov, m.dt, m.radius, m.height, m.stepUp);
    mm.check('moveCapsule', moveKey(r1, pp, pv), moveKey(r2, op, ov), m);
    if (r1.hitWall) c.wall++;
    if (r1.hitCeil) c.ceil++;
    if (r1.onGround) c.ground++;

    const r = rayProbe(rng, world, area);
    const h1 = world.raycast(r.origin, r.dir, r.maxDist, hit);
    const h2 = orig.raycast(r.origin, r.dir, r.maxDist);
    mm.check('raycast', rayKey(h1, world.boxes), rayKey(h2, orig.boxes), r);
    if (h1 === null) c.miss++;
    else if (h1.box === null) {
      if (h1.surface === 'water') c.seaHit++;
      else c.groundHit++;
    } else if (h1.box.poly !== null) c.prismHit++;
    else c.boxHit++;

    const gx = rng.chance(0.5) ? m.pos.x : rng.range(area.x0, area.x1);
    const gz = rng.chance(0.5) ? m.pos.z : rng.range(area.z0, area.z1);
    const maxY = rng.chance(0.5) ? undefined : rng.range(-1, 12);
    mm.check(
      'groundHeight',
      [world.groundHeight(gx, gz, maxY)],
      [orig.groundHeight(gx, gz, maxY)],
      { gx, gz, maxY },
    );

    const a = r.origin;
    const b = {
      x: a.x + r.dir.x * rng.range(0, 40),
      y: a.y + r.dir.y * rng.range(0, 40),
      z: a.z + r.dir.z * rng.range(0, 40),
    };
    const los = world.lineOfSight(a, b);
    mm.check('lineOfSight', [los], [orig.lineOfSight(a, b)], { a, b });
    if (!los) c.blocked++;

    const crouch = rng.chance(0.7) ? 1.15 : rng.range(0.5, 1.5);
    const stand = rng.chance(0.7) ? 1.8 : rng.range(1.5, 2.2);
    const room = world.headroom(m.pos, zi.radius, crouch, stand);
    mm.check('headroom', [room], [orig.headroom(m.pos, zi.radius, crouch, stand)], {
      pos: m.pos,
      crouch,
      stand,
    });
    if (!room) c.cramped++;
  }
  return mm;
}

/** Player-like walks (gravity, jumps, steering, crouch) stepped on both worlds tick by tick. */
export function walk(
  world: World,
  orig: OriginalWorld,
  seed: number,
  walkers: number,
  ticks: number,
  area: Area,
): Mismatches {
  const mm = new Mismatches();
  const rng = makeRng(seed);
  const res = createMoveResult();
  const dt = 1 / 60;
  for (let k = 0; k < walkers; k++) {
    const x = rng.range(area.x0 + 10, area.x1 - 10);
    const z = rng.range(area.z0 + 10, area.z1 - 10);
    const pos: Vec3 = { x, y: world.groundHeight(x, z) + 0.5, z };
    const vel: Vec3 = { x: 0, y: 0, z: 0 };
    let heading = rng.next() * Math.PI * 2;
    let onGround = false;
    for (let t = 0; t < ticks; t++) {
      if (rng.chance(0.03)) heading += rng.range(-2, 2);
      const speed = rng.chance(0.2) ? 7.5 : 4.5;
      vel.x += (Math.cos(heading) * speed - vel.x) * 0.2;
      vel.z += (Math.sin(heading) * speed - vel.z) * 0.2;
      vel.y -= 20 * dt;
      if (onGround && rng.chance(0.02)) vel.y = 6.5;
      const height = rng.chance(0.1) ? 1.15 : 1.8;
      const op = { ...pos };
      const ov = { ...vel };
      const r1 = world.moveCapsule(pos, vel, dt, 0.32, height, true, res);
      const r2 = orig.moveCapsule(op, ov, dt, 0.32, height, true);
      mm.check('walk', moveKey(r1, pos, vel), moveKey(r2, op, ov), { k, t });
      onGround = r1.onGround;
      if (pos.y < -50) break;
    }
  }
  return mm;
}

/** No mismatches, and at least `min` results compared. */
export function expectClean(mm: Mismatches, min: number): void {
  expect(mm.list, `${mm.count} of ${mm.checked} differ`).toEqual([]);
  expect(mm.checked).toBeGreaterThanOrEqual(min);
}
