// Campus ground: one big PBR plane (CC0 grass, pavers, asphalt) blended by a path/road mask rasterised from zone.paths.
// Standalone: only imports three. Lit by Saltline's rig because it is a MeshStandardMaterial (shadow/fog chunks are global).
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  NoColorSpace,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Matrix3,
  Vector2,
  Vector4,
} from 'three';
import { lampLit } from './hifi/night.js';
import { loadTex } from './hifi/ktx2.js';

const BASE = (import.meta.env?.BASE_URL ?? '/') + 'campus/';
const MARGIN = 60; // mask covers bounds + this; beyond it the ground is plain grass
const FAR = 600; // ground plane extends this far past bounds
const MASK_PX = 2048;
// half-width in metres; r = footway (pavers), g = road (asphalt)
const WIDTH = { footway: 1.3, path: 1, pedestrian: 2.2, cycleway: 1.3, track: 1.5, corridor: 1, service: 2.4, residential: 3.6, unclassified: 3.2, tertiary: 4, secondary: 4.5, primary: 5, primary_link: 3, secondary_link: 3, tertiary_link: 3 };
const ROAD = new Set(['service', 'residential', 'unclassified', 'tertiary', 'secondary', 'primary', 'primary_link', 'secondary_link', 'tertiary_link']);

const masks = new WeakMap();
/** Shared by ground and grass: r path, g road, b building footprint. Cached per zone object. */
export function getMask(zone) {
  if (masks.has(zone)) return masks.get(zone);
  const b = zone.bounds;
  const x0 = b.minX - MARGIN, z0 = b.minZ - MARGIN;
  const size = new Vector2(b.maxX - b.minX + 2 * MARGIN, b.maxZ - b.minZ + 2 * MARGIN);
  const cv = document.createElement('canvas');
  // zone.maskPx (big zones, e.g. hifi-campus): longest side in pixels, aspect-correct; default: the old 2048 square
  if (zone.maskPx) { const k = zone.maskPx / Math.max(size.x, size.y); cv.width = Math.round(size.x * k); cv.height = Math.round(size.y * k); }
  else cv.width = cv.height = MASK_PX;
  const c = cv.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'lighter';
  c.lineCap = c.lineJoin = 'round';
  const sx = cv.width / size.x, sy = cv.height / size.y;
  const P = ([x, z]) => [(x - x0) * sx, (z - z0) * sy];
  const trace = (pts, close) => {
    c.beginPath();
    pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...P(p)));
    if (close) c.closePath();
  };
  // roads first would double-add where they cross footways; 'lighter' clamps so the sum is fine
  for (const p of zone.paths ?? []) {
    const hw = p.hw ?? p.highway ?? 'footway';
    if (!(hw in WIDTH)) continue;
    c.strokeStyle = ROAD.has(hw) ? '#0f0' : '#f00';
    // hifi bake: OSM curb-to-curb width for roads; footways never narrower than the walk roads.js draws (else grass tufts land on wide walks)
    c.lineWidth = (p.width ? (ROAD.has(hw) ? p.width : Math.max(p.width, WIDTH[hw] * 2)) : WIDTH[hw] * 2) * sx;
    trace(p.points);
    c.stroke();
  }
  // zone.areas (hifi bake): parking lots and paved road areas as asphalt, pedestrian plazas as pavers
  for (const a of zone.areas ?? []) {
    if (a.kind !== 'parking' && a.kind !== 'plaza' && a.kind !== 'road') continue;
    c.fillStyle = a.kind === 'plaza' ? '#f00' : '#0f0';
    trace(a.poly, true); c.fill();
  }
  c.fillStyle = '#00f';
  for (const k of zone.colliders ?? []) if (k.poly.length > 2 && k.topY > 3) (trace(k.poly, true), c.fill());
  const texture = new CanvasTexture(cv);
  texture.flipY = false; // canvas row 0 is z0
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = NoColorSpace;
  const m = { texture, origin: new Vector2(x0, z0), size, canvas: cv };
  masks.set(zone, m);
  return m;
}


