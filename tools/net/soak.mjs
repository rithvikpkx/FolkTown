#!/usr/bin/env node
/**
 * Soak test (M6): rooms of headless bot clients play on a game server for a set time, and the tool
 * checks the server's tick time, late ticks, traffic per player, memory and the bots' prediction
 * error against the PLAN's budgets, and that every bot stays seated.
 *
 * Each bot is the game's own NetClient (packages/netcode) over a real WebSocket, through lagsim
 * when --lag or --jitter is set, driven by a small brain: it goes for the nearest opponent,
 * strafes, aims and fires bursts within range, and now and then jumps, crouches, reloads and
 * swaps weapons; with nobody about it wanders, drifting back toward the arena's centre. Bot 0 of
 * each room creates it (public, --mode) and the others join it by code.
 *
 * Usage, from the repo root:
 *   node tools/net/soak.mjs [options]                      starts a local server on port 9151
 *   node tools/net/soak.mjs --server ws://HOST:PORT [...]  uses a running server
 *
 * Local server (the default): the tool starts --bundle with Node on 127.0.0.1:--port, with
 * BOT_FILL=--bot-fill, a METRICS_TOKEN, MAX_ROOMS and MAX_CONNECTIONS raised to fit the run, and
 * the loopback trusted as a proxy, so each bot comes from its own address (X-Forwarded-For) and
 * the per-address limits don't apply. It stops the server with SIGTERM at the end.
 *   --bundle FILE       default packages/server/src/main.ts (the source); for the built bundle,
 *                       packages/server/dist/server.mjs
 *   --port N            default 9151
 *   --bot-fill N        the server's BOT_FILL, default 0: the rooms hold only the soak's bots
 *
 * Running server:
 *   --server URL        its ws:// or wss:// URL (alias --url)
 *   --metrics-token T   its METRICS_TOKEN, by default the METRICS_TOKEN environment variable,
 *                       which keeps the token out of ps. Without either, /metrics can't be read,
 *                       and the budgets only the server can measure (tick, late ticks, memory) are
 *                       "not checked".
 *   --xff               gives each bot its own made-up address (X-Forwarded-For). This works only
 *                       when the server trusts this machine as a proxy (TRUSTED_PROXIES).
 *   --sockets-per-ip N  the server's MAX_SOCKETS_PER_IP, default 48
 *   --joins-per-ip N    its MAX_JOINS_PER_IP (connections per 10 s), default 32
 *   --seats-per-ip N    its MAX_SEATS_PER_IP, default 32
 *   --rooms-per-ip N    its MAX_ROOMS_PER_IP, default 4
 *                       Without --xff every bot comes from this machine's one address. The tool
 *                       prints what the run needs from the server, paces its connections under
 *                       the join limit, and stops before starting (exit 2) when the run needs more
 *                       sockets, seats or rooms than the limits allow.
 *
 * Either server:
 *   --build ID          the hellos' build id, default soak (pass one of the server's CLIENT_BUILDS
 *                       when it sets them)
 *   --origin O          sends this Origin header; default none, which the server allows
 *
 * Load:
 *   --rooms N           default 4
 *   --clients N         bots per room, 1 to 16, default 16
 *   --minutes M         time measured, default 30 (fractions allowed)
 *   --warmup S          seconds played after seating and before measuring, default 15
 *   --mode M            tdm (default) or ffa
 *   --lag MS            round trip added to every bot's link (lagsim), default 0
 *   --jitter MS         how much that round trip varies, default 0
 *   --fps N             NetClient updates per second for every bot, default 60
 *   --no-fight          the bots move about but never fire
 *   --seed N            seeds the bots' behaviour and the lag jitter, default 1
 *
 * Output: a progress line each minute (with the server's tick phases, CPU and runtime figures under
 * it when its /metrics has them), then every check and some information.
 *   --json              prints the results as one JSON object (progress goes to stderr)
 *   -v, --verbose       a progress line every 10 s, and the local server's log
 *
 * Budgets (PLAN, Verification): server tick average ≤ 1 ms and p99 ≤ 4 ms, late ticks < 0.1 %,
 * traffic ≤ 15 KB/s down and ≤ 8 KB/s up per player (KB = 1000 bytes), server memory < 200 MB
 * for 4 full rooms (checked only when the run has at most 64 bots), and the e2e bar for prediction,
 * p99 error < 0.25 m. The tick budget is judged against the whole server tick, every room
 * together, which is the stricter reading; the share per room is reported too.
 *
 * Method. /metrics is read when measuring starts and every 10 s after. The server's tick
 * statistics cover its last 3600 ticks (one minute), so every sixth reading covers one minute of
 * the measured time on its own. The tick average is the mean of those minutes' averages, and the
 * tick p99 is the worst minute's p99. When the time isn't whole minutes, the last reading is
 * added as one more minute; in a run under a minute it includes the end of the warm-up. Late ticks
 * are (late + skipped) / (ticks + skipped) over the measured time. Memory is the peak rssBytes.
 * Where the server reports them, the tick's phases (sim, bots, snapshots, sends, other), its CPU
 * per tick (on-CPU: the process's CPU time in the tick, every thread's; off-CPU: the rest of the
 * tick's wall time, a lower bound on its time off a CPU) and its runtime figures are information,
 * not checks: a phase's average is the mean of the minutes' averages, its p99 the worst minute's,
 * and its slow figure (its mean over the ticks at or above the tick p99) the mean of the minutes',
 * and the CPU per tick is summed up the same way. Event-loop delay is the worst server minute's.
 * GC pauses, event-loop busy time, the main thread's time on a CPU and waiting for one, the
 * cgroup's CPU time and throttling, CPU pressure, and the machine's steal, interrupt and idle
 * shares are taken over the server minutes that ended during the run, the times as shares of
 * those minutes (the machine's shares weighted by their length).
 * Traffic is counted by each bot: the WebSocket messages it sent and received over the measured
 * time (payload bytes, without framing), averaged over the bots; the busiest bot and the server's
 * own count are reported alongside. The prediction errors are every bot's error at each snapshot
 * over the measured time, pooled. The interpolation delay (how far behind the newest snapshot a
 * bot draws the others) and the snapshot jitter are the bots' NetStats, sampled every 10th frame
 * and averaged over the samples. Also checked: every bot is seated within 30 s of connecting; no
 * socket closes unless its bot leaves; no NetClient throws; every bot sees every other bot of its
 * room at some point; roomErrors stays put; and, for the local server, no ERROR in its log, every
 * seat freed within 5 s of the bots leaving, and exit 0 after SIGTERM. The server's rate-limit
 * drops are information: by limit, and how many came in a burst after a silence on their
 * connection, as the backlog a network stall releases does. When that is at least 90 % of them,
 * the warning names a probable network stall on the soak machine's side; otherwise abuse or a
 * client bug.
 *
 * Exit codes: 0 every check passed; 1 a check failed, the bots couldn't be seated, or the tool
 * failed; 2 bad arguments, or a run that can't fit the server's per-address limits.
 */
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, relative, resolve } from 'node:path';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { WebSocket } from 'ws';
import {
  ErrorStats,
  lagsim,
  NetClient,
  rttLag,
  socketTransport,
} from '../../packages/netcode/src/index.ts';
import { loadCollisionWorld } from '../../packages/server/src/world.ts';
import { MAX_PLAYERS } from '../../packages/shared/src/net/index.ts';
import { Btn } from '../../packages/sim/src/saltline/index.ts';
import {
  addInterpSample,
  cpuText,
  droppedText,
  dropsBetween,
  dropsWarning,
  interpMeans,
  interpText,
  phaseSummary,
  phasesText,
  runtimeSummary,
  runtimeSummaryText,
  runtimeText,
  serverCpuSummary,
  serverCpuSummaryText,
  tickCpuSummary,
  tickCpuText,
} from './soak-stats.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const HIFI_DIR = join(ROOT, 'packages/saltline/public/campus/hifi');
const SERVER_MAIN = join(ROOT, 'packages/server/src/main.ts');
/** The join limit's window (10 s) plus slack: connections from one address are paced to it. */
const JOIN_PACE_MS = 10_250;
/** Pause between connections, so a room's bots don't all arrive in the same millisecond. */
const JOIN_GAP_MS = 25;
/** Every bot must be seated this soon after it connects. */
const SEAT_TIMEOUT_MS = 30_000;
const SAMPLE_MS = 10_000;
/** Readings per minute: the server's tick statistics cover its last 3600 ticks. */
const WINDOW_SAMPLES = 6;
/** Frames between samples of which players each bot sees, and of its interpolation figures. */
const SEEN_EVERY = 10;
const LOCAL_METRICS_TOKEN = 'soak-local';
/** The event-loop delay monitor's period, ms. Its readings include it; the tool reports beyond. */
const ELD_RESOLUTION_MS = 10;
const BUDGET = {
  tickAvgMs: 1,
  tickP99Ms: 4,
  lateFraction: 0.001,
  downBps: 15_000,
  upBps: 8_000,
  rssBytes: 200e6,
  /** Memory is budgeted for 4 full rooms. */
  rssBots: 64,
  predictionP99M: 0.25,
};
/** Bots fight opponents within FIGHT_M (m), fire within FIRE_M, and close in beyond CLOSE_M. */
const FIGHT_M = 80;
const FIRE_M = 45;
const CLOSE_M = 14;
const BACK_OFF_M = 6;
const TAU = 2 * Math.PI;

