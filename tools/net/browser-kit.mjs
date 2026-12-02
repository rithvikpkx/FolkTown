/**
 * Shared plumbing for the browser tools in tools/net (client-perf.mjs, browser-checks.mjs,
 * restart-check.mjs): a local game server in a child process, a static server for a Saltline
 * build, headless Chrome, a small DevTools client and the clean-up for a run cut short (`onExit`).
 *
 * The game server child is this file run with --serve-game (startGame spawns it): the server's own
 * modules wired as main.ts wires them, with rules that keep one match live (a short warm-up, no
 * score limit, a 15-minute clock), every match optionally pinned to one arena. Its environment:
 * the server's own keys (SERVER_PORT, HOST, BOT_FILL, ALLOWED_ORIGINS, DEFAULT_MODE; STATE_FILE
 * empty, so no run restores another's rooms) plus GAME_ARENA (the pinned arena id, or empty) and
 * GAME_WARMUP_S.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const WIDTH = 1280;
export const HEIGHT = 720;
/** The game server's warm-up phase, s, unless startGame is given another. */
export const WARMUP_S = 3;
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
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

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const note = (s) => process.stderr.write(`${s}\n`);

// ---------------------------------------------------------------------------------------------
// The game server (child process): main.ts's wiring with rules that keep one match live

async function serveGame() {
  const at = (p) => import(pathToFileURL(join(ROOT, p)).href);
  const { fillBots } = await at('packages/server/src/bots.ts');
  const { loadConfig } = await at('packages/server/src/config.ts');
  const { createLogger } = await at('packages/server/src/log.ts');
  const { createRoomFactory } = await at('packages/server/src/room.ts');
  const { startServer } = await at('packages/server/src/server.ts');
  const { loadCollisionWorld } = await at('packages/server/src/world.ts');
  const { createMatchRules } = await at('packages/sim/src/saltline/index.ts');

  const log = createLogger();
  const config = loadConfig(process.env, join(ROOT, 'packages/server'));
  const world = loadCollisionWorld(config.collisionDir);
  const pin = process.env.GAME_ARENA ?? '';
  if (pin) {
    const arenas = world.level.arenas;
    if (!arenas.some((a) => a.usable && a.id === pin)) {
      const ids = arenas.filter((a) => a.usable).map((a) => a.id);
      throw new Error(`arena "${pin}" is not a usable arena; usable: ${ids.join(', ')}`);
    }
    for (const a of arenas) a.usable = a.id === pin;
  }
  const rules = Object.freeze({
    ...createMatchRules(),
    warmup: Number(process.env.GAME_WARMUP_S ?? WARMUP_S),
    timeLimit: 900,
    ffaScoreLimit: 65_535,
    tdmScoreLimit: 65_535,
  });
  const server = await startServer(config, log, {
    roomFactory: createRoomFactory({ world, fillBots, rules }),
    worldHash: world.hash,
    stateFile: null,
  });
  log.info(
    `local game server on ${config.host}:${config.port}: ${config.defaultMode}, ` +
      `bot fill ${config.botFill}, arena ${pin || 'any'}, warm-up ${rules.warmup} s`,
  );
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    setTimeout(() => process.exit(0), 5000).unref();
    try {
      await server.drain();
    } catch {}
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  // stdin closes when the parent exits, however it exits (SIGKILL too): drain then as well, so no
  // server is left holding the port.
  createInterface({ input: process.stdin, terminal: false })
    .on('line', (l) => {
      if (l.trim() === 'drain') stop();
    })
    .on('close', stop);
}

/**
 * Starts the game server child on 127.0.0.1.
 *
 * @param {{ gamePort: number, webPort: number, players: number, mode: string, arena: string,
 *   warmup?: number, env?: Record<string, string> }} o  players: the bot fill (seats wanted, people
 *   included); env: more server settings (MAX_JOINS_PER_IP, …)
 * @param {import('node:child_process').ChildProcess[]} kids  the child is added, to be killed on
 *   exit
 */
