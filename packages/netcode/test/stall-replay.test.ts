/**
 * Stall replay (gaps 105/106): a network or a server stall, before and after the clock's stall
 * handling.
 *
 * One player walks the harbour golden trace (not campus, which most re-bakes re-record). The
 * server sends a snapshot of it every second tick through lagsim (rttLag 80±20 or 150±40) to an
 * observer whose ServerClock and Interpolator are wired as NetClient wires them. 5 s in comes one
 * of:
 * - a network stall: the downlink holds its frames for S ms, then lets them go all at once, or
 *   (drain) through lagsim's bandwidth limit, as a stalled TCP stream does;
 * - a server stall: the server's thread blocks for S ms, then runs up to 4 overdue ticks back to
 *   back and drops the rest, so its tick stays S/T − 4 behind for good (ticker.ts, FakeServer).
 * Before: `stallMs: Infinity`, the clock without stall handling. The bunched snapshots count as on
 * time and drag the render time back, and the stall's gap goes into the jitter, so the
 * interpolation delay sits at its 200 ms cap. After: the default clock, which holds them out of the
 * jitter and the interpolation offset.
 */
import { Rng } from '@folktown/sim/saltline';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  createTransportPair,
  Interpolator,
  lagsim,
  ManualClock,
  type RemoteSample,
  type RemoteView,
  rttLag,
  ServerClock,
  type ServerClockOptions,
} from '../src/index.ts';

const T = 1000 / 60;
/** The join, ms (ManualClock time). */
const START = 1000;
/** The stall starts this long after the join, ms (server tick 300). */
const STALL_AT = 5000;
/** The walker's slot. */
const SLOT = 3;
/** A snapshot's size on the wire: a full 16-player room, as stall-sim costs it, bytes. */
const SNAP_BYTES = 420;
/** The snapshots' bandwidth, 30 a second, and the downlink's in the drain cases, bytes/s. */
const SNAP_BPS = SNAP_BYTES * 30;
const DRAIN_BPS = 50_000;
/**
 * First trace tick of every run, in harbour's "fill" episode: no respawn or teleport through the
 * 30 s runs, and a steady walk and sprint (3.8 m or more every second) through every stall window.
 */
const WALK = 5630;
/** The runs without a stall, ms. */
const QUIET_MS = 30_000;
/** Before: the clock without stall handling. After: the default clock. */
const BEFORE: ServerClockOptions = { stallMs: Number.POSITIVE_INFINITY };
const AFTER: ServerClockOptions = {};

/**
 * How long a drain takes to deliver an S ms backlog while new snapshots keep coming, ms: about
 * 0.5 s after a 1.5 s stall, 1 s after a 3 s one.
 */
const drainMs = (ms: number) => (ms * SNAP_BPS) / (DRAIN_BPS - SNAP_BPS);

// --- the harbour trace --------------------------------------------------------------------------

/** Node's globals and built-ins used here, typed by hand: this package has no Node types. */
const node = globalThis as unknown as {
  URL: new (url: string, base: string) => object;
  Buffer: { from(text: string, encoding: 'base64'): Uint8Array };
  process: { getBuiltinModule(id: string): unknown };
};
const { readFileSync } = node.process.getBuiltinModule('node:fs') as {
  readFileSync(file: object): Uint8Array;
};
const { gunzipSync } = node.process.getBuiltinModule('node:zlib') as {
  gunzipSync(data: Uint8Array): { toString(encoding: 'utf8'): string };
};
const GOLDEN = new node.URL(
  '../../sim/test/saltline/fixtures/golden/harbour.json.gz',
  (import.meta as ImportMeta & { url: string }).url,
);

/** f64 column: little-endian bytes XORed with the previous value's, in 8 byte planes. */
function decodeF64(b64: string, n: number): Float64Array {
  const src = node.Buffer.from(b64, 'base64');
  const out = new Float64Array(n);
  const dv = new DataView(new ArrayBuffer(8));
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < n; i++) {
    let xl = 0;
    let xh = 0;
    for (let b = 0; b < 4; b++) {
      xl |= (src[b * n + i] as number) << (8 * b);
      xh |= (src[(b + 4) * n + i] as number) << (8 * b);
    }
    lo = (lo ^ xl) >>> 0;
    hi = (hi ^ xh) >>> 0;
    dv.setUint32(0, lo, true);
    dv.setUint32(4, hi, true);
    out[i] = dv.getFloat64(0, true);
  }
  return out;
}

