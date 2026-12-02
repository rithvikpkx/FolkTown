#!/usr/bin/env node
/**
 * Browser tabs check: N headless Chrome tabs play in one room on a game server. It checks that
 * every tab loads the game and joins the room, that every tab sees all the others (their seats in
 * its roster, their players drawn), that frames keep advancing in every tab, that the client
 * netcode stays within its budget of 0.5 ms per frame, that every tab stays in the room, and that
 * no tab logs a console error.
 *
 * Usage, from the repo root, through the lock for headless Chrome jobs:
 *   tools/hifi/ft-lock.sh node tools/net/tabs.mjs [options]           starts a local server
 *   tools/hifi/ft-lock.sh node tools/net/tabs.mjs --server URL [...]   uses a running server
 *
 * The page is a Saltline build (--dist; make one with pnpm --filter @folktown/saltline build)
 * served on 127.0.0.1:--web-port. The game server must allow that Origin: the local server is
 * started with ALLOWED_ORIGINS set to it, and a running server needs
 * ALLOWED_ORIGINS=http://127.0.0.1:9181, or --web-port 4173, which it allows by default.
 *
 * Tab 1 creates a public room (--mode) through the Play Online panel. The other tabs open its
 * invite link (?room=CODE) together and press Join one at a time. Once every tab is in, each
 * holds W (unless --still) and the tool samples every tab once a second for --seconds. Every tab
 * has a browser context of its own (its own local storage and cache), as a player on another
 * machine, so no tab resumes another's seat.
 *
 * Options:
 *   --tabs N            tabs in the room, 2 to 16, default 4
 *   --seconds S         time sampled once every tab is in, default 20
 *   --mode M            tdm (default) or ffa
 *   --dist DIR          the build, default packages/saltline/dist
 *   --web-port N        the page's port, default 9181
 *   --quality Q         the page's ?q= (the game's quality preset); default the game's own
 *   --still             the players stand still
 *   --shots DIR         saves every tab's screenshot at the end, as DIR/tab-N.png
 *   --headful           shows the windows
 *   -v, --verbose       prints the local server's log
 * Local server (the default): the tool starts --bundle with Node on 127.0.0.1:--port and stops it
 * with SIGTERM at the end. Every tab comes from 127.0.0.1, so it raises MAX_JOINS_PER_IP.
 *   --bundle FILE       default packages/server/src/main.ts
 *   --port N            default 9151
 *   --bot-fill N        the server's BOT_FILL, default 0
 * Running server:
 *   --server URL        its ws:// or wss:// URL (alias --url)
 *   --joins-per-ip N    its MAX_JOINS_PER_IP (connections per 10 s), default 10. Every tab comes
 *                       from this machine, so the tool paces the joins under it.
 *
 * Exit 0 when every check passes, 1 when one fails, 2 on a usage error.
 */
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { MAX_PLAYERS } from '../../packages/shared/src/net/index.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const HIFI_DIR = join(ROOT, 'packages/saltline/public/campus/hifi');
const SERVER_MAIN = join(ROOT, 'packages/server/src/main.ts');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WIDTH = 1280;
const HEIGHT = 720;
/** The client netcode's budget, ms per frame. */
const NETCODE_BUDGET_MS = 0.5;
const LOAD_TIMEOUT_MS = 90_000;
const JOIN_TIMEOUT_MS = 30_000;
/** The join limit's window (10 s) plus slack: the joins of a running server are paced to it. */
const JOIN_PACE_MS = 10_250;
const SAMPLE_MS = 1000;
/** A step longer than this between samples is a respawn, not walking. */
const TELEPORT_M = 10;
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ktx2': 'image/ktx2',
  '.glb': 'model/gltf-binary',
};

const USAGE =
  'usage: tools/hifi/ft-lock.sh node tools/net/tabs.mjs [--server URL] [--tabs N] [--seconds S]\n' +
  '         [--mode tdm|ffa] [--dist DIR] [--web-port N] [--quality Q] [--still] [--shots DIR]\n' +
  '         [--headful] [-v]\n' +
  '       local server: [--bundle FILE] [--port N] [--bot-fill N]; running server:\n' +
  '         [--joins-per-ip N]. See the comment at the top of tools/net/tabs.mjs.';

