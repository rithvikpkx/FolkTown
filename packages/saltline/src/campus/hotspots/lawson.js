// Lawson Computer Science Building (OSM way/159752222), generated in code at its true position (centre ~(-248, -55)).
// build(G, zone) -> { id: 'lawson', group, solids, stats }.
// Facts used (docs/hifi/g3-southwest.md; photos reference/hifi/lawson; OSM footprint; no Google tiles here):
//  - 3-storey red-brown brick wings on a limestone base with thin limestone coping (~15 m), punched windows with limestone sills.
//  - Corner entrance pavilion on the SE chamfer facing the intersection, all pale limestone: recessed glass entrance up a flight of
//    steps, a curved cantilevered canopy band lettered "LAWSON COMPUTER SCIENCE BUILDING", a 2nd-floor ribbon window under an incised
//    arch, a set-back 3rd-floor block and a taller square limestone tower block on top (~19 m).
//  - South wing: a curved mullioned glass bay cantilevered across the 3rd floor (the OSM bump at x -259..-250).
//  - East wing: a curved dark-glass curtain-wall tower (the OSM bulge at z -38..-57); beyond it, punched windows and horizontal
//    limestone bars on the top floor.
// LOD: near (< FAR m) full detail; far = textured prisms (< 1k tris).
import { Group } from 'three';
import { Kit, pbr, flat, glassMat, wallEdges, lodRoot, cv, ctex, hasDOM, bayTexture } from './lib/g3-southwest-kit.js';

const ID = 'lawson', C = [-248, -55], FAR = 250;
// brick footprint (OSM, with the pavilion chamfer and the glass-tower bulge as straight chords)
const FP = [[-263.9, -15.0], [-244.8, -15.0], [-244.8, -13.9], [-239.1, -13.9], [-232.3, -22.3], [-232.4, -26.0], [-233.6, -25.9], [-233.6, -37.7], [-233.6, -56.7], [-233.5, -97.5], [-238.7, -97.5], [-238.7, -99.3], [-243.6, -99.3], [-243.6, -97.4], [-261.5, -97.4], [-261.6, -37.6], [-263.9, -37.6]];
const Y_PAR = 15.0, Y_ROOF = 14.5, FLOORS = [[1.25, 3.45], [5.7, 7.9], [10.3, 12.5]];
const SB = 1 / 1.74, SVB = 1 / 0.87;
// pavilion frame: centre on the chamfer, tangent T (towards the east wing), outward normal N
const PA = [-239.1, -13.9], PB = [-232.3, -22.3], PC = [(PA[0] + PB[0]) / 2, (PA[1] + PB[1]) / 2];
const PL = Math.hypot(PB[0] - PA[0], PB[1] - PA[1]), T = [(PB[0] - PA[0]) / PL, (PB[1] - PA[1]) / PL], N = [-T[1], T[0]];
const Lp = (t, d) => [PC[0] + T[0] * t + N[0] * d, PC[1] + T[1] * t + N[1] * d];
// glass tower arc (east bulge) and south glass bay
const TW = { c: [-256.4, -47.2], r: 24.7, z0: -37.7, z1: -56.7, top: 16.0 };
const BAY = { x0: -260.0, x1: -249.4, z: -15.0, bulge: 2.4, y0: 9.4, y1: 13.4 };

function lettering() {
  if (!hasDOM) return null;
  const c = cv(1024, 96), g = c.getContext('2d');
  g.fillStyle = '#ddd6c6'; g.fillRect(0, 0, 1024, 96);
  g.fillStyle = '#4a4741'; g.font = 'bold 34px "Trajan Pro", Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('LAWSON  COMPUTER  SCIENCE  BUILDING', 512, 40);
  return ctex(c);
}

