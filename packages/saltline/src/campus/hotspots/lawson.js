// Lawson Computer Science Building (LWSN, OSM way/159752222; 2006), 305 N University St, Purdue, generated in code.
// Team alt/academic-eng. build(G, zone) -> { id, group, solids, clear, update, stats, view, replaces, footprints }.
// World frame (x east, z south): the footprint is axis-aligned apart from the SE entrance chamfer and the curved E atrium.
// - three storeys of red-brown modular brick on a limestone water table, a limestone band over the raised ground floor,
//   narrow punched windows with limestone sills, parapets at 15.7-16.3 m and a taller brick core (18.6 m) set back;
// - the SE corner pavilion: honed limestone, a recessed silver storefront between two piers, the projecting elliptical
//   drum signed "LAWSON COMPUTER SCIENCE BUILDING", the faceted second-floor block with its ribbon window and incised
//   segmental arch, the roof terrace and the limestone tower behind it; steps, handrails and raised planters in front;
// - the S wing's curved third-floor glass bay, framed ground-floor windows and limestone-surround second-floor windows;
// - the E curtain-wall atrium (dark glass, silver mullions, white frame), the E pier with its three limestone bars;
// - site: raised S terrace walk with ramp and railing, the S planting bed, the red/grey paver plaza at the corner, lawns,
//   E walk, lanterns, bikes, the W service drive and brick enclosure;
// - walk-in interior (lib/alt-academic-eng-int-lawson.js, lazy): SE lobby, double-height CS Commons, galleries and the
//   maple open stair; the storefront/curtain glass sits in a veil group hidden while the interior is shown.
// References: reference/hifi/lawson/ (12 photos, see SOURCES.md), reference/alt/lawson/ (Wikimedia Commons, CC BY-SA 4.0);
// heights from the 2018 Indiana LiDAR DSM; see docs/alt/academic-eng/lawson.md.
import { Group } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, std, tex, rng, fillPoly, ribbon } from './lib/common.js';
import { makeFace, fq, fRevS, fRevY, fBox, xBox, aBox, tube, vCyl, blob, lodPump, sumTris } from './lib/g7-extras-kit.js';
import { holey, reveals, atlasQ, texQ, sweep, doorTex, farTex, mulchTex, membraneTex, lightConcTex, lantern, bench, bin, bikeRack } from './lib/alt-academic-eng-phys-kit.js';
import { redBrickTex, lwWinAtlas, darkGlassTex, limePanelTex, paverTex, signLetters, ellPts, arcPts, offPts, polyLen, strip, band, sweepOpen, arcText, pointAt } from './lib/alt-academic-eng-lwsn-kit.js';
import { lawsonInterior } from './lib/alt-academic-eng-int-lawson.js';

const ID = 'lawson', FAR = 250, C = [-248, -55];
const FP = [
  [-263.9, -15.0], [-244.8, -15.0], [-244.8, -13.9], [-239.1, -13.9], [-232.3, -22.3], [-232.4, -26.0],
  [-233.6, -25.9], [-233.6, -37.7], [-233.6, -56.7], [-233.5, -97.5], [-238.7, -97.5], [-238.7, -99.3],
  [-243.6, -99.3], [-243.6, -97.4], [-261.5, -97.4], [-261.6, -37.6], [-263.9, -37.6],
];
// SE chamfer frame: t along the chamfer (left -> right seen from outside), d outward (SE)
const PA = [-239.1, -13.9], PB = [-232.3, -22.3], PC = [(PA[0] + PB[0]) / 2, (PA[1] + PB[1]) / 2], PL = Math.hypot(PB[0] - PA[0], PB[1] - PA[1]);
const T = [(PB[0] - PA[0]) / PL, (PB[1] - PA[1]) / PL], N = [-T[1], T[0]];
const Lp = (t, d) => [PC[0] + T[0] * t + N[0] * d, PC[1] + T[1] * t + N[1] * d];
const toTD = (p) => { const dx = p[0] - PC[0], dz = p[1] - PC[1]; return [dx * T[0] + dz * T[1], dx * N[0] + dz * N[1]]; };
// storefront in the chamfer: s along the chamfer from PA (= t + PL / 2), piers to s0 / from s1, mullions xs (doors xs1-2, xs3-4)
const S0 = 1.6, S1 = PL - 1.6, XS = [S0 + 0.1, S0 + 1.5, S0 + 3.4, S0 + 4.2, S0 + 6.1, S1 - 0.1];
// heights above grade (LiDAR + photos): raised ground floor, band, window rows, parapets
const Y = { pl: 0.95, g0: 1.3, g1: 4.0, b0: 4.0, b1: 4.6, a0: 6.85, a1: 8.65, c0: 10.95, c1: 12.85, roof: 14.9, tr: 9.75 };
const TOP = { s: 16.1, e: 16.3, n: 16.0, w: 15.7, hb: 18.6 };
// rings: main body without the pavilion, S wing, taller brick core, pavilion plinth, 2nd-floor block, tower, E wing S end
const MAIN = [[-263.9, -15], [-244.8, -15], [-244.8, -25.9], [-233.6, -25.9], [-233.6, -97.5], [-261.5, -97.4], [-261.6, -37.6], [-263.9, -37.6]];
const SW = [[-263.9, -15], [-244.8, -15], [-244.8, -25.9], [-263.9, -25.9]];
const HB = [[-263.9, -27.5], [-246, -27.5], [-246, -84], [-260.5, -84], [-260.5, -37.6], [-263.9, -37.6]];
const PR = [[-244.8, -15], [-244.8, -13.9], PA, PB, [-232.4, -26], [-233.6, -25.9], [-244.8, -25.9]];
// pavilion roof (5.58) without the S gallery of the CS Commons behind it (z < -22: the gallery rises through that level)
const PRr = [[-244.8, -15], [-244.8, -13.9], PA, PB, [-232.4, -26], [-233.6, -25.9], [-233.8, -25.9], [-233.8, -22], [-244.8, -22]];
const A2 = [-244.8, -15], B2 = [-243.1, -13.55], C2 = [-239.47, -14.71], D2 = [-233.53, -21.74], E2 = [-233.6, -25.9];
const BK = [A2, B2, C2, D2, E2, [-244.8, -25.9]];
const TWR = [[-242.86, -19.26], [-238.34, -24.86], [-239.35, -25.68], [-243.87, -20.08]];
const ER = [[-244.8, -25.9], [-233.6, -25.9], [-233.6, -40], [-244.8, -40]];
const NR = [[-233.5, -97.5], [-261.5, -97.4], [-261.5, -60], [-233.5, -60]];
const CW = { c: [-256.4, -47.2], r: 24.7, a: 0.395 };
const inRing = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > p[1]) !== (zj > p[1]) && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) c = !c; } return c; };
// the drum ellipse past its apex runs outside the pavilion E face (PB -> EQ) and then back in: cut it mid-wall (0.2 m in)
const EQ = [-232.4, -26];
const eDepth = (p) => { const ux = EQ[0] - PB[0], uz = EQ[1] - PB[1], l = Math.hypot(ux, uz); return ((p[0] - PB[0]) * uz - (p[1] - PB[1]) * ux) / l; };
function drumCut(E0) {
  const out = []; let outside = false;
  for (let i = 0; i < E0.length; i++) {
    const p = E0[i], dp = eDepth(p);
    if (i > E0.length / 2 && dp < 0) outside = true;
    if (outside && dp >= 0.2) { const q = E0[i - 1], dq = eDepth(q), f = (0.2 - dq) / (dp - dq); out.push([q[0] + (p[0] - q[0]) * f, q[1] + (p[1] - q[1]) * f]); return out; }
    out.push(p);
  }
  return out;
}
let DRUM = null; // drum outline (solid 3.9 .. 5.6), set by build()
// clear: lawns and walks round the building; the S street sidewalk, University St sidewalk and the W parking stay world's
const CLEAR = [[-265.5, -101], [-229.6, -101], [-229.6, -8.5], [-232.5, -6.0], [-265.5, -6.0]];
// SE corner plaza + the tree lawns either side of it: the photos (01, 02, 05) show no mature street trees in front of the pavilion
const CORNER = [[-246, -6.0], [-232.5, -6.0], [-229.6, -8.5], [-229.6, -34], [-226.8, -34], [-226.8, -2.4], [-246, -2.4]];

