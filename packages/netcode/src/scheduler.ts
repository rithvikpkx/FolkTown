/**
 * Injected time and timers. Netcode never reads a clock or starts a timer on its own: hosts pass a
 * `Scheduler` built from their clock and timers, and tests pass a `ManualClock`.
 */

/**
 * Milliseconds and one-shot timers. Wrap the host's globals in arrow functions, because browser
 * timers throw when they are called as methods of another object:
 * `{ now: () => performance.now(), setTimeout: (f, ms) => setTimeout(f, ms),
 *    clearTimeout: (h) => clearTimeout(h) }`.
 */
export interface Scheduler {
  /** Monotonic time, ms. */
  now(): number;
  /** Runs `fn` once, `ms` from now, and returns a handle for `clearTimeout`. */
  setTimeout(fn: () => void, ms: number): unknown;
  /** Cancels a pending timer. Spent or unknown handles are ignored. */
  clearTimeout(handle: unknown): void;
}

interface ManualTimer {
  id: number;
  at: number;
  fn: () => void;
}

/**
 * A clock that moves only when told to. Timers run in time order (insertion order on ties), each
 * seeing `now()` equal to its due time, including timers they schedule that fall due on the way.
 */
export class ManualClock implements Scheduler {
  private time: number;
  private nextId = 1;
  private readonly timers: ManualTimer[] = [];

  constructor(start = 0) {
    this.time = start;
  }

  now(): number {
    return this.time;
  }

  setTimeout(fn: () => void, ms: number): number {
    const id = this.nextId++;
    // biome-ignore lint/complexity/useMathMinMax: a NaN delay must mean 0, as in browsers
    const at = this.time + (ms > 0 ? ms : 0);
    let i = this.timers.length;
    while (i > 0 && (this.timers[i - 1] as ManualTimer).at > at) i--;
    this.timers.splice(i, 0, { id, at, fn });
    return id;
  }

  clearTimeout(handle: unknown): void {
    const i = this.timers.findIndex((t) => t.id === handle);
    if (i >= 0) this.timers.splice(i, 1);
  }

  /** Timers not yet run. */
  get pending(): number {
    return this.timers.length;
  }

  /** Moves time forward by `ms`, running every timer that falls due on the way. */
  advance(ms: number): void {
    this.advanceTo(this.time + ms);
  }

  /** Moves time to `t` (never backwards), running every timer due at or before it. */
  advanceTo(t: number): void {
    for (;;) {
      const next = this.timers[0];
      if (next === undefined || next.at > t) break;
      this.timers.shift();
      if (next.at > this.time) this.time = next.at;
      next.fn();
    }
    if (t > this.time) this.time = t;
  }

  /** Runs the timers that are due now, zero-delay timers included. */
  flush(): void {
    this.advanceTo(this.time);
  }
}
