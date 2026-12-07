import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM module
import {
  computeFrameMetrics,
  evaluateMachine,
  evaluatePerfSuite,
  renderPerfReport,
} from './report.mjs';
// @ts-expect-error plain ESM module
import {
  PERF_BUDGETS,
  SCENARIO_IDS,
  SCENARIOS,
  samplePoseAt,
  validateScenarioDefinitions,
} from './scenarios.mjs';
// @ts-expect-error plain ESM module
import { checkPerfEnvironment, loadDryRunFixtures, parsePerfCliArgs } from './verify-perf.mjs';

const CLI = path.resolve(__dirname, 'verify-perf.mjs');
const PASS_FIXTURES = path.resolve(__dirname, 'fixtures/pass');
const FAIL_FIXTURES = path.resolve(__dirname, 'fixtures/fail');

describe('perf scenarios S1–S8 (V-PERF-006, V-PERF-007)', () => {
  it('defines all 8 deterministic scenarios >= 300 s with explicit seed, timeOfDay, weather and routes', () => {
    expect(SCENARIOS.map((s: { id: string }) => s.id)).toEqual(SCENARIO_IDS);
    const check = validateScenarioDefinitions(SCENARIOS);
    expect(check.errors).toEqual([]);
    expect(check.ok).toBe(true);

    for (const s of SCENARIOS) {
      expect(s.durationSec).toBeGreaterThanOrEqual(300);
      expect(Number.isInteger(s.seed)).toBe(true);
      expect(s.timeOfDay).toMatch(/^\d{2}:\d{2}$/);
      expect(typeof s.weather).toBe('string');
      expect(s.weather.length).toBeGreaterThan(0);
      expect(s.route.length).toBeGreaterThanOrEqual(2);

      // Deterministic pose sampling at mid-run
      const p1 = samplePoseAt(s, 123.4);
      const p2 = samplePoseAt(s, 123.4);
      expect(p1).toEqual(p2);
    }
  });

  it('catches missing seed/time/weather, short duration, or route drift in scenario lint', () => {
    const broken = SCENARIOS.map((s: Record<string, unknown>) =>
      s.id === 'S1' ? { ...s, durationSec: 120, seed: 'bad', timeOfDay: '', weather: '' } : s,
    );
    const res = validateScenarioDefinitions(broken);
    expect(res.ok).toBe(false);
    const joined = res.errors.join('\n');
    expect(joined).toContain('S1: durationSec 120 must be >= 300');
    expect(joined).toContain('S1: seed must be an explicit integer');
    expect(joined).toContain('S1: timeOfDay "" must be HH:MM');
    expect(joined).toContain('S1: weather must be an explicit non-empty string');
  });
});

