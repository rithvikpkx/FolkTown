// Two tabs on a local game server see each other move (M3), or with MODE=perf one tab in a room
// of bots reports the remote players' frame cost. Run through tools/hifi/ft-lock.sh on a build of
// the game (DIST, default packages/saltline/dist, where `pnpm --filter @folktown/saltline build`
// puts it), with the game server already up and allowing this page's origin:
//   SERVER_PORT=9141 BOT_FILL=0 ALLOWED_ORIGINS=http://127.0.0.1:9142 pnpm server
//   SERVER=ws://127.0.0.1:9141 WEB_PORT=9142 SHOT=/path/two-tabs.png \
//     node packages/saltline/test/net/check-tabs.mjs
// Tab A takes quick play and tab B joins A's room by its code. The warm-up ends 15 s after the room
// opened and respawns everyone, so the walk waits for the live phase and for both tabs to draw
// steadily again. A walks forward while B records A's puppet every frame. Then A runs to B along
// the bake's nav grid (the paths the server's bots take) and both turn face to face: B's nameplate
// for A must sit over A's head (an opponent's plate shows within 40 m in clear line of sight, a
// teammate's within 120 m) or be hidden when A is out of range or sight, or when a nearer player's
// plate overlaps A's on screen (only the nearer one shows). A's tab closes, which must take A out
// of B's room, and tab C creates a public free-for-all room through the lobby. B's and C's tabs
// then close as well, and within 5 s the server's public /healthz must count two people fewer in
// rooms (a leave frees a seat at once; a dropped tab's seat is held for a resume), so a later run
// on it starts clean. A's and B's round trips are sampled 2.5 s after B's join and at the end: the
// lowest kept pong must be fast, and every pong over 100 ms must sit behind a main-thread stall as
// long, as a pong is timed only once the main thread handles it. Once a tab has gone 2 s without a
// long task after B's join, its smoothed round trip must be fast too within 3 s more. Each tab has
// its own browser context and so loads cold, and its first frames in the room can hold the join's
// pongs up: the smoothed round trip starts at the lowest of them, then moves 0.2 of the way to each
// on-time pong (one a second), and pongs handled late behind a stall stay out of it. Exits 1 when a
// check fails.
//
// With URL=<page>, for example a deployed preview, the tabs open that page instead of serving
// DIST, and without ?server=, so they reach the game server the build was made for; the nav grid
// comes from the page's own collision files. A live server tops rooms up with bots, so there the
// tabs look for each other by seat and name, a walk that a bot interrupts runs once more, A runs
// to B again if a respawn left them apart, and the round trip allows for the internet (the lowest
// pong under 150 ms; a pong is slow 100 ms past the lowest). The report adds each tab's load and
// join times, its sockets' addresses and its client's net stats. Other people come and go on a live
// server, so there a count that has not dropped gets 5 s more, and then the report calls it
// inconclusive instead of failing. SHOT_A names A's screenshot (default: SHOT with -a before .png).
//
// With WATCH=<minutes> one tab takes quick play and stays in its room that long, for example while
// the game server restarts under it. Every 250 ms it reads the link's phase, the status banner and
// card, the close code and reason, the room and seat, and its own team and score from the roster,
// and logs each change with its time: on stderr as it happens (the first line, `watching room
// <code> seat <id>`, comes once the tab is in) and in the report. The start and each phase change
// get a screenshot, SHOT with -1, -2, … before .png. A watch that ends with the link down goes on
// until it is back, three minutes at most. It passes when the link dropped and came back by itself
// after every drop; the report gives each drop's close code (1012 for a drain, 1006 for a cut),
// what the tab showed, how long the rejoin took, whether it kept its room and seat, and its team
// and score before and after (a restored room keeps them). With WATCH_AFTER=<seconds> the watch
// ends that long after the tab's latest return instead. At the end the tab leaves as a closing tab
// does: its pagehide handler sends leave and closes with 1000, and the report notes the phase it
// left from and the phase it ended in.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const dist = join(root, process.env.DIST ?? 'packages/saltline/dist');
const SERVER = process.env.SERVER ?? 'ws://127.0.0.1:9141';
const WEB_PORT = Number(process.env.WEB_PORT ?? 9142);
const MODE = process.env.MODE ?? 'tabs';
const SHOT = process.env.SHOT ?? '';
const SHOT_A = process.env.SHOT_A ?? (SHOT ? SHOT.replace(/\.png$/, '-a.png') : '');
/** A deployed page to open instead of serving DIST. */
const REMOTE = process.env.URL ?? '';
/** The lowest pong must come back within this, ms: a local server's bound, or the internet's. */
const RTT_FAST_MS = REMOTE ? 150 : 50;
/**
 * How long past a tab's first 2 s without a long task its smoothed round trip may take to come
 * under RTT_FAST_MS, ms. It starts at the lowest of the join's pongs, so a cold join's slow ones
 * don't hold it up; this is slack for an on-time pong held up shortly before (0.2 of it counts).
 */
