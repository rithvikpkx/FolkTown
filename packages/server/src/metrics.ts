/**
 * Server metrics: tick times (average, p50, p99 and max over the last minute of ticks) and where
 * the time goes (per phase of the tick, from the rooms' `StepTimes`; and on or off a CPU, from the
 * process CPU time per tick), late and skipped ticks, the runtime figures (runtime.ts: event loop,
 * GC, CPU waits and quota), traffic, and refused connections by reason. Served on `/metrics` and
 * logged once a minute.
 */
import type { StepTimes } from './contracts.ts';
import type { Logger } from './log.ts';
import type {
  CgroupCpu,
  CpuPressure,
  HostCpu,
  RuntimeSource,
  RuntimeStats,
  SchedStats,
} from './runtime.ts';
import { type CpuTime, every, systemClock, type TickerClock } from './ticker.ts';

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

/**
 * The rate limit that dropped an item (connection.ts): `frames`, whole frames before decoding;
 * `commands`, new commands; `pings`; `control`, `away` and `back`.
 */
export type DropKind = 'frames' | 'commands' | 'pings' | 'control';

export type DropCounts = Record<DropKind | 'afterGap', number>;

export interface MetricsSnapshot {
  uptimeS: number;
  ticks: TickStats & {
    count: number;
    late: number;
    skipped: number;
    /** The same window of ticks, split by phase. */
    phases: Record<TickPhase, PhaseStats>;
    /**
     * The same window again: `cpu`, the process CPU time used in each tick (every thread, so GC
     * and helper threads add to it; on a VM, so may steal: runtime.ts `HostCpu.steal`), and
     * `offCpu`, the rest of each tick (at least 0), a lower bound on its time off a CPU
     * (descheduled, throttled or blocked). Null if the ticker can't measure CPU time. Not phases:
     * they overlap the phases rather than adding up with them.
     */
    cpu: PhaseStats | null;
    /**
     * `cpu` split as the kernel counts it: `cpuUser` running our code (JavaScript, GC, TLS
     * encryption), `cpuSystem` in the kernel for us (socket writes, page faults). Linux divides
     * the time between the two by sampling at its scheduler tick (every 1 to 10 ms), so a single
     * tick's split is lumpy: the averages are sound, p99 and slow only rough.
     */
    cpuUser: PhaseStats | null;
    cpuSystem: PhaseStats | null;
    offCpu: PhaseStats | null;
  };
  traffic: {
    bytesIn: number;
    bytesOut: number;
    framesIn: number;
    framesOut: number;
    /** Items dropped by the rate limits. */
    dropped: number;
    /**
     * The same items by the limit that dropped them, and `afterGap`: how many of them (of every
     * kind) came in a burst after a silence on their socket (connection.ts `DROP_GAP_MS`), as
     * a backlog held up by a network stall does.
     */
    drops: DropCounts;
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
  /** Client commands clamped or rejected for out-of-range values (`V-NET-022`). */
  invalidCommands: number;
  /**
   * Event-loop, GC and CPU-wait figures over the last whole log interval; null without a
   * sampler.
   */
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

const ms2 = (n: number) => n.toFixed(2);

/** 'avg/p99/slow' of `s`, in milliseconds to two places. */
function triple(s: PhaseStats): string {
  return `${ms2(s.avgMs)}/${ms2(s.p99Ms)}/${ms2(s.slowMs)}`;
}

/** 'avg/slow' of `s`, in milliseconds to two places. */
function pair(s: PhaseStats): string {
  return `${ms2(s.avgMs)}/${ms2(s.slowMs)}`;
}

function schedText(s: SchedStats | null): string {
  if (s === null) return 'main thread wait unavailable';
  return `main thread ran ${s.runMs.toFixed(0)} ms, waited ${s.waitMs.toFixed(0)} ms for a CPU`;
}

function cgroupText(c: CgroupCpu | null): string {
  if (c === null) return 'cgroup unavailable';
  const parts = [`cgroup v${c.version}`];
  if (c.usageMs !== null) parts.push(`used ${c.usageMs.toFixed(0)} ms`);
  if (c.periods !== null && c.throttled !== null) {
    const ms = c.throttledMs === null ? '' : ` for ${c.throttledMs.toFixed(1)} ms`;
    parts.push(`throttled ${c.throttled} of ${c.periods} periods${ms}`);
  }
  parts.push(c.limitCpus === null ? 'no quota' : `quota ${c.limitCpus} CPUs`);
  return parts.join(', ');
}

function pressureText(p: CpuPressure | null): string {
  if (p === null) return 'unavailable';
  const full = p.fullAvg10 === null ? '' : `, full ${ms2(p.fullAvg10)} %`;
  return `some ${ms2(p.someAvg10)} %${full} (avg10), ${(p.someMs / 1000).toFixed(1)} s waited`;
}

function hostCpuText(h: HostCpu | null): string {
  if (h === null) return 'host CPU unavailable';
  const pct = (share: number) => `${(share * 100).toFixed(1)} %`;
  return (
    `host CPU steal ${pct(h.steal)}, irq ${pct(h.irq)}, softirq ${pct(h.softirq)}, ` +
    `idle ${pct(h.idle)}`
  );
}

/** ' (frames 3, commands 1, after a gap 4)': the nonzero drop counts, or '' when none. */
function dropsText(d: DropCounts): string {
  const parts: string[] = [];
  for (const kind of ['frames', 'commands', 'pings', 'control'] as const) {
    if (d[kind] > 0) parts.push(`${kind} ${d[kind]}`);
  }
  if (d.afterGap > 0) parts.push(`after a gap ${d.afterGap}`);
  return parts.length === 0 ? '' : ` (${parts.join(', ')})`;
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
  readonly drops: DropCounts = { frames: 0, commands: 0, pings: 0, control: 0, afterGap: 0 };
  accepted = 0;
  roomErrors = 0;
  roomsReclaimed = 0;
  invalidCommands = 0;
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
  /**
   * Per tick in `durations`' ring, the process CPU time, its user and system parts, and the rest
   * of the tick.
   */
  private readonly cpu = new Float64Array(TICK_WINDOW);
  private readonly cpuUser = new Float64Array(TICK_WINDOW);
  private readonly cpuSystem = new Float64Array(TICK_WINDOW);
  private readonly offCpu = new Float64Array(TICK_WINDOW);
  /** Ticks recorded with a CPU time. None: the ticker doesn't measure it. */
  private cpuTicks = 0;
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
   * rest of the tick counts as `other`, all of it when `times` is missing. `cpu` is the process
   * CPU time used during the tick; a tick without one counts as 0 on and off the CPU.
   */
  recordTick(durationMs: number, late: boolean, times?: StepTimes, cpu?: CpuTime): void {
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
    if (cpu === undefined) {
      this.cpu[i] = 0;
      this.cpuUser[i] = 0;
      this.cpuSystem[i] = 0;
      this.offCpu[i] = 0;
    } else {
      const cpuMs = cpu.userMs + cpu.systemMs;
      this.cpu[i] = cpuMs;
      this.cpuUser[i] = cpu.userMs;
      this.cpuSystem[i] = cpu.systemMs;
      this.offCpu[i] = Math.max(0, durationMs - cpuMs);
      this.cpuTicks++;
    }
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

  /**
   * `items` dropped by the `kind` rate limit; `afterGap`: they came in a burst after a silence
   * on their socket (connection.ts `DROP_GAP_MS`).
   */
  drop(items: number, kind: DropKind, afterGap = false): void {
    this.dropped += items;
    this.drops[kind] += items;
    if (afterGap) this.drops.afterGap += items;
  }

  roomError(): void {
    this.roomErrors++;
  }

  roomReclaimed(): void {
    this.roomsReclaimed++;
  }

  /** Counts out-of-range or malformed client commands clamped or rejected (`V-NET-022`). */
  invalidCommand(count = 1): void {
    this.invalidCommands += count;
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
    const threshold = this.slowThreshold();
    const out = {} as Record<TickPhase, PhaseStats>;
    for (const phase of TICK_PHASES) out[phase] = this.ringStats(this.phases[phase], threshold);
    return out;
  }

  /**
   * The process CPU time per tick, its user and system parts, and the rest of each tick, over the
   * same window as `tickStats`; null if no tick came with a CPU time.
   */
  cpuStats(): Record<'cpu' | 'cpuUser' | 'cpuSystem' | 'offCpu', PhaseStats> | null {
    if (this.cpuTicks === 0) return null;
    const threshold = this.slowThreshold();
    return {
      cpu: this.ringStats(this.cpu, threshold),
      cpuUser: this.ringStats(this.cpuUser, threshold),
      cpuSystem: this.ringStats(this.cpuSystem, threshold),
      offCpu: this.ringStats(this.offCpu, threshold),
    };
  }

  snapshot(): MetricsSnapshot {
    const cpu = this.cpuStats();
    return {
      uptimeS: this.uptimeS(),
      ticks: {
        count: this.ticks,
        late: this.lateTicks,
        skipped: this.skippedTicks,
        ...this.tickStats(),
        phases: this.phaseStats(),
        cpu: cpu?.cpu ?? null,
        cpuUser: cpu?.cpuUser ?? null,
        cpuSystem: cpu?.cpuSystem ?? null,
        offCpu: cpu?.offCpu ?? null,
      },
      traffic: {
        bytesIn: this.bytesIn,
        bytesOut: this.bytesOut,
        framesIn: this.framesIn,
        framesOut: this.framesOut,
        dropped: this.dropped,
        drops: { ...this.drops },
      },
      connections: {
        accepted: this.accepted,
        rejected: record(this.rejected),
        closed: record(this.closed),
      },
      roomErrors: this.roomErrors,
      roomsReclaimed: this.roomsReclaimed,
      invalidCommands: this.invalidCommands,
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
    const phases = TICK_PHASES.map((k) => `${k} ${pair(ph[k])}`).join(', ');
    const c = this.cpuStats();
    const cpu =
      c === null
        ? 'on-CPU unavailable'
        : `on-CPU avg/p99/slow ${triple(c.cpu)} ms (avg/slow: user ${pair(c.cpuUser)}, ` +
          `sys ${pair(c.cpuSystem)}), off-CPU ${triple(c.offCpu)} ms`;
    const rejected = [...this.rejected.entries()].map(([k, v]) => `${k} ${v}`).join(', ');
    return (
      `metrics: tick avg ${t.avgMs.toFixed(2)} ms, p50 ${t.p50Ms.toFixed(2)} ms, ` +
      `p99 ${t.p99Ms.toFixed(2)} ms, ` +
      `max ${t.maxMs.toFixed(2)} ms, ${rate('ticks').toFixed(1)}/s, late ${this.lateTicks}, ` +
      `skipped ${this.skippedTicks}; phases avg/slow ms: ${phases}; ${cpu}; ` +
      `rooms ${gauges.rooms}, players ${gauges.players}, ` +
      `connections ${gauges.connections}; in ${(rate('bytesIn') / 1024).toFixed(1)} KiB/s ` +
      `(${rate('framesIn').toFixed(0)} frames/s), ` +
      `out ${(rate('bytesOut') / 1024).toFixed(1)} KiB/s ` +
      `(${rate('framesOut').toFixed(0)} frames/s); ` +
      `dropped ${this.dropped}${dropsText(this.drops)}; ` +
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
      `; loop delay p99 ${r.eventLoop.p99Ms.toFixed(2)} ms ` +
      `(max ${r.eventLoop.maxMs.toFixed(2)}); ` +
      `gc ${r.gc.count} pauses ${r.gc.totalMs.toFixed(1)} ms (max ${r.gc.maxMs.toFixed(1)}) ` +
      `in ${r.windowS.toFixed(0)} s; elu ${r.elu.toFixed(2)}; ${schedText(r.sched)}; ` +
      `${cgroupText(r.cgroup)}; CPU pressure ${pressureText(r.pressure)}; ` +
      `host CPU pressure ${pressureText(r.hostPressure)}; ${hostCpuText(r.hostCpu)}`
    );
  }

  /** The tick time at or above which a tick counts as slow: the tick p99, so at least one tick. */
  private slowThreshold(): number {
    return this.filled === 0 ? 0 : quantile(this.sortedWindow(this.durations), 0.99);
  }

  /** `ring` over the window, with `slowMs` the mean over ticks at or above `threshold`. */
  private ringStats(ring: Float64Array, threshold: number): PhaseStats {
    const n = this.filled;
    if (n === 0) return { ...ZERO_PHASE };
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
    return {
      avgMs: round(sum / n),
      p99Ms: round(quantile(window, 0.99)),
      maxMs: round(window[n - 1] as number),
      slowMs: round(slowCount > 0 ? slowSum / slowCount : 0),
    };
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
