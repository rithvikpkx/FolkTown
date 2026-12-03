/**
 * Browser checks for online play against a LOCAL game server (never the live one), in headless
 * Chrome: play at a lag, a dropped network, a seat taken over by a second tab and hostile names.
 *
 *   tools/hifi/ft-lock.sh node tools/net/browser-checks.mjs --dist dist/saltline-check
 *   pnpm net:checks -- --only drop,names
 *
 * It starts a game server (bots fill every room to --players seats, one arena, a 3 s warm-up, no
 * score limit), serves the build and runs each case in its own room and tabs, each tab a browser
 * context of its own (its own local storage, as a player on another machine) unless it says so:
 *
 * - lag: a tab at ?lag=150&jitter=40 joins by Quick Play, opens the net panel (F3) as
 *   it is seated, logs the round trip shown in the first 2 s, then moves for 20 s (forward,
 *   strafes, back, sprint, jumps, turning all along) while every reconciliation's prediction
 *   error is logged (NetClient's predictor, wrapped in the page). Then it hunts: it aims at the
 *   nearest bot in sight (the world leaves the line clear), where this tab draws it (what lag
 *   compensation must honour), and attacks in taps until the server confirms hits, walking toward
 *   the nearest bot while none is in sight. Passes when the panel shows the rewind time, the RTT
 *   is near the lag (from when the join pongs are in, within 2 s of joining), the p99 correction
 *   while moving is under 0.25 m and a hit registers. What showed while the join pongs came in
 *   is reported, not judged: until the last is in, rttMs is the lowest so far, so one held up by
 *   a main-thread stall shows until the next arrives. The clock's seed also takes the two regular
 *   pongs after the join pongs; they can only lower rttMs, never below the true round trip.
 * - drop: a tab connects through a local TCP relay; a second tab watches the room. The first
 *   attacks bots (never the watcher) until it scores an elimination, so the score it must come
 *   back to isn't 0. Then its network is cut for 5 s: first with DevTools' offline mode; if the
 *   open socket survives that, with the relay (the browser's connection is dropped and new ones
 *   refused, while the server's side stays open and silent, as on a dead network). Passes when
 *   the reconnect banner shows, the tab comes back to the same seat and score (a resumed welcome)
 *   and the watcher's roster never holds a second copy of the player.
 * - takeover: a second tab of the same browser (the first tab's browser context, so the
 *   same local storage, where the game files each room's newest resume token) opens the room's
 *   link and joins. It must present the stored token and take the seat. If it doesn't, the
 *   protocol path is checked as well: a third tab sends the first tab's resume token. The tab
 *   with the token must get the seat, and the first tab must show the takeover card (4001) and
 *   stay closed, with no reconnect war for 10 s.
 * - names: the long hostile name (markup with an attack handler, a right-to-left
 *   override, zero-width characters, a 40-character run) must be refused by the lobby and, sent
 *   raw, by the server (4000), as must one that fits the hello but not the name rules. Then two
 *   players are seated with hostile names that clean to 16 characters (`<svg/onload=f()>` and
 *   `<img src=x>WWWWW`, sent raw with bidi and zero-width characters). Each tab logs, frame by
 *   frame, every nameplate that shows, and apart from those every plate hidden behind a nearer
 *   one (remote-players' plateCut; the hidden element keeps the name). The two walk toward each
 *   other (steering round buildings) until each has shown the other's plate or has the other's
 *   head in sight, look at each other (once more, walking and looking, while a plate is missing),
 *   then fight until each feed names the other. Each tab must show the other's name as the
 *   server's cleaned plain text on the nameplate (text only, no elements; a plate only ever
 *   hidden behind a nearer one counts by its text, and the table says so), scoreboard and feed,
 *   with the roster and lobby holding the cleaned names.
 *   Nothing may be injected, no dialog may open (the page's f() opens one) and no format
 *   character may show.
 *
 * Prints a pass/fail table (JSON with --json); --out writes the JSON too. Exit 0 when every check
 * passes, 1 on a failure or error, 2 on bad options or a missing build.
 */
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer as createTcpServer, connect as tcpConnect } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { KEY_PREFIX } from '../../packages/saltline/src/net/resume-store.js';
import { CloseCode, cleanName, NAME_PROBLEM_TEXT } from '../../packages/shared/src/net/index.ts';
import {
  HEIGHT,
  launchChrome,
  note,
  onExit,
  ROOT,
  servePage,
  shot,
  sleep,
  startGame,
  stopChrome,
  until,
  WIDTH,
} from './browser-kit.mjs';
import {
  aimAngles,
  changes,
  dropSummary,
  earlyRtt,
  hiddenChars,
  LONG_HOSTILE,
  MID_HOSTILE,
  nameCopies,
  panelMs,
  SHORT_HOSTILE,
  SVG_HOSTILE,
  spread,
  table,
} from './check-helpers.mjs';
import { rounded } from './perf-stats.mjs';

const CASES = ['lag', 'drop', 'takeover', 'names'];
const USAGE = `usage: node tools/net/browser-checks.mjs [options]
  --only LIST          cases, comma-separated: ${CASES.join(',')} (all)
  --dist DIR           the Saltline build ($DIST, else packages/saltline/dist)
  --players N          seats per room, bots included (8)
  --arena ID           pin every match to this arena; '' for any (belltower)
  --game-port N        the local game server (9191)
  --web-port N         the page server (9192)
  --proxy-port N       the relay that cuts the drop case's network (9193)
  --lag-ms N           lag: ?lag= extra round trip, ms (150)
  --jitter-ms N        lag: ?jitter=, ms (40)
  --move-seconds S     lag: time spent moving (20)
  --attack-seconds S   lag: the most time spent hunting a bot to hit (30)
  --meet-seconds S     names: the most time for the two players to meet (45)
  --fight-seconds S    names: the most time for the feed to name both (45)
  --correction-p99 M   lag: budget for the p99 prediction correction, m (0.25)
  --drop-seconds S     drop: how long the network stays cut (5)
  --drop-method M      drop: auto (offline mode, then the relay), cdp or relay (auto)
  --score-seconds S    drop: the most time for the dropper to score an elimination (60)
  --watch-seconds S    takeover: how long to watch for a reconnect war (10)
  --shots DIR          save screenshots there
  --shot-prefix P      screenshot file prefix (check-)
  --out FILE           also write the JSON report there
  --json               print the JSON report instead of the table
  --headful            show the browser`;

/** Aim this far above a player's feet to attack (the chest). */
const CHEST_M = 0.9;
/**
 * Look this far above a player's feet to read their nameplate: it hangs over the head, and
 * remote-players.js shows it only while the line from the camera to the head is clear.
 */
const HEAD_M = 1.55;
/** Attack only players in sight within this distance, m. */
const SIGHT_M = 40;
/** names: the two have met once each has the other in sight this close, m (plates show to 40). */
const MEET_M = 30;
/** lag: the round trip shown must be near the lag already this soon after joining, ms. */
const EARLY_MS = 2000;
/** lag: how long Quick Play may take to seat the tab, ms. */
const LAG_JOIN_MS = 60_000;
const CREATE = { kind: 'create', private: true, mode: 'ffa' };
const LIVE = `window.__net?.session?.client?.match?.phase === 'live'`;
const KEYS = {
  KeyW: ['w', 87],
  KeyA: ['a', 65],
  KeyS: ['s', 83],
  KeyD: ['d', 68],
  ShiftLeft: ['Shift', 16],
  Space: [' ', 32],
  Tab: ['Tab', 9],
};
/** The lag case's 20 s of movement: keys held, seconds, jumping. */
const MOVES = [
  [['KeyW'], 3, false],
  [['KeyW', 'ShiftLeft'], 3, true],
  [['KeyA'], 2, false],
  [['KeyD'], 2, true],
  [['KeyS'], 2, false],
  [['KeyW', 'KeyA', 'ShiftLeft'], 3, false],
  [['KeyW', 'KeyD'], 3, true],
  [['KeyW', 'ShiftLeft'], 2, true],
];

// ---------------------------------------------------------------------------------------------
// Options

