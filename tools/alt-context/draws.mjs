// Draw-call breakdown at one pose: wraps onBeforeRender/onBeforeShadow of every mesh for a few frames and groups the
// draws by scene path (three levels), with triangle counts. Usage: node tools/alt-context/draws.mjs <pose>  (Q='&far=0' etc.)
import { readFileSync } from 'node:fs';
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
const poses = JSON.parse(readFileSync('tools/alt-context/poses.json', 'utf8'));
const a = poses[process.argv[2]].split(','), cam = a.slice(0, 6).join(','), fov = a[6] || 60;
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
  await ev(`(() => {
    const G = window.__G, sc = G.render?.scene || G.scene; window.__dc = { by: {}, frames: 0 };
    const walk = (o, path) => {
      if (o.isMesh || o.isPoints || o.isLine) {
        const k = path, br = o.onBeforeRender, bs = o.onBeforeShadow;
        const tri = () => { const g = o.geometry; return (g.index ? g.index.count : g.attributes.position?.count || 0) / 3 * (o.isInstancedMesh ? o.count : 1); };
        const e = () => window.__dc.by[k] || (window.__dc.by[k] = { draws: 0, tris: 0, shadow: 0 });
        o.onBeforeRender = function (...a) { const x = e(); x.draws++; x.tris += tri(); return br.apply(this, a); };
        if (bs) o.onBeforeShadow = function (...a) { e().shadow++; return bs.apply(this, a); };
      }
      for (const c of o.children) walk(c, path.split('/').length < 3 ? path + '/' + (c.name || c.type) : path);
    };
    for (const c of sc.children) walk(c, c.name || c.type);
    const f = () => { window.__dc.frames++; requestAnimationFrame(f); }; requestAnimationFrame(f);
  })()`);
  await sleep(3000);
  const out = await ev(`(() => {
    const D = window.__dc, F = Math.max(1, D.frames), info = window.__G.render?.renderer?.info?.render; let t = 0, ts = 0, tt = 0;
    const rows = Object.entries(D.by).map(([k, v]) => { t += v.draws / F; ts += v.shadow / F; tt += v.tris / F; return [k, v]; }).sort((a, b) => b[1].draws - a[1].draws).slice(0, 45)
      .map(([k, v]) => (v.draws / F).toFixed(0).padStart(5) + ' sh ' + (v.shadow / F).toFixed(0).padStart(4) + ' tris ' + Math.round(v.tris / F / 1000) + 'k  ' + k);
    return 'main draws ' + t.toFixed(0) + ' shadow draws ' + ts.toFixed(0) + ' tris ' + Math.round(tt / 1000) + 'k  info.calls ' + info?.calls + ' info.tris ' + info?.triangles + '\\n' + rows.join('\\n');
  })()`);
  console.log(out);
});
