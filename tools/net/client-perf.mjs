#!/usr/bin/env node
/**
 * Client perf (M8): one browser tab plays a 16-player match on a local game server, bots in the
 * other 15 seats, and the tool measures the frame rate and the client's net path against the
 * PLAN's budgets (Verification): ≥ 45 fps, the 15 remote rigs ≤ 1.5 ms per frame and client
 * netcode ≤ 0.5 ms per frame on an M1 Air. Each pass throttles the CPU, as a rough stand-in for
 * slower machines.
 *
 * Usage, from the repo root, through the heavy-job lock, after building Saltline:
 *   tools/hifi/ft-lock.sh node tools/net/client-perf.mjs [options]
 *
 *   --dist DIR        the Saltline build to serve, relative to the repo root (env DIST); default
 *                     packages/saltline/dist
 *   --seconds S       seconds measured per pass, default 30
 *   --ab-seconds S    seconds per pass with the remote rigs drawn or hidden at random each frame,
 *                     for their render cost, default 12; 0 skips it
 *   --rates LIST      CPU throttle rates, one pass each, default 1,4
 *   --gate-rate R     the pass whose budgets set the exit code, default 4; 0 only reports
 *   --fps N           minimum average fps, default 45
 *   --fps-p5 N        minimum 5th-percentile fps, default 0 (not checked)
 *   --rigs-ms N       maximum remote rigs ms per frame (update + render), default 1.5
 *   --netcode-ms N    maximum client netcode ms per frame, default 0.5
 *   --mode M          tdm (default) or ffa
 *   --arena ID        pins every match to one arena, default belltower; --arena '' lets the
 *                     server pick
 *   --players N       seats in the room, the tab's included, filled with bots; default 16
 *   --pan R           the local player turns at R rad/s while in play, so the rigs pass through
 *                     view; default 0.5, 0 holds still
 *   --uncapped        no vsync or frame-rate cap: fps then measures headroom, not a 60 Hz display
 *   --no-isolate      serves without cross-origin isolation (timers coarsen from 5 µs to 100 µs)
 *   --game-port N     the game server's port, default 9191
 *   --web-port N      the page server's port, default 9192
 *   --shots DIR       saves a screenshot after each pass, DIR/<prefix><rate>x.png
 *   --shot-prefix P   default perf-
 *   --out FILE        also writes the JSON to FILE
 *   --json            prints only the JSON (progress still goes to stderr)
 *   --headful         shows the window
 *
 * Method. The game server runs in a child process (this file with --serve-game: the server's own
 * modules wired as main.ts wires them, with a 3 s warm-up, no score limit and a 15-minute clock,
 * so the match stays live). The tool serves the build, opens headless Chrome (ANGLE on Metal,
 * 1280 × 720), takes Quick Play and waits for the live match with every seat taken. Then it
 * wraps, on their instances, the calls that make up the net path, and times every call:
 * - netcode: NetClient.update (interpolation, prediction and reconciliation, the event callbacks)
 *   plus NetClient.onFrame (each socket message: decoding and applying snapshots). That is the
 *   span NetClient counts in its own netcodeMsPerFrame, which is reported alongside.
 * - remote rigs, update: remote-players' update (posing, culling, nameplates, attack effects).
 * - remote rigs, render: the renderer's calls per frame with the rigs drawn minus hidden. For
 *   --ab-seconds each frame draws or hides them at random, and each frame is set against its
 *   neighbours to take out the drifting scene (perf-stats.mjs abSplit); a standard error comes
 *   with it. The loop, frame gaps, draw calls and triangles are split the same way.
 * - the match screens and the whole G.net.update, reported but not budgeted.
 * Frame gaps come from requestAnimationFrame. The loop is the time spent in animation-frame
 * callbacks per frame: the game loop, renderer calls included, but not the browser's own layout,
 * paint and compositing, nor socket messages (netcode counts those). A callback over 100 ms is
 * logged as a hitch, with what changed during it: shader programs added (by material type),
 * textures and geometries added, the lights the renderer counts and the render state in three.js's
 * program key (shadows, fog, environment map, tone mapping, clipping; three.js compiles each lit
 * material once per set of these it is drawn with, so showing or hiding a light can recompile them
 * all) and the JS heap's change (a drop means a garbage collection ran). Each pass also reports
 * how often that light and render state changed and the distinct states seen.
 * Each pass sets Emulation.setCPUThrottlingRate, settles 2 s and measures; a 3 s pass at 1x
 * before the first warms the JIT and is dropped. Nothing is read over DevTools during a pass.
 *
 * Caveats. The throttle slows the page's main thread, not the GPU, so a GPU-bound frame on an M1
 * Air isn't modelled. It divides this machine's speed, so 4x here is not exactly an M1 Air. Bots
 * fight on their own while the local player stands, turns and is sometimes eliminated, so each
 * pass sees a different scene; `aliveShare` gives the share of frames the player was in play.
 * Rigs out of view cost little to draw, so the rigs' render figure holds for `inViewAvg` rigs in
 * view, not all 15; scale it to judge a crowd in view.
 *
 * Exit: 0 when the gate pass meets every budget, 1 when it misses one or the run goes wrong, 2 for
 * bad arguments or a missing build.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { rounded, summarize, verdict } from './perf-stats.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WIDTH = 1280;
const HEIGHT = 720;
const WARMUP_S = 3; // the server's warm-up phase
const SETTLE_MS = 2000; // after each throttle change
const HITCH_MS = 100; // an animation-frame callback longer than this is logged as a hitch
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
const USAGE =
  'usage: node tools/net/client-perf.mjs [--dist DIR] [--seconds S] [--ab-seconds S] [--rates 1,4]\n' +
  '       [--gate-rate R] [--fps N] [--fps-p5 N] [--rigs-ms N] [--netcode-ms N] [--mode tdm|ffa]\n' +
  '       [--arena ID] [--players N] [--pan R] [--uncapped] [--no-isolate] [--game-port N]\n' +
  '       [--web-port N] [--shots DIR] [--shot-prefix P] [--out FILE] [--json] [--headful]';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const note = (s) => process.stderr.write(`${s}\n`);

// ---------------------------------------------------------------------------------------------
// Options

function usageError(msg) {
  process.stderr.write(`client-perf: ${msg}\n${USAGE}\n`);
  process.exit(2);
}

function readOptions() {
  let values;
  try {
    ({ values } = parseArgs({
      allowNegative: true,
      options: {
        dist: { type: 'string', default: process.env.DIST ?? 'packages/saltline/dist' },
        seconds: { type: 'string', default: '30' },
        'ab-seconds': { type: 'string', default: '12' },
        rates: { type: 'string', default: '1,4' },
        'gate-rate': { type: 'string', default: '4' },
        fps: { type: 'string', default: '45' },
        'fps-p5': { type: 'string', default: '0' },
        'rigs-ms': { type: 'string', default: '1.5' },
        'netcode-ms': { type: 'string', default: '0.5' },
        mode: { type: 'string', default: 'tdm' },
        arena: { type: 'string', default: 'belltower' },
        players: { type: 'string', default: '16' },
        pan: { type: 'string', default: '0.5' },
        uncapped: { type: 'boolean', default: false },
        isolate: { type: 'boolean', default: true },
        'game-port': { type: 'string', default: '9191' },
        'web-port': { type: 'string', default: '9192' },
        shots: { type: 'string' },
        'shot-prefix': { type: 'string', default: 'perf-' },
        out: { type: 'string' },
        json: { type: 'boolean', default: false },
        headful: { type: 'boolean', default: false },
        'serve-game': { type: 'boolean', default: false },
      },
    }));
  } catch (e) {
    usageError(e.message);
  }
  const num = (key, lo, hi) => {
    const v = Number(values[key]);
    if (values[key] === '' || !Number.isFinite(v) || v < lo || v > hi) {
      usageError(`--${key} must be a number from ${lo} to ${hi}, got "${values[key]}"`);
    }
    return v;
  };
  const rates = values.rates.split(',').map((r) => Number(r.trim()));
  if (rates.length === 0 || rates.some((r) => !Number.isFinite(r) || r < 1 || r > 20)) {
    usageError(`--rates must list throttle rates from 1 to 20, got "${values.rates}"`);
  }
  const gateRate = num('gate-rate', 0, 20);
  if (gateRate !== 0 && !rates.includes(gateRate)) {
    usageError(`--gate-rate ${gateRate} is not one of --rates ${values.rates}`);
  }
  if (values.mode !== 'tdm' && values.mode !== 'ffa') {
    usageError(`--mode must be tdm or ffa, got "${values.mode}"`);
  }
  return {
    dist: resolve(ROOT, values.dist),
    seconds: num('seconds', 1, 600),
    abSeconds: num('ab-seconds', 0, 600),
    rates,
    gateRate,
    budgets: {
      fps: num('fps', 0, 1000),
      fpsP5: num('fps-p5', 0, 1000),
      rigsMs: num('rigs-ms', 0, 100),
      netcodeMs: num('netcode-ms', 0, 100),
    },
    mode: values.mode,
    arena: values.arena.trim(),
    players: Math.round(num('players', 2, 16)),
    pan: num('pan', 0, 10),
    uncapped: values.uncapped,
    isolate: values.isolate,
    gamePort: Math.round(num('game-port', 1, 65535)),
    webPort: Math.round(num('web-port', 1, 65535)),
    shots: values.shots ? resolve(values.shots) : null,
    shotPrefix: values['shot-prefix'],
    out: values.out ? resolve(values.out) : null,
    json: values.json,
    headful: values.headful,
    serveGame: values['serve-game'],
  };
}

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
  const pin = process.env.PERF_ARENA ?? '';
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
    warmup: Number(process.env.PERF_WARMUP_S ?? WARMUP_S),
    timeLimit: 900,
    ffaScoreLimit: 65_535,
    tdmScoreLimit: 65_535,
  });
  const server = await startServer(config, log, {
    roomFactory: createRoomFactory({ world, fillBots, rules }),
    worldHash: world.hash,
  });
  log.info(
    `client-perf game server on ${config.host}:${config.port}: ${config.defaultMode}, ` +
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
  createInterface({ input: process.stdin, terminal: false }).on('line', (l) => {
    if (l.trim() === 'drain') stop();
  });
}

function startGame(o, kids) {
  const child = spawn(process.execPath, [SELF, '--serve-game'], {
    cwd: ROOT,
    env: {
      ...process.env,
      SERVER_PORT: String(o.gamePort),
      HOST: '127.0.0.1',
      BOT_FILL: String(o.players),
      ALLOWED_ORIGINS: `http://127.0.0.1:${o.webPort}`,
      DEFAULT_MODE: o.mode,
      PERF_ARENA: o.arena,
      PERF_WARMUP_S: String(WARMUP_S),
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  kids.push(child);
  const log = [];
  for (const s of [child.stdout, child.stderr]) {
    s.on('data', (b) => {
      for (const l of String(b).split('\n')) if (l.trim()) log.push(l);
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

function servePage(dist, port, isolate) {
  // Cross-origin isolation gives performance.now() 5 µs steps instead of 100 µs.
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

async function cdp(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, fail) => {
    ws.onopen = ok;
    ws.onerror = fail;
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
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) {
      const x = r.exceptionDetails;
      throw new Error(x.exception?.description ?? x.text);
    }
    return r.result.value;
  };
  return { send, ev, logs, close: () => ws.close() };
}

async function until(tab, expression, ms) {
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

async function launchChrome(o, prof, kids) {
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
    async open(url) {
      const { targetId } = await browser.send('Target.createTarget', {
        url: 'about:blank',
        newWindow: true,
        width: WIDTH,
        height: HEIGHT,
      });
      const tab = await cdp(`ws://127.0.0.1:${port}/devtools/page/${targetId}`);
      await tab.send('Runtime.enable');
      await tab.send('Page.enable');
      await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
      await tab.send('Page.navigate', { url });
      return tab;
    },
  };
}

// ---------------------------------------------------------------------------------------------
// In the page

/**
 * Runs in the page (stringified): wraps the net path's calls on their instances and samples every
 * frame into typed arrays while `__perf.on`. Returns what it found.
 */
