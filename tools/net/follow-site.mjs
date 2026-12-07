// Keeps a game server on the build a site serves, so nobody has to deploy it by hand.
//
//   node follow.mjs          (on the server, beside server.mjs; the deploy uploads it under that name)
//
// The site's build (tools/net/site-build.mjs) puts the game server's bundle beside the game and lists it, with the
// Collision bake, in /server/manifest.json. This runs the game server as a child process and looks at that list
// every FOLLOW_INTERVAL_S seconds. When the site has another version, it downloads what changed, checks every file
// against the list's SHA-256, drains the running server (which saves its Rooms), swaps the files and starts the new
// one. A build that does not stay up for 30 s is taken back out and the one before it runs again, until the site
// has yet another version. After every start it compares the files it has with the list's, so a server somebody
// deployed by hand is back on the site's build one look later.
//
// Which site, one of two ways:
//
// - The dev server follows one site for good (FOLLOW_SITE): the `dev` branch's preview. A push builds the preview,
//   and the server is on the same commit and the same world within a minute of the preview going live.
// - A test server (FOLLOW_SLOT) follows whichever preview claims it, and runs nothing while nobody does. A claim
//   is a ref in the team's repository, refs/test-servers/<slot>/<the preview's host>, which
//   tools/net/test-server.mjs pushes and deletes; this reads the refs without a login, as `git ls-remote` does.
//   While it runs no game server it answers /healthz itself, saying it is idle.
//
// Whoever can push to the repository runs code on these servers, and nothing else: they hold no key to the panel.
//
// Settings, from the environment or `.env` in its own folder (the deploy writes them there):
//   FOLLOW_SITE         the site, as https://host (the dev server)
//   FOLLOW_SLOT         or: this test server's name in the pool, such as t1
//   FOLLOW_CLAIMS       the repository whose refs are the claims, as https://github.com/owner/name
//   FOLLOW_SITES        the hosts a claim may name: a pattern in which * stands for letters, digits and dashes
//   FOLLOW_INTERVAL_S   seconds between looks (default 20, at least 5)
//
// Console (the panel's console writes to stdin): `drain` or `stop` drains the game server and exits, as the game
// server does by itself, so the panel starts the pair again; `follow` prints what it is doing; anything else goes to
// the game server (`status`, `rooms`).
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

/** The only files a list may name: each is written under its own name in the server's folder, nowhere else. */
export const FOLLOWED_FILES = ['server.mjs', 'collision.bin.gz', 'collision.json'];
export const MANIFEST_PATH = 'server/manifest.json';
/** Claims on test servers: refs/test-servers/<slot>/<site host>. */
export const CLAIM_PREFIX = 'refs/test-servers/';
const STATE_FILE = 'follow-state.json';
const MAX_BYTES = 200 * 1024 * 1024;

export class FollowError extends Error {}

/** `KEY=value` lines of a .env file; quotes around a value are dropped. Never throws. */
export function readDotEnv(file) {
  const out = {};
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    return out;
  }
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || line.trimStart().startsWith('#')) continue;
    out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

/** An address as a URL: https only, except to this machine (for tests). */
function httpsUrl(value, what) {
  let url;
  try {
    url = new URL(String(value ?? '').trim());
  } catch {
    throw new FollowError(`${what} has to be an address (https://…), not "${value ?? ''}".`);
  }
  const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new FollowError(`${what} has to be an https address: ${url.href}`);
  }
  return url;
}

/** The site's origin from FOLLOW_SITE. */
export function siteOrigin(value) {
  return httpsUrl(value, 'FOLLOW_SITE').origin;
}

/** A slot's name: what a ref's path can hold. */
export function isSlotName(text) {
  return typeof text === 'string' && /^[a-z0-9][a-z0-9-]{0,30}$/.test(text);
}

/**
 * The hosts a pattern allows, as a test. `*` stands for any run of letters, digits and dashes, so it never
 * crosses a dot: `folktown-*-team.vercel.app` allows that team's previews and nobody else's.
 */