function readOptions(argv) {
  const { values: v } = parseArgs({
    args: argv,
    strict: true,
    options: {
      only: { type: 'string', default: CASES.join(',') },
      dist: { type: 'string', default: process.env.DIST || 'packages/saltline/dist' },
      players: { type: 'string', default: '8' },
      arena: { type: 'string', default: 'belltower' },
      'game-port': { type: 'string', default: '9191' },
      'web-port': { type: 'string', default: '9192' },
      'proxy-port': { type: 'string', default: '9193' },
      'lag-ms': { type: 'string', default: '150' },
      'jitter-ms': { type: 'string', default: '40' },
      'move-seconds': { type: 'string', default: '20' },
      'attack-seconds': { type: 'string', default: '30' },
      'meet-seconds': { type: 'string', default: '45' },
      'fight-seconds': { type: 'string', default: '45' },
      'correction-p99': { type: 'string', default: '0.25' },
      'drop-seconds': { type: 'string', default: '5' },
      'drop-method': { type: 'string', default: 'auto' },
      'score-seconds': { type: 'string', default: '60' },
      'watch-seconds': { type: 'string', default: '10' },
      shots: { type: 'string' },
      'shot-prefix': { type: 'string', default: 'check-' },
      out: { type: 'string' },
      json: { type: 'boolean', default: false },
      headful: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  if (v.help) return { help: true };
  const num = (k, min, max) => {
    const n = Number(v[k]);
    if (!Number.isFinite(n) || n < min || n > max) throw new Error(`--${k} must be ${min}–${max}`);
    return n;
  };
  const only = v.only
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const unknown = only.filter((c) => !CASES.includes(c));
  if (unknown.length || !only.length) throw new Error(`--only takes ${CASES.join(', ')}`);
  if (!['auto', 'cdp', 'relay'].includes(v['drop-method'])) {
    throw new Error('--drop-method takes auto, cdp or relay');
  }
  return {
    only: CASES.filter((c) => only.includes(c)),
    dist: resolve(ROOT, v.dist),
    players: num('players', 2, 16),
    arena: v.arena,
    gamePort: num('game-port', 1, 65535),
    webPort: num('web-port', 1, 65535),
    proxyPort: num('proxy-port', 1, 65535),
    lagMs: num('lag-ms', 0, 2000),
    jitterMs: num('jitter-ms', 0, 1000),
    moveSeconds: num('move-seconds', 2, 300),
    attackSeconds: num('attack-seconds', 2, 300),
    meetSeconds: num('meet-seconds', 2, 300),
    fightSeconds: num('fight-seconds', 2, 300),
    correctionP99: num('correction-p99', 0, 10),
    dropSeconds: num('drop-seconds', 1, 25),
    dropMethod: v['drop-method'],
    scoreSeconds: num('score-seconds', 2, 300),
    watchSeconds: num('watch-seconds', 1, 120),
    shots: v.shots ? resolve(v.shots) : null,
    shotPrefix: v['shot-prefix'],
    out: v.out ? resolve(v.out) : null,
    json: v.json,
    headful: v.headful,
  };
}

// ---------------------------------------------------------------------------------------------
// Page code: self-contained functions run in the tab (see `call`)

/**
 * Installed in each tab once the game is ready. Logs sockets, hellos (rewritten by
 * `__chk.rewrite` first, to send a raw name or a resume token), closes, welcomes and the
 * server-confirmed hits; records added elements an injected name would bring. Defines f() and
 * F(), which an injected `<svg onload=f()>` would call: they open a dialog.
 */
function pageHook() {
  if (window.__chk) return 1;
  const c = { sockets: 0, hellos: [], closes: [], welcomes: [], rewrite: null, hits: 0 };
  Object.assign(c, { xss: 0, injected: [] });
  window.__chk = c;
  const send = WebSocket.prototype.send;
  WebSocket.prototype.send = function (data) {
    let out = data;
    if (typeof data === 'string' && data.includes('"hello"')) {
      try {
        const m = JSON.parse(data);
        if (m.t === 'hello') {
          if (c.rewrite) Object.assign(m, c.rewrite);
          c.hellos.push({ name: m.name, resume: m.resume ?? null, join: m.join });
          out = JSON.stringify(m);
        }
      } catch {}
    }
    return send.call(this, out);
  };
  window.WebSocket = new Proxy(window.WebSocket, {
    construct(T, args) {
      const ws = Reflect.construct(T, args);
      c.sockets++;
      ws.addEventListener('close', (e) => c.closes.push(e.code));
      return ws;
    },
  });
  const G = window.__G;
  G.events.on('net:welcome', (w) =>
    c.welcomes.push({ id: w.id, room: w.room, resumed: w.resumed }),
  );
  G.events.on('net:hit', () => {
    c.hits++;
  });
  window.f = () => {
    c.xss++;
    alert('a player name ran as markup');
  };
  window.F = window.f;
  const BAD = '[onload],[onerror],img[src="x" i],script:not([src])';
  new MutationObserver((muts) => {
    for (const m of muts) {
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        for (const e of [...(n.matches(BAD) ? [n] : []), ...n.querySelectorAll(BAD)]) {
          c.injected.push(e.outerHTML.slice(0, 160));
        }
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  return 1;
}

/** The tab's online state: phase, seat, banner and card texts, the hook's logs. */
function pageNet() {
  const n = window.__net;
  const c = window.__chk;
  const el = (id) => document.getElementById(id);
  // Text nodes joined with spaces, so a heading and its detail read as two words.
  const text = (id) => {
    const parts = [];
    const e = el(id);
    const walk = e && document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = walk?.nextNode(); n; n = walk.nextNode()) parts.push(n.nodeValue);
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  };
  const banner = el('net-status');
  const card = el('net-card');
  return {
    phase: n?.phase ?? null,
    id: n?.id ?? -1,
    room: n?.room ?? null,
    players: n?.players ?? 0,
    match: n?.session?.client?.match?.phase ?? null,
    closeCode: n?.closeCode ?? null,
    banner: banner && !banner.hidden ? text('net-status') : '',
    card: card && !card.hidden ? `${text('net-card-h')} / ${text('net-card-p')}` : '',
    lobby: el('net-lobby')?.dataset.state ?? null,
    lobbyText: text('net-state'),
    sockets: c?.sockets ?? 0,
    closes: c?.closes ?? [],
    welcomes: c?.welcomes ?? [],
  };
}

/** The roster as this tab has it. */
function pageRoster() {
  const cl = window.__net?.session?.client;
  return (cl?.roster ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    bot: e.bot,
    eliminations: e.eliminations,
    timesEliminated: e.timesEliminated,
  }));
}

/** This tab's own roster entry, with the room. */
function pageSeat() {
  const cl = window.__net?.session?.client;
  const e = cl?.roster?.find((r) => r.id === cl.id);
  if (!e) return null;
  const { id, name, eliminations, timesEliminated } = e;
  return { id, name, eliminations, timesEliminated, room: cl.room };
}

/** The resume tokens filed in this tab's local storage: the keys under resume-store.js's prefix. */
function pageResumeKeys(prefix) {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(prefix));
  } catch {
    return [];
  }
}

/** The lag case's sampler: every reconciliation's error while alive, path walked, a slow turn. */
function pageLagSampler() {
  const G = window.__G;
  const cl = window.__net.session.client;
  const pr = cl.predictor;
  const L = { errs: [], unknown: 0, corrections: cl.stats.corrections, snaps: cl.stats.snaps };
  Object.assign(L, { path: 0, frames: 0, alive: true, spawnAt: performance.now(), turn: true });
  window.__lag = L;
  const reconcile = pr.reconcile;
  pr.reconcile = function (...a) {
    const e = reconcile.apply(this, a);
    if (L.alive && performance.now() - L.spawnAt > 1000) {
      if (Number.isFinite(e)) L.errs.push(e);
      else L.unknown++;
    }
    return e;
  };
  let last = null;
  const tick = () => {
    const p = G.player;
    const alive = p.alive !== false;
    if (alive && !L.alive) L.spawnAt = performance.now();
    L.alive = alive;
    if (last && alive) {
      const d = Math.hypot(p.pos.x - last.x, p.pos.z - last.z);
      if (d < 3) L.path += d;
    }
    last = { x: p.pos.x, z: p.pos.z };
    if (L.turn && alive) p.yaw += 0.012;
    L.frames++;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return 1;
}

/**
 * Set before the lag case's join. Once online.js is seated (`window.__net.phase` turns 'joined' in
 * the task that also binds F3), it opens the net panel with F3, then for `windowMs` reads every
 * 50 ms the round trip this tab shows: NetStats' rttMs (the panel's source), the panel's text,
 * and ServerClock's `joinPongsDue` (the join pongs still due) and `rttSeedIsLate` (rttMs holds
 * only pongs handled late). The readings, `{ t, rtt, panel, left, late }` with t in ms after
 * joining, land in `window.__early`. The poll stops `windowMs` after the seat, and
 * `joinMs + windowMs` after this call at the latest, so a tab that is never seated stops too;
 * either way `done` turns true.
 */
function pageEarlyRtt(windowMs, joinMs) {
  const E = { samples: [], done: false };
  window.__early = E;
  // The deadline starts with the case, not with the seat.
  const end = performance.now() + joinMs + windowMs;
  let at = 0;
  const stop = () => {
    E.done = true;
    clearInterval(timer);
  };
  const timer = setInterval(() => {
    const now = performance.now();
    if (now >= end) {
      stop();
      return;
    }
    const net = window.__net;
    if (!at) {
      if (net?.phase !== 'joined') return;
      at = now;
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { code: 'F3', key: 'F3', bubbles: true }),
      );
    }
    const t = now - at;
    const client = net?.session?.client;
    const rtt = client?.stats?.rttMs;
    const clock = client?.clock;
    const panel = document.getElementById('net-debug');
    E.samples.push({
      t: Math.round(t),
      rtt: Number.isFinite(rtt) ? rtt : null,
      panel: panel && !panel.hidden ? panel.textContent : null,
      left: typeof clock?.joinPongsDue === 'number' ? clock.joinPongsDue : null,
      late: typeof clock?.rttSeedIsLate === 'boolean' ? clock.rttSeedIsLate : null,
    });
    if (t >= windowMs) stop();
  }, 50);
  return 1;
}