const RTT_SETTLE_MS = 3_000;
/** How long a tab may take to load to the lobby, ms. */
const READY_MS = REMOTE ? 180_000 : 60_000;
/** With WATCH, how many minutes one tab stays in its room while its link is logged. */
const WATCH_MIN = Number(process.env.WATCH ?? 0);
/** With WATCH, seconds the tab stays once back from a drop (0: until WATCH runs out). */
const WATCH_AFTER_S = Number(process.env.WATCH_AFTER ?? 0);
/** How long a closing tab's leave and close get to go out before Chrome stops, ms. */
const LEAVE_MS = 1500;
/** How long the server may take to count the closed tabs' seats as freed, ms (twice with URL). */
const FREED_MS = 5000;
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

const report = {
  mode: WATCH_MIN > 0 ? 'watch' : MODE,
  ...(REMOTE ? { page: REMOTE } : {}),
  server: REMOTE ? '(the page default)' : SERVER,
  checks: {},
  errors: {},
};
const check = (name, ok, detail) => {
  report.checks[name] = { ok: Boolean(ok), ...(detail === undefined ? {} : { detail }) };
};

/** A tab's page with `query` and `netdebug`: the deployed one as built, or DIST's on SERVER. */
const pageUrl = (base, query = '') => {
  const q = query ? `${query}&` : '';
  if (REMOTE) return `${REMOTE}${REMOTE.includes('?') ? '&' : '?'}${q}netdebug`;
  return `${base}index.html?${q}server=${encodeURIComponent(SERVER)}&netdebug`;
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
  const sockets = [];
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
    if (d.method === 'Network.webSocketCreated') sockets.push(d.params.url);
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
  return { send, ev, logs, sockets, close: () => ws.close() };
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

/**
 * The bake's nav grid, which the server's bots walk, read from the build's collision files: with
 * URL, the deployed page's own (gzipped, unless its host unpacked them on the way).
 */
async function loadNav() {
  const sim = await import('@folktown/sim/saltline');
  let raw;
  if (REMOTE) {
    const res = await fetch(new URL('campus/hifi/collision.bin.gz', REMOTE));
    if (!res.ok) throw new Error(`collision.bin.gz: HTTP ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    raw = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes;
  } else {
    raw = gunzipSync(readFileSync(join(dist, 'campus/hifi/collision.bin.gz')));
  }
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
 * stands, four plans at most. With URL a bot can send either player to a spawn point, so the
 * path is also planned again when the puppet moves 3 m from where it stood or the player jumps
 * 5 m in a step, eight plans at most, and a missing puppet is waited for.
 */
async function walkTo(tab, slot, { nav, path }, ms) {
  let at = JSON.parse(await tab.ev(whereAre(slot)));
  if (!at) return null;
  const out = { from: +Math.hypot(at.tx - at.x, at.tz - at.z).toFixed(1), plans: [] };
  const most = REMOTE ? 8 : 4;
  let pts = [];
  let next = 0;
  let goal = [at.tx, at.tz];
  const plan = () => {
    pts = [];
    next = 0;
    goal = [at.tx, at.tz];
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
    if (!now) {
      if (!REMOTE) break;
      await sleep(250);
      continue;
    }
    const moved =
      REMOTE &&
      (Math.hypot(now.tx - goal[0], now.tz - goal[1]) > 3 ||
        Math.hypot(now.x - at.x, now.z - at.z) > 5);
    at = now;
    d = Math.hypot(at.tx - at.x, at.tz - at.z);
    if (moved) {
      if (out.plans.length >= most || !plan()) break;
      mark = at;
    } else if (Math.hypot(at.x - mark.x, at.z - mark.z) >= 1) mark = at;
    else if (at.f - mark.f > 90) {
      if (out.plans.length >= most || !plan()) break;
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
  humans: (window.__net?.session?.client?.roster ?? []).filter((e) => !e.bot).length,
  bots: (window.__net?.session?.client?.roster ?? []).filter((e) => e.bot).length,
  me: (() => {
    const c = window.__net?.session?.client;
    const e = c?.roster?.find((r) => r.id === c.id);
    return e
      ? { team: e.team, eliminations: e.eliminations, timesEliminated: e.timesEliminated }
      : null;
  })(),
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
 * JS giving the tab's round trip, ms: `rtt` is the smoothed one `__net.rtt` shows (the lowest of
 * the join's pongs, then 0.2 of the way to each on-time pong), `minRtt` the lowest of the clock's
 * kept pong samples (its server-time estimate uses that sample) and `samples` the kept ones,
 * oldest first.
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

/** JS: has the tab gone 2 s without a main-thread task of 50 ms or more since its join? */
const QUIET = `(() => {
  const t = (window.__long ?? []).at(-1);
  return performance.now() - (t ? t[0] + t[1] : window.__joinAt) >= 2000;
})()`;

/** JS: is the tab's smoothed round trip under RTT_FAST_MS? */
const FAST_RTT = `(window.__net?.rtt ?? Infinity) < ${RTT_FAST_MS}`;

/**
 * Waits (up to `ms`) until the tab has gone 2 s without a long task, then up to RTT_SETTLE_MS more
 * until its smoothed round trip is under RTT_FAST_MS, and gives its round trip with `settleMs`, how
 * long that second wait took (null if the round trip stayed slow). The smoothed round trip starts
 * at the lowest of the join's pongs, so a cold tab's slow first frames don't hold it up, and past
 * the join a pong handled late behind a main-thread stall doesn't move it.
 */
async function quietRtt(tab, ms) {
  const quiet = Boolean(await until(tab, QUIET, ms));
  const t0 = Date.now();
  const fast = quiet && Boolean(await until(tab, FAST_RTT, RTT_SETTLE_MS));
  return { quiet, settleMs: fast ? Date.now() - t0 : null, ...(await rttState(tab)) };
}

/** JS giving the tab client's net stats, rounded. */
const NET_STATS = `JSON.stringify((() => {
  const s = window.__net?.session?.client?.stats;
  if (!s) return null;
  const out = {};
  for (const [k, v] of Object.entries(s)) out[k] = typeof v === 'number' ? +v.toFixed(2) : v;
  return out;
})())`;
const netStats = async (tab) => JSON.parse(await tab.ev(NET_STATS));

/**
 * Run in each new document (URL only): keeps every resource's timing and stamps `__readyAt` at
 * the first frame the game is ready, when the lobby can be used.
 */
const LOAD_PROBE = `(() => {
  if (window.top !== window) return;
  performance.setResourceTimingBufferSize(10000);
  const poll = () => {
    if (window.__ready === true) window.__readyAt = performance.now();
    else requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
})();`;

/** JS giving how the tab loaded, ms from navigation, and the bytes it fetched (0 from cache). */
const LOAD_STATE = `JSON.stringify((() => {
  const nav = performance.getEntriesByType('navigation')[0];
  const res = performance.getEntriesByType('resource');
  const mb = (v) => +(v / 1048576).toFixed(1);
  const ms = (v) => (Number.isFinite(v) ? Math.round(v) : null);
  return {
    readyMs: ms(window.__readyAt),
    domContentLoadedMs: ms(nav?.domContentLoadedEventEnd),
    loadEventMs: ms(nav?.loadEventEnd),
    resources: res.length,
    fromCache: res.filter((e) => e.transferSize === 0 && e.decodedBodySize > 0).length,
    transferMB: mb(res.reduce((s, e) => s + e.transferSize, nav?.transferSize ?? 0)),
    decodedMB: mb(res.reduce((s, e) => s + e.decodedBodySize, nav?.decodedBodySize ?? 0)),
  };
})())`;

/** Records how a tab loaded (URL only). */
async function loadTimes(tab) {
  if (!REMOTE) return;
  report.load ??= {};
  report.load[tab.name] = JSON.parse(await tab.ev(LOAD_STATE));
}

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

/** JS: is `slot` in this tab's roster as the person `name` (not a bot), with a puppet? */
const seesPerson = (slot, name) => `(() => {
  const s = window.__net?.session;
  const e = s?.client?.roster?.find((r) => r.id === ${slot});
  return Boolean(e && !e.bot && e.name === ${JSON.stringify(name)} && s.remote?.puppet(${slot}));
})()`;

/** JS: is `slot` in play in this tab's latest snapshots? */
const inPlay = (slot) => `Boolean(window.__net?.session?.client?.remotes?.[${slot}]?.inPlay)`;

/**
 * JS giving `slot`'s nameplate in this tab (`anchor`: the bottom centre of its box), where it
 * belongs (`head`: the puppet's head on screen) and whether it should show, by the rules the
 * remote players use: both players in play and the head in view, and within 120 m of a teammate
 * or 40 m of an opponent in clear line of sight. `cut`: the remote players hide it only because a
 * nearer player's plate overlaps it on screen (null on a build without `plateCut`).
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
    cut: window.__net.session?.remote?.plateCut?.(${slot}) ?? null,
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
  const selfInPlay = client.state?.alive !== false;
  Object.assign(out, { mate, range: +range.toFixed(1), los, inView, inPlay: r.inPlay, selfInPlay });
  const near = mate ? range <= 120 : range <= 40 && los;
  out.expect = Boolean(selfInPlay && r.inPlay && inView && near);
  return out;
})())`;

async function joinRoom(tab, name, request) {
  // With URL the join's socket address is recorded, then the network events stop again.
  if (REMOTE) await tab.send('Network.enable');
  await tab.ev(`(() => {
    window.__joinAt = performance.now();
    window.__joinedAt = null;
    window.__long = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__long.push([e.startTime, e.duration]);
    }).observe({ type: 'longtask' });
    const watch = setInterval(() => {
      if (window.__net?.phase === 'joined') window.__joinedAt = performance.now();
      const failed = document.getElementById('net-lobby')?.dataset.state === 'error';
      if (window.__joinedAt !== null || failed) clearInterval(watch);
    }, 20);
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
  if (REMOTE) await tab.send('Network.disable');
  const ms = await tab.ev(
    'window.__joinedAt === null ? null : window.__joinedAt - window.__joinAt',
  );
  return { ...(await netState(tab)), joinMs: ms === null ? null : Math.round(ms) };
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

/**
 * People in rooms by the game server's public /healthz (connected, away or held for a resume; bots
 * don't count), or null if it doesn't answer.
 *
 * @param {string} server  the game server's ws:// or wss:// address
 * @returns {Promise<number | null>}
 */
async function peopleInRooms(server) {
  try {
    const url = new URL('/healthz', server.replace(/^ws/, 'http'));
    const res = await fetch(url, { signal: AbortSignal.timeout(FREED_MS) });
    const { players } = await res.json();
    return Number.isFinite(players) ? players : null;
  } catch {
    return null;
  }
}

/**
 * Asks `peopleInRooms` every 250 ms until `done` holds or FREED_MS is up, and gives the last count.
 */
async function pollPeople(server, done) {
  const end = Date.now() + FREED_MS;
  let n = await peopleInRooms(server);
  while (!done(n) && Date.now() < end) {
    await sleep(250);
    n = await peopleInRooms(server);
  }
  return n;
}

async function runTabs(openTab, closeTab, base) {
  const a = await openTab(pageUrl(base), 'a');
  check('a ready', await until(a, 'window.__ready === true', READY_MS));
  await loadTimes(a);
  const ja = await joinRoom(a, 'Alpha', { kind: 'quick' });
  report.a = ja;
  check('a joined', ja.phase === 'joined' && ja.room, ja);
  if (ja.phase !== 'joined') return;

  const b = await openTab(pageUrl(base, `room=${ja.room}`), 'b');
  check('b ready', await until(b, 'window.__ready === true', READY_MS));
  await loadTimes(b);
  const jb = await joinRoom(b, 'Bravo', { kind: 'room', code: ja.room });
  report.b = jb;
  check('b joined same room', jb.phase === 'joined' && jb.room === ja.room, jb);
  if (jb.phase !== 'joined') return;

  await sleep(2500);
  const sa = await netState(a);
  const sb = await netState(b);
  if (REMOTE) {
    // A live room is topped up with bots: each tab looks for the other person by seat and name.
    check('a sees b', await a.ev(seesPerson(jb.id, 'Bravo')), sa);
    check('b sees a', await b.ev(seesPerson(ja.id, 'Alpha')), sb);
  } else {
    check('a sees b', sa.players === 2 && sa.remotes === 1, sa);
    check('b sees a', sb.players === 2 && sb.remotes === 1, sb);
  }
  report.rtt = { a: { settled: await rttState(a) }, b: { settled: await rttState(b) } };
  // The join's stalls must not hold the smoothed round trip (`__net.rtt`) up once they are over.
  const quiet = await Promise.all([quietRtt(a, 15_000), quietRtt(b, 15_000)]);
  const settleS = 2 + RTT_SETTLE_MS / 1000;
  for (const [i, t] of ['a', 'b'].entries()) {
    const q = quiet[i];
    report.rtt[t].quiet = q;
    check(
      `${t} smoothed round trip under ${RTT_FAST_MS} ms within ${settleS} s of its last long task`,
      q.quiet && q.settleMs !== null,
      q,
    );
  }

  // The warm-up's end respawns everyone, and a first view of new ground can stall a tab for
  // seconds (headless shader compiles): walk only from the live spawns, once both draw steadily.
  // A live server's room may be between matches, so it gets longer.
  const live = await until(
    a,
    `window.__net.session?.client?.match?.phase === 'live'`,
    REMOTE ? 90_000 : 30_000,
  );
  check('room goes live after the warm-up', live, await netState(a));
  await sleep(1000);
  report.steady = { a: await steady(a, 30_000), b: await steady(b, 30_000) };

  // B records A's puppet every frame while A walks, and whether A is in play: with URL, a walk
  // that a bot interrupts runs once more.
  const walk = async () => {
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
          r ? (r.inPlay ? 1 : 0) : -1,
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
    const end = samples.at(-1);
    return {
      walked: Math.hypot(a1.x - a0.x, a1.z - a0.z),
      s: smoothness(samples),
      gap: end ? Math.hypot(end[1] - a1.x, end[2] - a1.z) : Number.NaN,
      outOfPlay: samples.filter((x) => x[5] !== 1).length,
    };
  };
  if (REMOTE) await until(b, inPlay(ja.id), 10_000);
  let w = await walk();
  if (REMOTE && w.outOfPlay > 0) {
    await until(b, inPlay(ja.id), 10_000);
    w = { ...(await walk()), retried: true };
  }
  const { walked, s, gap } = w;
  report.walk = { walked: +walked.toFixed(2), puppet: s, endGap: +gap.toFixed(3) };
  if (REMOTE) Object.assign(report.walk, { outOfPlayFrames: w.outOfPlay, retried: !!w.retried });
  check('a walked', walked > 3, walked);
  check('b saw a move as far', Math.abs((s.moved ?? 0) - walked) < 0.5, s.moved);
  check('b puppet ends where a stands', gap < 0.3, gap);
  check(
    'b puppet moves smoothly',
    s.movingFrames > 30 && s.stalls <= s.movingFrames * 0.1 && s.maxStep < s.medianStep * 3 + 0.02,
    s,
  );

  // A runs to B along the nav grid while B stands, then both turn face to face for the nameplate
  // and the screenshots. With URL a bot may have sent either one to a spawn point: wait until both
  // are in play, and run to B once more if they ended up apart.
  const nav = await loadNav();
  report.approach = await walkTo(a, jb.id, nav, REMOTE ? 90_000 : 60_000);
  await sleep(1500);
  if (REMOTE) {
    const both = `window.__net.session?.client?.state?.alive !== false && ${inPlay(ja.id)}`;
    await until(b, both, 10_000);
    if ((await b.ev(faceSlot(ja.id))) > 10) {
      report.approachAgain = await walkTo(a, jb.id, nav, 45_000);
      await sleep(1500);
      await until(b, both, 10_000);
    }
  }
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
  if (plate.expect && plate.cut) {
    // Only the nearer of two overlapping plates shows; a cut plate has a stale transform.
    check(
      "b's plate for a is hidden behind a nearer plate",
      plate.found && plate.display === 'none',
      plate,
    );
  } else if (plate.expect) {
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
    // Over the internet a pong is slow 100 ms past the lowest one rather than past 0.
    const low = REMOTE ? Math.min(r.settled.minRtt ?? 1e9, r.end.minRtt ?? 1e9) : 0;
    const kept = [...new Set([...r.settled.samples, ...r.end.samples])];
    const slow = kept.filter((x) => x > low + 100);
    r.unmatched = slow.filter((x) => !stalls.some(([, len]) => len >= x - low - 100));
    // Both lowest pongs under the bound; a missing one (null: no pong kept) fails.
    const lows = [r.settled.minRtt, r.end.minRtt];
    const lowsUnder = (ms) => lows.every((v) => Number.isFinite(v) && v < ms);
    if (REMOTE) {
      check(
        `${t} round trip under ${RTT_FAST_MS} ms, at most two slow pongs not behind a stall`,
        lowsUnder(RTT_FAST_MS) && r.unmatched.length <= 2,
        r,
      );
      report.longTasks ??= {};
      report.longTasks[t] = {
        stalls: stalls.length,
        totalMs: stalls.reduce((sum, x) => sum + x[1], 0),
        first: stalls[0] ?? null,
      };
    } else {
      check(
        `${t} round trip fast, slow pongs only behind main-thread stalls`,
        lowsUnder(50) && r.unmatched.length === 0,
        r,
      );
    }
  }
  if (REMOTE) {
    report.stats = { a: await netStats(a), b: await netStats(b) };
    report.a.end = await netState(a);
    report.b.end = await netState(b);
  }
  await shoot(b, SHOT);
  await shoot(a, SHOT_A);

  // Closing A's tab (pagehide) must take A out of B's room (with URL a bot may take the seat).
  await closeTab(a);
  const left = await until(
    b,
    REMOTE
      ? `!window.__net.session?.client?.roster?.some((e) => e.id === ${ja.id} && !e.bot)`
      : `window.__net.players === 1 && !window.__net.session?.remote?.puppet(${ja.id})`,
    8000,
  );
  check('a leaving frees its seat in b', left, await netState(b));

  // A new public free-for-all room through the lobby (with URL, bots join it too).
  const c = await openTab(pageUrl(base), 'c');
  check('c ready', await until(c, 'window.__ready === true', READY_MS));
  await loadTimes(c);
  const jc = await joinRoom(c, 'Charlie', { kind: 'create', private: false, mode: 'ffa' });
  report.c = jc;
  check(
    'c creates a public free-for-all room',
    jc.phase === 'joined' &&
      jc.room &&
      jc.room !== ja.room &&
      jc.mode === 'ffa' &&
      jc.private === false &&
      (REMOTE ? jc.humans === 1 : jc.players === 1),
    jc,
  );
  if (REMOTE) {
    await sleep(3000);
    report.c.after = await netState(c);
    report.stats.b = await netStats(b);
    report.stats.c = await netStats(c);
  }
  // Leave both rooms the way a player closing the tab does: its pagehide handler sends leave, which
  // frees the seat at once. A tab that only drops (Chrome's exit gives 1001 or 1006) has its seat
  // held for a resume, and a later run on this server would meet it. So the server's own count must
  // fall by two (one if C got no seat); on a live server other people come and go, so a miss there
  // gets a second look and then counts as inconclusive, not as a failure.
  const server = REMOTE ? await b.ev('window.__net.serverUrl') : SERVER;
  const leaving = jc.phase === 'joined' ? 2 : 1;
  const before = await peopleInRooms(server);
  await closeTab(b);
  await closeTab(c);
  const freed = (n) => Number.isFinite(before) && Number.isFinite(n) && n <= before - leaving;
  const t0 = Date.now();
  let after = await pollPeople(server, freed);
  const retried = Boolean(REMOTE) && !freed(after);
  if (retried) after = await pollPeople(server, freed);
  report.seats = { server, leaving, before, after, ms: Date.now() - t0 };
  if (retried) report.seats.retried = true;
  if (freed(after) || !REMOTE) {
    check("the server frees b's and c's seats", freed(after), report.seats);
  } else {
    report.seats.verdict = 'inconclusive on a shared server';
  }
}

async function runPerf(openTab, base) {
  const a = await openTab(pageUrl(base), 'a');
  check('ready', await until(a, 'window.__ready === true', READY_MS));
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

/**
 * JS giving what the tab shows of its link: the phase, the status banner's and the card's text
 * (null while hidden), whether the away notice shows, the close code and reason, the room and
 * seat, its own roster entry's team and score (null while it has none), the lobby's state and
 * whether the page has reloaded since the watch began.
 */
const LINK_STATE = `JSON.stringify((() => {
  const shown = (id) => {
    const e = document.getElementById(id);
    return e && !e.hidden ? e : null;
  };
  const say = (list) =>
    list
      .filter((e) => e && !e.hidden)
      .map((e) => e.textContent.trim())
      .filter(Boolean)
      .join(' · ');
  const banner = shown('net-status');
  const card = shown('net-card');
  return {
    phase: window.__net?.phase ?? null,
    banner: banner ? say([...banner.children]) : null,
    card: card
      ? say([document.getElementById('net-card-h'), document.getElementById('net-card-p')])
      : null,
    away: Boolean(shown('net-away')),
    closeCode: window.__net?.closeCode ?? null,
    closeReason: window.__net?.closeReason ?? null,
    room: window.__net?.room ?? null,
    seat: window.__net?.id ?? null,
    me: (() => {
      const c = window.__net?.session?.client;
      const e = c?.roster?.find((r) => r.id === c.id);
      return e
        ? { team: e.team, eliminations: e.eliminations, timesEliminated: e.timesEliminated }
        : null;
    })(),
    lobby: document.getElementById('net-lobby')?.dataset.state ?? null,
    reloaded: window.__watchMark !== 1,
  };
})())`;

/** Whether two roster readings agree on team and score; a missing one is never the same. */
const sameMe = (a, b) =>
  Boolean(a && b) &&
  a.team === b.team &&
  a.eliminations === b.eliminations &&
  a.timesEliminated === b.timesEliminated;

/**
 * The drops in a watch log, each from a change out of `joined` to the next change back into it:
 * the room, seat, team and score it left, the close code and reason, every close code seen
 * meanwhile, the texts shown, the highest reconnect attempt, whether Quick Play re-queued (the
 * room was gone), and once back, how long that took, the room, seat, team and score it landed
 * with, and whether each matches.
 */
function dropsOf(log) {
  const drops = [];
  let cur = null;
  let prev = null;
  for (const e of log) {
    if (!cur && prev?.phase === 'joined' && e.phase !== 'joined') {
      cur = {
        at: e.t,
        s: e.s,
        from: { room: prev.room, seat: prev.seat, me: prev.me ?? null },
        closeCode: e.closeCode,
        closeReason: e.closeReason,
        codes: [],
        shown: [],
        attempts: 0,
        requeued: false,
      };
      drops.push(cur);
    }
    if (cur) {
      if (e.closeCode && !cur.codes.includes(e.closeCode)) cur.codes.push(e.closeCode);
      for (const text of [e.banner, e.card]) {
        if (text && !cur.shown.includes(text)) cur.shown.push(text);
        const n = Number(/Attempt (\d+) of/.exec(text ?? '')?.[1] ?? 0);
        cur.attempts = Math.max(cur.attempts, n);
        if (/^That room closed/.test(text ?? '')) cur.requeued = true;
      }
      if (e.reloaded) cur.reloaded = true;
      if (e.phase === 'joined') {
        Object.assign(cur, {
          rejoinMs: Math.round((e.s - cur.s) * 1000),
          room: e.room,
          seat: e.seat,
          me: e.me ?? null,
          sameRoom: e.room === cur.from.room,
          sameSeat: e.seat === cur.from.seat,
          sameScore: sameMe(e.me, cur.from.me),
        });
        cur = null;
      }
    }
    prev = e;
  }
  return drops;
}

/** One tab in a quick-play room for WATCH_MIN minutes, logging each change in its link. */
async function runWatch(openTab, closeTab, base) {
  const a = await openTab(pageUrl(base), 'a');
  check('ready', await until(a, 'window.__ready === true', READY_MS));
  await loadTimes(a);
  const ja = await joinRoom(a, 'Watcher', { kind: 'quick' });
  report.a = ja;
  check('joined', ja.phase === 'joined' && ja.room, ja);
  if (ja.phase !== 'joined') return;
  await a.ev('(window.__watchMark = 1), 1');
  process.stderr.write(`watching room ${ja.room} seat ${ja.id}\n`);
  const log = [];
  report.watch = {
    minutes: WATCH_MIN,
    ...(WATCH_AFTER_S > 0 ? { after: WATCH_AFTER_S } : {}),
    log,
  };
  const t0 = Date.now();
  let end = t0 + WATCH_MIN * 60_000;
  const down = ['connecting', 'reconnecting', 'unreadable'];
  let last = '';
  let phase = '';
  let shots = 0;
  let turned = t0;
  let sign = 1;
  for (;;) {
    const now = Date.now();
    let s;
    try {
      s = JSON.parse(await a.ev(LINK_STATE));
    } catch (err) {
      s = { phase: 'unreadable', error: String(err?.message ?? err) };
    }
    const text = JSON.stringify(s);
    if (text !== last) {
      last = text;
      const entry = { t: new Date(now).toISOString(), s: +((now - t0) / 1000).toFixed(2), ...s };
      log.push(entry);
      process.stderr.write(`${JSON.stringify(entry)}\n`);
      if (s.phase !== phase) {
        // Back from a drop: with WATCH_AFTER the watch ends that long from now.
        if (s.phase === 'joined' && phase !== '' && WATCH_AFTER_S > 0) {
          end = now + WATCH_AFTER_S * 1000;
        }
        phase = s.phase;
        entry.shot = ++shots;
        try {
          await shoot(a, SHOT.replace(/\.png$/, `-${shots}.png`));
          if (phase === 'joined') entry.net = await netState(a);
        } catch (err) {
          entry.shotError = String(err?.message ?? err);
        }
      }
    }
    // Past the end with the link down, the watch goes on until it is back, three minutes at most.
    if (now >= end && (!down.includes(phase) || now >= end + 180_000)) break;
    if (phase === 'joined' && now - turned >= 20_000) {
      // A small turn now and then, so the seat never looks idle.
      turned = now;
      sign = -sign;
      await a.ev(`(window.__G.player.yaw += ${0.02 * sign}), 1`).catch(() => {});
    }
    await sleep(250);
  }
  const drops = dropsOf(log);
  report.watch.drops = drops;
  check('the link dropped', drops.length > 0, drops.length);
  check(
    'each drop closed with 1012 (drain) or 1006 (cut)',
    drops.length > 0 && drops.every((d) => d.closeCode === 1012 || d.closeCode === 1006),
    drops.map((d) => d.closeCode),
  );
  check(
    'the tab rejoined by itself after each drop',
    drops.length > 0 && drops.every((d) => d.rejoinMs !== undefined && !d.reloaded),
    drops.map((d) => ({
      closeCode: d.closeCode,
      codes: d.codes,
      attempts: d.attempts,
      requeued: d.requeued,
      rejoinMs: d.rejoinMs,
      sameRoom: d.sameRoom,
      sameSeat: d.sameSeat,
      sameScore: d.sameScore,
      before: d.from.me,
      after: d.me,
    })),
  );
  try {
    report.watch.end = await netState(a);
    report.watch.stats = await netStats(a);
  } catch (err) {
    report.watch.endError = String(err?.message ?? err);
  }
  // Leave the room as a player closing the tab does: the page's pagehide handler sends leave and
  // closes the socket with 1000. The leave and the close go out before the tab and Chrome close.
  try {
    const t = new Date().toISOString();
    await a.ev(
      "window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })), 1",
    );
    await until(a, "window.__net?.phase !== 'joined'", 3000);
    report.watch.left = { t, from: phase, phase: await a.ev('window.__net?.phase ?? null') };
  } catch (err) {
    report.watch.leftError = String(err?.message ?? err);
  }
  await sleep(LEAVE_MS);
  await closeTab(a);
}

const web = REMOTE ? null : await serve();
const base = REMOTE || `http://127.0.0.1:${WEB_PORT}/`;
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
  // Each tab gets a browser context of its own, as a player on another machine: no local storage
  // in common (the lobby's saved name, and each room's resume token with the name that joined).
  const openTab = async (url, name) => {
    const { browserContextId } = await browser.send('Target.createBrowserContext');
    const { targetId } = await browser.send('Target.createTarget', {
      url: 'about:blank',
      newWindow: true,
      width: WIDTH,
      height: HEIGHT,
      browserContextId,
    });
    const tab = await cdp(`ws://127.0.0.1:${port}/devtools/page/${targetId}`);
    tab.targetId = targetId;
    tab.name = name;
    report.errors[name] = tab.logs;
    if (REMOTE) {
      report.sockets ??= {};
      report.sockets[name] = tab.sockets;
    }
    tabs.push(tab);
    await tab.send('Runtime.enable');
    await tab.send('Page.enable');
    await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (REMOTE) await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: LOAD_PROBE });
    await tab.send('Page.navigate', { url });
    return tab;
  };
  const closeTab = async (tab) => {
    await browser.send('Target.closeTarget', { targetId: tab.targetId });
    tab.close();
  };
  if (WATCH_MIN > 0) await runWatch(openTab, closeTab, base);
  else if (MODE === 'perf') await runPerf(openTab, base);
  else await runTabs(openTab, closeTab, base);
} catch (err) {
  check('ran to the end', false, String(err?.stack ?? err));
} finally {
  chrome.kill();
  web?.close();
  await sleep(500);
  rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
const errors = Object.values(report.errors).flat();
check('no console errors', errors.length === 0, errors.length || undefined);
console.log(JSON.stringify(report, null, 1));
process.exitCode = Object.values(report.checks).every((c) => c.ok) ? 0 : 1;
