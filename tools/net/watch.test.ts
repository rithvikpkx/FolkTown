/**
 * Tests for tools/net/watch.mjs, the server watch. Every server, site and GitHub API here is a
 * stand-in on 127.0.0.1; in-process checks run on a fake clock (sleep only moves now() on), and
 * the command line runs as a real process with a short grace and real timers, with a DNS lookup of
 * any name but this machine's blocked, so no test can reach the real servers.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import dns from 'node:dns';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net, { type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadRegistry } from './test-server.mjs';
import {
  annotations,
  checkAll,
  checkTarget,
  DEFAULTS,
  defaultTargets,
  formatReport,
  healthUrlFor,
  LIVE,
  main,
  summaryMarkdown,
  syncIssues,
  USAGE,
} from './watch.mjs';

type Item = { kind: string; message: string };
type Result = {
  name: string;
  ok: boolean;
  problems: Item[];
  warnings: Item[];
  notes: string[];
  health: Record<string, unknown> | null;
  latencyMs: number | null;
  timings: Record<string, number> | null;
  expected: { version: string | null; world: string | null; source: string } | null;
  cert: { validTo: string; daysLeft: number } | null;
  [key: string]: unknown;
};
type Target = { name: string; server: string; site: string; versions: boolean };

const SCRIPT = fileURLToPath(new URL('./watch.mjs', import.meta.url));
const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const sha = (text: string) => createHash('sha256').update(text).digest('hex');
const W = sha('world one');
const W2 = sha('world two');

/** A list the site's build would write: the three followed files, on the site's own origin. */
const manifest = (version = 'v1', world: string | undefined = W) => ({
  version,
  commit: null,
  world,
  files: [
    { name: 'server.mjs', url: 'server/server.mjs', sha256: 'a'.repeat(64), bytes: 1000 },
    {
      name: 'collision.bin.gz',
      url: 'campus/hifi/collision.bin.gz',
      sha256: 'b'.repeat(64),
      bytes: 2000,
    },
    {
      name: 'collision.json',
      url: '/campus/hifi/collision.json',
      sha256: 'c'.repeat(64),
      bytes: 300,
    },
  ],
});

// --- the fake clock -------------------------------------------------------------------------

let t = Date.now();
/** Runs (and is waited for) after every fake sleep, so a test can change a stand-in as time passes. */
let afterSleep: (() => unknown) | null = null;
const now = () => t;
const sleep = async (ms: number) => {
  t += ms;
  await afterSleep?.();
};
/** The fake clock's time, OFFSET from now, as GitHub writes it. */
const iso = (offsetMs: number) => new Date(t + offsetMs).toISOString();

// --- stand-ins --------------------------------------------------------------------------------

type Reply = {
  status?: number;
  json?: unknown;
  text?: string;
  delayMs?: number;
  hang?: boolean;
  /** Send the headers and the start of a body, then nothing more. */
  stall?: boolean;
  /** Answer only once this settles. */
  wait?: Promise<unknown>;
};
/** A request a stand-in saw; `conn` numbers its connection (one number, one connection). */
type Seen = { method: string; path: string; query: URLSearchParams; conn?: number };

const servers: http.Server[] = [];
const temps: string[] = [];
/** Clean-ups of stand-ins that are not web servers. */
const closers: (() => Promise<unknown>)[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'ft-watch-test-'));
  temps.push(dir);
  return dir;
}

async function listen(server: http.Server): Promise<number> {
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return (server.address() as AddressInfo).port;
}

/**
 * A web server answering each request with what `route` says for its path (404 for nothing);
 * `listener` is the server itself, for a test that stops and starts it.
 */
async function serve(
  route: (path: string) => Reply | undefined,
  tls?: { key: string; cert: string },
): Promise<{ url: string; port: number; seen: Seen[]; listener: http.Server }> {
  const seen: Seen[] = [];
  const conns = new WeakMap<object, number>();
  const handler = (req: http.IncomingMessage, res: http.ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://x');
    if (!conns.has(req.socket)) conns.set(req.socket, seen.length + 1);
    const conn = conns.get(req.socket);
    seen.push({ method: req.method ?? '', path: url.pathname, query: url.searchParams, conn });
    const reply = route(url.pathname) ?? { status: 404, json: { message: 'Not Found' } };
    if (reply.hang) return;
    if (reply.stall) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.write('{"ok":');
      return;
    }
    const send = () => {
      if (res.destroyed || res.writableEnded) return;
      const text = reply.text !== undefined;
      res
        .writeHead(reply.status ?? 200, {
          'content-type': text ? 'text/plain' : 'application/json',
        })
        .end(text ? reply.text : JSON.stringify(reply.json ?? null));
    };
    if (reply.wait) reply.wait.then(send, send);
    else if (reply.delayMs) setTimeout(send, reply.delayMs);
    else send();
  };
  const server = tls ? https.createServer(tls, handler) : http.createServer(handler);
  const port = await listen(server);
  return { url: `${tls ? 'https' : 'http'}://127.0.0.1:${port}`, port, seen, listener: server };
}

/** A game server whose /healthz says `health(n)` to its n-th request. */
async function game(health: (n: number) => Reply, tls?: { key: string; cert: string }) {
  let n = 0;
  const s = await serve((path) => (path === '/healthz' ? health(++n) : undefined), tls);
  return { ...s, ws: `${tls ? 'wss' : 'ws'}://127.0.0.1:${s.port}`, hits: () => n };
}

const healthy = (over: Record<string, unknown> = {}): Reply => ({
  json: { ok: true, version: 'v1', world: W, players: 0, ...over },
});

/** A site serving FILES by path. */
const site = (files: Record<string, Reply>) => serve((path) => files[path]);
const devSite = (version = 'v1', world = W) =>
  site({ '/server/manifest.json': { json: manifest(version, world) } });

async function closedPort(): Promise<number> {
  const server = http.createServer();
  const port = await listen(server);
  await new Promise((done) => server.close(done));
  return port;
}

/** A port that takes connections and never says a word: no TLS, no HTTP. */
async function silentPort(): Promise<number> {
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  closers.push(async () => {
    for (const socket of sockets) socket.destroy();
    await new Promise((done) => server.close(done));
  });
  return (server.address() as AddressInfo).port;
}

const dev = (server: string, siteUrl: string): Target => ({
  name: 'dev',
  server,
  site: siteUrl,
  versions: true,
});
const live = (server: string, siteUrl: string): Target => ({
  name: 'live',
  server,
  site: siteUrl,
  versions: false,
});

const check = (target: Target, opts: Record<string, unknown> = {}): Promise<Result> =>
  checkTarget(target, { now, sleep, ...opts });
const kinds = (r: Result) => r.problems.map((p) => p.kind);
const message = (r: Result, kind: string) => r.problems.find((p) => p.kind === kind)?.message;

/**
 * Runs FN while dns.lookup answers for NAME itself: ADDRESS (or ENOTFOUND, for null) after DELAYMS. So a
 * test can use a host name without asking any DNS server; other names (here only this machine's
 * addresses) go to the real lookup. FN gets the names the fake was asked for.
 */
async function withLookup<T>(
  name: string,
  address: string | null,
  delayMs: number,
  fn: (asked: string[]) => Promise<T>,
): Promise<T> {
  const writable = dns as unknown as { lookup: unknown };
  const real = dns.lookup;
  const asked: string[] = [];
  writable.lookup = (host: string, ...rest: unknown[]) => {
    if (host !== name) return Reflect.apply(real, dns, [host, ...rest]);
    asked.push(host);
    const options = rest.length > 1 ? rest[0] : null;
    const all = typeof options === 'object' && options !== null && 'all' in options && options.all;
    const done = rest.at(-1) as (...args: unknown[]) => void;
    setTimeout(() => {
      if (address === null) {
        const e = new Error(`getaddrinfo ENOTFOUND ${host}`);
        done(Object.assign(e, { code: 'ENOTFOUND', hostname: host }));
      } else if (all) done(null, [{ address, family: 4 }]);
      else done(null, address, 4);
    }, delayMs);
    return {};
  };
  try {
    return await fn(asked);
  } finally {
    writable.lookup = real;
  }
}

beforeEach(() => {
  t = Date.now();
  afterSleep = null;
});

afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  }
  for (const close of closers.splice(0)) await close();
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

// --- checkTarget -------------------------------------------------------------------------------

describe('a healthy server', () => {
  it('passes a dev-like target that runs the version and world its site serves', async () => {
    const server = await game(() => healthy());
    const s = await devSite();
    const start = t;
    const r = await check(dev(server.ws, s.url));
    expect(r.problems).toEqual([]);
    expect(r).toMatchObject({
      name: 'dev',
      server: server.ws,
      site: s.url,
      versions: true,
      ok: true,
      healthUrl: `${server.url}/healthz`,
      expected: { version: 'v1', world: W, source: 'manifest' },
      cert: null,
    });
    expect(r.health).toMatchObject({ ok: true, version: 'v1', world: W });
    expect(typeof r.latencyMs).toBe('number');
    expect(Object.keys(r.timings ?? {}).sort()).toEqual(['connect', 'dns', 'tls', 'total', 'wait']);
    expect(r.warnings).toEqual([]);
    const read = s.seen.find((q) => q.path === '/server/manifest.json');
    expect(read?.query.has('t')).toBe(true); // past any cache
    expect(t).toBe(start); // nothing to wait for

    // one answer, then `samples` fresh requests to time, each on a connection of its own
    expect(server.hits()).toBe(1 + DEFAULTS.samples);
    const conns = server.seen.map((q) => q.conn);
    expect(new Set(conns).size).toBe(conns.length);
    await check(dev(server.ws, s.url), { samples: 5 });
    expect(server.hits()).toBe(1 + DEFAULTS.samples + 1 + 5);
  });

  it('checks the targets in parallel', async () => {
    let open: () => void = () => undefined;
    const gate = new Promise<void>((done) => {
      open = done;
    });
    // the first server's first answer waits for the second server's first request, which a check of
    // one target after the other would send only after the first had given up
    const first = await game((n) => (n === 1 ? { ...healthy(), wait: gate } : healthy()));
    const second = await game(() => {
      open();
      return healthy();
    });
    const s = await devSite();
    const results: Result[] = await checkAll(
      [dev(first.ws, s.url), { ...dev(second.ws, s.url), name: 'second' }],
      { now, sleep, timeoutMs: 2000, downGraceMs: 0 },
    );
    expect(results.map((r) => [r.name, r.problems])).toEqual([
      ['dev', []],
      ['second', []],
    ]);
  });

  it('checks several targets at once, in the order given', async () => {
    const port = await closedPort();
    const server = await game(() => healthy());
    const s = await devSite();
    const results: Result[] = await checkAll(
      [dev(`ws://127.0.0.1:${port}`, s.url), { ...dev(server.ws, s.url), name: 'second' }],
      { now, sleep, downGraceMs: 30_000 },
    );
    expect(results.map((r) => [r.name, r.ok])).toEqual([
      ['dev', false],
      ['second', true],
    ]);
  });
});