// ---------------------------------------------------------------------------------------------
// Arguments

const USAGE =
  'usage: node tools/net/soak.mjs [--bundle FILE] [--port N] [--bot-fill N] [load options]\n' +
  '       node tools/net/soak.mjs --server URL [--metrics-token T] [--xff] [--sockets-per-ip N]\n' +
  '              [--joins-per-ip N] [--seats-per-ip N] [--rooms-per-ip N] [load options]\n' +
  '  load options: [--rooms N] [--clients N] [--minutes M] [--warmup S] [--mode tdm|ffa]\n' +
  '              [--lag MS] [--jitter MS] [--fps N] [--no-fight] [--seed N] [--build ID]\n' +
  '              [--origin O] [--json] [-v]\n' +
  '  --metrics-token defaults to the METRICS_TOKEN environment variable\n' +
  '  (every option is described in the header of tools/net/soak.mjs)';

function usageError(msg) {
  console.error(`soak: ${msg}\n${USAGE}`);
  process.exit(2);
}

function parseOptions() {
  let parsed;
  try {
    parsed = parseArgs({
      options: {
        server: { type: 'string' },
        url: { type: 'string' },
        bundle: { type: 'string' },
        port: { type: 'string' },
        'bot-fill': { type: 'string' },
        'metrics-token': { type: 'string' },
        xff: { type: 'boolean' },
        'sockets-per-ip': { type: 'string' },
        'joins-per-ip': { type: 'string' },
        'seats-per-ip': { type: 'string' },
        'rooms-per-ip': { type: 'string' },
        build: { type: 'string' },
        origin: { type: 'string' },
        rooms: { type: 'string' },
        clients: { type: 'string' },
        minutes: { type: 'string' },
        warmup: { type: 'string' },
        mode: { type: 'string' },
        lag: { type: 'string' },
        jitter: { type: 'string' },
        fps: { type: 'string' },
        'no-fight': { type: 'boolean' },
        seed: { type: 'string' },
        json: { type: 'boolean' },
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
  const num = (name, def, min, max, whole = true) => {
    const raw = v[name];
    if (raw === undefined) return def;
    const n = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(n) || (whole && !Number.isInteger(n))) {
      usageError(`--${name} must be ${whole ? 'a whole number' : 'a number'}, not "${raw}"`);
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
      if (v[k] !== undefined)
        usageError(`--${k} is for the local server; leave it out with --server`);
    }
  } else {
    const remoteOnly = [
      'metrics-token',
      'xff',
      'sockets-per-ip',
      'joins-per-ip',
      'seats-per-ip',
      'rooms-per-ip',
    ];
    for (const k of remoteOnly) {
      if (v[k] !== undefined) usageError(`--${k} describes a running server; use it with --server`);
    }
  }
  const port = num('port', 9151, 1, 65535);
  if (url === undefined) url = new URL(`ws://127.0.0.1:${port}/`);
  const build = v.build ?? 'soak';
  if (!/^[A-Za-z0-9._+-]{1,64}$/.test(build)) {
    usageError('--build must be 1 to 64 of the characters A-Z a-z 0-9 . _ + -');
  }
  const mode = v.mode ?? 'tdm';
  if (mode !== 'tdm' && mode !== 'ffa') usageError('--mode must be tdm or ffa');
  // Without the flag, a running server's token comes from the environment, which keeps it out of
  // ps. The local server gets its own.
  let token = v['metrics-token'];
  let tokenFrom = '--metrics-token';
  if (token === undefined && server !== null) {
    token = process.env.METRICS_TOKEN;
    tokenFrom = 'METRICS_TOKEN';
  }
  if (token !== undefined && token.trim() === '') usageError(`${tokenFrom} is empty`);
  return {
    server,
    url,
    bundle: v.bundle === undefined ? SERVER_MAIN : resolve(process.cwd(), v.bundle),
    port,
    botFill: num('bot-fill', 0, 0, MAX_PLAYERS),
    metricsToken: token?.trim() ?? null,
    metricsTokenFrom: token === undefined ? null : tokenFrom,
    xff: v.xff === true,
    socketsPerIp: num('sockets-per-ip', 48, 1, 10_000),
    joinsPerIp: num('joins-per-ip', 32, 1, 10_000),
    seatsPerIp: num('seats-per-ip', 32, 1, 10_000),
    roomsPerIp: num('rooms-per-ip', 4, 0, 1000),
    build,
    origin: v.origin ?? null,
    rooms: num('rooms', 4, 1, 64),
    clients: num('clients', MAX_PLAYERS, 1, MAX_PLAYERS),
    minutes: num('minutes', 30, 0.1, 24 * 60, false),
    warmup: num('warmup', 15, 0, 600, false),
    mode,
    lag: num('lag', 0, 0, 2000),
    jitter: num('jitter', 0, 0, 1000),
    fps: num('fps', 60, 10, 240),
    fight: v['no-fight'] !== true,
    seed: num('seed', 1, 0, 0xffffffff),
    json: v.json === true,
    verbose: v.verbose === true,
  };
}

const opt = parseOptions();
const remote = opt.server !== null;
/** Each bot sends its own address (X-Forwarded-For): always locally, with --xff remotely. */
const xff = !remote || opt.xff;
const total = opt.rooms * opt.clients;

// ---------------------------------------------------------------------------------------------
// Small helpers

const now = () => performance.now();
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const out = (line) => (opt.json ? process.stderr : process.stdout).write(`${line}\n`);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const wrapAngle = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const sum = (list) => list.reduce((a, b) => a + b, 0);
const mean = (list) => (list.length === 0 ? Number.NaN : sum(list) / list.length);
const median = (list) => {
  if (list.length === 0) return Number.NaN;
  const s = [...list].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const kb = (bytesPerSec) => (bytesPerSec / 1000).toFixed(1);
const mb = (bytes) => (bytes / 1e6).toFixed(0);
const clock = (secs) => {
  const s = Math.round(secs);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function popcount(x) {
  let n = 0;
  for (let v = x >>> 0; v !== 0; v &= v - 1) n++;
  return n;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fatal(msg) {
  console.error(`soak: ${msg}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------------------------
// The server: local child process, HTTP endpoints

/** The local server, when the tool started one. */
let local = null;

process.on('exit', () => {
  if (local && local.child.exitCode === null && local.child.signalCode === null) {
    local.child.kill('SIGKILL');
  }
});
process.on('SIGINT', () => {
  console.error('soak: interrupted');
  process.exit(130);
});
process.on('unhandledRejection', (err) => fatal(`unexpected error: ${err?.stack ?? err}`));

const HTTP_BASE = (() => {
  const u = new URL(opt.url.href);
  u.protocol = u.protocol === 'wss:' ? 'https:' : 'http:';
  u.pathname = '/';
  u.search = '';
  u.hash = '';
  return u;
})();

async function getJson(path, headers = {}) {
  try {
    const res = await fetch(new URL(path, HTTP_BASE), {
      headers,
      signal: AbortSignal.timeout(5000),
    });
    const text = await res.text();
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
    return { status: res.status, body, error: '' };
  } catch (err) {
    return { status: 0, body: null, error: err.cause?.code ?? err.message };
  }
}

const metricsToken = remote ? opt.metricsToken : LOCAL_METRICS_TOKEN;
let metricsReadable = metricsToken !== null;
let metricsFailures = 0;

/** The server's /metrics report, or null when it can't be read. */
async function readMetrics() {
  if (!metricsReadable) return null;
  const r = await getJson('/metrics', { authorization: `Bearer ${metricsToken}` });
  if (r.status === 200 && r.body !== null && typeof r.body.ticks === 'object') return r.body;
  metricsFailures++;
  return null;
}

function portFree(port) {
  return new Promise((done) => {
    const s = createServer();
    s.once('error', () => done(false));
    s.listen(port, '127.0.0.1', () => s.close(() => done(true)));
  });
}

async function startLocal() {
  if (!existsSync(opt.bundle)) usageError(`no server at ${opt.bundle}`);
  if (!(await portFree(opt.port))) fatal(`port ${opt.port} is in use`);
  const env = {
    PATH: process.env.PATH ?? '',
    HOME: process.env.HOME ?? '',
    HOST: '127.0.0.1',
    SERVER_PORT: String(opt.port),
    METRICS_TOKEN: LOCAL_METRICS_TOKEN,
    TRUSTED_PROXIES: '127.0.0.1,::1',
    BOT_FILL: String(opt.botFill),
    COLLISION_DIR: HIFI_DIR,
    MAX_ROOMS: String(Math.max(8, opt.rooms)),
    MAX_CONNECTIONS: String(Math.max(200, total + 16)),
    // No state file: the drain at the end must not leave rooms behind for the next run.
    STATE_FILE: '',
  };
  if (opt.origin !== null) env.ALLOWED_ORIGINS = opt.origin;
  const child = spawn(process.execPath, [opt.bundle], {
    cwd: ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  local = { child, errors: [], warns: [], tail: [], exit: null };
  let partial = '';
  const onData = (chunk) => {
    const lines = (partial + chunk.toString()).split('\n');
    partial = lines.pop() ?? '';
    for (const line of lines) {
      if (/^\S+ ERROR /.test(line)) local.errors.push(line);
      else if (/^\S+ WARN /.test(line)) local.warns.push(line);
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
    const h = await getJson('/healthz');
    if (h.status === 200 && h.body?.ok === true) return;
    if (child.exitCode !== null || child.signalCode !== null || now() > until) {
      fatal(
        `the server did not come up (${h.status || h.error}); its output:\n` +
          local.tail.join('\n'),
      );
    }
    await sleep(200);
  }
}

/** Stops the local server: SIGTERM, then SIGKILL after 7 s. */
async function stopLocal() {
  const child = local.child;
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  const res = await Promise.race([local.exit, sleep(7000).then(() => null)]);
  if (res !== null) return { ...res, forced: false };
  child.kill('SIGKILL');
  return { ...(await local.exit), forced: true };
}

// ---------------------------------------------------------------------------------------------
// Bots

const loaded = (() => {
  try {
    return loadCollisionWorld(HIFI_DIR);
  } catch (err) {
    fatal(`can't load the collision world at ${HIFI_DIR}: ${err.message}`);
  }
})();
const ARENAS = new Map(loaded.level.arenas.map((a) => [a.id, a]));
const scheduler = {
  now,
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle),
};

let ipCount = 0;
/** Made-up addresses from 198.18.0.0/15, the block reserved for benchmarks. */
function nextIp() {
  const k = ipCount++;
  return `198.18.${1 + Math.floor(k / 250)}.${1 + (k % 250)}`;
}

const rooms = [];
const bots = [];
for (let r = 0; r < opt.rooms; r++) {
  const room = { r, code: '', bots: [] };
  rooms.push(room);
  for (let i = 0; i < opt.clients; i++) {
    const bot = {
      n: bots.length,
      room,
      idx: i,
      name: `Soak${r}x${String(i).padStart(2, '0')}`,
      ip: xff ? nextIp() : null,
      client: null,
      connectAt: Number.NaN,
      seatedAt: Number.NaN,
      seated: false,
      /** { code, reason, at, expected } once the link closed. */
      closed: null,
      crashed: null,
      /** Closed or crashed: no more updates. */
      done: false,
      leaving: false,
      httpStatus: 0,
      socketError: '',
      bytesIn: 0,
      bytesOut: 0,
      base: null,
      /** Interpolation samples over the measured time: { n, delayMs, jitterMs }. */
      interp: null,
      end: null,
      teams: new Array(MAX_PLAYERS).fill(null),
      seen: 0,
      hits: 0,
      eliminations: 0,
    };
    room.bots.push(bot);
    bots.push(bot);
  }
}

let measuring = false;

// Connections go through one queue: a short gap between any two and, when every bot shares this
// machine's address, at most --joins-per-ip in any JOIN_PACE_MS.
let gateChain = Promise.resolve();
const recentJoins = [];
function gate() {
  gateChain = gateChain.then(async () => {
    await sleep(JOIN_GAP_MS);
    if (xff) return;
    for (;;) {
      const t = now();
      while (recentJoins.length > 0 && t - recentJoins[0] >= JOIN_PACE_MS) recentJoins.shift();
      if (recentJoins.length < opt.joinsPerIp) break;
      await sleep(JOIN_PACE_MS - (t - recentJoins[0]) + 5);
    }
    recentJoins.push(now());
  });
  return gateChain;
}

async function connect(bot, join) {
  await gate();
  bot.connectAt = now();
  const headers = {};
  if (opt.origin !== null) headers.Origin = opt.origin;
  if (bot.ip !== null) headers['X-Forwarded-For'] = bot.ip;
  const ws = new WebSocket(opt.url.href, { headers, perMessageDeflate: false });
  ws.on('error', (err) => {
    const m = /Unexpected server response: (\d+)/.exec(err.message);
    if (m) bot.httpStatus = Number(m[1]);
    else if (bot.socketError === '') bot.socketError = err.message;
  });
  ws.on('message', (data) => {
    bot.bytesIn += data.byteLength;
  });
  const send = ws.send.bind(ws);
  ws.send = (data, ...rest) => {
    bot.bytesOut += typeof data === 'string' ? Buffer.byteLength(data) : data.byteLength;
    return send(data, ...rest);
  };
  let transport = socketTransport(ws);
  if (opt.lag > 0 || opt.jitter > 0) {
    const seed = (Math.imul(opt.seed, 7919) + bot.n + 1) >>> 0;
    transport = lagsim(transport, rttLag(opt.lag, opt.jitter, seed), scheduler);
  }
  bot.client = new NetClient({
    transport,
    hello: { name: bot.name, join, build: opt.build, world: loaded.hash },
    world: loaded.world,
    input: brain(bot),
    now,
    events: botEvents(bot),
  });
}

function botEvents(bot) {
  const setTeams = (roster) => {
    bot.teams.fill(null);
    for (const e of roster) if (e.id >= 0 && e.id < MAX_PLAYERS) bot.teams[e.id] = e.team;
  };
  return {
    welcome(w) {
      if (!bot.seated) {
        bot.seated = true;
        bot.seatedAt = now();
      }
      if (bot.idx === 0 && bot.room.code === '') bot.room.code = w.room;
      setTeams(w.roster);
    },
    roster: setTeams,
    hit() {
      if (measuring) bot.hits++;
    },
    elimination() {
      if (measuring) bot.eliminations++;
    },
    close(code, reason) {
      bot.closed = { code, reason, at: now(), expected: bot.leaving };
    },
  };
}

/** The slot of the nearest opponent in play and not protected, or -1. */
function nearestOpponent(bot, c, pos) {
  const mine = c.id >= 0 ? bot.teams[c.id] : null;
  let best = -1;
  let bestD = Number.POSITIVE_INFINITY;
  for (const v of c.remotes) {
    if (!v.visible || !v.inPlay || v.protection || v.slot === c.id) continue;
    if (mine !== null && bot.teams[v.slot] === mine) continue;
    const d = (v.x - pos.x) ** 2 + (v.z - pos.z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = v.slot;
    }
  }
  return best;
}

/** The bot's input: one command per tick, from what its NetClient predicts and draws. */
function brain(bot) {
  const rnd = mulberry32((Math.imul(opt.seed, 0x9e3779b1) + Math.imul(bot.n + 1, 7919)) >>> 0);
  const s = {
    tick: 0,
    heading: rnd() * TAU - Math.PI,
    headingAt: 0,
    target: -1,
    retargetAt: 0,
    calmUntil: 0,
    strafe: 1,
    offset: 0,
    strafeAt: 0,
    firing: false,
    burstUntil: 0,
    restUntil: 0,
    crouchUntil: 0,
    sprint: true,
    sprintAt: 0,
    stuckAt: 0,
    stuckX: Number.NaN,
    stuckZ: Number.NaN,
  };
  return (cmd, t) => {
    cmd.moveX = 0;
    cmd.moveZ = 0;
    cmd.buttons = 0;
    const c = bot.client;
    if (c === null || !c.ready || bot.leaving) return;
    const p = c.state;
    if (!p.alive) return;
    s.tick++;
    const pos = p.pos;
    if (t >= s.stuckAt) {
      if (Number.isFinite(s.stuckX) && Math.hypot(pos.x - s.stuckX, pos.z - s.stuckZ) < 0.5) {
        // Stuck against something: turn away and ignore opponents for a moment.
        s.heading = wrapAngle(s.heading + Math.PI / 2 + rnd() * Math.PI);
        s.headingAt = t + 1500 + rnd() * 1500;
        s.calmUntil = s.headingAt;
        s.target = -1;
      }
      s.stuckX = pos.x;
      s.stuckZ = pos.z;
      s.stuckAt = t + 1000;
    }
    if (t >= s.retargetAt) {
      s.retargetAt = t + 300 + rnd() * 400;
      s.target = t < s.calmUntil ? -1 : nearestOpponent(bot, c, pos);
    }
    if (t >= s.sprintAt) {
      s.sprint = rnd() < 0.6;
      s.sprintAt = t + 2000 + rnd() * 4000;
    }
    if (t >= s.strafeAt) {
      s.strafe = rnd() < 0.5 ? -1 : 1;
      s.offset = (rnd() - 0.5) * 0.7;
      s.strafeAt = t + 400 + rnd() * 1200;
    }
    const view = s.target >= 0 ? c.remotes[s.target] : undefined;
    const target = view?.visible && view.inPlay ? view : null;
    let yaw = s.heading;
    let pitch = 0;
    let mx = 0;
    let mz = 1;
    let buttons = 0;
    if (target !== null) {
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const dist = Math.hypot(dx, dz);
      yaw = Math.atan2(-dx, -dz);
      if (dist <= FIGHT_M) {
        yaw += (rnd() - 0.5) * 0.06;
        const aimY = target.y + (target.crouch ? 0.8 : 1.25);
        pitch = clamp(Math.atan2(aimY - (pos.y + p.eye), dist) + (rnd() - 0.5) * 0.03, -1.4, 1.4);
        mz = dist > CLOSE_M ? 1 : dist < BACK_OFF_M ? -1 : 0;
        mx = dist > 20 ? s.strafe * 0.4 : s.strafe;
        if (opt.fight && dist <= FIRE_M) {
          if (s.firing && t >= s.burstUntil) {
            s.firing = false;
            s.restUntil = t + 150 + rnd() * 650;
          } else if (!s.firing && t >= s.restUntil) {
            s.firing = true;
            s.burstUntil = t + 250 + rnd() * 900;
          }
          // Let go every fourth tick, so semi-automatic weapons fire again.
          if (s.firing && s.tick % 4 !== 0) buttons |= Btn.ATTACK;
          buttons |= Btn.ADS;
        } else if (dist > 20 && s.sprint) {
          buttons |= Btn.SPRINT;
        }
        if (t >= s.crouchUntil && rnd() < 0.002) s.crouchUntil = t + 500 + rnd() * 1500;
        if (t < s.crouchUntil) buttons |= Btn.CROUCH;
        if (rnd() < 0.003) buttons |= Btn.JUMP;
      } else {
        yaw += s.offset;
        if (s.sprint) buttons |= Btn.SPRINT;
        if (rnd() < 0.004) buttons |= Btn.JUMP;
      }
    } else {
      const arena = ARENAS.get(c.match?.arena ?? '');
      if (t >= s.headingAt) {
        const away = arena ? Math.hypot(pos.x - arena.x, pos.z - arena.z) : 0;
        if (arena && away > arena.radius * 0.6) {
          s.heading = Math.atan2(pos.x - arena.x, pos.z - arena.z) + (rnd() - 0.5) * 0.8;
          s.headingAt = t + 1500 + rnd() * 2000;
        } else {
          s.heading += (rnd() - 0.5) * 2.5;
          s.headingAt = t + 1500 + rnd() * 4000;
        }
      }
      yaw = s.heading;
      if (s.sprint) buttons |= Btn.SPRINT;
      if (rnd() < 0.004) buttons |= Btn.JUMP;
    }
    if (rnd() < 0.0015) buttons |= Btn.RELOAD;
    const swap = rnd();
    if (swap < 0.0008) buttons |= Btn.SLOT1;
    else if (swap < 0.0016) buttons |= Btn.SLOT2;
    cmd.moveX = mx;
    cmd.moveZ = mz;
    cmd.yaw = wrapAngle(yaw);
    cmd.pitch = pitch;
    cmd.buttons = buttons;
  };
}

// ---------------------------------------------------------------------------------------------
// The frame loop: every bot's NetClient.update, --fps times a second

const loop = { timer: null, running: false, frames: 0, busyMs: 0 };

function sampleBots() {
  for (const bot of bots) {
    if (bot.done || !bot.seated) continue;
    for (const v of bot.client.remotes) if (v.visible) bot.seen |= 1 << v.slot;
    addInterpSample(bot.interp, bot.client.stats);
  }
}

/** Hits the bots made, and eliminations in their rooms (each bot hears all of its room's). */
function fights() {
  return {
    hits: sum(bots.map((b) => b.hits)),
    elims: sum(rooms.map((room) => Math.max(0, ...room.bots.map((b) => b.eliminations)))),
  };
}

function startLoop() {
  const period = 1000 / opt.fps;
  let next = now();
  loop.running = true;
  const frame = () => {
    if (!loop.running) return;
    const t0 = now();
    for (const bot of bots) {
      if (bot.client === null || bot.done) continue;
      try {
        bot.client.update(t0);
      } catch (err) {
        bot.crashed = err?.stack ?? String(err);
        bot.done = true;
        continue;
      }
      if (bot.closed !== null) bot.done = true;
    }
    loop.frames++;
    if (measuring && loop.frames % SEEN_EVERY === 0) sampleBots();
    const t1 = now();
    loop.busyMs += t1 - t0;
    next += period;
    // Far behind (a long pause): start again from now rather than run frames back to back.
    if (next < t1 - 250) next = t1;
    loop.timer = setTimeout(frame, Math.max(0, next - t1));
  };
  loop.timer = setTimeout(frame, 0);
}

function stopLoop() {
  loop.running = false;
  clearTimeout(loop.timer);
}

async function waitUntil(pred, ms) {
  const until = now() + ms;
  while (!pred() && now() < until) await sleep(50);
  return pred();
}

/** Every room's bot 0 creates it; then the others join by code. Rooms fill side by side. */
async function seatAll() {
  await Promise.all(
    rooms.map(async (room) => {
      const [first, ...rest] = room.bots;
      await connect(first, { kind: 'create', private: false, mode: opt.mode });
      await waitUntil(() => first.seated || first.done, SEAT_TIMEOUT_MS);
      if (!first.seated) return;
      await Promise.all(rest.map((b) => connect(b, { kind: 'room', code: room.code })));
    }),
  );
  await waitUntil(
    () =>
      bots.every(
        (b) => b.client === null || b.seated || b.done || now() - b.connectAt > SEAT_TIMEOUT_MS,
      ),
    SEAT_TIMEOUT_MS + 1000,
  );
}

function refusal(b) {
  if (b.client === null) return 'never connected: its room was not created';
  if (b.httpStatus !== 0) return `HTTP ${b.httpStatus}`;
  if (b.closed !== null) return `${b.closed.code} '${b.closed.reason}'`;
  return 'no welcome within 30 s';
}

function refusalHint(key) {
  if (key === 'HTTP 429') {
    return (
      'too many sockets or connections from one address: raise MAX_SOCKETS_PER_IP or ' +
      'MAX_JOINS_PER_IP on the server and pass --sockets-per-ip or --joins-per-ip, or use --xff ' +
      'if the server trusts this machine as a proxy'
    );
  }
  if (key === 'HTTP 403')
    return 'the Origin was refused: drop --origin or add it to ALLOWED_ORIGINS';
  if (key === 'HTTP 503') return 'the server is draining';
  if (key.startsWith("4002 'build")) {
    return `the server's CLIENT_BUILDS doesn't list --build ${opt.build}: pass one it lists`;
  }
  if (key.startsWith("4002 'protocol")) return 'the server speaks another protocol version';
  if (key.startsWith('4003')) {
    return 'the server has another collision bake than packages/saltline/public/campus/hifi';
  }
  if (key.startsWith('4004')) {
    return (
      'someone else took seats in a soak room (they are public), or server bots did: ' +
      'lower --clients'
    );
  }
  if (key.startsWith('4005')) return 'the room closed before its bots arrived';
  if (key === "4008 'room limit'") {
    return (
      'too many rooms created from one address (MAX_ROOMS_PER_IP): raise it and pass ' +
      '--rooms-per-ip, or wait for rooms from an earlier run to close (a minute after emptying)'
    );
  }
  if (key === "4008 'seat limit'") {
    return (
      'too many seats from one address (MAX_SEATS_PER_IP): raise it and pass --seats-per-ip, ' +
      'or use --xff if the server trusts this machine as a proxy'
    );
  }
  if (key === "4008 'server full'")
    return 'every room slot or connection is taken (MAX_ROOMS, MAX_CONNECTIONS)';
  if (key.startsWith('4008')) return 'the server refused to open the room';
  if (key.startsWith('1006')) return 'the link dropped (network, or a proxy in the way)';
  return '';
}

// ---------------------------------------------------------------------------------------------
// Results

function pooledErrors(list) {
  const pool = new ErrorStats();
  let exact = pool.bins instanceof Uint32Array;
  for (const b of list) {
    const e = b.client.errors;
    if (!(e.bins instanceof Uint32Array) || e.bins.length !== pool.bins?.length) exact = false;
    if (!exact) break;
    pool.count += e.count;
    pool.zeros += e.zeros;
    pool.sum += e.sum;
    pool.max = Math.max(pool.max, e.max);
    for (let i = 0; i < e.bins.length; i++) pool.bins[i] += e.bins[i];
  }
  if (exact) {
    return { count: pool.count, zeros: pool.zeros, p99: pool.p99, max: pool.max, pooled: true };
  }
  // ErrorStats changed shape: the largest p99 of any bot bounds the pooled p99 from above.
  const errs = list.map((b) => b.client.errors);
  return {
    count: sum(errs.map((e) => e.count)),
    zeros: sum(errs.map((e) => e.zeros)),
    p99: Math.max(0, ...errs.map((e) => e.p99)),
    max: Math.max(0, ...errs.map((e) => e.max)),
    pooled: false,
  };
}

function slopePerHour(points) {
  if (points.length < 3) return Number.NaN;
  const mx = mean(points.map((p) => p.x));
  const my = mean(points.map((p) => p.y));
  let num = 0;
  let den = 0;
  for (const p of points) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  return den > 0 ? (num / den) * 3600 : Number.NaN;
}

function diffCounts(a = {}, b = {}) {
  const outMap = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = (b[key] ?? 0) - (a[key] ?? 0);
    if (d !== 0) outMap[key] = d;
  }
  return outMap;
}

const fmtCounts = (o) => {
  const parts = Object.entries(o).map(([k, n]) => `${k} ×${n}`);
  return parts.length === 0 ? 'none' : parts.join(', ');
};

function evaluate(run) {
  const { m0, samples, tStart, tEnd, seatMs, freed, serverExit, after } = run;
  const secs = (tEnd - tStart) / 1000;
  const checks = [];
  const warnings = [];
  const check = (name, ok, value, limit, detail = '') => {
    checks.push({
      name,
      status: ok === null ? 'not checked' : ok ? 'pass' : 'fail',
      value,
      limit,
      detail,
    });
  };
  const withM = samples.filter((s) => s.m !== null);
  const mEnd = withM.at(-1)?.m ?? null;
  const serverSide = m0 !== null && mEnd !== null;
  const noMetrics =
    remote && metricsToken === null ? 'no --metrics-token or METRICS_TOKEN' : '/metrics unreadable';

  // Seats and links.
  const seated = bots.filter((b) => b.seated);
  check(
    'seated',
    seated.length === total,
    `${seated.length}/${total}`,
    'all',
    `in ${(seatMs / 1000).toFixed(1)} s`,
  );
  const crashed = bots.filter((b) => b.crashed !== null);
  check(
    'NetClient errors',
    crashed.length === 0,
    String(crashed.length),
    '0',
    crashed.length > 0 ? `${crashed[0].name}: ${crashed[0].crashed.split('\n')[0]}` : '',
  );
  const unexpected = new Map();
  for (const b of bots) {
    if (b.closed === null || b.closed.expected) continue;
    const key = `${b.closed.code} '${b.closed.reason}'`;
    unexpected.set(key, (unexpected.get(key) ?? 0) + 1);
  }
  const closeCount = sum([...unexpected.values()]);
  check(
    'unexpected closes',
    closeCount === 0,
    String(closeCount),
    '0',
    [...unexpected].map(([k, n]) => `${k} ×${n}`).join(', '),
  );

  // Server tick.
  const windows = samples.filter(
    (s, i) =>
      s.m !== null &&
      ((i + 1) % WINDOW_SAMPLES === 0 ||
        (i === samples.length - 1 && (i + 1) % WINDOW_SAMPLES !== 0)),
  );
  // Rooms with someone connected at the end (an empty room from an earlier run may linger).
  const roomsInPlay =
    (mEnd?.rooms ?? []).filter((r) => typeof r.connected !== 'number' || r.connected > 0).length ||
    opt.rooms;
  let tick = null;
  if (windows.length > 0) {
    tick = {
      avgMs: mean(windows.map((s) => s.m.ticks.avgMs)),
      p99Ms: Math.max(...windows.map((s) => s.m.ticks.p99Ms)),
      p50Ms: median(windows.map((s) => s.m.ticks.p50Ms)),
      maxMs: Math.max(...windows.map((s) => s.m.ticks.maxMs)),
      minutes: windows.length,
      roomsInPlay,
    };
    check(
      'server tick avg',
      tick.avgMs <= BUDGET.tickAvgMs,
      `${tick.avgMs.toFixed(3)} ms`,
      `≤ ${BUDGET.tickAvgMs} ms`,
      `whole server; ${roomsInPlay} room${roomsInPlay === 1 ? '' : 's'} in play, ` +
        `${(tick.avgMs / roomsInPlay).toFixed(3)} ms each; ` +
        `median minute p50 ${tick.p50Ms.toFixed(3)} ms`,
    );
    check(
      'server tick p99',
      tick.p99Ms <= BUDGET.tickP99Ms,
      `${tick.p99Ms.toFixed(3)} ms`,
      `≤ ${BUDGET.tickP99Ms} ms`,
      `worst of ${windows.length} minute${windows.length === 1 ? '' : 's'}; max tick ` +
        `${tick.maxMs.toFixed(2)} ms`,
    );
    if (opt.minutes < 1) {
      warnings.push(
        'the run is under a minute, so the tick figures include the end of the warm-up',
      );
    }
  } else {
    check('server tick avg', null, '-', `≤ ${BUDGET.tickAvgMs} ms`, noMetrics);
    check('server tick p99', null, '-', `≤ ${BUDGET.tickP99Ms} ms`, noMetrics);
  }
  // Where the tick's time goes, and the server's runtime: information, when /metrics has them.
  const phases = phaseSummary(windows.map((s) => s.m.ticks));
  const tickCpu = tickCpuSummary(windows.map((s) => s.m.ticks));
  const runtime = runtimeSummary(
    m0?.runtime ?? null,
    withM.map((s) => s.m.runtime),
  );
  const serverCpu = serverCpuSummary(
    m0?.runtime ?? null,
    withM.map((s) => s.m.runtime),
  );
  let late = null;
  if (serverSide) {
    const count = mEnd.ticks.count - m0.ticks.count;
    const lateTicks = mEnd.ticks.late - m0.ticks.late;
    const skipped = mEnd.ticks.skipped - m0.ticks.skipped;
    const fraction = (lateTicks + skipped) / Math.max(1, count + skipped);
    late = { count, late: lateTicks, skipped, fraction };
    check(
      'late ticks',
      fraction < BUDGET.lateFraction,
      `${(fraction * 100).toFixed(3)} %`,
      `< ${BUDGET.lateFraction * 100} %`,
      `${lateTicks} late and ${skipped} skipped of ${count}`,
    );
  } else {
    check('late ticks', null, '-', `< ${BUDGET.lateFraction * 100} %`, noMetrics);
  }

  // Traffic, counted by the bots.
  const live = bots.filter((b) => b.seated && b.end?.alive === true);
  const downs = live.map((b) => (b.end.bytesIn - b.base.bytesIn) / secs);
  const ups = live.map((b) => (b.end.bytesOut - b.base.bytesOut) / secs);
  let serverRates = null;
  if (serverSide) {
    const players = mean(withM.map((s) => s.m.players));
    const span = mEnd.uptimeS - m0.uptimeS || secs;
    if (players > 0) {
      serverRates = {
        down: (mEnd.traffic.bytesOut - m0.traffic.bytesOut) / span / players,
        up: (mEnd.traffic.bytesIn - m0.traffic.bytesIn) / span / players,
      };
    }
  }
  const traffic = {
    downMean: mean(downs),
    downMax: Math.max(0, ...downs),
    upMean: mean(ups),
    upMax: Math.max(0, ...ups),
    server: serverRates,
  };
  const serverSays = (k) => (serverRates ? `; the server counts ${kb(serverRates[k])}` : '');
  check(
    'down per bot',
    live.length > 0 && traffic.downMean <= BUDGET.downBps,
    `${kb(traffic.downMean)} KB/s`,
    `≤ ${kb(BUDGET.downBps)} KB/s`,
    `busiest bot ${kb(traffic.downMax)}${serverSays('down')}`,
  );
  check(
    'up per bot',
    live.length > 0 && traffic.upMean <= BUDGET.upBps,
    `${kb(traffic.upMean)} KB/s`,
    `≤ ${kb(BUDGET.upBps)} KB/s`,
    `busiest bot ${kb(traffic.upMax)}${serverSays('up')}`,
  );

  // Memory.
  let memory = null;
  const rssPoints = [];
  if (m0 !== null) rssPoints.push({ x: 0, y: m0.rssBytes / 1e6 });
  for (const s of withM) rssPoints.push({ x: s.t, y: s.m.rssBytes / 1e6 });
  if (rssPoints.length > 0) {
    const peak = Math.max(...rssPoints.map((p) => p.y)) * 1e6;
    memory = {
      peakBytes: peak,
      growthBytes: (rssPoints.at(-1).y - rssPoints[0].y) * 1e6,
      mbPerHour: slopePerHour(rssPoints),
    };
    const slope =
      Number.isFinite(memory.mbPerHour) && secs >= 600
        ? `, ${memory.mbPerHour >= 0 ? '+' : ''}${memory.mbPerHour.toFixed(1)} MB/h`
        : '';
    const growthSign = memory.growthBytes >= 0 ? '+' : '';
    const detail = `growth ${growthSign}${mb(memory.growthBytes)} MB${slope}`;
    if (total <= BUDGET.rssBots) {
      check(
        'server memory peak',
        peak < BUDGET.rssBytes,
        `${mb(peak)} MB`,
        `< ${mb(BUDGET.rssBytes)} MB`,
        detail,
      );
    } else {
      check(
        'server memory peak',
        null,
        `${mb(peak)} MB`,
        `< ${mb(BUDGET.rssBytes)} MB`,
        `budgeted for ${BUDGET.rssBots} players; ${detail}`,
      );
    }
  } else {
    check('server memory peak', null, '-', `< ${mb(BUDGET.rssBytes)} MB`, noMetrics);
  }

  // Prediction.
  const errors = pooledErrors(seated);
  const exactShare = ((errors.zeros / Math.max(1, errors.count)) * 100).toFixed(1);
  check(
    'prediction error p99',
    errors.count > 0 && errors.p99 < BUDGET.predictionP99M,
    `${errors.p99.toFixed(3)} m`,
    `< ${BUDGET.predictionP99M} m`,
    `${errors.count} snapshots, ${exactShare} % exact, max ${errors.max.toFixed(2)} m` +
      (errors.pooled ? '' : ' (largest per-bot p99)'),
  );

  // Every bot saw the others in its room.
  const blind = [];
  let watched = 0;
  for (const room of rooms) {
    const inRoom = room.bots.filter((b) => b.seated && b.end?.alive);
    let mask = 0;
    for (const b of inRoom) mask |= 1 << b.client.id;
    for (const b of inRoom) {
      watched++;
      const saw = popcount(b.seen & mask & ~(1 << b.client.id));
      if (saw < inRoom.length - 1) blind.push(`${b.name} saw ${saw} of ${inRoom.length - 1}`);
    }
  }
  check(
    'saw their room',
    blind.length === 0 && watched > 0,
    `${watched - blind.length}/${watched}`,
    'all',
    blind.slice(0, 3).join('; '),
  );

  if (serverSide) {
    const d = mEnd.roomErrors - m0.roomErrors;
    check('room errors', d === 0, String(d), '0', 'rooms closed because their step threw');
  } else {
    check('room errors', null, '-', '0', noMetrics);
  }
  if (local) {
    check(
      'server ERROR lines',
      local.errors.length === 0,
      String(local.errors.length),
      '0',
      local.errors[0] ?? '',
    );
    check(
      'leave frees every seat',
      freed.ok,
      `players ${freed.players ?? '?'}, sockets ${freed.sockets ?? '?'}`,
      '0, 0',
      `after ${(freed.ms / 1000).toFixed(1)} s`,
    );
    check(
      'server exit',
      serverExit.code === 0 && !serverExit.forced,
      serverExit.forced ? 'killed' : String(serverExit.code ?? serverExit.signal),
      '0',
      serverExit.forced ? 'still running 7 s after SIGTERM' : 'after SIGTERM',
    );
  }

  // Information.
  const liveStats = live.map((b) => b.client.stats);
  const delta = (k) => sum(seated.map((b) => b.client.stats[k] - b.base[k]));
  const fought = fights();
  const info = {
    eliminations: fought.elims,
    hits: fought.hits,
    corrections: delta('corrections'),
    snaps: delta('snaps'),
    underruns: delta('underruns'),
    skippedTicks: Math.round(delta('skippedTicks')),
    rttMs: mean(liveStats.map((s) => s.rttMs).filter(Number.isFinite)),
    ...interpMeans(seated.map((b) => b.interp)),
    netcodeMsPerFrame: mean(liveStats.map((s) => s.netcodeMsPerFrame)),
    netcodeMsPerFrameMax: Math.max(0, ...liveStats.map((s) => s.netcodeMsPerFrame)),
    loopFps: run.frames / secs,
    loopBusy: run.busyMs / (secs * 1000),
    eventLoopLagP99Ms: run.eld.p99,
    eventLoopLagMaxMs: run.eld.max,
    metricsFailures,
  };
  if (serverSide) {
    info.serverDropped = mEnd.traffic.dropped - m0.traffic.dropped;
    info.serverDrops = dropsBetween(m0.traffic.drops, mEnd.traffic.drops);
    info.serverClosed = diffCounts(m0.connections.closed, mEnd.connections.closed);
    info.serverRejected = diffCounts(m0.connections.rejected, mEnd.connections.rejected);
    info.server = { version: mEnd.version, node: mEnd.node };
    const dropWarning = dropsWarning(info.serverDropped, info.serverDrops);
    if (dropWarning !== null) warnings.push(dropWarning);
  }
  if (local) {
    info.serverWarnLines = local.warns.length;
    info.serverWarnFirst = local.warns.slice(0, 3);
  }
  if (after !== null) info.playersAfterLeave = after.players;
  if (info.loopBusy > 0.7) {
    warnings.push(
      `the bots' loop was busy ${(info.loopBusy * 100).toFixed(0)} % of the time: the bots may ` +
        'lag behind (try --fps 30 or fewer bots); the server-side figures are unaffected',
    );
  }
  if (info.eventLoopLagP99Ms > 50) {
    warnings.push(
      `this process's event loop was held up to ${info.eventLoopLagP99Ms.toFixed(0)} ms (p99)`,
    );
  }
  if (metricsFailures > 0) warnings.push(`/metrics failed to answer ${metricsFailures} times`);
  if (info.eliminations === 0 && opt.fight && secs >= 60) {
    warnings.push('no eliminations: the bots never fought');
  }
  return {
    checks,
    warnings,
    info,
    tick,
    phases,
    tickCpu,
    runtime,
    serverCpu,
    late,
    traffic,
    memory,
    errors,
    secs,
  };
}

// ---------------------------------------------------------------------------------------------
// Main

async function main() {
  const lagText =
    opt.lag > 0 || opt.jitter > 0 ? `${opt.lag} ± ${opt.jitter} ms lag` : 'no added lag';
  out(
    `soak: ${opt.rooms} room${opt.rooms === 1 ? '' : 's'} × ${opt.clients} bots (${total}), ` +
      `${opt.mode}, ${opt.minutes} min measured after a ${opt.warmup} s warm-up, ${opt.fps} fps, ` +
      `${lagText}${opt.fight ? '' : ', no fighting'}`,
  );
  if (remote && !opt.xff) {
    if (total > opt.socketsPerIp) {
      console.error(
        `soak: the run needs ${total} sockets from this address, but the server allows ` +
          `${opt.socketsPerIp} (MAX_SOCKETS_PER_IP). Raise it on the server and pass ` +
          '--sockets-per-ip, run fewer bots, or use --xff if the server trusts this machine.',
      );
      process.exit(2);
    }
    if (total > opt.seatsPerIp) {
      console.error(
        `soak: the run seats ${total} bots from this address, but the server allows ` +
          `${opt.seatsPerIp} (MAX_SEATS_PER_IP). Raise it on the server and pass ` +
          '--seats-per-ip, run fewer bots, or use --xff if the server trusts this machine.',
      );
      process.exit(2);
    }
    if (opt.rooms > opt.roomsPerIp) {
      console.error(
        `soak: the run creates ${opt.rooms} rooms from this address, but the server allows ` +
          `${opt.roomsPerIp} (MAX_ROOMS_PER_IP). Raise it on the server and pass --rooms-per-ip, ` +
          'or run fewer rooms.',
      );
      process.exit(2);
    }
    const waits = Math.floor((total - 1) / opt.joinsPerIp);
    out(
      `  every bot comes from this machine's address, so the server needs MAX_SOCKETS_PER_IP and ` +
        `MAX_SEATS_PER_IP ≥ ${total} (seats held from an earlier run count until their hold ends), ` +
        `MAX_ROOMS_PER_IP ≥ ${opt.rooms} (rooms from an earlier run count until they ` +
        `close) and room for ${total} more connections (MAX_CONNECTIONS) and ${opt.rooms} more ` +
        `rooms (MAX_ROOMS); connections are paced to ${opt.joinsPerIp} per 10 s ` +
        `(MAX_JOINS_PER_IP), so seating takes about ${Math.round((waits * JOIN_PACE_MS) / 1000)} s`,
    );
  }
  if (!remote) await startLocal();
  const health = await getJson('/healthz');
  if (health.status !== 200 || health.body?.ok !== true) {
    fatal(`${new URL('/healthz', HTTP_BASE)} answered ${health.status || health.error}`);
  }
  const h = health.body;
  if (h.world !== loaded.hash) {
    fatal(
      `the server's collision world ${String(h.world).slice(0, 12)} is not this checkout's ` +
        `${loaded.hash.slice(0, 12)} (${relative(ROOT, HIFI_DIR)}): every bot would be ` +
        'refused (4003)',
    );
  }
  let m0 = await readMetrics();
  if (m0 === null && metricsReadable) {
    if (!remote) fatal('/metrics did not answer with the token the tool gave the server');
    out(
      `  warning: /metrics refused the token from ${opt.metricsTokenFrom}; the server-side ` +
        'budgets will not be checked',
    );
    metricsReadable = false;
  }
  const where = remote
    ? opt.url.href
    : `local ${relative(ROOT, opt.bundle)} on ${opt.url.href}, bot fill ${opt.botFill}`;
  const hint = metricsToken === null ? ' (pass --metrics-token or set METRICS_TOKEN)' : '';
  out(
    `  server: ${where} (${h.version}, Node ${h.node}, world ${loaded.hash.slice(0, 8)})` +
      (metricsReadable ? '' : `; /metrics not readable${hint}`),
  );

  const eld = monitorEventLoopDelay({ resolution: ELD_RESOLUTION_MS });
  eld.enable();
  startLoop();
  const seatStart = now();
  await seatAll();
  const seatMs = now() - seatStart;
  const unseated = bots.filter((b) => !b.seated);
  if (unseated.length > 0) {
    const groups = new Map();
    for (const b of unseated) {
      const key = refusal(b);
      groups.set(key, (groups.get(key) ?? 0) + 1);
    }
    console.error(`soak: ${unseated.length} of ${total} bots were not seated:`);
    for (const [key, n] of groups) {
      const hint = refusalHint(key);
      console.error(`  ${n} × ${key}${hint ? ` — ${hint}` : ''}`);
    }
    const errs = [...new Set(unseated.map((b) => b.socketError).filter(Boolean))];
    if (errs.length > 0) console.error(`  socket errors: ${errs.slice(0, 3).join('; ')}`);
    stopLoop();
    for (const b of bots) {
      if (b.client !== null && b.client.phase !== 'closed') b.client.leave();
    }
    await sleep(500);
    if (local) await stopLocal();
    process.exit(1);
  }
  out(
    `  seated ${total} bots in ${(seatMs / 1000).toFixed(1)} s; rooms ` +
      `${rooms.map((r) => r.code).join(' ')}`,
  );

  if (opt.warmup > 0) await sleep(opt.warmup * 1000);

  // Measure.
  m0 = await readMetrics();
  for (const b of bots) {
    const st = b.client.stats;
    b.client.errors.reset();
    b.base = {
      bytesIn: b.bytesIn,
      bytesOut: b.bytesOut,
      corrections: st.corrections,
      snaps: st.snaps,
      underruns: st.underruns,
      skippedTicks: st.skippedTicks,
    };
    b.seen = 0;
    b.interp = { n: 0, delayMs: 0, jitterMs: 0 };
  }
  eld.reset();
  const framesStart = loop.frames;
  loop.busyMs = 0;
  measuring = true;
  const tStart = now();
  const endAt = tStart + opt.minutes * 60_000;
  const samples = [];
  let printed = {
    t: 0,
    bytesIn: sum(bots.map((b) => b.bytesIn)),
    bytesOut: sum(bots.map((b) => b.bytesOut)),
    lateTicks: m0 ? m0.ticks.late + m0.ticks.skipped : 0,
    hits: 0,
    elims: 0,
  };
  let tEnd = endAt;
  for (let k = 1; ; k++) {
    const due = Math.min(endAt, tStart + k * SAMPLE_MS);
    await sleep(Math.max(0, due - now()));
    const last = due >= endAt;
    const at = now();
    if (last) {
      tEnd = at;
      measuring = false;
      for (const b of bots) b.end = { bytesIn: b.bytesIn, bytesOut: b.bytesOut, alive: !b.done };
    }
    const liveNow = bots.filter((b) => !b.done).length;
    const sample = {
      t: (at - tStart) / 1000,
      m: await readMetrics(),
      live: liveNow,
      bytesIn: sum(bots.map((b) => b.bytesIn)),
      bytesOut: sum(bots.map((b) => b.bytesOut)),
    };
    samples.push(sample);
    if (opt.verbose || last || k % WINDOW_SAMPLES === 0) {
      const dt = Math.max(0.001, sample.t - printed.t);
      const per = Math.max(1, liveNow);
      const parts = [];
      const m = sample.m;
      let lateNow = printed.lateTicks;
      if (m !== null) {
        const tk = m.ticks;
        lateNow = tk.late + tk.skipped;
        parts.push(
          `tick avg ${tk.avgMs.toFixed(3)} p50 ${tk.p50Ms.toFixed(3)} p99 ${tk.p99Ms.toFixed(3)} ` +
            `max ${tk.maxMs.toFixed(2)} ms`,
          `late +${lateNow - printed.lateTicks}`,
          `players ${m.players}`,
          `rss ${mb(m.rssBytes)} MB`,
        );
      }
      const closes = bots.filter((b) => b.closed !== null && !b.closed.expected).length;
      const fought = fights();
      parts.push(
        `bots ${liveNow}/${total}`,
        `down ${kb((sample.bytesIn - printed.bytesIn) / dt / per)} up ` +
          `${kb((sample.bytesOut - printed.bytesOut) / dt / per)} KB/s per bot`,
        `hits +${fought.hits - printed.hits}`,
        `eliminations +${fought.elims - printed.elims}`,
        `closes ${closes}`,
      );
      out(`  ${clock(sample.t)}  ${parts.join(', ')}`);
      const indent = ' '.repeat(clock(sample.t).length + 4);
      const phaseLine = phasesText(m?.ticks?.phases);
      if (phaseLine !== '') out(`${indent}phases avg/p99/slow ms: ${phaseLine}`);
      const tickCpuLine = tickCpuText(m?.ticks);
      if (tickCpuLine !== '') out(`${indent}tick CPU avg/p99/slow ms: ${tickCpuLine}`);
      const runtimeLine = runtimeText(m?.runtime);
      if (runtimeLine !== '') out(`${indent}${runtimeLine}`);
      const cpuLine = cpuText(m?.runtime);
      if (cpuLine !== '') out(`${indent}${cpuLine}`);
      printed = {
        t: sample.t,
        bytesIn: sample.bytesIn,
        bytesOut: sample.bytesOut,
        lateTicks: lateNow,
        hits: fought.hits,
        elims: fought.elims,
      };
    }
    if (last) break;
  }
  const frames = loop.frames - framesStart;
  const busyMs = loop.busyMs;
  const eldLag = (ns) => Math.max(0, ns / 1e6 - ELD_RESOLUTION_MS);
  const eldStats = { p99: eldLag(eld.percentile(99)), max: eldLag(eld.max) };
  eld.disable();

  // Leave: every bot leaves, the loop runs on until the leaves are through.
  for (const b of bots) {
    if (b.done) continue;
    b.leaving = true;
    b.client.leave();
  }
  await sleep(1000 + opt.lag + opt.jitter);
  stopLoop();
  let freed = null;
  let after = null;
  let serverExit = null;
  if (local) {
    const t0 = now();
    let m = null;
    for (;;) {
      m = await readMetrics();
      if ((m?.players === 0 && m?.sockets === 0) || now() - t0 > 5000) break;
      await sleep(100);
    }
    freed = {
      ok: m?.players === 0 && m?.sockets === 0,
      players: m?.players ?? null,
      sockets: m?.sockets ?? null,
      ms: now() - t0,
    };
    serverExit = await stopLocal();
  } else {
    after = await readMetrics();
  }

  const res = evaluate({
    m0,
    samples,
    tStart,
    tEnd,
    seatMs,
    freed,
    serverExit,
    after,
    frames,
    busyMs,
    eld: eldStats,
  });
  const failed = res.checks.filter((c) => c.status === 'fail');
  const pass = failed.length === 0;
  if (opt.json) {
    console.log(
      JSON.stringify({
        pass,
        server: remote
          ? opt.url.href
          : { bundle: relative(ROOT, opt.bundle), url: opt.url.href, botFill: opt.botFill },
        world: loaded.hash,
        load: {
          rooms: opt.rooms,
          clients: opt.clients,
          bots: total,
          mode: opt.mode,
          minutes: opt.minutes,
          warmupS: opt.warmup,
          lagMs: opt.lag,
          jitterMs: opt.jitter,
          fps: opt.fps,
          fight: opt.fight,
          seed: opt.seed,
        },
        seating: { seconds: seatMs / 1000, rooms: rooms.map((r) => r.code) },
        measuredS: res.secs,
        budget: BUDGET,
        checks: res.checks,
        tick: res.tick,
        phases: res.phases,
        tickCpu: res.tickCpu,
        runtime: res.runtime,
        serverCpu: res.serverCpu,
        late: res.late,
        traffic: res.traffic,
        memory: res.memory,
        prediction: res.errors,
        info: res.info,
        warnings: res.warnings,
        samples: samples.map((s) => ({
          t: s.t,
          live: s.live,
          ticks: s.m?.ticks ?? null,
          players: s.m?.players ?? null,
          rssBytes: s.m?.rssBytes ?? null,
          runtime: s.m?.runtime ?? null,
        })),
      }),
    );
  } else {
    const label = { pass: 'PASS', fail: 'FAIL', 'not checked': 'n/c ' };
    const width = (key) => Math.max(...res.checks.map((c) => c[key].length)) + 2;
    const [wName, wValue, wLimit] = [width('name'), width('value'), width('limit')];
    out(`results over ${clock(res.secs)} measured:`);
    for (const c of res.checks) {
      const line =
        `  ${label[c.status]}  ${c.name.padEnd(wName)}${c.value.padEnd(wValue)}` +
        `${c.limit.padEnd(wLimit)}${c.detail}`;
      out(line.trimEnd());
    }
    const i = res.info;
    out('information:');
    out(
      `  ${i.eliminations} eliminations, ${i.hits} hits; client corrections ${i.corrections}, ` +
        `snaps ${i.snaps}, underruns ${i.underruns}, skipped ticks ${i.skippedTicks}`,
    );
    out(
      `  rtt ${Number.isFinite(i.rttMs) ? i.rttMs.toFixed(1) : '?'} ms on average; netcode ` +
        `${i.netcodeMsPerFrame.toFixed(3)} ms per frame on average, ` +
        `${i.netcodeMsPerFrameMax.toFixed(3)} at most; loop ${i.loopFps.toFixed(1)} fps, busy ` +
        `${(i.loopBusy * 100).toFixed(0)} %; event-loop lag p99 ` +
        `${i.eventLoopLagP99Ms.toFixed(1)} ms, max ${i.eventLoopLagMaxMs.toFixed(0)} ms`,
    );
    out(`  ${interpText(i)}`);
    if (res.phases !== null) {
      out(
        `  server tick phases, avg/p99/slow ms over ${res.tick.minutes} min: ` +
          phasesText(res.phases),
      );
    }
    if (res.tickCpu !== null) {
      out(
        `  server tick CPU, avg/p99/slow ms over ${res.tick.minutes} min: ` +
          tickCpuText(res.tickCpu),
      );
    }
    if (res.runtime !== null) out(`  server runtime: ${runtimeSummaryText(res.runtime)}`);
    if (res.serverCpu !== null) {
      const n = res.serverCpu.minutes;
      out(
        `  server CPU over ${n} server minute${n === 1 ? '' : 's'}: ` +
          serverCpuSummaryText(res.serverCpu),
      );
    }
    if (res.phases === null && res.runtime === null && res.tick !== null) {
      out("  server tick phases and runtime: not in this server's /metrics");
    }
    if (i.serverDropped !== undefined) {
      out(
        `  server: ${droppedText(i.serverDropped, i.serverDrops)}; closed ` +
          `${fmtCounts(i.serverClosed)}; refused ${fmtCounts(i.serverRejected)}`,
      );
    }
    if (i.serverWarnLines !== undefined) {
      out(`  server WARN lines: ${i.serverWarnLines}`);
      for (const line of i.serverWarnFirst) out(`    ${line}`);
    }
    if (i.playersAfterLeave !== undefined) {
      out(`  players on the server after leaving: ${i.playersAfterLeave}`);
    }
    for (const w of res.warnings) out(`  warning: ${w}`);
    out(pass ? 'PASS' : `FAIL: ${failed.map((c) => c.name).join(', ')}`);
  }
  process.exit(pass ? 0 : 1);
}

main().catch((err) => fatal(err?.stack ?? String(err)));