function mats() {
  const stone = pbr('hifi/math/concrete', { color: 0xf0e8d6, ns: 0.25 });
  const M = {
    brick: pbr('hifi/math/brick-dark', { color: 0x5f3537, ns: 0.9 }),
    stone,
    glass: glassMat({ color: 0x3f5868, roughness: 0.06, metalness: 0.7 }),
    tglass: glassMat({ color: 0x10161c, roughness: 0.04, metalness: 0.85 }),
    frame: flat(0xe9e9e6, { roughness: 0.5, metalness: 0.2 }), silver: flat(0xb9bdc1, { roughness: 0.35, metalness: 0.7 }),
    door: glassMat({ color: 0x2b3640, roughness: 0.06, metalness: 0.6 }), roof: flat(0x9a9b98, { roughness: 0.95 }),
    rail: flat(0xc8cacc, { roughness: 0.3, metalness: 0.8 }), pave: flat(0xa7695a, { roughness: 0.95 }), shrub: flat(0x3a5a2c, { roughness: 1 }), mulch: flat(0x4a3428, { roughness: 1 }), walk: flat(0xbdbab2, { roughness: 0.95 }),
    farStone: flat(0xe2dbcb), farGlass: flat(0x1c242c, { roughness: 0.3 }),
  };
  const Std = stone.constructor;
  M.canopy = hasDOM ? new Std({ map: lettering(), roughness: 0.85 }) : stone;
  M.far = hasDOM ? new Std({ map: bayTexture({ wall: '#553034', win: '#33404a', frame: '#d8d2c4', wx: [0.38, 0.62], wy: [0.28, 0.78], band: { color: '#d8d0bf', y0: 0, y1: 0.08 } }), roughness: 0.9 }) : flat(0x7a3a32);
  return M;
}

const win = (uc, w, v0, v1, o = {}) => ({ u0: uc - w / 2, u1: uc + w / 2, v0, v1, depth: 0.2, glass: 'glass', frame: 'frame', fw: 0.05, recessMat: 'brick', sill: { mat: 'stone', h: 0.12, out: 0.06, ext: 0.06 }, ...o });
const evenly = (L, n, m) => Array.from({ length: n }, (_, k) => (n === 1 ? L / 2 : m + ((L - 2 * m) * k) / (n - 1)));

// windows for a brick edge; returns { ops, bars:[u] }
function facade(e) {
  const L = e.L, [nx, nz] = e.n, ax = (e.a[0] + e.b[0]) / 2;
  if (L < 2.5) return { ops: [], bars: [] };
  const n = Math.max(1, Math.floor((L - 1.2) / 3.4)), us = evenly(L, n, (L - (n - 1) * 3.4) / 2), ops = [], bars = [];
  const isSouth = nz > 0.9 && ax < -244, isEastN = nx > 0.9 && e.a[1] < -56 && L > 20;
  const P = (u) => [e.a[0] + ((e.b[0] - e.a[0]) * u) / L, e.a[1] + ((e.b[1] - e.a[1]) * u) / L];
  for (const u of us) {
    const [x] = P(u);
    ops.push(win(u, 1.7, FLOORS[0][0], FLOORS[0][1], { mull: [0.5], tran: [0.7] }));
    ops.push(win(u, 1.0, FLOORS[1][0], FLOORS[1][1], { tran: [0.7] }));
    if (isSouth && x > BAY.x0 - 0.6 && x < BAY.x1 + 0.6) continue; // the glass bay occupies the 3rd floor
    if (isEastN && Math.round(u / 3.4) % 2 === 1) { bars.push(u); continue; } // limestone bars instead of windows
    ops.push(win(u, 1.0, FLOORS[2][0], FLOORS[2][1], { tran: [0.7] }));
  }
  return { ops, bars };
}

