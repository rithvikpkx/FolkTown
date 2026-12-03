// The FTCB collision bake: the binary format of collision.bin (gzipped on disk as
// collision.bin.gz). One encoder and one decoder, shared by the browser exporter
// (packages/saltline/src/net/bake-export.js), the bake tool (tools/net/collision-bake.mjs) and
// loadBake() in world.ts. Everything is little-endian; numbers keep their exact f64 (boxes,
// prisms, bounds) or f32 (terrain nodes, which are Float32 in the live game) bit patterns.
//
// Layout: a fixed header (magic 'FTCB', version, counts, bounds, world constants, grid and
// terrain geometry, nav origin), then these sections in order:
//   strings     u16 byte length + UTF-8 bytes, each
//   boxes       six f64 columns (min.x, min.y, min.z, max.x, max.y, max.z), then u16 surface
//               string index, u16 tag string index and u8 flags (BOX_*) per box
//   prisms      u32 coordinate count per prism (in box order), then all footprints as f64
//   terrain     nx*nz nodes in the encoding named at header byte 64 (TERRAIN_*): Float32 bit
//               patterns byte-shuffled (byte plane 0 of every node, then plane 1, …), optionally
//               delta-coded first; or 16-bit height codes plus an exception table (TERRAIN_Q16).
//               When the u32 at header byte 68 counts coarser terrain levels: the blend as f64,
//               then per level its geometry (f64 x0, z0, dx, dz, u32 nx, nz) and its nodes in the
//               same encoding
//   nav         w*h blocked bits, LSB first
//   spawns      x, z, yaw (NaN when the spawn has none) as f64, each
//   arenas      u16 id, u16 label, u8 usable, then x, z, radius as f64 columns
import type { Vec3 } from './types.ts';

/** 'FTCB' read as a little-endian u32. */
export const BAKE_MAGIC = 0x42435446;
/** 2: coarser terrain levels (the whole-campus map's 2 m grid inside a 12 m ring). */
export const BAKE_VERSION = 2;
export const BAKE_HEADER_BYTES = 264;

export const BOX_NO_NAV = 1;
/** BakeBox `hitOnly` (the original's `bulletOnly`). */
export const BOX_HIT_ONLY = 2;
export const BOX_PLAYER_ONLY = 4;
export const BOX_PRISM = 8;

/** Terrain node encodings. */
export const TERRAIN_SHUFFLE = 0;
/** Each node's bit pattern minus the previous node's (mod 2^32), then shuffled. */
export const TERRAIN_DELTA = 1;
/**
 * Each node as the 16-bit code that terrain.q16's range maps to its exact Float32 height
 * (terrain.js decodeRG16), less a guess from its left, upper and upper-left neighbours, zigzagged
 * and split into a low-byte and a high-byte plane. Nodes no code reproduces bit for bit (the
 * flattened ones and any non-finite ones) follow as an exception table of raw bit patterns.
 * Section: f64 minY, f64 maxY, u32 exception count E, the two planes, E u32 index gaps (the first
 * index, then the distance to the previous one), E u32 bit patterns.
 */
export const TERRAIN_Q16 = 2;

/** The largest 16-bit height code: code c stands for minY + c * (maxY - minY) / Q16_MAX. */
const Q16_MAX = 65535;

const HAS_TERRAIN = 1;
const HAS_LEVEL = 2;
const HAS_NAV = 4;
const HAS_GROUND_SURFACE = 8;

/**
 * A box as the port holds it (world.ts `Box`; three's Vector3 fits `Vec3`). bake-export.js maps the
 * live world's boxes onto it: their `bulletOnly` is `hitOnly` here.
 */
export interface BakeBox {
  min: Vec3;
  max: Vec3;
  surface: string;
  tag: string;
  noNav: boolean;
  /** Stops rays but not movement (the original's `bulletOnly`). */
  hitOnly: boolean;
  playerOnly: boolean;
  /** Flat [x0, z0, x1, z1, …] prism footprint; absent or null for a plain box. */
  poly?: ArrayLike<number> | null;
}

