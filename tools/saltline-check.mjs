// Saltline smoke check in headless Chrome. It builds Saltline into packages/saltline/dist, or with
// DIST set (relative to the repo root) uses that build as it is. It opens PAGE (default
// index.html), waits for window.__ready, presses Play on the title screen and runs the game for a
// few seconds, then prints the page state and console errors and saves tools/shots/saltline.png.
// Exit 1 on console errors, a fatal error, no window.__ready, a title screen without its Play
// button or that stays up after Play, or frames that stop. Pages without the title screen
// (?walk=1) just run.
//
// Room mode, when PAGE has room=: it joins that room online instead of pressing Play.
//   PAGE='index.html?server=ws://127.0.0.1:9151&room=ABC123' node tools/saltline-check.mjs
// It serves the build on 127.0.0.1:WEB_PORT (default 9181), types NAME (default Check) into the
// Play Online panel, presses Join, waits for window.__net to report the room joined and plays for a
// few seconds. An empty room= takes Quick Play instead, for a server without a room to join yet.
// ?server= picks the game server (default: the build's VITE_GAME_SERVER_URL), which must allow the
// page's Origin: start it with ALLOWED_ORIGINS=http://127.0.0.1:9181, or set WEB_PORT=4173, which
// it allows by default. A PAGE that is a full http:// URL is opened as it is. Exit 1 also when the
// join fails or the page leaves the room.
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PLAY = '#ui .menu .m-title [data-act="deploy"]'; // the title screen's Play button
const PAGE = process.env.PAGE ?? '';
const ROOM_MODE = /[?&]room=/.test(PAGE);
const NAME = process.env.NAME || 'Check';
const JOIN_TIMEOUT_MS = 20_000;
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ktx2': 'image/ktx2',
  '.glb': 'model/gltf-binary',
};
// The menu's screen: title, paused, none (playing) and so on; '' without the menu.
const SCREEN = `document.querySelector('#ui .menu')?.dataset.screen ?? ''`;
// The page's online state. The lobby panel's state is idle, connecting, joined or error.
const NET_STATE = `(() => {
  const net = window.__net;
  const text = (id) => document.getElementById(id)?.textContent.trim() ?? '';
  return {
    phase: net?.phase ?? 'not loaded',
    room: net?.room ?? null,
    id: net?.id ?? -1,
    players: net?.players ?? 0,
    remotes: net?.remotes ?? 0,
    rtt: Number.isFinite(net?.rtt) ? Math.round(net.rtt * 10) / 10 : null,
    closeCode: net?.closeCode ?? null,
    closeReason: net?.closeReason ?? '',
    panel: document.getElementById('net-lobby')?.dataset.state ?? '',
    text: text('net-state'),
    nameMsg: text('net-name-msg'),
    codeMsg: text('net-code-msg'),
  };
})()`;

if (!process.env.DIST) {
  process.env.DIST = 'packages/saltline/dist';
  execSync('npx -y pnpm@12.18.0 --filter @folktown/saltline build', { stdio: 'ignore' });
}
const { requireDist, sleep, withPage } = await import('./chrome.mjs');
requireDist();

let web = null;
if (ROOM_MODE && !PAGE.startsWith('http')) {
  const port = Number(process.env.WEB_PORT || 9181);
  web = await serve(join(ROOT, process.env.DIST), port);
  process.env.PAGE = `http://127.0.0.1:${port}/${PAGE.replace(/^\/+/, '')}`;
}

const problems = [];
try {
  await withPage([], { uncapped: false }, async ({ send, ev, logs }) => {
    // READY_MS (default 20000) = how long to wait for window.__ready; the measured time is printed.
    const readyMs = Number(process.env.READY_MS || 20000);
    const t0 = Date.now();
    while (Date.now() - t0 < readyMs && !(await ev('window.__ready === true'))) await sleep(250);
    console.log(`ready after: ${Date.now() - t0} ms (limit ${readyMs})`);
    await sleep(2000);
    let net = null;
    if (await ev('window.__ready === true')) {
      // Run the game for a few seconds so gameplay code paths are exercised too.
      const pressed = ROOM_MODE ? await joinRoom(send, ev) : await pressPlay(send);
      if (pressed) {
        const before = await ev('window.__frames');
        await sleep(5000);
        const frames = await ev('window.__frames');
        console.log(`frames after ${ROOM_MODE ? 'joining' : 'deploy'}:`, frames);
        if (typeof frames === 'number' && typeof before === 'number' && frames <= before) {
          problems.push(`frames stopped at ${frames}`);
        }
        if (pressed === 'pressed' && (await ev(SCREEN)) === 'title') {
          problems.push('still on the title screen after pressing Play');
        }
      }
      if (ROOM_MODE) {
        net = await ev(NET_STATE);
        if (pressed && net.phase !== 'joined') problems.push(`left the room: ${describe(net)}`);
      }
    }
    const s = await ev(
      'JSON.stringify({ready: window.__ready, frames: window.__frames, ' +
        'fatal: window.__fatal, errors: window.__errors})',
    );
    console.log(s, 'console errors:', JSON.stringify(logs));
    if (net) {
      const { phase, room, id, players, remotes, rtt } = net;
      console.log('net:', JSON.stringify({ phase, room, id, players, remotes, rtt }));
    }
    const dir = new URL('shots/', import.meta.url);
    mkdirSync(dir, { recursive: true });
    const png = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(new URL('saltline.png', dir), Buffer.from(png.data, 'base64'));
    console.log('tools/shots/saltline.png');
    const state = JSON.parse(s);
    if (!state.ready) problems.push('window.__ready never came');
    if (state.fatal) problems.push(`fatal: ${state.fatal}`);
    if (logs.length) problems.push(`${logs.length} console errors`);
  });
} finally {
  web?.closeAllConnections();
  web?.close();
}
for (const p of problems) console.log(`FAIL: ${p}`);
process.exitCode = problems.length ? 1 : 0;

