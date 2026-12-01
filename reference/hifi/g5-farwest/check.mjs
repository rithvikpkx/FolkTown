// Headless sanity check of G5 hotspot modules in Node (no browser): stubs canvas/DOM, loads each module through Vite SSR, runs build(), prints stats or the error.
// usage (from repo root): node reference/hifi/g5-farwest/check.mjs krach [tss ...]
import { createRequire } from 'node:module';
const root = new URL('../../../packages/saltline/', import.meta.url).pathname;
const require = createRequire(root + 'package.json');
const { createServer } = await import(require.resolve('vite'));
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : () => {}), set: (o, k, v) => ((o[k] = v), true) });
const el = () => ({ width: 1, height: 1, style: {}, getContext: () => ctx, addEventListener() {}, removeEventListener() {}, setAttribute() {} });
globalThis.document = { createElement: el, createElementNS: el };
globalThis.self = globalThis; globalThis.location ??= { search: '' };
const server = await createServer({ root, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
let bad = 0;
try {
  for (const id of process.argv.slice(2)) {
    try {
      const t = performance.now(), m = await server.ssrLoadModule(`/src/campus/hotspots/${id}.js`), hs = await m.build({}, {});
      let nan = 0; hs.group.traverse((o) => { const p = o.geometry?.attributes?.position?.array; if (p) for (const v of p) if (!Number.isFinite(v)) { nan++; break; } });
      console.log(id, JSON.stringify(hs.stats), 'solids', hs.solids.length, hs.solids.map((s) => s.length).join('/'), nan ? `NaN meshes ${nan}` : '', `${(performance.now() - t) | 0} ms`);
    } catch (e) { bad++; console.log(id, 'ERROR', e.stack?.split('\n').slice(0, 6).join('\n')); }
  }
} finally { await server.close(); }
process.exit(bad ? 1 : 0);