/** One regular terrain grid: node (i, j) is at (x0 + i * dx, z0 + j * dz). */
export interface BakeTerrainLevel {
  x0: number;
  z0: number;
  dx: number;
  dz: number;
  nx: number;
  nz: number;
  /** Row-major, nz rows of nx nodes: terrain.js `grids[k].H` after every flattening. */
  heights: Float32Array;
  /**
   * The range the heights were decoded from (terrain.json minY/maxY), which TERRAIN_Q16 needs;
   * decodeBake sets it for TERRAIN_Q16 bakes and leaves it null otherwise.
   */
  q16?: BakeQ16 | null;
}

/**
 * The terrain (campus/terrain.js createTerrain): its finest grid, and any coarser grids under it.
 * Outside a finer grid the next coarser one answers, blended (smoothstep) into it over `blend`
 * metres inside the finer grid's edge.
 */
export interface BakeTerrain extends BakeTerrainLevel {
  /** The coarser grids, finest first (terrain.js `grids.slice(1)`); absent or empty for one grid. */
  levels?: readonly BakeTerrainLevel[];
  /** terrain.js `meta.blend || 60`; needed with coarser levels, ignored without them. */
  blend?: number;
}

/** terrain.js decodeRG16: 16-bit code c is the height minY + c * (maxY - minY) / 65535. */
export interface BakeQ16 {
  minY: number;
  maxY: number;
}

export interface BakeZone {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

/** The campus nav grid (modes/nav.js `_grid()`), plus the zone bounds its lattice() walks. */
export interface BakeNav {
  minX: number;
  minZ: number;
  cell: number;
  w: number;
  h: number;
  /** 1 = blocked, row-major (h rows of w cells). */
  blocked: Uint8Array;
  zone: BakeZone;
}

export interface BakeSpawn {
  x: number;
  z: number;
  /** NaN when the spawn point has no heading. */
  yaw: number;
}

export interface BakeArena {
  id: string;
  label: string;
  x: number;
  z: number;
  radius: number;
  /** Kept by arena.js `createArenas` (enough walkable ground around the centre). */
  usable: boolean;
}

export interface BakeLevel {
  nav: BakeNav | null;
  spawns: BakeSpawn[];
  arenas: BakeArena[];
}

export interface BakeGrid {
  x0: number;
  z0: number;
  w: number;
  h: number;
}

export interface BakeData {
  bounds: { min: Vec3; max: Vec3 };
  groundY: number;
  seaY: number;
  quayX: number;
  terrainMinY: number;
  terrainMaxY: number;
  /** What the level's groundSurfaceAt always returns; null when the level has none. */
  groundSurface: string | null;
  /** The live grid's geometry (world.ts gridGeometryFor); loadBake checks it comes out the same. */
  grid: BakeGrid;
  boxes: readonly BakeBox[];
  terrain: BakeTerrain | null;
  level: BakeLevel | null;
}

export interface BakeCounts {
  boxes: number;
  prisms: number;
  polyCoords: number;
  strings: number;
  terrainNodes: number;
  navCells: number;
  spawns: number;
  arenas: number;
}

export interface EncodeOptions {
  /**
   * A TERRAIN_* value, for every terrain level; TERRAIN_Q16 when every level has a q16 range,
   * else TERRAIN_DELTA.
   */
  terrainEncoding?: number;
}

/** Every grid of a terrain, finest first. */
function terrainGrids(t: BakeTerrain): BakeTerrainLevel[] {
  return t.levels?.length ? [t, ...t.levels] : [t];
}

export function bakeCounts(data: BakeData): BakeCounts {
  let prisms = 0;
  let polyCoords = 0;
  for (const b of data.boxes) {
    if (b.poly) {
      prisms++;
      polyCoords += b.poly.length;
    }
  }
  let terrainNodes = 0;
  if (data.terrain) for (const g of terrainGrids(data.terrain)) terrainNodes += g.nx * g.nz;
  return {
    boxes: data.boxes.length,
    prisms,
    polyCoords,
    strings: collectStrings(data).length,
    terrainNodes,
    navCells: data.level?.nav ? data.level.nav.w * data.level.nav.h : 0,
    spawns: data.level ? data.level.spawns.length : 0,
    arenas: data.level ? data.level.arenas.length : 0,
  };
}

/** True when (x, z) lies on an open nav cell (modes/nav.js `isWalkable`). */
export function navWalkable(nav: BakeNav, x: number, z: number): boolean {
  const cx = Math.floor((x - nav.minX) / nav.cell);
  const cz = Math.floor((z - nav.minZ) / nav.cell);
  const i = cx < 0 || cz < 0 || cx >= nav.w || cz >= nav.h ? -1 : cz * nav.w + cx;
  return i >= 0 && !nav.blocked[i];
}

function collectStrings(data: BakeData): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  const add = (s: string): void => {
    if (!seen.has(s)) {
      seen.add(s);
      list.push(s);
    }
  };
  for (const b of data.boxes) {
    add(b.surface);
    add(b.tag);
  }
  if (data.groundSurface !== null) add(data.groundSurface);
  if (data.level)
    for (const a of data.level.arenas) {
      add(a.id);
      add(a.label);
    }
  return list;
}