/**
 * Presses Play on the title screen, as a click. Returns 'pressed'; 'no title screen' for pages
 * without one, which just run; or '' when the title screen has no Play button, a failure.
 */
async function pressPlay(send) {
  const found = await gesture(
    send,
    `(() => {
      const play = /^(deploy|play)$/i;
      const button = document.querySelector(${JSON.stringify(PLAY)}) ||
        [...document.querySelectorAll('button')].find((b) => play.test(b.textContent.trim()));
      if (button) {
        button.click();
        return 'pressed';
      }
      return document.querySelector('#ui .menu .m-title') ? '' : 'no title screen';
    })()`,
  );
  if (!found) problems.push('no Play button on the title screen');
  else if (found !== 'pressed') console.log('no title screen, nothing to press');
  return found;
}

/**
 * Joins the page's ?room= through the Play Online panel, or takes Quick Play when it is empty.
 * Returns 'joined', or '' on failure.
 */
async function joinRoom(send, ev) {
  const params = new URL(process.env.PAGE, 'http://x').searchParams;
  const quick = !params.get('room')?.trim();
  const open = `(() => {
    const panel = document.getElementById('net-lobby');
    return !!panel && !panel.hidden && !!panel.closest('.menu');
  })()`;
  // The lobby opens the panel on its own when the page has a room code.
  if (quick) {
    for (let i = 0; i < 40 && !(await ev(`!!document.querySelector('.menu #net-open')`)); i++) {
      await sleep(250);
    }
    await gesture(send, `document.querySelector('.menu #net-open')?.click()`);
  }
  for (let i = 0; i < 40 && !(await ev(open)); i++) await sleep(250);
  if (!(await ev(open))) {
    problems.push('the Play Online panel did not open');
    return '';
  }
  await ev(`(() => {
    const input = document.getElementById('net-name');
    input.focus();
    input.select();
    return 1;
  })()`);
  await send('Input.insertText', { text: NAME });
  const code = quick ? '' : await ev(`document.getElementById('net-code').value`);
  const server = params.get('server') || "the build's game server";
  console.log(`${quick ? 'Quick Play' : `joining room ${code}`} as ${NAME} on ${server}`);
  await gesture(send, `document.getElementById('${quick ? 'net-quick' : 'net-join'}').click()`);

  const start = Date.now();
  let net = await ev(NET_STATE);
  while (Date.now() - start < JOIN_TIMEOUT_MS) {
    if (net.phase === 'joined' || net.phase === 'closed' || net.panel === 'error') break;
    // The panel refused the name or the code without connecting.
    if (net.panel === 'idle' && (net.nameMsg || net.codeMsg) && Date.now() - start > 1000) break;
    await sleep(250);
    net = await ev(NET_STATE);
  }
  if (net.phase !== 'joined') {
    const waited = net.panel === 'connecting' && net.phase !== 'closed';
    const what = waited ? `not in the room after ${JOIN_TIMEOUT_MS / 1000} s` : 'join failed';
    problems.push(`${what}: ${describe(net)}`);
    if (web && (net.closeCode === 1006 || net.closeCode === 0)) {
      const origin = `http://127.0.0.1:${web.address().port}`;
      console.log(
        "hint: if the server refused this page's Origin, start it with " +
          `ALLOWED_ORIGINS=${origin}, or set WEB_PORT=4173 (allowed by default)`,
      );
    }
    return '';
  }
  const { room, id, players, remotes, rtt } = net;
  console.log(
    `joined room ${room} as player ${id}: players ${players}, remotes ${remotes}, rtt ${rtt} ms`,
  );
  const want = code.toUpperCase().replace(/[\s-]+/g, '');
  if (!quick && room !== want) problems.push(`joined room ${room}, not ${want}`);
  return 'joined';
}

/** The online state in a line, for failures. */
function describe(net) {
  const parts = [net.text || net.nameMsg || net.codeMsg || `phase ${net.phase}`];
  if (net.closeCode) {
    parts.push(`close ${net.closeCode}${net.closeReason ? ` ${net.closeReason}` : ''}`);
  }
  return parts.join(', ');
}

/** Runs an expression as if from a click, so it may take pointer lock and start audio. */
async function gesture(send, expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
  return r.result.value;
}

/** Serves the build on 127.0.0.1:port, so the page has a fixed Origin the game server allows. */
async function serve(dist, port) {
  const server = createServer((req, res) => {
    let path;
    try {
      path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    const file = resolve(dist, `.${path.endsWith('/') ? `${path}index.html` : path}`);
    const inside = relative(dist, file);
    if (inside.startsWith('..') || isAbsolute(inside)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = readFileSync(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  try {
    await new Promise((ok, fail) => {
      server.once('error', fail);
      server.listen(port, '127.0.0.1', ok);
    });
  } catch (err) {
    console.log(
      `can't serve the build on 127.0.0.1:${port} (${err.code ?? err.message}): set WEB_PORT`,
    );
    process.exit(1);
  }
  return server;
}
