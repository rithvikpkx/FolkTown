// Physics Building, Purdue (OSM way/74340895; Walter Scholer, 1941), generated in code.
// build(G, zone) -> { id, group, solids, update, stats, view }.
// Frame: st (s along U = NW, t along V = NE; see lib/alt-academic-eng-phys-kit.js). Northwestern Ave runs along s at t ~281-296.
// Plan: a squared "C" of 4-storey wings round a light well that opens SW: the NE wing on Northwestern (main front, 19 bays,
// three glass-block stair windows over three limestone doorways and the incised PHYSICS panel), the SE wing (15 bays, door in
// bay 7, the PHYS-MSEE skywalk lands on bay 5), the NW block (storefront-like ground floor with limestone wainscot and lintels)
// and an 8.5 m lecture-hall block in the SW corner of the light well, plus 3.8-4.4 m annexes.
// Read from Herzog's 2016 photo (CC BY 4.0) and the reference set in reference/alt/phys/: dark red-brown brick, limestone water
// table (2.3-2.6 m), recessed window strips between brick piers (windows 3.4-6.2 and 8.0-10.7 m, brick spandrel panel between),
// limestone pier-cap band (11.0-11.4), small square limestone medallions on the piers, sill band (12.5-12.8), short top-floor
// windows (12.8-14.8) with window AC units, a deep dark-green copper cornice with modillions (15.0-16.35) and a red clay tile
// hip roof (eave 16.35, flat membrane top at 18.6-18.9 m; LiDAR 17.9).
// Walk-in ground floor behind the SE door (lib/phys-interior.js, from the official floor plan): stair hall, corridor and the two
// tiered lecture halls; their rooms are cut out of the HR / LOW solids (HR1, HR2, LOW1) and the door is a veil while it shows.
import { Group } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, std, tex, rng } from './lib/common.js';
import { physInterior } from './lib/phys-interior.js';
import { fq, fRevS, fBox, tube, vCyl, lodPump, sumTris } from './lib/g7-extras-kit.js';
import {
  W, W3, WR, stFace, stBox, stFill, holey, reveals, atlasQ, texQ, fan, sweep, modillions, hipRoof, hipCaps,
  winAtlas, glassBlockTex, doorTex, namePanelTex, copperTex, spandrelTex, farTex, mulchTex, membraneTex,
  lantern, bollard, chain, bench, bin, bikeRack, shrubs,
} from './lib/alt-academic-eng-phys-kit.js';

const ID = 'phys', FAR = 250;
// main high ring (walls 0..15, cornice above), st
const HR = [[155.5, 208.9], [171, 208.9], [171, 245.5], [210.4, 245.5], [210.4, 214.3], [250.4, 214.3], [250.4, 217.4], [265.3, 217.4], [265.3, 264.4], [233.7, 264.4], [233.7, 254.8], [223.6, 254.8], [223.6, 264.4], [155.4, 264.4]];
const LOW = [[171, 208.9], [192.7, 208.9], [192.7, 245.5], [171, 245.5]]; // lecture block, 8.5 m
const ANX = [[198.8, 224.7], [204.4, 224.7], [204.4, 221.2], [208.3, 221.2], [208.3, 214.3], [210.4, 214.3], [210.4, 238.5], [198.8, 238.5]]; // 3.8 m
const PRJ = [[210.7, 228.3, 211.3, 214.3], [234.2, 239.3, 212.7, 214.3]]; // one-storey projections on the SW face, 4.4 m
const VEST = [230.9, 233.7, 260.8, 264.4]; // entrance vestibule in the NE notch, 4.2 m
const SE_WALK = [[146.5, 235.4], [155.45, 235.4], [155.45, 237.9], [146.5, 237.9]], SE_FOOT = -0.56; // SE door walk; ground below the site plane
const SE_STEPS = [[146.2, 146.5, -0.153], [145.9, 146.2, -0.34]]; // [s0, s1, tread top]: 3 risers of ~0.19 down to SE_FOOT
const C = W(210, 238);
// heights
const WT0 = 2.3, WT1 = 2.6, PC0 = 11.0, PC1 = 11.4, SB0 = 12.5, SB1 = 12.8, TOPW = 14.8, BR = 15.0, EAVE = 16.35;
const F1 = [3.4, 6.2], F2 = [8.0, 10.7], F3 = [12.8, TOPW];

