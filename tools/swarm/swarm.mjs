#!/usr/bin/env node
// FolkTown swarm task queue: markdown task files on the orphan `swarm` branch, checked out at `.swarm/`.
// Every change is one transaction: fetch → reset to the remote → change files → commit → push. A rejected
// (non-fast-forward) push means another agent changed the queue first: the transaction re-reads and retries,
// so two agents can never both claim one task. Protocol: swarm/README.md on the `swarm` branch.
//
//   node tools/swarm/swarm.mjs <command> [args]          (agent name: --as NAME or SWARM_AGENT)
//
//   status [--json]                    queue counts, stale claims, scoreboard totals, open questions
//   next [--json]                      claimable tasks: deps merged, no file overlap with claimed tasks
//   show T-0001                        print a task
//   claim [T-0001]                     claim that task (or the best claimable one); one claim per agent
//   beat                               refresh the heartbeat on my claimed task
//   note T-0001 "text"                 append a note to a task
//   ready T-0001 --branch B --sha S    claimed → review (worker done; waiting for the integrator)
//   release T-0001 "why"               give a task back (attempts+1; blocked after 3)
//   new --title T [--vision V-A-001,…] [--priority P1] [--size M] [--gpu] [--touches a,b] [--depends T-1]
//       [--body-file F | body on stdin]                                         (planner)
//   reject T-0001 "why"                review → open, attempts+1                (integrator)
//   merged T-0001 --sha S              review → merged (needs_gpu) or done       (integrator)
//   done T-0001 | reopen T-0001 "why"  merged → done | back to open              (verifier, human)
//   score V-MAP-001 STATUS ["note"]    set a scoreboard row; VERIFIED/REGRESSED need SWARM_ROLE verifier|human
//   reap                               stale claims (no heartbeat for SWARM_STALE_H h, default 3) → open
//   ask "question" | log "text"        append to QUESTIONS.md | LOG.md
//   handoff < file                     replace agents/<me>.md with stdin
//   scoreboard-sync --vision docs/final-vision.md     add rows for new V-IDs, flag removed ones (planner)
//   init                               create the .swarm worktree from the remote branch
//   bootstrap --vision F [--template D]   create the orphan branch (once, by a human)
//
// Env: SWARM_AGENT, SWARM_ROLE (worker|planner|integrator|verifier|human), SWARM_DIR (default <repo>/.swarm),
//      SWARM_REMOTE (origin), SWARM_BRANCH (swarm), SWARM_STALE_H (3), SWARM_NOW (ISO time, for tests).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const env = process.env;
const argv = process.argv.slice(2);
const STATES = ['open', 'claimed', 'review', 'merged', 'done', 'blocked'];
const MAX_ATTEMPTS = 3;
const KEY_ORDER = [
  'id',
  'title',
  'priority',
  'size',
  'vision',
  'needs_gpu',
  'touches',
  'depends',
  'owner',
  'claimed_at',
  'heartbeat',
  'attempts',
  'branch',
  'sha',
  'merged_sha',
  'created_by',
  'created_at',
];

// ------------------------------------------------------------------ args
const pos = [];
const opts = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) {
    const k = a.slice(2);
    const eq = k.indexOf('=');
    if (eq >= 0) opts[k.slice(0, eq)] = k.slice(eq + 1);
    else if (
      i + 1 < argv.length &&
      !argv[i + 1].startsWith('--') &&
      !['gpu', 'json', 'force'].includes(k)
    )
      opts[k] = argv[++i];
    else opts[k] = true;
  } else pos.push(a);
}
const cmd = pos.shift();
const AGENT = opts.as || env.SWARM_AGENT || '';
const ROLE = env.SWARM_ROLE || 'worker';
const REMOTE = env.SWARM_REMOTE || 'origin';
const BRANCH = env.SWARM_BRANCH || 'swarm';
const STALE_H = Number(env.SWARM_STALE_H || 3);
const now = () =>
  (env.SWARM_NOW ? new Date(env.SWARM_NOW) : new Date()).toISOString().replace(/\.\d{3}Z$/, 'Z');

class UserError extends Error {}
const fail = (m) => {
  throw new UserError(m);
};

