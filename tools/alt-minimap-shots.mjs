// Screenshots + timings of the 3D HUD minimap (game/minimap3d.js) at several campus places, radar and big map.
// Usage: tools/hifi/ft-lock.sh node tools/alt-minimap-shots.mjs   (MODE=walk for ?walk=1; ROUND=n tags the files)
// Shots: tools/shots/alt-mm-<round>-<place>-{radar,big}.png (+ a full-frame one per place)
import { mkdirSync, writeFileSync } from 'node:fs';

process.env.DIST = 'packages/saltline/dist';
const walk = process.env.MODE === 'walk';
process.env.PAGE = process.env.PAGE || (walk ? 'index.html?walk=1' : 'index.html?autostart=1');
const { requireDist, sleep, withPage } = await import('./chrome.mjs');
requireDist();
const dir = new URL('shots/', import.meta.url);
mkdirSync(dir, { recursive: true });
const round = process.env.ROUND || '1';
const PLACES = (process.env.PLACES || 'union,mackey,rossade,windsor,third-west').split(',');
const AT = { rossade: [-390, -870, 2.6], airport: [-1480, 1300, 2.2], nehouses: [250, -1000, 0], farwest: [-2900, 200, 1.6], union: null, mackey: null, windsor: null, 'third-west': null };
const BIGHALF = +(process.env.BIGHALF || 0); // >0: big map opened at this half-size (metres) instead of the default

