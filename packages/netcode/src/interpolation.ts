/**
 * Snapshot interpolation for the other players.
 *
 * Other players are drawn at a render tick R that trails the newest snapshot by a delay
 * D = clamp(2 snapshot intervals + 2·J, 50, 200) ms (about 67 ms plus a jitter margin), so a
 * snapshot that is a little late does not stall them. R follows its target
 * `now/tickMs + offset − D/tickMs` (offset: a smoothed `tick − arrival/tickMs` over the snapshots
 * handled on time; until one is, the highest late one) by running up to 10% fast or slow (never
 * past the target), and jumps only when more than 15 ticks off. A long frame (a hidden tab)
 * advances R by the whole frame time, not a jump. When the server's tick jumps against the time
 * (`reanchor`: it dropped ticks after a stall), the next snapshot handled on time sets the offset
 * outright, as the first one did, and R jumps to its target if over a tick off, rather than run
 * past the newest snapshot for seconds while it eases.
 *
 * Between snapshots positions are interpolated linearly, yaw along the shorter arc and flags taken
 * from the nearer snapshot. Past the newest snapshot, motion is extrapolated for at most 100 ms and
 * then held. A respawn, an in-play change or a jump too large to be motion is never interpolated
 * across: the old pose holds until R reaches the new snapshot, then the view snaps. Players who
 * join appear once R reaches their first snapshot; players who leave stay until R passes their
 * last. Each view reports the attacks in the snapshots R crossed this frame (attack effects),
 * except after a jump of R and for snapshots over 15 ticks behind R, which are stale.
 *
 * Commands carry `viewTick` = R (unrounded) at the moment their input was sampled, so the server
 * rewinds the others to exactly the poses this client drew.
 */

import { MAX_PLAYERS } from '@folktown/shared/net';

/** Fastest plausible motion between snapshots, m/s; anything faster is a teleport. */
const MAX_SPEED = 40;
/** Render clock rate change per tick of error, and its limit. */
const RATE_GAIN = 0.05;
const MAX_RATE = 0.1;
/** Error beyond which the render clock jumps instead of easing, ticks. */
const SNAP_TICKS = 15;
/** The same once `reanchor` has replaced the arrival offset, ticks. */
const REANCHOR_SNAP_TICKS = 1;
/** Smoothing of the arrival offset, per snapshot, and faster catch-up after a stall dip. */
const OFFSET_ALPHA = 0.05;
const OFFSET_RECOVERY_ALPHA = 0.15;
/** Largest downward offset pull accepted from a single delayed snapshot, ticks. */
const MAX_STALL_OFFSET_DROP_TICKS = 25;

const F_CROUCH = 1;
const F_ADS = 2;
const F_RELOADING = 4;
const F_PROTECTION = 8;
const F_IN_PLAY = 16;

/** What the interpolator reads from a snapshot player; the codec's `RemotePlayer` fits. */
export interface RemoteSample {
  slot: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouch: boolean;
  ads: boolean;
  weapon: number;
  inPlay: boolean;
  attacks: number;
  reloading: boolean;
  protection: boolean;
}

/** Another player as drawn this frame. */
export interface RemoteView {
  readonly slot: number;
  /** Seated and drawn this frame. */
  visible: boolean;
  /** Feet position, m. */
  x: number;
  y: number;
  z: number;
  /** Radians, yaw in [−π, π). */
  yaw: number;
  pitch: number;
  crouch: boolean;
  ads: boolean;
  /** 0 primary, 1 sidearm. */
  weapon: number;
  inPlay: boolean;
  reloading: boolean;
  protection: boolean;
  /**
   * Attacks in the snapshots R crossed since the last `sample`: attack effects to play now. A jump
   * of R plays none, and snapshots over 15 ticks (250 ms) behind R are stale.
   */
  attacks: number;
  /**
   * The pose jumped this frame (respawn, teleport, just appeared, or R jumped or moved over 15
   * ticks in one frame): don't smooth toward it.
   */
  snapped: boolean;
  /** Drawn past the newest snapshot (extrapolated, then held). */
  extrapolating: boolean;
}

export interface InterpolatorOptions {
  /** Server tick length, ms (1000/60). */
  tickMs?: number;
  /** Interpolation delay limits, ms (50 and 200). */
  minDelayMs?: number;
  maxDelayMs?: number;
  /** Longest extrapolation past the newest snapshot, ms (100). */
  maxExtrapolateMs?: number;
  /** Snapshots kept (32, about a second). */
  capacity?: number;
  /** Expected ticks between snapshots before any arrive (2). */
  snapshotIntervalTicks?: number;
}