// ------------------------------------------------------------------ git
function run(dir, args, input) {
  return execFileSync('git', args, {
    cwd: dir,
    encoding: 'utf8',
    input,
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim();
}
function tryRun(dir, args) {
  try {
    return { ok: true, out: run(dir, args) };
  } catch (e) {
    return { ok: false, out: String(e.stderr || e.message) };
  }
}
const REPO = env.SWARM_REPO || tryRun(process.cwd(), ['rev-parse', '--show-toplevel']).out;
const DIR = env.SWARM_DIR || path.join(REPO, '.swarm');
const g = (...a) => run(DIR, a);
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function remoteHasBranch() {
  return tryRun(REPO, ['ls-remote', '--exit-code', '--heads', REMOTE, BRANCH]).ok;
}
function ensureWorktree() {
  if (fs.existsSync(path.join(DIR, '.git'))) return;
  if (!remoteHasBranch())
    fail(`no ${REMOTE}/${BRANCH} branch yet; a human runs \`bootstrap\` once`);
  run(REPO, ['fetch', '-q', REMOTE, `+${BRANCH}:refs/remotes/${REMOTE}/${BRANCH}`]);
  run(REPO, ['worktree', 'add', '-q', '--force', '-B', `${BRANCH}`, DIR, `${REMOTE}/${BRANCH}`]);
}
function syncRead() {
  ensureWorktree();
  g('fetch', '-q', REMOTE, `+${BRANCH}:refs/remotes/${REMOTE}/${BRANCH}`);
  g('reset', '-q', '--hard', `${REMOTE}/${BRANCH}`);
  g('clean', '-qfd');
}
// fn changes files under DIR and returns a result; returning undefined with no file changes commits nothing.
function transaction(message, fn) {
  for (let attempt = 0; attempt < 8; attempt++) {
    syncRead();
    const result = fn();
    g('add', '-A');
    if (!tryRun(DIR, ['diff', '--cached', '--quiet']).ok) {
      g('commit', '-q', '-m', `${message}${AGENT ? ` (${AGENT})` : ''}`);
      const push = tryRun(DIR, ['push', '-q', REMOTE, `HEAD:${BRANCH}`]);
      if (!push.ok) {
        if (!/rejected|non-fast-forward|fetch first|stale info|failed to push/i.test(push.out))
          fail(`push failed: ${push.out}`);
        sleep(150 + Math.floor(Math.random() * 900) * (attempt + 1));
        continue;
      }
    }
    return result;
  }
  fail('the swarm branch kept moving; gave up after 8 tries');
}

// ------------------------------------------------------------------ task files
function parseTask(text, file) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) fail(`${file}: no frontmatter`);
  const meta = {};
  for (const line of m[1].split('\n')) {
    const mm = line.match(/^([a-z_]+):\s*(.*?)\s*(#.*)?$/);
    if (!mm) continue;
    let v = mm[2];
    if (v.startsWith('['))
      v = v
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    else if (v === 'true' || v === 'false') v = v === 'true';
    meta[mm[1]] = v;
  }
  meta.attempts = Number(meta.attempts || 0);
  for (const k of ['vision', 'touches', 'depends'])
    if (!Array.isArray(meta[k])) meta[k] = meta[k] ? [meta[k]] : [];
  return { meta, body: m[2] };
}
function serializeTask({ meta, body }) {
  const keys = [...KEY_ORDER, ...Object.keys(meta).filter((k) => !KEY_ORDER.includes(k))];
  const lines = keys
    .filter((k) => k in meta)
    .map((k) => {
      const v = meta[k];
      return `${k}: ${Array.isArray(v) ? `[${v.join(', ')}]` : v === undefined || v === null ? '' : v}`;
    });
  return `---\n${lines.join('\n')}\n---\n${body.startsWith('\n') ? body : `\n${body}`}`;
}
function allTasks() {
  const out = [];
  for (const state of STATES) {
    const d = path.join(DIR, 'tasks', state);
    if (!fs.existsSync(d)) continue;
    for (const f of fs
      .readdirSync(d)
      .filter((x) => /^T-\d+.*\.md$/.test(x))
      .sort()) {
      const file = path.join(d, f);
      out.push({ state, file, name: f, ...parseTask(fs.readFileSync(file, 'utf8'), file) });
    }
  }
  return out;
}
function findTask(id, tasks = allTasks()) {
  const t = tasks.find(
    (x) => x.meta.id === id || x.name === `${id}.md` || x.name.startsWith(`${id}-`),
  );
  if (!t) fail(`no task ${id}`);
  return t;
}
function writeTask(t, state = t.state) {
  const file = path.join(DIR, 'tasks', state, t.name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, serializeTask(t));
  if (state !== t.state) fs.unlinkSync(t.file);
  t.state = state;
  t.file = file;
}
function addNote(t, text) {
  const line = `- ${now()} ${AGENT || ROLE}: ${text.replace(/\n+/g, ' ')}`;
  if (!/^## Notes/m.test(t.body)) t.body = `${t.body.replace(/\s*$/, '')}\n\n## Notes / handoff\n`;
  t.body = `${t.body.replace(/\s*$/, '')}\n${line}\n`;
}
const prioRank = (p) => ({ P0: 0, P1: 1, P2: 2 })[p] ?? 3;
const overlaps = (a, b) =>
  a.some((x) =>
    b.some(
      (y) =>
        x === y || x.startsWith(y.replace(/\/?$/, '/')) || y.startsWith(x.replace(/\/?$/, '/')),
    ),
  );
const hoursSince = (iso) => (Date.parse(now()) - Date.parse(iso || 0)) / 3.6e6;

function claimable(tasks) {
  const byId = new Map(tasks.map((t) => [t.meta.id, t]));
  const claimed = tasks.filter((t) => t.state === 'claimed');
  return tasks
    .filter((t) => t.state === 'open')
    .filter((t) => t.meta.depends.every((d) => ['merged', 'done'].includes(byId.get(d)?.state)))
    .filter((t) => !claimed.some((c) => overlaps(t.meta.touches, c.meta.touches)))
    .sort(
      (a, b) =>
        prioRank(a.meta.priority) - prioRank(b.meta.priority) || a.meta.id.localeCompare(b.meta.id),
    );
}
function giveBack(t, why, verb) {
  t.meta.attempts += 1;
  t.meta.owner = '';
  t.meta.heartbeat = '';
  t.meta.claimed_at = '';
  addNote(t, `${verb}: ${why}`);
  if (t.meta.attempts >= MAX_ATTEMPTS) {
    writeTask(t, 'blocked');
    appendLine(
      'QUESTIONS.md',
      `- [ ] ${now()} ${t.meta.id} blocked after ${t.meta.attempts} attempts (last: ${why}). Split it, clarify it or drop it.`,
    );
    return 'blocked';
  }
  writeTask(t, 'open');
  return 'open';
}
function appendLine(file, line) {
  const f = path.join(DIR, file);
  const cur = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  fs.writeFileSync(f, `${cur.replace(/\s*$/, '')}${cur ? '\n' : ''}${line}\n`);
}

// ------------------------------------------------------------------ scoreboard
const SB_HEAD =
  '| ID | Pri | Title | Status | Tasks | Updated | Note |\n|---|---|---|---|---|---|---|';
const SB_STATUSES = ['OPEN', 'IN_PROGRESS', 'MERGED', 'VERIFIED', 'REGRESSED', 'REMOVED'];
const clean = (s) =>
  String(s ?? '')
    .replace(/\|/g, '/')
    .replace(/\n/g, ' ')
    .trim();
function readBoard() {
  const f = path.join(DIR, 'SCOREBOARD.md');
  const rows = new Map();
  if (!fs.existsSync(f)) return rows;
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    const c = line
      .split('|')
      .slice(1, -1)
      .map((s) => s.trim());
    if (c.length === 7 && /^V-[A-Z]+-\d{3}$/.test(c[0]))
      rows.set(c[0], {
        id: c[0],
        pri: c[1],
        title: c[2],
        status: c[3],
        tasks: c[4],
        updated: c[5],
        note: c[6],
      });
  }
  return rows;
}
function writeBoard(rows) {
  const list = [...rows.values()];
  const count = (s) => list.filter((r) => r.status === s).length;
  const live = list.filter((r) => r.status !== 'REMOVED').length;
  const text = `# Scoreboard\n\nOne row per requirement in docs/final-vision.md. Change rows only with \`swarm.mjs score\`, \`merged\` or \`scoreboard-sync\`.\n\n**${count('VERIFIED')} / ${live} VERIFIED** · ${count('MERGED')} merged · ${count('IN_PROGRESS')} in progress · ${count('REGRESSED')} regressed · ${count('OPEN')} open\n\n${SB_HEAD}\n${list.map((r) => `| ${[r.id, r.pri, r.title, r.status, r.tasks, r.updated, r.note].map(clean).join(' | ')} |`).join('\n')}\n`;
  fs.writeFileSync(path.join(DIR, 'SCOREBOARD.md'), text);
}
function setScore(rows, id, status, note, taskId) {
  const r = rows.get(id);
  if (!r) return false;
  if (status) r.status = status;
  if (note !== undefined) r.note = note;
  if (taskId && !r.tasks.split(/[ ,]+/).includes(taskId))
    r.tasks = [r.tasks, taskId].filter(Boolean).join(' ');
  r.updated = now().slice(0, 10);
  return true;
}
export function visionIds(text) {
  const out = [];
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    const m = line.match(/^#### (V-[A-Z]+-\d{3}) · (.+)$/);
    if (!m) return;
    let pri = '';
    for (let j = i + 1; j < Math.min(lines.length, i + 40) && !lines[j].startsWith('#### '); j++) {
      const p = lines[j].match(/\*\*Priority\*\*\s*(P[0-2])/);
      if (p) {
        pri = p[1];
        break;
      }
    }
    out.push({ id: m[1], title: m[2].trim(), pri });
  });
  return out;
}

// ------------------------------------------------------------------ commands
const needAgent = () => AGENT || fail('who are you? pass --as NAME or set SWARM_AGENT');
const needRole = (...roles) =>
  roles.includes(ROLE) || fail(`\`${cmd}\` is for ${roles.join('/')} (SWARM_ROLE=${ROLE})`);
const fmt = (t) =>
  `${t.meta.id}  ${t.meta.priority || '--'} ${t.meta.size || '-'} ${t.meta.needs_gpu ? 'gpu' : '   '}  ${t.meta.title || t.name}`;
const readStdin = () => {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
};

const commands = {
  init() {
    ensureWorktree();
    syncRead();
    console.log(`swarm worktree ready at ${DIR}`);
  },

  status() {
    syncRead();
    const tasks = allTasks();
    const counts = Object.fromEntries(
      STATES.map((s) => [s, tasks.filter((t) => t.state === s).length]),
    );
    const stale = tasks
      .filter((t) => t.state === 'claimed' && hoursSince(t.meta.heartbeat) > STALE_H)
      .map((t) => `${t.meta.id} (${t.meta.owner}, ${hoursSince(t.meta.heartbeat).toFixed(1)} h)`);
    const board = [...readBoard().values()];
    const sb = Object.fromEntries(
      SB_STATUSES.map((s) => [s, board.filter((r) => r.status === s).length]),
    );
    const qf = path.join(DIR, 'QUESTIONS.md');
    const questions = fs.existsSync(qf)
      ? (fs.readFileSync(qf, 'utf8').match(/^- \[ \]/gm) || []).length
      : 0;
    const claims = tasks
      .filter((t) => t.state === 'claimed')
      .map((t) => `${t.meta.id} ${t.meta.owner}`);
    const s = { tasks: counts, claims, stale, scoreboard: sb, open_questions: questions };
    if (opts.json) return console.log(JSON.stringify(s, null, 2));
    console.log(`tasks: ${STATES.map((k) => `${k} ${counts[k]}`).join(' · ')}`);
    console.log(`claims: ${claims.join(', ') || 'none'}`);
    if (stale.length) console.log(`STALE claims: ${stale.join(', ')}`);
    console.log(`scoreboard: ${SB_STATUSES.map((k) => `${k} ${sb[k]}`).join(' · ')}`);
    console.log(`open questions for humans: ${questions}`);
  },

  next() {
    syncRead();
    const list = claimable(allTasks());
    if (opts.json)
      return console.log(
        JSON.stringify(
          list.map((t) => ({ ...t.meta, file: t.file })),
          null,
          2,
        ),
      );
    console.log(list.length ? list.map(fmt).join('\n') : 'nothing claimable');
  },

  show() {
    syncRead();
    const t = findTask(pos[0] || fail('which task?'));
    console.log(`[${t.state}] ${t.file}\n`);
    console.log(serializeTask(t));
  },

  claim() {
    needAgent();
    const t = transaction(`claim ${pos[0] || 'next'}`, () => {
      const tasks = allTasks();
      const mine = tasks.find((x) => x.state === 'claimed' && x.meta.owner === AGENT);
      if (mine && !opts.force)
        fail(`you already hold ${mine.meta.id}; finish it (ready) or release it first`);
      const ok = claimable(tasks);
      let task;
      if (pos[0]) {
        task = findTask(pos[0], tasks);
        if (task.state !== 'open')
          fail(`${task.meta.id} is ${task.state}${task.meta.owner ? ` (${task.meta.owner})` : ''}`);
        if (!ok.includes(task))
          fail(
            `${task.meta.id} is not claimable now (unmet depends or files overlap a claimed task)`,
          );
      } else {
        task = ok[0] || fail('nothing claimable');
      }
      Object.assign(task.meta, { owner: AGENT, claimed_at: now(), heartbeat: now() });
      addNote(task, 'claimed');
      writeTask(task, 'claimed');
      const rows = readBoard();
      for (const v of task.meta.vision) {
        const r = rows.get(v);
        if (r && ['OPEN', 'REGRESSED'].includes(r.status))
          setScore(rows, v, 'IN_PROGRESS', undefined, task.meta.id);
      }
      writeBoard(rows);
      return task;
    });
    console.log(`claimed ${t.meta.id}: ${t.meta.title}\n${t.file}`);
  },

  beat() {
    needAgent();
    const ids = transaction('heartbeat', () => {
      const mine = allTasks().filter((x) => x.state === 'claimed' && x.meta.owner === AGENT);
      for (const t of mine) {
        t.meta.heartbeat = now();
        writeTask(t);
      }
      return mine.map((t) => t.meta.id);
    });
    console.log(ids.length ? `heartbeat: ${ids.join(', ')}` : 'you hold no claimed task');
  },

  note() {
    const [id, ...rest] = pos;
    const text = rest.join(' ') || fail('note text?');
    transaction(`note ${id}`, () => {
      const t = findTask(id);
      addNote(t, text);
      writeTask(t);
    });
    console.log(`noted on ${id}`);
  },

  ready() {
    needAgent();
    const id = pos[0] || fail('which task?');
    const branch = opts.branch || fail('--branch?');
    const sha = opts.sha || fail('--sha?');
    transaction(`ready ${id}`, () => {
      const t = findTask(id);
      if (t.state !== 'claimed' || t.meta.owner !== AGENT)
        fail(`${id} is ${t.state}, owner ${t.meta.owner || 'none'}`);
      Object.assign(t.meta, { branch, sha });
      addNote(
        t,
        `ready for merge: ${branch} @ ${sha}${pos[1] ? ` (${pos.slice(1).join(' ')})` : ''}`,
      );
      writeTask(t, 'review');
    });
    console.log(`${id} is in review`);
  },

  release() {
    const [id, ...rest] = pos;
    const why = rest.join(' ') || fail('why?');
    const to = transaction(`release ${id}`, () => {
      const t = findTask(id);
      if (t.state !== 'claimed') fail(`${id} is ${t.state}`);
      if (t.meta.owner !== AGENT && !['planner', 'human'].includes(ROLE))
        fail(`${id} belongs to ${t.meta.owner}`);
      return giveBack(t, why, 'released');
    });
    console.log(`${id} → ${to}`);
  },

  new() {
    needRole('planner', 'human');
    const title = opts.title || fail('--title?');
    let body = opts['body-file']
      ? fs.readFileSync(opts['body-file'], 'utf8')
      : process.stdin.isTTY
        ? ''
        : readStdin();
    if (!body.trim()) body = '## What to do\n\n## Acceptance\n';
    const list = (v) =>
      typeof v === 'string'
        ? v
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    const t = transaction(`new task: ${title}`, () => {
      const tasks = allTasks();
      const n = Math.max(0, ...tasks.map((x) => Number(x.meta.id?.slice(2)) || 0)) + 1;
      const id = `T-${String(n).padStart(4, '0')}`;
      const slug = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48);
      const vision = list(opts.vision);
      const rows = readBoard();
      for (const v of vision)
        if (!rows.has(v)) fail(`${v} is not on the scoreboard (run scoreboard-sync?)`);
      for (const d of list(opts.depends)) findTask(d, tasks);
      const task = {
        name: `${id}-${slug}.md`,
        state: 'open',
        file: '',
        meta: {
          id,
          title,
          priority: opts.priority || 'P1',
          size: opts.size || 'M',
          vision,
          needs_gpu: Boolean(opts.gpu),
          touches: list(opts.touches),
          depends: list(opts.depends),
          owner: '',
          claimed_at: '',
          heartbeat: '',
          attempts: 0,
          branch: '',
          sha: '',
          created_by: AGENT || ROLE,
          created_at: now(),
        },
        body: `\n# ${id} · ${title}\n\n${body.trim()}\n`,
      };
      const file = path.join(DIR, 'tasks', 'open', task.name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, serializeTask(task));
      task.file = file;
      return task;
    });
    console.log(`created ${t.meta.id}: ${t.file}`);
  },

  reject() {
    needRole('integrator', 'human');
    const [id, ...rest] = pos;
    const why = rest.join(' ') || fail('why?');
    const to = transaction(`reject ${id}`, () => {
      const t = findTask(id);
      if (t.state !== 'review') fail(`${id} is ${t.state}`);
      return giveBack(t, why, 'rejected by integrator');
    });
    console.log(`${id} → ${to}`);
  },

  merged() {
    needRole('integrator', 'human');
    const id = pos[0] || fail('which task?');
    const sha = opts.sha || fail('--sha?');
    const to = transaction(`merged ${id}`, () => {
      const t = findTask(id);
      if (t.state !== 'review') fail(`${id} is ${t.state}`);
      t.meta.merged_sha = sha;
      const to2 = t.meta.needs_gpu ? 'merged' : 'done';
      addNote(
        t,
        `merged to dev @ ${sha}${t.meta.needs_gpu ? '; waiting for the GPU verifier' : ''}`,
      );
      writeTask(t, to2);
      const rows = readBoard();
      for (const v of t.meta.vision) {
        const r = rows.get(v);
        if (r && r.status !== 'VERIFIED') setScore(rows, v, 'MERGED', undefined, id);
      }
      writeBoard(rows);
      return to2;
    });
    console.log(`${id} → ${to}`);
  },

  done() {
    needRole('verifier', 'human');
    const id = pos[0] || fail('which task?');
    transaction(`done ${id}`, () => {
      const t = findTask(id);
      if (t.state !== 'merged') fail(`${id} is ${t.state}`);
      addNote(t, `verified on the GPU baseline${pos[1] ? `: ${pos.slice(1).join(' ')}` : ''}`);
      writeTask(t, 'done');
    });
    console.log(`${id} → done`);
  },

  reopen() {
    needRole('verifier', 'human', 'planner');
    const [id, ...rest] = pos;
    const why = rest.join(' ') || fail('why?');
    const to = transaction(`reopen ${id}`, () => {
      const t = findTask(id);
      if (!['merged', 'done', 'blocked'].includes(t.state)) fail(`${id} is ${t.state}`);
      if (t.state === 'blocked') {
        t.meta.attempts = 0;
        addNote(t, `unblocked: ${why}`);
        writeTask(t, 'open');
        return 'open';
      }
      return giveBack(t, why, 'reopened');
    });
    console.log(`${id} → ${to}`);
  },

  score() {
    const [id, status, ...rest] = pos;
    if (!SB_STATUSES.includes(status)) fail(`status must be one of ${SB_STATUSES.join(', ')}`);
    if (['VERIFIED', 'REGRESSED'].includes(status)) needRole('verifier', 'human');
    transaction(`score ${id} ${status}`, () => {
      const rows = readBoard();
      if (!setScore(rows, id, status, rest.length ? rest.join(' ') : undefined))
        fail(`${id} is not on the scoreboard`);
      writeBoard(rows);
    });
    console.log(`${id} = ${status}`);
  },

  reap() {
    const out = transaction('reap stale claims', () => {
      const res = [];
      for (const t of allTasks().filter(
        (x) => x.state === 'claimed' && hoursSince(x.meta.heartbeat) > STALE_H,
      )) {
        const owner = t.meta.owner;
        res.push(
          `${t.meta.id} (${owner}) → ${giveBack(t, `no heartbeat from ${owner} for ${STALE_H} h`, 'reaped')}`,
        );
      }
      return res;
    });
    console.log(out.length ? out.join('\n') : 'no stale claims');
  },

  ask() {
    const q = pos.join(' ') || fail('question?');
    transaction('question for humans', () =>
      appendLine('QUESTIONS.md', `- [ ] ${now()} ${AGENT || ROLE}: ${q.replace(/\n+/g, ' ')}`),
    );
    console.log('asked; keep working on something else meanwhile');
  },

  log() {
    const text = pos.join(' ') || fail('text?');
    transaction('log', () =>
      appendLine('LOG.md', `- ${now()} ${AGENT || ROLE}: ${text.replace(/\n+/g, ' ')}`),
    );
    console.log('logged');
  },

  handoff() {
    needAgent();
    const text = readStdin();
    if (!text.trim()) fail('pipe the handoff text on stdin');
    transaction(`handoff ${AGENT}`, () => {
      const f = path.join(DIR, 'agents', `${AGENT}.md`);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, `<!-- updated ${now()} -->\n${text.trim()}\n`);
    });
    console.log(`agents/${AGENT}.md updated`);
  },

  'scoreboard-sync'() {
    needRole('planner', 'human');
    const vf = path.resolve(opts.vision || fail('--vision?'));
    const ids = visionIds(fs.readFileSync(vf, 'utf8'));
    if (!ids.length) fail(`no requirement headings in ${vf}`);
    const r = transaction('scoreboard-sync', () => {
      const rows = readBoard();
      let added = 0,
        removed = 0;
      const seen = new Set();
      for (const v of ids) {
        seen.add(v.id);
        const row = rows.get(v.id);
        if (!row) {
          rows.set(v.id, {
            id: v.id,
            pri: v.pri,
            title: v.title,
            status: 'OPEN',
            tasks: '',
            updated: now().slice(0, 10),
            note: '',
          });
          added++;
        } else {
          row.pri = v.pri;
          row.title = v.title;
          if (row.status === 'REMOVED') row.status = 'OPEN';
        }
      }
      for (const row of rows.values())
        if (!seen.has(row.id) && row.status !== 'REMOVED') {
          row.status = 'REMOVED';
          removed++;
        }
      writeBoard(new Map([...rows.entries()].sort((a, b) => a[0].localeCompare(b[0]))));
      return { added, removed, total: ids.length };
    });
    console.log(`scoreboard: ${r.total} requirements, ${r.added} added, ${r.removed} removed`);
  },

  bootstrap() {
    needRole('human');
    if (remoteHasBranch()) fail(`${REMOTE}/${BRANCH} already exists`);
    if (fs.existsSync(DIR)) fail(`${DIR} already exists`);
    const here = path.dirname(fileURLToPath(import.meta.url));
    const tpl = path.resolve(opts.template || path.join(here, 'template'));
    const vf = path.resolve(opts.vision || fail('--vision?'));
    run(REPO, ['worktree', 'add', '-q', '--detach', DIR]);
    g('checkout', '-q', '--orphan', BRANCH);
    g('rm', '-rfq', '.');
    g('clean', '-qfdx');
    fs.cpSync(tpl, DIR, { recursive: true });
    for (const s of STATES) {
      fs.mkdirSync(path.join(DIR, 'tasks', s), { recursive: true });
      fs.writeFileSync(path.join(DIR, 'tasks', s, '.gitkeep'), '');
    }
    fs.mkdirSync(path.join(DIR, 'agents'), { recursive: true });
    fs.writeFileSync(path.join(DIR, 'agents', '.gitkeep'), '');
    const rows = new Map(
      visionIds(fs.readFileSync(vf, 'utf8')).map((v) => [
        v.id,
        {
          id: v.id,
          pri: v.pri,
          title: v.title,
          status: 'OPEN',
          tasks: '',
          updated: now().slice(0, 10),
          note: '',
        },
      ]),
    );
    writeBoard(rows);
    g('add', '-A');
    g('commit', '-q', '-m', 'swarm: bootstrap the coordination branch');
    g('push', '-q', '-u', REMOTE, `HEAD:${BRANCH}`);
    console.log(`bootstrapped ${REMOTE}/${BRANCH} with ${rows.size} requirements at ${DIR}`);
  },
};

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    if (!cmd || !commands[cmd]) {
      console.log(
        fs
          .readFileSync(fileURLToPath(import.meta.url), 'utf8')
          .split('\n')
          .filter((l) => l.startsWith('//'))
          .slice(0, 34)
          .map((l) => l.slice(3))
          .join('\n'),
      );
      process.exit(cmd ? 2 : 0);
    }
    commands[cmd]();
  } catch (e) {
    if (e instanceof UserError) {
      console.error(`swarm: ${e.message}`);
      process.exit(1);
    }
    throw e;
  }
}
