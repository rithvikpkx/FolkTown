import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM module
import {
  PROBE_GROUND,
  PROBE_STRIDE,
  runProbes,
} from '../../packages/saltline/src/net/bake-export.js';
import { decodeBake, encodeBake, TERRAIN_DELTA } from '../../packages/sim/src/saltline/bake.ts';
import { gridGeometryFor, loadBake } from '../../packages/sim/src/saltline/world.ts';
// @ts-expect-error plain ESM module
import {
  BakeFailure,
  checkCrossLibmProbes,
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

    const fiveCmMove = structuredClone(base);
    fiveCmMove.boxes[0].max.y = base.boxes[0].max.y + 0.05; // 5 cm geometry change -> must fail!
    expect(compareDecodedBakesCrossLibm(decodedA, decodeBake(encodeBake(fiveCmMove))).ok).toBe(
      false,
    );
  });

  it('verifies cross-libm grazing-edge probes within 1e-9 m while rejecting genuine 5 cm box changes', () => {
    const freshBase = {
      bounds: { min: { x: -10, y: -5, z: -10 }, max: { x: 10, y: 30, z: 10 } },
      groundY: 0,
      seaY: -300,
      quayX: 1e9,
      terrainMinY: -5,
      terrainMaxY: 25,
      groundSurface: 'concrete',
      grid: { x0: -10, z0: -10, w: 3, h: 3 },
      boxes: [
        {
          min: { x: 0, y: 0, z: 0 },
          max: { x: 4, y: 22.2496124469556, z: 4 },
          surface: 'concrete',
          tag: 'roof',
          noNav: true,
          hitOnly: false,
          playerOnly: false,
          poly: new Float64Array([0, 0, 4, 0, 4, 4, 0, 4]),
        },
      ],
      terrain: null,
      level: null,
    };
    const committedLibm = structuredClone(freshBase);
    committedLibm.boxes[0].max.y = 22.249612446955826; // +2.27e-13 m cross-libm rounding

    const freshRaw = encodeBake(freshBase);
    const committedRaw = encodeBake(committedLibm);
    const freshData = decodeBake(freshRaw);
    const committedData = decodeBake(committedRaw);
    const cross = compareDecodedBakesCrossLibm(committedData, freshData);
    expect(cross.ok).toBe(true);
    expect(cross.differingBoxIndices).toEqual([0]);

    // Ground probe with maxY placed right on freshBase's roof max.y (22.2496124469556) plus an interior probe.
    const input = new Float64Array(2 * PROBE_STRIDE);
    input[0] = PROBE_GROUND;
    input[1] = 2.0;
    input[2] = 2.0;
    input[3] = 22.2496124469556;
    input[PROBE_STRIDE] = PROBE_GROUND;
    input[PROBE_STRIDE + 1] = 2.0;
    input[PROBE_STRIDE + 2] = 2.0;
    input[PROBE_STRIDE + 3] = 30.0;

    const freshWorld = loadBake(freshRaw);
    const live = runProbes(freshWorld, input, {
      vec: (x: number, y: number, z: number) => ({ x, y, z }),
      headroom: () => true,
      walkable: () => false,
    });

    const res = checkCrossLibmProbes(
      input,
      live,
      freshRaw,
      committedRaw,
      freshData,
      committedData,
      cross.differingBoxIndices,
    );
    expect(res.grazingCount).toBe(1);

    // Genuine 5 cm box height shift with probe in the 5 cm band (2.5 cm above fresh roof) MUST fail!
    const fiveCm = structuredClone(freshBase);
    fiveCm.boxes[0].max.y = 22.2496124469556 + 0.05;
    const fiveCmRaw = encodeBake(fiveCm);
    const fiveCmData = decodeBake(fiveCmRaw);
    const badInput = new Float64Array(PROBE_STRIDE);
    badInput[0] = PROBE_GROUND;
    badInput[1] = 2.0;
    badInput[2] = 2.0;
    badInput[3] = 22.2496124469556 + 0.025;
    const badLive = runProbes(freshWorld, badInput, {
      vec: (x: number, y: number, z: number) => ({ x, y, z }),
      headroom: () => true,
      walkable: () => false,
    });
    expect(() =>
      checkCrossLibmProbes(badInput, badLive, freshRaw, fiveCmRaw, freshData, fiveCmData, [0]),
    ).toThrow(BakeFailure);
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
  }, 420_000);

  it('exits 0 on --check against committed bake and fails --check on a 5 cm box change', () => {
    const checkStdout = execFileSync(process.execPath, [CLI, '--check'], {
      encoding: 'utf8',
      env: process.env,
      maxBuffer: 16 * 1024 * 1024,
    });
    expect(checkStdout).toContain('is current');

    // Mutate one committed box by +5 cm in a temp out-dir and verify --check fails non-zero.
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-bake-5cm-'));
    try {
      const committedJson = JSON.parse(
        fs.readFileSync(path.join(COMMITTED_DIR, 'collision.json'), 'utf8'),
      );
      const committedRaw = new Uint8Array(
        gunzipSync(fs.readFileSync(path.join(COMMITTED_DIR, 'collision.bin.gz'))),
      );
      const mutated = decodeBake(committedRaw);
      const box0 = mutated.boxes[0];
      if (!box0) throw new Error('expected at least one box in committed bake');
      box0.max.y += 0.05;
      mutated.grid = gridGeometryFor(mutated.bounds, mutated.boxes);
      const mutatedRaw = encodeBake(mutated, { terrainEncoding: TERRAIN_DELTA });
      const mutatedGz = gzipSync(mutatedRaw, { level: 1 });
      const mutatedSha = createHash('sha256').update(mutatedRaw).digest('hex');
      fs.writeFileSync(path.join(tmp, 'collision.bin.gz'), mutatedGz);
      fs.writeFileSync(
        path.join(tmp, 'collision.json'),
        `${JSON.stringify(
          {
            ...committedJson,
            sha256: mutatedSha,
            terrainEncoding: 'delta',
            sizes: { raw: mutatedRaw.length, gz: mutatedGz.length },
          },
          null,
          2,
        )}\n`,
      );
      const badRun = spawnSync(
        process.execPath,
        [CLI, '--check', '--probes=0', '--walks=0', `--out-dir=${tmp}`],
        { encoding: 'utf8', env: process.env, maxBuffer: 16 * 1024 * 1024 },
      );
      expect(badRun.status).not.toBe(0);
      expect(badRun.stderr).toContain('the collision bake is stale');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }, 420_000);
});
