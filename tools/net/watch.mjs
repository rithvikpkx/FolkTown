#!/usr/bin/env node
// The server watch: do the live and dev game servers answer, answer quickly, and run what their sites serve?
//
//   node tools/net/watch.mjs                 both: live, and dev (its server from tools/net/test-servers.json)
//   node tools/net/watch.mjs dev             one of them
//   node tools/net/watch.mjs --server wss://host:port --site https://host [--versions]
//                                            any other server, against its site
//
// .github/workflows/server-watch.yml runs it every 15 minutes, and a failed run is the alarm. For each server:
//
// 1. Answer: GET /healthz until it answers 200 with ok:true, for up to 3 minutes (a restart or a drain takes
//    less). A server that does not is down.
// 2. Answer time: three more requests, each on a connection of its own. Over 2 s for the median (DNS left
//    out: the runner's resolver is not the players'), twice in a row 20 s apart, is slow; a request with no
//    answer within 10 s counts as over 2 s. When most of the three fail outright (refused, reset, draining),
//    the server is restarting or flapping, not slow: it is asked again as in step 1, for what is left of the
//    3 minutes but at least once more, and then timed again. It is down if it does not answer by then, or if
//    most of the three fail outright once more.
// 3. Site: what the site serves, from /server/manifest.json (the build's version and world, which the dev
//    server follows), or for a site without one, the world id in /campus/hifi/collision.json.
// 4. World and version: the server's world (dev: also its version) against the site's. When they differ it
//    looks again every 20 s for up to 8 minutes: the dev server takes a new build within a minute of its
//    preview going live, and the live server is deployed by hand after the site.
// 5. Certificate: days left. Under 30 is a warning, or with --cert-fail (the daily run) a failure.
//
// Everything it reads is public, so it needs no secret. With --issues it also keeps one GitHub issue per server
// (it needs GITHUB_TOKEN or GH_TOKEN, and GITHUB_REPOSITORY): opened when a check fails or warns, updated when
// what fails or warns changes, closed when nothing fails or warns, and reopened when one fails or warns again
// within two hours. Only an issue opened by a bot, or by the repository's owner, members or collaborators,
// counts: the repository is public, and anyone can open an issue.
//
// Exit status: 0 all checks pass (warnings allowed), 1 a check fails, 2 could not check (a usage error, a bad
// address, --issues without a token, or a server list that does not load).
import { appendFileSync, realpathSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { FollowError, MANIFEST_PATH, parseManifest } from './follow-site.mjs';
import { branchHost, loadRegistry } from './test-server.mjs';

/**
 * @typedef {{ name: string, server: string, site: string, versions: boolean }} Target
 * @typedef {{ kind: 'down' | 'slow' | 'world' | 'version' | 'site' | 'cert', message: string }} Finding
 * @typedef {{ dns: number, connect: number, tls: number, wait: number, total: number }} Timings
 * @typedef {{
 *   name: string, server: string, healthUrl: string, site: string, versions: boolean,
 *   ok: boolean, problems: Finding[], warnings: Finding[], notes: string[],
 *   health: object | null, latencyMs: number | null, timings: Timings | null,
 *   timeouts: { count: number, of: number, limitMs: number } | null,
 *   expected: { version: string | null, world: string | null, source: 'manifest' | 'collision' } | null,
 *   cert: { validTo: string, daysLeft: number } | null,
 * }} TargetResult
 * @typedef {{ status: number, headers: object, text: string, json: any, error: string | undefined,
 *   timedOut: boolean, timings: Timings, cert: string | null }} Reply
 */

/** The live server, and the site whose world it should run. It is deployed by hand: no version to compare. */
export const LIVE = Object.freeze({
  name: 'live',
  server: 'wss://folktown.duckdns.org:8624',
  site: 'https://folktown.vercel.app',
  versions: false,
});

/** How patient the checks are (ms, unless the name says otherwise). */
export const DEFAULTS = Object.freeze({
  slowMs: 2000,
  downGraceMs: 180_000,
  mismatchGraceMs: 480_000,
  retryMs: 15_000,
  recheckMs: 20_000,
  timeoutMs: 10_000,
  samples: 3,
  siteTries: 3,
  certDays: 30,
  reopenWithinMs: 7_200_000,
});

const USER_AGENT = 'folktown-server-watch';
const COLLISION_PATH = 'campus/hifi/collision.json';
const DAY_MS = 86_400_000;
/** An answer over this is cut off: /healthz and the site's files are under a kB, GitHub's lists under 1 MB. */
const MAX_BODY_BYTES = 16 * 1024 * 1024;
/** The order of problem kinds in a server's status line. */
const KIND_ORDER = ['down', 'slow', 'site', 'world', 'version', 'cert'];
const MARKER = /<!-- server-watch target=([a-z0-9-]+) kinds=([a-z,]*) -->/;
const TARGET_NAME = /^[a-z0-9-]+$/;
const GITHUB_LOGIN = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const HEALTH_PROTOCOLS = new Map([
  ['ws:', 'http:'],
  ['wss:', 'https:'],
  ['http:', 'http:'],
  ['https:', 'https:'],
]);
const DNS_CODES = new Set(['ENOTFOUND', 'EAI_AGAIN', 'EAI_FAIL', 'EAI_NODATA', 'EAI_NONAME']);
/** Error codes of a certificate that does not check out, or of a TLS handshake that fails. */
const TLS_CODES =
  /CERT|SSL|TLS|CRL|UNABLE_TO|INVALID_CA|PATH_LENGTH|INVALID_PURPOSE|HOSTNAME|EPROTO/;
/** Whose issue the watch keeps, besides a bot's: anyone can open an issue in a public repository. */
const TRUSTED_AUTHORS = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
/** How many pages (of 100) of open issues it reads at most. */
const OPEN_PAGES = 5;
/** What a server or a site says may hold these; printed, they could start a line (a workflow command). */
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what it takes out
const CONTROL = /[\x00-\x1f\x7f]/g;
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what it takes out
const CONTROL_BUT_BREAKS = /[\x00-\x09\x0b\x0c\x0e-\x1f\x7f]/g;

/** A server or site address that cannot be checked at all. */
class WatchError extends Error {}
/** Something wrong with the command line: main prints the message, then USAGE. */
class UsageError extends Error {}

const realSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** The first 12 characters of a world id, which tell builds apart. */
const short = (world) => (typeof world === 'string' && world ? world.slice(0, 12) : 'none');
/** Text on one line: each control character a space, each run of white space one space, none at the ends. */
const oneLine = (text) => String(text).replace(CONTROL, ' ').replace(/\s+/g, ' ').trim();

/** 480000 → "480 s", 1500 → "1.5 s". */
function seconds(ms) {
  const s = ms / 1000;
  return `${Math.abs(s) < 10 ? Math.round(s * 10) / 10 : Math.round(s)} s`;
}

/** An uptime in seconds, in words: "42 s", "5 min", "3 h 2 min", "2 d 4 h". */
function duration(totalS) {
  const s = Math.max(0, Math.round(totalS));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ${m % 60} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}

// ── One request ─────────────────────────────────────────────────────────────────────────────────

/** Integer ms of a request's stages, from its start; a stage that did not happen takes no time. */
function timingsOf(started, at, secure) {
  const ms = (t) => Math.max(0, Math.round(t - started));
  const lookup = ms(at.lookup ?? started);
  const connect = Math.max(lookup, ms(at.connect ?? at.lookup ?? started));
  const secured = secure ? Math.max(connect, ms(at.secure ?? started)) : connect;
  const answered = Math.max(secured, ms(at.headers ?? started));
  const total = Math.max(answered, ms(performance.now()));
  return {
    dns: lookup,
    connect: connect - lookup,
    tls: secured - connect,
    wait: answered - secured,
    total,
  };
}

/** Why a request failed, in words that say what to look at. */
function reasonOf(e, secure, at) {
  const code = typeof e?.code === 'string' ? e.code : '';
  const first = Array.isArray(e?.errors) ? e.errors[0] : undefined;
  const message = String(e?.message || first?.message || code || e || 'it failed');
  const withCode = code && !message.includes(code) ? `${message} (${code})` : message;
  if (code === 'ECONNREFUSED') {
    const address = e.address ?? first?.address;
    return `connection refused${address ? ` (${address}:${e.port ?? first?.port})` : ''}`;
  }
  if (DNS_CODES.has(code)) return `DNS lookup failed (${withCode})`;
  const inHandshake = secure && at.connect !== null && at.secure === null && at.headers === null;
  if (TLS_CODES.test(code) || inHandshake) return `TLS failed: ${withCode}`;
  if (code === 'ETIMEDOUT') return `no answer (${withCode})`;
  if (code === 'ECONNRESET') return `connection reset (${message})`;
  return withCode;
}

/** Where a request that ran out of time had got to, in words. */
function stalledAt(target, at, secure, timeoutMs) {
  const literal = isIP(target.hostname.replace(/^\[(.*)\]$/, '$1')) !== 0;
  if (at.lookup === null && at.connect === null && !literal) {
    return `DNS lookup did not finish within ${timeoutMs} ms`;
  }
  if (at.connect === null) return `could not connect within ${timeoutMs} ms`;
  if (secure && at.secure === null) return `TLS handshake did not finish within ${timeoutMs} ms`;
  if (at.headers === null) return `no answer within ${timeoutMs} ms`;
  return `the answer did not finish within ${timeoutMs} ms`;
}

/**
 * One HTTP(S) request on a connection of its own (agent: false). Never throws: a failure is `error`, a
 * reason in words. `timeoutMs` bounds all of it, from the DNS lookup to the end of the answer; running out
 * of it is `timedOut`, with an `error` that says which stage did not finish. `cert` is the server
 * certificate's `valid_to`, from a TLS connection. `ca` replaces the trust store, as in Node.
 *
 * @param {string} url
 * @param {{ method?: string, headers?: Record<string, string>, body?: string, timeoutMs?: number,
 *   ca?: string | Buffer }} [opts]
 * @returns {Promise<Reply>}
 */
function request(url, opts = {}) {
  return new Promise((resolve) => {
    const started = performance.now();
    const at = { lookup: null, connect: null, secure: null, headers: null };
    const timeoutMs = opts.timeoutMs ?? DEFAULTS.timeoutMs;
    let target = null;
    let req = null;
    let res = null;
    let status = 0;
    let headers = {};
    let cert = null;
    let abort = null;
    let timedOut = false;
    let timer = null;
    let settled = false;
    const secure = () => target?.protocol === 'https:';
    const finish = (fields) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        status,
        headers,
        text: '',
        json: undefined,
        error: undefined,
        ...fields,
        timedOut,
        timings: timingsOf(started, at, secure()),
        cert,
      });
    };
    const fail = (e) => finish({ error: abort ?? reasonOf(e, secure(), at) });
    try {
      target = new URL(url);
      if (target.protocol !== 'http:' && target.protocol !== 'https:') {
        throw new Error(`not an http(s) address: ${url}`);
      }
      const body = opts.body === undefined ? undefined : Buffer.from(opts.body);
      const options = {
        method: opts.method ?? 'GET',
        headers: { ...opts.headers, ...(body ? { 'content-length': String(body.length) } : {}) },
        agent: false,
      };
      if (secure() && opts.ca) options.ca = opts.ca;
      req = (secure() ? https : http).request(target, options, (answer) => {
        res = answer;
        at.headers = performance.now();
        status = answer.statusCode ?? 0;
        headers = answer.headers;
        const chunks = [];
        let size = 0;
        answer.on('data', (chunk) => {
          size += chunk.length;
          if (size <= MAX_BODY_BYTES) chunks.push(chunk);
          else {
            abort ??= `the answer is over ${MAX_BODY_BYTES} bytes`;
            req.destroy();
          }
        });
        answer.on('error', fail);
        answer.on('close', () => {
          if (!answer.complete) fail(new Error('the answer was cut off'));
        });
        answer.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json;
          try {
            json = JSON.parse(text);
          } catch {}
          finish({ text, json });
        });
      });
      req.on('socket', (socket) => {
        socket.once('lookup', () => {
          at.lookup ??= performance.now();
        });
        socket.once('connect', () => {
          at.connect ??= performance.now();
        });
        socket.once('secureConnect', () => {
          at.secure ??= performance.now();
          try {
            cert = socket.getPeerCertificate()?.valid_to ?? null;
          } catch {}
        });
      });
      req.on('error', fail);
      req.on('close', () => {
        if (!res?.complete) fail(new Error('the connection closed'));
      });
      timer = setTimeout(() => {
        timedOut = true;
        abort = stalledAt(target, at, secure(), timeoutMs);
        req.destroy();
        fail(new Error(abort));
      }, timeoutMs);
      req.end(body);
    } catch (e) {
      req?.destroy();
      fail(e);
    }
  });
}

