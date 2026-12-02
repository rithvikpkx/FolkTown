/**
 * A lag simulator: wraps a Transport and delays its frames in both directions, as a congested
 * network would, for `?lag=150&jitter=40` in the browser and for tests.
 *
 * The stream stays reliable and ordered, like TCP: a frame never overtakes an earlier one, so a
 * late frame holds back those behind it (head-of-line blocking). Per direction, a frame's
 * arrival is `max(previous arrival, link free + delay ± jitter)`, where the link is busy for
 * `bytes / bytesPerSecond` per frame, and an arrival inside a stall moves to the stall's end.
 * Jitter is uniform and seeded, one stream per direction, so runs repeat exactly.
 */

import { Rng } from '@folktown/sim/saltline';
import type { Scheduler } from './scheduler.ts';
import {
  type CloseHandler,
  copyBytes,
  frameBytes,
  Inbox,
  type MessageHandler,
  type Transport,
  type TransportData,
} from './transport.ts';

export interface LagOptions {
  /** One-way delay added to every frame, in each direction, ms. */
  delayMs?: number;
  /** One-way jitter: each frame's delay varies uniformly by ±jitterMs (never below zero). */
  jitterMs?: number;
  /** Seed for the jitter streams. Read once, when the simulator is created. */
  seed?: number;
  /** Link capacity per direction, bytes per second; 0 is unlimited. */
  bytesPerSecond?: number;
  /** Periodic stalls in both directions: the last `stallMs` of every `stallEveryMs`. */
  stallEveryMs?: number;
  stallMs?: number;
}

export interface LagTransport extends Transport {
  /** The options in force, with defaults filled in. */
  readonly options: Readonly<Required<LagOptions>>;
  /** Changes options for frames sent from now on (the seed is not reread). */
  configure(options: LagOptions): void;
  /** Stops both directions for `ms` from now: frames due in that window arrive at its end. */
  stall(ms: number): void;
}

/**
 * Lag options for a round trip of `rttMs` that varies by about ±`rttJitterMs`: half of each per
 * direction. `?lag=150&jitter=40` is `rttLag(150, 40)`, that is `{ delayMs: 75, jitterMs: 20 }`.
 */
export function rttLag(rttMs: number, rttJitterMs = 0, seed = 1): LagOptions {
  return { delayMs: Math.max(0, rttMs) / 2, jitterMs: Math.max(0, rttJitterMs) / 2, seed };
}

/**
 * Wraps `inner` in a lag simulator timed by `scheduler`. With all options zero, frames pass
 * straight through. A local `close` reaches `inner` after the frames sent before it; a remote
 * close is delivered after the frames received before it.
 */
export function lagsim(inner: Transport, options: LagOptions, scheduler: Scheduler): LagTransport {
  return new LagSim(inner, options, scheduler);
}

interface Queued {
  /** Null marks a close. */
  data: ArrayBuffer | string | null;
  at: number;
  bytes: number;
  code: number;
  reason: string;
}

class Lane {
  readonly queue: Queued[] = [];
  readonly rng: Rng;
  linkFree = Number.NEGATIVE_INFINITY;
  lastArrival = Number.NEGATIVE_INFINITY;
  bytes = 0;
  timer: unknown = null;
  timerAt = Number.POSITIVE_INFINITY;

  constructor(rng: Rng) {
    this.rng = rng;
  }
}

function nonNegative(v: number | undefined): number {
  return v !== undefined && Number.isFinite(v) && v > 0 ? v : 0;
}

function normalize(o: LagOptions): Required<LagOptions> {
  return {
    delayMs: nonNegative(o.delayMs),
    jitterMs: nonNegative(o.jitterMs),
    seed: o.seed !== undefined && Number.isFinite(o.seed) ? o.seed >>> 0 : 1,
    bytesPerSecond: nonNegative(o.bytesPerSecond),
    stallEveryMs: nonNegative(o.stallEveryMs),
    stallMs: nonNegative(o.stallMs),
  };
}

class LagSim implements LagTransport {
  private readonly inner: Transport;
  private readonly clock: Scheduler;
  private opts: Required<LagOptions>;
  private readonly origin: number;
  /** Local to remote. */
  private readonly up: Lane;
  /** Remote to local. */
  private readonly down: Lane;
  private readonly inbox: Inbox;
  private stallStart = Number.NEGATIVE_INFINITY;
  private stallEnd = Number.NEGATIVE_INFINITY;
  private localClosed = false;
  private remoteClosed = false;

  constructor(inner: Transport, options: LagOptions, clock: Scheduler) {
    this.inner = inner;
    this.clock = clock;
    this.opts = normalize(options);
    this.origin = clock.now();
    this.up = new Lane(new Rng().seed(this.opts.seed, 1, 0));
    this.down = new Lane(new Rng().seed(this.opts.seed, 2, 0));
    this.inbox = new Inbox((fn) => {
      clock.setTimeout(fn, 0);
    }, false);
    inner.onMessage((data) => {
      if (!this.localClosed) this.enqueue(this.down, data, frameBytes(data), 0, '');
    });
    inner.onClose((code, reason) => {
      if (this.localClosed || this.remoteClosed) return;
      this.remoteClosed = true;
      this.enqueue(this.down, null, 0, code, reason);
    });
  }