function utf8Encode(s: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d < 0xe000) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else
      out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

function utf8Decode(b: Uint8Array, start: number, end: number): string {
  let s = '';
  let i = start;
  const at = (k: number): number => {
    if (k >= end) throw new Error('bake: truncated string');
    return b[k] as number;
  };
  while (i < end) {
    const c = at(i++);
    let cp: number;
    if (c < 0x80) cp = c;
    else if (c < 0xe0) cp = ((c & 31) << 6) | (at(i++) & 63);
    else if (c < 0xf0) {
      cp = ((c & 15) << 12) | ((at(i) & 63) << 6) | (at(i + 1) & 63);
      i += 2;
    } else {
      cp = ((c & 7) << 18) | ((at(i) & 63) << 12) | ((at(i + 1) & 63) << 6) | (at(i + 2) & 63);
      if (cp > 0x10ffff) throw new Error('bake: bad string');
      i += 3;
    }
    s += String.fromCodePoint(cp);
  }
  return s;
}

/** TERRAIN_Q16's guess for code i from the codes before it: left + up - up-left (gradient). */
function q16Predict(codes: Uint16Array, i: number, nx: number): number {
  const x = i % nx;
  if (i < nx) return x === 0 ? 0 : (codes[i - 1] as number);
  if (x === 0) return codes[i - nx] as number;
  return (codes[i - 1] as number) + (codes[i - nx] as number) - (codes[i - nx - 1] as number);
}

/** The TERRAIN_Q16 node section of one grid (layout at TERRAIN_Q16); `what` names it in errors. */
function encodeQ16(t: BakeTerrainLevel, nodes: number, what: string): Uint8Array {
  const range = t.q16;
  if (!range) throw new Error(`bake: TERRAIN_Q16 needs ${what}.q16 (the 16-bit height range)`);
  const minY = range.minY;
  const span = (range.maxY - minY) / Q16_MAX;
  const heights = t.heights;
  const bits = new Uint32Array(heights.buffer, heights.byteOffset, nodes);
  const one = new Float32Array(1);
  const oneBits = new Uint32Array(one.buffer);
  const codes = new Uint16Array(nodes);
  const exceptions: number[] = [];
  for (let i = 0; i < nodes; i++) {
    let c = Math.round(((heights[i] as number) - minY) / span);
    if (!(c >= 0)) c = 0;
    else if (c > Q16_MAX) c = Q16_MAX;
    codes[i] = c;
    // the decoder computes exactly this; a non-finite result goes to the exception table too,
    // since a NaN produced by arithmetic need not have the same bits on every machine
    one[0] = minY + c * span;
    if (oneBits[0] !== bits[i] || !Number.isFinite(one[0])) exceptions.push(i);
  }
  const n = exceptions.length;
  const out = new Uint8Array(20 + 2 * nodes + 8 * n);
  const dv = new DataView(out.buffer);
  dv.setFloat64(0, minY, true);
  dv.setFloat64(8, range.maxY, true);
  dv.setUint32(16, n, true);
  for (let i = 0; i < nodes; i++) {
    const r = ((codes[i] as number) - q16Predict(codes, i, t.nx)) & 0xffff;
    const z = r < 0x8000 ? r * 2 : (0x10000 - r) * 2 - 1;
    out[20 + i] = z & 255;
    out[20 + nodes + i] = z >>> 8;
  }
  let o = 20 + 2 * nodes;
  let prev = 0;
  for (const i of exceptions) {
    dv.setUint32(o, i - prev, true);
    o += 4;
    prev = i;
  }
  for (const i of exceptions) {
    dv.setUint32(o, bits[i] as number, true);
    o += 4;
  }
  return out;
}