function pageSampler({ frames, pan, hitchMs }) {
  if (window.__perf) return { error: 'installed already' };
  const G = window.__G;
  const session = window.__net?.session;
  const client = session?.client;
  const remote = session?.remote;
  if (!G?.net || !G.renderer || !client || !remote?.group) return { error: 'no online session' };
  const now = () => performance.now();
  const P = { on: false, ab: false, n: 0, g: 0, l: 0, t0: 0, hitches: [], loopFrames: 0 };
  Object.assign(P, { lit: '', litChanges: 0, litSeen: new Set() });
  const perFrame = ['client', 'msg', 'remote', 'match', 'hook', 'render', 'netStat', 'remoteStat'];
  for (const k of perFrame) P[k] = new Float32Array(frames);
  const flags = ['vis', 'drawn', 'alive', 'gapVis', 'loopVis', 'inView'];
  for (const k of flags) P[k] = new Uint8Array(frames);
  for (const k of ['gap', 'loop', 'calls', 'tris']) P[k] = new Float32Array(frames);
  const acc = { client: 0, msg: 0, remote: 0, match: 0, render: 0, loop: 0 };
  const missing = [];
  let renderVis = 1;
  let renderAll = 0;
  const wrap = (obj, label, name, key, after) => {
    const f = obj?.[name];
    if (typeof f !== 'function') {
      missing.push(`${label}.${name}`);
      return;
    }
    obj[name] = function (...args) {
      const t = now();
      try {
        return f.apply(this, args);
      } finally {
        const dt = now() - t;
        acc[key] += dt;
        after?.(dt);
      }
    };
    if (obj[name] === f) missing.push(`${label}.${name} (read-only)`);
  };
  wrap(client, 'client', 'update', 'client');
  wrap(client, 'client', 'onFrame', 'msg');
  wrap(remote, 'remote', 'update', 'remote');
  wrap(G.netMatch, 'netMatch', 'update', 'match');
  wrap(G.renderer, 'renderer', 'render', 'render', (dt) => {
    renderVis = remote.group.visible ? 1 : 0;
    renderAll += dt;
  });

  // G.net.update ends each frame's net work, so it files the frame's samples. The renderer runs
  // after it, so the render figures filed are the previous frame's.
  const hook = G.net.update;
  G.net.update = function (dt) {
    const render = acc.render;
    const vis = renderVis;
    acc.render = 0;
    const player = G.player;
    const inPlay = !!player && player.alive !== false;
    if (pan > 0 && inPlay) player.yaw += pan * dt;
    const t = now();
    try {
      return hook.call(this, dt);
    } finally {
      const spent = now() - t;
      if (P.on && P.n < frames) {
        const i = P.n++;
        P.client[i] = acc.client;
        P.msg[i] = acc.msg;
        P.remote[i] = acc.remote;
        P.match[i] = acc.match;
        P.hook[i] = spent;
        P.render[i] = render;
        P.vis[i] = vis;
        P.drawn[i] = remote.count;
        P.alive[i] = inPlay ? 1 : 0;
        P.netStat[i] = client.stats?.netcodeMsPerFrame ?? Number.NaN;
        P.remoteStat[i] = remote.msPerFrame;
      }
      acc.client = 0;
      acc.msg = 0;
      acc.remote = 0;
      acc.match = 0;
    }
  };
  if (G.net.update === hook) return { error: 'G.net.update is read-only' };

  // The loop: every animation-frame callback but the sampler's own, timed. three.js asks window
  // for each frame, so the game loop's next frame comes through here. A callback longer than
  // hitchMs is logged with what changed during it: new shader programs, textures or geometries
  // (first sight of something), or a heap that shrank (a garbage collection).
  const raf = window.requestAnimationFrame.bind(window);
  const nativeRaf = window.requestAnimationFrame;
  const info = G.renderer.info;
  const counts = () => [
    info?.programs?.length ?? 0,
    info?.memory?.textures ?? 0,
    info?.memory?.geometries ?? 0,
    (performance.memory?.usedJSHeapSize ?? 0) / 1048576,
  ];
  // The lights the renderer counts (it skips one hidden itself or through an ancestor), by kind,
  // as a label such as '1 dir + 3 point (1 with shadows)'.
  const lights = [];
  const findLights = () => {
    lights.length = 0;
    G.scene?.traverse?.((o) => {
      if (o.isLight) lights.push(o);
    });
  };
  findLights();
  const shown = (light) => {
    let o = light;
    while (o.parent) {
      if (!o.visible) return false;
      o = o.parent;
    }
    return o.visible && o === G.scene;
  };
  const kinds = [
    ['dir', 'isDirectionalLight'],
    ['point', 'isPointLight'],
    ['spot', 'isSpotLight'],
    ['hemi', 'isHemisphereLight'],
    ['rect', 'isRectAreaLight'],
    ['probe', 'isLightProbe'],
  ];
  const lit = () => {
    const n = kinds.map(() => 0);
    let shadows = 0;
    for (const l of lights) {
      const k = kinds.findIndex(([, is]) => l[is]);
      if (k < 0 || !shown(l)) continue;
      n[k]++;
      if (l.castShadow && k < 3) shadows++;
    }
    const label = kinds.flatMap(([name], i) => (n[i] ? [`${n[i]} ${name}`] : [])).join(' + ');
    return `${label || 'none'}${shadows ? ` (${shadows} with shadows)` : ''}`;
  };
  // With the rest of the renderer and scene state that goes into three.js's program key.
  const state = () => {
    const r = G.renderer;
    const s = G.scene;
    const e = s?.environment;
    return [
      lit(),
      r.shadowMap?.enabled ? `shadow map ${r.shadowMap.type}` : 'no shadow map',
      s?.fog ? `fog${s.fog.isFogExp2 ? ' exp2' : ''}` : 'no fog',
      e ? `env ${e.mapping}/${e.image?.height ?? '?'}` : 'no env',
      `tone ${r.toneMapping}`,
      `clip ${r.clippingPlanes?.length ?? 0}`,
      ...(s?.overrideMaterial ? ['override material'] : []),
    ].join(', ');
  };
  window.requestAnimationFrame = (cb) =>
    raf((ts) => {
      const t = now();
      const before = counts();
      const r = renderAll;
      try {
        cb(ts);
      } finally {
        const dt = now() - t;
        acc.loop += dt;
        if (P.on && dt > hitchMs && P.hitches.length < 32) {
          const [programs, textures, geometries, heapMB] = counts().map((c, i) => c - before[i]);
          const types = {};
          const named = new Set();
          for (const p of info?.programs?.slice(before[0]) ?? []) {
            types[p.type] = (types[p.type] ?? 0) + 1;
            if (p.name && named.size < 6) named.add(p.name);
          }
          const had = lights.length;
          findLights(); // picks up a light added since
          P.hitches.push({
            at: (t - P.t0) / 1000,
            ms: dt,
            renderMs: renderAll - r,
            programs,
            types,
            named: [...named],
            textures,
            geometries,
            heapMB,
            stateBefore: P.lit,
            stateAfter: state(),
            lightsAdded: lights.length - had,
            drawn: remote.count,
          });
        }
      }
    });
  if (window.requestAnimationFrame === nativeRaf) {
    return { error: 'requestAnimationFrame is read-only' };
  }

  // Per frame, in the sampler's own callback, which runs after the game loop's (both ask again
  // each frame, in the same order): the gap since the last frame (it belongs to the frame it
  // follows), the loop's time, the frame's draw calls and triangles (the game resets the
  // renderer's counts each frame) and the rigs in view (a puppet's middle inside the picture).
  const cam = G.camera;
  const probe = cam?.position ? new cam.position.constructor() : null;
  const inView = () => {
    let k = 0;
    for (let i = 0; probe && i < 16; i++) {
      const root = remote.puppet?.(i)?.root;
      if (!root?.visible) continue;
      probe.copy(root.position);
      probe.y += 0.9;
      probe.project(cam);
      if (probe.z > -1 && probe.z < 1 && Math.abs(probe.x) <= 1 && Math.abs(probe.y) <= 1) k++;
    }
    return k;
  };
  let last = 0;
  let lastVis = 1;
  const tick = (ts) => {
    const v = remote.group.visible ? 1 : 0;
    if (P.on) {
      if (last > 0 && P.g < frames) {
        P.gap[P.g] = ts - last;
        P.gapVis[P.g] = lastVis;
        P.g++;
      }
      if (P.l < frames) {
        const i = P.l++;
        P.loop[i] = acc.loop;
        P.loopVis[i] = v;
        P.calls[i] = info?.render?.calls ?? 0;
        P.tris[i] = info?.render?.triangles ?? 0;
        P.inView[i] = inView();
      }
      const key = state();
      if (key !== P.lit) {
        P.litChanges++;
        P.lit = key;
        if (P.litSeen.size < 64) P.litSeen.add(key);
      }
      // The drawn/hidden part: the next frame draws or hides the rigs at random.
      if (P.ab) remote.group.visible = Math.random() < 0.5;
    }
    if (acc.loop > 0) P.loopFrames++;
    acc.loop = 0;
    last = ts;
    lastVis = v;
    raf(tick);
  };
  raf(tick);

  P.start = (ab) => {
    P.ab = ab === true;
    remote.group.visible = true;
    P.n = 0;
    P.g = 0;
    P.l = 0;
    P.hitches = [];
    P.lit = state();
    P.litChanges = 0;
    P.litSeen = new Set([P.lit]);
    P.t0 = now();
    P.on = true;
    return true;
  };
  P.stop = () => {
    P.on = false;
    P.ab = false;
    remote.group.visible = true;
    const cut = (a, n) => Array.from(a.subarray(0, n));
    const out = { gap: cut(P.gap, P.g), gapVis: cut(P.gapVis, P.g), hitches: P.hitches };
    out.states = { changes: P.litChanges, seen: [...P.litSeen] };
    for (const k of ['loop', 'loopVis', 'calls', 'tris', 'inView']) out[k] = cut(P[k], P.l);
    for (const k of [...perFrame, 'vis', 'drawn', 'alive']) out[k] = cut(P[k], P.n);
    return out;
  };
  window.__perf = P;
  return { missing, isolated: globalThis.crossOriginIsolated === true };
}

