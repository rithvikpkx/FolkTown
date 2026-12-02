// Team world perf probe (built dist): page-ready time, per-stage build ms, slowest hotspot builds, then uncapped fps +
// draw calls + triangles at a set of poses (tools/alt-world-poses.json). Usage:
//   node tools/alt-world-perf.mjs [pose ...]     env: WALK=0 (shooter page), Q=medium, EXTRA='&foo=1', OUT=file.json
// Prints one JSON line per pose and a summary; writes OUT (default tools/shots/world/perf.json).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('./chrome.mjs');
const root = fileURLToPath(new URL('..', import.meta.url));
const poses = JSON.parse(readFileSync(root + 'tools/alt-world-poses.json', 'utf8'));
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['union', 'mall', 'state-grant-up', 'northwestern', 'hill', 'aerial-core', 'aerial', 'harrison-roundabout'];
const out = root + (process.env.OUT || 'tools/shots/world/perf.json');
mkdirSync(dirname(out), { recursive: true });
const walk = process.env.WALK !== '0';
const first = poses[names[0]];
process.env.PAGE = `index.html?${walk ? 'walk=1&' : 'autostart=1&'}q=${process.env.Q || 'medium'}&noaudio=1&cam=${first.x},${first.eye ?? 1.7},${first.z},${first.tx},${first.ty ?? 2},${first.tz}${process.env.EXTRA || ''}`;
const res = { page: process.env.PAGE, poses: {} };
await withPage([], { uncapped: true }, async ({ send, ev, logs }) => {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  let readyAt = null;
  for (let i = 0; i < 720; i++) {
    try { const r = await ev('window.__ready === true ? performance.now() : 0'); if (r) { readyAt = r; break; } } catch {}
    await sleep(250);
  }
  res.readyMs = readyAt && Math.round(readyAt);
  await sleep(4000);
  const info = JSON.parse(await ev(`JSON.stringify((() => { const h = window.__hifi || {}, hot = h.hot || {}; const m = hot.ms || {};
    return { ms: h.ms, deferred: h.deferred && h.deferred.ms, hotTotal: hot.totalMs, hotSlow: Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 12),
      boot: window.__bootT, warm: h.warm, probes: h.probes, stream: h.stream && h.stream.stats, late: hot.late,
      nav: (() => { const e = performance.getEntriesByType('navigation')[0]; return e && { resp: Math.round(e.responseEnd), dcl: Math.round(e.domContentLoadedEventEnd), load: Math.round(e.loadEventEnd) }; })(),
      res: performance.getEntriesByType('resource').sort((a, b) => b.duration - a.duration).slice(0, 8).map((e) => [e.name.replace(/^.*\\//, '').slice(0, 40), Math.round(e.startTime), Math.round(e.duration), Math.round((e.encodedBodySize || 0) / 1024)]),
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, errors: (window.__errors || []).slice(0, 5) }; })())`));
  Object.assign(res, info);
  console.log('ready', res.readyMs, 'ms', JSON.stringify(info));
  for (const name of names) {
    const p = poses[name];
    if (!p) { console.error('no pose', name); continue; }
    await ev(`(() => { const T = window.__G.terrain, h = (x, z) => (T ? T.heightAt(x, z) : 0);
      const c = [${p.x}, h(${p.x}, ${p.z}) + ${p.eye ?? 1.7}, ${p.z}, ${p.tx}, h(${p.tx}, ${p.tz}) + ${p.ty ?? 2}, ${p.tz}];
      window.__setShot({ cam: c.join(','), fov: ${p.fov ?? 70} }); })()`);
    await sleep(p.wait ?? 6000);
    const f0 = await ev('window.__frames'), t0 = Date.now();
    await sleep(3000);
    const fps = ((await ev('window.__frames')) - f0) / ((Date.now() - t0) / 1000);
    const st = JSON.parse(await ev('(() => { const r = window.__G.renderer.info; return JSON.stringify({ calls: r.render.calls, tris: r.render.triangles, geos: r.memory.geometries, texs: r.memory.textures, late: ((window.__hifi || {}).hot || {}).late, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }); })()'));
    res.poses[name] = { fps: +fps.toFixed(1), ...st };
    console.log(name, JSON.stringify(res.poses[name]));
  }
  res.logs = logs.slice(0, 10);
});
writeFileSync(out, JSON.stringify(res, null, 1));
console.log('wrote', out);
