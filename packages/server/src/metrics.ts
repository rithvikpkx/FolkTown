/**
 * Server metrics: tick times (average, p50, p99 and max over the last minute of ticks) and where
 * the time goes (per phase of the tick, from the rooms' `StepTimes`), late and skipped ticks,
 * event-loop delay and GC pauses (runtime.ts), traffic, and refused connections by reason. Served
 * on `/metrics` and logged once a minute.
 */
import type { StepTimes } from './contracts.ts';
import type { Logger } from './log.ts';
import type { RuntimeSource, RuntimeStats } from './runtime.ts';
import { every, systemClock, type TickerClock } from './ticker.ts';

/** Ticks kept for the tick-time statistics: one minute at 60 Hz. */
export const TICK_WINDOW = 3600;

/**
 * The phases a tick's time is split into: the rooms' four `StepTimes`, and `other` for the rest
 * of the tick (rooms.ts's timers, and any room that doesn't measure).
 */
export const TICK_PHASES = ['sim', 'bots', 'snapshots', 'sends', 'other'] as const;
export type TickPhase = (typeof TICK_PHASES)[number];

export interface PhaseStats {
  /** Mean time per tick over the window. */
  avgMs: number;
  p99Ms: number;
  maxMs: number;
  /**
   * Mean time in the slow ticks: those at or above the tick p99. Shows where the slow ticks'
   * time goes.
   */
  slowMs: number;
}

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
  ticks: TickStats & {
    count: number;
    late: number;
    skipped: number;
    /** The same window of ticks, split by phase. */
    phases: Record<TickPhase, PhaseStats>;
  };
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
  /** Event-loop delay and GC pauses over the last whole log interval; null without a sampler. */
  runtime: RuntimeStats | null;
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