function pageLagRead() {
  const L = window.__lag;
  const s = window.__net.session.client.stats;
  const panel = document.getElementById('net-debug');
  return {
    errs: L.errs,
    unknown: L.unknown,
    corrections: s.corrections - L.corrections,
    snaps: s.snaps - L.snaps,
    clientP99: s.predictionErrorP99M,
    rtt: s.rttMs,
    rewind: s.lastRewindMs,
    path: L.path,
    frames: L.frames,
    panelOpen: Boolean(panel && !panel.hidden),
    panel: panel?.textContent ?? '',
  };
}

/**
 * Picks a target among the remote players drawn in play, as this tab draws them (skipping
 * `o.skip`): seat `o.prefer` when it is in sight, else the nearest in sight, within `o.range` m.
 * In sight: the world (G.physics.raycast) leaves the line from the eye to the point `o.at` m above
 * the feet clear (the chest to attack, the head as for the nameplates). Turns the view to that
 * point. Returns `{ target, goal }`, `goal` being the seat to walk toward (`o.prefer` if drawn,
 * else the nearest), or null while out of play. `angles` is check-helpers' aimAngles.
 */
function pageAim(angles, o) {
  const G = window.__G;
  const cl = window.__net?.session?.client;
  const me = G.player;
  if (!cl || me.alive === false) return null;
  const eye = cl.tuning?.move?.standEye ?? 1.6;
  const from = { x: me.pos.x, y: me.pos.y + eye, z: me.pos.z };
  const clear = (to, dist) => {
    const d = { x: (to.x - from.x) / dist, y: (to.y - from.y) / dist, z: (to.z - from.z) / dist };
    const hit = G.physics?.raycast(from, d, dist);
    return !hit || hit.dist >= dist - 0.6;
  };
  let target = null;
  let goal = null;
  cl.remotes.forEach((r, slot) => {
    if (!r?.visible || !r.inPlay || slot === cl.id || o.skip.includes(slot)) return;
    const to = { x: r.x, y: r.y + o.at, z: r.z };
    const a = angles(from, to);
    const rank = slot === o.prefer ? -1 : a.dist;
    if (!goal || rank < goal.rank) goal = { slot, x: r.x, z: r.z, dist: a.dist, rank };
    if (a.dist > o.range || !clear(to, a.dist)) return;
    if (!target || rank < target.rank) target = { ...a, slot, rank };
  });
  if (target) {
    me.yaw = target.yaw;
    me.pitch = target.pitch;
  }
  return { target, goal };
}

/**
 * Faces the free heading nearest the point (x, z): the world is probed 3 m ahead at knee and
 * chest height, keeping to one side along a wall. Every 2.5 s of walking without 1 m of progress
 * swaps the side (and reports `stuck`, to jump). `fresh` restarts that watch.
 */
function pageSteer(goal, fresh) {
  const G = window.__G;
  const p = G.player;
  const now = performance.now();
  if (fresh || !window.__steer) {
    window.__steer = { side: window.__steer?.side ?? 1, x: p.pos.x, z: p.pos.z, t: now };
  }
  const S = window.__steer;
  let stuck = false;
  if (now - S.t > 2500) {
    stuck = Math.hypot(p.pos.x - S.x, p.pos.z - S.z) < 1;
    if (stuck) S.side = -S.side;
    Object.assign(S, { x: p.pos.x, z: p.pos.z, t: now });
  }
  const dx = goal.x - p.pos.x;
  const dz = goal.z - p.pos.z;
  const want = Math.atan2(-dx, -dz);
  const free = (yaw) => {
    const d = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
    for (const h of [0.6, 1.4]) {
      const hit = G.physics?.raycast({ x: p.pos.x, y: p.pos.y + h, z: p.pos.z }, d, 3);
      if (hit && hit.dist < 2.9) return false;
    }
    return true;
  };
  let yaw = null;
  for (let i = 0; i <= 12 && yaw === null; i++) {
    for (const s of i ? [S.side, -S.side] : [1]) {
      if (free(want + (s * i * Math.PI) / 12)) {
        yaw = want + (s * i * Math.PI) / 12;
        if (i) S.side = s;
        break;
      }
    }
  }
  p.yaw = yaw ?? want + Math.PI;
  p.pitch = 0;
  return { dist: Math.hypot(dx, dz), stuck };
}

/** The nameplates showing and the feed's lines. */
function pageShown() {
  const all = (sel) => [...document.querySelectorAll(sel)];
  return {
    plates: all('#net-plates > div')
      .filter((e) => e.style.display !== 'none')
      .map((e) => e.textContent),
    feed: all('.h-fl').map((e) => e.textContent),
  };
}

/**
 * names: logs, frame by frame, every nameplate text that shows (`__chk.plates`, text → frames)
 * and, apart from those, every plate hidden behind a nearer one (`__chk.cutPlates`: remote-players'
 * plateCut says so, and the hidden element still holds the plate's text, found by the roster's
 * name), with the most elements any of them held (`__chk.plateKids`, 0 for plain text).
 */
