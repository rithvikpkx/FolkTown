import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import {
  AWAY_TIMEOUT_MS,
  HELLO_TIMEOUT_MS,
  isBuildId,
  isMatchMode,
  type MatchMode,
} from '@folktown/shared/net';
import { parseAddressList } from './ip.ts';
import {
  DEFAULT_MATCH_MODE,
  DEFAULT_MAX_PRIVATE_ROOMS_PER_IP,
  DEFAULT_MAX_ROOMS_PER_IP,
  DEFAULT_PUBLIC_ROOM_RESERVE,
} from './rooms.ts';
import { DEFAULT_STATE_FILE, DEFAULT_STATE_SAVE_MS } from './statefile.ts';

/**
 * Server settings. Precedence: environment variables, then `.env` in the base folder (see
 * `loadDotEnv`), then the defaults below. The base folder is the bundle's own folder
 * (`/home/container` on DanBot), or the working directory when running from source; `.env`,
 * relative paths and the default collision files are looked up there.
 *
 * On DanBot the AIO startup command runs without a shell, so `VAR=value node …` doesn't work
 * there; the deploy script writes `.env` instead.
 */
export interface Config {
  host: string;
  port: number;
  /** Exact origins, or patterns where `*` stands for one run of letters, digits and dashes. */
  allowedOrigins: readonly string[];
  /** Addresses or CIDR ranges allowed to set `X-Forwarded-For`. */
  trustedProxies: readonly string[];
  /** Bearer token for `/metrics`. Empty turns `/metrics` off. */
  metricsToken: string;
  maxConnections: number;
  /**
   * Open sockets one address (an IPv4 address or an IPv6 /64) may have; another upgrade is refused
   * with HTTP 429. Many players can share an address (a campus Wi-Fi NAT, a hall, a phone carrier),
   * so this sits well above `maxSeatsPerIp`, leaving room for reconnects whose old sockets are
   * still closing.
   */
  maxSocketsPerIp: number;
  /**
   * New sockets (WebSocket upgrades) one address may open in any 10 s window, reconnects and
   * resumes included; more are refused with HTTP 429. As large as `maxSeatsPerIp`, so every seat
   * one address holds can come back at once after a restart or a network blip.
   */
  maxJoinsPerIp: number;
  /**
   * Seats one address may hold across all rooms, connected or held for a resume; another join,
   * Quick Play or create is refused with 4008 'seat limit'. Resumes and takeovers of a seat the
   * address already holds are never refused by it.
   */
  maxSeatsPerIp: number;
  maxRooms: number;
  /**
   * Open rooms that one address (an IPv4 address or an IPv6 /64) may have created with a
   * `create`, public or private; another create is refused with 4008. Rooms that Quick Play opens
   * don't count. 0 allows no creates, while Quick Play still works.
   */
  maxRoomsPerIp: number;
  /**
   * Open private rooms that one address (an IPv4 address or an IPv6 /64) may have created at
   * once; another is refused with 4008. 0 turns private rooms off.
   */
  maxPrivateRoomsPerIp: number;
  /**
   * Room slots kept for public rooms: a private room is refused with 4008 if creating it would
   * leave fewer free slots than this. Empty rooms count as free, since they are closed on demand.
   */
  publicRoomReserve: number;
  /** The mode of a room that Quick Play or `create` opens for a hello that names no mode. */
  defaultMode: MatchMode;
  /** Rooms are topped up with server bots to this many players. */
  botFill: number;
  /** A seat away (or connected without sending commands) this long is closed with 4006. */
  awayTimeoutMs: number;
  /** A socket that hasn't sent its hello this long after opening is closed with 4000. */
  helloTimeoutMs: number;
  /** Every socket is pinged this often; one that misses two pings in a row is cut. */
  keepaliveMs: number;
  /** Build ids a hello may carry; empty accepts any build. A miss closes with 4002. */
  clientBuilds: readonly string[];
  /** Folder holding `collision.bin.gz` and `collision.json`. */
  collisionDir: string;
  /** Absolute paths of the TLS certificate and key (both or neither); null serves plain ws. */
  tlsCertFile: string | null;
  tlsKeyFile: string | null;
  /**
   * Where the rooms are saved for the next process to restore (statefile.ts), on drain and by the
   * autosave: `STATE_FILE`, default `rooms-state.json` in the base folder. Set it empty to turn
   * saving and restoring off (null). Running from source it is off unless `STATE_FILE` is set,
   * since the base folder is then the working directory, usually the repository.
   */
  stateFile: string | null;
  /**
   * While anyone is in a room, the state file is saved at least this often, and within a second
   * of a seat changing, so a crash or a kill loses only the last few seconds: `STATE_SAVE_S`,
   * default 5. 0 saves on drain only. Does nothing while `stateFile` is null.
   */
  stateSaveMs: number;
}

