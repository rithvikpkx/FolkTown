/**
 * Tests for tools/net/soak-stats.mjs, the tick-phase, tick-CPU, runtime and CPU summaries, the
 * rate-limit drop texts and the interpolation means behind soak.mjs.
 */
import { describe, expect, it } from 'vitest';
import {
  addInterpSample,
  cpuText,
  droppedText,
  dropsBetween,
  dropsWarning,
  interpMeans,
  interpText,
  isRuntime,
  phaseSummary,
  phasesText,
  runtimeSummary,
  runtimeSummaryText,
  runtimeText,
  serverCpuSummary,
  serverCpuSummaryText,
  tickCpuSummary,
  tickCpuText,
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

/** The machine's CPU shares: stolen, serving interrupts (hard, soft) and idle. */
const host = (steal: number, irq: number, softirq: number, idle: number) => ({
  steal,
  irq,
  softirq,
  idle,
});

/**
 * Server minute `w` as a Linux server reports it, with the CPU figures: event-loop busy share,
 * the main thread's [run, wait, slices], the cgroup's [usage, periods, throttled, throttled ms]
 * (2-CPU quota), the time [container, machine] tasks waited for a CPU and the machine's
 * [steal, irq, softirq, idle] shares.
 */
function linux(
  w: typeof W0,
  elu: number,
  sched: [number, number, number],
  cg: [number, number, number, number],
  some: [number, number],
  shares: [number, number, number, number],
) {
  return {
    ...w,
    elu,
    sched: { runMs: sched[0], waitMs: sched[1], slices: sched[2] },
    cgroup: {
      version: 2,
      usageMs: cg[0],
      periods: cg[1],
      throttled: cg[2],
      throttledMs: cg[3],
      limitCpus: 2,
    },
    pressure: { someAvg10: 9, someAvg60: 8, someMs: some[0], fullAvg10: 4, fullMs: some[0] / 2 },
    hostPressure: { someAvg10: 20, someAvg60: 25, someMs: some[1], fullAvg10: null, fullMs: null },
    hostCpu: host(...shares),
  };
}

const L0 = linux(
  W0,
  0.3,
  [18000, 6000, 9000],
  [19500, 600, 0, 0],
  [6000, 15000],
  [0.01, 0.001, 0.004, 0.6],
);
const L1 = linux(
  W1,
  0.32,
  [18600, 7200, 9100],
  [20000, 600, 3, 12],
  [7200, 16000],
  [0.02, 0.002, 0.006, 0.62],
);
const L2 = linux(
  W2,
  0.28,
  [16800, 4800, 8800],
  [18000, 600, 1, 4.5],
  [4800, 14000],
  [0.006, 0.002, 0.002, 0.7],
);

/** Server minute `w` as a Mac server reports it: no cgroup, schedstat, pressure or /proc/stat. */
const mac = (w: typeof W0, elu: number) => ({
  ...w,
  elu,
  sched: null,
  cgroup: null,
  pressure: null,
  hostPressure: null,
  hostCpu: null,
});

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

  it('keeps its shape for a server with the CPU figures', () => {
    expect(runtimeSummary(L0, [L1, L2])).toEqual(runtimeSummary(W0, [W1, W2]));
  });
});

describe('tickCpuSummary', () => {
  /** One reading's `ticks` with the CPU per tick. */
  const withCpu = (cpu: unknown, offCpu: unknown) => ({ ...ticks(MINUTE_1), cpu, offCpu });

  it('is null when no reading has the CPU per tick', () => {
    expect(tickCpuSummary([])).toBeNull();
    expect(tickCpuSummary([ticks(MINUTE_1), null, withCpu(null, null)])).toBeNull();
  });

  it('sums up on-CPU and off-CPU time the way the phases are', () => {
    const s = tickCpuSummary([
      withCpu(phase(0.9, 5, 9, 6), phase(0.1, 2, 4, 3)),
      ticks(MINUTE_2),
      withCpu(phase(1.1, 7, 12, 8), phase(0.3, 4, 6, 5)),
    ]);
    expect(s).toEqual({
      cpu: { avgMs: 1, p99Ms: 7, maxMs: 12, slowMs: 7 },
      offCpu: { avgMs: 0.2, p99Ms: 4, maxMs: 6, slowMs: 4 },
    });
    expect(tickCpuText(s)).toBe('on-CPU 1.000/7.000/7.000, off-CPU 0.200/4.000/4.000');
  });

  it("adds on-CPU's user and system parts after the rest, where the server has them", () => {
    const s = tickCpuSummary([
      {
        ...withCpu(phase(0.9, 5, 9, 6), phase(0.1, 2, 4, 3)),
        cpuUser: phase(0.6, 4, 7, 5),
        cpuSystem: phase(0.3, 1, 2, 1),
      },
      withCpu(phase(1.1, 7, 12, 8), phase(0.3, 4, 6, 5)),
    ]);
    expect(s).toEqual({
      cpu: { avgMs: 1, p99Ms: 7, maxMs: 12, slowMs: 7 },
      offCpu: { avgMs: 0.2, p99Ms: 4, maxMs: 6, slowMs: 4 },
      cpuUser: { avgMs: 0.6, p99Ms: 4, maxMs: 7, slowMs: 5 },
      cpuSystem: { avgMs: 0.3, p99Ms: 1, maxMs: 2, slowMs: 1 },
    });
    expect(tickCpuText(s)).toBe(
      'on-CPU 1.000/7.000/7.000, off-CPU 0.200/4.000/4.000, ' +
        'user 0.600/4.000/5.000, sys 0.300/1.000/1.000',
    );
  });

  it('leaves both out of the phases', () => {
    const s = phaseSummary([withCpu(phase(0.9, 5, 9, 6), phase(0.1, 2, 4, 3))]);
    expect(Object.keys(s)).toEqual(['sim', 'bots', 'snapshots', 'sends', 'other']);
  });
});

