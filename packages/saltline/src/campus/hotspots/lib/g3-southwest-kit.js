// G3 south-west shared kit (math, cl50, lawson, armory, recitation). Lives in lib/ so import.meta.glob('hotspots/*.js') skips it.
// Geometry is merged per material into Buf buckets (one draw call each). World metres: x east, z south, y up, y=0 ground.
// Walls are emitted as solid quads around rectangular openings, with reveals (jambs/head/sill) of a given depth, glass set back in the reveal,
// optional mullion/transom bars, stone sills and lintels. Every helper is double-sided-safe (materials are DoubleSide, normals follow winding).
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, DoubleSide, RepeatWrapping, SRGBColorSpace, TextureLoader, Color } from 'three';
import { Buf, fillPoly, inPoly, shareTex } from './common.js';
import { parallaxGlassMaterial, clearArchGlassMaterial } from './glass.js';

export const parallaxGlass = (opts = {}) => parallaxGlassMaterial({ ...opts, params: { side: DoubleSide, ...(opts.params || {}) } });
export const clearGlass = (opts = {}) => clearArchGlassMaterial(opts);

export const BASE = (import.meta.env?.BASE_URL ?? '/') + 'campus/';
const loader = new TextureLoader();
export function T(url, srgb = true) {
  const t = shareTex(`g3|${url}`, () => loader.load(BASE + url)); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = SRGBColorSpace; return t;
}
// PBR material from a set prefix (hifi/<id>/<name>-col|nrm|rgh.jpg)
export function pbr(prefix, o = {}) {
  const m = new MeshStandardMaterial({ side: DoubleSide, map: T(prefix + '-col.jpg'), normalMap: o.noNormal ? null : T(prefix + '-nrm.jpg', false), roughnessMap: o.noRough ? null : T(prefix + '-rgh.jpg', false), roughness: o.roughness ?? 1, metalness: o.metalness ?? 0, color: new Color(o.color ?? 0xffffff) });
  if (m.normalMap) m.normalScale.set(o.ns ?? 0.8, o.ns ?? 0.8);
  return m;
}
export const flat = (color, o = {}) => new MeshStandardMaterial({ side: DoubleSide, color: new Color(color), roughness: o.roughness ?? 0.85, metalness: o.metalness ?? 0, ...o.extra });
export const glassMat = (o = {}) => new MeshStandardMaterial({ side: DoubleSide, color: new Color(o.color ?? 0x2a3540), roughness: o.roughness ?? 0.12, metalness: o.metalness ?? 0.65, envMapIntensity: 1.2 });

export const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const ctex = (c, srgb = true) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = SRGBColorSpace; return t; };
export const hasDOM = typeof document !== 'undefined';

// far-LOD bay texture: wall colour with one window per tile (u: one bay, v: one storey)
export function bayTexture({ wall = '#7a4a3a', win = '#28313a', frame = '#d9d4c8', wx = [0.2, 0.8], wy = [0.25, 0.85], mull = 0, band = null, px = 128 } = {}) {
  if (!hasDOM) return null;
  const c = cv(px, px), g = c.getContext('2d');
  g.fillStyle = wall; g.fillRect(0, 0, px, px);
  if (band) { g.fillStyle = band.color; g.fillRect(0, px * (1 - band.y1), px, px * (band.y1 - band.y0)); }
  if (win) {
    const x0 = wx[0] * px, x1 = wx[1] * px, y0 = (1 - wy[1]) * px, y1 = (1 - wy[0]) * px;
    g.fillStyle = frame; g.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
    const grd = g.createLinearGradient(0, y0, 0, y1); grd.addColorStop(0, '#5b6b78'); grd.addColorStop(1, win);
    g.fillStyle = grd; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = frame; for (let k = 1; k <= mull; k++) g.fillRect(x0 + ((x1 - x0) * k) / (mull + 1) - 1, y0, 2, y1 - y0);
  }
  return ctex(c);
}

