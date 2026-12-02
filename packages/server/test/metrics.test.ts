import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from '../src/log.ts';
import { Metrics, TICK_WINDOW } from '../src/metrics.ts';
import type { TickerClock } from '../src/ticker.ts';

afterEach(() => {
  vi.useRealTimers();
});

describe('Metrics', () => {
  it('reports zeros before any tick', () => {
    const m = new Metrics(() => 0);
    expect(m.tickStats()).toEqual({ samples: 0, avgMs: 0, p50Ms: 0, p99Ms: 0, maxMs: 0 });
    expect(m.snapshot()).toMatchObject({
      uptimeS: 0,
      ticks: { count: 0, late: 0, skipped: 0 },
      traffic: { bytesIn: 0, bytesOut: 0, framesIn: 0, framesOut: 0 },
      connections: { accepted: 0, rejected: {}, closed: {} },
      roomErrors: 0,
      roomsReclaimed: 0,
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
    m.drop(4);
    m.roomError();
    m.roomReclaimed();
    m.roomReclaimed();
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
      },
      traffic: { bytesIn: 30, bytesOut: 100, framesIn: 2, framesOut: 1, dropped: 4 },
      connections: {
        accepted: 5,
        rejected: { 'ip-sockets': 1, origin: 2 },
        closed: { '1012': 1, '4007': 2, keepalive: 1 },
      },
      roomErrors: 1,
      roomsReclaimed: 2,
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
    expect(line).toContain('rooms 2, players 5, connections 6');
    expect(line).toContain('in 10.0 KiB/s (10 frames/s)');
    expect(line).toContain('rejected origin 1');
    t = 20_000;
    expect(m.logLine({ rooms: 0, players: 0, connections: 0 })).toContain('0.0/s');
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
