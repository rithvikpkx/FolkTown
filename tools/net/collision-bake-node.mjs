#!/usr/bin/env node
// Pure-Node campus collision bake and verification runner (V-NET-018).
//
// Runs the exact hifi campus world build (`packages/saltline/src/campus/index.js` + `net/bake-export.js`
// under `?bake=1&prewarm=0&probes=0`) directly in Node using `node:module` hooks and minimal DOM/Canvas/PNG
// shims — zero Chrome, zero Vite build, zero GPU required — so Linux `x86_64` integration hosts can
// `--check` and re-bake `collision.bin.gz` + `collision.json` deterministically.
//
// Usage:
//   node tools/net/collision-bake-node.mjs                    bake (2-session determinism check + probes) & write
//   node tools/net/collision-bake-node.mjs --check            verify committed bake matches fresh Node bake + probes
//   options: --once, --probes=N (20000), --walks=N (500), --seed=N (20261202), --out-dir=DIR, --no-build
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import * as nodeModule from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync, inflateSync } from 'node:zlib';
import {
  PROBE_GROUND,
  PROBE_HEADROOM,
  PROBE_LOS,
  PROBE_MOVE,
  PROBE_RAY,
  PROBE_STRIDE,
  PROBE_WALK,
  runProbes,
} from '../../packages/saltline/src/net/bake-export.js';
import {
  BAKE_VERSION,
  bakeCounts,
  decodeBake,
  encodeBake,
  navWalkable,
  TERRAIN_DELTA,
  TERRAIN_Q16,
  TERRAIN_SHUFFLE,
} from '../../packages/sim/src/saltline/bake.ts';
import { loadBake } from '../../packages/sim/src/saltline/world.ts';
import { compareProbes, describeProbe, diffBakes, makeProbes } from './collision-bake.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const SALT = path.join(ROOT, 'packages/saltline');
const SRC = path.join(SALT, 'src');
const PUB = path.join(SALT, 'public');
const DEFAULT_OUT_DIR = path.join(PUB, 'campus/hifi');

const TOLERANCE = 1e-3;
const ENCODINGS = { shuffle: TERRAIN_SHUFFLE, delta: TERRAIN_DELTA, q16: TERRAIN_Q16 };
const HEADER_TERRAIN_ENCODING = 64;

export class BakeFailure extends Error {}
const fail = (msg) => {
  throw new BakeFailure(msg);
};
const rel = (p) => path.relative(ROOT, p) || p;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sameBytes = (a, b) => a.length === b.length && Buffer.compare(a, b) === 0;
const num = (n) => n.toLocaleString('en-US');
const secs = (ms) => `${(ms / 1000).toFixed(1)} s`;
const encodingName = (raw) => {
  const e = new DataView(raw.buffer, raw.byteOffset, raw.byteLength).getUint32(
    HEADER_TERRAIN_ENCODING,
    true,
  );
  return Object.keys(ENCODINGS).find((k) => ENCODINGS[k] === e) ?? `unknown (${e})`;
};

export function parseBakeNodeArgs(argv) {
  const o = {
    check: false,
    strictBytes: false,
    once: false,
    probes: 20_000,
    walks: 500,
    seed: 20261202,
    outDir: DEFAULT_OUT_DIR,
    workerOut: '',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') continue;
    const eq = a.indexOf('=');
    const k = eq < 0 ? a : a.slice(0, eq);
    const v = eq < 0 ? undefined : a.slice(eq + 1);
    if (k === '--check' && v === undefined) o.check = true;
    else if (k === '--strict-bytes' && v === undefined) o.strictBytes = true;
    else if (k === '--no-build' && v === undefined) {
      // Compatibility no-op: pure-Node runner needs no Vite bundle.
    } else if (k === '--once' && v === undefined) o.once = true;
    else if (k === '--out-dir') {
      const dir = v ?? argv[++i];
      if (!dir) fail('--out-dir needs a directory path');
      o.outDir = path.resolve(dir);
    } else if (k === '--worker-out') {
      o.workerOut = v ?? argv[++i] ?? '';
    } else if (k === '--probes' || k === '--walks' || k === '--seed') {
      const rawVal = v ?? argv[++i];
      const n = Number(rawVal);
      if (rawVal === undefined || !Number.isSafeInteger(n) || n < 0) {
        fail(`${k} needs a whole number`);
      }
      o[k.slice(2)] = n;
    } else {
      fail(`unknown option ${a}`);
    }
  }
  return o;
}

// ---------------------------------------------------------------- PNG decoder (8-bit non-interlaced)
function decodePNG(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let p = 8;
  let w = 0;
  let h = 0;
  let depth = 0;
  let ctype = 0;
  let inter = 0;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('latin1', p + 4, p + 8);
    const d = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = d.readUInt32BE(0);
      h = d.readUInt32BE(4);
      depth = d[8];
      ctype = d[9];
      inter = d[12];
    } else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[ctype];
  if (depth !== 8 || !ch || inter) {
    throw new Error(`unsupported PNG (depth ${depth}, colour type ${ctype}, interlace ${inter})`);
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const out = new Uint8Array(w * h * ch);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const o = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? out[o + x - ch] : 0;
      const b = y ? out[o - stride + x] : 0;
      const c = x >= ch && y ? out[o - stride + x - ch] : 0;
      let v = raw[src + x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const pp = a + b - c;
        const pa = Math.abs(pp - a);
        const pb = Math.abs(pp - b);
        const pc = Math.abs(pp - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[o + x] = v & 255;
    }
  }
  return { width: w, height: h, channels: ch, data: out };
}

