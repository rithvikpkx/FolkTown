// Lawson Computer Science Building (LWSN, OSM way/159752222), centre (-248, -55).
// v2 upgrades:
//  - SE chamfered limestone entrance drum with jointed honed Indiana limestone panels & RAISED BRUSHED-SILVER 3D
//    "LAWSON COMPUTER SCIENCE BUILDING" capital letters via strokeText3D;
//  - Bright anodized silver-white 4-leaf glazed double doors + kickplates + pull bars + bright atrium parallaxGlass +
//    recessed canopy soffit downlights + 6 concrete steps with 4 continuous sloped tubular aluminum handrails;
//  - East curved glass atrium curtain wall & South cantilevered 3rd-floor bowed glass bay upgraded to bright atrium-tuned
//    parallaxGlassMaterial() with crisp brushed-silver mullions;
//  - 3 stacked horizontal limestone inlay bars on East SE corner brick pier; accurate West & North rear brick/window bays
//    with North secondary glass portico; organic shrubCluster terrace plantings.
import { Group } from 'three';
import {
  Kit, pbr, flat, parallaxGlass, wallEdges, lodRoot, cv, ctex, hasDOM, bayTexture, strokeText3D, shrubCluster,
} from './lib/g3-southwest-kit.js';

const ID = 'lawson', C = [-248, -55], FAR = 250;
const FP = [
  [-263.9, -15.0], [-244.8, -15.0], [-244.8, -13.9], [-239.1, -13.9], [-232.3, -22.3], [-232.4, -26.0],
  [-233.6, -25.9], [-233.6, -37.7], [-233.6, -56.7], [-233.5, -97.5], [-238.7, -97.5], [-238.7, -99.3],
  [-243.6, -99.3], [-243.6, -97.4], [-261.5, -97.4], [-261.6, -37.6], [-263.9, -37.6],
];
const Y_PAR = 15.0, Y_ROOF = 14.5, FLOORS = [[1.25, 3.45], [5.7, 7.9], [10.3, 12.5]];
const SB = 1 / 1.74, SVB = 1 / 0.87;
// SE chamfer pavilion frame: centre PC, tangent T (left-to-right facing building), outward normal N (SE)
const PA = [-239.1, -13.9], PB = [-232.3, -22.3], PC = [(PA[0] + PB[0]) / 2, (PA[1] + PB[1]) / 2];
const PL = Math.hypot(PB[0] - PA[0], PB[1] - PA[1]);
const T = [(PB[0] - PA[0]) / PL, (PB[1] - PA[1]) / PL], N = [-T[1], T[0]];
const Lp = (t, d) => [PC[0] + T[0] * t + N[0] * d, PC[1] + T[1] * t + N[1] * d];
// East curved glass atrium tower & South cantilevered 3rd-floor glass bay
const TW = { c: [-256.4, -47.2], r: 24.7, z0: -37.7, z1: -56.7, top: 16.0 };
const BAY = { x0: -260.0, x1: -249.4, z: -15.0, bulge: 2.4, y0: 9.4, y1: 13.4 };

