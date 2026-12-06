// Tests for tools/swarm/swarm.mjs against a throwaway bare remote and two clones (two "agents").
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const pexec = promisify(execFile);
const CLI = path.resolve(__dirname, 'swarm.mjs');
const TEMPLATE = path.resolve(__dirname, 'template');
let root = '';
let A = '';
let B = '';

const VISION = `# Vision
#### V-MAP-001 · Bell Tower
**Requirement.** It chimes.
**Acceptance.**
- [cpu] a test
**Priority** P0 · **Depends on** none

#### V-MAP-002 · Fountain
**Requirement.** It flows.
**Acceptance.**
- [gpu] shots
**Priority** P1 · **Depends on** V-MAP-001
`;

function git(cwd: string, ...args: string[]) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}
function sw(
  cwd: string,
  agent: string,
  role: string,
  args: string[],
  input?: string,
  extra: Record<string, string> = {},
) {
  try {
    const out = execFileSync('node', [CLI, ...args], {
      cwd,
      encoding: 'utf8',
      input,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, SWARM_AGENT: agent, SWARM_ROLE: role, ...extra },
    });
    return { code: 0, out };
  } catch (e) {
    const err = e as { status: number; stdout: string; stderr: string };
    return { code: err.status, out: `${err.stdout}${err.stderr}` };
  }
}
function board(cwd: string) {
  return fs.readFileSync(path.join(cwd, '.swarm', 'SCOREBOARD.md'), 'utf8');
}
function mkClone(name: string) {
  const dir = path.join(root, name);
  git(root, 'clone', '-q', path.join(root, 'remote.git'), dir);
  git(dir, 'config', 'user.name', name);
  git(dir, 'config', 'user.email', `${name}@test`);
  return dir;
}

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'swarm-test-'));
  git(root, 'init', '-q', '--bare', '-b', 'main', 'remote.git');
  A = mkClone('a');
  fs.writeFileSync(path.join(A, 'vision.md'), VISION);
  git(A, 'add', '.');
  git(A, 'commit', '-q', '-m', 'init');
  git(A, 'push', '-q', 'origin', 'HEAD:main');
  const r = sw(A, 'rithvik', 'human', [
    'bootstrap',
    '--vision',
    'vision.md',
    '--template',
    TEMPLATE,
  ]);
  expect(r.code, r.out).toBe(0);
  B = mkClone('b');
});
afterAll(() => {
  if (root) fs.rmSync(root, { recursive: true, force: true });
});