/** Why a /healthz reply does not count as an answer, or null when it does (200, JSON, ok: true). */
function whyNotAnswer(reply) {
  if (reply.error) return reply.error;
  const body = reply.json;
  if (reply.status === 503 && isObject(body) && body.ok === false) return 'draining (503)';
  if (reply.status !== 200) return `HTTP ${reply.status}`;
  if (body === undefined) return 'answered 200 but not JSON';
  if (!isObject(body) || body.ok !== true) {
    return `ok is not true${isObject(body) && body.idle === true ? ' (it says it is idle)' : ''}`;
  }
  return null;
}

// ── Targets ─────────────────────────────────────────────────────────────────────────────────────

/**
 * The servers the watch checks by default: live, and dev (the registry's server that follows the `dev`
 * branch's preview, against that preview). Throws when no server follows dev.
 *
 * @param {ReturnType<typeof loadRegistry>} [registry]
 * @returns {Target[]}
 */
export function defaultTargets(registry = loadRegistry()) {
  const dev = registry?.servers?.find((s) => s.follows === 'dev');
  if (!dev) throw new WatchError('no server in the registry follows dev');
  return [
    LIVE,
    {
      name: 'dev',
      server: dev.url,
      site: `https://${branchHost(registry, 'dev')}`,
      versions: true,
    },
  ];
}

/**
 * Where a server answers /healthz: ws: as http:, wss: as https: (http: and https: as they are), with the
 * path /healthz and the query kept. Throws on any other address.
 *
 * @param {string} server
 */
export function healthUrlFor(server) {
  let url;
  try {
    url = new URL(server);
  } catch {
    throw new WatchError(`not a server address: ${server}`);
  }
  const protocol = HEALTH_PROTOCOLS.get(url.protocol);
  if (!protocol) {
    throw new WatchError(`a server address is ws://, wss://, http:// or https://, not ${url.href}`);
  }
  url.protocol = protocol;
  url.pathname = '/healthz';
  url.hash = '';
  return url.href;
}

/** A site address as `base` (no trailing slash) and `origin`: https, or http on this machine only. */
function siteBaseOf(site) {
  let url;
  try {
    url = new URL(site);
  } catch {
    throw new WatchError(`not a site address: ${site}`);
  }
  const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new WatchError(`a site has to be an https address: ${url.href}`);
  }
  return { base: `${url.origin}${url.pathname.replace(/\/+$/, '')}`, origin: url.origin };
}

