#!/usr/bin/env node
// FolkTown zero-GPU verification (pure Node; no browser, no WebGL). Run: node tools/cpu-check.mjs  (pnpm verify:cpu)
//
//  1. terrain   — decodes public/campus/hifi/terrain-rg16.png (built-in PNG decoder) through campus/terrain.js:
//                 Bell Tower plaza (0, 1) = 0 m, real relief at Slayter Hill / PMU / Boilermaker Statue, finite normals.
//  2. hotspots  — imports every src/campus/hotspots/*.js through the real loader (hifi/hotspots.js loadAllHotspots, incl. the
//                 terrain lift / postProcess; ?eager=1, so lod.defer modules build too) with a mock G + the hifi-campus
//                 zone: no module may throw, every module exporting build() is built, no NaN/Infinity
//                 vertex or transform, every public/campus/** texture/model a module requests must exist on disk.
//  3. physics   — game/mats.js v_() with Kn.terrain = heightfield: capsule walks up/down Slayter Hill grounded, raycasts hit
//                 the terrain, and a hotspots/lib/interior-kit.js building (door wall, 4.2 m stair, upper slab with a stair
//                 hole) is entered through the doorway, climbed to the 2nd floor, with 0 fall-throughs.
// Exit code 1 on any failure. Flags: --only=terrain,hotspots,physics  --hot=walc,union (subset)  -v (verbose warnings)
import * as nodeModule from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const T0 = performance.now();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SALT = path.join(ROOT, 'packages/saltline');
const SRC = path.join(SALT, 'src');
const PUB = path.join(SALT, 'public');
const argv = process.argv.slice(2);
const flag = (k) => { const a = argv.find((s) => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const ONLY = flag('only') ? new Set(flag('only').split(',')) : null;
const VERBOSE = argv.includes('-v') || argv.includes('--verbose');
const want = (k) => !ONLY || ONLY.has(k);

// ---------------------------------------------------------------- module loader hook (vite-isms -> Node)
// - 'three' / 'three/*' resolve from packages/saltline so every module (and this script) shares one three instance;
// - JSON imports without attributes become `export default <json>`;
// - in packages/saltline/src: import.meta.env -> constant env object, import.meta.glob('dir/*.js') -> lazy import map.
const HOOK = `
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
let SRC_URL = '', ANCHOR = '';
export async function initialize(d) { SRC_URL = d.srcUrl; ANCHOR = d.anchor; }
export async function resolve(spec, ctx, next) {
  if (spec === 'three' || spec.startsWith('three/')) return next(spec, { ...ctx, parentURL: ANCHOR });
  return next(spec, ctx);
}
const ENV = '({ BASE_URL: "/", DEV: false, PROD: true, MODE: "cpu", SSR: false })';
function glob(fileUrl, pat, opts) {
  if (opts && /eager|query|import\\s*:/.test(opts)) return '({})';
  const m = /^(.*\\/)([^/]*\\*[^/]*)$/.exec(pat);
  if (!m || m[1].includes('*')) return '({})';
  const dir = path.resolve(path.dirname(fileURLToPath(fileUrl)), m[1]);
  if (!existsSync(dir)) return '({})';
  const re = new RegExp('^' + m[2].replace(/[.+^\${}()|[\\]\\\\]/g, '\\\\$&').replace(/\\*/g, '[^/]*') + '$');
  const keys = readdirSync(dir).filter((f) => re.test(f)).sort().map((f) => m[1] + f);
  return '({' + keys.map((k) => JSON.stringify(k) + ': () => import(' + JSON.stringify(k) + ')').join(', ') + '})';
}
export async function load(url, ctx, next) {
  if (url.startsWith('file:') && url.endsWith('.json')) {
    return { format: 'module', shortCircuit: true, source: 'export default ' + readFileSync(fileURLToPath(url), 'utf8') + ';' };
  }
  if (url.startsWith(SRC_URL) && url.endsWith('.js')) {
    let s = readFileSync(fileURLToPath(url), 'utf8');
    if (s.includes('import.meta.')) {
      s = s.replace(/import\\.meta\\.glob\\(\\s*(['"\`])([^'"\`]+)\\1\\s*(?:,\\s*(\\{[^)]*\\}))?\\s*\\)/g, (_, q, pat, opts) => glob(url, pat, opts));
      s = s.replace(/import\\.meta\\.glob\\(/g, '((..._a) => ({}))(');
      s = s.replace(/import\\.meta\\.env/g, ENV);
    }
    return { format: 'module', shortCircuit: true, source: s };
  }
  return next(url, ctx);
}`;
const HOOK_DATA = { srcUrl: pathToFileURL(SRC).href + '/', anchor: pathToFileURL(path.join(SRC, 'campus/index.js')).href };
const { registerHooks, register } = nodeModule;
if (typeof registerHooks === 'function') {
  // Node >= 22.15: synchronous in-thread hooks (same code, evaluated from the HOOK source)
  const h = await import('data:text/javascript,' + encodeURIComponent(HOOK.replace(/export async function/g, 'export function')));
  h.initialize(HOOK_DATA);
  registerHooks({ resolve: h.resolve, load: h.load });
} else {
  register('data:text/javascript,' + encodeURIComponent(HOOK), { parentURL: import.meta.url, data: HOOK_DATA });
}

// ---------------------------------------------------------------- minimal DOM for module-level canvas use
const noop = () => {};
function makeCtx(cv) {
  const grad = { addColorStop: noop };
  let pix = null; // RGBA drawn by drawImage(<createImageBitmap result>, 0, 0) at the canvas size, read back by getImageData
  const blank = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4) });
  const fns = {
    createLinearGradient: () => grad, createRadialGradient: () => grad, createConicGradient: () => grad,
    createPattern: () => ({ setTransform: noop }),
    drawImage: (img, x = 0, y = 0, ...rest) => { pix = img?.__rgba && !x && !y && !rest.length && img.width === cv.width && img.height === cv.height ? img.__rgba.slice() : null; },
    getImageData: (x, y, w, h) => {
      if (!pix || x || y || w !== cv.width || h !== cv.height) return blank(w, h);
      return { width: w, height: h, data: pix.slice() };
    },
    createImageData: (w, h) => blank(w, h),
    measureText: (t) => ({ width: String(t).length * 7, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    isPointInPath: () => false, isPointInStroke: () => false, getLineDash: () => [],
  };
  return new Proxy({ canvas: cv }, { get: (t, k) => (k in t ? t[k] : k in fns ? fns[k] : noop), set: (t, k, v) => ((t[k] = v), true) });
}
function makeEl(tag) {
  const el = { tagName: String(tag).toUpperCase(), style: {}, width: 300, height: 150, children: [], setAttribute: noop, addEventListener: noop, removeEventListener: noop, appendChild: (c) => c, remove: noop };
  if (/canvas/i.test(tag)) {
    let ctx;
    el.getContext = (kind) => (/2d/.test(kind) ? (ctx ??= makeCtx(el)) : null);
    el.toDataURL = () => 'data:,';
    el.toBlob = (cb) => cb(null);
  }
  return el;
}
globalThis.window = globalThis;
globalThis.self = globalThis;
globalThis.location ??= { search: '', href: 'http://localhost/', origin: 'http://localhost', pathname: '/' };
globalThis.document ??= {
  createElement: makeEl, createElementNS: (_, t) => makeEl(t),
  body: makeEl('body'), head: makeEl('head'), documentElement: makeEl('html'),
  getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop,
};
globalThis.requestAnimationFrame ??= (f) => setTimeout(() => f(performance.now()), 16);
globalThis.cancelAnimationFrame ??= (id) => clearTimeout(id);
globalThis.OffscreenCanvas ??= class { constructor(w, h) { Object.assign(this, makeEl('canvas'), { width: w, height: h }); } };
// ImageData(w, h) / ImageData(data, w[, h]) as in the browser (modules hand it to putImageData, a no-op here)
globalThis.ImageData ??= class {
  constructor(a, b, c) {
    if (typeof a === 'number') { this.width = a; this.height = b; this.data = new Uint8ClampedArray(Math.max(0, a * b * 4)); return; }
    if (!(a instanceof Uint8ClampedArray)) throw new TypeError('ImageData: data must be a Uint8ClampedArray');
    const w = b | 0, h = c === undefined ? a.length / 4 / w : c | 0;
    if (!w || a.length !== w * h * 4) throw new RangeError(`ImageData: ${a.length} bytes is not ${w} x ${h} x 4`);
    this.width = w; this.height = h; this.data = a;
  }
};
// createImageBitmap(blob): PNGs are decoded (decodePNG below) so drawImage + getImageData return the real pixels; other
// formats get their size from the header (JPEG SOF / WebP / GIF) and blank pixels
globalThis.createImageBitmap ??= async (src) => {
  if (src?.__rgba) return src;
  const buf = Buffer.from(await src.arrayBuffer());
  const bm = { width: 1, height: 1, close: noop };
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    const p = decodePNG(buf), n = p.width * p.height, rgba = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) {
      const s = i * p.channels, d = i * 4;
      if (p.channels >= 3) { rgba[d] = p.data[s]; rgba[d + 1] = p.data[s + 1]; rgba[d + 2] = p.data[s + 2]; }
      else rgba[d] = rgba[d + 1] = rgba[d + 2] = p.data[s];
      rgba[d + 3] = p.channels === 4 ? p.data[s + 3] : p.channels === 2 ? p.data[s + 1] : 255;
    }
    return Object.assign(bm, { width: p.width, height: p.height, __rgba: rgba });
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    for (let p = 2; p + 9 < buf.length;) {
      const m = buf[p + 1], len = buf.readUInt16BE(p + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return Object.assign(bm, { height: buf.readUInt16BE(p + 5), width: buf.readUInt16BE(p + 7) });
      p += 2 + len;
    }
  } else if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 12, 16) === 'VP8X') {
    return Object.assign(bm, { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) });
  } else if (buf.toString('latin1', 0, 3) === 'GIF') {
    return Object.assign(bm, { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) });
  }
  return bm;
};

