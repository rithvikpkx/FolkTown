#!/usr/bin/env node
/**
 * Restart check: one player's tab rides out two restarts of a LOCAL game server (never the live
 * one), each drained the way a deploy drains a server.
 *
 *   tools/hifi/ft-lock.sh node tools/net/restart-check.mjs --dist dist/saltline-check
 *
 * It serves a Saltline build (make one with pnpm --filter @folktown/saltline build), starts the
 * game server (--bundle) and opens one headless tab with ?netdebug, which joins a room by Quick
 * Play through the Play Online panel. Then it restarts the server twice. Each restart is a SIGTERM
 * (the drain: 1012 to every socket, then exit 0) and a new process on the same port:
 *
 * 1. With a state file. The drain must save the room to STATE_FILE, and the next server must take
 *    the file (moving it to <file>.used, deleted once every room in it is open again) and restore
 *    the room before it serves anyone. The tab must reconnect to the same room and seat (a resumed
 *    welcome, no 4005), and the lobby must still show that room. The autosave has kept the file
 *    since the join, so finding it after the drain doesn't show the drain wrote it; the server's
 *    tests do (http.test.ts for the drain, crash.test.ts for a kill without one).
 * 2. Without one (STATE_FILE empty). The room is gone, so the tab's resume gets 4005 and Quick Play
 *    runs again: a welcome to a new room, not resumed. The lobby must show the new room wherever it
 *    shows one: ?room=, the code box, the state line, the invite link and the pause screen's Copy
 *    link button.
 *
 * After each restart no reconnect banner or status card may stay up. The page must log no console
 * error, and the servers no ERROR line. The state file is a path in a temporary folder made for
 * the run and removed after it, never the working folder.
 *
 * The page server and Chrome come from browser-kit.mjs. The game server is the deploy's own entry
 * (main.ts, or a built server.mjs with --bundle), not browser-kit's startGame, which always runs
 * without a state file. Both ports are free ports from the OS unless given.
 *
 * Exit 0 when every check passes, 1 on a failure or error, 2 on bad options or a missing build.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { CloseCode, isRoomCode } from '../../packages/shared/src/net/index.ts';
import {
  launchChrome,
  onExit,
  ROOT,
  servePage,
  shot,
  sleep,
  stopChrome,
  until,
} from './browser-kit.mjs';

const SERVER_MAIN = join(ROOT, 'packages/server/src/main.ts');
const HIFI_DIR = join(ROOT, 'packages/saltline/public/campus/hifi');
const LOAD_MS = 120_000;
const JOIN_MS = 30_000;
/** How long the server may take to come up. */
const START_MS = 20_000;
/** How long the drain may take after SIGTERM before SIGKILL (main.ts exits within 5 s). */
const DRAIN_MS = 8000;
/**
 * How long the tab may take to be seated again after a restart. Its client keeps trying for about
 * 90 s, but a local restart is back within seconds, so a tab still out after 45 s is a failure.
 */
const BACK_MS = 45_000;
/** How long a reconnect banner or status card may stay up once the tab is seated again. */
const SETTLE_MS = 5000;
const NAME = 'Restarter';

const USAGE = `usage: tools/hifi/ft-lock.sh node tools/net/restart-check.mjs [options]
  --dist DIR       the Saltline build ($DIST, else packages/saltline/dist)
  --bundle FILE    the game server to run (packages/server/src/main.ts)
  --game-port N    the game server's port (a free port)
  --web-port N     the page's port (a free port)
  --shots DIR      save the tab's screenshot after each restart there
  --headful        show the browser
  -v, --verbose    print the game servers' log
  -h, --help       print this`;

// ---------------------------------------------------------------------------------------------
// Page code

