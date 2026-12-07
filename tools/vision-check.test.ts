import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM tool without types
import { lintVision } from './swarm/vision-lint.mjs';
// @ts-expect-error plain ESM tool without types
import { checkVision, parseEvidence, parseScoreboard } from './vision-check.mjs';

const CLI = path.resolve(__dirname, 'vision-check.mjs');
const REAL_VISION = path.resolve(__dirname, '../docs/final-vision.md');
const REAL_BOARD = path.resolve(__dirname, '../.swarm/SCOREBOARD.md');

const makeReq = (
  id: string,
  {
    pri = 'P0',
    dep = 'none',
    acc = '- [cpu] unit check passes',
    extra = '',
  }: { pri?: string; dep?: string; acc?: string; extra?: string } = {},
) =>
  `#### ${id} · Title for ${id}\n**Requirement.** Concrete measurable behaviour.${extra}\n**Acceptance.**\n${acc}\n**Priority** ${pri} · **Depends on** ${dep}\n`;

const makeBoard = (
  rows: Array<{
    id: string;
    pri?: string;
    title?: string;
    status?: string;
    tasks?: string;
    updated?: string;
    note?: string;
  }>,
) => {
  const head = [
    '# Scoreboard',
    '',
    '| ID | Pri | Title | Status | Tasks | Updated | Note |',
    '|---|---|---|---|---|---|---|',
  ];
  const body = rows.map(
    (r) =>
      `| ${r.id} | ${r.pri ?? 'P0'} | ${r.title ?? `Title for ${r.id}`} | ${r.status ?? 'VERIFIED'} | ${r.tasks ?? 'T-0001'} | ${r.updated ?? '2026-12-07'} | ${r.note ?? ''} |`,
  );
  return `${[...head, ...body].join('\n')}\n`;
};

const VALID_NOTE_KV =
  'sha=a1b2c3d4; date=2026-12-07; cmd=pnpm verify:cpu; result=pass (28/28); evidence=verify/2026-12-07-ojas.md; by=ft-verifier-ojas';
const VALID_NOTE_POS =
  'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4; 2026-12-07; pnpm test; 71/71 pass; verify/2026-12-07-atharv.md; ft-verifier-atharv';

