import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { BAKE_VERSION, createRayHit } from '@folktown/sim/saltline';
import { afterEach, describe, expect, it } from 'vitest';
import { buildCollisionWorld, CollisionWorldError, loadCollisionWorld } from '../src/world.ts';
import {
  type BakeDir,
  makeSyntheticBake,
  packBake,
  syntheticBakeData,
  writeBakeDir,
  writeSyntheticBakeDir,
} from './helpers/synthetic-bake.ts';

const dirs: BakeDir[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) d.cleanup();
});

function track<T extends BakeDir>(d: T): T {
  dirs.push(d);
  return d;
}

function withMeta(edit: (meta: Record<string, unknown>) => void): string {
  const bake = makeSyntheticBake();
  const meta = structuredClone(bake.meta);
  edit(meta);
  return track(writeBakeDir({ gz: bake.gz, metaText: JSON.stringify(meta) })).dir;
}

function expectError(dir: string, pattern: RegExp): void {
  let caught: unknown;
  try {
    loadCollisionWorld(dir);
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeInstanceOf(CollisionWorldError);
  expect((caught as Error).message).toMatch(pattern);
}

describe('loadCollisionWorld', () => {
  it('loads a synthetic bake and reports its hash, counts and level', () => {
    const d = track(writeSyntheticBakeDir());
    const loaded = loadCollisionWorld(d.dir);
    expect(loaded.hash).toBe(d.bake.hash);
    expect(loaded.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(loaded.version).toBe(BAKE_VERSION);
    expect(loaded.counts.boxes).toBe(d.bake.data.boxes.length);
    expect(loaded.counts.arenas).toBe(3);
    expect(loaded.level.arenas.filter((a) => a.usable).map((a) => a.id)).toEqual(['quad', 'mall']);
    expect(loaded.level.spawns).toHaveLength(16);
    expect(loaded.rawBytes).toBe(d.bake.raw.length);
    expect(loaded.gzBytes).toBe(d.bake.gz.length);
    expect(loaded.dir).toBe(d.dir);

    const w = loaded.world;
    expect(w.level).toBe(loaded.level);
    expect(w.groundHeight(0, 0)).toBe(0);
    expect(w.groundHeight(52, 52)).toBe(8); // on the building roof
    const hit = w.raycast({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 100, createRayHit());
    expect(hit?.dist).toBeCloseTo(14, 6); // the cover wall at x = 14
  });

  it('loads a bake without terrain', () => {
    const d = track(writeSyntheticBakeDir({ terrain: false }));
    expect(loadCollisionWorld(d.dir).world.terrain).toBeNull();
  });

  it('hashes the uncompressed bytes, whatever the gzip level', () => {
    const bake = makeSyntheticBake();
    const gz = new Uint8Array(gzipSync(bake.raw, { level: 1 }));
    expect(Buffer.from(gz).equals(Buffer.from(bake.gz))).toBe(false);
    expect(buildCollisionWorld(gz, bake.metaText).hash).toBe(bake.hash);
  });

  it('fails clearly when the files are missing', () => {
    expectError(track(writeBakeDir({})).dir, /cannot read .*collision\.json/);
    const bake = makeSyntheticBake();
    expectError(
      track(writeBakeDir({ metaText: bake.metaText })).dir,
      /cannot read .*collision\.bin\.gz/,
    );
  });

  it('rejects a hash mismatch', () => {
    const dir = withMeta((m) => {
      m.sha256 = '0'.repeat(64);
    });
    expectError(dir, /SHA-256 [0-9a-f]{64} but collision\.json says 0{64}/);
  });

  it('rejects files from different bakes', () => {
    const a = makeSyntheticBake();
    const b = makeSyntheticBake({
      boxes: [
        {
          min: { x: -60, y: 0, z: -60 },
          max: { x: -58, y: 2, z: -58 },
          surface: 'wood',
          tag: 'crate',
          noNav: false,
          hitOnly: false,
          playerOnly: false,
        },
      ],
    });
    expectError(track(writeBakeDir({ gz: b.gz, metaText: a.metaText })).dir, /different bakes/);
  });

  it('rejects a corrupt gzip stream', () => {
    const bake = makeSyntheticBake();
    const gz = bake.gz.slice(0, bake.gz.length >> 1);
    expectError(track(writeBakeDir({ gz, metaText: bake.metaText })).dir, /not valid gzip/);
  });

  it('rejects a bad collision.json', () => {
    const bake = makeSyntheticBake();
    expectError(track(writeBakeDir({ gz: bake.gz, metaText: '{nope' })).dir, /not valid JSON/);
    expectError(
      withMeta((m) => {
        m.version = BAKE_VERSION + 1;
      }),
      new RegExp(`bake version ${BAKE_VERSION + 1}, this server reads ${BAKE_VERSION}`),
    );
    expectError(
      withMeta((m) => {
        m.format = 'GLB';
      }),
      /format is "GLB"/,
    );
    expectError(
      withMeta((m) => {
        m.sha256 = 'ABC';
      }),
      /64 lowercase hex/,
    );
    expectError(
      withMeta((m) => {
        delete (m.counts as Record<string, unknown>).navCells;
      }),
      /counts\.navCells/,
    );
    expectError(
      withMeta((m) => {
        m.sizes = {};
      }),
      /sizes\.raw/,
    );
  });

  it('rejects a size or count mismatch', () => {
    expectError(
      withMeta((m) => {
        (m.sizes as { raw: number }).raw += 1;
      }),
      /unpacks to \d+ bytes/,
    );
    expectError(
      withMeta((m) => {
        (m.counts as { boxes: number }).boxes += 1;
      }),
      /holds 4 boxes but collision\.json says 5/,
    );
  });

  it('ignores sizes.gz (gzip output varies by zlib build)', () => {
    const dir = withMeta((m) => {
      (m.sizes as { gz: number }).gz = 1;
    });
    expect(loadCollisionWorld(dir).gzBytes).toBeGreaterThan(1);
  });

  it('rejects bytes that do not decode, even with a matching hash', () => {
    const good = makeSyntheticBake();
    const bad = packBake(good.data, good.raw.slice(0, good.raw.length - 7));
    expectError(
      track(writeBakeDir({ gz: bad.gz, metaText: bad.metaText })).dir,
      /does not decode: bake: (truncated|trailing)/,
    );
  });

  it('rejects a bake without a playable level, never falling back to a flat world', () => {
    const noLevel = packBake(syntheticBakeData({ level: null }));
    expectError(
      track(writeBakeDir({ gz: noLevel.gz, metaText: noLevel.metaText })).dir,
      /no level data/,
    );
    const noArena = makeSyntheticBake({
      arenas: [{ id: 'swamp', label: 'Swamp', x: 0, z: 0, radius: 110, usable: false }],
    });
    expectError(
      track(writeBakeDir({ gz: noArena.gz, metaText: noArena.metaText })).dir,
      /no usable arena/,
    );
    const noSpawns = makeSyntheticBake({ spawns: [] });
    expectError(
      track(writeBakeDir({ gz: noSpawns.gz, metaText: noSpawns.metaText })).dir,
      /no spawn points/,
    );
  });

  it('rejects a usable arena whose id cannot go on the wire', () => {
    const arena = { label: 'Bad', x: 0, z: 0, radius: 110 };
    const bad = makeSyntheticBake({ arenas: [{ ...arena, id: 'Bad_Id', usable: true }] });
    expectError(
      track(writeBakeDir({ gz: bad.gz, metaText: bad.metaText })).dir,
      /arena id "Bad_Id" is not 1–32 of a-z, 0-9 and -/,
    );
    // An arena nobody plays in may keep any id.
    const unused = makeSyntheticBake({
      arenas: [
        { ...arena, id: 'Bad_Id', usable: false },
        { ...arena, id: 'quad', usable: true },
      ],
    });
    expect(buildCollisionWorld(unused.gz, unused.metaText).level.arenas).toHaveLength(2);
  });
});

const REAL = fileURLToPath(new URL('../../saltline/public/campus/hifi/', import.meta.url));
const hasReal =
  existsSync(join(REAL, 'collision.bin.gz')) && existsSync(join(REAL, 'collision.json'));

describe.skipIf(!hasReal)('the committed campus bake', () => {
  it('loads and verifies', () => {
    const loaded = loadCollisionWorld(REAL);
    expect(loaded.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(loaded.world.terrain).not.toBeNull();
    expect(loaded.level.arenas.some((a) => a.usable)).toBe(true);
    expect(loaded.counts.boxes).toBeGreaterThan(100);
  });
});
