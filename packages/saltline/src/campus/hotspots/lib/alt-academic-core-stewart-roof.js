// Stewart Center roof helpers (academic-core alt team, H6): a red clay-tile hip skirt of constant run round ANY orthogonal
// (or general simple) plan polygon, with some edges left "open" (no slope: the deck runs to that edge, e.g. where a taller
// fly tower or a neighbouring block rises). Valleys at concave corners, hips at convex ones, square cuts at open edges,
// step joints where a sloped and an open edge are collinear. Written straight into a Kit's Buf like alt-academic-core-tile.js.
//
// Frame: caller's plan (x, z; y up). Edge i runs poly[i] -> poly[i+1].
import { capRoll } from './alt-academic-core-tile.js';

const TAU = Math.PI * 2;

// sloping tile region: u along the eave (unit t), v = horizontal distance up-slope (unit m) from the eave line through S at
// height e; region u0..u1, v in [vlo(u), vhi(u)]. barrel = { P, A, seg } corrugates the surface (pan/cap columns every P).
export function tileRegion(B, { S, t, m, e, s, u0, u1, vlo, vhi, barrel = null, brk = [], C = 0.4, texCols = 8, texRows = 8 }) {
  const N0 = [-m[0] * s, 1, -m[1] * s], nl = Math.hypot(...N0), N = N0.map((v) => v / nl);
  const T3 = [t[0], 0, t[1]], slen = Math.hypot(1, s);
  const A = barrel ? barrel.A : 0, Pp = barrel ? barrel.P : 0.3, seg = barrel ? barrel.seg : 1;
  const us = new Set([u0, u1, ...brk.filter((u) => u > u0 && u < u1)]);
  if (barrel) for (let u = Math.ceil(u0 / (Pp / seg)) * (Pp / seg); u < u1; u += Pp / seg) us.add(+u.toFixed(5));
  const U = [...us].sort((a, b) => a - b);
  const h = (u) => (A * (1 - Math.cos((TAU * u) / Pp))) / 2, dh = (u) => (A * Math.PI * Math.sin((TAU * u) / Pp)) / Pp;
  const pt = (u, v) => { const o = h(u); return [S[0] + t[0] * u + m[0] * v + N[0] * o, e + s * v + N[1] * o, S[1] + t[1] * u + m[1] * v + N[2] * o]; };
  const nr = (u) => { const d = dh(u), n = [N[0] - d * T3[0], N[1] - d * T3[1], N[2] - d * T3[2]], l = Math.hypot(...n); return n.map((x) => x / l); };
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
    const A0 = [ua, la], B0 = [ub, lb], B1 = [ub, Math.max(lb, hb)], A1 = [ua, Math.max(la, ha)];
    tri(A0, B0, B1); tri(A0, B1, A1);
  }
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], dot = (a, b) => a[0] * b[0] + a[1] * b[1];

