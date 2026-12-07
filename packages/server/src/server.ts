/**
 * The game server: `/healthz`, `/metrics` and the WebSocket rooms, on one port.
 *
 * Upgrades are checked before the WebSocket handshake, in this order: draining (503), the Origin
 * allow-list (403; a request without an Origin is a non-browser tool and is let through), then the
 * client's address after trusted-proxy resolution (ip.ts): at most `maxSocketsPerIp` open sockets
 * and `maxJoinsPerIp` upgrades in any 10 s (429). A browser sees these as a failed connection
 * (1006). Past `maxConnections` the handshake completes and the socket is closed with 4008, so
 * the player can be told the server is full. Any path is accepted.
 *
 * Then connection.ts runs each socket and rooms.ts seats it; one ticker steps every room at
 * 60 Hz. Every socket is pinged every 15 s and cut when it misses two pings.
 *
 * With `TLS_CERT_FILE` and `TLS_KEY_FILE` set the server speaks HTTPS and WSS itself.
 *
 * Restarts: with a state file (`ServerOptions.stateFile`), a drain saves every room with people in
 * it before the first 1012, and the next start restores them before it handles any connection,
 * so the clients' automatic resumes land in the same rooms and seats (statefile.ts, rooms.ts).
 */
import { timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  createServer as createHttpServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
  STATUS_CODES,
} from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import type { Duplex } from 'node:stream';
import { CloseCode, MAX_CLIENT_FRAME_BYTES } from '@folktown/shared/net';
import { type WebSocket, WebSocketServer } from 'ws';
import { type Config, originAllowed } from './config.ts';
import { CLOSE_GRACE_MS, Connection } from './connection.ts';
import { type RoomFactory, SAVED_ROOMS_FORMAT } from './contracts.ts';
import { clientIp, ipKey, parseAddressList } from './ip.ts';
import { type Logger, plural } from './log.ts';
import { type Gauges, Metrics, type MetricsSnapshot } from './metrics.ts';
import { type RestoreSummary, type RoomSummary, Rooms } from './rooms.ts';
import {
  type HostInfo,
  hostInfo,
  processCpu,
  type RuntimeSource,
  startRuntimeSampler,
} from './runtime.ts';
import {
  dropStateFile,
  dropUsedStateFile,
  takeStateFile,
  writeStateFile,
  writeStateFileAsync,
} from './statefile.ts';
import { every, systemClock, Ticker, type TickerClock } from './ticker.ts';
import { VERSION } from './version.ts';

/** The window `maxJoinsPerIp` counts upgrades in. */
export const JOIN_WINDOW_MS = 10_000;
/** How long `drain` waits for close handshakes before cutting the sockets left. */
export const DRAIN_TIMEOUT_MS = 2000;
/** Metrics log interval. */
export const METRICS_LOG_MS = 60_000;
/** Periodic crash-recovery room-state checkpoint interval (`V-NET-039`, 10 s). */
export const STATE_CHECKPOINT_MS = 10_000;
/** Slow-header and slow-body guard for HTTP requests, upgrades included. */
const REQUEST_TIMEOUT_MS = 10_000;

export interface ServerOptions {
  /** Makes each room: room.ts's `createRoomFactory`, or `createStubRoomFactory` in tests. */
  roomFactory: RoomFactory;
  /** The loaded collision world's hash (64 hex digits). A hello must name it, else 4003. */
  worldHash: string;
  /**
   * Clock and timers for everything the server times: the ticker, connections, rooms, metrics
   * (uptime and the log), keepalive, the 4008 close grace and the drain timeout. Default
   * `systemClock`. Only the wall-clock `startedAt` and Node's HTTP request timeouts don't use it.
   */
  clock?: TickerClock;
  /** Overrides `config.keepaliveMs` (KEEPALIVE_S, 15 s). */
  keepaliveMs?: number;
  /** Overrides `config.helloTimeoutMs` (HELLO_TIMEOUT_S, 5 s). */
  helloTimeoutMs?: number;
  /** Default `DRAIN_TIMEOUT_MS`. */
  drainTimeoutMs?: number;
  /** Default `METRICS_LOG_MS`; 0 turns the metrics log off. */
  metricsLogMs?: number;
  /** Start the 60 Hz ticker. Default true; a test may call `rooms.step()` itself instead. */
  ticker?: boolean;
  /** Passed to `Rooms`; tests shorten them. */
  seatHoldMs?: number;
  emptyRoomMs?: number;
  lonelyRoomMs?: number;
  restoreHoldMs?: number;
  /**
   * The state file (statefile.ts): periodic checkpoints and drain save the rooms to it and the
   * next start restores them from it. Default null: neither. main.ts passes `config.stateFile`
   * (env `STATE_FILE`).
   */
  stateFile?: string | null;
  /**
   * Periodic state-file checkpoint interval in ms when `stateFile` is set (`V-NET-039`).
   * Default `STATE_CHECKPOINT_MS` (10 s); 0 turns periodic checkpoints off (drain-only).
   */
  checkpointIntervalMs?: number;
  /**
   * The runtime sampler behind `/metrics` and the metrics log (event loop, GC, CPU waits). Default:
   * runtime.ts's `startRuntimeSampler`. null: none. The server stops it on drain.
   */
  runtime?: RuntimeSource | null;
}

