/** Tests for tools/net/perf-stats.mjs, the pure statistics behind tools/net/client-perf.mjs. */
import { describe, expect, it } from 'vitest';
import {
  abSplit,
  addSeries,
  costStats,
  frameStats,
  max,
  mean,
  percentile,
  rounded,
  summarize,
  variance,
  verdict,
} from './perf-stats.mjs';

const filled = (n: number, v: number) => new Array(n).fill(v);
const BUDGETS = { fps: 45, fpsP5: 0, rigsMs: 1.5, netcodeMs: 0.5 };

/** `n` fair coin flips, 1 or 0, from a seeded Park–Miller generator. */
function coins(n: number, seed = 7) {
  let s = seed;
  return Array.from({ length: n }, () => {
    s = (s * 16807) % 2147483647;
    return s < 1073741823 ? 1 : 0;
  });
}

describe('mean, max and percentile', () => {
  it('give NaN for no samples', () => {
    expect(mean([])).toBeNaN();
    expect(max([])).toBeNaN();
    expect(percentile([], 50)).toBeNaN();
  });

  it('interpolate between the closest ranks, whatever the input order', () => {
    expect(percentile([4, 1, 3, 2], 50)).toBe(2.5);
    expect(percentile([4, 1, 3, 2], 0)).toBe(1);
    expect(percentile([4, 1, 3, 2], 100)).toBe(4);
    const hundred = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(hundred, 95)).toBeCloseTo(95.05, 10);
    expect(percentile(Float32Array.from([10, 30, 20]), 50)).toBe(20);
  });

  it('take typed arrays', () => {
    expect(mean(Float32Array.from([1, 2, 3]))).toBe(2);
    expect(max(Uint8Array.from([3, 9, 1]))).toBe(9);
  });

  it('give the sample variance, NaN under two samples', () => {
    expect(variance([1, 2, 3, 4])).toBeCloseTo(5 / 3, 10);
    expect(variance([5])).toBeNaN();
  });
});

describe('frameStats', () => {
  it('reads steady 60 Hz frames', () => {
    const s = frameStats(filled(120, 1000 / 60));
    expect(s.frames).toBe(120);
    expect(s.seconds).toBeCloseTo(2, 6);
    expect(s.fpsAvg).toBeCloseTo(60, 6);
    expect(s.fpsP5).toBeCloseTo(60, 6);
    expect(s.frameMsMax).toBeCloseTo(16.667, 3);
  });

  it('counts time, not frames, for the average, and the slow tail for p5', () => {
    // 90 frames at 10 ms and 10 at 100 ms: 100 frames in 1.9 s.
    const s = frameStats([...filled(90, 10), ...filled(10, 100)]);
    expect(s.fpsAvg).toBeCloseTo(100 / 1.9, 6);
    expect(s.frameMsAvg).toBeCloseTo(19, 6);
    expect(s.frameMsP95).toBe(100);
    expect(s.fpsP5).toBe(10);
  });
});

describe('addSeries, costStats and abSplit', () => {
  it('adds per frame', () => {
    expect([...addSeries([1, 2, 3], [0.5, 0.5, 0.5])]).toEqual([1.5, 2.5, 3.5]);
  });

  it('summarises a cost', () => {
    const c = costStats([1, 2, 3, 4]);
    expect(c.avg).toBe(2.5);
    expect(c.p95).toBeCloseTo(3.85, 10);
    expect(c.max).toBe(4);
  });

  it('measures drawn minus hidden against a drifting scene', () => {
    // A slow rise and a wave stand for the camera's pan; the rigs add 2 on drawn frames.
    const flags = coins(2000);
    const xs = flags.map((f, i) => 5 + 0.002 * i + Math.sin(i / 40) + 2 * f);
    const s = abSplit(xs, flags);
    expect(s.delta).toBeCloseTo(2, 1);
    expect(s.se).toBeLessThan(0.05);
    expect(s.dropped).toBe(0);
    expect(s.onFrames + s.offFrames).toBe(2000);
  });

  it('leaves hitches out', () => {
    const flags = coins(2000);
    const xs = flags.map((f, i) => 5 + Math.sin(i / 40) + 2 * f + 0.1 * Math.sin(i * 7.7));
    xs[1000] += 500;
    const s = abSplit(xs, flags);
    expect(s.dropped).toBeGreaterThanOrEqual(1);
    expect(s.dropped).toBeLessThan(10);
    expect(s.delta).toBeCloseTo(2, 1);
  });

  it('gives NaN with no frames', () => {
    const s = abSplit([], []);
    expect(s.delta).toBeNaN();
    expect(s.se).toBeNaN();
    expect(s.dropped).toBe(0);
  });
});

