// Two tabs on a local game server see each other move (M3), or with MODE=perf one tab in a room
// of bots reports the remote players' frame cost. Run through tools/hifi/ft-lock.sh, with the game
// server already up and allowing this page's origin:
//   SERVER_PORT=9141 BOT_FILL=0 ALLOWED_ORIGINS=http://127.0.0.1:9142 pnpm server
//   SERVER=ws://127.0.0.1:9141 WEB_PORT=9142 DIST=dist/saltline-G1 SHOT=/path/two-tabs.png \
//     node packages/saltline/test/net/check-tabs.mjs
// Tab A takes quick play and tab B joins A's room by its code. The warm-up ends 15 s after the
// room opened and respawns everyone, so the walk waits for the live phase and for both tabs to
// draw steadily again. A walks forward while B records A's puppet every frame. Then A runs to B
// along the bake's nav grid (the paths the server's bots take) and both turn face to face: B's
// nameplate for A must sit over A's head (an
// opponent's plate shows within 40 m in clear line of sight, a teammate's within 120 m) or be
// hidden when A is out of range or sight. A's tab closes, which must take A out of B's room, and
// tab C creates a public free-for-all room through the lobby. Both tabs' round trips are sampled
// 2.5 s after B's join and at the end: the lowest kept pong must be fast, and every pong over
// 100 ms must sit behind a main-thread stall as long, as a pong is timed only once the main thread
// handles it. Exits 1 when a check fails.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const dist = join(root, process.env.DIST ?? 'dist/saltline-G1');
const SERVER = process.env.SERVER ?? 'ws://127.0.0.1:9141';
const WEB_PORT = Number(process.env.WEB_PORT ?? 9142);
const MODE = process.env.MODE ?? 'tabs';
const SHOT = process.env.SHOT ?? '';
const HOLD_MS = 2500;
const WIDTH = 1280;
const HEIGHT = 720;
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const report = { mode: MODE, server: SERVER, checks: {}, errors: {} };
const check = (name, ok, detail) => {
  report.checks[name] = { ok: Boolean(ok), ...(detail === undefined ? {} : { detail }) };
};

function serve() {
  const server = createServer((req, res) => {
    const raw = normalize(new URL(req.url, 'http://x').pathname).replace(/^(\.\.[/\\])+/, '');
    const p = raw === '/' ? '/index.html' : raw;
    try {
      const body = readFileSync(join(dist, p));
      res.writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(WEB_PORT, '127.0.0.1', () => resolve(server));
  });
}

async function cdp(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  const logs = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      pending.get(d.id)(d);
      pending.delete(d.id);
    }
    if (d.method === 'Runtime.exceptionThrown') {
      const x = d.params.exceptionDetails;
      logs.push(x.exception?.description ?? x.text);
    }
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')
      logs.push(d.params.args.map((a) => a.value ?? a.description).join(' '));
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      const timer = setTimeout(() => {
        pending.delete(n);
        reject(new Error(`CDP ${method} timed out`));
      }, 60_000);
      pending.set(n, (d) => {
        clearTimeout(timer);
        if (d.error) reject(new Error(`${method}: ${d.error.message}`));
        else resolve(d.result);
      });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) {
      const x = r.exceptionDetails;
      throw new Error(x.exception?.description ?? x.text);
    }
    return r.result.value;
  };
  return { send, ev, logs, close: () => ws.close() };
}

async function until(tab, expression, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await tab.ev(expression);
    if (v) return v;
    await sleep(250);
  }
  return null;
}

const key = (tab, type, code = 'KeyW') =>
  tab.send('Input.dispatchKeyEvent', {
    type,
    code,
    key: code === 'KeyW' ? 'w' : 'Shift',
    windowsVirtualKeyCode: code === 'KeyW' ? 87 : 16,
    nativeVirtualKeyCode: code === 'KeyW' ? 87 : 16,
  });

/** JS that turns the tab's player to face `slot`'s puppet and gives the distance, or -1. */
const faceSlot = (slot) => `(() => {
  const p = window.__net.session?.remote?.puppet(${slot});
  if (!p) return -1;
  const me = window.__G.player.pos;
  const q = p.root.position;
  window.__G.player.yaw = Math.atan2(-(q.x - me.x), -(q.z - me.z));
  return Math.hypot(q.x - me.x, q.z - me.z);
})()`;

