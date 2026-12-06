/**
 * Tests for tools/net/test-server.mjs against a real git repository on disk (so claims are real refs, pushed and
 * deleted with git) and a local web server standing in for the previews and the servers' /healthz.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { claimRef, hostPattern } from './follow-site.mjs';
import {
  branchHost,
  createPool,
  healthUrlOf,
  loadRegistry,
  main,
  PoolError,
  sitePattern,
} from './test-server.mjs';

const registry = {
  repo: 'https://github.com/team/game',
  project: 'game',
  scope: 'team',
  servers: [
    { slot: 'dev', url: 'wss://dev.game.test:2089', id: 'aaaa1111', follows: 'dev' },
    { slot: 't1', url: 'wss://pool.game.test:4001', id: 'bbbb2222' },
    { slot: 't2', url: 'wss://pool.game.test:4002', id: 'cccc3333' },
  ],
};

let root = '';
let work = '';
let web: http.Server;
let base = '';
/** What the local web server answers: path → JSON. */
let pages = new Map<string, unknown>();
let lines: string[] = [];

const git = (args: string[], cwd = work) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function commit(file: string, text: string): string {
  writeFileSync(join(work, file), text);
  git(['add', file]);
  git(['commit', '--quiet', '-m', `change ${file}`]);
  return git(['rev-parse', 'HEAD']).trim();
}

/** A branch off `from` with one commit of its own, pushed. */
function branch(name: string, from = 'dev'): string {
  git(['checkout', '--quiet', '-b', name, from]);
  const sha = commit(`${name.replaceAll('/', '-')}.txt`, name);
  git(['push', '--quiet', 'origin', name]);
  return sha;
}

const remoteRefs = () =>
  git(['ls-remote', 'origin', 'refs/test-servers/*'])
    .split('\n')
    .filter(Boolean)
    .map((line) => line.split(/\s+/)[1])
    .sort();

const host = (name: string) => branchHost(registry, name);

function pool(over: Record<string, unknown> = {}) {
  return createPool({
    registry,
    git: (args: string[]) => git(args),
    log: (line: string) => lines.push(line),
    sleep: async () => {},
    siteOf: (h: string) => `${base}/sites/${h}`,
    healthOf: (s: { slot: string }) => `${base}/health/${s.slot}`,
    ...over,
  } as Parameters<typeof createPool>[0]);
}

/** What a preview serves and what a server says, for the waits. */
const preview = (name: string, version: string, commitSha: string) =>
  pages.set(`/sites/${host(name)}/server/manifest.json`, {
    version,
    commit: commitSha,
    world: 'w'.repeat(64),
  });