/** Quick Play through the lobby's own controls (window.__lobby needs ?netdebug, whose overlay costs). */
const quickPlay = (mode) => `(() => {
  const input = document.getElementById('net-name');
  input.value = 'Perf';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('#net-qmode button[data-mode="${mode}"]')?.click();
  document.getElementById('net-quick').click();
  return 1;
})()`;
const STATE = `JSON.stringify({
  phase: window.__net?.phase ?? null,
  match: window.__net?.session?.client?.match?.phase ?? null,
  mode: window.__net?.session?.client?.match?.mode ?? null,
  arena: window.__net?.session?.client?.match?.arena ?? null,
  room: window.__net?.room ?? null,
  players: window.__net?.players ?? 0,
  drawn: window.__net?.remotes ?? 0,
  lobby: document.getElementById('net-lobby')?.dataset.state ?? null,
  heapMB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null,
})`;

// ---------------------------------------------------------------------------------------------
// The run

async function shot(tab, dir, name) {
  mkdirSync(dir, { recursive: true });
  const png = await tab.send('Page.captureScreenshot', { format: 'png' });
  const file = join(dir, name);
  writeFileSync(file, Buffer.from(png.data, 'base64'));
  return file;
}

async function pass(o, tab, rate) {
  await tab.send('Emulation.setCPUThrottlingRate', { rate });
  await sleep(SETTLE_MS);
  await tab.ev('window.__perf.start(false)');
  await sleep(o.seconds * 1000);
  const main = JSON.parse(await tab.ev('JSON.stringify(window.__perf.stop())'));
  const state = JSON.parse(await tab.ev(STATE));
  const file = o.shots ? await shot(tab, o.shots, `${o.shotPrefix}${rate}x.png`) : null;
  let ab = null;
  if (o.abSeconds > 0) {
    await sleep(500); // past the screenshot's hitch
    await tab.ev('window.__perf.start(true)');
    await sleep(o.abSeconds * 1000);
    ab = JSON.parse(await tab.ev('JSON.stringify(window.__perf.stop())'));
  }
  return { main, ab, state, shot: file };
}

