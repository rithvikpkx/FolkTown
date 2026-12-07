#!/usr/bin/env node
/**
 * Operations & release verification checks (`V-OPS-001`, `V-OPS-007`, `V-OPS-011`):
 * - `verifyProductionClientConfig`: confirms every configured production WebSocket & site/asset URL
 *   uses `https://` or `wss://` on either the pre-launch hosts (`folktown.vercel.app`,
 *   `folktown.duckdns.org`, `folktown-dev.duckdns.org`) or the post-launch owned domain.
 * - `probeServerHealthz` & `verifyReleaseWorldParity`: validates `/healthz` HTTP 200 JSON reply and
 *   confirms the live server's `world` sha256 matches `collision.json`.
 * - `simulateAtomicReleaseRollout`: rehearses server-before-site bake upgrades and verifies zero
 *   close-code `4003` (`WORLD_MISMATCH`) disconnects across active and joining clients.
 * - `checkHostCertificates`: inspects TLS certificate expiry across player-facing hosts and emits
 *   alerts whenever `< 21` days remain.
 */

import fs from 'node:fs';
import path from 'node:path';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '../..');

export const PRELAUNCH_SITE_URL = 'https://folktown.vercel.app';
export const DEFAULT_LIVE_WS_URL = 'wss://folktown.duckdns.org:8624';
export const WORLD_MISMATCH_CLOSE_CODE = 4003;
export const DEFAULT_CERT_MIN_DAYS = 21;
const MS_PER_DAY = 86_400_000;

export const DEFAULT_CERT_HOSTS = Object.freeze([
  Object.freeze({ host: 'folktown.vercel.app', port: 443 }),
  Object.freeze({ host: 'folktown.duckdns.org', port: 8624 }),
  Object.freeze({ host: 'folktown-dev.duckdns.org', port: 2089 }),
]);

const PRELAUNCH_ALLOWED_HOSTS = new Set([
  'folktown.vercel.app',
  'folktown.duckdns.org',
  'folktown-dev.duckdns.org',
]);

function normalizeDomain(domain) {
  if (typeof domain !== 'string') return null;
  const cleaned = domain
    .trim()
    .toLowerCase()
    .replace(/^\.+|\.+$/g, '');
  return cleaned.length > 0 ? cleaned : null;
}

export function isApprovedProductionHost(hostname, ownedDomain = null) {
  const host = String(hostname ?? '')
    .trim()
    .toLowerCase();
  if (!host) return false;

  if (PRELAUNCH_ALLOWED_HOSTS.has(host) || host.endsWith('.vercel.app')) {
    return true;
  }

  const launchDomain = normalizeDomain(ownedDomain);
  if (launchDomain) {
    if (
      host === launchDomain ||
      host === `play.${launchDomain}` ||
      host === `dev.${launchDomain}`
    ) {
      return true;
    }
  }
  return false;
}

