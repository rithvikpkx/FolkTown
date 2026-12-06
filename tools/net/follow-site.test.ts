/**
 * Tests for tools/net/follow-site.mjs: a folder with a game server in it, a local site that serves a list
 * (tools/net/site-build.mjs writes it), and stand-in game servers that are real processes, so a swap really drains
 * one and starts the next.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createFollower,
  FollowError,
  parseManifest,
  readDotEnv,
  restartDelayMs,
  sha256Of,
  siteOrigin,
} from './follow-site.mjs';
import { contentVersion, DEV_GAME_SERVER_URL, gameServerUrl, manifestOf } from './site-build.mjs';

type Follower = ReturnType<typeof createFollower>;

/** A stand-in game server: writes what happens to it into events.log, and stops on `drain` like the real one. */
function serverSource(tag: string, how: { crash?: boolean } = {}): string {
  return `import { appendFileSync } from 'node:fs';
const say = (line) => appendFileSync(new URL('./events.log', import.meta.url), line + '\\n');
${how.crash ? `say('crash ${tag}'); process.exit(1);` : ''}
say('start ${tag}');
process.stdin.setEncoding('utf8');
process.stdin.on('data', (text) => {
  for (const line of text.split('\\n')) {
    if (!line) continue;
    say('got ${tag} ' + line);
    if (line === 'drain') process.exit(0);
    if (line === 'die') process.exit(3);
  }
});
setInterval(() => {}, 1000);
`;
}

let dir = '';
let site: http.Server;
let origin = '';
let served = new Map<string, Buffer>();
let follower: Follower | null = null;
let lines: string[] = [];

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ft-follow-test-'));
  served = new Map();
  lines = [];
  site = http.createServer((req, res) => {
    const data = served.get(new URL(req.url ?? '/', 'http://x').pathname);
    if (!data) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200).end(data);
  });
  await new Promise<void>((done) => site.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
});

afterEach(async () => {
  await follower?.stop();
  follower = null;
  await new Promise((done) => site.close(done));
  rmSync(dir, { recursive: true, force: true });
});

const bake = (tag: string) => ({
  bin: Buffer.from(`collision ${tag} `.repeat(40)),
  json: Buffer.from(JSON.stringify({ sha256: tag })),
});

/** Puts a build on the site, as the site's build does: the bundle, the bake and the list. */
function publish(tag: string, how: { crash?: boolean; world?: string } = {}) {
  const world = bake(how.world ?? 'w1');
  const bundle = Buffer.from(serverSource(tag, how));
  const manifest = manifestOf({
    version: tag,
    commit: null,
    minNode: '20.12.0',
    world: how.world ?? 'w1',
    files: [
      { name: 'server.mjs', url: 'server/server.mjs', data: bundle },
      { name: 'collision.bin.gz', url: 'campus/hifi/collision.bin.gz', data: world.bin },
      { name: 'collision.json', url: 'campus/hifi/collision.json', data: world.json },
    ],
  });
  served.set('/server/server.mjs', bundle);
  served.set('/campus/hifi/collision.bin.gz', world.bin);
  served.set('/campus/hifi/collision.json', world.json);
  served.set('/server/manifest.json', Buffer.from(JSON.stringify(manifest)));
  return manifest;
}

/** Puts a build in the server's folder, as a deploy does. */
function deployed(tag: string, world = 'w1') {
  writeFileSync(join(dir, 'server.mjs'), serverSource(tag));
  writeFileSync(join(dir, 'collision.bin.gz'), bake(world).bin);
  writeFileSync(join(dir, 'collision.json'), bake(world).json);
}

function follow(over: Partial<Parameters<typeof createFollower>[0]> = {}): Follower {
  follower = createFollower({
    dir,
    site: origin,
    intervalMs: 3_600_000, // the tests look when they want to
    settleMs: 300,
    drainMs: 3000,
    log: (line: string) => lines.push(line),
    delay: () => 20,
    spawnServer: (cwd: string) =>
      spawn(process.execPath, ['server.mjs'], { cwd, stdio: ['pipe', 'ignore', 'ignore'] }),
    ...over,
  });
  return follower;
}

