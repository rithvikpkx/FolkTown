/**
 * The browser side of the online connection.
 *
 * - `openSocket(url)` opens a WebSocket and resolves with a netcode `Transport` once it is open.
 * - `createLink(options)` owns the sockets of one online visit. It opens the first one, then,
 *   whenever NetClient reports a close, follows protocol.ts `closeInfo`: reconnect with backoff
 *   (NetClient resumes the seat with its token over the new socket), reload the page, or stop.
 *   A watchdog drops a socket that has gone silent, so a dead network reconnects too.
 * - After a restart (1012) the server is coming back, so the link keeps trying for longer. If the
 *   restart kept no rooms, the resume finds its room gone (4005): a Quick Play visit asks for
 *   Quick Play again, once per drop; other visits show the close card, as does a 4005 that
 *   closes a connected socket (the server closed the room).
 * - A version or world mismatch (4002, 4003) reloads the page, once per guard window; inside the
 *   window the player gets a card with Reload instead.
 *
 * NetClient sends `hello` and handles `welcome` itself; the link only moves sockets.
 * `afterClose` and `attemptsFor` are the link's decisions as pure functions.
 * Browser globals (WebSocket, timers, clocks, location, sessionStorage) are injectable, so tests
 * drive the link with fakes.
 */
import { CloseCode, closeInfo } from '@folktown/shared/net';

/** Reconnect tries after a drop, before "Server unavailable". */
export const RECONNECT_ATTEMPTS = 10;
/**
 * Tries once the server has said it is restarting (1012): it is coming back, so keep at it for
 * about 90 s, long enough for a redeploy (26 tries at most 5 s apart: 88 s on average).
 */
export const RESTART_ATTEMPTS = 26;
/** First reconnect delay; it doubles per try, up to `RECONNECT_MAX_MS`, with jitter. */
export const RECONNECT_BASE_MS = 500;
export const RECONNECT_MAX_MS = 5000;
/** A socket that receives nothing for this long counts as dropped (snapshots are 30 Hz). */
export const SILENCE_MS = 6000;
/** How long to wait for a socket to open. */
export const OPEN_TIMEOUT_MS = 10_000;
/** A reload for a version or world mismatch happens at most once per this window. */
export const RELOAD_GUARD_MS = 60_000;
const RELOAD_KEY = 'ft.net.reload';

/**
 * @typedef {object} Transport  netcode's transport interface (`packages/netcode/src/transport.ts`).
 * @property {(data: ArrayBuffer | ArrayBufferView | string) => void} send
 * @property {(fn: ((data: ArrayBuffer | string) => void) | null) => void} onMessage  One handler;
 *   a later call replaces it. Frames that arrive before it is set are held for it.
 * @property {(fn: ((code: number, reason: string) => void) | null) => void} onClose  Fires once,
 *   after every frame received before the close, for a close by the server or the network. A
 *   local `close()` never fires it.
 * @property {(code?: number, reason?: string) => void} close
 * @property {number} bufferedAmount
 */

/**
 * Holds frames until a message handler is set, and the close until the frames before it are
 * out; late deliveries happen in a microtask. `stop()` (a local close) drops everything.
 */
function createInbox() {
  let message = null;
  let close = null;
  let held = [];
  let end = null;
  let silent = false;
  let queued = false;
  const flush = () => {
    queued = false;
    while (!silent && message && held.length > 0) message(held.shift());
    if (!silent && end && close && held.length === 0) {
      silent = true;
      close(end.code, end.reason);
    }
  };
  const later = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(flush);
  };
  return {
    setMessage(fn) {
      message = fn;
      if (fn && held.length > 0) later();
    },
    setClose(fn) {
      close = fn;
      if (fn && end) later();
    },
    receive(data) {
      if (silent || end) return;
      if (message && held.length === 0) message(data);
      else {
        held.push(data);
        if (message) later();
      }
    },
    remoteClose(code, reason) {
      if (silent || end) return;
      end = { code, reason };
      if (close && held.length === 0) {
        silent = true;
        close(code, reason);
      } else later();
    },
    stop() {
      silent = true;
      held = [];
      message = close = null;
    },
  };
}

/** A close code a WebSocket accepts from a page: 1000 or 3000–4999 (else 1000). */
const closeCode = (code) => (code === 1000 || (code >= 3000 && code <= 4999) ? code : 1000);

/**
 * Opens a WebSocket (`binaryType = 'arraybuffer'`). Resolves with its transport once open, or
 * rejects with `{ code, reason }` if it closes or times out first.
 *
 * @param {string} url
 * @param {{ timeoutMs?: number, WebSocket?: typeof WebSocket }} [options]
 * @returns {Promise<Transport>}
 */