const decals = new WeakMap();
// Painted/worn/curb decals over the walk box at ~7 cm/px: r paint (cycleway edge lines, bike symbols, crosswalk bars), g worn desire paths, b curb + gutter.
export function getDecals(zone) {
  if (decals.has(zone)) return decals.get(zone);
  const b = zone.bounds, w = b.maxX - b.minX, h = b.maxZ - b.minZ, PX = 3072;
  const cv = document.createElement('canvas');
  cv.width = PX; cv.height = Math.round((PX * h) / w);
  const sx = cv.width / w, sy = cv.height / h, c = cv.getContext('2d');
  const view = () => c.setTransform(sx, 0, 0, sy, -b.minX * sx, -b.minZ * sy);
  c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
  c.lineCap = 'butt'; c.lineJoin = 'round';
  const paths = (zone.paths ?? []).filter((p) => p.points.length > 1);
  const isRoad = (p) => ROAD.has(p.hw ?? p.highway);
  const isWalk = (p) => ['footway', 'path', 'pedestrian', 'cycleway'].includes(p.hw ?? p.highway);
  const poly = (pts, off = 0) => {
    c.beginPath();
    pts.forEach(([x, z], i) => {
      const a = pts[Math.max(0, i - 1)], d = pts[Math.min(pts.length - 1, i + 1)];
      const L = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1;
      const px = x + (-(d[1] - a[1]) / L) * off, pz = z + ((d[0] - a[0]) / L) * off;
      i ? c.lineTo(px, pz) : c.moveTo(px, pz);
    });
  };
  view();
  const add = (fn) => { c.globalCompositeOperation = 'lighter'; fn(); c.globalCompositeOperation = 'source-over'; };
  // curb: light concrete strip at the road edge, thin dark gutter just inside (blue channel; value 1 = curb, 0.5 = gutter)
  for (const p of paths.filter(isRoad)) {
    const hw = WIDTH[p.hw ?? p.highway];
    for (const sgn of [-1, 1]) {
      view(); c.strokeStyle = '#0000ff'; c.lineWidth = 0.22; poly(p.points, sgn * (hw + 0.05)); c.stroke();
      c.strokeStyle = '#000080'; c.lineWidth = 0.14; poly(p.points, sgn * (hw - 0.35)); c.stroke();
    }
  }
  // cycleways: continuous white edge lines inset 0.2 m, a bike stencil every ~30 m on the right-hand lane
  for (const p of paths.filter((q) => (q.hw ?? q.highway) === 'cycleway')) {
    const hw = WIDTH.cycleway;
    c.strokeStyle = '#ff0000'; c.lineWidth = 0.09;
    for (const sgn of [-1, 1]) { poly(p.points, sgn * (hw - 0.22)); add(() => c.stroke()); }
    let acc = 14;
    for (let i = 0; i + 1 < p.points.length; i++) {
      const [x0, z0] = p.points[i], [x1, z1] = p.points[i + 1], L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
      for (let t = 0; t < L; t += 1) {
        if ((acc += 1) < 30) continue;
        acc = 0;
        const x = x0 + ((x1 - x0) * t) / L, z = z0 + ((z1 - z0) * t) / L;
        view(); c.translate(x - Math.sin(ang) * 0.6, z + Math.cos(ang) * 0.6); c.rotate(ang);
        c.strokeStyle = '#ff0000'; c.lineWidth = 0.07;
        // bike glyph (metres): two wheels, frame, bars
        c.beginPath(); c.arc(-0.42, 0, 0.26, 0, 6.3); c.moveTo(0.68, 0); c.arc(0.42, 0, 0.26, 0, 6.3);
        c.moveTo(-0.42, 0); c.lineTo(-0.1, -0.3); c.lineTo(0.3, -0.3); c.lineTo(0.42, 0); c.moveTo(-0.1, -0.3); c.lineTo(0.05, 0); c.lineTo(-0.42, 0); c.moveTo(0.3, -0.3); c.lineTo(0.36, -0.46); c.lineTo(0.52, -0.46);
        add(() => c.stroke());
      }
    }
  }
  // zebra bars where a walkway crosses a road
  const seg = (a, b, d, e) => { // segment intersection
    const r = [b[0] - a[0], b[1] - a[1]], s = [e[0] - d[0], e[1] - d[1]], den = r[0] * s[1] - r[1] * s[0];
    if (!den) return null;
    const t = ((d[0] - a[0]) * s[1] - (d[1] - a[1]) * s[0]) / den, u = ((d[0] - a[0]) * r[1] - (d[1] - a[1]) * r[0]) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t, t, u] : null;
  };
  const roads = paths.filter(isRoad), crossings = [];
  for (const p of paths.filter(isWalk)) for (let i = 0; i + 1 < p.points.length; i++) for (const rd of roads) for (let j = 0; j + 1 < rd.points.length; j++) {
    const hit = seg(p.points[i], p.points[i + 1], rd.points[j], rd.points[j + 1]);
    if (!hit) continue;
    const hw = WIDTH[rd.hw ?? rd.highway], pa = p.points[i], pb = p.points[i + 1], ang = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]);
    crossings.push({ x: hit[0], z: hit[1], ang, hw });
    view(); c.translate(hit[0], hit[1]); c.rotate(ang);
    c.fillStyle = '#ff0000';
    // shortcut: assumes the walkway meets the road near 90 deg; bars long axis then runs along traffic
    for (let k = -hw + 0.3; k < hw - 0.2; k += 0.8) add(() => c.fillRect(k, -1.4, 0.4, 2.8));
  }
  // desire paths: where a footway turns sharply, a worn chord cuts the corner across the lawn
  for (const p of paths.filter((q) => ['footway', 'path'].includes(q.hw ?? q.kind))) {
    for (let i = 1; i + 1 < p.points.length; i++) {
      const a = p.points[i - 1], m = p.points[i], d = p.points[i + 1];
      const v1 = [m[0] - a[0], m[1] - a[1]], v2 = [d[0] - m[0], d[1] - m[1]], l1 = Math.hypot(...v1), l2 = Math.hypot(...v2);
      if (l1 < 6 || l2 < 6 || (v1[0] * v2[0] + v1[1] * v2[1]) / (l1 * l2) > 0.45) continue;
      const k = 4.5, P = [m[0] - (v1[0] / l1) * k, m[1] - (v1[1] / l1) * k], Q = [m[0] + (v2[0] / l2) * k, m[1] + (v2[1] / l2) * k];
      view(); c.strokeStyle = '#00ff00'; c.lineWidth = 0.55; c.lineCap = 'round';
      c.beginPath(); c.moveTo(P[0], P[1]); c.quadraticCurveTo(m[0] * 0.35 + (P[0] + Q[0]) * 0.325, m[1] * 0.35 + (P[1] + Q[1]) * 0.325, Q[0], Q[1]); add(() => c.stroke());
    }
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  const texture = new CanvasTexture(cv);
  texture.flipY = false; texture.colorSpace = NoColorSpace; texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = 8;
  const d = { texture, origin: new Vector2(b.minX, b.minZ), size: new Vector2(w, h), crossings };
  decals.set(zone, d);
  return d;
}

function loadSet(name, aniso, tiles, dir = '', only, sfx = '') {
  const out = {};
  for (const [k, cs] of [['albedo', SRGBColorSpace], ['normal', NoColorSpace], ['roughness', NoColorSpace]]) {
    if (only && !only.includes(k)) continue;
    const t = loadTex(`${BASE}${dir}${name}-${k}${sfx}.jpg`); // (?ktx2=1: KTX2 copy, team world trial)
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = cs;
    t.anisotropy = aniso;
    out[k] = t;
  }
  tiles.push(out);
  return out;
}

const GLSL_NOISE = /* glsl */ `
float gh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(gh(i), gh(i+vec2(1,0)), f.x), mix(gh(i+vec2(0,1)), gh(i+vec2(1,1)), f.x), f.y); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// anti-tiling: two lookups at different scale/rotation blended by low-frequency noise
vec4 tex2(sampler2D t, vec2 p, float w){ return mix(texture2D(t, p), texture2D(t, rot(0.9) * p * 0.43 + vec2(0.37, 0.71)), w); }
// team context: texture variation without repetition (after Inigo Quilez, "texture repetition", technique 3). A smooth
// index k picks one of 8 offsets of the tile; two neighbouring offsets are blended across each step of the index, with
// gradients taken from the unshifted uv so the steps leave no mip seams (no shimmer). Albedo and normal share k.
void noTile2(sampler2D tA, sampler2D tN, vec2 uv, float k, out vec4 ca, out vec4 cn){
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  float l = k * 8.0, f = fract(l), ia = floor(l), ib = ia + 1.0;
  vec2 oa = sin(vec2(3.0, 7.0) * ia) * vec2(0.73, 0.61), ob = sin(vec2(3.0, 7.0) * ib) * vec2(0.73, 0.61);
  vec4 a = textureGrad(tA, uv + oa, dx, dy), b = textureGrad(tA, uv + ob, dx, dy);
  float w = smoothstep(0.2, 0.8, f - 0.1 * dot(a.rgb - b.rgb, vec3(1.0)));
  ca = mix(a, b, w); cn = mix(textureGrad(tN, uv + oa, dx, dy), textureGrad(tN, uv + ob, dx, dy), w);
}
`;

