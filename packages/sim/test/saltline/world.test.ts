// The world port (packages/sim/src/saltline/world.ts) against Saltline's original physics world
// (mats.js `v_`, loaded by helpers/original-world.ts): for the same world every query must give
// bit-identical results (Object.is on every number, same surface, same box).
import { describe, expect, it } from 'vitest';
// @ts-expect-error: untyped game module
import { createTerrain } from '../../../saltline/src/campus/terrain.js';
import { hypot2 } from '../../src/saltline/vec.ts';
import {
  createMoveResult,
  createRayHit,
  createWorld,
  GRID_CELL,
  gridGeometryFor,
  Heightfield,
  inPoly,
  LeveledHeightfield,
  type World,
} from '../../src/saltline/world.ts';
import { mirrorWorld, type OriginalWorld } from './helpers/original-world.ts';
import {
  harbourWorld,
  Mismatches,
  makeRng,
  polygon,
  randomWorld,
  rayKey,
  terrainSetup,
  terrainWorld,
} from './helpers/world-fixtures.ts';
import {
  expectClean,
  HARBOUR,
  newCoverage,
  probe,
  RANDOM,
  TERRAIN,
  walk,
} from './helpers/world-probes.ts';

describe('helpers', () => {
  it('hypot2 equals V8 Math.hypot for two arguments', () => {
    const rng = makeRng(1);
    const specials = [
      0,
      -0,
      1,
      -1,
      1e-320,
      5e-324,
      1e300,
      -1e300,
      Infinity,
      -Infinity,
      NaN,
      0.1,
      3,
      4,
    ];
    for (const a of specials)
      for (const b of specials) expect(Object.is(hypot2(a, b), Math.hypot(a, b))).toBe(true);
    for (let i = 0; i < 200_000; i++) {
      const a = (rng.next() - 0.5) * 10 ** rng.range(-8, 8);
      const b = (rng.next() - 0.5) * 10 ** rng.range(-8, 8);
      if (!Object.is(hypot2(a, b), Math.hypot(a, b))) throw new Error(`hypot2(${a}, ${b})`);
    }
  });

  it('Heightfield samples exactly like campus/terrain.js createTerrain', () => {
    const { meta, heights } = terrainSetup();
    const port = new Heightfield(meta, heights);
    const orig = createTerrain(meta, heights);
    const rng = makeRng(2);
    for (let i = 0; i < 50_000; i++) {
      const x = rng.chance(0.1) ? meta.x0 + rng.int(meta.nx + 2) * meta.dx : rng.range(-120, 120);
      const z = rng.chance(0.1) ? meta.z0 + rng.int(meta.nz + 2) * meta.dz : rng.range(-90, 90);
      if (!Object.is(port.heightAt(x, z), orig.heightAt(x, z)))
        throw new Error(`heightAt(${x}, ${z})`);
    }
    for (const [x, z] of [
      [NaN, 0],
      [0, NaN],
      [Infinity, -Infinity],
      [-1e9, 1e9],
    ] as const)
      expect(Object.is(port.heightAt(x, z), orig.heightAt(x, z))).toBe(true);
  });

  it('LeveledHeightfield samples exactly like createTerrain with coarser levels', () => {
    const { meta, heights } = terrainSetup();
    const grid = (
      x0: number,
      z0: number,
      dx: number,
      dz: number,
      nx: number,
      nz: number,
      f: (x: number, z: number) => number,
    ) => {
      const h = new Float32Array(nx * nz);
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++) h[j * nx + i] = f(x0 + i * dx, z0 + j * dz);
      return { meta: { x0, z0, dx, dz, nx, nz }, heights: h };
    };
    // a 12 m ring under the 3 m grid, as campus terrain.json has under its 2 m one, and a third
    const ring = grid(-150, -120, 12, 12, 26, 21, (x, z) => 3 * Math.sin(x * 0.02) - z * 0.01);
    const outer = grid(-400, -300, 50, 40, 17, 16, (x, z) => 8 * Math.sin((x + z) * 0.004) - 5);
    const rng = makeRng(3);
    for (const blend of [20, undefined]) {
      const b = blend ?? 60; // terrain.js: meta.blend || 60
      const port = new LeveledHeightfield(
        [
          new Heightfield(meta, heights),
          new Heightfield(ring.meta, ring.heights),
          new Heightfield(outer.meta, outer.heights),
        ],
        b,
      );
      const orig = createTerrain({ ...meta, blend }, heights, { levels: [ring, outer] });
      const check = (x: number, z: number): void => {
        if (!Object.is(port.heightAt(x, z), orig.heightAt(x, z)))
          throw new Error(`blend ${blend}: heightAt(${x}, ${z})`);
      };
      // the finer grids' edges, and `blend` inside them
      const xs = [-90, 90, -90 + b, 90 - b, -150, 150, -150 + b, 150 - b];
      const zs = [-69, 69, -69 + b, 69 - b, -120, 120, -120 + b, 120 - b];
      for (let i = 0; i < 50_000; i++) {
        const k = rng.int(10);
        const x = k === 0 ? rng.pick(xs) : k === 1 ? -150 + rng.int(28) * 12 : rng.range(-450, 450);
        const z = k === 0 ? rng.pick(zs) : k === 2 ? -69 + rng.int(49) * 3 : rng.range(-350, 350);
        check(x, z);
      }
      for (const x of xs) for (const z of [...zs, 0, 33.3]) check(x, z);
      for (const [x, z] of [
        [NaN, 0],
        [0, NaN],
        [Infinity, -Infinity],
        [-1e9, 1e9],
        [100, NaN],
      ] as const)
        check(x, z);
    }
    expect(() => new LeveledHeightfield([], 60)).toThrow('heightfield: no levels');
  });

  it('inPoly is the even-odd rule', () => {
    const square = [0, 0, 2, 0, 2, 2, 0, 2];
    expect(inPoly(square, 1, 1)).toBe(true);
    expect(inPoly(square, 3, 1)).toBe(false);
    const star = polygon(0, 0, 2, 10, 0.4);
    expect(inPoly(star, 0, 0)).toBe(true);
    expect(inPoly(star, 1.9, 0)).toBe(true);
    expect(inPoly(star, 1.9 * Math.cos(Math.PI / 5), 1.9 * Math.sin(Math.PI / 5))).toBe(false);
  });
});

