// Which scene object is under a screen point at a pose: raycasts from the shot camera through NDC points and prints the
// hit object's scene path, material and distance. Usage: node tools/alt-context/pick.mjs <pose> x,y [x,y ...]  (NDC, -1..1)
import { readFileSync } from 'node:fs';
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
const poses = JSON.parse(readFileSync('tools/alt-context/poses.json', 'utf8'));
const a = poses[process.argv[2]].split(','), cam = a.slice(0, 6).join(','), fov = a[6] || 60;
const pts = process.argv.slice(3);
process.env.PAGE = `index.html?walk=1&cam=${cam.replace(/g\+?/g, '')}&fov=${fov}${process.env.Q || ''}`;
await withPage([], { uncapped: false }, async ({ ev }) => {
  for (let i = 0; i < 400 && !(await ev('window.__ready === true')); i++) await sleep(250);
  await sleep(3000);
  if (cam.includes('g')) {
    const c = await ev(`(() => { const a = '${cam}'.split(','), T = window.__G.terrain, h = (x, z) => T ? T.heightAt(+x, +z) : 0;
      const r = (v, x, z) => v.startsWith('g') ? (h(x, z) + +v.slice(1)).toFixed(2) : v; a[1] = r(a[1], a[0], a[2]); a[4] = r(a[4], a[3], a[5]); return a.join(','); })()`);
    await ev(`window.__setShot({ cam: '${c}', fov: ${fov} })`);
    await ev(`(() => { const c = '${c}'.split(',').map(Number), pl = window.__G.player; if (pl && pl.pos) pl.pos.set(c[0], pl.pos.y, c[2]); })()`);
  }
  await sleep(4000);
  const out = await ev(`(() => {
    const G = window.__G, sc = G.render?.scene || G.scene, cam = G.render?.camera || G.camera;
    const P = sc.position.constructor, V2 = (x, y) => ({ x, y });
    // find a Raycaster constructor: three exposes none globally, so build one from the scene's classes if available
    const RC = window.__THREE?.Raycaster;
    const path = o => { const p = []; for (let q = o; q && q !== sc; q = q.parent) p.unshift(q.name || q.type); return p.join('/'); };
    const res = [];
    const pts = ${JSON.stringify(pts)};
    cam.updateMatrixWorld();
    for (const s of pts) {
      const [x, y] = s.split(',').map(Number);
      const o = new P().setFromMatrixPosition(cam.matrixWorld), d = new P(x, y, 0.5).unproject(cam).sub(o).normalize();
      const hits = [];
      sc.traverseVisible(m => {
        if (!m.isMesh || !m.geometry?.attributes?.position) return;
        const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
        if (!m.isInstancedMesh) { const bs = g.boundingSphere, c = bs.center.clone().applyMatrix4(m.matrixWorld), r = bs.radius * m.matrixWorld.getMaxScaleOnAxis() + 2;
          const oc = c.clone().sub(o), tc = oc.dot(d); if (oc.lengthSq() - tc * tc > r * r || tc < -r) return; }
        const inv = m.matrixWorld.clone().invert(), lo = o.clone().applyMatrix4(inv), ld = d.clone().transformDirection(inv);
        const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count;
        const insts = m.isInstancedMesh ? m.count : 1, M = m.matrixWorld.clone().constructor, im = new M();
        if (n * insts > 3e6) return;
        const A = new P(), B = new P(), C = new P(), e1 = new P(), e2 = new P(), pv = new P(), tv = new P(), qv = new P();
        for (let k = 0; k < insts; k++) {
          let ro = lo, rd = ld;
          if (m.isInstancedMesh) { m.getMatrixAt(k, im); const ii = im.clone().invert(); ro = lo.clone().applyMatrix4(ii); rd = ld.clone().transformDirection(ii); }
          for (let t = 0; t < n; t += 3) {
            const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
            A.fromBufferAttribute(pos, i0); B.fromBufferAttribute(pos, i1); C.fromBufferAttribute(pos, i2);
            e1.subVectors(B, A); e2.subVectors(C, A); pv.crossVectors(rd, e2); const det = e1.dot(pv); if (Math.abs(det) < 1e-9) continue;
            tv.subVectors(ro, A); const u = tv.dot(pv) / det; if (u < 0 || u > 1) continue;
            qv.crossVectors(tv, e1); const v = rd.dot(qv) / det; if (v < 0 || u + v > 1) continue;
            const tt = e2.dot(qv) / det; if (tt <= 0) continue;
            const wp = ro.clone().addScaledVector(rd, tt); if (m.isInstancedMesh) wp.applyMatrix4(im); wp.applyMatrix4(m.matrixWorld);
            hits.push({ d: wp.distanceTo(o), p: path(m), mat: (m.material?.name || m.material?.type) + (m.isInstancedMesh ? ' inst' + k : ''), at: [wp.x, wp.y, wp.z].map(v => v.toFixed(1)).join(',') });
            break;
          }
        }
      });
      hits.sort((a, b) => a.d - b.d);
      res.push(s + ':\\n' + hits.slice(0, 6).map(h => '   ' + h.d.toFixed(1) + 'm ' + h.p + ' [' + h.mat + '] @' + h.at).join('\\n'));
    }
    return res.join('\\n');
  })()`);
  console.log(out);
});
