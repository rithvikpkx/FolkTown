#!/usr/bin/env node
/**
 * Stall probe: how the client's netcode recovers from a stall of the network or of the server.
 * One headless tab plays FFA on a LOCAL game server (never the live one). Every frame the tool logs
 * what the F3 net-debug panel is built from: the ServerClock's jitter and round trip, the
 * Interpolator's delay, render tick, newest tick and underruns, and NetStats; every 250 ms it keeps
 * the panel's own text as well. Around each stall it measures how far the render time falls
 * behind and how long the delay, jitter and round trip take to settle. It was written for known
 * gaps 105 (the snapshots that arrive bunched after a network stall drag the interpolation timing
 * back, so other players are drawn up to ~450 ms further in the past for seconds) and 106 (a
 * stall's gap goes into the snapshot jitter, so the interpolation delay sits at its 200 ms cap for
 * a while), to measure a change against the build before it, and to re-check later.
 *
 * Usage, from the repo root, through the heavy-job lock (a Vite build and Chrome each take a slot).
 * Build the client to measure, into a folder of its own under dist/ so two builds can sit side by
 * side (or `pnpm --filter @folktown/saltline build`, which makes packages/saltline/dist):
 *   tools/hifi/ft-lock.sh zsh -c \
 *     'cd packages/saltline && pnpm exec vite build --outDir ../../dist/saltline-after --emptyOutDir'
 * then run it, and compare it with an earlier run:
 *   tools/hifi/ft-lock.sh node tools/net/stall-probe.mjs --dist dist/saltline-before --label before
 *   tools/hifi/ft-lock.sh node tools/net/stall-probe.mjs --dist dist/saltline-after --label after \
 *     --compare dist/stall-probe/before-events.json
 * A run takes about 3.5 minutes, plus the wait for a slot. The game server always runs from the
 * working tree's source; only the client comes from --dist. To redo the summary from a run's raw
 * samples (no Chrome, no slot):
 *   node tools/net/stall-probe.mjs --reanalyse dist/stall-probe/after-raw.json \
 *     --compare dist/stall-probe/before-events.json
 *
 * The run, one tab at a time with ?netdebug (the F3 panel shown):
 *   A  ?lag=0&jitter=0: a 15 s baseline (screenshot 5 s in), then network stalls of 250, 500,
 *      1000, 1500 and 3000 ms, 10 s apart, through lagsim's transport.stall(ms) (both directions
 *      held, then released as one burst), then one more 1500 ms stall with a screenshot 0.5 s after
 *      it ends (a row of its own, so the screenshot's hitch stays out of the plain 1500 ms row).
 *   B  the same page: server stalls of 500, 1500 and 3000 ms, 10 s apart, each a SIGSTOP and then
 *      a SIGCONT to the game server this run started.
 *   C  a fresh page at ?lag=150&jitter=40: a 30 s baseline with ordinary jitter and no stall (the
 *      jitter and delay distributions), then a 1500 ms network stall and, 10 s later, a 1500 ms
 *      server stall.
 * For each stall it reports the baselines (medians over the 3 s before it) of the render lag
 * ((newest tick - render tick) x tick), delay, jitter and round trip; from the burst that ends the
 * stall, each one's peak and the time until it is back within ±35 ms, ±10 %, ±5 ms and ±10 ms of
 * its baseline and stays there for 1 s; the time the delay sits at its 200 ms cap; the underruns;
 * the render-tick jumps (a frame's step more than 3 ticks past the frame's time, or backwards); for
 * a network stall the render time's error against a steady 60 Hz line through the 3 s before it
 * (devMs); for a server stall the re-anchor after the ticks the server dropped and what the server
 * did after SIGCONT; and the F3 panel's text at the baseline and 0.5, 1, 2 and 4 s after.
 *
 * Options (paths are relative to the repo root):
 *   --dist DIR          the Saltline build to serve; required for a run
 *   --label NAME        names the outputs (letters, digits, . _ -); required for a run
 *   --out DIR           where the outputs go, default dist/stall-probe (git ignores dist/). Paths
 *                       in the repo that git does not ignore, tracked files among them, are
 *                       refused, so a run never writes over the sources
 *   --compare FILE      another run's <label>-events.json (or -raw.json): adds a table of the two
 *                       runs side by side
 *   --reanalyse FILE    redoes the summary from a <label>-raw.json, without Chrome; --out defaults
 *                       to that file's folder
 *   --phases ABC        which phases to run, default ABC
 *   --game-port N       the local game server's port, default 9271
 *   --web-port N        the page server's port, default 9272
 *   --players N         seats in the room, this tab's included, filled with bots; default 8
 *   --arena ID          the arena every match is pinned to, default belltower
 *   --headful           shows the window
 *   --no-isolate        serves without cross-origin isolation (performance.now() steps of 100 µs
 *                       rather than 5 µs)
 *   --help              prints the usage
 * Outputs, in --out: <label>-raw.json (every frame's row, snapshot arrival, pong and F3 text),
 * <label>-events.json (the numbers per stall and per baseline window, which --compare reads),
 * <label>.md (the tables and F3 quotes, also printed to stdout) and two screenshots with the F3
 * panel, <label>-A-baseline.png and <label>-A-net1500-plus0.5s.png. Progress goes to stderr.
 *
 * Safety. Everything runs on this machine. The game server is browser-kit.mjs's startGame child
 * (the server's own modules from the working tree, on 127.0.0.1:--game-port, with COLLISION_DIR
 * set to the build's campus/hifi as tabs.mjs does, so the world hashes match); the page server
 * listens on 127.0.0.1:--web-port; both ports must be free. A server stall signals that child and
 * nothing else: the pid must be the one listener on --game-port, the child this run spawned, and
 * running this checkout's browser-kit.mjs --serve-game. A detached watchdog sends SIGCONT 4 s after
 * the stall should have ended, even if the probe dies, and every way out sends SIGCONT too.
 * Chrome's profile is a temporary folder, removed at the end, as are the server and Chrome.
 *
 * Runtime names it uses in the page. A build that renames them needs this file changed; the
 * sampler reports a missing one as a problem. window.__ready; window.__net (phase, room, players,
 * remotes, session.client); on the NetClient: update (wrapped: one row per call), transport.stall
 * and transport.options (lagsim, there with ?lag=), interpolation (push(tick, players, count,
 * respawned, arrivalMs, late) wrapped; delayMs, renderTick, newestTick, buffered, underruns,
 * offset, viewTick, tickMs), clock (onPong(clientTime, serverTicks, nowMs, late) wrapped;
 * jitterMs, rttMs, minRttMs, rttJitterMs, jumps, queueTarget, dilation, stalls, held), stats
 * (snapshotRate, serverTick, inputQueueDepth, skippedTicks), match (phase, mode, arena), roster
 * and id; in the DOM, the F3 panel #net-debug (its dt and dd rows), #net-name, the Quick Play mode
 * buttons #net-qmode button[data-mode], #net-quick and #net-lobby's data-state.
 *
 * Exit 0 when the run is clean; 2 when it finished with problems, listed at the end of the .md
 * (seats missing, the F3 panel hidden, a hook missing, a phase that failed part-way; page errors
 * are listed there too, but don't change the exit code); 1 on bad options, a missing build, a
 * fatal error, or a failed analysis (the raw file is kept: fix it and use --reanalyse).
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import * as kit from './browser-kit.mjs';

/** The repo root, from this file's place in it. */
const ROOT = kit.ROOT;
/** This tool, relative to the repo root, for the re-run line in the summary. */
const SELF = relative(ROOT, fileURLToPath(import.meta.url));
/** Where the outputs go unless --out says otherwise (git ignores dist/). */
const DEFAULT_OUT = 'dist/stall-probe';
/** Per-frame columns, in order (the page writes rows of these). */
const FIELDS = [
  't', // nowMs passed to client.update (performance.now())
  'jit', // clock.jitterMs (snapshot interarrival jitter, RFC 3550) = F3 Jitter
  'rtt', // clock.rttMs = F3 RTT
  'minRtt', // clock.minRttMs
  'rttJit', // clock.rttJitterMs
  'delay', // interpolation.delayMs = F3 Interp delay
  'rt', // interpolation.renderTick (fractional)
  'nt', // interpolation.newestTick
  'buf', // interpolation.buffered
  'und', // interpolation.underruns = F3 Underruns
  'off', // interpolation.offset (private: tick - arrival/tickMs, smoothed)
  'vt', // interpolation.viewTick (rewind tick for a command sampled now)
  'snapRate', // stats.snapshotRate = F3 Snapshots
  'jumps', // clock.jumps (server tick jumps seen in pongs)
  'est', // stats.serverTick (clock's estimate) = F3 Server tick
  'queue', // stats.inputQueueDepth = F3 Input queue
  'qTarget', // clock.queueTarget = F3 Queue target
  'dil', // clock.dilation = F3 Dilation
  'skipped', // stats.skippedTicks = F3 Skipped ticks
  'stalls', // clock.stalls (stalls the clock has singled out; null on builds without it)
  'held', // clock.held (1 while the last snapshot was held after a stall; null without it)
];
const NET_STALLS = [250, 500, 1000, 1500, 3000];
const SERVER_STALLS = [500, 1500, 3000];
const GAP_MS = 10_000;
const CAP_MS = 200;
const F3_KEYS = [
  'RTT',
  'Jitter',
  'Interp delay',
  'Snapshots',
  'Underruns',
  'Corrections',
  'Snaps',
  'Server tick',
  'Input queue',
  'Queue target',
  'Dilation',
  'Skipped ticks',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const note = (s) => process.stderr.write(`[stall-probe] ${s}\n`);

// ---------------------------------------------------------------------------------------------
// Options

function options() {
  const { values: v } = parseArgs({
    options: {
      dist: { type: 'string' },
      label: { type: 'string' },
      out: { type: 'string' },
      'game-port': { type: 'string', default: '9271' },
      'web-port': { type: 'string', default: '9272' },
      players: { type: 'string', default: '8' },
      arena: { type: 'string', default: 'belltower' },
      phases: { type: 'string', default: 'ABC' },
      headful: { type: 'boolean', default: false },
      isolate: { type: 'boolean', default: true },
      reanalyse: { type: 'string' },
      compare: { type: 'string' },
      help: { type: 'boolean', default: false },
    },
    allowNegative: true,
  });
  if (v.help) {
    process.stdout.write(
      `tools/hifi/ft-lock.sh node ${SELF} --dist DIR --label NAME [--out DIR]\n` +
        '    [--compare EVENTS.json] [--phases ABC] [--game-port 9271] [--web-port 9272]\n' +
        '    [--players 8] [--arena ID] [--headful] [--no-isolate]\n' +
        `node ${SELF} --reanalyse RAW.json [--out DIR] [--compare EVENTS.json]\n` +
        `Paths are relative to the repo root; --out defaults to ${DEFAULT_OUT}. ` +
        'The header of the file says more.\n',
    );
    process.exit(0);
  }
  const at = (p) => resolve(ROOT, p);
  const o = {
    label: v.label ?? null,
    out: v.out ? at(v.out) : null,
    dist: v.dist ? at(v.dist) : null,
    distArg: v.dist ?? null,
    gamePort: Number(v['game-port']),
    webPort: Number(v['web-port']),
    players: Number(v.players),
    arena: v.arena,
    phases: v.phases.toUpperCase(),
    headful: v.headful,
    isolate: v.isolate,
    reanalyse: v.reanalyse ? at(v.reanalyse) : null,
    compare: v.compare ? at(v.compare) : null,
  };
  if (o.reanalyse) return o;
  o.out ??= at(DEFAULT_OUT);
  for (const k of ['dist', 'label']) {
    if (!o[k]) throw new Error(`--${k} is required (see --help)`);
  }
  if (!/^[A-Za-z0-9._-]+$/.test(o.label)) throw new Error('--label: letters, digits, . _ - only');
  if (!existsSync(join(o.dist, 'index.html'))) throw new Error(`no build in ${o.dist}`);
  checkWritable(o.out, [
    `${o.label}-raw.json`,
    `${o.label}-events.json`,
    `${o.label}.md`,
    `${o.label}-A-baseline.png`,
    `${o.label}-A-net1500-plus0.5s.png`,
  ]);
  return o;
}

/**
 * Throws unless `dir` and the files `names` in it can be written without touching the sources:
 * outside the repo, or paths git ignores (git never counts a tracked file as ignored). Without git,
 * only paths under dist/ pass.
 */
function checkWritable(dir, names) {
  for (const p of [dir, ...names.map((n) => join(dir, n))]) {
    const rel = relative(ROOT, p);
    if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) continue;
    let ignored;
    try {
      execFileSync('git', ['--no-optional-locks', 'check-ignore', '-q', '--', rel || '.'], {
        cwd: ROOT,
        stdio: 'ignore',
      });
      ignored = true;
    } catch (err) {
      ignored = err.status === 1 ? false : rel.split(sep)[0] === 'dist';
    }
    if (!ignored) {
      throw new Error(
        `${rel || '.'} is in the repo and git doesn't ignore it: pick an --out under dist/ ` +
          'or outside the repo',
      );
    }
  }
}

