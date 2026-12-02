// Synthetic collision bakes for the bake tests: BakeData from a port world (its boxes in order,
// bounds, constants and Heightfield terrain), plus a level whose nav grid the game's own
// modes/nav.js builds from the world's boxes and some trees, spawn points with and without a
// heading, and arenas with non-ASCII labels.

// @ts-expect-error: untyped game module
import { buildNav as buildNavRaw } from '../../../../saltline/src/modes/nav.js';
import type {
  BakeArena,
  BakeData,
  BakeLevel,
  BakeNav,
  BakeSpawn,
  BakeTerrain,
  BakeZone,
} from '../../../src/saltline/bake.ts';
import { gridGeometryFor, Heightfield, type World } from '../../../src/saltline/world.ts';
import { makeRng } from './world-fixtures.ts';

/** What modes/nav.js `buildNav` returns (only what the bake tests use). */
export interface OriginalNav {
  cell: number;
  isWalkable(x: number, z: number): boolean;
  _grid(): { blocked: Uint8Array; w: number; h: number; minX: number; minZ: number; cell: number };
}

export interface NavFootprint {
  poly: ArrayLike<number>;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface NavTree {
  x: number;
  z: number;
  radius: number;
}

/** modes/nav.js `buildNav`: the campus nav grid. */
export const buildNav = buildNavRaw as (data: {
  bounds: BakeZone;
  footprints: NavFootprint[];
  trees: NavTree[];
}) => OriginalNav;

export interface BakeDataOptions {
  level?: BakeLevel | null;
  /** The baked ground surface; by default the world's groundSurfaceAt, which must be constant. */
  groundSurface?: string | null;
}

/** The bake of a port world, as bake-export.js builds it from the live one. */
export function bakeDataFrom(world: World, opts: BakeDataOptions = {}): BakeData {
  const t = world.terrain;
  if (t && !(t instanceof Heightfield)) throw new Error('bakeDataFrom: only a Heightfield bakes');
  const terrain: BakeTerrain | null = t
    ? { x0: t.x0, z0: t.z0, dx: t.dx, dz: t.dz, nx: t.nx, nz: t.nz, heights: t.heights }
    : null;
  let groundSurface = opts.groundSurface;
  if (groundSurface === undefined) {
    const at = world.groundSurfaceAt;
    groundSurface = at ? at(0, 0) : null;
    const b = world.bounds;
    if (
      at &&
      [at(b.min.x, b.min.z), at(b.max.x, b.max.z), at(-7.5, 3.25)].some((s) => s !== groundSurface)
    )
      throw new Error('bakeDataFrom: groundSurfaceAt is not constant; pass groundSurface');
  }
  const b = world.bounds;
  return {
    bounds: {
      min: { x: b.min.x, y: b.min.y, z: b.min.z },
      max: { x: b.max.x, y: b.max.y, z: b.max.z },
    },
    groundY: world.groundY,
    seaY: world.seaY,
    quayX: world.quayX,
    terrainMinY: world.terrainMinY,
    terrainMaxY: world.terrainMaxY,
    groundSurface,
    grid: gridGeometryFor(world.bounds, world.boxes),
    boxes: world.boxes,
    terrain,
    level: opts.level ?? null,
  };
}

export interface SyntheticLevel {
  level: BakeLevel;
  /** The modes/nav.js nav the level's grid came from. */
  nav: OriginalNav;
}

/**
 * A level over a port world: nav.js grid over the world's xz bounds (footprints = every box that
 * isn't bullet-only, prisms as their polygons; plus random trees), spawns (every third without a
 * heading) and arenas with UTF-8 labels.
 */
export function syntheticLevel(world: World, seed = 11): SyntheticLevel {
  const rng = makeRng(seed);
  const b = world.bounds;
  const zone: BakeZone = { minX: b.min.x, minZ: b.min.z, maxX: b.max.x, maxZ: b.max.z };
  const footprints: NavFootprint[] = [];
  for (const box of world.boxes) {
    if (box.bulletOnly) continue;
    const { min, max } = box;
    const poly = box.poly ?? [min.x, min.z, max.x, min.z, max.x, max.z, min.x, max.z];
    footprints.push({ poly, minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z });
  }
  const trees: NavTree[] = [];
  for (let i = 0; i < 12; i++)
    trees.push({
      x: rng.range(zone.minX, zone.maxX),
      z: rng.range(zone.minZ, zone.maxZ),
      radius: rng.range(0.3, 1.5),
    });
  const nav = buildNav({ bounds: zone, footprints, trees });
  const g = nav._grid();
  const bakeNav: BakeNav = {
    minX: g.minX,
    minZ: g.minZ,
    cell: g.cell,
    w: g.w,
    h: g.h,
    blocked: g.blocked.slice(),
    zone,
  };
  const spawns: BakeSpawn[] = [];
  for (let i = 0; i < 9; i++)
    spawns.push({
      x: rng.range(zone.minX, zone.maxX),
      z: rng.range(zone.minZ, zone.maxZ),
      yaw: i % 3 === 0 ? Number.NaN : rng.range(-Math.PI, Math.PI),
    });
  const cx = (zone.minX + zone.maxX) / 2;
  const cz = (zone.minZ + zone.maxZ) / 2;
  const arenas: BakeArena[] = [
    { id: 'mall', label: 'Purdue Mall', x: cx, z: cz, radius: 110, usable: true },
    {
      id: 'kwc',
      label: 'Krach, Windsor & Córdova',
      x: cx - 20.5,
      z: cz + 3.25,
      radius: 110,
      usable: false,
    },
    {
      id: 'east-🏟',
      label: '東キャンパス 🏟️',
      x: cx + 17.125,
      z: cz - 9,
      radius: 60.5,
      usable: true,
    },
  ];
  return { level: { nav: bakeNav, spawns, arenas }, nav };
}
