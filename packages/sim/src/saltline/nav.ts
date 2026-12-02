/**
 * Bot navigation on the baked campus nav grid: the A* and helpers of modes/nav.js (the hifi campus
 * nav that Saltline's bots walk), running on `BakeNav` bits.
 *
 * - The same answers as the original on the same grid: 8-neighbour A* without corner cutting, the
 *   same binary heap (so the same tie-breaks), float32 path costs, the same snap rings and the same
 *   string-pulling. `findPath` returns the original's waypoints bit for bit.
 * - Optionally limited to a circle, the match's arena: a cell is then open only when it is walkable
 *   and its centre lies inside the circle, so searches, snapping, random points and line checks all
 *   stay inside it. With no circle every answer equals the original's.
 * - Randomness comes from the caller's `Rng`, drawn in the original's order.
 * - Queries don't allocate. The search arrays are sized to the grid once; the heap, the cell list
 *   and `NavPath` buffers grow when a query needs more room, then get reused.
 * - The grid's four-connected components are labelled once, when a `Nav` is made (the whole
 *   constructor takes 4–8 ms on the campus grid). The search's eight-neighbour moves never cut
 *   corners, so it reaches exactly the start's component: a query whose ends lie in different
 *   components fails at once, with the original's answer, instead of searching all of the
 *   start's component first.
 *
 * Differences from the original:
 * - points are plain x/z numbers (no three.js `Vector3`, no y);
 * - NaN coordinates snap to no cell (the original returned a NaN cell index);
 * - with a circle, a goal outside it never becomes a waypoint: its cell's centre is used instead.
 */
import type { BakeNav } from './bake.ts';
import type { Rng } from './rng.ts';
import { hypot2 } from './vec.ts';

/** A circle on the ground plane that limits a query; a `BakeArena` fits. */
export interface NavCircle {
  x: number;
  z: number;
  radius: number;
}

export interface NavPoint {
  x: number;
  z: number;
}

/** Waypoints written by `Nav.findPath`: `length` points, x and z interleaved in `xz`. */
export interface NavPath {
  xz: Float64Array;
  length: number;
}

export function createNavPath(capacity = 32): NavPath {
  return { xz: new Float64Array(Math.max(1, capacity) * 2), length: 0 };
}

export function createNavPoint(): NavPoint {
  return { x: 0, z: 0 };
}

/** Math.SQRT2 - 2, the octile heuristic's diagonal saving: the same double nav.js computes. */
const OCTILE = Math.SQRT2 - 2;
/** nav.js snap: rings searched around a closed cell for an open one. */
const SNAP_RINGS = 12;
/** nav.js randomPoint: tries before falling back to the nearest open cell. */
const RANDOM_TRIES = 24;
/** nav.js randomPoint's angle scale (just over 2π). */
const TURN = 6.2832;

export class Nav {
  readonly grid: BakeNav;
  /** Cell size in metres (2 on the campus). */
  readonly cell: number;
  readonly w: number;
  readonly h: number;
  readonly minX: number;
  readonly minZ: number;
  /** Cells the last `findPath` search expanded (a cost measure for tests and metrics). */
  expanded = 0;
  /** How many four-connected components the grid's walkable cells form. */
  readonly components: number;
  private readonly blocked: Uint8Array;
  /** Each cell's component, numbered from 1; 0 for a blocked cell. */
  private readonly comp: Int32Array;
  private readonly g: Float32Array;
  private readonly from: Int32Array;
  private readonly seen: Uint32Array;
  private readonly done: Uint32Array;
  private stamp = 0;
  private heapNode = new Int32Array(1024);
  private heapF = new Float64Array(1024);
  private heapLen = 0;
  private cells = new Int32Array(256);
  // The circle limiting the current query (see `limit`).
  private lim = false;
  private lx = 0;
  private lz = 0;
  private lr2 = 0;

  constructor(grid: BakeNav) {
    this.grid = grid;
    this.cell = grid.cell;
    this.w = grid.w;
    this.h = grid.h;
    this.minX = grid.minX;
    this.minZ = grid.minZ;
    this.blocked = grid.blocked;
    const n = grid.w * grid.h;
    this.g = new Float32Array(n);
    this.from = new Int32Array(n);
    this.seen = new Uint32Array(n);
    this.done = new Uint32Array(n);
    this.comp = new Int32Array(n);
    this.components = this.label();
  }

