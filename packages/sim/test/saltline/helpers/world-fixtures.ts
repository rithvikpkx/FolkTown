// Synthetic worlds, a seeded PRNG and bit-exact comparison helpers for the world and bake tests
// (port in packages/sim/src/saltline/world.ts vs the original in helpers/original-world.ts).
import type { Vec3 } from '../../../src/saltline/types.ts';
import {
  createWorld,
  GRID_CELL,
  Heightfield,
  type HeightfieldMeta,
  type MoveResult,
  type RayHit,
  type World,
} from '../../../src/saltline/world.ts';
import type { OriginalMoveResult, OriginalRayHit } from './original-world.ts';

export interface Rng {
  /** Uniform in [0, 1). */
  next(): number;
  range(a: number, b: number): number;
  int(n: number): number;
  chance(p: number): boolean;
  pick<T>(list: readonly T[]): T;
}

/** mulberry32: small, fast, deterministic. */
export function makeRng(seed: number): Rng {
  let s = seed >>> 0;
  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (a, b) => a + (b - a) * next(),
    int: (n) => Math.floor(next() * n),
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)] as never,
  };
}

const SURFACES = ['concrete', 'metal', 'wood', 'brick', 'glass'];

/** Regular polygon footprint (flat [x, z, …]), optionally star-shaped (concave). */
export function polygon(cx: number, cz: number, r: number, n: number, star = 0, rot = 0): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const rr = star && i % 2 ? r * star : r;
    out.push(cx + Math.cos(a) * rr, cz + Math.sin(a) * rr);
  }
  return out;
}

/**
 * The harbour-style world: flat ground to quayX, sea beyond, Kn's default bounds, plus hand-made
 * cases: steps around the step height, ceilings, corners, thin walls, bullet-only and player-only
 * boxes, convex and concave prisms, boxes on grid-cell boundaries and boxes outside the bounds.
 */
export function harbourWorld(): World {
  const w = createWorld({ groundSurfaceAt: (x) => (x < 0 ? 'concrete' : 'grass') });
  // steps: heights straddling STEP_HEIGHT (0.42) and the no-step lift (0.08)
  const steps = [0.05, 0.08, 0.2, 0.41, 0.42, 0.4201, 0.43, 0.6, 1.0];
  steps.forEach((h, i) => {
    w.addBox([-30 + i * 2.5, 0, -25], [-28.5 + i * 2.5, h, -22], { surface: 'wood' });
  });
  // stair flight
  for (let i = 0; i < 8; i++)
    w.addBox([-30, 0, -18 + i * 0.3], [-26, 0.18 * (i + 1), -17.7 + i * 0.3]);
  // ceilings: low overhangs around head height
  w.addBox([-20, 1.7, -10], [-14, 2.0, -4], { surface: 'metal' });
  w.addBox([-12, 2.2, -10], [-8, 2.5, -4], { surface: 'metal' });
  w.addBox([-6, 1.15, -10], [-2, 1.4, -4]);
  // a room corner (two walls meeting) and a doorway
  w.addBox([0, 0, 0], [8, 3, 0.3], { surface: 'brick' });
  w.addBox([0, 0, 0], [0.3, 3, 8], { surface: 'brick' });
  w.addBox([3, 0, 4], [3.2, 3, 6]);
  w.addBox([3, 0, 7], [3.2, 3, 9]);
  // thin and tiny boxes, a pillar
  w.addBox([10, 0, -5], [10.02, 2.5, 5]);
  w.addBox([12, 0, 0], [12.1, 0.1, 0.1]);
  w.addBox([14, 0, 2], [14.6, 6, 2.6], { surface: 'metal' });
  // flags
  w.addBox([16, 0, -8], [18, 2, -6], { bulletOnly: true, surface: 'glass' });
  w.addBox([16, 0, -4], [18, 2, -2], { playerOnly: true });
  w.addBox([16, 0, 0], [18, 2, 2], { noNav: true, tag: 'crate' });
  // stacked boxes (a floor above a floor) and a raised platform with a gap
  w.addBox([20, 0, 6], [24, 1, 10]);
  w.addBox([20, 2.6, 6], [24, 2.8, 10]);
  w.addBox([25, 0.5, 6], [28, 0.9, 10]);
  // boxes on grid-cell boundaries (the grid starts at the bounds' min x/z, -40 and -30)
  for (let k = 1; k < 5; k++) {
    const gx = -40 + k * GRID_CELL;
    w.addBox([gx - 0.5, 0, 12], [gx, 1.5, 13]);
    w.addBox([gx, 0, 15], [gx + 0.5, 1.5, 16]);
  }
  // prisms: triangle, rotated square, concave star, concave L, a sloped-looking stack
  w.addPrism(polygon(-20, 10, 2, 3), 0, 2.5, { surface: 'brick' });
  w.addPrism(polygon(-12, 10, 2, 4, 0, 0.3), 0, 1.2);
  w.addPrism(polygon(-4, 12, 3, 10, 0.45), 0, 3);
  w.addPrism([4, 16, 9, 16, 9, 18, 6, 18, 6, 21, 4, 21], 0, 2.2, { surface: 'wood' });
  w.addPrism(polygon(-25, 20, 1.5, 6), 0.3, 0.7);
  w.addPrism(polygon(-25, 20, 1, 6), 1.8, 2.4, { bulletOnly: true });
  // past the quay and outside the bounds (both grow the grid)
  w.addBox([31, -1, -5], [36, 0.5, -1]);
  w.addBox([-52, 0, -40], [-45, 4, -33]);
  w.addBox([44, 0, 31], [50, 2, 36]);
  return w;
}

