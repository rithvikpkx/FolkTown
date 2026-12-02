import { describe, expect, it } from 'vitest';
import { checkName, cleanName } from '../../packages/shared/src/net/names.ts';
import {
  aimAngles,
  changes,
  dropSummary,
  earlyRtt,
  hiddenChars,
  LONG_HOSTILE,
  MID_HOSTILE,
  nameCopies,
  nameShown,
  panelMs,
  SHORT_HOSTILE,
  SVG_HOSTILE,
  spread,
  table,
  tidy,
} from './check-helpers.mjs';

describe('the hostile names', () => {
  it('the long one is refused by the name rules and is over the raw limit', () => {
    expect(LONG_HOSTILE.length).toBeGreaterThan(64);
    expect(checkName(LONG_HOSTILE).ok).toBe(false);
  });

  it('the short one cleans to plain markup text of 16 characters', () => {
    expect(SHORT_HOSTILE.length).toBeLessThanOrEqual(64);
    expect(cleanName(SHORT_HOSTILE)).toBe('<img src=x>WWWWW');
    expect(checkName(SHORT_HOSTILE).ok).toBe(true);
    expect(hiddenChars(SHORT_HOSTILE)).toEqual(['U+202E', 'U+200D', 'U+200B']);
  });

  it('the svg one cleans to markup that would call f(), within the rules', () => {
    expect(cleanName(SVG_HOSTILE)).toBe('<svg/onload=f()>');
    expect(checkName(SVG_HOSTILE).ok).toBe(true);
  });

  it('the mid one fits the raw limit but not the name rules', () => {
    expect(MID_HOSTILE.length).toBeLessThanOrEqual(64);
    expect(checkName(MID_HOSTILE)).toMatchObject({ ok: false, problem: 'too-long' });
  });
});

describe('spread', () => {
  it('gives the count, median, 99th percentile and max', () => {
    const xs = Array.from({ length: 101 }, (_, i) => i / 100);
    const s = spread(xs);
    expect(s.n).toBe(101);
    expect(s.p50).toBeCloseTo(0.5);
    expect(s.p99).toBeCloseTo(0.99);
    expect(s.max).toBe(1);
  });

  it('is NaN with no samples', () => {
    expect(spread([])).toEqual({ n: 0, p50: Number.NaN, p99: Number.NaN, max: Number.NaN });
  });
});

describe('nameShown', () => {
  const name = '<img src=x>WWWWW';

  it('accepts the name alone, in capitals or inside a longer line', () => {
    expect(nameShown(name, name)).toEqual({ ok: true, exact: true, hidden: [] });
    expect(nameShown(' <IMG SRC=X>WWWWW ', name)).toEqual({ ok: true, exact: true, hidden: [] });
    expect(nameShown(`By ${name} · Rifle`, name)).toMatchObject({ ok: true, exact: false });
  });

  it('refuses a text with a format character or without the whole name', () => {
    expect(nameShown(`\u202E${name}`, name)).toEqual({
      ok: false,
      exact: false,
      hidden: ['U+202E'],
    });
    expect(nameShown('<img src=x>WWW…', name).ok).toBe(false);
    expect(nameShown(null, name).ok).toBe(false);
  });
});

describe('nameCopies', () => {
  it('counts plain copies per surface and lists mangled ones', () => {
    const names = [
      { name: '<img src=x>WWWWW', marker: /wwwww/i },
      { name: '<svg/onload=f()>', marker: /onload=f\(\)/i },
    ];
    const out = nameCopies(
      [
        { text: '<img src=x>WWWWW', where: 'plate' },
        { text: '<IMG SRC=X>WWWWW \u2192 YOU', where: 'feed' },
        { text: '<svg/onl\u200Doad=f()>', where: 'board' },
        { text: 'Score 12', where: 'board' },
      ],
      names,
    );
    expect(out[0]).toEqual({ name: names[0].name, shown: { plate: 1, feed: 1 }, bad: [] });
    expect(out[1].shown).toEqual({});
    expect(out[1].bad).toEqual([
      { where: 'board', text: '<svg/onl\u200Doad=f()>', hidden: ['U+200D'] },
    ]);
  });
});

describe('aimAngles', () => {
  it('looks along -z at yaw 0 and turns left (toward -x) for positive yaw', () => {
    const o = { x: 0, y: 0, z: 0 };
    expect(aimAngles(o, { x: 0, y: 0, z: -5 })).toEqual({ yaw: -0, pitch: 0, dist: 5 });
    expect(aimAngles(o, { x: -5, y: 0, z: 0 }).yaw).toBeCloseTo(Math.PI / 2);
    expect(aimAngles(o, { x: 0, y: 5, z: -5 }).pitch).toBeCloseTo(Math.PI / 4);
  });
});