const READY = 'window.__ready === true';
/** Records the session's welcomes and closes. online.js reuses each event's object: copy it. */
const RECORD = `(() => {
  if (window.__restartCheck) return 1;
  const events = [];
  window.__restartCheck = events;
  const on = window.__G.events.on.bind(window.__G.events);
  on('net:welcome', (w) => {
    events.push({ type: 'welcome', room: w.room, id: w.id, resumed: w.resumed });
  });
  on('net:close', (c) => events.push({ type: 'close', code: c.code, action: c.action }));
  return 1;
})()`;
/** The session, everything in the page that shows the room, the status screens and the events. */
const STATE = `(() => {
  const $ = (id) => document.getElementById(id);
  const shown = (id) => {
    const e = $(id);
    return e && !e.hidden && e.getClientRects().length > 0
      ? e.textContent.trim().replace(/\\s+/g, ' ')
      : '';
  };
  const net = window.__net;
  return {
    phase: net?.phase ?? null,
    room: net?.room ?? null,
    id: net?.id ?? -1,
    url: new URL(location.href).searchParams.get('room'),
    code: $('net-code')?.value ?? null,
    state: $('net-state')?.textContent ?? null,
    link: $('net-link')?.value ?? null,
    invite: $('net-invite')?.textContent ?? null,
    banner: shown('net-status'),
    card: shown('net-card'),
    events: window.__restartCheck ?? [],
  };
})()`;

/** Types the name and starts Quick Play through the lobby (needs ?netdebug). */
async function quickPlay(tab) {
  await tab.send('Runtime.evaluate', {
    expression: `(() => {
      const input = document.getElementById('net-name');
      input.value = ${JSON.stringify(NAME)};
      input.dispatchEvent(new Event('input', { bubbles: true }));
      window.__lobby.start({ kind: 'quick' });
      return 1;
    })()`,
    userGesture: true,
    returnByValue: true,
  });
}

/** Polls the page's STATE until `done(state)` or `ms` pass; returns the last state. */
async function waitFor(tab, done, ms) {
  const end = Date.now() + ms;
  let s = await tab.ev(STATE);
  while (!done(s) && Date.now() < end) {
    await sleep(250);
    s = await tab.ev(STATE);
  }
  return s;
}

const welcomes = (events) => events.filter((e) => e.type === 'welcome');
const closes = (events) => events.filter((e) => e.type === 'close');
const describe = (events) =>
  events
    .map((e) =>
      e.type === 'close'
        ? `close ${e.code} ${e.action}`
        : `welcome ${e.room}${e.resumed ? ' resumed' : ''}`,
    )
    .join(', ') || 'nothing';

/** Whether every place in the page that shows the room shows `room`; lists the ones that don't. */
function lobbyShows(s, room) {
  let linkRoom = null;
  try {
    linkRoom = new URL(s.link).searchParams.get('room');
  } catch {}
  const wrong = [
    ['?room=', s.url === room, s.url],
    ['the code box', s.code === room, s.code],
    ['the state line', s.state === `In room ${room}`, s.state],
    ['the invite link', linkRoom === room, s.link],
    ['the Copy link button', s.invite === `Copy link \u00b7 ${room}`, s.invite],
  ].filter(([, ok]) => !ok);
  return [wrong.length === 0, wrong.map(([what, , got]) => `${what}: ${JSON.stringify(got)}`)];
}

// ---------------------------------------------------------------------------------------------
// Options

function usageError(msg) {
  console.error(`restart-check: ${msg}\n${USAGE}`);
  process.exit(2);
}

function readOptions() {
  let v;
  try {
    v = parseArgs({
      options: {
        dist: { type: 'string' },
        bundle: { type: 'string' },
        'game-port': { type: 'string' },
        'web-port': { type: 'string' },
        shots: { type: 'string' },
        headful: { type: 'boolean' },
        verbose: { type: 'boolean', short: 'v' },
        help: { type: 'boolean', short: 'h' },
      },
      allowPositionals: false,
    }).values;
  } catch (err) {
    usageError(err.message);
  }
  if (v.help) {
    console.log(USAGE);
    process.exit(0);
  }
  const port = (name) => {
    const raw = v[name];
    if (raw === undefined) return 0;
    const n = Number(raw);
    if (raw.trim() === '' || !Number.isInteger(n) || n < 1 || n > 65535) {
      usageError(`--${name} must be a port from 1 to 65535, not "${raw}"`);
    }
    return n;
  };
  const o = {
    dist: resolve(process.cwd(), v.dist ?? (process.env.DIST || 'packages/saltline/dist')),
    bundle: v.bundle === undefined ? SERVER_MAIN : resolve(process.cwd(), v.bundle),
    gamePort: port('game-port'),
    webPort: port('web-port'),
    shots: v.shots === undefined ? null : resolve(process.cwd(), v.shots),
    headful: v.headful === true || !!process.env.HEADFUL,
    verbose: v.verbose === true,
  };
  if (o.gamePort && o.gamePort === o.webPort) usageError('--game-port and --web-port are the same');
  if (!existsSync(join(o.dist, 'index.html'))) {
    usageError(`no build at ${o.dist} (pnpm --filter @folktown/saltline build, or pass --dist)`);
  }
  if (!existsSync(o.bundle)) usageError(`no game server at ${o.bundle}`);
  return o;
}

