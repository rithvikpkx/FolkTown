// Interior cost probe (built dist): for each module named (default walc mackey), poses on a line toward its interior
// (400, 200, 100, 50, 20 m from the interior box, then inside) measured twice: as shipped, and with the interior's meshes
// hidden (what drawing interiors only when near would save there). Then one moving approach from 300 m to inside at
// 12 m/s, as shipped: worst frame, frames over 50 ms, shader programs created on the way (hitches).
// Usage: tools/hifi/ft-lock.sh node tools/hifi/interior-perf.mjs [module[@x,y,z,tx,ty,tz] ...]   env: Q=high, WALK=1, OUT=file.json, EXTRA='&stubs=1' (more page params; &interiors=0 = the pre-hook baseline)
// (@...: the inside pose, world metres, y absolute; default the centre of the module's first interiorBox, eye 1.7 m.)
// Lazy interiors (hifi/hotspots.js `interior.build`) are built first (hot.buildInterior), and their build ms reported;
// note the loader shows them only within `show` m, so 'shipped' far poses already have them hidden.
import { writeFileSync } from 'node:fs';
process.env.DIST ??= 'packages/saltline/dist';
const args = process.argv.slice(2).length ? process.argv.slice(2) : ['walc', 'mackey'];
const names = args.map((a) => a.split('@')[0]), insideAt = Object.fromEntries(args.map((a) => [a.split('@')[0], a.split('@')[1] || null]));
process.env.PAGE = `index.html?${process.env.WALK === '0' ? 'autostart=1&' : 'walk=1&'}q=${process.env.Q || 'high'}&noaudio=1&eager=1&cam=0,300,0,0,0,1${process.env.EXTRA || ''}`;
const { sleep, withPage } = await import('../chrome.mjs');
const INT = /interior|walc_int_|stewart-(foyers|main)/i;
const res = { page: process.env.PAGE, modules: {} };