describe('a server that does not answer', () => {
  it('is down when the connection is refused, and the site is still read', async () => {
    const port = await closedPort();
    const s = await devSite();
    const start = t;
    const r = await check(dev(`ws://127.0.0.1:${port}`, s.url));
    expect(kinds(r)).toEqual(['down']);
    expect(message(r, 'down')).toContain('refused');
    expect(r).toMatchObject({ ok: false, health: null, latencyMs: null, cert: null });
    expect(r.expected).toMatchObject({ version: 'v1', world: W, source: 'manifest' });
    expect(t - start).toBe(DEFAULTS.downGraceMs); // tried every retryMs, the last at the grace's end
  });

  it('is down with "DNS" when the name does not resolve', async () => {
    const s = await devSite();
    const host = 'watch-test.invalid';
    const r = await withLookup(host, null, 0, async (asked) => {
      const result = await check(dev(`ws://${host}:1`, s.url), { downGraceMs: 0 });
      expect(asked).toContain(host);
      return result;
    });
    expect(kinds(r)).toEqual(['down']);
    expect(message(r, 'down')).toContain('DNS');
  });

  it('is down with "no answer" when /healthz never answers', async () => {
    const server = await game(() => ({ hang: true }));
    const s = await devSite();
    const r = await check(dev(server.ws, s.url), { timeoutMs: 200, downGraceMs: 30_000 });
    expect(kinds(r)).toEqual(['down']);
    expect(message(r, 'down')).toContain('no answer within 200 ms');
  });

  it('says how far a request that ran out of time got', async () => {
    const s = await devSite();
    const silent = await silentPort();
    const hangs = await game(() => ({ hang: true }));
    const stalls = await game(() => ({ stall: true }));
    const cases: [string, string][] = [
      [`wss://127.0.0.1:${silent}`, 'TLS handshake did not finish within 200 ms'],
      [hangs.ws, 'no answer within 200 ms'], // connected, no headers
      [stalls.ws, 'answer did not finish within 200 ms'], // headers, half a body
    ];
    const results = await Promise.all(
      cases.map(([server]) => check(dev(server, s.url), { timeoutMs: 200, downGraceMs: 0 })),
    );
    results.forEach((r, i) => {
      expect(kinds(r), cases[i][1]).toEqual(['down']);
      expect(message(r, 'down'), cases[i][1]).toContain(cases[i][1]);
    });
    const host = 'watch-test.invalid';
    const r = await withLookup(host, '127.0.0.1', 600, () =>
      check(dev(`ws://${host}:${hangs.port}`, s.url), { timeoutMs: 150, downGraceMs: 0 }),
    );
    expect(message(r, 'down')).toContain('DNS lookup did not finish within 150 ms');
  });

  it('says why an answer does not count', async () => {
    const cases: [Reply, string][] = [
      [{ status: 500, json: { ok: true } }, 'HTTP 500'],
      [{ text: 'hello' }, 'not JSON'],
      [{ json: { version: 'v1' } }, 'ok is not true'],
    ];
    const s = await devSite();
    for (const [reply, reason] of cases) {
      const server = await game(() => reply);
      const r = await check(dev(server.ws, s.url), { downGraceMs: 30_000 });
      expect(kinds(r), reason).toEqual(['down']);
      expect(message(r, 'down'), reason).toContain(reason);
    }
  });

  it('waits out a server that is draining, and fails one that keeps draining', async () => {
    const s = await devSite();
    const back = await game((n) => (n <= 2 ? { status: 503, json: { ok: false } } : healthy()));
    const start = t;
    const r = await check(dev(back.ws, s.url));
    expect(r.problems).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.notes.join('\n')).toContain('tries');
    expect(r.health).toMatchObject({ ok: true }); // the answer, not a 503's body
    expect(t - start).toBe(2 * DEFAULTS.retryMs);

    const stuck = await game(() => ({ status: 503, json: { ok: false, draining: true } }));
    const down = await check(dev(stuck.ws, s.url), { downGraceMs: 30_000, retryMs: 15_000 });
    expect(kinds(down)).toEqual(['down']);
    expect(message(down, 'down')).toContain('draining');
    expect(stuck.hits()).toBe(3); // at 0, 15 and 30 s of the fake clock
  });

  it('asks again, and times again, a server that fails the timing requests for a while', async () => {
    const s = await devSite();
    const drain: Reply = { status: 503, json: { ok: false, draining: true } };
    const drains = await game((n) => (n >= 2 && n <= 4 ? drain : healthy()));
    // refuses: stops listening once it has answered, and listens again after the next sleep
    const refuses = await game((n) => {
      if (n === 1) refuses.listener.close();
      return healthy();
    });
    afterSleep = async () => {
      if (refuses.listener.listening) return;
      await new Promise<void>((done) => refuses.listener.listen(refuses.port, '127.0.0.1', done));
    };
    for (const [label, server, timed, why] of [
      ['503', drains, 2 * DEFAULTS.samples, 'draining'], // two rounds sent
      ['refused', refuses, DEFAULTS.samples, 'refused'], // the first round's were never seen
    ] as const) {
      const start = t;
      const r = await check(dev(server.ws, s.url));
      expect(r.problems, label).toEqual([]);
      expect(t - start, label).toBe(DEFAULTS.retryMs); // the one try after retryMs answered
      expect(server.hits(), label).toBe(1 + 1 + timed);
      expect(r.latencyMs, label).toBeLessThan(DEFAULTS.slowMs);
      const note = r.notes.find((n) => n.includes('answered again')) ?? '';
      expect(note, label).toContain(`3 of ${DEFAULTS.samples} timing requests failed`);
      expect(note, label).toContain(why);
      expect(note, label).toContain('answered again after 1 more try');
    }
  });

  it('is down when it stops answering right after it answered', async () => {
    const s = await devSite();
    const drain: Reply = { status: 503, json: { ok: false, draining: true } };
    // drains twice, answers (with a version the site does not have), and never listens again
    const server = await game((n) => {
      if (n < 3) return drain;
      server.listener.close();
      return healthy({ version: 'v0' });
    });
    const start = t;
    const r = await check(dev(server.ws, s.url));
    // no version problem, and no waiting for one: comparing is for a server that answers
    expect(kinds(r)).toEqual(['down']);
    const said = message(r, 'down');
    expect(said).toContain('answered at first, then stopped answering');
    expect(said).toContain(`3 of ${DEFAULTS.samples} timing requests failed (connection refused`);
    expect(said).toContain('the last: connection refused');
    // A's grace runs from A's first try, and two of A's tries came before its answer
    expect(said).toContain(`${DEFAULTS.downGraceMs / DEFAULTS.retryMs - 2} more tries`);
    expect(t - start).toBe(DEFAULTS.downGraceMs);
    expect(server.hits()).toBe(3);
  });

  it('is down when it answers only some of the time', async () => {
    const s = await devSite();
    const drain: Reply = { status: 503, json: { ok: false, draining: true } };
    // answers the first request and every fourth after it: each timing round fails
    const server = await game((n) => (n % 4 === 1 ? healthy({ version: 'v0' }) : drain));
    const start = t;
    const r = await check(dev(server.ws, s.url));
    expect(kinds(r)).toEqual(['down']); // and no version problem
    const said = message(r, 'down');
    expect(said).toContain(
      `answers only some of the time: 3 of ${DEFAULTS.samples} timing requests failed again`,
    );
    expect(said).toContain('draining');
    expect(t - start).toBe(DEFAULTS.retryMs); // one more try, one more round, and no more
    expect(server.hits()).toBe(1 + DEFAULTS.samples + 1 + DEFAULTS.samples);
  });
});

