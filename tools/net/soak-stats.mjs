/**
 * Pure helpers for tools/net/soak.mjs: the server's tick phases, its CPU per tick and its runtime
 * figures (event-loop delay, GC pauses, event-loop busy time, the main thread's scheduling, the
 * cgroup's CPU time and throttling, CPU pressure, the machine's steal, interrupt and idle shares)
 * from its /metrics readings, summed up over a run and put into words, the rate limits' drops
 * over a run with what they point to, and the bots' mean interpolation delay and snapshot jitter.
 * No I/O. A server older than a figure leaves it out of /metrics, and one that can't read it
 * (macOS has no cgroup, schedstat, pressure or /proc/stat files) reports it as null; then its
 * summary is null and its text empty.
 */

/** The tick phases /metrics reports, in its order. Any other phase it reports comes after. */
export const TICK_PHASES = ['sim', 'bots', 'snapshots', 'sends', 'other'];

/**
 * The CPU per tick, which /metrics reports in `ticks` beside the phases rather than among them (the
 * phases add up to the tick; these split the same tick another way), with their labels: `cpu`, the
 * process's CPU time during the tick (every thread's, so GC and helper threads count too), and
 * `offCpu`, the rest of the tick's wall time, so a lower bound on its time off a CPU. Then, from
 * newer servers, `cpu`'s user and system parts (on Linux split by sampling, so only their averages
 * are sound); last so the text of older reports stays the same.
 */
const TICK_CPU = [
  ['cpu', 'on-CPU'],
  ['offCpu', 'off-CPU'],
  ['cpuUser', 'user'],
  ['cpuSystem', 'sys'],
];

/** The machine's CPU shares (0 to 1) that /metrics reports in `runtime.hostCpu`, in its order. */
const HOST_CPU = ['steal', 'irq', 'softirq', 'idle'];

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

/** The sum of the finite numbers in `xs`; null when there are none. */
function sumOrNull(xs) {
  return finite(xs).length === 0 ? null : sumOf(xs);
}

/** The last finite number in `xs`; null when there are none. */
function lastOf(xs) {
  const f = finite(xs);
  return f.length === 0 ? null : f[f.length - 1];
}

/**
 * Timings of one kind over the minutes of a run, from each minute's `{ avgMs, p99Ms, maxMs,
 * slowMs }`: the mean of the minutes' averages, the worst minute's p99 and max, and the mean of the
 * minutes' slow figures (the mean over the ticks at or above that minute's tick p99).
 */
function timingSummary(xs) {
  return {
    avgMs: meanOf(xs.map((x) => x.avgMs)),
    p99Ms: maxOf(xs.map((x) => x.p99Ms)),
    maxMs: maxOf(xs.map((x) => x.maxMs)),
    slowMs: meanOf(xs.map((x) => x.slowMs)),
  };
}

/** Timings as 'avg/p99/slow' in ms. */
const timingText = (p) => `${fixed(p.avgMs, 3)}/${fixed(p.p99Ms, 3)}/${fixed(p.slowMs, 3)}`;

/**
 * The tick phases over a run, from the `ticks` objects of the readings that each cover one minute,
 * each phase summed up as `timingSummary` does. Null when no reading has phases.
 */
export function phaseSummary(minutes) {
  const all = minutes.filter((t) => isObject(t) && isObject(t.phases)).map((t) => t.phases);
  if (all.length === 0) return null;
  const names = new Set([...TICK_PHASES, ...all.flatMap((p) => Object.keys(p))]);
  const out = {};
  for (const name of names) {
    const xs = all.map((p) => p[name]).filter(isObject);
    if (xs.length > 0) out[name] = timingSummary(xs);
  }
  return Object.keys(out).length === 0 ? null : out;
}

/**
 * The CPU per tick over a run, from the same `ticks` objects as `phaseSummary` and summed up the
 * same way: `cpu`, the process's CPU time (user and system, every thread) during each tick, and
 * `offCpu`, the rest of each tick's wall time, a lower bound on its time off a CPU; and `cpuUser`
 * and `cpuSystem`, `cpu`'s two parts, where the server reports them. Null when no reading has
 * them.
 */