/** Whether a server's /healthz body runs what the site serves. */
function compare(health, expected, versions) {
  const worldOk = typeof health?.world === 'string' && health.world === expected.world;
  const versionOk = !versions || health?.version === expected.version;
  return { ok: worldOk && versionOk, worldOk, versionOk };
}

/** What a server ran, or what a site served, for a note. */
function described(side, versions, source) {
  const world = `world ${short(side?.world)}`;
  const version = typeof side?.version === 'string' ? side.version : '(no version)';
  const text = versions ? `${version} (${world})` : world;
  return source ? `${text} from its ${source}` : text;
}

/**
 * Checks one server: (A) it answers /healthz, (B) quickly, (C) what its site serves, (D) that it runs the
 * site's world (and, with `versions`, version), (E) its certificate's days left. B may find that a server
 * which answered in A has stopped answering, which is down too; D and E are only for a server that kept
 * answering. `latencyMs` and `timings` are the median answer of B's last round, or null when that median
 * is a request with no answer within timeoutMs; `timeouts` counts that round's requests with none. All
 * waiting goes through `opts.sleep` and all grace arithmetic through `opts.now()`, so a test can pass a
 * fake clock; only a request's timeout and its timings use real time.
 *
 * @param {Target} target
 * @param {Partial<typeof DEFAULTS> & { certFail?: boolean, sleep?: (ms: number) => Promise<void>,
 *   now?: () => number, ca?: string | Buffer }} [opts]
 * @returns {Promise<TargetResult>}
 */