// --------------------------------------------------------------------------------------------------------------------------
// Kit: a set of named buckets sharing materials; two kits (near, far) per building.
export class Kit {
  constructor(mats) { this.M = mats; this.B = {}; }
  b(name) { if (!this.B[name]) { if (!this.M[name]) throw new Error('kit: no material ' + name); this.B[name] = new Buf(this.M[name]); } return this.B[name]; }
  group(name) {
    const g = new Group(); g.name = name; let tris = 0, draws = 0;
    for (const [k, buf] of Object.entries(this.B)) {
      if (!buf.tris) continue;
      const m = buf.mesh(); m.name = name + ':' + k;
      if (buf.mat.transparent) { m.castShadow = false; m.renderOrder = 2; }
      g.add(m); tris += buf.tris; draws++;
    }
    g.userData.tris = tris; g.userData.draws = draws; return g;
  }
  // ---- primitives ----
  // axis box (closed, 6 faces unless skip contains 'top','bottom','px','nx','pz','nz'); uv in metres * s
  box(name, x0, y0, z0, x1, y1, z1, { s = 1, skip = [] } = {}) {
    const B = this.b(name), S = new Set(skip);
    const p = (x, y, z) => [x, y, z];
    if (!S.has('pz')) B.q(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), s, s, [[x0 * s, y0 * s], [x1 * s, y0 * s], [x1 * s, y1 * s], [x0 * s, y1 * s]]);
    if (!S.has('nz')) B.q(p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0), s, s, [[-x1 * s, y0 * s], [-x0 * s, y0 * s], [-x0 * s, y1 * s], [-x1 * s, y1 * s]]);
    if (!S.has('px')) B.q(p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), s, s, [[-z1 * s, y0 * s], [-z0 * s, y0 * s], [-z0 * s, y1 * s], [-z1 * s, y1 * s]]);
    if (!S.has('nx')) B.q(p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), s, s, [[z0 * s, y0 * s], [z1 * s, y0 * s], [z1 * s, y1 * s], [z0 * s, y1 * s]]);
    if (!S.has('top')) B.q(p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0), s, s, [[x0 * s, -z1 * s], [x1 * s, -z1 * s], [x1 * s, -z0 * s], [x0 * s, -z0 * s]]);
    if (!S.has('bottom')) B.q(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), s, s);
  }
  // oriented box along segment a->b (xz), thickness t centred on the segment offset by `off` along the normal, y0..y1
  obox(name, a, b, t, y0, y1, { off = 0, s = 1 } = {}) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 1e-4) return;
    const nx = -dz / L, nz = dx / L, h0 = off - t / 2, h1 = off + t / 2;
    const P = (pt, h, y) => [pt[0] + nx * h, y, pt[1] + nz * h];
    const c = [P(a, h0, y0), P(b, h0, y0), P(b, h1, y0), P(a, h1, y0)], d = c.map((v) => [v[0], y1, v[2]]);
    const B = this.b(name), Y = y1 - y0;
    B.q(c[0], c[1], d[1], d[0], s, s, [[0, y0 * s], [L * s, y0 * s], [L * s, y1 * s], [0, y1 * s]]);
    B.q(c[2], c[3], d[3], d[2], s, s, [[0, y0 * s], [L * s, y0 * s], [L * s, y1 * s], [0, y1 * s]]);
    B.q(c[1], c[2], d[2], d[1], s, s); B.q(c[3], c[0], d[0], d[3], s, s);
    B.q(d[0], d[1], d[2], d[3], s, s, [[0, 0], [L * s, 0], [L * s, t * s], [0, t * s]]); if (Y > 0.3) B.q(c[3], c[2], c[1], c[0], s, s);
  }
  // cylinder (column) with n segments; caps optional
  cyl(name, cx, cz, r, y0, y1, n = 12, { caps = true, r1 = r } = {}) {
    const B = this.b(name);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const p = (a, rr, y) => [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr];
      const u0 = (i / n) * 2 * Math.PI * r, u1 = ((i + 1) / n) * 2 * Math.PI * r;
      B.q(p(a1, r, y0), p(a0, r, y0), p(a0, r1, y1), p(a1, r1, y1), 1, 1, [[u1, y0], [u0, y0], [u0, y1], [u1, y1]]);
      if (caps) { B.tri([cx, y1, cz], p(a1, r1, y1), p(a0, r1, y1), [0, 0], [0, 0], [0, 0]); }
    }
  }
  // vertical walls of a ring (closed polygon) from y0 to y1, uv u = running metres
  ringWalls(name, ringPts, y0, y1, s = 1) {
    const B = this.b(name); let acc = 0;
    for (let i = 0; i < ringPts.length; i++) {
      const a = ringPts[i], b = ringPts[(i + 1) % ringPts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4) continue;
      B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], s, s, [[acc * s, y0 * s], [(acc + L) * s, y0 * s], [(acc + L) * s, y1 * s], [acc * s, y1 * s]]);
      acc += L;
    }
  }
  cap(name, ringPts, y, s = 1) { fillPoly(this.b(name), ringPts, y, s); }
  prism(name, ringPts, y0, y1, { s = 1, top = name, bottom = false } = {}) { this.ringWalls(name, ringPts, y0, y1, s); if (top) this.cap(top, ringPts, y1, s); if (bottom) this.cap(name, ringPts, y0, s); }

  // ---- facade wall with openings ----
  // wall along a->b (xz), outward normal side `out` = +1 (left of a->b seen from above with z south... resolved automatically by `inside` test) .
  // o: { y0, y1, ops: [{u0,u1,v0,v1, depth, glass, frame, mull:[u fractions], tran:[v fractions], sill:{mat,h,out}, head:{mat,h,out}, recessMat}], mat, s, inside:[x,z] point inside the building }
  wall(a, b, o) {
    const { y0 = 0, y1, ops = [], mat, s = 1, su = s, sv = s } = o;
    let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz); if (L < 1e-3) return;
    let tx = dx / L, tz = dz / L, nx = -tz, nz = tx;
    if (o.inside) { const mx = (a[0] + b[0]) / 2 + nx * 0.05, mz = (a[1] + b[1]) / 2 + nz * 0.05; if (inPoly(mx, mz, o.insidePoly || [])) { nx = -nx; nz = -nz; } }
    else if (o.normal) { if (nx * o.normal[0] + nz * o.normal[1] < 0) { nx = -nx; nz = -nz; } }
    // ensure t x up == n so quads wind outward: n = (-tz, tx)
    if (Math.abs(-tz - nx) > 1e-6 || Math.abs(tx - nz) > 1e-6) { [a, b] = [b, a]; tx = -tx; tz = -tz; }
    const uoff = o.uoff || 0;
    const P = (u, v, d = 0) => [a[0] + tx * u + nx * d, v, a[1] + tz * u + nz * d];
    const W = this.b(mat);
    const quad = (B, u0, v0, u1, v1, d = 0, uvMode = 'wall') => {
      const uv = [[(u0 + uoff) * su, v0 * sv], [(u1 + uoff) * su, v0 * sv], [(u1 + uoff) * su, v1 * sv], [(u0 + uoff) * su, v1 * sv]];
      B.q(P(u0, v0, d), P(u1, v0, d), P(u1, v1, d), P(u0, v1, d), 1, 1, uvMode === 'unit' ? [[0, 0], [1, 0], [1, 1], [0, 1]] : uv);
    };
    // solid wall minus openings: band decomposition
    const os = ops.filter((p) => p.u1 > 0 && p.u0 < L && p.v1 > y0 && p.v0 < y1).map((p) => ({ ...p, u0: Math.max(0, p.u0), u1: Math.min(L, p.u1), v0: Math.max(y0, p.v0), v1: Math.min(y1, p.v1) }));
    const vs = [...new Set([y0, y1, ...os.flatMap((p) => [p.v0, p.v1])])].sort((p, q) => p - q);
    for (let i = 0; i + 1 < vs.length; i++) {
      const va = vs[i], vb = vs[i + 1]; if (vb - va < 1e-4) continue;
      const cut = os.filter((p) => p.v0 <= va + 1e-6 && p.v1 >= vb - 1e-6).map((p) => [p.u0, p.u1]).sort((p, q) => p[0] - q[0]);
      let u = 0; for (const [c0, c1] of cut) { if (c0 > u + 1e-4) quad(W, u, va, c0, vb); u = Math.max(u, c1); } if (u < L - 1e-4) quad(W, u, va, L, vb);
    }
    // openings
    for (const p of os) {
      const d = p.depth ?? 0.25, R = this.b(p.recessMat || mat);
      if (d > 0) { // reveals: jambs, head, sill (normals inward-facing via winding)
        R.q(P(p.u0, p.v0, 0), P(p.u0, p.v0, -d), P(p.u0, p.v1, -d), P(p.u0, p.v1, 0), 1, 1, [[0, p.v0 * sv], [d * su, p.v0 * sv], [d * su, p.v1 * sv], [0, p.v1 * sv]]);
        R.q(P(p.u1, p.v0, -d), P(p.u1, p.v0, 0), P(p.u1, p.v1, 0), P(p.u1, p.v1, -d), 1, 1, [[0, p.v0 * sv], [d * su, p.v0 * sv], [d * su, p.v1 * sv], [0, p.v1 * sv]]);
        R.q(P(p.u0, p.v1, 0), P(p.u0, p.v1, -d), P(p.u1, p.v1, -d), P(p.u1, p.v1, 0), 1, 1, [[p.u0 * su, 0], [p.u0 * su, d * sv], [p.u1 * su, d * sv], [p.u1 * su, 0]]);
        if (!p.noSillFace) R.q(P(p.u0, p.v0, -d), P(p.u0, p.v0, 0), P(p.u1, p.v0, 0), P(p.u1, p.v0, -d), 1, 1, [[p.u0 * su, 0], [p.u0 * su, d * sv], [p.u1 * su, d * sv], [p.u1 * su, 0]]);
      }
      if (p.glass !== null) quad(this.b(p.glass || 'glass'), p.u0, p.v0, p.u1, p.v1, -d, 'unit');
      for (const ov of p.overlay || []) quad(this.b(ov.mat), ov.u0 ?? p.u0, ov.v0, ov.u1 ?? p.u1, ov.v1, -d + (ov.d ?? 0.01));
      const fm = p.frame, fw = p.fw ?? 0.06, fd = Math.max(0.02, d - 0.04);
      if (fm) { // frame bars just in front of the glass
        const F = this.b(fm), bar = (u0, v0, u1, v1) => quad(F, u0, v0, u1, v1, -fd);
        bar(p.u0, p.v0, p.u1, p.v0 + fw); bar(p.u0, p.v1 - fw, p.u1, p.v1); bar(p.u0, p.v0, p.u0 + fw, p.v1); bar(p.u1 - fw, p.v0, p.u1, p.v1);
        for (const f of p.mull || []) { const u = p.u0 + (p.u1 - p.u0) * f; bar(u - fw / 2, p.v0, u + fw / 2, p.v1); }
        for (const f of p.tran || []) { const v = p.v0 + (p.v1 - p.v0) * f; bar(p.u0, v - fw / 2, p.u1, v + fw / 2); }
      }
      if (p.sill) { const S = p.sill, h = S.h ?? 0.12, ou = S.out ?? 0.06, ext = S.ext ?? 0.08; this.obox(S.mat, P(p.u0 - ext, 0, 0).filter((_, i) => i !== 1), P(p.u1 + ext, 0, 0).filter((_, i) => i !== 1), d + ou, p.v0 - h, p.v0, { off: (ou - d) / 2 * this._sign(a, b, nx, nz) }); }
      if (p.head) { const S = p.head, h = S.h ?? 0.3, ou = S.out ?? 0.02, ext = S.ext ?? 0.1; this.obox(S.mat, P(p.u0 - ext, 0, 0).filter((_, i) => i !== 1), P(p.u1 + ext, 0, 0).filter((_, i) => i !== 1), ou + 0.02, p.v1, p.v1 + h, { off: (ou / 2) * this._sign(a, b, nx, nz) }); }
    }
    return { P, L, n: [nx, nz], t: [tx, tz], a, b };
  }
  // obox normal for segment a->b is (-dz, dx)/L; returns +1 if that equals the wall outward normal
  _sign(a, b, nx, nz) { const dx = b[0] - a[0], dz = b[1] - a[1]; return (-dz * nx + dx * nz) >= 0 ? 1 : -1; }

  // horizontal band (cornice/belt/coping) following a ring at y0..y1 projecting `out` beyond the ring (ring outward detected by area sign)
  band(name, ringPts, y0, y1, out = 0.1, { closed = true, top = true, bottom = true, s = 1 } = {}) {
    const R = offsetRing(ringPts, out, closed), B = this.b(name);
    let acc = 0; const n = closed ? R.length : R.length - 1;
    for (let i = 0; i < n; i++) {
      const a = R[i], b = R[(i + 1) % R.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4) continue;
      B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], s, s, [[acc * s, y0 * s], [(acc + L) * s, y0 * s], [(acc + L) * s, y1 * s], [acc * s, y1 * s]]);
      const ia = ringPts[i], ib = ringPts[(i + 1) % ringPts.length];
      if (top) B.q([ia[0], y1, ia[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [ib[0], y1, ib[1]], s, s);
      if (bottom) B.q([ia[0], y0, ia[1]], [ib[0], y0, ib[1]], [b[0], y0, b[1]], [a[0], y0, a[1]], s, s);
      acc += L;
    }
  }
  // parapet wall following ring: outer face at ring, thickness t inward, coping cap
  parapet(name, ringPts, y0, y1, t = 0.3, { coping = null, copOut = 0.05, copH = 0.08 } = {}) {
    const inner = offsetRing(ringPts, -t, true);
    this.ringWalls(name, ringPts, y0, y1); this.ringWalls(name, inner, y0, y1);
    const C = coping || name, B = this.b(C);
    const o = offsetRing(ringPts, copOut, true), i2 = offsetRing(ringPts, -t - copOut, true);
    for (let i = 0; i < ringPts.length; i++) {
      const j = (i + 1) % ringPts.length, Y = y1 + (coping ? copH : 0);
      B.q([o[i][0], Y, o[i][1]], [o[j][0], Y, o[j][1]], [i2[j][0], Y, i2[j][1]], [i2[i][0], Y, i2[i][1]]);
      if (coping) { B.q([o[i][0], y1, o[i][1]], [o[j][0], y1, o[j][1]], [o[j][0], Y, o[j][1]], [o[i][0], Y, o[i][1]]); B.q([i2[i][0], y1, i2[i][1]], [i2[j][0], y1, i2[j][1]], [i2[j][0], Y, i2[j][1]], [i2[i][0], Y, i2[i][1]]); }
    }
  }
  // hip roof over an axis rectangle: eave height e, slope (rise/run), overhang oh; fascia thickness f, soffit material
  hipRect(name, x0, z0, x1, z1, e, slope, { oh = 0.6, fascia = null, fh = 0.25, soffit = null, s = 0.5, ridgeMax = Infinity } = {}) {
    x0 -= oh; z0 -= oh; x1 += oh; z1 += oh;
    const w = x1 - x0, d = z1 - z0, half = Math.min(w, d) / 2, rise = Math.min(half * slope, ridgeMax - e), run = rise / slope;
    const B = this.b(name), Y = e + rise;
    const a = [x0, e, z0], b = [x1, e, z0], c = [x1, e, z1], dd = [x0, e, z1];
    const ia = [x0 + run, Y, z0 + run], ib = [x1 - run, Y, z0 + run], ic = [x1 - run, Y, z1 - run], id = [x0 + run, Y, z1 - run];
    const sl = Math.hypot(run, rise);
    // uv: along eave (u) and up-slope (v) in metres
    const face = (p0, p1, q1, q0, L) => B.q(p0, p1, q1, q0, 1, 1, [[0, 0], [L * s, 0], [(L - run) * s, sl * s], [run * s, sl * s]]);
    face(b, a, ia, ib, w); face(c, b, ib, ic, d); face(dd, c, ic, id, w); face(a, dd, id, ia, d);
    if (rise < half * slope - 1e-3) this.cap(name, [[ia[0], ia[2]], [ib[0], ib[2]], [ic[0], ic[2]], [id[0], id[2]]], Y, s);
    if (fascia) this.band(fascia, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], e - fh, e, 0.0, { top: false, bottom: false });
    if (soffit) this.cap(soffit, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], e - fh, 1);
    return { Y };
  }
  // gable roof over an axis rectangle with ridge along axis 'x' or 'z'
  gableRect(name, x0, z0, x1, z1, e, ridgeY, axis = 'z', { oh = 0.5, gableMat = null, s = 0.5 } = {}) {
    const B = this.b(name);
    if (axis === 'z') {
      const xm = (x0 + x1) / 2, X0 = x0 - oh, X1 = x1 + oh, Z0 = z0 - oh, Z1 = z1 + oh, k = (ridgeY - e) / ((x1 - x0) / 2), eo = e - k * oh;
      const sl = Math.hypot(xm - X0, ridgeY - eo), L = Z1 - Z0;
      B.q([X0, eo, Z1], [X0, eo, Z0], [xm, ridgeY, Z0], [xm, ridgeY, Z1], 1, 1, [[0, 0], [L * s, 0], [L * s, sl * s], [0, sl * s]]);
      B.q([X1, eo, Z0], [X1, eo, Z1], [xm, ridgeY, Z1], [xm, ridgeY, Z0], 1, 1, [[0, 0], [L * s, 0], [L * s, sl * s], [0, sl * s]]);
      if (gableMat) { const G = this.b(gableMat); for (const z of [z0, z1]) G.tri([x0, e, z], [x1, e, z], [xm, ridgeY, z], [x0, e], [x1, e], [xm, ridgeY]); }
    } else {
      const zm = (z0 + z1) / 2, X0 = x0 - oh, X1 = x1 + oh, Z0 = z0 - oh, Z1 = z1 + oh, k = (ridgeY - e) / ((z1 - z0) / 2), eo = e - k * oh;
      const sl = Math.hypot(zm - Z0, ridgeY - eo), L = X1 - X0;
      B.q([X0, eo, Z0], [X1, eo, Z0], [X1, ridgeY, zm], [X0, ridgeY, zm], 1, 1, [[0, 0], [L * s, 0], [L * s, sl * s], [0, sl * s]]);
      B.q([X1, eo, Z1], [X0, eo, Z1], [X0, ridgeY, zm], [X1, ridgeY, zm], 1, 1, [[0, 0], [L * s, 0], [L * s, sl * s], [0, sl * s]]);
      if (gableMat) { const G = this.b(gableMat); for (const x of [x0, x1]) G.tri([x, e, z0], [x, e, z1], [x, ridgeY, zm], [-z0, e], [-z1, e], [-zm, ridgeY]); }
    }
  }
  // hip skirt over any convex-ish ring: outer ring (offset by overhang) at eave e, inner ring offset by -run at e+rise, inner capped flat
  hipRing(name, ringPts, e, run, rise, { oh = 0.5, s = 0.5, capMat = name, fascia = null, fh = 0.2, soffit = null } = {}) {
    const o = offsetRing(ringPts, oh, true), i = offsetRing(ringPts, -run, true), B = this.b(name), sl = Math.hypot(run + oh, rise);
    const eo = e - (rise / run) * oh;
    for (let k = 0; k < o.length; k++) {
      const j = (k + 1) % o.length, L = Math.hypot(o[j][0] - o[k][0], o[j][1] - o[k][1]);
      B.q([o[k][0], eo, o[k][1]], [o[j][0], eo, o[j][1]], [i[j][0], e + rise, i[j][1]], [i[k][0], e + rise, i[k][1]], 1, 1, [[0, 0], [L * s, 0], [L * s, sl * s], [0, sl * s]]);
    }
    if (capMat) this.cap(capMat, i, e + rise, s);
    if (fascia) this.band(fascia, o, eo - fh, eo, 0, { top: false, bottom: false });
    if (soffit) { const S = this.b(soffit); for (let k = 0; k < o.length; k++) { const j = (k + 1) % o.length; S.q([ringPts[k][0], eo - fh, ringPts[k][1]], [ringPts[j][0], eo - fh, ringPts[j][1]], [o[j][0], eo - fh, o[j][1]], [o[k][0], eo - fh, o[k][1]]); } }
    return { inner: i, outer: o, top: e + rise };
  }
  // stairs: n steps rising along direction (dir = [dx,dz] unit) from start line centre c, width w, riser h, tread t
  steps(name, c, dir, w, n, h = 0.16, t = 0.32) {
    const px = -dir[1], pz = dir[0];
    // stacked boxes from outermost (lowest) inward; c = centre of the bottom step's outer edge, dir points towards the building
    for (let i = 0; i < n; i++) {
      const mid = ((i + n) * t) / 2, th = (n - i) * t, y1 = (i + 1) * h; // i=0 is the bottom (outermost, longest) step
      const cx = c[0] + dir[0] * mid, cz = c[1] + dir[1] * mid;
      const a = [cx - px * w / 2, cz - pz * w / 2], b = [cx + px * w / 2, cz + pz * w / 2];
      this.obox(name, a, b, th, 0, y1, { off: 0 });
    }
  }
}
// edges of a ring with outward normals: [{a, b, n:[nx,nz], L, i}]
export function edges(ringPts) {
  const n = ringPts.length; let A = 0; for (let i = 0; i < n; i++) { const [x0, z0] = ringPts[i], [x1, z1] = ringPts[(i + 1) % n]; A += x0 * z1 - x1 * z0; }
  const sg = A > 0 ? 1 : -1, out = [];
  for (let i = 0; i < n; i++) { const a = ringPts[i], b = ringPts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 1e-3) continue; out.push({ a, b, L, i, n: [(dz / L) * sg, (-dx / L) * sg] }); }
  return out;
}