// ---------------------------------------------------------------------------------------------
// Ports and the game server

/** Whether nothing listens on 127.0.0.1:`port`. */
function portFree(port) {
  return new Promise((done) => {
    const s = createServer();
    s.once('error', () => done(false));
    s.listen(port, '127.0.0.1', () => s.close(() => done(true)));
  });
}

/** Ports for the options left at 0: ports nobody listens on now, from the OS, all different. */
async function pickPorts(o) {
  const open = [];
  try {
    for (const key of ['gamePort', 'webPort']) {
      if (o[key]) {
        if (!(await portFree(o[key]))) throw new Error(`port ${o[key]} is in use`);
        continue;
      }
      const s = createServer();
      open.push(s);
      await new Promise((ok, fail) => {
        s.once('error', fail);
        s.listen(0, '127.0.0.1', ok);
      });
      o[key] = s.address().port;
    }
  } finally {
    await Promise.all(open.map((s) => new Promise((ok) => s.close(() => ok()))));
  }
}

/**
 * The collision the server loads: the build's own copy when it has one, so the server's world
 * hash matches the page's even when the build is older than the sources (else 4003).
 */
function collisionDir(dist) {
  const own = join(dist, 'campus/hifi');
  return existsSync(join(own, 'collision.json')) ? own : HIFI_DIR;
}

/**
 * Starts the game server on 127.0.0.1:`o.gamePort` with `stateFile` as STATE_FILE ('' for none)
 * and waits until /healthz answers. Its log lines go to `run.log`, ERROR lines also to
 * `run.errors`.
 */
