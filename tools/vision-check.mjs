#!/usr/bin/env node
// Definition-of-Done vision and scoreboard verification CLI (V-DONE-005, V-DONE-006, V-DONE-008).
//
// Usage:
//   node tools/vision-check.mjs --lint [--vision docs/final-vision.md]
//     [--scoreboard .swarm/SCOREBOARD.md | --no-scoreboard] [--allow-gaps V-X-001,...] [--json]
//   node tools/vision-check.mjs [--vision docs/final-vision.md]
//     [--scoreboard .swarm/SCOREBOARD.md] [--sha <rc-sha>] [--allow-gaps V-X-001,...] [--json]
//
// VERIFIED row Note format (either key=value / key: value pairs or 6 semicolon-separated fields):
//   sha=<hex>; date=YYYY-MM-DD; cmd=<command/procedure>; result=<result>; evidence=<path/url>; by=<verifier>
//   <sha>; <YYYY-MM-DD>; <command/procedure>; <result>; <evidence-path/url>; <verifier>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintVision } from './swarm/vision-lint.mjs';

export const SCOREBOARD_STATUSES = [
  'OPEN',
  'IN_PROGRESS',
  'MERGED',
  'VERIFIED',
  'REGRESSED',
  'REMOVED',
];

export const EVIDENCE_FIELDS = ['sha', 'date', 'cmd', 'result', 'evidence', 'verifier'];

const KEY_ALIASES = {
  sha: 'sha',
  commit: 'sha',
  date: 'date',
  verified_at: 'date',
  on: 'date',
  cmd: 'cmd',
  command: 'cmd',
  proc: 'cmd',
  procedure: 'cmd',
  run: 'cmd',
  result: 'result',
  res: 'result',
  outcome: 'result',
  evidence: 'evidence',
  link: 'evidence',
  links: 'evidence',
  artifact: 'evidence',
  report: 'evidence',
  path: 'evidence',
  verifier: 'verifier',
  by: 'verifier',
  verified_by: 'verifier',
  who: 'verifier',
  owner: 'verifier',
};

const PLACEHOLDERS = new Set(['-', '--', 'n/a', 'na', 'none', 'null', 'tbd', 'todo', 'wip', '?']);
const HEX_SHA_RE = /^[0-9a-f]{7,40}$/i;
const ISO_DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const VID_RE = /^V-([A-Z]+)-(\d{3})$/;

const STATUS_WORD_PATTERNS = [
  /\b(IN_PROGRESS|MERGED|REGRESSED|REMOVED|UNSTARTED|NOT_STARTED|DONE|OPEN|TODO|FIXME|WIP|TBD)\b/,
  /\bVERIFIED\b(?!\s+row\b)/,
  /(?:^|\s)\*\*Status\.?\*\*/i,
  /^\s*Status\s*:/i,
  /^\s*-\s*\[[ xX]\]\s/,
];

export function shaMatches(a, b) {
  const sa = String(a || '')
    .trim()
    .toLowerCase();
  const sb = String(b || '')
    .trim()
    .toLowerCase();
  if (!HEX_SHA_RE.test(sa) || !HEX_SHA_RE.test(sb)) return false;
  if (sa.length === sb.length) return sa === sb;
  const [short, full] = sa.length < sb.length ? [sa, sb] : [sb, sa];
  return full.startsWith(short);
}

