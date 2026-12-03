// The FTCB collision bake (packages/sim/src/saltline/bake.ts): exact round trips in every terrain
// encoding, TERRAIN_Q16 against the game's own 16-bit terrain decoder (campus/terrain.js), corrupt
// and truncated input, worlds loaded from a bake against Saltline's original world, and the
// committed campus bake against its collision.json.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
// @ts-expect-error: untyped game module
import { createTerrain, decodeRG16 } from '../../../saltline/src/campus/terrain.js';
import {
  BAKE_HEADER_BYTES,
  BAKE_MAGIC,
  BAKE_VERSION,
  type BakeBox,
  type BakeData,
  type BakeLevel,
  type BakeNav,
  type BakeTerrain,
  type BakeTerrainLevel,
  BOX_PRISM,
  bakeCounts,
  decodeBake,
  encodeBake,
  navWalkable,
  TERRAIN_DELTA,
  TERRAIN_Q16,
  TERRAIN_SHUFFLE,
} from '../../src/saltline/bake.ts';
import {
  createWorld,
  gridGeometryFor,
  LeveledHeightfield,
  loadBake,
  worldFromBake,
} from '../../src/saltline/world.ts';
import { mirrorWorld } from './helpers/original-world.ts';
import { bakeDataFrom, type OriginalNav, syntheticLevel } from './helpers/world-bake.ts';
import {
  harbourWorld,
  makeRng,
  randomWorld,
  terrainSetup,
  terrainWorld,
} from './helpers/world-fixtures.ts';
import { expectClean, HARBOUR, probe, RANDOM, TERRAIN, walk } from './helpers/world-probes.ts';

interface TerrainMeta {
  x0: number;
  z0: number;
  dx: number;
  dz: number;
  nx: number;
  nz: number;
  minY: number;
  maxY: number;
}

/** campus/terrain.js decodeRG16: RG16 pixels (R = high byte, G = low byte) to Float32 heights. */
const fromPixels = decodeRG16 as (
  rgba: Uint8Array,
  meta: TerrainMeta,
  channels?: number,
) => Float32Array;

/** campus/terrain.js createTerrain; its flattenPoly flattens `heights` in place. */
const terrainOf = createTerrain as (
  meta: TerrainMeta,
  heights: Float32Array,
) => { flattenPoly(poly: number[][], y: number, blend?: number): void };

/** campus/terrain.js createTerrain over coarser grids too (`opts.levels`, finest first). */
const leveledTerrainOf = createTerrain as (
  meta: BakeTerrainLevel & { blend?: number },
  heights: Float32Array,
  opts: { levels: { meta: BakeTerrainLevel; heights: Float32Array }[] },
) => { heightAt(x: number, z: number): number };

const ENCODINGS = [
  ['shuffle', TERRAIN_SHUFFLE],
  ['delta', TERRAIN_DELTA],
  ['q16', TERRAIN_Q16],
] as const;

// ---- bytes ----

function view(b: Uint8Array): DataView {
  return new DataView(b.buffer, b.byteOffset, b.byteLength);
}

/** The terrain encoding a bake's header names (u32 at byte 64). */
function encodingOf(bytes: Uint8Array): number {
  return view(bytes).getUint32(64, true);
}