const doc = JSON.parse(gunzipSync(readFileSync(GOLDEN)).toString('utf8')) as {
  ticks: number;
  columns: Record<'posX' | 'posY' | 'posZ', string>;
};
/** The walker's position after each trace tick. */
const PATH = (['posX', 'posY', 'posZ'] as const).map((c) => decodeF64(doc.columns[c], doc.ticks));

/** The golden position at (fractional) server tick `r` of the walk. */
function golden(r: number): [number, number, number] {
  const i = WALK + Math.floor(r);
  const f = r - Math.floor(r);
  const [x, y, z] = PATH.map((c) => {
    const a = c[i] as number;
    return a + ((c[i + 1] as number) - a) * f;
  }) as [number, number, number];
  return [x, y, z];
}

const dist = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(...a.map((x, i) => (b[i] as number) - x));

/** Ticks `from` to `to`, not including `to`. */
const ticks = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

// --- the replay ---------------------------------------------------------------------------------

interface Link {
  name: string;
  rtt: number;
  jitter: number;
}

const LINKS: Link[] = [
  { name: '80±20', rtt: 80, jitter: 20 },
  { name: '150±40', rtt: 150, jitter: 40 },
];

interface Stall {
  kind: 'network' | 'drain' | 'server';
  ms: number;
}

/** One observer frame. */
interface Row {
  t: number;
  /** Render tick, interpolation delay (ms), snapshot jitter (ms) and underruns so far. */
  r: number;
  d: number;
  j: number;
  underruns: number;
  /** Server time now (its own tick and phase) minus the render time, ms. */
  lag: number;
  /** The drawn position, and its distance from the golden one at the render tick, m. */
  x: number;
  y: number;
  z: number;
  err: number;
  /** The newest snapshot's tick, and the drawn position's distance from its position, m. */
  newest: number;
  fromNewest: number;
}

interface Run {
  rows: Row[];
  /** The stall's start at its source, and the arrival of the first snapshot after it, ms. */
  from: number;
  end: number;
  /** Stalls the clock saw. */
  stalls: number;
}

function player(slot: number): RemoteSample {
  return {
    slot,
    x: 0,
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
  };
}

