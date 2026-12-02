// fields-corec: for each travel entry id given (or all), report whether its spot is walkable and the nearest walkable
// points (1 m rings, up to 30 m). Usage: tools/hifi/ft-lock.sh node tools/hifi/afc-walk-probe.mjs trec bittinger ...
process.env.DIST = 'packages/saltline/dist';
process.env.PAGE = process.env.PAGE || 'index.html?walk=1';
const { requireDist, sleep, withPage } = await import('../chrome.mjs');
requireDist();
const ids = process.argv.slice(2);
await withPage([], { uncapped: true }, async ({ ev }) => {
  for (let i = 0; i < 240 && !(await ev('window.__ready === true')); i++) await sleep(500);
  await sleep(1500);
  const out = await ev(`(() => { const vp = window.__G.level.hifi.viewpoints, nav = window.__G.level.hifi.nav, want = ${JSON.stringify(ids)};
    const res = [];
    for (const v of [...vp.list, ...vp.places]) { if (want.length && !want.includes(v.id)) continue;
      const near = []; if (!nav.isWalkable(v.x, v.z)) for (let r = 1; r <= 30 && near.length < 6; r++) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r; if (nav.isWalkable(x, z)) near.push([+x.toFixed(1), +z.toFixed(1), r]); if (near.length >= 6) break; }
      res.push({ id: v.id, x: +v.x.toFixed(1), z: +v.z.toFixed(1), walk: nav.isWalkable(v.x, v.z), near }); }
    return JSON.stringify(res); })()`);
  for (const r of JSON.parse(out)) console.log(JSON.stringify(r));
});
