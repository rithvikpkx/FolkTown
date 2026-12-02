/**
 * End-to-end harness: the real game server (S1's `startServer` with the real Room) on an
 * ephemeral port, and headless NetClients (the game's own netcode) over `ws` WebSockets through
 * the netcode lag simulator. The host loop calls `update` every 16 ms, as a browser frame would.
 */
import { performance } from 'node:perf_hooks';
import {
  type InputSampler,
  type LagOptions,
  lagsim,
  NetClient,
  type NetClientEvents,
  rttLag,
  type Scheduler,
  socketTransport,
} from '@folktown/netcode';
import { type JoinRequest, MsgType } from '@folktown/shared/net';
import { WebSocket } from 'ws';
import { loadConfig } from '../../src/config.ts';
import { silentLogger } from '../../src/log.ts';
import { createRoomFactory, type Room, type RoomFactoryDeps } from '../../src/room.ts';
import { type RunningServer, startServer } from '../../src/server.ts';
import type { LoadedWorld } from '../../src/world.ts';

/** Node's clock and timers in the netcode's Scheduler shape. */
export const nodeScheduler: Scheduler = {
  now: () => performance.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface TestServer {
  readonly server: RunningServer;
  /** Every room the server made, oldest first. */
  readonly rooms: Room[];
  readonly url: string;
  readonly world: LoadedWorld;
  /** Drains the server: every socket closed, the port released. */
  stop(): Promise<void>;
}

export interface RoomOverrides {
  /** Every room's seed, which picks its arenas, spawns and bot names. Default random. */
  seed?: number;
}

/**
 * Starts the server on 127.0.0.1, port 0, with no bots unless `env.BOT_FILL` says otherwise.
 * `deps` go to `createRoomFactory` (rules, mode, tuning, fillBots).
 */
export async function startTestServer(
  world: LoadedWorld,
  deps: Omit<RoomFactoryDeps, 'world'> = {},
  env: Record<string, string> = {},
  overrides: RoomOverrides = {},
): Promise<TestServer> {
  const factory = createRoomFactory({ ...deps, world });
  const rooms: Room[] = [];
  const config = loadConfig({ HOST: '127.0.0.1', SERVER_PORT: '0', BOT_FILL: '0', ...env });
  const seed = overrides.seed;
  const server = await startServer(config, silentLogger, {
    roomFactory: (options) => {
      const room = factory(seed === undefined ? options : { ...options, seed }) as Room;
      rooms.push(room);
      return room;
    },
    worldHash: world.hash,
    metricsLogMs: 0,
  });
  return {
    server,
    rooms,
    url: `ws://127.0.0.1:${server.port}/`,
    world,
    stop: () => server.drain(),
  };
}

export interface ClientOptions {
  name: string;
  input: InputSampler;
  /** Lag simulator seed. */
  seed: number;
  /** Default Quick Play. */
  join?: JoinRequest;
  /** One-way lag options; default `rttLag(80, 20)`, 80 ± 20 ms round trip. */
  lag?: LagOptions;
  events?: NetClientEvents;
  /** The client's own copy of the collision world; default the server's. */
  world?: LoadedWorld;
}

/** Sizes of the snapshots a client received, as they came off the socket. */
export interface ByteMeter {
  count: number;
  /** Bytes, summed. */
  total: number;
  max: number;
}

export interface TestClient {
  readonly client: NetClient;
  readonly socket: WebSocket;
  /** Close events the client reported. */
  readonly closes: { code: number; reason: string }[];
  readonly snapshots: ByteMeter;
}

/** Opens a WebSocket to the server and starts a NetClient on it (the hello goes out at once). */
export function connectClient(ts: TestServer, o: ClientOptions): TestClient {
  const world = o.world ?? ts.world;
  const socket = new WebSocket(ts.url);
  socket.on('error', () => {}); // reported through the close event
  const snapshots: ByteMeter = { count: 0, total: 0, max: 0 };
  socket.on('message', (data, isBinary) => {
    if (!isBinary) return;
    const bytes = Array.isArray(data)
      ? Buffer.concat(data)
      : data instanceof ArrayBuffer
        ? new Uint8Array(data)
        : data;
    if (bytes[0] !== MsgType.SNAP) return;
    snapshots.count++;
    snapshots.total += bytes.length;
    if (bytes.length > snapshots.max) snapshots.max = bytes.length;
  });
  const transport = lagsim(
    socketTransport(socket),
    { ...(o.lag ?? rttLag(80, 20)), seed: o.seed },
    nodeScheduler,
  );
  const closes: { code: number; reason: string }[] = [];
  const client = new NetClient({
    transport,
    hello: {
      name: o.name,
      join: o.join ?? { kind: 'quick' },
      build: 'e2e-test',
      world: world.hash,
    },
    world: world.world,
    input: o.input,
    now: nodeScheduler.now,
    events: {
      ...o.events,
      close(code, reason, info) {
        closes.push({ code, reason });
        o.events?.close?.(code, reason, info);
      },
    },
  });
  return { client, socket, closes, snapshots };
}

export interface DriveOptions {
  /** Host frame interval, ms (16). */
  frameMs?: number;
  /** Called after every frame's updates. */
  each?: (now: number) => void;
  /** Stops early once this returns true. */
  until?: () => boolean;
}

/**
 * Updates every client once per frame for `ms` milliseconds of real time. Returns true when
 * `until` ended it early.
 */
export async function drive(
  clients: readonly NetClient[],
  ms: number,
  o: DriveOptions = {},
): Promise<boolean> {
  const frameMs = o.frameMs ?? 16;
  const end = nodeScheduler.now() + ms;
  for (;;) {
    const now = nodeScheduler.now();
    for (const c of clients) c.update(now);
    o.each?.(now);
    if (o.until?.()) return true;
    if (now >= end) return false;
    await sleep(frameMs);
  }
}

/** One line of a client's numbers for the test log. */
export function describeClient(label: string, c: NetClient): string {
  const s = c.stats;
  const e = c.errors;
  const cm = (m: number) => `${(m * 100).toFixed(1)} cm`;
  return (
    `${label}: rtt ${s.rttMs.toFixed(0)} ms, jitter ${s.jitterMs.toFixed(1)} ms, ` +
    `interp ${s.interpDelayMs.toFixed(0)} ms, ${s.snapshotRate.toFixed(1)} snapshots/s, ` +
    `queue ${s.inputQueueDepth.toFixed(1)}/${s.queueTarget.toFixed(1)}, ` +
    `prediction error p50 ${cm(e.p50)} p99 ${cm(e.p99)} max ${cm(e.max)} ` +
    `(${e.count} snapshots, ${e.zeros} exact), corrections ${s.corrections}, snaps ${s.snaps}, ` +
    `underruns ${s.underruns}, skipped ticks ${s.skippedTicks}`
  );
}