describe('answer time', () => {
  it('is slow only when both rounds of samples are over the limit', async () => {
    const s = await devSite();
    const server = await game(() => ({ ...healthy(), delayMs: 250 }));
    const start = t;
    const slow = await check(dev(server.ws, s.url), { slowMs: 100 });
    expect(kinds(slow)).toEqual(['slow']);
    expect(slow.latencyMs).toBeGreaterThanOrEqual(200);
    expect(t - start).toBe(DEFAULTS.recheckMs); // the wait between the rounds
    expect(server.hits()).toBe(1 + 2 * DEFAULTS.samples);

    const fine = await check(dev(server.ws, s.url));
    expect(fine.problems).toEqual([]);
  });

  it('takes the median of the samples, so one slow answer is not slow', async () => {
    const s = await devSite();
    // the first sample of each round is slow: their mean, or the slowest, would be over the limit
    const server = await game((n) =>
      n === 2 || n === 5 ? { ...healthy(), delayMs: 500 } : healthy(),
    );
    const start = t;
    const r = await check(dev(server.ws, s.url), { slowMs: 150 });
    expect(r.problems).toEqual([]);
    expect(r.latencyMs).toBeLessThan(150);
    expect(server.hits()).toBe(1 + DEFAULTS.samples); // no second round
    expect(t).toBe(start);
  });

  it('leaves out a timing request that fails, when most of them answer', async () => {
    const s = await devSite();
    const server = await game((n) => (n === 2 ? { status: 503, json: { ok: false } } : healthy()));
    const start = t;
    const r = await check(dev(server.ws, s.url));
    expect(r.problems).toEqual([]);
    expect(t).toBe(start); // neither asked again nor timed again
    expect(server.hits()).toBe(1 + DEFAULTS.samples);
  });

  it('leaves the DNS lookup out of the answer time', async () => {
    const server = await game(() => healthy());
    const s = await devSite();
    const host = 'watch-test.invalid';
    const r = await withLookup(host, '127.0.0.1', 200, () =>
      check(dev(`ws://${host}:${server.port}`, s.url), { slowMs: 100 }),
    );
    expect(r.problems).toEqual([]);
    expect(r.timings?.dns).toBeGreaterThanOrEqual(150);
    expect(r.latencyMs).toBeLessThan(100);
  });

  it('is not slow when the second round is fast', async () => {
    const s = await devSite();
    let delayMs = 250;
    const server = await game(() => ({ ...healthy(), delayMs }));
    afterSleep = () => {
      delayMs = 0; // the only wait in this run is the one between the rounds
    };
    const start = t;
    const r = await check(dev(server.ws, s.url), { slowMs: 100, recheckMs: 7000 });
    expect(r.problems).toEqual([]);
    expect(r.latencyMs).toBeLessThan(100);
    expect(t - start).toBe(7000); // one recheckMs between the rounds
  });

  it('counts a timing request that gets no answer in time as over the limit', async () => {
    const s = await devSite();
    const hang: Reply = { hang: true };
    const stall: Reply = { stall: true };
    const cases: [string, (n: number) => Reply, number, string][] = [
      ['every timing request', (n) => (n === 1 ? healthy() : hang), 3, ''],
      ['two of three', (n) => (n % 3 === 1 ? healthy() : hang), 2, ''], // and one fast answer a round
      [
        'every answer cut short',
        (n) => (n === 1 ? healthy() : stall),
        3,
        'the answer did not finish within 100 ms',
      ],
    ];
    for (const [label, health, count, stage] of cases) {
      const server = await game(health);
      const start = t;
      // the limit is far above the timeout: only counting a timeout as over it makes this slow
      const r = await check(dev(server.ws, s.url), { timeoutMs: 100 });
      expect(kinds(r), label).toEqual(['slow']);
      const said = message(r, 'slow') ?? '';
      const none = `${count} of ${DEFAULTS.samples} timing requests got no answer within 100 ms`;
      expect(said, label).toContain(none);
      if (stage) expect(said, label).toContain(stage); // where they stopped, when that says more
      expect(t - start, label).toBe(DEFAULTS.recheckMs);
      expect(server.hits(), label).toBe(1 + 2 * DEFAULTS.samples);
      // the median is a request with no answer: no answer time, but how many had none
      expect(r.latencyMs, label).toBeNull();
      expect(r.timings, label).toBeNull();
      expect(r.timeouts, label).toEqual({ count, of: DEFAULTS.samples, limitMs: 100 });
      const report = formatReport([r], iso(0));
      expect(report, label).toContain(
        `answer time: no answer within 100 ms (${count} of ${DEFAULTS.samples} requests)`,
      );
      const md = summaryMarkdown([r], iso(0));
      expect(md, label).toContain('| no answer within 100 ms |');
      expect([said, report, md].join('\n'), label).not.toMatch(/Infinity|NaN/);
    }
  });

  it('is not slow when one timing request of three gets no answer in time, and says so', async () => {
    const s = await devSite();
    const server = await game((n) => (n === 2 ? { hang: true } : healthy()));
    const start = t;
    const r = await check(dev(server.ws, s.url), { timeoutMs: 100 });
    expect(r.problems).toEqual([]);
    expect(t).toBe(start); // the median answered in time: no second round
    expect(server.hits()).toBe(1 + DEFAULTS.samples);
    expect(r.latencyMs).toBeLessThan(100);
    expect(r.timeouts).toEqual({ count: 1, of: DEFAULTS.samples, limitMs: 100 });
    const one = `1 of ${DEFAULTS.samples}`;
    expect(r.notes.join('\n')).toContain(`${one} timing requests got no answer within 100 ms`);
    expect(formatReport([r], iso(0))).toContain(`${one} requests got no answer within 100 ms`);
    expect(summaryMarkdown([r], iso(0))).toContain(`ms (${one} timed out)`);
  });

  it('is not slow when only the first round gets no answer in time', async () => {
    const s = await devSite();
    const server = await game((n) => (n >= 2 && n <= 4 ? { hang: true } : healthy()));
    const start = t;
    const r = await check(dev(server.ws, s.url), { timeoutMs: 100 });
    expect(r.problems).toEqual([]);
    expect(t - start).toBe(DEFAULTS.recheckMs);
    expect(server.hits()).toBe(1 + 2 * DEFAULTS.samples);
    expect(r.latencyMs).toBeLessThan(100);
    expect(r.timeouts).toBeNull(); // the second round's requests all answered
    expect(r.notes.join('\n')).toContain(
      `3 of ${DEFAULTS.samples} timing requests got no answer within 100 ms at first`,
    );
    expect(formatReport([r], iso(0))).not.toMatch(/Infinity|NaN/);
  });
});

describe('a live-like target (no versions)', () => {
  it("falls back to the site's collision.json when its manifest names no world", async () => {
    const server = await game(() => healthy({ version: 'anything' }));
    const collision = { json: { format: 'FTCB', sha256: W } };
    // a 404 is final at once; a 200 that is not JSON is read again, up to siteTries times
    const cases: [Reply | undefined, number][] = [
      [undefined, 1],
      [{ text: '<html>' }, DEFAULTS.siteTries],
      [{ json: { version: 'x' } }, 1],
    ];
    for (const [reply, reads] of cases) {
      const files: Record<string, Reply> = { '/campus/hifi/collision.json': collision };
      if (reply) files['/server/manifest.json'] = reply;
      const s = await site(files);
      const r = await check(live(server.ws, s.url));
      const label = JSON.stringify(reply ?? 'no manifest');
      expect(r.problems, label).toEqual([]);
      expect(r.expected, label).toEqual({ version: null, world: W, source: 'collision' });
      expect(r.notes.join('\n'), label).toContain('collision.json');
      const read = (path: string) => s.seen.filter((q) => q.path === path);
      expect(read('/server/manifest.json'), label).toHaveLength(reads);
      expect(read('/campus/hifi/collision.json'), label).toHaveLength(1);
    }
  });

  it('fails a server that runs another world', async () => {
    const s = await site({ '/campus/hifi/collision.json': { json: { sha256: W } } });
    const server = await game(() => healthy({ world: W2 }));
    const r = await check(live(server.ws, s.url), { mismatchGraceMs: 60_000 });
    expect(kinds(r)).toEqual(['world']);
  });

  it('takes the world from a manifest without files', async () => {
    const s = await site({ '/server/manifest.json': { json: { world: W } } });
    const server = await game(() => healthy());
    const r = await check(live(server.ws, s.url));
    expect(r.problems).toEqual([]);
    expect(r.expected).toEqual({ version: null, world: W, source: 'manifest' });
  });

  it('is a site problem when the site serves neither', async () => {
    const server = await game(() => healthy());
    // collision.json is read again only when it answers 200 with something that is not JSON
    const cases: [Record<string, Reply>, number][] = [
      [{}, 1],
      [{ '/campus/hifi/collision.json': { json: { sha256: 'nope' } } }, 1],
      [{ '/campus/hifi/collision.json': { text: 'not JSON' } }, DEFAULTS.siteTries],
    ];
    for (const [files, reads] of cases) {
      const s = await site(files);
      const r = await check(live(server.ws, s.url));
      const label = JSON.stringify(files);
      expect(kinds(r), label).toEqual(['site']);
      expect(r.expected, label).toBeNull();
      const tries = s.seen.filter((q) => q.path === '/campus/hifi/collision.json');
      expect(tries, label).toHaveLength(reads);
    }
  });
});

describe('a dev-like target (versions)', () => {
  it('fails a version that stays different from the site', async () => {
    const s = await devSite('v2');
    const server = await game(() => healthy());
    const start = t;
    const r = await check(dev(server.ws, s.url));
    expect(kinds(r)).toEqual(['version']);
    // looked again every recheckMs, at the server and at the site, until the grace was over
    expect(t - start).toBeGreaterThanOrEqual(DEFAULTS.mismatchGraceMs - DEFAULTS.recheckMs);
    expect(t - start).toBeLessThanOrEqual(DEFAULTS.mismatchGraceMs);
    const looks = DEFAULTS.mismatchGraceMs / DEFAULTS.recheckMs - 1;
    expect(server.hits()).toBeGreaterThanOrEqual(1 + DEFAULTS.samples + looks);
    const reads = s.seen.filter((q) => q.path === '/server/manifest.json');
    expect(reads.length).toBeGreaterThanOrEqual(1 + looks);
  });

  it('passes when the server takes the new build before the grace ends', async () => {
    const s = await devSite('v2', W2);
    let says = { version: 'v1', world: W };
    const server = await game(() => healthy(says));
    const start = t;
    afterSleep = () => {
      if (t - start >= 60_000) says = { version: 'v2', world: W2 };
    };
    const r = await check(dev(server.ws, s.url));
    expect(r.problems).toEqual([]);
    expect(r.notes.join('\n')).toContain('matched after');
    expect(r.health?.version).toBe('v2'); // the last answer
    expect(t - start).toBe(60_000); // no longer than it took
  });

  it('reads the site again while it waits, for a build the site gets later', async () => {
    const files: Record<string, Reply> = { '/server/manifest.json': { json: manifest('v1') } };
    const s = await site(files);
    const server = await game(() => healthy({ version: 'v2' }));
    const start = t;
    afterSleep = () => {
      if (t - start >= 40_000) files['/server/manifest.json'] = { json: manifest('v2') };
    };
    const r = await check(dev(server.ws, s.url));
    expect(r.problems).toEqual([]);
    expect(r.expected).toEqual({ version: 'v2', world: W, source: 'manifest' });
    expect(r.notes.join('\n')).toContain('matched after');
  });

  it('fails a server that names no world', async () => {
    const s = await devSite();
    const server = await game(() => ({ json: { ok: true, version: 'v1' } }));
    const r = await check(dev(server.ws, s.url), { mismatchGraceMs: 60_000 });
    expect(kinds(r)).toEqual(['world']);
    expect(message(r, 'world')).toContain('no world');
  });
});

