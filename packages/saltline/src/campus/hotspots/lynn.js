// Hotspot `lynn` (academic-eng): Charles J. Lynn Hall of Veterinary Medicine (OSM relation/12710221) with its attached north-west
// neighbours: the 1916 Veterinary Pathology Building (way/301832118), the Veterinary Pathobiology Research lab + Veterinary Animal
// Isolation Building 1 (relation/12710222) and Veterinary Animal Isolation Building 2 (way/301832119), on Harrison Street.
// build(G, zone) -> { id, replaces, group, solids, clear, noGrass, view, terrainAware, update, stats }.
// Plan: OSM rings in the town street grid (lib/alt-academic-eng-vet-kit.js vframe([0, 800], 1.4): a = metres east, b = metres
// south). Heights from the 2018 Indiana LiDAR (data/raw/alt-academic-eng/lynn/lidar): Lynn's north half (classroom/office bars
// round a courtyard) is a 2-storey + lower-level block whose street grade sits ~2 m above the courtyard and the south half
// (hospital/clinic sheds, a 2-storey connector, a long red-tile hip-roofed wing on the east). Facades from the Purdue ASC photo
// (reference/alt/lynn/lynn-north-entrance.jpg): red-brown stretcher brick, the NE block windowless with two thin limestone bands,
// the raised main entrance in a notch with a flat canopy, stairs and white rails, 2-storey bars with grouped dark aluminium
// windows, limestone coping; the NE pavilion's red tile ring roof round a skylit light court (ortho). VPTH (vpth-ne.jpg): dark brick,
// white double-hung windows with stone keystones, stone water table, hip roof with white soffits, gable dormers, an arched-window
// parapet bay and two chimneys, brick ramp walls by the curved one-storey link. No photos of VPRB / VA1 / VAIB2: generic brick.
// Each building sits on its own terrain base (terrainAware); the north block uses the street grade, the rest the courtyard grade.
// LOD: near (< FAR m from the plan centre) full detail; far a ~3k-tri massing with baked facade textures (?far=1 forces it).
import { Color, Group } from 'three';
import { lodPump } from './lib/g7-extras-kit.js';
import { MATS, PROTO } from '../env/furniture.js';
import { buildWalkTrees } from '../env/trees.js';
import { triCount, drawCount, addBufs, inst, rng, hipRoof, textQuad } from './lib/alt-academic-eng-bhee-kit.js';
import {
  vframe, rfaces, lface, lbox, lift, drape, densify, vetMats, bufsFor, vetFarMats, storefront, canopy, stairs, rail, downpipe, hipRect, ringRoof,
  membrane, rooftop, massing, KB, KS, fq, fBox, tube, vCyl, blob, fillPoly, makeFace, steelWindow, holey, reveals,
} from './lib/alt-academic-eng-vet-kit.js';