// The page's state in the lobby. The panel's state is idle, connecting, joined or error.
const READY = 'window.__ready === true';
const PANEL_OPEN = `(() => {
  const panel = document.getElementById('net-lobby');
  return !!panel && !panel.hidden && !!panel.closest('.menu');
})()`;
const JOIN_DONE = `(() => {
  const phase = window.__net?.phase;
  return phase === 'joined' || phase === 'closed' ||
    document.getElementById('net-lobby')?.dataset.state === 'error';
})()`;
const NET_STATE = `(() => {
  const net = window.__net;
  const text = (id) => document.getElementById(id)?.textContent.trim() ?? '';
  return {
    phase: net?.phase ?? 'not loaded',
    room: net?.room ?? null,
    id: net?.id ?? -1,
    mode: net?.session?.client?.match?.mode ?? null,
    closeCode: net?.closeCode ?? 0,
    closeReason: net?.closeReason ?? '',
    panel: document.getElementById('net-lobby')?.dataset.state ?? '',
    text: text('net-state') || text('net-name-msg') || text('net-code-msg'),
  };
})()`;
// One sample of a tab in the room.
const SAMPLE = `(() => {
  const net = window.__net;
  const client = net?.session?.client;
  const stats = client?.stats;
  const pos = client?.state?.pos;
  return {
    t: performance.now(),
    frames: window.__frames,
    phase: net?.phase ?? null,
    room: net?.room ?? null,
    id: net?.id ?? -1,
    remotes: net?.remotes ?? 0,
    seats: (client?.roster ?? []).map((e) => e.id),
    netcodeMs: Number.isFinite(stats?.netcodeMsPerFrame) ? stats.netcodeMsPerFrame : null,
    rtt: Number.isFinite(net?.rtt) ? net.rtt : null,
    predictionP99: Number.isFinite(stats?.predictionErrorP99M) ? stats.predictionErrorP99M : null,
    pos: pos ? [pos.x ?? pos[0], pos.z ?? pos[2]] : null,
    hidden: document.hidden,
    screen: document.querySelector('#ui .menu')?.dataset.screen ?? '',
  };
})()`;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const now = () => performance.now();
const secs = (ms) => `${(ms / 1000).toFixed(1)} s`;
const out = (line) => console.log(line);
const rel = (p) => relative(ROOT, p) || '.';

// ---------------------------------------------------------------------------------------------
// Arguments

function usageError(msg) {
  console.error(`tabs: ${msg}\n${USAGE}`);
  process.exit(2);
}

function fatal(msg) {
  console.error(`tabs: ${msg}`);
  process.exitCode = 1;
  throw new Fatal(msg);
}

class Fatal extends Error {}

function parseOptions() {
  let parsed;
  try {
    parsed = parseArgs({
      options: {
        server: { type: 'string' },
        url: { type: 'string' },
        tabs: { type: 'string' },
        seconds: { type: 'string' },
        mode: { type: 'string' },
        dist: { type: 'string' },
        'web-port': { type: 'string' },
        quality: { type: 'string' },
        still: { type: 'boolean' },
        shots: { type: 'string' },
        headful: { type: 'boolean' },
        bundle: { type: 'string' },
        port: { type: 'string' },
        'bot-fill': { type: 'string' },
        'joins-per-ip': { type: 'string' },
        verbose: { type: 'boolean', short: 'v' },
        help: { type: 'boolean', short: 'h' },
      },
      allowPositionals: false,
    });
  } catch (err) {
    usageError(err.message);
  }
  const v = parsed.values;
  if (v.help) {
    console.log(USAGE);
    process.exit(0);
  }
  const num = (name, def, min, max) => {
    const raw = v[name];
    if (raw === undefined) return def;
    const n = Number(raw);
    if (raw.trim() === '' || !Number.isInteger(n)) {
      usageError(`--${name} must be a whole number, not "${raw}"`);
    }
    if (n < min || n > max) usageError(`--${name} must be from ${min} to ${max}`);
    return n;
  };
  if (v.server !== undefined && v.url !== undefined && v.server !== v.url) {
    usageError('--server and --url differ');
  }
  const server = v.server ?? v.url ?? null;
  let url;
  if (server !== null) {
    try {
      url = new URL(server);
    } catch {
      usageError(`--server ${server} is not a URL`);
    }
    if (url.protocol !== 'ws:' && url.protocol !== 'wss:') {
      usageError('--server must be a ws:// or wss:// URL');
    }
    for (const k of ['bundle', 'port', 'bot-fill']) {
      if (v[k] !== undefined) {
        usageError(`--${k} is for the local server; leave it out with --server`);
      }
    }
  } else if (v['joins-per-ip'] !== undefined) {
    usageError('--joins-per-ip describes a running server; use it with --server');
  }
  const port = num('port', 9151, 1, 65535);
  const webPort = num('web-port', 9181, 1, 65535);
  if (server === null && port === webPort) usageError('--port and --web-port are the same');
  const mode = v.mode ?? 'tdm';
  if (mode !== 'tdm' && mode !== 'ffa') usageError('--mode must be tdm or ffa');
  if (v.quality !== undefined && !/^[a-z0-9-]{1,16}$/i.test(v.quality)) {
    usageError('--quality must be a preset name, such as low or high');
  }
  return {
    server,
    url: url ?? new URL(`ws://127.0.0.1:${port}/`),
    tabs: num('tabs', 4, 2, MAX_PLAYERS),
    seconds: num('seconds', 20, 1, 3600),
    mode,
    dist: resolve(process.cwd(), v.dist ?? join(ROOT, 'packages/saltline/dist')),
    webPort,
    quality: v.quality ?? null,
    still: v.still === true,
    shots: v.shots === undefined ? null : resolve(process.cwd(), v.shots),
    headful: v.headful === true || !!process.env.HEADFUL,
    bundle: v.bundle === undefined ? SERVER_MAIN : resolve(process.cwd(), v.bundle),
    port,
    botFill: num('bot-fill', 0, 0, MAX_PLAYERS),
    joinsPerIp: num('joins-per-ip', 10, 1, 10_000),
    verbose: v.verbose === true,
  };
}