// ---------------------------------------------------------------------------------------------
// In the page (stringified; self-contained)

/** Wraps the client's per-frame update (and snapshot / pong handling) to log rows. */
function pageInstall(fields) {
  if (window.__probe) return { error: 'installed already' };
  const cl = window.__net?.session?.client;
  const ip = cl?.interpolation;
  const ck = cl?.clock;
  const st = cl?.stats;
  if (!cl || !ip || !ck || !st) return { error: 'no online client with interpolation/clock/stats' };
  const num = (v) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : null;
  const P = {
    rows: [],
    snaps: [],
    pongs: [],
    f3: [],
    marks: [],
    cl,
    tickMs: ip.tickMs ?? ck.tickMs,
    err: null,
    missing: [],
  };
  const get = {
    t: (n) => n,
    jit: () => ck.jitterMs,
    rtt: () => ck.rttMs,
    minRtt: () => ck.minRttMs,
    rttJit: () => ck.rttJitterMs,
    delay: () => ip.delayMs,
    rt: () => ip.renderTick,
    nt: () => ip.newestTick,
    buf: () => ip.buffered,
    und: () => ip.underruns,
    off: () => ip.offset,
    vt: () => ip.viewTick,
    snapRate: () => st.snapshotRate,
    jumps: () => ck.jumps,
    est: () => st.serverTick,
    queue: () => st.inputQueueDepth,
    qTarget: () => ck.queueTarget,
    dil: () => ck.dilation,
    skipped: () => st.skippedTicks,
    stalls: () => ck.stalls,
    held: () => (typeof ck.held === 'boolean' ? Number(ck.held) : null),
  };
  const readers = fields.map((f) => get[f] ?? (() => null));
  for (const f of fields) if (!get[f]) P.missing.push(f);
  const update = cl.update;
  if (typeof update !== 'function') return { error: 'client.update is not a function' };
  cl.update = function (...args) {
    const r = update.apply(this, args);
    try {
      const row = new Array(readers.length);
      for (let i = 0; i < readers.length; i++) row[i] = num(readers[i](args[0]));
      P.rows.push(row);
    } catch (e) {
      if (!P.err) P.err = String(e);
    }
    return r;
  };
  if (cl.update === update) return { error: 'client.update is read-only' };
  const push = ip.push;
  if (typeof push === 'function') {
    // push(tick, players, count, respawned, arrivalMs, late)
    ip.push = function (...args) {
      const [tick, , , , arrivalMs, late] = args;
      P.snaps.push([num(arrivalMs), tick, late ? 1 : 0]);
      return push.apply(this, args);
    };
  } else P.missing.push('interpolation.push');
  const onPong = ck.onPong;
  if (typeof onPong === 'function') {
    ck.onPong = function (...args) {
      const [clientTime, serverTicks, nowMs, late] = args;
      const j = ck.jumps;
      const r = onPong.apply(this, args);
      P.pongs.push([
        num(nowMs),
        num(serverTicks),
        num(nowMs - clientTime),
        late ? 1 : 0,
        ck.jumps - j,
        num(ck.rttMs),
      ]);
      return r;
    };
  } else P.missing.push('clock.onPong');
  const f3Text = () => {
    const root = document.getElementById('net-debug');
    if (!root) return 'no #net-debug';
    if (root.hidden) return 'hidden';
    const state = root.querySelector('.net-debug-k span')?.textContent ?? '';
    const parts = [`Net ${state}`];
    for (const dt of root.querySelectorAll('dt')) {
      parts.push(`${dt.textContent}: ${dt.nextElementSibling?.textContent ?? ''}`);
    }
    return parts.join(' | ');
  };
  // The panel refreshes every 250 ms; polling at 50 ms and keeping each change records every
  // refresh within 50 ms of when it was shown.
  let last = '';
  P.f3Timer = setInterval(() => {
    const s = f3Text();
    if (s !== last) {
      last = s;
      P.f3.push([num(performance.now()), s]);
    }
  }, 50);
  window.__probe = P;
  return {
    ok: true,
    tickMs: P.tickMs,
    missing: P.missing,
    f3: f3Text(),
    stall: typeof cl.transport?.stall === 'function',
  };
}

/** A network stall through lagsim: both directions held for `ms`, released as one burst. */
function pageNetStall(ms, name) {
  const P = window.__probe;
  const tr = window.__net?.session?.client?.transport;
  if (typeof tr?.stall !== 'function') return { error: 'the transport has no stall() (no ?lag=?)' };
  const t = performance.now();
  tr.stall(ms);
  const m = { kind: 'net', name, ms, tStart: t, tEnd: t + ms };
  P.marks.push(m);
  return m;
}

const STATE = `JSON.stringify((() => {
  const n = window.__net;
  const cl = n?.session?.client;
  const panel = document.getElementById('net-debug');
  let lag = null;
  try { lag = cl?.transport?.options ?? null; } catch {}
  return {
    phase: n?.phase ?? null,
    match: cl?.match?.phase ?? null,
    mode: cl?.match?.mode ?? null,
    arena: cl?.match?.arena ?? null,
    room: n?.room ?? null,
    players: n?.players ?? 0,
    remotes: n?.remotes ?? 0,
    lobby: document.getElementById('net-lobby')?.dataset.state ?? null,
    buffered: cl?.interpolation?.buffered ?? null,
    snapRate: cl?.stats?.snapshotRate ?? null,
    tickMs: cl?.interpolation?.tickMs ?? null,
    f3Visible: !!panel && !panel.hidden,
    stall: typeof cl?.transport?.stall === 'function',
    lag,
    isolated: globalThis.crossOriginIsolated === true,
  };
})())`;

