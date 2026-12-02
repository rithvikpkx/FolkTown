// Team world: check the deferred-hotspot (lod.defer) late builder. Opens the page at the union, waits for ready, flies
// the camera to POSE (default harrison-roundabout), waits, and prints window.__hifi.hot.late plus [hotspots] console lines.
// Usage: node tools/alt-world-late.mjs [pose]   env: WALK=0, FORCE=1 (call hot.buildDeferred for every pending module)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('./chrome.mjs');
const root = fileURLToPath(new URL('..', import.meta.url));
const poses = JSON.parse(readFileSync(root + 'tools/alt-world-poses.json', 'utf8'));
const u = poses.union, p = poses[process.argv[2] || 'harrison-roundabout'];
process.env.PAGE = `index.html?${process.env.WALK === '0' ? 'autostart=1&' : 'walk=1&'}q=medium&noaudio=1&cam=${u.x},${u.eye ?? 1.7},${u.z},${u.tx},${u.ty ?? 2},${u.tz}`;
await withPage([], { uncapped: true }, async ({ ev, logs }) => {
  await ev(`(() => { window.__hl = []; for (const k of ['log', 'warn']) { const o = console[k]; console[k] = (...a) => { if (String(a[0]).startsWith('[hotspots]')) window.__hl.push(a.map(String).join(' ')); o.apply(console, a); }; } })()`);
  for (let i = 0; i < 480; i++) { if (await ev('window.__ready === true').catch(() => false)) break; await sleep(250); }
  const st = () => ev(`JSON.stringify({ late: window.__hifi.hot.late, cam: window.__G.camera.position.toArray().map(Math.round), hl: window.__hl, heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576), calls: window.__G.renderer.info.render.calls })`);
  console.log('ready', await st());
  await ev(`(() => { const T = window.__G.campusTick, L = window.__G.level; window.__tc = [0, 0]; const f = T[2]; T[2] = (t) => { window.__tc[0]++; f(t); };
    if (L && L.update) { const u = L.update.bind(L); L.update = (d) => { window.__tc[1]++; u(d); }; } window.__tl = !!L; })()`);
  await ev(`(() => { const T = window.__G.terrain, h = (x, z) => T.heightAt(x, z);
    window.__setShot({ cam: [${p.x}, h(${p.x}, ${p.z}) + ${p.eye ?? 1.7}, ${p.z}, ${p.tx}, h(${p.tx}, ${p.tz}) + ${p.ty ?? 2}, ${p.tz}].join(','), fov: 70 }); })()`);
  if (process.env.FORCE === '1') await ev(`Promise.all(window.__hifi.hot.late.pending.map((n) => window.__hifi.hot.buildDeferred(n))).then(() => 1)`);
  for (let i = 0; i < 4; i++) { await sleep(3000); console.log('t+' + 3 * (i + 1) + 's', await st()); }
  console.log('ticks', await ev(`JSON.stringify({ n: (window.__G.campusTick || []).length, thrown: (window.__G.campusTick || []).map((f, i) => { try { f(performance.now() / 1000); return null; } catch (e) { return i + ': ' + e.message; } }).filter(Boolean),
    deferred: (window.__hifi.hot.deferred || []).map((d) => [d.name, d.lod.centre, Math.round(d.lod.radius), d.lod.buildAt]),
    src: (window.__G.campusTick || []).map((f) => String(f).slice(0, 90)), vis: window.__hifi.hot.list.filter((l) => l.group.visible).length + '/' + window.__hifi.hot.list.length })`));
  console.log('cond', await ev(`(() => { const G = window.__G, p = G.camera.getWorldPosition(G.camera.position.clone()), d = (window.__hifi.hot.deferred || [])[0];
    const agl = G.terrain && G.terrain.heightAt ? p.y - G.terrain.heightAt(p.x, p.z) : 'noterrain';
    return JSON.stringify({ ready: window.__ready, agl, p: p.toArray(), dist: d && Math.hypot(p.x - d.lod.centre[0], p.z - d.lod.centre[1]) - d.lod.radius, sameG: G === window.__G, tc: window.__tc, tl: window.__tl, frames: window.__frames, late: window.__hifi.hot.late }); })()`));
  console.log('errors', JSON.stringify(logs.slice(0, 10)));
});