export async function build(G, zone) {
  const R = rng(1941);
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const brickMap = tex('walk/walc/brick-hifi.jpg'), brickN = tex('walk/walc/brick-n.jpg', { srgb: false });
  const tileMap = tex('walk/walc/roof-tile.jpg'), tileN = tex('walk/walc/roof-tile-n.jpg', { srgb: false });
  const M = {
    brick: std({ map: brickMap, normalMap: brickN, color: 0xb0806e, roughness: 0.92 }),
    lime: std({ map: tex('walk/walc/limestone-hifi.jpg'), color: 0xd9cfba, roughness: 0.85 }),
    copper: std({ map: copperTex('#36493f'), roughness: 0.6, metalness: 0.35 }),
    tile: std({ map: tileMap, normalMap: tileN, normalScale: { x: 1.3, y: 1.3 }, color: 0xf2b49a, roughness: 0.8 }),
    cap: std({ map: tileMap, color: 0xd09a80, roughness: 0.8 }),
    memb: std({ map: membraneTex(), roughness: 0.95 }),
    win: std({ map: winAtlas('#2a2420'), roughness: 0.08, metalness: 0.25, envMapIntensity: 1.4 }),
    gblock: std({ map: glassBlockTex(), roughness: 0.14, metalness: 0.35, envMapIntensity: 1.3 }),
    door: std({ map: doorTex(), roughness: 0.2, metalness: 0.4 }),
    span: std({ map: spandrelTex(), roughness: 0.9, ...POFF }),
    name: std({ map: namePanelTex('PHYSICS', 11.9, 1.4), roughness: 0.85, ...POFF }),
    metal: std({ color: 0xa3a6a8, roughness: 0.5, metalness: 0.5 }),
    dark: std({ color: 0x1c1d1f, roughness: 0.5, metalness: 0.45 }),
    lampG: std({ color: 0xfff6e0, emissive: 0xfff0c8, emissiveIntensity: 0.5, roughness: 0.2 }),
    glassT: std({ color: 0x3a4650, roughness: 0.04, metalness: 0.7, transparent: true, opacity: 0.6, depthWrite: false }),
    conc: std({ map: tex('walk/concrete-albedo.jpg'), roughness: 0.95, ...POFF }),
    pav: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xd09a86, roughness: 0.9, ...POFF }),
    lawn: std({ map: tex('walk/grass-albedo.jpg'), color: 0xb8cc98, roughness: 1 }),
    mulch: std({ map: mulchTex(), roughness: 1, ...POFF }),
    shrub: std({ color: 0x3f5a2a, roughness: 0.9 }),
    shrub2: std({ color: 0x55682e, roughness: 0.9 }),
    yew: std({ color: 0x2c4022, roughness: 0.9 }),
    red: std({ color: 0x8a2a22, roughness: 0.5, metalness: 0.3 }),
    blue: std({ color: 0x2a3e66, roughness: 0.5, metalness: 0.3 }),
  };
  const B = Object.fromEntries(Object.entries({ ...M, vdoor: M.door }).map(([k, m]) => [k, new Buf(m)])); // vdoor: the SE door's veil (below)
  const KB = [1 / 2.4384, 1 / 2.4384, 0], KL = 1 / 1.6;
  const HRw = WR(HR);

  // ---------------------------------------------------------------- facade parts
  // window: hole cut by the caller; reveals (brick), glass from the steel-sash atlas, limestone sill, sometimes an AC unit
  const win = (f, s0, y0, s1, y1, o, row, { dep = 0.14, sill = true, ac = 0, rev = B.brick } = {}) => {
    reveals(rev, f, s0, y0, s1, y1, dep, o, KB[0]);
    atlasQ(B.win, f, s0, y0, s1, y1, o - dep, R() * 4 | 0, row, 4, 2);
    if (sill) fBox(B.lime, f, s0 - 0.07, s1 + 0.07, o - dep * 0.5, o + 0.07, y0 - 0.1, y0 + 0.005, KL);
    if (R() < ac) { const c = (s0 + s1) / 2; fBox(B.metal, f, c - 0.33, c + 0.33, o - dep, o + 0.38, y0 + 0.02, y0 + 0.44, 1); fBox(B.dark, f, c - 0.3, c + 0.3, o + 0.38, o + 0.39, y0 + 0.06, y0 + 0.4, 1); }
  };
  // limestone doorway: bronze doors 1.8 x 2.9 in a 0.3 m reveal, pilasters, hood and cap (back plane at ob); veil: the doors go in
  // the veil bucket (hidden while the interior behind them is shown)
  const doorway = (f, c, ob = -0.15, veil = false) => {
    texQ(veil ? B.vdoor : B.door, f, c - 0.9, 0, c + 0.9, 2.9, -0.3);
    reveals(B.lime, f, c - 0.9, 0, c + 0.9, 2.9, 0.3, 0, KL);
    fBox(B.lime, f, c - 1.15, c - 0.9, ob, 0.12, 0, 2.9, KL); fBox(B.lime, f, c + 0.9, c + 1.15, ob, 0.12, 0, 2.9, KL);
    fBox(B.lime, f, c - 1.25, c + 1.25, ob, 0.3, 2.9, 3.5, KL); fBox(B.lime, f, c - 1.32, c + 1.32, ob, 0.36, 3.5, 3.6, KL);
    fBox(B.lime, f, c - 1.3, c + 1.3, -0.3, 0.45, -0.15, 0.02, KL); // threshold slab
  };
  // horizontal band split round cut ranges
  const band = (buf, f, a, b, o0, o1, y0, y1, cuts = [], k = KL) => {
    let x = a; for (const [c0, c1] of [...cuts].sort((p, q) => p[0] - q[0])) { if (c0 > x) fBox(buf, f, x, c0, o0, o1, y0, y1, k); x = Math.max(x, c1); }
    if (b > x) fBox(buf, f, x, b, o0, o1, y0, y1, k);
  };
  // upper storey shared by main + add faces: pier-cap band, medallions, sill band, top windows, frieze
  const upper = (f, cs, { blank = [], name = null, meds = [], skipTop = [] } = {}) => {
    const L = f.L, ext = 0.08;
    fBox(B.lime, f, -ext, L + ext, -0.2, 0.08, PC0, PC1, KL);
    fq(B.brick, f, 0, PC1, L, SB0, 0, KB[0], KB[1], KB[2]);
    for (const s of meds) if (!name || s < name[0] - 0.3 || s > name[1] + 0.3) fBox(B.lime, f, s - 0.25, s + 0.25, 0, 0.06, 11.7, 12.2, KL);
    fBox(B.lime, f, -ext, L + ext, 0, 0.07, SB0, SB1, KL);
    const holes = cs.filter((c, i) => !blank.includes(i) && !skipTop.includes(i)).map((c) => [c - 0.725, F3[0], c + 0.725, F3[1]]);
    holey(B.brick, f, 0, L, SB1, BR, holes, KB);
    for (const h of holes) win(f, h[0], h[1], h[2], h[3], 0, 1, { sill: false, ac: 0.22 });
    if (name) { fBox(B.lime, f, name[0], name[1], 0, 0.12, PC1, SB1, KL); texQ(B.name, f, name[0], PC1, name[1], SB1, 0.125, true); }
  };
  // 'main' facade (NE + SE + SW-end fronts): nb bays; centre = glass-block bays with doorways; doors = plain doorway bays; blank = no windows above grade
  const mainFace = (f, nb, { centre = [], doors = [], veilDoors = [], blank = [], name = null, fans = [], spouts = [] } = {}) => {
    const L = f.L, bw = L / nb, cs = Array.from({ length: nb }, (_, b) => (b + 0.5) * bw), ext = 0.07;
    // base: brick 0..2.3 with grade windows, doorways cut
    const holesB = [], cuts = [];
    cs.forEach((c, b) => { if (centre.includes(b) || doors.includes(b)) { holesB.push([c - 1.15, 0, c + 1.15, WT0]); cuts.push([c - 1.15, c + 1.15]); } else holesB.push([c - 0.75, 0.25, c + 0.75, 1.6]); });
    holey(B.brick, f, 0, L, 0, WT0, holesB, KB);
    cs.forEach((c, b) => { if (!centre.includes(b) && !doors.includes(b)) win(f, c - 0.75, 0.25, c + 0.75, 1.6, 0, 1, { sill: false }); });
    band(B.lime, f, -ext, L + ext, -0.2, 0.06, WT0, WT1, cuts);
    // piers + recessed strips 2.6..11.0
    const strips = cs.map((c, b) => ({ c, b, hw: centre.includes(b) ? 1.15 : 0.925 })).filter((s) => !blank.includes(s.b));
    let prev = 0;
    for (const { c, b, hw } of strips) {
      if (c - hw > prev) fq(B.brick, f, prev, WT1, c - hw, PC0, 0, KB[0], KB[1], KB[2]);
      prev = c + hw;
      const o = -0.15, holes = [];
      if (centre.includes(b)) holes.push([c - 1.15, WT1, c + 1.15, 3.6], [c - 0.85, 3.75, c + 0.85, 10.6]);
      else { holes.push([c - 0.775, doors.includes(b) ? 4.0 : F1[0], c + 0.775, F1[1]], [c - 0.775, F2[0], c + 0.775, F2[1]]); if (doors.includes(b)) holes.push([c - 0.925, WT1, c + 0.925, 3.6]); }
      holey(B.brick, f, c - hw, c + hw, WT1, PC0, holes, KB, o);
      fRevS(B.brick, f, c - hw, WT1, PC0, 0, o, KB[0]); fRevS(B.brick, f, c + hw, WT1, PC0, 0, o, KB[0]);
      if (centre.includes(b)) {
        doorway(f, c, o);
        reveals(B.brick, f, c - 0.85, 3.75, c + 0.85, 10.6, 0.12, o, KB[0]);
        fq(B.gblock, f, c - 0.85, 3.75, c + 0.85, 10.6, o - 0.12, 1, 1, 3.75);
        for (const ds of [-0.85, -0.283, 0.283, 0.85]) fBox(B.dark, f, c + ds - 0.035, c + ds + 0.035, o - 0.12, o - 0.04, 3.75, 10.6, 1); // steel mullions (3 lights wide)
        for (let k = 0; k <= 5; k++) { const y = 3.75 + (k * 6.85) / 5; fBox(B.dark, f, c - 0.85, c + 0.85, o - 0.12, o - 0.05, y - 0.03, y + 0.03, 1); }
        fBox(B.lime, f, c - 0.92, c + 0.92, o - 0.06, o + 0.08, 3.65, 3.76, KL);
      } else {
        if (doors.includes(b)) doorway(f, c, o, veilDoors.includes(b));
        win(f, c - 0.775, holes[0][1], c + 0.775, F1[1], o, 0, { ac: 0.06 });
        win(f, c - 0.775, F2[0], c + 0.775, F2[1], o, 0, { ac: 0.1 });
        texQ(B.span, f, c - 0.775, F1[1], c + 0.775, F2[0] - 0.1, o + 0.01);
      }
    }
    if (L > prev) fq(B.brick, f, prev, WT1, L, PC0, 0, KB[0], KB[1], KB[2]);
    const meds = Array.from({ length: nb + 1 }, (_, b) => b * bw).map((s) => Math.min(L - 0.45, Math.max(0.45, s)));
    upper(f, cs, { blank, name, meds });
    for (const b of fans) fan(B.lime, f, b * bw, SB1, 0.45, 0, 0.14);
    for (const b of spouts) { const s = b * bw; tube(B.copper, f.P(s, 0.25, 0.14), f.P(s, 14.6, 0.14), 0.065, 6); fBox(B.copper, f, s - 0.18, s + 0.18, 0.04, 0.34, 14.5, 15.0, 1); fBox(B.copper, f, s - 0.1, s + 0.1, 0.04, 0.3, 0, 0.3, 1); }
    return cs;
  };
  // 'add' facade (NW block): limestone wainscot, wide ground windows under limestone lintels, punched windows above
  const addFace = (f, nb, low = []) => {
    const L = f.L, bw = L / nb, cs = Array.from({ length: nb }, (_, b) => (b + 0.5) * bw), ext = 0.06, ww = Math.min(2.9, bw - 0.85);
    const inLow = (s) => low.find(([a, b]) => s > a && s < b);
    // ground zone 0..4.6 outside low ranges
    let x = 0; const ranges = [];
    for (const [a, b, y0] of [...low].sort((p, q) => p[0] - q[0])) { if (a > x) ranges.push([x, a, 0]); ranges.push([a, b, y0]); x = b; }
    if (L > x) ranges.push([x, L, 0]);
    for (const [a, b, y0] of ranges) {
      if (y0 > 0) { fq(B.brick, f, a, y0, b, 4.6, 0, KB[0], KB[1], KB[2]); continue; }
      fBox(B.lime, f, a - (a === 0 ? ext : 0), b + (b === L ? ext : 0), 0, 0.06, 0, 1.0, KL);
      const holes = cs.filter((c) => c - ww / 2 > a && c + ww / 2 < b).map((c) => [c - ww / 2, 1.0, c + ww / 2, 3.4]);
      holey(B.brick, f, a, b, 1.0, 4.6, holes, KB);
      for (const [s0, y0w, s1, y1] of holes) {
        reveals(B.brick, f, s0, y0w, s1, y1, 0.22, 0, KB[0]);
        const n = 3, w = (s1 - s0) / n; for (let i = 0; i < n; i++) atlasQ(B.win, f, s0 + i * w, y0w, s0 + (i + 1) * w, y1, -0.22, R() * 4 | 0, 1, 4, 2);
        fBox(B.lime, f, s0 - 0.15, s1 + 0.15, 0, 0.07, 3.4, 4.25, KL);
      }
    }
    const holesU = cs.flatMap((c) => [[c - 0.65, 5.2, c + 0.65, 7.6], [c - 0.65, 8.4, c + 0.65, 10.7]]);
    holey(B.brick, f, 0, L, 4.6, PC0, holesU, KB);
    for (const h of holesU) win(f, h[0], h[1], h[2], h[3], 0, 0, { ac: 0.08 });
    upper(f, cs, { meds: Array.from({ length: nb + 1 }, (_, b) => Math.min(L - 0.45, Math.max(0.45, b * bw))) });
    return inLow;
  };
  // 'court' facade: flat brick with punched windows; segs [[a0, a1, y0]] (wall starts at y0 over lower roofs)
  const courtFace = (f, segs) => {
    const L = f.L, nb = Math.max(1, Math.round(L / 3.6)), bw = L / nb, cs = Array.from({ length: nb }, (_, b) => (b + 0.5) * bw);
    for (const [a, b, y0] of segs) {
      const holes = [];
      for (const c of cs) if (c - 0.8 > a && c + 0.8 < b) for (const [r0, r1, row] of [[F1[0], F1[1], 0], [F2[0], F2[1], 0], [F3[0], F3[1], 1]]) if (r0 >= y0 + 0.4) holes.push([c - 0.75, r0, c + 0.75, r1, row]);
      holey(B.brick, f, a, b, y0, BR, holes, KB);
      for (const h of holes) win(f, h[0], h[1], h[2], h[3], 0, h[4], { sill: h[4] === 0, ac: 0.08 });
      if (y0 < PC0) fBox(B.lime, f, a - 0.06, b + 0.06, 0, 0.06, PC0, PC1, KL);
      fBox(B.lime, f, a - 0.06, b + 0.06, 0, 0.06, SB0, SB1, KL);
      if (y0 < WT1 - 0.1) fBox(B.lime, f, a - 0.06, b + 0.06, 0, 0.05, WT0, WT1, KL);
    }
  };

  // ---------------------------------------------------------------- walls of the high ring
  const HF = HR.map((a, i) => stFace(a, HR[(i + 1) % HR.length], HR));
  mainFace(HF[0], 4, { doors: [3] });
  courtFace(HF[1], [[0, HF[1].L, 8.5]]);
  courtFace(HF[2], [[0, 21.7, 8.5], [21.7, HF[2].L, 0]]);
  courtFace(HF[3], [[0, 7.0, 0], [7.0, HF[3].L, 3.8]]);
  addFace(HF[4], 11, [[0.3, 17.9, 4.4], [23.8, 28.9, 4.4]]);
  courtFace(HF[5], [[0, HF[5].L, 0]]);
  addFace(HF[6], 4);
  addFace(HF[7], 13);
  addFace(HF[8], 9);
  courtFace(HF[9], [[0, HF[9].L, 0]]);
  courtFace(HF[10], [[0, HF[10].L, 0]]);
  courtFace(HF[11], [[0, HF[11].L, 0]]);
  const bwNE = HF[12].L / 19;
  mainFace(HF[12], 19, { centre: [8, 9, 10], name: [8 * bwNE - 0.55, 11 * bwNE + 0.55], fans: [8, 9, 10, 11], spouts: [6, 13] });
  mainFace(HF[13], 15, { doors: [7], veilDoors: [7], blank: [5], spouts: [4, 11] });

  // ---------------------------------------------------------------- cornice: limestone band, copper bed mould, soffit, fascia, gutter; modillions
  sweep(B.lime, HRw, [[0, BR], [0.05, BR], [0.05, 15.3]], KL, KL);
  sweep(B.copper, HRw, [[0.05, 15.3], [0.16, 15.3], [0.16, 15.45], [0.22, 15.75], [0.9, 15.75], [0.9, 16.05], [1.02, 16.1], [1.02, 16.3], [0.93, 16.3]], 0.5, 0.5);
  modillions(B.copper, HRw, 0.6, 0.15, 0.16, 0.86, 15.5, 15.75);

  // ---------------------------------------------------------------- roofs: union of hip rectangles, flat membrane tops, tile caps on creases
  const RO = [
    { s0: 155.4, s1: 223.6, t0: 245.5, t1: 264.4, topY: 18.6 },
    { s0: 155.4, s1: 171, t0: 208.9, t1: 264.4, topY: 18.6 },
    { s0: 210.4, s1: 250.4, t0: 214.3, t1: 254.8, topY: 18.9 },
    { s0: 233.7, s1: 265.3, t0: 217.4, t1: 264.4, topY: 18.9 },
  ].map((r) => ({ eave: EAVE, ov: 0.95, pitch: 25, ...r }));
  const roofs = RO.map((r) => hipRoof(B.tile, B.memb, r));
  hipCaps(B.cap, roofs, 0.13);
  // rooftop: brick penthouse + stack, chimney, two exhaust stacks
  stBox(B.brick, 188.5, 194.5, 246.5, 251.5, 16.0, 21.3, KB[0]); stBox(B.lime, 188.3, 194.7, 246.3, 251.7, 21.3, 21.55, KL);
  stBox(B.memb, 188.6, 194.4, 246.6, 251.4, 21.55, 21.56, 0.3);
  stBox(B.brick, 190.2, 191.6, 248.2, 249.6, 21.5, 23.0, KB[0]); stBox(B.lime, 190.1, 191.7, 248.1, 249.7, 23.0, 23.15, KL);
  stBox(B.brick, 231, 235, 214.5, 220, 15.0, 20.3, KB[0]); stBox(B.lime, 230.85, 235.15, 214.35, 220.15, 20.3, 20.5, KL);
  for (const [s, t] of [[205, 252], [207.2, 252]]) { const p = W(s, t); vCyl(B.metal, p[0], p[1], 0.28, 18.0, 21.0, 10); vCyl(B.dark, p[0], p[1], 0.3, 21.0, 21.1, 10); }
  // penthouse door + louvre
  { const f = stFace([194.5, 251.5], [194.5, 246.5], [[188.5, 246.5], [194.5, 246.5], [194.5, 251.5], [188.5, 251.5]]); fBox(B.dark, f, 1.5, 2.5, 0, 0.04, 18.7, 20.8, 1); fBox(B.metal, f, 3.0, 4.2, 0, 0.04, 19.6, 20.6, 1); }

  // ---------------------------------------------------------------- lecture block (8.5 m), annex (3.8 m), projections (4.4 m), vestibule
  const lowFace = (f, rows, top, ww = 1.5, sp = 3.6) => {
    const nb = Math.max(1, Math.round(f.L / sp)), bw = f.L / nb, holes = [];
    for (let b = 0; b < nb; b++) { const c = (b + 0.5) * bw; for (const [r0, r1] of rows) holes.push([c - ww / 2, r0, c + ww / 2, r1]); }
    holey(B.brick, f, 0, f.L, 0, top, holes, KB);
    for (const h of holes) win(f, h[0], h[1], h[2], h[3], 0, h[3] - h[1] > 2.1 ? 0 : 1, { ac: 0.05 });
    fBox(B.lime, f, -0.05, f.L + 0.05, -0.32, 0.06, top, top + 0.28, KL);
    if (top > 5) fBox(B.lime, f, -0.05, f.L + 0.05, 0, 0.05, WT0 - 0.1, WT0 + 0.15, KL);
  };
  lowFace(stFace(LOW[0], LOW[1], LOW), [[1.0, 1.9], [3.0, 6.9]], 8.3, 1.5);
  lowFace(stFace(LOW[1], LOW[2], LOW), [[1.0, 1.9], [3.0, 6.9]], 8.3, 1.5);
  stFill(B.memb, LOW, 8.3, 0.3);
  for (let i = 0; i < ANX.length; i++) { if (i === 5) continue; const f = stFace(ANX[i], ANX[(i + 1) % ANX.length], ANX); lowFace(f, f.L > 3 ? [[0.9, 2.5]] : [], 3.55, 1.2); }
  stFill(B.memb, ANX, 3.55, 0.3);
  for (const [s0, s1, t0, t1] of PRJ) {
    const ring = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
    for (const [a, b] of [[0, 1], [1, 2], [3, 0]]) {
      const f = stFace(ring[a], ring[b], ring), nb = Math.max(1, Math.round(f.L / 3.6)), bw = f.L / nb, ww = Math.min(2.6, bw - 0.9);
      fBox(B.lime, f, -0.06, f.L + 0.06, 0, 0.06, 0, 1.0, KL);
      const holes = f.L > 3 ? Array.from({ length: nb }, (_, k) => [(k + 0.5) * bw - ww / 2, 1.0, (k + 0.5) * bw + ww / 2, 3.2]) : [];
      holey(B.brick, f, 0, f.L, 1.0, 4.15, holes, KB);
      for (const h of holes) { reveals(B.brick, f, h[0], h[1], h[2], h[3], 0.2, 0, KB[0]); for (let i = 0; i < 2; i++) atlasQ(B.win, f, h[0] + (i * (h[2] - h[0])) / 2, h[1], h[0] + ((i + 1) * (h[2] - h[0])) / 2, h[3], -0.2, R() * 4 | 0, 1, 4, 2); fBox(B.lime, f, h[0] - 0.12, h[2] + 0.12, 0, 0.07, 3.2, 3.75, KL); }
      fBox(B.lime, f, -0.05, f.L + 0.05, -0.32, 0.06, 4.15, 4.4, KL);
    }
    stFill(B.memb, ring, 4.15, 0.3);
  }
  { // vestibule: limestone piers + glass, door on its SE (s = 230.9) side facing the notch walk
    const [s0, s1, t0, t1] = VEST, ring = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
    stBox(B.lime, s0, s1, t0, t1, 3.6, 4.2, KL);
    for (const [a, b] of [[3, 0], [2, 3]]) {
      const f = stFace(ring[a], ring[b], ring);
      fBox(B.lime, f, 0, 0.4, -0.4, 0, 0, 3.6, KL); fBox(B.lime, f, f.L - 0.4, f.L, -0.4, 0, 0, 3.6, KL);
      if (a === 3) { texQ(B.door, f, 0.6, 0, f.L - 0.6, 2.7, -0.2); fq(B.glassT, f, 0.4, 2.7, f.L - 0.4, 3.6, -0.2); fBox(B.dark, f, 0.4, f.L - 0.4, -0.25, -0.15, 2.65, 2.75, 1); fq(B.lime, f, 0.4, 0, 0.6, 2.7, -0.2); fq(B.lime, f, f.L - 0.6, f.L - 0.4, 0, 2.7, -0.2); }
      else { fq(B.glassT, f, 0.4, 0.5, f.L - 0.4, 3.6, -0.2); fq(B.lime, f, 0.4, 0, f.L - 0.4, 0.5, -0.2); for (let k = 1; k < 3; k++) fBox(B.dark, f, 0.4 + (k * (f.L - 0.8)) / 3 - 0.03, 0.4 + (k * (f.L - 0.8)) / 3 + 0.03, -0.24, -0.16, 0.5, 3.6, 1); }
    }
    const f = stFace(ring[0], ring[1], ring); fq(B.lime, f, 0, 0, f.L, 3.6, 0, KL, KL);
    stFill(B.memb, ring, 4.21, 0.3);
  }

  // plinth below grade so sloped ground never opens a gap under the walls
  for (const ring of [HR, LOW, ANX, ...PRJ.map(([s0, s1, t0, t1]) => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]])]) sweep(B.brick, WR(ring), [[0, -1], [0, 0]], KB[0], KB[0]);

  // ---------------------------------------------------------------- site (st)
  const Y = 0.03;
  stFill(B.lawn, [[155.4, 205.2], [272, 205.2], [272, 214.3], [155.4, 214.3]], 0.008, 0.25);
  stFill(B.lawn, [[148, 264.4], [233.7, 264.4], [233.7, 276], [148, 276]], 0.012, 0.25);
  // before the NW block: a brick-paver walk with the red pears in mulch beds (fl-3146706411), planting strip at the wall
  stFill(B.lawn, [[233.7, 264.4], [270, 264.4], [270, 266.3], [233.7, 266.3]], 0.012, 0.25);
  stFill(B.pav, [[233.7, 266.3], [270, 266.3], [270, 276], [233.7, 276]], Y - 0.002, 0.5);
  for (const s of [238, 245, 252, 259]) stFill(B.mulch, [[s - 1.4, 269.8], [s + 1.4, 269.8], [s + 1.4, 271.8], [s - 1.4, 271.8]], Y + 0.003, 0.3);
  stFill(B.lawn, [[147.5, 205], [155.4, 205], [155.4, 264.4], [147.5, 264.4]], 0.012, 0.25);
  stFill(B.lawn, [[265.3, 210], [271.5, 210], [271.5, 264.4], [265.3, 264.4]], 0.012, 0.25);
  stFill(B.conc, [[148, 276], [270, 276], [270, 279.3], [148, 279.3]], Y, 0.4);
  stFill(B.mulch, [[148, 279.3], [270, 279.3], [270, 280.4], [148, 280.4]], Y, 0.3);
  stBox(B.conc, 148, 270, 280.4, 280.6, 0, 0.14, 0.4); // curb
  // entrance apron + walk, notch court + walk, curved footway, SE and SW door walks
  stFill(B.conc, [[180.6, 264.4], [198.4, 264.4], [198.4, 268.6], [195.2, 270.2], [191.8, 271.2], [191.8, 276], [187.2, 276], [187.2, 271.2], [183.8, 270.2], [180.6, 268.6]], Y + 0.004, 0.4);
  stFill(B.pav, [[223.6, 254.8], [233.7, 254.8], [233.7, 264.4], [223.6, 264.4]], Y + 0.004, 0.5);
  stFill(B.conc, [[227.4, 264.4], [231.2, 264.4], [231.2, 276], [227.4, 276]], Y + 0.004, 0.4);
  const ribbonST = (pts, w) => { const P = pts.map(([s, t]) => W(s, t)); for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / L) * (w / 2), nz = ((b[0] - a[0]) / L) * (w / 2); B.conc.q([a[0] + nx, Y + 0.002, a[1] + nz], [a[0] - nx, Y + 0.002, a[1] - nz], [b[0] - nx, Y + 0.002, b[1] - nz], [b[0] + nx, Y + 0.002, b[1] + nz], 0.4, 0.4); } };
  ribbonST([[195.5, 270.6], [199.3, 271.8], [203.2, 273.1], [208.4, 276]], 2.0);
  // SE door walk (on the door's axis, t 236.65): the site plane sits ~0.56 m above the ground at this side, so the walk is a
  // concrete plinth with three steps down at its outer end (SE_WALK / SE_STEPS, colliders below)
  stFill(B.conc, SE_WALK, Y + 0.004, 0.4); stBox(B.conc, 146.5, 155.4, 235.4, 237.9, SE_FOOT, Y, 0.4);
  for (const [s0, s1, top] of SE_STEPS) stBox(B.conc, s0, s1, 235.4, 237.9, SE_FOOT, top, 0.4);
  stFill(B.conc, [[166.6, 203.5], [171.5, 203.5], [171.5, 208.9], [166.6, 208.9]], Y + 0.004, 0.4);
  { const f = stFace([171, 208.9], [155.5, 208.9], HR); for (let k = 0; k < 2; k++) fBox(B.conc, f, 0.7, 3.2, 0, 1.6 - k * 0.5, 0, 0.17 + k * 0.17, 0.4); }
  // foundation shrubs (yews) along the NE and SE fronts, clear of the doors
  const avoidDoor = (x, z, r) => false;
  const NE = (s0, s1) => shrubs([B.yew, B.shrub], R, [W(s0, 265.6), W(s1, 265.6)], 1.6, 1.0, 0.45, 0.7, avoidDoor);
  NE(156.5, 182.8); NE(196.2, 222.6); NE(234.6, 264.5);
  shrubs([B.yew, B.shrub], R, [W(154.3, 210), W(154.3, 234.5)], 1.6, 1.1, 0.45, 0.7); shrubs([B.yew, B.shrub], R, [W(154.3, 240.5), W(154.3, 263)], 1.6, 1.1, 0.45, 0.7);
  // bollards + chain in the strip at the curb
  let prevB = null;
  for (let s = 150; s <= 268; s += 3.6) {
    const gap = Math.abs(s - 189.5) < 3 || Math.abs(s - 229.3) < 2.4; if (gap) { prevB = null; continue; }
    const p = W(s, 279.85); bollard(B.dark, p[0], p[1]); if (prevB) chain(B.dark, prevB, p, 0.78, 0.16); prevB = p;
  }
  shrubs([B.shrub2], R, [W(150, 279.85), W(268, 279.85)], 0.6, 1.8, 0.14, 0.24, (x, z) => false);
  // lamps: pair flanking the main entrance, along the walk, at the notch and SE doors
  for (const [s, t] of [[180.2, 266.4], [198.8, 266.4], [160, 277.8], [214, 277.8], [244, 277.8], [266, 277.8], [226, 266], [148.6, 241], [148.6, 222], [173.4, 205.2]]) { const p = W(s, t); lantern(B.dark, B.lampG, p[0], p[1]); }
  // benches, bins, bike racks
  for (const [s, t, dir] of [[185.6, 271.4, 1], [193.4, 271.4, -1]]) { const p = W(s, t), d = dir > 0 ? [-0.6363383, -0.7714101] : [0.6363383, 0.7714101]; bench(B.dark, p[0], p[1], Math.atan2(-d[1], -d[0])); }
  for (const [s, t] of [[182.2, 265.4], [226.4, 263.6], [149.5, 239.6]]) { const p = W(s, t); bin(B.dark, p[0], p[1]); }
  const cols = [B.dark, B.red, B.blue, B.metal];
  bikeRack(B.metal, B.dark, cols, R, W(215.5, 267.8), W(222, 267.8), 6, 0.7);
  bikeRack(B.metal, B.dark, cols, R, W(149.5, 230), W(149.5, 234.5), 5, 0.6);
  bikeRack(B.metal, B.dark, cols, R, W(158, 206.4), W(164, 206.4), 5, 0.6);
  // trees: street row in the lawn (maples, lindens, locusts), red pears before the NW block
  const T = [
    ...[[160, 'maple'], [168, 'linden'], [176, 'locust'], [183, 'maple'], [196.5, 'linden'], [203.5, 'maple'], [211, 'locust'], [218, 'linden']].map(([s, sp]) => [s, 271, sp, 0.62]),
    ...[238, 245, 252, 259].map((s) => [s, 270.8, 'pear', 0.5]),
    [151, 216, 'oak', 0.75], [150.5, 254, 'maple', 0.7], [268.5, 228, 'linden', 0.6], [268.5, 250, 'maple', 0.6],
  ];
  const trees = buildWalkTrees({ trees: T.map(([s, t, sp, sc]) => { const p = W(s, t); return { x: p[0], z: p[1], sp, scale: sc + R() * 0.08 }; }) });
  trees.name = 'phys_trees';

  // ---------------------------------------------------------------- far LOD
  const farFac = farTex(3.6, 15.3, '#86493a', [[WT0, WT1, '#cfc4ad'], [PC0, PC1, '#cfc4ad'], [SB0, SB1, '#cfc4ad'], [BR, 15.3, '#cfc4ad']],
    [[1.05, 2.55, 0.25, 1.6], [0.88, 2.72, 3.0, 11.0, '#6f3c31'], [1.02, 2.58, 3.4, 6.2], [1.02, 2.58, 8.0, 10.7], [1.07, 2.53, 12.8, 14.8]]);
  const FM = { farW: std({ map: farFac, roughness: 0.9 }), farB: std({ color: 0x86493a, roughness: 0.9 }), farR: std({ color: 0xa35a44, roughness: 0.85 }), farT: std({ color: 0x9b9994, roughness: 0.95 }), farC: std({ color: 0x33463d, roughness: 0.7 }) };
  const F = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  HF.forEach((f, i) => { const y0 = i === 1 ? 8.5 : 0; fq(F.farW, f, 0, y0, f.L, 15.3, 0, 1 / 3.6, 1 / 15.3, 0); });
  sweep(F.farC, HRw, [[0, 15.3], [0.9, 15.75], [1.0, 16.38]]);
  RO.forEach((r) => hipRoof(F.farR, F.farT, r));
  stBox(F.farB, 171, 192.7, 208.9, 245.5, 0, 8.4); xBoxST(F.farB, ANX, 3.7); for (const [s0, s1, t0, t1] of PRJ) stBox(F.farB, s0, s1, t0, t1, 0, 4.3);
  stBox(F.farB, 188.5, 194.5, 246.5, 251.5, 16, 21.5); stBox(F.farB, 231, 235, 214.5, 220, 15, 20.4);
  function xBoxST(buf, ring, h) { for (let i = 0; i < ring.length; i++) { const f = stFace(ring[i], ring[(i + 1) % ring.length], ring); fq(buf, f, 0, 0, f.L, h, 0); } stFill(buf, ring, h, 0.3); }

  // ---------------------------------------------------------------- assemble
  const near = new Group(), far = new Group(), veil = new Group(); veil.name = 'phys-veil';
  for (const [k, b] of Object.entries(B)) if (b.p.length) (k === 'vdoor' ? veil : near).add(b.mesh());
  near.add(veil);
  for (const b of Object.values(F)) if (b.p.length) far.add(b.mesh());
  far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => { trees.update?.(camera); });
  group.add(near, far, pump, trees);
  const tris = sumTris(B), trisFar = sumTris(F);
  // walk-in ground floor (lib/phys-interior.js): the rooms are cut out of the high ring and the lecture block
  const INT = physInterior();
  const HR1 = [[155.5, 208.9], [171, 208.9], [171, 213], [164.5, 213], [164.5, 234.65], [155.88, 234.65], [155.88, 235.75], [155.45, 235.75]];
  const HR2 = [[155.45, 237.55], [155.88, 237.55], [155.88, 239.1], [164.5, 239.1], [164.5, 249], [187.2, 249], [187.2, 245.5], [210.4, 245.5], [210.4, 214.3], [250.4, 214.3], [250.4, 217.4], [265.3, 217.4], [265.3, 264.4], [233.7, 264.4], [233.7, 254.8], [223.6, 254.8], [223.6, 264.4], [155.4, 264.4]];
  const LOW1 = [[171, 208.9], [192.7, 208.9], [192.7, 245.5], [187.2, 245.5], [187.2, 213], [171, 213]];
  const step = (ring, top) => ({ poly: WR(ring), baseY: SE_FOOT - 0.5, topY: top, surface: 'concrete' });
  const seSolids = [step(SE_WALK, Y + 0.004), ...SE_STEPS.map(([s0, s1, top]) => step([[s0, 235.4], [s1, 235.4], [s1, 237.9], [s0, 237.9]], top))];
  const solids = [...seSolids, ...[HR1, HR2, LOW1, ANX, ...PRJ.map(([s0, s1, t0, t1]) => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]]), [[VEST[0], VEST[2]], [VEST[1], VEST[2]], [VEST[1], VEST[3]], [VEST[0], VEST[3]]]].map(WR), ...INT.solids];
  const clear = [WR([[146, 205.2], [272, 205.2], [272, 280.6], [146, 280.6]])];
  const vp = W(205, 277.6), tg = W(189.5, 264.4);
  return {
    id: ID, group, solids, clear,
    boxes: INT.boxes, interiorBoxes: INT.interiorBoxes, lights: INT.lights, navOpen: INT.navOpen, interior: INT.interior,
    update() { const ib = INT.interior.built; veil.visible = !ib?.visible; },
    stats: { tris, trisFar, draws: near.children.length - 1 + veil.children.length, drawsFar: far.children.length, trees: T.length },
    view: { x: vp[0], z: vp[1], yaw: Math.atan2(-(tg[0] - vp[0]), -(tg[1] - vp[1])) },
  };
}