/** The bake's nav grid, which the server's bots walk, read from the build's collision files. */
async function loadNav() {
  const sim = await import('@folktown/sim/saltline');
  const raw = gunzipSync(readFileSync(join(dist, 'campus/hifi/collision.bin.gz')));
  return { nav: sim.navFor(sim.loadBake(raw)), path: sim.createNavPath(64) };
}

/** JS giving the tab player's ground position, `slot`'s puppet's and the frames drawn. */
const whereAre = (slot) => `JSON.stringify((() => {
  const p = window.__net.session?.remote?.puppet(${slot});
  const me = window.__G.player.pos;
  if (!p) return null;
  return { x: me.x, z: me.z, tx: p.root.position.x, tz: p.root.position.z, f: window.__frames };
})())`;

/** JS turning the tab's player toward the ground point (x, z). */
const faceTo = (x, z) => `(() => {
  const me = window.__G.player.pos;
  window.__G.player.yaw = Math.atan2(-(${x} - me.x), -(${z} - me.z));
  return 1;
})()`;

/**
 * Runs the tab's player along the nav path to `slot`'s puppet, which stands still, until it is on
 * the path's last leg within 8 m of it. A player that moves under 1 m in 90 frames is stuck (a
 * stalled tab draws none, so stalls don't count): the path is planned again from where it
 * stands, four plans at most.
 */
async function walkTo(tab, slot, { nav, path }, ms) {
  let at = JSON.parse(await tab.ev(whereAre(slot)));
  if (!at) return null;
  const out = { from: +Math.hypot(at.tx - at.x, at.tz - at.z).toFixed(1), plans: [] };
  let pts = [];
  let next = 0;
  const plan = () => {
    pts = [];
    next = 0;
    if (nav.findPath(at.x, at.z, at.tx, at.tz, path)) {
      for (let i = 0; i < path.length; i++) pts.push([path.xz[2 * i], path.xz[2 * i + 1]]);
    }
    out.plans.push(pts.length);
    return pts.length > 0;
  };
  if (!plan()) return { ...out, to: out.from };
  await key(tab, 'keyDown', 'ShiftLeft');
  await key(tab, 'keyDown');
  const end = Date.now() + ms;
  let d = out.from;
  let mark = at;
  while (Date.now() < end) {
    while (next < pts.length - 1 && Math.hypot(pts[next][0] - at.x, pts[next][1] - at.z) < 1.5) {
      next++;
    }
    if (next === pts.length - 1 && d <= 8) break;
    await tab.ev(faceTo(pts[next][0], pts[next][1]));
    await sleep(100);
    const now = JSON.parse(await tab.ev(whereAre(slot)));
    if (!now) break;
    at = now;
    d = Math.hypot(at.tx - at.x, at.tz - at.z);
    if (Math.hypot(at.x - mark.x, at.z - mark.z) >= 1) mark = at;
    else if (at.f - mark.f > 90) {
      if (out.plans.length >= 4 || !plan()) break;
      mark = at;
    }
  }
  await key(tab, 'keyUp');
  await key(tab, 'keyUp', 'ShiftLeft');
  return { ...out, to: +d.toFixed(1) };
}

const NET_STATE = `JSON.stringify({
  phase: window.__net?.phase ?? null,
  room: window.__net?.room ?? null,
  id: window.__net?.id ?? -1,
  players: window.__net?.players ?? 0,
  remotes: window.__net?.remotes ?? 0,
  rtt: Number.isFinite(window.__net?.rtt) ? +window.__net.rtt.toFixed(1) : null,
  mode: window.__net?.session?.client?.match?.mode ?? null,
  match: window.__net?.session?.client?.match?.phase ?? null,
  private: window.__net?.private ?? null,
  closeCode: window.__net?.closeCode ?? null,
  closeReason: window.__net?.closeReason ?? null,
  lobby: document.getElementById('net-lobby')?.dataset.state ?? null,
  lobbyText: document.getElementById('net-state')?.textContent ?? null,
  game: window.__G?.game?.state ?? null,
  visibility: document.visibilityState,
})`;
const netState = async (tab) => JSON.parse(await tab.ev(NET_STATE));

