// Shared kit for stewart.js and hicks.js (team g2-southeast). Lives in lib/ so the hotspot glob does not pick it up.
// Merged-geometry "kits" (one Buf per material key), wall frames with openings, hip skirts / hipped roofs, props, and the
// near/far LOD pump (same idea as union.js: a 1 cm invisible mesh whose onBeforeRender swaps near/far by camera distance).
import { BoxGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
import { Buf, fillPoly } from './common.js';
import { offset } from '../../facades.js';
import { canWait } from '../../hifi/texture-hold.js';

const loader = new TextureLoader();
// spec: { key: { map?: 'file.jpg', color, rough, metal, emissive, ei, name } }  -> materials (map falls back to colour on load error)
export function mats(dir, spec) {
  const base = (import.meta.env?.BASE_URL ?? '/') + 'campus/hifi/' + dir + '/';
  const M = {};
  for (const [k, o] of Object.entries(spec)) {
    const m = new MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: o.rough ?? 0.9, metalness: o.metal ?? 0, side: DoubleSide });
    if (o.emissive) { m.emissive = new Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
    if (o.opacity != null) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; }
    if (o.map) {
      const t = loader.load(base + o.map, undefined, undefined, canWait(() => { m.map = null; m.color.set(o.fb ?? 0x888888); m.needsUpdate = true; }));
      t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; m.map = t;
    }
    m.name = o.name ?? k; M[k] = m;
  }
  return M;
}

// ring helpers. My wall convention: walking a->b, the outward normal is (-dz, dx); a ring in that order has negative shoelace area.
export const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
export const orient = (r) => (area(r) > 0 ? r.slice().reverse() : r.slice());
export const off = (r, d) => offset(r.slice().reverse(), d).reverse(); // outward-positive offset of an oriented ring
export const frame = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return { ax: a[0], az: a[1], dx: dx / L, dz: dz / L, nx: -dz / L, nz: dx / L, L }; };
export const P = (W, u, y, w = 0) => [W.ax + W.dx * u + W.nx * w, y, W.az + W.dz * u + W.nz * w];

