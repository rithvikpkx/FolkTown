// Shared kit for team context's landscape hotspots (ctx-hort-garden.js, ctx-hort-park.js, ctx-celery-bog.js).
// Everything is built in world coordinates on G.terrain (modules return terrainAware: true): ground-hugging surfaces are
// draped vertex by vertex, structures sit on the terrain height at their centre. Plants are instanced (one draw per kind),
// structures merged per material. Lives in lib/ so import.meta.glob('hotspots/*.js') does not pick it up.
import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry, DoubleSide, Float32BufferAttribute,
  Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const groundOf = (G) => { const t = G && G.terrain; return t && t.heightAt ? (x, z) => t.heightAt(x, z) : () => 0; };
export const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z)); // camera yaw looking from (x,z) at (tx,tz)
export const faceYaw = (x, z, tx, tz) => Math.atan2(tx - x, tz - z); // object yaw whose local +z points at (tx,tz)

/** add terrain height to every vertex of a world-space geometry (ground-hugging surfaces) */
export function drape(geo, H, lift = 0) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + H(p.getX(i), p.getZ(i)) + lift);
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  return geo;
}

// ---------------------------------------------------------------- unit plant / prop geometries (base at y = 0)
function colorAttr(g, f) { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const v = f(p.getY(i)); c.push(v, v, v); } g.setAttribute('color', new Float32BufferAttribute(c, 3)); return g; }
const nonIdx = (g) => (g.index ? g.toNonIndexed() : g);
export const GEO = {
  mound: () => colorAttr(new IcosahedronGeometry(1, 1).scale(1, 0.62, 1).translate(0, 0.42, 0), (y) => 0.62 + 0.38 * Math.min(1, Math.max(0, y))),
  blob: () => colorAttr(new IcosahedronGeometry(1, 0).scale(1, 0.7, 1).translate(0, 0.45, 0), (y) => 0.7 + 0.3 * Math.min(1, Math.max(0, y))),
  head: () => colorAttr(new IcosahedronGeometry(1, 0), () => 1),
  cone: () => colorAttr(new ConeGeometry(1, 1, 8, 1).translate(0, 0.5, 0), (y) => 0.7 + 0.3 * y),
  rock: () => { const g = nonIdx(new DodecahedronGeometry(1, 0)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.8 + 0.4 * hash2(Math.round(x * 50), Math.round(z * 50 + y * 30)); p.setXYZ(i, x * k, y * 0.55 * k, z * k); } g.computeVertexNormals(); return colorAttr(g.translate(0, 0.18, 0), (y) => 0.8 + 0.2 * Math.min(1, y)); },
  // grass / sedge / cattail tuft: n leaning blades (double-sided triangles), dark at the base
  tuft: (n = 7, lean = 0.35, wk = 1) => {
    const pos = [], col = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash2(i, 3) * 0.6, w = (0.06 + 0.04 * hash2(i, 7)) * wk, h = 0.75 + 0.25 * hash2(i, 11), lx = Math.cos(a) * lean * (0.6 + 0.6 * hash2(i, 5)), lz = Math.sin(a) * lean * (0.6 + 0.6 * hash2(i, 5));
      const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
      pos.push(px, 0, pz, -px, 0, -pz, lx, h, lz); col.push(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 1);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    // blades read lit from above: bend normals up
    const nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) { const v = new Vector3(nr.getX(i), nr.getY(i) + 1.6, nr.getZ(i)).normalize(); nr.setXYZ(i, v.x, v.y, v.z); }
    return g;
  },
  // cattail: a stiff stalk with a brown head (two-colour by height)
  cattail: () => { const s = new CylinderGeometry(0.012, 0.016, 1, 3, 1, true).translate(0, 0.5, 0), h = new CylinderGeometry(0.035, 0.035, 0.22, 5).translate(0, 0.86, 0); const g = mergeGeometries([nonIdx(s), nonIdx(h)]); return colorAttr(g, (y) => (y > 0.74 && y < 0.98 ? -1 : 1)); },
};

export function plantMat(o = {}) { return new MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: DoubleSide, ...o }); }

/**
 * instanced mesh from items [{ x, y, z, sx, sy, sz, yaw, tilt?, c: Color|hex }] (world coords, y absolute)
 * the geometry's vertex colours multiply the instance colour (colour < 0 in a vertex = fixed brown, used by cattail heads)
 */