// ---------------------------------------------------------------- module & DOM shims
let shimsInstalled = false;

async function installNodeWorldShims() {
  if (shimsInstalled) return;
  shimsInstalled = true;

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
const ENV = '({ BASE_URL: "/", DEV: false, PROD: true, MODE: "bake", SSR: false })';
function glob(fileUrl, pat, opts) {
  if (opts && /eager|query|import\\s*:/.test(opts)) return '({})';
  const m = /^(.*\\/)([^/]+)$/.exec(pat);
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

  const hookData = {
    srcUrl: `${pathToFileURL(SRC).href}/`,
    anchor: pathToFileURL(path.join(SRC, 'campus/index.js')).href,
  };
  const { registerHooks, register } = nodeModule;
  if (typeof registerHooks === 'function') {
    const syncSource = HOOK.replace(/export async function/g, 'export function');
    const h = await import(`data:text/javascript,${encodeURIComponent(syncSource)}`);
    h.initialize(hookData);
    registerHooks({ resolve: h.resolve, load: h.load });
  } else {
    register(`data:text/javascript,${encodeURIComponent(HOOK)}`, {
      parentURL: import.meta.url,
      data: hookData,
    });
  }

  const noop = () => {};
  function makeCtx(cv) {
    const grad = { addColorStop: noop };
    let pix = null;
    const blank = (w, h) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4),
    });
    const fns = {
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      createConicGradient: () => grad,
      createPattern: () => ({ setTransform: noop }),
      drawImage: (img, x = 0, y = 0, ...rest) => {
        pix =
          img?.__rgba &&
          !x &&
          !y &&
          !rest.length &&
          img.width === cv.width &&
          img.height === cv.height
            ? img.__rgba.slice()
            : null;
      },
      getImageData: (x, y, w, h) => {
        if (!pix || x || y || w !== cv.width || h !== cv.height) return blank(w, h);
        return { width: w, height: h, data: pix.slice() };
      },
      createImageData: (w, h) => blank(w, h),
      measureText: (t) => ({
        width: String(t).length * 7,
        actualBoundingBoxAscent: 8,
        actualBoundingBoxDescent: 2,
      }),
      getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
      isPointInPath: () => false,
      isPointInStroke: () => false,
      getLineDash: () => [],
    };
    return new Proxy(
      { canvas: cv },
      {
        get: (t, k) => (k in t ? t[k] : k in fns ? fns[k] : noop),
        set: (t, k, v) => {
          t[k] = v;
          return true;
        },
      },
    );
  }

  function makeEl(tag) {
    const el = {
      tagName: String(tag).toUpperCase(),
      style: {},
      width: 300,
      height: 150,
      children: [],
      setAttribute: noop,
      addEventListener: noop,
      removeEventListener: noop,
      appendChild: (c) => c,
      remove: noop,
    };
    if (/canvas/i.test(tag)) {
      let ctx;
      el.getContext = (kind) => {
        if (!/2d/.test(kind)) return null;
        if (!ctx) ctx = makeCtx(el);
        return ctx;
      };
      el.toDataURL = () => 'data:,';
      el.toBlob = (cb) => cb(null);
    }
    return el;
  }

  globalThis.window = globalThis;
  globalThis.self = globalThis;
  globalThis.addEventListener ??= noop;
  globalThis.removeEventListener ??= noop;
  globalThis.navigator ??= { userAgent: 'Node', maxTouchPoints: 0 };
  globalThis.screen ??= { width: 1440, height: 900 };
  globalThis.location = {
    search: '?bake=1&prewarm=0&probes=0',
    href: 'http://localhost/?bake=1&prewarm=0&probes=0',
    origin: 'http://localhost',
    pathname: '/',
    hash: '',
  };
  globalThis.document ??= {
    createElement: makeEl,
    createElementNS: (_, t) => makeEl(t),
    body: makeEl('body'),
    head: makeEl('head'),
    documentElement: makeEl('html'),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: noop,
  };
  globalThis.requestAnimationFrame ??= (f) => setTimeout(() => f(performance.now()), 16);
  globalThis.cancelAnimationFrame ??= (id) => clearTimeout(id);
  globalThis.OffscreenCanvas ??= class {
    constructor(w, h) {
      Object.assign(this, makeEl('canvas'), { width: w, height: h });
    }
  };
  globalThis.ImageData ??= class {
    constructor(a, b, c) {
      if (typeof a === 'number') {
        this.width = a;
        this.height = b;
        this.data = new Uint8ClampedArray(Math.max(0, a * b * 4));
        return;
      }
      if (!(a instanceof Uint8ClampedArray)) {
        throw new TypeError('ImageData: data must be a Uint8ClampedArray');
      }
      const w = b | 0;
      const h = c === undefined ? a.length / 4 / w : c | 0;
      if (!w || a.length !== w * h * 4) {
        throw new RangeError(`ImageData: ${a.length} bytes is not ${w} x ${h} x 4`);
      }
      this.width = w;
      this.height = h;
      this.data = a;
    }
  };

  globalThis.createImageBitmap ??= async (src) => {
    if (src?.__rgba) return src;
    const buf = Buffer.from(await src.arrayBuffer());
    const bm = { width: 1, height: 1, close: noop };
    if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
      const p = decodePNG(buf);
      const n = p.width * p.height;
      const rgba = new Uint8ClampedArray(n * 4);
      for (let i = 0; i < n; i++) {
        const s = i * p.channels;
        const d = i * 4;
        if (p.channels >= 3) {
          rgba[d] = p.data[s];
          rgba[d + 1] = p.data[s + 1];
          rgba[d + 2] = p.data[s + 2];
        } else {
          rgba[d] = rgba[d + 1] = rgba[d + 2] = p.data[s];
        }
        rgba[d + 3] = p.channels === 4 ? p.data[s + 3] : p.channels === 2 ? p.data[s + 1] : 255;
      }
      return Object.assign(bm, { width: p.width, height: p.height, __rgba: rgba });
    }
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      for (let p = 2; p + 9 < buf.length; ) {
        const m = buf[p + 1];
        const len = buf.readUInt16BE(p + 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
          return Object.assign(bm, {
            height: buf.readUInt16BE(p + 5),
            width: buf.readUInt16BE(p + 7),
          });
        }
        p += 2 + len;
      }
    } else if (
      buf.toString('latin1', 0, 4) === 'RIFF' &&
      buf.toString('latin1', 12, 16) === 'VP8X'
    ) {
      return Object.assign(bm, {
        width: 1 + buf.readUIntLE(24, 3),
        height: 1 + buf.readUIntLE(27, 3),
      });
    } else if (buf.toString('latin1', 0, 3) === 'GIF') {
      return Object.assign(bm, { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) });
    }
    return bm;
  };

  const pubPath = (url) => {
    let u = String(url).split(/[?#]/)[0];
    if (/^(data|blob):/.test(u)) return null;
    u = u.replace(/^https?:\/\/[^/]+/, '');
    return path.join(PUB, decodeURIComponent(u.replace(/^\/+/, '')));
  };
  const later = (f) => setTimeout(f, 0);

  globalThis.Image ??= class {
    constructor(w = 4, h = 4) {
      Object.assign(this, {
        width: w,
        height: h,
        naturalWidth: w,
        naturalHeight: h,
        complete: false,
        onload: null,
        onerror: null,
        _src: '',
      });
    }
    addEventListener(k, f) {
      if (k === 'load') this.onload = f;
      else if (k === 'error') this.onerror = f;
    }
    removeEventListener() {}
    decode() {
      return new Promise((r, j) => {
        this.onload = () => r();
        this.onerror = j;
      });
    }
    get src() {
      return this._src;
    }
    set src(url) {
      this._src = String(url);
      const file = pubPath(this._src);
      later(() => {
        this.complete = true;
        if (file && !existsSync(file)) this.onerror?.(new Error(`missing ${this._src}`));
        else this.onload?.({ target: this });
      });
    }
  };

  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : (input?.url ?? String(input));
    if (/^https?:|^data:/.test(url) && !/^https?:\/\/localhost/.test(url)) {
      return realFetch(input, init);
    }
    const file = pubPath(url);
    if (!file || !existsSync(file)) return new Response('not found', { status: 404 });
    return new Response(readFileSync(file), { status: 200 });
  };

  const THREE = await import('three');
  const fullUrl = (loader, url) => loader.manager.resolveURL((loader.path || '') + url);
  THREE.ImageLoader.prototype.load = function (url, onLoad, _p, onError) {
    const resolved = fullUrl(this, url);
    const file = pubPath(resolved);
    const img = { width: 4, height: 4, data: new Uint8Array(64), complete: true, src: resolved };
    if (file && !existsSync(file)) {
      later(() => onError?.(new Error(`missing ${resolved}`)));
      return img;
    }
    later(() => onLoad?.(img));
    return img;
  };
  THREE.FileLoader.prototype.load = function (url, onLoad, _p, onError) {
    const resolved = fullUrl(this, url);
    const file = pubPath(resolved);
    later(() => {
      try {
        if (!file || !existsSync(file)) throw new Error(`missing ${resolved}`);
        const b = readFileSync(file);
        const t = this.responseType;
        onLoad?.(
          t === 'arraybuffer'
            ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
            : t === 'json'
              ? JSON.parse(b.toString('utf8'))
              : b.toString('utf8'),
        );
      } catch (e) {
        if (onError) onError(e);
      }
    });
  };
}