// edges oriented the way Kit.wall() expects (so it never swaps a/b internally): op u-coordinates then run from e.a
export function wallEdges(ring) {
  return edges(ring).map((e) => { const tx = (e.b[0] - e.a[0]) / e.L, tz = (e.b[1] - e.a[1]) / e.L; return tx * e.n[1] - tz * e.n[0] < 0 ? { ...e, a: e.b, b: e.a } : e; });
}

// arched head for a rectangular opening cut by Kit.wall(): fills the spandrels between the arc and the flat head (vs + rise) with wall
// material at the face plane, adds the intrados reveal, and an optional stone arch ring (width tw, proud by tout) with a keystone.
// W = return value of wall(); u0..u1 = opening; vs = springing height; rise <= half width (semicircle when rise = w/2).
export function archHead(K, W, { u0, u1, vs, rise, mat, trim = null, tw = 0.22, tout = 0.04, key = 0, depth = 0.2, su = 1, sv = 1, n = 12 }) {
  const w = u1 - u0, uc = (u0 + u1) / 2, h = Math.min(rise, w / 2), R = (w * w / 4 + h * h) / (2 * h), vc = vs + h - R, vTop = vs + h, P = W.P;
  const a0 = Math.asin(Math.min(1, w / 2 / R)), pts = [];
  for (let i = 0; i <= n; i++) { const a = -a0 + (2 * a0 * i) / n; pts.push([uc + R * Math.sin(a), vc + R * Math.cos(a)]); }
  const B = K.b(mat), uv = (u, v) => [u * su, v * sv];
  for (let i = 0; i < n; i++) {
    const [ua, va] = pts[i], [ub, vb] = pts[i + 1];
    B.q(P(ua, va, 0), P(ub, vb, 0), P(ub, vTop, 0), P(ua, vTop, 0), 1, 1, [uv(ua, va), uv(ub, vb), uv(ub, vTop), uv(ua, vTop)]);
    if (depth > 0) B.q(P(ub, vb, 0), P(ua, va, 0), P(ua, va, -depth), P(ub, vb, -depth));
  }
  if (trim) {
    const T = K.b(trim), o = (u, v) => { const dx = u - uc, dy = v - vc, l = Math.hypot(dx, dy) || 1; return [uc + (dx / l) * (R + tw), vc + (dy / l) * (R + tw)]; };
    for (let i = 0; i < n; i++) {
      const [ua, va] = pts[i], [ub, vb] = pts[i + 1], [uA, vA] = o(ua, va), [uB, vB] = o(ub, vb);
      T.q(P(ua, va, tout), P(ub, vb, tout), P(uB, vB, tout), P(uA, vA, tout)); T.q(P(uA, vA, 0), P(uB, vB, 0), P(uB, vB, tout), P(uA, vA, tout));
      T.q(P(ub, vb, 0), P(ua, va, 0), P(ua, va, tout), P(ub, vb, tout));
    }
    if (key) { const kt = tout + 0.04; T.q(P(uc - key / 2, vTop - 0.08, kt), P(uc + key / 2, vTop - 0.08, kt), P(uc + key * 0.65, vTop + tw + 0.12, kt), P(uc - key * 0.65, vTop + tw + 0.12, kt)); }
  }
  return { R, vc, vTop };
}