function bitsOf(h: Float32Array): Uint32Array {
  return new Uint32Array(h.buffer, h.byteOffset, h.length);
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function indexOfBytes(hay: Uint8Array, needle: Uint8Array): number {
  for (let i = 0; i + needle.length <= hay.length; i++) {
    let k = 0;
    while (k < needle.length && hay[i + k] === needle[k]) k++;
    if (k === needle.length) return i;
  }
  return -1;
}

/** Where the sections after the string table start (the layout at the top of bake.ts). */
function sections(bytes: Uint8Array): {
  surfaces: number;
  tags: number;
  flags: number;
  prismCounts: number;
  terrain: number;
} {
  const dv = view(bytes);
  const nBox = dv.getUint32(12, true);
  const nPrism = dv.getUint32(16, true);
  const nCoord = dv.getUint32(20, true);
  let o = BAKE_HEADER_BYTES;
  for (let i = dv.getUint32(24, true); i > 0; i--) o += 2 + dv.getUint16(o, true);
  const surfaces = o + 48 * nBox;
  const flags = surfaces + 4 * nBox;
  const prismCounts = flags + nBox;
  return {
    surfaces,
    tags: surfaces + 2 * nBox,
    flags,
    prismCounts,
    terrain: prismCounts + 4 * nPrism + 8 * nCoord,
  };
}

/** TERRAIN_Q16's exception count (the u32 after the section's minY and maxY). */
function q16Exceptions(bytes: Uint8Array): number {
  expect(encodingOf(bytes)).toBe(TERRAIN_Q16);
  return view(bytes).getUint32(sections(bytes).terrain + 16, true);
}

/** A copy of `bytes`, `grow` zero bytes longer, edited through a DataView and the bytes. */
function patched(
  bytes: Uint8Array,
  edit: (dv: DataView, b: Uint8Array) => void,
  grow = 0,
): Uint8Array {
  const out = new Uint8Array(bytes.length + grow);
  out.set(bytes);
  edit(view(out), out);
  return out;
}

/** What decodeBake throws for `bytes`, as 'Class: message'; '' when it decodes. */
function decodeError(bytes: Uint8Array): string {
  try {
    decodeBake(bytes);
    return '';
  } catch (e) {
    return e instanceof Error ? `${e.constructor.name}: ${e.message}` : String(e);
  }
}

// ---- bakes ----

function box(
  min: readonly number[],
  max: readonly number[],
  surface: string,
  tag: string,
): BakeBox {
  return {
    min: { x: min[0] as number, y: min[1] as number, z: min[2] as number },
    max: { x: max[0] as number, y: max[1] as number, z: max[2] as number },
    surface,
    tag,
    noNav: false,
    hitOnly: false,
    playerOnly: false,
  };
}

const Q16_RANGE = { minY: -9, maxY: 26 }; // the campus terrain.json range

/**
 * A small bake with every section: strings, plain boxes (poly absent and null), prisms (array and
 * Float64Array), terrain with 16-bit nodes and three exceptions (an off-grid height, NaN, -0), a
 * 7×5 nav grid (35 cells: a partial last byte), spawns with and without a heading, and arenas.
 */
function tinyBake(): BakeData {
  const nx = 5;
  const nz = 4;
  const span = (Q16_RANGE.maxY - Q16_RANGE.minY) / 65535;
  const heights = new Float32Array(nx * nz);
  for (let i = 0; i < heights.length; i++)
    heights[i] = Q16_RANGE.minY + ((i * 7919 + 12345) % 65536) * span;
  heights[3] = 1.234; // off the 16-bit grid, as a flattened pad is
  heights[11] = Number.NaN;
  heights[19] = -0;
  const boxes: BakeBox[] = [
    box([-4, 0, -3], [-1, 2.5, 1], 'brick', ''),
    {
      ...box([1, -0.5, 2], [3.5, 1, 4], 'Córdova', 'crate'),
      noNav: true,
      playerOnly: true,
      poly: null,
    },
    { ...box([0, 0, -2], [2, 3, 0], 'glass', '東'), hitOnly: true, poly: [0, -2, 2, -2, 1, 0] },
    {
      ...box([4, 1, -1], [7, 1.5, 2], 'brick', 'crate'),
      poly: Float64Array.of(4, -1, 7, -1, 7, 2, 4, 2),
    },
  ];
  const bounds = { min: { x: -6, y: -20, z: -5 }, max: { x: 8, y: 40, z: 5 } };
  const blocked = new Uint8Array(35);
  for (let i = 0; i < blocked.length; i++) blocked[i] = i % 3 === 0 || i === 34 ? 1 : 0;
  return {
    bounds,
    groundY: 0,
    seaY: -300,
    quayX: 1e9,
    terrainMinY: Q16_RANGE.minY,
    terrainMaxY: Q16_RANGE.maxY,
    groundSurface: 'concrete',
    grid: gridGeometryFor(bounds, boxes),
    boxes,
    terrain: { x0: -6, z0: -5, dx: 3.5, dz: 3, nx, nz, heights, q16: { ...Q16_RANGE } },
    level: {
      nav: {
        minX: -6,
        minZ: -5,
        cell: 2,
        w: 7,
        h: 5,
        blocked,
        zone: { minX: -6, minZ: -5, maxX: 8, maxZ: 5 },
      },
      spawns: [
        { x: 1, z: 2, yaw: 0.5 },
        { x: -3, z: 0, yaw: Number.NaN },
      ],
      arenas: [
        { id: 'mall', label: 'Purdue Mall', x: 0, z: 0, radius: 110, usable: true },
        { id: 'east-🏟', label: '東キャンパス 🏟️', x: 3, z: -1, radius: 60.5, usable: false },
      ],
    },
  };
}

/**
 * tinyBake with two coarser terrain grids under its 5×4 one, as the whole-campus map's 2 m grid
 * sits in a 12 m ring: each grid has its own 16-bit range, the ring an off-grid node of its own,
 * and the blend is odd.
 */
function leveledBake(): BakeData {
  const d = tinyBake();
  const grid = (
    x0: number,
    z0: number,
    dx: number,
    dz: number,
    nx: number,
    nz: number,
    q16: { minY: number; maxY: number },
    seed: number,
  ): BakeTerrainLevel => {
    const span = (q16.maxY - q16.minY) / 65535;
    const heights = new Float32Array(nx * nz);
    for (let i = 0; i < heights.length; i++)
      heights[i] = q16.minY + ((i * 104729 + seed) % 65536) * span;
    return { x0, z0, dx, dz, nx, nz, heights, q16: { ...q16 } };
  };
  const ring = grid(-16, -14, 5, 6, 7, 5, { minY: -20, maxY: 30 }, 777);
  ring.heights[9] = 2.5;
  const outer = grid(-40, -38, 20, 19, 5, 5, { minY: -40, maxY: 40 }, 4242);
  return { ...d, terrain: { ...(d.terrain as BakeTerrain), levels: [ring, outer], blend: 2.5 } };
}

const ODD = [
  -0,
  5e-324,
  -5e-324,
  2.2250738585072014e-308,
  1e308,
  -1e308,
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
  Number.NaN,
  0.1,
  -1.6,
];
// empty, accents, CJK, emoji (a surrogate pair), NUL, lone and reversed surrogates
const ODD_STRINGS = [
  '',
  'Córdova',
  '東キャンパス',
  '🏟️',
  'a\u0000b',
  '\ud800',
  '\udc00\ud800',
  'x\ud83c',
  'pavé',
];

/** Odd numbers everywhere a bake stores f64s, odd strings everywhere it stores strings. */
function oddBake(): BakeData {
  const at = (i: number): number => ODD[i % ODD.length] as number;
  const str = (i: number): string => ODD_STRINGS[i % ODD_STRINGS.length] as string;
  const boxes: BakeBox[] = [];
  for (let i = 0; i < 2 * ODD.length; i++)
    boxes.push({
      min: { x: at(i), y: at(i + 1), z: at(i + 2) },
      max: { x: at(i + 3), y: at(i + 4), z: at(i + 5) },
      surface: str(i),
      tag: str(i * 5 + 2),
      noNav: i % 2 === 0,
      hitOnly: i % 3 === 0,
      playerOnly: i % 5 === 0,
      poly: i % 4 === 1 ? ODD.slice(i % 3) : null,
    });
  return {
    bounds: {
      min: { x: -0, y: 5e-324, z: -1e308 },
      max: { x: Number.POSITIVE_INFINITY, y: Number.NaN, z: 0.1 },
    },
    groundY: -0,
    seaY: Number.NaN,
    quayX: Number.POSITIVE_INFINITY,
    terrainMinY: Number.NEGATIVE_INFINITY,
    terrainMaxY: 1e308,
    groundSurface: 'pavé',
    grid: { x0: -0, z0: 5e-324, w: 1, h: 1 },
    boxes,
    terrain: null,
    level: {
      nav: null,
      spawns: ODD.map((x, i) => ({ x, z: at(i + 4), yaw: at(i + 7) })),
      arenas: ODD_STRINGS.map((id, i) => ({
        id,
        label: str(i + 3),
        x: at(i),
        z: at(i + 1),
        radius: at(i + 2),
        usable: i % 2 === 0,
      })),
    },
  };
}

/** A bake of nothing but the given terrain (with its 16-bit range). */
function terrainOnly(meta: TerrainMeta, heights: Float32Array): BakeData {
  const bounds = {
    min: { x: meta.x0, y: meta.minY - 10, z: meta.z0 },
    max: {
      x: meta.x0 + (meta.nx - 1) * meta.dx,
      y: meta.maxY + 120,
      z: meta.z0 + (meta.nz - 1) * meta.dz,
    },
  };
  const { x0, z0, dx, dz, nx, nz, minY, maxY } = meta;
  return {
    bounds,
    groundY: 0,
    seaY: -300,
    quayX: 1e9,
    terrainMinY: minY,
    terrainMaxY: maxY,
    groundSurface: null,
    grid: gridGeometryFor(bounds, []),
    boxes: [],
    terrain: { x0, z0, dx, dz, nx, nz, heights, q16: { minY, maxY } },
    level: null,
  };
}

/** Smooth 16-bit codes with noise and two 0/65535 checkerboards, decoded by terrain.js. */
function pixelTerrain(meta: TerrainMeta, seed: number): Float32Array {
  const rng = makeRng(seed);
  const rgba = new Uint8Array(meta.nx * meta.nz * 4);
  for (let j = 0; j < meta.nz; j++)
    for (let i = 0; i < meta.nx; i++) {
      let c = Math.round(
        30000 + 12000 * Math.sin(i * 0.21) * Math.cos(j * 0.17) + rng.range(-40, 40),
      );
      // extremes side by side: the guess left + up - upleft leaves 0..65535 both ways
      const corner = i < 4 && j < 4;
      const patch = i >= 30 && i < 36 && j >= 20 && j < 26;
      if (corner || patch) c = (i + j) % 2 ? 65535 : 0;
      const p = (j * meta.nx + i) * 4;
      rgba[p] = c >> 8;
      rgba[p + 1] = c & 255;
      rgba[p + 2] = rng.int(256);
      rgba[p + 3] = 255;
    }
  return fromPixels(rgba, meta, 4);
}

const PIXEL_META: TerrainMeta = { x0: -60, z0: -45, dx: 3, dz: 3, nx: 41, nz: 31, ...Q16_RANGE };

/** The terrain world (its heights are off any 16-bit grid) with a nav.js level. */
function terrainBake(): {
  world: ReturnType<typeof terrainWorld>;
  nav: OriginalNav;
  data: BakeData;
} {
  const setup = terrainSetup();
  const world = terrainWorld(setup);
  const { level, nav } = syntheticLevel(world);
  const base = bakeDataFrom(world, { level });
  const terrain = base.terrain as BakeTerrain;
  const q16 = { minY: setup.meta.minY, maxY: setup.meta.maxY };
  return { world, nav, data: { ...base, terrain: { ...terrain, q16 } } };
}

function boxPlain(b: BakeBox): unknown {
  return {
    min: { x: b.min.x, y: b.min.y, z: b.min.z },
    max: { x: b.max.x, y: b.max.y, z: b.max.z },
    surface: b.surface,
    tag: b.tag,
    noNav: b.noNav,
    hitOnly: b.hitOnly,
    playerOnly: b.playerOnly,
    poly: b.poly ? Array.from(b.poly) : null,
  };
}

/** One terrain grid as plain values: its geometry, and its heights as their bit patterns. */
function gridPlain(g: BakeTerrainLevel): unknown {
  return {
    x0: g.x0,
    z0: g.z0,
    dx: g.dx,
    dz: g.dz,
    nx: g.nx,
    nz: g.nz,
    heights: Array.from(bitsOf(g.heights)),
  };
}

/**
 * A bake as plain values for toEqual, which compares numbers with Object.is (so -0 and NaN
 * count); terrain heights as their bit patterns, and the blend only with coarser levels (which
 * alone store it). The q16 ranges are checked on their own.
 */
function plain(d: BakeData): unknown {
  const t = d.terrain;
  const level = d.level;
  const nav = level?.nav;
  return {
    bounds: { min: { ...d.bounds.min }, max: { ...d.bounds.max } },
    groundY: d.groundY,
    seaY: d.seaY,
    quayX: d.quayX,
    terrainMinY: d.terrainMinY,
    terrainMaxY: d.terrainMaxY,
    groundSurface: d.groundSurface,
    grid: { ...d.grid },
    boxes: d.boxes.map(boxPlain),
    terrain: t && {
      top: gridPlain(t),
      levels: (t.levels ?? []).map(gridPlain),
      blend: t.levels?.length ? t.blend : null,
    },
    level: level && {
      nav: nav ? { ...nav, blocked: Array.from(nav.blocked), zone: { ...nav.zone } } : null,
      spawns: level.spawns.map((s) => ({ ...s })),
      arenas: level.arenas.map((a) => ({ ...a })),
    },
  };
}

// ---- tests ----

describe('bake format', () => {
  it('round-trips every section exactly in every terrain encoding', () => {
    for (const d of [tinyBake(), terrainBake().data]) {
      const t = d.terrain as BakeTerrain;
      for (const [name, enc] of ENCODINGS) {
        const bytes = encodeBake(d, { terrainEncoding: enc });
        const dv = view(bytes);
        expect([dv.getUint32(0, true), dv.getUint32(4, true), encodingOf(bytes)], name).toEqual([
          BAKE_MAGIC,
          BAKE_VERSION,
          enc,
        ]);
        const back = decodeBake(bytes);
        expect(plain(back), name).toEqual(plain(d));
        expect(back.terrain?.q16, name).toEqual(enc === TERRAIN_Q16 ? t.q16 : null);
        expect(sameBytes(encodeBake(back, { terrainEncoding: enc }), bytes), name).toBe(true);
        expect(sameBytes(encodeBake(d, { terrainEncoding: enc }), bytes), name).toBe(true);
        // heights read through any view; bytes decoded from any offset
        const big = new Float32Array(t.heights.length + 9);
        big.set(t.heights, 5);
        const viewed = { ...d, terrain: { ...t, heights: big.subarray(5, 5 + t.heights.length) } };
        expect(sameBytes(encodeBake(viewed, { terrainEncoding: enc }), bytes), name).toBe(true);
        const padded = new Uint8Array(bytes.length + 7);
        padded.set(bytes, 3);
        expect(plain(decodeBake(padded.subarray(3, 3 + bytes.length))), name).toEqual(plain(d));
      }
    }
  });

  it('keeps -0, NaN, infinities, denormals and any string, UTF-8 encoded', () => {
    const d = oddBake();
    const bytes = encodeBake(d);
    const back = decodeBake(bytes);
    expect(plain(back)).toEqual(plain(d));
    expect(back.level?.nav).toBeNull();
    expect(sameBytes(encodeBake(back), bytes)).toBe(true);
    // well-formed strings are standard UTF-8 in the string table
    for (const s of ['Córdova', '東キャンパス', '🏟️', 'pavé'])
      expect(indexOfBytes(bytes, new TextEncoder().encode(s)), s).toBeGreaterThan(0);
  });

  it('stores an empty world in its header alone', () => {
    const bounds = { min: { x: -40, y: 0, z: -30 }, max: { x: 40, y: 30, z: 30 } };
    const empty: BakeData = {
      bounds,
      groundY: 0,
      seaY: -1.6,
      quayX: 30,
      terrainMinY: -40,
      terrainMaxY: 40,
      groundSurface: null,
      grid: gridGeometryFor(bounds, []),
      boxes: [],
      terrain: null,
      level: null,
    };
    const bytes = encodeBake(empty);
    expect(bytes.length).toBe(BAKE_HEADER_BYTES);
    expect(encodingOf(bytes)).toBe(0);
    expect(plain(decodeBake(bytes))).toEqual(plain(empty));
    expect(Object.values(bakeCounts(empty))).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(loadBake(bytes).boxes).toEqual([]);
  });

  it('defaults to TERRAIN_Q16 when the terrain has its 16-bit range, else TERRAIN_DELTA', () => {
    const d = tinyBake();
    const t = d.terrain as BakeTerrain;
    const q16 = encodeBake(d);
    expect(encodingOf(q16)).toBe(TERRAIN_Q16);
    // a decoded TERRAIN_Q16 bake keeps its range, so it re-encodes as itself by default
    expect(sameBytes(encodeBake(decodeBake(q16)), q16)).toBe(true);
    expect(encodingOf(encodeBake({ ...d, terrain: { ...t, q16: null } }))).toBe(TERRAIN_DELTA);
    const { x0, z0, dx, dz, nx, nz, heights } = t;
    const noRange = { ...d, terrain: { x0, z0, dx, dz, nx, nz, heights } };
    expect(encodingOf(encodeBake(noRange))).toBe(TERRAIN_DELTA);
    expect(encodingOf(encodeBake(d, { terrainEncoding: TERRAIN_SHUFFLE }))).toBe(TERRAIN_SHUFFLE);
    expect(encodingOf(encodeBake({ ...d, terrain: null }))).toBe(0);
  });

  it('round-trips coarser terrain levels exactly in every terrain encoding', () => {
    const d = leveledBake();
    const t = d.terrain as BakeTerrain;
    const levels = t.levels as BakeTerrainLevel[];
    for (const [name, enc] of ENCODINGS) {
      const bytes = encodeBake(d, { terrainEncoding: enc });
      expect(view(bytes).getUint32(68, true), name).toBe(2);
      const back = decodeBake(bytes);
      expect(plain(back), name).toEqual(plain(d));
      expect(back.terrain?.blend, name).toBe(2.5);
      expect(back.terrain?.q16, name).toEqual(enc === TERRAIN_Q16 ? t.q16 : null);
      expect(
        back.terrain?.levels?.map((l) => l.q16),
        name,
      ).toEqual(levels.map((l) => (enc === TERRAIN_Q16 ? l.q16 : null)));
      expect(sameBytes(encodeBake(back, { terrainEncoding: enc }), bytes), name).toBe(true);
      // every grid's heights read through any view
      const viewed = levels.map((l) => {
        const big = new Float32Array(l.heights.length + 6);
        big.set(l.heights, 3);
        return { ...l, heights: big.subarray(3, 3 + l.heights.length) };
      });
      const v = { ...d, terrain: { ...t, levels: viewed } };
      expect(sameBytes(encodeBake(v, { terrainEncoding: enc }), bytes), name).toBe(true);
      // one grid stores neither levels nor the blend: the bytes of the grid alone
      const one = encodeBake({ ...d, terrain: { ...t, levels: [] } }, { terrainEncoding: enc });
      expect(view(one).getUint32(68, true), name).toBe(0);
      expect(sameBytes(one, encodeBake(tinyBake(), { terrainEncoding: enc })), name).toBe(true);
      expect(decodeBake(one).terrain?.blend, name).toBeUndefined();
      expect(decodeBake(one).terrain?.levels, name).toEqual([]);
    }
  });

  it('defaults to TERRAIN_Q16 only when every terrain grid has its 16-bit range', () => {
    const d = leveledBake();
    const t = d.terrain as BakeTerrain;
    const [ring, outer] = t.levels as [BakeTerrainLevel, BakeTerrainLevel];
    const q16 = encodeBake(d);
    expect(encodingOf(q16)).toBe(TERRAIN_Q16);
    expect(sameBytes(encodeBake(decodeBake(q16)), q16)).toBe(true);
    const noOuter = { ...d, terrain: { ...t, levels: [ring, { ...outer, q16: null }] } };
    expect(encodingOf(encodeBake(noOuter))).toBe(TERRAIN_DELTA);
    expect(encodingOf(encodeBake({ ...d, terrain: { ...t, q16: null } }))).toBe(TERRAIN_DELTA);
    expect(() => encodeBake(noOuter, { terrainEncoding: TERRAIN_Q16 })).toThrow(
      'bake: TERRAIN_Q16 needs terrain.levels[1].q16',
    );
  });

  it('TERRAIN_Q16 codes terrain.js 16-bit heights without exceptions, wrap-arounds included', () => {
    const heights = pixelTerrain(PIXEL_META, 5);
    const bytes = encodeBake(terrainOnly(PIXEL_META, heights), { terrainEncoding: TERRAIN_Q16 });
    expect(q16Exceptions(bytes)).toBe(0);
    const back = decodeBake(bytes).terrain as BakeTerrain;
    expect(Array.from(bitsOf(back.heights))).toEqual(Array.from(bitsOf(heights)));
    expect(back.q16).toEqual(Q16_RANGE);
  });

  it('TERRAIN_Q16 keeps flattened and non-finite nodes bit for bit in its exception table', () => {
    const heights = pixelTerrain(PIXEL_META, 6);
    const before = heights.slice();
    const terrain = terrainOf(PIXEL_META, heights);
    terrain.flattenPoly(
      [
        [-40, -35],
        [-20, -37],
        [-22, -20],
        [-38, -23],
      ],
      3.3,
    );
    terrain.flattenPoly(
      [
        [20, 10],
        [35, 12],
        [30, 25],
      ],
      -2.7,
      6,
    );
    const bits = bitsOf(heights);
    const was = bitsOf(before);
    let changed = 0;
    for (let i = 0; i < bits.length; i++) if (bits[i] !== was[i]) changed++;
    expect(changed).toBeGreaterThan(100);
    // NaN (plain, negative with a payload, signalling), -0, ±Infinity, 1e30, the smallest
    // denormal and the largest float, at the first node, the last node and in between
    const n = heights.length;
    const planted: [number, number][] = [
      [0, 0x7fc00000],
      [1, 0xffc12345],
      [77, 0x7f800001],
      [400, 0x80000000],
      [401, 0x7f800000],
      [402, 0xff800000],
      [900, 0x7149f2ca],
      [1000, 0x00000001],
      [n - 1, 0x7f7fffff],
    ];
    for (const [i, b] of planted) bits[i] = b;
    const data = terrainOnly(PIXEL_META, heights);
    const bytes = encodeBake(data);
    const exceptions = q16Exceptions(bytes);
    expect(exceptions).toBeGreaterThanOrEqual(planted.length);
    expect(exceptions).toBeLessThanOrEqual(changed + planted.length);
    const back = decodeBake(bytes).terrain as BakeTerrain;
    expect(Array.from(bitsOf(back.heights))).toEqual(Array.from(bits));
    const delta = encodeBake(data, { terrainEncoding: TERRAIN_DELTA });
    expect(gzipSync(bytes, { level: 9 }).length).toBeLessThan(gzipSync(delta, { level: 9 }).length);
  });

  it('counts what it stores', () => {
    const { world, data } = terrainBake();
    const level = data.level as BakeLevel;
    const nav = level.nav as BakeNav;
    const strings = new Set(['concrete']);
    for (const b of world.boxes) strings.add(b.surface).add(b.tag);
    for (const a of level.arenas) strings.add(a.id).add(a.label);
    const counts = {
      boxes: world.boxes.length,
      prisms: world.boxes.filter((b) => b.poly).length,
      polyCoords: world.boxes.reduce((s, b) => s + (b.poly ? b.poly.length : 0), 0),
      strings: strings.size,
      terrainNodes: 61 * 47,
      navCells: nav.w * nav.h,
      spawns: 9,
      arenas: 3,
    };
    expect(counts.prisms).toBeGreaterThan(5);
    expect(bakeCounts(data)).toEqual(counts);
    expect(bakeCounts(decodeBake(encodeBake(data)))).toEqual(counts);
    // the nodes of every terrain grid
    const leveled = leveledBake();
    expect(bakeCounts(leveled).terrainNodes).toBe(5 * 4 + 7 * 5 + 5 * 5);
    expect(bakeCounts(decodeBake(encodeBake(leveled)))).toEqual(bakeCounts(leveled));
  });
});

describe('bake decoder on bad input', () => {
  it('rejects a bad header', () => {
    const bytes = encodeBake(tinyBake());
    expect(() => decodeBake(new Uint8Array(0))).toThrow('bake: truncated header');
    expect(() => decodeBake(bytes.subarray(0, BAKE_HEADER_BYTES - 1))).toThrow(
      'bake: truncated header',
    );
    const magic = patched(bytes, (dv) => dv.setUint32(0, BAKE_MAGIC ^ 1, true));
    expect(() => decodeBake(magic)).toThrow('bake: not an FTCB file');
    const version = patched(bytes, (dv) => dv.setUint32(4, BAKE_VERSION + 1, true));
    expect(() => decodeBake(version)).toThrow(
      `bake: version ${BAKE_VERSION + 1}, expected ${BAKE_VERSION}`,
    );
    // a version 1 bake (one terrain grid; byte 68 reserved) is no longer read
    const v1 = patched(bytes, (dv) => dv.setUint32(4, 1, true));
    expect(() => decodeBake(v1)).toThrow(`bake: version 1, expected ${BAKE_VERSION}`);
    expect(() => decodeBake(patched(bytes, () => {}, 1))).toThrow('bake: 1 trailing bytes');
    const encoding = patched(bytes, (dv) => dv.setUint32(64, 7, true));
    expect(() => decodeBake(encoding)).toThrow('bake: unknown terrain encoding 7');
    const ground = patched(bytes, (dv) => dv.setUint32(60, 999, true));
    expect(() => decodeBake(ground)).toThrow('bake: bad string index 999');
    const noLevel = patched(bytes, (dv) => dv.setUint32(8, dv.getUint32(8, true) & ~2, true));
    expect(() => decodeBake(noLevel)).toThrow('bake: level data without level flag');
    // every count (boxes, prisms, coordinates, strings, spawns, arenas, terrain and nav sizes)
    for (let o = 12; o <= 48; o += 4) {
      const huge = patched(bytes, (dv) => dv.setUint32(o, 0xffffffff, true));
      expect(decodeError(huge), `count at byte ${o}`).toMatch(/^Error: bake: /);
    }
    // and the coarser terrain level count, with and without a terrain
    const flat = encodeBake({ ...tinyBake(), terrain: null });
    for (const b of [bytes, encodeBake(leveledBake()), flat]) {
      const huge = patched(b, (dv) => dv.setUint32(68, 0xffffffff, true));
      expect(decodeError(huge), 'level count').toMatch(/^Error: bake: /);
    }
    const orphan = patched(flat, (dv) => dv.setUint32(68, 1, true));
    expect(() => decodeBake(orphan)).toThrow('bake: terrain levels without terrain');
  });

  it('rejects bad strings', () => {
    const bytes = encodeBake(tinyBake());
    const s = sections(bytes);
    const surface = patched(bytes, (dv) => dv.setUint16(s.surfaces, 0xffff, true));
    expect(() => decodeBake(surface)).toThrow('bake: bad string index 65535');
    const tag = patched(bytes, (dv) => dv.setUint16(s.tags + 2, 0xfffe, true));
    expect(() => decodeBake(tag)).toThrow('bake: bad string index 65534');
    // a character cut short by its string's length: 'C' and the first byte of 'ó'
    const cordova = indexOfBytes(bytes, new TextEncoder().encode('Córdova'));
    const cut = patched(bytes, (dv) => dv.setUint16(cordova - 2, 2, true));
    expect(() => decodeBake(cut)).toThrow('bake: truncated string');
    // a four-byte sequence past U+10FFFF
    const emoji = indexOfBytes(bytes, new TextEncoder().encode('🏟'));
    const beyond = patched(bytes, (_, b) => {
      b[emoji] = 0xf7;
    });
    expect(() => decodeBake(beyond)).toThrow('bake: bad string');
  });

  it('rejects a broken prism table', () => {
    const bytes = encodeBake(tinyBake());
    const s = sections(bytes);
    // box 0 (plain) claims a prism: the real prisms after it run out of counts
    const extra = patched(bytes, (_, b) => {
      b[s.flags] = (b[s.flags] as number) | BOX_PRISM;
    });
    expect(() => decodeBake(extra)).toThrow('bake: bad prism table');
    // box 2 (a prism) does not: a count is left over
    const missing = patched(bytes, (_, b) => {
      b[s.flags + 2] = (b[s.flags + 2] as number) & ~BOX_PRISM;
    });
    expect(() => decodeBake(missing)).toThrow('bake: prism table mismatch');
    const long = patched(bytes, (dv) => dv.setUint32(s.prismCounts, 1e6, true));
    expect(() => decodeBake(long)).toThrow('bake: bad prism table');
  });

  it('rejects a broken TERRAIN_Q16 exception table', () => {
    const bytes = encodeBake(tinyBake(), { terrainEncoding: TERRAIN_Q16 });
    const nodes = 20;
    const head = sections(bytes).terrain;
    const count = head + 16;
    const gaps = head + 20 + 2 * nodes;
    expect(q16Exceptions(bytes)).toBe(3); // nodes 3, 11 and 19: gaps 3, 8, 8
    // a fourth gap reads the first value's bits: zero or not, it cannot follow node 19
    const more = patched(bytes, (dv) => dv.setUint32(count, 4, true));
    expect(() => decodeBake(more)).toThrow('bake: bad terrain exception table');
    const huge = patched(bytes, (dv) => dv.setUint32(count, 0xffffffff, true));
    expect(() => decodeBake(huge)).toThrow('bake: truncated');
    const tooMany = patched(bytes, (dv) => dv.setUint32(count, nodes + 1, true), 8 * (nodes - 2));
    expect(() => decodeBake(tooMany)).toThrow('bake: bad terrain exception table');
    for (const [k, gap] of [
      [1, 0], // the same node twice
      [0, nodes], // past the last node
      [2, nodes - 11], // just past it
      [2, 0xffffffff],
    ] as const) {
      const bad = patched(bytes, (dv) => dv.setUint32(gaps + 4 * k, gap, true));
      expect(() => decodeBake(bad), `gap ${k} = ${gap}`).toThrow(
        'bake: bad terrain exception table',
      );
    }
    const last = patched(bytes, (dv) => dv.setUint32(gaps + 8, nodes - 12, true));
    expect(decodeError(last)).toBe('');
  });

  it('rejects every truncation, in every terrain encoding', () => {
    const bad: string[] = [];
    for (const [what, d] of [
      ['one grid', tinyBake()],
      ['coarser levels', leveledBake()],
    ] as const)
      for (const [name, enc] of ENCODINGS) {
        const bytes = encodeBake(d, { terrainEncoding: enc });
        for (let n = 0; n < bytes.length; n++) {
          const err = decodeError(bytes.subarray(0, n));
          if (!/^Error: bake: /.test(err)) bad.push(`${what} ${name} ${n}/${bytes.length}: ${err}`);
        }
      }
    expect(bad.slice(0, 5)).toEqual([]);
  });

  it('fails on corrupt bytes with nothing but its own errors', () => {
    const rng = makeRng(77);
    const bad: string[] = [];
    let decoded = 0;
    for (const d of [tinyBake(), oddBake(), leveledBake()])
      for (const [name, enc] of ENCODINGS) {
        const bytes = encodeBake(d, { terrainEncoding: enc });
        for (let k = 0; k < 1500; k++) {
          const b = bytes.slice();
          for (let f = 1 + rng.int(3); f > 0; f--) {
            const i = rng.int(b.length);
            b[i] = (b[i] as number) ^ (1 + rng.int(255));
          }
          const err = decodeError(b);
          if (err === '') decoded++;
          else if (!/^Error: bake: /.test(err)) bad.push(`${name} ${k}: ${err}`);
        }
      }
    expect(bad.slice(0, 5)).toEqual([]);
    expect(decoded).toBeGreaterThan(100); // flipped numbers decode, as they should
  });
});

describe('bake encoder', () => {
  it('refuses data it cannot store', () => {
    const d = tinyBake();
    const t = d.terrain as BakeTerrain;
    const level = d.level as BakeLevel;
    const nav = level.nav as BakeNav;
    expect(() => encodeBake({ ...d, terrain: { ...t, nz: 5 } })).toThrow(
      'bake: terrain heights length mismatch',
    );
    expect(() => encodeBake({ ...d, level: { ...level, nav: { ...nav, w: 8 } } })).toThrow(
      'bake: nav blocked length mismatch',
    );
    for (const e of [3, -1, 0.5, Number.NaN])
      expect(() => encodeBake(d, { terrainEncoding: e })).toThrow(
        `bake: unknown terrain encoding ${e}`,
      );
    expect(() =>
      encodeBake({ ...d, terrain: { ...t, q16: null } }, { terrainEncoding: TERRAIN_Q16 }),
    ).toThrow('bake: TERRAIN_Q16 needs terrain.q16');
    // coarser levels: they need the blend, and each its own nx * nz heights
    const lv = leveledBake();
    const lt = lv.terrain as BakeTerrain;
    const [ring, outer] = lt.levels as [BakeTerrainLevel, BakeTerrainLevel];
    expect(() => encodeBake({ ...lv, terrain: { ...lt, blend: undefined } })).toThrow(
      'bake: terrain levels need terrain.blend',
    );
    expect(() =>
      encodeBake({ ...lv, terrain: { ...lt, levels: [{ ...ring, nz: ring.nz + 1 }, outer] } }),
    ).toThrow('bake: terrain.levels[0] heights length mismatch');
    expect(() =>
      encodeBake({ ...lv, terrain: { ...lt, levels: [ring, { ...outer, nx: 4 }] } }),
    ).toThrow('bake: terrain.levels[1] heights length mismatch');
    // strings: at most 0xffff UTF-8 bytes each, at most 0xffff of them
    const first = d.boxes[0] as BakeBox;
    const longest = '€'.repeat(21845); // 65535 bytes
    const ok = decodeBake(encodeBake({ ...d, boxes: [{ ...first, surface: longest }] }));
    expect(ok.boxes[0]?.surface).toBe(longest);
    expect(() => encodeBake({ ...d, boxes: [{ ...first, surface: `${longest}a` }] })).toThrow(
      'bake: string too long',
    );
    const many = Array.from({ length: 32768 }, (_, i) => ({
      ...first,
      surface: `s${i}`,
      tag: `t${i}`,
    }));
    expect(() => encodeBake({ ...d, boxes: many })).toThrow('bake: too many strings');
  });
});

describe('worlds loaded from a bake', () => {
  it.each(ENCODINGS)(
    'a terrain world (%s terrain) answers every query like the original',
    (_, enc) => {
      const { world, data } = terrainBake();
      const loaded = loadBake(encodeBake(data, { terrainEncoding: enc }));
      expect(loaded.level).toEqual(data.level);
      expect(loaded.gridGeometry()).toEqual(world.gridGeometry());
      const orig = mirrorWorld(world);
      expectClean(probe(loaded, orig, 70 + enc, 4_000, TERRAIN), 20_000);
      expectClean(walk(loaded, orig, 80 + enc, 20, 300, TERRAIN), 1_000);
    },
  );

  it.each(ENCODINGS)(
    'a world from a bake with coarser terrain levels (%s) samples like createTerrain',
    (_, enc) => {
      const d = leveledBake();
      const t = d.terrain as BakeTerrain;
      const levels = t.levels as BakeTerrainLevel[];
      const loaded = loadBake(encodeBake(d, { terrainEncoding: enc }));
      const port = loaded.terrain;
      if (!(port instanceof LeveledHeightfield)) throw new Error('not a LeveledHeightfield');
      expect([port.levels.length, port.blend]).toEqual([3, 2.5]);
      const orig = leveledTerrainOf(t, t.heights, {
        levels: levels.map((l) => ({ meta: l, heights: l.heights })),
      });
      // the finer grids' edges and `blend` inside them, and the outer grid's edges
      const xs = [-6, 8, -3.5, 5.5, -16, 14, -13.5, 11.5, -40, 40];
      const zs = [-5, 4, -2.5, 1.5, -14, 10, -11.5, 7.5, -38, 38];
      const rng = makeRng(60 + enc);
      const bad: string[] = [];
      let blended0 = 0;
      let blended1 = 0;
      const check = (x: number, z: number): void => {
        const a = port.heightAt(x, z);
        const b = orig.heightAt(x, z);
        if (!Object.is(a, b)) bad.push(`heightAt(${x}, ${z}): ${a} vs ${b}`);
        const e0 = port.levels[0]?.inset(x, z) as number;
        const e1 = port.levels[1]?.inset(x, z) as number;
        if (e0 > 0 && e0 < 2.5) blended0++;
        else if (!(e0 > 0) && e1 > 0 && e1 < 2.5) blended1++;
      };
      for (let i = 0; i < 20_000; i++)
        check(
          rng.chance(0.2) ? rng.pick(xs) : rng.range(-50, 50),
          rng.chance(0.2) ? rng.pick(zs) : rng.range(-45, 45),
        );
      for (const x of xs) for (const z of zs) check(x, z);
      for (const [x, z] of [
        [Number.NaN, 0],
        [0, Number.NaN],
        [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
        [-1e9, 1e9],
      ] as const)
        check(x, z);
      expect(bad.slice(0, 5)).toEqual([]);
      // points blended from each finer grid into the next
      expect(blended0).toBeGreaterThan(100);
      expect(blended1).toBeGreaterThan(100);
    },
  );

  it('random worlds with and without a ground surface answer like the original', () => {
    for (const [seed, surface] of [
      [3, null],
      [7, 'asphalt'],
    ] as const) {
      const world = randomWorld(seed);
      const data = bakeDataFrom(world);
      expect(data.groundSurface).toBe(surface);
      const loaded = loadBake(encodeBake(data));
      expect([loaded.terrain, loaded.level]).toEqual([null, null]);
      expectClean(probe(loaded, mirrorWorld(world), seed * 13, 3_000, RANDOM), 15_000);
    }
  });

  it('the harbour world keeps its boxes and grid, and answers like the original', () => {
    const h = harbourWorld();
    // a bake has one ground surface and the harbour's depends on x: bake a copy with one
    const world = createWorld({ groundSurfaceAt: () => 'concrete' });
    for (const b of h.boxes)
      world.insertBox({ ...b, min: { ...b.min }, max: { ...b.max }, stamp: 0 });
    const loaded = loadBake(encodeBake(bakeDataFrom(world)));
    expect(loaded.boxes.map(boxPlain)).toEqual(h.boxes.map(boxPlain));
    expect(loaded.gridGeometry()).toEqual(h.gridGeometry());
    expect([loaded.groundY, loaded.seaY, loaded.quayX]).toEqual([h.groundY, h.seaY, h.quayX]);
    expectClean(probe(loaded, mirrorWorld(world), 91, 4_000, HARBOUR), 20_000);
  });

  it('worldFromBake refuses a bake whose grid comes out different', () => {
    const d = decodeBake(encodeBake(tinyBake()));
    expect(worldFromBake(d).level).toEqual(d.level);
    expect(() => worldFromBake({ ...d, grid: { ...d.grid, w: d.grid.w + 1 } })).toThrow(
      /^bake: grid geometry .* differs from the recorded/,
    );
    expect(() => worldFromBake({ ...d, grid: { ...d.grid, x0: d.grid.x0 - 1 } })).toThrow(
      /^bake: grid geometry/,
    );
  });

  it('navWalkable answers like modes/nav.js isWalkable, before and after a round trip', () => {
    const { nav, data } = terrainBake();
    const baked = (data.level as BakeLevel).nav as BakeNav;
    const decoded = (decodeBake(encodeBake(data)).level as BakeLevel).nav as BakeNav;
    const g = nav._grid();
    expect([baked.w, baked.h, baked.cell]).toEqual([g.w, g.h, g.cell]);
    const rng = makeRng(101);
    const odd = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1e300, 1e300];
    const coord = (lo: number, cells: number): number => {
      const k = rng.int(10);
      if (k === 0) return rng.pick(odd);
      if (k < 4) return lo + rng.int(cells + 1) * g.cell; // on a cell boundary
      return rng.range(lo - 5, lo + cells * g.cell + 5);
    };
    const bad: string[] = [];
    let open = 0;
    for (let i = 0; i < 20_000; i++) {
      const x = coord(g.minX, g.w);
      const z = coord(g.minZ, g.h);
      const want = nav.isWalkable(x, z);
      if (want) open++;
      if (navWalkable(baked, x, z) !== want || navWalkable(decoded, x, z) !== want)
        bad.push(`(${x}, ${z}): nav.js ${want}`);
    }
    expect(bad.slice(0, 5)).toEqual([]);
    expect(open).toBeGreaterThan(2_000);
    expect(open).toBeLessThan(18_000);
  });
});

describe('the committed campus bake', () => {
  const dir = join(import.meta.dirname, '..', '..', '..', 'saltline', 'public', 'campus', 'hifi');

  it('matches collision.json, re-encodes to the same bytes and loads', () => {
    const gz = readFileSync(join(dir, 'collision.bin.gz'));
    const meta = JSON.parse(readFileSync(join(dir, 'collision.json'), 'utf8')) as {
      format: string;
      version: number;
      sha256: string;
      terrainEncoding: string;
      counts: Record<string, number>;
      sizes: { raw: number; gz: number };
    };
    const raw = gunzipSync(gz);
    expect(createHash('sha256').update(raw).digest('hex')).toBe(meta.sha256);
    expect({ raw: raw.length, gz: gz.length }).toEqual(meta.sizes);
    expect([meta.format, meta.version]).toEqual(['FTCB', BAKE_VERSION]);
    const enc = encodingOf(raw);
    expect(ENCODINGS.find(([, e]) => e === enc)?.[0]).toBe(meta.terrainEncoding);
    const data = decodeBake(raw);
    expect(bakeCounts(data)).toEqual(meta.counts);
    expect(sameBytes(encodeBake(data, { terrainEncoding: enc }), raw)).toBe(true);
    const world = worldFromBake(data);
    expect(world.boxes.length).toBe(meta.counts.boxes);
    expect(world.level?.nav?.blocked.length).toBe(meta.counts.navCells);
  });
});
