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
// It is the `dev` server's way of following the `dev` branch: a push builds the preview, and the server is on the
// same commit and the same world within a minute of the preview going live. Whoever can push to that branch runs
// code on this server, and nothing else: it holds no key to the panel.
//
// Settings, from the environment or `.env` in its own folder (the deploy writes them there):
//   FOLLOW_SITE         the site, as https://host (required)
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
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

/** The only files a list may name: each is written under its own name in the server's folder, nowhere else. */
export const FOLLOWED_FILES = ['server.mjs', 'collision.bin.gz', 'collision.json'];
export const MANIFEST_PATH = 'server/manifest.json';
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

/** The site's origin from FOLLOW_SITE: https only, except to this machine (for tests). */
export function siteOrigin(value) {
  let url;
  try {
    url = new URL(String(value ?? '').trim());
  } catch {
    throw new FollowError(
      `FOLLOW_SITE has to be the site's address (https://…), not "${value ?? ''}".`,
    );
  }
  const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new FollowError(`FOLLOW_SITE has to be an https address: ${url.href}`);
  }
  return url.origin;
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
 * @param {{ dir: string, site: string, intervalMs?: number, firstLookMs?: number, settleMs?: number, drainMs?: number,
 *   fetch?: typeof fetch, spawnServer?: (dir: string) => import('node:child_process').ChildProcess,
 *   log?: (line: string) => void, delay?: (crashes: number) => number }} io
 */
