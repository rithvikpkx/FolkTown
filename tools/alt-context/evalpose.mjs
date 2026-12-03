// Evaluate EVAL (a JS expression) in the page at a pose, after load. Usage: EVAL='...' node tools/alt-context/evalpose.mjs <pose>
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
  const out = await ev(process.env.EVAL);
  console.log(typeof out === 'string' ? out : JSON.stringify(out));
});
