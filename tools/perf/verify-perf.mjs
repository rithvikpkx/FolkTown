#!/usr/bin/env node
// One-command FolkTown performance suite runner and report generator (V-PERF-005, V-PERF-006, V-PERF-007).
//
// Usage:
//   pnpm verify:perf [--out docs/perf-report.md] [--json-dir data/debug/perf]
//     [--swarm-out .swarm/perf/YYYY-MM-DD.md] [--runner Rithvik] [--allow-non-baseline]
//   pnpm verify:perf --dry-run tools/perf/fixtures/pass [--out /tmp/perf-report.md]
//
// Hard safety rules (V-PERF-005 & .swarm/README.md):
//   - Refuses to run with --headless, --hidden, HEADLESS=1, CI=true, missing display, or on *.cs.purdue.edu.
//   - Live runs require a visible, maximised Chrome window on macOS/desktop and abort if the window is hidden.
//   - Any report produced on a machine other than MacBook Air M1 (2020) 16 GB sets countsTowardBudgets: false
//     and exits non-zero unless --allow-non-baseline is explicitly passed.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeFrameMetrics,
  detectHostMachine,
  evaluatePerfSuite,
  renderPerfReport,
} from './report.mjs';
import {
  SCENARIO_IDS,
  SCENARIOS,
  samplePoseAt,
  validateScenarioDefinitions,
} from './scenarios.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');

export function parsePerfCliArgs(argv) {
  const opts = {
    dryRunDir: '',
    out: path.join(ROOT, 'docs/perf-report.md'),
    swarmOut: '',
    jsonDir: path.join(ROOT, 'data/debug/perf'),
    runner: process.env.PERF_RUNNER || process.env.SWARM_AGENT || process.env.USER || 'unknown',
    sha: '',
    date: '',
    quality: 'medium',
    allowNonBaseline: false,
    hostMachine: false,
    headlessRequested: false,
    hiddenRequested: false,
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') continue;
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--allow-non-baseline') opts.allowNonBaseline = true;
    else if (a === '--host-machine') opts.hostMachine = true;
    else if (a === '--headless' || a.startsWith('--headless=')) opts.headlessRequested = true;
    else if (a === '--hidden' || a === '--minimized') opts.hiddenRequested = true;
    else if (a.startsWith('--dry-run=')) opts.dryRunDir = a.slice('--dry-run='.length);
    else if (a === '--dry-run') opts.dryRunDir = argv[++i] || '';
    else if (a.startsWith('--out=')) opts.out = a.slice('--out='.length);
    else if (a === '--out') opts.out = argv[++i] || '';
    else if (a.startsWith('--swarm-out=')) opts.swarmOut = a.slice('--swarm-out='.length);
    else if (a === '--swarm-out') opts.swarmOut = argv[++i] || '';
    else if (a.startsWith('--json-dir=')) opts.jsonDir = a.slice('--json-dir='.length);
    else if (a === '--json-dir') opts.jsonDir = argv[++i] || '';
    else if (a.startsWith('--runner=')) opts.runner = a.slice('--runner='.length);
    else if (a === '--runner') opts.runner = argv[++i] || '';
    else if (a.startsWith('--sha=')) opts.sha = a.slice('--sha='.length);
    else if (a === '--sha') opts.sha = argv[++i] || '';
    else if (a.startsWith('--date=')) opts.date = a.slice('--date='.length);
    else if (a === '--date') opts.date = argv[++i] || '';
    else if (a.startsWith('--quality=')) opts.quality = a.slice('--quality='.length);
    else if (a === '--quality') opts.quality = argv[++i] || '';
    else throw new Error(`unknown argument: ${a}`);
  }
  return opts;
}

export function checkPerfEnvironment(opts, env = process.env, host = detectHostMachine()) {
  if (
    opts.headlessRequested ||
    opts.hiddenRequested ||
    env.HEADLESS === '1' ||
    env.CHROME_HEADLESS === '1'
  ) {
    return {
      ok: false,
      reason:
        'verify:perf refuses to run headless or with the window hidden (V-PERF-005 requires a visible, maximised window)',
    };
  }

  if (opts.dryRunDir) {
    return { ok: true, reason: 'dry-run (no browser launched)' };
  }

  if (env.CI && env.CI !== '0' && env.CI !== 'false') {
    return {
      ok: false,
      reason: 'verify:perf refuses to run in CI / headless environments (V-PERF-005)',
    };
  }

  const hostname = String(host.hostname || '').toLowerCase();
  if (hostname.endsWith('.cs.purdue.edu') || hostname === 'data') {
    return {
      ok: false,
      reason: `verify:perf refuses to launch Chrome on shared server "${host.hostname}" (.swarm/README.md)`,
    };
  }

  if (host.platform === 'linux' && !env.DISPLAY && !env.WAYLAND_DISPLAY) {
    return {
      ok: false,
      reason: 'verify:perf requires an active desktop display (DISPLAY / WAYLAND_DISPLAY missing)',
    };
  }

  return { ok: true, reason: 'desktop display environment ok' };
}