describe('the site', () => {
  it('is a site problem when it does not answer', async () => {
    const port = await closedPort();
    const server = await game(() => healthy());
    const r = await check(dev(server.ws, `http://127.0.0.1:${port}`));
    expect(kinds(r)).toEqual(['site']);
    expect(r.expected).toBeNull();
  });

  it('names the manifest when a dev site has none, or one that is not usable', async () => {
    const server = await game(() => healthy());
    const broken = manifest();
    broken.files = broken.files.slice(0, 2); // no collision.json
    const noWorld = { ...manifest(), world: undefined };
    // read once, but for a 200 that is not JSON, which is read again up to siteTries times
    const cases: [Reply | undefined, number][] = [
      [undefined, 1],
      [{ text: '<html>' }, DEFAULTS.siteTries],
      [{ json: broken }, 1],
      [{ json: noWorld }, 1],
    ];
    for (const [reply, reads] of cases) {
      const s = await site(reply ? { '/server/manifest.json': reply } : {});
      const start = t;
      const r = await check(dev(server.ws, s.url));
      const label = JSON.stringify(reply ?? 'no manifest');
      expect(kinds(r), label).toEqual(['site']);
      expect(message(r, 'site'), label).toContain('manifest');
      expect(
        s.seen.filter((q) => q.path === '/server/manifest.json'),
        label,
      ).toHaveLength(reads);
      expect(t - start, label).toBe((reads - 1) * DEFAULTS.retryMs);
    }
  });

  it('reads the site again after any answer but 200 or 404', async () => {
    const server = await game(() => healthy());
    let reads = 0;
    const busy = await serve((path) => {
      if (path !== '/server/manifest.json') return undefined;
      reads += 1;
      return reads === 1 ? { status: 429, json: { message: 'slow down' } } : { json: manifest() };
    });
    const start = t;
    const r = await check(dev(server.ws, busy.url));
    expect(r.problems).toEqual([]);
    expect(r.expected).toEqual({ version: 'v1', world: W, source: 'manifest' });
    expect(reads).toBe(2);
    expect(t - start).toBe(DEFAULTS.retryMs);

    const files = { '/server/manifest.json': { status: 403, json: { message: 'Forbidden' } } };
    const forbidden = await site(files);
    const denied = await check(dev(server.ws, forbidden.url));
    expect(kinds(denied)).toEqual(['site']);
    expect(message(denied, 'site')).toContain('403');
    const tries = forbidden.seen.filter((q) => q.path === '/server/manifest.json');
    expect(tries).toHaveLength(DEFAULTS.siteTries);
  });

  it('tries a site that answers 5xx three times', async () => {
    const server = await game(() => healthy());
    const s = await site({ '/server/manifest.json': { status: 502, text: 'bad gateway' } });
    const start = t;
    const r = await check(dev(server.ws, s.url));
    expect(kinds(r)).toEqual(['site']);
    expect(s.seen.filter((q) => q.path === '/server/manifest.json')).toHaveLength(3);
    expect(t - start).toBe(2 * DEFAULTS.retryMs);
  });

  it('reads a site over plain http only on this machine', async () => {
    const server = await game(() => healthy());
    const s = await devSite();
    // 0.0.0.0 reaches the same stand-in, but is not 127.0.0.1 or localhost
    const r = await check(dev(server.ws, `http://0.0.0.0:${s.port}`));
    expect(kinds(r)).toEqual(['site']);
    const local = await withLookup('localhost', '127.0.0.1', 0, () =>
      check(dev(server.ws, `http://localhost:${s.port}`)),
    );
    expect(local.problems).toEqual([]);
  });

  it('rejects a server address it cannot check', async () => {
    const s = await devSite();
    await expect(check(dev('ftp://127.0.0.1:1', s.url))).rejects.toThrow();
  });
});

describe('a server with a certificate', () => {
  let pem: { key: string; cert: string } | null = null;
  let dir = '';

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'ft-watch-cert-'));
    const [key, cert] = [join(dir, 'key.pem'), join(dir, 'cert.pem')];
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
          key,
          '-out',
          cert,
          '-days',
          '10',
          '-subj',
          '/CN=127.0.0.1',
          '-addext',
          'subjectAltName=IP:127.0.0.1',
        ],
        { stdio: 'ignore' },
      );
      pem = { key: readFileSync(key, 'utf8'), cert: readFileSync(cert, 'utf8') };
    } catch {
      pem = null;
    }
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('reports the days left, as a warning or (with certFail) a problem', async (ctx) => {
    if (!pem) ctx.skip('no openssl');
    const server = await game(() => healthy(), pem);
    const s = await devSite();
    const target = dev(server.ws, s.url);
    const warned = await check(target, { ca: pem.cert });
    expect(warned.cert?.daysLeft).toBeGreaterThanOrEqual(8);
    expect(warned.cert?.daysLeft).toBeLessThanOrEqual(10);
    const validTo = warned.cert?.validTo ?? '';
    expect(new Date(validTo).toISOString()).toBe(validTo);
    expect(warned.problems).toEqual([]);
    expect(warned.ok).toBe(true);
    expect(warned.warnings.map((w) => w.kind)).toEqual(['cert']);

    const failed = await check(target, { ca: pem.cert, certFail: true });
    expect(kinds(failed)).toEqual(['cert']);
    expect(failed.ok).toBe(false);

    const quiet = await check(target, { ca: pem.cert, certDays: 5, certFail: true });
    expect(quiet.problems).toEqual([]);
    expect(quiet.warnings).toEqual([]);
    expect(quiet.cert?.daysLeft).toBeGreaterThanOrEqual(8);

    t += 5 * 86_400_000; // the days left count from opts.now()
    const later = await check(target, { ca: pem.cert });
    expect(later.cert).toEqual({ validTo, daysLeft: (warned.cert?.daysLeft ?? 0) - 5 });
  });

  it('is down with "TLS" when the certificate is not trusted', async (ctx) => {
    if (!pem) ctx.skip('no openssl');
    const server = await game(() => healthy(), pem);
    const s = await devSite();
    const r = await check(dev(server.ws, s.url), { downGraceMs: 30_000 });
    expect(kinds(r)).toEqual(['down']);
    expect(message(r, 'down')).toContain('TLS');
    expect(r.cert).toBeNull();
  });

  it('reads an https site, trusting opts.ca there too', async (ctx) => {
    if (!pem) ctx.skip('no openssl');
    const server = await game(() => healthy());
    const route = (path: string) =>
      path === '/server/manifest.json' ? { json: manifest() } : undefined;
    const s = await serve(route, pem);
    const r = await check(dev(server.ws, s.url), { ca: pem.cert });
    expect(r.problems).toEqual([]);
    expect(r.expected).toEqual({ version: 'v1', world: W, source: 'manifest' });
    const untrusted = await check(dev(server.ws, s.url));
    expect(kinds(untrusted)).toEqual(['site']);
  });

  it('takes the trusted certificate from io.ca on the command line', async (ctx) => {
    if (!pem) ctx.skip('no openssl');
    const server = await game(() => healthy(), pem);
    const s = await devSite();
    const args = ['--server', server.ws, '--site', s.url, '--versions', '--name', 'tls', '--json'];
    const warned = await run(args, { ca: pem.cert });
    expect(warned.code, warned.err).toBe(0); // a warning alone passes
    expect(warned.json().results[0].warnings.map((w: Item) => w.kind)).toEqual(['cert']);
    expect((await run([...args, '--cert-fail'], { ca: pem.cert })).code).toBe(1);
    expect((await run([...args, '--cert-fail', '--cert-days', '5'], { ca: pem.cert })).code).toBe(
      0,
    );
    const text = args.filter((a) => a !== '--json');
    const actions = await run(text, { ca: pem.cert, env: { GITHUB_ACTIONS: 'true' } });
    expect(actions.code).toBe(0);
    expect(actions.lines.some((line) => line.startsWith('::warning title=tls cert::'))).toBe(true);
    expect(actions.lines.filter((line) => line.startsWith('::error'))).toEqual([]);
  });
});

// --- main in-process ------------------------------------------------------------------------------

/** main() with a fake clock, an empty environment unless ENV says otherwise, and its output kept. */
async function run(argv: string[], io: Record<string, unknown> = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const code: number = await main(argv, {
    env: {},
    log: (line: string) => out.push(String(line)),
    err: (line: string) => err.push(String(line)),
    sleep,
    now,
    ...io,
  });
  const text = out.join('\n');
  return {
    code,
    out: text,
    err: err.join('\n'),
    lines: text.split('\n'),
    json: () => JSON.parse(text),
  };
}

/** Short waits: the command line really waits them; main() in-process only moves the fake clock. */
const SHORT = [
  ...['--down-grace-s', '0.3', '--retry-s', '0.1', '--mismatch-grace-s', '0.3'],
  ...['--recheck-s', '0.1', '--timeout-ms', '500'],
];

