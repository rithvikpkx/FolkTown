#!/usr/bin/env node
// `pnpm deploy:server`: deploys the game server to the DanBot Hosting server, a Pterodactyl panel
// server, through the panel's client API.
//
//   1. Builds packages/server (dist/server.mjs) and checks the collision files.
//   2. Reads the startup settings, which tell the server type (AIO or Node.js) and the bundle's
//      file name, and sets the startup variable when it's editable.
//   3. Uploads the bundle and the collision files (plus package.json where the type needs one).
//   4. Writes the server's .env: allowed origins, trusted proxies, metrics token and TLS files.
//   5. Sends `drain` on the console and waits up to 10 s for the old process to exit. Wings then
//      starts the server again by itself, as it counts a clean exit as a crash.
//   6. Sends "start" if there's no sign of that 3 s after the exit (Wings ignores "start" unless
//      the server is offline). An old process that ignores `drain` gets killed and started on
//      AIO, and restarted on Node.js.
//   7. Polls /healthz until it reports the new version on Node 20.12 or later.
//
// The AIO stop quirk: on DBH's AIO image bash is PID 1 and never passes on the SIGTERM a docker
// stop sends, so the panel's Stop and Restart buttons wait up to 10 minutes and then kill the
// server without a drain. Play goes on meanwhile and the autosave keeps the state file a few
// seconds old, so after a Restart the rooms come back as they do after a crash. Update the server
// by deploying instead; typing `stop` in the console saves the rooms and exits, and Wings starts
// it again. This tool never sends "restart" to an AIO server.
//
// A server that follows a site: the deploy also uploads tools/net/follow-site.mjs as follow.mjs and
// makes it what the server starts. With FOLLOW_SITE in the settings file (the dev server) it runs
// the bundle and replaces it with the build that site serves whenever that changes. With
// FOLLOW_SLOT, FOLLOW_CLAIMS and FOLLOW_SITES (a test server, which `pnpm test-server deploy` sets)
// it runs nothing until a branch's preview claims it, then that preview's build. After the first
// deploy nobody has to deploy such a server again. Step 7 then waits for a new process, whatever
// its version: the site's build may replace the uploaded one at any moment.
//
// Settings come from .env.deploy at the repo root, which tools/net/danbot-setup.sh writes. The
// other commands (check, info, probe, …) are small helpers for that script; see --help. The API
// key is never printed.