/**
 * Builds the full hifi campus world in pure Node under `?bake=1&prewarm=0&probes=0`, exports FTCB
 * bytes via `bake-export.js`, and optionally runs `makeInput` probe records against the live physics
 * world (`mats.js v_`).
 */
export async function runInProcessBakeSession({ makeInput = null, quiet = true } = {}) {
  const t0 = performance.now();
  await installNodeWorldShims();

  const THREE = await import('three');
  const { BM, Kn, Sr, su, UM } = await import(pathToFileURL(path.join(SRC, 'game/common.js')).href);
  const { v_ } = await import(pathToFileURL(path.join(SRC, 'game/mats.js')).href);
  const { fv } = await import(pathToFileURL(path.join(SRC, 'game/props.js')).href);
  const { buildCampus } = await import(pathToFileURL(path.join(SRC, 'campus/index.js')).href);
  const { ARENAS } = await import(pathToFileURL(path.join(SRC, 'campus/hifi/arena.js')).href);
  const {
    bakeData,
    bakeRefusals,
    encodeBake: _eb,
  } = await import(pathToFileURL(path.join(SRC, 'net/bake-export.js')).href);
  void _eb;
  const { headroomClear } = await import(pathToFileURL(path.join(SRC, 'net/headroom.js')).href);

  const params = Object.fromEntries(new URLSearchParams(globalThis.location.search));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.1, 900);
  const viewCamera = new THREE.PerspectiveCamera(54, 16 / 9, 0.05, 50);

  const G = {
    THREE,
    params,
    events: BM(),
    rng: su(+(params.seed || 4207)),
    time: { t: 0, dt: 0, frame: 0, real: 0 },
    quality: UM('medium'),
    showcase: null,
    render: {
      renderer: {
        info: { render: { calls: 0, triangles: 0 }, memory: { geometries: 0, textures: 0 } },
        capabilities: { getMaxAnisotropy: () => 8 },
      },
      scene,
      camera,
      viewCamera,
      tune: {},
      onLevelReady: async () => {},
    },
    scene,
    camera,
    viewCamera,
    mats: Sr.mats(),
  };
  G.physics = v_(G);
  G.props = fv(G);
  globalThis.__G = G;

  const origLog = console.log;
  const origInfo = console.info;
  const origWarn = console.warn;
  const logs = [];
  if (quiet) {
    console.log = () => {};
    console.info = () => {};
    console.warn = (...a) => logs.push(a.map((x) => x?.message || String(x)).join(' '));
  }
  try {
    G.level = await buildCampus(G);
    G.physics.build();
  } finally {
    if (quiet) {
      console.log = origLog;
      console.info = origInfo;
      console.warn = origWarn;
    }
  }

  const env = { Kn, ARENAS };
  const refusals = bakeRefusals(G, env);
  if (refusals.length) {
    fail(`the pure-Node world refuses to bake: ${refusals.join('; ')}`);
  }

  const P = G.physics;
  const drop = P.boxes.filter((b) => b.tag === 'explosive' || b.tag === 'backdrop');
  for (const b of drop) P.removeBox(b);
  const data = bakeData(G, env);
  const raw = encodeBake(data);
  const counts = bakeCounts(data);
  const loadMs = performance.now() - t0;

  let probe = null;
  let probeInput = null;
  if (makeInput) {
    probeInput = makeInput(raw);
    if (probeInput) {
      const tp = performance.now();
      const V = THREE.Vector3;
      const nav = G.level.hifi.nav;
      const boxes = P.boxes;
      const r = runProbes(P, probeInput, {
        vec: (x, y, z) => new V(x, y, z),
        headroom: (p, radius, crouch, stand) => headroomClear(boxes, p, radius, crouch, stand),
        walkable: (x, z) => nav.isWalkable(x, z),
      });
      probe = { out: r.out, strings: r.strings, ms: performance.now() - tp };
    }
  }

  return {
    raw,
    meta: { bytes: raw.length, counts, dropped: drop.length },
    probe,
    probeInput,
    loadMs,
    logs,
  };
}

