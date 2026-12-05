// Night lamps for the hifi campus (team world): the shared state the day/night toggle (env/sky.js setTod) flips, with
// uniforms only, so switching never recompiles a shader or changes the light count.
//   - lampMaterial(): the street lamp globes / cobra lenses (roads.js tiles, street.js OSM lamps). A lit MeshStandardMaterial
//     whose emissive colour goes warm at night (emissive is a uniform: no define changes).
//   - poolGeometry() + poolMaterial(): cheap light pools under each lamp, soft draped discs (no real light per lamp). They
//     blend multiplicatively, out = dst * (1 + pool), so the pool brightens what is already there in proportion to its
//     albedo: pale paving lights up, dark grass stays dark grass with its texture (an additive cream disc read flat on grass).
//     At night the pool gain is high (the moonlit scene is dim); at sunset it is low. By day their draw range is 0 (the mesh still binds its program each frame, so it is compiled at load, not at the
//     toggle).
// URL: ?lamps=1 / ?lamps=0 force the lamps on / off whatever the time of day (otherwise on at ?tod=sunset and ?tod=night).
//   - haloGeometry() + haloMaterial(): a small soft additive glow sprite (Points) at each lamp head, so every pool has a
//     visible source; kept well under the bloom threshold (only the emissive heads bloom). Same draw-range toggle as the pools.
// Colour: West Lafayette / Purdue street lights are LED, so the lamps are a neutral warm white (~3800 K, low saturation)
// against the cool blue moon fill (env/sky.js night preset); each lamp's pool and halo vary +-10% by a position hash.
import { AddEquation, AdditiveBlending, BufferGeometry, CanvasTexture, CustomBlending, DstColorFactor, OneFactor, ZeroFactor, Color, Float32BufferAttribute, MeshBasicMaterial, MeshStandardMaterial, PointsMaterial, SRGBColorSpace, DataTexture, RGBAFormat, FloatType, Vector2, Vector4 } from 'three';

const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
const LQ = q ? q.get('lamps') : null;
const TODQ = q ? q.get('tod') : null;
export const LAMPS_FORCED = LQ === '1' ? true : LQ === '0' ? false : null;
/** lamps on for a time-of-day preset name */
export const lampsFor = (tod) => (LAMPS_FORCED !== null ? LAMPS_FORCED : tod === 'sunset' || tod === 'night');
export const state = { lamps: lampsFor(TODQ), night: TODQ === 'night' };

const WARM = new Color(1.0, 0.86, 0.7); // LED ~3800 K, desaturated (was 1, 0.8, 0.55: read as yellow blobs)
export const TUNE = { lamp: 5.0, pool: 1.6, poolDusk: 0.2, halo: 0.55, haloDusk: 0.25 };
/** per-lamp intensity, 0.9..1.1 from the position */
export const lampVary = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return 0.9 + 0.2 * (s - Math.floor(s)); };
const lampMats = new Set();
const pools = new Set();
let poolMat = null;

function applyLamp(m) {
  if (state.lamps) { m.emissive.copy(WARM); m.emissiveIntensity = TUNE.lamp; } else { m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = 1; }
}

/** shared lamp glass: vertexColors for the baked road tiles, plain for street.js instanced lamps */
const lampByKind = {};
export function lampMaterial(vertexColors = false) {
  const k = vertexColors ? 'vc' : 'plain';
  if (lampByKind[k]) return lampByKind[k];
  const m = new MeshStandardMaterial({ color: vertexColors ? 0xffffff : 0xd8d4c8, vertexColors, roughness: 0.4, metalness: 0 });
  m.name = 'campus_lamp_glass';
  m.userData.campusProbe = false;
  applyLamp(m);
  lampMats.add(m);
  return (lampByKind[k] = m);
}

export function poolMaterial() {
  if (poolMat) return poolMat;
  poolMat = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: CustomBlending, blendEquation: AddEquation,
    blendSrc: DstColorFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  poolMat.name = 'campus_lamp_pool';
  applyPool();
  return poolMat;
}
function applyPool() {
  if (poolMat) poolMat.color.copy(WARM).multiplyScalar(state.night ? TUNE.pool : TUNE.poolDusk);
  if (haloMat) haloMat.color.copy(WARM).multiplyScalar(state.night ? TUNE.halo : TUNE.haloDusk);
}