export function hostPattern(pattern) {
  const text = String(pattern ?? '')
    .trim()
    .toLowerCase();
  if (!/^(?:[a-z0-9*-]+\.)+[a-z0-9-]+$/.test(text)) {
    throw new FollowError(
      `FOLLOW_SITES has to be a host pattern such as folktown-*-team.vercel.app, not "${pattern ?? ''}".`,
    );
  }
  const re = new RegExp(
    `^${text
      .split('*')
      .map((part) => part.replace(/[.]/g, '\\.'))
      .join('[a-z0-9-]*')}$`,
  );
  return (host) => typeof host === 'string' && host.length <= 253 && re.test(host);
}

/** The ref that claims `slot` for the site at `host`. */
export function claimRef(slot, host) {
  return `${CLAIM_PREFIX}${slot}/${host}`;
}

/** `{ slot, host }` of a claim ref, or null for any other ref. */
export function parseClaimRef(ref) {
  const m = /^refs\/test-servers\/([a-z0-9][a-z0-9-]{0,30})\/([a-z0-9.-]+)$/.exec(ref);
  return m ? { slot: m[1], host: m[2] } : null;
}

/**
 * The host that holds `slot`, or null. Two claims on one slot can only come from two people claiming in the same
 * moment; everybody then reads the first in the alphabet as the holder, and the other one's tool takes another slot.
 *
 * @param {string[]} refs
 * @param {string} slot
 * @param {(host: string) => boolean} allowed
 */
export function claimedHost(refs, slot, allowed) {
  const hosts = refs
    .map(parseClaimRef)
    .filter((c) => c && c.slot === slot && allowed(c.host))
    .map((c) => c.host)
    .sort();
  return hosts[0] ?? null;
}

const pktLine = (text) => (Buffer.byteLength(text) + 4).toString(16).padStart(4, '0') + text;

/** The ref names in a git `ls-refs` answer (pkt-lines of "<id> <ref>"). */
export function parseRefLines(text) {
  const refs = [];
  let at = 0;
  while (at + 4 <= text.length) {
    const size = Number.parseInt(text.slice(at, at + 4), 16);
    if (!Number.isInteger(size)) throw new FollowError('the answer is not a list of refs');
    if (size < 4) {
      at += 4; // a flush or a delimiter
      continue;
    }
    const m = /^[0-9a-f]{40,64} (\S+)/.exec(text.slice(at + 4, at + size));
    if (m) refs.push(m[1]);
    at += size;
  }
  return refs;
}

/** Where a repository's refs are read (FOLLOW_CLAIMS, as https://host/owner/name), or a FollowError. */
export function claimsUrl(repo) {
  const url = httpsUrl(repo, 'FOLLOW_CLAIMS');
  const path = url.pathname.replace(/\/+$/, '').replace(/\.git$/, '');
  if (!/^(?:\/[A-Za-z0-9._-]+){2}$/.test(path)) {
    throw new FollowError(
      `FOLLOW_CLAIMS has to name a repository (https://host/owner/name): ${url.href}`,
    );
  }
  return `${url.origin}${path}.git/git-upload-pack`;
}

/**
 * The refs of a repository that start with one of `prefixes`, read the way `git ls-remote` does (git's
 * protocol 2 over https), without a login: the repository has to be public.
 *
 * @param {string} repo  https://github.com/owner/name
 * @param {string[]} prefixes
 * @param {typeof fetch} [doFetch]
 * @returns {Promise<string[]>}
 */
export async function readRefs(repo, prefixes, doFetch = fetch) {
  const address = claimsUrl(repo);
  const body = `${pktLine('command=ls-refs\n')}${pktLine('agent=folktown-follow\n')}0001${prefixes
    .map((p) => pktLine(`ref-prefix ${p}\n`))
    .join('')}0000`;
  const res = await doFetch(address, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-git-upload-pack-request',
      accept: 'application/x-git-upload-pack-result',
      'git-protocol': 'version=2',
    },
    body,
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new FollowError(`the repository answered ${res.status}`);
  return parseRefLines(await res.text()).filter((ref) => prefixes.some((p) => ref.startsWith(p)));
}