// vertical planar face in the plane z = zf facing nz (+1/-1): between outline xl(y)..xr(y), minus an optional hole hole(y) -> [xa, xb] | null.
// ys = sorted y breakpoints (include outline kinks and fine steps through any arched hole); uv in metres * (su, sv).
export function faceZ(K, mat, zf, nz, ys, xl, xr, hole = () => null, su = 1, sv = 1) {
  const B = K.b(mat), P = (x, y) => [x, y, zf], uv = (x, y) => [x * su * nz, y * sv];
  const q = (xa0, xb0, ya, xa1, xb1, yb) => {
    if (Math.max(xb0 - xa0, xb1 - xa1) < 1e-4) return;
    if (nz > 0) B.q(P(xa0, ya), P(xb0, ya), P(xb1, yb), P(xa1, yb), 1, 1, [uv(xa0, ya), uv(xb0, ya), uv(xb1, yb), uv(xa1, yb)]);
    else B.q(P(xb0, ya), P(xa0, ya), P(xa1, yb), P(xb1, yb), 1, 1, [uv(xb0, ya), uv(xa0, ya), uv(xa1, yb), uv(xb1, yb)]);
  };
  for (let i = 0; i + 1 < ys.length; i++) {
    const ya = ys[i], yb = ys[i + 1]; if (yb - ya < 1e-5) continue;
    const h = hole((ya + yb) / 2);
    if (!h) { q(xl(ya), xr(ya), ya, xl(yb), xr(yb), yb); continue; }
    const mid = (h[0] + h[1]) / 2, ha = hole(ya) || [mid, mid], hb = hole(yb) || [mid, mid];
    q(xl(ya), ha[0], ya, xl(yb), hb[0], yb); q(ha[1], xr(ya), ya, hb[1], xr(yb), yb);
  }
}