/**
 * JS giving the tab's round trip, ms: `rtt` is the smoothed one `__net.rtt` shows (seeded by the
 * first pong, then 0.2 of each new one), `minRtt` the lowest of the clock's kept pong samples (its
 * server-time estimate uses that sample) and `samples` the kept ones, oldest first.
 */
const RTT_STATE = `JSON.stringify((() => {
  const c = window.__net?.session?.client?.clock;
  const r = (v) => (Number.isFinite(v) ? +v.toFixed(1) : null);
  const ring = c?.rtts ? Array.from(c.rtts) : [];
  const n = c?.sampleCount ?? 0;
  const next = c?.sampleNext ?? 0;
  const kept = n < ring.length ? ring.slice(0, n) : [...ring.slice(next), ...ring.slice(0, next)];
  return { rtt: r(window.__net?.rtt), minRtt: r(c?.minRttMs), samples: kept.map(r) };
})())`;
const rttState = async (tab) => JSON.parse(await tab.ev(RTT_STATE));

/** JS giving the tab's main-thread tasks of 50 ms or more since its join: [ms after, length]. */
const LONG_TASKS = `JSON.stringify((window.__long ?? [])
  .filter((t) => t[0] >= window.__joinAt)
  .map((t) => [Math.round(t[0] - window.__joinAt), Math.round(t[1])]))`;

/** Long tasks less than 50 ms apart, joined into one stall: [start, length]. */
function stallsOf(tasks) {
  const out = [];
  for (const [at, len] of [...tasks].sort((x, y) => x[0] - y[0])) {
    const last = out.at(-1);
    if (last && at - (last[0] + last[1]) < 50) last[1] = Math.max(last[1], at + len - last[0]);
    else out.push([at, len]);
  }
  return out;
}

/** Waits (up to `ms`) for a second in which the tab draws 30 frames or more; gives that rate. */
async function steady(tab, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const f0 = await tab.ev('window.__frames');
    const t0 = Date.now();
    await sleep(1000);
    const fps = ((await tab.ev('window.__frames')) - f0) / ((Date.now() - t0) / 1000);
    if (fps >= 30) return +fps.toFixed(1);
  }
  return null;
}

/**
 * JS giving `slot`'s nameplate in this tab (`anchor`: the bottom centre of its box), where it
 * belongs (`head`: the puppet's head on screen) and whether it should show, by the rules the
 * remote players use: in play and in view, and within 120 m of a teammate or 40 m of an opponent
 * in clear line of sight.
 */
const plateState = (slot, name) => `JSON.stringify((() => {
  const G = window.__G;
  const client = window.__net.session?.client;
  const p = window.__net.session?.remote?.puppet(${slot});
  const r = client?.remotes?.[${slot}];
  const el = [...(document.getElementById('net-plates')?.children ?? [])].find(
    (e) => e.textContent === ${JSON.stringify(name)},
  );
  const out = {
    found: Boolean(el),
    display: el?.style.display ?? null,
    transform: el?.style.transform ?? null,
  };
  if (el) {
    const box = el.getBoundingClientRect();
    out.anchor = [+(box.left + box.width / 2).toFixed(1), +box.bottom.toFixed(1)];
  }
  if (!p || !r) return out;
  const cam = G.camera;
  const c = cam.position;
  const team = (id) => client.roster.find((e) => e.id === id)?.team ?? null;
  const mine = team(client.id);
  const mate = mine !== null && team(${slot}) === mine;
  const range = Math.sqrt((r.x - c.x) ** 2 + (r.y - c.y) ** 2 + (r.z - c.z) ** 2);
  const to = p.headPos.clone().sub(c);
  const dist = to.length();
  const hit = G.physics?.raycast(c, to.divideScalar(dist || 1), dist);
  const los = !hit || hit.dist >= dist - 0.6;
  const v = p.headPos.clone().project(cam);
  const inView = v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
  out.head = [+((v.x * 0.5 + 0.5) * innerWidth).toFixed(1), +((0.5 - v.y * 0.5) * innerHeight).toFixed(1)];
  Object.assign(out, { mate, range: +range.toFixed(1), los, inView, inPlay: r.inPlay });
  out.expect = Boolean(r.inPlay && inView && (mate ? range <= 120 : range <= 40 && los));
  return out;
})())`;

