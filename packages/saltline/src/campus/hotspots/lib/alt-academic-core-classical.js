// academic-core (alt) classical kit: smooth lathes, columns with Corinthian / Tuscan capitals, dentil and modillion runs,
// pediments, balusters/pickets, domed finials. Works on Kit (lib/g3-southwest-kit.js) buckets in a module's local frame
// (x along the facade, z out of the building, y up). Lives in lib/ so import.meta.glob('hotspots/*.js') skips it.
import { faceZ, slantBar } from './g3-southwest-kit.js';

// smooth-shaded triangle straight into a Buf (Buf.tri computes flat normals)
export function sTri(B, a, b, c, na, nb, nc, ua, ub, uc) {
  for (const [p, n, u] of [[a, na, ua], [b, nb, ub], [c, nc, uc]]) { B.p.push(p[0], p[1], p[2]); B.n.push(n[0], n[1], n[2]); B.uv.push(u[0], u[1]); }
  B.tris++;
}

// lathe around (cx, cz): prof = [[r, y], ...] bottom -> top; smooth normals across joints flatter than `crease` (rad)
export function lathe(B, cx, cz, prof, n = 16, { crease = 0.9, cap = false, uScale = 1 } = {}) {
  const segN = [];
  for (let i = 0; i + 1 < prof.length; i++) {
    const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], L = Math.hypot(dr, dy) || 1;
    segN.push([dy / L, -dr / L]);
  }
  const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])));
  const vn = (i, s) => { // normal at profile vertex i for segment s
    const o = segN[s], other = s === i ? segN[i - 1] : segN[i];
    if (!other || ang(o, other) > crease) return o;
    const m = [o[0] + other[0], o[1] + other[1]], l = Math.hypot(m[0], m[1]) || 1; return [m[0] / l, m[1] / l];
  };
  let vAcc = 0;
  for (let s = 0; s + 1 < prof.length; s++) {
    const [r0, y0] = prof[s], [r1, y1] = prof[s + 1], na = vn(s, s), nb = vn(s + 1, s), L = Math.hypot(r1 - r0, y1 - y0);
    if (L < 1e-5) continue;
    for (let j = 0; j < n; j++) {
      const a0 = (j / n) * Math.PI * 2, a1 = ((j + 1) / n) * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const P = (r, y, c, sn) => [cx + r * c, y, cz + r * sn], N = (nn, c, sn) => [nn[0] * c, nn[1], nn[0] * sn];
      const u0 = (j / n) * Math.PI * 2 * Math.max(r0, r1) * uScale, u1 = ((j + 1) / n) * Math.PI * 2 * Math.max(r0, r1) * uScale;
      const A = P(r0, y0, c1, s1), Bp = P(r0, y0, c0, s0), Cp = P(r1, y1, c0, s0), D = P(r1, y1, c1, s1);
      const nA = N(na, c1, s1), nB = N(na, c0, s0), nC = N(nb, c0, s0), nD = N(nb, c1, s1);
      sTri(B, A, Bp, Cp, nA, nB, nC, [u1, vAcc], [u0, vAcc], [u0, vAcc + L]);
      sTri(B, A, Cp, D, nA, nC, nD, [u1, vAcc], [u0, vAcc + L], [u1, vAcc + L]);
    }
    vAcc += L;
  }
  if (cap) { const [r, y] = prof[prof.length - 1]; if (r > 1e-4) for (let j = 0; j < n; j++) { const a0 = (j / n) * Math.PI * 2, a1 = ((j + 1) / n) * Math.PI * 2; sTri(B, [cx, y, cz], [cx + r * Math.cos(a1), y, cz + r * Math.sin(a1)], [cx + r * Math.cos(a0), y, cz + r * Math.sin(a0)], [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [r, 0], [0, r]); } }
}

// column shaft profile with entasis: straight lower third, then taper to rTop (classical)
export function shaftProfile(r, rTop, y0, y1, steps = 6) {
  const out = [], H = y1 - y0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, k = t < 1 / 3 ? 0 : Math.pow((t - 1 / 3) / (2 / 3), 1.35);
    out.push([r - (r - rTop) * k, y0 + H * t]);
  }
  return out;
}