describe('serverCpuSummary', () => {
  it('is null for a server without the CPU figures', () => {
    expect(serverCpuSummary(W0, [W1, W2])).toBeNull();
    expect(serverCpuSummary(null, [])).toBeNull();
  });

  it('is null when no server minute ended during the run', () => {
    expect(serverCpuSummary(L0, [L0, L0])).toBeNull();
  });

  it('sums each server minute once, after the start, with the time it covers', () => {
    const s = serverCpuSummary(L0, [L0, L1, L1, null, L2, L2]);
    expect(s).toEqual({
      minutes: 2,
      elu: { mean: 0.3, max: 0.32, seconds: 120 },
      sched: { seconds: 120, runMs: 35400, waitMs: 12000, slices: 17900 },
      cgroup: {
        version: 2,
        seconds: 120,
        usageMs: 38000,
        periods: 1200,
        throttled: 4,
        throttledMs: 16.5,
        limitCpus: 2,
      },
      pressure: { seconds: 120, someMs: 12000, fullMs: 6000 },
      hostPressure: { seconds: 120, someMs: 30000, fullMs: null },
      hostCpu: { seconds: 120, steal: 0.013, irq: 0.002, softirq: 0.004, idle: 0.66 },
    });
  });

  it("weights event-loop busy by each minute's length", () => {
    const first = { ...mac(minute([2, 1, 0.5], [2, 1], [1, 2]), 0.6), windowS: 20 };
    const s = serverCpuSummary(null, [first, mac(W1, 0.2)]);
    expect(s?.elu).toEqual({ mean: 0.3, max: 0.6, seconds: 80 });
  });

  it('keeps what a Mac server reports: event-loop busy only', () => {
    const s = serverCpuSummary(mac(W0, 0.01), [mac(W1, 0.015), mac(W2, 0.025)]);
    expect(s).toEqual({
      minutes: 2,
      elu: { mean: 0.02, max: 0.025, seconds: 120 },
      sched: null,
      cgroup: null,
      pressure: null,
      hostPressure: null,
      hostCpu: null,
    });
    expect(serverCpuSummaryText(s)).toBe('loop busy 2.0 % on average (busiest minute 2.5 %)');
  });

  it("weights the machine's CPU shares by each minute's length", () => {
    const first = { ...L1, windowS: 20, hostCpu: host(0.04, 0.004, 0.008, 0.2) };
    const s = serverCpuSummary(null, [first, { ...L2, hostCpu: host(0, 0, 0.004, 0.6) }]);
    expect(s?.hostCpu).toEqual({ seconds: 80, steal: 0.01, irq: 0.001, softirq: 0.005, idle: 0.5 });
  });

  it("takes the machine's CPU shares from the minutes that have them", () => {
    const s = serverCpuSummary(L0, [{ ...L1, hostCpu: null }, L2]);
    expect(s?.hostCpu).toEqual({
      seconds: 60,
      steal: 0.006,
      irq: 0.002,
      softirq: 0.002,
      idle: 0.7,
    });
    const gap = serverCpuSummary(null, [{ ...L1, hostCpu: { ...L1.hostCpu, irq: null } }]);
    expect(gap?.hostCpu).toEqual({
      seconds: 60,
      steal: 0.02,
      irq: null,
      softirq: 0.006,
      idle: 0.62,
    });
  });

  it("has no machine CPU shares from a server that doesn't report them", () => {
    const strip = ({ hostCpu: _, ...rest }: typeof L1) => rest;
    const s = serverCpuSummary(strip(L0), [strip(L1), strip(L2)]);
    expect(s?.hostCpu).toBeNull();
    expect(s?.sched).toEqual({ seconds: 120, runMs: 35400, waitMs: 12000, slices: 17900 });
    expect(serverCpuSummaryText(s)).not.toContain('host CPU');
    expect(cpuText(strip(L1))).not.toContain('host CPU');
  });

  it("is not null when a minute has only the machine's CPU shares", () => {
    const s = serverCpuSummary(null, [{ ...W1, hostCpu: host(0.02, 0.002, 0.006, 0.62) }]);
    expect(s?.hostCpu).toEqual({
      seconds: 60,
      steal: 0.02,
      irq: 0.002,
      softirq: 0.006,
      idle: 0.62,
    });
    expect(serverCpuSummaryText(s)).toBe(
      'host CPU: steal 2.0 %, irq 0.2 %, softirq 0.6 %, idle 62.0 %',
    );
  });

  it('leaves out a cgroup line the server could not read', () => {
    const root = {
      ...L1,
      cgroup: {
        version: 2,
        usageMs: 20000,
        periods: null,
        throttled: null,
        throttledMs: null,
        limitCpus: null,
      },
    };
    const s = serverCpuSummary(null, [root]);
    expect(s?.cgroup).toEqual({
      version: 2,
      seconds: 60,
      usageMs: 20000,
      periods: null,
      throttled: null,
      throttledMs: null,
      limitCpus: null,
    });
    expect(cpuText(root)).toContain('; cgroup v2: used 0.33 CPUs; CPU pressure');
  });
});

