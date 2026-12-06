import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { get as httpsGet } from 'node:https';
import { type Socket, connect as tcpConnect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  CloseCode,
  createPong,
  decodePong,
  encodePing,
  MsgType,
  messageType,
  PROTOCOL_VERSION,
  parseServerMessage,
  type RosterEntry,
  Writer,
} from '@folktown/shared/net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ClientOptions, WebSocket } from 'ws';
import { loadConfig } from '../src/config.ts';
import {
  createStubRoomFactory,
  type SavedRoom,
  type SavedRooms,
  STUB_ARENA,
} from '../src/contracts.ts';
import { type Logger, silentLogger } from '../src/log.ts';
import type { RuntimeSource } from '../src/runtime.ts';
import { type RunningServer, type ServerOptions, startServer } from '../src/server.ts';
import type { TickerClock } from '../src/ticker.ts';

const WORLD = 'ab'.repeat(32);
const ORIGIN = 'http://localhost:5173';

let server: RunningServer | undefined;
const sockets: (WebSocket | Socket)[] = [];

afterEach(async () => {
  await server?.drain();
  server = undefined;
  for (const s of sockets.splice(0)) {
    if (s instanceof WebSocket) s.terminate();
    else s.destroy();
  }
});

async function start(
  env: Record<string, string> = {},
  options: Partial<ServerOptions> = {},
  log: Logger = silentLogger,
): Promise<RunningServer> {
  server = await startServer(loadConfig({ HOST: '127.0.0.1', SERVER_PORT: '0', ...env }), log, {
    roomFactory: createStubRoomFactory(),
    worldHash: WORLD,
    metricsLogMs: 0,
    ...options,
  });
  return server;
}

/** A logger that keeps every line, as `info …`, `warn …` or `error …`. */
function recorder(): { log: Logger; lines: string[] } {
  const lines: string[] = [];
  const log: Logger = {
    info: (msg) => lines.push(`info ${msg}`),
    warn: (msg) => lines.push(`warn ${msg}`),
    error: (msg) => lines.push(`error ${msg}`),
  };
  return { log, lines };
}

function hello(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    t: 'hello',
    protocol: PROTOCOL_VERSION,
    build: 'dev',
    world: WORLD,
    name: 'Boiler',
    join: { kind: 'quick' },
    resume: null,
    ...overrides,
  });
}

/** A `ws` client that records what it receives and how it closed. */
class Client {
  readonly ws: WebSocket;
  readonly texts: string[] = [];
  readonly binaries: Buffer[] = [];
  /** The upgrade's error message, such as `Unexpected server response: 403`. */
  error: string | null = null;
  closed: { code: number; reason: string } | null = null;
  readonly opened: Promise<boolean>;

  constructor(port: number, options: ClientOptions = { origin: ORIGIN }, scheme = 'ws') {
    this.ws = new WebSocket(`${scheme}://127.0.0.1:${port}/`, options);
    sockets.push(this.ws);
    this.ws.on('message', (data, isBinary) => {
      if (isBinary) this.binaries.push(data as Buffer);
      else this.texts.push(data.toString());
    });
    this.ws.on('close', (code, reason) => {
      this.closed = { code, reason: reason.toString() };
    });
    this.opened = new Promise((resolve) => {
      this.ws.once('open', () => resolve(true));
      this.ws.once('error', (err) => {
        this.error = err.message;
        resolve(false);
      });
    });
  }

  /** Opens, sends a hello and resolves with the welcome. */
  async join(overrides: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    expect(await this.opened).toBe(true);
    this.ws.send(hello(overrides));
    await vi.waitFor(() => expect(this.texts.length).toBeGreaterThan(0));
    const welcome = parseServerMessage(this.texts[0] as string);
    expect(welcome.t).toBe('welcome');
    return welcome as unknown as Record<string, unknown>;
  }