import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, createPrivateKey, randomBytes, X509Certificate } from 'node:crypto';
import dns from 'node:dns';
import {
  chmodSync,
  existsSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { BAKE_VERSION } from '../../packages/sim/src/saltline/bake.ts';
import { claimsUrl, hostPattern, isSlotName, siteOrigin } from './follow-site.mjs';
import {
  createPanelClient,
  DEFAULT_PANEL_URL,
  detectServerType,
  formatBytes,
  nodeMajor,
  PanelError,
  parseServerId,
  pickNewestNodeImage,
  serverAddress,
  serverLimits,
} from './pterodactyl.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(HERE, '../..');
export const DEFAULT_ENV_FILE = join(REPO_ROOT, '.env.deploy');
const SERVER_PACKAGE = join(REPO_ROOT, 'packages/server');
export const DEFAULT_BUNDLE = join(SERVER_PACKAGE, 'dist/server.mjs');
export const DEFAULT_COLLISION_DIR = join(REPO_ROOT, 'packages/saltline/public/campus/hifi');

/** Oldest Node the bundle runs on; `minNode` in dist/build.json overrides it. */
export const MIN_NODE = '20.12.0';
export const BUNDLE_NAME = 'server.mjs';
/** tools/net/follow-site.mjs on a server that follows a site (FOLLOW_SITE). */
export const FOLLOWER_NAME = 'follow.mjs';
const FOLLOWER_SOURCE = join(HERE, 'follow-site.mjs');
export const TLS_CERT_NAME = 'origin-cert.pem';
export const TLS_KEY_NAME = 'origin-key.pem';
const COLLISION_BIN = 'collision.bin.gz';
const COLLISION_JSON = 'collision.json';
const TYPE_NAMES = { aio: 'AIO', nodejs: 'Node.js' };
const UPLOAD_WARN_BYTES = 90 * 1024 * 1024;
const BUNDLE_WARN_BYTES = 20 * 1024 * 1024;

/**
 * How players reach the server: through Cloudflare's proxy to the allocated port (`cloudflare`),
 * through the panel's Domains tab (`domains`), over TLS straight to the node (`direct`), or plain
 * ws:// to the node before a domain exists (`none`).
 */
export const ROUTES = ['cloudflare', 'domains', 'direct', 'none'];

export const CLOUDFLARE_IPS_URL = 'https://api.cloudflare.com/client/v4/ips';
/** Cloudflare's published ranges (cloudflare.com/ips, December 2026), used if the fetch fails. */
export const CLOUDFLARE_FALLBACK = [
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22',
  '2400:cb00::/32',
  '2606:4700::/32',
  '2803:f800::/32',
  '2405:b500::/32',
  '2405:8100::/32',
  '2a06:98c0::/29',
  '2c0f:f248::/32',
];

/** Mirrors DEFAULT_ORIGINS in packages/server/src/config.ts, which ALLOWED_ORIGINS replaces. */
export const SERVER_DEFAULT_ORIGINS = [
  'https://folktown.rithvik.si',
  'https://folktown.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];
/** The origin shape the server accepts; `*` stands for one label. */
export const ORIGIN_RE = /^https?:\/\/(?:[a-z0-9*-]+\.)*[a-z0-9*-]+(?::\d{1,5})?$/;

export const DEFAULT_TIMINGS = {
  pollMs: 2000, // between /healthz polls
  statePollMs: 1000, // between panel state polls
  drainWaitMs: 10_000, // how long `drain` gets
  exitGraceMs: 3000, // power mode: how long Wings gets to start it again after the old one exits
  panelCacheMs: 20_000, // the panel caches the server's state and uptime for up to this long
  blindDrainMs: 6000, // console launch: wait after `drain` when /healthz can't be seen
  stopWaitMs: 30_000, // for a server that was already stopping
  killWaitMs: 15_000, // after `kill`
  startWaitMs: 60_000, // console launch: for the shell to come up
  forceAfterMs: 45_000, // the old build still answering after this: kill and start, once
  healthTimeoutMs: 120_000,
  crashGraceMs: 10_000, // offline this long after starting counts as a crash
  launchDelayMs: 1500, // console launch: after the shell is up
  healthRequestMs: 5000, // one /healthz request in step 7
  snapshotRequestMs: 3000, // one /healthz request before the drain
  drainRequestMs: 2000, // one /healthz request while the old process drains
  retryBaseMs: 500, // panel retries back off from this
};

/** /healthz tries before the drain, statePollMs apart. */
const SNAPSHOT_TRIES = 3;

/** What an API key can be made of: printable ASCII, no spaces. */
const API_KEY_RE = /^[\x21-\x7e]+$/;

/** A failure the deploy explains in one message, without a stack trace. */
export class DeployError extends Error {
  name = 'DeployError';
}

class UsageError extends Error {
  name = 'UsageError';
}

// ── .env.deploy ────────────────────────────────────────────────────────────────────────────────

/**
 * Parses `KEY=value` lines as the setup wizard's write_env writes them (`KEY='value'`, with `'\''`
 * for a quote), plus double quotes, `export ` prefixes and comments.
 */
export function parseEnvText(text) {
  const out = {};
  for (const rawLine of String(text).split(/\r?\n/)) {
    const line = rawLine.replace(/^\s*(?:export\s+)?/, '');
    const m = /^([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (m) out[m[1]] = parseEnvValue(m[2]);
  }
  return out;
}

function parseEnvValue(text) {
  const rest = text.trimStart();
  if (rest[0] !== "'" && rest[0] !== '"') return rest.replace(/\s+#.*$/, '').trim();
  let value = '';
  let i = 0;
  while (i < rest.length) {
    const ch = rest[i];
    if (ch === "'") {
      const end = rest.indexOf("'", i + 1);
      if (end === -1) return value + rest.slice(i + 1);
      value += rest.slice(i + 1, end);
      i = end + 1;
    } else if (ch === '"') {
      i++;
      while (i < rest.length && rest[i] !== '"') {
        if (rest[i] === '\\' && i + 1 < rest.length) {
          value += rest[i + 1] === 'n' ? '\n' : rest[i + 1];
          i += 2;
        } else {
          value += rest[i];
          i++;
        }
      }
      i++;
    } else if (ch === '\\' && i + 1 < rest.length) {
      value += rest[i + 1];
      i += 2;
    } else if (ch === ' ' || ch === '\t') {
      break;
    } else {
      value += ch;
      i++;
    }
  }
  return value;
}

/**
 * Sets KEY in an env file the way the wizard's write_env does: drops `KEY=` lines and appends
 * `KEY='value'`. The file holds the panel API key, so it's left at mode 0600 even if it was open
 * to other users before.
 */
export function upsertEnvFile(file, key, value) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) throw new Error(`Bad setting name: ${key}`);
  const text = String(value);
  if (/[\r\n]/.test(text)) throw new Error(`${key} can't contain a line break`);
  const exists = existsSync(file);
  const lines = exists ? readFileSync(file, 'utf8').split(/\r?\n/) : [];
  if (lines.at(-1) === '') lines.pop();
  const kept = lines.filter((line) => !line.startsWith(`${key}=`));
  kept.push(`${key}='${text.replaceAll("'", "'\\''")}'`);
  // Narrowed before the write, so the new value never sits in a file others can read.
  if (exists) chmodSync(file, 0o600);
  writeFileSync(file, `${kept.join('\n')}\n`, { mode: 0o600 });
}

/** The .env.deploy keys an environment variable may override (patterns, matched whole). */
const ENV_OVERRIDE_KEYS = [
  'DBH_[A-Z_]+',
  'GAME_SERVER_HOST',
  'TLS_ROUTE',
  'ORIGIN_CERT_PATH',
  'ORIGIN_KEY_PATH',
  'METRICS_TOKEN',
  'ALLOWED_ORIGINS',
  'ALLOWED_ORIGINS_EXTRA',
  'EXTRA_TRUSTED_PROXIES',
  'CLOUDFLARE_IPS_URL',
  'FOLLOW_SITE',
  'FOLLOW_SLOT',
  'FOLLOW_CLAIMS',
  'FOLLOW_SITES',
  'FOLLOW_INTERVAL_S',
  'SERVER_ENV_[A-Za-z0-9_]+',
];
const ENV_OVERRIDES = new RegExp(`^(?:${ENV_OVERRIDE_KEYS.join('|')})$`);

/** Reads .env.deploy; non-empty environment variables with the same names win. */
export function loadDeployConfig(envFile, env = process.env) {
  const config = existsSync(envFile) ? parseEnvText(readFileSync(envFile, 'utf8')) : {};
  for (const [key, value] of Object.entries(env)) {
    if (value && ENV_OVERRIDES.test(key)) config[key] = value;
  }
  return config;
}

// ── Settings for the server ────────────────────────────────────────────────────────────────────

/**
 * How this server follows a site, or null for a server that only a deploy changes: one site for
 * good (FOLLOW_SITE, as https://host), or a slot in the pool of test servers (FOLLOW_SLOT with
 * FOLLOW_CLAIMS and FOLLOW_SITES). The values are the server's `.env` entries.
 *
 * @returns {{ label: string, env: Record<string, string> } | null}
 */
export function followSettings(config) {
  if (!config.FOLLOW_SITE && !config.FOLLOW_SLOT) return null;
  const env = {};
  let label;
  try {
    if (config.FOLLOW_SLOT) {
      if (!isSlotName(config.FOLLOW_SLOT)) {
        throw new Error(
          `FOLLOW_SLOT has to be a short name such as t1, not "${config.FOLLOW_SLOT}".`,
        );
      }
      hostPattern(config.FOLLOW_SITES);
      claimsUrl(config.FOLLOW_CLAIMS);
      env.FOLLOW_SLOT = config.FOLLOW_SLOT;
      env.FOLLOW_CLAIMS = config.FOLLOW_CLAIMS;
      env.FOLLOW_SITES = config.FOLLOW_SITES;
      label = `is test server ${config.FOLLOW_SLOT}: it runs the build of whichever preview claims it in ${config.FOLLOW_CLAIMS}`;
    } else {
      env.FOLLOW_SITE = siteOrigin(config.FOLLOW_SITE);
      label = `follows ${env.FOLLOW_SITE}: it replaces this build with the one that site serves`;
    }
  } catch (e) {
    throw new DeployError(e.message);
  }
  const seconds = config.FOLLOW_INTERVAL_S;
  if (seconds !== undefined && seconds !== '') {
    if (!(/^\d+$/.test(seconds) && Number(seconds) >= 5)) {
      throw new DeployError(
        `FOLLOW_INTERVAL_S must be a whole number of seconds, 5 or more, not "${seconds}".`,
      );
    }
    env.FOLLOW_INTERVAL_S = seconds;
  }
  return { label, env };
}

function splitList(value) {
  return String(value ?? '')
    .split(/[\s,]+/)
    .filter(Boolean);
}

/** A bare lowercase hostname such as `play.example.com`. */
export function isHostname(text) {
  return /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/.test(text);
}

/** The TLS route from TLS_ROUTE, defaulting to `cloudflare` once GAME_SERVER_HOST is set. */
export function tlsRoute(config) {
  const host = config.GAME_SERVER_HOST ?? '';
  if (host && !isHostname(host)) {
    throw new DeployError(
      `GAME_SERVER_HOST must be a bare lowercase hostname like play.example.com, not "${host}".`,
    );
  }
  const route = String(config.TLS_ROUTE || (host ? 'cloudflare' : 'none')).toLowerCase();
  if (!ROUTES.includes(route)) {
    throw new DeployError(`TLS_ROUTE must be ${ROUTES.join(', ')}, not "${config.TLS_ROUTE}".`);
  }
  if (route !== 'none' && !host) {
    throw new DeployError(`TLS_ROUTE=${route} needs GAME_SERVER_HOST (play.<domain>) as well.`);
  }
  return route;
}

/**
 * Dynamic-DNS and tunnel names whose subdomains belong to different people, like public suffixes:
 * the name above a host under one belongs to the DNS provider, not to the owner's site.
 */
const SHARED_SUFFIXES = new Set([
  'duckdns.org',
  'dedyn.io',
  'dynv6.net',
  'ddns.net',
  'hopto.org',
  'zapto.org',
  'sytes.net',
  'no-ip.org',
  'no-ip.biz',
  'no-ip.info',
  'freeddns.org',
  'mooo.com',
  'nip.io',
  'sslip.io',
  'trycloudflare.com',
]);

/**
 * The site a game host belongs to: `play.example.com` → `example.com`, and a two-label name is its
 * own site. A host under a dynamic-DNS name such as duckdns.org has none (null): the name above it
 * is the DNS provider's, and the site is hosted somewhere else.
 */
export function siteDomain(host) {
  const labels = host.replace(/\.$/, '').split('.');
  for (let i = 0; i < labels.length; i++) {
    if (SHARED_SUFFIXES.has(labels.slice(i).join('.').toLowerCase())) return null;
  }
  return labels.length >= 3 ? labels.slice(1).join('.') : labels.join('.');
}

/**
 * The server's ALLOWED_ORIGINS: ALLOWED_ORIGINS from .env.deploy verbatim if set; otherwise the
 * site (`https://<domain>` and `https://www.<domain>`, unless the host is under a dynamic-DNS name
 * such as duckdns.org), the server's built-in defaults and ALLOWED_ORIGINS_EXTRA (such as a Vercel
 * preview pattern).
 */
export function allowedOrigins(config) {
  const list = [];
  if (config.ALLOWED_ORIGINS) {
    list.push(...splitList(config.ALLOWED_ORIGINS));
  } else {
    const site = config.GAME_SERVER_HOST ? siteDomain(config.GAME_SERVER_HOST) : null;
    if (site) list.push(`https://${site}`, `https://www.${site}`);
    list.push(...SERVER_DEFAULT_ORIGINS, ...splitList(config.ALLOWED_ORIGINS_EXTRA));
  }
  const unique = [...new Set(list.map((o) => o.replace(/\/+$/, '')))];
  const bad = unique.filter((o) => !ORIGIN_RE.test(o));
  if (bad.length > 0) {
    throw new DeployError(
      "These allowed origins aren't like https://host[:port] (lowercase, no path): " +
        `${bad.join(', ')}`,
    );
  }
  return unique;
}

/** An IPv4 or IPv6 address, optionally with a /prefix. */
export function isCidr(text) {
  const m = /^([^/]+)\/(\d{1,3})$/.exec(text);
  if (!m) return net.isIP(text) !== 0;
  const family = net.isIP(m[1]);
  const bits = Number(m[2]);
  return (family === 4 && bits <= 32) || (family === 6 && bits <= 128);
}

/**
 * Cloudflare's current address ranges, from its API; the built-in list if that fails.
 *
 * @returns {Promise<{ ranges: string[], source: 'live' | 'fallback', reason?: string }>}
 */
export async function fetchCloudflareRanges(opts = {}) {
  const doFetch = opts.fetch ?? globalThis.fetch;
  try {
    const res = await doFetch(opts.url ?? CLOUDFLARE_IPS_URL, {
      headers: { 'User-Agent': 'folktown-deploy', Accept: 'application/json' },
      signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const v4 = json?.result?.ipv4_cidrs;
    const v6 = json?.result?.ipv6_cidrs;
    if (json?.success !== true || !Array.isArray(v4) || !Array.isArray(v6) || v4.length === 0) {
      throw new Error('unexpected answer');
    }
    const ranges = [...v4, ...v6];
    if (!ranges.every((r) => typeof r === 'string' && isCidr(r))) throw new Error('bad range');
    return { ranges, source: 'live' };
  } catch (e) {
    return {
      ranges: [...CLOUDFLARE_FALLBACK],
      source: 'fallback',
      reason: e?.message ?? String(e),
    };
  }
}

const SAFE_ENV_VALUE = /^[A-Za-z0-9_.,:/*@+=%-]*$/;

function envLine(key, value) {
  const text = String(value);
  if (/[\r\n]/.test(text))
    throw new DeployError(`Server setting ${key} can't contain a line break.`);
  if (SAFE_ENV_VALUE.test(text)) return `${key}=${text}`;
  if (!text.includes("'")) return `${key}='${text}'`;
  if (!/["\\]/.test(text)) return `${key}="${text}"`;
  throw new DeployError(`Server setting ${key} mixes both kinds of quotes; simplify it.`);
}

/**
 * The server's .env. `SERVER_ENV_<KEY>` entries in .env.deploy are passed through as `<KEY>` and
 * win over the managed keys.
 *
 * @param {Record<string, string>} config
 * @param {{ route: string, cloudflareRanges?: string[], metricsToken?: string,
 *   tls?: boolean, follow?: Record<string, string> | null }} opts
 * @returns {{ text: string, keys: string[], values: Map<string, string> }}
 */
export function buildServerEnv(config, opts) {
  const values = new Map();
  values.set('ALLOWED_ORIGINS', allowedOrigins(config).join(','));
  const proxies = [];
  if (opts.route === 'cloudflare' || opts.route === 'domains') {
    proxies.push(...(opts.cloudflareRanges ?? []));
  }
  proxies.push(...splitList(config.EXTRA_TRUSTED_PROXIES));
  const badProxies = proxies.filter((p) => !isCidr(p));
  if (badProxies.length > 0) {
    throw new DeployError(
      "EXTRA_TRUSTED_PROXIES has entries that aren't addresses or CIDR ranges: " +
        `${badProxies.join(', ')}`,
    );
  }
  if (proxies.length > 0) values.set('TRUSTED_PROXIES', [...new Set(proxies)].join(','));
  if (opts.metricsToken) values.set('METRICS_TOKEN', opts.metricsToken);
  if (opts.tls) {
    values.set('TLS_CERT_FILE', TLS_CERT_NAME);
    values.set('TLS_KEY_FILE', TLS_KEY_NAME);
  }
  for (const [key, value] of Object.entries(opts.follow ?? {})) values.set(key, value);
  for (const [key, value] of Object.entries(config)) {
    const m = /^SERVER_ENV_([A-Za-z_][A-Za-z0-9_]*)$/.exec(key);
    if (m) values.set(m[1], value);
  }
  const lines = [
    '# Written by tools/net/deploy-danbot.mjs on every deploy, so edits here are lost.',
    '# Add settings to .env.deploy as SERVER_ENV_<KEY>=value instead.',
  ];
  for (const [key, value] of values) lines.push(envLine(key, value));
  return { text: `${lines.join('\n')}\n`, keys: [...values.keys()], values };
}

// ── Local files ────────────────────────────────────────────────────────────────────────────────

function shortPath(path) {
  const rel = relative(REPO_ROOT, path);
  return rel && !rel.startsWith('..') && !isAbsolute(rel) ? rel : path;
}

function resolveUserPath(path, baseDir) {
  if (path === '~' || path.startsWith('~/')) return join(homedir(), path.slice(2));
  return resolve(baseDir, path);
}

/** `path` with symlinks followed (and on macOS the real case), for as much of it as exists. */
function realPath(path) {
  const full = resolve(path);
  try {
    return realpathSync.native(full);
  } catch (e) {
    const parent = dirname(full);
    if (parent === full || (e?.code !== 'ENOENT' && e?.code !== 'ENOTDIR')) return full;
    return join(realPath(parent), basename(full));
  }
}

/**
 * The real paths of this checkout and, when it's a git worktree, of the main checkout it belongs
 * to: a file under either could end up in a commit.
 */
export function repoRoots(root = REPO_ROOT) {
  const roots = [realPath(root)];
  try {
    const m = /^gitdir:\s*(.+?)\s*$/m.exec(readFileSync(join(root, '.git'), 'utf8'));
    if (m) {
      const gitDir = resolve(root, m[1]);
      const common = resolve(gitDir, readFileSync(join(gitDir, 'commondir'), 'utf8').trim());
      if (basename(common) === '.git') roots.push(realPath(dirname(common)));
    }
  } catch {
    // .git is a folder (a main checkout) or missing: only this checkout counts.
  }
  return roots;
}

/** The nearest folder at or above `dir` with a `.git` in it (a checkout), or null. */
function checkoutAbove(dir) {
  for (let d = resolve(dir); ; d = dirname(d)) {
    if (existsSync(join(d, '.git'))) return d;
    if (dirname(d) === d) return null;
  }
}

/**
 * Where a local file could get committed from: this checkout and, when the settings file lives in
 * another one (a deploy run from an exported copy of the repo), that one too.
 */
function commitRoots(envFile) {
  const roots = repoRoots();
  const other = checkoutAbove(dirname(envFile));
  for (const root of other ? repoRoots(other) : []) {
    if (!roots.includes(root)) roots.push(root);
  }
  return roots;
}

/** The repo `file` really lives in (symlinks followed) as `{ root, real }`, or null. */
function repoContaining(file, roots = repoRoots()) {
  const real = realPath(file);
  const root = roots.find((r) => real === r || real.startsWith(`${r}${sep}`));
  return root ? { root, real } : null;
}

/** A key inside the repo is a problem (git could commit it); one others can read is a warning. */
function checkKeyFile(file, roots) {
  const inRepo = repoContaining(file, roots);
  const problem = inRepo
    ? `the private key ${inRepo.real} is inside the repo (${inRepo.root}), where git could ` +
      'commit it; move it outside (~/.folktown is a good place) and update ORIGIN_KEY_PATH'
    : null;
  const mode = process.platform === 'win32' ? 0 : statSync(file).mode & 0o777;
  const warning =
    mode & 0o077
      ? `the private key ${file} is open to other users on this computer ` +
        `(mode ${mode.toString(8).padStart(3, '0')}); run chmod 600 on it`
      : null;
  return { problem, warning };
}

/**
 * Reads an origin certificate and its key and checks them (see checkCertPair), plus where the key
 * lives (see checkKeyFile; `roots` come from commitRoots). The certificate is public, so only the
 * key's place matters.
 */
function checkOriginFiles(certFile, keyFile, host, route, roots) {
  const certPem = readFileSync(certFile, 'utf8');
  const keyPem = readFileSync(keyFile, 'utf8');
  const check = checkCertPair(certPem, keyPem, host, { route });
  const key = checkKeyFile(keyFile, roots);
  const problems = [...(key.problem ? [key.problem] : []), ...check.problems];
  const warnings = [...(key.warning ? [key.warning] : []), ...check.warnings];
  return { ...check, ok: problems.length === 0, problems, warnings, certPem, keyPem };
}

/**
 * Checks collision.bin.gz against collision.json (format, and the SHA-256 and size of the unzipped
 * bytes) and returns both files for upload.
 */
export function checkCollisionFiles(dir) {
  const binPath = join(dir, COLLISION_BIN);
  const jsonPath = join(dir, COLLISION_JSON);
  const missing = [binPath, jsonPath].filter((p) => !existsSync(p));
  if (missing.length > 0) {
    throw new DeployError(
      `Missing ${missing.map(shortPath).join(' and ')}. Bake them with pnpm net:bake, or point ` +
        '--collision-dir at the folder that has them.',
    );
  }
  const jsonData = readFileSync(jsonPath);
  let meta;
  try {
    meta = JSON.parse(jsonData.toString('utf8'));
  } catch (e) {
    throw new DeployError(`${shortPath(jsonPath)} isn't valid JSON: ${e.message}`);
  }
  if (meta?.format !== 'FTCB' || meta?.version !== BAKE_VERSION) {
    throw new DeployError(
      `${shortPath(jsonPath)} doesn't describe FTCB version ${BAKE_VERSION} collision data ` +
        `(format ${meta?.format}, version ${meta?.version}). Bake again with pnpm net:bake.`,
    );
  }
  const gz = readFileSync(binPath);
  let raw;
  try {
    raw = gunzipSync(gz);
  } catch (e) {
    throw new DeployError(`${shortPath(binPath)} isn't valid gzip (${e.message}). Bake it again.`);
  }
  const sha256 = createHash('sha256').update(raw).digest('hex');
  if (sha256 !== meta.sha256) {
    throw new DeployError(
      `${shortPath(binPath)} doesn't match ${COLLISION_JSON}: SHA-256 ${sha256.slice(0, 12)}…, ` +
        `expected ${String(meta.sha256).slice(0, 12)}…. Bake both again with pnpm net:bake.`,
    );
  }
  if (meta.sizes?.raw !== undefined && meta.sizes.raw !== raw.length) {
    throw new DeployError(
      `${shortPath(binPath)} unzips to ${raw.length} bytes, but ${COLLISION_JSON} says ` +
        `${meta.sizes.raw}. Bake both again with pnpm net:bake.`,
    );
  }
  return {
    files: [
      { name: COLLISION_BIN, data: gz },
      { name: COLLISION_JSON, data: jsonData },
    ],
    sha256,
    rawBytes: raw.length,
  };
}

function loadCollision(dir, dryRun, warn) {
  try {
    return checkCollisionFiles(dir);
  } catch (e) {
    if (!dryRun || !(e instanceof DeployError)) throw e;
    warn(`${e.message} The dry run uploads placeholders instead.`);
    return {
      files: [
        { name: COLLISION_BIN, data: Buffer.alloc(0) },
        { name: COLLISION_JSON, data: Buffer.from('{}\n') },
      ],
      sha256: null,
      rawBytes: 0,
    };
  }
}

/** `20261202043000`: UTC time, appended to the build's version. */
export function utcStamp(date = new Date()) {
  return date.toISOString().replace(/[-:T]/g, '').slice(0, 14);
}

function gitVersion() {
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  try {
    const sha = git('rev-parse', '--short', 'HEAD');
    // Untracked files count too: the build bundles whatever is in the tree.
    return git('status', '--porcelain') === '' ? sha : `${sha}-dirty`;
  } catch {
    return 'unknown';
  }
}

/** The version string esbuild baked into a bundle, if it can be found. */
export function versionFromBundle(text) {
  const m = /\bVERSION = (?:true \? )?"([^"\\]+)"/.exec(text);
  return m ? m[1] : null;
}

function readBuildInfo(bundlePath) {
  const file = join(dirname(bundlePath), 'build.json');
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function prepareBundle(opts, log, warn) {
  const path = resolve(opts.bundle ?? DEFAULT_BUNDLE);
  let version = opts.expectVersion ?? null;
  if (!opts.skipBuild && !opts.bundle) {
    version = `${gitVersion()}-${utcStamp()}`;
    log(`  building packages/server as ${version}`);
    const env = { ...process.env, FT_VERSION: version };
    delete env.FT_OUTFILE;
    const result = spawnSync(process.execPath, ['build.mjs'], {
      cwd: SERVER_PACKAGE,
      env,
      encoding: 'utf8',
    });
    if (result.error)
      throw new DeployError(`Couldn't run the server build: ${result.error.message}`);
    for (const line of `${result.stdout ?? ''}${result.stderr ?? ''}`.split('\n')) {
      if (line.trim()) log(`    ${line}`);
    }
    if (result.status !== 0) {
      throw new DeployError(
        `The server build failed (exit ${result.status}); see its output above.`,
      );
    }
  }
  if (!existsSync(path)) {
    if (opts.dryRun) {
      warn(`There's no bundle at ${shortPath(path)}; the dry run uploads a placeholder.`);
      return { path, data: Buffer.from('// placeholder\n'), version, minNode: MIN_NODE };
    }
    throw new DeployError(`There's no bundle at ${shortPath(path)}. Run without --skip-build.`);
  }
  const data = readFileSync(path);
  const info = readBuildInfo(path);
  const baked = versionFromBundle(data.toString('utf8'));
  const claimed = version ?? info?.version ?? null;
  if (claimed && baked && claimed !== baked) {
    const source =
      version === null ? 'build.json' : opts.expectVersion ? '--expect-version' : 'the build';
    throw new DeployError(
      `The bundle reports version ${baked}, but ${source} says ${claimed}; rebuild it (run ` +
        'without --skip-build) before deploying.',
    );
  }
  version = claimed ?? baked;
  if (data.length > BUNDLE_WARN_BYTES) {
    warn(
      `The bundle is ${formatBytes(data.length)}; check that nothing big got bundled by mistake.`,
    );
  }
  return { path, data, version: version ?? null, minNode: info?.minNode ?? MIN_NODE };
}

function loadTls(config, route, envFile) {
  if (route !== 'cloudflare' && route !== 'direct') return null;
  const certPath = config.ORIGIN_CERT_PATH;
  const keyPath = config.ORIGIN_KEY_PATH;
  if (!certPath || !keyPath) {
    throw new DeployError(
      `TLS_ROUTE=${route} needs the origin certificate: set ORIGIN_CERT_PATH and ORIGIN_KEY_PATH ` +
        'in .env.deploy (tools/net/danbot-setup.sh does), or set TLS_ROUTE=none to serve plain ' +
        'ws:// for now.',
    );
  }
  const base = dirname(envFile);
  const certFile = resolveUserPath(certPath, base);
  const keyFile = resolveUserPath(keyPath, base);
  for (const file of [certFile, keyFile]) {
    if (!existsSync(file)) {
      throw new DeployError(`Can't find ${file} (ORIGIN_CERT_PATH or ORIGIN_KEY_PATH).`);
    }
  }
  const roots = commitRoots(envFile);
  const check = checkOriginFiles(certFile, keyFile, config.GAME_SERVER_HOST, route, roots);
  if (!check.ok) {
    throw new DeployError(`The origin certificate can't be used: ${check.problems.join('; ')}.`);
  }
  return check;
}

function localCertFingerprint(config, envFile, route) {
  if ((route !== 'cloudflare' && route !== 'direct') || !config.ORIGIN_CERT_PATH) return null;
  try {
    const file = resolveUserPath(config.ORIGIN_CERT_PATH, dirname(envFile));
    return new X509Certificate(readFileSync(file)).fingerprint256;
  } catch {
    return null;
  }
}

function oneLine(text) {
  return String(text ?? '')
    .split('\n')
    .filter(Boolean)
    .join(', ');
}

/**
 * Checks an origin certificate and key: they parse, belong together, haven't expired and cover
 * `host`. The issuer is only a warning: the Cloudflare route expects Cloudflare's origin CA, and
 * TLS_ROUTE=direct needs a CA that browsers trust, such as Let's Encrypt.
 *
 * @param {string} certPem
 * @param {string} keyPem
 * @param {string} [host]
 * @param {{ route?: string }} [opts] the TLS route (default `cloudflare`)
 */
export function checkCertPair(certPem, keyPem, host, { route = 'cloudflare' } = {}) {
  const problems = [];
  const warnings = [];
  let cert;
  try {
    cert = new X509Certificate(certPem);
  } catch {
    return { ok: false, problems: ["the certificate isn't a PEM certificate"], warnings };
  }
  let key = null;
  try {
    key = createPrivateKey(keyPem);
  } catch {
    problems.push("the key isn't a PEM private key");
  }
  if (key && !cert.checkPrivateKey(key)) problems.push("the key doesn't belong to the certificate");
  const validTo = Date.parse(cert.validTo);
  if (Number.isFinite(validTo) && validTo < Date.now()) {
    problems.push(`it expired on ${cert.validTo}`);
  } else if (Number.isFinite(validTo) && validTo - Date.now() < 30 * 86_400_000) {
    warnings.push(`it expires on ${cert.validTo}`);
  }
  if (host && !cert.checkHost(host)) {
    problems.push(`it doesn't cover ${host} (it covers ${cert.subjectAltName ?? cert.subject})`);
  }
  const fromCloudflare = /cloudflare/i.test(cert.issuer);
  if (route === 'direct' && fromCloudflare) {
    warnings.push(
      "it's from Cloudflare's origin CA, which browsers don't trust; TLS_ROUTE=direct needs one " +
        "from a public CA such as Let's Encrypt",
    );
  } else if (route !== 'direct' && !fromCloudflare) {
    warnings.push(`it's issued by "${oneLine(cert.issuer)}", not Cloudflare's origin CA`);
  }
  return {
    ok: problems.length === 0,
    problems,
    warnings,
    names: cert.subjectAltName ?? oneLine(cert.subject),
    validTo: cert.validTo,
    issuer: oneLine(cert.issuer),
    fingerprint256: cert.fingerprint256,
  };
}

// ── Server layout ──────────────────────────────────────────────────────────────────────────────

/** A path relative to /home/container, without `..`. */
export function normalizeEntry(value) {
  const entry = String(value ?? '')
    .trim()
    .replace(/^\/home\/container\//, '')
    .replace(/^\.\//, '')
    .replace(/^\/+/, '');
  if (entry === '' || entry.split('/').some((part) => part === '..' || part === '')) {
    throw new DeployError(`Can't use "${value}" as the server's file name.`);
  }
  return entry;
}

function entryDir(entry) {
  const dir = posix.dirname(entry);
  return dir === '.' ? '/' : `/${dir}`;
}

function dirFile(dir, name) {
  return dir === '/' ? `/${name}` : `${dir}/${name}`;
}

const MODULE_PACKAGE = { name: 'folktown-server', private: true, type: 'module' };

/**
 * Where the bundle goes and how the server starts it, from `detectServerType`. Everything goes in
 * the bundle's folder, which is where the server reads `.env` and the collision files.
 *
 * @returns {{ type: string, variable: string, entry: string, dir: string,
 *   setVariable: { key: string, value: string } | null, packageJson: object | null,
 *   dirPackageJson: boolean, script: { path: string, content: string } | null,
 *   launch: 'power' | 'console', launchCommand: string | null, follower: boolean,
 *   notes: string[] }}
 */
export function planLayout(detected, { follow = false } = {}) {
  if (follow) return planFollowLayout(detected);
  const plan = {
    type: detected.type,
    variable: detected.variable,
    entry: BUNDLE_NAME,
    dir: '/',
    setVariable: null,
    packageJson: null,
    dirPackageJson: false,
    script: null,
    launch: 'power',
    launchCommand: null,
    follower: false,
    notes: [],
  };
  return detected.type === 'nodejs'
    ? planNodeLayout(detected, plan)
    : planAioLayout(detected, plan);
}

/**
 * A server that follows a site starts follow.mjs, which runs server.mjs beside it. The follower
 * replaces files by name in its own folder, so the startup setting has to be exactly this: one the
 * deploy can set, or one that already is.
 */
function planFollowLayout(detected) {
  const node = detected.type === 'nodejs';
  const want = node ? FOLLOWER_NAME : `node ${FOLLOWER_NAME}`;
  const plan = {
    type: detected.type,
    variable: detected.variable,
    entry: BUNDLE_NAME,
    dir: '/',
    setVariable: null,
    packageJson: node ? { ...MODULE_PACKAGE } : null,
    dirPackageJson: false,
    script: null,
    launch: 'power',
    launchCommand: null,
    follower: true,
    notes: [],
  };
  if ((detected.value ?? '').trim() === want) return plan;
  if (!detected.editable) {
    throw new DeployError(
      `FOLLOW_SITE needs ${detected.variable} to be "${want}", and it is locked to ` +
        `${showValue(detected.value)}. Ask DBH staff to make it editable or to set it to that, ` +
        'or take FOLLOW_SITE out of the settings file.',
    );
  }
  plan.setVariable = { key: detected.variable, value: want };
  return plan;
}

function planNodeLayout(detected, plan) {
  if (detected.editable) {
    if (detected.value !== BUNDLE_NAME)
      plan.setVariable = { key: 'BOT_JS_FILE', value: BUNDLE_NAME };
  } else if (detected.value) {
    plan.entry = normalizeEntry(detected.value);
    plan.notes.push(`BOT_JS_FILE is locked to "${detected.value}", so the bundle goes there.`);
  } else {
    plan.entry = 'index.js';
    plan.notes.push("BOT_JS_FILE isn't visible to this key; assuming the egg's default, index.js.");
  }
  if (!/\.(?:mjs|js)$/.test(plan.entry)) {
    throw new DeployError(
      `BOT_JS_FILE is locked to "${plan.entry}", but the bundle is an ES module and needs a .mjs ` +
        'or .js name. Ask DBH staff to unlock the variable or set it to server.mjs.',
    );
  }
  plan.dir = entryDir(plan.entry);
  // The startup command runs `npm i` first, which wants a package.json; "type": "module" also
  // makes a .js entry load as an ES module.
  plan.packageJson = { ...MODULE_PACKAGE };
  plan.dirPackageJson = plan.dir !== '/' && plan.entry.endsWith('.js');
  return plan;
}

function planAioLayout(detected, plan) {
  const want = `node ${BUNDLE_NAME}`;
  if (detected.editable) {
    if ((detected.value ?? '').trim() !== want)
      plan.setVariable = { key: 'STARTUP_CMD', value: want };
    return plan;
  }
  if (detected.value === undefined) {
    throw new DeployError(
      "STARTUP_CMD is locked and hidden from this key, so the deploy can't tell how the server " +
        'starts. Ask DBH staff to make it editable, or to set it to "node server.mjs".',
    );
  }
  const cmd = detected.value.trim();
  plan.notes.push(`STARTUP_CMD is locked to "${cmd}".`);
  const nodeFile = /^node\s+(?:--?[\w-]+(?:=\S+)?\s+)*(\S+\.(?:mjs|js))$/.exec(cmd);
  if (nodeFile) {
    plan.entry = normalizeEntry(nodeFile[1]);
    plan.dir = entryDir(plan.entry);
    if (plan.entry.endsWith('.js')) {
      plan.packageJson = { ...MODULE_PACKAGE };
      plan.dirPackageJson = plan.dir !== '/';
    }
    return plan;
  }
  if (/^node\s+\.\/?$/.test(cmd)) {
    plan.packageJson = { ...MODULE_PACKAGE, main: BUNDLE_NAME };
    return plan;
  }
  if (/^npm\s+(?:run\s+|run-script\s+)?start$/.test(cmd)) {
    plan.packageJson = { ...MODULE_PACKAGE, scripts: { start: want } };
    return plan;
  }
  const script = /^(?:ba)?sh\s+(\S+\.sh)$/.exec(cmd);
  if (script) {
    plan.script = { path: `/${normalizeEntry(script[1])}`, content: `#!/bin/bash\nexec ${want}\n` };
    plan.notes.push(`The deploy writes ${script[1]} to start the bundle.`);
    return plan;
  }
  if (/^(?:\/(?:usr\/)?bin\/)?(?:ba)?sh$/.test(cmd)) {
    plan.launch = 'console';
    plan.launchCommand = want;
    plan.notes.push(
      `It starts a plain shell, so the deploy types "${want}" on the console after each start. ` +
        'After a restart from the panel, type it yourself or deploy again.',
    );
    return plan;
  }
  throw new DeployError(
    `STARTUP_CMD is locked to "${cmd}", which doesn't run a file the deploy can replace. Ask DBH ` +
      'staff to make it editable, or to set it to "node server.mjs".',
  );
}

// ── HTTP checks ────────────────────────────────────────────────────────────────────────────────

/**
 * GET with node:http(s). Never throws. `pin` accepts exactly one certificate (by SHA-256
 * fingerprint) instead of checking the chain, which works for Cloudflare origin certificates.
 * `insecure` skips the certificate check altogether, for reads that only want public fields (the
 * version and start time) from a server that may still serve an older certificate.
 *
 * @returns {Promise<{ ok: boolean, status: number, headers?: object, text?: string, json?: any,
 *   ms: number, error?: string }>}
 */
export function httpGet(url, opts = {}) {
  return new Promise((done) => {
    const started = performance.now();
    const fail = (error) => done({ ok: false, status: 0, error, ms: performance.now() - started });
    let target;
    try {
      target = new URL(url);
    } catch {
      fail('bad-url');
      return;
    }
    const secure = target.protocol === 'https:';
    const options = {
      method: 'GET',
      headers: { 'User-Agent': 'folktown-deploy', 'Cache-Control': 'no-cache', ...opts.headers },
      agent: opts.agent ?? false,
    };
    if (opts.lookup) options.lookup = opts.lookup;
    if (secure && opts.servername) options.servername = opts.servername;
    if (secure && (opts.pin || opts.insecure)) options.rejectUnauthorized = false;
    const req = (secure ? https : http).request(target, options, (res) => {
      if (opts.pin && res.socket.getPeerCertificate?.()?.fingerprint256 !== opts.pin) {
        res.destroy();
        fail('certificate-mismatch');
        return;
      }
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('error', (e) => fail(e.code ?? e.message));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }
        const ms = performance.now() - started;
        done({ ok: true, status: res.statusCode ?? 0, headers: res.headers, text, json, ms });
      });
    });
    req.setTimeout(opts.timeoutMs ?? 5000, () => {
      req.destroy(Object.assign(new Error('timed out'), { code: 'ETIMEDOUT' }));
    });
    req.on('error', (e) => fail(e.code ?? e.message));
    req.end();
  });
}

function withCacheBuster(url) {
  return `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`;
}

/** -1, 0 or 1, comparing `v20.12.0`-style versions. */
export function compareVersions(a, b) {
  const parse = (v) =>
    String(v)
      .replace(/^v/, '')
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}

function known(value) {
  return value !== undefined && value !== null;
}

/** Whether a /healthz answer comes from the new process: right version, new start time. */
export function isNewBuild(health, version, before) {
  if (!health?.ok || health.status !== 200 || health.json?.ok !== true) return false;
  if (version && health.json.version !== version) return false;
  if (known(before?.startedAt) && health.json.startedAt === before.startedAt) return false;
  return true;
}

/** Whether a /healthz answer comes from the process seen before the drain (same start time). */
function sameProcess(health, before) {
  return answers(health) && known(before?.startedAt) && health.json.startedAt === before.startedAt;
}

/** Whether a /healthz answer comes from a process started since `before` was taken. */
function isNewProcess(health, before) {
  return answers(health) && known(before?.startedAt) && health.json.startedAt !== before.startedAt;
}

function snapshotOf(health) {
  return { up: true, version: health.json.version, startedAt: health.json.startedAt ?? null };
}

/** Whether the panel's uptime grew by at least `ms` between two reads (so: the same process). */
function uptimeGrew(first, now, ms) {
  return (
    typeof first.uptime === 'number' &&
    typeof now.uptime === 'number' &&
    now.uptime - first.uptime >= ms
  );
}

function answers(health) {
  return (
    health?.ok === true &&
    (health.status === 200 || health.status === 503) &&
    typeof health.json?.version === 'string'
  );
}

const CLOUDFLARE_HINTS = {
  520: "Cloudflare got an answer it couldn't use from the server",
  521:
    "Cloudflare couldn't connect: is the server running, and does the Origin Rule send this " +
    'hostname to the allocated port?',
  522: 'Cloudflare timed out connecting: check the Origin Rule port and the A record',
  523: "Cloudflare couldn't reach the A record's address",
  524: 'the server took too long to answer',
  525:
    "the TLS handshake with the server failed: the server isn't serving the origin certificate " +
    '(ORIGIN_CERT_PATH), or SSL is set to Full while the server serves plain HTTP',
  526:
    "Cloudflare doesn't accept the server's certificate: use a Cloudflare origin certificate " +
    'that covers the hostname',
  530: "Cloudflare couldn't resolve the origin",
};

function cloudflareHint(status) {
  return CLOUDFLARE_HINTS[status] ? ` (${CLOUDFLARE_HINTS[status]})` : '';
}

function secs(ms) {
  return `${(ms / 1000).toFixed(1)} s`;
}

// ── Panel ──────────────────────────────────────────────────────────────────────────────────────

/** DBH_PANEL_URL without a trailing slash. https only, except plain http on this machine. */
export function checkPanelUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new DeployError(`DBH_PANEL_URL "${url}" isn't a URL.`);
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) {
    throw new DeployError(
      'DBH_PANEL_URL must start with https://; the API key goes with every call.',
    );
  }
  return `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
}

function makeClient(config, opts) {
  const panelUrl = checkPanelUrl(config.DBH_PANEL_URL || DEFAULT_PANEL_URL);
  const rawId = config.DBH_SERVER_ID ?? '';
  const parsedId = rawId ? parseServerId(rawId) : null;
  if (rawId && !parsedId) {
    throw new DeployError(
      `DBH_SERVER_ID "${rawId}" isn't a server ID: use the 8 characters after /server/ in the ` +
        "server's panel URL.",
    );
  }
  if (!opts.dryRun) {
    const missing = ['DBH_API_KEY', 'DBH_SERVER_ID'].filter((key) => !config[key]);
    if (missing.length > 0) {
      throw new DeployError(
        `${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} missing from .env.deploy; ` +
          'run tools/net/danbot-setup.sh first.',
      );
    }
  }
  const serverId = parsedId ?? 'xxxxxxxx';
  const apiKey = config.DBH_API_KEY ?? '';
  if (apiKey && !API_KEY_RE.test(apiKey)) {
    // Never quote the key: a line break in it would otherwise end up in a header error.
    throw new DeployError(
      "DBH_API_KEY has a space, line break or other character an API key can't have (the key " +
        "isn't shown). Paste it again with tools/net/danbot-setup.sh, or fix .env.deploy.",
    );
  }
  return createPanelClient({
    panelUrl,
    apiKey,
    serverId,
    dryRun: opts.dryRun === true,
    log: opts.log ?? (() => {}),
    fetch: opts.fetch,
    sleep: opts.sleep,
    retryBaseMs: opts.retryBaseMs,
    simulate: opts.dryRun ? createSimulation(opts.simulateType ?? 'aio', serverId) : undefined,
  });
}

