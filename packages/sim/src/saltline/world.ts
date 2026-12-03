// Saltline's physics world (`v_`, packages/saltline/src/game/mats.js:2162) ported to the shared
// deterministic core: axis-aligned boxes and vertical prisms in a 16 m grid over xz, over either
// a terrain heightfield or the harbour's ground plane and sea. Every query performs the
// original's float operations in the original's order, so the same world gives bit-identical
// results. Queries write into reusable out-objects instead of allocating. The global `Kn`
// (common.js:10) that the original reads becomes per-world fields. `Math.hypot` becomes `hypot2`,
// which gives V8's two-argument result bit for bit on every engine.
import type { BakeData, BakeLevel, BakeTerrain } from './bake.ts';
import { decodeBake } from './bake.ts';
import type { Vec3 } from './types.ts';
import { hypot2 } from './vec.ts';

/** Step-up height in metres (mats.js `hg`). */
export const STEP_HEIGHT = 0.42;
/** Spatial grid cell size in metres (mats.js `gcell`). */
export const GRID_CELL = 16;
/** Most horizontal sub-steps one moveCapsule call takes (the original has no limit). */
const MAX_SUBSTEPS = 4096;

/** Anything with `heightAt(x, z)`: the campus terrain sampler (terrain.js) or a `Heightfield`. */
export interface TerrainSampler {
  heightAt(x: number, z: number): number;
}

export interface Bounds {
  min: Vec3;
  max: Vec3;
}

export interface BoxOptions {
  surface?: string;
  tag?: string;
  noNav?: boolean;
  /** Stops rays (hitscan, line of sight), not movement: the original's `bulletOnly` (mats.js). */
  hitOnly?: boolean;
  playerOnly?: boolean;
}

export interface Box {
  min: Vec3;
  max: Vec3;
  surface: string;
  tag: string;
  noNav: boolean;
  /** Stops rays (hitscan, line of sight), not movement: the original's `bulletOnly` (mats.js). */
  hitOnly: boolean;
  playerOnly: boolean;
  /** Flat [x0, z0, x1, z1, …] footprint of a vertical prism; null for a plain box. */
  poly: ArrayLike<number> | null;
  /** Query stamp that de-duplicates grid candidates (mats.js `_s`). */
  stamp: number;
}

export interface RayHit {
  dist: number;
  point: Vec3;
  normal: Vec3;
  surface: string;
  /** The box hit, or null for terrain, ground or sea. */
  box: Box | null;
}

export interface MoveResult {
  onGround: boolean;
  hitWall: boolean;
  hitCeil: boolean;
  surface: string;
}

/** The grid's origin and size in cells, as mats.js `gInit` computes them. */
export interface GridGeometry {
  x0: number;
  z0: number;
  w: number;
  h: number;
}

/** Per-world replacement for the original's global `Kn`; omitted fields take Kn's defaults. */
export interface WorldConfig {
  bounds?: Bounds;
  groundY?: number;
  seaY?: number;
  quayX?: number;
  terrain?: TerrainSampler | null;
  terrainMinY?: number;
  terrainMaxY?: number;
  /** The level's `groundSurfaceAt` (hifi: always 'concrete'); null when the level has none. */
  groundSurfaceAt?: ((x: number, z: number) => string) | null;
}

export function createRayHit(): RayHit {
  return {
    dist: 0,
    point: { x: 0, y: 0, z: 0 },
    normal: { x: 0, y: 0, z: 0 },
    surface: '',
    box: null,
  };
}

export function createMoveResult(): MoveResult {
  return { onGround: false, hitWall: false, hitCeil: false, surface: 'concrete' };
}

export interface HeightfieldMeta {
  x0: number;
  z0: number;
  dx: number;
  dz: number;
  nx: number;
  nz: number;
}

/**
 * One campus terrain grid (campus/terrain.js `gridLevel`, which is all a single-grid
 * `createTerrain(meta, heights).heightAt` samples): bilinear over Float32 nodes, clamped at the
 * edges. Same float operations as the original.
 */
export class Heightfield implements TerrainSampler {
  readonly x0: number;
  readonly z0: number;
  readonly dx: number;
  readonly dz: number;
  readonly nx: number;
  readonly nz: number;
  /** The far edges: the last node column's x and the last node row's z (terrain.js `x1`, `z1`). */
  readonly x1: number;
  readonly z1: number;
  readonly heights: Float32Array;
  private readonly idx: number;
  private readonly idz: number;

  constructor(meta: HeightfieldMeta, heights: Float32Array) {
    if (heights.length !== meta.nx * meta.nz)
      throw new Error('heightfield: heights length mismatch');
    this.x0 = meta.x0;
    this.z0 = meta.z0;
    this.dx = meta.dx;
    this.dz = meta.dz;
    this.nx = meta.nx;
    this.nz = meta.nz;
    this.x1 = meta.x0 + (meta.nx - 1) * meta.dx;
    this.z1 = meta.z0 + (meta.nz - 1) * meta.dz;
    this.heights = heights;
    this.idx = 1 / meta.dx;
    this.idz = 1 / meta.dz;
  }