describe('main', () => {
  it('prints a report, and no workflow commands outside GitHub Actions', async () => {
    const server = await game(() => healthy());
    const s = await devSite();
    const ok = await run(['--server', server.ws, '--site', s.url, '--versions', '--name', 'dev']);
    expect(ok.code, ok.err).toBe(0);
    expect(ok.lines[0]).toMatch(/^server watch \S/);
    expect(ok.lines).toContain('dev: ok');

    const port = await closedPort();
    const target = ['--server', `ws://127.0.0.1:${port}`, '--site', s.url, ...SHORT];
    const failed = await run([...target, '--versions', '--name', 'dev']);
    expect(failed.code).toBe(1);
    expect(failed.lines).toContain('dev: FAIL down');
    expect(failed.lines[failed.lines.indexOf('dev: FAIL down') + 1]).toMatch(/^\s+\S/); // details
    expect(failed.lines.filter((line) => line.startsWith('::'))).toEqual([]);
    const named = await run([...target, '--name', 'my-server']);
    expect(named.lines).toContain('my-server: FAIL down');
    expect((await run(target)).lines).toContain('server: FAIL down');

    const summary = join(tempDir(), 'summary.md');
    const json = await run([...target, '--name', 'dev', '--json'], {
      env: { GITHUB_STEP_SUMMARY: summary },
    });
    expect(json.json().results[0].name).toBe('dev');
    expect(readFileSync(summary, 'utf8')).toMatch(/\|.*dev.*\|/);
  });

  it('waits as long as the flags say, in seconds', async () => {
    const s = await devSite();
    const port = await closedPort();
    let start = t;
    const down = await run(['--server', `ws://127.0.0.1:${port}`, '--site', s.url, ...SHORT]);
    expect(down.code).toBe(1);
    expect(t - start).toBe(300); // --down-grace-s 0.3

    const old = await game(() => healthy({ version: 'v0' }));
    start = t;
    const differs = await run(['--server', old.ws, '--site', s.url, '--versions', ...SHORT]);
    expect(differs.lines).toContain('server: FAIL version');
    expect(t - start).toBe(300); // --mismatch-grace-s 0.3

    const hangs = await game(() => ({ hang: true }));
    const began = Date.now();
    const quiet = await run([
      ...['--server', hangs.ws, '--site', s.url, '--down-grace-s', '0', '--timeout-ms', '100'],
      '--json',
    ]);
    expect(quiet.json().results[0].problems[0].message).toContain('no answer within 100 ms');
    expect(Date.now() - began).toBeLessThan(5000);

    const slow = await game(() => ({ ...healthy(), delayMs: 60 }));
    const timed = await run(['--server', slow.ws, '--site', s.url, '--slow-ms', '20', ...SHORT]);
    expect(timed.lines).toContain('server: FAIL slow');
  });

  it('exits 2 when it cannot check', async () => {
    const s = await devSite();
    const bad = await run(['--server', 'ws://127.0.0.1:1']);
    expect(bad.code).toBe(2);
    expect(bad.err).not.toBe('');
    expect(bad.lines.filter((line) => line.startsWith('::'))).toEqual([]); // not in Actions
    expect((await run(['--server', 'nonsense', '--site', s.url])).code).toBe(2);
    expect(
      (await run(['--server', 'ws://127.0.0.1:1', '--site', s.url, '--slow-ms', 'x'])).code,
    ).toBe(2);
    expect(
      (await run(['--server', 'ws://127.0.0.1:1', '--site', s.url, '--name', 'Dev'])).code,
    ).toBe(2);
  });

  it('says why it could not check in an annotation and the step summary, in Actions', async () => {
    const s = await devSite();
    const summary = join(tempDir(), 'summary.md');
    writeFileSync(summary, 'before\n');
    const env = { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary };
    const local = ['--server', 'ws://127.0.0.1:1', '--site', s.url];
    for (const args of [
      ['--server', 'ws://127.0.0.1:1'],
      [...local, '--issues'],
      [...local, '--issues', '--json'], // no JSON then: nothing was checked
    ]) {
      const label = args.join(' ');
      const size = readFileSync(summary, 'utf8').length;
      const r = await run(args, { env });
      expect(r.code, label).toBe(2);
      const why = /^error: (\S.*)$/m.exec(r.err)?.[1] ?? '';
      expect(why, label).not.toBe('');
      // stdout is the one annotation, saying what stderr says
      expect(r.lines, label).toEqual([`::error title=server-watch::${why}`]);
      const md = readFileSync(summary, 'utf8');
      expect(md.startsWith('before\n'), label).toBe(true);
      expect(md.slice(size), label).toContain(`could not check: ${why}`);
    }
  });

  it('prints what a server says without control characters', async () => {
    const s = await devSite();
    const says = { version: 'x\r\n::stop-commands::zz\u001b[2J', node: '24\n::stop-commands::yy' };
    const server = await game(() => healthy(says));
    const args = ['--server', server.ws, '--site', s.url, '--name', 'dev'];
    const env = { GITHUB_ACTIONS: 'true' };
    const passed = await run(args, { env }); // the version is only shown
    const failed = await run([...args, '--versions', ...SHORT], { env }); // and in the problem
    expect(passed.code, passed.err).toBe(0);
    expect(failed.code).toBe(1);
    expect(failed.lines).toContain('dev: FAIL version');
    const control = (text: string) => [...text].some((c) => c < ' ' || c === '\u007f');
    for (const r of [passed, failed]) {
      expect(r.out).toContain('stop-commands::zz'); // shown, made harmless
      for (const line of r.lines) {
        expect(control(line), JSON.stringify(line)).toBe(false);
        // the runner takes a line for a workflow command after leading white space too
        if (line.trimStart().startsWith('::')) expect(line).toMatch(/^::(error|warning) title=/);
      }
    }
  });

  it('formats results', () => {
    const base: Result = {
      name: 'dev',
      server: 'ws://127.0.0.1:1',
      healthUrl: 'http://127.0.0.1:1/healthz',
      site: 'http://127.0.0.1:2',
      versions: true,
      ok: true,
      problems: [],
      warnings: [],
      notes: [],
      health: { ok: true, version: 'v1', world: W },
      latencyMs: 12,
      timings: { dns: 0, connect: 1, tls: 0, wait: 10, total: 12 },
      expected: { version: 'v1', world: W, source: 'manifest' },
      cert: null,
    };
    const odd = 'half of it: 50% gone\r\nthen this';
    const results: Result[] = [
      { ...base, name: 'live', versions: false },
      {
        ...base,
        ok: false,
        problems: [
          { kind: 'cert', message: 'expires in 3 days' },
          { kind: 'site', message: 'the site answered 500' },
          { kind: 'slow', message: odd },
        ],
        warnings: [],
      },
      {
        ...base,
        name: 'other',
        ok: false,
        problems: [
          { kind: 'version', message: 'v2, not v1' },
          { kind: 'world', message: 'another world' },
        ],
        warnings: [{ kind: 'cert', message: '9 days left' }],
      },
    ];
    const at = '2026-12-06T07:00:00.000Z';
    const lines = formatReport(results, at).split('\n');
    expect(lines[0]).toBe(`server watch ${at}`);
    expect(lines).toContain('live: ok');
    expect(lines).toContain('dev: FAIL slow, site, cert');
    expect(lines).toContain('other: FAIL world, version');
    for (const line of lines.slice(1).filter((l) => !/^\S+: (ok|FAIL .+)$/.test(l))) {
      expect(line).toMatch(/^\s+\S/); // details are indented
    }
    const downFirst: Result = {
      ...base,
      problems: [
        { kind: 'site', message: 's' },
        { kind: 'down', message: 'd' },
      ],
    };
    expect(formatReport([downFirst], at).split('\n')).toContain('dev: FAIL down, site');

    const notes: string[] = annotations(results);
    expect(notes).toContain('::error title=dev slow::half of it: 50%25 gone%0D%0Athen this');
    expect(notes).toContain('::error title=other world::another world');
    expect(notes).toContain('::warning title=other cert::9 days left');
    expect(notes.filter((n) => n.includes('title=live'))).toEqual([]);
    const odder = { ...base, name: 'a:b,c%', problems: [{ kind: 'down', message: 'x' }] };
    expect(annotations([odder])).toEqual(['::error title=a%3Ab%2Cc%25 down::x']);

    const md: string = summaryMarkdown(results, at);
    expect(md).toContain('|');
    for (const name of ['live', 'dev', 'other']) expect(md).toContain(name);
    expect(USAGE).toContain('Usage');
  });
});

// --- GitHub issues -----------------------------------------------------------------------------

type Issue = {
  number: number;
  title: string;
  body: string;
  state?: string;
  closed_at?: string | null;
  created_at?: string;
  pull_request?: unknown;
  user?: { login: string; type: string };
  author_association?: string;
};
type ApiCall = Seen & { headers: http.IncomingHttpHeaders; body: Record<string, unknown> | null };

/** Who opens the watch's issues: the workflow's token. */
const BOT = { login: 'github-actions[bot]', type: 'Bot' };
const STRANGER = { user: { login: 'someone-else', type: 'User' }, author_association: 'NONE' };
const marker = (target: string, k: string) => `<!-- server-watch target=${target} kinds=${k} -->`;
const issue = (number: number, target: string, k: string, over: Partial<Issue> = {}): Issue => ({
  number,
  title: `[server-watch] ${target}: ${k}`,
  body: `${marker(target, k)}\nsomething was wrong`,
  state: 'open',
  user: BOT,
  author_association: 'NONE',
  ...over,
});
/** What GitHub might answer, with a 2xx, for a list. */
const NOT_A_LIST = { message: 'not a list' } as unknown as Issue[];