/** The `/healthz` body. Public: anyone may read it. */
export interface Health {
  /** False while draining (the status is then 503). */
  ok: boolean;
  version: string;
  /** `process.version`, such as `v20.12.2`. */
  node: string;
  /** The collision world's hash; a hello's `world` must match it. */
  world: string;
  /** Wall-clock milliseconds when the process started listening. */
  startedAt: number;
  uptimeS: number;
  rooms: number;
  /** People in rooms: connected, away or held for a resume. */
  players: number;
  connections: number;
}

/** The `/metrics` body (with the bearer token). */
export interface MetricsReport extends MetricsSnapshot {
  version: string;
  node: string;
  /** The machine: CPU model, CPUs, kernel (runtime.ts `hostInfo`, read once at start). */
  host: HostInfo;
  world: string;
  rssBytes: number;
  heapUsedBytes: number;
  players: number;
  /** Open sockets, seated or not (4008 refusals excluded). */
  sockets: number;
  rooms: RoomSummary[];
}

/** A started game server. */
export interface RunningServer {
  readonly port: number;
  /** Wall-clock milliseconds when the server started listening. */
  readonly startedAt: number;
  readonly rooms: Rooms;
  readonly metrics: Metrics;
  readonly ticker: Ticker;
  readonly draining: boolean;
  /** What the start restored from the state file; all zeros when it restored nothing. */
  readonly restored: RestoreSummary;
  /** Open sockets with a connection: waiting for a hello, or seated. */
  connectionCount(): number;
  health(): Health;
  /** One line per room, for the `rooms` console command. */
  describeRooms(): string[];
  /** One line for the `status` console command. */
  status(): string;
  /** Writes a crash-recovery state checkpoint now when `stateFile` is configured. */
  checkpoint(): Promise<void>;
  /**
   * Refuses new upgrades (503) and hellos, saves the rooms to the state file (if there is one),
   * closes every socket with 1012, waits up to `drainTimeoutMs` for the close handshakes, cuts
   * what is left and stops listening. Every call returns the same promise.
   */
  drain(): Promise<void>;
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): void {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(text),
    ...headers,
  });
  res.end(text);
}

/**
 * `/healthz` is public, and a page on any site may read it: a branch preview asks each test server
 * what it runs to find the one on its own build (packages/saltline/src/net/servers.js).
 */
const HEALTH_HEADERS = { 'access-control-allow-origin': '*' };

function bearerMatches(req: IncomingMessage, token: string): boolean {
  if (token === '') return false;
  const header = req.headers.authorization ?? '';
  const given = Buffer.from(header.startsWith('Bearer ') ? header.slice(7) : '');
  const want = Buffer.from(token);
  return given.length === want.length && timingSafeEqual(given, want);
}

function errorText(err: unknown): string {
  return err instanceof Error ? (err.stack ?? err.message) : String(err);
}

/** Answers an upgrade request with a plain HTTP error and closes the socket. */
function refuseUpgrade(socket: Duplex, status: number): void {
  if (!socket.writable) {
    socket.destroy();
    return;
  }
  const text = STATUS_CODES[status] ?? '';
  socket.once('finish', () => socket.destroy());
  socket.end(
    `HTTP/1.1 ${status} ${text}\r\nConnection: close\r\n` +
      `Content-Type: text/plain; charset=utf-8\r\nContent-Length: ${Buffer.byteLength(text)}\r\n` +
      `\r\n${text}`,
  );
}

