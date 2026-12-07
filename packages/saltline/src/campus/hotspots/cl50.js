// Class of 1950 Lecture Hall (CL50, OSM way/309492283), centre (-84, 104).
// v2 upgrades:
//  - Walkable South 10-pier curved colonnade arcade (individual pier solids + open 3.3 m walkway + carved navOpen);
//  - Mirror-blue sky-reflecting 2nd-floor curtain glazing via parallaxGlassMaterial() over smooth dark-bronze spandrel;
//  - Bright off-white plastered arcade soffit with recessed round downlight ring;
//  - 1.20 m smooth buff-limestone ground-floor wainscot matching pier drums + twin recessed warm-lit glass vestibules +
//    gold signage bars + dark steel undercroft benches;
//  - 3D projecting beveled circular Indiana limestone parapet medallions + real recessed East/West brick wing entrances;
//  - Hardscape curved concrete & red-brick border plaza (clear polygon eliminates grass bleed).
// Walk-in interior (team alt/academic-eng, lib/alt-academic-eng-int-cl50.js): the curved concourse behind the storefront, the
// two side corridors, Lecture Hall 224 (474 seats) and the upper lobby behind the curtain wall. The opaque parallax glass of
// the door banks + curtain wall sits in a veil group (cl50-veil) hidden while the lazily built interior is shown.
import { Group } from 'three';
import { Kit, pbr, flat, parallaxGlass, lodRoot, cv, ctex, hasDOM } from './lib/g3-southwest-kit.js';
import { cl50Interior } from './lib/alt-academic-eng-int-cl50.js';

const ID = 'cl50', C = [-84, 104], FAR = 250;
const O = [-83.6, 76.6], R = 46.9, XW = -105.3, XE = -62.2, ZB = 95.5;
const Y_ROOF = 10.3, Y_ARC0 = 8.0, Y_ARC1 = 8.45, Y_COP0 = 10.45, Y_COP1 = 10.75, Y_SOFF = 4.0;
const D_PIER = 0.6, D_GLASS = 1.6, D_GF = 4.5, N_PIER = 10, NSEG = 32;
// Plaza paving height above the module base. memorial-mall levels its pad to ~0.15 m west of x = -84 (over the west half of
// this plaza), 0.28 m over the module base once the base settled at the east half's lower ground, so the paving sits at
// 0.19 and rises 0.15 m across x -82..-87 (imperceptible); the interior floor (0.34) steps up from it at the door banks.
const plzY = (x) => { const t = Math.min(1, Math.max(0, (-82 - x) / 5)); return 0.19 + 0.15 * t * t * (3 - 2 * t); };
const SB = 1 / 1.74, SVB = 1 / 0.87;
const ap = (th, r = R) => [O[0] + r * Math.sin(th), O[1] + r * Math.cos(th)];
const thL = (r) => Math.asin((XW - O[0]) / r), thR = (r) => Math.asin((XE - O[0]) / r);
const arcPts2 = (r, t0, t1, n = 6) => Array.from({ length: n + 1 }, (_, i) => ap(t0 + ((t1 - t0) * i) / n, r));
const arcPts = (r, n = NSEG) => Array.from({ length: n + 1 }, (_, i) => ap(thL(r) + ((thR(r) - thL(r)) * i) / n, r));
const MAIN = [...arcPts(R), [XE, ZB], [XW, ZB]];
const REAR = [[-97, 86.0], [-69.6, 86.0], [-69.6, ZB], [-97, ZB]]; // stage house: Lecture Hall 224 is symmetric about x -83.6 (FMS plan CL50)
const WING_W = [[-105.1, 86.3], [-97, 86.3], [-97, ZB], [-105.1, ZB]];
const WING_E = [[-69.6, 85.7], [-63.3, 85.7], [-63.3, ZB], [-69.6, ZB]];
const Y_WING = 5.4;
const DOORS = [[-0.43, -0.30], [0.29, 0.43]]; // the two door banks at the plan's SW / SE vestibules (FMS plan CL50, floor 1)
const INT = cl50Interior({ O, thA: thL(R - D_GF), thB: thR(R - D_GF), n: 30, doors: DOORS });