const events = () =>
  existsSync(join(dir, 'events.log'))
    ? readFileSync(join(dir, 'events.log'), 'utf8').split('\n').filter(Boolean)
    : [];

async function until(what: string, test: () => boolean, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (!test()) {
    if (Date.now() > end)
      throw new Error(
        `waited ${ms} ms for ${what}; events: ${events().join(' | ')}; log: ${lines.join(' | ')}`,
      );
    await new Promise((done) => setTimeout(done, 20));
  }
}

const serverFile = () => readFileSync(join(dir, 'server.mjs'), 'utf8');

describe('a server that follows a site', () => {
  it('leaves a deploy of the same build alone, then takes the next one: drain, swap, start', async () => {
    deployed('v1');
    publish('v1');
    const f = follow();
    f.start();
    await until('v1 to start', () => events().includes('start v1'));
    expect(await f.look()).toBe('same');
    expect(f.version).toBe('v1');
    expect(events()).toEqual(['start v1']); // not restarted

    publish('v2', { world: 'w2' });
    expect(await f.look()).toBe('swapped');
    expect(events()).toEqual(['start v1', 'got v1 drain', 'start v2']);
    expect(serverFile()).toBe(serverSource('v2'));
    expect(readFileSync(join(dir, 'collision.json'), 'utf8')).toBe('{"sha256":"w2"}');
    expect(readFileSync(join(dir, 'collision.bin.gz'))).toEqual(bake('w2').bin);
    expect(f.version).toBe('v2');
    expect(f.running).toBe(true);
    expect(await f.look()).toBe('same');
    expect(JSON.parse(readFileSync(join(dir, 'follow-state.json'), 'utf8'))).toEqual({
      version: 'v2',
      bad: null,
    });
  });

  it('fetches only what changed', async () => {
    deployed('v1');
    publish('v1');
    const fetched: string[] = [];
    const f = follow({
      fetch: ((url: string, init?: RequestInit) => {
        fetched.push(new URL(url).pathname);
        return fetch(url, init);
      }) as typeof fetch,
    });
    f.start();
    await until('v1 to start', () => events().includes('start v1'));
    publish('v2'); // the same bake
    expect(await f.look()).toBe('swapped');
    expect(fetched).toEqual(['/server/manifest.json', '/server/server.mjs']);
  });

  it('takes a build that does not stay up back out, and leaves it alone until the site has another', async () => {
    deployed('v1');
    publish('v1');
    const f = follow();
    f.start();
    await until('v1 to start', () => events().includes('start v1'));
    await f.look();

    publish('v2', { crash: true, world: 'w2' });
    expect(await f.look()).toBe('rolled-back');
    expect(serverFile()).toBe(serverSource('v1'));
    expect(readFileSync(join(dir, 'collision.json'), 'utf8')).toBe('{"sha256":"w1"}');
    expect(f.version).toBe('v1');
    await until('v1 to run again', () => events().filter((e) => e === 'start v1').length === 2);
    expect(events()).toEqual(['start v1', 'got v1 drain', 'crash v2', 'start v1']);
    expect(lines.join('\n')).toMatch(
      /v2 stopped 0 s after it started \(code 1\); going back to v1/,
    );

    expect(await f.look()).toBe('bad');
    expect(events()).toHaveLength(4); // the running server was not touched again

    publish('v3');
    expect(await f.look()).toBe('swapped');
    expect(events().slice(-2)).toEqual(['got v1 drain', 'start v3']);
  });

  it('does not take a file that is not what the list says, and keeps running', async () => {
    deployed('v1');
    publish('v1');
    const f = follow();
    f.start();
    await until('v1 to start', () => events().includes('start v1'));
    publish('v2');
    served.set('/server/server.mjs', Buffer.from(serverSource('vX'))); // as long as the list says, other bytes
    expect(await f.look()).toBe('failed');
    expect(lines.join('\n')).toMatch(
      /could not take v2: server\.mjs: its SHA-256 is not the list's/,
    );
    served.set('/server/server.mjs', Buffer.from(serverSource('longer')));
    expect(await f.look()).toBe('failed');
    expect(lines.join('\n')).toMatch(/server\.mjs: \d+ bytes, the list says \d+/);
    expect(serverFile()).toBe(serverSource('v1'));
    expect(events()).toEqual(['start v1']);
    expect(f.running).toBe(true);

    served.delete('/server/manifest.json'); // the site is being built, or is down
    expect(await f.look()).toBe('failed');
    expect(f.running).toBe(true);
  });

  it("goes back to the site's build after somebody deployed another one by hand", async () => {
    deployed('v1');
    publish('v1');
    let f = follow();
    f.start();
    await until('v1 to start', () => events().includes('start v1'));
    expect(await f.look()).toBe('same');
    await f.stop();

    deployed('by-hand'); // a deploy uploads its own build and starts everything again
    f = follow();
    expect(f.version).toBe('v1'); // what it remembers
    f.start();
    await until('the hand-deployed build to start', () => events().includes('start by-hand'));
    expect(await f.look()).toBe('swapped');
    expect(serverFile()).toBe(serverSource('v1'));
    expect(events().slice(-2)).toEqual(['got by-hand drain', 'start v1']);
  });

  it('starts a game server that stopped by itself again', async () => {
    deployed('v1');
    publish('v1');
    const f = follow();
    f.start();
    await until('v1 to start', () => events().includes('start v1'));
    expect(f.command('die')).toBe(true); // not the follower's own word: it goes to the game server
    await until('v1 to start again', () => events().filter((e) => e === 'start v1').length === 2);
    expect(events()).toEqual(['start v1', 'got v1 die', 'start v1']);
    expect(lines.join('\n')).toMatch(/stopped by itself \(code 3\)/);
  });

  it('answers `follow` itself, hands `drain` and `stop` to its caller, and drains when stopped', async () => {
    deployed('v1');
    publish('v1');
    const f = follow();
    f.start();
    await until('v1 to start', () => events().includes('start v1'));
    await f.look();
    lines = [];
    expect(f.command('follow')).toBe(true);
    expect(lines[0]).toMatch(new RegExp(`^site ${origin}; running v1; 1 looks`));
    expect(f.command('drain')).toBe(false);
    expect(f.command(' Stop ')).toBe(false);
    await f.stop();
    expect(events()).toEqual(['start v1', 'got v1 drain']);
    expect(f.running).toBe(false);
    expect(await f.look()).toBe('busy');
  });

  it('looks by itself: first after firstLookMs, then every intervalMs', async () => {
    deployed('v1');
    publish('v2');
    const f = follow({ firstLookMs: 150, intervalMs: 100 });
    f.start();
    await until('v2 to replace v1', () => events().includes('start v2'));
    publish('v3');
    await until('v3 to replace v2', () => events().includes('start v3'));
    expect(f.version === 'v2' || f.version === 'v3').toBe(true);
  });
});

