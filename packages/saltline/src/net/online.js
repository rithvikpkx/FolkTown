/**
 * Online play: the entry point the lobby calls (`startOnline`), and the session that runs a match
 * against the game server inside the single-player game.
 *
 * Loaded with a dynamic `import()` by the lobby, so single-player never evaluates the netcode.
 * Importing it installs only `window.__net`, a read-only view for test tools and debugging.
 *
 * A session sets, on the game object `G` (`window.__G`):
 * - `G.net` from the moment the client exists (the online gate for game hunks): boot.js steps it
 *   every frame after the player. It runs the client when the player update didn't, poses the
 *   remote players and updates the match screens;
 * - at the first welcome, `G.netMove` and `G.netLocal` (the predicted local player, for audio.js)
 *   and `G.netMatch` (match-ui.js, for loop.js). The barrels go (the server's world has none),
 *   single-player modes stop and the match starts.
 *
 * `stopOnline` drops the session but leaves the world in its online shape: the lobby reloads the
 * page after it.
 *
 * Resume tokens (resume-store.js): every welcome files the seat's newest token for the server and
 * room in localStorage, which the browser's tabs share, with the name the hello sent. A join by
 * room code (an invite link, a typed code, Rejoin) under that same name sends the room's token as
 * `hello.resume`, so a second tab that opens the room takes the seat over: the first closes with
 * 4001 and stays closed. Under another name it sends none and takes a new seat, and Quick Play and
 * Create send none. Leaving forgets the token when it frees the seat (the link is up) and the
 * token is still this tab's; with the link down the server holds the seat, so the token stays for
 * a reload or Rejoin to claim it. 4005 (the room is gone) and 4006 (the seat is) forget it too.
 */
import { lagsim, NetClient, rttLag } from '@folktown/netcode';
import { AWAY_TIMEOUT_MS, CloseCode, closeInfo, isBuildId } from '@folktown/shared/net';
import { loadBake } from '@folktown/sim/saltline';
import { createLocalPlayer, surfaceWorld } from './local-player.js';
import { createMatchUi } from './match-ui.js';
import { attachNetDebug, detachNetDebug } from './netdebug.js';
import { createRemotePlayers } from './remote-players.js';
import { clearResume, loadResume, saveResume } from './resume-store.js';
import { pickServer, serverList } from './servers.js';
import { createLink } from './socket.js';
import * as status from './status-ui.js';

/**
 * @typedef {import('@folktown/shared/net').JoinRequest} JoinRequest  What `hello.join` asks for,
 *   passed to the server untouched (the codec's type): `{ kind: 'quick', mode?: 'ffa' | 'tdm' }`
 *   (Quick Play; any mode without one), `{ kind: 'room', code: string }` or
 *   `{ kind: 'create', private: boolean, mode: 'ffa' | 'tdm' }`.
 * @typedef {{ code: number, message: string, reason: string }} JoinError  `code` and `reason`:
 *   the server's close code and reason ('' when it gave none; 4008 names the limit), or 0 and ''
 *   for a problem on this side. `message`: what to tell the player.
 * @typedef {'idle' | 'connecting' | 'joined' | 'reconnecting' | 'closed'} OnlinePhase
 */

/**
 * Address flags that change the rules, the world or the clock (PLAN: online play differs from
 * single-player), plus the showcase and bench pages, which have no match to join.
 */
export const REFUSED_FLAGS = Object.freeze([
  'massing',
  'hot',
  'stubs',
  'colfix',
  'flat',
  'level',
  'difficulty',
  'dt',
  'step',
  'at',
  'arena',
  'enemies',
  'walk',
  'bake',
  'show',
  'bench',
]);

/** How long `startOnline` waits for the game to finish loading, ms. */
export const GAME_WAIT_MS = 60_000;

const CAMPUS_DIR = 'campus/hifi/';
const CAMPUS_BAD = 'The campus data failed its check. Reload the page and try again.';
const START_FAILED = 'Online play failed to start. Reload and try again.';
const NOT_SET_UP = 'Online play is not set up on this site.';
const NO_TEST_SERVER =
  "No game server runs this branch's build yet. If you just pushed, try again in a minute; " +
  'otherwise start one with: pnpm test-server up';
const WALK_MODE = 'Online play is off in walk mode.';
const NOT_CAMPUS =
  "Online play runs only on the full campus, and this page didn't load it. Reload and try again.";
