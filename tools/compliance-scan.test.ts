import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM tool module
import {
  DEFAULT_ROOT,
  isHostAllowed,
  loadAllowedHosts,
  loadDenylistNames,
  MIN_DENYLIST_ENTRIES,
  runComplianceScan,
  scanMonetizationAndTrackers,
  scanPurdueMarks,
  scanRealPeople,
  scanSecrets,
} from './compliance-scan.mjs';

const tempDirs: string[] = [];

function makeTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-compliance-'));
  tempDirs.push(dir);
  fs.mkdirSync(path.join(dir, 'tools'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'packages/saltline/src/ui'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'packages/saltline/public/models'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'packages/shared/src'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'packages/sim/src'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'data/zones'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'data/quests'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ name: 'fixture', private: true, dependencies: { three: '0.180.0' } }),
  );
  fs.copyFileSync(
    path.join(DEFAULT_ROOT, 'tools/denylist-names.txt'),
    path.join(dir, 'tools/denylist-names.txt'),
  );
  fs.copyFileSync(
    path.join(DEFAULT_ROOT, 'tools/allowed-hosts.txt'),
    path.join(dir, 'tools/allowed-hosts.txt'),
  );
  return dir;
}

function makeGlbBuffer(jsonObj: unknown): Buffer {
  const jsonText = JSON.stringify(jsonObj);
  const paddedLen = Math.ceil(Buffer.byteLength(jsonText, 'utf8') / 4) * 4;
  const jsonBuf = Buffer.alloc(paddedLen, 0x20);
  jsonBuf.write(jsonText, 'utf8');
  const totalLen = 12 + 8 + paddedLen;
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4); // version 2
  header.writeUInt32LE(totalLen, 8);
  header.writeUInt32LE(paddedLen, 12);
  header.writeUInt32LE(0x4e4f534a, 16); // 'JSON'
  return Buffer.concat([header, jsonBuf]);
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('tools/denylist-names.txt and tools/allowed-hosts.txt', () => {
  it('contains >= 200 distinct multi-token real Purdue person names', () => {
    const names = loadDenylistNames();
    expect(names.length).toBeGreaterThanOrEqual(MIN_DENYLIST_ENTRIES);
    for (const name of names) {
      expect(name.split(/\s+/).length).toBeGreaterThanOrEqual(2);
    }
    const lower = new Set(names.map((n: string) => n.toLowerCase()));
    expect(lower.has('mung chiang')).toBe(true);
    expect(lower.has('mitchell daniels')).toBe(true);
    expect(lower.has('gene keady')).toBe(true);
    expect(lower.has('matt painter')).toBe(true);
    expect(lower.has('purdue pete')).toBe(true);
  });

  it('allows canonical FolkTown hosts and rejects third-party / non-matching hosts (V-DONE-003)', () => {
    const hosts = loadAllowedHosts();
    expect(isHostAllowed('folktown.vercel.app', hosts)).toBe(true);
    expect(isHostAllowed('folktown-git-dev-team.vercel.app', hosts)).toBe(true);
    expect(isHostAllowed('folktown.duckdns.org', hosts)).toBe(true);
    expect(isHostAllowed('folktown-dev.duckdns.org', hosts)).toBe(true);
    expect(isHostAllowed('localhost', hosts)).toBe(true);
    expect(isHostAllowed('127.0.0.1', hosts)).toBe(true);

    expect(isHostAllowed('vercel.app', hosts)).toBe(false);
    expect(isHostAllowed('evilvercel.app', hosts)).toBe(false);
    expect(isHostAllowed('api.open-meteo.com', hosts)).toBe(false);
    expect(isHostAllowed('js.stripe.com', hosts)).toBe(false);
    expect(isHostAllowed('www.google-analytics.com', hosts)).toBe(false);
    expect(isHostAllowed('ko-fi.com', hosts)).toBe(false);
  });
});

