// Cheap Lafayette massing (team context). Owner decision, 5 Dec 2026: nothing east of the Wabash needs detail, so every footprint
// there gets the cheapest exterior that still has the right height, roof form and wall colour. One prism per footprint, faced
// with a one-bay x one-storey window texture (farTex), a parapet and coping or a hip / gable roof, and the whole cluster merged
// per material: one draw per wall colour, plus membrane, coping, shingle, plinth (and dome) for the lot. Lives in lib/ so the
// hotspot glob does not register it.
//
//   export async function build(G) { return cluster('ctx-l-downtown', G, [
//     { way: 'way/283537186', ring: [[x, z] ...], top: 13, roof: 'flat' | 'hip' | 'gable', wall: 'red', fh: 4.0, bay: 3.0 },
//     { way: ..., dome: { r: 7, drum: 8, h: 30 } },   // drum + elongated dome + lantern on a flat roof (the courthouse)
//   ]); }
//
// Terrain: each footprint sits on the median ground round its walls (no flattening, so a downtown row on Main Street's grade
// steps with the street); a concrete plinth runs down to the lowest ground under the walls. Pitched roofs need a 4-point ring.
import { kit, farTex } from './g5-farwest-kit.js';
import { DoubleSide } from 'three';
import { std } from './common.js';