async function startGame(o, run, stateFile) {
  const child = spawn(process.execPath, [o.bundle], {
    cwd: ROOT,
    env: {
      PATH: process.env.PATH ?? '',
      HOME: process.env.HOME ?? '',
      HOST: '127.0.0.1',
      SERVER_PORT: String(o.gamePort),
      ALLOWED_ORIGINS: `http://127.0.0.1:${o.webPort}`,
      BOT_FILL: '0',
      COLLISION_DIR: collisionDir(o.dist),
      STATE_FILE: stateFile,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  run.kids.push(child);
  const exit = new Promise((done) => {
    child.on('exit', (code, signal) => done({ code, signal }));
  });
  child.on('error', (err) => run.log.push(`spawn failed: ${err.message}`));
  let partial = '';
  const onData = (chunk) => {
    const lines = (partial + chunk.toString()).split('\n');
    partial = lines.pop() ?? '';
    for (const line of lines) {
      if (/^\S+ ERROR /.test(line)) run.errors.push(line);
      run.log.push(line);
      if (run.log.length > 400) run.log.shift();
      if (o.verbose) console.log(`    [server] ${line}`);
    }
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  const end = Date.now() + START_MS;
  while (Date.now() < end && child.exitCode === null && child.signalCode === null) {
    try {
      const res = await fetch(`http://127.0.0.1:${o.gamePort}/healthz`, {
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) return { child, exit };
    } catch {}
    await sleep(200);
  }
  child.kill('SIGKILL');
  throw new Error(`the game server did not come up: ${run.log.slice(-6).join(' | ')}`);
}

/** Stops the game server as a restart does: SIGTERM, then SIGKILL after DRAIN_MS. */
async function stopGame(game) {
  const { child, exit } = game;
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  const res = await Promise.race([exit, sleep(DRAIN_MS).then(() => null)]);
  if (res) return res;
  child.kill('SIGKILL');
  return { ...(await exit), late: true };
}

const exitText = (e) =>
  e.late ? `still running ${DRAIN_MS / 1000} s after SIGTERM` : `exit ${e.code ?? e.signal}`;

// ---------------------------------------------------------------------------------------------
// The run

async function main(o) {
  const t0 = Date.now();
  const secs = () => `${((Date.now() - t0) / 1000).toFixed(1)} s`;
  const run = { kids: [], log: [], errors: [] };
  const results = [];
  const check = (label, ok, got = '') => {
    results.push({ label, ok: !!ok });
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${ok || got === '' ? '' : `: ${got}`}`);
  };
  const tmp = mkdtempSync(join(tmpdir(), 'ft-restart-'));
  // A run cut short (Ctrl-C, SIGTERM) still stops Chrome and the game server and removes tmp.
  onExit(run.kids, [tmp]);
  const stateFile = join(tmp, 'rooms-state.json');
  let page = null;
  let launch = null;
  let game = null;
  let tab = null;
  try {
    await pickPorts(o);
    const origin = `http://127.0.0.1:${o.webPort}`;
    page = await servePage(o.dist, o.webPort, false);
    game = await startGame(o, run, stateFile);
    console.log(
      `restart-check: ${relative(ROOT, o.dist) || '.'} on ${origin}, ` +
        `${relative(ROOT, o.bundle)} on 127.0.0.1:${o.gamePort} (up at ${secs()}), ` +
        `state file ${stateFile}`,
    );
    launch = await launchChrome({ headful: o.headful }, join(tmp, 'chrome'), run.kids);
    const server = encodeURIComponent(`ws://127.0.0.1:${o.gamePort}`);
    tab = await launch.open(`${origin}/index.html?server=${server}&netdebug`);
    const ready = await until(tab, READY, LOAD_MS);
    check('the page loads', ready, `not ready after ${LOAD_MS / 1000} s`);
    if (!ready) throw new Error('the page never became ready');
    console.log(`  page ready (${secs()})`);
    await tab.ev(RECORD);

    // The join.
    await quickPlay(tab);
    let s = await waitFor(tab, (x) => x.phase === 'joined' || x.phase === 'closed', JOIN_MS);
    const r1 = s.room;
    const id1 = s.id;
    const seated = s.phase === 'joined' && isRoomCode(r1);
    check('Quick Play seats the player', seated, `${s.phase}, room ${r1}, "${s.state}"`);
    if (!seated) throw new Error('the join failed');
    console.log(`  joined ${r1} as player ${id1} (${secs()})`);
    let [ok, wrong] = lobbyShows(s, r1);
    check(`the lobby shows ${r1}`, ok, wrong.join('; '));

    // 1. With the state file: the room comes back and the session resumes in it.
    let mark = s.events.length;
    let t = Date.now();
    const exit1 = await stopGame(game);
    check('restart 1: the server drains and exits 0', exit1.code === 0, exitText(exit1));
    check('restart 1: the drain saves the room', existsSync(stateFile), `no ${stateFile}`);
    game = await startGame(o, run, stateFile);
    // The server moves the file to <file>.used, restores the rooms and deletes <file>.used once
    // every room in it is open again (server.ts restoreRooms), so a full restore leaves neither.
    check(
      'restart 1: the next server takes the state file',
      !existsSync(stateFile) && !existsSync(`${stateFile}.used`),
      existsSync(stateFile) ? 'the file is still there' : 'the .used file is still there',
    );
    s = await waitFor(tab, (x) => welcomes(x.events.slice(mark)).length > 0, BACK_MS);
    let events = s.events.slice(mark);
    console.log(`  restart 1: ${describe(events)} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
    const w1 = welcomes(events)[0];
    const codes1 = closes(events).map((e) => e.code);
    check(
      'restart 1: the tab gets 1012',
      codes1.includes(CloseCode.SERVER_RESTART),
      describe(events),
    );
    check('restart 1: no 4005', !codes1.includes(CloseCode.ROOM_NOT_FOUND), describe(events));
    check(
      `restart 1: back in ${r1} in the same seat, resumed`,
      w1?.room === r1 && w1.id === id1 && w1.resumed === true,
      w1 ? `room ${w1.room}, player ${w1.id}, resumed ${w1.resumed}` : 'no welcome',
    );
    s = await waitFor(tab, (x) => !x.banner && !x.card, SETTLE_MS);
    check('restart 1: no banner or card stays up', !s.banner && !s.card, s.banner || s.card);
    [ok, wrong] = lobbyShows(s, r1);
    check(`restart 1: the lobby still shows ${r1}`, ok, wrong.join('; '));
    if (o.shots) console.log(`  screenshot ${await shot(tab, o.shots, 'restart-1.png')}`);

    // 2. Without one: the room is gone, so Quick Play seats the session in a new room.
    mark = s.events.length;
    t = Date.now();
    const exit2 = await stopGame(game);
    check('restart 2: the server drains and exits 0', exit2.code === 0, exitText(exit2));
    game = await startGame(o, run, '');
    s = await waitFor(tab, (x) => welcomes(x.events.slice(mark)).length > 0, BACK_MS);
    events = s.events.slice(mark);
    console.log(`  restart 2: ${describe(events)} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
    const w2 = welcomes(events)[0];
    const c2 = closes(events);
    const at4005 = c2.findIndex((e) => e.code === CloseCode.ROOM_NOT_FOUND);
    check(
      'restart 2: the tab gets 1012, then 4005 and goes back to Quick Play',
      c2[0]?.code === CloseCode.SERVER_RESTART && at4005 > 0 && c2[at4005].action === 'requeue',
      describe(events),
    );
    const r2 = w2?.room ?? null;
    check(
      'restart 2: seated in a new room, not resumed',
      isRoomCode(r2) && r2 !== r1 && w2.resumed === false,
      w2 ? `room ${w2.room}, resumed ${w2.resumed}` : 'no welcome',
    );
    s = await waitFor(
      tab,
      (x) => x.phase === 'joined' && x.room === r2 && !x.banner && !x.card,
      SETTLE_MS,
    );
    check(`restart 2: in ${r2}`, s.phase === 'joined' && s.room === r2, `${s.phase}, ${s.room}`);
    check('restart 2: no banner or card stays up', !s.banner && !s.card, s.banner || s.card);
    [ok, wrong] = lobbyShows(s, r2);
    check(`restart 2: the lobby shows ${r2}`, ok, wrong.join('; '));
    if (o.shots) console.log(`  screenshot ${await shot(tab, o.shots, 'restart-2.png')}`);
  } catch (err) {
    check('ran to the end', false, String(err?.message ?? err));
  } finally {
    if (tab) {
      check(
        'the page logs no console error',
        tab.logs.length === 0,
        tab.logs.slice(0, 3).join(' | '),
      );
    }
    // The game server first (it holds the port), then Chrome; no step throws, so the verdict
    // below always prints.
    page?.close();
    if (game) {
      try {
        await stopGame(game);
      } catch {}
    }
    await stopChrome(launch, null);
    for (const k of run.kids) if (k.exitCode === null && k.signalCode === null) k.kill('SIGKILL');
    try {
      rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch (err) {
      console.log(`  left ${tmp} behind: ${err?.code ?? err?.message ?? err}`);
    }
  }
  check(
    'the servers log no ERROR line',
    run.errors.length === 0,
    run.errors.slice(0, 3).join(' | '),
  );
  const failed = results.filter((r) => !r.ok);
  if (failed.length && !o.verbose) {
    console.log(`game server log, last lines:\n${run.log.slice(-15).join('\n')}`);
  }
  console.log(
    failed.length
      ? `FAIL: ${failed.length} of ${results.length} checks (${secs()})`
      : `PASS: ${results.length} checks (${secs()})`,
  );
  return failed.length ? 1 : 0;
}

process.exit(await main(readOptions()));