/**
 * Canned panel answers for --dry-run: an AIO server running `bash`, or a Node.js server running
 * index.js on Node 20 with 22 and 24 on offer. Power and console calls move a pretend state.
 */
export function createSimulation(type = 'aio', serverId = 'xxxxxxxx') {
  let state = 'running';
  let startedAt = Date.now() - 3_600_000;
  const variable =
    type === 'nodejs'
      ? {
          name: 'Bot JS file',
          env_variable: 'BOT_JS_FILE',
          default_value: 'index.js',
          server_value: 'index.js',
          is_editable: true,
          rules: 'required|string',
        }
      : {
          name: 'Startup Command',
          env_variable: 'STARTUP_CMD',
          default_value: 'bash',
          server_value: 'bash',
          is_editable: true,
          rules: 'required',
        };
  const raw =
    type === 'nodejs' ? 'npm i && node /home/container/{{BOT_JS_FILE}}' : '{{STARTUP_CMD}}';
  const images =
    type === 'nodejs'
      ? {
          'Node.js 20': 'ghcr.io/parkervcp/yolks:nodejs_20',
          'Node.js 22': 'ghcr.io/parkervcp/yolks:nodejs_22',
          'Node.js 24': 'ghcr.io/parkervcp/yolks:nodejs_24',
        }
      : { 'danbothosting/aio': 'danbothosting/aio' };
  let image = Object.values(images)[0];
  const attrs = () => ({
    identifier: serverId,
    name: 'dry run',
    node: 'example-node',
    is_node_under_maintenance: false,
    sftp_details: { ip: 'node.example.invalid', port: 2022 },
    limits: { memory: 2048, swap: 0, disk: 10240, io: 500, cpu: 200 },
    docker_image: image,
    is_suspended: false,
    is_installing: false,
    is_transferring: false,
    status: null,
    relationships: {
      allocations: {
        data: [
          {
            attributes: {
              ip: '203.0.113.10',
              ip_alias: 'node.example.invalid',
              port: 25565,
              is_default: true,
            },
          },
        ],
      },
    },
  });
  return (method, url, body) => {
    const { pathname } = new URL(url);
    const path = pathname.replace(/^\/api\/client\/servers\/[^/]+/, '');
    if (pathname === '/api/client/account') return { status: 200, json: { attributes: {} } };
    if (pathname === '/upload/file') return { status: 200 };
    if (method === 'GET' && path === '') return { status: 200, json: { attributes: attrs() } };
    if (method === 'GET' && path === '/startup') {
      return {
        status: 200,
        json: {
          data: [{ attributes: { ...variable } }],
          meta: {
            startup_command: raw.replace(/\{\{\w+\}\}/, variable.server_value),
            raw_startup_command: raw,
            docker_images: images,
          },
        },
      };
    }
    if (path === '/startup/variable') {
      variable.server_value = body?.value ?? variable.server_value;
      return { status: 200, json: { attributes: { ...variable } } };
    }
    if (path === '/settings/docker-image') {
      image = body?.docker_image ?? image;
      return { status: 204 };
    }
    if (path === '/files/upload') {
      const signed = 'https://node.example.invalid:8080/upload/file?token=dry-run';
      return { status: 200, json: { attributes: { url: signed } } };
    }
    if (path === '/files/write') return { status: 204 };
    if (path === '/command') {
      if (state !== 'running') return { status: 502, json: { errors: [{ detail: 'offline' }] } };
      if (/^(?:drain|stop)$/.test(body?.command ?? '')) state = 'offline';
      return { status: 204 };
    }
    if (path === '/power') {
      state = body?.signal === 'kill' || body?.signal === 'stop' ? 'offline' : 'running';
      startedAt = Date.now();
      return { status: 204 };
    }
    if (path === '/resources') {
      const uptime = state === 'offline' ? 0 : Date.now() - startedAt;
      return {
        status: 200,
        json: { attributes: { current_state: state, resources: { disk_bytes: 0, uptime } } },
      };
    }
    return { status: 404 };
  };
}