  async waitClosed(timeout = 2000): Promise<{ code: number; reason: string }> {
    await vi.waitFor(() => expect(this.closed).not.toBeNull(), { timeout, interval: 5 });
    return this.closed as { code: number; reason: string };
  }
}

/** A raw TCP client that completes a WebSocket upgrade and then never answers anything. */
async function rawUpgrade(
  port: number,
  headers = 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n',
): Promise<{ socket: Socket; data: () => Buffer }> {
  const socket = tcpConnect(port, '127.0.0.1');
  sockets.push(socket);
  const chunks: Buffer[] = [];
  socket.on('data', (c) => chunks.push(c));
  socket.on('error', () => {});
  await once(socket, 'connect');
  socket.write(
    `GET / HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nUpgrade: websocket\r\n` +
      `Connection: Upgrade\r\n${headers}\r\n`,
  );
  const data = () => Buffer.concat(chunks);
  await vi.waitFor(() => expect(data().includes('\r\n\r\n')).toBe(true));
  return { socket, data };
}

/** A clock that moves only when told, running the timers that fall due on the way. */
class ManualClock implements TickerClock {
  t = 1_000_000;
  private timers: { at: number; fn: () => void; id: number }[] = [];
  private nextId = 1;

  now(): number {
    return this.t;
  }

  setTimeout(fn: () => void, ms: number): unknown {
    const id = this.nextId++;
    this.timers.push({ at: this.t + ms, fn, id });
    return id;
  }

  clearTimeout(handle: unknown): void {
    this.timers = this.timers.filter((x) => x.id !== handle);
  }

  /** How far ahead each pending timer falls due, soonest first. */
  pending(): number[] {
    return this.timers.map((x) => x.at - this.t).sort((a, b) => a - b);
  }

  advance(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      this.timers.sort((a, b) => a.at - b.at || a.id - b.id);
      const next = this.timers[0];
      if (next === undefined || next.at > end) break;
      this.timers.shift();
      this.t = next.at;
      next.fn();
    }
    this.t = end;
  }
}

describe('http endpoints', () => {
  it('answers /healthz with the version, world and counts', async () => {
    const s = await start();
    const res = await fetch(`http://127.0.0.1:${s.port}/healthz`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    // a page on any site may read it: a branch preview looks for the server on its own build
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({
      ok: true,
      version: 'dev',
      node: process.version,
      world: WORLD,
      startedAt: s.startedAt,
      uptimeS: expect.any(Number),
      rooms: 0,
      players: 0,
      connections: 0,
    });
  });

  it('hides /metrics without the right token', async () => {
    const s = await start({ METRICS_TOKEN: 'sesame' });
    const url = `http://127.0.0.1:${s.port}/metrics`;
    expect((await fetch(url)).status).toBe(404);
    expect((await fetch(url, { headers: { authorization: 'Bearer nope' } })).status).toBe(404);
    const ok = await fetch(url, { headers: { authorization: 'Bearer sesame' } });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('access-control-allow-origin')).toBeNull(); // only /healthz is for pages
    const body = (await ok.json()) as { ticks: object; runtime: object; host: object };
    expect(body).toMatchObject({
      version: 'dev',
      world: WORLD,
      rssBytes: expect.any(Number),
      ticks: {
        count: expect.any(Number),
        p50Ms: expect.any(Number),
        p99Ms: expect.any(Number),
        phases: {
          sim: { avgMs: expect.any(Number), slowMs: expect.any(Number) },
          other: { p99Ms: expect.any(Number), maxMs: expect.any(Number) },
        },
      },
      runtime: {
        windowS: expect.any(Number),
        eventLoop: { p99Ms: expect.any(Number) },
        elu: expect.any(Number),
        gc: { count: expect.any(Number), totalMs: expect.any(Number) },
        gcSinceStart: { count: expect.any(Number) },
      },
      traffic: { bytesIn: 0 },
      connections: { accepted: 0, rejected: {}, closed: {} },
      players: 0,
      sockets: 0,
      rooms: [],
    });
    // Null until a tick has run (and where the platform can't tell), but always there.
    for (const key of ['cpu', 'cpuUser', 'cpuSystem', 'offCpu']) {
      expect(body.ticks).toHaveProperty(key);
    }
    for (const key of ['sched', 'cgroup', 'pressure', 'hostPressure', 'hostCpu']) {
      expect(body.runtime).toHaveProperty(key);
    }
    // The machine, read once at start.
    expect(body.host).toMatchObject({
      cpus: expect.any(Number),
      usableCpus: expect.any(Number),
      release: expect.any(String),
      node: process.version,
    });
  });

  it('keeps /metrics off when no token is set', async () => {
    const s = await start();
    const res = await fetch(`http://127.0.0.1:${s.port}/metrics`, {
      headers: { authorization: 'Bearer ' },
    });
    expect(res.status).toBe(404);
  });

  it('refuses other methods', async () => {
    const s = await start();
    expect((await fetch(`http://127.0.0.1:${s.port}/healthz`, { method: 'POST' })).status).toBe(
      405,
    );
  });
});