export async function checkTarget(target, opts = {}) {
  const o = { ...DEFAULTS, certFail: false, sleep: realSleep, now: Date.now, ca: undefined };
  for (const [key, value] of Object.entries(opts ?? {})) {
    if (value !== undefined) o[key] = value;
  }
  const healthUrl = healthUrlFor(target.server);
  const versions = Boolean(target.versions);
  /** @type {TargetResult} */
  const result = {
    name: target.name,
    server: target.server,
    healthUrl,
    site: target.site,
    versions,
    ok: false,
    problems: [],
    warnings: [],
    notes: [],
    health: null,
    latencyMs: null,
    timings: null,
    timeouts: null,
    expected: null,
    cert: null,
  };
  const ask = {
    headers: { 'user-agent': USER_AGENT, 'cache-control': 'no-cache' },
    timeoutMs: o.timeoutMs,
    ca: o.ca,
  };
  let certSeen = null;
  /** One GET of /healthz; an answer becomes `health` (the last one that counted). */
  const getHealth = async () => {
    const reply = await request(healthUrl, ask);
    const why = whyNotAnswer(reply);
    if (!why) {
      result.health = reply.json;
      if (reply.cert) certSeen = reply.cert;
    }
    return { reply, why };
  };

  // A. An answer, within downGraceMs.
  const downStart = o.now();
  const maxTries = o.retryMs > 0 ? Math.floor(o.downGraceMs / o.retryMs) + 1 : 1;
  let answer = null;
  let tries = 0;
  let firstWhy = null;
  let lastWhy = null;
  for (;;) {
    tries += 1;
    const { reply, why } = await getHealth();
    if (!why) {
      answer = reply;
      break;
    }
    firstWhy ??= why;
    lastWhy = why;
    if (tries >= maxTries || o.now() + o.retryMs > downStart + o.downGraceMs) break;
    await o.sleep(o.retryMs);
  }
  if (!answer) {
    const message =
      tries === 1
        ? `${healthUrl} did not answer (1 try): ${lastWhy}`
        : `${healthUrl} did not answer for ${seconds(o.now() - downStart)} (${tries} tries); the last: ${lastWhy}`;
    result.problems.push({ kind: 'down', message });
  } else if (tries > 1) {
    result.notes.push(`answered after ${tries} tries (first: ${firstWhy})`);
  }

  // B. Answer time: the median of `samples` requests, DNS left out; slow only twice in a row. A request
  // with no answer within timeoutMs counts as over the limit. Most of a round failing outright (refused,
  // reset, draining) is a restart or a flap, not slowness: A's tries go on, then the round again, once.
  let up = Boolean(answer);
  if (answer) {
    const latency = (reply) => reply.timings.total - reply.timings.dns;
    /** One round of requests: each answered (in `ms`), got no answer in time, or failed outright. */
    const round = async () => {
      const answered = [];
      const timedOut = [];
      const failed = [];
      for (let i = 0; i < o.samples; i += 1) {
        const { reply, why } = await getHealth();
        if (!why) answered.push({ reply, ms: latency(reply) });
        else if (reply.timedOut) timedOut.push(why);
        else failed.push(why);
      }
      // Sorted, with each request that got no answer in time (null) above every answer.
      const ranked = [...answered.sort((a, b) => a.ms - b.ms), ...timedOut.map(() => null)];
      if (!ranked.length) ranked.push({ reply: answer, ms: latency(answer) }); // samples: 0
      return { median: ranked[Math.floor(ranked.length / 2)], timedOut, failed };
    };
    const over = (r) => r.median === null || r.median.ms > o.slowMs;
    const mostFailed = (r) => r.failed.length > o.samples / 2;
    const failedText = (r, which) =>
      `${r.failed.length} of ${o.samples} timing requests failed${which} (${r.failed[0]})`;
    const noAnswerText = (r, which) =>
      `${r.timedOut.length} of ${o.samples} timing requests got no answer within ${o.timeoutMs} ms${which}`;
    /** Where the first request with no answer in time stopped, when that says more than "no answer". */
    const stageOf = (r) =>
      r.timedOut[0] === `no answer within ${o.timeoutMs} ms` ? '' : `: ${r.timedOut[0]}`;
    const flapping = (r, which) =>
      `${healthUrl} answers only some of the time: ${failedText(r, ` again${which}`)}`;
    /** A's tries again, every retryMs, for what is left of A's downGraceMs, but at least one. */
    const askAgain = async () => {
      const began = o.now();
      for (let more = 1; ; more += 1) {
        await o.sleep(o.retryMs);
        tries += 1;
        const { why } = await getHealth();
        const end = !why || tries >= maxTries || o.now() + o.retryMs > downStart + o.downGraceMs;
        if (end) return { more, why, spent: seconds(o.now() - began) };
      }
    };
    let askedAgain = false;
    /** A round; when most of it fails outright, A's tries and then the round again (once a check). */
    const measure = async (which) => {
      let r = await round();
      if (mostFailed(r)) {
        if (askedAgain) return { down: flapping(r, which) };
        askedAgain = true;
        const again = await askAgain();
        const more = plural(again.more, 'more try', 'more tries');
        if (again.why) {
          return {
            down: `${healthUrl} answered at first, then stopped answering: ${failedText(r, which)}, and ${more} in ${again.spent} got no answer (the last: ${again.why})`,
          };
        }
        result.notes.push(`${failedText(r, which)}; it answered again after ${more}`);
        r = await round();
        if (mostFailed(r)) return { down: flapping(r, which) };
      }
      if (r.failed.length) result.notes.push(failedText(r, which));
      if (r.timedOut.length && r.median) {
        result.notes.push(`${noAnswerText(r, which)}${stageOf(r)}`);
      }
      return r;
    };
    const first = await measure('');
    let last = first;
    if (!first.down && over(first)) {
      await o.sleep(o.recheckMs);
      last = await measure(' in the second round');
      if (!last.down && over(last)) {
        let message = `${noAnswerText(last, '')} (limit ${o.slowMs})${stageOf(last)}`;
        if (last.median) {
          const t = last.median.reply.timings;
          message = `answers in ${last.median.ms} ms (limit ${o.slowMs}): dns ${t.dns}, connect ${t.connect}, tls ${t.tls}, wait ${t.wait}`;
        }
        result.problems.push({ kind: 'slow', message });
      } else if (!last.down) {
        const before = first.median ? `answered in ${first.median.ms} ms` : noAnswerText(first, '');
        result.notes.push(`${before} at first, ${last.median.ms} ms ${seconds(o.recheckMs)} later`);
      }
    }
    if (last.down) {
      up = false;
      result.problems.push({ kind: 'down', message: last.down });
    } else {
      result.latencyMs = last.median?.ms ?? null;
      result.timings = last.median?.reply.timings ?? null;
      result.timeouts = last.timedOut.length
        ? { count: last.timedOut.length, of: o.samples, limitMs: o.timeoutMs }
        : null;
    }
  }

  // C. What the site serves.
  let site = null;
  let siteError = null;
  try {
    site = siteBaseOf(target.site);
  } catch (e) {
    siteError = e.message;
  }
  const siteAsk = {
    headers: { 'user-agent': USER_AGENT, 'cache-control': 'no-cache' },
    timeoutMs: o.timeoutMs,
    ca: o.ca,
  };
  /**
   * A GET of one of the site's files, tried again (up to `tries`) after anything but a 404 or a 200 in
   * JSON: a network error, a 5xx, a 403 or 429 (a firewall's challenge, an edge having a moment), or a
   * 200 page that is not the file. A 404 is final at once: live's site has no manifest.
   */
  const getSite = async (path, tries) => {
    for (let i = 1; ; i += 1) {
      const reply = await request(`${site.base}/${path}?t=${o.now()}`, siteAsk);
      const final =
        !reply.error &&
        (reply.status === 404 || (reply.status === 200 && reply.json !== undefined));
      if (final || i >= tries) return reply;
      await o.sleep(o.retryMs);
    }
  };
  /** @returns {Promise<{ expected?: TargetResult['expected'], problem?: string, note?: string }>} */
  const readSite = async (tries) => {
    if (siteError) return { problem: siteError };
    const unreadable = (url, reply) => ({
      problem: `site unreadable: ${url}: ${reply.error ?? `HTTP ${reply.status}`}`,
    });
    const manifestUrl = `${site.base}/${MANIFEST_PATH}`;
    const m = await getSite(MANIFEST_PATH, tries);
    if (m.error || (m.status !== 200 && m.status !== 404)) return unreadable(manifestUrl, m);
    if (versions) {
      if (m.status === 404) {
        return { problem: `the site has no manifest: ${manifestUrl} answers 404` };
      }
      if (m.json === undefined) {
        return { problem: `the site's manifest is not JSON: ${manifestUrl}` };
      }
      let parsed;
      try {
        parsed = parseManifest(m.json, site.origin);
      } catch (e) {
        const why = e instanceof FollowError ? e.message : `unreadable: ${e?.message ?? e}`;
        return { problem: `the site's manifest is not usable (${why}): ${manifestUrl}` };
      }
      if (typeof parsed.world !== 'string' || !parsed.world) {
        return { problem: `the site's manifest has no world: ${manifestUrl}` };
      }
      return { expected: { version: parsed.version, world: parsed.world, source: 'manifest' } };
    }
    if (m.status === 200 && isObject(m.json) && typeof m.json.world === 'string' && m.json.world) {
      return { expected: { version: null, world: m.json.world, source: 'manifest' } };
    }
    let why = `site's /${MANIFEST_PATH} has no world`;
    if (m.status === 404) why = `site has no /${MANIFEST_PATH}`;
    else if (m.json === undefined) why = `site's /${MANIFEST_PATH} is not JSON`;
    const collisionUrl = `${site.base}/${COLLISION_PATH}`;
    const c = await getSite(COLLISION_PATH, tries);
    if (c.error || (c.status !== 200 && c.status !== 404)) return unreadable(collisionUrl, c);
    if (c.status === 404) return { problem: `${why}, and ${collisionUrl} answers 404` };
    if (c.json === undefined) return { problem: `${why}, and ${collisionUrl} is not JSON` };
    const sha = isObject(c.json) ? c.json.sha256 : undefined;
    if (typeof sha !== 'string' || !SHA256.test(sha)) {
      return { problem: `${why}, and ${collisionUrl} has no sha256` };
    }
    return {
      expected: { version: null, world: sha, source: 'collision' },
      note: `${why}; compared with /${COLLISION_PATH}`,
    };
  };
  const read = await readSite(o.siteTries);
  if (read.problem) result.problems.push({ kind: 'site', message: read.problem });
  if (read.note) result.notes.push(read.note);
  result.expected = read.expected ?? null;

  // D. The site's world (and version), within mismatchGraceMs.
  if (up && result.expected) {
    const compareStart = o.now();
    const maxLooks = o.recheckMs > 0 ? Math.floor(o.mismatchGraceMs / o.recheckMs) : 0;
    const firstHealth = result.health;
    const firstExpected = result.expected;
    const firstVerdict = compare(firstHealth, firstExpected, versions);
    let verdict = firstVerdict;
    let looks = 0;
    while (
      !verdict.ok &&
      looks < maxLooks &&
      o.now() + o.recheckMs <= compareStart + o.mismatchGraceMs
    ) {
      await o.sleep(o.recheckMs);
      looks += 1;
      await getHealth(); // an answer replaces result.health; a failure keeps the one before
      const again = await readSite(1);
      if (again.expected) result.expected = again.expected;
      verdict = compare(result.health, result.expected, versions);
    }
    const spent = seconds(o.now() - compareStart);
    const h = result.health;
    const e = result.expected;
    if (verdict.ok && !firstVerdict.ok) {
      const what = [!firstVerdict.versionOk && 'version', !firstVerdict.worldOk && 'world']
        .filter(Boolean)
        .join(' and ');
      result.notes.push(
        `${what} matched after ${spent}; the server ran ${described(firstHealth, versions)} while the site had ${described(firstExpected, versions, firstExpected.source)}`,
      );
    }
    if (!verdict.worldOk) {
      let message;
      if (typeof h?.world !== 'string') {
        const idle = h?.idle === true ? ' (it is idle)' : '';
        message = `server has no world${idle} ≠ site ${short(e.world)} (${e.source}) for ${spent}`;
      } else {
        const full = short(h.world) === short(e.world);
        const [mine, theirs] = full ? [h.world, e.world] : [short(h.world), short(e.world)];
        message = `server world ${mine} ≠ site ${theirs} (${e.source}) for ${spent}`;
      }
      result.problems.push({ kind: 'world', message });
    }
    if (!verdict.versionOk) {
      const mine = typeof h?.version === 'string' ? h.version : '(none)';
      result.problems.push({
        kind: 'version',
        message: `server version ${mine} ≠ site ${e.version} (${e.source}) for ${spent}`,
      });
    }
  }

  // E. The certificate of the server that answered.
  if (up && certSeen) {
    const expires = Date.parse(certSeen);
    if (Number.isNaN(expires)) {
      result.notes.push(`the certificate's expiry date does not read as a date: ${certSeen}`);
    } else {
      const validTo = new Date(expires).toISOString();
      const daysLeft = Math.floor((expires - o.now()) / DAY_MS);
      result.cert = { validTo, daysLeft };
      if (daysLeft < o.certDays) {
        const host = new URL(healthUrl).hostname;
        const finding = {
          kind: 'cert',
          message: `certificate for ${host} expires ${validTo.slice(0, 10)} (${daysLeft} days left)`,
        };
        (o.certFail ? result.problems : result.warnings).push(finding);
      }
    }
  }

  result.ok = result.problems.length === 0;
  return result;
}