function checkServerUsable(attrs, warn) {
  if (attrs.is_suspended || attrs.status === 'suspended') {
    throw new DeployError('The server is suspended. Check the panel, or ask DBH staff why.');
  }
  if (attrs.is_installing || attrs.status === 'installing') {
    throw new DeployError('The server is still installing. Deploy again when it has finished.');
  }
  if (attrs.status === 'install_failed' || attrs.status === 'reinstall_failed') {
    throw new DeployError(
      'The server failed to install. Reinstall it from the panel (Settings) or ask DBH staff.',
    );
  }
  if (attrs.status === 'restoring_backup') {
    throw new DeployError('The server is restoring a backup. Deploy again when it has finished.');
  }
  if (attrs.is_transferring) {
    throw new DeployError(
      'The server is moving to another node. Deploy again when the move is done.',
    );
  }
  if (attrs.is_node_under_maintenance) {
    warn('The node is under maintenance, so the deploy may fail until it is back.');
  }
}

function showValue(value) {
  return value === undefined ? '(hidden)' : `"${value}"`;
}

async function applyVariable(client, detected, layout, log, warn) {
  const { key, value } = layout.setVariable;
  try {
    await client.setVariable(key, value);
    log(`  set ${key} to "${value}"`);
    return layout;
  } catch (e) {
    if (!(e instanceof PanelError) || (e.status !== 400 && e.status !== 422)) throw e;
    warn(`The panel won't change ${key} (${e.detail || `HTTP ${e.status}`}); keeping its value.`);
    return planLayout({ ...detected, editable: false }, { follow: layout.follower });
  }
}

function checkNodeImage(attrs, startup, warn) {
  const image = attrs.docker_image ?? '';
  const current = nodeMajor(image);
  if (current !== null && current < 20) {
    throw new DeployError(
      `The server's image (${image}) has Node ${current}, and the game server needs ` +
        `${MIN_NODE} or later. Run "node tools/net/deploy-danbot.mjs configure", or pick a ` +
        "newer image in the panel's Startup tab.",
    );
  }
  const newest = pickNewestNodeImage(startup.dockerImages, image);
  if (newest && current !== null && newest.major > current) {
    warn(
      `The panel offers ${newest.label} (Node ${newest.major}), and the server has Node ` +
        `${current}. Switch with "node tools/net/deploy-danbot.mjs configure".`,
    );
  }
}

function checkDisk(attrs, usage, uploadBytes, warn) {
  const limitMb = serverLimits(attrs).diskMb;
  const used = Number(usage?.resources?.disk_bytes ?? 0);
  if (limitMb > 0 && used + uploadBytes > limitMb * 1024 * 1024 * 0.95) {
    warn(
      `The server's disk is nearly full: ${formatBytes(used)} of ${limitMb} MB used, and the ` +
        `upload is ${formatBytes(uploadBytes)}.`,
    );
  }
}

function ensureMetricsToken(config, envFile, dryRun, log) {
  if (config.METRICS_TOKEN) return config.METRICS_TOKEN;
  const token = randomBytes(24).toString('base64url');
  if (dryRun) {
    log('  would generate METRICS_TOKEN and save it in .env.deploy');
    return token;
  }
  upsertEnvFile(envFile, 'METRICS_TOKEN', token);
  config.METRICS_TOKEN = token;
  log(`  generated METRICS_TOKEN and saved it in ${shortPath(envFile)}`);
  return token;
}

async function resolveIpv4(host) {
  if (net.isIPv4(host)) return host;
  return (await dns.promises.lookup(host, { family: 4 })).address;
}

async function checkSetupDrift(config, address, warn) {
  const rulePort = config.SETUP_CF_ORIGIN_RULE_PORT;
  if (rulePort && Number(rulePort) !== address.port) {
    warn(
      `The Cloudflare Origin Rule was set up for port ${rulePort}, but the server's port is now ` +
        `${address.port}. Update the rule, then re-run tools/net/danbot-setup.sh.`,
    );
  }
  const recordIp = config.SETUP_CF_DNS_IPV4;
  if (recordIp) {
    const ip = await resolveIpv4(address.host).catch(() => null);
    if (ip && ip !== recordIp) {
      warn(
        `The A record for ${config.GAME_SERVER_HOST} was set to ${recordIp}, but the node's ` +
          `address is now ${ip}. Update the record in Cloudflare.`,
      );
    }
  }
}

