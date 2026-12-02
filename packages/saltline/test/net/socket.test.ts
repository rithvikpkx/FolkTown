import { describe, expect, it } from 'vitest';
import {
  closePolicy,
  createLink,
  openSocket,
  reconnectDelay,
  SILENCE_MS,
  // @ts-expect-error: plain JS module without types.
} from '../../src/net/socket.js';

/** A fake raw transport: records sends and closes, and lets the test emit frames and closes. */
function fakeRaw() {
  let message = null;
  let close = null;
  const raw = {
    sent: [],
    closedWith: null,
    bufferedAmount: 0,
    send(data) {
      raw.sent.push(data);
    },
    onMessage(fn) {
      message = fn;
    },
    onClose(fn) {
      close = fn;
    },
    close(code) {
      raw.closedWith = code ?? 1000;
    },
    emit(data) {
      message?.(data);
    },
    drop(code) {
      close?.(code, '');
    },
  };
  return raw;
}

/** Manual timers and clock. */
function clock() {
  let t = 0;
  let id = 0;
  const timers = new Map();
  return {
    now: () => t,
    setTimer(fn, ms) {
      id += 1;
      timers.set(id, { at: t + ms, fn });
      return id;
    },
    clearTimer(h) {
      timers.delete(h);
    },
    async advance(ms) {
      const until = t + ms;
      for (;;) {
        let next = null;
        for (const [h, v] of timers)
          if (v.at <= until && (!next || v.at < next[1].at)) next = [h, v];
        if (!next) break;
        timers.delete(next[0]);
        t = next[1].at;
        next[1].fn();
        await flush();
      }
      t = until;
      await flush();
    },
  };
}

