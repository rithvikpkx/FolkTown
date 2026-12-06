/** ServerClock: the server time estimate, the ping schedule and the input-queue steering. */
import { Rng } from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
import { ManualClock, ServerClock } from '../src/index.ts';

const T = 1000 / 60;

/** One direction of an ordered link: delay ± jitter, never overtaking, optionally stalled. */
class Link {
  stallUntil = Number.NEGATIVE_INFINITY;
  delayMs: number;
  jitterMs: number;
  private readonly rng: Rng;
  private last = Number.NEGATIVE_INFINITY;

  constructor(delayMs: number, jitterMs: number, rng: Rng) {
    this.delayMs = delayMs;
    this.jitterMs = jitterMs;
    this.rng = rng;
  }

  arrival(sentAt: number): number {
    const j = this.jitterMs > 0 ? this.rng.range(-this.jitterMs, this.jitterMs) : 0;
    let at = Math.max(this.last, sentAt + Math.max(0, this.delayMs + j));
    if (sentAt < this.stallUntil) at = Math.max(at, this.stallUntil);
    this.last = at;
    return at;
  }
}

describe('server time', () => {
  it('settles within a tick of the server after the first pong, and stays there', () => {
    // The two machines share no epoch: server tick 0 began at local time -123456.7.
    const trueTick = (t: number) => (t + 123456.7) / T;
    const rng = new Rng(7);
    const up = new Link(40, 10, rng);
    const down = new Link(40, 10, rng);
    const time = new ManualClock(5000);
    const sc = new ServerClock();

    // The welcome leaves on a tick and arrives a one-way delay later, so it alone runs behind.
    const welcomeTick = Math.ceil(trueTick(time.now()));
    time.advanceTo(down.arrival(welcomeTick * T - 123456.7));
    sc.start(time.now(), welcomeTick);
    const start = time.now();
    const welcomeError = sc.serverTick(start) - trueTick(start);
    expect(welcomeError).toBeLessThan(-1.5);
    expect(welcomeError).toBeGreaterThan(-3.1);

    let pings = 0;
    let settledAt = Number.NaN;
    let worst = 0;
    while (time.now() < start + 30_000) {
      const now = time.now();
      if (sc.pingDue(now)) {
        pings++;
        const atServer = up.arrival(now);
        const serverTicks = trueTick(atServer); // tick + phase when the pong is written
        time.setTimeout(
          () => sc.onPong(now, serverTicks, time.now()),
          down.arrival(atServer) - now,
        );
      }
      const err = Math.abs(sc.serverTick(now) - trueTick(now));
      if (Number.isNaN(settledAt) && err < 1) settledAt = now - start;
      if (!Number.isNaN(settledAt)) worst = Math.max(worst, err);
      time.advance(T);
    }
    expect(settledAt).toBeLessThan(101); // the first pong, a round trip in
    expect(worst).toBeLessThan(1); // within a tick from then on (the gate is two)
    expect(pings).toBeGreaterThanOrEqual(33);
    expect(pings).toBeLessThanOrEqual(35);
    expect(sc.rttMs).toBeGreaterThan(70);
    expect(sc.rttMs).toBeLessThan(90);
    expect(sc.minRttMs).toBeGreaterThanOrEqual(60);
    expect(sc.minRttMs).toBeLessThan(70);
    expect(sc.rttJitterMs).toBeLessThan(15);
  });

  it('is off by half the route asymmetry, which pings cannot see', () => {
    const trueTick = (t: number) => t / T + 1000;
    const sc = new ServerClock();
    sc.start(0, 1000);
    // 60 ms out, 20 ms back: the server's reading is taken 20 ms after the midpoint the estimate
    // assumes, so it runs 20 ms (1.2 ticks) ahead.
    for (let c = 0; c < 8000; c += 1000) sc.onPong(c, trueTick(c + 60), c + 80);
    expect(sc.serverTick(9000) - trueTick(9000)).toBeCloseTo(1.2, 9);
  });

  it('uses the lowest-RTT sample of the last eight', () => {
    const truth = (t: number) => t / T + 100;
    const sc = new ServerClock({ joinPings: 1 }); // the seed: the first pong and the next two
    expect(Number.isNaN(sc.serverTick(0))).toBe(true);
    sc.start(0, 0);
    expect(sc.running).toBe(true);
    expect(sc.synced).toBe(false);

    sc.onPong(1000, truth(1040), 1080); // 80 ms, symmetric
    expect(sc.synced).toBe(true);
    expect(sc.rttMs).toBe(80);
    expect(sc.serverTick(2000)).toBeCloseTo(truth(2000), 9);

    // 380 ms with the extra 300 all on the way back: taken, it would put the estimate 9 ticks
    // behind. A seed pong, it leaves the smoothed RTT at the lowest.
    sc.onPong(2000, truth(2040), 2380);
    expect(sc.serverTick(3000)).toBeCloseTo(truth(3000), 9);
    expect(sc.minRttMs).toBe(80);
    expect(sc.rttMs).toBe(80);

    // Pongs from the future or ten seconds late are ignored.
    sc.onPong(5000, truth(0), 4000);
    sc.onPong(0, truth(0), 10_000);
    expect(sc.minRttMs).toBe(80);

    // Eight newer samples push the 80 ms one out.
    for (let i = 0; i < 8; i++) {
      const c = 3000 + i * 1000;
      sc.onPong(c, truth(c + 60), c + 120);
    }
    expect(sc.minRttMs).toBe(120);
    expect(sc.serverTick(20_000)).toBeCloseTo(truth(20_000), 9);

    // A restart after a resume keeps the synced estimate rather than the welcome's tick.
    sc.start(21_000, 5);
    expect(sc.serverTick(21_000)).toBeCloseTo(truth(21_000), 9);

    sc.reset();
    expect(sc.running).toBe(false);
    expect(sc.synced).toBe(false);
    expect(Number.isNaN(sc.rttMs)).toBe(true);
    expect(Number.isNaN(sc.serverTick(21_000))).toBe(true);
    sc.start(21_000, 5);
    expect(sc.serverTick(21_000)).toBe(5);
  });

  it('keeps late pongs out of the smoothed RTT but among the kept samples', () => {
    const truth = (t: number) => t / T + 100;
    const sc = new ServerClock({ joinPings: 1 }); // the seed: the first pong and the next two
    sc.start(0, 0);
    // Handled late from the start: the smoothed RTT is the lowest late sample so far,
    sc.onPong(1000, truth(1040), 1580, true);
    expect(sc.rttMs).toBe(580);
    expect(sc.synced).toBe(true);
    sc.onPong(1100, truth(1140), 1590, true);
    expect(sc.rttMs).toBe(490);
    expect(sc.minRttMs).toBe(490);
    sc.onPong(1200, truth(1240), 1800, true);
    expect(sc.rttMs).toBe(490);
    // and past the seed pongs, the first pong on time replaces it outright.
    sc.onPong(2000, truth(2040), 2080);
    expect(sc.rttMs).toBe(80);
    expect(sc.rttJitterMs).toBe(0);
    expect(sc.serverTick(3000)).toBeCloseTo(truth(3000), 9);
    // From then on a late pong moves neither the smoothed RTT nor its deviation, and can't be the
    // lowest kept sample while an on-time one is lower.
    sc.onPong(3000, truth(3040), 3700, true);
    expect(sc.rttMs).toBe(80);
    expect(sc.rttJitterMs).toBe(0);
    expect(sc.minRttMs).toBe(80);
    sc.onPong(4000, truth(4040), 4100);
    expect(sc.rttMs).toBeCloseTo(84, 9);
    expect(sc.rttJitterMs).toBeCloseTo(4, 9);
  });

  it('starts the smoothed RTT at the lowest of the seed pongs, late or not', () => {
    // The second tab of a two-tab browser check, just after its cold join: the first pong was
    // handled late, after a hitch, and the second slow but on time, its gap too soon after the
    // hitch to count as one. Smoothed from that second pong, the RTT read 39 ms two pongs past the
    // quick ones, against a lowest sample of 4.3. The seed takes those two pongs as well.
    const truth = (t: number) => t / T + 100;
    const sc = new ServerClock();
    sc.start(0, 0);
    const pongs = [
      // [sent at, round trip, handled late, smoothed RTT after]
      [0, 487.2, true, 487.2],
      [400, 106.3, false, 106.3],
      [520, 10.6, false, 10.6],
      [620, 12.5, false, 10.6],
      [720, 4.9, false, 4.9],
      [1720, 4.6, false, 4.6],
      [2720, 4.3, false, 4.3],
      [3720, 5.3, false, 4.5],
    ] as const;
    for (const [c, rtt, late, smoothed] of pongs) {
      sc.onPong(c, truth(c + rtt / 2), c + rtt, late);
      expect(sc.rttMs, `after the pong to ${c}`).toBeCloseTo(smoothed, 9);
    }
  });

  it('keeps a held-up quick pong out of the smoothed RTT, and starts again on each link', () => {
    const truth = (t: number) => t / T + 100;
    const sc = new ServerClock();
    const pong = (c: number, rtt: number) => sc.onPong(c, truth(c + rtt / 2), c + rtt);
    sc.start(0, 0);
    // The second pong is held up 5 s by a frozen tab, the quick pings after it going out once the
    // tab runs again.
    const seen: number[] = [];
    for (const [c, rtt] of [
      [0, 40],
      [100, 5000],
      [5100, 40],
      [5200, 41],
      [5300, 40],
    ] as const) {
      pong(c, rtt);
      seen.push(sc.rttMs);
    }
    expect(seen).toEqual([40, 40, 40, 40, 40]);
    expect(sc.rttJitterMs).toBe(0);
    // The next two pongs still seed it; past them, each pong moves it 0.2 of the way.
    pong(6300, 140);
    pong(7300, 140);
    expect(sc.rttMs).toBe(40);
    pong(8300, 140);
    expect(sc.rttMs).toBeCloseTo(60, 9);

    // A resume's quick pongs start it again: the new link's first replaces it, then the lowest.
    sc.start(9000, 0);
    pong(9000, 200);
    expect(sc.rttMs).toBe(200);
    pong(9100, 180);
    pong(9200, 190);
    expect(sc.rttMs).toBe(180);

    // Held up, the first pong shows until the next one, a round trip after the tab runs again.
    sc.reset();
    sc.start(0, 0);
    pong(0, 5000);
    expect(sc.rttMs).toBe(5000);
    pong(5000, 40);
    expect(sc.rttMs).toBe(40);
  });

  it('seeds from the two pongs after the quick ones too, so a stall over all five is soon gone', () => {
    // At a 500 ms round trip the five quick pings are in flight together, and a network stall,
    // which the caller can't flag, holds every pong until 1200.
    const truth = (t: number) => t / T + 100;
    const sc = new ServerClock();
    const pong = (c: number, readAt: number, at: number) => sc.onPong(c, truth(readAt), at);
    sc.start(0, 100);
    for (const c of [0, 100, 200, 300, 400]) {
      expect(sc.pingDue(c)).toBe(true);
      pong(c, c + 250, 1200);
    }
    expect([sc.rttMs, sc.joinPongsDue]).toEqual([800, 0]);
    // The next ping, at 1400, comes back in 500 ms, and the smoothed RTT is right at once, where
    // smoothing would leave 740, and 692 a second later.
    expect(sc.pingDue(1400)).toBe(true);
    pong(1400, 1650, 1900);
    expect(sc.rttMs).toBe(500);
    pong(2400, 2650, 2900);
    pong(3400, 3650, 3900);
    expect(sc.rttMs).toBe(500);
    expect(sc.jumps).toBe(0);
  });

  it('seeds from a late quick pong that is the lowest, then smooths the on-time pongs after', () => {
    const truth = (t: number) => t / T + 100;
    const sc = new ServerClock();
    const pong = (c: number, rtt: number, late = false) =>
      sc.onPong(c, truth(c + rtt / 2), c + rtt, late);
    sc.start(0, 100);
    pong(0, 30, true);
    for (const c of [100, 200, 300, 400, 1400, 2400]) pong(c, 50);
    expect([sc.rttMs, sc.rttSeedIsLate, sc.joinPongsDue]).toEqual([30, false, 0]);
    // Not all late: the next on-time pong moves it 0.2 of the way rather than replacing it,
    pong(3400, 80);
    expect(sc.rttMs).toBeCloseTo(40, 9);
    // and a late one does not move it.
    pong(4400, 10, true);
    expect(sc.rttMs).toBeCloseTo(40, 9);
    expect(sc.rttSeedIsLate).toBe(false);
  });

  it('with no quick pings, pings at the start and then once a second, seeding from two pongs', () => {
    const truth = (t: number) => t / T + 100;
    const sc = new ServerClock({ joinPings: 0 });
    const pong = (c: number, rtt: number) => sc.onPong(c, truth(c + rtt / 2), c + rtt);
    sc.start(1000, 100);
    const due: number[] = [];
    for (let t = 1000; t <= 3500; t++) if (sc.pingDue(t)) due.push(t);
    expect(due).toEqual([1000, 2000, 3000]);
    expect(sc.joinPongsDue).toBe(0);
    pong(1000, 80);
    expect(sc.rttMs).toBe(80);
    pong(2000, 60);
    expect(sc.rttMs).toBe(60);
    pong(3000, 110);
    expect(sc.rttMs).toBeCloseTo(70, 9);
    expect(sc.joinPongsDue).toBe(0);
  });

  it('drops a pong of 10 s or more in the join window, so the next counts in its place', () => {
    const truth = (t: number) => t / T + 100;
    const sc = new ServerClock();
    const pong = (c: number, rtt: number) => sc.onPong(c, truth(c + rtt / 2), c + rtt);
    sc.start(0, 100);
    for (const c of [0, 100, 200, 300]) pong(c, 50 + c / 10);
    expect([sc.rttMs, sc.joinPongsDue]).toEqual([50, 1]);
    // The fifth comes back after exactly 10 s: dropped, it changes nothing,
    pong(400, 10_000);
    expect([sc.rttMs, sc.minRttMs, sc.joinPongsDue, sc.jumps]).toEqual([50, 50, 1, 0]);
    // so the next pong counts as the last quick one, and the seed takes two more after it.
    const seen: number[] = [];
    for (const c of [11_000, 12_000, 13_000, 14_000]) {
      pong(c, 100);
      seen.push(sc.rttMs, sc.joinPongsDue);
    }
    expect(seen).toEqual([50, 0, 50, 0, 50, 0, 60, 0]);
  });

  it('counts down the quick pongs still due (joinPongsDue)', () => {
    const truth = (t: number) => t / T + 100;
    const sc = new ServerClock();
    const pong = (c: number, rtt: number) => sc.onPong(c, truth(c + rtt / 2), c + rtt);
    expect(sc.joinPongsDue).toBe(0);
    sc.start(0, 100);
    const seen: number[][] = [[sc.joinPongsDue]];
    for (const [c, rtt] of [
      [0, 90],
      [100, 70],
      [200, 80],
      [300, 60],
      [400, 75],
      [1400, 50],
      [2400, 65],
      [3400, 100],
    ] as const) {
      pong(c, rtt);
      seen.push([sc.joinPongsDue, sc.rttMs]);
    }
    // It reaches 0 with the quick pongs' lowest; the two seed pongs after them can still lower it.
    expect(seen).toEqual([
      [5],
      [4, 90],
      [3, 70],
      [2, 70],
      [1, 60],
      [0, 60],
      [0, 50],
      [0, 50],
      [0, 60],
    ]);
    // A resume's start counts them again, and a reset clears them.
    sc.start(5000, 100);
    expect(sc.joinPongsDue).toBe(5);
    pong(5000, 50);
    expect(sc.joinPongsDue).toBe(4);
    sc.reset();
    expect(sc.joinPongsDue).toBe(0);
  });

  it('says while the smoothed RTT holds only pongs handled late (rttSeedIsLate)', () => {
    const truth = (t: number) => t / T + 100;
    const sc = new ServerClock({ joinPings: 1 }); // the seed: the first pong and the next two
    const pong = (c: number, rtt: number, late = false) =>
      sc.onPong(c, truth(c + rtt / 2), c + rtt, late);
    expect(sc.rttSeedIsLate).toBe(false);
    sc.start(0, 100);
    // Every seed pong handled late: the smoothed RTT is their lowest, all late,
    pong(0, 300, true);
    expect([sc.rttMs, sc.rttSeedIsLate]).toEqual([300, true]);
    pong(1000, 250, true);
    pong(2000, 280, true);
    expect([sc.rttMs, sc.rttSeedIsLate]).toEqual([250, true]);
    // and past them a late pong sets it to the lowest kept sample, still all late.
    pong(3000, 200, true);
    expect([sc.rttMs, sc.rttSeedIsLate]).toEqual([200, true]);
    // The first pong on time replaces it outright, rather than moving it 0.2 of the way,
    pong(4000, 260);
    expect([sc.rttMs, sc.rttSeedIsLate]).toEqual([260, false]);
    // after which a late one does not move it.
    pong(5000, 100, true);
    expect([sc.rttMs, sc.rttSeedIsLate]).toEqual([260, false]);
    // A resume's start leaves both until the new link's first pong, which starts the seed again.
    sc.start(6000, 100);
    expect([sc.rttMs, sc.rttSeedIsLate]).toEqual([260, false]);
    pong(6000, 400, true);
    expect([sc.rttMs, sc.rttSeedIsLate]).toEqual([400, true]);
    // Once a seed pong is on time, the seed is not all late, even when a late one is the lowest,
    pong(7000, 300);
    expect([sc.rttMs, sc.rttSeedIsLate]).toEqual([300, false]);
    pong(8000, 250, true);
    expect([sc.rttMs, sc.rttSeedIsLate]).toEqual([250, false]);
    // so the next pong on time moves it 0.2 of the way.
    pong(9000, 300);
    expect(sc.rttMs).toBeCloseTo(260, 9);
    expect(sc.rttSeedIsLate).toBe(false);
    sc.reset();
    expect(sc.rttSeedIsLate).toBe(false);
  });

  it('starts over, and pings at once, when a pong shows the server tick jumped', () => {
    // Each pong brackets the server's time within half its round trip; one whose bracket misses the
    // best sample's by over 6 ticks shows a jump.
    let behind = 0;
    const truth = (t: number) => t / T + 100 - behind;
    const sc = new ServerClock({ joinPings: 1 });
    // A pong for the ping sent at `c`, read `low` ticks low at `readAt`, back at `at`.
    const pong = (c: number, readAt: number, at: number, low = 0) =>
      sc.onPong(c, truth(readAt) - low, at);
    sc.start(0, 100);
    expect(sc.pingDue(0)).toBe(true);
    pong(0, 40, 80);
    pong(1000, 1030, 1060); // the best, at 60 ms
    pong(2000, 2040, 2080);
    // A server catching up reads up to 4 ticks low: no jump.
    pong(3000, 3040, 3080, 4);
    expect(sc.jumps).toBe(0);
    expect(sc.minRttMs).toBe(60);
    expect(sc.serverTick(3500)).toBeCloseTo(truth(3500), 9);
    expect(sc.pingDue(4400)).toBe(true);
    expect(sc.pingDue(4900)).toBe(false);

    // The server's thread stalls from 3900 to 4900, then drops 56 ticks, and its tick stays that
    // far behind. The ping sent at 4400 waited 500 ms for it: its bracket is 540 ms wide, but
    // still misses the best one's by 24 ticks. (One that waited out the whole stall could not
    // tell: its bracket would span the drop.)
    behind = 56;
    pong(4400, 4900, 4940);
    expect(sc.jumps).toBe(1);
    expect(sc.minRttMs).toBe(540);
    // The estimate is that pong's alone, 230 ms ahead (half its round trip, less the way back),
    // so a ping goes out now rather than at 5400,
    expect(sc.serverTick(4940) - truth(4940)).toBeCloseTo(13.8, 9);
    expect(sc.pingDue(4940)).toBe(true);
    // and its pong, whose bracket overlaps, puts the estimate right.
    pong(4940, 4980, 5020);
    expect(sc.jumps).toBe(1);
    expect(sc.minRttMs).toBe(80);
    expect(sc.serverTick(6000)).toBeCloseTo(truth(6000), 9);
    expect(sc.pingDue(5500)).toBe(false);
    expect(sc.pingDue(5940)).toBe(true);

    // The laptop slept 10 s: the server's clock ran on while this one stood still.
    behind -= 600;
    pong(7000, 7040, 7080);
    expect(sc.jumps).toBe(2);
    expect(sc.serverTick(7080)).toBeCloseTo(truth(7080), 9);
    sc.reset();
    expect(sc.jumps).toBe(0);

    // The margin, with brackets 10 ms wide: 4 ticks low is no jump, 7 is.
    behind = 0;
    sc.start(0, 100);
    pong(0, 5, 10);
    pong(1000, 1005, 1010, 4);
    expect(sc.jumps).toBe(0);
    pong(2000, 2005, 2010, 7);
    expect(sc.jumps).toBe(1);
    expect(sc.serverTick(3000)).toBeCloseTo(truth(3000) - 7, 9);
  });

  it('pings five times, 100 ms apart, after each start, then once a second', () => {
    const sc = new ServerClock();
    expect(sc.pingDue(0)).toBe(false);
    sc.start(1000, 50);
    const due: number[] = [];
    for (let t = 1000; t <= 4500; t++) if (sc.pingDue(t)) due.push(t);
    expect(due).toEqual([1000, 1100, 1200, 1300, 1400, 2400, 3400, 4400]);

    sc.start(5000, 400); // a resume
    due.length = 0;
    for (let t = 5000; t <= 6500; t++) if (sc.pingDue(t)) due.push(t);
    expect(due).toEqual([5000, 5100, 5200, 5300, 5400, 6400]);
  });
});

