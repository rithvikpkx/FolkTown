// alt/airport architecture helpers: wall frames, walls with openings (reveals, metre uvs), steel-sash and storefront
// windows, boxes in wall coordinates. Used by airport-terminal / airport-tower / airport-niswonger / airport-hangars.
// Lives in lib/ so the hotspot glob skips it.
import { inPoly } from './common.js';

/**
 * Horizontal wall frame along A -> B ([x, z]). u runs along the wall from A (metres), y is world height, d is the offset
 * along the outward normal n = (t.z, -t.x) (positive = outside). P(u, y, d) -> [x, y, z].
 */
export function frame(A, B) {
  const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz) || 1, t = [dx / L, dz / L], n = [t[1], -t[0]];
  const P = (u, y, d = 0) => [A[0] + t[0] * u + n[0] * d, y, A[1] + t[1] * u + n[1] * d];
  return { A, B, L, t, n, P, N: [n[0], 0, n[1]], T: [t[0], 0, t[1]] };
}

/** frames for every edge of a closed polygon, each oriented so its normal points out of the polygon */
export function polyFrames(poly) {
  const ring = poly.length > 2 && poly[0][0] === poly[poly.length - 1][0] && poly[0][1] === poly[poly.length - 1][1] ? poly.slice(0, -1) : poly;
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];
    let F = frame(a, b); const m = F.P(F.L / 2, 0, 0.25);
    if (inPoly(m[0], m[2], ring)) F = frame(b, a);
    return F;
  });
}

/** quad a,b,c,d (in order around the face), wound so its normal points along nrm; uv = 4 [u,v] or undefined */
export function qn(gb, a, b, c, d, nrm, color, uv) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * nrm[0] + ny * nrm[1] + nz * nrm[2] >= 0) uv ? gb.quad(a, b, c, d, color, uv[0], uv[1], uv[2], uv[3]) : gb.quad(a, b, c, d, color);
  else uv ? gb.quad(a, d, c, b, color, uv[0], uv[3], uv[2], uv[1]) : gb.quad(a, d, c, b, color);
}

/**
 * Box in wall coordinates: u in [ua, ub], y in [ya, yb], d in [da, db]. Faces: front (d = db), sides, top; back/bottom
 * optional. uvs in metres * s.
 */
export function wbox(gb, F, ua, ub, ya, yb, da, db, color, o = {}) {
  const P = F.P, N = F.N, T = F.T, s = o.s ?? 1, U = (a, b) => [a * s, b * s];
  if (o.front !== false) qn(gb, P(ua, ya, db), P(ub, ya, db), P(ub, yb, db), P(ua, yb, db), N, color, [U(ua, ya), U(ub, ya), U(ub, yb), U(ua, yb)]);
  if (o.back) qn(gb, P(ua, ya, da), P(ub, ya, da), P(ub, yb, da), P(ua, yb, da), [-N[0], 0, -N[2]], color, [U(ua, ya), U(ub, ya), U(ub, yb), U(ua, yb)]);
  if (o.sides !== false) {
    qn(gb, P(ua, ya, da), P(ua, ya, db), P(ua, yb, db), P(ua, yb, da), [-T[0], 0, -T[2]], color, [U(da, ya), U(db, ya), U(db, yb), U(da, yb)]);
    qn(gb, P(ub, ya, da), P(ub, ya, db), P(ub, yb, db), P(ub, yb, da), T, color, [U(da, ya), U(db, ya), U(db, yb), U(da, yb)]);
  }
  if (o.top !== false) qn(gb, P(ua, yb, da), P(ub, yb, da), P(ub, yb, db), P(ua, yb, db), [0, 1, 0], color, [U(ua, da), U(ub, da), U(ub, db), U(ua, db)]);
  if (o.bottom) qn(gb, P(ua, ya, da), P(ub, ya, da), P(ub, ya, db), P(ua, ya, db), [0, -1, 0], color, [U(ua, da), U(ub, da), U(ub, db), U(ua, db)]);
}

/**
 * Wall face on F from u0..u1, y0..y1 with rectangular openings [{u0,u1,v0,v1}] (absolute y) cut out; reveals of depth
 * `reveal` line every opening. uv = ((u + uOff) * su, y * sv). `d` offsets the face plane.
 */