describe('texts', () => {
  it('are empty without figures', () => {
    expect(phasesText(undefined)).toBe('');
    expect(phasesText(null)).toBe('');
    expect(runtimeText(null)).toBe('');
    expect(runtimeText({ windowS: 60 })).toBe('');
    expect(runtimeSummaryText(null)).toBe('');
    expect(tickCpuText(null)).toBe('');
    expect(tickCpuText(ticks(MINUTE_1))).toBe('');
    expect(cpuText(null)).toBe('');
    expect(cpuText(W1)).toBe('');
    expect(cpuText(mac(W1, null as unknown as number))).toBe('');
    expect(cpuText({ ...W1, hostCpu: null })).toBe('');
    expect(cpuText({ ...W1, hostCpu: { steal: null } })).toBe('');
    expect(serverCpuSummaryText(null)).toBe('');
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

  it("give one tick's CPU as avg/p99/slow, with what the server has", () => {
    const t = { ...ticks(MINUTE_1), cpu: phase(0.95, 6.1, 9, 7.8), offCpu: null };
    expect(tickCpuText(t)).toBe('on-CPU 0.950/6.100/7.800');
  });

  it("give a server minute's CPU figures as shares of the minute", () => {
    expect(cpuText(L1)).toBe(
      'loop busy 32.0 %; main thread on CPU 31.0 %, waiting 12.0 %; ' +
        'cgroup v2: used 0.33 CPUs, quota 2 CPUs, throttled 3 of 600 periods (12.0 ms); ' +
        'CPU pressure: container 12.0 %, machine 26.7 %; ' +
        'host CPU: steal 2.0 %, irq 0.2 %, softirq 0.6 %, idle 62.0 %',
    );
    expect(cpuText(mac(W1, 0.015))).toBe('loop busy 1.5 %');
    const partial = { ...L1, hostCpu: { ...L1.hostCpu, irq: null } };
    expect(cpuText(partial)).toContain('; host CPU: steal 2.0 %, softirq 0.6 %, idle 62.0 %');
    const unlimited = { ...L1.cgroup, periods: 0, throttled: 0, throttledMs: 0, limitCpus: null };
    expect(cpuText({ ...L1, cgroup: unlimited })).toContain('; cgroup v2: used 0.33 CPUs; CPU');
    const half = { ...L1.cgroup, limitCpus: 0.5 };
    expect(cpuText({ ...L1, cgroup: half })).toContain('used 0.33 CPUs, quota 0.5 CPUs, throttled');
    const one = { ...L1.cgroup, usageMs: 60000, limitCpus: 1 };
    expect(cpuText({ ...L1, cgroup: one })).toContain('used 1 CPU, quota 1 CPU, throttled');
  });

  it('give the CPU summary over the minutes it covers', () => {
    expect(serverCpuSummaryText(serverCpuSummary(L0, [L1, L2]))).toBe(
      'loop busy 30.0 % on average (busiest minute 32.0 %); ' +
        'main thread on CPU 29.5 %, waiting 10.0 %; ' +
        'cgroup v2: used 0.32 CPUs, quota 2 CPUs, throttled 4 of 1200 periods (16.5 ms); ' +
        'CPU pressure: container 10.0 %, machine 25.0 %; ' +
        'host CPU: steal 1.3 %, irq 0.2 %, softirq 0.4 %, idle 66.0 %',
    );
  });
});

describe('drops', () => {
  const D0 = { frames: 1, commands: 2, pings: 0, control: 0, afterGap: 3 };
  const D1 = { frames: 3, commands: 1292, pings: 8, control: 0, afterGap: 1298 };
  /** A run's drops: `dropped` commands, `afterGap` of them after a silence. */
  const run = (dropped: number, afterGap: number) => ({
    frames: 0,
    commands: dropped,
    pings: 0,
    control: 0,
    afterGap,
  });

  it('are the change by limit between two readings, or null without the split', () => {
    expect(dropsBetween(D0, D1)).toEqual({
      frames: 2,
      commands: 1290,
      pings: 8,
      control: 0,
      afterGap: 1295,
    });
    expect(dropsBetween(undefined, D1)).toBeNull();
    expect(dropsBetween(D0, null)).toBeNull();
  });

  it('give each limit and how many came after a gap', () => {
    expect(droppedText(1300, dropsBetween(D0, D1))).toBe(
      'dropped 1300 (frames 2, commands 1290, pings 8, control 0, after a gap 1295)',
    );
    expect(droppedText(0, run(0, 0))).toBe('dropped 0');
    expect(droppedText(5, null)).toBe('dropped 5');
  });

  it('warn of a network stall when at least 90 % came after a gap, else abuse or a bug', () => {
    expect(dropsWarning(0, run(0, 0))).toBeNull();
    expect(dropsWarning(0, null)).toBeNull();
    expect(dropsWarning(5, null)).toBe("the server's rate limits dropped 5 frames or commands");
    expect(dropsWarning(1300, dropsBetween(D0, D1))).toBe(
      "the server's rate limits dropped 1300 items, 1295 of them in a burst after a silence on " +
        "their connection: probably a network stall on the soak machine's side, which held the " +
        'frames back and then let them through at once; not abuse or a client bug',
    );
    expect(dropsWarning(70, run(70, 63))).toContain(': probably a network stall');
    expect(dropsWarning(70, run(70, 62))).toBe(
      "the server's rate limits dropped 70 items, 62 of them in a burst after a silence on " +
        'their connection: probably abuse or a client bug (a client sending faster than the ' +
        'limits allow), not a network stall',
    );
    expect(dropsWarning(40, run(40, 0))).toContain('dropped 40 items, none of them in a burst');
  });
});

describe('interpolation means', () => {
  const tally = () => ({ n: 0, delayMs: 0, jitterMs: 0 });

  it("pool every bot's samples, leaving out those with an unknown figure", () => {
    const a = tally();
    const b = tally();
    addInterpSample(a, { interpDelayMs: 60, jitterMs: 2 });
    addInterpSample(a, { interpDelayMs: 80, jitterMs: 4 });
    addInterpSample(b, { interpDelayMs: 200, jitterMs: 30 });
    addInterpSample(b, { interpDelayMs: Number.NaN, jitterMs: 1 });
    addInterpSample(b, { interpDelayMs: 50, jitterMs: Number.NaN });
    expect(a).toEqual({ n: 2, delayMs: 140, jitterMs: 6 });
    expect(b).toEqual({ n: 1, delayMs: 200, jitterMs: 30 });
    const m = interpMeans([a, b, tally()]);
    expect(m.interpDelayMs).toBeCloseTo(340 / 3, 9);
    expect(m.snapshotJitterMs).toBeCloseTo(12, 9);
    expect(interpText(m)).toBe(
      'interpolation delay 113.3 ms and snapshot jitter 12.0 ms on average',
    );
  });

  it('are unknown without samples', () => {
    const m = interpMeans([tally()]);
    expect(m.interpDelayMs).toBeNaN();
    expect(m.snapshotJitterMs).toBeNaN();
    expect(interpMeans([]).interpDelayMs).toBeNaN();
    expect(interpText(m)).toBe('interpolation delay ? ms and snapshot jitter ? ms on average');
  });
});