function nearKit(M) {
  const K = new Kit(M);
  // ---------------- brick wings ----------------
  const E = wallEdges(FP).filter((e) => !(Math.abs(e.a[0] - PA[0]) + Math.abs(e.a[1] - PA[1]) < 0.01 || Math.abs(e.b[0] - PA[0]) + Math.abs(e.b[1] - PA[1]) < 0.01) || e.L < 3 || Math.abs(e.n[0] * N[0] + e.n[1] * N[1]) < 0.95)
    .filter((e) => !(Math.abs(e.a[0] + 233.6) < 0.05 && Math.abs(e.b[0] + 233.6) < 0.05 && Math.min(e.a[1], e.b[1]) < -55 && Math.max(e.a[1], e.b[1]) > -39));
  for (const e of E) {
    const f = facade(e);
    const W = K.wall(e.a, e.b, { y0: 0, y1: Y_PAR, ops: f.ops, mat: 'brick', su: SB, sv: SVB, normal: e.n });
    for (const u of f.bars) { const p = W.P(u - 0.9, 0, 0), q = W.P(u + 0.9, 0, 0.06); K.box('stone', Math.min(p[0], q[0]), 11.2, Math.min(p[2], q[2]), Math.max(p[0], q[0]), 11.55, Math.max(p[2], q[2]), { s: 0.5 }); }
  }
  // limestone base, floor band, coping, roof
  const RING = FP;
  K.band('stone', RING, 0, 0.85, 0.05, { s: 0.5, bottom: false });
  K.band('stone', RING, 4.3, 4.55, 0.04, { s: 0.5 });
  K.band('stone', RING, Y_PAR - 0.15, Y_PAR + 0.12, 0.08, { s: 0.5 });
  K.band('brick', RING, Y_ROOF, Y_PAR + 0.12, -0.3, { top: true, bottom: false });
  K.cap('roof', RING, Y_ROOF, 0.5);
  for (const [x, z] of [[-250, -60], [-245, -80], [-255, -40]]) K.box('silver', x - 1.5, Y_ROOF, z - 1.0, x + 1.5, Y_ROOF + 1.4, z + 1.0, { skip: ['bottom'] });

  // ---------------- south wing glass bay (3rd floor, cantilevered, curved in plan) ----------------
  {
    const n = 14, pts = [];
    for (let i = 0; i <= n; i++) { const f = i / n, x = BAY.x0 + (BAY.x1 - BAY.x0) * f, b = BAY.bulge * Math.sin(Math.PI * f) ** 0.6; pts.push([x, BAY.z + b + 0.02]); }
    const G = K.b('glass'), S = K.b('silver'), y0 = BAY.y0, y1 = BAY.y1, g0 = y0 + 0.35, g1 = y1 - 0.35;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1];
      G.q([a[0], g0, a[1]], [b[0], g0, b[1]], [b[0], g1, b[1]], [a[0], g1, a[1]], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      for (const [ya, yb] of [[y0, g0], [g1, y1]]) S.q([a[0], ya, a[1]], [b[0], ya, b[1]], [b[0], yb, b[1]], [a[0], yb, a[1]]);
      for (const y of [y0, y1]) S.q([a[0], y, BAY.z], [b[0], y, BAY.z], [b[0], y, b[1]], [a[0], y, a[1]]);
      K.obox('frame', [a[0] - 0.03, a[1]], [a[0] + 0.03, a[1]], 0.12, g0, g1);
    }
    K.obox('frame', [pts[n][0] - 0.03, pts[n][1]], [pts[n][0] + 0.03, pts[n][1]], 0.12, g0, g1);
    for (let i = 0; i < n; i++) K.obox('frame', pts[i], pts[i + 1], 0.08, 11.85, 11.92);
    for (let i = 0; i < n; i++) K.obox('stone', [pts[i][0], pts[i][1] + 0.08], [pts[i + 1][0], pts[i + 1][1] + 0.08], 0.16, y0 - 0.3, y0, { s: 0.5 }); // soffit edge
    { const B = K.b('stone'); for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1]; B.q([a[0], y0 - 0.3, a[1] + 0.16], [a[0], y0 - 0.3, BAY.z], [b[0], y0 - 0.3, BAY.z], [b[0], y0 - 0.3, b[1] + 0.16]); } }
  }

  // ---------------- east glass tower (curved dark curtain wall) ----------------
  {
    const { c, r, z0, z1, top } = TW, a0 = Math.asin((z0 - c[1]) / r), a1 = Math.asin((z1 - c[1]) / r), n = 16, pts = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
    const G = K.b('tglass'), S = K.b('silver');
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1];
      G.q([a[0], 0.6, a[1]], [b[0], 0.6, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      for (const y of [4.45, 9.1, 13.75]) K.obox('silver', a, b, 0.14, y - 0.18, y + 0.18, { off: 0.04 });
      for (const y of [2.4, 6.8, 11.4]) K.obox('silver', a, b, 0.08, y - 0.03, y + 0.03, { off: 0.03 });
      K.obox('silver', a, b, 0.5, top, top + 0.35, { off: 0.1 });
      S.q([a[0], top, a[1]], [b[0], top, b[1]], [-233.6, top, b[1]], [-233.6, top, a[1]]);
      K.obox('stone', a, b, 0.2, 0, 0.6, { off: 0.05, s: 0.5 });
    }
    for (let i = 0; i <= n; i++) { const p = pts[i], t = [0, 0.04]; K.obox('silver', [p[0] - t[0], p[1] - t[1]], [p[0] + t[0], p[1] + t[1]], 0.14, 0.6, top, { off: 0 }); }
    // tower stands proud of the parapet: its back wall above the brick
    K.b('brick').q([-233.6, Y_PAR, z0], [-233.6, Y_PAR, z1], [-233.6, top + 0.35, z1], [-233.6, top + 0.35, z0]);
  }

  // ---------------- corner entrance pavilion ----------------
  const pbox = (mat, t0, t1, d0, d1, y0, y1, s = 0.5) => K.obox(mat, Lp(t0, (d0 + d1) / 2), Lp(t1, (d0 + d1) / 2), d1 - d0, y0, y1, { s });
  const HW = 6.2, DF = 0.8;
  // platform, steps, cheek walls, side piers, storefront, soffit
  pbox('stone', -HW, HW, -0.6, 1.9, 0, 0.9);
  K.steps('stone', Lp(0, 1.9 + 6 * 0.35), [-N[0], -N[1]], 10.4, 6, 0.15, 0.35);
  for (const s of [-1, 1]) { pbox('stone', s * HW - 0.45, s * HW + 0.45, -0.6, 4.2, 0, 1.25); pbox('stone', s < 0 ? -HW : 5.1, s < 0 ? -5.1 : HW, -0.6, DF, 0.9, 4.6); }
  {
    const a = Lp(-5.1, -0.5), b = Lp(5.1, -0.5), L = 10.2;
    const ops = [{ u0: 0.15, u1: L - 0.15, v0: 0.9, v1: 4.45, depth: 0.12, glass: 'door', frame: 'frame', fw: 0.08, mull: [0.12, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875], tran: [0.66], recessMat: 'frame' }];
    K.wall(a, b, { y0: 0.9, y1: 4.6, ops, mat: 'stone', su: 0.5, sv: 0.5, normal: N });
    const B = K.b('stone'), q = (t0, d0, t1, d1, y) => { const p0 = Lp(t0, d0), p1 = Lp(t1, d0), p2 = Lp(t1, d1), p3 = Lp(t0, d1); B.q([p0[0], y, p0[1]], [p1[0], y, p1[1]], [p2[0], y, p2[1]], [p3[0], y, p3[1]]); };
    q(-HW, -0.6, HW, DF, 4.6);
    // handrails
    for (const t of [-2.6, 2.6, -4.9, 4.9]) { for (const d of [2.0, 4.0]) { const p = Lp(t, d); K.box('rail', p[0] - 0.03, d < 3 ? 0.9 : 0.3, p[1] - 0.03, p[0] + 0.03, (d < 3 ? 0.9 : 0.3) + 0.95, p[1] + 0.03); } K.obox('rail', Lp(t - 0.03, 2.0), Lp(t + 0.03, 2.0), 0.06, 1.8, 1.86); }
  }
  // curved canopy band (lettered)
  {
    const n = 24, tc = 6.9, dmax = 3.1, pts = [];
    for (let i = 0; i <= n; i++) { const t = -tc + (2 * tc * i) / n; pts.push(Lp(t, DF + dmax * Math.sqrt(Math.max(0, 1 - (t / tc) ** 2)))); }
    const CB = K.b('canopy'), S = K.b('stone'), y0 = 4.5, y1 = 6.1;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], ia = Lp(-tc + (2 * tc * i) / n, DF - 0.2), ib = Lp(-tc + (2 * tc * (i + 1)) / n, DF - 0.2);
      CB.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[i / n, 0], [(i + 1) / n, 0], [(i + 1) / n, 1], [i / n, 1]]);
      S.q([ia[0], y1, ia[1]], [ib[0], y1, ib[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); S.q([a[0], y0, a[1]], [b[0], y0, b[1]], [ib[0], y0, ib[1]], [ia[0], y0, ia[1]]);
    }
    for (let i = 0; i < n; i++) K.obox('stone', pts[i], pts[i + 1], 0.12, y1, y1 + 0.12, { off: -0.02 });
  }
  // 2nd floor limestone block with the ribbon window and incised arch; cornice
  {
    const y0 = 5.95, y1 = 11.5, a = Lp(-HW, DF), b = Lp(HW, DF), L = 2 * HW;
    const ops = [{ u0: HW - 3.7, u1: HW + 3.7, v0: 7.35, v1: 8.75, depth: 0.2, glass: 'glass', frame: 'frame', fw: 0.07, mull: [1, 2, 3, 4, 5, 6, 7].map((k) => k / 8), recessMat: 'stone', sill: { mat: 'stone', h: 0.1, out: 0.05 } }];
    for (const s of [-1, 1]) ops.push({ u0: HW + s * 5.2 - 0.35, u1: HW + s * 5.2 + 0.35, v0: 7.35, v1: 8.75, depth: 0.2, glass: 'glass', frame: 'frame', fw: 0.05, recessMat: 'stone' });
    K.wall(a, b, { y0, y1, ops, mat: 'stone', su: 0.5, sv: 0.5, normal: N });
    void L;
    for (const s of [-1, 1]) { const p = Lp(s * HW, DF), q = Lp(s * HW, -4); K.b('stone').q([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]); }
    // incised arch (thin proud segments along a flat arc over the window)
    const m = 12; let prev = null;
    for (let i = 0; i <= m; i++) { const t = -4.6 + (9.2 * i) / m, y = 9.15 + 0.85 * (1 - (t / 4.6) ** 2), p = [t, y]; if (prev) { const A = Lp(prev[0], DF + 0.02), B = Lp(p[0], DF + 0.02); K.obox('stone', A, B, 0.05, Math.min(prev[1], p[1]) - 0.04, Math.max(prev[1], p[1]) + 0.04, { off: 0.02 }); } prev = p; }
    pbox('stone', -HW - 0.25, HW + 0.25, DF - 0.3, DF + 0.28, y1, y1 + 0.4);
    pbox('roof', -HW, HW, -4, DF, y1 + 0.38, y1 + 0.4);
  }
  // set-back 3rd floor block with a short ribbon window, cornice; tower block on top
  {
    const d3 = -0.7, y0 = 11.9, y1 = 15.3, hw = 5.0, a = Lp(-hw, d3), b = Lp(hw, d3);
    const ops = [{ u0: hw - 2.4, u1: hw + 2.4, v0: 12.7, v1: 13.7, depth: 0.18, glass: 'glass', frame: 'frame', fw: 0.06, mull: [1, 2, 3, 4, 5].map((k) => k / 6), recessMat: 'stone' }];
    K.wall(a, b, { y0, y1, ops, mat: 'stone', su: 0.5, sv: 0.5, normal: N });
    for (const s of [-1, 1]) { const p = Lp(s * hw, d3), q = Lp(s * hw, -6); K.b('stone').q([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]); }
    pbox('stone', -hw - 0.2, hw + 0.2, d3 - 0.25, d3 + 0.22, y1, y1 + 0.35);
    pbox('roof', -hw, hw, -6, d3, y1 + 0.33, y1 + 0.35);
    pbox('stone', -3.1, 3.1, -7.5, -1.6, y1, 19.0);
    pbox('stone', -3.25, 3.25, -7.65, -1.45, 19.0, 19.25);
  }
  // paving in front + planting
  {
    // plaza across the full front: red pavers framed by a concrete walk, raised terraces with rails either side of the
    // entrance stair, and planters with shrubs in front of them
    const quad = (mat, t0, d0, t1, d1, y) => { const B = K.b(mat), p0 = Lp(t0, d0), p1 = Lp(t1, d0), p2 = Lp(t1, d1), p3 = Lp(t0, d1); B.q([p0[0], y, p0[1]], [p1[0], y, p1[1]], [p2[0], y, p2[1]], [p3[0], y, p3[1]]); };
    quad('walk', -15, -6, 15, 11.5, 0.03); quad('pave', -10.5, 4.0, 10.5, 9.8, 0.045);
    for (const s of [-1, 1]) {
      const ta = s < 0 ? -14 : 6.65, tb = s < 0 ? -6.65 : 14;
      pbox('stone', ta, tb, -11, 3.6, 0, 0.9); // terrace (retaining wall face at d 3.6)
      for (let t = ta + 0.2; t <= tb - 0.1; t += 1.6) { const p = Lp(t, 3.4); K.box('rail', p[0] - 0.03, 0.9, p[1] - 0.03, p[0] + 0.03, 1.95, p[1] + 0.03); }
      K.obox('rail', Lp(ta + 0.2, 3.4), Lp(tb - 0.1, 3.4), 0.06, 1.89, 1.95); K.obox('rail', Lp(ta + 0.2, 3.4), Lp(tb - 0.1, 3.4), 0.04, 1.4, 1.44);
      const pa = s < 0 ? -13 : 7.2, pb = s < 0 ? -7.2 : 13;
      pbox('stone', pa, pb, 4.1, 6.3, 0, 0.55); pbox('mulch', pa + 0.2, pb - 0.2, 4.3, 6.1, 0.55, 0.57);
      for (let t = pa + 0.8; t < pb - 0.3; t += 1.2) { const p = Lp(t, 5.2); K.cyl('shrub', p[0], p[1], 0.48, 0.57, 1.3, 8, { r1: 0.24 }); }
    }
  }
  return K;
}

