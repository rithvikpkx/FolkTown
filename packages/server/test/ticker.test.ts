import { describe, expect, it } from 'vitest';
import { type CpuTime, every, Ticker, type TickerClock } from '../src/ticker.ts';

/** A clock that only moves when told to, firing timers in time order. */
class FakeClock implements TickerClock {
  t = 0;
  private timers: { at: number; fn: () => void; id: number }[] = [];
  private nextId = 1;

  now(): number {
    return this.t;
  }

  setTimeout(fn: () => void, ms: number): unknown {
    const id = this.nextId++;
    this.timers.push({ at: this.t + ms, fn, id });
    return id;
  }

  clearTimeout(handle: unknown): void {
    this.timers = this.timers.filter((t) => t.id !== handle);
  }

  get pending(): number {
    return this.timers.length;
  }

  /** Moves time forward to `t + ms`, firing every timer due on the way. */
  advance(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      this.timers.sort((a, b) => a.at - b.at || a.id - b.id);
      const next = this.timers[0];
      if (next === undefined || next.at > end) break;
      this.timers.shift();
      this.t = Math.max(this.t, next.at);
      next.fn();
    }
    // A step may have moved the clock past `end` (a simulated stall); time never runs back.
    this.t = Math.max(this.t, end);
  }
}

function setup(stepCost = 0, maxCatchUp?: number) {
  const clock = new FakeClock();
  const durations: number[] = [];
  const lates: boolean[] = [];
  const skips: number[] = [];
  let stall = 0;
  const ticker = new Ticker({
    clock,
    maxCatchUp,
    step: () => {
      clock.t += stepCost + stall;
      stall = 0;
    },
    onTick: (ms, late) => {
      durations.push(ms);
      lates.push(late);
    },
    onSkip: (n) => skips.push(n),
  });
  const stallNext = (ms: number) => {
    stall = ms;
  };
  return { clock, ticker, durations, lates, skips, stallNext };
}

