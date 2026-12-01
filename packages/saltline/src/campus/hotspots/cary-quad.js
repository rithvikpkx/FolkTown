// Cary Quadrangle (1928-39, Tudor Gothic residence halls): five red-brick wings with limestone trim, steep slate roofs with parapeted
// cross gables, dormers and chimneys, round Spitzer Court; the CQ South wing carries the crenellated gate tower (four chamfered turrets,
// a corbelled limestone oriel over a Tudor tracery window on the court side, a stacked limestone window panel on the forecourt side).
// build(G, zone) -> { id, group, solids, update, stats }. World metres (x east, z south), y = 0 ground.
// Measured: wing outlines = Purdue ArcGIS building footprints (checked against the Esri ortho, corrected georeference); tower turrets,
// flanking blocks and the court layout (two lawns ringed by paths, the central walk, the forecourt X paths) from the ortho.
// Heights from the Commons photos (Cary_Quad 2016_01..03, Spitzer Court): 4 storeys + attic, eave ~13 m, 45 deg roofs, turrets ~22.4 m.
// Guessed: exact window counts and cross-gable/dormer positions, door positions on the wings, chimney positions, tree positions, no interiors.
import { Group, Mesh, MeshBasicMaterial, SphereGeometry } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, fillPoly, inPoly, ribbon, rng, std, tex } from './lib/common.js';
import { bar, box8, cnv, crenels, crossGable, ct, cylY, dormer, drawCount, face, farWallTex, fband, fledge, fq, gableRoof, glassTex, lodSwitch, obox, prism, wallHoles, boxRing } from './lib/g6-north-kit.js';

const DEG = Math.PI / 180;
const E = 13.0, RIDGE = 19.8, FL = [1.0, 4.0, 7.0, 10.0], BAY = 3.4, CGW = 7.6, CGP = 0.45;
const KB = 1 / 1.4, KS = 1 / 2.7;
const LC = [-330, -562]; // LOD centre (middle of the court)
const TX = -329.9, TN = -533.0, TS = -521.4, TH = 22.4, BH = 18.6, FH = 15.5; // gate tower: axis x, turret rows, heights

