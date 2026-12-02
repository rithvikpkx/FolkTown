import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { parseAddressList } from './ip.ts';

/**
 * Server settings. Precedence: environment variables, then `.env` in the working directory
 * (see `loadDotEnv`), then the defaults below.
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
  maxSocketsPerIp: number;
  /** Joins allowed per address in any 10 s window. */
  maxJoinsPerIp: number;
  maxRooms: number;
  /** Rooms are topped up with server bots to this many players. */
  botFill: number;
  /** Folder holding `collision.bin.gz` and `collision.json`. */
  collisionDir: string;
}

export type Env = Record<string, string | undefined>;

export const DEFAULT_PORT = 8787;

export const DEFAULT_ORIGINS: readonly string[] = [
  'https://folktown.rithvik.si',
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

function list(env: Env, key: string): string[] | undefined {
  const raw = env[key];
  if (raw === undefined) return undefined;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '');
}

const ORIGIN_RE = /^https?:\/\/(?:[a-z0-9*-]+\.)*[a-z0-9*-]+(?::\d{1,5})?$/;

function defaultCollisionDir(cwd: string): string {
  if (existsSync(join(cwd, 'collision.bin.gz'))) return cwd;
  return fileURLToPath(new URL('../../saltline/public/campus/hifi/', import.meta.url));
}

/** Reads the settings from `env`. Throws `ConfigError` for anything unusable. */
export function loadConfig(env: Env = process.env, cwd: string = process.cwd()): Config {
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
  return {
    host: env.HOST?.trim() || '0.0.0.0',
    // Pterodactyl sets SERVER_PORT to the allocated port.
    port: int(env, 'SERVER_PORT', int(env, 'PORT', DEFAULT_PORT, 0, 65535), 0, 65535),
    allowedOrigins,
    trustedProxies,
    metricsToken: env.METRICS_TOKEN?.trim() ?? '',
    maxConnections: int(env, 'MAX_CONNECTIONS', 200, 1, 10_000),
    maxSocketsPerIp: int(env, 'MAX_SOCKETS_PER_IP', 32, 1, 10_000),
    maxJoinsPerIp: int(env, 'MAX_JOINS_PER_IP', 10, 1, 10_000),
    maxRooms: int(env, 'MAX_ROOMS', 8, 1, 1000),
    botFill: int(env, 'BOT_FILL', 8, 0, 16),
    collisionDir: env.COLLISION_DIR?.trim() || defaultCollisionDir(cwd),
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