async function run(o, launch, problems, out) {
  const server = encodeURIComponent(`ws://127.0.0.1:${o.gamePort}`);
  const tab = await launch.open(`http://127.0.0.1:${o.webPort}/index.html?server=${server}`);
  out.tab = tab;
  if (!(await until(tab, 'window.__ready === true', 120_000))) {
    throw new Error('the game never became ready');
  }
  await tab.ev(quickPlay(o.mode));
  await until(
    tab,
    `window.__net?.phase === 'joined' || document.getElementById('net-lobby')?.dataset.state === 'error'`,
    90_000,
  );
  let st = JSON.parse(await tab.ev(STATE));
  if (st.phase !== 'joined') throw new Error(`could not join: ${JSON.stringify(st)}`);
  note(`joined room ${st.room}; waiting for the live match with ${o.players} players`);
  await until(
    tab,
    `window.__net.session?.client?.match?.phase === 'live' && window.__net.players >= ${o.players}`,
    90_000,
  );
  st = JSON.parse(await tab.ev(STATE));
  out.room = st;
  if (st.match !== 'live') throw new Error(`the match never went live: ${JSON.stringify(st)}`);
  if (st.players < o.players) problems.push(`only ${st.players} of ${o.players} seats taken`);
  await sleep(5000); // rigs spawned and avatars loaded
  const frames = Math.ceil(Math.max(o.seconds, o.abSeconds) * (o.uncapped ? 1000 : 250)) + 1024;
  const sampler = await tab.ev(
    `(${pageSampler})(${JSON.stringify({ frames, pan: o.pan, hitchMs: HITCH_MS })})`,
  );
  out.sampler = sampler;
  if (sampler?.error) throw new Error(`sampler: ${sampler.error}`);
  for (const m of sampler.missing) problems.push(`sampler: ${m} not found, so not timed`);
  await tab.ev('window.__perf.start(false)'); // warms the JIT; dropped
  await sleep(3000);
  await tab.ev('window.__perf.stop() && 1');
  if (!(await tab.ev('window.__perf.loopFrames > 0'))) {
    problems.push('sampler: no animation frame came through the loop timer');
  }
  for (const rate of o.rates) {
    note(`pass ${rate}x: ${o.seconds} s measured, then ${o.abSeconds} s rigs drawn/hidden`);
    const p = await pass(o, tab, rate);
    out.passes.push({ rate, ...p });
    if (p.state.match !== 'live')
      problems.push(`pass ${rate}x ended in match phase ${p.state.match}`);
    if (p.main.gap.length < o.seconds * 5) {
      problems.push(`pass ${rate}x: only ${p.main.gap.length} frames in ${o.seconds} s`);
    }
  }
  await tab.send('Emulation.setCPUThrottlingRate', { rate: 1 });
}

