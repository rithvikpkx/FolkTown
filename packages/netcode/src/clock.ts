/**
 * The server clock and input-queue steering.
 *
 * Clock: pings go out once a second, plus five quick ones (100 ms apart) after each welcome.
 * Each pong gives a sample `(rtt, offset)`, where offset is the server tick (pong tick + phase)
 * minus the local time at the ping's midpoint; the server time estimate uses the offset of the
 * lowest-RTT sample among the last eight, whose one-way asymmetry is smallest.
 *
 * The server read its tick somewhere between the ping's send and the pong's arrival, so each
 * sample brackets the true offset within half its round trip. A pong whose bracket misses the
 * best sample's by over 6 ticks means the server's tick jumped: after a stall the server drops the
 * ticks it could not catch up on, and its tick stays that many behind. The kept samples then go,
 * `jumps` counts it, and a ping goes out at once for a close sample, as the one that showed the
 * jump may have waited out the stall. (Short of a jump, the ticker reads up to its catch-up
 * allowance, 4 ticks, low while it is behind.)
 *
 * The smoothed RTT starts from the seed pongs, those to the quick pings and the two after them:
 * after each start it is their lowest round trip so far, late or not (see below). Delays only ever
 * lengthen a round trip, and some the caller can't flag hold up several pongs at once: a cold
 * tab's first frames, in gaps too close together to count as hitches, or a network stall, which
 * holds all five quick pongs once the round trip is over about 400 ms. Smoothed in, such a pong
 * would take many seconds to fade (half of it is left after 3 s); as a seed it lasts only until a
 * pong that was not held. Past the seed pongs, the smoothed RTT moves 0.2 of the way to each pong
 * handled on time.
 *
 * Frames handled late (after a main-thread hitch; the caller says which) arrived earlier than
 * their timestamps, by an unknown amount. A late pong's round trip only overstates the real one,
 * so it brackets the server's time like any other: it joins the kept samples (the lowest round
 * trip wins, late or not) and counts among the seed pongs. Past them it moves the smoothed RTT
 * only while that holds nothing but late round trips (`rttSeedIsLate`), setting it to the lowest
 * kept sample; the first on-time pong then replaces it outright, rather than moving it 0.2 of the
 * way. A late snapshot does not feed the jitter.
 *
 * Stalls: a snapshot over `stallMs` (200 ms, the longest interpolation delay) behind its
 * predecessor's place in the arrival schedule, after a second with none over 100 ms behind, ends a
 * stall of the network or the server. No delay could have ridden that out, so it is not jitter.
 * That snapshot is held (`held`, counted in `stalls`), and so is each after it that is still behind
 * the schedule of the snapshot before the stall: the backlog the network held up, or every one once
 * the server has dropped ticks. Held snapshots, and the first after them, stay out of the jitter;
 * the caller keeps held ones out of the interpolation offset, as late ones. A ping goes out at
 * once. The hold ends at the first snapshot back on that schedule; at a pong showing a jump (the
 * next snapshot then re-anchors); at a pong to a ping sent since the stall whose round trip is
 * within `stallMs` of the smoothed one, so it did not wait behind a backlog; or at the latest the
 * stall's length plus `stallMs` and a round trip after it ended. Pongs whose ping went out before
 * the stall ended or that waited in the hold, and those handled once the snapshots have been
 * silent for `stallMs` after a smooth second, count as late. Gaps under a second apart are a bad
 * link rather than a stall: the jitter keeps following them.
 *
 * Two getters let tools follow the join: `joinPongsDue`, the quick pongs still due since the last
 * start, and `rttSeedIsLate`. Once `joinPongsDue` is 0, the seed's last two pongs can still lower
 * the smoothed RTT.
 *
 * Steering: the server applies one command per tick from a per-client queue and reports its depth
 * in every snapshot. Commands are produced at `1/tickMs × dilation`, where dilation stays within
 * ±3% and steers the smoothed depth toward
 *
 *   target = clamp(2 + jitterGain·J/tickMs + starveBoost, 2, 6) commands,
 *
 * J being the snapshot interarrival jitter (RFC 3550) and jitterGain 0 by default. Two commands
 * (33 ms) ride out the jitter of rttLag(80, 20) and rttLag(150, 40) without a starved tick
 * (NetClient against the fake server, 10 minutes each; a gain of 2 would add 0.8 and 1.6 commands
 * there for nothing). Spikes are met by the boost instead: each starved snapshot the server reports
 * adds 0.5 (up to 3, decaying 0.25 per second). A short starve costs little, as the server holds
 * the player still and the prediction stays exact, while each command of cushion delays every
 * input and lengthens every rewind by a tick. A backlog six or more commands over the target (after
 * a network stall) is dropped at once by skipping ticks instead of draining it at 3%.
 */

