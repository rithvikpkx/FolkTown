// Team world shots in the full game (built dist): one page load, then __setShot per pose; camera heights are relative to
// the terrain (eye above ground at the camera, target height above ground at the target).
// Usage: node tools/alt-dorms-sw/world-shots.mjs [name ...]  (copy of tools/alt-world-shots.mjs; a pose's `at` fast-travels there first; poses: POSES or tools/alt-dorms-sw/world-poses.json; env Q=medium, WALK=1, OUT=dir, W/H)
// Writes <OUT>/<name>.jpg (default tools/shots/world/) and prints fps + stats per pose.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
const root = fileURLToPath(new URL('../..', import.meta.url));
const poses = JSON.parse(readFileSync(root + (process.env.POSES || 'tools/alt-dorms-sw/world-poses.json'), 'utf8')); // POSES=<repo-relative json> for another pose set
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(poses);
const out = process.env.OUT ? root + process.env.OUT.replace(/\/?$/, '/') : root + 'tools/shots/world/';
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
    if (p.at) { await ev(`window.__travel && window.__travel('${p.at}', true)`); await sleep(1500); }
    const cam = await ev(`(() => { const T = window.__G.terrain, h = (x, z) => (T ? T.heightAt(x, z) : 0);
      const c = [${p.x}, h(${p.x}, ${p.z}) + ${p.eye ?? 1.7}, ${p.z}, ${p.tx}, h(${p.tx}, ${p.tz}) + ${p.ty ?? 2}, ${p.tz}];
      if (${!!p.level}) c[4] = c[1]; // level: look horizontally, as a player walking up the street does
      const P = window.__G.player; // the minimap follows the player: stand it under the shot camera, facing the target
      if (P && P.pos) { P.pos.set(c[0], c[1] - ${p.eye ?? 1.7}, c[2]); if (P.vel && P.vel.set) P.vel.set(0, 0, 0); P.yaw = Math.atan2(-(c[3] - c[0]), -(c[5] - c[2])); }
      window.__setShot({ cam: c.join(','), fov: ${p.fov ?? 70} }); return c.map((v) => v.toFixed(1)).join(','); })()`);
    await sleep(p.wait ?? 6000); // lazy chunks, facades, hotspots, textures
    if (process.env.JS || p.js) { console.log('js', await ev(`(() => { try { return String((() => { ${process.env.JS || p.js} })()); } catch (e) { return 'ERR ' + e.message; } })()`)); await sleep(1500); }
    if (process.env.JS2) console.log('js2', await ev(`(() => { try { return String((() => { ${process.env.JS2} })()); } catch (e) { return 'ERR ' + e.message; } })()`));
    const f0 = await ev('window.__frames'), t0 = Date.now();
    await sleep(2000);
    const fps = ((await ev('window.__frames')) - f0) / ((Date.now() - t0) / 1000);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    writeFileSync(out + name + '.jpg', Buffer.from(shot.data, 'base64'));
    const st = await ev('(() => { const r = window.__G.renderer.info.render; return JSON.stringify({ calls: r.calls, tris: r.triangles }); })()');
    console.log(name, cam, 'fps', fps.toFixed(1), st);
  }
  console.log('logs', JSON.stringify(logs.slice(0, 10)));
});
