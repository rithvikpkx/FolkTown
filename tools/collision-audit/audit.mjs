// Collision against what is drawn, over the whole map, in headless Chrome. page.js does the work in the game page,
// one 64 m square at a time (with 32 m of margin); this drives it and keeps the results.
//
//   node tools/collision-audit/audit.mjs [--out dir] [--squares all|colliders|modules|x0,z0,x1,z1] [--raw] [--png] [--resume] [--lazy-interiors]
//
//   --squares  all: every square of the map (the default: what is drawn where no collider is, a wood or a fence,
//              needs looking at too); colliders: only the squares that hold a collider; modules: only those of the
//              modules' colliders; or one rectangle
//   --raw      the world without the corrections of collision-fixes.json: what fixes.mjs needs to make that file
//              (without it: the world as the game ships it, to see what is left)
//   --png      a map of every square next to its results
//   --resume   keep the squares <out> already holds (from a run that stopped, or one over fewer squares) and run the rest
//   --lazy-interiors  the old behaviour: lazy interiors (hotspots.js `lazyInterior`) are not built, so the furniture an
//              interior draws is missing while its colliders (in the eager result) are there, and the squares propose
//              dropping them. By default the page loads with ?interiors=eager, the audit waits until every interior is
//              built, and page.js voxelises every built interior whatever its distance-based visibility
//
// It uses the last build (pnpm --filter saltline build) and takes about a third of a second a square. A collider that stands
// where nothing is drawn "may give way": the flood then goes through it and may find the next one behind it, so
// squares are run again until no new one turns up. Results: <out>/t_<x>_<z>.json, cols.json, init.json, summary.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { requireDist, sleep, withPage } from '../chrome.mjs';

const args = process.argv.slice(2);
const arg = (name, def) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : def);
const out = arg('out', fileURLToPath(new URL('../../node_modules/.cache/collision-audit', import.meta.url)));
const which = arg('squares', 'all');
const raw = args.includes('--raw'), png = args.includes('--png'), resume = args.includes('--resume');
const SIZE = 64, PAD = 32;
const RESTART = +arg('restart', 600), HEAP_GROWTH = 2000; // squares, MB: Chrome is started afresh past either
const BARE_MIN = 8, BARE_PART = 0.25; // as in page.js
const pageSrc = readFileSync(new URL('./page.js', import.meta.url), 'utf8');
// decisions a person made after looking: modules where colliders may give way one behind the other, colliders that stay
const review = JSON.parse(readFileSync(new URL('./review.json', import.meta.url), 'utf8'));
const lazyInt = args.includes('--lazy-interiors');
const query = `autostart=1&noaudio=1&eager=1${raw ? '&colfix=0' : ''}${lazyInt ? '' : '&interiors=eager'}`;

requireDist();
mkdirSync(out, { recursive: true });
const t0 = Date.now(), secs = () => `${Math.round((Date.now() - t0) / 1000)} s`;

let cols = null, init = null, squares = null, pending = null, clock = 0, runs = 0, pass = 0;
const carv = new Map(); // collider -> when it was found to give way
const ranAt = new Map(), expoBy = new Map(), totals = new Map(); // per square