function farKit(M) {
  const K = new Kit(M);
  K.ringWalls('far', FP, 0, Y_PAR, 1 / 3.4);
  K.cap('roof', FP, Y_ROOF);
  K.obox('farStone', Lp(-6.2, -2.6), Lp(6.2, -2.6), 6.8, 0, 11.9);
  K.obox('farStone', Lp(-5, -2.6), Lp(5, -2.6), 6.8, 11.9, 15.3);
  K.obox('farStone', Lp(-3.1, -4.5), Lp(3.1, -4.5), 6, 15.3, 19.2);
  const { c, r, z0, z1, top } = TW, a0 = Math.asin((z0 - c[1]) / r), a1 = Math.asin((z1 - c[1]) / r), n = 6, G = K.b('farGlass');
  for (let i = 0; i < n; i++) { const aa = a0 + ((a1 - a0) * i) / n, ab = a0 + ((a1 - a0) * (i + 1)) / n, a = [c[0] + r * Math.cos(aa), c[1] + r * Math.sin(aa)], b = [c[0] + r * Math.cos(ab), c[1] + r * Math.sin(ab)]; G.q([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], top, b[1]], [a[0], top, a[1]]); }
  return K;
}

function solids() {
  const S = [FP.map((p) => [...p])];
  const { c, r, z0, z1 } = TW, a0 = Math.asin((z0 - c[1]) / r), a1 = Math.asin((z1 - c[1]) / r), arc = [];
  for (let i = 0; i <= 8; i++) { const a = a0 + ((a1 - a0) * i) / 8; arc.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
  S.push(arc);
  // pavilion cheek walls and storefront piers
  for (const s of [-1, 1]) S.push([Lp(s * 6.2 - 0.45, -0.6), Lp(s * 6.2 + 0.45, -0.6), Lp(s * 6.2 + 0.45, 4.2), Lp(s * 6.2 - 0.45, 4.2)]);
  // terraces (0.9 m, railed) and planters
  for (const s of [-1, 1]) { const ta = s < 0 ? -14 : 6.65, tb = s < 0 ? -6.65 : 14, pa = s < 0 ? -13 : 7.2, pb = s < 0 ? -7.2 : 13; S.push([Lp(ta, -3), Lp(tb, -3), Lp(tb, 3.6), Lp(ta, 3.6)], [Lp(pa, 4.1), Lp(pb, 4.1), Lp(pb, 6.3), Lp(pa, 6.3)]); }
  return S;
}

export async function build(G = {}, zone) {
  void G; void zone;
  const M = mats();
  const near = nearKit(M).group('lawson-near'), far = farKit(M).group('lawson-far');
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const stats = { tris: near.userData.tris, draws: near.userData.draws, trisFar: far.userData.tris, drawsFar: far.userData.draws };
  group.userData.stats = stats;
  return { id: ID, group, solids: solids(), stats, update() {} };
}