describe('summarize', () => {
  const main = {
    gap: filled(10, 1000 / 60),
    loop: filled(10, 6),
    client: filled(10, 0.2),
    msg: filled(10, 0.05),
    remote: filled(10, 0.4),
    match: filled(10, 0.03),
    hook: filled(10, 0.5),
    render: filled(10, 3),
    drawn: filled(10, 15),
    alive: [1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
    netStat: filled(10, 0.24),
    remoteStat: filled(10, 0.41),
  };
  const ab = (drawn: number, hidden: number) => {
    const vis = coins(400);
    const pick = (a: number, b: number) => vis.map((f) => (f ? a : b));
    return {
      render: pick(drawn, hidden),
      vis,
      gap: pick(17, 16),
      gapVis: vis,
      loop: pick(7, 6),
      loopVis: vis,
      calls: pick(160, 100),
      tris: pick(9e5, 8e5),
    };
  };

  it('adds socket messages to the client update for netcode, and render to update for rigs', () => {
    const s = summarize(main, ab(3.5, 3));
    expect(s.netcodeMs.avg).toBeCloseTo(0.25, 6);
    expect(s.rigsUpdateMs.avg).toBeCloseTo(0.4, 6);
    expect(s.rigsRenderMs?.drawn).toBe(3.5);
    expect(s.rigsRenderMs?.hidden).toBe(3);
    expect(s.rigsRenderMs?.delta).toBeCloseTo(0.5, 1);
    expect(s.rigsRenderMs?.frames).toBe(400);
    expect(s.rigsFrameMs?.delta).toBeCloseTo(1, 1);
    expect(s.rigsLoopMs?.delta).toBeCloseTo(1, 1);
    expect(s.rigsCalls?.delta).toBeCloseTo(60, -1);
    expect(s.loopMs.avg).toBe(6);
    expect(s.rigsMs).toBeCloseTo(0.9, 1);
    expect(s.netPathMs).toBeCloseTo(1.15, 1);
    expect(s.drawnAvg).toBe(15);
    expect(s.aliveShare).toBeCloseTo(0.8, 6);
    expect(s.selfReported.netcodeMs).toBeCloseTo(0.24, 6);
    expect(s.fpsAvg).toBeCloseTo(60, 6);
  });

  it("doesn't let a negative render delta lower the rigs' cost", () => {
    const s = summarize(main, ab(2.9, 3));
    expect(s.rigsRenderMs?.delta).toBeCloseTo(-0.1, 1);
    expect(s.rigsMs).toBeCloseTo(0.4, 6);
  });

  it('counts only the update when the drawn/hidden pass is skipped', () => {
    const s = summarize(main, null);
    expect(s.rigsRenderMs).toBeNull();
    expect(s.rigsFrameMs).toBeNull();
    expect(s.rigsCalls).toBeNull();
    expect(s.rigsMs).toBeCloseTo(0.4, 6);
  });
});

describe('verdict', () => {
  const good = { fpsAvg: 59.9, fpsP5: 50, rigsMs: 1.2, netcodeMs: { avg: 0.3 } };

  it('passes within every budget', () => {
    expect(verdict(good, BUDGETS)).toEqual({ ok: true, fails: [] });
  });

  it('names each budget missed', () => {
    const v = verdict({ fpsAvg: 40, fpsP5: 20, rigsMs: 1.6, netcodeMs: { avg: 0.7 } }, BUDGETS);
    expect(v.ok).toBe(false);
    expect(v.fails).toEqual([
      'fps avg 40.0 < 45',
      'remote rigs 1.60 ms > 1.5 ms',
      'netcode 0.70 ms > 0.5 ms',
    ]);
  });

  it('checks fps p5 only when given, and fails a missing figure', () => {
    expect(verdict(good, { ...BUDGETS, fpsP5: 55 }).fails).toEqual(['fps p5 50.0 < 55']);
    expect(verdict({ ...good, rigsMs: Number.NaN }, BUDGETS).fails).toEqual([
      'remote rigs NaN ms > 1.5 ms',
    ]);
    expect(verdict({ ...good, fpsAvg: 1 }, { ...BUDGETS, fps: 0 }).ok).toBe(true);
  });
});

describe('rounded', () => {
  it('rounds nested numbers and nulls what JSON cannot hold', () => {
    expect(rounded({ a: 1.23456, b: [Number.NaN, 2.0004], c: { d: 'x', e: 1 / 3 } }, 3)).toEqual({
      a: 1.235,
      b: [null, 2],
      c: { d: 'x', e: 0.333 },
    });
  });
});
