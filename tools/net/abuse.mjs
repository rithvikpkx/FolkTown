#!/usr/bin/env node
/**
 * Abuse test for the game server (packages/server): drives every guard with a misbehaving client
 * and checks the exact close code or HTTP status. After each case it checks that the server is
 * healthy (`/healthz`), that its sockets went back to the baseline, that it logged no error, and
 * that its `/metrics` refusal and close counters moved by exactly what the case caused.
 *
 * Usage: node tools/net/abuse.mjs [options]          (pnpm net:abuse)
 *
 * Servers, one of:
 *   (default)           two in-process servers (startServer) on port 0. "main" has the default
 *                       limits and a 3 s away timeout; "alt" has one room, accepts build abuse-ok
 *                       only, has no practical join limit and a 300 ms keepalive, for the cases
 *                       main's limits would block.
 *   --spawn             the built bundle as two processes on 127.0.0.1 (main and alt as above,
 *                       away 10 s, alt keepalive 1 s).
 *     --bundle FILE       default packages/server/dist/server.mjs
 *     --port N            main's port, default 9151
 *     --alt-port N        alt's port, default 9181
 *   --url WS_URL        a running server (also --server). Describe it with:
 *     --alt-url WS_URL    a second server configured like alt (sockets, rooms-full, build, keepalive)
 *     --xff               send X-Forwarded-For (the server must trust this host as a proxy)
 *     --metrics-token T   read /metrics (without it the counter checks are off)
 *     --build ID          the build in each hello (default the first --client-builds, or abuse-test)
 *     --origin URL        the Origin header (default http://localhost:5173)
 *     --hello-s S, --away-s S, --keepalive-s S, --client-builds A,B
 *     --max-connections N, --sockets-per-ip N, --joins-per-ip N, --max-rooms N
 *     --rooms-per-ip N, --private-rooms-per-ip N, --public-room-reserve N
 *   Without --xff every probe shares this host's address, which may keep only --rooms-per-ip
 *   (MAX_ROOMS_PER_IP) rooms it created open at once, and an empty room stays open for a minute.
 *   So cases that create rooms first wait for this host's earlier rooms to close (a few minutes
 *   in all), and rooms-full needs --xff or an --alt-url with fewer rooms.
 *
 * Other: --only a,b   --skip a,b   --list   -v (server log)   -h
 *
 * Exits 0 when every case passes or is skipped, 1 when any fails, 2 for bad arguments. Against
 * --url, counter and socket-baseline mismatches only warn: other people may be connected.
 */
import { spawn } from 'node:child_process';
import { randomBytes, randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createServer, connect as netConnect } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { connect as tlsConnect } from 'node:tls';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { WebSocket } from 'ws';
import { NetClient, socketTransport } from '../../packages/netcode/src/index.ts';
import {
  COMMAND_BYTES,
  COMMAND_HEADER_BYTES,
  createCommandBatch,
  createSnapshot,
  decodeSnapshot,
  encodeCommands,
  encodePing,
  encodePong,
  encodeSnapshot,
  isMatchMode,
  MAX_PLAYERS,
  MsgType,
  PROTOCOL_VERSION,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  SEAT_HOLD_MS,
  Writer,
} from '../../packages/shared/src/net/index.ts';
import {
  Btn,
  createPlayerState,
  DEFAULT_TUNING,
  readPlayerState,
} from '../../packages/sim/src/saltline/index.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const HIFI_DIR = join(ROOT, 'packages/saltline/public/campus/hifi');
/** Upgrades from one address are paced to the join limit over this window (10 s plus slack). */
const JOIN_PACE_MS = 10_250;
const TICK_HZ = 60;
const CASE_TIMEOUT_S = 90;
/** The server's EMPTY_ROOM_MS (packages/server/src/rooms.ts), for targets that don't say. */
const SERVER_EMPTY_ROOM_MS = 60_000;

// ---------------------------------------------------------------------------------------------
// Arguments

const USAGE =
  'usage: node tools/net/abuse.mjs [--spawn [--bundle F] [--port N] [--alt-port N]]\n' +
  '       [--url WS [--alt-url WS] [--xff] [--metrics-token T] ...] [--only a,b] [--skip a,b]\n' +
  '       [--list] [-v]   (every option is in the header of tools/net/abuse.mjs)';

function usageError(msg) {
  console.error(`abuse: ${msg}\n${USAGE}`);
  process.exit(2);
}

function fatal(msg) {
  console.error(`abuse: ${msg}`);
  process.exit(1);
}

function parseOptions() {
  try {
    return parseArgs({
      options: {
        spawn: { type: 'boolean', default: false },
        bundle: { type: 'string', default: 'packages/server/dist/server.mjs' },
        port: { type: 'string', default: '9151' },
        'alt-port': { type: 'string', default: '9181' },
        url: { type: 'string' },
        server: { type: 'string' },
        'alt-url': { type: 'string' },
        xff: { type: 'boolean', default: false },
        'metrics-token': { type: 'string' },
        build: { type: 'string' },
        origin: { type: 'string', default: 'http://localhost:5173' },
        'hello-s': { type: 'string' },
        'away-s': { type: 'string' },
        'keepalive-s': { type: 'string' },
        'client-builds': { type: 'string' },
        'max-connections': { type: 'string' },
        'sockets-per-ip': { type: 'string' },
        'joins-per-ip': { type: 'string' },
        'max-rooms': { type: 'string' },
        'rooms-per-ip': { type: 'string' },
        'private-rooms-per-ip': { type: 'string' },
        'public-room-reserve': { type: 'string' },
        only: { type: 'string' },
        skip: { type: 'string' },
        list: { type: 'boolean', default: false },
        verbose: { type: 'boolean', short: 'v', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    }).values;
  } catch (err) {
    usageError(err.message);
  }
}

const opt = parseOptions();
const urlArg = opt.url ?? opt.server;
const mode = opt.spawn ? 'spawn' : urlArg ? 'url' : 'local';
if (opt.spawn && urlArg) usageError('--spawn and --url are exclusive');
if (opt['alt-url'] && mode !== 'url') usageError('--alt-url needs --url');

/** A numeric option: null when absent; seconds come back as milliseconds. */
function numberOption(name, { min = 1, seconds = false } = {}) {
  const raw = opt[name];
  if (raw === undefined) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min) usageError(`--${name} must be a number of at least ${min}`);
  return seconds ? Math.round(n * 1000) : n;
}

function listOption(name) {
  if (opt[name] === undefined) return null;
  const items = opt[name]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? items : null;
}

// ---------------------------------------------------------------------------------------------
// Small helpers

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const secs = (ms) => `${(ms / 1000).toFixed(2)} s`;

class Skip extends Error {}

function must(ok, msg) {
  if (!ok) throw new Error(msg);
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function rot13(s) {
  return s.replace(/[a-z]/gi, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base);
  });
}

