// Team world shots in the full game (built dist): one page load, then __setShot per pose; camera heights are relative to
// the terrain (eye above ground at the camera, target height above ground at the target).
// Usage: node tools/alt-world-shots.mjs [name ...]   (poses: tools/alt-world-poses.json; env Q=medium, WALK=1, OUT=dir, W/H)
// Writes <OUT>/<name>.jpg (default tools/shots/world-acad/) and prints fps + stats per pose.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
const root = fileURLToPath(new URL('../..', import.meta.url));
const poses = JSON.parse(readFileSync(root + '' + (process.env.POSES || 'tools/alt-world-poses.json'), 'utf8'));
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(poses);
const out = process.env.OUT ? root + process.env.OUT.replace(/\/?$/, '/') : root + 'tools/shots/world-acad/';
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
  console.log('hot', await ev(`JSON.stringify((() => { const h = window.__hifi && window.__hifi.hot; if (!h) return null; return { names: h.names, failed: h.failed, list: h.list.filter((l) => /${process.env.HOTRE || 'arms|potr|bhee|msee|phys|dsai|frny|hamp|wang|me$'}/.test(l.name)).map((l) => ({ n: l.name, c: l.centre, r: l.radius, top: l.top, base: l.base, vis: l.group.visible, y: l.group.position.y, tri: (() => { const t = { near: 0, far: 0, inst: 0 }; l.group.traverse((o) => { if (!o.isMesh || !o.geometry) return; let far = false; for (let p = o; p; p = p.parent) if (/far/i.test(p.name || '')) far = true; const g = o.geometry, n = (g.index ? g.index.count : (g.attributes.position?.count || 0)) / 3; if (o.isInstancedMesh) t.inst += n * o.count; else t[far ? 'far' : 'near'] += n; }); return t; })() })) }; })())`));
  console.log('ready', await ev('JSON.stringify({fatal: window.__fatal, errors: (window.__errors||[]).slice(0,5), ms: window.__hifi && window.__hifi.ms})'));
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
    if (process.env.DBG) console.log('dbg', await ev(`(() => { const l = window.__hifi.hot.list.find((q) => q.name === '${process.env.DBG}'); const g = l.group; const out = { vis: g.visible, inScene: !!g.parent, kids: g.children.map((c) => [c.name || c.type, c.visible, c.children.length]) }; const cam = window.__G.camera; out.cam = [cam.position.x, cam.position.y, cam.position.z].map((v) => +v.toFixed(1)); out.same = window.__G.camera === cam; let n = 0, vn = 0; g.traverse((o) => { if (o.isMesh) { n++; let v = true; for (let q = o; q; q = q.parent) if (!q.visible) v = false; if (v) vn++; } }); out.meshes = [n, vn]; return JSON.stringify(out); })()`));
    const st = await ev('(() => { const r = window.__G.renderer.info.render; return JSON.stringify({ calls: r.calls, tris: r.triangles }); })()');
    console.log(name, cam, 'fps', fps.toFixed(1), st);
  }
  console.log('logs', JSON.stringify(logs.slice(0, 10)));
});
