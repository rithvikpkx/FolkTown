import { describe, expect, it } from 'vitest';
import {
  afterClose,
  attemptsFor,
  closePolicy,
  createLink,
  openSocket,
  RECONNECT_ATTEMPTS,
  RESTART_ATTEMPTS,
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
    'showRequeue',
    'showUnavailable',
    'showClosed',
    'showReloadNeeded',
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

describe('afterClose', () => {
  const seated = {
    welcomed: true,
    reconnecting: true,
    quick: true,
    requeued: false,
    canReload: true,
  };

  it('reloads on a version or world mismatch while the guard allows one', () => {
    expect(afterClose({ ...seated, code: 4002 })).toBe('reload');
    expect(afterClose({ ...seated, code: 4003, welcomed: false })).toBe('reload');
    expect(afterClose({ ...seated, code: 4003, canReload: false })).toBe('end');
    expect(afterClose({ ...seated, code: 4003, canReload: false, welcomed: false })).toBe('stop');
  });

  it('stops on any other close before the first welcome', () => {
    for (const code of [1006, 1012, 4004, 4005, 4008]) {
      expect(afterClose({ ...seated, code, welcomed: false })).toBe('stop');
    }
  });

  it('reconnects on reconnect-class closes after a welcome', () => {
    for (const code of [1001, 1006, 1011, 1012])
      expect(afterClose({ ...seated, code })).toBe('reconnect');
  });

  it('re-queues a Quick Play visit whose room is gone, once per drop', () => {
    expect(afterClose({ ...seated, code: 4005 })).toBe('requeue');
    expect(afterClose({ ...seated, code: 4005, requeued: true })).toBe('end');
    expect(afterClose({ ...seated, code: 4005, quick: false })).toBe('end');
    // A 4005 on a connected socket: the server closed the room, so the card.
    expect(afterClose({ ...seated, code: 4005, reconnecting: false })).toBe('end');
    for (const code of [1000, 4001, 4004, 4006, 4007, 4008]) {
      expect(afterClose({ ...seated, code })).toBe('end');
    }
  });
});

describe('attemptsFor', () => {
  it('gives a restart about 90 s of tries, at most 5 s apart', () => {
    expect(attemptsFor(false)).toBe(RECONNECT_ATTEMPTS);
    expect(attemptsFor(true)).toBe(RESTART_ATTEMPTS);
    expect(attemptsFor(false, 3)).toBe(3);
    expect(attemptsFor(true, 3)).toBe(RESTART_ATTEMPTS);
    expect(attemptsFor(true, 40)).toBe(40);
    let mean = 0;
    let longest = 0;
    for (let n = 1; n <= RESTART_ATTEMPTS; n++) {
      mean += reconnectDelay(n, () => 0.5);
      longest = Math.max(
        longest,
        reconnectDelay(n, () => 1),
      );
    }
    expect(mean).toBeGreaterThan(85_000);
    expect(mean).toBeLessThan(95_000);
    expect(longest).toBe(5000);
  });
});

describe('createLink', () => {
  it('opens, then reconnects after a drop and resets the count on welcome', async () => {
    const s = setup();
    const t = await s.link.connect();
    expect(s.calls[0]).toEqual(['showConnecting']);
    s.link.welcomed();
    expect(s.link.closed(1006)).toBe('reconnect');
    expect(s.calls.at(-1)).toEqual(['showReconnecting', 1, 10, false]);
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
    s.link.closed(1006);
    await s.c.advance(120_000);
    const tries = s.calls.filter((c) => c[0] === 'showReconnecting');
    expect(tries.map((c) => c[1])).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(s.calls.at(-1)).toEqual(['showUnavailable']);
    expect(s.ends).toEqual([{ code: 1006, message: 'Connection lost', unavailable: true }]);
  });

  it('keeps trying for about 90 s after a restart, as "Server restarting"', async () => {
    const s = setup();
    await s.link.connect();
    s.link.welcomed();
    s.failNext(1000); // The server is down: every open fails (1006).
    expect(s.link.closed(1012)).toBe('reconnect');
    expect(s.calls.at(-1)).toEqual(['showReconnecting', 1, RESTART_ATTEMPTS, true]);
    await s.c.advance(85_000);
    expect(s.ends).toHaveLength(0);
    await s.c.advance(10_000); // the last try at 88.1 s (jitter at its middle)
    const tries = s.calls.filter((c) => c[0] === 'showReconnecting');
    expect(tries.map((c) => c[1])).toEqual(
      Array.from({ length: RESTART_ATTEMPTS }, (_, i) => i + 1),
    );
    expect(tries.every((c) => c[2] === RESTART_ATTEMPTS && c[3] === true)).toBe(true);
    expect(s.calls.at(-1)).toEqual(['showUnavailable']);
    expect(s.ends).toEqual([{ code: 1006, message: 'Connection lost', unavailable: true }]);
  });

  it('a restart seen during a drop gives it the longer count; a welcome ends it', async () => {
    const s = setup();
    await s.link.connect();
    s.link.welcomed();
    s.link.closed(1006);
    expect(s.calls.at(-1)).toEqual(['showReconnecting', 1, 10, false]);
    await s.c.advance(375);
    s.link.closed(1012); // The new socket opened, then the server began to drain.
    expect(s.calls.at(-1)).toEqual(['showReconnecting', 2, RESTART_ATTEMPTS, true]);
    await s.c.advance(750);
    s.link.welcomed();
    s.link.closed(1006);
    expect(s.calls.at(-1)).toEqual(['showReconnecting', 1, 10, false]);
  });

  it('a restart that kept no rooms re-queues a Quick Play visit, once per drop', async () => {
    let requeues = 0;
    const s = setup({
      requeue: () => {
        requeues += 1;
      },
    });
    await s.link.connect();
    s.link.welcomed();
    s.link.closed(1012);
    await s.c.advance(375);
    expect(s.transports).toHaveLength(1); // The resume goes out on it; the room is gone:
    expect(s.link.closed(4005)).toBe('requeue');
    expect(requeues).toBe(1);
    expect(s.calls.at(-1)).toEqual(['showRequeue']);
    expect(s.link.attempt).toBe(0);
    await s.c.advance(749); // reconnectDelay(2): 500..1000 ms, 750 at random 0.5
    expect(s.transports).toHaveLength(1);
    await s.c.advance(1);
    expect(s.transports).toHaveLength(2);
    // Another 4005 in the same drop shows the card: no loop.
    expect(s.link.closed(4005)).toBe('stop');
    expect(requeues).toBe(1);
    expect(s.calls.at(-1)).toEqual(['showClosed', 4005]);
    expect(s.ends).toEqual([{ code: 4005, message: 'Room not found', unavailable: false }]);
    await s.c.advance(60_000);
    expect(s.transports).toHaveLength(2);
  });

  it('a re-queue that cannot open counts ten tries; the next room may re-queue again', async () => {
    let requeues = 0;
    const s = setup({
      requeue: () => {
        requeues += 1;
      },
    });
    await s.link.connect();
    s.link.welcomed();
    s.link.closed(1012);
    await s.c.advance(375);
    s.link.closed(4005);
    s.failNext(1);
    await s.c.advance(750);
    expect(s.calls.at(-1)).toEqual(['showReconnecting', 1, 10, false]);
    await s.c.advance(375);
    expect(s.transports).toHaveLength(2);
    s.link.welcomed(); // Seated in another room.
    expect(s.calls.at(-1)).toEqual(['hideStatus']);
    s.link.closed(1012);
    await s.c.advance(375);
    expect(s.link.closed(4005)).toBe('requeue');
    expect(requeues).toBe(2);
  });

  it('room-code and create visits keep the Room-not-found card', async () => {
    const s = setup();
    await s.link.connect();
    s.link.welcomed();
    s.link.closed(1012);
    await s.c.advance(375);
    expect(s.link.closed(4005)).toBe('stop');
    expect(s.calls.at(-1)).toEqual(['showClosed', 4005]);
    await s.c.advance(60_000);
    expect(s.transports).toHaveLength(1);
  });

  it('a 4005 on a connected socket shows the card, even for Quick Play', async () => {
    let requeues = 0;
    const s = setup({
      requeue: () => {
        requeues += 1;
      },
    });
    await s.link.connect();
    s.link.welcomed();
    expect(s.link.closed(4005)).toBe('stop'); // The server closed the room while seated.
    expect(requeues).toBe(0);
    expect(s.calls.at(-1)).toEqual(['showClosed', 4005]);
    expect(s.ends).toEqual([{ code: 4005, message: 'Room not found', unavailable: false }]);

    // Also after a drop that ended in a welcome: the drop is over.
    const t = setup({
      requeue: () => {
        requeues += 1;
      },
    });
    await t.link.connect();
    t.link.welcomed();
    t.link.closed(1006);
    await t.c.advance(375);
    t.link.welcomed();
    expect(t.link.closed(4005)).toBe('stop');
    expect(requeues).toBe(0);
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

  it('stops on a takeover that answers a reconnect before its welcome', async () => {
    // The server answers a retired token with 4001 while a newer tab holds the Seat.
    for (const drop of [1006, 1012]) {
      const s = setup();
      await s.link.connect();
      s.link.welcomed();
      expect(s.link.closed(drop)).toBe('reconnect');
      await s.c.advance(375);
      expect(s.transports).toHaveLength(1); // The resume's hello goes out on it.
      expect(s.link.closed(4001)).toBe('stop');
      expect(s.calls.at(-1)).toEqual(['showClosed', 4001]);
      const message = 'Playing in another tab';
      expect(s.ends).toEqual([{ code: 4001, message, unavailable: false }]);
      expect(s.link.stopped).toBe(true);
      await s.c.advance(60_000);
      expect(s.transports).toHaveLength(1);
    }
  });

  it('reloads on a version or world mismatch, once per guard window', async () => {
    const s = setup();
    await s.link.connect();
    s.link.welcomed();
    expect(s.link.closed(4003)).toBe('reload');
    expect(s.reloads).toBe(1);
    // The reloaded page meets the same mismatch: no second reload; a card with Reload instead.
    for (const [code, message] of [
      [4002, 'A new version is available'],
      [4003, 'The map has been updated'],
    ]) {
      const again = setup({ storage: { getItem: () => String(1_000_000), setItem() {} } });
      await again.link.connect();
      again.link.welcomed();
      expect(again.link.closed(code)).toBe('stop');
      expect(again.reloads).toBe(0);
      expect(again.calls.at(-1)).toEqual(['showReloadNeeded', code]);
      expect(again.ends).toEqual([{ code, message, unavailable: false }]);
      expect(again.link.stopped).toBe(true);
    }
  });

  it('reports stop, not reconnect, when a close uses up the last try', async () => {
    const s = setup({ maxAttempts: 2 });
    await s.link.connect();
    s.link.welcomed();
    expect(s.link.closed(1006)).toBe('reconnect');
    await s.c.advance(500); // try 1 opens (375 ms at random 0.5), then NetClient reports a close
    expect(s.transports).toHaveLength(1);
    expect(s.link.closed(1006)).toBe('reconnect');
    await s.c.advance(1000); // try 2 (750 ms)
    expect(s.transports).toHaveLength(2);
    expect(s.link.closed(1006)).toBe('stop');
    expect(s.calls.at(-1)).toEqual(['showUnavailable']);
    expect(s.ends).toEqual([{ code: 1006, message: 'Connection lost', unavailable: true }]);
    expect(s.link.stopped).toBe(true);
    await s.c.advance(60_000);
    expect(s.transports).toHaveLength(2);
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
