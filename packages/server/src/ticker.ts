/**
 * The 60 Hz tick loop. One `setTimeout` chain on an absolute schedule, so the rate doesn't
 * drift with timer jitter or step time. After a stall it runs at most `maxCatchUp` overdue ticks
 * in one wake and skips the rest of the backlog, so a long pause can't snowball.
 *
 * The clock and timers are injected, so tests run it on a fake clock. `every` runs the server's
 * other repeating jobs (keepalive, the metrics log) on the same clock.
 */

/** Monotonic milliseconds and one-shot timers. */
export interface TickerClock {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const systemClock: TickerClock = {
  now: () => performance.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/**
 * Calls `fn` every `ms` on `clock`'s timers until the returned function is called. Each run arms
 * the next before calling `fn`, so an `fn` that throws doesn't end the chain; the period counts
 * from each run, so it may stretch by timer lateness but never bunches up.
 */
export function every(clock: TickerClock, ms: number, fn: () => void): () => void {
  let timer: unknown = null;
  let stopped = false;
  const run = (): void => {
    timer = stopped ? null : clock.setTimeout(run, ms);
    if (!stopped) fn();
  };
  timer = clock.setTimeout(run, ms);
  return () => {
    stopped = true;
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
  };
}

/** CPU time in milliseconds, split the way the kernel counts it (runtime.ts's `processCpu`). */
export interface CpuTime {
  /** Running the program's own code. */
  userMs: number;
  /** In the kernel on the program's behalf: system calls, page faults. */
  systemMs: number;
}

export interface TickerOptions {
  /** Runs one tick: every room's step. Errors are passed to `onError`; the loop carries on. */
  step: () => void;
  /** Ticks per second. Default 60. */
  hz?: number;
  /** Most overdue ticks run in one wake. Default 4. */
  maxCatchUp?: number;
  /**
   * After each tick: how long it took, whether it started over half a period late, and the
   * process CPU time used during it (undefined without `cpu`).
   */
  onTick?: (durationMs: number, late: boolean, cpu: CpuTime | undefined) => void;
  /** Overdue ticks dropped after a stall. */
  onSkip?: (ticks: number) => void;
  onError?: (err: unknown) => void;
  clock?: TickerClock;
  /**
   * The process's CPU time so far (runtime.ts's `processCpu`), read just before and after each
   * step for `onTick`'s `cpu`, outside the step's own clock readings so their cost stays out of
   * the duration. A tick whose CPU time is well under its duration spent the rest off a CPU.
   * Default: none.
   */
  cpu?: (() => CpuTime) | null;
}

/**
 * Timers can fire up to about a millisecond before the requested time (Node's loop clock counts
 * whole milliseconds), so a tick this close to its due time runs now instead of waking again.
 */
const EARLY_MS = 1;

/** The CPU time between two readings; undefined without them. */
function cpuUsed(start: CpuTime | null, end: CpuTime | null): CpuTime | undefined {
  if (start === null || end === null) return undefined;
  return { userMs: end.userMs - start.userMs, systemMs: end.systemMs - start.systemMs };
}

export class Ticker {
  readonly hz: number;
  readonly periodMs: number;
  /** Ticks run since construction. */
  ticks = 0;
  /** Ticks that started more than half a period after their due time. */
  lateTicks = 0;
  /** Overdue ticks dropped after stalls. */
  skippedTicks = 0;

  private readonly step: () => void;
  private readonly maxCatchUp: number;
  private readonly onTick: (durationMs: number, late: boolean, cpu: CpuTime | undefined) => void;
  private readonly onSkip: (ticks: number) => void;
  private readonly onError: (err: unknown) => void;
  private readonly clock: TickerClock;
  private readonly cpu: (() => CpuTime) | null;
  private running = false;
  private timer: unknown = null;
  /** The schedule: tick slot n is due at `origin + n * periodMs`. */
  private origin = 0;
  private slot = 0;
  /** When the last tick was due, for `phase()`. */
  private lastDueAt = 0;

  constructor(options: TickerOptions) {
    const hz = options.hz ?? 60;
    if (!(hz > 0 && hz <= 1000)) throw new RangeError(`ticker hz must be 0..1000, got ${hz}`);
    this.hz = hz;
    this.periodMs = 1000 / hz;
    this.step = options.step;
    this.maxCatchUp = Math.max(1, Math.floor(options.maxCatchUp ?? 4));
    this.onTick = options.onTick ?? (() => {});
    this.onSkip = options.onSkip ?? (() => {});
    this.onError = options.onError ?? (() => {});
    this.clock = options.clock ?? systemClock;
    this.cpu = options.cpu ?? null;
  }

  get isRunning(): boolean {
    return this.running;
  }

  /** Starts ticking; the first tick is due one period from now. */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.origin = this.clock.now();
    this.slot = 1;
    this.lastDueAt = this.origin;
    this.schedule();
  }

  stop(): void {
    this.running = false;
    if (this.timer !== null) this.clock.clearTimeout(this.timer);
    this.timer = null;
  }

  /** The fraction of a period since the last tick was due, in [0, 1). Pongs carry it. */
  phase(): number {
    const p = (this.clock.now() - this.lastDueAt) / this.periodMs;
    if (!(p > 0)) return 0;
    return p < 1 ? p : 1 - 1e-9;
  }

  private dueAt(slot: number): number {
    return this.origin + slot * this.periodMs;
  }

  private schedule(): void {
    const delay = Math.max(0, this.dueAt(this.slot) - this.clock.now());
    this.timer = this.clock.setTimeout(this.wake, delay);
  }

  private readonly wake = (): void => {
    this.timer = null;
    if (!this.running) return;
    let now = this.clock.now();
    let ran = 0;
    while (this.running && ran < this.maxCatchUp && now + EARLY_MS >= this.dueAt(this.slot)) {
      const due = this.dueAt(this.slot);
      const late = now - due > this.periodMs / 2;
      // The wall clock is read inside the CPU readings, so their own cost stays out of the
      // duration.
      const cpu = this.cpu;
      const cpuStart = cpu === null ? null : cpu();
      const started = cpu === null ? now : this.clock.now();
      try {
        this.step();
      } catch (err) {
        this.onError(err);
      }
      now = this.clock.now();
      const cpuEnd = cpu === null ? null : cpu();
      this.ticks++;
      if (late) this.lateTicks++;
      this.lastDueAt = due;
      this.slot++;
      ran++;
      this.onTick(now - started, late, cpuUsed(cpuStart, cpuEnd));
    }
    if (!this.running) return;
    const due = this.dueAt(this.slot);
    if (now + EARLY_MS >= due) {
      // Still behind after the catch-up allowance: drop the backlog and carry on from now.
      const behind = Math.floor((now - due) / this.periodMs) + 1;
      this.skippedTicks += behind;
      this.slot += behind;
      this.lastDueAt = this.dueAt(this.slot - 1);
      this.onSkip(behind);
    }
    this.schedule();
  };
}
