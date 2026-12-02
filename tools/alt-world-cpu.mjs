// Team world: CPU profile of the page load (V8 sampling profiler from attach to window.__ready), self time grouped by
// function and by script. Build an unminified copy first for readable names:
//   (cd packages/saltline && npx vite build --minify false --outDir dist-walk/world-dbg --emptyOutDir)
//   DIST=packages/saltline/dist-walk/world-dbg node tools/alt-world-cpu.mjs        env: PAGE=..., OUT=..., AFTER=ms (keep sampling after ready), FROM=levelBuilt (start at a __bootT mark)
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('./chrome.mjs');
const root = fileURLToPath(new URL('..', import.meta.url));
process.env.PAGE ??= 'index.html?walk=1&q=medium&noaudio=1';
await withPage([], { uncapped: true }, async ({ send, ev }) => {
  await send('Profiler.enable');
  await send('Profiler.setSamplingInterval', { interval: 500 });
  // FROM=levelBuilt (or any window.__bootT key): start sampling only once that boot mark exists
  if (process.env.FROM) for (let i = 0; i < 2400; i++) { if (await ev(`!!(window.__bootT && window.__bootT[${JSON.stringify(process.env.FROM)}])`).catch(() => false)) break; await sleep(25); }
  await send('Profiler.start');
  let readyAt = 0;
  for (let i = 0; i < 480; i++) { readyAt = await ev('window.__ready === true ? performance.now() : 0').catch(() => 0); if (readyAt) break; await sleep(250); }
  if (process.env.AFTER) await sleep(+process.env.AFTER);
  const { profile } = await send('Profiler.stop');
  const dt = new Map(); // node id -> self ms
  const ts = profile.timeDeltas || [];
  for (let i = 0; i < profile.samples.length; i++) dt.set(profile.samples[i], (dt.get(profile.samples[i]) || 0) + (ts[i] || 0) / 1000);
  const byFn = new Map(), byUrl = new Map(), parent = new Map(), nodes = new Map();
  for (const n of profile.nodes) { nodes.set(n.id, n); for (const c of n.children || []) parent.set(c, n.id); }
  const name = (n) => { const f = n.callFrame; return `${f.functionName || '(anon)'} ${(f.url || '').replace(/^.*\//, '')}:${f.lineNumber + 1}`; };
  const incl = new Map();
  for (const n of profile.nodes) {
    const ms = dt.get(n.id) || 0; if (!ms) continue;
    const k = name(n), u = (n.callFrame.url || '(' + n.callFrame.functionName + ')').replace(/^.*\//, '');
    byFn.set(k, (byFn.get(k) || 0) + ms); byUrl.set(u, (byUrl.get(u) || 0) + ms);
    // inclusive time per function (each function counted once per stack)
    const seen = new Set();
    for (let id = n.id; id != null; id = parent.get(id)) { const kk = name(nodes.get(id)); if (seen.has(kk)) continue; seen.add(kk); incl.set(kk, (incl.get(kk) || 0) + ms); }
  }
  const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => [Math.round(b), a]);
  const bootT = await ev('window.__bootT').catch(() => null);
  const res = { readyAt: Math.round(readyAt), bootT, byUrl: top(byUrl, 15), self: top(byFn, 40), incl: top(incl, 60) };
  console.log(JSON.stringify(res, null, 1));
  writeFileSync(root + (process.env.OUT || 'tools/shots/world/cpu.json'), JSON.stringify(res, null, 1));
});
