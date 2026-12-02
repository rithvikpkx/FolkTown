// Team world: where the JS heap goes. Starts the V8 sampling heap profiler as soon as the page is attached, waits for
// __ready (+ a GC), then prints the live allocation sites grouped by function and by script, biggest first.
// Usage: node tools/alt-world-heap.mjs   env: WALK=0, OUT=tools/shots/world/heap.json
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.env.DIST ??= 'packages/saltline/dist';
const { sleep, withPage } = await import('./chrome.mjs');
const root = fileURLToPath(new URL('..', import.meta.url));
process.env.PAGE ??= `index.html?${process.env.WALK === '0' ? 'autostart=1&' : 'walk=1&'}q=medium&noaudio=1`;
await withPage([], { uncapped: true }, async ({ send, ev }) => {
  await send('HeapProfiler.enable');
  await send('HeapProfiler.startSampling', { samplingInterval: 65536 });
  for (let i = 0; i < 480; i++) { if (await ev('window.__ready === true').catch(() => false)) break; await sleep(250); }
  await sleep(3000);
  await send('HeapProfiler.collectGarbage');
  const heap = await ev('Math.round(performance.memory.usedJSHeapSize / 1048576)');
  const { profile } = await send('HeapProfiler.getSamplingProfile');
  await send('HeapProfiler.stopSampling');
  const byFn = new Map(), byUrl = new Map(), byStack = new Map();
  const walk = (n, stack) => {
    const f = n.callFrame, key = `${f.functionName || '(anon)'} ${(f.url || '').replace(/^.*\//, '')}:${f.lineNumber + 1}`;
    const s = stack.concat(key);
    if (n.selfSize) {
      byFn.set(key, (byFn.get(key) || 0) + n.selfSize);
      const u = (f.url || '(native)').replace(/^.*\//, '');
      byUrl.set(u, (byUrl.get(u) || 0) + n.selfSize);
      const sk = s.slice(-5).join(' < ');
      byStack.set(sk, (byStack.get(sk) || 0) + n.selfSize);
    }
    for (const c of n.children || []) walk(c, s);
  };
  walk(profile.head, []);
  const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => [Math.round(b / 1048576), a]);
  const res = { heapMB: heap, byUrl: top(byUrl, 15), byFn: top(byFn, 30), byStack: top(byStack, 25) };
  console.log(JSON.stringify(res, null, 1));
  writeFileSync(root + (process.env.OUT || 'tools/shots/world/heap.json'), JSON.stringify(res, null, 1));
});