function healthTarget(config, route, address, opts, tls) {
  if (opts.healthUrl) return { url: opts.healthUrl, viaDomain: false };
  const host = config.GAME_SERVER_HOST;
  if (!opts.direct && route === 'direct') {
    return {
      url: `https://${host}:${address.port}/healthz`,
      pin: tls?.fingerprint256,
      viaDomain: true,
    };
  }
  if (!opts.direct && route !== 'none') return { url: `https://${host}/healthz`, viaDomain: true };
  if (tls) {
    return {
      url: `https://${address.host}:${address.port}/healthz`,
      pin: tls.fingerprint256,
      servername: host,
      viaDomain: false,
    };
  }
  return { url: `http://${address.host}:${address.port}/healthz`, viaDomain: false };
}

function playUrl(config, route, address) {
  if (route === 'none') return `ws://${address.host}:${address.port}`;
  if (route === 'direct') return `wss://${config.GAME_SERVER_HOST}:${address.port}`;
  return `wss://${config.GAME_SERVER_HOST}`;
}

// ── Restart ────────────────────────────────────────────────────────────────────────────────────

function makeClock(virtual) {
  let offset = 0;
  return {
    now: () => Date.now() + offset,
    sleep: virtual
      ? async (ms) => {
          offset += ms;
        }
      : (ms) => new Promise((done) => setTimeout(done, ms)),
  };
}

async function currentState(ctx) {
  const usage = await ctx.client.resources();
  return { state: usage.current_state ?? 'unknown', uptime: usage.resources?.uptime };
}

async function waitForState(ctx, wanted, timeoutMs) {
  const started = ctx.clock.now();
  for (;;) {
    const { state } = await currentState(ctx);
    if (wanted.includes(state) || ctx.clock.now() - started >= timeoutMs) return state;
    await ctx.clock.sleep(ctx.t.statePollMs);
  }
}

/**
 * The process answering now (version and start time), read unpinned, so an old process that still
 * serves the previous certificate counts. `up: false` (with `why`) after SNAPSHOT_TRIES tries.
 */
async function healthSnapshot(ctx) {
  let health = null;
  for (let attempt = 1; attempt <= SNAPSHOT_TRIES; attempt++) {
    if (attempt > 1) await ctx.clock.sleep(ctx.t.statePollMs);
    health = await ctx.peekHealth(ctx.t.snapshotRequestMs);
    if (answers(health)) return snapshotOf(health);
  }
  const why = health?.ok ? `HTTP ${health.status}` : (health?.error ?? 'no answer');
  return { up: false, version: null, startedAt: null, why };
}

async function powerSignal(ctx, signal) {
  try {
    await ctx.client.power(signal);
  } catch (e) {
    // Wings may already be acting on its own (say, restarting after the drain); the health
    // check decides whether that worked.
    if (!(e instanceof PanelError) || e.status !== 409) throw e;
    ctx.warn(`The panel refused "${signal}" for now (409).`);
  }
}

/**
 * The panel says 'stopping' or 'starting', which can be panelCacheMs old (a deploy a moment ago
 * killed or started the server). A server that answers /healthz gets drained as usual, never
 * waited out and then killed with its Rooms unsaved. Otherwise this waits for 'offline', for
 * /healthz to answer, or for a state read after the cache turned over (stopWaitMs at most).
 *
 * @returns {Promise<{ state: string, uptime?: number, health: object | null }>} `health` is the
 *   /healthz answer, if there is one (and then `uptime` is left out, as it may be a cached one
 *   from the process before).
 */
async function settleState(ctx, state, firstAt) {
  const { clock, t, log } = ctx;
  const peek = async () => {
    if (ctx.dryRun) return null;
    const health = await ctx.peekHealth(t.drainRequestMs);
    return answers(health) ? health : null;
  };
  let health = await peek();
  if (health) {
    log(
      `  The panel says ${state}, but /healthz answers (the panel's state can be ` +
        `${secs(t.panelCacheMs)} old), so it gets drained.`,
    );
    return { state, health };
  }
  log(`  The server is ${state}; waiting for it to settle.`);
  for (;;) {
    await clock.sleep(t.statePollMs);
    const now = await currentState(ctx);
    health = await peek();
    const waited = clock.now() - firstAt;
    const fresh = waited > t.panelCacheMs && now.state !== state;
    if (health) return { state: now.state, health };
    if (now.state === 'offline' || fresh || waited >= t.stopWaitMs) return { ...now, health };
  }
}

/**
 * Power mode: `drain` on the console, then watch /healthz and the panel state. When the old process
 * exits, Wings normally starts the server again by itself (it counts a clean exit as a crash; on
 * the AIO image that takes about 10 s), so a fresh build, the panel's 'starting' or an uptime drop
 * means there's nothing to send. /healthz is the signal that counts, as the panel caches its state
 * for up to panelCacheMs. drainWaitMs is the limit for an old process that still answers.
 *
 * Only the process seen before the drain (same start time) can be taken for one that ignored it;
 * a newer one never is. With no answer before the drain, only a panel read from after its cache
 * turned over can show the drain was ignored, and a process that starts answering meanwhile gets
 * `drain` again before anything else happens to it.
 *
 * @returns {Promise<{ state: string, how: string }>} `how` is offline, was-stopping (or
 *   was-starting), console-offline, drained, auto-restarted, `exited` (/healthz went away and
 *   exitGraceMs passed with no sign of Wings starting it again), `ignored`, or `unsure` (nothing
 *   answers, and the panel shows no sign either way within stopWaitMs).
 */
export async function drainPower(ctx) {
  const { clock, t, log } = ctx;
  let first = await currentState(ctx);
  let firstAt = clock.now();
  if (first.state === 'offline') {
    log('  The server is stopped; nothing to drain.');
    return { state: 'offline', how: 'offline' };
  }
  if (first.state === 'stopping' || first.state === 'starting') {
    const settled = await settleState(ctx, first.state, firstAt);
    if (!settled.health && (settled.state === 'offline' || settled.state === 'stopping')) {
      return { state: settled.state, how: `was-${first.state}` };
    }
    if (settled.health) {
      if (isNewBuild(settled.health, ctx.version, ctx.before)) {
        log('  The new build already answers.');
        return { state: settled.state, how: 'auto-restarted' };
      }
      ctx.before = snapshotOf(settled.health);
    }
    first = settled;
    firstAt = clock.now();
  }
  let watch = ctx.before?.up === true && !ctx.dryRun;
  if (!watch && !ctx.dryRun) {
    ctx.warn(
      `${ctx.target.url} didn't answer before the drain (${ctx.before?.why ?? 'no answer'}), so ` +
        "the deploy can't watch the old process exit; it goes by the panel's state, which can be " +
        `${secs(t.panelCacheMs)} old.`,
    );
  }
  if (!(await ctx.client.command('drain'))) {
    const { state } = await currentState(ctx);
    log(`  The console is offline (panel state ${state}).`);
    return { state, how: 'console-offline' };
  }
  log(`  sent "drain"; waiting up to ${secs(t.drainWaitMs)} for the old process to exit`);
  let started = clock.now();
  let goneAt = null;
  for (;;) {
    await clock.sleep(t.statePollMs);
    const health = ctx.dryRun ? null : await ctx.peekHealth(t.drainRequestMs);
    const now = await currentState(ctx);
    const fresh = isNewBuild(health, ctx.version, ctx.before);
    if (!watch && answers(health) && !fresh) {
      // It answers now but didn't before the drain, so it may have missed it.
      log(`  /healthz answers now (version ${health.json.version}), so "drain" goes again`);
      ctx.before = snapshotOf(health);
      if (!(await ctx.client.command('drain'))) return { state: now.state, how: 'console-offline' };
      watch = true;
      started = clock.now();
      continue;
    }
    if (!fresh && now.state === 'offline') {
      log(`  stopped after ${secs(clock.now() - started)}`);
      return { state: 'offline', how: 'drained' };
    }
    const uptimeDrop =
      typeof first.uptime === 'number' &&
      typeof now.uptime === 'number' &&
      now.uptime < first.uptime;
    if (fresh || uptimeDrop || (now.state === 'starting' && first.state !== 'starting')) {
      log('  The old process exited and Wings started the new files by itself (it treats a clean');
      log('  exit as a crash and restarts the server).');
      return { state: now.state, how: 'auto-restarted' };
    }
    if (isNewProcess(health, ctx.before)) {
      log(`  A new process answers (version ${health.json.version}); step 7 checks it.`);
      return { state: now.state, how: 'auto-restarted' };
    }
    if (watch && answers(health)) {
      if (goneAt !== null) log('  /healthz answers again');
      goneAt = null; // still draining, or that was a blip
    } else if (watch && goneAt === null) {
      goneAt = clock.now();
      log(`  /healthz stopped answering after ${secs(goneAt - started)}`);
    }
    if (goneAt !== null && clock.now() - goneAt >= t.exitGraceMs) {
      return { state: now.state, how: 'exited' };
    }
    if (goneAt !== null || clock.now() - started < t.drainWaitMs) continue;
    if (watch || ctx.dryRun) {
      log(`  still ${now.state} after ${secs(t.drainWaitMs)}`);
      return { state: now.state, how: 'ignored' };
    }
    // Nothing to watch: only a read from after the panel's cache turned over can tell.
    const sinceFirst = clock.now() - firstAt;
    const past = sinceFirst > t.panelCacheMs;
    if (past && now.state === 'running' && uptimeGrew(first, now, sinceFirst - t.panelCacheMs)) {
      log(`  still running ${secs(sinceFirst)} after the first panel read, past its cache`);
      return { state: now.state, how: 'ignored' };
    }
    if (sinceFirst >= t.stopWaitMs) {
      log(`  no sign either way from the panel after ${secs(sinceFirst)}`);
      return { state: now.state, how: 'unsure' };
    }
  }
}

/**
 * Power mode: sends what the drain left the server needing. Never "restart" on AIO: Wings stops
 * the container with SIGTERM, which bash (PID 1 on that image) doesn't pass on to node, so the
 * panel sits in 'stopping' for 10 minutes and then Wings kills the server.
 */
export async function startPower(ctx, drained) {
  const { log, t } = ctx;
  if (drained.how === 'auto-restarted') {
    log('  nothing to do: the server is already starting with the new files');
    return 'auto-restart';
  }
  if (drained.how === 'exited' || drained.how === 'unsure') {
    await powerSignal(ctx, 'start');
    if (drained.how === 'exited') {
      const grace = secs(t.exitGraceMs);
      log(`  exited; no sign of Wings starting it again within ${grace}, so sent "start"`);
    } else {
      log('  sent "start", in case it stopped');
    }
    log('  (Wings ignores "start" unless the server is offline, so it never starts twice)');
    return 'start';
  }
  if (drained.state === 'stopping') {
    log('  it is stuck stopping, so it gets killed (last resort)');
    return killAndStart(ctx);
  }
  if (drained.state === 'offline') {
    await powerSignal(ctx, 'start');
    log('  sent "start"');
    return 'start';
  }
  if (ctx.layout.type === 'aio') {
    if (drained.how === 'ignored') {
      log('  so it gets killed (last resort) and started; "restart" can\'t reach node on AIO');
      return killAndStart(ctx);
    }
    await powerSignal(ctx, 'start');
    log(`  sent "start" (the panel said ${drained.state})`);
    return 'start';
  }
  await powerSignal(ctx, 'restart');
  log(`  sent "restart" (it was still ${drained.state})`);
  return 'restart';
}

/** The last resort: `kill`, then `start` once the panel says offline (or killWaitMs passes). */
async function killAndStart(ctx) {
  const { log, t } = ctx;
  await powerSignal(ctx, 'kill');
  const reached = await waitForState(ctx, ['offline'], t.killWaitMs);
  await powerSignal(ctx, 'start');
  const note = reached === 'offline' ? '' : ` (still ${reached} after ${secs(t.killWaitMs)})`;
  log(`  sent "kill", then "start"${note}`);
  return 'kill-start';
}

/**
 * Console mode (a locked `bash` startup): node runs inside the server's shell, so stopping it is
 * `drain` and starting it is typing the command.
 */
async function drainConsole(ctx) {
  const { clock, t, log } = ctx;
  let { state } = await currentState(ctx);
  if (state === 'stopping') {
    log('  The server is stuck stopping, so it gets killed (last resort).');
    await powerSignal(ctx, 'kill');
    state = await waitForState(ctx, ['offline'], t.killWaitMs);
  }
  if (state !== 'running') return { state, how: state };
  if (!(await ctx.client.command('drain'))) return { state: 'offline', how: 'console-offline' };
  if (ctx.dryRun || !ctx.before?.up) {
    log(
      `  sent "drain" (a bare shell answers "command not found"); waiting ${secs(t.blindDrainMs)}`,
    );
    await clock.sleep(t.blindDrainMs);
    return { state, how: 'blind' };
  }
  log(`  sent "drain"; waiting up to ${secs(t.drainWaitMs)} for /healthz to go away`);
  const started = clock.now();
  while (clock.now() - started < t.drainWaitMs) {
    await clock.sleep(t.statePollMs);
    if (!answers(await ctx.peekHealth(t.drainRequestMs))) {
      log(`  stopped after ${secs(clock.now() - started)}`);
      return { state, how: 'drained' };
    }
  }
  return { state, how: 'ignored' };
}

async function launchInShell(ctx) {
  const { clock, t, log, layout } = ctx;
  const state = await waitForState(ctx, ['running'], t.startWaitMs);
  if (state !== 'running') {
    throw new DeployError(
      `The server's shell didn't come up (panel state ${state}). See ${ctx.consoleUrl}`,
    );
  }
  await clock.sleep(t.launchDelayMs);
  if (!(await ctx.client.command(layout.launchCommand))) {
    throw new DeployError(
      `The console went offline before "${layout.launchCommand}" could be typed.`,
    );
  }
  log(`  typed "${layout.launchCommand}" on the console`);
}

async function startConsole(ctx, drained) {
  const { log } = ctx;
  if (drained.how === 'ignored') {
    log(
      '  The old process ignored "drain", so it gets killed (last resort) and the shell restarted.',
    );
    await killAndStart(ctx);
  } else if (drained.state === 'offline' || drained.state === 'unknown') {
    await powerSignal(ctx, 'start');
    log('  sent "start"');
  }
  await launchInShell(ctx);
  return 'console';
}