  /** X of cell `i`'s centre. */
  cellX(i: number): number {
    return this.minX + ((i % this.w) + 0.5) * this.cell;
  }

  /** Z of cell `i`'s centre. */
  cellZ(i: number): number {
    return this.minZ + (Math.floor(i / this.w) + 0.5) * this.cell;
  }

  /** nav.js isWalkable: (x, z) lies on an open cell of the grid. Ignores any circle. */
  isWalkable(x: number, z: number): boolean {
    const cx = Math.floor((x - this.minX) / this.cell);
    const cz = Math.floor((z - this.minZ) / this.cell);
    if (!(cx >= 0 && cz >= 0 && cx < this.w && cz < this.h)) return false;
    return !this.blocked[cz * this.w + cx];
  }

  /** Walkable, and with a circle, the cell's centre lies inside it. */
  isOpen(x: number, z: number, arena: NavCircle | null = null): boolean {
    this.limit(arena);
    return this.open(x, z);
  }

  /**
   * The four-connected component of the cell under (x, z), numbered from 1; 0 when the cell is
   * blocked or off the grid. Ignores any circle. Two open cells are joined by a path (with no
   * circle) exactly when their components match.
   */
  component(x: number, z: number): number {
    const cx = Math.floor((x - this.minX) / this.cell);
    const cz = Math.floor((z - this.minZ) / this.cell);
    if (!(cx >= 0 && cz >= 0 && cx < this.w && cz < this.h)) return 0;
    return this.comp[cz * this.w + cx] as number;
  }

  /** nav.js snap: the open cell nearest (x, z) within 12 rings, or -1. */
  snap(x: number, z: number, arena: NavCircle | null = null): number {
    this.limit(arena);
    return this.snapCell(x, z);
  }

  /** nav.js clearLine: every half-cell sample from a to b is open. False when a equals b. */
  clearLine(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    arena: NavCircle | null = null,
  ): boolean {
    this.limit(arena);
    return this.line(ax, az, bx, bz);
  }

  /**
   * nav.js findPath: writes the waypoints from (ax, az) to (bx, bz) into `out`, the start
   * excluded, and returns true; returns false (and `out.length` 0) when either end has no open
   * cell within 12 rings or no path joins them.
   */
  findPath(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    out: NavPath,
    arena: NavCircle | null = null,
  ): boolean {
    this.limit(arena);
    out.length = 0;
    this.expanded = 0;
    const s = this.snapCell(ax, az);
    const e = this.snapCell(bx, bz);
    if (s < 0 || e < 0) return false;
    if (s === e) {
      if (!this.lim || this.open(bx, bz)) pushPoint(out, bx, bz);
      else pushPoint(out, this.cellX(e), this.cellZ(e));
      return true;
    }
    // No path joins different components (a circle only closes cells), so skip the search.
    if (this.comp[s] !== this.comp[e]) return false;
    const n = this.astar(s, e);
    if (!n) return false;
    // String-pull: jump to the farthest cell still in line of sight.
    const cells = this.cells;
    let i = 0;
    while (i < n - 1) {
      let j = i + 1;
      const ci = cells[i] as number;
      const xi = this.cellX(ci);
      const zi = this.cellZ(ci);
      for (let k = n - 1; k > i + 1; k--) {
        const ck = cells[k] as number;
        if (this.line(xi, zi, this.cellX(ck), this.cellZ(ck))) {
          j = k;
          break;
        }
      }
      const cj = cells[j] as number;
      pushPoint(out, this.cellX(cj), this.cellZ(cj));
      i = j;
    }
    if (this.open(bx, bz) && out.length) {
      out.xz[out.length * 2 - 2] = bx;
      out.xz[out.length * 2 - 1] = bz;
    }
    return true;
  }

  /**
   * nav.js randomPoint: a uniformly random open point within `r` of (mx, mz), drawing from `rng`
   * (angle, then distance, per try); after 24 misses the nearest open cell's centre, else (mx, mz).
   */
  randomPoint(
    mx: number,
    mz: number,
    r: number,
    rng: Rng,
    out: NavPoint,
    arena: NavCircle | null = null,
  ): NavPoint {
    this.limit(arena);
    for (let i = 0; i < RANDOM_TRIES; i++) {
      const a = rng.float() * TURN;
      const d = Math.sqrt(rng.float()) * r;
      const x = mx + Math.cos(a) * d;
      const z = mz + Math.sin(a) * d;
      if (this.open(x, z)) {
        out.x = x;
        out.z = z;
        return out;
      }
    }
    const s = this.snapCell(mx, mz);
    if (s >= 0) {
      out.x = this.cellX(s);
      out.z = this.cellZ(s);
    } else {
      out.x = mx;
      out.z = mz;
    }
    return out;
  }