const serverSays = (slot: string, body: unknown) => pages.set(`/health/${slot}`, body);

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'ft-pool-test-'));
  work = join(root, 'work');
  mkdirSync(work);
  git(['init', '--quiet', '--bare', join(root, 'remote.git')], root);
  git(['init', '--quiet', '-b', 'main']);
  git(['config', 'user.email', 'test@example.com']);
  git(['config', 'user.name', 'Test']);
  git(['config', 'commit.gpgsign', 'false']);
  git(['remote', 'add', 'origin', join(root, 'remote.git')]);
  commit('readme.txt', 'one');
  git(['push', '--quiet', 'origin', 'main']);
  git(['checkout', '--quiet', '-b', 'dev']);
  commit('dev.txt', 'dev');
  git(['push', '--quiet', 'origin', 'dev']);
  pages = new Map();
  lines = [];
  web = http.createServer((req, res) => {
    const body = pages.get(new URL(req.url ?? '/', 'http://x').pathname);
    res
      .writeHead(body ? 200 : 404, { 'content-type': 'application/json' })
      .end(JSON.stringify(body ?? null));
  });
  await new Promise<void>((done) => web.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(web.address() as AddressInfo).port}`;
});

afterEach(async () => {
  await new Promise((done) => web.close(done));
  rmSync(root, { recursive: true, force: true });
});

describe('claiming a test server', () => {
  it('takes the first free server for a pushed branch, once', async () => {
    const sha = branch('ojas/dorms');
    const p = pool();
    expect(await p.up({ branch: 'ojas/dorms', waitS: 0 })).toEqual({
      slot: 't1',
      url: 'wss://pool.game.test:4001',
      site: `${base}/sites/game-git-ojas-dorms-team.vercel.app`,
      ready: false,
    });
    expect(remoteRefs()).toEqual([claimRef('t1', 'game-git-ojas-dorms-team.vercel.app')]);
    expect(git(['ls-remote', 'origin', 'refs/test-servers/*'])).toContain(sha);
    expect(lines).toContain("t1 is now ojas/dorms's: wss://pool.game.test:4001");

    expect((await p.up({ branch: 'ojas/dorms', waitS: 0 })).slot).toBe('t1'); // it holds one already
    expect(remoteRefs()).toHaveLength(1);
    expect(lines).toContain('ojas/dorms already holds t1.');
  });

  it('needs the branch on the remote, and gives dev its own server', async () => {
    git(['checkout', '--quiet', '-b', 'local-only']);
    await expect(pool().up({ branch: 'local-only', waitS: 0 })).rejects.toThrow(/push it first/);
    await expect(pool().up({ branch: 'HEAD', waitS: 0 })).rejects.toThrow(PoolError);
    expect(await pool().up({ branch: 'dev', waitS: 0 })).toMatchObject({
      slot: 'dev',
      ready: true,
    });
    expect(remoteRefs()).toEqual([]);
  });

  it("takes no server when one already runs the branch's build", async () => {
    const sha = branch('ui-only');
    preview('ui-only', 'site-aaaaaaaaaaaa', sha);
    serverSays('dev', { ok: true, version: 'site-aaaaaaaaaaaa', players: 0 });
    expect(await pool().up({ branch: 'ui-only', waitS: 0 })).toMatchObject({
      slot: null,
      url: 'wss://dev.game.test:2089',
      ready: true,
    });
    expect(remoteRefs()).toEqual([]);
    expect(lines.join('\n')).toMatch(
      /dev at .* already runs this branch's build \(site-aaaaaaaaaaaa\)/,
    );
  });

  it('waits for the preview to be built from the pushed commit, then for the server to take it', async () => {
    const sha = branch('map/tunnels');
    const steps = [
      () => preview('map/tunnels', 'site-old000000000', 'f'.repeat(40)), // the preview of an older push
      () => preview('map/tunnels', 'site-new000000000', sha),
      () => serverSays('t1', { ok: true, idle: true, version: 'idle' }),
      () =>
        serverSays('t1', {
          ok: true,
          version: 'site-new000000000',
          world: 'w'.repeat(64),
          players: 0,
        }),
    ];
    const p = pool({ sleep: async () => void steps.shift()?.() });
    expect(await p.up({ branch: 'map/tunnels', waitS: 60 })).toMatchObject({
      slot: 't1',
      ready: true,
    });
    const text = lines.join('\n');
    expect(text).toMatch(/it has no server\/manifest\.json yet/);
    expect(text).toContain(
      `Waiting for Vercel to build ${sha.slice(0, 8)}: the preview is still on ffffffff.`,
    );
    expect(text).toMatch(/Waiting for t1 to take site-new000000000: it says idle\./);
    expect(text).toMatch(
      /Ready: t1 runs site-new000000000 \(world wwwwwwww\)\. Open .* and play online\./,
    );
  });

  it('says so when it is still not ready, and keeps the claim', async () => {
    branch('slow');
    const p = pool();
    const realNow = Date.now;
    let t = realNow();
    Date.now = () => (t += 4000);
    try {
      expect(await p.up({ branch: 'slow', waitS: 10 })).toMatchObject({ slot: 't1', ready: false });
    } finally {
      Date.now = realNow;
    }
    expect(lines.at(-1)).toMatch(/Still not ready after 10 s\. The claim stays/);
    expect(remoteRefs()).toHaveLength(1);
  });

  it('gives each branch its own server and says who holds them when none is left', async () => {
    branch('a');
    branch('b');
    branch('c');
    const p = pool();
    expect((await p.up({ branch: 'a', waitS: 0 })).slot).toBe('t1');
    expect((await p.up({ branch: 'b', waitS: 0 })).slot).toBe('t2');
    await expect(p.up({ branch: 'c', waitS: 0 })).rejects.toThrow(
      /Every test server is taken \(t1: a, t2: b\)\. Ask for one back/,
    );
  });

  it('takes another server when somebody claims the same one in the same moment', async () => {
    branch('zed');
    const rival = claimRef('t1', 'game-git-abe-team.vercel.app');
    let raced = false;
    const p = pool({
      git: (args: string[]) => {
        const out = git(args);
        if (!raced && args[0] === 'push' && args.at(-1)?.includes('refs/test-servers/t1/')) {
          raced = true;
          git(['push', '--quiet', 'origin', `HEAD:${rival}`]); // the other person's claim lands too
        }
        return out;
      },
    });
    expect((await p.up({ branch: 'zed', waitS: 0 })).slot).toBe('t2');
    expect(remoteRefs()).toEqual([rival, claimRef('t2', host('zed'))].sort());
    expect(lines).toContain('t1 was taken in the same moment; trying the next one.');
  });
});

describe('giving a test server back', () => {
  it('releases by branch or by slot', async () => {
    branch('a');
    branch('b');
    const p = pool();
    await p.up({ branch: 'a', waitS: 0 });
    await p.up({ branch: 'b', waitS: 0 });
    expect(await p.down({ branch: 'a' })).toEqual([claimRef('t1', host('a'))]);
    expect(remoteRefs()).toEqual([claimRef('t2', host('b'))]);
    expect(lines.at(-1)).toBe("Gave t1 back (it was a's). It stops within a minute.");
    expect(await p.down({ slot: 't2' })).toHaveLength(1);
    expect(remoteRefs()).toEqual([]);
    expect(await p.down({ branch: 'a' })).toEqual([]);
    expect(lines.at(-1)).toBe('a holds no test server.');
    expect(await p.down({ slot: 't2' })).toEqual([]);
    expect(lines.at(-1)).toBe('Nobody holds t2.');
  });

  it('sweeps the servers of branches that are merged or gone, before claiming', async () => {
    branch('merged-one');
    branch('gone-one');
    branch('still-going');
    const p = pool();
    await p.up({ branch: 'merged-one', waitS: 0 }); // t1
    await p.up({ branch: 'gone-one', waitS: 0 }); // t2
    git(['checkout', '--quiet', 'dev']);
    git(['merge', '--quiet', '--no-ff', '-m', 'merge', 'merged-one']);
    git(['push', '--quiet', 'origin', 'dev']);
    git(['push', '--quiet', 'origin', ':refs/heads/gone-one']);

    // with both servers held by branches nobody needs, a new claim still gets one
    expect((await p.up({ branch: 'still-going', waitS: 0 })).slot).toBe('t1');
    expect(remoteRefs()).toEqual([claimRef('t1', host('still-going'))]);
    expect(lines).toContain('gave t1 back: merged-one is merged into dev');
    expect(lines).toContain('gave t2 back: its branch is gone');

    expect(await p.sweep()).toEqual([]); // a branch with work of its own keeps its server
    expect(remoteRefs()).toHaveLength(1);
  });

  it('never sweeps a claim made for dev or main themselves', async () => {
    git(['push', '--quiet', 'origin', `HEAD:${claimRef('t2', host('dev'))}`]);
    expect(await pool().sweep()).toEqual([]);
    expect(remoteRefs()).toEqual([claimRef('t2', host('dev'))]);
  });
});

describe('status', () => {
  it('shows who holds each server and what it runs', async () => {
    branch('a');
    const p = pool();
    await p.up({ branch: 'a', waitS: 0 });
    serverSays('dev', {
      ok: true,
      version: 'site-dev000000000',
      world: 'abcdef0123456789',
      players: 2,
    });
    serverSays('t1', { ok: true, idle: true, version: 'idle', bad: 'site-bad000000000' });
    lines = [];
    const rows = await p.status();
    expect(rows.map((r) => [r.slot, r.branch, r.standing])).toEqual([
      ['dev', 'dev', true],
      ['t1', 'a', false],
      ['t2', null, false],
    ]);
    expect(lines[0]).toMatch(/^slot\s+address\s+held by\s+runs$/);
    expect(lines[1]).toMatch(
      /^dev\s+wss:\/\/dev\.game\.test:2089\s+dev \(always\)\s+site-dev000000000, world abcdef01, 2 players$/,
    );
    expect(lines[2]).toMatch(/^t1\s+.*\s+a\s+idle: site-bad000000000 did not stay up$/);
    expect(lines[3]).toMatch(/^t2\s+.*\s+free\s+answers 404$/);
  });
});

describe('names and the list of servers', () => {
  const real = { repo: 'x', project: 'folktown', scope: 'rithvikpkx-7614s-projects', servers: [] };

  it("names a branch's preview the way Vercel does, cutting a long one short", () => {
    expect(branchHost(real, 'dev')).toBe('folktown-git-dev-rithvikpkx-7614s-projects.vercel.app');
    expect(branchHost(real, 'ojas/Dorms_North')).toBe(
      'folktown-git-ojas-dorms-north-rithvikpkx-7614s-projects.vercel.app',
    );
    // checked against the live preview of this branch on 5 December 2026
    expect(branchHost(real, 'claude/purdue-shooter-simplify-7d3aa1')).toBe(
      'folktown-git-claude-purdue-sho-9ef1b1-rithvikpkx-7614s-projects.vercel.app',
    );
    expect(healthUrlOf('wss://folktown.duckdns.org:4553')).toBe(
      'https://folktown.duckdns.org:4553/healthz',
    );
    expect(healthUrlOf('ws://127.0.0.1:8787')).toBe('http://127.0.0.1:8787/healthz');
  });

  it('ships a list whose servers a follower would accept claims for', () => {
    const list = loadRegistry();
    expect(list.repo).toBe('https://github.com/rithvikpkx/FolkTown');
    const allowed = hostPattern(sitePattern(list));
    for (const name of ['dev', 'ojas/dorms-north', 'claude/purdue-shooter-simplify-7d3aa1']) {
      expect(allowed(branchHost(list, name))).toBe(true);
    }
    expect(list.servers.filter((s) => s.follows).map((s) => s.follows)).toEqual(['dev']);
    expect(list.servers.filter((s) => !s.follows).length).toBeGreaterThanOrEqual(2);
    for (const s of list.servers) expect(s.url).toMatch(/^wss:\/\/[a-z0-9.-]+:\d+$/);
  });

  it('refuses a list it cannot use', () => {
    const file = join(root, 'servers.json');
    const write = (json: unknown) => writeFileSync(file, JSON.stringify(json));
    write({ ...registry, servers: [{ slot: 't1', url: 'https://x.test' }] });
    expect(() => loadRegistry(file)).toThrow(/ws:\/\/ or wss:\/\//);
    write({ ...registry, servers: [registry.servers[1], registry.servers[1]] });
    expect(() => loadRegistry(file)).toThrow(/its own short "slot" name/);
    write({ ...registry, scope: '' });
    expect(() => loadRegistry(file)).toThrow(/"scope" is missing/);
  });
});

describe('command line', () => {
  const run = async (argv: string[]) => {
    const seen = { out: [] as string[], err: [] as string[] };
    const code = await main(argv, {
      registry,
      cwd: work,
      log: (line: string) => seen.out.push(line),
      err: (line: string) => seen.err.push(line),
      pool: {
        sleep: async () => {},
        siteOf: (h: string) => `${base}/sites/${h}`,
        healthOf: (s: { slot: string }) => `${base}/health/${s.slot}`,
      },
    });
    return { code, out: seen.out.join('\n'), err: seen.err.join('\n') };
  };

  it('claims for the branch that is checked out, reports, and releases', async () => {
    branch('feature');
    expect(await run(['up', '--wait', '0'])).toMatchObject({
      code: 0,
      out: expect.stringContaining("t1 is now feature's"),
    });
    const status = await run(['status']);
    expect(status.code).toBe(0);
    expect(status.out).toMatch(/t1\s+.*\s+feature\s+answers 404/);
    expect(await run(['down'])).toMatchObject({
      code: 0,
      out: expect.stringContaining('Gave t1 back'),
    });
    expect(remoteRefs()).toEqual([]);
  });

  it('exits 1 when the server is not ready in time or the branch is not pushed, 2 on misuse', async () => {
    branch('feature');
    const realNow = Date.now;
    let t = realNow();
    Date.now = () => (t += 4000);
    try {
      expect((await run(['up', '--wait', '5'])).code).toBe(1);
    } finally {
      Date.now = realNow;
    }
    expect(await run(['up', '--branch', 'nowhere', '--wait', '0'])).toMatchObject({
      code: 1,
      err: expect.stringContaining('nowhere is not on origin yet: push it first'),
    });
    expect((await run(['up', '--wait', 'soon'])).code).toBe(1);
    expect((await run(['fly'])).code).toBe(2);
    expect((await run([])).code).toBe(2);
    expect((await run(['--bogus'])).code).toBe(2);
    expect(await run(['--help'])).toMatchObject({
      code: 0,
      out: expect.stringContaining('pnpm test-server'),
    });
    expect(await run(['deploy'])).toMatchObject({
      code: 1,
      err: expect.stringContaining('--env-file'),
    });
  });
});
