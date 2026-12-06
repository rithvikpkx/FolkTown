// Night lamps for the hifi campus (team world): the shared state the day/night toggle (env/sky.js setTod) flips, with
// uniforms only, so switching never recompiles a shader or changes the light count.
//   - lampMaterial(): the street lamp globes / cobra lenses (roads.js tiles, street.js OSM lamps). A lit MeshStandardMaterial
//     whose emissive colour goes warm at night (emissive is a uniform: no define changes).
//   - lampLit(material) / lampLitTree(root): the lamps light the surfaces themselves (ground, roads, facades, kit walls,
//     furniture, trees): a per-fragment term over the lamps near each fragment, see "lamp light on surfaces" below. It
//     replaced the draped light-pool discs (round 6c).
// URL: ?lamps=1 / ?lamps=0 force the lamps on / off whatever the time of day (otherwise on at ?tod=sunset and ?tod=night).
//   - haloGeometry() + haloMaterial(): a small soft additive glow sprite (Points) at each lamp head, so every pool of light
//     has a visible source; kept well under the bloom threshold (only the emissive heads bloom). By day their draw range is 0.
// Colour: West Lafayette / Purdue street lights are LED, so the lamps are a neutral warm white (~3800 K, low saturation)
// against the near-neutral moon fill (env/sky.js night preset); each lamp's light and halo vary +-10% by a position hash.
import { nightGlassTree } from '../hotspots/lib/glass.js';
import { AdditiveBlending, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, MeshStandardMaterial, PointsMaterial, SRGBColorSpace, DataTexture, RGBAFormat, FloatType, Vector2, Vector4 } from 'three';

const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
const LQ = q ? q.get('lamps') : null;
const TODQ = q ? q.get('tod') : null;
const LL_OFF = q ? q.get('lamplight') === '0' : false; // ?lamplight=0: no lamp light on surfaces (A/B, perf)
// frame-rate: three still draws a halo whose draw range is 0 (a program switch and an empty draw per halo in view), so while
// the lamps are off the shared halo material is hidden instead; ?frhalo=0 keeps it shown with the empty ranges
const FR_HALO = q ? q.get('frhalo') !== '0' : true;
export const LAMPS_FORCED = LQ === '1' ? true : LQ === '0' ? false : null;
/** lamps on for a time-of-day preset name */
export const lampsFor = (tod) => (LAMPS_FORCED !== null ? LAMPS_FORCED : tod === 'sunset' || tod === 'night');
export const state = { lamps: lampsFor(TODQ), night: TODQ === 'night' };

const WARM = new Color(1.0, 0.83, 0.64); // LED ~3500 K, desaturated (was 1, 0.8, 0.55: read as yellow blobs; 1, 0.86, 0.7 a bit cold)
// amb: night ambient (sky + moon + reflections) kept on the ground and road paving while the lamps are on, so the gaps
// between the pools go dark (round 6c2: the street read as evenly floodlit)
export const TUNE = { lamp: 5.0, halo: 0.55, haloDusk: 0.25, light: 3.6, lightDusk: 0.9, tree: 0.25, amb: 0.62 };
/** per-lamp intensity, 0.9..1.1 from the position */
export const lampVary = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return 0.9 + 0.2 * (s - Math.floor(s)); };
const lampMats = new Set();
const halos = new Set();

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

function applyHalo() {
  if (haloMat) haloMat.color.copy(WARM).multiplyScalar(state.night ? TUNE.halo : TUNE.haloDusk);
}

// halo sprite: a soft radial glow, one Points object per tile / block (one program, compiled at load: by day its draw range is 0)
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
  haloMat.visible = !FR_HALO || state.lamps;
  applyHalo();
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
  return registerHalo(g);
}

/** register a halo geometry (e.g. one merged from several tiles' halos) for the toggle: drawn only while the lamps are on */
export function registerHalo(g) {
  g.setDrawRange(0, state.lamps ? Infinity : 0);
  if (!halos.has(g)) { halos.add(g); g.addEventListener('dispose', () => halos.delete(g)); }
  return g;
}

/** flip the lamps (globes, halos, surface light): uniforms and draw ranges only */
export function setLamps(on, night = state.night) {
  state.lamps = !!on; state.night = !!night;
  applyHalo(); applyLight();
  for (const m of lampMats) applyLamp(m);
  for (const g of halos) g.setDrawRange(0, state.lamps ? Infinity : 0);
  if (haloMat) haloMat.visible = !FR_HALO || state.lamps;
}

