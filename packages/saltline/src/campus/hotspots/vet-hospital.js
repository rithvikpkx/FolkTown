// Hotspot `vet-hospital` (academic-eng): the David and Bonnie Brunner Purdue Veterinary Medical Hospital complex (2022, Flad
// Architects; OSM way/1106726513, unnamed there) plus the older outliers of the vet campus south of Lynn Hall: the Animal Disease
// Diagnostic Laboratory (way/301832273), the Veterinary Medicine Isolation Facility (way/301832274) and the Animal Holding Facility
// (way/301832276). build(G, zone) -> { id, replaces, group, solids, clear, noGrass, view, terrainAware, update, stats }.
// Plan: OSM rings in the town street grid (lib/alt-academic-eng-vet-kit.js vframe([0, 800], 1.4): a = metres east, b = metres
// south), split into axis-aligned blocks. Brunner from the Flad / Pepper Construction photos (reference/alt/lynn/brunner-*.jpg):
// red brick with a limestone base, a limestone band at the ground-floor head and a limestone frieze under deep dark eaves on
// metal brackets, tall narrow windows, red tile hip roofs (hip-on-flat over the deep 2-storey blocks, with white exhaust stacks
// and plant on the flats), two glazed links, Entrance B (storefront, thin bronze canopy, stone sign panel, big 2nd-floor window)
// facing the west garden (pavers, beds, pergola, memorial pier, tall black lamps), the limestone ground floor along the parking
// face, 1-storey clinic/service wings with overhead doors and lower 1.5-storey red tile wings to the south. The 2018 LiDAR predates
// the building: heights are read from the photos (eave ~10.2 m, ridge-flats ~12.6 m). Two terrain datums: the north (entrance)
// group and the south group a step lower; both pads are flattened. ADDL from the Purdue ASC photo (brown brick, ribbon windows,
// brown mansard band, hip-roofed entrance vestibule). VMIF / AHF: no photos, plain brick service sheds.
// LOD: near (< FAR m from the plan centre) full detail; far a cheap massing with baked facade textures (?far=1 forces it).
import { Group } from 'three';
import { lodPump } from './lib/g7-extras-kit.js';
import { MATS, PROTO } from '../env/furniture.js';
import { buildWalkTrees } from '../env/trees.js';
import { triCount, drawCount, addBufs, inst, rng, hipRoof, textQuad } from './lib/alt-academic-eng-bhee-kit.js';
import {
  vframe, lbox, lift, drape, densify, vetMats, bufsFor, vetFarMats, storefront, canopy, downpipe, hipRect, brackets, rooftop, massing,
  KB, KS, fq, fBox, vCyl, blob, fillPoly, makeFace, steelWindow, reveals,
} from './lib/alt-academic-eng-vet-kit.js';

const ID = 'vet-hospital';
const fr = vframe([0, 800], 1.4);
const FAR = 320, CL = [90, 95];
const RI = (a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];