function brickBorderTex() {
  if (!hasDOM) return null;
  const c = cv(128, 128), g = c.getContext('2d');
  g.fillStyle = '#5c3c33'; g.fillRect(0, 0, 128, 128);
  const cols = ['#9f5e4b', '#ab6854', '#8e5140', '#a46350'];
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 16;
    for (let k = -1; k < 5; k++) {
      g.fillStyle = cols[(r * 5 + k + 7) % cols.length];
      g.fillRect(k * 32 + off + 1, r * 16 + 1, 30, 14);
    }
  }
  return ctex(c);
}

function mats() {
  const brick = pbr('hifi/math/brick-dark', { color: 0xc46a4c, ns: 0.9 });
  const Std = brick.constructor;
  return {
    brick,
    brickD: pbr('hifi/math/brick-dark', { color: 0xa45a40, ns: 0.9 }), // warm red-brown brick under arcade (photo 02)
    stone: pbr('hifi/math/concrete', { color: 0xefe6d3, ns: 0.28 }),
    stoneCarved: pbr('hifi/math/concrete', { color: 0xf4ecdc, ns: 0.35 }),
    // Mirror-blue sky-reflecting 2nd-floor architectural curtain glass (photo 02!)
    glass: parallaxGlass({
      color: 0x3b8ec4, roughness: 0.02, metalness: 0.4, envMapIntensity: 2.6,
      room: [3.2, 3.6, 6.0], lit: 0.22,
      warm: [0.95, 0.85, 0.72], cool: [0.52, 0.84, 1.0],
      wall: [0.34, 0.42, 0.52], floor: [0.14, 0.16, 0.20],
      strength: 0.62, blinds: 0.20, fresnel: 2.7, seed: 41, name: 'cl50_curtain_glass',
    }),
    // Warmly lit recessed ground-floor entrance lobby vestibules (photo 02!)
    door: parallaxGlass({
      color: 0x2f3b44, roughness: 0.05, metalness: 0.18,
      room: [3.2, 3.4, 7.0], lit: 0.90,
      warm: [1.0, 0.88, 0.68], cool: [0.85, 0.92, 1.0],
      wall: [0.76, 0.72, 0.64], floor: [0.40, 0.38, 0.34],
      strength: 1.40, blinds: 0.0, fresnel: 1.3, seed: 42, name: 'cl50_door_glass',
    }),
    bronze: flat(0x3a2e25, { roughness: 0.38, metalness: 0.58 }), // dark anodized bronze spandrel & frames
    gold: flat(0xd4b258, { roughness: 0.35, metalness: 0.72 }),   // gold glass door lettering accent
    bench: flat(0x232528, { roughness: 0.45, metalness: 0.65 }), // dark steel undercroft benches
    soffit: flat(0xedeae2, { roughness: 0.80 }),                 // BRIGHT off-white plastered arcade soffit!
    downlight: flat(0xffffff, { extra: { emissive: 0xfff3d8, emissiveIntensity: 2.2 } }),
    roof: flat(0xb3b4b0, { roughness: 0.95 }),
    pave: flat(0xc8bfb2, { roughness: 0.92 }),
    brickBorder: hasDOM ? new Std({ map: brickBorderTex(), roughness: 0.88, side: 2 }) : flat(0x9b5a48, { roughness: 0.92 }),
    farBrick: flat(0x8e4c3a, { roughness: 0.9 }), farStone: flat(0xdcd4c3),
    farGlass: flat(0x2e6488, { roughness: 0.2 }), farDark: flat(0x4a3631), farDeck: flat(0xa9aaa6, { roughness: 0.95 }),
  };
}

function vq(K, mat, a, b, y0, y1, acc = 0, su = 1, sv = 1) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  K.b(mat).q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[acc * su, y0 * sv], [(acc + L) * su, y0 * sv], [(acc + L) * su, y1 * sv], [acc * su, y1 * sv]]);
  return L;
}
function hstrip(K, mat, A, B, y, s = 1) {
  const M = K.b(mat), Y = typeof y === 'function' ? y : () => y;
  for (let i = 0; i + 1 < A.length; i++) {
    M.q([A[i][0], Y(A[i][0]), A[i][1]], [A[i + 1][0], Y(A[i + 1][0]), A[i + 1][1]], [B[i + 1][0], Y(B[i + 1][0]), B[i + 1][1]], [B[i][0], Y(B[i][0]), B[i][1]], 1, 1, [[A[i][0] * s, A[i][1] * s], [A[i + 1][0] * s, A[i + 1][1] * s], [B[i + 1][0] * s, B[i + 1][1] * s], [B[i][0] * s, B[i][1] * s]]);
  }
}
function arcFace(K, mat, pts, y0, y1, su = 1, sv = 1) {
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) acc += vq(K, mat, pts[i], pts[i + 1], y0, y1, acc, su, sv);
}