// ---------------------------------------------------------------------------------------------
// Report

function report(o, data, problems, logs) {
  const rates = data.passes.map((p) => {
    const s = summarize(p.main, p.ab);
    return {
      rate: p.rate,
      ...s,
      heapMB: p.state.heapMB,
      states: {
        changes: (p.main.states?.changes ?? 0) + (p.ab?.states?.changes ?? 0),
        seen: [...new Set([...(p.main.states?.seen ?? []), ...(p.ab?.states?.seen ?? [])])],
      },
      hitches: [
        ...(p.main.hitches ?? []).map((h) => ({ window: 'measured', ...h })),
        ...(p.ab?.hitches ?? []).map((h) => ({ window: 'drawn/hidden', ...h })),
      ],
      shot: p.shot,
      verdict: verdict(s, o.budgets),
    };
  });
  const gate = rates.find((r) => r.rate === o.gateRate) ?? null;
  const ok = problems.length === 0 && (gate ? gate.verdict.ok : true);
  return {
    tool: 'client-perf',
    when: new Date().toISOString(),
    dist: data.dist,
    mode: data.room?.mode ?? o.mode,
    arena: data.room?.arena ?? null,
    players: data.room?.players ?? null,
    viewport: `${WIDTH}x${HEIGHT}`,
    vsync: !o.uncapped,
    isolated: data.sampler?.isolated ?? null,
    seconds: o.seconds,
    abSeconds: o.abSeconds,
    pan: o.pan,
    budgets: o.budgets,
    gateRate: o.gateRate,
    rates,
    problems,
    consoleErrors: logs.length,
    firstErrors: logs.slice(0, 5),
    ok,
  };
}