/** A GitHub API for repository o/r that keeps every call, in order. */
async function fakeGitHub() {
  const api = {
    url: '',
    calls: [] as ApiCall[],
    open: [[]] as Issue[][], // pages
    closed: [] as Issue[],
    createStatus: [] as number[],
    patchStatus: [] as number[],
    commentStatus: [] as number[],
    failAll: 0,
  };
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      raw += chunk.toString();
    });
    req.on('end', () => {
      const url = new URL(req.url ?? '/', 'http://x');
      let body: Record<string, unknown> | null = null;
      try {
        body = raw ? JSON.parse(raw) : null;
      } catch {
        body = null;
      }
      const method = req.method ?? '';
      api.calls.push({
        method,
        path: url.pathname,
        query: url.searchParams,
        headers: req.headers,
        body,
      });
      const send = (status: number, json: unknown, headers: Record<string, string> = {}) =>
        res
          .writeHead(status, { 'content-type': 'application/json', ...headers })
          .end(JSON.stringify(json));
      if (api.failAll) return send(api.failAll, { message: 'Server Error' });
      const one = /^\/repos\/o\/r\/issues\/(\d+)(\/comments)?$/.exec(url.pathname);
      if (url.pathname === '/repos/o/r/issues' && method === 'GET') {
        if (url.searchParams.get('state') === 'closed') return send(200, api.closed);
        const page = Number(url.searchParams.get('page') ?? '1');
        const next =
          page < api.open.length
            ? {
                link: `<${api.url}/repos/o/r/issues?state=open&per_page=100&page=${page + 1}>; rel="next"`,
              }
            : {};
        return send(200, api.open[page - 1] ?? [], next);
      }
      if (url.pathname === '/repos/o/r/issues' && method === 'POST') {
        const status = api.createStatus.shift() ?? 201;
        if (status !== 201) return send(status, { message: 'Validation Failed' });
        return send(201, { number: 42, state: 'open', user: BOT, ...body });
      }
      if (one?.[2] && method === 'POST') {
        const status = api.commentStatus.shift() ?? 201;
        if (status !== 201) return send(status, { message: 'Server Error' });
        return send(201, { id: 1, ...body });
      }
      if (one && method === 'PATCH') {
        const status = api.patchStatus.shift() ?? 200;
        if (status !== 200) return send(status, { message: 'Server Error' });
        return send(200, { number: Number(one[1]), ...body });
      }
      return send(404, { message: 'Not Found' });
    });
  });
  const port = await listen(server);
  api.url = `http://127.0.0.1:${port}`;
  return api;
}

