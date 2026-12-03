/**
 * Player name rules, shared by the server, which enforces them, and the lobby, which shows the
 * problem before joining.
 *
 * `checkName` cleans a raw name, then requires 2–16 characters (code points, after cleaning) and
 * runs the word filter. The server then makes the name unique in its room with `dedupeName`:
 * `Sam`, `Sam (2)`, `Sam (3)`. Names reach the DOM only through `textContent`.
 *
 * Cleaning (`cleanName`):
 * - Unicode NFKC, so fullwidth, circled and mathematical letters become plain ones;
 * - every kind of whitespace becomes a space;
 * - control, format (zero-width, bidi, tag), private-use and lone surrogate characters are
 *   removed, and so are invisible fillers that Unicode counts as letters or marks (Hangul
 *   fillers, the braille blank, variation selectors and the like);
 * - combining marks with nothing to combine with are removed, and runs of marks are cut to three,
 *   so text can't tower over the event feed;
 * - runs of spaces become one, and the ends are trimmed.
 *
 * The word filter (`isBlockedName`) folds case, accents, look-alike Cyrillic and Greek letters
 * and leetspeak (`5h1t`, `@$$`), and sees through spacing (`f u c k`) and camel case (`BigAss`).
 * Strong words are blocked anywhere, even inside a word; weak words only as a whole word, so
 * names like Scunthorpe, Dickens and Cockburn pass. No list is complete: extend them as names
 * slip through.
 */

/** Fewest characters (code points) in a name, after cleaning. */
export const NAME_MIN_LENGTH = 2;
/** Most characters (code points) in a name, after cleaning. */
export const NAME_MAX_LENGTH = 16;

export type NameProblem = 'too-short' | 'too-long' | 'blocked';

/** The result of `checkName`: always the cleaned name, and on failure why it was refused. */
export type NameCheck =
  | { readonly ok: true; readonly name: string }
  | { readonly ok: false; readonly name: string; readonly problem: NameProblem };

/** What the lobby shows for each problem. */
export const NAME_PROBLEM_TEXT: Readonly<Record<NameProblem, string>> = {
  'too-short': `Use at least ${NAME_MIN_LENGTH} characters`,
  'too-long': `Use at most ${NAME_MAX_LENGTH} characters`,
  blocked: 'Choose another name',
};

// ---------------------------------------------------------------------------------------------
// Cleaning

/** Input beyond this many UTF-16 units is dropped before cleaning, to bound the work. */
const MAX_INPUT_LENGTH = 256;

const WHITESPACE = /\p{White_Space}/gu;
/** Control, format (zero-width, bidi, tags), private-use and lone surrogate code points. */
const CONTROL = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}]/gu;
/**
 * Invisible characters that Unicode counts as marks, letters or symbols: the combining grapheme
 * joiner, Hangul fillers, Khmer inherent vowels, the braille blank, the halfwidth Hangul filler
 * and the variation selectors (tested by code point: a regex class can't hold combining marks).
 */
const FILLERS: ReadonlySet<number> = new Set([
  0x034f, 0x115f, 0x1160, 0x17b4, 0x17b5, 0x2800, 0x3164, 0xffa0,
]);
/** Combining marks at the start or after a space: nothing to combine with. */
const ORPHAN_MARKS = /(^| )\p{M}+/gu;
/** A fourth and later combining mark in a row. */
const MARK_RUNS = /(\p{M}{3})\p{M}+/gu;
const SPACES = / {2,}/g;

function isFiller(cp: number): boolean {
  return FILLERS.has(cp) || (cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef);
}

function removeFillers(s: string): string {
  let out = '';
  for (const ch of s) {
    if (!isFiller(ch.codePointAt(0) ?? 0)) out += ch;
  }
  return out;
}

/**
 * `raw` cleaned as described above. The result may still be too short, too long or blocked.
 * Cleaning it again changes nothing (for results up to 256 units, which every valid name is), so
 * the lobby may send the raw name or the cleaned one.
 */
export function cleanName(raw: string): string {
  const visible = removeFillers(
    raw.slice(0, MAX_INPUT_LENGTH).normalize('NFKC').replace(WHITESPACE, ' ').replace(CONTROL, ''),
  );
  const tidy = visible.replace(ORPHAN_MARKS, '$1').replace(MARK_RUNS, '$1').replace(SPACES, ' ');
  // Removing a character can leave a letter beside its accent: compose them, as NFKC would.
  return tidy.trim().normalize('NFC');
}

