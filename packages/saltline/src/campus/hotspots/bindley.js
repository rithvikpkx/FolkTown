// world: Bindley Bioscience Center (BBC), 2005, Discovery Park's life-science lab, Purdue GIS buildingidlong 126, OSM way/159752220.
// Pale silver aluminium rainscreen like its twin Birck (lib/alt-dorms-w-disco.js), but boxier: a three-storey north office block with
// three projecting window bays and a round stair drum, a tall dark slate slab marking the glass entrance lobby, the main door on the
// EAST side under a flat canopy (walk way/1033653849 from the cycleway), the east office wing with a long curtain wall, a rounded
// blank volume at its south end, the lab block behind a 13.5 m perimeter screen with a louvred penthouse and white flues, a glass
// gallery on the west looking at Birck's yard, the skybridge to Birck (drawn by birck.js up to x -806; the stub is here), and the
// south lab block with a white roof, its plant core, a covered walk on the east and docks on the west.
// build() -> contract object. Reference in reference/alt/bindley/ (sources.txt; academic-core worktree):
//  - cb126-0 (north-east, high), cb126-1..4 (entrance slab, east wing curtain, west glass gallery, south), fl-7154964198 and
//    fl-7332032480 (entrance from the north-east), fl-10897488636 (east wing).
// Measured from the OSM ring, the Indiana 2023 ortho and USGS 3DEP LiDAR (data/raw/alt-dorms-w/lidar-disco.npz): north block 10.8 m,
// wings 10.9 m, slab 13.2 m, lab screen 13.5 m with the roof inside at 10.8 m, penthouse 14.7 m, south core 13.5 m (units 14.2 m),
// rounded volume 10.2 m, entrance canopy and covered walk 4.0 m.
import { kit, farTex } from './lib/g5-farwest-kit.js';
import { nightPaneGlass } from './lib/glass.js';
import { std } from './lib/common.js';
import { agwMats } from './lib/alt-dorms-w-ag-west.js';
import { NOTREES, discoMats, silverTex, skin, glassWall, poleLamp, signWall, letterMat, walkIn, replantD } from './lib/alt-dorms-w-disco.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/bindley.json';

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const arc = (cx, cz, r, a0, a1, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });

const PN = [[-805.8, 456.2], [-787.5, 456.2], [-787.5, 457], [-782.4, 457], [-782.4, 466.2], [-804.6, 466.2], [-804.6, 460.1], [-805.8, 460.1]];
const BAYS = [[-804.5, -800.7], [-798.8, -794.8], [-792.9, -788.9]]; // projecting window bays on the north face, z 455.5 .. 456.2
const DRUM = [-785, 457, 2.2];
const SL = rect(-780.3, 452.7, -779.6, 461.8); // dark slate slab
const BXW = rect(-782.4, 454.2, -780.3, 461.8), BXE = rect(-779.6, 454.3, -777.8, 461.8), LOBBY = rect(-782.4, 461.8, -779.6, 466.2);
const VE = rect(-779.6, 463.1, -776, 466.2); // east entrance vestibule
const EW = [[-781, 466.2], [-779.7, 466.2], [-779.7, 468], [-777.2, 468], [-777.2, 469.9], [-776.5, 469.9], [-776.5, 503.1], [-777.5, 503.1], [-777.5, 504.7], [-781, 504.7]];
const SED = [[-781, 504.7], [-775, 504.7], ...arc(-775, 506.2, 1.5, -Math.PI / 2, 0).slice(1), ...arc(-775, 512.3, 1.5, 0, Math.PI / 2).slice(0, -1), [-775, 513.8], [-781, 513.8]];
const WW = [[-808.3, 464.6], [-804.6, 464.6], [-804.6, 466.2], [-805.5, 466.2], [-805.5, 505.6], [-808.4, 505.6], [-808.4, 504.4], [-809.6, 504.4], [-809.8, 465.9], [-808.2, 465.7]];
const LAB = [[-805.5, 466.2], [-781, 466.2], [-781, 511], [-804.3, 511], [-804.3, 505.6], [-805.5, 505.6]];
const PH = rect(-805.2, 491.5, -790, 505.5); // louvred penthouse
const LK = rect(-804.2, 511, -781, 513.9);
const SB = [[-804.2, 513.9], [-782.8, 513.9], [-782.5, 530.3], [-783.1, 530.4], [-783.1, 543.8], [-784, 543.8], [-784, 545.8], [-784.6, 545.8], [-784.6, 547], [-786.5, 547], [-786.4, 549.6], [-787.3, 549.6], [-787.3, 548.1], [-792.8, 548.1], [-792.8, 549.6], [-795.5, 549.6], [-795.5, 551.3], [-808.1, 551.3], [-808.1, 548], [-809.3, 548], [-809.4, 523.1], [-805.9, 523.1], [-805.9, 519.3], [-802.3, 519.3], [-802.3, 513.9]];
const SBC = rect(-804, 520.5, -789.5, 540.5);
const VS = rect(-782.7, 513.8, -777.9, 517.8); // south-east vestibule at the covered walk
const BRIDGE = rect(-806.1, 509.8, -804.2, 513.9); // stub of Birck's skybridge (birck.js draws x -843.3 .. -806)

