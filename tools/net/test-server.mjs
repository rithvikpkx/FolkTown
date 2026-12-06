#!/usr/bin/env node
// `pnpm test-server <command>`: a game server for the branch you are on, without anybody deploying one.
//
//   pnpm test-server up        claim a free test server for this branch and wait until it runs the branch's build
//   pnpm test-server status    who holds which server, and what each one runs
//   pnpm test-server down      give this branch's server back
//   pnpm test-server sweep     give back the servers of branches that are merged or gone (`up` does this first)
//
// How it works. tools/net/test-servers.json lists the servers. Each runs tools/net/follow-site.mjs and does
// nothing until a preview claims it. A claim is a ref in the team's repository,
// refs/test-servers/<slot>/<the branch preview's host>: `up` pushes one, `down` deletes it, and whoever can push
// to the repository can do both. The server reads the refs twice a minute, downloads the game server and the
// Collision bake that the branch's preview serves (/server/manifest.json, which the site's build writes), and
// runs them. A push to the branch builds a new preview, and the server takes that build within a minute of it.
// The preview's page finds its server by itself: it asks each listed server what it runs and connects to the one
// on its own build (packages/saltline/src/net/servers.js).
//
// A branch whose game server and world are the same as `dev`'s needs no server of its own: the dev server already
// runs its build, and `up` says so.
//
// For whoever holds the panel key: `deploy --env-file F` puts the follower on the listed servers that the
// settings file's GAME_SERVER_HOST names (see docs/multiplayer.md, "Test servers").
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  CLAIM_PREFIX,
  claimedHost,
  claimRef,
  isSlotName,
  MANIFEST_PATH,
  parseClaimRef,
} from './follow-site.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const REGISTRY_FILE = join(HERE, 'test-servers.json');
/** A host name's first label holds at most this many characters. */
const LABEL_MAX = 63;

export class PoolError extends Error {}

/**
 * tools/net/test-servers.json, checked.
 *
 * @returns {{ repo: string, project: string, scope: string,
 *   servers: { slot: string, url: string, id?: string, follows?: string }[] }}
 */
export function loadRegistry(file = REGISTRY_FILE) {
  const json = JSON.parse(readFileSync(file, 'utf8'));
  for (const key of ['repo', 'project', 'scope']) {
    if (typeof json[key] !== 'string' || !json[key])
      throw new PoolError(`${file}: "${key}" is missing`);
  }
  if (!Array.isArray(json.servers)) throw new PoolError(`${file}: "servers" is missing`);
  const seen = new Set();
  for (const s of json.servers) {
    if (!isSlotName(s?.slot) || seen.has(s.slot))
      throw new PoolError(`${file}: a server needs its own short "slot" name`);
    seen.add(s.slot);
    let url;
    try {
      url = new URL(s.url);
    } catch {}
    if (!url || (url.protocol !== 'wss:' && url.protocol !== 'ws:'))
      throw new PoolError(`${file}: ${s.slot} needs a ws:// or wss:// "url"`);
  }
  return json;
}

/** The hosts of the project's previews, as a FOLLOW_SITES pattern. */
export function sitePattern(registry) {
  return `${registry.project}-*-${registry.scope}.vercel.app`;
}

/**
 * The host of a branch's preview on Vercel: <project>-git-<branch>-<scope>.vercel.app, and when that first label
 * is over 63 characters, cut short with six characters of a hash in its place (Vercel's own rule: SHA-256 of
 * "git-<branch><project>").
 */
export function branchHost(registry, branch) {
  const slug = branch
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const head = `${registry.project}-git-${slug}`;
  const tail = `-${registry.scope}`;
  if (head.length + tail.length <= LABEL_MAX) return `${head}${tail}.vercel.app`;
  const hash = createHash('sha256')
    .update(`git-${branch}${registry.project}`)
    .digest('hex')
    .slice(0, 6);
  return `${head.slice(0, LABEL_MAX - tail.length - 7)}-${hash}${tail}.vercel.app`;
}