  /** nav.js lattice: open points on a `step`-metre lattice over the zone, as x, z pairs. */
  lattice(step: number, out: number[] = [], arena: NavCircle | null = null): number[] {
    this.limit(arena);
    const zone = this.grid.zone;
    out.length = 0;
    for (let z = this.minZ + step / 2; z < zone.maxZ; z += step) {
      for (let x = this.minX + step / 2; x < zone.maxX; x += step) {
        if (this.open(x, z)) out.push(x, z);
      }
    }
    return out;
  }

  private limit(arena: NavCircle | null): void {
    if (arena) {
      this.lim = true;
      this.lx = arena.x;
      this.lz = arena.z;
      this.lr2 = arena.radius * arena.radius;
    } else {
      this.lim = false;
    }
  }

  /** Cell (cx, cz), which must be on the grid, is walkable and inside the query's circle. */
  private openCell(cx: number, cz: number): boolean {
    if (this.blocked[cz * this.w + cx]) return false;
    if (!this.lim) return true;
    const dx = this.minX + (cx + 0.5) * this.cell - this.lx;
    const dz = this.minZ + (cz + 0.5) * this.cell - this.lz;
    return dx * dx + dz * dz <= this.lr2;
  }

  private open(x: number, z: number): boolean {
    const cx = Math.floor((x - this.minX) / this.cell);
    const cz = Math.floor((z - this.minZ) / this.cell);
    if (!(cx >= 0 && cz >= 0 && cx < this.w && cz < this.h)) return false;
    return this.openCell(cx, cz);
  }

