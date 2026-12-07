// Interior budget gate (W6; V-INT-022 lazy contract, V-INT-023 per-interior budgets) on the built dist, headless Chrome.
// For every module with an `interior` (hifi/hotspots.js lazy-interior contract), in one page at Medium:
//   1. contract: colliders (solids, boxes, interiorBoxes, light descriptors, navOpen, world solids) exist before the build
//      and build() adds none; meshes come from interior.build (not an eager group);
//   2. build: warm items drained one by one, then hot.buildInterior; the loader's own slice timings (IN.sync: build()
//      sync part, lamp + onInterior, longest later slice, tail) plus the longest warm item = the build slice (<= 8 ms);
//   3. cost of the built group: draws (one per mesh, per material group; instanced = 1), shadow-casting draws, triangles
//      (instances counted), described lights (+ any real three.js Light: fail), unique geometries and their bytes,
//      textures: interior-specific (used by no other interior and nothing outside; a file named by 2+ campus source
//      files is a shared kit texture, common.js tex()/shareTex) vs shared, size, estimated GPU bytes
//      incl. mips (interior-budget-lib.mjs texBytes); per floor when the interior has floors;
//   4. first show: camera put inside (first interiorBox centre, eye 1.7 m); worst frame of the first 1.5 s, and the draws
//      and triangles the renderer reports there with the interior shown vs hidden (informational; warns over 50 ms).
// Exit 1 on any breach not waived in tools/hifi/interior-budget-waivers.json ({ module: { key: reason } }).
// Usage: tools/hifi/ft-lock.sh node tools/hifi/interior-budget.mjs [module ...]
//   env: Q=medium  OUT=.scratch/interior-budget.json  THROTTLE=4 (CDP CPU throttling; a rough M1 Air proxy only)
//        KIT=a,b (judge these as generated room-kit interiors)  DIST=packages/saltline/dist  NOSHOW=1 (skip step 4)
//        WAIVERS=file  STRICT=1 (ignore waivers)   --write-waivers: add today's live breaches to the waivers file (baseline)
//        FROM=saved.json (re-judge a saved run without Chrome; with --write-waivers to baseline offline)
//        RETRY=1 (fresh-page re-measures of a module whose build slice breaches; the best run counts; 0 = off)
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  applyWaivers,
  BUDGET,
  judge,
  KIT_BUDGET,
  kitScope,
  MB,
  texBytes,
  waiverFor,
} from './interior-budget-lib.mjs';

process.env.DIST ??= 'packages/saltline/dist';
const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const KIT = new Set((process.env.KIT || '').split(',').filter(Boolean));
const FAR = '4000,400,4000,4000,0,4100'; // no interior anchor within its radius: nothing builds on its own
// eager=1: deferred (lod.defer) modules load with the page, so their interiors are probed too (interiors stay lazy)
// idispose=0: the camera stays far away, so V-INT-025 dispose (hotspots.js) would free each interior as it is measured
process.env.PAGE = `index.html?walk=1&q=${process.env.Q || 'medium'}&noaudio=1&eager=1&idispose=0&cam=${FAR}${process.env.EXTRA || ''}`;
const waiverFile =
  process.env.WAIVERS || new URL('./interior-budget-waivers.json', import.meta.url).pathname;
const waivers = process.env.STRICT
  ? {}
  : existsSync(waiverFile)
    ? JSON.parse(readFileSync(waiverFile, 'utf8'))
    : {};