class Frame {
  tick = 0;
  readonly present = new Uint8Array(MAX_PLAYERS);
  /** 1: don't interpolate into this frame from the previous one. */
  readonly snap = new Uint8Array(MAX_PLAYERS);
  readonly flags = new Uint8Array(MAX_PLAYERS);
  readonly weapon = new Uint8Array(MAX_PLAYERS);
  readonly attacks = new Uint8Array(MAX_PLAYERS);
  readonly pos = new Float64Array(MAX_PLAYERS * 3);
  readonly yaw = new Float64Array(MAX_PLAYERS);
  readonly pitch = new Float64Array(MAX_PLAYERS);
}

function createView(slot: number): RemoteView {
  return {
    slot,
    visible: false,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    crouch: false,
    ads: false,
    weapon: 0,
    inPlay: false,
    reloading: false,
    protection: false,
    attacks: 0,
    snapped: false,
    extrapolating: false,
  };
}

const TAU = Math.PI * 2;

/** `a` wrapped to [−π, π). */
function wrapAngle(a: number): number {
  return a - TAU * Math.floor((a + Math.PI) / TAU);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * Interpolation delay D = clamp(2 * snapshotIntervalMs + 2 * jitterMs, minDelayMs, maxDelayMs).
 */
export function interpolationDelayMs(
  snapshotIntervalMs: number,
  jitterMs: number,
  minDelayMs = 50,
  maxDelayMs = 200,
): number {
  const j = Number.isFinite(jitterMs) ? Math.max(0, jitterMs) : 0;
  return clamp(snapshotIntervalMs * 2 + 2 * j, minDelayMs, maxDelayMs);
}

export class Interpolator {
  readonly tickMs: number;
  /** One view per slot, updated in place by `sample`. */
  readonly views: readonly RemoteView[];
  /** The current interpolation delay, ms. */
  delayMs: number;
  /** Times R ran past the newest snapshot. */
  underruns = 0;
  /** The local player's slot, left out of every view. */
  ownSlot = -1;

  private readonly opts: Required<InterpolatorOptions>;
  private readonly frames: Frame[];
  private head = 0;
  private count = 0;
  private offset = Number.NaN;
  /** `offset` holds the highest late sample, as no on-time one has come since the reset. */
  private offsetLate = false;
  /** The next on-time sample replaces `offset` (`reanchor`). */
  private reseed = false;
  /** It just did: the next `sample` jumps R to its target if over a tick off. */
  private reseeded = false;
  private intervalTicks: number;
  private render = Number.NaN;
  private lastRender = Number.NaN;
  private lastNow = Number.NaN;
  private lastArrival = Number.NaN;
  private crossedTick = Number.NEGATIVE_INFINITY;
  private underrun = false;
  private readonly wasVisible = new Uint8Array(MAX_PLAYERS);

  constructor(options: InterpolatorOptions = {}) {
    this.opts = {
      tickMs: options.tickMs ?? 1000 / 60,
      minDelayMs: options.minDelayMs ?? 50,
      maxDelayMs: options.maxDelayMs ?? 200,
      maxExtrapolateMs: options.maxExtrapolateMs ?? 100,
      capacity: Math.max(4, options.capacity ?? 32),
      snapshotIntervalTicks: options.snapshotIntervalTicks ?? 2,
    };
    this.tickMs = this.opts.tickMs;
    this.intervalTicks = this.opts.snapshotIntervalTicks;
    this.delayMs = this.targetDelay(0);
    this.frames = Array.from({ length: this.opts.capacity }, () => new Frame());
    this.views = Array.from({ length: MAX_PLAYERS }, (_, slot) => createView(slot));
  }

  /** The tick other players are drawn at (fractional); NaN before the first snapshot. */
  get renderTick(): number {
    return this.render;
  }

  /**
   * The viewTick for a command sampled now: R, kept within the buffered snapshots (up to the
   * extrapolation limit past the newest). NaN before the first snapshot.
   */
  get viewTick(): number {
    if (this.count === 0 || Number.isNaN(this.render)) return Number.NaN;
    const oldest = this.at(0).tick;
    const newest = this.at(this.count - 1).tick;
    return clamp(this.render, oldest, newest + this.opts.maxExtrapolateMs / this.tickMs);
  }

  /** Snapshots buffered. */
  get buffered(): number {
    return this.count;
  }

  /** The newest buffered tick, or NaN. */
  get newestTick(): number {
    return this.count === 0 ? Number.NaN : this.at(this.count - 1).tick;
  }

  setOwnSlot(slot: number): void {
    this.ownSlot = slot;
  }

  /** Forgets every snapshot (a new Room or a fresh join). */
  reset(): void {
    this.head = 0;
    this.count = 0;
    this.offset = Number.NaN;
    this.offsetLate = false;
    this.reseed = false;
    this.reseeded = false;
    this.intervalTicks = this.opts.snapshotIntervalTicks;
    this.render = Number.NaN;
    this.lastRender = Number.NaN;
    this.lastNow = Number.NaN;
    this.lastArrival = Number.NaN;
    this.crossedTick = Number.NEGATIVE_INFINITY;
    this.underrun = false;
    this.wasVisible.fill(0);
    for (const v of this.views) {
      v.visible = false;
      v.attacks = 0;
      v.snapped = false;
      v.extrapolating = false;
    }
  }

  /**
   * The server's tick jumped against the time (ServerClock.jumps): the next snapshot handled on
   * time sets the arrival offset outright, as the first one did, and the next `sample` jumps R to
   * its target if over a tick off.
   */
  reanchor(): void {
    this.reseed = true;
  }

  /**
   * Adds the snapshot for `tick`, which arrived at `arrivalMs`: the first `count` of `players`
   * (the own slot is skipped). Bit `s` of `respawned` marks slot `s` as respawned in it (a RESPAWN
   * event). Ticks not newer than the newest are ignored. The players are copied. `late`: it was
   * handled late (after a main-thread hitch), so it arrived before `arrivalMs` by an unknown
   * amount.
   */
  push(
    tick: number,
    players: readonly RemoteSample[],
    count: number,
    respawned: number,
    arrivalMs: number,
    late = false,
  ): void {
    const prev = this.count > 0 ? this.at(this.count - 1) : null;
    if (prev !== null && tick <= prev.tick) return;
    let f: Frame;
    if (this.count < this.frames.length) {
      f = this.frames[(this.head + this.count) % this.frames.length] as Frame;
      this.count++;
    } else {
      f = this.frames[this.head] as Frame;
      this.head = (this.head + 1) % this.frames.length;
    }
    f.tick = tick;
    f.present.fill(0);
    f.snap.fill(0);
    const n = Math.min(count, players.length);
    for (let i = 0; i < n; i++) {
      const p = players[i] as RemoteSample;
      const s = p.slot;
      if (!(s >= 0 && s < MAX_PLAYERS) || s === this.ownSlot) continue;
      f.present[s] = 1;
      f.pos[s * 3] = p.x;
      f.pos[s * 3 + 1] = p.y;
      f.pos[s * 3 + 2] = p.z;
      f.yaw[s] = p.yaw;
      f.pitch[s] = p.pitch;
      f.flags[s] =
        (p.crouch ? F_CROUCH : 0) |
        (p.ads ? F_ADS : 0) |
        (p.reloading ? F_RELOADING : 0) |
        (p.protection ? F_PROTECTION : 0) |
        (p.inPlay ? F_IN_PLAY : 0);
      f.weapon[s] = p.weapon;
      f.attacks[s] = p.attacks;
    }
    if (prev !== null) {
      const reach = 1 + MAX_SPEED * (tick - prev.tick) * (this.tickMs / 1000);
      for (let s = 0; s < MAX_PLAYERS; s++) {
        if (f.present[s] === 0) continue;
        if (prev.present[s] === 0) {
          f.snap[s] = 1;
          continue;
        }
        const dx = (f.pos[s * 3] as number) - (prev.pos[s * 3] as number);
        const dy = (f.pos[s * 3 + 1] as number) - (prev.pos[s * 3 + 1] as number);
        const dz = (f.pos[s * 3 + 2] as number) - (prev.pos[s * 3 + 2] as number);
        const inPlayChanged =
          (((f.flags[s] as number) ^ (prev.flags[s] as number)) & F_IN_PLAY) !== 0;
        if ((respawned >>> s) & 1 || inPlayChanged || dx * dx + dy * dy + dz * dz > reach * reach) {
          f.snap[s] = 1;
        }
      }
      const gap = Math.min(tick - prev.tick, 8);
      this.intervalTicks += (gap - this.intervalTicks) * 0.1;
    }
    const bunched =
      prev !== null &&
      !Number.isNaN(this.lastArrival) &&
      arrivalMs - this.lastArrival < (tick - prev.tick) * this.tickMs * 0.25;
    this.lastArrival = arrivalMs;
    const sample = tick - arrivalMs / this.tickMs;
    if (late) {
      if (Number.isNaN(this.offset) || this.offsetLate) {
        this.offset = this.offsetLate ? Math.max(this.offset, sample) : sample;
        this.offsetLate = true;
      }
    } else if (Number.isNaN(this.offset) || this.offsetLate || this.reseed) {
      this.reseeded = this.reseed;
      this.offset = sample;
      this.offsetLate = false;
      this.reseed = false;
    } else if (!bunched) {
      const diff = Math.max(sample - this.offset, -MAX_STALL_OFFSET_DROP_TICKS);
      this.offset += diff * (diff > 1 ? OFFSET_RECOVERY_ALPHA : OFFSET_ALPHA);
    }
    if (tick > this.render) this.underrun = false;
  }

  /**
   * Advances the render clock to `nowMs` and fills `views`. `jitterMs` is the snapshot jitter
   * (ServerClock.jitterMs), which widens the delay.
   */
  sample(nowMs: number, jitterMs = 0): void {
    for (const v of this.views) {
      v.attacks = 0;
      v.snapped = false;
      v.extrapolating = false;
    }
    if (this.count === 0) {
      for (const v of this.views) v.visible = false;
      return;
    }
    const tickMs = this.tickMs;
    this.delayMs = this.targetDelay(jitterMs);
    const target = nowMs / tickMs + this.offset - this.delayMs / tickMs;
    const dtTicks = Number.isNaN(this.lastNow) ? 0 : Math.max(0, nowMs - this.lastNow) / tickMs;
    const prevRender = this.render;
    // The error against where R gets at normal speed: the frame's own time is not an error.
    const err = target - (prevRender + dtTicks);
    let jumped = false;
    if (!(Math.abs(err) <= (this.reseeded ? REANCHOR_SNAP_TICKS : SNAP_TICKS))) {
      if (!Number.isNaN(prevRender) && !this.reseeded && target < prevRender) {
        this.render = prevRender;
      } else {
        this.render = target;
        jumped = true;
      }
    } else {
      // Run up to 10% fast or slow, never past the target and never backwards.
      const ease = clamp(err * RATE_GAIN, -MAX_RATE, MAX_RATE) * dtTicks;
      const next = prevRender + dtTicks + (Math.abs(ease) < Math.abs(err) ? ease : err);
      this.render = Number.isNaN(prevRender) ? next : Math.max(prevRender, next);
    }
    this.reseeded = false;
    this.lastNow = nowMs;
    const r = this.render;
    // R jumped, or one long frame moved it over 15 ticks: the poses are not motion to smooth.
    const leap = jumped || dtTicks > SNAP_TICKS;
    const r0 = jumped ? Number.NEGATIVE_INFINITY : this.lastRender;
    this.lastRender = r;

    // Attacks in the snapshots R crossed. A jump plays none, and those over 15 ticks behind R
    // (crossed in one long frame) are stale.
    let crossed = this.crossedTick;
    for (let i = 0; i < this.count; i++) {
      const f = this.at(i);
      if (f.tick <= this.crossedTick || f.tick > r) continue;
      if (f.tick > crossed) crossed = f.tick;
      if (jumped || f.tick <= r - SNAP_TICKS) continue;
      for (let s = 0; s < MAX_PLAYERS; s++) {
        if (f.present[s] === 1) (this.views[s] as RemoteView).attacks += f.attacks[s] as number;
      }
    }
    this.crossedTick = crossed;

    let ia = -1;
    for (let i = this.count - 1; i >= 0; i--) {
      if (this.at(i).tick <= r) {
        ia = i;
        break;
      }
    }
    const newest = this.at(this.count - 1);
    if (ia === this.count - 1 && r > newest.tick && !this.underrun) {
      this.underrun = true;
      this.underruns++;
    }

    for (let s = 0; s < MAX_PLAYERS; s++) {
      const v = this.views[s] as RemoteView;
      const shown = s !== this.ownSlot && this.pose(v, s, ia, r, r0);
      v.visible = shown;
      if (shown && (leap || this.wasVisible[s] === 0)) v.snapped = true;
      this.wasVisible[s] = shown ? 1 : 0;
    }
  }

  private targetDelay(jitterMs: number): number {
    const o = this.opts;
    return interpolationDelayMs(
      this.intervalTicks * this.tickMs,
      jitterMs,
      o.minDelayMs,
      o.maxDelayMs,
    );
  }

  private at(i: number): Frame {
    return this.frames[(this.head + i) % this.frames.length] as Frame;
  }

  /**
   * Fills `v` for slot `s` at render tick `r` (`r0` at the previous sample), `ia` being the newest
   * frame at or before `r`. Returns whether the slot is drawn.
   */
  private pose(v: RemoteView, s: number, ia: number, r: number, r0: number): boolean {
    if (ia < 0) {
      // R is before every buffered snapshot (just joined): hold the oldest.
      const oldest = this.at(0);
      if (oldest.present[s] === 0) return false;
      this.copyFrom(v, oldest, s);
      return true;
    }
    const a = this.at(ia);
    if (a.present[s] === 0) return false;
    if (ia < this.count - 1) {
      const b = this.at(ia + 1);
      if (b.present[s] === 0 || b.snap[s] === 1) {
        this.copyFrom(v, a, s);
      } else {
        this.lerp(v, a, b, s, (r - a.tick) / (b.tick - a.tick));
      }
      if (a.snap[s] === 1 && a.tick > r0) v.snapped = true;
      return true;
    }
    // Past the newest snapshot: extrapolate from the last two, then hold.
    this.copyFrom(v, a, s);
    if (a.snap[s] === 1 && a.tick > r0) v.snapped = true;
    if (r > a.tick) {
      v.extrapolating = true;
      const p = ia > 0 ? this.at(ia - 1) : null;
      if (
        p !== null &&
        p.present[s] === 1 &&
        a.snap[s] === 0 &&
        (a.flags[s] as number) & F_IN_PLAY
      ) {
        const ahead = Math.min(r - a.tick, this.opts.maxExtrapolateMs / this.tickMs);
        const k = ahead / (a.tick - p.tick);
        v.x += ((a.pos[s * 3] as number) - (p.pos[s * 3] as number)) * k;
        v.y += ((a.pos[s * 3 + 1] as number) - (p.pos[s * 3 + 1] as number)) * k;
        v.z += ((a.pos[s * 3 + 2] as number) - (p.pos[s * 3 + 2] as number)) * k;
      }
    }
    return true;
  }

  private copyFrom(v: RemoteView, f: Frame, s: number): void {
    v.x = f.pos[s * 3] as number;
    v.y = f.pos[s * 3 + 1] as number;
    v.z = f.pos[s * 3 + 2] as number;
    v.yaw = f.yaw[s] as number;
    v.pitch = f.pitch[s] as number;
    this.copyFlags(v, f, s);
  }

  private copyFlags(v: RemoteView, f: Frame, s: number): void {
    const flags = f.flags[s] as number;
    v.crouch = (flags & F_CROUCH) !== 0;
    v.ads = (flags & F_ADS) !== 0;
    v.reloading = (flags & F_RELOADING) !== 0;
    v.protection = (flags & F_PROTECTION) !== 0;
    v.inPlay = (flags & F_IN_PLAY) !== 0;
    v.weapon = f.weapon[s] as number;
  }

  private lerp(v: RemoteView, a: Frame, b: Frame, s: number, t: number): void {
    const i = s * 3;
    const ax = a.pos[i] as number;
    const ay = a.pos[i + 1] as number;
    const az = a.pos[i + 2] as number;
    v.x = ax + ((b.pos[i] as number) - ax) * t;
    v.y = ay + ((b.pos[i + 1] as number) - ay) * t;
    v.z = az + ((b.pos[i + 2] as number) - az) * t;
    const ayaw = a.yaw[s] as number;
    v.yaw = wrapAngle(ayaw + wrapAngle((b.yaw[s] as number) - ayaw) * t);
    const ap = a.pitch[s] as number;
    v.pitch = ap + ((b.pitch[s] as number) - ap) * t;
    this.copyFlags(v, t < 0.5 ? a : b, s);
  }
}
