// Campus reflection probes for the hifi level: five 128 px cube captures (WALC/Bell Tower, Memorial Mall, PMU, West/Bechtel,
// North/Mackey) filtered with PMREM, assigned per mesh to the nearest probe on glossy materials (roughness <= 0.35, not opted
// out with material.userData.campusProbe === false) inside the hotspot groups, so glass and polished stone reflect the real
// surrounding campus instead of the sky-only scene.environment.
//
// How: wraps G.render.onLevelReady once (install after installPrewarm, so the prewarm upload + compileAsync run first), then
// captures with tone mapping off and the sky in env mode (as render.js does for its interior probe). URL: ?probes=0 skips.
import { CubeCamera, HalfFloatType, NoToneMapping, PMREMGenerator, Vector3, WebGLCubeRenderTarget } from 'three';

export const PROBES = [
  { id: 'walc-belltower', x: 15, z: -10, dy: 4 },
  { id: 'memorial-mall', x: -20, z: 240, dy: 4 },
  { id: 'pmu', x: 230, z: 270, dy: 4 },
  { id: 'west-bechtel', x: -430, z: 10, dy: 4 },
  { id: 'north-mackey', x: -200, z: -600, dy: 5 },
];

const matsOf = (o) => (o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []);
export const wantsProbe = (m) => !!m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) && !(m.userData && m.userData.campusProbe === false) && m.roughness <= 0.35;

/** nearest probe index for a world point (x, z) */
export function nearestProbe(x, z, probes = PROBES) {
  let best = 0, bd = Infinity;
  probes.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = i; } });
  return best;
}

/**
 * Assign probe textures to glossy materials under the groups. Materials shared between meshes near different probes get the
 * probe nearest to the first mesh seen (a material is not cloned: merged Buf meshes share one per kit).
 */
export function assignProbes(groups, textures, probes = PROBES) {
  const done = new Set(), c = new Vector3();
  let n = 0;
  for (const g of groups) {
    if (!g) continue;
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of matsOf(o)) {
        if (done.has(m) || !wantsProbe(m)) continue;
        done.add(m);
        if (o.geometry && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        c.copy(o.geometry && o.geometry.boundingSphere ? o.geometry.boundingSphere.center : c.set(0, 0, 0)).applyMatrix4(o.matrixWorld);
        const t = textures[nearestProbe(c.x, c.z, probes)];
        if (!t) continue;
        m.envMap = t;
        if (m.envMapIntensity === undefined || m.envMapIntensity === 1) m.envMapIntensity = 1.0;
        m.needsUpdate = true;
        n++;
      }
    });
  }
  return n;
}

export function installProbes(G, groups, { terrain = G.terrain, size = 128, stats = {} } = {}) {
  const R = G.render, gl = G.renderer;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  if (!R || typeof R.onLevelReady !== 'function' || !gl || (q && q.get('probes') === '0')) return stats;
  const prev = R.onLevelReady;
  R.onLevelReady = async function (...a) {
    R.onLevelReady = prev; // one-shot
    const res = await prev.apply(this, a);
    const t0 = performance.now();
    try {
      const gs = (typeof groups === 'function' ? groups() : groups) || [];
      const vis = gs.map((g) => g && g.visible);
      gs.forEach((g) => { if (g) g.visible = true; }); // culled hotspots still belong in the reflections
      let textures;
      try { textures = capture(G, terrain, size); } finally { gs.forEach((g, i) => { if (g) g.visible = vis[i]; }); }
      stats.assigned = assignProbes(gs, textures);
      stats.probes = textures.length;
      G.campusProbes = PROBES.map((p, i) => ({ ...p, texture: textures[i] }));
    } catch (e) { console.warn('[hifi] probes failed', e); }
    stats.ms = Math.round(performance.now() - t0);
    return res;
  };
  return stats;
}

function capture(G, terrain, size) {
  const gl = G.renderer, R = G.render, scene = G.scene;
  const rt = new WebGLCubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: false });
  const cam = new CubeCamera(0.2, 900, rt);
  const pm = new PMREMGenerator(gl);
  const out = [];
  const tm = gl.toneMapping, skyU = R.sky && R.sky.material && R.sky.material.uniforms && R.sky.material.uniforms.uEnv;
  const prevTarget = gl.getRenderTarget();
  try {
    gl.toneMapping = NoToneMapping;
    if (skyU) skyU.value = 1;
    for (const p of PROBES) {
      const y = (terrain ? terrain.heightAt(p.x, p.z) : 0) + p.dy;
      cam.position.set(p.x, y, p.z);
      cam.updateMatrixWorld(true);
      cam.update(gl, scene);
      out.push(pm.fromCubemap(rt.texture).texture);
    }
  } finally {
    gl.toneMapping = tm;
    if (skyU) skyU.value = 0;
    gl.setRenderTarget(prevTarget);
    pm.dispose();
    rt.dispose();
  }
  return out;
}
