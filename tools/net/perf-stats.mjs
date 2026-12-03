/**
 * Pure statistics for tools/net/client-perf.mjs: frame pacing from animation-frame gaps, per-frame
 * costs, the rigs-drawn/rigs-hidden split and the budget verdict. No I/O; inputs are arrays or
 * typed arrays of milliseconds.
 */

/** The mean of `xs`; NaN when empty. */
export function mean(xs) {
  if (xs.length === 0) return Number.NaN;
  let sum = 0;
  for (const x of xs) sum += x;
  return sum / xs.length;
}

/** The largest of `xs`; NaN when empty. */
export function max(xs) {
  if (xs.length === 0) return Number.NaN;
  let m = Number.NEGATIVE_INFINITY;
  for (const x of xs) if (x > m) m = x;
  return m;
}

/** The sample variance of `xs` (over n − 1); NaN for fewer than two samples. */
export function variance(xs) {
  if (xs.length < 2) return Number.NaN;
  const m = mean(xs);
  let sum = 0;
  for (const x of xs) sum += (x - m) ** 2;
  return sum / (xs.length - 1);
}

/**
 * The `p`th percentile (0 to 100) of `xs`, interpolated linearly between the closest ranks (as
 * numpy's default); NaN when empty.
 */
export function percentile(xs, p) {
  if (xs.length === 0) return Number.NaN;
  const s = Float64Array.from(xs).sort();
  const at = (Math.min(100, Math.max(0, p)) / 100) * (s.length - 1);
  const lo = Math.floor(at);
  const hi = Math.min(s.length - 1, lo + 1);
  return s[lo] + (s[hi] - s[lo]) * (at - lo);
}

/**
 * Frame pacing from the gaps between animation frames, in ms. `fpsAvg` is frames over time
 * (1000 / mean gap), not the mean of per-frame rates. `fpsP5` is the rate at the 95th-percentile
 * gap: 5 % of frames came slower than that.
 */
export function frameStats(gaps) {
  const avg = mean(gaps);
  const p95 = percentile(gaps, 95);
  let total = 0;
  for (const g of gaps) total += g;
  return {
    frames: gaps.length,
    seconds: total / 1000,
    fpsAvg: 1000 / avg,
    fpsP5: 1000 / p95,
    frameMsAvg: avg,
    frameMsP95: p95,
    frameMsMax: max(gaps),
  };
}

/** avg, p95 and max of a per-frame cost, in ms. */
export function costStats(xs) {
  return { avg: mean(xs), p95: percentile(xs, 95), max: max(xs) };
}

/** Element-wise sum of same-length series. */
export function addSeries(...series) {
  const n = Math.min(...series.map((s) => s.length));
  const out = new Float64Array(n);
  for (const s of series) for (let i = 0; i < n; i++) out[i] += s[i];
  return out;
}

/**
 * Drawn minus hidden for a per-frame series in which each frame drew or hid the remote rigs at
 * random (`flags`: 1 drawn, 0 hidden). Frames over 8 robust deviations from the series' median
 * (hitches) sit out, counted in `dropped`. The scene drifts (the camera pans, bots move), so each
 * other frame is measured against a baseline: the mean of the frames within `half` each side of
 * it, itself left out so that the baseline holds both kinds in proportion. `delta` is the
 * residuals' mean over drawn frames minus their mean over hidden ones, and `se` its standard
 * error, with frames counted as independent. `on` and `off` are the plain means.
 */
export function abSplit(xs, flags, half = 15) {
  const n = Math.min(xs.length, flags.length);
  const x = Float64Array.from({ length: n }, (_, i) => xs[i]);
  const mid = percentile(x, 50);
  const dev =
    1.4826 *
    percentile(
      x.map((v) => Math.abs(v - mid)),
      50,
    );
  const keep = x.map((v) => (dev > 0 && Math.abs(v - mid) > 8 * dev ? 0 : 1));
  const sum = new Float64Array(n + 1);
  const count = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    sum[i + 1] = sum[i] + keep[i] * x[i];
    count[i + 1] = count[i] + keep[i];
  }
  const on = [];
  const off = [];
  const resOn = [];
  const resOff = [];
  for (let i = 0; i < n; i++) {
    if (!keep[i]) continue;
    (flags[i] ? on : off).push(x[i]);
    const lo = Math.max(0, i - half);
    const hi = Math.min(n, i + half + 1);
    const k = count[hi] - count[lo] - 1;
    if (k > 0) (flags[i] ? resOn : resOff).push(x[i] - (sum[hi] - sum[lo] - x[i]) / k);
  }
  return {
    on: mean(on),
    off: mean(off),
    delta: mean(resOn) - mean(resOff),
    se: Math.sqrt(variance(resOn) / resOn.length + variance(resOff) / resOff.length),
    onFrames: on.length,
    offFrames: off.length,
    dropped: n - on.length - off.length,
  };
}

