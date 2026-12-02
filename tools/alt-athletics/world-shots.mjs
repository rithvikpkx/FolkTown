// Team world shots in the full game (built dist): one page load, then __setShot per pose; camera heights are relative to
// the terrain (eye above ground at the camera, target height above ground at the target).
// Usage: node tools/alt-world-shots.mjs [name ...]   (poses: tools/alt-athletics/world-poses.json; env Q=medium, WALK=1, OUT=dir, W/H)
// Writes <OUT>/<name>.jpg (default tools/shots/ath-world/) and prints fps + stats per pose.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
const root = fileURLToPath(new URL('../..', import.meta.url));
const poses = JSON.parse(readFileSync(root + 'tools/alt-athletics/world-poses.json', 'utf8'));
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(poses);
const out = process.env.OUT ? root + process.env.OUT.replace(/\/?$/, '/') : root + 'tools/shots/ath-world/';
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
  if (process.env.NOHUD) await ev(`(() => { // hide HUD / minimap overlays: keep only the biggest canvas and its ancestors
    const cs = [...document.querySelectorAll('canvas')]; const big = cs.sort((a, b) => b.width * b.height - a.width * a.height)[0];
    for (const el of document.body.querySelectorAll('*')) { if (el === big || el.contains(big)) continue; const p = getComputedStyle(el).position;
      if (p === 'fixed' || p === 'absolute' || el.tagName === 'CANVAS') el.style.visibility = 'hidden'; } return 1; })()`);
  console.log('ready', await ev('JSON.stringify({fatal: window.__fatal, errors: (window.__errors||[]).slice(0,5), ms: window.__hifi && window.__hifi.ms})'));
  for (const name of names) {
    const p = poses[name];
    if (!p) { console.error('no pose', name); continue; }
    const cam = await ev(`(() => { const T = window.__G.terrain, h = (x, z) => (T ? T.heightAt(x, z) : 0);
      const c = [${p.x}, h(${p.x}, ${p.z}) + ${p.eye ?? 1.7}, ${p.z}, ${p.tx}, h(${p.tx}, ${p.tz}) + ${p.ty ?? 2}, ${p.tz}];
      window.__setShot({ cam: c.join(','), fov: ${p.fov ?? 70} });
      // hotspot culling runs in G.campusTick against G.camera BEFORE the shot override moves it: pose the camera first
      window.__shotPose = c; const G = window.__G;
      if (!window.__shotTick && G.campusTick) { window.__shotTick = () => { const q = window.__shotPose; if (q) { G.camera.position.set(q[0], q[1], q[2]); G.camera.lookAt(q[3], q[4], q[5]); G.camera.updateMatrixWorld(); } }; G.campusTick.unshift(window.__shotTick); }
      return c.map((v) => v.toFixed(1)).join(','); })()`);
    await sleep(p.wait ?? 6000); // lazy chunks, facades, hotspots, textures
    const f0 = await ev('window.__frames'), t0 = Date.now();
    await sleep(2000);
    const fps = ((await ev('window.__frames')) - f0) / ((Date.now() - t0) / 1000);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    writeFileSync(out + name + '.jpg', Buffer.from(shot.data, 'base64'));
    const st = await ev('(() => { const r = window.__G.renderer.info.render; return JSON.stringify({ calls: r.calls, tris: r.triangles }); })()');
    console.log(name, cam, 'fps', fps.toFixed(1), st);
    if (process.env.PICK) console.log('pick', await ev(`(() => { // PICK="px,py;px,py": nearest mesh under each screen pixel
      const G = window.__G, cam = G.camera; let root = window.__hifi.hot.list[0].group; while (root.parent) root = root.parent;
      cam.fov = ${p.fov ?? 70}; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const W = innerWidth, H = innerHeight, res = [];
      for (const pp of '${process.env.PICK}'.split(';')) { const [px, py] = pp.split(',').map(Number);
        const o = cam.position.clone(), t = cam.position.clone().set((px / W) * 2 - 1, -(py / H) * 2 + 1, 0.5).unproject(cam), d = t.sub(o).normalize();
        let best = null;
        const M = cam.matrixWorld.clone(), lo = o.clone(), ld = d.clone(), a = o.clone(), b = o.clone(), c = o.clone();
        const test = (obj, mw, geo) => { if (!geo.boundingSphere) geo.computeBoundingSphere(); M.copy(mw).invert(); lo.copy(o).applyMatrix4(M);
          ld.copy(o).add(d).applyMatrix4(M).sub(lo); const sc = ld.length(); ld.normalize(); const bs = geo.boundingSphere;
          const oc = lo.clone().sub(bs.center), bb = oc.dot(ld), cc = oc.lengthSq() - bs.radius * bs.radius; if (bb * bb - cc < 0) return;
          const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count;
          for (let i = 0; i < n; i += 3) { const i0 = I ? I.getX(i) : i, i1 = I ? I.getX(i + 1) : i + 1, i2 = I ? I.getX(i + 2) : i + 2;
            a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1).sub(a); c.fromBufferAttribute(P, i2).sub(a);
            const p = ld.clone().cross(c), det = b.dot(p); if (Math.abs(det) < 1e-9) continue; const tv = lo.clone().sub(a), u = tv.dot(p) / det; if (u < 0 || u > 1) continue;
            const q = tv.cross(b), v = ld.dot(q) / det; if (v < 0 || u + v > 1) continue; const tt = c.dot(q) / det / sc; if (tt > 0.3 && (!best || tt < best.t)) best = { t: tt, obj }; } };
        root.traverseVisible((m) => { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return;
          if (m.isInstancedMesh) { const im = m.matrixWorld.clone(), mi = m.matrixWorld.clone(); for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, mi); test(m, im.copy(m.matrixWorld).multiply(mi), m.geometry); } }
          else test(m, m.matrixWorld, m.geometry); });
        if (best) { const chain = []; let x = best.obj; while (x && chain.length < 6) { chain.push(x.name || x.type); x = x.parent; }
          const mat = [].concat(best.obj.material)[0]; const hp = o.clone().addScaledVector(d, best.t); res.push({ px, py, dist: +best.t.toFixed(1), hit: [hp.x, hp.y, hp.z].map((v) => +v.toFixed(1)), chain, mat: mat && (mat.name || mat.type), col: mat && mat.color && mat.color.getHexString(), map: !!(mat && mat.map) }); }
        else res.push({ px, py, none: 1 }); }
      return JSON.stringify(res); })()`));
    if (process.env.DIAG) console.log('diag', await ev(`(() => { const h = window.__hifi && window.__hifi.hot; if (!h) return 'no hot';
      return JSON.stringify({ names: h.names.length, failed: h.failed, ticks: (window.__G.campusTick || []).length, pick: h.list.filter((l) => /${process.env.DIAG}/.test(l.name)).map((l) => ({ n: l.name, vis: l.group.visible, par: !!l.group.parent, c: [l.centre.x | 0, l.centre.z | 0], r: l.radius | 0, base: l.base, top: l.top, pv: l.proxy && l.proxy.visible, tris: l.stats && l.stats.tris, far: l.stats && l.stats.trisFar })) }); })()`));
  }
  console.log('logs', JSON.stringify(logs.slice(0, 10)));
});