describe('queue target', () => {
  /** Snapshots every two ticks from `fromTick`, arriving `delay(k)` ms after they leave. */
  function feed(
    sc: ServerClock,
    fromTick: number,
    count: number,
    delay: (k: number) => number,
    queue = 2,
    starved = false,
  ): number {
    let tick = fromTick;
    for (let k = 0; k < count; k++, tick += 2)
      sc.onSnapshot(tick, queue, starved, tick * T + delay(k));
    return tick;
  }

  it('is two commands on a steady link, and the prefill one more', () => {
    const sc = new ServerClock();
    sc.start(0, 0);
    feed(sc, 2, 100, () => 40);
    expect(sc.jitterMs).toBeCloseTo(0, 9);
    expect(sc.queueTarget).toBeCloseTo(2, 9);
    expect(sc.prefill).toBe(3);
  });

  it('keeps late snapshots out of the jitter', () => {
    const jitter = (late: boolean, stallMs?: number) => {
      const sc = new ServerClock({ stallMs });
      sc.start(0, 0);
      let tick = feed(sc, 2, 50, () => 40);
      // A hitch: fifteen snapshots are handled together when the last of them arrives.
      const at = (tick + 28) * T + 40;
      for (let k = 0; k < 15; k++, tick += 2) sc.onSnapshot(tick, 2, false, at, late);
      feed(sc, tick, 10, () => 40);
      return sc.jitterMs;
    };
    expect(jitter(true)).toBeCloseTo(0, 9);
    // Handled on time, the same burst would count, were it not a stall (see 'stalls').
    expect(jitter(false, Number.POSITIVE_INFINITY)).toBeGreaterThan(10);
  });

  it('ignores the snapshot jitter by default, and widens by jitterGain times it, up to six', () => {
    const steady = new ServerClock();
    steady.start(0, 0);
    feed(steady, 2, 200, (k) => 40 + (k % 2 === 0 ? -10 : 10));
    expect(steady.jitterMs).toBeCloseTo(20, 2);
    expect(steady.queueTarget).toBeCloseTo(2, 9);

    const sc = new ServerClock({ jitterGain: 2 });
    sc.start(0, 0);
    // Arrivals alternately 10 ms early and late: every interval is off by 20 ms.
    feed(sc, 2, 200, (k) => 40 + (k % 2 === 0 ? -10 : 10));
    expect(sc.jitterMs).toBeCloseTo(20, 2);
    expect(sc.queueTarget).toBeCloseTo(2 + 40 / T, 2);
    expect(sc.prefill).toBe(Math.round(2 + 40 / T) + 1);

    const wild = new ServerClock({ jitterGain: 2 });
    wild.start(0, 0);
    feed(wild, 2, 200, (k) => 100 + (k % 2 === 0 ? -60 : 60));
    expect(wild.queueTarget).toBe(6);
  });

  it('rises by half a command per starved snapshot after the grace period, then decays', () => {
    const sc = new ServerClock();
    sc.start(0, 0);
    // Starved reports in the first 500 ms are the queue filling up.
    let tick = feed(sc, 2, 14, () => 0, 0, true);
    expect((tick - 2) * T).toBeLessThan(500);
    expect(sc.queueTarget).toBeCloseTo(2, 9);
    tick = feed(sc, tick + 4, 3, () => 0, 0, true);
    expect(sc.queueTarget).toBeCloseTo(3.5, 1);
    tick = feed(sc, tick, 10, () => 0, 0, true);
    expect(sc.queueTarget).toBeCloseTo(5, 9); // the boost stops at 3
    // 0.25 a second without starvation.
    tick = feed(sc, tick, 120, () => 0); // 4 s
    expect(sc.queueTarget).toBeCloseTo(4, 1);
    feed(sc, tick, 240, () => 0); // 8 s more
    expect(sc.queueTarget).toBeCloseTo(2, 9);
  });

  it('steers dilation within ±3%, ignoring depth errors of a quarter command', () => {
    const sc = new ServerClock();
    sc.start(0, 0);
    let tick = feed(sc, 40, 100, () => 0, 2); // past the grace period, on target
    expect(sc.dilation).toBe(1);
    tick = feed(sc, tick, 100, () => 0, 2.2);
    expect(sc.dilation).toBe(1);
    tick = feed(sc, tick, 100, () => 0, 3);
    expect(sc.dilation).toBeCloseTo(1 - 0.02 * 0.75, 3);
    tick = feed(sc, tick, 100, () => 0, 20);
    expect(sc.dilation).toBe(0.97);
    feed(sc, tick, 200, () => 0, 0);
    expect(sc.dilation).toBe(1.03);
    // A restart forgets the depth and runs at 1 until reports come back.
    sc.resetQueue(10_000);
    expect(sc.dilation).toBe(1);
    expect(Number.isNaN(sc.queueAvg)).toBe(true);
  });

  it('skips a backlog six over the target down to one over, then waits for the reports', () => {
    // 16 ms ticks keep the arithmetic exact: steady arrivals, no jitter, a target of exactly 2.
    const sc = new ServerClock({ tickMs: 16 });
    sc.start(0, 0);
    const at = (tick: number) => tick * 16 + 40;
    sc.onSnapshot(2, 20, false, at(2));
    expect(sc.backlogSkip(at(2))).toBe(0); // grace period
    sc.onSnapshot(40, 7, false, at(40));
    expect(sc.backlogSkip(at(40))).toBe(0); // five over: drained by dilation instead
    sc.onSnapshot(42, 9, false, at(42));
    expect(sc.backlogSkip(at(42))).toBe(6);
    expect(sc.queue).toBe(3);
    // Reports already on the way still show the backlog; with no RTT yet, wait 300 + 200 ms.
    sc.onSnapshot(44, 9, false, at(44));
    expect(sc.backlogSkip(at(44))).toBe(0);
    expect(sc.backlogSkip(at(42) + 499)).toBe(0);
    expect(sc.backlogSkip(at(42) + 500.001)).toBe(6);

    // With an RTT, the wait is RTT + 200 ms.
    const fast = new ServerClock({ tickMs: 16 });
    fast.start(0, 0);
    fast.onPong(0, 3, 100);
    fast.onSnapshot(40, 9, false, at(40));
    expect(fast.backlogSkip(at(40))).toBe(6);
    fast.onSnapshot(42, 9, false, at(42));
    expect(fast.backlogSkip(at(40) + 299)).toBe(0);
    expect(fast.backlogSkip(at(40) + 300.001)).toBe(6);
  });
});