// Attic base profile (torus / scotia / torus) for shaft radius r, from y0, total height ~0.5 r ... returns [prof, topY]
export function atticBase(r, y0) {
  const k = r / 0.55, p = (a, b) => [a * k, y0 + b * k];
  return [[p(0.66, 0), p(0.71, 0.04), p(0.72, 0.1), p(0.70, 0.15), p(0.64, 0.18), p(0.60, 0.19), p(0.58, 0.23), p(0.59, 0.27), p(0.64, 0.29), p(0.65, 0.33), p(0.62, 0.37), p(0.575, 0.385), p(0.56, 0.41), p(0.55, 0.43)], y0 + 0.43 * k];
}

// one acanthus leaf on a bell: base angle a, bottom y0, height h, base radius rb (radius fn rad(y)), width w (m), curl out c
function leaf(B, cx, cz, a, y0, h, w, rad, curl) {
  const ca = Math.cos(a), sa = Math.sin(a), tx = -sa, tz = ca;
  const S = [0, 0.35, 0.7, 0.92, 1.0];
  const ring = S.map((s) => {
    const y = y0 + h * s - (s > 0.9 ? (s - 0.9) * h * 1.6 : 0), r = rad(Math.min(y, y0 + h)) + 0.012 + curl * Math.pow(s, 2.6);
    const hw = w * 0.5 * (s < 0.6 ? 0.82 + 0.3 * s : Math.max(0.02, 1.0 - (s - 0.6) * 2.3));
    const rid = 0.018 * (1 - s);
    return { y, r, hw, rid };
  });
  const P = (q, side) => { const u = side * q.hw, rr = q.r + (side === 0 ? q.rid : 0); return [cx + ca * rr + tx * u, q.y, cz + sa * rr + tz * u]; };
  for (let i = 0; i + 1 < ring.length; i++) {
    const q0 = ring[i], q1 = ring[i + 1];
    B.q(P(q0, -1), P(q0, 0), P(q1, 0), P(q1, -1), 1, 1, [[0, q0.y], [0.1, q0.y], [0.1, q1.y], [0, q1.y]]);
    B.q(P(q0, 0), P(q0, 1), P(q1, 1), P(q1, 0), 1, 1, [[0, q0.y], [0.1, q0.y], [0.1, q1.y], [0, q1.y]]);
  }
}

// spiral volute ribbon from p0 outward/up to a curl (in the vertical plane through the diagonal a), width w
function volute(B, cx, cz, a, r0, y0, r1, y1, rc, w) {
  const ca = Math.cos(a), sa = Math.sin(a), tx = -sa, tz = ca, pts = [];
  const n1 = 5; for (let i = 0; i <= n1; i++) { const t = i / n1; pts.push([r0 + (r1 - r0) * t, y0 + (y1 - y0) * Math.sin(t * Math.PI / 2)]); }
  const n2 = 9; for (let i = 1; i <= n2; i++) { const t = i / n2, an = Math.PI / 2 - t * Math.PI * 1.6, rr = rc * (1 - 0.55 * t); pts.push([r1 + rc * 0.0 + Math.cos(an) * rr, y1 - rc + Math.sin(an) * rr]); }
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ra, ya] = pts[i], [rb, yb] = pts[i + 1];
    const A = (r, y, s) => [cx + ca * r + tx * s * w, y, cz + sa * r + tz * s * w];
    B.q(A(ra, ya, -0.5), A(rb, yb, -0.5), A(rb, yb, 0.5), A(ra, ya, 0.5));
  }
}