export interface TerrainSetup {
  meta: HeightfieldMeta & { minY: number; maxY: number };
  heights: Float32Array;
}

/** A rolling heightfield with a ramp and a cliff, stored as Float32 like the campus terrain. */
export function terrainSetup(): TerrainSetup {
  const nx = 61;
  const nz = 47;
  const meta = { x0: -90, z0: -69, dx: 3, dz: 3, nx, nz, minY: 0, maxY: 0 };
  const heights = new Float32Array(nx * nz);
  let lo = Infinity;
  let hi = -Infinity;
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = meta.x0 + i * meta.dx;
      const z = meta.z0 + j * meta.dz;
      let h = 2.5 * Math.sin(x * 0.05) + 1.7 * Math.cos(z * 0.07 + 0.4) + 0.002 * x * z;
      if (x > 30 && x < 60) h += (x - 30) * 0.25; // ramp
      if (z > 40) h += 4; // cliff
      const k = j * nx + i;
      heights[k] = h;
      const f = heights[k] as number;
      lo = Math.min(lo, f);
      hi = Math.max(hi, f);
    }
  meta.minY = Math.floor(lo);
  meta.maxY = Math.ceil(hi);
  return { meta, heights };
}

/** The hifi-style world over `terrainSetup()`: Kn as campus/hifi/index.js sets it, plus boxes. */
export function terrainWorld(setup: TerrainSetup = terrainSetup()): World {
  const { meta, heights } = setup;
  const t = new Heightfield(meta, heights);
  const w = createWorld({
    bounds: {
      min: { x: meta.x0, y: Math.min(0, meta.minY - 10), z: meta.z0 },
      max: {
        x: meta.x0 + (meta.nx - 1) * meta.dx,
        y: 120 + meta.maxY,
        z: meta.z0 + (meta.nz - 1) * meta.dz,
      },
    },
    groundY: 0,
    seaY: -300,
    quayX: 1e9,
    terrain: t,
    terrainMinY: meta.minY,
    terrainMaxY: meta.maxY,
    groundSurfaceAt: () => 'concrete',
  });
  const rng = makeRng(7);
  for (let i = 0; i < 70; i++) {
    const x = rng.range(-85, 85);
    const z = rng.range(-65, 65);
    const base = t.heightAt(x, z) - rng.range(0, 0.6);
    const sx = rng.range(0.2, 9);
    const sz = rng.range(0.2, 9);
    const h = rng.chance(0.3) ? rng.range(0.05, 0.6) : rng.range(1, 12);
    if (rng.chance(0.25)) {
      w.addPrism(
        polygon(x, z, Math.max(sx, sz) / 2, 3 + rng.int(6), rng.chance(0.4) ? 0.5 : 0, rng.next()),
        base,
        base + h,
        {
          surface: rng.pick(SURFACES),
        },
      );
    } else
      w.addBox([x, base, z], [x + sx, base + h, z + sz], {
        surface: rng.pick(SURFACES),
        bulletOnly: rng.chance(0.05),
        playerOnly: rng.chance(0.05),
      });
  }
  return w;
}