const TERRAIN_STEP = 3.5; // m, terrain-following ground grid
const TERRAIN_MARGIN = 120; // m of terrain grid past the zone bounds (the bake covers bounds + 120 m)

/**
 * Terrain-following ground: a ~3.5 m grid over bounds + margin with y = terrain.heightAt(x, z), plus one outer ring of
 * vertices at the FAR plane edge (heights clamp to the terrain border) so the skirt meets the horizon cleanly.
 */
export function terrainGroundGeometry(b, terrain, step = TERRAIN_STEP, margin = TERRAIN_MARGIN, far = FAR) {
  const axis = (lo, hi) => {
    const a = lo - margin, c = hi + margin, n = Math.max(2, Math.round((c - a) / step));
    const out = [lo - far];
    for (let i = 0; i <= n; i++) out.push(a + ((c - a) * i) / n);
    out.push(hi + far);
    return out;
  };
  const xs = axis(b.minX, b.maxX), zs = axis(b.minZ, b.maxZ), nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j];
    pos[k * 3] = x; pos[k * 3 + 1] = visH(terrain)(x, z); pos[k * 3 + 2] = z;
    uv[k * 2] = i / (nx - 1); uv[k * 2 + 1] = 1 - j / (nz - 1);
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let q = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, c = a + 1, d = a + nx, e = d + 1;
    idx[q++] = a; idx[q++] = d; idx[q++] = c; // counter-clockwise seen from above (+y normal)
    idx[q++] = c; idx[q++] = d; idx[q++] = e;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('uv', new BufferAttribute(uv, 2));
  geo.setIndex(new BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}

// ---- chunked terrain (big zones with zone.ring): 256 m chunks over the ring, distance LOD, skirts, horizon apron ----
const CH = 256;
const LODS = [{ step: 2, d: 220 }, { step: 4, d: 520 }, { step: 8, d: 1100 }, { step: 16, d: 2400 }, { step: 32, d: Infinity }];

// Relief (curvature) per vertex: + in hollows, - on crests and embankment tops. Laplacian of the heightfield at 8 m and 20 m,
// on an 8 m lattice per chunk, bilinear to the vertices. The shader uses it to shade the land form (lusher, darker hollows;
// drier, paler crests) so slopes and pads read from eye level, not only from the air.
const RL = 8, RN = CH / RL + 1;
// rendered height: terrain.renderHeightAt keeps the ground at grade over hidden sinks (terrain.js flattenPoly opts.hidden:
// underground rooms); identical to heightAt everywhere else
const visH = (terrain) => terrain.renderHeightAt || terrain.heightAt;
function reliefLattice(terrain, x0, z0) {
  const R = new Float32Array(RN * RN), h = visH(terrain);
  for (let j = 0; j < RN; j++) for (let i = 0; i < RN; i++) {
    const x = x0 + i * RL, z = z0 + j * RL, c = h(x, z);
    const l8 = (h(x + 8, z) + h(x - 8, z) + h(x, z + 8) + h(x, z - 8)) / 4 - c;
    const l20 = (h(x + 20, z) + h(x - 20, z) + h(x, z + 20) + h(x, z - 20)) / 4 - c;
    R[j * RN + i] = Math.tanh(l8 / 0.6 + l20 / 1.6);
  }
  return R;
}
const reliefAt = (R, u, v) => { // u, v in lattice cells
  const i = Math.min(RN - 2, Math.max(0, Math.floor(u))), j = Math.min(RN - 2, Math.max(0, Math.floor(v))), tu = u - i, tv = v - j;
  const a = R[j * RN + i] * (1 - tu) + R[j * RN + i + 1] * tu, b = R[(j + 1) * RN + i] * (1 - tu) + R[(j + 1) * RN + i + 1] * tu;
  return a * (1 - tv) + b * tv;
};