  /** Distance in metres from (x, z) to the grid's nearest edge, negative outside (`inset`). */
  inset(x: number, z: number): number {
    return Math.min(x - this.x0, this.x1 - x, z - this.z0, this.z1 - z);
  }

  heightAt(x: number, z: number): number {
    const nx = this.nx;
    const nz = this.nz;
    const H = this.heights;
    let fx = (x - this.x0) * this.idx;
    let fz = (z - this.z0) * this.idz;
    if (!(fx > 0)) fx = 0;
    else if (fx > nx - 1) fx = nx - 1;
    if (!(fz > 0)) fz = 0;
    else if (fz > nz - 1) fz = nz - 1;
    let i = fx | 0;
    let j = fz | 0;
    if (i > nx - 2) i = nx - 2;
    if (j > nz - 2) j = nz - 2;
    const tx = fx - i;
    const tz = fz - j;
    const k = j * nx + i;
    const h00 = H[k] as number;
    const h10 = H[k + 1] as number;
    const h01 = H[k + nx] as number;
    const h11 = H[k + nx + 1] as number;
    const a = h00 + (h10 - h00) * tx;
    const b = h01 + (h11 - h01) * tx;
    return a + (b - a) * tz;
  }
}

/**
 * The campus terrain sampler over several grids, finest first (`createTerrain(meta, heights,
 * { levels }).heightAt`, campus/terrain.js): the finest grid containing the point answers, and
 * within `blend` metres of its edge it fades (smoothstep) into the next coarser grid. Same
 * comparisons and float operations as the original, NaN included.
 */
export class LeveledHeightfield implements TerrainSampler {
  readonly levels: readonly Heightfield[];
  readonly blend: number;

  constructor(levels: readonly Heightfield[], blend: number) {
    if (levels.length === 0) throw new Error('heightfield: no levels');
    this.levels = levels;
    this.blend = blend;
  }

  heightAt(x: number, z: number): number {
    const lv = this.levels;
    const blend = this.blend;
    for (let i = 0; i < lv.length - 1; i++) {
      const l = lv[i] as Heightfield;
      const e = l.inset(x, z);
      if (e <= 0) continue;
      const h = l.heightAt(x, z);
      if (e >= blend) return h;
      const t = e / blend;
      const w = t * t * (3 - 2 * t);
      return (lv[i + 1] as Heightfield).heightAt(x, z) * (1 - w) + h * w;
    }
    return (lv[lv.length - 1] as Heightfield).heightAt(x, z);
  }
}

/** The sampler a bake's terrain describes: one Heightfield, or a LeveledHeightfield over them. */
export function terrainFromBake(t: BakeTerrain): TerrainSampler {
  const top = new Heightfield(t, t.heights);
  if (!t.levels?.length) return top;
  const levels = [top, ...t.levels.map((l) => new Heightfield(l, l.heights))];
  // terrain.js createTerrain: `meta.blend || 60`
  return new LeveledHeightfield(levels, t.blend || 60);
}

interface BoxLike {
  min: Vec3;
  max: Vec3;
}

/** mats.js `gInit` geometry: the bounds' xz extent grown to cover every box. */
export function gridGeometryFor(bounds: Bounds, boxes: ArrayLike<BoxLike>): GridGeometry {
  let x0 = bounds.min.x;
  let z0 = bounds.min.z;
  let x1 = bounds.max.x;
  let z1 = bounds.max.z;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i] as BoxLike;
    x0 = Math.min(x0, b.min.x);
    z0 = Math.min(z0, b.min.z);
    x1 = Math.max(x1, b.max.x);
    z1 = Math.max(z1, b.max.z);
  }
  return {
    x0,
    z0,
    w: Math.max(1, Math.ceil((x1 - x0) / GRID_CELL) + 1),
    h: Math.max(1, Math.ceil((z1 - z0) / GRID_CELL) + 1),
  };
}

// mats.js `x_`: three's Vector3 constructor turns missing components into 0.
function component(v: Vec3 | ArrayLike<number>, i: 0 | 1 | 2): number {
  if (typeof (v as Vec3).x === 'number') {
    const p = v as Vec3;
    return i === 0 ? p.x : i === 1 ? p.y : p.z;
  }
  const c = (v as ArrayLike<number>)[i];
  return c === undefined ? 0 : c;
}