function pagePlateLog() {
  const c = window.__chk;
  if (c.plates) return 1;
  c.plates = new Map();
  c.cutPlates = new Map();
  c.plateKids = 0;
  const log = (map, e) => {
    map.set(e.textContent, (map.get(e.textContent) ?? 0) + 1);
    c.plateKids = Math.max(c.plateKids, e.childElementCount);
  };
  const tick = () => {
    const els = [...document.querySelectorAll('#net-plates > div')];
    const hidden = els.filter((e) => e.style.display === 'none');
    for (const e of els) if (e.style.display !== 'none') log(c.plates, e);
    const s = window.__net?.session;
    for (const r of s?.client?.roster ?? []) {
      if (s.remote?.plateCut?.(r.id) !== true) continue;
      const e = hidden.find((h) => h.textContent === r.name);
      if (e) log(c.cutPlates, e);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return 1;
}

/**
 * Every element's text with the surface it is on ('plate', 'board', 'feed', else the nearest id),
 * plus the name field's value and anything an injected name would have added.
 */
function pageTexts() {
  const texts = [];
  const seen = new Set();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement;
    if (!el || seen.has(el) || !n.nodeValue.trim()) continue;
    seen.add(el);
    let where = el.closest('[id]')?.id ?? el.tagName.toLowerCase();
    if (el.closest('#net-plates')) where = 'plate';
    else if (el.closest('#net-board')) where = 'board';
    else if (el.closest('.h-fl')) where = 'feed';
    texts.push({ text: el.textContent, where });
  }
  // The body only: names are drawn there, and the head's non-blocking font sheet has an onload of
  // its own (index.html). The hook's observer still logs any such element added anywhere.
  const bad = [...document.body.querySelectorAll('[onload],[onerror],img[src="x" i]')];
  return {
    texts,
    nameField: document.getElementById('net-name')?.value ?? null,
    injected: [...bad.map((e) => e.outerHTML.slice(0, 160)), ...(window.__chk?.injected ?? [])],
    xss: window.__chk?.xss ?? 0,
  };
}

// ---------------------------------------------------------------------------------------------
// Tabs

/** Runs the self-contained page function `fn` with JSON arguments; returns its JSON result. */
async function call(tab, fn, ...args) {
  const list = args.map((a) => JSON.stringify(a)).join(', ');
  return JSON.parse(await tab.ev(`JSON.stringify((${fn})(${list}) ?? null)`));
}

/** pageAim in the tab: `o` is `{ prefer, skip, range, at }`. */
const aim = async (tab, o) => {
  const arg = JSON.stringify({ prefer: -1, skip: [], range: SIGHT_M, at: CHEST_M, ...o });
  return JSON.parse(await tab.ev(`JSON.stringify((${pageAim})(${aimAngles}, ${arg}))`));
};

const key = (tab, type, code) =>
  tab.send('Input.dispatchKeyEvent', {
    type,
    code,
    key: KEYS[code][0],
    windowsVirtualKeyCode: KEYS[code][1],
    nativeVirtualKeyCode: KEYS[code][1],
  });

// Always at the centre: without pointer lock, mouse moves turn the view.
const mouse = (tab, type) =>
  tab.send('Input.dispatchMouseEvent', {
    type,
    x: WIDTH / 2,
    y: HEIGHT / 2,
    button: type === 'mouseMoved' ? 'none' : 'left',
    buttons: type === 'mousePressed' ? 1 : 0,
    clickCount: type === 'mouseMoved' ? 0 : 1,
  });

const serverQuery = (port) => `server=${encodeURIComponent(`ws://127.0.0.1:${port}`)}`;

/**
 * Opens the game in a new tab (dialogs logged and dismissed), waits until ready, hooks it. The tab
 * gets a browser context of its own unless `context` names an open tab's.
 */
async function openGame(ctx, c, label, query, context) {
  const url = `http://127.0.0.1:${ctx.o.webPort}/index.html?${query}`;
  const tab = await ctx.launch.open(url, { context });
  tab.label = label;
  c.tabs.push(tab);
  tab.on('Page.javascriptDialogOpening', (p) => {
    c.dialogs.push({ tab: label, type: p.type, message: p.message });
    tab.send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
  });
  if (!(await until(tab, 'window.__ready === true', 120_000))) {
    throw new Error(`${label}: the game never became ready`);
  }
  await call(tab, pageHook);
  await mouse(tab, 'mouseMoved');
  return tab;
}

async function closeTab(ctx, c, tab) {
  if (tab.closed) return;
  tab.closed = true;
  for (const l of tab.logs) c.errors.push(`${tab.label}: ${String(l).split('\n')[0]}`);
  try {
    tab.close();
    await ctx.launch.browser.send('Target.closeTarget', { targetId: tab.target });
  } catch {}
}

/** Types `name` and starts `request` through the lobby (needs ?netdebug); waits for the result. */
async function joinRoom(tab, name, request) {
  await tab.ev(`(() => {
    const input = document.getElementById('net-name');
    input.value = ${JSON.stringify(name)};
    input.dispatchEvent(new Event('input', { bubbles: true }));
    window.__lobby.start(${JSON.stringify(request)});
    return 1;
  })()`);
  await until(
    tab,
    `['joined', 'closed'].includes(window.__net?.phase) ||
      document.getElementById('net-lobby')?.dataset.state === 'error'`,
    60_000,
  );
  return call(tab, pageNet);
}

async function snap(ctx, c, tab, name) {
  if (!ctx.o.shots) return null;
  const file = await shot(tab, ctx.o.shots, `${ctx.o.shotPrefix}${name}.png`);
  c.shots.push(file);
  return file;
}

/**
 * Holds (or lets go of) sprint-forward in the tab; `st.walking` remembers which.
 *
 * @param {{ walking: boolean, steps: number }} st
 */
async function walk(tab, st, on) {
  if (st.walking === on) return;
  st.walking = on;
  for (const k of on ? ['ShiftLeft', 'KeyW'] : ['KeyW', 'ShiftLeft']) {
    await key(tab, on ? 'keyDown' : 'keyUp', k);
  }
}

/** One step toward `goal`, sprinting and steering round buildings; jumps when stuck. */
async function stepToward(tab, st, goal) {
  const fresh = !st.walking;
  await walk(tab, st, true);
  const r = await call(tab, pageSteer, goal, fresh);
  if (r?.stuck) {
    await key(tab, 'keyDown', 'Space');
    await sleep(80);
    await key(tab, 'keyUp', 'Space');
  }
  st.steps++;
}

/**
 * Hunts in the tab until `ms` pass, `hits` hits are confirmed or `stop()` resolves true. It
 * attacks in taps, standing still and re-aiming each tap: at seat `prefer` while in sight, else
 * at the nearest player in sight (one that takes 8 taps without a hit is skipped for 4 s). With
 * `seek`, it walks toward `prefer` (else the nearest player) while no one is in sight. Seats in
 * `avoid` are never attacked or sought.
 */
async function hunt(tab, o) {
  const { ms, hits = Number.POSITIVE_INFINITY, prefer = -1, seek = false, stop = null } = o;
  const avoid = o.avoid ?? [];
  const end = Date.now() + ms;
  const skip = new Map();
  const st = { walking: false, steps: 0 };
  const count = () => tab.ev('window.__chk.hits');
  const h0 = await count();
  let h = h0;
  let taps = 0;
  let dry = 0;
  let target = -1;
  try {
    while (Date.now() < end && h - h0 < hits) {
      if (stop && (await stop())) break;
      const now = Date.now();
      const banned = [...avoid, ...[...skip].filter(([, t]) => t > now).map(([s]) => s)];
      const a = await aim(tab, { prefer, skip: banned });
      if (!a?.target) {
        if (seek && a?.goal) await stepToward(tab, st, a.goal);
        else await walk(tab, st, false);
        await sleep(200);
        continue;
      }
      if (st.walking) {
        // Stop first: moving widens the spread.
        await walk(tab, st, false);
        await sleep(150);
        continue;
      }
      if (a.target.slot !== target) {
        target = a.target.slot;
        dry = 0;
      }
      await mouse(tab, 'mousePressed');
      await sleep(60);
      await aim(tab, { prefer, skip: banned });
      await sleep(30);
      await mouse(tab, 'mouseReleased');
      await sleep(160);
      taps++;
      const n = await count();
      dry = n > h ? 0 : dry + 1;
      h = n;
      if (dry >= 8) {
        skip.set(target, Date.now() + 4000);
        dry = 0;
      }
    }
  } finally {
    await walk(tab, st, false);
  }
  return { taps, hits: h - h0, steps: st.steps };
}

/**
 * Players A and B (`{ tab, id }`) walk toward each other, round buildings, until each has the
 * other's head in sight within `near` m (as a nameplate needs) or `done()` resolves true; then
 * they stand facing each other. One that has the other in sight already holds still, facing the
 * other's head, while the other walks up. Gives up after `ms`. Returns the distance they met at
 * (null if they did not) and each one's walking steps.
 */
async function meet(A, B, near, ms, done) {
  const end = Date.now() + ms;
  const sides = [
    { me: A, other: B, st: { walking: false, steps: 0 }, a: null },
    { me: B, other: A, st: { walking: false, steps: 0 }, a: null },
  ];
  let met = null;
  try {
    while (Date.now() < end && !(await done())) {
      for (const s of sides) {
        s.a = await aim(s.me.tab, { prefer: s.other.id, range: near, at: HEAD_M });
      }
      const seen = sides.map((s) => (s.a?.target?.slot === s.other.id ? s.a.target.dist : null));
      if (seen.every((d) => d !== null)) {
        met = Math.max(...seen);
        break;
      }
      for (const s of sides) {
        if (s.a?.target?.slot === s.other.id) await walk(s.me.tab, s.st, false);
        else if (s.a?.goal?.slot === s.other.id) await stepToward(s.me.tab, s.st, s.a.goal);
        else await walk(s.me.tab, s.st, false);
      }
      await sleep(150);
    }
  } finally {
    for (const s of sides) await walk(s.me.tab, s.st, false);
  }
  return { met: met === null ? null : Number(met.toFixed(1)), steps: sides.map((s) => s.st.steps) };
}

// ---------------------------------------------------------------------------------------------
// The relay that cuts the drop case's network

/**
 * A TCP relay 127.0.0.1:`port` → 127.0.0.1:`target`. `cut()` drops the browser's connections at
 * once and refuses new ones; the server's side stays open and silent, as on a dead network.
 * `restore()` accepts again.
 */
function startRelay(port, target) {
  const pairs = new Set();
  let down = false;
  const server = createTcpServer((client) => {
    if (down) {
      client.destroy();
      return;
    }
    const up = tcpConnect(target, '127.0.0.1');
    const pair = { client, up, held: false };
    pairs.add(pair);
    client.pipe(up);
    up.pipe(client);
    const end = () => {
      pairs.delete(pair);
      client.destroy();
      up.destroy();
    };
    client.on('error', () => {});
    client.on('close', () => {
      if (!pair.held) end();
    });
    up.on('error', end);
    up.on('close', end);
  });
  return new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () =>
      ok({
        cut() {
          down = true;
          for (const p of pairs) {
            p.held = true;
            p.client.unpipe(p.up);
            p.up.unpipe(p.client);
            p.up.pause();
            p.client.destroy();
          }
        },
        restore() {
          down = false;
        },
        close() {
          for (const p of pairs) {
            p.client.destroy();
            p.up.destroy();
          }
          pairs.clear();
          return new Promise((r) => server.close(() => r()));
        },
      }),
    );
  });
}