function runSubprocessBakeSession() {
  const tmpDir = mkdtempSync(path.join(tmpdir(), 'ft-bake-node-s2-'));
  const rawFile = path.join(tmpDir, 'session2.ftcb');
  try {
    const t0 = performance.now();
    const selfPath = fileURLToPath(import.meta.url);
    const r = spawnSync(process.execPath, [selfPath, `--worker-out=${rawFile}`], {
      cwd: ROOT,
      stdio: ['ignore', 'inherit', 'inherit'],
      env: process.env,
    });
    if (r.error) fail(`session 2 subprocess failed: ${r.error.message}`);
    if (r.status !== 0) fail(`session 2 subprocess exited with ${r.status}`);
    const raw = new Uint8Array(readFileSync(rawFile));
    return { raw, loadMs: performance.now() - t0 };
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

function readCommitted(outDir, required) {
  const gzPath = path.join(outDir, 'collision.bin.gz');
  const jsonPath = path.join(outDir, 'collision.json');
  const missing = [gzPath, jsonPath].filter((p) => !existsSync(p));
  if (missing.length) {
    if (required) {
      fail(`${missing.map(rel).join(' and ')} missing: run node tools/net/collision-bake-node.mjs`);
    }
    return null;
  }
  const problems = [];
  let json = null;
  let gz = null;
  let raw = null;
  try {
    json = JSON.parse(readFileSync(jsonPath, 'utf8'));
    gz = readFileSync(gzPath);
    raw = new Uint8Array(gunzipSync(gz));
    if (json.format !== 'FTCB') problems.push(`format ${json.format}`);
    if (json.version !== BAKE_VERSION) {
      problems.push(`version ${json.version}, expected ${BAKE_VERSION}`);
    }
    if (json.sha256 !== sha256(raw)) problems.push('sha256 does not match the unzipped bytes');
    if (json.sizes?.raw !== raw.length) {
      problems.push(`sizes.raw ${json.sizes?.raw} != ${raw.length}`);
    }
    if (json.sizes?.gz !== gz.length) {
      problems.push(`sizes.gz ${json.sizes?.gz} != ${gz.length}`);
    }
    if (!Object.hasOwn(ENCODINGS, json.terrainEncoding)) {
      problems.push(`terrainEncoding ${json.terrainEncoding}`);
    } else if (encodingName(raw) !== json.terrainEncoding) {
      problems.push(
        `terrainEncoding ${json.terrainEncoding} but the file holds ${encodingName(raw)}`,
      );
    }
    const counts = bakeCounts(decodeBake(raw));
    if (JSON.stringify(counts) !== JSON.stringify(json.counts)) {
      problems.push(`counts ${JSON.stringify(json.counts)} != ${JSON.stringify(counts)}`);
    }
  } catch (e) {
    problems.push(String(e?.message ?? e));
  }
  if (problems.length) {
    const msg = `the committed bake is inconsistent: ${problems.join('; ')}`;
    if (required) fail(`${msg}: run node tools/net/collision-bake-node.mjs`);
    console.warn(`warning: ${msg} (it will be replaced)`);
    return null;
  }
  return { json, gz, raw, gzPath, jsonPath };
}

function checkProbes(input, live, raw) {
  const world = loadBake(raw);
  const t = performance.now();
  const port = runProbes(world, input, {
    vec: (x, y, z) => ({ x, y, z }),
    headroom: (p, radius, crouch, stand) => world.headroom(p, radius, crouch, stand),
    walkable: (x, z) => (world.level?.nav ? navWalkable(world.level.nav, x, z) : false),
  });
  const portMs = performance.now() - t;
  const { stats, failures } = compareProbes(input, live, port, TOLERANCE);
  console.log(`probes against the live world (tolerance ${TOLERANCE * 1000} mm):`);
  let total = 0;
  let exact = 0;
  let maxErr = 0;
  for (const [name, s] of Object.entries(stats)) {
    total += s.n;
    exact += s.exact;
    maxErr = Math.max(maxErr, s.maxErr);
    const bad = s.n - s.ok;
    console.log(
      `  ${name.padEnd(9)} ${String(s.n).padStart(6)}  exact ${String(s.exact).padStart(6)}  max error ${s.maxErr.toExponential(2)}${bad ? `  FAILED ${bad}` : ''}`,
    );
  }
  console.log(
    `  all       ${String(total).padStart(6)}  exact ${String(exact).padStart(6)}  max error ${maxErr.toExponential(2)}  (live ${secs(live.ms)}, port ${secs(portMs)})`,
  );
  if (failures.length) {
    for (const o of failures.slice(0, 10)) console.log(describeProbe(input, live, port, o));
    fail(`${failures.length} probes disagree with the live world`);
  }
  return { total, exact, maxErr };
}

/**
 * Verifies two decoded bakes represent the exact same world: bit-identical terrain (all 4.57M
 * nodes), nav grid (all 5.55M cells), spawns, arenas, bounds, grid, box count/order/tags/surfaces/
 * flags, and box float64 coordinates within `coordEps` (default 1e-11 m, allowing the ~1.5e-13 m
 * Darwin-arm64 vs glibc-x86_64 libm sin/cos rounding on ctx-massing roof angles while rejecting any
 * real geometry change).
 */
export function compareDecodedBakesCrossLibm(a, b, coordEps = 1e-11) {
  const failRes = (maxCoordDiff = Infinity) => ({
    ok: false,
    maxCoordDiff,
    differingBoxes: 0,
    differingBoxIndices: [],
  });
  for (const k of ['groundY', 'seaY', 'quayX', 'terrainMinY', 'terrainMaxY', 'groundSurface']) {
    if (!Object.is(a[k], b[k])) return failRes();
  }
  for (const c of ['min', 'max']) {
    for (const k of ['x', 'y', 'z']) {
      if (Math.abs(a.bounds[c][k] - b.bounds[c][k]) > coordEps) {
        return failRes();
      }
    }
  }
  for (const k of ['x0', 'z0', 'w', 'h']) {
    if (!Object.is(a.grid[k], b.grid[k])) return failRes();
  }
  if (a.boxes.length !== b.boxes.length) return failRes();

  const nonBoxDiffs = diffBakes({ ...a, boxes: [] }, { ...b, boxes: [] }).filter(
    (line) => !line.startsWith('grid.'),
  );
  if (nonBoxDiffs.length > 0) return failRes();

  let maxCoordDiff = 0;
  let differingBoxes = 0;
  const differingBoxIndices = [];
  for (let i = 0; i < a.boxes.length; i++) {
    const x = a.boxes[i];
    const y = b.boxes[i];
    if (
      x.surface !== y.surface ||
      x.tag !== y.tag ||
      x.noNav !== y.noNav ||
      x.hitOnly !== y.hitOnly ||
      x.playerOnly !== y.playerOnly ||
      Boolean(x.poly) !== Boolean(y.poly) ||
      (x.poly?.length ?? 0) !== (y.poly?.length ?? 0)
    ) {
      return failRes();
    }
    let boxDiff = 0;
    for (const d of [
      Math.abs(x.min.x - y.min.x),
      Math.abs(x.min.y - y.min.y),
      Math.abs(x.min.z - y.min.z),
      Math.abs(x.max.x - y.max.x),
      Math.abs(x.max.y - y.max.y),
      Math.abs(x.max.z - y.max.z),
    ]) {
      if (!Number.isFinite(d) || d > coordEps) return failRes(d);
      if (d > boxDiff) boxDiff = d;
    }
    if (x.poly) {
      for (let k = 0; k < x.poly.length; k++) {
        const d = Math.abs(x.poly[k] - y.poly[k]);
        if (!Number.isFinite(d) || d > coordEps) return failRes(d);
        if (d > boxDiff) boxDiff = d;
      }
    }
    if (boxDiff > 0) {
      differingBoxes++;
      differingBoxIndices.push(i);
    }
    if (boxDiff > maxCoordDiff) maxCoordDiff = boxDiff;
  }
  return { ok: true, maxCoordDiff, differingBoxes, differingBoxIndices };
}

function distPointToSeg2D(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 0) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function distToHorizontalBoxEdge(box, x, z) {
  if (box.poly && box.poly.length >= 6) {
    let best = Infinity;
    const p = box.poly;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const d = distPointToSeg2D(x, z, p[j], p[j + 1], p[i], p[i + 1]);
      if (d < best) best = d;
    }
    return best;
  }
  return Math.min(
    Math.abs(x - box.min.x),
    Math.abs(x - box.max.x),
    Math.abs(z - box.min.z),
    Math.abs(z - box.max.z),
  );
}

function segmentIntersectsAabb(ox, oy, oz, dx, dy, dz, tMax, minX, minY, minZ, maxX, maxY, maxZ) {
  let t0 = 0;
  let t1 = tMax;
  const axes = [
    [ox, dx, minX, maxX],
    [oy, dy, minY, maxY],
    [oz, dz, minZ, maxZ],
  ];
  for (const [o, d, lo, hi] of axes) {
    if (Math.abs(d) < 1e-18) {
      if (o < lo || o > hi) return false;
      continue;
    }
    let ta = (lo - o) / d;
    let tb = (hi - o) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t0 > t1) return false;
  }
  return true;
}