export function openSocket(url, options = {}) {
  const { timeoutMs = OPEN_TIMEOUT_MS, WebSocket: Socket = globalThis.WebSocket } = options;
  return new Promise((resolve, reject) => {
    let ws;
    try {
      ws = new Socket(url);
    } catch (err) {
      reject({ code: 1006, reason: String(err?.message ?? err) });
      return;
    }
    ws.binaryType = 'arraybuffer';
    let opened = false;
    let closed = false;
    const inbox = createInbox();
    const timer = setTimeout(() => {
      if (opened || closed) return;
      closed = true;
      ws.close();
      reject({ code: 1006, reason: 'open timed out' });
    }, timeoutMs);
    const transport = {
      get bufferedAmount() {
        return ws.bufferedAmount;
      },
      send(data) {
        if (!closed && ws.readyState === 1) ws.send(data);
      },
      onMessage: inbox.setMessage,
      onClose: inbox.setClose,
      close(code = 1000, reason = '') {
        inbox.stop();
        if (closed) return;
        closed = true;
        ws.close(closeCode(code), String(reason).slice(0, 40));
      },
    };
    ws.onopen = () => {
      if (closed) return;
      opened = true;
      clearTimeout(timer);
      resolve(transport);
    };
    ws.onmessage = (e) => {
      if (!closed) inbox.receive(e.data);
    };
    ws.onerror = () => {}; // A close event always follows.
    ws.onclose = (e) => {
      clearTimeout(timer);
      if (closed) return;
      closed = true;
      if (!opened) reject({ code: e.code, reason: e.reason });
      else inbox.remoteClose(e.code, e.reason);
    };
  });
}

/**
 * The delay before reconnect try `attempt` (1-based): exponential, capped, with equal jitter.
 *
 * @param {number} attempt
 * @param {() => number} [random]
 */
export function reconnectDelay(attempt, random = Math.random) {
  const ceiling = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** (attempt - 1));
  return Math.round(ceiling / 2 + (random() * ceiling) / 2);
}

/**
 * What to do after a close: `'reconnect'` (1006, 1012, unknown), `'reload'` (4002, 4003) or
 * `'stop'` (everything else, including 4001, 4004–4008 and 1000).
 *
 * @param {number} code
 * @returns {'reconnect' | 'reload' | 'stop'}
 */
export function closePolicy(code) {
  const { action } = closeInfo(code);
  return action === 'reconnect' || action === 'reload' ? action : 'stop';
}

/**
 * What the link does about a close, from what it knows:
 * - `'reload'`: 4002 or 4003, when the reload guard allows one;
 * - `'stop'`: any other close before the first welcome (the caller reports the failed join);
 * - `'reconnect'`: a reconnect-class close (1006, 1012, …) after a welcome;
 * - `'requeue'`: 4005 during a reconnect, for a Quick Play visit that hasn't re-queued in this
 *   drop. The resume found its room gone (a restart that kept no rooms), so Quick Play again;
 * - `'end'`: anything else after a welcome (the close card), including a 4005 that closes a
 *   connected socket (the server closed the room) and a 4002/4003 the guard declined (the card
 *   with Reload).
 *
 * @param {{ code: number, welcomed: boolean, reconnecting: boolean, quick: boolean,
 *   requeued: boolean, canReload: boolean }} s  `reconnecting`: the close came during a reconnect
 *   (after a drop, before the next welcome); `quick`: the visit joined by Quick Play; `requeued`:
 *   this drop has re-queued already.
 * @returns {'reload' | 'stop' | 'reconnect' | 'requeue' | 'end'}
 */
export function afterClose({ code, welcomed, reconnecting, quick, requeued, canReload }) {
  const policy = closePolicy(code);
  if (policy === 'reload' && canReload) return 'reload';
  if (!welcomed) return 'stop';
  if (policy === 'reconnect') return 'reconnect';
  if (code === CloseCode.ROOM_NOT_FOUND && reconnecting && quick && !requeued) return 'requeue';
  return 'end';
}

/**
 * Reconnect tries for a drop: at least `RESTART_ATTEMPTS` once a close in it was a restart (1012),
 * else `max`.
 *
 * @param {boolean} restarting
 * @param {number} [max]
 */
export function attemptsFor(restarting, max = RECONNECT_ATTEMPTS) {
  return restarting ? Math.max(max, RESTART_ATTEMPTS) : max;
}

/**
 * @typedef {object} StatusUi  status-ui.js (the part the link drives).
 * @property {() => void} showConnecting
 * @property {(attempt: number, max: number, restarting: boolean) => void} showReconnecting
 *   `restarting`: the server said it is restarting (1012).
 * @property {() => void} showRequeue  The room is gone; Quick Play is finding another.
 * @property {() => void} showUnavailable
 * @property {(code: number) => unknown} showClosed
 * @property {(code: number) => void} showReloadNeeded  4002/4003 when the reload guard declines
 *   (the page reloaded for one a moment ago): a card with Reload and Back to title.
 * @property {() => void} hideStatus
 */