/** Reads the TERRAIN_Q16 section at byte `o`; returns the heights, the range and the end offset. */
function decodeQ16(
  bytes: Uint8Array,
  dv: DataView,
  o: number,
  nx: number,
  nodes: number,
): { heights: Float32Array; range: BakeQ16; end: number } {
  if (o + 20 > bytes.length) throw new Error('bake: truncated');
  const minY = dv.getFloat64(o, true);
  const maxY = dv.getFloat64(o + 8, true);
  const n = dv.getUint32(o + 16, true);
  const end = o + 20 + 2 * nodes + 8 * n;
  if (end > bytes.length) throw new Error('bake: truncated');
  if (n > nodes) throw new Error('bake: bad terrain exception table');
  const span = (maxY - minY) / Q16_MAX;
  const codes = new Uint16Array(nodes);
  const heights = new Float32Array(nodes);
  const lo = o + 20;
  const hi = lo + nodes;
  for (let i = 0; i < nodes; i++) {
    const z = (bytes[lo + i] as number) | ((bytes[hi + i] as number) << 8);
    const c = (q16Predict(codes, i, nx) + (z & 1 ? -((z + 1) >>> 1) : z >>> 1)) & 0xffff;
    codes[i] = c;
    heights[i] = minY + c * span;
  }
  const bits = new Uint32Array(heights.buffer);
  const gaps = hi + nodes;
  const values = gaps + 4 * n;
  let index = 0;
  for (let k = 0; k < n; k++) {
    const gap = dv.getUint32(gaps + 4 * k, true);
    if (k > 0 && gap === 0) throw new Error('bake: bad terrain exception table');
    index += gap;
    if (index >= nodes) throw new Error('bake: bad terrain exception table');
    bits[index] = dv.getUint32(values + 4 * k, true);
  }
  return { heights, range: { minY, maxY }, end };
}

/** One grid's node section in `encoding` (layout at TERRAIN_*); `what` names the grid in errors. */
function encodeNodes(g: BakeTerrainLevel, encoding: number, what: string): Uint8Array {
  const nodes = g.nx * g.nz;
  if (g.heights.length !== nodes) throw new Error(`bake: ${what} heights length mismatch`);
  if (encoding === TERRAIN_Q16) return encodeQ16(g, nodes, what);
  const out = new Uint8Array(4 * nodes);
  const bits = new Uint32Array(g.heights.buffer, g.heights.byteOffset, nodes);
  let prev = 0;
  for (let i = 0; i < nodes; i++) {
    const cur = bits[i] as number;
    const v = encoding === TERRAIN_DELTA ? (cur - prev) >>> 0 : cur;
    prev = cur;
    out[i] = v & 255;
    out[nodes + i] = (v >>> 8) & 255;
    out[2 * nodes + i] = (v >>> 16) & 255;
    out[3 * nodes + i] = v >>> 24;
  }
  return out;
}