export function tickCpuSummary(minutes) {
  const out = {};
  for (const [key] of TICK_CPU) {
    const xs = minutes
      .filter(isObject)
      .map((t) => t[key])
      .filter(isObject);
    if (xs.length > 0) out[key] = timingSummary(xs);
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
 * The server minutes a run saw. `start` is the `runtime` of the reading taken when measuring
 * started (or null), `readings` those of the readings taken during the run, in order. Each reading
 * reports the server's last whole minute, and every reading in that minute repeats it, so a minute
 * counts once; a freshly started server reports its first minute while it's still open, and the
 * later looks at that minute replace the earlier ones. The minute that had closed when measuring
 * started doesn't count.
 */
function serverMinutes(start, readings) {
  const windows = [];
  let previous = isRuntime(start) ? start : null;
  for (const r of readings.filter(isRuntime)) {
    if (previous !== null && JSON.stringify(r) === JSON.stringify(previous)) continue;
    if (previous !== null && windows.length > 0 && continues(previous, r)) {
      windows[windows.length - 1] = r;
    } else {
      windows.push(r);
    }
    previous = r;
  }
  return windows;
}

/**
 * The server's runtime figures over a run, over its `serverMinutes(start, readings)`. Event-loop
 * delay is the worst minute's p99 and max. GC pauses are counted from `gcSinceStart` between
 * `start` and the last reading when both have it, else summed over the minutes; the longest pause
 * is the minutes' longest. Null when no reading has the figures.
 */
export function runtimeSummary(start, readings) {
  const valid = readings.filter(isRuntime);
  if (valid.length === 0) return null;
  const windows = serverMinutes(start, valid);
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
 * The fields `fields` of the objects at `key`, summed over the minutes that have such an object,
 * with the seconds those minutes cover (`seconds`). A field none of them has is null. Null when no
 * minute has the object.
 */
function minuteSums(windows, key, fields) {
  const have = windows.filter((w) => isObject(w[key]));
  if (have.length === 0) return null;
  const out = { seconds: sumOf(have.map((w) => w.windowS)) };
  for (const field of fields) out[field] = sumOrNull(have.map((w) => w[key][field]));
  return out;
}

/**
 * The shares `fields` (0 to 1) of the objects at `key` over the minutes that have such an object,
 * each the mean over the minutes that have it weighted by their length (a plain mean when none of
 * them has a length), with the seconds those minutes cover (`seconds`). A field none of them has
 * is null. Null when no minute has the object.
 */
function minuteShares(windows, key, fields) {
  const have = windows.filter((w) => isObject(w[key]));
  if (have.length === 0) return null;
  const weight = (w) => (Number.isFinite(w.windowS) && w.windowS > 0 ? w.windowS : 0);
  const out = { seconds: sumOf(have.map((w) => w.windowS)) };
  for (const field of fields) {
    const xs = have.filter((w) => Number.isFinite(w[key][field]));
    const total = xs.reduce((a, w) => a + weight(w), 0);
    if (total > 0) {
      out[field] = round(xs.reduce((a, w) => a + w[key][field] * weight(w), 0) / total);
    } else {
      out[field] = meanOf(xs.map((w) => w[key][field]));
    }
  }
  return out;
}

/**
 * The server's CPU figures over a run, over the same minutes as `runtimeSummary`:
 * - `elu`: the share of the time the event loop was busy (0 to 1), as the mean over the minutes
 *   weighted by their length, and the busiest minute's;
 * - `sched`: the main thread's time on a CPU (`runMs`) and waiting for one (`waitMs`), and its
 *   time slices;
 * - `cgroup`: the container's CPU time (`usageMs`), its quota periods, how many of them throttled
 *   it and for how long, with `version` and the quota in CPUs (`limitCpus`, null when there's no
 *   limit) as the last minute reported them;
 * - `pressure` and `hostPressure`: how long some (`someMs`) or all (`fullMs`) of the container's
 *   runnable tasks, or the whole machine's, waited for a CPU;
 * - `hostCpu`: the shares of the whole machine's CPU time (on a VM, the VM's) that the hypervisor
 *   took for other guests (`steal`), that went to interrupts (`irq`, `softirq`) and that were idle
 *   (`idle`), each the mean over the minutes weighted by their length.
 * The times are sums over the minutes, each object with the seconds its minutes cover. An object
 * no minute has is null. Null when no minute has any of them (an older server, or no whole minute
 * ended during the run).
 */
export function serverCpuSummary(start, readings) {
  const windows = serverMinutes(start, readings);
  const busy = windows.filter((w) => Number.isFinite(w.elu) && Number.isFinite(w.windowS));
  const seconds = sumOf(busy.map((w) => w.windowS));
  const elu =
    seconds > 0
      ? {
          mean: round(busy.reduce((a, w) => a + w.elu * w.windowS, 0) / seconds),
          max: maxOf(busy.map((w) => w.elu)),
          seconds,
        }
      : null;
  const sums = minuteSums(windows, 'cgroup', ['usageMs', 'periods', 'throttled', 'throttledMs']);
  const cgroup =
    sums === null
      ? null
      : {
          version: lastOf(windows.map((w) => w.cgroup?.version)),
          ...sums,
          limitCpus: lastOf(windows.map((w) => w.cgroup?.limitCpus)),
        };
  const out = {
    minutes: windows.length,
    elu,
    sched: minuteSums(windows, 'sched', ['runMs', 'waitMs', 'slices']),
    cgroup,
    pressure: minuteSums(windows, 'pressure', ['someMs', 'fullMs']),
    hostPressure: minuteSums(windows, 'hostPressure', ['someMs', 'fullMs']),
    hostCpu: minuteShares(windows, 'hostCpu', HOST_CPU),
  };
  const figures = [out.elu, out.sched, out.cgroup, out.pressure, out.hostPressure, out.hostCpu];
  return figures.some((f) => f !== null) ? out : null;
}

/**
 * Phases as 'sim 0.050/0.120/0.140, bots …': each phase's average, p99 and slow-tick mean in ms,
 * from one reading's `ticks.phases` or from `phaseSummary`. '' without phases.
 */
export function phasesText(phases) {
  if (!isObject(phases)) return '';
  return Object.entries(phases)
    .filter(([, p]) => isObject(p))
    .map(([name, p]) => `${name} ${timingText(p)}`)
    .join(', ');
}

/**
 * The CPU per tick as 'on-CPU 0.950/6.100/7.800, off-CPU 0.200/2.900/4.100' (average, p99 and
 * slow-tick mean in ms; on-CPU is the process's CPU time in the tick, every thread's), then its
 * parts as ', user 0.700/4.600/5.900, sys 0.250/1.500/1.900' where the server reports them, from
 * one reading's `ticks` or from `tickCpuSummary`. '' without them.
 */
export function tickCpuText(t) {
  if (!isObject(t)) return '';
  return TICK_CPU.filter(([key]) => isObject(t[key]))
    .map(([key, label]) => `${label} ${timingText(t[key])}`)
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

/** `ms` as a share of `seconds` ('12.0 %'), or in ms when the span is unknown. */
function share(ms, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return `${fixed(ms, 0)} ms`;
  return `${fixed((ms / (seconds * 1000)) * 100, 1)} %`;
}

/** CPU time `ms` over `seconds` as CPUs in use ('0.33 CPUs'); in ms when the span is unknown. */
function cpus(ms, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return `${fixed(ms, 0)} ms`;
  return plural(+(ms / (seconds * 1000)).toFixed(2), 'CPU');
}

/**
 * The scheduler, cgroup, CPU-pressure and machine-CPU parts of a CPU text, from one server minute
 * or from a `serverCpuSummary`. `secondsOf(o)` is the time object `o`'s figures cover.
 */
function cpuParts(r, secondsOf) {
  const parts = [];
  const sched = r.sched;
  if (isObject(sched) && Number.isFinite(sched.runMs)) {
    const s = secondsOf(sched);
    const wait = Number.isFinite(sched.waitMs) ? `, waiting ${share(sched.waitMs, s)}` : '';
    parts.push(`main thread on CPU ${share(sched.runMs, s)}${wait}`);
  }
  const cg = r.cgroup;
  if (isObject(cg)) {
    const bits = [];
    if (Number.isFinite(cg.usageMs)) bits.push(`used ${cpus(cg.usageMs, secondsOf(cg))}`);
    if (Number.isFinite(cg.limitCpus)) {
      bits.push(`quota ${plural(+cg.limitCpus.toFixed(2), 'CPU')}`);
    }
    if (Number.isFinite(cg.periods) && cg.periods > 0 && Number.isFinite(cg.throttled)) {
      const ms = Number.isFinite(cg.throttledMs) ? ` (${fixed(cg.throttledMs, 1)} ms)` : '';
      bits.push(`throttled ${cg.throttled} of ${plural(cg.periods, 'period')}${ms}`);
    } else if (Number.isFinite(cg.throttledMs) && cg.throttledMs > 0) {
      bits.push(`throttled ${fixed(cg.throttledMs, 1)} ms`);
    }
    const version = Number.isFinite(cg.version) ? ` v${cg.version}` : '';
    if (bits.length > 0) parts.push(`cgroup${version}: ${bits.join(', ')}`);
  }
  const pressure = [
    ['container', r.pressure],
    ['machine', r.hostPressure],
  ]
    .filter(([, p]) => isObject(p) && Number.isFinite(p.someMs))
    .map(([label, p]) => `${label} ${share(p.someMs, secondsOf(p))}`);
  if (pressure.length > 0) parts.push(`CPU pressure: ${pressure.join(', ')}`);
  const host = r.hostCpu;
  if (isObject(host)) {
    const bits = HOST_CPU.filter((key) => Number.isFinite(host[key])).map(
      (key) => `${key} ${fixed(host[key] * 100, 1)} %`,
    );
    if (bits.length > 0) parts.push(`host CPU: ${bits.join(', ')}`);
  }
  return parts;
}

/**
 * One reading's CPU figures (the server's last whole minute) in words: event-loop busy time, the
 * main thread on a CPU and waiting for one, the cgroup's CPU use (in CPUs, against its quota) and
 * throttling, CPU pressure in the container and on the machine, the other times as shares of the
 * minute, and the machine's CPU time stolen by the hypervisor, serving interrupts and idle. ''
 * without them.
 */
export function cpuText(r) {
  if (!isObject(r)) return '';
  const parts = Number.isFinite(r.elu) ? [`loop busy ${fixed(r.elu * 100, 1)} %`] : [];
  parts.push(...cpuParts(r, () => r.windowS));
  return parts.join('; ');
}

/** A `serverCpuSummary` in words, the times as shares of the minutes they cover; '' for null. */
export function serverCpuSummaryText(s) {
  if (s === null) return '';
  const parts = [];
  if (isObject(s.elu)) {
    parts.push(
      `loop busy ${fixed(s.elu.mean * 100, 1)} % on average (busiest minute ` +
        `${fixed(s.elu.max * 100, 1)} %)`,
    );
  }
  parts.push(...cpuParts(s, (o) => o.seconds));
  return parts.join('; ');
}

/** The rate limits that /metrics counts drops by in `traffic.drops`, in its order. */
const DROP_KINDS = ['frames', 'commands', 'pings', 'control'];

/**
 * The share of a run's drops that must have come in a burst after a silence on their connection
 * (`afterGap`) for `dropsWarning` to put them down to a network stall.
 */
const STALL_DROP_SHARE = 0.9;

/**
 * The drops by limit, and `afterGap`, between two readings' `traffic.drops`; null when either
 * lacks them (a server older than the split).
 */
export function dropsBetween(d0, d1) {
  if (!isObject(d0) || !isObject(d1)) return null;
  return Object.fromEntries(
    [...DROP_KINDS, 'afterGap'].map((key) => [key, (d1[key] ?? 0) - (d0[key] ?? 0)]),
  );
}

/**
 * The items the rate limits dropped over a run, as 'dropped 12 (frames 0, commands 9, pings 3,
 * control 0, after a gap 11)' with `drops` from `dropsBetween`: by limit, and how many came in a
 * burst after a silence on their connection. Just 'dropped 12' without the split, and 'dropped 0'.
 */
export function droppedText(dropped, drops) {
  if (drops === null || !(dropped > 0)) return `dropped ${dropped}`;
  const parts = DROP_KINDS.map((key) => `${key} ${drops[key]}`);
  return `dropped ${dropped} (${parts.join(', ')}, after a gap ${drops.afterGap})`;
}

/**
 * The warning for the items the rate limits dropped over a run; null when none were. When at
 * least `STALL_DROP_SHARE` of them came in a burst after a silence on their connection, as the
 * backlog a network stall releases does, it names a probable stall on the soak machine's side;
 * otherwise abuse or a client bug. Without the split (`drops` null), just the count.
 */
export function dropsWarning(dropped, drops) {
  if (!(dropped > 0)) return null;
  const what = `the server's rate limits dropped ${dropped}`;
  if (drops === null) return `${what} frames or commands`;
  const count = drops.afterGap === 0 ? 'none' : String(drops.afterGap);
  const after = `${count} of them in a burst after a silence on their connection`;
  if (drops.afterGap / dropped >= STALL_DROP_SHARE) {
    return (
      `${what} items, ${after}: probably a network stall on the soak machine's side, which ` +
      'held the frames back and then let them through at once; not abuse or a client bug'
    );
  }
  return (
    `${what} items, ${after}: probably abuse or a client bug (a client sending faster than ` +
    'the limits allow), not a network stall'
  );
}

/**
 * Adds one sample of a bot's NetStats to its tally `{ n, delayMs, jitterMs }`: the interpolation
 * delay (how far behind the newest snapshot other players are drawn) and the snapshot arrival
 * jitter, ms. A sample with either figure unknown (NaN) is left out.
 */
export function addInterpSample(tally, stats) {
  if (!Number.isFinite(stats.interpDelayMs) || !Number.isFinite(stats.jitterMs)) return;
  tally.n++;
  tally.delayMs += stats.interpDelayMs;
  tally.jitterMs += stats.jitterMs;
}

/**
 * The bots' mean interpolation delay and snapshot jitter, ms, over all their samples; NaN when
 * there are none.
 */
export function interpMeans(tallies) {
  const n = tallies.reduce((a, t) => a + t.n, 0);
  const mean = (key) => (n === 0 ? Number.NaN : tallies.reduce((a, t) => a + t[key], 0) / n);
  return { interpDelayMs: mean('delayMs'), snapshotJitterMs: mean('jitterMs') };
}

/** The means from `interpMeans` in words, '?' for an unknown one. */
export function interpText(m) {
  return (
    `interpolation delay ${fixed(m.interpDelayMs, 1)} ms and snapshot jitter ` +
    `${fixed(m.snapshotJitterMs, 1)} ms on average`
  );
}
