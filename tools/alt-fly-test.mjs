// Headless test of Y fly mode (campus/alt/fly.js): toggle, rise to 300 m, fly 1 km, land, check the player stands on the
// floor/terrain and is not inside geometry; no console errors. MODE=walk for ?walk=1. Shots in tools/shots/alt-fly-*.png.
// Usage: tools/hifi/ft-lock.sh node tools/alt-fly-test.mjs   (expects a fresh packages/saltline/dist build)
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
  await sleep(3000);
  // without focus emulation headless Chrome marks the page hidden on the first CDP key event, which stops the
  // requestAnimationFrame loop (and pauses the shooter via visibilitychange)
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.bringToFront');
  await sleep(300);
  const KEYS = { KeyY: ['y', 89], Space: [' ', 32], KeyW: ['w', 87], ShiftLeft: ['Shift', 16], KeyD: ['d', 68] };
  const key = (type, code) => send('Input.dispatchKeyEvent', { type, code, key: KEYS[code][0], windowsVirtualKeyCode: KEYS[code][1], nativeVirtualKeyCode: KEYS[code][1] });
  const tap = async (code) => { await key('keyDown', code); await sleep(60); await key('keyUp', code); };
  // headless Chrome reports the page hidden for a moment on the first CDP input, which pauses the shooter
  // (visibilitychange); resume it like a player pressing Resume would, and log the state changes
  await ev(`(() => { let last = ''; window.__stateLog = []; const f = () => { const s = window.__G.game && window.__G.game.state; if (s !== last) { window.__stateLog.push([+(performance.now() / 1000).toFixed(1), s]); last = s; } requestAnimationFrame(f); }; f(); })()`);
  const resume = () => ev(`(() => { const G = window.__G; if (!G.game || G.game.state !== 'paused') return false; G.game.resume(); return true; })()`);
  const st = async () => { if (!walk && (await resume())) console.log('  (resumed from pause)'); return JSON.parse(await ev('JSON.stringify(window.__fly && window.__fly.state())')); };
  const shot = async (name) => { if (!walk && (await resume())) await sleep(400); const png = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(new URL(`alt-fly-${tag}-${name}.png`, dir), Buffer.from(png.data, 'base64')); };
  // synthetic wheel on the 3D canvas (CDP mouse input can hang on the pointer-lock request in headless Chrome)
  const wheel = async (dy, n) => { for (let i = 0; i < n; i++) { await ev(`window.__G.renderer.domElement.dispatchEvent(new WheelEvent('wheel', { deltaY: ${dy}, bubbles: true, cancelable: true }))`); await sleep(40); } };

  await tap('KeyD'); await sleep(500); await st();
  check(!!(await ev('!!window.__fly')), 'fly installed');
  console.log('state', await ev("window.__G.game && window.__G.game.state"));
  const s0 = await st();
  console.log('start', JSON.stringify(s0));
  await tap('KeyY');
  await sleep(300);
  check((await st()).on, 'Y toggles fly on');
  await shot('0-on');
  // speed up with the wheel
  await wheel(-100, 6);
  const sp = (await st()).speed;
  check(sp >= 80, `wheel raises base speed (${sp} m/s)`);
  // rise to 300 m above the terrain
  await key('keyDown', 'Space');
  let s = await st(), t0 = Date.now();
  while (s.pos[1] - s.ground < 300 && Date.now() - t0 < 90000) { await sleep(200); s = await st(); }
  await key('keyUp', 'Space');
  check(s.pos[1] - s.ground >= 300, `rose to ${(s.pos[1] - s.ground).toFixed(0)} m above terrain (far ${s.far.toFixed(0)}, near ${s.near.toFixed(2)})`);
  await sleep(1500);
  await ev('window.__G.player.pitch = -0.35');
  await sleep(600);
  await shot('1-high');
  await ev('window.__G.player.pitch = -1.2');
  await sleep(600);
  await shot('2-down');
  await ev('window.__G.player.pitch = -0.3; window.__G.player.yaw = Math.PI / 2'); // head west, across campus
  // fly 1 km (double-tap W = 3x boost)
  s = await st();
  const a = s.pos;
  await tap('KeyW'); await sleep(80);
  await key('keyDown', 'KeyW');
  t0 = Date.now();
  let d = 0;
  while (d < 1000 && Date.now() - t0 < 90000) { await sleep(200); s = await st(); d = Math.hypot(s.pos[0] - a[0], s.pos[2] - a[2]); }
  await key('keyUp', 'KeyW');
  check(d >= 1000, `flew ${d.toFixed(0)} m horizontally`);
  await sleep(1500);
  s = await st();
  console.log('before landing', JSON.stringify(s));
  await shot('3-after-km');
  // land
  await tap('KeyY');
  await sleep(200);
  check(!(await st()).on, 'Y toggles fly off');
  t0 = Date.now();
  while ((await st()).landing && Date.now() - t0 < 60000) await sleep(200);
  await sleep(1500);
  s = await st();
  const res = await ev(`(() => {
    const G = window.__G, p = G.player, x = p.pos.x, y = p.pos.y, z = p.pos.z;
    const gy = G.terrain ? G.terrain.heightAt(x, z) : 0;
    const floor = G.walkFloor ? G.walkFloor(x, z, y + 0.2) : G.physics.groundHeight(x, z, y + 0.2);
    let inside = null;
    if (${walk}) {
      const inPoly = (poly) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) r = !r; } return r; };
      inside = (G.walkSolids || []).some(inPoly);
    } else {
      inside = G.physics.boxes.some((b) => !b.bulletOnly && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.min.y < y + 1.7 && b.max.y > y + 0.3 && (!b.poly || (() => { const f = b.poly; let r = false; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) { const ax = f[j], az = f[j + 1], bx = f[i], bz = f[i + 1]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) r = !r; } return r; })()));
    }
    return { x, y, z, gy, floor, inside, onGround: p.onGround, alive: p.alive, health: p.health, far: G.camera.far, near: G.camera.near, state: G.game.state };
  })()`);
  console.log('landed', JSON.stringify(res));
  check(Math.abs(res.y - res.floor) < 0.35, `stands on the floor (y ${res.y.toFixed(2)}, floor ${res.floor.toFixed(2)}, terrain ${res.gy.toFixed(2)})`);
  check(!res.inside, 'not inside geometry');
  check(res.alive !== false, 'alive');
  check(Math.abs(res.far - s0.far) < 1, `far plane restored (${res.far})`);
  // walk a little to confirm normal control is back
  await key('keyDown', 'KeyD'); await sleep(800); await key('keyUp', 'KeyD');
  await sleep(500);
  await shot('4-landed');
  // double-tap space toggles on
  await tap('Space'); await sleep(120); await tap('Space'); await sleep(300);
  check((await st()).on, 'double-tap Space toggles fly on');
  await tap('KeyY'); await sleep(300);
  t0 = Date.now();
  while ((await st()).landing && Date.now() - t0 < 20000) await sleep(200);
  // land from above the biggest building: must end on its roof (shooter, if the roof is a solid top) or beside it
  const big = await ev(`(() => {
    const z = window.__G.level.campus.zone, A = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); };
    let best = null; for (const c of z.colliders || []) if (c.poly && c.poly.length > 2 && (!best || A(c.poly) > A(best.poly))) best = c;
    let x = 0, zz = 0; for (const p of best.poly) { x += p[0]; zz += p[1]; } x /= best.poly.length; zz /= best.poly.length;
    const f = window.__fly; f.set(true); const p = window.__G.player; p.pos.set(x, window.__G.terrain.heightAt(x, zz) + 90, zz); f.set(false);
    return { id: best.id, name: best.name, x, z: zz };
  })()`);
  t0 = Date.now();
  while ((await st()).landing && Date.now() - t0 < 30000) await sleep(200);
  await sleep(800);
  const res2 = await ev(`(() => {
    const G = window.__G, p = G.player, x = p.pos.x, y = p.pos.y, z = p.pos.z;
    const floor = G.walkFloor ? G.walkFloor(x, z, y + 0.2) : G.physics.groundHeight(x, z, y + 0.2);
    const inside = ${walk} ? (G.walkSolids || []).some((poly) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[j], [bx, bz] = poly[i]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) r = !r; } return r; })
      : G.physics.boxes.some((b) => !b.bulletOnly && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.min.y < y + 1.7 && b.max.y > y + 0.3 && (!b.poly || (() => { const f = b.poly; let r = false; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) { const ax = f[j], az = f[j + 1], bx = f[i], bz = f[i + 1]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) r = !r; } return r; })()));
    return { x, y, z, floor, terrain: G.terrain.heightAt(x, z), inside };
  })()`);
  console.log('building landing', JSON.stringify(big), JSON.stringify(res2));
  check(!res2.inside && Math.abs(res2.y - res2.floor) < 0.35, `landing over ${big.name || big.id}: on a floor (y ${res2.y.toFixed(2)}, floor ${res2.floor.toFixed(2)}), not inside`);
  await shot('5-building-landing');
  console.log('game states', await ev('JSON.stringify(window.__stateLog)'));
  const errs = JSON.parse(await ev('JSON.stringify(window.__errors || [])'));
  check(!errs.length && !logs.length, `no console errors (${JSON.stringify(errs.concat(logs)).slice(0, 600)})`);
});
console.log(fails.length ? `${fails.length} FAILED` : 'ALL OK');
process.exitCode = fails.length ? 1 : 0;