// ---------- lamp light on surfaces ----------
// The lamps light the world: every lamp head is registered here (roads.js furniture, street.js OSM lamps) and packed into
// two small float textures, a lamp list (x, y, z, h = head height over the ground) and a 16 m grid whose cells hold the (up
// to) 12 nearest lamps that reach them. lampLit(material) patches a lit material (ground, roads, facades, kit walls, street
// furniture, trees) with a diffuse term per lamp:
//   exp(-rho^2 / 2 sg^2)           a gaussian in the horizontal distance rho from the pole, sg = SIG0 + SIGH x h (2.85 m
//                                  for a 4.2 m post top, 3.5 m for a 9 m cobra): a bright core ~6-7 m across that is
//                                  down to 1/10 at ~7 m and ~0 by ~10 m, the same at every lamp height, so each lamp
//                                  makes its own pool and the gaps between lamps go night-dark (round 6c tried a 1/cos
//                                  batwing, then cos^3.3 over the head height: both read as an evenly floodlit street)
//   x N.L x cutoff                 lit from the head (walls, curbs, poles, trunks catch it from the side); nothing above
//                                  the head (full cutoff: no lit eaves, no lit canopies from below)
//   x (1 - rho^2 / R^2)^2          a smooth end at R = 3 sg, so the pool never shows an edge
//   x the lamp colour x a per-material factor (trees 0.25: a full share read as bright green canopies round every lamp)
// Ground and road paving also dim their night ambient (TUNE.amb) while the lamps are on, so the pools read against the
// dark between them.
// The patch is in the program from load; the toggle only sets uLampOn / the colour (the textures are uniforms too: swapping
// them never recompiles). By day the whole term is skipped by a uniform branch.
const LAMP_W = 1024, CELL = 16, PER = 12, SIG0 = 2.3, SIGH = 0.13;
const reachOf = (h) => 3 * (SIG0 + SIGH * h);
const lampList = [];
const blankTex = () => { const t = new DataTexture(new Float32Array(4), 1, 1, RGBAFormat, FloatType); t.needsUpdate = true; return t; };
const LU = {
  uLampOn: { value: 0 }, uLampCol: { value: new Color() },
  uLampData: { value: blankTex() }, uLampGrid: { value: blankTex() },
  uLampG: { value: new Vector4(0, 0, 1 / CELL, 0) }, uLampGN: { value: new Vector2(0, 0) },
  uLampF: { value: new Vector4(SIG0, SIGH, 0, 0) },
};
const K_ONE = { value: 1 }, K_TREE = { value: TUNE.tree }, A_ONE = { value: 1 }, A_FLAT = { value: 1 };
function applyLight() {
  LU.uLampOn.value = state.lamps ? 1 : 0;
  LU.uLampCol.value.copy(WARM).multiplyScalar(state.night ? TUNE.light : TUNE.lightDusk);
  K_TREE.value = TUNE.tree;
  A_FLAT.value = state.night ? TUNE.amb : 1;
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
  const pad = 32; x0 -= pad; z0 -= pad; x1 += pad; z1 += pad;
  const nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL), TX = PER / 4;
  const cells = Array.from({ length: nx * nz }, () => []);
  lampList.forEach((l, i) => {
    const R = reachOf(l.h);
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
uniform float uLampOn, uLampK, uLampA; uniform vec3 uLampCol; uniform sampler2D uLampData, uLampGrid; uniform vec4 uLampG, uLampF; uniform vec2 uLampGN;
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
      vec3 d = L.xyz - wp; float rho2 = dot(d.xz, d.xz), sg = uLampF.x + uLampF.y * L.w, R2 = 9.0 * sg * sg;
      if (rho2 >= R2) continue;
      float w = 1.0 - rho2 / R2; w *= w;
      float ir = inversesqrt(rho2 + d.y * d.y + 1e-4), cy = d.y * ir; // cy: cosine of the angle from straight down at the lamp
      float vary = 0.9 + 0.2 * fract(sin(L.x * 12.9898 + L.z * 78.233) * 43758.5453);
      acc += vary * w * exp(-0.5 * rho2 / (sg * sg)) * max(dot(wn, d * ir), 0.0) * smoothstep(-0.05, 0.25, cy);
    }
  }
  return vec3(acc);
}`;
const LAMP_FRAG = `
if (uLampOn > 0.0) { reflectedLight.directDiffuse *= uLampA; reflectedLight.indirectDiffuse *= uLampA; reflectedLight.indirectSpecular *= uLampA; }
if (uLampOn > 0.0) reflectedLight.directDiffuse += uLampK * uLampCol * lampLight(vLmpWP, inverseTransformDirection(normal, viewMatrix)) * BRDF_Lambert(material.diffuseColor);`;
/**
 * Patch a lit (standard / physical / lambert) material with the lamp light term; call before its first render.
 * tree: true for canopies / trunks (a reduced share, TUNE.tree). flat: true for ground / road paving (night ambient x
 * TUNE.amb while the lamps are on; the context ground material 'campus_ground*' is flat by name). Returns m.
 */
export function lampLit(m, { tree = false, flat = /^campus_ground/.test(m?.name || '') } = {}) {
  if (!m || m.userData.lampLit || LL_OFF) return m;
  m.userData.lampLit = true;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey, K = tree ? K_TREE : K_ONE, A = flat ? A_FLAT : A_ONE;
  const patched = function (s, r) {
    if (prev) prev.call(this, s, r);
    Object.assign(s.uniforms, LU); s.uniforms.uLampK = K; s.uniforms.uLampA = A;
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
    return (own ? own.call(this) : src) + '|lamp3';
  };
  return m;
}
// trees: env/trees.js materials carry userData.uTime (leaves, cards, cones, bark); impostors and shade decals by mesh name
// (exported for far-pack.js, which merges far meshes only where this gives the merged mesh the same answer)
export const isTree = (o, m) => m.userData.uTime !== undefined || /tree|leaf|leaves|canop|foliage|shrub|hedge/i.test(o.name || '') || /tree|leaf|leaves|canop|foliage/i.test(m.name || '');
/** lampLit every lit mesh material under root not patched yet (hotspots, trees: no per-module edits); call before prewarm */
export function lampLitTree(root) {
  nightGlassTree(root); // plain hotspot glass: night windows (glass.js), patched first so lampLit chains on top
  let n = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || m.userData.lampLit || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) continue;
      lampLit(m, { tree: isTree(o, m) }); m.needsUpdate = true; n++;
    }
  });
  lampStats.patched += n;
  return n;
}
