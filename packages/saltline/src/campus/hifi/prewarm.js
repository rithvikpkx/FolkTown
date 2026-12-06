// Prewarm for the hifi level: compile every material and upload the textures near the spawn while the loading screen is still
// up, so the first time a hotspot (or a hidden LOD level / far proxy) comes into view no shader compile stalls the frame, and
// upload the remaining textures nearest-first after __ready within a small per-frame budget.
//
// How: wraps G.render.onLevelReady once (installProbes wraps it again, outside this one).
//  1. textures: every texture under `root` gets a priority = distance from the spawn camera to the nearest object using it;
//     ready ones are uploaded with renderer.initTexture nearest-first until WARM_TEX_MS is spent (?warmtex=<ms>);
//  2. shaders: renderer.compileAsync(scene, camera) with the main render target's output state (compileForWorld: a 4 px
//     half-float target when the post chain is on, as render.js renders into one), so programs link in parallel (KHR_parallel_shader_compile)
//     instead of one by one inside the first frames / render.js' interior cube capture. three r180 compile() walks every
//     object, visible or not, so hidden LOD levels and culled hotspots are compiled too without un-hiding anything;
//  3. the original onLevelReady (interior probe capture + its own compileAsync, now all cache hits).
// After ready, G.campusTick uploads the pending textures, nearest to the current camera first, while a frame has spent less
// than WARM_FRAME_MS on them (at least one per frame); lazily created textures are picked up by a re-scan, at most every 300
// frames and only when something may be new (FR_SCAN below).
// An image that arrives after ready is decoded off the main thread and merged with its copies before it is uploaded
// (latetex.js): on a slow connection most textures arrive after ready.
// Measured on the integrated map (M5 Pro, loaded): the old "show everything + upload all + render.js compile" took 3.9 s (walk)
// to 6.8 s (shooter) of the ready time.
import { BackSide, DoubleSide, FrontSide, HalfFloatType, InstancedBufferAttribute, InstancedMesh, Mesh, MeshDepthMaterial, RGBADepthPacking, Texture, Vector3, VSMShadowMap, WebGLRenderTarget } from 'three';

import { createLateQueue } from './latetex.js';

const texOf = (m) => {
  const out = [];
  for (const k in m) { const v = m[k]; if (v && v.isTexture) out.push(v); }
  if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) out.push(v); }
  return out;
};
const matsOf = (o) => (o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []);
const ready = (t) => t.version > 0 && !t.isRenderTargetTexture && (t.isCompressedTexture || t.isDataTexture || t.isCanvasTexture || (t.image && (t.image.width || t.image.videoWidth || t.image.length)));
const param = (k) => (typeof location !== 'undefined' ? new URLSearchParams(location.search).get(k) : null);

// frame-rate: the re-scan for lazily created textures (installPrewarm, after ready) used to start a pass every 300 frames,
// new textures or not; a pass walks the whole level at ~2 ms a frame for as long as it lasts, which at 4x CPU throttle was
// most frames. Now a pass starts at those marks only when a texture was made since the last mark (three numbers textures in
// order, so a probe texture that is never used reads the counter), when prewarmRescan() asked for one (hotspots.js: late
// modules and interiors, which may bring textures made earlier), or every RESCAN frames anyway. ?frscan=0: as before.
const FR_SCAN = param('frscan') !== '0' && param('bake') !== '1', RESCAN = 3600;
let rescanAsked = false;
/** ask for a texture re-scan at the next 300-frame mark */
export const prewarmRescan = () => { rescanAsked = true; };

// render.js draws the world into a half-float target unless ?post=0, and a program is keyed by the output state of the target
// it is compiled under. A compile for the world has to run with such a target bound, or it links programs the world never
// draws with and the real ones compile on first sight.
let worldRT = null;
/** renderer.compileAsync for what the world camera draws. `object` may already be inside `scene`. */
export function compileForWorld(gl, object, camera, scene = object) {
  const post = param('post') !== '0';
  if (post && !worldRT) worldRT = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
  // compile counts the lights of `scene` and of what it is given: the lights of something already in `scene` would count twice
  const what = object === scene ? scene : { traverse: (fn) => object.traverse(fn), traverseVisible() {} };
  const prev = gl.getRenderTarget();
  try {
    gl.setRenderTarget(post ? worldRT : null);
    return gl.compileAsync(what, camera, scene);
  } finally {
    gl.setRenderTarget(prev);
  }
}

