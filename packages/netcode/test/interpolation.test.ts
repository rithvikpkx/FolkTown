/** Interpolator: drawing the other players from buffered snapshots. */
import { Rng } from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
import {
  createTransportPair,
  Interpolator,
  interpolationDelayMs,
  lagsim,
  ManualClock,
  type RemoteSample,
  ServerClock,
} from '../src/index.ts';

const T = 1000 / 60;
/** One-way delay of the steady link in the exact tests, ms. */
const LAG = 40;
const SPEED = 5; // m/s

function player(slot: number, x: number, extra: Partial<RemoteSample> = {}): RemoteSample {
  return {
    slot,
    x,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    crouch: false,
    ads: false,
    weapon: 0,
    inPlay: true,
    attacks: 0,
    reloading: false,
    protection: false,
    ...extra,
  };
}

/** Where slot 3 is at `tick`, walking along x. */
const xAt = (tick: number) => (SPEED * tick * T) / 1000;

/** A snapshot for `tick`, arriving LAG ms after the server made it. */
function push(ip: Interpolator, tick: number, players: RemoteSample[], respawned = 0): void {
  ip.push(tick, players, players.length, respawned, tick * T + LAG);
}

/**
 * Samples when the render tick should be `r`: on a steady link with snapshots every second tick,
 * the delay is two intervals (4 ticks) behind the arrivals.
 */
function sampleAt(ip: Interpolator, r: number): void {
  ip.sample((r + 4) * T + LAG);
}