/**
 * A list as the follower uses it, or a FollowError saying what is wrong with it. Every file's address has to be on
 * the site itself, and only FOLLOWED_FILES may be named, all of them.
 *
 * @returns {{ version: string, world: string | null, files: { name: string, url: string, sha256: string, bytes: number }[] }}
 */
export function parseManifest(json, origin) {
  if (!json || typeof json !== 'object') throw new FollowError('the list is not an object');
  const version = json.version;
  if (typeof version !== 'string' || !/^[A-Za-z0-9._+-]{1,64}$/.test(version)) {
    throw new FollowError('the list has no usable version');
  }
  if (!Array.isArray(json.files)) throw new FollowError('the list has no files');
  const files = [];
  for (const f of json.files) {
    if (!f || !FOLLOWED_FILES.includes(f.name))
      throw new FollowError(`the list names a file this does not follow: ${f?.name}`);
    if (files.some((q) => q.name === f.name))
      throw new FollowError(`the list names ${f.name} twice`);
    if (typeof f.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(f.sha256))
      throw new FollowError(`${f.name} has no SHA-256`);
    if (!Number.isInteger(f.bytes) || f.bytes <= 0 || f.bytes > MAX_BYTES)
      throw new FollowError(`${f.name} has no usable size`);
    let url;
    try {
      url = new URL(String(f.url), `${origin}/`);
    } catch {
      throw new FollowError(`${f.name} has no usable address`);
    }
    if (url.origin !== origin) throw new FollowError(`${f.name} is not on the site: ${url.href}`);
    files.push({ name: f.name, url: url.href, sha256: f.sha256, bytes: f.bytes });
  }
  for (const name of FOLLOWED_FILES) {
    if (!files.some((f) => f.name === name))
      throw new FollowError(`the list does not name ${name}`);
  }
  return { version, world: typeof json.world === 'string' ? json.world : null, files };
}

export function sha256Of(data) {
  return createHash('sha256').update(data).digest('hex');
}

function fileSha(file) {
  try {
    return sha256Of(readFileSync(file));
  } catch {
    return null;
  }
}

/** How long to wait before starting a game server that stopped by itself, after `crashes` in a row. */
export function restartDelayMs(crashes) {
  return Math.min(30_000, [1000, 2000, 5000, 10_000, 20_000][crashes - 1] ?? 30_000);
}

/**
 * The follower. `start()` runs the game server and the looks; `stop()` drains it and resolves when it has gone.
 * Everything that touches the world outside comes in through `io`, so the tests run it against a folder and a
 * local site with short waits.
 *
 * Give it `site` (one site for good) or `pool` (a test server: the site is whichever one claims `pool.slot`).
 * `idle` is where a test server answers /healthz while it runs no game server.
 *
 * @param {{ dir: string, site?: string,
 *   pool?: { slot: string, repo: string, sites: string, siteOf?: (host: string) => string },
 *   idle?: { port: number, host?: string, cert?: string | Buffer, key?: string | Buffer },
 *   intervalMs?: number, firstLookMs?: number, settleMs?: number, drainMs?: number,
 *   fetch?: typeof fetch, spawnServer?: (dir: string) => import('node:child_process').ChildProcess,
 *   waitReady?: (child: import('node:child_process').ChildProcess) => Promise<void>,
 *   log?: (line: string) => void, delay?: (crashes: number) => number }} io
 */
