// The site's build, as Vercel runs it (vercel.json): the game, then the game server's bundle beside it.
//
//   node tools/net/site-build.mjs [--skip-game]
//
// 1. Which game server the page connects to. Production keeps VITE_GAME_SERVER_URL (the live server; vercel.json
//    holds its default). A preview, of `dev` or any other branch, never talks to the live server: it is built with
//    the servers in tools/net/test-servers.json (VITE_GAME_SERVERS), and its page joins whichever of them runs
//    its own build (packages/saltline/src/net/servers.js). So a branch that changes the world does not have to
//    wait for anybody to deploy a server. VITE_GAME_SERVER_URL_PREVIEW, when set, is the one server every
//    preview uses instead.
// 2. `pnpm --filter @folktown/saltline build`.
// 3. The game server, built from the same commit, goes to <site>/server/server.mjs, and <site>/server/manifest.json
//    lists it with the Collision bake the site already serves. A server that runs tools/net/follow-site.mjs keeps
//    itself on that list, so the dev server is on the preview's world without anybody deploying it.
//
// The bundle's version is made from its contents and the bake's, not from the commit: a push that changes neither
// leaves the list as it was, and the server that follows it is not restarted.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { checkPacks } from '../terrain-pack.mjs';
import { loadRegistry } from './test-server.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const SITE_DIR = join(ROOT, 'packages/saltline/dist');
const SERVERS = loadRegistry().servers;
/** The dev server (docs/multiplayer.md, "The dev server"): what a preview's page falls back to. */
export const DEV_GAME_SERVER_URL = SERVERS.find((s) => s.follows === 'dev')?.url;

/**
 * The game server address the page is built with, or undefined to leave the page without one.
 *
 * @param {Record<string, string | undefined>} env
 */
export function gameServerUrl(env) {
  if (env.VERCEL_ENV === 'preview') return env.VITE_GAME_SERVER_URL_PREVIEW || DEV_GAME_SERVER_URL;
  return env.VITE_GAME_SERVER_URL || undefined;
}

/**
 * The servers a preview's page chooses from (the dev server first), or none: production has its one server, and
 * so has a preview that VITE_GAME_SERVER_URL_PREVIEW pins.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {string[]}
 */
export function gameServers(env) {
  if (env.VERCEL_ENV !== 'preview' || env.VITE_GAME_SERVER_URL_PREVIEW) return [];
  return [
    ...SERVERS.filter((s) => s.follows === 'dev'),
    ...SERVERS.filter((s) => s.follows !== 'dev'),
  ].map((s) => s.url);
}

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

/** A version for a bundle and a bake: the same for the same contents, whatever commit they were built from. */
export function contentVersion(bundleSha, worldSha) {
  return `site-${sha256(`${bundleSha}\n${worldSha}\n`).slice(0, 12)}`;
}

/**
 * The list a following server reads.
 *
 * @param {{ version: string, commit: string | null, minNode: string, world: string,
 *   files: { name: string, url: string, data: Buffer }[] }} from
 */
export function manifestOf(from) {
  return {
    version: from.version,
    commit: from.commit,
    minNode: from.minNode,
    world: from.world,
    files: from.files.map((f) => ({
      name: f.name,
      url: f.url,
      sha256: sha256(f.data),
      bytes: f.data.length,
    })),
  };
}

function run(cmd, args, env) {
  execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...env } });
}

function buildServer(version, outfile) {
  run('pnpm', ['--filter', '@folktown/server', 'build'], {
    FT_VERSION: version,
    FT_OUTFILE: outfile,
  });
  return {
    data: readFileSync(outfile),
    info: JSON.parse(readFileSync(join(dirname(outfile), 'build.json'), 'utf8')),
  };
}

function main() {
  const skipGame = process.argv.includes('--skip-game');
  const url = gameServerUrl(process.env);
  const servers = gameServers(process.env);
  console.log(
    `site-build: ${process.env.VERCEL_ENV ?? 'local'} build; the page's game server is ${
      servers.length
        ? `whichever of ${servers.length} runs its build (else ${url})`
        : (url ?? 'not set')
    }`,
  );
  // the page reads the terrain from its packs: a pack out of step with its PNG must never be served
  const stale = checkPacks();
  if (stale.length > 0) {
    throw new Error(
      `${stale.join('; ')}: run \`node tools/terrain-pack.mjs\` and commit what it writes`,
    );
  }
  if (!skipGame) {
    run('pnpm', ['--filter', '@folktown/saltline', 'build'], {
      ...(url ? { VITE_GAME_SERVER_URL: url } : {}),
      VITE_GAME_SERVERS: servers.join(','),
    });
  }
  if (!existsSync(join(SITE_DIR, 'index.html'))) throw new Error(`no site in ${SITE_DIR}`);

  const bake = (name) => readFileSync(join(SITE_DIR, 'campus/hifi', name));
  const collisionJson = bake('collision.json'),
    collisionBin = bake('collision.bin.gz');
  const world = JSON.parse(collisionJson.toString('utf8')).sha256;
  if (typeof world !== 'string' || sha256(gunzipSync(collisionBin)) !== world) {
    throw new Error(
      "the site's collision.json does not describe its collision.bin.gz: run the Collision bake",
    );
  }

  // Built twice: once to learn what is in it, then with the version made from that. esbuild's output is the same
  // for the same input, so the second bundle differs from the first only in the version it carries.
  const tmp = mkdtempSync(join(tmpdir(), 'ft-site-server-'));
  try {
    const probe = buildServer('site-probe', join(tmp, 'probe/server.mjs'));
    const version = contentVersion(sha256(probe.data), world);
    const built = buildServer(version, join(tmp, 'out/server.mjs'));
    const out = join(SITE_DIR, 'server');
    mkdirSync(out, { recursive: true });
    copyFileSync(join(tmp, 'out/server.mjs'), join(out, 'server.mjs'));
    const commit = process.env.VERCEL_GIT_COMMIT_SHA || null;
    const manifest = manifestOf({
      version,
      commit,
      minNode: built.info.minNode,
      world,
      files: [
        { name: 'server.mjs', url: 'server/server.mjs', data: built.data },
        { name: 'collision.bin.gz', url: 'campus/hifi/collision.bin.gz', data: collisionBin },
        { name: 'collision.json', url: 'campus/hifi/collision.json', data: collisionJson },
      ],
    });
    writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    const mb = (statSync(join(out, 'server.mjs')).size / 1048576).toFixed(2);
    console.log(
      `site-build: game server ${version} (${mb} MB, world ${world.slice(0, 12)}) is in ${out}`,
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/** Whether this file is what `node` was started with; the path may reach it through a link. */
function startedDirectly() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (startedDirectly()) main();