/** Reads one grid's node section at byte `o`; returns its heights, q16 range and end offset. */
function decodeNodes(
  bytes: Uint8Array,
  dv: DataView,
  o: number,
  encoding: number,
  nx: number,
  nz: number,
): { heights: Float32Array; q16: BakeQ16 | null; end: number } {
  const nodes = nx * nz;
  if (encoding === TERRAIN_Q16) {
    const q = decodeQ16(bytes, dv, o, nx, nodes);
    return { heights: q.heights, q16: q.range, end: q.end };
  }
  if (encoding !== TERRAIN_SHUFFLE && encoding !== TERRAIN_DELTA)
    throw new Error(`bake: unknown terrain encoding ${encoding}`);
  if (o + nodes * 4 > bytes.length) throw new Error('bake: truncated');
  const heights = new Float32Array(nodes);
  const bits = new Uint32Array(heights.buffer);
  let prev = 0;
  for (let i = 0; i < nodes; i++) {
    const v =
      ((bytes[o + i] as number) |
        ((bytes[o + nodes + i] as number) << 8) |
        ((bytes[o + 2 * nodes + i] as number) << 16) |
        ((bytes[o + 3 * nodes + i] as number) << 24)) >>>
      0;
    prev = encoding === TERRAIN_DELTA ? (prev + v) >>> 0 : v;
    bits[i] = prev;
  }
  return { heights, q16: null, end: o + nodes * 4 };
}

/** Bytes of a coarser terrain level's geometry: f64 x0, z0, dx, dz, u32 nx, nz. */
const LEVEL_HEAD_BYTES = 40;