/** Hosts on this machine: `?server=` is honoured for them (see `serverParam`). */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
/** How long after a failed join a late pointer-lock grant is still given back, ms. */
const LATE_LOCK_MS = 2000;
const BUILD = buildId(import.meta.env.VITE_BUILD_ID);

// ---------------------------------------------------------------------------------------------
// Pure helpers (exported for tests)

/**
 * The first flag in the address that online play refuses, as written there (`?walk`, `#bench`),
 * or null.
 *
 * @param {string} search  `location.search`
 * @param {string} [hash]  `location.hash` (boot.js opens the bench for `#bench` too)
 * @returns {string | null}
 */
export function refusedFlag(search, hash = '') {
  const params = new URLSearchParams(search);
  const flag = REFUSED_FLAGS.find((f) => params.has(f));
  if (flag) return `?${flag}`;
  return hash === '#bench' ? '#bench' : null;
}

/**
 * Why the loaded game can't play online, or null. The server and prediction use the collision
 * bake of the full hifi campus, so the page must be running that world: the checks bake-export.js
 * makes before a bake (`bakeRefusals`, without its asset checks).
 *
 * @param {any} G  the game object (`window.__G`), loaded
 * @returns {string | null}  the message for the player
 */
export function worldRefusal(G) {
  const p = G?.params ?? {};
  const L = G?.level;
  if (p.walk) return WALK_MODE;
  const other =
    G?.showcase ||
    p.level === 'harbour' ||
    p.massing === '0' ||
    p.colfix === '0' ||
    p.hot ||
    p.stubs === '1' ||
    p.arena === 'free';
  if (other || !L || L.stub || !L.hifi) return NOT_CAMPUS;
  return null;
}

/**
 * Whether a host name is this machine: `localhost`, `127.0.0.1` or `[::1]`.
 *
 * @param {string} host  a URL's `hostname`
 */
export function isLoopback(host) {
  return LOOPBACK.has(String(host ?? '').toLowerCase());
}

/**
 * `?server=` when online play may use it, else null. Only in a dev build, on a page served from
 * this machine (a local build, `vite preview`), or for a server on this machine: on the site
 * itself a shared link could otherwise send players to a server of the link's choosing.
 *
 * @param {string} search  `location.search`
 * @param {{ dev?: boolean, host?: string }} [where]  `import.meta.env.DEV` and `location.hostname`
 * @returns {string | null}
 */
export function serverParam(search, where = {}) {
  return allowedServer(new URLSearchParams(search).get('server'), where);
}

/**
 * `serverParam`'s rule, for the parameter's value: `raw` when online play may use it, else null.
 *
 * @param {string | null} raw  `?server=`'s value
 * @param {{ dev?: boolean, host?: string }} where
 * @returns {string | null}
 */
function allowedServer(raw, { dev = false, host = '' }) {
  if (!raw) return null;
  if (dev || isLoopback(host)) return raw;
  try {
    return isLoopback(new URL(raw).hostname) ? raw : null;
  } catch {
    return null;
  }
}

/**
 * The game server's address: `?server=` where `serverParam` allows it, else the build's
 * `VITE_GAME_SERVER_URL`. Null unless it is a ws:// or wss:// URL.
 *
 * @param {string} search  `location.search`
 * @param {string | undefined} envUrl
 * @param {{ dev?: boolean, host?: string }} [where]  `import.meta.env.DEV` and `location.hostname`
 * @returns {string | null}
 */
export function serverUrl(search, envUrl, where = {}) {
  return wsUrl(serverParam(search, where) ?? envUrl);
}

/**
 * `raw` as a URL when it is a ws:// or wss:// one, else null.
 *
 * @param {string | null | undefined} raw
 * @returns {string | null}
 */