export function parseEvidence(note) {
  const raw = String(note ?? '').trim();
  const fields = { sha: '', date: '', cmd: '', result: '', evidence: '', verifier: '' };
  if (raw) {
    let parts = raw
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 1 && raw.includes(',')) {
      const kvParts = raw
        .split(/,\s*(?=[a-z_]+\s*[=:])/i)
        .map((s) => s.trim())
        .filter(Boolean);
      if (kvParts.length > 1) parts = kvParts;
    }

    const kvMatches = parts.map((p) => {
      const m = p.match(/^([a-z_]+)\s*[=:]\s*(.*)$/i);
      if (!m) return null;
      const canonical = KEY_ALIASES[m[1].toLowerCase()];
      return canonical ? { key: canonical, value: m[2].trim() } : null;
    });

    if (kvMatches.some(Boolean)) {
      for (const kv of kvMatches) {
        if (kv && !fields[kv.key]) fields[kv.key] = kv.value;
      }
    } else {
      EVIDENCE_FIELDS.forEach((key, idx) => {
        fields[key] = parts[idx] ?? '';
      });
    }
  }

  const missing = [];
  const invalid = [];
  for (const key of EVIDENCE_FIELDS) {
    const val = fields[key].trim();
    fields[key] = val;
    if (!val || PLACEHOLDERS.has(val.toLowerCase())) {
      missing.push(key);
      continue;
    }
    if (key === 'sha' && !HEX_SHA_RE.test(val)) {
      invalid.push({ field: 'sha', value: val, reason: `invalid commit sha "${val}"` });
    } else if (key === 'date' && !ISO_DATE_RE.test(val)) {
      invalid.push({ field: 'date', value: val, reason: `invalid YYYY-MM-DD date "${val}"` });
    } else if (key === 'result' && /^(fail|failed|error|broken)\b/i.test(val)) {
      invalid.push({ field: 'result', value: val, reason: `non-passing result "${val}"` });
    } else if (key === 'evidence' && !/[/.#]|https?:\/\//i.test(val)) {
      invalid.push({
        field: 'evidence',
        value: val,
        reason: `evidence "${val}" is not a file path, anchor or URL`,
      });
    }
  }

  return { fields, missing, invalid };
}

export function parseScoreboard(text) {
  const rows = new Map();
  const errors = [];
  const lines = String(text ?? '').split('\n');
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) return;
    const cells = trimmed
      .split('|')
      .slice(1, -1)
      .map((s) => s.trim());
    if (cells.length === 0) return;
    if (cells[0] === 'ID' || cells.every((c) => /^-+$/.test(c))) return;
    if (cells.length !== 7) {
      errors.push(`scoreboard line ${idx + 1}: expected 7 columns, got ${cells.length}`);
      return;
    }
    const [id, pri, title, status, tasks, updated, note] = cells;
    if (!VID_RE.test(id)) {
      errors.push(`scoreboard line ${idx + 1}: invalid V-ID "${id}"`);
      return;
    }
    if (!SCOREBOARD_STATUSES.includes(status)) {
      errors.push(`scoreboard line ${idx + 1}: ${id} has invalid status "${status}"`);
    }
    if (rows.has(id)) {
      errors.push(`scoreboard line ${idx + 1}: duplicate scoreboard row ${id}`);
      return;
    }
    rows.set(id, { id, pri, title, status, tasks, updated, note, line: idx + 1 });
  });
  return { rows, errors };
}

function parseRequirementBlocks(text) {
  const reqs = [];
  const lines = text.split('\n');
  let cur = null;
  let inFence = false;
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      if (cur) cur.body.push({ n: i + 1, line, fenced: true });
      return;
    }
    if (inFence) {
      if (cur) cur.body.push({ n: i + 1, line, fenced: true });
      return;
    }
    const n = i + 1;
    if (/^#{1,4} /.test(line)) {
      if (cur) reqs.push(cur);
      cur = null;
      const h = line.match(/^#### (V-([A-Z]+)-(\d{3})) · (\S.*)$/);
      if (h) {
        cur = {
          id: h[1],
          prefix: h[2],
          num: Number(h[3]),
          title: h[4],
          line: n,
          body: [],
        };
      }
      return;
    }
    if (cur) cur.body.push({ n, line, fenced: false });
  });
  if (cur) reqs.push(cur);
  return reqs;
}