/** Replays `ms` of the walk, with `stall` (or none) STALL_AT in. */
function replay(link: Link, stall: Stall | null, options: ServerClockOptions, ms: number): Run {
  const clock = new ManualClock(START);
  const lag = {
    ...rttLag(link.rtt, link.jitter, 7),
    bytesPerSecond: stall?.kind === 'drain' ? DRAIN_BPS : 0,
  };
  // Downlink: server, a stage that holds the frames in a network stall, the lagged link, client.
  // The uplink is the other direction of the same lagsim settings, on its own transport.
  const [serverOut, clientIn] = createTransportPair(clock);
  const hold = lagsim(clientIn, {}, clock);
  const down = lagsim(hold, lag, clock);
  const [clientOut, serverIn] = createTransportPair(clock);
  const up = lagsim(clientOut, lag, clock);

  // The server, as FakeServer runs ticker.ts: tick k is due at START + k·T, a snapshot goes out
  // on even ticks, and a pong carries the tick and its phase. While stalled, nothing runs and the
  // pings wait.
  let tick = 0;
  let due = 1;
  let lastDueAt = START;
  let timer: unknown = null;
  let stalled = false;
  const waiting: string[] = [];
  const phase = () => {
    const p = (clock.now() - lastDueAt) / T;
    return p > 0 ? Math.min(p, 1 - 1e-9) : 0;
  };
  const step = () => {
    tick++;
    if (tick % 2 === 0) serverOut.send(`s,${tick},${golden(tick)}`.padEnd(SNAP_BYTES));
  };
  const schedule = () => {
    timer = clock.setTimeout(wake, START + due * T - clock.now());
  };
  const wake = () => {
    lastDueAt = START + due * T;
    due++;
    step();
    schedule();
  };
  const pong = (ping: string) => serverOut.send(`p,${ping.slice(2)},${tick + phase()}`);
  const unstall = () => {
    stalled = false;
    const now = clock.now();
    for (let ran = 0; ran < 4 && now + 1 >= START + due * T; ran++) {
      lastDueAt = START + due * T;
      due++;
      step();
    }
    if (now + 1 >= START + due * T) {
      // Still behind after the catch-up: the rest is dropped, and the tick stays behind.
      due += Math.floor((now - START - due * T) / T) + 1;
      lastDueAt = START + (due - 1) * T;
    }
    schedule();
    for (const ping of waiting.splice(0)) pong(ping);
  };
  serverIn.onMessage((data) => {
    if (stalled) waiting.push(String(data));
    else pong(String(data));
  });

  // The observer: NetClient's wiring of its ServerClock and Interpolator.
  const sc = new ServerClock(options);
  const ip = new Interpolator();
  const players = [player(SLOT)];
  const p = players[0] as RemoteSample;
  const late = false; // no main-thread hitches here
  const from = START + STALL_AT;
  const to = from + (stall?.ms ?? 0);
  let end = Number.NaN;
  down.onMessage((data) => {
    const now = clock.now();
    const [type, a, b, c, d] = String(data).split(',');
    if (type === 'w') {
      sc.start(now, Number(a));
    } else if (type === 'p') {
      const jumps = sc.jumps;
      sc.onPong(Number(a), Number(b), now, late);
      if (sc.jumps !== jumps) ip.reanchor();
    } else if (type === 's' && sc.running) {
      const snapTick = Number(a);
      if (now >= to && Number.isNaN(end)) end = now;
      sc.onSnapshot(snapTick, 2, false, now, late);
      p.x = Number(b);
      p.y = Number(c);
      p.z = Number(d);
      // Snapshots the clock holds after a stall stay out of the offset, as late ones do.
      ip.push(snapTick, players, 1, 0, now, late || sc.held);
    }
  });

  if (stall !== null) {
    clock.setTimeout(() => {
      if (stall.kind !== 'server') {
        hold.stall(stall.ms);
        return;
      }
      clock.clearTimeout(timer);
      stalled = true;
      clock.setTimeout(unstall, stall.ms);
    }, STALL_AT);
  }
  serverOut.send(`w,${tick}`);
  schedule();

  // 60 Hz frames (±2 ms), each sampling the interpolation and sending a ping when one is due.
  const frames = new Rng(11);
  const v = ip.views[SLOT] as RemoteView;
  const rows: Row[] = [];
  for (let t = START; t < START + ms; ) {
    t += T + frames.range(-2, 2);
    clock.advanceTo(t);
    ip.sample(t, sc.jitterMs);
    if (sc.pingDue(t)) up.send(`i,${t}`);
    const r = ip.renderTick;
    const newest = ip.newestTick;
    const drawn = [v.x, v.y, v.z];
    rows.push({
      t,
      r,
      d: ip.delayMs,
      j: sc.jitterMs,
      underruns: ip.underruns,
      lag: (tick + phase() - r) * T,
      x: v.x,
      y: v.y,
      z: v.z,
      err: dist(drawn, golden(r)),
      newest,
      fromNewest: dist(drawn, golden(newest)),
    });
  }
  return { rows, from, end, stalls: sc.stalls };
}

// --- measures -----------------------------------------------------------------------------------

/** The frames of `run` from `a` to `b`, ms. */
const rowsIn = (run: Run, a: number, b: number) => run.rows.filter((w) => w.t >= a && w.t < b);

/** The first frame of `run` at or after `t`, ms. */
const frameAt = (run: Run, t: number) => run.rows.find((w) => w.t >= t) as Row;

/** "After the stall" counts from its end at the client: when the first snapshot after it came. */
interface Measures {
  /** Pose error over the 3 s after the stall, m. */
  errP99: number;
  errMax: number;
  /**
   * Render lag before the stall; then its largest rise above that (the render time dragged back),
   * its mean departure from it 1 s after the stall, and when it is back within 10 ms for good, ms.
   */
  lag0: number;
  lagPeak: number;
  lag1: number;
  lagBack: number;
  /** Interpolation delay before the stall, its peak, the time at its cap, and 1 s after, ms. */
  d0: number;
  dPeak: number;
  capMs: number;
  d1: number;
  /** Snapshot jitter before and 1 s after the stall, ms. */
  j0: number;
  j1: number;
  underruns: number;
  /** Render-time jumps: frames where the render tick moved over 15 ticks off the frame time. */
  jumps: number[];
}

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

function quantile(xs: number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))] as number;
}

