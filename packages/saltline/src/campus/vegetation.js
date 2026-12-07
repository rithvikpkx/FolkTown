// Campus vegetation: GPU-placed grass tufts around the camera, and instanced trees with 3 LODs (cards, cheap cards, billboard).
// Standalone: imports three and ground.js (shared path mask, so grass stays off pavement and building footprints).
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RedFormat,
  ClampToEdgeWrapping,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderChunk,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  LinearMipmapLinearFilter,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getMask } from './ground.js';
import { buildWalkTrees, setShadeGround } from './env/trees.js';

/** walk.js sets walk=true before buildCampus so buildTrees returns the species-based walk trees */
export const vegMode = { walk: false };

// small deterministic RNG so every client sees the same trees
const rng = (seed) => () => ((seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0), ((seed ^ (seed >>> 14)) >>> 0) / 4294967296);
const hash2 = (x, z) => rng(Math.imul(Math.round(x * 31), 73856093) ^ Math.imul(Math.round(z * 31), 19349663))();

/* ------------------------------------------------------------------ grass */

const GRASS_N = 180; // tufts per side of the camera-following window
const GRASS_S = 0.26; // metres between tuft cells => 47 m window, fade ends well inside it

function tuftGeometry() {
  // 5 blades per tuft, each 3 triangles: position = (across, along 0..1, blade id)
  const pos = [], idx = [];
  for (let b = 0; b < 5; b++) {
    const o = pos.length / 3;
    pos.push(-1, 0, b, 1, 0, b, -0.62, 0.5, b, 0.62, 0.5, b, 0, 1, b);
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const cells = new Float32Array(GRASS_N * GRASS_N * 2);
  for (let i = 0; i < GRASS_N; i++) for (let j = 0; j < GRASS_N; j++) cells.set([i, j], (i * GRASS_N + j) * 2);
  g.setAttribute('aCell', new InstancedBufferAttribute(cells, 2));
  g.instanceCount = GRASS_N * GRASS_N;
  return g;
}

/** Half-float R texture of the terrain heightfield (texel centre i = node x0 + i*dx), cached per terrain. */
const hTexCache = new WeakMap();
export function terrainHeightTexture(terrain) {
  if (!terrain?.heights || terrain.flat) return null;
  let t = hTexCache.get(terrain);
  if (t) return t;
  const { nx, nz, heights } = terrain, h = new Uint16Array(nx * nz);
  for (let k = 0; k < h.length; k++) h[k] = DataUtils.toHalfFloat(heights[k]);
  // hidden sinks (terrain.js flattenPoly opts.hidden): blades stay on the rendered grade, not the sunk physics grid
  for (const s of terrain.hidden || []) for (const [k, v] of s.over[0]) h[k] = DataUtils.toHalfFloat(v);
  t = new DataTexture(h, nx, nz, RedFormat, HalfFloatType);
  t.magFilter = t.minFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  hTexCache.set(terrain, t);
  return t;
}
/** Half-float texture of terrain.heightAt over the coarse ring level (terrain.levels[1]), so grass beyond the fine 2 m grid
 *  (north lobes, Celery Bog) sits on the ground instead of on the fine grid's clamped edge row. Null without a ring level. */
const rTexCache = new WeakMap();
function ringHeightTexture(terrain) {
  const m = terrain?.levels?.[1], f = terrain?.levels?.[0];
  if (!m || !f || terrain.flat) return null;
  let t = rTexCache.get(terrain);
  if (t) return t;
  const fx1 = f.x0 + (f.nx - 1) * f.dx, fz1 = f.z0 + (f.nz - 1) * f.dz, blend = f.blend || terrain.meta?.blend || 60, deep = blend + 2 * m.dx;
  const h = new Uint16Array(m.nx * m.nz);
  for (let j = 0; j < m.nz; j++) for (let i = 0; i < m.nx; i++) {
    const x = m.x0 + i * m.dx, z = m.z0 + j * m.dz;
    if (Math.min(x - f.x0, fx1 - x, z - f.z0, fz1 - z) > deep) continue; // the fine texture answers there
    h[j * m.nx + i] = DataUtils.toHalfFloat(terrain.renderHeightAt ? terrain.renderHeightAt(x, z) : terrain.heightAt(x, z));
  }
  t = new DataTexture(h, m.nx, m.nz, RedFormat, HalfFloatType);
  t.magFilter = t.minFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  t.userData = { m, box: new Vector4(f.x0, f.z0, fx1, fz1), blend };
  rTexCache.set(terrain, t);
  return t;
}

/** { uniforms, glsl } for env/trees.js setShadeGround: float terrainY(vec2 xz) from the fine height texture, the ring level beyond it */
function shadeGround(TR) {
  const hTex = terrainHeightTexture(TR), rTex = hTex && ringHeightTexture(TR), rm = rTex?.userData.m;
  if (!hTex) return null;
  const uniforms = { uSHgt: { value: hTex }, uSHOrg: { value: new Vector2(TR.x0, TR.z0) }, uSHCell: { value: new Vector2(TR.dx, TR.dz) }, uSHN: { value: new Vector2(TR.nx, TR.nz) },
    ...(rTex ? { uSRg: { value: rTex }, uSROrg: { value: new Vector2(rm.x0, rm.z0) }, uSRCell: { value: new Vector2(rm.dx, rm.dz) }, uSRN: { value: new Vector2(rm.nx, rm.nz) },
      uSFBox: { value: rTex.userData.box }, uSFBlend: { value: rTex.userData.blend } } : {}) };
  const glsl = `uniform sampler2D uSHgt; uniform vec2 uSHOrg, uSHCell, uSHN;
float sFineY(vec2 p){ return texture2D(uSHgt, ((p - uSHOrg) / uSHCell + 0.5) / uSHN).r; }
${rTex ? `uniform sampler2D uSRg; uniform vec2 uSROrg, uSRCell, uSRN; uniform vec4 uSFBox; uniform float uSFBlend;
float terrainY(vec2 p){ float e = min(min(p.x - uSFBox.x, uSFBox.z - p.x), min(p.y - uSFBox.y, uSFBox.w - p.y));
  float r = texture2D(uSRg, ((p - uSROrg) / uSRCell + 0.5) / uSRN).r; if (e <= 0.0) return r;
  float f = sFineY(p); return e >= uSFBlend ? f : mix(r, f, smoothstep(0.0, uSFBlend, e)); }` : 'float terrainY(vec2 p){ return sFineY(p); }'}
`;
  return { uniforms, glsl };
}

/** Returns a Mesh with update(camera, time). Call update every frame. opts.terrain lifts every blade root onto the heightfield. */
export function buildGrass(zone, opts = {}) {
  const mask = getMask(zone);
  const TR = opts.terrain, hTex = terrainHeightTexture(TR), rTex = hTex && ringHeightTexture(TR), rm = rTex?.userData.m;
  const ng = noGrassMask(opts.noGrass || (() => []));   // team world: hotspot paving; team context: ring trails, woodland litter (NG registry)
  const u = {
    uCam: { value: new Vector3() }, uTime: { value: 0 },
    uMask: { value: mask.texture }, uOrg: { value: mask.origin }, uSize: { value: mask.size },
    ...(ng ? { uNG: { value: ng.tex }, uNGOrg: { value: ng.org }, uNGSize: { value: ng.size } } : {}),
    uFar: { value: opts.far ?? 22 }, uY: { value: zone.ground?.heights?.[0] ?? 0 },
    uHgt: { value: hTex }, uHOrg: { value: new Vector2(TR?.x0 ?? 0, TR?.z0 ?? 0) },
    uHCell: { value: new Vector2(TR?.dx ?? 1, TR?.dz ?? 1) }, uHN: { value: new Vector2(TR?.nx ?? 1, TR?.nz ?? 1) },
    ...(rTex ? { uRg: { value: rTex }, uROrg: { value: new Vector2(rm.x0, rm.z0) }, uRCell: { value: new Vector2(rm.dx, rm.dz) }, uRN: { value: new Vector2(rm.nx, rm.nz) },
      uFBox: { value: rTex.userData.box }, uFBlend: { value: rTex.userData.blend } } : {}),
  };
  const mat = new MeshStandardMaterial({ roughness: 0.85, metalness: 0, side: DoubleSide });
  mat.name = 'campus_grass';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uCam; uniform float uTime, uFar, uY; uniform sampler2D uMask; uniform vec2 uOrg, uSize;${ng ? '\n        uniform sampler2D uNG; uniform vec2 uNGOrg, uNGSize;' : ''}
        attribute vec2 aCell; varying float vT; varying vec3 vTint;
        ${hTex ? 'uniform sampler2D uHgt; uniform vec2 uHOrg, uHCell, uHN;\n        float fineY(vec2 p){ return texture2D(uHgt, ((p - uHOrg) / uHCell + 0.5) / uHN).r; }' : ''}
        ${rTex ? `uniform sampler2D uRg; uniform vec2 uROrg, uRCell, uRN; uniform vec4 uFBox; uniform float uFBlend;
        float terrainY(vec2 p){ float e = min(min(p.x - uFBox.x, uFBox.z - p.x), min(p.y - uFBox.y, uFBox.w - p.y));
          float r = texture2D(uRg, ((p - uROrg) / uRCell + 0.5) / uRN).r; if (e <= 0.0) return r;
          float f = fineY(p); return e >= uFBlend ? f : mix(r, f, smoothstep(0.0, uFBlend, e)); }` : hTex ? 'float terrainY(vec2 p){ return fineY(p); }' : 'float terrainY(vec2 p){ return 0.0; }'}
        vec3 h3(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
        float vnz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h3(i).x, h3(i+vec2(1,0)).x, f.x), mix(h3(i+vec2(0,1)).x, h3(i+vec2(1,1)).x, f.x), f.y); }`)
      .replace('#include <beginnormal_vertex>', `
        float GN = ${GRASS_N}.0, GS = ${(opts.step ?? GRASS_S).toFixed(3)};
        vec2 base = floor(uCam.xz / GS) - GN * 0.5;
        vec2 cell = base + mod(aCell - base, GN);
        vec3 r = h3(cell), r2 = h3(cell + 91.7);
        vec2 wpos = (cell + r.xy) * GS;
        float d = length(wpos - uCam.xz);
        float keep = step(r2.x, 1.0 - 0.7 * smoothstep(uFar * 0.45, uFar, d));
        float fade = 1.0 - smoothstep(uFar * 0.8, uFar, d);
        vec4 mk = texture2D(uMask, (wpos - uOrg) / uSize);
        float ok = 1.0 - smoothstep(0.03, 0.14, max(max(mk.r, mk.g), mk.b));
        ${ng ? 'vec2 ngUv = (wpos - uNGOrg) / uNGSize; if (ngUv.x > 0.0 && ngUv.y > 0.0 && ngUv.x < 1.0 && ngUv.y < 1.0) ok *= 1.0 - step(0.25, texture2D(uNG, ngUv).r);' : ''}
        float patch_ = 0.55 + 0.9 * vnz(wpos * 0.13);
        float hgt = (0.11 + 0.15 * r.z + (r2.y > 0.96 ? 0.16 : 0.0)) * patch_ * fade * keep * ok;
        float bid = position.z;
        float ang = r.x * 6.2832 + bid * 1.7;
        vec2 face = vec2(cos(ang), sin(ang));
        vec3 objectNormal = normalize(vec3(-face.y * 0.35, 1.0, face.x * 0.35));`)
      .replace('#include <begin_vertex>', `
        float t = position.y;
        vec2 rootOff = 0.07 * vec2(cos(bid * 1.3 + r.y * 6.28), sin(bid * 1.3 + r.y * 6.28));
        float sway = sin(uTime * 1.7 + wpos.x * 0.45 + wpos.y * 0.3) * 0.045 + sin(uTime * 3.1 + wpos.x * 1.3) * 0.012;
        float lean = (0.10 + 0.22 * r2.z) * t * t * hgt;
        // a tuft with no height (paving, a building, thinned out with distance) collapses to one point. Left with its width it
        // is a flat sliver, and under MSAA a sliver's varyings extrapolate to huge values: single white-hot pixels that bloom
        // into sparkles on the ground.
        float live = step(0.0005, hgt);
        vec2 xz = wpos + rootOff + face * position.x * 0.019 * fade * live + vec2(face.y, -face.x) * (lean + sway * t * t * hgt * 4.0);
        vec3 transformed = vec3(xz.x, uY + terrainY(wpos) + t * hgt, xz.y);
        vT = t;
        vTint = mix(vec3(0.9, 1.0, 0.8), vec3(1.15, 1.0, 0.55), vnz(wpos * 0.04)) * (0.8 + 0.4 * r2.z);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vT; varying vec3 vTint;')
      .replace('#include <normal_fragment_begin>', ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <map_fragment>', `
        vec3 gBase = mix(vec3(0.030, 0.095, 0.014), vec3(0.09, 0.07, 0.02), ${(opts.dry ?? 0).toFixed(2)}), gTip = mix(vec3(0.19, 0.40, 0.075), vec3(0.42, 0.34, 0.14), ${(opts.dry ?? 0).toFixed(2)});
        float gT = clamp(vT, 0.0, 1.0); // a blade thinner than a pixel is sampled outside its triangle under MSAA
        diffuseColor.rgb = mix(gBase, gTip, gT) * min(vTint, vec3(1.6)) * (0.65 + 0.35 * gT);`);
  };
  mat.customProgramCacheKey = () => 'campus_grass_v4' + (opts.dry ?? 0) + (hTex ? 't' : '') + (rTex ? 'r' : '') + (ng ? 'n' : '');
  const mesh = new Mesh(tuftGeometry(), mat);
  mesh.name = 'campus_grass';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.update = (camera, time) => {
    u.uCam.value.copy(camera.position);
    u.uTime.value = time;
    if (ng) ng.update(camera.position);
  };
  return mesh;
}

// team world: camera-local "no grass" mask for hotspot paving (opts.noGrass() -> [[x,z]...] polygons, e.g. module plaza pads).
// A 64 m window at 0.5 m/px, redrawn on a 2D canvas when the camera moves 8 m or the polygon list grows (deferred modules).
// team context: ring-wide grass exclusions the ground mask does not know about (it only covers the zone bounds): trails and
// roads beyond the bounds, and the litter floor under the woods. Grid-indexed; noGrassMask draws what falls in its window.
const NG = { cell: 64, segs: new Map(), discs: new Map(), ver: 0, paths: false };
const ngPut = (map, x0, z0, x1, z1, it) => {
  for (let i = Math.floor(x0 / NG.cell); i <= Math.floor(x1 / NG.cell); i++) for (let j = Math.floor(z0 / NG.cell); j <= Math.floor(z1 / NG.cell); j++) { const k = i * 65536 + j; let l = map.get(k); if (!l) map.set(k, (l = [])); l.push(it); }
};
/** circles [{x, z, r}] the grass tufts stay off */
export function addNoGrassDiscs(list) { for (const d of list) ngPut(NG.discs, d.x - d.r, d.z - d.r, d.x + d.r, d.z + d.r, d); NG.ver++; }
/** every zone path outside the bounds (inside, the ground mask already keeps the tufts off paving) */
export function addNoGrassPaths(zone) {
  if (NG.paths) return; NG.paths = true;
  const B = zone.bounds, out = (p) => !B || p[0] < B.minX || p[0] > B.maxX || p[1] < B.minZ || p[1] > B.maxZ;
  for (const p of zone.paths || []) {
    const w = (p.width ?? 3) + 0.4, pts = p.points || [];
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (!out(a) && !out(b)) continue; ngPut(NG.segs, Math.min(a[0], b[0]) - w, Math.min(a[1], b[1]) - w, Math.max(a[0], b[0]) + w, Math.max(a[1], b[1]) + w, { a, b, w }); }
  }
  NG.ver++;
}
function noGrassMask(list) {
  const N = 128, S = 64, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d'), tex = new CanvasTexture(cv);
  tex.flipY = false; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = LinearFilter; tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  const org = new Vector2(1e9, 1e9), size = new Vector2(S, S);
  let len = -1, ver = -1;
  const draw = (cx, cz) => {
    const polys = list() || [];
    org.set(Math.round(cx) - S / 2, Math.round(cz) - S / 2); len = polys.length;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, N, N);
    c.setTransform(N / S, 0, 0, N / S, -org.x * N / S, -org.y * N / S);
    c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 0.7; c.lineJoin = 'round';
    for (const p of polys) {
      if (!p || p.length < 3) continue;
      let a = 1e9, b = 1e9, e = -1e9, f = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); e = Math.max(e, q[0]); f = Math.max(f, q[1]); }
      if (e < org.x || a > org.x + S || f < org.y || b > org.y + S) continue;
      c.beginPath(); p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); c.fill(); c.stroke();
    }
    // team context: ring registry (trails beyond the bounds, woodland litter floor)
    const seen = new Set(); c.lineCap = 'round';
    for (let i = Math.floor(org.x / NG.cell); i <= Math.floor((org.x + S) / NG.cell); i++) for (let j = Math.floor(org.y / NG.cell); j <= Math.floor((org.y + S) / NG.cell); j++) {
      const k = i * 65536 + j;
      for (const d of NG.discs.get(k) || []) { if (seen.has(d)) continue; seen.add(d); c.beginPath(); c.arc(d.x, d.z, d.r, 0, 6.2832); c.fill(); }
      for (const sg of NG.segs.get(k) || []) { if (seen.has(sg)) continue; seen.add(sg); c.lineWidth = sg.w; c.beginPath(); c.moveTo(sg.a[0], sg.a[1]); c.lineTo(sg.b[0], sg.b[1]); c.stroke(); }
    }
    ver = NG.ver;
    tex.needsUpdate = true;
  };
  return {
    tex, org, size,
    update(p) { if (Math.abs(p.x - org.x - S / 2) > 8 || Math.abs(p.z - org.y - S / 2) > 8 || (list() || []).length !== len || NG.ver !== ver) draw(p.x, p.z); },
  };
}

/* ------------------------------------------------------------------ trees */

function leafTexture() {
  const S = 256, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d'), R = rng(7);
  const leaf = (x, y, a, len, wid, col) => {
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, len, wid, 0, 0, 6.2832); c.fill();
    c.strokeStyle = 'rgba(10,30,5,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-len, 0); c.lineTo(len, 0); c.stroke();
    c.restore();
  };
  for (let i = 0; i < 150; i++) {
    const a = R() * 6.2832, rad = Math.sqrt(R()) * S * 0.4, x = S / 2 + Math.cos(a) * rad, y = S / 2 + Math.sin(a) * rad;
    const l = 20 + R() * 20, hue = 78 + R() * 40, lit = 20 + R() * 24 + (y < S / 2 ? 6 : 0);
    leaf(x, y, R() * 6.2832, l, l * 0.38, `hsl(${hue},${45 + R() * 20}%,${lit}%)`);
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 4; t.minFilter = LinearMipmapLinearFilter;
  return t;
}

function billboardTexture() {
  const W = 256, H = 384, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), R = rng(11);
  c.fillStyle = '#3a2c20'; c.fillRect(W / 2 - 7, H * 0.55, 14, H * 0.45);
  for (let i = 0; i < 900; i++) {
    const a = R() * 6.2832, rr = Math.sqrt(R()), x = W / 2 + Math.cos(a) * rr * W * 0.47, y = H * 0.36 + Math.sin(a) * rr * H * 0.32;
    const lit = 18 + (1 - (y / H - 0.1) * 1.6) * 14 + R() * 12;
    c.fillStyle = `hsl(${80 + R() * 35},${42 + R() * 18}%,${Math.max(12, lit)}%)`;
    c.beginPath(); c.ellipse(x, y, 7 + R() * 7, 3.5 + R() * 3, R() * 6.2832, 0, 6.2832); c.fill();
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 4; t.minFilter = LinearMipmapLinearFilter;
  return t;
}

const CROWN = new Vector3(0, 8.4, 0), RAD = new Vector3(4.8, 3.8, 4.8);
function cardGeometry(n, size, seed) {
  const R = rng(seed), parts = [], m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 0, 1);
  for (let i = 0; i < n; i++) {
    let p;
    do p = new Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); while (p.lengthSq() > 1);
    p.setLength(Math.max(0.35, Math.cbrt(p.length() * p.length()) * 1.05)).multiply(RAD).add(CROWN);
    if (p.y < 4.6) { i--; continue; }
    const out = p.clone().sub(CROWN).divide(RAD).divide(RAD).normalize();
    const g = new PlaneGeometry(1, 1);
    const f = out.clone().add(new Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.8)).normalize();
    q.setFromUnitVectors(up, f);
    q.multiply(new Quaternion().setFromAxisAngle(up, R() * 6.2832));
    const s = size * (0.75 + R() * 0.5);
    m.compose(p, q, new Vector3(s, s, 1));
    g.applyMatrix4(m);
    // spherical normals: the crown shades as one soft volume instead of n flat cards
    const nrm = new Float32Array(12);
    for (let k = 0; k < 4; k++) nrm.set([out.x, out.y * 0.8 + 0.2, out.z], k * 3);
    g.setAttribute('normal', new BufferAttribute(nrm, 3));
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function trunkGeometry(seg) {
  const parts = [], R = rng(3);
  const stem = new CylinderGeometry(0.14, 0.38, 7, seg, 1, true);
  stem.translate(0, 3.5, 0);
  parts.push(stem);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.2832 + R();
    const br = new CylinderGeometry(0.05, 0.14, 3.6, Math.max(4, seg - 2), 1, true);
    br.translate(0, 1.8, 0).rotateZ(-0.65).rotateY(a).translate(0, 4.2 + R() * 1.2, 0);
    parts.push(br);
  }
  return mergeGeometries(parts);
}

function leafMaterial(map) {
  const m = new MeshStandardMaterial({ map, alphaTest: 0.45, side: DoubleSide, roughness: 0.78, metalness: 0 });
  m.onBeforeCompile = (s) => {
    // one-sided lighting: back faces use the same spherical normal as front faces
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
    );
  };
  m.customProgramCacheKey = () => 'campus_leaf_v1';
  return m;
}

const LOD_NEAR = 55, LOD_MID = 140, LOD_FAR = 650;

/* ------------------------------------------------------------------ context trees (woods, scrub, street, yard; team context) */
const CTX_SP = ['oak', 'maple', 'locust', 'linden', 'pear', 'spruce'];
/** Trees from public/campus/ctx/veg.bin (tools/alt-context/build-ctx-veg.mjs) inside the zone bounds, minus any within 2.5 m of a
 *  zone tree, inside a building, parking lot, plaza, water, sports field, or a hero hotspot (opts.covers). */
export async function loadContextTrees(zone, have, opts = {}) {
  const r = await fetch(import.meta.env.BASE_URL + 'campus/ctx/veg.bin');
  if (!r.ok) throw new Error('veg.bin ' + r.status);
  // the whole ring (east bank, farms, windbreaks): beyond mid range every tree is a 2-triangle GPU impostor in a static chunk.
  // The Celery Bog module plants its own woods north of the bounds, so that block is left to it.
  const dv = new DataView(await r.arrayBuffer()), n = dv.byteLength / 8, B = zone.ring || zone.bounds || { minX: -1e9, maxX: 1e9, minZ: -1e9, maxZ: 1e9 };
  const ZB = zone.bounds, bog = (x, z) => ZB && z < ZB.minZ && x > -2450 && x < -1150;
  const C = 16, key = (x, z) => Math.floor(x / C) * 65536 + Math.floor(z / C);
  const near = new Map();
  for (const t of have) { const k = key(t.x, t.z); let l = near.get(k); if (!l) near.set(k, (l = [])); l.push(t); }
  const tooClose = (x, z) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = near.get(key(x + i * C, z + j * C)); if (l) for (const t of l) if ((t.x - x) ** 2 + (t.z - z) ** 2 < 6.25) return true; }
    return false;
  };
  // blockers: building colliders, parking/plaza/water areas, fields
  const polys = [];
  for (const c of zone.colliders || []) if (c.poly?.length > 2) polys.push(c.poly);
  const BLOCK = new Set(['parking', 'plaza', 'road', 'water', 'pool', 'golf_fairway', 'golf_green', 'golf_tee', 'bunker', 'sand', 'pitch', 'track', 'apron', 'runway', 'taxiway']);
  for (const a of zone.areas || []) if (a.poly?.length > 2 && BLOCK.has(a.kind)) polys.push(a.poly);
  for (const f of zone.fields || []) if (f.poly?.length > 2) polys.push(f.poly);
  const PC = 64, pk = (i, j) => i * 65536 + j, pidx = new Map();
  for (const p of polys) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const e = { p, x0, x1, z0, z1 };
    for (let i = Math.floor(x0 / PC); i <= Math.floor(x1 / PC); i++) for (let j = Math.floor(z0 / PC); j <= Math.floor(z1 / PC); j++) { const k = pk(i, j); let l = pidx.get(k); if (!l) pidx.set(k, (l = [])); l.push(e); }
  }
  const pip = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const blocked = (x, z) => { const l = pidx.get(pk(Math.floor(x / PC), Math.floor(z / PC))); if (l) for (const e of l) if (x > e.x0 - 1 && x < e.x1 + 1 && z > e.z0 - 1 && z < e.z1 + 1 && pip(x, z, e.p)) return true; return false; };
  const out = [];
  for (let i = 0; i < n; i++) {
    const o = i * 8, x = dv.getInt16(o, true) / 4, z = dv.getInt16(o + 2, true) / 4;
    if (x < B.minX || x > B.maxX || z < B.minZ || z > B.maxZ || bog(x, z)) continue;
    const sp = dv.getUint8(o + 4), s = dv.getUint8(o + 5) / 100, cls = dv.getUint8(o + 6);
    if (tooClose(x, z) || (opts.covers && opts.covers(x, z)) || blocked(x, z)) continue;
    // beyond the zone bounds: 1 km impostor chunks and no ground shades (draw calls; a ring of 256 m chunks was ~800 draws)
    const far = ZB && (x < ZB.minX || x > ZB.maxX || z < ZB.minZ || z > ZB.maxZ);
    out.push({ x, z, scale: s, wood: cls === 1 || cls === 2 || cls === 5, ...(cls === 5 ? { under: true } : {}), ...(far ? { far: true } : {}), ...(CTX_SP[sp] ? { kind: CTX_SP[sp] } : {}) });
  }
  return out;
}

const MED_TREE_SPECIES = {
  oak: { clusters: 26 },
  maple: { clusters: 28 },
  mapleA: { clusters: 28 },
  locust: { clusters: 22 },
  locustA: { clusters: 22 },
  linden: { clusters: 26 },
  pear: { clusters: 18 },
  spruce: { clusters: 22 },
};

/** Returns a Group with update(camera). Trees come from zone.trees, else zone.props (trunk cylinders in purdue-mall.json).
 *  opts.terrain plants each tree at terrain.heightAt(x, z) unless the tree already carries a world y. */
export function buildTrees(zone, opts = {}) {
  const TR = opts.terrain, y0 = zone.ground?.heights?.[0] ?? 0;
  const yAt = (t) => t.y ?? (TR ? TR.heightAt(t.x, t.z) + y0 : y0);
  if (vegMode.walk || TR) {
    const SG = TR ? shadeGround(TR) : null;
    if (TR) setShadeGround(SG); // far tree ground shades draped on the terrain
    const src = zone.trees?.length ? 'trees' : 'props';
    const qs = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    const qTier = qs ? qs.get('q') : null;
    const trimMed = !vegMode.walk && qs?.get('bake') !== '1' && (!qTier || qTier === 'medium' || qTier === 'low');
    const speciesOv = trimMed ? { ...MED_TREE_SPECIES, ...(zone.species || {}) } : zone.species;
    const g = buildWalkTrees(
      TR
        ? { ...zone, ...(speciesOv ? { species: speciesOv } : {}), [src]: (zone[src] ?? []).map((t) => ({ ...t, y: yAt(t) })) }
        : speciesOv
          ? { ...zone, species: speciesOv }
          : zone,
    );
    const pending = [];
    if (TR && opts.context !== false) {
      pending.push(loadContextTrees(zone, zone[src] ?? [], opts).then((list) => {
        const ctx = list.map((t) => ({ ...t, y: yAt(t) }));
        g.addTrees(ctx);
        // forest floor: leaf-litter patches under the woods and litter shoulders on woodland trails (team context, env/ctx-forest.js)
        if (!/[?&]floor=0/.test(location.search)) return import('./env/ctx-forest.js').then((F) => {
          const fl = F.buildForest(zone, ctx, { terrain: TR, ground: SG, covers: opts.covers, y0: zone.ground?.heights?.[0] ?? 0 });
          g.add(fl); const up = g.update; g.update = (camera) => { up(camera); fl.update(camera); };
          addNoGrassDiscs(F.forestNoGrass(ctx));
          if (typeof window !== 'undefined') (window.__ctx = window.__ctx || {}).forest = fl.stats;
        }).catch((e) => console.error('[veg] forest floor', e));
      }).catch((e) => console.warn('[veg] context trees', e)));
      addNoGrassPaths(zone);
      // landscape furniture (fences, hedges, walls, golf flags, field goals/nets, playgrounds, towers): team context, ctx-landscape.js
      if (!/[?&]land=0/.test(location.search)) pending.push(import('./env/ctx-landscape.js').then((L) => L.buildLandscape(zone, { terrain: TR, covers: opts.covers, y0 })).then((land) => {
        g.add(land); const up = g.update; g.update = (camera) => { up(camera); land.update(camera); }; g.land = land.stats;
      }).catch((e) => console.error('[veg] landscape', e)));
      // standing crops on the farmland areas (corn / soybeans, late summer): team context, env/ctx-farm.js
      pending.push(import('./env/ctx-farm.js').then((F) => F.buildFarms(zone, { terrain: TR, covers: opts.covers, y0 })).then((farm) => {
        g.add(farm); if (typeof window !== 'undefined') (window.__ctx = window.__ctx || {}).farm = farm.stats;
      }).catch((e) => console.error('[veg] farms', e)));
      // far layer east of the ring (low-detail West Lafayette and Lafayette on the horizon apron): team context, env/ctx-far.js
      if (zone.ring && !/[?&]far=0/.test(location.search)) pending.push(import('./env/ctx-far.js').then((F) => F.buildFar(zone, { terrain: TR, trees: g })).then((far) => {
        g.add(far); g.far = far.stats; if (typeof window !== 'undefined') (window.__ctx = window.__ctx || {}).far = far.stats;
      }).catch((e) => console.error('[veg] far layer', e)));
    }
    g.ready = Promise.allSettled(pending);
    return g;
  }
  const src = zone.trees?.length ? zone.trees : zone.props ?? [];
  const trees = src.map((t) => {
    const h = hash2(t.x, t.z);
    return { x: t.x, z: t.z, y: yAt(t), s: 0.7 + h * 0.65, yaw: h * 25.13 % 6.2832, tint: new Color().setHSL(0.22 + hash2(t.z, t.x) * 0.07, 0.4, 0.78 + h * 0.3) };
  });
  const N = trees.length, leafTex = leafTexture(), billTex = billboardTexture();
  const lm = leafMaterial(leafTex);
  const bark = new MeshStandardMaterial({ color: 0x4a3b2d, roughness: 1, side: DoubleSide });
  const bm = new MeshStandardMaterial({ map: billTex, alphaTest: 0.5, side: DoubleSide, roughness: 0.9, color: 0xcfd8c0 });
  const inst = (geo, mat, shadow, color) => {
    const m = new InstancedMesh(geo, mat, Math.max(N, 1));
    m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true;
    if (color) m.setColorAt(0, new Color());
    return m;
  };
  const near = { trunk: inst(trunkGeometry(8), bark, true), leaf: inst(cardGeometry(120, 2.9, 5), lm, true, true) };
  const mid = { trunk: inst(trunkGeometry(5), bark, false), leaf: inst(cardGeometry(26, 4.6, 9), lm, false, true) };
  const bgeo = new PlaneGeometry(11.5, 17.25).translate(0, 17.25 / 2 - 0.2, 0);
  const far = inst(bgeo, bm, false);
  const g = new Group();
  g.name = 'campus_trees';
  g.add(near.trunk, near.leaf, mid.trunk, mid.leaf, far);
  const M = new Matrix4(), Q = new Quaternion(), Y = new Vector3(0, 1, 0), P = new Vector3(), S = new Vector3();
  let lastX = 1e9, lastZ = 1e9, lastYaw = 1e9;
  g.stats = { near: 0, mid: 0, far: 0, total: N };
  g.update = (camera) => {
    const cx = camera.position.x, cz = camera.position.z;
    // billboards only need a refresh when the view moved; buckets only change with position
    const yaw = Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]);
    if (Math.abs(cx - lastX) + Math.abs(cz - lastZ) < 0.5 && Math.abs(yaw - lastYaw) < 0.02) return;
    lastX = cx; lastZ = cz; lastYaw = yaw;
    let a = 0, b = 0, c = 0;
    for (const t of trees) {
      const dx = t.x - cx, dz = t.z - cz, d = Math.hypot(dx, dz);
      P.set(t.x, t.y, t.z);
      if (d < LOD_NEAR) {
        Q.setFromAxisAngle(Y, t.yaw); S.setScalar(t.s);
        M.compose(P, Q, S);
        near.trunk.setMatrixAt(a, M); near.leaf.setMatrixAt(a, M); near.leaf.setColorAt(a++, t.tint);
      } else if (d < LOD_MID) {
        Q.setFromAxisAngle(Y, t.yaw); S.setScalar(t.s);
        M.compose(P, Q, S);
        mid.trunk.setMatrixAt(b, M); mid.leaf.setMatrixAt(b, M); mid.leaf.setColorAt(b++, t.tint);
      } else if (d < LOD_FAR) {
        Q.setFromAxisAngle(Y, Math.atan2(dx, dz) + Math.PI); S.setScalar(t.s * 0.95);
        M.compose(P, Q, S);
        far.setMatrixAt(c++, M);
      }
    }
    near.trunk.count = near.leaf.count = a; mid.trunk.count = mid.leaf.count = b; far.count = c;
    for (const m of [near.trunk, near.leaf, mid.trunk, mid.leaf, far]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    g.stats.near = a; g.stats.mid = b; g.stats.far = c;
  };
  g.ready = Promise.resolve([]);
  return g;
}