describe('V-DONE-001 · scanRealPeople', () => {
  it('passes clean fictional dialogue, comments, and owner-kept street geography', () => {
    const root = makeTempRepo();
    fs.writeFileSync(
      path.join(root, 'packages/saltline/src/ui/hud.js'),
      [
        '// Developer note referencing Mung Chiang and Gene Keady in a source comment only',
        "export const QUEST_GIVER = 'Dean Evelyn Hart';",
        "export const ROAD = 'Mitch Daniels Boulevard';",
        "export const DRIVE = 'North Martin Jischke Drive';",
      ].join('\n'),
    );
    fs.writeFileSync(
      path.join(root, 'data/quests/main.json'),
      JSON.stringify({ giver: 'Commander Vance', target: 'Irongate Contractor' }),
    );
    const res = scanRealPeople({ rootDir: root, strictSignage: true });
    expect(res.errors).toEqual([]);
  });

  it('flags denylisted real-person names in source strings, middle-initial variants, quest data, bundle, and GLB metadata', () => {
    const root = makeTempRepo();
    fs.writeFileSync(
      path.join(root, 'packages/saltline/src/ui/npc.js'),
      "export const line = 'Talk to Mung Chiang outside the hall';\n",
    );
    fs.writeFileSync(
      path.join(root, 'data/quests/coach.json'),
      JSON.stringify({ boss: 'Gene Keady', backup: 'Steven C. Beering' }),
    );
    fs.mkdirSync(path.join(root, 'packages/saltline/dist/assets'), { recursive: true });
    fs.writeFileSync(
      path.join(root, 'packages/saltline/dist/assets/app.js'),
      'const mascot="Purdue Pete";',
    );
    fs.writeFileSync(
      path.join(root, 'packages/saltline/public/models/statue.glb'),
      makeGlbBuffer({ asset: { version: '2.0' }, nodes: [{ name: 'Matt Painter' }] }),
    );

    const res = scanRealPeople({ rootDir: root });
    const joined = res.errors.join('\n');
    expect(joined).toContain('Mung Chiang');
    expect(joined).toContain('Gene Keady');
    expect(joined).toContain('Steven Beering');
    expect(joined).toContain('Purdue Pete');
    expect(joined).toContain('Matt Painter');
  });
});

describe('V-DONE-002 · scanPurdueMarks', () => {
  it('does not false-positive on substrings like repeater, sealed, compete, or peter', () => {
    const root = makeTempRepo();
    fs.writeFileSync(path.join(root, 'packages/saltline/public/models/repeater.png'), 'ok');
    fs.writeFileSync(path.join(root, 'packages/saltline/public/models/sealed-crate.jpg'), 'ok');
    fs.writeFileSync(
      path.join(root, 'packages/saltline/public/models/compete.gltf'),
      JSON.stringify({ asset: { version: '2.0' }, nodes: [{ name: 'sealed_repeater_peter' }] }),
    );
    const res = scanPurdueMarks({ rootDir: root });
    expect(res.errors).toEqual([]);
  });

  it('flags motion-p, seal, pete, and wordmark in asset filenames and GLTF/GLB metadata', () => {
    const root = makeTempRepo();
    fs.writeFileSync(path.join(root, 'packages/saltline/public/models/motion-p.png'), 'x');
    fs.writeFileSync(path.join(root, 'packages/saltline/public/models/plaza_seal.jpg'), 'x');
    fs.writeFileSync(path.join(root, 'packages/saltline/public/models/mascot-pete.webp'), 'x');
    fs.writeFileSync(path.join(root, 'packages/saltline/src/ui/purdue_wordmark.svg'), '<svg/>');
    fs.writeFileSync(
      path.join(root, 'packages/saltline/public/models/banner.glb'),
      makeGlbBuffer({ asset: { version: '2.0' }, materials: [{ name: 'motion_p_gold' }] }),
    );

    const res = scanPurdueMarks({ rootDir: root });
    const joined = res.errors.join('\n');
    expect(joined).toContain('motion-p.png');
    expect(joined).toContain('plaza_seal.jpg');
    expect(joined).toContain('mascot-pete.webp');
    expect(joined).toContain('purdue_wordmark.svg');
    expect(joined).toContain('banner.glb');
  });

  it('quarantines reserved dsai-seal.jpg by default and flags it as an error under strict mode', () => {
    const root = makeTempRepo();
    const reservedDir = path.join(root, 'packages/saltline/public/campus/hotspots/academic-eng');
    fs.mkdirSync(reservedDir, { recursive: true });
    fs.writeFileSync(path.join(reservedDir, 'dsai-seal.jpg'), 'reserved');

    const normal = scanPurdueMarks({ rootDir: root, strict: false });
    expect(normal.errors).toEqual([]);
    expect(normal.pendingMarks.length).toBe(1);

    const strict = scanPurdueMarks({ rootDir: root, strict: true });
    expect(strict.errors.join('\n')).toContain('dsai-seal.jpg');
  });
});