// ---------------------------------------------------------------- reporting
const results = [];
const fails = [];
const ok = (sec, msg) => results.push(`  ✓ [${sec}] ${msg}`);
const bad = (sec, msg) => { results.push(`  ✗ [${sec}] ${msg}`); fails.push(`[${sec}] ${msg}`); };
const check = (sec, cond, msg) => (cond ? ok(sec, msg) : bad(sec, msg));
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : String(v));

// ---------------------------------------------------------------- PNG (8-bit RGB/RGBA/grey, non-interlaced) -> bytes
function decodePNG(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let p = 8, w = 0, h = 0, depth = 0, ctype = 0, inter = 0;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; ctype = d[9]; inter = d[12]; }
    else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[ctype];
  if (depth !== 8 || !ch || inter) throw new Error(`unsupported PNG (depth ${depth}, colour type ${ctype}, interlace ${inter})`);
  const raw = inflateSync(Buffer.concat(idat)), stride = w * ch, out = new Uint8Array(w * h * ch);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, o = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? out[o + x - ch] : 0, b = y ? out[o - stride + x] : 0, c = x >= ch && y ? out[o - stride + x - ch] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[o + x] = v & 255;
    }
  }
  return { width: w, height: h, channels: ch, data: out };
}

// ---------------------------------------------------------------- shared setup
const THREE = await import('three');
const { createTerrain, decodeRG16 } = await import(pathToFileURL(path.join(SRC, 'campus/terrain.js')).href);
const META = JSON.parse(readFileSync(path.join(PUB, 'campus/hifi/terrain.json'), 'utf8'));
const PNG = decodePNG(readFileSync(path.join(PUB, 'campus/hifi/terrain-rg16.png')));
const HEIGHTS = decodeRG16(PNG.data, META, PNG.channels);
const freshTerrain = () => createTerrain(META, HEIGHTS.slice());
const SAMPLES = [
  ['Bell Tower plaza', 0, 1], ['WALC', 70, -2], ['Memorial Mall', -20, 240], ['PMU', 230, 270], ['Bechtel', -430, 10],
  ['Slayter stage', -721, -510], ['Slayter ridge', -794, -605], ['Mackey Arena', -174, -671], ['Boilermaker Statue', -257, -818],
];