const quickPlay = (name) => `(() => {
  const input = document.getElementById('net-name');
  input.value = ${JSON.stringify(name)};
  input.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('#net-qmode button[data-mode="ffa"]')?.click();
  document.getElementById('net-quick').click();
  return 1;
})()`;

// ---------------------------------------------------------------------------------------------
// Processes

function listeners(port) {
  try {
    return execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .trim()
      .split('\n')
      .filter(Boolean)
      .map(Number);
  } catch {
    return [];
  }
}

/** The game server's pid, checked: the one listener on the port, our child, this checkout's kit. */
function serverPid(o, child, kitRoot) {
  const pids = listeners(o.gamePort);
  if (pids.length !== 1) throw new Error(`expected one listener on ${o.gamePort}, found [${pids}]`);
  const pid = pids[0];
  if (pid !== child.pid) throw new Error(`listener ${pid} is not the spawned server ${child.pid}`);
  const cmd = execFileSync('ps', ['-o', 'command=', '-p', String(pid)], {
    encoding: 'utf8',
  }).trim();
  const want = `${join(kitRoot, 'tools/net/browser-kit.mjs')} --serve-game`;
  if (!cmd.includes(want)) throw new Error(`pid ${pid} runs "${cmd}", not ${want}`);
  return { pid, cmd };
}

/** The pid currently SIGSTOPped, so every way out resumes it. */
const stopped = { pid: null };
function resumeStopped() {
  if (stopped.pid === null) return;
  try {
    process.kill(stopped.pid, 'SIGCONT');
  } catch {}
  stopped.pid = null;
}

/**
 * A detached watchdog that SIGCONTs `pid` after `ms` even if this process dies meanwhile (the
 * server then sees its stdin close and drains). Killed once the stall ends normally.
 */
function spawnGuard(pid, ms) {
  const g = spawn(
    process.execPath,
    ['-e', `setTimeout(() => { try { process.kill(${pid}, 'SIGCONT'); } catch {} }, ${ms});`],
    { detached: true, stdio: 'ignore' },
  );
  g.unref();
  return g;
}

// ---------------------------------------------------------------------------------------------
// The run

async function openJoin(ctx, query, name) {
  const { o, kit, launch } = ctx;
  const server = encodeURIComponent(`ws://127.0.0.1:${o.gamePort}`);
  const url = `http://127.0.0.1:${o.webPort}/index.html?server=${server}&${query}&netdebug`;
  note(`${name}: opening ${url}`);
  const tab = await launch.open(url);
  ctx.tab = tab;
  tab.url = url;
  tab.dialogs = [];
  tab.on('Page.javascriptDialogOpening', (p) => {
    tab.dialogs.push(`${p.type}: ${p.message}`);
    tab.send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
  });
  const t0 = Date.now();
  if (!(await kit.until(tab, 'window.__ready === true', 120_000))) {
    throw new Error(`${name}: the game never became ready`);
  }
  const readyS = (Date.now() - t0) / 1000;
  await tab.ev(quickPlay('Stall Probe'));
  await kit.until(
    tab,
    `window.__net?.phase === 'joined' || ` +
      `document.getElementById('net-lobby')?.dataset.state === 'error'`,
    90_000,
  );
  let st = JSON.parse(await tab.ev(STATE));
  if (st.phase !== 'joined') throw new Error(`${name}: could not join: ${JSON.stringify(st)}`);
  note(`${name}: ready in ${readyS.toFixed(1)} s, joined room ${st.room}; waiting for live play`);
  await kit.until(
    tab,
    `window.__net.session?.client?.match?.phase === 'live' && window.__net.players >= ${o.players}`,
    90_000,
  );
  await kit.until(
    tab,
    `(() => { const c = window.__net?.session?.client; ` +
      `return !!c && c.interpolation.buffered > 0 && c.stats.snapshotRate > 20; })()`,
    30_000,
  );
  st = JSON.parse(await tab.ev(STATE));
  if (st.match !== 'live')
    throw new Error(`${name}: the match never went live: ${JSON.stringify(st)}`);
  if (st.players < o.players)
    ctx.raw.problems.push(`${name}: only ${st.players} of ${o.players} seats`);
  if (!st.f3Visible) ctx.raw.problems.push(`${name}: the F3 panel is not visible`);
  await sleep(5000); // rigs spawned, the clock and interpolation settled
  const inst = await tab.ev(`(${pageInstall})(${JSON.stringify(FIELDS)})`);
  if (!inst?.ok) throw new Error(`${name}: sampler: ${inst?.error ?? 'failed'}`);
  if (inst.missing.length) ctx.raw.problems.push(`${name}: sampler missing ${inst.missing}`);
  await sleep(1000);
  const n = await tab.ev('window.__probe.rows.length');
  if (!(n > 10)) throw new Error(`${name}: sampler logged ${n} rows in 1 s`);
  note(`${name}: sampling (${n} rows/s, tick ${inst.tickMs} ms); F3: ${inst.f3.slice(0, 80)}…`);
  return { tab, state: { ...st, readyS } };
}

async function mark(tab, kind, name) {
  return tab.ev(
    `(() => { const m = { kind: ${JSON.stringify(kind)}, name: ${JSON.stringify(name)}, ` +
      `t: performance.now() }; window.__probe.marks.push(m); return m.t; })()`,
  );
}

async function netStall(tab, ms, name) {
  const m = await tab.ev(`(${pageNetStall})(${ms}, ${JSON.stringify(name)})`);
  if (m?.error) throw new Error(`${name}: ${m.error}`);
  note(`${name}: network stall ${ms} ms`);
  return m;
}

async function serverStall(ctx, tab, ms, name) {
  const srv = serverPid(ctx.o, ctx.gameChild, ctx.kit.ROOT);
  const m = { kind: 'server', name, ms, pid: srv.pid };
  let guard = null;
  try {
    guard = spawnGuard(srv.pid, ms + 4000);
    const a = await tab.ev('performance.now()');
    process.kill(srv.pid, 'SIGSTOP');
    stopped.pid = srv.pid;
    const n0 = performance.now();
    const b = await tab.ev('performance.now()');
    await sleep(Math.max(0, ms - (performance.now() - n0) - 3));
    const c = await tab.ev('performance.now()');
    process.kill(srv.pid, 'SIGCONT');
    stopped.pid = null;
    const n1 = performance.now();
    const d = await tab.ev('performance.now()');
    Object.assign(m, {
      tStart: (a + b) / 2,
      tEnd: (c + d) / 2,
      startErrMs: (b - a) / 2,
      endErrMs: (d - c) / 2,
      stoppedMs: n1 - n0,
    });
  } finally {
    resumeStopped();
    try {
      guard?.kill('SIGKILL');
    } catch {}
  }
  await tab.ev(`window.__probe.marks.push(${JSON.stringify(m)}), 1`);
  note(`${name}: server SIGSTOP ${m.stoppedMs.toFixed(0)} ms (pid ${srv.pid})`);
  return m;
}

async function takeShot(ctx, tab, name) {
  const a = await tab.ev('performance.now()');
  const file = await ctx.kit.shot(tab, ctx.o.out, `${ctx.o.label}-${name}.png`);
  const b = await tab.ev('performance.now()');
  const m = { kind: 'shot', name, tStart: a, tEnd: b, file };
  await tab.ev(`window.__probe.marks.push(${JSON.stringify(m)}), 1`);
  ctx.raw.shots.push(m);
  note(`screenshot ${file} (${(b - a).toFixed(0)} ms)`);
  return file;
}

async function collect(ctx, tab, name, query, state) {
  const n = await tab.ev('window.__probe ? window.__probe.rows.length : 0');
  const rows = [];
  for (let i = 0; i < n; i += 2000) {
    const part = await tab.ev(`JSON.stringify(window.__probe.rows.slice(${i}, ${i + 2000}))`);
    for (const r of JSON.parse(part)) rows.push(r);
  }
  const rest = JSON.parse(
    await tab.ev(`JSON.stringify((() => {
      const P = window.__probe;
      if (!P) return {};
      const cl = window.__net?.session?.client;
      let lag = null;
      try { lag = cl?.transport?.options ?? null; } catch {}
      return {
        snaps: P.snaps, pongs: P.pongs, f3: P.f3, marks: P.marks, tickMs: P.tickMs,
        err: P.err, missing: P.missing, sameClient: cl === P.cl,
        netPhase: window.__net?.phase ?? null, lag,
        roster: (cl?.roster ?? []).map((e) => ({ id: e.id, bot: !!e.bot })),
        self: cl?.id ?? null, room: window.__net?.room ?? null,
        match: cl?.match ? { phase: cl.match.phase, mode: cl.match.mode, arena: cl.match.arena } : null,
      };
    })())`),
  );
  const ph = {
    name,
    query,
    url: tab.url,
    state,
    rows,
    ...rest,
    logs: [...tab.logs],
    dialogs: tab.dialogs,
  };
  ctx.raw.phases.push(ph);
  note(
    `${name}: collected ${rows.length} rows, ${ph.snaps?.length ?? 0} snapshots, ${ph.f3?.length ?? 0} F3 texts`,
  );
  return ph;
}

