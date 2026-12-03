// Context-tier screenshots of the full hifi map (index.html?walk=1) from a list of camera poses, one page load.
// Usage: node tools/alt-context/shots.mjs [name ...]   (poses: tools/alt-context/poses.json  name -> "x,y,z,tx,ty,tz[,fov]")
// Output: docs/alt/shots/context/<prefix><name>.jpg (PREFIX env, default ''), JPEG q74 at 1440x900 scaled by SCALE (default 0.75).
// Serves packages/saltline/dist (build first). Q='&ctx=0' etc. appends to the page query.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
const poses = JSON.parse(readFileSync('tools/alt-context/poses.json', 'utf8'));
const want = process.argv.slice(2), names = want.length ? want : Object.keys(poses);
const out = 'docs/alt/shots/context/';
mkdirSync(out, { recursive: true });
const split = (p) => { const a = p.split(','); return { cam: a.slice(0, 6).join(','), fov: a[6] || 60 }; };
const first = split(poses[names[0]]);
process.env.PAGE = `index.html?walk=1&cam=${first.cam}&fov=${first.fov}${process.env.Q || ''}`;
await withPage([], { uncapped: false }, async ({ send, ev, logs }) => {
  for (let i = 0; i < 400 && !(await ev('window.__ready === true')); i++) await sleep(250);
  await sleep(3000);
  const scale = +(process.env.SCALE || 0.75), vh = await ev('innerHeight');
  // HIDE='name1,parent/name2': hide scene objects by name (or parent name / name) before the shots (debugging which module draws what)
  if (process.env.HIDE) await ev(`(() => { const H = new Set('${process.env.HIDE}'.split(',')), sc = window.__G?.render?.scene || window.__G?.scene; const f = () => sc?.traverse((o) => { if (H.has(o.name) || H.has((o.parent?.name || '') + '/' + o.name)) o.visible = false; }); f(); setInterval(f, 500); })()`);
  for (const n of names) {
    const p = split(poses[n]);
    // "g+N" for y or ty: N metres above the terrain at that point (G.terrain.heightAt); such poses also move the player (LODs)
    if (p.cam.includes('g')) p.cam = await ev(`(() => { const a = '${p.cam}'.split(','), T = window.__G && window.__G.terrain, h = (x, z) => T ? T.heightAt(+x, +z) : 0;
      const r = (v, x, z) => v.startsWith('g') ? (h(x, z) + +v.slice(1)).toFixed(2) : v; a[1] = r(a[1], a[0], a[2]); a[4] = r(a[4], a[3], a[5]); return a.join(','); })()`), p.rel = true;
    await ev(`window.__setShot && window.__setShot({ cam: '${p.cam}', fov: ${p.fov} })`);
    // street poses: move the walk player under the camera too, so distance LODs (trees, grass, streaming) bucket around the shot, not the spawn
    await ev(`(() => { const c = '${p.cam}'.split(',').map(Number), pl = window.__G && window.__G.player; if (pl && pl.pos && (c[1] < 12 || ${!!p.rel})) { pl.pos.set(c[0], pl.pos.y, c[2]); if (pl.vel) pl.vel.set(0, 0, 0); } })()`);
    await sleep(+(process.env.WAIT || 2500));
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 74, clip: { x: 0, y: 0, width: 1440, height: vh, scale } });
    writeFileSync(`${out}${process.env.PREFIX || ''}${n}.jpg`, Buffer.from(shot.data, 'base64'));
    console.log(n);
  }
  const s = await ev(`(() => { const G = window.__G; let tris = 0, draws = 0, n = 0; const sc = G?.render?.scene || G?.scene; sc?.traverse((o) => { if (o.name === 'ctx_massing' && o.isMesh) { n++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } }); const info = G?.render?.renderer?.info?.render; return JSON.stringify({ ctxMeshes: n, ctxTris: tris, frameTris: info?.triangles, calls: info?.calls, ctx: window.__ctx, late: window.__hifi?.hot?.late && { built: window.__hifi.hot.late.built, ms: window.__hifi.hot.late.ms }, failed: window.__hifi?.hot?.failed, fatal: window.__fatal, errors: window.__errors }); })()`);
  console.log(s, logs.length ? logs : 'no errors');
});
