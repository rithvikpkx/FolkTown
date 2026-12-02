// Prints an ASCII nav-walkability map around a point (built dist, walk mode). Usage: node tools/alt-context/navprobe.mjs x z [half=80] [step=4]
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
const [x, z, half = 80, step = 4] = process.argv.slice(2).map(Number);
process.env.PAGE = `index.html?walk=1&cam=${x},60,${z + 40},${x},0,${z}&fov=60`;
await withPage([], { uncapped: false }, async ({ ev, logs }) => {
  for (let i = 0; i < 400 && !(await ev('window.__ready === true')); i++) await sleep(250);
  await sleep(+(process.env.WAIT || 3000));
  console.log(await ev(`(() => { const G = window.__G, nav = G.level?.hifi?.nav || G.physics.nav, out = [];
    const what = (px, pz) => { const hits = [];
      for (const f of (G.level?.hifi?.hot?.list || [])) for (const s of (f.solids || [])) { const p = s.poly || s; let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > pz) !== (p[j][1] > pz) && px < ((p[j][0] - p[i][0]) * (pz - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; if (c) hits.push(f.name || f.id); }
      return hits; };
    for (let zz = ${z - half}; zz <= ${z + half}; zz += ${step}) { let row = ''; for (let xx = ${x - half}; xx <= ${x + half}; xx += ${step}) row += (Math.abs(xx - ${x}) < ${step} / 2 && Math.abs(zz - ${z}) < ${step} / 2) ? '@' : nav.isWalkable(xx, zz) ? '.' : '#'; out.push(row); }
    return out.join('\\n') + '\\nsolids at centre: ' + JSON.stringify(what(${x}, ${z})) + ' hot keys ' + Object.keys(G.level?.hifi?.hot || {}).join(','); })()`));
  console.log(logs.length ? logs.slice(0, 5) : 'no errors');
});
