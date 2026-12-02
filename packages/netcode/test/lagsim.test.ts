/**
 * The lag simulator: delay accuracy, TCP ordering under jitter, seeded repeatability, bandwidth,
 * stalls, close ordering and pass-through.
 */
import { describe, expect, it } from 'vitest';
import {
  createTransportPair,
  type LagOptions,
  lagsim,
  ManualClock,
  rttLag,
  type Transport,
} from '../src/index.ts';

interface Arrival {
  id: string;
  at: number;
}

function setup(options: LagOptions) {
  const clock = new ManualClock(1000);
  const [near, far] = createTransportPair(clock);
  const lag = lagsim(near, options, clock);
  const atFar: Arrival[] = [];
  const atLag: Arrival[] = [];
  const record = (t: Transport, out: Arrival[]) =>
    t.onMessage((d) =>
      out.push({ id: typeof d === 'string' ? d : `bin${d.byteLength}`, at: clock.now() }),
    );
  record(far, atFar);
  record(lag, atLag);
  return { clock, lag, far, atFar, atLag };
}

/** Sends `n` frames `every` ms apart through `send`; returns their send times by id. */
function sendSeries(
  clock: ManualClock,
  n: number,
  every: number,
  send: (id: string) => void,
): Map<string, number> {
  const sentAt = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const id = `f${i}`;
    sentAt.set(id, clock.now());
    send(id);
    clock.advance(every);
  }
  clock.advance(1000);
  return sentAt;
}