/** Even-odd point-in-polygon test (mats.js `inPoly`). */
export function inPoly(poly: ArrayLike<number>, x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i] as number;
    const zi = poly[i + 1] as number;
    const xj = poly[j] as number;
    const zj = poly[j + 1] as number;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export class World {
  readonly boxes: Box[] = [];
  /** Clamp volume for players (audio.js:2630); its xz extent seeds the grid. Call resetGrid() after changing it. */
  bounds: Bounds;
  readonly groundY: number;
  readonly seaY: number;
  readonly quayX: number;
  readonly terrain: TerrainSampler | null;
  readonly terrainMinY: number;
  readonly terrainMaxY: number;
  readonly groundSurfaceAt: ((x: number, z: number) => string) | null;
  /** Nav grid, spawn points and arenas that came with a bake; null for a world built in code. */
  level: BakeLevel | null = null;

  // uniform spatial grid over xz (a box sits in every cell its AABB touches)
  private gc = false;
  private gx0 = 0;
  private gz0 = 0;
  private gw = 1;
  private gh = 1;
  private gcells: Box[][] = [];
  private gst = 0;
  // grid query results (mats.js `gcand`) and prism ray crossings (`gxs`), reused with explicit
  // counts so per-tick queries never shrink and regrow them
  private readonly gcand: Box[] = [];
  private readonly gxs: number[] = [];
  private readonly pr = { t: 0, nx: 0, ny: 0, nz: 0 };
  private readonly pp = { nx: 0, nz: 0, q: 0 };
  private readonly losDir: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly rayOut: RayHit = createRayHit();
  private readonly losOut: RayHit = createRayHit();
  private readonly moveOut: MoveResult = createMoveResult();

  constructor(config: WorldConfig = {}) {
    const b = config.bounds;
    this.bounds = b
      ? { min: { x: b.min.x, y: b.min.y, z: b.min.z }, max: { x: b.max.x, y: b.max.y, z: b.max.z } }
      : { min: { x: -40, y: 0, z: -30 }, max: { x: 40, y: 30, z: 30 } };
    this.groundY = config.groundY ?? 0;
    this.seaY = config.seaY ?? -1.6;
    this.quayX = config.quayX ?? 30;
    this.terrain = config.terrain ?? null;
    this.terrainMinY = config.terrainMinY ?? -40;
    this.terrainMaxY = config.terrainMaxY ?? 40;
    this.groundSurfaceAt = config.groundSurfaceAt ?? null;
  }

  addBox(min: Vec3 | ArrayLike<number>, max: Vec3 | ArrayLike<number>, opts: BoxOptions = {}): Box {
    const ax = component(min, 0);
    const ay = component(min, 1);
    const az = component(min, 2);
    const bx = component(max, 0);
    const by = component(max, 1);
    const bz = component(max, 2);
    const box: Box = {
      min: { x: Math.min(ax, bx), y: Math.min(ay, by), z: Math.min(az, bz) },
      max: { x: Math.max(ax, bx), y: Math.max(ay, by), z: Math.max(az, bz) },
      surface: opts.surface || 'concrete',
      tag: opts.tag || '',
      noNav: !!opts.noNav,
      hitOnly: !!opts.hitOnly,
      playerOnly: !!opts.playerOnly,
      poly: null,
      stamp: 0,
    };
    this.boxes.push(box);
    this.gIns(box);
    return box;
  }

  /** Vertical prism over an xz polygon (flat [x0, z0, x1, z1, …]); its AABB feeds the grid. */
  addPrism(poly: ArrayLike<number>, minY: number, maxY: number, opts: BoxOptions = {}): Box {
    let x0 = Infinity;
    let z0 = Infinity;
    let x1 = -Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < poly.length; i += 2) {
      x0 = Math.min(x0, poly[i] as number);
      x1 = Math.max(x1, poly[i] as number);
      z0 = Math.min(z0, poly[i + 1] as number);
      z1 = Math.max(z1, poly[i + 1] as number);
    }
    const box = this.addBox([x0, minY, z0], [x1, maxY, z1], opts);
    box.poly = poly;
    return box;
  }

  /** Appends an already-built box (as the bake decoder does), keeping its exact coordinates. */
  insertBox(box: Box): Box {
    this.boxes.push(box);
    this.gIns(box);
    return box;
  }

  removeBox(box: Box): void {
    const i = this.boxes.indexOf(box);
    if (i >= 0) {
      this.boxes.splice(i, 1);
      this.gDel(box);
    }
  }

  /** Drops the grid so the next query rebuilds it over the current bounds and boxes. */
  resetGrid(): void {
    this.gc = false;
  }

  /** The grid's geometry, building the grid first if needed. */
  gridGeometry(): GridGeometry {
    if (!this.gc) this.gInit();
    return { x0: this.gx0, z0: this.gz0, w: this.gw, h: this.gh };
  }

  /**
   * First hit along `dir` (a unit vector) within `maxDist`: terrain (or the ground plane / sea),
   * then boxes and prisms; playerOnly boxes are skipped. Returns `out` filled, or null.
   */
  raycast(origin: Vec3, dir: Vec3, maxDist = 500, out: RayHit = this.rayOut): RayHit | null {
    let w = maxDist;
    let hitBox: Box | null = null;
    let axis = -1;
    let sign = 0;
    let kind = 0; // 0 box, 1 terrain or ground, 2 sea
    let onTerrain = false;
    const L = origin.x;
    const U = origin.y;
    const k = origin.z;
    const C = dir.x;
    const A = dir.y;
    const F = dir.z;
    const ht = this.terrain;
    if (ht) {
      // Heightfield: march the part of the ray inside [terrainMinY-1, terrainMaxY+1] in 2 m
      // steps, then bisect the first above->below crossing 4 times.
      const lo = this.terrainMinY - 1;
      const hi = this.terrainMaxY + 1;
      let t0 = 0;
      let t1 = w;
      if (Math.abs(A) > 1e-9) {
        let ta = (lo - U) / A;
        let tb = (hi - U) / A;
        if (ta > tb) {
          t0 = ta;
          ta = tb;
          tb = t0;
        }
        t0 = Math.max(0, ta);
        t1 = Math.min(w, tb);
      } else if (U < lo || U > hi) t1 = -1;
      if (t1 > t0) {
        let pt = t0;
        let pf = U + A * pt - ht.heightAt(L + C * pt, k + F * pt);
        const st = Math.max(1, Math.ceil((t1 - t0) / 2));
        // `st !== Infinity`: the original never finishes the march of an infinite level ray
        for (let si = 1; si <= st && st !== Infinity; si++) {
          const ct = t0 + ((t1 - t0) * si) / st;
          const cf2 = U + A * ct - ht.heightAt(L + C * ct, k + F * ct);
          if (cf2 <= 0 && pf > 0) {
            let a0 = pt;
            let a1 = ct;
            for (let bi = 0; bi < 4; bi++) {
              const mt = 0.5 * (a0 + a1);
              if (U + A * mt - ht.heightAt(L + C * mt, k + F * mt) > 0) a0 = mt;
              else a1 = mt;
            }
            w = a1;
            kind = 1;
            onTerrain = true;
            break;
          }
          pt = ct;
          pf = cf2;
        }
      }
    } else if (A < -1e-6) {
      const J = (this.groundY - U) / A;
      if (J > 0 && J < w) {
        if (L + C * J <= this.quayX) {
          w = J;
          kind = 1;
        } else {
          const te = (this.seaY - U) / A;
          if (te > 0 && te < w) {
            w = te;
            kind = 2;
          }
        }
      }
    }
    const H = C === 0 ? Infinity : 1 / C;
    const N = A === 0 ? Infinity : 1 / A;
    const Z = F === 0 ? Infinity : 1 / F;
    let fromPrism = false;
    let cnx = 0;
    let cny = 0;
    let cnz = 0;
    const pr = this.pr;
    const cand = this.gcand;
    const n = this.gRay(L, k, C, F, w);
    for (let ci = 0; ci < n; ci++) {
      const G = cand[ci] as Box;
      if (G.playerOnly) continue;
      if (G.poly !== null) {
        if (this.polyRay(G, L, U, k, C, A, F, w)) {
          w = pr.t;
          hitBox = G;
          kind = 0;
          fromPrism = true;
          cnx = pr.nx;
          cny = pr.ny;
          cnz = pr.nz;
        }
        continue;
      }
      let te = 0;
      let oe = w;
      let ee = -1;
      let le = 0;
      let xe: number;
      let j: number;
      if (C !== 0) {
        xe = (G.min.x - L) * H;
        j = (G.max.x - L) * H;
        let O = -1;
        if (xe > j) {
          const q = xe;
          xe = j;
          j = q;
          O = 1;
        }
        if (xe > te) {
          te = xe;
          ee = 0;
          le = O;
        }
        if (j < oe) oe = j;
        if (te > oe) continue;
      } else if (L < G.min.x || L > G.max.x) continue;
      if (A !== 0) {
        xe = (G.min.y - U) * N;
        j = (G.max.y - U) * N;
        let O = -1;
        if (xe > j) {
          const q = xe;
          xe = j;
          j = q;
          O = 1;
        }
        if (xe > te) {
          te = xe;
          ee = 1;
          le = O;
        }
        if (j < oe) oe = j;
        if (te > oe) continue;
      } else if (U < G.min.y || U > G.max.y) continue;
      if (F !== 0) {
        xe = (G.min.z - k) * Z;
        j = (G.max.z - k) * Z;
        let O = -1;
        if (xe > j) {
          const q = xe;
          xe = j;
          j = q;
          O = 1;
        }
        if (xe > te) {
          te = xe;
          ee = 2;
          le = O;
        }
        if (j < oe) oe = j;
        if (te > oe) continue;
      } else if (k < G.min.z || k > G.max.z) continue;
      if (ee >= 0) {
        w = te;
        hitBox = G;
        axis = ee;
        sign = le;
        kind = 0;
        fromPrism = false;
      }
    }
    if (hitBox === null && kind === 0) return null;
    const px = L + C * w;
    const py = U + A * w;
    const pz = k + F * w;
    const point = out.point;
    const normal = out.normal;
    out.dist = w;
    point.x = px;
    point.z = pz;
    if (kind !== 0 && onTerrain && ht) {
      const e = 1.5;
      const gx = ht.heightAt(px + e, pz) - ht.heightAt(px - e, pz);
      const gz = ht.heightAt(px, pz + e) - ht.heightAt(px, pz - e);
      point.y = ht.heightAt(px, pz);
      // new Vector3(-gx, 2 * e, -gz).normalize()
      const nx = -gx;
      const ny = 2 * e;
      const nz = -gz;
      const s = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      normal.x = nx * s;
      normal.y = ny * s;
      normal.z = nz * s;
      out.surface = this.groundSurfaceAt ? this.groundSurfaceAt(px, pz) : 'grass';
      out.box = null;
      return out;
    }
    point.y = py;
    if (kind !== 0) {
      normal.x = 0;
      normal.y = 1;
      normal.z = 0;
      out.surface =
        kind === 2 ? 'water' : this.groundSurfaceAt ? this.groundSurfaceAt(px, pz) : 'concrete';
      out.box = null;
      return out;
    }
    if (fromPrism) {
      normal.x = cnx;
      normal.y = cny;
      normal.z = cnz;
    } else {
      normal.x = axis === 0 ? sign : 0;
      normal.y = axis === 1 ? sign : 0;
      normal.z = axis === 2 ? sign : 0;
    }
    const b = hitBox as Box;
    out.surface = b.surface;
    out.box = b;
    return out;
  }

  /** True when nothing blocks the segment a→b (stopping 5 cm short of b). */
  lineOfSight(a: Vec3, b: Vec3): boolean {
    const s = this.losDir;
    s.x = b.x - a.x;
    s.y = b.y - a.y;
    s.z = b.z - a.z;
    const T = Math.sqrt(s.x * s.x + s.y * s.y + s.z * s.z);
    if (T < 1e-4) return true;
    const inv = 1 / T;
    s.x *= inv;
    s.y *= inv;
    s.z *= inv;
    return this.raycast(a, s, T - 0.05, this.losOut) === null;
  }

  /** Highest floor at (x, z) at or below maxY: terrain (or ground / sea), then box and prism tops. */
  groundHeight(x: number, z: number, maxY = 50): number {
    let w = this.terrain ? this.terrain.heightAt(x, z) : x <= this.quayX ? this.groundY : this.seaY;
    const cell = this.gPt(x, z);
    // NaN coordinates have no cell (the original throws here)
    if (cell === undefined) return w;
    for (let i = 0; i < cell.length; i++) {
      const R = cell[i] as Box;
      if (
        !R.hitOnly &&
        x >= R.min.x &&
        x <= R.max.x &&
        z >= R.min.z &&
        z <= R.max.z &&
        R.max.y <= maxY &&
        R.max.y > w &&
        (R.poly === null || inPoly(R.poly, x, z))
      )
        w = R.max.y;
    }
    return w;
  }

  /**
   * Moves a capsule (feet at `pos`) by `vel * dt`: horizontal sub-steps of at most 0.6 radius
   * with up to three push-out passes each, then floor, step-up and ceiling. Mutates `pos` and
   * `vel` like the original and returns `out` filled.
   */
  moveCapsule(
    pos: Vec3,
    vel: Vec3,
    dt: number,
    radius = 0.32,
    height = 1.8,
    stepUp = true,
    out: MoveResult = this.moveOut,
  ): MoveResult {
    const w = radius;
    const S = height;
    out.onGround = false;
    out.hitWall = false;
    out.hitCeil = false;
    out.surface = 'concrete';
    const I = vel.x * dt;
    const L = vel.z * dt;
    // MAX_SUBSTEPS only bounds absurd moves (over 786 m in one call at the default radius), where
    // the original would loop for ever on an infinite one
    const U = Math.min(MAX_SUBSTEPS, Math.max(1, Math.ceil(hypot2(I, L) / (w * 0.6))));
    const k = pos.y;
    const lift = stepUp ? STEP_HEIGHT : 0.08;
    const cand = this.gcand;
    const pp = this.pp;
    let n = this.gRect(
      Math.min(pos.x, pos.x + I) - w - 0.2,
      Math.min(pos.z, pos.z + L) - w - 0.2,
      Math.max(pos.x, pos.x + I) + w + 0.2,
      Math.max(pos.z, pos.z + L) + w + 0.2,
    );
    for (let Q = 0; Q < U; Q++) {
      pos.x += I / U;
      pos.z += L / U;
      for (let pass = 0; pass < 3; pass++) {
        let pushed = false;
        for (let ci = 0; ci < n; ci++) {
          const te = cand[ci] as Box;
          if (te.hitOnly || te.max.y <= pos.y + lift || te.min.y >= pos.y + S) continue;
          if (te.poly !== null) {
            if (!this.polyPush(te, pos.x, pos.z, w)) continue;
            pos.x += pp.nx * pp.q;
            pos.z += pp.nz * pp.q;
            const ue = vel.x * pp.nx + vel.z * pp.nz;
            if (ue < 0) {
              vel.x -= pp.nx * ue;
              vel.z -= pp.nz * ue;
            }
            pushed = true;
            out.hitWall = true;
            continue;
          }
          const oe = Math.max(te.min.x, Math.min(te.max.x, pos.x));
          const ee = Math.max(te.min.z, Math.min(te.max.z, pos.z));
          let le = pos.x - oe;
          let xe = pos.z - ee;
          const j = le * le + xe * xe;
          if (!(j >= w * w)) {
            if (j > 1e-10) {
              const O = Math.sqrt(j);
              const q = w - O;
              le /= O;
              xe /= O;
              pos.x += le * q;
              pos.z += xe * q;
              const ue = vel.x * le + vel.z * xe;
              if (ue < 0) {
                vel.x -= le * ue;
                vel.z -= xe * ue;
              }
            } else {
              const O = pos.x - te.min.x;
              const q = te.max.x - pos.x;
              const ue = pos.z - te.min.z;
              const de = te.max.z - pos.z;
              const m = Math.min(O, q, ue, de);
              if (m === O) {
                pos.x = te.min.x - w;
                if (vel.x > 0) vel.x = 0;
              } else if (m === q) {
                pos.x = te.max.x + w;
                if (vel.x < 0) vel.x = 0;
              } else if (m === ue) {
                pos.z = te.min.z - w;
                if (vel.z > 0) vel.z = 0;
              } else {
                pos.z = te.max.z + w;
                if (vel.z < 0) vel.z = 0;
              }
            }
            pushed = true;
            out.hitWall = true;
          }
        }
        if (!pushed) break;
      }
    }
    const C = pos.y + vel.y * dt;
    const A = w * 0.7;
    let F = this.terrain
      ? this.terrain.heightAt(pos.x, pos.z)
      : pos.x <= this.quayX + A
        ? this.groundY
        : -50;
    let floorSurface: string | null = null;
    let N = Infinity;
    const Z = k + lift + 1e-4;
    n = this.gRect(pos.x - A, pos.z - A, pos.x + A, pos.z + A);
    for (let ci = 0; ci < n; ci++) {
      const W = cand[ci] as Box;
      if (
        W.hitOnly ||
        pos.x + A < W.min.x ||
        pos.x - A > W.max.x ||
        pos.z + A < W.min.z ||
        pos.z - A > W.max.z ||
        (W.poly !== null && !this.polyPush(W, pos.x, pos.z, A))
      )
        continue;
      if (W.max.y <= Z && W.max.y > F) {
        F = W.max.y;
        floorSurface = W.surface;
      }
      if (W.min.y >= k + S - 0.05 && W.min.y < N) N = W.min.y;
    }
    if (vel.y > 0 && C + S > N) {
      pos.y = N - S;
      vel.y = 0;
      out.hitCeil = true;
    } else if (C <= F) {
      pos.y = F;
      if (vel.y < 0) vel.y = 0;
      out.onGround = true;
    } else if (stepUp && vel.y <= 0 && C - F < STEP_HEIGHT) {
      pos.y = F;
      vel.y = 0;
      out.onGround = true;
    } else pos.y = C;
    if (out.onGround)
      out.surface =
        floorSurface || (this.groundSurfaceAt ? this.groundSurfaceAt(pos.x, pos.z) : 'concrete');
    return out;
  }

  /**
   * Uncrouch clearance (audio.js:2545–2562 `F()`): true when no box that blocks players overlaps
   * the standing volume. Pass the player radius (`zi.radius`, scaled by 0.9 here as there), the
   * crouch height and the stand height. Same answer as the original's linear scan over all boxes.
   */
  headroom(pos: Vec3, radius: number, crouchHeight: number, standHeight: number): boolean {
    const G = radius * 0.9;
    const te = pos.y + crouchHeight - 0.05;
    const oe = pos.y + standHeight;
    const x0 = pos.x - G;
    const x1 = pos.x + G;
    const z0 = pos.z - G;
    const z1 = pos.z + G;
    // The grid returns every box whose AABB touches the square; NaN extents have no cells, so
    // they fall back to the original's scan over all boxes.
    const gridOk = !(Number.isNaN(x0) || Number.isNaN(x1) || Number.isNaN(z0) || Number.isNaN(z1));
    const list = gridOk ? this.gcand : this.boxes;
    const n = gridOk ? this.gRect(x0, z0, x1, z1) : this.boxes.length;
    for (let i = 0; i < n; i++) {
      const le = list[i] as Box;
      if (
        !le.hitOnly &&
        !(
          pos.x + G < le.min.x ||
          pos.x - G > le.max.x ||
          pos.z + G < le.min.z ||
          pos.z - G > le.max.z
        ) &&
        le.min.y < oe &&
        le.max.y > te
      )
        return false;
    }
    return true;
  }

  // ---- grid ----

  private gInit(): void {
    const g = gridGeometryFor(this.bounds, this.boxes);
    this.gx0 = g.x0;
    this.gz0 = g.z0;
    this.gw = g.w;
    this.gh = g.h;
    const n = g.w * g.h;
    const cells: Box[][] = new Array(n);
    for (let i = 0; i < n; i++) cells[i] = [];
    this.gcells = cells;
    this.gc = true;
    for (let i = 0; i < this.boxes.length; i++) this.gIns(this.boxes[i] as Box);
  }

  private gci(v: number): number {
    return Math.max(0, Math.min(this.gw - 1, Math.floor((v - this.gx0) / GRID_CELL)));
  }

  private gri(v: number): number {
    return Math.max(0, Math.min(this.gh - 1, Math.floor((v - this.gz0) / GRID_CELL)));
  }

  private gIns(box: Box): void {
    if (!this.gc) return;
    for (let r = this.gri(box.min.z), r1 = this.gri(box.max.z); r <= r1; r++)
      for (let c = this.gci(box.min.x), c1 = this.gci(box.max.x); c <= c1; c++)
        (this.gcells[r * this.gw + c] as Box[]).push(box);
  }

  private gDel(box: Box): void {
    if (!this.gc) return;
    for (let r = this.gri(box.min.z), r1 = this.gri(box.max.z); r <= r1; r++)
      for (let c = this.gci(box.min.x), c1 = this.gci(box.max.x); c <= c1; c++) {
        const cell = this.gcells[r * this.gw + c] as Box[];
        const i = cell.indexOf(box);
        if (i >= 0) cell.splice(i, 1);
      }
  }

  private gPt(x: number, z: number): Box[] | undefined {
    if (!this.gc) this.gInit();
    return this.gcells[this.gri(z) * this.gw + this.gci(x)];
  }

  /** Boxes in the cells the xz rectangle touches, de-duplicated, into `gcand`; returns the count. */
  private gRect(x0: number, z0: number, x1: number, z1: number): number {
    if (!this.gc) this.gInit();
    const cand = this.gcand;
    const st = ++this.gst;
    let n = 0;
    for (let r = this.gri(z0), r1 = this.gri(z1); r <= r1; r++)
      for (let c = this.gci(x0), c1 = this.gci(x1); c <= c1; c++) {
        const cell = this.gcells[r * this.gw + c] as Box[];
        for (let i = 0; i < cell.length; i++) {
          const b = cell[i] as Box;
          if (b.stamp !== st) {
            b.stamp = st;
            cand[n++] = b;
          }
        }
      }
    return n;
  }

  /**
   * Boxes in the cells a ray crosses (Amanatides-Woo), into `gcand`; returns the count. Cell
   * indices are unclamped so rays starting outside the grid still work.
   */
  private gRay(x: number, z: number, dx: number, dz: number, dist: number): number {
    if (!this.gc) this.gInit();
    const cand = this.gcand;
    const st = ++this.gst;
    const gx0 = this.gx0;
    const gz0 = this.gz0;
    const gw = this.gw;
    const gh = this.gh;
    let n = 0;
    let R = Math.floor((x - gx0) / GRID_CELL);
    let zc = Math.floor((z - gz0) / GRID_CELL);
    const I = Math.floor((x + dx * dist - gx0) / GRID_CELL);
    const L = Math.floor((z + dz * dist - gz0) / GRID_CELL);
    const U = dx > 0 ? 1 : -1;
    const k = dz > 0 ? 1 : -1;
    const C = dx !== 0 ? GRID_CELL / Math.abs(dx) : Infinity;
    const A = dz !== 0 ? GRID_CELL / Math.abs(dz) : Infinity;
    let F = dx !== 0 ? (gx0 + (dx > 0 ? R + 1 : R) * GRID_CELL - x) / dx : Infinity;
    let H = dz !== 0 ? (gz0 + (dz > 0 ? zc + 1 : zc) * GRID_CELL - z) / dz : Infinity;
    let N = Math.abs(I - R) + Math.abs(L - zc);
    // a NaN or infinite ray never terminates in the original; walk only its first cell
    if (Number.isNaN(N) || N === Infinity) N = 0;
    for (; ; N--) {
      if (R >= 0 && R < gw && zc >= 0 && zc < gh) {
        const cell = this.gcells[zc * gw + R] as Box[];
        for (let i = 0; i < cell.length; i++) {
          const b = cell[i] as Box;
          if (b.stamp !== st) {
            b.stamp = st;
            cand[n++] = b;
          }
        }
      }
      if (N <= 0) break;
      if (F < H) {
        F += C;
        R += U;
      } else {
        H += A;
        zc += k;
      }
    }
    return n;
  }

  // ---- polygon prisms ----

  /** Circle (x, z, r) vs prism footprint: writes the outward push direction and depth into `pp`. */
  private polyPush(box: Box, x: number, z: number, r: number): boolean {
    if (x + r < box.min.x || x - r > box.max.x || z + r < box.min.z || z - r > box.max.z)
      return false;
    const S = box.poly as ArrayLike<number>;
    let best = Infinity;
    let bx = 0;
    let bz = 0;
    for (let i = 0, c = S.length - 2; i < S.length; c = i, i += 2) {
      const sx = S[c] as number;
      const sz = S[c + 1] as number;
      const A = (S[i] as number) - sx;
      const F = (S[i + 1] as number) - sz;
      const H = A * A + F * F;
      const N = H > 0 ? Math.max(0, Math.min(1, ((x - sx) * A + (z - sz) * F) / H)) : 0;
      const Z = sx + A * N;
      const Q = sz + F * N;
      const W = (x - Z) ** 2 + (z - Q) ** 2;
      if (W < best) {
        best = W;
        bx = Z;
        bz = Q;
      }
    }
    const L = Math.sqrt(best);
    const inside = inPoly(S, x, z);
    if (!inside && L >= r) return false;
    const pp = this.pp;
    if (L < 1e-6) {
      pp.nx = 1;
      pp.nz = 0;
    } else if (inside) {
      pp.nx = (bx - x) / L;
      pp.nz = (bz - z) / L;
    } else {
      pp.nx = (x - bx) / L;
      pp.nz = (z - bz) / L;
    }
    pp.q = inside ? r + L : r - L;
    return true;
  }

  /** Ray vs prism: earliest entry through a wall or the top/bottom face within (0, wmax]; fills `pr`. */
  private polyRay(
    box: Box,
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    wmax: number,
  ): boolean {
    let L = -Infinity;
    let U = Infinity;
    let k = 0;
    if (dy !== 0) {
      const q = (box.min.y - oy) / dy;
      const ue = (box.max.y - oy) / dy;
      if (q < ue) {
        L = q;
        U = ue;
        k = -1;
      } else {
        L = ue;
        U = q;
        k = 1;
      }
    } else if (oy < box.min.y || oy > box.max.y) return false;
    if (U < 0 || L > wmax) return false;
    const C = box.poly as ArrayLike<number>;
    const gxs = this.gxs;
    let gn = 0;
    for (let q = 0, ue = C.length - 2; q < C.length; ue = q, q += 2) {
      const cx = C[ue] as number;
      const cz = C[ue + 1] as number;
      const de = (C[q] as number) - cx;
      const dd = (C[q + 1] as number) - cz;
      const se = dx * dd - dz * de;
      if (se === 0) continue;
      const fe = cx - ox;
      const he = cz - oz;
      const ne = (fe * dd - he * de) / se;
      const ye = (fe * dz - he * dx) / se;
      if (ye >= 0 && ye < 1 && ne > 0 && ne <= wmax) {
        // insertion-sort (t, edge) pairs by t
        let Te = gn - 2;
        for (; Te >= 0 && (gxs[Te] as number) > ne; Te -= 2) {
          gxs[Te + 2] = gxs[Te] as number;
          gxs[Te + 3] = gxs[Te + 1] as number;
        }
        gxs[Te + 2] = ne;
        gxs[Te + 3] = ue;
        gn += 2;
      }
    }
    let inside = inPoly(C, ox, oz);
    let F = 0;
    let H = -1;
    for (let q = 0; q < gn; q += 2) {
      if (!inside) {
        inside = true;
        F = gxs[q] as number;
        H = gxs[q + 1] as number;
      } else {
        if (this.polyEntry(F, H, gxs[q] as number, L, U, k, wmax, C, dx, dz)) return true;
        inside = false;
      }
    }
    return inside ? this.polyEntry(F, H, wmax, L, U, k, wmax, C, dx, dz) : false;
  }

  // the closure `N` inside mats.js polyRay: an inside span [t, until] entered through edge `edge`
  private polyEntry(
    t: number,
    edge: number,
    until: number,
    L: number,
    U: number,
    k: number,
    wmax: number,
    C: ArrayLike<number>,
    dx: number,
    dz: number,
  ): boolean {
    let $ = t;
    let se = edge;
    if (L > $) {
      $ = L;
      se = -2;
    }
    if ($ > Math.min(until, U) || $ > wmax || se === -1) return false;
    const pr = this.pr;
    pr.t = $;
    if (se === -2) {
      pr.nx = 0;
      pr.ny = k;
      pr.nz = 0;
    } else {
      const nx = se === C.length - 2 ? 0 : se + 2;
      const fe = (C[nx] as number) - (C[se] as number);
      const he = (C[nx + 1] as number) - (C[se + 1] as number);
      const ne = hypot2(fe, he) || 1;
      pr.nx = he / ne;
      pr.nz = -fe / ne;
      if (pr.nx * dx + pr.nz * dz > 0) {
        pr.nx = -pr.nx;
        pr.nz = -pr.nz;
      }
      pr.ny = 0;
    }
    return true;
  }
}

