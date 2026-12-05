// Cary Quadrangle (1928-39, Tudor Gothic residence halls) — v2 Upgrade:
// - Twin OPEN pointed Tudor sally-port archways flanking the Gate Tower (walkable N <-> S right into Spitzer Court!)
// - South Forecourt pierced Indiana limestone Gothic balustrade terrace
// - Corbelled 3-story carved-X-lozenge limestone oriel window + 4-lancet Gothic tracery window on BOTH North & South central tower faces
// - Outer West (Tower Dr) & East (University St) crenellated limestone Tudor entrance porches with 3-rail concrete stairs & cheek walls
// - parallaxGlassMaterial() dark leaded casement windows across all 5 wings, dormers, and tower
// - W. Stadium Ave & North Spitzer Court octagonal brick-and-limestone lantern piers + clean terrain integration.
import { DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, fillPoly, ribbon, rng, std, tex } from './lib/common.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import {
  archVault, bar, beam, box8, boxRing, cnv, crenels, crossGable, ct, cylY,
  dormer, drawCount, face, farWallTex, fband, fq, gableRoof, lodSwitch, obox, prism, wallHoles,
} from './lib/g6-north-kit.js';
import { bench, bikeRow, brickTex, mixTileMat, MIX_TILE_FAR_CARY, shrubLine, siteMats } from './lib/alt-dorms-north-kit.js';
import { caryInterior } from './lib/cary-interior.js';

const DEG = Math.PI / 180;
const E = 13.0, RIDGE = 19.8, FL = [1.0, 4.0, 7.0, 10.0], BAY = 3.4, CGW = 7.6, CGP = 0.45;
const KB = 1 / 1.4, KS = 1 / 2.7;
const LC = [-330, -562];
const TX = -329.9, TN = -533.0, TS = -521.4, TH = 22.4, BH = 18.6, FH = 14.0;
// fast-travel view: W. Stadium Ave forecourt, looking north up the axis at the gate tower
const VIEW = { x: -329.9, z: -478, yaw: 0 };
const SALLY_DX = 10.9, SALLY_HW = 1.45, SALLY_H = 4.0, SALLY_ARCH = 1.15;

const WINGS = [
  { id: 'nw', b: bar([-400.44, -609.42], 1.4 * DEG, 67.4, 12.74), walls: { 0: [[0, 67.4]], 1: [[0, 67.4]], e0: 1, e1: 1 }, roofs: [[0, 67.4, 1, 1]],
    cg: { 0: [12, 33.7, 55.4], 1: [] }, dorm: { 0: [22.8, 44.6], 1: [6, 13, 20, 27, 40.5, 47.5, 54.5, 61.5] }, doors: { 1: [33.7], 0: [33.7] }, chim: [5, 33.7, 62.4] },
  { id: 'ne', b: bar([-325.56, -607.33], 1.47 * DEG, 63.3, 12.75), walls: { 0: [[0, 63.3]], 1: [[0, 63.3]], e0: 1, e1: 1 }, roofs: [[0, 63.3, 1, 1]],
    cg: { 0: [11, 31.6, 52.3], 1: [] }, dorm: { 0: [21.3, 42], 1: [6, 12.5, 19, 25.5, 37.7, 44.2, 50.7, 57.2] }, doors: { 1: [31.6], 0: [31.6] }, chim: [5, 31.6, 58.3] },
  { id: 'w', b: bar([-421.8, -524.6], -90 * DEG, 84.1, 13.2), walls: { 0: [[0, 84.1]], 1: [[0, 84.1]], e0: 1, e1: 1 }, roofs: [[0, 84.1, 1, 1]],
    cg: { 0: [27, 57], 1: [12, 42, 72] }, dorm: { 0: [8, 15, 39, 45, 69, 76], 1: [3.8, 20, 27, 34, 50, 57, 64, 80] }, doors: { 1: [42, 22], 0: [27, 57] }, chim: [5, 27, 57, 79], outerPorchSide: 0 },
  { id: 'e', b: bar([-239.7, -602.5], 90 * DEG, 81.6, 13.2), walls: { 0: [[0, 81.6]], 1: [[0, 81.6]], e0: 1, e1: 1 }, roofs: [[0, 81.6, 1, 1]],
    cg: { 0: [26.5, 55.5], 1: [12, 41, 70] }, dorm: { 0: [8, 15, 38, 44, 67, 74], 1: [3.8, 20, 27, 34, 48.5, 55.5, 62.5, 78] }, doors: { 1: [41, 60], 0: [26.5, 55.5] }, chim: [5, 26.5, 55.5, 76.6], outerPorchSide: 0 },
  { id: 's', b: bar([-373.8, -533.9], 0, 87.6, 13.6), walls: { 0: [[0, 29.2], [58.6, 87.6]], 1: [[14.3, 29.2], [58.6, 72.6]], e0: 1, e1: 1 }, roofs: [[0, 29.2, 1, 1], [58.6, 87.6, 1, 1]],
    cg: { 0: [7.6, 80], 1: [21.8, 65.4] }, dorm: { 0: [15, 22, 65.5, 72.5], 1: [] }, doors: { 0: [19, 68] }, chim: [3.6, 26.4, 61.4, 84] },
  { id: 'wa', b: bar([-359.5, -527.1], 90 * DEG, 34.8, 14.1), walls: { 0: [[6.8, 34.8]], 1: [[6.8, 21.1]] }, roofs: [[0, 34.8, 0, 1]], end1: 1,
    cg: { 0: [], 1: [] }, dorm: { 0: [12, 18, 24, 30], 1: [12, 18] }, doors: { 0: [21] }, chim: [31] },
  { id: 'ww', b: bar([-416, -506], 0, 49.45, 13.7), walls: { 0: [[0, 42.4]], 1: [[0, 42.4]], e0: 1 }, roofs: [[0, 49.45, 1, 0]],
    cg: { 0: [21], 1: [12, 31] }, dorm: { 0: [5, 11, 31, 37], 1: [4, 21.5, 38] }, doors: { 1: [21.5] }, chim: [4] },
  { id: 'ea', b: bar([-286.2, -527.1], 90 * DEG, 38.4, 15), walls: { 0: [[6.8, 22.6]], 1: [[6.8, 38.4]] }, roofs: [[0, 38.4, 0, 1]], end1: 1,
    cg: { 0: [], 1: [22] }, dorm: { 0: [12, 18], 1: [11, 32] }, doors: { 1: [33] }, chim: [35] },
  { id: 'ew', b: bar([-293.7, -504.5], 0, 47.6, 15.8), walls: { 0: [[7.5, 47.6]], 1: [[7.5, 47.6]], e1: 1 }, roofs: [[0, 47.6, 0, 1]],
    cg: { 0: [28], 1: [20, 37] }, dorm: { 0: [14, 20, 36, 42], 1: [12, 28.5, 43] }, doors: { 1: [28.5] }, chim: [44] },
];
for (const w of WINGS) if (w.end1) w.walls.e1 = 1;

function plaqueTex() {
  const [c, g] = cnv(256, 128);
  g.fillStyle = '#ddd5c4'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#9c9382'; g.lineWidth = 4; g.strokeRect(6, 6, 244, 116);
  g.fillStyle = '#4e483c'; g.font = 'italic bold 44px Georgia, "Times New Roman", serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Spitzer', 128, 42); g.fillText('Court', 128, 92);
  return ct(c);
}