// public asset requests made by modules (TextureLoader / ImageLoader / FileLoader) -> existence on disk
const requests = new Map(); // url -> module (best effort: the module being built when first requested)
let currentModule = 'shared';
const pubPath = (url) => {
  let u = String(url).split(/[?#]/)[0];
  if (/^(data|blob):/.test(u)) return null;
  u = u.replace(/^https?:\/\/[^/]+/, '');
  return path.join(PUB, decodeURIComponent(u.replace(/^\/+/, '')));
};
const fullUrl = (loader, url) => loader.manager.resolveURL((loader.path || '') + url);
const later = (f) => setTimeout(f, 0);
THREE.ImageLoader.prototype.load = function (url, onLoad, _p, onError) {
  url = fullUrl(this, url);
  const file = pubPath(url);
  const img = { width: 4, height: 4, data: new Uint8Array(64), complete: true, src: url };
  if (file && !requests.has(url)) requests.set(url, currentModule);
  if (file && !existsSync(file)) { later(() => onError?.(new Error('missing ' + url))); return img; }
  later(() => onLoad?.(img));
  return img;
};
THREE.FileLoader.prototype.load = function (url, onLoad, _p, onError) {
  url = fullUrl(this, url);
  const file = pubPath(url);
  if (file && !requests.has(url)) requests.set(url, currentModule);
  later(() => {
    try {
      if (!file || !existsSync(file)) throw new Error('missing ' + url);
      const b = readFileSync(file), t = this.responseType;
      onLoad?.(t === 'arraybuffer' ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : t === 'json' ? JSON.parse(b.toString('utf8')) : b.toString('utf8'));
    } catch (e) { onError ? onError(e) : console.warn(e.message); }
  });
};
// `new Image()` + src: the request is recorded (and must exist on disk), onload / onerror fire on the next tick
globalThis.Image ??= class {
  constructor(w = 4, h = 4) { Object.assign(this, { width: w, height: h, naturalWidth: w, naturalHeight: h, complete: false, onload: null, onerror: null, _src: '' }); }
  addEventListener(k, f) { if (k === 'load') this.onload = f; else if (k === 'error') this.onerror = f; }
  removeEventListener() {}
  decode() { return new Promise((r, j) => { this.onload = () => r(); this.onerror = j; }); }
  get src() { return this._src; }
  set src(url) {
    this._src = url = String(url);
    const file = pubPath(url);
    if (file && !requests.has(url)) requests.set(url, currentModule);
    later(() => { this.complete = true; if (file && !existsSync(file)) this.onerror?.(new Error('missing ' + url)); else this.onload?.({ target: this }); });
  }
};
// relative fetch() (manifests etc.) served from public/
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input?.url ?? String(input);
  if (/^https?:|^data:/.test(url) && !/^https?:\/\/localhost/.test(url)) return realFetch(input, init);
  const file = pubPath(url);
  if (file && !requests.has(url)) requests.set(url, currentModule);
  if (!file || !existsSync(file)) return new Response('not found', { status: 404 });
  return new Response(readFileSync(file), { status: 200 });
};

// ================================================================ 1. terrain
if (want('terrain')) {
  const t0 = performance.now();
  const T = freshTerrain();
  check('terrain', PNG.width === META.nx && PNG.height === META.nz, `PNG ${PNG.width}x${PNG.height}x${PNG.channels} matches terrain.json ${META.nx}x${META.nz}`);
  let finite = true, lo = Infinity, hi = -Infinity;
  for (const v of HEIGHTS) { if (!Number.isFinite(v)) finite = false; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  check('terrain', finite && lo >= META.minY - 1e-3 && hi <= META.maxY + 1e-3, `all ${HEIGHTS.length} heights finite in [${f2(lo)}, ${f2(hi)}] m`);
  const h = Object.fromEntries(SAMPLES.map(([n, x, z]) => [n, T.heightAt(x, z)]));
  console.log('terrain samples (m, Bell Tower plaza = 0):');
  for (const [n, x, z] of SAMPLES) console.log(`  ${n.padEnd(20)} (${String(x).padStart(5)}, ${String(z).padStart(5)})  ${f2(h[n]).padStart(6)}`);
  check('terrain', Math.abs(h['Bell Tower plaza']) < 0.05, `heightAt(0, 1) = ${f2(h['Bell Tower plaza'])} ≈ 0`);
  check('terrain', h['Slayter ridge'] - h['Slayter stage'] > 5, `Slayter Hill ridge ${f2(h['Slayter ridge'])} m rises > 5 m above the stage ${f2(h['Slayter stage'])} m`);
  check('terrain', Math.abs(h.PMU) > 1, `PMU ${f2(h.PMU)} m differs from the plaza by > 1 m (Memorial Mall -> PMU drop)`);
  check('terrain', h['Boilermaker Statue'] > 5, `Boilermaker Statue hill ${f2(h['Boilermaker Statue'])} m > 5 m`);
  const n = T.normalAt(-760, -560, new THREE.Vector3());
  check('terrain', Number.isFinite(n.x) && Math.abs(n.length() - 1) < 1e-6 && n.y > 0.5, `normalAt(Slayter slope) = (${f2(n.x)}, ${f2(n.y)}, ${f2(n.z)}) unit, upward`);
  const fb = T.footprintBaseY([[60, -10], [80, -10], [80, 10], [60, 10]]);
  check('terrain', Number.isFinite(fb) && Math.abs(fb - T.heightAt(70, 0)) < 1.5, `footprintBaseY(WALC square) = ${f2(fb)} m`);
  ok('terrain', `done in ${Math.round(performance.now() - t0)} ms`);
}

// ================================================================ 2. hotspots
if (want('hotspots')) {
  const t0 = performance.now();
  const { loadAllHotspots } = await import(pathToFileURL(path.join(SRC, 'campus/hifi/hotspots.js')).href);
  const zone = JSON.parse(readFileSync(path.join(ROOT, 'data/zones/hifi-campus.json'), 'utf8'));
  const matCache = new Map();
  const G = {
    terrain: freshTerrain(),
    camera: new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 900),
    campusTick: [], walk: false, walkCrossings: [], plazaExclude: [],
    mats: { get: (k, o = {}) => { if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ roughness: 0.8, ...o })); return matCache.get(k); } },
    render: {}, events: { emit: noop, on: noop },
  };
  const warns = [];
  const ow = console.warn, ol = console.log, oi = console.info;
  console.warn = (...a) => warns.push(a.map((x) => (x && x.message) || String(x)).join(' '));
  console.log = console.info = (...a) => { if (VERBOSE) ol(...a); };
  const filter = flag('hot');
  // track which module issues each asset request: wrap every module build with a currentModule marker
  const modsDir = path.join(SRC, 'campus/hotspots');
  const { readdirSync } = await import('node:fs');
  const files = readdirSync(modsDir).filter((f) => f.endsWith('.js') && (!filter || filter.split(',').includes(f.slice(0, -3))));
  // (`export function build`, `export const build = …` (the dn-cover-* re-exports) or `export { …build… }`)
  const expect = files.filter((f) => /export\s+(async\s+)?function\s+build\b|export\s+(const|let|var)\s+build\b|export\s*\{[^}]*\bbuild\b/.test(readFileSync(path.join(modsDir, f), 'utf8'))).map((f) => f.slice(0, -3));
  // ?eager=1: deferred modules (lod.defer, built later in the browser once the camera comes near) are built up front too,
  // as the collision bake does, so every module is checked
  const search0 = globalThis.location.search;
  globalThis.location.search = '?eager=1';
  let hot;
  try {
    hot = await loadAllHotspots(G, zone, { filter: filter || null });
  } finally {
    console.warn = ow; console.log = ol; console.info = oi;
    globalThis.location.search = search0;
  }
  await new Promise((r) => setTimeout(r, 30)); // let deferred texture callbacks settle
  if (VERBOSE) for (const w of warns) console.log('  warn:', w);
  check('hotspots', hot.failed.length === 0, `${hot.names.length}/${expect.length} hotspot modules built${hot.failed.length ? ', FAILED: ' + hot.failed.join(', ') : ''}`);
  for (const f of hot.failed) { const w = warns.find((s) => s.includes(` ${f} `)); if (w) results.push(`      ${w.slice(0, 300)}`); }
  const missingMods = expect.filter((n) => !hot.names.includes(n) && !hot.failed.includes(n));
  check('hotspots', missingMods.length === 0 && hot.deferred.length === 0, `every module exporting build() was loaded (deferred ones eagerly)${hot.deferred.length ? ' — still deferred: ' + hot.deferred.map((d) => d.name).join(', ') : ''}${missingMods.length ? ' — not loaded: ' + missingMods.join(', ') : ''}`);
  // geometry sanity
  let verts = 0, tris = 0, meshes = 0;
  const nan = [];
  for (const l of hot.list) {
    let bad = 0;
    l.group.updateMatrixWorld(true);
    l.group.traverse((o) => {
      for (const v of [o.position, o.scale]) if (!Number.isFinite(v.x + v.y + v.z)) bad++;
      if (!Number.isFinite(o.quaternion.x + o.quaternion.y + o.quaternion.z + o.quaternion.w)) bad++;
      const g = o.geometry;
      if (!g || !g.attributes || !g.attributes.position) return;
      meshes++;
      const a = g.attributes.position.array;
      for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { bad++; break; }
      verts += g.attributes.position.count * (o.isInstancedMesh ? o.count : 1);
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
      if (o.isInstancedMesh) { const m = o.instanceMatrix.array; for (let i = 0; i < m.length; i++) if (!Number.isFinite(m[i])) { bad++; break; } }
    });
    for (const s of l.solids) if (!Number.isFinite(s.base) || !Number.isFinite(s.top) || s.poly.some((p) => !Number.isFinite(p[0] + p[1]))) bad++;
    for (const b of l.boxes) if (!Number.isFinite(b.min.x + b.min.y + b.min.z + b.max.x + b.max.y + b.max.z)) bad++;
    if (!Number.isFinite(l.base)) bad++;
    if (bad) nan.push(`${l.name} (${bad})`);
  }
  check('hotspots', nan.length === 0, `0 NaN/Infinity vertices, transforms, solids, boxes across ${meshes} meshes (${(verts / 1e6).toFixed(2)} M verts, ${(tris / 1e6).toFixed(2)} M tris)${nan.length ? ' — bad: ' + nan.join(', ') : ''}`);
  const lifted = hot.list.filter((l) => Math.abs(l.base) > 0.3).map((l) => `${l.name} ${f2(l.base)}`);
  ok('hotspots', `terrain lift applied (|baseY| > 0.3 m): ${lifted.length ? lifted.join(', ') : 'none'}`);
  // assets
  const missing = [...requests].filter(([u]) => { const f = pubPath(u); return f && !existsSync(f); });
  check('hotspots', missing.length === 0, `${requests.size} public/ assets requested, all present${missing.length ? ` — MISSING ${missing.length}: ` + missing.slice(0, 12).map(([u]) => u).join(', ') + (missing.length > 12 ? ', …' : '') : ''}`);
  const slow = Object.entries(hot.ms).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, ms]) => `${n} ${ms}ms`).join(', ');
  ok('hotspots', `built in ${Math.round(performance.now() - t0)} ms (slowest: ${slow})`);
  currentModule = 'shared';
}

