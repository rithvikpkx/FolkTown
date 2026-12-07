import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  comparePoseBudgets,
  DEFAULT_BASELINE_PATH,
  HOTSPOT_POSES,
  V_PERF_024_LIMITS,
} from './pose-budget.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.join(HERE, 'pose-budget.mjs');

function makeSyntheticBaseline() {
  const poses: Record<string, Record<string, unknown>> = {};
  for (const p of HOTSPOT_POSES) {
    poses[p.id] = {
      id: p.id,
      label: p.label,
      cam: [p.x, p.eye, p.z, p.tx, p.ty, p.tz],
      fov: p.fov,
      mainDraws: 400,
      shadowDraws: 180,
      triangles: 1_200_000,
      maxLayerTriangles: 486_000,
      maxLayerName: 'grass',
      hotspotsTriangles: 420_000,
      geometries: 120,
      textures: 45,
      programs: 18,
      layerTriangles: { grass: 486_000, massing: 210_000 },
    };
  }
  return {
    schemaVersion: 1,
    mode: 'pure-node',
    tier: 'medium',
    limits: V_PERF_024_LIMITS,
    sceneTotals: { geometries: 900, textures: 240, programs: 42 },
    poses,
  };
}

describe('pose-budget (V-PERF-008, V-PERF-024)', () => {
  it('defines 12 distinct campus hotspot poses', () => {
    expect(HOTSPOT_POSES).toHaveLength(12);
    const ids = HOTSPOT_POSES.map((p) => p.id);
    expect(new Set(ids).size).toBe(12);
    expect(ids).toEqual([
      'walc',
      'belltower',
      'union',
      'stewart',
      'mackey',
      'slayter',
      'cary-quad',
      'bechtel',
      'armory',
      'ross-ade',
      'chauncey',
      'airport-terminal',
    ]);
  });

  it('passes within +10% of baseline and fails on a seeded +15% triangle or draw-call increase', () => {
    const baseline = makeSyntheticBaseline();
    const withinBudget = structuredClone(baseline);
    (withinBudget.poses.walc as { triangles: number; mainDraws: number }).triangles = Math.round(
      1_200_000 * 1.09,
    );
    (withinBudget.poses.walc as { triangles: number; mainDraws: number }).mainDraws = Math.round(
      400 * 1.09,
    );
    expect(comparePoseBudgets(withinBudget, baseline).ok).toBe(true);

    // Seed +15% triangle increase on walc (V-PERF-008 acceptance requirement)
    const triSpike = structuredClone(baseline);
    (triSpike.poses.walc as { triangles: number }).triangles = Math.round(1_200_000 * 1.15);
    const triRes = comparePoseBudgets(triSpike, baseline);
    expect(triRes.ok).toBe(false);
    expect(triRes.failures.some((f) => f.includes('[walc]') && f.includes('triangles'))).toBe(true);

    // Seed +15% draw-call increase on mackey
    const drawSpike = structuredClone(baseline);
    (drawSpike.poses.mackey as { mainDraws: number }).mainDraws = Math.round(400 * 1.15);
    const drawRes = comparePoseBudgets(drawSpike, baseline);
    expect(drawRes.ok).toBe(false);
    expect(drawRes.failures.some((f) => f.includes('[mackey]') && f.includes('mainDraws'))).toBe(
      true,
    );
  });

  it('reports V-PERF-024 absolute Medium cap exceedances and enforces them under strictVPerf024', () => {
    const baseline = makeSyntheticBaseline();
    (baseline.poses.union as { mainDraws: number; maxLayerTriangles: number }).mainDraws = 920;
    (baseline.poses.union as { mainDraws: number; maxLayerTriangles: number }).maxLayerTriangles =
      620_000;
    const measured = structuredClone(baseline);

    const nonStrict = comparePoseBudgets(measured, baseline, { strictVPerf024: false });
    expect(nonStrict.ok).toBe(true);
    expect(nonStrict.vPerf024Warnings.some((w) => w.includes('[union]'))).toBe(true);

    const strict = comparePoseBudgets(measured, baseline, { strictVPerf024: true });
    expect(strict.ok).toBe(false);
    expect(strict.failures.some((f) => f.includes('[union]') && f.includes('V-PERF-024'))).toBe(
      true,
    );

    const brokenHotspot = { ...makeSyntheticBaseline(), hotspotsFailed: ['bechtel'] };
    const brokenRes = comparePoseBudgets(brokenHotspot, makeSyntheticBaseline());
    expect(brokenRes.ok).toBe(false);
    expect(brokenRes.failures.some((f) => f.includes('hotspots failed to build'))).toBe(true);
  });

  it('runs the live 12-pose pure-Node counter against tools/pose-budget-baseline.json and catches a seeded +15% regression', () => {
    expect(existsSync(DEFAULT_BASELINE_PATH)).toBe(true);
    const baseline = JSON.parse(readFileSync(DEFAULT_BASELINE_PATH, 'utf8'));
    expect(Object.keys(baseline.poses)).toHaveLength(12);

    const raw = execFileSync(process.execPath, [CLI, '--strict-v-perf-024', '--json'], {
      encoding: 'utf8',
      timeout: 240_000,
      maxBuffer: 32 * 1024 * 1024,
      env: {
        ...process.env,
        MALLOC_ARENA_MAX: '2',
        RAYON_NUM_THREADS: '2',
        UV_THREADPOOL_SIZE: '2',
        TOKIO_WORKER_THREADS: '2',
        NODE_OPTIONS: '--v8-pool-size=2 --max-old-space-size=2560',
      },
    });
    const parsed = JSON.parse(raw);
    expect(parsed.comparison.ok).toBe(true);
    expect(parsed.comparison.vPerf024Warnings).toEqual([]);
    expect(parsed.measured.hotspotsFailed).toEqual([]);

    for (const p of HOTSPOT_POSES) {
      const poseStats = parsed.measured.poses[p.id];
      expect(poseStats, `missing measured pose ${p.id}`).toBeDefined();
      expect(poseStats.mainDraws).toBeGreaterThan(0);
      expect(poseStats.mainDraws).toBeLessThanOrEqual(V_PERF_024_LIMITS.mainDraws);
      expect(poseStats.shadowDraws).toBeLessThanOrEqual(V_PERF_024_LIMITS.shadowDraws);
      expect(poseStats.triangles).toBeGreaterThan(0);
      expect(poseStats.triangles).toBeLessThanOrEqual(V_PERF_024_LIMITS.triangles);
      expect(poseStats.maxLayerTriangles).toBeLessThanOrEqual(V_PERF_024_LIMITS.maxLayerTriangles);
      expect(poseStats.geometries).toBeGreaterThan(0);
      expect(poseStats.textures).toBeGreaterThan(0);
      expect(poseStats.programs).toBeGreaterThan(0);
    }

    // Mutate real measured world output with a +15% triangle increase on belltower -> must fail gate
    const regressed = structuredClone(parsed.measured);
    regressed.poses.belltower.triangles = Math.ceil(baseline.poses.belltower.triangles * 1.15);
    const regCheck = comparePoseBudgets(regressed, baseline);
    expect(regCheck.ok).toBe(false);
    expect(
      regCheck.failures.some((f) => f.includes('[belltower]') && f.includes('triangles')),
    ).toBe(true);
  }, 240_000);
});
