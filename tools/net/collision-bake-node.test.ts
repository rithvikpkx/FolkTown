import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decodeBake, encodeBake } from '../../packages/sim/src/saltline/bake.ts';
// @ts-expect-error plain ESM module
import {
  BakeFailure,
  compareDecodedBakesCrossLibm,
  parseBakeNodeArgs,
} from './collision-bake-node.mjs';

const CLI = path.resolve(__dirname, 'collision-bake-node.mjs');
const COMMITTED_DIR = path.resolve(__dirname, '../../packages/saltline/public/campus/hifi');

describe('collision-bake-node unit checks', () => {
  it('parses CLI options and rejects invalid flags', () => {
    const opts = parseBakeNodeArgs([
      '--check',
      '--strict-bytes',
      '--once',
      '--no-build',
      '--probes=2000',
      '--walks=50',
      '--seed=42',
      '--out-dir=/tmp/out',
    ]);
    expect(opts).toMatchObject({
      check: true,
      strictBytes: true,
      once: true,
      probes: 2000,
      walks: 50,
      seed: 42,
      outDir: '/tmp/out',
    });
    expect(() => parseBakeNodeArgs(['--probes=-1'])).toThrow(BakeFailure);
    expect(() => parseBakeNodeArgs(['--bogus'])).toThrow(BakeFailure);
  });

  it('accepts sub-picometre libm float rounding in compareDecodedBakesCrossLibm while rejecting real geometry changes', () => {
    const base = {
      bounds: { min: { x: -10, y: -5, z: -10 }, max: { x: 10, y: 20, z: 10 } },
      groundY: 0,
      seaY: -300,
      quayX: 1e9,
      terrainMinY: -5,
      terrainMaxY: 15,
      groundSurface: 'concrete',
      grid: { x0: -10, z0: -10, w: 4, h: 4 },
      boxes: [
        {
          min: { x: 0, y: 0, z: 0 },
          max: { x: 4, y: 9.363685766704652, z: 4 },
          surface: 'concrete',
          tag: '',
          noNav: true,
          hitOnly: false,
          playerOnly: false,
          poly: new Float64Array([0, 0, 4, 0, 4, 4, 0, 4]),
        },
      ],
      terrain: null,
      level: null,
    };
    const decodedA = decodeBake(encodeBake(base));
    const tinyRoofLibm = structuredClone(base);
    tinyRoofLibm.boxes[0].max.y = 9.363685766704641;
    const decodedB = decodeBake(encodeBake(tinyRoofLibm));
    const okRes = compareDecodedBakesCrossLibm(decodedA, decodedB);
    expect(okRes.ok).toBe(true);
    expect(okRes.differingBoxes).toBe(1);

    const realMove = structuredClone(base);
    realMove.boxes[0].max.y = 9.37; // 6 mm geometry change -> must fail!
    const decodedMoved = decodeBake(encodeBake(realMove));
    expect(compareDecodedBakesCrossLibm(decodedA, decodedMoved).ok).toBe(false);
  });
});

describe('collision-bake-node full campus bake & reproducibility (V-NET-018)', () => {
  it('produces identical SHA-256 across two pure-Node runs, passes seeded probes/walks, and matches committed collision.bin.gz', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-bake-repro-'));
    try {
      // Default 2-session bake (without --once) runs Session 1 + Session 2 in separate pure-Node
      // processes, asserts byte-for-byte SHA-256 reproducibility, runs 2,000 probes + 50 walks
      // against loadBake(raw), and writes collision.bin.gz + collision.json to `tmp`.
      const stdout = execFileSync(
        process.execPath,
        [CLI, '--probes=2000', '--walks=50', `--out-dir=${tmp}`],
        { encoding: 'utf8', env: process.env, maxBuffer: 16 * 1024 * 1024 },
      );
      expect(stdout).toContain('session 2 (pure Node subprocess): ready in');
      expect(stdout).toContain('identical bytes');

      const freshJson = JSON.parse(fs.readFileSync(path.join(tmp, 'collision.json'), 'utf8'));
      expect(freshJson.format).toBe('FTCB');
      expect(freshJson.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(freshJson.counts.boxes).toBeGreaterThan(50_000);

      const freshRaw = new Uint8Array(
        gunzipSync(fs.readFileSync(path.join(tmp, 'collision.bin.gz'))),
      );
      const committedRaw = new Uint8Array(
        gunzipSync(fs.readFileSync(path.join(COMMITTED_DIR, 'collision.bin.gz'))),
      );
      const eq = compareDecodedBakesCrossLibm(decodeBake(committedRaw), decodeBake(freshRaw));
      expect(eq.ok).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }, 300_000);
});
