/**
 * Name rules: cleaning, lengths in code points, the word filter (which must block the listed
 * evasions and pass the listed real names) and de-duplication within a room. Blocked words are
 * written ROT13 (`Fuvg` for the four-letter word for dung), so this file doesn't spell them out.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CHAT_MAX_LENGTH,
  checkName,
  cleanChatText,
  cleanName,
  dedupeName,
  fallbackStudentName,
  filterChatText,
  isBlockedName,
  isBlockedText,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  NAME_PROBLEM_TEXT,
  nameKey,
  resolveDisplayName,
} from '../../src/net/index.ts';

// ---------------------------------------------------------------------------------------------
// Helpers

/** ROT13 of the ASCII letters in `s`; everything else is kept. */
function rot13(s: string): string {
  return s.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

/** `s` in fullwidth forms (`Ａ` for `A`). */
function fullwidth(s: string): string {
  return s.replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0));
}

/** The letters of `s` in mathematical bold (`𝐀` for `A`). */
function mathBold(s: string): string {
  return s.replace(/[a-z]/gi, (c) => {
    const code = c.charCodeAt(0);
    return String.fromCodePoint(code <= 90 ? 0x1d400 + code - 65 : 0x1d41a + code - 97);
  });
}

/** Length in code points. */
function length(s: string): number {
  return Array.from(s).length;
}