// bar of vertical thickness th hanging below the sloped line a-b ([x, y] points) and spanning z0..z1 (gable copings, rakes)
export function slantBar(K, mat, z0, z1, a, b, th) {
  const B = K.b(mat), A0 = [a[0], a[1] - th], B0 = [b[0], b[1] - th], P = (p, z) => [p[0], p[1], z];
  B.q(P(a, z1), P(b, z1), P(b, z0), P(a, z0)); B.q(P(A0, z0), P(B0, z0), P(B0, z1), P(A0, z1));
  B.q(P(A0, z1), P(B0, z1), P(b, z1), P(a, z1)); B.q(P(B0, z0), P(A0, z0), P(a, z0), P(b, z0));
  B.q(P(a, z0), P(a, z1), P(A0, z1), P(A0, z0)); B.q(P(b, z1), P(b, z0), P(B0, z0), P(B0, z1));
}

// offset a polygon ring by d (positive = outward). Works on simple polygons via miter joins; open polylines when closed=false (normal = left of travel... uses area sign of the whole ring)
export function offsetRing(pts, d, closed = true) {
  const n = pts.length; let A = 0; for (let i = 0; i < n; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % n]; A += x0 * z1 - x1 * z0; }
  const sg = A > 0 ? 1 : -1; // A>0: in x-right z-down screen, clockwise visually...; outward normal of edge (dx,dz) is sg*(dz,-dx)... computed below
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], pr = pts[(i - 1 + n) % n], nx = pts[(i + 1) % n];
    const e0 = norm([p[0] - pr[0], p[1] - pr[1]]), e1 = norm([nx[0] - p[0], nx[1] - p[1]]);
    const n0 = [-e0[1] * sg * -1, e0[0] * sg * -1], n1 = [-e1[1] * sg * -1, e1[0] * sg * -1];
    if (!closed && i === 0) { out.push([p[0] + n1[0] * d, p[1] + n1[1] * d]); continue; }
    if (!closed && i === n - 1) { out.push([p[0] + n0[0] * d, p[1] + n0[1] * d]); continue; }
    const m = norm([n0[0] + n1[0], n0[1] + n1[1]]), cos = m[0] * n1[0] + m[1] * n1[1], k = d / Math.max(0.25, cos);
    out.push([p[0] + m[0] * k, p[1] + m[1] * k]);
  }
  return out;
}
const norm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

