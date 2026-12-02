/** Tests for tools/net/soak-stats.mjs, the tick-phase and runtime summaries behind soak.mjs. */
import { describe, expect, it } from 'vitest';
import {
  isRuntime,
  phaseSummary,
  phasesText,
  runtimeSummary,
  runtimeSummaryText,
  runtimeText,
} from './soak-stats.mjs';

const phase = (avgMs: number, p99Ms: number, maxMs: number, slowMs: number) => ({
  avgMs,
  p99Ms,
  maxMs,
  slowMs,
});

/** One reading's `ticks`, with phases unless `phases` is null (a server without them). */
function ticks(phases: Record<string, ReturnType<typeof phase>> | null) {
  const base = { count: 3600, late: 0, skipped: 0, samples: 3600, avgMs: 1, p50Ms: 1, p99Ms: 2 };
  return phases === null ? { ...base, maxMs: 3 } : { ...base, maxMs: 3, phases };
}

const MINUTE_1 = {
  sim: phase(0.1, 0.3, 0.5, 0.4),
  bots: phase(0, 0, 0, 0),
  snapshots: phase(0.05, 0.1, 0.2, 0.1),
  sends: phase(0.2, 0.6, 1.5, 0.9),
  other: phase(0.01, 0.02, 0.04, 0.03),
};
const MINUTE_2 = {
  sim: phase(0.2, 0.4, 0.6, 0.5),
  bots: phase(0, 0, 0, 0),
  snapshots: phase(0.15, 0.2, 0.3, 0.2),
  sends: phase(0.3, 0.5, 2.5, 1.1),
  other: phase(0.03, 0.04, 0.05, 0.05),
};

/** One reading's `runtime`: a server minute with these GC figures and loop delay. */
function minute(gc: [number, number, number], since: [number, number], loop: [number, number]) {
  return {
    windowS: 60,
    eventLoop: { meanMs: 0.2, p50Ms: 0.1, p99Ms: loop[0], maxMs: loop[1] },
    gc: { count: gc[0], totalMs: gc[1], maxMs: gc[2] },
    gcSinceStart: { count: since[0], totalMs: since[1] },
  };
}

const W0 = minute([5, 2.5, 0.7], [10, 5], [1, 2]);
const W1 = minute([4, 2, 0.8], [14, 7], [1.5, 3]);
const W2 = minute([3, 1.5, 1.2], [17, 8.5], [2.5, 2.8]);

describe('phaseSummary', () => {
  it('is null when no reading has phases', () => {
    expect(phaseSummary([])).toBeNull();
    expect(phaseSummary([ticks(null), ticks(null)])).toBeNull();
    expect(phaseSummary([null, undefined])).toBeNull();
  });

  it("takes the mean of the minutes' averages and slow means, and the worst p99 and max", () => {
    const s = phaseSummary([ticks(MINUTE_1), ticks(MINUTE_2)]);
    expect(Object.keys(s)).toEqual(['sim', 'bots', 'snapshots', 'sends', 'other']);
    expect(s.sim).toEqual({ avgMs: 0.15, p99Ms: 0.4, maxMs: 0.6, slowMs: 0.45 });
    expect(s.sends).toEqual({ avgMs: 0.25, p99Ms: 0.6, maxMs: 2.5, slowMs: 1 });
    expect(s.bots).toEqual({ avgMs: 0, p99Ms: 0, maxMs: 0, slowMs: 0 });
  });

  it('skips minutes without phases and rounds to 0.1 µs', () => {
    const third = { ...MINUTE_1, sim: phase(0.2, 0.3, 0.5, 0.4) };
    const s = phaseSummary([ticks(MINUTE_1), ticks(null), ticks(MINUTE_2), ticks(third)]);
    expect(s.sim.avgMs).toBe(0.1667);
  });

  it('keeps a phase the server adds and leaves out one it lacks', () => {
    const { other: _, ...noOther } = MINUTE_1;
    const s = phaseSummary([ticks({ ...noOther, encode: phase(0.1, 0.2, 0.3, 0.2) })]);
    expect(Object.keys(s)).toEqual(['sim', 'bots', 'snapshots', 'sends', 'encode']);
  });
});