// Brunner, north (entrance-level) group
const NB = [
  { id: 'A', top: 10.2, par: 0, roof: false, ring: RI(50.1, 88.1, 1.8, 19.4) },
  { id: 'AL', top: 9.0, par: 0.6, roofMat: 'roofL', ring: RI(65.7, 88, 19.4, 24.7) },
  { id: 'B', top: 10.2, par: 0, roof: false, ring: RI(65.3, 93.5, 24.7, 68.5) },
  { id: 'BL', top: 9.0, par: 0.6, roofMat: 'roofL', ring: RI(69.4, 87.8, 68.5, 71.1) },
  { id: 'C', top: 10.2, par: 0, roof: false, ring: RI(62.5, 89.6, 71.1, 92.1) },
  { id: 'D', top: 10.2, par: 0, roof: false, ring: RI(38, 101.2, 92.1, 118.9) },
  { id: 'W1', top: 4.9, par: 0.7, roofMat: 'roofL', ring: [[12, 93.7], [38, 93.7], [38, 105.2], [15.2, 105.2], [15.3, 100.2], [12, 100.2]] },
];
// Brunner, south group (clinic / service wings, a step lower)
const SB = [
  { id: 'E1', top: 5.0, par: 0.7, ring: RI(101.2, 121.4, 94.7, 115.8) },
  { id: 'N1', top: 4.9, par: 0.7, ring: RI(57.5, 66.7, 118.9, 129.5) },
  { id: 'N2', top: 4.9, par: 0.7, ring: RI(66.7, 94.6, 118.9, 146.8) },
  { id: 'N3', top: 4.9, par: 0.7, ring: [[94.6, 118.9], [101.2, 118.9], [101.2, 115.8], [122.4, 115.8], [122.4, 135.8], [102.9, 135.8], [102.9, 131.8], [94.6, 131.8]] },
  { id: 'N4', top: 4.9, par: 0.7, ring: RI(122.4, 143.5, 115.8, 125.2) },
  { id: 'ST', top: 4.6, par: 0.7, ring: RI(122.4, 134.7, 125.2, 163.3) },
  { id: 'F', top: 7.6, par: 0, roof: false, ring: RI(102.9, 122.4, 135.8, 171.3) },
  { id: 'G', top: 7.6, par: 0, roof: false, ring: RI(143.5, 162.8, 114.7, 165.6) },
  { id: 'S1', top: 7.6, par: 0, roof: false, ring: RI(39.3, 57.5, 118.9, 172) },
  { id: 'S2', top: 7.6, par: 0, roof: false, ring: RI(38.7, 64.3, 172, 187.3) },
];
// red tile roofs: [block, eave over, cap (null = full hip), pitch]
const ROOFS = { A: [2.0, 12.6], B: [2.0, 12.6], C: [2.0, null], D: [2.0, 12.6], F: [1.6, null], G: [1.6, 9.6], S1: [1.6, null], S2: [1.6, null] };
const rectOf = (bl) => { const a = bl.ring.map((p) => p[0]), b = bl.ring.map((p) => p[1]); return [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)]; };
// collision / far rects (L-shaped rings split)
const SOL_N = [['A', RI(50.1, 88.1, 1.8, 19.4)], ['AL', RI(65.7, 88, 19.4, 24.7)], ['B', RI(65.3, 93.5, 24.7, 68.5)], ['BL', RI(69.4, 87.8, 68.5, 71.1)],
  ['C', RI(62.5, 89.6, 71.1, 92.1)], ['D', RI(38, 101.2, 92.1, 118.9)], ['W1', RI(12, 38, 93.7, 100.2)], ['W1', RI(15.2, 38, 100.2, 105.2)]];
const SOL_S = [['E1', RI(101.2, 121.4, 94.7, 115.8)], ['N1', RI(57.5, 66.7, 118.9, 129.5)], ['N2', RI(66.7, 94.6, 118.9, 146.8)], ['N3', RI(94.6, 101.2, 118.9, 131.8)],
  ['N3', RI(101.2, 122.4, 115.8, 135.8)], ['N4', RI(122.4, 143.5, 115.8, 125.2)], ['ST', RI(122.4, 134.7, 125.2, 163.3)], ['F', RI(102.9, 122.4, 135.8, 171.3)],
  ['G', RI(143.5, 162.8, 114.7, 165.6)], ['S1', RI(39.3, 57.5, 118.9, 172)], ['S2', RI(38.7, 64.3, 172, 187.3)]];
// ADDL (1979-ish), VMIF, AHF
const AD = { id: 'AD', top: 12.6, par: 0.9, ring: [[-175.2, 183.7], [-175.2, 220.1], [-178.6, 220.1], [-178.5, 230.4], [-174.7, 230.4], [-174.7, 254.5], [-162, 254.6], [-162, 258.3],
  [-139.7, 258.4], [-139.7, 236.4], [-146.5, 236.4], [-146.4, 184.1], [-148.6, 184.1], [-148.6, 183.7]] };
const VS = { id: 'VS', top: 3.6, par: 0, roof: false, ring: RI(-158, -148.6, 180.4, 183.7) };
const SOL_AD = [RI(-175.2, -146.4, 183.7, 236.4), RI(-178.6, -175.2, 220.1, 230.4), RI(-174.7, -162, 236.4, 254.5), RI(-162, -139.7, 236.4, 258.4)];
const VM = { id: 'VM', top: 5.6, par: 0.7, ring: [[-103.7, 225], [-103.8, 240], [-89.8, 240], [-89.7, 245.1], [-78.9, 245.1], [-78.9, 239.9], [-61.9, 239.9], [-61.8, 225]] };
const SOL_VM = [RI(-103.7, -61.9, 225, 240), RI(-89.8, -78.9, 240, 245.1)];
const AH = { id: 'AH', top: 5.0, par: 0.7, ring: [[-26.9, 145.5], [-26.9, 174.4], [-29.9, 174.5], [-30, 180.1], [-12.8, 180.2], [-12.8, 181.7], [-2.9, 181.7], [-2.9, 186.1], [-6, 186.1], [-6, 200.2],
  [-19.6, 200.2], [-19.6, 219.5], [10.9, 219.7], [11.1, 145.6]] };
const SOL_AH = [RI(-26.9, 11, 145.5, 174.4), RI(-30, 11, 174.4, 180.2), RI(-12.8, 11, 180.2, 186.1), RI(-6, 11, 186.1, 200.2), RI(-19.6, 11, 200.2, 219.6)];