interface QueueSimOptions {
  seconds: number;
  seed?: number;
  upMs?: number;
  upJitterMs?: number;
  downMs?: number;
  downJitterMs?: number;
  /** Client frame period, local ms. */
  frameMs?: number;
  /** Client clock rate error (0.001: 0.1% fast). */
  drift?: number;
  /** Changes at real times, ms. */
  steps?: { at: number; upMs?: number; upStallMs?: number }[];
}

interface QueueRow {
  t: number;
  depth: number;
  avg: number;
  target: number;
  dilation: number;
}

/**
 * A server applying one command per tick from a queue and reporting its depth every second tick,
 * and a client producing commands the way NetClient does (prefill, dilation, backlog skips),
 * over ordered, jittery links. Real time is the server's.
 */
function simulateQueue(o: QueueSimOptions) {
  const rng = new Rng(o.seed ?? 1);
  const up = new Link(o.upMs ?? 40, o.upJitterMs ?? 10, rng);
  const down = new Link(o.downMs ?? 40, o.downJitterMs ?? 10, rng);
  const frameMs = o.frameMs ?? T;
  const drift = o.drift ?? 0;
  const time = new ManualClock(0);
  const local = () => time.now() * (1 + drift);
  const sc = new ServerClock();
  const rows: QueueRow[] = [];
  const starved: number[] = [];
  let skipped = 0;
  let dropped = 0;
  const after = (at: number, fn: () => void) => time.setTimeout(fn, at - time.now());

  // Server.
  const WELCOME_TICK = 30;
  let queue = 0;
  let consumed = 0;
  let starvedFlag = false;
  let tick = 0;
  const serverTick = () => {
    tick++;
    if (queue > 0) {
      queue--;
      consumed++;
    } else {
      starvedFlag = true;
      if (consumed > 0) starved.push(time.now());
    }
    if (tick === WELCOME_TICK) after(down.arrival(time.now()), onWelcome);
    if (tick > WELCOME_TICK && tick % 2 === 0) {
      const n = tick;
      const depth = queue;
      const st = starvedFlag && consumed > 0; // as NetClient passes it: ack > 0
      starvedFlag = false;
      after(down.arrival(time.now()), () => onSnapshot(n, depth, st));
    }
    after((tick + 1) * T, serverTick);
  };
  after(T, serverTick);

  // Client.
  let joined = false;
  let acc = 0;
  let last = Number.NaN;
  let reset = true;
  let skip = 0;
  const onWelcome = () => {
    sc.start(local(), WELCOME_TICK);
    joined = true;
    acc = sc.prefill * T;
    reset = true;
    skip = 0;
  };
  const onSnapshot = (n: number, depth: number, st: boolean) => {
    sc.onSnapshot(n, depth, st, local());
    rows.push({
      t: time.now(),
      depth,
      avg: sc.queueAvg,
      target: sc.queueTarget,
      dilation: sc.dilation,
    });
  };
  const frame = () => {
    const now = local();
    if (joined) {
      const dt = reset || Number.isNaN(last) ? 0 : now - last;
      reset = false;
      acc += dt * sc.dilation;
      skip += sc.backlogSkip(now);
      let n = 0;
      while (acc >= T) {
        acc -= T;
        if (skip > 0) {
          skip--;
          skipped++;
        } else {
          n++;
        }
      }
      if (n > 0) {
        after(up.arrival(time.now()), () => {
          queue += n;
          if (queue > 32) {
            dropped += queue - 32;
            queue = 32;
          }
        });
      }
    }
    last = now;
    time.setTimeout(frame, frameMs / (1 + drift));
  };
  time.setTimeout(frame, 0);

  for (const s of o.steps ?? []) {
    after(s.at, () => {
      if (s.upMs !== undefined) up.delayMs = s.upMs;
      if (s.upStallMs !== undefined) up.stallUntil = s.at + s.upStallMs;
    });
  }

  time.advanceTo(o.seconds * 1000);
  return { rows, starved, skipped, dropped, clock: sc };
}

