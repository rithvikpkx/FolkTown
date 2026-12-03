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
 * - The grid's four-connected components are labelled once, when a `Nav` is made (70–85 ms on the
 *   campus grid). The search's eight-neighbour moves never cut corners, so it reaches exactly the
 *   start's component: a query whose ends lie in different components fails at once, with the
 *   original's answer, instead of searching all of the start's component first.
 * - Given the collision world (`navFor(world)`, or `new Nav(grid, world)`), construction first
 *   bridges islands. The bake blocks every cell under a building footprint or a tree, which cuts
 *   some places people walk into (the WALC atrium, the HSSE Library rotunda in Stewart) off from
 *   the rest of the campus. A run of one or two blocked cells between an island and the main
 *   component (the largest) opens when a standing capsule, moved by the world's `moveCapsule` at
 *   walking speed, walks from the island through the run's cell centres into the main component
 *   and back again. `moveCapsule` meets every box between step height and standing height, so a
 *   walk that passes has standing headroom, and low walls and one-way drops fail it. Rounds
 *   repeat while cells open, so an island behind a joined island joins too; walled-in pockets
 *   stay apart. `spawnable` then tells whether a point can reach the rest of the map. The
 *   bridged cells live in a copy: the bake's grid is unchanged. Bridging the campus takes about
 *   0.5 s, once per process and capsule: `navFor` shares one `Nav` per grid and capsule.
 *
 * Differences from the original:
 * - points are plain x/z numbers (no three.js `Vector3`, no y);
 * - NaN coordinates snap to no cell (the original returned a NaN cell index);
 * - with a circle, a goal outside it never becomes a waypoint: its cell's centre is used instead;
 * - with a world, bridged cells are open.
 */
import type { BakeNav } from './bake.ts';
import { DEFAULT_MOVE_TUNING, type MoveTuning } from './player.ts';
import type { Rng } from './rng.ts';
import { TICK_DT, type Vec3 } from './types.ts';
import { hypot2 } from './vec.ts';
import { createMoveResult, type MoveResult } from './world.ts';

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

/**
 * The collision world that bridging walks a capsule through. `World` fits it, and match.ts's
 * `MatchWorld` extends it.
 */
export interface NavWorld {
  readonly level: { readonly nav: BakeNav | null } | null;
  groundHeight(x: number, z: number, maxY?: number): number;
  /**
   * Moves a capsule with feet at `pos` by `vel · dt`, pushing it out of solids (world.ts). Bridging
   * walks it; the match's spawn choice runs it with no velocity to test that a standing player
   * fits.
   */
  moveCapsule(
    pos: Vec3,
    vel: Vec3,
    dt: number,
    radius: number,
    height: number,
    stepUp: boolean,
    out: MoveResult,
  ): MoveResult;
}

