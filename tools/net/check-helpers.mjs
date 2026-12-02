/**
 * Pure helpers for browser-checks.mjs: the hostile names, correction statistics, the aim angles,
 * reading the net panel's text, judging displayed names, summarising a drop and formatting the
 * pass/fail table. No I/O.
 */
import { max, percentile } from './perf-stats.mjs';

/**
 * A name a person could type that the shared name rules must refuse: markup with an attack
 * handler, a right-to-left override, a zero-width joiner, zero-width spaces and a 40-character
 * run. It is 73 UTF-16 units, over the hello's raw limit (64) as well as the 16-character rule.
 */
export const LONG_HOSTILE = `<img src=x onerror=alert(1)>\u202E\u200D\u200B\u200B${'W'.repeat(40)}`;
/**
 * A hostile name that cleans to 16 characters, so it is seated: markup, a right-to-left override
 * in front, a zero-width joiner and two zero-width spaces in the middle. Cleaned: `<img src=x>WWWWW`.
 */
export const SHORT_HOSTILE = '\u202E<img src=x>\u200D\u200B\u200BWWWWW';
/**
 * Another seated one, cleaned `<svg/onload=f()>`: parsed as markup it would call the page's f()
 * (browser-checks defines f to open a dialog), so a name used as markup shows up as a dialog.
 */
export const SVG_HOSTILE = '\u202E<svg/onl\u200Doad=\u200B\u200Bf()>';
/**
 * Within the hello's raw limit (52 units) but 48 characters once cleaned: the server's name
 * rules, not the hello's shape check, must refuse it.
 */
export const MID_HOSTILE = `<img src=x onerror=alert(1)>\u202E\u200D\u200B\u200B${'W'.repeat(20)}`;

/** p50, p99 and max of `xs` (NaN for none), with the count. */
export function spread(xs) {
  return { n: xs.length, p50: percentile(xs, 50), p99: percentile(xs, 99), max: max(xs) };
}

/** The format characters (bidi controls, zero-width characters, …) in `text`, as `U+XXXX`. */
export function hiddenChars(text) {
  const found = new Set();
  for (const ch of String(text)) {
    if (/\p{Cf}/u.test(ch)) {
      found.add(`U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`);
    }
  }
  return [...found];
}

/**
 * Whether a displayed text shows `name` as plain text: it contains the name (or the name in
 * capitals, as the feed shows it) and no format characters. `exact`: the text is just the name.
 */
export function nameShown(text, name) {
  const t = String(text ?? '').trim();
  const upper = name.toUpperCase();
  const hidden = hiddenChars(t);
  const has = t.includes(name) || t.includes(upper);
  return { ok: has && hidden.length === 0, exact: t === name || t === upper, hidden };
}

/**
 * Sorts displayed texts by name and surface. `texts`: `{ text, where }`, where `where` names the
 * surface ('plate', 'board', 'feed', …); `names`: the cleaned names, each with a `marker`, a
 * regex (no g flag) that finds a copy of the name once format characters are taken out, so a
 * mangled copy is found too. Per name: the surfaces showing it as plain text, with the number of
 * copies, and the copies that are not plain text.
 *
 * @param {{ text: string, where: string }[]} texts
 * @param {{ name: string, marker: RegExp }[]} names
 */
export function nameCopies(texts, names) {
  return names.map(({ name, marker }) => {
    const shown = {};
    const bad = [];
    for (const { text, where } of texts) {
      if (!marker.test(String(text).replace(/\p{Cf}/gu, ''))) continue;
      const r = nameShown(text, name);
      if (r.ok) shown[where] = (shown[where] ?? 0) + 1;
      else bad.push({ where, text, hidden: r.hidden });
    }
    return { name, shown, bad };
  });
}

/**
 * The view angles (the game's: yaw 0 looks along -z, positive pitch looks up) from an eye at
 * `from` to the point `to`. Self-contained, so pages can run its source.
 */
export function aimAngles(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const h = Math.hypot(dx, dz);
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, h), dist: Math.hypot(h, dy) };
}

/** A row value of the net panel (its text), in ms: a number, or null when it shows a dash. */
export function panelMs(text, label) {
  const at = String(text).indexOf(label);
  if (at < 0) return null;
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*ms/.exec(String(text).slice(at + label.length));
  return m ? Number(m[1]) : null;
}

/** The number of times a series changes value. */
export function changes(xs) {
  let n = 0;
  for (let i = 1; i < xs.length; i++) if (xs[i] !== xs[i - 1]) n++;
  return n;
}

/**
 * What a tab went through around a network cut, from samples `{ t, phase, id, banner }` (t in ms
 * from the cut; `banner`: the reconnect banner's text, or '' while hidden), with the network back
 * at `restoreAt` ms: whether the link dropped (online.js went to 'reconnecting' or the banner
 * showed), the banner's text, and when the tab was seated again after the network came back.
 */
