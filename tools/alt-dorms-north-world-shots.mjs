// dorms-north copy of tools/alt-world-shots.mjs (poses: tools/alt-dorms-north-world-poses.json). Team world shots in the full game (built dist): one page load, then __setShot per pose; camera heights are relative to
// the terrain (eye above ground at the camera, target height above ground at the target).
// Usage: node tools/alt-world-shots.mjs [name ...]   (poses: tools/alt-world-poses.json; env Q=medium, WALK=1, OUT=dir, W/H)
// Writes <OUT>/<name>.jpg (default tools/shots/world/) and prints fps + stats per pose.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('./chrome.mjs');
const root = fileURLToPath(new URL('..', import.meta.url));
const poses = JSON.parse(readFileSync(root + 'tools/alt-dorms-north-world-poses.json', 'utf8'));
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(poses);
const out = process.env.OUT ? root + process.env.OUT.replace(/\/?$/, '/') : root + 'tools/shots/dn-world/';
mkdirSync(out, { recursive: true });
const first = poses[names[0]];
const W = +(process.env.W || 1280), H = +(process.env.H || 720);
const walk = process.env.WALK !== '0';
process.env.PAGE = `index.html?${walk ? 'walk=1&' : 'autostart=1&'}q=${process.env.Q || 'medium'}&noaudio=1&cam=${first.x},${first.eye ?? 1.7},${first.z},${first.tx},${first.ty ?? 2},${first.tz}${process.env.EXTRA || ''}`;
await withPage([], { uncapped: false }, async ({ send, ev, logs }) => {
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const t0 = Date.now();
  for (let i = 0; i < 480; i++) { try { if (await ev('window.__ready === true')) break; } catch (e) { console.log('busy', ((Date.now() - t0) / 1000).toFixed(0) + 's'); } await sleep(250); }
  console.log('ready after', ((Date.now() - t0) / 1000).toFixed(1), 's');
  await sleep(3000);
  console.log('ready', await ev('JSON.stringify({fatal: window.__fatal, errors: (window.__errors||[]).slice(0,5), ms: window.__hifi && window.__hifi.ms, roads: window.__hifi && window.__hifi.roads && window.__hifi.roads.stats})'));
  for (const name of names) {
    const p = poses[name];
    if (!p) { console.error('no pose', name); continue; }
    const cam = await ev(`(() => { const T = window.__G.terrain, h = (x, z) => (T ? T.heightAt(x, z) : 0);
      const c = [${p.x}, h(${p.x}, ${p.z}) + ${p.eye ?? 1.7}, ${p.z}, ${p.tx}, h(${p.tx}, ${p.tz}) + ${p.ty ?? 2}, ${p.tz}];
      window.__setShot({ cam: c.join(','), fov: ${p.fov ?? 70} }); return c.map((v) => v.toFixed(1)).join(','); })()`);
    await sleep(p.wait ?? 6000); // lazy chunks, facades, hotspots, textures
    const f0 = await ev('window.__frames'), t0 = Date.now();
    await sleep(2000);
    const fps = ((await ev('window.__frames')) - f0) / ((Date.now() - t0) / 1000);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    writeFileSync(out + name + '.jpg', Buffer.from(shot.data, 'base64'));
    const st = await ev('(() => { const r = window.__G.renderer.info.render; return JSON.stringify({ calls: r.calls, tris: r.triangles }); })()');
    console.log(name, cam, 'fps', fps.toFixed(1), st);
  }
  // hotspot stats (tris near / far) for the team's modules, as reported by each module's build()
  console.log('hotstats', await ev(`JSON.stringify(((window.__hifi && window.__hifi.hot && window.__hifi.hot.list) || []).filter((l) => /union|hilltop|hawkins|wiley|owen|cary|ford|tark|windsor|village|dn-cover/.test(l.name)).map((l) => [l.name, l.stats && Object.fromEntries(Object.entries(l.stats).filter(([k, v]) => typeof v === 'number'))]))`));
  console.log('logs', JSON.stringify(logs.slice(0, 10)));
});