describe('websocket', () => {
  it('seats a hello, streams snapshots and answers pings', async () => {
    const s = await start();
    const c = new Client(s.port);
    const welcome = await c.join();
    expect(welcome).toMatchObject({ protocol: PROTOCOL_VERSION, id: 0 });
    await vi.waitFor(() =>
      expect(c.binaries.some((b) => messageType(b) === MsgType.SNAP)).toBe(true),
    );

    c.ws.send(encodePing(new Writer(128), 1234.5));
    await vi.waitFor(() =>
      expect(c.binaries.some((b) => messageType(b) === MsgType.PONG)).toBe(true),
    );
    const pong = decodePong(
      c.binaries.find((b) => messageType(b) === MsgType.PONG) as Buffer,
      createPong(),
    );
    expect(pong.clientTime).toBe(1234.5);

    const health = (await (await fetch(`http://127.0.0.1:${s.port}/healthz`)).json()) as Record<
      string,
      unknown
    >;
    expect(health).toMatchObject({ rooms: 1, players: 1, connections: 1 });
    expect(s.describeRooms()).toHaveLength(1);
    expect(s.status()).toMatch(/rooms 1, players 1, connections 1$/);
  });

  it('lets a client without an Origin in', async () => {
    const s = await start();
    await new Client(s.port, {}).join();
  });

  it('refuses an origin that is not on the list', async () => {
    const s = await start();
    const c = new Client(s.port, { origin: 'https://evil.example' });
    expect(await c.opened).toBe(false);
    expect(c.error).toBe('Unexpected server response: 403');
    expect(s.metrics.rejected.get('origin')).toBe(1);
  });

  it('closes a socket that sends no hello with 4000', async () => {
    const s = await start({}, { helloTimeoutMs: 50 });
    const c = new Client(s.port);
    expect(await c.opened).toBe(true);
    expect(await c.waitClosed()).toEqual({ code: CloseCode.BAD_HELLO, reason: 'no hello' });
  });

  it('closes a hello for another world with 4003', async () => {
    const s = await start();
    const c = new Client(s.port);
    expect(await c.opened).toBe(true);
    c.ws.send(hello({ world: 'cd'.repeat(32) }));
    expect((await c.waitClosed()).code).toBe(CloseCode.WORLD_MISMATCH);
  });

  it('closes an oversize frame with 1009', async () => {
    const s = await start();
    const c = new Client(s.port);
    await c.join();
    c.ws.send(Buffer.alloc(2000));
    expect((await c.waitClosed()).code).toBe(CloseCode.MESSAGE_TOO_BIG);
    await vi.waitFor(() => expect(s.metrics.closed.get('1009')).toBe(1));
  });

  it('answers a malformed upgrade request with 400', async () => {
    const s = await start();
    const { data } = await rawUpgrade(s.port, 'Sec-WebSocket-Version: 13\r\n');
    expect(data().toString()).toMatch(/^HTTP\/1\.1 400 /);
    expect(s.metrics.rejected.get('bad-upgrade')).toBe(1);
  });

  it('caps open sockets per address', async () => {
    const s = await start({ MAX_SOCKETS_PER_IP: '2' });
    const a = new Client(s.port);
    const b = new Client(s.port);
    expect(await a.opened).toBe(true);
    expect(await b.opened).toBe(true);
    const c = new Client(s.port);
    expect(await c.opened).toBe(false);
    expect(c.error).toBe('Unexpected server response: 429');
    expect(s.metrics.rejected.get('ip-sockets')).toBe(1);

    a.ws.close();
    await vi.waitFor(() => expect(s.connectionCount()).toBe(1));
    expect(await new Client(s.port).opened).toBe(true);
  });

  it('caps upgrades per address in 10 s', async () => {
    const s = await start({ MAX_JOINS_PER_IP: '2' });
    for (let i = 0; i < 2; i++) {
      const c = new Client(s.port);
      expect(await c.opened).toBe(true);
      c.ws.close();
    }
    const c = new Client(s.port);
    expect(await c.opened).toBe(false);
    expect(c.error).toBe('Unexpected server response: 429');
    expect(s.metrics.rejected.get('ip-joins')).toBe(1);
  });

  it('believes X-Forwarded-For from a trusted proxy', async () => {
    const s = await start({ MAX_SOCKETS_PER_IP: '1', TRUSTED_PROXIES: '127.0.0.1' });
    const as = (ip: string) => new Client(s.port, { headers: { 'x-forwarded-for': ip } });
    expect(await as('203.0.113.5').opened).toBe(true);
    expect(await as('203.0.113.6').opened).toBe(true);
    const again = as('203.0.113.5');
    expect(await again.opened).toBe(false);
    expect(again.error).toBe('Unexpected server response: 429');
  });

  it('ignores X-Forwarded-For from anyone else', async () => {
    const s = await start({ MAX_SOCKETS_PER_IP: '1' });
    const as = (ip: string) => new Client(s.port, { headers: { 'x-forwarded-for': ip } });
    expect(await as('203.0.113.5').opened).toBe(true);
    const other = as('203.0.113.6');
    expect(await other.opened).toBe(false);
    expect(other.error).toBe('Unexpected server response: 429');
  });

  it('closes connections past MAX_CONNECTIONS with 4008', async () => {
    const s = await start({ MAX_CONNECTIONS: '1' });
    const a = new Client(s.port);
    await a.join();
    const b = new Client(s.port);
    expect(await b.opened).toBe(true);
    expect(await b.waitClosed()).toEqual({ code: CloseCode.SERVER_FULL, reason: 'server full' });
    expect(s.metrics.rejected.get('server-full')).toBe(1);
    expect(a.closed).toBeNull();
    expect(s.connectionCount()).toBe(1);
  });

  it('cuts a socket that stops answering pings', async () => {
    const s = await start({}, { keepaliveMs: 30 });
    const c = new Client(s.port, { origin: ORIGIN, autoPong: false });
    await c.join();
    expect((await c.waitClosed()).code).toBe(1006);
    expect(s.metrics.closed.get('keepalive')).toBe(1);
  });

  it('keeps a socket that answers pings', async () => {
    const s = await start({}, { keepaliveMs: 30 });
    const c = new Client(s.port);
    await c.join();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(c.closed).toBeNull();
  });
});