function readTlsFile(key: string, file: string): Buffer {
  try {
    return readFileSync(file);
  } catch (err) {
    throw new Error(`${key} ${file} can't be read: ${(err as Error).message}`);
  }
}

/** Plain HTTP, or HTTPS when both TLS files are set. */
function createHttp(
  config: Config,
  handler: (req: IncomingMessage, res: ServerResponse) => void,
): Server {
  if (config.tlsCertFile === null || config.tlsKeyFile === null) return createHttpServer(handler);
  const cert = readTlsFile('TLS_CERT_FILE', config.tlsCertFile);
  const key = readTlsFile('TLS_KEY_FILE', config.tlsKeyFile);
  // An https.Server has every http.Server member used here.
  return createHttpsServer({ cert, key }, handler) as unknown as Server;
}

/** Per-address caps: open sockets, and upgrades in the last `JOIN_WINDOW_MS`. */
class AddressLimits {
  private readonly maxSockets: number;
  private readonly maxJoins: number;
  private readonly sockets = new Map<string, number>();
  /** Upgrade times per address, oldest first, at most `maxJoins` of them. */
  private readonly joins = new Map<string, number[]>();

  constructor(maxSockets: number, maxJoins: number) {
    this.maxSockets = maxSockets;
    this.maxJoins = maxJoins;
  }

  /** Counts an upgrade from `key` and returns null, or returns why it is refused. */
  admit(key: string, now: number): 'ip-sockets' | 'ip-joins' | null {
    if ((this.sockets.get(key) ?? 0) >= this.maxSockets) return 'ip-sockets';
    let times = this.joins.get(key);
    if (times === undefined) {
      times = [];
      this.joins.set(key, times);
    }
    while (times.length > 0 && now - (times[0] as number) >= JOIN_WINDOW_MS) times.shift();
    if (times.length >= this.maxJoins) return 'ip-joins';
    times.push(now);
    return null;
  }

  opened(key: string): void {
    this.sockets.set(key, (this.sockets.get(key) ?? 0) + 1);
  }

  closed(key: string): void {
    const n = (this.sockets.get(key) ?? 0) - 1;
    if (n > 0) this.sockets.set(key, n);
    else this.sockets.delete(key);
  }

  /** Forgets addresses with no upgrade in the window. */
  prune(now: number): void {
    for (const [key, times] of this.joins) {
      const last = times[times.length - 1];
      if (last === undefined || now - last >= JOIN_WINDOW_MS) this.joins.delete(key);
    }
  }
}