function measure(run: Run): Measures {
  const { rows, from, end } = run;
  const pre = rowsIn(run, from - 1000, from);
  const span = rowsIn(run, from, end + 3000);
  const post = rowsIn(run, end, end + 3000);
  const lag0 = mean(pre.map((w) => w.lag));
  let back = end;
  for (const w of rows) if (w.t >= end && Math.abs(w.lag - lag0) > 10) back = w.t;
  const jumps: number[] = [];
  let capMs = 0;
  for (let i = 1; i < span.length; i++) {
    const w = span[i] as Row;
    const prev = span[i - 1] as Row;
    const off = w.r - prev.r - (w.t - prev.t) / T;
    if (Math.abs(off) > 15) jumps.push(off);
    if (w.d >= 200) capMs += w.t - prev.t;
  }
  return {
    errP99: quantile(
      post.map((w) => w.err),
      0.99,
    ),
    errMax: Math.max(...post.map((w) => w.err)),
    lag0,
    lagPeak: Math.max(...post.map((w) => w.lag - lag0)),
    lag1: mean(rowsIn(run, end + 1000, end + 1500).map((w) => w.lag)) - lag0,
    lagBack: back - end,
    d0: mean(pre.map((w) => w.d)),
    dPeak: Math.max(...span.map((w) => w.d)),
    capMs,
    d1: frameAt(run, end + 1000).d,
    j0: mean(pre.map((w) => w.j)),
    j1: frameAt(run, end + 1000).j,
    underruns: (span[span.length - 1] as Row).underruns - (span[0] as Row).underruns,
    jumps,
  };
}

interface Case extends Stall {
  name: string;
}

const cases = (kind: Stall['kind'], lengths: number[]): Case[] =>
  lengths.map((ms) => ({ name: `${kind} ${ms / 1000} s`, kind, ms }));

const CASES = [
  ...cases('network', [500, 1500, 3000]),
  ...cases('drain', [1500, 3000]),
  ...cases('server', [500, 1500, 3000]),
];

/** A stall run: the 3 s after the stall's end, and more for the lag to settle. */
const runMs = (c: Case) => STALL_AT + c.ms + 4500;

/** What before and after must draw alike: delay, render tick and position. */
const frame = (w: Row) => [w.d, w.r, w.x, w.y, w.z];