/**
 * checkTarget for each target, all at once; the results in the targets' order.
 *
 * @param {Target[]} targets
 * @param {Parameters<typeof checkTarget>[1]} [opts]
 * @returns {Promise<TargetResult[]>}
 */
export function checkAll(targets, opts = {}) {
  return Promise.all(targets.map((target) => checkTarget(target, opts)));
}

// ── Output ──────────────────────────────────────────────────────────────────────────────────────

const rank = (kind) => {
  const i = KIND_ORDER.indexOf(kind);
  return i === -1 ? KIND_ORDER.length : i;
};

/** The kinds of a server's problems, once each, in the order down, slow, site, world, version, cert. */
function orderedKinds(problems) {
  return [...new Set((problems ?? []).map((p) => p.kind))].sort((a, b) => rank(a) - rank(b));
}

/** The kinds of a server's problems and warnings, once each, alphabetical: the issue marker's. */
function issueKinds(r) {
  return [...new Set([...(r.problems ?? []), ...(r.warnings ?? [])].map((f) => f.kind))].sort();
}

/** `<name>: ok` or `<name>: FAIL <kinds>`. */
function statusLine(r) {
  const kinds = orderedKinds(r.problems);
  return kinds.length ? `${r.name}: FAIL ${kinds.join(', ')}` : `${r.name}: ok`;
}

/** A result's `timeouts`, when it has some, in numbers. */
function timeoutsOf(r) {
  const t = r?.timeouts;
  if (!isObject(t) || ![t.count, t.of, t.limitMs].every(Number.isFinite)) return null;
  return t.count > 0 ? t : null;
}

/** A server's details for the report, which cleans each line (much of it is what a server said). */
function detailLines(r) {
  const lines = [];
  const h = isObject(r.health) ? r.health : null;
  const e = r.expected ?? null;
  const timeouts = timeoutsOf(r);
  lines.push(`server ${r.healthUrl ?? r.server}, site ${r.site}`);
  if (Number.isFinite(r.latencyMs)) {
    const t = r.timings;
    const parts = t ? ` (dns ${t.dns}, connect ${t.connect}, tls ${t.tls}, wait ${t.wait})` : '';
    const none = timeouts
      ? `; ${timeouts.count} of ${timeouts.of} requests got no answer within ${timeouts.limitMs} ms`
      : '';
    lines.push(`answer time: ${r.latencyMs} ms${parts}${none}`);
  } else if (timeouts) {
    lines.push(
      `answer time: no answer within ${timeouts.limitMs} ms (${timeouts.count} of ${timeouts.of} requests)`,
    );
  }
  if (h) {
    const node = h.node ? ` (node ${h.node})` : '';
    const site = r.versions && e?.version ? `; site: ${e.version}` : '';
    lines.push(`version: ${h.version ?? '(none)'}${node}${site}`);
    const up = [];
    if (Number.isFinite(h.uptimeS)) up.push(`up ${duration(h.uptimeS)}`);
    if (Number.isFinite(h.players)) {
      const rooms = Number.isFinite(h.rooms) ? ` in ${plural(h.rooms, 'room', 'rooms')}` : '';
      up.push(`${plural(h.players, 'player', 'players')}${rooms}`);
    }
    if (Number.isFinite(h.connections)) {
      up.push(plural(h.connections, 'connection', 'connections'));
    }
    if (h.idle === true) up.push('idle');
    if (up.length) lines.push(up.join(', '));
  }
  if (h || e) {
    const site = e ? `${short(e.world)} (${e.source})` : '(not read)';
    lines.push(`world: ${h ? short(h.world) : '(no answer)'}, site: ${site}`);
  }
  if (r.cert) {
    lines.push(
      `certificate: ${r.cert.daysLeft} days left (until ${String(r.cert.validTo).slice(0, 10)})`,
    );
  }
  for (const p of r.problems ?? []) lines.push(`problem ${p.kind}: ${p.message}`);
  for (const w of r.warnings ?? []) lines.push(`warning ${w.kind}: ${w.message}`);
  for (const n of r.notes ?? []) lines.push(`note: ${n}`);
  return lines;
}

/**
 * The plain-text report: `server watch <checkedAt>`, then per server a line `<name>: ok` or
 * `<name>: FAIL <kinds>` and indented details. Each line is on one line, without control characters:
 * printed in GitHub Actions, a line that a server's answer started could be a workflow command.
 *
 * @param {TargetResult[]} results
 * @param {string} checkedAt
 */
export function formatReport(results, checkedAt) {
  const lines = [oneLine(`server watch ${checkedAt}`)];
  for (const r of results) {
    lines.push(oneLine(statusLine(r)));
    for (const line of detailLines(r)) lines.push(`  ${oneLine(line)}`);
  }
  return lines.join('\n');
}

/**
 * The report as Markdown, for $GITHUB_STEP_SUMMARY: a row per server, then the problems, warnings and notes.
 *
 * @param {TargetResult[]} results
 * @param {string} checkedAt
 */
export function summaryMarkdown(results, checkedAt) {
  const cell = (text) => oneLine(text).replace(/\|/g, '\\|');
  const lines = [
    `### Server watch, ${checkedAt}`,
    '',
    '| Server | Result | Answer time | Version | World (server / site) | Certificate |',
    '| --- | --- | --- | --- | --- | --- |',
  ];
  for (const r of results) {
    const h = isObject(r.health) ? r.health : null;
    const e = r.expected ?? null;
    const kinds = orderedKinds(r.problems);
    let version = h ? String(h.version ?? '–') : '–';
    if (r.versions && e?.version && e.version !== h?.version) version += ` (site: ${e.version})`;
    const timeouts = timeoutsOf(r);
    let answerTime = '–';
    if (Number.isFinite(r.latencyMs)) {
      answerTime = `${r.latencyMs} ms`;
      if (timeouts) answerTime += ` (${timeouts.count} of ${timeouts.of} timed out)`;
    } else if (timeouts) {
      answerTime = `no answer within ${timeouts.limitMs} ms`;
    }
    const row = [
      r.name,
      kinds.length ? `FAIL ${kinds.join(', ')}` : 'ok',
      answerTime,
      version,
      `${h ? short(h.world) : '–'} / ${e ? `${short(e.world)} (${e.source})` : '–'}`,
      r.cert ? `${r.cert.daysLeft} days left` : '–',
    ];
    lines.push(`| ${row.map(cell).join(' | ')} |`);
  }
  const section = (title, items) => {
    if (items.length) {
      lines.push('', `**${title}**`, '', ...items.map((item) => `- ${oneLine(item)}`));
    }
  };
  section(
    'Problems',
    results.flatMap((r) => (r.problems ?? []).map((p) => `**${r.name}** ${p.kind}: ${p.message}`)),
  );
  section(
    'Warnings',
    results.flatMap((r) => (r.warnings ?? []).map((w) => `**${r.name}** ${w.kind}: ${w.message}`)),
  );
  section(
    'Notes',
    results.flatMap((r) => (r.notes ?? []).map((n) => `**${r.name}**: ${n}`)),
  );
  return `${lines.join('\n')}\n`;
}

/** A workflow command's message: each control character but CR and LF a space, and those escaped. */
const escapeData = (text) =>
  String(text)
    .replace(CONTROL_BUT_BREAKS, ' ')
    .replace(/%/g, '%25')
    .replace(/\r/g, '%0D')
    .replace(/\n/g, '%0A');
/** A workflow command's property value. */
const escapeProperty = (text) => escapeData(text).replace(/:/g, '%3A').replace(/,/g, '%2C');