// wall colour -> [wall hex, window-frame hex]
const WALL = {
  red: ['#8c4434', '#d8d0c0'], brown: ['#6c4636', '#cfc6b4'], tan: ['#a8845e', '#e4dccb'], buff: ['#c2a77c', '#ece6d8'],
  lime: ['#cdc2a6', '#e8e2d2'], grey: ['#a3a19b', '#dcdad2'], white: ['#dcd8cc', '#f2f0ea'], siding: ['#d4cdb9', '#f2f0ea'],
  beige: ['#bfb39b', '#ece6d8'], dark: ['#4d4844', '#bdb7aa'], metal: ['#b8bcbd', '#8d9295'], blue: ['#6f8291', '#dcdcd6'],
};
const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// minimum-area oriented rectangle round a ring (rotating the hull edges), CCW
function obb(ring) {
  const p = [...ring].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  const h = lo.slice(0, -1).concat(up.slice(0, -1));
  let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [-u[1], u[0]];
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (const q of h) { const s = q[0] * u[0] + q[1] * u[1], t = q[0] * v[0] + q[1] * v[1]; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    const A = (s1 - s0) * (t1 - t0);
    if (!best || A < best.A) best = { A, r: [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map(([s, t]) => [u[0] * s + v[0] * t, u[1] * s + v[1] * t]) };
  }
  return area(best.r) > 0 ? best.r : best.r.reverse();
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
// triangle a b c, flipped if its normal points away from `want` ([x, y, z])
function tri(buf, a, b, c, ua, ub, uc, want) {
  const u = sub(b, a), v = sub(c, a), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0) buf.tri(a, c, b, ua, uc, ub); else buf.tri(a, b, c, ua, ub, uc);
}

export function cluster(id, G, items) {
  const T = G?.terrain && !G.terrain.flat && G.terrain.heightAt ? G.terrain : null;
  const used = [...new Set(items.map((it) => it.wall || 'red'))];
  const mats = {
    shingle: std({ color: 0x4a4644, roughness: 0.95, side: DoubleSide }) /* seen from under the eaves too */, plinth: std({ color: 0x8c8880, roughness: 0.95 }),
    domeM: std({ color: 0x6f7e78, roughness: 0.6, metalness: 0.3 }),
  };
  used.forEach((w, k) => {
    const [wall, frame] = Array.isArray(w) ? w : WALL[w] || WALL.red;
    mats['w' + k] = std({ map: farTex({ wall, frame, win: '#2c3640', bay: 3, storey: 3.4, ww: 1.3, wh: 1.7, sill: 0.9, seed: 3 + k }), roughness: 0.9 });
  });
  const K = kit(id, mats, { FAR: 1e9 }), { B } = K;
  const solids = [], replaces = [], stats = { buildings: items.length };
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;

  for (const it of items) {
    const ring = area(it.ring) > 0 ? it.ring : [...it.ring].reverse(), wb = B['w' + used.indexOf(it.wall || 'red')];
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    // ground: median and lowest round the walls
    let base = 0, lo = 0;
    if (T) {
      const hs = [];
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length], n = Math.max(1, Math.min(32, Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)));
        for (let k = 0; k < n; k++) hs.push(T.heightAt(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n));
      }
      hs.sort((a, b) => a - b); base = hs[hs.length >> 1]; lo = hs[0];
    }
    // pitched roofs sit on the ring when it has 4 points, else on its oriented bounding box when that is a close fit
    let rr = null;
    if (it.roof === 'hip' || it.roof === 'gable') { rr = ring.length === 4 ? ring : obb(ring); if (ring.length !== 4 && area(ring) / area(rr) < (it.fit ?? 0.78)) rr = null; }
    const pitched = !!rr;
    const rise = pitched ? Math.min(it.rise ?? 3.2, it.top / 3) : 0, eave = it.top - rise, para = pitched ? 0 : (it.para ?? 0.9);
    const wallTop = eave - para, fh0 = it.fh ?? 3.4, n = Math.max(1, Math.round((wallTop - 0.2) / fh0)), fh = wallTop / n;
    const Y = (y) => base + y;
    // walls: u = bays, v = storeys; the parapet band maps to the plain strip above the window in the tile
    for (const f of K.ringFaces(ring, 0.3)) {
      const nb = Math.max(1, Math.round(f.L / (it.bay ?? 3.2))), su = nb / f.L;
      const P = (s, y) => f.P(s, Y(y), 0);
      wb.q(P(0, 0), P(f.L, 0), P(f.L, wallTop), P(0, wallTop), 1, 1, [[0, 0], [f.L * su, 0], [f.L * su, n], [0, n]]);
      if (para > 0) wb.q(P(0, wallTop), P(f.L, wallTop), P(f.L, eave), P(0, eave), 1, 1, [[0, 0.86], [f.L * su, 0.86], [f.L * su, 0.96], [0, 0.96]]);
      if (base - lo > 0.05) B.plinth.q(P(0, lo - base - 0.6), P(f.L, lo - base - 0.6), P(f.L, 0.02), P(0, 0.02), 0.3, 0.3);
    }
    if (!pitched) {
      K.flatRoof(ring, Y(wallTop + 0.05), { ph: para - 0.05, t: 0.3, far: false });
    } else {
      // 4-point ring: the ridge runs along the longer pair of opposite edges
      const c = rr.map(([x, z]) => [x, z]), L = (i) => Math.hypot(c[(i + 1) % 4][0] - c[i][0], c[(i + 1) % 4][1] - c[i][1]);
      const s = L(0) + L(2) >= L(1) + L(3) ? 0 : 1; // edges s and s+2 are the long (eave) sides
      const A = c[s], Bc = c[(s + 1) % 4], C = c[(s + 2) % 4], D = c[(s + 3) % 4]; // eave A-B and C-D; ends B-C and D-A
      const mBC = [(Bc[0] + C[0]) / 2, (Bc[1] + C[1]) / 2], mDA = [(D[0] + A[0]) / 2, (D[1] + A[1]) / 2];
      const ax = [mBC[0] - mDA[0], mBC[1] - mDA[1]], al = Math.hypot(ax[0], ax[1]), w = (L(s + 1) + L((s + 3) % 4)) / 2;
      const hin = it.roof === 'hip' ? Math.min(w / 2, al / 2 - 0.5) : 0, ov = 0.4;
      const R0 = [mDA[0] + (ax[0] / al) * hin, mDA[1] + (ax[1] / al) * hin], R1 = [mBC[0] - (ax[0] / al) * hin, mBC[1] - (ax[1] / al) * hin];
      // eave corners pushed out by the overhang (and dropped along the slope)
      const cx = (A[0] + Bc[0] + C[0] + D[0]) / 4, cz = (A[1] + Bc[1] + C[1] + D[1]) / 4;
      const out = (p, k) => { const dx = p[0] - cx, dz = p[1] - cz, d = Math.hypot(dx, dz) || 1; return [p[0] + (dx / d) * ov * k, p[1] + (dz / d) * ov * k]; };
      const ye = Y(eave) - ov * (rise / Math.max(1, w / 2)), yr = Y(eave + rise), v3 = (p, y) => [p[0], y, p[1]], up = [0, 1, 0];
      const [a, b, cc, d] = [A, Bc, C, D].map((p) => out(p, 1.41));
      const q = (p0, p1, p2, p3) => { tri(B.shingle, p0, p1, p2, [0, 0], [1, 0], [1, 1], up); tri(B.shingle, p0, p2, p3, [0, 0], [1, 1], [0, 1], up); };
      q(v3(a, ye), v3(b, ye), v3(R1, yr), v3(R0, yr)); q(v3(cc, ye), v3(d, ye), v3(R0, yr), v3(R1, yr));
      if (it.roof === 'hip') { tri(B.shingle, v3(b, ye), v3(cc, ye), v3(R1, yr), [0, 0], [1, 0], [0.5, 1], up); tri(B.shingle, v3(d, ye), v3(a, ye), v3(R0, yr), [0, 0], [1, 0], [0.5, 1], up); }
      else for (const [p, r, m] of [[[Bc, C], R1, mBC], [[D, A], R0, mDA]]) { // gable ends in the wall colour (plain strip)
        const o = [m[0] - cx, 0, m[1] - cz];
        tri(wb, v3(p[0], Y(eave)), v3(p[1], Y(eave)), v3(r, yr), [0, 0.86], [1, 0.86], [0.5, 0.96], o);
      }
    }
    if (it.dome) { // drum, elongated dome and a lantern, centred on the footprint (or it.dome.at)
      const d = it.dome, [dx, dz] = d.at || [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
      const yb = Y(it.top), N = 16;
      K.cyl(wb, dx, dz, d.r, yb, yb + d.drum, N);
      const prof = Array.from({ length: 7 }, (_, k) => { const t = (k / 6) * Math.PI / 2; return [d.r * 0.95 * Math.cos(t), yb + d.drum + d.h * Math.sin(t)]; });
      for (let k = 0; k + 1 < prof.length; k++) K.cyl(B.domeM, dx, dz, prof[k][0], prof[k][1], prof[k + 1][1], N, Math.max(0.3, prof[k + 1][0]));
      const yl = yb + d.drum + d.h; K.cyl(B.domeM, dx, dz, d.r * 0.18, yl, yl + d.r * 0.6, 8); K.cyl(B.domeM, dx, dz, 0.4, yl + d.r * 0.6, yl + d.r * 0.6 + 4.5, 6, 0.1);
    }
    solids.push({ poly: ring, topY: Y(it.top), baseY: lo - 2 });
    replaces.push(it.way);
  }
  const h = K.finish({ solids, centre: [(x0 + x1) / 2, (z0 + z1) / 2], stats });
  return { ...h, terrainAware: true, replaces };
}