function wsUrl(raw) {
  try {
    const url = new URL(raw ?? '');
    return url.protocol === 'ws:' || url.protocol === 'wss:' ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * A build id the server accepts (1–64 of `[A-Za-z0-9._+-]`), else `'dev'`.
 *
 * @param {unknown} raw
 * @returns {string}
 */
export function buildId(raw) {
  return isBuildId(raw) ? raw : 'dev';
}

/**
 * The avatar GLB for everyone: `?avatar=` when it is on this site, else the build's
 * `VITE_AVATAR_URL`, else null (the procedural rig).
 *
 * @param {string} search  `location.search`
 * @param {string | undefined} envUrl
 * @param {string} base  `location.href`
 * @returns {string | null}
 */
export function avatarUrl(search, envUrl, base) {
  const raw = new URLSearchParams(search).get('avatar');
  if (raw) {
    try {
      const url = new URL(raw, base);
      if (url.origin === new URL(base).origin) return url.href;
    } catch {}
  }
  return envUrl || null;
}

/**
 * `?lag=150&jitter=40`: extra round-trip time and its variation, ms (capped), or null.
 *
 * @param {string} search  `location.search`
 * @returns {{ rttMs: number, jitterMs: number } | null}
 */
export function lagOptions(search) {
  const params = new URLSearchParams(search);
  const lag = Number(params.get('lag'));
  if (!params.has('lag') || !(lag >= 0)) return null;
  const jitter = Number(params.get('jitter'));
  return { rttMs: Math.min(lag, 2000), jitterMs: jitter >= 0 ? Math.min(jitter, 1000) : 0 };
}

/**
 * True when `bytes` start with the gzip magic number.
 *
 * @param {Uint8Array} bytes
 */
export function isGzip(bytes) {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

/**
 * Unzips gzip bytes with the browser's `DecompressionStream`.
 *
 * @param {Uint8Array} bytes
 * @returns {Promise<Uint8Array>}
 */
export async function gunzip(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Lowercase hex SHA-256 of `bytes`, or null without `crypto.subtle` (an insecure context).
 *
 * @param {Uint8Array} bytes
 * @param {SubtleCrypto | undefined} [subtle]
 * @returns {Promise<string | null>}
 */
export async function sha256Hex(bytes, subtle = globalThis.crypto?.subtle) {
  if (!subtle) return null;
  const digest = new Uint8Array(await subtle.digest('SHA-256', bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Fetches the collision bake the server plays on, unzips it, checks it against the SHA-256 in
 * `collision.json` and builds its world. Rejects with a `JoinError` (code 0).
 *
 * Without `crypto.subtle` the hash can't be checked here; the server still checks it (4003).
 *
 * @param {string} base  URL of the folder holding `collision.json` and `collision.bin.gz`
 * @param {{ fetch?: typeof fetch, subtle?: SubtleCrypto }} [deps]
 * @returns {Promise<{ world: ReturnType<typeof loadBake>, hash: string }>}
 */
export async function fetchCampus(base, { fetch: get = globalThis.fetch, subtle } = {}) {
  let meta;
  let bytes;
  try {
    const [m, b] = await Promise.all([
      get(`${base}collision.json`, { cache: 'no-cache' }),
      get(`${base}collision.bin.gz`, { cache: 'no-cache' }),
    ]);
    if (!m.ok || !b.ok) throw new Error(`HTTP ${m.status} and ${b.status}`);
    meta = await m.json();
    bytes = new Uint8Array(await b.arrayBuffer());
  } catch (err) {
    throw joinError(0, "Couldn't load the campus data. Check your connection and try again.", err);
  }
  let raw = bytes;
  // A server may have unzipped it already (Content-Encoding: gzip).
  if (isGzip(bytes)) {
    if (typeof DecompressionStream !== 'function') {
      throw joinError(0, 'This browser is too old for online play. Update it and try again.');
    }
    try {
      raw = await gunzip(bytes);
    } catch (err) {
      throw joinError(0, CAMPUS_BAD, err);
    }
  }
  const expected = typeof meta?.sha256 === 'string' ? meta.sha256.toLowerCase() : '';
  const actual = await sha256Hex(raw, subtle);
  if (!/^[0-9a-f]{64}$/.test(expected) || (actual !== null && actual !== expected)) {
    throw joinError(0, CAMPUS_BAD, new Error(`sha256 ${actual} is not ${expected || 'given'}`));
  }
  try {
    return { world: loadBake(raw), hash: actual ?? expected };
  } catch (err) {
    throw joinError(0, CAMPUS_BAD, err);
  }
}

/**
 * @param {number} code
 * @param {string} message
 * @param {unknown} [cause]  logged, not passed on
 * @returns {JoinError}
 */
function joinError(code, message, cause) {
  if (cause !== undefined) console.warn(`[online] ${message}`, cause);
  return { code, message, reason: '' };
}

/**
 * The JoinError for a close before the first welcome: the code's message and the server's reason.
 *
 * @param {number} code
 * @param {unknown} reason
 * @returns {JoinError}
 */
export function closeError(code, reason) {
  return {
    code,
    message: closeInfo(code).message,
    reason: typeof reason === 'string' ? reason : '',
  };
}

/**
 * Forgets the client's room and seat, so its next resume asks for the join it started with (for a
 * Quick Play visit, Quick Play again with the same mode): NetClient's resume sends that join when
 * it has no room, and the server seats a hello without a valid token by its join.
 *
 * @param {{ room: string, resumeToken: string | null }} c  a NetClient
 */
export function forgetRoom(c) {
  c.room = '';
  c.resumeToken = null;
}

/**
 * The resume token a join sends as `hello.resume`: this browser's newest for the room, for a join
 * by room code under the name the token was filed with (Quick Play, Create and another name start
 * a new seat).
 *
 * @param {JoinRequest | undefined} join
 * @param {string} server  The game server's URL (tokens are filed per server and room).
 * @param {string} name  The name the hello sends.
 * @param {(server: string, room: string, name: string) => string | null} [load]  Default:
 *   resume-store.js.
 * @returns {string | null}
 */
export function resumeFor(join, server, name, load = loadResume) {
  return join?.kind === 'room' ? load(server, String(join.code ?? ''), name) : null;
}

/**
 * What a close does to the room's stored resume token: `'clear'` when the room is gone (4005),
 * `'clear-own'` when this tab's seat is (4006): only while the stored token is still this tab's,
 * since another tab of the browser may hold a seat there too. Otherwise null, 4001 included: the
 * tab that took the seat over has filed its own.
 *
 * @param {number} code
 * @returns {'clear' | 'clear-own' | null}
 */
export function tokenOnClose(code) {
  if (code === CloseCode.ROOM_NOT_FOUND) return 'clear';
  if (code === CloseCode.AWAY_TOO_LONG) return 'clear-own';
  return null;
}

/**
 * The resume token leaving forgets: this tab's, and only while its link is up, since only then does
 * `leave` reach the server and free the seat. While the link is down (reconnecting, or closed for a
 * reload) the server holds the seat, so the token stays for a reload or Rejoin to claim it.
 *
 * @param {{ phase: string, resumeToken: string | null } | null} c  The session's NetClient.
 * @returns {string | null}
 */
export function tokenToForget(c) {
  return c?.phase === 'joined' && c.resumeToken ? c.resumeToken : null;
}

/**
 * What `startOnline` rejects with: a JoinError's fields, or a generic failure for anything else.
 *
 * @param {unknown} err
 * @returns {JoinError}
 */
export function toJoinError(err) {
  if (!isJoinError(err)) {
    console.error('[online] start failed', err);
    return { code: 0, message: START_FAILED, reason: '' };
  }
  const e = /** @type {any} */ (err);
  return { code: e.code, message: e.message, reason: typeof e.reason === 'string' ? e.reason : '' };
}

/** @param {unknown} err */
function isJoinError(err) {
  return (
    typeof err === 'object' &&
    err !== null &&
    typeof (/** @type {any} */ (err).code) === 'number' &&
    typeof (/** @type {any} */ (err).message) === 'string'
  );
}

// ---------------------------------------------------------------------------------------------
// The session

/** @type {any} */
let G = null;
/** @type {NetClient | null} */
let client = null;
/** @type {ReturnType<typeof createLink> | null} */
let link = null;
/** @type {ReturnType<typeof createRemotePlayers> | null} */
let remote = null;
/** @type {ReturnType<typeof createLocalPlayer> | null} */
let lp = null;
/** @type {OnlinePhase} */
let phase = 'idle';
let run = 0; // Bumped by every start and stop; a join or handler from another run gives up.
let seated = false; // The first welcome has been handled.
/** @type {{ resolve: (v: { room: string, private: boolean }) => void, reject: (e: JoinError) => void } | null} */
let pending = null;
let closeCode = 0;
let closeReason = '';
/** @type {ReturnType<typeof setInterval> | null} */
let awayTimer = null;
let awaySince = 0;
let reloadOnRestore = false;
let toldServerIgnored = false;
let serverInUse = ''; // The session's game server: resume tokens are filed under it.
let askedRoom = ''; // The code a join by code asked for (the room before its first welcome).
let nameInUse = ''; // The name the hello sent: resume tokens are filed with it.
/** @type {Promise<{ world: ReturnType<typeof loadBake>, hash: string }> | null} */
let campus = null;
const logged = new Set();

/** For lagsim: browser timers throw when called as methods of another object. */
const scheduler = {
  now: () => performance.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h),
};

// Reused event payloads: listeners copy what they keep (`ev` is only valid during the call).
const out = {
  welcome: { id: -1, room: '', private: false, resumed: false },
  match: { match: null },
  roster: { roster: null },
  event: { ev: null, tick: 0 },
  hit: { ev: null, tick: 0 },
  damage: { ev: null, tick: 0 },
  elimination: { ev: null, tick: 0 },
  close: { code: 0, reason: '', action: '' },
};

/** What match-ui and the tools read: one object, live for the whole session. */
const session = {
  get client() {
    return client;
  },
  get remote() {
    return remote;
  },
  get link() {
    return link;
  },
  get lp() {
    return lp;
  },
  get room() {
    return client?.room ?? '';
  },
  get private() {
    return client?.privateRoom ?? false;
  },
  get phase() {
    return phase;
  },
};

/** `G.net`: boot.js calls `update` once a frame, after the player and before the HUD. */
const hook = {
  /** @param {number} dt */
  update(dt) {
    if (!client) return;
    let ran = lp ? lp.consumeFrame() : false;
    if (!ran && lp && client.ready && G.game?.state === 'paused') {
      // The match goes on behind the pause menu: keep the player predicted and drawn.
      try {
        G.player.update(dt);
      } catch (err) {
        logOnce('player.update', err);
      }
      ran = lp.consumeFrame();
    }
    if (!ran) {
      client.update(performance.now());
      lp?.dropPending();
    }
    if (remote) {
      remote.update(dt, client.remotes);
      client.stats.remoteMsPerFrame = remote.msPerFrame;
      client.stats.remotePlayers = remote.count;
    }
    if (G.netMatch?.update) {
      try {
        G.netMatch.update(dt);
      } catch (err) {
        logOnce('netMatch.update', err);
      }
    }
  },
};

/**
 * Joins a room. Call it from a click handler: it takes pointer lock and resumes audio while the
 * gesture is still valid (a refused lock falls back to drag-to-look). Callable again after a
 * failure.
 *
 * @param {{ name: string, join: JoinRequest }} options  `join` goes to the server as it is.
 * @returns {Promise<{ room: string, private: boolean }>} resolves at the first `welcome`, with the
 *   match already started; rejects with a `JoinError`: a close code with its message and the
 *   server's reason, or code 0 for a problem on this side (the message says what).
 */
export function startOnline(options) {
  if (phase !== 'idle') return Promise.reject(joinError(0, 'Already joining a room.'));
  const flag = refusedFlag(location.search, location.hash);
  if (flag) {
    return Promise.reject(
      joinError(0, `Online play is off with ${flag} in the address. Remove it and reload.`),
    );
  }
  // Refused before the pointer is taken, so the lobby keeps it for the message. A game still
  // loading is checked once it has loaded (`join`).
  const g = /** @type {any} */ (window).__G;
  const refusal = g && /** @type {any} */ (window).__ready ? worldRefusal(g) : null;
  if (refusal) return Promise.reject(joinError(0, refusal));
  const server = gameServer();
  if (server.ignored && !toldServerIgnored) {
    toldServerIgnored = true;
    console.info("[online] ?server= is ignored on this site: online play uses the site's server.");
  }
  if (!server.url) return Promise.reject(joinError(0, NOT_SET_UP));
  try {
    g?.input?.requestLock?.();
  } catch {}
  try {
    g?.audio?.resume?.();
  } catch {}
  phase = 'connecting';
  closeCode = 0;
  closeReason = '';
  const id = ++run;
  return join(options, id).catch((err) => {
    if (id === run) teardown();
    throw toJoinError(err);
  });
}

/** Leaves the room (sends `leave`, closes the socket) and drops the session. Safe to call twice. */
export function stopOnline() {
  run += 1;
  // Only while it is still this tab's: a tab taken over keeps the newer one.
  const forget = tokenToForget(client);
  if (client && forget) clearResume(serverInUse, client.room, forget);
  try {
    client?.leave();
  } catch (err) {
    logOnce('leave', err);
  }
  teardown();
}

/**
 * The running session, or null.
 *
 * @returns {null | { client: NetClient | null, remote: any, link: any, lp: any, room: string,
 *   private: boolean, phase: OnlinePhase }}
 */
export function onlineSession() {
  return phase === 'idle' ? null : session;
}

/**
 * @param {{ name: string, join: JoinRequest }} options
 * @param {number} id
 */
async function join(options, id) {
  G = await waitForGame(id);
  const refusal = worldRefusal(G);
  if (refusal) throw joinError(0, refusal);
  const url = await serverForJoin();
  check(id);
  campus ??= fetchCampus(`${import.meta.env.BASE_URL}${CAMPUS_DIR}`).catch((err) => {
    campus = null;
    throw err;
  });
  const bake = await campus;
  check(id);
  const world = surfaceWorld(bake.world);
  const lag = lagOptions(location.search);
  link = createLink({
    url,
    ui: status,
    wrap: lag ? (t) => lagsim(t, rttLag(lag.rttMs, lag.jitterMs), scheduler) : null,
    // A Quick Play visit whose room is gone after a drop (a restart that kept no rooms) plays on
    // in another room.
    requeue:
      options?.join?.kind === 'quick'
        ? () => {
            if (id === run && client) forgetRoom(client);
          }
        : null,
    onTransport: (t) => {
      if (id === run) client?.resume(t);
    },
    onEnd: (end) => {
      if (id !== run) return;
      phase = 'closed';
      closeCode = end.code;
    },
  });
  const transport = await link.connect();
  check(id);
  serverInUse = url;
  askedRoom = options?.join?.kind === 'room' ? String(options.join.code ?? '') : '';
  nameInUse = String(options?.name ?? '');
  return new Promise((resolve, reject) => {
    pending = { resolve, reject };
    client = new NetClient({
      transport,
      hello: {
        name: nameInUse,
        join: options?.join,
        build: BUILD,
        world: bake.hash,
        // Read now, at the hello: another tab may have filed a newer token while this one loaded.
        resume: resumeFor(options?.join, url, nameInUse),
      },
      world,
      input: () => {},
      now: () => performance.now(),
      events: clientEvents(id, world),
    });
    G.net = hook;
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    if (document.hidden) onVisibility();
  });
}

/** @param {number} id */
async function waitForGame(id) {
  const t0 = performance.now();
  for (;;) {
    check(id);
    const g = /** @type {any} */ (window).__G;
    if (g?.game?.start && g.player && g.events && /** @type {any} */ (window).__ready) return g;
    if (performance.now() - t0 > GAME_WAIT_MS) {
      throw joinError(0, 'The game is still loading. Try again in a moment.');
    }
    await new Promise((r) => setTimeout(r, 100));
  }
}

/** @param {number} id */
function check(id) {
  if (id !== run) throw joinError(0, 'Online play was stopped.');
}

/**
 * The game server this page connects to (`serverUrl`), and whether the address asks for another
 * one that isn't honoured here.
 */
function gameServer() {
  const asked = new URLSearchParams(location.search).get('server');
  const param = allowedServer(asked, { dev: !!import.meta.env.DEV, host: location.hostname });
  return {
    url: wsUrl(param ?? import.meta.env.VITE_GAME_SERVER_URL),
    ignored: !!asked && param === null,
    asked: param !== null,
  };
}

/**
 * The game server to join. A branch preview is built with a list of servers
 * (`VITE_GAME_SERVERS`) and joins the one that runs its own build (servers.js); every other page
 * has the one address `gameServer` gives. An address asked for with `?server=` is used as it is.
 *
 * @returns {Promise<string>}
 */
async function serverForJoin() {
  const server = gameServer();
  if (!server.url) throw joinError(0, NOT_SET_UP);
  const servers = serverList(import.meta.env.VITE_GAME_SERVERS);
  if (server.asked || servers.length === 0) return server.url;
  const pick = await pickServer({
    servers,
    manifestUrl: `${import.meta.env.BASE_URL}server/manifest.json`,
    fetch: (url, init) => fetch(url, init),
  });
  if (!pick.url) throw joinError(0, NO_TEST_SERVER);
  return pick.url;
}

/**
 * NetClient's callbacks. Each runs inside `client.update`, guarded: a throw is logged once and
 * never reaches the frame loop. Callbacks from an older run do nothing.
 *
 * @param {number} id
 * @param {ReturnType<typeof surfaceWorld>} world
 */
function clientEvents(id, world) {
  /** @type {(name: string, fn: (...args: any[]) => void) => (...args: any[]) => void} */
  const on =
    (name, fn) =>
    (...args) => {
      if (id !== run) return;
      try {
        fn(...args);
      } catch (err) {
        logOnce(name, err);
      }
    };
  /** @type {(name: string, payload: { ev: any, tick: number }, ev: any, tick: number) => void} */
  const emitEvent = (name, payload, ev, tick) => {
    payload.ev = ev;
    payload.tick = tick;
    emit(name, payload);
    payload.ev = null;
  };
  return {
    // Not through `on`: a failed first welcome must still settle the join (see `welcome`).
    welcome: (_msg, resumed) => {
      if (id === run) welcome(resumed, world);
    },
    match: on('match', (match) => {
      out.match.match = match;
      emit('net:match', out.match);
    }),
    roster: on('roster', (roster) => {
      remote?.setRoster(roster);
      out.roster.roster = roster;
      emit('net:roster', out.roster);
    }),
    event: on('event', (ev, tick) => {
      remote?.onEvent(ev);
      emitEvent('net:event', out.event, ev, tick);
    }),
    hit: on('hit', (ev, tick) => emitEvent('net:hit', out.hit, ev, tick)),
    damage: on('damage', (ev, tick) => {
      lp?.onDamage(ev);
      emitEvent('net:damage', out.damage, ev, tick);
    }),
    elimination: on('elimination', (ev, tick) =>
      emitEvent('net:elimination', out.elimination, ev, tick),
    ),
    predicted: on('predicted', (ev, state, cmd) => lp?.onPredicted(ev, state, cmd)),
    close: on('close', (code, reason) => closed(code, reason)),
  };
}

/**
 * @param {boolean} resumed
 * @param {ReturnType<typeof surfaceWorld>} world
 */
function welcome(resumed, world) {
  if (!client || !link) return;
  phase = 'joined';
  // Every welcome rotates the token: file the newest, for a join by code from any tab.
  saveResume(serverInUse, client.room, client.resumeToken ?? '', nameInUse);
  if (!seated) {
    seated = true;
    try {
      link.welcomed();
      seat(world);
    } catch (err) {
      console.error('[online] start failed', err);
      fail(joinError(0, START_FAILED));
      return;
    }
    const p = pending;
    pending = null;
    p?.resolve({ room: client.room, private: client.privateRoom });
  } else {
    try {
      link.welcomed();
      // A new room or seat (after a re-queue): wait for its first spawn, as at the start.
      if (!resumed) lp?.newSeat();
      remote?.setSelf(client.id);
      remote?.setRoster(client.roster);
      remote?.setTuning(client.tuning);
    } catch (err) {
      logOnce('welcome', err);
    }
  }
  const w = out.welcome;
  w.id = client.id;
  w.room = client.room;
  w.private = client.privateRoom;
  w.resumed = resumed;
  emit('net:welcome', w);
}

/**
 * The first welcome: builds the online pieces and starts the match.
 *
 * @param {ReturnType<typeof surfaceWorld>} world
 */
function seat(world) {
  if (!client) return;
  remote = createRemotePlayers(G, {
    avatarUrl: avatarUrl(location.search, import.meta.env.VITE_AVATAR_URL, location.href),
  });
  remote.setSelf(client.id);
  remote.setRoster(client.roster);
  remote.setTuning(client.tuning);
  lp = createLocalPlayer(G, { client, world });
  G.netLocal = lp;
  G.netMove = lp.move;
  removeBarrels();
  G.modes?.stop?.();
  G.enemies?.clear?.();
  G.netMatch = createMatchUi(G, session);
  G.game.start({ skipIntro: true });
  // start() clears loop.js's pause-on-unlock flag, but the lock taken at the click still holds.
  if (G.input?.locked) G.events.emit('input:lock', { locked: true });
  attachNetDebug(() => client?.stats ?? null);
  if (!reloadOnRestore) {
    reloadOnRestore = true;
    // Back from the back/forward cache with a dead session: start over.
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) location.reload();
    });
  }
}

/** The server's world has no barrels: drop their collision boxes and hide them, as a blast does. */
function removeBarrels() {
  const ex = G.explosives;
  if (!ex || ex.netStub) return;
  for (const item of ex.items ?? []) {
    if (item.box) {
      try {
        G.physics?.removeBox?.(item.box);
      } catch {}
      item.box = null;
    }
    item.alive = false;
  }
  if (ex.root) ex.root.visible = false;
  G.explosives = { items: [], count: () => 0, reset() {}, update() {}, netStub: true };
}

/**
 * NetClient reported a close.
 *
 * @param {number} code
 * @param {string} reason
 */
function closed(code, reason) {
  closeCode = code;
  closeReason = reason;
  // Read before the link acts: a Quick Play re-queue forgets the room and token.
  const room = client?.room || askedRoom;
  const mine = client?.resumeToken ?? null;
  const forget = tokenOnClose(code);
  if (forget === 'clear') clearResume(serverInUse, room);
  else if (forget === 'clear-own' && mine) clearResume(serverInUse, room, mine);
  const action = link ? link.closed(code) : 'stop';
  if (action === 'ignored') return;
  if (action === 'reload') status.showClosed(code); // "… · Reloading" while the page reloads
  const c = out.close;
  c.code = code;
  c.reason = reason;
  c.action = action;
  emit('net:close', c);
  if (action === 'reload') return;
  if (action === 'reconnect' || action === 'requeue') {
    phase = 'reconnecting';
    return;
  }
  if (!seated) {
    fail(closeError(code, reason));
    return;
  }
  phase = 'closed'; // The link showed the close card.
}

/**
 * Ends a join that never got going and rejects its promise.
 *
 * @param {JoinError} err
 */
function fail(err) {
  const p = pending;
  pending = null;
  run += 1;
  teardown();
  p?.reject(err);
}

function teardown() {
  const wasSeated = seated;
  const steps = [
    () => link?.stop(),
    () => client?.close(),
    () => detachNetDebug(),
    () => awayTimer !== null && clearInterval(awayTimer),
    () => status.hideAway(),
    () => status.hideStatus(),
    () => G?.netMatch?.dispose?.(),
    () => lp?.dispose(),
    () => remote?.dispose(),
    () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    },
    () => {
      if (!G) return;
      if (G.net === hook) delete G.net;
      if (G.netLocal === lp) delete G.netLocal;
      delete G.netMatch;
    },
    // Before the first welcome the lobby is on screen: give the pointer back for its message.
    () => wasSeated || releaseLock(),
  ];
  for (const step of steps) {
    try {
      step();
    } catch (err) {
      logOnce('teardown', err);
    }
  }
  client = link = remote = lp = pending = awayTimer = null;
  seated = false;
  serverInUse = askedRoom = nameInUse = '';
  phase = 'idle';
}

/**
 * Gives the pointer back to the lobby. A join refused within a few ms ends before the lock
 * startOnline asked for is granted, so a grant that lands within LATE_LOCK_MS, with no new start
 * and the title still up, is given back too.
 */
function releaseLock() {
  const game = G ?? /** @type {any} */ (window).__G;
  game?.input?.exitLock?.();
  const at = run;
  const late = () => {
    document.removeEventListener('pointerlockchange', late);
    if (run !== at || phase !== 'idle' || !document.pointerLockElement) return;
    if (game?.game?.state === 'title') game.input?.exitLock?.();
  };
  document.addEventListener('pointerlockchange', late);
  setTimeout(() => document.removeEventListener('pointerlockchange', late), LATE_LOCK_MS);
}

function onVisibility() {
  if (!client) return;
  if (document.hidden) {
    client.away();
    link?.pause(true);
    awaySince = performance.now();
    if (awayTimer === null) awayTimer = setInterval(showAway, 1000);
    showAway();
  } else {
    client.back();
    link?.pause(false);
    if (awayTimer !== null) clearInterval(awayTimer);
    awayTimer = null;
    status.hideAway();
  }
}

function showAway() {
  const left = (AWAY_TIMEOUT_MS - (performance.now() - awaySince)) / 1000;
  status.showAway(Math.max(0, Math.ceil(left)));
}

function onPageHide() {
  stopOnline();
}

/**
 * @param {string} name
 * @param {object} payload
 */
function emit(name, payload) {
  try {
    G?.events?.emit(name, payload);
  } catch (err) {
    logOnce(name, err);
  }
}

/**
 * @param {string} name
 * @param {unknown} err
 */
function logOnce(name, err) {
  if (logged.has(name)) return;
  logged.add(name);
  console.error(`[online] ${name} failed`, err);
}

// `window.__net`: read-only, for test tools (tools/net/tabs.mjs, saltline-check) and debugging.
if (typeof window !== 'undefined') {
  /** @type {any} */ (window).__net = Object.freeze({
    get phase() {
      return phase;
    },
    get room() {
      return client?.room || null;
    },
    get private() {
      return client?.privateRoom ?? false;
    },
    get id() {
      return client?.id ?? -1;
    },
    get ready() {
      return Boolean(client?.ready);
    },
    /** Seats in the room, this player included. */
    get players() {
      return client?.roster?.length ?? 0;
    },
    /** Remote players drawn last frame. */
    get remotes() {
      return remote?.count ?? 0;
    },
    /** Remote players' cost, ms per frame (smoothed). */
    get msPerFrame() {
      return remote?.msPerFrame ?? 0;
    },
    get rtt() {
      return client?.stats?.rttMs ?? null;
    },
    get closeCode() {
      return closeCode;
    },
    get closeReason() {
      return closeReason;
    },
    /** The game server this page is joined to, else the one a join would ask first, else null. */
    get serverUrl() {
      return serverInUse || gameServer().url;
    },
    get session() {
      return onlineSession();
    },
  });
}