/** Where a server answers /healthz: its ws(s):// address as http(s)://. */
export function healthUrlOf(wsUrl) {
  const url = new URL(wsUrl);
  url.protocol = url.protocol === 'wss:' ? 'https:' : 'http:';
  url.pathname = '/healthz';
  return url.href;
}

/** The servers a branch can claim: all but those that follow one branch for good. */
const claimable = (registry) => registry.servers.filter((s) => !s.follows);

/**
 * The pool, as the commands use it. Everything outside comes in through `io`: `git(args)` runs git against the
 * team's repository and returns its output; `siteOf(host)` and `healthOf(server)` say where a preview and a
 * server's /healthz are (the tests point them at this machine).
 *
 * @param {{ registry: ReturnType<typeof loadRegistry>, git: (args: string[]) => string, remote?: string,
 *   fetch?: typeof fetch, log?: (line: string) => void, sleep?: (ms: number) => Promise<void>,
 *   siteOf?: (host: string) => string, healthOf?: (server: { url: string }) => string }} io
 */
export function createPool(io) {
  const { registry, git } = io;
  const remote = io.remote ?? 'origin';
  const doFetch = io.fetch ?? fetch;
  const log = io.log ?? ((line) => console.log(line));
  const sleep = io.sleep ?? ((ms) => new Promise((done) => setTimeout(done, ms)));
  const siteOf = io.siteOf ?? ((host) => `https://${host}`);
  const healthOf = io.healthOf ?? ((server) => healthUrlOf(server.url));
  const any = () => true;

  /** Branch heads and claims on the remote, read in one go. */
  function readRemote() {
    const out = git(['ls-remote', remote, 'refs/heads/*', `${CLAIM_PREFIX}*`]);
    const branches = new Map();
    const refs = [];
    for (const line of out.split('\n')) {
      const m = /^([0-9a-f]{40,64})\s+(\S+)$/.exec(line.trim());
      if (!m) continue;
      if (m[2].startsWith('refs/heads/')) branches.set(m[2].slice('refs/heads/'.length), m[1]);
      else if (parseClaimRef(m[2])) refs.push(m[2]);
    }
    const hostBranch = new Map([...branches.keys()].map((b) => [branchHost(registry, b), b]));
    /** Who holds each claimable slot (the holder everybody agrees on), and every claim ref there is. */
    const holders = new Map();
    for (const s of claimable(registry)) {
      const host = claimedHost(refs, s.slot, any);
      if (host) holders.set(s.slot, host);
    }
    return { branches, refs, hostBranch, holders };
  }

  async function getJson(url, ms = 6000) {
    try {
      const res = await doFetch(url, { cache: 'no-store', signal: AbortSignal.timeout(ms) });
      return { status: res.status, json: res.ok ? await res.json() : null };
    } catch (e) {
      return { status: 0, json: null, error: e?.cause?.code ?? e?.name ?? String(e) };
    }
  }

  const health = (server) => getJson(healthOf(server));
  const manifestOf = (host) => getJson(`${siteOf(host)}/${MANIFEST_PATH}?t=${Date.now()}`);

  function describe(h) {
    if (!h.json)
      return h.status ? `answers ${h.status}` : `not reachable (${h.error ?? 'no answer'})`;
    if (h.json.idle) return h.json.bad ? `idle: ${h.json.bad} did not stay up` : 'idle';
    const world = typeof h.json.world === 'string' ? `, world ${h.json.world.slice(0, 8)}` : '';
    const people = h.json.players === 1 ? '1 player' : `${h.json.players ?? 0} players`;
    return `${h.json.version}${world}, ${people}`;
  }

  /** Claims nobody needs any more: the branch is gone, or everything on it is in `dev` or `main`. */
  function staleClaims(state) {
    const stale = [];
    const bases = ['dev', 'main'].filter((b) => state.branches.has(b));
    let fetched = false;
    for (const ref of state.refs) {
      const { host } = parseClaimRef(ref);
      const branch = state.hostBranch.get(host);
      if (!branch) {
        stale.push({ ref, why: 'its branch is gone' });
        continue;
      }
      if (bases.includes(branch)) continue; // dev and main are never "merged"
      try {
        if (!fetched) {
          git([
            'fetch',
            '--quiet',
            remote,
            ...[...state.branches.keys()].map((b) => `refs/heads/${b}`),
          ]);
          fetched = true;
        }
        for (const base of bases) {
          try {
            git([
              'merge-base',
              '--is-ancestor',
              state.branches.get(branch),
              state.branches.get(base),
            ]);
            stale.push({ ref, why: `${branch} is merged into ${base}` });
            break;
          } catch {}
        }
      } catch {} // could not fetch: leave the claim alone
    }
    return stale;
  }

  function release(ref) {
    git(['push', '--quiet', remote, `:${ref}`]);
  }

  async function sweep(state = readRemote()) {
    const gone = [];
    for (const { ref, why } of staleClaims(state)) {
      const { slot } = parseClaimRef(ref);
      try {
        release(ref);
        gone.push(ref);
        log(`gave ${slot} back: ${why}`);
      } catch (e) {
        log(`could not give ${slot} back (${why}): ${e.message.split('\n')[0]}`);
      }
    }
    return gone;
  }

  async function status() {
    const state = readRemote();
    const rows = await Promise.all(
      registry.servers.map(async (s) => {
        const h = await health(s);
        const host = s.follows ? branchHost(registry, s.follows) : state.holders.get(s.slot);
        const branch = s.follows ?? (host ? (state.hostBranch.get(host) ?? host) : null);
        return {
          slot: s.slot,
          url: s.url,
          branch,
          standing: !!s.follows,
          host: host ?? null,
          health: h.json,
          text: describe(h),
        };
      }),
    );
    const wide = (key) => Math.max(...rows.map((r) => String(r[key] ?? '').length), key.length);
    const held = (r) => (r.standing ? `${r.branch} (always)` : (r.branch ?? 'free'));
    const w = {
      slot: wide('slot'),
      url: wide('url'),
      held: Math.max(...rows.map((r) => held(r).length), 7),
    };
    log(`${'slot'.padEnd(w.slot)}  ${'address'.padEnd(w.url)}  ${'held by'.padEnd(w.held)}  runs`);
    for (const r of rows)
      log(`${r.slot.padEnd(w.slot)}  ${r.url.padEnd(w.url)}  ${held(r).padEnd(w.held)}  ${r.text}`);
    return rows;
  }

  /**
   * Claims a server for `branch` and, unless `waitS` is 0, waits until it runs the build the branch's preview
   * serves. Resolves to { slot, url, site, ready }; `slot` is null when a server already runs that build.
   */
  async function up({ branch, waitS = 600 }) {
    if (!branch || branch === 'HEAD')
      throw new PoolError('Which branch? Check one out, or pass --branch.');
    let state = readRemote();
    const sha = state.branches.get(branch);
    if (!sha)
      throw new PoolError(
        `${branch} is not on ${remote} yet: push it first (git push -u ${remote} ${branch}).`,
      );
    const standing = registry.servers.find((s) => s.follows === branch);
    if (standing) {
      log(`${branch} always has a server: ${standing.slot} at ${standing.url}.`);
      return {
        slot: standing.slot,
        url: standing.url,
        site: siteOf(branchHost(registry, branch)),
        ready: true,
      };
    }
    const host = branchHost(registry, branch);
    const site = siteOf(host);
    let mine = registry.servers.find((s) => state.holders.get(s.slot) === host);
    if (mine) log(`${branch} already holds ${mine.slot}.`);
    else {
      // a server that already runs this branch's build serves it as it is
      const list = await manifestOf(host);
      if (list.json?.version && String(list.json.commit ?? sha).startsWith(sha)) {
        for (const s of registry.servers) {
          const h = await health(s);
          if (h.json?.ok && h.json.version === list.json.version) {
            log(
              `${s.slot} at ${s.url} already runs this branch's build (${list.json.version}): the page uses it, and no server is taken.`,
            );
            return { slot: null, url: s.url, site, ready: true };
          }
        }
      }
      await sweep(state);
      state = readRemote();
      const free = claimable(registry).filter((s) => !state.holders.has(s.slot));
      for (const s of free) {
        const ref = claimRef(s.slot, host);
        git(['fetch', '--quiet', remote, `refs/heads/${branch}`]);
        git(['push', '--quiet', remote, `${sha}:${ref}`]);
        // somebody may have claimed it in the same moment: the first host in the alphabet holds it
        if (claimedHost(readRemote().refs, s.slot, any) === host) {
          mine = s;
          break;
        }
        release(ref);
        log(`${s.slot} was taken in the same moment; trying the next one.`);
      }
      if (!mine) {
        const who = claimable(registry).map(
          (s) =>
            `${s.slot}: ${state.hostBranch.get(state.holders.get(s.slot)) ?? state.holders.get(s.slot) ?? 'free'}`,
        );
        throw new PoolError(
          `Every test server is taken (${who.join(', ')}). Ask for one back: pnpm test-server down --slot <slot>.`,
        );
      }
      log(`${mine.slot} is now ${branch}'s: ${mine.url}`);
    }
    if (waitS <= 0) return { slot: mine.slot, url: mine.url, site, ready: false };

    const end = Date.now() + waitS * 1000;
    let said = '';
    const say = (text) => {
      if (text !== said) log(text);
      said = text;
    };
    for (;;) {
      const list = await manifestOf(host);
      if (!list.json?.version) {
        say(
          list.status === 404
            ? `Waiting for the preview at ${site}: it has no ${MANIFEST_PATH} yet (still building, or the branch is older than the test servers: merge dev into it).`
            : `Waiting for the preview at ${site} (${list.status || list.error}).`,
        );
      } else if (list.json.commit && !String(list.json.commit).startsWith(sha)) {
        say(
          `Waiting for Vercel to build ${sha.slice(0, 8)}: the preview is still on ${String(list.json.commit).slice(0, 8)}.`,
        );
      } else {
        const h = await health(mine);
        if (h.json?.ok && h.json.version === list.json.version) {
          log(
            `Ready: ${mine.slot} runs ${list.json.version}${list.json.world ? ` (world ${String(list.json.world).slice(0, 8)})` : ''}. Open ${site} and play online.`,
          );
          return { slot: mine.slot, url: mine.url, site, ready: true };
        }
        const now = h.json ? `says ${describe(h)}` : h.status ? describe(h) : `is ${describe(h)}`;
        say(`Waiting for ${mine.slot} to take ${list.json.version}: it ${now}.`);
      }
      if (Date.now() >= end) {
        log(
          `Still not ready after ${waitS} s. The claim stays; look again with: pnpm test-server status`,
        );
        return { slot: mine.slot, url: mine.url, site, ready: false };
      }
      await sleep(5000);
    }
  }

  /** Gives back `slot`, or the server `branch` holds. Resolves to the refs it deleted. */
  async function down({ branch, slot }) {
    const state = readRemote();
    const host = branch ? branchHost(registry, branch) : null;
    const mine = state.refs.filter((ref) => {
      const c = parseClaimRef(ref);
      return slot ? c.slot === slot : c.host === host;
    });
    if (mine.length === 0) {
      log(slot ? `Nobody holds ${slot}.` : `${branch} holds no test server.`);
      return [];
    }
    for (const ref of mine) {
      release(ref);
      const c = parseClaimRef(ref);
      log(
        `Gave ${c.slot} back (it was ${state.hostBranch.get(c.host) ?? c.host}'s). It stops within a minute.`,
      );
    }
    return mine;
  }

  return { status, up, down, sweep, readRemote };
}