describe('issues', () => {
  let api: Awaited<ReturnType<typeof fakeGitHub>>;
  let healthyArgs: string[] = [];
  let failingArgs: string[] = []; // a version that stays different from the site's

  beforeEach(async () => {
    api = await fakeGitHub();
    const s = await devSite();
    const good = await game(() => healthy());
    const old = await game(() => healthy({ version: 'v0' }));
    const flags = ['--versions', '--name', 'dev', '--json', '--issues', '--assignee', 'someone'];
    healthyArgs = ['--server', good.ws, '--site', s.url, ...flags, ...SHORT];
    failingArgs = ['--server', old.ws, '--site', s.url, ...flags, ...SHORT];
  });

  const env = (over: Record<string, string> = {}) => ({
    GITHUB_TOKEN: 'test-token',
    GITHUB_REPOSITORY: 'o/r',
    GITHUB_API_URL: api.url,
    ...over,
  });
  const calls = (method: string, path: string) =>
    api.calls.filter((c) => c.method === method && c.path === path);
  const writes = () => api.calls.filter((c) => c.method !== 'GET');
  /** Where the first METHOD PATH call came, among all the calls. */
  const at = (method: string, path: string) =>
    api.calls.findIndex((c) => c.method === method && c.path === path);

  it('opens one for a new failure', async () => {
    const r = await run(failingArgs, { env: env() });
    expect(r.code, r.err).toBe(1);
    const report = r.json();
    expect(report.ok).toBe(false);
    expect(report.issues[0]).toMatchObject({ target: 'dev', action: 'opened', number: 42 });
    expect(api.calls[0]).toMatchObject({ method: 'GET', path: '/repos/o/r/issues' });
    expect(api.calls[0].query.get('state')).toBe('open');
    const created = calls('POST', '/repos/o/r/issues');
    expect(created).toHaveLength(1);
    const body = created[0].body ?? {};
    expect(body.title).toBe('[server-watch] dev: version');
    expect(String(body.body).startsWith(marker('dev', 'version'))).toBe(true);
    expect(body.body).toContain('cc @someone');
    expect(body.body).toContain(report.results[0].problems[0].message);
    expect(body.body).toContain('nothing fails or warns');
    expect(body.assignees).toEqual(['someone']);
    for (const call of api.calls) {
      expect(call.headers.authorization).toBe('Bearer test-token');
      expect(call.headers.accept).toBe('application/vnd.github+json');
      expect(call.headers['x-github-api-version']).toBe('2022-11-28');
    }
    expect(`${r.out}\n${r.err}`).not.toContain('test-token');
  });

  it('leaves an open issue with the same kinds alone, even on a later page', async () => {
    const others = Array.from({ length: 100 }, (_, i) => ({
      number: 1000 + i,
      title: 'unrelated',
      body: 'no marker here',
    }));
    api.open = [others, [issue(7, 'dev', 'version')]];
    const r = await run(failingArgs, { env: env() });
    expect(r.code).toBe(1);
    expect(r.json().issues[0]).toMatchObject({ target: 'dev', action: 'unchanged', number: 7 });
    expect(writes()).toEqual([]);
  });

  it('updates an open issue whose kinds changed', async () => {
    api.open = [[issue(7, 'dev', 'down')]];
    const r = await run(failingArgs, { env: env() });
    expect(r.json().issues[0]).toMatchObject({ target: 'dev', action: 'updated', number: 7 });
    expect(calls('POST', '/repos/o/r/issues/7/comments')).toHaveLength(1);
    const patch = calls('PATCH', '/repos/o/r/issues/7');
    expect(patch).toHaveLength(1);
    expect(patch[0].body?.body).toContain(marker('dev', 'version'));
    expect(patch[0].body?.title).toBe('[server-watch] dev: version');
    expect(calls('POST', '/repos/o/r/issues')).toEqual([]);
    expect(at('PATCH', '/repos/o/r/issues/7')).toBeLessThan(
      at('POST', '/repos/o/r/issues/7/comments'),
    );
  });

  it('closes the open issue once the server is healthy', async () => {
    api.open = [[issue(7, 'dev', 'version')]];
    const r = await run(healthyArgs, { env: env() });
    expect(r.code, r.err).toBe(0);
    expect(r.json().issues[0]).toMatchObject({ target: 'dev', action: 'closed', number: 7 });
    const comments = calls('POST', '/repos/o/r/issues/7/comments');
    expect(comments).toHaveLength(1);
    expect(comments[0].body?.body).toContain('nothing fails or warns');
    const patch = calls('PATCH', '/repos/o/r/issues/7');
    expect(patch).toHaveLength(1);
    expect(patch[0].body).toMatchObject({ state: 'closed', state_reason: 'completed' });
    expect(at('PATCH', '/repos/o/r/issues/7')).toBeLessThan(
      at('POST', '/repos/o/r/issues/7/comments'),
    );
  });

  it('only looks when the server is healthy and nothing is open', async () => {
    const r = await run(healthyArgs, { env: env({ GITHUB_TOKEN: '', GH_TOKEN: 'gh-token' }) });
    expect(r.code, r.err).toBe(0);
    expect(r.json().issues[0]).toMatchObject({ target: 'dev', action: 'none' });
    expect(api.calls).toHaveLength(1);
    expect(api.calls[0].headers.authorization).toBe('Bearer gh-token');
  });

  it('reopens an issue closed within two hours, and opens a new one after that', async () => {
    api.closed = [issue(5, 'dev', 'down', { state: 'closed', closed_at: iso(-30 * 60_000) })];
    const r = await run(failingArgs, { env: env() });
    expect(r.json().issues[0]).toMatchObject({ target: 'dev', action: 'reopened', number: 5 });
    const patch = calls('PATCH', '/repos/o/r/issues/5');
    expect(patch).toHaveLength(1);
    expect(patch[0].body).toMatchObject({ state: 'open' });
    expect(patch[0].body?.body).toContain(marker('dev', 'version'));
    const comments = calls('POST', '/repos/o/r/issues/5/comments');
    expect(comments).toHaveLength(1);
    expect(comments[0].body?.body).toContain('Failing or warning again: version');
    expect(calls('POST', '/repos/o/r/issues')).toEqual([]);
    expect(at('PATCH', '/repos/o/r/issues/5')).toBeLessThan(
      at('POST', '/repos/o/r/issues/5/comments'),
    );
    const lookups = api.calls.filter((c) => c.query.get('state') === 'closed');
    expect(lookups).toHaveLength(1);
    const since = lookups[0].query.get('since') ?? '';
    expect(since).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/); // no milliseconds
    expect(Math.abs(Date.parse(since) - (t - DEFAULTS.reopenWithinMs))).toBeLessThan(1000);

    api.calls = [];
    api.closed = [
      issue(5, 'dev', 'version', { state: 'closed', closed_at: iso(-3 * 3_600_000) }),
      issue(6, 'live', 'version', { state: 'closed', closed_at: iso(-10 * 60_000) }),
    ];
    const later = await run(failingArgs, { env: env() });
    expect(later.json().issues[0]).toMatchObject({ target: 'dev', action: 'opened', number: 42 });
    expect(calls('POST', '/repos/o/r/issues')).toHaveLength(1);
    expect(api.calls.filter((c) => c.method === 'PATCH')).toEqual([]);
  });

  it('skips pull requests that carry a marker', async () => {
    api.open = [[issue(8, 'dev', 'version', { pull_request: { url: 'x' } })]];
    const r = await run(failingArgs, { env: env() });
    expect(r.json().issues[0]).toMatchObject({ target: 'dev', action: 'opened' });
    expect(calls('POST', '/repos/o/r/issues')).toHaveLength(1);
    expect(api.calls.filter((c) => c.path.startsWith('/repos/o/r/issues/8'))).toEqual([]);
  });

  it('opens it without assignees when GitHub refuses them', async () => {
    api.createStatus = [422];
    const r = await run(failingArgs, { env: env() });
    expect(r.json().issues[0]).toMatchObject({ target: 'dev', action: 'opened' });
    const created = calls('POST', '/repos/o/r/issues');
    expect(created).toHaveLength(2);
    expect(created[0].body?.assignees).toEqual(['someone']);
    expect(created[1].body?.assignees ?? []).toEqual([]);
  });

  it('assigns and mentions each comma-separated login', async () => {
    const args = failingArgs.map((a) => (a === 'someone' ? 'someone,other' : a));
    const r = await run(args, { env: env() });
    expect(r.code, r.err).toBe(1);
    const body = calls('POST', '/repos/o/r/issues')[0]?.body ?? {};
    expect(body.assignees).toEqual(['someone', 'other']);
    expect(body.body).toContain('cc @someone');
    expect(body.body).toContain('cc @other');
  });

  it('warns about a failing API without changing the exit code or showing the token', async () => {
    api.failAll = 500;
    const r = await run(healthyArgs, { env: env() });
    expect(r.code).toBe(0);
    expect(r.err).toContain('warning: issues: ');
    expect(r.json().ok).toBe(true);
    expect(`${r.out}\n${r.err}`).not.toContain('test-token');

    const failing = await run(failingArgs, { env: env() });
    expect(failing.code).toBe(1);

    const text = healthyArgs.filter((a) => a !== '--json');
    const actions = await run(text, { env: env({ GITHUB_ACTIONS: 'true' }) });
    expect(actions.code).toBe(0);
    expect(actions.lines.some((line) => line.startsWith('::warning title=issues::'))).toBe(true);
    expect(`${actions.out}\n${actions.err}`).not.toContain('test-token');
  });

  it('prints a line per issue action in the text report', async () => {
    const r = await run(
      failingArgs.filter((a) => a !== '--json'),
      { env: env() },
    );
    const said = (line: string) => line.includes('#42') && line.includes('opened');
    expect(r.lines.some((line) => said(line) && line.includes('dev'))).toBe(true);
  });

  it('exits 2 without a token or a repository', async () => {
    const noToken = await run(failingArgs, { env: env({ GITHUB_TOKEN: '' }) });
    expect(noToken.code).toBe(2);
    expect(noToken.err).not.toBe('');
    const noRepo = await run(failingArgs, { env: env({ GITHUB_REPOSITORY: '' }) });
    expect(noRepo.code).toBe(2);
    expect(api.calls).toEqual([]);
  });

  it('syncIssues returns the actions and the errors', async () => {
    const result = { name: 'dev', ok: true, problems: [], warnings: [] };
    const opts = { env: env(), now, assignees: [], timeoutMs: 2000, checkedAt: iso(0) };
    const done = await syncIssues([result], opts);
    expect(done.errors).toEqual([]);
    expect(done.issues[0]).toMatchObject({ target: 'dev', action: 'none' });
    api.failAll = 500;
    const failed = await syncIssues([result], opts);
    expect(failed.errors.length).toBeGreaterThan(0);
    expect(failed.errors.join('\n')).not.toContain('test-token');
  });

  /** A result as checkTarget gives one, with these problems and warnings. */
  const result = (name: string, problems: Item[] = [], warnings: Item[] = []): Result => ({
    name,
    server: 'ws://127.0.0.1:1',
    healthUrl: 'http://127.0.0.1:1/healthz',
    site: 'http://127.0.0.1:2',
    versions: true,
    ok: problems.length === 0,
    problems,
    warnings,
    notes: [],
    health: null,
    latencyMs: null,
    timings: null,
    expected: null,
    cert: null,
  });
  const sync = (results: Result[], assignees: string[] = []) =>
    syncIssues(results, { env: env(), now, assignees, timeoutMs: 2000, checkedAt: iso(0) });
  const down = { kind: 'down', message: 'it does not answer' };

  it('keys an issue to the sorted kinds of the problems and the warnings', async () => {
    const r = result(
      'dev',
      [
        { kind: 'world', message: 'the world differs' },
        { kind: 'version', message: 'v2, not v1' },
        { kind: 'version', message: 'still v2' },
      ],
      [{ kind: 'cert', message: '9 days left' }],
    );
    const done = await sync([r]);
    expect(done.errors).toEqual([]);
    expect(done.issues).toEqual([{ target: 'dev', action: 'opened', number: 42 }]);
    const body = calls('POST', '/repos/o/r/issues')[0]?.body ?? {};
    expect(String(body.body).startsWith(marker('dev', 'cert,version,world'))).toBe(true);
    for (const text of ['the world differs', 'v2, not v1', 'still v2', '9 days left']) {
      expect(body.body).toContain(text);
    }
    expect(String(body.title).startsWith('[server-watch] dev: ')).toBe(true);
    for (const kind of ['cert', 'version', 'world']) expect(body.title).toContain(kind);

    api.open = [[issue(42, 'dev', 'cert,version,world')]];
    api.calls = [];
    const again = await sync([r]);
    expect(again.issues[0]).toMatchObject({ target: 'dev', action: 'unchanged', number: 42 });
    expect(writes()).toEqual([]);
  });

  it('opens one for a warning alone', async () => {
    const done = await sync([result('dev', [], [{ kind: 'cert', message: '9 days left' }])]);
    expect(done.issues[0]).toMatchObject({ target: 'dev', action: 'opened' });
    const body = calls('POST', '/repos/o/r/issues')[0]?.body ?? {};
    expect(String(body.body).startsWith(marker('dev', 'cert'))).toBe(true);
  });

  it('looks for closed issues once a run, however many servers need it', async () => {
    const done = await sync([result('dev', [down]), result('live', [down])]);
    const actions = Object.fromEntries(done.issues.map((i) => [i.target, i.action]));
    expect(actions).toEqual({ dev: 'opened', live: 'opened' });
    expect(api.calls.filter((c) => c.query.get('state') === 'closed')).toHaveLength(1);
    expect(calls('POST', '/repos/o/r/issues')).toHaveLength(2);
  });

  it('reads five pages of open issues at most, and says when there were more', async () => {
    api.open = Array.from({ length: 7 }, () => []);
    const cut = await sync([result('dev')]);
    expect(api.calls.filter((c) => c.query.get('state') === 'open')).toHaveLength(5);
    expect(cut.errors).toHaveLength(1);
    expect(cut.errors[0]).toContain('more than 5 pages');
    expect(cut.issues[0]).toMatchObject({ target: 'dev', action: 'none' });

    api.calls = [];
    api.open = Array.from({ length: 5 }, () => []);
    const all = await sync([result('dev')]);
    expect(api.calls.filter((c) => c.query.get('state') === 'open')).toHaveLength(5);
    expect(all.errors).toEqual([]);
  });

  it('honours only issues that the bot or a member of the repository opened', async () => {
    const version = { kind: 'version', message: 'v2, not v1' };
    const strangers = (association: string) => ({ ...STRANGER, author_association: association });
    for (const association of ['NONE', 'CONTRIBUTOR']) {
      const theirs = strangers(association);
      // the same kinds, other kinds, and a server that is healthy again: none of them touch #7
      for (const [label, open, problems, action] of [
        ['same kinds', 'version', [version], 'opened'],
        ['other kinds', 'down', [version], 'opened'],
        ['healthy', 'version', [], 'none'],
      ] as const) {
        api.calls = [];
        api.open = [[issue(7, 'dev', open, theirs)]];
        api.closed = [];
        const done = await sync([result('dev', [...problems])]);
        expect(done.issues[0], `${association} ${label}`).toMatchObject({ target: 'dev', action });
        expect(api.calls.filter((c) => c.path.startsWith('/repos/o/r/issues/7'))).toEqual([]);
        expect(calls('POST', '/repos/o/r/issues')).toHaveLength(action === 'opened' ? 1 : 0);
      }
      // nor is one of theirs reopened
      api.calls = [];
      api.open = [[]];
      api.closed = [
        issue(5, 'dev', 'down', { ...theirs, state: 'closed', closed_at: iso(-30 * 60_000) }),
      ];
      const done = await sync([result('dev', [version])]);
      expect(done.issues[0]).toMatchObject({ target: 'dev', action: 'opened', number: 42 });
      expect(api.calls.filter((c) => c.path.startsWith('/repos/o/r/issues/5'))).toEqual([]);
    }

    for (const association of ['OWNER', 'MEMBER', 'COLLABORATOR']) {
      const member = { user: { login: 'a-member', type: 'User' }, author_association: association };
      api.calls = [];
      api.open = [[issue(7, 'dev', 'version', member)]];
      api.closed = [];
      const kept = await sync([result('dev', [version])]);
      expect(kept.issues[0], association).toMatchObject({ action: 'unchanged', number: 7 });
      expect(writes()).toEqual([]);

      api.open = [[]];
      api.closed = [
        issue(5, 'dev', 'down', { ...member, state: 'closed', closed_at: iso(-30 * 60_000) }),
      ];
      const back = await sync([result('dev', [version])]);
      expect(back.issues[0], association).toMatchObject({ action: 'reopened', number: 5 });
    }
  });

  it('uses the newest of two open issues for one server, and names the other', async () => {
    const older = issue(7, 'dev', 'down', { created_at: iso(-2 * 86_400_000) });
    const newer = issue(9, 'dev', 'down', { created_at: iso(-86_400_000) });
    for (const page of [
      [newer, older],
      [older, newer],
    ]) {
      api.calls = [];
      api.open = [page];
      const done = await sync([result('dev', [down])]);
      const order = page.map((i) => i.number).join(', ');
      expect(done.issues[0], order).toMatchObject({
        target: 'dev',
        action: 'unchanged',
        number: 9,
      });
      expect(done.errors, order).toHaveLength(1);
      expect(done.errors[0], order).toContain('using #9, not #7'); // and names the one left alone
      expect(writes(), order).toEqual([]);
    }
  });

  it('fails every server when the open issues are not a list, but not when closed ones are not', async () => {
    for (const pages of [[NOT_A_LIST], [[], NOT_A_LIST]]) {
      api.calls = [];
      api.open = pages;
      const done = await sync([result('dev', [down]), result('live')]);
      expect(done.issues.map((i) => [i.target, i.action])).toEqual([
        ['dev', 'failed'],
        ['live', 'failed'],
      ]);
      expect(done.errors.join('\n')).toContain('not a list');
      expect(writes()).toEqual([]);
    }

    api.calls = [];
    api.open = [[]];
    api.closed = NOT_A_LIST;
    const opened = await sync([result('dev', [down])]);
    expect(opened.issues[0]).toMatchObject({ target: 'dev', action: 'opened', number: 42 });
    expect(calls('POST', '/repos/o/r/issues')).toHaveLength(1);
    expect(opened.errors).toHaveLength(1);
    expect(opened.errors[0]).toContain('not a list');
  });

  it('comments on an issue only once its PATCH went through', async () => {
    api.open = [[issue(7, 'dev', 'down')]];
    const version = { kind: 'version', message: 'v2, not v1' };
    for (const [label, results] of [
      ['update', [result('dev', [version])]],
      ['close', [result('dev')]],
    ] as const) {
      api.calls = [];
      api.patchStatus = [500];
      const done = await sync([...results]);
      expect(done.issues[0], label).toMatchObject({ target: 'dev', action: 'failed' });
      expect(done.errors.length, label).toBeGreaterThan(0);
      expect(calls('PATCH', '/repos/o/r/issues/7'), label).toHaveLength(1);
      expect(calls('POST', '/repos/o/r/issues/7/comments'), label).toEqual([]);
    }
  });

  it('keeps a change whose comment did not go through, and says so', async () => {
    const version = { kind: 'version', message: 'v2, not v1' };
    const closed = issue(5, 'dev', 'down', { state: 'closed', closed_at: iso(-30 * 60_000) });
    const cases: [string, Issue[], Issue[], Result, string, number][] = [
      ['update', [issue(7, 'dev', 'down')], [], result('dev', [version]), 'updated', 7],
      ['close', [issue(7, 'dev', 'down')], [], result('dev'), 'closed', 7],
      ['reopen', [], [closed], result('dev', [version]), 'reopened', 5],
    ];
    for (const [label, open, closedOnes, r, action, number] of cases) {
      api.calls = [];
      api.open = [open];
      api.closed = closedOnes;
      api.commentStatus = [500];
      const done = await sync([r]);
      expect(done.issues, label).toEqual([{ target: 'dev', action, number }]);
      expect(done.errors, label).toHaveLength(1);
      expect(done.errors[0], label).toContain(`/repos/o/r/issues/${number}/comments`);
      expect(calls('PATCH', `/repos/o/r/issues/${number}`), label).toHaveLength(1);
    }
  });

  it('tries a refused create once more without assignees, and no more', async () => {
    api.createStatus = [422, 422];
    const done = await sync([result('dev', [down])], ['someone']);
    expect(calls('POST', '/repos/o/r/issues')).toHaveLength(2);
    expect(done.errors.length).toBeGreaterThan(0);
    expect(done.issues[0].action).not.toBe('opened');
  });
});

