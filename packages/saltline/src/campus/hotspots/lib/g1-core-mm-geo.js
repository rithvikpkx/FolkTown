// Geometry helpers for the high-fidelity Memorial Mall (g1-core). Lives in lib/ so import.meta.glob('hotspots/*.js') does not pick it up.
import { BufferGeometry, Float32BufferAttribute, Matrix4, Mesh, Quaternion, Vector3, InstancedMesh, Color, Euler, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Buf } from './common.js';

// per-material collector: flat-shaded quads/tris (Buf) + smooth BufferGeometries, merged into one Mesh (one draw)
export class Bin {
  constructor(mat, { cast = true } = {}) { this.mat = mat; this.buf = new Buf(mat); this.geos = []; this.cast = cast; }
  add(geo, m4) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (m4) g.applyMatrix4(m4);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    g.morphAttributes = {}; this.geos.push(g);
  }
  get tris() { return this.buf.tris + this.geos.reduce((s, g) => s + g.attributes.position.count / 3, 0); }
  mesh() {
    const list = [...this.geos];
    if (this.buf.p.length) list.unshift(this.buf.mesh().geometry);
    if (!list.length) return null;
    const g = list.length === 1 ? list[0] : mergeGeometries(list, false);
    g.computeBoundingSphere();
    const m = new Mesh(g, this.mat); m.castShadow = this.cast; m.receiveShadow = true; return m;
  }
}

// upward-facing triangle regardless of input order
export function upTri(buf, a, b, c, ua, ub, uc) {
  const cy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  if (cy >= 0) buf.tri(a, b, c, ua, ub, uc); else buf.tri(a, c, b, ua, uc, ub);
}

// per-vertex mitred offset of a polyline [[x,z]...] by distance d to the left normal (-uz, ux) (same sign convention as ribbon() and measure.py)
export function offsetLine(pts, d) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, n - 1)];
    let n0 = null, n1 = null;
    if (i > 0) { const dx = p[0] - a[0], dz = p[1] - a[1], l = Math.hypot(dx, dz) || 1; n0 = [-dz / l, dx / l]; }
    if (i < n - 1) { const dx = b[0] - p[0], dz = b[1] - p[1], l = Math.hypot(dx, dz) || 1; n1 = [-dz / l, dx / l]; }
    let nx, nz;
    if (n0 && n1) { nx = n0[0] + n1[0]; nz = n0[1] + n1[1]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const c = Math.max(0.4, nx * n1[0] + nz * n1[1]); nx /= c; nz /= c; }
    else [nx, nz] = n0 || n1;
    out.push([p[0] + nx * d, p[1] + nz * d]);
  }
  return out;
}

// mitred band of width w along pts at height y; uv(alongMetres, acrossFraction 0..1) -> [u, v]
export function band(buf, pts, w, y, uv) {
  const L = offsetLine(pts, w / 2), R = offsetLine(pts, -w / 2);
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const s = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (s < 1e-3) continue;
    const a = [L[i][0], y, L[i][1]], b = [L[i + 1][0], y, L[i + 1][1]], c = [R[i + 1][0], y, R[i + 1][1]], d = [R[i][0], y, R[i][1]];
    const ua = uv(acc, 0), ub = uv(acc + s, 0), uc = uv(acc + s, 1), ud = uv(acc, 1);
    upTri(buf, a, b, c, ua, ub, uc); upTri(buf, a, c, d, ua, uc, ud);
    acc += s;
  }
  return acc;
}

// annular sector (angles in radians, x = cx + cos a * r, z = cz + sin a * r); uv(arcMetresAtMid, radialFraction) -> [u,v] or world planar when uv = number (scale)
export function arcBand(buf, cx, cz, r0, r1, a0, a1, y, uv, seg) {
  const n = seg || Math.max(3, Math.ceil(((a1 - a0) * r1) / 0.8)), rm = (r0 + r1) / 2;
  const f = typeof uv === 'number' ? (x, z) => [x * uv, z * uv] : null;
  for (let i = 0; i < n; i++) {
    const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n;
    const P = (t, r) => [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r];
    const a = P(t0, r0), b = P(t1, r0), c = P(t1, r1), d = P(t0, r1);
    const U = f ? (p) => f(p[0], p[2]) : null;
    const ua = U ? U(a) : uv((t0 - a0) * rm, 0), ub = U ? U(b) : uv((t1 - a0) * rm, 0), uc = U ? U(c) : uv((t1 - a0) * rm, 1), ud = U ? U(d) : uv((t0 - a0) * rm, 1);
    upTri(buf, a, b, c, ua, ub, uc); upTri(buf, a, c, d, ua, uc, ud);
  }
}