/** Step 7's last resort, used once: the process that got the drain still answers. */
async function forceKillAndStart(ctx) {
  ctx.log('  forcing it: kill, then start (last resort)');
  await killAndStart(ctx);
  if (ctx.layout.launch === 'console') await launchInShell(ctx);
}

function healthFailure(ctx, last, state) {
  const parts = [
    `The new build didn't answer ${ctx.target.url} within ${secs(ctx.t.healthTimeoutMs)}.`,
  ];
  if (!last) {
    parts.push('No answer at all.');
  } else if (!last.ok) {
    const mismatch = last.error === 'certificate-mismatch';
    const hint = mismatch ? " (the server's certificate isn't the one in ORIGIN_CERT_PATH)" : '';
    parts.push(`Last try: ${last.error}${hint}.`);
  } else if (answers(last)) {
    const expected = ctx.version ? `, not ${ctx.version}` : '';
    parts.push(`It still reports version ${last.json.version}${expected}.`);
  } else {
    parts.push(`Last answer: HTTP ${last.status}${cloudflareHint(last.status)}.`);
  }
  parts.push(`Panel state: ${state || 'unknown'}. Console: ${ctx.consoleUrl}`);
  if (ctx.target.viaDomain) parts.push('Run again with --direct to check the node itself.');
  return parts.join(' ');
}

/**
 * Polls /healthz until the new build answers. Kills and starts, once, only the process that got the
 * drain (same start time) if it still answers forceAfterMs in, or a server stuck stopping with
 * nothing answering; a new process on another version fails the deploy instead.
 */
export async function awaitNewBuild(ctx) {
  const { clock, t, log } = ctx;
  const started = clock.now();
  let forced = false;
  let polls = 0;
  let offline = 0;
  let last = null;
  let state = '';
  for (;;) {
    last = await ctx.readHealth();
    if (isNewBuild(last, ctx.version, ctx.before)) {
      const node = last.json.node ?? '';
      if (node && compareVersions(node, ctx.minNode) < 0) {
        throw new DeployError(
          `The new build is up but runs on Node ${node}; it needs ${ctx.minNode} or later. ` +
            'Run "node tools/net/deploy-danbot.mjs configure" or pick a newer image in the ' +
            'Startup tab.',
        );
      }
      log(`  version ${last.json.version}, Node ${node}, after ${secs(clock.now() - started)}`);
      return last;
    }
    // The pinned read can't see a process that serves another certificate (the old one, after a
    // renewal), so an unpinned read says which process is there.
    const seen = last.error === 'certificate-mismatch' ? await ctx.peekHealth() : last;
    if (isNewProcess(seen, ctx.before) && ctx.version && seen.json.version !== ctx.version) {
      throw new DeployError(
        `A new process reports version ${seen.json.version}, expected ${ctx.version}; check ` +
          `the Startup tab (STARTUP_CMD or BOT_JS_FILE) or the build. Console: ${ctx.consoleUrl}`,
      );
    }
    polls++;
    if (polls % 3 === 0) {
      ({ state } = await currentState(ctx));
      offline = state === 'offline' && clock.now() - started > t.crashGraceMs ? offline + 1 : 0;
      if (offline >= 2) {
        throw new DeployError(
          `The server stopped instead of starting. Its console says why: ${ctx.consoleUrl} ` +
            '(a Node version error there means the image needs updating: run ' +
            '"node tools/net/deploy-danbot.mjs configure").',
        );
      }
    }
    const stale = sameProcess(seen, ctx.before) || (state === 'stopping' && !answers(seen));
    if (!forced && stale && clock.now() - started >= t.forceAfterMs) {
      forced = true;
      log('  the old process is still there');
      await forceKillAndStart(ctx);
    }
    if (clock.now() - started >= t.healthTimeoutMs)
      throw new DeployError(healthFailure(ctx, last, state));
    await clock.sleep(t.pollMs);
  }
}

// ── Deploy ─────────────────────────────────────────────────────────────────────────────────────

/**
 * Runs the whole deploy. Throws DeployError or PanelError on failure.
 *
 * @param {{ envFile?: string, config?: Record<string, string>, env?: Record<string, string>,
 *   dryRun?: boolean, simulateType?: 'aio' | 'nodejs', skipBuild?: boolean, bundle?: string,
 *   expectVersion?: string, collisionDir?: string, healthUrl?: string, direct?: boolean,
 *   timeoutS?: number, timings?: Partial<typeof DEFAULT_TIMINGS>, fetch?: typeof fetch,
 *   log?: (line: string) => void, warn?: (line: string) => void }} [opts]
 * @returns {Promise<{ type: string, entry: string, dir: string, url: string, healthUrl: string,
 *   action: string, version: string | null, node?: string, startedAt?: number, dryRun: boolean }>}
 */
export async function runDeploy(opts = {}) {
  const progress = { changing: false };
  try {
    return await deploySteps(opts, progress);
  } catch (e) {
    throw halfUpdated(e, progress, opts.dryRun === true);
  }
}

/**
 * Steps 2 to 4 change the server's settings and files in place while the old process runs on, so
 * a failure there says the files may be half-updated.
 */
function halfUpdated(e, progress, dryRun) {
  if (progress.changing && !dryRun && (e instanceof DeployError || e instanceof PanelError)) {
    e.message +=
      " The server's files may be half-updated; the running process isn't affected, but deploy " +
      'again before it restarts.';
  }
  return e;
}

async function deploySteps(opts, progress) {
  const log = opts.log ?? ((line) => console.log(line));
  const warn = opts.warn ?? ((line) => console.error(`warning: ${line}`));
  const dryRun = opts.dryRun === true;
  const envFile = resolve(opts.envFile ?? DEFAULT_ENV_FILE);
  const config = opts.config ?? loadDeployConfig(envFile, opts.env ?? process.env);
  const t = { ...DEFAULT_TIMINGS, ...opts.timings };
  if (opts.timeoutS) t.healthTimeoutMs = opts.timeoutS * 1000;
  const clock = makeClock(dryRun);
  const route = tlsRoute(config);
  const follow = followSettings(config);
  const began = clock.now();
  if (dryRun) {
    const type = TYPE_NAMES[opts.simulateType ?? 'aio'];
    log(`Dry run: nothing is sent, and the panel's answers are simulated (${type} server).`);
  }

  log('[1/7] Build');
  const bundle = prepareBundle({ ...opts, dryRun }, log, warn);
  log(`  ${shortPath(bundle.path)}: ${formatBytes(bundle.data.length)}, version ${bundle.version}`);
  const collision = loadCollision(
    resolve(opts.collisionDir ?? DEFAULT_COLLISION_DIR),
    dryRun,
    warn,
  );
  if (collision.sha256) log(`  collision files match (sha256 ${collision.sha256.slice(0, 12)}…)`);
  const tls = loadTls(config, route, envFile);
  if (tls) {
    log(`  origin certificate for ${tls.names}, valid until ${tls.validTo}`);
    for (const w of tls.warnings) warn(`Origin certificate: ${w}.`);
  }

  const client = makeClient(config, {
    dryRun,
    log,
    simulateType: opts.simulateType,
    fetch: opts.fetch,
    sleep: clock.sleep,
    retryBaseMs: t.retryBaseMs,
  });
  const consoleUrl = `${client.panelUrl}/server/${client.serverId}`;
  log(`[2/7] Server ${client.serverId} on ${new URL(client.panelUrl).host}`);
  const attrs = await client.server();
  checkServerUsable(attrs, warn);
  const address = serverAddress(attrs);
  const startup = await client.startup();
  const detected = detectServerType(startup);
  log(
    `  ${TYPE_NAMES[detected.type]} server on node ${attrs.node ?? '?'} at ` +
      `${address.host}:${address.port}; ${detected.variable} = ${showValue(detected.value)}` +
      `${detected.editable ? '' : ' (locked)'}`,
  );
  let layout = planLayout(detected, { follow: !!follow });
  if (layout.setVariable) {
    progress.changing = true;
    layout = await applyVariable(client, detected, layout, log, warn);
  }
  for (const note of layout.notes) log(`  ${note}`);
  if (detected.type === 'nodejs') checkNodeImage(attrs, startup, warn);
  if (route === 'cloudflare' && !dryRun) await checkSetupDrift(config, address, warn);

  const files = [{ name: posix.basename(layout.entry), data: bundle.data }, ...collision.files];
  if (layout.follower) {
    files.push({ name: FOLLOWER_NAME, data: readFileSync(FOLLOWER_SOURCE) });
    log(`  The server ${follow.label}.`);
  }
  const total = files.reduce((sum, f) => sum + f.data.length, 0);
  const names = files.map((f) => f.name).join(', ');
  log(`[3/7] Upload into ${layout.dir}: ${names} (${formatBytes(total)})`);
  checkDisk(attrs, await client.resources(), total, warn);
  if (total > UPLOAD_WARN_BYTES) {
    warn(
      `The upload is ${formatBytes(total)}; Wings refuses uploads over its limit ` +
        '(100 MB by default).',
    );
  }
  progress.changing = true;
  await client.uploadFiles(files, layout.dir);
  if (layout.packageJson) {
    await client.writeFile('/package.json', `${JSON.stringify(layout.packageJson, null, 2)}\n`);
  }
  if (layout.dirPackageJson) {
    await client.writeFile(dirFile(layout.dir, 'package.json'), '{ "type": "module" }\n');
  }
  if (layout.script) await client.writeFile(layout.script.path, layout.script.content);

  log('[4/7] Settings');
  const metricsToken = ensureMetricsToken(config, envFile, dryRun, log);
  let ranges = [];
  if (route === 'cloudflare' || route === 'domains') {
    const cf = dryRun
      ? { ranges: [...CLOUDFLARE_FALLBACK], source: 'fallback' }
      : await fetchCloudflareRanges({ url: config.CLOUDFLARE_IPS_URL, fetch: opts.fetch });
    if (cf.reason)
      warn(`Couldn't fetch Cloudflare's ranges (${cf.reason}); using the built-in list.`);
    ranges = cf.ranges;
  }
  const serverEnv = buildServerEnv(config, {
    route,
    cloudflareRanges: ranges,
    metricsToken,
    tls: !!tls,
    follow: follow?.env,
  });
  if (tls) {
    await client.writeFile(dirFile(layout.dir, TLS_CERT_NAME), tls.certPem);
    await client.writeFile(dirFile(layout.dir, TLS_KEY_NAME), tls.keyPem, { secret: true });
  }
  await client.writeFile(dirFile(layout.dir, '.env'), serverEnv.text, { secret: true });
  log(`  ${dirFile(layout.dir, '.env')}: ${serverEnv.keys.join(', ')}`);
  progress.changing = false; // every file is in place

  const target = healthTarget(config, route, address, opts, tls);
  const ctx = {
    client,
    clock,
    t,
    log,
    warn,
    layout,
    dryRun,
    consoleUrl,
    target,
    // a following server may already be on the site's build when it is asked: any new process counts
    version: layout.follower ? null : bundle.version,
    minNode: bundle.minNode,
    before: null,
    readHealth: (ms = t.healthRequestMs) =>
      httpGet(withCacheBuster(target.url), {
        timeoutMs: ms,
        pin: target.pin,
        servername: target.servername,
      }),
    // Unpinned, for telling processes apart by version and start time: an old process may still
    // serve the previous certificate (after a renewal, or on the first deploy with TLS).
    peekHealth: (ms = t.healthRequestMs) =>
      httpGet(withCacheBuster(target.url), {
        timeoutMs: ms,
        insecure: true,
        servername: target.servername,
      }),
  };
  if (!dryRun) ctx.before = await healthSnapshot(ctx);
  log('[5/7] Drain');
  const drained = layout.launch === 'console' ? await drainConsole(ctx) : await drainPower(ctx);
  log('[6/7] Start');
  const action =
    layout.launch === 'console' ? await startConsole(ctx, drained) : await startPower(ctx, drained);
  const result = {
    type: detected.type,
    entry: layout.entry,
    dir: layout.dir,
    url: playUrl(config, route, address),
    healthUrl: target.url,
    action,
    version: bundle.version,
    dryRun,
  };
  if (dryRun) {
    const shown = layout.follower ? 'a new process' : `version ${bundle.version ?? '(new)'}`;
    log(
      `[7/7] Health: would poll ${target.url} until it reports ${shown} on Node ` +
        `${bundle.minNode} or later`,
    );
    log('Dry run done: nothing was sent.');
    return result;
  }
  log(`[7/7] Health: ${target.url}`);
  const health = await awaitNewBuild(ctx);
  log(`Deployed in ${secs(clock.now() - began)}. Players connect to ${result.url}.`);
  return {
    ...result,
    version: health.json.version,
    node: health.json.node,
    startedAt: health.json.startedAt,
  };
}

// ── Setup helpers ──────────────────────────────────────────────────────────────────────────────

function clientOptions(io) {
  return { dryRun: false, fetch: io.fetch, retryBaseMs: io.timings?.retryBaseMs };
}

async function cmdCheck(config, io) {
  const client = makeClient(config, clientOptions(io));
  try {
    const attrs = await client.server();
    const usage = await client.resources();
    io.out(
      `ok: "${attrs.name ?? '?'}" (${attrs.identifier ?? client.serverId}) on node ` +
        `${attrs.node ?? '?'}, ${usage.current_state ?? 'unknown'}`,
    );
    return 0;
  } catch (e) {
    if (!(e instanceof PanelError) || e.status !== 404) throw e;
    const account = await client.account();
    throw new DeployError(
      `The API key works (account ${account.username ?? '?'}), but server ${client.serverId} ` +
        "isn't on that account. Check the server ID, or make the key on the account that owns " +
        'the server.',
    );
  }
}

function limitText(value, unit) {
  return value > 0 ? `${value} ${unit}` : 'unlimited';
}