/** How the server runs, for the defaults that depend on it. */
export interface ConfigOptions {
  /** Running from source (`node src/main.ts`) rather than the bundle. Default false. */
  fromSource?: boolean;
}

export type Env = Record<string, string | undefined>;

export const DEFAULT_PORT = 8787;

export const DEFAULT_ORIGINS: readonly string[] = [
  'https://folktown.rithvik.si',
  'https://folktown.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

/** Thrown for a setting that can't be used; the server refuses to start. */
export class ConfigError extends Error {
  override name = 'ConfigError';
}

/**
 * Loads `KEY=value` lines from `file` into `env`, without overriding keys that are already set.
 * Returns the keys it set. A missing file is not an error.
 */
export function loadDotEnv(file: string, env: Env = process.env): string[] {
  if (!existsSync(file)) return [];
  const parsed = parseEnv(readFileSync(file, 'utf8'));
  const set: string[] = [];
  for (const [key, value] of Object.entries(parsed)) {
    if (env[key] !== undefined || value === undefined) continue;
    env[key] = value;
    set.push(key);
  }
  return set;
}

function int(env: Env, key: string, fallback: number, min: number, max: number): number {
  const raw = env[key]?.trim();
  if (raw === undefined || raw === '') return fallback;
  if (!/^\d+$/.test(raw)) throw new ConfigError(`${key} must be a whole number, got "${raw}"`);
  const n = Number(raw);
  if (n < min || n > max)
    throw new ConfigError(`${key} must be between ${min} and ${max}, got ${n}`);
  return n;
}

/** A duration set in whole seconds, returned in milliseconds; unset gives `fallbackMs` as is. */
function seconds(env: Env, key: string, fallbackMs: number, min: number, max: number): number {
  const raw = env[key]?.trim();
  if (raw === undefined || raw === '') return fallbackMs;
  return int(env, key, 0, min, max) * 1000;
}

function matchMode(env: Env, key: string, fallback: MatchMode): MatchMode {
  const raw = env[key]?.trim().toLowerCase();
  if (raw === undefined || raw === '') return fallback;
  if (!isMatchMode(raw)) throw new ConfigError(`${key} must be ffa or tdm, got "${raw}"`);
  return raw;
}

function list(env: Env, key: string): string[] | undefined {
  const raw = env[key];
  if (raw === undefined) return undefined;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '');
}

const ORIGIN_RE = /^https?:\/\/(?:[a-z0-9*-]+\.)*[a-z0-9*-]+(?::\d{1,5})?$/;

function defaultCollisionDir(baseDir: string): string {
  if (existsSync(join(baseDir, 'collision.bin.gz'))) return baseDir;
  return fileURLToPath(new URL('../../saltline/public/campus/hifi/', import.meta.url));
}

function path(env: Env, key: string, baseDir: string): string | null {
  const raw = env[key]?.trim();
  return raw ? resolve(baseDir, raw) : null;
}

/**
 * Unset gives the default file in `baseDir` for the bundle and none from source; empty turns the
 * state file off.
 */
function stateFile(env: Env, baseDir: string, fromSource: boolean): string | null {
  const raw = env.STATE_FILE;
  if (raw === undefined) return fromSource ? null : join(baseDir, DEFAULT_STATE_FILE);
  return raw.trim() === '' ? null : resolve(baseDir, raw.trim());
}

/**
 * Reads the settings from `env`; relative paths resolve against `baseDir`. Throws `ConfigError`
 * for anything unusable.
 */