describe('stall replay', () => {
  it('the walk is steady through every stall window, with no teleport', () => {
    // Over 2 m every second from the stall's start (server tick 300) to the end of the longest
    // stall run (tick 750), or the pose errors below would say nothing.
    const second = (k: number) => dist(golden(k), golden(k + 60));
    expect(Math.min(...ticks(300, 691).map(second))).toBeGreaterThan(2);
    // Under 40 m/s, the interpolator's teleport speed, on every tick of the 30 s runs: no respawn
    // or teleport (the fastest is a 35 cm step up).
    const speed = (k: number) => (dist(golden(k), golden(k + 1)) * 1000) / T;
    expect(Math.max(...ticks(0, 1801).map(speed))).toBeLessThan(40);
  });

  describe.each(LINKS)('$name ms link', (link) => {
    let quiet: Run;
    beforeAll(() => {
      quiet = replay(link, null, AFTER, QUIET_MS);
    });

    it('ordinary jitter, no stall: before and after draw the same frames', () => {
      const b = replay(link, null, BEFORE, QUIET_MS);
      expect(quiet.stalls).toBe(0);
      expect(quiet.rows.map(frame)).toEqual(b.rows.map(frame));
      // The harness draws the walk to about a centimetre; a tick off would be 7 cm at a walk.
      const errs = rowsIn(quiet, START + 2000, START + QUIET_MS).map((w) => w.err);
      expect(quantile(errs, 0.99)).toBeLessThan(0.03);
    });

    describe.each(CASES)('$name', (c) => {
      let rb: Run;
      let ra: Run;
      let b: Measures;
      let a: Measures;
      beforeAll(() => {
        rb = replay(link, c, BEFORE, runMs(c));
        ra = replay(link, c, AFTER, runMs(c));
        b = measure(rb);
        a = measure(ra);
      });

      it('before: the stall drags the render time back and raises the delay', () => {
        // The bunched snapshots count as on time, and the stall's gap goes into the jitter.
        expect(b.lagPeak).toBeGreaterThan(40);
        expect(b.dPeak).toBeGreaterThan(b.d0 + 40);
        if (c.kind === 'network' && c.ms >= 1500) {
          // The render time jumps back.
          expect(Math.min(...b.jumps)).toBeLessThan(-15);
        } else if (c.kind === 'drain') {
          // The delay reaches its cap, and the render time jumps back and forth.
          expect(b.capMs).toBeGreaterThan(50);
          expect(b.jumps.length).toBeGreaterThanOrEqual(2);
        } else if (c.kind === 'server' && c.ms >= 1500) {
          // The delay sits at its cap.
          expect(b.capMs).toBeGreaterThan(100);
        }
      });

      it('after: back on schedule within about 1 s of the stall', () => {
        // The stall's gap stays out of the jitter: the delay moves no more than ordinary jitter
        // moves it (±10 ms on 150±40), and the delay and jitter are back 1 s after the stall.
        expect(a.capMs).toBe(0);
        expect(a.dPeak).toBeLessThan(a.d0 + 25);
        expect(Math.abs(a.d1 - a.d0)).toBeLessThan(10);
        expect(Math.abs(a.j1 - a.j0)).toBeLessThan(5);
        expect(Math.abs(a.lag1)).toBeLessThan(15);
        if (c.kind === 'server') {
          // One jump: the re-anchor onto the server's tick, now S/T − 4 behind. The snapshot after
          // it sets the offset alone, so the lag can be up by its jitter for a while, but it is
          // back sooner than before.
          expect(a.jumps).toHaveLength(1);
          expect(Math.abs((a.jumps[0] as number) + (c.ms / T - 4))).toBeLessThan(3);
          expect(a.lagPeak).toBeLessThan(30);
          expect(a.lagBack).toBeLessThan(b.lagBack);
        } else {
          // The held snapshots leave the render time alone: no jump, and the lag stays put.
          expect(a.jumps).toEqual([]);
          expect(a.lagPeak).toBeLessThan(15);
          expect(a.lagBack).toBeLessThan(1000);
        }
      });

      if (c.kind === 'drain') {
        // A drain trades completeness for time. After keeps the render time on schedule, ahead of
        // the backlog still coming in, so the view holds the newest snapshot's pose (extrapolated
        // 100 ms at most) until the backlog catches up. Before drags the render time back into the
        // backlog and draws all of it, late. Its error at its own late render tick is smaller,
        // which is why the drains have no "no worse than before" pose check.
        it('after: on time while the backlog drains, then as if there were no stall', () => {
          // The backlog has caught up once the newest snapshot is past the render tick again: when
          // the drain has delivered it.
          const caught = ra.rows.find((w) => w.t >= ra.end && w.newest > w.r) as Row;
          expect(Math.abs(caught.t - ra.end - drainMs(c.ms))).toBeLessThan(100);
          // Until then the render time is on schedule, and the view holds the newest snapshot's
          // pose: it is never further from it than 100 ms of the motion between the last two.
          const draining = rowsIn(ra, ra.end, caught.t);
          const reach = (w: Row) => 3 * dist(golden(w.newest - 2), golden(w.newest));
          expect(Math.max(...draining.map((w) => Math.abs(w.lag - a.lag0)))).toBeLessThan(10);
          expect(Math.max(...draining.map((w) => w.fromNewest - reach(w)))).toBeLessThan(1e-9);
          // Then it is still on schedule, with the pose error of the same walk with no stall...
          const settled = rowsIn(ra, caught.t, ra.end + 3000);
          expect(Math.max(...settled.map((w) => Math.abs(w.lag - a.lag0)))).toBeLessThan(10);
          const errs = (run: Run) => rowsIn(run, caught.t, ra.end + 3000).map((w) => w.err);
          expect(quantile(errs(ra), 0.99)).toBeLessThan(quantile(errs(quiet), 0.99) + 0.05);
          // ...while before still draws over 200 ms late.
          expect(frameAt(rb, caught.t).lag - b.lag0).toBeGreaterThan(200);
        });
      } else {
        it('after: pose error no worse than before', () => {
          // 5 cm: a few times the p99 of ordinary interpolation on this walk (1 cm); a pose held
          // 100 ms too long is off by 19 cm or more.
          expect(a.errP99).toBeLessThan(b.errP99 + 0.05);
        });
      }
    });
  });
});