function rowsBetween(rows: readonly QueueRow[], from: number, to: number): QueueRow[] {
  return rows.filter((r) => r.t >= from && r.t < to);
}

function mean(xs: readonly number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function quantile(xs: readonly number[], q: number): number {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] as number;
}

/** How far the smoothed depth strays from the target, commands. */
function steering(rows: readonly QueueRow[]) {
  const errs = rows.map((r) => Math.abs(r.avg - r.target));
  return { mean: mean(errs), p95: quantile(errs, 0.95) };
}

describe('queue steering against a simulated server', () => {
  it.each([
    { name: '60 Hz frames', frameMs: T, drift: 0 },
    { name: '144 Hz frames, clock 0.1% fast', frameMs: 1000 / 144, drift: 0.001 },
    { name: '30 Hz frames, clock 0.1% slow', frameMs: 1000 / 30, drift: -0.001 },
  ])('holds the depth at the target over 40 ± 10 ms each way ($name)', ({ frameMs, drift }) => {
    const sim = simulateQueue({ seconds: 30, frameMs, drift, seed: 3 });
    const late = rowsBetween(sim.rows, 10_000, 30_000);
    expect(late.length).toBeGreaterThan(550);
    // The smoothed depth wanders inside the ±0.25 deadband plus measurement noise.
    const st = steering(late);
    expect(st.mean).toBeLessThan(0.35);
    expect(st.p95).toBeLessThan(0.75);
    expect(Math.abs(mean(late.map((r) => r.depth - r.target)))).toBeLessThan(0.3);
    for (const r of sim.rows) {
      expect(r.dilation).toBeGreaterThanOrEqual(0.97);
      expect(r.dilation).toBeLessThanOrEqual(1.03);
    }
    // Two commands: ±10 ms of jitter needs no more.
    expect(sim.clock.queueTarget).toBeCloseTo(2, 9);
    expect(sim.starved.filter((t) => t > 2000)).toEqual([]);
    expect(sim.skipped).toBe(0);
    expect(sim.dropped).toBe(0);
  });

  it('rebuilds the cushion after the route gets 60 ms longer, and drains it when it recovers', () => {
    const sim = simulateQueue({
      seconds: 40,
      seed: 5,
      steps: [
        { at: 10_000, upMs: 100 },
        { at: 25_000, upMs: 40 },
      ],
    });
    // Settled again two seconds after each change.
    expect(steering(rowsBetween(sim.rows, 12_000, 25_000)).mean).toBeLessThan(0.45);
    expect(steering(rowsBetween(sim.rows, 29_000, 40_000)).mean).toBeLessThan(0.45);
    // The shorter route delivers 3.6 commands at once: drained by dilation, not skipped.
    for (const r of rowsBetween(sim.rows, 25_000, 40_000)) {
      expect(r.depth).toBeLessThan(r.target + 6);
    }
    expect(sim.skipped).toBe(0);
    // The longer route starves the server once, briefly; the shorter one never does.
    expect(sim.starved.filter((t) => t > 2000 && t < 10_000)).toEqual([]);
    expect(sim.starved.filter((t) => t >= 10_000 && t < 10_500).length).toBeLessThanOrEqual(4);
    expect(sim.starved.filter((t) => t >= 10_500)).toEqual([]);
  });

  it('skips the burst after a 400 ms uplink stall instead of draining it at 3%', () => {
    const sim = simulateQueue({ seconds: 30, seed: 9, steps: [{ at: 10_000, upStallMs: 400 }] });
    expect(sim.skipped).toBeGreaterThan(8);
    // Within a second the depth is down near the target, which the starvation raised to 5 and
    // which then decays back over 12 s.
    for (const r of rowsBetween(sim.rows, 11_000, 30_000)) expect(r.depth).toBeLessThanOrEqual(10);
    expect(steering(rowsBetween(sim.rows, 14_000, 30_000)).mean).toBeLessThan(0.5);
    expect(sim.clock.queueTarget).toBeLessThan(3.2);
    expect(sim.starved.filter((t) => t > 2000 && t < 10_000)).toEqual([]);
    expect(sim.starved.filter((t) => t > 11_000)).toEqual([]);
    expect(sim.dropped).toBe(0);
  });
});