function randomCode() {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

/** Races `promise` against a timer; `onTimeout` runs when the timer wins. */
function withTimeout(promise, ms, onTimeout = () => {}) {
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      onTimeout();
      reject(new Error(`timed out after ${ms / 1000} s`));
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Awaits every promise; throws one error naming every failure. */
async function allChecks(promises) {
  const results = await Promise.allSettled(promises);
  const errors = results
    .filter((r) => r.status === 'rejected')
    .map((r) => (r.reason instanceof Error ? r.reason.message : String(r.reason)));
  if (errors.length === 1) throw new Error(errors[0]);
  if (errors.length > 1) {
    const more = errors.length > 4 ? '; …' : '';
    throw new Error(`${errors.length} checks failed: ${errors.slice(0, 4).join('; ')}${more}`);
  }
  return results.map((r) => r.value);
}

/** Addresses for X-Forwarded-For, from the 198.18.0.0/15 benchmarking range, never repeated. */
let ipSeq = randomInt(1 << 16);
function nextIp() {
  const n = (ipSeq++ % 131_070) + 1;
  return `198.${18 + (n >> 16)}.${(n >> 8) & 255}.${n & 255}`;
}

/** Keeps the upgrades from one address within the target's join limit (when paced). */
class Pacer {
  constructor() {
    this.windows = new Map();
  }

  list(t, ip) {
    const key = `${t.name}|${ip ?? 'own address'}`;
    let list = this.windows.get(key);
    if (!list) {
      list = [];
      this.windows.set(key, list);
    }
    return list;
  }

  async acquire(t, ip, paced = true) {
    const list = this.list(t, ip);
    for (;;) {
      const now = performance.now();
      while (list.length > 0 && now - list[0] >= JOIN_PACE_MS) list.shift();
      if (!paced || list.length < t.joinsPerIp) {
        list.push(now);
        return;
      }
      await sleep(JOIN_PACE_MS - (now - list[0]) + 5);
    }
  }

  /** Waits until no upgrade from this address is left in the window. */
  async clear(t, ip) {
    const list = this.list(t, ip);
    if (list.length === 0) return;
    const wait = list[list.length - 1] + JOIN_PACE_MS - performance.now();
    if (wait > 0) await sleep(wait);
    list.length = 0;
  }
}

const pacer = new Pacer();

// ---------------------------------------------------------------------------------------------
// Room slots: an address may keep MAX_ROOMS_PER_IP rooms it created open at once, and a room
// counts until it closes, a while after its last person left. With --xff every probe has an
// address of its own; without it they all share this host's, so creates wait here for a slot.

/** Notes a welcome in the ledger of rooms this run created on the probe's target. */
function ledgerWelcome(p) {
  const r = p.t.created.get(p.welcome.room);
  if (r) r.seated++;
  else if (p.joinKind === 'create') p.t.created.set(p.welcome.room, { seated: 1, emptyAt: 0 });
}

/** Notes a seated probe's close: when its room is empty, from when it may count down to closing. */
function ledgerClose(p) {
  const r = p.t.created.get(p.welcome.room);
  if (!r || --r.seated > 0) return;
  const { code, reason } = p.closeInfo;
  // A leave or an away close frees the seat at once; any other drop holds it first.
  const freed = (code === 1000 && reason === 'left') || code === 4006;
  r.emptyAt = performance.now() + (freed ? 0 : (p.t.seatHoldMs ?? SEAT_HOLD_MS));
}

/**
 * Without --xff: waits until this host may create `need` more rooms on `t` (Infinity: until
 * every room it created has closed). With /metrics it sees rooms close; otherwise it allows for
 * the seat hold and the empty-room timer. Throws when people still sit in the rooms it waits on.
 */
async function roomSlots(t, need = 1) {
  if (t.xff) return;
  const limit = Math.max(0, t.roomsPerIp - need);
  const closeMs = (t.emptyRoomMs ?? SERVER_EMPTY_ROOM_MS) + 1000;
  const giveUp = performance.now() + closeMs + (t.seatHoldMs ?? SEAT_HOLD_MS) + 10_000;
  let said = false;
  for (;;) {
    const m = t.created.size > 0 ? await metrics(t) : null;
    const listed = Array.isArray(m?.rooms) ? new Set(m.rooms.map((r) => r.code)) : null;
    const now = performance.now();
    let open = 0;
    let soonest = Number.POSITIVE_INFINITY;
    for (const [code, r] of t.created) {
      const closesAt = r.seated > 0 ? Number.POSITIVE_INFINITY : r.emptyAt + closeMs;
      if (listed ? !listed.has(code) : closesAt <= now) {
        t.created.delete(code);
        continue;
      }
      open++;
      soonest = Math.min(soonest, closesAt);
    }
    if (open <= limit) return;
    must(
      soonest < Number.POSITIVE_INFINITY && now < giveUp,
      `${t.name}: this host still has ${open} rooms open (MAX_ROOMS_PER_IP ${t.roomsPerIp})`,
    );
    if (!said) {
      const wait = Math.ceil(Math.max(0, soonest - now) / 1000);
      console.log(`       waiting about ${wait} s for this host's rooms on ${t.name} to close`);
      said = true;
    }
    await sleep(listed ? 1000 : Math.max(100, soonest - now));
  }
}

// ---------------------------------------------------------------------------------------------
// Targets

/** A server under test, with the limits the cases need to know. */
function makeTarget(name, wsUrl, o = {}) {
  let u;
  try {
    u = new URL(wsUrl);
  } catch {
    usageError(`${wsUrl}: not a URL`);
  }
  if (u.protocol !== 'ws:' && u.protocol !== 'wss:') usageError(`${wsUrl}: not ws:// or wss://`);
  const http = new URL(u.href);
  http.protocol = u.protocol === 'wss:' ? 'https:' : 'http:';
  http.pathname = '/';
  http.search = '';
  http.hash = '';
  return {
    name,
    url: u.href,
    http: http.href,
    world: '',
    gone: false,
    strict: true,
    xff: true,
    metricsToken: null,
    build: 'abuse-test',
    origin: opt.origin || null,
    helloMs: 5000,
    awayMs: null,
    keepaliveMs: null,
    clientBuilds: null,
    maxConnections: 200,
    socketsPerIp: 32,
    joinsPerIp: 10,
    maxRooms: 8,
    roomsPerIp: 4,
    privateRoomsPerIp: 3,
    publicRoomReserve: 2,
    /** The mode of a room created without one (DEFAULT_MODE), when known (local mode). */
    defaultMode: null,
    /** How long an empty room stays open and a dropped seat is held, when known (local mode). */
    emptyRoomMs: null,
    seatHoldMs: null,
    /** Rooms this run created here: code → { seated, emptyAt } (see roomSlots). */
    created: new Map(),
    errorLines: [],
    tail: [],
    handle: null,
    child: null,
    exit: null,
    ...o,
  };
}

async function httpReq(t, path, { method = 'GET', token = null } = {}) {
  const headers = {};
  if (token !== null) headers.authorization = `Bearer ${token}`;
  const res = await fetch(new URL(path, t.http), {
    method,
    headers,
    signal: AbortSignal.timeout(5000),
  });
  return { status: res.status, text: await res.text() };
}

async function health(t) {
  try {
    const r = await httpReq(t, '/healthz');
    return { status: r.status, body: parseJson(r.text), error: '' };
  } catch (err) {
    return { status: 0, body: null, error: err.message };
  }
}

async function metrics(t) {
  if (t.metricsToken === null) return null;
  try {
    const r = await httpReq(t, '/metrics', { token: t.metricsToken });
    return r.status === 200 ? parseJson(r.text) : null;
  } catch {
    return null;
  }
}

/** Sends a raw HTTP request; resolves with the socket and the answer's head. */
function rawHttp(t, request) {
  return new Promise((done, fail) => {
    const u = new URL(t.http);
    const secure = u.protocol === 'https:';
    const port = Number(u.port || (secure ? 443 : 80));
    const socket = secure
      ? tlsConnect({ host: u.hostname, port, servername: u.hostname })
      : netConnect({ host: u.hostname, port });
    let text = '';
    let answered = false;
    const timer = setTimeout(() => {
      socket.destroy();
      fail(new Error('no answer within 5 s'));
    }, 5000);
    socket.on(secure ? 'secureConnect' : 'connect', () => socket.write(request));
    socket.on('data', (chunk) => {
      if (answered) return;
      text += chunk.toString('latin1');
      const end = text.indexOf('\r\n\r\n');
      if (end < 0) return;
      answered = true;
      clearTimeout(timer);
      done({ socket, head: text.slice(0, end) });
    });
    socket.on('error', (err) => {
      clearTimeout(timer);
      fail(err);
    });
    socket.on('close', () => {
      clearTimeout(timer);
      fail(new Error(`closed without an answer${text ? `: ${text.slice(0, 60)}` : ''}`));
    });
  });
}

/** An upgrade request by hand: without `key` it is malformed; with one it is a valid handshake. */
async function rawUpgrade(x, t, { ip = null, key = null } = {}) {
  const u = new URL(t.http);
  const lines = [
    'GET / HTTP/1.1',
    `Host: ${u.host}`,
    'Upgrade: websocket',
    'Connection: Upgrade',
    'Sec-WebSocket-Version: 13',
  ];
  if (key !== null) lines.push(`Sec-WebSocket-Key: ${key}`);
  if (t.origin !== null) lines.push(`Origin: ${t.origin}`);
  if (ip !== null) lines.push(`X-Forwarded-For: ${ip}`);
  await pacer.acquire(t, ip);
  const r = await rawHttp(t, `${lines.join('\r\n')}\r\n\r\n`);
  x.sockets.add(r.socket);
  return r;
}

const firstLine = (head) => head.split('\r\n')[0];

// ---------------------------------------------------------------------------------------------
// Probe: a WebSocket client that can misbehave

/**
 * A join that opens a room of the probe's own. Private when each probe has its own address;
 * otherwise public, since one address may hold only 3 private rooms and a room it left stays open
 * (and counted) until the empty-room timer closes it.
 */
function ownRoom(t, mode = 'tdm') {
  return { kind: 'create', private: t.xff, mode };
}

function helloFor(t, over = {}) {
  return {
    t: 'hello',
    protocol: PROTOCOL_VERSION,
    build: t.build,
    world: t.world,
    name: 'Abuse',
    join: { kind: 'quick' },
    ...over,
  };
}

class Probe {
  /**
   * @param {object} x the case context
   * @param {object} t the target
   * @param {{label?: string, ip?: string | null, origin?: string | null, autoPong?: boolean,
   *   paced?: boolean}} o `ip` and `origin` default to the target's; null sends no header.
   */
  constructor(x, t, o = {}) {
    this.x = x;
    this.t = t;
    this.label = o.label ?? 'probe';
    this.ip = o.ip !== undefined ? o.ip : t.xff ? nextIp() : null;
    this.origin = o.origin !== undefined ? o.origin : t.origin;
    this.autoPong = o.autoPong ?? true;
    this.paced = o.paced ?? true;
    this.ws = null;
    this.status = null;
    this.error = '';
    this.openedAt = 0;
    this.welcome = null;
    this.welcomeAt = 0;
    /** The join kind of the hello sent, for the room ledger. */
    this.joinKind = null;
    this.snapshots = 0;
    this.tick = 0;
    this.teleports = 0;
    this.hasOwn = false;
    this.own = createPlayerState(DEFAULT_TUNING);
    this.snap = createSnapshot();
    this.pongs = 0;
    this.onSnapshot = null;
    this.closeInfo = null;
    this.seq = 0;
    this.writer = new Writer(256);
    this.cmds = createCommandBatch();
    this.timers = new Set();
    this.waiters = new Set();
    x.probes.add(this);
  }

  /** Opens the socket; resolves false when the upgrade was refused (`status` says how). */
  async open() {
    if (this.x.aborted) return false;
    await pacer.acquire(this.t, this.ip, this.paced);
    if (this.x.aborted) return false;
    const headers = {};
    if (this.origin !== null) headers.Origin = this.origin;
    if (this.ip !== null) headers['X-Forwarded-For'] = this.ip;
    const ws = new WebSocket(this.t.url, {
      headers,
      perMessageDeflate: false,
      autoPong: this.autoPong,
      handshakeTimeout: 5000,
    });
    this.ws = ws;
    return new Promise((done) => {
      ws.on('open', () => {
        this.openedAt = performance.now();
        done(true);
      });
      ws.on('error', (err) => {
        this.error = err.message;
        const m = /Unexpected server response: (\d+)/.exec(err.message);
        if (m) this.status = Number(m[1]);
      });
      ws.on('message', (data, isBinary) => this.onMessage(data, isBinary));
      ws.on('close', (code, reason) => {
        this.closeInfo = { code, reason: reason.toString(), at: performance.now() };
        if (this.welcome !== null) ledgerClose(this);
        this.stopTimers();
        done(false);
        this.notify();
      });
    });
  }

  onMessage(data, isBinary) {
    if (!isBinary) {
      const msg = parseJson(data.toString());
      if (msg?.t === 'welcome') {
        this.welcome = msg;
        this.welcomeAt = performance.now();
        if (Number.isInteger(msg.tick)) this.tick = msg.tick;
        ledgerWelcome(this);
      }
      this.notify();
      return;
    }
    if (data[0] === MsgType.SNAP) {
      try {
        decodeSnapshot(data, this.snap);
      } catch (err) {
        this.error = `bad snapshot: ${err.message}`;
        return;
      }
      this.snapshots++;
      this.tick = this.snap.tick;
      if (this.snap.teleport) this.teleports++;
      if (this.snap.ownLength > 0) {
        readPlayerState(this.snap.ownView, 0, this.own);
        this.hasOwn = true;
      }
      this.onSnapshot?.(this);
    } else if (data[0] === MsgType.PONG) {
      this.pongs++;
    }
    this.notify();
  }

  /** Resolves true once `pred()` holds, or with `pred()` after `ms`. */
  waitFor(pred, ms) {
    if (pred()) return Promise.resolve(true);
    return new Promise((done) => {
      const w = { pred, done, timer: null };
      w.timer = setTimeout(() => {
        this.waiters.delete(w);
        done(Boolean(pred()));
      }, ms);
      this.waiters.add(w);
    });
  }

  notify() {
    for (const w of this.waiters) {
      if (!w.pred()) continue;
      clearTimeout(w.timer);
      this.waiters.delete(w);
      w.done(true);
    }
  }

  async waitWelcome(ms) {
    await this.waitFor(() => this.welcome !== null || this.closeInfo !== null, ms);
    if (this.welcome === null) throw new Error(`${this.label}: no welcome (${this.describe()})`);
    return this.welcome;
  }

  async waitClose(ms) {
    await this.waitFor(() => this.closeInfo !== null, ms);
    return this.closeInfo;
  }

  describe() {
    if (this.status !== null) return `refused ${this.status}`;
    if (this.closeInfo !== null) {
      const { code, reason } = this.closeInfo;
      return `closed ${code}${reason ? ` '${reason}'` : ''}`;
    }
    if (this.welcome !== null) return 'seated and still open';
    if (this.ws?.readyState === WebSocket.OPEN) return 'open and not seated';
    return this.error || 'not open';
  }

  get isOpen() {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  sendText(msg) {
    if (!this.isOpen) return false;
    this.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
    return true;
  }

  sendRaw(bytes) {
    if (!this.isOpen) return false;
    this.ws.send(bytes, { binary: true });
    return true;
  }

  /** Sends `bytes` as a text frame, valid UTF-8 or not. */
  sendTextBytes(bytes) {
    if (!this.isOpen) return false;
    this.ws.send(bytes, { binary: false });
    return true;
  }

  sendHello(over) {
    const hello = helloFor(this.t, over);
    this.joinKind = hello.join?.kind ?? null;
    return this.sendText(hello);
  }

  /** `n` fresh commands (seqs after the last one sent); `fill(cmd, i)` sets the input. */
  sendCommands(n, fill) {
    const first = (this.seq + 1) >>> 0;
    this.seq = (this.seq + n) >>> 0;
    return this.sendCmdsAt(first, n, fill);
  }

  /** `n` commands from seq `first`, without moving the probe's own seq. */
  sendCmdsAt(first, n, fill) {
    for (let i = 0; i < n; i++) {
      const c = this.cmds[i];
      c.seq = (first + i) >>> 0;
      c.moveX = 0;
      c.moveZ = 0;
      c.yaw = 0;
      c.pitch = 0;
      c.buttons = 0;
      c.viewTick = this.tick;
      fill?.(c, i);
    }
    return this.sendRaw(Buffer.from(encodeCommands(this.writer, this.cmds, n)));
  }

  sendPing() {
    return this.sendRaw(Buffer.from(encodePing(this.writer, performance.now())));
  }

  leave() {
    this.stopTimers();
    return this.sendText({ t: 'leave' });
  }

  /** Runs `fn(probe)` every `ms` while the socket is open; returns a stop function. */
  every(ms, fn) {
    const id = setInterval(() => {
      if (this.isOpen) fn(this);
    }, ms);
    this.timers.add(id);
    return () => {
      clearInterval(id);
      this.timers.delete(id);
    };
  }

  /** One fresh no-op command every `ms`: active, so no away timeout, and no keepalive cut. */
  startKeepAlive(ms = 500) {
    return this.every(ms, () => this.sendCommands(1));
  }

  stopTimers() {
    for (const id of this.timers) clearInterval(id);
    this.timers.clear();
  }

  /** Closes from the client side (no leave: a seat is held) and waits for the close. */
  async closeAndWait(ms = 2000) {
    this.stopTimers();
    const ws = this.ws;
    if (ws === null || this.closeInfo !== null) return;
    if (ws.readyState === WebSocket.OPEN) ws.close(1000);
    else ws.terminate();
    if (!(await this.waitFor(() => this.closeInfo !== null, ms))) {
      ws.terminate();
      await this.waitFor(() => this.closeInfo !== null, 500);
    }
  }

  /** Drops the socket at once (cleanup). */
  cut() {
    this.stopTimers();
    this.onSnapshot = null;
    if (this.ws !== null && this.ws.readyState !== WebSocket.CLOSED) this.ws.terminate();
  }
}

/** Opens a probe, sends its hello and waits for the welcome. Keeps it active unless keep: false. */
async function seat(x, t, over = {}, o = {}) {
  // Before the upgrade: a socket that waits for a slot would meet the hello timeout.
  if (over.join?.kind === 'create') await roomSlots(t);
  const p = new Probe(x, t, o);
  if (!(await p.open())) throw new Error(`${p.label}: upgrade failed (${p.describe()})`);
  p.sendHello(over);
  await p.waitWelcome(5000);
  if (o.keep ?? true) p.startKeepAlive(500);
  return p;
}

function expectClose(p, code, reason) {
  const ci = p.closeInfo;
  const ok = ci !== null && ci.code === code && (reason === undefined || ci.reason === reason);
  const want = `${code}${reason === undefined ? '' : ` '${reason}'`}`;
  must(ok, `${p.label}: expected ${want}, got ${p.describe()}`);
}

async function leaveAndWait(p) {
  p.leave();
  await p.waitClose(3000);
  must(
    p.closeInfo?.code === 1000 && p.closeInfo.reason === 'left',
    `${p.label}: leave answered with ${p.describe()}`,
  );
}

/** Opens a probe, lets `send` misbehave, and expects the server to close with `code`. */
async function refusal(x, t, label, send, code, reason, o = {}) {
  const p = new Probe(x, t, { ...o, label });
  must(await p.open(), `${label}: upgrade failed (${p.describe()})`);
  send(p);
  await p.waitClose(t.helloMs + 2000);
  expectClose(p, code, reason);
  return p;
}

/** A command frame of `count` zeroed commands from seq 1, cut or padded to `length` bytes. */
function cmdFrame(count, length = COMMAND_HEADER_BYTES + count * COMMAND_BYTES) {
  const b = Buffer.alloc(length);
  if (length > 0) b[0] = MsgType.CMD;
  if (length > 1) b[1] = count;
  if (length >= 6) b.writeUInt32LE(1, 2);
  return b;
}

// ---------------------------------------------------------------------------------------------
// Cases

async function caseHttp(x) {
  const t = x.main;
  const h = await httpReq(t, '/healthz');
  must(h.status === 200, `/healthz answered ${h.status}`);
  const body = parseJson(h.text);
  must(body?.ok === true, '/healthz ok is not true');
  must(/^[0-9a-f]{64}$/.test(body.world ?? ''), `/healthz world is ${body.world}`);
  for (const key of ['version', 'node', 'startedAt', 'uptimeS', 'rooms', 'players']) {
    must(key in body, `/healthz has no ${key}`);
  }
  const post = await httpReq(t, '/healthz', { method: 'POST' });
  must(post.status === 405, `POST /healthz answered ${post.status}, expected 405`);
  const nope = await httpReq(t, '/nope');
  must(nope.status === 404, `/nope answered ${nope.status}, expected 404`);
  const bare = await httpReq(t, '/metrics');
  must(bare.status === 404, `/metrics without a token answered ${bare.status}, expected 404`);
  const wrong = await httpReq(t, '/metrics', { token: 'not-the-token' });
  must(wrong.status === 404, `/metrics with a wrong token answered ${wrong.status}, expected 404`);
  const head = `world ${body.world.slice(0, 8)}…, POST 405, /nope 404, /metrics 404 without the token`;
  if (t.metricsToken === null) return `${head}; no --metrics-token to try`;
  const m = await httpReq(t, '/metrics', { token: t.metricsToken });
  must(m.status === 200, `/metrics with the token answered ${m.status}`);
  const mb = parseJson(m.text);
  must(mb?.ticks && mb.connections, '/metrics has no ticks or connections');
  return `${head}, 200 with it`;
}

async function caseOrigin(x) {
  const t = x.main;
  x.rejected(t, 'origin', 2);
  const evil = x.probe(t, { label: 'Origin https://evil.example', origin: 'https://evil.example' });
  const nul = x.probe(t, { label: 'Origin null', origin: 'null' });
  const allowed = x.probe(t, { label: `Origin ${t.origin}` });
  const none = x.probe(t, { label: 'no Origin', origin: null });
  const opened = await Promise.all([evil, nul, allowed, none].map((p) => p.open()));
  must(!opened[0] && evil.status === 403, `${evil.label}: ${evil.describe()}, expected 403`);
  must(!opened[1] && nul.status === 403, `${nul.label}: ${nul.describe()}, expected 403`);
  must(opened[2], `${allowed.label}: ${allowed.describe()}`);
  must(opened[3], `${none.label}: ${none.describe()}`);
  await Promise.all([allowed.closeAndWait(), none.closeAndWait()]);
  return `evil and null get 403; ${t.origin ?? 'none'} and none open`;
}

async function caseBadUpgrade(x) {
  const t = x.main;
  x.rejected(t, 'bad-upgrade');
  const { socket, head } = await rawUpgrade(x, t, { ip: t.xff ? nextIp() : null });
  socket.destroy();
  must(head.startsWith('HTTP/1.1 400'), `answered '${firstLine(head)}', expected HTTP/1.1 400`);
  return `no Sec-WebSocket-Key: '${firstLine(head)}'`;
}

async function caseNoHello(x) {
  const t = x.main;
  x.rejected(t, 'hello-timeout');
  x.closed(t, 4000);
  const p = x.probe(t, { label: 'silent socket' });
  must(await p.open(), `silent socket: ${p.describe()}`);
  await p.waitClose(t.helloMs + 3000);
  expectClose(p, 4000, 'no hello');
  const dt = p.closeInfo.at - p.openedAt;
  must(
    dt >= t.helloMs - 250 && dt <= t.helloMs + 2000,
    `closed ${secs(dt)} after opening, expected about ${secs(t.helloMs)}`,
  );
  return `4000 'no hello' ${secs(dt)} after opening`;
}

async function caseHelloShape(x) {
  const t = x.main;
  const w = t.world;
  const pingFrame = Buffer.from(encodePing(new Writer(128), 1));
  const shapes = [
    ['binary first frame', (p) => p.sendRaw(pingFrame), 4000, 'expected hello', 'bad-hello'],
    ['away first', (p) => p.sendText({ t: 'away' }), 4000, 'expected hello', 'bad-hello'],
    ['not JSON', (p) => p.sendText('hello?'), 4000, 'bad hello', 'bad-hello'],
    ['no join', (p) => p.sendHello({ join: undefined }), 4000, 'bad hello', 'bad-hello'],
    ['7-digit world', (p) => p.sendHello({ world: w.slice(0, 7) }), 4000, 'bad hello', 'bad-hello'],
    ['65-char name', (p) => p.sendHello({ name: 'n'.repeat(65) }), 4000, 'bad hello', 'bad-hello'],
    [
      'room code abc',
      (p) => p.sendHello({ join: { kind: 'room', code: 'abc' } }),
      4000,
      'bad hello',
      'bad-hello',
    ],
    ['resume x', (p) => p.sendHello({ resume: 'x' }), 4000, 'bad hello', 'bad-hello'],
    [
      'create without private',
      (p) => p.sendHello({ join: { kind: 'create', mode: 'tdm' } }),
      4000,
      'bad hello',
      'bad-hello',
    ],
    [
      'quick with mode ctf',
      (p) => p.sendHello({ join: { kind: 'quick', mode: 'ctf' } }),
      4000,
      'bad hello',
      'bad-hello',
    ],
    [
      "protocol '1'",
      (p) => p.sendHello({ protocol: String(PROTOCOL_VERSION) }),
      4000,
      'bad hello',
      'bad-hello',
    ],
    ['protocol 999', (p) => p.sendHello({ protocol: 999 }), 4002, 'protocol mismatch', 'protocol'],
    ['protocol 0', (p) => p.sendHello({ protocol: 0 }), 4002, 'protocol mismatch', 'protocol'],
  ];
  for (const [, , code, , metric] of shapes) {
    x.rejected(t, metric);
    x.closed(t, code);
  }
  await allChecks(
    shapes.map(([label, send, code, reason]) => refusal(x, t, label, send, code, reason)),
  );
  return `${shapes.length} malformed hellos: ${shapes.length - 2} got 4000, 2 got 4002`;
}

async function caseHelloWorld(x) {
  const t = x.main;
  const w = t.world;
  const flipped = (Number.parseInt(w[0], 16) ^ 1).toString(16) + w.slice(1);
  x.rejected(t, 'world');
  x.closed(t, 4003);
  x.closed(t, 1000);
  await refusal(
    x,
    t,
    'changed world hash',
    (p) => p.sendHello({ world: flipped }),
    4003,
    'world mismatch',
  );
  const short = await seat(
    x,
    t,
    { world: w.slice(0, 8), join: ownRoom(t) },
    { label: '8-digit world' },
  );
  await leaveAndWait(short);
  return "a changed hash gets 4003 'world mismatch'; its first 8 digits are seated";
}

async function caseNames(x) {
  const t = x.main;
  const bad = [
    ['a', 'one letter', 'too-short'],
    ['\u200b\u200b\u200b', 'three zero-width spaces', 'too-short'],
    ['x'.repeat(17), '17 letters', 'too-long'],
    [rot13('Fuvg'), 'a blocked word', 'blocked'],
  ];
  x.rejected(t, 'name', bad.length);
  x.closed(t, 4000, bad.length);
  x.closed(t, 1000);
  await allChecks(
    bad.map(([name, label, problem]) =>
      refusal(
        x,
        t,
        `name: ${label}`,
        (p) => p.sendHello({ name, join: ownRoom(t) }),
        4000,
        `name ${problem}`,
      ),
    ),
  );
  const p = await seat(x, t, { name: '  Spaced  ', join: ownRoom(t) }, { label: 'spaced name' });
  const me = p.welcome.roster?.find((r) => r.id === p.welcome.id);
  must(me?.name === 'Spaced', `'  Spaced  ' was seated as ${JSON.stringify(me?.name)}`);
  await leaveAndWait(p);
  return 'short, zero-width, long and blocked names refused; spaces trimmed';
}

async function caseRoomNotFound(x) {
  const t = x.main;
  const code = randomCode();
  x.rejected(t, 'room-not-found');
  x.closed(t, 4005);
  await refusal(
    x,
    t,
    `room ${code}`,
    (p) => p.sendHello({ join: { kind: 'room', code } }),
    4005,
    'room not found',
  );
  return `room ${code}: 4005 'room not found'`;
}

async function caseBuild(x) {
  const t = x.buildTarget;
  const good = t.clientBuilds[0];
  must(!t.clientBuilds.includes('abuse-bad'), 'CLIENT_BUILDS includes abuse-bad');
  x.rejected(t, 'build');
  x.closed(t, 4002);
  x.closed(t, 1000);
  await refusal(
    x,
    t,
    'build abuse-bad',
    (p) => p.sendHello({ build: 'abuse-bad' }),
    4002,
    'build mismatch',
  );
  const p = await seat(x, t, { build: good }, { label: `build ${good}` });
  await leaveAndWait(p);
  return `${t.name}: build abuse-bad gets 4002 'build mismatch'; ${good} is seated`;
}

async function caseRoomsFull(x) {
  const t = x.alt ?? x.main;
  if (!t.xff && t.roomsPerIp <= t.maxRooms) {
    throw new Skip(
      `one address may create ${t.roomsPerIp} rooms (MAX_ROOMS_PER_IP), not ${t.maxRooms + 1}: ` +
        'needs --xff, or an --alt-url with fewer rooms',
    );
  }
  const seated = [];
  let refusedAt = 0;
  for (let i = 1; i <= t.maxRooms + 1 && refusedAt === 0; i++) {
    const p = x.probe(t, { label: `room ${i}` });
    must(await p.open(), `room ${i}: upgrade failed (${p.describe()})`);
    // Public: a private room must leave PUBLIC_ROOM_RESERVE slots free (see private-rooms).
    p.sendHello({ name: `Room${i}`, join: { kind: 'create', private: false, mode: 'tdm' } });
    await p.waitFor(() => p.welcome !== null || p.closeInfo !== null, 5000);
    if (p.welcome !== null) {
      p.startKeepAlive(500);
      seated.push(p);
    } else {
      expectClose(p, 4008, 'server full');
      refusedAt = i;
    }
  }
  must(refusedAt > 0, `${t.maxRooms + 1} rooms were created; MAX_ROOMS is ${t.maxRooms}`);
  x.rejected(t, 'rooms-full');
  x.closed(t, 4008);
  x.closed(t, 1000, seated.length);
  await allChecks(seated.map((p) => leaveAndWait(p)));
  return `${t.name}: room ${refusedAt} got 4008 'server full' after ${seated.length} were created`;
}

async function caseModes(x) {
  const t = x.main;
  const quick = (mode) => (mode === undefined ? { kind: 'quick' } : { kind: 'quick', mode });
  const ffa1 = await seat(x, t, { name: 'Ffa1', join: quick('ffa') }, { label: 'quick ffa 1' });
  const ffa2 = await seat(x, t, { name: 'Ffa2', join: quick('ffa') }, { label: 'quick ffa 2' });
  const tdm = await seat(x, t, { name: 'Tdm1', join: quick('tdm') }, { label: 'quick tdm' });
  const any = await seat(x, t, { name: 'Any1', join: quick() }, { label: 'quick, any mode' });
  const made = await seat(
    x,
    t,
    { name: 'MadeFfa', join: ownRoom(t, 'ffa') },
    { label: 'create ffa' },
  );
  // A client from before the mode picker sends no mode: the room gets the server's default.
  const old = await seat(
    x,
    t,
    { name: 'MadeOld', join: { kind: 'create', private: t.xff } },
    { label: 'create without a mode' },
  );
  const all = [ffa1, ffa2, tdm, any, made, old];
  x.closed(t, 1000, all.length);
  const modeOf = (p) => p.welcome.match?.mode;
  const room = ffa1.welcome.room;
  try {
    must(
      modeOf(ffa1) === 'ffa' && modeOf(ffa2) === 'ffa',
      `quick ffa joined ${modeOf(ffa1)} and ${modeOf(ffa2)}`,
    );
    must(ffa2.welcome.room === room, `the second quick ffa got ${ffa2.welcome.room}, not ${room}`);
    must(modeOf(tdm) === 'tdm', `quick tdm joined ${modeOf(tdm)}`);
    must(tdm.welcome.room !== room, 'quick tdm joined the ffa room');
    must(modeOf(made) === 'ffa', `create ffa opened ${modeOf(made)}`);
    must(made.welcome.room !== room, 'create ffa joined the quick ffa room');
    const fallback = t.defaultMode ?? 'ffa or tdm';
    must(
      t.defaultMode === null ? isMatchMode(modeOf(old)) : modeOf(old) === t.defaultMode,
      `create without a mode opened ${modeOf(old)}, not ${fallback}`,
    );
    must(
      ![room, tdm.welcome.room, made.welcome.room].includes(old.welcome.room),
      `create without a mode joined ${old.welcome.room}, an existing room`,
    );
    must(
      old.welcome.private === t.xff,
      `create without a mode opened a ${old.welcome.private ? 'private' : 'public'} room`,
    );
    if (t.strict) {
      // Any mode: the public room with space and the most people, here the ffa room (two).
      must(
        any.welcome.room === room,
        `quick (any mode) joined ${any.welcome.room} (${modeOf(any)}), not the fullest, ${room}`,
      );
    }
  } finally {
    await allChecks(all.map((p) => leaveAndWait(p)));
  }
  return (
    `two quick ffa shared ${room}; quick tdm got its own room; quick (any) joined the ` +
    `fullest; create ffa opened an ffa room; create without a mode opened ${modeOf(old)}`
  );
}

async function casePrivateLimit(x) {
  const t = x.main;
  const n = t.privateRoomsPerIp;
  if (n < 1) throw new Skip('private rooms are off (MAX_PRIVATE_ROOMS_PER_IP 0)');
  const ip = t.xff ? nextIp() : null;
  const priv = { kind: 'create', private: true, mode: 'tdm' };
  const rooms = [];
  for (let i = 1; i <= n; i++) {
    const label = `private room ${i}`;
    rooms.push(await seat(x, t, { name: `Private${i}`, join: priv }, { ip, label }));
  }
  x.rejected(t, 'private-room-limit');
  x.closed(t, 4008);
  await refusal(
    x,
    t,
    `private room ${n + 1}`,
    (p) => p.sendHello({ name: 'OneMore', join: priv }),
    4008,
    'private room limit',
    { ip },
  );
  const quick = await seat(x, t, { name: 'StillQuick' }, { ip, label: 'quick from that address' });
  x.closed(t, 1000, n + 1);
  await allChecks([...rooms, quick].map((p) => leaveAndWait(p)));
  let again = '';
  if (t.emptyRoomMs !== null) {
    // The rooms left behind close on the empty-room timer; then the address may create again.
    await sleep(t.emptyRoomMs + 1000);
    const p = await seat(x, t, { name: 'Again', join: priv }, { ip, label: 'private room later' });
    x.closed(t, 1000);
    await leaveAndWait(p);
    again = `; another opened once those closed (empty for ${secs(t.emptyRoomMs)})`;
  }
  return (
    `${n} private rooms from one address, the next got 4008 'private room limit'; ` +
    `Quick Play still seated${again}`
  );
}

async function caseRoomLimit(x) {
  const t = x.main;
  const n = t.roomsPerIp;
  if (n >= t.maxRooms) {
    throw new Skip(`MAX_ROOMS_PER_IP (${n}) is not below MAX_ROOMS (${t.maxRooms})`);
  }
  const ip = t.xff ? nextIp() : null;
  const create = (name, priv = false) => ({
    name,
    join: { kind: 'create', private: priv, mode: 'tdm' },
  });
  const seated = [];
  try {
    for (let i = 1; i <= n; i++) {
      seated.push(await seat(x, t, create(`Mine${i}`), { ip, label: `room ${i}` }));
    }
    x.rejected(t, 'room-limit', 2);
    x.closed(t, 4008, 2);
    const more = (p) => p.sendHello(create('OneMore'));
    await refusal(x, t, `room ${n + 1}`, more, 4008, 'room limit', { ip });
    // Checked before the private cap, so a private create gets the same answer.
    const priv = (p) => p.sendHello(create('OneMorePrivate', true));
    await refusal(x, t, 'a private room', priv, 4008, 'room limit', { ip });
    seated.push(await seat(x, t, { name: 'StillQuick' }, { ip, label: 'quick from that address' }));
    if (t.xff) {
      seated.push(await seat(x, t, create('Elsewhere'), { label: 'create from another address' }));
    }
  } finally {
    x.closed(t, 1000, seated.length);
    await allChecks(seated.map((p) => leaveAndWait(p)));
  }
  return (
    `${n} rooms from one address, then a public and a private create got 4008 'room limit'; ` +
    `Quick Play still seated${t.xff ? '; another address still created a room' : ''}`
  );
}

async function caseRoomReserve(x) {
  const t = x.main;
  if (!t.xff) throw new Skip('needs --xff (one address may hold only 3 private rooms)');
  const inUse = async () => {
    const m = await metrics(t);
    return Array.isArray(m?.rooms) ? m.rooms.filter((r) => r.humans > 0).length : null;
  };
  const seated = [];
  let refusedAt = 0;
  let inUseThen = null;
  for (let i = 1; i <= t.maxRooms && refusedAt === 0; i++) {
    const before = await inUse();
    const p = x.probe(t, { label: `private room ${i}` });
    must(await p.open(), `private room ${i}: upgrade failed (${p.describe()})`);
    p.sendHello({ name: `Reserve${i}`, join: { kind: 'create', private: true, mode: 'tdm' } });
    await p.waitFor(() => p.welcome !== null || p.closeInfo !== null, 5000);
    if (p.welcome !== null) {
      p.startKeepAlive(500);
      seated.push(p);
    } else {
      expectClose(p, 4008, 'private rooms full');
      refusedAt = i;
      inUseThen = before;
    }
  }
  must(
    refusedAt > 0,
    `${t.maxRooms} private rooms opened; PUBLIC_ROOM_RESERVE is ${t.publicRoomReserve}`,
  );
  const want = t.maxRooms - t.publicRoomReserve;
  if (inUseThen !== null && t.strict) {
    must(inUseThen === want, `refused with ${inUseThen} rooms in use, expected ${want}`);
  }
  const pub = await seat(
    x,
    t,
    { name: 'StillPublic', join: { kind: 'create', private: false, mode: 'tdm' } },
    { label: 'public room inside the reserve' },
  );
  seated.push(pub);
  x.rejected(t, 'private-rooms-full');
  x.closed(t, 4008);
  x.closed(t, 1000, seated.length);
  await allChecks(seated.map((p) => leaveAndWait(p)));
  return (
    `private room ${refusedAt} got 4008 'private rooms full' with ${inUseThen ?? '?'} of ` +
    `${t.maxRooms} rooms in use (reserve ${t.publicRoomReserve}); a public room still opened`
  );
}

async function casePreHelloLimits(x) {
  const t = x.main;
  x.closed(t, 1009);
  x.closed(t, 1007);
  await allChecks([
    refusal(
      x,
      t,
      '1500 B text before the hello',
      (p) => p.sendTextBytes(Buffer.alloc(1500, 0x61)),
      1009,
      '',
    ),
    refusal(
      x,
      t,
      'invalid UTF-8 before the hello',
      (p) => p.sendTextBytes(Buffer.from([0xc3, 0x28])),
      1007,
    ),
  ]);
  return 'oversize text: 1009; invalid UTF-8: 1007 (both closed by ws)';
}

async function caseRoomFull(x) {
  const t = x.main;
  const host = await seat(x, t, { name: 'Host', join: ownRoom(t) }, { label: 'host' });
  const code = host.welcome.room;
  const guests = await allChecks(
    Array.from({ length: MAX_PLAYERS - 1 }, (_, i) =>
      seat(
        x,
        t,
        { name: `Guest${i + 1}`, join: { kind: 'room', code } },
        { label: `guest ${i + 1}` },
      ),
    ),
  );
  x.rejected(t, 'room-full');
  x.closed(t, 4004);
  x.closed(t, 1000, MAX_PLAYERS);
  await refusal(
    x,
    t,
    `player ${MAX_PLAYERS + 1}`,
    (p) => p.sendHello({ name: 'OneTooMany', join: { kind: 'room', code } }),
    4004,
    'room full',
  );
  await allChecks([host, ...guests].map((p) => leaveAndWait(p)));
  return `room ${code}: ${MAX_PLAYERS} seated; player ${MAX_PLAYERS + 1} got 4004 'room full'`;
}

async function caseTakeover(x) {
  const t = x.main;
  const a = await seat(x, t, { name: 'Owner', join: ownRoom(t) }, { label: 'first tab' });
  must(typeof a.welcome.resume === 'string', 'the welcome has no resume token');
  const b = x.probe(t, { label: 'second tab' });
  must(await b.open(), `second tab: ${b.describe()}`);
  b.sendHello({
    name: 'Owner',
    resume: a.welcome.resume,
    join: { kind: 'room', code: a.welcome.room },
  });
  await b.waitWelcome(5000);
  must(b.welcome.id === a.welcome.id, `second tab got seat ${b.welcome.id}, not ${a.welcome.id}`);
  must(b.welcome.resume !== a.welcome.resume, 'the resume token was not renewed');
  await a.waitClose(3000);
  expectClose(a, 4001, 'taken over');
  x.closed(t, 4001);
  x.closed(t, 1000);
  await leaveAndWait(b);
  return `seat ${a.welcome.id} moved to the second tab; the first got 4001 'taken over'`;
}

async function caseLeave(x) {
  const t = x.main;
  x.closed(t, 1000);
  const p = await seat(x, t, { join: ownRoom(t) }, { label: 'leaver' });
  const code = p.welcome.room;
  const byMetrics = t.metricsToken !== null;
  const humans = async () => (await metrics(t))?.rooms?.find((r) => r.code === code)?.humans ?? 0;
  const players = async () => (await health(t)).body?.players ?? 0;
  let before = 0;
  if (byMetrics) {
    before = await humans();
    must(before === 1, `room ${code} has ${before} people before the leave, expected 1`);
  } else {
    before = await players();
  }
  await leaveAndWait(p);
  const until = performance.now() + 1500;
  for (;;) {
    const freed = byMetrics ? (await humans()) === 0 : (await players()) <= before - 1;
    if (freed) break;
    must(performance.now() < until, 'the seat was still taken 1.5 s after the leave');
    await sleep(100);
  }
  return "1000 'left'; the seat was freed at once";
}

async function caseFrames(x) {
  const t = x.main;
  const moveFrame = cmdFrame(1);
  moveFrame[6] = 0x80;
  const pitchFrame = cmdFrame(1);
  pitchFrame.writeInt16LE(25_000, COMMAND_HEADER_BYTES + 4);
  const nanPing = Buffer.alloc(9);
  nanPing[0] = MsgType.PING;
  nanPing.writeDoubleLE(Number.NaN, 1);
  const longPing = Buffer.concat([Buffer.from(encodePing(new Writer(128), 1)), Buffer.alloc(1)]);
  const frames = [
    ['binary 200 B', (p) => p.sendRaw(cmdFrame(8, 200)), 1009, 'frame too big'],
    ['binary 2000 B', (p) => p.sendRaw(Buffer.alloc(2000, 1)), 1009, ''],
    ['text 1500 B', (p) => p.sendTextBytes(Buffer.alloc(1500, 0x61)), 1009, ''],
    ['empty binary', (p) => p.sendRaw(Buffer.alloc(0)), 1002, 'bad frame'],
    ['type 0x63', (p) => p.sendRaw(Buffer.from([0x63, 1, 1, 0, 0, 0])), 1002, 'bad frame'],
    ['0 commands', (p) => p.sendRaw(cmdFrame(0)), 1002, 'bad frame'],
    ['9 commands', (p) => p.sendRaw(cmdFrame(9)), 1002, 'bad frame'],
    ['8 commands in 18 B', (p) => p.sendRaw(cmdFrame(8, 18)), 1002, 'bad frame'],
    ['moveX -128', (p) => p.sendRaw(moveFrame), 1002, 'bad frame'],
    ['pitch 25000', (p) => p.sendRaw(pitchFrame), 1002, 'bad frame'],
    ['NaN ping', (p) => p.sendRaw(nanPing), 1002, 'bad frame'],
    ['5 B ping', (p) => p.sendRaw(Buffer.from([MsgType.PING, 0, 0, 0, 0])), 1002, 'bad frame'],
    // Bytes after a complete message are a bad frame; only a frame over the size cap is 1009.
    ['10 B ping', (p) => p.sendRaw(longPing), 1002, 'bad frame'],
    ['19 B command', (p) => p.sendRaw(cmdFrame(1, 19)), 1002, 'bad frame'],
    ['text not JSON', (p) => p.sendText('{oops'), 1002, 'bad message'],
    ['unknown message', (p) => p.sendText({ t: 'x' }), 1002, 'bad message'],
    ['second hello', (p) => p.sendHello(), 1002, 'second hello'],
    ['invalid UTF-8 text', (p) => p.sendTextBytes(Buffer.from([0xc3, 0x28])), 1007, ''],
  ];
  for (const [, , code] of frames) x.closed(t, code);
  await allChecks(
    frames.map(async ([label, send, code, reason]) => {
      const p = await seat(x, t, { name: 'Framer' }, { keep: false, label });
      send(p);
      await p.waitClose(3000);
      expectClose(p, code, reason);
    }),
  );
  const tally = {};
  for (const [, , code] of frames) tally[code] = (tally[code] ?? 0) + 1;
  const parts = Object.entries(tally).map(([code, n]) => `${n}×${code}`);
  return `${frames.length} bad frames after the hello: ${parts.join(', ')}`;
}

async function caseRates(x) {
  const t = x.main;
  let frameNo = 0;
  const floods = [
    { label: 'commands', every: 10, keep: false, send: (p) => p.sendCommands(8) },
    {
      label: 'frames',
      every: 10,
      keep: false,
      send: (p) => {
        for (let i = 0; i < 4; i++) {
          frameNo++;
          if (frameNo % 5 === 0) p.sendCommands(1);
          else p.sendCmdsAt(1, 1);
        }
      },
    },
    { label: 'pings', every: 20, keep: true, send: (p) => p.sendPing() },
    { label: 'back messages', every: 20, keep: true, send: (p) => p.sendText({ t: 'back' }) },
  ];
  x.closed(t, 4007, floods.length);
  const results = await allChecks(
    floods.map(async (f) => {
      const p = await seat(x, t, { name: 'Flooder' }, { keep: f.keep, label: `${f.label} flood` });
      const start = performance.now();
      p.every(f.every, f.send);
      await p.waitClose(10_000);
      expectClose(p, 4007, 'rate limit');
      const dt = p.closeInfo.at - start;
      must(dt >= 3500 && dt <= 9000, `${p.label}: closed after ${secs(dt)}, expected 3.5–9 s`);
      return `${f.label} ${secs(dt)}`;
    }),
  );
  return `4007 'rate limit' after: ${results.join(', ')}`;
}

let worldCache;
/** The client's own collision world (for NetClient prediction), or null. */
async function clientWorld(env) {
  if (worldCache !== undefined) return worldCache;
  if (env.localWorld) {
    worldCache = env.localWorld;
    return worldCache;
  }
  try {
    const { loadCollisionWorld } = await import('../../packages/server/src/world.ts');
    worldCache = loadCollisionWorld(HIFI_DIR);
  } catch {
    worldCache = null;
  }
  return worldCache;
}

/** Walks forward while turning slowly. */
function walker() {
  let t0 = -1;
  return (cmd, now) => {
    if (t0 < 0) t0 = now;
    const s = (now - t0) / 1000;
    cmd.moveX = 0;
    cmd.moveZ = 1;
    cmd.pitch = 0;
    cmd.buttons = 0;
    cmd.yaw = ((s * 0.8) % (2 * Math.PI)) - Math.PI;
  };
}

async function caseHonest(x) {
  const t = x.main;
  const world = await clientWorld(x.env);
  if (!world) throw new Skip(`no collision world at ${HIFI_DIR}`);
  if (world.hash !== t.world) {
    throw new Skip(
      `local world ${world.hash.slice(0, 8)} is not the server's ${t.world.slice(0, 8)}`,
    );
  }
  x.closed(t, 1000);
  const m0 = await metrics(t);
  const ip = t.xff ? nextIp() : null;
  await pacer.acquire(t, ip);
  const headers = {};
  if (t.origin !== null) headers.Origin = t.origin;
  if (ip !== null) headers['X-Forwarded-For'] = ip;
  const ws = new WebSocket(t.url, { headers, perMessageDeflate: false });
  ws.on('error', () => {
    // NetClient reports it through the close event.
  });
  let snaps = 0;
  ws.on('message', (data, isBinary) => {
    if (isBinary && new Uint8Array(data)[0] === MsgType.SNAP) snaps++;
  });
  const closes = [];
  const client = new NetClient({
    transport: socketTransport(ws),
    hello: { name: 'Honest', join: { kind: 'quick' }, build: t.build, world: t.world },
    world: world.world,
    input: walker(),
    now: () => performance.now(),
    events: { close: (code, reason) => closes.push(`${code} '${reason}'`) },
  });
  x.clients.add(client);
  const start = performance.now();
  const hitches = [2000, 4500];
  for (;;) {
    const now = performance.now();
    client.update(now);
    if (now - start >= 7000 || closes.length > 0) break;
    if (hitches.length > 0 && now - start >= hitches[0]) {
      hitches.shift();
      await sleep(250);
    } else {
      await sleep(16);
    }
  }
  must(closes.length === 0, `closed: ${closes.join(', ')}`);
  must(client.phase === 'joined', `phase ${client.phase}, expected joined`);
  const rate = client.stats.snapshotRate;
  must(snaps > 150, `${snaps} snapshots in 7 s, expected more than 150`);
  must(rate >= 20, `snapshot rate ${rate.toFixed(1)}/s, expected at least 20`);
  const m1 = await metrics(t);
  const dropped = m0 && m1 ? m1.traffic.dropped - m0.traffic.dropped : null;
  if (dropped !== null && t.strict) {
    must(dropped <= 30, `the server dropped ${dropped} of its frames or commands (at most 30)`);
  }
  client.leave();
  client.update(performance.now());
  must(closes[0] === "1000 'left'", `leave reported ${closes[0] ?? 'nothing'}`);
  const e = client.errors;
  return (
    `${snaps} snapshots (${rate.toFixed(1)}/s), rtt ${client.stats.rttMs.toFixed(0)} ms, ` +
    `prediction error p99 ${(e.p99 * 100).toFixed(1)} cm, ${dropped ?? '?'} dropped by the server`
  );
}

/** Sprint speeds are measured over windows of at least this many ticks (half a second). */
const SPEED_WINDOW_TICKS = 30;
/** How close to the sprint speed the honest leg must run, and how far any run may beat it. */
const SPEED_TOLERANCE = 0.03;
/** A step between two snapshots may beat the sprint speed by the tolerance plus this, m. */
const SPEED_STEP_SLACK_M = 0.05;
/** How long each leg runs, ms. */
const SPEED_LEG_MS = 1500;
/** Commands the honest leg keeps ahead of the server's tick, as a real client's lead does. */
const SPEED_LEAD = 4;
/**
 * The flood leg's sideways move. With 1 forward it is the longest move the codec carries (76/127
 * by 1, length 1.17) that sprints both before and after the sim caps the move at length 1:
 * uncapped it would run at 1.17 times the sprint speed.
 */
const FLOOD_MOVE_X = 76 / 127;

/**
 * Runs `p` for SPEED_LEG_MS at `yaw` with `moveX` sideways, 1 forward and SPRINT, and returns its
 * snapshots ({tick, x, z, ground, seg}; seg counts teleports). The honest pace is one command per
 * tick, SPEED_LEAD ahead; the flood is 8 commands every 16 ms.
 */
async function sprintLeg(p, yaw, moveX, flood) {
  const samples = [];
  let seg = 0;
  p.onSnapshot = (q) => {
    if (q.snap.teleport) seg++;
    if (!q.hasOwn) return;
    const pos = q.own.pos;
    samples.push({ tick: q.tick, x: pos.x, z: pos.z, ground: q.own.onGround, seg });
  };
  const fill = (c) => {
    c.moveX = moveX;
    c.moveZ = 1;
    c.yaw = yaw;
    c.buttons = Btn.SPRINT;
  };
  const start = performance.now();
  let sent = 0;
  const send = () => {
    if (flood) {
      p.sendCommands(8, fill);
      return;
    }
    const due = SPEED_LEAD + Math.floor(((performance.now() - start) * TICK_HZ) / 1000) - sent;
    const n = Math.min(due, 8);
    if (n > 0) {
      p.sendCommands(n, fill);
      sent += n;
    }
  };
  send();
  const stop = p.every(flood ? 16 : 4, send);
  await sleep(SPEED_LEG_MS);
  stop();
  p.onSnapshot = null;
  return samples;
}

/**
 * A run's speeds from its snapshots: `top` is its fastest window of SPEED_WINDOW_TICKS or more,
 * `ground` the fastest such window spent on the ground throughout (each {v, ticks}, v in m/s),
 * and `over` says how a window or a step beat the sprint speed, or is null.
 */
function runSpeeds(samples, sprint) {
  const ceiling = sprint * (1 + SPEED_TOLERANCE);
  let top = null;
  let ground = null;
  let over = null;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    let grounded = a.ground;
    for (let j = i + 1; j < samples.length && samples[j].seg === a.seg; j++) {
      const b = samples[j];
      const ticks = (b.tick - a.tick) >>> 0;
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      grounded = grounded && b.ground;
      if (j === i + 1 && over === null) {
        if (dist > (ceiling * ticks) / TICK_HZ + SPEED_STEP_SLACK_M) {
          over = `a step of ${dist.toFixed(3)} m in ${ticks} ticks`;
        }
      }
      if (ticks < SPEED_WINDOW_TICKS) continue;
      const v = (dist * TICK_HZ) / ticks;
      if (top === null || v > top.v) top = { v, ticks };
      if (grounded && (ground === null || v > ground.v)) ground = { v, ticks };
      if (v > ceiling && over === null) over = `${v.toFixed(2)} m/s over ${ticks} ticks`;
      break;
    }
  }
  return { top, ground, over };
}

const mps = (w) => (w === null ? 'no full window' : `${w.v.toFixed(2)} m/s`);

/**
 * Sprint speed on open ground, honest and flooded. The honest leg sends what a real client sends
 * to run flat out, one command per tick straight ahead (0, 1) with SPRINT, and must run at the
 * welcome's sprint speed. The flood leg then runs back over the same ground with 8 commands every
 * 16 ms of the oversized move (FLOOD_MOVE_X, 1), and must reach that speed but never beat it. A
 * runner walled in at every yaw, or whose flood leg was cut short, tries again in a new room.
 */
async function caseSpeed(x) {
  const t = x.main;
  const yaws = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  const tol = SPEED_TOLERANCE;
  const notes = [];
  let low = 0;
  let shown = '';
  let attempts = 0;
  try {
    for (let n = 1; n <= 2; n++) {
      const p = await seat(
        x,
        t,
        { name: 'Runner', join: ownRoom(t) },
        { keep: false, label: `runner ${n}` },
      );
      attempts++;
      must(await p.waitFor(() => p.hasOwn && p.own.alive, 3000), `${p.label}: not in play`);
      const sprint = p.welcome.tuning?.move?.sprintSpeed ?? DEFAULT_TUNING.move.sprintSpeed;
      low = sprint * (1 - tol);
      shown = `${+sprint.toFixed(3)} m/s`;
      let open = null;
      for (const yaw of yaws) {
        const honest = runSpeeds(await sprintLeg(p, yaw, 0, false), sprint);
        if (honest.over !== null || (honest.ground?.v ?? 0) >= low) {
          open = { yaw, honest };
          break;
        }
        notes.push(`${p.label} at yaw ${yaw.toFixed(2)}: ${mps(honest.ground)}`);
      }
      let flood = null;
      if (open !== null && open.honest.over === null) {
        // Back along the honest leg: the sideways move turns the run by atan2(moveX, 1).
        const back = open.yaw + Math.PI + Math.atan2(FLOOD_MOVE_X, 1);
        flood = runSpeeds(await sprintLeg(p, back, FLOOD_MOVE_X, true), sprint);
      }
      await leaveAndWait(p);
      if (open === null) continue;
      const { honest } = open;
      must(honest.over === null, `the honest sprint beat ${shown}: ${honest.over}`);
      must(flood.over === null, `flooded commands beat ${shown}: ${flood.over}`);
      if ((flood.top?.v ?? 0) < low) {
        notes.push(`${p.label}: the flood leg reached ${mps(flood.top)}`);
        continue;
      }
      return (
        `honest ${mps(honest.ground)}, flooded ${mps(flood.top)} at most; sprint ${shown} ` +
        `±${tol * 100} % (yaw ${open.yaw.toFixed(2)}; flood 8 commands per 16 ms of ` +
        `(${FLOOD_MOVE_X.toFixed(2)}, 1))`
      );
    }
    throw new Error(
      `no run reached ${low.toFixed(2)} m/s on the ground (sprint ${shown} -${tol * 100} %): ` +
        notes.join('; '),
    );
  } finally {
    x.closed(t, 1000, attempts);
  }
}

async function caseFireRate(x) {
  const t = x.main;
  let attempts = 0;
  try {
    for (let round = 1; round <= 2; round++) {
      const p = await seat(
        x,
        t,
        { name: 'Shooter', join: ownRoom(t) },
        { keep: false, label: 'shooter' },
      );
      attempts++;
      must(await p.waitFor(() => p.hasOwn && p.own.alive, 3000), 'shooter: not in play');
      const w = p.welcome.tuning?.weapons ?? DEFAULT_TUNING.weapons;
      const maxRpm = Math.max(w.primary.rpm, w.sidearm.rpm);
      const ammo = () => p.own.weapon.primaryAmmo + p.own.weapon.sidearmAmmo;
      const a0 = ammo();
      const tick0 = p.tick;
      const teleports0 = p.teleports;
      const stop = p.every(16, () =>
        p.sendCommands(8, (c) => {
          c.buttons = Btn.ATTACK;
        }),
      );
      await sleep(1200);
      stop();
      p.sendCommands(1);
      await sleep(700);
      const spent = a0 - ammo();
      const dt = ((p.tick - tick0) >>> 0) / TICK_HZ;
      const respawned = p.teleports !== teleports0;
      await leaveAndWait(p);
      if (respawned && round === 1) continue;
      const limit = (maxRpm / 60) * (dt + 0.2) + 2;
      must(spent >= 1, `no round spent in ${dt.toFixed(2)} s of holding attack`);
      must(
        spent <= limit,
        `${spent} rounds in ${dt.toFixed(2)} s; at ${maxRpm} rpm at most ${limit}`,
      );
      return (
        `${spent} rounds in ${dt.toFixed(2)} s (at most ${limit.toFixed(1)} at ${maxRpm} rpm) ` +
        'with 8 commands per 16 ms'
      );
    }
    throw new Error('respawned during both tries');
  } finally {
    x.closed(t, 1000, attempts);
  }
}

async function caseViewTick(x) {
  const t = x.main;
  x.closed(t, 1000);
  const p = await seat(
    x,
    t,
    { name: 'Wrapper', join: ownRoom(t) },
    { keep: false, label: 'seq and view tick' },
  );
  must(await p.waitFor(() => p.hasOwn, 3000), 'no own state within 3 s');
  p.sendCommands(1, (c) => {
    c.buttons = Btn.ATTACK;
    c.viewTick = 0;
  });
  p.sendCommands(1, (c) => {
    c.buttons = Btn.ATTACK;
    c.viewTick = 0xffffffff;
  });
  p.seq = (p.seq + 1_000_000) >>> 0;
  p.sendCommands(1);
  p.seq = (p.seq + 0x7fff0000) >>> 0;
  p.sendCommands(1);
  p.seq = 0xffffffef;
  for (let i = 0; i < 3; i++) p.sendCommands(8);
  const n0 = p.snapshots;
  const stop = p.every(16, () => p.sendCommands(1));
  await sleep(1500);
  stop();
  must(p.closeInfo === null, `closed: ${p.describe()}`);
  const more = p.snapshots - n0;
  must(more >= 30, `${more} snapshots in 1.5 s after the jumps, expected at least 30`);
  await leaveAndWait(p);
  return `view ticks 0 and 2^32-1, seq jumps and a wrap: still seated, ${more} snapshots after`;
}

async function caseForgedState(x) {
  const t = x.main;
  const victim = await seat(
    x,
    t,
    { name: 'HonestVictim', join: ownRoom(t, 'ffa') },
    { keep: true, label: 'honest victim' },
  );
  must(await victim.waitFor(() => victim.hasOwn && victim.own.alive, 3000), 'victim: not in play');
  const code = victim.welcome.room;
  const victimSlot = victim.welcome.id;
  const x0 = victim.own.pos.x;
  const y0 = victim.own.pos.y;
  const z0 = victim.own.pos.z;
  const hp0 = victim.own.health;

  const forgedWriter = new Writer(256);
  const forgedSnap = Buffer.from(encodeSnapshot(forgedWriter, createSnapshot()));
  const forgedPong = Buffer.from(encodePong(forgedWriter, 1000, 10, 0));
  const forgedBinaryHit = Buffer.from([0x24, victimSlot, 250, 1]);

  const attempts = [
    [
      'forged JSON pos',
      (p) => p.sendText({ t: 'pos', x: 9999, y: 500, z: -9999 }),
      1002,
      'bad message',
    ],
    [
      'forged JSON position/health',
      (p) => p.sendText({ t: 'position', pos: [400, 80, 400], health: 999 }),
      1002,
      'bad message',
    ],
    [
      'forged JSON hit',
      (p) => p.sendText({ t: 'hit', target: victimSlot, damage: 100, head: true }),
      1002,
      'bad message',
    ],
    [
      'forged JSON damage',
      (p) => p.sendText({ t: 'damage', target: victimSlot, amount: 250 }),
      1002,
      'bad message',
    ],
    ['forged binary SNAP', (p) => p.sendRaw(forgedSnap), 1002, 'bad frame'],
    ['forged binary PONG', (p) => p.sendRaw(forgedPong), 1002, 'bad frame'],
    ['forged binary hit opcode', (p) => p.sendRaw(forgedBinaryHit), 1002, 'bad frame'],
  ];

  x.closed(t, 1002, attempts.length);
  x.closed(t, 1000, 1);

  try {
    await allChecks(
      attempts.map(async ([label, send, codeNum, reason]) => {
        const cheater = await seat(
          x,
          t,
          { name: 'Forger', join: { kind: 'room', code } },
          { keep: false, label },
        );
        send(cheater);
        await cheater.waitClose(3000);
        expectClose(cheater, codeNum, reason);
      }),
    );

    const snapsBefore = victim.snapshots;
    await sleep(250);
    must(victim.closeInfo === null, `victim socket closed: ${victim.describe()}`);
    must(victim.snapshots > snapsBefore, 'victim stopped receiving snapshots');
    must(
      victim.own.alive && victim.own.health === hp0,
      `victim health changed to ${victim.own.health}`,
    );
    const drift = Math.hypot(victim.own.pos.x - x0, victim.own.pos.y - y0, victim.own.pos.z - z0);
    must(drift < 0.05, `victim position moved by ${drift.toFixed(3)} m after forged frames`);
  } finally {
    await leaveAndWait(victim);
  }

  return `${attempts.length} forged pos/hit/damage/snap frames got 1002; victim state unchanged`;
}

async function caseInvalidCommands(x) {
  const t = x.main;
  const m0 = await metrics(t);

  // 1. Live runner sending oversized move axes, NaN/out-of-range angles and unknown button bits:
  //    clamped/quantised by construction so player never exceeds normal sprint speed or pitch cap.
  const runner = await seat(
    x,
    t,
    { name: 'ClampRun', join: ownRoom(t, 'ffa') },
    { keep: false, label: 'clamped command runner' },
  );
  must(await runner.waitFor(() => runner.hasOwn && runner.own.alive, 3000), 'runner: not in play');
  const sprint = runner.welcome.tuning?.move?.sprintSpeed ?? DEFAULT_TUNING.move.sprintSpeed;
  const pitchCap = runner.welcome.tuning?.move?.pitchLimit ?? DEFAULT_TUNING.move.pitchLimit;

  const samples = [];
  let seg = 0;
  let pitchViolation = false;
  runner.onSnapshot = (q) => {
    if (q.snap.teleport) seg++;
    if (!q.hasOwn) return;
    if (!Number.isFinite(q.own.pitch) || Math.abs(q.own.pitch) > pitchCap + 1e-6) {
      pitchViolation = true;
    }
    samples.push({ tick: q.tick, x: q.own.pos.x, z: q.own.pos.z, ground: q.own.onGround, seg });
  };

  let stepIdx = 0;
  const start = performance.now();
  let sent = 0;
  const driveExtreme = () => {
    const due = SPEED_LEAD + Math.floor(((performance.now() - start) * TICK_HZ) / 1000) - sent;
    const n = Math.min(due, 8);
    if (n <= 0) return;
    runner.sendCommands(n, (c) => {
      stepIdx++;
      c.moveX = stepIdx % 2 === 0 ? 50 : -50;
      c.moveZ = 100;
      c.yaw = stepIdx % 3 === 0 ? Number.NaN : Math.PI * 6;
      c.pitch = stepIdx % 2 === 0 ? Number.NaN : 25;
      c.buttons = 0xff00 | Btn.SPRINT;
    });
    sent += n;
  };
  driveExtreme();
  const stopRunner = runner.every(4, driveExtreme);
  await sleep(SPEED_LEG_MS);
  stopRunner();
  runner.onSnapshot = null;

  const speeds = runSpeeds(samples, sprint);

  // 2. Raw wire-level invalid command frames (oversized move axis -128, out-of-range pitch, and
  //    JSON command with oversized axes, null/NaN angle and unknown button bits) increment
  //    /metrics invalidCommands while rejecting the bad frames.
  const badMoveX = cmdFrame(1);
  badMoveX[COMMAND_HEADER_BYTES] = 0x80; // moveX = -128
  const badMoveZ = cmdFrame(1);
  badMoveZ[COMMAND_HEADER_BYTES + 1] = 0x80; // moveZ = -128
  const badPitch = cmdFrame(1);
  badPitch.writeInt16LE(25_000, COMMAND_HEADER_BYTES + 4); // pitch > 1.5 rad
  const badJsonCmd = {
    t: 'cmd',
    seq: 1,
    moveX: 50,
    moveZ: -50,
    yaw: null,
    pitch: 99,
    buttons: 0xff00,
  };

  const invalidProbes = [
    ['wire moveX -128', (p) => p.sendRaw(badMoveX), 1002, 'bad frame'],
    ['wire moveZ -128', (p) => p.sendRaw(badMoveZ), 1002, 'bad frame'],
    ['wire pitch 25000', (p) => p.sendRaw(badPitch), 1002, 'bad frame'],
    ['json cmd out-of-range/buttons', (p) => p.sendText(badJsonCmd), 1002, 'bad message'],
  ];

  x.closed(t, 1002, invalidProbes.length);
  x.closed(t, 1000, 1);

  try {
    must(!pitchViolation, 'runner pitch escaped +-pitchLimit');
    must(speeds.over === null, `clamped runner beat sprint speed ${sprint} m/s: ${speeds.over}`);

    await allChecks(
      invalidProbes.map(async ([label, send, codeNum, reason]) => {
        const p = await seat(x, t, { name: 'BadCmd' }, { keep: false, label });
        send(p);
        await p.waitClose(3000);
        expectClose(p, codeNum, reason);
      }),
    );

    const m1 = await metrics(t);
    if (m0 !== null && m1 !== null) {
      const delta = (m1.invalidCommands ?? 0) - (m0.invalidCommands ?? 0);
      must(
        delta >= invalidProbes.length,
        `/metrics invalidCommands rose by ${delta}, expected at least ${invalidProbes.length}`,
      );
    }
  } finally {
    await leaveAndWait(runner);
  }

  const mAfter = await metrics(t);
  const deltaShown =
    m0 !== null && mAfter !== null ? `+${mAfter.invalidCommands - m0.invalidCommands}` : '?';
  return (
    `oversized move, NaN/99 pitch & unknown buttons stayed <= ${sprint.toFixed(1)} m/s ` +
    `(top ${mps(speeds.top)}); invalidCommands ${deltaShown}`
  );
}

async function caseAway(x) {
  const t = x.main;
  const A = t.awayMs;
  x.closed(t, 4006, 2);
  x.closed(t, 1000);
  const [idle, away, back] = await allChecks([
    seat(x, t, { name: 'Idle' }, { keep: false, label: 'idle seat' }),
    seat(x, t, { name: 'Away' }, { keep: false, label: 'away seat' }),
    seat(x, t, { name: 'Back' }, { keep: false, label: 'away-then-back seat' }),
  ]);
  away.sendText({ t: 'away' });
  const awayAt = performance.now();
  away.startKeepAlive(500);
  back.sendText({ t: 'away' });
  const backAwayAt = performance.now();
  back.startKeepAlive(500);
  const timer = setTimeout(() => back.sendText({ t: 'back' }), A / 2);
  try {
    await Promise.all([idle.waitClose(A + 4000), away.waitClose(A + 4000)]);
    expectClose(idle, 4006, 'away too long');
    expectClose(away, 4006, 'away too long');
    const dIdle = idle.closeInfo.at - idle.welcomeAt;
    const dAway = away.closeInfo.at - awayAt;
    const inWindow = (d) => d >= A - 300 && d <= A + 2500;
    must(inWindow(dIdle), `idle seat closed after ${secs(dIdle)}, expected about ${secs(A)}`);
    must(inWindow(dAway), `away seat closed after ${secs(dAway)}, expected about ${secs(A)}`);
    const wait = backAwayAt + 1.6 * A - performance.now();
    if (wait > 0) await sleep(wait);
    must(back.closeInfo === null, `the seat that came back was closed: ${back.describe()}`);
    await leaveAndWait(back);
    return (
      `idle ${secs(dIdle)} and away ${secs(dAway)}: 4006 'away too long'; ` +
      `back after ${secs(A / 2)} kept the seat`
    );
  } finally {
    clearTimeout(timer);
  }
}

async function caseKeepalive(x) {
  const t = x.keepaliveTarget;
  const K = t.keepaliveMs;
  x.closed(t, 'keepalive');
  x.closed(t, 1000);
  const mute = await seat(
    x,
    t,
    { name: 'Mute' },
    { keep: false, autoPong: false, label: 'socket without pongs' },
  );
  const ok = await seat(x, t, { name: 'Pongs' }, { label: 'socket with pongs' });
  await mute.waitClose(3 * K + 2000);
  const ci = mute.closeInfo;
  must(ci !== null && ci.code === 1006, `${mute.label}: ${mute.describe()}, expected a cut (1006)`);
  const dt = ci.at - mute.welcomeAt;
  must(
    dt >= K && dt <= 3 * K + 1000,
    `cut ${secs(dt)} after the welcome, expected ${secs(K)} to ${secs(3 * K + 1000)}`,
  );
  must(ok.closeInfo === null, `${ok.label} was closed: ${ok.describe()}`);
  await leaveAndWait(ok);
  return `${t.name} (keepalive ${secs(K)}): cut ${secs(dt)} after the last message; the other stayed`;
}

async function caseJoins(x) {
  const t = x.main;
  const n = t.joinsPerIp;
  const ip = t.xff ? nextIp() : null;
  if (ip === null) await pacer.clear(t, null);
  x.rejected(t, 'ip-joins');
  const first = performance.now();
  const probes = Array.from({ length: n }, (_, i) =>
    x.probe(t, { ip, paced: false, label: `upgrade ${i + 1}` }),
  );
  const opened = await Promise.all(probes.map((p) => p.open()));
  const failed = probes.filter((_, i) => !opened[i]);
  must(failed.length === 0, `${failed.length} of the first ${n} failed: ${failed[0]?.describe()}`);
  const extra = x.probe(t, { ip, paced: false, label: `upgrade ${n + 1}` });
  must(!(await extra.open()) && extra.status === 429, `${extra.label}: ${extra.describe()}`);
  await Promise.all(probes.map((p) => p.closeAndWait()));
  const wait = first + JOIN_PACE_MS - performance.now();
  if (wait > 0) await sleep(wait);
  const late = x.probe(t, { ip, paced: false, label: 'upgrade after the window' });
  must(await late.open(), `${late.label}: ${late.describe()}`);
  await late.closeAndWait();
  return `${n} upgrades from one address, the next got 429, one ${secs(JOIN_PACE_MS)} later opened`;
}

async function caseSockets(x) {
  const t = x.alt;
  const n = t.socketsPerIp;
  const ip = t.xff ? nextIp() : null;
  x.rejected(t, 'ip-sockets');
  const probes = Array.from({ length: n }, (_, i) => x.probe(t, { ip, label: `socket ${i + 1}` }));
  const opened = await Promise.all(probes.map((p) => p.open()));
  const failed = probes.filter((_, i) => !opened[i]);
  must(failed.length === 0, `${failed.length} of the first ${n} failed: ${failed[0]?.describe()}`);
  const extra = x.probe(t, { ip, label: `socket ${n + 1}` });
  must(!(await extra.open()) && extra.status === 429, `${extra.label}: ${extra.describe()}`);
  await probes[0].closeAndWait();
  await sleep(150);
  const again = x.probe(t, { ip, label: 'socket after one closed' });
  must(await again.open(), `${again.label}: ${again.describe()}`);
  await Promise.all([...probes.slice(1), again].map((p) => p.closeAndWait()));
  return `${t.name}: ${n} open from one address, the next got 429, one more opened after a close`;
}

async function caseCapacity(x) {
  const t = x.main;
  const base = (await health(t)).body?.connections ?? 0;
  const n = t.maxConnections - base;
  must(n > 0, `${base} sockets are open already; MAX_CONNECTIONS is ${t.maxConnections}`);
  const probes = [];
  const t0 = performance.now();
  for (let i = 0; i < n; i += 50) {
    const batch = Array.from({ length: Math.min(50, n - i) }, (_, k) =>
      x.probe(t, { label: `socket ${i + k + 1}` }),
    );
    probes.push(...batch);
    const opened = await Promise.all(batch.map((p) => p.open()));
    const failed = batch.filter((_, k) => !opened[k]);
    must(failed.length === 0, `${failed.length} sockets failed, first: ${failed[0]?.describe()}`);
  }
  const over = x.probe(t, { label: `socket ${n + 1}` });
  must(await over.open(), `${over.label} was refused at the upgrade (${over.describe()})`);
  await over.waitClose(3000);
  expectClose(over, 4008, 'server full');
  const filled = performance.now() - t0;
  await Promise.all(probes.map((p) => p.closeAndWait()));
  const timedOut = probes.filter((p) => p.closeInfo?.code === 4000).length;
  x.rejected(t, 'server-full');
  x.closed(t, 4008);
  x.rejected(t, 'hello-timeout', timedOut);
  x.closed(t, 4000, timedOut);
  const late = timedOut > 0 ? `; ${timedOut} reached the hello timeout first` : '';
  return `${n} sockets (+${base}) in ${secs(filled)}; the next got 4008 'server full'${late}`;
}

async function caseDrain(x) {
  const t = x.main;
  const a = await seat(x, t, { name: 'Stayer', join: ownRoom(t) }, { label: 'seated player' });
  const key = randomBytes(16).toString('base64');
  const { head } = await rawUpgrade(x, t, { ip: t.xff ? nextIp() : null, key });
  must(head.startsWith('HTTP/1.1 101'), `the silent handshake answered '${firstLine(head)}'`);
  const t0 = performance.now();
  let drained = null;
  if (t.handle !== null) drained = t.handle.drain();
  else t.child.kill('SIGTERM');
  t.gone = true;
  let status = 0;
  for (const until = t0 + 1000; performance.now() < until; await sleep(50)) {
    status = (await health(t)).status;
    if (status === 503) break;
  }
  must(status === 503, `/healthz answered ${status} while draining, expected 503`);
  const late = x.probe(t, { label: 'upgrade while draining' });
  must(!(await late.open()) && late.status === 503, `${late.label}: ${late.describe()}`);
  await a.waitClose(Math.max(0, t0 + 1200 - performance.now()));
  expectClose(a, 1012, 'server restarting');
  const dA = a.closeInfo.at - t0;
  must(dA <= 1000, `the seated player was closed ${secs(dA)} after the drain began`);
  if (drained !== null) {
    await withTimeout(drained, 5000);
  } else {
    const exit = await Promise.race([t.exit, sleep(7000).then(() => null)]);
    must(exit !== null, 'the server was still running 7 s after SIGTERM');
    must(exit.code === 0, `the server exited with ${exit.code ?? exit.signal}, expected 0`);
  }
  const end = drained !== null ? 'drain() resolved' : 'exit 0';
  return `503s while draining; 1012 after ${secs(dA)}; ${end} after ${secs(performance.now() - t0)}`;
}

/** A case's `rooms`: the room slots it creates on main, waited for first without --xff. */
const onMain = (need) => (env) => [[env.main, need]];

/**
 * Each case: `run(x)` resolves with a detail line or throws (Skip skips it); `skip(env)` names a
 * reason to skip up front; `rooms(env)` lists [target, slots] it needs (see roomSlots).
 */
const CASES = [
  { id: 'http', about: '/healthz body, 405, 404 and the /metrics token', run: caseHttp },
  { id: 'origin', about: 'a foreign or null Origin gets 403', run: caseOrigin },
  {
    id: 'bad-upgrade',
    about: 'an upgrade without Sec-WebSocket-Key gets 400',
    run: caseBadUpgrade,
  },
  { id: 'no-hello', about: "silence after the upgrade: 4000 'no hello'", run: caseNoHello },
  { id: 'hello-shape', about: 'malformed hellos: 4000 or 4002', run: caseHelloShape },
  { id: 'hello-world', about: 'a wrong world hash: 4003', run: caseHelloWorld },
  { id: 'names', about: 'bad names: 4000; spaces trimmed', run: caseNames, rooms: onMain(1) },
  { id: 'room-not-found', about: 'an unknown room code: 4005', run: caseRoomNotFound },
  {
    id: 'build',
    about: 'a build outside CLIENT_BUILDS: 4002',
    run: caseBuild,
    skip: (env) => (env.buildTarget ? null : 'needs --client-builds or --alt-url'),
  },
  {
    id: 'rooms-full',
    about: 'more rooms than MAX_ROOMS: 4008',
    run: caseRoomsFull,
    rooms: (env) => [[env.alt ?? env.main, Number.POSITIVE_INFINITY]],
  },
  {
    id: 'modes',
    about: 'Quick Play and create by match mode (ffa, tdm, any), and create without one',
    run: caseModes,
    rooms: onMain(1),
  },
  {
    id: 'private-limit',
    about: "private rooms per address: 4008 'private room limit'; Quick Play still works",
    run: casePrivateLimit,
    rooms: onMain(Number.POSITIVE_INFINITY),
  },
  {
    id: 'room-limit',
    about: "rooms per address: 4008 'room limit', before the private cap; Quick Play still works",
    run: caseRoomLimit,
    rooms: onMain(Number.POSITIVE_INFINITY),
  },
  {
    id: 'room-reserve',
    about: "private rooms past the public reserve: 4008 'private rooms full'",
    run: caseRoomReserve,
  },
  {
    id: 'pre-hello-limits',
    about: 'oversize or invalid UTF-8 text before the hello: 1009, 1007',
    run: casePreHelloLimits,
  },
  {
    id: 'room-full',
    about: 'one player more than a room holds: 4004',
    run: caseRoomFull,
    rooms: onMain(1),
  },
  {
    id: 'takeover',
    about: 'a resume from a second tab: 4001 for the first',
    run: caseTakeover,
    rooms: onMain(1),
  },
  { id: 'leave', about: "leave: 1000 'left', seat freed", run: caseLeave, rooms: onMain(1) },
  { id: 'frames', about: 'bad frames after the hello: 1002, 1007, 1009', run: caseFrames },
  { id: 'rates', about: 'command, frame, ping and away/back floods: 4007', run: caseRates },
  { id: 'honest', about: 'the real NetClient, with frame hitches, stays seated', run: caseHonest },
  {
    id: 'speed',
    about: 'an honest sprint runs at the sprint speed; flooded, oversized ones never beat it',
    run: caseSpeed,
    rooms: onMain(2),
  },
  {
    id: 'fire-rate',
    about: 'flooded attack commands fire no faster than the rpm',
    run: caseFireRate,
    rooms: onMain(2),
  },
  {
    id: 'view-tick',
    about: 'extreme view ticks, seq jumps and a seq wrap',
    run: caseViewTick,
    rooms: onMain(1),
  },
  {
    id: 'forged-state',
    about: 'forged client position, health, hit, damage and snapshot frames: 1002, state unchanged',
    run: caseForgedState,
    rooms: onMain(1),
  },
  {
    id: 'invalid-commands',
    about:
      'oversized move axes, NaN/out-of-range angles and unknown buttons stay within speed limits and count invalidCommands',
    run: caseInvalidCommands,
    rooms: onMain(1),
  },
  {
    id: 'away',
    about: 'idle or away past the away timeout: 4006; back in time keeps the seat',
    run: caseAway,
    rooms: onMain(1),
    skip: (env) => (env.main.awayMs ? null : 'needs --away-s'),
  },
  {
    id: 'keepalive',
    about: 'a socket that answers no pings is cut',
    run: caseKeepalive,
    skip: (env) => (env.keepaliveTarget ? null : 'needs --keepalive-s or --alt-url'),
  },
  { id: 'joins', about: 'upgrades per address per 10 s: 429 past the limit', run: caseJoins },
  {
    id: 'sockets',
    about: 'open sockets per address: 429 past the limit',
    run: caseSockets,
    skip: (env) => (env.alt ? null : 'needs the alt server (--alt-url)'),
  },
  {
    id: 'capacity',
    about: "past MAX_CONNECTIONS: open, then 4008 'server full'",
    run: caseCapacity,
    skip: (env) => (env.main.xff ? null : 'needs --xff'),
  },
  {
    id: 'drain',
    about: 'drain: 503s, 1012 for the seated, a clean finish',
    run: caseDrain,
    skip: (env) => (env.mode === 'url' ? 'never against --url' : null),
  },
];

// ---------------------------------------------------------------------------------------------
// Runner

function caseContext(env) {
  const x = {
    env,
    main: env.main,
    alt: env.alt,
    buildTarget: env.buildTarget,
    keepaliveTarget: env.keepaliveTarget,
    probes: new Set(),
    clients: new Set(),
    sockets: new Set(),
    aborted: false,
    want: new Map(),
    probe: (t, o) => new Probe(x, t, o),
    rejected: (t, reason, n = 1) => expectCount(x, t, 'rejected', reason, n),
    closed: (t, code, n = 1) => expectCount(x, t, 'closed', String(code), n),
  };
  return x;
}

function expectCount(x, t, kind, key, n) {
  if (n === 0) return;
  let w = x.want.get(t);
  if (!w) {
    w = { rejected: {}, closed: {} };
    x.want.set(t, w);
  }
  w[kind][key] = (w[kind][key] ?? 0) + n;
}

function diffCounts(after, before) {
  const a = after ?? {};
  const b = before ?? {};
  const out = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = (a[key] ?? 0) - (b[key] ?? 0);
    if (d !== 0) out[key] = d;
  }
  return out;
}

function sameCounts(a, b) {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
}

function formatCounts(c) {
  const keys = Object.keys(c).sort();
  if (keys.length === 0) return 'none';
  return keys.map((k) => `${k} ${c[k] > 0 ? '+' : ''}${c[k]}`).join(', ');
}

async function sample(t) {
  const h = await health(t);
  return {
    connections: h.body?.connections ?? 0,
    metrics: await metrics(t),
    errors: t.errorLines.length,
  };
}

/** After a case: health, sockets back to the baseline, no new errors, the expected counters. */
async function verify(t, before, want, checkCounters) {
  const hard = [];
  const soft = [];
  const h = await health(t);
  if (h.status !== 200 || h.body?.ok !== true) {
    hard.push(`${t.name}: /healthz answered ${h.status || h.error}`);
    return { hard, soft };
  }
  let open = h.body.connections;
  for (const until = performance.now() + 3000; open > before.connections; ) {
    if (performance.now() >= until) break;
    await sleep(100);
    open = (await health(t)).body?.connections ?? open;
  }
  if (open > before.connections) {
    soft.push(`${t.name}: ${open} sockets open after the case, ${before.connections} before`);
  }
  const errors = t.errorLines.slice(before.errors);
  if (errors.length > 0) {
    hard.push(`${t.name} logged ${errors.length} error(s): ${errors.join(' | ').slice(0, 400)}`);
  }
  if (checkCounters && before.metrics) {
    const m = await metrics(t);
    if (!m) {
      soft.push(`${t.name}: /metrics unreadable after the case`);
    } else {
      for (const kind of ['rejected', 'closed']) {
        const got = diffCounts(m.connections?.[kind], before.metrics.connections?.[kind]);
        if (!sameCounts(got, want[kind])) {
          soft.push(
            `${t.name} ${kind}: ${formatCounts(got)}; expected ${formatCounts(want[kind])}`,
          );
        }
      }
      const was = JSON.stringify(before.metrics.roomErrors);
      const now = JSON.stringify(m.roomErrors);
      if (was !== now) hard.push(`${t.name}: roomErrors went from ${was} to ${now}`);
    }
  }
  return { hard, soft };
}

async function cleanup(x) {
  x.aborted = true;
  let busy = false;
  for (const p of x.probes) {
    if (p.ws !== null && p.ws.readyState !== WebSocket.CLOSED) busy = true;
    p.cut();
  }
  for (const c of x.clients) {
    if (c.phase !== 'closed') busy = true;
    c.close();
  }
  for (const s of x.sockets) {
    if (!s.destroyed) busy = true;
    s.destroy();
  }
  if (busy) await sleep(100);
}

async function runCase(c, env) {
  const x = caseContext(env);
  const live = env.targets.filter((t) => !t.gone);
  let failure = null;
  try {
    // Room slots this host needs (without --xff), waited for outside the case's time limit.
    for (const [t, need] of c.rooms?.(env) ?? []) await roomSlots(t, need);
  } catch (err) {
    failure = err instanceof Error ? err.message : String(err);
  }
  const before = new Map();
  for (const t of live) before.set(t, await sample(t));
  const t0 = performance.now();
  let detail = '';
  let skipped = null;
  try {
    if (failure === null) {
      detail = (await withTimeout(c.run(x), CASE_TIMEOUT_S * 1000, () => cleanup(x))) ?? '';
    }
  } catch (err) {
    if (err instanceof Skip) skipped = err.message;
    else failure = err instanceof Error ? err.message : String(err);
  }
  await cleanup(x);
  const problems = failure === null ? [] : [failure];
  const warnings = [];
  if (skipped === null) {
    for (const t of live) {
      if (t.gone) continue;
      const want = x.want.get(t) ?? { rejected: {}, closed: {} };
      const r = await verify(t, before.get(t), want, failure === null);
      problems.push(...r.hard);
      if (t.strict) problems.push(...r.soft);
      else warnings.push(...r.soft);
    }
  }
  const took = `(${((performance.now() - t0) / 1000).toFixed(1)} s)`;
  const id = c.id.padEnd(16);
  if (skipped !== null) {
    console.log(`SKIP ${id} ${skipped}`);
  } else if (problems.length > 0) {
    console.log(`FAIL ${id} ${problems[0]} ${took}`);
    for (const p of problems.slice(1)) console.log(`       ${p}`);
  } else {
    console.log(`PASS ${id} ${detail} ${took}`);
  }
  for (const w of warnings) console.log(`       warning: ${w}`);
  return skipped !== null ? 'skip' : problems.length > 0 ? 'fail' : 'pass';
}

// ---------------------------------------------------------------------------------------------
// Servers

const children = new Set();

function serverLog(name) {
  const errorLines = [];
  const say = (level, msg) => {
    if (opt.verbose) console.log(`    [${name}] ${level} ${msg}`);
  };
  return {
    errorLines,
    info: (msg) => say('info', msg),
    warn: (msg) => say('WARN', msg),
    error: (msg) => {
      errorLines.push(msg);
      say('ERROR', msg);
    },
  };
}

async function setupLocal() {
  const [{ loadConfig }, { startServer }, { createRoomFactory }, { loadCollisionWorld }] =
    await Promise.all([
      import('../../packages/server/src/config.ts'),
      import('../../packages/server/src/server.ts'),
      import('../../packages/server/src/room.ts'),
      import('../../packages/server/src/world.ts'),
    ]);
  const base = {
    HOST: '127.0.0.1',
    SERVER_PORT: '0',
    BOT_FILL: '0',
    METRICS_TOKEN: 'abuse-local',
    TRUSTED_PROXIES: '127.0.0.1,::1',
  };
  const mainConfig = loadConfig(base);
  mainConfig.awayTimeoutMs = 3000;
  const altConfig = loadConfig({
    ...base,
    MAX_JOINS_PER_IP: '1000',
    CLIENT_BUILDS: 'abuse-ok',
    MAX_ROOMS: '1',
  });
  const world = loadCollisionWorld(mainConfig.collisionDir);
  const roomFactory = createRoomFactory({ world });
  const shared = { roomFactory, worldHash: world.hash, metricsLogMs: 0 };
  const holds = { seatHoldMs: 1500, emptyRoomMs: 1500 };
  const limits = (config) => ({
    metricsToken: config.metricsToken,
    helloMs: config.helloTimeoutMs,
    awayMs: config.awayTimeoutMs,
    clientBuilds: config.clientBuilds.length > 0 ? [...config.clientBuilds] : null,
    defaultMode: config.defaultMode,
    maxConnections: config.maxConnections,
    socketsPerIp: config.maxSocketsPerIp,
    joinsPerIp: config.maxJoinsPerIp,
    maxRooms: config.maxRooms,
    roomsPerIp: config.maxRoomsPerIp,
    privateRoomsPerIp: config.maxPrivateRoomsPerIp,
    publicRoomReserve: config.publicRoomReserve,
    emptyRoomMs: holds.emptyRoomMs,
    seatHoldMs: holds.seatHoldMs,
  });
  const mainLog = serverLog('main');
  const mainHandle = await startServer(mainConfig, mainLog, {
    ...shared,
    ...holds,
    helloTimeoutMs: 5000,
  });
  const altLog = serverLog('alt');
  const altHandle = await startServer(altConfig, altLog, { ...shared, ...holds, keepaliveMs: 300 });
  const main = makeTarget('main', `ws://127.0.0.1:${mainHandle.port}/`, {
    ...limits(mainConfig),
    helloMs: 5000,
    keepaliveMs: mainConfig.keepaliveMs,
    handle: mainHandle,
    errorLines: mainLog.errorLines,
  });
  const alt = makeTarget('alt', `ws://127.0.0.1:${altHandle.port}/`, {
    ...limits(altConfig),
    build: 'abuse-ok',
    keepaliveMs: 300,
    handle: altHandle,
    errorLines: altLog.errorLines,
  });
  return { main, alt, localWorld: world };
}

function portFree(port) {
  return new Promise((done) => {
    const s = createServer();
    s.once('error', () => done(false));
    s.listen(port, '127.0.0.1', () => s.close(() => done(true)));
  });
}

function startChild(t, bundle, env) {
  const child = spawn(process.execPath, [bundle], {
    cwd: ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.add(child);
  let partial = '';
  const onData = (chunk) => {
    const lines = (partial + chunk.toString()).split('\n');
    partial = lines.pop() ?? '';
    for (const line of lines) {
      if (/^\S+ ERROR /.test(line)) t.errorLines.push(line);
      t.tail.push(line);
      if (t.tail.length > 30) t.tail.shift();
      if (opt.verbose) console.log(`    [${t.name}] ${line}`);
    }
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  t.exit = new Promise((done) => {
    child.on('exit', (code, signal) => {
      children.delete(child);
      done({ code, signal });
    });
  });
  child.on('error', (err) => t.tail.push(`spawn failed: ${err.message}`));
  t.child = child;
}

async function waitHealthy(t) {
  const until = performance.now() + 15_000;
  for (;;) {
    const h = await health(t);
    if (h.status === 200 && h.body?.ok) return;
    if (t.child.exitCode !== null || t.child.signalCode !== null || performance.now() > until) {
      fatal(
        `${t.name} did not come up (${h.status || h.error}); its output:\n${t.tail.join('\n')}`,
      );
    }
    await sleep(200);
  }
}

async function setupSpawn() {
  const bundle = resolve(process.cwd(), opt.bundle);
  if (!existsSync(bundle)) {
    usageError(`no bundle at ${bundle} (build it: pnpm --filter @folktown/server build)`);
  }
  const port = numberOption('port');
  const altPort = numberOption('alt-port');
  if (port === altPort) usageError('--port and --alt-port must differ');
  for (const p of [port, altPort]) if (!(await portFree(p))) fatal(`port ${p} is in use`);
  const base = {
    PATH: process.env.PATH ?? '',
    HOME: process.env.HOME ?? '',
    HOST: '127.0.0.1',
    METRICS_TOKEN: 'abuse',
    TRUSTED_PROXIES: '127.0.0.1,::1',
    BOT_FILL: '0',
    COLLISION_DIR: HIFI_DIR,
    DEFAULT_MODE: 'tdm',
    // No state file: the drain at the end must not leave rooms behind for the next run.
    STATE_FILE: '',
  };
  const main = makeTarget('main', `ws://127.0.0.1:${port}/`, {
    metricsToken: 'abuse',
    defaultMode: 'tdm',
    awayMs: 10_000,
    keepaliveMs: 15_000,
  });
  const alt = makeTarget('alt', `ws://127.0.0.1:${altPort}/`, {
    metricsToken: 'abuse',
    build: 'abuse-ok',
    clientBuilds: ['abuse-ok'],
    keepaliveMs: 1000,
    maxRooms: 1,
    joinsPerIp: 1000,
    awayMs: 120_000,
  });
  startChild(main, bundle, { ...base, SERVER_PORT: String(port), AWAY_TIMEOUT_S: '10' });
  startChild(alt, bundle, {
    ...base,
    SERVER_PORT: String(altPort),
    MAX_JOINS_PER_IP: '1000',
    CLIENT_BUILDS: 'abuse-ok',
    MAX_ROOMS: '1',
    KEEPALIVE_S: '1',
  });
  await Promise.all([waitHealthy(main), waitHealthy(alt)]);
  return { main, alt, localWorld: null };
}

function setupUrl() {
  const clientBuilds = listOption('client-builds');
  const common = {
    strict: false,
    xff: opt.xff,
    metricsToken: opt['metrics-token'] ?? null,
    helloMs: numberOption('hello-s', { seconds: true }) ?? 5000,
    maxConnections: numberOption('max-connections') ?? 200,
    socketsPerIp: numberOption('sockets-per-ip') ?? 32,
    roomsPerIp: numberOption('rooms-per-ip', { min: 0 }) ?? 4,
  };
  const main = makeTarget('main', urlArg, {
    ...common,
    build: opt.build ?? clientBuilds?.[0] ?? 'abuse-test',
    awayMs: numberOption('away-s', { seconds: true }),
    keepaliveMs: numberOption('keepalive-s', { seconds: true }),
    clientBuilds,
    joinsPerIp: numberOption('joins-per-ip') ?? 10,
    maxRooms: numberOption('max-rooms') ?? 8,
    privateRoomsPerIp: numberOption('private-rooms-per-ip', { min: 0 }) ?? 3,
    publicRoomReserve: numberOption('public-room-reserve', { min: 0 }) ?? 2,
  });
  const alt = opt['alt-url']
    ? makeTarget('alt', opt['alt-url'], {
        ...common,
        build: 'abuse-ok',
        clientBuilds: ['abuse-ok'],
        keepaliveMs: 1000,
        maxRooms: 1,
        joinsPerIp: 1000,
      })
    : null;
  return { main, alt, localWorld: null };
}

async function stopServers(env) {
  for (const t of env.targets) {
    if (t.handle !== null && !t.gone) {
      t.gone = true;
      await withTimeout(t.handle.drain(), 5000).catch(() => {
        // Exiting anyway.
      });
    }
    if (t.child !== null && t.child.exitCode === null && t.child.signalCode === null) {
      t.child.kill('SIGTERM');
      const exit = await Promise.race([t.exit, sleep(7000).then(() => null)]);
      if (exit === null) t.child.kill('SIGKILL');
    }
  }
}

process.on('exit', () => {
  for (const child of children) child.kill('SIGKILL');
});
process.on('SIGINT', () => {
  console.error('\nabuse: interrupted');
  for (const child of children) child.kill('SIGTERM');
  setTimeout(() => process.exit(130), 3000).unref();
  if (children.size === 0) process.exit(130);
});

// ---------------------------------------------------------------------------------------------
// Main

function describeTarget(t) {
  const parts = [];
  if (t.awayMs) parts.push(`away ${secs(t.awayMs)}`);
  if (t.name === 'alt' || t.clientBuilds)
    parts.push(`builds ${t.clientBuilds?.join(',') ?? 'any'}`);
  if (t.name === 'alt') parts.push(`${t.maxRooms} room(s), keepalive ${secs(t.keepaliveMs)}`);
  return `${t.name} ${t.url} (${parts.join(', ')})`;
}

async function main() {
  if (opt.help) {
    console.log(USAGE);
    return 0;
  }
  if (opt.list) {
    for (const c of CASES) console.log(`${c.id.padEnd(17)} ${c.about}`);
    return 0;
  }
  const ids = new Set(CASES.map((c) => c.id));
  const only = listOption('only');
  const skip = listOption('skip');
  for (const id of [...(only ?? []), ...(skip ?? [])]) {
    if (!ids.has(id)) usageError(`no case ${id} (see --list)`);
  }
  const servers =
    mode === 'local' ? await setupLocal() : mode === 'spawn' ? await setupSpawn() : setupUrl();
  const env = {
    mode,
    ...servers,
    targets: servers.alt ? [servers.main, servers.alt] : [servers.main],
    buildTarget: null,
    keepaliveTarget: null,
  };
  for (const t of env.targets) {
    const h = await health(t);
    if (h.status !== 200 || !/^[0-9a-f]{64}$/.test(h.body?.world ?? '')) {
      fatal(`${t.name}: ${t.http}healthz answered ${h.status || h.error}`);
    }
    t.world = h.body.world;
  }
  env.buildTarget = mode !== 'url' ? env.alt : env.main.clientBuilds ? env.main : env.alt;
  env.keepaliveTarget = mode !== 'url' ? env.alt : env.main.keepaliveMs ? env.main : env.alt;
  console.log(`abuse (${mode}): world ${env.main.world.slice(0, 12)}…`);
  for (const t of env.targets) console.log(`  ${describeTarget(t)}`);

  const tally = { pass: 0, fail: 0, skip: 0 };
  const t0 = performance.now();
  for (const c of CASES) {
    if (only && !only.includes(c.id)) continue;
    const reason = skip?.includes(c.id) ? 'skipped by --skip' : (c.skip?.(env) ?? null);
    if (reason !== null) {
      console.log(`SKIP ${c.id.padEnd(16)} ${reason}`);
      tally.skip++;
      continue;
    }
    tally[await runCase(c, env)]++;
  }
  await stopServers(env);
  const total = tally.pass + tally.fail + tally.skip;
  const took = ((performance.now() - t0) / 1000).toFixed(1);
  console.log(
    `${total} cases: ${tally.pass} passed, ${tally.fail} failed, ${tally.skip} skipped (${took} s)`,
  );
  return tally.fail > 0 ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(`abuse: ${err instanceof Error ? (err.stack ?? err.message) : err}`);
    process.exit(1);
  },
);