export function checkVision(
  visionText,
  {
    lintOnly = false,
    scoreboardText = null,
    skipScoreboard = false,
    allowGaps = [],
    sha = '',
  } = {},
) {
  const base = lintVision(visionText, { release: true });
  const errors = [...base.errors];
  const warnings = [...base.warnings];
  const failingIds = new Set();

  const markFail = (id, msg) => {
    if (id) failingIds.add(id);
    errors.push(msg);
  };

  const allowGapSet = new Set(
    (Array.isArray(allowGaps) ? allowGaps : String(allowGaps || '').split(','))
      .map((s) => s.trim())
      .filter(Boolean),
  );

  const reqs = parseRequirementBlocks(visionText);
  const byPrefix = new Map();
  const seenIds = new Set();

  for (const r of reqs) {
    seenIds.add(r.id);
    if (!byPrefix.has(r.prefix)) byPrefix.set(r.prefix, []);
    byPrefix.get(r.prefix).push(r);

    const unfenced = r.body.filter((b) => !b.fenced);
    const reqIdx = unfenced.findIndex((b) => b.line.includes('**Requirement.**'));
    const accIdx = unfenced.findIndex((b) => b.line.includes('**Acceptance.**'));
    const priIdx = unfenced.findIndex((b) => /^\*\*Priority\*\*/.test(b.line));

    if (reqIdx >= 0 && accIdx >= 0 && priIdx >= 0 && !(reqIdx < accIdx && accIdx < priIdx)) {
      markFail(
        r.id,
        `line ${r.line}: ${r.id} bold sections out of order (expected **Requirement.**, **Acceptance.**, **Priority**)`,
      );
    } else if (reqIdx >= 0 && priIdx >= 0 && priIdx < reqIdx) {
      markFail(
        r.id,
        `line ${r.line}: ${r.id} bold sections out of order (expected **Requirement.**, **Acceptance.**, **Priority**)`,
      );
    } else if (accIdx >= 0 && priIdx >= 0 && priIdx < accIdx) {
      markFail(
        r.id,
        `line ${r.line}: ${r.id} bold sections out of order (expected **Requirement.**, **Acceptance.**, **Priority**)`,
      );
    }

    // Check untagged non-empty lines inside Acceptance section (even non-bullet lines).
    if (accIdx >= 0) {
      const endIdx = priIdx > accIdx ? priIdx : unfenced.length;
      for (let i = accIdx + 1; i < endIdx; i++) {
        const b = unfenced[i];
        const trimmed = b.line.trim();
        if (!trimmed) continue;
        if (!/^-\s+\[(cpu|gpu|perf|human)\]\s+\S/.test(trimmed)) {
          markFail(r.id, `line ${b.n}: ${r.id} untagged acceptance line: ${trimmed.slice(0, 80)}`);
        }
      }
    }

    // Strict Depends on token check (catches malformed tokens alongside valid V-IDs).
    if (priIdx >= 0) {
      const m = unfenced[priIdx].line.match(
        /^\*\*Priority\*\*\s*(P[0-2])\s*·\s*\*\*Depends on\*\*\s*(.+)$/,
      );
      if (m) {
        const rhs = m[2].trim();
        if (!/^none$/i.test(rhs)) {
          const tokens = rhs
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);
          for (const tok of tokens) {
            if (!VID_RE.test(tok)) {
              markFail(
                r.id,
                `line ${unfenced[priIdx].n}: ${r.id} invalid Depends on token "${tok}"`,
              );
            }
          }
        }
      }
    }

    // Check for forbidden status words/markers in requirement text.
    for (const b of unfenced) {
      const stripped = b.line.replace(/\bV-[A-Z]+-\d{3}\b/g, '');
      for (const pat of STATUS_WORD_PATTERNS) {
        const hit = stripped.match(pat);
        if (hit) {
          markFail(
            r.id,
            `line ${b.n}: ${r.id} contains status word "${hit[0].trim()}" in requirement text`,
          );
          break;
        }
      }
    }
  }

  // Consecutive step-of-1 numbering per prefix starting at 001.
  for (const [prefix, list] of byPrefix.entries()) {
    let maxNum = 0;
    for (const r of list) {
      if (r.num < 1) {
        markFail(r.id, `line ${r.line}: ${r.id} invalid number 000 (must start at 001)`);
      }
      if (r.num > maxNum) maxNum = r.num;
    }
    for (let k = 1; k <= maxNum; k++) {
      const expectedId = `V-${prefix}-${String(k).padStart(3, '0')}`;
      if (!seenIds.has(expectedId) && !allowGapSet.has(expectedId)) {
        markFail(
          expectedId,
          `numbering gap in V-${prefix}: missing ${expectedId} (expected consecutive 001..${String(maxNum).padStart(3, '0')})`,
        );
      }
    }
  }

  // Scoreboard parity & RC VERIFIED checks.
  const scoreboardStats = {
    checked: false,
    rows: 0,
    verified: 0,
    missing: 0,
    extra: 0,
    unverified: 0,
    badEvidence: 0,
    shaMismatches: 0,
  };

  if (!skipScoreboard) {
    if (scoreboardText === null || scoreboardText === undefined) {
      errors.push('scoreboard missing: pass --scoreboard <path> or --no-scoreboard');
    } else {
      scoreboardStats.checked = true;
      const parsed = parseScoreboard(scoreboardText);
      for (const e of parsed.errors) errors.push(e);
      const board = parsed.rows;
      const liveRows = [...board.values()].filter((r) => r.status !== 'REMOVED');
      scoreboardStats.rows = liveRows.length;
      scoreboardStats.verified = liveRows.filter((r) => r.status === 'VERIFIED').length;

      for (const id of base.ids) {
        const row = board.get(id);
        if (!row) {
          scoreboardStats.missing++;
          markFail(id, `scoreboard missing row for ${id}`);
        } else if (row.status === 'REMOVED') {
          scoreboardStats.missing++;
          markFail(id, `scoreboard marks active requirement ${id} as REMOVED`);
        }
      }

      for (const row of board.values()) {
        if (!seenIds.has(row.id) && row.status !== 'REMOVED') {
          scoreboardStats.extra++;
          markFail(
            row.id,
            `scoreboard has extra row ${row.id} (status ${row.status}) not in vision`,
          );
        }
      }

      if (!lintOnly) {
        const rcSha = String(sha || '')
          .trim()
          .toLowerCase();
        if (rcSha && !HEX_SHA_RE.test(rcSha)) {
          errors.push(`invalid --sha "${sha}" (expected 7-40 hex characters)`);
        }
        let canonicalSha = '';
        let canonicalSourceId = '';

        for (const id of base.ids) {
          const row = board.get(id);
          if (!row || row.status === 'REMOVED') continue;
          if (row.status !== 'VERIFIED') {
            scoreboardStats.unverified++;
            markFail(id, `${id}: scoreboard status is ${row.status} (expected VERIFIED)`);
            continue;
          }
          const ev = parseEvidence(row.note);
          if (ev.missing.length > 0) {
            scoreboardStats.badEvidence++;
            markFail(id, `${id}: VERIFIED row missing evidence field(s): ${ev.missing.join(', ')}`);
          }
          if (ev.invalid.length > 0) {
            scoreboardStats.badEvidence++;
            markFail(
              id,
              `${id}: VERIFIED row invalid evidence field(s): ${ev.invalid.map((x) => x.reason).join('; ')}`,
            );
          }
          if (ev.fields.sha && HEX_SHA_RE.test(ev.fields.sha)) {
            const rowSha = ev.fields.sha.toLowerCase();
            if (rcSha) {
              if (!shaMatches(rowSha, rcSha)) {
                scoreboardStats.shaMismatches++;
                markFail(id, `${id}: mismatched commit sha ${rowSha} (expected ${rcSha})`);
              }
            } else if (!canonicalSha) {
              canonicalSha = rowSha;
              canonicalSourceId = id;
            } else if (!shaMatches(rowSha, canonicalSha)) {
              scoreboardStats.shaMismatches++;
              markFail(
                id,
                `${id}: mismatched commit sha ${rowSha} (expected ${canonicalSha} from ${canonicalSourceId})`,
              );
            } else if (rowSha.length > canonicalSha.length) {
              canonicalSha = rowSha;
            }
          }
        }
      }
    }
  } else if (!lintOnly) {
    errors.push(
      'full RC verification requires a scoreboard (cannot combine without --lint and --no-scoreboard)',
    );
  }

  for (const e of base.errors) {
    const m = e.match(/\b(V-[A-Z]+-\d{3})\b/);
    if (m) failingIds.add(m[1]);
  }

  const dedupedErrors = [...new Set(errors)];
  return {
    ok: dedupedErrors.length === 0,
    mode: lintOnly ? 'lint' : 'verify',
    errors: dedupedErrors,
    warnings,
    failingIds: [...failingIds],
    stats: base.stats,
    scoreboard: scoreboardStats,
  };
}

