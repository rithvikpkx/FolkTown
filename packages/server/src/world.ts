/**
 * Loads the collision bake once at startup and builds the World that every room shares read-only.
 *
 * `collision.json` and `collision.bin.gz` (written by tools/net/collision-bake.mjs) are checked
 * against each other: format, version, the SHA-256 of the uncompressed bytes, their size, the
 * record counts, and a playable level (nav, spawns, a usable arena). Anything wrong throws a
 * `CollisionWorldError`; there is no fallback to a flat world.
 *
 * Rooms must treat the World as read-only: never add or remove boxes or touch `bounds`, and pass
 * their own out-objects to queries (the defaults are shared per World).
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import {
  BAKE_VERSION,
  type BakeCounts,
  type BakeData,
  type BakeLevel,
  bakeCounts,
  decodeBake,
  type World,
  worldFromBake,
} from '@folktown/sim/saltline';

export const COLLISION_BAKE_FILE = 'collision.bin.gz';
export const COLLISION_META_FILE = 'collision.json';

/** The world hash: 64 lowercase hex digits. */
const HASH_RE = /^[0-9a-f]{64}$/;

const COUNT_KEYS: readonly (keyof BakeCounts)[] = [
  'boxes',
  'prisms',
  'polyCoords',
  'strings',
  'terrainNodes',
  'navCells',
  'spawns',
  'arenas',
];

export interface LoadedWorld {
  world: World;
  /**
   * Lowercase hex SHA-256 of the uncompressed bake, the same as collision.json's `sha256`.
   * A client's hello must carry it in `world`, otherwise the socket closes with 4003.
   */
  hash: string;
  version: number;
  counts: BakeCounts;
  /** The level the bake carries (never null here): nav, spawns and arenas. */
  level: BakeLevel;
  /** Uncompressed and gzipped sizes in bytes. */
  rawBytes: number;
  gzBytes: number;
  /** Absolute directory the files were read from. */
  dir: string;
}

/** Collision files missing, corrupt or inconsistent. The server must not start. */
export class CollisionWorldError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'CollisionWorldError';
  }
}

/** collision.json as written by the bake tool. */
interface CollisionMeta {
  format: string;
  version: number;
  sha256: string;
  terrainEncoding: string;
  counts: BakeCounts;
  sizes: { raw: number; gz: number };
}

/**
 * Reads, verifies and builds the shared collision world from `dir`, which holds
 * `collision.json` and `collision.bin.gz`. Synchronous: call it once before listening.
 */
export function loadCollisionWorld(dir: string): LoadedWorld {
  const abs = resolve(dir);
  const metaPath = join(abs, COLLISION_META_FILE);
  const bakePath = join(abs, COLLISION_BAKE_FILE);
  const meta = parseMeta(readText(metaPath), metaPath);
  const gz = readBytes(bakePath);
  return buildCollisionWorld(gz, meta, abs);
}

/**
 * Verifies gzipped bake bytes against their parsed-or-raw collision.json text and builds the
 * World. Exposed for tests and tools that hold the bytes already.
 */
export function buildCollisionWorld(
  gz: Uint8Array,
  metaJson: string | CollisionMeta,
  dir = '',
): LoadedWorld {
  const meta = typeof metaJson === 'string' ? parseMeta(metaJson, COLLISION_META_FILE) : metaJson;
  let raw: Uint8Array;
  try {
    raw = gunzipSync(gz);
  } catch (err) {
    throw new CollisionWorldError(
      `${COLLISION_BAKE_FILE} is not valid gzip (${errText(err)}); re-run pnpm net:bake`,
      { cause: err },
    );
  }
  if (raw.length !== meta.sizes.raw) {
    throw new CollisionWorldError(
      `${COLLISION_BAKE_FILE} unpacks to ${raw.length} bytes but ${COLLISION_META_FILE} says ` +
        `${meta.sizes.raw}; the two files are from different bakes`,
    );
  }
  const hash = createHash('sha256').update(raw).digest('hex');
  if (hash !== meta.sha256) {
    throw new CollisionWorldError(
      `${COLLISION_BAKE_FILE} has SHA-256 ${hash} but ${COLLISION_META_FILE} says ${meta.sha256}; ` +
        'the two files are from different bakes or one is damaged',
    );
  }
  let data: BakeData;
  try {
    data = decodeBake(raw);
  } catch (err) {
    throw new CollisionWorldError(`${COLLISION_BAKE_FILE} does not decode: ${errText(err)}`, {
      cause: err,
    });
  }
  const counts = bakeCounts(data);
  for (const key of COUNT_KEYS) {
    if (counts[key] !== meta.counts[key]) {
      throw new CollisionWorldError(
        `${COLLISION_BAKE_FILE} holds ${counts[key]} ${key} but ${COLLISION_META_FILE} says ` +
          `${meta.counts[key]}`,
      );
    }
  }
  const level = checkLevel(data.level);
  let world: World;
  try {
    world = worldFromBake(data);
  } catch (err) {
    throw new CollisionWorldError(`${COLLISION_BAKE_FILE} does not build: ${errText(err)}`, {
      cause: err,
    });
  }
  return {
    world,
    hash,
    version: meta.version,
    counts,
    level,
    rawBytes: raw.length,
    gzBytes: gz.length,
    dir,
  };
}