export async function build(G) {
  const R = rng(2022);
  // finer shrub: a tight cluster of 4 small blobs (leafy, lumpy silhouette instead of one faceted rock)
  const bush = (buf, x, z, r) => { for (let i = 0; i < 4; i++) { const t = R() * 6.283, d = r * 0.42 * R(), s = r * (0.5 + R() * 0.16); blob(buf, [x + Math.cos(t) * d, s * 0.8 + r * 0.18 * (i % 2), z + Math.sin(t) * d], s, s * 0.85, s, R); } };
  const T = G && G.terrain && !G.terrain.flat ? G.terrain : null;
  const H = (x, z) => (T ? T.heightAt(x, z) : 0);
  const W = (ring) => ring.map(([a, b]) => fr.P(a, b));
  const W3 = (a, b, y) => { const p = fr.P(a, b); return [p[0], y, p[1]]; };
  const grow = (r, d) => RI(r[0][0] - d, r[1][0] + d, r[0][1] - d, r[2][1] + d);
  // datums (from the pre-construction terrain), then level the pads: south first, the north group last (it wins at the seam)
  const BBn = T ? T.footprintBaseY(W(RI(50, 94, 2, 92))) : 0;
  const BBs = T ? T.footprintBaseY(W(RI(38, 163, 120, 187))) : 0;
  const dz = Math.max(0, Math.min(4, BBn - BBs));
  if (T?.flattenPoly) {
    for (const [, r] of SOL_S) T.flattenPoly(W(grow(r, 1.5)), BBs, 5);
    for (const [id, r] of SOL_N) if (id !== 'W1') T.flattenPoly(W(grow(r, 1.5)), BBn, 5);
  }
  const M = vetMats(), B = bufsFor(M);
  const WB = { glass: B.glass, frame: B.frame, rev: B.bbrick, sill: B.stone };
  const WS = { glass: B.glass, frame: B.frame, rev: B.stone, sill: B.stone };
  const WA = { glass: B.glass, frame: B.bronze, rev: B.lbrick, sill: B.stone };
  const clear = [], noGrass = [], solids = [];
  const ovDoors = (inf, every = 14) => { const L = inf.s1 - inf.s0, n = Math.floor(L / every), out = []; for (let k = 0; k < n; k++) { const c = inf.s0 + (L * (k + 0.5)) / n; out.push([c - 1.8, inf.gMax + 0.05, c + 1.8, inf.gMax + 3.6]); } return out; };
  const drawOv = (inf, mat, doors) => { for (const h of doors) { reveals(mat, inf.f, h[0], h[1], h[2], h[3], 0.2, 0, KB); fq(B.louvre, inf.f, h[0], h[1], h[2], h[3], -0.2, 0.5, 2); fBox(B.dmetal, inf.f, h[0] - 0.12, h[2] + 0.12, 0, 0.12, h[3], h[3] + 0.3); } };
  const pipes = (inf, y1) => { if (inf.s1 - inf.s0 > 12) for (const s of [inf.s0 + 0.35, inf.s1 - 0.35]) downpipe(B.dmetal, inf.f, s, -0.3, y1, 0.1); };

  // ---------------------------------------------------------------- Brunner facades
  const tallRows = [[1.2, 3.7, { rows: 2 }], [5.4, 8.1, { rows: 3 }]];
  const tallBands = [[-0.5, 0.9, 0.06], [4.0, 4.3, 0.06], [8.55, 10.2, 0.05]];
  const trims = (inf, wins) => { for (const w of wins) if (w[2] - w[0] < 2) { fBox(B.stone, inf.f, w[0] - 0.12, w[2] + 0.12, -0.02, 0.07, w[3], w[3] + (w[1] > 5 ? 0.3 : 0.2), KS); } };
  const tall = (o = {}) => ({ mat: B.bbrick, W: WB, rows: tallRows, bay: 3.3, ww: 1.3, margin: 1.4, win: { cols: 1, rows: 2, dep: 0.2, sill: 0.12 }, bands: tallBands, cope: 0, ...o,
    after: (inf, wins) => { if (o.after) o.after(inf, wins); trims(inf, wins); } });
  const link = () => ({ mat: B.bbrick, rows: [], cope: 0.3, bands: [[-0.5, 0.4, 0.06]],
    holes: (inf) => [[inf.s0 + 0.15, Math.max(0.45, inf.gMax + 0.05), inf.s1 - 0.15, inf.top - 0.75]],
    after: (inf) => storefront(B, inf.f, inf.s0 + 0.15, inf.s1 - 0.15, Math.max(0.45, inf.gMax + 0.05), inf.top - 0.75, { dep: 0.2, mul: 1.5, yt: 4.5, glass: B.glass, revMat: B.stone, revK: KS }) });
  const SVC = { N2: 's', ST: 'e', N4: 's', E1: 'e', N3: 'e' };
  const one = (info) => {
    const id = info.block.id, doors = SVC[id] === info.dir ? ovDoors(info) : [];
    return { mat: B.bbrick, W: WB, rows: [[1.2, 3.4, { rows: 2 }]], bay: 3.6, ww: 1.3, margin: 1.2, win: { cols: 1, rows: 2, dep: 0.18, sill: 0 }, bands: [[-0.5, 0.9, 0.06]], cope: 0.3,
      winOk: (inf, c) => !doors.some((h) => c > h[0] - 1.6 && c < h[2] + 1.6), holes: () => doors, after: (inf) => drawOv(inf, B.bbrick, doors) };
  };
  const wing = () => ({ mat: B.bbrick, W: WB, rows: [[1.2, 4.4, { rows: 2 }]], bay: 3.6, ww: 1.3, margin: 1.4, win: { cols: 1, rows: 2, dep: 0.2, sill: 0 },
    bands: [[-0.5, 0.9, 0.06], [4.6, 4.9, 0.06], [7.0, 7.6, 0.05]], cope: 0, after: (inf) => pipes(inf, 7.0) });
  const north = (info) => {
    const id = info.block.id, d = info.dir, m = (info.s0 + info.s1) / 2;
    if (id === 'AL' || id === 'BL') return link();
    if (id === 'W1') return one(info);
    if (id === 'A' && d === 'n') { // name sign over the ground floor, Entrance A near the east end
      const sd = info.s0 + 6.5;
      return tall({ winOk: (inf, c, y0) => !(y0 < 4 && Math.abs(c - sd) < 3.2), holes: () => [[sd - 1.8, 0.05, sd + 1.8, 3.1]],
        after: (inf) => {
          const f = inf.f; pipes(inf, 10.0);
          storefront(B, f, sd - 1.8, sd + 1.8, 0.05, 3.1, { dep: 0.3, mul: 1.2, yt: 2.5, door: [sd - 0.9, sd + 0.9], revMat: B.stone, revK: KS });
          canopy(B, f, sd - 2.3, sd + 2.3, 3.2, 1.3, { t: 0.16, mat: B.bronze });
          fBox(B.stone, f, m - 7, m + 7, -0.02, 0.1, 4.45, 5.25, KS); textQuad(B.sBrun, f, m, 13.4, 4.52, 5.18, 0.105);
          fBox(B.stone, f, sd - 1.9, sd + 1.9, -0.02, 0.08, 3.45, 3.95, KS); textQuad(B.sEntA, f, sd, 3.3, 3.5, 3.9, 0.085);
        } });
    }
    if (id === 'A' && d === 'w') { // central pair of wide windows
      return tall({ winOk: (inf, c) => Math.abs(c - m) > 2.8, holes: () => [[m - 1.7, 1.2, m + 1.7, 3.7], [m - 1.7, 5.4, m + 1.7, 8.1]],
        after: (inf) => { pipes(inf, 10.0); for (const [y0, y1] of [[1.2, 3.7], [5.4, 8.1]]) steelWindow(WB, inf.f, m - 1.7, m + 1.7, y0, y1, { cols: 3, rows: 2, dep: 0.22, sill: 0, revK: KB }); } });
    }
    if (id === 'B' && d === 'w') { // limestone ground floor along the parking, wide windows
      return tall({ rows: [[1.0, 3.7, { cols: 3, rows: 2, bay: 4.4, ww: 3.0 }], [5.4, 8.1, { rows: 3 }]], bands: [[-0.5, 1.0, 0.08], [1.0, 3.7, 0.08], [3.7, 4.3, 0.1], [8.55, 10.2, 0.05]],
        win: { cols: 1, rows: 2, dep: 0.25, sill: 0 }, W: WS, after: (inf) => pipes(inf, 10.0) });
    }
    if (id === 'C' && d === 'w') { // Entrance B
      return tall({ winOk: (inf, c) => Math.abs(c - m) > 5.4, holes: () => [[m - 4.0, 0.05, m + 4.0, 3.4], [m - 3.6, 5.0, m + 3.6, 8.2]],
        after: (inf) => {
          const f = inf.f;
          storefront(B, f, m - 4.0, m + 4.0, 0.05, 3.4, { dep: 0.35, mul: 1.35, yt: 2.7, door: [m - 1.4, m + 1.4], revMat: B.stone, revK: KS });
          canopy(B, f, m - 4.6, m + 4.6, 3.45, 1.4, { t: 0.18, mat: B.bronze });
          fBox(B.stone, f, m - 4.3, m + 4.3, -0.02, 0.1, 3.63, 4.5, KS); textQuad(B.sEntB, f, m, 5.6, 3.72, 4.42, 0.105);
          steelWindow(WS, f, m - 3.6, m + 3.6, 5.0, 8.2, { cols: 6, rows: 3, dep: 0.3, sill: 0, revK: KS });
          for (const [s0, s1] of [[m - 4.2, m - 3.6], [m + 3.6, m + 4.2]]) fBox(B.stone, f, s0, s1, -0.02, 0.12, 4.5, 8.55, KS);
          fBox(B.stone, f, m - 4.2, m + 4.2, -0.02, 0.12, 4.5, 5.0, KS);
        } });
    }
    return tall({ after: (inf) => pipes(inf, 10.0) });
  };
  const south = (info) => (['F', 'G', 'S1', 'S2'].includes(info.block.id) ? wing() : one(info));
  for (const bl of NB) bl.spec = north;
  for (const bl of SB) bl.spec = south;
  const ghost = (bl, dy) => ({ id: 'g' + bl.id, ring: bl.ring, top: bl.top + dy, par: 0, roof: false, spec: { wall: false } });
  const tile = (bl, B0, y0) => {
    const [over, cap] = ROOFS[bl.id], [a0, a1, b0, b1] = rectOf(bl);
    const r = hipRect(B, fr, a0, a1, b0, b1, y0, cap ?? 40, { over, pitch: 0.38, tile: B.tile, flat: B.roofL, soffit: B.soffit, fasMat: B.dmetal });
    brackets(B.dmetal, fr, a0, a1, b0, b1, y0, over, 3.3);
    if (cap) { const e = r.e - over + 1; rooftop(B, fr, R, a0 + e, a1 - e, b0 + e, b1 - e, r.top, Math.max(2, Math.round(((a1 - a0) * (b1 - b0)) / 260)), { stacks: 3, big: 1.2 }); }
    return r;
  };
  const gN = (x, z) => H(x, z) - BBn, gS = (x, z) => H(x, z) - BBs;
  lift(B, BBn, () => {
    massing(B, fr, [...NB, ...SB.map((b) => ghost(b, -dz))], { ground: gN, step: 1 });
    for (const id of ['A', 'B', 'C', 'D']) tile(NB.find((b) => b.id === id), B, 10.2);
  });
  lift(B, BBs, () => {
    massing(B, fr, [...SB, ...NB.filter((b) => ['D', 'C', 'W1'].includes(b.id)).map((b) => ghost(b, dz))], { ground: gS, step: 1.2 });
    for (const id of ['F', 'G', 'S1', 'S2']) tile(SB.find((b) => b.id === id), B, 7.6);
    rooftop(B, fr, R, 70, 92, 121, 144, 4.2, 4, { stacks: 2 }); rooftop(B, fr, R, 104, 120, 98, 113, 4.3, 3); rooftop(B, fr, R, 124, 141, 117, 123, 4.2, 2, { stacks: 1 });
  });
  for (const [id, r] of SOL_N) { const bl = NB.find((q) => q.id === id); solids.push({ poly: W(r), baseY: BBn - 1.5, topY: BBn + bl.top + (ROOFS[id] ? 2.4 : 0) }); }
  for (const [id, r] of SOL_S) { const bl = SB.find((q) => q.id === id); solids.push({ poly: W(r), baseY: BBs - 1.5, topY: BBs + bl.top + (ROOFS[id] ? 3 : 0) }); }

  // ---------------------------------------------------------------- ADDL
  const BA = T ? T.footprintBaseY(W(AD.ring)) : 0, gA = (x, z) => H(x, z) - BA;
  AD.spec = (info) => ({
    mat: B.lbrick, W: WA, rows: [[1.0, 2.4], [5.0, 6.4], [8.8, 10.2]], bay: 5.2, ww: 3.0, margin: 1.5, win: { cols: 3, rows: 1, dep: 0.18, sill: 0.08 }, bands: [[3.7, 3.95, 0.06]], cope: 0,
    after: (inf) => {
      const f = inf.f; fBox(B.soffit, f, inf.s0 - 0.3, inf.s1 + 0.3, -0.05, 0.4, 11.55, 12.6, 1);
    },
  });
  VS.spec = (info) => (info.dir !== 'n' ? { mat: B.lbrick, rows: [], cope: 0, bands: [[-0.5, 0.5, 0.05]] } : {
    mat: B.lbrick, rows: [], cope: 0, holes: (inf) => [[inf.s0 + 0.8, 0.05, inf.s1 - 0.8, 2.9]],
    after: (inf) => { const mm = (inf.s0 + inf.s1) / 2; storefront(B, inf.f, inf.s0 + 0.8, inf.s1 - 0.8, 0.05, 2.9, { dep: 0.3, mul: 1.3, yt: 2.3, door: [mm - 0.9, mm + 0.9], frame: B.bronze, revMat: B.lbrick }); },
  });
  lift(B, BA, () => {
    massing(B, fr, [AD, VS], { ground: gA, step: 1.2 });
    hipRect(B, fr, -158, -148.6, 180.4, 183.7, 3.6, 30, { over: 1.4, pitch: 0.4, tile: B.soffit, soffit: B.soffitW, fasMat: B.white });
    lbox(B.lbrick, fr, -170, -152, 196, 226, 11.7, 15.0, KB); lbox(B.soffit, fr, -170.2, -151.8, 195.8, 226.2, 14.4, 15.2, 1);
    rooftop(B, fr, R, -172, -150, 228, 252, 11.7, 4, { stacks: 2 }); rooftop(B, fr, R, -160, -142, 238, 256, 11.7, 2);
  });
  for (const r of SOL_AD) solids.push({ poly: W(r), baseY: BA - 1.5, topY: BA + 12.6 });
  solids.push({ poly: W(VS.ring), baseY: BA - 1.5, topY: BA + 5 });

  // ---------------------------------------------------------------- VMIF / AHF (no photos: plain brick service sheds)
  for (const [bl, sol, dd] of [[VM, SOL_VM, 'n'], [AH, SOL_AH, 'w']]) {
    const base = T ? T.footprintBaseY(W(bl.ring)) : 0; bl.base = base;
    bl.spec = (info) => {
      const doors = info.dir === dd && info.s1 - info.s0 > 20 ? ovDoors(info, 18) : [];
      return { mat: B.abrick, W: WB, rows: [[1.6, 2.7, { rows: 1 }]], bay: 7, ww: 1.6, margin: 2, win: { cols: 2, rows: 1, dep: 0.15, sill: 0.08 }, bands: [[-0.5, 0.3, 0.04]], cope: 0.22,
        winOk: (inf, c) => !doors.some((h) => c > h[0] - 2 && c < h[2] + 2), holes: () => doors, after: (inf) => drawOv(inf, B.abrick, doors) };
    };
    lift(B, base, () => {
      massing(B, fr, [bl], { ground: (x, z) => H(x, z) - base, step: 1.5 });
      const [a0, a1, b0, b1] = rectOf(sol[0].length ? { ring: sol[0] } : bl);
      rooftop(B, fr, R, a0 + 3, a1 - 3, b0 + 3, b1 - 3, bl.top - 0.7, 3, { stacks: 1 });
    });
    for (const r of sol) solids.push({ poly: W(r), baseY: base - 1.5, topY: base + bl.top });
  }

  // ---------------------------------------------------------------- site (draped on the terrain)
  const site = (r) => { const w = W(r); clear.push(w); noGrass.push(w); return w; };
  const pave = (r, mat, y = 0.05) => { const w = W(r); fillPoly(mat, densify(w, 1.5, true), y, 0.25); return w; };
  const lamps = [], benches = [], TREES = [];
  drape(B, H, () => {
    // west garden in front of Entrance B
    site(RI(20, 62.5, 72, 92));
    pave(RI(22, 62.4, 79.8, 83.4), B.paver, 0.06); pave(RI(44, 56, 76.5, 86.7), B.paver, 0.07); pave(RI(29, 31, 71, 92), B.conc, 0.055);
    pave(RI(50, 61, 86.7, 91), B.gravel, 0.05);
    for (const r of [RI(23, 28.6, 74, 79.3), RI(31.4, 43, 74, 79.3), RI(23, 28.6, 84, 90), RI(31.4, 43, 84, 90), RI(57, 62, 72.5, 79.3)]) {
      pave(r, B.mulch, 0.045);
      const [a0, a1, b0, b1] = [r[0][0], r[1][0], r[0][1], r[2][1]];
      for (let a = a0 + 0.7; a < a1 - 0.4; a += 0.75 + R() * 0.3) for (const b of [b0 + 0.8, b1 - 0.8]) { const p = fr.P(a, b + (R() - 0.5) * 0.5), rr = 0.34 + R() * 0.14; bush(R() < 0.6 ? B.shrub : B.shrub2, p[0], p[1], rr); }
      for (let k = 0; k < 4; k++) { const p = fr.P(a0 + 1 + R() * (a1 - a0 - 2), (b0 + b1) / 2 + (R() - 0.5)), rr = 0.35 + R() * 0.15; blob(R() < 0.5 ? B.flower : B.flower2, [p[0], rr * 0.55, p[1]], rr, rr * 0.55, rr, R); }
    }
    // pergola (black steel) over the gravel court, memorial pier
    for (const a of [50.6, 55.5, 60.4]) for (const b of [87.2, 90.6]) lbox(B.black, fr, a - 0.1, a + 0.1, b - 0.1, b + 0.1, 0, 3.0);
    for (const b of [87.2, 90.6]) lbox(B.black, fr, 50.2, 60.8, b - 0.09, b + 0.09, 2.85, 3.15);
    for (let a = 50.6; a <= 60.5; a += 0.7) lbox(B.black, fr, a - 0.04, a + 0.04, 86.8, 91.0, 3.15, 3.27);
    lbox(B.bbrick, fr, 43.6, 44.6, 87.6, 88.6, -0.2, 1.7, KB); lbox(B.stone, fr, 43.5, 44.7, 87.5, 88.7, 1.7, 1.85, KS);
    // walk + lamps along the limestone parking face of B, foundation bed along A north, walk to Entrance A
    site(RI(61.6, 65.3, 19.4, 71.1)); pave(RI(61.6, 65.3, 19.4, 71.1), B.conc, 0.05);
    site(RI(50.1, 88.1, -0.6, 1.8)); pave(RI(50.1, 88.1, -0.6, 1.8), B.mulch, 0.05);
    for (let a = 51; a < 87.5; a += 0.8 + R() * 0.3) { if (Math.abs(a - 56.6) < 2.6) continue; const p = fr.P(a, 0.6 + (R() - 0.5) * 0.4), rr = 0.36 + R() * 0.12; bush(R() < 0.55 ? B.shrub : B.shrub2, p[0], p[1], rr); }
    site(RI(54.2, 59.0, -7, 1.8)); pave(RI(54.2, 59.0, -7, 1.8), B.conc, 0.06);
    // ADDL entrance walk + beds
    site(RI(-155, -151.6, 141, 180.4)); pave(RI(-155, -151.6, 141, 180.4), B.conc, 0.05);
    // low monument sign by the walk (brick base, limestone cap, stone name panel facing the service road)
    { const r = RI(-162.2, -157.8, 158.6, 159.3), fS = makeFace(fr.P(-162.2, 158.6), fr.P(-157.8, 158.6), W(r));
      lbox(B.lbrick, fr, -162.2, -157.8, 158.6, 159.3, -0.3, 0.55, KB); lbox(B.stone, fr, -162.3, -157.7, 158.5, 159.4, 0.55, 0.65, KS);
      lbox(B.stone, fr, -162.0, -158.0, 158.75, 159.15, 0.65, 1.35, KS); textQuad(B.sAddl, fS, fS.L / 2, 3.9, 0.72, 1.28, -0.14);
      site(RI(-163, -157, 157.8, 160.2)); pave(RI(-163, -157, 157.8, 160.2), B.mulch, 0.05); }
    for (const r of [RI(-162, -158, 176, 183.7), RI(-148.6, -144.5, 176, 183.7)]) { site(r); pave(r, B.mulch, 0.05); for (let k = 0; k < 15; k++) { const p = fr.P(r[0][0] + 0.6 + R() * 2.8, r[0][1] + 0.6 + R() * 6.4), rr = 0.34 + R() * 0.12; bush(B.shrub2, p[0], p[1], rr); } }
  });
  // furniture + trees (world y from the terrain)
  const L = (a, b, extra = {}) => { const p = fr.P(a, b); return { x: p[0], z: p[1], y: H(p[0], p[1]), ...extra }; };
  const yawA = Math.atan2(-(fr.P(1, 0)[1] - fr.P(0, 0)[1]), fr.P(1, 0)[0] - fr.P(0, 0)[0]);
  for (const a of [30, 40, 50]) lamps.push(L(a, 78.5), L(a, 84.7));
  for (let b = 28; b <= 66; b += 12.5) lamps.push(L(62.3, b));
  lamps.push(L(53.6, -6), L(59.6, -6), L(-156, 160), L(-150.6, 160));
  for (const [a, b, y] of [[46, 76.0, 0], [52, 76.0, 0], [46, 87.2, Math.PI], [36, 79.0, 0], [36, 84.2, Math.PI]]) benches.push(L(a, b, { yaw: yawA + y }));
  // young columnar garden trees and young street trees north of block A (photos: brunner-entrance-plaza, brunner-corner-dusk)
  TREES.push([25, 76.6, 'pear', 0.72], [41, 76.6, 'pear', 0.72], [25, 87, 'pear', 0.72], [41, 87, 'pear', 0.72], [59.5, 76, 'pear', 0.72], [18, 72, 'maple'], [18, 92, 'oak'],
    [52, -6.5, 'pear', 0.6], [70, -6.5, 'linden', 0.42], [84, -6.5, 'pear', 0.6], [98.5, 32, 'linden'], [98.5, 52, 'linden'], [98.5, 72, 'pear'],
    [-165, 168, 'maple'], [-140, 172, 'oak'], [-133, 200, 'locust'], [-110, 220, 'oak'], [-40, 160, 'maple'], [18, 160, 'oak']);
  const near = new Group(); near.name = 'vet_hospital_near';
  addBufs(near, B);
  for (const m of near.children) if ([M.conc, M.mulch, M.paver, M.gravel, M.glass, M.glassC, M.soffit, M.soffitW, M.sEntB, M.sEntA, M.sBrun, M.sAddl].includes(m.material)) m.castShadow = false;
  const props = new Group(); props.name = 'vet_hospital_props';
  props.add(...inst(PROTO, MATS, PROTO.lamp, lamps), ...inst(PROTO, MATS, PROTO.bench, benches));
  const trees = buildWalkTrees({ props: TREES.map(([a, b, sp, s]) => { const q = L(a, b), d = sp === 'linden' ? 0.55 : 0.85 + R() * 0.3; return { x: q.x, z: q.z, y: q.y, sp, scale: s ?? d }; }) });
  props.add(trees); near.add(props);
  for (const q of [...lamps, ...TREES.map(([a, b]) => L(a, b))]) solids.push({ poly: [[q.x - 0.25, q.z - 0.25], [q.x + 0.25, q.z - 0.25], [q.x + 0.25, q.z + 0.25], [q.x - 0.25, q.z + 0.25]], baseY: q.y - 0.5, topY: q.y + 3 });

  // ---------------------------------------------------------------- far LOD: per-face prisms with baked bay textures + roofs
  const FM = vetFarMats(), F = bufsFor(FM);
  const farBlock = (ring, y0, y1, mat, st = 3.6) => { const w = W(ring); w.forEach((A, i) => { const Bq = w[(i + 1) % w.length], f = makeFace(A, Bq, w); fq(mat, f, 0, y0, f.L, y1, 0, 1 / 3.2, 1 / st, y0); }); };
  const farRoof = (bl, y0) => { const [over, cap] = ROOFS[bl.id], [a0, a1, b0, b1] = rectOf(bl); hipRoof(F.tile, cap ? F.roofL : null, fr, a0, a1, b0, b1, y0, cap ?? 40, { over, pitch: 0.38, soffit: F.soffit }); };
  lift(F, BBn, () => {
    for (const bl of NB) {
      farBlock(bl.ring, -1, bl.top, bl.id === 'AL' || bl.id === 'BL' ? F.glass : bl.id === 'W1' ? F.bwall : F.bwall, 5.0);
      if (ROOFS[bl.id]) farRoof(bl, bl.top); else fillPoly(F.roofL, W(bl.ring), bl.top - 0.3, 0.25);
    }
  });
  lift(F, BBs, () => {
    for (const bl of SB) { farBlock(bl.ring, -1, bl.top, F.bwall, 5.0); if (ROOFS[bl.id]) farRoof(bl, bl.top); else fillPoly(F.roof, W(bl.ring), bl.top - 0.3, 0.25); }
  });
  lift(F, BA, () => { farBlock(AD.ring, -1, 12.6, F.awall, 4.0); fillPoly(F.roof, W(AD.ring), 12.3, 0.25); farBlock(VS.ring, -1, 3.6, F.awall, 4.0); hipRoof(F.soffit, null, fr, -158, -148.6, 180.4, 183.7, 3.6, 30, { over: 1.4, pitch: 0.4 }); });
  for (const bl of [VM, AH]) lift(F, bl.base, () => { farBlock(bl.ring, -1, bl.top, F.plain, 3); fillPoly(F.roof, W(bl.ring), bl.top - 0.3, 0.25); });
  const far = new Group(); far.name = 'vet_hospital_far'; addBufs(far, F);

  // ---------------------------------------------------------------- assemble
  const group = new Group(); group.name = ID;
  group.add(near, far);
  const forceFar = typeof location !== 'undefined' && new URLSearchParams(location.search).get('far') === '1';
  far.visible = forceFar; near.visible = !forceFar;
  if (!forceFar) group.add(lodPump(near, far, fr.P(...CL), FAR, (cam, isFar) => { if (!isFar && trees.update) trees.update(cam); }));
  const stats = { tris: triCount(near), trisFar: triCount(far), draws: drawCount(near), drawsFar: drawCount(far), split: { trees: triCount(trees), props: triCount(props), top: Object.entries(B).map(([k, b]) => [k, b.tris]).sort((p, q) => q[1] - p[1]).slice(0, 8) }, base: { BBn, BBs, dz, BA } };
  const v = fr.P(30, 82);
  return {
    id: ID, replaces: ['way/1106726513', 'way/301832273', 'way/301832274', 'way/301832276'], group, solids, clear, noGrass,
    view: { x: v[0], z: v[1] }, terrainAware: true, update() {}, stats,
  };
}