function parseCliArgs(argv) {
  const opts = {
    lint: false,
    json: false,
    help: false,
    noScoreboard: false,
    vision: '',
    scoreboard: '',
    allowGaps: '',
    sha: '',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--lint') opts.lint = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--no-scoreboard') opts.noScoreboard = true;
    else if (a.startsWith('--vision=')) opts.vision = a.slice('--vision='.length);
    else if (a === '--vision') opts.vision = argv[++i] || '';
    else if (a.startsWith('--scoreboard=')) opts.scoreboard = a.slice('--scoreboard='.length);
    else if (a === '--scoreboard') opts.scoreboard = argv[++i] || '';
    else if (a.startsWith('--allow-gaps=')) opts.allowGaps = a.slice('--allow-gaps='.length);
    else if (a === '--allow-gaps') opts.allowGaps = argv[++i] || '';
    else if (a.startsWith('--sha=')) opts.sha = a.slice('--sha='.length);
    else if (a === '--sha') opts.sha = argv[++i] || '';
    else if (!a.startsWith('-') && !opts.vision) opts.vision = a;
    else throw new Error(`unknown argument: ${a}`);
  }
  return opts;
}

function resolveDefaultScoreboard() {
  if (fs.existsSync('.swarm/SCOREBOARD.md')) return '.swarm/SCOREBOARD.md';
  if (fs.existsSync('swarm/SCOREBOARD.md')) return 'swarm/SCOREBOARD.md';
  return '.swarm/SCOREBOARD.md';
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  let opts;
  try {
    opts = parseCliArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`vision-check: ${e.message}`);
    process.exit(2);
  }

  if (opts.help) {
    console.log(
      [
        'Usage: node tools/vision-check.mjs [--lint] [--vision docs/final-vision.md]',
        '         [--scoreboard .swarm/SCOREBOARD.md | --no-scoreboard]',
        '         [--sha <rc-sha>] [--allow-gaps V-X-001,...] [--json]',
      ].join('\n'),
    );
    process.exit(0);
  }

  const visionPath = opts.vision || 'docs/final-vision.md';
  if (!fs.existsSync(visionPath)) {
    console.error(`vision-check: vision file not found: ${visionPath}`);
    process.exit(1);
  }
  const visionText = fs.readFileSync(visionPath, 'utf8');

  let scoreboardText = null;
  let scoreboardPath = '';
  if (!opts.noScoreboard) {
    scoreboardPath = opts.scoreboard || resolveDefaultScoreboard();
    if (fs.existsSync(scoreboardPath)) {
      scoreboardText = fs.readFileSync(scoreboardPath, 'utf8');
    } else {
      const msg = `scoreboard file not found: ${scoreboardPath} (run "node tools/swarm/swarm.mjs init" or pass --no-scoreboard)`;
      if (opts.json) {
        console.log(JSON.stringify({ ok: false, errors: [msg] }, null, 2));
      } else {
        console.error(`error: ${msg}`);
      }
      process.exit(1);
    }
  }

  const res = checkVision(visionText, {
    lintOnly: opts.lint,
    scoreboardText,
    skipScoreboard: opts.noScoreboard,
    allowGaps: opts.allowGaps,
    sha: opts.sha,
  });

  if (opts.json) {
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.ok ? 0 : 1);
  }

  const MAX_ERRORS_SHOWN = 25;
  for (const e of res.errors.slice(0, MAX_ERRORS_SHOWN)) {
    console.log(`error: ${e}`);
  }
  if (res.errors.length > MAX_ERRORS_SHOWN) {
    console.log(`... and ${res.errors.length - MAX_ERRORS_SHOWN} more errors`);
  }
  for (const w of res.warnings) {
    console.log(`warning: ${w}`);
  }

  const sbPart = res.scoreboard.checked
    ? opts.lint
      ? `scoreboard ${res.scoreboard.rows}/${res.stats.requirements} rows (missing ${res.scoreboard.missing}, extra ${res.scoreboard.extra})`
      : `VERIFIED ${res.scoreboard.verified}/${res.stats.requirements} (unverified ${res.scoreboard.unverified}, bad-evidence ${res.scoreboard.badEvidence}, sha-mismatch ${res.scoreboard.shaMismatches})`
    : 'scoreboard skipped';

  console.log(
    `vision-check (${res.mode}): ${res.stats.requirements} requirements · ${sbPart} · ${res.stats.decisionsNeeded} DECISION NEEDED · ${res.errors.length} errors`,
  );
  if (res.failingIds.length > 0) {
    const sample = res.failingIds.slice(0, 12).join(', ');
    const more = res.failingIds.length > 12 ? ` (+${res.failingIds.length - 12} more)` : '';
    console.log(`failing IDs: ${sample}${more}`);
  }

  process.exit(res.ok ? 0 : 1);
}