describe('world port vs original', () => {
  it('harbour world: hand-made steps, ceilings, corners, prisms, cell boundaries', () => {
    const world = harbourWorld();
    const cov = newCoverage();
    expectClean(probe(world, mirrorWorld(world), 11, 20_000, HARBOUR, cov), 100_000);
    for (const k of [
      'wall',
      'ceil',
      'ground',
      'boxHit',
      'prismHit',
      'groundHit',
      'seaHit',
      'miss',
      'blocked',
      'cramped',
    ] as const)
      expect(cov[k], k).toBeGreaterThan(100);
  });

  it('terrain world: heightfield slopes, ramp, cliff, boxes and prisms on the slope', () => {
    const world = terrainWorld();
    const cov = newCoverage();
    expectClean(probe(world, mirrorWorld(world), 12, 15_000, TERRAIN, cov), 75_000);
    for (const k of [
      'wall',
      'ceil',
      'ground',
      'boxHit',
      'prismHit',
      'groundHit',
      'miss',
      'blocked',
      'cramped',
    ] as const)
      expect(cov[k], k).toBeGreaterThan(100);
  });

  it('dense random worlds', () => {
    const cov = newCoverage();
    for (const seed of [21, 22, 23, 24]) {
      const world = randomWorld(seed);
      expectClean(probe(world, mirrorWorld(world), seed * 7, 6_000, RANDOM, cov), 30_000);
    }
    for (const k of [
      'wall',
      'ceil',
      'ground',
      'boxHit',
      'prismHit',
      'groundHit',
      'seaHit',
      'miss',
      'blocked',
      'cramped',
    ] as const)
      expect(cov[k], k).toBeGreaterThan(100);
  });

  it('player-like walks tick by tick', () => {
    const h = harbourWorld();
    expectClean(walk(h, mirrorWorld(h), 31, 40, 600, HARBOUR), 1_000);
    const t = terrainWorld();
    expectClean(walk(t, mirrorWorld(t), 32, 40, 600, TERRAIN), 1_000);
    const r = randomWorld(33);
    expectClean(walk(r, mirrorWorld(r), 34, 40, 600, RANDOM), 1_000);
  });

  it('rays along grid lines, across many cells and from outside the grid', () => {
    const world = randomWorld(41, 220);
    const orig = mirrorWorld(world);
    const g = world.gridGeometry();
    const mm = new Mismatches();
    const rng = makeRng(42);
    for (let i = 0; i < 20_000; i++) {
      const onLine = rng.chance(0.5);
      const cx = g.x0 + rng.int(g.w + 2) * GRID_CELL - GRID_CELL;
      const cz = g.z0 + rng.int(g.h + 2) * GRID_CELL - GRID_CELL;
      const origin = {
        x: onLine ? cx : rng.range(g.x0 - 80, g.x0 + g.w * GRID_CELL + 80),
        y: rng.range(-1, 6),
        z: onLine && rng.chance(0.5) ? cz : rng.range(g.z0 - 80, g.z0 + g.h * GRID_CELL + 80),
      };
      const a = rng.next() * Math.PI * 2;
      const axisAligned = rng.chance(0.3);
      const dir = axisAligned
        ? rng.pick([
            { x: 1, y: 0, z: 0 },
            { x: -1, y: 0, z: 0 },
            { x: 0, y: 0, z: 1 },
            { x: 0, y: 0, z: -1 },
          ])
        : { x: Math.cos(a), y: rng.chance(0.5) ? 0 : -0.05, z: Math.sin(a) };
      const maxDist = rng.pick([50, 200, 500, 1500]);
      const h1 = world.raycast(origin, dir, maxDist);
      const k1 = rayKey(h1, world.boxes);
      const k2 = rayKey(orig.raycast(origin, dir, maxDist), orig.boxes);
      mm.check('raycast', k1, k2, { origin, dir, maxDist });
    }
    expectClean(mm, 20_000);
  });

  it('stays identical after removeBox and after changing bounds with resetGrid', () => {
    const world = randomWorld(51);
    const orig = mirrorWorld(world);
    expectClean(probe(world, orig, 52, 2_000, RANDOM), 10_000);
    const rng = makeRng(53);
    for (let i = 0; i < 40; i++) {
      const k = rng.int(world.boxes.length);
      world.removeBox(world.boxes[k] as World['boxes'][number]);
      orig.removeBox(orig.boxes[k] as OriginalWorld['boxes'][number]);
    }
    expect(world.boxes.length).toBe(orig.boxes.length);
    expectClean(probe(world, orig, 54, 2_000, RANDOM), 10_000);
    // grow the bounds: both rebuild the grid on the next query
    world.bounds.min.x = -90;
    world.bounds.max.z = 70;
    orig.raw.bounds.min.x = -90;
    orig.raw.bounds.max.z = 70;
    world.resetGrid();
    orig.resetGrid();
    expectClean(probe(world, orig, 55, 2_000, RANDOM), 10_000);
    // boxes added after the grid exists go straight into it
    world.addBox([5, 0, 5], [7, 2, 9]);
    orig.addBox([5, 0, 5], [7, 2, 9]);
    world.addPrism(polygon(-10, -10, 3, 5), 0, 2);
    orig.addPrism(polygon(-10, -10, 3, 5), 0, 2);
    expectClean(probe(world, orig, 56, 2_000, RANDOM), 10_000);
  });
});