/** Math.SQRT2 - 2, the octile heuristic's diagonal saving: the same double nav.js computes. */
const OCTILE = Math.SQRT2 - 2;
/** nav.js snap: rings searched around a closed cell for an open one. */
const SNAP_RINGS = 12;
/** nav.js randomPoint: tries before falling back to the nearest open cell. */
const RANDOM_TRIES = 24;
/** nav.js randomPoint's angle scale (just over 2π). */
const TURN = 6.2832;
/** Bridging: a capsule this close to a waypoint (m) has reached it, as in W's island survey. */
const REACH = 0.35;
/** Bridging: ticks a walk gets per leg on top of twice the leg's walking time. */
const SPARE_TICKS = 30;
/** Bridging, `touches`: a neighbour lies on an island. */
const ISLAND = 1;
/** Bridging, `touches`: a neighbour is a fresh cell of the main component. */
const FRESH = 2;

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
  /** How many four-connected components the walkable cells form, after any bridging. */
  readonly components: number;
  /** The largest component (the lowest id of equal ones); 0 when no cell is open. */
  readonly mainComponent: number;
  /** Blocked cells of the bake's grid that bridging opened; 0 without a world. */
  readonly bridges: number;
  /** Cells of islands that bridging joined to the main component, the bridges not counted. */
  readonly joined: number;
  /** The walkable bits: the bake's own array, or with a world a bridged copy of it. */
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

  /**
   * Labels the grid's components. With `world`, first bridges islands into the main component
   * (see the header), walking `move`'s standing capsule; `grid` itself is never changed.
   */
  constructor(
    grid: BakeNav,
    world: NavWorld | null = null,
    move: Readonly<MoveTuning> = DEFAULT_MOVE_TUNING,
  ) {
    this.grid = grid;
    this.cell = grid.cell;
    this.w = grid.w;
    this.h = grid.h;
    this.minX = grid.minX;
    this.minZ = grid.minZ;
    this.blocked = world === null ? grid.blocked : grid.blocked.slice();
    const n = grid.w * grid.h;
    this.g = new Float32Array(n);
    this.from = new Int32Array(n);
    this.seen = new Uint32Array(n);
    this.done = new Uint32Array(n);
    const comp = new Int32Array(n);
    this.comp = comp;
    let count = this.label();
    let sizes = componentSizes(comp, count);
    let main = largest(sizes);
    const before = sizes[main] as number;
    let bridges = 0;
    if (world !== null && count > 1) {
      const walker = new GapWalker(world, move);
      // 1 on the main component's cells whose gaps the next round tests: all of them at first,
      // then only the cells that joined it in the last round.
      const fresh = new Uint8Array(n);
      for (let i = 0; i < n; i++) fresh[i] = comp[i] === main ? 1 : 0;
      for (;;) {
        const opened = this.openGaps(walker, main, fresh);
        if (opened === 0) break;
        bridges += opened;
        for (let i = 0; i < n; i++) fresh[i] = comp[i] === main ? 0 : 1;
        count = this.label();
        sizes = componentSizes(comp, count);
        main = largest(sizes);
        for (let i = 0; i < n; i++) if (comp[i] !== main) fresh[i] = 0;
      }
    }
    this.components = count;
    this.mainComponent = main;
    this.bridges = bridges;
    this.joined = (sizes[main] as number) - before - bridges;
  }

  /** X of cell `i`'s centre. */
  cellX(i: number): number {
    return this.minX + ((i % this.w) + 0.5) * this.cell;
  }

  /** Z of cell `i`'s centre. */
  cellZ(i: number): number {
    return this.minZ + (Math.floor(i / this.w) + 0.5) * this.cell;
  }

  /**
   * nav.js isWalkable: (x, z) lies on an open cell of the grid, bridges included. Ignores any
   * circle.
   */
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

  /**
   * (x, z) lies on an open cell of the main component, bridges included: someone standing there
   * can walk to and from the rest of the map. Ignores any circle.
   */
  spawnable(x: number, z: number): boolean {
    const c = this.component(x, z);
    return c !== 0 && c === this.mainComponent;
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
   * Numbers the four-connected components of walkable cells into `comp` afresh and returns how
   * many there are. Uses `from` as the fill's stack: every cell goes on it at most once.
   */
  private label(): number {
    const w = this.w;
    const blocked = this.blocked;
    const comp = this.comp;
    const stack = this.from;
    const n = comp.length;
    comp.fill(0);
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

  /**
   * One bridging round. Scans the blocked cells next to an island in index order. Such a cell
   * opens alone when it also touches a `fresh` cell of the main component and `crosses` passes;
   * otherwise it opens with the first blocked neighbour (left, right, down, up) for which the pair
   * touches a fresh cell and `crosses` passes. Cells opened in the round keep component 0 until
   * the caller relabels, so they count as neither island nor main yet. Returns how many cells
   * opened.
   */
  private openGaps(walker: GapWalker, main: number, fresh: Uint8Array): number {
    const n = this.comp.length;
    const blocked = this.blocked;
    let opened = 0;
    for (let g = 0; g < n; g++) {
      if (!blocked[g]) continue;
      let k = this.gather(walker, g, -1);
      const bits = this.touches(walker, k, main, fresh);
      if ((bits & ISLAND) === 0) continue;
      if ((bits & FRESH) !== 0 && this.crosses(walker, g, -1, k, main)) {
        blocked[g] = 0;
        opened++;
        continue;
      }
      for (let d = 0; d < 4; d++) {
        const h = this.step(g, d);
        if (h < 0 || !blocked[h]) continue;
        k = this.gather(walker, g, h);
        if ((this.touches(walker, k, main, fresh) & FRESH) === 0) continue;
        if (this.crosses(walker, g, h, k, main)) {
          blocked[g] = 0;
          blocked[h] = 0;
          opened += 2;
          break;
        }
      }
    }
    return opened;
  }

  /** Cell `i`'s neighbour to the left, right, below or above (`d` 0 to 3); -1 off the grid. */
  private step(i: number, d: number): number {
    const w = this.w;
    if (d === 0) return i % w > 0 ? i - 1 : -1;
    if (d === 1) return i % w < w - 1 ? i + 1 : -1;
    if (d === 2) return i >= w ? i - w : -1;
    return i + w < this.comp.length ? i + w : -1;
  }

  /**
   * Lists the neighbours of gap cell `g` (`side` 0) and, unless it is -1, of `h` (`side` 1) in the
   * walker's `nb`, leaving out the run's own cells, and returns how many.
   */
  private gather(walker: GapWalker, g: number, h: number): number {
    const nb = walker.nb;
    const side = walker.side;
    let k = 0;
    for (let d = 0; d < 4; d++) {
      const j = this.step(g, d);
      if (j < 0 || j === h) continue;
      nb[k] = j;
      side[k++] = 0;
    }
    for (let d = 0; h >= 0 && d < 4; d++) {
      const j = this.step(h, d);
      if (j < 0 || j === g) continue;
      nb[k] = j;
      side[k++] = 1;
    }
    return k;
  }

  /**
   * `ISLAND` when one of the walker's `nb[0..k)` lies on an island, plus `FRESH` when one is a
   * fresh cell of the main component.
   */
  private touches(walker: GapWalker, k: number, main: number, fresh: Uint8Array): number {
    const comp = this.comp;
    let bits = 0;
    for (let i = 0; i < k; i++) {
      const j = walker.nb[i] as number;
      const c = comp[j] as number;
      if (c === main) bits |= fresh[j] === 1 ? FRESH : 0;
      else if (c !== 0) bits |= ISLAND;
    }
    return bits;
  }

  /**
   * Every island next to the run of gap cells `g` and, unless it is -1, `h` (the walker's
   * `nb[0..k)`, from `gather`) has a cell from which the capsule walks the whole run into a
   * main-component cell next to the run's other end, and back.
   */
  private crosses(walker: GapWalker, g: number, h: number, k: number, main: number): boolean {
    const comp = this.comp;
    const nb = walker.nb;
    const side = walker.side;
    for (let i = 0; i < k; i++) {
      const c = comp[nb[i] as number] as number;
      if (c === 0 || c === main) continue;
      let decided = false; // an earlier neighbour in the same island settled it
      for (let t = 0; t < i; t++) if (comp[nb[t] as number] === c) decided = true;
      if (decided) continue;
      let pass = false;
      for (let a = i; a < k && !pass; a++) {
        if (comp[nb[a] as number] !== c) continue;
        // Walk from the island's end of the run to the other end: the main cell lies beside that.
        const fromG = side[a] === 0;
        let first = g;
        let second = -1;
        let end = 0;
        if (h >= 0) {
          first = fromG ? g : h;
          second = fromG ? h : g;
          end = fromG ? 1 : 0;
        }
        for (let b = 0; b < k && !pass; b++) {
          if (comp[nb[b] as number] !== main || side[b] !== end) continue;
          pass = this.walksBoth(walker, nb[a] as number, first, second, nb[b] as number);
        }
      }
      if (!pass) return false;
    }
    return true;
  }

  /**
   * The capsule walks from cell `a` through the centres of `first` and, unless it is -1,
   * `second` to cell `b`, and back.
   */
  private walksBoth(
    walker: GapWalker,
    a: number,
    first: number,
    second: number,
    b: number,
  ): boolean {
    const way = walker.way;
    let m = 0;
    way[m++] = this.cellX(a);
    way[m++] = this.cellZ(a);
    way[m++] = this.cellX(first);
    way[m++] = this.cellZ(first);
    if (second >= 0) {
      way[m++] = this.cellX(second);
      way[m++] = this.cellZ(second);
    }
    way[m++] = this.cellX(b);
    way[m++] = this.cellZ(b);
    return walker.walks(m / 2, false) && walker.walks(m / 2, true);
  }

  /**
   * A* from cell s to cell e: leaves the path's cells in `cells` and returns their count, 0 when
   * there is no path.
   */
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

  /**
   * Writes the cells from the start to `e` into `cells` (growing it if needed); returns the
   * count.
   */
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

/** A shared nav, and the tuning numbers its bridging walked with (`navFor`'s cache key). */
interface SharedNav {
  readonly radius: number;
  readonly standHeight: number;
  readonly walkSpeed: number;
  readonly gravity: number;
  readonly nav: Nav;
}

const shared = new WeakMap<BakeNav, SharedNav[]>();

/**
 * The bridged nav of `world`'s grid for `move`'s standing capsule: built on first use, bridges
 * included, then shared by every caller on that grid with the same capsule (rooms, their bots,
 * the match's spawn choice). Null when the world has no nav grid. Bridging walks the first world
 * it is given for a grid and capsule.
 *
 * The cache key is everything the walk reads from `move`: the capsule's radius and standing
 * height, the walking speed and gravity. A room whose tuning changes one of them gets its own nav;
 * every room with the default values shares one. The step height is world.ts's `STEP_HEIGHT`,
 * the same for everyone.
 */
export function navFor(
  world: NavWorld,
  move: Readonly<MoveTuning> = DEFAULT_MOVE_TUNING,
): Nav | null {
  const grid = world.level === null ? null : world.level.nav;
  if (grid === null) return null;
  let navs = shared.get(grid);
  if (navs === undefined) {
    navs = [];
    shared.set(grid, navs);
  }
  for (let i = 0; i < navs.length; i++) {
    const s = navs[i] as SharedNav;
    if (
      s.radius === move.radius &&
      s.standHeight === move.standHeight &&
      s.walkSpeed === move.walkSpeed &&
      s.gravity === move.gravity
    ) {
      return s.nav;
    }
  }
  const nav = new Nav(grid, world, move);
  navs.push({
    radius: move.radius,
    standHeight: move.standHeight,
    walkSpeed: move.walkSpeed,
    gravity: move.gravity,
    nav,
  });
  return nav;
}

/** Cells per component, indexed by component id (index 0 stays 0). */
function componentSizes(comp: Int32Array, count: number): Int32Array {
  const sizes = new Int32Array(count + 1);
  for (let i = 0; i < comp.length; i++) {
    const c = comp[i] as number;
    if (c !== 0) sizes[c] = (sizes[c] as number) + 1;
  }
  return sizes;
}

/** The largest component in `sizes` (the lowest id of equal ones), or 0 when there is none. */
function largest(sizes: Int32Array): number {
  let main = 0;
  let most = 0;
  for (let c = 1; c < sizes.length; c++) {
    const s = sizes[c] as number;
    if (s > most) {
      most = s;
      main = c;
    }
  }
  return main;
}

/**
 * Walks a standing capsule through the collision world between cell centres for bridging, at
 * walking speed, steering straight at each point like a bot and falling under gravity.
 */
class GapWalker {
  /** The walk's points, x and z interleaved: a cell, the run's cells, a cell. */
  readonly way = new Float64Array(8);
  /** A run's neighbour cells (from `Nav.gather`), and which run cell each one touches. */
  readonly nb = new Int32Array(8);
  readonly side = new Uint8Array(8);
  private readonly world: NavWorld;
  private readonly move: Readonly<MoveTuning>;
  private readonly pos: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly vel: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly out: MoveResult = createMoveResult();
  private grounded = true;

  constructor(world: NavWorld, move: Readonly<MoveTuning>) {
    this.world = world;
    this.move = move;
  }

  /**
   * Stands on the floor at the first of `way`'s `points` (the last when `reverse`), the highest
   * floor up to a metre above the ground, and walks through the others in turn; true when it gets
   * to the end.
   */
  walks(points: number, reverse: boolean): boolean {
    const world = this.world;
    const way = this.way;
    const s = reverse ? points - 1 : 0;
    const x = way[2 * s] as number;
    const z = way[2 * s + 1] as number;
    this.pos.x = x;
    const ground = world.groundHeight(x, z, Number.NEGATIVE_INFINITY);
    this.pos.y = world.groundHeight(x, z, ground + 1);
    this.pos.z = z;
    this.vel.x = 0;
    this.vel.y = 0;
    this.vel.z = 0;
    this.grounded = true;
    for (let i = 1; i < points; i++) {
      const p = reverse ? points - 1 - i : i;
      if (!this.leg(way[2 * p] as number, way[2 * p + 1] as number)) return false;
    }
    return true;
  }

  /** Walks to within `REACH` of (x, z), given twice the walking time plus `SPARE_TICKS`. */
  private leg(x: number, z: number): boolean {
    const m = this.move;
    const pos = this.pos;
    const vel = this.vel;
    const out = this.out;
    const ticks =
      Math.ceil((2 * hypot2(x - pos.x, z - pos.z)) / (m.walkSpeed * TICK_DT)) + SPARE_TICKS;
    for (let t = 0; ; t++) {
      const dx = x - pos.x;
      const dz = z - pos.z;
      const d = hypot2(dx, dz);
      if (d < REACH) return true;
      if (t === ticks) return false;
      vel.x = (dx / d) * m.walkSpeed;
      vel.z = (dz / d) * m.walkSpeed;
      // Gravity in two halves around the move, as stepPlayer applies it.
      vel.y -= m.gravity * TICK_DT * 0.5;
      this.world.moveCapsule(pos, vel, TICK_DT, m.radius, m.standHeight, this.grounded, out);
      if (!out.onGround) vel.y -= m.gravity * TICK_DT * 0.5;
      this.grounded = out.onGround;
    }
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
