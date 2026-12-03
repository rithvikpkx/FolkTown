// The nav port (src/saltline/nav.ts) against Saltline's original campus nav (modes/nav.js),
// loaded in Node and built from the same synthetic campus, plus the arena limit, unreachable goals
// and determinism.
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error: untyped game module
import { buildNav as buildNavRaw } from '../../../saltline/src/modes/nav.js';
import { type BakeNav, navWalkable } from '../../src/saltline/bake.ts';
import {
  createNavPath,
  createNavPoint,
  Nav,
  type NavCircle,
  type NavPath,
  navFor,
} from '../../src/saltline/nav.ts';
import { DEFAULT_MOVE_TUNING } from '../../src/saltline/player.ts';
import { Rng } from '../../src/saltline/rng.ts';
import { createWorld, type World } from '../../src/saltline/world.ts';

interface V {
  x: number;
  y: number;
  z: number;
}

interface Zone {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

interface Footprint {
  poly: number[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface Tree {
  x: number;
  z: number;
  radius: number;
}

/** What modes/nav.js buildNav returns. */
interface OriginalNav {
  cell: number;
  isWalkable(x: number, z: number): boolean;
  clearLine(a: V, c: V): boolean;
  findPath(a: V, c: V): V[] | null;
  randomPoint(m: V, r: number): V;
  lattice(step: number): V[];
  _grid(): { blocked: Uint8Array; w: number; h: number; minX: number; minZ: number; cell: number };
}

const buildNav = buildNavRaw as (data: {
  bounds: Zone;
  footprints: Footprint[];
  trees: Tree[];
}) => OriginalNav;

const v = (x: number, z: number): V => ({ x, y: 0, z });

/** A random campus: polygonal building footprints and trees, built by the original buildNav. */
function campus(seed: number, zone: Zone, buildings: number, trees: number) {
  const rng = new Rng(seed);
  const footprints: Footprint[] = [];
  for (let i = 0; i < buildings; i++) {
    const cx = rng.range(zone.minX, zone.maxX);
    const cz = rng.range(zone.minZ, zone.maxZ);
    const n = 3 + rng.int(5);
    const size = rng.range(3, 24);
    const poly: number[] = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const r = size * rng.range(0.4, 1);
      poly.push(cx + Math.cos(a) * r, cz + Math.sin(a) * r);
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let k = 0; k < poly.length; k += 2) {
      minX = Math.min(minX, poly[k] as number);
      maxX = Math.max(maxX, poly[k] as number);
      minZ = Math.min(minZ, poly[k + 1] as number);
      maxZ = Math.max(maxZ, poly[k + 1] as number);
    }
    footprints.push({ poly, minX, maxX, minZ, maxZ });
  }
  const treeList: Tree[] = [];
  for (let i = 0; i < trees; i++) {
    treeList.push({
      x: rng.range(zone.minX, zone.maxX),
      z: rng.range(zone.minZ, zone.maxZ),
      radius: rng.range(0.2, 2.5),
    });
  }
  const orig = buildNav({ bounds: zone, footprints, trees: treeList });
  const g = orig._grid();
  const bake: BakeNav = {
    minX: g.minX,
    minZ: g.minZ,
    cell: g.cell,
    w: g.w,
    h: g.h,
    blocked: g.blocked.slice(),
    zone: { ...zone },
  };
  return { orig, bake, nav: new Nav(bake) };
}

/** A hand-drawn grid: '#' blocked, anything else open; row 0 is the lowest z. Cell 2, origin 0. */
function drawn(rows: string[]): Nav {
  const h = rows.length;
  const w = (rows[0] as string).length;
  const blocked = new Uint8Array(w * h);
  rows.forEach((row, z) => {
    for (let x = 0; x < w; x++) blocked[z * w + x] = row[x] === '#' ? 1 : 0;
  });
  return new Nav({
    minX: 0,
    minZ: 0,
    cell: 2,
    w,
    h,
    blocked,
    zone: { minX: 0, minZ: 0, maxX: w * 2, maxZ: h * 2 },
  });
}

function points(path: NavPath): number[] {
  return Array.from(path.xz.subarray(0, path.length * 2));
}

/**
 * A grid and the world it stands for, drawn as in `drawn`. The grid blocks '#', 'g' and 'l'. In
 * the world '#' is a 3 m wall, 'l' a 1 m wall (too tall to step onto), 'p' a 1 m platform and
 * 'g' a gap: blocked in the grid, open in the world. Every other cell is flat ground.
 */
function drawnWorld(rows: string[]): { grid: BakeNav; world: World } {
  const h = rows.length;
  const w = (rows[0] as string).length;
  const blocked = new Uint8Array(w * h);
  const world = createWorld({
    bounds: { min: { x: -4, y: 0, z: -4 }, max: { x: w * 2 + 4, y: 10, z: h * 2 + 4 } },
    quayX: 1e4, // all ground, no sea
  });
  rows.forEach((row, z) => {
    for (let x = 0; x < w; x++) {
      const c = row[x];
      blocked[z * w + x] = c === '#' || c === 'g' || c === 'l' ? 1 : 0;
      const top = c === '#' ? 3 : c === 'l' || c === 'p' ? 1 : 0;
      if (top > 0) world.addBox([x * 2, 0, z * 2], [x * 2 + 2, top, z * 2 + 2]);
    }
  });
  const zone = { minX: 0, minZ: 0, maxX: w * 2, maxZ: h * 2 };
  const grid: BakeNav = { minX: 0, minZ: 0, cell: 2, w, h, blocked, zone };
  world.level = { nav: grid, spawns: [], arenas: [] };
  return { grid, world };
}

function flat(list: V[] | null): number[] | null {
  return list ? list.flatMap((p) => [p.x, p.z]) : null;
}

/** Expects every leg of `path`, starting from (x, z), to run over open cells; returns its end. */
function openLegs(nav: Nav, path: NavPath, x: number, z: number): number[] {
  let ax = x;
  let az = z;
  for (let i = 0; i < path.length; i++) {
    const bx = path.xz[i * 2] as number;
    const bz = path.xz[i * 2 + 1] as number;
    expect(nav.clearLine(ax, az, bx, bz)).toBe(true);
    ax = bx;
    az = bz;
  }
  return [ax, az];
}

const ZONES: Zone[] = [
  { minX: -150, minZ: -120, maxX: 170, maxZ: 130 },
  { minX: -731.3, minZ: -520.85, maxX: -481.1, maxZ: -299.6 },
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('nav parity with modes/nav.js', () => {
  it('builds the same grid walkability as the original and navWalkable', () => {
    const { orig, bake, nav } = campus(1, ZONES[0] as Zone, 70, 160);
    const rng = new Rng(99);
    for (let i = 0; i < 20000; i++) {
      const x = rng.range(-170, 190);
      const z = rng.range(-140, 150);
      const want = orig.isWalkable(x, z);
      expect(nav.isWalkable(x, z)).toBe(want);
      expect(nav.isOpen(x, z)).toBe(want);
      expect(navWalkable(bake, x, z)).toBe(want);
    }
    expect(nav.isWalkable(Number.NaN, 0)).toBe(false);
  });

  for (const [zi, zone] of ZONES.entries()) {
    for (const seed of [2, 3, 4]) {
      it(`returns the original's waypoints bit for bit (zone ${zi}, seed ${seed})`, () => {
        const { orig, nav } = campus(seed * 31 + zi, zone, 40 + seed * 15, 120);
        const rng = new Rng(seed);
        const path = createNavPath();
        const pad = 15;
        let found = 0;
        let missing = 0;
        for (let i = 0; i < 400; i++) {
          const ax = rng.range(zone.minX - pad, zone.maxX + pad);
          const az = rng.range(zone.minZ - pad, zone.maxZ + pad);
          // Mostly far goals, some near ones (same cell, short hops).
          const near = i % 5 === 0;
          const bx = near ? ax + rng.range(-4, 4) : rng.range(zone.minX - pad, zone.maxX + pad);
          const bz = near ? az + rng.range(-4, 4) : rng.range(zone.minZ - pad, zone.maxZ + pad);
          const want = flat(orig.findPath(v(ax, az), v(bx, bz)));
          const ok = nav.findPath(ax, az, bx, bz, path);
          if (want === null) {
            missing++;
            expect(ok).toBe(false);
            expect(path.length).toBe(0);
          } else {
            found++;
            expect(ok).toBe(true);
            expect(points(path)).toEqual(want);
          }
        }
        expect(found).toBeGreaterThan(200);
        expect(missing + found).toBe(400);
      });
    }
  }

  it('matches clearLine, randomPoint and lattice', () => {
    const zone = ZONES[1] as Zone;
    const { orig, nav } = campus(8, zone, 60, 200);
    const rng = new Rng(5);
    for (let i = 0; i < 3000; i++) {
      const ax = rng.range(zone.minX, zone.maxX);
      const az = rng.range(zone.minZ, zone.maxZ);
      const bx = i % 7 === 0 ? ax : rng.range(zone.minX, zone.maxX);
      const bz = i % 7 === 0 ? az : rng.range(zone.minZ, zone.maxZ);
      expect(nav.clearLine(ax, az, bx, bz)).toBe(orig.clearLine(v(ax, az), v(bx, bz)));
    }

    const theirs = new Rng(77);
    const ours = new Rng(77);
    vi.spyOn(Math, 'random').mockImplementation(() => theirs.float());
    const pt = createNavPoint();
    for (let i = 0; i < 2000; i++) {
      const mx = rng.range(zone.minX - 10, zone.maxX + 10);
      const mz = rng.range(zone.minZ - 10, zone.maxZ + 10);
      const r = i % 9 === 0 ? 0.5 : rng.range(1, 40);
      const want = orig.randomPoint(v(mx, mz), r);
      nav.randomPoint(mx, mz, r, ours, pt);
      expect([pt.x, pt.z]).toEqual([want.x, want.z]);
      expect(ours.state).toBe(theirs.state);
    }
    vi.restoreAllMocks();

    for (const step of [7, 12.5, 40]) {
      expect(nav.lattice(step)).toEqual(flat(orig.lattice(step)));
    }
  });
});

describe('nav arena limit', () => {
  it('keeps every waypoint on open cells inside the circle', () => {
    const zone = ZONES[0] as Zone;
    const { nav } = campus(11, zone, 70, 160);
    const arena: NavCircle = { x: 10, z: 5, radius: 60 };
    const rng = new Rng(3);
    const path = createNavPath();
    let found = 0;
    for (let i = 0; i < 300; i++) {
      // Starts and goals around the circle, some outside it.
      const a = rng.float() * Math.PI * 2;
      const d = rng.float() * 75;
      const b = rng.float() * Math.PI * 2;
      const e = rng.float() * 75;
      const ax = arena.x + Math.cos(a) * d;
      const az = arena.z + Math.sin(a) * d;
      const bx = arena.x + Math.cos(b) * e;
      const bz = arena.z + Math.sin(b) * e;
      if (!nav.findPath(ax, az, bx, bz, path, arena)) continue;
      found++;
      for (let k = 0; k < path.length; k++) {
        const x = path.xz[2 * k] as number;
        const z = path.xz[2 * k + 1] as number;
        expect(nav.isOpen(x, z, arena)).toBe(true);
        expect(Math.hypot(x - arena.x, z - arena.z)).toBeLessThan(arena.radius + nav.cell);
      }
    }
    expect(found).toBeGreaterThan(200);
  });

  it('finds no path when the only way round leaves the circle', () => {
    // A wall across the middle with a gap at the far left, outside the circle.
    const nav = drawn([
      '##########################',
      '#........................#',
      '#........................#',
      '#........................#',
      '#........................#',
      '#........................#',
      '#..######################',
      '#........................#',
      '#........................#',
      '#........................#',
      '#........................#',
      '#........................#',
      '##########################',
    ]);
    const arena: NavCircle = { x: 34, z: 13, radius: 14 };
    const path = createNavPath();
    expect(nav.findPath(34, 5, 34, 21, path)).toBe(true);
    expect(nav.findPath(34, 5, 34, 21, path, arena)).toBe(false);
    expect(path.length).toBe(0);
    // Open the wall inside the circle and the limited search gets through.
    const open = drawn([
      '##########################',
      '#........................#',
      '#........................#',
      '#........................#',
      '#........................#',
      '#........................#',
      '#..#############.########',
      '#........................#',
      '#........................#',
      '#........................#',
      '#........................#',
      '#........................#',
      '##########################',
    ]);
    expect(open.findPath(34, 5, 34, 21, path, arena)).toBe(true);
    expect(open.expanded).toBeLessThan(Math.PI * 7 * 7 + 10);
  });

  it('ends at a cell centre inside the circle when the goal lies outside it', () => {
    const nav = drawn(Array.from({ length: 30 }, () => '.'.repeat(30)));
    const arena: NavCircle = { x: 30, z: 30, radius: 12 };
    const path = createNavPath();
    expect(nav.findPath(30, 30, 50, 30, path, arena)).toBe(true);
    const lx = path.xz[path.length * 2 - 2] as number;
    const lz = path.xz[path.length * 2 - 1] as number;
    expect(Math.hypot(lx - arena.x, lz - arena.z)).toBeLessThanOrEqual(arena.radius);
    expect([lx, lz]).toEqual([nav.cellX(nav.snap(lx, lz)), nav.cellZ(nav.snap(lx, lz))]);
    // Without the circle the goal itself is the last waypoint.
    expect(nav.findPath(30, 30, 50, 30, path)).toBe(true);
    expect(points(path).slice(-2)).toEqual([50, 30]);
    // Random points honour the circle too.
    const rng = new Rng(1);
    const pt = createNavPoint();
    for (let i = 0; i < 500; i++) {
      nav.randomPoint(30, 30, 25, rng, pt, arena);
      expect(nav.isOpen(pt.x, pt.z, arena)).toBe(true);
    }
  });
});

describe('nav unreachable goals', () => {
  it('fails cleanly for an enclosed goal and for a goal deep inside a blocked block', () => {
    const rows = Array.from({ length: 40 }, () => '.'.repeat(40).split(''));
    // A closed ring around cells (30..32, 30..32).
    for (let k = 29; k <= 33; k++) {
      (rows[29] as string[])[k] = '#';
      (rows[33] as string[])[k] = '#';
      (rows[k] as string[])[29] = '#';
      (rows[k] as string[])[33] = '#';
    }
    const nav = drawn(rows.map((r) => r.join('')));
    const path = createNavPath();
    expect(nav.findPath(5, 5, 63, 63, path)).toBe(false);
    expect(path.length).toBe(0);
    expect(nav.expanded).toBe(0); // the goal's component differs: no search
    expect(nav.findPath(5, 5, 50, 50, path)).toBe(true);

    const solid = drawn(Array.from({ length: 40 }, () => '#'.repeat(40)));
    expect(solid.snap(40, 40)).toBe(-1);
    expect(solid.findPath(40, 40, 10, 10, path)).toBe(false);
    expect(nav.snap(Number.NaN, 4)).toBe(-1);
  });
});

describe('nav components', () => {
  it('labels four-connected components once, and fails across them without a search', () => {
    // Two rooms split by a wall, and a one-cell pocket at (10, 4) that touches the right room
    // only at its corners, which the search never cuts.
    const nav = drawn([
      '############',
      '#....#.....#',
      '#....#.....#',
      '#....#....##',
      '#....#...#.#',
      '#....#....##',
      '############',
    ]);
    expect(nav.components).toBe(3);
    const left = nav.component(5, 7);
    const right = nav.component(15, 5);
    const pocket = nav.component(21, 9);
    expect(new Set([left, right, pocket]).size).toBe(3);
    expect(Math.min(left, right, pocket)).toBeGreaterThan(0);
    expect(nav.component(11, 7)).toBe(0); // the wall
    expect(nav.component(-1, 7)).toBe(0); // off the grid
    expect(nav.component(13, 3)).toBe(right);

    const path = createNavPath();
    const everywhere: NavCircle = { x: 12, z: 7, radius: 40 };
    for (const arena of [null, everywhere]) {
      expect(nav.findPath(5, 7, 15, 5, path, arena)).toBe(false);
      expect(path.length).toBe(0);
      expect(nav.expanded).toBe(0);
      expect(nav.findPath(15, 5, 21, 9, path, arena)).toBe(false);
      expect(nav.expanded).toBe(0);
      // Inside one room the search runs as before.
      expect(nav.findPath(3, 3, 9, 11, path, arena)).toBe(true);
      expect(nav.expanded).toBeGreaterThan(0);
      expect(nav.findPath(13, 3, 19, 7, path, arena)).toBe(true);
    }
  });

  it('joins two points exactly when the original search does, on campus-like grids', () => {
    const zone = ZONES[1] as Zone;
    const { orig, nav } = campus(8, zone, 60, 200);
    // One open cell of each component, so the small ones get queried too.
    const first = new Int32Array(nav.components + 1).fill(-1);
    for (let i = 0; i < nav.w * nav.h; i++) {
      const c = nav.component(nav.cellX(i), nav.cellZ(i));
      if (c && (first[c] as number) < 0) first[c] = i;
    }
    expect(nav.components).toBeGreaterThan(1);
    const rng = new Rng(12);
    const path = createNavPath();
    let across = 0;
    let within = 0;
    for (let i = 0; i < 300; i++) {
      const a = i % 2 === 0 ? (first[1 + ((i / 2) % nav.components)] as number) : -1;
      const ax = a >= 0 ? nav.cellX(a) : rng.range(zone.minX, zone.maxX);
      const az = a >= 0 ? nav.cellZ(a) : rng.range(zone.minZ, zone.maxZ);
      const bx = rng.range(zone.minX, zone.maxX);
      const bz = rng.range(zone.minZ, zone.maxZ);
      const ca = nav.component(ax, az);
      const cb = nav.component(bx, bz);
      if (!ca || !cb) continue; // a blocked end snaps first; the parity tests cover those
      const joined = orig.findPath(v(ax, az), v(bx, bz)) !== null;
      expect(joined).toBe(ca === cb);
      expect(nav.findPath(ax, az, bx, bz, path)).toBe(joined);
      if (joined) {
        within++;
      } else {
        across++;
        expect(nav.expanded).toBe(0);
      }
    }
    expect(within).toBeGreaterThan(50);
    expect(across).toBeGreaterThan(20);
  });
});

describe('nav bridges', () => {
  it('opens a one-cell gap the capsule walks through, so paths and spawns cross it', () => {
    const { grid, world } = drawnWorld([
      '.......#......',
      '.......#......',
      '.......#......',
      '.......g......',
      '.......#......',
      '.......#......',
    ]);
    const plain = new Nav(grid);
    expect(plain.components).toBe(2);
    expect(plain.mainComponent).toBe(1); // the left side, 42 cells to 36
    expect(plain.bridges).toBe(0);
    expect(plain.spawnable(3, 1)).toBe(true);
    expect(plain.spawnable(25, 11)).toBe(false);

    const nav = new Nav(grid, world);
    expect(nav.bridges).toBe(1);
    expect(nav.joined).toBe(36);
    expect(nav.components).toBe(1);
    expect(nav.isWalkable(15, 7)).toBe(true); // the gap
    expect(nav.isWalkable(15, 9)).toBe(false); // the wall beside it
    expect(nav.spawnable(25, 11)).toBe(true);
    expect(nav.spawnable(15, 7)).toBe(true);
    expect(navWalkable(grid, 15, 7)).toBe(false); // the bake's grid is unchanged

    const path = createNavPath();
    expect(plain.findPath(3, 1, 25, 11, path)).toBe(false);
    expect(nav.findPath(3, 1, 25, 11, path)).toBe(true);
    // Every leg runs over open cells, so the path goes through the gap.
    expect(openLegs(nav, path, 3, 1)).toEqual([25, 11]);

    // Deterministic.
    const again = new Nav(grid, world);
    for (let i = 0; i < grid.w * grid.h; i++) {
      expect(again.component(again.cellX(i), again.cellZ(i))).toBe(
        nav.component(nav.cellX(i), nav.cellZ(i)),
      );
    }
    // `navFor` builds one bridged nav per grid and capsule: the default tuning's, given or not.
    const shared = navFor(world);
    expect(shared).toBe(navFor(world));
    expect(shared).toBe(navFor(world, DEFAULT_MOVE_TUNING));
    expect(shared).toBe(navFor(world, { ...DEFAULT_MOVE_TUNING }));
    expect(shared?.bridges).toBe(1);
    // A tuning the walk reads differently gets its own: a slower walk still crosses the gap, and
    // a capsule wider than the 2 m gap doesn't.
    const slow = { ...DEFAULT_MOVE_TUNING, walkSpeed: DEFAULT_MOVE_TUNING.walkSpeed / 2 };
    const slowNav = navFor(world, slow);
    expect(slowNav).not.toBe(shared);
    expect(slowNav).toBe(navFor(world, { ...slow }));
    expect(slowNav?.bridges).toBe(1);
    const wide = navFor(world, { ...DEFAULT_MOVE_TUNING, radius: 1.1 });
    expect(wide).not.toBe(shared);
    expect([wide?.bridges, wide?.spawnable(3, 1), wide?.spawnable(25, 11)]).toEqual([
      0,
      true,
      false,
    ]);
    expect(navFor(world)).toBe(shared);
    expect(navFor(createWorld())).toBeNull(); // no level, so no grid
  });

  it('opens a two-cell cut the capsule walks through, but not a low wall or three cells', () => {
    const rows = [
      '.......##.....',
      '.......##.....',
      '.......##.....',
      '.......gg.....',
      '.......##.....',
      '.......##.....',
    ];
    const { grid, world } = drawnWorld(rows);
    const plain = new Nav(grid);
    expect(plain.components).toBe(2);
    expect(plain.spawnable(25, 11)).toBe(false);

    const nav = new Nav(grid, world);
    expect(nav.bridges).toBe(2);
    expect(nav.joined).toBe(30);
    expect(nav.components).toBe(1);
    expect(nav.isWalkable(15, 7)).toBe(true); // the cut's two cells
    expect(nav.isWalkable(17, 7)).toBe(true);
    expect(nav.isWalkable(15, 9)).toBe(false); // the wall beside them
    expect(nav.isWalkable(17, 5)).toBe(false);
    expect(nav.spawnable(25, 11)).toBe(true);
    const path = createNavPath();
    expect(plain.findPath(3, 1, 25, 11, path)).toBe(false);
    expect(nav.findPath(3, 1, 25, 11, path)).toBe(true);
    expect(openLegs(nav, path, 3, 1)).toEqual([25, 11]);
    expect(new Nav(grid, world).bridges).toBe(2);

    // A 1 m wall in either cell of the cut keeps it shut.
    for (const cut of ['lg', 'gl']) {
      const low = drawnWorld(rows.map((row) => row.replace('gg', cut)));
      const shut = new Nav(low.grid, low.world);
      expect(shut.bridges).toBe(0);
      expect(shut.components).toBe(2);
      expect(shut.spawnable(25, 11)).toBe(false);
    }

    // Three cells is past the rule's reach, even with nothing in the way.
    const wide = drawnWorld([
      '......###.....',
      '......###.....',
      '......###.....',
      '......ggg.....',
      '......###.....',
      '......###.....',
    ]);
    const far = new Nav(wide.grid, wide.world);
    expect(far.bridges).toBe(0);
    expect(far.components).toBe(2);
    expect(far.spawnable(25, 11)).toBe(false);
  });

  it('leaves a walled-in pocket and a one-way drop apart', () => {
    // A pocket behind 1 m walls (left), and a 1 m platform behind a gap (right): the capsule
    // drops off the platform but can't climb back onto it.
    const rows = [
      '................',
      '.lllll...#####..',
      '.l...l...#ppp#..',
      '.l...l...gppp#..',
      '.l...l...#ppp#..',
      '.lllll...#####..',
      '................',
    ];
    const { grid, world } = drawnWorld(rows);
    const nav = new Nav(grid, world);
    expect(nav.bridges).toBe(0);
    expect(nav.joined).toBe(0);
    expect(nav.components).toBe(3);
    expect(nav.spawnable(1, 1)).toBe(true);
    expect(nav.component(7, 7)).toBeGreaterThan(0); // the pocket
    expect(nav.spawnable(7, 7)).toBe(false);
    expect(nav.component(23, 7)).toBeGreaterThan(0); // the platform
    expect(nav.spawnable(23, 7)).toBe(false);
    const path = createNavPath();
    expect(nav.findPath(1, 1, 7, 7, path)).toBe(false);
    expect(nav.findPath(1, 1, 23, 7, path)).toBe(false);

    // With the platform at ground level the same gap opens: only the climb back failed.
    const flat = drawnWorld(rows.map((row) => row.replaceAll('p', '.')));
    const level = new Nav(flat.grid, flat.world);
    expect(level.bridges).toBe(1);
    expect(level.joined).toBe(9);
    expect(level.spawnable(23, 7)).toBe(true);
    expect(level.spawnable(7, 7)).toBe(false);
  });
});

describe('nav determinism and reuse', () => {
  it('answers the same on repeated and fresh instances, reusing its buffers', () => {
    const zone = ZONES[0] as Zone;
    const a = campus(21, zone, 70, 160);
    const b = new Nav(a.bake);
    const rng = new Rng(4);
    const pa = createNavPath(4);
    const pb = createNavPath(4);
    const queries: number[] = [];
    for (let i = 0; i < 200; i++) {
      queries.push(
        rng.range(zone.minX, zone.maxX),
        rng.range(zone.minZ, zone.maxZ),
        rng.range(zone.minX, zone.maxX),
        rng.range(zone.minZ, zone.maxZ),
      );
    }
    const first: number[][] = [];
    for (let i = 0; i < queries.length; i += 4) {
      const [ax, az, bx, bz] = queries.slice(i, i + 4) as [number, number, number, number];
      a.nav.findPath(ax, az, bx, bz, pa);
      first.push(points(pa));
    }
    const buffer = pa.xz;
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < queries.length; i += 4) {
        const [ax, az, bx, bz] = queries.slice(i, i + 4) as [number, number, number, number];
        a.nav.findPath(ax, az, bx, bz, pa);
        b.findPath(ax, az, bx, bz, pb);
        expect(points(pa)).toEqual(first[i / 4]);
        expect(points(pb)).toEqual(first[i / 4]);
      }
    }
    expect(pa.xz).toBe(buffer);

    const r1 = new Rng(9);
    const r2 = new Rng(9);
    const p1 = createNavPoint();
    const p2 = createNavPoint();
    for (let i = 0; i < 200; i++) {
      a.nav.randomPoint(10, 10, 30, r1, p1, { x: 0, z: 0, radius: 50 });
      b.randomPoint(10, 10, 30, r2, p2, { x: 0, z: 0, radius: 50 });
      expect([p1.x, p1.z]).toEqual([p2.x, p2.z]);
    }
  });

  it('plans across an arena-sized circle in well under a millisecond', () => {
    // The hifi arenas are 110 m circles on a 2 m grid.
    const zone: Zone = { minX: -140, minZ: -140, maxX: 140, maxZ: 140 };
    const { nav } = campus(5, zone, 90, 250);
    const arena: NavCircle = { x: 0, z: 0, radius: 110 };
    const rng = new Rng(8);
    const path = createNavPath();
    const pt = createNavPoint();
    const ends: number[] = [];
    for (let i = 0; i < 400; i++) {
      nav.randomPoint(0, 0, 105, rng, pt, arena);
      ends.push(pt.x, pt.z);
    }
    let found = 0;
    let expanded = 0;
    const runs = 3 * (ends.length / 4);
    const t0 = performance.now();
    for (let rep = 0; rep < 3; rep++) {
      for (let i = 0; i + 3 < ends.length; i += 4) {
        const ok = nav.findPath(
          ends[i] as number,
          ends[i + 1] as number,
          ends[i + 2] as number,
          ends[i + 3] as number,
          path,
          arena,
        );
        if (ok) found++;
        expanded += nav.expanded;
      }
    }
    const per = ((performance.now() - t0) * 1000) / runs;
    console.info(
      `nav: findPath in a 110 m arena ${per.toFixed(1)} µs avg, ${(expanded / runs).toFixed(0)} cells expanded, ${found}/${runs} found`,
    );
    expect(found).toBeGreaterThan(runs * 0.8);
    expect(per).toBeLessThan(2000);
  });
});
