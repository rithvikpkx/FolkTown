// Team world load profiler (built dist): reloads the page under the CDP sampling profiler until window.__ready,
// then prints self time per script chunk (each hotspot is its own chunk) and the top functions.
// Usage: node tools/alt-world-prof.mjs   env: WALK=0 (shooter page), TOP=40, OUT=file.json (raw profile)
import { writeFileSync } from 'node:fs';
process.env.DIST ??= 'packages/saltline/dist';
process.env.PAGE ??= process.env.WALK === '0' ? 'index.html?noaudio=1' : 'index.html?walk=1&noaudio=1';
const { sleep, withPage } = await import('./chrome.mjs');
const TOP = +(process.env.TOP || 40);
await withPage([], { uncapped: false }, async ({ send, ev }) => {
  await send('Profiler.enable');
  await send('Profiler.setSamplingInterval', { interval: 500 });
  await send('Page.enable');
  // texture upload log: every tex(Sub)Image2D/3D call with its size, source kind and duration (window.__texLog)
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const L = (window.__texLog = []); const P = WebGL2RenderingContext.prototype;
    for (const k of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'texStorage2D', 'generateMipmap']) { const f = P[k]; P[k] = function (...a) { const t = performance.now(); const r = f.apply(this, a);
      const d = performance.now() - t; const s = a.find((x) => x && typeof x === 'object' && !(x instanceof ArrayBuffer) && !ArrayBuffer.isView(x)); const nums = a.filter((x) => typeof x === 'number');
      L.push([k, Math.round(d * 100) / 100, s ? (s.constructor && s.constructor.name) + ' ' + (s.width || s.videoWidth || '') + 'x' + (s.height || '') + ' ' + String(s.src || s.currentSrc || '').replace(/^.*\\//, '').slice(0, 40) : nums.slice(0, 6).join(','), Math.round(t)]); return r; }; } })();` });
  await send('Profiler.start');
  const t0 = Date.now();
  await send('Page.reload', { ignoreCache: false });
  await sleep(1000);
  let ready = 0;
  for (let i = 0; i < 240; i++) { try { ready = await ev('window.__ready === true ? performance.now() : 0'); } catch {} if (ready) break; await sleep(250); }
  await sleep(+(process.env.AFTER || 0));
  const { profile } = await send('Profiler.stop');
  console.log('ready', Math.round(ready), 'wall', Date.now() - t0);
  const tl = JSON.parse(await ev(`JSON.stringify(window.__texLog || [])`));
  const tsum = new Map(); let tt = 0; for (const [k, d] of tl) { tsum.set(k, (tsum.get(k) || 0) + d); tt += d; }
  console.log('tex calls', tl.length, 'ms', Math.round(tt), JSON.stringify([...tsum].map(([k, v]) => [k, Math.round(v)])));
  console.log('--- slowest tex calls\n' + tl.sort((a, b) => b[1] - a[1]).slice(0, TOP).map((r) => r.join('  ')).join('\n'));
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(profile));
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  const dt = profile.timeDeltas; let total = 0;
  for (let i = 0; i < profile.samples.length; i++) { const d = (dt[i + 1] ?? 0) / 1000; total += d; self.set(profile.samples[i], (self.get(profile.samples[i]) || 0) + d); }
  const byChunk = new Map(), byFn = new Map();
  for (const [id, ms] of self) {
    const n = byId.get(id), cf = n.callFrame, chunk = (cf.url || '(' + cf.functionName + ')').replace(/^.*\//, '').replace(/-[A-Za-z0-9_-]{8}\.js$/, '');
    byChunk.set(chunk, (byChunk.get(chunk) || 0) + ms);
    const fk = chunk + ':' + (cf.functionName || '(anon)') + ':' + cf.lineNumber;
    byFn.set(fk, (byFn.get(fk) || 0) + ms);
  }
  const fmt = (m) => [...m].sort((a, b) => b[1] - a[1]).slice(0, TOP).map(([k, v]) => `${Math.round(v).toString().padStart(6)}  ${k}`).join('\n');
  // attributed: each sample goes to the nearest enclosing frame from a non-index chunk (the hotspot that called into three.js / kits)
  const parent = new Map(); for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const chunkOf = (n) => (n.callFrame.url || '').replace(/^.*\//, '').replace(/-[A-Za-z0-9_-]{8}\.js$/, '');
  const attr = new Map();
  for (const [id, ms] of self) {
    let k = id, hit = null;
    while (k != null) { const c = chunkOf(byId.get(k)); if (c && c !== 'index' && !/^(three|vendor|chunk)/.test(c)) { hit = c; break; } k = parent.get(k); }
    const key = hit || chunkOf(byId.get(id)) || '(' + byId.get(id).callFrame.functionName + ')';
    attr.set(key, (attr.get(key) || 0) + ms);
  }
  console.log('total sampled ms', Math.round(total));
  if (process.env.FN) { // callers of native function(s) FN (comma list): 6-frame stacks, by self ms
    const want = new Set(process.env.FN.split(',')), st = new Map();
    for (const [id, ms] of self) {
      const n = byId.get(id); if (!want.has(n.callFrame.functionName)) continue;
      const fr = []; let k = parent.get(id); while (k != null && fr.length < 6) { const c = byId.get(k).callFrame; fr.push(chunkOf(byId.get(k)) + ':' + (c.functionName || '?') + ':' + c.lineNumber); k = parent.get(k); }
      const key = n.callFrame.functionName + ' <- ' + fr.join(' <- '); st.set(key, (st.get(key) || 0) + ms);
    }
    console.log('--- FN callers\n' + fmt(st));
  }
  console.log('--- attributed ms (nearest non-index chunk on the stack)\n' + fmt(attr));
  console.log('--- self ms by chunk\n' + fmt(byChunk));
  console.log('--- self ms by function\n' + fmt(byFn));
});