  private snapCell(x: number, z: number): number {
    if (Number.isNaN(x) || Number.isNaN(z)) return -1;
    const w = this.w;
    const h = this.h;
    const cx = Math.max(0, Math.min(w - 1, Math.floor((x - this.minX) / this.cell)));
    const cz = Math.max(0, Math.min(h - 1, Math.floor((z - this.minZ) / this.cell)));
    if (this.openCell(cx, cz)) return cz * w + cx;
    for (let s = 1; s <= SNAP_RINGS; s++) {
      let best = -1;
      let bd = 1e9;
      for (let dz = -s; dz <= s; dz++) {
        for (let dx = -s; dx <= s; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== s) continue;
          const X = cx + dx;
          const Z = cz + dz;
          if (X < 0 || Z < 0 || X >= w || Z >= h || !this.openCell(X, Z)) continue;
          if (dx * dx + dz * dz < bd) {
            bd = dx * dx + dz * dz;
            best = Z * w + X;
          }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  private line(ax: number, az: number, bx: number, bz: number): boolean {
    const n = Math.ceil(hypot2(bx - ax, bz - az) / (this.cell * 0.5));
    for (let s = 0; s <= n; s++) {
      if (!this.open(ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n)) return false;
    }
    return true;
  }

  /**
   * Numbers the four-connected components of walkable cells into `comp` and returns how many there
   * are. Uses `from` as the fill's stack: every cell goes on it at most once.
   */
  private label(): number {
    const w = this.w;
    const blocked = this.blocked;
    const comp = this.comp;
    const stack = this.from;
    const n = comp.length;
    let count = 0;
    for (let i = 0; i < n; i++) {
      if (blocked[i] || comp[i]) continue;
      const id = ++count;
      comp[i] = id;
      stack[0] = i;
      let top = 1;
      while (top) {
        const c = stack[--top] as number;
        const x = c % w;
        if (x > 0 && !blocked[c - 1] && !comp[c - 1]) {
          comp[c - 1] = id;
          stack[top++] = c - 1;
        }
        if (x < w - 1 && !blocked[c + 1] && !comp[c + 1]) {
          comp[c + 1] = id;
          stack[top++] = c + 1;
        }
        if (c >= w && !blocked[c - w] && !comp[c - w]) {
          comp[c - w] = id;
          stack[top++] = c - w;
        }
        if (c + w < n && !blocked[c + w] && !comp[c + w]) {
          comp[c + w] = id;
          stack[top++] = c + w;
        }
      }
    }
    return count;
  }

  /** A* from cell s to cell e; leaves the path's cells in `cells` and returns their count (0: none). */
  private astar(s: number, e: number): number {
    if (this.stamp === 0xffffffff) {
      this.seen.fill(0);
      this.done.fill(0);
      this.stamp = 0;
    }
    const stamp = ++this.stamp;
    const w = this.w;
    const h = this.h;
    const g = this.g;
    const from = this.from;
    const seen = this.seen;
    const done = this.done;
    const ex = e % w;
    const ez = (e / w) | 0;
    this.heapLen = 0;
    g[s] = 0;
    seen[s] = stamp;
    from[s] = -1;
    this.push(s, heuristic(s, w, ex, ez));
    while (this.heapLen) {
      const n = this.pop();
      if (done[n] === stamp) continue;
      done[n] = stamp;
      if (n === e) return this.trace(e);
      this.expanded++;
      const nx = n % w;
      const nz = (n / w) | 0;
      const gn = g[n] as number;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const X = nx + dx;
          const Z = nz + dz;
          if (X < 0 || Z < 0 || X >= w || Z >= h) continue;
          const diag = dx !== 0 && dz !== 0;
          if (!this.openCell(X, Z) || (diag && (!this.openCell(X, nz) || !this.openCell(nx, Z)))) {
            continue;
          }
          const m = Z * w + X;
          const ng = gn + (diag ? Math.SQRT2 : 1);
          if (seen[m] !== stamp || ng < (g[m] as number)) {
            seen[m] = stamp;
            g[m] = ng;
            from[m] = n;
            this.push(m, ng + heuristic(m, w, ex, ez));
          }
        }
      }
    }
    return 0;
  }

  /** Writes the cells from the start to `e` into `cells` (growing it if needed); returns the count. */
  private trace(e: number): number {
    const from = this.from;
    let len = 0;
    for (let k = e; k >= 0; k = from[k] as number) len++;
    if (len > this.cells.length) {
      let cap = this.cells.length;
      while (cap < len) cap *= 2;
      this.cells = new Int32Array(cap);
    }
    const cells = this.cells;
    let i = len;
    for (let k = e; k >= 0; k = from[k] as number) cells[--i] = k;
    return len;
  }

  // nav.js's binary heap (same sift rules, so equal f values pop in the same order).
  private push(n: number, f: number): void {
    let i = this.heapLen;
    if (i === this.heapNode.length) this.growHeap();
    this.heapLen = i + 1;
    const hn = this.heapNode;
    const hf = this.heapF;
    while (i) {
      const p = (i - 1) >> 1;
      if ((hf[p] as number) <= f) break;
      hn[i] = hn[p] as number;
      hf[i] = hf[p] as number;
      i = p;
    }
    hn[i] = n;
    hf[i] = f;
  }

  private pop(): number {
    const hn = this.heapNode;
    const hf = this.heapF;
    const top = hn[0] as number;
    const len = --this.heapLen;
    const n = hn[len] as number;
    const f = hf[len] as number;
    if (len) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= len) break;
        if (c + 1 < len && (hf[c + 1] as number) < (hf[c] as number)) c++;
        if ((hf[c] as number) >= f) break;
        hn[i] = hn[c] as number;
        hf[i] = hf[c] as number;
        i = c;
      }
      hn[i] = n;
      hf[i] = f;
    }
    return top;
  }

  private growHeap(): void {
    const nodes = new Int32Array(this.heapNode.length * 2);
    nodes.set(this.heapNode);
    this.heapNode = nodes;
    const fs = new Float64Array(this.heapF.length * 2);
    fs.set(this.heapF);
    this.heapF = fs;
  }
}

/** nav.js hh: the octile distance from cell n to (ex, ez), in cells. */
function heuristic(n: number, w: number, ex: number, ez: number): number {
  const dx = Math.abs((n % w) - ex);
  const dz = Math.abs(((n / w) | 0) - ez);
  return dx + dz + OCTILE * Math.min(dx, dz);
}

function pushPoint(path: NavPath, x: number, z: number): void {
  const k = path.length * 2;
  if (k + 2 > path.xz.length) {
    const grown = new Float64Array(Math.max(8, path.xz.length * 2));
    grown.set(path.xz);
    path.xz = grown;
  }
  path.xz[k] = x;
  path.xz[k + 1] = z;
  path.length++;
}
