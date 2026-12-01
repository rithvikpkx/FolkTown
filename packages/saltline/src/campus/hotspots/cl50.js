// CL50 / Class of 1950 Lecture Hall (OSM ring below), generated in code at its true position (centre ~(-84, 104)).
// build(G, zone) -> { id: 'cl50', group, solids, stats }.
// Facts used (docs/hifi/g3-southwest.md; photos reference/hifi/cl50; Apple flyover views (reference only); Google 3D-tiles heights):
//  - Flat-roofed block ~10.3 m high (parapet ~10.75) whose south front, facing the Recitation Building across a plaza, is a shallow
//    arc (radius ~47 m, OSM chord x -105..-62, bulging to z 123.5).
//  - Along the arc a giant colonnade of 10 round orange-red brick piers on tall limestone drums, with square limestone capitals
//    carrying a limestone architrave band and a deep brick frieze studded with limestone roundels under a limestone coping.
//  - Behind the piers: the upper floor is a continuous wall of dark tinted glass in bronze frames over a dark spandrel and a light
//    slab-edge band; the ground floor is recessed a further ~3 m, in dark brick, with glass entrance doors, under a light soffit.
//  - Sides and back: plain brick with the limestone band and coping; a 10.3 m rear block and two 5.4 m wings at the north corners.
// LOD: near (< FAR m) full detail; far = textured prisms (< 1k tris).
import { Group } from 'three';
import { Kit, pbr, flat, glassMat, lodRoot } from './lib/g3-southwest-kit.js';

const ID = 'cl50', C = [-84, 104], FAR = 250;
const O = [-83.6, 76.6], R = 46.9, XW = -105.3, XE = -62.2, ZB = 95.5;
const Y_ROOF = 10.3, Y_ARC0 = 8.0, Y_ARC1 = 8.45, Y_COP0 = 10.45, Y_COP1 = 10.75, Y_SOFF = 4.0;
const D_PIER = 0.6, D_GLASS = 1.6, D_GF = 4.5, N_PIER = 10, NSEG = 32;
const SB = 1 / 1.74, SVB = 1 / 0.87;
const ap = (th, r = R) => [O[0] + r * Math.sin(th), O[1] + r * Math.cos(th)];
const thL = (r) => Math.asin((XW - O[0]) / r), thR = (r) => Math.asin((XE - O[0]) / r);
const arcPts = (r, n = NSEG) => Array.from({ length: n + 1 }, (_, i) => ap(thL(r) + ((thR(r) - thL(r)) * i) / n, r));
const MAIN = [...arcPts(R), [XE, ZB], [XW, ZB]];
const REAR = [[-97, 86.0], [-76, 86.0], [-76, ZB], [-97, ZB]], WING_W = [[-105.1, 86.3], [-97, 86.3], [-97, ZB], [-105.1, ZB]], WING_E = [[-76, 85.7], [-63.3, 85.7], [-63.3, ZB], [-76, ZB]];
const Y_WING = 5.4;
const DOORS = [[-0.31, -0.19], [0.13, 0.25]]; // ground-floor entrance groups (theta ranges)

function mats() {
  return {
    brick: pbr('hifi/math/brick-dark', { color: 0xb0604c, ns: 0.9 }),
    brickD: pbr('hifi/math/brick-dark', { color: 0x6e4a40, ns: 0.9 }),
    stone: pbr('hifi/math/concrete', { color: 0xefe6d3, ns: 0.3 }),
    glass: glassMat({ color: 0x141c24, roughness: 0.03, metalness: 0.92 }),
    bronze: flat(0x3d3128, { roughness: 0.45, metalness: 0.45 }),
    soffit: flat(0x6b6158, { roughness: 0.9 }), roof: flat(0xb3b4b0, { roughness: 0.95 }),
    door: glassMat({ color: 0x1f262c, roughness: 0.1, metalness: 0.5 }), pave: flat(0xc9c2b6, { roughness: 0.95 }),
    farBrick: flat(0x8e4c3a, { roughness: 0.9 }), farStone: flat(0xdcd4c3), farGlass: flat(0x26323b, { roughness: 0.3 }), farDark: flat(0x4a3631), farDeck: flat(0xa9aaa6, { roughness: 0.95 }),
  };
}