// ---------------------------------------------------------------------------------------------
// Cases

async function lagCase(ctx, c) {
  const { o } = ctx;
  // The band the RTT shown must sit in, ms.
  const lo = 0.75 * o.lagMs;
  const hi = o.lagMs + 2 * o.jitterMs + 40;
  const tab = await openGame(
    ctx,
    c,
    'lag',
    `${serverQuery(o.gamePort)}&lag=${o.lagMs}&jitter=${o.jitterMs}`,
  );
  // Quick Play through the lobby's own controls (window.__lobby needs ?netdebug, which opens the
  // panel by itself; F3 is part of the check, pressed by pageEarlyRtt as the tab is seated).
  await call(tab, pageEarlyRtt, EARLY_MS, LAG_JOIN_MS);
  await tab.ev(`(() => {
    const input = document.getElementById('net-name');
    input.value = 'Laggy';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#net-qmode button[data-mode="ffa"]')?.click();
    document.getElementById('net-quick').click();
    return 1;
  })()`);
  await until(
    tab,
    `window.__net?.phase === 'joined' || ` +
      `document.getElementById('net-lobby')?.dataset.state === 'error'`,
    LAG_JOIN_MS,
  );
  const joined = await call(tab, pageNet);
  if (joined.phase !== 'joined') throw new Error(`could not join: ${JSON.stringify(joined)}`);
  await until(tab, `${LIVE} && window.__net.players >= ${o.players}`, 30_000);
  const roster = await call(tab, pageRoster);
  const bots = roster.filter((e) => e.bot).length;
  c.check(
    'in a room with server bots',
    bots > 0,
    `room ${joined.room}: ${roster.length} seats, ${bots} bots`,
  );
  await until(tab, 'window.__early?.done', 10_000);
  const earlySamples = ((await call(tab, () => window.__early))?.samples ?? []).map((s) => ({
    ...s,
    rtt: s.rtt === null ? null : rounded(s.rtt, 1),
    panel: s.panel === null ? null : panelMs(s.panel, 'RTT'),
  }));
  const early = earlyRtt(earlySamples, { windowMs: EARLY_MS, hi });

  await call(tab, pageLagSampler);
  note(`lag: moving for ${o.moveSeconds} s`);
  const scale = o.moveSeconds / 20;
  for (const [keys, s, jump] of MOVES) {
    for (const k of keys) await key(tab, 'keyDown', k);
    const end = Date.now() + s * scale * 1000;
    while (Date.now() < end) {
      if (jump) {
        await key(tab, 'keyDown', 'Space');
        await sleep(80);
        await key(tab, 'keyUp', 'Space');
      }
      await sleep(jump ? 620 : 250);
    }
    for (const k of keys.toReversed()) await key(tab, 'keyUp', k);
  }
  await tab.ev('window.__lag.turn = false, 1');
  const moved = await call(tab, pageLagRead);
  note(`lag: hunting a bot in sight, up to ${o.attackSeconds} s`);
  const attack = await hunt(tab, { ms: o.attackSeconds * 1000, hits: 2, seek: true });
  await sleep(1200);
  const r = await call(tab, pageLagRead);
  await snap(ctx, c, tab, 'lag');

  const rttPanel = panelMs(r.panel, 'RTT');
  const rewind = panelMs(r.panel, 'Last rewind');
  const err = spread(moved.errs);
  c.check('net panel opens with F3', r.panelOpen, r.panelOpen ? 'open' : 'closed');
  c.check(
    `RTT near the lag (${lo}–${hi} ms)`,
    rttPanel !== null && rttPanel >= lo && rttPanel <= hi,
    `panel ${rttPanel ?? '—'} ms, stats ${rounded(r.rtt, 1)} ms`,
  );
  // No round trip is under lag − jitter (lagsim: each way is lag/2 ± jitter/2), and the value
  // after the join pongs is their lowest, which can sit under the smoothed one.
  const loEarly = Math.max(0, o.lagMs - o.jitterMs);
  const inBand = (x) => x.n === 0 || (x.min >= loEarly && x.max <= hi);
  const span = (x) =>
    x.n ? `${rounded(x.min, 1)}–${rounded(x.max, 1)} ms (${x.n} readings)` : 'none';
  const late =
    early.firstLate === null ? 'lateness unknown' : early.firstLate ? 'handled late' : 'on time';
  c.check(
    `RTT near the lag once the join pongs are in, within ${EARLY_MS / 1000} s of joining ` +
      `(${loEarly}–${hi} ms)`,
    early.settledMs !== null &&
      early.stats.n > 0 &&
      inBand(early.stats) &&
      early.panel.n > 0 &&
      inBand(early.panel),
    `last join pong in ${early.settledMs ?? '—'} ms after joining; from then on stats ` +
      `${span(early.stats)}, panel ${span(early.panel)}`,
  );
  c.check(
    'RTT shown while the join pongs came in',
    null,
    `first known ${early.firstMs ?? '—'} ms after joining: ${early.first ?? '—'} ms ` +
      `(${late}); stats ${span(early.joining)}, panel ` +
      `${span(early.joiningPanel)}` +
      (early.high
        ? `; stats over ${hi} ms from ${early.high.fromMs} to ${early.high.toMs ?? '—'} ms`
        : ''),
  );
  c.check('panel shows a rewind time', rewind !== null && rewind > 0, `${rewind ?? '—'} ms`);
  c.check(
    'moved around',
    moved.path >= 15 * scale,
    `${rounded(moved.path, 1)} m walked in ${moved.frames} frames`,
  );
  c.check(
    `p99 prediction correction < ${o.correctionP99} m`,
    err.n >= 100 && err.p99 < o.correctionP99,
    `p50 ${rounded(err.p50)} m, p99 ${rounded(err.p99)} m, max ${rounded(err.max)} m over ` +
      `${err.n} reconciliations while moving; ${moved.corrections} corrections, ` +
      `${moved.snaps} snaps; client window p99 ${rounded(moved.clientP99)} m`,
  );
  c.check(
    'attacks on a bot in sight register',
    attack.hits > 0,
    `${attack.hits} server-confirmed hits in ${attack.taps} taps ` +
      `(${attack.steps} steps walked to find one)`,
  );
  c.data = { room: joined.room, rtt: r.rtt, rttPanel, rewind, errors: err, attack };
  c.data.path = moved.path;
  c.data.early = early;
  c.data.earlySamples = earlySamples.map((s) => [s.t, s.rtt, s.panel, s.left, s.late]);
  c.data.unknownErrors = moved.unknown;
  c.data.corrections = moved.corrections;
  c.data.snaps = moved.snaps;
  c.data.clientP99 = moved.clientP99;
}