// Classical column at (cx, cz) from y0 (top of plinth) to yTop (top of abacus). o: { D, plinth, order: 'corinthian'|'tuscan', n }
// shaft/base/capital go to bucket `mat` (smooth); plinth + abacus are axis boxes via K.box (local frame).
export function column(K, mat, cx, cz, y0, yTop, { D = 1.1, plinth = 0.25, order = 'corinthian', n = 18, plinthMat = mat } = {}) {
  const B = K.b(mat), r = D / 2, rTop = r * 0.84, ps = D * 1.32 / 2;
  if (plinth > 0) K.box(plinthMat, cx - ps, y0, cz - ps, cx + ps, y0 + plinth, cz + ps, { skip: ['bottom'] });
  const [bp, by] = atticBase(r, y0 + plinth);
  lathe(B, cx, cz, bp, n, { crease: 0.6 });
  const capH = order === 'corinthian' ? D * 1.1 : D * 0.5, abH = order === 'corinthian' ? D * 0.16 : D * 0.18;
  const yShaftTop = yTop - capH - 0.1;
  lathe(B, cx, cz, shaftProfile(r, rTop, by, yShaftTop, 7), n, { crease: 0.3 });
  // astragal
  lathe(B, cx, cz, [[rTop, yShaftTop], [rTop + 0.04, yShaftTop + 0.02], [rTop + 0.045, yShaftTop + 0.06], [rTop + 0.03, yShaftTop + 0.09], [rTop, yShaftTop + 0.1]], n, { crease: 1.2 });
  const c0 = yShaftTop + 0.1, abY0 = yTop - abH;
  if (order === 'corinthian') {
    // bell
    const bell = (y) => rTop + (r * 1.02 - rTop) * Math.pow(Math.max(0, (y - c0) / (abY0 - c0)), 1.6);
    lathe(B, cx, cz, [[rTop, c0], [bell(c0 + (abY0 - c0) * 0.5), c0 + (abY0 - c0) * 0.5], [bell(abY0 - 0.04), abY0 - 0.04], [r * 1.08, abY0 - 0.02], [r * 1.08, abY0]], n, { crease: 0.7 });
    const hb = abY0 - c0, wl = (2 * Math.PI * rTop) / 8 * 1.05;
    for (let i = 0; i < 8; i++) leaf(B, cx, cz, (i / 8) * Math.PI * 2 + Math.PI / 8, c0, hb * 0.42, wl, bell, 0.09);
    for (let i = 0; i < 8; i++) leaf(B, cx, cz, (i / 8) * Math.PI * 2, c0 + hb * 0.16, hb * 0.5, wl * 1.1, bell, 0.11);
    // corner volutes under the abacus horns + small central helices
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      volute(B, cx, cz, a, bell(c0 + hb * 0.55), c0 + hb * 0.55, ps * 1.25, abY0 - 0.02, 0.1, 0.09);
      volute(B, cx, cz, a + Math.PI / 4, bell(c0 + hb * 0.62), c0 + hb * 0.62, bell(abY0) + 0.05, abY0 - 0.04, 0.05, 0.06);
    }
    // concave-sided abacus approximated by a chamfered square slab + fleuron bosses
    const s = ps * 1.08, ch = 0.12;
    const ring = [[cx - s + ch, cz - s], [cx + s - ch, cz - s], [cx + s, cz - s + ch], [cx + s, cz + s - ch], [cx + s - ch, cz + s], [cx - s + ch, cz + s], [cx - s, cz + s - ch], [cx - s, cz - s + ch]];
    K.ringWalls(mat, ring, abY0, yTop); K.cap(mat, ring, yTop); K.cap(mat, ring, abY0);
    for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const fx = cx + dx * (s + 0.03), fz = cz + dz * (s + 0.03); K.box(mat, fx - 0.06, abY0 + 0.02, fz - 0.06, fx + 0.06, yTop - 0.02, fz + 0.06); }
  } else {
    lathe(B, cx, cz, [[rTop, c0], [rTop * 1.05, c0 + 0.06], [rTop * 1.05, c0 + capH * 0.35], [r * 1.12, abY0 - 0.02], [r * 1.12, abY0]], n, { crease: 0.7 });
    const s = ps; K.box(mat, cx - s, abY0, cz - s, cx + s, yTop, cz + s, { skip: ['bottom'] });
  }
  return { capY0: c0, shaftTop: yShaftTop };
}