const _m = new Matrix4(), _q = new Quaternion(), _s = new Vector3(), _p = new Vector3(), _e = new Vector3(0, 1, 0), _c = new Color();
export function instanced(geo, mat, items, { shadow = false } = {}) {
  const g = geo;
  if (g.attributes.color) { const c = g.attributes.color; for (let i = 0; i < c.count; i++) if (c.getX(i) < 0) c.setXYZ(i, 0.28, 0.18, 0.1); }
  const m = new InstancedMesh(g, mat, Math.max(1, items.length));
  m.count = items.length;
  items.forEach((t, i) => {
    _q.setFromAxisAngle(_e, t.yaw || 0);
    if (t.tilt) { const q2 = new Quaternion().setFromAxisAngle(new Vector3(Math.cos(t.tilt[1] || 0), 0, Math.sin(t.tilt[1] || 0)), t.tilt[0]); _q.premultiply(q2); }
    _m.compose(_p.set(t.x, t.y, t.z), _q, _s.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.sx ?? t.s ?? 1));
    m.setMatrixAt(i, _m); m.setColorAt(i, _c.set(t.c ?? 0xffffff));
  });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.castShadow = shadow; m.receiveShadow = true;
  if (m.computeBoundingSphere) m.computeBoundingSphere(); else m.frustumCulled = false;
  return m;
}

/** jittered points over a bbox at spacing d, kept where keep(x, z) is true */
export function scatter(bb, d, keep, seed = 1) {
  const out = [];
  for (let z = bb[1]; z <= bb[3]; z += d) for (let x = bb[0]; x <= bb[2]; x += d) {
    const jx = x + (hash2(x * 1.3 + seed, z * 0.7) - 0.5) * d * 0.9, jz = z + (hash2(z * 1.1 - seed, x * 0.9 + 3) - 0.5) * d * 0.9;
    if (keep(jx, jz)) out.push([jx, jz]);
  }
  return out;
}

// ---------------------------------------------------------------- merged structures
/** accumulate transformed geometries per material key, then one mesh per key */
export class Kit {
  constructor(mats) { this.mats = mats; this.parts = {}; }
  add(key, geo, x = 0, y = 0, z = 0, yaw = 0) {
    const g = nonIdx(geo);
    _q.setFromAxisAngle(_e, yaw); _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1)); g.applyMatrix4(_m);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    (this.parts[key] ||= []).push(g);
    return this;
  }
  /** box of size (w, h, d) whose bottom centre is at local (lx, ly, lz) of a frame (x, y, z, yaw) */
  box(key, w, h, d, lx, ly, lz, x, y, z, yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return this.add(key, new BoxGeometry(w, h, d).translate(0, h / 2, 0), x + lx * c + lz * s, y + ly, z - lx * s + lz * c, yaw);
  }
  meshes(group) {
    let tris = 0;
    for (const [k, list] of Object.entries(this.parts)) {
      const g = mergeGeometries(list); list.forEach((q) => q.dispose());
      g.computeBoundingSphere();
      const m = new Mesh(g, this.mats[k]); m.castShadow = m.receiveShadow = true; m.name = k; group.add(m);
      tris += g.attributes.position.count / 3;
    }
    this.parts = {};
    return tris;
  }
}

/** hip roof over a w x d rectangle centred at the origin (long side along local x when w >= d), eave y0, rise r, overhang o */
export function hipRoof(w, d, y0, r, o = 0.5) {
  const W = w / 2 + o, D = d / 2 + o, rx = Math.max(0, W - D), pos = [];
  const A = [-W, y0, -D], B = [W, y0, -D], C = [W, y0, D], E = [-W, y0, D], R0 = [-rx, y0 + r, 0], R1 = [rx, y0 + r, 0];
  const t = (a, b, c) => pos.push(...a, ...b, ...c);
  t(E, C, R1); t(E, R1, R0); // +z slope
  t(B, A, R0); t(B, R0, R1); // -z slope
  t(C, B, R1); t(A, E, R0); // ends
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const p = g.attributes.position, uv = []; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) * 0.5, p.getZ(i) * 0.5 + p.getY(i) * 0.5);
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

/** park bench (wood slats on dark cast ends) into kit keys 'wood' and 'iron', front facing local +z */
export function bench(K, x, y, z, yaw, L = 1.8) {
  for (let i = 0; i < 3; i++) K.box('wood', L, 0.035, 0.12, 0, 0.44, -0.16 + i * 0.14, x, y, z, yaw);
  for (let i = 0; i < 2; i++) K.box('wood', L, 0.11, 0.03, 0, 0.58 + i * 0.16, -0.27 - i * 0.03, x, y, z, yaw);
  for (const s of [-1, 1]) { K.box('iron', 0.06, 0.44, 0.5, s * (L / 2 - 0.12), 0, -0.04, x, y, z, yaw); K.box('iron', 0.05, 0.45, 0.05, s * (L / 2 - 0.12), 0.44, -0.29, x, y, z, yaw); }
}

