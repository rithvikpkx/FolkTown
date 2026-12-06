// Mechanical Engineering, Purdue (OSM way/158307862): the 1930 building plus the Gatewood Wing (2011), generated in code.
// build(G, zone) -> { id, group, solids, clear, update, stats, view }.
// Frames: st (s along U = NW, t along V = NE; lib/alt-academic-eng-phys-kit.js) for the 1930 ranges, which sit on the Stadium-Mall
// grid; the Gatewood wing's long south front (to the WALC walk) is ~10 deg off world x, so it gets its own frame GF (g along the
// south front, h north; lib/alt-academic-eng-me-kit.js).
// Masses (OSM ring + LiDAR + Esri ortho, see docs/alt/academic-eng/me.md):
//  - OLD: the 1930 NW range on the Engineering Mall, s 30.8..46.8, t 120.2..191 (71 x 16 m): 4 storeys, red-brown brick,
//    limestone water table, stringcourse and frieze, a limestone round-arch entry with the incised name and a medallion,
//    25 bays, red clay tile hip roof (eave 16) to a flat dark top at 19.5 with round ventilators (postcard 77514, Esri).
//  - Gatewood: NW wing (on the s = 44.4 line, the 2-storey limestone arch entry and the 2011 stone, Alh225 2024 photo),
//    west block, and the big hip-ring block on the WALC walk; brick with limestone bands, tall dark windows (floors 2-3 in
//    recessed panels), dark metal cornice at 15.6-16.4, terracotta hips round white flat wells (ridge ~20).
//  - MID: the 3-storey connector/east entrance block (flat at 13 m) with the Hollander atrium skylight.
//  - Shops: gable range (eave 12, ridge 15) and the NE flat block (8 m, monitor to 10.6) with the service alley between.
// Excluded: the American Railway Building (separate) and the Engineering Fountain plaza (own module).
// Walk-in: the Hollander atrium behind the MID block's SE door (lib/alt-academic-eng-int-me.js, team alt/academic-eng, a
// minimal edit to this module): the MID solid is cut by meNotch(); a veil (me-veil: the SE door, its ground-floor glass,
// the opaque skylight gable and a roof patch over the shaft) hides while the interior is shown.
import { Group, Shape, Path, ShapeGeometry } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, std, tex, rng, fillPoly } from './lib/common.js';
import { canvasTex, makeFace, fq, fRevS, fBox, xBox, tube, vCyl, lodPump, sumTris } from './lib/g7-extras-kit.js';
import {
  W, WR, ST, stFace, stBox, stFill, holey, reveals, atlasQ, texQ, sweep, modillions,
  winAtlas, doorTex, namePanelTex, copperTex, farTex, mulchTex, membraneTex,
  lantern, bollard, bench, bin, bikeRack, shrubs,
} from './lib/alt-academic-eng-phys-kit.js';
import { polyHip, polyCaps, gableRoof, frame } from './lib/alt-academic-eng-me-kit.js';
import { meInterior, meNotch } from './lib/alt-academic-eng-int-me.js';

const ID = 'me', FAR = 250;
const GF = frame([42.7, -74.9], [0.98491, 0.17304]);
const rect = (s0, s1, t0, t1) => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
// ---- footprints (st unless noted; world rings end in W)
const OLD = rect(30.8, 46.8, 120.2, 191), OLDW = WR(OLD);
const GNW = rect(33, 44.4, 91.7, 117.4), GNWW = WR(GNW);
const GWBW = [[42.4, -92.7], [42.7, -74.9], GF.P(16, 0), GF.P(16, 22)]; // west block (world)
const GBBW = GF.rect(16, 46.81, 0, 22); // big hip-ring block (world)
const MIDW = [GF.P(46.85, 4.37), [94.1, -70.4], [94.7, -74.7], [99.4, -73.9], [103.8, -73.2], [104.2, -76.8], [114.5, -85.1], [115.5, -83.8], [119.3, -86.9], [126.9, -77.6], W(-21, 150.3), W(30.8, 150.3), W(30.8, 120.2), W(33, 117.4), GF.P(16, 22), GF.P(46.81, 22)];
const GAB = rect(-21, 30.8, 150.3, 168.8);
const FLT = rect(-20.7, 30.8, 174.8, 189.4);
const LNK = rect(26.5, 30.8, 168.8, 174.8);
const LOWB = [[-21, 150.3], [-24.3, 150.3], [-24.4, 155.4], [-27.3, 154.9], [-30.9, 161.3], [-21, 168]];
const C = W(10, 140);
// ---- heights
const OEAVE = 16, GEAVE = 16.4, MIDH = 13, GABE = 12, GABR = 15, FLTH = 8;
const OLDROWS = [[0.55, 2.85, 1, false], [4.3, 7.2, 0, true], [8.0, 10.9, 0, true], [12.1, 14.4, 1, true]];