describe('drain', () => {
  it('closes every socket with 1012, refuses newcomers and finishes within 5 s', async () => {
    const s = await start({}, { drainTimeoutMs: 300 });
    const seated = new Client(s.port);
    await seated.join();
    const waiting = new Client(s.port);
    expect(await waiting.opened).toBe(true);
    // Upgraded, but never answers the close frame: drain has to cut it.
    const raw = await rawUpgrade(s.port);
    expect(raw.data().toString()).toMatch(/^HTTP\/1\.1 101 /);

    const began = performance.now();
    const drained = s.drain();
    expect(s.drain()).toBe(drained);
    expect(s.health().ok).toBe(false);

    const res = await fetch(`http://127.0.0.1:${s.port}/healthz`);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ ok: false });
    const late = new Client(s.port);
    expect(await late.opened).toBe(false);
    expect(late.error).toBe('Unexpected server response: 503');

    expect(await seated.waitClosed()).toEqual({
      code: CloseCode.SERVER_RESTART,
      reason: 'server restarting',
    });
    expect((await waiting.waitClosed()).code).toBe(CloseCode.SERVER_RESTART);
    await drained;
    expect(performance.now() - began).toBeLessThan(5000);
    // The raw socket got a close frame with 1012, then was cut.
    const frames = raw.data().subarray(raw.data().indexOf('\r\n\r\n') + 4);
    expect(frames[0]).toBe(0x88);
    expect(frames.readUInt16BE(2)).toBe(CloseCode.SERVER_RESTART);
    await vi.waitFor(() => expect(raw.socket.destroyed || raw.socket.readableEnded).toBe(true));
    await expect(fetch(`http://127.0.0.1:${s.port}/healthz`)).rejects.toThrow();
    server = undefined;
  });
});

