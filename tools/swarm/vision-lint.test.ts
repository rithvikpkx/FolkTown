import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ESM tool without types
import { lintVision } from './vision-lint.mjs';

const req = (id: string, extra = '', dep = 'none', acc = '- [cpu] a test') =>
  `#### ${id} · Title\n**Requirement.** Something measurable.${extra}\n**Acceptance.**\n${acc}\n**Priority** P1 · **Depends on** ${dep}\n`;

describe('vision-lint', () => {
  it('accepts a well-formed document', () => {
    const r = lintVision(`## 3. Map\n${req('V-MAP-001')}\n${req('V-MAP-002', '', 'V-MAP-001')}`);
    expect(r.errors).toEqual([]);
    expect(r.stats.requirements).toBe(2);
  });

  it('finds duplicates, unknown prefixes, missing parts and bad acceptance lines', () => {
    const text = [
      req('V-MAP-001'),
      req('V-MAP-001'),
      req('V-FOO-001'),
      '#### V-MAP-003 · No parts\nJust prose.\n',
      req('V-MAP-004', '', 'none', '- a check with no kind'),
      '#### V-MAP-5 · bad id\n',
    ].join('\n');
    const e = lintVision(text).errors.join('\n');
    expect(e).toContain('duplicate V-MAP-001');
    expect(e).toContain('unknown prefix V-FOO');
    expect(e).toContain('V-MAP-003 has no **Requirement.**');
    expect(e).toContain('V-MAP-004 acceptance line without');
    expect(e).toContain('malformed requirement heading');
  });

  it('finds missing dependencies and cycles', () => {
    const e = lintVision(
      [
        req('V-MAP-001', '', 'V-MAP-002'),
        req('V-MAP-002', '', 'V-MAP-001'),
        req('V-MAP-003', '', 'V-MAP-009'),
      ].join('\n'),
    ).errors.join('\n');
    expect(e).toContain('dependency cycle');
    expect(e).toContain('depends on missing V-MAP-009');
  });

  it('DECISION NEEDED is allowed in a draft and an error with --release', () => {
    const text = req('V-WX-001', '\n> DECISION NEEDED (Q3): live weather or seasonal');
    expect(lintVision(text).errors).toEqual([]);
    expect(lintVision(text).stats.decisionsNeeded).toBe(1);
    expect(lintVision(text, { release: true }).errors[0]).toContain('unresolved');
  });

  it('ignores headings inside code fences', () => {
    expect(lintVision('```\n#### V-MAP-001 · example\n```\n').stats.requirements).toBe(0);
  });

  it('flags a requirement that depends on a lower-priority one', () => {
    const p0 = req('V-MAP-002', '', 'V-MAP-001').replace('**Priority** P1', '**Priority** P0');
    const e = lintVision(`${req('V-MAP-001')}\n${p0}`).errors.join('\n');
    expect(e).toContain('V-MAP-002 (P0) depends on lower-priority V-MAP-001 (P1)');
  });

  const real = path.resolve(__dirname, '../../docs/final-vision.md');
  it.runIf(fs.existsSync(real))('docs/final-vision.md is well formed', () => {
    const r = lintVision(fs.readFileSync(real, 'utf8'));
    expect(r.errors).toEqual([]);
  });
});