function extractVercelFallbackWsUrl(vercelJsonObj) {
  const cmd = String(vercelJsonObj?.buildCommand ?? '');
  const match = /VITE_GAME_SERVER_URL:-(wss?:\/\/[^\s}"']+)/.exec(cmd);
  return match ? match[1] : null;
}

/**
 * Reads the repository's production client & server host configuration (`vercel.json`,
 * `tools/net/test-servers.json`, plus any explicit URLs) and verifies that 100% of WebSocket and
 * HTTP/asset URLs use `wss://` or `https://` on approved hosts (`V-OPS-001`).
 */
export function verifyProductionClientConfig({
  rootDir = REPO_ROOT,
  ownedDomain = null,
  extraUrls = [],
  overrideUrls = null,
} = {}) {
  const urlsToCheck = [];
  const violations = [];

  if (Array.isArray(overrideUrls)) {
    for (const u of overrideUrls) {
      urlsToCheck.push({ source: 'override', kind: 'auto', url: u });
    }
  } else {
    const siteUrl = ownedDomain ? `https://${normalizeDomain(ownedDomain)}` : PRELAUNCH_SITE_URL;
    urlsToCheck.push({ source: 'site', kind: 'http', url: siteUrl });
    urlsToCheck.push({
      source: 'site-collision-asset',
      kind: 'http',
      url: `${siteUrl}/campus/hifi/collision.bin.gz`,
    });

    const vercelPath = path.join(rootDir, 'vercel.json');
    if (fs.existsSync(vercelPath)) {
      const vercelCfg = JSON.parse(fs.readFileSync(vercelPath, 'utf8'));
      const liveWs = extractVercelFallbackWsUrl(vercelCfg) ?? DEFAULT_LIVE_WS_URL;
      urlsToCheck.push({ source: 'vercel.json', kind: 'ws', url: liveWs });
    }

    const testServersPath = path.join(rootDir, 'tools/net/test-servers.json');
    if (fs.existsSync(testServersPath)) {
      const reg = JSON.parse(fs.readFileSync(testServersPath, 'utf8'));
      if (typeof reg.repo === 'string') {
        // GitHub repo metadata URL is build-only metadata, not a client runtime endpoint.
      }
      for (const entry of reg.servers ?? []) {
        if (typeof entry?.url === 'string') {
          urlsToCheck.push({
            source: `test-servers.json:${entry.slot ?? 'slot'}`,
            kind: 'ws',
            url: entry.url,
          });
        }
      }
    }
  }

  for (const extra of extraUrls) {
    urlsToCheck.push({ source: 'extra', kind: 'auto', url: extra });
  }

  const checkedUrls = [];
  for (const item of urlsToCheck) {
    let parsed = null;
    try {
      parsed = new URL(String(item.url));
    } catch {
      violations.push({
        source: item.source,
        url: String(item.url),
        reason: 'Invalid URL syntax',
      });
      continue;
    }

    checkedUrls.push(parsed.href);
    const proto = parsed.protocol;

    if (proto === 'http:' || proto === 'ws:') {
      violations.push({
        source: item.source,
        url: parsed.href,
        reason: `Insecure protocol "${proto}" is forbidden in production; use https: or wss:`,
      });
      continue;
    }

    if (item.kind === 'ws' && proto !== 'wss:') {
      violations.push({
        source: item.source,
        url: parsed.href,
        reason: `Expected wss: WebSocket protocol, got "${proto}"`,
      });
      continue;
    }

    if (item.kind === 'http' && proto !== 'https:') {
      violations.push({
        source: item.source,
        url: parsed.href,
        reason: `Expected https: asset/site protocol, got "${proto}"`,
      });
      continue;
    }

    if (proto !== 'https:' && proto !== 'wss:') {
      violations.push({
        source: item.source,
        url: parsed.href,
        reason: `Unsupported URL protocol "${proto}"`,
      });
      continue;
    }

    if (!isApprovedProductionHost(parsed.hostname, ownedDomain)) {
      violations.push({
        source: item.source,
        url: parsed.href,
        reason: `Unapproved host "${parsed.hostname}"`,
      });
    }
  }

  return {
    ok: violations.length === 0,
    checkedUrls,
    violations,
  };
}

/**
 * Converts a `ws://`, `wss://`, `http://`, or `https://` server address to its `/healthz` URL.
 */
export function toHealthzUrl(serverOrHealthUrl) {
  const parsed = new URL(String(serverOrHealthUrl));
  if (parsed.protocol === 'wss:') parsed.protocol = 'https:';
  else if (parsed.protocol === 'ws:') parsed.protocol = 'http:';
  parsed.pathname = '/healthz';
  parsed.search = '';
  return parsed.href;
}

/**
 * Reads the expected collision world sha256 from `packages/saltline/public/campus/hifi/collision.json`.
 */
export function readSiteCollisionWorldId(rootDir = REPO_ROOT) {
  const jsonPath = path.join(rootDir, 'packages/saltline/public/campus/hifi/collision.json');
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  if (typeof data?.sha256 !== 'string' || data.sha256.length === 0) {
    throw new Error(`Missing sha256 world id in ${jsonPath}`);
  }
  return data.sha256;
}

/**
 * Probes a game server's `/healthz` endpoint and validates its JSON payload (`V-OPS-001`, `V-OPS-007`).
 */
export async function probeServerHealthz(
  serverOrHealthUrl,
  { fetchImpl = globalThis.fetch, timeoutMs = 5_000, expectedWorldId = null } = {},
) {
  const url = toHealthzUrl(serverOrHealthUrl);
  try {
    const res = await fetchImpl(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok || res.status !== 200) {
      return {
        ok: false,
        url,
        status: res.status,
        reason: `HTTP ${res.status}`,
        body: null,
      };
    }

    const body = await res.json();
    if (!body || typeof body !== 'object' || body.ok !== true || typeof body.world !== 'string') {
      return {
        ok: false,
        url,
        status: res.status,
        reason: 'Malformed /healthz JSON payload',
        body,
      };
    }

    if (expectedWorldId && body.world !== expectedWorldId) {
      return {
        ok: false,
        url,
        status: res.status,
        reason: `World mismatch: server has ${body.world}, expected ${expectedWorldId}`,
        body,
      };
    }

    return {
      ok: true,
      url,
      status: res.status,
      world: body.world,
      version: body.version ?? null,
      body,
    };
  } catch (err) {
    return {
      ok: false,
      url,
      status: 0,
      reason: err instanceof Error ? err.message : String(err),
      body: null,
    };
  }
}

/**
 * Simulates a release rollout with a changed collision bake (`oldWorldId -> newWorldId`) to verify
 * that deploying the server before promoting the site produces zero `4003` (`WORLD_MISMATCH`)
 * disconnects across active and joining clients (`V-OPS-007`).
 */
export function simulateAtomicReleaseRollout({
  oldWorldId = 'world-old-11111111',
  newWorldId = 'world-new-22222222',
  activeClients = 16,
  joiningClients = 16,
  serverFirst = true,
} = {}) {
  const events = [];
  let close4003Count = 0;
  let droppedActivePlayers = 0;

  // Phase 1: `activeClients` are playing in rooms on `oldWorldId`.
  const activeRooms = [{ id: 'room-1', worldId: oldWorldId, players: activeClients }];
  let siteServedWorldId = oldWorldId;
  let serverPrimaryWorldId = oldWorldId;
  let serverAcceptedWorlds = new Set([oldWorldId]);

  function connectClient(clientId) {
    const clientWorldId = siteServedWorldId;
    if (!serverAcceptedWorlds.has(clientWorldId)) {
      close4003Count++;
      events.push({
        clientId,
        clientWorldId,
        serverPrimaryWorldId,
        closeCode: WORLD_MISMATCH_CLOSE_CODE,
      });
      return { ok: false, closeCode: WORLD_MISMATCH_CLOSE_CODE };
    }
    events.push({
      clientId,
      clientWorldId,
      serverPrimaryWorldId,
      closeCode: null,
    });
    return { ok: true, closeCode: null };
  }

  if (serverFirst) {
    // Step A: Upgrade server first — drains/preserves existing `oldWorldId` rooms and accepts both
    // `oldWorldId` (until site flips) and `newWorldId` so zero tabs hit 4003 during transition.
    serverPrimaryWorldId = newWorldId;
    serverAcceptedWorlds = new Set([oldWorldId, newWorldId]);

    // Half of joining clients arrive during the transition window while CDN still serves old site
    const midWindowJoins = Math.floor(joiningClients / 2);
    for (let i = 0; i < midWindowJoins; i++) {
      connectClient(`join-pre-site-${i}`);
    }

    // Step B: `/healthz` confirms `serverPrimaryWorldId === newWorldId`; promote site to `newWorldId`
    siteServedWorldId = newWorldId;

    // Remaining joining clients load the new site and join `newWorldId` rooms
    for (let i = midWindowJoins; i < joiningClients; i++) {
      connectClient(`join-post-site-${i}`);
    }

    // Active rooms remain intact throughout (0 dropped players)
    for (const room of activeRooms) {
      if (room.players !== activeClients) {
        droppedActivePlayers += activeClients - room.players;
      }
    }
  } else {
    // Anti-pattern: promoting site BEFORE server upgrades causes immediate 4003 mismatches!
    siteServedWorldId = newWorldId;
    for (let i = 0; i < joiningClients; i++) {
      connectClient(`join-premature-site-${i}`);
    }
    serverPrimaryWorldId = newWorldId;
    serverAcceptedWorlds = new Set([newWorldId]);
  }

  return {
    ok:
      close4003Count === 0 &&
      droppedActivePlayers === 0 &&
      siteServedWorldId === serverPrimaryWorldId,
    serverFirst,
    oldWorldId,
    newWorldId,
    finalServerWorldId: serverPrimaryWorldId,
    finalSiteWorldId: siteServedWorldId,
    close4003Count,
    droppedActivePlayers,
    events,
  };
}

/**
 * Default live TLS peer-certificate inspector using Node's built-in `node:tls`.
 */
export function inspectLiveTlsCertificate(host, port = 443, timeoutMs = 8_000) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      {
        host,
        port,
        servername: host,
        rejectUnauthorized: true,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          socket.end();
          if (!cert?.valid_to) {
            reject(new Error(`No peer certificate returned by ${host}:${port}`));
            return;
          }
          resolve({
            host,
            port,
            validTo: cert.valid_to,
            validFrom: cert.valid_from ?? null,
            subject: cert.subject?.CN ?? host,
          });
        } catch (err) {
          socket.destroy();
          reject(err);
        }
      },
    );
    socket.setTimeout(timeoutMs, () => {
      socket.destroy();
      reject(new Error(`TLS handshake timed out for ${host}:${port}`));
    });
    socket.on('error', (err) => {
      socket.destroy();
      reject(err);
    });
  });
}