// near/far LOD wrapper: returns root group; near shown within FAR m of `c` (xz) of the render camera; `?far=1` forces far.
export function lodRoot(id, near, far, c, FAR = 250, always = null) {
  const root = new Group(); root.name = id;
  const force = typeof location !== 'undefined' && /[?&]far=1/.test(location.search || '');
  root.add(near, far); if (always) root.add(always);
  near.visible = !force; far.visible = force;
  // only the main (perspective) camera drives the swap; shadow cameras are orthographic and must not flip it
  const check = (camera) => { if (force || !camera.isPerspectiveCamera) return; const d = Math.hypot(camera.position.x - c[0], camera.position.z - c[1]); const isFar = d > FAR + (far.visible ? -15 : 0); near.visible = !isFar; far.visible = isFar; };
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false; pump.name = id + ':lod';
  pump.position.set(c[0], 0, c[1]); pump.onBeforeRender = (r, sc, camera) => check(camera); root.add(pump);
  root.userData.lodCheck = check;
  return { root, check };
}
export { Buf, fillPoly, inPoly };

// Radial fanlight muntins inside an arched window opening cut by Kit.wall() (matches archHead geometry)
export function fanMuntins(K, W, { u0, u1, vs, rise, d = -0.18, mat = 'frame', fw = 0.036, rays = 4 }) {
  const w = u1 - u0, uc = (u0 + u1) / 2, h = Math.min(rise, w / 2), R = (w * w / 4 + h * h) / (2 * h), vc = vs + h - R;
  const a0 = Math.asin(Math.min(1, w / 2 / R)), B = K.b(mat), P = W.P;
  // horizontal springing transom bar
  const barSeg = (ua, va, ub, vb) => {
    const du = ub - ua, dv = vb - va, L = Math.hypot(du, dv); if (L < 1e-4) return;
    const pu = (-dv / L) * (fw / 2), pv = (du / L) * (fw / 2);
    const q0 = P(ua + pu, va + pv, d), q1 = P(ub + pu, vb + pv, d), q2 = P(ub - pu, vb - pv, d), q3 = P(ua - pu, va - pv, d);
    B.q(q0, q1, q2, q3);
  };
  barSeg(u0, vs, u1, vs);
  // radial spokes from (uc, vs) to the arch rim
  for (let i = 1; i < rays; i++) {
    const a = -a0 + (2 * a0 * i) / rays;
    barSeg(uc, vs, uc + R * Math.sin(a), vc + R * Math.cos(a));
  }
  // inner concentric semicircular muntin ring
  const rIn = h * 0.48, n = 8;
  for (let i = 0; i < n; i++) {
    const t0 = (Math.PI * i) / n, t1 = (Math.PI * (i + 1)) / n;
    barSeg(uc - Math.cos(t0) * rIn, vs + Math.sin(t0) * rIn, uc - Math.cos(t1) * rIn, vs + Math.sin(t1) * rIn);
  }
}