export function createFollower(io) {
  const dir = io.dir;
  const origin = siteOrigin(io.site);
  const intervalMs = io.intervalMs ?? 20_000;
  const firstLookMs = io.firstLookMs ?? intervalMs;
  const settleMs = io.settleMs ?? 30_000;
  const drainMs = io.drainMs ?? 10_000;
  const doFetch = io.fetch ?? fetch;
  const log = io.log ?? ((line) => console.log(`[follow] ${line}`));
  const delay = io.delay ?? restartDelayMs;
  const spawnServer =
    io.spawnServer ??
    ((cwd) =>
      spawn(process.execPath, ['server.mjs'], { cwd, stdio: ['pipe', 'inherit', 'inherit'] }));

  /** @type {{ version: string | null, bad: string | null }} */
  let state = { version: null, bad: null };
  try {
    const saved = JSON.parse(readFileSync(join(dir, STATE_FILE), 'utf8'));
    state = { version: saved.version ?? null, bad: saved.bad ?? null };
  } catch {}
  const saveState = () => writeFileSync(join(dir, STATE_FILE), `${JSON.stringify(state)}\n`);

  let child = null;
  let childStartedAt = 0;
  let crashes = 0;
  let stopping = false;
  let swapping = false;
  let verified = false; // the files here were compared with the list since this started
  let timer = null;
  let firstTimer = null;
  let restartTimer = null;
  const status = { lastLookAt: 0, lastError: null, lastSwapAt: 0, looks: 0 };
  const exits = []; // resolvers waiting for the current child to go

  function startChild() {
    restartTimer = null;
    if (stopping || child) return;
    const c = spawnServer(dir);
    child = c;
    childStartedAt = Date.now();
    c.on('error', (e) => log(`could not start the game server: ${e.message}`));
    c.on('exit', (code, signal) => {
      if (child !== c) return;
      child = null;
      const upMs = Date.now() - childStartedAt;
      for (const done of exits.splice(0)) done({ code, signal, upMs });
      if (stopping || swapping) return;
      crashes = upMs > 60_000 ? 1 : crashes + 1;
      const wait = delay(crashes);
      log(
        `the game server stopped by itself (${signal ?? `code ${code}`}) after ${Math.round(upMs / 1000)} s; starting it again in ${wait / 1000} s`,
      );
      restartTimer = setTimeout(startChild, wait);
    });
  }

  /** Drains the child and waits for it to go; kills it when it does not within `drainMs`. */
  function stopChild() {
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

  /** One look at the site. Resolves to what it did: 'same', 'bad', 'swapped', 'rolled-back' or 'failed'. */
  async function look() {
    if (stopping || swapping) return 'busy';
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
    if (manifest.version === state.bad) return 'bad';
    if (manifest.version === state.version && verified) return 'same';
    if (stopping || swapping) return 'busy';
    swapping = true;
    try {
      return await swapTo(manifest);
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      log(`could not take ${manifest.version}: ${text}`);
      status.lastError = text;
      return 'failed';
    } finally {
      swapping = false;
      if (!stopping && !child && !restartTimer) startChild();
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
      if (state.version !== manifest.version)
        log(`this already runs the site's ${manifest.version}`);
      state = { version: manifest.version, bad: null };
      saveState();
      verified = true;
      return 'same';
    }
    log(
      `the site has ${manifest.version} (this runs ${state.version ?? 'what was deployed'}); fetching ${changed.map((f) => f.name).join(', ')}`,
    );
    for (const f of changed) await download(f, join(incoming, f.name));
    if (stopping) return 'busy';

    await stopChild();
    rmSync(previous, { recursive: true, force: true });
    mkdirSync(previous, { recursive: true });
    for (const f of changed) {
      if (existsSync(join(dir, f.name))) renameSync(join(dir, f.name), join(previous, f.name));
      renameSync(join(incoming, f.name), join(dir, f.name));
    }
    const before = state.version;
    startChild();
    const early = await new Promise((done) => {
      const onExit = (how) => {
        clearTimeout(t);
        done(how);
      };
      const t = setTimeout(() => {
        const at = exits.indexOf(onExit);
        if (at >= 0) exits.splice(at, 1);
        done(null);
      }, settleMs);
      exits.push(onExit);
    });
    if (early === null || stopping) {
      state = { version: manifest.version, bad: null };
      saveState();
      verified = true;
      status.lastSwapAt = Date.now();
      crashes = 0;
      log(
        `now on ${manifest.version}${manifest.world ? ` (world ${manifest.world.slice(0, 12)})` : ''}`,
      );
      return 'swapped';
    }
    // it did not stay up: the files before it go back, and this version is left alone until the site has another
    log(
      `${manifest.version} stopped ${Math.round(early.upMs / 1000)} s after it started (${early.signal ?? `code ${early.code}`}); going back to ${before ?? 'what was deployed'}`,
    );
    for (const f of changed) {
      rmSync(join(dir, f.name), { force: true });
      if (existsSync(join(previous, f.name))) renameSync(join(previous, f.name), join(dir, f.name));
    }
    state = { version: before, bad: manifest.version };
    saveState();
    verified = true;
    return 'rolled-back';
  }

  return {
    origin,
    start() {
      log(
        `following ${origin} every ${intervalMs / 1000} s; this runs ${state.version ?? 'what was deployed'}`,
      );
      startChild();
      // the first look waits: a deploy sees what it uploaded answer before the site's build replaces it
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
        log(
          `site ${origin}; running ${state.version ?? 'what was deployed'}${child ? '' : ' (stopped)'}; ${status.looks} looks, the last ${ago(status.lastLookAt)}${status.lastError ? `, which failed: ${status.lastError}` : ''}; last swap ${ago(status.lastSwapAt)}${state.bad ? `; ${state.bad} did not stay up` : ''}`,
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
    },
    get version() {
      return state.version;
    },
    get running() {
      return child !== null;
    },
  };
}

function runFromCommandLine() {
  const dir = dirname(fileURLToPath(import.meta.url));
  const env = { ...readDotEnv(join(dir, '.env')), ...process.env };
  let follower;
  try {
    const seconds = Number(env.FOLLOW_INTERVAL_S ?? 20);
    follower = createFollower({
      dir,
      site: env.FOLLOW_SITE,
      intervalMs: Math.max(5, Number.isFinite(seconds) ? seconds : 20) * 1000,
    });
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