// row of small axis boxes along x from x0 to x1 at face z (protruding toward -nz*depth... sign s = -1 for a -z face, +1 for +z face)
export function dentilsX(K, mat, x0, x1, zFace, s, y0, y1, { w = 0.12, gap = 0.08, depth = 0.12 } = {}) {
  const n = Math.max(1, Math.floor((x1 - x0 + gap) / (w + gap))), used = n * w + (n - 1) * gap, st = x0 + (x1 - x0 - used) / 2;
  for (let i = 0; i < n; i++) { const a = st + i * (w + gap), z0 = s < 0 ? zFace - depth : zFace, z1 = s < 0 ? zFace : zFace + depth; K.box(mat, a, y0, z0, a + w, y1, z1, { skip: ['bottom', 'top'].slice(0, 1) }); }
}
export function dentilsZ(K, mat, z0, z1, xFace, s, y0, y1, { w = 0.12, gap = 0.08, depth = 0.12 } = {}) {
  const n = Math.max(1, Math.floor((z1 - z0 + gap) / (w + gap))), used = n * w + (n - 1) * gap, st = z0 + (z1 - z0 - used) / 2;
  for (let i = 0; i < n; i++) { const a = st + i * (w + gap), x0 = s < 0 ? xFace - depth : xFace, x1 = s < 0 ? xFace : xFace + depth; K.box(mat, x0, y0, a, x1, y1, a + w, { skip: ['bottom'] }); }
}

// triangular pediment on a face z = zf facing nz (-1 front): base y yb, half width hw (outer, at the raking cornice), apex rise
// rake: vertical depth of the raking cornice (th), proj: projection of the cornice in front of the tympanum, back: z the rake runs to.
export function pediment(K, { tymp, rake, zf, nz = -1, x0 = 0, yb, hw, rise, th = 0.7, proj = 0.55, back, dent = null }) {
  const slope = rise / hw, zOut = zf + nz * proj, zb = back ?? zf - nz * 0.4;
  const tw = hw - th / slope; // tympanum half width at its base
  if (tw > 0) faceZ(K, tymp, zf, nz, [yb, yb + tw * slope], (y) => x0 - (tw - (y - yb) / slope), (y) => x0 + (tw - (y - yb) / slope), () => null, 1 / 3, 1 / 3);
  const za = Math.min(zOut, zb), zz = Math.max(zOut, zb);
  // two-layer raking cornice (corona + cymatium) both sides
  for (const sg of [-1, 1]) {
    const a = [x0 + sg * hw, yb], b = [x0, yb + rise];
    slantBar(K, rake, za, zz, sg < 0 ? a : b, sg < 0 ? b : a, th);
    const a2 = [x0 + sg * (hw + 0.06), yb + 0.02], b2 = [x0, yb + rise + 0.06 + 0.02];
    const z2a = nz < 0 ? za - 0.06 : za, z2b = nz < 0 ? zz : zz + 0.06;
    slantBar(K, rake, z2a, z2b, sg < 0 ? a2 : b2, sg < 0 ? b2 : a2, 0.16);
    if (dent) { // dentils under the rake, just in front of the tympanum
      const L = Math.hypot(hw, rise), n = Math.floor((tw > 0 ? tw : hw) / (dent.w + dent.gap));
      for (let i = 0; i < n; i++) {
        const xx = x0 + sg * (i * (dent.w + dent.gap) + dent.w * 0.5), yTopRake = yb + rise - Math.abs(xx - x0) * slope - th;
        const z0 = nz < 0 ? zf - dent.depth : zf, z1 = nz < 0 ? zf : zf + dent.depth;
        K.box(rake, xx - dent.w / 2, yTopRake - dent.h, z0, xx + dent.w / 2, yTopRake + 0.02, z1, { skip: ['top'] });
      }
      void L;
    }
  }
  return { slope, tw, apex: yb + rise };
}