describe('runtimeSummary', () => {
  it('is null when no reading has runtime figures', () => {
    expect(runtimeSummary(null, [])).toBeNull();
    expect(runtimeSummary(null, [null, undefined])).toBeNull();
    expect(isRuntime({ eventLoop: {}, gc: { count: Number.NaN } })).toBe(false);
    expect(isRuntime(W0)).toBe(true);
  });

  it('counts each server minute once, from the first one after the start', () => {
    const s = runtimeSummary(W0, [W0, W0, W1, W1, W1, null, W2]);
    expect(s).toEqual({
      minutes: 2,
      eventLoop: { p99Ms: 2.5, maxMs: 3 },
      gc: { count: 7, totalMs: 3.5, maxMs: 1.2 },
    });
  });

  it('sums the minutes when the readings lack gcSinceStart', () => {
    const strip = ({ gcSinceStart: _, ...rest }: typeof W0) => rest;
    const s = runtimeSummary(strip(W0), [strip(W1), strip(W2)]);
    expect(s.gc).toEqual({ count: 7, totalMs: 3.5, maxMs: 1.2 });
  });

  it('counts the first reading as a minute when there is no start', () => {
    const s = runtimeSummary(null, [W0, W1]);
    expect(s.minutes).toBe(2);
    expect(s.gc).toEqual({ count: 9, totalMs: 4.5, maxMs: 0.8 });
  });

  it('has no minutes when none ended during the run', () => {
    const s = runtimeSummary(W0, [W0, W0]);
    expect(s).toEqual({
      minutes: 0,
      eventLoop: { p99Ms: null, maxMs: null },
      gc: { count: 0, totalMs: 0, maxMs: null },
    });
    expect(runtimeSummaryText(s)).toBe('no whole server minute ended during the run');
  });

  it('counts pauses exactly from a server whose figures run since its start', () => {
    const live = (n: number, ms: number) => minute([n, ms, 0.5], [n, ms], [1, 2]);
    const s = runtimeSummary(live(40, 20), [live(45, 22), live(52, 26.25)]);
    expect(s.minutes).toBe(1);
    expect(s.gc).toEqual({ count: 12, totalMs: 6.25, maxMs: 0.5 });
  });

  it("counts a new server's first minute once, from its open window to its close", () => {
    /** The first minute while it's open: `w` seconds long, all the server's pauses so far. */
    const open = (w: number, n: number, ms: number, loopMax: number) => ({
      ...minute([n, ms, 0.4], [n, ms], [1, loopMax]),
      windowS: w,
    });
    const first = { ...minute([41, 10.6, 2], [41, 10.6], [1.7, 9.1]), windowS: 60 };
    const second = minute([27, 6, 1.1], [68, 16.6], [1.2, 2.5]);
    const readings = [open(15.4, 6, 1.5, 9.1), open(25.4, 8, 2, 9.1), first, first, second];
    const s = runtimeSummary(open(5.4, 2, 0.5, 3), readings);
    expect(s).toEqual({
      minutes: 2,
      eventLoop: { p99Ms: 1.7, maxMs: 9.1 },
      gc: { count: 66, totalMs: 16.1, maxMs: 2 },
    });
    expect(runtimeSummary(open(5.4, 2, 0.5, 3), readings.slice(0, 4)).minutes).toBe(1);
  });
});

describe('texts', () => {
  it('are empty without figures', () => {
    expect(phasesText(undefined)).toBe('');
    expect(phasesText(null)).toBe('');
    expect(runtimeText(null)).toBe('');
    expect(runtimeText({ windowS: 60 })).toBe('');
    expect(runtimeSummaryText(null)).toBe('');
  });

  it('give each phase as avg/p99/slow', () => {
    expect(phasesText({ sim: phase(0.1, 0.3, 0.5, 0.4), sends: phase(1.25, 4, 9, 6.5) })).toBe(
      'sim 0.100/0.300/0.400, sends 1.250/4.000/6.500',
    );
    expect(phasesText({ sim: { avgMs: 0.1 } })).toBe('sim 0.100/?/?');
  });

  it("give a server minute's loop delay and GC pauses", () => {
    expect(runtimeText(W1)).toBe(
      'loop delay p99 1.50 ms, max 3.00 ms; gc 4 pauses, 2.0 ms, longest 0.8 ms in 60 s',
    );
    expect(runtimeText(minute([1, 0.4, 0.4], [1, 0.4], [0, 0]))).toContain('gc 1 pause, 0.4 ms');
  });

  it('give the run summary', () => {
    expect(runtimeSummaryText(runtimeSummary(W0, [W1, W2]))).toBe(
      'event-loop delay p99 2.50 ms, max 3.00 ms (worst of 2 server minutes); ' +
        'gc 7 pauses, 3.5 ms in all, longest 1.2 ms',
    );
  });
});