export async function build(G, zone) {
  void G; void zone;
  const R = rng(2006);
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const M = {
    brick: std({ map: redBrickTex({ base: [100, 50, 40], spread: 20 }), roughness: 0.9 }),
    lime: std({ map: tex('walk/walc/limestone-hifi.jpg'), color: 0xcfcfcb, roughness: 0.85 }),
    limeP: std({ map: limePanelTex(), roughness: 0.8 }),
    memb: std({ map: membraneTex(), color: 0xd8d8d4, roughness: 0.95 }),
    win: std({ map: lwWinAtlas(), roughness: 0.08, metalness: 0.35, envMapIntensity: 1.4 }),
    cwg: std({ map: darkGlassTex(), roughness: 0.05, metalness: 0.45, envMapIntensity: 1.7 }),
    bayG: std({ color: 0x7d93a0, roughness: 0.06, metalness: 0.45, envMapIntensity: 1.4 }),
    bayD: std({ color: 0x27313a, roughness: 0.08, metalness: 0.5, envMapIntensity: 1.3 }),
    store: std({ color: 0x9cb0bb, roughness: 0.05, metalness: 0.35, envMapIntensity: 1.6, emissive: 0x4a4334 }), // lit Kurz atrium behind the storefront
    frame: std({ color: 0xe2e5e7, roughness: 0.3, metalness: 0.45 }),
    white: std({ color: 0xeeefeb, roughness: 0.45 }),
    panel: std({ color: 0xcfd1d0, roughness: 0.5, metalness: 0.2 }),
    door: std({ map: doorTex('#e0e3e5'), roughness: 0.15, metalness: 0.35, emissive: 0x2e2a22 }),
    soff: std({ color: 0xdedbd3, roughness: 0.9 }),
    soffD: std({ color: 0x77746e, roughness: 0.95 }),
    dark: std({ color: 0x1c1d1f, roughness: 0.5, metalness: 0.45 }),
    metal: std({ color: 0xa4a8ab, roughness: 0.45, metalness: 0.5 }),
    mpan: std({ color: 0xb4b7b6, roughness: 0.55, metalness: 0.3 }),
    lampG: std({ color: 0xfff6e0, emissive: 0xfff0c8, emissiveIntensity: 0.6, roughness: 0.2 }),
    sign: std({ map: signLetters('LAWSON COMPUTER SCIENCE BUILDING', 6.6, 0.4, { font: '"Helvetica Neue", Arial, sans-serif', weight: '700', col: '#f1f3f4', shade: '#5c5f62', track: 0.04 }), alphaTest: 0.5, roughness: 0.3, metalness: 0.25, emissive: 0x6a6c6e, ...POFF }),
    conc: std({ map: lightConcTex(), roughness: 0.92, ...POFF }),
    paver: std({ map: paverTex(), roughness: 0.9, ...POFF }),
    asph: std({ color: 0x55575a, roughness: 0.95, ...POFF }),
    lawn: std({ map: tex('walk/grass-albedo.jpg'), color: 0xb8cc98, roughness: 1 }),
    mulch: std({ map: mulchTex(), roughness: 1, ...POFF }),
    shrub: std({ color: 0x3f5a2a, roughness: 0.9 }),
    shrub2: std({ color: 0x5d7032, roughness: 0.9 }),
    flower: std({ color: 0xd8b42c, roughness: 0.9 }),
    red: std({ color: 0x8a2a22, roughness: 0.5, metalness: 0.3 }),
    blue: std({ color: 0x2a3e66, roughness: 0.5, metalness: 0.3 }),
    green: std({ color: 0x2f5a3c, roughness: 0.6, metalness: 0.2 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  // veil: the opaque storefront glass, its doors and the lower curtain wall, hidden while the walk-in interior is shown
  const V = { store: new Buf(M.store), door: new Buf(M.door), cwg: new Buf(M.cwg) };
  const INT = lawsonInterior({ Lp, L: PL, s0: S0, s1: S1, xs: XS, CW });
  const KB = [1 / 2.4384, 1 / 2.4384, 0], KL = 1 / 1.6, KP = [1 / 3, 1 / 3, 0];
  const box = (buf, f, a, b, o0, o1, y0, y1, k = KL) => fBox(buf, f, Math.min(a, b), Math.max(a, b), o0, o1, y0, y1, k);
  const F = (A, Bq, ring = FP) => makeFace(A, Bq, ring);
  const xz = (p) => [p[0], p[2]];

  // ---------------------------------------------------------------- facade system
  const DEP = 0.16;
  const pwin = (f, x0, x1, y0, y1, row = 0, sill = true) => {
    reveals(B.brick, f, x0, y0, x1, y1, DEP, 0, KB[0]);
    atlasQ(B.win, f, x0, y0, x1, y1, -DEP, R() * 4 | 0, row, 4, 2);
    if (sill) box(B.lime, f, x0 - 0.07, x1 + 0.07, -0.03, 0.07, y0 - 0.14, y0);
  };
  // dark storefront glazing in a limestone reveal with a silver frame grid (n lights, transom at 72 %)
  const gwin = (f, x0, y0, x1, y1, n, rev = B.lime) => {
    reveals(rev, f, x0, y0, x1, y1, 0.14, 0, rev === B.brick ? KB[0] : KL);
    fq(B.store, f, x0, y0, x1, y1, -0.14);
    n = n || Math.max(1, Math.round((x1 - x0) / 1.0));
    for (let k = 0; k <= n; k++) { const x = x0 + ((x1 - x0) * k) / n; box(B.frame, f, x - 0.035, x + 0.035, -0.14, -0.08, y0, y1, 1); }
    for (const y of [y0 + 0.035, y0 + (y1 - y0) * 0.72, y1 - 0.035]) box(B.frame, f, x0, x1, -0.14, -0.08, y - 0.035, y + 0.035, 1);
  };
  const door = (f, s0, s1, y0 = 0, h = 2.6) => {
    reveals(B.lime, f, s0, y0, s1, y0 + h, 0.2, 0, KL); texQ(B.door, f, s0, y0, s1, y0 + h, -0.2);
    box(B.lime, f, s0 - 0.15, s1 + 0.15, -0.03, 0.08, y0 + h, y0 + h + 0.3);
  };
  const sconce = (f, s, y) => { box(B.dark, f, s - 0.1, s + 0.1, 0, 0.16, y - 0.22, y + 0.12, 1); box(B.lampG, f, s - 0.07, s + 0.07, 0.16, 0.17, y - 0.18, y + 0.08, 1); };
  const bays = (a, b, pitch, w) => { const n = Math.max(1, Math.round((b - a) / pitch)), bw = (b - a) / n; return Array.from({ length: n }, (_, i) => { const c = a + (i + 0.5) * bw; return [c - w / 2, c + w / 2]; }); };
  // brick face a..b, parapet top; window rows w2 / w3 (narrow, sills), ground windows gw (y gy), service doors
  const wall = (f, a, b, top, o = {}) => {
    const { base = Y.pl, w2 = [], w3 = [], gw = [], gy = [Y.g0, Y.g1], doors = [], bandOn = true, from = null, cop = true, ea = 0, eb = 0, gn = 0 } = o;
    const dh = doors.map(([s0, s1]) => [s0, 0, s1, 2.6]);
    const holes = [...w2.map(([s0, s1]) => [s0, Y.a0, s1, Y.a1]), ...w3.map(([s0, s1]) => [s0, Y.c0, s1, Y.c1]), ...gw.map(([s0, s1]) => [s0, gy[0], s1, gy[1]]), ...dh];
    holey(B.brick, f, a, b, from ?? base, top, holes, KB);
    if (from == null) { holey(B.lime, f, a - ea, b + eb, 0, base, dh, [KL, KL, 0], 0.04); fRevY(B.lime, f, a - ea, b + eb, base, 0, 0.04, KL); }
    if (bandOn && from == null && top > Y.b1) box(B.lime, f, a - ea, b + eb, -0.03, 0.08, Y.b0, Y.b1);
    for (const [s0, s1] of w2) pwin(f, s0, s1, Y.a0, Y.a1);
    for (const [s0, s1] of w3) pwin(f, s0, s1, Y.c0, Y.c1);
    for (const [s0, s1] of gw) gwin(f, s0, gy[0], s1, gy[1], gn, B.brick);
    for (const [s0, s1] of doors) door(f, s0, s1);
    if (cop) box(B.lime, f, a - ea, b + eb, -0.32, 0.06, top - 0.14, top + 0.04);
  };

  // ---------------------------------------------------------------- S face (S wing, x -263.9 .. -244.8)
  {
    const f = F(FP[0], FP[1]), L = f.L;
    const w2 = [0, 1, 2, 3, 4, 5].map((k) => { const c = 1.7 + 2.95 * k; return [c - 0.55, c + 0.55]; });
    const BAY = [3.6, 13.7];
    holey(B.brick, f, 0, L, Y.pl, TOP.s, [[4.1, Y.pl, 12.8, Y.b0], ...w2.map(([a, b]) => [a - 0.15, Y.a0 - 0.27, b + 0.15, Y.a1 + 0.2]), [BAY[0], 9.2, BAY[1], 13.8]], KB);
    holey(B.lime, f, -0.05, L, 0, Y.pl, [], [KL, KL, 0], 0.04); fRevY(B.lime, f, -0.05, L, Y.pl, 0, 0.04, KL);
    box(B.lime, f, -0.08, L, -0.03, 0.09, Y.b0, Y.b1);
    // ground: limestone frame (piers, sill strip) round two storefront windows; wall sconces over the band
    for (const [a, b] of [[4.1, 5.1], [7.9, 8.9], [11.9, 12.8]]) box(B.lime, f, a, b, -0.02, 0.1, Y.pl, Y.b0);
    for (const [a, b] of [[5.1, 7.9], [8.9, 11.9]]) { box(B.lime, f, a, b, -0.02, 0.06, Y.pl, Y.g0); gwin(f, a, Y.g0, b, Y.g1, 3); }
    for (const s of [1.2, 8.4, 15.6]) sconce(f, s, 4.95);
    // 2nd floor: six windows in thick limestone surrounds
    for (const [a, b] of w2) {
      reveals(B.lime, f, a, Y.a0, b, Y.a1, 0.14, 0, KL); atlasQ(B.win, f, a, Y.a0, b, Y.a1, -0.14, R() * 4 | 0, 0, 4, 2);
      box(B.lime, f, a - 0.15, a, -0.02, 0.06, Y.a0 - 0.02, Y.a1); box(B.lime, f, b, b + 0.15, -0.02, 0.06, Y.a0 - 0.02, Y.a1);
      box(B.lime, f, a - 0.15, b + 0.15, -0.02, 0.07, Y.a1, Y.a1 + 0.2); box(B.lime, f, a - 0.22, b + 0.22, -0.02, 0.1, Y.a0 - 0.27, Y.a0);
    }
    // 3rd floor: segmental curved glass bay (sagitta 1.8 m) with light grey slab edges, dark low row, silver mullions
    const sc = (BAY[0] + BAY[1]) / 2, h = (BAY[1] - BAY[0]) / 2, sg = 1.8, r = (h * h + sg * sg) / (2 * sg), ph0 = Math.asin(h / r);
    const bp = Array.from({ length: 17 }, (_, i) => { const ph = -ph0 + (2 * ph0 * i) / 16; return xz(f.P(sc + r * Math.sin(ph), 0, -(r - sg) + r * Math.cos(ph))); });
    strip(B.panel, bp, 9.2, 9.62, 0.02, 1, 1); strip(B.panel, bp, 13.38, 13.8, 0.02, 1, 1);
    strip(B.bayD, bp, 9.62, 10.4, -0.03); strip(B.bayG, bp, 10.4, 13.38, -0.03);
    fillPoly(B.panel, offPts(bp, 0.02), 9.2, 0.5); fillPoly(B.memb, offPts(bp, 0.02), 13.8, 0.3);
    const bl = polyLen(bp);
    for (let k = 0; k <= 8; k++) { const s = (bl * k) / 8; postAt(B.frame, bp, Math.min(bl - 0.04, Math.max(0.04, s)), 0.045, -0.03, 0.05, 9.62, 13.38); }
    for (const y of [10.4, 12.2]) sweepOpen(B.frame, bp, [[-0.03, y - 0.04], [0.05, y - 0.04], [0.05, y + 0.04], [-0.03, y + 0.04]]);
    box(B.lime, f, -0.08, L, -0.32, 0.06, TOP.s - 0.14, TOP.s + 0.04);
  }
  function postAt(buf, pts, s, w, o0, o1, y0, y1) {
    const { p, n } = pointAt(pts, s), t = [n[1], -n[0]];
    xBox(buf, [[-w, o0], [w, o0], [w, o1], [-w, o1]].map(([a, o]) => [p[0] + t[0] * a + n[0] * o, p[1] + t[1] * a + n[1] * o]), y0, y1, 1);
  }

  // ---------------------------------------------------------------- W side: S wing W face, the step, the long W face
  {
    const f = F(FP[16], FP[0]); // x -263.9, z -37.6 -> -15
    wall(f, 0, 10.1, TOP.hb, { w2: bays(0.6, 10.1, 2.5, 0.85), w3: bays(0.6, 10.1, 2.5, 0.85), gw: bays(0.6, 10.1, 2.5, 1.5), cop: false });
    wall(f, 10.1, f.L, TOP.s, { w2: bays(10.1, f.L - 0.4, 2.5, 0.85), w3: bays(10.1, f.L - 0.4, 2.5, 0.85), gw: bays(10.1, f.L - 0.4, 2.5, 1.5), eb: 0.08 });
    const g = F(FP[15], FP[16]); wall(g, 0, g.L, TOP.hb, { cop: false, ea: 0.08 });
    const w = F(FP[14], FP[15]), Lw = w.L, gwW = bays(0.5, Lw - 0.5, 2.5, 1.5).filter(([a, b]) => Math.abs((a + b) / 2 - 10) > 1.6 && Math.abs((a + b) / 2 - 30) > 1.6);
    wall(w, 0, Lw, TOP.w, { base: 0.45, gy: [0.9, 3.7], w2: bays(0.5, Lw - 0.5, 2.5, 0.85), w3: bays(0.5, Lw - 0.5, 2.5, 0.85), gw: gwW, doors: [[9.0, 11.0], [29.2, 30.8]], ea: 0.08, eb: 0.08 });
  }
  // ---------------------------------------------------------------- N face + vestibule
  {
    const f = F([-233.5, -97.5], [-261.5, -97.4], NR), L = f.L;
    const gwN = bays(0.6, L - 0.6, 2.5, 1.5).filter(([a, b]) => (a + b) / 2 < 4.6 || (a + b) / 2 > 10.8);
    wall(f, 0, L, TOP.n, { base: 0.45, gy: [0.9, 3.7], w2: bays(0.6, L - 0.6, 2.5, 0.85), w3: bays(0.6, L - 0.6, 2.5, 0.85), gw: gwN, ea: 0.08, eb: 0.08 });
    const VR = [[-238.7, -97.45], [-238.7, -99.3], [-243.6, -99.3], [-243.6, -97.45]];
    const vn = F(VR[1], VR[2], VR), ve = F(VR[0], VR[1], VR), vw = F(VR[2], VR[3], VR);
    holey(B.limeP, vn, 0, vn.L, 0, 4.6, [[1.0, 0, 3.9, 3.3]], KP); gwin(vn, 1.0, 0, 3.9, 3.3, 3); texQ(B.door, vn, 1.55, 0, 3.35, 2.4, -0.1);
    holey(B.limeP, ve, 0, ve.L, 0, 4.6, [], KP); holey(B.limeP, vw, 0, vw.L, 0, 4.6, [], KP);
    sweep(B.lime, VR, [[0, 4.4], [0.1, 4.4], [0.1, 4.7], [-0.2, 4.7]], KL, KL, (i) => i === 3); fillPoly(B.memb, VR, 4.65, 0.3);
  }
  // ---------------------------------------------------------------- E wing (x -233.5, z -56.7 .. -97.5)
  {
    const f = F(FP[8], FP[9]), L = f.L;
    const w = bays(0.6, L - 0.6, 2.475, 0.85);
    wall(f, 0.6, L - 0.6, TOP.e, { base: 0.4, gy: [0.55, 3.8], w2: w, w3: w, gw: bays(0.6, L - 0.6, 2.475, 1.75), gn: 1 });
    for (const [a, b] of [[-0.02, 0.6], [L - 0.6, L + 0.02]]) box(B.lime, f, a, b, -0.02, 0.14, 0, TOP.e + 0.04, KL);
  }
  // ---------------------------------------------------------------- E pier (x -233.6, z -25.9 .. -37.7) with three limestone bars
  {
    const f = F(FP[6], FP[7]);
    wall(f, 0, f.L, TOP.e, { base: 0.4, ea: 0.02 });
    for (const y of [7.1, 10.1, 12.9]) box(B.lime, f, 4.6, 8.3, -0.02, 0.05, y, y + 0.35);
  }
  // ---------------------------------------------------------------- E curtain-wall atrium (arc, 9 modules)
  {
    const pts = arcPts(CW.c, CW.r, CW.a, -CW.a, 18), Lc = polyLen(pts);
    strip(B.cwg, pts, 0.3, Y.pl, -0.06, 9 / Lc, 1 / 2.55, 0.3); strip(V.cwg, pts, Y.pl, 9.1, -0.06, 9 / Lc, 1 / 2.55, 0.3); strip(B.cwg, pts, 9.1, 16.2, -0.06, 9 / Lc, 1 / 2.55, 0.3);
    for (let k = 0; k <= 9; k++) { const s = (Lc * k) / 9; if (k > 0 && k < 9) postAt(B.frame, pts, s, 0.07, -0.06, 0.16, 0.3, 16.2); }
    for (const y of [1.6, 4.1, 6.7, 9.1, 11.6, 13.9]) sweepOpen(B.frame, pts, [[-0.06, y - 0.05], [0.12, y - 0.05], [0.12, y + 0.05], [-0.06, y + 0.05]]);
    sweepOpen(B.white, pts, [[-0.1, 0], [0.16, 0], [0.16, 0.3], [-0.06, 0.3]]);
    sweepOpen(B.white, pts, [[-0.06, 16.2], [0.18, 16.2], [0.18, 16.8], [-0.4, 16.8]]);
    postAt(B.white, pts, 0.3, 0.3, -0.1, 0.2, 0, 16.8); postAt(B.white, pts, Lc - 0.3, 0.3, -0.1, 0.2, 0, 16.8);
    fillPoly(B.memb, pts, 16.79, 0.3);
    const ch = makeFace(pts[0], pts[pts.length - 1], pts); fq(B.white, ch, 0, Y.roof, ch.L, 16.8, 0);
  }
  // ---------------------------------------------------------------- roofs: low roof, taller brick core, plant
  fillPoly(B.memb, MAIN, Y.roof, 0.3);
  HB.forEach((a, i) => {
    const b = HB[(i + 1) % HB.length], f = makeFace(a, b, HB);
    if (i === 5) return; // the W edge is the full-height S wing W face
    if (i === 4) { holey(B.brick, f, 0, 1.1, Y.roof, TOP.hb, [], KB); box(B.lime, f, 0, 1.1, -0.32, 0.06, TOP.hb - 0.14, TOP.hb + 0.04); return; }
    holey(B.brick, f, 0, f.L, Y.roof, TOP.hb, [], KB); box(B.lime, f, 0, f.L, -0.32, 0.06, TOP.hb - 0.14, TOP.hb + 0.04);
  });
  { const f = makeFace(HB[5], HB[0], HB); box(B.lime, f, 0, f.L, -0.32, 0.06, TOP.hb - 0.14, TOP.hb + 0.04); }
  fillPoly(B.memb, HB, 18.3, 0.3);
  aBox(B.brick, -248.6, 18.3, -82, -246.15, 19.3, -28, 1 / 2.4384); aBox(B.lime, -248.7, 19.25, -82.1, -246.05, 19.4, -27.9, KL);
  aBox(B.brick, -257, Y.roof, -90, -249, 17.8, -84.1, 1 / 2.4384); aBox(B.lime, -257.1, 17.75, -90.1, -248.9, 17.9, -84.05, KL);
  for (const [x0, z0, x1, z1, h] of [[-243, -66, -237.5, -61, 16.6], [-243.5, -78, -238, -72.5, 16.8], [-242.5, -91, -237, -86, 16.4], [-258, -94, -252, -91, 16.5], [-256, -60, -250, -55, 20.0], [-257, -42, -252, -38.5, 19.8]]) {
    const y0 = z1 > -84 && x0 < -246 && z0 > -84 ? 18.3 : Y.roof;
    aBox(B.mpan, x0, y0, z0, x1, h, z1, 0.5); aBox(B.metal, x0 + 0.4, h, z0 + 0.4, x0 + 1.4, h + 0.5, z0 + 1.4, 1);
  }
  for (const [x, z] of [[-236.5, -50], [-240, -84], [-252, -94.5], [-262.5, -20], [-236, -94]]) { vCyl(B.metal, x, z, 0.2, Y.roof, Y.roof + 1.0, 8); vCyl(B.dark, x, z, 0.28, Y.roof + 1.0, Y.roof + 1.15, 8); }

  // ---------------------------------------------------------------- pavilion: plinth, storefront, drum
  {
    const fW = F(PR[0], PR[1], PR), fS = F(PR[1], PR[2], PR), fC = F(PR[2], PR[3], PR), fE = F(PR[3], PR[4], PR), fR = F(PR[4], PR[5], PR);
    holey(B.limeP, fW, 0, fW.L, 0, 5.6, [], KP);
    holey(B.limeP, fS, 0, fS.L, 0, 5.6, [[2.0, 1.3, 3.0, 3.6]], KP); reveals(B.limeP, fS, 2.0, 1.3, 3.0, 3.6, 0.14, 0, KP[0]);
    atlasQ(B.win, fS, 2.0, 1.3, 3.0, 3.6, -0.14, 1, 1, 4, 2); sconce(fS, 0.9, 2.8);
    holey(B.limeP, fE, 0, fE.L, 0, 5.6, [], KP); holey(B.limeP, fR, 0, fR.L, 0, 5.6, [], KP);
    fillPoly(B.limeP, PRr, 5.58, 1 / 3);
    // chamfer: piers, recessed storefront (sidelight | doors | fixed | doors | sidelight), transom glass to the soffit
    const L = fC.L, s0 = S0, s1 = S1;
    holey(B.limeP, fC, 0, L, 0, 3.9, [[s0, 0, s1, 3.9]], KP);
    for (const [a, b] of [[-0.02, s0], [s1, L + 0.02]]) box(B.limeP, fC, a, b, -0.01, 0.1, Y.pl, 3.9, 1 / 3);
    for (const s of [s0, s1]) fRevS(B.limeP, fC, s, Y.pl, 3.9, 0, -0.6, 1 / 3);
    fRevY(B.limeP, fC, s0, s1, 3.9, 0, -0.6, 1 / 3);
    fq(V.store, fC, s0, Y.pl, s1, 3.9, -0.62);
    const xs = XS;
    for (const x of [s0, ...xs, s1]) box(B.frame, fC, x - 0.05, x + 0.05, -0.62, -0.52, Y.pl, 3.9, 1);
    for (const y of [Y.pl + 0.05, 3.25, 3.85]) box(B.frame, fC, s0, s1, -0.62, -0.52, y - 0.05, y + 0.05, 1);
    for (const [a, b] of [[s0 + 0.1, s0 + 1.5], [s0 + 3.4, s0 + 4.2], [s0 + 6.1, s1 - 0.1]]) box(B.frame, fC, a, b, -0.62, -0.54, 2.25, 2.31, 1);
    texQ(V.door, fC, xs[1] + 0.03, Y.pl, xs[2] - 0.03, 3.25, -0.57); texQ(V.door, fC, xs[3] + 0.03, Y.pl, xs[4] - 0.03, 3.25, -0.57);
    for (const s of [0.8, L - 0.8]) sconce(fC, s, 2.9);
    // drum: half ellipse on the chamfer (projects 2.5 m), chamfered soffit edge, two fascias split by a reveal, coping
    // (its W end runs into the pavilion S wall; its E end is cut where it meets the E wall, mid-wall, so nothing of it
    // reaches into the lobby or the S gallery; the soffit / roof fills close along the chamfer's inner face d = -0.8)
    const E0 = ellPts(Lp, -0.5, 7.5, 4.9, -2.4, 32), E = [Lp(-8.0, -3.9), ...drumCut(E0), Lp(6.0, -0.8)];
    const EF = (o) => [...offPts(E, o), Lp(-5.75, -0.8)];
    sweepOpen(B.limeP, E, [[-0.16, 3.9], [0, 4.05]], 1 / 3, 0.05);
    strip(B.limeP, E, 4.05, 4.55, 0, 1 / 3, 1 / 3, 0);
    strip(B.soffD, E, 4.55, 4.6, -0.035); band(B.limeP, E, 4.55, -0.035, 0, 1 / 3); band(B.limeP, E, 4.6, -0.035, 0, 1 / 3);
    strip(B.limeP, E, 4.6, 5.45, 0, 1 / 3, 1 / 3, 0);
    sweepOpen(B.lime, E, [[0, 5.45], [0.07, 5.45], [0.07, 5.6], [-0.5, 5.6]], KL, 0.1);
    fillPoly(B.soff, EF(-0.16), 3.9, 0.5); fillPoly(B.limeP, EF(0.07), 5.6, 1 / 3);
    DRUM = EF(0);
    const sm = 1.5 + polyLen(E0) / 2;
    arcText(B.sign, E, sm - 2.0, sm + 4.6, 4.84, 5.24, 0.012);
    const DL = offPts(E0, -0.9);
    for (let i = 2; i < DL.length - 2; i += 3) { const [t, d] = toTD(DL[i]); if (!inRing(DL[i], PR) || (d > -0.55 && Math.abs(t) < PL / 2)) vCyl(B.lampG, DL[i][0], DL[i][1], 0.1, 3.87, 3.895, 8); }
  }
  // ---------------------------------------------------------------- pavilion: 2nd-floor block, terrace, tower
  {
    const fA = F(A2, B2, BK), fB = F(B2, C2, BK), fF = F(C2, D2, BK), fD = F(D2, E2, BK);
    const blockFace = (f, wins) => {
      holey(B.limeP, f, 0, f.L, 5.6, 10.1, wins.map(([a, b]) => [a, 6.9, b, 8.6]), KP);
      for (const [a, b, n] of wins) {
        reveals(B.limeP, f, a, 6.9, b, 8.6, 0.14, 0, KP[0]);
        for (let k = 0; k < n; k++) { const x0 = a + ((b - a) * k) / n, x1 = a + ((b - a) * (k + 1)) / n; atlasQ(B.win, f, x0, 6.9, x1, 8.6, -0.14, R() * 4 | 0, 1, 4, 2); if (k) box(B.frame, f, x0 - 0.04, x0 + 0.04, -0.14, -0.08, 6.9, 8.6, 1); }
        box(B.lime, f, a - 0.08, b + 0.08, -0.03, 0.08, 6.76, 6.9);
      }
    };
    blockFace(fA, []); blockFace(fB, [[1.4, 2.4, 1]]); blockFace(fF, [[1.55, 7.65, 8]]); blockFace(fD, [[1.6, 2.6, 1]]);
    // incised segmental arch over the ribbon window (raised fillet with a shadow line)
    { const a = 1.0, b = 8.3, ys = 8.9, ya = 9.7, hc = (b - a) / 2, sg = ya - ys, rr = (hc * hc + sg * sg) / (2 * sg), sc = (a + b) / 2, p0 = Math.asin(hc / rr);
      const A = Array.from({ length: 15 }, (_, i) => { const q = -p0 + (2 * p0 * i) / 14; return [sc + rr * Math.sin(q), ys - (rr - sg) + rr * Math.cos(q)]; });
      for (let i = 0; i + 1 < A.length; i++) {
        const [s0, y0] = A[i], [s1, y1] = A[i + 1];
        B.soffD.q(fF.P(s0, y0 - 0.05, 0.004), fF.P(s1, y1 - 0.05, 0.004), fF.P(s1, y1, 0.004), fF.P(s0, y0, 0.004), 1, 1);
        B.limeP.q(fF.P(s0, y0, 0.0), fF.P(s1, y1, 0.0), fF.P(s1, y1, 0.03), fF.P(s0, y0, 0.03), 1, 1);
        B.limeP.q(fF.P(s0, y0, 0.03), fF.P(s1, y1, 0.03), fF.P(s1, y1 + 0.07, 0.03), fF.P(s0, y0 + 0.07, 0.03), 1, 1);
      }
      for (const s of [a, b]) box(B.limeP, fF, s - 0.035, s + 0.035, 0, 0.03, 6.9 + 1.75, ys + 0.07, 1 / 3);
    }
    // cornice + terrace parapet; terrace deck; planters
    sweep(B.lime, BK, [[0, 10.1], [0.25, 10.1], [0.25, 10.45], [0.35, 10.5], [0.35, 10.7], [-0.35, 10.7], [-0.35, Y.tr]], KL, KL, (i) => i >= 4);
    fillPoly(B.conc, BK, Y.tr, 0.5);
    for (const [t, d] of [[-3.0, -2.6], [0.6, -2.4], [3.2, -2.9]]) { const p = Lp(t, d); aBox(B.limeP, p[0] - 0.6, Y.tr, p[1] - 0.6, p[0] + 0.6, Y.tr + 0.55, p[1] + 0.6, 1 / 3); blob(B.shrub2, [p[0], Y.tr + 0.85, p[1]], 0.6, 0.5, 0.6, R); }
    // tower: shallow limestone screen with a window band and a projecting cap
    const fT = F(TWR[0], TWR[1], TWR);
    holey(B.limeP, fT, 0, fT.L, Y.tr, 16.9, [[1.4, 11.2, 5.8, 12.6]], KP);
    reveals(B.limeP, fT, 1.4, 11.2, 5.8, 12.6, 0.14, 0, KP[0]);
    for (let k = 0; k < 6; k++) { const x0 = 1.4 + (4.4 * k) / 6, x1 = x0 + 4.4 / 6; atlasQ(B.win, fT, x0, 11.2, x1, 12.6, -0.14, R() * 4 | 0, 1, 4, 2); if (k) box(B.frame, fT, x0 - 0.04, x0 + 0.04, -0.14, -0.08, 11.2, 12.6, 1); }
    box(B.lime, fT, 1.3, 5.9, -0.03, 0.08, 11.06, 11.2);
    for (let i = 1; i < 4; i++) { const f = F(TWR[i], TWR[(i + 1) % 4], TWR); holey(B.limeP, f, 0, f.L, Y.tr, 16.9, [], KP); }
    sweep(B.lime, TWR, [[0, 16.6], [0.1, 16.6], [0.1, 16.9], [0.22, 17.0], [0.22, 17.5], [-0.15, 17.5]], KL, KL);
    fillPoly(B.memb, TWR, 17.45, 0.3);
  }
  // ---------------------------------------------------------------- faces above the terrace (S wing E return, E wing S end)
  {
    const f = F([-244.8, -15], [-244.8, -25.9], SW);
    wall(f, 0, f.L, TOP.s, { from: Y.tr, eb: 0 });
    const gx = [0.5, 3.8], gy = [11.3, 14.4];
    // glazed grid 3 x 2, overlaid just proud of the plain brick
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x0 = gx[0] + i * 1.1, y0 = gy[0] + j * 1.55; atlasQ(B.win, f, x0, y0, x0 + 1.1, y0 + 1.55, 0.02, R() * 4 | 0, 1, 4, 2); }
    for (let i = 0; i <= 3; i++) box(B.frame, f, gx[0] + i * 1.1 - 0.05, gx[0] + i * 1.1 + 0.05, 0, 0.08, gy[0], gy[1], 1);
    for (const y of [gy[0], gy[0] + 1.55, gy[1]]) box(B.frame, f, gx[0], gx[1], 0, 0.08, y - 0.05, y + 0.05, 1);
    const g = F([-244.8, -25.9], [-233.6, -25.9], ER);
    wall(g, 0, g.L, TOP.e, { from: Y.tr, w3: [[3.0, 3.85], [7.2, 8.05]] });
    door(g, 9.4, 10.4, Y.tr, 2.3);
  }

  // ---------------------------------------------------------------- site: lawns, walks, plaza, S terrace walk + bed
  const Yg = 0.03;
  fillPoly(B.lawn, CLEAR, 0.008, 0.25);
  fillPoly(B.conc, [[-265.5, -9.0], [-229.6, -9.0], [-229.6, -8.5], [-232.5, -6.0], [-265.5, -6.0]], Yg, 0.25); // S walk to the street sidewalk
  fillPoly(B.asph, [[-265.5, -97.4], [-261.55, -97.4], [-261.65, -37.6], [-263.95, -37.6], [-263.95, -9.0], [-265.5, -9.0]], Yg - 0.004, 0.25); // W service drive
  fillPoly(B.conc, [[-265.5, -101], [-229.6, -101], [-229.6, -97.4], [-265.5, -97.4]], Yg, 0.25); // N walk
  ribbon(B.conc, [[-231.0, -97.4], [-231.0, -60], [-230.8, -47], [-231.0, -36], [-231.2, -27]], 2.2, Yg - 0.002, 0.25); // E walk along the atrium
  fillPoly(B.paver, [[-240.5, -9.0], [-236.84, -9.38], [-229.6, -18.33], [-229.6, -8.5], [-232.5, -6.0], [-240.5, -6.0]], Yg + 0.002, 0.25);
  fillPoly(B.paver, [Lp(-7.6, 2.5), Lp(6.9, 2.5), Lp(6.9, 4.8), Lp(-7.6, 4.8)], Yg + 0.001, 0.25);
  fillPoly(B.paver, [Lp(6.9, 2.5), [-229.6, -21.1], [-229.6, -27], [-232.3, -27], [-232.3, -22.3]], Yg + 0.001, 0.25);
  // raised S terrace walk (ramp from grade at x -259 to the floor level at x -247), railing; S planting bed with a low wall
  {
    const zN = -15, zS = -13.3, xr = -259, xf = -247;
    B.conc.q([xr, 0.02, zS], [xf, Y.pl, zS], [xf, Y.pl, zN], [xr, 0.02, zN], 0.25, 0.25);
    fillPoly(B.conc, [[xf, zN], [-244.8, zN], [-244.8, -13.9], [-240.1, -13.9], [-240.1, zS], [xf, zS]], Y.pl, 0.25);
    B.lime.tri([xr, 0, zS], [xf, 0, zS], [xf, Y.pl, zS], [0, 0], [1, 0], [1, 1]); fq(B.lime, makeFace([xf, zS], [-240.1, zS], [[xf, zN], [-240.1, zN], [-240.1, zS], [xf, zS]]), 0, 0, 6.9, Y.pl, 0, KL, KL);
    for (let x = xr + 0.3; x < -240.3; x += 1.6) { const y = x < xf ? 0.02 + ((x - xr) / (xf - xr)) * (Y.pl - 0.02) : Y.pl; vCyl(B.metal, x, zS + 0.12, 0.022, y, y + 1.05, 6); }
    const rail = (yo) => { tube(B.metal, [xr + 0.3, 0.02 + yo, zS + 0.12], [xf, Y.pl + yo, zS + 0.12], 0.025, 6); tube(B.metal, [xf, Y.pl + yo, zS + 0.12], [-240.3, Y.pl + yo, zS + 0.12], 0.025, 6); };
    rail(1.05); rail(0.55);
    // bed: retaining wall to the walk (bed top 0.45), low limestone wall at the sidewalk, mulch, shrubs, young trees
    aBox(B.lime, -258, 0, -9.45, -242.2, 0.55, -9.05, KL); aBox(B.lime, -258, 0, -13.3, -257.6, 0.55, -9.05, KL); aBox(B.lime, -242.6, 0, -13.3, -242.2, 0.55, -9.05, KL);
    fillPoly(B.mulch, [[-257.6, -13.3], [-242.6, -13.3], [-242.6, -9.45], [-257.6, -9.45]], 0.45, 0.3);
    fq(B.lime, makeFace([-257.6, -9.45], [-242.6, -9.45], [[-257.6, -9.45], [-242.6, -9.45], [-242.6, -13.3], [-257.6, -13.3]]), 0, 0.45, 15, 0.55, 0, KL, KL);
    shrubRow([B.shrub, B.shrub2, B.shrub], [[-257.2, -10.4], [-243, -10.4]], 0.45, 1.6, 0.8, 0.3, 0.5);
    shrubRow([B.shrub2, B.flower], [[-257.2, -12.4], [-243, -12.4]], 0.45, 1.2, 1.1, 0.25, 0.4);
  }
  function shrubRow(mats, pts, y, w, step, r0, r1) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
      for (let t = step * 0.5; t < L; t += step * (0.75 + R() * 0.5)) { const off = (R() - 0.5) * Math.max(0, w - 2 * r0), r = r0 + R() * (r1 - r0); blob(mats[R() * mats.length | 0], [x0 + ((x1 - x0) * t) / L + nx * off, y + r * 0.7, z0 + ((z1 - z0) * t) / L + nz * off], r, r * 0.85, r, R); }
    }
  }
  // entrance platform, steps, handrails, raised planters
  {
    const P = (t, d) => Lp(t, d);
    fillPoly(B.conc, [P(-6.5, -0.8), P(6.0, -0.8), P(6.0, 2.6), P(-6.5, 2.6)], Y.pl, 0.25);
    const riser = (t0, d0, t1, d1, y1) => { const a = P(t0, d0), b = P(t1, d1); B.lime.q([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], KL, KL); };
    riser(-6.5, 2.6, -3.6, 2.6, Y.pl); riser(3.6, 2.6, 6.0, 2.6, Y.pl); riser(-6.5, -0.4, -6.5, 2.6, Y.pl); riser(6.0, -0.8, 6.0, 2.6, Y.pl);
    for (let k = 0; k < 5; k++) xBox(B.conc, [P(-3.6, 2.6 + 0.35 * k), P(3.6, 2.6 + 0.35 * k), P(3.6, 4.35), P(-3.6, 4.35)], 0, Y.pl - 0.158 * (k + 1), 0.5);
    xBox(B.conc, [P(-3.6, 2.45), P(3.6, 2.45), P(3.6, 2.6), P(-3.6, 2.6)], 0, Y.pl, 0.5);
    for (const t of [-3.45, -1.2, 1.2, 3.45]) {
      const a = P(t, 2.2), b = P(t, 4.7), ya = Y.pl + 0.9, yb = 0.9;
      tube(B.metal, [a[0], ya, a[1]], [b[0], yb, b[1]], 0.025, 6); tube(B.metal, [a[0], ya - 0.45, a[1]], [b[0], yb - 0.45, b[1]], 0.02, 6);
      for (const [p, y0, y1] of [[a, Y.pl, ya], [b, 0, yb]]) tube(B.metal, [p[0], y0, p[1]], [p[0], y1, p[1]], 0.025, 6);
      const m = P(t, 3.45); tube(B.metal, [m[0], Y.pl - 0.47, m[1]], [m[0], (ya + yb) / 2, m[1]], 0.022, 6);
    }
    for (const [t0, t1] of [[-7.5, -3.6], [3.6, 6.8]]) {
      xBox(B.lime, [P(t0, 2.6), P(t1, 2.6), P(t1, 4.6), P(t0, 4.6)], 0, 0.6, KL);
      fillPoly(B.mulch, [P(t0 + 0.2, 2.75), P(t1 - 0.2, 2.75), P(t1 - 0.2, 4.45), P(t0 + 0.2, 4.45)], 0.605, 0.3);
      shrubRow([B.shrub, B.shrub2, B.flower], [P(t0 + 0.4, 4.15), P(t1 - 0.4, 4.15)], 0.6, 0.5, 0.9, 0.22, 0.38);
    }
    // railing along the platform's W edge and on the drum side of the planters
    for (const [ta, da, tb, db] of [[-6.4, -0.4, -6.4, 2.5], [-6.4, 2.5, -3.7, 2.5], [5.9, -0.7, 5.9, 2.5], [3.7, 2.5, 5.9, 2.5]]) {
      const a = P(ta, da), b = P(tb, db); tube(B.metal, [a[0], Y.pl + 1.05, a[1]], [b[0], Y.pl + 1.05, b[1]], 0.025, 6);
      for (const p of [a, b]) tube(B.metal, [p[0], Y.pl, p[1]], [p[0], Y.pl + 1.05, p[1]], 0.022, 6);
    }
  }
  // W service yard: brick enclosure, dumpster
  {
    const ENC = [[-265.3, -71.5], [-261.6, -71.5], [-261.6, -61.5], [-265.3, -61.5]];
    ENC.forEach((a, i) => { const f = makeFace(a, ENC[(i + 1) % 4], ENC); if (i === 1) return; holey(B.brick, f, 0, f.L, 0, 5.3, i === 3 ? [[3.0, 0, 7.0, 4.6]] : [], KB); box(B.lime, f, 0, f.L, -0.25, 0.05, 5.2, 5.38); });
    { const f = makeFace(ENC[3], ENC[0], ENC); fq(B.mpan, f, 3.0, 0, 7.0, 4.6, -0.15, 1, 1); }
    aBox(B.green, -265.2, 0, -46, -263.9, 1.5, -43.6, 1);
  }
  // lights, benches, bins, bikes
  for (const [x, z] of [[-256, -7.4], [-246, -7.4], [-230.5, -30], [-230.5, -55], [-230.5, -72], [-230.5, -90], [-249, -99.2], [-264.7, -30]]) lantern(B.dark, B.lampG, x, z, 4.0);
  { const p = Lp(-9.0, 6.0), q = Lp(8.2, 5.6); bench(B.dark, p[0], p[1], Math.atan2(-N[0], -N[1]) + Math.PI); bench(B.dark, q[0], q[1], Math.atan2(-N[0], -N[1]) + Math.PI); bin(B.dark, Lp(-8.0, 5.8)[0], Lp(-8.0, 5.8)[1]); }
  bikeRack(B.metal, B.dark, [B.dark, B.red, B.blue, B.metal], R, [-230.3, -58], [-230.3, -66], 9, 0.6);
  bikeRack(B.metal, B.dark, [B.dark, B.red, B.blue, B.metal], R, [-259, -99.6], [-252, -99.6], 7, 0.5);
  // trees: young lindens in the S bed and the planters, E lawn strip, W drive edge
  const TR = [
    [-254.5, -11.4, 'linden', 0.36, 0.45], [-249.5, -11.4, 'linden', 0.34, 0.45], [-244.6, -11.4, 'linden', 0.36, 0.45],
    [...Lp(-5.6, 3.6), 'linden', 0.3, 0.6], [...Lp(5.2, 3.6), 'linden', 0.3, 0.6],
    [-230.4, -38, 'locust', 0.45, 0], [-230.4, -64, 'linden', 0.5, 0], [-230.4, -81, 'locust', 0.5, 0], [-230.4, -95, 'maple', 0.5, 0],
    [-261.5, -6.8, 'maple', 0.5, 0], [-236.5, -7.4, 'locust', 0.42, 0],
  ];
  const trees = buildWalkTrees({ trees: TR.map(([x, z, sp, sc, y]) => ({ x, z, y, sp, scale: sc + R() * 0.05 })) });
  trees.name = 'lawson_trees';

  // ---------------------------------------------------------------- far LOD
  const L0 = '#d8d2c4', G0 = '#2a3540';
  const farA = farTex(2.5, 16.3, '#64342a', [[0, 0.95, L0], [4.0, 4.6, L0], [16.0, 16.3, L0]], [[0.45, 2.05, 1.3, 4.0, G0], [0.82, 1.68, 6.85, 8.65, G0], [0.82, 1.68, 10.95, 12.85, G0]]);
  const FM = {
    farA: std({ map: farA, roughness: 0.9 }), farB: std({ color: 0x64342a, roughness: 0.9 }), farL: std({ color: 0xcdcac2, roughness: 0.9 }),
    farG: std({ color: 0x1e262e, roughness: 0.1, metalness: 0.5 }), farT: std({ color: 0xc9c9c5, roughness: 0.95 }), farW: std({ color: 0xeeefeb, roughness: 0.5 }),
  };
  const Fb = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  for (const [i, top] of [[0, TOP.s], [6, TOP.e], [8, TOP.e], [9, TOP.n], [13, TOP.n], [14, TOP.w], [15, TOP.hb], [16, TOP.hb]]) {
    const f = F(FP[i], FP[(i + 1) % FP.length]);
    fq(Fb.farA, f, 0, 0, f.L, Math.min(top, 16.3), 0, 1 / 2.5, 1 / 16.3, 0); if (top > 16.3) fq(Fb.farB, f, 0, 16.3, f.L, top, 0);
  }
  { const f = F([-233.5, -97.5], [-261.5, -97.4], NR); fq(Fb.farA, f, 0, 0, f.L, TOP.n, 0, 1 / 2.5, 1 / 16.3, 0); }
  fillPoly(Fb.farT, MAIN, Y.roof, 0.3);
  HB.forEach((a, i) => { if (i === 5) return; const f = makeFace(a, HB[(i + 1) % HB.length], HB); fq(Fb.farB, f, 0, Y.roof, f.L, TOP.hb, 0); });
  fillPoly(Fb.farT, HB, TOP.hb, 0.3);
  { const f = F(FP[0], FP[1]); fq(Fb.farG, f, 3.6, 9.2, 13.7, 13.8, 0.6); }
  PR.forEach((a, i) => { if (i === 6) return; const f = makeFace(a, PR[(i + 1) % PR.length], PR); fq(Fb.farL, f, 0, 0, f.L, 5.6, 0); });
  { const E = ellPts(Lp, -0.5, 7.5, 4.9, -2.4, 8); strip(Fb.farL, E, 3.9, 5.6, 0); fillPoly(Fb.farL, E, 5.6, 0.3); fillPoly(Fb.farL, E, 3.9, 0.3); }
  BK.forEach((a, i) => { if (i >= 4) return; const f = makeFace(a, BK[(i + 1) % BK.length], BK); fq(Fb.farL, f, 0, 5.6, f.L, 10.7, 0); if (i === 2) fq(Fb.farG, f, 1.55, 6.9, 7.65, 8.6, 0.03); });
  fillPoly(Fb.farT, BK, 10.7, 0.3);
  TWR.forEach((a, i) => { const f = makeFace(a, TWR[(i + 1) % 4], TWR); fq(Fb.farL, f, 0, Y.tr, f.L, 17.5, 0); });
  fillPoly(Fb.farT, TWR, 17.5, 0.3);
  { const f = F([-244.8, -15], [-244.8, -25.9], SW); fq(Fb.farB, f, 0, Y.tr, f.L, TOP.s, 0); const g = F([-244.8, -25.9], [-233.6, -25.9], ER); fq(Fb.farB, g, 0, Y.tr, g.L, TOP.e, 0); }
  { const pts = arcPts(CW.c, CW.r, CW.a, -CW.a, 6); strip(Fb.farG, pts, 0.3, 16.2, 0); strip(Fb.farW, pts, 16.2, 16.8, 0); fillPoly(Fb.farT, pts, 16.8, 0.3); }

  // ---------------------------------------------------------------- assemble
  const near = new Group(), far = new Group();
  for (const b of Object.values(B)) if (b.p.length) near.add(b.mesh());
  const veil = new Group(); veil.name = 'lawson_veil';
  for (const b of Object.values(V)) if (b.p.length) veil.add(b.mesh());
  near.add(veil);
  for (const b of Object.values(Fb)) if (b.p.length) far.add(b.mesh());
  far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => {
    trees.update?.(camera);
    const ib = INT.interior.built; veil.visible = !(ib && ib.visible); // clear storefront / curtain wall onto the lit interior
  });
  group.add(near, far, pump, trees);
  const tris = sumTris(B) + sumTris(V), trisFar = sumTris(Fb);
  // colliders: the block outside the walk-in volume (P1, full height); the walk-in lobby / CS Commons / alcove get their walls,
  // floors, stair and furniture from the interior (lib/alt-academic-eng-int-lawson.js); y-ranged volumes over it; the
  // entrance platform, steps, planters and railings at their drawn heights
  const P1 = [
    [-263.9, -15.0], [-251.3, -15.0], [-251.3, -44], [-238.5, -44], [-238.5, -56.4], [-233.6, -56.4], [-233.6, -56.7],
    [-233.5, -97.5], [-238.7, -97.5], [-238.7, -99.3], [-243.6, -99.3], [-243.6, -97.4], [-261.5, -97.4], [-261.6, -37.6], [-263.9, -37.6],
  ];
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const quad = (t0, d0, t1, d1) => [Lp(t0, d0), Lp(t1, d0), Lp(t1, d1), Lp(t0, d1)];
  const IN_TOP = Y.pl + 8.35; // the interior's commons ceiling / gallery tops (lib: CEIL 8.35 over the 0.95 floor)
  const solids = [
    P1,
    rect(-251.3, -22, -248.3, -15.0), // S wing W of the lobby (full height)
    { poly: rect(-251.3, -44, -248.3, -22), baseY: -2, topY: Y.pl + 3.75, surface: 'concrete' }, // under the W gallery
    { poly: rect(-251.3, -22, -244.8, -15.0), baseY: Y.pl + 3.75, topY: TOP.s }, // S wing over the lobby
    { poly: [[-244.8, -13.9], PA, PB, [-244.8, -22.3]], baseY: Y.pl + 3.75, topY: 5.6 }, // pavilion over the lobby
    { poly: rect(-233.8, -26, -232.3, -22.3), baseY: Y.pl + 3.75, topY: 5.6 },
    { poly: [A2, B2, C2, D2, [-233.54, -22.3], [-244.8, -22.3]], baseY: 5.6, topY: Y.tr }, // 2nd-floor block S of the gallery (terrace deck on top)
    { poly: rect(-244.8, -25.9, -233.6, -22.3), baseY: IN_TOP, topY: Y.tr }, // terrace deck over the S gallery
    { poly: TWR, baseY: Y.tr, topY: 17.5 },
    { poly: rect(-251.3, -25.9, -244.8, -22.3), baseY: IN_TOP, topY: TOP.s }, // over the S gallery: S wing
    { poly: rect(-251.3, -44, -246, -27.5), baseY: IN_TOP, topY: TOP.hb }, // taller brick core over the W gallery
    { poly: [[-251.3, -25.9], [-233.6, -25.9], ...arcPts(CW.c, CW.r, CW.a, -CW.a, 8), [-238.5, -56.4], [-238.5, -44], [-251.3, -44]], baseY: IN_TOP, topY: TOP.e }, // over the commons + alcove
    { poly: DRUM, baseY: 3.9, topY: 5.6, noNav: true }, // the drum
    // entrance platform + steps (walkable: noNav, the interior's navOpen runs through the doors), planters, railings
    { poly: quad(-6.5, -0.8, 6.0, 2.6), baseY: -2, topY: Y.pl, noNav: true },
    ...[0, 1, 2, 3, 4].map((k) => ({ poly: quad(-3.6, 2.6 + 0.35 * k, 3.6, 2.6 + 0.35 * (k + 1)), baseY: -2, topY: Y.pl - 0.158 * (k + 1), noNav: true })),
    { poly: quad(-7.5, 2.6, -3.6, 4.6), baseY: -2, topY: 0.6 }, { poly: quad(3.6, 2.6, 6.8, 4.6), baseY: -2, topY: 0.6 },
    ...[[-5.6, 3.6], [5.2, 3.6]].map(([t, d]) => ({ poly: quad(t - 0.15, d - 0.15, t + 0.15, d + 0.15), baseY: 0.6, topY: 3.2, noNav: true, noProxy: true, surface: 'wood' })),
    ...[[-6.4, -0.4, -6.4, 2.5], [-6.4, 2.5, -3.7, 2.5], [5.9, -0.7, 5.9, 2.5], [3.7, 2.5, 5.9, 2.5]].map(([ta, da, tb, db]) => ({ poly: quad(Math.min(ta, tb) - 0.04, Math.min(da, db) - 0.04, Math.max(ta, tb) + 0.04, Math.max(da, db) + 0.04), baseY: Y.pl, topY: Y.pl + 1.05, noNav: true, noProxy: true, surface: 'metal' })),
    ...INT.solids,
  ];
  const vp = [-216.5, -2.5], tg = [-236, -18];
  return {
    id: ID, group, solids, clear: [CLEAR, CORNER], update() {},
    boxes: INT.boxes, interiorBoxes: INT.interiorBoxes, lights: INT.lights, navOpen: INT.navOpen, interior: INT.interior,
    stats: { tris, trisFar, draws: near.children.length - 1 + veil.children.length, drawsFar: far.children.length, trees: TR.length },
    view: { x: vp[0], z: vp[1], yaw: Math.atan2(-(tg[0] - vp[0]), -(tg[1] - vp[1])) },
    replaces: ['way/159752222'], footprints: [FP],
  };
}