// skirt round `poly`: eave e at the wall line, slope s, run R inward, overhang oh outward; edges whose index is in `open`
// get no slope. Writes tile faces (+ cap rolls on hips and the deck edge) into B; optional soffit/fascia/closure buffers.
// Returns { deck: inner ring, y: deck height, eo: eave height at the drip edge, outer: drip-edge ring }.
export function ringSkirt(B, poly, { e, s, R, oh = 0.45, open = new Set(), barrel = null, roll = 0.12, soffit = null, fascia = null, fh = 0.22, closure = null, closeY0 = null }) {
  const n = poly.length;
  let A = 0; for (let i = 0; i < n; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % n]; A += x0 * z1 - x1 * z0; }
  const sg = A > 0 ? 1 : -1;
  const E = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], d = sub(b, a), L = Math.hypot(d[0], d[1]), t = [d[0] / L, d[1] / L];
    const nn = [t[1] * sg, -t[0] * sg], op = open.has(i);
    E.push({ i, a, b, L, t, n: nn, c: dot(nn, a), oo: op ? 0 : oh, ii: op ? 0 : R, open: op });
  }
  // offset-line corner(s) at vertex j between edge j-1 (p) and edge j (q); off(e) = signed outward offset of that edge
  const corner = (j, off) => {
    const p = E[(j - 1 + n) % n], q = E[j], dp = off(p), dq = off(q);
    const det = p.n[0] * q.n[1] - p.n[1] * q.n[0];
    if (Math.abs(det) < 1e-6) { const v = poly[j]; return [[v[0] + p.n[0] * dp, v[1] + p.n[1] * dp], [v[0] + q.n[0] * dq, v[1] + q.n[1] * dq]]; }
    const c1 = p.c + dp, c2 = q.c + dq, x = (c1 * q.n[1] - c2 * p.n[1]) / det, z = (p.n[0] * c2 - q.n[0] * c1) / det;
    return [[x, z], [x, z]];
  };
  const OC = [], IC = [];
  for (let j = 0; j < n; j++) { OC.push(corner(j, (g) => g.oo)); IC.push(corner(j, (g) => -g.ii)); }
  const deckY = e + s * R, eo = e - s * oh;
  const deck = [], outer = [];
  for (let j = 0; j < n; j++) {
    for (const [arr, C] of [[deck, IC[j]], [outer, OC[j]]]) { arr.push(C[0]); if (Math.hypot(C[1][0] - C[0][0], C[1][1] - C[0][1]) > 1e-4) arr.push(C[1]); }
  }
  const rolls = [];
  for (const g of E) {
    const j0 = g.i, j1 = (g.i + 1) % n;
    const Os = OC[j0][1], Oe = OC[j1][0], Is = IC[j0][1], Ie = IC[j1][0];
    if (!g.open) {
      const S = [g.a[0] + g.n[0] * oh, g.a[1] + g.n[1] * oh], m = [-g.n[0], -g.n[1]], H = oh + R;
      const uo = (p) => dot(sub(p, g.a), g.t);
      const uOs = uo(Os), uIs = uo(Is), uOe = uo(Oe), uIe = uo(Ie);
      const lo = (u) => {
        let v = 0;
        if (uIs < uOs - 1e-6 && u < uOs) v = Math.max(v, (H * (uOs - u)) / (uOs - uIs));
        if (uIe > uOe + 1e-6 && u > uOe) v = Math.max(v, (H * (u - uOe)) / (uIe - uOe));
        return Math.min(v, H);
      };
      const hi = (u) => {
        let v = H;
        if (uIs > uOs + 1e-6) v = Math.min(v, Math.max(0, (H * (u - uOs)) / (uIs - uOs)));
        if (uIe < uOe - 1e-6) v = Math.min(v, Math.max(0, (H * (uOe - u)) / (uOe - uIe)));
        return v;
      };
      const u0 = Math.min(uOs, uIs), u1 = Math.max(uOe, uIe);
      if (u1 - u0 > 1e-3) tileRegion(B, { S, t: g.t, m, e: eo, s, u0, u1, vlo: lo, vhi: hi, barrel, brk: [uOs, uIs, uOe, uIe] });
      // hip roll at a convex start corner (previous edge sloped too)
      const p = E[(j0 - 1 + n) % n], cr = (p.t[0] * g.t[1] - p.t[1] * g.t[0]) * sg;
      if (!p.open && cr > 0) rolls.push([[Os[0], eo, Os[1]], [Is[0], deckY, Is[1]]]);
      rolls.push([[Is[0], deckY, Is[1]], [Ie[0], deckY, Ie[1]]]);
      if (soffit) soffit.q([g.a[0], eo - 0.04, g.a[1]], [g.b[0], eo - 0.04, g.b[1]], [Oe[0], eo - 0.04, Oe[1]], [Os[0], eo - 0.04, Os[1]]);
      if (fascia) fascia.q([Os[0], eo - fh, Os[1]], [Oe[0], eo - fh, Oe[1]], [Oe[0], eo + 0.02, Oe[1]], [Os[0], eo + 0.02, Os[1]], 1, 1, [[0, 0], [g.L, 0], [g.L, fh], [0, fh]]);
    } else if (closure) {
      const y0 = closeY0 ?? e - 0.6, pts = [[Os, Math.abs(dot(sub(Os, Is), g.t)) < 1e-4 ? deckY : eo], [Is, deckY], [Ie, deckY], [Oe, Math.abs(dot(sub(Oe, Ie), g.t)) < 1e-4 ? deckY : eo]];
      for (let k = 0; k + 1 < pts.length; k++) {
        const [pa, ya] = pts[k], [pb, yb] = pts[k + 1]; if (Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) < 1e-4) continue;
        const ua = dot(sub(pa, g.a), g.t), ub = dot(sub(pb, g.a), g.t);
        closure.q([pa[0], y0, pa[1]], [pb[0], y0, pb[1]], [pb[0], yb, pb[1]], [pa[0], ya, pa[1]], 1, 1, [[ua, y0], [ub, y0], [ub, yb], [ua, ya]]);
      }
    }
  }
  if (barrel && roll > 0) for (const [a, b] of rolls) capRoll(B, a, b, roll);
  return { deck, y: deckY, eo, outer };
}