describe('restarts', () => {
  let dir = '';
  let stateFile = '';

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'folktown-restart-'));
    stateFile = join(dir, 'rooms-state.json');
  });

  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  /** Drains `s` as a restart would; the file-wide afterEach then has nothing left to drain. */
  async function stop(s: RunningServer): Promise<void> {
    await s.drain();
    server = undefined;
  }

  it('saves the rooms before the 1012, and the next start gives the seats back', async () => {
    const { log, lines } = recorder();
    const first = await start({}, { stateFile }, log);
    const anna = new Client(first.port);
    const a = await anna.join({
      name: 'Anna',
      join: { kind: 'create', private: true, mode: 'tdm' },
    });
    const code = a.room as string;
    const boris = new Client(first.port);
    const b = await boris.join({ name: 'Boris', join: { kind: 'room', code } });
    let savedAtClose = false;
    anna.ws.once('close', () => {
      savedAtClose = existsSync(stateFile);
    });
    await stop(first);
    expect(await anna.waitClosed()).toMatchObject({ code: CloseCode.SERVER_RESTART });
    expect(savedAtClose).toBe(true);
    expect(lines).toContain(`info saved 1 room with 2 seats to ${stateFile}`);

    // Mode 600, and each seat with the token its client holds.
    expect(statSync(stateFile).mode & 0o777).toBe(0o600);
    const saved = JSON.parse(readFileSync(stateFile, 'utf8')) as SavedRooms;
    expect(saved).toMatchObject({ format: 1, world: WORLD, rooms: [{ code, isPrivate: true }] });
    const room = saved.rooms[0] as SavedRoom;
    expect(room).toMatchObject({ mode: 'tdm', match: { arena: STUB_ARENA } });
    expect(room.seats).toEqual([
      { slot: a.id, token: a.resume, name: 'Anna', team: 0, eliminations: 0, timesEliminated: 0 },
      { slot: b.id, token: b.resume, name: 'Boris', team: 1, eliminations: 0, timesEliminated: 0 },
    ]);

    // The next process takes the file before it handles any connection and holds both seats.
    lines.length = 0;
    const second = await start({}, { stateFile }, log);
    expect(second.restored).toEqual({ rooms: 1, seats: 2, skipped: 0 });
    // Every room came back, so the used file, which holds Resume tokens, is deleted too.
    expect(readdirSync(dir)).toEqual([]);
    expect(lines.find((l) => l.startsWith('info restored'))).toMatch(
      new RegExp(`^info restored 1 room with 2 held seats from ${stateFile} \\(saved \\d+ s ago`),
    );
    expect(await (await fetch(`http://127.0.0.1:${second.port}/healthz`)).json()).toMatchObject({
      rooms: 1,
      players: 2,
      connections: 0,
    });

    // Boris resumes as his tab does after the 1012: the same seat, team and room; a new token.
    const again = new Client(second.port);
    const back = await again.join({
      name: 'Boris',
      join: { kind: 'room', code },
      resume: b.resume,
    });
    expect(back).toMatchObject({ id: b.id, room: code, private: true });
    expect(back.resume).not.toBe(b.resume);
    expect(back.tick).toBeGreaterThanOrEqual(room.tick);
    expect((back.roster as RosterEntry[]).map((r) => [r.id, r.name, r.team, r.away])).toEqual([
      [a.id, 'Anna', 0, true],
      [b.id, 'Boris', 1, false],
    ]);
    // Anna's seat is still held for her: someone else with the code gets another.
    const stranger = new Client(second.port);
    expect(await stranger.join({ join: { kind: 'room', code } })).toMatchObject({ id: 2 });
  });

  it('starts empty from a stale or broken file, so a resume gets 4005', async () => {
    const first = await start({}, { stateFile });
    const a = await new Client(first.port).join({
      join: { kind: 'create', private: false, mode: 'ffa' },
    });
    await stop(first);
    const saved = JSON.parse(readFileSync(stateFile, 'utf8')) as SavedRooms;

    for (const [text, reason] of [
      [JSON.stringify({ ...saved, savedAt: saved.savedAt - 121_000 }), /it was saved 12\d s ago/],
      ['{"format":1,', /it is not JSON/],
      [JSON.stringify({ ...saved, world: 'cd'.repeat(32) }), /another collision world/],
    ] as const) {
      writeFileSync(stateFile, text);
      const { log, lines } = recorder();
      const next = await start({}, { stateFile }, log);
      expect(next.restored).toEqual({ rooms: 0, seats: 0, skipped: 0 });
      expect(lines.filter((l) => l.startsWith('warn'))).toHaveLength(1);
      expect(lines.find((l) => l.startsWith('warn'))).toMatch(reason);
      expect(readdirSync(dir)).toEqual(['rooms-state.json.used']);
      const late = new Client(next.port);
      expect(await late.opened).toBe(true);
      late.ws.send(hello({ join: { kind: 'room', code: a.room }, resume: a.resume }));
      expect((await late.waitClosed()).code).toBe(CloseCode.ROOM_NOT_FOUND);
      await stop(next);
      expect(readdirSync(dir)).toEqual(['rooms-state.json.used']);
    }
  });

  it('keeps the used file when a room is not restored, beside the reason in the log', async () => {
    const first = await start({}, { stateFile });
    for (const name of ['Anna', 'Boris']) {
      const join = { kind: 'create', private: true, mode: 'ffa' } as const;
      await new Client(first.port).join({ name, join });
    }
    await stop(first);
    const { log, lines } = recorder();
    const next = await start({ MAX_ROOMS: '1' }, { stateFile }, log);
    expect(next.restored).toEqual({ rooms: 1, seats: 1, skipped: 1 });
    expect(lines.filter((l) => l.startsWith('warn'))).toEqual([
      expect.stringMatching(/^warn room \S+ not restored: every room slot is taken$/),
    ]);
    expect(readdirSync(dir)).toEqual(['rooms-state.json.used']);
  });

  it('writes nothing when nobody holds a seat, and nothing without a state file', async () => {
    const { log, lines } = recorder();
    const s = await start({}, { stateFile }, log);
    const c = new Client(s.port);
    expect(await c.opened).toBe(true);
    await stop(s);
    expect(lines).toContain('info no rooms with people in them to save');
    expect(readdirSync(dir)).toEqual([]);

    // startServer's default: no state file, so tests and tools leave nothing behind.
    const plain = await start();
    expect(plain.restored).toEqual({ rooms: 0, seats: 0, skipped: 0 });
    await new Client(plain.port).join();
    await stop(plain);
    expect(existsSync(join(process.cwd(), 'rooms-state.json'))).toBe(false);
  });
});