describe('lagsim', () => {
  it('delays frames by delay ± jitter on average, in both directions', () => {
    for (const dir of ['up', 'down'] as const) {
      const { clock, lag, far, atFar, atLag } = setup({ delayMs: 50, jitterMs: 20, seed: 3 });
      const sentAt = sendSeries(clock, 400, 50, (id) =>
        dir === 'up' ? lag.send(id) : far.send(id),
      );
      const got = dir === 'up' ? atFar : atLag;
      expect(got).toHaveLength(400);
      const delays = got.map((a) => a.at - (sentAt.get(a.id) as number));
      const mean = delays.reduce((s, d) => s + d, 0) / delays.length;
      expect(Math.min(...delays)).toBeGreaterThanOrEqual(30);
      expect(Math.max(...delays)).toBeLessThanOrEqual(70);
      expect(Math.abs(mean - 50)).toBeLessThan(3);
      // Spread: uniform ±20 has a standard deviation of 11.5 ms.
      const sd = Math.sqrt(delays.reduce((s, d) => s + (d - mean) ** 2, 0) / delays.length);
      expect(sd).toBeGreaterThan(9);
      expect(sd).toBeLessThan(14);
    }
  });

  it('never reorders: a late frame holds back the ones behind it', () => {
    const { clock, lag, atFar } = setup({ delayMs: 40, jitterMs: 30, seed: 11 });
    const sentAt = sendSeries(clock, 500, 2, (id) => lag.send(id));
    expect(atFar.map((a) => a.id)).toEqual([...sentAt.keys()]);
    for (let i = 1; i < atFar.length; i++) {
      expect((atFar[i] as Arrival).at).toBeGreaterThanOrEqual((atFar[i - 1] as Arrival).at);
    }
    for (const a of atFar) {
      const d = a.at - (sentAt.get(a.id) as number);
      expect(d).toBeGreaterThanOrEqual(10);
      expect(d).toBeLessThanOrEqual(70); // held back only behind frames due by then
    }
  });

  it('repeats exactly for a seed', () => {
    const run = (seed: number) => {
      const { clock, lag, atFar } = setup({ delayMs: 30, jitterMs: 15, seed });
      sendSeries(clock, 50, 7, (id) => lag.send(id));
      return atFar.map((a) => a.at);
    };
    expect(run(5)).toEqual(run(5));
    expect(run(5)).not.toEqual(run(6));
  });

  it('serializes frames on a capped link', () => {
    const { clock, lag, atFar } = setup({ bytesPerSecond: 10_000 });
    for (let i = 0; i < 5; i++) lag.send(new Uint8Array(1000));
    expect(lag.bufferedAmount).toBe(5000);
    clock.advance(1000);
    expect(atFar.map((a) => a.at - 1000)).toEqual([100, 200, 300, 400, 500]);
    expect(lag.bufferedAmount).toBe(0);
  });

  it('holds both directions through a stall, then delivers in order', () => {
    const { clock, lag, far, atFar, atLag } = setup({ delayMs: 20 });
    lag.send('a'); // due at 1020
    clock.advance(10);
    lag.stall(100); // 1010..1110
    far.send('b');
    clock.advance(40);
    lag.send('c'); // due 1070, inside the stall
    clock.advance(70); // 1120
    lag.send('d'); // due 1140
    clock.advance(100);
    expect(atFar).toEqual([
      { id: 'a', at: 1110 },
      { id: 'c', at: 1110 },
      { id: 'd', at: 1140 },
    ]);
    expect(atLag).toEqual([{ id: 'b', at: 1110 }]);
  });

  it('stalls periodically when asked', () => {
    const { clock, lag, atFar } = setup({ stallEveryMs: 1000, stallMs: 200 });
    clock.advance(500);
    lag.send('open'); // phase 500: passes at once
    clock.advance(350);
    lag.send('stalled'); // phase 850: waits for 2000
    clock.advance(1000);
    expect(atFar).toEqual([
      { id: 'open', at: 1500 },
      { id: 'stalled', at: 2000 },
    ]);
  });

  it('keeps order when the delay drops mid-stream', () => {
    const { clock, lag, atFar } = setup({ delayMs: 100 });
    lag.send('slow');
    clock.advance(1);
    lag.configure({ delayMs: 10 });
    lag.send('fast');
    clock.advance(200);
    expect(atFar).toEqual([
      { id: 'slow', at: 1100 },
      { id: 'fast', at: 1100 },
    ]);
    expect(lag.options.delayMs).toBe(10);
  });

  it('closes after the frames sent before it, and delivers a remote close after earlier frames', () => {
    const local = setup({ delayMs: 30, jitterMs: 10, seed: 2 });
    const farCloses: [number, string][] = [];
    const lagCloses: [number, string][] = [];
    local.far.onClose((c, r) => farCloses.push([c, r]));
    local.lag.onClose((c, r) => lagCloses.push([c, r]));
    local.lag.send('x');
    local.lag.send('y');
    local.lag.close(4005, 'bye');
    local.lag.send('dropped');
    expect(farCloses).toEqual([]);
    local.clock.advance(100);
    expect(local.atFar.map((a) => a.id)).toEqual(['x', 'y']);
    expect(farCloses).toEqual([[4005, 'bye']]);
    expect(lagCloses).toEqual([]);

    const remote = setup({ delayMs: 30 });
    const closes: [number, string, number][] = [];
    remote.lag.onClose((c, r) => closes.push([c, r, remote.clock.now()]));
    remote.far.send('z');
    remote.far.close(1006, 'drop');
    remote.clock.advance(10);
    expect(closes).toEqual([]);
    remote.clock.advance(100);
    expect(remote.atLag).toEqual([{ id: 'z', at: 1030 }]);
    expect(closes).toEqual([[1006, 'drop', 1030]]);
  });

  it('passes frames straight through with no options', () => {
    const { clock, lag, far, atFar, atLag } = setup({});
    lag.send('up');
    far.send('down');
    clock.flush();
    expect(atFar).toEqual([{ id: 'up', at: 1000 }]);
    expect(atLag).toEqual([{ id: 'down', at: 1000 }]);
    expect(clock.pending).toBe(0);
  });

  it('maps a round trip to one-way options', () => {
    expect(rttLag(150, 40)).toEqual({ delayMs: 75, jitterMs: 20, seed: 1 });
    expect(rttLag(-5)).toEqual({ delayMs: 0, jitterMs: 0, seed: 1 });
  });
});