await withPage([], { uncapped: true }, async ({ send, ev, logs }) => {
  for (let i = 0; i < 240 && !(await ev('window.__ready === true')); i++) await sleep(500);
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.bringToFront');
  await sleep(2500);
  const info = await ev('JSON.stringify({ mm: !!window.__minimap, is3d: !!(window.__minimap && window.__minimap.is3d), build: window.__minimapBuild || null })');
  console.log('minimap', info);
  const save = async (name, clip) => {
    const png = await send('Page.captureScreenshot', clip ? { format: 'png', clip: { ...clip, scale: 1 } } : { format: 'png' });
    writeFileSync(new URL(`alt-mm-${round}-${name}.png`, dir), Buffer.from(png.data, 'base64'));
  };
  const rect = () => ev(`(() => { const r = window.__minimap.el.getBoundingClientRect(); return { x: Math.max(0, r.x - 6), y: Math.max(0, r.y - 6), width: r.width + 12, height: r.height + 12 }; })()`);
  for (const place of PLACES) {
    const at = AT[place];
    await ev(`(() => {
      const G = window.__G, p = G.player;
      ${at ? `const L = G.fly ? G.fly.findLanding(${at[0]}, 1e4, ${at[1]}) : { x: ${at[0]}, y: G.terrain.heightAt(${at[0]}, ${at[1]}), z: ${at[1]} };
      if (p.reset && !G.params.walk) p.reset({ pos: p.pos.clone().set(L.x, L.y, L.z), yaw: ${at[2]} }); else { p.pos.set(L.x, L.y, L.z); p.yaw = ${at[2]}; }`
      : `window.__travel(${JSON.stringify(place)});`}
      G.game && G.game.state === 'paused' && G.game.resume();
      p.invulnerable = true;
    })()`);
    await sleep(1800);
    await ev('window.__minimap.setZoom(1); window.__minimap.update(0, true)');
    await sleep(300);
    await save(`${place}-radar`, await rect());
    await save(`${place}-full`);
    await ev('window.__minimap.setZoom(3); window.__minimap.update(0, true)');
    await sleep(300);
    await save(`${place}-radar-wide`, await rect());
    await ev(`window.__minimap.setZoom(1); window.__minimap.openBig(true); ${BIGHALF ? `window.__minimap.big.half = ${BIGHALF};` : ''} ${process.env.STYLE ? `window.__minimap.setStyle && window.__minimap.setStyle(${JSON.stringify(process.env.STYLE)});` : ''} window.__minimap.update(0, true)`);
    await sleep(500);
    await save(`${place}-big`);
    if (place === PLACES[0]) {
      await ev('window.__minimap.big.x = -1275; window.__minimap.big.z = 500; window.__minimap.big.half = 2300; window.__minimap.update(0, true)');
      await sleep(600);
      await save('whole-big');
      if (process.env.STYLE) {
        const t = await ev('(() => { const r = []; for (let i = 0; i < 6; i++) { window.__minimap.big.x += 3; const t0 = performance.now(); window.__minimap.update(0, true); r.push(performance.now() - t0); } r.sort((a, b) => a - b); return JSON.stringify({ atlas: window.__minimapAtlas, wholeDrawMs: +r[3].toFixed(1) }); })()');
        console.log('atlas', t);
      }
      await ev('window.__minimap.big.x = -420; window.__minimap.big.z = 180; window.__minimap.big.half = 900; window.__minimap.update(0, true)');
      await sleep(500);
      await save('campus-big');
      // the Wabash along campus, past the map's east edge (atlas context water)
      await ev('window.__minimap.big.x = 900; window.__minimap.big.z = 300; window.__minimap.big.half = 900; window.__minimap.update(0, true)');
      await sleep(500);
      await save('river-big');
      await ev('window.__minimap.big.x = -150; window.__minimap.big.z = 0; window.__minimap.big.half = 330; window.__minimap.update(0, true)');
      await sleep(500);
      await save('core-big');
      await ev(`window.__minimap.big.half = ${BIGHALF || 400}; window.__minimap.openBig(false); window.__minimap.openBig(true); window.__minimap.update(0, true)`);
      await sleep(300);
    }
    await ev('window.__minimap.big.tilt = true; window.__minimap.update(0, true)');
    await sleep(300);
    await save(`${place}-big-tilt`);
    await ev('window.__minimap.big.tilt = false; window.__minimap.openBig(false)');
    await sleep(200);
  }
  // big map: centre on a named building, pick it at the view centre, travel there
  const tr = await ev(`(() => {
    const mm = window.__minimap, w = mm.baked, G = window.__G;
    const out = [];
    for (const name of ['Hillenbrand Hall', 'Lawson Computer Science', 'Elliott Hall of Music']) {
      const bi = w.blds.findIndex((b) => b.name === name);
      if (bi < 0) { out.push({ name, missing: true }); continue; }
      const b = w.blds[bi];
      // the centroid of a winged / U-shaped hall can fall in its courtyard: also try points between ring vertices
      const tries = [b.c], P = b.poly || [];
      for (let k = 2; k < P.length; k++) tries.push([(P[0][0] + P[k][0] + P[k - 1][0]) / 3, (P[0][1] + P[k][1] + P[k - 1][1]) / 3]);
      let h = null;
      mm.openBig(true);
      for (const [tx, tz] of tries.slice(0, 40)) {
        mm.big.x = tx; mm.big.z = tz; mm.big.half = 200; mm.update(0, true);
        const r = mm.canvas.getBoundingClientRect();
        h = mm.pick(r.width / 2, r.height / 2);
        if (h && w.blds[h.bi] && w.blds[h.bi].name === name) break;
      }
      const hit = !!(h && w.blds[h.bi] && w.blds[h.bi].name === name);
      const ok = hit && mm.travelTo(h.bi);
      mm.openBig(false);
      const p = G.player.pos;
      out.push({ name, picked: hit, travelled: !!ok, dist: +Math.hypot(p.x - b.c[0], p.z - b.c[1]).toFixed(1), y: +p.y.toFixed(2) });
    }
    return out;
  })()`);
  console.log('big-map travel', JSON.stringify(tr));
  await sleep(1500);
  await save('after-travel');
  // timing: CPU time of a forced render, and with a readPixels sync (upper bound incl. GPU)
  const t = await ev(`(() => {
    const mm = window.__minimap, gl = mm.renderer.getContext(), px = new Uint8Array(4);
    const time = (sync) => { const a = []; for (let i = 0; i < 40; i++) { const t0 = performance.now(); mm.update(0, true); if (sync) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - t0); } a.sort((x, y) => x - y); return +a[20].toFixed(2); };
    return JSON.stringify({ cpu: time(false), sync: time(true), stats: mm.stats, build: window.__minimapBuild, info: mm.renderer.info.render });
  })()`);
  console.log('timing (median ms per minimap render; rendered at 30 Hz)', t);
  // whole-frame A/B: mean frame time (uncapped rAF) with the minimap shown vs hidden, alternated to cancel drift
  const evp = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result.value;
  const ab = await evp(`new Promise((done) => {
    const mm = window.__minimap, res = { on: [], off: [] }, seq = ['on', 'off', 'on', 'off', 'on', 'off'];
    let k = 0;
    const run = () => {
      if (k >= seq.length) { mm.setVisible(true); const avg = (a) => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2); return done(JSON.stringify({ onMs: avg(res.on), offMs: avg(res.off), samples: res })); }
      const m = seq[k++]; mm.setVisible(m === 'on');
      let n = 0, t0 = 0;
      const tick = (t) => { n++; if (n === 30) t0 = t; if (n === 150) { res[m].push(+((t - t0) / 120).toFixed(2)); return run(); } requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    };
    run();
  })`);
  console.log('frame A/B (mean ms per frame, minimap on vs off)', ab);
  // map growth: widen the zone bounds (as the world team will) and check the minimap rebuilds itself
  const before = await ev('JSON.stringify(window.__minimapBuild)');
  await ev(`(() => { const c = window.__G.level.campus, z = c.zone || c; z.bounds = Object.assign({}, z.bounds, { minZ: z.bounds.minZ - 300 }); window.__minimapBuild = null; })()`);
  await sleep(3000);
  const after = await ev('JSON.stringify(window.__minimapBuild)');
  console.log('rebuild on map growth', after && after !== 'null' ? 'OK' : 'FAIL', before, '->', after);
  await save('grown');
  const errs = JSON.parse(await ev('JSON.stringify(window.__errors || [])'));
  console.log(errs.length || logs.length ? 'ERRORS ' + JSON.stringify(errs.concat(logs)).slice(0, 1500) : 'no console errors');
});
