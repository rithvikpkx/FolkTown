// Campus reflection probes for the hifi level: five 256 px cube captures (WALC/Bell Tower, Memorial Mall, PMU, West/Bechtel,
// North/Mackey) filtered with PMREM, assigned per mesh to the nearest probe on glossy materials (roughness <= 0.35, not opted
// out with material.userData.campusProbe === false) inside the hotspot groups, so glass and polished stone reflect the real
// surrounding campus instead of the sky-only scene.environment.
//
// How: wraps G.render.onLevelReady once (install after installPrewarm, so the prewarm upload + compileAsync run first), then
// captures with tone mapping off and the sky in env mode (as render.js does for its interior probe). URL: ?probes=0 skips.
import { CubeCamera, HalfFloatType, NoToneMapping, Vector3, WebGLCubeRenderTarget } from 'three';
import { sharedPmrem } from '../env/sky.js';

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

// team world (perf): 256 px, the size of render.js' sky PMREM (scene.environment): the same cube-UV size gives the same shader
// program key, so assigning a probe to ~200 glossy materials after ready does not recompile them in the next frame.
export function installProbes(G, groups, { terrain = G.terrain, size = 256, stats = {} } = {}) {
  const R = G.render, gl = G.renderer;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  if (!R || typeof R.onLevelReady !== 'function' || !gl || (q && q.get('probes') === '0')) return stats;
  const prev = R.onLevelReady;
  G.campusProbeCtx = { groups, terrain, size, stats };
  const finish = (textures, t0) => {
    const gs = (typeof groups === 'function' ? groups() : groups) || [];
    stats.assigned = assignProbes(gs, textures);
    stats.probes = textures.length;
    G.campusProbes = PROBES.map((p, i) => ({ ...p, texture: textures[i] }));
    stats.ms = Math.round(performance.now() - t0);
    stats.done = true;
  };
  // team world (perf): by default the captures run after __ready, one cube face per frame and one PMREM filter per frame
  // (~10-20 ms each instead of 0.6-1.1 s on the load); glossy materials use the sky environment until their probe is assigned
  // (stats.done). ?probes=sync captures during the load as before.
  if (!(q && q.get('probes') === 'sync')) {
    R.onLevelReady = async function (...a) {
      R.onLevelReady = prev; // one-shot
      const res = await prev.apply(this, a);
      const job = captureJob(G, terrain, size, groups, 400);
      let t0 = 0, busy = 0, wait = +(q && q.get('probewait') || 120), worst = 0;
      stats.deferred = true; stats.work = 0;
      (G.campusTick = G.campusTick || []).push(function tick() {
        if (job.done) return;
        if (wait-- > 0) return; // let the first frames and the texture trickle settle
        if (!t0) t0 = performance.now();
        const w = performance.now();
        try { job.step(); } catch (e) { console.warn('[hifi] probes failed', e); job.abort(); }
        const dt = performance.now() - w;
        busy += dt; worst = Math.max(worst, dt); wait = 1; // one step every other frame
        if (job.done) {
          stats.work = Math.round(busy); stats.worst = Math.round(worst);
          if (job.textures) try { finish(job.textures, t0); } catch (e) { console.warn('[hifi] probes assign failed', e); }
          const i = G.campusTick.indexOf(tick); if (i >= 0) G.campusTick.splice(i, 1);
        }
      });
      return res;
    };
    return stats;
  }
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
      finish(textures, t0);
    } catch (e) { console.warn('[hifi] probes failed', e); }
    stats.ms = Math.round(performance.now() - t0);
    return res;
  };
  return stats;
}