await withPage([], { uncapped: true }, async ({ send, ev, logs }) => {
  const evp = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  for (let i = 0; i < 720; i++) { try { if (await ev('window.__ready === true')) break; } catch {} await sleep(250); }
  await sleep(4000);
  await ev(`(() => { const a = (window.__ftT = []); const f = (t) => { a.push(t); if (a.length > 20000) a.splice(0, 10000); requestAnimationFrame(f); }; requestAnimationFrame(f);
    window.__ftStats = () => { const r = window.__G.renderer; return { calls: r.info.render.calls, tris: r.info.render.triangles, programs: (r.info.programs || []).length, geos: r.info.memory.geometries, tex: r.info.memory.textures }; };
    window.__ftMeasure = (ms) => new Promise((ok) => { const n0 = window.__ftT.length; setTimeout(() => { const t = window.__ftT.slice(n0); const d = []; for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1]);
      d.sort((a, b) => a - b); const sum = d.reduce((s, x) => s + x, 0); ok({ fps: +(d.length / (sum / 1000)).toFixed(1), p95: +(d[Math.floor(d.length * 0.95)] || 0).toFixed(1), worst: +(d[d.length - 1] || 0).toFixed(1), ...window.__ftStats() }); }, ms); });
    return 1; })()`);
  for (const name of names) {
    const lazyMs = await evp(`(async () => { const hot = window.__hifi && window.__hifi.hot; const l = hot && hot.list.find((q) => q.name === ${JSON.stringify(name)});
      if (!l || !l.interior || !hot.buildInterior) return null; const t = performance.now(); await hot.buildInterior(${JSON.stringify(name)}); return Math.round(performance.now() - t); })()`);
    const info = await ev(`(() => { const hot = window.__hifi && window.__hifi.hot; const l = hot && hot.list.find((q) => q.name === ${JSON.stringify(name)});
      if (!l) return JSON.stringify({ err: 'no module ' + ${JSON.stringify(name)} + '; have ' + (hot ? hot.list.map((q) => q.name).join(',') : 'no hot') });
      const ints = []; l.group.traverse((o) => { if (o.isGroup && ${INT}.test(o.name) && !ints.some((p) => { let q = o.parent; while (q) { if (q === p) return true; q = q.parent; } return false; })) ints.push(o); });
      if (l.interior && l.interior.group && !ints.includes(l.interior.group)) ints.push(l.interior.group);
      window.__ftInts = ints;
      let mesh = 0, tris = 0; for (const g of ints) g.traverse((o) => { if (o.isMesh) { mesh++; const gg = o.geometry; tris += (gg.index ? gg.index.count : gg.attributes.position.count) / 3; } });
      const ib = (l.interiorBoxes || [])[0]; const box = ib ? { x: (ib.min.x + ib.max.x) / 2, z: (ib.min.z + ib.max.z) / 2, y: ib.min.y, hx: (ib.max.x - ib.min.x) / 2, hz: (ib.max.z - ib.min.z) / 2 } : { x: l.centre.x, z: l.centre.z, y: null, hx: l.radius / 2, hz: l.radius / 2 };
      const vp = window.__G.level.hifi.viewpoints; const v = vp && [...vp.list, ...vp.places].find((q) => q.id === ${JSON.stringify(name)});
      let dx = v ? v.x - box.x : 0, dz = v ? v.z - box.z : -1; const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
      return JSON.stringify({ groups: ints.map((g) => g.name), mesh, tris: Math.round(tris), box, dir: [+dx.toFixed(3), +dz.toFixed(3)], from: v ? 'viewpoint' : 'south', lights: (l.lights || []).length, lazy: !!l.interior }); })()`);
    const I = { ...JSON.parse(info), lazyBuildMs: lazyMs };
    console.log(name, info);
    if (I.err) { res.modules[name] = I; continue; }
    const out = (res.modules[name] = { ...I, poses: {}, approach: null });
    const T = 'window.__G.terrain';
    const edge = Math.max(I.box.hx, I.box.hz);
    const pose = (d) => `(() => { const b = ${JSON.stringify(I.box)}, T = ${T}, dx = ${I.dir[0]}, dz = ${I.dir[1]}; const x = b.x + dx * (${edge} + ${d}), z = b.z + dz * (${edge} + ${d});
      const y = T.heightAt(x, z) + 1.7, ty = (b.y ?? T.heightAt(b.x, b.z)) + 3; window.__setShot({ cam: [x, y, z, b.x, ty, b.z].join(','), fov: 70 }); return [x, z].map(Math.round).join(','); })()`;
    const inside = insideAt[name] ? `(() => { window.__setShot({ cam: ${JSON.stringify(insideAt[name])}, fov: 70 }); return 'inside@'; })()` : `(() => { const b = ${JSON.stringify(I.box)}, T = ${T}; const y = (b.y ?? T.heightAt(b.x, b.z)) + 1.7; window.__setShot({ cam: [b.x, y, b.z, b.x - ${I.dir[0]} * 10, y, b.z - ${I.dir[1]} * 10].join(','), fov: 70 }); return 'inside'; })()`;
    const hide = (on) => `(() => { for (const g of window.__ftInts) g.traverse((o) => { if (o.isMesh) o.visible = ${on ? 'false' : 'true'}; }); return 1; })()`;
    for (const d of [400, 200, 100, 50, 20, 'inside']) {
      const at = await ev(d === 'inside' ? inside : pose(d));
      await sleep(2000);
      const a = await evp('window.__ftMeasure(4000)');
      let b = null;
      if (d !== 'inside') { await ev(hide(true)); await sleep(1500); b = await evp('window.__ftMeasure(4000)'); await ev(hide(false)); }
      out.poses[d] = { at, shipped: a, noInterior: b };
      console.log(name, String(d).padStart(6), 'shipped', JSON.stringify(a), b ? '| no interior ' + JSON.stringify(b) : '');
    }
    // moving approach, as shipped: 300 m out to inside at 12 m/s, the camera moved every frame in the page
    await ev(pose(300)); await sleep(3000);
    const ap = await evp(`new Promise((ok) => { const b = ${JSON.stringify(I.box)}, T = ${T}, dx = ${I.dir[0]}, dz = ${I.dir[1]}, L = ${edge} + 300, V = 12;
      const p0 = window.__ftStats().programs, t0 = performance.now(); let last = t0; const d = [];
      const step = (t) => { const s = (t - t0) / 1000 * V, k = Math.max(-${edge}, L - s); const x = b.x + dx * k, z = b.z + dz * k;
        const y = k > ${edge} ? T.heightAt(x, z) + 1.7 : (b.y ?? T.heightAt(b.x, b.z)) + 1.7;
        window.__setShot({ cam: [x, y, z, x - dx * 10, y, z - dz * 10].join(',') }); d.push(t - last); last = t;
        if (k > -${edge}) requestAnimationFrame(step); else { d.shift(); const s2 = d.slice().sort((a, b) => a - b);
          ok({ seconds: +((t - t0) / 1000).toFixed(1), frames: d.length, fps: +(d.length / ((t - t0) / 1000)).toFixed(1), p95: +s2[Math.floor(s2.length * 0.95)].toFixed(1), worst: +s2[s2.length - 1].toFixed(1), over50: d.filter((x) => x > 50).length, newPrograms: window.__ftStats().programs - p0 }); } };
      requestAnimationFrame(step); })`);
    out.approach = ap;
    console.log(name, 'approach', JSON.stringify(ap));
  }
  res.errors = logs.slice(0, 10);
});
const file = process.env.OUT || '.scratch/interior-perf.json';
writeFileSync(file, JSON.stringify(res, null, 1));
console.log('wrote', file);