describe('frame metrics & baseline machine enforcement (V-PERF-001, V-PERF-005, V-PERF-009, V-PERF-020)', () => {
  it('computes frame-time histogram, 1 s window minima and spawn hitches accurately', () => {
    // 12 seconds of 60 fps (16.5 ms), plus one 60 ms hitch at t=2s (inside 10s spawn window)
    const frames = new Array(720).fill(16.5);
    frames[120] = 60;
    const stats = computeFrameMetrics(frames, { spawnEndSec: 10 });
    expect(stats.avgFps).toBeGreaterThan(59);
    expect(stats.framesOver50ms).toBe(1);
    expect(stats.spawnFramesOver50ms).toBe(1);
    expect(stats.framesOver100ms).toBe(0);
    expect(stats.histogram.gt50_le100ms).toBe(1);
    expect(stats.histogram.le16_7ms).toBe(719);
    expect(stats.min1sFps).toBeGreaterThan(50);
  });

  it('marks any machine other than MacBook Air M1 16 GB as not counting toward budgets', () => {
    const baseline = evaluateMachine({
      platform: 'darwin',
      arch: 'arm64',
      hwModel: 'MacBookAir10,1',
      cpuModel: 'Apple M1',
      totalMemGb: 16,
    });
    expect(baseline.isBaseline).toBe(true);
    expect(baseline.countsTowardBudgets).toBe(true);

    const nonBaselineModels = [
      {
        platform: 'darwin',
        arch: 'arm64',
        hwModel: 'Mac16,7',
        cpuModel: 'Apple M5 Pro',
        totalMemGb: 24,
      },
      {
        platform: 'darwin',
        arch: 'arm64',
        hwModel: 'MacBookPro18,3',
        cpuModel: 'Apple M1 Pro',
        totalMemGb: 16,
      },
      {
        platform: 'darwin',
        arch: 'arm64',
        hwModel: 'MacBookAir10,1',
        cpuModel: 'Apple M1',
        totalMemGb: 8,
      },
      {
        platform: 'linux',
        arch: 'x64',
        hwModel: '',
        cpuModel: 'Intel(R) Xeon(R) Platinum 8164 CPU @ 2.00GHz',
        totalMemGb: 256,
      },
    ];

    const loaded = loadDryRunFixtures(PASS_FIXTURES);
    for (const m of nonBaselineModels) {
      const mEval = evaluateMachine(m);
      expect(mEval.isBaseline).toBe(false);
      expect(mEval.countsTowardBudgets).toBe(false);

      const suiteDefault = evaluatePerfSuite({
        scenarioResults: loaded.scenarioResults,
        machine: m,
        sha: 'a1b2c3d4',
      });
      expect(suiteDefault.countsTowardBudgets).toBe(false);
      expect(suiteDefault.ok).toBe(false);

      const report = renderPerfReport(suiteDefault);
      expect(report).toContain('DOES NOT COUNT TOWARD [perf] BUDGETS');
      expect(report).toContain('`countsTowardBudgets: false`');

      // Even with allowNonBaseline (for M5 Pro verifier early-warning runs), countsTowardBudgets stays false.
      const suiteEarlyWarning = evaluatePerfSuite({
        scenarioResults: loaded.scenarioResults,
        machine: m,
        sha: 'a1b2c3d4',
        allowNonBaseline: true,
      });
      expect(suiteEarlyWarning.ok).toBe(true);
      expect(suiteEarlyWarning.countsTowardBudgets).toBe(false);
      expect(renderPerfReport(suiteEarlyWarning)).toContain('DOES NOT COUNT TOWARD [perf] BUDGETS');
    }
  });

  it('refuses headless, hidden, CI, missing-display and *.cs.purdue.edu environments', () => {
    expect(
      checkPerfEnvironment(parsePerfCliArgs(['--headless']), {}, { platform: 'darwin' }).ok,
    ).toBe(false);
    expect(
      checkPerfEnvironment(parsePerfCliArgs(['--hidden']), {}, { platform: 'darwin' }).ok,
    ).toBe(false);
    expect(
      checkPerfEnvironment(parsePerfCliArgs([]), { HEADLESS: '1' }, { platform: 'darwin' }).ok,
    ).toBe(false);
    expect(
      checkPerfEnvironment(parsePerfCliArgs([]), { CI: 'true' }, { platform: 'darwin' }).ok,
    ).toBe(false);
    expect(
      checkPerfEnvironment(
        parsePerfCliArgs([]),
        { DISPLAY: ':0' },
        { platform: 'linux', hostname: 'data.cs.purdue.edu' },
      ).ok,
    ).toBe(false);
    expect(
      checkPerfEnvironment(parsePerfCliArgs([]), {}, { platform: 'linux', hostname: 'workstation' })
        .ok,
    ).toBe(false);
  });
});

describe('verify-perf CLI dry-run (V-PERF-005)', () => {
  it('writes complete Markdown report and exits 0 on passing M1 fixtures, and exits 1 on failing or headless runs', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-perf-test-'));
    try {
      const passReport = path.join(tmp, 'pass-report.md');
      const passStdout = execFileSync(
        process.execPath,
        [CLI, '--dry-run', PASS_FIXTURES, '--out', passReport],
        { encoding: 'utf8' },
      );
      expect(passStdout).toContain('verify:perf: PASS');
      expect(passStdout).toContain('8/8 scenarios passed');

      const md = fs.readFileSync(passReport, 'utf8');
      expect(md).toContain('# FolkTown Performance Report');
      expect(md).toContain('PASS (counts toward [perf] budgets)');
      expect(md).toContain('`true`');
      expect(md).toContain('## Scenario Summary');
      expect(md).toContain('## Frame-Time Histogram & Tail Latency');
      expect(md).toContain('Heap / GPU Tex / Tab (MB)');
      for (const id of SCENARIO_IDS) {
        expect(md).toContain(`${id} ·`);
      }

      // Failing fixture must exit 1 and name the missed budgets
      const failReport = path.join(tmp, 'fail-report.md');
      let failCode = 0;
      try {
        execFileSync(process.execPath, [CLI, '--dry-run', FAIL_FIXTURES, '--out', failReport], {
          stdio: 'pipe',
        });
      } catch (e: unknown) {
        failCode = (e as { status?: number }).status ?? 1;
      }
      expect(failCode).toBe(1);
      const failMd = fs.readFileSync(failReport, 'utf8');
      expect(failMd).toContain(`avgFps 49.5 < ${PERF_BUDGETS.avgFpsMin}`);
      expect(failMd).toContain('framesOver100ms 2 > 0');
      expect(failMd).toContain(`maxDraws 910 > ${PERF_BUDGETS.maxDrawsMax}`);

      // Passing --headless must refuse with exit 1 even with --dry-run
      let headlessCode = 0;
      try {
        execFileSync(
          process.execPath,
          [CLI, '--dry-run', PASS_FIXTURES, '--headless', '--out', path.join(tmp, 'h.md')],
          { stdio: 'pipe' },
        );
      } catch (e: unknown) {
        headlessCode = (e as { status?: number }).status ?? 1;
      }
      expect(headlessCode).toBe(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