const CLEAR = [[-819, 446.5], [-769, 446.5], [-769, 556.5], [-819, 556.5]];

export async function build() {
  const glass = nightPaneGlass(std({ vertexColors: true, roughness: 0.16, metalness: 0.3, envMapIntensity: 0.65 }), 'bindley');
  glass.userData.kgNight.uKgLit.value = 0.1; // world: fewer warm-lit panes at dusk so the glass reads reflective
  const K = kit('bindley', {
    ...agwMats(), ...discoMats(),
    // world: polish, bright brushed aluminium (fl-7154964198, cb126-2) in place of the kit's blue-grey, paler trim to match
    silverL: std({ map: silverTex([216, 220, 226], 5), roughness: 0.5, metalness: 0.08, emissive: 0x1e2024 }),
    pil: std({ color: 0xc6cacf, roughness: 0.45, metalness: 0.15 }), mull: std({ color: 0xd0d3d6, roughness: 0.3, metalness: 0.5 }),
    cap: std({ color: 0xcbcfd3, roughness: 0.45, metalness: 0.15 }),
    farB: std({ color: 0xc6c9cc, roughness: 0.5, metalness: 0.2 }),
    farS: std({ map: farTex({ wall: '#c6c9cc', win: '#4a6274', frame: '#d4d7da', bay: 6.5, storey: 5, ww: 4.2, wh: 2.2, sill: 1.0, speckle: false }), roughness: 0.5, metalness: 0.2 }),
    farG: std({ map: farTex({ wall: '#cdd0d3', win: '#5a7486', frame: '#cdd0d3', bay: 1.5, storey: 1.2, ww: 1.4, wh: 1.1, sill: 0.05, speckle: false }), roughness: 0.2, metalness: 0.5 }),
    // world: polish, sky-reflective glass (half-metal blue panes; r stays under the night shader's 0.45 blind test)
    glass,
    slate: std({ map: silverTex([66, 68, 70], 11), roughness: 0.7, metalness: 0.1 }),
    roofW: std({ color: 0xe4e4e0, roughness: 0.9 }),
    signT: letterMat([['BINDLEY BIOSCIENCE CENTER', 'bold 66px Helvetica, Arial, sans-serif', 0.4]], { w: 1400, h: 380, color: '#ece6d6' }),
    membrane: std({ color: 0xb4b5b2, roughness: 0.95 }),
    mulch: std({ color: 0x3e2c20, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  }, { FAR: 250 });
  const { B, F } = K;
  const mid = (f) => f.P(f.L / 2, 0, 0);
  const sOf = (f, x, z) => f.at(x, z);
  const span = (f, x0, z0, x1, z1) => { const a = sOf(f, x0, z0), b = sOf(f, x1, z1); return [Math.min(a, b), Math.max(a, b)]; };
  // ground-floor ribbon groups for the south block faces (rows above come from the piece; docks would clash with a ground row)
  const ribs = (f, y0, y1, gw = 4.2, bay = 6.5, m = 1.2) => { const n = Math.max(0, Math.floor((f.L - 2 * m - gw + bay) / bay)), st = f.L / 2 - ((n - 1) * bay + gw) / 2; return Array.from({ length: n }, (_, i) => ({ s0: st + i * bay, y0, s1: st + i * bay + gw, y1, t: 'rib' })); };
  const louvreBand = (y0, y1, minL = 20) => (f, c0) => (f.L > minL && c0 < y0 ? [{ s0: 1.0, y0, s1: f.L - 1.0, y1, t: 'louvre' }] : []);
  const glassT = [0.24, 0.34, 0.46]; // world: polish, blue-grey (half-metal, so the env probe's brick does not mirror in as orange)
  const pieces = [
    { ring: PN, top: 10.8, kind: 'panel', mat: 'silverL', rows: [],
      ops: (f) => (f.n[0] < -0.9 && mid(f)[2] > 460.5 ? (() => { const [a, b] = span(f, -804.6, 461.4, -804.6, 463.2); return [{ s0: a, y0: 0, s1: b, y1: 2.6, t: 'door', canopy: 1.2 }, { s0: a - 0.3, y0: 4.4, s1: b + 0.3, y1: 9.6, t: 'curtain', row: 1.3, bay: 1.2 }]; })() : []) },
    { ring: SL, top: 13.2, kind: 'blank', mat: 'slate', cop: 'cap' },
    { ring: BXW, top: 10.9, kind: 'glass', gbay: 1.4, grow: 1.2, band: 0.6, tint: glassT, blinds: 0, bandMat: 'silverL' },
    { ring: BXE, top: 10.9, kind: 'glass', gbay: 1.25, grow: 1.25, band: 0.6, tint: glassT, blinds: 0, bandMat: 'silverL' },
    { ring: LOBBY, top: 10.9, kind: 'glass', gbay: 1.4, grow: 1.5, band: 0.6, tint: glassT, blinds: 0, bandMat: 'silverL' },
    { ring: EW, top: 10.9, kind: 'panel', mat: 'silverL', rows: [],
      ops: (f) => { if (!(f.n[0] > 0.9 && f.L > 20)) return []; const [a, b] = span(f, -776.5, 476, -776.5, 502.4), [c, d] = span(f, -776.5, 471.5, -776.5, 472.7); return [{ s0: a, y0: 0.6, s1: b, y1: 10.0, t: 'curtain', row: 1.8, bay: 1.55, tint: glassT }, { s0: c, y0: 0.6, s1: d, y1: 10.0, t: 'curtain', row: 1.8, bay: 1.2, tint: glassT }]; },
      extra: (f) => { if (!(f.n[0] > 0.9 && f.L > 20)) return; const [a, b] = span(f, -776.5, 476, -776.5, 502.4); for (const y of [3.5, 7.1]) K.blk(B.silverL, f, a, y, b, y + 0.5, -0.15, 0.06, 1 / 3, 1 / 3); } },
    { ring: SED, top: 10.2, kind: 'blank', mat: 'silverL' },
    { ring: WW, top: 10.9, kind: 'glass', gbay: 1.55, grow: 1.3, band: 0.7, tint: glassT, blinds: 0, bandMat: 'silverL' },
    { ring: LAB, top: 13.5, roofY: 10.8, kind: 'blank', mat: 'silverL', ops: louvreBand(11.3, 13.0) },
    { ring: LK, top: 10.9, kind: 'panel', mat: 'silverL', rows: [[1.0, 3.0], [4.6, 6.6], [8.0, 9.8]] },
    { ring: SB, top: 10.9, kind: 'panel', mat: 'silverL', roof: 'roofW', rows: [[4.6, 6.6], [8.0, 9.8]],
      ops: (f) => {
        if (f.n[0] < -0.9 && f.L > 20) return [{ s0: 4, y0: 0, s1: 7.5, y1: 4.2, t: 'dock' }, { s0: 9, y0: 0, s1: 12.5, y1: 4.2, t: 'dock' }, { s0: 15, y0: 0, s1: 16.1, y1: 2.3, t: 'steel', canopy: true }, ...ribs({ L: f.L - 17 }, 1.0, 3.0).map((o) => ({ ...o, s0: o.s0 + 17, s1: o.s1 + 17 }))];
        if (f.n[0] < -0.9 && mid(f)[2] > 548) return [{ s0: f.L / 2 - 0.55, y0: 0, s1: f.L / 2 + 0.55, y1: 2.3, t: 'steel' }];
        return f.L > 8 ? ribs(f, 1.0, 3.0) : [];
      } },
    { ring: SBC, top: 13.5, kind: 'blank', mat: 'silverL', ops: louvreBand(11.3, 13.0, 10) },
  ];
  skin(K, pieces);

  // ---------------------------------------------------------------- north face: three projecting window bays and the round stair drum
  for (const [x0, x1] of BAYS) {
    const z0 = 455.5, z1 = 456.2, top = 10.2, f = K.face([x0, z0], [x1, z0], [0, -1]), L = f.L, m = 0.45;
    const holes = [[m, 0.7, L - m, 3.7], [m, 4.5, L - m, 9.4]], cols = Math.max(2, Math.round((L - 2 * m) / 1.1));
    K.wall(B.silverL, f, 0, -0.3, L, top, holes, 1 / 3, 1 / 3);
    K.win(f, m, 0.7, L - m, 3.7, { dep: 0.14, reveal: B.cap, frame: B.mull, fw: 0.07, cols, rows: [3.1], tint: glassT, blinds: 0, flatFrame: true });
    K.win(f, m, 4.5, L - m, 9.4, { dep: 0.14, reveal: B.cap, frame: B.mull, fw: 0.07, cols, rows: [7.0], tint: glassT, blinds: 0, flatFrame: true });
    for (const [x, n] of [[x0, [-1, 0]], [x1, [1, 0]]]) K.wall(B.silverL, K.face([x, z0], [x, z1], n), 0, -0.3, z1 - z0, top, [], 1 / 3, 1 / 3);
    K.box(B.cap, x0 - 0.05, top, z0 - 0.05, x1 + 0.05, top + 0.15, z1);
    K.box(F.farS, x0, 0, z0, x1, top + 0.15, z1, 1 / 5);
  }
  {
    const [cx, cz, r] = DRUM, n = 16;
    for (let i = 0; i < n; i++) { // silver drum with uvs (K.cyl has none), a slot window up the stair
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, u0 = (a0 * r) / 3, u1 = (a1 * r) / 3, P = (a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
      const slot = i === 11 || i === 12; // facing north-west
      if (slot) { B.silverL.q(P(a1, -0.3), P(a0, -0.3), P(a0, 0.8), P(a1, 0.8), 1, 1, [[u1, 0], [u0, 0], [u0, 0.37], [u1, 0.37]]); B.glass.q(P(a1, 0.8), P(a0, 0.8), P(a0, 7.2), P(a1, 7.2), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]], glassT); B.silverL.q(P(a1, 7.2), P(a0, 7.2), P(a0, 7.6), P(a1, 7.6), 1, 1, [[u1, 2.4], [u0, 2.4], [u0, 2.53], [u1, 2.53]]); }
      else B.silverL.q(P(a1, -0.3), P(a0, -0.3), P(a0, 7.6), P(a1, 7.6), 1, 1, [[u1, -0.1], [u0, -0.1], [u0, 2.53], [u1, 2.53]]);
    }
    K.cyl(B.cap, cx, cz, r + 0.06, 7.6, 7.75, n);
    K.box(B.silverL, cx - 2.3, 7.75, cz - 2.3, cx + 2.3, 10.5, cz + 2.3, 1 / 3); // panel box on top of the drum (cb126-0)
    K.box(B.cap, cx - 2.35, 10.5, cz - 2.35, cx + 2.35, 10.65, cz + 2.35);
    K.cyl(F.farB, cx, cz, r, 0, 7.6, 8); K.box(F.farB, cx - 2.3, 7.6, cz - 2.3, cx + 2.3, 10.6, cz + 2.3);
  }
  // dark slot frame on the east face of the glass box beside the slab (fl-7154964198)
  {
    const f = K.face([-777.8, 454.3], [-777.8, 461.8], [1, 0]);
    K.blk(B.silverL, f, 0.7, 6.3, f.L - 1.4, 8.9, 0, 0.55, 1 / 3, 1 / 3);
    K.quad(B.dark, f, 1.5, 8.15, f.L - 1.9, 8.5, 0.56); K.quad(B.dark, f, 1.0, 6.7, 1.2, 8.5, 0.56); // slot windows in the frame
  }

  // ---------------------------------------------------------------- east entrance vestibule under a flat canopy, south-east vestibule
  const vest = (ring, h, doorN, skip) => {
    for (const f of K.ringFaces(ring, 0.2)) {
      if (skip(f)) continue;
      const door = doorN(f), c = f.L / 2;
      K.curtain(f, 0, 0, f.L, h, { dep: 0, xs: door ? [0, c - 0.95, c, c + 0.95, f.L] : undefined, bay: 1.1, rows: [2.5], mbuf: B.mull, mw: 0.09, md: 0.12, tint: [0.36, 0.38, 0.37], blinds: 0 });
      K.quad(F.farG, f, 0, 0, f.L, h, 0, 1 / 1.5, 1 / 1.2);
      if (door) { for (const s of [c - 0.15, c + 0.15]) K.blk(B.steel, f, s - 0.02, 0.95, s + 0.02, 1.95, 0.02, 0.07); K.blk(B.mull, f, c - 1.0, 2.38, c + 1.0, 2.62, -0.02, 0.1); }
    }
    K.flatRoof(ring, h, { ph: 0.35, t: 0.2, cop: 'cap' });
    K.fillPoly(B.floorL, ring, 0.03, 0.5);
  };
  vest(VE, 3.6, (f) => f.n[0] > 0.9, (f) => f.n[0] < -0.9);
  vest(VS, 3.6, (f) => f.n[1] > 0.9, (f) => f.n[0] < -0.9 || f.n[1] < -0.9);
  K.box(B.cap, -776.2, 3.7, 461.6, -773, 4.0, 467.8); // entrance canopy, 4.0 m in the LiDAR
  K.box(F.farB, -776.2, 3.7, 461.6, -773, 4.0, 467.8);
  for (const z of [462.0, 467.4]) K.cyl(B.cap, -773.35, z, 0.1, 0, 3.7, 8);
  // covered walk along the south block (LiDAR 4.0 m strip x -782 .. -779, z 516 .. 531)
  K.box(B.cap, -782.5, 3.6, 517.8, -778.3, 3.9, 531); K.box(F.farB, -782.5, 3.6, 517.8, -778.3, 3.9, 531);
  for (const z of [521.0, 525.4, 530.6]) K.cyl(B.cap, -778.55, z, 0.1, 0, 3.6, 8);

  // ---------------------------------------------------------------- skybridge stub to Birck (same build-up as birck.js)
  {
    const [x0, z0] = BRIDGE[0], [x1, z1] = BRIDGE[2];
    K.box(B.silver, x0, 4.5, z0, x1, 5.4, z1, 1 / 3); K.box(B.silver, x0, 10.4, z0, x1, 11.3, z1, 1 / 3);
    K.fillPoly(B.membrane, rect(x0, z0 + 0.25, x1, z1 - 0.25), 11.32, 0.5);
    for (const f of [K.face([x0, z0], [x1, z0], [0, -1]), K.face([x0, z1], [x1, z1], [0, 1])]) glassWall(K, f, 0, 5.4, f.L, 10.4, { bay: 1.55, row: 1.25, tint: glassT, blinds: 0 });
    K.prism(F.farG, BRIDGE, 4.5, 11.3, 1 / 1.5, 1 / 1.2, { bottom: true });
  }

  // ---------------------------------------------------------------- roofs: louvred penthouse with white flues, air handlers on the lab and south core
  K.prism(B.silverL, PH, 10.8, 14.7, 1 / 3, 1 / 3, { topBuf: B.membrane });
  for (const f of K.ringFaces(PH, 0.2)) { K.quad(B.dark, f, 0.8, 11.9, f.L - 0.8, 13.9, 0.01); for (let y = 11.95; y < 13.85; y += 0.16) K.blk(B.cap, f, 0.8, y, f.L - 0.8, y + 0.07, 0.01, 0.09); }
  K.box(B.cap, -805.3, 14.7, 491.4, -789.9, 14.85, 505.6);
  K.box(F.farB, -805.2, 10.8, 491.5, -790, 14.8, 505.5);
  for (const [x, z] of [[-801, 498.8], [-795, 498.8]]) { K.cyl(B.duct, x, z, 0.38, 14.85, 18.2, 10); K.cyl(B.iron, x, z, 0.42, 17.9, 18.2, 10); K.cyl(F.farB, x, z, 0.38, 14.8, 18.2, 6); }
  const unit = (x0, z0, x1, z1, y1, y0) => { K.box(B.unit, x0, y0, z0, x1, y1 - 0.12, z1); K.box(B.cap, x0 - 0.05, y1 - 0.12, z0 - 0.05, x1 + 0.05, y1, z1 + 0.05); K.box(F.farB, x0, y0, z0, x1, y1, z1); };
  unit(-800, 470, -793, 475, 12.6, 10.8); unit(-788, 478, -784, 486, 12.4, 10.8); unit(-801, 478, -797, 484, 12.2, 10.8);
  unit(-801, 524, -795, 530, 14.2, 12.8); unit(-794, 532, -790.5, 538, 14.0, 12.8);
  for (const [x, z] of [[-786, 470.5], [-786, 500]]) { K.cyl(B.unit, x, z, 0.8, 10.8, 11.9, 10); K.cyl(B.iron, x, z, 0.66, 11.9, 12.0, 10); }
  unit(-807.6, 470, -806.2, 478, 11.9, 10.9); // on the west gallery

  // ---------------------------------------------------------------- site: walks, aprons, beds, sign, lamps, benches, racks
  const paths = [
    [[-776, 464.7], [-766.7, 464.7]],
    [[-804.6, 462.9], [-809.2, 463.3], [-814, 466.7], [-817.2, 469.4], [-820.4, 472.9]],
    [[-822.7, 444.1], [-821.5, 453.9], [-820.5, 456.3], [-818.5, 458.7], [-814.8, 461.1], [-809.2, 463.3]],
    [[-779.3, 517.8], [-779.2, 537.3], [-779.3, 551.7], [-779.3, 558]],
    [[-779.2, 537.3], [-766.9, 537.3]],
    [[-779.3, 551.7], [-766.9, 551.7]],
    [[-808.1, 550.3], [-817.7, 550.4], [-823.3, 550.6]],
  ];
  for (const p of paths) walkIn(K, p, 2.2, CLEAR);
  const APR = [[-776, 461], [-768.5, 461], [-768.5, 468.3], [-776, 468.3]], APW = [[-809, 460.4], [-804.6, 460.4], [-804.6, 464.2], [-809, 464.2]];
  K.fillPoly(B.conc, APR, 0.055, 0.3); K.fillPoly(B.conc, APW, 0.055, 0.3);
  const APD = rect(-817.5, 523.5, -809.4, 539);
  K.fillPoly(B.conc, APD, 0.045, 0.3); // dock apron on the west
  {
    const bedE = [[-776.3, 476], [-773.6, 476], [-773.6, 503], [-776.3, 503]], bedN = [[-805.5, 453.1], [-788.2, 453.1], [-788.2, 455.3], [-805.5, 455.3]];
    K.fillPoly(B.mulch, bedE, 0.035, 0.5); K.fillPoly(B.mulch, bedN, 0.035, 0.5);
    const sh = []; for (let z = 477; z < 502.5; z += 1.25) sh.push([-775, z]); for (let x = -804.8; x < -788.5; x += 1.3) sh.push([x, 454.25]);
    K.shrubs(sh, 0.38, 0.55);
  }
  signWall(K, -772.4, 472.4, -Math.PI / 2, 8.5, 2.3, 'signT'); // corten sign wall left of the door (fl-7154964198, cb126-0)
  for (const [x, z, a] of [[-768.6, 458, 0], [-768.6, 480, 0], [-768.6, 500, 0], [-768.6, 520, 0], [-768.6, 540, 0], [-797, 449.5, 1.57], [-812, 457.5, 1.57], [-812, 530, 0]]) poleLamp(K, x, z, a);
  for (const [x, z, a] of [[-770.8, 459.6, Math.PI / 2], [-770.8, 478.6, Math.PI / 2]]) K.bench(x, z, a);
  for (let i = 0; i < 5; i++) K.rack(-776.0 + i * 0.95, 459.4, 0);

  const solids = [PN, SL, BXW, BXE, LOBBY, VE, EW, SED, WW, LAB, LK, SB, SBC, VS, ...BAYS.map(([x0, x1]) => rect(x0, 455.5, x1, 456.2)), arc(DRUM[0], DRUM[1], DRUM[2], 0, Math.PI * 2, 8).slice(0, -1)];
  const trees = NOTREES ? [] : replantD(K, CLEAR, [...solids, APR, APW, APD, BRIDGE], { gap: 2.5, paths });
  const h = K.finish({ solids, centre: [-792, 502], trees, stats: {} });
  h.treeBounds = 'real'; // world: canopies would stretch the loader flatten over the south slope (trec.js precedent)
  const vx = -745, vz = 430, tx = -790, tz = 480;
  // room-kit ground floor from the plan (auto mode): the east vestibule, the south-east vestibule at the covered walk and the west door open
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, clear: [CLEAR], replaces: ['way/159752220'] }, { auto: true, stoops: false });
}