describe('Ticker', () => {
  it('runs 60 ticks a second on an absolute schedule', () => {
    const { clock, ticker, lates } = setup();
    ticker.start();
    clock.advance(1005);
    expect(ticker.ticks).toBe(60);
    clock.advance(9000);
    expect(ticker.ticks).toBe(600);
    expect(lates.every((l) => !l)).toBe(true);
    expect(ticker.lateTicks).toBe(0);
  });

  it('does not drift when each step takes time', () => {
    const { clock, ticker, durations } = setup(5);
    ticker.start();
    clock.advance(10_005);
    expect(ticker.ticks).toBe(600);
    expect(ticker.lateTicks).toBe(0);
    expect(durations.every((d) => d === 5)).toBe(true);
  });

  it('catches up after a short stall and counts the late ticks', () => {
    const { clock, ticker, lates, stallNext, skips } = setup();
    ticker.start();
    clock.advance(100);
    const before = ticker.ticks;
    stallNext(45); // the next step blocks for 45 ms: about 2.7 periods
    clock.advance(1000);
    expect(skips).toEqual([]);
    // The schedule is absolute, so every slot still runs: 1.1 s is 66 ticks.
    expect(ticker.ticks).toBe(66);
    expect(ticker.ticks - before).toBe(60);
    expect(ticker.lateTicks).toBeGreaterThanOrEqual(2);
    expect(lates.filter(Boolean).length).toBe(ticker.lateTicks);
  });

  it('runs at most maxCatchUp overdue ticks in one wake, then skips the backlog', () => {
    const { clock, ticker, stallNext, skips } = setup(0, 4);
    ticker.start();
    clock.advance(20); // tick 1 at 16.7
    expect(ticker.ticks).toBe(1);
    stallNext(500); // tick 2 (at 33.3) blocks until 533.3
    let wakeTicks = 0;
    const startTicks = ticker.ticks;
    clock.advance(14); // fires tick 2 at 33.3, which stalls to 533.3 and then catches up
    wakeTicks = ticker.ticks - startTicks;
    // Tick 2 plus 3 overdue ticks (the cap is 4 in one wake), then the rest is skipped.
    expect(wakeTicks).toBe(4);
    expect(skips.length).toBe(1);
    const skipped = skips[0] ?? 0;
    // 533.3 ms covers slots 2..32; 4 ran, so 27 were skipped.
    expect(skipped).toBe(27);
    expect(ticker.skippedTicks).toBe(27);
    // Afterwards the loop is back on its schedule: one tick per period.
    const after = ticker.ticks;
    clock.advance(1000);
    expect(ticker.ticks - after).toBe(60);
  });

  it('reports the phase within the current period', () => {
    const { clock, ticker } = setup();
    ticker.start();
    expect(ticker.phase()).toBe(0);
    clock.advance(17); // tick 1 due at 16.67
    expect(ticker.phase()).toBeCloseTo((17 - 1000 / 60) / (1000 / 60), 6);
    clock.advance(8);
    expect(ticker.phase()).toBeGreaterThan(0.4);
    expect(ticker.phase()).toBeLessThan(1);
    ticker.stop();
    clock.advance(100);
    expect(ticker.phase()).toBeLessThan(1);
  });

  it('keeps going when a step throws', () => {
    const clock = new FakeClock();
    const errors: unknown[] = [];
    let n = 0;
    const ticker = new Ticker({
      clock,
      step: () => {
        n++;
        if (n === 3) throw new Error('boom');
      },
      onError: (e) => errors.push(e),
    });
    ticker.start();
    clock.advance(200);
    expect(errors).toHaveLength(1);
    expect(ticker.ticks).toBe(12);
  });

  it('stops and restarts', () => {
    const { clock, ticker } = setup();
    ticker.start();
    ticker.start(); // no second timer chain
    clock.advance(100);
    expect(ticker.ticks).toBe(6);
    ticker.stop();
    expect(clock.pending).toBe(0);
    expect(ticker.isRunning).toBe(false);
    clock.advance(1000);
    expect(ticker.ticks).toBe(6);
    ticker.start();
    clock.advance(100);
    expect(ticker.ticks).toBe(12);
  });

  it('stops cleanly from inside a step', () => {
    const clock = new FakeClock();
    let ticker: Ticker | undefined;
    ticker = new Ticker({ clock, step: () => ticker?.stop() });
    ticker.start();
    clock.advance(1000);
    expect(ticker.ticks).toBe(1);
    expect(clock.pending).toBe(0);
  });

  it('rejects a bad rate', () => {
    expect(() => new Ticker({ step() {}, hz: 0 })).toThrow(RangeError);
  });

  it("passes each step's CPU time to onTick, around the step only", () => {
    const clock = new FakeClock();
    let user = 100;
    let system = 20;
    const ticks: [number, boolean, CpuTime | undefined][] = [];
    let n = 0;
    const ticker = new Ticker({
      clock,
      // Each reading takes 0.25 ms, which the step's duration leaves out.
      cpu: () => {
        clock.t += 0.25;
        return { userMs: user, systemMs: system };
      },
      step: () => {
        n++;
        // 4 ms of wall time, of which 1.5 ms (or 3 ms in a throwing step) on the CPU.
        clock.t += 4;
        user += n === 2 ? 2.5 : 1.25;
        system += n === 2 ? 0.5 : 0.25;
        if (n === 2) throw new Error('boom');
      },
      onTick: (ms, late, cpu) => {
        ticks.push([ms, late, cpu]);
        // Work between ticks doesn't count.
        user += 50;
        system += 5;
      },
      onError: () => {},
    });
    ticker.start();
    clock.advance(60);
    expect(ticks).toEqual([
      [4, false, { userMs: 1.25, systemMs: 0.25 }],
      [4, false, { userMs: 2.5, systemMs: 0.5 }],
      [4, false, { userMs: 1.25, systemMs: 0.25 }],
    ]);
    // Without a CPU clock, onTick gets undefined.
    const plain = setup(2);
    const seen: (CpuTime | undefined)[] = [];
    const bare = new Ticker({
      clock: plain.clock,
      step: () => {},
      onTick: (_ms, _late, cpu) => seen.push(cpu),
    });
    bare.start();
    plain.clock.advance(20);
    expect(seen).toEqual([undefined]);
  });
});

describe('every', () => {
  it('runs on the clock until stopped', () => {
    const clock = new FakeClock();
    const at: number[] = [];
    const stop = every(clock, 1000, () => at.push(clock.now()));
    clock.advance(3500);
    expect(at).toEqual([1000, 2000, 3000]);
    stop();
    expect(clock.pending).toBe(0);
    clock.advance(5000);
    expect(at).toHaveLength(3);
  });

  it('keeps going when a run throws, and stops from inside a run', () => {
    const clock = new FakeClock();
    let runs = 0;
    const stop = every(clock, 10, () => {
      runs++;
      if (runs === 2) throw new Error('boom');
      if (runs === 4) stop();
    });
    expect(() => clock.advance(25)).toThrow('boom');
    expect(clock.pending).toBe(1);
    clock.advance(100);
    expect(runs).toBe(4);
    expect(clock.pending).toBe(0);
  });
});