// ---------------------------------------------------------------------------------------------
// The game server, the page server and Chrome

function portFree(port) {
  return new Promise((done) => {
    const s = createServer();
    s.once('error', () => done(false));
    s.listen(port, '127.0.0.1', () => s.close(() => done(true)));
  });
}

/** GET /healthz of the game server at `url` (ws or wss). */
async function healthy(url) {
  const u = new URL('/healthz', url);
  u.protocol = url.protocol === 'wss:' ? 'https:' : 'http:';
  try {
    const res = await fetch(u, { signal: AbortSignal.timeout(5000) });
    const body = await res.json().catch(() => null);
    return { ok: res.status === 200 && body?.ok === true, status: res.status };
  } catch (err) {
    return { ok: false, status: 0, error: err.cause?.code ?? err.message };
  }
}

/**
 * The collision the local server loads: the build's own copy when it has one, so the server's
 * world hash matches the page's even when the build is older than the sources (a mismatch is
 * refused with 4003), else the sources'.
 */
function collisionDir(dist) {
  const own = join(dist, 'campus/hifi');
  return existsSync(join(own, 'collision.json')) ? own : HIFI_DIR;
}

async function startLocal(opt, origin) {
  if (!existsSync(opt.bundle)) usageError(`no server at ${opt.bundle}`);
  if (!(await portFree(opt.port))) fatal(`port ${opt.port} is in use`);
  const env = {
    PATH: process.env.PATH ?? '',
    HOME: process.env.HOME ?? '',
    HOST: '127.0.0.1',
    SERVER_PORT: String(opt.port),
    ALLOWED_ORIGINS: origin,
    BOT_FILL: String(opt.botFill),
    COLLISION_DIR: collisionDir(opt.dist),
    MAX_JOINS_PER_IP: '1000',
    // No state file: the drain at the end must not leave rooms behind for the next run.
    STATE_FILE: '',
  };
  const child = spawn(process.execPath, [opt.bundle], {
    cwd: ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const local = { child, errors: [], tail: [], exit: null };
  let partial = '';
  const onData = (chunk) => {
    const lines = (partial + chunk.toString()).split('\n');
    partial = lines.pop() ?? '';
    for (const line of lines) {
      if (/^\S+ ERROR /.test(line)) local.errors.push(line);
      local.tail.push(line);
      if (local.tail.length > 40) local.tail.shift();
      if (opt.verbose) out(`    [server] ${line}`);
    }
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  local.exit = new Promise((done) => {
    child.on('exit', (code, signal) => done({ code, signal }));
  });
  child.on('error', (err) => local.tail.push(`spawn failed: ${err.message}`));
  const until = now() + 15_000;
  for (;;) {
    const h = await healthy(opt.url);
    if (h.ok) return local;
    if (child.exitCode !== null || child.signalCode !== null || now() > until) {
      child.kill('SIGKILL');
      fatal(
        `the server did not come up (${h.status || h.error}); its output:\n` +
          local.tail.join('\n'),
      );
    }
    await sleep(200);
  }
}

/** Stops the local server: SIGTERM, then SIGKILL after 7 s. */
async function stopLocal(local) {
  const child = local.child;
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  const res = await Promise.race([local.exit, sleep(7000).then(() => null)]);
  if (res !== null) return res;
  child.kill('SIGKILL');
  return local.exit;
}

/** Serves the build on 127.0.0.1:port, so the pages have a fixed Origin the server allows. */
async function serve(dist, port) {
  const server = createServer((req, res) => {
    let path;
    try {
      path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    const file = resolve(dist, `.${path.endsWith('/') ? `${path}index.html` : path}`);
    const inside = relative(dist, file);
    if (inside.startsWith('..') || isAbsolute(inside)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = readFileSync(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  try {
    await new Promise((ok, fail) => {
      server.once('error', fail);
      server.listen(port, '127.0.0.1', ok);
    });
  } catch (err) {
    fatal(`can't serve the build on 127.0.0.1:${port} (${err.code ?? err.message})`);
  }
  return server;
}

/** A DevTools connection: send, ev (by value), the page's console errors, close. */
async function cdp(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, fail) => {
    ws.onopen = ok;
    ws.onerror = () => fail(new Error(`can't reach DevTools at ${url}`));
  });
  let id = 0;
  const pending = new Map();
  const logs = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      pending.get(d.id)(d);
      pending.delete(d.id);
    }
    if (d.method === 'Runtime.exceptionThrown') {
      const x = d.params.exceptionDetails;
      logs.push(x.exception?.description ?? x.text);
    }
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
      logs.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
    }
  };
  const send = (method, params = {}) =>
    new Promise((ok, fail) => {
      const n = ++id;
      const timer = setTimeout(() => {
        pending.delete(n);
        fail(new Error(`CDP ${method} timed out`));
      }, 60_000);
      pending.set(n, (d) => {
        clearTimeout(timer);
        if (d.error) fail(new Error(`${method}: ${d.error.message}`));
        else ok(d.result);
      });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  /** Evaluates in the page; with `gesture`, as if from a click (pointer lock, audio). */
  const ev = async (expression, gesture = false) => {
    const r = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      userGesture: gesture,
    });
    if (r.exceptionDetails) {
      const x = r.exceptionDetails;
      throw new Error(x.exception?.description ?? x.text);
    }
    return r.result.value;
  };
  return { send, ev, logs, close: () => ws.close() };
}

async function launchChrome(headful) {
  const prof = mkdtempSync(join(tmpdir(), 'ft-tabs-'));
  const child = spawn(
    CHROME,
    [
      ...(headful ? [] : ['--headless=new']),
      '--use-angle=metal',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--hide-scrollbars',
      '--autoplay-policy=no-user-gesture-required',
      // Every tab is its own window and must keep drawing as if in front.
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      `--window-size=${WIDTH},${HEIGHT}`,
      '--force-device-scale-factor=1',
      '--remote-debugging-port=0',
      `--user-data-dir=${prof}`,
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  const chrome = { child, prof, port: 0, browser: null };
  for (let i = 0; i < 80 && !chrome.port; i++) {
    await sleep(250);
    try {
      chrome.port = Number(readFileSync(join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0]);
    } catch {}
  }
  if (!chrome.port) return chrome;
  // DevTools may not answer the moment the port file is written: retry for up to 10 s. Without a
  // browser connection the caller stops the run (and cleanup stops this Chrome).
  for (let i = 0; i < 40 && !chrome.browser; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${chrome.port}/json/version`, {
        signal: AbortSignal.timeout(2000),
      });
      chrome.browser = await cdp((await res.json()).webSocketDebuggerUrl);
    } catch {
      await sleep(250);
    }
  }
  return chrome;
}

async function stopChrome(chrome) {
  try {
    chrome.browser?.close();
  } catch {}
  const child = chrome.child;
  if (child.exitCode === null && child.signalCode === null) {
    const exited = new Promise((done) => child.once('exit', done));
    child.kill();
    if ((await Promise.race([exited.then(() => true), sleep(3000).then(() => false)])) === false) {
      child.kill('SIGKILL');
      await exited;
    }
  }
  try {
    rmSync(chrome.prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch (err) {
    out(`left Chrome's profile behind: ${chrome.prof} (${err?.code ?? err?.message ?? err})`);
  }
}

// ---------------------------------------------------------------------------------------------
// Tabs

/**
 * Opens a tab in a window of its own (so it keeps drawing) and in a browser context of its own, as
 * a player on another machine. Tabs of one context share local storage, where the game files each
 * room's resume token, so a second tab of the context that joins the room by its code would take
 * the first one's seat over (4001).
 */
async function openTab(chrome, url, index) {
  const { browserContextId } = await chrome.browser.send('Target.createBrowserContext');
  const { targetId } = await chrome.browser.send('Target.createTarget', {
    url: 'about:blank',
    newWindow: true,
    width: WIDTH,
    height: HEIGHT,
    browserContextId,
  });
  const tab = await cdp(`ws://127.0.0.1:${chrome.port}/devtools/page/${targetId}`);
  Object.assign(tab, { index, name: `Tab ${index}`, targetId, loadMs: null, joinMs: null });
  await tab.send('Runtime.enable');
  await tab.send('Page.enable');
  await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  tab.openedAt = now();
  await tab.send('Page.navigate', { url });
  return tab;
}

async function until(tab, expression, ms) {
  const end = now() + ms;
  for (;;) {
    const v = await tab.ev(expression).catch(() => null);
    if (v || now() > end) return v;
    await sleep(250);
  }
}

/** Waits for the game to be ready; records the load time. */
async function load(tab) {
  if (await until(tab, READY, LOAD_TIMEOUT_MS)) tab.loadMs = now() - tab.openedAt;
  return tab.loadMs !== null;
}

async function typeName(tab) {
  await tab.ev(`(() => {
    const input = document.getElementById('net-name');
    input.focus();
    input.select();
    return 1;
  })()`);
  await tab.send('Input.insertText', { text: tab.name });
}

/** Waits for the join to finish, either way, and returns the tab's state. */
async function joined(tab, startedAt) {
  await until(tab, JOIN_DONE, JOIN_TIMEOUT_MS);
  const state = await tab.ev(NET_STATE);
  if (state.phase === 'joined') tab.joinMs = now() - startedAt;
  return state;
}

/** Creates a public room through the Play Online panel. */
async function createRoom(tab, mode) {
  if (!(await until(tab, `!!document.querySelector('.menu #net-open')`, 10_000))) {
    return { phase: 'not loaded', text: 'no Online button on the title screen' };
  }
  await tab.ev(`document.querySelector('.menu #net-open').click()`, true);
  if (!(await until(tab, PANEL_OPEN, 10_000))) {
    return { phase: 'not loaded', text: 'the Play Online panel did not open' };
  }
  await typeName(tab);
  const startedAt = now();
  await tab.ev(
    `(() => {
      document.getElementById('net-public').click();
      document.querySelector('#net-cmode [data-mode="${mode}"]').click();
      document.getElementById('net-create').click();
      return 1;
    })()`,
    true,
  );
  return joined(tab, startedAt);
}

/** Joins the room in the tab's ?room= through the Play Online panel, which opens on its own. */
async function joinByLink(tab) {
  if (!(await until(tab, PANEL_OPEN, 10_000))) {
    return { phase: 'not loaded', text: 'the Play Online panel did not open' };
  }
  await typeName(tab);
  const startedAt = now();
  await tab.ev(`document.getElementById('net-join').click()`, true);
  return joined(tab, startedAt);
}

/**
 * Holds ('keydown') or releases ('keyup') W in a tab, as an event in the page.
 * Input.dispatchKeyEvent would focus the tab's window, and the tab holding the pointer lock loses
 * it, and pauses, whenever another window takes focus.
 */
const key = (tab, type) =>
  tab.ev(`window.dispatchEvent(new KeyboardEvent('${type}', { code: 'KeyW', key: 'w' })), 1`);

/** The online state in a line, for failures. */
function describe(state) {
  const parts = [state.text || `phase ${state.phase}`];
  if (state.closeCode) {
    parts.push(`close ${state.closeCode}${state.closeReason ? ` ${state.closeReason}` : ''}`);
  }
  return parts.join(', ');
}

// ---------------------------------------------------------------------------------------------
// Checks and the report

const checks = [];
function check(label, ok, got, want, detail = '') {
  checks.push({ label, ok, got: String(got), want: String(want), detail });
}

function report() {
  const w1 = Math.max(...checks.map((c) => c.label.length));
  const w2 = Math.max(...checks.map((c) => c.got.length));
  const w3 = Math.max(...checks.map((c) => c.want.length));
  out('results:');
  for (const c of checks) {
    const cells = [c.label.padEnd(w1), c.got.padEnd(w2), c.want.padEnd(w3)];
    const row = `  ${c.ok ? 'PASS' : 'FAIL'}  ${cells.join('  ')}`;
    out(`${row}  ${c.detail}`.trimEnd());
  }
}

/** Per-tab figures from its samples. */
function summarize(tab, rows) {
  const fps = [];
  let stalls = 0;
  let moved = 0;
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1];
    const b = rows[i];
    if (typeof a.frames !== 'number' || typeof b.frames !== 'number') continue;
    if (b.frames <= a.frames) stalls++;
    fps.push(((b.frames - a.frames) * 1000) / Math.max(1, b.t - a.t));
    if (a.pos && b.pos) {
      const step = Math.hypot(b.pos[0] - a.pos[0], b.pos[1] - a.pos[1]);
      if (step < TELEPORT_M) moved += step;
    }
  }
  const net = rows.map((r) => r.netcodeMs).filter((v) => v !== null);
  const rtt = rows.map((r) => r.rtt).filter((v) => v !== null);
  const remotes = rows.map((r) => r.remotes);
  const last = rows.at(-1) ?? {};
  return {
    name: tab.name,
    id: last.id ?? -1,
    fps: fps.length ? mean(fps) : 0,
    minFps: fps.length ? Math.min(...fps) : 0,
    stalls,
    netMean: net.length ? mean(net) : null,
    netMax: net.length ? Math.max(...net) : null,
    rtt: rtt.length ? mean(rtt) : null,
    remotesMin: remotes.length ? Math.min(...remotes) : 0,
    remotesMax: remotes.length ? Math.max(...remotes) : 0,
    seats: last.seats ?? [],
    moved,
    predictionP99: last.predictionP99 ?? null,
    hidden: rows.some((r) => r.hidden),
    paused: rows.filter((r) => r.screen === 'paused').length,
    left: rows.filter((r) => r.phase !== 'joined').length,
  };
}

function mean(xs) {
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}

function table(sums) {
  const head = ['tab', 'id', 'fps (min)', 'netcode ms mean/max', 'rtt ms', 'remotes', 'moved m'];
  const rows = sums.map((s) => [
    s.name,
    String(s.id),
    `${s.fps.toFixed(1)} (${s.minFps.toFixed(1)})`,
    s.netMean === null ? '-' : `${s.netMean.toFixed(3)} / ${s.netMax.toFixed(3)}`,
    s.rtt === null ? '-' : s.rtt.toFixed(1),
    s.remotesMin === s.remotesMax ? String(s.remotesMin) : `${s.remotesMin}-${s.remotesMax}`,
    s.moved.toFixed(1),
  ]);
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const line = (cells) => `  ${cells.map((c, i) => c.padEnd(widths[i])).join('  ')}`.trimEnd();
  out('per tab:');
  out(line(head));
  for (const r of rows) out(line(r));
}

// ---------------------------------------------------------------------------------------------
// The run

const opt = parseOptions();
const origin = `http://127.0.0.1:${opt.webPort}`;
const state = { local: null, web: null, chrome: null, tabs: [], cleaned: false };

/**
 * Stops what the run started, the game server first (it holds the port). No step throws, so the
 * report still prints. Returns the server's exit, null without a local server.
 */
async function cleanup() {
  if (state.cleaned) return null;
  state.cleaned = true;
  let exit = null;
  try {
    if (state.local) exit = await stopLocal(state.local);
  } catch {}
  for (const t of state.tabs) {
    try {
      t.close();
    } catch {}
  }
  try {
    if (state.chrome) await stopChrome(state.chrome);
  } catch {}
  try {
    state.web?.closeAllConnections();
    state.web?.close();
  } catch {}
  return exit;
}

process.once('SIGINT', () => {
  cleanup().finally(() => process.exit(130));
});
process.once('SIGTERM', () => {
  cleanup().finally(() => process.exit(143));
});
// However the process ends, no child outlives it (a cleanup that never ran or never finished).
process.on('exit', () => {
  for (const child of [state.local?.child, state.chrome?.child]) {
    if (child && child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  }
});

async function run() {
  if (!existsSync(join(opt.dist, 'index.html'))) {
    fatal(
      `no build in ${rel(opt.dist)}: run pnpm --filter @folktown/saltline build, or pass --dist`,
    );
  }
  const built = statSync(join(opt.dist, 'index.html')).mtime;
  out(
    `tabs: ${opt.tabs} tabs in one ${opt.mode} room, ${opt.seconds} s sampled, ` +
      `players ${opt.still ? 'standing still' : 'walking'}`,
  );
  if (opt.server) {
    const h = await healthy(opt.url);
    if (!h.ok) fatal(`${opt.url.href} is not healthy (/healthz: ${h.status || h.error})`);
    out(`  server: ${opt.url.href}; it must allow Origin ${origin}`);
  } else {
    state.local = await startLocal(opt, origin);
    out(`  server: local ${rel(opt.bundle)} on ${opt.url.href}, bot fill ${opt.botFill}`);
  }
  state.web = await serve(opt.dist, opt.webPort);
  const stamp = built.toTimeString().slice(0, 5);
  out(`  page: ${rel(opt.dist)} (built ${built.toDateString().slice(4)} ${stamp}) on ${origin}/`);

  state.chrome = await launchChrome(opt.headful);
  if (!state.chrome.browser) fatal('chrome did not start');
  const q = opt.quality ? `&q=${opt.quality}` : '';
  const base = `${origin}/index.html?server=${encodeURIComponent(opt.url.href)}${q}`;

  // Tab 1 opens the room.
  const first = await openTab(state.chrome, base, 1);
  state.tabs.push(first);
  if (!(await load(first))) {
    check('pages loaded', false, '0/1', 'all', `tab 1 not ready after ${secs(LOAD_TIMEOUT_MS)}`);
    return;
  }
  const made = await createRoom(first, opt.mode);
  if (made.phase !== 'joined') {
    check('in one room', false, 'none', 'all', `tab 1 couldn't create a room: ${describe(made)}`);
    if (made.closeCode === 1006 || made.closeCode === 0) {
      out(
        `  hint: if the server refused this page's Origin, start it with ` +
          `ALLOWED_ORIGINS=${origin}, or pass --web-port 4173 (allowed by default)`,
      );
    }
    return;
  }
  const code = made.room;
  out(
    `  tab 1 loaded in ${secs(first.loadMs)} and created room ${code} (${made.mode ?? opt.mode}) ` +
      `in ${secs(first.joinMs)}`,
  );

  // The others open its invite link together, then join one at a time.
  const openedAt = now();
  for (let i = 2; i <= opt.tabs; i++) {
    state.tabs.push(await openTab(state.chrome, `${base}&room=${code}`, i));
  }
  const rest = state.tabs.slice(1);
  const loaded = await Promise.all(rest.map(load));
  const ready = 1 + loaded.filter(Boolean).length;
  const slowest = Math.max(...state.tabs.map((t) => t.loadMs ?? LOAD_TIMEOUT_MS));
  check(
    'pages loaded',
    ready === opt.tabs,
    `${ready}/${opt.tabs}`,
    'all',
    `slowest ${secs(slowest)}`,
  );
  const joinAt = [now()];
  const states = [made];
  for (const tab of rest) {
    if (tab.loadMs === null) {
      states.push({ phase: 'not loaded', text: 'not ready' });
      continue;
    }
    // Every tab comes from this machine's one address: stay under the server's join limit.
    if (opt.server && joinAt.length >= opt.joinsPerIp) {
      const wait = joinAt[joinAt.length - opt.joinsPerIp] + JOIN_PACE_MS - now();
      if (wait > 0) await sleep(wait);
    }
    joinAt.push(now());
    states.push(await joinByLink(tab));
  }
  const inRoom = states.filter((s) => s.phase === 'joined' && s.room === code).length;
  const misses = states
    .map((s, i) => (s.phase === 'joined' && s.room === code ? '' : `tab ${i + 1}: ${describe(s)}`))
    .filter(Boolean);
  check(
    'in one room',
    inRoom === opt.tabs,
    `${inRoom}/${opt.tabs}`,
    'all',
    misses.length
      ? misses.slice(0, 3).join('; ')
      : `room ${code}; all in after ${secs(now() - openedAt)}`,
  );
  out(
    `  tabs 2-${opt.tabs} loaded in ${secs(slowest)}; all ${inRoom === opt.tabs ? 'in' : 'tried'}`,
  );
  if (inRoom === 0) return;

  // Play and sample.
  const tabs = state.tabs;
  if (!opt.still) for (const t of tabs) await key(t, 'keydown').catch(() => {});
  const samples = tabs.map(() => []);
  const start = now();
  for (let s = 0; s <= opt.seconds; s++) {
    const due = start + s * SAMPLE_MS;
    if (due > now()) await sleep(due - now());
    const rows = await Promise.all(
      tabs.map((t) => t.ev(SAMPLE).catch((err) => ({ phase: `error: ${err.message}` }))),
    );
    rows.forEach((r, i) => {
      samples[i].push(r);
    });
  }
  if (!opt.still) for (const t of tabs) await key(t, 'keyup').catch(() => {});
  if (opt.shots) {
    mkdirSync(opt.shots, { recursive: true });
    for (const t of tabs) {
      const png = await t.send('Page.captureScreenshot', { format: 'png' }).catch(() => null);
      if (png)
        writeFileSync(join(opt.shots, `tab-${t.index}.png`), Buffer.from(png.data, 'base64'));
    }
    out(`  screenshots: ${rel(opt.shots)}/tab-1..${tabs.length}.png`);
  }

  const sums = tabs.map((t, i) => summarize(t, samples[i]));
  table(sums);
  const ids = sums.map((s) => s.id);
  const blind = sums
    .map((s, i) => {
      const others = ids.filter((_, j) => j !== i);
      const missing = others.filter((id) => !s.seats.includes(id));
      if (missing.length) return `${s.name} lacks seats ${missing.join(',')}`;
      if (s.remotesMax < opt.tabs - 1) return `${s.name} drew at most ${s.remotesMax}`;
      return '';
    })
    .filter(Boolean);
  check(
    'sees the others',
    blind.length === 0,
    `${opt.tabs - blind.length}/${opt.tabs}`,
    'all',
    blind.length ? blind.slice(0, 3).join('; ') : `every roster has all ${opt.tabs}`,
  );
  const stalled = sums.filter((s) => s.stalls > 0 || s.fps === 0);
  const minFps = Math.min(...sums.map((s) => s.minFps));
  check(
    'frames advance',
    stalled.length === 0,
    stalled.length ? stalled.map((s) => s.name).join(', ') : `${minFps.toFixed(1)} fps`,
    'every second',
    stalled.length ? 'stalled' : 'slowest second of any tab',
  );
  const measured = sums.filter((s) => s.netMean !== null);
  const worst = measured.length ? Math.max(...measured.map((s) => s.netMean)) : null;
  const peak = measured.length ? Math.max(...measured.map((s) => s.netMax)) : null;
  check(
    'netcode per frame',
    measured.length === opt.tabs && worst <= NETCODE_BUDGET_MS,
    worst === null ? 'not measured' : `${worst.toFixed(3)} ms`,
    `≤ ${NETCODE_BUDGET_MS} ms`,
    measured.length === opt.tabs
      ? `worst tab's mean; highest reading ${peak.toFixed(3)} ms`
      : `${opt.tabs - measured.length} tabs without stats`,
  );
  const paused = sums.filter((s) => s.paused > 0);
  check(
    'not paused',
    paused.length === 0,
    paused.length ? paused.map((s) => s.name).join(', ') : `${opt.tabs}/${opt.tabs}`,
    'all',
    paused.length ? 'the pause screen came up' : '',
  );
  const left = sums.filter((s) => s.left > 0);
  check(
    'stayed in the room',
    left.length === 0,
    left.length ? left.map((s) => s.name).join(', ') : `${opt.tabs}/${opt.tabs}`,
    'all',
    sums.some((s) => s.hidden) ? 'a tab reported itself hidden' : '',
  );
  const p99 = sums.map((s) => s.predictionP99).filter((v) => v !== null);
  const p99Text = p99.length ? `${Math.max(...p99).toFixed(3)} m at most` : 'unknown';
  out(
    `  prediction error p99 ${p99Text}; ` +
      `rtt ${sums[0].rtt === null ? 'unknown' : `${sums[0].rtt.toFixed(1)} ms`} in tab 1`,
  );
}

let errors = [];
let exit = null;
try {
  await run();
} catch (err) {
  if (!(err instanceof Fatal))
    check('ran to the end', false, 'no', 'yes', String(err?.stack ?? err));
} finally {
  errors = state.tabs.flatMap((t) => t.logs.map((l) => `${t.name}: ${l}`));
  exit = await cleanup();
}
if (state.tabs.length) {
  check('no console errors', errors.length === 0, errors.length, 0, errors.slice(0, 3).join(' | '));
}
if (state.local) {
  const errs = state.local.errors;
  check('server ERROR lines', errs.length === 0, errs.length, 0, errs.slice(0, 2).join(' | '));
  check('server exit', exit?.code === 0, exit?.code ?? exit?.signal, 0, 'after SIGTERM');
}
if (checks.length) report();
const failed = checks.some((c) => !c.ok);
out(failed || process.exitCode === 1 ? 'FAIL' : 'PASS');
process.exitCode = failed || process.exitCode === 1 ? 1 : 0;