describe('panelMs', () => {
  const text = 'RTT151 msJitter12.5 msLast rewind—Snapshots30.0 /s';

  it('reads a row in ms, or null for a dash or a missing row', () => {
    expect(panelMs(text, 'RTT')).toBe(151);
    expect(panelMs(text, 'Jitter')).toBe(12.5);
    expect(panelMs(text, 'Last rewind')).toBeNull();
    expect(panelMs(text, 'Interp delay')).toBeNull();
  });
});

describe('changes', () => {
  it('counts the changes of value', () => {
    expect(changes([])).toBe(0);
    expect(changes([1, 1, 1])).toBe(0);
    expect(changes([1, 2, 2, 1])).toBe(2);
  });
});

describe('dropSummary', () => {
  it('finds the drop, the banner and the rejoin after the network is back', () => {
    const s = dropSummary(
      [
        { t: 0, phase: 'joined', id: 3, banner: '' },
        { t: 900, phase: 'reconnecting', id: 3, banner: 'Reconnecting Attempt 1 of 8' },
        { t: 5200, phase: 'reconnecting', id: 3, banner: 'Reconnecting Attempt 4 of 8' },
        { t: 7400, phase: 'joined', id: 3, banner: '' },
      ],
      5000,
    );
    expect(s).toMatchObject({
      dropped: true,
      firstDropMs: 900,
      bannerText: 'Reconnecting Attempt 1 of 8',
      rejoinMs: 2400,
    });
    expect(s.final.id).toBe(3);
  });

  it('reports no drop when the link held', () => {
    const s = dropSummary([{ t: 0, phase: 'joined', id: 1, banner: '' }], 5000);
    expect(s).toMatchObject({ dropped: false, firstDropMs: null, rejoinMs: null });
  });
});

describe('earlyRtt', () => {
  const none = { n: 0, min: null, max: null };

  it('splits the readings at the last join pong and finds a stretch over the band', () => {
    const e = earlyRtt(
      [
        { t: 0, rtt: null, panel: null, left: 5, late: false },
        { t: 556, rtt: 525.3, panel: null, left: 4, late: true },
        { t: 606, rtt: 165.7, panel: Number.NaN, left: 3, late: false },
        { t: 656, rtt: 165.7, panel: 166, left: 1, late: false },
        { t: 706, rtt: 165.7, panel: 166, left: 0, late: false },
        { t: 956, rtt: 170.2, panel: 170, left: 0, late: false },
        { t: 2000, rtt: 172, panel: 172, left: 0, late: false },
        { t: 2050, rtt: 2400, panel: 2400, left: 0, late: false },
      ],
      { windowMs: 2000, hi: 270 },
    );
    expect(e).toEqual({
      readings: 7,
      firstMs: 556,
      first: 525.3,
      firstLate: true,
      joining: { n: 3, min: 165.7, max: 525.3 },
      joiningPanel: { n: 2, min: 166, max: 166 },
      high: { fromMs: 556, toMs: 606 },
      settledMs: 706,
      stats: { n: 3, min: 165.7, max: 172 },
      panel: { n: 2, min: 170, max: 172 },
    });
  });

  it('settles at the first known reading when the join pongs are not tracked', () => {
    const e = earlyRtt(
      [
        { t: 0, rtt: null, panel: null },
        { t: 200, rtt: 180, panel: null },
        { t: 500, rtt: 175, panel: 180 },
      ],
      { windowMs: 2000, hi: 270 },
    );
    expect(e).toMatchObject({
      firstMs: 200,
      firstLate: null,
      joining: none,
      high: null,
      settledMs: 200,
      stats: { n: 2, min: 175, max: 180 },
      panel: { n: 1, min: 180, max: 180 },
    });
  });

  it('knows nothing when no reading lands in the window', () => {
    expect(
      earlyRtt([{ t: 2500, rtt: 160, panel: 160, left: 0 }], { windowMs: 2000, hi: 270 }),
    ).toEqual({
      readings: 0,
      firstMs: null,
      first: null,
      firstLate: null,
      joining: none,
      joiningPanel: none,
      high: null,
      settledMs: null,
      stats: none,
      panel: none,
    });
  });
});

describe('tidy and table', () => {
  it('rounds numbers and turns non-finite ones into null', () => {
    expect(tidy({ a: 1.23456, b: [Number.NaN, 2], c: 'x' }, 2)).toEqual({
      a: 1.23,
      b: [null, 2],
      c: 'x',
    });
  });

  it('lists each case with its checks', () => {
    const out = table([
      {
        name: 'lag',
        ok: false,
        checks: [
          { name: 'rtt', ok: true, got: '151 ms' },
          { name: 'hit', ok: false, got: '0 hits' },
          { name: 'note', ok: null, got: 'info' },
        ],
      },
    ]);
    expect(out.split('\n')).toEqual([
      'FAIL  lag',
      '   ok   rtt        151 ms',
      '  FAIL  hit        0 hits',
      '        note       info',
    ]);
  });
});