/** A stretch of time, ms: [start, length]. */
type Span = readonly [startMs: number, ms: number];

interface StallSimOptions {
  seed?: number;
  /** Delay each way, ms (40), plus a uniform ± `jitterMs` (10). */
  oneWayMs?: number;
  jitterMs?: number;
  /** Network stalls: frames due inside one arrive at its end, in order. */
  network?: readonly Span[];
  /**
   * Server stalls: the server is frozen, then runs up to four ticks back to back and drops the
   * rest, so its tick stays behind for good. Pings that reach it meanwhile are answered after that.
   */
  server?: readonly Span[];
  /** Main-thread hitches: frames arriving inside are handled late, at the end. */
  hitches?: readonly Span[];
  /** No pongs are sent after this, ms. */
  pongsUntil?: number;
}

/** A snapshot as handled; `n` numbers the frames handled, snapshots and pongs together. */
interface SnapRecord {
  n: number;
  tick: number;
  at: number;
  held: boolean;
  jitterMs: number;
}

interface PongRecord {
  n: number;
  at: number;
  sentAt: number;
  rttMs: number;
  jumps: number;
}

/** On the way down: a snapshot, or a pong (tick -1). */
interface DownFrame {
  at: number;
  late: boolean;
  tick: number;
  pingSentAt: number;
  serverTicks: number;
}

