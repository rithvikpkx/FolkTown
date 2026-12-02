// Debug: for each pose, capture variants with objects hidden by name. Usage: node tools/alt-context/toggle.mjs pose[,pose] name1 name2 ...
// Each name hides every object with that exact name (or path prefix "parent>child") for that variant; variant "none" hides nothing.
process.env.DIST ??= 'packages/saltline/dist';
import { readFileSync, writeFileSync } from 'node:fs';
const { sleep, withPage } = await import('../chrome.mjs');
const poses = JSON.parse(readFileSync('tools/alt-context/poses.json', 'utf8'));
const names = process.argv[2].split(','), vars = ['none', ...process.argv.slice(3)];
const first = poses[names[0]].split(',');
process.env.PAGE = `index.html?walk=1&cam=${first.slice(0, 6).join(',').replace(/g\+[0-9.]+/g, '3')}&fov=70`;
await withPage([], { uncapped: false }, async ({ send, ev }) => {
  for (let i = 0; i < 400 && !(await ev('window.__ready === true')); i++) await sleep(250);
  await sleep(3000);
  const vh = await ev('innerHeight');
  for (const n of names) {
    const a = poses[n].split(','), fov = a[6] || 60;
    const cam = await ev(`(() => { const a = '${a.slice(0, 6).join(',')}'.split(','), T = window.__G.terrain, h = (x, z) => T.heightAt(+x, +z);
      const r = (v, x, z) => v.startsWith('g') ? (h(x, z) + +v.slice(1)).toFixed(2) : v; a[1] = r(a[1], a[0], a[2]); a[4] = r(a[4], a[3], a[5]); return a.join(','); })()`);
    await ev(`window.__setShot({ cam: '${cam}', fov: ${fov} })`);
    await ev(`(() => { const c = '${cam}'.split(',').map(Number), pl = window.__G.player; pl.pos.set(c[0], pl.pos.y, c[2]); if (pl.vel) pl.vel.set(0, 0, 0); })()`);
    await sleep(9000);
    for (const v of vars) {
      const info = await ev(`(() => { const sc = window.__G.render?.scene || window.__G.scene; window.__hid = window.__hid || []; for (const o of window.__hid) o.visible = true; window.__hid = []; const want = '${v}'; let k = 0;
        if (want !== 'none') sc.traverse((o) => { const [p, c] = want.includes('>') ? want.split('>') : [null, want]; if (o.name === c && (!p || (o.parent && o.parent.name === p)) && o.visible) { o.visible = false; window.__hid.push(o); k++; } });
        return k; })()`);
      // keep hidden across the renderer's own visibility updates for a moment
      await sleep(700);
      await ev(`(() => { for (const o of window.__hid) o.visible = false; })()`);
      await sleep(200);
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70, clip: { x: 0, y: 0, width: 1440, height: vh, scale: 0.5 } });
      const f = `docs/alt/shots/context/wip-tg-${n}-${v.replace(/[^a-z0-9_-]/gi, '_')}.jpg`;
      writeFileSync(f, Buffer.from(shot.data, 'base64'));
      console.log(f, 'hid', info);
    }
  }
});