// quad on a vertical segment a->b (xz) from y0 to y1, uv in metres
function vq(K, mat, a, b, y0, y1, acc = 0, su = 1, sv = 1) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  K.b(mat).q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[acc * su, y0 * sv], [(acc + L) * su, y0 * sv], [(acc + L) * su, y1 * sv], [acc * su, y1 * sv]]);
  return L;
}
// horizontal strip between two polylines at height y
function hstrip(K, mat, A, B, y, s = 1) {
  const M = K.b(mat);
  for (let i = 0; i + 1 < A.length; i++) M.q([A[i][0], y, A[i][1]], [A[i + 1][0], y, A[i + 1][1]], [B[i + 1][0], y, B[i + 1][1]], [B[i][0], y, B[i][1]], 1, 1, [[A[i][0] * s, A[i][1] * s], [A[i + 1][0] * s, A[i + 1][1] * s], [B[i + 1][0] * s, B[i + 1][1] * s], [B[i][0] * s, B[i][1] * s]]);
}
// run a set of vertical faces along an arc polyline
function arcFace(K, mat, pts, y0, y1, su = 1, sv = 1) { let acc = 0; for (let i = 0; i + 1 < pts.length; i++) acc += vq(K, mat, pts[i], pts[i + 1], y0, y1, acc, su, sv); }

