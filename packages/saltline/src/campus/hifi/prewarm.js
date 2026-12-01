// Prewarm for the hifi level: upload every texture and compile every material under the level root while the loading
// screen is still up, so the first time a hotspot (or a hidden LOD level / far proxy) comes into view no texture upload or
// shader compile stalls the frame (measured: 80–700 ms hitches from 1–2K hotspot textures uploading on first sight).
//
// How: wraps G.render.onLevelReady once. Before it runs, every hidden object under `root` is made visible and every
// ready texture is uploaded with renderer.initTexture; the original onLevelReady then does its usual compileAsync(scene,
// camera) (so programs are compiled for the real render target / lights / fog), and visibility is restored afterwards.
// Textures whose images are still loading are uploaded later, at most one per frame (never a burst), from G.campusTick.
const texOf = (m) => {
  const out = [];
  for (const k in m) { const v = m[k]; if (v && v.isTexture) out.push(v); }
  if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) out.push(v); }
  return out;
};
const matsOf = (o) => (o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []);
const ready = (t) => t.version > 0 && (t.isCompressedTexture || t.isDataTexture || t.isCanvasTexture || (t.image && (t.image.width || t.image.videoWidth || t.image.length)));

export function installPrewarm(G, root, stats = {}) {
  const R = G.render, gl = G.renderer;
  if (!R || typeof R.onLevelReady !== 'function' || !gl || typeof gl.initTexture !== 'function') return stats;
  const props = gl.properties;
  const uploaded = (t) => { try { return !!props.get(t).__webglInit; } catch { return true; } };
  const orig = R.onLevelReady;
  const seen = new Set(), pending = [];
  const upload = (t) => { try { gl.initTexture(t); return true; } catch (e) { return false; } };
  const collect = () => {
    root.traverse((o) => { for (const m of matsOf(o)) for (const t of texOf(m)) if (!seen.has(t)) { seen.add(t); pending.push(t); } });
  };
  R.onLevelReady = async function (...a) {
    R.onLevelReady = orig; // one-shot
    const t0 = performance.now();
    const shown = [];
    try {
      root.traverse((o) => { if (!o.visible) { o.visible = true; shown.push(o); } });
      collect();
      let n = 0;
      for (let i = pending.length - 1; i >= 0; i--) { const t = pending[i]; if (uploaded(t)) { pending.splice(i, 1); continue; } if (ready(t) && upload(t)) { pending.splice(i, 1); n++; } }
      stats.textures = n; stats.shown = shown.length;
    } catch (e) { console.warn('[hifi] prewarm textures', e); }
    try { return await orig.apply(this, a); }
    finally {
      for (const o of shown) o.visible = false;
      stats.ms = Math.round(performance.now() - t0);
      stats.pending = pending.length;
      // late images (still loading at level-ready): one upload per frame once they arrive; re-scan the root now and then
      // for textures that modules create lazily
      let frame = 0;
      (G.campusTick = G.campusTick || []).push(() => {
        if (++frame % 120 === 0) collect();
        for (let i = 0; i < pending.length; i++) {
          const t = pending[i];
          if (uploaded(t)) { pending.splice(i--, 1); continue; }
          if (ready(t)) { upload(t); pending.splice(i, 1); stats.late = (stats.late || 0) + 1; break; }
        }
      });
    }
  };
  return stats;
}