// Shadow depth programs. compile() only links the materials objects draw with; the sun shadow pass draws casters with three's
// own MeshDepthMaterial, and that program varies with the caster (instanced, instance colours, side, map/alphaMap + alphaTest,
// displacement, a customDepthMaterial), so each variant linked inside the frame where its first caster entered the shadow camera
// (the 40-65 ms "2 depth programs" frames near Elliott, Bechtel, Krach). One proxy mesh per variant, with a depth material set
// up as WebGLShadowMap.getDepthMaterial would, is compiled under the world's lights and a render target bound (the shadow pass
// renders into one: no tone mapping, linear output). The proxies are kept: their materials hold the programs (usedTimes), so
// three never frees and re-links a variant between uses. Point-light (distance) shadows and skinned / batched casters are skipped.
const depthVariants = new Map();
let depthRT = null;
const SHADOW_SIDE = { [FrontSide]: BackSide, [BackSide]: FrontSide, [DoubleSide]: DoubleSide };
function depthProxies(gl, root) {
  const vsm = gl.shadowMap.type === VSMShadowMap, out = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.castShadow || o.isSkinnedMesh || o.isBatchedMesh || !o.geometry) return;
    const inst = !!o.isInstancedMesh, ic = inst && !!o.instanceColor, morph = !!(o.geometry.morphAttributes && o.geometry.morphAttributes.position);
    for (const m of matsOf(o)) {
      if (!m || m.visible === false) continue;
      const cust = o.customDepthMaterial;
      const side = m.shadowSide != null ? m.shadowSide : vsm ? m.side : SHADOW_SIDE[m.side];
      const at = m.alphaToCoverage === true ? 0.5 : m.alphaTest || 0;
      const disp = m.displacementMap && m.displacementScale !== 0 ? m.displacementMap : null;
      const k = cust ? `c${cust.uuid}|${inst}|${ic}|${morph}` : [inst, ic, morph, side, m.map ? m.map.channel : -1, m.alphaMap ? m.alphaMap.channel : -1, at > 0, disp ? disp.channel : -1, !!m.wireframe].join('|');
      if (depthVariants.has(k)) continue;
      let dm = cust;
      if (!dm) {
        dm = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
        Object.assign(dm, { side, alphaTest: at, map: m.map || null, alphaMap: m.alphaMap || null, wireframe: !!m.wireframe });
        if (disp) Object.assign(dm, { displacementMap: disp, displacementScale: m.displacementScale, displacementBias: m.displacementBias });
      }
      let p;
      if (inst) { p = new InstancedMesh(o.geometry, dm, 1); if (ic) p.instanceColor = new InstancedBufferAttribute(new Float32Array(3), 3); }
      else p = new Mesh(o.geometry, dm);
      p.name = 'depth-variant'; depthVariants.set(k, p); out.push(p);
    }
  });
  return out;
}
// Light state: the depth program key still carries the light counts, and the shadow pass runs inside render() before that
// render's setupLights, so it keys with the light state left by the previous render of the same scene: in play that is the
// viewmodel pass (its camera sees the viewmodel key light and the flash lights only: 2 directional, 6 point), not the world
// camera's (1 directional, 14 point). So the proxies are compiled once per camera given: pass the world and viewmodel cameras.
/** link the shadow depth programs of the casters under `object` that are not linked yet (see above); resolves when linked.
 *  `camera` may be an array (one light state per camera, e.g. [G.camera, G.render.viewCamera]); falsy entries are skipped. */