/** incremental capture: step() renders one cube face (or filters one finished cube); .done / .textures when finished */
// team world (night mode): one PMREMGenerator for the sky env and every probe capture, never disposed, so re-capturing after
// the day/night toggle compiles nothing (a fresh generator compiles its blur / cube-UV programs and drops them again)
function captureJob(G, terrain, size, groups, far = 900) {
  const gl = G.renderer, R = G.render, scene = G.scene;
  const rt = new WebGLCubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: false });
  const cam = new CubeCamera(0.2, far, rt); // 400 m when deferred: what is beyond is a few texels; keeps far hotspots' textures out of it
  const pm = sharedPmrem(gl);
  const out = [];
  let p = 0, face = 0;
  const job = { done: false, textures: null };
  const cleanup = () => { rt.dispose(); job.done = true; };
  job.abort = () => { for (const t of out) t.dispose(); cleanup(); };
  job.step = () => {
    if (job.done) return;
    if (face === 6) { // filter the finished cube, then move to the next probe
      out.push(pm.fromCubemap(rt.texture).texture);
      p++; face = 0;
      if (p >= PROBES.length) { job.textures = out; cleanup(); }
      return;
    }
    const pr = PROBES[p];
    if (face === 0) {
      cam.position.set(pr.x, (terrain ? terrain.heightAt(pr.x, pr.z) : 0) + pr.dy, pr.z);
      cam.updateMatrixWorld(true);
      if (cam.coordinateSystem !== gl.coordinateSystem) { cam.coordinateSystem = gl.coordinateSystem; cam.updateCoordinateSystem(); }
    }
    const gs = (typeof groups === 'function' ? groups() : groups) || [];
    const vis = gs.map((g) => g && g.visible);
    const tm = gl.toneMapping, skyU = R.sky && R.sky.material && R.sky.material.uniforms && R.sky.material.uniforms.uEnv;
    const prevTarget = gl.getRenderTarget(), xr = gl.xr.enabled, shadowAuto = gl.shadowMap.autoUpdate, shadowNeeds = gl.shadowMap.needsUpdate;
    try {
      gs.forEach((g) => { if (g) g.visible = true; }); // culled hotspots still belong in the reflections
      gl.toneMapping = NoToneMapping; gl.xr.enabled = false; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = false; // the frame's shadow map is reused
      if (skyU) skyU.value = 1;
      gl.setRenderTarget(rt, face);
      gl.render(scene, cam.children[face]);
    } finally {
      gs.forEach((g, i) => { if (g) g.visible = vis[i]; });
      gl.toneMapping = tm; gl.xr.enabled = xr; gl.shadowMap.autoUpdate = shadowAuto; gl.shadowMap.needsUpdate = shadowNeeds;
      if (skyU) skyU.value = 0;
      gl.setRenderTarget(prevTarget);
    }
    face++;
  };
  return job;
}

/**
 * Re-capture the probes (after the sky changes: env/sky.js setTod), one cube face every other frame as the deferred load
 * capture; the new textures (same size, so the same programs) replace the old ones on the same materials, then the old ones
 * are freed. A second call while one runs restarts it. @returns false when probes are off or not captured yet
 */
let reJob = null;
export function recaptureProbes(G) {
  const ctx = G.campusProbeCtx;
  if (!ctx || !ctx.stats.done || !G.campusProbes) return false;
  if (reJob && !reJob.done) reJob.abort();
  const job = (reJob = captureJob(G, ctx.terrain, ctx.size, ctx.groups, 400));
  const t0 = performance.now();
  let wait = 1;
  (G.campusTick = G.campusTick || []).push(function tick() {
    const drop = () => { const i = G.campusTick.indexOf(tick); if (i >= 0) G.campusTick.splice(i, 1); };
    if (job.done && !job.textures) return drop(); // aborted
    if (wait-- > 0) return;
    try { job.step(); } catch (e) { console.warn('[hifi] probe recapture failed', e); job.abort(); return drop(); }
    wait = 1;
    if (!job.done) return;
    drop();
    const old = G.campusProbes.map((p) => p.texture);
    const gs = (typeof ctx.groups === 'function' ? ctx.groups() : ctx.groups) || [];
    ctx.stats.reassigned = assignProbes(gs, job.textures);
    G.campusProbes = PROBES.map((p, i) => ({ ...p, texture: job.textures[i] }));
    ctx.stats.recaptureMs = Math.round(performance.now() - t0);
    for (const t of old) if (t && !job.textures.includes(t)) t.dispose();
  });
  return true;
}

function capture(G, terrain, size) {
  const gl = G.renderer, R = G.render, scene = G.scene;
  const rt = new WebGLCubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: false });
  const cam = new CubeCamera(0.2, 900, rt);
  const pm = sharedPmrem(gl);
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
    rt.dispose();
  }
  return out;
}
