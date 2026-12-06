/**
 * Tests for tools/net/deploy-danbot.mjs against tools/net/helpers/fake-panel.mjs: whole deploys to
 * fake AIO and Node.js servers (editable, locked and hidden startup variables, a console-only
 * shell, Wings' crash detection, an old process that ignores `drain`), retries, the command line
 * and the helpers. The fake runs the uploaded stub bundle as a real process, so /healthz answers
 * come from whatever was deployed.
 */
import { execFileSync } from 'node:child_process';
import { createHash, generateKeyPairSync } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_ORIGINS } from '../../packages/server/src/config.ts';
import { BAKE_VERSION } from '../../packages/sim/src/saltline/bake.ts';
import {
  allowedOrigins,
  awaitNewBuild,
  buildServerEnv,
  CLOUDFLARE_FALLBACK,
  checkCertPair,
  checkCollisionFiles,
  compareVersions,
  DEFAULT_TIMINGS,
  DeployError,
  drainPower,
  FOLLOWER_NAME,
  followSettings,
  main,
  nsCheck,
  parseEnvText,
  planLayout,
  probeHost,
  REPO_ROOT,
  repoRoots,
  runDeploy,
  SERVER_DEFAULT_ORIGINS,
  siteDomain,
  startPower,
  upsertEnvFile,
  versionFromBundle,
} from './deploy-danbot.mjs';
import { FAKE_CLOUDFLARE_RANGES, startFakePanel, stubServerSource } from './helpers/fake-panel.mjs';
import { ACCEPT, createPanelClient, PanelError, USER_AGENT } from './pterodactyl.mjs';
import { manifestOf } from './site-build.mjs';

type FakePanel = Awaited<ReturnType<typeof startFakePanel>>;
type FakeOptions = NonNullable<Parameters<typeof startFakePanel>[0]>;
type StubOptions = Parameters<typeof stubServerSource>[0];
type DeployOptions = NonNullable<Parameters<typeof runDeploy>[0]>;

// Short waits, so a whole deploy takes a second or two.
const TIMINGS = {
  pollMs: 100,
  statePollMs: 50,
  drainWaitMs: 2000,
  exitGraceMs: 600,
  panelCacheMs: 2500,
  blindDrainMs: 300,
  launchDelayMs: 50,
  startWaitMs: 5000,
  killWaitMs: 3000,
  stopWaitMs: 3000,
  forceAfterMs: 3000,
  healthTimeoutMs: 15_000,
  crashGraceMs: 1500,
  healthRequestMs: 2000,
  retryBaseMs: 5,
};

let work = '';
let envFile = '';
let collisionDir = '';
let fake: FakePanel | null = null;
let bundles = 0;

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'ft-deploy-test-'));
  envFile = join(work, '.env.deploy');
  collisionDir = join(work, 'hifi');
  mkdirSync(collisionDir);
  writeCollision(collisionDir);
});

afterEach(async () => {
  await fake?.close();
  fake = null;
  rmSync(work, { recursive: true, force: true });
});

/** Small collision files in the bake's format: gzip, and JSON with the unzipped SHA-256. */
function writeCollision(dir: string, meta: Record<string, unknown> = {}): void {
  const raw = Buffer.from('FTCB test collision data. '.repeat(64));
  writeFileSync(join(dir, 'collision.bin.gz'), gzipSync(raw));
  const sha256 = createHash('sha256').update(raw).digest('hex');
  const json = {
    format: 'FTCB',
    version: BAKE_VERSION,
    sha256,
    sizes: { raw: raw.length },
    ...meta,
  };
  writeFileSync(join(dir, 'collision.json'), JSON.stringify(json));
}

function writeBundle(stub: StubOptions): string {
  bundles++;
  const file = join(work, `bundle-${bundles}.mjs`);
  writeFileSync(file, stubServerSource(stub));
  return file;
}

/** Starts the fake and writes .env.deploy for it, as the setup script would. */
async function startPanel(
  opts: FakeOptions = {},
  extra: Record<string, string> = {},
): Promise<FakePanel> {
  const panel = await startFakePanel(opts);
  fake = panel;
  const settings: Record<string, string> = {
    DBH_PANEL_URL: panel.url,
    DBH_API_KEY: panel.apiKey,
    DBH_SERVER_ID: panel.serverId,
    CLOUDFLARE_IPS_URL: panel.cloudflareIpsUrl,
    ...extra,
  };
  for (const [key, value] of Object.entries(settings)) upsertEnvFile(envFile, key, value);
  return panel;
}

/** Deploys a stub bundle; a failure carries the deploy's log and the server's console. */
async function deploy(stub: StubOptions, opts: DeployOptions = {}) {
  const logs: string[] = [];
  const warnings: string[] = [];
  try {
    const result = await runDeploy({
      envFile,
      env: {},
      bundle: writeBundle(stub),
      collisionDir,
      timings: TIMINGS,
      log: (line: string) => logs.push(line),
      warn: (line: string) => warnings.push(line),
      ...opts,
    });
    return { result, logs, warnings, text: [...logs, ...warnings].join('\n') };
  } catch (e) {
    const err = e as Error;
    err.message +=
      `\n--- deploy log ---\n${[...logs, ...warnings].join('\n')}` +
      `\n--- server console ---\n${fake?.consoleLines.join('\n')}`;
    throw err;
  }
}

async function healthOf(panel: FakePanel): Promise<{ version: string; node: string }> {
  const res = await fetch(`http://127.0.0.1:${panel.gamePort}/healthz`);
  return res.json();
}

function serverEnv(panel: FakePanel, path = '/.env'): Record<string, string> {
  return parseEnvText(panel.readFile(path) ?? '');
}

function count(panel: FakePanel, method: string, suffix: string): number {
  return panel.requests.filter((r) => r.method === method && r.path.endsWith(suffix)).length;
}

/** A command-line run's io, collecting what it prints. */
function capture() {
  const seen = { out: '', err: '' };
  const io = {
    stdout: { write: (s: string) => (seen.out += s) },
    stderr: { write: (s: string) => (seen.err += s) },
    env: {},
    timings: TIMINGS,
  };
  return { io, seen };
}

/**
 * A self-signed stand-in for a Cloudflare origin certificate (or, with another SUBJECT, for one
 * from another CA), or null without openssl.
 */
function makeCert(
  dir: string,
  subject = '/O=CloudFlare, Inc./OU=CloudFlare Origin CA/CN=example.test',
): { cert: string; key: string } | null {
  const cert = join(dir, 'origin-cert.pem');
  const key = join(dir, 'origin-key.pem');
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
        '90',
        '-subj',
        subject,
        '-addext',
        'subjectAltName=DNS:*.example.test,DNS:example.test',
      ],
      { stdio: 'ignore' },
    );
    return { cert, key };
  } catch {
    return null;
  }
}