/**
 * The sockets of one online visit.
 *
 * - `connect()` opens the first socket and resolves with its transport, for `new NetClient`.
 *   It rejects with `{ code, message }` when the socket can't open.
 * - Wire NetClient's `welcome` event to `welcomed()` and its `close` event to `closed(code)`.
 *   After a welcome has been seen, a reconnect-class close opens a new socket after a backoff and
 *   passes it to `onTransport` (call `client.resume(transport)` there). Before the first welcome,
 *   a close only ends the link: the caller reports the failure.
 * - A drop gets `RECONNECT_ATTEMPTS` tries, or `RESTART_ATTEMPTS` once a close in it was 1012.
 * - 4005 during a reconnect, with `requeue` given: the link calls it and opens a new socket after
 *   a short pause (0.5–1 s, jittered), once per drop. The next 4005 in the same drop ends the
 *   link, as does a 4005 on a connected socket.
 * - 4002/4003 reload the page, at most once per `RELOAD_GUARD_MS` (a stale build or bake would
 *   otherwise reload forever). After a welcome, when the guard declines, the link shows
 *   `ui.showReloadNeeded(code)` and ends. Other closes show `ui.showClosed(code)` and end the link.
 *
 * @param {object} o
 * @param {string} o.url
 * @param {StatusUi} o.ui
 * @param {(transport: Transport) => void} o.onTransport  A reconnect socket is open.
 * @param {(() => void) | null} [o.requeue]  For a Quick Play visit: makes the next hello ask for
 *   Quick Play again. Without it, 4005 after a welcome shows its card.
 * @param {(end: { code: number, message: string, unavailable: boolean }) => void} [o.onEnd]
 *   The link stopped for good after a welcome: closed by the server, or out of tries.
 * @param {(transport: Transport) => Transport} [o.wrap]  Wraps each socket (lagsim).
 * @param {number} [o.maxAttempts]
 * @param {(url: string) => Promise<Transport>} [o.open]
 * @param {() => number} [o.now]  Monotonic ms.
 * @param {() => number} [o.wallNow]  Wall-clock ms, for the reload guard across page loads.
 * @param {() => number} [o.random]
 * @param {(fn: () => void, ms: number) => unknown} [o.setTimer]
 * @param {(id: unknown) => void} [o.clearTimer]
 * @param {() => void} [o.reload]
 * @param {Pick<Storage, 'getItem' | 'setItem'> | null} [o.storage]
 */