// kit textures (interior-budget-lib.mjs kitScope): how many campus source files name a texture file
const campusSrc = new URL('../../packages/saltline/src/campus', import.meta.url).pathname;
let srcTexts = null;
const refCache = new Map();
function texRefs(base) {
  if (!srcTexts) {
    srcTexts = [];
    const walk = (d) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(m?js|ts)$/.test(e.name) && !/\.test\./.test(e.name))
          srcTexts.push(readFileSync(p, 'utf8'));
      }
    };
    if (existsSync(campusSrc)) walk(campusSrc);
  }
  if (!refCache.has(base)) {
    const re = new RegExp(`(^|[^\\w.-])${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
    refCache.set(base, srcTexts.filter((t) => re.test(t)).length);
  }
  return refCache.get(base);
}
const { sleep, withPage, requireDist } = await import('../chrome.mjs');
requireDist();

// ---- page side (stringified into the page; plain browser JS, three.js objects from window.__G) ----
function pageSetup() {
  window.__ftT = [];
  const a = window.__ftT;
  const f = (t) => {
    a.push(t);
    if (a.length > 20000) a.splice(0, 10000);
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
  window.__ftGaps = (t0, t1) => {
    const t = window.__ftT.filter((x) => x >= t0 && (t1 == null || x <= t1));
    const d = [];
    for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1]);
    return d;
  };
  const hot = window.__hifi.hot;
  window.__ftRec = (l) => ({
    solids: (l.solids || []).length,
    boxes: (l.boxes || []).length,
    interiorBoxes: (l.interiorBoxes || []).length,
    lights: (l.lights || []).length,
    navOpen: (l.navOpen || []).length,
    worldSolids: hot.solids.length,
  });
  const MIP = new Set([1004, 1005, 1007, 1008]);
  window.__ftTexInfo = (t) => {
    const src = t.source || {},
      img = src.data || t.image || {};
    let w = img.naturalWidth || img.videoWidth || img.width || 0,
      h = img.naturalHeight || img.videoHeight || img.height || 0,
      cb = 0;
    if (t.isCompressedTexture && t.mipmaps?.length) {
      for (const m of t.mipmaps) cb += m.data?.byteLength || 0;
      w = w || t.mipmaps[0].width;
      h = h || t.mipmaps[0].height;
    }
    if (t.isRenderTargetTexture && !w) {
      w = t.image?.width;
      h = t.image?.height;
    }
    return {
      id: src.uuid || t.uuid,
      name:
        t.name ||
        (img.src
          ? String(img.src).split('/').pop().slice(0, 40)
          : img.tagName
            ? img.tagName.toLowerCase()
            : t.isDataTexture
              ? 'data'
              : t.isCanvasTexture
                ? 'canvas'
                : t.isRenderTargetTexture
                  ? 'rt'
                  : '?'),
      url: img.src ? String(img.src).replace(/^.*?\/campus\//, '') : '',
      w,
      h,
      depth: img.depth || 0,
      compressedBytes: cb,
      mips: (t.generateMipmaps && MIP.has(t.minFilter)) || (t.mipmaps && t.mipmaps.length > 1),
      type: t.type,
      format: t.format,
      cube: !!t.isCubeTexture,
      rt: !!t.isRenderTargetTexture,
      ktx2: !!t.isCompressedTexture,
    };
  };
  window.__ftMatTex = (m, out) => {
    for (const k in m) {
      const v = m[k];
      if (v?.isTexture) out.add(v);
    }
    if (m.uniforms)
      for (const k in m.uniforms) {
        const v = m.uniforms[k]?.value;
        if (v?.isTexture) out.add(v);
        else if (Array.isArray(v)) for (const x of v) if (x?.isTexture) out.add(x);
      }
  };
  // cost of one subtree (root visibility ignored: the loader owns it)
  window.__ftCost = (root) => {
    let draws = 0,
      hiddenDraws = 0,
      shadowDraws = 0,
      tris = 0,
      meshes = 0,
      instanced = 0,
      realLights = 0;
    const geos = new Set(),
      texs = new Set(),
      mats = new Set();
    const vis = (o) => {
      for (let q = o; q && q !== root; q = q.parent) if (!q.visible) return false;
      return true;
    };
    root.traverse((o) => {
      if (o.isLight && vis(o)) realLights++; // (described lights are hidden for good by lights.js describeOnly)
      if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite)) return;
      const ml = Array.isArray(o.material) ? o.material : [o.material];
      const g = o.geometry,
        n = o.isMesh && Array.isArray(o.material) ? Math.max(1, (g.groups || []).length) : 1;
      if (!vis(o)) {
        hiddenDraws += n;
        return;
      }
      meshes++;
      draws += n;
      if (o.castShadow) shadowDraws += n;
      if (o.isInstancedMesh) instanced++;
      if (g) {
        geos.add(g);
        if (o.isMesh) {
          const c = g.index
            ? g.index.count
            : g.attributes.position
              ? g.attributes.position.count
              : 0;
          tris += (Math.min(c, g.drawRange.count) / 3) * (o.isInstancedMesh ? o.count : 1);
        }
      }
      for (const m of ml)
        if (m) {
          mats.add(m);
          window.__ftMatTex(m, texs);
        }
      if (o.isInstancedMesh) geos.add({ inst: o });
    });
    let geoBytes = 0;
    const bufs = new Set();
    for (const g of geos) {
      if (g.inst) {
        for (const a of [g.inst.instanceMatrix, g.inst.instanceColor])
          if (a && !bufs.has(a.array)) {
            bufs.add(a.array);
            geoBytes += a.array.byteLength;
          }
        continue;
      }
      for (const a of [...Object.values(g.attributes), g.index].filter(Boolean)) {
        const arr = a.isInterleavedBufferAttribute ? a.data.array : a.array;
        if (arr && !bufs.has(arr)) {
          bufs.add(arr);
          geoBytes += arr.byteLength;
        }
      }
    }
    return {
      draws,
      hiddenDraws,
      shadowDraws,
      tris: Math.round(tris),
      meshes,
      instanced,
      realLights,
      geometries: [...geos].filter((g) => !g.inst).length,
      geoBytes,
      materials: mats.size,
      tex: [...texs],
    };
  };
  window.__ftStats = () => {
    const r = window.__G.renderer;
    return {
      calls: r.info.render.calls,
      tris: r.info.render.triangles,
      programs: (r.info.programs || []).length,
      geometries: r.info.memory.geometries,
      textures: r.info.memory.textures,
    };
  };
  return hot.list.filter((l) => l.interior).map((l) => l.name);
}

async function pageBuild(name) {
  const hot = window.__hifi.hot,
    l = hot.list.find((q) => q.name === name),
    it = l.interior;
  const out = {
    name,
    lazy: !!it.build,
    auto: !!it.auto,
    prebuilt: it.state !== 'pending',
    collidersBefore: window.__ftRec(l),
    floors: 0,
  };
  let warmMs = 0,
    warmN = 0;
  if (it.state === 'pending' && it.warm && it.warm.length)
    while (it.warm.length) {
      const f = it.warm.shift(),
        t = performance.now();
      try {
        f();
      } catch {}
      warmMs = Math.max(warmMs, performance.now() - t);
      warmN++;
    }
  const t0 = performance.now();
  await hot.buildInterior(name);
  const t1 = performance.now();
  await new Promise((r) => setTimeout(r, 200));
  const gaps = window.__ftGaps(t0, t1 + 200);
  out.buildMs = Math.round(t1 - t0);
  out.loaderMs = hot.interiors.ms[name] ?? null;
  const sy = hot.interiors.sync[name];
  out.slice = sy
    ? [...sy, Math.round(warmMs * 10) / 10]
    : out.prebuilt
      ? []
      : [Math.round(warmMs * 10) / 10];
  out.warmItems = warmN;
  out.buildWorstFrame = gaps.length ? Math.round(Math.max(...gaps)) : null;
  out.collidersAfter = window.__ftRec(l);
  if (it.state === 'failed') {
    out.failed = (hot.interiors.failed || []).includes(name) ? 'see console' : it.state;
    return out;
  }
  const c = window.__ftCost(it.group);
  delete c.tex;
  Object.assign(out, c, { lights: (l.lights || []).length });
  if (it.floors?.length) {
    out.floors = it.floors.length;
    out.floorMax = it.floors.reduce(
      (m, f) => {
        const fc = window.__ftCost(f.group);
        return { draws: Math.max(m.draws, fc.draws), tris: Math.max(m.tris, fc.tris) };
      },
      { draws: 0, tris: 0 },
    );
  }
  return out;
}

// after every build: which texture sources each interior uses alone, which it shares, and what the rest of the scene uses
function pageTextures() {
  const hot = window.__hifi.hot,
    L = hot.list.filter((l) => l.interior?.group);
  const groups = new Set(L.map((l) => l.interior.group));
  const world = new Set();
  const walk = (o) => {
    if (groups.has(o)) return;
    if (o.material) {
      const s = new Set();
      for (const m of Array.isArray(o.material) ? o.material : [o.material])
        if (m) window.__ftMatTex(m, s);
      for (const t of s) world.add(window.__ftTexInfo(t).id);
    }
    for (const c of o.children) walk(c);
  };
  walk(window.__G.scene);
  const per = {},
    users = {};
  for (const l of L) {
    const s = new Set();
    l.interior.group.traverse((o) => {
      if (o.material)
        for (const m of Array.isArray(o.material) ? o.material : [o.material])
          if (m) window.__ftMatTex(m, s);
    });
    const infos = new Map();
    for (const t of s) {
      const i = window.__ftTexInfo(t);
      infos.set(i.id, i);
    }
    per[l.name] = [...infos.values()];
    for (const i of infos.values()) users[i.id] = (users[i.id] || 0) + 1;
  }
  const out = {};
  for (const [name, list] of Object.entries(per))
    out[name] = list.map((i) => ({
      ...i,
      scope: i.rt ? 'rt' : world.has(i.id) ? 'world' : users[i.id] > 1 ? 'shared' : 'own',
    }));
  return out;
}

async function pageShow(name) {
  const hot = window.__hifi.hot,
    l = hot.list.find((q) => q.name === name),
    it = l.interior;
  if (!it.group) return null;
  const T = window.__G.terrain,
    b = (l.interiorBoxes || [])[0];
  const x = b ? (b.min.x + b.max.x) / 2 : l.centre.x,
    z = b ? (b.min.z + b.max.z) / 2 : l.centre.z,
    y = (b ? b.min.y : T.heightAt(x, z)) + 1.7;
  // settle just outside the show distance first (so the teleport's own cost is not counted), then step inside
  const r = it.rect || [x - 10, z - 10, x + 10, z + 10],
    ox = r[2] + (it.show || 40) + 15,
    oy = T.heightAt(ox, z) + 1.7;
  window.__setShot({ cam: [ox, oy, z, x, y, z].join(','), fov: 70 });
  await new Promise((r2) => setTimeout(r2, 2500));
  const pre = it.shown;
  const t0 = performance.now();
  window.__setShot({ cam: [x, y, z, x + 10, y, z].join(','), fov: 70 });
  await new Promise((r) => setTimeout(r, 1500));
  const gaps = window.__ftGaps(t0);
  const shown = it.shown;
  const a = window.__ftStats();
  it.group.visible = false;
  await new Promise((r) => setTimeout(r, 120));
  const h = window.__ftStats();
  it.group.visible = shown;
  window.__setShot({ cam: '4000,400,4000,4000,0,4100' });
  await new Promise((r) => setTimeout(r, 400));
  return {
    preShown: pre,
    shown,
    worst: gaps.length ? Math.round(Math.max(...gaps)) : null,
    over50: gaps.filter((d) => d > 50).length,
    drawnCalls: a.calls - h.calls,
    drawnTris: a.tris - h.tris,
    at: [x, y, z].map((v) => Math.round(v)).join(','),
  };
}

// ---- node side ----
// FROM=<json>: re-judge a saved result (no Chrome), e.g. to re-check waivers or --write-waivers offline
const FROM = process.env.FROM;
const res = FROM
  ? JSON.parse(readFileSync(FROM, 'utf8'))
  : {
      page: process.env.PAGE,
      throttle: +process.env.THROTTLE || 1,
      budget: BUDGET,
      kitBudget: KIT_BUDGET,
      modules: {},
      renderer: {},
    };
if (!FROM)
  await withPage([], { uncapped: true }, async ({ send, ev, logs }) => {
    const evp = async (expression) => {
      const r = await send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (r.exceptionDetails)
        throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    for (let i = 0; i < 720; i++) {
      try {
        if (await ev('window.__ready === true')) break;
      } catch {}
      await sleep(250);
    }
    if (!(await ev('window.__ready === true'))) throw new Error('page never became ready');
    await sleep(3000);
    if (res.throttle > 1) await send('Emulation.setCPUThrottlingRate', { rate: res.throttle });
    const all = await evp(`(${pageSetup})()`);
    const names = only.length ? all.filter((n) => only.includes(n)) : all;
    const missing = only.filter((n) => !all.includes(n));
    if (missing.length)
      console.log('no interior module named:', missing.join(', '), '| have:', all.join(','));
    res.renderer.atLoad = await ev('window.__ftStats()');
    res.heapAtLoad = (await send('Runtime.getHeapUsage')).usedSize;
    for (const n of names) {
      const s = await evp(`(${pageBuild})(${JSON.stringify(n)})`);
      res.modules[n] = s;
      console.log(
        `built ${n.padEnd(18)} ${String(s.buildMs).padStart(5)} ms  slice ${JSON.stringify(s.slice)}  draws ${s.draws}  tris ${s.tris}${s.failed ? '  FAILED' : ''}`,
      );
    }
    const tex = await evp(`(${pageTextures})()`);
    for (const n of names) {
      const s = res.modules[n],
        list = kitScope(tex[n] || [], texRefs).map((t) => ({ ...t, bytes: texBytes(t) }));
      const own = list.filter((t) => t.scope === 'own');
      Object.assign(s, {
        textures: list.length,
        ownTextures: own,
        ownTexBytes: own.reduce((a, t) => a + t.bytes, 0),
        sharedTexBytes: list.filter((t) => t.scope !== 'own').reduce((a, t) => a + t.bytes, 0),
        texScopes: list.reduce((m, t) => {
          m[t.scope] = (m[t.scope] || 0) + 1;
          return m;
        }, {}),
      });
    }
    res.renderer.afterBuilds = await ev('window.__ftStats()');
    if (!process.env.NOSHOW)
      for (const n of names) {
        res.modules[n].firstShow = await evp(`(${pageShow})(${JSON.stringify(n)})`);
      }
    res.renderer.afterShows = await ev('window.__ftStats()');
    res.heapAfter = (await send('Runtime.getHeapUsage')).usedSize;
    res.errors = logs.slice(0, 20);
  });

// RETRY=n (default 1): build slices are wall-clock and load-sensitive (other ft-lock jobs, GC). A module whose slice is a
// live breach is built again in a fresh page, up to n times, and its best run counts (all runs kept in sliceRuns).
const RETRY = process.env.RETRY == null ? 1 : +process.env.RETRY;
const sliceLive = (n) =>
  applyWaivers(n, judge(res.modules[n], KIT.has(n) ? KIT_BUDGET : BUDGET).fails, waivers).live.some(
    (f) => f.key === 'slice',
  );
const sliceMax = (s) => Math.max(0, ...(s || []).filter(Number.isFinite));
for (let pass = 1; !FROM && pass <= RETRY; pass++) {
  const again = Object.keys(res.modules).filter((n) => !res.modules[n].prebuilt && sliceLive(n));
  if (!again.length) break;
  console.log(`re-measuring build slices (pass ${pass}/${RETRY}):`, again.join(','));
  await withPage([], { uncapped: true }, async ({ send, ev }) => {
    const evv = async (expression) => {
      const r = await send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (r.exceptionDetails)
        throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    for (let i = 0; i < 720 && !(await ev('window.__ready === true').catch(() => false)); i++)
      await sleep(250);
    await sleep(3000);
    if (res.throttle > 1) await send('Emulation.setCPUThrottlingRate', { rate: res.throttle });
    await evv(`(${pageSetup})()`);
    for (const n of again) {
      const s = await evv(`(${pageBuild})(${JSON.stringify(n)})`),
        m = res.modules[n];
      m.sliceRuns = [...(m.sliceRuns || [m.slice]), s.slice];
      if (sliceMax(s.slice) < sliceMax(m.slice)) m.slice = s.slice;
      console.log(
        `rebuilt ${n.padEnd(18)} slice ${JSON.stringify(s.slice)} -> best ${sliceMax(m.slice)} ms`,
      );
    }
  });
}
// ---- verdicts ----
let live = 0;
const rows = [];
for (const [n, s] of Object.entries(res.modules)) {
  const budget = KIT.has(n) ? KIT_BUDGET : BUDGET;
  const j = judge(s, budget),
    w = applyWaivers(n, j.fails, waivers);
  if (s.firstShow && s.firstShow.worst > 50)
    j.warns.push(
      `first show worst frame ${s.firstShow.worst} ms (${s.firstShow.over50} over 50 ms)`,
    );
  s.verdict = { fails: w.live, waived: w.waived, warns: j.warns, kit: KIT.has(n) };
  live += w.live.length;
  const sl = Math.max(0, ...(s.slice || []).filter(Number.isFinite));
  rows.push([
    n,
    w.live.length ? 'FAIL' : w.waived.length ? 'waived' : 'ok',
    s.draws,
    s.shadowDraws,
    s.tris,
    s.lights,
    `${s.ownTextures?.length ?? 0}/${s.textures ?? 0}`,
    MB(s.ownTexBytes || 0),
    MB(s.sharedTexBytes || 0),
    MB(s.geoBytes || 0),
    sl.toFixed(1),
    s.buildMs,
    s.firstShow ? s.firstShow.worst : '',
    s.lazy ? 'lazy' : 'EAGER',
    [...w.live.map((f) => f.key), ...w.waived.map((f) => `(${f.key})`)].join(' '),
  ]);
}
const head = [
  'module',
  'verdict',
  'draws',
  'shadow',
  'tris',
  'lights',
  'tex own/all',
  'ownMB',
  'sharedMB',
  'geoMB',
  'slice ms',
  'build ms',
  'show worst',
  'meshes',
  'breaches',
];
const wid = head.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
console.log(`\n${head.map((h, i) => h.padEnd(wid[i])).join('  ')}`);
for (const r of rows) console.log(r.map((c, i) => String(c).padEnd(wid[i])).join('  '));
const tot = Object.values(res.modules).reduce(
  (a, s) => ({
    draws: a.draws + (s.draws || 0),
    tris: a.tris + (s.tris || 0),
    own: a.own + (s.ownTexBytes || 0),
    geo: a.geo + (s.geoBytes || 0),
  }),
  { draws: 0, tris: 0, own: 0, geo: 0 },
);
res.totals = tot;
console.log(
  `\nall ${rows.length} interiors built: ${tot.draws} draws, ${tot.tris} tris, own textures ~${MB(tot.own)} MB, geometry ${MB(tot.geo)} MB`,
);
console.log(
  'renderer.info',
  JSON.stringify(res.renderer),
  `heap ${MB(res.heapAtLoad)} -> ${MB(res.heapAfter)} MB`,
);
if (res.throttle > 1)
  console.log(`(CPU throttled x${res.throttle}: a rough M1 Air proxy only; GPU is not throttled)`);
for (const [n, s] of Object.entries(res.modules))
  for (const f of s.verdict.fails) console.log(`FAIL ${n}: ${f.msg}`);
if (res.errors?.length) console.log('page errors:', res.errors.slice(0, 5).join(' | '));
const file = process.env.OUT || FROM || '.scratch/interior-budget.json';
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(res, null, 1));
// --write-waivers: record today's live breaches as waived (a baseline: new interiors and new breaches still fail)
if (process.argv.includes('--write-waivers')) {
  const base = existsSync(waiverFile) ? JSON.parse(readFileSync(waiverFile, 'utf8')) : {};
  const day = new Date().toISOString().slice(0, 10);
  for (const [n, s] of Object.entries(res.modules))
    for (const f of s.verdict.fails) {
      base[n] ??= {};
      base[n][f.key] ??= waiverFor(f, day);
    }
  writeFileSync(
    waiverFile,
    `${JSON.stringify(Object.fromEntries(Object.entries(base).sort()), null, 2)}\n`,
  );
  console.log('waivers written to', waiverFile);
}
console.log('wrote', file, live ? `\n${live} live breach(es)` : '\nno live breaches');
process.exit(live ? 1 : 0);