function probeTouchesDifferingBox(rec, boxA, boxB, edgeEps) {
  const minX = Math.min(boxA.min.x, boxB.min.x) - edgeEps;
  const maxX = Math.max(boxA.max.x, boxB.max.x) + edgeEps;
  const minY = Math.min(boxA.min.y, boxB.min.y) - edgeEps;
  const maxY = Math.max(boxA.max.y, boxB.max.y) + edgeEps;
  const minZ = Math.min(boxA.min.z, boxB.min.z) - edgeEps;
  const maxZ = Math.max(boxA.max.z, boxB.max.z) + edgeEps;
  const kind = rec[0];

  if (kind === PROBE_GROUND) {
    const x = rec[1];
    const z = rec[2];
    const maxYCut = rec[3];
    if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
    return (
      Math.abs(maxYCut - boxA.max.y) <= edgeEps ||
      Math.abs(maxYCut - boxB.max.y) <= edgeEps ||
      distToHorizontalBoxEdge(boxA, x, z) <= edgeEps ||
      distToHorizontalBoxEdge(boxB, x, z) <= edgeEps
    );
  }
  if (kind === PROBE_HEADROOM) {
    const [x, y, z, r, crouchH, standH] = [rec[1], rec[2], rec[3], rec[4], rec[5], rec[6]];
    return (
      x >= minX - r &&
      x <= maxX + r &&
      z >= minZ - r &&
      z <= maxZ + r &&
      y + standH >= minY &&
      y + crouchH <= maxY
    );
  }
  if (kind === PROBE_RAY) {
    return segmentIntersectsAabb(
      rec[1],
      rec[2],
      rec[3],
      rec[4],
      rec[5],
      rec[6],
      rec[7],
      minX,
      minY,
      minZ,
      maxX,
      maxY,
      maxZ,
    );
  }
  if (kind === PROBE_LOS) {
    return segmentIntersectsAabb(
      rec[1],
      rec[2],
      rec[3],
      rec[4] - rec[1],
      rec[5] - rec[2],
      rec[6] - rec[3],
      1,
      minX,
      minY,
      minZ,
      maxX,
      maxY,
      maxZ,
    );
  }
  if (kind === PROBE_MOVE || kind === PROBE_WALK) {
    const steps = kind === PROBE_WALK ? Math.max(1, rec[11]) : 1;
    const spanT = rec[7] * steps;
    const r = rec[8];
    const h = rec[9] + (rec[10] ? 0.42 : 0);
    const x0 = Math.min(rec[1], rec[1] + rec[4] * spanT) - r;
    const x1 = Math.max(rec[1], rec[1] + rec[4] * spanT) + r;
    const z0 = Math.min(rec[3], rec[3] + rec[6] * spanT) - r;
    const z1 = Math.max(rec[3], rec[3] + rec[6] * spanT) + r;
    const y0 = Math.min(rec[2], rec[2] + rec[5] * spanT) - 20 * spanT * spanT;
    const y1 = Math.max(rec[2], rec[2] + rec[5] * spanT) + h;
    return x1 >= minX && x0 <= maxX && z1 >= minZ && z0 <= maxZ && y1 >= minY && y0 <= maxY;
  }
  return false;
}