/**
 * A 60 Hz server sending a snapshot every second tick and answering pings, over ordered links
 * (pongs and snapshots share the way down), and a client handling each frame when it arrives.
 * Times are exact, so frames that arrive together are handled together, in order.
 */
function simulateStalls(sc: ServerClock, ms: number, o: StallSimOptions = {}) {
  const rng = new Rng(o.seed ?? 1);
  const oneWay = o.oneWayMs ?? 40;
  const jitter = o.jitterMs ?? 10;
  const pongsUntil = o.pongsUntil ?? Number.POSITIVE_INFINITY;
  const inside = (spans: readonly Span[] | undefined, t: number) =>
    spans?.find(([s, len]) => t >= s && t < s + len);
  const snaps: SnapRecord[] = [];
  const pongs: PongRecord[] = [];
  const pings: number[] = [];

  // Links: delay ± jitter, never overtaking; a frame due in a network stall arrives at its end.
  const arrival = (last: number, sentAt: number) => {
    const j = jitter > 0 ? rng.range(-jitter, jitter) : 0;
    let at = Math.max(last, sentAt + Math.max(0, oneWay + j));
    for (const [s, len] of o.network ?? []) if (at >= s && at < s + len) at = s + len;
    return at;
  };
  const up: { at: number; sentAt: number }[] = [];
  const down: DownFrame[] = [];
  let upLast = Number.NEGATIVE_INFINITY;
  let downLast = Number.NEGATIVE_INFINITY;
  const sendDown = (sentAt: number, tick: number, pingSentAt = 0, serverTicks = 0) => {
    downLast = arrival(downLast, sentAt);
    // A frame arriving in a hitch is handled late, at its end.
    const hitch = inside(o.hitches, downLast);
    const at = hitch === undefined ? downLast : hitch[0] + hitch[1];
    down.push({ at, late: hitch !== undefined, tick, pingSentAt, serverTicks });
  };

  // Server: on `tick` since `tickAt`, and `missed` ticks so far in a stall.
  let tick = 0;
  let tickAt = 0;
  let missed = 0;
  const waiting: number[] = [];
  const pong = (pingSentAt: number, now: number) => {
    if (now <= pongsUntil) sendDown(now, -1, pingSentAt, tick + (now - tickAt) / T);
  };
  const serverStep = (t: number) => {
    if (inside(o.server, t) !== undefined) {
      missed++;
      return;
    }
    // Like the real ticker, it catches up at most four ticks at once and drops the rest.
    for (let k = Math.min(4, missed + 1); k > 0; k--) {
      tick++;
      if (tick % 2 === 0) sendDown(t, tick);
    }
    missed = 0;
    tickAt = t;
    for (const sentAt of waiting.splice(0)) pong(sentAt, t);
  };

  // Client: frames are handled in arrival order (on a tie, a ping reaches the server first).
  let n = 0;
  const deliver = (t: number) => {
    for (;;) {
      const u = up[0];
      const d = down[0];
      if (u !== undefined && u.at <= t && (d === undefined || u.at <= d.at)) {
        up.shift();
        if (missed > 0) waiting.push(u.sentAt);
        else pong(u.sentAt, u.at);
      } else if (d !== undefined && d.at <= t) {
        down.shift();
        n++;
        if (d.tick < 0) {
          sc.onPong(d.pingSentAt, d.serverTicks, d.at, d.late);
          pongs.push({ n, at: d.at, sentAt: d.pingSentAt, rttMs: sc.rttMs, jumps: sc.jumps });
        } else {
          sc.onSnapshot(d.tick, 2, false, d.at, d.late);
          snaps.push({ n, tick: d.tick, at: d.at, held: sc.held, jitterMs: sc.jitterMs });
        }
      } else {
        return;
      }
    }
  };

  sc.start(0, 0);
  // Slot times are exact (i·1000/60), so they meet the ends of the spans.
  for (let i = 0; (i * 1000) / 60 <= ms; i++) {
    const t = (i * 1000) / 60;
    deliver(t);
    if (i > 0) serverStep(t);
    // No ping goes out during a hitch.
    if (inside(o.hitches, t) === undefined && sc.pingDue(t)) {
      pings.push(t);
      upLast = arrival(upLast, t);
      up.push({ at: upLast, sentAt: t });
    }
  }
  return { snaps, pongs, pings };
}