// halo sprite: a soft radial glow, one Points object per tile / block (one program, compiled at load like the pools)
let haloMat = null;
export function haloMaterial() {
  if (haloMat) return haloMat;
  let map = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let i = 0; i <= 8; i++) { const r = i / 8, a = Math.exp(-r * r * 7) * (1 - r); gr.addColorStop(r, `rgba(255,255,255,${a.toFixed(3)})`); }
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace;
  }
  haloMat = new PointsMaterial({ map, vertexColors: true, size: 2.2, sizeAttenuation: true, transparent: true, blending: AdditiveBlending, depthWrite: false });
  haloMat.name = 'campus_lamp_halo';
  haloMat.userData.campusProbe = false;
  applyPool();
  return haloMat;
}
/** halo points, one per spot { x, y, z, k? } (y: the lamp head), registered for the toggle; null when empty */
export function haloGeometry(spots) {
  if (!spots.length) return null;
  const pos = new Float32Array(spots.length * 3), col = new Float32Array(spots.length * 3);
  spots.forEach((s, i) => { pos[i * 3] = s.x; pos[i * 3 + 1] = s.y; pos[i * 3 + 2] = s.z; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = (s.k ?? 1) * lampVary(s.x, s.z); });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return registerPool(g);
}

// falloff (1 - r^2)^2 over four rings and ten sides (70 triangles a pool, was 176: the outer ring is black, so the polygon
// never shows): no visible ring edge, a long soft tail
const SEG = 10, RING = [0, 0.25, 0.5, 0.75, 1], FALL = RING.map((r) => (1 - r * r) ** 2), LIFT = 0.22;
/**
 * Draped soft discs, one per spot { x, z, r, k? } (k scales the centre brightness), following hy(x, z) + a small lift.
 * wt(x, z), optional, scales each vertex (roads.js: a quarter on grass / soil, where a full pool read as a neon disc).
 * @returns BufferGeometry (indexed) registered for the toggle, or null when there are no spots
 */