export function createFollower(io) {
  const dir = io.dir;
  const pool = io.pool ?? null;
  if (pool && !isSlotName(pool.slot)) {
    throw new FollowError(
      `FOLLOW_SLOT has to be a short name such as t1, not "${pool.slot ?? ''}".`,
    );
  }
  const allowedHost = pool ? hostPattern(pool.sites) : null;
  const siteOf = pool?.siteOf ?? ((host) => `https://${host}`);
  if (pool) claimsUrl(pool.repo);
  /** The site followed now: fixed, or the one that holds this slot (null while nobody does). */
  let origin = pool ? null : siteOrigin(io.site);
  const intervalMs = io.intervalMs ?? 20_000;
  // A fixed site's first look waits: a deploy sees what it uploaded answer before the site's build replaces it.
  const firstLookMs = io.firstLookMs ?? (pool ? 1000 : intervalMs);
  const settleMs = io.settleMs ?? 30_000;
  const drainMs = io.drainMs ?? 10_000;
  const doFetch = io.fetch ?? fetch;
  const log = io.log ?? ((line) => console.log(`[follow] ${line}`));
  const delay = io.delay ?? restartDelayMs;
  const spawnServer =
    io.spawnServer ??
    ((cwd) =>
      spawn(process.execPath, ['server.mjs'], { cwd, stdio: ['pipe', 'inherit', 'inherit'] }));
  const waitReady = io.waitReady ?? null;
  const startedAt = Date.now();

  /** What the files here are: the version, the site they came from, and a version of it that did not stay up. */
  let state = { version: null, bad: null, site: null };
  try {
    const saved = JSON.parse(readFileSync(join(dir, STATE_FILE), 'utf8'));
    state = { version: saved.version ?? null, bad: saved.bad ?? null, site: saved.site ?? null };
  } catch {}
  const saveState = () => writeFileSync(join(dir, STATE_FILE), `${JSON.stringify(state)}\n`);
  const running = () => state.version ?? 'what was deployed';

  let child = null;
  let childStartedAt = 0;
  let wanted = false; // a game server should be running
  let settling = false; // a new build is being watched: the swap decides what follows its exit
  let crashes = 0;
  let stopping = false;
  let busy = false;
  let verified = false; // the files here were compared with the list since this started
  let timer = null;
  let firstTimer = null;
  let restartTimer = null;
  let idleServer = null;
  const status = { lastLookAt: 0, lastError: null, lastSwapAt: 0, looks: 0, claimError: null };
  const exits = []; // resolvers waiting for the current child to go

  // ── The game server ──────────────────────────────────────────────────────────────────────────

  async function startChild() {
    restartTimer = null;
    wanted = true;
    await stopIdle();
    if (stopping || !wanted || child) return;
    const c = spawnServer(dir);
    child = c;
    childStartedAt = Date.now();
    c.on('error', (e) => log(`could not start the game server: ${e.message}`));
    c.on('exit', (code, signal) => {
      if (child !== c) return;
      child = null;
      const upMs = Date.now() - childStartedAt;
      for (const done of exits.splice(0)) done({ code, signal, upMs });
      if (stopping || !wanted || settling) return;
      crashes = upMs > 60_000 ? 1 : crashes + 1;
      const wait = delay(crashes);
      log(
        `the game server stopped by itself (${signal ?? `code ${code}`}) after ${Math.round(upMs / 1000)} s; starting it again in ${wait / 1000} s`,
      );
      restartTimer = setTimeout(() => void startChild(), wait);
    });
    if (waitReady) {
      await new Promise((done) => {
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          done();
        };
        c.once('exit', finish);
        Promise.resolve(waitReady(c)).then(() => {
          if (child === c) childStartedAt = Date.now();
          finish();
        }, finish);
      });
    }
  }

  /** Drains the child and waits for it to go; kills it when it does not within `drainMs`. */
  function stopChild() {
    wanted = false;
    if (restartTimer) clearTimeout(restartTimer);
    restartTimer = null;
    const c = child;
    if (!c) return Promise.resolve(null);
    return new Promise((done) => {
      const kill = setTimeout(() => {
        log(`the game server did not stop within ${drainMs / 1000} s of "drain"; killing it`);
        c.kill('SIGKILL');
      }, drainMs);
      exits.push((how) => {
        clearTimeout(kill);
        done(how);
      });
      try {
        c.stdin.write('drain\n');
      } catch {
        c.kill('SIGTERM');
      }
    });
  }

  // ── A test server with nothing to run ────────────────────────────────────────────────────────

  /** What /healthz says while no game server runs: the game server's fields, `idle`, and whose turn it is. */
  function idleHealth() {
    return {
      ok: true,
      idle: true,
      version: 'idle',
      node: process.version,
      slot: pool?.slot ?? null,
      site: origin,
      bad: state.site === origin ? state.bad : null,
      startedAt,
      uptimeS: Math.round((Date.now() - startedAt) / 1000),
      rooms: 0,
      players: 0,
      connections: 0,
    };
  }

  function startIdle() {
    if (!io.idle || idleServer || stopping || wanted) return;
    const answer = (req, res) => {
      if ((req.url ?? '/').split('?')[0] !== '/healthz') {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('FolkTown test server: nothing is running here\n');
        return;
      }
      const text = JSON.stringify(idleHealth());
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'access-control-allow-origin': '*',
        'content-length': Buffer.byteLength(text),
      });
      res.end(text);
    };
    const server =
      io.idle.cert && io.idle.key
        ? https.createServer({ cert: io.idle.cert, key: io.idle.key }, answer)
        : http.createServer(answer);
    idleServer = server;
    server.on('error', (e) => {
      log(`could not answer /healthz while idle: ${e.message}`);
      if (idleServer === server) idleServer = null;
    });
    server.listen(io.idle.port, io.idle.host ?? '0.0.0.0');
  }

  function stopIdle() {
    const server = idleServer;
    if (!server) return Promise.resolve();
    idleServer = null;
    return new Promise((done) => {
      server.close(() => done());
      server.closeAllConnections?.();
    });
  }

  // ── Whose turn it is ─────────────────────────────────────────────────────────────────────────

  /** Reads this slot's claim and turns to its site. Refs that can't be read leave everything as it is. */
  async function readClaim() {
    let refs;
    try {
      refs = await readRefs(pool.repo, [`${CLAIM_PREFIX}${pool.slot}/`], doFetch);
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      if (text !== status.claimError) log(`could not read the claims in ${pool.repo}: ${text}`);
      status.claimError = text;
      return;
    }
    status.claimError = null;
    const host = claimedHost(refs, pool.slot, allowedHost);
    const next = host ? siteOrigin(siteOf(host)) : null;
    if (next === origin) return;
    log(
      next
        ? `claimed for ${next}${origin ? ` (it was ${origin}'s)` : ''}`
        : `released by ${origin}: stopping the game server`,
    );
    await stopChild();
    origin = next;
    verified = false;
    crashes = 0;
    if (!next) {
      state = { version: null, bad: null, site: null };
      saveState();
    }
    startIdle();
  }

  // ── The site's build ─────────────────────────────────────────────────────────────────────────

  async function download(file, into) {
    const res = await doFetch(file.url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(10 * 60_000),
    });
    if (!res.ok) throw new FollowError(`${file.name}: the site answered ${res.status}`);
    const data = Buffer.from(await res.arrayBuffer());
    if (data.length !== file.bytes)
      throw new FollowError(`${file.name}: ${data.length} bytes, the list says ${file.bytes}`);
    if (sha256Of(data) !== file.sha256)
      throw new FollowError(`${file.name}: its SHA-256 is not the list's`);
    writeFileSync(into, data);
  }

  /**
   * One look. Resolves to what it did: 'idle' (a test server nobody holds), 'same', 'bad', 'swapped',
   * 'rolled-back', 'failed' or 'busy'.
   */
  async function look() {
    if (stopping || busy) return 'busy';
    busy = true;
    try {
      if (pool) await readClaim();
      if (stopping) return 'busy';
      if (!origin) {
        startIdle();
        return 'idle';
      }
      return await lookAtSite();
    } finally {
      busy = false;
    }
  }

  async function lookAtSite() {
    status.looks++;
    status.lastLookAt = Date.now();
    let manifest;
    try {
      const res = await doFetch(`${origin}/${MANIFEST_PATH}?t=${Date.now()}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new FollowError(`the site answered ${res.status} for its list`);
      manifest = parseManifest(await res.json(), origin);
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      if (text !== status.lastError) log(`could not read ${origin}/${MANIFEST_PATH}: ${text}`);
      status.lastError = text;
      return 'failed';
    }
    status.lastError = null;
    const mine = !pool || state.site === origin; // the files here came from this site
    if (mine && manifest.version === state.bad) return 'bad';
    if (mine && manifest.version === state.version && verified) {
      if (!wanted) await startChild();
      return 'same';
    }
    const was = wanted;
    try {
      return await swapTo(manifest);
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      log(`could not take ${manifest.version}: ${text}`);
      status.lastError = text;
      if (was && !wanted && !stopping) await startChild(); // it failed after the drain: what is here runs on
      return 'failed';
    }
  }

  async function swapTo(manifest) {
    const incoming = join(dir, 'incoming');
    const previous = join(dir, 'previous');
    rmSync(incoming, { recursive: true, force: true });
    mkdirSync(incoming, { recursive: true });
    // what is already here with the right contents is not fetched again (the bake is 12 MB and changes rarely)
    const changed = manifest.files.filter((f) => fileSha(join(dir, f.name)) !== f.sha256);
    if (changed.length === 0) {
      // the files here are the site's (the first look after a start, or after a deploy of the same build)
      if (state.version !== manifest.version || state.site !== origin)
        log(`this already has the site's ${manifest.version}`);
      state = { version: manifest.version, bad: null, site: origin };
      saveState();
      verified = true;
      if (!wanted) await startChild();
      return 'same';
    }
    log(
      `the site has ${manifest.version} (this ${wanted ? `runs ${running()}` : 'runs nothing'}); fetching ${changed.map((f) => f.name).join(', ')}`,
    );
    for (const f of changed) await download(f, join(incoming, f.name));
    if (stopping) return 'busy';

    // a build that runs now is this site's: it comes back if the new one does not stay up
    const fallBack = wanted;
    const before = state.version;
    await stopChild();
    rmSync(previous, { recursive: true, force: true });
    mkdirSync(previous, { recursive: true });
    for (const f of changed) {
      if (existsSync(join(dir, f.name))) renameSync(join(dir, f.name), join(previous, f.name));
      renameSync(join(incoming, f.name), join(dir, f.name));
    }
    settling = true;
    let early;
    let onExit = null;
    try {
      const exited = new Promise((done) => {
        onExit = done;
        exits.push(onExit);
      });
      await startChild();
      early =
        child === null
          ? await exited
          : await new Promise((done) => {
              const t = setTimeout(() => done(null), settleMs);
              exited.then((how) => {
                clearTimeout(t);
                done(how);
              });
            });
    } finally {
      if (onExit) {
        const at = exits.indexOf(onExit);
        if (at >= 0) exits.splice(at, 1);
      }
      settling = false;
    }
    if (early === null || stopping) {
      state = { version: manifest.version, bad: null, site: origin };
      saveState();
      verified = true;
      status.lastSwapAt = Date.now();
      crashes = 0;
      log(
        `now on ${manifest.version}${manifest.world ? ` (world ${manifest.world.slice(0, 12)})` : ''}`,
      );
      return 'swapped';
    }
    // it did not stay up: this version is left alone until the site has another
    const how = `${manifest.version} stopped ${Math.round(early.upMs / 1000)} s after it started (${early.signal ?? `code ${early.code}`})`;
    verified = true;
    if (!fallBack) {
      log(`${how}; there is no build of this site to go back to, so nothing runs`);
      wanted = false;
      state = { version: null, bad: manifest.version, site: origin };
      saveState();
      startIdle();
      return 'rolled-back';
    }
    log(`${how}; going back to ${before ?? 'what was deployed'}`);
    for (const f of changed) {
      rmSync(join(dir, f.name), { force: true });
      if (existsSync(join(previous, f.name))) renameSync(join(previous, f.name), join(dir, f.name));
    }
    state = { version: before, bad: manifest.version, site: origin };
    saveState();
    await startChild();
    return 'rolled-back';
  }

  return {
    /** The site followed now, or null for a test server nobody holds. */
    get origin() {
      return origin;
    },
    start() {
      if (pool) {
        log(
          `test server ${pool.slot}: waiting for a claim in ${pool.repo}, looking every ${intervalMs / 1000} s`,
        );
        startIdle();
      } else {
        log(`following ${origin} every ${intervalMs / 1000} s; this runs ${running()}`);
        void startChild();
      }
      firstTimer = setTimeout(() => {
        firstTimer = null;
        void look();
        timer = setInterval(() => void look(), intervalMs);
      }, firstLookMs);
    },
    look,
    /** A console line: true when it was the follower's own. */
    command(line) {
      const word = line.trim().toLowerCase();
      if (word === 'follow') {
        const ago = (t) => (t ? `${Math.round((Date.now() - t) / 1000)} s ago` : 'never');
        const whose = pool ? `test server ${pool.slot}; ` : '';
        const what = origin
          ? `site ${origin}; ${child ? `running ${running()}` : 'running nothing'}`
          : 'nobody holds it; running nothing';
        log(
          `${whose}${what}; ${status.looks} looks, the last ${ago(status.lastLookAt)}${status.lastError ? `, which failed: ${status.lastError}` : ''}; last swap ${ago(status.lastSwapAt)}${state.bad ? `; ${state.bad} did not stay up` : ''}${status.claimError ? `; the claims could not be read: ${status.claimError}` : ''}`,
        );
        return true;
      }
      if (word === 'drain' || word === 'stop') return false; // the caller stops everything
      if (child) {
        try {
          child.stdin.write(`${line}\n`);
        } catch {}
      }
      return true;
    },
    async stop() {
      stopping = true;
      if (firstTimer) clearTimeout(firstTimer);
      if (timer) clearInterval(timer);
      await stopChild();
      await stopIdle();
    },
    get version() {
      return state.version;
    },
    get running() {
      return child !== null;
    },
    /** The port /healthz is answered on while idle, or null while a game server has it. */
    get idlePort() {
      const at = idleServer?.address();
      return at && typeof at === 'object' ? at.port : null;
    },
  };
}

