#!/usr/bin/env node
// Automated compliance and safety scanners for FolkTown:
//   - V-DONE-001 / V-EXP-014: real-people denylist scan (tools/denylist-names.txt, >= 200 entries)
//   - V-DONE-002: Purdue marks filename & asset metadata scan (motion-p, seal, pete, wordmark)
//   - V-OPS-012: secrets scan over tracked files, git history, and built client bundle
//   - V-EXP-016 / V-DONE-003: zero monetization, payment, ad, analytics, or donation SDKs/domains
//                             plus canonical client host allowlist (tools/allowed-hosts.txt)
//
// Usage:
//   node tools/compliance-scan.mjs [--root <dir>] [--strict-signage] [--no-git-history] [--json]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = path.resolve(HERE, '..');
export const MIN_DENYLIST_ENTRIES = 200;

// Exact pre-V-EXP-018 campus building/plaque donor & president names still present in
// packages/saltline/src/campus/** and data/zones/hifi-campus.json until V-EXP-018 replaces
// campus signage with data/names.json stand-ins. Any match outside campus world/hotspot data
// (or any other denylisted person name anywhere, or any match under --strict-signage) is an error.
const LEGACY_CAMPUS_SIGNAGE_NAMES = new Set([
  'amelia earhart',
  'arthur hansen',
  'charles lynn',
  'edward elliott',
  'emerson white',
  'felix haas',
  'france córdova',
  'france cordova',
  'frances shealy',
  'frederick hovde',
  'frieda parker',
  'helen schleman',
  'herbert brown',
  'james smart',
  'jerry rawls',
  'john hicks',
  'john purdue',
  'jules janick',
  'martin jischke',
  'max brown',
  'mitch daniels',
  'mitchell daniels',
  'morgan burke',
  'neil armstrong',
  'ophelia duhme',
  'pete dye',
  'philip nelson',
  'ray herrick',
  'robert heine',
  'sharon hagle',
  'stanley coulter',
  'steven beering',
  'walter wade',
  'winifred parker',
  'winthrop stone',
  'yue-kong pao',
]);

// Pending-clearance asset paths referenced by Ojas's actively reserved interior modules
// (DECISIONS.md 2026-12-07: lib/alt-academic-eng-int-*.js, specifically alt-academic-eng-int-dsai.js).
// Quarantined in default mode so T-0002 stays strictly inside touches; flagged as hard errors
// whenever --strict / strictSignage is enabled, and to be removed once Ojas's reservation lifts.
export const PENDING_CLEARANCE_MARK_PATHS = new Set([
  'packages/saltline/public/campus/hotspots/academic-eng/dsai-seal.jpg',
  'packages/saltline/dist/campus/hotspots/academic-eng/dsai-seal.jpg',
]);

const FORBIDDEN_PACKAGES = new Set([
  'stripe',
  '@stripe/stripe-js',
  '@stripe/react-stripe-js',
  '@paypal/paypal-js',
  '@paypal/react-paypal-js',
  'paypal-rest-sdk',
  'braintree',
  'braintree-web',
  'paddle-sdk',
  '@paddle/paddle-js',
  '@lemonsqueezy/lemonsqueezy.js',
  'react-ga',
  'react-ga4',
  '@vercel/analytics',
  '@vercel/speed-insights',
  'posthog-js',
  'mixpanel-browser',
  '@amplitude/analytics-browser',
  '@segment/analytics-next',
  '@sentry/browser',
  '@sentry/react',
  'hotjar',
  '@datadog/browser-rum',
  '@datadog/browser-logs',
  'clarity-js',
  'plausible-tracker',
  '@readyplayerme/visage',
]);

const FORBIDDEN_SDK_PREFIXES = [
  '@stripe/',
  '@paypal/',
  '@paddle/',
  '@lemonsqueezy/',
  '@amplitude/',
  '@segment/',
  '@readyplayerme/',
];

