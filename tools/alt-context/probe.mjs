// Loads index.html?walk=1 (built dist) and prints context-team stats: trees, landscape, massing. Usage: node tools/alt-context/probe.mjs [cam]
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
const cam = process.argv[2] || '0,60,0,0,0,-100';
process.env.PAGE = `index.html?walk=1&cam=${cam}&fov=60${process.env.Q || ''}`;
await withPage([], { uncapped: false }, async ({ ev, logs }) => {
  for (let i = 0; i < 400 && !(await ev('window.__ready === true')); i++) await sleep(250);
  await sleep(+(process.env.WAIT || 8000));
  const s = await ev(`(() => { const G = window.__G, sc = G?.render?.scene || G?.scene; let t = null, land = null, n = 0, tris = 0;
    sc?.traverse((o) => { if (o.name === 'campus_trees' && !t) t = o; if (o.name === 'ctx_landscape') land = o; if (o.name === 'ctx_massing' && o.isMesh) { n++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    const info = G?.render?.renderer?.info?.render;
    return JSON.stringify({ trees: t?.stats, land: land?.stats ?? t?.land ?? null, ctxMeshes: n, ctxTris: tris, frameTris: info?.triangles, calls: info?.calls, errors: window.__errors }); })()`);
  console.log(s, logs.length ? logs : 'no errors');
  if (process.env.BREAK) console.log(await ev(`(() => { const G = window.__G, sc = G?.render?.scene || G?.scene, by = {};
    const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    sc.traverse((o) => { if (!o.isMesh || !vis(o)) return; let top = o; while (top.parent && top.parent !== sc) top = top.parent;
      const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position?.count || 0) / 3 * (o.isInstancedMesh ? o.count : 1) * (g.instanceCount && g.instanceCount < 1e8 ? g.instanceCount : 1);
      const k = (top.name || top.type) + '/' + (o.name || '').replace(/[0-9_]+$/, ''); const e = by[k] || (by[k] = { n: 0, t: 0 }); e.n++; e.t += t; });
    return Object.entries(by).sort((a, b) => b[1].t - a[1].t).slice(0, 30).map(([k, v]) => k + ' n=' + v.n + ' tris=' + Math.round(v.t / 1000) + 'k').join('\\n'); })()`));
});
