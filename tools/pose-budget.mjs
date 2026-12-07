#!/usr/bin/env node
// Headless draw-call, triangle, geometry, texture, and shader-program regression gate at 12 fixed
// campus hotspot poses at Medium tier (V-PERF-008, V-PERF-024).
//
// Default mode runs in pure Node (zero Chrome, zero GPU — safe on shared servers like data.cs.purdue.edu),
// loading the full campus level via packages/saltline/src/campus/hifi/index.js with the same module-loader
// and asset shims as tools/cpu-check.mjs. Pass --browser or --swiftshader on GPU/Chrome verifier machines.
//
// Usage:
//   node tools/pose-budget.mjs                     # compare 12 poses against tools/pose-budget-baseline.json
//   node tools/pose-budget.mjs --update-baseline   # write tools/pose-budget-baseline.json
//   node tools/pose-budget.mjs --strict-v-perf-024 # also fail exit code if V-PERF-024 absolute caps exceeded
//   node tools/pose-budget.mjs --json              # emit machine-readable JSON report

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as nodeModule from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';

const THIS_FILE = fileURLToPath(import.meta.url);
const ROOT = path.resolve(path.dirname(THIS_FILE), '..');
const SALT = path.join(ROOT, 'packages/saltline');
const SRC = path.join(SALT, 'src');
const PUB = path.join(SALT, 'public');

export const DEFAULT_BASELINE_PATH = path.join(ROOT, 'tools/pose-budget-baseline.json');

/**
 * 12 fixed hotspot poses spanning the campus core, academic/engineering malls, residence halls,
 * athletics venues, Chauncey retail district, and Purdue University Airport (KLAF).
 */
export const HOTSPOT_POSES = [
  {
    id: 'walc',
    label: 'WALC Plaza & Colonnade',
    x: 27,
    eye: 1.7,
    z: -5,
    tx: 48,
    ty: 8,
    tz: -8,
    fov: 70,
  },
  {
    id: 'belltower',
    label: 'Purdue Bell Tower Plaza',
    x: 14,
    eye: 1.7,
    z: 22,
    tx: 0,
    ty: 24,
    tz: 0.7,
    fov: 70,
  },
  {
    id: 'union',
    label: 'Purdue Memorial Union',
    x: 250.9,
    eye: 1.7,
    z: 345,
    tx: 250.9,
    ty: 12,
    tz: 295,
    fov: 60,
  },
  {
    id: 'stewart',
    label: 'Stewart Center & Memorial Mall',
    x: 34,
    eye: 1.7,
    z: 249.5,
    tx: 51,
    ty: 6.2,
    tz: 251.5,
    fov: 65,
  },
  {
    id: 'mackey',
    label: 'Mackey Arena SW Plaza',
    x: -226,
    eye: 1.7,
    z: -590,
    tx: -205,
    ty: 1,
    tz: -618,
    fov: 75,
  },
  {
    id: 'slayter',
    label: 'Slayter Center of Performing Arts',
    x: -772,
    eye: 1.7,
    z: -575,
    tx: -721,
    ty: -4,
    tz: -510,
    fov: 70,
  },
  {
    id: 'cary-quad',
    label: 'Cary Quadrangle Forecourt',
    x: -330,
    eye: 1.7,
    z: -478,
    tx: -330,
    ty: 8,
    tz: -530,
    fov: 70,
  },
  {
    id: 'bechtel',
    label: 'Bechtel Innovation Design Center',
    x: -432,
    eye: 1.7,
    z: 4,
    tx: -402,
    ty: 6.5,
    tz: -18,
    fov: 70,
  },
  {
    id: 'armory',
    label: 'Purdue Armory South Front',
    x: -187,
    eye: 1.7,
    z: -10,
    tx: -187,
    ty: 6,
    tz: -40,
    fov: 70,
  },
  {
    id: 'ross-ade',
    label: 'Ross-Ade Stadium West Tower',
    x: -480,
    eye: 1.7,
    z: -760,
    tx: -368,
    ty: 8,
    tz: -793,
    fov: 70,
  },
  {
    id: 'chauncey',
    label: 'Chauncey Hill & State Street',
    x: 590,
    eye: 1.7,
    z: 448,
    tx: 635,
    ty: 5,
    tz: 442,
    fov: 70,
  },
  {
    id: 'airport-terminal',
    label: 'Purdue University Airport Terminal',
    x: -1495,
    eye: 1.7,
    z: 1190,
    tx: -1460,
    ty: 5,
    tz: 1225,
    fov: 70,
  },
];

/** V-PERF-024 absolute Medium rendering budgets. */
export const V_PERF_024_LIMITS = {
  mainDraws: 800,
  shadowDraws: 250,
  triangles: 3_000_000,
  maxLayerTriangles: 500_000,
};

function pctDelta(cur, base) {
  if (!Number.isFinite(base) || base <= 0) return cur > 0 ? Infinity : 0;
  return ((cur - base) / base) * 100;
}

/**
 * Compare measured 12-pose counts against a stored baseline JSON.
 * Fails (ok: false) if any pose is missing or increases mainDraws or triangles by > maxIncreasePct%
 * (default 10%, V-PERF-008). Also evaluates each pose against V-PERF-024 absolute Medium caps,
 * failing when strictVPerf024 is true.
 */