/** Cuts the network of `a` for the drop time and watches until it is seated again. */
async function cutAndWatch(ctx, c, a, b, seat, method) {
  const { o, relay } = ctx;
  const restoreAt = o.dropSeconds * 1000;
  const samples = [];
  const dupes = [];
  const t0 = Date.now();
  let restored = false;
  let bannerShot = false;
  const restore = async () => {
    restored = true;
    if (method === 'cdp') {
      await a.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: -1,
      });
    } else relay.restore();
  };
  note(`drop: cutting the network with ${method} for ${o.dropSeconds} s`);
  if (method === 'cdp') {
    await a.send('Network.enable');
    await a.send('Network.emulateNetworkConditions', {
      offline: true,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });
  } else relay.cut();
  const name = JSON.stringify(seat.name);
  const suffixed = JSON.stringify(`${seat.name} (`);
  const twin = `(window.__net?.session?.client?.roster ?? []).filter((e) =>
    e.name === ${name} || e.name.startsWith(${suffixed})).length`;
  try {
    let back = null;
    while (Date.now() - t0 < restoreAt + 25_000) {
      const t = Date.now() - t0;
      if (!restored && t >= restoreAt) await restore();
      const s = await call(a, pageNet);
      samples.push({ t, phase: s.phase, id: s.id, banner: s.banner });
      dupes.push(await b.ev(twin));
      if (s.banner && !bannerShot) {
        bannerShot = true;
        await snap(ctx, c, a, 'drop-banner');
      }
      const down = samples.some((x) => x.phase === 'reconnecting' || x.banner);
      if (restored && down && back === null && s.phase === 'joined' && !s.banner) back = t;
      if (back !== null && t - back > 3000) break;
      if (restored && !down && t > restoreAt + 7000) break; // the link never dropped
      await sleep(200);
    }
  } finally {
    if (!restored) await restore();
  }
  return { method, ...dropSummary(samples, restoreAt), dupes: Math.max(0, ...dupes), samples };
}

async function dropCase(ctx, c) {
  const { o } = ctx;
  const a = await openGame(ctx, c, 'dropper', `${serverQuery(o.proxyPort)}&netdebug`);
  const b = await openGame(ctx, c, 'watcher', `${serverQuery(o.gamePort)}&netdebug`);
  const ja = await joinRoom(a, 'Dropper', CREATE);
  if (ja.phase !== 'joined') throw new Error(`the dropper could not join: ${JSON.stringify(ja)}`);
  const jb = await joinRoom(b, 'Watcher', { kind: 'room', code: ja.room });
  if (jb.phase !== 'joined') throw new Error(`the watcher could not join: ${JSON.stringify(jb)}`);
  await until(a, LIVE, 30_000);
  // Score first, so the score the tab must come back to isn't 0: attack bots (never the watcher)
  // until the roster credits an elimination.
  note(`drop: the dropper hunts bots for an elimination, up to ${o.scoreSeconds} s`);
  const scores = async () => ((await call(a, pageSeat))?.eliminations ?? 0) > 0;
  const scored = await hunt(a, {
    ms: o.scoreSeconds * 1000,
    seek: true,
    avoid: [jb.id],
    stop: scores,
  });
  await sleep(2000);
  const seat = await call(a, pageSeat);
  c.data.seat = seat;
  c.data.scored = scored;
  c.check(
    'the dropper scores before the drop',
    seat?.eliminations > 0,
    `${seat?.eliminations ?? '—'} eliminations after ${scored.hits} hits in ${scored.taps} ` +
      `taps (${scored.steps} steps walked)`,
  );

  let r = null;
  const tried = [];
  for (const method of o.dropMethod === 'auto' ? ['cdp', 'relay'] : [o.dropMethod]) {
    if (tried.length) {
      await until(
        a,
        `window.__net.phase === 'joined' && document.getElementById('net-status').hidden`,
        15_000,
      );
    }
    r = await cutAndWatch(ctx, c, a, b, seat, method);
    tried.push(`${method}: ${r.dropped ? 'dropped the socket' : 'socket survived'}`);
    if (r.dropped) break;
  }
  await sleep(1000);
  const after = await call(a, pageSeat);
  const n = await call(a, pageNet);
  const inB = (await call(b, pageRoster)).find((e) => e.id === seat.id);
  const welcome = n.welcomes.at(-1);
  await snap(ctx, c, a, 'drop');

  c.check('the cut drops the link', r.dropped, tried.join('; '));
  c.check(
    'reconnect banner shows',
    /reconnect/i.test(r.bannerText),
    r.bannerText ? `"${r.bannerText}" after ${r.firstDropMs} ms` : 'never shown',
  );
  c.check(
    'back in the same seat',
    after?.id === seat.id && after?.room === seat.room && n.phase === 'joined',
    `seat ${seat.id} → ${after?.id ?? '—'} in room ${after?.room ?? '—'}, ${n.phase}; ` +
      `rejoined ${r.rejoinMs ?? '—'} ms after the network came back`,
  );
  c.check(
    'same score',
    seat.eliminations > 0 &&
      after?.eliminations === seat.eliminations &&
      inB?.eliminations === seat.eliminations,
    `eliminations ${seat.eliminations} → ${after?.eliminations ?? '—'} (watcher sees ` +
      `${inB?.eliminations ?? '—'}); times eliminated ${seat.timesEliminated} → ` +
      `${after?.timesEliminated ?? '—'}` +
      (seat.eliminations > 0 ? '' : '; no score before the drop to compare'),
  );
  c.check(
    'seat resumed, not re-joined',
    welcome?.resumed === true && welcome?.id === seat.id,
    `${n.welcomes.length} welcomes, last ${JSON.stringify(welcome ?? null)}`,
  );
  c.check(
    'no second copy in the other tab',
    r.dupes === 1 && Boolean(inB),
    `most copies of "${seat.name}" in the watcher's roster: ${r.dupes}`,
  );
  c.data = { ...c.data, method: r.method, tried, banner: r.bannerText, rejoinMs: r.rejoinMs };
  c.data.firstDropMs = r.firstDropMs;
  c.data.after = after;
}

/** Watches the first tab (taken over) and the tab that took the seat. */
async function watchTakeover(ctx, c, first, next, seat, before, label) {
  const { o } = ctx;
  const samples = [];
  const end = Date.now() + o.watchSeconds * 1000;
  while (Date.now() < end) {
    samples.push({ f: await call(first, pageNet), n: await call(next, pageNet) });
    await sleep(250);
  }
  const { f, n } = samples.at(-1);
  const ids = samples.map((s) => s.n.id);
  const phases = [...new Set(samples.map((s) => s.f.phase))];
  await snap(ctx, c, first, 'takeover');
  await snap(ctx, c, next, 'takeover-new');
  c.check(
    `${label} gets the seat`,
    n.phase === 'joined' && n.id === seat.id,
    `seat ${n.id} (the first tab's: ${seat.id}), ${n.phase}, ` +
      `welcomes ${JSON.stringify(n.welcomes)}`,
  );
  c.check(
    `first tab says so (${CloseCode.TAKEOVER})`,
    f.closeCode === CloseCode.TAKEOVER && /another tab/i.test(f.card),
    `close ${f.closeCode ?? '—'}, card "${f.card}"`,
  );
  c.check(
    `first tab does not reconnect (${o.watchSeconds} s)`,
    f.sockets === before.first && phases.every((p) => !['joined', 'reconnecting'].includes(p)),
    `sockets ${before.first} → ${f.sockets}; phases ${phases.join(', ')}`,
  );
  c.check(
    'no ping-pong',
    changes(ids) === 0 && n.sockets === before.next && n.closes.length === 0,
    `seat changes ${changes(ids)}; new tab sockets ${before.next} → ${n.sockets}, ` +
      `closes [${n.closes.join(', ')}]`,
  );
}

async function takeoverCase(ctx, c) {
  const { o } = ctx;
  const q = `${serverQuery(o.gamePort)}&netdebug`;
  const first = await openGame(ctx, c, 'first', q);
  const j = await joinRoom(first, 'Seat', CREATE);
  if (j.phase !== 'joined') throw new Error(`the first tab could not join: ${JSON.stringify(j)}`);
  await until(first, LIVE, 30_000);
  const seat = await call(first, pageSeat);
  c.data.seat = seat;

  // A second tab of the same browser (the first tab's context, so the same local storage, where
  // the first tab filed the room's resume token) opens the room's link and joins.
  const second = await openGame(ctx, c, 'second', `${q}&room=${j.room}`, first.context);
  const stored = await second.ev(`document.getElementById('net-name').value`);
  const filed = await call(second, pageResumeKeys, KEY_PREFIX);
  const before = { first: (await call(first, pageNet)).sockets, next: 0 };
  const j2 = await joinRoom(second, stored || 'Seat', { kind: 'room', code: j.room });
  await sleep(1500);
  const f2 = await call(first, pageNet);
  const s2 = await call(second, pageSeat);
  const sent = await call(second, () => window.__chk.hellos.at(-1) ?? null);
  const tookOver = j2.id === seat.id && f2.closeCode === CloseCode.TAKEOVER;
  c.data.stored = filed;
  c.check(
    'a second tab of the browser takes the seat',
    tookOver,
    `the second tab (stored name "${stored}", stored resume tokens ${filed.length}) got seat ` +
      `${j2.id} as "${s2?.name ?? '—'}" (first: seat ${seat.id} "${seat.name}"); first tab ` +
      `${f2.phase}${f2.closeCode ? `, closed ${f2.closeCode}` : ''}; its hello carried ` +
      `${sent?.resume ? 'a' : 'no'} resume token`,
  );
  if (tookOver) {
    before.next = (await call(second, pageNet)).sockets;
    await watchTakeover(ctx, c, first, second, seat, before, 'second tab');
    return;
  }
  await closeTab(ctx, c, second);
  await sleep(1000);

  // The protocol path: a tab of another browser that presents the first tab's resume token.
  const token = await first.ev('window.__net?.session?.client?.resumeToken ?? null');
  c.check('first tab holds a resume token', Boolean(token), token ? 'yes' : 'none');
  if (!token) return;
  const third = await openGame(ctx, c, 'third', `${q}&room=${j.room}`);
  await third.ev(`window.__chk.rewrite = { resume: ${JSON.stringify(token)} }, 1`);
  before.first = (await call(first, pageNet)).sockets;
  const j3 = await joinRoom(third, 'Seat', { kind: 'room', code: j.room });
  before.next = j3.sockets;
  await watchTakeover(ctx, c, first, third, seat, before, 'a tab with the token');
}