describe('deploy to an AIO server', () => {
  // Wings' "restart" never reaches node on the AIO image: 10 minutes of 'stopping', then a kill.
  afterEach(() => {
    expect(fake?.consoleLines ?? []).not.toContain('[Pterodactyl Daemon]: power restart');
  });

  it('sets STARTUP_CMD, uploads, writes .env, starts; a redeploy drains and starts', async () => {
    const panel = await startPanel({ type: 'aio' });
    panel.power('start'); // a new AIO server sits at a bash prompt, which the first deploy kills
    await panel.waitForState('running');

    const first = await deploy({ version: 'v1' });
    expect(first.result).toMatchObject({
      type: 'aio',
      entry: 'server.mjs',
      dir: '/',
      action: 'kill-start',
      version: 'v1',
      url: `ws://127.0.0.1:${panel.gamePort}`,
      healthUrl: `http://127.0.0.1:${panel.gamePort}/healthz`,
    });
    expect(panel.variableValue).toBe('node server.mjs');
    expect(panel.listFiles()).toEqual([
      '/.env',
      '/collision.bin.gz',
      '/collision.json',
      '/server.mjs',
    ]);
    const env = serverEnv(panel);
    expect(env.ALLOWED_ORIGINS.split(',')).toContain('https://folktown.rithvik.si');
    expect(env.TRUSTED_PROXIES).toBeUndefined(); // nothing sits in front of a plain ws:// server
    const token = parseEnvText(readFileSync(envFile, 'utf8')).METRICS_TOKEN;
    expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(env.METRICS_TOKEN).toBe(token);
    expect((await healthOf(panel)).version).toBe('v1');
    expect(first.text).toContain("didn't answer before the drain");
    expect(first.text).toMatch(/still running [\d.]+ s after the first panel read, past its cache/);

    const second = await deploy({ version: 'v2' });
    expect(second.result).toMatchObject({ action: 'start', version: 'v2' });
    expect(second.text).toMatch(/sent "drain"[\s\S]*stopped after/);
    expect(serverEnv(panel).METRICS_TOKEN).toBe(token); // generated once, then reused
    expect((await healthOf(panel)).version).toBe('v2');
    expect(count(panel, 'PUT', '/startup/variable')).toBe(1); // already right the second time

    // Every panel call has DBH's User-Agent, the API's Accept header and the key; the signed
    // Wings URL gets no key. The key is never printed.
    const api = panel.requests.filter((r) => r.path.startsWith('/api/client'));
    expect(api.length).toBeGreaterThan(10);
    for (const r of api) {
      expect(r).toMatchObject({
        userAgent: USER_AGENT,
        accept: ACCEPT,
        authorization: `Bearer ${panel.apiKey}`,
      });
    }
    const uploads = panel.requests.filter((r) => r.path === '/upload/file');
    expect(uploads).toHaveLength(2);
    for (const r of uploads) expect(r).toMatchObject({ userAgent: 'DBH', authorization: '' });
    expect(first.text + second.text).not.toContain(panel.apiKey);

    const c = capture();
    expect(await main(['health', '--env-file', envFile], c.io)).toBe(0);
    expect(c.seen.out).toMatch(/^ok: version v2, Node v\d+/);
  });

  it('types the start command on a locked bash console, and again after a redeploy', async () => {
    const panel = await startPanel({ type: 'aio', value: 'bash', locked: true });
    panel.power('start');
    await panel.waitForState('running');

    const first = await deploy({ version: 'c1' });
    expect(first.result).toMatchObject({ action: 'console', entry: 'server.mjs', dir: '/' });
    expect(first.text).toContain('types "node server.mjs" on the console');
    const second = await deploy({ version: 'c2' });
    expect(second.result).toMatchObject({ action: 'console', version: 'c2' });
    expect(count(panel, 'PUT', '/startup/variable')).toBe(0);
    expect(panel.consoleLines.filter((l) => l === '> drain')).toHaveLength(2);
    expect(panel.consoleLines.filter((l) => l === '> node server.mjs')).toHaveLength(2);
    expect((await healthOf(panel)).version).toBe('c2');
  });

  it('reads a locked, hidden STARTUP_CMD from the rendered startup command', async () => {
    const panel = await startPanel({
      type: 'aio',
      value: 'node server.mjs',
      locked: true,
      hidden: true,
    });
    const { result } = await deploy({ version: 'h1' });
    expect(result).toMatchObject({ entry: 'server.mjs', action: 'start', version: 'h1' });
    expect(count(panel, 'PUT', '/startup/variable')).toBe(0);
  });

  it('notices when Wings restarts the drained server by itself', async () => {
    const panel = await startPanel({ type: 'aio', autoRestart: true });
    await deploy({ version: 'a1' });
    const { result, text } = await deploy({ version: 'a2' });
    expect(result).toMatchObject({ action: 'auto-restart', version: 'a2' });
    expect(text).toContain('started the new files by itself');
    expect(count(panel, 'POST', '/power')).toBe(1); // only the first deploy's start
    expect((await healthOf(panel)).version).toBe('a2');
  });

  it('sends "start" when the old process exits and the cached panel hides Wings', async () => {
    const panel = await startPanel({ type: 'aio' });
    await deploy({ version: 'e1' });
    panel.cacheResources(5000); // the panel still says running, with the old uptime
    const { result, text } = await deploy({ version: 'e2' });
    expect(result).toMatchObject({ action: 'start', version: 'e2' });
    expect(text).toMatch(/\/healthz stopped answering after [\d.]+ s\n/);
    expect(text).toContain(
      'exited; no sign of Wings starting it again within 0.6 s, so sent "start"',
    );
    expect(count(panel, 'POST', '/power')).toBe(2); // each deploy's start
    expect((await healthOf(panel)).version).toBe('e2');
  });

  it('kills and starts the server when the old process ignores drain', async () => {
    const panel = await startPanel({ type: 'aio' });
    await deploy({ version: 'i1', ignoreDrain: true });
    const { result, text } = await deploy({ version: 'i2' });
    expect(result).toMatchObject({ action: 'kill-start', version: 'i2' });
    expect(text).toMatch(/still running after 2\.0 s\n\[6\/7\] Start\n {2}so it gets killed \(/);
    expect(panel.consoleLines).toContain('[Pterodactyl Daemon]: power kill');
    expect((await healthOf(panel)).version).toBe('i2');
  });

  it('fails when the new build exits at startup', async () => {
    await startPanel({ type: 'aio' });
    await expect(deploy({ version: 'x1', crash: true })).rejects.toThrow(
      /stopped instead of starting/,
    );
  });

  it('fails when the new build runs on Node older than 20.12', async () => {
    await startPanel({ type: 'aio' });
    await expect(deploy({ version: 'o1', reportNode: 'v20.11.1' })).rejects.toThrow(
      /runs on Node v20\.11\.1; it needs 20\.12\.0/,
    );
  });

  it('refuses a bundle that disagrees with its build.json, before any panel call', async () => {
    const panel = await startPanel({ type: 'aio' });
    writeFileSync(join(work, 'build.json'), JSON.stringify({ version: 'b2' }));
    await expect(deploy({ version: 'b1' })).rejects.toThrow(
      /The bundle reports version b1, but build\.json says b2; rebuild it/,
    );
    expect(panel.requests).toEqual([]);
  });

  it('says the files may be half-updated when a write fails partway', async () => {
    await startPanel({
      type: 'aio',
      failures: [{ method: 'POST', path: '/files/write', status: 500, times: 9 }],
    });
    await expect(deploy({ version: 'w1' })).rejects.toThrow(
      /The server's files may be half-updated; the running process isn't affected/,
    );
  });

  it('retries rate limits and server errors', async () => {
    const panel = await startPanel({
      type: 'aio',
      failures: [
        { method: 'GET', path: '/startup', status: 429, times: 2, retryAfter: '0' },
        { method: 'GET', path: '/files/upload', status: 502, times: 1 },
      ],
    });
    const { result } = await deploy({ version: 'r1' });
    expect(result.version).toBe('r1');
    expect(count(panel, 'GET', '/startup')).toBe(3);
    expect(count(panel, 'GET', '/files/upload')).toBe(2);
  });
});

describe('deploy to a server that follows a site', () => {
  let site: http.Server | null = null;
  const served = new Map<string, Buffer>();

  /** A local site with one build on it, as tools/net/site-build.mjs leaves it. */
  async function startSite(version: string): Promise<string> {
    const bundle = Buffer.from(stubServerSource({ version }));
    const bin = readFileSync(join(collisionDir, 'collision.bin.gz'));
    const json = readFileSync(join(collisionDir, 'collision.json'));
    const manifest = manifestOf({
      version,
      commit: null,
      minNode: '20.12.0',
      world: JSON.parse(json.toString()).sha256,
      files: [
        { name: 'server.mjs', url: 'server/server.mjs', data: bundle },
        { name: 'collision.bin.gz', url: 'campus/hifi/collision.bin.gz', data: bin },
        { name: 'collision.json', url: 'campus/hifi/collision.json', data: json },
      ],
    });
    served.set('/server/server.mjs', bundle);
    served.set('/campus/hifi/collision.bin.gz', bin);
    served.set('/campus/hifi/collision.json', json);
    served.set('/server/manifest.json', Buffer.from(JSON.stringify(manifest)));
    const server = http.createServer((req, res) => {
      const data = served.get(new URL(req.url ?? '/', 'http://x').pathname);
      res.writeHead(data ? 200 : 404).end(data);
    });
    site = server;
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  afterEach(async () => {
    await new Promise((done) => (site ? site.close(done) : done(null)));
    site = null;
    served.clear();
  });

  it("starts follow.mjs, which runs the upload and then takes the site's build", async () => {
    const origin = await startSite('site-1');
    const panel = await startPanel(
      { type: 'aio' },
      { FOLLOW_SITE: `${origin}/`, FOLLOW_INTERVAL_S: '5' },
    );

    const first = await deploy({ version: 'by-hand-1' });
    expect(first.result).toMatchObject({ entry: 'server.mjs', dir: '/', version: 'by-hand-1' });
    expect(panel.variableValue).toBe('node follow.mjs');
    expect(panel.listFiles()).toEqual([
      '/.env',
      '/collision.bin.gz',
      '/collision.json',
      '/follow.mjs',
      '/server.mjs',
    ]);
    expect(panel.readFile('/follow.mjs')).toBe(
      readFileSync(join(REPO_ROOT, 'tools/net/follow-site.mjs'), 'utf8'),
    );
    expect(serverEnv(panel)).toMatchObject({ FOLLOW_SITE: origin, FOLLOW_INTERVAL_S: '5' });
    expect(first.text).toContain(`The server follows ${origin}:`);
    expect(panel.consoleLines.join('\n')).toContain(`[follow] following ${origin} every 5 s`);

    // a deploy of another build drains through the follower, and is not held to its own version
    const second = await deploy({ version: 'by-hand-2' });
    expect(second.text).toMatch(/sent "drain"[\s\S]*stopped after/);
    expect(['by-hand-2', 'site-1']).toContain(second.result.version);

    // one look later the server is on the site's build, whatever was deployed
    const end = Date.now() + 15_000;
    while ((await healthOf(panel).catch(() => ({ version: '' }))).version !== 'site-1') {
      if (Date.now() > end)
        throw new Error(`still not on site-1:\n${panel.consoleLines.join('\n')}`);
      await new Promise((done) => setTimeout(done, 100));
    }
    expect(panel.readFile('/server.mjs')).toBe(stubServerSource({ version: 'site-1' }));
    expect(panel.consoleLines.join('\n')).toMatch(
      /\[follow\] the site has site-1 .*fetching server\.mjs/,
    );
  }, 40_000);

  it('needs a startup setting it can make "node follow.mjs"', async () => {
    const origin = await startSite('site-1');
    await startPanel({ type: 'aio', value: 'bash', locked: true }, { FOLLOW_SITE: origin });
    await expect(deploy({ version: 'v1' })).rejects.toThrow(
      /FOLLOW_SITE needs STARTUP_CMD to be "node follow\.mjs", and it is locked to "bash"/,
    );
    upsertEnvFile(envFile, 'FOLLOW_SITE', 'http://dev.example');
    await expect(deploy({ version: 'v1' })).rejects.toThrow(
      /FOLLOW_SITE has to be an https address/,
    );
  });
});

describe('deploy to a Node.js server', () => {
  it('sets BOT_JS_FILE, writes package.json and points out a newer image', async () => {
    const panel = await startPanel({ type: 'nodejs' });
    const { result, warnings } = await deploy({ version: 'n1' });
    expect(result).toMatchObject({
      type: 'nodejs',
      entry: 'server.mjs',
      dir: '/',
      action: 'start',
    });
    expect(panel.variableValue).toBe('server.mjs');
    expect(JSON.parse(panel.readFile('/package.json') ?? '{}')).toMatchObject({
      private: true,
      type: 'module',
    });
    expect(warnings.join('\n')).toContain('The panel offers Node.js 24 (Node 24)');
    expect((await healthOf(panel)).version).toBe('n1');
  });

  it('puts everything beside a locked BOT_JS_FILE', async () => {
    const panel = await startPanel({ type: 'nodejs', value: 'bot/index.js', locked: true });
    const { result, text } = await deploy({ version: 'n2' });
    expect(result).toMatchObject({ entry: 'bot/index.js', dir: '/bot', action: 'start' });
    expect(count(panel, 'PUT', '/startup/variable')).toBe(0);
    expect(panel.listFiles()).toEqual([
      '/bot/.env',
      '/bot/collision.bin.gz',
      '/bot/collision.json',
      '/bot/index.js',
      '/bot/package.json',
      '/package.json',
    ]);
    expect(text).toContain('BOT_JS_FILE is locked to "bot/index.js"');
    expect(serverEnv(panel, '/bot/.env').METRICS_TOKEN).toBeTruthy();
    expect((await healthOf(panel)).version).toBe('n2');
  });

  it('keeps the current BOT_JS_FILE when the panel refuses to change it', async () => {
    const panel = await startPanel({
      type: 'nodejs',
      failures: [{ method: 'PUT', path: '/startup/variable', status: 400 }],
    });
    const { result, warnings } = await deploy({ version: 'n3' });
    expect(result).toMatchObject({ entry: 'index.js', dir: '/', action: 'start' });
    expect(warnings.join('\n')).toContain("won't change BOT_JS_FILE");
    expect(panel.variableValue).toBe('index.js');
    expect(panel.listFiles()).toContain('/index.js');
    expect((await healthOf(panel)).version).toBe('n3');
  });

  it('restarts a process that ignores drain, and kills it when ^C fails too', async () => {
    const panel = await startPanel({ type: 'nodejs' });
    await deploy({ version: 'i1', ignoreDrain: true });
    const { result, text } = await deploy({ version: 'i2' });
    expect(result).toMatchObject({ action: 'restart', version: 'i2' });
    expect(text).toContain('forcing it: kill, then start (last resort)');
    expect(panel.consoleLines).toContain('[Pterodactyl Daemon]: power kill');
    expect((await healthOf(panel)).version).toBe('i2');
  });
});

// ── Power mode after `drain`, on a fake clock with the real timings ─────────────────────────────

type Health = 'old' | 'draining' | 'gone' | 'new' | 'other';
type View = { state?: string; uptime?: number; health?: Health };
type Script = (ms: number, sent: string[]) => View;
type Before = { up: boolean; version: string | null; startedAt: number | null; why?: string };

/** The old process (v1, started at 1) answered /healthz before the drain. */
const SEEN: Before = { up: true, version: 'v1', startedAt: 1 };
/** Nothing answered /healthz before the drain. */
const UNSEEN: Before = { up: false, version: null, startedAt: null, why: 'timed out' };

/**
 * A power-mode deploy context on a fake clock. `script(ms, sent)` says what the panel and /healthz
 * show `ms` after the latest `drain` was sent; `sent` lists what the deploy sent so far (`> drain`,
 * `start`). The panel says running with an old uptime unless the script says otherwise, as its
 * 20 s cache mostly does. On /healthz, `old` and `draining` are the process seen before (v1),
 * `new` is the new build (v2) and `other` a newer process on the old version.
 */
function powerCtx(script: Script, type = 'aio', before: Before = SEEN) {
  let now = 0;
  let drainAt = 0;
  const sent: string[] = [];
  const lines: string[] = [];
  const view = () => script(now - drainAt, sent);
  const health = (h: Health = 'old') => {
    if (h === 'gone') return { ok: false, error: 'connect ECONNREFUSED' };
    const startedAt = { old: 1, draining: 1, new: 2, other: 3 }[h];
    const json = { ok: h !== 'draining', version: h === 'new' ? 'v2' : 'v1', startedAt };
    return { ok: true, status: h === 'draining' ? 503 : 200, json };
  };
  const ctx = {
    clock: {
      now: () => now,
      sleep: async (ms: number) => {
        now += ms;
      },
    },
    t: { ...DEFAULT_TIMINGS },
    log: (line: string) => lines.push(line),
    warn: (line: string) => lines.push(`warning: ${line}`),
    layout: { type },
    dryRun: false,
    consoleUrl: 'https://panel.example.test/server/abcd1234',
    target: { url: 'https://play.example.test/healthz' },
    version: 'v2',
    minNode: 'v20.12.0',
    before: { ...before },
    readHealth: async () => health(view().health),
    peekHealth: async () => health(view().health),
    client: {
      resources: async () => {
        const v = view();
        return { current_state: v.state ?? 'running', resources: { uptime: v.uptime ?? 600_000 } };
      },
      command: async (text: string) => {
        sent.push(`> ${text}`);
        if (text === 'drain') drainAt = now;
        return true;
      },
      power: async (signal: string) => {
        sent.push(signal);
      },
    },
  };
  return { ctx, sent, lines, elapsed: () => now - drainAt };
}

/** Steps 5 and 6 of a power-mode deploy: drain, then whatever start that leaves. */
async function drainAndStart(script: Script, type = 'aio', before: Before = SEEN) {
  const run = powerCtx(script, type, before);
  const drained = await drainPower(run.ctx);
  const action = await startPower(run.ctx, drained);
  return { ...run, drained, action, text: run.lines.join('\n') };
}

describe('power mode after drain (fake clock)', () => {
  it('sends nothing when Wings starts the new files by itself', async () => {
    // The old process drains for 2 s, then /healthz goes away; one of these shows Wings at work.
    const signs: Record<string, Script> = {
      'a fresh build': (ms) => ({ health: ms < 2000 ? 'draining' : ms < 4000 ? 'gone' : 'new' }),
      "the panel's 'starting'": (ms) => ({
        health: ms < 2000 ? 'draining' : 'gone',
        state: ms < 4000 ? 'running' : 'starting',
      }),
      'an uptime drop': (ms) => ({
        health: ms < 2000 ? 'draining' : 'gone',
        uptime: ms < 4000 ? 600_000 : 1500,
      }),
      'a fresh build just as the grace ends': (ms) => ({
        health: ms < 2000 ? 'draining' : ms < 5000 ? 'gone' : 'new',
      }),
    };
    for (const [sign, script] of Object.entries(signs)) {
      const run = await drainAndStart(script);
      expect(run.drained.how, sign).toBe('auto-restarted');
      expect(run.action, sign).toBe('auto-restart');
      expect(run.sent, sign).toEqual(['> drain']);
      expect(run.text, sign).toContain('Wings started the new files by itself');
    }
  });

  it('sends "start" exitGraceMs after the old process exits when Wings stays quiet', async () => {
    const quiet =
      (exitAt: number): Script =>
      (ms) => ({ health: ms < exitAt ? 'draining' : 'gone' });
    let run = await drainAndStart(quiet(2000));
    expect(run.drained).toEqual({ state: 'running', how: 'exited' });
    expect(run.action).toBe('start');
    expect(run.sent).toEqual(['> drain', 'start']);
    expect(run.elapsed()).toBe(5000); // seen gone at 2 s, plus the 3 s grace
    expect(run.text).toContain('/healthz stopped answering after 2.0 s');
    expect(run.text).toContain(
      'exited; no sign of Wings starting it again within 3.0 s, so sent "start"',
    );
    // An exit at 9.5 s still gets its grace instead of being taken for an ignored drain.
    run = await drainAndStart(quiet(9500));
    expect(run.drained.how).toBe('exited');
    expect(run.sent).toEqual(['> drain', 'start']);
    expect(run.elapsed()).toBe(13_000);
  });

  it('kills and starts an AIO server that ignores drain, and restarts a Node.js one', async () => {
    // It keeps answering, apart from one blip at 3 s, until it's killed.
    const ignores: Script = (ms, sent) =>
      sent.includes('kill')
        ? { state: 'offline', health: 'gone' }
        : { health: ms === 3000 ? 'gone' : 'old' };
    const aio = await drainAndStart(ignores, 'aio');
    expect(aio.drained).toEqual({ state: 'running', how: 'ignored' });
    expect(aio.action).toBe('kill-start');
    expect(aio.sent).toEqual(['> drain', 'kill', 'start']);
    expect(aio.elapsed()).toBe(DEFAULT_TIMINGS.drainWaitMs);
    expect(aio.text).toContain('/healthz stopped answering after 3.0 s\n  /healthz answers again');
    expect(aio.text).toContain('still running after 10.0 s');
    expect(aio.text).toContain('so it gets killed (last resort) and started');
    const node = await drainAndStart(ignores, 'nodejs');
    expect(node.drained).toEqual({ state: 'running', how: 'ignored' });
    expect(node.action).toBe('restart');
    expect(node.sent).toEqual(['> drain', 'restart']);
  });

  it('never sends "restart" to an AIO server', async () => {
    const outcomes = [
      { state: 'offline', how: 'offline' },
      { state: 'offline', how: 'drained' },
      { state: 'offline', how: 'was-stopping' },
      { state: 'stopping', how: 'was-stopping' },
      { state: 'running', how: 'console-offline' },
      { state: 'starting', how: 'console-offline' },
      { state: 'unknown', how: 'console-offline' },
      { state: 'running', how: 'auto-restarted' },
      { state: 'starting', how: 'exited' },
      { state: 'running', how: 'exited' },
      { state: 'running', how: 'ignored' },
      { state: 'starting', how: 'ignored' },
      { state: 'running', how: 'unsure' },
      { state: 'offline', how: 'was-starting' },
    ];
    for (const drained of outcomes) {
      const run = powerCtx((_ms, sent) => ({
        state: sent.includes('kill') ? 'offline' : drained.state,
      }));
      await startPower(run.ctx, drained);
      expect(run.sent, `${drained.how}, ${drained.state}`).not.toContain('restart');
    }
    // A Node.js server still gets "restart" when it's running and the drain didn't stop it.
    const node = powerCtx(() => ({}), 'nodejs');
    expect(await startPower(node.ctx, { state: 'running', how: 'console-offline' })).toBe(
      'restart',
    );
  });

  it('goes by panel reads past the cache when /healthz was silent before the drain', async () => {
    // Wings starts it again 10 s after the drain; the cached panel shows that from 20 s on.
    const restarted = await drainAndStart(
      (ms) => ({ health: 'gone', uptime: ms < 20_000 ? 600_000 : ms - 10_000 }),
      'aio',
      UNSEEN,
    );
    expect(restarted.drained.how).toBe('auto-restarted');
    expect(restarted.sent).toEqual(['> drain']);
    expect(restarted.elapsed()).toBe(20_000);
    expect(restarted.text).toContain("didn't answer before the drain (timed out)");
    // Reads from after the cache turned over still show the same uptime growing: drain ignored.
    const ignored = await drainAndStart(
      (ms, sent) =>
        sent.includes('kill')
          ? { state: 'offline', health: 'gone' }
          : { health: 'gone', uptime: 600_000 + ms },
      'aio',
      UNSEEN,
    );
    expect(ignored.drained).toEqual({ state: 'running', how: 'ignored' });
    expect(ignored.sent).toEqual(['> drain', 'kill', 'start']);
    expect(ignored.elapsed()).toBe(21_000);
    expect(ignored.text).toContain(
      'still running 21.0 s after the first panel read, past its cache',
    );
    // A process that starts answering after the drain went out gets it again, then is watched.
    const late = await drainAndStart(
      (ms, sent) =>
        sent.filter((s) => s === '> drain').length < 2
          ? { health: ms < 4000 ? 'gone' : 'old' }
          : { health: ms < 2000 ? 'draining' : 'gone' },
      'aio',
      UNSEEN,
    );
    expect(late.drained).toEqual({ state: 'running', how: 'exited' });
    expect(late.sent).toEqual(['> drain', '> drain', 'start']);
    expect(late.text).toContain('/healthz answers now (version v1), so "drain" goes again');
  });

  it('never kills a new process; one on the wrong version fails the deploy', async () => {
    // Wings started a process on the old files (v1) after the old one drained.
    const other: Script = (ms) => ({
      health: ms < 2000 ? 'draining' : ms < 4000 ? 'gone' : 'other',
    });
    const run = await drainAndStart(other);
    expect(run.drained.how).toBe('auto-restarted');
    expect(run.text).toContain('A new process answers (version v1); step 7 checks it.');
    await expect(awaitNewBuild(run.ctx)).rejects.toThrow(
      /A new process reports version v1, expected v2; check the Startup tab/,
    );
    expect(run.sent).toEqual(['> drain']);
    // With nothing seen before the drain, a process on the old version is never taken for the one
    // that got it: step 7 times out instead of killing it.
    const unseen = powerCtx(() => ({ health: 'old' }), 'aio', UNSEEN);
    await expect(awaitNewBuild(unseen.ctx)).rejects.toThrow(/It still reports version v1, not v2/);
    expect(unseen.sent).toEqual([]);
  });

  it('drains a server the cached panel still shows stopping; kills only a stuck one', async () => {
    // A rerun soon after a deploy that killed and started the server: the panel's 'stopping' is
    // up to 20 s old, and the process that deploy started answers /healthz.
    const rerun = await drainAndStart((ms, sent) => ({
      state: 'stopping',
      health: !sent.includes('> drain') ? 'old' : ms < 2000 ? 'draining' : 'gone',
    }));
    expect(rerun.drained).toEqual({ state: 'stopping', how: 'exited' });
    expect(rerun.sent).toEqual(['> drain', 'start']);
    expect(rerun.text).toContain('The panel says stopping, but /healthz answers');
    // Nothing answers, and the panel says stopping for stopWaitMs: stuck, so kill and start.
    const stuck = await drainAndStart(
      (_ms, sent) =>
        sent.includes('kill')
          ? { state: 'offline', health: 'gone' }
          : { state: 'stopping', health: 'gone' },
      'aio',
      UNSEEN,
    );
    expect(stuck.drained).toEqual({ state: 'stopping', how: 'was-stopping' });
    expect(stuck.sent).toEqual(['kill', 'start']);
    expect(stuck.elapsed()).toBe(DEFAULT_TIMINGS.stopWaitMs);
    expect(stuck.text).toContain('The server is stopping; waiting for it to settle.');
  });
});

describe('deploy with an origin certificate', () => {
  it('uploads it, trusts Cloudflare, and checks /healthz over pinned https', async (ctx) => {
    const certs = makeCert(work);
    if (!certs) return ctx.skip();
    const panel = await startPanel(
      { type: 'aio' },
      {
        GAME_SERVER_HOST: 'play.example.test',
        ORIGIN_CERT_PATH: certs.cert,
        ORIGIN_KEY_PATH: certs.key,
      },
    );
    const { result, text } = await deploy({ version: 't1' }, { direct: true });
    expect(result).toMatchObject({
      url: 'wss://play.example.test',
      healthUrl: `https://127.0.0.1:${panel.gamePort}/healthz`,
      version: 't1',
    });
    const env = serverEnv(panel);
    expect(env).toMatchObject({ TLS_CERT_FILE: 'origin-cert.pem', TLS_KEY_FILE: 'origin-key.pem' });
    expect(env.TRUSTED_PROXIES.split(',')).toEqual([
      ...FAKE_CLOUDFLARE_RANGES.ipv4,
      ...FAKE_CLOUDFLARE_RANGES.ipv6,
    ]);
    expect(env.ALLOWED_ORIGINS.split(',').slice(0, 2)).toEqual([
      'https://example.test',
      'https://www.example.test',
    ]);
    expect(panel.readFile('/origin-key.pem')).toBe(readFileSync(certs.key, 'utf8'));
    expect(text).not.toContain('PRIVATE KEY');

    const c = capture();
    const args = ['cert-check', '--cert', certs.cert, '--key', certs.key, '--env-file', envFile];
    expect(await main([...args, '--host', 'play.example.test'], c.io)).toBe(0);
    expect(c.seen.out).toMatch(/^ok: covers DNS:\*\.example\.test, DNS:example\.test/);
    expect(c.seen.err).toBe('');
    const bad = capture();
    expect(await main([...args, '--host', 'play.other.test'], bad.io)).toBe(1);
    expect(bad.seen.out).toContain("doesn't cover play.other.test");
  });

  it('refuses a key inside the repo, and warns about one other users can read', async (ctx) => {
    const certs = makeCert(work);
    if (!certs) return ctx.skip();
    const linked = join(work, 'linked-key.pem');
    symlinkSync(join(REPO_ROOT, 'package.json'), linked);
    const args = ['cert-check', '--cert', certs.cert, '--host', 'play.example.test'];
    const inside = capture();
    expect(await main([...args, '--key', linked, '--env-file', envFile], inside.io)).toBe(1);
    expect(inside.seen.out).toContain(`is inside the repo (${realpathSync.native(REPO_ROOT)})`);
    // A deploy run from an exported copy of the repo counts the checkout the settings file is in.
    const checkout = join(work, 'checkout');
    mkdirSync(join(checkout, '.git'), { recursive: true });
    writeFileSync(join(checkout, 'origin-key.pem'), readFileSync(certs.key), { mode: 0o600 });
    const theirs = capture();
    const theirEnv = ['--env-file', join(checkout, '.env.deploy')];
    expect(await main([...args, '--key', 'origin-key.pem', ...theirEnv], theirs.io)).toBe(1);
    expect(theirs.seen.out).toContain(`is inside the repo (${realpathSync.native(checkout)})`);
    chmodSync(certs.key, 0o644);
    const open = capture();
    expect(await main([...args, '--key', certs.key, '--env-file', envFile], open.io)).toBe(0);
    expect(open.seen.err).toContain('is open to other users on this computer (mode 644)');

    const panel = await startPanel(
      { type: 'aio' },
      {
        GAME_SERVER_HOST: 'play.example.test',
        ORIGIN_CERT_PATH: certs.cert,
        ORIGIN_KEY_PATH: linked,
      },
    );
    await expect(deploy({ version: 'k1' })).rejects.toThrow(/inside the repo/);
    expect(panel.requests).toEqual([]); // refused before anything was sent
  });
});

describe('command line', () => {
  it('fails clearly on a wrong API key, without printing it', async () => {
    const wrongKey = 'ptlc_WrongKeyForTests9876543210zyxwvutsrqponmlkjih';
    const panel = await startPanel({ type: 'aio' }, { DBH_API_KEY: wrongKey });
    const c = capture();
    const bundle = writeBundle({ version: 'k1' });
    const code = await main(
      ['--bundle', bundle, '--collision-dir', collisionDir, '--env-file', envFile],
      c.io,
    );
    expect(code).toBe(1);
    expect(c.seen.err).toContain('rejected the API key (401)');
    expect(c.seen.out + c.seen.err).not.toContain(wrongKey);
    expect(c.seen.out + c.seen.err).not.toContain(panel.apiKey);
    expect(c.seen.err).not.toContain('half-updated'); // it failed before changing anything
  });

  it('refuses an API key with a line break in it, without printing it', async () => {
    const panel = await startPanel({ type: 'aio' });
    const c = capture();
    const env = { DBH_API_KEY: `${panel.apiKey}\nX-Evil: 1` };
    expect(await main(['check', '--env-file', envFile], { ...c.io, env })).toBe(1);
    expect(c.seen.err).toContain('DBH_API_KEY has a space, line break or other character');
    expect(c.seen.out + c.seen.err).not.toContain(panel.apiKey);
    expect(panel.requests).toEqual([]);
  });

  it('prints only the code of a network error, never its text', async () => {
    const client = createPanelClient({
      panelUrl: 'https://panel.example.test',
      apiKey: 'ptlc_test',
      serverId: 'abcd1234',
      retries: 0,
      log: () => {},
      sleep: async () => {},
      fetch: async () => {
        const cause = { code: 'ECONNRESET', syscall: 'read', message: 'reset near SECRET-1234' };
        throw Object.assign(new TypeError('fetch failed: SECRET-1234'), { cause });
      },
    });
    const error = await client.server().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PanelError);
    expect((error as Error).message).toContain('(ECONNRESET read).');
    expect((error as Error).message).not.toContain('SECRET');
  });

  it('takes --type only with --dry-run', async () => {
    const c = capture();
    expect(await main(['--type', 'aio', '--env-file', envFile], c.io)).toBe(2);
    expect(c.seen.err).toContain('--type only goes with --dry-run');
  });

  it('--dry-run prints each request and sends nothing', async () => {
    const noNetwork = () => {
      throw new Error('the dry run used the network');
    };
    for (const type of ['aio', 'nodejs']) {
      const c = capture();
      const bundle = writeBundle({ version: 'd1' });
      const code = await main(
        ['--dry-run', '--bundle', bundle, '--collision-dir', collisionDir, '--type', type].concat([
          '--env-file',
          envFile,
        ]),
        { ...c.io, fetch: noNetwork },
      );
      expect(code, c.seen.err).toBe(0);
      const out = c.seen.out;
      expect(out).toContain('→ GET https://panel.danbot.host/api/client/servers/xxxxxxxx');
      expect(out).toMatch(/→ PUT \S+\/startup\/variable/);
      expect(out).toMatch(/→ POST \S+ multipart into \/: server\.mjs/);
      expect(out).toMatch(/→ POST \S+\/files\/write\?file=%2F\.env \(\d+ bytes, contents hidden\)/);
      expect(out).toContain('Dry run done: nothing was sent.');
      if (type === 'nodejs') expect(out).toContain('files/write?file=%2Fpackage.json');
    }
    // With no bundle, collision files or settings at all, it still runs, on placeholders.
    const c = capture();
    const missing = join(work, 'missing');
    const code = await main(
      ['--dry-run', '--bundle', join(missing, 'server.mjs'), '--collision-dir', missing].concat([
        '--env-file',
        envFile,
      ]),
      { ...c.io, fetch: noNetwork },
    );
    expect(code, c.seen.err).toBe(0);
    expect(c.seen.err).toContain('the dry run uploads a placeholder');
    expect(existsSync(envFile)).toBe(false); // no METRICS_TOKEN saved
  });

  it('check, get, info and configure answer from the panel', async () => {
    const panel = await startPanel({ type: 'nodejs' });
    const run = async (...args: string[]) => {
      const c = capture();
      const code = await main([...args, '--env-file', envFile], c.io);
      return { code, ...c.seen };
    };
    expect(await run('check')).toMatchObject({
      code: 0,
      out: `ok: "fake nodejs server" (${panel.serverId}) on node fake-node-1, offline\n`,
    });
    expect(await run('get', 'ws-url')).toMatchObject({
      code: 0,
      out: `ws://127.0.0.1:${panel.gamePort}\n`,
    });
    expect(await run('get', 'type')).toMatchObject({ code: 0, out: 'nodejs\n' });
    expect(await run('get', 'port')).toMatchObject({ code: 0, out: `${panel.gamePort}\n` });
    expect((await run('info')).out).toContain('limits:  RAM 2048 MB, CPU 200 %, disk 10240 MB');

    const pending = await run('configure', '--check');
    expect(pending.code).toBe(1);
    expect(pending.out).toContain('change: BOT_JS_FILE from "index.js" to "server.mjs"');
    expect(pending.out).toContain('to ghcr.io/parkervcp/yolks:nodejs_24 (Node.js 24)');
    expect(panel.variableValue).toBe('index.js');

    expect((await run('configure')).code).toBe(0);
    expect(panel.variableValue).toBe('server.mjs');
    expect(panel.image).toBe('ghcr.io/parkervcp/yolks:nodejs_24');
    expect(await run('configure', '--check')).toMatchObject({
      code: 0,
      out: 'ok: the startup settings are already right\n',
    });
  });

  it('configure skips an image DBH staff pinned', async () => {
    const panel = await startPanel({ type: 'nodejs', value: 'server.mjs', imagePinned: true });
    const c = capture();
    expect(await main(['configure', '--env-file', envFile], c.io)).toBe(0);
    expect(c.seen.out).toContain('skipped: DBH staff pinned the image');
    expect(panel.image).toBe('ghcr.io/parkervcp/yolks:nodejs_20');
  });

  it('check explains a server ID the key cannot see', async () => {
    await startPanel({ type: 'aio' }, { DBH_SERVER_ID: 'deadbeef' });
    const c = capture();
    expect(await main(['check', '--env-file', envFile], c.io)).toBe(1);
    expect(c.seen.err).toContain(
      "The API key works (account owner), but server deadbeef isn't on that account",
    );
  });

  it('parses server IDs and rejects bad arguments', async () => {
    const c = capture();
    expect(await main(['parse-id', 'https://panel.danbot.host/server/1A2B3C4D/files'], c.io)).toBe(
      0,
    );
    expect(c.seen.out).toBe('1a2b3c4d\n');
    expect(await main(['parse-id', 'https://panel.danbot.host/'], capture().io)).toBe(1);
    expect(await main(['bogus'], capture().io)).toBe(2);
    expect(await main(['get'], capture().io)).toBe(2);
    expect(await main(['--nope'], capture().io)).toBe(2);
    expect(await main(['get', 'colour', '--env-file', envFile], capture().io)).toBe(2);
    expect(await main(['--type', 'docker', '--dry-run'], capture().io)).toBe(2);
  });

  it('local-path prints where a file really is, and refuses one inside the repo', async () => {
    mkdirSync(join(work, 'certs'));
    const file = join(work, 'certs', 'origin key.pem');
    writeFileSync(file, 'key');
    const ok = capture();
    expect(await main(['local-path', '--base', work, 'certs/origin key.pem'], ok.io)).toBe(0);
    expect(ok.seen.out).toBe(`${realpathSync.native(file)}\n`);
    const missing = capture();
    expect(await main(['local-path', '--base', work, 'nowhere.pem'], missing.io)).toBe(1);
    expect(missing.seen.out).toBe(
      `fail: there's no file at ${join(realpathSync.native(work), 'nowhere.pem')}\n`,
    );
    const folder = capture();
    expect(await main(['local-path', work], folder.io)).toBe(1);
    expect(folder.seen.out).toContain('is a folder, not a file');
    symlinkSync(join(REPO_ROOT, 'package.json'), join(work, 'linked.pem'));
    const inside = capture();
    expect(await main(['local-path', '--base', work, '--', 'linked.pem'], inside.io)).toBe(1);
    expect(inside.seen.out).toContain(`is inside the repo (${realpathSync.native(REPO_ROOT)})`);
    expect(await main(['local-path'], capture().io)).toBe(2);
  });
});

describe('helpers', () => {
  it('round-trips .env.deploy values the way the setup script writes them', () => {
    const file = join(work, 'round.env');
    const values = {
      A: "it's",
      B: 'two words # not a comment',
      C: 'a=b=c',
      D: '$HOME `x` "q" \\n',
      E: '',
    };
    for (const [key, value] of Object.entries(values)) upsertEnvFile(file, key, value);
    upsertEnvFile(file, 'A', 'changed');
    expect(parseEnvText(readFileSync(file, 'utf8'))).toEqual({ ...values, A: 'changed' });
    expect(statSync(file).mode & 0o777).toBe(0o600);
    chmodSync(file, 0o644); // it holds the API key, so a write makes it private again
    upsertEnvFile(file, 'A', 'again');
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(parseEnvText('export X="a\\nb"\n# note\nY=plain # trailing\n')).toEqual({
      X: 'a\nb',
      Y: 'plain',
    });
    expect(() => upsertEnvFile(file, 'BAD KEY', 'x')).toThrow();
    expect(() => upsertEnvFile(file, 'F', 'two\nlines')).toThrow();
  });

  it('builds ALLOWED_ORIGINS from the play host, the defaults and extras', () => {
    const list = allowedOrigins({
      GAME_SERVER_HOST: 'play.example.test',
      ALLOWED_ORIGINS_EXTRA: 'https://folktown-*-team.vercel.app',
    });
    expect(list.slice(0, 2)).toEqual(['https://example.test', 'https://www.example.test']);
    expect(list).toContain('https://folktown.rithvik.si');
    expect(list).toContain('https://folktown.vercel.app');
    expect(list.at(-1)).toBe('https://folktown-*-team.vercel.app');
    expect(allowedOrigins({ ALLOWED_ORIGINS: 'https://only.example/' })).toEqual([
      'https://only.example',
    ]);
    expect(() => allowedOrigins({ ALLOWED_ORIGINS_EXTRA: 'https://x.example/path' })).toThrow(
      DeployError,
    );
    // A dynamic-DNS name has no site of its own: duckdns.org belongs to DuckDNS.
    expect(siteDomain('play.example.test')).toBe('example.test');
    expect(siteDomain('example.test')).toBe('example.test');
    expect(siteDomain('folktown.duckdns.org')).toBeNull();
    expect(siteDomain('play.folktown.duckdns.org.')).toBeNull();
    expect(allowedOrigins({ GAME_SERVER_HOST: 'folktown.duckdns.org' })).toEqual(
      SERVER_DEFAULT_ORIGINS,
    );
  });

  it('counts the main checkout of a git worktree as the repo too', () => {
    const mainDir = join(work, 'main');
    const wt = join(work, 'wt');
    const gitDir = join(mainDir, '.git', 'worktrees', 'wt');
    mkdirSync(gitDir, { recursive: true });
    mkdirSync(wt);
    writeFileSync(join(gitDir, 'commondir'), '../..\n');
    writeFileSync(join(wt, '.git'), `gitdir: ${gitDir}\n`);
    const real = (path: string) => realpathSync.native(path);
    expect(repoRoots(wt)).toEqual([real(wt), real(mainDir)]);
    expect(repoRoots(mainDir)).toEqual([real(mainDir)]);
    expect(repoRoots()[0]).toBe(real(REPO_ROOT));
  });

  it('writes a server .env that node:util parseEnv reads back', () => {
    const none = buildServerEnv(
      {
        SERVER_ENV_BOT_FILL: '4',
        SERVER_ENV_NOTE: "it's spaced",
        SERVER_ENV_MOTD: 'two words',
        EXTRA_TRUSTED_PROXIES: '10.0.0.0/8',
      },
      { route: 'none', cloudflareRanges: ['173.245.48.0/20'], metricsToken: 'tok-en_1' },
    );
    expect(none.keys).toEqual([
      'ALLOWED_ORIGINS',
      'TRUSTED_PROXIES',
      'METRICS_TOKEN',
      'BOT_FILL',
      'NOTE',
      'MOTD',
    ]);
    expect(parseEnv(none.text)).toEqual(Object.fromEntries(none.values));
    expect(none.values.get('TRUSTED_PROXIES')).toBe('10.0.0.0/8'); // no Cloudflare on route none
    const cf = buildServerEnv(
      {},
      { route: 'cloudflare', cloudflareRanges: ['173.245.48.0/20', '2400:cb00::/32'], tls: true },
    );
    expect(cf.values.get('TRUSTED_PROXIES')).toBe('173.245.48.0/20,2400:cb00::/32');
    expect(cf.values.get('TLS_KEY_FILE')).toBe('origin-key.pem');
    expect(parseEnv(cf.text)).toEqual(Object.fromEntries(cf.values));
    expect(() => buildServerEnv({ EXTRA_TRUSTED_PROXIES: 'nope' }, { route: 'none' })).toThrow(
      /aren't addresses/,
    );
    const following = buildServerEnv(
      {},
      { route: 'none', follow: { FOLLOW_SITE: 'https://dev.example', FOLLOW_INTERVAL_S: '30' } },
    );
    expect(Object.fromEntries(following.values)).toMatchObject({
      FOLLOW_SITE: 'https://dev.example',
      FOLLOW_INTERVAL_S: '30',
    });
    expect(buildServerEnv({ FOLLOW_INTERVAL_S: '30' }, { route: 'none' }).keys).toEqual([
      'ALLOWED_ORIGINS',
    ]);
  });

  it('reads how a server follows: one site, or a slot in the pool', () => {
    expect(followSettings({})).toBeNull();
    expect(followSettings({ FOLLOW_SITE: 'https://dev.example/path' })).toEqual({
      label: 'follows https://dev.example: it replaces this build with the one that site serves',
      env: { FOLLOW_SITE: 'https://dev.example' },
    });
    expect(
      followSettings({ FOLLOW_SITE: 'https://dev.example', FOLLOW_INTERVAL_S: '5' })?.env,
    ).toEqual({ FOLLOW_SITE: 'https://dev.example', FOLLOW_INTERVAL_S: '5' });
    expect(() => followSettings({ FOLLOW_SITE: 'dev.example' })).toThrow(DeployError);
    for (const seconds of ['4', '2.5', 'soon']) {
      expect(() =>
        followSettings({ FOLLOW_SITE: 'https://dev.example', FOLLOW_INTERVAL_S: seconds }),
      ).toThrow(/FOLLOW_INTERVAL_S/);
    }
    const slot = {
      FOLLOW_SLOT: 't2',
      FOLLOW_CLAIMS: 'https://github.com/team/game',
      FOLLOW_SITES: 'game-*-team.vercel.app',
    };
    // a slot wins over a site left in the file
    expect(followSettings({ ...slot, FOLLOW_SITE: 'https://dev.example' })).toEqual({
      label:
        'is test server t2: it runs the build of whichever preview claims it in https://github.com/team/game',
      env: slot,
    });
    expect(() => followSettings({ ...slot, FOLLOW_SLOT: 'T 2' })).toThrow(/FOLLOW_SLOT/);
    expect(() => followSettings({ ...slot, FOLLOW_SITES: '' })).toThrow(/FOLLOW_SITES/);
    expect(() => followSettings({ ...slot, FOLLOW_CLAIMS: 'github.com/team/game' })).toThrow(
      /FOLLOW_CLAIMS/,
    );
    expect(() => followSettings({ ...slot, FOLLOW_CLAIMS: 'https://github.com/team' })).toThrow(
      /has to name a repository/,
    );
  });

  it('plans a following server: follow.mjs starts, the bundle stays server.mjs', () => {
    const detected = (type: 'aio' | 'nodejs', value: string | undefined, editable: boolean) => ({
      type,
      variable: type === 'aio' ? 'STARTUP_CMD' : 'BOT_JS_FILE',
      value,
      editable,
      visible: true,
      rules: '',
    });
    const follow = { follow: true };
    expect(planLayout(detected('aio', 'node server.mjs', true), follow)).toMatchObject({
      setVariable: { key: 'STARTUP_CMD', value: `node ${FOLLOWER_NAME}` },
      entry: 'server.mjs',
      dir: '/',
      launch: 'power',
      follower: true,
    });
    expect(planLayout(detected('aio', 'node follow.mjs', false), follow)).toMatchObject({
      setVariable: null,
      entry: 'server.mjs',
      follower: true,
    });
    expect(planLayout(detected('nodejs', 'index.js', true), follow)).toMatchObject({
      setVariable: { key: 'BOT_JS_FILE', value: FOLLOWER_NAME },
      entry: 'server.mjs',
      packageJson: { type: 'module' },
    });
    expect(() => planLayout(detected('aio', 'node server.mjs', false), follow)).toThrow(/locked/);
    expect(() => planLayout(detected('nodejs', undefined, false), follow)).toThrow(/\(hidden\)/);
    expect(planLayout(detected('aio', 'bash', true)).follower).toBe(false);
  });

  it('plans where the bundle goes for each startup setting', () => {
    const aio = (value: string | undefined, editable = false) =>
      planLayout({
        type: 'aio',
        variable: 'STARTUP_CMD',
        value,
        editable,
        visible: true,
        rules: '',
      });
    const node = (value: string | undefined, editable = false) =>
      planLayout({
        type: 'nodejs',
        variable: 'BOT_JS_FILE',
        value,
        editable,
        visible: true,
        rules: '',
      });
    expect(aio('bash', true)).toMatchObject({
      setVariable: { key: 'STARTUP_CMD', value: 'node server.mjs' },
      launch: 'power',
    });
    expect(aio('node server.mjs', true).setVariable).toBeNull();
    expect(aio('bash')).toMatchObject({ launch: 'console', launchCommand: 'node server.mjs' });
    expect(aio('node app/main.js')).toMatchObject({
      entry: 'app/main.js',
      dir: '/app',
      dirPackageJson: true,
    });
    expect(aio('npm start').packageJson).toMatchObject({ scripts: { start: 'node server.mjs' } });
    expect(aio('node .').packageJson).toMatchObject({ main: 'server.mjs' });
    expect(aio('bash start.sh').script).toEqual({
      path: '/start.sh',
      content: '#!/bin/bash\nexec node server.mjs\n',
    });
    expect(() => aio('python3 bot.py')).toThrow(DeployError);
    expect(() => aio(undefined)).toThrow(/locked and hidden/);
    expect(node('index.js', true).setVariable).toEqual({ key: 'BOT_JS_FILE', value: 'server.mjs' });
    expect(node('/home/container/src/bot.js')).toMatchObject({
      entry: 'src/bot.js',
      dir: '/src',
      dirPackageJson: true,
    });
    expect(node(undefined)).toMatchObject({ entry: 'index.js', dir: '/' });
    expect(() => node('bot.py')).toThrow(/needs a \.mjs or \.js name/);
    expect(() => node('../escape.js')).toThrow(DeployError);
  });

  it('checks the collision files against their JSON', () => {
    const names = checkCollisionFiles(collisionDir).files.map((f: { name: string }) => f.name);
    expect(names).toEqual(['collision.bin.gz', 'collision.json']);
    writeCollision(collisionDir, { sha256: '0'.repeat(64) });
    expect(() => checkCollisionFiles(collisionDir)).toThrow(/doesn't match collision\.json/);
    writeCollision(collisionDir, { format: 'GLB' });
    expect(() => checkCollisionFiles(collisionDir)).toThrow(`FTCB version ${BAKE_VERSION}`);
    writeCollision(collisionDir, { version: BAKE_VERSION - 1 });
    expect(() => checkCollisionFiles(collisionDir)).toThrow(`version ${BAKE_VERSION - 1})`);
    expect(() => checkCollisionFiles(join(work, 'nowhere'))).toThrow(/pnpm net:bake/);
  });

  it('reads build versions and compares Node versions', () => {
    expect(versionFromBundle('const VERSION = "abc123-20261202";')).toBe('abc123-20261202');
    expect(versionFromBundle('var VERSION = true ? "x1" : "dev";')).toBe('x1');
    expect(versionFromBundle('nothing here')).toBeNull();
    expect(compareVersions('v20.11.1', '20.12.0')).toBe(-1);
    expect(compareVersions('v24.1.0', '20.12.0')).toBe(1);
    expect(compareVersions('20.12.0', 'v20.12.0')).toBe(0);
  });

  it('keeps the default origins in step with the server, including the live site', () => {
    expect(SERVER_DEFAULT_ORIGINS).toEqual(DEFAULT_ORIGINS);
    expect(SERVER_DEFAULT_ORIGINS).toContain('https://folktown.vercel.app');
  });

  it('probe --dns-only stops after the DNS checks', async () => {
    const probe = (ips: string[] | Error) =>
      probeHost('play.example.test', CLOUDFLARE_FALLBACK, 1000, {
        dnsOnly: true,
        resolve4: async () => {
          if (ips instanceof Error) throw ips;
          return ips;
        },
      });
    expect((await probe(['104.16.1.2', '172.64.3.4'])).result).toBe('dns-ok');
    expect(await probe(['203.0.113.5'])).toEqual({
      result: 'dns-not-proxied',
      ips: ['203.0.113.5'],
    });
    expect((await probe([])).result).toBe('dns-missing');
    expect((await probe(Object.assign(new Error('nx'), { code: 'ENOTFOUND' }))).result).toBe(
      'dns-missing',
    );
  });

  it('ns-check finds the zone and whether Cloudflare serves it', async () => {
    const dnsError = (code: string) => Object.assign(new Error(code), { code });
    const zones: Record<string, string[] | Error> = {
      'example.test': ['bob.ns.cloudflare.com.', 'ADA.NS.CLOUDFLARE.COM'],
      'other.test': ['ns1.registrar.example', 'ns2.registrar.example'],
      'rithvik.test': ['kim.ns.cloudflare.com', 'lee.ns.cloudflare.com'],
      'folktown.rithvik.test': dnsError('ENODATA'),
      'broken.test': dnsError('ESERVFAIL'),
    };
    const asked: string[] = [];
    const resolveNs = async (name: string) => {
      asked.push(name);
      const answer = zones[name] ?? dnsError('ENOTFOUND');
      if (answer instanceof Error) throw answer;
      return answer;
    };
    expect(await nsCheck('play.example.test', { resolveNs })).toEqual({
      result: 'ok',
      zone: 'example.test',
      ns: ['ada.ns.cloudflare.com', 'bob.ns.cloudflare.com'],
    });
    // Never the host itself: a "no such name" answer would be cached before its record exists.
    expect(asked).toEqual(['example.test']);
    expect(await nsCheck('example.test', { resolveNs })).toMatchObject({ zone: 'example.test' });
    expect(await nsCheck('play.other.test', { resolveNs })).toMatchObject({
      result: 'not-cloudflare',
      zone: 'other.test',
    });
    asked.length = 0;
    expect(await nsCheck('play.folktown.rithvik.test.', { resolveNs })).toMatchObject({
      result: 'ok',
      zone: 'rithvik.test',
    });
    expect(asked).toEqual(['folktown.rithvik.test', 'rithvik.test']);
    expect(await nsCheck('play.unbought.test', { resolveNs })).toEqual({ result: 'missing' });
    expect(asked.at(-1)).toBe('unbought.test'); // never the bare TLD
    expect(await nsCheck('play.broken.test', { resolveNs })).toEqual({
      result: 'no-answer',
      zone: 'broken.test',
      error: 'ESERVFAIL',
    });
  });

  it('checks an origin certificate and its key', (ctx) => {
    const certs = makeCert(work);
    if (!certs) return ctx.skip();
    const certPem = readFileSync(certs.cert, 'utf8');
    const keyPem = readFileSync(certs.key, 'utf8');
    expect(checkCertPair(certPem, keyPem, 'play.example.test')).toMatchObject({
      ok: true,
      warnings: [],
    });
    const other = generateKeyPairSync('ec', { namedCurve: 'P-256' })
      .privateKey.export({ type: 'pkcs8', format: 'pem' })
      .toString();
    expect(checkCertPair(certPem, other, 'play.example.test').problems).toContain(
      "the key doesn't belong to the certificate",
    );
    expect(checkCertPair('not a cert', keyPem, 'play.example.test').ok).toBe(false);
    // TLS_ROUTE=direct needs a CA browsers trust; the Cloudflare route expects Cloudflare's.
    expect(checkCertPair(certPem, keyPem, 'play.example.test', { route: 'direct' })).toMatchObject({
      ok: true,
      warnings: [expect.stringContaining("browsers don't trust")],
    });
    mkdirSync(join(work, 'le'));
    const le = makeCert(join(work, 'le'), "/O=Let's Encrypt/CN=example.test");
    if (!le) return;
    const lePem = readFileSync(le.cert, 'utf8');
    const leKey = readFileSync(le.key, 'utf8');
    expect(checkCertPair(lePem, leKey, 'play.example.test').warnings).toEqual([
      expect.stringContaining("not Cloudflare's origin CA"),
    ]);
    expect(checkCertPair(lePem, leKey, 'play.example.test', { route: 'direct' })).toMatchObject({
      ok: true,
      warnings: [],
    });
  });
});