/** Starts the HTTP and WebSocket server and the ticker; resolves once it is listening. */
export async function startServer(
  config: Config,
  log: Logger,
  options: ServerOptions,
): Promise<RunningServer> {
  const clock = options.clock ?? systemClock;
  const now = () => clock.now();
  const keepaliveMs = options.keepaliveMs ?? config.keepaliveMs;
  const drainTimeoutMs = options.drainTimeoutMs ?? DRAIN_TIMEOUT_MS;
  const metricsLogMs = options.metricsLogMs ?? METRICS_LOG_MS;
  const checkpointIntervalMs = options.checkpointIntervalMs ?? STATE_CHECKPOINT_MS;
  const worldHash = options.worldHash;
  const stateFile = options.stateFile ?? null;
  const trusted = parseAddressList(config.trustedProxies);

  const runtime = options.runtime === undefined ? startRuntimeSampler({ now }) : options.runtime;
  const host = hostInfo();
  const metrics = new Metrics(now, runtime);
  const rooms = new Rooms({
    factory: options.roomFactory,
    log,
    metrics,
    maxRooms: config.maxRooms,
    maxRoomsPerIp: config.maxRoomsPerIp,
    maxPrivateRoomsPerIp: config.maxPrivateRoomsPerIp,
    publicRoomReserve: config.publicRoomReserve,
    defaultMode: config.defaultMode,
    botFill: config.botFill,
    now,
    awayTimeoutMs: config.awayTimeoutMs,
    seatHoldMs: options.seatHoldMs,
    emptyRoomMs: options.emptyRoomMs,
    lonelyRoomMs: options.lonelyRoomMs,
    restoreHoldMs: options.restoreHoldMs,
  });
  const ticker = new Ticker({
    step: () => rooms.step(),
    clock,
    cpu: processCpu,
    onTick: (ms, late, cpu) => metrics.recordTick(ms, late, rooms.stepTimes, cpu),
    onSkip: (ticks) => metrics.recordSkip(ticks),
    onError: (err) => log.error(`tick failed: ${errorText(err)}`),
  });

  /** Every socket with a connection, with its `ws` socket for a last-resort cut. */
  const connections = new Map<Connection, WebSocket>();
  /** Sockets being closed with 4008, which never get a connection. */
  const overflow = new Set<WebSocket>();
  const limits = new AddressLimits(config.maxSocketsPerIp, config.maxJoinsPerIp);
  let nextId = 0;
  let draining = false;
  let startedAt = Date.now();
  let onIdle: (() => void) | null = null;
  let restored: RestoreSummary = { rooms: 0, seats: 0, skipped: 0 };

  const gauges = (): Gauges => ({
    rooms: rooms.roomCount(),
    players: rooms.playerCount(),
    connections: connections.size,
  });

  function health(): Health {
    const g = gauges();
    return {
      ok: !draining,
      version: VERSION,
      node: process.version,
      world: worldHash,
      startedAt,
      uptimeS: metrics.uptimeS(),
      rooms: g.rooms,
      players: g.players,
      connections: g.connections,
    };
  }

  function report(): MetricsReport {
    const mem = process.memoryUsage();
    return {
      version: VERSION,
      node: process.version,
      host,
      world: worldHash,
      rssBytes: mem.rss,
      heapUsedBytes: mem.heapUsed,
      ...metrics.snapshot(),
      players: rooms.playerCount(),
      sockets: connections.size,
      rooms: rooms.describe(),
    };
  }

  function status(): string {
    const mem = process.memoryUsage();
    const t = metrics.tickStats();
    const g = gauges();
    return (
      `version ${VERSION}, node ${process.version}, up ${metrics.uptimeS()} s, ` +
      `rss ${Math.round(mem.rss / 1048576)} MB; tick avg ${t.avgMs.toFixed(2)} ms, ` +
      `p50 ${t.p50Ms.toFixed(2)} ms, p99 ${t.p99Ms.toFixed(2)} ms, late ${metrics.lateTicks}, ` +
      `skipped ${metrics.skippedTicks}; ` +
      `rooms ${g.rooms}, players ${g.players}, connections ${g.connections}` +
      (draining ? '; draining' : '')
    );
  }

  function onRequest(req: IncomingMessage, res: ServerResponse): void {
    const path = (req.url ?? '/').split('?')[0];
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { allow: 'GET, HEAD' }).end();
      return;
    }
    if (path === '/healthz') {
      sendJson(res, draining ? 503 : 200, health(), HEALTH_HEADERS);
      return;
    }
    if (path === '/metrics') {
      if (!bearerMatches(req, config.metricsToken)) {
        res.writeHead(404).end();
        return;
      }
      sendJson(res, 200, report());
      return;
    }
    res
      .writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      .end('FolkTown game server\n');
  }

  let http: Server;
  try {
    http = createHttp(config, onRequest);
  } catch (err) {
    // A TLS file that can't be read, or a bad certificate or key: stop the sampler started
    // above, as a failed listen does.
    runtime?.stop();
    throw err;
  }
  http.headersTimeout = REQUEST_TIMEOUT_MS;
  http.requestTimeout = REQUEST_TIMEOUT_MS;

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_CLIENT_FRAME_BYTES,
    perMessageDeflate: false,
    clientTracking: false,
  });
  // A malformed upgrade request (no key, wrong version): `ws` leaves the answer to us.
  wss.on('wsClientError', (_err, socket) => refuse(socket, 400, 'bad-upgrade'));

  function refuse(socket: Duplex, status: number, reason: string): void {
    metrics.reject(reason);
    refuseUpgrade(socket, status);
  }

  function onUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    socket.on('error', () => socket.destroy());
    if (draining) {
      refuse(socket, 503, 'draining');
      return;
    }
    if (!originAllowed(req.headers.origin, config.allowedOrigins)) {
      refuse(socket, 403, 'origin');
      return;
    }
    const address = clientIp(
      req.socket.remoteAddress,
      req.headers['x-forwarded-for'],
      trusted,
      req.headers['cf-connecting-ip'],
    );
    const key = ipKey(address);
    const limited = limits.admit(key, now());
    if (limited !== null) {
      refuse(socket, 429, limited);
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => accept(ws, address, key));
  }

  function accept(ws: WebSocket, address: string, key: string): void {
    metrics.accepted++;
    limits.opened(key);
    ws.on('close', () => limits.closed(key));
    if (connections.size >= config.maxConnections) {
      metrics.reject('server-full');
      metrics.closedWith(CloseCode.SERVER_FULL);
      overflow.add(ws);
      const timer = clock.setTimeout(() => ws.terminate(), CLOSE_GRACE_MS);
      ws.on('error', () => {});
      ws.on('close', () => {
        clock.clearTimeout(timer);
        overflow.delete(ws);
      });
      ws.close(CloseCode.SERVER_FULL, 'server full');
      return;
    }
    const conn = new Connection(ws, {
      id: ++nextId,
      address,
      lobby: rooms,
      metrics,
      log,
      clock,
      worldHash,
      clientBuilds: config.clientBuilds,
      phase: () => ticker.phase(),
      helloTimeoutMs: options.helloTimeoutMs ?? config.helloTimeoutMs,
      onClosed: (c) => {
        connections.delete(c);
        if (connections.size === 0) onIdle?.();
      },
    });
    connections.set(conn, ws);
    ws.on('message', (data, isBinary) => conn.onMessage(data, isBinary));
    ws.on('pong', () => conn.onPong());
    ws.on('error', (err) => conn.onError(err));
    ws.on('close', (code) => conn.onSocketClose(code));
  }

  http.on('upgrade', onUpgrade);

  /** Takes the state file and opens its rooms again. Never throws: a failure only logs. */
  function restoreRooms(file: string): RestoreSummary {
    const none: RestoreSummary = { rooms: 0, seats: 0, skipped: 0 };
    try {
      const wallNow = Date.now();
      const taken = takeStateFile(file, { now: wallNow, world: worldHash });
      if (taken.kind === 'none') return none;
      if (taken.kind === 'refused') {
        log.warn(`state file ${file} not used: ${taken.reason}`);
        return none;
      }
      const state = taken.state;
      const age = wallNow - state.savedAt;
      const summary = rooms.restore(state.rooms, age);
      log.info(
        `restored ${plural(summary.rooms, 'room')} with ${plural(summary.seats, 'held seat')} ` +
          `from ${file} (saved ${Math.max(0, Math.round(age / 1000))} s ago by ${state.version})` +
          (summary.skipped > 0 ? `; ${summary.skipped} not restored` : ''),
      );
      // With every room open again the used file's Resume tokens needn't stay on disk; it stays
      // when a room wasn't restored, beside the log's reason, for a post-mortem.
      if (summary.skipped === 0) {
        const kept = dropUsedStateFile(file);
        if (kept !== null) log.warn(`state file ${file}.used not deleted: ${kept}`);
      }
      return summary;
    } catch (err) {
      log.error(`state file ${file} not used: ${errorText(err)}`);
      return none;
    }
  }

  let checkpointInFlight: Promise<void> | null = null;
  let wroteCheckpoint = false;

  /** Writes a periodic crash-recovery checkpoint asynchronously (single-flight). Never throws. */
  function checkpointRooms(file: string): Promise<void> {
    if (draining) return checkpointInFlight ?? Promise.resolve();
    if (checkpointInFlight !== null) return checkpointInFlight;
    const job = (async () => {
      try {
        const saved = rooms.save();
        if (saved.length === 0) {
          if (wroteCheckpoint) {
            const kept = dropStateFile(file);
            if (kept !== null) log.warn(`state file ${file} not cleared: ${kept}`);
            else wroteCheckpoint = false;
          }
          return;
        }
        await writeStateFileAsync(file, {
          format: SAVED_ROOMS_FORMAT,
          version: VERSION,
          world: worldHash,
          savedAt: Date.now(),
          rooms: saved,
        });
        wroteCheckpoint = true;
      } catch (err) {
        log.error(`state checkpoint ${file} not written: ${errorText(err)}`);
      } finally {
        checkpointInFlight = null;
      }
    })();
    checkpointInFlight = job;
    return job;
  }

  /** Writes every room with people in it to the state file. Never throws: a failure only logs. */
  function saveRooms(file: string): void {
    try {
      const saved = rooms.save();
      if (saved.length === 0) {
        if (wroteCheckpoint) {
          const kept = dropStateFile(file);
          if (kept !== null) log.warn(`state file ${file} not cleared: ${kept}`);
          else wroteCheckpoint = false;
        }
        log.info('no rooms with people in them to save');
        return;
      }
      writeStateFile(file, {
        format: SAVED_ROOMS_FORMAT,
        version: VERSION,
        world: worldHash,
        savedAt: Date.now(),
        rooms: saved,
      });
      wroteCheckpoint = true;
      const seats = saved.reduce((n, r) => n + r.seats.length, 0);
      log.info(`saved ${plural(saved.length, 'room')} with ${plural(seats, 'seat')} to ${file}`);
    } catch (err) {
      log.error(`state file ${file} not written: ${errorText(err)}`);
    }
  }

  try {
    await new Promise<void>((resolve, reject) => {
      http.once('error', reject);
      http.listen(config.port, config.host, () => {
        http.off('error', reject);
        // Restore here, in the listen callback, so no connection is handled before the rooms are
        // back; a failed listen leaves the state file for the next start.
        if (stateFile !== null) restored = restoreRooms(stateFile);
        resolve();
      });
    });
  } catch (err) {
    runtime?.stop();
    throw err;
  }
  http.on('error', (err) => log.error(`http server: ${err.message}`));
  startedAt = Date.now();
  const port = (http.address() as AddressInfo).port;
  const scheme = config.tlsCertFile === null ? 'http/ws' : 'https/wss';
  log.info(`listening on ${config.host}:${port} (${scheme})`);

  const stopKeepalive = every(clock, keepaliveMs, () => {
    for (const conn of connections.keys()) conn.heartbeat();
    limits.prune(now());
  });
  const stopLogging =
    metricsLogMs > 0 ? metrics.startLogging(log, metricsLogMs, gauges, clock) : null;
  const stopCheckpoint =
    stateFile !== null && checkpointIntervalMs > 0
      ? every(clock, checkpointIntervalMs, () => {
          void checkpointRooms(stateFile);
        })
      : null;
  if (options.ticker ?? true) ticker.start();

  async function drainNow(): Promise<void> {
    draining = true;
    ticker.stop();
    stopKeepalive();
    stopCheckpoint?.();
    stopLogging?.();
    runtime?.stop();
    if (checkpointInFlight !== null) await checkpointInFlight;
    // Save after the last step and before the first 1012, so every seat's token is the one its
    // client will resume with.
    if (stateFile !== null) saveRooms(stateFile);
    log.info(`draining: closing ${plural(connections.size, 'socket')} with 1012`);
    http.closeIdleConnections();
    rooms.drain();
    for (const conn of [...connections.keys()]) {
      conn.close(CloseCode.SERVER_RESTART, 'server restarting');
    }
    for (const ws of overflow) ws.terminate();
    if (connections.size > 0) {
      await new Promise<void>((resolve) => {
        const timer = clock.setTimeout(resolve, drainTimeoutMs);
        onIdle = () => {
          clock.clearTimeout(timer);
          resolve();
        };
      });
      onIdle = null;
    }
    for (const ws of connections.values()) ws.terminate();
    wss.close();
    http.closeAllConnections();
    await new Promise<void>((resolve) => http.close(() => resolve()));
    log.info('drained');
  }

  let drained: Promise<void> | null = null;

  return {
    port,
    get startedAt() {
      return startedAt;
    },
    rooms,
    metrics,
    ticker,
    get draining() {
      return draining;
    },
    get restored() {
      return restored;
    },
    connectionCount: () => connections.size,
    health,
    describeRooms: () => rooms.describeLines(),
    status,
    checkpoint() {
      return stateFile !== null ? checkpointRooms(stateFile) : Promise.resolve();
    },
    drain() {
      drained ??= drainNow();
      return drained;
    },
  };
}