/** limestone monument sign with a bronze plaque; texture lines [[text, px, bold?]...] */
export function signTexture(lines, { w = 1024, h = 256, bg = '#2d2a26', fg = '#e9dfc6', accent = '#c8a24a' } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  c.strokeStyle = accent; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28);
  const tot = lines.reduce((a, l) => a + l[1] * 1.25, 0); let y = (h - tot) / 2;
  for (const [txt, px, bold] of lines) { c.font = `${bold ? 'bold ' : ''}${px}px Georgia, 'Times New Roman', serif`; c.fillStyle = bold ? fg : accent; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(txt, w / 2, y + px * 0.1); y += px * 1.25; }
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export function monumentSign(group, K, x, y, z, yaw, lines, { w = 2.6, h = 0.9 } = {}) {
  K.box('stone', w + 0.3, 0.25, 0.6, 0, 0, 0, x, y, z, yaw);
  K.box('stone', w, h, 0.42, 0, 0.25, 0, x, y, z, yaw);
  K.box('stone', w + 0.12, 0.08, 0.5, 0, 0.25 + h, 0, x, y, z, yaw);
  const plaque = new Mesh(new BoxGeometry(w - 0.3, h - 0.25, 0.02), new MeshStandardMaterial({ map: signTexture(lines), roughness: 0.55, metalness: 0.3 }));
  const c = Math.cos(yaw), s = Math.sin(yaw);
  plaque.position.set(x + 0.215 * s, y + 0.25 + h / 2, z + 0.215 * c); plaque.rotation.y = yaw;
  group.add(plaque);
  return plaque;
}

// ---------------------------------------------------------------- streamed instancing (same scheme as ctx-celery-bog.js): one InstancedMesh per
// kind, instances bucketed in square cells; update(cx, cz) fills the mesh with the cells near the camera, full density out to 40% of
// the range and thinned to 30% at the edge (each cell is shuffled once, so a prefix is an even thinning).
const _CM = new Matrix4(), _CQ = new Quaternion(), _CV = new Vector3(), _CS = new Vector3(), _CC = new Color(), _CT = new Quaternion();
export class Cells {
  constructor(name, geo, mat, { cell = 128, range = 220, shadow = false, prefix = 'ctx_' } = {}) { Object.assign(this, { name, geo, mat, cell, range, shadow, prefix }); this.map = new Map(); this.n = 0; this.lx = 1e9; this.lz = 1e9; }
  add(x, y, z, sx, sy, sz, yaw, c, tilt) {
    const fx = Math.floor(x / this.cell), fz = Math.floor(z / this.cell), k = (fx + 4096) * 8192 + (fz + 4096);
    let b = this.map.get(k); if (!b) this.map.set(k, (b = { cx: (fx + 0.5) * this.cell, cz: (fz + 0.5) * this.cell, m: [], c: [] }));
    _CQ.setFromAxisAngle(_e, yaw); if (tilt) { _CT.setFromAxisAngle(_CV.set(Math.cos(tilt[1]), 0, Math.sin(tilt[1])), tilt[0]); _CQ.premultiply(_CT); }
    _CM.compose(_CV.set(x, y, z), _CQ, _CS.set(sx, sy, sz)); for (let i = 0; i < 16; i++) b.m.push(_CM.elements[i]);
    _CC.set(c); b.c.push(_CC.r, _CC.g, _CC.b); this.n++;
  }
  finish(group) {
    if (!this.n) return 0;
    let sd = 7 + this.n;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (const b of this.map.values()) {
      const n = b.c.length / 3, m = new Float32Array(b.m), c = new Float32Array(b.c), tm = new Float32Array(16), tc = new Float32Array(3);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1)); if (j === i) continue;
        tm.set(m.subarray(i * 16, i * 16 + 16)); m.copyWithin(i * 16, j * 16, j * 16 + 16); m.set(tm, j * 16);
        tc.set(c.subarray(i * 3, i * 3 + 3)); c.copyWithin(i * 3, j * 3, j * 3 + 3); c.set(tc, j * 3);
      }
      b.m = m; b.c = c;
    }
    const m = (this.mesh = new InstancedMesh(this.geo, this.mat, this.n));
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(this.n * 3), 3);
    m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = true; m.name = this.prefix + this.name;
    group.add(m);
    return this.n * (this.geo.attributes.position.count / 3);
  }
  update(cx, cz) {
    const m = this.mesh; if (!m || Math.abs(cx - this.lx) + Math.abs(cz - this.lz) < 6) return;
    this.lx = cx; this.lz = cz;
    const R = this.range + this.cell * 0.71, R0 = this.range * 0.4, A = m.instanceMatrix.array, CA = m.instanceColor.array; let n = 0;
    for (const b of this.map.values()) {
      const d = Math.hypot(b.cx - cx, b.cz - cz); if (d > R) continue;
      const all = b.c.length / 3, k = d <= R0 ? all : Math.max(1, Math.round(all * (1 - 0.7 * Math.min(1, (d - R0) / (R - R0)))));
      A.set(b.m.subarray(0, k * 16), n * 16); CA.set(b.c.subarray(0, k * 3), n * 3); n += k;
    }
    m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
}

export const mat = (hex, o = {}) => new MeshStandardMaterial({ color: new Color(hex), roughness: 0.85, ...o });
export { Group, Color, Mesh };