// picket railing between two points (xz) at base y0: top rail, bottom rail, pickets every `sp`; posts at ends. dy = rise along the run
export function railing(K, mat, a, b, y0, { h = 1.0, sp = 0.13, dy = 0, post = 0.07, bar = 0.035, picket = 0.022 } = {}) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.05) return;
  const n = Math.max(1, Math.round(L / sp)), ax = dx / L, az = dz / L;
  const at = (t) => [a[0] + dx * t, a[1] + dz * t, y0 + dy * t];
  const seg = (t0, t1, yo, th) => { const p0 = at(t0), p1 = at(t1); obl(K, mat, p0, p1, yo, th); };
  seg(0, 1, h - bar, bar); seg(0, 1, 0.1, bar);
  for (let i = 1; i < n; i++) { const p = at(i / n); K.box(mat, p[0] - picket / 2, p[2] + 0.1, p[1] - picket / 2, p[0] + picket / 2, p[2] + h - bar, p[1] + picket / 2, { skip: ['top', 'bottom'] }); }
  for (const t of [0, 1]) { const p = at(t); K.box(mat, p[0] - post / 2, p[2], p[1] - post / 2, p[0] + post / 2, p[2] + h + 0.04, p[1] + post / 2, { skip: ['bottom'] }); }
  void ax; void az;
}
// sloped square bar from p0 to p1 ([x,z,y]) at vertical offset yo, section th
function obl(K, mat, p0, p1, yo, th) {
  const B = K.b(mat), dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L * th / 2, nz = dx / L * th / 2;
  const v = (p, sx, sy) => [p[0] + nx * sx, p[2] + yo + sy * th, p[1] + nz * sx];
  const A = [v(p0, -1, 0), v(p1, -1, 0), v(p1, 1, 0), v(p0, 1, 0)], T = [v(p0, -1, 1), v(p1, -1, 1), v(p1, 1, 1), v(p0, 1, 1)];
  B.q(A[0], A[1], T[1], T[0]); B.q(A[2], A[3], T[3], T[2]); B.q(T[0], T[1], T[2], T[3]); B.q(A[3], A[2], A[1], A[0]);
}
// sloped pipe handrail (single bar) on posts
export function handrail(K, mat, a, b, y0, dy, { h = 0.9, th = 0.05, posts = 4 } = {}) {
  obl(K, mat, [a[0], a[1], y0], [b[0], b[1], y0 + dy], h, th);
  for (let i = 0; i <= posts; i++) { const t = i / posts, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = y0 + dy * t; K.box(mat, x - th / 2, y, z - th / 2, x + th / 2, y + h, z + th / 2, { skip: ['bottom', 'top'] }); }
}

// square limestone pier with a lattice dome finial (Hovde forecourt): s = pier width, h = pier height
export function domePier(K, mat, domeMat, cx, cz, y0, { s = 0.9, h = 0.85, dome = 0.36 } = {}) {
  const hs = s / 2;
  K.box(mat, cx - hs - 0.05, y0, cz - hs - 0.05, cx + hs + 0.05, y0 + 0.18, cz + hs + 0.05, { skip: ['bottom'] });
  K.box(mat, cx - hs, y0 + 0.18, cz - hs, cx + hs, y0 + h, cz + hs, { skip: ['bottom'] });
  K.box(mat, cx - hs - 0.06, y0 + h, cz - hs - 0.06, cx + hs + 0.06, y0 + h + 0.1, cz + hs + 0.06, { skip: ['bottom'] });
  const yb = y0 + h + 0.1, B = K.b(mat), D = K.b(domeMat), r = dome;
  lathe(B, cx, cz, [[r * 0.8, yb], [r * 0.95, yb + 0.03], [r * 1.02, yb + 0.08], [r * 0.95, yb + 0.12]], 14, { crease: 1.0 });
  const prof = []; for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; prof.push([r * 0.98 * Math.cos(a) + 1e-3, yb + 0.12 + r * 1.05 * Math.sin(a)]); }
  lathe(D, cx, cz, prof, 16, { crease: 1.2, uScale: 1 });
}