export const USAGE = `Usage: pnpm test-server <command> [options]

A game server for the branch you are on. The servers and how they work: docs/multiplayer.md, "Test servers".

  up [--branch B] [--wait S]   Claim a free test server for the branch (default: the one checked out) and wait
                               up to S seconds (default 600; 0 does not wait) until it runs the build the
                               branch's preview serves. Push the branch first.
  status                       Who holds which server, and what each one runs.
  down [--branch B | --slot S] Give the branch's server (or that slot) back.
  sweep                        Give back the servers of branches that are merged into dev or main, or gone.
  deploy --env-file F [--slot S]...
                               Whoever holds the panel key: put the follower on the listed servers under the
                               settings file's GAME_SERVER_HOST (all of them, or the slots named).

Exit status: 0 done (for up: ready), 1 failed or not ready, 2 usage error.`;

function gitIn(cwd) {
  return (args) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/** `deploy`: runs tools/net/deploy-danbot.mjs once for each listed server on the settings file's host. */
async function deployServers(registry, values, log) {
  if (!values['env-file'])
    throw new PoolError('deploy needs --env-file (the settings file with the panel key).');
  const { loadDeployConfig } = await import('./deploy-danbot.mjs');
  const config = loadDeployConfig(values['env-file'], {});
  const wanted = values.slot ?? [];
  const servers = registry.servers.filter((s) =>
    wanted.length ? wanted.includes(s.slot) : new URL(s.url).hostname === config.GAME_SERVER_HOST,
  );
  if (servers.length === 0)
    throw new PoolError(
      `No listed server is at ${config.GAME_SERVER_HOST ?? '(no GAME_SERVER_HOST)'}; name them with --slot.`,
    );
  let built = false;
  for (const s of servers) {
    if (!s.id) throw new PoolError(`${s.slot} has no panel "id" in tools/net/test-servers.json.`);
    log(`── ${s.slot} (${s.id}) ──`);
    const follow = s.follows
      ? { FOLLOW_SITE: `https://${branchHost(registry, s.follows)}` }
      : { FOLLOW_SLOT: s.slot, FOLLOW_CLAIMS: registry.repo, FOLLOW_SITES: sitePattern(registry) };
    execFileSync(
      process.execPath,
      [
        join(HERE, 'deploy-danbot.mjs'),
        '--env-file',
        values['env-file'],
        ...(built ? ['--skip-build'] : []),
      ],
      {
        stdio: 'inherit',
        env: { ...process.env, DBH_SERVER_ID: s.id, ...follow },
      },
    );
    built = true;
  }
}

export async function main(argv = process.argv.slice(2), io = {}) {
  const out = io.log ?? ((line) => console.log(line));
  const err = io.err ?? ((line) => console.error(line));
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        branch: { type: 'string' },
        slot: { type: 'string', multiple: true },
        wait: { type: 'string' },
        'env-file': { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (e) {
    err(`error: ${e.message}\n\n${USAGE}`);
    return 2;
  }
  const { values, positionals } = parsed;
  const command = positionals[0];
  if (values.help || !command) {
    out(USAGE);
    return command || values.help ? 0 : 2;
  }
  try {
    const registry = io.registry ?? loadRegistry();
    if (command === 'deploy') {
      await deployServers(registry, values, out);
      return 0;
    }
    const git = io.git ?? gitIn(io.cwd ?? process.cwd());
    const pool = createPool({ registry, git, log: out, ...io.pool });
    const branch = values.branch ?? git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
    if (command === 'status') await pool.status();
    else if (command === 'sweep') await pool.sweep();
    else if (command === 'up') {
      const waitS = values.wait === undefined ? 600 : Number(values.wait);
      if (!Number.isFinite(waitS) || waitS < 0)
        throw new PoolError('--wait takes a number of seconds.');
      return (await pool.up({ branch, waitS })).ready || waitS === 0 ? 0 : 1;
    } else if (command === 'down') {
      if (values.slot && values.slot.length > 1) throw new PoolError('down takes one --slot.');
      await pool.down(values.slot ? { slot: values.slot[0] } : { branch });
    } else {
      err(`error: unknown command "${command}"\n\n${USAGE}`);
      return 2;
    }
    return 0;
  } catch (e) {
    err(`error: ${e instanceof PoolError ? e.message : e.stderr?.toString().trim() || e.message}`);
    return 1;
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