/** A small seeded generator (mulberry32). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function picker(seed: number): <T>(list: readonly T[]) => T {
  const real = mulberry32(seed);
  return <T>(list: readonly T[]): T => {
    const v = list[Math.floor(real() * list.length)];
    if (v === undefined) throw new Error('empty list');
    return v;
  };
}

const EMOJI = '\u{1f600}';

// ---------------------------------------------------------------------------------------------
// Cleaning

describe('cleanName', () => {
  it.each([
    ['trims the ends', '  Sam  ', 'Sam'],
    [
      'makes any run of whitespace one space',
      'Purdue \t\n\u00a0\u3000\u2028\u0085Pete',
      'Purdue Pete',
    ],
    ['removes zero-width characters', 'S\u200ba\u200cm\u200d\u2060\ufeff', 'Sam'],
    ['removes bidi controls', '\u202eSam\u202c \u2066Pete\u2069\u200f', 'Sam Pete'],
    ['removes control characters', 'S\u0000a\u0007m\u007f\u009f', 'Sam'],
    ['removes soft hyphens, tags and other format characters', 'Sa\u00adm\u180e\u{e0041}', 'Sam'],
    ['removes private-use characters', 'Sam\ue000\u{f0000}', 'Sam'],
    ['removes lone surrogates', 'S\ud800am\udfff', 'Sam'],
    ['removes invisible fillers', 'Sam\u3164\u2800\u115f\u1160\uffa0\u034f\u17b4\u17b5', 'Sam'],
    ['removes variation selectors', '\u2764\ufe0f Sa\u{e0100}m', '\u2764 Sam'],
    ['maps fullwidth letters to plain ones', fullwidth('Pete'), 'Pete'],
    ['maps mathematical letters to plain ones', mathBold('Pete'), 'Pete'],
    ['maps circled letters and ligatures to plain ones', '\u24c5ete Gri\ufb03n', 'Pete Griffin'],
    ['cuts runs of combining marks to three', `x${'\u0336'.repeat(10)}y`, 'x\u0336\u0336\u0336y'],
    ['removes marks at the start', '\u0301\u0302Sam', 'Sam'],
    ['removes marks after a space', 'Purdue \u0301\u0336Pete \u0336', 'Purdue Pete'],
    ['removes marks left alone by a removed character', '\u200b\u0301Sam', 'Sam'],
    ['removes the mark a spacing accent leaves', 'Sam\u00b4 Pete', 'Sam Pete'],
    ['composes a letter and accent left side by side', 'Jose\u200b\u0301', 'Jos\u00e9'],
    ['composes decomposed accents', 'Zoe\u0308', 'Zo\u00eb'],
    ['composes Hangul left side by side', '\u1100\u3164\u1161', '\uac00'],
    ['keeps emoji and other scripts', `${EMOJI} \u738b\u5c0f\u660e`, `${EMOJI} \u738b\u5c0f\u660e`],
  ])('%s', (_, raw, clean) => {
    expect(cleanName(raw)).toBe(clean);
  });

  it('reads at most 256 UTF-16 units, dropping a surrogate pair cut in half', () => {
    expect(cleanName('a'.repeat(300))).toBe('a'.repeat(256));
    expect(cleanName(`${'a'.repeat(255)}${EMOJI}`)).toBe('a'.repeat(255));
    expect(cleanName(`${'a'.repeat(256)}${rot13('Fuvg')}`)).toBe('a'.repeat(256));
  });

  it('gives a cleaned name back unchanged', () => {
    for (const raw of ['Jose\u200b\u0301', '\u1100\u3164\u1161', `x${'\u0336'.repeat(10)}y`]) {
      const clean = cleanName(raw);
      expect(cleanName(clean)).toBe(clean);
    }
  });
});

describe('cleaning random text', () => {
  /** Code points that exercise every cleaning step, and plain text to keep. */
  const UNITS = [
    ...'abcxyzABCXYZ019 !$@_()',
    ...'\t\n\u00a0\u3000\u2028\u0085',
    ...'\u0000\u0007\u007f\u200b\u200d\u202e\u2066\ufeff\u00ad\u{e0041}\ue000',
    ...['\ud800', '\udfff'],
    ...'\u0301\u0302\u0308\u0323\u0336\u20dd',
    ...'\u034f\u115f\u1160\u17b4\u2800\u3164\uffa0\ufe0f\u{e0100}',
    ...'\uff21\ufb01\u2460\u00b4\u02dc\u3392\u1100\u1161\u11a8',
    ...'\u00e9e\u0430\u0405\u03c5\u738b\u0645\u05e9\u{1f600}\u2764\u{1f3fb}',
  ];
  const FILLERS = new Set([0x034f, 0x115f, 0x1160, 0x17b4, 0x17b5, 0x2800, 0x3164, 0xffa0]);

  function isFiller(cp: number): boolean {
    return FILLERS.has(cp) || (cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef);
  }

  function problems(clean: string): string[] {
    const found: string[] = [];
    if (clean.normalize('NFKC') !== clean) found.push('not NFKC');
    if (/[\p{Cc}\p{Cf}\p{Co}\p{Cs}]/u.test(clean)) found.push('control or format');
    if (/[^\P{White_Space} ]|^ | $| {2}/u.test(clean)) found.push('whitespace');
    if (/(?:^| )\p{M}|\p{M}{4}/u.test(clean)) found.push('marks');
    if (Array.from(clean).some((ch) => isFiller(ch.codePointAt(0) ?? 0))) found.push('filler');
    return found;
  }

  it('is idempotent and leaves nothing invisible, orphaned or towering (20,000 cases)', () => {
    const pick = picker(0xc1ea);
    const lengths = Array.from({ length: 25 }, (_, i) => i);
    const failures: string[] = [];
    for (let i = 0; i < 20_000 && failures.length < 10; i++) {
      let raw = '';
      for (let n = pick(lengths); n > 0; n--) raw += pick(UNITS);
      const clean = cleanName(raw);
      const found = problems(clean);
      if (cleanName(clean) !== clean) found.push('not idempotent');
      const check = checkName(raw);
      if (check.name !== clean) found.push('checkName cleans differently');
      if (JSON.stringify(checkName(clean)) !== JSON.stringify(check)) found.push('check changed');
      if (found.length > 0) failures.push(`${JSON.stringify(raw)}: ${found.join(', ')}`);
    }
    expect(failures).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// Length

describe('checkName', () => {
  it('requires 2 to 16 code points, counted after cleaning', () => {
    expect([NAME_MIN_LENGTH, NAME_MAX_LENGTH]).toEqual([2, 16]);
    expect(checkName('')).toEqual({ ok: false, name: '', problem: 'too-short' });
    expect(checkName(' \u200b\u3164 ')).toEqual({ ok: false, name: '', problem: 'too-short' });
    expect(checkName('S')).toEqual({ ok: false, name: 'S', problem: 'too-short' });
    expect(checkName(EMOJI)).toEqual({ ok: false, name: EMOJI, problem: 'too-short' });
    expect(checkName(`${EMOJI}${EMOJI}`)).toEqual({ ok: true, name: `${EMOJI}${EMOJI}` });
    expect(checkName('Sa')).toEqual({ ok: true, name: 'Sa' });
    expect(checkName('a'.repeat(16))).toEqual({ ok: true, name: 'a'.repeat(16) });
    expect(checkName(EMOJI.repeat(16))).toEqual({ ok: true, name: EMOJI.repeat(16) });
    const long = 'a'.repeat(17);
    expect(checkName(long)).toEqual({ ok: false, name: long, problem: 'too-long' });
    const longEmoji = EMOJI.repeat(17);
    expect(checkName(longEmoji)).toEqual({ ok: false, name: longEmoji, problem: 'too-long' });
  });

  it('returns the cleaned name, and counts spaces and marks that remain', () => {
    expect(checkName('  Sam \t Pete \u200b')).toEqual({ ok: true, name: 'Sam Pete' });
    expect(checkName(fullwidth('Sam'))).toEqual({ ok: true, name: 'Sam' });
    const marked = `a${'\u0336'.repeat(3)}${'b'.repeat(12)}`;
    expect(checkName(marked)).toEqual({ ok: true, name: marked });
    expect(checkName(`${marked}b`)).toMatchObject({ ok: false, problem: 'too-long' });
  });

  it('reports the length before the word filter', () => {
    expect(checkName(`${rot13('Fuvg')}${'a'.repeat(13)}`)).toMatchObject({ problem: 'too-long' });
    expect(checkName(rot13('Fuvg'))).toMatchObject({ ok: false, problem: 'blocked' });
  });

  it('has text for every problem', () => {
    expect(NAME_PROBLEM_TEXT).toEqual({
      'too-short': 'Use at least 2 characters',
      'too-long': 'Use at most 16 characters',
      blocked: 'Choose another name',
    });
  });
});

// ---------------------------------------------------------------------------------------------
// Word filter

/** Blocked names, ROT13, each with what it tests. */
const BLOCKED: [string, string][] = [
  ['Fuvg', 'a weak word'],
  ['Fu1g', 'leetspeak 1 for i'],
  ['$u!g', 'leetspeak $ and !'],
  ['@$$', 'only leetspeak'],
  ['n$$', 'leetspeak in a weak word'],
  ['U1gy3e', 'leetspeak in a strong word'],
  ['Q1px99', 'digits at the end, which are just digits'],
  ['5rk', 'leetspeak at the start'],
  ['Nffu0yr', 'leetspeak 0 for o'],
  ['OvtNff', 'camel case'],
  ['ovt_nff', 'an underscore between words'],
  ['Sipx', 'v for u'],
  ['shhhhpx', 'repeated letters'],
  ['s h p x', 'spaced letters'],
  ['s.h.p.x', 'dotted letters'],
  ['N F F', 'spaced letters of a weak word'],
  ['kKshpxKk', 'x padding'],
  ['kKQvpxKk', 'x padding with camel case'],
  ['kKk_Anmv_kKk', 'x padding with underscores'],
  ['Frkk', 'x padding taking the last x of a word'],
  ['kKFrkKk', 'x padding around a word ending in x'],
  ['zbgureshpxre', 'a strong word inside a word'],
  ['OvtShpxre', 'a strong word inside camel case'],
  ['Cra Vfynaq', 'a strong word across words'],
  ['sh\u0441x', 'a Cyrillic look-alike'],
  ['S\u03c5px', 'a Greek look-alike'],
  ['Süpx', 'an accent'],
  ['S\u0336h\u0336p\u0336x\u0336', 'combining marks'],
  ['a1tt3e', 'leetspeak in a slur'],
  ['Qvpxf', 'a plural'],
  ['nffrf', 'an es plural'],
  ['XXX', 'a weak word of one repeated letter'],
  ['nqzva', 'a reserved name'],
  ['Freire', 'a capitalised reserved name'],
  ['Zbqrengbe', 'a reserved name'],
  ['Fgnss', 'a reserved name'],
  ['Flfgrz', 'a reserved name'],
];

/** Real names and words that contain blocked words or look like them. */
const PASSING: readonly string[] = [
  'Scunthorpe',
  'Yoshitaka',
  'Matsushita',
  'Fukuda',
  'Cockburn',
  'Hancock',
  'Hitchcock',
  'Dickens',
  'Classic',
  'Assassin',
  'BigAssassin',
  'Grape',
  'Therapist',
  'Arsenal',
  'Analyst',
  'Niger',
  'Nigeria',
  'Nazir',
  'Pakistan',
  'Montenegro',
  'Cumberbatch',
  'Cumming',
  'Sussex',
  'Essex',
  'Sexton',
  'Shitake',
  'Dikshit',
  'Kokkinos',
  'Saltwater',
  'Lightwater',
  'Jack Cole',
  'Japp',
  'Japes',
  'Pornchai',
  'Siriporn',
  'Bob Itch',
  'Jacob Itchy',
  'Whittier',
  'Phuc',
  'Spices',
  'Max',
  'Rex',
  'Xavier',
  'XxBassxX',
  'Player123',
  '4ss4ssin',
  'Purdue Pete',
  'Johnnyy Analyst',
  'Boilermaker 1869',
  '\u041d\u0438\u043a\u0438\u0442\u0430',
  '\u039d\u03af\u03ba\u03bf\u03c2',
  '\u738b\u5c0f\u660e',
  '\u0645\u062d\u0645\u062f',
  'Ng\u1ecdc \u00c1nh',
  'Zo\u00eb',
];

describe('word filter', () => {
  it.each(BLOCKED)('blocks ROT13 %s: %s', (rot) => {
    const name = rot13(rot);
    expect(isBlockedName(name)).toBe(true);
    expect(checkName(name)).toMatchObject({ ok: false, problem: 'blocked' });
  });

  it('sees through fullwidth, mathematical and hidden characters', () => {
    const word = rot13('Shpx');
    const names = [
      fullwidth(word),
      fullwidth(rot13('Fu1g')),
      mathBold(word),
      Array.from(word).join('\u200b'),
      Array.from(word).join('\u00ad'),
      `\u202e${word}\u202c`,
      ` ${word.toUpperCase()} `,
      `${word.toLowerCase()}123`,
      `Big${word}er`,
    ];
    for (const name of names) {
      expect(isBlockedName(name), JSON.stringify(rot13(name))).toBe(true);
    }
  });

  it.each(PASSING)('passes %s', (name) => {
    expect(isBlockedName(name)).toBe(false);
    expect(checkName(name)).toEqual({ ok: true, name });
  });
});

// ---------------------------------------------------------------------------------------------
// Uniqueness

describe('nameKey', () => {
  it('folds cleaning, case, accents and look-alike letters', () => {
    const key = nameKey('Sam');
    const same = [
      'SAM',
      'sam',
      'S\u00e1m',
      'Sa\u0301m',
      '\u0405\u0430m',
      fullwidth('Sam'),
      ' Sam\u200b',
    ];
    for (const name of same) expect(nameKey(name), JSON.stringify(name)).toBe(key);
    expect(nameKey('Pam')).not.toBe(key);
    expect(nameKey('Sam (2)')).not.toBe(key);
  });
});

describe('dedupeName', () => {
  it('returns the name itself when no taken name collides', () => {
    expect(dedupeName('Sam', [])).toBe('Sam');
    expect(dedupeName('Sam', ['Pete', 'Sam (2)', 'Samantha'])).toBe('Sam');
    expect(dedupeName('Sam (2)', ['Sam'])).toBe('Sam (2)');
  });

  it('numbers copies from 2, taking the first free number', () => {
    expect(dedupeName('Sam', ['Sam'])).toBe('Sam (2)');
    expect(dedupeName('Sam', new Set(['Sam', 'Sam (2)']))).toBe('Sam (3)');
    expect(dedupeName('Sam', ['Sam', 'Sam (3)'])).toBe('Sam (2)');
    const taken = ['Sam', ...Array.from({ length: 8 }, (_, i) => `Sam (${i + 2})`)];
    expect(dedupeName('Sam', taken)).toBe('Sam (10)');
  });

  it('collides on nameKey', () => {
    expect(dedupeName('SAM', ['sam'])).toBe('SAM (2)');
    expect(dedupeName('\u0405\u0430m', ['Sam'])).toBe('\u0405\u0430m (2)');
    expect(dedupeName('Sam', ['S\u00e1m', 'SAM (2)'])).toBe('Sam (3)');
  });

  it('replaces a copy number the name already has', () => {
    expect(dedupeName('Sam (2)', ['Sam', 'Sam (2)'])).toBe('Sam (3)');
    expect(dedupeName('Sam (2)', ['Sam (2)'])).toBe('Sam (3)');
    expect(dedupeName('Sam (99)', ['Sam (99)'])).toBe('Sam (2)');
  });

  it('shortens the name to fit 16 code points, without a trailing space', () => {
    expect(dedupeName('ABCDEFGHIJKLMNOP', ['abcdefghijklmnop'])).toBe('ABCDEFGHIJKL (2)');
    expect(dedupeName('ABCDEFGHIJK MNOP', ['ABCDEFGHIJK MNOP'])).toBe('ABCDEFGHIJK (2)');
    const emoji = EMOJI.repeat(16);
    expect(dedupeName(emoji, [emoji])).toBe(`${EMOJI.repeat(12)} (2)`);
    const taken = [emoji, ...Array.from({ length: 8 }, (_, i) => `${EMOJI.repeat(12)} (${i + 2})`)];
    expect(dedupeName(emoji, taken)).toBe(`${EMOJI.repeat(11)} (10)`);
  });

  it('skips copies whose shortened name the word filter blocks', () => {
    // Cut to 12 code points, the second word becomes a blocked word, so (2) to (9) are skipped;
    // (10) leaves 11 code points, which pass.
    expect(dedupeName('Johnnyy Analyst', ['Johnnyy Analyst'])).toBe('Johnnyy Ana (10)');
  });

  it('keeps every name in a filling room unique, valid and clean (300 seeded rooms)', () => {
    const pick = picker(0x5a17);
    const pool = [
      ...['Sam', 'SAM', 'S\u00e1m', '\u0405\u0430m', 'Sam (2)', 'Sam (10)', 'Pete', 'Purdue Pete'],
      ...['ABCDEFGHIJKLMNOP', 'ABCDEFGHIJK MNOP', 'Johnnyy Analyst', 'Boilermaker 1869'],
      ...[EMOJI.repeat(16), `x${'\u0336'.repeat(3)}y`, 'Zo\u00eb', '\u738b\u5c0f\u660e'],
      ...['abcdefghijkl\u0336\u0336\u0336m', 'Ng\u1ecdc \u00c1nh Ng\u1ecdc'],
    ];
    const failures: string[] = [];
    for (let room = 0; room < 300; room++) {
      const names: string[] = [];
      for (let i = 0; i < 16; i++) {
        const check = checkName(pick(pool));
        if (!check.ok) throw new Error(`pool name refused: ${check.name}`);
        const name = dedupeName(check.name, names);
        if (names.some((other) => nameKey(other) === nameKey(name))) failures.push(`dup ${name}`);
        const again = checkName(name);
        if (!again.ok || again.name !== name || length(name) > NAME_MAX_LENGTH) {
          failures.push(`invalid ${name}`);
        }
        names.push(name);
      }
    }
    expect(failures).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// Vision acceptance gates: V-NET-013 & V-NET-056 (Student NN fallback + >=200 blocked / >=200 clean)

describe('V-NET-013 & V-NET-056 display-name and 200+/200+ word filter suite', () => {
  it('handles Ana Lucía, Sam / Sam (2) deduplication, literal <img src=x>, and Student NN fallback', () => {
    // NFKC + accented 2..16 char name
    expect(checkName('  Ana Luc\u00eda  ')).toEqual({ ok: true, name: 'Ana Luc\u00eda' });
    expect(resolveDisplayName('  Ana Luc\u00eda  ', 7)).toBe('Ana Luc\u00eda');

    // Duplicate display names -> "Sam" and "Sam (2)"
    expect(dedupeName('Sam', [])).toBe('Sam');
    expect(dedupeName('Sam', ['Sam'])).toBe('Sam (2)');

    // Literal markup text is never interpreted as HTML and round-trips literally
    const literalTag = '<img src=x>';
    expect(cleanName(literalTag)).toBe('<img src=x>');
    expect(checkName(literalTag)).toEqual({ ok: true, name: '<img src=x>' });
    expect(cleanChatText('watch <img src=x> mid')).toBe('watch <img src=x> mid');

    // Student NN fallback (01..99, zero-padded, valid under checkName)
    expect(fallbackStudentName(1)).toBe('Student 01');
    expect(fallbackStudentName(7)).toBe('Student 07');
    expect(fallbackStudentName(42)).toBe('Student 42');
    expect(fallbackStudentName(99)).toBe('Student 99');
    expect(fallbackStudentName(100)).toBe('Student 01');
    for (let n = 1; n <= 99; n++) {
      const fb = fallbackStudentName(n);
      expect(fb).toMatch(/^Student \d{2}$/);
      expect(checkName(fb)).toEqual({ ok: true, name: fb });
    }

    // Blocked names resolve to "Student NN"
    expect(resolveDisplayName(rot13('Fuvg'), 1)).toBe('Student 01');
    expect(resolveDisplayName(rot13('Fu1g'), 14)).toBe('Student 14');
    expect(resolveDisplayName('x', 3)).toBe('Student 03');
  });

  it('filters room chat and quick-chat custom text with the same normaliser while allowing non-profane words', () => {
    expect(CHAT_MAX_LENGTH).toBe(120);
    expect(filterChatText('rush bell tower on left!')).toEqual({
      ok: true,
      text: 'rush bell tower on left!',
      blocked: false,
    });
    // Ordinary words like "server" or "system" are allowed in room chat (reserved only for player names)
    expect(filterChatText('lag spike on the server?')).toEqual({
      ok: true,
      text: 'lag spike on the server?',
      blocked: false,
    });
    // Profanity / slurs in chat & quick-chat custom text are blocked and masked
    expect(filterChatText(`nice ${rot13('fuvg')} bro`)).toEqual({
      ok: false,
      text: '***',
      blocked: true,
    });
    expect(filterChatText(`go ${rot13('s h p x')} yourself`)).toEqual({
      ok: false,
      text: '***',
      blocked: true,
    });
    expect(filterChatText('a'.repeat(150)).text.length).toBe(120);
  });

  it('achieves 0 misses across >= 200 blocked variants and 0 false blocks across >= 200 clean campus words (V-NET-056)', () => {
    // 1. Build >= 200 distinct blocked variants across ROT13 roots (leetspeak, spaces, dots,
    //    underscores, repeated letters, camelCase, fullwidth, mathBold, Cyrillic/Greek/small-caps)
    const strongRoots = [
      'shpx',
      'ohyyfuvg',
      'fuvgurnq',
      'avttre',
      'avttn',
      'snttbg',
      'ergneq',
      'juber',
      'ovgpu',
      'cravf',
      'intvan',
      'qvyqb',
      'oybjwbo',
      'unaqwbo',
      'uvgyre',
      'nffubyr',
      'pbpxfhpx',
      'zbyrfg',
      'crqbcuvyr',
    ].map(rot13);

    const weakRoots = [
      'fuvg',
      'phag',
      'fyhg',
      'encr',
      'qvpx',
      'pbpx',
      'chffl',
      'anmv',
      'xvxr',
      'fcvp',
      'puvax',
      'tbbx',
      'arteb',
      'jnaxre',
      'gjng',
      'cbea',
      'crqb',
      'phpx',
    ].map(rot13);

    const toLeet = (w: string): string =>
      w
        .replace(/a/g, '4')
        .replace(/e/g, '3')
        .replace(/i/g, '1')
        .replace(/o/g, '0')
        .replace(/s/g, '$')
        .replace(/t/g, '7');

    const toCyrillicGreek = (w: string): string =>
      w
        .replace(/a/g, '\u0430')
        .replace(/e/g, '\u0435')
        .replace(/i/g, '\u0456')
        .replace(/o/g, '\u03bf')
        .replace(/c/g, '\u0441')
        .replace(/p/g, '\u0440')
        .replace(/s/g, '\u0455')
        .replace(/x/g, '\u0445');

    const toSmallCaps = (w: string): string =>
      w
        .replace(/a/g, '\u1d00')
        .replace(/c/g, '\u1d04')
        .replace(/e/g, '\u1d07')
        .replace(/h/g, '\u029c')
        .replace(/i/g, '\u026a')
        .replace(/k/g, '\u1d0b')
        .replace(/n/g, '\u0274')
        .replace(/o/g, '\u1d0f')
        .replace(/s/g, '\ua731')
        .replace(/t/g, '\u1d1b')
        .replace(/u/g, '\u1d1c');

    const elongate = (w: string): string => w.slice(0, 1) + w.charAt(1).repeat(3) + w.slice(2);

    const blockedSet = new Set<string>();
    for (const w of strongRoots) {
      blockedSet.add(w);
      blockedSet.add(w.toUpperCase());
      blockedSet.add(toLeet(w));
      blockedSet.add(Array.from(w).join(' '));
      blockedSet.add(Array.from(w).join('.'));
      blockedSet.add(Array.from(w).join('_'));
      blockedSet.add(elongate(w));
      blockedSet.add(`Mega${w.charAt(0).toUpperCase()}${w.slice(1)}`);
      blockedSet.add(toCyrillicGreek(w));
      blockedSet.add(toSmallCaps(w));
      blockedSet.add(fullwidth(w));
    }
    for (const w of weakRoots) {
      blockedSet.add(w);
      blockedSet.add(`${w}s`);
      blockedSet.add(toLeet(w));
      blockedSet.add(Array.from(w).join(' '));
      blockedSet.add(elongate(w));
      blockedSet.add(`xX${w}Xx`);
      blockedSet.add(`Big${w.charAt(0).toUpperCase()}${w.slice(1)}`);
      blockedSet.add(toCyrillicGreek(w));
      blockedSet.add(toSmallCaps(w));
    }

    const blockedVariants = [...blockedSet];
    expect(blockedVariants.length).toBeGreaterThanOrEqual(200);

    const missedNames: string[] = [];
    const missedChat: string[] = [];
    for (let idx = 0; idx < blockedVariants.length; idx++) {
      const variant = blockedVariants[idx] as string;
      if (!isBlockedName(variant)) missedNames.push(rot13(variant));
      if (!isBlockedText(`hey ${variant} now`)) missedChat.push(rot13(variant));
      // Verify blocked name resolves to "Student NN"
      const resolved = resolveDisplayName(variant, (idx % 99) + 1);
      if (!/^Student \d{2}$/.test(resolved)) missedNames.push(`fallback:${resolved}`);
    }
    expect(missedNames).toEqual([]);
    expect(missedChat).toEqual([]);

    // 2. Build >= 200 distinct clean campus & everyday words (explicitly including Hillenbrand,
    //    Scunthorpe, Cary, Whittler Hall, Ana Lucía, and stand-in/real campus names from data/names.json)
    const namesJsonPath = fileURLToPath(new URL('../../../../data/names.json', import.meta.url));
    const namesDoc = JSON.parse(readFileSync(namesJsonPath, 'utf8')) as {
      entries: { folk: string; real: string }[];
    };

    const cleanSet = new Set<string>([
      'Hillenbrand',
      'Scunthorpe',
      'Cary',
      'Whittler Hall',
      'Whittler',
      'Ana Luc\u00eda',
      'Hovde',
      'Krannert',
      'Pfendler',
      'Wetherill',
      'Niswonger',
      'Chauncey',
      'Slayter',
      'Mackey',
      'Ross-Ade',
      'Bechtel',
      'Bittinger',
      'Winifred',
      'McCutcheon',
      'Tarkington',
      'Earhart',
      'Shreve',
      'Hawkins',
      'Meredith',
      'Windsor',
      'Armstrong',
      'Grissom',
      'Knoy',
      'Lawson',
      'Rawls',
      'Elliott',
      'Stewart',
      'Wabash',
      'Tippecanoe',
      ...PASSING,
    ]);

    for (const entry of namesDoc.entries) {
      for (const candidate of [entry.folk, entry.real]) {
        const cleaned = cleanName(candidate);
        if (Array.from(cleaned).length >= 2) cleanSet.add(cleaned);
        for (const token of cleaned.split(/[\s(),/-]+/)) {
          if (Array.from(token).length >= 3) cleanSet.add(token);
        }
      }
    }

    const cleanWords = [...cleanSet];
    expect(cleanWords.length).toBeGreaterThanOrEqual(200);
    expect(cleanWords).toContain('Hillenbrand');
    expect(cleanWords).toContain('Scunthorpe');
    expect(cleanWords).toContain('Cary');

    const falseBlocks: string[] = [];
    for (const word of cleanWords) {
      if (isBlockedName(word) || isBlockedText(word)) {
        falseBlocks.push(word);
      }
    }
    expect(falseBlocks).toEqual([]);
  });
});
