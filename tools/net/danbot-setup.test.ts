/**
 * Tests for tools/net/danbot-setup.sh, the DanBot setup wizard. Whole runs answer its questions on
 * stdin against tools/net/helpers/fake-panel.mjs: an AIO server with no domain, then a re-run that
 * adds one; a Node.js server behind Cloudflare with a pasted origin certificate, then a re-run that
 * changes nothing. Stubs on PATH stand in for the browser, ping, and the deploy-danbot.mjs commands
 * that would reach DNS or Cloudflare; every other command is the real deploy tool talking to the
 * fake. The helpers are tested by sourcing the script without its last line.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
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
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_MATCH_MODE,
  DEFAULT_MAX_PRIVATE_ROOMS_PER_IP,
  DEFAULT_MAX_ROOMS_PER_IP,
  DEFAULT_PUBLIC_ROOM_RESERVE,
} from '../../packages/server/src/rooms.ts';
import { DEFAULT_STATE_FILE } from '../../packages/server/src/statefile.ts';
import { BAKE_VERSION } from '../../packages/sim/src/saltline/bake.ts';
import { parseEnvText, REPO_ROOT, upsertEnvFile } from './deploy-danbot.mjs';
import { FAKE_API_KEY, startFakePanel, stubServerSource } from './helpers/fake-panel.mjs';

type FakePanel = Awaited<ReturnType<typeof startFakePanel>>;

const SCRIPT = fileURLToPath(new URL('./danbot-setup.sh', import.meta.url));
const DEPLOY = fileURLToPath(new URL('./deploy-danbot.mjs', import.meta.url));
// Each whole run includes a real deploy to the fake, with the deploy tool's normal waits.
const RUN_TIMEOUT_MS = 120_000;

let work = '';
let home = '';
let canned = '';
let bin = '';
let hifi = '';
let envFile = '';
let fake: FakePanel | null = null;

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'ft-setup-test-'));
  home = join(work, 'home');
  canned = join(work, 'canned');
  bin = join(work, 'bin');
  hifi = join(work, 'hifi');
  for (const dir of [home, canned, bin, hifi]) mkdirSync(dir);
  envFile = join(work, '.env.deploy');
  writeCollision(hifi);
  writeStubs();
});

afterEach(async () => {
  await fake?.close();
  fake = null;
  rmSync(work, { recursive: true, force: true });
});

/** Small collision files in the bake's format: gzip, and JSON with the unzipped SHA-256. */
function writeCollision(dir: string): void {
  const raw = Buffer.from('FTCB test collision data. '.repeat(64));
  writeFileSync(join(dir, 'collision.bin.gz'), gzipSync(raw));
  const sha256 = createHash('sha256').update(raw).digest('hex');
  const json = { format: 'FTCB', version: BAKE_VERSION, sha256, sizes: { raw: raw.length } };
  writeFileSync(join(dir, 'collision.json'), JSON.stringify(json));
}

/**
 * Commands the wizard finds first on PATH. open_url tries wslview before anything else, so no
 * browser opens. `node` hands a deploy-danbot.mjs command with a file in $CANNED that file's text
 * and the exit status in <name>.status (default 0), and runs everything else for real; each
 * deploy-danbot.mjs command line goes to calls.log.
 */
function writeStubs(): void {
  const stubs: Record<string, string[]> = {
    wslview: ['printf \'%s\\n\' "$1" >>"$CANNED/opened.log"'],
    ping: ["echo 'round-trip min/avg/max/stddev = 0.040/0.061/0.080/0.010 ms'"],
    node: [
      'if [[ "$1" == */deploy-danbot.mjs ]]; then',
      '  name="$2"',
      '  for arg in "$@"; do',
      '    if [[ "$arg" == --dns-only ]]; then name="$name-dns-only"; fi',
      '  done',
      '  echo "$*" >>"$CANNED/calls.log"',
      '  if [[ -f "$CANNED/$name" ]]; then',
      '    cat "$CANNED/$name"',
      '    exit "$(cat "$CANNED/$name.status" 2>/dev/null || echo 0)"',
      '  fi',
      'fi',
      'exec "$REAL_NODE" "$@"',
    ],
  };
  for (const [name, lines] of Object.entries(stubs)) {
    writeFileSync(join(bin, name), `#!/bin/bash\n${lines.join('\n')}\n`, { mode: 0o755 });
  }
}