// Organic multi-lobe low deciduous/evergreen shrub cluster (replaces identical geometric cones)
export function shrubCluster(K, mat, cx, cz, y0, rx = 0.65, h = 0.72, seed = 1) {
  let s = (Math.round(seed * 9973) ^ 0x5f3759df) >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const lobes = 4;
  for (let i = 0; i < lobes; i++) {
    const ang = (i / lobes) * Math.PI * 2 + rnd() * 0.8;
    const dist = i === 0 ? 0 : rx * (0.28 + rnd() * 0.34);
    const rr = rx * (i === 0 ? 0.72 : 0.45 + rnd() * 0.28);
    const hh = h * (i === 0 ? 0.92 + rnd() * 0.16 : 0.55 + rnd() * 0.38);
    const ox = cx + Math.cos(ang) * dist, oz = cz + Math.sin(ang) * dist;
    K.cyl(mat, ox, oz, rr, y0, y0 + hh * 0.62, 7, { caps: false, r1: rr * 0.92 });
    K.cyl(mat, ox, oz, rr * 0.92, y0 + hh * 0.62, y0 + hh, 7, { caps: true, r1: rr * 0.32 });
  }
}

// Clean uppercase vector stroke font (unit box [0..1] x [0..1]) for raised 3D architectural signage
const GLYPHS = {
  A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.22, 0.36, 0.78, 0.36]],
  B: [[0, 0, 0, 1], [0, 1, 0.72, 1], [0.72, 1, 0.92, 0.82], [0.92, 0.82, 0.92, 0.65], [0.92, 0.65, 0.7, 0.52], [0, 0.52, 0.75, 0.52], [0.75, 0.52, 0.96, 0.38], [0.96, 0.38, 0.96, 0.16], [0.96, 0.16, 0.72, 0], [0.72, 0, 0, 0]],
  C: [[1, 0.84, 0.72, 1], [0.72, 1, 0.28, 1], [0.28, 1, 0, 0.76], [0, 0.76, 0, 0.24], [0, 0.24, 0.28, 0], [0.28, 0, 0.72, 0], [0.72, 0, 1, 0.16]],
  D: [[0, 0, 0, 1], [0, 1, 0.62, 1], [0.62, 1, 0.98, 0.72], [0.98, 0.72, 0.98, 0.28], [0.98, 0.28, 0.62, 0], [0.62, 0, 0, 0]],
  E: [[0, 0, 0, 1], [0, 1, 0.92, 1], [0, 0.52, 0.78, 0.52], [0, 0, 0.95, 0]],
  F: [[0, 0, 0, 1], [0, 1, 0.92, 1], [0, 0.52, 0.75, 0.52]],
  G: [[1, 0.84, 0.72, 1], [0.72, 1, 0.28, 1], [0.28, 1, 0, 0.76], [0, 0.76, 0, 0.24], [0, 0.24, 0.28, 0], [0.28, 0, 0.76, 0], [0.76, 0, 1, 0.2], [1, 0.2, 1, 0.48], [1, 0.48, 0.55, 0.48]],
  H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.52, 1, 0.52]],
  I: [[0.5, 0, 0.5, 1], [0.18, 1, 0.82, 1], [0.18, 0, 0.82, 0]],
  L: [[0, 1, 0, 0], [0, 0, 0.92, 0]],
  M: [[0, 0, 0, 1], [0, 1, 0.5, 0.32], [0.5, 0.32, 1, 1], [1, 1, 1, 0]],
  N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]],
  O: [[0.28, 1, 0.72, 1], [0.72, 1, 1, 0.76], [1, 0.76, 1, 0.24], [1, 0.24, 0.72, 0], [0.72, 0, 0.28, 0], [0.28, 0, 0, 0.24], [0, 0.24, 0, 0.76], [0, 0.76, 0.28, 1]],
  P: [[0, 0, 0, 1], [0, 1, 0.74, 1], [0.74, 1, 0.98, 0.8], [0.98, 0.8, 0.98, 0.62], [0.98, 0.62, 0.74, 0.46], [0.74, 0.46, 0, 0.46]],
  R: [[0, 0, 0, 1], [0, 1, 0.72, 1], [0.72, 1, 0.96, 0.8], [0.96, 0.8, 0.96, 0.62], [0.96, 0.62, 0.72, 0.48], [0.72, 0.48, 0, 0.48], [0.56, 0.48, 1, 0]],
  S: [[0.96, 0.84, 0.72, 1], [0.72, 1, 0.26, 1], [0.26, 1, 0.04, 0.82], [0.04, 0.82, 0.04, 0.64], [0.04, 0.64, 0.94, 0.4], [0.94, 0.4, 0.96, 0.18], [0.96, 0.18, 0.72, 0], [0.72, 0, 0.24, 0], [0.24, 0, 0.02, 0.18]],
  T: [[0, 1, 1, 1], [0.5, 0, 0.5, 1]],
  U: [[0, 1, 0, 0.26], [0, 0.26, 0.26, 0], [0.26, 0, 0.74, 0], [0.74, 0, 1, 0.26], [1, 0.26, 1, 1]],
  V: [[0, 1, 0.5, 0], [0.5, 0, 1, 1]],
  W: [[0, 1, 0.22, 0], [0.22, 0, 0.5, 0.68], [0.5, 0.68, 0.78, 0], [0.78, 0, 1, 1]],
};

