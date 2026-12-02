/**
 * Server metrics: tick times (average, p50, p99 and max over the last minute of ticks), late and
 * skipped ticks, traffic, and refused connections by reason. Served on `/metrics` and logged
 * once a minute.
 */
import type { Logger } from './log.ts';
import { every, systemClock, type TickerClock } from './ticker.ts';

/** Ticks kept for the tick-time statistics: one minute at 60 Hz. */
export const TICK_WINDOW = 3600;

/** Live counts the metrics log line reports alongside its own counters. */
export interface Gauges {
  rooms: number;
  /** People in rooms: connected, away or held for a resume. */
  players: number;
  connections: number;
}

export interface TickStats {
  /** Ticks in the window the statistics cover. */
  samples: number;
  avgMs: number;
  /** The median. */
  p50Ms: number;
  p99Ms: number;
  maxMs: number;
}

export interface MetricsSnapshot {
  uptimeS: number;
  ticks: TickStats & { count: number; late: number; skipped: number };
  traffic: {
    bytesIn: number;
    bytesOut: number;
    framesIn: number;
    framesOut: number;
    /** Items dropped by the rate limits. */
    dropped: number;
  };
  connections: {
    /** Upgrades accepted since start. */
    accepted: number;
    /** Connections refused, before or at the hello, by reason. */
    rejected: Record<string, number>;
    /** Sockets closed by the server, by close code (or `keepalive`, `backpressure`). */
    closed: Record<string, number>;
  };
  /** Rooms closed because their step threw. */
  roomErrors: number;
  /** Lonely private rooms closed to make space for a public room. */
  roomsReclaimed: number;
}

interface Counters {
  at: number;
  ticks: number;
  bytesIn: number;
  bytesOut: number;
  framesIn: number;
  framesOut: number;
}

function round(n: number, places = 3): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}