function nearKit(M, V) {
  const K = new Kit(M);
  // ---------------- South Curved 10-Pier Colonnade Front ----------------
  const outer = arcPts(R), gl = arcPts(R - D_GLASS), gf = arcPts(R - D_GF);
  // Curved brick frieze + limestone architrave + soffit return to curtain glass
  arcFace(K, 'brick', outer, Y_ARC1, Y_COP0, SB, SVB);
  arcFace(K, 'brick', gl, Y_ARC0, Y_ROOF);
  hstrip(K, 'soffit', outer, gl, Y_ARC0, 0.5);

  // Upper 2nd-floor curtain wall: smooth dark anodized bronze spandrel (y 4.0..4.82) + mirror-blue parallax glass (4.82..8.0)!
  arcFace(K, 'bronze', gl, Y_SOFF, 4.82);
  arcFace(V, 'glass', gl, 4.82, 7.9); // veil: the interior draws clear glass + the upper lobby behind it
  arcFace(K, 'bronze', gl, 7.9, Y_ARC0); // fascia over the upper lobby ceiling (interior UC 7.9)
  // Bright off-white smooth plastered arcade soffit + glowing recessed round downlights!
  hstrip(K, 'soffit', gl, gf, Y_SOFF, 0.5);
  {
    const a0 = thL(R - D_GLASS), a1 = thR(R - D_GLASS);
    const n = Math.round(((a1 - a0) * (R - D_GLASS)) / 1.35);
    for (let i = 0; i <= n; i++) {
      const th = a0 + ((a1 - a0) * i) / n, p = ap(th, R - D_GLASS + 0.025), t = [Math.cos(th), -Math.sin(th)];
      K.obox('bronze', [p[0] - t[0] * 0.04, p[1] - t[1] * 0.04], [p[0] + t[0] * 0.04, p[1] + t[1] * 0.04], 0.12, Y_SOFF, Y_ARC0, { off: 0 });
    }
    // Crisp dark-bronze horizontal spandrel cap & upper transom bar
    for (const y of [4.82, 7.25]) {
      const P = arcPts(R - D_GLASS + 0.04);
      for (let i = 0; i + 1 < P.length; i++) K.obox('bronze', P[i], P[i + 1], 0.07, y - 0.035, y + 0.035);
    }
    // Curved arc of recessed round downlights in the bright white arcade soffit (photo 02!)
    const nL = 18;
    for (let i = 0; i <= nL; i++) {
      const th = a0 + 0.03 + ((a1 - a0 - 0.06) * i) / nL;
      const [lx, lz] = ap(th, R - 3.05);
      K.cyl('downlight', lx, lz, 0.14, Y_SOFF - 0.03, Y_SOFF, 10);
    }
  }

  // Ground-floor recessed curved wall (r = R - D_GF): 1.20 m SMOOTH LIMESTONE WAINSCOT + warm brick + twin glazed vestibules!
  {
    const r = R - D_GF, a0 = thL(r), a1 = thR(r), n = 30;
    for (let i = 0; i < n; i++) {
      const ta = a0 + ((a1 - a0) * i) / n, tb = a0 + ((a1 - a0) * (i + 1)) / n, tm = (ta + tb) / 2;
      const a = ap(ta, r), b = ap(tb, r), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const isDoor = DOORS.some(([d0, d1]) => tm > d0 && tm < d1);
      if (isDoor) {
        // Recessed multi-leaf dark-bronze glazed vestibule doors + transom + push bars + gold lettering accent
        const ops = [{
          u0: 0.05, u1: L - 0.05, v0: 0.03, v1: 3.45, depth: 0.32,
          glass: null, frame: 'bronze', fw: 0.065, mull: [], tran: [0.74], overlay: [],
          recessMat: 'bronze',
        }];
        const w = K.wall(a, b, { y0: 0, y1: Y_SOFF, ops, mat: 'brickD', su: SB, sv: SVB, normal: [Math.sin(tm), Math.cos(tm)] });
        // veil: the opaque lit-vestibule pane, its centre mullion, push bar + gold lettering (the interior has real doors)
        const vqd = (mat, u0, v0, u1, v1, d, unit) => V.b(mat).q(w.P(u0, v0, d), w.P(u1, v0, d), w.P(u1, v1, d), w.P(u0, v1, d), 1, 1, unit ? [[0, 0], [1, 0], [1, 1], [0, 1]] : undefined);
        vqd('door', 0.05, 0.03, L - 0.05, 3.45, -0.32, true);
        vqd('bronze', L / 2 - 0.0325, 0.03, L / 2 + 0.0325, 3.45, -0.28);
        vqd('bronze', 0.05, 1.05, L - 0.05, 1.13, -0.29);
        vqd('gold', 0.05, 1.65, L - 0.05, 1.72, -0.30);
      } else {
        // 1.20 m smooth buff-limestone wainscot base + warm red-brown brick above (photo 02!)
        K.wall(a, b, { y0: 0, y1: 1.20, ops: [], mat: 'stone', su: 0.5, sv: 0.5, normal: [Math.sin(tm), Math.cos(tm)] });
        K.wall(a, b, { y0: 1.20, y1: Y_SOFF, ops: [], mat: 'brickD', su: SB, sv: SVB, normal: [Math.sin(tm), Math.cos(tm)] });
        // subtle wainscot bevel cap
        K.obox('stoneCarved', a, b, 0.09, 1.16, 1.24, { off: 0.025 });
      }
    }
    // Dark steel park benches tucked neatly along the curved brick wall between the entrance doors (photo 02!)
    for (const th of [-0.07, 0.03]) {
      const [bx, bz] = ap(th, r + 0.52), t = [Math.cos(th), -Math.sin(th)];
      K.obox('bench', [bx - t[0] * 0.95, bz - t[1] * 0.95], [bx + t[0] * 0.95, bz + t[1] * 0.95], 0.50, plzY(bx) + 0.39, plzY(bx) + 0.45);
      for (const s of [-0.75, 0.75]) K.box('bench', bx + t[0] * s - 0.05, plzY(bx), bz + t[1] * s - 0.05, bx + t[0] * s + 0.05, plzY(bx) + 0.39, bz + t[1] * s + 0.05);
    }
  }

  // 10 Smooth Cylindrical Brick Piers on 1.20 m Buff-Limestone Drums + Square Capitals + 3D Parapet Medallions
  {
    const a0 = thL(R) + D_PIER / R + 0.004, a1 = thR(R) - D_PIER / R - 0.004;
    for (let k = 0; k < N_PIER; k++) {
      const th = a0 + ((a1 - a0) * k) / (N_PIER - 1), [x, z] = ap(th, R - D_PIER), t = [Math.cos(th), -Math.sin(th)];
      K.cyl('stone', x, z, 0.60, 0, 1.16, 24);
      K.cyl('stoneCarved', x, z, 0.59, 1.16, 1.26, 24, { r1: 0.51 });
      K.cyl('brick', x, z, 0.51, 1.26, 7.22, 24, { caps: false });
      const hw = 0.68;
      K.obox('stone', [x - t[0] * hw, z - t[1] * hw], [x + t[0] * hw, z + t[1] * hw], 1.36, 7.30, Y_ARC0);
      K.obox('stoneCarved', [x - t[0] * 0.60, z - t[1] * 0.60], [x + t[0] * 0.60, z + t[1] * 0.60], 1.20, 7.16, 7.30);
    }
    // 19 3D sculpted beveled circular Indiana limestone medallions/roundels on the curved attic frieze (photo 06!)
    const S = K.b('stoneCarved'), S2 = K.b('stone'), rOut = 0.28, rIn = 0.21, yc = 9.46, depth = 0.10, seg = 14;
    for (let k = 0; k < 2 * N_PIER - 1; k++) {
      const th = a0 + ((a1 - a0) * k) / (2 * N_PIER - 2);
      const nHat = [Math.sin(th), Math.cos(th)], tHat = [Math.cos(th), -Math.sin(th)];
      const base = ap(th, R + 0.01), front = ap(th, R + depth);
      const P = (c, rad, a) => [c[0] + tHat[0] * rad * Math.cos(a), yc + rad * Math.sin(a), c[1] + tHat[1] * rad * Math.cos(a)];
      for (let i = 0; i < seg; i++) {
        const aa = (i * Math.PI * 2) / seg, ab = ((i + 1) * Math.PI * 2) / seg;
        const b0 = P(base, rOut, aa), b1 = P(base, rOut, ab), f0 = P(front, rIn, aa), f1 = P(front, rIn, ab);
        S.tri([front[0] + nHat[0] * 0.01, yc, front[1] + nHat[1] * 0.01], f0, f1, [0.5, 0.5], [1, 0.5], [0.5, 1]);
        S2.q(b0, b1, f1, f0); // chamfered 3D bevel rim
      }
    }
  }

  // ---------------- Side & Rear Brick Walls, Bands, Roof, & Recessed East/West Side Entrances ----------------
  const zL = ap(thL(R))[1], zR = ap(thR(R))[1];
  // (the N wall skips x -97..-69.6, where Lecture Hall 224 runs on into the rear block's stage house)
  for (const [a, b] of [[[XW, ZB], [XW, zL]], [[XE, zR], [XE, ZB]], [[XE, ZB], [-69.6, ZB]], [[-97, ZB], [XW, ZB]]]) vq(K, 'brick', a, b, 0, Y_COP0, 0, SB, SVB);
  K.band('stone', MAIN, Y_ARC0, Y_ARC1, 0.07, { s: 0.5 });
  K.band('stone', MAIN, Y_COP0, Y_COP1, 0.11, { s: 0.5 });
  K.band('brick', MAIN, Y_ROOF, Y_COP1, -0.3, { top: true, bottom: false });
  K.cap('roof', MAIN, Y_ROOF, 0.5);
  // 1.20 m limestone base continuing cleanly along East & West flank walls (photo 05!)
  for (const [a, b] of [[[XW, ZB], [XW, zL]], [[XE, zR], [XE, ZB]]]) {
    const dx = 0.07 * Math.sign(a[0] - O[0]);
    K.box('stone', Math.min(a[0], a[0] + dx), 0, Math.min(a[1], b[1]), Math.max(a[0], a[0] + dx), 1.20, Math.max(a[1], b[1]), { s: 0.5 });
  }
  // Rear lecture-hall block
  for (const [a, b] of [[REAR[0], REAR[1]], [REAR[1], REAR[2]], [REAR[3], REAR[0]]]) vq(K, 'brick', a, b, 0, Y_COP0, 0, SB, SB); // open S edge: the hall
  K.band('stone', REAR, Y_ARC0, Y_ARC1, 0.06, { s: 0.5 });
  K.band('stone', REAR, Y_COP0, Y_COP1, 0.10, { s: 0.5 });
  K.cap('roof', REAR, Y_ROOF, 0.5);
  // East & West low brick side wings WITH real recessed dark-bronze double-door side entrances (photo 05!)
  for (const [W, xSide, nx] of [[WING_W, -105.1, -1], [WING_E, -63.3, 1]]) {
    for (let i = 0; i < W.length; i++) {
      const a = W[i], b = W[(i + 1) % W.length];
      const isEntranceFace = Math.abs(a[0] - xSide) < 0.05 && Math.abs(b[0] - xSide) < 0.05;
      if (isEntranceFace) {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const ops = [{
          u0: L / 2 - 1.85, u1: L / 2 + 1.85, v0: 0.04, v1: 2.95, depth: 0.45,
          glass: 'door', frame: 'bronze', fw: 0.07, mull: [0.25, 0.5, 0.75], tran: [0.76],
          overlay: [{ mat: 'bronze', v0: 1.05, v1: 1.13, d: 0.03 }],
          recessMat: 'brick',
        }];
        K.wall(a, b, { y0: 0, y1: Y_WING, ops, mat: 'brick', su: SB, sv: SVB, normal: [nx, 0] });
        // Limestone header lintel, flanking brick pilasters, & exterior downlight sconce
        K.box('stone', Math.min(xSide, xSide + nx * 0.16), 2.95, 88.2, Math.max(xSide, xSide + nx * 0.16), 3.35, 93.0, { s: 0.5 });
        for (const z of [88.3, 92.9]) {
          K.box('brick', Math.min(xSide, xSide + nx * 0.28), 1.20, z - 0.30, Math.max(xSide, xSide + nx * 0.28), 2.95, z + 0.30, { s: SB });
          K.box('stone', Math.min(xSide, xSide + nx * 0.34), 0, z - 0.34, Math.max(xSide, xSide + nx * 0.34), 1.20, z + 0.34, { s: 0.5 });
        }
        K.box('downlight', Math.min(xSide, xSide + nx * 0.08), 3.05, 90.4, Math.max(xSide, xSide + nx * 0.08), 3.22, 90.8);
      } else {
        vq(K, 'brick', a, b, 0, Y_WING, 0, SB, SVB);
      }
    }
    K.band('stone', W, Y_WING - 0.12, Y_WING + 0.26, 0.10, { s: 0.5 });
    K.band('stone', W, 3.45, 3.78, 0.05, { s: 0.5 });
    K.cap('roof', W, Y_WING - 0.2, 0.5);
  }
  // Rooftop mechanical units
  for (const [x, z] of [[-90, 104], [-78, 108], [-96, 112]]) K.box('roof', x - 1.2, Y_ROOF, z - 0.8, x + 1.2, Y_ROOF + 1.1, z + 0.8, { skip: ['bottom'] });
  // Hardscape curved concrete plaza & red-brick walkway border bands (photo 02!)
  hstrip(K, 'pave', arcPts(R + 0.9), gf, plzY, 0.4);
  hstrip(K, 'pave', arcPts(R + 9.2), arcPts(R + 0.9), plzY, 0.35);
  hstrip(K, 'brickBorder', arcPts(R + 11.4), arcPts(R + 9.2), (x) => plzY(x) + 0.005, 0.65);
  // Low limestone curb skirt round the raised plaza edge (both faces, so it reads from any side)
  const cq = (a, b) => K.b('stone').q([a[0], -0.3, a[1]], [b[0], -0.3, b[1]], [b[0], plzY(b[0]) + 0.005, b[1]], [a[0], plzY(a[0]) + 0.005, a[1]]);
  const edge = [arcPts(R, NSEG)[0], ...arcPts(R + 11.4), arcPts(R, NSEG)[NSEG]];
  for (let i = 0; i + 1 < edge.length; i++) { cq(edge[i], edge[i + 1]); cq(edge[i + 1], edge[i]); }
  return K;
}