/**
 * GitHub workflow commands for the run page: `::error title=<name> <kind>::<message>` per problem and
 * `::warning title=<name> <kind>::<message>` per warning.
 *
 * @param {TargetResult[]} results
 * @returns {string[]}
 */
export function annotations(results) {
  const lines = [];
  for (const r of results) {
    for (const p of r.problems ?? []) {
      lines.push(
        `::error title=${escapeProperty(`${r.name} ${p.kind}`)}::${escapeData(p.message)}`,
      );
    }
    for (const w of r.warnings ?? []) {
      lines.push(
        `::warning title=${escapeProperty(`${r.name} ${w.kind}`)}::${escapeData(w.message)}`,
      );
    }
  }
  return lines;
}

// ── Issues ──────────────────────────────────────────────────────────────────────────────────────

/** The `next` address of a GitHub `link` header, or null. */
function nextLink(link) {
  if (typeof link !== 'string') return null;
  for (const part of link.split(',')) {
    const m = /<([^>]+)>\s*;\s*rel="?next"?/.exec(part);
    if (m) return m[1];
  }
  return null;
}

/** The target and kinds of an issue's marker line, or null. */
function markerOf(issue) {
  const m = MARKER.exec(typeof issue?.body === 'string' ? issue.body : '');
  return m ? { target: m[1], kinds: m[2] } : null;
}

const isIssue = (item) => isObject(item) && !Object.hasOwn(item, 'pull_request');

/**
 * The marker of an issue the watch may keep, or null. Only an issue that a bot, or the repository's owner,
 * members or collaborators opened counts: anyone can open an issue in a public repository.
 */
function trustedMarkerOf(issue) {
  if (!isIssue(issue) || !Number.isInteger(issue.number)) return null;
  const trusted = issue.user?.type === 'Bot' || TRUSTED_AUTHORS.has(issue.author_association);
  return trusted ? markerOf(issue) : null;
}

/** An API address as a message shows it: its path and query (the token is in a header, never here). */
function shownOf(url) {
  try {
    const u = new URL(url);
    return `${u.pathname}${u.search}`;
  } catch {
    return String(url);
  }
}

/**
 * Keeps one GitHub issue per server, found by the marker line in its body, of those that a bot or the
 * repository's owner, members or collaborators opened: opened (or reopened, when one closed within
 * reopenWithinMs) when a check fails or warns, updated when what fails or warns changes, and closed when
 * nothing fails or warns; a comment follows each change once it went through. Of two open issues for one
 * server it keeps the newer and leaves the other alone. Never throws: an API failure, or anything else to
 * look at, is a line in `errors` (the command line's warnings), and when a change itself failed, that
 * server's action is 'failed'.
 *
 * @param {TargetResult[]} results
 * @param {{ env?: Record<string, string | undefined>, now?: () => number, assignees?: string[],
 *   timeoutMs?: number, checkedAt?: string, reopenWithinMs?: number }} [opts]
 * @returns {Promise<{ issues: { target: string, action: string, number: number | null }[],
 *   errors: string[] }>}
 */