/** Serialises a world description to FTCB bytes (deterministic: same data, same bytes). */
export function encodeBake(data: BakeData, opts: EncodeOptions = {}): Uint8Array {
  const t = data.terrain;
  const grids = t ? terrainGrids(t) : [];
  const terrainEncoding =
    opts.terrainEncoding ??
    (grids.length > 0 && grids.every((g) => g.q16) ? TERRAIN_Q16 : TERRAIN_DELTA);
  if (
    terrainEncoding !== TERRAIN_SHUFFLE &&
    terrainEncoding !== TERRAIN_DELTA &&
    terrainEncoding !== TERRAIN_Q16
  )
    throw new Error(`bake: unknown terrain encoding ${terrainEncoding}`);
  const strings = collectStrings(data);
  if (strings.length > 0xffff) throw new Error('bake: too many strings');
  const index = new Map<string, number>();
  const encoded: number[][] = [];
  for (let i = 0; i < strings.length; i++) {
    const s = strings[i] as string;
    index.set(s, i);
    const bytes = utf8Encode(s);
    if (bytes.length > 0xffff) throw new Error('bake: string too long');
    encoded.push(bytes);
  }
  const boxes = data.boxes;
  const nBox = boxes.length;
  let nPrism = 0;
  let nCoord = 0;
  for (const b of boxes)
    if (b.poly) {
      nPrism++;
      nCoord += b.poly.length;
    }
  const levels = t?.levels ?? [];
  const level = data.level;
  const nav = level ? level.nav : null;
  const cells = nav ? nav.w * nav.h : 0;
  if (nav && nav.blocked.length !== cells) throw new Error('bake: nav blocked length mismatch');
  const spawns = level ? level.spawns : [];
  const arenas = level ? level.arenas : [];
  const blend = t?.blend;
  if (levels.length > 0 && typeof blend !== 'number')
    throw new Error('bake: terrain levels need terrain.blend');
  const terrainSections = grids.map((g, k) =>
    encodeNodes(g, terrainEncoding, k === 0 ? 'terrain' : `terrain.levels[${k - 1}]`),
  );

  let size = BAKE_HEADER_BYTES;
  for (const e of encoded) size += 2 + e.length;
  size += nBox * (48 + 2 + 2 + 1) + nPrism * 4 + nCoord * 8;
  for (const s of terrainSections) size += s.length;
  if (levels.length > 0) size += 8 + LEVEL_HEAD_BYTES * levels.length;
  size += Math.ceil(cells / 8) + spawns.length * 24 + arenas.length * 29;

  const out = new Uint8Array(size);
  const dv = new DataView(out.buffer);
  let flags = 0;
  if (t) flags |= HAS_TERRAIN;
  if (level) flags |= HAS_LEVEL;
  if (nav) flags |= HAS_NAV;
  if (data.groundSurface !== null) flags |= HAS_GROUND_SURFACE;
  const u32 = (o: number, v: number): void => dv.setUint32(o, v, true);
  const f64 = (o: number, v: number): void => dv.setFloat64(o, v, true);
  u32(0, BAKE_MAGIC);
  u32(4, BAKE_VERSION);
  u32(8, flags);
  u32(12, nBox);
  u32(16, nPrism);
  u32(20, nCoord);
  u32(24, strings.length);
  u32(28, spawns.length);
  u32(32, arenas.length);
  u32(36, t ? t.nx : 0);
  u32(40, t ? t.nz : 0);
  u32(44, nav ? nav.w : 0);
  u32(48, nav ? nav.h : 0);
  u32(52, data.grid.w);
  u32(56, data.grid.h);
  u32(60, data.groundSurface !== null ? (index.get(data.groundSurface) as number) : 0xffffffff);
  u32(64, t ? terrainEncoding : 0);
  u32(68, levels.length);
  const bmin = data.bounds.min;
  const bmax = data.bounds.max;
  f64(72, bmin.x);
  f64(80, bmin.y);
  f64(88, bmin.z);
  f64(96, bmax.x);
  f64(104, bmax.y);
  f64(112, bmax.z);
  f64(120, data.groundY);
  f64(128, data.seaY);
  f64(136, data.quayX);
  f64(144, data.terrainMinY);
  f64(152, data.terrainMaxY);
  f64(160, data.grid.x0);
  f64(168, data.grid.z0);
  f64(176, t ? t.x0 : 0);
  f64(184, t ? t.z0 : 0);
  f64(192, t ? t.dx : 0);
  f64(200, t ? t.dz : 0);
  f64(208, nav ? nav.minX : 0);
  f64(216, nav ? nav.minZ : 0);
  f64(224, nav ? nav.cell : 0);
  f64(232, nav ? nav.zone.minX : 0);
  f64(240, nav ? nav.zone.minZ : 0);
  f64(248, nav ? nav.zone.maxX : 0);
  f64(256, nav ? nav.zone.maxZ : 0);

  let o = BAKE_HEADER_BYTES;
  for (const e of encoded) {
    dv.setUint16(o, e.length, true);
    out.set(e, o + 2);
    o += 2 + e.length;
  }
  for (let c = 0; c < 6; c++) {
    for (let i = 0; i < nBox; i++) {
      const b = boxes[i] as BakeBox;
      const v = c < 3 ? b.min : b.max;
      f64(o, c % 3 === 0 ? v.x : c % 3 === 1 ? v.y : v.z);
      o += 8;
    }
  }
  for (let i = 0; i < nBox; i++) {
    dv.setUint16(o, index.get((boxes[i] as BakeBox).surface) as number, true);
    o += 2;
  }
  for (let i = 0; i < nBox; i++) {
    dv.setUint16(o, index.get((boxes[i] as BakeBox).tag) as number, true);
    o += 2;
  }
  for (let i = 0; i < nBox; i++) {
    const b = boxes[i] as BakeBox;
    out[o++] =
      (b.noNav ? BOX_NO_NAV : 0) |
      (b.hitOnly ? BOX_HIT_ONLY : 0) |
      (b.playerOnly ? BOX_PLAYER_ONLY : 0) |
      (b.poly ? BOX_PRISM : 0);
  }
  for (const b of boxes)
    if (b.poly) {
      u32(o, b.poly.length);
      o += 4;
    }
  for (const b of boxes)
    if (b.poly)
      for (let i = 0; i < b.poly.length; i++) {
        f64(o, b.poly[i] as number);
        o += 8;
      }
  for (let k = 0; k < terrainSections.length; k++) {
    if (k === 1) {
      f64(o, blend as number);
      o += 8;
    }
    if (k > 0) {
      const g = levels[k - 1] as BakeTerrainLevel;
      f64(o, g.x0);
      f64(o + 8, g.z0);
      f64(o + 16, g.dx);
      f64(o + 24, g.dz);
      u32(o + 32, g.nx);
      u32(o + 36, g.nz);
      o += LEVEL_HEAD_BYTES;
    }
    const s = terrainSections[k] as Uint8Array;
    out.set(s, o);
    o += s.length;
  }
  if (nav) {
    const blocked = nav.blocked;
    for (let i = 0; i < cells; i++)
      if (blocked[i]) out[o + (i >> 3)] = (out[o + (i >> 3)] as number) | (1 << (i & 7));
    o += Math.ceil(cells / 8);
  }
  for (const s of spawns) {
    f64(o, s.x);
    f64(o + 8, s.z);
    f64(o + 16, s.yaw);
    o += 24;
  }
  for (const a of arenas) {
    dv.setUint16(o, index.get(a.id) as number, true);
    o += 2;
  }
  for (const a of arenas) {
    dv.setUint16(o, index.get(a.label) as number, true);
    o += 2;
  }
  for (const a of arenas) out[o++] = a.usable ? 1 : 0;
  for (const a of arenas) {
    f64(o, a.x);
    o += 8;
  }
  for (const a of arenas) {
    f64(o, a.z);
    o += 8;
  }
  for (const a of arenas) {
    f64(o, a.radius);
    o += 8;
  }
  if (o !== size) throw new Error(`bake: wrote ${o} bytes, expected ${size}`);
  return out;
}