export function wallHoles(gb, F, u0, u1, y0, y1, holes = [], o = {}) {
  const c = o.color || [1, 1, 1], su = o.su ?? 0.5, sv = o.sv ?? 1, uo = o.uOff ?? 0, d = o.d ?? 0, rev = o.reveal ?? 0;
  const H = holes.filter((h) => h.u1 > u0 && h.u0 < u1 && h.v1 > y0 && h.v0 < y1);
  const xs = [...new Set([u0, u1, ...H.flatMap((h) => [Math.max(u0, h.u0), Math.min(u1, h.u1)])])].sort((a, b) => a - b);
  const UV = (u, y) => [(u + uo) * su, y * sv];
  const face = (a, b, ya, yb) => qn(gb, F.P(a, ya, d), F.P(b, ya, d), F.P(b, yb, d), F.P(a, yb, d), F.N, c, [UV(a, ya), UV(b, ya), UV(b, yb), UV(a, yb)]);
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1]; if (b - a < 1e-4) continue;
    const m = (a + b) / 2, hs = H.filter((h) => h.u0 <= m && h.u1 >= m).sort((p, q) => p.v0 - q.v0);
    let y = y0;
    for (const h of hs) { if (h.v0 > y + 1e-4) face(a, b, y, Math.min(h.v0, y1)); y = Math.max(y, h.v1); }
    if (y < y1 - 1e-4) face(a, b, y, y1);
  }
  if (rev > 0) for (const h of H) {
    const a = Math.max(u0, h.u0), b = Math.min(u1, h.u1), ya = Math.max(y0, h.v0), yb = Math.min(y1, h.v1), P = F.P, d1 = d - rev;
    qn(gb, P(a, ya, d), P(a, ya, d1), P(a, yb, d1), P(a, yb, d), F.T, c, [UV(0, ya), UV(rev, ya), UV(rev, yb), UV(0, yb)]);
    qn(gb, P(b, ya, d), P(b, ya, d1), P(b, yb, d1), P(b, yb, d), [-F.T[0], 0, -F.T[2]], c, [UV(0, ya), UV(rev, ya), UV(rev, yb), UV(0, yb)]);
    if (ya > y0 + 1e-3) qn(gb, P(a, ya, d), P(b, ya, d), P(b, ya, d1), P(a, ya, d1), [0, 1, 0], c, [UV(a, 0), UV(b, 0), UV(b, rev), UV(a, rev)]);
    qn(gb, P(a, yb, d), P(b, yb, d), P(b, yb, d1), P(a, yb, d1), [0, -1, 0], c, [UV(a, 0), UV(b, 0), UV(b, rev), UV(a, rev)]);
  }
}

/**
 * Glazed opening: glass pane at depth `dep` behind the wall face, plus frame / mullion / transom bars (boxes in front of
 * the glass). cols = number of lights across; tr = transom heights (absolute y). gbF gets bars (vertex colour fc), gbG the glass.
 */
export function sash(gbF, gbG, F, h, o = {}) {
  const dep = o.dep ?? 0.12, bar = o.bar ?? 0.05, fc = o.fc || [0.8, 0.8, 0.78], dg = -dep, df = dg + (o.fd ?? 0.05);
  const { u0, u1, v0, v1 } = h, P = F.P;
  qn(gbG, P(u0, v0, dg), P(u1, v0, dg), P(u1, v1, dg), P(u0, v1, dg), F.N, null);
  const fb = o.frame ?? bar * 1.3;
  wbox(gbF, F, u0, u1, v0, v0 + fb, dg - 0.01, df, fc, { sides: false });
  wbox(gbF, F, u0, u1, v1 - fb, v1, dg - 0.01, df, fc, { sides: false, top: false, bottom: true });
  wbox(gbF, F, u0, u0 + fb, v0, v1, dg - 0.01, df, fc, { top: false });
  wbox(gbF, F, u1 - fb, u1, v0, v1, dg - 0.01, df, fc, { top: false });
  const cols = o.cols ?? Math.max(1, Math.round((u1 - u0) / 0.9));
  for (let k = 1; k < cols; k++) { const u = u0 + ((u1 - u0) * k) / cols, w = (o.major && k % o.major === 0 ? bar * 1.8 : bar) / 2; wbox(gbF, F, u - w, u + w, v0, v1, dg - 0.01, df, fc, { top: false }); }
  for (const y of o.tr || []) wbox(gbF, F, u0, u1, y - bar / 2, y + bar / 2, dg - 0.01, df, fc, { sides: false });
}