// Large-format honed Indiana limestone panel grid texture for SE pavilion & drum (photo 02)
function limestonePanelTex() {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#e5dcc9'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,250,240,0.08)' : 'rgba(120,108,90,0.06)';
    g.fillRect((i % 4) * 64, Math.floor(i / 4) * 128, 64, 128);
  }
  g.strokeStyle = '#b9b09e'; g.lineWidth = 2;
  for (let x = 0; x < 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  for (let y = 0; y < 256; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  return ctex(c);
}

function mats() {
  const stone = pbr('hifi/math/concrete', { color: 0xeee5d2, ns: 0.24 });
  const Std = stone.constructor;
  const M = {
    brick: pbr('hifi/math/brick-dark', { color: 0x673a3c, ns: 0.9 }),
    stone,
    limestonePanel: hasDOM ? new Std({ map: limestonePanelTex(), roughness: 0.78, side: 2 }) : stone,
    // Punched office/lab window glass with parallax interior rooms
    glass: parallaxGlass({ color: 0x4c687a, room: [3.2, 4.4, 5.5], lit: 0.60, blinds: 0.65, fresnel: 1.4, seed: 30, name: 'lawson_office_glass' }),
    // East curved atrium curtain wall & South 3rd-floor bay: bright Kurz Atrium depth + crisp sky Fresnel!
    tglass: parallaxGlass({
      color: 0x3b586e, roughness: 0.04, metalness: 0.22, envMapIntensity: 1.85,
      room: [4.2, 4.6, 8.5], lit: 0.84,
      warm: [1.0, 0.92, 0.76], cool: [0.64, 0.88, 1.0],
      wall: [0.76, 0.72, 0.65], floor: [0.34, 0.33, 0.31],
      strength: 1.38, blinds: 0.14, fresnel: 1.65, seed: 31, name: 'lawson_atrium_glass',
    }),
    // Bright lobby glass behind SE silver-white 4-leaf double doors
    door: parallaxGlass({
      color: 0x445e70, roughness: 0.04, metalness: 0.18,
      room: [3.4, 3.8, 7.5], lit: 0.92,
      warm: [1.0, 0.90, 0.72], cool: [0.62, 0.88, 1.0],
      wall: [0.80, 0.76, 0.68], floor: [0.38, 0.36, 0.34],
      strength: 1.45, blinds: 0.0, fresnel: 1.35, seed: 32, name: 'lawson_lobby_glass',
    }),
    frame: flat(0xeef0ee, { roughness: 0.38, metalness: 0.35 }), // bright anodized silver-white door & window frames
    silver: flat(0xc9cdd1, { roughness: 0.26, metalness: 0.80 }), // brushed aluminum mullions & 3D lettering!
    letters: flat(0xe4e7ea, { roughness: 0.22, metalness: 0.88 }), // bright raised brushed-silver 3D capital letters
    darkMetal: flat(0x2d3035, { roughness: 0.45, metalness: 0.55 }),
    sconce: flat(0xfff4da, { extra: { emissive: 0xffe9b8, emissiveIntensity: 1.5 } }),
    soffitLight: flat(0xffffff, { extra: { emissive: 0xfff5e4, emissiveIntensity: 2.0 } }),
    roof: flat(0x9a9b98, { roughness: 0.95 }),
    rail: flat(0xd2d5d8, { roughness: 0.25, metalness: 0.82 }),
    pave: flat(0xa36455, { roughness: 0.92 }),
    shrub: flat(0x375429, { roughness: 0.95 }),
    mulch: flat(0x4a3428, { roughness: 1 }),
    walk: flat(0xc4c0b8, { roughness: 0.92 }),
    farStone: flat(0xe2dbcb), farGlass: flat(0x24333f, { roughness: 0.25 }),
  };
  M.far = hasDOM ? new Std({ map: bayTexture({ wall: '#5b3438', win: '#384b58', frame: '#e2ded4', wx: [0.36, 0.64], wy: [0.28, 0.78], band: { color: '#ded6c4', y0: 0, y1: 0.08 } }), roughness: 0.9 }) : flat(0x7a3a32);
  return M;
}

const win = (uc, w, v0, v1, o = {}) => ({
  u0: uc - w / 2, u1: uc + w / 2, v0, v1, depth: 0.20,
  glass: 'glass', frame: 'frame', fw: 0.05, recessMat: 'brick',
  sill: { mat: 'stone', h: 0.12, out: 0.06, ext: 0.06 }, ...o,
});
const evenly = (L, n, m) => Array.from({ length: n }, (_, k) => (n === 1 ? L / 2 : m + ((L - 2 * m) * k) / (n - 1)));

// Classify brick edges including South, East, West rear, and North rear wings + North secondary portico!
function facade(e) {
  const L = e.L, [nx, nz] = e.n, ax = (e.a[0] + e.b[0]) / 2, az = (e.a[1] + e.b[1]) / 2;
  if (L < 2.4) return { ops: [], bars: [], cornerBars: false };
  // North wing projecting secondary glass entrance portico (z = -99.3, x = -243.6..-238.7)
  if (nz < -0.9 && az < -98.5 && L > 4.0) {
    return {
      ops: [
        { u0: 0.7, u1: L - 0.7, v0: 0.04, v1: 3.35, depth: 0.28, glass: 'door', frame: 'frame', fw: 0.07, mull: [0.25, 0.5, 0.75], tran: [0.74], recessMat: 'stone' },
        win(L / 2, 2.8, FLOORS[1][0], FLOORS[1][1], { mull: [0.33, 0.67], tran: [0.7] }),
        win(L / 2, 2.8, FLOORS[2][0], FLOORS[2][1], { mull: [0.33, 0.67], tran: [0.7] }),
      ],
      bars: [], cornerBars: false, northPortico: true,
    };
  }
  const n = Math.max(1, Math.floor((L - 1.2) / 3.4));
  const us = evenly(L, n, (L - (n - 1) * 3.4) / 2), ops = [], bars = [];
  const isSouth = nz > 0.9 && ax < -244;
  const isEastN = nx > 0.9 && Math.min(e.a[1], e.b[1]) < -56 && L > 20;
  const isEastSE = nx > 0.9 && az > -37.5 && az < -25.8 && L > 6; // East corner pier right next to SE drum!
  const isWest = nx < -0.9 && L > 18;
  const P = (u) => [e.a[0] + ((e.b[0] - e.a[0]) * u) / L, e.a[1] + ((e.b[1] - e.a[1]) * u) / L];
  if (isEastSE) {
    // 3 stacked horizontal limestone accent inlay bars near the SE drum (photo 02!) + lower window bay
    ops.push(win(L * 0.55, 1.8, FLOORS[0][0], FLOORS[0][1], { mull: [0.5], tran: [0.7] }));
    return { ops, bars: [], cornerBars: true };
  }
  for (let i = 0; i < us.length; i++) {
    const u = us[i], [x] = P(u);
    if (isWest && i === 1) {
      // West secondary glazed egress doorway facing the west walkway
      ops.push({ u0: u - 1.0, u1: u + 1.0, v0: 0.04, v1: 2.9, depth: 0.25, glass: 'door', frame: 'frame', fw: 0.06, mull: [0.5], tran: [0.76], recessMat: 'stone' });
    } else {
      ops.push(win(u, 1.75, FLOORS[0][0], FLOORS[0][1], { mull: [0.5], tran: [0.7] }));
    }
    // West & North rear bays: paired lab/office windows on floors 2 & 3
    const wUpper = isWest ? 1.55 : 1.05;
    ops.push(win(u, wUpper, FLOORS[1][0], FLOORS[1][1], { mull: isWest ? [0.5] : [], tran: [0.7] }));
    if (isSouth && x > BAY.x0 - 0.6 && x < BAY.x1 + 0.6) continue;
    if (isEastN && i % 2 === 1) { bars.push(u); continue; }
    ops.push(win(u, wUpper, FLOORS[2][0], FLOORS[2][1], { mull: isWest ? [0.5] : [], tran: [0.7] }));
  }
  return { ops, bars, cornerBars: false };
}

function nearKit(M) {
  const K = new Kit(M);
  // ---------------- Brick Wings (S, E, W, N) ----------------
  const E = wallEdges(FP)
    .filter((e) => !(Math.abs(e.a[0] - PA[0]) + Math.abs(e.a[1] - PA[1]) < 0.01 || Math.abs(e.b[0] - PA[0]) + Math.abs(e.b[1] - PA[1]) < 0.01) || e.L < 3 || Math.abs(e.n[0] * N[0] + e.n[1] * N[1]) < 0.95)
    .filter((e) => !(Math.abs(e.a[0] + 233.6) < 0.05 && Math.abs(e.b[0] + 233.6) < 0.05 && Math.min(e.a[1], e.b[1]) < -55 && Math.max(e.a[1], e.b[1]) > -39));
  for (const e of E) {
    const f = facade(e);
    const W = K.wall(e.a, e.b, { y0: 0, y1: Y_PAR, ops: f.ops, mat: 'brick', su: SB, sv: SVB, normal: e.n });
    for (const u of f.bars) {
      const p = W.P(u - 0.9, 0, 0), q = W.P(u + 0.9, 0, 0.06);
      K.box('stone', Math.min(p[0], q[0]), 11.2, Math.min(p[2], q[2]), Math.max(p[0], q[0]), 11.55, Math.max(p[2], q[2]), { s: 0.5 });
    }
    if (f.cornerBars) {
      // 3 signature stacked horizontal limestone inlay bars on the East brick pier beside the SE drum (photo 02!)
      for (const y of [6.4, 9.2, 12.0]) {
        const p = W.P(e.L * 0.25, y, 0), q = W.P(e.L * 0.85, y + 0.34, 0.06);
        K.box('stone', Math.min(p[0], q[0]), y, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y + 0.34, Math.max(p[2], q[2]), { s: 0.5 });
      }
    }
    if (f.northPortico) {
      // North wing silver-aluminum canopy overhang over secondary entrance
      K.box('silver', -243.8, 3.45, -101.1, -238.5, 3.72, -99.2);
    }
  }
  const RING = FP;
  K.band('stone', RING, 0, 0.92, 0.05, { s: 0.5, bottom: false });
  K.band('stone', RING, 4.3, 4.55, 0.04, { s: 0.5 });
  K.band('stone', RING, Y_PAR - 0.16, Y_PAR + 0.14, 0.09, { s: 0.5 });
  K.band('brick', RING, Y_ROOF, Y_PAR + 0.14, -0.3, { top: true, bottom: false });
  K.cap('roof', RING, Y_ROOF, 0.5);
  for (const [x, z] of [[-250, -60], [-245, -80], [-255, -40]]) K.box('silver', x - 1.5, Y_ROOF, z - 1.0, x + 1.5, Y_ROOF + 1.4, z + 1.0, { skip: ['bottom'] });

  // ---------------- South Wing Cantilevered 3rd-Floor Bowed Glass Bay ----------------
  {
    const n = 16, pts = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n, x = BAY.x0 + (BAY.x1 - BAY.x0) * f;
      const b = BAY.bulge * Math.sin(Math.PI * f) ** 0.62;
      pts.push([x, BAY.z + b + 0.02]);
    }
    const G = K.b('tglass'), S = K.b('silver'), y0 = BAY.y0, y1 = BAY.y1, g0 = y0 + 0.34, g1 = y1 - 0.32;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1];
      G.q([a[0], g0, a[1]], [b[0], g0, b[1]], [b[0], g1, b[1]], [a[0], g1, a[1]], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      for (const [ya, yb] of [[y0, g0], [g1, y1]]) S.q([a[0], ya, a[1]], [b[0], ya, b[1]], [b[0], yb, b[1]], [a[0], yb, a[1]]);
      for (const y of [y0, y1]) S.q([a[0], y, BAY.z], [b[0], y, BAY.z], [b[0], y, b[1]], [a[0], y, a[1]]);
      K.obox('silver', [a[0] - 0.03, a[1]], [a[0] + 0.03, a[1]], 0.14, g0, g1);
    }
    K.obox('silver', [pts[n][0] - 0.03, pts[n][1]], [pts[n][0] + 0.03, pts[n][1]], 0.14, g0, g1);
    for (const ty of [10.8, 12.1]) for (let i = 0; i < n; i++) K.obox('silver', pts[i], pts[i + 1], 0.09, ty - 0.04, ty + 0.04);
    for (let i = 0; i < n; i++) K.obox('limestonePanel', [pts[i][0], pts[i][1] + 0.08], [pts[i + 1][0], pts[i + 1][1] + 0.08], 0.18, y0 - 0.34, y0, { s: 0.5 });
    const B = K.b('stone');
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1];
      B.q([a[0], y0 - 0.34, a[1] + 0.16], [a[0], y0 - 0.34, BAY.z], [b[0], y0 - 0.34, BAY.z], [b[0], y0 - 0.34, b[1] + 0.16]);
    }
  }

  // ---------------- East Curved Glass Atrium Curtain Wall (bright parallaxGlass + brushed silver mullions) ----------------
  {
    const { c, r, z0, z1, top } = TW;
    const a0 = Math.asin((z0 - c[1]) / r), a1 = Math.asin((z1 - c[1]) / r), n = 18, pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
    }
    const G = K.b('tglass'), S = K.b('silver');
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1];
      G.q([a[0], 0.65, a[1]], [b[0], 0.65, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      for (const y of [4.45, 9.1, 13.75]) K.obox('silver', a, b, 0.16, y - 0.20, y + 0.20, { off: 0.05 });
      for (const y of [2.4, 6.8, 11.4]) K.obox('silver', a, b, 0.09, y - 0.035, y + 0.035, { off: 0.04 });
      K.obox('silver', a, b, 0.52, top, top + 0.38, { off: 0.10 });
      S.q([a[0], top, a[1]], [b[0], top, b[1]], [-233.6, top, b[1]], [-233.6, top, a[1]]);
      K.obox('stone', a, b, 0.22, 0, 0.65, { off: 0.05, s: 0.5 });
    }
    for (let i = 0; i <= n; i++) {
      const p = pts[i];
      K.obox('silver', [p[0], p[1] - 0.045], [p[0], p[1] + 0.045], 0.16, 0.65, top, { off: 0 });
    }
    K.b('brick').q([-233.6, Y_PAR, z0], [-233.6, Y_PAR, z1], [-233.6, top + 0.38, z1], [-233.6, top + 0.38, z0]);
  }

  // ---------------- SE Chamfered Limestone Entrance Pavilion & Curved Drum ----------------
  const pbox = (mat, t0, t1, d0, d1, y0, y1, s = 0.5) => K.obox(mat, Lp(t0, (d0 + d1) / 2), Lp(t1, (d0 + d1) / 2), d1 - d0, y0, y1, { s });
  const HW = 6.2, DF = 0.8;
  // Platform, 6 steps, cheek walls, side piers, soffit, and BRIGHT SILVER-WHITE 4-LEAF DOUBLE DOORS (photo 02!)
  pbox('stone', -HW, HW, -0.6, 1.9, 0, 0.9);
  K.steps('stone', Lp(0, 1.9 + 6 * 0.35), [-N[0], -N[1]], 10.4, 6, 0.15, 0.35);
  for (const s of [-1, 1]) {
    pbox('limestonePanel', s * HW - 0.45, s * HW + 0.45, -0.6, 4.2, 0, 1.25);
    pbox('limestonePanel', s < 0 ? -HW : 5.0, s < 0 ? -5.0 : HW, -0.6, DF, 0.9, 4.6);
    // Twin dark-bronze square exterior wall sconces flanking the main glass bank (photo 02)
    pbox('darkMetal', s * 4.55 - 0.14, s * 4.55 + 0.14, DF - 0.1, DF + 0.16, 2.35, 2.75);
    pbox('sconce', s * 4.55 - 0.10, s * 4.55 + 0.10, DF + 0.14, DF + 0.19, 2.40, 2.70);
  }
  {
    const a = Lp(-5.0, -0.45), b = Lp(5.0, -0.45), L = 10.0;
    // Center 4-leaf bright silver-white anodized glazed double doors (2 pairs) + dark-framed sidelights + 4-bay glass transom!
    const ops = [
      // Left dark sidelight
      { u0: 0.15, u1: 2.15, v0: 0.92, v1: 4.42, depth: 0.14, glass: 'tglass', frame: 'darkMetal', fw: 0.07, tran: [0.70], recessMat: 'darkMetal' },
      // Center 4-leaf bright silver-white glazed double doors (4 leaves, wide kickplates, transom!)
      {
        u0: 2.25, u1: 7.75, v0: 0.92, v1: 4.42, depth: 0.12, glass: 'door', frame: 'frame', fw: 0.11,
        mull: [0.25, 0.50, 0.75], tran: [0.70],
        overlay: [
          { mat: 'frame', v0: 0.92, v1: 1.24, d: 0.02 }, // bright anodized bottom kickplates
          { mat: 'silver', v0: 1.92, v1: 2.00, d: 0.04 }, // horizontal push/pull bars
        ],
        recessMat: 'frame',
      },
      // Right dark sidelight
      { u0: 7.85, u1: 9.85, v0: 0.92, v1: 4.42, depth: 0.14, glass: 'tglass', frame: 'darkMetal', fw: 0.07, tran: [0.70], recessMat: 'darkMetal' },
    ];
    K.wall(a, b, { y0: 0.9, y1: 4.6, ops, mat: 'limestonePanel', su: 0.4, sv: 0.4, normal: N });
    // Center door vertical silver pull handles
    for (const dt of [-1.42, -1.28, 1.28, 1.42]) pbox('silver', dt - 0.02, dt + 0.02, -0.46, -0.34, 1.85, 2.25);
    // Bright canopy underside soffit + recessed circular soffit downlights
    const B = K.b('stone');
    const q = (t0, d0, t1, d1, y) => { const p0 = Lp(t0, d0), p1 = Lp(t1, d0), p2 = Lp(t1, d1), p3 = Lp(t0, d1); B.q([p0[0], y, p0[1]], [p1[0], y, p1[1]], [p2[0], y, p2[1]], [p3[0], y, p3[1]]); };
    q(-HW, -0.6, HW, DF, 4.58);
    for (const lt of [-3.8, -1.9, 0.0, 1.9, 3.8]) {
      const p = Lp(lt, DF + 0.95);
      K.cyl('soffitLight', p[0], p[1], 0.14, 4.47, 4.51, 10);
    }
    // 4 Continuous sloped tubular brushed-aluminum handrails down the 6 entrance steps (photo 02!)
    for (const t of [-4.85, -1.85, 1.85, 4.85]) {
      const pTop = Lp(t, 1.95), pBot = Lp(t, 4.05);
      for (const [p, yb] of [[pTop, 0.90], [pBot, 0.05]]) K.box('rail', p[0] - 0.03, yb, p[1] - 0.03, p[0] + 0.03, yb + 0.95, p[1] + 0.03);
      // Sloped upper & mid tubular rails
      for (const dy of [0.92, 0.52]) {
        const RB = K.b('rail'), w = 0.03;
        RB.q([pTop[0] - T[0] * w, 0.90 + dy, pTop[1] - T[1] * w], [pBot[0] - T[0] * w, 0.05 + dy, pBot[1] - T[1] * w], [pBot[0] + T[0] * w, 0.05 + dy, pBot[1] + T[1] * w], [pTop[0] + T[0] * w, 0.90 + dy, pTop[1] + T[1] * w]);
        RB.q([pTop[0], 0.90 + dy - w, pTop[1]], [pBot[0], 0.05 + dy - w, pBot[1]], [pBot[0], 0.05 + dy + w, pBot[1]], [pTop[0], 0.90 + dy + w, pTop[1]]);
      }
    }
  }

  // Curved semi-elliptical Indiana limestone drum canopy + RAISED BRUSHED-SILVER 3D LETTERS!
  {
    const n = 28, tc = 6.9, dmax = 3.1, pts = [];
    for (let i = 0; i <= n; i++) {
      const t = -tc + (2 * tc * i) / n;
      pts.push(Lp(t, DF + dmax * Math.sqrt(Math.max(0, 1 - (t / tc) ** 2))));
    }
    const LP = K.b('limestonePanel'), S = K.b('stone'), y0 = 4.50, y1 = 6.12;
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ia = Lp(-tc + (2 * tc * i) / n, DF - 0.2), ib = Lp(-tc + (2 * tc * (i + 1)) / n, DF - 0.2);
      LP.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[acc * 0.35, 0], [(acc + segL) * 0.35, 0], [(acc + segL) * 0.35, 0.85], [acc * 0.35, 0.85]]);
      S.q([ia[0], y1, ia[1]], [ib[0], y1, ib[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]);
      S.q([a[0], y0, a[1]], [b[0], y0, b[1]], [ib[0], y0, ib[1]], [ia[0], y0, ia[1]]);
      acc += segL;
    }
    // Crisp horizontal stone reveal moulding & upper coping lip on the drum
    for (let i = 0; i < n; i++) {
      K.obox('stone', pts[i], pts[i + 1], 0.14, y1, y1 + 0.13, { off: -0.02 });
      K.obox('stone', pts[i], pts[i + 1], 0.08, y0 - 0.03, y0 + 0.05, { off: 0.02 });
    }
    // Arc-length parameterized curve evaluator for raised 3D brushed-silver "LAWSON COMPUTER SCIENCE BUILDING" letters!
    const cumS = [0];
    for (let i = 0; i < n; i++) cumS.push(cumS[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
    const midS = cumS[n] / 2;
    const placeOnDrum = (sOff) => {
      const target = Math.max(0.2, Math.min(cumS[n] - 0.2, midS + sOff));
      let idx = 0;
      while (idx < n - 1 && cumS[idx + 1] < target) idx++;
      const frac = (target - cumS[idx]) / Math.max(1e-5, cumS[idx + 1] - cumS[idx]);
      const a = pts[idx], b = pts[idx + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
      const tHat = [dx / L, dz / L], nHat = [-tHat[1], tHat[0]];
      const px = a[0] + dx * frac, pz = a[1] + dz * frac;
      return { p: [px + nHat[0] * 0.012, 5.42, pz + nHat[1] * 0.012], t: tHat, n: nHat };
    };
    strokeText3D(K, 'letters', 'LAWSON COMPUTER SCIENCE BUILDING', placeOnDrum, {
      h: 0.30, w: 0.19, gap: 0.068, space: 0.22, thick: 0.042, depth: 0.062,
    });
  }

  // 2nd-floor jointed limestone block with 7-bay ribbon window & sharpened incised segmental arch (photo 02)
  {
    const y0 = 5.95, y1 = 11.5, a = Lp(-HW, DF), b = Lp(HW, DF);
    const ops = [{
      u0: HW - 3.85, u1: HW + 3.85, v0: 7.35, v1: 8.80, depth: 0.22,
      glass: 'tglass', frame: 'frame', fw: 0.07,
      mull: [1, 2, 3, 4, 5, 6].map((k) => k / 7), recessMat: 'stone',
      sill: { mat: 'stone', h: 0.10, out: 0.05 },
    }];
    for (const s of [-1, 1]) ops.push({ u0: HW + s * 5.2 - 0.38, u1: HW + s * 5.2 + 0.38, v0: 7.35, v1: 8.80, depth: 0.20, glass: 'glass', frame: 'frame', fw: 0.05, recessMat: 'stone' });
    K.wall(a, b, { y0, y1, ops, mat: 'limestonePanel', su: 0.35, sv: 0.35, normal: N });
    for (const s of [-1, 1]) {
      const p = Lp(s * HW, DF), q = Lp(s * HW, -4);
      K.b('limestonePanel').q([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]);
    }
    const m = 16; let prev = null;
    for (let i = 0; i <= m; i++) {
      const t = -4.65 + (9.30 * i) / m, y = 9.15 + 0.90 * (1 - (t / 4.65) ** 2), p = [t, y];
      if (prev) K.obox('stone', Lp(prev[0], DF + 0.025), Lp(p[0], DF + 0.025), 0.06, Math.min(prev[1], p[1]) - 0.045, Math.max(prev[1], p[1]) + 0.045, { off: 0.025 });
      prev = p;
    }
    pbox('stone', -HW - 0.25, HW + 0.25, DF - 0.3, DF + 0.30, y1, y1 + 0.42);
    pbox('roof', -HW, HW, -4, DF, y1 + 0.40, y1 + 0.42);
  }
  // Set-back 3rd-floor limestone block & 19 m central limestone tower crown
  {
    const d3 = -0.7, y0 = 11.9, y1 = 15.3, hw = 5.0, a = Lp(-hw, d3), b = Lp(hw, d3);
    const ops = [{ u0: hw - 2.5, u1: hw + 2.5, v0: 12.7, v1: 13.75, depth: 0.18, glass: 'tglass', frame: 'frame', fw: 0.06, mull: [1, 2, 3, 4, 5].map((k) => k / 6), recessMat: 'stone' }];
    K.wall(a, b, { y0, y1, ops, mat: 'limestonePanel', su: 0.35, sv: 0.35, normal: N });
    for (const s of [-1, 1]) {
      const p = Lp(s * hw, d3), q = Lp(s * hw, -6);
      K.b('limestonePanel').q([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]);
    }
    pbox('stone', -hw - 0.2, hw + 0.2, d3 - 0.25, d3 + 0.22, y1, y1 + 0.35);
    pbox('roof', -hw, hw, -6, d3, y1 + 0.33, y1 + 0.35);
    pbox('limestonePanel', -3.1, 3.1, -7.5, -1.6, y1, 19.0);
    pbox('stone', -3.28, 3.28, -7.68, -1.42, 19.0, 19.28);
  }

  // SE Intersection Brick & Concrete Plaza + Flanking Terraces with Organic Shrub Clusters (no bare twigs / cone rows!)
  {
    const quad = (mat, t0, d0, t1, d1, y) => {
      const B = K.b(mat), p0 = Lp(t0, d0), p1 = Lp(t1, d0), p2 = Lp(t1, d1), p3 = Lp(t0, d1);
      B.q([p0[0], y, p0[1]], [p1[0], y, p1[1]], [p2[0], y, p2[1]], [p3[0], y, p3[1]]);
    };
    quad('walk', -15, -6, 15, 11.5, 0.03);
    quad('pave', -10.5, 4.0, 10.5, 9.8, 0.045);
    for (const s of [-1, 1]) {
      const ta = s < 0 ? -14 : 6.65, tb = s < 0 ? -6.65 : 14;
      pbox('stone', ta, tb, -11, 3.6, 0, 0.9);
      for (let t = ta + 0.2; t <= tb - 0.1; t += 1.6) {
        const p = Lp(t, 3.4);
        K.box('rail', p[0] - 0.03, 0.9, p[1] - 0.03, p[0] + 0.03, 1.95, p[1] + 0.03);
      }
      K.obox('rail', Lp(ta + 0.2, 3.4), Lp(tb - 0.1, 3.4), 0.06, 1.89, 1.95);
      K.obox('rail', Lp(ta + 0.2, 3.4), Lp(tb - 0.1, 3.4), 0.04, 1.4, 1.44);
      const pa = s < 0 ? -13 : 7.2, pb = s < 0 ? -7.2 : 13;
      pbox('stone', pa, pb, 4.1, 6.3, 0, 0.56);
      pbox('mulch', pa + 0.2, pb - 0.2, 4.3, 6.1, 0.56, 0.58);
      for (let t = pa + 1.1; t < pb - 0.7; t += 2.1) {
        const p = Lp(t, 5.2);
        shrubCluster(K, 'shrub', p[0], p[1], 0.58, 0.72, 0.76, t * 9.3 + s * 5);
      }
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
  for (let i = 0; i < n; i++) {
    const aa = a0 + ((a1 - a0) * i) / n, ab = a0 + ((a1 - a0) * (i + 1)) / n;
    const a = [c[0] + r * Math.cos(aa), c[1] + r * Math.sin(aa)], b = [c[0] + r * Math.cos(ab), c[1] + r * Math.sin(ab)];
    G.q([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], top, b[1]], [a[0], top, a[1]]);
  }
  return K;
}

function solids() {
  const S = [FP.map((p) => [...p])];
  const { c, r, z0, z1 } = TW, a0 = Math.asin((z0 - c[1]) / r), a1 = Math.asin((z1 - c[1]) / r), arc = [];
  for (let i = 0; i <= 8; i++) { const a = a0 + ((a1 - a0) * i) / 8; arc.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
  S.push(arc);
  for (const s of [-1, 1]) S.push([Lp(s * 6.2 - 0.45, -0.6), Lp(s * 6.2 + 0.45, -0.6), Lp(s * 6.2 + 0.45, 4.2), Lp(s * 6.2 - 0.45, 4.2)]);
  for (const s of [-1, 1]) {
    const ta = s < 0 ? -14 : 6.65, tb = s < 0 ? -6.65 : 14, pa = s < 0 ? -13 : 7.2, pb = s < 0 ? -7.2 : 13;
    S.push([Lp(ta, -3), Lp(tb, -3), Lp(tb, 3.6), Lp(ta, 3.6)], [Lp(pa, 4.1), Lp(pb, 4.1), Lp(pb, 6.3), Lp(pa, 6.3)]);
  }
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
  return {
    id: ID,
    replaces: ['way/159752222'],
    footprints: [FP],
    clear: [[Lp(-14, -4), Lp(14, -4), Lp(14, 11.5), Lp(-14, 11.5)]],
    group,
    solids: solids(),
    stats,
    update() {},
  };
}