function farKit(M) {
  const K = new Kit(M);
  const outer = arcPts(R, 12), gl = arcPts(R - D_GLASS, 12), gf = arcPts(R - D_GF, 12), zL = ap(thL(R))[1], zR = ap(thR(R))[1];
  arcFace(K, 'farBrick', outer, Y_ARC1, Y_COP1); arcFace(K, 'farStone', outer, Y_ARC0, Y_ARC1);
  arcFace(K, 'farGlass', gl, 4.4, Y_ARC0); arcFace(K, 'farDark', gf, 0, Y_SOFF);
  hstrip(K, 'farStone', gl, gf, Y_SOFF); hstrip(K, 'farStone', outer, gl, Y_ARC0);
  for (const [a, b] of [[[XW, ZB], [XW, zL]], [[XE, zR], [XE, ZB]], [[XE, ZB], [XW, ZB]]]) vq(K, 'farBrick', a, b, 0, Y_COP1);
  K.cap('farDeck', MAIN, Y_ROOF);
  const a0 = thL(R) + D_PIER / R, a1 = thR(R) - D_PIER / R;
  for (let k = 0; k < N_PIER; k++) { const [x, z] = ap(a0 + ((a1 - a0) * k) / (N_PIER - 1), R - D_PIER); K.cyl('farBrick', x, z, 0.52, 0, Y_ARC0, 6, { caps: false }); }
  K.prism('farBrick', REAR, 0, Y_COP0, { top: 'farDeck' });
  for (const W of [WING_W, WING_E]) K.prism('farBrick', W, 0, Y_WING, { top: 'farDeck' });
  return K;
}