async function flush() {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

function fakeUi() {
  const calls = [];
  const ui = {};
  for (const k of [
    'showConnecting',
    'showReconnecting',
    'showUnavailable',
    'showClosed',
    'hideStatus',
  ]) {
    ui[k] = (...args) => calls.push([k, ...args]);
  }
  return { ui, calls };
}

function setup(over = {}) {
  const c = clock();
  const { ui, calls } = fakeUi();
  const raws = [];
  const transports = [];
  const ends = [];
  let reloads = 0;
  let failOpen = 0;
  const store = new Map();
  const link = createLink({
    url: 'ws://test/ws',
    ui,
    onTransport: (t) => transports.push(t),
    onEnd: (e) => ends.push(e),
    open: async () => {
      if (failOpen > 0) {
        failOpen -= 1;
        throw { code: 1006, reason: 'refused' };
      }
      const r = fakeRaw();
      raws.push(r);
      return r;
    },
    now: c.now,
    wallNow: () => 1_000_000 + c.now(),
    random: () => 0.5,
    setTimer: c.setTimer,
    clearTimer: c.clearTimer,
    reload: () => {
      reloads += 1;
    },
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    ...over,
  });
  return {
    c,
    link,
    calls,
    raws,
    transports,
    ends,
    store,
    get reloads() {
      return reloads;
    },
    failNext(n) {
      failOpen = n;
    },
  };
}

describe('reconnect policy', () => {
  it('backs off exponentially with jitter, capped at 5 s', () => {
    expect(reconnectDelay(1, () => 0)).toBe(250);
    expect(reconnectDelay(1, () => 1)).toBe(500);
    expect(reconnectDelay(4, () => 0)).toBe(2000);
    expect(reconnectDelay(4, () => 1)).toBe(4000);
    expect(reconnectDelay(10, () => 1)).toBe(5000);
    expect(reconnectDelay(10, () => 0)).toBe(2500);
  });

  it('follows the close-code table', () => {
    for (const code of [1006, 1012, 1001, 1011]) expect(closePolicy(code)).toBe('reconnect');
    for (const code of [4002, 4003]) expect(closePolicy(code)).toBe('reload');
    for (const code of [1000, 1002, 1009, 4000, 4001, 4004, 4005, 4006, 4007, 4008]) {
      expect(closePolicy(code)).toBe('stop');
    }
  });
});

describe('createLink', () => {
  it('opens, then reconnects after a drop and resets the count on welcome', async () => {
    const s = setup();
    const t = await s.link.connect();
    expect(s.calls[0]).toEqual(['showConnecting']);
    s.link.welcomed();
    expect(s.link.closed(1006)).toBe('reconnect');
    expect(s.calls.at(-1)).toEqual(['showReconnecting', 1, 10]);
    expect(s.transports).toHaveLength(0);
    await s.c.advance(375); // attempt 1: 250..500 ms, 375 at random 0.5
    expect(s.transports).toHaveLength(1);
    expect(s.transports[0]).not.toBe(t);
    s.link.welcomed();
    expect(s.link.attempt).toBe(0);
    expect(s.calls.at(-1)).toEqual(['hideStatus']);
  });

  it('gives up after ten failed tries with "Server unavailable"', async () => {
    const s = setup();
    await s.link.connect();
    s.link.welcomed();
    s.failNext(100);
    s.link.closed(1012);
    await s.c.advance(120_000);
    const tries = s.calls.filter((c) => c[0] === 'showReconnecting');
    expect(tries.map((c) => c[1])).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(s.calls.at(-1)).toEqual(['showUnavailable']);
    expect(s.ends).toEqual([{ code: 1006, message: 'Connection lost', unavailable: true }]);
  });

  it('stops on takeover, away, rate and server-full closes', async () => {
    for (const code of [4001, 4006, 4007, 4008]) {
      const s = setup();
      await s.link.connect();
      s.link.welcomed();
      expect(s.link.closed(code)).toBe('stop');
      expect(s.calls.at(-1)).toEqual(['showClosed', code]);
      await s.c.advance(60_000);
      expect(s.transports).toHaveLength(0);
      expect(s.ends).toHaveLength(1);
    }
  });

  it('reloads on a version or world mismatch, once per guard window', async () => {
    const s = setup();
    await s.link.connect();
    s.link.welcomed();
    expect(s.link.closed(4003)).toBe('reload');
    expect(s.reloads).toBe(1);
    // The reloaded page meets the same mismatch: no second reload, show the message instead.
    const again = setup({ storage: { getItem: () => String(1_000_000), setItem() {} } });
    await again.link.connect();
    again.link.welcomed();
    expect(again.link.closed(4002)).toBe('stop');
    expect(again.reloads).toBe(0);
    expect(again.calls.at(-1)).toEqual(['showClosed', 4002]);
  });

  it('a close before the first welcome ends the link without reconnecting', async () => {
    const s = setup();
    await s.link.connect();
    expect(s.link.closed(1006)).toBe('stop');
    expect(s.calls.at(-1)).toEqual(['hideStatus']);
    await s.c.advance(60_000);
    expect(s.transports).toHaveLength(0);
  });

  it('rejects connect() when the socket cannot open', async () => {
    const s = setup();
    s.failNext(1);
    await expect(s.link.connect()).rejects.toEqual({ code: 1006, message: 'Connection lost' });
  });

  it('drops a silent socket as 1006, but not while paused', async () => {
    const s = setup();
    const t = await s.link.connect();
    const closes = [];
    t.onClose((code) => closes.push(code));
    let got = 0;
    t.onMessage(() => {
      got += 1;
    });
    s.link.welcomed();
    s.link.pause(true);
    await s.c.advance(SILENCE_MS * 3);
    expect(closes).toEqual([]);
    s.link.pause(false);
    await s.c.advance(SILENCE_MS - 1000);
    s.raws[0].emit('x');
    expect(got).toBe(1);
    await s.c.advance(SILENCE_MS - 1000);
    expect(closes).toEqual([]);
    await s.c.advance(2000);
    expect(closes).toEqual([1006]);
    expect(s.raws[0].closedWith).toBe(1000);
  });

  it('stop() closes the socket quietly and cancels a pending reconnect', async () => {
    const s = setup();
    await s.link.connect();
    s.link.welcomed();
    s.link.closed(1006);
    s.link.stop();
    await s.c.advance(60_000);
    expect(s.transports).toHaveLength(0);
    expect(s.ends).toHaveLength(0);
  });
});

/** A fake browser WebSocket the test opens, feeds and closes by hand. */
class FakeSocket {
  static last: FakeSocket | null = null;
  url: string;
  binaryType = 'blob';
  readyState = 0;
  bufferedAmount = 0;
  sent: unknown[] = [];
  closedWith: [number, string] | null = null;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code: number; reason: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(url: string) {
    this.url = url;
    FakeSocket.last = this;
  }
  send(data: unknown) {
    this.sent.push(data);
  }
  close(code = 1000, reason = '') {
    this.closedWith = [code, reason];
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  frame(data: unknown) {
    this.onmessage?.({ data });
  }
  drop(code: number) {
    this.readyState = 3;
    this.onclose?.({ code, reason: '' });
  }
}

describe('openSocket', () => {
  async function opened() {
    const p = openSocket('ws://x', { WebSocket: FakeSocket, timeoutMs: 50 });
    const ws = FakeSocket.last as FakeSocket;
    expect(ws.binaryType).toBe('arraybuffer');
    ws.open();
    return { t: await p, ws };
  }

  it('holds frames that arrive before a handler, then the close after them', async () => {
    const { t, ws } = await opened();
    ws.frame('a');
    ws.frame('b');
    ws.drop(1006);
    const got: unknown[] = [];
    t.onClose((code: number) => got.push(`close ${code}`));
    await flush();
    expect(got).toEqual([]);
    t.onMessage((d: unknown) => got.push(d));
    await flush();
    expect(got).toEqual(['a', 'b', 'close 1006']);
    t.onMessage((d: unknown) => got.push(d));
    ws.frame('late');
    await flush();
    expect(got).toEqual(['a', 'b', 'close 1006']);
  });

  it('a local close is silent, and maps codes a page may not send to 1000', async () => {
    const { t, ws } = await opened();
    const got: unknown[] = [];
    t.onMessage((d: unknown) => got.push(d));
    t.onClose((code: number) => got.push(code));
    ws.frame('a');
    t.close(1006, 'bye');
    ws.frame('b');
    ws.drop(1006);
    await flush();
    expect(got).toEqual(['a']);
    expect(ws.closedWith).toEqual([1000, 'bye']);
    t.send('x');
    expect(ws.sent).toEqual([]);
  });

  it('rejects when the socket closes before it opens', async () => {
    const p = openSocket('ws://x', { WebSocket: FakeSocket, timeoutMs: 50 });
    (FakeSocket.last as FakeSocket).drop(1006);
    await expect(p).rejects.toEqual({ code: 1006, reason: '' });
  });
});