// wings: bar(O, angle, L, D); side 0 = v<0 face, side 1 = v>D face. walls = visible [u0,u1] ranges per side, e0/e1 = end walls;
// roofs = [u0, u1, gable at u0, gable at u1]; cg = cross-gable centres per side; dorm = dormer centres; doors = door centres; chim = ridge chimneys (u)
const WINGS = [
  { id: 'nw', b: bar([-400.44, -609.42], 1.4 * DEG, 67.4, 12.74), walls: { 0: [[0, 67.4]], 1: [[0, 67.4]], e0: 1, e1: 1 }, roofs: [[0, 67.4, 1, 1]],
    cg: { 0: [12, 33.7, 55.4], 1: [] }, dorm: { 0: [22.8, 44.6], 1: [6, 13, 20, 27, 40.5, 47.5, 54.5, 61.5] }, doors: { 1: [33.7], 0: [33.7] }, chim: [5, 33.7, 62.4] },
  { id: 'ne', b: bar([-325.56, -607.33], 1.47 * DEG, 63.3, 12.75), walls: { 0: [[0, 63.3]], 1: [[0, 63.3]], e0: 1, e1: 1 }, roofs: [[0, 63.3, 1, 1]],
    cg: { 0: [11, 31.6, 52.3], 1: [] }, dorm: { 0: [21.3, 42], 1: [6, 12.5, 19, 25.5, 37.7, 44.2, 50.7, 57.2] }, doors: { 1: [31.6], 0: [31.6] }, chim: [5, 31.6, 58.3] },
  { id: 'w', b: bar([-421.8, -524.6], -90 * DEG, 84.1, 13.2), walls: { 0: [[0, 84.1]], 1: [[0, 84.1]], e0: 1, e1: 1 }, roofs: [[0, 84.1, 1, 1]],
    cg: { 0: [27, 57], 1: [12, 42, 72] }, dorm: { 0: [8, 15, 39, 45, 69, 76], 1: [3.8, 20, 27, 34, 50, 57, 64, 80] }, doors: { 1: [42, 22], 0: [42] }, chim: [5, 27, 57, 79] },
  { id: 'e', b: bar([-239.7, -602.5], 90 * DEG, 81.6, 13.2), walls: { 0: [[0, 81.6]], 1: [[0, 81.6]], e0: 1, e1: 1 }, roofs: [[0, 81.6, 1, 1]],
    cg: { 0: [26.5, 55.5], 1: [12, 41, 70] }, dorm: { 0: [8, 15, 38, 44, 67, 74], 1: [3.8, 20, 27, 34, 48.5, 55.5, 62.5, 78] }, doors: { 1: [41, 60], 0: [41] }, chim: [5, 26.5, 55.5, 76.6] },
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

function plaqueTex() { // "Spitzer Court" cut into the limestone gate piers
  const [c, g] = cnv(256, 128); g.fillStyle = '#ddd5c4'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#6d6556'; g.font = 'italic bold 46px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('Spitzer', 128, 42); g.fillText('Court', 128, 92);
  return ct(c);
}

export async function build(G = {}, zone = {}) {
  void G; void zone;
  const PO = (f) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
  const M = {
    brick: std({ map: tex('hifi/cary-quad/brick.jpg'), normalMap: tex('hifi/cary-quad/brick_n.jpg', { srgb: false }), color: 0xffc2c2, emissive: 0x3e1f1b, roughness: 0.92 }),
    stone: std({ map: tex('hifi/cary-quad/stone.jpg'), color: 0xffffff, emissive: 0x6c685e, roughness: 0.85 }),
    roof: std({ map: tex('hifi/cary-quad/roof.jpg'), normalMap: tex('hifi/cary-quad/roof_n.jpg', { srgb: false }), color: 0xb9a596, roughness: 0.8 }),
    reveal: std({ color: 0xcfc6b4, roughness: 0.9 }),
    win: std({ map: glassTex({ n: 2, tr: 0.7, mullion: 0.09, lead: true, frame: '#ece6d8', seed: 21 }), roughness: 0.25, metalness: 0.3 }),
    win3: std({ map: glassTex({ n: 3, tr: 0.72, mullion: 0.07, lead: true, frame: '#ece6d8', seed: 22, w: 192 }), roughness: 0.25, metalness: 0.3 }),
    goth: std({ map: glassTex({ n: 4, tr: 0.55, mullion: 0.05, lead: true, frame: '#e2dccd', seed: 23, w: 192, h: 256 }), roughness: 0.25, metalness: 0.3 }),
    door: std({ color: 0x4a3020, roughness: 0.7 }),
    pot: std({ color: 0xa4553a, roughness: 0.85 }),
    flat: std({ color: 0x77736c, roughness: 0.95 }),
    iron: std({ color: 0x141517, roughness: 0.45, metalness: 0.6 }),
    lamp: std({ color: 0xfff2d0, emissive: 0xffe2a8, emissiveIntensity: 0.6, roughness: 0.3 }),
    plaque: std({ map: plaqueTex(), roughness: 0.85 }),
  };
  const MG = {
    grass: std({ map: tex('walk/grass-albedo.jpg'), color: 0xd8eaa4, roughness: 1, ...PO(-2) }),
    walk: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xebe7df, roughness: 0.95, ...PO(-4) }),
    plaza: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xe6ddd0, roughness: 0.9, ...PO(-5) }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const BG = Object.fromEntries(Object.entries(MG).map(([k, m]) => [k, new Buf(m)]));
  const near = new Group(), far = new Group(), base = new Group(); near.name = 'cary-near'; far.name = 'cary-far'; base.name = 'cary-ground';
  const WB = (glass = B.win, wall = B.brick) => ({ wall, reveal: B.reveal, glass, stone: B.stone, void: B.door });
  const winH = (c, f, w = 1.45) => ({ s0: c - w / 2, s1: c + w / 2, h0: f + 0.75, h1: f + 2.45, d: 0.2, frame: 0.19 });
  // limestone quoins: alternating long and short blocks up a corner at s (dir +1 = block runs towards +s)
  const quoins = (F, s, dir, y0, y1, o = 0) => { for (let y = y0, m = 0; y + 0.5 < y1; y += 0.62, m++) { const w = m % 2 ? 0.48 : 0.82, a = dir > 0 ? s : s - w, b = dir > 0 ? s + w : s; fband(B.stone, F, a, b, y, y + 0.55, o, o + 0.04, KS); } };
  const doorH = (c) => ({ s0: c - 1.0, s1: c + 1.0, h0: 0, h1: 3.1, arch: 0.75, d: 0.5, glass: false, frame: 0.24, sill: false });
  // limestone water table, string course over the ground floor, eave cornice (gaps = door spans the water table must skip)
  const trims = (F, s0, s1, o = 0, gaps = [], cornice = true) => {
    const split = (y0, y1, d) => {
      let a = s0; for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) { if (g0 > a) fband(B.stone, F, a, Math.min(g0, s1), y0, y1, o, o + d, KS); a = Math.max(a, g1); }
      if (s1 > a) fband(B.stone, F, a, s1, y0, y1, o, o + d, KS);
    };
    split(0, 1.0, 0.08); split(3.55, 3.85, 0.08);
    if (cornice) fband(B.stone, F, s0, s1, E - 0.45, E, o, o + 0.16, KS);
  };
  // window overlay (glass + limestone surround) for walls drawn as a single polygon (gable triangles)
  const ovWin = (F, s0, s1, y0, y1, o, glass = B.win) => {
    fq(glass, F, s0, s1, y0, y1, o + 0.02, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const f = 0.13; fq(B.stone, F, s0 - f, s0, y0 - 0.1, y1 + f, o + 0.04, KS); fq(B.stone, F, s1, s1 + f, y0 - 0.1, y1 + f, o + 0.04, KS);
    fq(B.stone, F, s0, s1, y1, y1 + f, o + 0.04, KS); fq(B.stone, F, s0 - f, s1 + f, y0 - 0.12, y0, o + 0.06, KS);
  };
  const sideFace = (b, side) => { const v = side ? b.D : 0; return face(b.W(0, v), b.W(b.L, v), b.C); };
  const endFace = (b, end) => { const u = end ? b.L : 0; return face(b.W(u, 0), b.W(u, b.D), b.C); };
  const chimney = (b, u, ridge) => {
    const c = b.W(u, b.D / 2); obox(B.brick, c, b.u, 1.1, 0.55, ridge - 2.5, ridge + 2.3, KB);
    obox(B.stone, c, b.u, 1.25, 0.68, ridge + 2.3, ridge + 2.6, KS); obox(B.stone, c, b.u, 1.15, 0.6, ridge + 1.4, ridge + 1.6, KS);
    for (const d of [-0.65, 0, 0.65]) { const p = b.W(u + d, b.D / 2); cylY(B.pot, p[0], p[1], 0.2, ridge + 2.6, ridge + 3.35, 8, 0.15); }
  };

  // ---------- wings ----------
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
        for (const d of dHere) { holes.push(doorH(d)); gaps.push([d - 1.3, d + 1.3]); }
        wallHoles(WB(), F, u0, u1, 0, E, holes, { k: KB });
        trims(F, u0, u1, 0, gaps);
      }
      // cross-gable bays: projecting brick bay with limestone quoins, 2 windows per floor, attic window in the parapeted gable
      for (const c of cgs) {
        const s0 = c - CGW / 2, s1 = c + CGW / 2, door = doors.some((d) => Math.abs(d - c) < CGW / 2), holes = [];
        for (const f of FL) for (const d of [-1.85, 1.85]) if (!(door && f === FL[0])) holes.push(winH(c + d, f));
        if (door) holes.push(doorH(c));
        wallHoles(WB(), F, s0, s1, 0, E, holes, { o: CGP, k: KB });
        for (const s of [s0, s1]) B.brick.q(F.P(s, 0, 0), F.P(s, 0, CGP), F.P(s, E, CGP), F.P(s, E, 0), KB, KB);
        quoins(F, s0, 1, 1.0, E - 0.45, CGP); quoins(F, s1, -1, 1.0, E - 0.45, CGP);
        trims(F, s0, s1, CGP, door ? [[c - 1.3, c + 1.3]] : []);
        crossGable(B.roof, B.brick, B.stone, b, c, CGW, side, { E, t, p: CGP, parapet: 0.4, kw: KB });
        ovWin(F, c - 0.75, c + 0.75, E + 0.55, E + 2.35, CGP);
      }
      for (const c of wg.dorm[side] || []) dormer(B.roof, B.brick, B.win, B.stone, b, c, side, { E, t, dv: 0.9, w: 1.7, h: 1.55 });
    }
    for (const end of [0, 1]) {
      if (!wg.walls['e' + end]) continue;
      const F = endFace(b, end), L = F.L, holes = [];
      for (const f of FL) for (const d of [-2.6, 2.6]) holes.push(winH(L / 2 + d, f));
      wallHoles(WB(), F, 0, L, 0, E, holes, { k: KB });
      trims(F, 0, L, 0, [], true);
      quoins(F, 0, 1, 1.0, E - 0.45); quoins(F, L, -1, 1.0, E - 0.45);
      ovWin(F, L / 2 - 0.8, L / 2 + 0.8, E + 0.7, E + 2.7, 0); ovWin(F, L / 2 - 0.4, L / 2 + 0.4, E + 3.6, E + 4.6, 0);
    }
    for (const [u0, u1, g0, g1] of wg.roofs) gableRoof(B.roof, B.brick, B.stone, wg.b, { E, t, ov: 0.35, endOv: 0.25, parapet: 0.45, ends: [!!g0, !!g1], u0: g0 ? u0 : u0 + 0.25, u1: g1 ? u1 : u1 - 0.25, k: 1 / 3, kw: KB });
    for (const u of wg.chim) chimney(b, u, RIDGE);
  }

  // ---------- gate tower ----------
  const tur = (cx, cz) => { const h = 2.3, c = 0.55; return [[cx - h + c, cz - h], [cx + h - c, cz - h], [cx + h, cz - h + c], [cx + h, cz + h - c], [cx + h - c, cz + h], [cx - h + c, cz + h], [cx - h, cz + h - c], [cx - h, cz - h + c]]; };
  const TF = [1.0, 4.0, 7.0, 10.0, 13.0, 16.0, 19.0];
  for (const cz of [TN, TS]) for (const cx of [TX - 4.9, TX + 4.9]) {
    const ring = tur(cx, cz);
    for (let i = 0; i < 8; i++) {
      const F = face(ring[i], ring[(i + 1) % 8], [cx, cz]), L = F.L;
      if (i % 2) { fq(B.stone, F, 0, L, 0, TH, 0, KS); continue; } // chamfered corners: limestone quoins
      const nz = F.n[1], nx = F.n[0];
      const outerZ = (cz === TN && nz < -0.5) || (cz === TS && nz > 0.5), outerX = Math.sign(nx) === Math.sign(cx - TX) && Math.abs(nx) > 0.5;
      const floors = outerZ ? TF : outerX ? [16.0, 19.0] : [19.0];
      wallHoles(WB(), F, 0, L, 0, TH, floors.map((f) => winH(L / 2, f, 1.1)), { k: KB });
      if (outerZ) fband(B.stone, F, 0, L, 0, 1.0, 0, 0.08, KS);
      fband(B.stone, F, 0, L, TH - 0.9, TH - 0.5, 0, 0.12, KS);
      for (const f of [7.0, 13.0]) if (outerZ) fband(B.stone, F, 0, L, f - 0.2, f, 0, 0.06, KS);
    }
    fillPoly(B.flat, ring, TH - 0.05, 0.5);
    crenels(B.stone, ring, TH, { h: 0.85, mw: 0.8, gw: 0.55, th: 0.4 });
  }
  // central body between the turrets (to BH) with stepped gables over both faces
  const bx0 = TX - 2.6, bx1 = TX + 2.6;
  fillPoly(B.flat, boxRing(TX - 7.1, -533.9, TX + 7.1, -520.3), BH - 0.1, 0.5);
  for (const x of [TX - 7.1, TX + 7.1]) { const F = face([x, TN + 2.3], [x, TS - 2.3], [TX, -527]); fq(B.brick, F, 0, F.L, FH - 0.5, BH, 0, KB); fband(B.stone, F, 0, F.L, BH - 0.5, BH, 0, 0.1, KS); crenels(B.stone, [[x, TN + 2.3], [x, TS - 2.3]], BH, { closed: false, h: 0.8, mw: 0.8, gw: 0.55, th: 0.4 }); }
  for (const [zf, sgn] of [[-533.9, -1], [-520.3, 1]]) {
    const F = face([bx0, zf], [bx1, zf], [TX, -527]), L = F.L;
    if (sgn < 0) {
      // court (north) face: Tudor tracery window, corbelled 3-storey limestone oriel, two windows above
      wallHoles(WB(B.goth), F, 0, L, 0, BH, [{ s0: 1.0, s1: 4.2, h0: 1.4, h1: 6.3, arch: 1.5, d: 0.35, frame: 0.26 }, winH(1.4, 16.0, 1.0), winH(3.8, 16.0, 1.0)], { k: KB });
      fband(B.stone, F, 0, L, 0, 1.0, 0, 0.08, KS);
      fq(B.stone, F, 0.5, 4.7, 6.62, 7.4, 0.03, KS);
      const W2 = (s, o) => { const p = F.P(s, 0, o); return [p[0], p[2]]; }, inside = W2(2.6, -2);
      const pts = [W2(0.35, 0), W2(1.25, 1.15), W2(3.95, 1.15), W2(4.85, 0)];
      const OF = [1, 2, 3].map((i) => face(pts[i - 1], pts[i], inside));
      for (const [i, Fo] of OF.entries()) {
        const n = i === 1 ? 2 : 1, holes = [];
        for (const f of [7.4, 10.4, 13.4]) for (let m = 0; m < n; m++) { const w = (Fo.L - 0.5) / n; holes.push({ s0: 0.25 + m * w + 0.08, s1: 0.25 + (m + 1) * w - 0.08, h0: f + 0.55, h1: f + 2.45, d: 0.12, frame: 0 }); }
        wallHoles(WB(i === 1 ? B.win3 : B.win, B.stone), Fo, 0, Fo.L, 7.4, 16.2, holes, { k: KS });
      }
      const y3 = (p, y) => [p[0], y, p[1]];
      const mid = [W2(1.9, 0), W2(3.3, 0), W2(3.3, 0.35), W2(1.9, 0.35)];
      box8(B.stone, mid.map((p) => y3(p, 5.9)), [pts[0], pts[3], pts[2], pts[1]].map((p) => y3(p, 7.4)), KS); // corbel
      prism(B.stone, [W2(0.2, 0), W2(1.2, 1.3), W2(4.0, 1.3), W2(5.0, 0)], 16.2, 16.7, KS);
      crenels(B.stone, [W2(1.2, 1.25), W2(4.0, 1.25)], 16.7, { closed: false, h: 0.55, mw: 0.5, gw: 0.4, th: 0.25 });
    } else {
      // forecourt (south) face: stacked 3-light windows in a limestone panel
      wallHoles(WB(B.win3), F, 0, L, 0, BH, [1.0, 4.0, 7.0, 10.0, 13.0, 16.0].map((f) => ({ s0: 1.0, s1: 4.2, h0: f + 0.6, h1: f + 2.4, d: 0.22, frame: 0.12 })), { k: KS });
      for (const f of [4.0, 7.0, 10.0, 13.0, 16.0]) fband(B.stone, F, 0.3, 4.9, f - 0.1, f + 0.05, 0, 0.1, KS); fq(B.stone, F, 0.45, 0.85, 1.0, BH - 0.3, 0.04, KS); fq(B.stone, F, 4.35, 4.75, 1.0, BH - 0.3, 0.04, KS); fband(B.stone, F, 0, L, 0, 1.0, 0, 0.08, KS);
    }
    // stepped gable parapet + shield
    for (const [hw, y0, y1] of [[2.6, BH, BH + 0.8], [1.8, BH + 0.8, BH + 1.6], [1.0, BH + 1.6, BH + 2.4]]) obox(B.stone, F.P(L / 2, 0, 0.0).filter((_, i) => i !== 1), [1, 0], hw, 0.25, y0, y1, KS);
    obox(B.stone, F.P(L / 2, 0, 0.15).filter((_, i) => i !== 1), [1, 0], 0.6, 0.1, BH - 1.9, BH - 0.3, KS);
  }
  // flanking blocks (crenellated, 5 storeys) with the arched entrances next to the turrets on both faces
  for (const [x0, x1, ds] of [[TX - 14.7, TX - 7.1, 3.9], [TX + 7.1, TX + 14.7, 3.7]]) {
    for (const zf of [-533.9, -520.3]) {
      const F = face([x0, zf], [x1, zf], [TX, -527]), L = F.L, holes = [doorH(ds)];
      holes[0].h1 = 3.8; holes[0].arch = 1.1; holes[0].s0 = ds - 1.15; holes[0].s1 = ds + 1.15;
      const other = ds < L / 2 ? L - 1.7 : 1.7;
      for (const f of [...FL, 12.9]) { holes.push(winH(other, f, 1.3)); if (f > 1) holes.push(winH(ds, f, 1.3)); }
      wallHoles(WB(), F, 0, L, 0, FH, holes, { k: KB });
      trims(F, 0, L, 0, [[ds - 1.5, ds + 1.5]], false);
      fband(B.stone, F, 0, L, FH - 0.5, FH, 0, 0.12, KS);
      crenels(B.stone, [F.P(0, 0, 0), F.P(L, 0, 0)].map((p) => [p[0], p[2]]), FH, { closed: false, h: 0.8, mw: 0.8, gw: 0.55, th: 0.4 });
      fq(B.stone, F, 0, 0.45, 1.0, FH - 0.5, 0.03, KS);
    }
    fillPoly(B.flat, boxRing(x0, -533.9, x1, -520.3), FH - 0.15, 0.5);
  }
  // north terrace in front of the tower: limestone slab, low wall with piers
  prism(B.stone, boxRing(TX - 15, -538.6, TX + 15, -533.9), 0, 0.3, KS);
  prism(B.stone, boxRing(TX - 6.5, -538.6, TX + 6.5, -538.1), 0.3, 1.0, KS);
  for (const x of [TX - 6.5, TX - 2.2, TX + 2.2, TX + 6.5]) prism(B.stone, boxRing(x - 0.3, -538.75, x + 0.3, -537.95), 0, 1.35, KS);

  // ---------- grounds: court lawns + ring paths, central walk, forecourt plaza with X paths, planters and railings ----------
  const court = [[-408.4, -596.5], [-253.1, -594.8], [-253.1, -534.2], [-408.4, -534.2]];
  fillPoly(BG.grass, court, 0.02, 0.25);
  const fore = [[-359.3, -520.2], [-301.4, -520.2], [-301.4, -489.5], [-359.3, -489.5]];
  fillPoly(BG.grass, fore, 0.02, 0.25);
  ribbon(BG.walk, [[TX, -628], [TX, -538.6]], 6.4, 0.05, 0.25);
  ribbon(BG.walk, [[-408.4, -536.6], [-253.1, -536.6]], 3.0, 0.045, 0.25);
  const loop = (sx) => { // stadium-shaped path round one lawn: straight sides, semicircle on the outer end
    const xi = TX + sx * 4.6, xc = TX + sx * 49.5, zc = -566.4, r = 25.4, p = [[xi, zc + r]];
    for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 - (i / 24) * Math.PI; p.push([xc + sx * r * Math.cos(a), zc + r * Math.sin(a)]); }
    p.push([xi, zc - r]); return p;
  };
  for (const sx of [-1, 1]) {
    const p = loop(sx); ribbon(BG.walk, p, 2.4, 0.045, 0.25);
    ribbon(BG.walk, [[TX + sx * 3, -594], [TX + sx * 12, -591.8]], 2.2, 0.045, 0.25); // diagonal links from the walk to the loops
    ribbon(BG.walk, [[TX + sx * 3, -539], [TX + sx * 12, -541]], 2.2, 0.045, 0.25);
  }
  fillPoly(BG.plaza, boxRing(TX - 15, -520.2, TX + 15, -512.5), 0.05, 0.3);
  ribbon(BG.plaza, [[TX, -512.5], [TX, -487]], 7.0, 0.05, 0.3);
  for (const [a, b] of [[[-352, -517.5], [-308, -483]], [[-308, -517.5], [-352, -483]]]) ribbon(BG.walk, [a, b], 2.4, 0.045, 0.25);
  { const p = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; p.push([TX + 20.5 * Math.cos(a), -500.5 + 15.5 * Math.sin(a)]); } ribbon(BG.walk, p, 2.2, 0.04, 0.25); }
  // brick planters with limestone caps and iron post railings along the forecourt walk (photo 2016_03)
  const solids = [];
  for (const sx of [-1, 1]) {
    for (const z of [-509.5, -497]) {
      const r = boxRing(TX + sx * 3.7 - 0.9, z - 3, TX + sx * 3.7 + 0.9, z + 3); prism(B.brick, r, 0, 0.55, KB); prism(B.stone, boxRing(TX + sx * 3.7 - 1.0, z - 3.1, TX + sx * 3.7 + 1.0, z + 3.1), 0.55, 0.68, KS);
      fillPoly(B.flat, r, 0.7, 0.5); solids.push(r);
    }
    const xr = TX + sx * 5.2;
    for (let z = -512; z <= -489; z += 2.3) cylY(B.iron, xr, z, 0.05, 0, 1.0, 6, 0.045, true);
    for (const y of [0.55, 0.95]) { const p0 = [xr, y, -512], p1 = [xr, y, -489.3]; B.iron.q([p0[0] - 0.02, y, p0[2]], [p1[0] - 0.02, y, p1[2]], [p1[0] - 0.02, y + 0.04, p1[2]], [p0[0] - 0.02, y + 0.04, p0[2]], 1, 1); }
  }
  // Spitzer Court gate piers with lanterns at the north entrance (photo Cary_Quad_and_Spitzer_Court)
  for (const sx of [-1, 1]) {
    const x = TX + sx * 4.6, z = -617.5;
    prism(B.stone, boxRing(x - 0.55, z - 0.55, x + 0.55, z + 0.55), 0, 2.3, KS);
    prism(B.stone, boxRing(x - 0.65, z - 0.65, x + 0.65, z + 0.65), 2.3, 2.5, KS);
    for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { cylY(B.stone, x + dx, z + dz, 0.13, 2.5, 2.9, 6, 0.1); cylY(B.stone, x + dx, z + dz, 0.11, 2.9, 3.05, 6, 0.01); }
    prism(B.brick, boxRing(x - 0.3, z - 0.56, x + 0.3, z - 0.55), 0.35, 1.5, KB);
    fq(B.plaque, face([x - 0.45, z + sx * 0 - 0.56], [x + 0.45, z - 0.56], [x, z]), 0, 0.9, 1.55, 2.1, 0.005, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    prism(B.iron, boxRing(x - 0.28, z - 0.28, x + 0.28, z + 0.28), 2.5, 2.6, 1);
    prism(B.lamp, boxRing(x - 0.22, z - 0.22, x + 0.22, z + 0.22), 2.6, 3.2, 1);
    prism(B.iron, boxRing(x - 0.3, z - 0.3, x + 0.3, z + 0.3), 3.2, 3.32, 1); cylY(B.iron, x, z, 0.22, 3.32, 3.55, 6, 0.04);
    solids.push(boxRing(x - 0.6, z - 0.6, x + 0.6, z + 0.6));
  }
  // lamp posts along the central walk and the forecourt
  for (const [x, z] of [[TX - 3.8, -600], [TX + 3.8, -580], [TX - 3.8, -560], [TX + 3.8, -545], [TX - 6, -515], [TX + 6, -515], [TX - 4.2, -492], [TX + 4.2, -492]]) {
    cylY(B.iron, x, z, 0.09, 0, 3.6, 6, 0.06); prism(B.lamp, boxRing(x - 0.17, z - 0.17, x + 0.17, z + 0.17), 3.6, 4.1, 1); cylY(B.iron, x, z, 0.24, 4.1, 4.3, 6, 0.03);
  }

  // ---------- trees: the avenue along the central walk and the north lawns, scattered court and forecourt trees ----------
  const R = rng(41), tp = [];
  for (let z = -628; z <= -545; z += 9.5) { if (z > -611 && z < -598) continue; for (const sx of [-1, 1]) tp.push([TX + sx * (z < -600 ? 7.5 : 6.6), z + (R() - 0.5) * 1.5]); }
  for (let x = -398; x < -262; x += 11) if (Math.abs(x - TX) > 12) tp.push([x + (R() - 0.5) * 3, -621 + (R() - 0.5) * 3]);
  const inLawn = (x, z, sx) => { const xc = TX + sx * 49.5, dz = Math.abs(z + 566.4); if (dz > 21.5) return false; if ((x - TX) * sx > 9 && (xc - x) * sx >= 0) return true; return Math.hypot(x - xc, z + 566.4) < 21.5; };
  for (const sx of [-1, 1]) for (let i = 0; i < 14; i++) { const x = TX + sx * (10 + R() * 64), z = -588 + R() * 44; if (inLawn(x, z, sx) && Math.abs(Math.hypot(x - (TX + sx * 49.5), z + 566.4) - 25.4) > 2.5) tp.push([x, z]); }
  for (const [x, z] of [[-352, -495], [-308, -496], [-347, -512], [-313, -511]]) tp.push([x, z]);
  const trees = buildWalkTrees({ trees: tp.map(([x, z]) => ({ x, z })) });
  const pump = new Mesh(new SphereGeometry(0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false; pump.onBeforeRender = (r, s, camera) => trees.update(camera);
  for (const [x, z] of tp) solids.push(boxRing(x - 0.45, z - 0.45, x + 0.45, z + 0.45));

  let tris = 0; for (const b of Object.values(B)) if (b.tris) { near.add(b.mesh()); tris += b.tris; }
  let gtris = 0; for (const b of Object.values(BG)) if (b.tris) { const m = b.mesh(); m.castShadow = false; base.add(m); gtris += b.tris; }

  // ---------- far LOD: wing boxes with a window-grid texture, gable roofs, tower prisms ----------
  const FM = { wall: std({ map: farWallTex({ brick: '#b8684f', stone: '#ece6d8' }), roughness: 1 }), roof: std({ color: 0x6f625a, roughness: 0.9 }), stone: std({ color: 0xd9d0bd, roughness: 0.9 }), brick: std({ color: 0xb8684f, roughness: 1 }) };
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

  const group = new Group(); group.name = 'cary-quad'; group.add(base, near, far, trees, pump);
  lodSwitch(group, near, far, LC, 320);
  for (const wg of WINGS) solids.push(wg.b.poly);
  for (const cz of [TN, TS]) for (const cx of [TX - 4.9, TX + 4.9]) solids.push(tur(cx, cz));
  solids.push(boxRing(TX - 14.7, -533.9, TX + 14.7, -520.3));
  void inPoly; void fledge;
  return { id: 'cary-quad', group, solids, update() {}, stats: { tris: tris + gtris, groundTris: gtris, farTris: farTris + gtris, drawsNear: drawCount(near) + drawCount(base), drawsFar: drawCount(far) + drawCount(base), trees: tp.length, centre: LC } };
}
