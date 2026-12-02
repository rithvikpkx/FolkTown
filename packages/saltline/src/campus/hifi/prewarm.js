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
  const uploaded = (t) => { try { return !!props.get(t).__webglInit; } catch { return true; } };
  const orig = R.onLevelReady;
  // texture -> { t, pts: [[x, z, r]...] (up to 6 users), d }
  const seen = new Map(), pending = [];
  const upload = (t) => { try { gl.initTexture(t); return true; } catch (e) { return false; } };
  const c = new Vector3(), camP = new Vector3();
  const collect = () => {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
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
    });
  };
  const rank = (p) => {
    for (const e of pending) { let d = Infinity; for (const q of e.pts) d = Math.min(d, Math.hypot(q[0] - p.x, q[1] - p.z) - q[2]); e.d = d; }
    pending.sort((a, b) => a.d - b.d);
  };
  R.onLevelReady = async function (...a) {
    R.onLevelReady = orig; // one-shot
    const t0 = performance.now();
    const cam = G.camera;
    try {
      collect();
      rank(cam ? cam.getWorldPosition(camP) : camP.set(0, 0, 0));
      let n = 0;
      for (let i = 0; i < pending.length; i++) {
        const e = pending[i];
        if (uploaded(e.t)) { pending.splice(i--, 1); continue; }
        if (performance.now() - t0 > WARM_TEX_MS) break;
        if (ready(e.t) && upload(e.t)) { pending.splice(i--, 1); n++; }
      }
      stats.textures = n;
    } catch (e) { console.warn('[hifi] prewarm textures', e); }
    stats.texMs = Math.round(performance.now() - t0);
    const t1 = performance.now();
    if (cam && G.scene && typeof gl.compileAsync === 'function' && param('warmc') !== '0') {
      const rt = param('post') === '0' ? null : new WebGLRenderTarget(4, 4, { type: HalfFloatType });
      const prev = gl.getRenderTarget();
      let p = null;
      try { gl.setRenderTarget(rt); p = gl.compileAsync(G.scene, cam); } catch (e) { console.warn('[hifi] prewarm compile', e); } finally { gl.setRenderTarget(prev); }
      try { if (p) await p; } catch (e) { console.warn('[hifi] prewarm compile', e); }
      if (rt) rt.dispose();
    }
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
        if (!pending.length && frame % 120 !== 119) { frame++; return; }
        frame++;
        if (frame % 120 === 0) collect();
        if (frame % 60 === 1 && G.camera) rank(G.camera.getWorldPosition(camP));
        const f0 = performance.now();
        for (let i = 0; i < pending.length; i++) {
          const e = pending[i];
          if (uploaded(e.t)) { pending.splice(i--, 1); continue; }
          if (!ready(e.t)) continue;
          upload(e.t); pending.splice(i--, 1); stats.late++;
          if (performance.now() - f0 > WARM_FRAME_MS) break;
        }
        stats.pending = pending.length;
      });
    }
  };
  return stats;
}