function record(map: Map<string, number>): Record<string, number> {
  return Object.fromEntries([...map.entries()].sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** The nearest-rank `q` quantile of `sorted`, which is ascending and not empty. */
function quantile(sorted: Float64Array, q: number): number {
  const n = sorted.length;
  return sorted[Math.min(n - 1, Math.max(0, Math.ceil(n * q) - 1))] as number;
}

export class Metrics {
  ticks = 0;
  lateTicks = 0;
  skippedTicks = 0;
  bytesIn = 0;
  bytesOut = 0;
  framesIn = 0;
  framesOut = 0;
  dropped = 0;
  accepted = 0;
  roomErrors = 0;
  roomsReclaimed = 0;
  readonly rejected = new Map<string, number>();
  readonly closed = new Map<string, number>();

  private readonly now: () => number;
  private readonly startedAt: number;
  private readonly durations = new Float64Array(TICK_WINDOW);
  private readonly sorted = new Float64Array(TICK_WINDOW);
  private filled = 0;
  private head = 0;
  private last: Counters;

  /** `now` is in milliseconds. */
  constructor(now: () => number = () => performance.now()) {
    this.now = now;
    this.startedAt = now();
    this.last = this.counters();
  }

  recordTick(durationMs: number, late: boolean): void {
    this.ticks++;
    if (late) this.lateTicks++;
    this.durations[this.head] = durationMs;
    this.head = (this.head + 1) % TICK_WINDOW;
    if (this.filled < TICK_WINDOW) this.filled++;
  }

  recordSkip(ticks: number): void {
    this.skippedTicks += ticks;
  }

  /** A frame arrived from a client. */
  received(bytes: number): void {
    this.bytesIn += bytes;
    this.framesIn++;
  }

  /** A frame was sent to a client. */
  sent(bytes: number): void {
    this.bytesOut += bytes;
    this.framesOut++;
  }

  /** A connection was refused: at the upgrade (`origin`, `ip-sockets`, …) or at the hello. */
  reject(reason: string): void {
    this.rejected.set(reason, (this.rejected.get(reason) ?? 0) + 1);
  }

  /**
   * The server closed a socket with `code`, or cut it without a close frame (`keepalive`,
   * `backpressure`), or `ws` closed it for a protocol error (1002, 1007, 1009).
   */
  closedWith(code: number | string): void {
    const key = String(code);
    this.closed.set(key, (this.closed.get(key) ?? 0) + 1);
  }

  /** Commands, pings, control messages or frames dropped by a rate limit. */
  drop(items: number): void {
    this.dropped += items;
  }

  roomError(): void {
    this.roomErrors++;
  }

  roomReclaimed(): void {
    this.roomsReclaimed++;
  }

  /** Whole seconds since construction, on the injected clock. */
  uptimeS(): number {
    return Math.round((this.now() - this.startedAt) / 1000);
  }

  tickStats(): TickStats {
    const n = this.filled;
    if (n === 0) return { samples: 0, avgMs: 0, p50Ms: 0, p99Ms: 0, maxMs: 0 };
    const window = this.sorted.subarray(0, n);
    window.set(this.durations.subarray(0, n));
    window.sort();
    let sum = 0;
    for (let i = 0; i < n; i++) sum += window[i] as number;
    return {
      samples: n,
      avgMs: round(sum / n),
      p50Ms: round(quantile(window, 0.5)),
      p99Ms: round(quantile(window, 0.99)),
      maxMs: round(window[n - 1] as number),
    };
  }

  snapshot(): MetricsSnapshot {
    return {
      uptimeS: this.uptimeS(),
      ticks: {
        count: this.ticks,
        late: this.lateTicks,
        skipped: this.skippedTicks,
        ...this.tickStats(),
      },
      traffic: {
        bytesIn: this.bytesIn,
        bytesOut: this.bytesOut,
        framesIn: this.framesIn,
        framesOut: this.framesOut,
        dropped: this.dropped,
      },
      connections: {
        accepted: this.accepted,
        rejected: record(this.rejected),
        closed: record(this.closed),
      },
      roomErrors: this.roomErrors,
      roomsReclaimed: this.roomsReclaimed,
    };
  }

  /**
   * One line for the console: tick times, the counts in `gauges`, and traffic rates since the
   * previous call.
   */
  logLine(gauges: Gauges): string {
    const now = this.counters();
    const prev = this.last;
    this.last = now;
    const seconds = Math.max((now.at - prev.at) / 1000, 1e-3);
    const rate = (key: Exclude<keyof Counters, 'at'>) => (now[key] - prev[key]) / seconds;
    const t = this.tickStats();
    const rejected = [...this.rejected.entries()].map(([k, v]) => `${k} ${v}`).join(', ');
    return (
      `metrics: tick avg ${t.avgMs.toFixed(2)} ms, p50 ${t.p50Ms.toFixed(2)} ms, ` +
      `p99 ${t.p99Ms.toFixed(2)} ms, ` +
      `max ${t.maxMs.toFixed(2)} ms, ${rate('ticks').toFixed(1)}/s, late ${this.lateTicks}, ` +
      `skipped ${this.skippedTicks}; rooms ${gauges.rooms}, players ${gauges.players}, ` +
      `connections ${gauges.connections}; in ${(rate('bytesIn') / 1024).toFixed(1)} KiB/s ` +
      `(${rate('framesIn').toFixed(0)} frames/s), out ${(rate('bytesOut') / 1024).toFixed(1)} KiB/s ` +
      `(${rate('framesOut').toFixed(0)} frames/s); dropped ${this.dropped}; ` +
      `rejected ${rejected === '' ? 'none' : rejected}`
    );
  }

  /** Logs `logLine` every `everyMs` on `clock`'s timers. Returns a function that stops it. */
  startLogging(
    log: Logger,
    everyMs: number,
    gauges: () => Gauges,
    clock: TickerClock = systemClock,
  ): () => void {
    return every(clock, everyMs, () => log.info(this.logLine(gauges())));
  }

  private counters(): Counters {
    return {
      at: this.now(),
      ticks: this.ticks,
      bytesIn: this.bytesIn,
      bytesOut: this.bytesOut,
      framesIn: this.framesIn,
      framesOut: this.framesOut,
    };
  }
}
