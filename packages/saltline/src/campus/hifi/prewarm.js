// Prewarm for the hifi level: compile every material and upload the textures near the spawn while the loading screen is still
// up, so the first time a hotspot (or a hidden LOD level / far proxy) comes into view no shader compile stalls the frame, and
// upload the remaining textures nearest-first after __ready within a small per-frame budget.
//
// How: wraps G.render.onLevelReady once (installProbes wraps it again, outside this one).
//  1. textures: every texture under `root` gets a priority = distance from the spawn camera to the nearest object using it;
//     ready ones are uploaded with renderer.initTexture nearest-first until WARM_TEX_MS is spent (?warmtex=<ms>);
//  2. shaders: renderer.compileAsync(scene, camera) with the main render target's output state (a 4 px half-float target
//     when the post chain is on, as render.js renders into one), so programs link in parallel (KHR_parallel_shader_compile)
//     instead of one by one inside the first frames / render.js' interior cube capture. three r180 compile() walks every
//     object, visible or not, so hidden LOD levels and culled hotspots are compiled too without un-hiding anything;
//  3. the original onLevelReady (interior probe capture + its own compileAsync, now all cache hits).
// After ready, G.campusTick uploads the pending textures, nearest to the current camera first, while a frame has spent less
// than WARM_FRAME_MS on them (at least one per frame); lazily created textures are picked up by a re-scan every 120 frames.
// Measured on the integrated map (M5 Pro, loaded): the old "show everything + upload all + render.js compile" took 3.9 s (walk)
// to 6.8 s (shooter) of the ready time.
import { HalfFloatType, Vector3, WebGLRenderTarget } from 'three';

const texOf = (m) => {
  const out = [];
  for (const k in m) { const v = m[k]; if (v && v.isTexture) out.push(v); }
  if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) out.push(v); }
  return out;
};
const matsOf = (o) => (o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []);
const ready = (t) => t.version > 0 && !t.isRenderTargetTexture && (t.isCompressedTexture || t.isDataTexture || t.isCanvasTexture || (t.image && (t.image.width || t.image.videoWidth || t.image.length)));
const param = (k) => (typeof location !== 'undefined' ? new URLSearchParams(location.search).get(k) : null);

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
  const visit = (o) => {
    const ms = matsOf(o);
    if (!ms.length) return;
    let pt = null;
    for (const m of ms) for (const t of texOf(m)) {
      let e = seen.get(t);
      if (!e) { e = { t, pts: [], d: Infinity }; seen.set(t, e); pending.push(e); }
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
  const toBitmaps = (list) => {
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
      const src = /^https?:/.test(url) ? fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(r.status)))).then((b) => createImageBitmap(b, opts)) : createImageBitmap(img, opts);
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
    let rt = null, pc = null;
    if (cam && G.scene && typeof gl.compileAsync === 'function' && param('warmc') !== '0') {
      rt = param('post') === '0' ? null : new WebGLRenderTarget(4, 4, { type: HalfFloatType });
      const prev = gl.getRenderTarget();
      try { gl.setRenderTarget(rt); pc = gl.compileAsync(G.scene, cam); } catch (e) { console.warn('[hifi] prewarm compile', e); } finally { gl.setRenderTarget(prev); }
    }
    stats.compileStartMs = Math.round(performance.now() - t0);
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
    if (rt) rt.dispose();
    stats.compileMs = Math.round(performance.now() - t1);
    const t2 = performance.now();
    try { return await orig.apply(this, a); }
    finally {
      stats.origMs = Math.round(performance.now() - t2);
      stats.ms = Math.round(performance.now() - t0);
      stats.pending = pending.length;
      // after ready: nearest-first uploads within WARM_FRAME_MS per frame (always at least one); re-rank every 60 frames
      let frame = 0;
      stats.late = 0;
      (G.campusTick = G.campusTick || []).push(() => {
        frame++;
        if (scan || frame % 300 === 0) { if (scanStep(2)) toBitmaps(pending); else return; }
        if (!pending.length) return;
        if (frame % 60 === 1 && G.camera) rank(G.camera.getWorldPosition(camP));
        const f0 = performance.now();
        for (let i = 0; i < pending.length; i++) {
          const e = pending[i];
          if (uploaded(e.t)) { pending.splice(i--, 1); continue; }
          if (!ready(e.t) || converting.has(e.t.source)) continue; // decoding off-thread: upload the bitmap next frames
          upload(e.t); pending.splice(i--, 1); stats.late++;
          if (performance.now() - f0 > WARM_FRAME_MS) break;
        }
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