export function createWorld(config?: WorldConfig): World {
  return new World(config);
}

/** Builds the world a decoded bake describes; the grid must come out as the bake recorded it. */
export function worldFromBake(bake: BakeData): World {
  const t = bake.terrain;
  const surface = bake.groundSurface;
  const world = new World({
    bounds: bake.bounds,
    groundY: bake.groundY,
    seaY: bake.seaY,
    quayX: bake.quayX,
    terrain: t ? terrainFromBake(t) : null,
    terrainMinY: bake.terrainMinY,
    terrainMaxY: bake.terrainMaxY,
    groundSurfaceAt: surface === null ? null : () => surface,
  });
  for (let i = 0; i < bake.boxes.length; i++) {
    const b = bake.boxes[i] as BakeData['boxes'][number];
    world.insertBox({
      min: { x: b.min.x, y: b.min.y, z: b.min.z },
      max: { x: b.max.x, y: b.max.y, z: b.max.z },
      surface: b.surface,
      tag: b.tag,
      noNav: b.noNav,
      hitOnly: b.hitOnly,
      playerOnly: b.playerOnly,
      poly: b.poly ?? null,
      stamp: 0,
    });
  }
  const g = world.gridGeometry();
  const e = bake.grid;
  if (g.x0 !== e.x0 || g.z0 !== e.z0 || g.w !== e.w || g.h !== e.h)
    throw new Error(
      `bake: grid geometry ${JSON.stringify(g)} differs from the recorded ${JSON.stringify(e)}`,
    );
  world.level = bake.level;
  return world;
}

/** Loads a collision bake (already gunzipped: DecompressionStream in browsers, zlib on the server). */
export function loadBake(bytes: Uint8Array): World {
  return worldFromBake(decodeBake(bytes));
}