export async function syncIssues(results, opts = {}) {
  const issues = [];
  const errors = [];
  const targets = Array.isArray(results) ? results : [];
  const failAll = (error) => {
    errors.push(error);
    for (const r of targets) {
      if (!issues.some((i) => i.target === r.name)) {
        issues.push({ target: r.name, action: 'failed', number: null });
      }
    }
    return { issues, errors };
  };
  try {
    const env = opts.env ?? {};
    const now = opts.now ?? Date.now;
    const timeoutMs = opts.timeoutMs ?? DEFAULTS.timeoutMs;
    const reopenWithinMs = opts.reopenWithinMs ?? DEFAULTS.reopenWithinMs;
    const checkedAt = opts.checkedAt ?? new Date(now()).toISOString();
    const wanted = Array.isArray(opts.assignees) ? opts.assignees : [];
    const assignees = [...new Set(wanted.filter((a) => typeof a === 'string' && a))];
    const token = env.GITHUB_TOKEN || env.GH_TOKEN;
    const repo = env.GITHUB_REPOSITORY;
    if (!token || !repo) return failAll('needs GITHUB_TOKEN or GH_TOKEN, and GITHUB_REPOSITORY');
    const base = String(env.GITHUB_API_URL || 'https://api.github.com').replace(/\/+$/, '');
    let apiOrigin;
    try {
      apiOrigin = new URL(base).origin;
    } catch {
      return failAll(`GITHUB_API_URL is not an address: ${base}`);
    }
    const runLink =
      env.GITHUB_SERVER_URL && env.GITHUB_RUN_ID
        ? `${env.GITHUB_SERVER_URL}/${repo}/actions/runs/${env.GITHUB_RUN_ID}`
        : null;

    /** One API call; resolves to the 2xx reply, or throws an Error saying what failed (never the token). */
    const api = async (method, path, body) => {
      const url = /^https?:\/\//.test(path) ? path : `${base}${path}`;
      const reply = await request(url, {
        method,
        headers: {
          accept: 'application/vnd.github+json',
          authorization: `Bearer ${token}`,
          'x-github-api-version': '2022-11-28',
          'user-agent': USER_AGENT,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        timeoutMs,
      });
      if (!reply.error && reply.status >= 200 && reply.status < 300) return reply;
      const shown = shownOf(url);
      const said =
        isObject(reply.json) && typeof reply.json.message === 'string'
          ? ` ${reply.json.message}`
          : '';
      const error = new Error(`${method} ${shown}: ${reply.error ?? `${reply.status}${said}`}`);
      error.status = reply.status;
      throw error;
    };

    // The open issues, up to OPEN_PAGES pages of them. A reply that is not a list could hide an open
    // issue, and opening another would be a duplicate: so it fails every server, as a failed GET does.
    const open = [];
    try {
      let url = `${base}/repos/${repo}/issues?state=open&per_page=100`;
      for (let page = 1; url; page += 1) {
        const reply = await api('GET', url);
        if (!Array.isArray(reply.json)) {
          throw new Error(`GET ${shownOf(url)}: ${reply.status} but not a list`);
        }
        open.push(...reply.json);
        const next = nextLink(reply.headers?.link);
        url = null;
        let follow = false;
        try {
          follow = next !== null && new URL(next).origin === apiOrigin;
        } catch {}
        if (follow && page >= OPEN_PAGES) {
          errors.push(
            `the open issue list has more than ${OPEN_PAGES} pages; only the first ${OPEN_PAGES} were read`,
          );
        } else if (follow) url = next;
      }
    } catch (e) {
      return failAll(e.message);
    }
    /** Per server, the numbers and kinds of its trusted open issues, the newest (highest number) first. */
    const openFor = new Map();
    for (const issue of open) {
      const marker = trustedMarkerOf(issue);
      if (!marker) continue;
      const list = openFor.get(marker.target) ?? [];
      // a list that changed between two pages can repeat an issue
      if (!list.some((i) => i.number === issue.number)) {
        list.push({ number: issue.number, kinds: marker.kinds });
      }
      openFor.set(marker.target, list);
    }
    for (const list of openFor.values()) list.sort((a, b) => b.number - a.number);

    let closed = null;
    /** The issues closed within reopenWithinMs; read once a run, and only when needed. */
    const closedIssues = async () => {
      if (closed) return closed;
      closed = [];
      const since = new Date(now() - reopenWithinMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
      const path = `/repos/${repo}/issues?state=closed&sort=updated&direction=desc&per_page=100&since=${since}`;
      try {
        const reply = await api('GET', path);
        // not a list: as when the GET fails, nothing to reopen, and a new issue instead
        if (Array.isArray(reply.json)) closed = reply.json;
        else errors.push(`GET ${shownOf(`${base}${path}`)}: ${reply.status} but not a list`);
      } catch (e) {
        errors.push(e.message);
      }
      return closed;
    };

    const footer = runLink ? `Checked ${checkedAt} in ${runLink}.` : `Checked ${checkedAt}.`;
    const findings = (r) =>
      [
        ...(r.problems ?? []).map((p) => `- **${p.kind}**: ${oneLine(p.message)}`),
        ...(r.warnings ?? []).map((w) => `- **${w.kind}** (warning): ${oneLine(w.message)}`),
      ].join('\n');
    const titleOf = (r, kinds) => `[server-watch] ${r.name}: ${kinds.join(', ')}`;
    const bodyOf = (r, kinds) =>
      [
        `<!-- server-watch target=${r.name} kinds=${kinds.join(',')} -->`,
        `The server watch finds something wrong with **${r.name}**:`,
        '',
        findings(r),
        '',
        `- Server: ${r.server}${r.healthUrl ? ` (${r.healthUrl})` : ''}`,
        `- Site: ${r.site}`,
        `- Checked: ${checkedAt}`,
        ...(runLink ? [`- Run: ${runLink}`] : []),
        '',
        'The watch (tools/net/watch.mjs) updates this issue when what fails or warns changes, and closes it when nothing fails or warns.',
        ...(assignees.length ? ['', ...assignees.map((login) => `cc @${login}`)] : []),
      ].join('\n');

    for (const r of targets) {
      const entry = { target: r.name, action: 'failed', number: null };
      issues.push(entry);
      try {
        if (typeof r.name !== 'string' || !TARGET_NAME.test(r.name)) {
          throw new Error(`"${r.name}" cannot name an issue (a-z, 0-9 and - only)`);
        }
        const kinds = issueKinds(r);
        const [current, ...extra] = openFor.get(r.name) ?? [];
        if (extra.length) {
          const others = extra.map((i) => `#${i.number}`).join(', ');
          errors.push(
            `more than one open issue tracks ${r.name}: using #${current.number}, not ${others}`,
          );
        }
        if (current) entry.number = current.number;
        // Each change first, then its comment: a change that keeps failing must not repeat a comment.
        if (kinds.length === 0) {
          if (!current) {
            entry.action = 'none';
            continue;
          }
          await api('PATCH', `/repos/${repo}/issues/${current.number}`, {
            state: 'closed',
            state_reason: 'completed',
          });
          entry.action = 'closed';
          await api('POST', `/repos/${repo}/issues/${current.number}/comments`, {
            body: `recovered: nothing fails or warns.\n\n${footer}`,
          });
        } else if (current) {
          if (current.kinds === kinds.join(',')) {
            entry.action = 'unchanged';
            continue;
          }
          const before = current.kinds.split(',').filter(Boolean).join(', ') || 'nothing';
          await api('PATCH', `/repos/${repo}/issues/${current.number}`, {
            title: titleOf(r, kinds),
            body: bodyOf(r, kinds),
          });
          entry.action = 'updated';
          await api('POST', `/repos/${repo}/issues/${current.number}/comments`, {
            body: `Now ${kinds.join(', ')} (before: ${before}).\n\n${findings(r)}\n\n${footer}`,
          });
        } else {
          const recent = (await closedIssues())
            .filter((issue) => trustedMarkerOf(issue)?.target === r.name)
            .map((issue) => ({ number: issue.number, closedAt: Date.parse(issue.closed_at) }))
            .filter((c) => !Number.isNaN(c.closedAt) && now() - c.closedAt <= reopenWithinMs)
            .sort((a, b) => b.closedAt - a.closedAt)[0];
          if (recent) {
            entry.number = recent.number;
            await api('PATCH', `/repos/${repo}/issues/${recent.number}`, {
              state: 'open',
              title: titleOf(r, kinds),
              body: bodyOf(r, kinds),
            });
            entry.action = 'reopened';
            await api('POST', `/repos/${repo}/issues/${recent.number}/comments`, {
              body: `Failing or warning again: ${kinds.join(', ')}.\n\n${findings(r)}\n\n${footer}`,
            });
          } else {
            const issue = { title: titleOf(r, kinds), body: bodyOf(r, kinds) };
            let reply;
            try {
              reply = await api('POST', `/repos/${repo}/issues`, { ...issue, assignees });
            } catch (e) {
              if (e.status !== 422) throw e;
              // GitHub refuses an assignee it does not know or who may not be assigned: open it anyway.
              reply = await api('POST', `/repos/${repo}/issues`, issue);
            }
            entry.number = Number.isInteger(reply.json?.number) ? reply.json.number : null;
            entry.action = 'opened';
          }
        }
      } catch (e) {
        errors.push(e?.message ?? String(e));
      }
    }
    return { issues, errors };
  } catch (e) {
    return failAll(`the issues could not be brought up to date: ${e?.message ?? e}`);
  }
}

// ── Command line ────────────────────────────────────────────────────────────────────────────────

export const USAGE = `Usage: node tools/net/watch.mjs [live|dev ...] [options]
       node tools/net/watch.mjs --server <url> --site <url> [--name <name>] [--versions] [options]

Checks that game servers answer /healthz, answer quickly, and run the world (dev: also the version)
that their sites serve, and how long their certificates last. .github/workflows/server-watch.yml runs
it every 15 minutes.

  live, dev               the servers to check (default: both; dev's from tools/net/test-servers.json)
  --server <url>          check this server instead (ws://, wss://, http:// or https://) ...
  --site <url>            ... against this site (https://, or http:// on this machine) ...
  --name <name>           ... under this name (a-z, 0-9 and -; default: server) ...
  --versions              ... comparing versions too (the site then needs /server/manifest.json)
  --slow-ms <n>           slow above this median answer time, twice in a row (default 2000)
  --down-grace-s <n>      keep asking a server that does not answer for this long (default 180)
  --mismatch-grace-s <n>  keep comparing a world or version that differs for this long (default 480)
  --retry-s <n>           seconds between tries (default 15)
  --recheck-s <n>         seconds between comparisons, and before timing again (default 20)
  --timeout-ms <n>        one request's limit, from the DNS lookup to the last byte (default 10000)
  --cert-days <n>         warn when a certificate has fewer days left (default 30)
  --cert-fail             ... and fail instead (the daily scheduled run passes this)
  --json                  print { ok, checkedAt, results, issues? } as JSON instead of the report
  --issues                keep one GitHub issue per server open while a check fails or warns
                          (needs GITHUB_TOKEN or GH_TOKEN, and GITHUB_REPOSITORY)
  --assignee <logins>     comma-separated GitHub logins to assign and mention in new issues
  -h, --help              print this

Exit status: 0 all checks pass (warnings allowed), 1 a check fails, 2 could not check.`;

const OPTIONS = {
  server: { type: 'string' },
  site: { type: 'string' },
  name: { type: 'string' },
  versions: { type: 'boolean' },
  'slow-ms': { type: 'string' },
  'down-grace-s': { type: 'string' },
  'mismatch-grace-s': { type: 'string' },
  'retry-s': { type: 'string' },
  'recheck-s': { type: 'string' },
  'timeout-ms': { type: 'string' },
  'cert-days': { type: 'string' },
  'cert-fail': { type: 'boolean' },
  json: { type: 'boolean' },
  issues: { type: 'boolean' },
  assignee: { type: 'string', multiple: true },
  help: { type: 'boolean', short: 'h' },
};

/** A number flag's value (seconds flags in ms), its default, or a UsageError. */
function numberFlag(values, flag, fallback, toMs = false) {
  const text = values[flag];
  if (text === undefined) return fallback;
  const n = Number(text);
  if (text.trim() === '' || !Number.isFinite(n) || n < 0) {
    throw new UsageError(`--${flag} takes a number, 0 or more, not "${text}"`);
  }
  return toMs ? Math.round(n * 1000) : n;
}

/** The servers the command line names. */
function targetsOf(values, positionals, io) {
  if (values.server !== undefined || values.site !== undefined) {
    if (values.server === undefined) throw new UsageError('--site goes with --server');
    if (values.site === undefined) throw new UsageError('--server needs --site');
    if (positionals.length) {
      throw new UsageError(`--server checks one server: leave out "${positionals.join(' ')}"`);
    }
    const name = values.name ?? 'server';
    if (!TARGET_NAME.test(name)) {
      throw new UsageError(`--name takes a-z, 0-9 and -, not "${name}"`);
    }
    try {
      healthUrlFor(values.server);
    } catch (e) {
      throw new UsageError(`--server: ${e.message}`);
    }
    try {
      siteBaseOf(values.site);
    } catch (e) {
      throw new UsageError(`--site: ${e.message}`);
    }
    return [{ name, server: values.server, site: values.site, versions: Boolean(values.versions) }];
  }
  if (values.name !== undefined) throw new UsageError('--name goes with --server');
  if (values.versions) throw new UsageError('--versions goes with --server');
  const names = [...new Set(positionals)];
  const unknown = names.find((n) => n !== 'live' && n !== 'dev');
  if (unknown !== undefined) throw new UsageError(`unknown server "${unknown}" (live or dev)`);
  if (names.length === 1 && names[0] === 'live') return [LIVE];
  let all;
  try {
    all = defaultTargets(io.registry ?? loadRegistry());
  } catch (e) {
    throw new WatchError(`the server list does not load: ${e.message}`);
  }
  return names.length ? names.map((n) => all.find((t) => t.name === n)) : all;
}

/** --assignee values: comma-separated logins, trimmed, without empties; a bad one is left out. */
function assigneesOf(list, warn) {
  const logins = [];
  for (const raw of list.flatMap((text) => text.split(','))) {
    const login = raw.trim().replace(/^@/, '');
    if (!login) continue;
    if (!GITHUB_LOGIN.test(login)) {
      warn(`warning: --assignee: "${oneLine(login)}" is not a GitHub login; it is left out`);
    } else if (!logins.includes(login)) logins.push(login);
  }
  return logins;
}

function issueLine({ target, action, number }) {
  const ref = typeof number === 'number' ? ` #${number}` : '';
  if (action === 'none') return `no issue for ${target}: none open, none needed`;
  if (action === 'failed') {
    return `issue${ref} for ${target} not brought up to date (see the warnings)`;
  }
  return `issue${ref} ${action} for ${target}`;
}

async function run(argv, io, say, warn) {
  const env = io.env ?? process.env;
  const now = io.now ?? Date.now;
  let parsed;
  try {
    parsed = parseArgs({ args: argv, allowPositionals: true, strict: true, options: OPTIONS });
  } catch (e) {
    throw new UsageError(e.message);
  }
  const { values, positionals } = parsed;
  if (values.help) {
    say(USAGE);
    return 0;
  }
  const numbers = {
    slowMs: numberFlag(values, 'slow-ms', DEFAULTS.slowMs),
    downGraceMs: numberFlag(values, 'down-grace-s', DEFAULTS.downGraceMs, true),
    mismatchGraceMs: numberFlag(values, 'mismatch-grace-s', DEFAULTS.mismatchGraceMs, true),
    retryMs: numberFlag(values, 'retry-s', DEFAULTS.retryMs, true),
    recheckMs: numberFlag(values, 'recheck-s', DEFAULTS.recheckMs, true),
    timeoutMs: numberFlag(values, 'timeout-ms', DEFAULTS.timeoutMs),
    certDays: numberFlag(values, 'cert-days', DEFAULTS.certDays),
  };
  const targets = targetsOf(values, positionals, io);
  const assignees = assigneesOf(values.assignee ?? [], warn);
  if (values.issues && !((env.GITHUB_TOKEN || env.GH_TOKEN) && env.GITHUB_REPOSITORY)) {
    throw new WatchError('--issues needs GITHUB_TOKEN or GH_TOKEN, and GITHUB_REPOSITORY');
  }

  const checkedAt = new Date(now()).toISOString();
  const results = await checkAll(targets, {
    ...numbers,
    certFail: Boolean(values['cert-fail']),
    sleep: io.sleep ?? realSleep,
    now,
    ca: io.ca,
  });
  const synced = values.issues
    ? await syncIssues(results, { env, now, assignees, timeoutMs: numbers.timeoutMs, checkedAt })
    : null;
  const ok = results.every((r) => r.ok);
  const actions = env.GITHUB_ACTIONS === 'true' && !values.json;
  if (values.json) {
    const doc = { ok, checkedAt, results, ...(synced ? { issues: synced.issues } : {}) };
    say(JSON.stringify(doc, null, 2));
  } else {
    for (const line of formatReport(results, checkedAt).split('\n')) say(line);
    for (const issue of synced?.issues ?? []) say(oneLine(issueLine(issue)));
    if (actions) {
      for (const line of annotations(results)) say(line);
    }
  }
  for (const error of synced?.errors ?? []) {
    warn(`warning: issues: ${oneLine(error)}`);
    if (actions) say(`::warning title=issues::${escapeData(error)}`);
  }
  if (env.GITHUB_STEP_SUMMARY) {
    try {
      appendFileSync(env.GITHUB_STEP_SUMMARY, `${summaryMarkdown(results, checkedAt)}\n`);
    } catch (e) {
      warn(`warning: the step summary could not be written: ${oneLine(e?.message ?? e)}`);
    }
  }
  return ok ? 0 : 1;
}

/**
 * The command line (see USAGE). Resolves to the exit code: 0 all checks pass, 1 a check fails, 2 could
 * not check, which in GitHub Actions is also an `::error` annotation and a line of the step summary.
 * Never throws. `io` stands in for the world: { log, err, env, sleep, now, ca }.
 *
 * @param {string[]} [argv]
 * @param {{ log?: (line: string) => void, err?: (line: string) => void,
 *   env?: Record<string, string | undefined>, sleep?: (ms: number) => Promise<void>,
 *   now?: () => number, ca?: string | Buffer, registry?: object }} [io]
 * @returns {Promise<number>}
 */
export async function main(argv = process.argv.slice(2), io = {}) {
  const log = io.log ?? ((line) => console.log(line));
  const err = io.err ?? ((line) => console.error(line));
  const say = (line) => {
    try {
      log(line);
    } catch {}
  };
  const warn = (line) => {
    try {
      err(line);
    } catch {}
  };
  try {
    return await run(argv, io, say, warn);
  } catch (e) {
    const message = oneLine(e?.message || e);
    warn(`error: ${message}`);
    if (e instanceof UsageError) warn(USAGE);
    // Else the run page says no more than "exit code 2".
    const env = io.env ?? process.env;
    if (env.GITHUB_ACTIONS === 'true') {
      say(`::error title=server-watch::${escapeData(message)}`);
      if (env.GITHUB_STEP_SUMMARY) {
        try {
          appendFileSync(env.GITHUB_STEP_SUMMARY, `The server watch could not check: ${message}\n`);
        } catch (failure) {
          warn(
            `warning: the step summary could not be written: ${oneLine(failure?.message ?? failure)}`,
          );
        }
      }
    }
    return 2;
  }
}

function startedDirectly() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (startedDirectly()) main().then((code) => (process.exitCode = code));