const ID = 'lynn';
const fr = vframe([0, 800], 1.4);
const FAR = 300, CL = [-60, 60];
const RI = (a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const W3 = (a, b, y) => { const p = fr.P(a, b); return [p[0], y, p[1]]; };

// Lynn blocks (local rings); north blocks (n: true) are measured from the street grade, the rest from the courtyard grade
const LYNN = [
  { id: 'NW', n: 1, top: 10.0, ring: [[-95.9, 2.4], [-34.3, 2.4], [-34.3, 23.1], [-75.4, 23.1], [-75.4, 51.5], [-95.9, 51.5]] },
  { id: 'ENT', n: 1, top: 10.0, ring: [[-34.3, 4.3], [-26.1, 4.3], [-26.1, 31.1], [-29.3, 31.1], [-35, 31.2], [-35, 23.1], [-34.3, 23.1]] },
  { id: 'NE', n: 1, top: 10.3, roofMat: 'roofL', ring: [[-26.1, 2.3], [12.1, 2.3], [12.2, 40.7], [-0.7, 40.7], [-0.7, 48], [-25.9, 48], [-25.9, 35.5], [-26.1, 31.1]] },
  { id: 'VEST', n: 1, top: 5.6, par: 0.6, ring: RI(-88.1, -81.9, -1.5, 2.4) },
  { id: 'CONN', top: 8.0, ring: [[-95.9, 51.5], [-25.9, 51.5], [-26.1, 68.9], [-95.9, 68.9]] },
  { id: 'HOSP', top: 4.8, par: 0.7, ring: [[-135.5, 68.8], [-95.9, 68.9], [-61.6, 68.9], [-61.6, 124.5], [-113.5, 124.6], [-123.7, 124.4], [-135.2, 124.3], [-135.2, 96], [-138.8, 96], [-138.8, 85.8], [-135.4, 85.8]] },
  { id: 'HVEST', top: 3.6, roof: false, ring: RI(-123.7, -113.5, 124.4, 131) },
  { id: 'GREY', top: 4.2, par: 0.6, roofMat: 'roofL', ring: [[-61.6, 68.9], [-26.1, 68.9], [-26.1, 86], [-56, 86], [-56, 96.55], [-61.6, 96.6]] },
  { id: 'B83', top: 8.3, ring: [[-56, 86], [-26.1, 86], [-26.1, 95.3], [-33.2, 95.2], [-33.2, 97.5], [-53.9, 97.5], [-53.9, 96.5], [-56, 96.5]] },
  { id: 'FL2', top: 8.0, roofMat: 'roofL', ring: [[-26.1, 48], [2.8, 47.9], [2.9, 96], [-26.1, 96]] },
  { id: 'RW1', top: 9.4, roof: false, ring: RI(-20.3, -5.3, 48, 96) },
  { id: 'EST', top: 4.1, par: 0.6, roofMat: 'roofL', ring: [[2.9, 75.6], [11.7, 75.5], [11.8, 86], [4, 86], [12, 93.7], [12, 96], [2.9, 96]] },
  { id: 'FL1', top: 4.1, par: 0.6, roofMat: 'roofL', ring: [[-26.1, 96], [12, 96], [12, 100.2], [11.7, 122.7], [-26.1, 122.7]] },
  { id: 'RW2', top: 6.0, roof: false, ring: RI(-20.3, -5.3, 96, 122.6) },
  { id: 'SE', top: 4.6, par: 0.6, ring: [[-23.5, 122.7], [-1.3, 122.6], [-1.4, 136], [-16.6, 136], [-16.5, 125.8], [-23.5, 125.8]] },
];
// collision / far rects (local; L-shaped blocks split so the loader's bbox covers stay off the courtyard)
const LYNN_SOL = [
  ['NW', RI(-95.9, -34.3, 2.4, 23.1)], ['NW', RI(-95.9, -75.4, 23.1, 51.5)], ['ENT', RI(-34.3, -26.1, 4.3, 23.1)], ['ENT', RI(-35, -26.1, 23.1, 31.1)],
  ['NE', RI(-26.1, 12.1, 2.3, 31.1)], ['NE', RI(-25.9, 12.2, 31.1, 40.7)], ['NE', RI(-25.9, -0.7, 40.7, 48)], ['VEST', RI(-88.1, -81.9, -1.5, 2.4)],
  ['CONN', RI(-95.9, -26, 51.5, 68.9)], ['HOSP', RI(-135.4, -61.6, 68.9, 124.5)], ['HOSP', RI(-138.8, -135.4, 85.8, 96)], ['HVEST', RI(-123.7, -113.5, 124.4, 131)],
  ['GREY', RI(-61.6, -26.1, 68.9, 86)], ['GREY', RI(-61.6, -56, 86, 96.6)], ['B83', RI(-56, -26.1, 86, 97.5)], ['RW1', RI(-26.1, 2.9, 48, 96)],
  ['EST', RI(2.9, 11.8, 75.6, 96)], ['RW2', RI(-26.1, 12, 96, 122.7)], ['SE', RI(-23.5, -1.4, 122.7, 136)],
];
// VPTH (1916) blocks, its own base
const VPTH = [
  { id: 'VM', top: 9.6, par: 0, roof: false, ring: [[-150.4, -9.0], [-117.6, -9.0], [-117.6, 9.7], [-150.4, 9.6]] },
  { id: 'VR', top: 8.2, par: 0, roof: false, ring: RI(-143.1, -125.1, 9.6, 32.0) },
  { id: 'VT', top: 9.6, par: 0, roof: false, ring: RI(-125.1, -120, 9.7, 14.8) },
  { id: 'VL', top: 4.6, par: 0.5, roofMat: 'roofL', ring: [[-117.6, -1], [-112.6, -1], [-112.6, 2.5], [-112.1, 4.2], [-111, 5.9], [-109.6, 7.1], [-107.8, 7.9], [-105.7, 8], [-105.8, 6.9], [-105.7, 5.1],
    [-102, 5.2], [-101.9, 8.1], [-95.9, 8.1], [-95.9, 11.5], [-107.4, 11.3], [-109.7, 10.9], [-111.6, 10], [-113.5, 8.4], [-114.8, 6.5], [-115.7, 4.4], [-116.1, 2.4], [-117.6, 2.4]] },
];
const VPRB = { id: 'VPRB', top: 6.6, ring: [[-186.8, 13.8], [-186.9, 30.5], [-190.3, 30.5], [-190.5, 52.5], [-179.7, 52.6], [-179.7, 60.2], [-178.9, 60.2], [-179, 64], [-161.5, 64], [-156.4, 63.7],
  [-156.3, 51.1], [-157.1, 51.2], [-157, 41.2], [-159.6, 41.2], [-159.5, 32.8], [-161.8, 32.8], [-161.9, 31.9], [-159.5, 31.9], [-159.3, 14]] };
const VA1 = { id: 'VA1', top: 5.4, ring: [[-179, 64], [-179, 67], [-170.9, 67.1], [-171, 76.1], [-170.4, 76.1], [-170.4, 82.3], [-171, 82.3], [-171.2, 114.4], [-159.6, 114.4], [-159.5, 82], [-161.5, 82], [-161.5, 64]] };
const VA2 = { id: 'VA2', top: 4.8, ring: [[-172.2, 122.6], [-172.5, 160.8], [-169, 160.8], [-168.9, 160.5], [-163.5, 160.4], [-163.6, 160.9], [-159.6, 160.9], [-159.2, 122.6], [-163.1, 122.6], [-163, 123.2], [-168.5, 123.2], [-168.6, 122.7]] };
const COURT = [[-75.4, 23], [-75.4, 51.5], [-25.9, 51.4], [-25.9, 35.5], [-29.3, 31.1], [-35, 31.2], [-35, 23.1]];

export async function build(G) {
  const R = rng(1959);
  // finer shrub: a tight cluster of 4 small blobs (leafy, lumpy silhouette instead of one faceted rock)
  // weeping evergreen (photo lynn-north-entrance): a tapering stack of lumpy blobs instead of a hard cone
  const weep = (x, z, h, r0) => { const n = 7; for (let i = 0; i < n; i++) { const t = i / (n - 1), rr = r0 * (1 - t * 0.78); blob(B.ever, [x + (R() - 0.5) * 0.25, 0.7 + t * (h - 1.3), z + (R() - 0.5) * 0.25], rr, Math.max(0.55, h / n * 0.85), rr, R); } };
  const bush = (buf, x, z, r) => { for (let i = 0; i < 4; i++) { const t = R() * 6.283, d = r * 0.42 * R(), s = r * (0.5 + R() * 0.16); blob(buf, [x + Math.cos(t) * d, s * 0.8 + r * 0.18 * (i % 2), z + Math.sin(t) * d], s, s * 0.85, s, R); } };
  const T = G && G.terrain && !G.terrain.flat ? G.terrain : null;
  const H = (x, z) => (T ? T.heightAt(x, z) : 0);
  const W = (ring) => ring.map(([a, b]) => fr.P(a, b));
  const BS = T ? T.footprintBaseY(W(COURT)) : 0;
  const BN = T ? T.footprintBaseY(W(RI(-95, 12, -3, 2))) : BS;
  const dN = Math.max(0, Math.min(3.5, BN - BS));
  const M = vetMats(), B = bufsFor(M);
  const WL = { glass: M.glass, frame: M.frame, rev: B.abrick, sill: B.stone, louvre: B.louvre };
  const WV = { glass: B.glass, frame: B.white, rev: B.lbrick, sill: B.stone };
  WL.glass = B.glass; WL.frame = B.frame;
  const clear = [], noGrass = [], solids = [];
  const N = (y) => y + dN;

  // ---------------------------------------------------------------- Lynn Hall
  const gL = (x, z) => H(x, z) - BS;
  const yE = N(1.05); // main entrance floor (street grade + 1.05)
  const doorAt = (inf, sc, w, h, canopyD = 1.6) => { // returns hole; draws storefront + canopy in after
    const p = inf.f.P(sc, 0, 0), g = Math.max(inf.yLo + 0.7, gL(p[0], p[2])) + 0.1;
    return { hole: [sc - w / 2, g, sc + w / 2, g + h], draw: () => { storefront(B, inf.f, sc - w / 2, sc + w / 2, g, g + h, { dep: 0.3, mul: 1.2, yt: g + h - 0.7, door: [sc - 0.9, sc + 0.9], revMat: B.abrick }); if (canopyD) canopy(B, inf.f, sc - w / 2 - 0.5, sc + w / 2 + 0.5, g + h + 0.25, canopyD, { t: 0.25, mat: B.cast }); } };
  };
  const sAt = (inf, a, b) => { const p = fr.P(a, b), d = [p[0] - inf.f.A[0], p[1] - inf.f.A[1]]; return d[0] * inf.f.u[0] + d[1] * inf.f.u[1]; };
  const localB = (inf, s) => { const p = inf.f.P(s, 0, 0); return fr.L(p[0], p[2]); };
  const twoSt = (o = {}) => ({ mat: B.abrick, W: WL, rows: [[1.0, 2.9], [4.8, 6.7]], bay: 3.4, ww: 2.2, margin: 1.2, win: { cols: 2, rows: 2, dep: 0.15 }, cope: 0.2, ...o });
  const oneSt = (o = {}) => ({ mat: B.abrick, W: WL, rows: [[1.0, 2.6]], bay: 3.6, ww: 2.0, margin: 1.2, win: { cols: 2, rows: 2, dep: 0.15 }, cope: 0.2, ...o });
  const ups = { NW: 1, ENT: 1, NE: 1, VEST: 1 };
  for (const bl of LYNN) {
    if (bl.n) bl.top += dN;
    const id = bl.id;
    bl.spec = (info) => {
      const d = info.dir;
      if (id === 'NW' || id === 'ENT' || id === 'NE') {
        if (id === 'NE' && (d === 'n' || d === 'e')) { // windowless street faces, two limestone bands; east door at b 17.1
          const ex = [];
          if (d === 'e') ex.push(doorAt(info, sAt(info, 12.1, 17.1), 3.0, 3.0, 2.0));
          return { mat: B.abrick, rows: [], bands: [[N(2.1), N(2.35)], [N(7.2), N(7.45)]], cope: 0.25, holes: () => ex.map((e) => e.hole), after: () => ex.forEach((e) => e.draw()) };
        }
        const isEnt = id === 'ENT' && d === 'n';
        const rows = isEnt ? [[N(5.5), N(7.6)]] : [[N(-1.6), N(-0.4), { rows: 1 }], [N(1.6), N(3.7)], [N(5.5), N(7.6)]];
        const ex = [];
        if (id === 'NE' && d === 'e' && info.mid[0] < 5) ex.push(doorAt(info, sAt(info, -0.7, 44.3), 2.8, 3.0, 1.6));
        return {
          mat: B.abrick, W: WL, rows, bay: 6.2, ww: 4.2, margin: 1.2, win: { cols: 4, rows: 2, dep: 0.16 }, bands: [[N(0.85), N(1.05)]], cope: 0.25,
          winOk: (inf, c) => { const l = localB(inf, c); return !(id === 'NW' && d === 'w' && l[1] > 4 && l[1] < 14) && !ex.some((e) => Math.abs(c - (e.hole[0] + e.hole[2]) / 2) < 4); },
          holes: (inf) => (isEnt ? [[inf.s0 + 0.7, yE, inf.s1 - 0.7, yE + 3.0]] : ex.map((e) => e.hole)),
          after: (inf) => {
            ex.forEach((e) => e.draw());
            if (!isEnt) return;
            const f = inf.f, m = (inf.s0 + inf.s1) / 2;
            storefront(B, f, inf.s0 + 0.7, inf.s1 - 0.7, yE, yE + 3.0, { dep: 0.55, mul: 1.36, yt: yE + 2.35, door: [m - 1.1, m + 1.1], revMat: B.abrick });
            canopy(B, f, inf.s0, inf.s1, yE + 3.35, 4.7, { t: 0.35, mat: B.cast });
            fq(B.soffit, f, inf.s0, yE + 3.34, inf.s1, yE + 3.34, 0);
          },
        };
      }
      if (id === 'VEST') {
        if (d !== 'n') return { mat: B.abrick, rows: [], cope: 0.2 };
        return { mat: B.abrick, rows: [], cope: 0.2, holes: (inf) => [[inf.s0 + 0.9, N(0.15), inf.s1 - 0.9, N(3.1)]], after: (inf) => {
          const m = (inf.s0 + inf.s1) / 2;
          storefront(B, inf.f, inf.s0 + 0.9, inf.s1 - 0.9, N(0.15), N(3.1), { dep: 0.3, mul: 1.1, yt: N(2.4), door: [m - 0.9, m + 0.9], revMat: B.abrick });
          canopy(B, inf.f, inf.s0 - 0.3, inf.s1 + 0.3, N(3.35), 1.8, { t: 0.3, mat: B.cast });
        } };
      }
      if (id === 'CONN' || id === 'B83' || id === 'FL2') return twoSt();
      if (id === 'RW1' || id === 'RW2') return { mat: B.abrick, rows: [], cope: 0, bands: [] };
      if (id === 'HOSP') { // service sheds: sparse windows, overhead doors on the west and south service yards
        const doors = [];
        if (d === 'w' || d === 's') { const L = info.s1 - info.s0, n = Math.floor(L / 13); for (let k = 0; k < n; k++) { const c = info.s0 + (L * (k + 0.5)) / n; doors.push([c - 1.8, info.gMax + 0.05, c + 1.8, info.gMax + 3.7]); } }
        return { mat: B.abrick, W: WL, rows: [[1.6, 2.7, { rows: 1 }]], bay: 7.2, ww: 1.8, margin: 2, win: { cols: 2, rows: 1, dep: 0.15 }, cope: 0.2,
          winOk: (inf, c) => !doors.some((h) => c > h[0] - 2 && c < h[2] + 2), holes: () => doors,
          after: (inf) => { for (const h of doors) { reveals(B.abrick, inf.f, h[0], h[1], h[2], h[3], 0.18, 0, KB); fq(B.louvre, inf.f, h[0], h[1], h[2], h[3], -0.18, 0.5, 2); fBox(B.dmetal, inf.f, h[0] - 0.12, h[2] + 0.12, 0, 0.12, h[3], h[3] + 0.3); } } };
      }
      if (id === 'HVEST') return { mat: B.abrick, rows: [], cope: 0, holes: (inf) => (d === 's' ? [[(inf.s0 + inf.s1) / 2 - 1.6, info.gMax + 0.05, (inf.s0 + inf.s1) / 2 + 1.6, info.gMax + 2.7]] : []),
        after: (inf) => { if (d !== 's') return; const m = (inf.s0 + inf.s1) / 2; storefront(B, inf.f, m - 1.6, m + 1.6, info.gMax + 0.05, info.gMax + 2.7, { dep: 0.3, door: [m - 0.9, m + 0.9], revMat: B.abrick }); } };
      return oneSt();
    };
  }
  lift(B, BS, () => {
    massing(B, fr, LYNN, { ground: gL, step: 1 });
    // main entrance: landing, steps to the street walk, brick cheek walls with limestone caps, white rails
    const gS = gL(...fr.P(-30.2, -4));
    lbox(B.cast, fr, -34.3, -26.1, -0.4, 4.3, Math.min(gS, N(0)) - 0.5, yE, KS);
    const land = fr.rect(-34.3, -26.1, -0.4, 4.3), fL = lface(fr, -33.4, -0.4, -27.0, -0.4, land);
    const D = stairs(B.cast, fL, 0, fL.L, yE, gS, { land: 0.02, run: 0.34, rise: 0.165 });
    for (const [a0, a1] of [[-34.3, -33.4], [-27.0, -26.1]]) {
      const bm = -0.4 - D * 0.5, be = -0.4 - D;
      lbox(B.abrick, fr, a0, a1, bm, -0.4, gS - 0.3, yE + 0.45, KB); lbox(B.stone, fr, a0 - 0.05, a1 + 0.05, bm, -0.4, yE + 0.45, yE + 0.57, KS);
      lbox(B.abrick, fr, a0, a1, be, bm, gS - 0.3, (gS + yE) / 2 + 0.3, KB); lbox(B.stone, fr, a0 - 0.05, a1 + 0.05, be, bm, (gS + yE) / 2 + 0.3, (gS + yE) / 2 + 0.42, KS);
    }
    for (const a of [-32.9, -30.2, -27.5]) rail(B.white, [W3(a, -0.6, yE), W3(a, -0.4 - D - 0.2, gS)], 0.95);
    rail(B.white, [W3(-34.1, 4.0, yE), W3(-34.1, -0.25, yE)], 1.0); rail(B.white, [W3(-26.3, 4.0, yE), W3(-26.3, -0.25, yE)], 1.0);
    // NE pavilion: clerestory drum + red tile ring roof round a skylit light court
    const O = [-18, 4.5, 9, 31], I = [-12, -0.8, 14.2, 26], yr = N(9.4);
    const PF = rfaces(fr, O[0], O[1], O[2], O[3]);
    for (const f of [PF.n, PF.e, PF.s, PF.w]) {
      const n = Math.max(1, Math.round(f.L / 1.6)), holes = [];
      for (let k = 0; k < n; k++) holes.push([(f.L * k) / n + 0.12, N(10.45), (f.L * (k + 1)) / n - 0.12, N(11.05)]);
      holey(B.abrick, f, 0, f.L, yr, N(11.3), holes, [KB, KB, 0]);
      for (const h of holes) { fq(B.glass, f, h[0], h[1], h[2], h[3], -0.12); reveals(B.frame, f, h[0], h[1], h[2], h[3], 0.12); }
      fBox(B.stone, f, -0.1, f.L + 0.1, -0.1, 0.06, N(10.2), N(10.4), KS);
    }
    ringRoof(B.tile, fr, [O[0] - 0.8, O[1] + 0.8, O[2] - 0.8, O[3] + 0.8], I, N(11.3), N(13.9), B.soffit);
    const IF = rfaces(fr, I[0], I[1], I[2], I[3]);
    for (const f of [IF.n, IF.e, IF.s, IF.w]) fq(B.fascia, f, 0, N(11.05), f.L, N(11.32), 0.01);
    fillPoly(B.glassC, fr.rect(I[0], I[1], I[2], I[3]), N(11.2), 0.25);
    for (let a = I[0] + 1.6; a < I[1]; a += 1.6) lbox(B.frame, fr, a - 0.04, a + 0.04, I[2], I[3], N(11.2), N(11.28));
    // penthouses, stair tower, rooftop plant
    lbox(B.abrick, fr, -90, -40, 8, 15, N(9.1), N(12.8), KB); lbox(B.stone, fr, -90.1, -39.9, 7.9, 15.1, N(12.8), N(13.0), KS);
    for (const f of Object.values(rfaces(fr, -90, -40, 8, 15)).slice(0, 4)) for (let s = 2; s + 2.5 < f.L; s += 6) fq(B.louvre, f, s, N(10.4), s + 2.5, N(12.0), 0.02, 0.5, 1);
    lbox(B.abrick, fr, -90, -82, 28, 42, N(9.1), N(12.6), KB); lbox(B.abrick, fr, -93, -87, 44, 50, N(9.1), N(13.0), KB);
    lbox(B.stone, fr, -93.1, -86.9, 43.9, 50.1, N(13.0), N(13.2), KS);
    rooftop(B, fr, R, -72, -40, 16, 22, N(9.1), 4, { stacks: 2 }); rooftop(B, fr, R, -24, 10, 33, 46, N(9.4), 4, { stacks: 2 });
    rooftop(B, fr, R, -92, -30, 53, 67, 7.1, 3, { big: 1.4, stacks: 3 });
    for (const b of [56, 62]) lbox(B.metal, fr, -88, -32, b - 0.9, b + 0.9, 7.1, 8.4); // big supply ducts along the connector roof
    for (const a of [-80, -60, -44]) lbox(B.metal, fr, a - 0.8, a + 0.8, 50, 62, 7.1, 8.6);
    // hospital sheds: three roof monitors (clerestory lights), plant
    for (const b of [80, 95, 110]) {
      lbox(B.metal, fr, -130, -70, b - 1.6, b + 1.6, 4.1, 5.5); const MF = rfaces(fr, -130, -70, b - 1.6, b + 1.6);
      for (const f of [MF.n, MF.s]) fq(B.glass, f, 0.5, 4.45, f.L - 0.5, 5.2, 0.02);
    }
    rooftop(B, fr, R, -128, -66, 72, 122, 4.1, 7, { stacks: 4 });
    // red tile wings
    hipRect(B, fr, -20.3, -5.3, 48, 96, 9.4, 13.0, { over: 0.8, pitch: 0.43 });
    hipRect(B, fr, -20.3, -5.3, 96, 122.6, 6.0, 8.9, { over: 0.7, pitch: 0.43 });
    hipRect(B, fr, -14.6, -11.0, 91, 95.4, 12.4, 15.2, { over: 0.4, pitch: 0.75 }); // cupola-like pyramid on the ridge (ortho)
    hipRect(B, fr, -123.7, -113.5, 124.4, 131, 3.6, 20, { over: 0.6, pitch: 0.5 });
    const RW = rfaces(fr, -20.3, -5.3, 48, 96);
    for (const f of [RW.e, RW.w]) for (let s = 3; s < f.L - 2; s += 4.8) { downpipe(B.dmetal, f, s, 8.0, 9.3); }
    rooftop(B, fr, R, -25, 2, 50, 94, 7.1, 3); rooftop(B, fr, R, -25, 11, 98, 120, 3.5, 3);
  });
  for (const [id, r] of LYNN_SOL) { const bl = LYNN.find((q) => q.id === id), ring = W(r); solids.push({ poly: ring, baseY: BS - 1.5, topY: BS + bl.top + (id === 'RW1' ? 3.6 : 0) }); }

  // ---------------------------------------------------------------- Veterinary Pathology Building (1916)
  const BV = T ? T.footprintBaseY(W(VPTH[0].ring)) : 0, gV = (x, z) => H(x, z) - BV;
  const vSpec = (info) => {
    const id = info.block.id;
    if (id === 'VL') return { mat: B.lbrick, W: WV, rows: [[1.3, 3.4, { cols: 1, rows: 2 }]], bay: 3.0, ww: 1.2, margin: 1, win: { dep: 0.18 }, bands: [[0.9, 1.1]], cope: 0.25 };
    return {
      mat: B.lbrick, W: WV, rows: [[0.35, 1.05, { cols: 2, rows: 1 }], [1.7, 4.1, { cols: 1, rows: 2 }], [5.2, 7.6, { cols: 1, rows: 2 }]], bay: 3.4, ww: 1.25, margin: 1.3,
      win: { dep: 0.2, sill: 0.12 }, bands: [[1.15, 1.35, 0.06]], cope: 0,
      winOk: (inf, c) => !(id === 'VM' && inf.dir === 'e' && localB(inf, c)[1] < -1.5 && localB(inf, c)[1] > -8),
      after: (inf, wins) => {
        for (const w of wins) {
          if (w[1] < 1.5) continue;
          const c = (w[0] + w[2]) / 2;
          fBox(B.stone, inf.f, c - 0.17, c + 0.17, -0.02, 0.07, w[3], w[3] + 0.42, KS); // keystone
          fBox(B.stone, inf.f, w[0] - 0.18, w[2] + 0.18, -0.02, 0.04, w[3], w[3] + 0.08, KS);
          if (w[1] > 5 && id === 'VM') for (const o of [-0.55, 0.55]) fBox(B.stone, inf.f, c + o - 0.16, c + o + 0.16, -0.02, 0.06, 8.3, 8.8, KS);
        }
      },
    };
  };
  for (const bl of VPTH) bl.spec = vSpec;
  lift(B, BV, () => {
    massing(B, fr, VPTH, { ground: gV, step: 1 });
    const ro = { over: 1.1, pitch: 0.38, soffit: B.soffitW };
    hipRect(B, fr, -150.4, -117.6, -9, 9.6, 9.6, 30, ro);
    hipRect(B, fr, -143.1, -125.1, 9.6, 32.0, 8.2, 30, { ...ro, over: 0.8, pitch: 0.34 });
    hipRect(B, fr, -125.1, -120, 9.7, 14.8, 9.6, 30, { ...ro, over: 0.6, pitch: 0.5 });
    // gable dormers on the north slope
    const tanP = Math.tan(0.38);
    for (const ac of [-142, -134, -126]) {
      const dr = fr.rect(ac - 0.9, ac + 0.9, -8.8, -6.0), fD = lface(fr, ac - 0.9, -8.8, ac + 0.9, -8.8, dr), DF = rfaces(fr, ac - 0.9, ac + 0.9, -8.8, -6.0);
      const y0 = 9.6 + (-8.8 + 10.1) * tanP - 0.15;
      holey(B.white, fD, 0, 1.8, y0, 11.3, [[0.45, y0 + 0.3, 1.35, 11.1]], [1, 1, 0]);
      steelWindow(WV, fD, 0.45, 1.35, y0 + 0.3, 11.1, { cols: 1, rows: 2, dep: 0.08, sill: 0 });
      B.white.tri(fD.P(-0.1, 11.3, 0), fD.P(1.9, 11.3, 0), fD.P(0.9, 12.0, 0), [0, 0], [1, 0], [0.5, 1]);
      fq(B.white, DF.e, 0, y0, DF.e.L, 11.3); fq(B.white, DF.w, 0, y0, DF.w.L, 11.3);
      for (const sg of [-1, 1]) B.tile.q(W3(ac + sg * 1.08, -9.05, 11.22), W3(ac, -9.05, 12.06), W3(ac, -5.6, 12.06), W3(ac + sg * 1.08, -5.6, 11.22), 1, 1);
    }
    // chimneys
    for (const [a, b, top] of [[-128, -6, 14.6], [-122, 4, 13.8]]) { lbox(B.lbrick, fr, a - 0.7, a + 0.7, b - 0.7, b + 0.7, 8, top, KB); lbox(B.stone, fr, a - 0.85, a + 0.85, b - 0.85, b + 0.85, top, top + 0.18, KS); }
    // arched parapet bay on the east face (b -7.2..-3.6), proud 0.35, tall arched window
    const fE = lface(fr, -117.6, -9, -117.6, 9.7, W(VPTH[0].ring)), ob = 0.35;
    const fE2 = { ...fE, P: (s, y, o = 0) => fE.P(s, y, o + ob) };
    const s0 = 1.8, s1 = 5.4, sc = 3.6, rr = 1.8, gLo = gV(...fr.P(-116.5, -5.4)) - 0.7;
    holey(B.lbrick, fE2, s0, s1, gLo, 10.6, [[2.95, 5.2, 4.25, 8.15]], [KB, KB, 0]);
    steelWindow(WV, fE2, 2.95, 4.25, 5.2, 8.15, { cols: 2, rows: 3, dep: 0.25, sill: 0.14 });
    for (const s of [s0, s1]) B.lbrick.q(fE.P(s, gLo, 0), fE.P(s, gLo, ob), fE.P(s, 10.6, ob), fE.P(s, 10.6, 0), KB, KB);
    const SEG = 12, arc = (r, i) => [sc + r * Math.cos((Math.PI * i) / SEG), 10.6 + r * Math.sin((Math.PI * i) / SEG)];
    for (let i = 0; i < SEG; i++) {
      const a = arc(rr, i), b = arc(rr, i + 1);
      B.lbrick.tri(fE2.P(sc, 10.6), fE2.P(a[0], a[1]), fE2.P(b[0], b[1]), [0, 0], [0, 0], [0, 0]);
      B.lbrick.q(fE.P(a[0], a[1], -0.9), fE.P(b[0], b[1], -0.9), fE.P(b[0], b[1], ob), fE.P(a[0], a[1], ob), KB, KB);
      const ca = arc(rr + 0.06, i), cb = arc(rr + 0.06, i + 1); tube(B.stone, fE.P(ca[0], ca[1], ob - 0.2), fE.P(cb[0], cb[1], ob - 0.2), 0.17, 6);
      const ga = [sc + 0.65 * Math.cos((Math.PI * i) / SEG), 8.15 + 0.65 * Math.sin((Math.PI * i) / SEG)], gb = [sc + 0.65 * Math.cos((Math.PI * (i + 1)) / SEG), 8.15 + 0.65 * Math.sin((Math.PI * (i + 1)) / SEG)];
      B.glass.tri(fE2.P(sc, 8.15, 0.01), fE2.P(ga[0], ga[1], 0.01), fE2.P(gb[0], gb[1], 0.01), [0, 0], [0, 0], [0, 0]);
      const va = [sc + 0.8 * Math.cos((Math.PI * i) / SEG), 8.15 + 0.8 * Math.sin((Math.PI * i) / SEG)], vb = [sc + 0.8 * Math.cos((Math.PI * (i + 1)) / SEG), 8.15 + 0.8 * Math.sin((Math.PI * (i + 1)) / SEG)];
      tube(B.stone, fE2.P(va[0], va[1], 0.04), fE2.P(vb[0], vb[1], 0.04), 0.09, 5);
    }
    fBox(B.stone, fE2, s0 - 0.08, s1 + 0.08, -0.02, 0.08, 10.45, 10.62, KS);
    fBox(B.stone, fE2, s0 - 0.05, s1 + 0.05, -0.02, 0.07, 1.15, 1.35, KS);
    // link: white soffit fascia band
    fillPoly(B.stone, W(RI(-117.6, -112.6, -1.6, -1)), 0.05, 0.3);
  });
  solids.push({ poly: W(VPTH[0].ring), baseY: BV - 1.5, topY: BV + 13.8 }, { poly: W(VPTH[1].ring), baseY: BV - 1.5, topY: BV + 11 }, { poly: W(VPTH[2].ring), baseY: BV - 1.5, topY: BV + 11 },
    { poly: W(RI(-117.6, -95.9, -1, 11.5)), baseY: BV - 1.5, topY: BV + 4.6 });

  // ---------------------------------------------------------------- VPRB / VA1 / VAIB2 (no photos: generic brick lab + isolation sheds)
  const gens = [
    [VPRB, { mat: B.lbrick, W: WL, rows: [[0.9, 2.6], [4.0, 5.7]], bay: 4.2, ww: 2.6, margin: 1.3, win: { cols: 3, rows: 2, dep: 0.15 }, bands: [[3.25, 3.45]], cope: 0.22 }],
    [VA1, { mat: B.lbrick, W: WL, rows: [[1.6, 2.8, { rows: 1 }]], bay: 8, ww: 1.8, margin: 2, win: { cols: 2, rows: 1, dep: 0.15 }, cope: 0.2 }],
    [VA2, { mat: B.abrick, W: WL, rows: [[1.5, 2.6, { rows: 1 }]], bay: 7, ww: 1.6, margin: 2, win: { cols: 2, rows: 1, dep: 0.15 }, cope: 0.2 }],
  ];
  for (const [bl, sp] of gens) {
    const base = T ? T.footprintBaseY(W(bl.ring)) : 0;
    bl.base = base;
    bl.spec = (info) => {
      const doors = [];
      if (info.dir === 'e' && info.s1 - info.s0 > 20) { const c = (info.s0 + info.s1) / 2; doors.push([c - 1.0, info.gMax + 0.05, c + 1.0, info.gMax + 2.4]); }
      return { ...sp, winOk: (inf, c) => !doors.some((h) => Math.abs(c - (h[0] + h[2]) / 2) < 2.5), holes: () => doors,
        after: (inf) => { for (const h of doors) { reveals(sp.mat, inf.f, h[0], h[1], h[2], h[3], 0.2, 0, KB); fq(B.door, inf.f, h[0], h[1], h[2], h[3], -0.2); fBox(B.cast, inf.f, h[0] - 0.8, h[2] + 0.8, 0, 1.4, h[3] + 0.3, h[3] + 0.5); } } };
    };
    lift(B, base, () => {
      massing(B, fr, [bl], { ground: (x, z) => H(x, z) - base, step: 1.5 });
      const xs = bl.ring.map((p) => p[0]), zs = bl.ring.map((p) => p[1]);
      rooftop(B, fr, R, Math.min(...xs) + 2, Math.max(...xs) - 2, Math.min(...zs) + 3, Math.max(...zs) - 3, bl.top - 0.9, 3, { stacks: 2 });
    });
    solids.push({ poly: W(bl.ring), baseY: base - 1.5, topY: base + bl.top });
  }

  // ---------------------------------------------------------------- site (draped on the terrain)
  const site = (r) => { const w = W(r); clear.push(w); noGrass.push(w); return w; };
  const lamps = [], benches = [], TREES = [];
  drape(B, H, () => {
    // north entrance: walk from Harrison St, apron round the steps
    const ent = site(RI(-36, -24.4, -7.5, -0.4));
    fillPoly(B.conc, densify(ent, 1.5, true), 0.06, 0.25);
    // NE bed: mulch, weeping evergreens, azaleas, boxwood
    const bedR = [[-25.2, 2.3], [12.4, 2.3], [12.6, -1.6], [8, -3.4], [2, -4.6], [-6, -4.2], [-14, -5.0], [-21, -3.6], [-25.2, -2.4]];
    const bw = site(bedR); fillPoly(B.mulch, densify(bw, 1.5, true), 0.07, 0.25);
    for (const a of [-21, -13.5, -5.5, 3, 9.5]) { const p = fr.P(a + (R() - 0.5), -0.6 - R()); weep(p[0], p[1], 6.6 + R() * 1.6, 1.45); }
    for (let a = -23.5; a < 11; a += 1.3 + R() * 0.6) { const p = fr.P(a, -2.3 - R() * 1.6 + (a > 0 ? 0.6 : 0)), r = 0.4 + R() * 0.2; bush(R() < 0.6 ? B.flower : B.flower2, p[0], p[1], r); }
    // NW front bed + VEST
    const nw = site(RI(-81.6, -36, -1.8, 2.3)); fillPoly(B.mulch, densify(nw, 1.5, true), 0.07, 0.25);
    for (let a = -80.5; a < -37; a += 0.8 + R() * 0.3) { const p = fr.P(a, 0.4 + (R() - 0.5) * 0.6), r = 0.36 + R() * 0.12; bush(R() < 0.5 ? B.shrub : B.shrub2, p[0], p[1], r); }
    for (const a of [-70, -52]) { const p = fr.P(a, 0.6); weep(p[0], p[1], 4.2, 0.9); }
    // sign on the NE lawn: brick base, limestone cap, black panel with gold bands
    const sgA = 7.5, sgB = -12, th = Math.atan2(0.45, 0.89), ux = Math.cos(th), uz = Math.sin(th), hw = 1.7;
    const A = fr.P(sgA - ux * hw, sgB - uz * hw), Bq = fr.P(sgA + ux * hw, sgB + uz * hw), back = [-uz, ux]; // back = into the lawn (south-west)
    const ringS = [A, Bq, fr.P(sgA + ux * hw + back[0], sgB + uz * hw + back[1]), fr.P(sgA - ux * hw + back[0], sgB - uz * hw + back[1])];
    const fS = makeFace(A, Bq, ringS), gs = 0;
    fBox(B.bbrick, fS, 0, 2 * hw, -0.75, 0, gs - 0.3, gs + 0.95, KB); fBox(B.stone, fS, -0.08, 2 * hw + 0.08, -0.83, 0.08, gs + 0.95, gs + 1.12, KS);
    fBox(B.black, fS, 0.15, 2 * hw - 0.15, -0.55, -0.2, gs + 1.12, gs + 3.05); fBox(B.gold, fS, 0.1, 2 * hw - 0.1, -0.58, -0.17, gs + 3.05, gs + 3.17);
    textQuad(B.lsign, fS, hw, 2 * hw - 0.3, gs + 1.15, gs + 3.02, -0.195);
    const sb = site(RI(sgA - 3, sgA + 3, sgB - 1, sgB + 2.2)); fillPoly(B.mulch, densify(sb, 1.2, true), 0.07, 0.25);
    for (let s = 0.2; s < 2 * hw; s += 0.7) { const p = fS.P(s, 0, 0.6), r = 0.4 + R() * 0.12; bush(B.shrub, p[0], p[2], r); }
    // courtyard: two walks, beds, benches (paved strips keep the grass off)
    const cw = [[-30, 49.5], [-50, 37.5], [-70, 26]], cw2 = [[-50, 23.6], [-50, 51]];
    for (const pts of [cw, cw2]) { const d = densify(pts.map(([a, b]) => fr.P(a, b)), 2); for (let i = 0; i + 1 < d.length; i++) { const [x0, z0] = d[i], [x1, z1] = d[i + 1], L = Math.hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / L) * 1.2, nz = ((x1 - x0) / L) * 1.2; const q = [[x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x0 - nx, z0 - nz]]; fillPoly(B.conc, q, 0.05, 0.25); } noGrass.push([...pts.map(([a, b]) => fr.P(a - 1.3, b)), ...pts.slice().reverse().map(([a, b]) => fr.P(a + 1.3, b))]); }
    const cpad = W(RI(-54, -46, 33.5, 41.5)); fillPoly(B.conc, densify(cpad, 2, true), 0.055, 0.25); noGrass.push(cpad);
    for (const r of [RI(-73, -62, 46, 50), RI(-40, -29, 26.5, 30)]) { const w = W(r); fillPoly(B.mulch, densify(w, 1.5, true), 0.07, 0.25); noGrass.push(w); for (let k = 0; k < 7; k++) { const a = r[0][0] + 0.8 + R() * (r[1][0] - r[0][0] - 1.6), b = r[0][1] + 0.6 + R() * (r[2][1] - r[0][1] - 1.2), p = fr.P(a, b), rr = 0.5 + R() * 0.3; blob(R() < 0.5 ? B.shrub : B.shrub2, [p[0], rr * 0.7, p[1]], rr, rr * 0.8, rr, R); } }
    // VPTH ramp: brick walls with limestone coping either side of the walk to the link door
    const ramp = site(RI(-113.5, -110, -14, -1)); fillPoly(B.conc, densify(ramp, 1.5, true), 0.06, 0.25);
    for (const a of [-113.5, -110]) {
      for (let b = -14; b < -1.01; b += 1.3) { const b1 = Math.min(-1, b + 1.3); lbox(B.lbrick, fr, a - 0.17, a + 0.17, b, b1, -0.3, 0.8, KB); lbox(B.stone, fr, a - 0.22, a + 0.22, b, b1, 0.8, 0.92, KS); }
    }
  });
  // furniture + trees (world y from the terrain)
  const L = (a, b, extra = {}) => { const p = fr.P(a, b); return { x: p[0], z: p[1], y: H(p[0], p[1]), ...extra }; };
  const yawB = Math.atan2(-(fr.P(0, 1)[1] - fr.P(0, 0)[1]), fr.P(0, 1)[0] - fr.P(0, 0)[0]);
  lamps.push(L(-35.2, -6.5), L(-25.2, -6.5), L(-89.5, -5), L(-80, -5), L(-60, -7.5), L(-45, -7.5), L(14.8, 8), L(14.8, 30), L(14.8, 58), L(14.8, 86), L(-108.6, -12), L(-60, 37), L(-40, 46));
  for (const [a, b, y] of [[-52.5, 32.6, 0], [-47.5, 32.6, 0], [-55, 37.5, Math.PI / 2], [-45, 37.5, Math.PI / 2]]) benches.push(L(a, b, { yaw: yawB + y }));
  TREES.push([-75, -13, 'oak'], [-55, -13, 'maple'], [-120, -16, 'oak'], [0, -13, 'locust', 0.55], [19.5, 28, 'linden'], [19.5, 52, 'linden'], [19.5, 76, 'linden'], [19.5, 104, 'linden'],
    [-66, 31, 'maple'], [-41, 34, 'pear'], [-62, 41, 'oak'], [-35, 45, 'locust'], [-70, 49, 'pear'], [-146, 40, 'maple'], [-150, 75, 'oak']);
  const near = new Group(); near.name = 'lynn_near';
  addBufs(near, B);
  for (const m of near.children) if ([M.conc, M.mulch, M.lsign, M.glass, M.glassC, M.soffit, M.soffitW].includes(m.material)) m.castShadow = false;
  const props = new Group(); props.name = 'lynn_props';
  props.add(...inst(PROTO, MATS, PROTO.lamp, lamps), ...inst(PROTO, MATS, PROTO.bench, benches));
  const trees = buildWalkTrees({ props: TREES.map(([a, b, sp, s]) => { const q = L(a, b), d = 0.85 + R() * 0.3; return { x: q.x, z: q.z, y: q.y, sp, scale: s ?? d }; }) });
  props.add(trees); near.add(props);
  for (const q of [...lamps, ...TREES.map(([a, b]) => L(a, b))]) solids.push({ poly: [[q.x - 0.25, q.z - 0.25], [q.x + 0.25, q.z - 0.25], [q.x + 0.25, q.z + 0.25], [q.x - 0.25, q.z + 0.25]], baseY: q.y - 0.5, topY: q.y + 3 });

  // ---------------------------------------------------------------- far LOD: per-face prisms with baked bay textures + roofs
  const FM = vetFarMats(), F = bufsFor(FM);
  const farBlock = (ring, y0, y1, mat) => { const w = W(ring); w.forEach((A, i) => { const Bq = w[(i + 1) % w.length], f = makeFace(A, Bq, w), m = typeof mat === 'function' ? mat(f) : mat; fq(m, f, 0, y0, f.L, y1, 0, 1 / 3, 1 / 3.6, y0); }); };
  const north = (f) => { const l0 = fr.L(f.A[0], f.A[1]), l1 = fr.L(f.B[0], f.B[1]); return Math.abs(l0[1] - l1[1]) < 0.5 && l0[1] < 3 ? F.lblank : Math.abs(l0[0] - l1[0]) < 0.5 && l0[0] > 11 ? F.lblank : F.lwall; };
  lift(F, BS, () => {
    for (const bl of LYNN) {
      const y0 = bl.n ? -1 : -1;
      farBlock(bl.ring, y0, bl.top, bl.id === 'NE' ? north : ['HOSP', 'HVEST', 'RW1', 'RW2'].includes(bl.id) ? F.plain : F.lwall);
      if (bl.roof !== false) fillPoly(bl.roofMat === 'roofL' ? F.roofL : F.roof, W(bl.ring), bl.top - 0.3, 0.25);
    }
    hipRoof(F.tile, null, fr, -20.3, -5.3, 48, 96, 9.4, 13.0, { over: 0.8, pitch: 0.43 }); hipRoof(F.tile, null, fr, -20.3, -5.3, 96, 122.6, 6.0, 8.9, { over: 0.7, pitch: 0.43 });
    hipRoof(F.tile, null, fr, -123.7, -113.5, 124.4, 131, 3.6, 20, { over: 0.6, pitch: 0.5 });
    const O = [-18.8, 5.3, 8.2, 31.8]; hipRoof(F.tile, F.glass, fr, O[0], O[1], O[2], O[3], N(11.3), N(13.9), { over: 0, pitch: 0.45 });
    farBlock(RI(-18, 4.5, 9, 31), N(9.4), N(11.3), F.lblank);
    farBlock(RI(-90, -40, 8, 15), N(9.1), N(12.8), F.plain); fillPoly(F.roof, W(RI(-90, -40, 8, 15)), N(12.8), 0.25);
  });
  lift(F, BV, () => {
    for (const bl of VPTH) { farBlock(bl.ring, -1, bl.top, F.vwall); if (bl.roof !== false) fillPoly(F.roofL, W(bl.ring), bl.top - 0.3, 0.25); }
    hipRoof(F.tile, null, fr, -150.4, -117.6, -9, 9.6, 9.6, 30, { over: 1.1, pitch: 0.38, soffit: F.roofW });
    hipRoof(F.tile, null, fr, -143.1, -125.1, 9.6, 32.0, 8.2, 30, { over: 0.8, pitch: 0.34 });
  });
  for (const bl of [VPRB, VA1, VA2]) lift(F, bl.base, () => { farBlock(bl.ring, -1, bl.top, bl === VPRB ? F.lwall : F.plain); fillPoly(F.roof, W(bl.ring), bl.top - 0.3, 0.25); });
  const far = new Group(); far.name = 'lynn_far'; addBufs(far, F);

  // ---------------------------------------------------------------- assemble
  const group = new Group(); group.name = ID;
  group.add(near, far);
  const forceFar = typeof location !== 'undefined' && new URLSearchParams(location.search).get('far') === '1';
  far.visible = forceFar; near.visible = !forceFar;
  if (!forceFar) group.add(lodPump(near, far, fr.P(...CL), FAR, (cam, isFar) => { if (!isFar && trees.update) trees.update(cam); }));
  const stats = { tris: triCount(near), trisFar: triCount(far), draws: drawCount(near), drawsFar: drawCount(far), split: { trees: triCount(trees), props: triCount(props), top: Object.entries(B).map(([k, b]) => [k, b.tris]).sort((p, q) => q[1] - p[1]).slice(0, 8) }, base: { BS, BN, BV } };
  const v = fr.P(28, -24);
  return {
    id: ID, replaces: ['relation/12710221', 'way/301832118', 'relation/12710222', 'way/301832119'], group, solids, clear, noGrass,
    view: { x: v[0], z: v[1] }, terrainAware: true, update() {}, stats,
  };
}