export function comparePoseBudgets(
  measured,
  baseline,
  { maxIncreasePct = 10, strictVPerf024 = false, limits = V_PERF_024_LIMITS } = {},
) {
  const failures = [];
  const vPerf024Warnings = [];
  const posesReport = {};
  const factor = 1 + maxIncreasePct / 100;

  if (!measured || typeof measured !== 'object' || !measured.poses) {
    return {
      ok: false,
      maxIncreasePct,
      strictVPerf024,
      failures: ['measured pose report is missing .poses'],
      vPerf024Warnings: [],
      poses: {},
    };
  }
  if (!baseline || typeof baseline !== 'object' || !baseline.poses) {
    return {
      ok: false,
      maxIncreasePct,
      strictVPerf024,
      failures: ['baseline JSON is missing .poses'],
      vPerf024Warnings: [],
      poses: {},
    };
  }

  if (
    measured.determinismOk === false ||
    (Array.isArray(measured.determinismDiffs) && measured.determinismDiffs.length > 0)
  ) {
    const detail =
      Array.isArray(measured.determinismDiffs) && measured.determinismDiffs.length > 0
        ? measured.determinismDiffs.join('; ')
        : 'determinismOk === false';
    failures.push(`[determinism] non-deterministic pose measurement: ${detail}`);
  }

  const expectedIds = HOTSPOT_POSES.map((p) => p.id);
  for (const id of expectedIds) {
    const cur = measured.poses[id];
    const base = baseline.poses[id];
    if (!cur) {
      failures.push(`[${id}] missing from measured poses`);
      continue;
    }
    if (!base) {
      failures.push(`[${id}] missing from baseline poses`);
      continue;
    }

    const poseFailures = [];
    const maxMainDrawsAllowed = base.mainDraws * factor;
    const maxTrianglesAllowed = base.triangles * factor;
    const drawsDeltaPct = pctDelta(cur.mainDraws, base.mainDraws);
    const trianglesDeltaPct = pctDelta(cur.triangles, base.triangles);

    if (cur.mainDraws > maxMainDrawsAllowed + 1e-6) {
      const msg = `[${id}] mainDraws ${cur.mainDraws} exceeds baseline ${base.mainDraws} by +${drawsDeltaPct.toFixed(1)}% (limit +${maxIncreasePct}%, max ${Math.floor(maxMainDrawsAllowed)})`;
      poseFailures.push(msg);
      failures.push(msg);
    }
    if (cur.triangles > maxTrianglesAllowed + 1e-6) {
      const msg = `[${id}] triangles ${cur.triangles} exceeds baseline ${base.triangles} by +${trianglesDeltaPct.toFixed(1)}% (limit +${maxIncreasePct}%, max ${Math.floor(maxTrianglesAllowed)})`;
      poseFailures.push(msg);
      failures.push(msg);
    }

    const absExceeded = [];
    if (cur.mainDraws > limits.mainDraws) {
      absExceeded.push(`mainDraws ${cur.mainDraws} > ${limits.mainDraws}`);
    }
    if (cur.shadowDraws > limits.shadowDraws) {
      absExceeded.push(`shadowDraws ${cur.shadowDraws} > ${limits.shadowDraws}`);
    }
    if (cur.triangles > limits.triangles) {
      absExceeded.push(`triangles ${cur.triangles} > ${limits.triangles}`);
    }
    if (cur.maxLayerTriangles > limits.maxLayerTriangles) {
      absExceeded.push(
        `maxLayerTriangles ${cur.maxLayerTriangles} (${cur.maxLayerName || 'layer'}) > ${limits.maxLayerTriangles}`,
      );
    }
    if (absExceeded.length > 0) {
      const warn = `[${id}] V-PERF-024 target exceeded: ${absExceeded.join('; ')}`;
      vPerf024Warnings.push(warn);
      if (strictVPerf024) {
        poseFailures.push(warn);
        failures.push(warn);
      }
    }

    posesReport[id] = {
      id,
      ok: poseFailures.length === 0,
      vPerf024Ok: absExceeded.length === 0,
      mainDraws: cur.mainDraws,
      baselineMainDraws: base.mainDraws,
      drawsDeltaPct: +drawsDeltaPct.toFixed(2),
      shadowDraws: cur.shadowDraws,
      baselineShadowDraws: base.shadowDraws,
      triangles: cur.triangles,
      baselineTriangles: base.triangles,
      trianglesDeltaPct: +trianglesDeltaPct.toFixed(2),
      maxLayerTriangles: cur.maxLayerTriangles,
      maxLayerName: cur.maxLayerName,
      geometries: cur.geometries,
      baselineGeometries: base.geometries,
      textures: cur.textures,
      baselineTextures: base.textures,
      programs: cur.programs,
      baselinePrograms: base.programs,
      vPerf024Exceeded: absExceeded,
      failures: poseFailures,
    };
  }

  return {
    ok: failures.length === 0,
    maxIncreasePct,
    strictVPerf024,
    failures,
    vPerf024Warnings,
    poses: posesReport,
  };
}

// ---------------------------------------------------------------- pure-Node loader & shims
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

let nodeEnvInstalled = false;
const asyncLoadTracker = { active: 0 };