export function startGame(o, kids) {
  const spawnedAt = Date.now();
  const child = spawn(process.execPath, [SELF, '--serve-game'], {
    cwd: ROOT,
    env: {
      ...process.env,
      ...o.env,
      SERVER_PORT: String(o.gamePort),
      HOST: '127.0.0.1',
      BOT_FILL: String(o.players),
      ALLOWED_ORIGINS: `http://127.0.0.1:${o.webPort}`,
      // No state file: a run must not save its rooms for the next one to restore.
      STATE_FILE: '',
      DEFAULT_MODE: o.mode,
      GAME_ARENA: o.arena,
      GAME_WARMUP_S: String(o.warmup ?? WARMUP_S),
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  kids.push(child);
  const log = [];
  // Set by the child's "local game server on" line, which serveGame logs once it listens.
  let up = false;
  for (const s of [child.stdout, child.stderr]) {
    createInterface({ input: s, terminal: false }).on('line', (l) => {
      if (!l.trim()) return;
      if (l.includes('local game server on ')) up = true;
      log.push(l);
      if (log.length > 300) log.splice(0, log.length - 300);
    });
  }
  let exited = null;
  child.on('exit', (code, signal) => {
    exited = { code, signal };
  });
  return {
    log,
    exited: () => exited,
    /**
     * Resolves true once this child serves: it has logged that it listens, and the server that
     * answers /healthz started after the spawn (its startedAt), so a server another run left on
     * the port doesn't count. False if the child exits first (as it does when the port is in
     * use) or `ms` pass.
     */
    async healthy(ms = 30_000) {
      const end = Date.now() + ms;
      while (Date.now() < end && !exited) {
        await sleep(250);
        if (!up) continue;
        try {
          const res = await fetch(`http://127.0.0.1:${o.gamePort}/healthz`, {
            signal: AbortSignal.timeout(2000),
          });
          const body = await res.json().catch(() => null);
          if (res.ok && body?.startedAt >= spawnedAt) return true;
        } catch {}
      }
      return false;
    },
    /** Why the child isn't serving, for an error: a port in use, else its last log lines. */
    failure() {
      if (log.some((l) => l.includes('EADDRINUSE'))) {
        return `port ${o.gamePort} is in use (a game server left by another run?)`;
      }
      return log.slice(-8).join(' | ') || 'no output';
    },
    async stop() {
      if (exited) return;
      try {
        child.stdin.write('drain\n');
      } catch {}
      for (let i = 0; i < 30 && !exited; i++) await sleep(200);
      if (!exited) child.kill('SIGKILL');
    },
  };
}

// ---------------------------------------------------------------------------------------------
// The page server and Chrome

/**
 * Serves `dist` on 127.0.0.1:`port`. With `isolate`, cross-origin isolation gives
 * performance.now() 5 µs steps instead of 100 µs.
 */
export function servePage(dist, port, isolate) {
  const extra = isolate
    ? {
        'cross-origin-opener-policy': 'same-origin',
        'cross-origin-embedder-policy': 'credentialless',
      }
    : {};
  const server = createServer((req, res) => {
    const raw = normalize(new URL(req.url, 'http://x').pathname).replace(/^(\.\.[/\\])+/, '');
    const p = raw === '/' ? '/index.html' : raw;
    try {
      const body = readFileSync(join(dist, p));
      res.writeHead(200, {
        'content-type': TYPES[extname(p)] ?? 'application/octet-stream',
        ...extra,
      });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () => ok(server));
  });
}

/**
 * A DevTools client. `ev` evaluates an expression and returns its value; `on(method, fn)` calls
 * `fn(params)` for each event; `logs` collects the page's exceptions and console errors.
 */
export async function cdp(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, fail) => {
    ws.onopen = ok;
    ws.onerror = fail;
  });
  let id = 0;
  const pending = new Map();
  const handlers = new Map();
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
    if (d.method) for (const fn of handlers.get(d.method) ?? []) fn(d.params);
  };
  // Calls still waiting when the connection closes fail at once, not after their timeout.
  const closed = { message: 'DevTools connection closed' };
  ws.onclose = () => {
    for (const fn of pending.values()) fn({ error: closed });
    pending.clear();
  };
  const send = (method, params = {}) =>
    new Promise((ok, fail) => {
      if (ws.readyState > WebSocket.OPEN) {
        fail(new Error(`${method}: ${closed.message}`));
        return;
      }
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
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) {
      const x = r.exceptionDetails;
      throw new Error(x.exception?.description ?? x.text);
    }
    return r.result.value;
  };
  const on = (method, fn) => {
    if (!handlers.has(method)) handlers.set(method, []);
    handlers.get(method).push(fn);
  };
  return { send, ev, on, logs, close: () => ws.close() };
}

/** Polls `expression` in the tab until it is truthy (returns its value) or `ms` pass (null). */
export async function until(tab, expression, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const v = await tab.ev(expression);
      if (v) return v;
    } catch {}
    await sleep(250);
  }
  return null;
}

/**
 * Starts Chrome (headless unless `o.headful`; ANGLE on Metal; 1280 × 720) with the profile `prof`.
 * `open(url)` opens a tab in a window of its own (so each tab keeps drawing) and in a browser
 * context of its own, as a player on another machine: tabs of one context share local storage,
 * where the game files each room's resume token, so a second tab of a context that joins the
 * room by its code takes the first one's seat over. `open(url, { context: tab.context })` opens
 * one beside `tab` (a second tab of the same browser). The tab's `target` is its target id and
 * `context` its browser context id.
 *
 * @param {{ headful?: boolean, uncapped?: boolean }} o
 */