function lozengeTex() {
  // Carved Tudor X-lozenge Indiana limestone spandrel panels for the 3-story gate tower oriels (photo 05)
  const [c, g] = cnv(256, 128);
  g.fillStyle = '#e5ddcb'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#a39985'; g.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const x0 = i * 64 + 4, w = 56, y0 = 10, h = 108;
    g.strokeRect(x0, y0, w, h);
    // carved diamond/lozenge inside each bay
    g.beginPath();
    g.moveTo(x0 + w / 2, y0 + 8); g.lineTo(x0 + w - 8, y0 + h / 2);
    g.lineTo(x0 + w / 2, y0 + h - 8); g.lineTo(x0 + 8, y0 + h / 2); g.closePath();
    g.fillStyle = '#cfc5b0'; g.fill(); g.stroke();
    // central rosette dot
    g.beginPath(); g.arc(x0 + w / 2, y0 + h / 2, 7, 0, Math.PI * 2);
    g.fillStyle = '#f0ead9'; g.fill();
  }
  return ct(c);
}

function shieldTex() {
  // Carved limestone Purdue coat-of-arms shield for stepped central tower gables (photo 05)
  const [c, g] = cnv(128, 160);
  g.fillStyle = '#dfd7c5'; g.fillRect(0, 0, 128, 160);
  g.strokeStyle = '#8f8674'; g.lineWidth = 6;
  g.beginPath();
  g.moveTo(18, 16); g.lineTo(110, 16); g.lineTo(110, 88);
  g.quadraticCurveTo(110, 134, 64, 148); g.quadraticCurveTo(18, 134, 18, 88); g.closePath();
  g.fillStyle = '#ece5d4'; g.fill(); g.stroke();
  g.beginPath(); g.moveTo(64, 20); g.lineTo(64, 142); g.moveTo(22, 76); g.lineTo(106, 76);
  g.lineWidth = 4; g.stroke();
  return ct(c);
}