function nearKit(M) {
  const K = new Kit(M);
  // ---------------- colonnade front ----------------
  const outer = arcPts(R), gl = arcPts(R - D_GLASS), gf = arcPts(R - D_GF);
  // entablature: brick frieze on the arc face, limestone architrave + coping, soffit back to the glass line
  arcFace(K, 'brick', outer, Y_ARC1, Y_COP0, SB, SVB);
  arcFace(K, 'brick', gl, Y_ARC0, Y_ROOF);
  hstrip(K, 'stone', outer, gl, Y_ARC0, 0.5);
  // upper floor: slab-edge band, dark spandrel, glass wall with bronze mullions (glass line), soffit under the colonnade ceiling
  arcFace(K, 'bronze', gl, Y_SOFF, 5.15); arcFace(K, 'glass', gl, 5.15, Y_ARC0);
  hstrip(K, 'soffit', gl, gf, Y_SOFF, 0.5);
  {
    const a0 = thL(R - D_GLASS), a1 = thR(R - D_GLASS), n = Math.round(((a1 - a0) * (R - D_GLASS)) / 1.3);
    for (let i = 0; i <= n; i++) { const th = a0 + ((a1 - a0) * i) / n, p = ap(th, R - D_GLASS + 0.02), t = [Math.cos(th), -Math.sin(th)]; K.obox('bronze', [p[0] - t[0] * 0.05, p[1] - t[1] * 0.05], [p[0] + t[0] * 0.05, p[1] + t[1] * 0.05], 0.14, 4.45, Y_ARC0, { off: 0 }); }
    for (const y of [5.15, 7.2]) { const P = arcPts(R - D_GLASS + 0.05); for (let i = 0; i + 1 < P.length; i++) K.obox('bronze', P[i], P[i + 1], 0.08, y - 0.04, y + 0.04); }
  }
  // ground floor: recessed dark brick with glass entrance doors
  {
    const r = R - D_GF, a0 = thL(r), a1 = thR(r), n = 28;
    for (let i = 0; i < n; i++) {
      const ta = a0 + ((a1 - a0) * i) / n, tb = a0 + ((a1 - a0) * (i + 1)) / n, tm = (ta + tb) / 2, a = ap(ta, r), b = ap(tb, r);
      const isDoor = DOORS.some(([d0, d1]) => tm > d0 && tm < d1), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ops = isDoor ? [{ u0: 0.08, u1: L - 0.08, v0: 0.05, v1: 2.75, depth: 0.15, glass: 'door', frame: 'bronze', fw: 0.07, mull: [0.5], tran: [0.8], recessMat: 'bronze' }] : [];
      K.wall(a, b, { y0: 0, y1: Y_SOFF, ops, mat: 'brickD', su: SB, sv: SVB, normal: [Math.sin(tm), Math.cos(tm)] });
    }
    arcFace(K, 'stone', arcPts(r + 0.06), 0, 0.35, 0.5, 0.5);
  }
  // piers: limestone drum, round brick shaft, square limestone capital
  {
    const a0 = thL(R) + D_PIER / R + 0.004, a1 = thR(R) - D_PIER / R - 0.004;
    for (let k = 0; k < N_PIER; k++) {
      const th = a0 + ((a1 - a0) * k) / (N_PIER - 1), [x, z] = ap(th, R - D_PIER), t = [Math.cos(th), -Math.sin(th)];
      K.cyl('stone', x, z, 0.6, 0, 1.15, 18);
      K.cyl('stone', x, z, 0.56, 1.15, 1.25, 18, { r1: 0.5 });
      K.cyl('brick', x, z, 0.5, 1.25, 7.25, 18, { caps: false });
      const hw = 0.66; K.obox('stone', [x - t[0] * hw, z - t[1] * hw], [x + t[0] * hw, z + t[1] * hw], 1.32, 7.25, Y_ARC0);
      K.obox('stone', [x - t[0] * 0.58, z - t[1] * 0.58], [x + t[0] * 0.58, z + t[1] * 0.58], 1.16, 7.12, 7.25);
    }
    // limestone roundels on the frieze (over each pier and mid-bay)
    const S = K.b('stone'), rr = 0.24, yc = 9.45;
    for (let k = 0; k < 2 * N_PIER - 1; k++) {
      const th = a0 + ((a1 - a0) * k) / (2 * N_PIER - 2), c = ap(th, R + 0.035), t = [Math.cos(th), -Math.sin(th)];
      const P = (a) => [c[0] + t[0] * rr * Math.cos(a), yc + rr * Math.sin(a), c[1] + t[1] * rr * Math.cos(a)];
      for (let i = 0; i < 10; i++) S.tri([c[0], yc, c[1]], P((i * Math.PI) / 5), P(((i + 1) * Math.PI) / 5), [0, 0], [0.1, 0], [0, 0.1]);
    }
  }
  // ---------------- block walls (sides and back), bands, roof ----------------
  const zL = ap(thL(R))[1], zR = ap(thR(R))[1];
  for (const [a, b] of [[[XW, ZB], [XW, zL]], [[XE, zR], [XE, ZB]], [[XE, ZB], [XW, ZB]]]) vq(K, 'brick', a, b, 0, Y_COP0, 0, SB, SVB);
  // side walls under the colonnade ends (pier line to the GF line) stay brick
  K.band('stone', MAIN, Y_ARC0, Y_ARC1, 0.06, { s: 0.5 });
  K.band('stone', MAIN, Y_COP0, Y_COP1, 0.1, { s: 0.5 });
  K.band('brick', MAIN, Y_ROOF, Y_COP1, -0.3, { top: true, bottom: false });
  K.cap('roof', MAIN, Y_ROOF, 0.5);
  for (const [a, b] of [[[XW, ZB], [XW, zL]], [[XE, zR], [XE, ZB]]]) { const dx = 0.06 * Math.sign(a[0] - O[0]); K.box('stone', Math.min(a[0], a[0] + dx), 0, Math.min(a[1], b[1]), Math.max(a[0], a[0] + dx), 0.6, Math.max(a[1], b[1])); }
  // rear block + low wings
  K.ringWalls('brick', REAR, 0, Y_COP0, SB); K.band('stone', REAR, Y_ARC0, Y_ARC1, 0.06, { s: 0.5 }); K.band('stone', REAR, Y_COP0, Y_COP1, 0.1, { s: 0.5 }); K.cap('roof', REAR, Y_ROOF, 0.5);
  for (const W of [WING_W, WING_E]) { K.ringWalls('brick', W, 0, Y_WING, SB); K.band('stone', W, Y_WING - 0.1, Y_WING + 0.25, 0.1, { s: 0.5 }); K.band('stone', W, 3.4, 3.7, 0.05, { s: 0.5 }); K.cap('roof', W, Y_WING - 0.2, 0.5); K.band('stone', W, 0, 0.5, 0.05, { s: 0.5, top: true, bottom: false }); }
  // wing entrances (west face of the west wing, east face of the east wing): recessed glass doors between brick piers
  for (const [x, s] of [[-105.1, -1], [-63.3, 1]]) {
    K.box('door', Math.min(x, x - s * 0.02) - 0.01, 0.05, 88.6, Math.max(x, x - s * 0.02) + 0.01, 2.7, 92.6);
    K.box('stone', Math.min(x, x + s * 0.15), 2.7, 88.3, Math.max(x, x + s * 0.15), 3.05, 92.9);
    for (const z of [88.4, 92.8]) { K.box('brick', Math.min(x, x + s * 0.3) , 0.5, z - 0.3, Math.max(x, x + s * 0.3), 2.7, z + 0.3, { s: SB }); K.box('stone', Math.min(x, x + s * 0.35), 0, z - 0.35, Math.max(x, x + s * 0.35), 0.5, z + 0.35); }
  }
  // rooftop units
  for (const [x, z] of [[-90, 104], [-78, 108], [-96, 112]]) K.box('soffit', x - 1.2, Y_ROOF, z - 0.8, x + 1.2, Y_ROOF + 1.1, z + 0.8, { skip: ['bottom'] });
  // paving under the colonnade
  hstrip(K, 'pave', arcPts(R + 0.8), gf, 0.03, 0.5);
  // light paved plaza across the curved front (out to ~11 m, short of the Recitation Building)
  hstrip(K, 'pave', arcPts(R + 11), arcPts(R + 0.8), 0.03, 0.5);
  return K;
}