export class Kit {
  constructor(M, S) { this.M = M; this.S = S; this.B = new Map(); }
  b(k) { let b = this.B.get(k); if (!b) { b = new Buf(this.M[k]); b.s = this.S[k] ?? 0.5; this.B.set(k, b); } return b; }
  get tris() { let n = 0; for (const b of this.B.values()) n += b.tris; return n; }
  quad(k, a, b, c, d, uvs) { this.b(k).q(a, b, c, d, 1, 1, uvs || this.puv(k, [a, b, c, d])); }
  tri(k, a, b, c) { const B = this.b(k), u = this.puv(k, [a, b, c]); B.tri(a, b, c, u[0], u[1], u[2]); }
  // planar uv: choose the projection by the dominant normal axis, world metres * s
  puv(k, v) {
    const s = this.S[k] ?? 0.5, a = v[0], b = v[1], c = v[2];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const nx = Math.abs(uy * wz - uz * wy), ny = Math.abs(uz * wx - ux * wz), nz = Math.abs(ux * wy - uy * wx);
    if (ny >= nx && ny >= nz) return v.map((p) => [p[0] * s, p[2] * s]);
    if (nx >= nz) return v.map((p) => [p[2] * s, p[1] * s]);
    return v.map((p) => [p[0] * s, p[1] * s]);
  }
  // wall-frame quad (u along, y up, w outward offset), uv = (u, y) metres
  wq(k, W, u0, u1, y0, y1, w = 0) {
    if (u1 - u0 < 1e-3 || y1 - y0 < 1e-3) return;
    const s = this.S[k] ?? 0.5, uo = W.uo ?? 0;
    this.b(k).q(P(W, u0, y0, w), P(W, u1, y0, w), P(W, u1, y1, w), P(W, u0, y1, w), 1, 1, [[(u0 + uo) * s, y0 * s], [(u1 + uo) * s, y0 * s], [(u1 + uo) * s, y1 * s], [(u0 + uo) * s, y1 * s]]);
  }
  // box in a wall frame: u0..u1, y0..y1, w0..w1 (w outward). skip: set of 'b','t','in' faces to omit
  wbox(k, W, u0, u1, y0, y1, w0, w1, skip = '') {
    const c = (u, y, w) => P(W, u, y, w);
    const q = (a, b, cc, d) => this.quad(k, a, b, cc, d);
    q(c(u0, y0, w1), c(u1, y0, w1), c(u1, y1, w1), c(u0, y1, w1)); // front
    if (!skip.includes('in')) q(c(u1, y0, w0), c(u0, y0, w0), c(u0, y1, w0), c(u1, y1, w0));
    q(c(u0, y0, w0), c(u0, y0, w1), c(u0, y1, w1), c(u0, y1, w0));
    q(c(u1, y0, w1), c(u1, y0, w0), c(u1, y1, w0), c(u1, y1, w1));
    if (!skip.includes('t')) q(c(u0, y1, w1), c(u1, y1, w1), c(u1, y1, w0), c(u0, y1, w0));
    if (!skip.includes('b')) q(c(u0, y0, w0), c(u1, y0, w0), c(u1, y0, w1), c(u0, y0, w1));
  }
  box(k, x0, y0, z0, x1, y1, z1, skip = '') { this.wbox(k, frame([x0, z1], [x1, z1]), 0, x1 - x0, y0, y1, -(z1 - z0), 0, skip); }
  // open-fronted "room" behind a glazed opening (back, sides, floor, ceiling; w0 = back < w1 = glass plane) so see-through glass reads as glass
  room(k, W, u0, u1, y0, y1, w0, w1, fk = k) {
    const c = (u, y, w) => P(W, u, y, w), q = (kk, a, b, cc, d) => this.quad(kk, a, b, cc, d);
    q(k, c(u0, y0, w0), c(u1, y0, w0), c(u1, y1, w0), c(u0, y1, w0));
    q(k, c(u0, y0, w1), c(u0, y0, w0), c(u0, y1, w0), c(u0, y1, w1)); q(k, c(u1, y0, w0), c(u1, y0, w1), c(u1, y1, w1), c(u1, y1, w0));
    q(fk, c(u0, y0, w1), c(u1, y0, w1), c(u1, y0, w0), c(u0, y0, w0)); q(k, c(u0, y1, w0), c(u1, y1, w0), c(u1, y1, w1), c(u0, y1, w1));
  }
  // wall from y0..y1 along frame W with rectangular holes [{u0,u1,y0,y1}] (and a reveal of depth dep, glass at the back)
  fac(k, W, y0, y1, holes = [], o = {}) {
    const ys = [...new Set([y0, y1, ...holes.flatMap((h) => [h.y0, h.y1])])].filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b);
    const u0 = o.u0 ?? 0, u1 = o.u1 ?? W.L;
    for (let i = 0; i + 1 < ys.length; i++) {
      const ya = ys[i], yb = ys[i + 1], hs = holes.filter((h) => h.y0 <= ya + 1e-4 && h.y1 >= yb - 1e-4).sort((a, b) => a.u0 - b.u0);
      let u = u0;
      for (const h of hs) { this.wq(k, W, u, h.u0, ya, yb); u = Math.max(u, h.u1); }
      this.wq(k, W, u, u1, ya, yb);
    }
    for (const h of holes) {
      const d = h.dep ?? o.dep ?? 0.25, rk = h.rev ?? o.rev ?? k;
      if (d > 0) {
        this.quad(rk, P(W, h.u0, h.y0, 0), P(W, h.u0, h.y0, -d), P(W, h.u0, h.y1, -d), P(W, h.u0, h.y1, 0));
        this.quad(rk, P(W, h.u1, h.y0, -d), P(W, h.u1, h.y0, 0), P(W, h.u1, h.y1, 0), P(W, h.u1, h.y1, -d));
        this.quad(rk, P(W, h.u0, h.y1, 0), P(W, h.u0, h.y1, -d), P(W, h.u1, h.y1, -d), P(W, h.u1, h.y1, 0));
        this.quad(h.sillk ?? rk, P(W, h.u0, h.y0, -d), P(W, h.u0, h.y0, 0), P(W, h.u1, h.y0, 0), P(W, h.u1, h.y0, -d));
      }
      if (h.glass !== false) this.wq(h.gk ?? o.gk ?? 'glass', W, h.u0, h.u1, h.y0, h.y1, -d);
      if (h.mull) { // mullion grid on the glass: [cols, rows]
        const [nc, nr] = h.mull, mk = h.mk ?? o.mk ?? 'frame', t = h.mt ?? 0.06;
        for (let c = 1; c < nc; c++) { const u = h.u0 + ((h.u1 - h.u0) * c) / nc; this.wbox(mk, W, u - t, u + t, h.y0, h.y1, -d, -d + 0.06, 'in'); }
        for (let r = 1; r < nr; r++) { const y = h.y0 + ((h.y1 - h.y0) * r) / nr; this.wbox(mk, W, h.u0, h.u1, y - t, y + t, -d, -d + 0.06, 'in'); }
      }
      if (h.frame) { // stone surround proud of the wall: width fw, projection fp
        const fk = h.fk ?? o.fk ?? 'stone', fw = h.fw ?? 0.15, fp = h.fp ?? 0.06;
        this.wbox(fk, W, h.u0 - fw, h.u0, h.y0 - fw, h.y1 + fw, 0, fp, 'in');
        this.wbox(fk, W, h.u1, h.u1 + fw, h.y0 - fw, h.y1 + fw, 0, fp, 'in');
        this.wbox(fk, W, h.u0, h.u1, h.y1, h.y1 + fw, 0, fp, 'in');
        this.wbox(fk, W, h.u0 - fw - 0.05, h.u1 + fw + 0.05, h.y0 - fw, h.y0, 0, fp + 0.05, 'in');
      }
    }
  }
  // horizontal band round an oriented ring (belt course / coping): from y0..y1, projecting `out` beyond the wall
  band(k, r, y0, y1, out, top = true, bottom = true) {
    const o = off(r, out), n = r.length;
    for (let i = 0; i < n; i++) {
      const a = o[i], b = o[(i + 1) % n], W = frame(a, b);
      this.wq(k, W, 0, W.L, y0, y1);
      if (top) this.quad(k, [r[i][0], y1, r[i][1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [r[(i + 1) % n][0], y1, r[(i + 1) % n][1]]);
      if (bottom && out > 0) this.quad(k, [r[i][0], y0, r[i][1]], [r[(i + 1) % n][0], y0, r[(i + 1) % n][1]], [b[0], y0, b[1]], [a[0], y0, a[1]]);
    }
  }
  // plain walls round a ring, y0..y1 (one quad per edge), optional per-edge callback for openings instead
  walls(k, r, y0, y1, fn) {
    for (let i = 0; i < r.length; i++) { const W = frame(r[i], r[(i + 1) % r.length]); if (!fn || fn(W, i) !== false) this.wq(k, W, 0, W.L, y0, y1); }
  }
  // tile hip skirt round a flat roof: eave line at the wall (y = eave), overhang oh, depth dep inward, slope = rise/run; flat cap at the top
  skirt(k, capk, r, eave, dep, slope, oh = 0.5, soffk) {
    const o = off(r, oh), I = off(r, -dep), yo = eave - oh * slope, yi = eave + dep * slope, s = this.S[k] ?? 0.5, n = r.length;
    const sl = Math.hypot(1, slope) * (dep + oh);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, W = frame(o[i], o[j]);
      const u = (p) => (p[0] - W.ax) * W.dx + (p[1] - W.az) * W.dz;
      this.b(k).q([o[i][0], yo, o[i][1]], [o[j][0], yo, o[j][1]], [I[j][0], yi, I[j][1]], [I[i][0], yi, I[i][1]], 1, 1, [[0, 0], [W.L * s, 0], [u(I[j]) * s, sl * s], [u(I[i]) * s, sl * s]]);
      if (soffk) this.quad(soffk, [r[i][0], yo, r[i][1]], [r[j][0], yo, r[j][1]], [o[j][0], yo, o[j][1]], [o[i][0], yo, o[i][1]]);
    }
    if (capk) fillPoly(this.b(capk), I, yi - 0.05, this.S[capk] ?? 0.1);
    return yi;
  }
  // axis-aligned hipped roof over x0..x1, z0..z1 (overhang oh), eave height -> ridge height
  hip(k, x0, z0, x1, z1, eave, ridge, oh = 0.5) {
    x0 -= oh; z0 -= oh; x1 += oh; z1 += oh;
    const W = x1 - x0, D = z1 - z0, ye = eave - oh * ((ridge - eave) / (Math.min(W, D) / 2 - oh)), yr = ridge;
    if (D >= W) { const h = W / 2, xm = (x0 + x1) / 2, r0 = [xm, yr, z0 + h], r1 = [xm, yr, z1 - h];
      this.quad(k, [x0, ye, z1], [x0, ye, z0], r0, r1); this.quad(k, [x1, ye, z0], [x1, ye, z1], r1, r0);
      this.tri(k, [x0, ye, z0], [x1, ye, z0], r0); this.tri(k, [x1, ye, z1], [x0, ye, z1], r1);
    } else { const h = D / 2, zm = (z0 + z1) / 2, r0 = [x0 + h, yr, zm], r1 = [x1 - h, yr, zm];
      this.quad(k, [x0, ye, z0], [x1, ye, z0], r1, r0); this.quad(k, [x1, ye, z1], [x0, ye, z1], r0, r1);
      this.tri(k, [x0, ye, z1], [x0, ye, z0], r0); this.tri(k, [x1, ye, z0], [x1, ye, z1], r1);
    }
    return ye;
  }
  cyl(k, x, z, r0, r1, y0, y1, n = 8, capTop = false) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
      this.quad(k, [x + r0 * Math.cos(a), y0, z + r0 * Math.sin(a)], [x + r0 * Math.cos(b), y0, z + r0 * Math.sin(b)], [x + r1 * Math.cos(b), y1, z + r1 * Math.sin(b)], [x + r1 * Math.cos(a), y1, z + r1 * Math.sin(a)]);
      if (capTop) this.tri(k, [x, y1, z], [x + r1 * Math.cos(b), y1, z + r1 * Math.sin(b)], [x + r1 * Math.cos(a), y1, z + r1 * Math.sin(a)]);
    }
  }
  // pipe/bar along a polyline of [x,y,z] points: square section of half-width t
  bar(k, pts, t = 0.03) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * t, nz = (dx / L) * t;
      const A = (p, sx, sy) => [p[0] + nx * sx, p[1] + t * sy, p[2] + nz * sx];
      this.quad(k, A(a, 1, 1), A(b, 1, 1), A(b, -1, 1), A(a, -1, 1)); this.quad(k, A(a, 1, -1), A(b, 1, -1), A(b, 1, 1), A(a, 1, 1));
      this.quad(k, A(a, -1, 1), A(b, -1, 1), A(b, -1, -1), A(a, -1, -1)); this.quad(k, A(a, -1, -1), A(b, -1, -1), A(b, 1, -1), A(a, 1, -1));
    }
  }
  // pipe railing along [x,z] polyline: posts every ~2 m, `rails` horizontal rails, top height h above base y
  railing(k, pts, y, h = 1.05, rails = 3, t = 0.025) {
    for (let r = 0; r < rails; r++) { const yy = y + h - r * (h * 0.38); this.bar(k, pts.map(([x, z]) => [x, yy, z]), t); }
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.2));
      for (let s = 0; s <= n; s++) { if (s === n && i + 2 < pts.length) continue; const x = x0 + ((x1 - x0) * s) / n, z = z0 + ((z1 - z0) * s) / n; this.bar(k, [[x, y, z], [x + 1e-3, y + h, z]], t); }
    }
  }
  // black cast-iron campus lamp: base, fluted pole, lantern (emissive glass), cap. y0 lifts the whole lamp (sloped ground)
  lamp(x, z, dk = 'iron', gk = 'lampglass', h = 3.9, y0 = 0) {
    this.cyl(dk, x, z, 0.2, 0.16, y0, y0 + 0.55, 8, true); this.cyl(dk, x, z, 0.075, 0.06, y0 + 0.55, y0 + h - 0.1, 6);
    this.cyl(dk, x, z, 0.12, 0.12, y0 + h - 0.1, y0 + h, 6, true); this.cyl(gk, x, z, 0.17, 0.2, y0 + h, y0 + h + 0.55, 6); this.cyl(dk, x, z, 0.24, 0.02, y0 + h + 0.55, y0 + h + 0.85, 6);
  }
  // closed 6-faced solid from 8 corners [x,y,z]: v[0..3] bottom ring, v[4..7] top ring in the same order (leaning fins, sloped blocks)
  hexa(k, v) {
    const q = (a, b, c, d) => this.quad(k, v[a], v[b], v[c], v[d]);
    q(0, 1, 5, 4); q(1, 2, 6, 5); q(2, 3, 7, 6); q(3, 0, 4, 7); q(4, 5, 6, 7); q(3, 2, 1, 0);
  }
  // vertical prism over an [x,z] ring, y0..y1, optional top cap (fan round the centroid)
  prism(k, ring, y0, y1, cap = true) {
    const n = ring.length;
    for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; this.quad(k, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); }
    if (cap) {
      const cx = ring.reduce((s, p) => s + p[0], 0) / n, cz = ring.reduce((s, p) => s + p[1], 0) / n;
      for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; this.tri(k, [cx, y1, cz], [b[0], y1, b[1]], [a[0], y1, a[1]]); }
    }
  }
  // modernist fluted bollard lamp: 12-point star shaft, glowing band under a star cap
  bollard(x, z, y0 = 0, sk = 'stone', gk = 'lampglass', h = 0.95) {
    const star = (r) => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, rr = i % 2 ? r * 0.84 : r; return [x + rr * Math.cos(a), z + rr * Math.sin(a)]; });
    this.prism(sk, star(0.15), y0, y0 + h - 0.27, false);
    this.prism(gk, star(0.125), y0 + h - 0.27, y0 + h - 0.1, false);
    this.prism(sk, star(0.165), y0 + h - 0.1, y0 + h, true);
  }
  // natural tree: kind 'd' deciduous (tapered trunk, 3 limbs, 5 lens-shaped leaf masses) or 'e' evergreen (3 stacked cones). s = scale (1 ~ 7 m)
  tree(bk, lk, x, z, s = 1, kind = 'd', y0 = 0) {
    let seed = (Math.abs(Math.round(x * 131 + z * 71)) % 2147483646) + 1;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    if (kind === 'e') {
      this.cyl(bk, x, z, 0.17 * s, 0.1 * s, y0, y0 + 1.8 * s, 6);
      for (let i = 0; i < 3; i++) {
        const yb = y0 + (0.8 + i * 1.75) * s, r = (2.1 - i * 0.6) * s, ht = (2.9 - i * 0.45) * s;
        this.cyl(lk, x, z, r * 0.25, r, yb - 0.3 * s, yb, 9); this.cyl(lk, x, z, r, 0.03, yb, yb + ht, 9);
      }
      return;
    }
    const th = 3.0 * s;
    this.cyl(bk, x, z, 0.21 * s, 0.12 * s, y0, y0 + th, 7);
    const a0 = rnd() * Math.PI * 2;
    for (let i = 0; i < 3; i++) { const a = a0 + i * 2.1; this.bar(bk, [[x, y0 + th * 0.72, z], [x + Math.cos(a) * 1.3 * s, y0 + th + 0.9 * s, z + Math.sin(a) * 1.3 * s]], 0.06 * s); }
    const blobs = [[0, 0, 5.0, 2.2]];
    for (let i = 0; i < 4; i++) { const a = a0 + i * 1.57 + rnd() * 0.5, d = 1.4 + rnd() * 0.5; blobs.push([Math.cos(a) * d, Math.sin(a) * d, 4.1 + rnd() * 0.8, 1.5 + rnd() * 0.4]); }
    for (const [dx, dz, yc, r] of blobs) {
      const cx = x + dx * s, cz = z + dz * s, y = y0 + yc * s, rr = r * s;
      this.cyl(lk, cx, cz, rr * 0.3, rr, y - rr * 0.6, y, 8); this.cyl(lk, cx, cz, rr, rr * 0.72, y, y + rr * 0.45, 8); this.cyl(lk, cx, cz, rr * 0.72, 0.03, y + rr * 0.45, y + rr * 0.85, 8);
    }
  }
  meshes(group) { for (const b of this.B.values()) if (b.tris) group.add(b.mesh()); return group; }
}

// assemble root (always drawn) / near / far groups with a camera-distance pump. Returns { group, stats }
export function assemble(id, R, N, F, c, FAR, extra = {}) {
  const root = new Group(), near = new Group(), far = new Group(); root.name = id + '-root'; near.name = id + '-near'; far.name = id + '-far';
  R.meshes(root); N.meshes(near); F.meshes(far);
  const forceFar = typeof location !== 'undefined' && /[?&]far=1/.test(location.search);
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.onBeforeRender = (r, sc, camera) => { const d = forceFar || Math.hypot(camera.position.x - c[0], camera.position.z - c[1]) > FAR + (far.visible ? -10 : 0); near.visible = !d; far.visible = d; };
  far.visible = false;
  const group = new Group(); group.name = id; group.add(root, near, far, pump);
  const draws = (g) => g.children.length;
  const stats = { tris: R.tris + N.tris, trisFar: R.tris + F.tris, drawsNear: draws(root) + draws(near), drawsFar: draws(root) + draws(far), ...extra };
  group.userData.stats = stats;
  return { group, stats };
}