async function namesCase(ctx, c) {
  const { o } = ctx;
  const q = `${serverQuery(o.gamePort)}&netdebug`;
  const tooLong = NAME_PROBLEM_TEXT['too-long'];

  // Refused: the lobby sends nothing; sent raw, the server closes 4000.
  const probe = await openGame(ctx, c, 'refused', q);
  await probe.ev(`(() => {
    const input = document.getElementById('net-name');
    input.value = ${JSON.stringify(LONG_HOSTILE)};
    input.dispatchEvent(new Event('input', { bubbles: true }));
    window.__lobby.start(${JSON.stringify(CREATE)});
    return 1;
  })()`);
  await sleep(1500);
  const lobby = await call(probe, () => ({
    msg: document.getElementById('net-name-msg')?.textContent ?? '',
    invalid: document.getElementById('net-name')?.getAttribute('aria-invalid') === 'true',
    sockets: window.__chk.sockets,
  }));
  c.check(
    'lobby refuses the long name, sends nothing',
    lobby.sockets === 0 && lobby.invalid && lobby.msg === tooLong,
    `"${lobby.msg}", ${lobby.sockets} sockets`,
  );
  for (const [label, raw] of [
    [`server refuses it sent raw (${CloseCode.BAD_HELLO})`, LONG_HOSTILE],
    [`server refuses one too long once cleaned (${CloseCode.BAD_HELLO})`, MID_HOSTILE],
  ]) {
    await probe.ev(`window.__chk.rewrite = { name: ${JSON.stringify(raw)} }, 1`);
    const r = await joinRoom(probe, 'Probe', CREATE);
    const sent = await call(probe, () => window.__chk.hellos.at(-1)?.name ?? null);
    c.check(
      label,
      sent === raw && r.closes.at(-1) === CloseCode.BAD_HELLO && r.phase !== 'joined',
      `${raw.length} units sent; closes [${r.closes.join(', ')}], ${r.phase}, lobby ` +
        `"${r.lobbyText}"`,
    );
  }
  await snap(ctx, c, probe, 'names-refused');
  await closeTab(ctx, c, probe);

  // Seated: two hostile names sent raw; each tab must show the other's as cleaned plain text.
  const players = [
    { label: 'probe', raw: SVG_HOSTILE, marker: /onload=f\(\)/i },
    { label: 'watcher', raw: SHORT_HOSTILE, marker: /wwwww/i },
  ];
  for (const p of players) {
    p.name = cleanName(p.raw);
    p.tab = await openGame(ctx, c, p.label, q);
    await p.tab.ev(`window.__chk.rewrite = { name: ${JSON.stringify(p.raw)} }, 1`);
  }
  const [A, B] = players;
  const ja = await joinRoom(A.tab, A.raw, CREATE);
  if (ja.phase !== 'joined') throw new Error(`the probe could not join: ${JSON.stringify(ja)}`);
  const jb = await joinRoom(B.tab, B.raw, { kind: 'room', code: ja.room });
  if (jb.phase !== 'joined') throw new Error(`the watcher could not join: ${JSON.stringify(jb)}`);
  A.id = ja.id;
  B.id = jb.id;
  await until(A.tab, LIVE, 30_000);
  await until(B.tab, LIVE, 30_000);
  const names = players.map((p) => ({ name: p.name, marker: p.marker }));

  // Data: what was sent, the rosters, the lobby's name field.
  for (const p of players) {
    p.sent = await call(p.tab, () => window.__chk.hellos.at(-1)?.name ?? null);
    p.roster = await call(p.tab, pageRoster);
  }
  const rosterOk = players.every((v) =>
    players.every((p) => v.roster.find((e) => e.id === p.id)?.name === p.name),
  );
  c.check(
    'raw names sent, cleaned names seated (rosters)',
    players.every((p) => p.sent === p.raw) && rosterOk,
    players
      .map(
        (p) =>
          `${p.label} sent ${p.raw.length} units with ${hiddenChars(p.sent ?? '').join(' ')}, ` +
          `seated "${p.roster.find((e) => e.id === p.id)?.name ?? '—'}"`,
      )
      .join('; '),
  );

  // The scoreboard, held open in both tabs.
  const boards = [];
  for (const p of players) await key(p.tab, 'keyDown', 'Tab');
  await sleep(400);
  for (const p of players) boards.push(await call(p.tab, pageTexts));
  await snap(ctx, c, B.tab, 'names-board');
  for (const p of players) await key(p.tab, 'keyUp', 'Tab');

  // The nameplates, logged frame by frame in each tab: the two walk toward each other until each
  // tab has shown the other's plate or each has the other's head in sight, then look at each
  // other's heads (at least 1 s, for the screenshot; up to 4 s while a plate is still missing).
  // While a plate is still missing (a bot's elimination or a building can keep them apart), they
  // walk and look once more. A plate the declutter hides behind a nearer one is logged apart: it
  // doesn't end the walking or looking, but its text still counts if it never shows.
  for (const p of players) await call(p.tab, pagePlateLog);
  const readPlates = async () => {
    for (const p of players) {
      const got = await call(p.tab, () => ({
        shown: [...window.__chk.plates],
        cut: [...window.__chk.cutPlates],
        kids: window.__chk.plateKids,
      }));
      p.plates = new Map(got.shown);
      p.cutPlates = new Map(got.cut);
      p.plateKids = got.kids;
    }
    return players.every((v, i) => v.plates.has(players[1 - i].name));
  };
  const firstPlate = {};
  const markPlates = (when) => {
    for (const [i, v] of players.entries()) {
      firstPlate[v.label] ??= v.plates.has(players[1 - i].name) ? when : undefined;
    }
  };
  const look = async (when) => {
    for (let i = 0; i < 16 && (i < 4 || !(await readPlates())); i++) {
      for (const [j, p] of players.entries()) {
        await aim(p.tab, { prefer: players[1 - j].id, at: HEAD_M });
      }
      await sleep(250);
    }
    const both = await readPlates();
    markPlates(when);
    return both;
  };
  note(`names: the two walk toward each other, up to ${o.meetSeconds} s`);
  let met = await meet(A, B, MEET_M, o.meetSeconds * 1000, readPlates);
  markPlates('walking');
  if (!(await look('looking'))) {
    note(`names: a plate is still missing; they walk toward each other again`);
    met = await meet(A, B, MEET_M, o.meetSeconds * 1000, readPlates);
    markPlates('walking again');
    await look('looking again');
  }
  const shotPlates = (await call(B.tab, pageShown)).plates;
  await snap(ctx, c, B.tab, 'names');

  // The feed: each attacks the other (seeking them out) until each feed names the other.
  const feeds = { [A.label]: new Set(), [B.label]: new Set() };
  const collect = async () => {
    for (const p of players) {
      for (const t of (await call(p.tab, pageShown)).feed) feeds[p.label].add(t);
    }
    const named = (v, p) => [...feeds[v.label]].some((t) => p.marker.test(t));
    return named(A, B) && named(B, A);
  };
  let done = false;
  const stop = async () => {
    done = done || (await collect());
    return done;
  };
  note(`names: the two fight until each feed names the other, up to ${o.fightSeconds} s`);
  const fights = await Promise.all([
    hunt(A.tab, { ms: o.fightSeconds * 1000, prefer: B.id, seek: true, stop }),
    hunt(B.tab, { ms: o.fightSeconds * 1000, prefer: A.id, seek: true, stop }),
  ]);
  await collect();
  await readPlates();
  markPlates('fighting');

  // Every text on the page, with the surface it is on.
  const pages = [];
  for (const p of players) pages.push(await call(p.tab, pageTexts));
  for (const [i, v] of players.entries()) {
    const p = players[1 - i];
    const plateTexts = new Set([...v.plates.keys(), ...v.cutPlates.keys()]);
    const texts = [
      ...boards[i].texts,
      ...pages[i].texts,
      ...[...plateTexts].map((text) => ({ text, where: 'plate' })),
      ...[...feeds[v.label]].map((text) => ({ text, where: 'feed' })),
    ];
    const [mine, theirs] = nameCopies(texts, i === 0 ? names : names.toReversed());
    const shownFrames = v.plates.get(p.name) ?? 0;
    const cutFrames = v.cutPlates.get(p.name) ?? 0;
    // A plate only ever hidden behind a nearer one still counts: its element holds the exact text.
    const exactPlate = shownFrames > 0 || cutFrames > 0;
    const on = ['plate', 'board', 'feed'].filter((w) => theirs.shown[w] > 0);
    c.check(
      `${v.label} shows ${p.label}'s name as plain text`,
      exactPlate && v.plateKids === 0 && on.length === 3 && theirs.bad.length === 0,
      `"${p.name}" on ${on.join(', ') || 'nothing'}` +
        (shownFrames > 0
          ? ` (plate shown ${shownFrames} frames, first while ${firstPlate[v.label]})`
          : cutFrames > 0
            ? ` (plate never shown: hidden behind a nearer plate ${cutFrames} frames, text exact)`
            : ' (no exact plate)') +
        `${v.plateKids ? `; a plate held ${v.plateKids} elements` : ''}` +
        `${theirs.bad.length ? `; mangled: ${JSON.stringify(theirs.bad.slice(0, 3))}` : ''}`,
    );
    const cf = texts.filter((t) => hiddenChars(t.text).length > 0);
    c.check(
      `${v.label}: own name plain, no format characters shown`,
      mine.bad.length === 0 && cf.length === 0 && pages[i].nameField === v.name,
      `name field "${pages[i].nameField}"; ${cf.length} texts with format characters` +
        `${cf.length ? ` ${JSON.stringify(cf.slice(0, 3))}` : ''}; own name ` +
        `${mine.bad.length ? `mangled ${JSON.stringify(mine.bad.slice(0, 3))}` : 'plain'}`,
    );
  }
  const injected = [...boards, ...pages].flatMap((x) => x.injected);
  const xss = Math.max(...pages.map((x) => x.xss));
  c.check(
    'nothing injected, no dialog',
    injected.length === 0 && xss === 0 && c.dialogs.length === 0,
    `${injected.length} injected elements` +
      `${injected.length ? ` ${JSON.stringify(injected.slice(0, 2))}` : ''}, ` +
      `f() ran ${xss} times, ${c.dialogs.length} dialogs`,
  );
  // The walk ends early once both plates have shown, so they may never be in sight at once.
  const metText =
    met.met === null ? 'not both in sight while walking' : `met in sight at ${met.met} m`;
  c.check(
    null,
    null,
    `${metText} (steps ${met.steps.join('/')}); ${B.label} showed ` +
      `[${shotPlates.join(' | ')}] on the screenshot; fights ${JSON.stringify(fights)}`,
  );
  c.data = {
    room: ja.room,
    players: players.map(({ label, raw, name, id, sent }) => ({ label, raw, name, id, sent })),
    plates: Object.fromEntries(players.map((p) => [p.label, Object.fromEntries(p.plates)])),
    cutPlates: Object.fromEntries(players.map((p) => [p.label, Object.fromEntries(p.cutPlates)])),
    firstPlate,
    feeds: Object.fromEntries(Object.entries(feeds).map(([k, s]) => [k, [...s]])),
    met,
    fights,
  };
}