describe('vision-check', () => {
  it('passes both --lint and full RC verification on a valid fixture with all 6 evidence fields', () => {
    const vision = `## 3. Map\n${makeReq('V-MAP-001')}\n${makeReq('V-MAP-002', { pri: 'P1', dep: 'V-MAP-001' })}`;
    const board = makeBoard([
      { id: 'V-MAP-001', pri: 'P0', status: 'VERIFIED', note: VALID_NOTE_KV },
      { id: 'V-MAP-002', pri: 'P1', status: 'VERIFIED', note: VALID_NOTE_POS },
    ]);

    const lintRes = checkVision(vision, { lintOnly: true, scoreboardText: board });
    expect(lintRes.ok).toBe(true);
    expect(lintRes.errors).toEqual([]);
    expect(lintRes.scoreboard.rows).toBe(2);

    const rcRes = checkVision(vision, {
      lintOnly: false,
      scoreboardText: board,
      sha: 'a1b2c3d4',
    });
    expect(rcRes.ok).toBe(true);
    expect(rcRes.errors).toEqual([]);
    expect(rcRes.scoreboard.verified).toBe(2);
  });

  it('fails on numbering gaps unless explicitly allowed via allowGaps', () => {
    const vision = `${makeReq('V-MAP-001')}\n${makeReq('V-MAP-003')}`;
    const res = checkVision(vision, { lintOnly: true, skipScoreboard: true });
    expect(res.ok).toBe(false);
    expect(res.errors.join('\n')).toContain('numbering gap in V-MAP: missing V-MAP-002');
    expect(res.failingIds).toContain('V-MAP-002');

    const allowed = checkVision(vision, {
      lintOnly: true,
      skipScoreboard: true,
      allowGaps: ['V-MAP-002'],
    });
    expect(allowed.ok).toBe(true);
  });

  it('fails on out-of-order bold sections', () => {
    const accBeforeReq = [
      '#### V-MAP-001 · Bad order',
      '**Acceptance.**',
      '- [cpu] check',
      '**Requirement.** Out of order.',
      '**Priority** P0 · **Depends on** none',
    ].join('\n');
    const priBeforeAcc = [
      '#### V-MAP-001 · Priority too early',
      '**Requirement.** Measurable.',
      '**Priority** P0 · **Depends on** none',
      '**Acceptance.**',
      '- [cpu] check',
    ].join('\n');

    const r1 = checkVision(accBeforeReq, { lintOnly: true, skipScoreboard: true });
    expect(r1.ok).toBe(false);
    expect(r1.errors.join('\n')).toMatch(
      /Acceptance before Requirement|bold sections out of order/,
    );

    const r2 = checkVision(priBeforeAcc, { lintOnly: true, skipScoreboard: true });
    expect(r2.ok).toBe(false);
    expect(r2.errors.join('\n')).toContain('bold sections out of order');
  });

  it('fails on untagged acceptance lines (both bullet and non-bullet)', () => {
    const badBullet = makeReq('V-MAP-001', { acc: '- checks without a tag' });
    const badProse = makeReq('V-MAP-001', { acc: '- [cpu] ok\nPlain prose inside acceptance' });

    const r1 = checkVision(badBullet, { lintOnly: true, skipScoreboard: true });
    expect(r1.ok).toBe(false);
    expect(r1.errors.join('\n')).toMatch(
      /untagged acceptance line|without a \[cpu\|gpu\|perf\|human\]/,
    );

    const r2 = checkVision(badProse, { lintOnly: true, skipScoreboard: true });
    expect(r2.ok).toBe(false);
    expect(r2.errors.join('\n')).toContain('untagged acceptance line');
  });

  it('fails on missing Depends on target, dependency cycle and priority inversion', () => {
    const missingDep = makeReq('V-MAP-001', { dep: 'V-MAP-099' });
    const rMissing = checkVision(missingDep, { lintOnly: true, skipScoreboard: true });
    expect(rMissing.ok).toBe(false);
    expect(rMissing.errors.join('\n')).toContain('depends on missing V-MAP-099');

    const cycle = `${makeReq('V-MAP-001', { dep: 'V-MAP-002' })}\n${makeReq('V-MAP-002', { dep: 'V-MAP-001' })}`;
    const rCycle = checkVision(cycle, { lintOnly: true, skipScoreboard: true });
    expect(rCycle.ok).toBe(false);
    expect(rCycle.errors.join('\n')).toContain('dependency cycle');

    const inversion = `${makeReq('V-MAP-001', { pri: 'P1' })}\n${makeReq('V-MAP-002', { pri: 'P0', dep: 'V-MAP-001' })}`;
    const rInv = checkVision(inversion, { lintOnly: true, skipScoreboard: true });
    expect(rInv.ok).toBe(false);
    expect(rInv.errors.join('\n')).toContain('depends on lower-priority V-MAP-001');
  });

  it('fails on status words and unresolved DECISION NEEDED blockquotes in requirement text', () => {
    for (const marker of ['IN_PROGRESS', 'VERIFIED', 'TODO', 'WIP', 'DONE']) {
      const text = makeReq('V-MAP-001', { extra: ` (${marker})` });
      const res = checkVision(text, { lintOnly: true, skipScoreboard: true });
      expect(res.ok).toBe(false);
      expect(res.errors.join('\n')).toContain('contains status word');
    }

    // Cross-references to V-DONE-NNN IDs must NOT false-positive as the status word DONE.
    const validDoneRef = `${makeReq('V-DONE-001')}\n${makeReq('V-EXP-001', { extra: ' See V-DONE-001.' })}`;
    expect(checkVision(validDoneRef, { lintOnly: true, skipScoreboard: true }).ok).toBe(true);

    const decision = makeReq('V-WX-001', { extra: '\n> **DECISION NEEDED**: choose weather feed' });
    const rDec = checkVision(decision, { lintOnly: true, skipScoreboard: true });
    expect(rDec.ok).toBe(false);
    expect(rDec.errors.join('\n')).toContain('unresolved');
  });

  it('fails on scoreboard missing row, extra orphan row, or active requirement marked REMOVED', () => {
    const vision = `${makeReq('V-MAP-001')}\n${makeReq('V-MAP-002')}`;

    const missingRowBoard = makeBoard([{ id: 'V-MAP-001', status: 'OPEN' }]);
    const rMissing = checkVision(vision, { lintOnly: true, scoreboardText: missingRowBoard });
    expect(rMissing.ok).toBe(false);
    expect(rMissing.errors.join('\n')).toContain('scoreboard missing row for V-MAP-002');

    const extraRowBoard = makeBoard([
      { id: 'V-MAP-001', status: 'OPEN' },
      { id: 'V-MAP-002', status: 'OPEN' },
      { id: 'V-MAP-003', status: 'OPEN' },
    ]);
    const rExtra = checkVision(vision, { lintOnly: true, scoreboardText: extraRowBoard });
    expect(rExtra.ok).toBe(false);
    expect(rExtra.errors.join('\n')).toContain('scoreboard has extra row V-MAP-003');

    const activeRemovedBoard = makeBoard([
      { id: 'V-MAP-001', status: 'OPEN' },
      { id: 'V-MAP-002', status: 'REMOVED' },
    ]);
    const rActiveRemoved = checkVision(vision, {
      lintOnly: true,
      scoreboardText: activeRemovedBoard,
    });
    expect(rActiveRemoved.ok).toBe(false);
    expect(rActiveRemoved.errors.join('\n')).toContain(
      'scoreboard marks active requirement V-MAP-002 as REMOVED',
    );
  });

  it('fails RC verification on non-VERIFIED rows, mismatched commit sha, and missing/invalid evidence fields', () => {
    const vision = `${makeReq('V-MAP-001')}\n${makeReq('V-MAP-002')}`;

    // 1. Non-VERIFIED row
    const nonVerifiedBoard = makeBoard([
      { id: 'V-MAP-001', status: 'VERIFIED', note: VALID_NOTE_KV },
      { id: 'V-MAP-002', status: 'MERGED', note: VALID_NOTE_KV },
    ]);
    const rNonVer = checkVision(vision, {
      scoreboardText: nonVerifiedBoard,
      sha: 'a1b2c3d4',
    });
    expect(rNonVer.ok).toBe(false);
    expect(rNonVer.errors.join('\n')).toContain(
      'V-MAP-002: scoreboard status is MERGED (expected VERIFIED)',
    );

    // 2. Mismatched commit sha against --sha
    const wrongShaBoard = makeBoard([
      { id: 'V-MAP-001', status: 'VERIFIED', note: VALID_NOTE_KV },
      {
        id: 'V-MAP-002',
        status: 'VERIFIED',
        note: VALID_NOTE_KV.replace('sha=a1b2c3d4', 'sha=deadbeef'),
      },
    ]);
    const rWrongSha = checkVision(vision, {
      scoreboardText: wrongShaBoard,
      sha: 'a1b2c3d4',
    });
    expect(rWrongSha.ok).toBe(false);
    expect(rWrongSha.errors.join('\n')).toContain(
      'V-MAP-002: mismatched commit sha deadbeef (expected a1b2c3d4)',
    );

    // Also fails when --sha is omitted and two VERIFIED rows disagree on the RC commit
    const rMixedSha = checkVision(vision, { scoreboardText: wrongShaBoard });
    expect(rMixedSha.ok).toBe(false);
    expect(rMixedSha.errors.join('\n')).toContain('mismatched commit sha deadbeef');

    // 3. Missing evidence fields
    const incompleteBoard = makeBoard([
      { id: 'V-MAP-001', status: 'VERIFIED', note: VALID_NOTE_KV },
      {
        id: 'V-MAP-002',
        status: 'VERIFIED',
        note: 'sha=a1b2c3d4; date=2026-12-07; cmd=pnpm test',
      },
    ]);
    const rMissingEv = checkVision(vision, {
      scoreboardText: incompleteBoard,
      sha: 'a1b2c3d4',
    });
    expect(rMissingEv.ok).toBe(false);
    expect(rMissingEv.errors.join('\n')).toContain(
      'V-MAP-002: VERIFIED row missing evidence field(s): result, evidence, verifier',
    );

    // 4. Invalid evidence values
    const badEv = parseEvidence(
      'sha=not-a-sha; date=2026-99-99; cmd=pnpm test; result=failed; evidence=justwords; by=ojas',
    );
    expect(badEv.missing).toEqual([]);
    expect(badEv.invalid.map((x: { field: string }) => x.field)).toEqual([
      'sha',
      'date',
      'result',
      'evidence',
    ]);
  });

  it('parses scoreboard syntax errors and duplicates cleanly', () => {
    const bad = [
      '| ID | Pri | Title | Status | Tasks | Updated | Note |',
      '|---|---|---|---|---|---|---|',
      '| V-MAP-001 | P0 | One | OPEN | | 2026-12-07 | |',
      '| V-MAP-001 | P0 | Dup | OPEN | | 2026-12-07 | |',
      '| V-MAP-002 | P0 | BadStatus | BOGUS | | 2026-12-07 | |',
      '| too | few | cols |',
    ].join('\n');
    const parsed = parseScoreboard(bad);
    expect(parsed.errors.join('\n')).toContain('duplicate scoreboard row V-MAP-001');
    expect(parsed.errors.join('\n')).toContain('invalid status "BOGUS"');
    expect(parsed.errors.join('\n')).toContain('expected 7 columns');
  });

  it('executes CLI end-to-end on temp fixtures for --lint and RC verify', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vision-check-test-'));
    try {
      const vFile = path.join(tmp, 'vision.md');
      const sbFile = path.join(tmp, 'SCOREBOARD.md');
      fs.writeFileSync(vFile, makeReq('V-MAP-001'));
      fs.writeFileSync(
        sbFile,
        makeBoard([{ id: 'V-MAP-001', status: 'VERIFIED', note: VALID_NOTE_KV }]),
      );

      const out = execFileSync(
        process.execPath,
        [CLI, '--vision', vFile, '--scoreboard', sbFile, '--sha', 'a1b2c3d4', '--json'],
        { encoding: 'utf8' },
      );
      const parsed = JSON.parse(out);
      expect(parsed.ok).toBe(true);
      expect(parsed.scoreboard.verified).toBe(1);

      let exitCode = 0;
      try {
        execFileSync(
          process.execPath,
          [CLI, '--vision', vFile, '--scoreboard', sbFile, '--sha', 'deadbeef'],
          { stdio: 'pipe' },
        );
      } catch (e: unknown) {
        exitCode = (e as { status?: number }).status ?? 1;
      }
      expect(exitCode).toBe(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it.runIf(fs.existsSync(REAL_VISION))(
    'validates real docs/final-vision.md (--lint, zero DECISION NEEDED, scoreboard parity if present)',
    () => {
      const visionText = fs.readFileSync(REAL_VISION, 'utf8');
      const releaseLint = lintVision(visionText, { release: true });
      expect(releaseLint.errors).toEqual([]);
      expect(releaseLint.stats.decisionsNeeded).toBe(0);

      const hasBoard = fs.existsSync(REAL_BOARD);
      const res = checkVision(visionText, {
        lintOnly: true,
        scoreboardText: hasBoard ? fs.readFileSync(REAL_BOARD, 'utf8') : null,
        skipScoreboard: !hasBoard,
      });
      expect(res.ok).toBe(true);
      expect(res.errors).toEqual([]);
    },
  );
});