export function loadConfig(
  env: Env = process.env,
  baseDir: string = process.cwd(),
  options: ConfigOptions = {},
): Config {
  const allowedOrigins = list(env, 'ALLOWED_ORIGINS') ?? [...DEFAULT_ORIGINS];
  for (const o of allowedOrigins) {
    if (!ORIGIN_RE.test(o)) {
      throw new ConfigError(
        `ALLOWED_ORIGINS entry "${o}" is not an origin like https://host[:port]`,
      );
    }
  }
  const trustedProxies = list(env, 'TRUSTED_PROXIES') ?? [];
  try {
    parseAddressList(trustedProxies);
  } catch (e) {
    throw new ConfigError(`TRUSTED_PROXIES: ${(e as Error).message}`);
  }
  const clientBuilds = list(env, 'CLIENT_BUILDS') ?? [];
  for (const b of clientBuilds) {
    if (!isBuildId(b)) {
      throw new ConfigError(`CLIENT_BUILDS entry "${b}" is not a build id ([A-Za-z0-9._+-], 1-64)`);
    }
  }
  const tlsCertFile = path(env, 'TLS_CERT_FILE', baseDir);
  const tlsKeyFile = path(env, 'TLS_KEY_FILE', baseDir);
  if ((tlsCertFile === null) !== (tlsKeyFile === null)) {
    throw new ConfigError('set both TLS_CERT_FILE and TLS_KEY_FILE, or neither');
  }
  return {
    host: env.HOST?.trim() || '0.0.0.0',
    // Pterodactyl sets SERVER_PORT to the allocated port.
    port: int(env, 'SERVER_PORT', int(env, 'PORT', DEFAULT_PORT, 0, 65535), 0, 65535),
    allowedOrigins,
    trustedProxies,
    metricsToken: env.METRICS_TOKEN?.trim() ?? '',
    maxConnections: int(env, 'MAX_CONNECTIONS', 200, 1, 10_000),
    maxSocketsPerIp: int(env, 'MAX_SOCKETS_PER_IP', 48, 1, 10_000),
    maxJoinsPerIp: int(env, 'MAX_JOINS_PER_IP', 32, 1, 10_000),
    maxSeatsPerIp: int(env, 'MAX_SEATS_PER_IP', 32, 1, 10_000),
    maxRooms: int(env, 'MAX_ROOMS', 8, 1, 1000),
    maxRoomsPerIp: int(env, 'MAX_ROOMS_PER_IP', DEFAULT_MAX_ROOMS_PER_IP, 0, 1000),
    maxPrivateRoomsPerIp: int(
      env,
      'MAX_PRIVATE_ROOMS_PER_IP',
      DEFAULT_MAX_PRIVATE_ROOMS_PER_IP,
      0,
      1000,
    ),
    publicRoomReserve: int(env, 'PUBLIC_ROOM_RESERVE', DEFAULT_PUBLIC_ROOM_RESERVE, 0, 1000),
    defaultMode: matchMode(env, 'DEFAULT_MODE', DEFAULT_MATCH_MODE),
    botFill: int(env, 'BOT_FILL', 8, 0, 16),
    awayTimeoutMs: seconds(env, 'AWAY_TIMEOUT_S', AWAY_TIMEOUT_MS, 10, 86_400),
    // Shorter hello and keepalive times are for tests and abuse scripts; players need the defaults.
    helloTimeoutMs: seconds(env, 'HELLO_TIMEOUT_S', HELLO_TIMEOUT_MS, 1, 60),
    keepaliveMs: int(env, 'KEEPALIVE_S', 15, 1, 300) * 1000,
    clientBuilds,
    collisionDir: path(env, 'COLLISION_DIR', baseDir) ?? defaultCollisionDir(baseDir),
    tlsCertFile,
    tlsKeyFile,
    stateFile: stateFile(env, baseDir, options.fromSource ?? false),
    stateSaveMs: seconds(env, 'STATE_SAVE_S', DEFAULT_STATE_SAVE_MS, 0, 60),
  };
}

/** True when `origin` is allowed. A missing Origin means a non-browser client, which is allowed. */
export function originAllowed(origin: string | undefined, allowed: readonly string[]): boolean {
  if (origin === undefined) return true;
  const o = origin.toLowerCase();
  for (const pattern of allowed) {
    if (!pattern.includes('*')) {
      if (pattern.toLowerCase() === o) return true;
      continue;
    }
    const re = new RegExp(
      `^${pattern
        .toLowerCase()
        .split('*')
        .map((part) => part.replace(/[.?+^$()[\]{}|\\/]/g, '\\$&'))
        .join('[a-z0-9-]*')}$`,
    );
    if (re.test(o)) return true;
  }
  return false;
}