describe('the list a follower accepts', () => {
  const good = () => publish('site-0123456789ab');

  it('reads what the site build writes', () => {
    const list = parseManifest(good(), 'https://dev.example');
    expect(list.version).toBe('site-0123456789ab');
    expect(list.world).toBe('w1');
    expect(list.files.map((f) => [f.name, f.url])).toEqual([
      ['server.mjs', 'https://dev.example/server/server.mjs'],
      ['collision.bin.gz', 'https://dev.example/campus/hifi/collision.bin.gz'],
      ['collision.json', 'https://dev.example/campus/hifi/collision.json'],
    ]);
    expect(list.files[0].sha256).toBe(sha256Of(Buffer.from(serverSource('site-0123456789ab'))));
  });

  it('refuses a list that could write or fetch anything else', () => {
    const bad = (change: (m: ReturnType<typeof good>) => void) => {
      const m = good();
      change(m);
      return () => parseManifest(m, 'https://dev.example');
    };
    expect(bad((m) => (m.files[0].name = '../server.mjs'))).toThrow(FollowError);
    expect(bad((m) => (m.files[0].name = '.env'))).toThrow(/does not follow/);
    expect(bad((m) => (m.files[0].url = 'https://elsewhere.example/server.mjs'))).toThrow(
      /not on the site/,
    );
    expect(bad((m) => (m.files[0].url = '//elsewhere.example/server.mjs'))).toThrow(
      /not on the site/,
    );
    expect(bad((m) => (m.files[1].name = 'server.mjs'))).toThrow(/twice/);
    expect(bad((m) => m.files.pop())).toThrow(/does not name collision\.json/);
    expect(bad((m) => (m.files[0].sha256 = 'abc'))).toThrow(/SHA-256/);
    expect(bad((m) => (m.files[0].bytes = 0))).toThrow(/size/);
    expect(bad((m) => (m.version = 'a b'))).toThrow(/version/);
    expect(() => parseManifest(null, 'https://dev.example')).toThrow(FollowError);
    expect(() => parseManifest({ version: 'v1' }, 'https://dev.example')).toThrow(/no files/);
  });

  it('takes a site only over https, except on this machine', () => {
    expect(siteOrigin('https://dev.example/some/page')).toBe('https://dev.example');
    expect(siteOrigin(' http://127.0.0.1:4173 ')).toBe('http://127.0.0.1:4173');
    expect(() => siteOrigin('http://dev.example')).toThrow(/https/);
    expect(() => siteOrigin('dev.example')).toThrow(FollowError);
    expect(() => siteOrigin(undefined)).toThrow(/FOLLOW_SITE/);
  });

  it('reads the .env a deploy writes, and waits longer after each crash in a row', () => {
    const file = join(dir, '.env');
    writeFileSync(
      file,
      '# Written by the deploy\nFOLLOW_SITE=\'https://dev.example\'\nFOLLOW_INTERVAL_S="30"\nPLAIN=1\n',
    );
    expect(readDotEnv(file)).toEqual({
      FOLLOW_SITE: 'https://dev.example',
      FOLLOW_INTERVAL_S: '30',
      PLAIN: '1',
    });
    expect(readDotEnv(join(dir, 'none'))).toEqual({});
    expect([1, 2, 3, 4, 5, 6, 60].map(restartDelayMs)).toEqual([
      1000, 2000, 5000, 10_000, 20_000, 30_000, 30_000,
    ]);
  });
});