/** Cleans `raw` and checks the result's length and the word filter. */
export function checkName(raw: string): NameCheck {
  const name = cleanName(raw);
  const length = Array.from(name).length;
  if (length < NAME_MIN_LENGTH) return { ok: false, name, problem: 'too-short' };
  if (length > NAME_MAX_LENGTH) return { ok: false, name, problem: 'too-long' };
  if (isBlockedName(name)) return { ok: false, name, problem: 'blocked' };
  return { ok: true, name };
}

// ---------------------------------------------------------------------------------------------
// Folding

/** Builds a map from space-separated two-character `from to` pairs. */
function pairMap(pairs: string): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  for (const pair of pairs.split(' ')) map.set(pair.charAt(0), pair.charAt(1));
  return map;
}

/**
 * Look-alike letters and the Latin letter each stands for: Cyrillic а в е к м н о п р с т у х ь
 * ѕ і ј ԁ ԛ ԝ, Greek α β γ ε η ι κ μ ν ο ρ τ υ χ ω ς, Latin letters that NFKD leaves whole
 * (ı ɡ ø đ ł ħ ƒ), and v for u. Written as escapes, so the source is unambiguous.
 */
const LOOKALIKES = pairMap(
  [
    '\u0430a \u0432b \u0435e \u043ak \u043cm \u043dh \u043eo \u043fn \u0440p \u0441c',
    '\u0442t \u0443y \u0445x \u044cb \u0455s \u0456i \u0458j \u0501d \u051bq \u051dw',
    '\u03b1a \u03b2b \u03b3y \u03b5e \u03b7n \u03b9i \u03bak \u03bcu \u03bdu \u03bfo',
    '\u03c1p \u03c4t \u03c5u \u03c7x \u03c9w \u03c2s',
    '\u0131i \u0261g \u00f8o \u0111d \u0142l \u0127h \u0192f vu',
  ].join(' '),
);

/** Leetspeak, in two readings: `1`, `!` and `|` are i in one and l in the other. */
const LEET = '0o 3e 4a @a 5s $s 7t +t 8b 9g 6g';
const LEET_I = pairMap(`${LEET} 1i !i |i`);
const LEET_L = pairMap(`${LEET} 1l !l |l`);
/** Leetspeak characters at either end of a word, as in `Dick99`, where they are just digits. */
const LEET_AT_EDGES = /(?<![a-z])[0-9!|@$+]+|[0-9!|@$+]+(?![a-z])/g;

const MARKS = /\p{M}/gu;
const CAMEL_CASE = /(\p{Ll})(\p{Lu})/gu;
const NOT_LETTERS = /[^a-z]+/;
const X_AT_EDGES = /^x+|x+$/g;

function mapChars(s: string, map: ReadonlyMap<string, string>): string {
  let out = '';
  for (const ch of s) out += map.get(ch) ?? ch;
  return out;
}

/** Lowercase, without accents, with look-alike letters replaced by Latin ones. */
function fold(s: string): string {
  const plain = s.normalize('NFKD').toLowerCase().replace(MARKS, '').replaceAll('ß', 'ss');
  return mapChars(plain, LOOKALIKES);
}

/** The runs of a–z in `s`, with runs of single letters joined (`f u c k` → `fuck`). */
function words(s: string): string[] {
  const out: string[] = [];
  let letters = '';
  for (const part of s.split(NOT_LETTERS)) {
    if (part.length === 1) {
      letters += part;
    } else if (part.length > 1) {
      if (letters.length > 0) out.push(letters);
      letters = '';
      out.push(part);
    }
  }
  if (letters.length > 0) out.push(letters);
  return out;
}

/** Every way the filter reads a cleaned name, each as a list of words. */
function readings(name: string): string[][] {
  const out: string[][] = [];
  for (const source of [name, name.replace(CAMEL_CASE, '$1 $2')]) {
    const folded = fold(source);
    const inner = folded.replace(LEET_AT_EDGES, ' ');
    out.push(
      words(folded),
      words(mapChars(folded, LEET_I)),
      words(mapChars(folded, LEET_L)),
      words(mapChars(inner, LEET_I)),
      words(mapChars(inner, LEET_L)),
    );
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Word filter

function rot13(s: string): string {
  return s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97));
}

// The word lists are stored ROT13 (`n` for `a`, `o` for `b`, …), so the source doesn't spell the
// words out. To add a word, append its ROT13 to the right list and add a test.