function human(r) {
  const f = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '-');
  const pad = (s, n) => String(s).padStart(n);
  const lines = [];
  const drawn = r.rates.map((x) => f(x.drawnAvg, 1)).join('/');
  lines.push(
    `client perf: ${r.mode} with ${r.players} players (rigs drawn on average ${drawn}), arena ` +
      `${r.arena}, ${r.viewport}, ${r.vsync ? 'vsync' : 'uncapped'}, timers ` +
      `${r.isolated ? '5 µs' : '100 µs'}, ${r.seconds} s per pass + ${r.abSeconds} s drawn/hidden`,
  );
  const head = [
    ['rate', 5],
    ['fps avg', 8],
    ['fps p5', 7],
    ['frame avg/p95', 14],
    ['loop avg/p95', 13],
    ['netcode', 8],
    ['rigs upd', 9],
    ['rigs draw', 10],
    ['rigs', 6],
    ['net path', 9],
    ['match UI', 9],
  ];
  lines.push(`${head.map(([h, n]) => pad(h, n)).join(' ')}  budgets (ms per frame)`);
  for (const x of r.rates) {
    const cells = [
      `${x.rate}x`,
      f(x.fpsAvg, 1),
      f(x.fpsP5, 1),
      `${f(x.frameMsAvg)}/${f(x.frameMsP95, 1)}`,
      `${f(x.loopMs.avg)}/${f(x.loopMs.p95, 1)}`,
      f(x.netcodeMs.avg),
      f(x.rigsUpdateMs.avg),
      f(x.rigsRenderMs?.delta),
      f(x.rigsMs),
      f(x.netPathMs),
      f(x.matchUiMs.avg),
    ];
    const v = x.verdict.ok ? 'ok' : `MISSED: ${x.verdict.fails.join('; ')}`;
    const gate = x.rate === r.gateRate ? ' (gate)' : '';
    lines.push(`${cells.map((c, i) => pad(c, head[i][1])).join(' ')}  ${v}${gate}`);
  }
  const ab = (s, d = 2) => (s ? `${f(s.delta, d)} ± ${f(s.se, d)}` : '-');
  const signed = (v) => `${v > 0 ? '+' : ''}${f(v, 1)}`;
  for (const x of r.rates) {
    lines.push(
      `  ${x.rate}x: p95 netcode ${f(x.netcodeMs.p95)} ms, rigs update ${f(x.rigsUpdateMs.p95)} ms; ` +
        `render ${f(x.renderMs.avg)} ms, ${f(x.drawCalls, 0)} draw calls, ` +
        `${f(x.triangles / 1e6)} M triangles; rigs in view ${f(x.inViewAvg, 1)} of ` +
        `${f(x.drawnAvg, 1)}; self-reported netcode ${f(x.selfReported.netcodeMs)}, rigs ` +
        `${f(x.selfReported.rigsUpdateMs)} ms; in play ${f(x.aliveShare * 100, 0)} %; heap ` +
        `${f(x.heapMB, 0)} MB`,
    );
    const tris = x.rigsTriangles;
    lines.push(
      `    rigs drawn − hidden, per frame: render ${ab(x.rigsRenderMs)} ms, loop ` +
        `${ab(x.rigsLoopMs)} ms, frame ${ab(x.rigsFrameMs)} ms, ${ab(x.rigsCalls, 0)} draw calls, ` +
        `${tris ? `${f(tris.delta / 1e3, 0)}k ± ${f(tris.se / 1e3, 0)}k` : '-'} triangles`,
    );
    for (const h of x.hitches.slice(0, 4)) {
      lines.push(
        `    hitch: ${f(h.ms, 0)} ms in one frame's loop, ${f(h.at, 1)} s into the ${h.window} ` +
          `window (render ${f(h.renderMs, 0)} ms; added ${h.programs} shader programs, ` +
          `${h.textures} textures, ${h.geometries} geometries; heap ${signed(h.heapMB)} MB)`,
      );
      const types = Object.entries(h.types ?? {}).map(([t, n]) => `${n} ${t}`);
      const lit =
        h.stateBefore === h.stateAfter
          ? `unchanged at ${h.stateAfter}`
          : `${h.stateBefore} → ${h.stateAfter}`;
      lines.push(
        `      programs: ${types.join(', ') || 'none'}; lights and render state: ${lit}` +
          (h.lightsAdded ? `; ${h.lightsAdded} lights added to the scene` : ''),
      );
    }
    if (x.hitches.length > 4) lines.push(`    and ${x.hitches.length - 4} more hitches`);
    const sets = x.states?.seen ?? [];
    lines.push(
      `    lights and render state: changed ${x.states?.changes ?? 0} times in ` +
        `${r.seconds + r.abSeconds} s; ${sets.length} distinct: ${sets.slice(0, 4).join('; ')}` +
        (sets.length > 4 ? '; …' : ''),
    );
  }
  const b = r.budgets;
  lines.push(
    `budgets: fps avg ≥ ${b.fps}${b.fpsP5 > 0 ? `, fps p5 ≥ ${b.fpsP5}` : ''}, rigs (update + ` +
      `render) ≤ ${b.rigsMs} ms, netcode ≤ ${b.netcodeMs} ms; ` +
      (r.gateRate ? `the ${r.gateRate}x pass sets the exit code` : 'report only'),
  );
  if (r.consoleErrors)
    lines.push(`page console errors: ${r.consoleErrors} (first: ${r.firstErrors[0]})`);
  for (const p of r.problems) lines.push(`problem: ${p}`);
  lines.push(r.ok ? 'result: within budget' : 'result: OVER BUDGET or the run went wrong');
  return lines.join('\n');
}