function makePerturbations(rec, e) {
  const kind = rec[0];
  const list = [];
  const add = (mut) => {
    const copy = new Float64Array(rec);
    mut(copy);
    list.push(copy);
  };
  if (kind === PROBE_GROUND) {
    for (const dm of [e, -e]) add((c) => (c[3] += dm));
    for (const [dx, dz] of [
      [e, 0],
      [-e, 0],
      [0, e],
      [0, -e],
      [e, e],
      [-e, -e],
      [e, -e],
      [-e, e],
    ]) {
      add((c) => {
        c[1] += dx;
        c[2] += dz;
      });
    }
  } else if (kind === PROBE_RAY) {
    for (const [dx, dy, dz] of [
      [e, 0, 0],
      [-e, 0, 0],
      [0, e, 0],
      [0, -e, 0],
      [0, 0, e],
      [0, 0, -e],
    ]) {
      add((c) => {
        c[1] += dx;
        c[2] += dy;
        c[3] += dz;
      });
    }
    for (const dm of [e, -e]) add((c) => (c[7] += dm));
  } else if (kind === PROBE_LOS) {
    for (const [dx, dy, dz] of [
      [e, 0, 0],
      [-e, 0, 0],
      [0, e, 0],
      [0, -e, 0],
      [0, 0, e],
      [0, 0, -e],
    ]) {
      add((c) => {
        c[1] += dx;
        c[2] += dy;
        c[3] += dz;
        c[4] += dx;
        c[5] += dy;
        c[6] += dz;
      });
    }
  } else if (kind === PROBE_HEADROOM) {
    for (const [dx, dy, dz] of [
      [e, 0, 0],
      [-e, 0, 0],
      [0, e, 0],
      [0, -e, 0],
      [0, 0, e],
      [0, 0, -e],
    ]) {
      add((c) => {
        c[1] += dx;
        c[2] += dy;
        c[3] += dz;
      });
    }
    for (const dr of [e, -e]) add((c) => (c[4] += dr));
  } else if (kind === PROBE_MOVE || kind === PROBE_WALK) {
    for (const [dx, dy, dz] of [
      [e, 0, 0],
      [-e, 0, 0],
      [0, e, 0],
      [0, -e, 0],
      [0, 0, e],
      [0, 0, -e],
    ]) {
      add((c) => {
        c[1] += dx;
        c[2] += dy;
        c[3] += dz;
      });
    }
  }
  return list;
}

