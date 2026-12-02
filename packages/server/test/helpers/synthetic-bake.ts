/**
 * Synthetic collision bakes for server tests: a flat, walled 400 m square with cover boxes, a nav
 * grid, spawn points and arenas, encoded with the real FTCB encoder and written the way
 * tools/net/collision-bake.mjs writes collision.bin.gz and collision.json.
 */

import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import {
  BAKE_VERSION,
  type BakeArena,
  type BakeBox,
  type BakeData,
  type BakeSpawn,
  bakeCounts,
  encodeBake,
  gridGeometryFor,
} from '@folktown/sim/saltline';

export const SYNTH_HALF = 200;
export const SYNTH_HEIGHT = 60;

export interface SyntheticBakeOptions {
  /** Include a flat terrain heightfield at y 0 (the real bake always has one). Default true. */
  terrain?: boolean;
  /** Replace the level entirely (null = no level). */
  level?: BakeData['level'];
  arenas?: BakeArena[];
  spawns?: BakeSpawn[];
  /** Extra boxes on top of the default cover. */
  boxes?: BakeBox[];
}

export interface SyntheticBake {
  data: BakeData;
  raw: Uint8Array;
  gz: Uint8Array;
  hash: string;
  meta: Record<string, unknown>;
  metaText: string;
}

function box(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  tag = 'wall',
): BakeBox {
  return {
    min: { x: x0, y: y0, z: z0 },
    max: { x: x1, y: y1, z: z1 },
    surface: 'concrete',
    tag,
    noNav: false,
    bulletOnly: false,
    playerOnly: false,
  };
}

/** Cover well away from the arena centres and the spawn ring. */
export const SYNTH_COVER: readonly BakeBox[] = [
  box(14, 0, -6, 16, 3, 6),
  box(-16, 0, -6, -14, 3, 6),
  box(-4, 0, 40, 4, 1.2, 42, 'crate'),
  box(50, 0, 50, 58, 8, 58, 'building'),
];

/** 16 spawns on a 30 m ring around the origin, facing the centre. */
export function ringSpawns(n = 16, r = 30, cx = 0, cz = 0): BakeSpawn[] {
  const out: BakeSpawn[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = cx + Math.sin(a) * r;
    const z = cz + Math.cos(a) * r;
    out.push({ x, z, yaw: Math.atan2(-(cx - x), -(cz - z)) });
  }
  return out;
}

export const SYNTH_ARENAS: readonly BakeArena[] = [
  { id: 'quad', label: 'Quad', x: 0, z: 0, radius: 110, usable: true },
  { id: 'mall', label: 'Mall', x: 40, z: -40, radius: 110, usable: true },
  { id: 'swamp', label: 'Swamp', x: -150, z: 150, radius: 110, usable: false },
];

export function syntheticBakeData(opts: SyntheticBakeOptions = {}): BakeData {
  const bounds = {
    min: { x: -SYNTH_HALF, y: 0, z: -SYNTH_HALF },
    max: { x: SYNTH_HALF, y: SYNTH_HEIGHT, z: SYNTH_HALF },
  };
  const boxes = [...SYNTH_COVER, ...(opts.boxes ?? [])];
  const cell = 2;
  const w = (SYNTH_HALF * 2) / cell;
  const blocked = new Uint8Array(w * w);
  for (const b of boxes) {
    const cx0 = Math.max(0, Math.floor((b.min.x + SYNTH_HALF) / cell));
    const cx1 = Math.min(w - 1, Math.floor((b.max.x + SYNTH_HALF) / cell));
    const cz0 = Math.max(0, Math.floor((b.min.z + SYNTH_HALF) / cell));
    const cz1 = Math.min(w - 1, Math.floor((b.max.z + SYNTH_HALF) / cell));
    for (let z = cz0; z <= cz1; z++) for (let x = cx0; x <= cx1; x++) blocked[z * w + x] = 1;
  }
  const n = (SYNTH_HALF * 2) / 4 + 1;
  const level: BakeData['level'] =
    opts.level !== undefined
      ? opts.level
      : {
          nav: {
            minX: -SYNTH_HALF,
            minZ: -SYNTH_HALF,
            cell,
            w,
            h: w,
            blocked,
            zone: { minX: -SYNTH_HALF, minZ: -SYNTH_HALF, maxX: SYNTH_HALF, maxZ: SYNTH_HALF },
          },
          spawns: opts.spawns ?? ringSpawns(),
          arenas: (opts.arenas ?? SYNTH_ARENAS).map((a) => ({ ...a })),
        };
  return {
    bounds,
    groundY: 0,
    seaY: -1.6,
    quayX: 10_000,
    terrainMinY: 0,
    terrainMaxY: 0,
    groundSurface: 'grass',
    grid: gridGeometryFor(bounds, boxes),
    boxes,
    terrain:
      opts.terrain === false
        ? null
        : {
            x0: -SYNTH_HALF,
            z0: -SYNTH_HALF,
            dx: 4,
            dz: 4,
            nx: n,
            nz: n,
            heights: new Float32Array(n * n),
          },
    level,
  };
}

/** Encodes, gzips and describes a bake exactly as the bake tool does. */
export function makeSyntheticBake(opts: SyntheticBakeOptions = {}): SyntheticBake {
  const data = syntheticBakeData(opts);
  return packBake(data);
}

export function packBake(data: BakeData, raw = encodeBake(data)): SyntheticBake {
  const gz = new Uint8Array(gzipSync(raw));
  const hash = createHash('sha256').update(raw).digest('hex');
  const meta: Record<string, unknown> = {
    format: 'FTCB',
    version: BAKE_VERSION,
    sha256: hash,
    terrainEncoding: 'shuffle',
    counts: { ...bakeCounts(data) },
    sizes: { raw: raw.length, gz: gz.length },
  };
  return { data, raw, gz, hash, meta, metaText: `${JSON.stringify(meta, null, 2)}\n` };
}

export interface BakeDir {
  dir: string;
  cleanup(): void;
}

/** Writes collision.bin.gz and collision.json (either may be omitted) into a fresh temp dir. */
export function writeBakeDir(files: { gz?: Uint8Array; metaText?: string }): BakeDir {
  const dir = mkdtempSync(join(tmpdir(), 'folktown-bake-'));
  if (files.gz) writeFileSync(join(dir, 'collision.bin.gz'), files.gz);
  if (files.metaText !== undefined) writeFileSync(join(dir, 'collision.json'), files.metaText);
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

/** A temp dir holding a valid synthetic bake. */
export function writeSyntheticBakeDir(
  opts: SyntheticBakeOptions = {},
): BakeDir & { bake: SyntheticBake } {
  const bake = makeSyntheticBake(opts);
  return { ...writeBakeDir({ gz: bake.gz, metaText: bake.metaText }), bake };
}