export async function build(G, zone) {
  const R = rng(1930);
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const brickMap = tex('walk/walc/brick-hifi.jpg'), brickN = tex('walk/walc/brick-n.jpg', { srgb: false });
  const tileMap = tex('walk/walc/roof-tile.jpg'), tileN = tex('walk/walc/roof-tile-n.jpg', { srgb: false });
  const stoneTex = (txt, wm, hm, size) => namePanelTex(txt, wm, hm, { med: false, size });
  const M = {
    brick: std({ map: brickMap, normalMap: brickN, color: 0xa8705e, roughness: 0.92 }), // 1930: darker red-brown
    gbrick: std({ map: brickMap, normalMap: brickN, color: 0xb87a64, roughness: 0.92 }), // Gatewood: brighter red
    sbrick: std({ map: brickMap, normalMap: brickN, color: 0x9c6c5c, roughness: 0.94 }), // shops
    lime: std({ map: tex('walk/walc/limestone-hifi.jpg'), color: 0xdcd3be, roughness: 0.85 }),
    tile: std({ map: tileMap, normalMap: tileN, normalScale: { x: 1.3, y: 1.3 }, color: 0xf0ae94, roughness: 0.8 }),
    gtile: std({ map: tileMap, normalMap: tileN, normalScale: { x: 1.2, y: 1.2 }, color: 0xe0a184, roughness: 0.78 }),
    cap: std({ map: tileMap, color: 0xc89078, roughness: 0.8 }),
    seam: std({ color: 0x6e4a3c, roughness: 0.7, metalness: 0.2 }), // shop gable roof (brown metal / old tile in the ortho)
    memb: std({ map: membraneTex(), color: 0x8a8884, roughness: 0.95 }),
    white: std({ map: membraneTex(), color: 0xe4e2dc, roughness: 0.9 }),
    win: std({ map: winAtlas('#2a2420'), roughness: 0.08, metalness: 0.25, envMapIntensity: 1.4 }),
    gwin: std({ map: winAtlas('#2b2016', 17), color: 0x868c94, roughness: 0.08, metalness: 0.2, envMapIntensity: 1.0 }),
    door: std({ map: doorTex('#202224'), roughness: 0.2, metalness: 0.4 }),
    name: std({ map: stoneTex('MECHANICAL ENGINEERING', 2.6, 0.62, 0.17), roughness: 0.85, ...POFF }),
    yr: std({ map: stoneTex('2011', 0.9, 0.6, 0.3), roughness: 0.85, ...POFF }),
    copper: std({ map: copperTex('#5a4636'), roughness: 0.6, metalness: 0.35 }),
    metal: std({ color: 0xa3a6a8, roughness: 0.5, metalness: 0.5 }),
    dark: std({ color: 0x1c1d1f, roughness: 0.5, metalness: 0.45 }),
    cornice: std({ color: 0x2b2c2e, roughness: 0.45, metalness: 0.5 }),
    lampG: std({ color: 0xfff6e0, emissive: 0xfff0c8, emissiveIntensity: 0.5, roughness: 0.2 }),
    sky: std({ color: 0x9fb8c4, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.8 }),
    conc: std({ map: tex('walk/concrete-albedo.jpg'), roughness: 0.95, ...POFF }),
    pav: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xd09a86, roughness: 0.9, ...POFF }),
    lawn: std({ map: tex('walk/grass-albedo.jpg'), color: 0xb8cc98, roughness: 1 }),
    mulch: std({ map: mulchTex(), roughness: 1, ...POFF }),
    shrub: std({ color: 0x3f5a2a, roughness: 0.9 }),
    shrub2: std({ color: 0x55682e, roughness: 0.9 }),
    yew: std({ color: 0x2c4022, roughness: 0.9 }),
    hosta: std({ color: 0x7e9a4a, roughness: 0.85 }),
    red: std({ color: 0x8a2a22, roughness: 0.5, metalness: 0.3 }),
    blue: std({ color: 0x2a3e66, roughness: 0.5, metalness: 0.3 }),
    green: std({ color: 0x2f6a4a, roughness: 0.5, metalness: 0.2 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  // veil (hidden while the walk-in atrium is shown): SE door + ground glass, skylight gable + ribs, roof patch over the shaft
  const VB = { door: new Buf(M.door), gwin: new Buf(M.gwin), sky: new Buf(M.sky), cornice: new Buf(M.cornice), white: new Buf(M.white) };
  const KB = [1 / 2.4384, 1 / 2.4384, 0], KL = 1 / 1.6;
  const wf = (a, b, ring) => makeFace(a, b, ring); // world face, normal out of ring

  // ---------------------------------------------------------------- shared facade parts
  const band = (buf, f, a, b, o0, o1, y0, y1, cuts = [], k = KL) => {
    let x = a; for (const [c0, c1] of [...cuts].sort((p, q) => p[0] - q[0])) { if (c0 > x) fBox(buf, f, x, c0, o0, o1, y0, y1, k); x = Math.max(x, c1); }
    if (b > x) fBox(buf, f, x, b, o0, o1, y0, y1, k);
  };
  // glazed window in a hole: wall-material reveals, atlas glass, optional limestone sill
  const glaze = (f, h, { dep = 0.16, rev = B.brick, wm = B.win, sill = true, o = 0 } = {}) => {
    reveals(rev, f, h[0], h[1], h[2], h[3], dep, o, KB[0]);
    atlasQ(wm, f, h[0], h[1], h[2], h[3], o - dep, R() * 4 | 0, h[4] ?? 0, 4, 2);
    if (sill) fBox(B.lime, f, h[0] - 0.08, h[2] + 0.08, o - dep * 0.5, o + 0.08, h[1] - 0.13, h[1] + 0.005, KL);
  };
  // half-ring arch pieces in a face plane: annulus (front), intrados soffit, spandrel fill (above the arc to ytop within c+-r)
  const arc = (c, yc, r, n) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI - (i / n) * Math.PI; return [c + Math.cos(a) * r, yc + Math.sin(a) * r]; });
  const archRing = (buf, f, c, yc, r0, r1, o, n = 12) => { const A = arc(c, yc, r0, n), Bq = arc(c, yc, r1, n); for (let i = 0; i < n; i++) buf.q(f.P(A[i][0], A[i][1], o), f.P(Bq[i][0], Bq[i][1], o), f.P(Bq[i + 1][0], Bq[i + 1][1], o), f.P(A[i + 1][0], A[i + 1][1], o), KL, KL); };
  const archSoffit = (buf, f, c, yc, r, o0, o1, n = 12) => { const A = arc(c, yc, r, n); for (let i = 0; i < n; i++) buf.q(f.P(A[i][0], A[i][1], o0), f.P(A[i + 1][0], A[i + 1][1], o0), f.P(A[i + 1][0], A[i + 1][1], o1), f.P(A[i][0], A[i][1], o1), KL, KL); };
  const archFill = (buf, f, c, yc, r, ytop, o, k, n = 12) => { const A = arc(c, yc, r, n); for (let i = 0; i < n; i++) { const [p, q] = [A[i], A[i + 1]]; buf.q(f.P(p[0], p[1], o), f.P(p[0], ytop, o), f.P(q[0], ytop, o), f.P(q[0], q[1], o), 1, 1, [[p[0] * k, p[1] * k], [p[0] * k, ytop * k], [q[0] * k, ytop * k], [q[0] * k, q[1] * k]]); } };
  const fanGlass = (buf, f, c, yc, r, o, n = 12) => { const A = arc(c, yc, r, n); for (let i = 0; i < n; i++) buf.tri(f.P(c, yc, o), f.P(A[i + 1][0], A[i + 1][1], o), f.P(A[i][0], A[i][1], o), [0.5, 0.75], [0.5 + (A[i + 1][0] - c) / (2 * r), 0.75 + ((A[i + 1][1] - yc) / r) * 0.25], [0.5 + (A[i][0] - c) / (2 * r), 0.75 + ((A[i][1] - yc) / r) * 0.25]); };

  // ---------------------------------------------------------------- 1930 facade
  // f: face; nb bays over [a, b]; y0: wall starts here (over lower roofs); entry: bay index of the limestone arch entry; pav: pier bays
  const oldFace = (f, nb, { a = 0, b = f.L, y0 = 0, entry = -1, piers = [], top = 15.2 } = {}) => {
    const bw = (b - a) / nb, cs = Array.from({ length: nb }, (_, i) => a + (i + 0.5) * bw), ec = entry >= 0 ? cs[entry] : null, ww = Math.min(1.55, bw - 0.9);
    const holes = [];
    for (const c of cs) for (const r of OLDROWS) {
      if (r[0] < y0 + 0.3 || r[1] > top - 0.2) continue;
      if (c === ec && r[1] < 11) continue;
      holes.push([c - ww / 2, r[0], c + ww / 2, r[1], r[2], r[3]]);
    }
    const EH = 1.3, ER = 1.75, ESP = 5.2; // entry opening half-width, surround outer radius, springing
    if (ec !== null) holes.push([ec - ER, 0, ec + ER, ESP + ER, -1]);
    holey(B.brick, f, a, b, y0, top, holes, KB);
    for (const h of holes) if (h[4] >= 0) glaze(f, h, { sill: h[5] });
    if (y0 < 3.2) band(B.lime, f, a - 0.07, b + 0.07, -0.03, 0.09, 3.2, 3.6, ec !== null ? [[ec - ER, ec + ER]] : []);
    if (y0 < 11.4) band(B.lime, f, a - 0.06, b + 0.06, -0.03, 0.07, 11.4, 11.7);
    band(B.lime, f, a - 0.06, b + 0.06, -0.03, 0.06, 14.9, top);
    if (y0 < 0.2) band(B.lime, f, a - 0.04, b + 0.04, -0.02, 0.05, -0.3, 0.32); // grade course
    // brick pilaster strips (pavilion edges)
    for (const p of piers) { const s = a + p * bw; fBox(B.brick, f, s - 0.32, s + 0.32, 0, 0.16, Math.max(y0, 3.6), 14.9, KB[0]); }
    if (ec !== null) {
      const o = -0.38;
      // limestone jambs + arch ring, proud of the wall; brick spandrels; recessed door wall with name lintel and fanlight
      fBox(B.lime, f, ec - ER, ec - EH, -0.02, 0.14, 0, ESP, KL); fBox(B.lime, f, ec + EH, ec + ER, -0.02, 0.14, 0, ESP, KL);
      archRing(B.lime, f, ec, ESP, EH, ER, 0.14);
      archSoffit(B.lime, f, ec, ESP, ER, -0.02, 0.14);
      fRevS(B.lime, f, ec - ER, 0, ESP, -0.02, 0.14, KL); fRevS(B.lime, f, ec + ER, 0, ESP, -0.02, 0.14, KL);
      archFill(B.brick, f, ec, ESP, ER, ESP + ER, 0, KB[0]);
      fBox(B.lime, f, ec - 0.32, ec + 0.32, -0.02, 0.24, ESP + EH - 0.15, ESP + ER + 0.12, KL); // keystone
      reveals(B.lime, f, ec - EH, 0, ec + EH, ESP, 0.52, 0.14, KL); archSoffit(B.lime, f, ec, ESP, EH, 0.14, o);
      texQ(B.door, f, ec - 1.0, 0.25, ec + 1.0, 3.0, o);
      fq(B.lime, f, ec - EH, 0.25, ec - 1.0, 3.0, o, KL, KL); fq(B.lime, f, ec + 1.0, 0.25, ec + EH, 3.0, o, KL, KL);
      texQ(B.name, f, ec - EH, 3.0, ec + EH, 3.62, o, true);
      atlasQ(B.win, f, ec - EH, 3.62, ec + EH, ESP, o - 0.02, 1, 1, 4, 2);
      fanGlass(B.win, f, ec, ESP, EH, o - 0.02);
      for (let k = 1; k < 4; k++) { const a0 = Math.PI - (k / 4) * Math.PI; tube(B.dark, f.P(ec, ESP, o + 0.03), f.P(ec + Math.cos(a0) * EH, ESP + Math.sin(a0) * EH, o + 0.03), 0.025, 4); }
      fBox(B.lime, f, ec - EH, ec + EH, o, o + 0.1, ESP - 0.06, ESP + 0.06, KL);
      // medallion at floor 3 (postcard), flanking slit windows at floors 2-3
      for (let i = 0; i < 12; i++) { const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2, y = 9.45; B.lime.tri(f.P(ec, y, 0.16), f.P(ec + Math.cos(a0) * 0.8, y + Math.sin(a0) * 0.8, 0.06), f.P(ec + Math.cos(a1) * 0.8, y + Math.sin(a1) * 0.8, 0.06), [0.5, 0.5], [0, 0], [1, 0]); }
      vCylFace(B.lime, f, ec, 9.45, 0.82, 0, 0.06);
      // steps + cheek walls
      for (let k = 0; k < 3; k++) fBox(B.lime, f, ec - 2.3 + k * 0.1, ec + 2.3 - k * 0.1, 0, 1.6 - k * 0.45, -0.3, 0.18 * (k + 1) - 0.3 + 0.3, KL);
      fBox(B.lime, f, ec - 2.6, ec - 2.25, 0, 1.7, -0.3, 0.9, KL); fBox(B.lime, f, ec + 2.25, ec + 2.6, 0, 1.7, -0.3, 0.9, KL);
    }
    return cs;
  };
  // flat roof over a world ring with world-ring holes (fillPoly with Shape holes), faces up
  function fillHoles(buf, ring, holes, y, s = 0.25) {
    const sh = new Shape(ring.map(([x, z]) => ({ x, y: -z })));
    for (const h of holes) sh.holes.push(new Path(h.map(([x, z]) => ({ x, y: -z }))));
    const g = new ShapeGeometry(sh), p = g.attributes.position, ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) {
      const v = [0, 1, 2].map((k) => [p.getX(ix[i + k]), y, -p.getY(ix[i + k])]);
      const e1 = [v[1][0] - v[0][0], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][2] - v[0][2]], up = e1[1] * e2[0] - e1[0] * e2[1] > 0;
      const [a, b, c] = up ? v : [v[0], v[2], v[1]];
      buf.tri(a, b, c, [a[0] * s, a[2] * s], [b[0] * s, b[2] * s], [c[0] * s, c[2] * s]);
    }
    g.dispose();
  }
  // disc rim (short cylinder band) lying in a face plane
  function vCylFace(buf, f, c, y, r, o0, o1, n = 12) { for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2; buf.q(f.P(c + Math.cos(a0) * r, y + Math.sin(a0) * r, o0), f.P(c + Math.cos(a1) * r, y + Math.sin(a1) * r, o0), f.P(c + Math.cos(a1) * r, y + Math.sin(a1) * r, o1), f.P(c + Math.cos(a0) * r, y + Math.sin(a0) * r, o1), KL, KL); } }

  // ---------------------------------------------------------------- Gatewood facade (2011)
  // rows: ground windows 0.75-3.7, limestone band 4.1-4.5, floors 2-3 in a recessed brick panel (5.2-7.9 / 8.9-11.6),
  // limestone sill band 12.1-12.35, top windows 12.6-14.9, dark metal cornice 15.6-16.4 (top = 13: 3-storey version for MID)
  const gwFace = (f, cs, { a = 0, b = f.L, y0 = 0, top = GEAVE, arch = null, doors = [], stone = null, ww = 1.55, gv = null } = {}) => {
    const brk = B.gbrick, wtop = top - 0.8, holes = [], panels = [];
    const ok = (c, hw) => c - hw > a + 0.25 && c + hw < b - 0.25 && (arch === null || Math.abs(c - arch) > 2.2 + hw + 0.25);
    for (const c of cs) {
      if (!ok(c, ww / 2)) continue;
      if (y0 < 0.5) { if (doors.includes(c)) holes.push([c - 1.0, 0, c + 1.0, 3.7, -2]); else holes.push([c - ww / 2, 0.75, c + ww / 2, 3.7, 0, true]); }
      if (y0 < 5.0) panels.push(c);
      if (top > 15 && y0 < 12.5) holes.push([c - ww / 2 + 0.1, 12.6, c + ww / 2 - 0.1, 14.9, 1, false]);
    }
    const PH = 0.98;
    for (const c of panels) holes.push([c - PH, 5.05, c + PH, 11.75, -1]);
    if (arch !== null && y0 < 0.5) holes.push([arch - 2.2, 0, arch + 2.2, 8.4, -3]);
    holey(brk, f, a, b, y0, wtop, holes, KB);
    for (const h of holes) if (h[4] >= 0) glaze(f, h, { rev: brk, wm: gv && h[3] < 4 ? gv.gwin : B.gwin, sill: h[5], dep: 0.2 });
    for (const h of holes) if (h[4] === -2) { texQ(gv ? gv.door : B.door, f, h[0], 0, h[2], 3.2, -0.25); fq(gv ? gv.gwin : B.gwin, f, h[0], 3.2, h[2], 3.7, -0.25, 1, 1); reveals(B.lime, f, h[0], 0, h[2], 3.7, 0.25, 0, KL); }
    for (const c of panels) {
      reveals(brk, f, c - PH, 5.05, c + PH, 11.75, 0.12, 0, KB[0]);
      const inner = [[c - 0.8, 5.2, c + 0.8, 7.9, 0, true], [c - 0.8, 8.9, c + 0.8, 11.6, 0, false]];
      holey(brk, f, c - PH, c + PH, 5.05, 11.75, inner, KB, -0.12);
      for (const h of inner) glaze(f, h, { rev: brk, wm: B.gwin, sill: h[5], dep: 0.14, o: -0.12 });
      fBox(B.lime, f, c - 0.8, c + 0.8, -0.13, -0.08, 8.25, 8.4, KL); // soldier-course stand-in: thin stone line in the spandrel
    }
    if (y0 < 0.5) band(B.lime, f, a - 0.05, b + 0.05, -0.03, 0.06, -0.3, 0.75, holes.filter((h) => h[4] <= -2).map((h) => [h[0], h[2]]));
    if (y0 < 4.1) band(B.lime, f, a - 0.06, b + 0.06, -0.03, 0.1, 4.1, 4.5, arch !== null ? [[arch - 2.2, arch + 2.2]] : []);
    if (top > 15 && y0 < 12.1) band(B.lime, f, a - 0.06, b + 0.06, -0.03, 0.08, 12.1, 12.35);
    if (top < 15 && y0 < 11.9) band(B.lime, f, a - 0.06, b + 0.06, -0.03, 0.08, 11.9, 12.15);
    if (arch !== null && y0 < 0.5) gwArch(f, arch, brk);
    if (stone !== null) { fBox(B.lime, f, stone - 0.5, stone + 0.5, -0.02, 0.04, 1.0, 1.7, KL); texQ(B.yr, f, stone - 0.45, 1.05, stone + 0.45, 1.65, 0.045); }
  };
  // 2-storey limestone arch entry (Alh225): piers, transom lintel, round arch ring, recessed brick tympanum, glazed doors
  const gwArch = (f, c, brk) => {
    const IH = 1.6, OH = 2.2, SP = 6.2, o = -0.55;
    fBox(B.lime, f, c - OH, c - IH, -0.02, 0.32, 0, SP, KL); fBox(B.lime, f, c + IH, c + OH, -0.02, 0.32, 0, SP, KL);
    fBox(B.lime, f, c - OH - 0.06, c - IH + 0.06, -0.02, 0.38, SP - 0.35, SP, KL); fBox(B.lime, f, c + IH - 0.06, c + OH + 0.06, -0.02, 0.38, SP - 0.35, SP, KL); // imposts
    archRing(B.lime, f, c, SP, IH, OH, 0.32); archSoffit(B.lime, f, c, SP, OH, -0.02, 0.32);
    archFill(brk, f, c, SP, OH, 8.4, 0, KB[0]);
    reveals(B.lime, f, c - IH, 0, c + IH, SP, 0.87, 0.32, KL); archSoffit(B.lime, f, c, SP, IH, 0.32, o);
    texQ(B.door, f, c - 1.0, 0, c + 1.0, 3.4, o); fq(B.gwin, f, c - IH, 0, c - 1.0, 3.4, o, 1, 1); fq(B.gwin, f, c + 1.0, 0, c + IH, 3.4, o, 1, 1);
    fq(B.gwin, f, c - IH, 3.4, c + IH, 4.4, o, 1, 1);
    fBox(B.lime, f, c - IH, c + IH, o, 0.32, 4.4, 4.85, KL); // transom lintel
    fq(brk, f, c - IH, 4.85, c + IH, SP, o, KB[0], KB[1]); archFill(brk, f, c, SP, 0.001, SP, o, KB[0]);
    { const A = arc(c, SP, IH, 12); for (let i = 0; i < 12; i++) brk.tri(f.P(c, SP, o), f.P(A[i + 1][0], A[i + 1][1], o), f.P(A[i][0], A[i][1], o), [c * KB[0], SP * KB[0]], [A[i + 1][0] * KB[0], A[i + 1][1] * KB[0]], [A[i][0] * KB[0], A[i][1] * KB[0]]); }
    atlasQ(B.gwin, f, c - 0.6, 5.0, c + 0.6, 6.6, o + 0.02, 0, 1, 4, 2); reveals(B.lime, f, c - 0.6, 5.0, c + 0.6, 6.6, 0.02, o + 0.04, KL);
    fBox(B.lime, f, c - 2.5, c + 2.5, 0, 1.0, -0.3, 0.02, KL); // threshold slab
  };

  // ---------------------------------------------------------------- shops facade: big steel sash windows, brick piers, stone coping
  const shopFace = (f, { a = 0, b = f.L, y0 = 0, top = GABE, rows = [[1.0, 4.8], [6.2, 10.4]], sp = 4.2, ww = 2.6 } = {}) => {
    const nb = Math.max(1, Math.round((b - a) / sp)), bw = (b - a) / nb, holes = [];
    for (let i = 0; i < nb; i++) { const c = a + (i + 0.5) * bw; for (const [r0, r1] of rows) if (r0 >= y0 + 0.3 && r1 <= top - 0.3) holes.push([c - ww / 2, r0, c + ww / 2, r1]); }
    holey(B.sbrick, f, a, b, y0, top, holes, KB);
    for (const h of holes) { reveals(B.sbrick, f, h[0], h[1], h[2], h[3], 0.2, 0, KB[0]); const n = 2, w = (h[2] - h[0]) / n; for (let i = 0; i < n; i++) atlasQ(B.win, f, h[0] + i * w, h[1], h[0] + (i + 1) * w, h[3], -0.2, R() * 4 | 0, 0, 4, 2); fBox(B.lime, f, h[0] - 0.08, h[2] + 0.08, -0.1, 0.07, h[1] - 0.14, h[1], KL); }
    fBox(B.lime, f, a - 0.05, b + 0.05, -0.05, 0.08, top, top + 0.3, KL);
    if (y0 < 0.3) band(B.lime, f, a - 0.04, b + 0.04, -0.02, 0.05, -0.3, 0.45);
  };

  // ================================================================ OLD (1930 NW range)
  const of = (a, b) => stFace(a, b, OLD);
  const fNW = of([46.8, 120.2], [46.8, 191]);
  oldFace(fNW, 25, { entry: 12, piers: [0, 3, 22, 25] });
  oldFace(of([46.8, 191], [30.8, 191]), 6, { piers: [0, 6] }); // NE end on the BHEE lane
  { const f = of([30.8, 120.2], [46.8, 120.2]); oldFace(f, 2, { a: 10.8, b: 16, piers: [2] }); oldFace(f, 4, { a: 0, b: 10.8, y0: MIDH }); }
  { // SE (court) face: over MID (13), gable (12), alley (0), flat block (8)
    const f = of([30.8, 191], [30.8, 120.2]); // runs from t=191 to t=120.2
    oldFace(f, 6, { a: 0, b: 16.2, y0: FLTH }); oldFace(f, 2, { a: 16.2, b: 22.2 }); oldFace(f, 7, { a: 22.2, b: 40.7, y0: GABE }); oldFace(f, 11, { a: 40.7, b: 70.8, y0: MIDH });
  }
  sweep(B.lime, OLDW, [[0, 15.2], [0.08, 15.2], [0.08, 15.4], [0.22, 15.52], [0.5, 15.62], [0.5, 15.92], [0.58, 15.98]], KL, KL);
  modillions(B.lime, OLDW, 0.9, 0.14, 0.08, 0.46, 15.4, 15.62);
  const roofsOld = [polyHip(B.tile, B.memb, OLDW, { eave: OEAVE, ov: 0.65, pitch: 28, topY: 19.2 })];
  polyCaps(B.cap, roofsOld, 0.13);
  // round ventilators on the flat top (Esri: copper-red domes) + a brick stack
  for (const t of [128, 137, 146, 165, 174, 183]) { const p = W(38.8 + (t % 2) * 0.6, t); vCyl(B.copper, p[0], p[1], 0.75, 19.2, 20.0, 12); vCyl(B.copper, p[0], p[1], 0.85, 20.0, 20.15, 12, undefined, 0.3); }
  stBox(B.brick, 36.5, 38.5, 154, 157, 19.4, 21.6, KB[0]); stBox(B.lime, 36.4, 38.6, 153.9, 157.1, 21.6, 21.8, KL);

  // ================================================================ Gatewood
  // NW wing (st): the arch-entry face on s = 44.4
  const fGNW = stFace([44.4, 91.7], [44.4, 117.4], GNW);
  { const cs = [0.9, 7.3, 9.9, 12.5, 15.1, 17.7, 20.3, 22.9]; gwFace(fGNW, cs, { arch: 4.2, stone: 1.6 }); }
  { const f = stFace([44.4, 117.4], [33, 117.4], GNW); gwFace(f, [1.4], { a: 0, b: 2.8 }); gwFace(f, [5, 8.5], { a: 2.8, b: 11.4, y0: MIDH }); }
  { const f = stFace([33, 117.4], [33, 91.7], GNW); gwFace(f, [2, 5, 8], { a: 0, b: 9.8, y0: MIDH }); }
  // west block (world): west face + its share of the south front
  const fW = wf(GWBW[0], GWBW[1], GWBW), fS0 = wf(GWBW[1], GWBW[2], GWBW);
  gwFace(fW, [1.6, 4.6, 7.6, 10.6, 13.6, 16.4], { doors: [] });
  gwFace(fS0, [2.0, 5.0, 8.0, 11.0, 14.0], { stone: null });
  // big block (world): the long south front to the WALC walk, east return, north side over MID
  const fS1 = wf(GBBW[0], GBBW[1], GBBW), fE1 = wf(GBBW[1], GBBW[2], GBBW), fN1 = wf(GBBW[2], GBBW[3], GBBW);
  { const n = 10, bw = fS1.L / n, cs = Array.from({ length: n }, (_, i) => (i + 0.5) * bw); gwFace(fS1, cs, { doors: [cs[7]] }); }
  gwFace(fE1, [2.2], { a: 0, b: 4.4 }); gwFace(fE1, [6.5, 9.5, 12.5, 15.5, 18.5], { a: 4.4, b: 22, y0: MIDH });
  gwFace(fN1, [3, 6, 9, 12, 15, 18, 21, 24, 27], { y0: MIDH });
  for (const ring of [GNWW, GWBW, GBBW]) sweep(B.cornice, ring, [[0, 15.6], [0.1, 15.6], [0.1, 15.75], [0.3, 15.9], [0.55, 16.02], [0.55, 16.4], [0.6, 16.42]], 0.5, 0.5);
  const roofsGw = [
    polyHip(B.gtile, B.white, GNWW, { eave: GEAVE, ov: 0.6, pitch: 40, topY: 19.8 }),
    polyHip(B.gtile, B.white, GWBW, { eave: GEAVE, ov: 0.6, pitch: 40, topY: 19.4 }),
    polyHip(B.gtile, B.white, GBBW, { eave: GEAVE, ov: 0.6, pitch: 40, topY: 20.2 }),
  ];
  polyCaps(B.cap, roofsGw, 0.12);

  // ================================================================ MID (3-storey connector + east entrance block, flat 13)
  {
    const n = MIDW.length, skipE = new Set([10, 11, 12, 13, 14, 15]);
    for (let i = 0; i < n; i++) {
      if (skipE.has(i)) continue;
      const f = wf(MIDW[i], MIDW[(i + 1) % n], MIDW);
      if (f.L < 3.2) { fq(B.gbrick, f, 0, 0, f.L, MIDH - 0.8, 0, KB[0], KB[1]); fBox(B.lime, f, -0.05, f.L + 0.05, -0.03, 0.06, 4.1, 4.5, KL); continue; }
      const nb = Math.max(1, Math.round(f.L / 3.0)), bw = f.L / nb, cs = Array.from({ length: nb }, (_, k) => (k + 0.5) * bw);
      gwFace(f, cs, { top: MIDH, doors: i === 2 ? [cs[0]] : i === 5 ? [cs[Math.floor(nb / 2)]] : [], gv: i === 5 ? VB : null });
    }
    // gable-side wall above the shop roof
    { const f = wf(MIDW[10], MIDW[11], MIDW); fq(B.gbrick, f, 0, GABE - 1, f.L, MIDH - 0.8, 0, KB[0], KB[1]); }
    sweep(B.cornice, MIDW, [[0, MIDH - 0.8], [0.1, MIDH - 0.8], [0.1, MIDH - 0.6], [0.45, MIDH - 0.35], [0.45, MIDH], [0.5, MIDH + 0.02]], 0.5, 0.5, (i) => skipE.has(i));
    // flat roof with a hole over the atrium's skylight shaft (s 11..17, t 136..146); the veil patches it
    const shaft = WR(rect(11, 17, 136, 146));
    fillHoles(B.white, MIDW, [shaft], MIDH - 0.02, 0.3); fillPoly(VB.white, shaft, MIDH - 0.02, 0.3);
    // Hollander atrium skylight: glazed gable on the flat roof + the sloped glazing along the big block's north side
    const sk = WR(rect(11, 21, 136, 146));
    for (let i = 0; i < 4; i++) { const f = makeFace(sk[i], sk[(i + 1) % 4], sk); fq(B.cornice, f, 0, MIDH, f.L, MIDH + 0.6, 0); }
    gableRoof(VB.sky, VB.sky, WR([[11, 136], [21, 136], [21, 146], [11, 146]]).map((p) => p), { eave: MIDH + 0.6, ridge: MIDH + 3.0, ov: 0.05 }, 1 / 10, 1 / 10, 1 / 10);
    for (let k = 1; k < 5; k++) { const s = 11 + k * 2, a = W(s, 136), b = W(s, 141), c = W(s, 146); tube(VB.cornice, [a[0], MIDH + 0.65, a[1]], [b[0], MIDH + 3.05, b[1]], 0.05, 4); tube(VB.cornice, [b[0], MIDH + 3.05, b[1]], [c[0], MIDH + 0.65, c[1]], 0.05, 4); }
    { const p0 = GF.P(24, 22), p1 = GF.P(45.5, 22), q0 = GF.P(24, 25.5), q1 = GF.P(45.5, 25.5); B.sky.q([q0[0], MIDH + 0.2, q0[1]], [q1[0], MIDH + 0.2, q1[1]], [p1[0], 15.2, p1[1]], [p0[0], 15.2, p0[1]], 0.1, 0.1); for (let k = 0; k <= 9; k++) { const g = 24 + (k * 21.5) / 9, a = GF.P(g, 25.5), b = GF.P(g, 22); tube(B.cornice, [a[0], MIDH + 0.25, a[1]], [b[0], 15.25, b[1]], 0.04, 4); } }
    // rooftop mechanical units
    for (const [g, h, w, d] of [[52, 14, 4, 2.6], [57, 17, 3, 3], [62, 19, 2.4, 2.4]]) { const r = GF.rect(g, g + w, h, h + d); xBox(B.metal, r, MIDH, MIDH + 1.8, 0.5); }
    stBox(B.metal, 6, 9, 128, 132, MIDH, MIDH + 2.2, 0.5); stBox(B.metal, -2, 2, 140, 143, MIDH, MIDH + 1.6, 0.5);
  }

  // ================================================================ shops: gable range, alley link, NE flat block, low block
  {
    const gf = (a, b) => stFace(a, b, GAB);
    shopFace(gf([30.8, 168.8], [-21, 168.8]), { b: 47.7 }); // alley face (stops at the link)
    const fe = gf([-21, 168.8], [-21, 150.3]); shopFace(fe, { rows: [[1.0, 4.8], [6.2, 10.4]] });
    texQ(B.door, fe, 8.2, 0, 10.6, 3.6, -0.1);
    gableRoof(B.seam, B.sbrick, WR([[30.8, 150.3], [-21, 150.3], [-21, 168.8], [30.8, 168.8]]), { eave: GABE, ridge: GABR, ov: 0.5 }, 1 / 0.45, 1 / 4, KB[0]);
    stBox(B.lime, -21.3, -20.7, 150.3, 168.8, GABE, GABE + 0.25, KL);
    // link 8 m closing the alley head
    { const f = stFace([26.5, 174.8], [26.5, 168.8], LNK); shopFace(f, { top: FLTH, rows: [[1.0, 3.2], [4.4, 6.8]], sp: 3, ww: 1.6 }); stFill(B.memb, LNK, FLTH, 0.3); }
    const ff = (a, b) => stFace(a, b, FLT);
    shopFace(ff([-20.7, 174.8], [26.5, 174.8]), { top: FLTH, rows: [[1.0, 3.2], [4.4, 6.8]], sp: 3.6, ww: 2.2 });
    const fne = ff([30.8, 189.4], [-20.7, 189.4]); shopFace(fne, { top: FLTH, rows: [[1.0, 3.2], [4.4, 6.8]], sp: 3.6, ww: 2.2 });
    const fse = ff([-20.7, 189.4], [-20.7, 174.8]); shopFace(fse, { top: FLTH, rows: [[1.0, 3.2], [4.4, 6.8]], sp: 3.6, ww: 2.2 }); texQ(B.door, fse, 6.2, 0, 8.4, 3.0, -0.1);
    stFill(B.memb, FLT, FLTH + 0.28, 0.3);
    // roof monitor (clerestory) 8.3-10.6
    const MON = rect(-15, 20, 179.6, 184.6);
    for (let i = 0; i < 4; i++) { const f = stFace(MON[i], MON[(i + 1) % 4], MON); const long = f.L > 10; const holes = long ? Array.from({ length: Math.round(f.L / 2.5) }, (_, k) => { const c = (k + 0.5) * (f.L / Math.round(f.L / 2.5)); return [c - 1.0, 8.75, c + 1.0, 10.1]; }) : []; holey(B.sbrick, f, 0, f.L, FLTH + 0.28, 10.5, holes, KB); for (const h of holes) atlasQ(B.win, f, h[0], h[1], h[2], h[3], -0.08, R() * 4 | 0, 1, 4, 2); }
    stBox(B.lime, -15.1, 20.1, 179.5, 184.7, 10.5, 10.65, KL); stFill(B.memb, MON, 10.66, 0.3);
    for (const s of [-8, 4, 14]) { const p = W(s, 177); vCyl(B.metal, p[0], p[1], 0.35, FLTH + 0.28, FLTH + 1.4, 8); }
    // low block 4 m
    for (let i = 0; i < LOWB.length; i++) { if (i === LOWB.length - 1) continue; const f = stFace(LOWB[i], LOWB[(i + 1) % LOWB.length], LOWB); const holes = f.L > 3 ? [[f.L / 2 - 0.9, 1.0, f.L / 2 + 0.9, 2.6]] : []; holey(B.sbrick, f, 0, f.L, 0, 3.9, holes, KB); for (const h of holes) glaze(f, h, { rev: B.sbrick }); fBox(B.lime, f, -0.04, f.L + 0.04, -0.05, 0.07, 3.9, 4.15, KL); }
    stFill(B.memb, LOWB, 4.1, 0.3);
    stFill(B.conc, rect(-20.7, 26.5, 168.8, 174.8), 0.03, 0.4); // alley slab
  }

  // plinth below grade so sloped ground never opens a gap under the walls
  for (const ring of [OLDW, GNWW, GWBW, GBBW, MIDW, WR(GAB), WR(FLT), WR(LOWB)]) sweep(B.brick, ring, [[0, -1.2], [0, 0]], KB[0], KB[0]);

  // ================================================================ site
  const Y = 0.03;
  // NW lawn + the walk parallel to the 1930 front, entry spurs (ortho: walk ~7 m out), foundation yews
  stFill(B.lawn, rect(44.4, 60, 88, 194), 0.008, 0.25);
  stFill(B.mulch, rect(46.8, 48.4, 120.6, 190.6), Y, 0.3); stFill(B.mulch, rect(44.4, 45.8, 98.0, 117.0), Y, 0.3);
  stFill(B.conc, rect(52.6, 55.2, 88, 194), Y, 0.4);
  stFill(B.conc, rect(46.8, 52.6, 153.2, 158.0), Y + 0.004, 0.4); // old entry apron
  stFill(B.conc, rect(44.4, 52.6, 93.6, 98.4), Y + 0.004, 0.4); // Gatewood arch apron
  shrubs([B.yew, B.shrub], R, [W(47.6, 121.5), W(47.6, 152.6)], 1.4, 1.0, 0.42, 0.7); shrubs([B.yew, B.shrub], R, [W(47.6, 158.6), W(47.6, 190)], 1.4, 1.0, 0.42, 0.7);
  shrubs([B.yew, B.hosta, B.shrub2], R, [W(45.1, 99.5), W(45.1, 116.5)], 1.2, 0.9, 0.35, 0.6);
  // Gatewood south: planting strip, then the WALC-side walk (WALC owns z > -58)
  const gS = (g0, g1, h0, h1) => GF.rect(g0, g1, h0, h1);
  fillPoly(B.lawn, gS(-1, 47, -9, 0), 0.008, 0.25);
  fillPoly(B.mulch, gS(-0.5, 46.8, -1.8, 0), Y, 0.3);
  fillPoly(B.conc, gS(-1, 47, -6.4, -3.6), Y, 0.4);
  fillPoly(B.conc, gS(GF.inv(...fS1.P(fS1.L * 0.75, 0, 0))[0] - 1.4, GF.inv(...fS1.P(fS1.L * 0.75, 0, 0))[0] + 1.4, -3.6, 0), Y + 0.004, 0.4);
  shrubs([B.yew, B.hosta, B.shrub], R, [GF.P(0.5, -0.9), GF.P(31.5, -0.9)], 1.4, 1.0, 0.35, 0.6); shrubs([B.yew, B.hosta, B.shrub], R, [GF.P(36.5, -0.9), GF.P(46, -0.9)], 1.4, 1.0, 0.35, 0.6);
  // west side walk
  { const r = [[36, -98], [42.4, -98], [42.4, -74.9], [36, -76]]; fillPoly(B.lawn, r, 0.008, 0.25); fillPoly(B.conc, [[36.4, -98], [38.8, -98], [38.8, -75.6], [36.4, -76]], Y, 0.4); fillPoly(B.mulch, [[41.0, -92.4], [42.4, -92.6], [42.6, -75.2], [41.2, -75.4]], Y, 0.3); shrubs([B.yew, B.shrub], R, [[41.7, -91.5], [41.8, -76]], 1.2, 1.0, 0.35, 0.55); }
  // east lane along the NE end + SE service apron
  stFill(B.conc, rect(-22, 46.8, 189.4, 193), Y, 0.4);
  // lamps, benches, bins, bike racks
  for (const [s, t] of [[53.9, 100], [53.9, 124], [53.9, 140], [53.9, 152.2], [53.9, 159.4], [53.9, 172], [53.9, 188], [47.2, 94]]) { const p = W(s, t); lantern(B.dark, B.lampG, p[0], p[1]); }
  for (const g of [4, 16, 28, 40]) { const p = GF.P(g, -6.9); lantern(B.dark, B.lampG, p[0], p[1]); }
  lantern(B.dark, B.lampG, 39.5, -86);
  for (const [s, t] of [[52.2, 145], [52.2, 166], [52.2, 108]]) { const p = W(s, t); bench(B.dark, p[0], p[1], Math.atan2(-0.7714101, -0.6363383)); }
  for (const g of [10, 22]) { const p = GF.P(g, -3.2); bench(B.dark, p[0], p[1], Math.atan2(0.98491, -0.17304) - Math.PI / 2); }
  for (const [s, t] of [[52.4, 152.6], [47.4, 99.2]]) { const p = W(s, t); bin(B.dark, p[0], p[1]); }
  { const p = W(47.4, 100.2); bin(B.green, p[0], p[1]); }
  const cols = [B.dark, B.red, B.blue, B.metal];
  bikeRack(B.metal, B.dark, cols, R, W(51.8, 160.5), W(51.8, 166), 6, 0.7);
  bikeRack(B.metal, B.dark, cols, R, GF.P(40, -3.0), GF.P(45, -3.0), 5, 0.6);
  bikeRack(B.metal, B.dark, cols, R, [37.6, -95], [37.6, -90], 5, 0.5);
  // trees: NW lawn row between the walk and the fountain lawn, the big tree at the Gatewood corner, south walk row
  const T = [
    ...[[58, 96, 'oak', 0.85], [58.5, 110, 'maple', 0.8], [58, 128, 'linden', 0.75], [58.5, 139, 'maple', 0.8], [58, 170, 'oak', 0.85], [58.5, 184, 'linden', 0.75]].map(([s, t, sp, sc]) => ({ p: W(s, t), sp, sc })),
    { p: W(57, 84), sp: 'oak', sc: 0.95 },
    ...[[6, 'linden'], [19, 'maple'], [33, 'locust']].map(([g, sp]) => ({ p: GF.P(g, -8.2), sp, sc: 0.62 })),
    { p: [38, -80], sp: 'maple', sc: 0.65 },
  ];
  const trees = buildWalkTrees({ trees: T.map(({ p, sp, sc }) => ({ x: p[0], z: p[1], sp, scale: sc + R() * 0.08 })) });
  trees.name = 'me_trees';

  // ================================================================ far LOD
  const LS = '#cfc4ad';
  const farOld = farTex(2.83, 15.2, '#8a4636', [[3.2, 3.6, LS], [11.4, 11.7, LS], [14.9, 15.2, LS]], [[0.64, 2.19, 0.55, 2.85], [0.64, 2.19, 4.3, 7.2], [0.64, 2.19, 8.0, 10.9], [0.64, 2.19, 12.1, 14.4]]);
  const farGw = farTex(2.9, 15.6, '#9a5240', [[0, 0.75, LS], [4.1, 4.5, LS], [12.1, 12.35, LS]], [[0.68, 2.22, 0.75, 3.7], [0.65, 2.25, 5.2, 7.9], [0.65, 2.25, 8.9, 11.6], [0.78, 2.12, 12.6, 14.9]]);
  const farShop = farTex(4.2, 12, '#7f5546', [], [[0.8, 3.4, 1.0, 4.8], [0.8, 3.4, 6.2, 10.4]]);
  const FM = { fo: std({ map: farOld, roughness: 0.9 }), fg: std({ map: farGw, roughness: 0.9 }), fs: std({ map: farShop, roughness: 0.9 }), fR: std({ color: 0xa35a44, roughness: 0.85 }), fT: std({ color: 0x6f6d69, roughness: 0.95 }), fW: std({ color: 0xd8d6d0, roughness: 0.9 }), fC: std({ color: 0x2b2c2e, roughness: 0.6 }), fB: std({ color: 0x8c5a48, roughness: 0.9 }), fM: std({ color: 0x6e4a3c, roughness: 0.8 }) };
  const F = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  const farWalls = (buf, ring, h, bw, y0 = 0) => { for (let i = 0; i < ring.length; i++) { const f = makeFace(ring[i], ring[(i + 1) % ring.length], ring); fq(buf, f, 0, y0, f.L, h, 0, 1 / bw, 1 / h, 0); } };
  farWalls(F.fo, OLDW, 15.2, 2.83); sweep(F.fR, OLDW, [[0, 15.2], [0.6, 16]]);
  polyHip(F.fR, F.fT, OLDW, { eave: OEAVE, ov: 0.65, pitch: 28, topY: 19.2 });
  for (const r of [GNWW, GWBW, GBBW]) { farWalls(F.fg, r, 15.6, 2.9); sweep(F.fC, r, [[0, 15.6], [0.55, 16.4]]); polyHip(F.fR, F.fW, r, { eave: GEAVE, ov: 0.6, pitch: 40, topY: 20 }); }
  farWalls(F.fg, MIDW, 12.2, 2.9); sweep(F.fC, MIDW, [[0, 12.2], [0.45, 13]]); fillPoly(F.fW, MIDW, 12.98, 0.3);
  farWalls(F.fs, WR(GAB), 12, 4.2); gableRoof(F.fM, F.fB, WR([[30.8, 150.3], [-21, 150.3], [-21, 168.8], [30.8, 168.8]]), { eave: GABE, ridge: GABR, ov: 0.5 });
  farWalls(F.fs, WR(FLT), 8.28, 4.2); stFill(F.fT, FLT, 8.28, 0.3); stBox(F.fB, -15, 20, 179.6, 184.6, 8.28, 10.6);
  farWalls(F.fB, WR(LOWB), 4.1, 4); stFill(F.fT, LOWB, 4.1, 0.3);

  // ================================================================ assemble
  const near = new Group(), far = new Group();
  for (const b of Object.values(B)) if (b.p.length) near.add(b.mesh());
  const veil = new Group(); veil.name = 'me-veil';
  for (const b of Object.values(VB)) if (b.p.length) veil.add(b.mesh());
  near.add(veil);
  for (const b of Object.values(F)) if (b.p.length) far.add(b.mesh());
  far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => { trees.update?.(camera); });
  group.add(near, far, pump, trees);
  const tris = sumTris(B) + sumTris(VB), trisFar = sumTris(F);
  // walk-in atrium: the MID solid is cut by the hall keyhole (inserted on the SE face, MIDW[5] -> MIDW[6]); the interior
  // owns the hall's floor, walls, galleries and roof colliders
  const INT = meInterior();
  const MIDCUT = [...MIDW.slice(0, 6), ...WR(meNotch()), ...MIDW.slice(6)];
  const solids = [OLDW, GNWW, GWBW, GBBW, MIDCUT, WR(GAB), WR(FLT), WR(LNK), WR(LOWB), ...INT.solids];
  const clear = [WR(rect(44.4, 56, 88, 194)), GF.rect(-1, 47, -7, 0), [[36, -98], [42.4, -98], [42.4, -74.9], [36, -76]], WR(rect(-22, 46.8, 168.8, 193))];
  const vp = W(66, 143), tg = W(46.8, 155.6);
  return {
    id: ID, group, solids, clear,
    boxes: INT.boxes, interiorBoxes: INT.interiorBoxes, lights: INT.lights, navOpen: INT.navOpen, interior: INT.interior,
    update() { const ib = INT.interior.built; veil.visible = !(ib && ib.visible); },
    stats: { tris, trisFar, draws: near.children.length - 1 + veil.children.length, drawsFar: far.children.length, trees: T.length },
    view: { x: vp[0], z: vp[1], yaw: Math.atan2(-(tg[0] - vp[0]), -(tg[1] - vp[1])) },
  };
}