function currentGitSha() {
  try {
    return execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'unknown';
  }
}

export function loadDryRunFixtures(fixtureDir, { useHostMachine = false } = {}) {
  const dir = path.resolve(fixtureDir);
  if (!fs.existsSync(dir)) {
    throw new Error(`fixture directory not found: ${dir}`);
  }

  const metaPath = path.join(dir, 'meta.json');
  const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};

  const machinePath = path.join(dir, 'machine.json');
  const machine =
    !useHostMachine && fs.existsSync(machinePath)
      ? JSON.parse(fs.readFileSync(machinePath, 'utf8'))
      : detectHostMachine();

  const scenarioResults = [];
  for (const id of SCENARIO_IDS) {
    const p = path.join(dir, `${id}.json`);
    if (fs.existsSync(p)) {
      scenarioResults.push(JSON.parse(fs.readFileSync(p, 'utf8')));
    }
  }

  return { meta, machine, scenarioResults };
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.ktx2': 'image/ktx2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

function findDesktopChrome(env = process.env) {
  const candidates = [
    env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Google Chrome binary not found (set CHROME_BIN or install stable Chrome)');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runLiveVisibleChromeSuite(opts, hostMachine) {
  const distDir = path.join(ROOT, process.env.DIST || 'packages/saltline/dist');
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error(
      `built client missing at ${distDir}/index.html — run "pnpm --filter @folktown/saltline build" first`,
    );
  }

  const chromeBin = findDesktopChrome();
  const server = http.createServer((req, res) => {
    const raw = path.posix
      .normalize(new URL(req.url || '/', 'http://127.0.0.1').pathname)
      .replace(/^(\.\.[/\\])+/, '');
    const rel = raw === '/' ? '/index.html' : raw;
    const full = path.join(distDir, rel);
    try {
      const body = fs.readFileSync(full);
      res.writeHead(200, {
        'content-type': MIME_TYPES[path.extname(full)] || 'application/octet-stream',
      });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = `http://127.0.0.1:${server.address().port}/`;
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-verify-perf-'));
  const debugPort = 9400 + Math.floor(Math.random() * 400);

  // Launch visible, maximised Chrome window (NEVER headless; V-PERF-005).
  const chrome = spawn(
    chromeBin,
    [
      '--start-maximized',
      '--window-size=1440,900',
      '--use-angle=metal',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--disable-gpu-vsync',
      '--disable-frame-rate-limit',
      '--autoplay-policy=no-user-gesture-required',
      '--no-first-run',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${profileDir}`,
      `${baseUrl}index.html?walk=1&q=${opts.quality}&noaudio=1`,
    ],
    { stdio: 'ignore' },
  );

  const tSuiteStart = performance.now();
  const scenarioResults = [];
  let gpuRenderer = '';

  try {
    let target = null;
    for (let i = 0; i < 60 && !target; i++) {
      await sleep(250);
      try {
        const list = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
        target = list.find((x) => x.type === 'page' && String(x.url).startsWith('http'));
      } catch {}
    }
    if (!target) throw new Error('Chrome DevTools target did not come up');

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r, rej) => {
      ws.onopen = r;
      ws.onerror = rej;
    });
    let seq = 0;
    const pending = new Map();
    ws.onmessage = (msg) => {
      const d = JSON.parse(String(msg.data));
      if (d.id && pending.has(d.id)) {
        const { resolve, reject, timer } = pending.get(d.id);
        clearTimeout(timer);
        pending.delete(d.id);
        if (d.error) reject(new Error(d.error.message));
        else resolve(d.result);
      }
    };
    const cdp = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++seq;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`CDP ${method} timed out`));
        }, 60_000);
        pending.set(id, { resolve, reject, timer });
        ws.send(JSON.stringify({ id, method, params }));
      });
    const evaluate = async (expression) => {
      const r = await cdp('Runtime.evaluate', { expression, returnByValue: true });
      if (r.exceptionDetails) {
        throw new Error(r.exceptionDetails.exception?.description || 'Runtime.evaluate failed');
      }
      return r.result?.value;
    };

    await cdp('Runtime.enable');
    await cdp('Page.enable');

    for (const sc of SCENARIOS) {
      const query = new URLSearchParams({
        q: opts.quality,
        seed: String(sc.seed),
        time: sc.timeOfDay,
        weather: sc.weather,
        mode: sc.mode,
        bots: String(sc.population.bots || 0),
        noaudio: '1',
        walk: sc.mode === 'walk' || sc.mode === 'free_roam' ? '1' : '0',
      });
      await cdp('Page.navigate', { url: `${baseUrl}index.html?${query.toString()}` });

      let ready = false;
      for (let i = 0; i < 240; i++) {
        await sleep(250);
        try {
          ready = Boolean(await evaluate('window.__ready === true'));
          if (ready) break;
        } catch {}
      }
      if (!ready) throw new Error(`${sc.id}: game page did not reach window.__ready`);

      const vis = await evaluate(
        '({ state: document.visibilityState, hidden: document.hidden, w: window.outerWidth, h: window.outerHeight })',
      );
      if (vis.hidden || vis.state !== 'visible') {
        throw new Error(
          `${sc.id}: Chrome window is hidden (${vis.state}); V-PERF-005 requires a visible maximised window`,
        );
      }

      if (!gpuRenderer) {
        gpuRenderer = String(
          (await evaluate(`(() => {
            const c = document.createElement('canvas');
            const gl = c.getContext('webgl2');
            if (!gl) return '';
            const ext = gl.getExtension('WEBGL_debug_renderer_info');
            return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
          })()`)) || '',
        );
      }

      await evaluate(`(() => {
        window.__perfFrames = [];
        window.__perfPeak = { draws: 0, shadowDraws: 0, tris: 0, heapMb: 0, gpuTexMb: 0 };
        let last = performance.now();
        const step = (now) => {
          if (!window.__perfRunning) return;
          window.__perfFrames.push(now - last);
          last = now;
          const info = window.__G?.renderer?.info;
          if (info) {
            if (info.render.calls > window.__perfPeak.draws) window.__perfPeak.draws = info.render.calls;
            if (info.render.triangles > window.__perfPeak.tris) window.__perfPeak.tris = info.render.triangles;
            const texMb = Math.round((info.memory.textures || 0) * 1.5);
            if (texMb > window.__perfPeak.gpuTexMb) window.__perfPeak.gpuTexMb = texMb;
          }
          if (performance.memory) {
            const hMb = Math.round(performance.memory.usedJSHeapSize / 1048576);
            if (hMb > window.__perfPeak.heapMb) window.__perfPeak.heapMb = hMb;
          }
          requestAnimationFrame(step);
        };
        window.__perfRunning = true;
        requestAnimationFrame((now) => { last = now; requestAnimationFrame(step); });
      })()`);

      const t0 = performance.now();
      while ((performance.now() - t0) / 1000 < sc.durationSec) {
        const elapsedSec = (performance.now() - t0) / 1000;
        const pose = samplePoseAt(sc, elapsedSec);
        const hiddenNow = await evaluate(
          'document.hidden || document.visibilityState !== "visible"',
        );
        if (hiddenNow) {
          throw new Error(
            `${sc.id}: window became hidden mid-run; V-PERF-005 requires a visible window throughout`,
          );
        }
        await evaluate(`(() => {
          if (typeof window.__setShot === 'function') {
            const T = window.__G?.terrain;
            const groundY = T && ${pose.y} < 20 ? T.heightAt(${pose.x}, ${pose.z}) : 0;
            const cam = [${pose.x}, groundY + ${pose.y}, ${pose.z}, ${pose.tx}, groundY + ${pose.ty}, ${pose.tz}];
            window.__setShot({ cam: cam.join(','), fov: 70 });
          }
        })()`);
        await sleep(1000);
      }

      const rawCapture = await evaluate(`(() => {
        window.__perfRunning = false;
        return { frames: window.__perfFrames || [], peak: window.__perfPeak || {} };
      })()`);

      const frameStats = computeFrameMetrics(rawCapture.frames);
      const peakHeapMb = rawCapture.peak.heapMb || 0;
      const peakGpuTexMb = rawCapture.peak.gpuTexMb || 0;
      const rec = {
        id: sc.id,
        name: sc.name,
        seed: sc.seed,
        timeOfDay: sc.timeOfDay,
        weather: sc.weather,
        mode: sc.mode,
        quality: opts.quality,
        ...frameStats,
        maxDraws: rawCapture.peak.draws || 0,
        maxShadowDraws: rawCapture.peak.shadowDraws || 0,
        maxTriangles: rawCapture.peak.tris || 0,
        peakHeapMb,
        peakGpuTexMb,
        peakTabMemoryMb: Math.round(peakHeapMb + peakGpuTexMb + 320),
      };
      scenarioResults.push(rec);
    }
    ws.close();
  } finally {
    chrome.kill();
    server.close();
    await sleep(400);
    fs.rmSync(profileDir, { recursive: true, force: true });
  }

  const wallClockMinutes = (performance.now() - tSuiteStart) / 60_000;
  const machine = { ...hostMachine, gpuRenderer };

  fs.mkdirSync(opts.jsonDir, { recursive: true });
  fs.writeFileSync(
    path.join(opts.jsonDir, 'machine.json'),
    `${JSON.stringify(machine, null, 2)}\n`,
  );
  for (const r of scenarioResults) {
    fs.writeFileSync(path.join(opts.jsonDir, `${r.id}.json`), `${JSON.stringify(r, null, 2)}\n`);
  }

  return { machine, scenarioResults, wallClockMinutes };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  let opts;
  try {
    opts = parsePerfCliArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`verify-perf: ${e.message}`);
    process.exit(2);
  }

  if (opts.help) {
    console.log(
      [
        'Usage:',
        '  pnpm verify:perf [--out docs/perf-report.md] [--json-dir data/debug/perf]',
        '    [--swarm-out .swarm/perf/YYYY-MM-DD.md] [--runner Rithvik] [--allow-non-baseline]',
        '  pnpm verify:perf --dry-run tools/perf/fixtures/pass [--out /tmp/perf-report.md]',
      ].join('\n'),
    );
    process.exit(0);
  }

  // Always lint scenario definitions first (V-PERF-006, V-PERF-007).
  const scenCheck = validateScenarioDefinitions(SCENARIOS);
  if (!scenCheck.ok) {
    for (const err of scenCheck.errors) console.error(`scenario error: ${err}`);
    process.exit(1);
  }

  const host = detectHostMachine();
  const envCheck = checkPerfEnvironment(opts, process.env, host);
  if (!envCheck.ok) {
    console.error(`error: ${envCheck.reason}`);
    process.exit(1);
  }

  try {
    let machine;
    let scenarioResults;
    let wallClockMinutes = 42;
    let sha = opts.sha || currentGitSha();
    let date = opts.date || new Date().toISOString().slice(0, 10);
    let runner = opts.runner;
    let quality = opts.quality;

    if (opts.dryRunDir) {
      const loaded = loadDryRunFixtures(opts.dryRunDir, { useHostMachine: opts.hostMachine });
      machine = loaded.machine;
      scenarioResults = loaded.scenarioResults;
      if (loaded.meta.wallClockMinutes !== undefined) {
        wallClockMinutes = Number(loaded.meta.wallClockMinutes);
      }
      if (!opts.sha && loaded.meta.sha) sha = loaded.meta.sha;
      if (!opts.date && loaded.meta.date) date = loaded.meta.date;
      if (loaded.meta.runner && opts.runner === (process.env.USER || 'unknown')) {
        runner = loaded.meta.runner;
      }
      if (loaded.meta.quality) quality = loaded.meta.quality;
    } else {
      const live = await runLiveVisibleChromeSuite(opts, host);
      machine = live.machine;
      scenarioResults = live.scenarioResults;
      wallClockMinutes = live.wallClockMinutes;
    }

    const evaluation = evaluatePerfSuite({
      scenarioResults,
      machine,
      sha,
      date,
      runner,
      quality,
      wallClockMinutes,
      allowNonBaseline: opts.allowNonBaseline,
    });

    const markdown = renderPerfReport(evaluation);
    if (opts.out) {
      fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
      fs.writeFileSync(opts.out, markdown);
    }
    if (opts.swarmOut) {
      fs.mkdirSync(path.dirname(path.resolve(opts.swarmOut)), { recursive: true });
      fs.writeFileSync(opts.swarmOut, markdown);
    }

    if (opts.json) {
      console.log(JSON.stringify(evaluation, null, 2));
    } else {
      console.log(
        `verify:perf: ${evaluation.ok ? 'PASS' : 'FAIL'} · ${evaluation.scenarios.filter((s) => s.passed).length}/${SCENARIO_IDS.length} scenarios passed · countsTowardBudgets=${evaluation.countsTowardBudgets} · report -> ${opts.out}`,
      );
      for (const f of evaluation.failures) {
        console.log(`  - ${f}`);
      }
    }

    process.exit(evaluation.ok ? 0 : 1);
  } catch (e) {
    console.error(`verify-perf failed: ${e.message}`);
    process.exit(1);
  }
}