// ---------------------------------------------------------------------------------------------

async function main(o) {
  if (!existsSync(join(o.dist, 'index.html'))) {
    process.stderr.write(
      `client-perf: no build at ${o.dist}. Build Saltline first, e.g.\n` +
        `  tools/hifi/ft-lock.sh zsh -c 'cd packages/saltline && pnpm exec vite build --outDir ` +
        `../../dist/saltline-X --emptyOutDir'\nthen pass --dist dist/saltline-X.\n`,
    );
    process.exit(2);
  }
  const kids = [];
  process.on('exit', () => {
    for (const k of kids) {
      try {
        k.kill('SIGKILL');
      } catch {}
    }
  });
  process.on('SIGINT', () => process.exit(130));
  process.on('SIGTERM', () => process.exit(143));

  const problems = [];
  const game = startGame(o, kids);
  const prof = mkdtempSync(join(tmpdir(), 'ft-perf-'));
  let web = null;
  let launch = null;
  const data = { tab: null, passes: [], room: null, sampler: null };
  let failed = null;
  try {
    let healthy = false;
    for (let i = 0; i < 120 && !healthy && !game.exited(); i++) {
      await sleep(250);
      try {
        healthy = (await fetch(`http://127.0.0.1:${o.gamePort}/healthz`)).ok;
      } catch {}
    }
    if (!healthy) throw new Error(`the game server did not start on :${o.gamePort}`);
    note(
      `game server up on :${o.gamePort} (${o.mode}, ${o.players} seats, arena ${o.arena || 'any'})`,
    );
    web = await servePage(o.dist, o.webPort, o.isolate);
    launch = await launchChrome(o, prof, kids);
    await run(o, launch, problems, data);
  } catch (e) {
    failed = e;
    problems.push(`run: ${e?.message ?? e}`);
  } finally {
    data.tab?.close();
    launch?.browser.close();
    launch?.chrome.kill();
    web?.close();
    await game.stop();
    await sleep(500); // let Chrome stop writing to its profile
    rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  if (failed) {
    note(`client-perf: ${failed?.stack ?? failed}`);
    note(`game server log, last lines:\n${game.log.slice(-15).join('\n')}`);
  }
  data.dist = o.dist.startsWith(ROOT) ? o.dist.slice(ROOT.length) : o.dist;
  const result = report(o, data, problems, data.tab?.logs ?? []);
  const json = JSON.stringify(rounded(result, 3), null, 1);
  if (o.out) writeFileSync(o.out, `${json}\n`);
  if (!o.json) console.log(human(result));
  console.log(json);
  process.exitCode = result.ok ? 0 : 1;
  // A stray handle (a keep-alive socket) must not hold the exit; stdout drains first.
  setTimeout(() => process.exit(process.exitCode), 3000).unref();
}

const opts = readOptions();
if (opts.serveGame) await serveGame();
else await main(opts);