function makeWorldProbeHooks(world) {
  return {
    vec: (x, y, z) => ({ x, y, z }),
    headroom: (p, radius, crouch, stand) => world.headroom(p, radius, crouch, stand),
    walkable: (x, z) => (world.level?.nav ? navWalkable(world.level.nav, x, z) : false),
  };
}

/**
 * Verifies probes between `live` (generated on `freshRaw`'s libm) and `committedRaw` after
 * `compareDecodedBakesCrossLibm` has already verified all non-box data is bit-identical and box
 * coordinates differ by <= 1e-11 m. Any probe disagreement must BOTH touch within `edgeEps`
 * (1e-9 m) of a differing box AND reconcile across a `±edgeEps` perturbation; otherwise throws
 * `BakeFailure`.
 */
export function checkCrossLibmProbes(
  input,
  live,
  freshRaw,
  committedRaw,
  freshData,
  committedData,
  differingBoxIndices,
  { tolerance = TOLERANCE, edgeEps = 1e-9 } = {},
) {
  const committedWorld = loadBake(committedRaw);
  const committedHooks = makeWorldProbeHooks(committedWorld);
  const port = runProbes(committedWorld, input, committedHooks);
  const { failures } = compareProbes(input, live, port, tolerance);
  if (failures.length === 0) return { grazingCount: 0 };

  const freshWorld = loadBake(freshRaw);
  const freshHooks = makeWorldProbeHooks(freshWorld);
  const unexplained = [];
  const grazing = [];

  for (const o of failures) {
    const rec = input.subarray(o, o + PROBE_STRIDE);
    let touchedBox = -1;
    for (const idx of differingBoxIndices) {
      if (probeTouchesDifferingBox(rec, freshData.boxes[idx], committedData.boxes[idx], edgeEps)) {
        touchedBox = idx;
        break;
      }
    }
    if (touchedBox < 0) {
      unexplained.push(o);
      continue;
    }
    const liveSingle = {
      out: live.out.subarray(o, o + PROBE_STRIDE),
      strings: live.strings,
    };
    let reconciled = false;
    for (const pert of makePerturbations(rec, edgeEps)) {
      const pf = runProbes(freshWorld, pert, freshHooks);
      const pc = runProbes(committedWorld, pert, committedHooks);
      if (
        compareProbes(pert, pf, pc, tolerance).failures.length === 0 &&
        compareProbes(pert, liveSingle, pc, tolerance).failures.length === 0
      ) {
        reconciled = true;
        break;
      }
    }
    if (reconciled) {
      grazing.push({ offset: o, boxIndex: touchedBox });
    } else {
      unexplained.push(o);
    }
  }

  if (unexplained.length > 0) {
    for (const o of unexplained.slice(0, 10)) console.log(describeProbe(input, live, port, o));
    fail(`${unexplained.length} probes disagree with committed bake`);
  }

  console.log(
    `cross-libm grazing-edge probes: ${grazing.length} verified (within ${edgeEps.toExponential(0)} m of a <= 1e-11 m libm box edge)`,
  );
  return { grazingCount: grazing.length, grazing };
}

function printDiff(lines) {
  for (const l of lines.slice(0, 40)) console.log(`  ${l}`);
  if (lines.length > 40) console.log(`  ... ${lines.length - 40} more`);
}