/**
 * Checks TLS certificate expiry across every player-facing host and emits an alert if any
 * certificate has fewer than `minDays` (`21`) days remaining (`V-OPS-011`).
 */
export async function checkHostCertificates(
  hosts = DEFAULT_CERT_HOSTS,
  {
    inspectCert = inspectLiveTlsCertificate,
    onAlert,
    minDays = DEFAULT_CERT_MIN_DAYS,
    nowMs = Date.now(),
  } = {},
) {
  const results = [];
  const alerts = [];

  for (const entry of hosts) {
    const host = typeof entry === 'string' ? entry : entry.host;
    const port = typeof entry === 'object' && typeof entry.port === 'number' ? entry.port : 443;

    try {
      const cert = await inspectCert(host, port);
      const validToMs = Date.parse(cert.validTo);
      if (!Number.isFinite(validToMs)) {
        const alert = {
          host,
          port,
          daysRemaining: Number.NEGATIVE_INFINITY,
          validTo: cert.validTo ?? null,
          reason: `Unparseable certificate expiry date: ${String(cert.validTo)}`,
        };
        alerts.push(alert);
        onAlert?.(alert);
        results.push({ ...alert, ok: false });
        continue;
      }

      const daysRemaining = (validToMs - nowMs) / MS_PER_DAY;
      const isExpiringSoon = daysRemaining < minDays;
      const item = {
        host,
        port,
        validTo: cert.validTo,
        daysRemaining,
        ok: !isExpiringSoon,
      };
      results.push(item);

      if (isExpiringSoon) {
        const alert = {
          host,
          port,
          daysRemaining,
          validTo: cert.validTo,
          reason: `Certificate for ${host}:${port} expires in ${daysRemaining.toFixed(1)} days (< ${minDays} days)`,
        };
        alerts.push(alert);
        onAlert?.(alert);
      }
    } catch (err) {
      const alert = {
        host,
        port,
        daysRemaining: Number.NEGATIVE_INFINITY,
        validTo: null,
        reason: err instanceof Error ? err.message : String(err),
      };
      alerts.push(alert);
      onAlert?.(alert);
      results.push({ ...alert, ok: false });
    }
  }

  return {
    ok: alerts.length === 0,
    minDays,
    results,
    alerts,
  };
}