async function cmdInfo(config, io) {
  const client = makeClient(config, clientOptions(io));
  const attrs = await client.server();
  const startup = await client.startup();
  const usage = await client.resources();
  const detected = detectServerType(startup);
  const address = serverAddress(attrs);
  const limits = serverLimits(attrs);
  const image = attrs.docker_image ?? '?';
  const major = nodeMajor(image);
  const r = usage.resources ?? {};
  const lock = detected.editable ? '' : ' (locked)';
  io.out(
    `server:  "${attrs.name ?? '?'}" (${attrs.identifier ?? client.serverId}), node ${attrs.node}`,
  );
  io.out(`address: ${address.host}:${address.port}`);
  const shownValue = showValue(detected.value);
  io.out(`type:    ${TYPE_NAMES[detected.type]}; ${detected.variable} = ${shownValue}${lock}`);
  io.out(`image:   ${image}${major === null ? '' : ` (Node ${major})`}`);
  io.out(
    `limits:  RAM ${limitText(limits.memoryMb, 'MB')}, CPU ${limitText(limits.cpuPercent, '%')}, ` +
      `disk ${limitText(limits.diskMb, 'MB')}`,
  );
  const cpuText = Number(r.cpu_absolute ?? 0).toFixed(0);
  io.out(
    `now:     ${usage.current_state ?? '?'}; RAM ${formatBytes(Number(r.memory_bytes ?? 0))}, ` +
      `CPU ${cpuText} %, disk ${formatBytes(Number(r.disk_bytes ?? 0))}`,
  );
  if (limits.memoryMb > 0 && limits.memoryMb < 512) {
    io.err(`warning: ${limits.memoryMb} MB of RAM is tight for 8 rooms; the server may run out.`);
  }
  if (limits.cpuPercent > 0 && limits.cpuPercent < 50) {
    io.err(`warning: a ${limits.cpuPercent} % CPU limit may slow the server's tick.`);
  }
  if (limits.diskMb > 0 && limits.diskMb < 200) {
    io.err(`warning: ${limits.diskMb} MB of disk is tight for the bundle and collision files.`);
  }
  return 0;
}

async function cmdConfigure(config, checkOnly, io) {
  const client = makeClient(config, clientOptions(io));
  const attrs = await client.server();
  const startup = await client.startup();
  const detected = detectServerType(startup);
  const layout = planLayout(detected, { follow: !!followSettings(config) });
  const changes = [];
  if (layout.setVariable) changes.push({ kind: 'variable', ...layout.setVariable });
  if (detected.type === 'nodejs') {
    const image = attrs.docker_image ?? '';
    const current = nodeMajor(image);
    const newest = pickNewestNodeImage(startup.dockerImages, image);
    if (newest && current !== null && newest.major > current) {
      changes.push({ kind: 'image', image: newest.image, label: newest.label, from: image });
    }
  }
  for (const note of layout.notes) io.out(`note: ${note}`);
  if (changes.length === 0) {
    io.out('ok: the startup settings are already right');
    return 0;
  }
  for (const c of changes) {
    io.out(
      c.kind === 'variable'
        ? `change: ${c.key} from ${showValue(detected.value)} to "${c.value}"`
        : `change: Docker image from ${c.from} to ${c.image} (${c.label})`,
    );
  }
  if (checkOnly) return 1;
  for (const c of changes) {
    try {
      if (c.kind === 'variable') await client.setVariable(c.key, c.value);
      else await client.setDockerImage(c.image);
      io.out(c.kind === 'variable' ? `done: ${c.key} = "${c.value}"` : `done: image ${c.image}`);
    } catch (e) {
      if (!(e instanceof PanelError) || ![400, 403, 422].includes(e.status)) throw e;
      io.err(`warning: ${e.message}`);
      io.out(
        c.kind === 'variable'
          ? `skipped: ${c.key} is locked, so the deploy keeps ${showValue(detected.value)}`
          : 'skipped: DBH staff pinned the image',
      );
    }
  }
  return 0;
}

const GET_FIELDS = [
  'address',
  'port',
  'ipv4',
  'ws-url',
  'play-url',
  'type',
  'state',
  'node',
  'entry',
  'console-url',
];

async function cmdGet(config, field, io) {
  if (!GET_FIELDS.includes(field))
    throw new UsageError(`get takes one of: ${GET_FIELDS.join(', ')}`);
  const client = makeClient(config, clientOptions(io));
  if (field === 'console-url') {
    io.out(`${client.panelUrl}/server/${client.serverId}`);
    return 0;
  }
  if (field === 'state') {
    io.out((await client.resources()).current_state ?? 'unknown');
    return 0;
  }
  if (field === 'type' || field === 'entry') {
    const detected = detectServerType(await client.startup());
    io.out(field === 'type' ? detected.type : planLayout(detected).entry);
    return 0;
  }
  const attrs = await client.server();
  if (field === 'node') {
    io.out(String(attrs.node ?? ''));
    return 0;
  }
  const address = serverAddress(attrs);
  if (field === 'address') io.out(address.host);
  else if (field === 'port') io.out(String(address.port));
  else if (field === 'ws-url') io.out(`ws://${address.host}:${address.port}`);
  else if (field === 'play-url') io.out(playUrl(config, tlsRoute(config), address));
  else io.out(await resolveIpv4(address.host));
  return 0;
}

async function cmdHealth(config, values, io, envFile) {
  const route = tlsRoute(config);
  const needsAddress = !values.url && (values.direct || route === 'none' || route === 'direct');
  const address = needsAddress
    ? serverAddress(await makeClient(config, clientOptions(io)).server())
    : null;
  const fingerprint = localCertFingerprint(config, envFile, route);
  const target = healthTarget(
    config,
    route,
    address,
    { healthUrl: values.url, direct: values.direct },
    fingerprint ? { fingerprint256: fingerprint } : null,
  );
  const h = await httpGet(withCacheBuster(target.url), {
    timeoutMs: 8000,
    pin: target.pin,
    servername: target.servername,
  });
  if (answers(h)) {
    const j = h.json;
    const up =
      j.uptimeS ?? (known(j.startedAt) ? Math.round((Date.now() - j.startedAt) / 1000) : '?');
    const label = h.status === 200 ? 'ok' : 'draining';
    io.out(
      `${label}: version ${j.version}, Node ${j.node}, up ${up} s, ` +
        `${j.players ?? 0} players in ${j.rooms ?? 0} rooms (${h.ms.toFixed(0)} ms, ${target.url})`,
    );
    return h.status === 200 ? 0 : 1;
  }
  io.out(`fail: ${h.ok ? `HTTP ${h.status}${cloudflareHint(h.status)}` : h.error} (${target.url})`);
  return 1;
}

/** Cloudflare ranges as a BlockList. */
export function cloudflareBlockList(ranges) {
  const list = new net.BlockList();
  for (const range of ranges) {
    const [addr, bits] = range.split('/');
    const type = net.isIPv6(addr) ? 'ipv6' : 'ipv4';
    list.addSubnet(addr, Number(bits ?? (type === 'ipv6' ? 128 : 32)), type);
  }
  return list;
}

async function resolveA(host) {
  // Ask Cloudflare's resolver first: the local one may have cached "no such name" from before the
  // record existed.
  const resolver = new dns.promises.Resolver({ timeout: 4000, tries: 2 });
  resolver.setServers(['1.1.1.1', '1.0.0.1']);
  try {
    return await resolver.resolve4(host);
  } catch (e) {
    if (e.code === 'ENOTFOUND' || e.code === 'ENODATA') throw e;
    return dns.promises.resolve4(host);
  }
}

/**
 * Diagnoses `https://<host>/healthz` through Cloudflare and returns one keyword (see --help). With
 * `dnsOnly` it stops after the DNS checks and returns `dns-ok` for a proxied record.
 *
 * @param {string} host
 * @param {string[]} ranges Cloudflare's address ranges.
 * @param {number} [timeoutMs]
 * @param {{ dnsOnly?: boolean, resolve4?: (host: string) => Promise<string[]> }} [opts]
 * @returns {Promise<{ result: string, ips?: string[], status?: number, error?: string }>}
 */
export async function probeHost(host, ranges, timeoutMs = 15_000, opts = {}) {
  let ips;
  try {
    ips = await (opts.resolve4 ?? resolveA)(host);
  } catch {
    return { result: 'dns-missing' };
  }
  if (ips.length === 0) return { result: 'dns-missing' };
  const cloudflare = cloudflareBlockList(ranges);
  if (!ips.every((ip) => cloudflare.check(ip, 'ipv4'))) return { result: 'dns-not-proxied', ips };
  if (opts.dnsOnly) return { result: 'dns-ok', ips };
  const ip = ips[0];
  const lookup = (_name, options, callback) =>
    options?.all ? callback(null, [{ address: ip, family: 4 }]) : callback(null, ip, 4);
  const h = await httpGet(`https://${host}/healthz?probe=${Date.now()}`, { timeoutMs, lookup });
  if (!h.ok) {
    const tlsError = /SSL|TLS|CERT|EPROTO|ALTNAME|VERIFY|SELF_SIGNED/i.test(h.error ?? '');
    return { result: tlsError ? 'edge-tls-pending' : 'edge-unreachable', ips, error: h.error };
  }
  if (h.status === 200 && h.json?.ok === true) return { result: 'ok', ips, status: 200 };
  if (h.status === 503 && h.json?.ok === false) return { result: 'draining', ips, status: 503 };
  const byStatus = {
    520: 'origin-error',
    521: 'origin-unreachable',
    522: 'origin-unreachable',
    523: 'origin-unreachable',
    524: 'origin-unreachable',
    525: 'origin-tls-failed',
    526: 'origin-cert-invalid',
    530: 'origin-dns-error',
  };
  return { result: byStatus[h.status] ?? `other-${h.status}`, ips, status: h.status };
}

const NO_SUCH_NAME = new Set(['ENOTFOUND', 'ENODATA']);
const CLOUDFLARE_NS_RE = /\.ns\.cloudflare\.com$/;

async function resolveNs(name) {
  const resolver = new dns.promises.Resolver({ timeout: 4000, tries: 2 });
  resolver.setServers(['1.1.1.1', '1.0.0.1']);
  try {
    return await resolver.resolveNs(name);
  } catch (e) {
    if (NO_SUCH_NAME.has(e.code)) throw e;
    return dns.promises.resolveNs(name);
  }
}

/**
 * Finds the DNS zone holding `host` (the nearest of its parents with NS records) and whether
 * Cloudflare's name servers serve it. A host of three or more labels is never asked about itself:
 * the wizard runs this before the host's A record exists, and a "no such name" answer would sit in
 * the resolver's negative cache for up to 30 minutes, hiding the record once it's made. So call it
 * with the game host (`play.<domain>`), not the apex: an apex under a two-level suffix
 * (folktown.co.uk) has three labels, and this would skip it and ask about co.uk.
 *
 * @param {string} host
 * @param {{ resolveNs?: (name: string) => Promise<string[]> }} [opts]
 * @returns {Promise<{ result: 'ok' | 'not-cloudflare' | 'missing' | 'no-answer', zone?: string,
 *   ns?: string[], error?: string }>}
 */
export async function nsCheck(host, opts = {}) {
  const lookup = opts.resolveNs ?? resolveNs;
  const labels = host.toLowerCase().replace(/\.$/, '').split('.');
  for (let i = labels.length >= 3 ? 1 : 0; i + 2 <= labels.length; i++) {
    const zone = labels.slice(i).join('.');
    let found;
    try {
      found = await lookup(zone);
    } catch (e) {
      if (NO_SUCH_NAME.has(e?.code)) continue;
      return { result: 'no-answer', zone, error: e?.code ?? e?.message ?? String(e) };
    }
    if (found.length === 0) continue;
    const ns = found.map((n) => n.toLowerCase().replace(/\.$/, '')).sort();
    const onCloudflare = ns.every((n) => CLOUDFLARE_NS_RE.test(n));
    return { result: onCloudflare ? 'ok' : 'not-cloudflare', zone, ns };
  }
  return { result: 'missing' };
}