  get options(): Readonly<Required<LagOptions>> {
    return this.opts;
  }

  get bufferedAmount(): number {
    return this.inner.bufferedAmount + this.up.bytes;
  }

  configure(options: LagOptions): void {
    this.opts = normalize({ ...this.opts, ...options });
  }

  stall(ms: number): void {
    if (!(ms > 0)) return;
    const now = this.clock.now();
    if (now >= this.stallEnd) this.stallStart = now;
    this.stallEnd = Math.max(this.stallEnd, now + ms);
    for (const lane of [this.up, this.down]) {
      for (const q of lane.queue) {
        if (q.at >= this.stallStart && q.at < this.stallEnd) q.at = this.stallEnd;
      }
      if (lane.lastArrival >= this.stallStart && lane.lastArrival < this.stallEnd) {
        lane.lastArrival = this.stallEnd;
      }
      this.schedule(lane);
    }
  }

  send(data: TransportData): void {
    if (this.localClosed || this.remoteClosed) return;
    const copy = typeof data === 'string' ? data : copyBytes(data);
    this.enqueue(this.up, copy, frameBytes(copy), 0, '');
  }

  onMessage(fn: MessageHandler | null): void {
    this.inbox.setMessageHandler(fn);
  }

  onClose(fn: CloseHandler | null): void {
    this.inbox.setCloseHandler(fn);
  }

  close(code?: number, reason?: string): void {
    if (this.localClosed) return;
    this.localClosed = true;
    this.inbox.stop();
    this.clear(this.down);
    if (this.remoteClosed) {
      this.clear(this.up);
      this.inner.close(code, reason);
      return;
    }
    this.enqueue(this.up, null, 0, code ?? 1000, reason ?? '');
  }

  private enqueue(
    lane: Lane,
    data: ArrayBuffer | string | null,
    bytes: number,
    code: number,
    reason: string,
  ): void {
    const now = this.clock.now();
    const at = this.arrival(lane, bytes, now, data === null);
    if (lane.queue.length === 0 && at <= now) {
      this.deliver(lane, data, code, reason);
      return;
    }
    lane.queue.push({ data, at, bytes, code, reason });
    lane.bytes += bytes;
    this.schedule(lane);
  }

  private arrival(lane: Lane, bytes: number, now: number, isClose: boolean): number {
    const o = this.opts;
    const start = Math.max(now, lane.linkFree);
    lane.linkFree = start + (o.bytesPerSecond > 0 ? (bytes * 1000) / o.bytesPerSecond : 0);
    const jitter = !isClose && o.jitterMs > 0 ? (lane.rng.float() * 2 - 1) * o.jitterMs : 0;
    const due = lane.linkFree + Math.max(0, o.delayMs + jitter);
    const at = this.afterStalls(Math.max(due, lane.lastArrival));
    lane.lastArrival = at;
    return at;
  }

  private afterStalls(at: number): number {
    let t = at;
    if (t >= this.stallStart && t < this.stallEnd) t = this.stallEnd;
    const every = this.opts.stallEveryMs;
    const stallMs = Math.min(this.opts.stallMs, every);
    if (every > 0 && stallMs > 0) {
      const phase = (((t - this.origin) % every) + every) % every;
      if (phase >= every - stallMs) t += every - phase;
    }
    return t;
  }

  private schedule(lane: Lane): void {
    const head = lane.queue[0];
    if (head !== undefined && lane.timer !== null && lane.timerAt === head.at) return;
    if (lane.timer !== null) {
      this.clock.clearTimeout(lane.timer);
      lane.timer = null;
      lane.timerAt = Number.POSITIVE_INFINITY;
    }
    if (head === undefined) return;
    const at = head.at;
    lane.timerAt = at;
    lane.timer = this.clock.setTimeout(
      () => {
        lane.timer = null;
        lane.timerAt = Number.POSITIVE_INFINITY;
        this.drain(lane, at);
      },
      Math.max(0, at - this.clock.now()),
    );
  }

  /** Delivers every frame due by now; `firedFor` covers timers that fire a little early. */
  private drain(lane: Lane, firedFor: number): void {
    const now = Math.max(this.clock.now(), firedFor);
    for (;;) {
      const q = lane.queue[0];
      if (q === undefined || q.at > now) break;
      lane.queue.shift();
      lane.bytes -= q.bytes;
      this.deliver(lane, q.data, q.code, q.reason);
    }
    this.schedule(lane);
  }

  private deliver(
    lane: Lane,
    data: ArrayBuffer | string | null,
    code: number,
    reason: string,
  ): void {
    if (lane === this.up) {
      if (data !== null) {
        this.inner.send(data);
      } else {
        this.clear(this.up);
        this.inner.close(code, reason);
      }
      return;
    }
    if (this.localClosed) return;
    if (data !== null) {
      this.inbox.receive(data);
    } else {
      this.clear(this.up);
      this.inbox.remoteClose(code, reason);
    }
  }

  private clear(lane: Lane): void {
    if (lane.timer !== null) this.clock.clearTimeout(lane.timer);
    lane.timer = null;
    lane.timerAt = Number.POSITIVE_INFINITY;
    lane.queue.length = 0;
    lane.bytes = 0;
  }
}