export function poolGeometry(spots, hy, wt = null) {
  if (!spots.length) return null;
  const nv = 1 + SEG * (RING.length - 1), pos = new Float32Array(spots.length * nv * 3), col = new Float32Array(spots.length * nv * 3), idx = [];
  let v = 0;
  for (const s of spots) {
    const base = v, k = (s.k ?? 1) * lampVary(s.x, s.z);
    const put = (x, z, f) => { pos[v * 3] = x; pos[v * 3 + 1] = hy(x, z) + LIFT; pos[v * 3 + 2] = z; col[v * 3] = col[v * 3 + 1] = col[v * 3 + 2] = f * k * (wt ? wt(x, z) : 1); v++; };
    put(s.x, s.z, FALL[0]);
    for (let r = 1; r < RING.length; r++) for (let i = 0; i < SEG; i++) { const a = (i / SEG) * Math.PI * 2; put(s.x + Math.cos(a) * s.r * RING[r], s.z + Math.sin(a) * s.r * RING[r], FALL[r]); }
    for (let i = 0; i < SEG; i++) idx.push(base, base + 1 + ((i + 1) % SEG), base + 1 + i);
    for (let r = 1; r < RING.length - 1; r++) {
      const a0 = base + 1 + (r - 1) * SEG, b0 = base + 1 + r * SEG;
      for (let i = 0; i < SEG; i++) { const j = (i + 1) % SEG; idx.push(a0 + i, a0 + j, b0 + j, a0 + i, b0 + j, b0 + i); }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return registerPool(g);
}

/** register a pool geometry (e.g. one merged from several tiles' pools) for the toggle */
export function registerPool(g) {
  g.setDrawRange(0, state.lamps ? Infinity : 0);
  if (!pools.has(g)) { pools.add(g); g.addEventListener('dispose', () => pools.delete(g)); }
  return g;
}

/** flip the lamps (globes + pools): uniforms and draw ranges only */
export function setLamps(on, night = state.night) {
  state.lamps = !!on; state.night = !!night;
  applyPool(); applyLight();
  for (const m of lampMats) applyLamp(m);
  for (const g of pools) g.setDrawRange(0, state.lamps ? Infinity : 0);
}

// ---------- lamp light on surfaces ----------
// Lamps light the world, not only the ground discs: every lamp head is registered here (roads.js furniture, street.js OSM
// lamps) and packed into two small float textures, a lamp list (x, y, z, h = head height over the ground) and a 16 m grid whose
// cells hold the (up to) 12 nearest lamps that reach them. lampLit(material) patches a lit material (ground, roads, facades,
// kit walls, street furniture) with a diffuse term: per lamp, h^2 / (r^2 + h^2 / 4) x a smooth cutoff at R = 2.6 h x
// max(N.L, 0) x the lamp colour, so walls, curbs, poles and trunks catch light from the side. The patch is in the program from
// load; the toggle only sets uLampOn / the colour (the textures are uniforms too: swapping them never recompiles). By day the
// whole term is skipped by a uniform branch.
const LAMP_W = 1024, CELL = 16, PER = 12;
const lampList = [];
const blankTex = () => { const t = new DataTexture(new Float32Array(4), 1, 1, RGBAFormat, FloatType); t.needsUpdate = true; return t; };
const LU = {
  uLampOn: { value: 0 }, uLampCol: { value: new Color() },
  uLampData: { value: blankTex() }, uLampGrid: { value: blankTex() },
  uLampG: { value: new Vector4(0, 0, 1 / CELL, 0) }, uLampGN: { value: new Vector2(0, 0) },
};
TUNE.light = 1.3; TUNE.lightDusk = 0.4;
function applyLight() {
  LU.uLampOn.value = state.lamps ? 1 : 0;
  LU.uLampCol.value.copy(WARM).multiplyScalar(state.night ? TUNE.light : TUNE.lightDusk);
}
applyLight();
let rebuild = 0;
/** register lamp heads [{ x, y (head, world), z, h (head over ground) }]; the textures are rebuilt on the next frame */
export function addLampLights(list) {
  for (const l of list) if (isFinite(l.x) && isFinite(l.y) && isFinite(l.z) && l.h > 0.5) lampList.push(l);
  if (!rebuild) rebuild = (typeof requestAnimationFrame === 'undefined' ? setTimeout : requestAnimationFrame)(buildLampTex);
}
function buildLampTex() {
  rebuild = 0;
  const n = lampList.length; if (!n) return;
  const rows = Math.ceil(n / LAMP_W), data = new Float32Array(LAMP_W * rows * 4);
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  lampList.forEach((l, i) => { data.set([l.x, l.y, l.z, l.h], i * 4); x0 = Math.min(x0, l.x); z0 = Math.min(z0, l.z); x1 = Math.max(x1, l.x); z1 = Math.max(z1, l.z); });
  const pad = 30; x0 -= pad; z0 -= pad; x1 += pad; z1 += pad;
  const nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL), TX = PER / 4;
  const cells = Array.from({ length: nx * nz }, () => []);
  lampList.forEach((l, i) => {
    const R = 2.6 * l.h;
    const i0 = Math.max(0, Math.floor((l.x - R - x0) / CELL)), i1 = Math.min(nx - 1, Math.floor((l.x + R - x0) / CELL));
    const j0 = Math.max(0, Math.floor((l.z - R - z0) / CELL)), j1 = Math.min(nz - 1, Math.floor((l.z + R - z0) / CELL));
    for (let ci = i0; ci <= i1; ci++) for (let cj = j0; cj <= j1; cj++) {
      const cx = x0 + (ci + 0.5) * CELL, cz = z0 + (cj + 0.5) * CELL;
      const dx = Math.max(0, Math.abs(l.x - cx) - CELL / 2), dz = Math.max(0, Math.abs(l.z - cz) - CELL / 2);
      if (dx * dx + dz * dz < R * R) cells[cj * nx + ci].push([Math.hypot(l.x - cx, l.z - cz) / R, i]);
    }
  });
  const grid = new Float32Array(nx * TX * nz * 4);
  let full = 0;
  cells.forEach((c, k) => {
    if (c.length > PER) { c.sort((a, b) => a[0] - b[0]); full++; }
    const ci = k % nx, cj = (k / nx) | 0;
    for (let s = 0; s < Math.min(PER, c.length); s++) grid[(cj * nx * TX + ci * TX) * 4 + s] = c[s][1] + 1;
  });
  const dt = new DataTexture(data, LAMP_W, rows, RGBAFormat, FloatType); dt.needsUpdate = true;
  const gt = new DataTexture(grid, nx * TX, nz, RGBAFormat, FloatType); gt.needsUpdate = true;
  LU.uLampData.value.dispose(); LU.uLampGrid.value.dispose();
  LU.uLampData.value = dt; LU.uLampGrid.value = gt;
  LU.uLampG.value.set(x0, z0, 1 / CELL, 0); LU.uLampGN.value.set(nx, nz);
  lampStats.lamps = n; lampStats.grid = [nx, nz]; lampStats.fullCells = full;
}
export const lampStats = { lamps: 0, grid: [0, 0], fullCells: 0, patched: 0 };
if (typeof window !== 'undefined') window.__lamps = { stats: lampStats, list: lampList, U: LU, TUNE };

const LAMP_VERT_HEAD = 'varying vec3 vLmpWP;\n';
const LAMP_VERT = `
{ vec4 lmpP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  lmpP = instanceMatrix * lmpP;
#endif
#ifdef USE_BATCHING
  lmpP = batchingMatrix * lmpP;
#endif
  vLmpWP = (modelMatrix * lmpP).xyz; }`;
const LAMP_FRAG_HEAD = /* glsl */ `
varying vec3 vLmpWP;
uniform float uLampOn; uniform vec3 uLampCol; uniform sampler2D uLampData, uLampGrid; uniform vec4 uLampG; uniform vec2 uLampGN;
vec3 lampLight(vec3 wp, vec3 wn) {
  ivec2 c = ivec2(floor((wp.xz - uLampG.xy) * uLampG.z));
  if (c.x < 0 || c.y < 0 || c.x >= int(uLampGN.x) || c.y >= int(uLampGN.y)) return vec3(0.0);
  float acc = 0.0;
  for (int t = 0; t < ${PER / 4}; t++) {
    vec4 ids = texelFetch(uLampGrid, ivec2(c.x * ${PER / 4} + t, c.y), 0);
    for (int k = 0; k < 4; k++) {
      float id = ids[k]; if (id < 0.5) return vec3(acc);
      int ii = int(id) - 1;
      vec4 L = texelFetch(uLampData, ivec2(ii % ${LAMP_W}, ii / ${LAMP_W}), 0);
      vec3 d = L.xyz - wp; float r2 = dot(d, d), h2 = L.w * L.w, R2 = 6.76 * h2;
      if (r2 >= R2) continue;
      float w = 1.0 - r2 / R2; w *= w;
      float vary = 0.9 + 0.2 * fract(sin(L.x * 12.9898 + L.z * 78.233) * 43758.5453);
      acc += vary * w * h2 / (r2 + 0.25 * h2) * max(dot(wn, d * inversesqrt(r2 + 1e-4)), 0.0);
    }
  }
  return vec3(acc);
}`;
const LAMP_FRAG = `
if (uLampOn > 0.0) reflectedLight.directDiffuse += uLampCol * lampLight(vLmpWP, inverseTransformDirection(normal, viewMatrix)) * BRDF_Lambert(material.diffuseColor);`;
/** patch a lit (standard / physical / lambert) material with the lamp light term; call before its first render. Returns m. */
export function lampLit(m) {
  if (!m || m.userData.lampLit) return m;
  m.userData.lampLit = true;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  const patched = function (s, r) {
    if (prev) prev.call(this, s, r);
    Object.assign(s.uniforms, LU);
    let vs = s.vertexShader;
    const va = ['#include <fog_vertex>', '#include <worldpos_vertex>', '#include <project_vertex>'].find((a) => vs.includes(a));
    const C = '#include <common>';
    if (!va || !vs.includes(C)) return;
    vs = vs.replace(C, C + '\n' + LAMP_VERT_HEAD + '\n').replace(va, va + LAMP_VERT + '\n');
    let fs = s.fragmentShader;
    if (!fs.includes(C) || !fs.includes('#include <lights_fragment_end>')) return;
    fs = fs.replace(C, C + '\n' + LAMP_FRAG_HEAD + '\n').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + LAMP_FRAG + '\n');
    s.vertexShader = vs; s.fragmentShader = fs;
  };
  m.onBeforeCompile = patched;
  // keep the material's own key (three's default key is the onBeforeCompile source, so keep that for unkeyed patches); if
  // a module later replaces onBeforeCompile, fall back to three's default so different patches never share a program
  const own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? prevKey : null, src = prev ? prev.toString() : '';
  m.customProgramCacheKey = function () {
    if (this.onBeforeCompile !== patched) return own ? own.call(this) : this.onBeforeCompile.toString();
    return (own ? own.call(this) : src) + '|lamp1';
  };
  return m;
}
/** lampLit every lit mesh material under root not patched yet (hotspots, trees: no per-module edits); call before prewarm */
export function lampLitTree(root) {
  let n = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || m.userData.lampLit || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) continue;
      lampLit(m); m.needsUpdate = true; n++;
    }
  });
  lampStats.patched += n;
  return n;
}
