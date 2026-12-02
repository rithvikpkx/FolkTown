// Probe the full game at a camera pose and print hotspot state. Usage: CAM=x,y,z,tx,ty,tz JS='expr' node tools/alt-airport/probe.mjs
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('../chrome.mjs');
process.env.PAGE = `index.html?walk=1&q=medium&noaudio=1&cam=${process.env.CAM || '-1420,1.7,1320,-1560,2,1500'}`;
await withPage([], { uncapped: false }, async ({ ev, logs }) => {
  for (let i = 0; i < 480; i++) { try { if (await ev('window.__ready === true')) break; } catch (e) {} await sleep(250); }
  await sleep(4000);
  console.log(await ev(`JSON.stringify((() => { const H = window.__hifi.hot; return { names: H.names, failed: H.failed,
    air: H.list.filter(l => /airport/.test(l.name)).map(l => ({ n: l.name, c: l.centre, r: l.radius, base: l.base, top: l.top, vis: l.group.visible, kids: l.group.children.length, pos: l.group.position, clear: (l.clear||[]).length })) }; })())`));
  if (process.env.JS) console.log(await ev(process.env.JS));
  console.log('logs', JSON.stringify(logs.filter(l => /airport|hotspot/i.test(l)).slice(0, 20)));
});
