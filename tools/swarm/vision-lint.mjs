#!/usr/bin/env node
// Checks the structure of docs/final-vision.md so the swarm can rely on it.
//   node tools/swarm/vision-lint.mjs [docs/final-vision.md] [--release] [--json]
// Errors: malformed or duplicate IDs, unknown prefixes, a requirement missing its Requirement / Acceptance / Priority
// parts, an acceptance line without a [cpu|gpu|perf|human] kind, Depends-on pointing at a missing ID, dependency
// cycles. With --release (version 1.0 and later), any remaining "DECISION NEEDED" is an error too.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PREFIXES = [
  'EXP',
  'PERF',
  'OPS',
  'DONE',
  'MAP',
  'TER',
  'INT',
  'DES',
  'WX',
  'GAME',
  'WPN',
  'MODE',
  'ID',
  'NPC',
  'VEH',
  'NET',
  'UI',
  'AUD',
];
const KINDS = ['cpu', 'gpu', 'perf', 'human'];

export function lintVision(text, { release = false } = {}) {
  const errors = [];
  const warnings = [];
  const lines = text.split('\n');
  const reqs = [];
  let cur = null;
  let inFence = false;
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence) return;
    const n = i + 1;
    if (/^#{1,4} /.test(line)) {
      if (cur) reqs.push(cur);
      cur = null;
      const h = line.match(/^#### (V-([A-Z]+)-(\d{3})) · (\S.*)$/);
      if (h) cur = { id: h[1], prefix: h[2], title: h[4], line: n, body: [] };
      else if (/^#### V-/.test(line))
        errors.push(`line ${n}: malformed requirement heading: ${line}`);
      return;
    }
    if (cur) cur.body.push({ n, line });
  });
  if (cur) reqs.push(cur);

  const ids = new Map();
  for (const r of reqs) {
    if (ids.has(r.id))
      errors.push(`line ${r.line}: duplicate ${r.id} (first at line ${ids.get(r.id).line})`);
    else ids.set(r.id, r);
    if (!PREFIXES.includes(r.prefix))
      errors.push(`line ${r.line}: ${r.id} has unknown prefix V-${r.prefix}`);
    const body = r.body.map((b) => b.line).join('\n');
    const reqAt = body.indexOf('**Requirement.**');
    const accAt = body.indexOf('**Acceptance.**');
    const pri = body.match(/\*\*Priority\*\*\s*(P[0-2])\s*·\s*\*\*Depends on\*\*\s*(.*)$/m);
    if (reqAt < 0) errors.push(`line ${r.line}: ${r.id} has no **Requirement.**`);
    else if (
      !body
        .slice(reqAt + 16)
        .split('**Acceptance.**')[0]
        .trim()
    )
      errors.push(`line ${r.line}: ${r.id} has an empty requirement`);
    if (accAt < 0) errors.push(`line ${r.line}: ${r.id} has no **Acceptance.**`);
    if (!pri)
      errors.push(`line ${r.line}: ${r.id} has no "**Priority** P0|P1|P2 · **Depends on** …" line`);
    if (reqAt >= 0 && accAt >= 0 && reqAt > accAt)
      errors.push(`line ${r.line}: ${r.id} lists Acceptance before Requirement`);
    r.kinds = [];
    if (accAt >= 0) {
      const acc = body.slice(accAt).split(/\*\*Priority\*\*/)[0];
      for (const l of acc.split('\n').filter((x) => /^\s*- /.test(x))) {
        const k = l.match(/^\s*- \[([a-z]+)\]/);
        if (!k || !KINDS.includes(k[1]))
          errors.push(
            `line ${r.line}: ${r.id} acceptance line without a [cpu|gpu|perf|human] kind: ${l.trim().slice(0, 80)}`,
          );
        else r.kinds.push(k[1]);
      }
      if (!r.kinds.length) errors.push(`line ${r.line}: ${r.id} has no acceptance checks`);
    }
    r.priority = pri?.[1] || '';
    r.depends = pri
      ? pri[2].trim().toLowerCase().startsWith('none')
        ? []
        : pri[2].match(/V-[A-Z]+-\d{3}/g) || []
      : [];
    if (pri && !r.depends.length && !/^none\b/i.test(pri[2].trim()))
      errors.push(`line ${r.line}: ${r.id} Depends on must list V-IDs or say none`);
    if (r.kinds.length && r.kinds.every((k) => k === 'human'))
      warnings.push(`${r.id} is checked only by humans`);
  }
  for (const r of ids.values()) {
    for (const d of r.depends) {
      if (!ids.has(d)) errors.push(`line ${r.line}: ${r.id} depends on missing ${d}`);
      if (d === r.id) errors.push(`line ${r.line}: ${r.id} depends on itself`);
      const dp = ids.get(d)?.priority;
      if (dp && r.priority && r.priority < dp)
        errors.push(
          `line ${r.line}: ${r.id} (${r.priority}) depends on lower-priority ${d} (${dp})`,
        );
    }
  }
  // cycles
  const state = new Map();
  const stack = [];
  const visit = (id) => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) {
      errors.push(`dependency cycle: ${[...stack.slice(stack.indexOf(id)), id].join(' → ')}`);
      return;
    }
    state.set(id, 1);
    stack.push(id);
    for (const d of ids.get(id)?.depends || []) if (ids.has(d)) visit(d);
    stack.pop();
    state.set(id, 2);
  };
  for (const id of ids.keys()) visit(id);

  const decisions = [];
  lines.forEach((l, i) => {
    if (/^\s*>\s*\**DECISION NEEDED/.test(l))
      decisions.push({ line: i + 1, text: l.replace(/^>\s*/, '').trim() });
  });
  if (release)
    for (const d of decisions) errors.push(`line ${d.line}: unresolved ${d.text.slice(0, 100)}`);

  const by = (f) => {
    const m = {};
    for (const r of ids.values()) m[f(r)] = (m[f(r)] || 0) + 1;
    return m;
  };
  const stats = {
    requirements: ids.size,
    byPrefix: by((r) => r.prefix),
    byPriority: by((r) => r.priority || '?'),
    decisionsNeeded: decisions.length,
  };
  return { errors: [...new Set(errors)], warnings, stats, decisions, ids: [...ids.keys()] };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--')) || 'docs/final-vision.md';
  const r = lintVision(fs.readFileSync(file, 'utf8'), { release: args.includes('--release') });
  if (args.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    for (const e of r.errors) console.log(`error: ${e}`);
    for (const w of r.warnings) console.log(`warning: ${w}`);
    console.log(
      `${file}: ${r.stats.requirements} requirements · ${Object.entries(r.stats.byPriority)
        .map(([k, v]) => `${k} ${v}`)
        .join(' · ')} · ${r.stats.decisionsNeeded} DECISION NEEDED · ${r.errors.length} errors`,
    );
    console.log(
      `  by prefix: ${Object.entries(r.stats.byPrefix)
        .map(([k, v]) => `${k} ${v}`)
        .join(' · ')}`,
    );
  }
  process.exit(r.errors.length ? 1 : 0);
}
