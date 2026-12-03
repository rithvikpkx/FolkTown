// alt/dorms-sw helper central-b: shared pieces for Grissom, Young and Pao halls (central campus, south of State St).
// Union-of-hips slate roof solver, Beaux-Arts window / column / lantern details, plaza furniture, far-LOD bay textures.
// Lives in lib/ so the hotspot glob skips it.
import { std } from './common.js';
import { CBuf, makeFace, fq, fBox, fRevS, fRevY, rBox, vCyl, tube, blob, fillPoly, canvasTex, inset, rng, inPoly } from './alt-dorms-sw-kit.js';

const CC = {};
const C = (k, f) => (CC[k] ??= f());

// ---------------------------------------------------------------- materials
// extra CBuf material registered in K.B so K.finish merges it; k = [ku, kv] metre scale for kOf
export function addMat(K, key, mat, k) { if (K.B[key]) return K.B[key]; mat.vertexColors = true; K.M[key] = mat; K.B[key] = new CBuf(mat); if (k) K.KB[key] = k; return K.B[key]; }

// grey-blue roofing slate, one tile = 2.4 m along the eave x 2.4 m up the slope: 12 courses of 0.2 m exposure, slates
// 0.3 m wide in broken bond, a few darker / greener ones, faint lichen (Grissom, ea-1115 / ortho)
export const slateTex = () => C('slate', () => canvasTex(512, 512, (g, w, h) => {
  const R = rng(57);
  g.fillStyle = '#2c3034'; g.fillRect(0, 0, w, h);
  const rows = 12, cols = 8, rh = h / rows, cw = w / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * cw * 0.5;
    for (let c = -1; c < cols + 1; c++) {
      const x = c * cw + off + (R() - 0.5) * 3, y = h - (r + 1) * rh, v = 0.84 + R() * 0.3, gr = R() < 0.12 ? 1 : 0;
      const col = [78 * v - gr * 6, 84 * v + gr * 4, 92 * v - gr * 4];
      g.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`; g.fillRect(x + 1.5, y + 1, cw - 3, rh - 1);
      const gd = g.createLinearGradient(0, y, 0, y + rh); gd.addColorStop(0, 'rgba(255,255,255,.05)'); gd.addColorStop(0.85, 'rgba(0,0,0,0)'); gd.addColorStop(1, 'rgba(0,0,0,.45)');
      g.fillStyle = gd; g.fillRect(x + 1.5, y + 1, cw - 3, rh - 1);
      if (R() < 0.06) { g.fillStyle = `rgba(150,150,110,${0.12 + R() * 0.12})`; g.fillRect(x + 4, y + rh * 0.3, cw * 0.5, rh * 0.5); }
    }
  }
}));
export function addSlate(K) {
  if (K.B.slate) return K.B.slate;
  return addMat(K, 'slate', std({ map: slateTex(), roughness: 0.62, metalness: 0.08 }), [1 / 2.4, 1 / 2.4]);
}

// recessed basket-weave brick panel (Grissom portico centre bay): pairs of stretchers alternating H / V, 1.0 m tile
export const basketTex = () => C('basket', () => canvasTex(256, 256, (g, w, h) => {
  const R = rng(9); g.fillStyle = '#c9c0b0'; g.fillRect(0, 0, w, h);
  const n = 4, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const hz = (i + j) % 2 === 0;
    for (let k = 0; k < 3; k++) {
      const v = 0.8 + R() * 0.3; g.fillStyle = `rgb(${150 * v | 0},${70 * v | 0},${52 * v | 0})`;
      if (hz) g.fillRect(i * s + 2, j * s + 2 + (k * (s - 4)) / 3, s - 4, (s - 4) / 3 - 3);
      else g.fillRect(i * s + 2 + (k * (s - 4)) / 3, j * s + 2, (s - 4) / 3 - 3, s - 4);
    }
  }
}));

// ---------------------------------------------------------------- polygon helpers (convex, [x,z])
const area2 = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; };
// keep the part of convex poly where a*x + b*z + c <= 0 (strict only matters for degenerate a = b = 0)
export function clipHP(poly, a, b, c, strict = false) {
  if (!poly.length) return [];
  if (Math.abs(a) < 1e-9 && Math.abs(b) < 1e-9) return (strict ? c < -1e-6 : c <= 1e-6) ? poly : [];
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i], Q = poly[(i + 1) % poly.length], dp = a * P[0] + b * P[1] + c, dq = a * Q[0] + b * Q[1] + c;
    if (dp <= 0) out.push(P);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) { const t = dp / (dp - dq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
  }
  const ded = out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
  return ded.length >= 3 && Math.abs(area2(ded)) > 1e-4 ? ded : [];
}
// convex P minus convex C (= intersection of half-planes [a,b,c,strict]); returns convex pieces
function subtractConvex(P, hps) {
  const out = []; let rest = P;
  for (const [a, b, c, st] of hps) {
    const o = clipHP(rest, -a, -b, -c, !st); if (o.length) out.push(o);
    rest = clipHP(rest, a, b, c, st); if (!rest.length) return out;
  }
  return out;
}
const rectPoly = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

// ---------------------------------------------------------------- union-of-hips roof
// hips: [{x0, z0, x1, z1, yE, s, ov}] axis-aligned wall rects with eave height yE at the wall line and slope s (rise/run).
// The roof is max over hips of each hip's surface (min of its 4 planes), over each rect grown by its overhang. Per hip
// face the visible region is: grown rect n {face plane <= own other planes} minus, for every other hip k, the convex set
// where k's surface is higher (identical planes: the earlier hip wins). Draws slate faces, hip / ridge caps, fascia +
// gutter and a boxed soffit on outer eaves. far: just the faces. Returns {faces} (pieces with their planes) for solids.
export function hipUnion(K, hips, { buf, cap = K.B.dark, fascia = K.B.wfr, soffit = K.B.wfr, gutter = K.B.dark, soffitDrop = 0.22, far = false, k = 1 / 2.4 } = {}) {
  const H = hips.map((h) => {
    const ov = h.ov ?? 0.6, s = h.s;
    const planes = [[s, 0, h.yE - s * h.x0, [1, 0]], [-s, 0, h.yE + s * h.x1, [-1, 0]], [0, s, h.yE - s * h.z0, [0, 1]], [0, -s, h.yE + s * h.z1, [0, -1]]];
    const g = [h.x0 - ov, h.z0 - ov, h.x1 + ov, h.z1 + ov];
    return { ...h, ov, planes, g, rhp: [[-1, 0, g[0], false], [1, 0, -g[2], false], [0, -1, g[1], false], [0, 1, -g[3], false]] };
  });
  const ev = (pl, x, z) => pl[0] * x + pl[1] * z + pl[2];
  const surf = (hp, x, z) => Math.min(...hp.planes.map((pl) => ev(pl, x, z)));
  const inG = (hp, x, z) => x >= hp.g[0] - 1e-6 && x <= hp.g[2] + 1e-6 && z >= hp.g[1] - 1e-6 && z <= hp.g[3] + 1e-6;
  // which hip face is on top at (x, z): [i, j, y] or null
  const top = (x, z) => {
    let best = null;
    H.forEach((hp, i) => { if (!inG(hp, x, z)) return; let j = 0, y = Infinity; hp.planes.forEach((pl, m) => { const v = ev(pl, x, z); if (v < y - 1e-7) { y = v; j = m; } }); if (!best || y > best[2] + 1e-7) best = [i, j, y]; });
    return best;
  };
  const faces = [];
  H.forEach((hp, i) => hp.planes.forEach((pl, j) => {
    let pieces = [rectPoly(...hp.g)];
    hp.planes.forEach((pm, m) => { if (m !== j) pieces = pieces.map((p) => clipHP(p, pl[0] - pm[0], pl[1] - pm[1], pl[2] - pm[2], false)).filter((p) => p.length); });
    H.forEach((hk, kk) => {
      if (kk === i) return;
      const st = kk > i, hps = [...hk.rhp, ...hk.planes.map((pm) => [pl[0] - pm[0], pl[1] - pm[1], pl[2] - pm[2], st])];
      pieces = pieces.flatMap((p) => subtractConvex(p, hps));
    });
    for (const p of pieces) faces.push({ i, j, pl, poly: p, hp });
  }));
  const sl = Math.sqrt(1 + hips[0].s * hips[0].s);
  for (const F of faces) {
    const { pl, poly } = F, g = pl[3], uOf = (x, z) => (x * -g[1] + z * g[0]) * k, vOf = (x, z) => (x * g[0] + z * g[1]) * sl * k;
    const P3 = poly.map(([x, z]) => [x, ev(pl, x, z), z]);
    for (let t = 1; t + 1 < P3.length; t++) {
      let a = P3[0], b = P3[t], c = P3[t + 1];
      const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      if (ny < 0) [b, c] = [c, b];
      buf.tri(a, b, c, [uOf(a[0], a[2]), vOf(a[0], a[2])], [uOf(b[0], b[2]), vOf(b[0], b[2])], [uOf(c[0], c[2]), vOf(c[0], c[2])]);
    }
    if (far) continue;
    // edges: eave (nothing outside) / internal split (same face outside) / hip+ridge (convex) / valley (concave)
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    for (let e = 0; e < poly.length; e++) {
      const A = poly[e], Bp = poly[(e + 1) % poly.length], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); if (L < 0.05) continue;
      let nx = -(Bp[1] - A[1]) / L, nz = (Bp[0] - A[0]) / L; const mx = (A[0] + Bp[0]) / 2, mz = (A[1] + Bp[1]) / 2;
      if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const px = mx + nx * 0.04, pz = mz + nz * 0.04, w = top(px, pz);
      const yA = ev(pl, A[0], A[1]), yB = ev(pl, Bp[0], Bp[1]);
      if (!w) {
        // outer eave: fascia board + gutter (eave edges are level)
        const f = makeFace(A, Bp, poly), yO = (yA + yB) / 2;
        fq(fascia, f, 0, yO - soffitDrop, f.L, yO + 0.04, 0.01, 1, 1);
        if (gutter) tube(gutter, f.P(-0.02, yO - 0.06, 0.1), f.P(f.L + 0.02, yO - 0.06, 0.1), 0.075, 6);
        continue;
      }
      if (w[0] === F.i && w[1] === F.j) continue;
      const convex = ev(pl, px, pz) > w[2] + 1e-5;
      if (!convex) continue;
      if (w[0] * 4 + w[1] < F.i * 4 + F.j) continue; // drawn from the other side
      if (cap) { tube(cap, [A[0], yA + 0.05, A[1]], [Bp[0], yB + 0.05, Bp[1]], 0.11, 6); }
    }
    // boxed soffit under the overhang strip (face plane below the eave line yE)
    if (soffit) for (const s of [clipHP(poly, pl[0], pl[1], pl[2] - F.hp.yE + 1e-4, false)]) if (s.length) {
      const yS = F.hp.yE - F.hp.ov * F.hp.s - soffitDrop;
      fillPoly(soffit, s, yS, 0.5);
    }
  }
  return { faces, top };
}

// ---------------------------------------------------------------- facade details
// grouped double-hung window set in a wall hole s0..s1 x y0..y1: n lights with white mullions, one-over-one sashes with a
// meeting rail, deep brick reveals, chunky limestone sill. v: glass atlas variant (office: 0 1 2 3 5 7)
export function winGroup(K, f, s0, y0, s1, y1, n = 1, { dep = 0.24, rev = K.B.brick, fr = K.B.wfr, sill = K.B.lime, mw = 0.12, meet = true, v, lintel = null, sillO = 0.1 } = {}) {
  const B = K.B, w = (s1 - s0 - (n - 1) * mw) / n, o = -dep, ym = y0 + (y1 - y0) * 0.52;
  K.reveals(rev, f, s0, y0, s1, y1, dep);
  for (let i = 0; i < n; i++) {
    const a = s0 + i * (w + mw), b = a + w;
    K.glassQ(f, a, y0, b, y1, o, v ?? [0, 1, 2, 3, 5, 7][(K.R() * 6) | 0]);
    fq(fr, f, a, y0, b, y0 + 0.07, o + 0.04); fq(fr, f, a, y1 - 0.08, b, y1, o + 0.04);
    fq(fr, f, a, y0, a + 0.06, y1, o + 0.04); fq(fr, f, b - 0.06, y0, b, y1, o + 0.04);
    if (meet) fBox(fr, f, a, b, o + 0.02, o + 0.08, ym - 0.04, ym + 0.04, 1);
    if (i) fBox(fr, f, a - mw, a, o, o + 0.08, y0, y1, 1);
  }
  if (sill) fBox(sill, f, s0 - 0.1, s1 + 0.1, -0.03, sillO, y0 - 0.16, y0, 1 / 2.5);
  if (lintel) fBox(B.lime, f, s0 - 0.14, s1 + 0.14, -0.02, 0.08, y1 + 0.02, y1 + lintel, 1 / 2.5); // lintel = height (m)
}
// paired entrance doors with glass lites + transom recessed dep into an opening s0..s1 x y0..yt
export function doorSet(K, f, s0, s1, yt, { y0 = 0.02, dep = 0.35, door = K.B.wfr, transom = 0.6, rev = K.B.lime, n = 2, lite = 5 } = {}) {
  const B = K.B, o = -dep, yd = yt - transom;
  K.reveals(rev, f, s0, y0, s1, yt, dep);
  const w = (s1 - s0) / n;
  for (let i = 0; i < n; i++) {
    const a = s0 + i * w, b = a + w;
    fq(door, f, a, y0, b, yd, o, 1, 1);
    K.glassQ(f, a + 0.13, y0 + 0.5, b - 0.13, yd - 0.13, o + 0.012, lite);
    for (let r = 1; r < 4; r++) fq(door, f, a + 0.13, y0 + 0.5 + ((yd - y0 - 0.63) * r) / 4 - 0.02, b - 0.13, y0 + 0.5 + ((yd - y0 - 0.63) * r) / 4 + 0.02, o + 0.02);
    fBox(B.steel, f, (i ? a + 0.1 : b - 0.16), (i ? a + 0.16 : b - 0.1), o, o + 0.08, y0 + 0.9, y0 + 1.25, 1);
  }
  fq(door, f, s0, yd, s1, yd + 0.1, o + 0.02, 1, 1);
  if (transom > 0.2) K.glassQ(f, s0 + 0.05, yd + 0.1, s1 - 0.05, yt - 0.05, o, 2);
  B.ifloor.q(f.P(s0, y0, 0), f.P(s1, y0, 0), f.P(s1, y0, o), f.P(s0, y0, o), 0.5, 0.5);
}
// Ionic column on a square pedestal at face position (s, o): pedestal y0..yp, attic base, tapered shaft to ys, echinus,
// two volute scrolls (axes along the face normal), abacus to yc. r = shaft radius at the base
export function ionic(K, f, s, o, y0, yp, ys, yc, r, buf = K.B.lime) {
  const p = f.P(s, 0, o), [x, , z] = p, seg = 16;
  fBox(buf, f, s - r - 0.22, s + r + 0.22, o - r - 0.22, o + r + 0.22, y0, yp - 0.12, 1 / 2.5);
  fBox(buf, f, s - r - 0.26, s + r + 0.26, o - r - 0.26, o + r + 0.26, yp - 0.12, yp, 1 / 2.5);
  vCyl(buf, x, z, r + 0.12, yp, yp + 0.1, seg); vCyl(buf, x, z, r + 0.07, yp + 0.1, yp + 0.18, seg, undefined, r + 0.04);
  vCyl(buf, x, z, r + 0.02, yp + 0.18, yp + 0.24, seg, undefined, r);
  const n = 4, h = (ys - yp - 0.24) / n;
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, ta = (t) => r * (1 - 0.13 * t * t); vCyl(buf, x, z, ta(t0), yp + 0.24 + i * h, yp + 0.24 + (i + 1) * h, seg, undefined, ta(t1)); }
  const rt = r * 0.87;
  vCyl(buf, x, z, rt + 0.04, ys, ys + 0.06, seg); vCyl(buf, x, z, rt + 0.02, ys + 0.06, ys + 0.24, seg, undefined, rt + 0.14);
  const yv = ys + 0.26;
  for (const d of [-1, 1]) { const a = f.P(s + d * (rt + 0.05), yv, o - rt - 0.08), b = f.P(s + d * (rt + 0.05), yv, o + rt + 0.08); tube(buf, a, b, 0.17, 10, true); }
  fBox(buf, f, s - rt - 0.05, s + rt + 0.05, o - rt - 0.08, o + rt + 0.08, yv - 0.04, yv + 0.14, 1 / 2.5);
  fBox(buf, f, s - rt - 0.2, s + rt + 0.2, o - rt - 0.2, o + rt + 0.2, yc - 0.14, yc, 1 / 2.5);
}
// hanging bronze lantern on a chain from yTop at face position (s, o)
export function hangLantern(K, f, s, o, yTop, y0, y1) {
  const B = K.B, p = f.P(s, 0, o);
  tube(B.black, [p[0], yTop, p[2]], [p[0], y1 + 0.2, p[2]], 0.02, 4);
  vCyl(B.bronze, p[0], p[2], 0.2, y0 - 0.12, y0, 8, undefined, 0.08);
  vCyl(B.lamp, p[0], p[2], 0.17, y0, y1 - 0.08, 8, undefined, 0.22);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; tube(B.bronze, [p[0] + Math.cos(a) * 0.19, y0, p[2] + Math.sin(a) * 0.19], [p[0] + Math.cos(a) * 0.23, y1 - 0.08, p[2] + Math.sin(a) * 0.23], 0.018, 3); }
  vCyl(B.bronze, p[0], p[2], 0.28, y1 - 0.08, y1 + 0.06, 8, undefined, 0.06);
  vCyl(B.bronze, p[0], p[2], 0.05, y1 + 0.06, y1 + 0.22, 6);
}
// wall sconce
export function sconce(K, f, s, y, o = 0.02) {
  const B = K.B; fBox(B.black, f, s - 0.07, s + 0.07, o, o + 0.05, y - 0.15, y + 0.12, 1);
  const p = f.P(s, 0, o + 0.17); tube(B.black, f.P(s, y - 0.05, o + 0.04), [p[0], y - 0.05, p[2]], 0.015, 4);
  vCyl(B.lamp, p[0], p[2], 0.08, y - 0.18, y + 0.12, 6, undefined, 0.1); vCyl(B.black, p[0], p[2], 0.12, y + 0.12, y + 0.18, 6, undefined, 0.02);
}

// ---------------------------------------------------------------- site furniture
// patio table under a market umbrella (De Bedout Plaza: black perforated metal table, 4 chairs, dark grey canopy)
export function umbrellaTable(K, x, z, { r = 1.35, h = 2.35, canopy } = {}) {
  const B = K.B, cb = canopy || B.dark;
  vCyl(B.black, x, z, 0.38, 0.0, 0.05, 8); vCyl(B.black, x, z, 0.06, 0.05, 0.72, 6); vCyl(B.black, x, z, 0.55, 0.72, 0.76, 12);
  tube(B.steel, [x, 0.76, z], [x, h + 0.25, z], 0.022, 5);
  const n = 8, rib = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.2; rib.push([x + Math.cos(a) * r, h - 0.28, z + Math.sin(a) * r]); }
  const apex = [x, h + 0.2, z];
  for (let i = 0; i < n; i++) { const a = rib[i], b = rib[(i + 1) % n], m = [(a[0] + b[0]) / 2 * 0.97 + x * 0.03, h - 0.1, (a[2] + b[2]) / 2 * 0.97 + z * 0.03]; cb.tri(apex, a, m, [0, 0], [1, 0], [0.5, 0.4]); cb.tri(apex, m, b, [0, 0], [0.5, 0.4], [1, 0]); }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6, cx = x + Math.cos(a) * 0.82, cz = z + Math.sin(a) * 0.82;
    rBox(B.black, cx, cz, 0.22, 0.22, -a, 0.42, 0.46, 1);
    const bx = x + Math.cos(a) * 1.04, bz = z + Math.sin(a) * 1.04; rBox(B.black, bx, bz, 0.03, 0.22, -a, 0.46, 0.85, 1);
    for (const d of [-0.17, 0.17]) { const lx = cx - Math.sin(a) * d, lz = cz + Math.cos(a) * d; tube(B.black, [lx, 0, lz], [lx, 0.42, lz], 0.015, 3); }
  }
}
// black perforated-steel park bench (plaza), centre x z, yaw, length L
export function metalBench(K, x, z, yaw, L = 1.8) {
  const B = K.B, c = Math.cos(yaw), s = Math.sin(yaw);
  rBox(B.black, x, z, L / 2, 0.24, yaw, 0.42, 0.46, 1);
  rBox(B.black, x + s * 0.26, z + c * 0.26, L / 2, 0.025, yaw, 0.5, 0.86, 1);
  for (const k of [-0.42, 0.42]) { rBox(B.black, x + c * k * L, z - s * k * L, 0.03, 0.25, yaw, 0, 0.46, 1); rBox(B.black, x + c * k * L, z - s * k * L, 0.03, 0.03, yaw, 0.46, 0.66, 1); }
}
// columnar arborvitae (clipped cone)
export function arborvitae(K, x, z, h = 2.6, r = 0.6) {
  const B = K.B; const R = K.R;
  vCyl(B.shrub, x, z, r, 0, h * 0.35, 8, undefined, r * 1.05);
  vCyl(B.shrub, x, z, r * 1.05, h * 0.35, h * 0.8, 8, undefined, r * 0.55);
  vCyl(B.shrub, x, z, r * 0.55, h * 0.8, h, 8, undefined, 0.05);
  blob(B.shrub2, [x + (R() - 0.5) * 0.2, h * 0.45, z + (R() - 0.5) * 0.2], r * 0.9, h * 0.3, r * 0.9, R);
}
// mixed shrub bed between two points, depth dep on the left of a->b (or both sides if centred)
export function shrubRow(K, a, b, dep, { y = 0.05, mulch = true, density = 1 } = {}) {
  const { B, R } = K, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) return;
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]];
  if (mulch) fillPoly(B.mulch, [a, b, [b[0] + n[0] * dep, b[1] + n[1] * dep], [a[0] + n[0] * dep, a[1] + n[1] * dep]], y, 0.3);
  for (let s = 0.4; s < L - 0.3; s += (0.6 + R() * 0.3) / density) for (let d = 0.4; d < dep - 0.2; d += 0.7) {
    const r = 0.35 + R() * 0.3, x = a[0] + u[0] * s + n[0] * d + (R() - 0.5) * 0.2, z = a[1] + u[1] * s + n[1] * d + (R() - 0.5) * 0.2;
    blob(R() < 0.6 ? B.shrub : B.shrub2, [x, r * 0.75, z], r, r * 0.8, r, R);
  }
}
// switchback accessibility ramp / walk ribbon with a steel rail on both sides, rising from y0 to y1 along pts
export function ramp(K, pts, w, y0, y1, { rail = true, buf = K.B.conc } = {}) {
  const B = K.B; let L = 0; const acc = [0];
  for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc.push(L); }
  const Y = (i) => y0 + ((y1 - y0) * acc[i]) / L;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 0.01) continue;
    const nx = (-(bz - az) / l) * w / 2, nz = ((bx - ax) / l) * w / 2, ya = Y(i), yb = Y(i + 1);
    buf.q([ax - nx, ya, az - nz], [bx - nx, yb, bz - nz], [bx + nx, yb, bz + nz], [ax + nx, ya, az + nz], 1 / 3, 1 / 3);
    for (const sd of [-1, 1]) {
      buf.q([ax + sd * nx, 0, az + sd * nz], [bx + sd * nx, 0, bz + sd * nz], [bx + sd * nx, yb, bz + sd * nz], [ax + sd * nx, ya, az + sd * nz], 1 / 3, 1 / 3);
      if (rail) { for (const hh of [0.9, 0.45]) tube(B.steel, [ax + sd * nx * 0.92, ya + hh, az + sd * nz * 0.92], [bx + sd * nx * 0.92, yb + hh, bz + sd * nz * 0.92], hh > 0.6 ? 0.022 : 0.014, 5);
        for (let t = 0; t <= l; t += 1.5) { const x = ax + ((bx - ax) * t) / l + sd * nx * 0.92, z = az + ((bz - az) * t) / l + sd * nz * 0.92, y = ya + ((yb - ya) * t) / l; tube(B.steel, [x, y, z], [x, y + 0.9, z], 0.02, 4); } }
    }
  }
}
// straight flight of steps rising from a (ground) to b (landing at height h), width w
export function steps(K, a, b, w, h, { buf = K.B.conc, n } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), N = n || Math.max(2, Math.round(h / 0.16)), yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  for (let i = 0; i < N; i++) { const d0 = (i * L) / N, m = (d0 + L) / 2; rBox(buf, a[0] + u[0] * m, a[1] + u[1] * m, (L - d0) / 2, w / 2, yaw, 0, (h * (i + 1)) / N, 1 / 3); }
}

// ---------------------------------------------------------------- far LOD
// far facade: one tile = one window bay x the full wall height H. rows [[y0, y1]] (m), ww window width (m), bands
// [[y0, y1, colour]] (m); win colour
export function farBayTex(key, { wall, win = '#39424a', bay, H, ww, rows, bands = [], frame = '#d0d0cc' }) {
  return C('farbay-' + key, () => canvasTex(128, 256, (g, w, h) => {
    const X = (m) => (m / bay) * w, Y = (m) => h - (m / H) * h;
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    for (const [y0, y1, c] of bands) { g.fillStyle = c; g.fillRect(0, Y(y1), w, Y(y0) - Y(y1)); }
    for (const [y0, y1, wv] of rows) { const ww2 = wv || ww; g.fillStyle = frame; g.fillRect(X(bay / 2 - ww2 / 2) - 2, Y(y1) - 2, X(ww2) + 4, Y(y0) - Y(y1) + 4); g.fillStyle = win; g.fillRect(X(bay / 2 - ww2 / 2), Y(y1), X(ww2), Y(y0) - Y(y1)); }
  }));
}
// far quad on a face spanning s0..s1 x y0..H, tiled so bay centres fall on c0 + k * bay
export function farBays(K, key, spec, f, s0, s1, c0, o = 0.02, y0 = 0) {
  const buf = K.farMat('fb-' + key, std({ map: farBayTex(key, spec), roughness: 0.9 })), u = (s) => (s - c0) / spec.bay + 0.5;
  buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, spec.H, o), f.P(s0, spec.H, o), 1, 1, [[u(s0), y0 / spec.H], [u(s1), y0 / spec.H], [u(s1), 1], [u(s0), 1]]);
}

export { makeFace, fq, fBox, fRevS, fRevY, rBox, vCyl, tube, blob, fillPoly, inset, inPoly, rectPoly };

// ---------------------------------------------------------------- Young Hall: 2020s glass curtain wall (x01)
// 4 x 2 atlas, one cell = one 1.25 m module x one 2.62 m storey. 0..3 reflective pale green-blue spandrel / vision glass
// (tone + streak variants, 3 with a faint ceiling strip), 4..7 darker blue uncoated vision panes in the upper part of the
// module (plain, blinds part down, lit room, dark) over the reflective spandrel
export const curtainTex = () => C('curtain', () => canvasTex(1024, 512, (g) => {
  const R = rng(73);
  for (let v = 0; v < 8; v++) {
    const x = (v % 4) * 256, y = (v >> 2) * 256, base = [[150, 196, 200], [142, 190, 198], [156, 202, 196], [146, 192, 200]][v % 4];
    const gr = g.createLinearGradient(x, y, x + 60, y + 256);
    gr.addColorStop(0, `rgb(${base[0] + 18},${base[1] + 16},${base[2] + 14})`); gr.addColorStop(1, `rgb(${base[0] - 16},${base[1] - 12},${base[2] - 8})`);
    g.fillStyle = gr; g.fillRect(x, y, 256, 256);
    g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(x, y + 200); g.lineTo(x + 256, y + 40); g.lineTo(x + 256, y + 90); g.lineTo(x, y + 250); g.fill();
    g.fillStyle = 'rgba(40,70,80,.10)'; g.fillRect(x, y + 168, 256, 88); // spandrel slightly deeper below the sill line
    if (v === 3) { g.fillStyle = 'rgba(230,240,240,.25)'; g.fillRect(x + 20, y + 14, 216, 6); }
    if (v >= 4) {
      const px = x + 22, py = y + 10, pw = 212, ph = 150;
      const dg = g.createLinearGradient(0, py, 0, py + ph); dg.addColorStop(0, '#5d7cb0'); dg.addColorStop(1, '#2c406a');
      g.fillStyle = dg; g.fillRect(px, py, pw, ph);
      if (v === 5) { g.fillStyle = '#c9ccc8'; g.fillRect(px, py, pw, ph * 0.45); g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < ph * 0.45; k += 6) g.fillRect(px, py + k, pw, 2); }
      if (v === 6) { g.fillStyle = 'rgba(255,240,205,.35)'; g.fillRect(px, py + 40, pw, ph - 40); g.fillStyle = 'rgba(255,250,235,.8)'; g.fillRect(px + 70, py + 4, 70, 6); }
      if (v === 7) { g.fillStyle = 'rgba(10,20,40,.35)'; g.fillRect(px, py, pw, ph); }
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(px, py + ph); g.lineTo(px + pw, py + 20); g.lineTo(px + pw, py + 60); g.lineTo(px + 40, py + ph); g.fill();
      g.fillStyle = 'rgba(60,66,70,.9)'; g.fillRect(px - 4, py + ph, pw + 8, 4);
    }
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.04})`; g.fillRect(x + R() * 256, y + R() * 256, 40, 2); }
  }
}, { repeat: false }));
// stick curtain wall on a face s0..s1, floor lines at ys (ascending; ys[0] = sill of the wall, last = top): glass cells
// in buf (curtainTex atlas), dark mullions every module + transoms at each floor line. Columns are typed (some columns carry
// many dark panes, like x01), each cell tinted by height (greener low = trees reflected, paler high = sky). Returns n.
export function curtainWall(K, buf, f, s0, s1, ys, { mod = 1.25, mull = K.B.dark, dark = 0.3, R = K.R, mw = 0.06, md = 0.09, endMull = [true, true] } = {}) {
  const n = Math.max(1, Math.round((s1 - s0) / mod)), w = (s1 - s0) / n, yTop = ys[ys.length - 1], yb = ys[0];
  for (let i = 0; i < n; i++) {
    const a = s0 + i * w, b = a + w, dc = R() < dark, tj = 0.97 + R() * 0.05;
    for (let j = 0; j + 1 < ys.length; j++) {
      const y0 = ys[j], y1 = ys[j + 1], t = (y0 - yb) / Math.max(1, yTop - yb);
      const dk = dc ? R() < 0.62 : R() < 0.06, v = dk ? 4 + ((R() * 4) | 0) : (R() * 4) | 0;
      const u0 = (v % 4) / 4 + 0.004, u1 = u0 + 0.242, v0 = (v >> 2) / 2 + 0.004, v1 = v0 + 0.492;
      const col = [(0.94 + 0.08 * t) * tj, (1.0 - 0.01 * t) * tj, (0.95 + 0.09 * t) * tj];
      buf.q(f.P(a, y0, 0), f.P(b, y0, 0), f.P(b, y1, 0), f.P(a, y1, 0), 1, 1, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], col);
    }
  }
  for (let i = 0; i <= n; i++) { if ((i === 0 && !endMull[0]) || (i === n && !endMull[1])) continue; const s = s0 + i * w; fBox(mull, f, s - mw / 2, s + mw / 2, 0, md, yb, yTop, 1); }
  for (const y of ys) fBox(mull, f, s0, s1, 0, md * 0.8, y - 0.045, y + 0.045, 1);
  return n;
}
// far-LOD tile for the curtain wall (one module x one storey)
export const curtainFarTex = () => C('curtainFar', () => canvasTex(64, 128, (g, w, h) => {
  g.fillStyle = '#8fbcc2'; g.fillRect(0, 0, w, h); g.fillStyle = '#4e6c90'; g.fillRect(6, 4, w - 12, h * 0.56);
  g.fillStyle = '#4a4f54'; g.fillRect(0, 0, 3, h); g.fillRect(0, 0, w, 4);
}));
// wavy (scalloped) fascia strip along a polyline of [x,z] points at height y: n scallops per span, crest height a, band
// depth th below; white painted metal (Young Hall porte cochere, x01). Double-sided material, so one strip + top lip.
export function waveFascia(K, pts, y, { span = 2.4, a = 0.32, th = 0.3, buf = K.B.wfr, seg = 10 } = {}) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.05) continue;
    const ns = Math.max(1, Math.round(L / span)), N = ns * seg;
    for (let k = 0; k < N; k++) {
      const t0 = k / N, t1 = (k + 1) / N, h = (t) => y + a * Math.pow(Math.abs(Math.sin(Math.PI * ns * t)), 0.6);
      const p0 = [x0 + (x1 - x0) * t0, z0 + (z1 - z0) * t0], p1 = [x0 + (x1 - x0) * t1, z0 + (z1 - z0) * t1];
      buf.q([p0[0], y - th, p0[1]], [p1[0], y - th, p1[1]], [p1[0], h(t1), p1[1]], [p0[0], h(t0), p0[1]], 1, 1);
    }
  }
}