const RUN = { lag: lagCase, drop: dropCase, takeover: takeoverCase, names: namesCase };

// ---------------------------------------------------------------------------------------------
// The run

function newCase(name) {
  const c = { name, ok: false, checks: [], data: {}, shots: [], dialogs: [], errors: [], tabs: [] };
  c.check = (label, ok, got) => {
    const k = { name: label ?? 'note', ok: ok === null ? null : Boolean(ok), got: String(got) };
    c.checks.push(k);
    note(`  ${k.ok === null ? '    ' : k.ok ? ' ok ' : 'FAIL'}  ${k.name}: ${k.got}`);
  };
  return c;
}

async function main(o) {
  const kids = [];
  // Chrome's profile, added once made: removed however the run ends (onExit).
  const dirs = [];
  onExit(kids, dirs);
  const cases = [];
  const problems = [];
  let game = null;
  let page = null;
  let relay = null;
  let prof = null;
  let launch = null;
  try {
    game = startGame(
      {
        gamePort: o.gamePort,
        webPort: o.webPort,
        players: o.players,
        mode: 'ffa',
        arena: o.arena,
        // One client opens many sockets and rooms here; the caps have their own tests (abuse.mjs).
        env: { MAX_JOINS_PER_IP: '1000', MAX_ROOMS_PER_IP: '8', MAX_PRIVATE_ROOMS_PER_IP: '8' },
      },
      kids,
    );
    if (!(await game.healthy())) {
      throw new Error(`the game server did not start: ${game.failure()}`);
    }
    page = await servePage(o.dist, o.webPort, false);
    if (o.only.includes('drop')) relay = await startRelay(o.proxyPort, o.gamePort);
    prof = mkdtempSync(join(tmpdir(), 'ft-checks-'));
    dirs.push(prof);
    launch = await launchChrome({ headful: o.headful }, prof, kids);
    const ctx = { o, launch, relay };
    for (const name of o.only) {
      note(`--- ${name}`);
      const c = newCase(name);
      try {
        await RUN[name](ctx, c);
      } catch (err) {
        c.check(
          'ran to the end',
          false,
          String(err?.stack ?? err)
            .split('\n')
            .slice(0, 2)
            .join(' '),
        );
      } finally {
        for (const t of c.tabs) await closeTab(ctx, c, t);
      }
      if (c.errors.length) c.check('page errors', null, c.errors.slice(0, 4).join(' | '));
      c.ok = c.checks.every((k) => k.ok !== false);
      cases.push(c);
    }
    if (game.exited()) problems.push(`the game server exited: ${JSON.stringify(game.exited())}`);
  } catch (err) {
    problems.push(String(err?.stack ?? err));
  } finally {
    await relay?.close();
    page?.close();
    if (!(await stopChrome(launch, prof))) note(`left Chrome's profile behind: ${prof}`);
    await game?.stop();
    for (const k of kids) if (k.exitCode === null && k.signalCode === null) k.kill('SIGKILL');
  }

  const ok = problems.length === 0 && cases.length === o.only.length && cases.every((c) => c.ok);
  const report = rounded({
    when: new Date().toISOString(),
    ok,
    options: { ...o, out: undefined },
    cases: cases.map(({ name, ok, checks, data, shots, dialogs, errors }) => ({
      ...{ name, ok, checks, data, shots, dialogs, errors },
    })),
    problems,
  });
  const json = JSON.stringify(report, null, 2);
  if (o.out) writeFileSync(o.out, `${json}\n`);
  if (o.json) process.stdout.write(`${json}\n`);
  else {
    const lines = [table(cases)];
    for (const p of problems) lines.push(`problem: ${p}`);
    const failed = cases.filter((c) => !c.ok).map((c) => c.name);
    lines.push(ok ? `PASS: ${cases.length} cases` : `FAIL: ${failed.join(', ') || 'run error'}`);
    process.stdout.write(`${lines.join('\n')}\n`);
  }
  return ok ? 0 : 1;
}

let options;
try {
  options = readOptions(process.argv.slice(2));
} catch (err) {
  process.stderr.write(`${err.message}\n${USAGE}\n`);
  process.exit(2);
}
if (options.help) {
  process.stdout.write(`${USAGE}\n`);
  process.exit(0);
}
if (!existsSync(join(options.dist, 'index.html'))) {
  process.stderr.write(`no build at ${options.dist} (vite build first, or pass --dist)\n`);
  process.exit(2);
}
process.exit(await main(options));