export async function runCollisionBakeNode(opts) {
  if (opts.workerOut) {
    const s = await runInProcessBakeSession({ makeInput: null });
    writeFileSync(opts.workerOut, s.raw);
    return { sha256: sha256(s.raw) };
  }

  const t0 = performance.now();
  const gzPath = path.join(opts.outDir, 'collision.bin.gz');
  const jsonPath = path.join(opts.outDir, 'collision.json');
  const committed = readCommitted(opts.outDir, opts.check);

  const probeOpts = { probes: opts.probes, walks: opts.walks, seed: opts.seed };
  const makeInput = (raw) => {
    if (!opts.probes && !opts.walks) return null;
    return makeProbes(decodeBake(raw), loadBake(raw), probeOpts);
  };

  const s1 = await runInProcessBakeSession({ makeInput });
  const data = decodeBake(s1.raw);
  const counts = bakeCounts(data);
  if (JSON.stringify(counts) !== JSON.stringify(s1.meta.counts)) {
    fail(`decoded counts ${JSON.stringify(counts)} != exported ${JSON.stringify(s1.meta.counts)}`);
  }
  console.log(
    `session 1 (pure Node): ready in ${secs(s1.loadMs)}; ${num(counts.boxes)} boxes (${num(counts.prisms)} prisms, ${num(counts.polyCoords)} footprint coordinates), ${counts.strings} strings, ${num(counts.terrainNodes)} terrain nodes, ${num(counts.navCells)} nav cells, ${counts.spawns} spawns, ${counts.arenas} arenas; dropped ${s1.meta.dropped} boxes`,
  );

  const exportedEncoding = encodingName(s1.raw);
  const reencoded = encodeBake(data, { terrainEncoding: ENCODINGS[exportedEncoding] });
  if (!sameBytes(reencoded, s1.raw)) {
    fail('encodeBake(decodeBake(bytes)) does not give the bytes back');
  }

  if (opts.check) {
    const enc = committed.json.terrainEncoding;
    const fresh = encodeBake(data, { terrainEncoding: ENCODINGS[enc] });
    const exactMatch = sameBytes(fresh, committed.raw);
    let committedData = null;
    let cross = null;
    if (!exactMatch) {
      committedData = decodeBake(committed.raw);
      cross = opts.strictBytes
        ? { ok: false, maxCoordDiff: Infinity, differingBoxes: 0, differingBoxIndices: [] }
        : compareDecodedBakesCrossLibm(committedData, data);
      if (!cross.ok) {
        console.log(`a fresh pure-Node bake differs from ${rel(gzPath)}:`);
        printDiff(diffBakes(committedData, data));
        fail('the collision bake is stale: run node tools/net/collision-bake-node.mjs');
      }
      console.log(
        `cross-arch libm check: terrain/nav/spawns/arenas bit-identical; ${cross.differingBoxes}/${counts.boxes} roof boxes within ${cross.maxCoordDiff.toExponential(2)} m (<= 1e-11 m)`,
      );
    }
    let probeStats = null;
    if (s1.probe) {
      probeStats = checkProbes(s1.probeInput, s1.probe, fresh);
      if (!exactMatch && cross?.ok) {
        const crossRes = checkCrossLibmProbes(
          s1.probeInput,
          s1.probe,
          fresh,
          committed.raw,
          data,
          committedData,
          cross.differingBoxIndices,
        );
        probeStats = { ...probeStats, crossLibmGrazing: crossRes.grazingCount };
      }
    }
    console.log(
      `ok: ${rel(gzPath)} is current (sha256 ${committed.json.sha256}) in ${secs(performance.now() - t0)}`,
    );
    return { sha256: committed.json.sha256, exactMatch, counts, probeStats };
  }

  if (!opts.once) {
    const s2 = runSubprocessBakeSession();
    if (!sameBytes(s1.raw, s2.raw)) {
      console.log('the two pure-Node sessions exported different bakes:');
      printDiff(diffBakes(data, decodeBake(s2.raw)));
      fail('the pure-Node bake is not deterministic');
    }
    console.log(`session 2 (pure Node subprocess): ready in ${secs(s2.loadMs)}; identical bytes`);
  }

  const q16able =
    data.terrain?.q16 != null && (data.terrain.levels ?? []).every((l) => l.q16 != null);
  const variants = Object.entries(ENCODINGS)
    .filter(([name]) => name !== 'q16' || q16able)
    .map(([name, e]) => {
      const raw = encodeBake(data, { terrainEncoding: e });
      return { name, raw, gz: gzipSync(raw, { level: 9 }) };
    });

  for (const v of variants) {
    const back = decodeBake(v.raw);
    if (
      diffBakes(data, back).length ||
      !sameBytes(encodeBake(back, { terrainEncoding: ENCODINGS[v.name] }), v.raw)
    ) {
      fail(`the ${v.name} encoding does not round-trip`);
    }
  }

  const pick = variants.reduce((p, q) => (q.gz.length < p.gz.length ? q : p));
  console.log(
    `encodings: ${variants.map((v) => `${v.name} raw ${num(v.raw.length)} B, gz ${num(v.gz.length)} B`).join('; ')} -> ${pick.name}`,
  );
  const probeStats = s1.probe ? checkProbes(s1.probeInput, s1.probe, pick.raw) : null;

  const sha = sha256(pick.raw);
  if (committed && committed.json.sha256 === sha) {
    console.log(`unchanged: ${rel(gzPath)} already holds this bake (sha256 ${sha})`);
  } else {
    mkdirSync(opts.outDir, { recursive: true });
    const json = {
      format: 'FTCB',
      version: BAKE_VERSION,
      sha256: sha,
      terrainEncoding: pick.name,
      counts,
      sizes: { raw: pick.raw.length, gz: pick.gz.length },
    };
    writeFileSync(gzPath, pick.gz);
    writeFileSync(jsonPath, `${JSON.stringify(json, null, 2)}\n`);
    console.log(
      `wrote ${rel(gzPath)} (${num(pick.gz.length)} B) and ${rel(jsonPath)}; sha256 ${sha}`,
    );
  }
  if (!probeStats) console.warn('warning: no probes were run (--probes=0 --walks=0)');
  console.log(`done in ${secs(performance.now() - t0)}`);
  return { sha256: sha, counts, probeStats };
}

const isMain =
  process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url;
if (isMain) {
  try {
    const opts = parseBakeNodeArgs(process.argv.slice(2));
    await runCollisionBakeNode(opts);
    // Cleanly exit once complete (module timers/setTimeouts from THREE loaders shouldn't keep Node open)
    process.exit(0);
  } catch (e) {
    if (e instanceof BakeFailure) {
      console.error(`FAIL: ${e.message}`);
      process.exit(1);
    }
    throw e;
  }
}