export interface ServerClockOptions {
  /** Server tick length, ms (1000/60). */
  tickMs?: number;
  /** Ping period once settled, ms (1000). */
  pingIntervalMs?: number;
  /** Quick pings after each welcome (5). */
  joinPings?: number;
  /** Spacing of the quick pings, ms (100). */
  joinPingIntervalMs?: number;
  /** Pong samples kept for the lowest-RTT pick (8). */
  samples?: number;
  /** Queue depth target without jitter, commands (2). */
  baseQueueTarget?: number;
  /** Queue depth target added per tick of snapshot jitter, commands (0). */
  jitterGain?: number;
  /** Largest queue depth target, commands (6). */
  maxQueueTarget?: number;
  /** Largest speed change, as a fraction (0.03). */
  maxDilation?: number;
  /**
   * A snapshot further behind its predecessor's schedule than this, after a smooth second, ends a
   * stall, ms (200, the longest interpolation delay). Infinity: stalls are not singled out.
   */
  stallMs?: number;
}

/** Depth error, in commands, that dilation ignores. */
const DEADBAND = 0.25;
/** Dilation per command of depth error beyond the deadband. */
const GAIN = 0.02;
/** Smoothing of the reported queue depth, per snapshot. */
const QUEUE_ALPHA = 0.1;
/** Starved ticks reported after a (re)start or `back` are expected; ignore them this long, ms. */
const GRACE_MS = 500;
const STARVE_STEP = 0.5;
const STARVE_MAX = 3;
const STARVE_DECAY_PER_S = 0.25;
/** A backlog this many commands over the target is skipped instead of drained. */
const BACKLOG_SKIP = 6;
/** Pongs with a longer round trip are ignored, ms. */
const MAX_RTT_MS = 10_000;
/** A pong's bracket of the server's time this far past the best sample's is a jump, ticks. */
const JUMP_TICKS = 6;
/** Pongs after the quick ones that still seed the smoothed RTT. */
const SEED_EXTRA_PONGS = 2;
/** A snapshot further behind its predecessor's schedule breaks a smooth run, ms. */
const GAP_MS = 100;
/** A stall counts only after a smooth run of snapshots this long, ms. */
const SMOOTH_MS = 1000;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export class ServerClock {
  readonly tickMs: number;
  /** Smoothed round-trip time, ms; NaN before the first pong. */
  rttMs = Number.NaN;
  /** Lowest round-trip time among the kept samples, ms. */
  minRttMs = Number.NaN;
  /** Mean deviation of the round-trip time, ms. */
  rttJitterMs = Number.NaN;
  /** Snapshot interarrival jitter, ms (RFC 3550). */
  jitterMs = 0;
  /** Command production speed factor, 1 ± maxDilation. */
  dilation = 1;
  /** Queue depth the dilation steers toward, commands. */
  queueTarget: number;
  /** Smoothed queue depth; NaN until the first snapshot after a (re)start. */
  queueAvg = Number.NaN;
  /** Queue depth from the last snapshot. */
  queue = Number.NaN;
  /** A pong has been received since the last reset. */
  synced = false;
  /** Jumps of the server's tick seen in pongs since the last reset (each one drops the samples). */
  jumps = 0;
  /** Stalls seen in the snapshots since the last reset. */
  stalls = 0;

  private readonly opts: Required<ServerClockOptions>;
  private readonly rtts: Float64Array;
  private readonly offsets: Float64Array;
  private sampleCount = 0;
  private sampleNext = 0;
  /** Server tick = now / tickMs + offsetTicks. */
  private offsetTicks = Number.NaN;
  private started = false;
  private nextPingAt = Number.POSITIVE_INFINITY;
  private joinPingsLeft = 0;
  private starveBoost = 0;
  private graceUntil = Number.NEGATIVE_INFINITY;
  private skipUntil = Number.NEGATIVE_INFINITY;
  private lastSnapArrival = Number.NaN;
  private lastSnapTick = Number.NaN;
  /** See `rttSeedIsLate`. (tools/net reads it until it moves to the getter.) */
  private rttSeedLate = false;
  /** See `joinPongsDue`. (tools/net reads it until it moves to the getter.) */
  private joinPongsLeft = 0;
  /** Seed pongs still to come since the last start, and their lowest RTT so far. */
  private seedPongsLeft = 0;
  private seedRttMs = Number.POSITIVE_INFINITY;
  /** Since the start: arrival of the last snapshot over GAP_MS behind schedule, or the first. */
  private smoothFrom = Number.NaN;
  /** The last snapshot was held (see `held`), and the one before it. */
  private snapHeld = false;
  private prevHeld = false;
  /** A stall's hold is on, until `holdUntil` at the latest. */
  private holding = false;
  private holdUntil = Number.NEGATIVE_INFINITY;
  /** The last stall: the snapshot before it (tick, arrival), and when the one ending it came. */
  private stallTick = Number.NaN;
  private stallFrom = Number.NaN;
  private stallEnd = Number.NaN;
  /** When the last jump was seen. */
  private jumpAt = Number.NEGATIVE_INFINITY;

  constructor(options: ServerClockOptions = {}) {
    this.opts = {
      tickMs: options.tickMs ?? 1000 / 60,
      pingIntervalMs: options.pingIntervalMs ?? 1000,
      joinPings: options.joinPings ?? 5,
      joinPingIntervalMs: options.joinPingIntervalMs ?? 100,
      samples: Math.max(1, options.samples ?? 8),
      baseQueueTarget: options.baseQueueTarget ?? 2,
      jitterGain: options.jitterGain ?? 0,
      maxQueueTarget: options.maxQueueTarget ?? 6,
      maxDilation: options.maxDilation ?? 0.03,
      stallMs: options.stallMs ?? 200,
    };
    this.tickMs = this.opts.tickMs;
    this.queueTarget = this.opts.baseQueueTarget;
    this.rtts = new Float64Array(this.opts.samples);
    this.offsets = new Float64Array(this.opts.samples);
  }

  /** True once `start` ran: the estimate exists (from the welcome, refined by pongs). */
  get running(): boolean {
    return this.started;
  }

  /**
   * Pongs to the quick pings still due since the last `start` (0 before it and after `reset`);
   * pongs of MAX_RTT_MS or more don't count. It reaches 0 in the `onPong` that sets `rttMs` to the
   * quick pongs' lowest round trip, which the two seed pongs after them can still lower.
   */
  get joinPongsDue(): number {
    return this.joinPongsLeft;
  }

  /**
   * True while `rttMs` holds only round trips of pongs handled late, as every pong since the last
   * `start` was; past the seed pongs, the first on-time pong then replaces `rttMs` outright. A
   * `start` leaves it, like `rttMs`, until the new link's first pong; `reset` clears it.
   */
  get rttSeedIsLate(): boolean {
    return this.rttSeedLate;
  }

  /**
   * The last snapshot was held: it ended a stall, or came behind one before the hold ended (see
   * the header). The caller keeps it out of the interpolation offset, as a late one.
   */
  get held(): boolean {
    return this.snapHeld;
  }

  /** Forgets everything (a fresh join). */
  reset(): void {
    this.rttMs = Number.NaN;
    this.minRttMs = Number.NaN;
    this.rttJitterMs = Number.NaN;
    this.jitterMs = 0;
    this.dilation = 1;
    this.queueTarget = this.opts.baseQueueTarget;
    this.queueAvg = Number.NaN;
    this.queue = Number.NaN;
    this.synced = false;
    this.jumps = 0;
    this.stalls = 0;
    this.sampleCount = 0;
    this.sampleNext = 0;
    this.offsetTicks = Number.NaN;
    this.started = false;
    this.nextPingAt = Number.POSITIVE_INFINITY;
    this.joinPingsLeft = 0;
    this.starveBoost = 0;
    this.graceUntil = Number.NEGATIVE_INFINITY;
    this.skipUntil = Number.NEGATIVE_INFINITY;
    this.lastSnapArrival = Number.NaN;
    this.lastSnapTick = Number.NaN;
    this.rttSeedLate = false;
    this.joinPongsLeft = 0;
    this.seedPongsLeft = 0;
    this.seedRttMs = Number.POSITIVE_INFINITY;
    this.forgetStall();
  }

  /**
   * Starts (or restarts, after a resume) from a welcome received at `nowMs`: a first estimate from
   * its tick until pongs refine it, then the quick pings. The seed pongs on this link (theirs and
   * the next two) set the smoothed RTT to their lowest round trip.
   */
  start(nowMs: number, welcomeTick: number): void {
    if (!this.synced) this.offsetTicks = welcomeTick - nowMs / this.tickMs;
    this.started = true;
    this.joinPingsLeft = this.opts.joinPings;
    this.joinPongsLeft = this.opts.joinPings;
    this.seedPongsLeft = this.opts.joinPings + SEED_EXTRA_PONGS;
    this.seedRttMs = Number.POSITIVE_INFINITY;
    this.nextPingAt = nowMs;
    this.lastSnapArrival = Number.NaN;
    this.lastSnapTick = Number.NaN;
    this.forgetStall();
    this.resetQueue(nowMs);
  }

  /** True when a ping should go out now; the caller sends `encodePing(w, nowMs)`. */
  pingDue(nowMs: number): boolean {
    if (!this.started || nowMs < this.nextPingAt) return false;
    if (this.joinPingsLeft > 0) this.joinPingsLeft--;
    this.nextPingAt =
      nowMs + (this.joinPingsLeft > 0 ? this.opts.joinPingIntervalMs : this.opts.pingIntervalMs);
    return true;
  }

  /**
   * A pong for the ping sent at `clientTime`, reporting server time `serverTicks` (tick + phase).
   * `late`: it was handled late. The seed pongs, late or not, set the smoothed RTT to their lowest.
   * Past them, a late pong moves it only while it holds nothing but late round trips (to the
   * lowest kept sample), and an on-time pong then replaces it outright, else moves it 0.2 of the
   * way. A pong a stall held up counts as late.
   */
  onPong(clientTime: number, serverTicks: number, nowMs: number, late = false): void {
    const rtt = nowMs - clientTime;
    if (!(rtt >= 0 && rtt < MAX_RTT_MS)) return;
    // In a hold, a round trip over `stallMs` longer than the smoothed one waited behind the stall.
    const heldUp = this.holding && rtt > this.rttMs + this.opts.stallMs;
    const slow = late || heldUp || clientTime < this.stallEnd || this.silent(nowMs);
    const offset = serverTicks - (clientTime + nowMs) / 2 / this.tickMs;
    // While samples are kept, `offsetTicks` and `minRttMs` are the best one's.
    const jumped =
      this.sampleCount > 0 &&
      Math.abs(offset - this.offsetTicks) - (rtt + this.minRttMs) / 2 / this.tickMs > JUMP_TICKS;
    if (jumped) {
      this.sampleCount = 0;
      this.sampleNext = 0;
      this.jumps++;
      this.jumpAt = nowMs;
      this.nextPingAt = Math.min(this.nextPingAt, nowMs);
    }
    // A jump, or a pong to a ping sent since the stall that did not wait itself, ends the hold.
    if (this.holding && (jumped || (clientTime >= this.stallEnd && !heldUp))) this.holding = false;
    this.rtts[this.sampleNext] = rtt;
    this.offsets[this.sampleNext] = offset;
    this.sampleNext = (this.sampleNext + 1) % this.rtts.length;
    if (this.sampleCount < this.rtts.length) this.sampleCount++;
    let best = 0;
    for (let i = 1; i < this.sampleCount; i++) {
      if ((this.rtts[i] as number) < (this.rtts[best] as number)) best = i;
    }
    this.minRttMs = this.rtts[best] as number;
    this.offsetTicks = this.offsets[best] as number;
    if (this.joinPongsLeft > 0) this.joinPongsLeft--;
    if (this.seedPongsLeft > 0) {
      const first = this.seedRttMs === Number.POSITIVE_INFINITY;
      this.seedPongsLeft--;
      this.seedRttMs = Math.min(this.seedRttMs, rtt);
      this.rttMs = this.seedRttMs;
      this.rttJitterMs = 0;
      this.rttSeedLate = slow && (first || this.rttSeedLate);
    } else if (slow) {
      if (Number.isNaN(this.rttMs) || this.rttSeedLate) {
        this.rttMs = this.minRttMs;
        this.rttJitterMs = 0;
        this.rttSeedLate = true;
      }
    } else if (Number.isNaN(this.rttMs) || this.rttSeedLate) {
      this.rttMs = rtt;
      this.rttJitterMs = 0;
      this.rttSeedLate = false;
    } else {
      this.rttJitterMs += (Math.abs(rtt - this.rttMs) - this.rttJitterMs) * 0.2;
      this.rttMs += (rtt - this.rttMs) * 0.2;
    }
    this.synced = true;
  }

  /** The server tick now, fractional; NaN before `start`. */
  serverTick(nowMs: number): number {
    return nowMs / this.tickMs + this.offsetTicks;
  }

  /**
   * A snapshot arrived at `nowMs` (`late`: was handled late). `starved` should be passed only once
   * this client's commands are being applied (ack > 0) and it is not away.
   */
  onSnapshot(tick: number, queue: number, starved: boolean, nowMs: number, late = false): void {
    this.snapHeld = false;
    if (!Number.isNaN(this.lastSnapArrival) && tick > this.lastSnapTick) {
      const d = nowMs - this.lastSnapArrival - (tick - this.lastSnapTick) * this.tickMs;
      if (!late) {
        this.snapHeld = this.hold(tick, d, nowMs);
        if (!this.snapHeld && !this.prevHeld) this.jitterMs += (Math.abs(d) - this.jitterMs) / 16;
      }
      this.prevHeld = this.snapHeld;
      if (d > GAP_MS) this.smoothFrom = nowMs;
      this.starveBoost = Math.max(
        0,
        this.starveBoost - ((nowMs - this.lastSnapArrival) / 1000) * STARVE_DECAY_PER_S,
      );
    }
    if (Number.isNaN(this.lastSnapTick) || tick > this.lastSnapTick) {
      if (Number.isNaN(this.lastSnapTick)) this.smoothFrom = nowMs;
      this.lastSnapArrival = nowMs;
      this.lastSnapTick = tick;
    }
    this.queue = queue;
    const settled = nowMs >= this.graceUntil;
    if (starved && settled) this.starveBoost = Math.min(STARVE_MAX, this.starveBoost + STARVE_STEP);
    const o = this.opts;
    this.queueTarget = clamp(
      o.baseQueueTarget + (o.jitterGain * this.jitterMs) / this.tickMs + this.starveBoost,
      o.baseQueueTarget,
      o.maxQueueTarget,
    );
    if (!settled) return;
    this.queueAvg = Number.isNaN(this.queueAvg)
      ? queue
      : this.queueAvg + (queue - this.queueAvg) * QUEUE_ALPHA;
    const err = this.queueAvg - this.queueTarget;
    const beyond = Math.abs(err) <= DEADBAND ? 0 : err - Math.sign(err) * DEADBAND;
    this.dilation = 1 - clamp(GAIN * beyond, -o.maxDilation, o.maxDilation);
  }

  /**
   * Forgets the measured depth (after a (re)start, `back`, or a stall) and ignores starvation for
   * a moment, since the queue is refilling.
   */
  resetQueue(nowMs: number): void {
    this.queueAvg = Number.NaN;
    this.dilation = 1;
    this.graceUntil = nowMs + GRACE_MS;
  }

  /**
   * Ticks to skip now to drop a backlog (0 almost always). After a skip, waits a round trip (plus
   * 200 ms) for the depth reports to show it before skipping again.
   */
  backlogSkip(nowMs: number): number {
    if (Number.isNaN(this.queue) || nowMs < this.skipUntil || nowMs < this.graceUntil) return 0;
    const backlog = this.queue - this.queueTarget;
    if (backlog < BACKLOG_SKIP) return 0;
    const skip = Math.floor(backlog - 1);
    this.skipUntil = nowMs + (Number.isNaN(this.rttMs) ? 300 : this.rttMs) + 200;
    if (!Number.isNaN(this.queueAvg)) this.queueAvg -= skip;
    this.queue -= skip;
    return skip;
  }

  /**
   * Commands to produce at once after a (re)start or `back`, to fill the empty queue to the target.
   * The server reports the depth after each tick's dequeue, so the target takes one more.
   */
  get prefill(): number {
    return Math.round(this.queueTarget) + 1;
  }

  /**
   * Whether the snapshot for `tick`, handled on time at `nowMs` and `d` ms behind its
   * predecessor's schedule, is held: it ends a stall, or comes in the hold after one.
   */
  private hold(tick: number, d: number, nowMs: number): boolean {
    if (this.holding) {
      const behind = nowMs - this.stallFrom - (tick - this.stallTick) * this.tickMs;
      if (behind > 0 && nowMs <= this.holdUntil) return true;
      this.holding = false;
      return false;
    }
    if (!(d > this.opts.stallMs && this.lastSnapArrival - this.smoothFrom >= SMOOTH_MS)) {
      return false;
    }
    this.stalls++;
    this.stallTick = this.lastSnapTick;
    this.stallFrom = this.lastSnapArrival;
    this.stallEnd = nowMs;
    // A backlog drains in about the stall's length at most (on a link twice the stream's rate).
    const rtt = Number.isNaN(this.rttMs) ? 300 : this.rttMs;
    this.holdUntil = nowMs + (nowMs - this.stallFrom) + this.opts.stallMs + rtt;
    // A jump shown during the silence has the next snapshot re-anchor already.
    this.holding = !(this.jumpAt > this.stallFrom);
    // Its pong shows whether the server's tick jumped.
    this.nextPingAt = Math.min(this.nextPingAt, nowMs);
    return true;
  }

  /** The snapshots have been silent at `nowMs` for over `stallMs`, after a smooth second. */
  private silent(nowMs: number): boolean {
    return (
      nowMs - this.lastSnapArrival > this.opts.stallMs &&
      this.lastSnapArrival - this.smoothFrom >= SMOOTH_MS
    );
  }

  private forgetStall(): void {
    this.smoothFrom = Number.NaN;
    this.snapHeld = false;
    this.prevHeld = false;
    this.holding = false;
    this.holdUntil = Number.NEGATIVE_INFINITY;
    this.stallTick = Number.NaN;
    this.stallFrom = Number.NaN;
    this.stallEnd = Number.NaN;
    this.jumpAt = Number.NEGATIVE_INFINITY;
  }
}