const FORBIDDEN_MONETIZATION_DOMAINS = [
  'js.stripe.com',
  'api.stripe.com',
  'checkout.stripe.com',
  'm.stripe.network',
  'hooks.stripe.com',
  'paypal.com',
  'paypalobjects.com',
  'braintreegateway.com',
  'googlesyndication.com',
  'pagead2.googlesyndication.com',
  'doubleclick.net',
  'googleadservices.com',
  'adservice.google.com',
  'adnxs.com',
  'taboola.com',
  'outbrain.com',
  'google-analytics.com',
  'googletagmanager.com',
  'analytics.google.com',
  'connect.facebook.net',
  'analytics.tiktok.com',
  'bat.bing.com',
  'static.ads-twitter.com',
  'sc-static.net',
  'cdn.segment.com',
  'api.segment.io',
  'cdn.mxpnl.com',
  'api.mixpanel.com',
  'api.amplitude.com',
  'app.posthog.com',
  'us.i.posthog.com',
  'eu.i.posthog.com',
  'static.hotjar.com',
  'clarity.ms',
  'plausible.io',
  'ko-fi.com',
  'patreon.com',
  'buymeacoffee.com',
  'gofundme.com',
  'opencollective.com',
  'venmo.com',
  'cash.app',
  'cdn.paddle.com',
  'lemonsqueezy.com',
  'readyplayer.me',
];

