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
  await ev(`(() => { const T = window.__G.terrain, h = (x, z) => T.heightAt(x, z);
    window.__setShot({ cam: [${p.x}, h(${p.x}, ${p.z}) + ${p.eye ?? 1.7}, ${p.z}, ${p.tx}, h(${p.tx}, ${p.tz}) + ${p.ty ?? 2}, ${p.tz}].join(','), fov: 70 }); })()`);
  if (process.env.FORCE === '1') await ev(`Promise.all(window.__hifi.hot.late.pending.map((n) => window.__hifi.hot.buildDeferred(n))).then(() => 1)`);
  for (let i = 0; i < 4; i++) { await sleep(3000); console.log('t+' + 3 * (i + 1) + 's', await st()); }
  console.log('errors', JSON.stringify(logs.slice(0, 10)));
});