// Collision: 10 pier solids, the curtain-wall band + colonnade roof over the walkable arcade, the side wings; the building
// behind the storefront (concourse walls, doors, hall, stairs, upper lobby, rear block) comes from the interior lib.
function solids() {
  const S = [];
  const sq = (x, z, h) => ({ poly: [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]], baseY: 0, topY: Y_ARC0, surface: 'concrete' });
  const a0 = thL(R) + D_PIER / R + 0.004, a1 = thR(R) - D_PIER / R - 0.004;
  for (let k = 0; k < N_PIER; k++) {
    const [x, z] = ap(a0 + ((a1 - a0) * k) / (N_PIER - 1), R - D_PIER);
    S.push(sq(x, z, 0.60));
  }
  // curtain wall over the arcade (the upper lobby's outer face) + the colonnade roof above it; the arcade (r 42.4..46.9, y 0..4) stays open
  S.push({ poly: [...arcPts(45.45, 14), ...arcPts(45.15, 14).reverse()], baseY: Y_SOFF, topY: Y_ARC0, surface: 'glass', noNav: true });
  S.push({ poly: [...arcPts(R, 14), ...arcPts(R - D_GF, 14).reverse()], baseY: Y_ARC0, topY: Y_COP0, surface: 'concrete', noNav: true, noProxy: true });
  for (const W of [WING_W, WING_E]) S.push({ poly: W.map((p) => [...p]), baseY: 0, topY: Y_WING, surface: 'brick' });
  // the paving in front of the two door banks (physics stands on it: the 0.34 m interior floor is two easy steps up)
  for (const [d0, d1] of DOORS) S.push({ poly: [...arcPts2(R - D_GF - 0.05, d0 - 0.01, d1 + 0.01), ...arcPts2(R - D_GF + 1.6, d0 - 0.01, d1 + 0.01).reverse()], baseY: -0.3, topY: 0.19, surface: 'concrete', noNav: true });
  return [...S, ...INT.solids];
}