/** Makes the stubbed deploy-danbot.mjs COMMAND print OUTPUT and exit with STATUS. */
function can(command: string, output: string, status = 0): void {
  writeFileSync(join(canned, command), `${output}\n`);
  writeFileSync(join(canned, `${command}.status`), String(status));
}

function cannedFile(name: string): string {
  try {
    return readFileSync(join(canned, name), 'utf8');
  } catch {
    return '';
  }
}

/** Starts the fake and points .env.deploy at it, the way an owner's file points at DanBot. */
async function startPanel(type: 'aio' | 'nodejs'): Promise<FakePanel> {
  const panel = await startFakePanel({ type });
  fake = panel;
  upsertEnvFile(envFile, 'DBH_PANEL_URL', panel.url);
  upsertEnvFile(envFile, 'CLOUDFLARE_IPS_URL', panel.cloudflareIpsUrl);
  return panel;
}

function savedEnv(): Record<string, string> {
  return parseEnvText(readFileSync(envFile, 'utf8'));
}

function serverEnv(panel: FakePanel): Record<string, string> {
  return parseEnvText(panel.readFile('/.env') ?? '');
}

/**
 * Runs the wizard with ANSWERS on stdin, one per line, deploying a stub bundle. Resolves with the
 * exit code and everything it printed, stdout and stderr together.
 */
function runWizard(
  answers: string[],
  extraEnv: Record<string, string> = {},
): Promise<{ code: number | null; out: string }> {
  const bundle = join(work, 'server.mjs');
  writeFileSync(bundle, stubServerSource({ version: 'w1' }));
  const args = ['--bundle', bundle, '--collision-dir', hifi, '--timeout', '60'];
  const child = spawn('/bin/bash', [SCRIPT, '--env-file', envFile, '--', ...args], {
    cwd: work,
    env: {
      PATH: `${bin}:${process.env.PATH ?? '/usr/bin:/bin'}`,
      HOME: home,
      TMPDIR: tmpdir(),
      LANG: 'C',
      REAL_NODE: process.execPath,
      CANNED: canned,
      ...extraEnv,
    },
  });
  let out = '';
  child.stdout.on('data', (chunk: Buffer) => {
    out += chunk.toString();
  });
  child.stderr.on('data', (chunk: Buffer) => {
    out += chunk.toString();
  });
  child.stdin.on('error', () => {}); // it may stop before reading every answer
  child.stdin.end(`${answers.join('\n')}\n`);
  return new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, out }));
  });
}

/** A self-signed stand-in for a Cloudflare origin certificate, or null without openssl. */
function makeCert(dir: string, domain: string): { cert: string; key: string } | null {
  const cert = join(dir, 'cert.pem');
  const key = join(dir, 'key.pem');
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
        `/O=CloudFlare, Inc./OU=CloudFlare Origin CA/CN=${domain}`,
        '-addext',
        `subjectAltName=DNS:*.${domain},DNS:${domain}`,
      ],
      { stdio: 'ignore' },
    );
    return { cert, key };
  } catch {
    return null;
  }
}

/** A PEM file's lines the way a terminal paste delivers them: bracketed paste and \r\n. */
function pasted(file: string, before: string[] = []): string[] {
  const lines = readFileSync(file, 'utf8').trim().split('\n');
  lines[0] = `\x1b[200~${lines[0]}`;
  lines[lines.length - 1] += '\x1b[201~';
  return [...before, ...lines.map((line) => `${line}\r`)];
}