function chunkGeometry(terrain, x0, z0, step, rel, W = CH, D = CH) {
  const nx = Math.round(W / step) + 1, nz = Math.round(D / step) + 1, sk = step * 0.6 + 1.5; // skirt depth hides cracks between LODs
  const NN = nx * nz, N = NN + 2 * (nx + nz), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), uv = new Float32Array(N * 2), ar = new Float32Array(N);
  const e = Math.max(1, step), H = visH(terrain);
  const put = (k, x, y, z, vx, vy, vz) => { pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; nor[k * 3] = vx; nor[k * 3 + 1] = vy; nor[k * 3 + 2] = vz; uv[k * 2] = (x - x0) / W; uv[k * 2 + 1] = 1 - (z - z0) / D; ar[k] = rel ? reliefAt(rel, (x - x0) / RL, (z - z0) / RL) : 0; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * step, z = z0 + j * step, y = H(x, z);
    const hx = H(x + e, z) - H(x - e, z), hz = H(x, z + e) - H(x, z - e);
    const l = Math.hypot(hx, 2 * e, hz);
    put(j * nx + i, x, y, z, -hx / l, (2 * e) / l, -hz / l);
  }
  // skirt rings: 4 edges, copied from the edge and dropped by sk
  const edge = [[nx, (t) => t, () => 0], [nz, () => nx - 1, (t) => t], [nx, (t) => nx - 1 - t, () => nz - 1], [nz, () => 0, (t) => nz - 1 - t]];
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, c = a + 1, d = a + nx, f = d + 1;
    idx.push(a, d, c, c, d, f);
  }
  let base = NN;
  for (const [len, fi, fj] of edge) {
    for (let t = 0; t < len; t++) {
      const src = fj(t) * nx + fi(t), k = base + t;
      put(k, pos[src * 3], pos[src * 3 + 1] - sk, pos[src * 3 + 2], nor[src * 3], nor[src * 3 + 1], nor[src * 3 + 2]);
      if (t) { const a = fj(t - 1) * nx + fi(t - 1), b = src, a2 = k - 1, b2 = k; idx.push(a, a2, b, b, a2, b2, a, b, a2, b, b2, a2); } // both windings: never culled
    }
    base += len;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('aRel', new BufferAttribute(ar, 1));
  g.setIndex(new BufferAttribute(N > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

/** Horizon apron: 512 m cells out to `far` m past the chunk grid (hole over the grid), heights clamp to the terrain edge. */
function horizonGeometry(terrain, gx0, gz0, gx1, gz1, far = 26000) {
  const S = 640, xs = [], zs = [];
  for (let x = gx0 - Math.ceil(far / S) * S; x <= gx1 + far; x += S) xs.push(x);
  for (let z = gz0 - Math.ceil(far / S) * S; z <= gz1 + far; z += S) zs.push(z);
  const nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  const cx = Math.max(gx0, Math.min(gx1, 0)), cz = Math.max(gz0, Math.min(gz1, 0));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i], z = zs[j], k = j * nx + i;
    const qx = Math.max(gx0, Math.min(gx1, x)), qz = Math.max(gz0, Math.min(gz1, z));
    const out = Math.hypot(x - qx, z - qz);
    // edge height fading toward the regional mean, with gentle swells so the far skyline is not a flat line
    const yE = terrain.heightAt(qx, qz), w = Math.min(1, out / 4000);
    const y = yE * (1 - w) + (terrain.heightAt(cx, cz) - 4) * w + Math.sin(x * 0.0011 + 1.3) * Math.sin(z * 0.0009) * 6 * w - (out > 0 ? 1.5 : 0);
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    uv[k * 2] = i / (nx - 1); uv[k * 2 + 1] = 1 - j / (nz - 1);
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const mx = (xs[i] + xs[i + 1]) / 2, mz = (zs[j] + zs[j + 1]) / 2;
    if (mx > gx0 && mx < gx1 && mz > gz0 && mz < gz1) continue;
    const a = j * nx + i, c = a + 1, d = a + nx, e = d + 1;
    idx.push(a, d, c, c, d, e);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('aRel', new BufferAttribute(new Float32Array(nx * nz), 1));
  g.setIndex(idx);
  g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

/**
 * Terrain ground for zones with a `ring`: chunk meshes (shared material) whose grid step follows the camera distance,
 * built lazily (a few per frame) and cached; coarse chunks everywhere at load; horizon apron to ~26 km (the far plane grows with camera height).
 * group.update(camera) each frame.
 */
export function chunkedTerrainGround(terrain, ring, mat) {
  const gx0 = Math.floor(ring.minX / CH) * CH, gz0 = Math.floor(ring.minZ / CH) * CH;
  const gx1 = Math.ceil(ring.maxX / CH) * CH, gz1 = Math.ceil(ring.maxZ / CH) * CH;
  const g = new Group(); g.name = 'campus_ground_chunks';
  const chunks = [];
  for (let z = gz0; z < gz1; z += CH) for (let x = gx0; x < gx1; x += CH) {
    const m = new Mesh(chunkGeometry(terrain, x, z, LODS[LODS.length - 1].step), mat);
    m.name = 'ground_chunk'; m.receiveShadow = true; m.matrixAutoUpdate = false;
    const c = { x, z, mesh: m, lod: LODS.length - 1, geos: new Map([[LODS.length - 1, m.geometry]]), rel: null };
    m.geometry = c.geos.get(c.lod);
    chunks.push(c); g.add(m);
  }
  const hz = new Mesh(horizonGeometry(terrain, gx0, gz0, gx1, gz1), mat);
  hz.name = 'ground_horizon'; hz.receiveShadow = false; hz.matrixAutoUpdate = false;
  g.add(hz);
  // far blocks: 4x4 chunks as one mesh (step 16) once every chunk in them is at LOD 3 or coarser, so the far field costs
  // a few draws instead of one per 256 m chunk
  const BS = CH * 4, FAR_L = 3, blocks = [];
  for (let z = gz0; z < gz1; z += BS) for (let x = gx0; x < gx1; x += BS) {
    const w = Math.min(BS, gx1 - x), d = Math.min(BS, gz1 - z);
    blocks.push({ x, z, w, d, mesh: null, chunks: chunks.filter((c) => c.x >= x && c.x < x + w && c.z >= z && c.z < z + d) });
  }
  let frame = 0;
  const want = (c, p, gy) => {
    const dx = Math.max(c.x - p.x, 0, p.x - (c.x + CH)), dz = Math.max(c.z - p.z, 0, p.z - (c.z + CH));
    const d = Math.hypot(dx, dz, Math.max(0, p.y - gy) * 0.8);
    let l = 0; while (d > LODS[l].d) l++;
    return l;
  };
  g.update = (camera, budget = 3) => {
    if (!camera) return;
    const p = camera.position, gy = terrain.heightAt(p.x, p.z);
    if (frame++ % 4) return;
    const todo = [];
    for (const b of blocks) {
      const far = b.chunks.every((c) => want(c, p, gy) >= FAR_L);
      if (far && !b.mesh && budget > 0) {
        budget--;
        b.mesh = new Mesh(chunkGeometry(terrain, b.x, b.z, LODS[FAR_L].step, null, b.w, b.d), mat);
        b.mesh.name = 'ground_block'; b.mesh.receiveShadow = true; b.mesh.matrixAutoUpdate = false; b.mesh.visible = false;
        g.add(b.mesh);
      }
      const on = far && !!b.mesh;
      if (b.mesh) b.mesh.visible = on;
      for (const c of b.chunks) { c.mesh.visible = !on; if (!far) { const l = want(c, p, gy); if (l !== c.lod) todo.push([l, c]); } }
    }
    todo.sort((a, b) => a[0] - b[0]);
    for (const [l, c] of todo) {
      let geo = c.geos.get(l);
      if (!geo) { if (budget-- <= 0) continue; c.rel ??= reliefLattice(terrain, c.x, c.z); geo = chunkGeometry(terrain, c.x, c.z, LODS[l].step, c.rel); c.geos.set(l, geo); }
      c.mesh.geometry = geo; c.lod = l;
      // drop fine geometries two levels finer than needed
      for (const [k, gg] of c.geos) if (k < l - 1) { gg.dispose(); c.geos.delete(k); }
    }
  };
  g.stats = () => { let tris = 0; for (const c of chunks) tris += c.mesh.geometry.index.count / 3; return { chunks: chunks.length, tris }; };
  g.chunks = chunks;
  return g;
}

const lands = new WeakMap();
/**
 * Landuse mask over zone.ring (~2.5 m/px): r woods 1 / scrub+meadow 0.5, g bare earth (farmland, dirt, construction) 1 /
 * sand+bunker 0.5, b paved (roads, parking, aprons, runways: the far-field stand-in for the fine mask) 1 / golf turf 0.5.
 */
export function getLanduse(zone) {
  if (lands.has(zone)) return lands.get(zone);
  const R = zone.ring, w = R.maxX - R.minX, h = R.maxZ - R.minZ, k = Math.min(1 / 2.5, 4096 / Math.max(w, h));
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
  c.setTransform(k, 0, 0, k, -R.minX * k, -R.minZ * k);
  c.lineCap = c.lineJoin = 'round';
  const fill = (poly, col) => { c.fillStyle = col; c.beginPath(); poly.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); c.closePath(); c.fill(); };
  const KIND = { woods: '#ff0000', scrub: '#800000', meadow: '#800000', farmland: '#00ff00', dirt: '#00ff00', construction: '#00ff00', sand: '#008000', bunker: '#008000',
    golf_fairway: '#000080', golf_green: '#000080', golf_tee: '#000080', parking: '#0000ff', apron: '#0000ff', road: '#0000ff', track: '#600000' };
  const order = ['meadow', 'scrub', 'woods', 'farmland', 'construction', 'dirt', 'golf_fairway', 'golf_tee', 'golf_green', 'sand', 'bunker', 'parking', 'apron', 'road'];
  for (const kind of order) for (const a of zone.areas ?? []) if (a.kind === kind && a.poly?.length > 2) fill(a.poly, KIND[kind]);
  c.strokeStyle = '#0000ff';
  for (const p of zone.paths ?? []) {
    if (p.kind !== 'road' || !p.points || p.points.length < 2) continue;
    c.lineWidth = Math.max(4, p.width || 7); c.beginPath(); p.points.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); c.stroke();
  }
  for (const a of zone.aeroways ?? []) {
    if (!a.points || a.points.length < 2) continue;
    c.lineWidth = a.width || (a.kind === 'runway' ? 30 : 15); c.beginPath(); a.points.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); c.stroke();
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  const texture = new CanvasTexture(cv);
  texture.flipY = false; texture.colorSpace = NoColorSpace; texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = LinearMipmapLinearFilter; texture.magFilter = LinearFilter; texture.generateMipmaps = true;
  const m = { texture, origin: new Vector2(R.minX, R.minZ), size: new Vector2(w, h), canvas: cv };
  lands.set(zone, m);
  return m;
}

/** Returns a Group (mesh = group.children[0]) with .mask, heightAt(x,z). opts.terrain: campus/terrain.js sampler. */
export function buildGround(zone, mats, opts = {}) {
  const b = zone.bounds;
  const mask = getMask(zone);
  const aniso = Math.min(16, opts.aniso ?? 8);
  const tiles = [];
  // opts.texSfx: '-1k' picks the 1024 px copies (hifi: the 2048 px set cost ~300 ms of synchronous upload on the first frame)
  const sfx = opts.texSfx || '';
  const grass = loadSet('grass', aniso, tiles, opts.dir, sfx === '-1k' ? ['normal'] : ['albedo', 'normal'], sfx), pave = loadSet(opts.paveName ?? 'pavers', aniso, tiles, opts.dir, ['albedo', 'normal'], sfx), asph = loadSet('asphalt', aniso, tiles, opts.dir, ['albedo'], sfx); // GPU samplers are scarce (16 per stage): roughness maps dropped
  if (sfx === '-1k') grass.albedo = loadSet('grassflat', aniso, tiles, opts.dir, ['albedo'], sfx).albedo; // team context: low-frequency tone baked out (tools/alt-context/grass-highpass.py)
  const u = {
    uMask: { value: mask.texture }, uOrg: { value: mask.origin }, uSize: { value: mask.size },
    gA: { value: grass.albedo }, gN: { value: grass.normal },
    pA: { value: pave.albedo }, pN: { value: pave.normal },
    aA: { value: asph.albedo },
  };
  // optional aerial orthophoto (walk mode): {texture, xMin, zMin, w, h}; blended in beyond `near` metres from the camera so PBR detail stays close
  const o = opts.ortho, F = opts.far, X = !!opts.decals; // X: walk extras (decals, wear, seams, leaf litter, georeferenced ortho)
  if (X) {
    const dc = getDecals(zone), dirt = loadSet('dirt', aniso, tiles, opts.dir, ['albedo']), lv = loadSet('leaves', aniso, tiles, opts.dir, ['albedo']);
    Object.assign(u, { uDecal: { value: dc.texture }, uDO: { value: dc.origin }, uDS: { value: dc.size }, dA: { value: dirt.albedo }, lA: { value: lv.albedo },
      uLeaf: { value: opts.leaf ?? 0.8 }, uDry: { value: opts.dry ?? 0.5 } });
  }
  if (o && o.fit) {
    const f = o.fit, c = Math.cos(f.theta), sn = Math.sin(f.theta);
    Object.assign(u, { uOM: { value: new Matrix3().set(c, -sn, 0, sn, c, 0, 0, 0, 1) }, uOC: { value: new Vector2(f.cx, f.cz) }, uOD: { value: new Vector2(f.dx, f.dz) } });
  }
  if (F) Object.assign(u, { uFar: { value: F.texture }, uFB: { value: new Vector4(F.xMin, F.zMin, F.w, F.h) } }); // far-field photo albedo (walk): canopy-free mosaic of the whole region
  if (o) { u.uOrtho = { value: o.texture }; u.uOB = { value: new Vector4(o.xMin, o.zMin, o.w, o.h) }; u.uONear = { value: o.near ?? 7 }; }
  const T = opts.terrain, TR = !!(T && !T.flat); // terrain-following grid + slope-aware detail normals
  const LX = Math.max(1, 1.8 / (T?.meta?.vex || 1)).toFixed(2); // light-only slope exaggeration left after the terrain's vex
  const LU = !!zone.ring; // big zones: landuse mask over the ring, chunked terrain
  // shadow fill (hifi terrain only): the sky's indirect diffuse on the ground x GF, so cast shadows on lawns and streets read as
  // shade, not near-black holes; sunlit ground brightens only a little (the sun dominates there). ?gfill=1 turns it off.
  const gq = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('gfill');
  const GF = TR && LU ? Math.max(0, Math.min(4, gq !== null && isFinite(+gq) ? +gq : 1.6)) : 1;
  if (LU) { const lm = getLanduse(zone); Object.assign(u, { uLand: { value: lm.texture }, uLO: { value: lm.origin }, uLS: { value: lm.size } }); }
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
  mat.name = 'campus_ground';
  // holes (terrain.js flattenPoly opts.hidden + opts.holes): up to 8 rects of ground cut away over an underground room's
  // stair void / sunken court; read live from terrain.hidden. The cut is compiled in only while a hole exists (HO, in the
  // program cache key; the chunked ground's update recompiles when the count changes), so with no hidden sink the shader is
  // exactly the old one (no discard: early-z intact).
  const holes = () => (TR ? (T.hidden || []).flatMap((s) => s.holes || []).slice(0, 8) : []);
  if (TR) {
    const HV = Array.from({ length: 8 }, () => new Vector4());
    u.uHoles = { get value() { holes().forEach((r, i) => HV[i].set(r[0], r[1], r[2], r[3])); return HV; } };
    u.uHoleN = { get value() { return holes().length; } };
  }
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    const RLF = TR && LU; // relief attribute (chunked terrain only)
    const HO = holes().length > 0;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + (TR ? '\nvarying vec3 vWN;' : '') + (RLF ? '\nattribute float aRel; varying float vRel;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;' + (TR ? '\nvWN = normalize(mat3(modelMatrix) * objectNormal);' : '') + (RLF ? '\nvRel = aRel;' : ''));
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;${TR ? '\nvarying vec3 vWN;' : ''}${RLF ? '\nvarying float vRel;' : ''}\nuniform sampler2D uMask,gA,gN,pA,pN,aA; uniform vec2 uOrg,uSize;\n${HO ? 'uniform vec4 uHoles[8]; uniform int uHoleN;\n' : ''}${LU ? 'uniform sampler2D uLand; uniform vec2 uLO, uLS;' : ''}\n${F ? 'uniform sampler2D uFar; uniform vec4 uFB;' : ''}${o ? 'uniform sampler2D uOrtho; uniform vec4 uOB; uniform float uONear;' : ''}${o && o.fit ? 'uniform mat3 uOM; uniform vec2 uOC, uOD;' : ''}${X ? 'uniform sampler2D uDecal,dA,lA; uniform vec2 uDO,uDS; uniform float uLeaf,uDry;' : ''}\n${GLSL_NOISE}`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec2 wp = vWP.xz;
        ${HO ? 'if (distance(vWP, cameraPosition) < 300.0) for (int i = 0; i < 8; i++) { if (i >= uHoleN) break; vec4 hr = uHoles[i]; if (wp.x > hr.x && wp.x < hr.z && wp.y > hr.y && wp.y < hr.w) discard; }' : ''}
        vec2 muv = (wp - uOrg) / uSize;
        float inM = step(0.0, muv.x) * step(muv.x, 1.0) * step(0.0, muv.y) * step(muv.y, 1.0);
        vec4 mk = texture2D(uMask, muv) * inM; // clamp-to-edge would smear edge roads out to the horizon
        float n1 = vn(wp * 0.4), n2 = vn(wp * 0.05 + 7.0), n3 = vn(wp * 2.3), n4 = vn(wp * 0.011 + 3.0);
        float ej = (n1 - 0.5) * 0.35 + (n3 - 0.5) * 0.2;
        float road = smoothstep(0.40, 0.58, mk.g + ej * 0.5);
        float path = smoothstep(0.40, 0.58, mk.r + ej) * (1.0 - road);
        float rim = smoothstep(0.15, 0.42, max(mk.r, mk.g) + ej) * (1.0 - max(path, road)); // lip of dirt/overgrowth at edges
        float aw = smoothstep(0.25, 0.75, n2);
        // grass: 2.6 m tile without repetition (noTile2: the offset changes over ~12 m cells of a smooth index), the tile's own
        // low-frequency tone baked out (grassflat-albedo), then a soft non-repeating macro tone: hue drift at ~90 m, value at
        // ~30 m and ~9 m with small amplitudes (big value swings read as blotches), fine 0.4 m noise only where it is
        // larger than a pixel (fades with its own derivative, so it never shimmers)
        vec2 gp = wp / 2.6;
        vec4 gaT, gnT; noTile2(gA, gN, gp, vn(wp * 0.083 + 11.0) * 0.6 + vn(wp * 0.021 + 5.0) * 0.4, gaT, gnT);
        vec3 ga = gaT.rgb, gnn = gnT.xyz * 2.0 - 1.0; float gr = 0.92;
        float n5 = vn(wp * 0.11 + 17.0), n6 = vn(wp * 0.033 + 23.0), fq = 1.0 - smoothstep(0.25, 0.6, fwidth(wp.x * 2.3) + fwidth(wp.y * 2.3));
        vec3 lush = vec3(0.66, 1.1, 0.44), dry = vec3(0.86, 1.08, 0.5);
        ga *= mix(lush, dry, smoothstep(0.3, 0.85, n4 * 0.75 + n6 * 0.25)) * (0.9 + 0.12 * n6 + 0.07 * n5) * (1.0 + 0.12 * (n3 - 0.5) * fq);
        // pavers 1.2 m, asphalt 2 m
        vec2 pp = wp / ${(opts.paveTile ?? 1.2).toFixed(2)}, ap = wp / 2.0;
        float pw = smoothstep(0.3, 0.7, n1);
        vec3 pa = tex2(pA, pp, ${opts.paveName ? '0.0' : 'pw'}).rgb, pnn = tex2(pN, pp, ${opts.paveName ? '0.0' : 'pw'}).xyz * 2.0 - 1.0; float pr = 0.8;
        pa = mix(vec3(dot(pa, vec3(0.333))), pa, ${opts.paveName ? '0.85' : '0.45'}) * (0.95 + 0.3 * n2) * mix(0.95, 1.12, n3); pnn.xy *= ${opts.paveName ? '0.8' : '0.45'}; // smooth concrete-ish walk, not cobbles
        vec3 aa = tex2(aA, ap, aw).rgb, ann = vec3(0.0, 0.0, 1.0); float ar_ = 0.88;
        aa *= (0.75 + 0.5 * n2)${LU ? ' * vec3(0.715, 0.696, 0.662)' : ''}; // big zones: hifi/roads.js asphalt colour / 1.3 (same tone as the near ribbons, warm mid-grey)
        ga = mix(ga, ga * vec3(0.55, 0.5, 0.35), rim * 0.8);
        ${TR ? `{ // slopes read from street level: mown bands along the contours (every ~0.75 m of rise) and a slightly deeper, cooler green on the slope
          float sl = length(normalize(vWN).xz); // sin(slope): 0 flat, ~0.12 at 7 degrees (Slayter Hill), 0.42 at 25
          float sw = smoothstep(0.04, 0.12, sl);
          float hb = vWP.y / 0.75 + (n1 - 0.5) * 0.35, hf = fwidth(hb);
          float band = smoothstep(0.25 - hf, 0.25 + hf, abs(fract(hb) - 0.5)) * (1.0 - smoothstep(0.25, 0.6, hf)); // fades out once bands go sub-pixel
          float bnear = 1.0 - smoothstep(35.0, 110.0, length(vWP - cameraPosition)); // a street-level cue only: from the air they read as terraces
          ga *= mix(1.0, 0.92 + 0.13 * band, sw * bnear * (1.0 - smoothstep(0.2, 0.35, sl))); // team world: none on steep banks (stair-step stripes at the north edge)
          ga = mix(ga, ga * vec3(0.9, 0.96, 0.86), smoothstep(0.1, 0.35, sl) * 0.6);
        }` : ''}
        ${LU ? `{ // landuse: meadow/scrub, woods floor, bare earth / farmland, sand, golf turf; far roads outside the fine mask
          vec4 lu = texture2D(uLand, (wp - uLO) / uLS);
          float wood = smoothstep(0.7, 0.95, lu.r), mead = smoothstep(0.3, 0.5, lu.r) * (1.0 - wood);
          float bare = smoothstep(0.7, 0.95, lu.g);
          // sand (0.5 in the mask): a crisp, slightly ragged edge at the half-way contour (the mask is ~2.5 m/px, so the old 0.3..0.5
          // ramp was a wide soft blend), anti-aliased by its own derivative; a narrow darker turf lip just outside it
          float sgm = lu.g + (n1 - 0.5) * 0.08, sw_ = max(fwidth(sgm) * 0.75, 0.01);
          // the edge of bare earth (g 1) also passes through 0.25..0.5 in the filtered mask: gate sand and lip off wherever bare earth
          // lies within ~3.5 m (four taps), so farmland keeps a plain edge and only real sand areas (0.5 plateaus) get the tan
          vec2 luv = (wp - uLO) / uLS, lo = 3.5 / uLS;
          float nb = max(max(texture2D(uLand, luv + vec2(lo.x, 0.0)).g, texture2D(uLand, luv - vec2(lo.x, 0.0)).g),
                         max(texture2D(uLand, luv + vec2(0.0, lo.y)).g, texture2D(uLand, luv - vec2(0.0, lo.y)).g));
          float sgate = 1.0 - smoothstep(0.66, 0.85, max(nb, lu.g));
          float sand = smoothstep(0.25 - sw_, 0.25 + sw_, sgm) * sgate;
          float slip = smoothstep(0.1, 0.22, sgm) * (1.0 - sand) * (1.0 - smoothstep(0.5, 0.6, lu.g)) * sgate;
          float pav = smoothstep(0.7, 0.95, lu.b), turf = smoothstep(0.3, 0.5, lu.b) * (1.0 - pav);
          ga = mix(ga, ga * vec3(1.3, 1.08, 0.62), mead * 0.75);
          // golf mowing stripes, 4.5 m: box-filtered by their own derivative and faded to the mean once sub-pixel (a hard step aliased)
          float tt = (wp.x + wp.y) / 9.0, tw = fwidth(tt);
          float tst = mix(clamp((abs(fract(tt) - 0.5) - 0.25) / max(2.0 * tw, 1e-4) + 0.5, 0.0, 1.0), 0.5, smoothstep(0.12, 0.35, tw));
          ga = mix(ga, ga * vec3(0.92, 1.18, 0.8) * (0.9 + 0.14 * tst), turf);
          ga = mix(ga, vec3(0.17, 0.135, 0.085) * (0.7 + 0.6 * n3) + ga * 0.3, wood * 0.85);
          ga = mix(ga, vec3(0.35, 0.27, 0.18) * (0.75 + 0.45 * n1) * (0.88 + 0.12 * sin(wp.x * 1.6 + wp.y * 0.2)), bare * 0.9);
          // sand: river bars and bunkers; a warm light tan (linear albedo, ~#cdb98f lit at noon) with grain from the grass tile's
          // luminance and soft 9-30 m silt patches, a touch darker just inside the edge
          float sg = dot(gaT.rgb, vec3(0.35, 0.5, 0.15));
          ga = mix(ga, ga * vec3(0.68, 0.76, 0.58), slip * 0.85);
          ga = mix(ga, vec3(0.54, 0.41, 0.21) * (0.86 + 0.18 * n3) * (0.92 + 0.1 * n6) * (0.75 + 0.7 * sg) * (0.88 + 0.12 * smoothstep(0.25, 0.42, sgm)), sand);
          road = max(road, pav * (1.0 - inM));
        }` : ''}
        ${TR ? `{ // steep paved faces: a carved pad or plaza edge on the 2 m grid can be a 15-40 degree face, and no real walk is steeper
          // than ~10. Pavers stretched up such a ramp read as a sand dune, so walk/plaza paving gives way to a darker grass embankment
          // from ~12 degrees (asphalt is left alone: pad aprons and drives keep their pavement)
          float sl = length(normalize(vWN).xz);
          float emb = smoothstep(0.2, 0.32, sl);
          ga *= mix(1.0, 0.85, emb * path); path *= 1.0 - emb;
        }` : ''}
        vec3 alb = mix(mix(ga, pa, path), aa, road);
        vec3 nn = mix(mix(gnn, pnn, path), ann, road);
        float rgh = mix(mix(gr, pr, path), ar_, road);
        ${X ? `{
          vec4 dc = texture2D(uDecal, (wp - uDO) / uDS);
          float dist = length(vWP - cameraPosition);
          float lawn = (1.0 - path) * (1.0 - road);
          // autumn/dry lawn: warm the grass, lift it a little
          ga = mix(ga, vec3(0.46, 0.38, 0.20) * (0.55 + 1.6 * dot(ga, vec3(0.333))) * (0.8 + 0.4 * n2), uDry * 0.8 * (0.8 + 0.2 * smoothstep(0.0, 0.5, n4 + 0.45)));
          alb = mix(mix(ga, pa, path), aa, road);
          // worn desire paths: bare dirt through the lawn, ragged edge
          float wear = smoothstep(0.25, 0.7, dc.g + (n3 - 0.5) * 0.5) * lawn;
          vec2 dp = wp / 2.0; vec3 da = texture2D(dA, dp).rgb; vec3 dn = vec3(0.0, 0.0, 1.0);
          alb = mix(alb, da * vec3(0.9, 0.82, 0.7), wear * 0.85); nn = mix(nn, dn, wear * 0.8); rgh = mix(rgh, 0.95, wear);
          // paving seams every 1.5 m (scored concrete) on walks
          vec2 sc = wp / 1.5 + vec2(0.37, 0.11); vec2 fa = abs(fract(sc) - 0.5); vec2 fw = fwidth(sc) * 1.2;
          float seam = smoothstep(0.494 - fw.x, 0.5, max(fa.x, fa.y)) * (1.0 - smoothstep(18.0, 40.0, dist)) * path;
          alb *= 1.0 - 0.28 * seam;
          // curb strip and gutter at road edges
          float cb = smoothstep(0.55, 0.95, dc.b), gt = smoothstep(0.3, 0.5, dc.b) * (1.0 - cb);
          alb = mix(alb, vec3(0.5, 0.49, 0.46) * (0.9 + 0.2 * n3), cb * 0.95); alb *= 1.0 - 0.45 * gt;
          // white paint: worn through
          float paint = smoothstep(0.3, 0.8, dc.r) * (0.6 + 0.4 * smoothstep(0.35, 0.6, vn(wp * 9.0)));
          alb = mix(alb, vec3(0.82, 0.82, 0.78), paint * 0.9); rgh = mix(rgh, 0.7, paint);
          // fallen leaves: dense along path/road edges, a few on the walks
          float edge = smoothstep(0.02, 0.3, max(mk.r, mk.g) + ej * 0.4) * lawn;
          float lf = (edge * smoothstep(0.35, 0.7, vn(wp * 1.3) * 0.7 + vn(wp * 6.0) * 0.5) + path * smoothstep(0.7, 0.95, vn(wp * 0.9 + 3.0) * vn(wp * 5.0 + 1.0) * 1.7) * 0.45) * uLeaf;
          vec3 la = texture2D(lA, wp / 1.1).rgb;
          alb = mix(alb, mix(vec3(dot(la, vec3(0.333))), la, 0.6) * vec3(1.0, 0.82, 0.6), clamp(lf, 0.0, 0.7));
        }` : ''}
        ${F ? `{ vec2 fu = (wp - uFB.xy) / uFB.zw;
          float fin = step(0.0, fu.x) * step(fu.x, 1.0) * step(0.0, fu.y) * step(fu.y, 1.0);
          vec3 fc = texture2D(uFar, clamp(fu, 0.0, 1.0)).rgb;
          float fdl = dot(alb, vec3(0.3, 0.59, 0.11)); fc *= clamp(0.85 + 0.9 * (fdl - 0.2), 0.6, 1.35); // carry the PBR detail through
          alb = mix(alb, fc * 0.95, fin * smoothstep(8.0, 32.0, length(vWP - cameraPosition)) * 0.85); }` : ''}
        ${o ? `{ ${o.fit ? 'vec2 wq = (uOM * vec3(wp - uOC, 0.0)).xy + uOC + uOD;' : 'vec2 wq = wp;'}
          vec2 ou = (wq - uOB.xy) / uOB.zw;
          float inb = step(0.0, ou.x) * step(ou.x, 1.0) * step(0.0, ou.y) * step(ou.y, 1.0);
          vec3 oc = texture2D(uOrtho, clamp(ou, 0.0, 1.0)).rgb;
          // the ortho is a leaf-off spring flight: keep its layout and tone but rebuild lawns and carry fine PBR detail through the blend
          float ol = dot(oc, vec3(0.3, 0.59, 0.11));
          ${X ? `float lw = (1.0 - path) * (1.0 - road); vec3 lawnc = ga * (0.55 + 1.1 * ol);
          oc = mix(oc * 1.0, lawnc, lw * 0.55 * smoothstep(0.0, 0.4, 1.0 - mk.b));
          float dl = dot(alb, vec3(0.3, 0.59, 0.11)); oc *= clamp(0.85 + 0.9 * (dl - 0.2), 0.6, 1.35);` : ''}
          float ow = inb * smoothstep(uONear, uONear * 4.0, length(vWP - cameraPosition)) * ${X ? '0.8' : '0.85'};
          alb = mix(alb, oc * 0.95, ow); }` : ''}
        ${RLF ? `{ // land form: hollows lusher and darker, crests and embankment tops drier and paler (after the photo blends, so it reads at distance)
          float rl = clamp(vRel, -1.0, 1.0) * (1.0 - smoothstep(700.0, 1100.0, length(vWP - cameraPosition))), lwn = (1.0 - path) * (1.0 - road); // far blocks carry no relief
          float hol = max(rl, 0.0), crs = max(-rl, 0.0);
          alb *= mix(1.0, 1.0 - 0.15 * hol + 0.08 * crs, lwn * 0.9 + 0.1); // team context: was 0.22 / 0.12, read as dark blotches on open lawns
          alb = mix(alb, alb * vec3(0.86, 1.04, 0.84), hol * lwn * 0.6);
          alb = mix(alb, alb * vec3(1.1, 1.04, 0.8), crs * lwn * 0.55); }` : ''}
        gRough = clamp(rgh, 0.35, 1.0);
        ${TR ? `{ // tilt the detail normal onto the terrain slope (tangent frame from the geometric world normal); the slope is
          // exaggerated for the light so a 5 % street grade or Slayter's 10 degrees reads in the shading from eye level: x1.8 in
          // total with the terrain's vertical exaggeration (x1.2 on top of the default vex 1.5, x1.8 at ?vex=1)
          vec3 up = normalize(vWN); up = normalize(vec3(up.x * ${LX}, up.y, up.z * ${LX})); vec3 tx = normalize(vec3(up.y, -up.x, 0.0)); vec3 bz = normalize(cross(tx, up));
          gWN = normalize(tx * nn.x * 0.9 + up + bz * (-nn.y * 0.9)); }` : 'gWN = normalize(vec3(nn.x * 0.9, 1.0, -nn.y * 0.9));'}
        diffuseColor.rgb *= alb;
      `)
      .replace('void main() {', 'float gRough; vec3 gWN;\nvoid main() {')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize((viewMatrix * vec4(gWN, 0.0)).xyz);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + (GF !== 1 ? `\n  reflectedLight.indirectDiffuse *= ${GF.toFixed(2)};` : ''));
  };
  mat.customProgramCacheKey = () => 'campus_ground_v6' + (GF !== 1 ? 'g' + GF.toFixed(2) : '') + (o ? 'o' : '') + (F ? 'f' : '') + (X ? 'x' : '') + (TR ? 't' + LX : '') + (LU ? 'l' : '') + (opts.paveName ?? '') + (holes().length ? 'h' : '');
  lampLit(mat); // team world (night): street lamps light the ground; a uniform-gated term, compiled at load

  if (TR && LU) {
    const g = chunkedTerrainGround(T, zone.ring, mat);
    g.name = 'campus_ground';
    // a hidden sink with holes added (or the last removed) after the material compiled: recompile with / without the cut
    const up = g.update; let hn = holes().length;
    g.update = (camera, budget) => { const n = holes().length; if (n !== hn) { hn = n; mat.needsUpdate = true; } return up(camera, budget); };
    g.userData.heightAt = (x, z) => T.heightAt(x, z);
    g.heightAt = g.userData.heightAt;
    g.mask = mask; g.material = mat;
    return g;
  }
  let geo;
  if (TR) geo = terrainGroundGeometry(b, T);
  else {
    const w = b.maxX - b.minX + 2 * FAR, h = b.maxZ - b.minZ + 2 * FAR;
    geo = new PlaneGeometry(w, h, 1, 1).rotateX(-Math.PI / 2);
    geo.translate((b.minX + b.maxX) / 2, zone.ground?.heights?.[0] ?? 0, (b.minZ + b.maxZ) / 2);
  }
  const mesh = new Mesh(geo, mat);
  mesh.name = 'campus_ground_mesh';
  mesh.receiveShadow = true;
  const g = new Group();
  g.name = 'campus_ground';
  g.add(mesh);
  // flat plane at heights[0] (purdue-mall's grid is 2x2 equal), or the terrain heightfield when opts.terrain is given
  g.userData.heightAt = TR ? (x, z) => T.heightAt(x, z) : () => zone.ground?.heights?.[0] ?? 0;
  g.heightAt = g.userData.heightAt;
  g.mask = mask;
  g.material = mat;
  return g;
}