/** Parses FTCB bytes (already gunzipped). Throws on a bad magic, version or length. */
export function decodeBake(bytes: Uint8Array): BakeData {
  if (bytes.length < BAKE_HEADER_BYTES) throw new Error('bake: truncated header');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u32 = (o: number): number => dv.getUint32(o, true);
  const f64 = (o: number): number => dv.getFloat64(o, true);
  if (u32(0) !== BAKE_MAGIC) throw new Error('bake: not an FTCB file');
  const version = u32(4);
  if (version !== BAKE_VERSION)
    throw new Error(`bake: version ${version}, expected ${BAKE_VERSION}`);
  const flags = u32(8);
  const nBox = u32(12);
  const nPrism = u32(16);
  const nCoord = u32(20);
  const nString = u32(24);
  const nSpawn = u32(28);
  const nArena = u32(32);
  const tnx = u32(36);
  const tnz = u32(40);
  const navW = u32(44);
  const navH = u32(48);
  const grid: BakeGrid = { x0: f64(160), z0: f64(168), w: u32(52), h: u32(56) };
  const groundIdx = u32(60);
  const terrainEncoding = u32(64);
  const nLevels = u32(68);
  if (nLevels > 0 && !(flags & HAS_TERRAIN))
    throw new Error('bake: terrain levels without terrain');

  let o = BAKE_HEADER_BYTES;
  const need = (n: number): void => {
    if (o + n > bytes.length) throw new Error('bake: truncated');
  };
  const strings: string[] = [];
  for (let i = 0; i < nString; i++) {
    need(2);
    const len = dv.getUint16(o, true);
    need(2 + len);
    strings.push(utf8Decode(bytes, o + 2, o + 2 + len));
    o += 2 + len;
  }
  const str = (i: number): string => {
    const s = strings[i];
    if (s === undefined) throw new Error(`bake: bad string index ${i}`);
    return s;
  };

  need(nBox * 53 + nPrism * 4 + nCoord * 8);
  const cols = new Float64Array(nBox * 6);
  for (let i = 0; i < nBox * 6; i++) cols[i] = f64(o + i * 8);
  o += nBox * 48;
  const surfaceAt = o;
  const tagAt = o + nBox * 2;
  const flagAt = o + nBox * 4;
  o += nBox * 5;
  const counts: number[] = [];
  for (let i = 0; i < nPrism; i++) counts.push(u32(o + i * 4));
  o += nPrism * 4;
  const coords = new Float64Array(nCoord);
  for (let i = 0; i < nCoord; i++) coords[i] = f64(o + i * 8);
  o += nCoord * 8;
  const boxes: BakeBox[] = [];
  let prism = 0;
  let coord = 0;
  for (let i = 0; i < nBox; i++) {
    const f = bytes[flagAt + i] as number;
    let poly: Float64Array | null = null;
    if (f & BOX_PRISM) {
      const n = counts[prism++];
      if (n === undefined || coord + n > nCoord) throw new Error('bake: bad prism table');
      poly = coords.subarray(coord, coord + n);
      coord += n;
    }
    boxes.push({
      min: { x: cols[i] as number, y: cols[nBox + i] as number, z: cols[2 * nBox + i] as number },
      max: {
        x: cols[3 * nBox + i] as number,
        y: cols[4 * nBox + i] as number,
        z: cols[5 * nBox + i] as number,
      },
      surface: str(dv.getUint16(surfaceAt + i * 2, true)),
      tag: str(dv.getUint16(tagAt + i * 2, true)),
      noNav: (f & BOX_NO_NAV) !== 0,
      hitOnly: (f & BOX_HIT_ONLY) !== 0,
      playerOnly: (f & BOX_PLAYER_ONLY) !== 0,
      poly,
    });
  }
  if (prism !== nPrism || coord !== nCoord) throw new Error('bake: prism table mismatch');

  let terrain: BakeTerrain | null = null;
  if (flags & HAS_TERRAIN) {
    const top = decodeNodes(bytes, dv, o, terrainEncoding, tnx, tnz);
    o = top.end;
    const levels: BakeTerrainLevel[] = [];
    terrain = {
      x0: f64(176),
      z0: f64(184),
      dx: f64(192),
      dz: f64(200),
      nx: tnx,
      nz: tnz,
      heights: top.heights,
      q16: top.q16,
      levels,
    };
    if (nLevels > 0) {
      need(8 + LEVEL_HEAD_BYTES * nLevels);
      terrain.blend = f64(o);
      o += 8;
      for (let k = 0; k < nLevels; k++) {
        need(LEVEL_HEAD_BYTES);
        const nx = u32(o + 32);
        const nz = u32(o + 36);
        const g = decodeNodes(bytes, dv, o + LEVEL_HEAD_BYTES, terrainEncoding, nx, nz);
        levels.push({
          x0: f64(o),
          z0: f64(o + 8),
          dx: f64(o + 16),
          dz: f64(o + 24),
          nx,
          nz,
          heights: g.heights,
          q16: g.q16,
        });
        o = g.end;
      }
    }
  }

  let level: BakeLevel | null = null;
  if (flags & HAS_LEVEL) {
    let nav: BakeNav | null = null;
    if (flags & HAS_NAV) {
      const cells = navW * navH;
      const nb = Math.ceil(cells / 8);
      need(nb);
      const blocked = new Uint8Array(cells);
      for (let i = 0; i < cells; i++) blocked[i] = ((bytes[o + (i >> 3)] as number) >> (i & 7)) & 1;
      o += nb;
      nav = {
        minX: f64(208),
        minZ: f64(216),
        cell: f64(224),
        w: navW,
        h: navH,
        blocked,
        zone: { minX: f64(232), minZ: f64(240), maxX: f64(248), maxZ: f64(256) },
      };
    }
    need(nSpawn * 24 + nArena * 29);
    const spawns: BakeSpawn[] = [];
    for (let i = 0; i < nSpawn; i++) {
      spawns.push({ x: f64(o), z: f64(o + 8), yaw: f64(o + 16) });
      o += 24;
    }
    const arenas: BakeArena[] = [];
    const ids = o;
    const labels = o + nArena * 2;
    const usable = o + nArena * 4;
    const xs = o + nArena * 5;
    for (let i = 0; i < nArena; i++)
      arenas.push({
        id: str(dv.getUint16(ids + i * 2, true)),
        label: str(dv.getUint16(labels + i * 2, true)),
        x: f64(xs + i * 8),
        z: f64(xs + nArena * 8 + i * 8),
        radius: f64(xs + nArena * 16 + i * 8),
        usable: bytes[usable + i] === 1,
      });
    o += nArena * 29;
    level = { nav, spawns, arenas };
  } else if (nSpawn || nArena || flags & HAS_NAV)
    throw new Error('bake: level data without level flag');
  if (o !== bytes.length) throw new Error(`bake: ${bytes.length - o} trailing bytes`);

  return {
    bounds: {
      min: { x: f64(72), y: f64(80), z: f64(88) },
      max: { x: f64(96), y: f64(104), z: f64(112) },
    },
    groundY: f64(120),
    seaY: f64(128),
    quayX: f64(136),
    terrainMinY: f64(144),
    terrainMaxY: f64(152),
    groundSurface: flags & HAS_GROUND_SURFACE ? str(groundIdx) : null,
    grid,
    boxes,
    terrain,
    level,
  };
}