export function dropSummary(samples, restoreAt) {
  let dropped = false;
  let firstDropMs = null;
  let bannerText = '';
  let rejoinMs = null;
  for (const s of samples) {
    const down = s.phase === 'reconnecting' || Boolean(s.banner);
    if (down && !dropped) {
      dropped = true;
      firstDropMs = s.t;
    }
    if (s.banner && !bannerText) bannerText = s.banner;
    if (dropped && rejoinMs === null && s.t >= restoreAt && s.phase === 'joined' && !s.banner) {
      rejoinMs = s.t - restoreAt;
    }
  }
  const last = samples.at(-1) ?? null;
  return { dropped, firstDropMs, bannerText, rejoinMs, final: last };
}

/**
 * The round trip a tab showed in its first `o.windowMs` after joining, from readings
 * `{ t, rtt, panel, left, late }`:
 * - t: ms after joining;
 * - rtt: NetStats' rttMs; panel: the net panel's RTT, ms. Either is null (or NaN) while unknown,
 *   closed or a dash;
 * - left: the join pongs still due; late: rttMs holds a pong handled late (ServerClock's
 *   joinPongsLeft and rttSeedLate; null when unknown).
 *
 * While join pongs are due, rttMs is the lowest of those in so far, so one held up by a
 * main-thread stall shows until the next arrives. The summary gives:
 * - the first rtt known, when, and whether it was late;
 * - the readings while join pongs were due: rtt's, and the panel's up to one refresh
 *   (`o.refreshMs`, 250) after the last came in;
 * - `high`: the first stretch with rtt over `o.hi` ms, from when to when it was next back under;
 * - `settledMs`: when the last join pong was in (when rtt was first known, if `left` is unknown);
 * - from then on: the rtt readings, and the panel's from one refresh later.
 */
export function earlyRtt(samples, o) {
  const refreshMs = o.refreshMs ?? 250;
  const within = samples.filter((s) => s.t <= o.windowMs);
  const known = (v) => typeof v === 'number' && Number.isFinite(v);
  const range = (xs) => {
    const ys = xs.filter(known);
    return ys.length
      ? { n: ys.length, min: Math.min(...ys), max: Math.max(...ys) }
      : { n: 0, min: null, max: null };
  };
  const first = within.find((s) => known(s.rtt));
  const tracked = within.some((s) => typeof s.left === 'number');
  const settled = tracked ? within.find((s) => s.left === 0 && known(s.rtt)) : first;
  const settledMs = settled ? settled.t : null;
  const shownBy = settledMs === null ? Number.POSITIVE_INFINITY : settledMs + refreshMs;
  const over = within.findIndex((s) => known(s.rtt) && s.rtt > o.hi);
  const back = within.findIndex((s, i) => i > over && known(s.rtt) && s.rtt <= o.hi);
  return {
    readings: within.length,
    firstMs: first ? first.t : null,
    first: first ? first.rtt : null,
    firstLate: typeof first?.late === 'boolean' ? first.late : null,
    joining: range(within.filter((s) => settledMs === null || s.t < settledMs).map((s) => s.rtt)),
    joiningPanel: range(within.filter((s) => s.t < shownBy).map((s) => s.panel)),
    high: over < 0 ? null : { fromMs: within[over].t, toMs: back < 0 ? null : within[back].t },
    settledMs,
    stats: range(within.filter((s) => settledMs !== null && s.t >= settledMs).map((s) => s.rtt)),
    panel: range(within.filter((s) => s.t >= shownBy).map((s) => s.panel)),
  };
}

/** Rounds every number in a JSON-like value to `digits` decimals (NaN and ±Infinity to null). */
export function tidy(v, digits = 3) {
  if (typeof v === 'number') return Number.isFinite(v) ? Number(v.toFixed(digits)) : null;
  if (Array.isArray(v)) return v.map((x) => tidy(x, digits));
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidy(x, digits)]));
  }
  return v;
}

/**
 * The pass/fail table: one line per case and one indented line per check under it.
 *
 * @param {{ name: string, ok: boolean, checks: { name: string, ok: boolean | null,
 *   got: string }[] }[]} cases  a check whose `ok` is null is information, not judged
 */
export function table(cases) {
  const lines = [];
  const width = Math.max(10, ...cases.flatMap((c) => c.checks.map((k) => k.name.length + 2)));
  for (const c of cases) {
    lines.push(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}`);
    for (const k of c.checks) {
      const mark = k.ok === null ? '    ' : k.ok ? ' ok ' : 'FAIL';
      lines.push(`  ${mark}  ${`${k.name}`.padEnd(width)} ${k.got}`);
    }
  }
  return lines.join('\n');
}
