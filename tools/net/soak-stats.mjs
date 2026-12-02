/**
 * Pure helpers for tools/net/soak.mjs: the server's tick phases and runtime figures (event-loop
 * delay, GC pauses) from its /metrics readings, summed up over a run and put into words. No I/O.
 * A server older than these figures leaves them out of /metrics; then the summaries are null and
 * the texts empty.
 */

/** The tick phases /metrics reports, in its order. Any other phase it reports comes after. */
export const TICK_PHASES = ['sim', 'bots', 'snapshots', 'sends', 'other'];

const isObject = (v) => v !== null && typeof v === 'object';
const finite = (xs) => xs.filter(Number.isFinite);
const round = (v) => (v === null ? null : Math.round(v * 1e4) / 1e4);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const fixed = (v, digits) => (Number.isFinite(v) ? v.toFixed(digits) : '?');

/** The mean of the finite numbers in `xs`; null when there are none. */
function meanOf(xs) {
  const f = finite(xs);
  return f.length === 0 ? null : round(f.reduce((a, b) => a + b, 0) / f.length);
}

/** The largest finite number in `xs`; null when there are none. */
function maxOf(xs) {
  const f = finite(xs);
  return f.length === 0 ? null : Math.max(...f);
}

/** The sum of the finite numbers in `xs` (0 when there are none). */
function sumOf(xs) {
  return round(finite(xs).reduce((a, b) => a + b, 0));
}

/**
 * The tick phases over a run, from the `ticks` objects of the readings that each cover one minute.
 * For each phase: the mean of the minutes' averages, the worst minute's p99 and max, and the mean
 * of the minutes' `slowMs` (the phase's mean over the ticks at or above that minute's tick p99).
 * Null when no reading has phases.
 */
export function phaseSummary(minutes) {
  const all = minutes.filter((t) => isObject(t) && isObject(t.phases)).map((t) => t.phases);
  if (all.length === 0) return null;
  const names = new Set([...TICK_PHASES, ...all.flatMap((p) => Object.keys(p))]);
  const out = {};
  for (const name of names) {
    const xs = all.map((p) => p[name]).filter(isObject);
    if (xs.length === 0) continue;
    out[name] = {
      avgMs: meanOf(xs.map((x) => x.avgMs)),
      p99Ms: maxOf(xs.map((x) => x.p99Ms)),
      maxMs: maxOf(xs.map((x) => x.maxMs)),
      slowMs: meanOf(xs.map((x) => x.slowMs)),
    };
  }
  return Object.keys(out).length === 0 ? null : out;
}

/** Whether `r` (a reading's `runtime`) has the event-loop and GC figures. */
export function isRuntime(r) {
  return isObject(r) && isObject(r.eventLoop) && isObject(r.gc) && Number.isFinite(r.gc.count);
}

/**
 * Whether reading `r` is a later look at the window of reading `p`, which was still open: the
 * window took in every GC pause since `p`, and its length and longest loop delay didn't shrink.
 * (A server reports its open window until its first minute closes.)
 */
function continues(p, r) {
  const ps = p.gcSinceStart;
  const rs = r.gcSinceStart;
  if (!isObject(ps) || !isObject(rs)) return false;
  return (
    r.windowS >= p.windowS &&
    r.eventLoop.maxMs >= p.eventLoop.maxMs &&
    rs.count - ps.count === r.gc.count - p.gc.count &&
    Math.abs(rs.totalMs - ps.totalMs - (r.gc.totalMs - p.gc.totalMs)) < 0.01
  );
}

/**
 * The server's runtime figures over a run. `start` is the `runtime` of the reading taken when
 * measuring started (or null), `readings` those of the readings taken during the run, in order.
 * Each reading reports the server's last whole minute, and every reading in that minute repeats
 * it, so a minute counts once; a freshly started server reports its first minute while it's still
 * open, and the later looks at that minute replace the earlier ones. The minute that had closed
 * when measuring started doesn't count. Event-loop delay is the worst minute's p99 and max. GC
 * pauses are counted from `gcSinceStart` between `start` and the last reading when both have it,
 * else summed over the minutes; the longest pause is the minutes' longest. Null when no reading
 * has the figures.
 */
export function runtimeSummary(start, readings) {
  const valid = readings.filter(isRuntime);
  if (valid.length === 0) return null;
  const windows = [];
  let previous = isRuntime(start) ? start : null;
  for (const r of valid) {
    if (previous !== null && JSON.stringify(r) === JSON.stringify(previous)) continue;
    if (previous !== null && windows.length > 0 && continues(previous, r)) {
      windows[windows.length - 1] = r;
    } else {
      windows.push(r);
    }
    previous = r;
  }
  const last = valid.at(-1);
  const since = isRuntime(start) ? [start.gcSinceStart, last.gcSinceStart] : [];
  const counted =
    since.length === 2 &&
    since.every((s) => isObject(s) && Number.isFinite(s.count) && Number.isFinite(s.totalMs));
  return {
    minutes: windows.length,
    eventLoop: {
      p99Ms: maxOf(windows.map((w) => w.eventLoop.p99Ms)),
      maxMs: maxOf(windows.map((w) => w.eventLoop.maxMs)),
    },
    gc: {
      count: counted ? since[1].count - since[0].count : sumOf(windows.map((w) => w.gc.count)),
      totalMs: counted
        ? round(since[1].totalMs - since[0].totalMs)
        : sumOf(windows.map((w) => w.gc.totalMs)),
      maxMs: maxOf(windows.map((w) => w.gc.maxMs)),
    },
  };
}

/**
 * Phases as 'sim 0.050/0.120/0.140, bots …': each phase's average, p99 and slow-tick mean in ms,
 * from one reading's `ticks.phases` or from `phaseSummary`. '' without phases.
 */
export function phasesText(phases) {
  if (!isObject(phases)) return '';
  return Object.entries(phases)
    .filter(([, p]) => isObject(p))
    .map(([name, p]) => `${name} ${fixed(p.avgMs, 3)}/${fixed(p.p99Ms, 3)}/${fixed(p.slowMs, 3)}`)
    .join(', ');
}

/** One reading's `runtime` (the server's last whole minute) in words; '' without the figures. */
export function runtimeText(r) {
  if (!isRuntime(r)) return '';
  const span = Number.isFinite(r.windowS) ? ` in ${r.windowS.toFixed(0)} s` : '';
  return (
    `loop delay p99 ${fixed(r.eventLoop.p99Ms, 2)} ms, max ${fixed(r.eventLoop.maxMs, 2)} ms; ` +
    `gc ${plural(r.gc.count, 'pause')}, ${fixed(r.gc.totalMs, 1)} ms, ` +
    `longest ${fixed(r.gc.maxMs, 1)} ms${span}`
  );
}

/** A `runtimeSummary` in words; '' for null. */
export function runtimeSummaryText(s) {
  if (s === null) return '';
  if (s.minutes === 0) return 'no whole server minute ended during the run';
  const longest = s.gc.maxMs === null ? '' : `, longest ${fixed(s.gc.maxMs, 1)} ms`;
  return (
    `event-loop delay p99 ${fixed(s.eventLoop.p99Ms, 2)} ms, max ` +
    `${fixed(s.eventLoop.maxMs, 2)} ms (worst of ${plural(s.minutes, 'server minute')}); ` +
    `gc ${plural(s.gc.count, 'pause')}, ${fixed(s.gc.totalMs, 1)} ms in all${longest}`
  );
}