export async function build(G = {}, zone = {}) {
  void zone;
  const T = G.terrain || null;
  const CARY_PAD = [[-425, -624], [-235, -624], [-235, -485], [-425, -485]];
  const baseY = T ? T.footprintBaseY(CARY_PAD) : 0;
  if (T && T.flattenPoly) T.flattenPoly(CARY_PAD, baseY, 5);
  // ground-floor interior of the S wing west block (Knight Spot grill + lounge), entered by the open north door (S wing u 19)
  const CI = caryInterior(baseY);

  const PO = (f) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
  const pWin = parallaxGlassMaterial({
    name: 'cary_parallax_glass',
    room: [3.2, 3.0, 4.8],
    lit: 0.34,
    seed: 1928,
    color: 0x262b30,
    warm: [1.0, 0.78, 0.50],
    cool: [0.76, 0.86, 0.96],
    strength: 0.85,
    params: { side: DoubleSide }, // some faces (north tower/flank) wind the other way: never let a pane cull and open a see-through hole,
  });
  // gate tower: photos show near-black glass in the stone bay and the transomed lights, so a dimmer, less reflective pane
  const pWinT = parallaxGlassMaterial({ name: 'cary_tower_glass', room: [3.0, 3.0, 4.2], lit: 0.18, seed: 1929, color: 0x16191c, warm: [0.9, 0.72, 0.5], cool: [0.6, 0.66, 0.74], strength: 0.6, fresnel: 0.2, envMapIntensity: 0.28, params: { side: DoubleSide } });

  // dark multicolour slate blend (grey-green, dull red, purple, charcoal), roofs use uv 1/3 (1 uv = 3 m): tile 1.5x to keep 2 m per texture
  const caryRoof = () => { const m = mixTileMat({ pal: 'cary', seed: 91, roughness: 0.82 }); for (const k of ['map', 'normalMap']) { const t = m[k].clone(); t.repeat.set(1.5, 1.5); t.needsUpdate = true; m[k] = t; } return m; };
  const M = {
    // mixed red-brown face brick with darker and lighter units and American-bond header courses (photos); 1 uv = 1.4 m (KB)
    brick: std({ map: brickTex({ seed: 1928, base: [132, 60, 50], jit: 34, dark: 0.3, light: 0.12, mortar: '#b2a998', bl: 0.2, ch: 0.07, tw: 1.4, th: 1.4, px: 512, headerEvery: 6 }), roughness: 0.9 }),
    stone: std({ map: tex('hifi/cary-quad/stone.jpg'), color: 0xffffff, emissive: 0x565249, roughness: 0.84 }),
    lozenge: std({ map: lozengeTex(), roughness: 0.84 }),
    shield: std({ map: shieldTex(), roughness: 0.82 }),
    roof: caryRoof(),
    reveal: std({ color: 0xd4cbb8, roughness: 0.88 }),
    win: pWin,
    twin: pWinT,
    mullion: std({ color: 0x232629, roughness: 0.6, metalness: 0.25 }),
    door: std({ color: 0x3b2619, roughness: 0.72 }),
    pot: std({ color: 0xa4553a, roughness: 0.85 }),
    flat: std({ color: 0x77736c, roughness: 0.95 }),
    iron: std({ color: 0x161719, roughness: 0.45, metalness: 0.65 }),
    pipe: std({ color: 0x3d4541, roughness: 0.55, metalness: 0.35 }), // painted copper-green downspouts (photos)
    lamp: new MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xffe4a8, emissiveIntensity: 1.6, roughness: 0.3, side: DoubleSide }),
    plaque: std({ map: plaqueTex(), roughness: 0.85 }),
    conc: std({ color: 0xd8d3c8, roughness: 0.9 }),
  };
  const MG = {
    grass: std({ map: tex('walk/grass-albedo.jpg'), color: 0xd8eaa4, roughness: 1, ...PO(-2) }),
    walk: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xebe7df, roughness: 0.95, ...PO(-4) }),
    plaza: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xe6ddd0, roughness: 0.9, ...PO(-5) }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const BG = Object.fromEntries(Object.entries(MG).map(([k, m]) => [k, new Buf(m)]));
  const near = new Group(), far = new Group(), base = new Group();
  near.name = 'cary-near'; far.name = 'cary-far'; base.name = 'cary-ground';

  const WB = (glass = B.win, wall = B.brick) => ({ wall, reveal: B.reveal, glass, stone: B.stone, void: B.door });
  const winH = (c, f, w = 1.45) => ({ s0: c - w / 2, s1: c + w / 2, h0: f + 0.75, h1: f + 2.45, d: 0.22, frame: 0.19 });
  const quoins = (F, s, dir, y0, y1, o = 0, wl = 0.82, ws = 0.48) => {
    for (let y = y0, m = 0; y + 0.5 < y1; y += 0.62, m++) {
      const w = m % 2 ? ws : wl, a = dir > 0 ? s : s - w, b = dir > 0 ? s + w : s;
      fband(B.stone, F, a, b, y, y + 0.55, o, o + 0.045, KS);
    }
  };
  const doorH = (c) => ({ s0: c - 1.0, s1: c + 1.0, h0: 0, h1: 3.1, arch: 0.75, d: 0.5, glass: false, frame: 0.24, sill: false });
  const trims = (F, s0, s1, o = 0, gaps = [], cornice = true) => {
    const split = (y0, y1, d) => {
      let a = s0;
      for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
        if (g0 > a) fband(B.stone, F, a, Math.min(g0, s1), y0, y1, o, o + d, KS);
        a = Math.max(a, g1);
      }
      if (s1 > a) fband(B.stone, F, a, s1, y0, y1, o, o + d, KS);
    };
    split(-1.2, 1.05, 0.09); split(3.55, 3.85, 0.08);
    if (cornice) fband(B.stone, F, s0, s1, E - 0.45, E, o, o + 0.16, KS);
  };
  const ovWin = (F, s0, s1, y0, y1, o, glass = B.win) => {
    fq(glass, F, s0, s1, y0, y1, o + 0.02, 1);
    const f = 0.13, sm = (s0 + s1) / 2, ym = (y0 + y1) / 2;
    fq(B.mullion, F, sm - 0.03, sm + 0.03, y0, y1, o + 0.035, 1);
    fq(B.mullion, F, s0, s1, ym - 0.03, ym + 0.03, o + 0.035, 1);
    fq(B.stone, F, s0 - f, s0, y0 - 0.1, y1 + f, o + 0.04, KS);
    fq(B.stone, F, s1, s1 + f, y0 - 0.1, y1 + f, o + 0.04, KS);
    fq(B.stone, F, s0, s1, y1, y1 + f, o + 0.04, KS);
    fq(B.stone, F, s0 - f, s1 + f, y0 - 0.12, y0, o + 0.06, KS);
  };
  // Add crisp dark leaded casement center mullion + transom bars inside each window opening
  const addCasementBars = (F, holes, o = 0) => {
    for (const h of holes) {
      if (h.glass === false || h.open) continue;
      const d = h.d ?? 0.22, sm = (h.s0 + h.s1) / 2, ytr = h.h0 + (h.h1 - h.h0) * 0.72;
      fq(B.mullion, F, sm - 0.035, sm + 0.035, h.h0, h.h1, o - d + 0.025, 1);
      fq(B.mullion, F, h.s0, h.s1, ytr - 0.03, ytr + 0.03, o - d + 0.025, 1);
    }
  };
  const sideFace = (b, side) => { const v = side ? b.D : 0; return face(b.W(0, v), b.W(b.L, v), b.C); };
  const endFace = (b, end) => { const u = end ? b.L : 0; return face(b.W(u, 0), b.W(u, b.D), b.C); };
  const chimney = (b, u, ridge) => {
    const c = b.W(u, b.D / 2);
    obox(B.brick, c, b.u, 1.1, 0.55, ridge - 2.5, ridge + 2.3, KB);
    obox(B.stone, c, b.u, 1.25, 0.68, ridge + 2.3, ridge + 2.6, KS);
    obox(B.stone, c, b.u, 1.15, 0.6, ridge + 1.4, ridge + 1.6, KS);
    for (const d of [-0.65, 0, 0.65]) {
      const p = b.W(u + d, b.D / 2);
      cylY(B.pot, p[0], p[1], 0.2, ridge + 2.6, ridge + 3.35, 8, 0.15);
    }
  };

  // Helper: Crenellated 1-storey Indiana limestone Tudor entrance porch + 3-rail concrete steps (photo 07)
  const buildOuterTudorPorch = (F, c, oBase = CGP) => {
    const pw = 3.8, pd = 1.35, ph = 4.55;
    const s0 = c - pw / 2, s1 = c + pw / 2;
    const pFL = F.P(s0, 0, oBase + pd), pFR = F.P(s1, 0, oBase + pd);
    const pBL = F.P(s0, 0, oBase), pBR = F.P(s1, 0, oBase);
    // Projecting limestone surround box & crenellated parapet
    const Fp = face([pFL[0], pFL[2]], [pFR[0], pFR[2]], [pBL[0], pBL[2]]);
    wallHoles(WB(B.win, B.stone), Fp, 0, Fp.L, 0.9, ph, [
      { s0: Fp.L / 2 - 0.95, s1: Fp.L / 2 + 0.95, h0: 0.9, h1: 3.45, arch: 0.65, d: 0.55, glass: false, frame: 0.18, sill: false },
    ], { k: KS });
    // Side walls of limestone porch
    for (const s of [s0, s1]) B.stone.q(F.P(s, 0, oBase), F.P(s, 0, oBase + pd), F.P(s, ph, oBase + pd), F.P(s, ph, oBase), KS, KS);
    fband(B.stone, Fp, -0.05, Fp.L + 0.05, ph - 0.22, ph, 0, 0.12, KS);
    crenels(B.stone, [[pFL[0], pFL[2]], [pFR[0], pFR[2]]], ph, { closed: false, h: 0.55, mw: 0.55, gw: 0.35, th: 0.3 });
    // Hanging black iron lantern above Tudor arch
    const lpt = Fp.P(Fp.L / 2, 3.65, 0.28);
    beam(B.iron, [lpt[0], 3.9, lpt[2]], [lpt[0], 3.55, lpt[2]], 0.05);
    obox(B.lamp, [lpt[0], lpt[2]], [Fp.du, Fp.dv], 0.13, 0.13, 3.25, 3.55);
    // Wide concrete stair (6 steps, total rise 0.9 m) + sloped limestone cheek walls + 3 black iron handrails
    const steps = 6, rise = 0.9, run = 2.1, sw = 3.2;
    for (let i = 0; i < steps; i++) {
      const yTop = rise - (i * rise) / steps;
      const d0 = oBase + pd + (i * run) / steps, d1 = oBase + pd + ((i + 1) * run) / steps;
      const q = [F.P(c - sw / 2, 0, d0), F.P(c + sw / 2, 0, d0), F.P(c + sw / 2, 0, d1), F.P(c - sw / 2, 0, d1)].map((p) => [p[0], p[2]]);
      prism(B.conc, q, 0, yTop, 0.5);
    }
    // Sloped limestone cheek walls
    for (const sd of [-1, 1]) {
      const xs = c + sd * (sw / 2 + 0.22);
      const b0 = F.P(xs - 0.22, 0, oBase + pd), b1 = F.P(xs + 0.22, 0, oBase + pd);
      const b2 = F.P(xs + 0.22, 0, oBase + pd + run), b3 = F.P(xs - 0.22, 0, oBase + pd + run);
      box8(B.stone, [b0, b1, b2, b3], [
        [b0[0], rise + 0.45, b0[2]], [b1[0], rise + 0.45, b1[2]],
        [b2[0], 0.45, b2[2]], [b3[0], 0.45, b3[2]],
      ], KS);
    }
    // 3 black iron tubular handrails (left, center, right)
    for (const sd of [-1, 0, 1]) {
      const xr = c + sd * (sw / 2 - 0.12);
      const rTop = F.P(xr, rise + 0.92, oBase + pd + 0.1), rBot = F.P(xr, 0.92, oBase + pd + run);
      beam(B.iron, rTop, rBot, 0.045);
      beam(B.iron, F.P(xr, rise, oBase + pd + 0.1), rTop, 0.04);
      beam(B.iron, F.P(xr, 0, oBase + pd + run), rBot, 0.04);
    }
  };

  // ---------- 1. Residence Wings ----------
  for (const wg of WINGS) {
    const b = wg.b, t = (RIDGE - E) / (b.D / 2);
    for (const side of [0, 1]) {
      const F = sideFace(b, side), cgs = wg.cg[side] || [], doors = wg.doors?.[side] || [];
      for (const [u0, u1] of wg.walls[side] || []) {
        const holes = [], gaps = [], n = Math.max(1, Math.round((u1 - u0) / BAY)), st = (u1 - u0) / n;
        const dHere = doors.filter((d) => d > u0 + 1.5 && d < u1 - 1.5 && !cgs.some((g) => Math.abs(d - g) < CGW / 2));
        for (let i = 0; i < n; i++) {
          const c = u0 + st * (i + 0.5);
          if (cgs.some((g) => Math.abs(c - g) < CGW / 2 + 0.75) || c - 0.9 < u0 + 0.2 || c + 0.9 > u1 - 0.2) continue;
          const nd = dHere.some((d) => Math.abs(c - d) < 2.3);
          for (const f of nd ? FL.slice(1) : FL) holes.push(winH(c, f));
        }
        for (const d of dHere) { holes.push(wg.id === 's' && side === 0 && d === 19 ? { ...doorH(d), open: true } : doorH(d)); gaps.push([d - 1.3, d + 1.3]); }
        wallHoles(WB(), F, u0, u1, 0, E, holes, { k: KB });
        addCasementBars(F, holes, 0);
        trims(F, u0, u1, 0, gaps);
      }
      // Cross-gable projecting bays
      for (const c of cgs) {
        const s0 = c - CGW / 2, s1 = c + CGW / 2;
        const door = doors.some((d) => Math.abs(d - c) < CGW / 2);
        const isOuterPorch = wg.outerPorchSide === side && door;
        const holes = [];
        for (const f of FL) for (const d of [-1.85, 1.85]) if (!(door && f === FL[0])) holes.push(winH(c + d, f));
        if (door && !isOuterPorch) holes.push(doorH(c));
        wallHoles(WB(), F, s0, s1, 0, E, holes, { o: CGP, k: KB });
        addCasementBars(F, holes, CGP);
        for (const s of [s0, s1]) B.brick.q(F.P(s, 0, 0), F.P(s, 0, CGP), F.P(s, E, CGP), F.P(s, E, 0), KB, KB);
        quoins(F, s0, 1, 1.0, E - 0.45, CGP); quoins(F, s1, -1, 1.0, E - 0.45, CGP);
        for (const sp of [s0 - 0.28, s1 + 0.28]) { fband(B.pipe, F, sp - 0.055, sp + 0.055, 0.15, E - 0.25, 0.03, 0.14, 1); fband(B.pipe, F, sp - 0.16, sp + 0.16, E - 0.45, E - 0.2, 0.03, 0.2, 1); } // downspouts + heads
        trims(F, s0, s1, CGP, door ? [[c - 1.5, c + 1.5]] : []);
        if (isOuterPorch) buildOuterTudorPorch(F, c, CGP);
        crossGable(B.roof, B.brick, B.stone, b, c, CGW, side, { E, t, p: CGP, parapet: 0.4, kw: KB });
        // 3-light attic Tudor window in cross-gable peak (photo 07)
        ovWin(F, c - 1.05, c + 1.05, E + 0.55, E + 2.35, CGP);
      }
      for (const c of wg.dorm[side] || []) dormer(B.roof, B.brick, B.win, B.stone, b, c, side, { E, t, dv: 0.9, w: 1.7, h: 1.55 });
    }
    for (const end of [0, 1]) {
      if (!wg.walls['e' + end]) continue;
      const F = endFace(b, end), L = F.L, holes = [];
      for (const f of FL) for (const d of [-2.6, 2.6]) holes.push(winH(L / 2 + d, f));
      wallHoles(WB(), F, 0, L, 0, E, holes, { k: KB });
      addCasementBars(F, holes, 0);
      trims(F, 0, L, 0, [], true);
      quoins(F, 0, 1, 1.0, E - 0.45); quoins(F, L, -1, 1.0, E - 0.45);
      ovWin(F, L / 2 - 0.8, L / 2 + 0.8, E + 0.7, E + 2.7, 0);
      ovWin(F, L / 2 - 0.4, L / 2 + 0.4, E + 3.6, E + 4.6, 0);
    }
    for (const [u0, u1, g0, g1] of wg.roofs) {
      gableRoof(B.roof, B.brick, B.stone, wg.b, { E, t, ov: 0.35, endOv: 0.25, parapet: 0.45, ends: [!!g0, !!g1], u0: g0 ? u0 : u0 + 0.25, u1: g1 ? u1 : u1 - 0.25, k: 1 / 3, kw: KB });
    }
    for (const u of wg.chim) chimney(b, u, RIDGE);
  }

  // ---------- 2. Central Crenellated Gate Tower (4 Turrets + BOTH North & South Carved-Lozenge Limestone Oriels!) ----------
  const tur = (cx, cz) => {
    const h = 2.3, c = 1.35; // regular octagon (photos), 1.9 m faces
    return [[cx - h + c, cz - h], [cx + h - c, cz - h], [cx + h, cz - h + c], [cx + h, cz + h - c], [cx + h - c, cz + h], [cx - h + c, cz + h], [cx - h, cz + h - c], [cx - h, cz - h + c]];
  };
  const TF = [1.0, 4.0, 7.0, 10.0, 13.0, 16.0, 19.0];
  for (const cz of [TN, TS]) {
    for (const cx of [TX - 4.9, TX + 4.9]) {
      const ring = tur(cx, cz);
      for (let i = 0; i < 8; i++) {
        const F = face(ring[i], ring[(i + 1) % 8], [cx, cz]), L = F.L;
        if (i % 2) {
          // diagonal faces: plain brick, limestone long-and-short quoins on both angles
          fq(B.brick, F, 0, L, -1.2, TH, 0, KB);
          quoins(F, 0, 1, 1.05, TH - 0.95, 0, 0.5, 0.3); quoins(F, L, -1, 1.05, TH - 0.95, 0, 0.5, 0.3);
        } else {
          const nz = F.n[1], nx = F.n[0];
          const outerZ = (cz === TN && nz < -0.5) || (cz === TS && nz > 0.5);
          const outerX = Math.sign(nx) === Math.sign(cx - TX) && Math.abs(nx) > 0.5;
          const floors = outerZ ? TF : outerX ? [16.0, 19.0] : [19.0];
          const tholes = floors.map((f) => ({ ...winH(L / 2, f, f < 19 ? 1.1 : 0.8), frame: 0.11 }));
          wallHoles(WB(), F, 0, L, 0, TH, tholes, { k: KB });
          addCasementBars(F, tholes, 0);
          // quoin returns on the angles
          quoins(F, 0, 1, 1.05, TH - 0.95, 0, 0.26, 0.15); quoins(F, L, -1, 1.05, TH - 0.95, 0, 0.26, 0.15);
        }
        fband(B.stone, F, 0, L, -1.2, 1.05, 0, 0.08, KS);
        for (const y of [5.2, 16.0, 19.0]) fband(B.stone, F, -0.02, L + 0.02, y - 0.22, y, 0, 0.1, KS);
        fband(B.stone, F, 0, L, TH - 0.9, TH - 0.5, 0, 0.14, KS);
      }
      fillPoly(B.flat, ring, TH - 0.05, 0.5);
      crenels(B.stone, ring, TH, { h: 0.9, mw: 0.82, gw: 0.52, th: 0.42 });
    }
  }

  // Central Gate Tower faces (BOTH North Spitzer Court AND South Forecourt carry the 4-lancet Gothic tracery window + 3-story carved-lozenge limestone oriel!)
  const bx0 = TX - 2.6, bx1 = TX + 2.6;
  fillPoly(B.flat, boxRing(TX - 7.1, -533.9, TX + 7.1, -520.3), BH - 0.1, 0.5);
  for (const x of [TX - 7.1, TX + 7.1]) {
    const F = face([x, TN + 2.3], [x, TS - 2.3], [TX, -527]);
    fq(B.brick, F, 0, F.L, FH - 0.5, BH, 0, KB);
    fband(B.stone, F, 0, F.L, BH - 0.5, BH, 0, 0.1, KS);
    crenels(B.stone, [[x, TN + 2.3], [x, TS - 2.3]], BH, { closed: false, h: 0.8, mw: 0.8, gw: 0.55, th: 0.4 });
  }
  for (const zf of [-533.9, -520.3]) {
    const F = face([bx0, zf], [bx1, zf], [TX, -527]), L = F.L;
    // Photo design (same on both faces): a transomed 3-light window on the ground floor and a 3-light window above it, both
    // in limestone surrounds on brick; then a flat limestone bay on a corbel shelf with two 3-light floors and carved lozenge
    // panels, two single lights flanking a niche, the shield and the stepped parapet.
    const m = L / 2, lights = (y0, y1, w) => { const a = m - w / 2, lw = w / 3; return [0, 1, 2].map((j) => ({ s0: a + j * lw + 0.07, s1: a + (j + 1) * lw - 0.07, h0: y0, h1: y1, d: 0.2, frame: 0, sill: false })); };
    const low = [...lights(0.9, 3.7, 3.0), ...lights(4.75, 6.55, 2.9)];
    wallHoles(WB(B.twin), F, 0, L, 0, 7.4, low, { k: KB });
    addCasementBars(F, low, 0);
    for (const [y0, y1, w] of [[0.9, 3.7, 3.0], [4.75, 6.55, 2.9]]) {
      const a = m - w / 2, b2 = m + w / 2;
      fband(B.stone, F, a - 0.22, b2 + 0.22, y1, y1 + 0.24, 0, 0.1, KS); // head
      fband(B.stone, F, a - 0.28, b2 + 0.28, y0 - 0.16, y0, 0, 0.12, KS); // sill
      fband(B.stone, F, a - 0.22, a + 0.07, y0, y1, 0, 0.06, KS); fband(B.stone, F, b2 - 0.07, b2 + 0.22, y0, y1, 0, 0.06, KS); // jambs
      for (const j of [1, 2]) { const sm = a + (w / 3) * j; fband(B.stone, F, sm - 0.07, sm + 0.07, y0, y1, 0, 0.04, KS); } // stone mullions
    }
    fband(B.stone, F, 0, L, 4.12, 4.32, 0, 0.07, KS);
    fband(B.stone, F, 0, L, -1.2, 1.05, 0, 0.08, KS); // water table
    // limestone bay 7.4 .. 16.4, standing 0.28 proud of the brick
    const bw = 3.3, ba = m - bw / 2, bb = m + bw / 2, P0 = 0.28;
    fq(B.brick, F, 0, ba, 7.4, BH, 0, KB); fq(B.brick, F, bb, L, 7.4, BH, 0, KB); fq(B.brick, F, ba, bb, 16.4, BH, 0, KB);
    const up = [...lights(7.95, 9.85, 2.7), ...lights(10.95, 12.85, 2.7),
      { s0: m - 1.2, s1: m - 0.5, h0: 13.95, h1: 15.75, d: 0.2, frame: 0, sill: false }, { s0: m + 0.5, s1: m + 1.2, h0: 13.95, h1: 15.75, d: 0.2, frame: 0, sill: false }];
    wallHoles(WB(B.twin, B.stone), F, ba, bb, 7.4, 16.4, up, { o: P0, k: KS });
    addCasementBars(F, up, P0);
    for (const sx of [ba, bb]) B.stone.q(F.P(sx, 7.4, 0), F.P(sx, 7.4, P0), F.P(sx, 16.4, P0), F.P(sx, 16.4, 0), KS, KS);
    for (const fy of [9.95, 12.95]) fq(B.lozenge, F, ba + 0.15, bb - 0.15, fy, fy + 0.85, P0 + 0.02, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    fband(B.stone, F, m - 0.32, m + 0.32, 13.95, 15.75, P0, P0 + 0.12, KS); // niche pier between the singles
    fband(B.stone, F, ba - 0.12, bb + 0.12, 7.0, 7.4, 0, P0 + 0.12, KS); // corbel shelf
    for (let k = 0; k < 6; k++) { const sc = ba + 0.2 + k * ((bw - 0.4) / 5); fband(B.stone, F, sc - 0.1, sc + 0.1, 6.7, 7.0, 0, 0.22, KS); } // corbels
    fband(B.stone, F, ba - 0.1, bb + 0.1, 16.4, 16.62, 0, P0 + 0.08, KS); // bay cornice

    // Stepped limestone central gable parapet + carved Purdue heraldic shield
    for (const [hw, y0, y1] of [[2.6, BH, BH + 0.85], [1.8, BH + 0.85, BH + 1.65], [1.0, BH + 1.65, BH + 2.45]]) {
      obox(B.stone, F.P(L / 2, 0, 0).filter((_, i) => i !== 1), [1, 0], hw, 0.28, y0, y1, KS);
    }
    fq(B.shield, F, L / 2 - 0.65, L / 2 + 0.65, BH - 1.95, BH - 0.3, 0.16, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }

  // ---------- 3. Flanking Crenellated Gateway Blocks with TWIN OPEN POINTED TUDOR SALLY-PORT ARCHWAYS! ----------
  const sallyCenters = [TX - SALLY_DX, TX + SALLY_DX];
  for (const [x0, x1, scx] of [[TX - 14.7, TX - 7.1, sallyCenters[0]], [TX + 7.1, TX + 14.7, sallyCenters[1]]]) {
    for (const zf of [-533.9, -520.3]) {
      const F = face([x0, zf], [x1, zf], [TX, -527]), L = F.L;
      const ds = Math.hypot(scx - x0, 0), outerS = x0 < TX ? 0 : L;
      // photo: the pointed arch sits in a limestone frontispiece (buttressed sides, carved band), one column of stone-mullioned
      // 2-light windows above it, quoins on the outer angle, crenellated parapet
      const arch = { s0: ds - SALLY_HW, s1: ds + SALLY_HW, h0: 0, h1: SALLY_H, arch: SALLY_ARCH, d: 0.55, frame: 0, sill: false, open: true };
      const holes = [arch];
      for (const f of [5.15, 7.95, 10.75]) holes.push({ s0: ds - 0.95, s1: ds + 0.95, h0: f, h1: f + 1.7, d: 0.22, frame: 0.17 });
      wallHoles(WB(), F, 0, L, 0, FH, holes, { k: KB });
      addCasementBars(F, holes, 0);
      for (const h of holes.slice(1)) fband(B.stone, F, ds - 0.07, ds + 0.07, h.h0, h.h1, -0.22, 0.02, KS);
      trims(F, 0, L, 0, [[ds - 2.1, ds + 2.1]], false);
      const FW = 2.05, FO = 0.22, FT = 4.95;
      wallHoles(WB(B.win, B.stone), F, ds - FW, ds + FW, 0, FT, [{ ...arch, d: FO }], { o: FO, k: KS });
      for (const sx of [ds - FW, ds + FW]) B.stone.q(F.P(sx, 0, 0), F.P(sx, 0, FO), F.P(sx, FT, FO), F.P(sx, FT, 0), KS, KS);
      fq(B.lozenge, F, ds - FW + 0.45, ds + FW - 0.45, SALLY_H + 0.2, FT - 0.12, FO + 0.015, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      fband(B.stone, F, ds - FW - 0.08, ds + FW + 0.08, FT, FT + 0.2, 0, FO + 0.12, KS); // cap
      for (const sx of [ds - FW, ds + FW - 0.42]) { fband(B.stone, F, sx, sx + 0.42, 0, 3.0, FO, FO + 0.22, KS); fband(B.stone, F, sx + 0.04, sx + 0.38, 3.0, FT + 0.6, FO, FO + 0.12, KS); } // buttresses with a set-off
      fband(B.stone, F, 0, L, FH - 0.5, FH, 0, 0.12, KS);
      crenels(B.stone, [F.P(0, 0, 0), F.P(L, 0, 0)].map((p) => [p[0], p[2]]), FH, { closed: false, h: 0.8, mw: 0.8, gw: 0.55, th: 0.4 });
      quoins(F, outerS, outerS ? -1 : 1, 1.05, FH - 0.5, 0, 0.62, 0.36);
    }
    fillPoly(B.flat, boxRing(x0, -533.9, x1, -520.3), FH - 0.15, 0.5);

    // Vaulted pointed-arch Tudor sally-port tunnel connecting South Forecourt <-> Spitzer Court (13.6 m deep!)
    const Ftun = face([scx - SALLY_HW, -520.3], [scx + SALLY_HW, -520.3], [scx, -527]);
    archVault(B.stone, Ftun, 0, SALLY_HW * 2, 0, SALLY_H - SALLY_ARCH, SALLY_ARCH, -0.5, -13.1, { n: 8, k: KS, walls: true });
    // Stone transverse vault ribs & hanging passage lanterns inside each sally-port
    for (const zd of [-3.4, -6.8, -10.2]) {
      archVault(B.reveal, Ftun, 0.05, SALLY_HW * 2 - 0.05, 0, SALLY_H - SALLY_ARCH - 0.08, SALLY_ARCH - 0.06, zd - 0.18, zd + 0.18, { n: 8, k: KS, walls: false });
      const lp = Ftun.P(SALLY_HW, SALLY_H - 0.35, zd);
      beam(B.iron, [lp[0], SALLY_H - 0.08, lp[2]], [lp[0], SALLY_H - 0.42, lp[2]], 0.04);
      obox(B.lamp, [lp[0], lp[2]], [1, 0], 0.12, 0.12, SALLY_H - 0.7, SALLY_H - 0.42);
    }
    // Smooth stone tunnel floor paving (flush with both courts)
    fillPoly(BG.plaza, boxRing(scx - SALLY_HW - 0.1, -534.5, scx + SALLY_HW + 0.1, -519.7), 0.045, 0.35);
  }

  // ---------- 4. South Forecourt Pierced Limestone Gothic Balustrade Terrace & North Spitzer Court Terrace ----------
  // South Forecourt raised terrace & pierced Gothic limestone balustrade in front of Gate Tower (photo 02!)
  // Low limestone plinth and step along the tower front with ball finials on short piers (photos; no balustrade)
  {
    prism(B.stone, boxRing(TX - 7.1, -520.3, TX + 7.1, -519.2), 0, 0.42, KS);
    prism(B.stone, boxRing(TX - 6.3, -519.2, TX + 6.3, -518.75), 0, 0.21, KS);
    for (const sx of [-1, 1]) {
      const x = TX + sx * 6.75, z = -518.95;
      prism(B.stone, boxRing(x - 0.3, z - 0.3, x + 0.3, z + 0.3), 0, 0.85, KS);
      prism(B.stone, boxRing(x - 0.36, z - 0.36, x + 0.36, z + 0.36), 0.85, 0.95, KS);
      cylY(B.stone, x, z, 0.12, 0.95, 1.06, 8, 0.24); cylY(B.stone, x, z, 0.24, 1.06, 1.3, 8, 0.24, false); cylY(B.stone, x, z, 0.24, 1.3, 1.48, 8, 0.05);
    }
  }
  // North Spitzer Court terrace (leaves both sally-port exits at TX ± 10.9 wide open!)
  prism(B.stone, boxRing(TX - 8.6, -538.4, TX + 8.6, -533.9), 0, 0.28, KS);
  prism(B.stone, boxRing(TX - 6.5, -538.4, TX + 6.5, -537.9), 0.28, 0.98, KS);
  for (const x of [TX - 6.5, TX - 2.2, TX + 2.2, TX + 6.5]) prism(B.stone, boxRing(x - 0.3, -538.55, x + 0.3, -537.75), 0, 1.32, KS);

  // ---------- 5. Grounds: Spitzer Court Lawns, Ring Paths, Forecourt Plaza, Planters & Lantern Piers ----------
  const court = [[-408.4, -596.5], [-253.1, -594.8], [-253.1, -534.2], [-408.4, -534.2]];
  fillPoly(BG.grass, court, 0.02, 0.25);
  const fore = [[-359.3, -520.2], [-301.4, -520.2], [-301.4, -488.0], [-359.3, -488.0]];
  fillPoly(BG.grass, fore, 0.02, 0.25);
  ribbon(BG.walk, [[TX, -628], [TX, -538.4]], 6.4, 0.05, 0.25);
  ribbon(BG.walk, [[-408.4, -536.6], [-253.1, -536.6]], 3.2, 0.048, 0.25);
  // Direct sally-port approach walks on both North & South sides
  for (const sx of sallyCenters) {
    ribbon(BG.plaza, [[sx, -512.0], [sx, -539.0]], 3.4, 0.052, 0.3);
  }
  // aerial (esri): Spitzer Court is two full elliptical loops whose inner ends kiss the central walk (a figure eight), not D-shapes
  const loop = (sx) => {
    const xc = TX + sx * 38.95, zc = -566.4, a = 35.95, r = 25.4, p = [];
    for (let i = 0; i <= 48; i++) { const t = (i / 48) * Math.PI * 2; p.push([xc + a * Math.cos(t), zc + r * Math.sin(t)]); }
    return p;
  };
  for (const sx of [-1, 1]) {
    ribbon(BG.walk, loop(sx), 2.4, 0.045, 0.25);
    ribbon(BG.walk, [[TX + sx * 3, -539], [TX + sx * 12, -541]], 2.2, 0.045, 0.25);
  }
  fillPoly(BG.plaza, boxRing(TX - 15, -520.2, TX + 15, -512.5), 0.05, 0.3);
  ribbon(BG.plaza, [[TX, -512.5], [TX, -486]], 7.0, 0.05, 0.3);
  for (const [a, b] of [[[-352, -517.5], [-308, -486]], [[-308, -517.5], [-352, -486]]]) ribbon(BG.walk, [a, b], 2.4, 0.045, 0.25);
  {
    const p = [];
    for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; p.push([TX + 20.5 * Math.cos(a), -500.5 + 15.5 * Math.sin(a)]); }
    ribbon(BG.walk, p, 2.2, 0.04, 0.25);
  }

  const solids = [];
  const boxes = [];
  const navOpen = [];
  const addSolid = (poly, y0 = -2, y1 = E, opts = {}) => solids.push({ poly, baseY: baseY + y0, topY: baseY + y1, surface: opts.surface || 'concrete', noNav: !!opts.noNav, noProxy: !!opts.noProxy });

  // Planters and iron railings along the forecourt walk (leaves sally-port approaches clear!)
  for (const sx of [-1, 1]) {
    for (const z of [-509.5, -497]) {
      const r = boxRing(TX + sx * 3.7 - 0.9, z - 3, TX + sx * 3.7 + 0.9, z + 3);
      prism(B.brick, r, 0, 0.55, KB);
      prism(B.stone, boxRing(TX + sx * 3.7 - 1.0, z - 3.1, TX + sx * 3.7 + 1.0, z + 3.1), 0.55, 0.68, KS);
      fillPoly(B.flat, r, 0.7, 0.5);
      addSolid(r, 0, 0.75);
    }
    const xr = TX + sx * 5.2;
    for (let z = -512; z <= -489; z += 2.3) cylY(B.iron, xr, z, 0.05, 0, 1.0, 6, 0.045, true);
    for (const y of [0.55, 0.95]) {
      const p0 = [xr, y, -512], p1 = [xr, y, -489.3];
      B.iron.q([p0[0] - 0.02, y, p0[2]], [p1[0] - 0.02, y, p1[2]], [p1[0] - 0.02, y + 0.04, p1[2]], [p0[0] - 0.02, y + 0.04, p0[2]], 1, 1);
    }
  }

  // Spitzer Court octagonal brick-and-limestone lantern piers at BOTH North entrance (-617.5) & South W. Stadium Ave (-488.5, photo 02)
  const buildGatePier = (x, z, faceSouth) => {
    prism(B.stone, boxRing(x - 0.58, z - 0.58, x + 0.58, z + 0.58), -0.8, 0.45, KS);
    prism(B.stone, boxRing(x - 0.52, z - 0.52, x + 0.52, z + 0.52), 0.45, 2.35, KS);
    prism(B.stone, boxRing(x - 0.64, z - 0.64, x + 0.64, z + 0.64), 2.35, 2.58, KS);
    // Corner limestone buttress pilasters + recessed red-brick panels (photo 02)
    for (const [dx, dz] of [[-0.48, -0.48], [0.48, -0.48], [0.48, 0.48], [-0.48, 0.48]]) {
      cylY(B.stone, x + dx, z + dz, 0.14, 0.45, 2.95, 6, 0.11);
      cylY(B.stone, x + dx, z + dz, 0.11, 2.95, 3.1, 6, 0.01);
    }
    const dzFace = faceSouth ? 0.53 : -0.53;
    prism(B.brick, boxRing(x - 0.28, z + dzFace - 0.02, x + 0.28, z + dzFace + 0.02), 0.48, 1.55, KB);
    const Fp = face([x - 0.44, z + dzFace * 1.03], [x + 0.44, z + dzFace * 1.03], [x, z]);
    fq(B.plaque, Fp, 0, 0.88, 1.58, 2.12, 0.01, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    prism(B.iron, boxRing(x - 0.28, z - 0.28, x + 0.28, z + 0.28), 2.58, 2.7, 1);
    prism(B.lamp, boxRing(x - 0.22, z - 0.22, x + 0.22, z + 0.22), 2.7, 3.28, 1);
    prism(B.iron, boxRing(x - 0.3, z - 0.3, x + 0.3, z + 0.3), 3.28, 3.4, 1);
    cylY(B.iron, x, z, 0.22, 3.4, 3.65, 6, 0.04);
    addSolid(boxRing(x - 0.62, z - 0.62, x + 0.62, z + 0.62), 0, 3.6);
  };
  for (const sx of [-1, 1]) {
    buildGatePier(TX + sx * 4.6, -617.5, false);
    buildGatePier(TX + sx * 12.2, -488.5, true);
  }
  for (const [x, z] of [[TX - 3.8, -600], [TX + 3.8, -580], [TX - 3.8, -560], [TX + 3.8, -545], [TX - 6, -514], [TX + 6, -514], [TX - 4.2, -492], [TX + 4.2, -492]]) {
    cylY(B.iron, x, z, 0.09, 0, 3.6, 6, 0.06);
    prism(B.lamp, boxRing(x - 0.17, z - 0.17, x + 0.17, z + 0.17), 3.6, 4.1, 1);
    cylY(B.iron, x, z, 0.24, 4.1, 4.3, 6, 0.03);
  }

  // ---------- 5b. Foundation planting on mulch beds along the wings, bike racks in the north passage, benches ----------
  const SM = siteMats();
  const SB = { shrub: new Buf(SM.shrub), shrub2: new Buf(SM.yew), wood: new Buf(SM.wood), black: new Buf(SM.black), metal: new Buf(SM.metal), bikeR: new Buf(SM.bikeR), bikeB: new Buf(SM.bikeB), bikeG: new Buf(SM.bikeG) };
  BG.mulch = new Buf(SM.mulch);
  const RS = rng(1931);
  for (const wg of WINGS) {
    const b = wg.b;
    for (const side of [0, 1]) {
      if (wg.id === 's' && side === 0) continue; // court cross-walk runs along this face
      const cgs = wg.cg[side] || [], doors = wg.doors?.[side] || [], v = side ? b.D + 0.8 : -0.8;
      for (const [u0, u1] of wg.walls[side] || []) {
        const cuts = [...doors.map((d) => [d - 2.6, d + 2.6]), ...cgs.map((g) => [g - CGW / 2 - 0.4, g + CGW / 2 + 0.4])].sort((p, q) => p[0] - q[0]);
        let a = u0 + 1.2; const runs = [];
        for (const [c0, c1] of cuts) { if (c0 > a + 1.5) runs.push([a, Math.min(c0, u1 - 1.2)]); a = Math.max(a, c1); }
        if (u1 - 1.2 > a + 1.5) runs.push([a, u1 - 1.2]);
        for (const [r0, r1] of runs) {
          if (r1 - r0 < 1.5) continue;
          const pts = [b.W(r0, v), b.W(r1, v)];
          ribbon(BG.mulch, pts, 1.3, 0.035, 0.5);
          shrubLine(SB, pts, () => 0, RS, { gap: 1.3, r: 0.4 });
        }
      }
    }
  }
  bikeRow(SB, -332.0, -606.5, -332.0, -598.5, () => 0, RS, 0.75);
  bikeRow(SB, -327.1, -598.5, -327.1, -606.5, () => 0, RS, 0.75);
  for (const x of [TX - 30, TX - 18, TX + 18, TX + 30]) bench(SB, x, 0, -539.0, 0, 1.8);
  // ---------- 6. Trees ----------
  const R = rng(41), tp = [];
  for (let z = -628; z <= -548; z += 10.5) {
    if (z > -611 && z < -598) continue;
    for (const sx of [-1, 1]) tp.push([TX + sx * (z < -600 ? 7.8 : 7.0), z + (R() - 0.5) * 1.4]);
  }
  for (let x = -398; x < -262; x += 11) if (Math.abs(x - TX) > 12) tp.push([x + (R() - 0.5) * 3, -621 + (R() - 0.5) * 3]);
  // inside the elliptical loop (same ellipse as the walk) with ~2.6 m clearance from the path
  const inLawn = (x, z, sx) => { const ex = (x - (TX + sx * 38.95)) / 35.95, ez = (z + 566.4) / 25.4; return ex * ex + ez * ez < 0.8; };
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const x = TX + sx * (10 + R() * 64), z = -588 + R() * 44;
      if (inLawn(x, z, sx)) tp.push([x, z]);
    }
  }
  for (const [x, z] of [[-352, -495], [-308, -496], [-348, -511], [-312, -511]]) tp.push([x, z]);
  const trees = buildWalkTrees({ trees: tp.map(([x, z]) => ({ x, z })) });
  const pump = new Mesh(new SphereGeometry(0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false;
  pump.onBeforeRender = (r, s, camera) => trees.update(camera);
  for (const [x, z] of tp) addSolid(boxRing(x - 0.45, z - 0.45, x + 0.45, z + 0.45), 0, 5.0);
  // the open north door into the interior: both leaves swung out flat against the reveal ends, a dark tympanum in the arch head
  for (const [x0, x1] of [[-355.83, -355.77], [-353.83, -353.77]]) { prism(B.door, boxRing(x0, -534.9, x1, -533.9), 0, 2.35, 1); addSolid(boxRing(x0, -534.9, x1, -533.9), 0, 2.35, { surface: 'wood', noNav: true }); }
  prism(B.door, boxRing(-355.8, -533.7, -353.8, -533.62), 2.35, 3.1, 1);
  ribbon(BG.plaza, [[-354.8, -533.95], [-354.8, -538.4]], 2.6, 0.05, 0.3); // paved apron from the door out to the court walk

  let tris = 0; for (const b of [...Object.values(B), ...Object.values(SB)]) if (b.tris) { near.add(b.mesh()); tris += b.tris; }
  let gtris = 0; for (const b of Object.values(BG)) if (b.tris) { const m = b.mesh(); m.castShadow = false; base.add(m); gtris += b.tris; }

  // ---------- 7. Far LOD ----------
  const FM = { wall: std({ map: farWallTex({ brick: '#94503f', stone: '#ddd5c2' }), roughness: 1 }), roof: std({ color: MIX_TILE_FAR_CARY, roughness: 0.9 }), stone: std({ color: 0xd9d0bd, roughness: 0.9 }), brick: std({ color: 0x94503f, roughness: 1 }) };
  const FB = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  const farWall = (a, c, inside, y1, bay = BAY) => { const F = face(a, c, inside); FB.wall.q(F.P(0, 0), F.P(F.L, 0), F.P(F.L, y1), F.P(0, y1), 1, 1, [[0, -1 / 3], [F.L / bay, -1 / 3], [F.L / bay, (y1 - 1) / 3], [0, (y1 - 1) / 3]]); };
  for (const wg of WINGS) {
    const b = wg.b, p = b.poly, t = (RIDGE - E) / (b.D / 2);
    for (let i = 0; i < 4; i++) farWall(p[i], p[(i + 1) % 4], b.C, E);
    for (const [u0, u1, g0, g1] of wg.roofs) {
      FB.roof.q(b.P(u0, -0.3, E - 0.3 * t), b.P(u1, -0.3, E - 0.3 * t), b.P(u1, b.D / 2, RIDGE), b.P(u0, b.D / 2, RIDGE), 1, 1);
      FB.roof.q(b.P(u1, b.D + 0.3, E - 0.3 * t), b.P(u0, b.D + 0.3, E - 0.3 * t), b.P(u0, b.D / 2, RIDGE), b.P(u1, b.D / 2, RIDGE), 1, 1);
      if (g0) FB.brick.tri(b.P(u0, 0, E), b.P(u0, b.D, E), b.P(u0, b.D / 2, RIDGE), [0, 0], [1, 0], [0.5, 1]);
      if (g1) FB.brick.tri(b.P(u1, 0, E), b.P(u1, b.D, E), b.P(u1, b.D / 2, RIDGE), [0, 0], [1, 0], [0.5, 1]);
    }
  }
  for (const cz of [TN, TS]) for (const cx of [TX - 4.9, TX + 4.9]) { const r = tur(cx, cz); for (let i = 0; i < 8; i++) farWall(r[i], r[(i + 1) % 8], [cx, cz], TH + 0.8, 2.3); fillPoly(FB.stone, r, TH + 0.8, 1); }
  prism(FB.brick, boxRing(TX - 7.1, -533.9, TX + 7.1, -520.3), 0, BH + 0.8, 1);
  for (const [x0, x1] of [[TX - 14.7, TX - 7.1], [TX + 7.1, TX + 14.7]]) { const r = boxRing(x0, -533.9, x1, -520.3); for (let i = 0; i < 4; i++) farWall(r[i], r[(i + 1) % 4], [(x0 + x1) / 2, -527], FH + 0.8); fillPoly(FB.stone, r, FH + 0.8, 1); }
  let farTris = 0; for (const b of Object.values(FB)) if (b.tris) { far.add(b.mesh()); farTris += b.tris; }
  far.visible = false;

  // ---------- 8. Physics Solids (SPLIT AROUND TWIN OPEN SALLY-PORTS SO PLAYERS WALK STRAIGHT INTO SPITZER COURT!) ----------
  const footprints = [];
  for (const wg of WINGS) {
    footprints.push(wg.b.poly);
    if (wg.id === 's') {
      // Split Cary South wing around the Gate Tower & twin sally-ports!
      addSolid(boxRing(-373.8, -533.9, TX - 14.7, -520.3), 3.6, RIDGE); // below 3.6: the interior's own walls and floors (CI.solids)
      addSolid(boxRing(TX + 14.7, -533.9, -286.2, -520.3), -2, RIDGE);
    } else {
      addSolid(wg.b.poly, -2, RIDGE);
    }
  }
  // Gate Tower & flanking blocks split cleanly into 3 solid blocks leaving TWO 2.8 m-wide open sally-port tunnels!
  addSolid(boxRing(TX - 14.7, -533.9, sallyCenters[0] - SALLY_HW, -520.3), -2, FH);
  addSolid(boxRing(sallyCenters[0] + SALLY_HW, -533.9, sallyCenters[1] - SALLY_HW, -520.3), -2, TH);
  addSolid(boxRing(sallyCenters[1] + SALLY_HW, -533.9, TX + 14.7, -520.3), -2, FH);
  // South balustrade terrace solid (between the two sally-ports, leaving both arches completely clear!)
  addSolid(boxRing(TX - 7.1, -520.3, TX + 7.1, -519.2), 0, 0.42);
  // Lintels ABOVE both open sally-port tunnels (y = 3.7..FH) + flush tunnel floor slabs + navOpen corridors!
  for (const scx of sallyCenters) {
    boxes.push({ min: [scx - SALLY_HW, baseY + 3.7, -533.9], max: [scx + SALLY_HW, baseY + FH, -520.3], surface: 'concrete', noNav: true });
    boxes.push({ min: [scx - SALLY_HW - 0.1, baseY - 0.3, -534.5], max: [scx + SALLY_HW + 0.1, baseY + 0.04, -519.7], surface: 'concrete', noNav: true });
    navOpen.push([scx, -512, scx, -541, 2.8]);
  }
  footprints.push(boxRing(TX - 14.7, -533.9, TX + 14.7, -520.3));
  solids.push(...CI.solids); boxes.push(...CI.boxes); navOpen.push(...CI.navOpen);

  const group = new Group();
  group.name = 'cary-quad';
  group.position.set(0, baseY, 0);
  group.add(base, near, far, trees, pump);
  lodSwitch(group, near, far, LC, 320);

  return {
    id: 'cary-quad',
    view: VIEW,
    replaces: ['way/75498142', 'way/75498144', 'way/75498145', 'way/75498147', 'way/75498148'],
    footprints,
    clear: [court, fore, boxRing(TX - 15, -539, TX + 15, -512), boxRing(TX - 6, -628, TX + 6, -486)],
    terrainAware: true,
    group,
    solids,
    boxes,
    navOpen,
    interiorBoxes: CI.interiorBoxes,
    lights: CI.lights,
    interior: CI.interior,
    update() { CI.update(); },
    stats: {
      tris: tris + gtris,
      groundTris: gtris,
      farTris: farTris + gtris,
      drawsNear: drawCount(near) + drawCount(base),
      drawsFar: drawCount(far) + drawCount(base),
      trees: tp.length,
      centre: LC,
      baseY,
    },
  };
}