describe('injected clock', () => {
  it('times uptime, the keepalive and the metrics log, and drain stops them', async () => {
    const clock = new ManualClock();
    const lines: string[] = [];
    const log: Logger = { ...silentLogger, info: (msg) => lines.push(msg) };
    const s = await startServer(loadConfig({ HOST: '127.0.0.1', SERVER_PORT: '0' }), log, {
      roomFactory: createStubRoomFactory(),
      worldHash: WORLD,
      clock,
      ticker: false,
      metricsLogMs: 60_000,
    });
    server = s;
    const logged = () => lines.filter((line) => line.startsWith('metrics:')).length;
    expect(clock.pending()).toEqual([15_000, 60_000]);
    expect(s.health().uptimeS).toBe(0);
    clock.advance(59_999);
    expect(logged()).toBe(0);
    clock.advance(1);
    expect(logged()).toBe(1);
    expect(s.health().uptimeS).toBe(60);
    expect(s.status()).toContain(', up 60 s,');
    expect(clock.pending()).toEqual([15_000, 60_000]);
    await s.drain();
    server = undefined;
    expect(clock.pending()).toEqual([]);
  });
});

function makeCert(dir: string): boolean {
  try {
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-keyout',
        join(dir, 'key.pem'),
        '-out',
        join(dir, 'cert.pem'),
        '-days',
        '1',
        '-subj',
        '/CN=127.0.0.1',
      ],
      { stdio: 'ignore' },
    );
    return true;
  } catch {
    return false;
  }
}