/** A dense random harbour-style world: many overlapping boxes and prisms of all sizes. */
export function randomWorld(seed: number, count = 160): World {
  const rng = makeRng(seed);
  const w = createWorld({
    bounds: { min: { x: -60, y: -5, z: -50 }, max: { x: 60, y: 40, z: 50 } },
    quayX: 40,
    groundSurfaceAt: rng.chance(0.5) ? () => 'asphalt' : null,
  });
  for (let i = 0; i < count; i++) {
    const x = rng.range(-70, 70);
    const z = rng.range(-60, 60);
    const y = rng.chance(0.6) ? 0 : rng.range(-1, 6);
    const sx = rng.chance(0.2) ? rng.range(0.02, 0.4) : rng.range(0.4, 14);
    const sz = rng.chance(0.2) ? rng.range(0.02, 0.4) : rng.range(0.4, 14);
    const h = rng.chance(0.3) ? rng.pick([0.08, 0.2, 0.42, 0.43, 0.6]) : rng.range(0.1, 8);
    const opts = {
      surface: rng.pick(SURFACES),
      bulletOnly: rng.chance(0.06),
      playerOnly: rng.chance(0.06),
      noNav: rng.chance(0.1),
    };
    if (rng.chance(0.3))
      w.addPrism(
        polygon(
          x,
          z,
          rng.range(0.5, 6),
          3 + rng.int(7),
          rng.chance(0.5) ? rng.range(0.3, 0.8) : 0,
          rng.next() * 6,
        ),
        y,
        y + h,
        opts,
      );
    else w.addBox([x, y, z], [x + sx, y + h, z + sz], opts);
  }
  return w;
}

// ---- bit-exact comparison ----

/** Object.is: distinguishes +0/-0, treats NaN as equal to NaN. */
export function same(a: unknown, b: unknown): boolean {
  return Object.is(a, b);
}

export function vecSame(a: Vec3, b: Vec3): boolean {
  return Object.is(a.x, b.x) && Object.is(a.y, b.y) && Object.is(a.z, b.z);
}

/** A ray result as a flat list (box as its index in the world's box list, -1 for none). */
export function rayKey(hit: RayHit | OriginalRayHit | null, boxes: readonly unknown[]): unknown[] {
  if (hit === null) return [null];
  return [
    hit.dist,
    hit.point.x,
    hit.point.y,
    hit.point.z,
    hit.normal.x,
    hit.normal.y,
    hit.normal.z,
    hit.surface,
    hit.box === null ? -1 : boxes.indexOf(hit.box),
  ];
}

export function moveKey(r: MoveResult | OriginalMoveResult, pos: Vec3, vel: Vec3): unknown[] {
  return [r.onGround, r.hitWall, r.hitCeil, r.surface, pos.x, pos.y, pos.z, vel.x, vel.y, vel.z];
}