async function joinRoom(tab, name, request) {
  await tab.ev(`(() => {
    window.__joinAt = performance.now();
    window.__long = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__long.push([e.startTime, e.duration]);
    }).observe({ type: 'longtask' });
    const input = document.getElementById('net-name');
    input.value = ${JSON.stringify(name)};
    input.dispatchEvent(new Event('input', { bubbles: true }));
    window.__lobby.start(${JSON.stringify(request)});
    return 1;
  })()`);
  await until(
    tab,
    `window.__net?.phase === 'joined' || document.getElementById('net-lobby')?.dataset.state === 'error'`,
    90_000,
  );
  return netState(tab);
}

/** Per-frame steps of a recorded puppet: does it move every frame, without jumps or stalls? */
function smoothness(samples) {
  const pts = samples.filter((s) => Number.isFinite(s[1]));
  const steps = [];
  for (let i = 1; i < pts.length; i++)
    steps.push(Math.hypot(pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const first = steps.findIndex((s) => s > 1e-3);
  let last = -1;
  for (let i = steps.length - 1; i >= 0; i--) {
    if (steps[i] > 1e-3) {
      last = i;
      break;
    }
  }
  if (first < 0) return { frames: pts.length, moved: 0 };
  const moving = steps.slice(first, last + 1);
  const sorted = [...moving].sort((x, y) => x - y);
  const median = sorted[Math.floor(sorted.length / 2)];
  const stalls = moving.filter((s) => s <= 1e-3).length;
  const dts = [];
  for (let i = 1; i < pts.length; i++) dts.push(pts[i][0] - pts[i - 1][0]);
  dts.sort((x, y) => x - y);
  const moved = Math.hypot(pts.at(-1)[1] - pts[0][1], pts.at(-1)[2] - pts[0][2]);
  return {
    frames: pts.length,
    frameMs: +dts[Math.floor(dts.length / 2)].toFixed(2),
    movingFrames: moving.length,
    moved: +moved.toFixed(2),
    medianStep: +median.toFixed(4),
    p95Step: +sorted[Math.floor(sorted.length * 0.95)].toFixed(4),
    maxStep: +sorted.at(-1).toFixed(4),
    stalls,
  };
}

async function shoot(tab, file) {
  if (!file) return;
  mkdirSync(dirname(file), { recursive: true });
  const png = await tab.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(file, Buffer.from(png.data, 'base64'));
}

async function runTabs(openTab, closeTab, base) {
  const q = `server=${encodeURIComponent(SERVER)}&netdebug`;
  const a = await openTab(`${base}index.html?${q}`, 'a');
  check('a ready', await until(a, 'window.__ready === true', 60_000));
  const ja = await joinRoom(a, 'Alpha', { kind: 'quick' });
  report.a = ja;
  check('a joined', ja.phase === 'joined' && ja.room, ja);
  if (ja.phase !== 'joined') return;

  const b = await openTab(`${base}index.html?room=${ja.room}&${q}`, 'b');
  check('b ready', await until(b, 'window.__ready === true', 60_000));
  const jb = await joinRoom(b, 'Bravo', { kind: 'room', code: ja.room });
  report.b = jb;
  check('b joined same room', jb.phase === 'joined' && jb.room === ja.room, jb);
  if (jb.phase !== 'joined') return;

  await sleep(2500);
  const sa = await netState(a);
  const sb = await netState(b);
  check('a sees b', sa.players === 2 && sa.remotes === 1, sa);
  check('b sees a', sb.players === 2 && sb.remotes === 1, sb);
  report.rtt = { a: { settled: await rttState(a) }, b: { settled: await rttState(b) } };

  // The warm-up's end respawns everyone, and a first view of new ground can stall a tab for
  // seconds (headless shader compiles): walk only from the live spawns, once both draw steadily.
  const live = await until(a, `window.__net.session?.client?.match?.phase === 'live'`, 30_000);
  check('room goes live after the warm-up', live, await netState(a));
  await sleep(1000);
  report.steady = { a: await steady(a, 30_000), b: await steady(b, 30_000) };

  // B records A's puppet every frame while A walks.
  await b.ev(`(() => {
    window.__samples = [];
    window.__sampling = true;
    const step = () => {
      const p = window.__net.session?.remote?.puppet(${ja.id});
      const r = window.__net.session?.client?.remotes?.[${ja.id}];
      window.__samples.push([
        performance.now(),
        p ? p.root.position.x : NaN,
        p ? p.root.position.z : NaN,
        r ? r.x : NaN,
        r ? r.z : NaN,
      ]);
      if (window.__sampling) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return 1;
  })()`);
  const pos = 'JSON.stringify(window.__G.player.pos)';
  const a0 = JSON.parse(await a.ev(pos));
  await key(a, 'keyDown');
  await sleep(HOLD_MS);
  await key(a, 'keyUp');
  await sleep(1000);
  const a1 = JSON.parse(await a.ev(pos));
  await b.ev('(window.__sampling = false), 1');
  const samples = await b.ev('window.__samples');
  const walked = Math.hypot(a1.x - a0.x, a1.z - a0.z);
  const s = smoothness(samples);
  const end = samples.at(-1);
  const gap = end ? Math.hypot(end[1] - a1.x, end[2] - a1.z) : Number.NaN;
  report.walk = { walked: +walked.toFixed(2), puppet: s, endGap: +gap.toFixed(3) };
  check('a walked', walked > 3, walked);
  check('b saw a move as far', Math.abs((s.moved ?? 0) - walked) < 0.5, s.moved);
  check('b puppet ends where a stands', gap < 0.3, gap);
  check(
    'b puppet moves smoothly',
    s.movingFrames > 30 && s.stalls <= s.movingFrames * 0.1 && s.maxStep < s.medianStep * 3 + 0.02,
    s,
  );

  // A runs to B along the nav grid while B stands, then both turn face to face for the nameplate
  // and the screenshots.
  report.approach = await walkTo(a, jb.id, await loadNav(), 60_000);
  await sleep(1500);
  await b.ev(faceSlot(ja.id));
  await a.ev(faceSlot(jb.id));
  await sleep(1200);
  report.b.distanceToA = await b.ev(`(() => {
    const p = window.__net.session?.remote?.puppet(${ja.id});
    const me = window.__G.player.pos;
    return p ? +Math.hypot(p.root.position.x - me.x, p.root.position.z - me.z).toFixed(1) : null;
  })()`);
  const plate = JSON.parse(await b.ev(plateState(ja.id, 'Alpha')));
  report.b.plate = plate;
  if (plate.expect) {
    const [x, y] = plate.anchor ?? [Number.NaN, Number.NaN];
    const off = Math.hypot(x - plate.head[0], y - plate.head[1]);
    plate.offPx = +off.toFixed(1);
    check(
      'b shows the nameplate over a',
      plate.display === 'block' && off <= 4 && x > 0 && x < WIDTH && y > 0 && y < HEIGHT,
      plate,
    );
  } else {
    check('b hides the nameplate for a', !plate.found || plate.display === 'none', plate);
  }
  report.rtt.a.end = await rttState(a);
  report.rtt.b.end = await rttState(b);
  report.mainThreadStalls = {};
  for (const [t, tab] of [
    ['a', a],
    ['b', b],
  ]) {
    const stalls = stallsOf(JSON.parse(await tab.ev(LONG_TASKS)));
    report.mainThreadStalls[t] = stalls.filter((x) => x[1] >= 100);
    const r = report.rtt[t];
    const slow = [...new Set([...r.settled.samples, ...r.end.samples])].filter((x) => x > 100);
    r.unmatched = slow.filter((x) => !stalls.some(([, len]) => len >= x - 100));
    check(
      `${t} round trip fast, slow pongs only behind main-thread stalls`,
      r.settled.minRtt < 50 && r.end.minRtt < 50 && r.unmatched.length === 0,
      r,
    );
  }
  await shoot(b, SHOT);
  await shoot(a, SHOT ? SHOT.replace(/\.png$/, '-a.png') : '');

  // Closing A's tab (pagehide) must take A out of B's room.
  await closeTab(a);
  const left = await until(
    b,
    `window.__net.players === 1 && !window.__net.session?.remote?.puppet(${ja.id})`,
    8000,
  );
  check('a leaving frees its seat in b', left, await netState(b));

  // A new public free-for-all room through the lobby.
  const c = await openTab(`${base}index.html?${q}`, 'c');
  check('c ready', await until(c, 'window.__ready === true', 60_000));
  const jc = await joinRoom(c, 'Charlie', { kind: 'create', private: false, mode: 'ffa' });
  report.c = jc;
  check(
    'c creates a public free-for-all room',
    jc.phase === 'joined' &&
      jc.room &&
      jc.room !== ja.room &&
      jc.mode === 'ffa' &&
      jc.private === false &&
      jc.players === 1,
    jc,
  );
}

async function runPerf(openTab, base) {
  const a = await openTab(`${base}index.html?server=${encodeURIComponent(SERVER)}&netdebug`, 'a');
  check('ready', await until(a, 'window.__ready === true', 60_000));
  const ja = await joinRoom(a, 'Alpha', { kind: 'quick' });
  report.a = ja;
  check('joined', ja.phase === 'joined', ja);
  if (ja.phase !== 'joined') return;
  await sleep(6000);
  // Turn a full circle over eight seconds so every bot passes through the view.
  const cost = [];
  const f0 = await a.ev('window.__frames');
  const t0 = Date.now();
  for (let i = 0; i < 32; i++) {
    await a.ev(`(window.__G.player.yaw += ${(Math.PI * 2) / 32}), 1`);
    await sleep(250);
    cost.push(await a.ev('[window.__net.msPerFrame, window.__net.remotes]'));
  }
  const fps = ((await a.ev('window.__frames')) - f0) / ((Date.now() - t0) / 1000);
  const ms = cost.map((c) => c[0]);
  report.perf = {
    players: (await netState(a)).players,
    remotesMax: Math.max(...cost.map((c) => c[1])),
    msPerFrameMean: +(ms.reduce((x, y) => x + y, 0) / ms.length).toFixed(3),
    msPerFrameMax: +Math.max(...ms).toFixed(3),
    fps: +fps.toFixed(1),
    stats: await a.ev('window.__stats && window.__stats()'),
  };
  check('remote cost under 1.5 ms', report.perf.msPerFrameMax <= 1.5, report.perf.msPerFrameMax);
  await shoot(a, SHOT);
}

const web = await serve();
const base = `http://127.0.0.1:${WEB_PORT}/`;
mkdirSync(join(root, 'dist'), { recursive: true });
const prof = mkdtempSync(join(root, 'dist', '.check-tabs-chrome-'));
const port = 9300 + Math.floor(Math.random() * 600);
const chrome = spawn(
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    ...(process.env.HEADFUL ? [] : ['--headless=new']),
    '--use-angle=metal',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--hide-scrollbars',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    `--window-size=${WIDTH},${HEIGHT}`,
    '--force-device-scale-factor=1',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${prof}`,
    '--no-first-run',
    'about:blank',
  ],
  { stdio: 'ignore' },
);
const tabs = [];
try {
  let version;
  for (let i = 0; i < 40 && !version; i++) {
    await sleep(250);
    try {
      version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    } catch {}
  }
  if (!version) throw new Error('chrome did not start');
  const browser = await cdp(version.webSocketDebuggerUrl);
  const openTab = async (url, name) => {
    const { targetId } = await browser.send('Target.createTarget', {
      url: 'about:blank',
      newWindow: true,
      width: WIDTH,
      height: HEIGHT,
    });
    const tab = await cdp(`ws://127.0.0.1:${port}/devtools/page/${targetId}`);
    tab.targetId = targetId;
    tab.name = name;
    report.errors[name] = tab.logs;
    tabs.push(tab);
    await tab.send('Runtime.enable');
    await tab.send('Page.enable');
    await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await tab.send('Page.navigate', { url });
    return tab;
  };
  const closeTab = async (tab) => {
    await browser.send('Target.closeTarget', { targetId: tab.targetId });
    tab.close();
  };
  if (MODE === 'perf') await runPerf(openTab, base);
  else await runTabs(openTab, closeTab, base);
} catch (err) {
  check('ran to the end', false, String(err?.stack ?? err));
} finally {
  chrome.kill();
  web.close();
  await sleep(500);
  rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
const errors = Object.values(report.errors).flat();
check('no console errors', errors.length === 0, errors.length || undefined);
console.log(JSON.stringify(report, null, 1));
process.exitCode = Object.values(report.checks).every((c) => c.ok) ? 0 : 1;
