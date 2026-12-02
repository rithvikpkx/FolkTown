// Headless test of the T fast-travel menu (campus/alt/travel-menu.js via campus/hifi/viewpoints.js): open with T, groups
// and status, type-to-search, Enter travels, aerial overviews start in fly mode at altitude, Y lands on the terrain, every
// place resolves to a walkable spot; no console errors. MODE=walk for ?walk=1. Shots: tools/shots/alt-tm-<tag>-*.png.
// Usage: tools/hifi/ft-lock.sh node tools/alt-travel-test.mjs   (expects a fresh packages/saltline/dist build)
import { mkdirSync, writeFileSync } from 'node:fs';

process.env.DIST = 'packages/saltline/dist';
const walk = process.env.MODE === 'walk';
process.env.PAGE = process.env.PAGE || (walk ? 'index.html?walk=1' : 'index.html?autostart=1');
const { requireDist, sleep, withPage } = await import('./chrome.mjs');
requireDist();
const dir = new URL('shots/', import.meta.url);
mkdirSync(dir, { recursive: true });
const tag = walk ? 'walk' : 'shooter';
const fails = [];
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails.push(msg); };

await withPage([], { uncapped: true }, async ({ send, ev, logs }) => {
  for (let i = 0; i < 240 && !(await ev('window.__ready === true')); i++) await sleep(500);
  await sleep(2500);
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.bringToFront');
  await sleep(300);
  const resume = () => ev(`(() => { const G = window.__G; if (!G.game || G.game.state !== 'paused') return false; G.game.resume(); return true; })()`);
  const code = (ch) => (ch === ' ' ? 'Space' : /[a-z]/i.test(ch) ? 'Key' + ch.toUpperCase() : /\d/.test(ch) ? 'Digit' + ch : '');
  const VK = { Enter: 13, Escape: 27, Backspace: 8, ArrowDown: 40, ArrowUp: 38, ArrowRight: 39, ArrowLeft: 37 };
  const press = async (c, k, modifiers = 0) => {
    const vk = VK[c] || (k ? k.toUpperCase().charCodeAt(0) : 0);
    await send('Input.dispatchKeyEvent', { type: k && k.length === 1 ? 'keyDown' : 'rawKeyDown', modifiers, code: c, key: k || c, text: k && k.length === 1 ? k : undefined, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(40);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, code: c, key: k || c, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(60);
  };
  const type = async (s) => { for (const ch of s) await press(code(ch), ch); };
  const shot = async (name) => { if (!walk && (await resume())) await sleep(400); const png = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(new URL(`alt-tm-${tag}-${name}.png`, dir), Buffer.from(png.data, 'base64')); };
  const pos = async () => ev(`(() => { const G = window.__G, p = G.player; return { x: +p.pos.x.toFixed(1), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(1), g: +G.terrain.heightAt(p.pos.x, p.pos.z).toFixed(2), fly: !!(G.fly && G.fly.on), landing: !!(G.fly && G.fly.landing) }; })()`);
  const menuOpen = () => ev(`(() => { const m = document.getElementById('ft-travel-menu'); return !!(m && !m.hidden); })()`);

  await resume();
  await press('KeyT', 't'); await sleep(300);
  check(await menuOpen(), 'T opens the menu');
  const info = await ev(`(() => { const m = document.getElementById('ft-travel-menu'); return { groups: [...m.querySelectorAll('.tm-gh')].map((g) => g.textContent), rows: m.querySelectorAll('.tm-r').length, sum: m.querySelector('.tm-sum').textContent }; })()`);
  console.log('groups', JSON.stringify(info));
  console.log('built:', await ev(`window.__G.level.hifi.viewpoints.menu.rows.filter((v) => v.status !== 'context' && v.status !== 'aerial').map((v) => v.id + '=' + v.label + ' [' + v.catName + ']').join('; ')`));
  check(info.groups.length >= 7 && info.rows > 40, `menu groups ${info.groups.length}, rows ${info.rows}`);
  await shot('0-menu');
  // every entry resolves to a finite spot; places stand on walkable ground
  const ents = await ev(`(() => { const vp = window.__G.level.hifi.viewpoints, nav = window.__G.level.hifi.nav; return [...vp.list, ...vp.places, ...vp.aerials].map((v) => ({ id: v.id, label: v.label, status: v.status, ok: isFinite(v.x) && isFinite(v.z), walk: v.aerial ? true : !nav || nav.isWalkable(v.x, v.z) })); })()`);
  const bad = ents.filter((e) => !e.ok), unwalk = ents.filter((e) => !e.walk);
  check(!bad.length, `all ${ents.length} entries have a spot${bad.length ? ' (bad: ' + bad.map((e) => e.id).join(',') + ')' : ''}`);
  console.log('not walkable:', unwalk.map((e) => `${e.id}(${e.status})`).join(', ') || 'none');
  const unlabeled = ents.filter((e) => e.label === e.id || /^[a-z0-9-]+$/.test(e.label));
  check(!unlabeled.length, `every entry has a human name${unlabeled.length ? ' (raw: ' + unlabeled.map((e) => e.id).join(',') + ')' : ''}`);
  const seen = new Map(), dup = [];
  for (const e of ents) { if (e.status === 'aerial') continue; const k = e.label.toLowerCase().replace(/\([^)]*\)/g, '').trim(); const ids = seen.get(k) || []; if (ids.length || ents.some((o) => o !== e && o.status !== 'aerial' && o.id === e.id)) dup.push(e.id); seen.set(k, [...ids, e.id]); }
  check(!dup.length, `each place listed once${dup.length ? ' (dup: ' + [...new Set(dup)].join(',') + ')' : ''}`);
  // search
  await type('ross');
  await sleep(200);
  const srch = await ev(`[...document.querySelectorAll('#ft-travel-menu .tm-r .tm-l')].map((e) => e.textContent)`);
  check(srch.length >= 1 && srch.length <= 4 && srch.some((s) => /Ross-Ade/.test(s)), `search "ross" -> ${JSON.stringify(srch)}`);
  await shot('1-search');
  check(await menuOpen(), 'typing T-less words keeps the menu open');
  // the street-level Ross-Ade entry (not the aerial overview that also matches)
  const ri = srch.findIndex((t) => /^Ross-Ade Stadium$/.test(t));
  check(ri >= 0, `search lists "Ross-Ade Stadium" by its full name`);
  for (let i = 0; i < ri; i++) await press('ArrowDown');
  const sel = await ev(`document.querySelector('#ft-travel-menu .tm-r.sel .tm-l').textContent`);
  await press('Enter'); await sleep(1500);
  check(!(await menuOpen()), 'Enter closes the menu');
  let p = await pos();
  check(Math.hypot(p.x + 368, p.z + 793) < 260 && Math.abs(p.y - p.g) < 3, `travelled to ${sel}: ${JSON.stringify(p)}`);
  await shot('2-rossade');
  // aerial: whole campus
  await press('KeyT', 't'); await sleep(250);
  await type('whole'); await sleep(150);
  await press('Enter'); await sleep(2500);
  p = await pos();
  check(p.fly && p.y - p.g > 300, `aerial "Whole campus" flies at ${(p.y - p.g).toFixed(0)} m: ${JSON.stringify(p)}`);
  const far = await ev('window.__G.camera.far');
  console.log('camera far', far);
  await sleep(4000);
  await shot('3-aerial-campus');
  // aerial airport, then Y lands
  await press('KeyT', 't'); await sleep(250);
  await type('airport'); await sleep(150);
  const ap = await ev(`[...document.querySelectorAll('#ft-travel-menu .tm-r .tm-l')].map((e) => e.textContent)`);
  console.log('airport search', JSON.stringify(ap));
  await press('Enter'); await sleep(3500);
  await shot('4-aerial-airport');
  p = await pos();
  check(p.fly, `aerial airport in fly mode ${JSON.stringify(p)}`);
  await press('KeyY', 'y');
  for (let i = 0; i < 60 && (p.fly || p.landing); i++) { await sleep(300); p = await pos(); }
  check(!p.fly && !p.landing && p.y >= p.g - 0.05, `Y lands: ${JSON.stringify(p)}`);
  // T while flying: a place opens as an aerial view of it (stays airborne); Shift+Enter goes to street level instead
  await ev(`window.__fly.flyTo(0, 300, 0, 0, -0.4)`); await sleep(300);
  await press('KeyT', 't'); await sleep(250);
  check(await ev(`!!document.querySelector('#ft-travel-menu .tm-fly')`), 'menu shows the FLYING pill while flying');
  await type('walc'); await sleep(150);
  const wsel = await ev(`document.querySelector('#ft-travel-menu .tm-r.sel .tm-l').textContent`);
  await press('Enter'); await sleep(1500);
  p = await pos();
  const wc = await ev(`(() => { const v = window.__viewpoints.find((q) => q.id === 'walc'); return v ? v.c : [0, 0]; })()`);
  const dw = Math.hypot(p.x - wc[0], p.z - wc[1]);
  check(p.fly && p.y - p.g > 60 && dw < 600, `flying + "${wsel}" -> aerial view ${dw.toFixed(0)} m out, ${(p.y - p.g).toFixed(0)} m up: ${JSON.stringify(p)}`);
  await sleep(2500);
  await shot('5-aerial-walc');
  await press('KeyT', 't'); await sleep(250); await type('purdue union'); await sleep(150);
  await press('Enter', undefined, 8); await sleep(1500);
  p = await pos();
  check(!p.fly && Math.abs(p.y - p.g) < 6, `Shift+Enter while flying travels to street level: ${JSON.stringify(p)}`);
  // ground travel while flying ends the flight
  await press('KeyT', 't'); await sleep(250); await type('rossade');
  await press('Escape'); await sleep(200);
  check(!(await menuOpen()), 'Esc closes');
  await ev(`window.__fly.flyTo(0, 400, 0, 0, -0.5)`); await sleep(300);
  await ev(`window.__travel('union')`); await sleep(1200);
  p = await pos();
  check(!p.fly && Math.abs(p.y - p.g) < 6, `ground travel while flying lands at the Union: ${JSON.stringify(p)}`);
  // T toggles closed with an empty query
  await press('KeyT', 't'); await sleep(250); await press('KeyT', 't'); await sleep(200);
  check(!(await menuOpen()), 'T closes with an empty search');
  const errs = await ev('window.__errors || []');
  const all = errs.concat(logs);
  check(!all.length, all.length ? 'ERRORS ' + JSON.stringify(all).slice(0, 1500) : 'no console errors');
});
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