export function keysSame(a: unknown[], b: unknown[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
  return true;
}

/** Collects mismatches (with their inputs) so a failing test shows the first few. */
export class Mismatches {
  readonly list: string[] = [];
  count = 0;
  checked = 0;
  check(label: string, port: unknown[], orig: unknown[], input: unknown): void {
    this.checked++;
    if (keysSame(port, orig)) return;
    this.count++;
    if (this.list.length < 5)
      this.list.push(`${label} ${JSON.stringify(input)}\n  port ${fmt(port)}\n  orig ${fmt(orig)}`);
  }
}

function fmt(k: unknown[]): string {
  return JSON.stringify(
    k.map((v) =>
      typeof v === 'number' && (Object.is(v, -0) || !Number.isFinite(v)) ? String(v) : v,
    ),
  );
}

// ---- probe generators ----

export interface MoveProbe {
  pos: Vec3;
  vel: Vec3;
  dt: number;
  radius: number | undefined;
  height: number | undefined;
  stepUp: boolean | undefined;
}

/** A capsule move near a random box (often touching or inside it) or anywhere in `area`. */
export function moveProbe(
  rng: Rng,
  world: World,
  area: { x0: number; z0: number; x1: number; z1: number },
): MoveProbe {
  let x: number;
  let z: number;
  let y: number;
  const boxes = world.boxes;
  if (boxes.length && rng.chance(0.75)) {
    const b = rng.pick(boxes);
    const m = rng.range(-0.1, 0.9);
    x = rng.chance(0.5)
      ? rng.range(b.min.x - m, b.max.x + m)
      : rng.pick([b.min.x - m, b.max.x + m, b.min.x, b.max.x]);
    z = rng.chance(0.5)
      ? rng.range(b.min.z - m, b.max.z + m)
      : rng.pick([b.min.z - m, b.max.z + m, b.min.z, b.max.z]);
    y = rng.pick([
      b.min.y,
      b.max.y,
      b.min.y - 1.8,
      b.max.y - 0.42,
      b.max.y - 0.2,
      rng.range(b.min.y - 2, b.max.y + 0.5),
    ]);
  } else {
    x = rng.range(area.x0, area.x1);
    z = rng.range(area.z0, area.z1);
    y = world.groundHeight(x, z) + rng.pick([0, 0, 0.01, 0.3, 1, -0.05]);
  }
  const speed = rng.pick([0, 0.5, 4, 7.5, 12, 30]);
  const a = rng.next() * Math.PI * 2;
  const vel = {
    x: rng.chance(0.1) ? 0 : Math.cos(a) * speed,
    y: rng.pick([0, -0.5, -3, -12, 2, 6, -30]),
    z: rng.chance(0.1) ? 0 : Math.sin(a) * speed,
  };
  return {
    pos: { x, y, z },
    vel,
    dt: rng.pick([1 / 60, 1 / 60, 1 / 60, 1 / 30, 0.1, 0.25]),
    radius: rng.chance(0.7) ? undefined : rng.pick([0.32, 0.2, 0.5, 0.75]),
    height: rng.chance(0.7) ? undefined : rng.pick([1.8, 1.15, 0.5]),
    stepUp: rng.chance(0.7) ? undefined : rng.chance(0.5),
  };
}

export interface RayProbe {
  origin: Vec3;
  dir: Vec3;
  maxDist: number | undefined;
}

function unit(x: number, y: number, z: number): Vec3 {
  const l = Math.sqrt(x * x + y * y + z * z) || 1;
  return { x: x / l, y: y / l, z: z / l };
}

/** A ray from near a box face/edge (often grazing), from anywhere, or axis-aligned. */
export function rayProbe(
  rng: Rng,
  world: World,
  area: { x0: number; z0: number; x1: number; z1: number },
): RayProbe {
  const boxes = world.boxes;
  let origin: Vec3;
  if (boxes.length && rng.chance(0.6)) {
    const b = rng.pick(boxes);
    origin = {
      x: rng.pick([b.min.x, b.max.x, rng.range(b.min.x - 3, b.max.x + 3)]),
      y: rng.pick([b.min.y, b.max.y, rng.range(b.min.y - 1, b.max.y + 2)]),
      z: rng.pick([b.min.z, b.max.z, rng.range(b.min.z - 3, b.max.z + 3)]),
    };
  } else {
    origin = {
      x: rng.range(area.x0 - 20, area.x1 + 20),
      y: rng.range(-2, 15),
      z: rng.range(area.z0 - 20, area.z1 + 20),
    };
  }
  let dir: Vec3;
  const kind = rng.int(6);
  if (kind === 0) {
    const axis = rng.int(3);
    const s = rng.chance(0.5) ? 1 : -1;
    dir = { x: axis === 0 ? s : 0, y: axis === 1 ? s : 0, z: axis === 2 ? s : 0 };
  } else if (kind === 1) dir = unit(rng.range(-1, 1), 0, rng.range(-1, 1));
  else if (kind === 2) dir = unit(rng.range(-1, 1), rng.range(-1, -0.02), rng.range(-1, 1));
  else if (kind === 3)
    dir = unit(
      rng.chance(0.5) ? 0 : rng.range(-1, 1),
      rng.range(-1, 1),
      rng.chance(0.5) ? 0 : rng.range(-1, 1),
    );
  else dir = unit(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1));
  return { origin, dir, maxDist: rng.chance(0.4) ? undefined : rng.pick([0.5, 3, 25, 120, 600]) };
}