// solid box (world axis-aligned or yawed about its centre), uv metres * s
export function oBox(buf, cx, y0, cz, sx, sy, sz, yaw = 0, s = 1, top = true) {
  const c = Math.cos(yaw), si = Math.sin(yaw), W = (u, y, v) => [cx + u * c + v * si, y, cz - u * si + v * c];
  const u = sx / 2, v = sz / 2, y1 = y0 + sy;
  const A = W(-u, y0, -v), B = W(u, y0, -v), C = W(u, y0, v), D = W(-u, y0, v), A1 = W(-u, y1, -v), B1 = W(u, y1, -v), C1 = W(u, y1, v), D1 = W(-u, y1, v);
  buf.q(B, A, A1, B1, s, s); buf.q(D, C, C1, D1, s, s); buf.q(A, D, D1, A1, s, s); buf.q(C, B, B1, C1, s, s);
  if (top) buf.q(A1, D1, C1, B1, s, s);
  return [[A[0], A[2]], [B[0], B[2]], [C[0], C[2]], [D[0], D[2]]];
}

// vertical cylinder wall ring (open), radius r, y0..y1
export function cylWall(buf, x, z, r, y0, y1, seg = 12, s = 1, inward = false) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const p0 = [x + r * Math.cos(a0), y0, z + r * Math.sin(a0)], p1 = [x + r * Math.cos(a1), y0, z + r * Math.sin(a1)];
    const q1 = [p1[0], y1, p1[2]], q0 = [p0[0], y1, p0[2]];
    const L = (2 * Math.PI * r) / seg;
    if (inward) buf.q(p0, p1, q1, q0, s, s, [[i * L * s, 0], [(i + 1) * L * s, 0], [(i + 1) * L * s, (y1 - y0) * s], [i * L * s, (y1 - y0) * s]]);
    else buf.q(p1, p0, q0, q1, s, s, [[(i + 1) * L * s, 0], [i * L * s, 0], [i * L * s, (y1 - y0) * s], [(i + 1) * L * s, (y1 - y0) * s]]);
  }
}

// instanced mesh from [{x, y, z, yaw, s:[sx,sy,sz] | number, col}]
export function instances(geo, mat, list, { cast = true, color = false } = {}) {
  const m = new InstancedMesh(geo, mat, Math.max(1, list.length)), M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3(), c = new Color();
  list.forEach((t, i) => {
    E.set(t.rx || 0, t.yaw || 0, t.rz || 0); Q.setFromEuler(E); P.set(t.x, t.y || 0, t.z);
    if (Array.isArray(t.s)) S.set(t.s[0], t.s[1], t.s[2]); else S.setScalar(t.s ?? 1);
    M.compose(P, Q, S); m.setMatrixAt(i, M); if (color) m.setColorAt(i, c.set(t.col ?? 0xffffff));
  });
  m.count = list.length; m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere?.();
  return m;
}

// merge an array of [geometry, matrix] into one geometry (position/normal/uv only)
export function mergeParts(parts) {
  const list = parts.map(([g, m]) => {
    const q = g.index ? g.toNonIndexed() : g.clone(); if (m) q.applyMatrix4(m);
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
    return q;
  });
  return mergeGeometries(list, false);
}
export const T = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz));
export const circlePoly = (x, z, r, n = 16) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, z + Math.sin((i / n) * Math.PI * 2) * r]);
export const triCount = (o) => { let t = 0; o.traverse((m) => { if (!m.isMesh || !m.geometry) return; const g = m.geometry, n = g.index ? g.index.count / 3 : g.attributes.position.count / 3; t += m.isInstancedMesh ? n * m.count : n; }); return Math.round(t); };

// ---------------- v2 masonry / ironwork helpers ----------------
const hash3 = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

// rock-faced (pitched) ashlar shaft: square section half-width h, y0..y1, axis-aligned at (cx, cz). Each face is a grid of flat-shaded
// facets whose interior vertices bulge out 0..amp (arrises and the top/bottom stay true, so faces meet cleanly); `joints` are course
// heights pulled in as mortar lines. `hole(face, u0, u1, ya, yb)` -> true skips a cell (for a recessed panel). Faces: 0 +x, 1 +z, 2 -x, 3 -z.
export function rockShaft(buf, cx, cz, h, y0, y1, { cols, rows, joints = [], amp = 0.022, seed = 1, s = 0.8, hole } = {}) {
  cols = cols || [-h, -h / 2, 0, h / 2, h];
  rows = rows || Array.from({ length: Math.max(2, Math.round((y1 - y0) / 0.2)) + 1 }, (_, i, a) => y0 + ((y1 - y0) * i) / (a.length - 1));
  for (let f = 0; f < 4; f++) {
    const a = (f * Math.PI) / 2, nx = Math.cos(a), nz = Math.sin(a), tx = -nz, tz = nx;
    const cut = (i, j) => i >= 0 && j >= 0 && i < cols.length - 1 && j < rows.length - 1 && hole(f, cols[i], cols[i + 1], rows[j], rows[j + 1]);
    const P = (i, j) => { // vertices on a hole's rim stay true too, so the panel reveals meet the face without slivers
      const u = cols[i], y = rows[j], edge = i === 0 || i === cols.length - 1 || j === 0 || j === rows.length - 1 || (hole && (cut(i - 1, j - 1) || cut(i, j - 1) || cut(i - 1, j) || cut(i, j)));
      const jt = joints.some((q) => Math.abs(q - y) < 1e-4);
      const d = edge ? 0 : jt ? -0.006 : amp * (0.25 + 0.75 * hash3(Math.round(u * 997) + f * 13, Math.round(y * 991), seed));
      return [cx + nx * (h + d) + tx * u, y, cz + nz * (h + d) + tz * u];
    };
    const U = (i, j) => [(cols[i] + h + f * 2 * h) * s, rows[j] * s];
    for (let i = 0; i + 1 < cols.length; i++) for (let j = 0; j + 1 < rows.length; j++) {
      if (hole && hole(f, cols[i], cols[i + 1], rows[j], rows[j + 1])) continue;
      const A = P(i, j), B = P(i + 1, j), C = P(i + 1, j + 1), D = P(i, j + 1);
      if ((i + j) % 2) { buf.tri(A, B, C, U(i, j), U(i + 1, j), U(i + 1, j + 1)); buf.tri(A, C, D, U(i, j), U(i + 1, j + 1), U(i, j + 1)); }
      else { buf.tri(A, B, D, U(i, j), U(i + 1, j), U(i, j + 1)); buf.tri(B, C, D, U(i + 1, j), U(i + 1, j + 1), U(i, j + 1)); }
    }
  }
}

