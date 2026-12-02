import { afterEach, describe, expect, it } from 'vitest';
import { type RuntimeSource, startRuntimeSampler } from '../src/runtime.ts';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Holds the event loop for `ms`. */
function block(ms: number): void {
  const until = performance.now() + ms;
  while (performance.now() < until) {
    // Busy.
  }
}

/** Makes plenty of short-lived garbage, enough for several young-generation collections. */
function churn(): number {
  let kept = 0;
  for (let i = 0; i < 40; i++) {
    const junk: { i: number; s: string }[] = [];
    for (let j = 0; j < 20_000; j++) junk.push({ i: j, s: `item ${j}` });
    kept += junk.length;
  }
  return kept;
}

let sampler: RuntimeSource | null = null;

afterEach(() => {
  sampler?.stop();
  sampler = null;
});

describe('startRuntimeSampler', () => {
  it('measures event-loop delay and GC pauses, per window', async () => {
    let t = 0;
    sampler = startRuntimeSampler(() => t);
    const empty = sampler.stats();
    expect(empty.eventLoop).toEqual({ meanMs: 0, p50Ms: 0, p99Ms: 0, maxMs: 0 });
    await sleep(40);
    block(150);
    expect(churn()).toBeGreaterThan(0);
    await sleep(60);
    t = 30_000;
    sampler.rotate();
    const first = sampler.stats();
    expect(first.windowS).toBe(30);
    expect(first.eventLoop.maxMs).toBeGreaterThanOrEqual(100);
    expect(first.eventLoop.p99Ms).toBeGreaterThan(0);
    expect(first.eventLoop.p50Ms).toBeLessThanOrEqual(first.eventLoop.p99Ms);
    expect(first.gc.count).toBeGreaterThan(0);
    expect(first.gc.totalMs).toBeGreaterThan(0);
    expect(first.gc.maxMs).toBeLessThanOrEqual(first.gc.totalMs);
    expect(first.gcSinceStart).toEqual({ count: first.gc.count, totalMs: first.gc.totalMs });

    // The closed window stays put while the next one fills.
    await sleep(60);
    expect(sampler.stats()).toEqual(first);
    t = 90_000;
    sampler.rotate();
    const second = sampler.stats();
    expect(second.windowS).toBe(60);
    // The 150 ms block was in the first window only.
    expect(second.eventLoop.maxMs).toBeLessThan(first.eventLoop.maxMs);
    expect(second.gcSinceStart.count).toBe(first.gc.count + second.gc.count);
  });

  it('keeps its figures after stop, and stops once', async () => {
    sampler = startRuntimeSampler();
    await sleep(30);
    sampler.stop();
    const frozen = sampler.stats();
    block(30);
    await sleep(30);
    sampler.rotate();
    sampler.stop();
    expect(sampler.stats()).toEqual(frozen);
  });
});
