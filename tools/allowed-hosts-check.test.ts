import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
// @ts-expect-error: plain JS client module
import { avatarUrl, serverUrl } from '../packages/saltline/src/net/online.js';
// @ts-expect-error: plain JS client module
import { healthUrl, pickServer, serverList } from '../packages/saltline/src/net/servers.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const ALLOWED_HOSTS_FILE = path.join(ROOT, 'tools/allowed-hosts.txt');
const INDEX_HTML = path.join(ROOT, 'packages/saltline/index.html');
const FONTS_DIR = path.join(ROOT, 'packages/saltline/public/fonts');
const SRC_DIR = path.join(ROOT, 'packages/saltline/src');
const DIST_DIR = path.join(ROOT, 'packages/saltline/dist');
const TEST_SERVERS_FILE = path.join(ROOT, 'tools/net/test-servers.json');

const FALLBACK_ALLOWED_HOSTS = [
  'folktown.vercel.app',
  '*.vercel.app',
  'folktown.duckdns.org',
  'folktown-dev.duckdns.org',
  'localhost',
  '127.0.0.1',
  '::1',
];

/** W3C / RDF / JSON-Schema namespace URIs (never network requests). */
const NON_NETWORK_SPEC_URIS = new Set([
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/1999/xhtml',
  'http://www.w3.org/1999/xlink',
  'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
  'http://www.w3.org/2001/XMLSchema-instance',
  'http://www.w3.org/XML/1998/namespace',
  'http://www.w3.org/2000/xmlns/',
  'http://purl.org/dc/elements/1.1/',
  'http://purl.org/dc/terms/',
  'http://json-schema.org/draft-07/schema#',
]);

/** Static CC0 license attribution metadata strings inside bundled @dicebear/notionists (inert RDF text, only allowed in dist/). */
const VENDOR_INERT_METADATA_URIS = new Set([
  'https://creativecommons.org/publicdomain/zero/1.0/',
  'https://heyzoish.gumroad.com/l/notionists',
  'https://bio.link/heyzoish',
]);

/** Forbidden commercial, analytics, font-CDN, weather, or third-party avatar domains (V-DONE-003, V-EXP-016). */
const FORBIDDEN_HOST_PATTERNS = [
  /(^|\.)googleapis\.com$/i,
  /(^|\.)gstatic\.com$/i,
  /(^|\.)google-analytics\.com$/i,
  /(^|\.)googletagmanager\.com$/i,
  /(^|\.)doubleclick\.net$/i,
  /(^|\.)googlesyndication\.com$/i,
  /(^|\.)stripe\.com$/i,
  /(^|\.)paypal\.com$/i,
  /(^|\.)patreon\.com$/i,
  /(^|\.)ko-fi\.com$/i,
  /(^|\.)buymeacoffee\.com$/i,
  /(^|\.)readyplayer\.me$/i,
  /(^|\.)open-meteo\.com$/i,
];

function loadAllowlist(): string[] {
  if (!existsSync(ALLOWED_HOSTS_FILE)) return FALLBACK_ALLOWED_HOSTS;
  return readFileSync(ALLOWED_HOSTS_FILE, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*$/, '').trim())
    .filter((line) => line.length > 0);
}

function normalizeHost(rawHost: string): string {
  const lower = rawHost.trim().toLowerCase();
  if (lower.startsWith('[') && lower.endsWith(']')) return lower.slice(1, -1);
  return lower;
}

function isAllowedHost(hostname: string, allowlist: readonly string[]): boolean {
  const host = normalizeHost(hostname);
  if (!host) return false;
  for (const rawPattern of allowlist) {
    const pat = normalizeHost(rawPattern);
    if (pat.startsWith('*.')) {
      const suffix = pat.slice(1); // '.vercel.app'
      if (host.endsWith(suffix) && host.length > suffix.length) return true;
    } else if (host === pat) {
      return true;
    }
  }
  return false;
}

function stripSourceComments(content: string, ext: string): string {
  if (ext === '.html') {
    return content.replace(/<!--[\s\S]*?-->/g, '');
  }
  if (ext === '.css') {
    return content.replace(/\/\*[\s\S]*?\*\//g, '');
  }
  if (ext === '.js' || ext === '.mjs' || ext === '.ts') {
    // Strip block comments and standalone // line comments without mangling 'https://' inside strings
    return content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}()])\/\/[^\n]*/gm, '$1');
  }
  return content;
}

function walkTextFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTextFiles(full, out);
    } else if (
      /\.(html|css|js|mjs|ts|json)$/i.test(entry.name) &&
      !entry.name.endsWith('.test.ts')
    ) {
      out.push(full);
    }
  }
  return out;
}

interface UrlFinding {
  file: string;
  url: string;
  hostname: string;
}

function scanTextForUrls(file: string, rawText: string): UrlFinding[] {
  const ext = path.extname(file).toLowerCase();
  const text = stripSourceComments(rawText, ext);
  const re = /\b(?:https?|wss?):\/\/[^\s"'`<>\\)\]}]+/gi;
  const findings: UrlFinding[] = [];
  for (const match of text.matchAll(re)) {
    const cleaned = match[0].replace(/[.,;:!?]+$/, '');
    if (NON_NETWORK_SPEC_URIS.has(cleaned)) continue;
    if (file.includes(`${path.sep}dist${path.sep}`) && VENDOR_INERT_METADATA_URIS.has(cleaned)) {
      continue;
    }
    try {
      const parsed = new URL(cleaned);
      // Skip Three.js/Khronos documentation comment links that survived minification in vendor chunks
      if (
        file.includes(`${path.sep}dist${path.sep}`) &&
        /three\.(core|module)/i.test(path.basename(file)) &&
        (parsed.hostname === 'threejs.org' || parsed.hostname === 'www.khronos.org')
      ) {
        continue;
      }
      findings.push({ file, url: cleaned, hostname: parsed.hostname });
    } catch {
      // Ignore malformed template fragments such as 'https://' + host
    }
  }
  return findings;
}

function findUnallowedUrls(
  findings: readonly UrlFinding[],
  allowlist: readonly string[],
): UrlFinding[] {
  return findings.filter(
    (f) =>
      !isAllowedHost(f.hostname, allowlist) ||
      FORBIDDEN_HOST_PATTERNS.some((pat) => pat.test(normalizeHost(f.hostname))),
  );
}

describe('self-hosted fonts & allowed-hosts gate (V-DONE-003, V-EXP-016)', () => {
  it('serves Saira Condensed (400/500/600/700/900) and JetBrains Mono (400/500) from valid local WOFF2 files with zero Google Fonts links', () => {
    const html = readFileSync(INDEX_HTML, 'utf8');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('fonts.gstatic.com');

    for (const weight of [400, 500, 600, 700, 900]) {
      const re = new RegExp(
        `@font-face\\s*\\{[\\s\\S]*?font-family:\\s*['"]Saira Condensed['"][\\s\\S]*?font-weight:\\s*${weight}\\b[\\s\\S]*?font-display:\\s*swap`,
      );
      expect(re.test(html), `missing @font-face for Saira Condensed ${weight}`).toBe(true);
    }
    for (const weight of [400, 500]) {
      const re = new RegExp(
        `@font-face\\s*\\{[\\s\\S]*?font-family:\\s*['"]JetBrains Mono['"][\\s\\S]*?font-weight:\\s*${weight}\\b[\\s\\S]*?font-display:\\s*swap`,
      );
      expect(re.test(html), `missing @font-face for JetBrains Mono ${weight}`).toBe(true);
    }

    const fontUrls = [...html.matchAll(/url\(['"]?(\/fonts\/[^'")]+)['"]?\)/g)].map((m) => m[1]);
    expect(fontUrls.length).toBeGreaterThanOrEqual(7);

    for (const relUrl of new Set(fontUrls)) {
      const diskPath = path.join(FONTS_DIR, path.basename(relUrl as string));
      expect(existsSync(diskPath), `missing self-hosted font ${diskPath}`).toBe(true);
      const bytes = readFileSync(diskPath);
      expect(bytes.byteLength).toBeGreaterThan(4096);
      expect(bytes.subarray(0, 4).toString('ascii')).toBe('wOF2');
    }
  });

  it('confirms every external URL across index.html, client source, and built dist matches tools/allowed-hosts.txt', () => {
    const allowlist = loadAllowlist();
    expect(allowlist.length).toBeGreaterThanOrEqual(6);

    const files = [INDEX_HTML, ...walkTextFiles(SRC_DIR), ...walkTextFiles(DIST_DIR)];
    const findings: UrlFinding[] = [];
    for (const file of files) {
      findings.push(...scanTextForUrls(file, readFileSync(file, 'utf8')));
    }

    const violations = findUnallowedUrls(findings, allowlist);
    expect(
      violations.map((v) => `${path.relative(ROOT, v.file)} -> ${v.url}`),
      'found disallowed external URLs in client source or bundle',
    ).toEqual([]);
  });

  it('catches seeded unallowed font, payment, analytics, weather, and lookalike hostnames', () => {
    const allowlist = loadAllowlist();
    const seededSamples = [
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">',
      "const s = 'https://fonts.gstatic.com/s/sairacondensed/v12/x.woff2';",
      'fetch("https://js.stripe.com/v3/");',
      'fetch("https://www.google-analytics.com/g/collect");',
      'fetch("https://api.open-meteo.com/v1/forecast");',
      'new WebSocket("wss://evilvercel.app/ws");',
    ];

    for (const sample of seededSamples) {
      const findings = scanTextForUrls('seeded.js', sample);
      expect(findings.length).toBe(1);
      expect(findUnallowedUrls(findings, allowlist).length).toBe(1);
    }
  });

  it('resolves outbound session URLs (HTML assets, server list, /healthz, online serverUrl & avatarUrl) strictly to allowed hosts', async () => {
    const allowlist = loadAllowlist();
    const origin = 'https://folktown.vercel.app';
    const html = stripSourceComments(readFileSync(INDEX_HTML, 'utf8'), '.html');

    // 1. Resolve all <link href>, <script src>, <img src>, and CSS url(...) in index.html
    const assetRefs = [
      ...[...html.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)].map((m) => m[1] as string),
      ...[...html.matchAll(/url\(["']?([^"')]+)["']?\)/gi)].map((m) => m[1] as string),
    ];
    expect(assetRefs.length).toBeGreaterThan(0);
    for (const ref of assetRefs) {
      if (ref.startsWith('data:') || ref.startsWith('#')) continue;
      const resolved = new URL(ref, `${origin}/`);
      expect(
        isAllowedHost(resolved.hostname, allowlist),
        `disallowed HTML asset ${resolved.href}`,
      ).toBe(true);
    }

    // 2. Simulate preview server discovery (servers.js + tools/net/test-servers.json)
    const testServers = JSON.parse(readFileSync(TEST_SERVERS_FILE, 'utf8')) as {
      servers: { slot: string; url: string }[];
    };
    const configuredList = serverList(testServers.servers.map((s) => s.url).join(','));
    expect(configuredList.length).toBe(testServers.servers.length);

    const contactedUrls: string[] = [];
    const picked = await pickServer({
      servers: configuredList,
      manifestUrl: `${origin}/server/manifest.json`,
      fetch: (async (input: RequestInfo | URL) => {
        const u = String(input);
        contactedUrls.push(u);
        if (u.endsWith('/server/manifest.json')) {
          return new Response(JSON.stringify({ version: 'site-test123456' }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            ok: true,
            version: u.includes(':2089/') ? 'site-test123456' : 'other',
            idle: false,
          }),
          { status: 200 },
        );
      }) as typeof fetch,
    });
    expect(picked.url).toBe('wss://folktown-dev.duckdns.org:2089/');
    expect(contactedUrls.length).toBe(1 + configuredList.length);
    for (const reqUrl of [...contactedUrls, ...configuredList.map((u: string) => healthUrl(u))]) {
      const host = new URL(reqUrl).hostname;
      expect(isAllowedHost(host, allowlist), `disallowed session request host ${host}`).toBe(true);
    }

    // 3. Verify online.js rejects off-allowlist ?server= and off-origin ?avatar= overrides on production
    const prodServer = serverUrl(
      '?server=wss://attacker.example.com:9000',
      'wss://folktown.duckdns.org:8624',
      { dev: false, host: 'folktown.vercel.app' },
    );
    expect(prodServer).toBe('wss://folktown.duckdns.org:8624/');
    expect(isAllowedHost(new URL(prodServer as string).hostname, allowlist)).toBe(true);

    const safeAvatar = avatarUrl(
      '?avatar=https://readyplayer.me/avatar.glb',
      undefined,
      `${origin}/`,
    );
    expect(safeAvatar).toBeNull();
    const sameOriginAvatar = avatarUrl('?avatar=/campus/player.glb', undefined, `${origin}/`);
    expect(sameOriginAvatar).toBe(`${origin}/campus/player.glb`);
    expect(isAllowedHost(new URL(sameOriginAvatar as string).hostname, allowlist)).toBe(true);
  });
});