// ================================================================ 3. physics
if (want('physics')) {
  const t0 = performance.now();
  const { Kn } = await import(pathToFileURL(path.join(SRC, 'game/common.js')).href);
  const { v_ } = await import(pathToFileURL(path.join(SRC, 'game/mats.js')).href);
  const { createInterior } = await import(pathToFileURL(path.join(SRC, 'campus/hotspots/lib/interior-kit.js')).href);
  const T = freshTerrain();
  const saved = { terrain: Kn.terrain, lo: Kn.terrainMinY, hi: Kn.terrainMaxY, min: Kn.min.clone(), max: Kn.max.clone() };
  Kn.terrain = T.heightAt; Kn.terrainMinY = T.minY; Kn.terrainMaxY = T.maxY;
  Kn.min.set(T.x0, -60, T.z0); Kn.max.set(T.x0 + (T.nx - 1) * T.dx, 120, T.z0 + (T.nz - 1) * T.dz);

  // interior site on the slope south-west of Slayter Hill (loader-style: base = footprint median, flatten the pad)
  const ox = -690, oz = -470, W = 20, D = 12, RISE = 4.2;
  const pad = [[ox, oz], [ox + W, oz], [ox + W, oz + D], [ox, oz + D]];
  const baseY = T.footprintBaseY(pad);
  T.flattenPoly(pad, baseY, 4);
  const K = createInterior({ baseY, origin: [ox, oz], yaw: 0, name: 'cpu-check-interior' });
  K.slab({ x0: 0, z0: 0, x1: W, z1: D }, 0, { thick: 0.3 });
  const door = K.wallWithOpenings([0, 0], [W, 0], { y1: 8.4, doors: [{ u: 10, width: 2.4, y1: 2.7 }], windows: [{ u: 4 }, { u: 16 }] });
  K.wallWithOpenings([W, 0], [W, D], { y1: 8.4 });
  K.wallWithOpenings([W, D], [0, D], { y1: 8.4, windows: [{ u: 10, width: 4 }] });
  K.wallWithOpenings([0, D], [0, 0], { y1: 8.4 });
  const st = K.stairs({ x: 16, z: 2, dir: 0, width: 1.8, rise: RISE });
  K.slab({ x0: 0.125, z0: 0.125, x1: W - 0.125, z1: D - 0.125 }, RISE, { thick: 0.3, holes: [{ x0: 15, z0: 1.5, x1: 17.2, z1: 2 + st.length + 0.05 }] });
  K.ceilingGrid({ x0: 0.2, z0: 0.2, x1: W - 0.2, z1: D - 0.2 }, 8.0, { lights: true });
  K.interior({ x0: 0, z0: 0, x1: W, z1: D }, 0, 8.4);
  const fin = K.finish();
  check('physics', st.stepH <= 0.22 && Math.abs(st.top - RISE) < 1e-6, `interior-kit stairs: ${st.steps} steps × ${st.stepH.toFixed(3)} m (≤ 0.22 m < 0.42 m step-up), top ${st.top} m`);
  check('physics', door.doors.length === 1 && fin.navOpen.length >= 1 && fin.interiorBoxes.length === 1, `wallWithOpenings: 1 doorway, ${fin.navOpen.length} navOpen, ${fin.interiorBoxes.length} interiorBox, ${fin.lights.length} lights`);

  const P = v_({ level: {}, events: { emit: noop } });
  for (const b of fin.boxes) P.addBox(b.min, b.max, { surface: b.surface, noNav: b.noNav });
  for (const s of fin.solids) P.addPrism(s.poly.flat(), s.baseY, s.topY, { surface: s.surface, noNav: true });
  P.resetGrid();
  ok('physics', `${fin.boxes.length} boxes + ${fin.solids.length} prisms → physics; base ${f2(baseY)} m`);

  const GRAV = 20, DT = 1 / 60, SPEED = 4.5;
  let fallThrough = 0, frames = 0, grounded = 0;
  /** walk the capsule along waypoints [x, z] (world); floorAt(x,z) -> expected floor (for fall-through test) */
  function walk(pos, vel, pts, floorAt, maxFrames = 4000) {
    let res = { onGround: false };
    for (const [tx, tz] of pts) {
      for (let f = 0; f < maxFrames; f++) {
        const dx = tx - pos.x, dz = tz - pos.z, d = Math.hypot(dx, dz);
        if (d < 0.12) break;
        const s = Math.min(SPEED, d / DT);
        vel.x = (dx / d) * s; vel.z = (dz / d) * s; vel.y -= GRAV * DT;
        res = P.moveCapsule(pos, vel, DT);
        frames++; if (res.onGround) grounded++;
        const fl = floorAt(pos.x, pos.z);
        if (fl !== null && pos.y < fl - 0.1) fallThrough++;
        if (res.hitWall && Math.hypot(vel.x, vel.z) < 0.05) break; // stuck
      }
    }
    vel.x = vel.z = 0;
    for (let f = 0; f < 30; f++) { vel.y -= GRAV * DT; res = P.moveCapsule(pos, vel, DT); }
    return res;
  }

  // (a) Slayter Hill: stage -> ridge -> back down, grounded on the heightfield
  {
    frames = grounded = fallThrough = 0;
    const pos = new THREE.Vector3(-721, T.heightAt(-721, -510) + 0.5, -510), vel = new THREE.Vector3();
    let maxErr = 0;
    const r1 = walk(pos, vel, [[-794, -605]], (x, z) => T.heightAt(x, z));
    const up = pos.y;
    maxErr = Math.max(maxErr, Math.abs(pos.y - T.heightAt(pos.x, pos.z)));
    const r2 = walk(pos, vel, [[-721, -510]], (x, z) => T.heightAt(x, z));
    maxErr = Math.max(maxErr, Math.abs(pos.y - T.heightAt(pos.x, pos.z)));
    check('physics', r1.onGround && r2.onGround && Math.hypot(pos.x + 721, pos.z + 510) < 0.2 && maxErr < 0.05 && up - T.heightAt(-721, -510) > 5,
      `capsule climbs Slayter Hill (+${f2(up - T.heightAt(-721, -510))} m) and back, feet on terrain (err ${maxErr.toFixed(3)} m)`);
    check('physics', grounded / frames > 0.97 && fallThrough === 0, `slope walk grounded ${(100 * grounded / frames).toFixed(1)}% of ${frames} frames, ${fallThrough} fall-throughs`);
  }
  // (b) raycasts hit the heightfield
  {
    let worst = 0;
    for (const [, x, z] of SAMPLES) {
      const hit = P.raycast(new THREE.Vector3(x, 80, z), new THREE.Vector3(0, -1, 0), 500);
      worst = Math.max(worst, hit ? Math.abs(hit.point.y - T.heightAt(x, z)) : Infinity);
    }
    const o = new THREE.Vector3(-721, T.heightAt(-721, -510) + 1.6, -510), d = new THREE.Vector3(-73, 0, -95).normalize();
    d.y = 0.02; d.normalize();
    const hit = P.raycast(o, d, 400);
    const okSlope = hit && Math.abs(hit.point.y - T.heightAt(hit.point.x, hit.point.z)) < 0.1 && hit.normal.y > 0.5 && hit.normal.y < 0.9999;
    check('physics', worst < 0.05 && okSlope, `raycast: vertical hits within ${worst.toFixed(3)} m; near-level shot into Slayter Hill hits at ${hit ? f2(hit.dist) + ' m' : 'nothing'} (normal y ${hit ? f2(hit.normal.y) : '-'})`);
    const g = P.groundHeight(-794, -605, 100);
    check('physics', Math.abs(g - T.heightAt(-794, -605)) < 1e-6, `groundHeight follows Kn.terrain (${f2(g)} m)`);
  }
  // (c) interior: blocked by the solid wall, in through the door, up the stairs, onto the 2nd floor
  {
    frames = grounded = fallThrough = 0;
    const inside = (x, z) => x > ox + 0.2 && x < ox + W - 0.2 && z > oz + 0.2 && z < oz + D - 0.2;
    const onStairs = (x, z) => x > ox + 15.1 && x < ox + 16.9 && z > oz + 2 && z < oz + 2 + st.length;
    let floorMode = 0; // 0 ground floor rules, 1 upper
    const floorAt = (x, z) => (inside(x, z) ? (floorMode ? null : onStairs(x, z) ? null : baseY) : T.heightAt(x, z));
    const pos = new THREE.Vector3(ox + 4, T.heightAt(ox + 4, oz - 6) + 0.2, oz - 6), vel = new THREE.Vector3();
    walk(pos, vel, [[ox + 4, oz + 3]], floorAt, 240);
    check('physics', pos.z < oz - 0.125 - 0.3 && pos.z > oz - 0.6, `solid wall blocks the capsule (stopped at z ${f2(pos.z - oz)} m from the wall line)`);
    walk(pos, vel, [[ox + 10, oz - 2.5], [ox + 10, oz + 1.2]], floorAt);
    const inDoor = inside(pos.x, pos.z) && Math.abs(pos.y - baseY) < 0.05;
    check('physics', inDoor, `entered through the 2.4 m doorway, standing on the ground slab (y ${f2(pos.y)} vs base ${f2(baseY)})`);
    walk(pos, vel, [[ox + 16, oz + 1.2], [ox + 16, oz + 2 + st.length + 0.6]], floorAt);
    floorMode = 1;
    const res = walk(pos, vel, [[ox + 16, oz + 10.6], [ox + 6, oz + 10.6]], (x, z) => (inside(x, z) && !onStairs(x, z) ? baseY + RISE : null));
    const upOk = res.onGround && Math.abs(pos.y - (baseY + RISE)) < 0.05 && pos.z > oz + 10;
    check('physics', upOk, `climbed the stairs onto the 2nd-floor slab (y ${f2(pos.y)} = base + ${f2(pos.y - baseY)} m), onGround ${res.onGround}`);
    check('physics', fallThrough === 0, `interior walk: ${frames} frames, grounded ${(100 * grounded / Math.max(1, frames)).toFixed(1)}%, ${fallThrough} fall-throughs`);
    const shot = P.raycast(new THREE.Vector3(ox + 4, baseY + 1.5, oz - 5), new THREE.Vector3(0, 0, 1), 50);
    const thru = P.raycast(new THREE.Vector3(ox + 10, baseY + 1.5, oz - 5), new THREE.Vector3(0, 0, 1), 50);
    check('physics', shot && Math.abs(shot.dist - (5 - 0.125)) < 0.05 && thru && thru.dist > 5 + D - 0.5,
      `raycasts: wall hit at ${shot ? f2(shot.dist) : '-'} m, doorway shot reaches the back wall at ${thru ? f2(thru.dist) : '-'} m`);
  }
  Object.assign(Kn, { terrain: saved.terrain, terrainMinY: saved.lo, terrainMaxY: saved.hi });
  Kn.min.copy(saved.min); Kn.max.copy(saved.max);
  ok('physics', `done in ${Math.round(performance.now() - t0)} ms`);
}

// ---------------------------------------------------------------- summary
console.log(results.join('\n'));
const ms = Math.round(performance.now() - T0);
if (fails.length) {
  console.log(`\ncpu-check FAILED (${fails.length}) in ${ms} ms:\n  ` + fails.join('\n  '));
  process.exit(1);
}
console.log(`\ncpu-check OK (${results.length} checks) in ${ms} ms`);
process.exit(0);