/** Blocked anywhere, even inside a word or across words, with letters repeated or not. */
const STRONG_WORDS =
  'shpx ohyyfuvg fuvgurnq avttre avttn snttbg ergneq juber ovgpu cravf intvan qvyqb oybjwbo ' +
  'unaqwbo wvmm uvgyre jrgonpx genaal nffubyr pbpxfhpx zbyrfg crqbcuvyr';
/** Blocked only as a whole word, alone or with a plural s or es: they hide in real names. */
const WEAK_WORDS =
  'nff nefr fuvg fuvggl phag snt fyhg encr encvfg qvpx pbpx chffl nany nahf anmv xvxr fcvp ' +
  'puvax tbbx pbba cnxv arteb phz jnax jnaxre gvgf frk xlf xxx urvy shx avt wnc ubzb gneq ' +
  'gjng cbea crqb cnrqb phpx nqzva freire flfgrz zbqrengbe fgnss';

function wordList(rot: string): string[] {
  return rot13(rot).split(' ').map(fold);
}

const STRONG_PATTERNS = wordList(STRONG_WORDS).map((word) => word.replace(/./g, '$&+'));
/** A strong word anywhere in one word. */
const STRONG = new RegExp(STRONG_PATTERNS.join('|'));
/** A strong word starting at the start of a word and running on into the next ones. */
const STRONG_START = new RegExp(`^(?:${STRONG_PATTERNS.join('|')})`);
/** A whole weak word, alone or plural. */
const WEAK = new RegExp(`^(?:${wordList(WEAK_WORDS).map(plural).join('|')})$`);

/** `word` with an optional plural ending: `es` after s, x, z, ch and sh, `s` otherwise. */
function plural(word: string): string {
  return /(?:[sxz]|[cs]h)$/.test(word) ? `${word}(?:es)?` : `${word}s?`;
}

/** Whether one word, or the word without x padding (`xXwordXx`), is a blocked word. */
function blockedWord(word: string): boolean {
  if (STRONG.test(word) || WEAK.test(word)) return true;
  const bare = word.replace(X_AT_EDGES, '');
  // The padding may have taken the word's own last x.
  return WEAK.test(bare) || (word.endsWith('x') && WEAK.test(`${bare}x`));
}

function blockedWords(list: readonly string[]): boolean {
  for (let i = 0; i < list.length; i++) {
    if (blockedWord(list[i] as string)) return true;
    if (i + 1 < list.length && STRONG_START.test(list.slice(i).join(''))) return true;
  }
  return false;
}

/** Whether the word filter refuses `name`. Cleans it first, so a raw name works too. */
export function isBlockedName(name: string): boolean {
  for (const list of readings(cleanName(name))) {
    if (blockedWords(list)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
// Uniqueness

/** ` (n)` at the end of a name, as `dedupeName` adds it. */
const COPY_SUFFIX = /^(.+) \(\d{1,3}\)$/u;

/**
 * The key two names collide on in a room: cleaned, case, accents and look-alike letters folded,
 * so `Sam`, `SAM`, `Sám` and a Cyrillic `Ѕаm` are one name.
 */
export function nameKey(name: string): string {
  return fold(cleanName(name));
}

function truncate(s: string, length: number): string {
  const chars = Array.from(s);
  return chars.length <= length ? s : chars.slice(0, Math.max(0, length)).join('');
}

/**
 * `name` (cleaned and checked) made unique among `taken` (the other players' names in the room):
 * unchanged if no taken name has its `nameKey`, otherwise the first free `name (2)`, `name (3)`,
 * …, replacing any such suffix `name` already has and shortening it to fit 16 characters.
 * Shortening can cut a word down to a blocked one, so candidates the word filter blocks are
 * skipped; later ones have longer suffixes and shorter stems.
 */
export function dedupeName(name: string, taken: Iterable<string>): string {
  const keys = new Set<string>();
  for (const other of taken) keys.add(nameKey(other));
  if (!keys.has(nameKey(name))) return name;
  const base = COPY_SUFFIX.exec(name)?.[1] ?? name;
  for (let n = 2; ; n++) {
    const suffix = ` (${n})`;
    const candidate = `${truncate(base, NAME_MAX_LENGTH - suffix.length).trimEnd()}${suffix}`;
    if (!keys.has(nameKey(candidate)) && !isBlockedName(candidate)) return candidate;
  }
}