// Extruded 3D brushed-metal capital letters placed along an arbitrary horizontal curve `place(s) -> { p:[x,y,z], t:[tx,tz], n:[nx,nz] }`.
export function strokeText3D(K, mat, text, place, { h = 0.28, w = 0.19, gap = 0.075, space = 0.22, thick = 0.038, depth = 0.055 } = {}) {
  const B = K.b(mat), chars = [...text.toUpperCase()];
  const widths = chars.map((ch) => (ch === ' ' ? space : ch === 'I' ? w * 0.55 : ch === 'M' || ch === 'W' ? w * 1.18 : w));
  const total = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, chars.length - 1);
  let cur = -total / 2;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i], cw = widths[i], segs = GLYPHS[ch];
    if (segs) {
      const mid = cur + cw / 2, { p, t, n } = place(mid);
      const P3 = (lu, lv, ld) => [p[0] + t[0] * lu + n[0] * ld, p[1] + lv, p[2] + t[1] * lu + n[1] * ld];
      for (const [x0, y0, x1, y1] of segs) {
        const u0 = (x0 - 0.5) * cw, v0 = (y0 - 0.5) * h, u1 = (x1 - 0.5) * cw, v1 = (y1 - 0.5) * h;
        const du = u1 - u0, dv = v1 - v0, L = Math.hypot(du, dv); if (L < 1e-4) continue;
        const eu = (du / L) * (thick * 0.45), ev = (dv / L) * (thick * 0.45);
        const pu = (-dv / L) * (thick / 2), pv = (du / L) * (thick / 2);
        const a0 = u0 - eu, b0 = v0 - ev, a1 = u1 + eu, b1 = v1 + ev;
        const f0 = P3(a0 + pu, b0 + pv, depth), f1 = P3(a1 + pu, b1 + pv, depth), f2 = P3(a1 - pu, b1 - pv, depth), f3 = P3(a0 - pu, b0 - pv, depth);
        const k0 = P3(a0 + pu, b0 + pv, 0), k1 = P3(a1 + pu, b1 + pv, 0), k2 = P3(a1 - pu, b1 - pv, 0), k3 = P3(a0 - pu, b0 - pv, 0);
        B.q(f0, f1, f2, f3); // front face
        B.q(k0, k1, f1, f0); B.q(k1, k2, f2, f1); B.q(k2, k3, f3, f2); B.q(k3, k0, f0, f3); // extruded sides
      }
    }
    cur += cw + gap;
  }
}