const ZERO_PHASE: PhaseStats = { avgMs: 0, p99Ms: 0, maxMs: 0, slowMs: 0 };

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
  private readonly runtime: RuntimeSource | null;
  private readonly startedAt: number;
  private readonly durations = new Float64Array(TICK_WINDOW);
  /** Per phase, the time of each tick in `durations`' ring. */
  private readonly phases: Record<TickPhase, Float64Array> = {
    sim: new Float64Array(TICK_WINDOW),
    bots: new Float64Array(TICK_WINDOW),
    snapshots: new Float64Array(TICK_WINDOW),
    sends: new Float64Array(TICK_WINDOW),
    other: new Float64Array(TICK_WINDOW),
  };
  private readonly sorted = new Float64Array(TICK_WINDOW);
  private filled = 0;
  private head = 0;
  private last: Counters;

  /**
   * `now` is in milliseconds. `runtime` supplies the event-loop and GC figures; the metrics log
   * rotates its window once a line.
   */
  constructor(now: () => number = () => performance.now(), runtime: RuntimeSource | null = null) {
    this.now = now;
    this.runtime = runtime;
    this.startedAt = now();
    this.last = this.counters();
  }

  /**
   * A tick took `durationMs`. `times` is how long its phases took (rooms.ts's `stepTimes`); the
   * rest of the tick counts as `other`, all of it when `times` is missing.
   */
  recordTick(durationMs: number, late: boolean, times?: StepTimes): void {
    this.ticks++;
    if (late) this.lateTicks++;
    const i = this.head;
    this.durations[i] = durationMs;
    const p = this.phases;
    const sim = times?.sim ?? 0;
    const bots = times?.bots ?? 0;
    const snapshots = times?.snapshots ?? 0;
    const sends = times?.sends ?? 0;
    p.sim[i] = sim;
    p.bots[i] = bots;
    p.snapshots[i] = snapshots;
    p.sends[i] = sends;
    p.other[i] = Math.max(0, durationMs - sim - bots - snapshots - sends);
    this.head = (i + 1) % TICK_WINDOW;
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
    const window = this.sortedWindow(this.durations);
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

  /** Each phase over the same window as `tickStats`. */
  phaseStats(): Record<TickPhase, PhaseStats> {
    const n = this.filled;
    const out = {} as Record<TickPhase, PhaseStats>;
    if (n === 0) {
      for (const phase of TICK_PHASES) out[phase] = { ...ZERO_PHASE };
      return out;
    }
    // The slow ticks: at or above the tick p99 (at least one tick).
    const threshold = quantile(this.sortedWindow(this.durations), 0.99);
    for (const phase of TICK_PHASES) {
      const ring = this.phases[phase];
      let sum = 0;
      let slowSum = 0;
      let slowCount = 0;
      for (let i = 0; i < n; i++) {
        const ms = ring[i] as number;
        sum += ms;
        if ((this.durations[i] as number) >= threshold) {
          slowSum += ms;
          slowCount++;
        }
      }
      const window = this.sortedWindow(ring);
      out[phase] = {
        avgMs: round(sum / n),
        p99Ms: round(quantile(window, 0.99)),
        maxMs: round(window[n - 1] as number),
        slowMs: round(slowCount > 0 ? slowSum / slowCount : 0),
      };
    }
    return out;
  }

  snapshot(): MetricsSnapshot {
    return {
      uptimeS: this.uptimeS(),
      ticks: {
        count: this.ticks,
        late: this.lateTicks,
        skipped: this.skippedTicks,
        ...this.tickStats(),
        phases: this.phaseStats(),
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
      runtime: this.runtime?.stats() ?? null,
    };
  }

  /**
   * One line for the console: tick times and their phases, the counts in `gauges`, traffic rates
   * since the previous call, and the runtime figures.
   */
  logLine(gauges: Gauges): string {
    const now = this.counters();
    const prev = this.last;
    this.last = now;
    const seconds = Math.max((now.at - prev.at) / 1000, 1e-3);
    const rate = (key: Exclude<keyof Counters, 'at'>) => (now[key] - prev[key]) / seconds;
    const t = this.tickStats();
    const ph = this.phaseStats();
    const phases = TICK_PHASES.map(
      (k) => `${k} ${ph[k].avgMs.toFixed(2)}/${ph[k].slowMs.toFixed(2)}`,
    ).join(', ');
    const rejected = [...this.rejected.entries()].map(([k, v]) => `${k} ${v}`).join(', ');
    return (
      `metrics: tick avg ${t.avgMs.toFixed(2)} ms, p50 ${t.p50Ms.toFixed(2)} ms, ` +
      `p99 ${t.p99Ms.toFixed(2)} ms, ` +
      `max ${t.maxMs.toFixed(2)} ms, ${rate('ticks').toFixed(1)}/s, late ${this.lateTicks}, ` +
      `skipped ${this.skippedTicks}; phases avg/slow ms: ${phases}; ` +
      `rooms ${gauges.rooms}, players ${gauges.players}, ` +
      `connections ${gauges.connections}; in ${(rate('bytesIn') / 1024).toFixed(1)} KiB/s ` +
      `(${rate('framesIn').toFixed(0)} frames/s), out ${(rate('bytesOut') / 1024).toFixed(1)} KiB/s ` +
      `(${rate('framesOut').toFixed(0)} frames/s); dropped ${this.dropped}; ` +
      `rejected ${rejected === '' ? 'none' : rejected}` +
      this.runtimeText()
    );
  }

  /**
   * Logs `logLine` every `everyMs` on `clock`'s timers, rotating the runtime window first so each
   * line reports the interval that just ended. Returns a function that stops it.
   */
  startLogging(
    log: Logger,
    everyMs: number,
    gauges: () => Gauges,
    clock: TickerClock = systemClock,
  ): () => void {
    return every(clock, everyMs, () => {
      this.runtime?.rotate();
      log.info(this.logLine(gauges()));
    });
  }

  /** The runtime part of the log line, or '' without a sampler. */
  private runtimeText(): string {
    const r = this.runtime?.stats();
    if (!r) return '';
    return (
      `; loop delay p99 ${r.eventLoop.p99Ms.toFixed(2)} ms (max ${r.eventLoop.maxMs.toFixed(2)}); ` +
      `gc ${r.gc.count} pauses ${r.gc.totalMs.toFixed(1)} ms (max ${r.gc.maxMs.toFixed(1)}) ` +
      `in ${r.windowS.toFixed(0)} s`
    );
  }

  /** The window's samples of `ring`, sorted ascending, in the shared scratch array. */
  private sortedWindow(ring: Float64Array): Float64Array {
    const window = this.sorted.subarray(0, this.filled);
    window.set(ring.subarray(0, this.filled));
    return window.sort();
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