async function closeTab(ctx, tab) {
  if (!tab || tab.closed) return;
  tab.closed = true;
  try {
    await ctx.launch.browser.send('Target.closeTarget', { targetId: tab.target });
  } catch {}
  try {
    tab.close();
  } catch {}
  try {
    await ctx.launch.browser.send('Target.disposeBrowserContext', {
      browserContextId: tab.context,
    });
  } catch {}
  if (ctx.tab === tab) ctx.tab = null;
}

/** Runs `fn`, then collects the page's samples even if `fn` failed part-way. */
async function phase(ctx, name, query, fn) {
  let tab = null;
  let state = null;
  try {
    ({ tab, state } = await openJoin(ctx, query, name));
    await fn(tab);
  } catch (err) {
    ctx.raw.problems.push(`${name}: ${err?.stack ?? err}`);
    note(`${name} failed: ${err?.message ?? err}`);
  } finally {
    resumeStopped();
    if (tab) {
      try {
        await collect(ctx, tab, name, query, state);
      } catch (err) {
        ctx.raw.problems.push(`${name}: collect: ${err?.message ?? err}`);
      }
      await closeTab(ctx, tab);
    }
  }
}

function git(root, args) {
  try {
    return execFileSync('git', ['--no-optional-locks', ...args], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

async function run(o) {
  mkdirSync(o.out, { recursive: true });
  const kids = [];
  const dirs = [];
  process.on('exit', resumeStopped);
  kit.onExit(kids, dirs);
  const dirty = git(ROOT, ['status', '--porcelain', '--untracked-files=no']);
  // Each line trimmed alike (git() trims the whole output, so only the first line's would be).
  const dirtyFiles = dirty ? dirty.split('\n').map((l) => l.trim()) : [];
  const raw = {
    meta: {
      label: o.label,
      dist: o.dist,
      distArg: o.distArg,
      distBuiltAt: statSync(join(o.dist, 'index.html')).mtime.toISOString(),
      root: ROOT,
      kitRoot: kit.ROOT,
      commit: git(ROOT, ['rev-parse', '--short', 'HEAD']),
      branch: git(ROOT, ['rev-parse', '--abbrev-ref', 'HEAD']),
      dirtyFiles: dirtyFiles.slice(0, 40),
      startedAt: new Date().toISOString(),
      node: process.version,
      gamePort: o.gamePort,
      webPort: o.webPort,
      players: o.players,
      arena: o.arena,
      phases: o.phases,
      isolate: o.isolate,
      headful: o.headful,
      argv: process.argv.slice(2),
    },
    fields: FIELDS,
    phases: [],
    shots: [],
    problems: [],
    server: {},
  };
  const ctx = { o, kit, raw, launch: null, tab: null, gameChild: null };
  let game = null;
  let web = null;
  let prof = null;
  let fatal = null;
  try {
    for (const p of [o.gamePort, o.webPort]) {
      const pids = listeners(p);
      if (pids.length) throw new Error(`port ${p} is in use (pids ${pids})`);
    }
    note(
      `game server on ${o.gamePort} (ffa, ${o.arena}, bot fill ${o.players}); page on ${o.webPort}`,
    );
    // The build's own collision copy, as tools/net/tabs.mjs does, so the server's world hash matches
    // the page's (a mismatch is refused with 4003) even if the build is older than the sources.
    const own = join(o.dist, 'campus/hifi');
    const collision = existsSync(join(own, 'collision.json')) ? { COLLISION_DIR: own } : {};
    raw.server.collisionDir = collision.COLLISION_DIR ?? '(server default: the sources)';
    game = kit.startGame(
      {
        gamePort: o.gamePort,
        webPort: o.webPort,
        players: o.players,
        mode: 'ffa',
        arena: o.arena,
        env: {
          MAX_JOINS_PER_IP: '1000',
          MAX_ROOMS_PER_IP: '8',
          MAX_PRIVATE_ROOMS_PER_IP: '8',
          ...collision,
        },
      },
      kids,
    );
    ctx.gameChild = kids[kids.length - 1];
    if (!(await game.healthy(60_000)))
      throw new Error(`the game server did not start: ${game.failure()}`);
    raw.server.pid = ctx.gameChild.pid;
    raw.server.check = serverPid(o, ctx.gameChild, kit.ROOT);
    web = await kit.servePage(o.dist, o.webPort, o.isolate);
    prof = mkdtempSync(join(tmpdir(), 'ft-stall-probe-'));
    dirs.push(prof);
    ctx.launch = await kit.launchChrome({ headful: o.headful }, prof, kids);

    if (o.phases.includes('A') || o.phases.includes('B')) {
      const name = o.phases.includes('A') ? (o.phases.includes('B') ? 'AB' : 'A') : 'B';
      await phase(ctx, name, 'lag=0&jitter=0', async (tab) => {
        if (o.phases.includes('A')) {
          await mark(tab, 'window-start', 'A baseline');
          await sleep(5000);
          await takeShot(ctx, tab, 'A-baseline');
          await sleep(10_000);
          await mark(tab, 'window-end', 'A baseline');
          for (const ms of NET_STALLS) {
            await netStall(tab, ms, `A net ${ms}`);
            await sleep(ms + GAP_MS);
          }
          await netStall(tab, 1500, 'A net 1500 + shot');
          await sleep(1500 + 500);
          await takeShot(ctx, tab, 'A-net1500-plus0.5s');
          await sleep(GAP_MS - 500);
        } else {
          await sleep(10_000);
        }
        if (o.phases.includes('B')) {
          await sleep(5000);
          for (const ms of SERVER_STALLS) {
            await serverStall(ctx, tab, ms, `B server ${ms}`);
            await sleep(GAP_MS);
          }
        }
      });
    }
    if (o.phases.includes('C')) {
      await phase(ctx, 'C', 'lag=150&jitter=40', async (tab) => {
        await mark(tab, 'window-start', 'C baseline');
        await sleep(30_000);
        await mark(tab, 'window-end', 'C baseline');
        await netStall(tab, 1500, 'C net 1500');
        await sleep(1500 + GAP_MS);
        await serverStall(ctx, tab, 1500, 'C server 1500');
        await sleep(GAP_MS);
      });
    }
  } catch (err) {
    fatal = err;
    raw.problems.push(`fatal: ${err?.stack ?? err}`);
  } finally {
    resumeStopped();
    if (ctx.tab) await closeTab(ctx, ctx.tab);
    if (game) {
      raw.server.log = game.log
        .filter((l) => /metrics|skip|late|stall|error|warn/i.test(l))
        .slice(-40);
      raw.server.logTail = game.log.slice(-15);
    }
    try {
      web?.close();
    } catch {}
    await kit.stopChrome(ctx.launch, prof);
    if (game) await game.stop();
    raw.meta.endedAt = new Date().toISOString();
  }
  const rawFile = join(o.out, `${o.label}-raw.json`);
  writeFileSync(rawFile, JSON.stringify(raw));
  note(`wrote ${rawFile}`);
  return { raw, fatal, rawFile };
}

// ---------------------------------------------------------------------------------------------
// Analysis

const fin = (a) => a.filter((v) => Number.isFinite(v));
function quantile(a, q) {
  const s = fin(a).sort((x, y) => x - y);
  if (!s.length) return Number.NaN;
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}
const median = (a) => quantile(a, 0.5);
function mean(a) {
  const s = fin(a);
  return s.length ? s.reduce((x, y) => x + y, 0) / s.length : Number.NaN;
}
function maxOf(a) {
  return fin(a).reduce((x, y) => Math.max(x, y), Number.NEGATIVE_INFINITY);
}
function minOf(a) {
  return fin(a).reduce((x, y) => Math.min(x, y), Number.POSITIVE_INFINITY);
}
function dist(a) {
  const s = fin(a);
  return {
    n: s.length,
    mean: mean(s),
    median: median(s),
    p90: quantile(s, 0.9),
    p99: quantile(s, 0.99),
    min: s.length ? minOf(s) : Number.NaN,
    max: s.length ? maxOf(s) : Number.NaN,
  };
}
function linfit(xs, ys) {
  const pts = xs
    .map((x, i) => [x, ys[i]])
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (pts.length < 10) return null;
  const mx = mean(pts.map((p) => p[0]));
  const my = mean(pts.map((p) => p[1]));
  let sxx = 0;
  let sxy = 0;
  for (const [x, y] of pts) {
    sxx += (x - mx) * (x - mx);
    sxy += (x - mx) * (y - my);
  }
  if (!(sxx > 0)) return null;
  const b = sxy / sxx;
  return { a: my - b * mx, b };
}
/**
 * Time from `from` until the value is within tolerance and stays so for `holdMs` (null: never
 * within the window).
 */
function settleTime(rows, from, to, get, ok, holdMs = 1000) {
  let start = null;
  for (const r of rows) {
    if (r.t < from) continue;
    if (r.t >= to) break;
    const v = get(r);
    if (!(Number.isFinite(v) && ok(v))) {
      start = null;
      continue;
    }
    if (start === null) start = r.t;
    if (r.t - start >= holdMs) return start - from;
  }
  return null;
}

function rowsOf(ph, fields) {
  const tickMs = ph.tickMs;
  return (ph.rows ?? []).map((r) => {
    const o = {};
    for (let i = 0; i < fields.length; i++) o[fields[i]] = r[i] ?? Number.NaN;
    o.lag = (o.nt - o.rt) * tickMs;
    return o;
  });
}

function lastBefore(rows, t) {
  let x = null;
  for (const r of rows) {
    if (r.t >= t) break;
    x = r;
  }
  return x;
}
function firstFrom(rows, t) {
  for (const r of rows) if (r.t >= t) return r;
  return null;
}
function f3At(ph, t) {
  let x = null;
  for (const e of ph.f3 ?? []) {
    if (e[0] > t) break;
    x = e;
  }
  return x ? { at: x[0], text: x[1] } : null;
}

function analyseEvent(ev, rows, ph, next) {
  const tickMs = ph.tickMs;
  const snaps = ph.snaps ?? [];
  const pre = rows.filter((r) => r.t >= ev.tStart - 3000 && r.t < ev.tStart);
  const base = {
    lag: median(pre.map((r) => r.lag)),
    delay: median(pre.map((r) => r.delay)),
    jit: median(pre.map((r) => r.jit)),
    rtt: median(pre.map((r) => r.rtt)),
    off: median(pre.map((r) => r.off)),
  };
  // The burst: the snapshot that ends the longest silence around the stall.
  const near = snaps.filter((s) => s[0] >= ev.tStart - 500 && s[0] <= ev.tEnd + 3000);
  let silence = Number.NaN;
  let tBurst = Number.NaN;
  let lastPre = null;
  let firstPost = null;
  for (let i = 1; i < near.length; i++) {
    const g = near[i][0] - near[i - 1][0];
    if (Number.isNaN(silence) || g > silence) {
      silence = g;
      tBurst = near[i][0];
      lastPre = near[i - 1];
      firstPost = near[i];
    }
  }
  if (!Number.isFinite(tBurst)) tBurst = ev.tEnd;
  const burstN = snaps.filter((s) => s[0] >= tBurst && s[0] < tBurst + 50).length;
  const end = Math.min(next, tBurst + GAP_MS);
  const post = rows.filter((r) => r.t >= tBurst && r.t < end);
  const exc = (get, b) => maxOf(post.map((r) => get(r) - b));

  let capMs = 0;
  for (let i = 0; i < post.length; i++) {
    if (post[i].delay >= CAP_MS - 0.01) capMs += (post[i + 1]?.t ?? end) - post[i].t;
  }
  const u0 = lastBefore(rows, ev.tStart);
  const u1 = lastBefore(rows, tBurst);
  const uEnd = post.at(-1);

  // Render tick jumps after the burst: backwards, or over 3 ticks beyond the frame's own time.
  const jumps = [];
  let prev = u1;
  for (const r of post) {
    if (prev && Number.isFinite(r.rt) && Number.isFinite(prev.rt)) {
      const d = r.rt - prev.rt;
      const ex = d - (r.t - prev.t) / tickMs;
      if (d < -0.01 || ex > 3) jumps.push({ at: r.t - tBurst, d, ex });
    }
    prev = r;
  }

  // The render time's error against where it should be, ms: renderTick minus a line through the 3 s
  // before the stall. The line's slope is fixed at the server's tick rate, 1 tick per tickMs of
  // wall time (server and page run on one machine clock; the baseline windows' snapshot ticks vs
  // arrival confirm it, srvSpeed), and its intercept is the median render offset over those 3 s.
  // A slope fitted over just 3 s came out 0.9965-1.0018x in the BEFORE run, i.e. up to +-35 ms of
  // fake error 10 s on; that variant is kept in the events file as devFit* / fitSpeed.
  const c = median(pre.map((r) => r.rt - r.t / tickMs));
  const dev = (r) => (Number.isFinite(c) ? (r.rt - r.t / tickMs - c) * tickMs : Number.NaN);
  const fit = linfit(
    pre.map((r) => r.t),
    pre.map((r) => r.rt),
  );
  const devFit = (r) => (fit ? (r.rt - (fit.a + fit.b * r.t)) * tickMs : Number.NaN);
  const peakOf = (fn, from) => {
    let p = Number.NaN;
    for (const r of rows) {
      if (r.t < from) continue;
      if (r.t >= end) break;
      const v = fn(r);
      if (Number.isFinite(v) && (Number.isNaN(p) || Math.abs(v) > Math.abs(p))) p = v;
    }
    return p;
  };
  const atTimes = (fn, ks) => {
    const o = {};
    for (const k of ks) {
      const r = k * 1000 < end - tBurst ? firstFrom(rows, tBurst + k * 1000) : null;
      o[k] = r ? fn(r) : Number.NaN;
    }
    return o;
  };
  const tail = rows.filter((r) => r.t >= end - 1000 && r.t < end);
  const AT = [0, 0.5, 1, 2, 4, 8];
  const devPeak = peakOf(dev, ev.tStart);
  const devAt = atTimes(dev, AT);
  const devEnd = median(tail.map(dev));
  const devNoise = quantile(
    pre.map((r) => Math.abs(dev(r))),
    0.95,
  );
  // Where the render time had got to when the burst arrived (the last frame before it).
  const devPreBurst = u1 ? dev(u1) : Number.NaN;

  // The server's tick against the wall clock, from snapshot arrivals before and after (the same
  // fixed slope; the 3 s fit is kept as tickShiftFit).
  const sp = snaps.filter((s) => s[0] >= ev.tStart - 3000 && s[0] < ev.tStart);
  const sc = median(sp.map((s) => s[1] - s[0] / tickMs));
  const sfit = linfit(
    sp.map((s) => s[0]),
    sp.map((s) => s[1]),
  );
  const sAfter = snaps.filter((s) => s[0] >= tBurst + 2000 && s[0] < end);
  const tickShift = median(sAfter.map((s) => s[1] - s[0] / tickMs - sc));
  const tickShiftFit = sfit
    ? median(sAfter.map((s) => s[1] - (sfit.a + sfit.b * s[0])))
    : Number.NaN;
  // Server stalls: the render time's error against the pre-stall line moved by the server's tick
  // shift (where it should be once the server dropped ticks), ms.
  const shiftMs = Number.isFinite(tickShift) ? tickShift * tickMs : Number.NaN;
  const devAdj = (r) => dev(r) - shiftMs;
  const devAdjAt = atTimes(devAdj, [0.5, 1, 2, 4, 8]);
  const lateSnaps = snaps.filter((s) => s[0] >= tBurst && s[0] < end && s[2]).length;
  // Server stalls: the client re-anchors its render clock with one backwards jump just after the
  // burst. Until that frame the render time still follows the old line (ahead of the shifted one
  // by about the stall), so the error is measured from the jump: the most negative jump in the
  // first 2 s after the burst.
  let reanchor = null;
  if (ev.kind === 'server') {
    let k = -1;
    for (let i = 0; i < jumps.length; i++) {
      if (jumps[i].at >= 2000) break;
      if (jumps[i].d < 0 && (k < 0 || jumps[i].ex < jumps[k].ex)) k = i;
    }
    if (k >= 0) {
      const j = jumps[k];
      const r = firstFrom(rows, tBurst + j.at);
      const land = r ? devAdj(r) : Number.NaN;
      reanchor = {
        at: j.at,
        d: j.d,
        ex: j.ex,
        overshootTicks: j.ex - tickShift,
        landMs: land,
        delay: r?.delay ?? Number.NaN,
      };
    }
  }
  // The render error shown in the tables: devMs for network stalls (from the stall's start); for
  // server stalls the same against the shifted line, from the re-anchoring jump.
  const errFn = ev.kind === 'server' ? devAdj : dev;
  const errFrom = ev.kind === 'server' ? tBurst + (reanchor?.at ?? 0) : ev.tStart;
  const errPeak = peakOf(errFn, errFrom);
  const errAt = ev.kind === 'server' ? devAdjAt : devAt;
  const firstSnaps = snaps
    .filter((s) => s[0] >= tBurst)
    .slice(0, 8)
    .map((s) => ({ at: s[0] - tBurst, tick: s[1] }));
  const pongs = (ph.pongs ?? [])
    .filter((p) => p[0] >= ev.tStart && p[0] < end)
    .map((p) => ({
      at: p[0] - tBurst,
      tick: p[1],
      rtt: p[2],
      late: p[3],
      jumped: p[4],
      rttMs: p[5],
    }));

  const f3 = {
    base: f3At(ph, ev.tStart - 500),
    0.5: f3At(ph, tBurst + 500),
    1: f3At(ph, tBurst + 1000),
    2: f3At(ph, tBurst + 2000),
    4: f3At(ph, tBurst + 4000),
  };
  const shots = (ph.marks ?? [])
    .filter((m) => m.kind === 'shot' && m.tEnd >= ev.tStart - 3000 && m.tStart < end)
    .map((m) => ({ name: m.name, at: m.tStart - tBurst, ms: m.tEnd - m.tStart }));
  const frameDts = [];
  for (let i = 1; i < post.length; i++) frameDts.push(post[i].t - post[i - 1].t);

  return {
    name: ev.name,
    kind: ev.kind,
    ms: ev.ms,
    phase: ph.name,
    stoppedMs: ev.stoppedMs ?? null,
    tStart: ev.tStart,
    tEnd: ev.tEnd,
    tBurst,
    burstAfterEndMs: tBurst - ev.tEnd,
    silenceMs: silence,
    burstN,
    winMs: end - tBurst,
    base,
    lagPeak: exc((r) => r.lag, base.lag),
    lagLow: minOf(post.map((r) => r.lag - base.lag)),
    lagSettle: settleTime(
      rows,
      tBurst,
      end,
      (r) => r.lag,
      (v) => Math.abs(v - base.lag) <= 35,
    ),
    delayPeakEx: exc((r) => r.delay, base.delay),
    delaySettle: settleTime(
      rows,
      tBurst,
      end,
      (r) => r.delay,
      (v) => Math.abs(v - base.delay) <= 0.1 * base.delay,
    ),
    jitPeakEx: exc((r) => r.jit, base.jit),
    jitSettle: settleTime(
      rows,
      tBurst,
      end,
      (r) => r.jit,
      (v) => Math.abs(v - base.jit) <= 5,
    ),
    delayPeak: maxOf(post.map((r) => r.delay)),
    capMs,
    und: {
      stall: (u1?.und ?? NaN) - (u0?.und ?? NaN),
      after: (uEnd?.und ?? NaN) - (u1?.und ?? NaN),
    },
    jumps,
    rttPeak: maxOf(post.map((r) => r.rtt)),
    rttSettle: settleTime(
      rows,
      tBurst,
      end,
      (r) => r.rtt,
      (v) => Math.abs(v - base.rtt) <= 10,
    ),
    devBasis: 'fixed slope (1 tick per tickMs), median intercept over the 3 s before the stall',
    devNoise,
    devPreBurst,
    devPeak,
    devAt,
    devSettle: settleTime(rows, tBurst, end, dev, (v) => Math.abs(v) <= 5),
    devSettle10: settleTime(rows, tBurst, end, dev, (v) => Math.abs(v) <= 10),
    devEnd,
    fitSpeed: fit ? fit.b * tickMs : Number.NaN,
    devFitPeak: peakOf(devFit, ev.tStart),
    devFitAt: atTimes(devFit, AT),
    devFitEnd: median(tail.map(devFit)),
    devAdjAt,
    devAdjSettle: settleTime(rows, tBurst, end, devAdj, (v) => Math.abs(v) <= 5),
    devAdjEnd: devEnd - shiftMs,
    lateSnaps,
    reanchor,
    err: {
      basis:
        ev.kind === 'server'
          ? 'pre-stall line moved by the tick shift, peak from the re-anchoring jump'
          : 'pre-stall line, peak from the stall start',
      peak: errPeak,
      at: errAt,
      settle: settleTime(rows, tBurst, end, errFn, (v) => Math.abs(v) <= 5),
      settle10: settleTime(rows, tBurst, end, errFn, (v) => Math.abs(v) <= 10),
      end: ev.kind === 'server' ? devEnd - shiftMs : devEnd,
      preBurst: ev.kind === 'server' ? devPreBurst - shiftMs : devPreBurst,
    },
    offDip: minOf(post.map((r) => r.off - base.off)),
    offEnd: median(rows.filter((r) => r.t >= end - 1000 && r.t < end).map((r) => r.off - base.off)),
    clockJumps: (uEnd?.jumps ?? NaN) - (u0?.jumps ?? NaN),
    skipped: (uEnd?.skipped ?? NaN) - (u0?.skipped ?? NaN),
    tickGap: lastPre && firstPost ? firstPost[1] - lastPre[1] : Number.NaN,
    tickShift,
    tickShiftFit,
    firstSnaps,
    pongs,
    f3,
    shots,
    framesAfter: { median: median(frameDts), p95: quantile(frameDts, 0.95), max: maxOf(frameDts) },
  };
}

function analysePhase(raw, ph) {
  const rows = rowsOf(ph, raw.fields);
  const marks = ph.marks ?? [];
  const events = marks
    .filter((m) => (m.kind === 'net' || m.kind === 'server') && Number.isFinite(m.tStart))
    .sort((a, b) => a.tStart - b.tStart);
  const out = { name: ph.name, query: ph.query, events: [], windows: {}, frames: null };
  events.forEach((ev, k) => {
    out.events.push(analyseEvent(ev, rows, ph, events[k + 1]?.tStart ?? Number.POSITIVE_INFINITY));
  });
  // Baseline windows (no stalls): distributions.
  const shots = marks.filter((m) => m.kind === 'shot');
  for (const s of marks.filter((m) => m.kind === 'window-start')) {
    const e = marks.find((m) => m.kind === 'window-end' && m.name === s.name);
    if (!e) continue;
    const inShot = (t) => shots.some((m) => t >= m.tStart - 50 && t < m.tEnd + 1000);
    const w = rows.filter((r) => r.t >= s.t && r.t < e.t && !inShot(r.t));
    const fit = linfit(
      w.map((r) => r.t),
      w.map((r) => r.rt),
    );
    const ws = (ph.snaps ?? []).filter((x) => x[0] >= s.t && x[0] < e.t && !inShot(x[0]));
    // The server's tick rate against the page clock: 1 s medians of tick - arrival/tickMs (robust to
    // the page's bursts), Theil-Sen slope over bin pairs at least 5 s apart.
    const bins = [];
    for (let b = s.t; b + 1000 <= e.t; b += 1000) {
      const v = ws.filter((x) => x[0] >= b && x[0] < b + 1000).map((x) => x[1] - x[0] / ph.tickMs);
      if (v.length >= 20) bins.push([b + 500, median(v)]);
    }
    const slopes = [];
    for (let i = 0; i < bins.length; i++) {
      for (let j = i + 1; j < bins.length; j++) {
        const dt = bins[j][0] - bins[i][0];
        if (dt >= 5000) slopes.push((bins[j][1] - bins[i][1]) / dt);
      }
    }
    const head = w.filter((r) => r.t < s.t + 3000);
    const tail = w.filter((r) => r.t >= e.t - 3000);
    const jumps = [];
    for (let i = 1; i < w.length; i++) {
      const d = w[i].rt - w[i - 1].rt;
      if (d < -0.01 || d - (w[i].t - w[i - 1].t) / ph.tickMs > 3) jumps.push(d);
    }
    out.windows[s.name] = {
      seconds: (e.t - s.t) / 1000,
      n: w.length,
      jit: dist(w.map((r) => r.jit)),
      delay: dist(w.map((r) => r.delay)),
      lag: dist(w.map((r) => r.lag)),
      rtt: dist(w.map((r) => r.rtt)),
      snapRate: dist(w.map((r) => r.snapRate)),
      buf: dist(w.map((r) => r.buf)),
      capMs: w.filter((r) => r.delay >= CAP_MS - 0.01).length,
      und: (w.at(-1)?.und ?? NaN) - (w[0]?.und ?? NaN),
      jumps: jumps.length,
      devSpread: fit
        ? dist(w.map((r) => Math.abs((r.rt - (fit.a + fit.b * r.t)) * ph.tickMs)))
        : null,
      rtSpeed: fit ? fit.b * ph.tickMs : Number.NaN,
      srvSpeed: slopes.length ? 1 + median(slopes) * ph.tickMs : Number.NaN,
      drift: {
        jit: [median(head.map((r) => r.jit)), median(tail.map((r) => r.jit))],
        delay: [median(head.map((r) => r.delay)), median(tail.map((r) => r.delay))],
        rtt: [median(head.map((r) => r.rtt)), median(tail.map((r) => r.rtt))],
      },
      f3: f3At(ph, e.t - 1000),
    };
  }
  const dts = [];
  for (let i = 1; i < rows.length; i++) dts.push(rows[i].t - rows[i - 1].t);
  out.frames = {
    n: rows.length,
    seconds: rows.length ? (rows.at(-1).t - rows[0].t) / 1000 : 0,
    median: median(dts),
    p95: quantile(dts, 0.95),
    p99: quantile(dts, 0.99),
    max: maxOf(dts),
    over50: dts.filter((d) => d > 50).length,
  };
  const roster = ph.roster ?? [];
  out.seats = roster.length;
  out.bots = roster.filter((e) => e.bot).length;
  out.room = ph.room ?? ph.state?.room ?? null;
  out.match = ph.match ?? null;
  out.sameClient = ph.sameClient ?? null;
  out.netPhase = ph.netPhase ?? null;
  out.lag = ph.lag ?? null;
  out.logs = (ph.logs ?? []).map((l) => String(l).split('\n')[0]).slice(0, 10);
  out.logCount = (ph.logs ?? []).length;
  out.dialogs = ph.dialogs ?? [];
  out.readyS = ph.state?.readyS ?? null;
  out.isolated = ph.state?.isolated ?? null;
  out.err = ph.err ?? null;
  return out;
}

function analyse(raw) {
  return raw.phases.map((ph) => analysePhase(raw, ph));
}

// ---------------------------------------------------------------------------------------------
// Report

const n0 = (v) => (Number.isFinite(v) ? v.toFixed(0) : '—');
const n1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : '—');
const n2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : '—');
const n4 = (v) => (Number.isFinite(v) ? v.toFixed(4) : '—');
const sgn = (v, f = n0) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${f(v)}` : '—');
const secs = (ms, win) =>
  ms === null ? `>${(win / 1000).toFixed(1)} s` : `${(ms / 1000).toFixed(2)} s`;

function f3Short(text) {
  if (!text) return '(none)';
  const parts = text.split(' | ');
  const map = new Map();
  for (const p of parts.slice(1)) {
    const i = p.indexOf(': ');
    if (i > 0) map.set(p.slice(0, i), p.slice(i + 2));
  }
  const keep = F3_KEYS.filter((k) => map.has(k)).map((k) => `${k} ${map.get(k)}`);
  return `${parts[0]} · ${keep.join(' · ')}`;
}

function table(head, rows) {
  const out = [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`];
  for (const r of rows) out.push(`| ${r.join(' | ')} |`);
  return out;
}