// rounded "pillow" stone cap: upper hemisphere squared off to a superellipse (n = 4) footprint of half-size 1, base at y = 0, top 1
export function roundCap(seg = 20, rings = 6) {
  const g = new SphereGeometry(1, seg, rings, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < 1e-6) continue;
    const k = r / Math.pow(Math.abs(x) ** 4 + Math.abs(z) ** 4, 0.25); p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals(); return g;
}

// rough-coursed wall block (pitched faces both sides, no top/bottom): centre (cx, cz), length L along yaw's u axis, thickness t, y0..y1
export function rockBlock(buf, cx, cz, L, t, y0, y1, yaw = 0, seed = 1, amp = 0.02, s = 0.8) {
  const c = Math.cos(yaw), si = Math.sin(yaw), W = (u, y, v) => [cx + u * c + v * si, y, cz - u * si + v * c];
  const u = L / 2, v = t / 2, ym = (y0 + y1) / 2;
  for (const sd of [1, -1]) {
    const b = amp * (0.4 + 0.6 * hash3(cx * 7.3, cz * 3.1 + sd, seed)), um = (hash3(cx, seed, sd) - 0.5) * L * 0.3;
    const A = W(-u, y0, sd * v), Bq = W(u, y0, sd * v), C = W(u, y1, sd * v), D = W(-u, y1, sd * v), M = W(um, ym, sd * (v + b));
    const UV = (q) => [(q === A || q === D ? 0 : q === M ? (um + u) : L) * s, (q === A || q === Bq ? y0 : q === M ? ym : y1) * s];
    for (const [p, q] of [[A, Bq], [Bq, C], [C, D], [D, A]]) buf.tri(p, q, M, UV(p), UV(q), UV(M));
  }
  buf.q(W(-u, y0, v), W(-u, y0, -v), W(-u, y1, -v), W(-u, y1, v), s, s); buf.q(W(u, y0, -v), W(u, y0, v), W(u, y1, v), W(u, y1, -v), s, s);
}

// hanging chain between a=[x,z] and b=[x,z] attached at height ya, sagging `sag` at mid-span (catenary), as two crossed thin strips
export function catenary(buf, a, b, ya, sag, n = 12, w = 0.011) {
  const k = 1.6, ch = Math.cosh(k) - 1, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / L) * w, nz = ((b[0] - a[0]) / L) * w;
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = ya - sag * (1 - (Math.cosh(k * (2 * t - 1)) - 1) / ch), p = [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t];
    if (prev) {
      buf.q([prev[0], prev[1] - w, prev[2]], [p[0], p[1] - w, p[2]], [p[0], p[1] + w, p[2]], [prev[0], prev[1] + w, prev[2]], 1, 1);
      buf.q([prev[0] + nx, prev[1], prev[2] + nz], [p[0] + nx, p[1], p[2] + nz], [p[0] - nx, p[1], p[2] - nz], [prev[0] - nx, prev[1], prev[2] - nz], 1, 1);
    }
    prev = p;
  }
}

// flat diamond ring (corners E, S, W, N) between half-diagonals r0 < r1 at height y, centre (x, z); world-planar uv * s
export function diamondRing(buf, x, z, r0, r1, y, s = 1) {
  const D = (r) => [[x + r, y, z], [x, y, z + r], [x - r, y, z], [x, y, z - r]], I = D(r0), O = D(r1), U = (p) => [p[0] * s, p[2] * s];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; upTri(buf, I[i], O[i], O[j], U(I[i]), U(O[i]), U(O[j])); upTri(buf, I[i], O[j], I[j], U(I[i]), U(O[j]), U(I[j])); }
}
export { BufferGeometry };
