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
//   terrain     nx*nz Float32 bit patterns, byte-shuffled (byte plane 0 of every node, then
//               plane 1, …), optionally delta-coded first (TERRAIN_DELTA)
//   nav         w*h blocked bits, LSB first
//   spawns      x, z, yaw (NaN when the spawn has none) as f64, each
//   arenas      u16 id, u16 label, u8 usable, then x, z, radius as f64 columns
import type { Vec3 } from './types.ts';

/** 'FTCB' read as a little-endian u32. */
export const BAKE_MAGIC = 0x42435446;
export const BAKE_VERSION = 1;
export const BAKE_HEADER_BYTES = 264;

export const BOX_NO_NAV = 1;
export const BOX_BULLET_ONLY = 2;
export const BOX_PLAYER_ONLY = 4;
export const BOX_PRISM = 8;

/** Terrain node encodings. */
export const TERRAIN_SHUFFLE = 0;
/** Each node's bit pattern minus the previous node's (mod 2^32), then shuffled. */
export const TERRAIN_DELTA = 1;

const HAS_TERRAIN = 1;
const HAS_LEVEL = 2;
const HAS_NAV = 4;
const HAS_GROUND_SURFACE = 8;

/** A box as both the live world and the port hold it (three's Vector3 fits `Vec3`). */
export interface BakeBox {
  min: Vec3;
  max: Vec3;
  surface: string;
  tag: string;
  noNav: boolean;
  bulletOnly: boolean;
  playerOnly: boolean;
  /** Flat [x0, z0, x1, z1, …] prism footprint; absent or null for a plain box. */
  poly?: ArrayLike<number> | null;
}

export interface BakeTerrain {
  x0: number;
  z0: number;
  dx: number;
  dz: number;
  nx: number;
  nz: number;
  /** Row-major, nz rows of nx nodes: terrain.js `heights` after every flattening. */
  heights: Float32Array;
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
  terrainEncoding?: number;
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
  return {
    boxes: data.boxes.length,
    prisms,
    polyCoords,
    strings: collectStrings(data).length,
    terrainNodes: data.terrain ? data.terrain.nx * data.terrain.nz : 0,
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
      out.push(
        0xf0 | (c >> 18),
        0x80 | ((c >> 12) & 63),
        0x80 | ((c >> 6) & 63),
        0x80 | (c & 63),
      );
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
      i += 3;
    }
    s += String.fromCodePoint(cp);
  }
  return s;
}

/** Serialises a world description to FTCB bytes (deterministic: same data, same bytes). */
export function encodeBake(data: BakeData, opts: EncodeOptions = {}): Uint8Array {
  const terrainEncoding = opts.terrainEncoding ?? TERRAIN_DELTA;
  if (terrainEncoding !== TERRAIN_SHUFFLE && terrainEncoding !== TERRAIN_DELTA)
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
  const t = data.terrain;
  const nodes = t ? t.nx * t.nz : 0;
  if (t && t.heights.length !== nodes) throw new Error('bake: terrain heights length mismatch');
  const level = data.level;
  const nav = level ? level.nav : null;
  const cells = nav ? nav.w * nav.h : 0;
  if (nav && nav.blocked.length !== cells) throw new Error('bake: nav blocked length mismatch');
  const spawns = level ? level.spawns : [];
  const arenas = level ? level.arenas : [];

  let size = BAKE_HEADER_BYTES;
  for (const e of encoded) size += 2 + e.length;
  size += nBox * (48 + 2 + 2 + 1) + nPrism * 4 + nCoord * 8;
  size += nodes * 4 + Math.ceil(cells / 8) + spawns.length * 24 + arenas.length * 29;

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
  u32(68, 0);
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
      (b.bulletOnly ? BOX_BULLET_ONLY : 0) |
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
  if (t) {
    const bits = new Uint32Array(t.heights.buffer, t.heights.byteOffset, nodes);
    let prev = 0;
    for (let i = 0; i < nodes; i++) {
      const cur = bits[i] as number;
      const v = terrainEncoding === TERRAIN_DELTA ? (cur - prev) >>> 0 : cur;
      prev = cur;
      out[o + i] = v & 255;
      out[o + nodes + i] = (v >>> 8) & 255;
      out[o + 2 * nodes + i] = (v >>> 16) & 255;
      out[o + 3 * nodes + i] = v >>> 24;
    }
    o += 4 * nodes;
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
  if (version !== BAKE_VERSION) throw new Error(`bake: version ${version}, expected ${BAKE_VERSION}`);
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
      bulletOnly: (f & BOX_BULLET_ONLY) !== 0,
      playerOnly: (f & BOX_PLAYER_ONLY) !== 0,
      poly,
    });
  }
  if (prism !== nPrism || coord !== nCoord) throw new Error('bake: prism table mismatch');

  let terrain: BakeTerrain | null = null;
  if (flags & HAS_TERRAIN) {
    const nodes = tnx * tnz;
    need(nodes * 4);
    if (terrainEncoding !== TERRAIN_SHUFFLE && terrainEncoding !== TERRAIN_DELTA)
      throw new Error(`bake: unknown terrain encoding ${terrainEncoding}`);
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
      prev = terrainEncoding === TERRAIN_DELTA ? (prev + v) >>> 0 : v;
      bits[i] = prev;
    }
    o += nodes * 4;
    terrain = { x0: f64(176), z0: f64(184), dx: f64(192), dz: f64(200), nx: tnx, nz: tnz, heights };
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
  } else if (nSpawn || nArena || flags & HAS_NAV) throw new Error('bake: level data without level flag');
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