function render(raw, phases, other, rerun) {
  const L = [];
  const m = raw.meta;
  const tickMs = raw.phases.find((p) => p.tickMs)?.tickMs ?? NaN;
  const all = phases.flatMap((p) => p.events);
  L.push(`# Stall probe: ${m.label}`, '');
  L.push(
    `- build \`${m.distArg ?? m.dist}\` (index.html ${m.distBuiltAt}); worktree ${m.branch ?? '?'} @ ${m.commit ?? '?'}` +
      (m.dirtyFiles?.length
        ? ` with ${m.dirtyFiles.length} modified tracked files at run time`
        : ', clean') +
      `; run ${m.startedAt} → ${m.endedAt ?? '?'}`,
  );
  L.push(
    `- local game server spawned from the worktree source (tools/net/browser-kit.mjs --serve-game) on 127.0.0.1:${m.gamePort}: FFA, arena ${m.arena}, bot fill ${m.players}; headless Chrome ${m.headful ? '(headful)' : ''} 1280×720`,
  );
  L.push(
    `- tick ${n2(tickMs)} ms (${n0(1000 / tickMs)} Hz), snapshots every 2 ticks (30/s); lagMs = (newestTick − renderTick) × tick; delay cap ${CAP_MS} ms`,
  );
  for (const p of phases) {
    const f = p.frames;
    L.push(
      `- phase ${p.name} (\`?${p.query}\`): room ${p.room ?? '?'}, ${p.seats} seats (${p.bots} bots + this client), ` +
        `${f.n} frames over ${n0(f.seconds)} s: frame dt median ${n1(f.median)} ms (≈${n0(1000 / f.median)} fps), ` +
        `p95 ${n1(f.p95)}, p99 ${n1(f.p99)}, max ${n0(f.max)} ms, ${f.over50} frames over 50 ms; ` +
        `same client throughout: ${p.sameClient}; page errors: ${p.logCount}`,
    );
  }
  if (rerun) L.push(`- re-run: \`${rerun}\``);
  L.push('');

  for (const p of phases) {
    for (const [name, w] of Object.entries(p.windows)) {
      L.push(`## Baseline: ${name} (\`?${p.query}\`, ${n0(w.seconds)} s, no stalls)`, '');
      const rows = [
        ['jitterMs', w.jit],
        ['delayMs', w.delay],
        ['lagMs', w.lag],
        ['rttMs', w.rtt],
        ['snapshots/s', w.snapRate],
        ['buffered', w.buf],
      ].map(([k, d]) => [k, n1(d.mean), n1(d.median), n1(d.p90), n1(d.p99), n1(d.min), n1(d.max)]);
      if (w.devSpread) {
        const d = w.devSpread;
        rows.push([
          '|devMs| vs fitted line',
          n1(d.mean),
          n1(d.median),
          n1(d.p90),
          n1(d.p99),
          n1(d.min),
          n1(d.max),
        ]);
      }
      L.push(...table(['metric', 'mean', 'median', 'p90', 'p99', 'min', 'max'], rows), '');
      const dr = w.drift;
      L.push(
        `Frames at the 200 ms cap: ${w.capMs}; underruns: ${w.und}; render-tick jumps: ${w.jumps}. ` +
          (w.rtSpeed !== undefined
            ? `Fitted over the window: render tick ${n4(w.rtSpeed)}×, snapshot tick vs arrival ${n4(w.srvSpeed)}× ` +
              `the nominal ${n0(1000 / tickMs)} Hz. `
            : '') +
          (dr
            ? `Medians, first 3 s → last 3 s: jitter ${n1(dr.jit[0])} → ${n1(dr.jit[1])}, delay ${n1(dr.delay[0])} → ` +
              `${n1(dr.delay[1])}, RTT ${n1(dr.rtt[0])} → ${n1(dr.rtt[1])} ms. `
            : '') +
          (w.buf.min === w.buf.max
            ? `(buffered = snapshots held in the interpolator's ring, constant at ${n0(w.buf.max)}: the ring stays full, ` +
              'so it is no measure of the playout buffer; lagMs is.) '
            : '') +
          `F3 near the end: \`${f3Short(w.f3?.text)}\``,
        '',
      );
    }
  }

  L.push('## Stall recovery', '');
  L.push(
    'Times are from the burst (the first snapshot after the stall, which ends the longest snapshot silence). ' +
      'Baselines are medians over the 3 s before the stall. Settle = until within tolerance and staying there 1 s ' +
      '(">N s": not within the window up to the next stall). Lag ±35 ms, delay ±10 %, jitter ±5 ms, RTT ±10 ms, devMs ±5 ms.',
    '',
  );
  L.push(
    ...table(
      [
        'event',
        'silence',
        'burst',
        'base lag / delay / jit / rtt',
        'lag peak+',
        'lag settle',
        'delay peak+ (peak)',
        'delay settle',
        'at 200 cap',
        'jitter peak+',
        'jitter settle',
      ],
      all.map((e) => [
        e.name,
        `${n0(e.silenceMs)} ms`,
        `${e.burstN} @${sgn(e.burstAfterEndMs)} ms`,
        `${n0(e.base.lag)} / ${n0(e.base.delay)} / ${n1(e.base.jit)} / ${n1(e.base.rtt)}`,
        sgn(e.lagPeak),
        secs(e.lagSettle, e.winMs),
        `${sgn(e.delayPeakEx)} (${n0(e.delayPeak)})`,
        secs(e.delaySettle, e.winMs),
        `${n0(e.capMs)} ms`,
        sgn(e.jitPeakEx, n1),
        secs(e.jitSettle, e.winMs),
      ]),
    ),
    '',
  );
  const noise = fin(all.map((e) => e.devNoise));
  L.push(
    'Render clock: devMs = renderTick minus where it should be, in ms: a line through the 3 s before the stall with ' +
      `its slope fixed at the server's ${n0(1000 / tickMs)} Hz (1 tick per ${n2(tickMs)} ms of wall time; server and page share ` +
      "the machine clock, see the baselines' snapshot-tick speed) and its intercept the median render offset over " +
      'those 3 s (a slope fitted over 3 s wanders ±0.4 %, i.e. tens of ms of fake error 10 s on; that variant is ' +
      `devFit* in the events file). Pre-stall noise, p95 |devMs| over the 3 s: ${n1(minOf(noise))}–${n1(maxOf(noise))} ms. ` +
      'devMs includes deliberate moves of the render point: the target is now/tick + arrival offset − delay, so a ' +
      'delay change (2 × the jitter change) shows up 1:1; late settle times (past ~4 s) are mostly that wander. ' +
      "Network stalls: peak from the stall's start. Server stalls (marked *): the server dropped ticks, so against " +
      'that line moved by the measured tick shift, peak from the jump where the client re-anchors (raw devMs is in ' +
      'the events file). Pre-burst = the last frame before the burst. Jumps = frames after the burst whose render ' +
      "tick went backwards or moved over 3 ticks beyond the frame's own time, listed as excess ticks @ seconds " +
      'after the burst.',
    '',
  );
  const errOf = (e) =>
    e.err ?? { peak: e.devPeak, at: e.devAt, settle: e.devSettle, end: e.devEnd };
  const jumpList = (js) =>
    js.length
      ? js
          .slice(0, 4)
          .map((j) => `${sgn(j.ex, n1)}@${n2(j.at / 1000)}`)
          .join(', ') + (js.length > 4 ? `, … (${js.length})` : '')
      : '0';
  L.push(
    ...table(
      [
        'event',
        'underruns stall / after',
        'rt jumps (excess ticks @ s)',
        'dev pre-burst',
        'dev peak',
        'dev +0.5 / +1 / +2 / +4 / +8 s',
        'dev settle ±5 / ±10 ms',
        'dev end',
        'offset dip / end (ticks)',
      ],
      all.map((e) => {
        const er = errOf(e);
        return [
          e.kind === 'server' ? `${e.name} *` : e.name,
          `${n0(e.und.stall)} / ${n0(e.und.after)}`,
          jumpList(e.jumps),
          sgn(er.preBurst),
          sgn(er.peak),
          [0.5, 1, 2, 4, 8].map((k) => sgn(er.at?.[k])).join(' / '),
          `${secs(er.settle, e.winMs)} / ${secs(er.settle10 ?? null, e.winMs)}`,
          sgn(er.end),
          `${sgn(e.offDip, n1)} / ${sgn(e.offEnd, n1)}`,
        ];
      }),
    ),
    '',
  );
  L.push(
    ...table(
      [
        'event',
        'RTT peak',
        'RTT settle',
        'clock jumps',
        'tick gap',
        'tick shift (ms)',
        'first snapshots after the burst (+ms: tick)',
      ],
      all.map((e) => [
        e.name,
        `${n0(e.rttPeak)} ms`,
        secs(e.rttSettle, e.winMs),
        n0(e.clockJumps),
        n0(e.tickGap),
        `${sgn(e.tickShift, n1)} (${sgn(e.tickShift * tickMs)})`,
        e.firstSnaps
          .slice(0, 6)
          .map((s) => `${n0(s.at)}: ${s.tick}`)
          .join(', '),
      ]),
    ),
    '',
  );

  const server = all.filter((e) => e.kind === 'server');
  if (server.length) {
    L.push('## Server after SIGCONT', '');
    for (const e of server) {
      const expect = (e.stoppedMs ?? e.ms) / tickMs - 4;
      const pong = e.pongs.find((p) => p.at >= -50);
      const ra = e.reanchor;
      L.push(
        `- ${e.name}: stopped ${n0(e.stoppedMs)} ms; snapshot silence ${n0(e.silenceMs)} ms; tick gap across it ${n0(e.tickGap)} ` +
          `(normal 2); long-run tick shift vs the pre-stall line ${sgn(e.tickShift, n1)} ticks (dropping all but 4 catch-up ticks ` +
          `would be ${sgn(-expect, n1)}); clock jumps ${n0(e.clockJumps)}; ` +
          `first pong after the burst: ${pong ? `${sgn(pong.at)} ms, rtt ${n0(pong.rtt)} ms, clock jump ${pong.jumped}` : 'none'}`,
      );
      L.push(
        `  - re-anchor: ${
          ra
            ? `render tick jumped ${sgn(ra.ex, n1)} ticks (beyond frame time) ${n0(ra.at)} ms after the burst, ` +
              `${sgn(ra.overshootTicks, n1)} ticks past the tick shift; landed ${sgn(ra.landMs)} ms from the shifted ` +
              `line, delay then ${n0(ra.delay)} ms`
            : 'no backwards render jump within 2 s of the burst'
        }`,
      );
      L.push(
        `  - render time vs the pre-stall line moved by the tick shift (where it should be now): ` +
          `pre-burst ${sgn(e.err?.preBurst)}, ` +
          `${[0.5, 1, 2, 4, 8].map((k) => `+${k} s ${sgn(e.devAdjAt?.[k])}`).join(', ')} ms; ` +
          `within ±5 ms for good after ${secs(e.devAdjSettle ?? null, e.winMs)}; end ${sgn(e.devAdjEnd)} ms; ` +
          `snapshots flagged late after the burst: ${e.lateSnaps ?? '—'}`,
      );
    }
    const logs = raw.server?.log ?? [];
    if (logs.length) {
      L.push('', 'Server log lines (metrics / skips):', '', '```', ...logs.slice(-10), '```');
    }
    L.push('');
  }

  L.push('## F3 panel around each stall', '');
  L.push('Panel text as shown (refresh 250 ms), at the baseline and after the burst.', '');
  for (const e of all) {
    L.push(`**${e.name}**`, '', '```');
    for (const [k, lab] of [
      ['base', 'base '],
      [0.5, '+0.5s'],
      [1, '+1s  '],
      [2, '+2s  '],
      [4, '+4s  '],
    ]) {
      L.push(`${lab} ${f3Short(e.f3[k]?.text)}`);
    }
    L.push('```', '');
  }

  if (other) {
    L.push(`## Compared with ${other.label}`, '');
    const byName = new Map(other.events.map((e) => [e.name, e]));
    const pair = (a, b, f) => `${f(b)} → ${f(a)}`;
    const rows = [];
    for (const e of all) {
      const b = byName.get(e.name);
      if (!b) continue;
      rows.push([
        e.name,
        pair(e.lagPeak, b.lagPeak, sgn),
        pair(e.lagSettle, b.lagSettle, (v) => secs(v, e.winMs)),
        pair(e.delayPeak, b.delayPeak, n0),
        pair(e.capMs, b.capMs, n0),
        pair(e.jitSettle, b.jitSettle, (v) => secs(v, e.winMs)),
        pair(e.und.after, b.und.after, n0),
        pair(e.jumps.length, b.jumps.length, n0),
        pair(errOf(e).peak, errOf(b).peak, sgn),
        pair(errOf(e).settle, errOf(b).settle, (v) => secs(v, e.winMs)),
        pair(errOf(e).settle10 ?? null, errOf(b).settle10 ?? null, (v) => secs(v, e.winMs)),
      ]);
    }
    L.push(
      ...table(
        [
          'event',
          'lag peak+',
          'lag settle',
          'delay peak',
          'cap ms',
          'jitter settle',
          'und after',
          'rt jumps',
          'dev peak',
          'dev settle ±5',
          'dev settle ±10',
        ],
        rows,
      ),
      '',
    );
  }

  L.push('## Caveats', '');
  for (const p of phases) {
    if (p.logs.length)
      L.push(`- phase ${p.name} page errors (first): ${p.logs.slice(0, 3).join(' / ')}`);
    if (p.dialogs.length) L.push(`- phase ${p.name} dialogs: ${p.dialogs.join(' / ')}`);
    if (p.err) L.push(`- phase ${p.name} sampler error: ${p.err}`);
    if (p.sameClient === false) L.push(`- phase ${p.name}: the NetClient changed during the phase`);
    for (const e of p.events) {
      for (const s of e.shots) {
        L.push(
          `- ${e.name}: screenshot ${s.name} at ${n2(s.at / 1000)} s from the burst (${n0(s.ms)} ms)`,
        );
      }
    }
  }
  for (const pr of raw.problems ?? []) L.push(`- problem: ${String(pr).split('\n')[0]}`);
  L.push(
    `- shots: ${(raw.shots ?? []).map((s) => s.file).join(', ') || 'none'}`,
    `- raw samples: rows of [${raw.fields.join(', ')}] per frame; snapshots [arrival, tick, late]; pongs [t, tick, rtt, late, jumped, rttMs]; f3 [t, text]`,
    '',
  );
  return L.join('\n');
}