describe('tls', () => {
  it('serves https and wss with TLS_CERT_FILE and TLS_KEY_FILE', async (ctx) => {
    const dir = mkdtempSync(join(tmpdir(), 'ft-tls-'));
    try {
      if (!makeCert(dir)) ctx.skip();
      const s = await start({
        TLS_CERT_FILE: join(dir, 'cert.pem'),
        TLS_KEY_FILE: join(dir, 'key.pem'),
      });
      const status = await new Promise<number>((resolve, reject) => {
        httpsGet(
          { host: '127.0.0.1', port: s.port, path: '/healthz', rejectUnauthorized: false },
          (res) => {
            res.resume();
            resolve(res.statusCode ?? 0);
          },
        ).on('error', reject);
      });
      expect(status).toBe(200);
      const c = new Client(s.port, { origin: ORIGIN, rejectUnauthorized: false }, 'wss');
      await c.join();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses to start when a TLS file is missing', async () => {
    await expect(
      start({ TLS_CERT_FILE: '/nonexistent/cert.pem', TLS_KEY_FILE: '/nonexistent/key.pem' }),
    ).rejects.toThrow(/TLS_CERT_FILE \/nonexistent\/cert\.pem can't be read/);
  });

  it('stops the runtime sampler when TLS fails to start', async () => {
    let stops = 0;
    const runtime: RuntimeSource = {
      rotate() {},
      stats() {
        throw new Error('not read before the server is up');
      },
      stop() {
        stops++;
      },
    };
    const missing = {
      TLS_CERT_FILE: '/nonexistent/cert.pem',
      TLS_KEY_FILE: '/nonexistent/key.pem',
    };
    await expect(start(missing, { runtime })).rejects.toThrow(/can't be read/);
    expect(stops).toBe(1);
    const dir = mkdtempSync(join(tmpdir(), 'folktown-badtls-'));
    try {
      writeFileSync(join(dir, 'cert.pem'), 'not a certificate\n');
      writeFileSync(join(dir, 'key.pem'), 'not a key\n');
      const bad = { TLS_CERT_FILE: join(dir, 'cert.pem'), TLS_KEY_FILE: join(dir, 'key.pem') };
      await expect(start(bad, { runtime })).rejects.toThrow();
      expect(stops).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