describe('world port', () => {
  it('builds its grid like mats.js gInit', () => {
    const world = harbourWorld();
    expect(world.gridGeometry()).toEqual(gridGeometryFor(world.bounds, world.boxes));
    expect(world.gridGeometry()).toEqual({ x0: -52, z0: -40, w: 8, h: 6 });
  });

  it('reuses its out-objects', () => {
    const world = harbourWorld();
    const a = world.raycast({ x: 5, y: 1, z: 5 }, { x: 0, y: -1, z: 0 });
    const b = world.raycast({ x: 6, y: 1, z: 5 }, { x: 0, y: -1, z: 0 });
    expect(a).not.toBeNull();
    expect(a).toBe(b);
    const out = createRayHit();
    expect(world.raycast({ x: 5, y: 1, z: 5 }, { x: 0, y: -1, z: 0 }, 500, out)).toBe(out);
    const res = createMoveResult();
    expect(
      world.moveCapsule({ x: 5, y: 0, z: 5 }, { x: 1, y: 0, z: 0 }, 1 / 60, 0.32, 1.8, true, res),
    ).toBe(res);
    expect(world.moveCapsule({ x: 5, y: 0, z: 5 }, { x: 1, y: 0, z: 0 }, 1 / 60)).toBe(
      world.moveCapsule({ x: 5, y: 0, z: 5 }, { x: 1, y: 0, z: 0 }, 1 / 60),
    );
  });

  it('accepts Vec3 objects where the original takes Vector3s or arrays', () => {
    const a = createWorld();
    const b = createWorld();
    const p = a.addBox({ x: 1, y: 0, z: 2 }, { x: 0, y: 3, z: 0 });
    const q = b.addBox([1, 0, 2], [0, 3, 0]);
    expect(p.min).toEqual(q.min);
    expect(p.max).toEqual({ x: 1, y: 3, z: 2 });
    expect(b.addBox([1], [2, 2]).min).toEqual({ x: 1, y: 0, z: 0 });
  });

  it('terminates on NaN and infinite input where the original would hang or throw', () => {
    const world = randomWorld(61);
    world.raycast({ x: 0, y: 1, z: 0 }, { x: NaN, y: 0, z: 1 });
    world.raycast({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, Infinity);
    expect(world.groundHeight(NaN, 0)).toBe(world.seaY);
    const pos = { x: 0, y: 0, z: 0 };
    world.moveCapsule(pos, { x: Infinity, y: 0, z: 0 }, 1 / 60);
    world.moveCapsule({ x: NaN, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, 1 / 60);
    // NaN extents fall back to the original's linear scan, so the answer still matches
    const orig = mirrorWorld(world);
    for (const p of [
      { x: NaN, y: 0, z: 0 },
      { x: 3, y: NaN, z: 5 },
      { x: 0, y: 0.5, z: NaN },
    ])
      expect(world.headroom(p, 0.32, 1.15, 1.8)).toBe(orig.headroom(p, 0.32, 1.15, 1.8));
    const t = terrainWorld();
    t.raycast({ x: 0, y: 2, z: 0 }, { x: 1, y: 0, z: 0 }, Infinity);
  });

  it('headroom sees boxes the grid query returns at a cell boundary', () => {
    const world = createWorld();
    const x = -40 + GRID_CELL; // a cell boundary
    world.addBox([x + 0.2, 1.5, 0], [x + 1, 1.7, 1]);
    expect(world.headroom({ x: x - 0.05, y: 0, z: 0.5 }, 0.32, 1.15, 1.8)).toBe(false);
    expect(world.headroom({ x: x - 0.1, y: 0, z: 0.5 }, 0.32, 1.15, 1.8)).toBe(true);
  });
});