function farKit(M) {
  const K = new Kit(M);
  const outer = arcPts(R, 12), gl = arcPts(R - D_GLASS, 12), gf = arcPts(R - D_GF, 12), zL = ap(thL(R))[1], zR = ap(thR(R))[1];
  arcFace(K, 'farBrick', outer, Y_ARC1, Y_COP1); arcFace(K, 'farStone', outer, Y_ARC0, Y_ARC1);
  arcFace(K, 'farGlass', gl, 4.4, Y_ARC0); arcFace(K, 'farDark', gf, 0, Y_SOFF); hstrip(K, 'farStone', gl, gf, Y_SOFF); hstrip(K, 'farStone', outer, gl, Y_ARC0);
  for (const [a, b] of [[[XW, ZB], [XW, zL]], [[XE, zR], [XE, ZB]], [[XE, ZB], [XW, ZB]]]) vq(K, 'farBrick', a, b, 0, Y_COP1);
  K.cap('farDeck', MAIN, Y_ROOF);
  const a0 = thL(R) + D_PIER / R, a1 = thR(R) - D_PIER / R;
  for (let k = 0; k < N_PIER; k++) { const [x, z] = ap(a0 + ((a1 - a0) * k) / (N_PIER - 1), R - D_PIER); K.cyl('farBrick', x, z, 0.52, 0, Y_ARC0, 6, { caps: false }); }
  K.prism('farBrick', REAR, 0, Y_COP0, { top: 'farDeck' });
  for (const W of [WING_W, WING_E]) K.prism('farBrick', W, 0, Y_WING, { top: 'farDeck' });
  return K;
}

function solids() {
  const S = [[...arcPts(R - D_GF, 16), [XE, ZB], [XE, 85.7], [XW, 86.3]].map((p) => [...p])];
  const sq = (x, z, h) => [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]];
  const a0 = thL(R) + D_PIER / R + 0.004, a1 = thR(R) - D_PIER / R - 0.004;
  for (let k = 0; k < N_PIER; k++) { const [x, z] = ap(a0 + ((a1 - a0) * k) / (N_PIER - 1), R - D_PIER); S.push(sq(x, z, 0.6)); }
  // side walls between the GF line and the arc corners
  const zLg = ap(thL(R - D_GF))[1], zL = ap(thL(R))[1], zRg = ap(thR(R - D_GF))[1], zR = ap(thR(R))[1];
  S.push([[XW, zLg], [XW + 0.3, zLg], [XW + 0.3, zL], [XW, zL]], [[XE - 0.3, zRg], [XE, zRg], [XE, zR], [XE - 0.3, zR]]);
  return S;
}

export async function build(G = {}, zone) {
  void G; void zone;
  const M = mats();
  const near = nearKit(M).group('cl50-near'), far = farKit(M).group('cl50-far');
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const stats = { tris: near.userData.tris, draws: near.userData.draws, trisFar: far.userData.tris, drawsFar: far.userData.draws };
  group.userData.stats = stats;
  return { id: ID, group, solids: solids(), stats, update() {} };
}