// --- the command line --------------------------------------------------------------------------

/**
 * Loaded into every spawned watch.mjs: a DNS lookup of any name but this machine's fails, so a CLI
 * test that went wrong cannot reach the real live or dev server.
 */
const NO_NETWORK = [
  "import dns from 'node:dns';",
  "import { syncBuiltinESMExports } from 'node:module';",
  "const local = (h) => ['localhost', '127.0.0.1', '::1'].includes(String(h));",
  "const blocked = (h) => Object.assign(new Error('watch.test: no network for ' + h), { code: 'ENOTFOUND' });",
  'const { lookup } = dns;',
  'const plookup = dns.promises.lookup;',
  'dns.lookup = (h, ...rest) => { if (local(h)) return lookup(h, ...rest); process.nextTick(rest.at(-1), blocked(h)); return {}; };',
  'dns.promises.lookup = (h, ...rest) => (local(h) ? plookup(h, ...rest) : Promise.reject(blocked(h)));',
  'syncBuiltinESMExports();',
].join('\n');
const GUARD = `--import=data:text/javascript,${encodeURIComponent(NO_NETWORK)}`;

/** Runs watch.mjs as a process (async: the stand-ins live in this one), with no GitHub variables but EXTRA. */
function cli(
  args: string[],
  extra: Record<string, string> = {},
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  const env: Record<string, string | undefined> = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith('GITHUB_') || key === 'GH_TOKEN') delete env[key];
  }
  const child = spawn(process.execPath, [GUARD, SCRIPT, ...args], {
    env: { ...env, ...extra },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk: Buffer) => {
    stdout += chunk.toString();
  });
  child.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.toString();
  });
  return new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

describe('command line', () => {
  it('passes a healthy server', async () => {
    const server = await game(() => healthy());
    const s = await devSite();
    const args = ['--server', server.ws, '--site', s.url, '--versions', '--name', 'dev'];
    const r = await cli([...args, ...SHORT]);
    expect(r.code, r.stderr).toBe(0);
    const lines = r.stdout.split('\n');
    expect(lines[0]).toMatch(/^server watch /);
    expect(lines).toContain('dev: ok');
  });

  it('fails a server that refuses, with annotations and a step summary in Actions', async () => {
    const port = await closedPort();
    const s = await devSite();
    const summary = join(tempDir(), 'summary.md');
    writeFileSync(summary, 'before\n');
    const args = ['--server', `ws://127.0.0.1:${port}`, '--site', s.url, '--name', 'dev'];
    const r = await cli([...args, '--versions', ...SHORT], {
      GITHUB_ACTIONS: 'true',
      GITHUB_STEP_SUMMARY: summary,
    });
    expect(r.code, r.stderr).toBe(1);
    const lines = r.stdout.split('\n');
    expect(lines).toContain('dev: FAIL down');
    expect(lines.some((line) => line.startsWith('::error title=dev down::'))).toBe(true);
    const md = readFileSync(summary, 'utf8');
    expect(md.startsWith('before\n')).toBe(true);
    expect(md).toContain('dev');

    const json = await cli([...args, '--versions', '--json', ...SHORT], {
      GITHUB_ACTIONS: 'true',
    });
    expect(json.code, json.stderr).toBe(1);
    const report = JSON.parse(json.stdout);
    expect(report).toMatchObject({ ok: false });
    expect(report.results[0].name).toBe('dev');
    expect(typeof report.checkedAt).toBe('string');
    expect(report.issues).toBeUndefined();
  });

  it('exits 2 when it cannot check, and 0 for --help', async () => {
    const s = await devSite();
    const local = ['--server', 'ws://127.0.0.1:9', '--site', s.url];
    const misuse = [
      [...local, '--slow-ms', 'abc'],
      ['nosuch'],
      ['--server', 'ws://127.0.0.1:9'],
      ['--site', s.url],
      [...local, '--bogus'],
      ['dev', ...local],
      ['--server', 'not a url', '--site', s.url],
    ];
    const runs = await Promise.all(misuse.map((args) => cli(args)));
    runs.forEach((r, i) => {
      expect(r.code, misuse[i].join(' ')).toBe(2);
      expect(r.stderr, misuse[i].join(' ')).not.toBe('');
    });
    const help = await cli(['--help']);
    expect(help.code).toBe(0);
    expect(help.stdout).toContain('Usage');
  });
});

// --- targets and addresses -----------------------------------------------------------------------

describe('targets', () => {
  it('watches the live server and the server that follows dev', () => {
    expect(LIVE).toEqual({
      name: 'live',
      server: 'wss://folktown.duckdns.org:8624',
      site: 'https://folktown.vercel.app',
      versions: false,
    });
    expect(Object.isFrozen(LIVE)).toBe(true);
    expect(defaultTargets()).toEqual([
      LIVE,
      {
        name: 'dev',
        server: 'wss://folktown-dev.duckdns.org:2089',
        site: 'https://folktown-git-dev-rithvikpkx-7614s-projects.vercel.app',
        versions: true,
      },
    ]);
    const registry = loadRegistry();
    const none = { ...registry, servers: registry.servers.filter((s) => !s.follows) };
    expect(() => defaultTargets(none)).toThrow();
  });

  it("names the server the site builds with when Vercel sets none, as LIVE's", () => {
    const vercel = JSON.parse(readFileSync(join(REPO_ROOT, 'vercel.json'), 'utf8'));
    expect(/VITE_GAME_SERVER_URL:-([^}]+)\}/.exec(vercel.buildCommand)?.[1]).toBe(LIVE.server);
  });

  it('has the documented defaults', () => {
    expect(DEFAULTS).toEqual({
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
    expect(Object.isFrozen(DEFAULTS)).toBe(true);
  });

  it("finds a server's /healthz", () => {
    expect(healthUrlFor('wss://folktown.duckdns.org:8624')).toBe(
      'https://folktown.duckdns.org:8624/healthz',
    );
    expect(healthUrlFor('ws://127.0.0.1:8787')).toBe('http://127.0.0.1:8787/healthz');
    expect(healthUrlFor('https://example.test/game')).toBe('https://example.test/healthz');
    expect(healthUrlFor('http://127.0.0.1:1/x?probe=1')).toBe('http://127.0.0.1:1/healthz?probe=1');
    expect(() => healthUrlFor('ftp://example.test')).toThrow();
  });
});