async function cmdNsCheck(config, values, io) {
  const host = values.host ?? config.GAME_SERVER_HOST;
  if (!host) throw new UsageError('ns-check needs --host, or GAME_SERVER_HOST in .env.deploy.');
  const r = await nsCheck(host);
  if (r.result === 'ok') {
    io.out(`ok: ${r.zone} is on Cloudflare (${r.ns.join(', ')})`);
    return 0;
  }
  if (r.result === 'not-cloudflare') {
    io.out(`fail: ${r.zone} uses ${r.ns.join(', ')}, not Cloudflare's name servers`);
  } else if (r.result === 'missing') {
    const name = host.toLowerCase().replace(/\.$/, '');
    io.out(`fail: ${siteDomain(name) ?? name} isn't in DNS yet`);
  } else {
    io.out(`fail: no answer about ${r.zone}'s name servers (${r.error})`);
  }
  return 1;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function tcpConnectMs(host, port, timeoutMs) {
  return new Promise((done) => {
    const started = performance.now();
    const socket = net.connect({ host, port, timeout: timeoutMs });
    const finish = (ok) => {
      socket.destroy();
      done(ok ? performance.now() - started : null);
    };
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    // A refusal still took one round trip to the node.
    socket.once('error', (e) => finish(e.code === 'ECONNREFUSED'));
  });
}

/**
 * Median round trip in ms: HTTP requests on one kept-alive connection after a warm-up request,
 * or TCP connects when there's no URL.
 */
export async function measureRtt({ url, host, port, count = 10 }) {
  const samples = [];
  if (url) {
    const secure = url.startsWith('https:');
    const agent = new (secure ? https : http).Agent({ keepAlive: true, maxSockets: 1 });
    try {
      const warm = await httpGet(url, { agent, timeoutMs: 10_000 });
      if (!warm.ok) return { error: warm.error };
      for (let i = 0; i < count; i++) {
        const h = await httpGet(withCacheBuster(url), { agent, timeoutMs: 10_000 });
        if (h.ok) samples.push(h.ms);
      }
    } finally {
      agent.destroy();
    }
  } else {
    await tcpConnectMs(host, port, 5000);
    for (let i = 0; i < count; i++) {
      const ms = await tcpConnectMs(host, port, 5000);
      if (ms !== null) samples.push(ms);
    }
  }
  return samples.length > 0
    ? { ms: median(samples), samples: samples.length }
    : { error: 'no answers' };
}

/** Opens a WebSocket the way the game does (with an Origin) and closes it once it's open. */
export async function wsCheck(url, origin, timeoutMs = 10_000) {
  let WebSocket;
  try {
    const mod = await import('ws');
    WebSocket = mod.WebSocket ?? mod.default;
  } catch {
    return { ok: false, error: "the ws package isn't installed (run pnpm install)" };
  }
  return new Promise((done) => {
    const started = performance.now();
    const ws = new WebSocket(url, {
      handshakeTimeout: timeoutMs,
      headers: { 'User-Agent': 'folktown-deploy' },
      ...(origin ? { origin } : {}),
    });
    ws.on('open', () => {
      done({ ok: true, ms: performance.now() - started });
      ws.close(1000);
    });
    ws.on('unexpected-response', (req, res) => {
      done({ ok: false, status: res.statusCode });
      req.destroy();
    });
    ws.on('error', (e) => done({ ok: false, error: e.code ?? e.message }));
  });
}

/** The Origin ws-check sends unless told: the first allowed origin that isn't a pattern. */
function defaultOrigin(config) {
  try {
    return allowedOrigins(config).find((o) => !o.includes('*')) ?? SERVER_DEFAULT_ORIGINS[0];
  } catch {
    return SERVER_DEFAULT_ORIGINS[0];
  }
}

async function cmdWsCheck(config, values, io) {
  const route = tlsRoute(config);
  let url = values.url;
  if (!url && (route === 'cloudflare' || route === 'domains')) {
    url = `wss://${config.GAME_SERVER_HOST}/`;
  } else if (!url) {
    const address = serverAddress(await makeClient(config, clientOptions(io)).server());
    url = `${playUrl(config, route, address)}/`;
  }
  const origin = values.origin === 'none' ? undefined : (values.origin ?? defaultOrigin(config));
  const r = await wsCheck(url, origin);
  if (r.ok) {
    io.out(`ok: connected to ${url} in ${r.ms.toFixed(0)} ms (Origin ${origin ?? 'none'})`);
    return 0;
  }
  let why = r.error;
  if (r.status === 403)
    why = `HTTP 403: the server refused Origin ${origin}; check ALLOWED_ORIGINS`;
  else if (r.status) why = `HTTP ${r.status}${cloudflareHint(r.status)}`;
  io.out(`fail: ${why} (${url})`);
  return 1;
}

/** The TLS route the settings name, or `cloudflare` when they don't make sense yet. */
function configuredRoute(config) {
  try {
    return tlsRoute(config);
  } catch {
    return 'cloudflare';
  }
}

function cmdCertCheck(config, values, io, envFile) {
  const certPath = values.cert ?? config.ORIGIN_CERT_PATH;
  const keyPath = values.key ?? config.ORIGIN_KEY_PATH;
  if (!certPath || !keyPath) {
    throw new UsageError(
      'cert-check needs --cert and --key, or ORIGIN_CERT_PATH and ORIGIN_KEY_PATH.',
    );
  }
  const base = dirname(envFile);
  const files = [resolveUserPath(certPath, base), resolveUserPath(keyPath, base)];
  for (const file of files) {
    if (!existsSync(file)) throw new DeployError(`Can't find ${file}.`);
  }
  const host = values.host ?? config.GAME_SERVER_HOST;
  const route = configuredRoute(config);
  const r = checkOriginFiles(files[0], files[1], host, route, commitRoots(envFile));
  for (const w of r.warnings) io.err(`warning: ${w}`);
  if (!r.ok) {
    io.out(`fail: ${r.problems.join('; ')}`);
    return 1;
  }
  io.out(`ok: covers ${r.names}; valid until ${r.validTo}; issuer ${r.issuer}`);
  return 0;
}

/** Prints where a file the user named really is, for the wizard; see USAGE. */
function cmdLocalPath(path, values, io) {
  const file = realPath(resolveUserPath(path, resolve(values.base ?? '.')));
  if (!existsSync(file)) {
    io.out(`fail: there's no file at ${file}`);
    return 1;
  }
  if (statSync(file).isDirectory()) {
    io.out(`fail: ${file} is a folder, not a file`);
    return 1;
  }
  const inRepo = repoContaining(file);
  if (inRepo) {
    io.out(
      `fail: ${file} is inside the repo (${inRepo.root}), where git could commit it; keep it ` +
        'outside, for example in ~/.folktown',
    );
    return 1;
  }
  io.out(file);
  return 0;
}

async function cmdRtt(values, io) {
  const count = values.count ? Number(values.count) : 10;
  if (!Number.isInteger(count) || count < 1 || count > 100)
    throw new UsageError('--count takes 1 to 100.');
  let result;
  if (values.url) {
    result = await measureRtt({ url: values.url, count });
  } else if (values.host && values.port) {
    result = await measureRtt({ host: values.host, port: Number(values.port), count });
  } else {
    throw new UsageError('rtt needs --url, or --host and --port.');
  }
  if (result.ms === undefined) {
    io.err(`error: no round trips measured (${result.error})`);
    return 1;
  }
  io.out(result.ms.toFixed(1));
  return 0;
}

// ── Command line ───────────────────────────────────────────────────────────────────────────────

export const USAGE = `Usage: pnpm deploy:server [options]
       node tools/net/deploy-danbot.mjs <command> [options]

Builds packages/server and deploys it to the DanBot Hosting server named in .env.deploy (which
tools/net/danbot-setup.sh writes): upload, write .env, drain the old process, start the new one,
and wait for /healthz to report the new version. With FOLLOW_SITE=https://<site> in the settings
file the server then follows that site: it replaces its build with the one the site serves
whenever that changes (tools/net/follow-site.mjs), and nobody deploys it again. A test server
(FOLLOW_SLOT, FOLLOW_CLAIMS, FOLLOW_SITES; \`pnpm test-server deploy\` sets them) waits for a
branch's preview to claim it instead.

Deploy options:
  --dry-run             Print each panel request instead of sending it. Nothing is changed, and
                        the panel's answers are simulated.
  --type aio|nodejs     Server type the dry run simulates (default aio).
  --skip-build          Upload packages/server/dist/server.mjs as it is.
  --bundle FILE         Upload FILE instead of building.
  --expect-version V    Version the new build reports (default: read from the build).
  --collision-dir DIR   Folder with collision.bin.gz and collision.json
                        (default packages/saltline/public/campus/hifi).
  --direct              Check /healthz on the node's own address and port.
  --health-url URL      Check this /healthz URL instead.
  --timeout S           Seconds to wait for the new build (default 120).
  --env-file FILE       Settings file (default .env.deploy at the repo root).
  -h, --help            Show this help.

Commands (the setup script uses these; each prints a short answer):
  check                        Check DBH_API_KEY and DBH_SERVER_ID.
  info                         Limits, address, server type and Node image.
  configure [--check]          Set the startup variable and the newest Node image. --check only
                               reports, and exits 1 if anything would change.
  get FIELD                    Print one of: ${GET_FIELDS.join(', ')}.
  parse-id URL|ID              Print the server ID in a panel URL.
  health [--direct|--url U]    Print what /healthz answers.
  probe [--host H] [--dns-only]   Check https://H/healthz through Cloudflare and print one word:
                               ok, dns-missing, dns-not-proxied, edge-tls-pending, edge-unreachable,
                               draining, origin-unreachable, origin-tls-failed, origin-cert-invalid,
                               origin-error, origin-dns-error or other-<status>. --dns-only stops
                               after the DNS checks and prints dns-ok for a proxied record.
  ns-check [--host H]          Check that Cloudflare's name servers serve the domain.
  cert-check [--cert F --key F --host H]   Check an origin certificate and its key.
  rtt (--url U | --host H --port P) [--count N]   Median round trip in ms.
  ws-check [--url U] [--origin O|none]     Open a WebSocket the way the game does.
  local-path [--base DIR] PATH   Print where PATH really is: ~ expanded, relative to DIR (default
                               the current folder), symlinks followed. Fails for a missing file,
                               a folder, or a file inside the repo.

Exit status: 0 done, 1 failed, 2 usage error.`;

const OPTIONS = {
  'dry-run': { type: 'boolean' },
  type: { type: 'string' },
  'skip-build': { type: 'boolean' },
  bundle: { type: 'string' },
  'expect-version': { type: 'string' },
  'collision-dir': { type: 'string' },
  direct: { type: 'boolean' },
  'health-url': { type: 'string' },
  timeout: { type: 'string' },
  'env-file': { type: 'string' },
  check: { type: 'boolean' },
  url: { type: 'string' },
  host: { type: 'string' },
  port: { type: 'string' },
  cert: { type: 'string' },
  key: { type: 'string' },
  origin: { type: 'string' },
  count: { type: 'string' },
  'dns-only': { type: 'boolean' },
  base: { type: 'string' },
  help: { type: 'boolean', short: 'h' },
};

const ARITY = {
  deploy: 0,
  check: 0,
  info: 0,
  configure: 0,
  get: 1,
  'parse-id': 1,
  health: 0,
  probe: 0,
  'ns-check': 0,
  'cert-check': 0,
  rtt: 0,
  'ws-check': 0,
  'local-path': 1,
};

async function runCommand(command, rest, values, io) {
  const envFile = resolve(values['env-file'] ?? DEFAULT_ENV_FILE);
  if (command === 'parse-id') {
    const id = parseServerId(rest[0]);
    if (!id)
      throw new DeployError(`"${rest[0]}" has no server ID (8 hex characters after /server/).`);
    io.out(id);
    return 0;
  }
  if (command === 'local-path') return cmdLocalPath(rest[0], values, io);
  const config = loadDeployConfig(envFile, io.env);
  if (command === 'deploy') {
    if (values.type && !['aio', 'nodejs'].includes(values.type)) {
      throw new UsageError('--type takes aio or nodejs.');
    }
    if (values.type && values['dry-run'] !== true) {
      throw new UsageError(
        '--type only goes with --dry-run (the server type to simulate); a real deploy reads the ' +
          'type from the panel.',
      );
    }
    const timeoutS = values.timeout === undefined ? undefined : Number(values.timeout);
    if (timeoutS !== undefined && !(timeoutS > 0)) throw new UsageError('--timeout takes seconds.');
    await runDeploy({
      envFile,
      config,
      dryRun: values['dry-run'] === true,
      simulateType: values.type,
      skipBuild: values['skip-build'] === true,
      bundle: values.bundle,
      expectVersion: values['expect-version'],
      collisionDir: values['collision-dir'],
      healthUrl: values['health-url'],
      direct: values.direct === true,
      timeoutS,
      timings: io.timings,
      fetch: io.fetch,
      log: io.out,
      warn: (line) => io.err(`warning: ${line}`),
    });
    return 0;
  }
  if (command === 'check') return cmdCheck(config, io);
  if (command === 'info') return cmdInfo(config, io);
  if (command === 'configure') return cmdConfigure(config, values.check === true, io);
  if (command === 'get') return cmdGet(config, rest[0], io);
  if (command === 'health') return cmdHealth(config, values, io, envFile);
  if (command === 'probe') {
    const host = values.host ?? config.GAME_SERVER_HOST;
    if (!host) throw new UsageError('probe needs --host, or GAME_SERVER_HOST in .env.deploy.');
    const cf = await fetchCloudflareRanges({ url: config.CLOUDFLARE_IPS_URL, fetch: io.fetch });
    const r = await probeHost(host, cf.ranges, 15_000, { dnsOnly: values['dns-only'] === true });
    if (r.result === 'dns-not-proxied') {
      io.err(`note: ${host} points at ${r.ips.join(', ')}, which isn't Cloudflare's proxy`);
    }
    io.out(r.result);
    return 0;
  }
  if (command === 'ns-check') return cmdNsCheck(config, values, io);
  if (command === 'cert-check') return cmdCertCheck(config, values, io, envFile);
  if (command === 'rtt') return cmdRtt(values, io);
  return cmdWsCheck(config, values, io);
}

/**
 * The command line. Returns the exit code: 0 done, 1 failed, 2 usage error.
 *
 * @param {string[]} [argv]
 * @param {{ stdout?: { write(s: string): unknown }, stderr?: { write(s: string): unknown },
 *   env?: Record<string, string | undefined>, timings?: Partial<typeof DEFAULT_TIMINGS>,
 *   fetch?: typeof fetch }} [io]
 */
export async function main(argv = process.argv.slice(2), io = {}) {
  const stdout = io.stdout ?? process.stdout;
  const stderr = io.stderr ?? process.stderr;
  const out = (line) => stdout.write(`${line}\n`);
  const err = (line) => stderr.write(`${line}\n`);
  const args = argv[0] === '--' ? argv.slice(1) : argv;
  let parsed;
  try {
    parsed = parseArgs({ args, options: OPTIONS, allowPositionals: true, strict: true });
  } catch (e) {
    err(`error: ${e.message}`);
    err('Run with --help for usage.');
    return 2;
  }
  const { values, positionals } = parsed;
  if (values.help) {
    out(USAGE);
    return 0;
  }
  const [command = 'deploy', ...rest] = positionals;
  if (!(command in ARITY) || rest.length !== ARITY[command]) {
    err(
      command in ARITY
        ? `error: wrong arguments for ${command}`
        : `error: unknown command "${command}"`,
    );
    err('Run with --help for usage.');
    return 2;
  }
  const commandIo = { out, err, env: io.env ?? process.env, timings: io.timings, fetch: io.fetch };
  try {
    return await runCommand(command, rest, values, commandIo);
  } catch (e) {
    if (e instanceof UsageError) {
      err(`error: ${e.message}`);
      return 2;
    }
    if (e instanceof DeployError || e instanceof PanelError || e?.constructor === Error) {
      err(`error: ${e.message}`);
      return 1;
    }
    err(`error: ${e?.stack ?? e}`);
    return 1;
  }
}

function invokedDirectly() {
  try {
    return realpathSync(process.argv[1] ?? '') === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (invokedDirectly()) {
  main().then((code) => {
    process.exitCode = code;
  });
}
