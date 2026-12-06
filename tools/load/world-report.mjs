// Loads the built game with a query, waits until it is ready and its downloads have settled, and prints what the
// world holds: the modules built and failed, the textures on its materials and how many have their image, the
// hold's and the ahead downloads' outcome. Saves a screenshot.
//   tools/hifi/ft-lock.sh node tools/load/world-report.mjs <?query | https://site/?query> <out.png> [settle seconds]
// (a bare query loads the local build in packages/saltline/dist)
import { writeFileSync } from 'node:fs';

const [query = '', shot, settle = '14'] = process.argv.slice(2);
const { withPage, sleep } = await import('../chrome.mjs');
process.env.PAGE = /^https?:/.test(query) ? query : `index.html${query}`;
const STATS = `(() => {
  const G = window.__G, h = window.__hifi, urls = new Map();
  let materials = 0;
  const seen = new Set();
  G.scene.traverse((o) => {
    for (const m of [].concat(o.material || [])) {
      if (!m || seen.has(m)) continue; seen.add(m); materials++;
      for (const k of Object.keys(m)) {
        const t = m[k];
        if (!t || !t.isTexture || t.isRenderTargetTexture || t.isCanvasTexture || t.isDataTexture) continue;
        const im = t.image, src = (im && (im.currentSrc || im.src)) || (t.source && t.source.data && t.source.data.src) || '';
        const ok = !!(im && (im.width || im.videoWidth));
        const key = t.uuid; if (!urls.has(key)) urls.set(key, { src: src.replace(location.origin, ''), ok });
      }
    }
  });
  const all = [...urls.values()], named = all.filter((t) => t.src && !/^(blob|data):/.test(t.src));
  const loaded = new Set(named.filter((t) => t.ok).map((t) => t.src));
  const res = performance.getEntriesByType('resource').filter((e) => /\\.(jpg|jpeg|png|webp)$/.test(new URL(e.name).pathname));
  return JSON.stringify({
    built: h.hot.names.length, failed: h.hot.failed, deferred: (h.hot.deferred || []).length, ahead: h.hot.ahead, aheadAt: h.hot.aheadAt,
    texHold: h.texHold, materials, textures: all.length, withImage: all.filter((t) => t.ok).length,
    blank: all.filter((t) => !t.ok).length, distinctLoaded: loaded.size,
    loadedList: [...loaded].sort(),
    statue: ['props-statue', 'arms'].map((n) => { const l = h.hot.list.find((x) => x.name === n); let tris = 0; if (l) l.group.traverse((o) => { if (o.isMesh && o.geometry) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return n + ':' + Math.round(tris); }),
    imagesFetched: res.length,
    statueRequests: performance.getEntriesByType('resource').filter((e) => /statue(-far)?\\.glb/.test(e.name)).map((e) => new URL(e.name).pathname.split('/').slice(-2).join('/')).sort(),
  });
})()`;
await withPage([], { uncapped: false }, async ({ send, ev, logs }) => {
  const end = Date.now() + 150_000;
  while (Date.now() < end && !(await ev('window.__ready === true').catch(() => false)))
    await sleep(250);
  await sleep(Number(settle) * 1000);
  const r = await send('Runtime.evaluate', { expression: STATS, returnByValue: true });
  const s = JSON.parse(r.result.value);
  const list = s.loadedList;
  delete s.loadedList;
  console.log(query || '(default)', JSON.stringify(s));
  console.log(
    '  console errors:',
    logs.length ? logs.slice(0, 3).join(' | ').slice(0, 300) : 'none',
  );
  writeFileSync(shot.replace(/\.png$/, '.textures.json'), JSON.stringify(list));
  const png = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(shot, Buffer.from(png.data, 'base64'));
});