/** The smoothed RTT as of `t`: after the last pong handled by then. */
function rttAt(pongs: readonly PongRecord[], t: number): number {
  return pongs.filter((p) => p.at <= t).at(-1)?.rttMs ?? Number.NaN;
}

/** The smoothed RTT after each of these pongs, fed alone to a fresh clock. */
function rttFrom(pongs: readonly PongRecord[]): number[] {
  const sc = new ServerClock();
  sc.start(0, 0);
  return pongs.map((p) => {
    // A steady server: only the round trip counts.
    sc.onPong(p.sentAt, (p.sentAt + p.at) / 2 / T, p.at);
    return sc.rttMs;
  });
}

/** The sequence numbers of these frames. */
function ns(frames: readonly { n: number }[]): number[] {
  return frames.map((f) => f.n);
}

describe('stalls', () => {
  /** The clock as it was before stalls were singled out. */
  const NO_STALLS = { stallMs: Number.POSITIVE_INFINITY };

  it.each([300, 1500, 3000])(
    'holds the backlog of a %i ms network stall out of the jitter and the RTT',
    (len) => {
      const end = 3000 + len;
      const sc = new ServerClock();
      const r = simulateStalls(sc, 10_000, { network: [[3000, len]] });
      expect(sc.stalls).toBe(1);
      expect(r.pings).toContain(end);
      // All it held up is handled at its end, and held. The last of it can be back on the schedule
      // of the snapshot before the stall (due just before the end, after a late one): that ends it.
      const pre = r.snaps.filter((s) => s.at < 3000).at(-1) as SnapRecord;
      const backlog = r.snaps.filter((s) => s.at === end);
      expect(backlog.length).toBeGreaterThan(len / 40);
      for (const s of backlog.slice(0, -1)) expect(s.held).toBe(true);
      const last = backlog.at(-1) as SnapRecord;
      expect(last.held).toBe(last.at - pre.at - (last.tick - pre.tick) * T > 0);
      // Held from the end for less than a round trip (the pong to the ping sent then ends it).
      const heldFor = r.snaps.filter((s) => s.held).map((s) => s.at - end);
      expect(Math.min(...heldFor)).toBe(0);
      expect(Math.max(...heldFor)).toBeLessThan(100);
      // The jitter is what it was before.
      const after = r.snaps.find((s) => s.at >= end && !s.held) as SnapRecord;
      expect(after.jitterMs).toBe(pre.jitterMs);
      // The pongs it held up count as late: the smoothed RTT is the one the others alone give...
      const kept = r.pongs.filter((p) => !(p.sentAt < end && p.at >= 3000));
      expect(kept.map((p) => p.rttMs)).toEqual(rttFrom(kept));
      // ...which climbs from the seed's lowest round trip toward the mean (up to 20 ms by 10 s).
      const before = rttAt(r.pongs, 3000);
      const later = [rttAt(r.pongs, end + 1000), rttAt(r.pongs, end + 2000), sc.rttMs];
      for (const rtt of later) expect(Math.abs(rtt - before)).toBeLessThan(25);
    },
  );

  it.each([300, 1500, 3000])(
    'with stallMs Infinity, a %i ms network stall swells the jitter, and a long one the RTT',
    (len) => {
      const end = 3000 + len;
      const sc = new ServerClock(NO_STALLS);
      const r = simulateStalls(sc, 10_000, { network: [[3000, len]] });
      expect(sc.stalls).toBe(0);
      const pre = r.snaps.filter((s) => s.at < 3000).at(-1) as SnapRecord;
      const peak = Math.max(...r.snaps.filter((s) => s.at >= end).map((s) => s.jitterMs));
      expect(peak).toBeGreaterThan(pre.jitterMs + 10);
      // The pongs it held up (to one ping a second) still weigh on it two seconds later.
      if (len >= 1500) {
        expect(rttAt(r.pongs, end + 2000)).toBeGreaterThan(rttAt(r.pongs, 3000) + 50);
      }
    },
  );

  it('counts a pong held up with the backlog as late, even ahead of the stall snapshot', () => {
    // The pong to the ping at 3400 ms (past the seed pongs) is due at 3480, inside the stall,
    // ahead of the next snapshot.
    const sc = new ServerClock();
    const r = simulateStalls(sc, 6000, { jitterMs: 0, network: [[3475, 325]] });
    expect(sc.stalls).toBe(1);
    const stall = r.snaps.find((s) => s.held) as SnapRecord;
    const pong = r.pongs.find((p) => p.sentAt === 3400) as PongRecord;
    expect(pong.n).toBe(stall.n - 1);
    expect(pong.at - pong.sentAt).toBe(400);
    // Every other round trip is 80 ms, and so stays the smoothed one.
    expect(pong.rttMs).toBe(80);
    expect(sc.rttMs).toBe(80);
  });

  it.each([
    { oneWayMs: 40, jitterMs: 20, seed: 1 },
    { oneWayMs: 75, jitterMs: 40, seed: 2 },
    { oneWayMs: 100, jitterMs: 60, seed: 3 },
  ])('changes nothing on a link without stalls ($oneWayMs ± $jitterMs ms each way)', (link) => {
    const sc = new ServerClock();
    const r = simulateStalls(sc, 60_000, link);
    const old = new ServerClock(NO_STALLS);
    const o = simulateStalls(old, 60_000, link);
    expect(r.snaps).toEqual(o.snaps);
    expect(r.pongs).toEqual(o.pongs);
    expect(r.pings).toEqual(o.pings);
    expect(ns(r.snaps.filter((s) => s.held))).toEqual([]);
    expect(sc.stalls).toBe(0);
    expect(old.stalls).toBe(0);
  });

  it.each([300, 1500, 3000])(
    'holds what follows a %i ms server stall until a pong shows the dropped ticks',
    (len) => {
      const sc = new ServerClock();
      const r = simulateStalls(sc, 10_000, { server: [[3000, len]] });
      expect(sc.stalls).toBe(1);
      expect(sc.jumps).toBe(1);
      // The stall snapshot, the first the server sent after it, has a ping go out at once.
      const i = r.snaps.findIndex((s) => s.at > 3000 + len);
      const stall = r.snaps[i] as SnapRecord;
      const pre = r.snaps[i - 1] as SnapRecord;
      expect(r.pings.some((p) => p >= stall.at && p - stall.at <= T)).toBe(true);
      // Each snapshot is held until the first pong showing the jump (after a long stall, the one
      // to the ping that waited in it), and the next one re-anchors.
      const jump = r.pongs.find((p) => p.jumps > 0) as PongRecord;
      const held = r.snaps.filter((s) => s.n >= stall.n && s.n < jump.n);
      expect(ns(r.snaps.filter((s) => s.held))).toEqual(ns(held));
      const after = r.snaps.find((s) => s.n > jump.n) as SnapRecord;
      expect(after.jitterMs).toBe(pre.jitterMs);
      // Pongs that waited out the stall count as late (as after a network stall).
      const kept = r.pongs.filter((p) => !(p.sentAt < stall.at && p.at >= stall.at));
      expect(kept.map((p) => p.rttMs)).toEqual(rttFrom(kept));
      const before = rttAt(r.pongs, 3000);
      const later = [rttAt(r.pongs, stall.at + 1000), rttAt(r.pongs, stall.at + 2000), sc.rttMs];
      for (const rtt of later) expect(Math.abs(rtt - before)).toBeLessThan(25);
    },
  );

  it('ends the hold at a quick pong when the dropped ticks hide in its bracket', () => {
    // 400 ms drops 20 ticks; a 300 ms round trip brackets 18, and a jump needs 6 more.
    const sc = new ServerClock();
    const r = simulateStalls(sc, 6000, { oneWayMs: 150, jitterMs: 0, server: [[3000, 400]] });
    expect(sc.stalls).toBe(1);
    expect(sc.jumps).toBe(0);
    const stall = r.snaps.find((s) => s.at > 3400) as SnapRecord;
    const ping = r.pings.find((p) => p >= stall.at) as number;
    expect(ping - stall.at).toBeLessThanOrEqual(T);
    // The pong to the ping sent at the stall ends it; the one before, sent earlier, does not.
    const pong = r.pongs.find((p) => p.sentAt === ping) as PongRecord;
    expect(r.pongs.some((p) => p.n > stall.n && p.n < pong.n)).toBe(true);
    const held = r.snaps.filter((s) => s.n >= stall.n && s.n < pong.n);
    expect(ns(r.snaps.filter((s) => s.held))).toEqual(ns(held));
  });

  it('ends the hold at the latest the stall, 200 ms and a round trip after it', () => {
    // No pongs come after 2500 ms, to end it sooner.
    const sc = new ServerClock();
    const r = simulateStalls(sc, 8000, { pongsUntil: 2500, server: [[3000, 1500]] });
    expect(sc.stalls).toBe(1);
    expect(sc.jumps).toBe(0);
    const rtt = (r.pongs.at(-1) as PongRecord).rttMs;
    expect((r.pongs.at(-1) as PongRecord).at).toBeLessThan(3000);
    const i = r.snaps.findIndex((s) => s.at > 4500);
    const stall = r.snaps[i] as SnapRecord;
    const from = (r.snaps[i - 1] as SnapRecord).at;
    const cap = stall.at + (stall.at - from) + 200 + rtt;
    const held = r.snaps.filter((s) => s.n >= stall.n && s.at <= cap);
    expect(ns(r.snaps.filter((s) => s.held))).toEqual(ns(held));
    expect(r.snaps.some((s) => s.at > cap)).toBe(true);
  });

  it('keeps the hold past a pong to a ping since the stall that waited behind another', () => {
    // As at the quick pong above, but a network stall holds up the ping sent at the stall.
    const sc = new ServerClock();
    const r = simulateStalls(sc, 6000, {
      oneWayMs: 150,
      jitterMs: 0,
      server: [[3000, 400]],
      network: [[3600, 400]],
    });
    expect(sc.stalls).toBe(1);
    expect(sc.jumps).toBe(0);
    const i = r.snaps.findIndex((s) => s.at > 3400);
    const stall = r.snaps[i] as SnapRecord;
    const from = (r.snaps[i - 1] as SnapRecord).at;
    // Its round trip, over the smoothed one (300 ms) by more than 200, neither counts nor ends the
    // hold, which lasts until the cap.
    const pong = r.pongs.find((p) => p.sentAt === stall.at) as PongRecord;
    expect(pong.at - pong.sentAt).toBe(600);
    expect(pong.rttMs).toBe(300);
    const cap = stall.at + (stall.at - from) + 200 + 300;
    expect(cap).toBeGreaterThan(pong.at);
    const held = r.snaps.filter((s) => s.n >= stall.n && s.at <= cap);
    expect(ns(r.snaps.filter((s) => s.held))).toEqual(ns(held));
  });

  it('counts one stall in a run under a second apart, whose gaps the jitter then follows', () => {
    const spans: Span[] = [];
    for (let s = 3000; s < 10_000; s += 800) spans.push([s, 300]);
    const sc = new ServerClock();
    simulateStalls(sc, 10_000, { network: spans });
    expect(sc.stalls).toBe(1);
    expect(sc.jitterMs).toBeGreaterThan(10);
  });

  it('counts no stall within a second of a 150 ms gap: that is a bad link', () => {
    const sc = new ServerClock();
    simulateStalls(sc, 6000, {
      network: [
        [3000, 150],
        [3750, 300],
      ],
    });
    expect(sc.stalls).toBe(0);
  });

  it('holds nothing after a hitch: late snapshots are no stall', () => {
    const sc = new ServerClock();
    const r = simulateStalls(sc, 6000, { hitches: [[3000, 500]] });
    expect(r.snaps.filter((s) => s.at === 3500).length).toBeGreaterThan(10);
    expect(sc.stalls).toBe(0);
    expect(ns(r.snaps.filter((s) => s.held))).toEqual([]);
  });

  it('forgets a hold at a restart, and the stall count at a reset', () => {
    const run = (restart: boolean) => {
      const sc = new ServerClock();
      sc.start(0, 0);
      for (let tick = 2; tick <= 80; tick += 2) sc.onSnapshot(tick, 2, false, tick * T + 40);
      // A 300 ms stall ends.
      sc.onSnapshot(82, 2, false, 82 * T + 340);
      expect(sc.held).toBe(true);
      if (restart) sc.start(82 * T + 350, 82);
      const held: boolean[] = [];
      for (let tick = 84; tick <= 90; tick += 2) {
        sc.onSnapshot(tick, 2, false, tick * T + 340);
        held.push(sc.held);
      }
      return { sc, held };
    };
    // Still behind the schedule from before the stall, so held, unless a restart came between.
    expect(run(false).held).toEqual([true, true, true, true]);
    const { sc, held } = run(true);
    expect(held).toEqual([false, false, false, false]);
    expect(sc.stalls).toBe(1);
    sc.reset();
    expect(sc.stalls).toBe(0);
  });
});
