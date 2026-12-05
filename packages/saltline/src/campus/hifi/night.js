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
import { AddEquation, AdditiveBlending, BufferGeometry, CanvasTexture, CustomBlending, DstColorFactor, OneFactor, ZeroFactor, Color, Float32BufferAttribute, MeshBasicMaterial, MeshStandardMaterial, PointsMaterial, SRGBColorSpace } from 'three';

const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
const LQ = q ? q.get('lamps') : null;
const TODQ = q ? q.get('tod') : null;
export const LAMPS_FORCED = LQ === '1' ? true : LQ === '0' ? false : null;
/** lamps on for a time-of-day preset name */
export const lampsFor = (tod) => (LAMPS_FORCED !== null ? LAMPS_FORCED : tod === 'sunset' || tod === 'night');
export const state = { lamps: lampsFor(TODQ), night: TODQ === 'night' };

const WARM = new Color(1.0, 0.86, 0.7); // LED ~3800 K, desaturated (was 1, 0.8, 0.55: read as yellow blobs)
export const TUNE = { lamp: 5.0, pool: 8.5, poolDusk: 0.7, halo: 0.55, haloDusk: 0.25 };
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
  applyPool();
  for (const m of lampMats) applyLamp(m);
  for (const g of pools) g.setDrawRange(0, state.lamps ? Infinity : 0);
}
