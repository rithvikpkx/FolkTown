import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from '../src/log.ts';
import { Metrics, TICK_PHASES, TICK_WINDOW } from '../src/metrics.ts';
import type { RuntimeSource, RuntimeStats } from '../src/runtime.ts';
import type { TickerClock } from '../src/ticker.ts';

afterEach(() => {
  vi.useRealTimers();
});

const ZERO_PHASES = Object.fromEntries(
  TICK_PHASES.map((k) => [k, { avgMs: 0, p99Ms: 0, maxMs: 0, slowMs: 0 }]),
);

/** A runtime source whose window number goes up on each rotate. */
function fakeRuntime(
  parts: Partial<RuntimeStats> = {},
): RuntimeSource & { rotations: number; stopped: boolean } {
  const source = {
    rotations: 0,
    stopped: false,
    rotate() {
      source.rotations++;
    },
    stats(): RuntimeStats {
      const n = source.rotations;
      return {
        windowS: 60,
        eventLoop: { meanMs: 0.5, p50Ms: 0.25, p99Ms: 1.5 + n, maxMs: 12 },
        elu: 0.25,
        gc: { count: 3, totalMs: 4.5, maxMs: 2 },
        gcSinceStart: { count: 3 * (n + 1), totalMs: 4.5 * (n + 1) },
        sched: { runMs: 7500, waitMs: 250, slices: 9000 },
        cgroup: {
          version: 2,
          usageMs: 9000,
          periods: 600,
          throttled: 3,
          throttledMs: 12.5,
          limitCpus: 2,
        },
        pressure: { someAvg10: 4.1, someAvg60: 2, someMs: 2400, fullAvg10: 0, fullMs: 0 },
        hostPressure: { someAvg10: 1.5, someAvg60: 1, someMs: 800, fullAvg10: null, fullMs: null },
        hostCpu: { steal: 0.012, irq: 0.001, softirq: 0.004, idle: 0.62 },
        ...parts,
      };
    },
    stop() {
      source.stopped = true;
    },
  };
  return source;
}