function eventsFile(raw, phases) {
  return {
    label: raw.meta.label,
    meta: raw.meta,
    events: phases.flatMap((p) =>
      p.events.map(({ f3, pongs, ...e }) => ({
        ...e,
        f3: Object.fromEntries(Object.entries(f3).map(([k, v]) => [k, v?.text ?? null])),
      })),
    ),
    windows: Object.fromEntries(
      phases.flatMap((p) =>
        Object.entries(p.windows).map(([k, w]) => [k, { ...w, f3: w.f3?.text ?? null }]),
      ),
    ),
    frames: Object.fromEntries(phases.map((p) => [p.name, p.frames])),
  };
}

function report(raw, out, compare) {
  const phases = analyse(raw);
  let other = null;
  if (compare) {
    try {
      other = JSON.parse(readFileSync(compare, 'utf8'));
      if (!other.events) other = eventsFile(other, analyse(other));
    } catch (err) {
      note(`--compare ${compare}: ${err.message}`);
    }
  }
  const label = raw.meta.label;
  const inRepo = (p) => {
    const r = relative(ROOT, p);
    return r && r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r) ? r : p;
  };
  const rerun =
    `tools/hifi/ft-lock.sh node ${SELF} --dist ${raw.meta.distArg ?? inRepo(raw.meta.dist)} ` +
    `--label ${label} --out ${inRepo(out)}`;
  const md = render(raw, phases, other, rerun);
  const mdFile = join(out, `${label}.md`);
  writeFileSync(mdFile, md);
  writeFileSync(
    join(out, `${label}-events.json`),
    JSON.stringify(eventsFile(raw, phases), null, 1),
  );
  process.stdout.write(`${md}\n`);
  note(`wrote ${mdFile} and ${join(out, `${label}-events.json`)}`);
}