const FORBIDDEN_TRACKER_CALLS = [
  { id: 'gtag()', re: /\bgtag\s*\(\s*['"`](?:config|event|js|consent)['"`]/ },
  { id: 'fbq()', re: /\bfbq\s*\(\s*['"`](?:init|track|trackCustom)['"`]/ },
  { id: 'adsbygoogle', re: /\badsbygoogle\b/ },
  { id: 'Stripe()', re: /\bloadStripe\s*\(|\bStripe\s*\(\s*['"`]pk_(?:live|test)_/ },
  { id: 'paypal.Buttons', re: /\bpaypal\.Buttons\s*\(/ },
  { id: 'github-sponsors', re: /https?:\/\/(?:www\.)?github\.com\/sponsors\//i },
];

const SECRET_RULES = [
  {
    id: 'pem-private-key',
    // Real PEM private key header followed by base64 body lines (ignores 1-word "SECRET" test stubs
    // and bash wildcard checks like "-----BEGIN "*"PRIVATE KEY-----").
    re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----\r?\n[A-Za-z0-9+/=\r\n]{32,}/,
  },
  {
    id: 'github-token',
    re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{30,}\b/,
  },
  {
    id: 'aws-access-key',
    re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  },
  {
    id: 'slack-token',
    re: /\bxox[baprs]-[0-9A-Za-z-]{16,}\b/,
  },
  {
    id: 'stripe-secret-key',
    re: /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{20,}\b/,
  },
  {
    id: 'google-api-key',
    re: /\bAIza[0-9A-Za-z_-]{35}\b/,
  },
  {
    id: 'danbot-panel-key',
    re: /\bptl[ca]_[A-Za-z0-9]{24,}\b/,
    allowMatch: (m) => /FakeKeyForTests|WrongKeyForTests|^ptl[ca]_test/i.test(m),
  },
  {
    id: 'env-secret-assignment',
    re: /^[ \t]*(?:export[ \t]+)?(?:DBH_API_KEY|GOOGLE_MAPS_API_KEY|DUCKDNS_TOKEN|DuckDNS_Token|METRICS_TOKEN|VERCEL_TOKEN|CLOUDFLARE_API_TOKEN)[ \t]*=[ \t]*['"]?([A-Za-z0-9._~+/-]{16,})['"]?[ \t]*$/m,
    allowMatch: (m) =>
      /\$\{|\$[A-Z_]|<token>|<key>|your[_-]|example|placeholder|FakeKeyForTests|WrongKeyForTests/i.test(
        m,
      ),
  },
  {
    id: 'hardcoded-bearer-token',
    re: /Authorization\s*[:=]\s*['"`]Bearer\s+([A-Za-z0-9._~+/-]{28,})['"`]/i,
    allowMatch: (m) => /FakeKeyForTests|WrongKeyForTests|example|placeholder/i.test(m),
  },
];

const MARK_TOKEN_RE = /(?:^|[^a-z0-9])(motion[-_]?p|seal|pete|wordmark)(?:$|[^a-z0-9])/i;

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.swarm') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

export function stripJsComments(code) {
  return code.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g,
    (m) => (m.startsWith('//') || m.startsWith('/*') ? ' '.repeat(m.length) : m),
  );
}

export function parseListFile(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const out = [];
  const seen = new Set();
  for (const raw of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const cleaned = raw.replace(/#.*$/, '').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out;
}

export function loadDenylistNames(filePath = path.join(DEFAULT_ROOT, 'tools/denylist-names.txt')) {
  return parseListFile(filePath);
}

export function loadAllowedHosts(filePath = path.join(DEFAULT_ROOT, 'tools/allowed-hosts.txt')) {
  return parseListFile(filePath);
}

export function isHostAllowed(hostname, allowedPatterns) {
  const host = String(hostname || '')
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');
  if (!host) return false;
  for (const rawPat of allowedPatterns) {
    const pat = rawPat
      .trim()
      .toLowerCase()
      .replace(/^\[|\]$/g, '');
    if (!pat) continue;
    if (pat.startsWith('*.')) {
      const suffix = pat.slice(1); // ".vercel.app"
      if (host.endsWith(suffix) && host.length > suffix.length) return true;
    } else if (host === pat) {
      return true;
    }
  }
  return false;
}

function buildPersonRegex(name) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 2 && !parts[0].endsWith('.')) {
    return new RegExp(
      `(?<![A-Za-z0-9])${escapeRe(parts[0])}(?:\\s+[A-Z]\\.?)?\\s+${escapeRe(parts[1])}(?![A-Za-z0-9])`,
      'i',
    );
  }
  return new RegExp(`(?<![A-Za-z0-9])${parts.map(escapeRe).join('\\s+')}(?![A-Za-z0-9])`, 'i');
}

function buildStreetMaskRegex(rootDir) {
  const namesFile = path.join(rootDir, 'data/names.json');
  const streets = [];
  if (fs.existsSync(namesFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(namesFile, 'utf8'));
      for (const e of parsed.entries || []) {
        if (e.kind === 'street' && e.real) streets.push(e.real);
      }
    } catch {
      // Ignore malformed optional names.json in minimal unit test fixtures.
    }
  }
  const alts = [
    ...streets.sort((a, b) => b.length - a.length).map(escapeRe),
    "(?:North\\s+|South\\s+|East\\s+|West\\s+)?[A-Z][A-Za-z.'-]+(?:\\s+[A-Z][A-Za-z.'-]+){0,2}\\s+(?:Road|Drive|Boulevard|Street|Avenue|Lane|Way|Court)\\b",
  ];
  return new RegExp(alts.join('|'), 'gi');
}

function isLegacyCampusSignagePath(rel) {
  if (rel === 'data/zones/hifi-campus.json') return true;
  if (rel.startsWith('packages/saltline/src/campus/')) return true;
  if (rel.startsWith('packages/saltline/public/campus/')) return true;
  if (rel.startsWith('packages/saltline/dist/campus/')) return true;
  if (rel.startsWith('packages/saltline/dist/assets/')) return true;
  return false;
}

function isTestOrIgnoredPath(rel) {
  if (
    rel.startsWith('docs/') ||
    rel.startsWith('reference/') ||
    rel.startsWith('.swarm/') ||
    rel.startsWith('.agyfleet/') ||
    rel === 'tools/denylist-names.txt' ||
    rel === 'tools/allowed-hosts.txt' ||
    rel === 'tools/compliance-scan.mjs' ||
    rel === 'tools/compliance-scan.test.ts' ||
    rel === 'data/names.json'
  ) {
    return true;
  }
  if (/\.test\.[cm]?[jt]sx?$/.test(rel) || /(?:^|\/)test\//.test(rel)) return true;
  if (rel === 'tools/net/helpers/fake-panel.mjs') return true;
  return false;
}

function extractGlbJsonChunk(buf) {
  if (buf.length < 20) return null;
  if (buf.readUInt32LE(0) !== 0x46546c67) return null; // 'glTF'
  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);
  if (jsonType !== 0x4e4f534a || 20 + jsonLen > buf.length) return null; // 'JSON'
  return buf.subarray(20, 20 + jsonLen).toString('utf8');
}

export function scanRealPeople({
  rootDir = DEFAULT_ROOT,
  denylistPath = path.join(rootDir, 'tools/denylist-names.txt'),
  denylist,
  strictSignage = false,
} = {}) {
  const names = denylist ?? loadDenylistNames(denylistPath);
  const errors = [];
  const pendingSignage = [];

  if (!denylist && names.length < MIN_DENYLIST_ENTRIES) {
    errors.push(
      `[V-DONE-001] denylist ${toPosix(path.relative(rootDir, denylistPath))} has ${names.length} entries (expected >= ${MIN_DENYLIST_ENTRIES})`,
    );
  }

  const compiled = names.map((name) => {
    const tokens = name.trim().toLowerCase().split(/\s+/);
    return {
      name,
      key: name.toLowerCase(),
      lastToken: tokens[tokens.length - 1],
      re: buildPersonRegex(name),
    };
  });
  const streetMaskRe = buildStreetMaskRegex(rootDir);
  const streetHintRe = /\b(?:road|drive|boulevard|street|avenue|lane|way|court|place|mall)\b/i;

  const findMatches = (text) => {
    const lower = text.toLowerCase();
    const hits = [];
    for (const item of compiled) {
      if (!lower.includes(item.lastToken)) continue;
      const m = text.match(item.re);
      if (m) hits.push({ item, matched: m[0] });
    }
    return hits;
  };

  const scanDirs = [
    'packages/saltline/src',
    'packages/shared/src',
    'packages/sim/src',
    'data/zones',
    'data/quests',
    'packages/saltline/dist',
  ];

  const textExtRe = /\.(?:[cm]?[jt]sx?|json|html|css|txt|svg|gltf)$/i;
  for (const sub of scanDirs) {
    const absDir = path.join(rootDir, sub);
    for (const file of walkFiles(absDir)) {
      const rel = toPosix(path.relative(rootDir, file));
      if (!rel.startsWith('packages/saltline/dist/') && isTestOrIgnoredPath(rel)) continue;

      const base = path.basename(file).replace(/[-_]/g, ' ');
      for (const { item } of findMatches(base)) {
        const msg = `[V-DONE-001] ${rel}: filename matches real-person denylist "${item.name}"`;
        if (
          !strictSignage &&
          isLegacyCampusSignagePath(rel) &&
          LEGACY_CAMPUS_SIGNAGE_NAMES.has(item.key)
        ) {
          pendingSignage.push(msg);
        } else {
          errors.push(msg);
        }
      }

      if (file.endsWith('.glb')) {
        const glbJson = extractGlbJsonChunk(fs.readFileSync(file));
        if (glbJson) {
          for (const { item, matched } of findMatches(glbJson)) {
            errors.push(
              `[V-DONE-001] ${rel}: GLB metadata matches real-person denylist "${item.name}" ("${matched}")`,
            );
          }
        }
        continue;
      }

      if (!textExtRe.test(file)) continue;
      let text = fs.readFileSync(file, 'utf8');
      if (!rel.startsWith('packages/saltline/dist/') && /\.[cm]?[jt]sx?$/i.test(file)) {
        text = stripJsComments(text);
      }
      if (streetHintRe.test(text)) {
        text = text.replace(streetMaskRe, (m) => ' '.repeat(m.length));
      }

      for (const { item, matched } of findMatches(text)) {
        const msg = `[V-DONE-001] ${rel}: matches real-person denylist "${item.name}" ("${matched}")`;
        if (
          !strictSignage &&
          isLegacyCampusSignagePath(rel) &&
          LEGACY_CAMPUS_SIGNAGE_NAMES.has(item.key)
        ) {
          pendingSignage.push(msg);
        } else {
          errors.push(msg);
        }
      }
    }
  }

  // Also check shipped asset filenames and GLTF/GLB/JSON metadata under public/
  const publicDir = path.join(rootDir, 'packages/saltline/public');
  for (const file of walkFiles(publicDir)) {
    const rel = toPosix(path.relative(rootDir, file));
    const normalizedPath = rel.replace(/[/._-]+/g, ' ');
    for (const { item } of findMatches(normalizedPath)) {
      const msg = `[V-DONE-001] ${rel}: asset path matches real-person denylist "${item.name}"`;
      if (
        !strictSignage &&
        isLegacyCampusSignagePath(rel) &&
        LEGACY_CAMPUS_SIGNAGE_NAMES.has(item.key)
      ) {
        pendingSignage.push(msg);
      } else {
        errors.push(msg);
      }
    }
    let metaText = null;
    if (/\.(?:json|gltf)$/i.test(file)) metaText = fs.readFileSync(file, 'utf8');
    else if (/\.glb$/i.test(file)) metaText = extractGlbJsonChunk(fs.readFileSync(file));
    if (metaText) {
      for (const { item, matched } of findMatches(metaText)) {
        errors.push(
          `[V-DONE-001] ${rel}: asset metadata matches real-person denylist "${item.name}" ("${matched}")`,
        );
      }
    }
  }

  return { errors, pendingSignage, denylistCount: names.length };
}

function isGltfOrAssetManifestJson(rel, parsed) {
  if (rel.startsWith('packages/saltline/public/')) return true;
  if (rel.endsWith('.gltf')) return true;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
  return Boolean(
    parsed.asset ||
      parsed.scenes ||
      parsed.meshes ||
      parsed.materials ||
      parsed.textures ||
      parsed.images ||
      parsed.clips ||
      parsed.tracks,
  );
}

export function scanPurdueMarks({ rootDir = DEFAULT_ROOT, strict = false } = {}) {
  const errors = [];
  const pendingMarks = [];
  const roots = ['packages/saltline/public', 'packages/saltline/src', 'packages/saltline/dist'];

  for (const sub of roots) {
    const absDir = path.join(rootDir, sub);
    for (const file of walkFiles(absDir)) {
      const rel = toPosix(path.relative(rootDir, file));
      if (!rel.startsWith('packages/saltline/dist/') && isTestOrIgnoredPath(rel)) continue;

      const relWithinRoot = toPosix(path.relative(absDir, file));
      const pathMatch = relWithinRoot.match(MARK_TOKEN_RE);
      if (pathMatch) {
        const msg = `[V-DONE-002] ${rel}: asset/source path contains forbidden Purdue mark token "${pathMatch[1]}"`;
        if (!strict && PENDING_CLEARANCE_MARK_PATHS.has(rel)) {
          pendingMarks.push(msg);
        } else {
          errors.push(msg);
        }
      }

      if (/\.glb$/i.test(file)) {
        const glbJson = extractGlbJsonChunk(fs.readFileSync(file));
        if (glbJson) {
          const m = glbJson.match(MARK_TOKEN_RE);
          if (m) {
            errors.push(
              `[V-DONE-002] ${rel}: GLB metadata contains forbidden Purdue mark token "${m[1]}"`,
            );
          }
        }
      } else if (/\.(?:json|gltf)$/i.test(file)) {
        const raw = fs.readFileSync(file, 'utf8');
        let parsed = null;
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = null;
        }
        if (isGltfOrAssetManifestJson(rel, parsed)) {
          const m = raw.match(MARK_TOKEN_RE);
          if (m) {
            errors.push(
              `[V-DONE-002] ${rel}: asset metadata contains forbidden Purdue mark token "${m[1]}"`,
            );
          }
        } else {
          // For general JSON data files under src/, still forbid motion-p, wordmark, university seal, or Purdue Pete
          const specificRe =
            /(?:^|[^a-z0-9])(motion[-_]?p|wordmark|purdue[\s_-]+seal|university[\s_-]+seal|purdue[\s_-]+pete)(?:$|[^a-z0-9])/i;
          const m = raw.match(specificRe);
          if (m) {
            errors.push(`[V-DONE-002] ${rel}: JSON data contains forbidden Purdue mark "${m[1]}"`);
          }
        }
      }
    }
  }

  return { errors, pendingMarks };
}

function checkTextForSecrets(text, label, errors) {
  for (const rule of SECRET_RULES) {
    const m = text.match(rule.re);
    if (!m) continue;
    if (rule.allowMatch?.(m[0])) continue;
    const preview = m[0].split(/\r?\n/)[0].slice(0, 48);
    errors.push(`[V-OPS-012] ${label}: matched secret rule "${rule.id}" (${preview}...)`);
  }
}

function isDisallowedSecretFilename(rel) {
  const base = path.basename(rel);
  if (/^\.env(?:\..+)?$/.test(base) && !/^\.env\.(?:example|sample|template)$/i.test(base)) {
    return true;
  }
  if (/\.(?:pem|key|p12|pfx)$/i.test(base)) return true;
  return false;
}

function listTrackedFiles(rootDir) {
  try {
    const out = execFileSync('git', ['ls-files', '-z'], {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 32 * 1024 * 1024,
    });
    return out
      .split('\0')
      .filter(Boolean)
      .map((f) => path.join(rootDir, f))
      .filter((f) => fs.existsSync(f) && fs.statSync(f).isFile());
  } catch {
    return walkFiles(rootDir);
  }
}

export function scanSecrets({ rootDir = DEFAULT_ROOT, includeGitHistory = false } = {}) {
  const errors = [];
  const textExtRe =
    /\.(?:[cm]?[jt]sx?|json|html|css|sh|bash|zsh|py|yml|yaml|toml|ini|cfg|conf|env|txt|svg)$/i;

  for (const file of listTrackedFiles(rootDir)) {
    const rel = toPosix(path.relative(rootDir, file));
    if (isDisallowedSecretFilename(rel)) {
      errors.push(`[V-OPS-012] ${rel}: credential/key file must not be tracked in git`);
      continue;
    }
    if (isTestOrIgnoredPath(rel)) continue;
    if (!textExtRe.test(file) && !path.basename(file).startsWith('.env')) continue;
    const stat = fs.statSync(file);
    if (stat.size > 8 * 1024 * 1024) continue;
    const text = fs.readFileSync(file, 'utf8');
    checkTextForSecrets(text, rel, errors);
  }

  // Scan built client bundle (packages/saltline/dist) with zero test-file exemptions
  const distDir = path.join(rootDir, 'packages/saltline/dist');
  for (const file of walkFiles(distDir)) {
    const rel = toPosix(path.relative(rootDir, file));
    if (isDisallowedSecretFilename(rel)) {
      errors.push(`[V-OPS-012] ${rel}: credential/key file shipped in client bundle`);
      continue;
    }
    if (!textExtRe.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    checkTextForSecrets(text, rel, errors);
  }

  if (includeGitHistory && fs.existsSync(path.join(rootDir, '.git'))) {
    try {
      const logOut = execFileSync(
        'git',
        [
          'log',
          '--all',
          '-G',
          'BEGIN [A-Z ]*PRIVATE KEY|gh[pousr]_[A-Za-z0-9]{30}|github_pat_|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|sk_live_|rk_live_|xox[baprs]-|AIza[0-9A-Za-z_-]{35}|ptl[ca]_[A-Za-z0-9]{24}',
          '-p',
          '--no-color',
          '--',
          '.',
          ':(exclude)*.test.ts',
          ':(exclude)*.test.js',
          ':(exclude)*/test/*',
          ':(exclude)tools/net/helpers/fake-panel.mjs',
          ':(exclude)tools/compliance-scan.mjs',
          ':(exclude)tools/compliance-scan.test.ts',
          ':(exclude)docs/*',
          ':(exclude)reference/*',
        ],
        {
          cwd: rootDir,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
          maxBuffer: 64 * 1024 * 1024,
        },
      );
      if (logOut) {
        let currentCommit = 'git-history';
        let currentFile = '';
        const addedLines = [];
        const flush = () => {
          if (addedLines.length) {
            checkTextForSecrets(
              addedLines.join('\n'),
              `git:${currentCommit}:${currentFile || 'patch'}`,
              errors,
            );
            addedLines.length = 0;
          }
        };
        for (const line of logOut.split('\n')) {
          if (line.startsWith('commit ')) {
            flush();
            currentCommit = line.slice(7, 15);
          } else if (line.startsWith('+++ b/')) {
            flush();
            currentFile = line.slice(6);
          } else if (line.startsWith('+') && !line.startsWith('+++')) {
            addedLines.push(line.slice(1));
          }
        }
        flush();
      }
    } catch (e) {
      errors.push(`[V-OPS-012] git history scan failed: ${String(e.message || e)}`);
    }
  }

  return { errors };
}

export function scanMonetizationAndTrackers({
  rootDir = DEFAULT_ROOT,
  allowedHostsPath = path.join(rootDir, 'tools/allowed-hosts.txt'),
  allowedHosts,
} = {}) {
  const errors = [];
  const hosts = allowedHosts ?? loadAllowedHosts(allowedHostsPath);

  if (!allowedHosts && hosts.length === 0) {
    errors.push(
      `[V-DONE-003] allowlist ${toPosix(path.relative(rootDir, allowedHostsPath))} is missing or empty`,
    );
  }

  // 1. Scan all package.json files for ad, payment, analytics, donation, or avatar SDK packages
  const pkgFiles = [path.join(rootDir, 'package.json'), path.join(rootDir, 'tools/package.json')];
  const pkgsDir = path.join(rootDir, 'packages');
  if (fs.existsSync(pkgsDir)) {
    for (const d of fs.readdirSync(pkgsDir, { withFileTypes: true })) {
      if (d.isDirectory()) pkgFiles.push(path.join(pkgsDir, d.name, 'package.json'));
    }
  }
  for (const pf of pkgFiles) {
    if (!fs.existsSync(pf)) continue;
    const rel = toPosix(path.relative(rootDir, pf));
    const pkg = JSON.parse(fs.readFileSync(pf, 'utf8'));
    const allDeps = {
      ...(pkg.dependencies || {}),
      ...(pkg.devDependencies || {}),
      ...(pkg.optionalDependencies || {}),
      ...(pkg.peerDependencies || {}),
    };
    for (const dep of Object.keys(allDeps)) {
      if (
        FORBIDDEN_PACKAGES.has(dep) ||
        FORBIDDEN_SDK_PREFIXES.some((prefix) => dep.startsWith(prefix))
      ) {
        errors.push(`[V-EXP-016] ${rel}: forbidden monetization/analytics/tracker SDK "${dep}"`);
      }
    }
  }

  // 2. Scan client source, index.html, and built bundle for ad/payment/tracker/donation domains & calls
  const domainRe = new RegExp(
    `(?:https?:|wss?:)?//(?:[a-z0-9-]+\\.)*(?:${FORBIDDEN_MONETIZATION_DOMAINS.map(escapeRe).join('|')})(?=[/:?"'\\s\`)]|$)|(?<![a-z0-9.-])(?:${FORBIDDEN_MONETIZATION_DOMAINS.map(escapeRe).join('|')})(?=[/:?"'\\s\`)]|$)`,
    'i',
  );

  const clientTargets = [
    ...walkFiles(path.join(rootDir, 'packages/saltline/src')),
    ...(fs.existsSync(path.join(rootDir, 'packages/saltline/index.html'))
      ? [path.join(rootDir, 'packages/saltline/index.html')]
      : []),
    ...walkFiles(path.join(rootDir, 'packages/saltline/dist')),
  ];

  const textExtRe = /\.(?:[cm]?[jt]sx?|html|css|json)$/i;
  for (const file of clientTargets) {
    const rel = toPosix(path.relative(rootDir, file));
    if (!rel.startsWith('packages/saltline/dist/') && isTestOrIgnoredPath(rel)) continue;
    if (!textExtRe.test(file)) continue;

    let text = fs.readFileSync(file, 'utf8');
    if (!rel.startsWith('packages/saltline/dist/') && /\.[cm]?[jt]sx?$/i.test(file)) {
      text = stripJsComments(text);
    }

    const dm = text.match(domainRe);
    if (dm) {
      errors.push(
        `[V-EXP-016] ${rel}: references forbidden ad/payment/analytics/donation domain "${dm[0]}"`,
      );
    }

    for (const rule of FORBIDDEN_TRACKER_CALLS) {
      if (rule.re.test(text)) {
        errors.push(`[V-EXP-016] ${rel}: contains forbidden SDK/monetization call "${rule.id}"`);
      }
    }
  }

  return { errors, allowedHosts: hosts };
}

export function runComplianceScan({
  rootDir = DEFAULT_ROOT,
  strictSignage = false,
  includeGitHistory = false,
} = {}) {
  const people = scanRealPeople({ rootDir, strictSignage });
  const marks = scanPurdueMarks({ rootDir, strict: strictSignage });
  const secrets = scanSecrets({ rootDir, includeGitHistory });
  const monetization = scanMonetizationAndTrackers({ rootDir });
  const distScanned = fs.existsSync(path.join(rootDir, 'packages/saltline/dist'));

  const errors = [...people.errors, ...marks.errors, ...secrets.errors, ...monetization.errors];

  return {
    ok: errors.length === 0,
    errors,
    pendingSignage: people.pendingSignage,
    pendingMarks: marks.pendingMarks,
    stats: {
      denylistCount: people.denylistCount,
      allowedHostsCount: monetization.allowedHosts.length,
      pendingSignageCount: people.pendingSignage.length,
      pendingMarksCount: marks.pendingMarks.length,
      distScanned,
      gitHistoryScanned: includeGitHistory,
    },
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const argv = process.argv.slice(2);
  let rootDir = DEFAULT_ROOT;
  let strictSignage = false;
  let includeGitHistory = true;
  let asJson = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root' && argv[i + 1]) rootDir = path.resolve(argv[++i]);
    else if (a.startsWith('--root=')) rootDir = path.resolve(a.slice(7));
    else if (a === '--strict-signage' || a === '--strict') strictSignage = true;
    else if (a === '--git-history') includeGitHistory = true;
    else if (a === '--no-git-history') includeGitHistory = false;
    else if (a === '--json') asJson = true;
    else {
      console.error(`compliance-scan: unknown argument "${a}"`);
      process.exit(2);
    }
  }

  const res = runComplianceScan({ rootDir, strictSignage, includeGitHistory });
  if (asJson) {
    console.log(JSON.stringify(res, null, 2));
  } else if (res.ok) {
    console.log(
      `compliance-scan PASS: denylist=${res.stats.denylistCount} names, allowedHosts=${res.stats.allowedHostsCount}, dist=${res.stats.distScanned ? 'scanned' : 'absent'}, gitHistory=${res.stats.gitHistoryScanned ? 'scanned' : 'skipped'}, pendingVExp018Signage=${res.stats.pendingSignageCount}, pendingClearanceMarks=${res.stats.pendingMarksCount}`,
    );
  } else {
    console.error(`compliance-scan FAILED (${res.errors.length} error(s)):`);
    for (const err of res.errors) console.error(`  - ${err}`);
  }
  process.exit(res.ok ? 0 : 1);
}