describe('Metrics', () => {
  it('reports zeros before any tick', () => {
    const m = new Metrics(() => 0);
    expect(m.tickStats()).toEqual({ samples: 0, avgMs: 0, p50Ms: 0, p99Ms: 0, maxMs: 0 });
    expect(m.phaseStats()).toEqual(ZERO_PHASES);
    expect(m.snapshot()).toMatchObject({
      uptimeS: 0,
      ticks: { count: 0, late: 0, skipped: 0, phases: ZERO_PHASES },
      traffic: { bytesIn: 0, bytesOut: 0, framesIn: 0, framesOut: 0 },
      connections: { accepted: 0, rejected: {}, closed: {} },
      roomErrors: 0,
      roomsReclaimed: 0,
      invalidCommands: 0,
      runtime: null,
    });
  });

  it('computes average, median, p99 and max tick times', () => {
    const m = new Metrics(() => 0);
    for (let i = 1; i <= 100; i++) m.recordTick(i, i > 98);
    const s = m.tickStats();
    expect(s.samples).toBe(100);
    expect(s.avgMs).toBe(50.5);
    expect(s.p50Ms).toBe(50);
    expect(s.p99Ms).toBe(99);
    expect(s.maxMs).toBe(100);
    expect(m.lateTicks).toBe(2);
    expect(m.ticks).toBe(100);
    // Nearest rank: the middle tick of an odd count, the only tick of one.
    const odd = new Metrics(() => 0);
    for (const ms of [5, 1, 4, 2, 3]) odd.recordTick(ms, false);
    expect(odd.tickStats()).toMatchObject({ p50Ms: 3, p99Ms: 5 });
    const one = new Metrics(() => 0);
    one.recordTick(7, false);
    expect(one.tickStats()).toMatchObject({ avgMs: 7, p50Ms: 7, p99Ms: 7, maxMs: 7 });
  });

  it('keeps only the last minute of ticks for the statistics', () => {
    const m = new Metrics(() => 0);
    for (let i = 0; i < TICK_WINDOW; i++) m.recordTick(50, false);
    for (let i = 0; i < TICK_WINDOW; i++) m.recordTick(1, false);
    const s = m.tickStats();
    expect(s.samples).toBe(TICK_WINDOW);
    expect(s.maxMs).toBe(1);
    expect(s.avgMs).toBe(1);
    expect(m.ticks).toBe(2 * TICK_WINDOW);
    expect(m.phaseStats().other).toEqual({ avgMs: 1, p99Ms: 1, maxMs: 1, slowMs: 1 });
  });

  it('splits tick times into phases, with the rest as other', () => {
    const m = new Metrics(() => 0);
    // 49 quick ticks of 1 ms, then one slow tick of 10 ms that spent 5.5 ms in the sim. With 50
    // ticks the nearest-rank p99 is the slowest, so the slow tick alone is \"slow\".
    for (let i = 0; i < 49; i++) {
      m.recordTick(1, false, { sim: 0.5, bots: 0.25, snapshots: 0.125, sends: 0.0625 });
    }
    m.recordTick(10, true, { sim: 5.5, bots: 1.25, snapshots: 2.125, sends: 0.6875 });
    const p = m.phaseStats();
    expect(p.sim).toEqual({ avgMs: 0.6, p99Ms: 5.5, maxMs: 5.5, slowMs: 5.5 });
    expect(p.bots).toEqual({ avgMs: 0.27, p99Ms: 1.25, maxMs: 1.25, slowMs: 1.25 });
    expect(p.snapshots).toEqual({ avgMs: 0.165, p99Ms: 2.125, maxMs: 2.125, slowMs: 2.125 });
    expect(p.sends).toEqual({ avgMs: 0.075, p99Ms: 0.688, maxMs: 0.688, slowMs: 0.688 });
    // other = tick − phases: 0.0625 ms in each quick tick, 0.4375 ms in the slow one.
    expect(p.other).toEqual({ avgMs: 0.07, p99Ms: 0.438, maxMs: 0.438, slowMs: 0.438 });
    expect(m.snapshot().ticks.phases).toEqual(p);
    // A second 10 ms tick: both are at or above the tick p99 now, so slow is their mean.
    m.recordTick(10, false, { sim: 2, bots: 0, snapshots: 0, sends: 0 });
    expect(m.phaseStats().sim.slowMs).toBe(3.75);
  });

  it('counts a tick without phase times as other, and never less than zero', () => {
    const m = new Metrics(() => 0);
    m.recordTick(2, false);
    // Phases measured on another clock can add up to more than the tick.
    m.recordTick(1, false, { sim: 1, bots: 1, snapshots: 0, sends: 0 });
    const p = m.phaseStats();
    expect(p.other).toEqual({ avgMs: 1, p99Ms: 2, maxMs: 2, slowMs: 2 });
    expect(p.sim).toEqual({ avgMs: 0.5, p99Ms: 1, maxMs: 1, slowMs: 0 });
  });

  it("reports each tick's CPU time, its user and system parts, and the rest as off-CPU", () => {
    const m = new Metrics(() => 0);
    m.recordTick(1, false);
    expect(m.cpuStats()).toBeNull();
    expect(m.snapshot().ticks).toMatchObject({
      cpu: null,
      cpuUser: null,
      cpuSystem: null,
      offCpu: null,
    });
    // 48 more ticks of 1 ms with half of it on the CPU, then a 10 ms tick with only 2 ms on it: a
    // thread that waited 8 ms for a CPU. The first tick had no CPU time, which counts as 0.
    // A quarter of the CPU time is system time.
    for (let i = 0; i < 48; i++) {
      m.recordTick(1, false, undefined, { userMs: 0.375, systemMs: 0.125 });
    }
    m.recordTick(10, true, undefined, { userMs: 1.5, systemMs: 0.5 });
    const c = m.cpuStats();
    expect(c?.cpu).toEqual({ avgMs: 0.52, p99Ms: 2, maxMs: 2, slowMs: 2 });
    expect(c?.cpuUser).toEqual({ avgMs: 0.39, p99Ms: 1.5, maxMs: 1.5, slowMs: 1.5 });
    expect(c?.cpuSystem).toEqual({ avgMs: 0.13, p99Ms: 0.5, maxMs: 0.5, slowMs: 0.5 });
    expect(c?.offCpu).toEqual({ avgMs: 0.64, p99Ms: 8, maxMs: 8, slowMs: 8 });
    expect(m.snapshot().ticks).toMatchObject({
      cpu: c?.cpu,
      cpuUser: c?.cpuUser,
      cpuSystem: c?.cpuSystem,
      offCpu: c?.offCpu,
    });
    // Not a phase: the phases still add up to the tick.
    expect(Object.keys(m.phaseStats())).toEqual([...TICK_PHASES]);
    expect(m.logLine({ rooms: 1, players: 1, connections: 1 })).toContain(
      '; on-CPU avg/p99/slow 0.52/2.00/2.00 ms (avg/slow: user 0.39/1.50, sys 0.13/0.50), ' +
        'off-CPU 0.64/8.00/8.00 ms; rooms 1',
    );
    // CPU time read at a coarser resolution than the tick can come out above it: off-CPU is 0.
    const coarse = new Metrics(() => 0);
    coarse.recordTick(1, false, undefined, { userMs: 1, systemMs: 0.25 });
    expect(coarse.cpuStats()?.offCpu).toEqual({ avgMs: 0, p99Ms: 0, maxMs: 0, slowMs: 0 });
  });

  it('counts traffic, refusals, closes, room errors and reclaimed rooms', () => {
    let t = 0;
    const m = new Metrics(() => t);
    m.received(10);
    m.received(20);
    m.sent(100);
    m.recordSkip(3);
    m.reject('origin');
    m.reject('origin');
    m.reject('ip-sockets');
    m.closedWith(1012);
    m.closedWith(4007);
    m.closedWith(4007);
    m.closedWith('keepalive');
    m.drop(3, 'frames', true);
    m.drop(1, 'commands');
    m.roomError();
    m.roomReclaimed();
    m.roomReclaimed();
    m.invalidCommand();
    m.invalidCommand(3);
    m.accepted = 5;
    t = 61_000;
    expect(m.uptimeS()).toBe(61);
    expect(m.snapshot()).toEqual({
      uptimeS: 61,
      ticks: {
        count: 0,
        late: 0,
        skipped: 3,
        samples: 0,
        avgMs: 0,
        p50Ms: 0,
        p99Ms: 0,
        maxMs: 0,
        phases: ZERO_PHASES,
        cpu: null,
        cpuUser: null,
        cpuSystem: null,
        offCpu: null,
      },
      traffic: {
        bytesIn: 30,
        bytesOut: 100,
        framesIn: 2,
        framesOut: 1,
        dropped: 4,
        drops: { frames: 3, commands: 1, pings: 0, control: 0, afterGap: 3 },
      },
      connections: {
        accepted: 5,
        rejected: { 'ip-sockets': 1, origin: 2 },
        closed: { '1012': 1, '4007': 2, keepalive: 1 },
      },
      roomErrors: 1,
      roomsReclaimed: 2,
      invalidCommands: 4,
      runtime: null,
    });
  });

  it('logs rates since the previous line', () => {
    let t = 0;
    const m = new Metrics(() => t);
    for (let i = 0; i < 600; i++) m.recordTick(0.5, false);
    for (let i = 0; i < 100; i++) m.received(1024);
    m.reject('origin');
    t = 10_000;
    const line = m.logLine({ rooms: 2, players: 5, connections: 6 });
    expect(line).toContain('tick avg 0.50 ms');
    expect(line).toContain('60.0/s');
    expect(line).toContain(
      'phases avg/slow ms: sim 0.00/0.00, bots 0.00/0.00, snapshots 0.00/0.00, ' +
        'sends 0.00/0.00, other 0.50/0.50; on-CPU unavailable; rooms 2',
    );
    expect(line).toContain('rooms 2, players 5, connections 6');
    expect(line).toContain('in 10.0 KiB/s (10 frames/s)');
    expect(line).toContain('; dropped 0; rejected origin 1');
    expect(line).not.toContain('loop delay');
    // The drops since start, by limit and how many came after a gap.
    m.drop(3, 'frames', true);
    m.drop(1, 'commands');
    t = 20_000;
    const next = m.logLine({ rooms: 0, players: 0, connections: 0 });
    expect(next).toContain('0.0/s');
    expect(next).toContain('; dropped 4 (frames 3, commands 1, after a gap 3); rejected origin 1');
  });

  it('reports the runtime source in /metrics and the log, rotating it once a line', () => {
    let t = 0;
    const timer = { fn: null as (() => void) | null };
    const clock: TickerClock = {
      now: () => t,
      setTimeout: (fn) => {
        timer.fn = fn;
        return 1;
      },
      clearTimeout: () => {
        timer.fn = null;
      },
    };
    const runtime = fakeRuntime();
    const m = new Metrics(() => t, runtime);
    m.recordTick(2, false, { sim: 1, bots: 0.5, snapshots: 0.25, sends: 0.125 });
    expect(m.snapshot().runtime?.eventLoop.p99Ms).toBe(1.5);
    const lines: string[] = [];
    const log: Logger = { info: (s) => lines.push(s), warn() {}, error() {} };
    const stop = m.startLogging(
      log,
      60_000,
      () => ({ rooms: 1, players: 1, connections: 1 }),
      clock,
    );
    t = 60_000;
    timer.fn?.();
    expect(runtime.rotations).toBe(1);
    expect(lines[0]).toContain('sim 1.00/1.00, bots 0.50/0.50, snapshots 0.25/0.25');
    expect(lines[0]).toContain(
      '; loop delay p99 2.50 ms (max 12.00); gc 3 pauses 4.5 ms (max 2.0) in 60 s; elu 0.25; ' +
        'main thread ran 7500 ms, waited 250 ms for a CPU; ' +
        'cgroup v2, used 9000 ms, throttled 3 of 600 periods for 12.5 ms, quota 2 CPUs; ' +
        'CPU pressure some 4.10 %, full 0.00 % (avg10), 2.4 s waited; ' +
        'host CPU pressure some 1.50 % (avg10), 0.8 s waited; ' +
        'host CPU steal 1.2 %, irq 0.1 %, softirq 0.4 %, idle 62.0 %',
    );
    expect(lines[0]).toMatch(/idle 62\.0 %$/);
    expect(m.snapshot().runtime).toEqual(runtime.stats());
    stop();
  });

  it("logs what the runtime source can't read as unavailable", () => {
    const runtime = fakeRuntime({
      sched: null,
      cgroup: null,
      pressure: null,
      hostPressure: null,
      hostCpu: null,
    });
    const m = new Metrics(() => 0, runtime);
    const tail =
      'in 60 s; elu 0.25; main thread wait unavailable; cgroup unavailable; ' +
      'CPU pressure unavailable; host CPU pressure unavailable; host CPU unavailable';
    const line = m.logLine({ rooms: 0, players: 0, connections: 0 });
    expect(line.slice(-tail.length)).toBe(tail);
    // A cgroup v1 without cpuacct and without a quota, and a root cgroup without throttling.
    const v1 = fakeRuntime({
      cgroup: {
        version: 1,
        usageMs: null,
        periods: 10,
        throttled: 0,
        throttledMs: 0,
        limitCpus: null,
      },
    });
    expect(new Metrics(() => 0, v1).logLine({ rooms: 0, players: 0, connections: 0 })).toContain(
      '; cgroup v1, throttled 0 of 10 periods for 0.0 ms, no quota;',
    );
    const root = fakeRuntime({
      cgroup: {
        version: 2,
        usageMs: 5,
        periods: null,
        throttled: null,
        throttledMs: null,
        limitCpus: null,
      },
    });
    expect(new Metrics(() => 0, root).logLine({ rooms: 0, players: 0, connections: 0 })).toContain(
      '; cgroup v2, used 5 ms, no quota;',
    );
  });

  it('logs on an interval until stopped', () => {
    vi.useFakeTimers();
    const lines: string[] = [];
    const log: Logger = { info: (s) => lines.push(s), warn() {}, error() {} };
    const m = new Metrics();
    const stop = m.startLogging(log, 60_000, () => ({ rooms: 1, players: 1, connections: 1 }));
    vi.advanceTimersByTime(180_000);
    expect(lines).toHaveLength(3);
    stop();
    vi.advanceTimersByTime(180_000);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^metrics: /);
  });

  it("logs on the given clock's timers", () => {
    let t = 0;
    const timer = { fn: null as (() => void) | null, ms: 0 };
    const clock: TickerClock = {
      now: () => t,
      setTimeout: (fn, ms) => {
        timer.fn = fn;
        timer.ms = ms;
        return 1;
      },
      clearTimeout: () => {
        timer.fn = null;
      },
    };
    const lines: string[] = [];
    const log: Logger = { info: (s) => lines.push(s), warn() {}, error() {} };
    const m = new Metrics(() => t);
    const gauges = () => ({ rooms: 0, players: 0, connections: 0 });
    const stop = m.startLogging(log, 30_000, gauges, clock);
    for (let i = 0; i < 3; i++) {
      expect(timer.ms).toBe(30_000);
      t += 30_000;
      timer.fn?.();
    }
    expect(lines).toHaveLength(3);
    stop();
    expect(timer.fn).toBeNull();
  });
});