// Walk-mode floor on the raised plaza ring (module-base relative; the loader adds baseY)
function plazaFloor(x, z) {
  if (x < XW || x > XE || z < O[1]) return undefined;
  const d = Math.hypot(x - O[0], z - O[1]);
  return d >= R - D_GF && d <= R + 11.4 ? plzY(x) + 0.005 : undefined;
}

export async function build(G = {}, zone) {
  void G; void zone;
  const M = mats();
  const V = new Kit(M);
  const near = nearKit(M, V).group('cl50-near'), far = farKit(M).group('cl50-far');
  const veil = V.group('cl50-veil'); near.add(veil);
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const stats = { tris: near.userData.tris + veil.userData.tris, draws: near.userData.draws + veil.userData.draws, trisFar: far.userData.tris, drawsFar: far.userData.draws };
  group.userData.stats = stats;
  // Carve walkable curved arcade path underneath the 10-pier colonnade
  const walkArc = arcPts(R - 2.6, 12);
  const navOpen = [];
  for (let i = 0; i + 1 < walkArc.length; i++) navOpen.push([walkArc[i][0], walkArc[i][1], walkArc[i + 1][0], walkArc[i + 1][1], 2.8]);
  return {
    id: ID,
    replaces: ['way/309492283'],
    footprints: [[...arcPts(R, 14), [XE, 85.7], [XW, 86.3]]],
    clear: [[...arcPts(R + 11.4, 14), ...arcPts(R - D_GF, 14).reverse()]],
    noGrass: [[...arcPts(R + 11.8, 14), ...arcPts(R - D_GF - 0.5, 14).reverse()]], // grass tufts stay off the plaza (clear does not mask tufts)
    group,
    solids: solids(),
    navOpen: [...navOpen, ...INT.navOpen],
    boxes: INT.boxes, interiorBoxes: INT.interiorBoxes, lights: INT.lights, interior: INT.interior,
    floor: plazaFloor, // walk mode: stand on the raised plaza paving
    stats,
    update() { const ib = INT.interior.built; veil.visible = !(ib && ib.visible); }, // clear glass onto the lit interior
  };
}
