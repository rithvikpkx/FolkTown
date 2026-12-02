// academic-eng helper kit (me, and any later building off the st grid): hip roofs over any convex [x,z] polygon (each eave edge
// gets a planar tile face, clipped where another edge's face rises lower; a flat membrane top where the rise reaches topY),
// tile caps along the creases of a union of such roofs, and a generic rotated frame (origin + unit axis) for world-skewed wings.
// Lives in lib/ so the hotspot glob skips it.
import { fillPoly } from './common.js';
import { tube } from './g7-extras-kit.js';

const area = (r) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// Sutherland-Hodgman: keep the part of convex polygon P where f(p) <= 0 (f linear)
function clip(P, f) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], fa = f(a), fb = f(b);
    if (fa <= 0) out.push(a);
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
// edges of a convex ring with inward unit normals; dist_i(p) = inward distance from edge i's line
function edges(ring) {
  const sg = area(ring) > 0 ? 1 : -1;
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), u = [dx / L, dz / L];
    // with x right and z down (seen from above), a positive-area ring is clockwise on screen; inward = left of travel for that case
    const n = sg > 0 ? [-u[1], u[0]] : [u[1], -u[0]];
    return { a, b, u, n, L, d: (p) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] };
  });
}
// grow a convex ring outward by o (mitred)
export function grow(ring, o) {
  const E = edges(ring), m = ring.length;
  return ring.map((_, i) => {
    const e0 = E[(i - 1 + m) % m], e1 = E[i];
    const p0 = [e0.a[0] - e0.n[0] * o, e0.a[1] - e0.n[1] * o], p1 = [e1.a[0] - e1.n[0] * o, e1.a[1] - e1.n[1] * o];
    const den = e0.u[0] * e1.u[1] - e0.u[1] * e1.u[0]; if (Math.abs(den) < 1e-6) return p1;
    const t = ((p1[0] - p0[0]) * e1.u[1] - (p1[1] - p0[1]) * e1.u[0]) / den;
    return [p0[0] + e0.u[0] * t, p0[1] + e0.u[1] * t];
  });
}
// polygon (convex, world [x,z]) -> 3D fan with face up/down handled by caller orientation
function liftFan(buf, P, Y, uv) {
  for (let i = 1; i + 1 < P.length; i++) {
    const A = P[0], B = P[i], C = P[i + 1], a = [A[0], Y(A), A[1]], b = [B[0], Y(B), B[1]], c = [C[0], Y(C), C[1]];
    // face up: (b-a) x (c-a) must have +y
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
    if (up) buf.tri(a, b, c, uv(A), uv(B), uv(C)); else buf.tri(a, c, b, uv(A), uv(C), uv(B));
  }
}
// hip roof over convex ring: { eave, ov, pitch (deg), topY, skip?: edge indices that are gables (vertical gable walls drawn in wall buf) }
// tile uv: u along the eave (ku per m), v up the slope (kv per m). Returns { h(x,z), lines: [[x,y,z],[x,y,z]][] }.
export function polyHip(tile, top, ring, { eave, ov = 0, pitch = 30, topY = 1e9 }, ku = 1 / 4, kv = 1 / 5.92) {
  const R = ov ? grow(ring, ov) : ring, E = edges(R), k = Math.tan((pitch * Math.PI) / 180), cs = Math.cos((pitch * Math.PI) / 180);
  const dmax = (topY - eave) / k, faces = [];
  E.forEach((e, i) => {
    let P = R.slice();
    for (let j = 0; j < E.length && P.length >= 3; j++) if (j !== i) P = clip(P, (p) => e.d(p) - E[j].d(p));
    if (P.length >= 3) P = clip(P, (p) => e.d(p) - dmax);
    if (P.length < 3) return;
    faces.push({ i, P });
    if (tile) liftFan(tile, P, (p) => eave + e.d(p) * k, (p) => [((p[0] - e.a[0]) * e.u[0] + (p[1] - e.a[1]) * e.u[1]) * ku, (e.d(p) / cs) * kv]);
  });
  let F = R.slice(); for (const e of E) if (F.length >= 3) F = clip(F, (p) => dmax - e.d(p));
  const Yt = eave + dmax * k;
  if (top && F.length >= 3 && area(F) ** 2 > 1e-4) fillPoly(top, F, Yt, 0.3);
  // crease candidates: every edge of every face polygon that is not on the eave line
  const lines = [];
  for (const { i, P } of faces) for (let a = 0; a < P.length; a++) {
    const p = P[a], q = P[(a + 1) % P.length], e = E[i];
    if (e.d(p) < 1e-3 && e.d(q) < 1e-3) continue;
    lines.push([[p[0], eave + e.d(p) * k, p[1]], [q[0], eave + e.d(q) * k, q[1]]]);
  }
  const inside = (x, z) => E.every((e) => e.d([x, z]) >= -1e-6);
  const h = (x, z) => (inside(x, z) ? eave + Math.min(dmax, ...E.map((e) => e.d([x, z]))) * k : -1e9);
  return { h, lines, Y: Yt, ring: R };
}
// caps along real creases of a union of polyHip roofs (ridge/hip lines; segments ~1.5 m)
export function polyCaps(buf, roofs, r = 0.12) {
  const H = (x, z) => Math.max(...roofs.map((o) => o.h(x, z))), e = 0.3, seen = new Set();
  for (const Rf of roofs) for (const [a, b] of Rf.lines) {
    const key = [...a, ...b].map((v) => v.toFixed(1)).join(','), key2 = [...b, ...a].map((v) => v.toFixed(1)).join(',');
    if (seen.has(key) || seen.has(key2)) continue; seen.add(key);
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]), N = Math.max(1, Math.round(len / 1.5));
    let run = null;
    const flush = () => { if (run) { tube(buf, [run[0][0], run[0][1] + r * 0.35, run[0][2]], [run[1][0], run[1][1] + r * 0.35, run[1][2]], r, 6); run = null; } };
    for (let i = 0; i < N; i++) {
      const p = a.map((v, j) => v + ((b[j] - v) * i) / N), q = a.map((v, j) => v + ((b[j] - v) * (i + 1)) / N), m = a.map((v, j) => v + ((b[j] - v) * (i + 0.5)) / N);
      const Hm = H(m[0], m[2]);
      const crease = Hm <= m[1] + 0.03 && [[1, 0], [0, 1], [0.7, 0.7], [0.7, -0.7]].some(([dx, dz]) => H(m[0] + dx * e, m[2] + dz * e) + H(m[0] - dx * e, m[2] - dz * e) < 2 * Hm - 0.02);
      if (crease) { if (run) run[1] = q; else run = [p, q]; } else flush();
    }
    flush();
  }
}
// gable roof over a convex quad ring [A,B,C,D] with the ridge parallel to A->B (gable ends on B->C and D->A): tile slopes + gable
// triangles (wall buf). eave/ridge heights; ov overhang on the eaves side.
export function gableRoof(tile, wall, ring, { eave, ridge, ov = 0.4 }, ku = 1 / 4, kv = 1 / 5.92, kw = 1) {
  const [A, B, C, D] = ring, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const M0 = mid(D, A), M1 = mid(B, C), half = Math.hypot(D[0] - A[0], D[1] - A[1]) / 2, run = half + ov, rise = ridge - eave;
  const drop = (rise / half) * ov, ext = (p, m) => { const dx = p[0] - m[0], dz = p[1] - m[1], l = Math.hypot(dx, dz); return [p[0] + (dx / l) * ov, p[1] + (dz / l) * ov]; };
  const Ae = ext(A, M0), Be = ext(B, M1), Ce = ext(C, M1), De = ext(D, M0), L = Math.hypot(B[0] - A[0], B[1] - A[1]), sl = Math.hypot(run, rise + drop);
  const quad = (p, q, mq, mp) => {
    const a = [p[0], eave - drop, p[1]], b = [q[0], eave - drop, q[1]], c = [mq[0], ridge, mq[1]], d = [mp[0], ridge, mp[1]];
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
    const uv = [[0, 0], [L * ku, 0], [L * ku, sl * kv], [0, sl * kv]];
    if (up) tile.q(a, b, c, d, 1, 1, uv); else tile.q(b, a, d, c, 1, 1, [uv[1], uv[0], uv[3], uv[2]]);
  };
  quad(Ae, Be, M1, M0); quad(Ce, De, M0, M1);
  if (wall) for (const [p, q, m] of [[B, C, M1], [D, A, M0]]) {
    const w = Math.hypot(q[0] - p[0], q[1] - p[1]);
    wall.tri([p[0], eave, p[1]], [q[0], eave, q[1]], [m[0], ridge, m[1]], [0, eave * kw], [w * kw, eave * kw], [(w / 2) * kw, ridge * kw]);
  }
  return { ridgeLine: [[M0[0], ridge, M0[1]], [M1[0], ridge, M1[1]]] };
}
// rotated frame: origin O, unit axis a (g), b = a rotated so (a, b) has the same handedness as (x, z)->(V-ish); b points 90 deg
// clockwise from a when seen from above with z down (i.e. b = [a[1], -a[0]]).
export function frame(O, a) {
  const L = Math.hypot(a[0], a[1]), g = [a[0] / L, a[1] / L], b = [g[1], -g[0]];
  const P = (u, v) => [O[0] + u * g[0] + v * b[0], O[1] + u * g[1] + v * b[1]];
  const inv = (x, z) => { const dx = x - O[0], dz = z - O[1]; return [dx * g[0] + dz * g[1], dx * b[0] + dz * b[1]]; };
  return { P, inv, R: (ring) => ring.map(([u, v]) => P(u, v)), rect: (u0, u1, v0, v1) => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)] };
}