export function compileShadowDepth(gl, object, camera, scene) {
  if (!gl || !gl.shadowMap || !gl.shadowMap.enabled || typeof gl.compileAsync !== 'function' || param('warmshadow') === '0') return Promise.resolve(0);
  const cams = (Array.isArray(camera) ? camera : [camera]).filter((c, i, a) => c && a.indexOf(c) === i);
  if (!cams.length) return Promise.resolve(0);
  const ps = depthProxies(gl, object);
  if (!ps.length) return Promise.resolve(0);
  if (!depthRT) depthRT = new WebGLRenderTarget(4, 4);
  const prev = gl.getRenderTarget(), group = { traverse: (fn) => ps.forEach(fn), traverseVisible() {} };
  try {
    gl.setRenderTarget(depthRT);
    return Promise.all(cams.map((c) => gl.compileAsync(group, c, scene))).then(() => ps.length);
  } finally {
    gl.setRenderTarget(prev);
  }
}
/** the cameras whose light states the shadow pass can key with (see compileShadowDepth) */
export const shadowCams = (G) => [G.camera, G.render && G.render.viewCamera];

export function installPrewarm(G, root, stats = {}) {
  const R = G.render, gl = G.renderer;
  if (!R || typeof R.onLevelReady !== 'function' || !gl || typeof gl.initTexture !== 'function') return stats;
  const WARM_TEX_MS = +(param('warmtex') ?? 900), WARM_FRAME_MS = 3;
  const props = gl.properties;
  // three's per-program error check (getProgramInfoLog + 2 getShaderInfoLog on first use) is a synchronous GPU-process round trip
  // per program: ~0.9 s of the load for ~300 programs. Off during the load; after ready, linked programs are checked a dozen at
  // a time (only once they report completion) and failures are logged as errors as before. ?glcheck=1 keeps three's check.
  const GLCHECK = param('glcheck') === '1' || !gl.debug;
  if (!GLCHECK) gl.debug.checkShaderErrors = false;
  const uploaded = (t) => { try { return !!props.get(t).__webglInit; } catch { return true; } };
  const orig = R.onLevelReady;
  // texture -> { t, pts: [[x, z, r]...] (up to 6 users), d }
  const seen = new Map(), pending = [];
  const upload = (t) => { try { gl.initTexture(t); return true; } catch (e) { return false; } };
  const c = new Vector3(), camP = new Vector3();
  // frame-rate: why the after-ready re-scan running now was started (FR_SCAN): 1 a texture was made or a re-scan was asked
  // for, 2 only the RESCAN fallback, 3 only the old every-300-frames rule (a pass FR_SCAN skips; ?frscan=0 runs them).
  // stats.foundBy counts the textures each kind of pass found first and stats.foundLate names those of kinds 2 and 3: the
  // ones FR_SCAN finds later than the old rule did (their upload then happens on first sight, as for any texture it misses)
  let passWhy = 0;
  const foundBy = [0, 0, 0, 0], foundLate = [];
  stats.foundBy = foundBy;
  stats.foundLate = foundLate;
  const visit = (o) => {
    const ms = matsOf(o);
    if (!ms.length) return;
    let pt = null;
    for (const m of ms) for (const t of texOf(m)) {
      let e = seen.get(t);
      if (!e) {
        e = { t, pts: [], d: Infinity }; seen.set(t, e); pending.push(e);
        foundBy[passWhy]++;
        if (passWhy > 1 && foundLate.length < 16) foundLate.push(`${passWhy}:${t.name || t.image?.src || t.id}`);
      }
      if (e.pts.length >= 6) continue;
      if (!pt) {
        const g = o.geometry;
        if (g && !g.boundingSphere && g.attributes && g.attributes.position && !o.isInstancedMesh) g.computeBoundingSphere();
        const s = g && g.boundingSphere;
        if (s && !o.isInstancedMesh) { c.copy(s.center).applyMatrix4(o.matrixWorld); pt = [c.x, c.z, s.radius * o.matrixWorld.getMaxScaleOnAxis()]; }
        else { o.getWorldPosition(c); pt = [c.x, c.z, o.isInstancedMesh ? 400 : 50]; }
      }
      e.pts.push(pt);
    }
  };
  const collect = () => { root.updateMatrixWorld(true); root.traverse(visit); };
  // team world (perf): after ready the re-scan for lazily created textures is a resumable traversal, ~2 ms a frame, using the
  // matrices the renderer keeps current (a full traverse + forced updateMatrixWorld every 120 frames was a ~100 ms hitch).
  let scan = null;
  const scanStep = (budget) => {
    if (!scan) scan = [root];
    const t = performance.now();
    let k = 0;
    while (scan.length) {
      const o = scan.pop();
      visit(o);
      for (let i = 0; i < o.children.length; i++) scan.push(o.children[i]);
      if ((++k & 63) === 0 && performance.now() - t > budget) return false;
    }
    scan = null;
    return true;
  };
  const rank = (p) => {
    for (const e of pending) { let d = Infinity; for (const q of e.pts) d = Math.min(d, Math.hypot(q[0] - p.x, q[1] - p.z) - q[2]); e.d = d; }
    pending.sort((a, b) => a.d - b.d);
  };
  // HTMLImageElement textures are decoded synchronously inside texImage/texSubImage (WebGL wants un-premultiplied pixels, so the
  // browser's decoded cache cannot be used): that was ~3 s of main thread on the load. createImageBitmap decodes on worker
  // threads in parallel; the bitmap is swapped into texture.source for the upload and swapped back (and closed) once every
  // collected texture sharing that source has uploaded, so a later needsUpdate re-uploads from the original image. ?bitmap=0 skips.
  const BMP = param('bitmap') !== '0' && typeof createImageBitmap === 'function' && typeof HTMLImageElement !== 'undefined';
  const converting = new WeakSet();
  // Shared sources: most hotspot kits call `new TextureLoader().load(url)` per material, so the same 2048² walk texture
  // (concrete/asphalt/grass/pavers) was ~100 separate Sources, each its own GL texture: ~100 x 16 MB (+mips) of GPU memory and
  // a 40-100 ms upload apiece. Not-yet-uploaded image textures with the same URL and unpack state are pointed at one Source,
  // so three (r180 keys GL textures by Source + sampler state) uploads each image once. ?dedupe=0 skips.
  const DEDUPE = param('dedupe') !== '0' && typeof HTMLImageElement !== 'undefined';
  const canon = new Map();
  const dedupe = (list) => {
    if (!DEDUPE) return;
    for (const e of list) {
      const t = e.t, sr = t.source, img = sr && sr.data;
      if (!img || !(img instanceof HTMLImageElement) || !img.complete || !img.naturalWidth || converting.has(sr) || uploaded(t) || t.isCanvasTexture) continue;
      const k = (img.currentSrc || img.src) + '|' + t.flipY + '|' + t.premultiplyAlpha + '|' + (!t.colorSpace || t.colorSpace === 'NoColorSpace');
      if (!k || k[0] === '|' || /^(data|blob):/.test(k)) continue;
      const c = canon.get(k);
      if (!c) { canon.set(k, sr); continue; }
      if (c === sr || converting.has(c) || !(c.data instanceof HTMLImageElement)) continue;
      t.source = c; t.version++; // own version only: the shared Source keeps its upload state
      stats.deduped = (stats.deduped || 0) + 1;
    }
  };
  const toBitmaps = (list) => {
    dedupe(list);
    if (!BMP) return Promise.resolve(0);
    const bySrc = new Map();
    for (const e of list) {
      const t = e.t, sr = t.source, img = sr && sr.data;
      if (!img || !(img instanceof HTMLImageElement) || !img.complete || !img.naturalWidth || converting.has(sr) || uploaded(t)) continue;
      let ts = bySrc.get(sr); if (!ts) bySrc.set(sr, (ts = [])); ts.push(t);
    }
    const jobs = [];
    for (const [sr, ts] of bySrc) {
      const flip = ts[0].flipY, pre = ts[0].premultiplyAlpha, raw = !ts[0].colorSpace || ts[0].colorSpace === 'NoColorSpace';
      if (ts.some((t) => t.flipY !== flip || t.premultiplyAlpha !== pre || (!t.colorSpace || t.colorSpace === 'NoColorSpace') !== raw)) continue;
      const img = sr.data;
      converting.add(sr);
      // same unpack state three would use: colour conversion only for colour (sRGB) maps, none for data maps (normal, roughness).
      // From a fetched Blob (HTTP cache hit) the decode runs on Chrome's worker threads; createImageBitmap(HTMLImageElement)
      // decodes synchronously on the main thread (measured 1.9 s), so it is only the fallback for data:/blob: URLs.
      const opts = { imageOrientation: flip ? 'flipY' : 'from-image', premultiplyAlpha: pre ? 'premultiply' : 'none', colorSpaceConversion: raw ? 'none' : 'default' };
      const url = img.currentSrc || img.src;
      // force-cache: the <img> has just downloaded this file; campus files are served `max-age=0`, so a plain fetch would ask the
      // server again for each one (and download it again from a server that sends no validator)
      const src = /^https?:/.test(url) ? fetch(url, { cache: 'force-cache' }).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(r.status)))).then((b) => createImageBitmap(b, opts)) : createImageBitmap(img, opts);
      jobs.push(src.then((bmp) => {
        converting.delete(sr);
        const tl = ts.filter((t) => !uploaded(t));
        if (sr.data !== img || !tl.length) { bmp.close(); return 0; }
        sr.data = bmp;
        let left = tl.length;
        for (const t of tl) {
          const prevCb = t.onUpdate, f0 = t.flipY, p0 = t.premultiplyAlpha;
          t.flipY = false; t.premultiplyAlpha = false; // already applied in the bitmap (and ignored for bitmaps by most browsers)
          t.onUpdate = function (tex) {
            t.onUpdate = prevCb; t.flipY = f0; t.premultiplyAlpha = p0;
            if (prevCb) prevCb.call(this, tex);
            if (--left === 0 && sr.data === bmp) { sr.data = img; bmp.close(); }
          };
        }
        stats.bitmaps = (stats.bitmaps || 0) + 1;
        return 1;
      }, () => { converting.delete(sr); return 0; }));
    }
    return Promise.all(jobs);
  };
  // an image an upload would decode on the main thread, and that toBitmaps can decode on a worker instead
  const undecoded = (t) => {
    const img = t.source && t.source.data;
    return BMP && img instanceof HTMLImageElement && img.complete && !!img.naturalWidth && /^https?:/.test(img.currentSrc || img.src);
  };
  const uploadNear = (t0, budget) => {
    let n = 0;
    for (let i = 0; i < pending.length; i++) {
      const e = pending[i];
      if (uploaded(e.t)) { pending.splice(i--, 1); continue; }
      if (performance.now() - t0 > budget) break;
      if (converting.has(e.t.source)) continue; // still decoding off-thread: uploaded after ready (late tick)
      if (ready(e.t) && upload(e.t)) { pending.splice(i--, 1); n++; }
    }
    return n;
  };
  R.onLevelReady = async function (...a) {
    R.onLevelReady = orig; // one-shot
    const t0 = performance.now();
    const cam = G.camera;
    // shaders first: the programs compile on the GPU process while the textures decode and upload here
    let pc = null;
    if (cam && G.scene && typeof gl.compileAsync === 'function' && param('warmc') !== '0') {
      try { pc = compileForWorld(gl, G.scene, cam); } catch (e) { console.warn('[hifi] prewarm compile', e); }
      // shadow depth variants (compileShadowDepth): linked in parallel with the rest
      try { const pd = compileShadowDepth(gl, G.scene, [cam, G.render && G.render.viewCamera], G.scene).then((n) => { stats.depthVariants = n; }); pc = pc ? Promise.all([pc, pd]) : pd; } catch (e) { console.warn('[hifi] prewarm shadow depth', e); }
    }
    stats.compileStartMs = Math.round(performance.now() - t0);
    // three reads each program's active uniforms/attributes (getProgramParameter + getActiveUniform, synchronous GPU-process
    // round trips) on its first draw: ~0.8 s inside the first frame. Do it here, while the main thread would otherwise idle on
    // the bitmap decodes / parallel link, for every program as soon as KHR_parallel_shader_compile reports it linked.
    const ctx = gl.getContext(), kpc = ctx.getExtension('KHR_parallel_shader_compile'), primed = new WeakSet();
    let pumpT = 0;
    const prime = (all) => {
      const s = performance.now();
      for (const p of gl.info.programs || []) {
        if (!p || !p.program || primed.has(p)) continue;
        if (!all && kpc && !ctx.getProgramParameter(p.program, kpc.COMPLETION_STATUS_KHR)) continue;
        primed.add(p);
        try { p.getUniforms(); p.getAttributes(); stats.primed = (stats.primed || 0) + 1; } catch { /* failed link: three reports it on use */ }
        if (!all && performance.now() - s > 8) break;
      }
    };
    if (kpc && param('prime') !== '0') { const pump = () => { prime(false); pumpT = setTimeout(pump, 4); }; pumpT = setTimeout(pump, 4); }
    try {
      collect();
      rank(cam ? cam.getWorldPosition(camP) : camP.set(0, 0, 0));
      const tb = performance.now();
      await Promise.race([toBitmaps(pending), new Promise((r) => setTimeout(r, +(param('bitmapms') ?? 800)))]);
      stats.bitmapMs = Math.round(performance.now() - tb);
      stats.textures = uploadNear(performance.now(), WARM_TEX_MS);
    } catch (e) { console.warn('[hifi] prewarm textures', e); }
    stats.texMs = Math.round(performance.now() - t0) - stats.compileStartMs;
    const t1 = performance.now();
    try { if (pc) await pc; } catch (e) { console.warn('[hifi] prewarm compile', e); }
    if (pumpT) { clearTimeout(pumpT); pumpT = 0; const tp = performance.now(); prime(true); stats.primeTailMs = Math.round(performance.now() - tp); }
    stats.compileMs = Math.round(performance.now() - t1);
    stats.progsWarm = (gl.info.programs || []).length;
    const t2 = performance.now();
    try { return await orig.apply(this, a); }
    finally {
      stats.origMs = Math.round(performance.now() - t2);
      stats.ms = Math.round(performance.now() - t0);
      stats.pending = pending.length;
      // after ready: nearest-first uploads within WARM_FRAME_MS per frame (always at least one); re-rank every 60 frames
      let frame = 0, texId = -1;
      stats.late = 0;
      stats.scans = 0;
      stats.scansSkipped = 0;
      const queue = createLateQueue({ uploaded, ready, busy: (t) => converting.has(t.source), undecoded, upload, decode: toBitmaps });
      (G.campusTick = G.campusTick || []).push(() => {
        frame++;
        if (frame === 1 || frame === 30) stats['progsF' + frame] = (gl.info.programs || []).length;
        if (scan) scanStep(2);
        else if (frame % 300 === 0) {
          const id = new Texture().id, made = id !== texId + 1;
          texId = id;
          const why = made || rescanAsked ? 1 : frame % RESCAN === 0 ? 2 : FR_SCAN ? 0 : 3;
          rescanAsked = false;
          if (why) { passWhy = why; stats.scans++; scanStep(2); } else stats.scansSkipped++;
        }
        if (!pending.length) return;
        if (frame % 60 === 1 && G.camera) rank(G.camera.getWorldPosition(camP));
        stats.late += queue.step(pending, WARM_FRAME_MS);
        stats.pending = pending.length;
      });
      if (!GLCHECK) {
        const ctx = gl.getContext(), ext = ctx.getExtension('KHR_parallel_shader_compile'), checked = new WeakSet();
        let f = 0;
        stats.glBad = 0;
        G.campusTick.push(() => {
          if (f++ % 30 !== 5) return;
          let n = 0;
          for (const p of gl.info.programs || []) {
            if (!p || !p.program || checked.has(p)) continue;
            if (ext && !ctx.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR)) continue;
            checked.add(p);
            if (!ctx.getProgramParameter(p.program, ctx.LINK_STATUS)) {
              stats.glBad++;
              const vs = p.vertexShader && ctx.getShaderInfoLog(p.vertexShader), fs = p.fragmentShader && ctx.getShaderInfoLog(p.fragmentShader);
              console.error(`[hifi] shader program "${p.name}" failed to link: ${ctx.getProgramInfoLog(p.program)}\nVS: ${vs}\nFS: ${fs}`);
            }
            if (++n >= 12) break;
          }
        });
      }
    }
  };
  return stats;
}