/** The wire's arena id (`MatchInfo.arena`): the match message must carry it unchanged. */
const ARENA_ID = /^[a-z0-9-]{1,32}$/;

/** A room needs nav, spawn points and at least one usable arena, with ids the wire can carry. */
function checkLevel(level: BakeLevel | null): BakeLevel {
  if (!level) throw new CollisionWorldError(`${COLLISION_BAKE_FILE} carries no level data`);
  if (!level.nav) throw new CollisionWorldError(`${COLLISION_BAKE_FILE} carries no nav grid`);
  if (level.spawns.length === 0) {
    throw new CollisionWorldError(`${COLLISION_BAKE_FILE} carries no spawn points`);
  }
  if (!level.arenas.some((a) => a.usable)) {
    throw new CollisionWorldError(`${COLLISION_BAKE_FILE} carries no usable arena`);
  }
  for (const a of level.arenas) {
    if (a.usable && !ARENA_ID.test(a.id)) {
      throw new CollisionWorldError(
        `${COLLISION_BAKE_FILE}: arena id ${JSON.stringify(a.id)} is not 1–32 of a-z, 0-9 and -`,
      );
    }
  }
  return level;
}

function parseMeta(text: string, path: string): CollisionMeta {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch (err) {
    throw new CollisionWorldError(`${path} is not valid JSON (${errText(err)})`, { cause: err });
  }
  const bad = (what: string): CollisionWorldError =>
    new CollisionWorldError(`${path}: ${what}; re-run pnpm net:bake`);
  if (!isRecord(v)) throw bad('expected a JSON object');
  if (v.format !== 'FTCB') throw bad(`format is ${JSON.stringify(v.format)}, expected "FTCB"`);
  if (v.version !== BAKE_VERSION) {
    throw bad(`bake version ${JSON.stringify(v.version)}, this server reads ${BAKE_VERSION}`);
  }
  if (typeof v.sha256 !== 'string' || !HASH_RE.test(v.sha256)) {
    throw bad('sha256 must be 64 lowercase hex digits');
  }
  const counts = v.counts;
  if (!isRecord(counts)) throw bad('counts missing');
  for (const key of COUNT_KEYS) {
    if (!isCount(counts[key])) throw bad(`counts.${key} missing or not a whole number`);
  }
  const sizes = v.sizes;
  if (!isRecord(sizes) || !isCount(sizes.raw)) throw bad('sizes.raw missing');
  return {
    format: v.format,
    version: v.version,
    sha256: v.sha256,
    terrainEncoding: typeof v.terrainEncoding === 'string' ? v.terrainEncoding : '',
    counts: counts as unknown as BakeCounts,
    // sizes.gz is informative only: gzip output varies with the zlib build.
    sizes: { raw: sizes.raw, gz: isCount(sizes.gz) ? sizes.gz : 0 },
  };
}

function readText(path: string): string {
  try {
    return readFileSync(path, 'utf8');
  } catch (err) {
    throw new CollisionWorldError(`cannot read ${path} (${errText(err)}); set COLLISION_DIR`, {
      cause: err,
    });
  }
}

function readBytes(path: string): Uint8Array {
  try {
    return readFileSync(path);
  } catch (err) {
    throw new CollisionWorldError(`cannot read ${path} (${errText(err)}); set COLLISION_DIR`, {
      cause: err,
    });
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isCount(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0;
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