describe('whole runs against the fake panel', () => {
  it(
    'sets up an AIO server with no domain and deploys; a re-run adds a domain',
    async () => {
      const panel = await startPanel('aio');
      const first = await runWizard(
        [
          '', // Ready to start?
          FAKE_API_KEY,
          `${panel.url}/server/${panel.serverId}`,
          '', // stage 1
          'y', // make the startup changes
          '', // stage 2
          '', // stage 3
          '', // no domain yet
          '', // stage 4
          'y', // deploy now
          '', // stage 8
        ],
        { DBH_SERVER_ID: 'deadbeef', GAME_SERVER_HOST: 'evil.test' },
      );
      const out = first.out;
      expect(first.code, out).toBe(0);
      expect(out).toMatch(/Ignoring .*DBH_SERVER_ID.* from the environment/);
      expect(out).toMatch(/Ignoring .*GAME_SERVER_HOST.* from the environment/);
      const env = savedEnv();
      expect(env, out).toMatchObject({
        DBH_API_KEY: FAKE_API_KEY,
        DBH_SERVER_ID: panel.serverId,
        TLS_ROUTE: 'none',
      });
      expect(env.SETUP_NODE_RTT_MS).toMatch(/^\d+(\.\d+)?$/);
      expect(env.METRICS_TOKEN).toMatch(/^[A-Za-z0-9_-]{32}$/); // the deploy made one
      expect(env.GAME_SERVER_HOST).toBeUndefined();
      expect(statSync(envFile).mode & 0o777).toBe(0o600);
      const text = readFileSync(envFile, 'utf8');
      expect(text).toContain(`# SERVER_ENV_DEFAULT_MODE='${DEFAULT_MATCH_MODE}'`);
      expect(panel.variableValue).toBe('node server.mjs');
      const health = await fetch(`http://127.0.0.1:${panel.gamePort}/healthz`);
      expect((await health.json()).version).toBe('w1');
      expect(out).toContain(`connected to ws://127.0.0.1:${panel.gamePort}/`);
      expect(out).toContain('Setup complete');
      expect(out).toContain(`Game server: ws://127.0.0.1:${panel.gamePort}`);
      expect(out).toContain(`http://localhost:5173/?server=ws://127.0.0.1:${panel.gamePort}`);
      expect(out).toMatch(/Skipped: there's no domain yet/);
      expect(out).not.toContain(FAKE_API_KEY);
      expect(cannedFile('opened.log')).toContain(`${panel.url}/account/api`);

      // The domain is bought now, but Cloudflare doesn't run its DNS yet: the owner stops there.
      can(
        'ns-check',
        "fail: folktown.test uses ns1.registrar.test, ns2.registrar.test, not Cloudflare's name servers",
        1,
      );
      const second = await runWizard([
        '', // Ready to start?
        '', // keep the API key and server
        '', // stage 1
        '', // stage 2
        '', // don't measure again
        '', // stage 3
        'y', // set up a domain now
        'folktown.test',
        '', // the Cloudflare route
        '3', // stop until Cloudflare says it's active
      ]);
      expect(second.code, second.out).toBe(0);
      expect(savedEnv(), second.out).toMatchObject({
        TLS_ROUTE: 'cloudflare',
        GAME_SERVER_HOST: 'play.folktown.test',
        SETUP_DOMAIN: 'folktown.test',
        ALLOWED_ORIGINS_EXTRA: 'https://folktown.test,https://www.folktown.test',
        SETUP_NODE_RTT_MS: env.SETUP_NODE_RTT_MS,
      });
      expect(second.out).toContain('Add a domain → folktown.test');
      expect(second.out).toContain('re-run pnpm net:setup');
      expect(cannedFile('opened.log')).toContain('https://dash.cloudflare.com/');
    },
    RUN_TIMEOUT_MS,
  );

  it(
    'sets up a Node.js server behind Cloudflare with a pasted certificate; a re-run changes nothing',
    async () => {
      const pemDir = join(work, 'pem');
      mkdirSync(pemDir);
      const pair = makeCert(pemDir, 'folktown.test');
      if (!pair) return; // no openssl
      const panel = await startPanel('nodejs');
      can(
        'ns-check',
        'ok: folktown.test is on Cloudflare (ada.ns.cloudflare.com, bob.ns.cloudflare.com)',
      );
      can('probe-dns-only', 'dns-ok');
      can('probe', 'ok');
      can(
        'ws-check',
        'ok: connected to wss://play.folktown.test/ in 31 ms (Origin https://folktown.test)',
      );
      can('rtt', '12.5');
      const first = await runWizard([
        '', // Ready to start?
        FAKE_API_KEY,
        panel.serverId, // just the ID
        '', // stage 1
        'y', // make the startup changes
        '', // stage 2
        '', // stage 3
        'https://www.FolkTown.test/',
        '', // the Cloudflare route
        '', // stage 4
        '', // DNS record and Origin Rule saved
        '', // stage 5
        '', // paste the certificate and key
        ...pasted(pair.cert, ['Origin Certificate']),
        ...pasted(pair.key),
        '', // SSL/TLS is Full (strict)
        '', // Vercel variable saved
        'https://vercel.com/rithvik-scope/folktown',
        '', // stage 7
        'y', // deploy now
        '', // stage 8
      ]);
      const out = first.out;
      expect(first.code, out).toBe(0);
      expect(savedEnv(), out).toMatchObject({
        TLS_ROUTE: 'cloudflare',
        GAME_SERVER_HOST: 'play.folktown.test',
        SETUP_DOMAIN: 'folktown.test',
        SETUP_CF_ZONE: 'folktown.test',
        SETUP_CF_DNS_IPV4: '127.0.0.1',
        SETUP_CF_ORIGIN_RULE_PORT: String(panel.gamePort),
        SETUP_CF_SSL_MODE: 'full-strict',
        SETUP_NODE_RTT_MS: '12.5',
        ORIGIN_CERT_PATH: '~/.folktown/origin-cert.pem',
        ORIGIN_KEY_PATH: '~/.folktown/origin-key.pem',
        SETUP_VERCEL_URL: 'wss://play.folktown.test',
        SETUP_VERCEL_PROJECT: 'https://vercel.com/rithvik-scope/folktown',
        ALLOWED_ORIGINS_EXTRA:
          'https://folktown.test,https://www.folktown.test,https://folktown-*-rithvik-scope.vercel.app',
      });
      // The pasted blocks come out clean, in a folder only the owner can open.
      const saved = join(home, '.folktown');
      expect(statSync(saved).mode & 0o777).toBe(0o700);
      for (const [name, original] of [
        ['origin-cert.pem', pair.cert],
        ['origin-key.pem', pair.key],
      ]) {
        expect(readFileSync(join(saved, name), 'utf8')).toBe(
          `${readFileSync(original, 'utf8').trim()}\n`,
        );
        expect(statSync(join(saved, name)).mode & 0o777).toBe(0o600);
      }
      const keyBody = readFileSync(pair.key, 'utf8').split('\n')[1];
      expect(out).not.toContain(keyBody);
      expect(out).not.toContain(FAKE_API_KEY);
      expect(out).toContain('received the private key');
      expect(out).toContain('Skipping the text before the -----BEGIN line.');
      // The panel and the deployed server.
      expect(panel.variableValue).toBe('server.mjs');
      expect(panel.image).toMatch(/nodejs_24$/);
      // Each planned change is listed once, then what the panel did.
      expect(out.split('will change BOT_JS_FILE').length - 1, out).toBe(1);
      expect(out).toContain('BOT_JS_FILE = "server.mjs"');
      expect(out).toContain('image ghcr.io/parkervcp/yolks:nodejs_24');
      const server = serverEnv(panel);
      expect(server.TLS_CERT_FILE).toBeTruthy();
      expect(server.ALLOWED_ORIGINS.split(',')).toEqual(
        expect.arrayContaining([
          'https://folktown.test',
          'https://www.folktown.test',
          'https://folktown-*-rithvik-scope.vercel.app',
          'https://folktown.vercel.app',
        ]),
      );
      // The checks through Cloudflare.
      const calls = cannedFile('calls.log');
      for (const command of ['ns-check', 'probe --dns-only', 'probe --env-file', 'ws-check']) {
        expect(calls).toContain(` ${command}`);
      }
      expect(calls).toContain('rtt --url https://play.folktown.test/healthz');
      expect(out).toContain('https://play.folktown.test/healthz answers through Cloudflare.');
      expect(out).toContain(
        'Round trip: 12.5 ms straight to the node, 12.5 ms through Cloudflare.',
      );
      expect(out).toContain('Game server: wss://play.folktown.test');

      // A re-run with Enter for everything checks each stage and writes nothing.
      const before = readFileSync(envFile, 'utf8');
      const second = await runWizard(Array(16).fill(''));
      expect(second.code, second.out).toBe(0);
      expect(readFileSync(envFile, 'utf8')).toBe(before);
      expect(second.out).not.toContain('wrote');
      expect(second.out).toContain('SSL/TLS is Full (strict).');
      expect(second.out).toContain("Vercel's VITE_GAME_SERVER_URL is wss://play.folktown.test.");
      expect(second.out).toContain('Setup complete');
    },
    RUN_TIMEOUT_MS,
  );
});

describe('helpers', () => {
  let lib = '';

  beforeEach(() => {
    lib = join(work, 'lib.sh');
    const text = readFileSync(SCRIPT, 'utf8');
    writeFileSync(lib, text.slice(0, text.lastIndexOf('run_wizard "$@"; exit')));
  });

  /** Runs BODY with the wizard's functions loaded; ARGS are $4 onwards. */
  function bash(body: string, args: string[] = [], input = ''): string {
    const script = `source "$1"; ENV_FILE="$2"; START_DIR="$3"; ${body}`;
    return execFileSync('/bin/bash', ['-c', script, 'bash', lib, envFile, work, ...args], {
      input,
      encoding: 'utf8',
      env: { PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: home, LANG: 'C' },
    });
  }

  it('domain_from finds the domain in what the owner types', () => {
    const cases: Record<string, string> = {
      'https://www.FolkTown.gg/path?x=1': 'folktown.gg',
      'play.folktown.gg': 'folktown.gg',
      'folktown.gg.': 'folktown.gg',
      ' folktown.co.uk ': 'folktown.co.uk',
      'http://folktown.gg:8080': 'folktown.gg',
      'play.gg': 'play.gg',
      'xn--p1ai.xn--p1ai': 'xn--p1ai.xn--p1ai',
      folktown: 'FAIL',
      '-bad.gg': 'FAIL',
      '10.0.0.10': 'FAIL',
      'a.b': 'FAIL',
    };
    for (const [input, want] of Object.entries(cases)) {
      expect(bash('domain_from "$4" || printf FAIL', [input]), input).toBe(want);
    }
  });

  it('list_with drops, dedupes and adds items', () => {
    expect(bash('list_with "a,b, c,,a" "b" d a')).toBe('a,c,d');
    expect(bash('list_with "" ""')).toBe('');
    const extra = 'https://old.gg,https://www.old.gg,https://folktown-*-me.vercel.app';
    expect(
      bash('list_with "$4" "https://old.gg https://www.old.gg" "$5" "$6"', [
        extra,
        'https://new.gg',
        'https://www.new.gg',
      ]),
    ).toBe('https://folktown-*-me.vercel.app,https://new.gg,https://www.new.gg');
  });

  it('saved reads what write_env and upsertEnvFile write; remember skips writes that change nothing', () => {
    const value = `it's $HOME a\\b "q"`;
    expect(bash('write_env ODD "$4" >/dev/null; saved ODD', [value])).toBe(value);
    expect(savedEnv().ODD).toBe(value);
    upsertEnvFile(envFile, 'FROM_NODE', value);
    expect(bash('saved FROM_NODE')).toBe(value);
    expect(bash('remember FROM_NODE "$4"', [value])).toBe('');
    expect(bash('remember FROM_NODE other')).toContain('wrote FROM_NODE');
    expect(bash('saved MISSING; printf "[%s]" "$?"')).toBe('[0]');
  });

  it('remember and server_keys_note leave .env.deploy readable by its owner alone', () => {
    writeFileSync(envFile, "DBH_API_KEY='secret'\n");
    chmodSync(envFile, 0o644);
    bash('remember DBH_SERVER_ID 1a2b3c4d');
    expect(statSync(envFile).mode & 0o777).toBe(0o600);
    chmodSync(envFile, 0o644);
    bash('server_keys_note');
    expect(statSync(envFile).mode & 0o777).toBe(0o600);
    expect(savedEnv()).toEqual({ DBH_API_KEY: 'secret', DBH_SERVER_ID: '1a2b3c4d' });
  });

  it('unquote_path undoes the quotes and escapes of a dragged-in path', () => {
    const cases: Record<string, string> = {
      "'/My Files/cert.pem'": '/My Files/cert.pem',
      ' "/My Files/cert.pem" ': '/My Files/cert.pem',
      '/My\\ Files/cert\\(1\\).pem ': '/My Files/cert(1).pem',
      '~/.folktown/cert.pem': '~/.folktown/cert.pem',
      'certs/cert.pem': 'certs/cert.pem',
    };
    for (const [input, want] of Object.entries(cases)) {
      expect(bash('unquote_path "$4"', [input]), input).toBe(want);
    }
  });

  it('ask_path saves the real path, and asks again for a missing file or one in the repo', () => {
    mkdirSync(join(home, 'certs'));
    const key = join(home, 'certs', 'origin key.pem');
    writeFileSync(key, 'key');
    const body = 'PATH="$5:$PATH"; DEPLOY="$4"; ask_path ORIGIN_KEY_PATH "Key file:"';
    const args = [DEPLOY, dirname(process.execPath)];
    const typed = [join(REPO_ROOT, 'package.json'), 'nowhere.pem', '~/certs/origin\\ key.pem'];
    const out = bash(`${body}; printf "<%s>" "$ORIGIN_KEY_PATH"`, args, `${typed.join('\n')}\n`);
    expect(out).toContain(`is inside the repo (${realpathSync.native(REPO_ROOT)})`);
    expect(out).toContain(`there's no file at ${join(realpathSync.native(work), 'nowhere.pem')}`);
    expect(out).toContain(`<${realpathSync.native(key)}>`);
    expect(savedEnv().ORIGIN_KEY_PATH).toBe(realpathSync.native(key));
    expect(bash(`${body} || printf "<eof>"`, args)).toContain('<eof>');
  });

  it('vercel_default reads the address the site builds with when Vercel has none', () => {
    const repo = join(work, 'repo');
    mkdirSync(repo);
    expect(bash('REPO_ROOT="$4"; vercel_default', [repo])).toBe('');
    const build = 'VITE_GAME_SERVER_URL=$' + '{VITE_GAME_SERVER_URL:-wss://x.test:1} pnpm build';
    writeFileSync(join(repo, 'vercel.json'), JSON.stringify({ buildCommand: build }, null, 2));
    expect(bash('REPO_ROOT="$4"; vercel_default', [repo])).toBe('wss://x.test:1\n');
    // The real vercel.json still has a default the wizard can read.
    expect(bash('REPO_ROOT="$4"; vercel_default', [REPO_ROOT])).toMatch(/^wss:\/\/[^\s}]+\n$/);
  });

  it('read_pem takes one pasted block and skips the text around it', () => {
    const input = [
      'copied with it',
      '\x1b[200~-----BEGIN CERTIFICATE-----\r',
      'AAAA\r',
      '  BBBB  \r',
      '',
      '-----END CERTIFICATE-----\x1b[201~\r',
      'after',
    ].join('\n');
    const out = bash('read_pem pem shown "Paste:"; printf "<%s>" "$pem"', [], input);
    expect(out).toContain('Skipping the text before the -----BEGIN line.');
    expect(out).toContain('<-----BEGIN CERTIFICATE-----\nAAAA\nBBBB\n-----END CERTIFICATE----->');
    const unfinished = '-----BEGIN CERTIFICATE-----\nAAAA\n';
    expect(bash('read_pem pem shown "Paste:" || printf FAILED', [], unfinished)).toContain(
      'FAILED',
    );
    const key = '-----BEGIN PRIVATE KEY-----\nSECRET\n-----END PRIVATE KEY-----\n';
    const hidden = bash('read_pem pem hidden "Paste:"; printf "<%s>" "$pem"', [], key);
    expect(hidden).toContain('received the private key');
    expect(hidden.slice(0, hidden.indexOf('<'))).not.toContain('SECRET');
    expect(hidden).toContain('<-----BEGIN PRIVATE KEY-----\nSECRET\n-----END PRIVATE KEY----->');
  });

  it('choose asks until it gets a listed number, and fails at the end of input', () => {
    const out = bash(
      'choose pick 1 "Which?" one two three; printf "<%s>" "$pick"',
      [],
      'x\n9\n0\n2\n',
    );
    expect(out.match(/Type a number from 1 to 3/g)).toHaveLength(3);
    expect(out).toContain('<2>');
    expect(bash('choose pick 2 "Which?" one two; printf "<%s>" "$pick"', [], '\n')).toContain(
      '<2>',
    );
    expect(bash('choose pick 1 "Which?" one two || printf "<eof>"')).toContain('<eof>');
  });

  it("server_keys_note lists the server's optional settings once, commented out, with its defaults", () => {
    bash('server_keys_note; server_keys_note');
    const text = readFileSync(envFile, 'utf8');
    expect(text.match(/^# Optional game server settings/gm)).toHaveLength(1);
    for (const [key, value] of [
      ['DEFAULT_MODE', DEFAULT_MATCH_MODE],
      ['MAX_ROOMS_PER_IP', DEFAULT_MAX_ROOMS_PER_IP],
      ['MAX_PRIVATE_ROOMS_PER_IP', DEFAULT_MAX_PRIVATE_ROOMS_PER_IP],
      ['PUBLIC_ROOM_RESERVE', DEFAULT_PUBLIC_ROOM_RESERVE],
      ['STATE_FILE', DEFAULT_STATE_FILE],
    ]) {
      expect(text).toContain(`\n# SERVER_ENV_${key}='${value}'\n`);
    }
    expect(parseEnvText(text)).toEqual({});
    expect(statSync(envFile).mode & 0o777).toBe(0o600);
  });
});

describe('command line', () => {
  it('prints help, and refuses unknown options and a missing value', () => {
    const help = spawnSync('/bin/bash', [SCRIPT, '--help'], { encoding: 'utf8' });
    expect(help.status).toBe(0);
    expect(help.stdout).toContain('Usage: tools/net/danbot-setup.sh [--env-file FILE]');
    for (const args of [['--bogus'], ['--env-file'], ['--env-file', '']]) {
      const run = spawnSync('/bin/bash', [SCRIPT, ...args], { encoding: 'utf8' });
      expect(run.status, args.join(' ')).toBe(2);
      expect(run.stderr).toContain('Usage:');
    }
  });
});
