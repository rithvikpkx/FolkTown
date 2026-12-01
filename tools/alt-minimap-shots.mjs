// Screenshots + timings of the 3D HUD minimap (game/minimap3d.js) at several campus places, radar and big map.
// Usage: tools/hifi/ft-lock.sh node tools/alt-minimap-shots.mjs   (MODE=walk for ?walk=1; ROUND=n tags the files)
// Shots: tools/shots/alt-mm-<round>-<place>-{radar,big}.png (+ a full-frame one per place)
import { mkdirSync, writeFileSync } from 'node:fs';

process.env.DIST = 'packages/saltline/dist';
const walk = process.env.MODE === 'walk';
process.env.PAGE = process.env.PAGE || (walk ? 'index.html?walk=1' : 'index.html?autostart=1');
const { requireDist, sleep, withPage } = await import('./chrome.mjs');
requireDist();
const dir = new URL('shots/', import.meta.url);
mkdirSync(dir, { recursive: true });
const round = process.env.ROUND || '1';
const PLACES = (process.env.PLACES || 'union,mackey,rossade,windsor,third-west').split(',');
const AT = { rossade: [-390, -870, 2.6], union: null, mackey: null, windsor: null, 'third-west': null };

await withPage([], { uncapped: true }, async ({ send, ev, logs }) => {
  for (let i = 0; i < 240 && !(await ev('window.__ready === true')); i++) await sleep(500);
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.bringToFront');
  await sleep(2500);
  const info = await ev('JSON.stringify({ mm: !!window.__minimap, is3d: !!(window.__minimap && window.__minimap.is3d), build: window.__minimapBuild || null })');
  console.log('minimap', info);
  const save = async (name, clip) => {
    const png = await send('Page.captureScreenshot', clip ? { format: 'png', clip: { ...clip, scale: 1 } } : { format: 'png' });
    writeFileSync(new URL(`alt-mm-${round}-${name}.png`, dir), Buffer.from(png.data, 'base64'));
  };
  const rect = () => ev(`(() => { const r = window.__minimap.el.getBoundingClientRect(); return { x: Math.max(0, r.x - 6), y: Math.max(0, r.y - 6), width: r.width + 12, height: r.height + 12 }; })()`);
  for (const place of PLACES) {
    const at = AT[place];
    await ev(`(() => {
      const G = window.__G, p = G.player;
      ${at ? `const L = G.fly ? G.fly.findLanding(${at[0]}, 1e4, ${at[1]}) : { x: ${at[0]}, y: G.terrain.heightAt(${at[0]}, ${at[1]}), z: ${at[1]} };
      if (p.reset && !G.params.walk) p.reset({ pos: p.pos.clone().set(L.x, L.y, L.z), yaw: ${at[2]} }); else { p.pos.set(L.x, L.y, L.z); p.yaw = ${at[2]}; }`
      : `window.__travel(${JSON.stringify(place)});`}
      G.game && G.game.state === 'paused' && G.game.resume();
      p.invulnerable = true;
    })()`);
    await sleep(1800);
    await ev('window.__minimap.setZoom(1); window.__minimap.update(0, true)');
    await sleep(300);
    await save(`${place}-radar`, await rect());
    await save(`${place}-full`);
    await ev('window.__minimap.setZoom(3); window.__minimap.update(0, true)');
    await sleep(300);
    await save(`${place}-radar-wide`, await rect());
    await ev('window.__minimap.setZoom(1); window.__minimap.openBig(true); window.__minimap.update(0, true)');
    await sleep(500);
    await save(`${place}-big`);
    await ev('window.__minimap.big.tilt = true; window.__minimap.update(0, true)');
    await sleep(300);
    await save(`${place}-big-tilt`);
    await ev('window.__minimap.big.tilt = false; window.__minimap.openBig(false)');
    await sleep(200);
  }
  // timing: CPU time of a forced render, and with a readPixels sync (upper bound incl. GPU)
  const t = await ev(`(() => {
    const mm = window.__minimap, gl = mm.renderer.getContext(), px = new Uint8Array(4);
    const time = (sync) => { const a = []; for (let i = 0; i < 40; i++) { const t0 = performance.now(); mm.update(0, true); if (sync) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - t0); } a.sort((x, y) => x - y); return +a[20].toFixed(2); };
    return JSON.stringify({ cpu: time(false), sync: time(true), stats: mm.stats, build: window.__minimapBuild, info: mm.renderer.info.render });
  })()`);
  console.log('timing (median ms per minimap render; rendered at 30 Hz)', t);
  const errs = JSON.parse(await ev('JSON.stringify(window.__errors || [])'));
  console.log(errs.length || logs.length ? 'ERRORS ' + JSON.stringify(errs.concat(logs)).slice(0, 1500) : 'no console errors');
});