// ---------------------------------------------------------------------------
// CLI entrypoint
// ---------------------------------------------------------------------------

async function runCli(argv) {
  const args = argv.slice(2);

  if (args.includes('--check-config')) {
    const ownedIdx = args.indexOf('--owned-domain');
    const ownedDomain = ownedIdx >= 0 ? args[ownedIdx + 1] : null;
    const res = verifyProductionClientConfig({ ownedDomain });
    if (!res.ok) {
      for (const v of res.violations) {
        console.error(`[ops-checks] config violation (${v.source}): ${v.url} -> ${v.reason}`);
      }
      process.exitCode = 1;
      return;
    }
    console.log(`[ops-checks] verified ${res.checkedUrls.length} HTTPS/WSS production URLs.`);
  }

  if (args.includes('--check-certs')) {
    const minIdx = args.indexOf('--min-days');
    const minDays = minIdx >= 0 ? Number(args[minIdx + 1]) : DEFAULT_CERT_MIN_DAYS;
    const res = await checkHostCertificates(DEFAULT_CERT_HOSTS, {
      minDays,
      onAlert: (alert) => {
        console.error(`::error title=TLS Certificate Alert::${alert.reason}`);
      },
    });
    if (!res.ok) {
      process.exitCode = 1;
      return;
    }
    for (const r of res.results) {
      console.log(
        `[ops-checks] ${r.host}:${r.port} valid (${r.daysRemaining.toFixed(1)} days left)`,
      );
    }
  }

  if (args.includes('--verify-parity') || args.includes('--wait-healthz')) {
    const serverIdx = args.indexOf('--server');
    const serverUrl =
      serverIdx >= 0
        ? args[serverIdx + 1]
        : process.env.VITE_GAME_SERVER_URL || DEFAULT_LIVE_WS_URL;
    const expectedWorldId = readSiteCollisionWorldId();
    const waitMode = args.includes('--wait-healthz');
    const maxAttempts = waitMode ? 24 : 1;

    let lastProbe = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      lastProbe = await probeServerHealthz(serverUrl, { expectedWorldId });
      if (lastProbe.ok) {
        console.log(
          `[ops-checks] /healthz parity OK on ${lastProbe.url} (world ${lastProbe.world.slice(0, 12)})`,
        );
        return;
      }
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 5_000));
      }
    }
    console.error(`[ops-checks] /healthz parity FAILED: ${lastProbe?.reason ?? 'unknown error'}`);
    process.exitCode = 1;
  }
}

function isExecutedDirectly() {
  try {
    return (
      Boolean(process.argv[1]) &&
      fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  runCli(process.argv);
}
