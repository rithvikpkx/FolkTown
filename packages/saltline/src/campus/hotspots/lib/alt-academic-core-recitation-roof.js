// Recitation Building (academic-core alt): one continuous hipped clay-tile ring around an orthogonal outline with
// both convex (hip) and re-entrant (valley) corners, plus helpers for prisms extruded across x (east/west porches).
// Lives in lib/ so import.meta.glob('hotspots/*.js') skips it.
//
// tileRing(B, ring, { e, s, d, barrel }) -> { inner, hips: [[a,b]], valleys: [[a,b]] }
//   ring: eave outline (any orientation, orthogonal corners), e: eave height, s: slope (rise/run), d: horizontal run to the
//   flat deck. Each face is the region between its eave (v = 0) and the deck edge (v = d), cut by 45-degree hip lines at
//   convex corners (v <= u) and widened by valley lines at concave corners (v >= -u), so neighbouring faces meet exactly
//   (the straight skeleton of an orthogonal ring, valid while every convex-convex face is longer than 2d).

const TAU = Math.PI * 2;

export function tileRing(B, ring, { e, s, d, barrel = null, texCols = 8, texRows = 8, C = 0.4 }) {
  const n = ring.length;
  let A = 0; for (let i = 0; i < n; i++) { const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % n]; A += x0 * z1 - x1 * z0; }
  const sg = A > 0 ? 1 : -1;
  // inward normal of edge (dx,dz): for A>0 (clockwise on screen with z down = counter-clockwise in math x/z) inward = (-dz, dx)*sg
  const inN = (t) => [-t[1] * sg, t[0] * sg];
  const T = [], hips = [], valleys = [], inner = [];
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); T.push({ a, b, L, t: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }); }
  // corner i sits at ring[i] between edge i-1 and edge i; convex if the turn goes toward the inside
  const convex = (i) => { const p = T[(i - 1 + n) % n].t, q = T[i].t, cr = p[0] * q[1] - p[1] * q[0]; return cr * sg > 0; };
  for (let i = 0; i < n; i++) {
    const { a, L, t } = T[i], m = inN(t), sA = convex(i) ? 1 : -1, sB = convex((i + 1) % n) ? 1 : -1;
    face(B, { S: a, t, m, L, e, s, d, sA, sB, barrel, texCols, texRows, C });
    const at = (u, v) => [a[0] + t[0] * u + m[0] * v, e + s * v, a[1] + t[1] * u + m[1] * v];
    (sA > 0 ? hips : valleys).push([at(0, 0), at(sA * d, d)]);
    const p = at(sA * d, d); inner.push([p[0], p[2]]);
  }
  return { inner, hips, valleys, top: e + s * d };
}

function face(B, { S, t, m, L, e, s, d, sA, sB, barrel, texCols, texRows, C }) {
  const N0 = [-m[0] * s, 1, -m[1] * s], nl = Math.hypot(...N0), N = N0.map((v) => v / nl);
  const T3 = [t[0], 0, t[1]], slen = Math.hypot(1, s);
  const Am = barrel ? barrel.A : 0, Pp = barrel ? barrel.P : 0.3, seg = barrel ? barrel.seg : 1;
  const u0 = Math.min(0, sA * d), u1 = Math.max(L, L - sB * d);
  const vlo = (u) => Math.max(0, sA < 0 ? -u : 0, sB < 0 ? u - L : 0);
  const vhi = (u) => Math.min(d, sA > 0 ? u : Infinity, sB > 0 ? L - u : Infinity);
  const us = new Set([u0, u1, 0, L, sA * d, L - sB * d].filter((u) => u >= u0 - 1e-9 && u <= u1 + 1e-9));
  if (barrel) for (let u = Math.ceil(u0 / (Pp / seg)) * (Pp / seg); u < u1; u += Pp / seg) us.add(+u.toFixed(5));
  const U = [...us].sort((p, q) => p - q);
  const h = (u) => (Am * (1 - Math.cos((TAU * u) / Pp))) / 2, dh = (u) => (Am * Math.PI * Math.sin((TAU * u) / Pp)) / Pp;
  const pt = (u, v) => { const o = h(u); return [S[0] + t[0] * u + m[0] * v + N[0] * o, e + s * v + N[1] * o, S[1] + t[1] * u + m[1] * v + N[2] * o]; };
  const nr = (u) => { const dd = dh(u), q = [N[0] - dd * T3[0], N[1] - dd * T3[1], N[2] - dd * T3[2]], l = Math.hypot(...q); return q.map((x) => x / l); };
  const uvOf = (u, v) => [u / (Pp * texCols), (v * slen) / (C * texRows)];
  const put = (pp, nn, uu) => { B.p.push(pp[0], pp[1], pp[2]); B.n.push(nn[0], nn[1], nn[2]); B.uv.push(uu[0], uu[1]); };
  const tri = (a, b, c) => {
    const pa = pt(...a), pb = pt(...b), pc = pt(...c);
    const x = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]], y = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
    const g = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    if (Math.hypot(...g) < 1e-7) return;
    const L3 = g[0] * N[0] + g[1] * N[1] + g[2] * N[2] < 0 ? [a, c, b] : [a, b, c];
    for (const q of L3) put(pt(...q), barrel ? nr(q[0]) : N, uvOf(...q));
    B.tris++;
  };
  for (let i = 0; i + 1 < U.length; i++) {
    const ua = U[i], ub = U[i + 1], la = vlo(ua), lb = vlo(ub), ha = vhi(ua), hb = vhi(ub);
    if (ha - la <= 1e-6 && hb - lb <= 1e-6) continue;
    tri([ua, la], [ub, lb], [ub, Math.max(lb, hb)]);
    tri([ua, la], [ub, Math.max(lb, hb)], [ua, Math.max(la, ha)]);
  }
}

// flat (untextured-normal) version of the ring for the far LOD: one quad/tri pair per face
export function tileRingFlat(B, ring, o) { return tileRing(B, ring, { ...o, barrel: null }); }

// convex polygon in the z-y plane (pts = [[z, y], ...], any winding) extruded from x0 to x1 (x0 < x1); front = the +x face
export function prismX(B, pts0, x0, x1, { front = true, back = false, sides = true } = {}) {
  let a2 = 0; for (let i = 0; i < pts0.length; i++) { const p = pts0[i], q = pts0[(i + 1) % pts0.length]; a2 += p[0] * q[1] - q[0] * p[1]; }
  const pts = a2 > 0 ? pts0.slice().reverse() : pts0; // clockwise in (z right, y up) -> front normal +x, sides outward
  const n = pts.length, P = (x, p) => [x, p[1], p[0]];
  const uv = (p) => [p[0], p[1]];
  if (front) for (let i = 1; i + 1 < n; i++) B.tri(P(x1, pts[0]), P(x1, pts[i]), P(x1, pts[i + 1]), uv(pts[0]), uv(pts[i]), uv(pts[i + 1]));
  if (back) for (let i = 1; i + 1 < n; i++) B.tri(P(x0, pts[0]), P(x0, pts[i + 1]), P(x0, pts[i]), uv(pts[0]), uv(pts[i + 1]), uv(pts[i]));
  if (sides) for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    B.q(P(x1, a), P(x0, a), P(x0, b), P(x1, b), 1, 1, [[0, 0], [x1 - x0, 0], [x1 - x0, L], [0, L]]);
  }
}

