// Pure evaluation, frame-time statistics, baseline-machine check, and Markdown report generation
// for `pnpm verify:perf` (V-PERF-001, V-PERF-005, V-PERF-009, V-PERF-020, V-PERF-024, V-PERF-025, V-PERF-027).
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import { PERF_BUDGETS, SCENARIO_IDS, SCENARIOS_BY_ID } from './scenarios.mjs';

export const HISTOGRAM_KEYS = [
  'le8_3ms',
  'le16_7ms',
  'le22_2ms',
  'le33_3ms',
  'le50ms',
  'gt50_le100ms',
  'gt100ms',
];

export function detectHostMachine() {
  const platform = os.platform();
  const arch = os.arch();
  const cpus = os.cpus();
  const cpuModel = cpus[0]?.model?.trim() || 'unknown';
  const totalMemGb = Math.round(os.totalmem() / 1024 ** 3);
  const hostname = os.hostname();
  let hwModel = '';
  if (platform === 'darwin') {
    try {
      hwModel = execFileSync('sysctl', ['-n', 'hw.model'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      hwModel = '';
    }
  }
  return {
    platform,
    arch,
    hwModel,
    cpuModel,
    totalMemGb,
    gpuRenderer: '',
    hostname,
  };
}

export function evaluateMachine(machine = {}) {
  const platform = String(machine.platform || '').toLowerCase();
  const hwModel = String(machine.hwModel || '').trim();
  const cpuModel = String(machine.cpuModel || '').trim();
  const gpuRenderer = String(machine.gpuRenderer || '').trim();
  const totalMemGb = Number(machine.totalMemGb || 0);

  const chipText = `${cpuModel} ${gpuRenderer}`;
  const isPlainM1 =
    /\bApple M1\b/i.test(chipText) &&
    !/\bM1\s+(Pro|Max|Ultra)\b/i.test(chipText) &&
    !/\bApple M[2-9]\b/i.test(chipText);
  const isAirModel =
    (/^MacBookAir10,1$/i.test(hwModel) || /\bMacBook\s*Air\b/i.test(hwModel)) &&
    !/MacBook\s*Pro|Macmini|iMac|Mac\s*Studio|Mac\s*Pro/i.test(hwModel);
  const is16Gb = totalMemGb >= 15 && totalMemGb <= 17;
  const isBaseline = platform === 'darwin' && isPlainM1 && isAirModel && is16Gb;

  const summaryParts = [
    hwModel || platform || 'unknown-os',
    cpuModel || gpuRenderer || 'unknown-cpu',
    totalMemGb ? `${totalMemGb} GB` : 'unknown-ram',
  ];
  const summary = summaryParts.join(' · ');

  if (isBaseline) {
    return {
      isBaseline: true,
      countsTowardBudgets: true,
      summary,
      reason: 'Matches baseline machine: MacBook Air M1 (2020), 16 GB',
    };
  }
  return {
    isBaseline: false,
    countsTowardBudgets: false,
    summary,
    reason: `DOES NOT COUNT TOWARD [perf] BUDGETS — non-baseline machine (${summary}; baseline is MacBook Air M1 2020 16 GB)`,
  };
}

function quantile(sorted, q) {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[Math.min(base + 1, sorted.length - 1)];
  return sorted[base] + rest * (next - sorted[base]);
}

export function computeFrameMetrics(frameTimesMs, { spawnEndSec = 10 } = {}) {
  const n = frameTimesMs.length;
  const histogram = {
    le8_3ms: 0,
    le16_7ms: 0,
    le22_2ms: 0,
    le33_3ms: 0,
    le50ms: 0,
    gt50_le100ms: 0,
    gt100ms: 0,
  };
  if (n === 0) {
    return {
      frames: 0,
      durationSec: 0,
      avgFps: 0,
      p50Ms: 0,
      p95Ms: 0,
      p99Ms: 0,
      maxFrameMs: 0,
      pct1sGe45: 0,
      min1sFps: 0,
      framesOver50ms: 0,
      framesOver50msPer10m: 0,
      framesOver100ms: 0,
      spawnFramesOver50ms: 0,
      histogram,
    };
  }

  let totalMs = 0;
  let maxFrameMs = 0;
  let framesOver50ms = 0;
  let framesOver100ms = 0;
  let spawnFramesOver50ms = 0;
  const spawnLimitMs = spawnEndSec * 1000;

  let winStartMs = 0;
  let winFrames = 0;
  const windowFps = [];

  for (let i = 0; i < n; i++) {
    const dt = Number(frameTimesMs[i]);
    const frameStartMs = totalMs;
    totalMs += dt;
    if (dt > maxFrameMs) maxFrameMs = dt;

    if (dt <= 8.3334) histogram.le8_3ms++;
    else if (dt <= 16.6667) histogram.le16_7ms++;
    else if (dt <= 22.2223) histogram.le22_2ms++;
    else if (dt <= 33.3334) histogram.le33_3ms++;
    else if (dt <= 50) histogram.le50ms++;
    else if (dt <= 100) histogram.gt50_le100ms++;
    else histogram.gt100ms++;

    if (dt > 50) {
      framesOver50ms++;
      if (frameStartMs < spawnLimitMs) spawnFramesOver50ms++;
    }
    if (dt > 100) framesOver100ms++;

    winFrames++;
    const winSpanMs = totalMs - winStartMs;
    if (winSpanMs >= 1000) {
      windowFps.push((winFrames * 1000) / winSpanMs);
      winStartMs = totalMs;
      winFrames = 0;
    }
  }

  const sorted = [...frameTimesMs].map(Number).sort((a, b) => a - b);
  const durationSec = totalMs / 1000;
  const avgFps = durationSec > 0 ? n / durationSec : 0;
  const min1sFps = windowFps.length > 0 ? Math.min(...windowFps) : avgFps;
  const pct1sGe45 =
    windowFps.length > 0
      ? (windowFps.filter((f) => f >= 45).length / windowFps.length) * 100
      : avgFps >= 45
        ? 100
        : 0;
  const framesOver50msPer10m =
    durationSec > 0 ? framesOver50ms * (600 / durationSec) : framesOver50ms;

  return {
    frames: n,
    durationSec: +durationSec.toFixed(2),
    avgFps: +avgFps.toFixed(2),
    p50Ms: +quantile(sorted, 0.5).toFixed(2),
    p95Ms: +quantile(sorted, 0.95).toFixed(2),
    p99Ms: +quantile(sorted, 0.99).toFixed(2),
    maxFrameMs: +maxFrameMs.toFixed(2),
    pct1sGe45: +pct1sGe45.toFixed(2),
    min1sFps: +min1sFps.toFixed(2),
    framesOver50ms,
    framesOver50msPer10m: +framesOver50msPer10m.toFixed(2),
    framesOver100ms,
    spawnFramesOver50ms,
    histogram,
  };
}

export function evaluateScenarioResult(raw, budgets = PERF_BUDGETS) {
  const id = String(raw?.id || '');
  const def = SCENARIOS_BY_ID.get(id);
  const name = raw?.name || def?.name || id;
  const computed = Array.isArray(raw?.frameTimesMs) ? computeFrameMetrics(raw.frameTimesMs) : null;

  const durationSec = Number(raw?.durationSec ?? computed?.durationSec ?? 0);
  const avgFps = Number(raw?.avgFps ?? computed?.avgFps ?? 0);
  const pct1sGe45 = Number(raw?.pct1sGe45 ?? computed?.pct1sGe45 ?? 0);
  const min1sFps = Number(raw?.min1sFps ?? computed?.min1sFps ?? 0);
  const framesOver50ms = Number(raw?.framesOver50ms ?? computed?.framesOver50ms ?? 0);
  const framesOver50msPer10m = Number(
    raw?.framesOver50msPer10m ??
      computed?.framesOver50msPer10m ??
      (durationSec > 0 ? framesOver50ms * (600 / durationSec) : framesOver50ms),
  );
  const framesOver100ms = Number(raw?.framesOver100ms ?? computed?.framesOver100ms ?? 0);
  const spawnFramesOver50ms = Number(
    raw?.spawnFramesOver50ms ?? computed?.spawnFramesOver50ms ?? 0,
  );
  const p50Ms = Number(raw?.p50Ms ?? computed?.p50Ms ?? 0);
  const p95Ms = Number(raw?.p95Ms ?? computed?.p95Ms ?? 0);
  const p99Ms = Number(raw?.p99Ms ?? computed?.p99Ms ?? 0);
  const maxFrameMs = Number(raw?.maxFrameMs ?? computed?.maxFrameMs ?? 0);

  const maxDraws = Number(raw?.maxDraws ?? Number.NaN);
  const maxShadowDraws = Number(raw?.maxShadowDraws ?? 0);
  const maxTriangles = Number(raw?.maxTriangles ?? Number.NaN);
  const peakHeapMb = Number(raw?.peakHeapMb ?? Number.NaN);
  const peakGpuTexMb = Number(raw?.peakGpuTexMb ?? Number.NaN);
  const peakTabMemoryMb = Number(raw?.peakTabMemoryMb ?? Number.NaN);
  const histogram = raw?.histogram ?? computed?.histogram ?? null;

  const failures = [];
  if (!SCENARIO_IDS.includes(id)) failures.push(`unknown scenario id "${id}"`);
  if (durationSec < budgets.minDurationSec) {
    failures.push(`durationSec ${durationSec} < ${budgets.minDurationSec}`);
  }
  if (!histogram || !HISTOGRAM_KEYS.every((k) => Number.isFinite(Number(histogram[k])))) {
    failures.push('missing or incomplete frame-time histogram');
  }
  if (!(avgFps >= budgets.avgFpsMin)) {
    failures.push(`avgFps ${avgFps} < ${budgets.avgFpsMin} (V-PERF-009)`);
  }
  if (!(pct1sGe45 >= budgets.pct1sGe45Min)) {
    failures.push(`pct1sGe45 ${pct1sGe45}% < ${budgets.pct1sGe45Min}% (V-PERF-009)`);
  }
  if (!(min1sFps >= budgets.min1sFpsMin)) {
    failures.push(`min1sFps ${min1sFps} < ${budgets.min1sFpsMin} (V-PERF-009)`);
  }
  if (!(framesOver100ms <= budgets.framesOver100msMax)) {
    failures.push(
      `framesOver100ms ${framesOver100ms} > ${budgets.framesOver100msMax} (V-PERF-020)`,
    );
  }
  if (!(framesOver50msPer10m <= budgets.framesOver50msPer10mMax)) {
    failures.push(
      `framesOver50msPer10m ${framesOver50msPer10m.toFixed(2)} > ${budgets.framesOver50msPer10mMax} (V-PERF-020)`,
    );
  }
  if (!(spawnFramesOver50ms <= budgets.spawnFramesOver50msMax)) {
    failures.push(
      `spawnFramesOver50ms ${spawnFramesOver50ms} > ${budgets.spawnFramesOver50msMax} (V-PERF-020)`,
    );
  }
  if (!(maxDraws <= budgets.maxDrawsMax)) {
    failures.push(`maxDraws ${maxDraws} > ${budgets.maxDrawsMax} (V-PERF-024)`);
  }
  if (!(maxShadowDraws <= budgets.maxShadowDrawsMax)) {
    failures.push(`maxShadowDraws ${maxShadowDraws} > ${budgets.maxShadowDrawsMax} (V-PERF-024)`);
  }
  if (!(maxTriangles <= budgets.maxTrianglesMax)) {
    failures.push(`maxTriangles ${maxTriangles} > ${budgets.maxTrianglesMax} (V-PERF-024)`);
  }
  if (!(peakTabMemoryMb <= budgets.peakTabMemoryMbMax)) {
    failures.push(
      `peakTabMemoryMb ${peakTabMemoryMb} MB > ${budgets.peakTabMemoryMbMax} MB (V-PERF-027)`,
    );
  }
  if (!(peakHeapMb <= budgets.peakHeapMbMax)) {
    failures.push(`peakHeapMb ${peakHeapMb} MB > ${budgets.peakHeapMbMax} MB (V-PERF-027)`);
  }
  if (!(peakGpuTexMb <= budgets.peakGpuTexMbMax)) {
    failures.push(`peakGpuTexMb ${peakGpuTexMb} MB > ${budgets.peakGpuTexMbMax} MB (V-PERF-025)`);
  }

  return {
    id,
    name,
    passed: failures.length === 0,
    failures,
    metrics: {
      durationSec,
      avgFps,
      pct1sGe45,
      min1sFps,
      p50Ms,
      p95Ms,
      p99Ms,
      maxFrameMs,
      framesOver50ms,
      framesOver50msPer10m: +framesOver50msPer10m.toFixed(2),
      framesOver100ms,
      spawnFramesOver50ms,
      maxDraws,
      maxShadowDraws,
      maxTriangles,
      peakHeapMb,
      peakGpuTexMb,
      peakTabMemoryMb,
      histogram: histogram || {},
    },
  };
}

export function evaluatePerfSuite({
  scenarioResults = [],
  machine = {},
  sha = 'unknown',
  date = new Date().toISOString().slice(0, 10),
  runner = 'unknown',
  quality = 'medium',
  wallClockMinutes = 40,
  allowNonBaseline = false,
  budgets = PERF_BUDGETS,
} = {}) {
  const machineEval = evaluateMachine(machine);
  const evaluated = scenarioResults.map((r) => evaluateScenarioResult(r, budgets));
  const byId = new Map(evaluated.map((e) => [e.id, e]));

  const suiteFailures = [];
  for (const id of SCENARIO_IDS) {
    if (!byId.has(id)) suiteFailures.push(`missing scenario result for ${id}`);
  }
  if (wallClockMinutes > budgets.maxSuiteMinutes) {
    suiteFailures.push(
      `suite wallClockMinutes ${wallClockMinutes.toFixed(1)} > ${budgets.maxSuiteMinutes} min (V-PERF-005)`,
    );
  }
  for (const sc of evaluated) {
    for (const f of sc.failures) suiteFailures.push(`${sc.id} (${sc.name}): ${f}`);
  }

  const budgetsMet = suiteFailures.length === 0;
  const countsTowardBudgets = machineEval.countsTowardBudgets;
  const ok = budgetsMet && (countsTowardBudgets || allowNonBaseline);

  if (!countsTowardBudgets && !allowNonBaseline) {
    suiteFailures.push(machineEval.reason);
  }

  return {
    ok,
    budgetsMet,
    countsTowardBudgets,
    allowNonBaseline,
    date,
    sha,
    runner,
    quality,
    wallClockMinutes,
    machine: { ...machine, ...machineEval },
    scenarios: SCENARIO_IDS.map((id) => byId.get(id)).filter(Boolean),
    failures: suiteFailures,
  };
}

export function renderPerfReport(evaluation) {
  const lines = ['# FolkTown Performance Report', ''];

  if (!evaluation.countsTowardBudgets) {
    lines.push(
      `> [!WARNING]`,
      `> **${evaluation.machine.reason}**`,
      `> \`countsTowardBudgets: false\` — numbers from any machine other than Rithvik's MacBook Air M1 (2020) 16 GB never satisfy \`[perf]\` acceptance lines (\`V-PERF-001\`, \`V-PERF-005\`).`,
      '',
    );
  }

  const verdictLabel =
    evaluation.budgetsMet && evaluation.countsTowardBudgets
      ? 'PASS (counts toward [perf] budgets)'
      : evaluation.budgetsMet && !evaluation.countsTowardBudgets
        ? 'NON-BASELINE EARLY WARNING (does NOT count toward [perf] budgets)'
        : 'FAIL';

  lines.push(
    `- **Verdict:** ${verdictLabel}`,
    `- **Date:** ${evaluation.date}`,
    `- **Commit:** \`${evaluation.sha}\``,
    `- **Run by:** ${evaluation.runner}`,
    `- **Quality tier:** \`${evaluation.quality}\``,
    `- **Machine:** ${evaluation.machine.summary}`,
    `- **Counts toward \`[perf]\` budgets:** \`${evaluation.countsTowardBudgets}\``,
    `- **Suite duration:** ${evaluation.wallClockMinutes.toFixed(1)} min (budget <= ${PERF_BUDGETS.maxSuiteMinutes} min)`,
    '',
    '## Scenario Summary (V-PERF-009, V-PERF-020, V-PERF-024, V-PERF-025, V-PERF-027)',
    '',
    '| Scenario | Dur (s) | Avg FPS | 1s >=45 (%) | Min 1s FPS | >50ms (/10m) | >100ms | Spawn >50ms | Draws (Shadow) | Max Tris | Heap / GPU Tex / Tab (MB) | Status |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|',
  );

  for (const s of evaluation.scenarios) {
    const m = s.metrics;
    const trisM = Number.isFinite(m.maxTriangles) ? `${(m.maxTriangles / 1e6).toFixed(2)}M` : 'n/a';
    lines.push(
      `| ${s.id} · ${s.name} | ${m.durationSec} | ${m.avgFps.toFixed(1)} | ${m.pct1sGe45.toFixed(1)}% | ${m.min1sFps.toFixed(1)} | ${m.framesOver50ms} (${m.framesOver50msPer10m.toFixed(1)}) | ${m.framesOver100ms} | ${m.spawnFramesOver50ms} | ${m.maxDraws} (${m.maxShadowDraws}) | ${trisM} | ${m.peakHeapMb} / ${m.peakGpuTexMb} / ${m.peakTabMemoryMb} | ${s.passed ? 'PASS' : 'FAIL'} |`,
    );
  }

  lines.push(
    '',
    '## Frame-Time Histogram & Tail Latency',
    '',
    '| Scenario | <=8.3ms | 8.3–16.7ms | 16.7–22.2ms | 22.2–33.3ms | 33.3–50ms | 50–100ms | >100ms | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  );

  for (const s of evaluation.scenarios) {
    const m = s.metrics;
    const h = m.histogram || {};
    lines.push(
      `| ${s.id} | ${h.le8_3ms ?? 0} | ${h.le16_7ms ?? 0} | ${h.le22_2ms ?? 0} | ${h.le33_3ms ?? 0} | ${h.le50ms ?? 0} | ${h.gt50_le100ms ?? 0} | ${h.gt100ms ?? 0} | ${m.p50Ms.toFixed(1)} | ${m.p95Ms.toFixed(1)} | ${m.p99Ms.toFixed(1)} | ${m.maxFrameMs.toFixed(1)} |`,
    );
  }

  lines.push('', '## Budget Check Details', '');
  if (evaluation.failures.length === 0) {
    lines.push('All V-PERF budgets met across S1–S8.');
  } else {
    for (const f of evaluation.failures) {
      lines.push(`- **FAIL:** ${f}`);
    }
  }
  lines.push('');

  return lines.join('\n');
}