export function createLink(o) {
  const {
    url,
    ui,
    onTransport,
    requeue = null,
    onEnd = () => {},
    wrap = null,
    maxAttempts = RECONNECT_ATTEMPTS,
    open = openSocket,
    now = () => performance.now(),
    wallNow = () => Date.now(),
    random = Math.random,
    setTimer = (fn, ms) => setTimeout(fn, ms),
    clearTimer = (id) => clearTimeout(id),
    reload = () => globalThis.location.reload(),
    storage = safeSessionStorage(),
  } = o;

  let generation = 0; // Bumped per socket; a stale open finding a newer one gives up quietly.
  let attempt = 0;
  let welcomedOnce = false;
  let dropped = false; // A drop is on: a reconnect-class close since the last welcome.
  let restarting = false; // This drop saw a 1012.
  let requeued = false; // This drop has re-queued.
  let stopped = false;
  let paused = false;
  let retryTimer = null;
  let watchdog = null;
  let lastHeard = 0;
  let current = null; // The tap around the open socket.

  function clearTimers() {
    if (retryTimer !== null) clearTimer(retryTimer);
    if (watchdog !== null) clearTimer(watchdog);
    retryTimer = watchdog = null;
  }

  function end(code, unavailable = false) {
    stopped = true;
    clearTimers();
    onEnd({ code, message: closeInfo(code).message, unavailable });
  }

  function reloadAllowed() {
    const last = Number(storage?.getItem(RELOAD_KEY)) || 0;
    return Math.abs(wallNow() - last) >= RELOAD_GUARD_MS;
  }

  // Watches arrivals on the raw socket; `drop()` closes it and reports 1006 upstream, so a
  // silent network takes the same path as a dropped one.
  function tap(raw) {
    const inbox = createInbox();
    let done = false;
    const t = {
      get bufferedAmount() {
        return raw.bufferedAmount;
      },
      send: (data) => raw.send(data),
      onMessage: inbox.setMessage,
      onClose: inbox.setClose,
      close(code, reason) {
        done = true;
        inbox.stop();
        raw.close(code, reason);
      },
      drop() {
        if (done) return;
        done = true;
        raw.close(1000);
        inbox.remoteClose(1006, 'silent');
      },
    };
    raw.onMessage((data) => {
      if (current === t) lastHeard = now();
      inbox.receive(data);
    });
    raw.onClose((code, reason) => {
      if (done) return;
      done = true;
      inbox.remoteClose(code, reason);
    });
    return t;
  }

  function check() {
    watchdog = setTimer(check, 1000);
    if (current && !paused && now() - lastHeard >= SILENCE_MS) current.drop();
  }

  async function socket() {
    const n = ++generation;
    const raw = await open(url);
    if (n !== generation || stopped) {
      raw.close(1000);
      return null;
    }
    current = tap(raw);
    lastHeard = now();
    if (watchdog === null) watchdog = setTimer(check, 1000);
    return wrap ? wrap(current) : current;
  }

  /** Opens a new socket after `delay` ms and hands it to `onTransport`. */
  function reopen(delay) {
    retryTimer = setTimer(async () => {
      retryTimer = null;
      let transport;
      try {
        transport = await socket();
      } catch (err) {
        if (!stopped) closed(err?.code ?? 1006);
        return;
      }
      if (transport) onTransport(transport);
    }, delay);
  }

  /** Schedules the next try. False when the drop is out of tries: "Server unavailable", ended. */
  function retry(code) {
    attempt += 1;
    const max = attemptsFor(restarting, maxAttempts);
    if (attempt > max) {
      ui.showUnavailable();
      end(code, true);
      return false;
    }
    ui.showReconnecting(attempt, max, restarting);
    reopen(reconnectDelay(attempt, random));
    return true;
  }

  /**
   * NetClient reported a close (or the open of a reconnect socket failed).
   *
   * @param {number} code
   * @returns {'reconnect' | 'requeue' | 'reload' | 'stop' | 'ignored'}  What the link does about
   *   it. `'requeue'`: it called `requeue` and is opening a new socket. `'stop'`: the link has
   *   ended (closed for good, out of tries, or before the first welcome).
   */
  function closed(code) {
    current = null;
    if (stopped) return 'ignored';
    if (welcomedOnce && code === CloseCode.SERVER_RESTART) restarting = true;
    const next = afterClose({
      code,
      welcomed: welcomedOnce,
      reconnecting: dropped,
      quick: requeue !== null,
      requeued,
      canReload: closePolicy(code) === 'reload' && reloadAllowed(),
    });
    if (next === 'reload') {
      stopped = true;
      clearTimers();
      storage?.setItem(RELOAD_KEY, String(wallNow()));
      reload();
      return 'reload';
    }
    if (next === 'stop') {
      stopped = true;
      clearTimers();
      ui.hideStatus();
      return 'stop';
    }
    if (next === 'reconnect') {
      dropped = true;
      return retry(code) ? 'reconnect' : 'stop';
    }
    if (next === 'requeue') {
      // The server answered, so it is up: a fresh count, and a pause long enough to read the toast.
      requeued = true;
      restarting = false;
      attempt = 0;
      requeue?.();
      ui.showRequeue();
      reopen(reconnectDelay(2, random));
      return 'requeue';
    }
    // A mismatch the guard won't reload for (the page reloaded for one a moment ago): ask.
    if (closePolicy(code) === 'reload') ui.showReloadNeeded(code);
    else ui.showClosed(code);
    end(code);
    return 'stop';
  }

  return {
    /** Opens the first socket. @returns {Promise<Transport>} */
    async connect() {
      if (generation !== 0 || stopped) throw new Error('link already connected');
      ui.showConnecting();
      try {
        const transport = await socket();
        if (!transport) throw { code: 1000, reason: 'closed' };
        return transport;
      } catch (err) {
        const code = err?.code ?? 1006;
        stopped = true;
        clearTimers();
        ui.hideStatus();
        throw { code, message: closeInfo(code).message };
      }
    },
    /** NetClient got a welcome (the first, or after a resume). */
    welcomed() {
      welcomedOnce = true;
      attempt = 0;
      dropped = false;
      restarting = false;
      requeued = false;
      lastHeard = now();
      ui.hideStatus();
    },
    closed,
    /** While the tab is hidden the watchdog sleeps (the server may stop sending). */
    pause(on) {
      paused = Boolean(on);
      lastHeard = now();
    },
    /** No more reconnects; closes the open socket without firing its close event. */
    stop() {
      stopped = true;
      generation += 1;
      clearTimers();
      current?.close(1000);
      current = null;
    },
    get attempt() {
      return attempt;
    },
    get stopped() {
      return stopped;
    },
  };
}

function safeSessionStorage() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}