// ---------------------------------------------------------------------------------------------

async function main() {
  const o = options();
  if (o.reanalyse) {
    const raw = JSON.parse(readFileSync(o.reanalyse, 'utf8'));
    const out = o.out ?? resolve(o.reanalyse, '..');
    checkWritable(out, [`${raw.meta.label}.md`, `${raw.meta.label}-events.json`]);
    mkdirSync(out, { recursive: true });
    report(raw, out, o.compare);
    return 0;
  }
  const { raw, fatal } = await run(o);
  try {
    report(raw, o.out, o.compare);
  } catch (err) {
    note(`analysis failed (raw data kept; fix and use --reanalyse): ${err.stack ?? err}`);
    return 1;
  }
  if (fatal) {
    note(`run failed: ${fatal.message ?? fatal}`);
    return 1;
  }
  return raw.problems.length ? 2 : 0;
}

main().then(
  (code) => {
    resumeStopped();
    // exitCode for a natural exit; the timer ends a run whose sockets or children linger.
    process.exitCode = code;
    setTimeout(() => process.exit(code), 500).unref();
  },
  (err) => {
    resumeStopped();
    note(`error: ${err?.stack ?? err}`);
    process.exitCode = 1;
    setTimeout(() => process.exit(1), 500).unref();
  },
);
