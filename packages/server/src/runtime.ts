/**
 * Runtime health for `/metrics` and the metrics log: event-loop delay (`monitorEventLoopDelay`)
 * and garbage-collection pauses (a `PerformanceObserver` on 'gc').
 *
 * Figures are kept per window. `rotate` closes the current window, and `stats` reports the closed
 * window until the next `rotate`; the metrics log rotates once a minute, so the log and `/metrics`
 * both show the last whole minute. Before the first `rotate` (or with the log off) `stats` reports
 * everything since the sampler started.
 */
import { monitorEventLoopDelay, PerformanceObserver } from 'node:perf_hooks';

/**
 * `monitorEventLoopDelay`'s sampling interval. Each sample is the time between two of its timer
 * callbacks, so it includes this interval, which `stats` takes off.
 */
export const LOOP_RESOLUTION_MS = 10;

export interface RuntimeStats {
  /** Seconds the figures cover. */
  windowS: number;
  /** How late the event loop ran its timers, beyond the sampling interval. */
  eventLoop: { meanMs: number; p50Ms: number; p99Ms: number; maxMs: number };
  /** GC pauses in the window. */
  gc: { count: number; totalMs: number; maxMs: number };
  /** GC pauses since the sampler started. */
  gcSinceStart: { count: number; totalMs: number };
}

export interface RuntimeSource {
  /** Closes the current window: `stats` reports it until the next `rotate`. */
  rotate(): void;
  stats(): RuntimeStats;
  /** Stops sampling. `stats` keeps answering with the figures it has. */
  stop(): void;
}

function round(n: number, places = 3): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}

/** Starts sampling now. `now` is in milliseconds and only measures the window length. */
export function startRuntimeSampler(now: () => number = () => performance.now()): RuntimeSource {
  const loop = monitorEventLoopDelay({ resolution: LOOP_RESOLUTION_MS });
  loop.enable();
  let windowStart = now();
  let gcCount = 0;
  let gcTotal = 0;
  let gcMax = 0;
  let allCount = 0;
  let allTotal = 0;
  let closed: RuntimeStats | null = null;
  let stopped = false;

  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      gcCount++;
      gcTotal += entry.duration;
      if (entry.duration > gcMax) gcMax = entry.duration;
      allCount++;
      allTotal += entry.duration;
    }
  });
  observer.observe({ entryTypes: ['gc'] });

  /** Histogram nanoseconds to milliseconds of delay beyond the sampling interval. */
  const delay = (ns: number) => round(Math.max(0, ns / 1e6 - LOOP_RESOLUTION_MS));

  function current(): RuntimeStats {
    const sampled = loop.count > 0;
    return {
      windowS: round(Math.max(0, now() - windowStart) / 1000, 1),
      eventLoop: {
        meanMs: sampled ? delay(loop.mean) : 0,
        p50Ms: sampled ? delay(loop.percentile(50)) : 0,
        p99Ms: sampled ? delay(loop.percentile(99)) : 0,
        maxMs: sampled ? delay(loop.max) : 0,
      },
      gc: { count: gcCount, totalMs: round(gcTotal), maxMs: round(gcMax) },
      gcSinceStart: { count: allCount, totalMs: round(allTotal) },
    };
  }

  return {
    rotate() {
      if (stopped) return;
      closed = current();
      loop.reset();
      gcCount = 0;
      gcTotal = 0;
      gcMax = 0;
      windowStart = now();
    },
    stats() {
      return closed ?? current();
    },
    stop() {
      if (stopped) return;
      closed ??= current();
      stopped = true;
      loop.disable();
      observer.disconnect();
    },
  };
}