/** The follower's settings from the environment and `.env`: a fixed site, or a slot in the pool. */
export function followerOptions(env, dir) {
  const seconds = Number(env.FOLLOW_INTERVAL_S ?? 20);
  const options = { dir, intervalMs: Math.max(5, Number.isFinite(seconds) ? seconds : 20) * 1000 };
  if (!env.FOLLOW_SLOT) return { ...options, site: env.FOLLOW_SITE };
  const file = (name) => (env[name] ? readFileSync(resolve(dir, env[name])) : undefined);
  return {
    ...options,
    pool: { slot: env.FOLLOW_SLOT, repo: env.FOLLOW_CLAIMS, sites: env.FOLLOW_SITES },
    // where the game server listens when there is one (packages/server/src/config.ts)
    idle: {
      port: Number(env.SERVER_PORT ?? env.PORT ?? 8787),
      host: env.HOST?.trim() || '0.0.0.0',
      cert: file('TLS_CERT_FILE'),
      key: file('TLS_KEY_FILE'),
    },
  };
}

function runFromCommandLine() {
  const dir = dirname(fileURLToPath(import.meta.url));
  let follower;
  try {
    follower = createFollower(
      followerOptions({ ...readDotEnv(join(dir, '.env')), ...process.env }, dir),
    );
  } catch (e) {
    console.error(`[follow] ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
  let leaving = false;
  const leave = async () => {
    if (leaving) return;
    leaving = true;
    await follower.stop();
    process.exit(0);
  };
  createInterface({ input: process.stdin }).on('line', (line) => {
    if (!follower.command(line)) void leave();
  });
  process.on('SIGTERM', () => void leave());
  process.on('SIGINT', () => void leave());
  follower.start();
}

/** Whether this file is what `node` was started with; the path may reach it through a link. */
function startedDirectly() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (startedDirectly()) runFromCommandLine();