describe('V-OPS-012 · scanSecrets', () => {
  it('passes clean files, .env.example templates, and synthetic test keys', () => {
    const root = makeTempRepo();
    fs.writeFileSync(path.join(root, '.env.example'), 'DBH_API_KEY=<key>\n');
    fs.writeFileSync(
      path.join(root, 'packages/saltline/src/ui/clean.js'),
      "export const authHeader = (t) => 'Bearer ' + t;\n",
    );
    const res = scanSecrets({ rootDir: root });
    expect(res.errors).toEqual([]);
  });

  it('catches PEM keys, API tokens, .env files, bundle leaks, and git-history secrets', () => {
    const root = makeTempRepo();
    execFileSync('git', ['init', '-q'], { cwd: root });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root });
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root });

    // Commit a secret in history, then delete it in the next commit
    const leakedFile = path.join(root, 'packages/shared/src/leaked.ts');
    const ghPat = `ghp_${'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8'}`;
    fs.writeFileSync(leakedFile, `export const OLD = '${ghPat}';\n`);
    execFileSync('git', ['add', '.'], { cwd: root });
    execFileSync('git', ['commit', '-q', '-m', 'accidental token'], { cwd: root });

    fs.unlinkSync(leakedFile);
    // Add active working-tree / tracked violations + bundle secret
    const pemKey = [
      `-----BEGIN ${'RSA PRIVATE KEY'}-----`,
      'MIIEpAIBAAKCAQEA0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKL',
      `-----END ${'RSA PRIVATE KEY'}-----`,
    ].join('\n');
    fs.writeFileSync(path.join(root, 'packages/shared/src/key.txt'), pemKey);
    fs.writeFileSync(
      path.join(root, '.env.local'),
      'DBH_API_KEY=ptlc_RealSecretKeyValue1234567890abcd\n',
    );
    execFileSync('git', ['add', '-f', 'packages/shared/src/key.txt', '.env.local'], { cwd: root });
    execFileSync('git', ['commit', '-q', '-m', 'second commit'], { cwd: root });

    fs.mkdirSync(path.join(root, 'packages/saltline/dist'), { recursive: true });
    const awsKey = `AKIA${'IOSFODNN7EXAMPLE'}`;
    fs.writeFileSync(path.join(root, 'packages/saltline/dist/bundle.js'), `const k="${awsKey}";`);

    const res = scanSecrets({ rootDir: root, includeGitHistory: true });
    const joined = res.errors.join('\n');
    expect(joined).toContain('pem-private-key');
    expect(joined).toContain('.env.local');
    expect(joined).toContain('aws-access-key');
    expect(joined).toContain('github-token');
  });
});

describe('V-EXP-016 · scanMonetizationAndTrackers', () => {
  it('flags ad, payment, analytics, and donation SDKs in package.json, src, and dist', () => {
    const root = makeTempRepo();
    fs.writeFileSync(
      path.join(root, 'package.json'),
      JSON.stringify({
        name: 'fixture',
        dependencies: {
          '@stripe/stripe-js': '^4.0.0',
          '@vercel/analytics': '^1.0.0',
        },
      }),
    );
    fs.writeFileSync(
      path.join(root, 'packages/saltline/src/ui/pay.js'),
      ["const donate = 'https://ko-fi.com/folktown';", "gtag('config', 'G-123456');"].join('\n'),
    );
    fs.mkdirSync(path.join(root, 'packages/saltline/dist'), { recursive: true });
    fs.writeFileSync(
      path.join(root, 'packages/saltline/dist/index.html'),
      '<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script>',
    );

    const res = scanMonetizationAndTrackers({ rootDir: root });
    const joined = res.errors.join('\n');
    expect(joined).toContain('@stripe/stripe-js');
    expect(joined).toContain('@vercel/analytics');
    expect(joined).toContain('ko-fi.com');
    expect(joined).toContain('gtag()');
    expect(joined).toContain('googlesyndication.com');
  });
});

describe('live repository compliance scan', () => {
  it('passes all V-DONE-001, V-DONE-002, V-OPS-012, and V-EXP-016 checks on the repo and CLI', () => {
    const res = runComplianceScan({ rootDir: DEFAULT_ROOT, includeGitHistory: false });
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
    expect(res.stats.denylistCount).toBeGreaterThanOrEqual(200);
    expect(res.stats.allowedHostsCount).toBeGreaterThanOrEqual(6);

    const cliOut = execFileSync(
      process.execPath,
      [path.join(DEFAULT_ROOT, 'tools/compliance-scan.mjs'), '--no-git-history'],
      { cwd: DEFAULT_ROOT, encoding: 'utf8' },
    );
    expect(cliOut).toContain('compliance-scan PASS');
  });
});