async function installNodeWorldShims() {
  if (nodeEnvInstalled) return import('three');
  nodeEnvInstalled = true;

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
      s = s.replace(/import\\.meta\\.glob\\(\\s*(['"\`])([^'"\`]+)\\1\\s*(?:,\\s*(\\{[^)]*\\}))?\\s*\\)/g, (_, _q, pat, opts) => glob(url, pat, opts));
      s = s.replace(/import\\.meta\\.glob\\(/g, '((..._a) => ({}))(');
      s = s.replace(/import\\.meta\\.env/g, ENV);
    }
    return { format: 'module', shortCircuit: true, source: s };
  }
  return next(url, ctx);
}`;
  const HOOK_DATA = {
    srcUrl: `${pathToFileURL(SRC).href}/`,
    anchor: pathToFileURL(path.join(SRC, 'campus/index.js')).href,
  };
  const { registerHooks, register } = nodeModule;
  if (typeof registerHooks === 'function') {
    const h = await import(
      `data:text/javascript,${encodeURIComponent(HOOK.replace(/export async function/g, 'export function'))}`
    );
    h.initialize(HOOK_DATA);
    registerHooks({ resolve: h.resolve, load: h.load });
  } else {
    register(`data:text/javascript,${encodeURIComponent(HOOK)}`, {
      parentURL: import.meta.url,
      data: HOOK_DATA,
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
      classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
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
  globalThis.location ??= {
    search: '?eager=1&q=medium&prewarm=0&probes=0&texhold=0',
    href: 'http://localhost/?eager=1&q=medium&prewarm=0&probes=0&texhold=0',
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
    activeElement: null,
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: noop,
    removeEventListener: noop,
  };
  globalThis.requestAnimationFrame ??= (f) => setTimeout(() => f(performance.now()), 0);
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
      return Object.assign(bm, {
        width: buf.readUInt16LE(6),
        height: buf.readUInt16LE(8),
      });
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

  const THREE = await import('three');
  const fullUrl = (loader, url) => loader.manager.resolveURL((loader.path || '') + url);
  THREE.ImageLoader.prototype.load = function (url, onLoad, _p, onError) {
    const resolved = fullUrl(this, url);
    const file = pubPath(resolved);
    const img = { width: 4, height: 4, data: new Uint8Array(64), complete: true, src: resolved };
    asyncLoadTracker.active++;
    if (file && !existsSync(file)) {
      later(() => {
        try {
          onError?.(new Error(`missing ${resolved}`));
        } finally {
          asyncLoadTracker.active = Math.max(0, asyncLoadTracker.active - 1);
        }
      });
      return img;
    }
    later(() => {
      try {
        onLoad?.(img);
      } finally {
        asyncLoadTracker.active = Math.max(0, asyncLoadTracker.active - 1);
      }
    });
    return img;
  };
  THREE.FileLoader.prototype.load = function (url, onLoad, _p, onError) {
    const resolved = fullUrl(this, url);
    const file = pubPath(resolved);
    asyncLoadTracker.active++;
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
      } finally {
        asyncLoadTracker.active = Math.max(0, asyncLoadTracker.active - 1);
      }
    });
  };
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
      const s = String(url);
      this._src = s;
      const file = pubPath(s);
      asyncLoadTracker.active++;
      later(() => {
        try {
          this.complete = true;
          if (file && !existsSync(file)) this.onerror?.(new Error(`missing ${s}`));
          else this.onload?.({ target: this });
        } finally {
          asyncLoadTracker.active = Math.max(0, asyncLoadTracker.active - 1);
        }
      });
    }
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    asyncLoadTracker.active++;
    try {
      const url = typeof input === 'string' ? input : (input?.url ?? String(input));
      if (/^https?:|^data:/.test(url) && !/^https?:\/\/localhost/.test(url)) {
        return await realFetch(input, init);
      }
      const file = pubPath(url);
      if (!file || !existsSync(file)) return new Response('not found', { status: 404 });
      return new Response(readFileSync(file), { status: 200 });
    } finally {
      asyncLoadTracker.active = Math.max(0, asyncLoadTracker.active - 1);
    }
  };

  return THREE;
}

// ---------------------------------------------------------------- scene counting helpers
const TEX_PROPS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'alphaMap',
  'emissiveMap',
  'bumpMap',
  'displacementMap',
  'envMap',
  'lightMap',
  'specularMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
];

function collectMaterialTextures(mat, outSet) {
  if (!mat) return;
  for (const k of TEX_PROPS) {
    const v = mat[k];
    if (v?.isTexture) outSet.add(v);
  }
  if (mat.uniforms) {
    for (const k of Object.keys(mat.uniforms)) {
      const v = mat.uniforms[k]?.value;
      if (v?.isTexture) outSet.add(v);
    }
  }
}

function programSignature(mat, obj) {
  let custom = '';
  try {
    if (typeof mat.customProgramCacheKey === 'function') {
      custom = String(mat.customProgramCacheKey());
    } else if (Object.hasOwn(mat, 'onBeforeCompile') && typeof mat.onBeforeCompile === 'function') {
      custom = Function.prototype.toString.call(mat.onBeforeCompile);
    }
  } catch {
    custom = 'err';
  }
  const defs = mat.defines
    ? Object.keys(mat.defines)
        .sort()
        .map((k) => `${k}=${mat.defines[k]}`)
        .join(',')
    : '';
  const maps = TEX_PROPS.filter((k) => !!mat[k]).join(',');
  const raw =
    mat.isShaderMaterial || mat.isRawShaderMaterial
      ? `${mat.vertexShader || ''}::${mat.fragmentShader || ''}`
      : '';
  return [
    mat.type || 'Material',
    obj.isInstancedMesh ? 'inst' : 'std',
    mat.vertexColors ? 'vc' : '',
    mat.flatShading ? 'flat' : '',
    mat.transparent ? 'tr' : '',
    mat.alphaTest > 0 ? 'at' : '',
    mat.side ?? 0,
    mat.fog ? 'fog' : '',
    mat.toneMapped ? 'tm' : '',
    maps,
    defs,
    custom,
    raw,
  ].join('|');
}

function effectiveVertexCount(geometry) {
  const rawCount = geometry.index
    ? geometry.index.count
    : (geometry.attributes?.position?.count ?? 0);
  if (rawCount <= 0) return { start: 0, end: 0, count: 0 };
  const drStart = Math.max(0, geometry.drawRange?.start ?? 0);
  const drCount = geometry.drawRange?.count ?? Infinity;
  const end = Number.isFinite(drCount)
    ? Math.min(rawCount, drStart + Math.max(0, drCount))
    : rawCount;
  return { start: drStart, end, count: Math.max(0, end - drStart) };
}

function objectDrawStats(obj) {
  const g = obj.geometry;
  if (!g) return { draws: 0, triangles: 0, materials: [] };
  if (obj.isInstancedMesh && obj.count <= 0) return { draws: 0, triangles: 0, materials: [] };
  const instCount = obj.isInstancedMesh
    ? obj.count
    : g.isInstancedBufferGeometry
      ? (g.instanceCount ?? 1)
      : 1;
  if (instCount <= 0) return { draws: 0, triangles: 0, materials: [] };

  const { start, end, count } = effectiveVertexCount(g);
  if (count <= 0) return { draws: 0, triangles: 0, materials: [] };

  const isTriMesh = !!obj.isMesh && !obj.isLine && !obj.isPoints;
  if (Array.isArray(obj.material)) {
    const groups =
      g.groups && g.groups.length > 0
        ? g.groups
        : [{ start: 0, count: Infinity, materialIndex: 0 }];
    let draws = 0;
    let tris = 0;
    const mats = [];
    for (const grp of groups) {
      const m = obj.material[grp.materialIndex ?? 0];
      if (!m || m.visible === false) continue;
      const gs = Math.max(start, grp.start ?? 0);
      const ge = Number.isFinite(grp.count) ? Math.min(end, (grp.start ?? 0) + grp.count) : end;
      const gc = Math.max(0, ge - gs);
      if (gc <= 0) continue;
      draws += 1;
      if (isTriMesh) tris += Math.floor(gc / 3) * instCount;
      mats.push(m);
    }
    return { draws, triangles: tris, materials: mats };
  }

  const m = obj.material;
  if (!m || m.visible === false) return { draws: 0, triangles: 0, materials: [] };
  return {
    draws: 1,
    triangles: isTriMesh ? Math.floor(count / 3) * instCount : 0,
    materials: [m],
  };
}

function safeIntersectsFrustum(frustum, obj, tmpSphere) {
  if (obj.frustumCulled === false) return true;
  const g = obj.geometry;
  if (!g) return false;
  if (obj.isInstancedMesh) {
    if (!obj.boundingSphere) {
      try {
        obj.computeBoundingSphere();
      } catch {
        return true;
      }
    }
    if (!obj.boundingSphere) return true;
    tmpSphere.copy(obj.boundingSphere).applyMatrix4(obj.matrixWorld);
    return frustum.intersectsSphere(tmpSphere);
  }
  if (!g.boundingSphere) {
    try {
      g.computeBoundingSphere();
    } catch {
      return true;
    }
  }
  if (!g.boundingSphere) return true;
  tmpSphere.copy(g.boundingSphere).applyMatrix4(obj.matrixWorld);
  return !Number.isFinite(tmpSphere.radius) || frustum.intersectsSphere(tmpSphere);
}

function classifyWorldLayer(obj, levelRoot, hotspotGroupNames, specialRefs) {
  let cur = obj;
  let topUnderLevel = null;
  while (cur.parent) {
    if (cur.parent === levelRoot) {
      topUnderLevel = cur;
      break;
    }
    cur = cur.parent;
  }
  if (!topUnderLevel) return 'sky';
  if (topUnderLevel === specialRefs.ground || topUnderLevel === specialRefs.fixProps)
    return 'ground';
  if (topUnderLevel === specialRefs.grass || topUnderLevel.name === 'campus_grass') return 'grass';
  if (topUnderLevel === specialRefs.trees) return 'trees';
  if (topUnderLevel === specialRefs.massing || topUnderLevel.name === 'hifi_massing')
    return 'massing';
  if (topUnderLevel === specialRefs.roads || topUnderLevel.name === 'hifi_roads') return 'roads';
  if (topUnderLevel === specialRefs.street) return 'street';
  const hotName = hotspotGroupNames.get(topUnderLevel);
  if (hotName) return `hotspot:${hotName}`;
  if (String(topUnderLevel.name || '').startsWith('hotspot_proxy')) return 'hotspot_proxies';
  return topUnderLevel.name || 'misc';
}

function countSceneAtPose({ THREE, scene, camera, sun, level, hotspotGroupNames, specialRefs }) {
  const mainProjView = new THREE.Matrix4().multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  );
  const mainFrustum = new THREE.Frustum().setFromProjectionMatrix(mainProjView);

  let shadowFrustum = null;
  const shadowCam = sun?.shadow?.camera ?? null;
  if (sun && shadowCam) {
    sun.updateMatrixWorld(true);
    sun.target.updateMatrixWorld(true);
    const sunPos = new THREE.Vector3().setFromMatrixPosition(sun.matrixWorld);
    const sunTarget = new THREE.Vector3().setFromMatrixPosition(sun.target.matrixWorld);
    shadowCam.position.copy(sunPos);
    shadowCam.lookAt(sunTarget);
    shadowCam.updateMatrixWorld(true);
    shadowCam.updateProjectionMatrix();
    const shadowPV = new THREE.Matrix4().multiplyMatrices(
      shadowCam.projectionMatrix,
      shadowCam.matrixWorldInverse,
    );
    shadowFrustum = new THREE.Frustum().setFromProjectionMatrix(shadowPV);
  }

  const tmpSphere = new THREE.Sphere();
  let mainDraws = 0;
  let shadowDraws = 0;
  let triangles = 0;
  let hotspotsTriangles = 0;
  const layerTriangles = {};
  const visibleGeos = new Set();
  const visibleTexs = new Set();
  const visibleProgs = new Set();

  function visit(node) {
    if (!node.visible) return;
    if (node.isMesh || node.isLine || node.isPoints || node.isSprite) {
      const st = objectDrawStats(node);
      if (st.draws > 0) {
        if (
          node.layers.test(camera.layers) &&
          safeIntersectsFrustum(mainFrustum, node, tmpSphere)
        ) {
          mainDraws += st.draws;
          triangles += st.triangles;
          if (node.geometry) visibleGeos.add(node.geometry);
          for (const m of st.materials) {
            collectMaterialTextures(m, visibleTexs);
            visibleProgs.add(programSignature(m, node));
          }
          if (st.triangles > 0) {
            const layer = classifyWorldLayer(node, level.root, hotspotGroupNames, specialRefs);
            layerTriangles[layer] = (layerTriangles[layer] || 0) + st.triangles;
            if (layer.startsWith('hotspot:') || layer === 'hotspot_proxies') {
              hotspotsTriangles += st.triangles;
            }
          }
        }
        if (
          shadowFrustum &&
          shadowCam &&
          node.castShadow &&
          node.layers.test(shadowCam.layers) &&
          safeIntersectsFrustum(shadowFrustum, node, tmpSphere)
        ) {
          shadowDraws += st.draws;
        }
      }
    }
    for (const child of node.children) visit(child);
  }
  visit(scene);

  let maxLayerTriangles = 0;
  let maxLayerName = 'none';
  for (const [layer, tris] of Object.entries(layerTriangles)) {
    if (tris > maxLayerTriangles) {
      maxLayerTriangles = tris;
      maxLayerName = layer;
    }
  }

  return {
    mainDraws,
    shadowDraws,
    triangles,
    maxLayerTriangles,
    maxLayerName,
    hotspotsTriangles,
    geometries: visibleGeos.size,
    textures: visibleTexs.size,
    programs: visibleProgs.size,
    layerTriangles,
  };
}

function countSceneTotals(scene) {
  const geos = new Set();
  const texs = new Set();
  const progs = new Set();
  scene.traverse((node) => {
    if (!(node.isMesh || node.isLine || node.isPoints || node.isSprite)) return;
    if (node.geometry) geos.add(node.geometry);
    const mats = Array.isArray(node.material)
      ? node.material
      : node.material
        ? [node.material]
        : [];
    for (const m of mats) {
      if (!m) continue;
      collectMaterialTextures(m, texs);
      progs.add(programSignature(m, node));
    }
  });
  return {
    geometries: geos.size,
    textures: texs.size,
    programs: progs.size,
  };
}

function sceneStructureFingerprint(scene) {
  let nodes = 0;
  let drawables = 0;
  let vertices = 0;
  const geos = new Set();
  scene.traverse((node) => {
    nodes++;
    if (node.isMesh || node.isLine || node.isPoints || node.isSprite) {
      drawables++;
      if (node.geometry) {
        geos.add(node.geometry);
        vertices += node.geometry.attributes?.position?.count ?? 0;
      }
    }
  });
  return `${nodes}:${drawables}:${geos.size}:${vertices}`;
}

/**
 * Wait until all detached async campus/vegetation context promises (`ctx-forest`, `ctx-landscape`,
 * `ctx-farm`, `ctx-far`), all in-flight asset/file loaders, and any active hotspot interior builds
 * have settled and the scene graph fingerprint has remained invariant across 6 consecutive ticks.
 */
async function awaitSceneSettled({ scene, zone, treesGroup, hot, timeoutMs = 30_000 }) {
  const tStart = performance.now();
  let stableTicks = 0;
  let prevFp = '';
  let totalTicks = 0;

  while (true) {
    await new Promise((r) => setTimeout(r, 25));
    totalTicks++;

    const forest = Boolean(globalThis.__ctx?.forest);
    const land = Boolean(treesGroup?.land);
    const farm = Boolean(globalThis.__ctx?.farm);
    const far = !zone.ring || Boolean(treesGroup?.far || globalThis.__ctx?.far);
    const asyncIdle = asyncLoadTracker.active === 0;
    const interiorsIdle = !hot?.list?.some(
      (l) => l.interior?.state === 'building' || l.interior?.state === 'freeing',
    );
    const allReady = forest && land && farm && far && asyncIdle && interiorsIdle;

    if (allReady) {
      const fp = sceneStructureFingerprint(scene);
      if (fp === prevFp) {
        stableTicks++;
        if (stableTicks >= 6) {
          return {
            ok: true,
            elapsedMs: Math.round(performance.now() - tStart),
            ticks: totalTicks,
            contextLayers: { forest, land, farm, far },
          };
        }
      } else {
        prevFp = fp;
        stableTicks = 1;
      }
    } else {
      prevFp = '';
      stableTicks = 0;
    }

    if (performance.now() - tStart > timeoutMs) {
      throw new Error(
        `Scene failed to settle within ${timeoutMs} ms (forest=${forest}, land=${land}, farm=${farm}, far=${far}, inFlightAsync=${asyncLoadTracker.active}, interiorsIdle=${interiorsIdle})`,
      );
    }
  }
}

export function diffPoseMeasurements(poseId, first, second) {
  const diffs = [];
  const scalarFields = [
    'mainDraws',
    'shadowDraws',
    'triangles',
    'maxLayerTriangles',
    'maxLayerName',
    'hotspotsTriangles',
    'geometries',
    'textures',
    'programs',
  ];
  for (const field of scalarFields) {
    if (first[field] !== second[field]) {
      diffs.push(`[${poseId}] ${field}: first=${first[field]} vs recheck=${second[field]}`);
    }
  }
  const layers = new Set([
    ...Object.keys(first.layerTriangles || {}),
    ...Object.keys(second.layerTriangles || {}),
  ]);
  for (const layer of [...layers].sort()) {
    const a = first.layerTriangles?.[layer] ?? 0;
    const b = second.layerTriangles?.[layer] ?? 0;
    if (a !== b) {
      diffs.push(`[${poseId}] layerTriangles.${layer}: first=${a} vs recheck=${b}`);
    }
  }
  return diffs;
}

/**
 * Measure all 12 hotspot poses in pure Node (no Chrome, no WebGL) at Medium tier.
 */
export async function measurePosesNode({
  poses = HOTSPOT_POSES,
  tier = 'medium',
  quiet = true,
} = {}) {
  const t0 = performance.now();
  const THREE = await installNodeWorldShims();

  const searchPrev = globalThis.location.search;
  globalThis.location.search = `?eager=1&q=${tier}&prewarm=0&probes=0&texhold=0&glbwarm=0&idispose=0`;
  globalThis.__ready = true;
  globalThis.__ctx = {};

  const origLog = console.log;
  const origInfo = console.info;
  const origWarn = console.warn;
  if (quiet) {
    console.log = () => {};
    console.info = () => {};
    console.warn = () => {};
  }

  try {
    const { BM, UM, Z0 } = await import(pathToFileURL(path.join(SRC, 'game/common.js')).href);
    const { ZM } = await import(pathToFileURL(path.join(SRC, 'game/render.js')).href);
    const { applyEarly } = await import(pathToFileURL(path.join(SRC, 'campus/env/sky.js')).href);
    const { buildHifi } = await import(pathToFileURL(path.join(SRC, 'campus/hifi/index.js')).href);

    applyEarly();
    const zone = JSON.parse(readFileSync(path.join(ROOT, 'data/zones/hifi-campus.json'), 'utf8'));
    const quality = UM(tier);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 6000);
    const sun = new THREE.DirectionalLight(Z0.color, Z0.intensity);
    sun.name = 'sun';
    sun.castShadow = true;
    ZM(
      sun,
      new THREE.Vector3(-40, -2, -40),
      new THREE.Vector3(40, 44, 40),
      new THREE.Vector3(-40, -2, -40),
      new THREE.Vector3(40, 44, 40),
    );
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 420;
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(quality.shadow || 2048, quality.shadow || 2048);
    scene.add(sun, sun.target);

    const matCache = new Map();
    const noop = () => {};
    const G = {
      THREE,
      quality,
      scene,
      camera,
      renderer: {
        capabilities: { maxTextureSize: 4096 },
        shadowMap: { enabled: true },
        properties: new WeakMap(),
        getDrawingBufferSize: (v) => v.set(1360, 765),
        getSize: (v) => v.set(1440, 900),
        getPixelRatio: () => 0.85,
        getRenderTarget: () => null,
      },
      render: {
        sun,
        tune: { volGroundY: 0, volHazeH: 380, volFogFar: 1, volFarHaze: 0.12 },
      },
      mats: {
        get: (k, o = {}) => {
          if (!matCache.has(k)) {
            matCache.set(k, new THREE.MeshStandardMaterial({ roughness: 0.8, ...o }));
          }
          return matCache.get(k);
        },
      },
      physics: {
        bounds: { min: new THREE.Vector3(), max: new THREE.Vector3() },
        resetGrid: noop,
        addPrism: noop,
        addBox: noop,
      },
      player: { pos: new THREE.Vector3(), flying: false },
      events: BM(),
      campusTick: [],
    };

    const tBuild0 = performance.now();
    const level = await buildHifi(G, zone, { walk: false });
    const buildHifiMs = Math.round(performance.now() - tBuild0);

    const camProbe = level.root.getObjectByName('hifi_cam_probe');
    const hot = level.hifi.hot;

    // Identify direct children of level.root for accurate world-layer attribution.
    const hotspotGroupNames = new Map();
    const refreshHotspotMap = () => {
      for (const l of hot.list) {
        if (l.group) hotspotGroupNames.set(l.group, l.name);
      }
    };
    refreshHotspotMap();

    const rootChildren = level.root.children;
    // In buildHifi order: [0]=hifi_cam_probe, [1]=ground, [2]=fixProps, [3]=grass, [4]=trees, [5]=hifi_massing
    const specialRefs = {
      ground: rootChildren[1] || null,
      fixProps: rootChildren[2] || null,
      grass: level.root.getObjectByName('campus_grass'),
      trees: rootChildren[4] || null,
      massing: level.hifi.massing,
      roads: level.hifi.roads,
      street: level.hifi.street,
    };

    // Pre-build the union of all deferred outer-ring modules and lazy interiors reachable by any
    // pose up front so the scene graph does not grow mid-pass between pose 1 and pose 12.
    const tPre0 = performance.now();
    if (hot.deferred?.length && typeof hot.buildDeferred === 'function') {
      const deferredNames = new Set();
      for (const pose of poses) {
        const agl = Math.max(0, pose.eye ?? 1.7);
        for (const d of hot.deferred) {
          const lod = d.lod;
          if (!lod?.centre) {
            deferredNames.add(d.name);
            continue;
          }
          const dist =
            Math.hypot(pose.x - lod.centre[0], pose.z - lod.centre[1]) - (lod.radius || 0);
          if (dist < (lod.buildAt ?? 1100) + agl) deferredNames.add(d.name);
        }
      }
      for (const name of deferredNames) {
        const p = hot.buildDeferred(name);
        if (p) await p;
      }
      refreshHotspotMap();
    }

    if (typeof hot.buildInterior === 'function') {
      const interiorNames = new Set();
      for (const pose of poses) {
        for (const l of hot.list) {
          const it = l.interior;
          if (it?.state !== 'pending') continue;
          const dist = Math.hypot(pose.x - it.anchor[0], pose.z - it.anchor[1]);
          if (dist < (it.radius || 120)) interiorNames.add(l.name);
        }
      }
      for (const name of interiorNames) {
        const mod = hot.list.find((l) => l.name === name);
        if (mod?.interior?.warm?.length) {
          while (mod.interior.warm.length) {
            const fn = mod.interior.warm.shift();
            try {
              fn();
            } catch {
              /* handled by buildInterior */
            }
          }
        }
        await hot.buildInterior(name);
      }
    }

    const prebuildMs = Math.round(performance.now() - tPre0);

    // Deterministically await all detached vegetation/context promises (`ctx-forest`, `ctx-landscape`,
    // `ctx-farm`, `ctx-far`) and in-flight loaders until the scene graph is 100% settled.
    const settled = await awaitSceneSettled({
      scene,
      zone,
      treesGroup: specialRefs.trees,
      hot,
    });

    // Trigger any one-time farPacked revert check up front so no module reverts mid-loop.
    for (const l of hot.list) {
      if (l.farPacked?.check) {
        try {
          l.farPacked.check();
        } catch {
          /* ignore */
        }
      }
    }

    const farResetPos = new THREE.Vector3(1e6, level.terrain.heightAt(1e6, 1e6) + 1.7, 1e6);
    if (specialRefs.ground?.update) {
      for (let i = 0; i < 4; i++) {
        specialRefs.ground.update({ position: farResetPos }, 1e9);
      }
    }

    const evaluatePose = (pose) => {
      // Reset streamed road tiles and distance-hysteresis pumps from a canonical far pose so counts
      // depend solely on `pose` (never on wall-clock frame-slice timers or previous pose history).
      if (specialRefs.roads?.update) {
        specialRefs.roads.update({ position: farResetPos }, 1e9);
      }
      G.player.pos.set(farResetPos.x, farResetPos.y - 1.7, farResetPos.z);
      camera.fov = 70;
      camera.aspect = 16 / 9;
      camera.near = 0.1;
      camera.far = 6000;
      camera.position.copy(farResetPos);
      camera.lookAt(farResetPos.x + 10, farResetPos.y, farResetPos.z);
      camera.updateMatrixWorld(true);
      camera.updateProjectionMatrix();
      camProbe?.onBeforeRender?.(G.renderer, scene, camera);
      scene.onBeforeRender?.(G.renderer, scene, camera, null);

      const groundY = level.terrain.heightAt(pose.x, pose.z);
      const targetGroundY = level.terrain.heightAt(pose.tx, pose.tz);
      const eyeY = groundY + (pose.eye ?? 1.7);
      const lookY = targetGroundY + (pose.ty ?? 2);

      G.player.pos.set(pose.x, groundY, pose.z);
      camera.fov = pose.fov ?? 70;
      camera.aspect = 16 / 9;
      camera.near = 0.1;
      camera.far = 6000;
      camera.position.set(pose.x, eyeY, pose.z);
      camera.lookAt(pose.tx, lookY, pose.tz);
      camera.updateMatrixWorld(true);
      camera.updateProjectionMatrix();

      // Build all road tiles within NEAR (520 m) and update all ground chunks with unlimited budget.
      if (specialRefs.roads?.update) {
        specialRefs.roads.update(camera, 1e9);
      }
      if (specialRefs.ground?.update) {
        for (let i = 0; i < 4; i++) {
          specialRefs.ground.update(camera, 1e9);
        }
      }

      // Sync camera probe -> level.update() -> re-sync after atmo() far/near -> drive LOD pumps twice.
      camProbe?.onBeforeRender?.(G.renderer, scene, camera);
      level.update();
      camera.updateMatrixWorld(true);
      camera.updateProjectionMatrix();
      camProbe?.onBeforeRender?.(G.renderer, scene, camera);
      level.update();

      // Re-ensure roads and ground are at their exact unlimited-budget steady state after level.update().
      if (specialRefs.roads?.update) {
        specialRefs.roads.update(camera, 1e9);
      }
      if (specialRefs.ground?.update) {
        for (let i = 0; i < 4; i++) {
          specialRefs.ground.update(camera, 1e9);
        }
      }

      scene.traverse((o) => {
        if (o.isLOD && typeof o.update === 'function') o.update(camera);
      });
      scene.onBeforeRender?.(G.renderer, scene, camera, null);
      scene.onBeforeRender?.(G.renderer, scene, camera, null);
      scene.updateMatrixWorld(true);

      const counts = countSceneAtPose({
        THREE,
        scene,
        camera,
        sun,
        level,
        hotspotGroupNames,
        specialRefs,
      });

      return {
        id: pose.id,
        label: pose.label,
        cam: [
          +pose.x.toFixed(2),
          +eyeY.toFixed(2),
          +pose.z.toFixed(2),
          +pose.tx.toFixed(2),
          +lookY.toFixed(2),
          +pose.tz.toFixed(2),
        ],
        fov: pose.fov ?? 70,
        ...counts,
      };
    };

    const tPoses0 = performance.now();
    const measuredPoses = {};
    for (const pose of poses) {
      measuredPoses[pose.id] = evaluatePose(pose);
    }
    const posesMs = Math.round(performance.now() - tPoses0);

    // Built-in self-determinism check: re-measure initial campus-core poses after completing the full
    // 12-pose sweep and assert exact metric-for-metric equality (including per-layer triangles).
    const tDet0 = performance.now();
    const verifyPoses = poses.filter(
      (p, idx) => idx === 0 || p.id === 'walc' || p.id === 'stewart',
    );
    const determinismDiffs = [];
    for (const vp of verifyPoses) {
      const rechecked = evaluatePose(vp);
      determinismDiffs.push(...diffPoseMeasurements(vp.id, measuredPoses[vp.id], rechecked));
    }
    const determinismMs = Math.round(performance.now() - tDet0);

    const sceneTotals = countSceneTotals(scene);
    return {
      schemaVersion: 1,
      mode: 'pure-node',
      tier,
      limits: V_PERF_024_LIMITS,
      elapsedMs: Math.round(performance.now() - t0),
      stageMs: {
        buildHifi: buildHifiMs,
        prebuild: prebuildMs,
        settle: settled.elapsedMs,
        poses: posesMs,
        determinism: determinismMs,
      },
      settled,
      determinismOk: determinismDiffs.length === 0,
      determinismCheckedPoses: verifyPoses.map((p) => p.id),
      determinismDiffs,
      hotspotsBuilt: hot.names.length,
      hotspotsFailed: hot.failed,
      sceneTotals,
      poses: measuredPoses,
    };
  } finally {
    if (quiet) {
      console.log = origLog;
      console.info = origInfo;
      console.warn = origWarn;
    }
    globalThis.location.search = searchPrev;
  }
}

function assertBrowserAllowedOnHost() {
  const host = os.hostname();
  if (/purdue\.edu|^data\b/i.test(host) || process.env.AGYFLEET_SESSION) {
    throw new Error(
      `Refusing to launch headless Chrome on shared host "${host}" (data.cs.purdue.edu rule). Run default pure-Node mode instead.`,
    );
  }
}

/**
 * Optional Chrome / SwiftShader measurement path for GPU verifier machines (--browser / --swiftshader).
 */
export async function measurePosesBrowser({
  poses = HOTSPOT_POSES,
  tier = 'medium',
  swiftshader = false,
} = {}) {
  assertBrowserAllowedOnHost();
  const t0 = performance.now();
  const { requireDist, sleep, withPage } = await import('./chrome.mjs');
  requireDist();
  const first = poses[0];
  process.env.PAGE = `index.html?autostart=1&noweapon=1&q=${tier}&noaudio=1&cam=${first.x},${first.eye ?? 1.7},${first.z},${first.tx},${first.ty ?? 2},${first.tz}`;
  const measuredPoses = {};
  let sceneTotals = { geometries: 0, textures: 0, programs: 0 };

  await withPage([], { uncapped: true }, async ({ send, ev }) => {
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    });
    for (let i = 0; i < 480; i++) {
      const ready = await ev('window.__ready === true').catch(() => false);
      if (ready) break;
      await sleep(250);
    }
    for (const pose of poses) {
      await ev(`(() => {
        const T = window.__G.terrain, h = (x, z) => (T ? T.heightAt(x, z) : 0);
        const c = [${pose.x}, h(${pose.x}, ${pose.z}) + ${pose.eye ?? 1.7}, ${pose.z}, ${pose.tx}, h(${pose.tx}, ${pose.tz}) + ${pose.ty ?? 2}, ${pose.tz}];
        window.__setShot({ cam: c.join(','), fov: ${pose.fov ?? 70} });
      })()`);
      await sleep(2500);
      const st = JSON.parse(
        await ev(`JSON.stringify((() => {
          const G = window.__G, r = G.renderer.info;
          return {
            mainDraws: r.render.calls,
            shadowDraws: 0,
            triangles: r.render.triangles,
            maxLayerTriangles: 0,
            maxLayerName: 'browser',
            hotspotsTriangles: 0,
            geometries: r.memory.geometries,
            textures: r.memory.textures,
            programs: Array.isArray(r.programs) ? r.programs.length : 0,
            layerTriangles: {},
          };
        })())`),
      );
      measuredPoses[pose.id] = {
        id: pose.id,
        label: pose.label,
        fov: pose.fov ?? 70,
        ...st,
      };
      sceneTotals = {
        geometries: st.geometries,
        textures: st.textures,
        programs: st.programs,
      };
    }
  });

  return {
    schemaVersion: 1,
    mode: swiftshader ? 'swiftshader' : 'browser',
    tier,
    limits: V_PERF_024_LIMITS,
    elapsedMs: Math.round(performance.now() - t0),
    sceneTotals,
    poses: measuredPoses,
  };
}

// ---------------------------------------------------------------- CLI entrypoint
function parseArgs(argv) {
  const out = {
    updateBaseline: false,
    baselinePath: DEFAULT_BASELINE_PATH,
    maxIncreasePct: 10,
    strictVPerf024: false,
    json: false,
    browser: false,
    swiftshader: false,
    verbose: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--update-baseline') out.updateBaseline = true;
    else if (a === '--strict-v-perf-024') out.strictVPerf024 = true;
    else if (a === '--json') out.json = true;
    else if (a === '--browser') out.browser = true;
    else if (a === '--swiftshader') {
      out.browser = true;
      out.swiftshader = true;
    } else if (a === '-v' || a === '--verbose') out.verbose = true;
    else if (a === '--baseline' && argv[i + 1]) out.baselinePath = path.resolve(argv[++i]);
    else if (a.startsWith('--baseline=')) out.baselinePath = path.resolve(a.slice(11));
    else if (a === '--max-increase-pct' && argv[i + 1]) out.maxIncreasePct = Number(argv[++i]);
    else if (a.startsWith('--max-increase-pct=')) out.maxIncreasePct = Number(a.slice(19));
  }
  return out;
}

function formatTable(measured, comparison) {
  const lines = [];
  lines.push(
    `Pose budget gate (${measured.mode}, tier=${measured.tier}, ${Object.keys(measured.poses).length} poses, ${measured.elapsedMs} ms)`,
  );
  lines.push(
    `Scene totals: ${measured.sceneTotals.geometries} geometries, ${measured.sceneTotals.textures} textures, ${measured.sceneTotals.programs} shader programs`,
  );
  lines.push(
    'Pose               Draws (base / Δ%)      Shadow  Triangles (base / Δ%)         MaxLayerTris (layer)          Geos  Texs  Progs  V-PERF-024',
  );
  lines.push('-'.repeat(138));
  for (const p of HOTSPOT_POSES) {
    const cur = measured.poses[p.id];
    const cmp = comparison?.poses?.[p.id];
    if (!cur) continue;
    const drawStr = cmp
      ? `${String(cur.mainDraws).padStart(5)} (${String(cmp.baselineMainDraws).padStart(5)} / ${(cmp.drawsDeltaPct >= 0 ? '+' : '') + cmp.drawsDeltaPct.toFixed(1)}%)`
      : String(cur.mainDraws).padStart(5);
    const triM = (cur.triangles / 1e6).toFixed(3);
    const baseTriM = cmp ? (cmp.baselineTriangles / 1e6).toFixed(3) : '-';
    const triStr = cmp
      ? `${triM}M (${baseTriM}M / ${(cmp.trianglesDeltaPct >= 0 ? '+' : '') + cmp.trianglesDeltaPct.toFixed(1)}%)`
      : `${triM}M`;
    const layerStr = `${(cur.maxLayerTriangles / 1e6).toFixed(3)}M (${cur.maxLayerName})`;
    const status024 = cmp ? (cmp.vPerf024Ok ? 'PASS' : 'OVER') : '-';
    lines.push(
      `${p.id.padEnd(17)}  ${drawStr.padEnd(21)}  ${String(cur.shadowDraws).padStart(6)}  ${triStr.padEnd(28)}  ${layerStr.padEnd(28)}  ${String(cur.geometries).padStart(4)}  ${String(cur.textures).padStart(4)}  ${String(cur.programs).padStart(5)}  ${status024}`,
    );
  }
  if (comparison) {
    if (comparison.vPerf024Warnings.length > 0) {
      lines.push(
        `\nV-PERF-024 absolute Medium target report (${comparison.vPerf024Warnings.length} pose(s) above target):`,
      );
      for (const w of comparison.vPerf024Warnings) lines.push(`  ! ${w}`);
    } else {
      lines.push('\nV-PERF-024 absolute Medium target report: all 12 poses within target.');
    }
    if (comparison.failures.length > 0) {
      lines.push(`\nFAILED (${comparison.failures.length}):`);
      for (const f of comparison.failures) lines.push(`  ✗ ${f}`);
    } else {
      lines.push(
        `\nOK: all 12 poses within +${comparison.maxIncreasePct}% of baseline (${path.relative(ROOT, DEFAULT_BASELINE_PATH)}).`,
      );
    }
  }
  return lines.join('\n');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(THIS_FILE);

if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  const measured = args.browser
    ? await measurePosesBrowser({ swiftshader: args.swiftshader })
    : await measurePosesNode({ quiet: !args.verbose });

  if (args.updateBaseline) {
    if (measured.determinismOk === false) {
      console.error(
        `Refusing to write baseline: pose measurement was non-deterministic:\n  ${(measured.determinismDiffs || []).join('\n  ')}`,
      );
      process.exit(1);
    }
    const baselinePayload = {
      schemaVersion: 1,
      mode: measured.mode,
      tier: measured.tier,
      limits: V_PERF_024_LIMITS,
      sceneTotals: measured.sceneTotals,
      poses: Object.fromEntries(
        HOTSPOT_POSES.map((p) => {
          const cur = measured.poses[p.id];
          return [
            p.id,
            {
              id: cur.id,
              label: cur.label,
              cam: cur.cam,
              fov: cur.fov,
              mainDraws: cur.mainDraws,
              shadowDraws: cur.shadowDraws,
              triangles: cur.triangles,
              maxLayerTriangles: cur.maxLayerTriangles,
              maxLayerName: cur.maxLayerName,
              hotspotsTriangles: cur.hotspotsTriangles,
              geometries: cur.geometries,
              textures: cur.textures,
              programs: cur.programs,
              layerTriangles: cur.layerTriangles,
            },
          ];
        }),
      ),
    };
    writeFileSync(args.baselinePath, `${JSON.stringify(baselinePayload, null, 2)}\n`);
    const selfCheck = comparePoseBudgets(measured, baselinePayload, {
      maxIncreasePct: args.maxIncreasePct,
      strictVPerf024: args.strictVPerf024,
    });
    if (args.json) {
      console.log(
        JSON.stringify({ updated: args.baselinePath, measured, comparison: selfCheck }, null, 2),
      );
    } else {
      console.log(`Wrote baseline to ${path.relative(ROOT, args.baselinePath)}`);
      console.log(formatTable(measured, selfCheck));
    }
    process.exit(selfCheck.ok ? 0 : 1);
  }

  if (!existsSync(args.baselinePath)) {
    console.error(
      `Missing baseline file: ${args.baselinePath} (run with --update-baseline to create it)`,
    );
    process.exit(1);
  }
  const baseline = JSON.parse(readFileSync(args.baselinePath, 'utf8'));
  const comparison = comparePoseBudgets(measured, baseline, {
    maxIncreasePct: args.maxIncreasePct,
    strictVPerf024: args.strictVPerf024,
  });
  if (args.json) {
    console.log(JSON.stringify({ measured, comparison }, null, 2));
  } else {
    console.log(formatTable(measured, comparison));
  }
  process.exit(comparison.ok ? 0 : 1);
}