describe('the site build', () => {
  it('points a preview at the dev server and leaves production as it is set', () => {
    expect(
      gameServerUrl({ VERCEL_ENV: 'preview', VITE_GAME_SERVER_URL: 'wss://live.example:1' }),
    ).toBe(DEV_GAME_SERVER_URL);
    expect(
      gameServerUrl({
        VERCEL_ENV: 'preview',
        VITE_GAME_SERVER_URL_PREVIEW: 'wss://other.example:2',
      }),
    ).toBe('wss://other.example:2');
    expect(
      gameServerUrl({ VERCEL_ENV: 'production', VITE_GAME_SERVER_URL: 'wss://live.example:1' }),
    ).toBe('wss://live.example:1');
    expect(gameServerUrl({ VITE_GAME_SERVER_URL: 'wss://live.example:1' })).toBe(
      'wss://live.example:1',
    );
    expect(gameServerUrl({})).toBeUndefined();
    expect(DEV_GAME_SERVER_URL).toMatch(/^wss:\/\/[a-z0-9.-]+:\d+$/);
  });

  it('gives the same build the same version, and another build or bake another', () => {
    const v = contentVersion('a'.repeat(64), 'b'.repeat(64));
    expect(v).toMatch(/^site-[0-9a-f]{12}$/);
    expect(contentVersion('a'.repeat(64), 'b'.repeat(64))).toBe(v);
    expect(contentVersion('c'.repeat(64), 'b'.repeat(64))).not.toBe(v);
    expect(contentVersion('a'.repeat(64), 'c'.repeat(64))).not.toBe(v);
  });
});