const squareList = () => {
  const B = init.bounds, set = new Set();
  const add = (x0, z0, x1, z1) => {
    for (let x = Math.floor(Math.max(x0, B[0]) / SIZE); x <= Math.floor(Math.min(x1, B[2]) / SIZE); x++)
      for (let z = Math.floor(Math.max(z0, B[1]) / SIZE); z <= Math.floor(Math.min(z1, B[3]) / SIZE); z++) set.add(`${x * SIZE}_${z * SIZE}`);
  };
  if (/^-?[\d.]+,/.test(which)) add(...which.split(',').map(Number));
  else if (which === 'all') add(...B);
  else {
    // every square with a collider (not the edge of the world), or with something a module draws
    const kinds = which === 'modules' ? /^m:/ : /^(m:|o:|tree|\?|fix)/;
    for (const c of cols) if (kinds.test(c[0])) add(c[1] - 2, c[2] - 2, c[3] + 2, c[4] + 2);
    for (const m of init.modules) if (m.box.every(Number.isFinite) && m.box[2] - m.box[0] < 1500 && m.box[3] - m.box[1] < 1500) add(...m.box);
  }
  return [...set].map((k) => k.split('_').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};

// the squares whose window holds a collider that was found to give way after they ran
const stale = () => {
  const redo = new Set();
  for (const [k, at] of carv) {
    const c = cols[k];
    for (let x = Math.floor((c[1] - PAD) / SIZE); x <= Math.floor((c[3] + PAD) / SIZE); x++)
      for (let z = Math.floor((c[2] - PAD) / SIZE); z <= Math.floor((c[4] + PAD) / SIZE); z++) {
        const key = `${x * SIZE}_${z * SIZE}`;
        if (ranAt.has(key) && ranAt.get(key) < at) redo.add(key);
      }
  }
  return [...redo].map((k) => k.split('_').map(Number));
};

// from the totals of the whole map: the colliders with enough of their touched edge bare
const decide = () => {
  const tot = new Map();
  for (const e of expoBy.values()) for (let i = 0; i < e.length; i += 3) { const q = tot.get(e[i]) || [0, 0]; q[0] += e[i + 1]; q[1] += e[i + 2]; tot.set(e[i], q); }
  const fresh = [];
  for (const [k, [a, b]] of tot) {
    const org = cols[k][0];
    // after the first pass the flood has been through colliders: what it touches from there on counts only where chaining is allowed
    if (carv.has(k) || b < BARE_MIN || b < a * BARE_PART || !/^(m:|o:|tree)/.test(org) || review.never.includes(org) || (pass > 0 && !review.chain.includes(org.split(':')[1]))) continue;
    carv.set(k, ++clock); fresh.push(k);
  }
  pass++;
  return fresh;
};

const session = () => withPage([], { uncapped: true }, async ({ send, ev, logs }) => {
  // a call into the page that may take long: started there, then asked after
  const call = async (expr, limit = 900_000) => {
    await ev(`(() => { window.__r = window.__e = undefined; Promise.resolve().then(() => ${expr}).then((v) => { window.__r = JSON.stringify(v === undefined ? null : v); }, (e) => { window.__e = String((e && e.stack) || e); }); return 1; })()`);
    for (const s0 = Date.now(); Date.now() - s0 < limit; ) {
      let s = '';
      try { s = await ev(`window.__e !== undefined ? 'E' : window.__r !== undefined ? 'R' : ''`); } catch { continue; } // the page was busy for a minute
      if (s === 'E') throw new Error(await ev('window.__e'));
      if (s === 'R') return JSON.parse(await ev('window.__r'));
      await sleep(30);
    }
    throw new Error('the page did not answer');
  };
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  // a headless page that counts as hidden stops drawing: keep it focused, visible and in front
  const wake = async () => { try { await send('Emulation.setFocusEmulationEnabled', { enabled: true }); await send('Page.bringToFront'); await send('Page.setWebLifecycleState', { state: 'active' }); } catch {} };
  await wake();
  // free roam (no bots), set before the game reads its settings
  await ev(`localStorage.setItem('folktown.settings.v1', JSON.stringify({ enemies: 'off' })); location.href = '/index.html?${query}'; 1`);
  let ready = false;
  for (let i = 0; i < 2400 && !ready; i++) { await sleep(250); try { ready = (await ev('location.pathname === "/index.html" && window.__ready === true ? 1 : 0')) === 1; } catch {} }
  if (!ready) throw new Error(`the game did not load: ${logs.slice(-5).join(' | ')}`);
  await ev(`setInterval(() => { const g = window.__G && window.__G.game; if (g && g.state === 'paused' && g.resume) g.resume(); }, 250); 1`);
  const waker = setInterval(wake, 5000);
  try {
    if (!lazyInt) {
      // ?interiors=eager builds them one at a time after the load: wait for all of them (built or failed)
      const st = `(() => { const L = window.__hifi.hot.list.filter((l) => l.interior); return { n: L.length, left: L.filter((l) => l.interior.state === 'pending' || l.interior.state === 'building').map((l) => l.name), failed: L.filter((l) => l.interior.state === 'failed').map((l) => l.name) }; })()`;
      let s = null;
      for (const s0 = Date.now(); Date.now() - s0 < 600_000; await sleep(500)) { try { s = await ev(st); } catch { continue; } if (s && !s.left.length) break; }
      if (!s || s.left.length) throw new Error(`interiors not built: ${JSON.stringify(s && s.left)}`);
      if (!init) console.log(`${s.n} interiors built${s.failed.length ? `, FAILED: ${s.failed.join(', ')}` : ''}`);
    }
    await ev(pageSrc);
    if (!lazyInt) await ev('window.__A.allInteriors = true; 1');
    const now = await call('window.__A.init()');
    if (now.failed?.length || now.pending?.length) throw new Error(`modules missing: ${JSON.stringify([now.failed, now.pending])}`);
    if (!init) {
      init = now;
      cols = [];
      for (let i = 0; i < init.cols; i += 2000) cols.push(...(await call(`window.__A.colsOut(${i}, 2000)`)));
      const had = resume && existsSync(`${out}/summary.json`) ? JSON.parse(readFileSync(`${out}/summary.json`, 'utf8')) : null;
      if (had) {
        const before = JSON.parse(readFileSync(`${out}/init.json`, 'utf8'));
        if (before.cols !== init.cols || before.sum !== init.sum || had.raw !== raw || (had.interiors || 'lazy') !== (lazyInt ? 'lazy' : 'eager')) throw new Error(`${out} holds an audit of other colliders: it cannot be resumed`);
      }
      writeFileSync(`${out}/init.json`, JSON.stringify(init));
      writeFileSync(`${out}/cols.json`, JSON.stringify(cols));
      squares = squareList();
      pending = squares.slice();
      if (had) {
        // the squares that are there keep their results, and the colliders found to give way stay found
        for (const k of had.carvable) carv.set(k, 0);
        pass = 1;
        pending = [];
        for (const sq of squares) {
          const key = `${sq[0]}_${sq[1]}`;
          if (!had.perSquare[key] || !existsSync(`${out}/t_${key}.json`)) { pending.push(sq); continue; }
          ranAt.set(key, 0); totals.set(key, had.perSquare[key]);
          expoBy.set(key, JSON.parse(readFileSync(`${out}/t_${key}.json`, 'utf8')).expo);
        }
      }
      console.log(`${init.cols} colliders ${JSON.stringify(init.kinds)}, ${squares.length} squares${had ? `, ${squares.length - pending.length} of them done before` : ''}`);
    } else if (now.cols !== init.cols || now.sum !== init.sum) throw new Error('the colliders differ from the first load');
    await call(`(() => { const A = window.__A; A.chain = new Set(${JSON.stringify(review.chain)}); A.never = new Set(${JSON.stringify(review.never)}); for (const k of ${JSON.stringify([...carv.keys()])}) A.carvable.add(k); })()`);
    let heap0 = 0;
    for (let n = 0; ; ) {
      while (pending.length) {
        if (n >= RESTART) return true;
        const [tx, tz] = pending[0], key = `${tx}_${tz}`;
        let res = null;
        for (let tries = 0; tries < 3 && !res; tries++) {
          try { res = await call(`window.__A.tile(${tx}, ${tz}, ${SIZE}, ${PAD}, ${JSON.stringify({ png })})`); } catch (e) { console.log('retry', key, String(e).slice(0, 300)); await wake(); }
        }
        pending.shift();
        n++; runs++;
        if (!res) { console.log('FAILED', key); continue; }
        if (!res.waited) console.log('WARNING: no frame was drawn for', key);
        for (const k of res.grown) if (!carv.has(k)) carv.set(k, ++clock);
        ranAt.set(key, clock);
        expoBy.set(key, res.expo);
        if (res.png) { writeFileSync(`${out}/t_${key}.png`, Buffer.from(res.png.split(',')[1], 'base64')); delete res.png; }
        let tall = 0, low = 0, far = 0;
        for (let i = 0; i < res.walk.length; i += 6) if (!res.walk[i + 4]) res.walk[i + 3] >= 4 ? tall++ : low++;
        for (let i = 0; i < res.inv.length; i += 5) if (res.inv[i + 4] === 2) far++;
        totals.set(key, { tall, low, far, inv: res.inv.length / 5, wall: res.wall.length, carve: res.carve.length / 4, rounds: res.rounds });
        writeFileSync(`${out}/t_${key}.json`, JSON.stringify(res));
        if (runs % 50 === 0) console.log(`${runs} runs, ${pending.length} left in this pass, ${carv.size} colliders give way, heap ${res.heap} MB, ${secs()}`);
        heap0 ||= res.heap;
        if (res.heap > heap0 + HEAP_GROWTH) return true;
      }
      const fresh = decide();
      if (fresh.length) await call(`(() => { for (const k of ${JSON.stringify(fresh)}) window.__A.carvable.add(k); })()`);
      pending = stale();
      console.log(`pass done: ${fresh.length} more colliders give way (${carv.size} in all), ${pending.length} squares to run again, ${secs()}`);
      if (!pending.length) return false;
    }
  } finally {
    clearInterval(waker);
  }
});

while (await session()) console.log('starting Chrome afresh', secs());

const sum = { squares: squares.length, runs, giveWay: carv.size, tall: 0, low: 0, far: 0, inv: 0, wall: 0, carve: 0 };
for (const t of totals.values()) for (const k of ['tall', 'low', 'far', 'inv', 'wall', 'carve']) sum[k] += t[k];
writeFileSync(`${out}/summary.json`, JSON.stringify({ ...sum, raw, interiors: lazyInt ? 'lazy' : 'eager', carvable: [...carv.keys()], perSquare: Object.fromEntries(totals) }));
console.log(`${raw ? 'without' : 'with'} the corrections, ${sum.squares} squares (0.25 m cells):`);
console.log(`  standing places cut by drawn geometry: ${sum.tall} by a wall (a metre or more in one piece), ${sum.low} by something lower or by a floor drawn over the ground`);
console.log(`  places where a collider stops the player with nothing drawn within 0.75 m: ${sum.inv} (${sum.far} with nothing within 2 m)`);
console.log(`  cells of colliders that should give way: ${sum.carve}; drawn wall cells next to reachable ground: ${sum.wall}`);
console.log('done', secs());