export async function launchChrome(o, prof, kids) {
  const chrome = spawn(
    CHROME,
    [
      ...(o.headful ? [] : ['--headless=new']),
      '--use-angle=metal',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--enable-precise-memory-info',
      ...(o.uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
      '--hide-scrollbars',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      `--window-size=${WIDTH},${HEIGHT}`,
      '--force-device-scale-factor=1',
      '--remote-debugging-port=0',
      `--user-data-dir=${prof}`,
      '--no-first-run',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  kids.push(chrome);
  let port = 0;
  for (let i = 0; i < 80 && !port; i++) {
    await sleep(250);
    try {
      port = Number(readFileSync(join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0]);
    } catch {}
  }
  if (!port) throw new Error('chrome did not start');
  let version;
  for (let i = 0; i < 40 && !version; i++) {
    try {
      version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    } catch {
      await sleep(250);
    }
  }
  if (!version) throw new Error('chrome did not open DevTools');
  const browser = await cdp(version.webSocketDebuggerUrl);
  return {
    chrome,
    browser,
    /**
     * @param {string} url
     * @param {{ context?: string }} [options]
     */
    async open(url, options = {}) {
      const browserContextId =
        options.context ?? (await browser.send('Target.createBrowserContext')).browserContextId;
      const { targetId } = await browser.send('Target.createTarget', {
        url: 'about:blank',
        newWindow: true,
        width: WIDTH,
        height: HEIGHT,
        browserContextId,
      });
      const tab = await cdp(`ws://127.0.0.1:${port}/devtools/page/${targetId}`);
      tab.target = targetId;
      tab.context = browserContextId;
      await tab.send('Runtime.enable');
      await tab.send('Page.enable');
      await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
      await tab.send('Page.navigate', { url });
      return tab;
    },
  };
}

/** Saves a PNG of the tab to `dir/name`; returns the path. */
export async function shot(tab, dir, name) {
  mkdirSync(dir, { recursive: true });
  const png = await tab.send('Page.captureScreenshot', { format: 'png' });
  const file = join(dir, name);
  writeFileSync(file, Buffer.from(png.data, 'base64'));
  return file;
}

/**
 * Closes the Chrome that `launchChrome` started (DevTools' Browser.close; SIGKILL if it hasn't
 * exited 3 s later) and removes its profile `prof`, retrying while Chrome's helpers still write
 * to it. Never throws; false if the profile is left behind. Either argument may be null.
 */
export async function stopChrome(launch, prof) {
  const chrome = launch?.chrome;
  if (chrome && chrome.exitCode === null && chrome.signalCode === null) {
    const exited = new Promise((ok) => chrome.once('exit', () => ok(true)));
    await Promise.race([launch.browser.send('Browser.close').catch(() => {}), sleep(2000)]);
    if (!(await Promise.race([exited, sleep(3000)]))) {
      chrome.kill('SIGKILL');
      await Promise.race([exited, sleep(2000)]);
    }
  }
  try {
    launch?.browser.close();
  } catch {}
  if (!prof) return true;
  try {
    rmSync(prof, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------------------------
// A run cut short

/**
 * Cleans up however the process ends, for a run's `finally` that never gets to: when it exits,
 * the children still running (Chrome, the game server) get SIGKILL and the dirs (temporary
 * profiles) are removed. On SIGINT, SIGTERM or SIGHUP it kills the children, waits up to 2 s for
 * them to go (Chrome's helpers stop writing to its profile) and exits 130, 143 or 129; a second
 * signal ends the process at once. Both lists are read then, so the caller can add to them later.
 *
 * @param {import('node:child_process').ChildProcess[]} kids
 * @param {string[]} dirs
 */
export function onExit(kids, dirs) {
  const live = () => kids.filter((k) => k.exitCode === null && k.signalCode === null);
  const kill = () => {
    for (const k of live()) {
      try {
        k.kill('SIGKILL');
      } catch {}
    }
  };
  process.on('exit', () => {
    kill();
    for (const d of dirs) {
      try {
        rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
      } catch {}
    }
  });
  for (const [signal, code] of [
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ]) {
    process.once(signal, async () => {
      note(`${signal}: stopping Chrome and the game server`);
      const gone = live().map((k) => new Promise((ok) => k.once('exit', ok)));
      kill();
      await Promise.race([Promise.all(gone), sleep(2000)]);
      process.exit(code);
    });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === SELF && process.argv.includes('--serve-game')) {
  await serveGame();
}