/**
 * One throttle rate's figures from the page's per-frame samples.
 *
 * `main` (the plain window, rigs drawn throughout): `gap` (ms between animation frames), `loop`
 * (ms of animation-frame callbacks per frame: the game loop, renderer calls included), `calls`
 * and `tris` (draw calls and triangles per frame) and `inView` (rigs in the camera's view), and
 * per frame: `client`
 * (NetClient.update), `msg` (socket messages handled since the last frame), `remote` (remote
 * rigs' update), `match` (match screens), `hook` (all of G.net.update), `render` (renderer
 * calls), `drawn` (rigs drawn), `alive` (1 while the local player is in play), `netStat` and
 * `remoteStat` (what NetClient and remote-players report about themselves, smoothed).
 *
 * `ab` (rigs drawn or hidden at random each frame), or null to skip: `render`, `gap`, `loop`,
 * `calls` and `tris` as above, with flags `vis` (for `render`), `gapVis` (for `gap`) and `loopVis`
 * (for `loop`, `calls` and `tris`): 1 when the rigs were drawn in the frame the sample belongs to.
 */
export function summarize(main, ab) {
  const frames = frameStats(main.gap);
  const netcode = costStats(addSeries(main.client, main.msg));
  const rigsUpdate = costStats(main.remote);
  const split = ab ? abSplit(ab.render, ab.vis) : null;
  const renderDelta = split ? split.delta : Number.NaN;
  // A negative render delta is noise around zero: it doesn't lower the rigs' total.
  const rigsMs = rigsUpdate.avg + (Number.isFinite(renderDelta) ? Math.max(0, renderDelta) : 0);
  return {
    ...frames,
    loopMs: costStats(main.loop),
    netcodeMs: netcode,
    rigsUpdateMs: rigsUpdate,
    rigsRenderMs: split ? brief(split) : null,
    rigsFrameMs: ab ? brief(abSplit(ab.gap, ab.gapVis)) : null,
    rigsLoopMs: ab ? brief(abSplit(ab.loop, ab.loopVis)) : null,
    rigsCalls: ab?.calls ? brief(abSplit(ab.calls, ab.loopVis)) : null,
    rigsTriangles: ab?.tris ? brief(abSplit(ab.tris, ab.loopVis)) : null,
    rigsMs,
    netPathMs: netcode.avg + rigsMs,
    matchUiMs: costStats(main.match),
    netHookMs: costStats(main.hook),
    renderMs: costStats(main.render),
    drawnAvg: mean(main.drawn),
    inViewAvg: main.inView ? mean(main.inView) : Number.NaN,
    drawCalls: main.calls ? mean(main.calls) : Number.NaN,
    triangles: main.tris ? mean(main.tris) : Number.NaN,
    aliveShare: mean(main.alive),
    selfReported: { netcodeMs: mean(main.netStat), rigsUpdateMs: mean(main.remoteStat) },
  };
}

/** An `abSplit` result without the per-kind frame counts, plus how many frames it rests on. */
function brief(s) {
  return {
    drawn: s.on,
    hidden: s.off,
    delta: s.delta,
    se: s.se,
    frames: s.onFrames + s.offFrames,
    dropped: s.dropped,
  };
}

/**
 * The budget verdict for one rate's summary. Budgets: `fps` (minimum average fps), `fpsP5`
 * (minimum 5th-percentile fps), `rigsMs` and `netcodeMs` (maximum ms per frame, on average). A
 * budget of 0 is not checked; a missing (NaN) figure fails its budget.
 */
export function verdict(s, b) {
  const fails = [];
  const f = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : String(v));
  if (b.fps > 0 && !(s.fpsAvg >= b.fps)) fails.push(`fps avg ${f(s.fpsAvg, 1)} < ${b.fps}`);
  if (b.fpsP5 > 0 && !(s.fpsP5 >= b.fpsP5)) fails.push(`fps p5 ${f(s.fpsP5, 1)} < ${b.fpsP5}`);
  if (b.rigsMs > 0 && !(s.rigsMs <= b.rigsMs)) {
    fails.push(`remote rigs ${f(s.rigsMs, 2)} ms > ${b.rigsMs} ms`);
  }
  const net = s.netcodeMs?.avg;
  if (b.netcodeMs > 0 && !(net <= b.netcodeMs)) {
    fails.push(`netcode ${f(net, 2)} ms > ${b.netcodeMs} ms`);
  }
  return { ok: fails.length === 0, fails };
}

/** A copy of `v` with every number rounded to `digits` decimals; NaN and infinities become null. */
export function rounded(v, digits = 3) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return null;
    const k = 10 ** digits;
    return Math.round(v * k) / k;
  }
  if (Array.isArray(v)) return v.map((x) => rounded(x, digits));
  if (v && typeof v === 'object') {
    const out = {};
    for (const [key, x] of Object.entries(v)) out[key] = rounded(x, digits);
    return out;
  }
  return v;
}