describe('Interpolator', () => {
  it('draws the others two snapshot intervals behind the arrivals', () => {
    const ip = new Interpolator();
    expect(ip.delayMs).toBeCloseTo(4 * T, 9);
    for (let tick = 2; tick <= 20; tick += 2) push(ip, tick, [player(3, xAt(tick))]);
    sampleAt(ip, 5.5);
    expect(ip.renderTick).toBeCloseTo(5.5, 9);
    expect(ip.viewTick).toBeCloseTo(5.5, 9);
    const v = ip.views[3];
    expect(v?.visible).toBe(true);
    expect(v?.x).toBeCloseTo(xAt(5.5), 9);
    expect(v?.snapped).toBe(true); // first frame drawn
    expect(v?.extrapolating).toBe(false);
    sampleAt(ip, 6.25);
    expect(v?.x).toBeCloseTo(xAt(6.25), 9);
    expect(v?.snapped).toBe(false);
    expect(ip.views.filter((w) => w.visible).length).toBe(1);
  });

  it.each([
    { name: '30 Hz', frameMs: 1000 / 30 },
    { name: '60 Hz', frameMs: T },
    { name: '144 Hz', frameMs: 1000 / 144 },
  ])('keeps the full delay at $name', ({ frameMs }) => {
    const ip = new Interpolator();
    let next = 2;
    for (let now = 0; now < 3000; now += frameMs) {
      for (; next * T + LAG <= now; next += 2) push(ip, next, [player(3, xAt(next))]);
      ip.sample(now);
      if (now > 500) {
        // R sits exactly D behind the arrivals: the frame time is not mistaken for an error.
        expect(ip.renderTick).toBeCloseTo((now - LAG - ip.delayMs) / T, 6);
      }
    }
    expect(ip.underruns).toBe(0);
  });

  /** Snapshots every second tick of slot 3 walking along x, over a jittery ordered link. */
  function run(frameMs: number, arrival: (sentMs: number, rng: Rng) => number, seconds = 10) {
    const ip = new Interpolator();
    const clock = new ServerClock();
    const rng = new Rng(11);
    const arrivals: { tick: number; at: number }[] = [];
    let last = Number.NEGATIVE_INFINITY;
    for (let tick = 2; tick * T < seconds * 1000; tick += 2) {
      last = Math.max(last, arrival(tick * T, rng));
      arrivals.push({ tick, at: last });
    }
    const rows: {
      now: number;
      r: number;
      x: number;
      visible: boolean;
      extrapolating: boolean;
      underruns: number;
      delay: number;
    }[] = [];
    let i = 0;
    for (let now = 0; now < seconds * 1000; now += frameMs) {
      for (; i < arrivals.length && (arrivals[i]?.at as number) <= now; i++) {
        const a = arrivals[i] as { tick: number; at: number };
        ip.push(a.tick, [player(3, xAt(a.tick))], 1, 0, a.at);
        clock.onSnapshot(a.tick, 2, false, a.at);
      }
      ip.sample(now, clock.jitterMs);
      const v = ip.views[3];
      rows.push({
        now,
        r: ip.renderTick,
        x: v?.x ?? Number.NaN,
        visible: v?.visible ?? false,
        extrapolating: v?.extrapolating ?? false,
        underruns: ip.underruns,
        delay: ip.delayMs,
      });
    }
    return rows;
  }

  /** Speeds between consecutive frames from `from` ms on, m/s. */
  function speeds(rows: ReturnType<typeof run>, from: number, frameMs: number): number[] {
    const out: number[] = [];
    for (let k = 1; k < rows.length; k++) {
      const a = rows[k - 1];
      const b = rows[k];
      if (a !== undefined && b !== undefined && a.now >= from) {
        out.push((b.x - a.x) / (frameMs / 1000));
      }
    }
    return out;
  }

  it.each([
    { name: '60 Hz', frameMs: T },
    { name: '144 Hz', frameMs: 1000 / 144 },
  ])('moves smoothly under ±15 ms of arrival jitter ($name)', ({ frameMs }) => {
    const rows = run(frameMs, (sent, rng) => sent + LAG + rng.range(-15, 15));
    const late = rows.filter((r) => r.now >= 1000);
    expect(rows.every((r) => r.underruns === 0)).toBe(true);
    for (const r of late) {
      expect(r.visible).toBe(true);
      expect(r.extrapolating).toBe(false);
      expect(r.x).toBeCloseTo(xAt(r.r), 9); // exactly on the path, at R
      expect(r.delay).toBeGreaterThan(66);
      expect(r.delay).toBeLessThan(110);
    }
    for (const v of speeds(rows, 1000, frameMs)) {
      expect(v).toBeGreaterThanOrEqual(SPEED * 0.9); // R runs at most 10% slow…
      expect(v).toBeLessThanOrEqual(SPEED * 1.1); // …or fast
    }
  });

  it('widens the delay and stays smooth when snapshots arrive in 100 ms clumps', () => {
    const rows = run(T, (sent) => Math.ceil((sent + LAG) / 100) * 100);
    const settled = rows.filter((r) => r.now >= 3000);
    const before = settled[0]?.underruns ?? 0;
    for (const r of settled) {
      expect(r.underruns).toBe(before);
      expect(r.extrapolating).toBe(false);
      expect(r.delay).toBeGreaterThan(130);
      expect(r.delay).toBeLessThanOrEqual(200);
    }
    for (const v of speeds(rows, 3000, T)) {
      expect(v).toBeGreaterThanOrEqual(SPEED * 0.9);
      expect(v).toBeLessThanOrEqual(SPEED * 1.1);
    }
  });

  it('extrapolates at most 100 ms past the newest snapshot, then holds', () => {
    const ip = new Interpolator();
    for (let tick = 2; tick <= 60; tick += 2) push(ip, tick, [player(3, xAt(tick))]);
    const v = ip.views[3];
    sampleAt(ip, 58);
    sampleAt(ip, 60);
    expect(v?.extrapolating).toBe(false);
    expect(ip.underruns).toBe(0);
    sampleAt(ip, 63);
    expect(v?.extrapolating).toBe(true);
    expect(v?.x).toBeCloseTo(xAt(63), 9); // the last two snapshots' velocity
    expect(ip.underruns).toBe(1);
    sampleAt(ip, 66);
    expect(v?.x).toBeCloseTo(xAt(66), 9);
    for (const r of [68, 70, 72]) {
      sampleAt(ip, r);
      expect(v?.x).toBeCloseTo(xAt(66), 9); // held 6 ticks (100 ms) past the newest
      expect(ip.viewTick).toBeCloseTo(66, 9);
      expect(v?.extrapolating).toBe(true);
    }
    expect(ip.underruns).toBe(1); // one underrun, however long

    // Snapshots resume: back to interpolating, counted again only at the next underrun. The gap
    // widened the interval estimate, so R eases a little behind 73.
    push(ip, 76, [player(3, xAt(76))]);
    push(ip, 78, [player(3, xAt(78))]);
    sampleAt(ip, 73);
    expect(v?.extrapolating).toBe(false);
    expect(ip.renderTick).toBeCloseTo(73, 0);
    expect(v?.x).toBeCloseTo(xAt(ip.renderTick), 9);
    sampleAt(ip, 80);
    expect(ip.underruns).toBe(2);
  });

  it('holds a player who stopped instead of extrapolating a stale velocity', () => {
    const ip = new Interpolator();
    push(ip, 2, [player(3, 0)]);
    push(ip, 4, [player(3, 0)]);
    sampleAt(ip, 8);
    expect(ip.views[3]?.x).toBe(0);
    // Out of play: no extrapolation either.
    const ip2 = new Interpolator();
    push(ip2, 2, [player(3, 0, { inPlay: false })]);
    push(ip2, 4, [player(3, 0.2, { inPlay: false })]);
    sampleAt(ip2, 6);
    expect(ip2.views[3]?.x).toBeCloseTo(0.2, 9);
  });

  it('turns along the shorter arc', () => {
    const ip = new Interpolator();
    push(ip, 2, [player(3, 0, { yaw: 3.0, pitch: 0.2 })]);
    push(ip, 4, [player(3, 0, { yaw: -3.0, pitch: -0.2, crouch: true })]);
    push(ip, 6, [player(3, 0, { yaw: -3.0, pitch: -0.2, crouch: true })]);
    const v = ip.views[3];
    sampleAt(ip, 2.5);
    expect(v?.yaw).toBeCloseTo(3.0 + (2 * Math.PI - 6) / 4, 9);
    expect(v?.pitch).toBeCloseTo(0.1, 9);
    expect(v?.crouch).toBe(false); // flags from the nearer snapshot
    sampleAt(ip, 3.5);
    expect(v?.yaw).toBeCloseTo(-3.0 - (2 * Math.PI - 6) / 4, 9); // through ±π, not 0
    expect(v?.crouch).toBe(true);
    for (let r = 2; r <= 4; r += 0.1) {
      sampleAt(ip, r);
      expect(Math.abs(v?.yaw ?? 0)).toBeGreaterThan(2.99);
      expect(v?.yaw).toBeGreaterThanOrEqual(-Math.PI);
      expect(v?.yaw).toBeLessThan(Math.PI);
    }
  });

  it.each([
    { name: 'a respawn', next: player(3, 0.3), respawned: 1 << 3 },
    { name: 'an in-play change', next: player(3, 0.3, { inPlay: false }), respawned: 0 },
    { name: 'a jump too long to be motion', next: player(3, 20), respawned: 0 },
  ])('never interpolates across $name', ({ next, respawned }) => {
    const ip = new Interpolator();
    push(ip, 2, [player(3, 0)]);
    push(ip, 4, [player(3, 0.1)]);
    push(ip, 6, [next], respawned);
    push(ip, 8, [{ ...next, x: next.x + 0.1 }]);
    const v = ip.views[3];
    sampleAt(ip, 4);
    for (const r of [4.5, 5, 5.9]) {
      sampleAt(ip, r);
      expect(v?.x).toBeCloseTo(0.1, 9); // the old pose holds
      expect(v?.snapped).toBe(false);
    }
    sampleAt(ip, 6.1);
    expect(v?.x).toBeCloseTo(next.x + 0.005, 9);
    expect(v?.inPlay).toBe(next.inPlay);
    expect(v?.snapped).toBe(true);
    sampleAt(ip, 7);
    expect(v?.x).toBeCloseTo(next.x + 0.05, 9);
    expect(v?.snapped).toBe(false);
  });

  it('snaps a move beyond 1 m + 40 m/s and interpolates one within it', () => {
    // Over two ticks (33 ms) the reach is 1 + 40 × 0.033 = 2.33 m.
    const ip = new Interpolator();
    push(ip, 2, [player(3, 0)]);
    push(ip, 4, [player(3, 2.4)]); // too far: a teleport…
    push(ip, 6, [player(3, 4.7)]); // …2.3 m is fast but plausible
    const v = ip.views[3];
    sampleAt(ip, 3);
    expect(v?.x).toBe(0);
    sampleAt(ip, 4.5);
    expect(v?.x).toBeCloseTo(2.4 + 2.3 / 4, 9);
    expect(v?.snapped).toBe(true);
    sampleAt(ip, 5);
    expect(v?.x).toBeCloseTo(2.4 + 2.3 / 2, 9);
    expect(v?.snapped).toBe(false);
  });

  it('shows a player who joins at their first snapshot and one who leaves until their last', () => {
    const ip = new Interpolator();
    push(ip, 2, [player(3, 0)]);
    push(ip, 4, [player(3, 0.1)]);
    push(ip, 6, [player(3, 0.2), player(7, 5)]); // 7 joins
    push(ip, 8, [player(7, 5.1)]); // 3 leaves
    push(ip, 10, [player(7, 5.2)]);
    const [v3, v7] = [ip.views[3], ip.views[7]];
    sampleAt(ip, 5);
    expect(v3?.visible).toBe(true);
    expect(v7?.visible).toBe(false);
    sampleAt(ip, 6.5);
    expect(v7?.visible).toBe(true);
    expect(v7?.snapped).toBe(true);
    expect(v7?.x).toBeCloseTo(5.025, 9);
    expect(v3?.visible).toBe(true);
    expect(v3?.x).toBeCloseTo(0.2, 9); // held at the last snapshot it was in
    sampleAt(ip, 7.9);
    expect(v3?.visible).toBe(true);
    sampleAt(ip, 8.05);
    expect(v3?.visible).toBe(false);
    expect(v7?.snapped).toBe(false);
  });

  it('never shows the own slot or slots out of range', () => {
    const ip = new Interpolator();
    ip.setOwnSlot(2);
    for (let tick = 2; tick <= 10; tick += 2) {
      push(ip, tick, [player(2, 1), player(3, 2), player(16, 3), player(-1, 4)]);
    }
    sampleAt(ip, 5);
    expect(ip.views.map((v) => v.visible)).toEqual(ip.views.map((v) => v.slot === 3));
  });

  it('plays the attacks of the snapshots R crosses, but none it jumps over or that are stale', () => {
    const ip = new Interpolator();
    const counts = [4, 2, 1, 3, 0];
    for (const [k, attacks] of counts.entries()) push(ip, 2 + 2 * k, [player(3, 0, { attacks })]);
    const v = ip.views[3];
    sampleAt(ip, 3); // the first sample jumps R to 3, over tick 2
    expect(v?.attacks).toBe(0);
    sampleAt(ip, 5);
    expect(v?.attacks).toBe(2);
    expect(v?.snapped).toBe(false);
    sampleAt(ip, 5.5);
    expect(v?.attacks).toBe(0);
    sampleAt(ip, 9);
    expect(v?.attacks).toBe(4);
    for (let tick = 12; tick <= 40; tick += 2) push(ip, tick, [player(3, 0, { attacks: 1 })]);
    // One 500 ms frame (a hidden tab): R moves 30 ticks without jumping, but only the attacks of
    // the last 15 ticks (26…38) are still worth an attack effect.
    sampleAt(ip, 39);
    expect(ip.renderTick).toBeCloseTo(39, 9);
    expect(v?.attacks).toBe(7);
    expect(v?.snapped).toBe(true);
    sampleAt(ip, 40);
    expect(v?.attacks).toBe(1);
    expect(v?.snapped).toBe(false);
  });

  it('keeps viewTick within the buffered snapshots', () => {
    const ip = new Interpolator();
    expect(Number.isNaN(ip.viewTick)).toBe(true);
    ip.sample(0);
    expect(Number.isNaN(ip.viewTick)).toBe(true);
    push(ip, 10, [player(3, 1)]);
    ip.sample(10 * T + LAG); // R is 4 ticks before the only snapshot
    expect(ip.renderTick).toBeCloseTo(6, 9);
    expect(ip.viewTick).toBe(10);
    expect(ip.views[3]?.visible).toBe(true); // holding the oldest
    expect(ip.views[3]?.x).toBe(1);
    ip.sample(30 * T + LAG);
    expect(ip.renderTick).toBeGreaterThan(16);
    expect(ip.viewTick).toBeCloseTo(16, 9);
  });

  it('keeps late snapshots out of its offset, unless none came on time', () => {
    const afterHitch = (late: boolean) => {
      const ip = new Interpolator();
      for (let tick = 2; tick <= 20; tick += 2) push(ip, tick, [player(3, xAt(tick))]);
      sampleAt(ip, 16);
      // A main-thread hitch: snapshots 22 to 40 are handled together, 100 ms after 40 arrived.
      for (let tick = 22; tick <= 40; tick += 2) {
        ip.push(tick, [player(3, xAt(tick))], 1, 0, 40 * T + LAG + 100, late);
      }
      sampleAt(ip, 38);
      return ip.renderTick;
    };
    expect(afterHitch(true)).toBeCloseTo(38, 9);
    expect(afterHitch(false)).toBeLessThan(37); // dragged back 2.2 ticks, and more to come
    // Only late snapshots so far: the highest sample (the least late) stands in.
    const burst = (ip: Interpolator) => {
      for (let tick = 2; tick <= 10; tick += 2) {
        ip.push(tick, [player(3, xAt(tick))], 1, 0, 10 * T + LAG + 200, true);
      }
    };
    const fresh = new Interpolator();
    burst(fresh);
    sampleAt(fresh, 6);
    expect(fresh.renderTick).toBeCloseTo(6 - 200 / T, 9);
    // The first snapshot handled on time replaces it.
    const settled = new Interpolator();
    burst(settled);
    push(settled, 12, [player(3, xAt(12))]);
    sampleAt(settled, 8);
    expect(settled.renderTick).toBeCloseTo(8, 9);
  });

  it('sizes the delay from the snapshot interval and jitter, within 50–200 ms', () => {
    const ip = new Interpolator();
    push(ip, 2, [player(3, 0)]);
    ip.sample(100, 0);
    expect(ip.delayMs).toBeCloseTo(4 * T, 9);
    ip.sample(110, 20);
    expect(ip.delayMs).toBeCloseTo(4 * T + 40, 9);
    ip.sample(120, 100);
    expect(ip.delayMs).toBe(200);
    // A snapshot every tick: one interval is 17 ms, so the floor of 50 ms applies.
    const every = new Interpolator();
    for (let tick = 1; tick <= 100; tick++) push(every, tick, [player(3, 0)]);
    every.sample(100 * T + LAG, 0);
    expect(every.delayMs).toBe(50);

    // V-NET-024 explicit checks: ~67 ms at 0 jitter (30 Hz), <= 90 ms at 10 ms jitter, 200 ms at 100 ms.
    expect(Math.round(interpolationDelayMs(2 * T, 0))).toBe(67);
    expect(interpolationDelayMs(2 * T, 10)).toBeLessThanOrEqual(90);
    expect(interpolationDelayMs(2 * T, 100)).toBe(200);
    expect(interpolationDelayMs(T, 0)).toBe(50);
  });

  it('records < 1 underrun per minute at 30 ms jitter and never warps backwards (V-NET-024)', () => {
    const rows = run(T, (sent, rng) => sent + LAG + rng.range(-30, 30), 62);
    const warmupEnd = rows.find((r) => r.now >= 2000);
    const endRow = rows[rows.length - 1];
    expect(warmupEnd).toBeDefined();
    expect(endRow).toBeDefined();
    const underrunsInMinute = (endRow?.underruns ?? 0) - (warmupEnd?.underruns ?? 0);
    expect(underrunsInMinute).toBeLessThan(1);

    let prevX = Number.NEGATIVE_INFINITY;
    for (const r of rows) {
      if (!r.visible) continue;
      expect(r.x).toBeGreaterThanOrEqual(prevX - 1e-9);
      prevX = r.x;
    }
  });

  it('recovers interpolation delay within 1.5 s after 400 ms and 1500 ms lagsim stalls without backward warps (V-NET-024, gaps 105 & 106)', () => {
    for (const stallMs of [400, 1500]) {
      const time = new ManualClock(0);
      const [near, far] = createTransportPair(time);
      const link = lagsim(near, { delayMs: 40, jitterMs: 5, seed: 17 }, time);
      const clock = new ServerClock();
      const ip = new Interpolator();
      clock.start(0, 0);

      link.onMessage((raw) => {
        const { tick, x } = JSON.parse(raw as string) as { tick: number; x: number };
        const now = time.now();
        clock.onSnapshot(tick, 2, false, now);
        ip.push(tick, [player(3, x)], 1, 0, now);
      });

      let serverTick = 0;
      const sendNext = () => {
        serverTick += 2;
        far.send(JSON.stringify({ tick: serverTick, x: xAt(serverTick) }));
        time.setTimeout(sendNext, 2 * T);
      };
      time.setTimeout(sendNext, 2 * T);

      let prevX = Number.NEGATIVE_INFINITY;
      let maxExtrapolatedGainM = 0;
      let lastTrueNewestX = 0;
      const stepFrames = (durationMs: number) => {
        const until = time.now() + durationMs;
        while (time.now() < until) {
          time.advance(T);
          ip.sample(time.now(), clock.jitterMs);
          const v = ip.views[3];
          if (v?.visible) {
            expect(v.x, `monotonic x during ${stallMs} ms stall`).toBeGreaterThanOrEqual(
              prevX - 1e-9,
            );
            prevX = v.x;
            if (!Number.isNaN(ip.newestTick)) {
              lastTrueNewestX = xAt(ip.newestTick);
              maxExtrapolatedGainM = Math.max(maxExtrapolatedGainM, v.x - lastTrueNewestX);
            }
          }
        }
      };

      stepFrames(3000);
      const steadyDelay = ip.delayMs;
      expect(steadyDelay).toBeLessThan(90);

      // Trigger network stall.
      link.stall(stallMs);
      stepFrames(stallMs);
      // Extrapolation never exceeded 100 ms (SPEED * 0.1 s = 0.5 m).
      expect(maxExtrapolatedGainM).toBeLessThanOrEqual(SPEED * 0.1 + 1e-6);

      // Within 1.5 s after the stall ends, delay recovers near steady-state and render lag is small.
      stepFrames(1500);
      expect(ip.delayMs, `delay recovery after ${stallMs} ms stall`).toBeLessThan(steadyDelay + 12);
      const lagMs = (ip.newestTick - ip.renderTick) * T;
      expect(lagMs, `render lag recovery after ${stallMs} ms stall`).toBeLessThan(steadyDelay + 45);
    }
  });

  it('re-anchors on the next snapshot handled on time when the server tick jumps', () => {
    // The server dropped 10 ticks after a stall: from tick 42 on, each snapshot arrives 10 ticks
    // (167 ms) later against the time than before.
    const arrival = (tick: number) => (tick + (tick > 40 ? 10 : 0)) * T + LAG;
    const run = (reanchor: boolean) => {
      const ip = new Interpolator();
      let next = 2;
      let lastAhead = 0;
      let at54 = { r: Number.NaN, snapped: false };
      for (let t = 2; t <= 160; t++) {
        const now = t * T + LAG;
        while (arrival(next) <= now) {
          ip.push(next, [player(3, xAt(next))], 1, 0, arrival(next));
          if (reanchor && next === 42) ip.reanchor();
          next += 2;
        }
        ip.sample(now);
        if (ip.renderTick > ip.newestTick) lastAhead = t;
        if (t === 54) at54 = { r: ip.renderTick, snapped: ip.views[3]?.snapped ?? false };
      }
      return { lastAhead, at54, end: ip.renderTick };
    };
    // Easing alone leaves R past the newest snapshot (extrapolating, then holding) for over 1 s.
    expect(run(false).lastAhead * T + LAG - arrival(42)).toBeGreaterThan(1000);
    // Re-anchored, R jumps back as snapshot 44 arrives, to 4 ticks behind it, and stays on target.
    const fixed = run(true);
    expect(fixed.lastAhead).toBe(53);
    expect(fixed.at54.r).toBeCloseTo(40, 9);
    expect(fixed.at54.snapped).toBe(true);
    expect(fixed.end).toBeCloseTo(146, 6);
    // A late snapshot leaves the re-anchor to the next one handled on time.
    const ip = new Interpolator();
    for (let tick = 2; tick <= 40; tick += 2) push(ip, tick, [player(3, xAt(tick))]);
    sampleAt(ip, 36);
    ip.push(42, [player(3, xAt(42))], 1, 0, arrival(42));
    ip.reanchor();
    ip.push(44, [player(3, xAt(44))], 1, 0, arrival(44) + 10, true);
    ip.sample(arrival(44) + 10);
    expect(ip.renderTick).toBeGreaterThan(ip.newestTick);
    ip.push(46, [player(3, xAt(46))], 1, 0, arrival(46));
    ip.sample(arrival(46));
    expect(ip.renderTick).toBeCloseTo(42, 9);
    expect(ip.views[3]?.snapped).toBe(true);
  });

  it('ignores stale ticks, wraps its buffer and forgets everything on reset', () => {
    const ip = new Interpolator({ capacity: 8 });
    for (let tick = 2; tick <= 40; tick += 2) push(ip, tick, [player(3, xAt(tick))]);
    push(ip, 30, [player(3, 99)]);
    expect(ip.buffered).toBe(8);
    expect(ip.newestTick).toBe(40);
    sampleAt(ip, 35);
    expect(ip.views[3]?.x).toBeCloseTo(xAt(35), 9);
    ip.reset();
    expect(ip.buffered).toBe(0);
    expect(Number.isNaN(ip.renderTick)).toBe(true);
    expect(Number.isNaN(ip.viewTick)).toBe(true);
    expect(ip.views[3]?.visible).toBe(false);
    ip.sample(5000);
    expect(ip.views.some((v) => v.visible)).toBe(false);
  });
});