describe('swarm queue', () => {
  it('bootstraps the scoreboard from the vision', () => {
    const b = board(A);
    expect(b).toContain('| V-MAP-001 | P0 | Bell Tower | OPEN |');
    expect(b).toContain('**0 / 2 VERIFIED**');
    expect(fs.existsSync(path.join(A, '.swarm', 'README.md'))).toBe(true);
  });

  it('only the planner creates tasks, and unknown V-IDs are refused', () => {
    expect(sw(B, 'w1', 'worker', ['new', '--title', 'x']).code).toBe(1);
    expect(
      sw(A, 'planner', 'planner', ['new', '--title', 'bad', '--vision', 'V-NOPE-001'], 'body').out,
    ).toContain('not on the scoreboard');
    const r = sw(
      A,
      'planner',
      'planner',
      [
        'new',
        '--title',
        'Bell tower chimes',
        '--vision',
        'V-MAP-001',
        '--priority',
        'P0',
        '--touches',
        'packages/saltline/src/campus/hotspots/belltower.js',
      ],
      '## What to do\nchimes',
    );
    expect(r.out).toContain('created T-0001');
  });

  it('a worker on another clone sees and claims it; a second claim by the same agent is refused', () => {
    expect(sw(B, 'w1', 'worker', ['next']).out).toContain('T-0001');
    expect(sw(B, 'w1', 'worker', ['claim']).out).toContain('claimed T-0001');
    expect(board(B)).toMatch(/V-MAP-001 \| P0 \| Bell Tower \| IN_PROGRESS \| T-0001/);
    sw(A, 'planner', 'planner', ['new', '--title', 'Other', '--vision', 'V-MAP-002'], 'x');
    expect(sw(B, 'w1', 'worker', ['claim', 'T-0002']).out).toContain('already hold T-0001');
  });

  it('files overlapping a claimed task are not claimable', () => {
    sw(
      A,
      'planner',
      'planner',
      [
        'new',
        '--title',
        'Bell tower lights',
        '--touches',
        'packages/saltline/src/campus/hotspots/',
      ],
      'x',
    );
    const next = sw(A, 'w2', 'worker', ['next']).out;
    expect(next).not.toContain('T-0003');
    expect(sw(A, 'w2', 'worker', ['claim', 'T-0003']).out).toContain('not claimable');
  });

  it('exactly one of two simultaneous claims wins', async () => {
    const created = sw(
      A,
      'planner',
      'planner',
      ['new', '--title', 'Race me', '--touches', 'tools/race.mjs'],
      'x',
    ).out;
    const id = created.match(/T-\d{4}/)?.[0] ?? '';
    const run = (cwd: string, agent: string) =>
      pexec('node', [CLI, 'claim', id], {
        cwd,
        env: { ...process.env, SWARM_AGENT: agent, SWARM_ROLE: 'worker' },
      }).then(
        () => 'won',
        () => 'lost',
      );
    const results = await Promise.all([run(A, 'racer-a'), run(B, 'racer-b')]);
    expect(results.filter((r) => r === 'won')).toHaveLength(1);
    const shown = sw(A, 'x', 'worker', ['show', id]).out;
    expect(shown).toContain('[claimed]');
    expect(shown).toMatch(/owner: racer-[ab]/);
  });

  it('ready → merged without GPU goes straight to done and marks the scoreboard MERGED', () => {
    expect(
      sw(B, 'w1', 'worker', ['ready', 'T-0001', '--branch', 'task/T-0001', '--sha', 'abc123']).out,
    ).toContain('in review');
    expect(sw(A, 'int', 'worker', ['merged', 'T-0001', '--sha', 'def456']).code).toBe(1);
    expect(sw(A, 'int', 'integrator', ['merged', 'T-0001', '--sha', 'def456']).out).toContain(
      '→ done',
    );
    expect(board(A)).toMatch(/V-MAP-001 \| P0 \| Bell Tower \| MERGED/);
  });

  it('only the verifier can set VERIFIED', () => {
    expect(sw(A, 'p', 'planner', ['score', 'V-MAP-001', 'VERIFIED']).code).toBe(1);
    expect(sw(A, 'v', 'verifier', ['score', 'V-MAP-001', 'VERIFIED', 'shots ok']).code).toBe(0);
    expect(board(A)).toContain('**1 / 2 VERIFIED**');
  });

  it('a GPU task waits in merged until the verifier passes it', () => {
    expect(sw(A, 'w3', 'worker', ['claim', 'T-0002']).out).toContain('claimed T-0002');
    // T-0002 was created without --gpu; flip it via a note-free edit path: recreate as gpu task instead
    sw(A, 'w3', 'worker', ['release', 'T-0002', 'testing']);
    const id =
      sw(
        A,
        'planner',
        'planner',
        ['new', '--title', 'Fountain looks right', '--gpu', '--vision', 'V-MAP-002'],
        'x',
      ).out.match(/T-\d{4}/)?.[0] ?? '';
    sw(A, 'w3', 'worker', ['claim', id]);
    sw(A, 'w3', 'worker', ['ready', id, '--branch', `task/${id}`, '--sha', 'aaa']);
    expect(sw(A, 'int', 'integrator', ['merged', id, '--sha', 'bbb']).out).toContain('→ merged');
    expect(sw(A, 'v', 'verifier', ['done', id]).out).toContain('→ done');
  });

  it('stale claims are reaped, and a task is blocked after 3 failed attempts', () => {
    const id =
      sw(A, 'planner', 'planner', ['new', '--title', 'Flaky'], 'x').out.match(/T-\d{4}/)?.[0] ?? '';
    for (let i = 0; i < 3; i++) {
      expect(sw(A, 'w9', 'worker', ['claim', id]).code).toBe(0);
      const later = new Date(Date.now() + (i + 1) * 4 * 3.6e6).toISOString();
      const r = sw(A, 'planner', 'planner', ['reap'], undefined, { SWARM_NOW: later });
      expect(r.out).toContain(id);
    }
    expect(sw(A, 'x', 'worker', ['show', id]).out).toContain('[blocked]');
    expect(fs.readFileSync(path.join(A, '.swarm', 'QUESTIONS.md'), 'utf8')).toContain(
      `${id} blocked after 3 attempts`,
    );
  });

  it('handoff writes agents/<me>.md and status reports the queue', () => {
    expect(sw(B, 'w1', 'worker', ['handoff'], 'Status: IN_PROGRESS\nworking on lights').code).toBe(
      0,
    );
    expect(fs.readFileSync(path.join(B, '.swarm', 'agents', 'w1.md'), 'utf8')).toContain(
      'working on lights',
    );
    const s = JSON.parse(sw(A, 'x', 'worker', ['status', '--json']).out);
    expect(s.tasks.blocked).toBe(1);
    expect(s.open_questions).toBeGreaterThanOrEqual(1);
  });

  it('scoreboard-sync adds new requirements and flags removed ones', () => {
    fs.writeFileSync(
      path.join(A, 'vision2.md'),
      `${VISION.split('#### V-MAP-002')[0]}#### V-MAP-003 · Statue\n**Requirement.** x\n**Acceptance.**\n- [cpu] y\n**Priority** P2 · **Depends on** none\n`,
    );
    const r = sw(A, 'p', 'planner', ['scoreboard-sync', '--vision', path.join(A, 'vision2.md')]);
    expect(r.out).toContain('1 added, 1 removed');
    expect(board(A)).toMatch(/V-MAP-002 \| P1 \| Fountain \| REMOVED/);
  });
});
