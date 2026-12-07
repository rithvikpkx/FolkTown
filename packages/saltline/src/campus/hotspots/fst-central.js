// First Street Towers Central (FSTC, 2009, RATIO Architects; 1250 First St): the community-centre building of the complex. A shallow U
// open to First Street: six-storey gabled wing heads north and south at both ends, gabled cross-arms east and west, a five-storey mid bar
// (ridge along x) with a full-height limestone bay under a tall cross gable on both faces, glazed stair slots at the inner corners, and a
// one-storey brick community base across both courts: on the north an arcade of stone-framed loggias either side of the segmental-arched
// limestone portal with "First Street Towers" in metal letters on the parapet; on the south seven stone-framed openings onto the big lawn.
// References: reference/alt/fst/ (exponent-stock3 (portal, sign, bay), arch142 + earch2935 (north court 2009), exponent-stock2 (south
// elevation), yt-OEPbsImJV9I-fstc-arcade, yt-oObMxUOxhfo-ratio-portal, housing-fstc-north-entrance, flickr-studentlife-48712066906),
// Purdue GIS footprint (gis.fstc) and USGS 3DEP LiDAR (data/raw/alt-dorms-w/lidar-fst.npz): eaves 19.1 m, wing ridges 23.0, mid-bar ridge
// 22.85, cross gable eave 20.6 / ridge 25.9, stair connectors 18.4, community base roofs 5.6-6.1, north canopy ledges 3.8.
import { kit } from './lib/g5-farwest-kit.js';
import { fstMats, fstKit, mirror } from './lib/alt-dorms-w-fst.js';
import { westSite, signTex, SU, SV } from './lib/alt-dorms-w-modern.js';
import { std } from './lib/common.js';
import { brickTex } from './lib/alt-dorms-w-tudor.js';
import { fernMat, ferns, leafyShrubs } from './lib/alt-dorms-w-fh.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/fst-central.json';

const AX = -888.6, T = 19.1, FL = [0, 3.85, 6.85, 9.85, 12.85, 15.85];
const WN = { y0: 5.6, f0: 2, peek: true }, UP = { y0: 5.6 }, HD = { plain: true, flank: [-3.35, 3.35] }, HN = { sw: 0.85 }; // HN: north heads carry one limestone strip of tall single windows (flickr-48712066906)
// plan (GIS-checked, hand-squared); the tag of vertex i describes edge i -> i+1 (see lib header)
const RING = [
  [-918.6, 240.05, 'h', HN], [-908.15, 240.05, 'w'], [-908.15, 253.6, 'w', UP], [-908.15, 257.3, 'w', WN], [-892.8, 257.3, 'bay', { bayTop: 19.4 }],
  [-884.3, 257.3, 'w', WN], [-869.1, 257.3, 'w', UP], [-869.1, 253.6, 'w'], [-869.1, 240.1, 'h', HN], [-858.63, 240.1, 'w'], [-858.63, 250.4, 'w'],
  [-851.6, 250.4, 'a'], [-851.6, 260.9, 'w'], [-861.0, 260.9, 's', { top: 18.4 }], [-861.0, 264.55, 's', { top: 18.4, door: true }], [-864.7, 264.55, 'w'],
  [-864.7, 277.35, 'h', HD], [-875.1, 277.35, 'w', UP], [-875.1, 269.5, 'w', WN], [-884.3, 269.5, 'bay', { bayTop: 19.4 }], [-892.8, 269.5, 'w', WN],
  [-902.27, 269.5, 'w', UP], [-902.27, 277.35, 'h', HD], [-912.7, 277.35, 'w'], [-912.7, 264.6, 's', { top: 18.4, door: true }], [-916.3, 264.6, 's', { top: 18.4 }],
  [-916.3, 260.8, 'w'], [-925.7, 260.8, 'a'], [-925.7, 250.3, 'w'], [-918.6, 250.3, 'w'],
];
const WEST = {
  blocks: [
    { r: [-918.6, 240.05, -908.15, 260.8], ax: 'z', top: T, ridge: 23.0, ends: { N: 'g', S: 'h' }, gwin: { N: false } }, // west wing, north head gable
    { r: [-925.7, 250.3, -913.4, 260.8], ax: 'x', top: T, ridge: 23.0, ends: { W: 'g' }, gwin: { W: false } }, // west cross-arm
    { r: [-912.7, 257.3, -902.27, 277.35], ax: 'z', top: T, ridge: 23.0, ends: { S: 'g', N: 'h' }, gwin: { S: false } }, // south-west head
  ],
  flats: [{ r: [-916.3, 260.8, -912.7, 264.6], y: 17.85, ph: 0.55 }], // stair connector
  vents: [[-921.5, 253.5], [-915.5, 244.5], [-905.5, 272.0], [-910.0, 266.0]],
};
const EAST = mirror(WEST, 'x', AX);
const SPEC = {
  top: T, ring: RING,
  blocks: [
    ...WEST.blocks, ...EAST.blocks,
    { r: [-907.5, 257.3, -869.7, 269.5], ax: 'x', top: T, ridge: 22.85 }, // mid bar, runs into both heads
    { r: [-893.55, 257.3, -883.55, 269.5], ax: 'z', top: 20.6, ridge: 25.9, ends: { N: 'g', S: 'g' }, gwin: { N: { w: 0.85, h: 1.35, y: 0.55 }, S: { w: 0.85, h: 1.35, y: 0.55 } } },
  ],
  flats: [...WEST.flats, ...EAST.flats],
  bays: [{ c: [AX + 0.05, 257.3], n: [0, -1], hw: 4.25, sd: 1.0, y0: 5.6, top: 19.4, peek: true }, { c: [AX + 0.05, 269.5], n: [0, 1], hw: 4.25, sd: 1.0, y0: 5.6, top: 19.4, peek: true }],
  walls: [{ a: [-893.55, 257.3], b: [-893.55, 269.5], n: [-1, 0], y0: 18.2, top: 20.6 }, { a: [-883.55, 257.3], b: [-883.55, 269.5], n: [1, 0], y0: 18.2, top: 20.6 }],
  vents: [...WEST.vents, ...EAST.vents, [-900.0, 260.5], [-877.0, 266.5]],
  // dark bronze downspouts: gable-face corners of all four heads, and one window bay out from either side of the north bay (flickr-48712066906, exponent-stock3)
  pipes: [[-918.15, 239.9, T], [-908.6, 239.9, T], [-868.65, 239.95, T], [-859.08, 239.95, T], [-865.15, 277.5, T], [-874.65, 277.5, T], [-902.72, 277.5, T], [-912.25, 277.5, T], [-893.5, 257.15, 18.9], [-883.6, 257.15, 18.9]],
};
const FSTC_SOLID = [[-912.69, 264.65], [-912.71, 277.31], [-905.61, 277.02], [-905.61, 277.33], [-901.52, 277.13], [-901.52, 276.41], [-902.27, 276.41], [-902.26, 273.47], [-894.74, 273.6], [-894.95, 277.14], [-882.41, 277.16], [-882.39, 273.5], [-875.09, 273.52], [-875.1, 276.46], [-875.85, 276.45], [-875.85, 277.18], [-871.75, 277.39], [-871.75, 277.08], [-864.66, 277.4], [-864.71, 264.53], [-861.01, 264.54], [-860.8, 260.9], [-851.58, 260.92], [-851.87, 253.8], [-851.56, 253.8], [-851.56, 250.44], [-859.6, 250.4], [-859.56, 249.35], [-858.65, 249.35], [-858.63, 240.15], [-865.73, 240.44], [-865.73, 240.13], [-869.07, 240.13], [-869.09, 253.3], [-869.92, 253.3], [-869.92, 253.9], [-869.1, 253.91], [-869.1, 257.38], [-882.09, 257.35], [-882.09, 256.95], [-884.4, 256.94], [-884.4, 255.57], [-885.26, 255.57], [-885.26, 256.63], [-888.71, 256.62], [-888.71, 255.56], [-892.76, 255.55], [-892.76, 256.93], [-895.19, 256.92], [-895.19, 257.33], [-908.18, 257.31], [-908.15, 240.06], [-918.59, 240.04], [-918.61, 249.24], [-917.66, 249.26], [-917.7, 250.32], [-925.71, 250.3], [-925.72, 253.66], [-925.41, 253.66], [-925.42, 257.43], [-925.73, 257.43], [-925.73, 260.79], [-916.3, 260.73], [-916.3, 264.44]];
// the north community base (arcade + portal) is not in the GIS footprint (it is a canopy-level structure in the survey): own solids
const N_BASE = [[[-908.15, 253.6], [-894.8, 253.6], [-894.8, 252.6], [-882.4, 252.6], [-882.4, 253.6], [-869.1, 253.6], [-869.1, 257.3], [-908.15, 257.3]]];
// its colliders leave the portal open: the vestibule under the arch, and the passage from the door in its back wall (z 255.3) to
// the room-kit ground floor, whose shell takes the GIS inner-vestibule bump (stair to z 255.55, the plan's vestibule to z 256.62)
const N_SOLID = [
  [[-908.15, 253.6], [-894.8, 253.6], [-894.8, 252.6], [-892.6, 252.6], [-892.6, 255.3], [-888.15, 255.3], [-888.15, 256.62], [-888.71, 256.62], [-888.71, 255.56], [-892.76, 255.55], [-892.76, 256.93], [-895.19, 256.92], [-895.19, 257.33], [-908.18, 257.31]],
  [[-884.6, 252.6], [-882.4, 252.6], [-882.4, 253.6], [-869.1, 253.6], [-869.1, 257.38], [-882.09, 257.35], [-882.09, 256.95], [-884.4, 256.94], [-884.4, 255.57], [-885.26, 255.57], [-885.26, 255.3], [-884.6, 255.3]],
];

// segmental arch points in a face's (s, y) plane, from s = c - hw (springing ys) over the crown yc to c + hw
const arc = (c, hw, ys, yc, n = 14, grow = 0) => {
  const h = yc - ys, R = (hw * hw + h * h) / (2 * h), cy = yc - R, t0 = Math.asin(hw / R), pts = [];
  for (let i = 0; i <= n; i++) { const t = -t0 + (2 * t0 * i) / n; pts.push([c + (R + grow) * Math.sin(t), cy + (R + grow) * Math.cos(t), t]); }
  return pts;
};

// one storey brick base face with stone-framed openings: 'loggia' (recessed to a storefront D back), 'glass' (storefront 0.25 back), 'door'
function baseFace(K, S, f, { top, ops, oh = 3.5, warm = false }) {
  const { B } = K, holes = [], ex = [f.e[0], 0, f.e[1]], nx = [-f.e[0], 0, -f.e[1]];
  const tint = warm ? [0.5, 0.41, 0.28] : [0.15, 0.16, 0.17];
  for (const op of ops) {
    const { s0, s1, type } = op, y1 = op.h ?? oh, D = op.D ?? 2.6, fw = 0.3;
    holes.push([s0, -0.6, s1, y1]);
    K.blk(B.stone, f, s0 - fw, -0.4, s0, y1 + fw, -0.02, 0.08); K.blk(B.stone, f, s1, -0.4, s1 + fw, y1 + fw, -0.02, 0.08); K.blk(B.stone, f, s0, y1, s1, y1 + fw, -0.02, 0.08);
    if (type === 'loggia') {
      S.qd(B.brick2, f.P(s0, -0.4, 0), f.P(s0, -0.4, -D), f.P(s0, y1, -D), f.P(s0, y1, 0), ex);
      S.qd(B.brick2, f.P(s1, -0.4, 0), f.P(s1, -0.4, -D), f.P(s1, y1, -D), f.P(s1, y1, 0), nx);
      S.qd(B.stone, f.P(s0, y1, 0), f.P(s1, y1, 0), f.P(s1, y1, -D), f.P(s0, y1, -D), [0, -1, 0]);
      K.fillPoly(B.conc, [f.P(s0, 0, 0), f.P(s1, 0, 0), f.P(s1, 0, -D), f.P(s0, 0, -D)].map((p) => [p[0], p[2]]), 0.04, 0.3);
      const fb = S.shift(f, -D), m = (s0 + s1) / 2;
      K.curtain(fb, s0, 0, s1, y1, { dep: 0, xs: op.door ? [s0, m - 0.9, m + 0.9, s1] : [s0, m, s1], rows: [2.6], mbuf: B.bronze, mw: 0.07, md: 0.06, reveal: false, tint, blinds: 0 });
      K.blk(B.dark, fb, s0, -0.4, s1, 0.04, -0.3, 0.0);
    } else {
      const d = 0.28; K.win(f, s0, 0, s1, y1, { dep: d, reveal: B.stone, frame: B.bronze, fw: 0.07, fd: 0.05, cols: type === 'door' ? 2 : 3, rows: [2.6], tint, blinds: type === 'door' ? 0 : 0.2 });
      if (type === 'door') for (const s of [(s0 + s1) / 2 - 0.35, (s0 + s1) / 2 + 0.35]) K.blk(B.steel, f, s - 0.2, 1.0, s + 0.2, 1.05, -d + 0.04, -d + 0.1);
      else K.blk(B.dark, f, s0, -0.4, s1, 0.04, -d, -0.02);
    }
  }
  K.wall(B.brick2, f, 0, -0.4, f.L, top, holes, SU, SV);
  // stone plinth between the openings, stone band at the opening heads
  const cuts = ops.map((o) => [o.s0 - 0.3, o.s1 + 0.3]).sort((a, b) => a[0] - b[0]); let s = 0;
  for (const [a, b] of [...cuts, [f.L, f.L]]) { if (a - s > 0.05) K.blk(B.stone, f, s - 0.03, -0.4, a, 0.5, -0.02, 0.04); s = Math.max(s, b); }
  if (F_FAR.has(K)) K.quad(K.F.farB, f, 0, -0.4, f.L, top);
}
const F_FAR = new WeakSet();

export async function build() {
  const M = fstMats({ storey: 3.18, seed: 72, extra: { plum: fernMat({ base: [96, 44, 66], seed: 7 }), plum2: fernMat({ base: [70, 34, 50], seed: 11 }), lobbyW: std({ color: 0xb8976a, emissive: 0x6a4a26, emissiveIntensity: 0.5, roughness: 0.8 }),
      clear: std({ color: 0xa8b4ba, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.4, depthWrite: false }), bush: fernMat({ base: [62, 92, 46], seed: 21 }), brick2: std({ map: brickTex(73, [128, 64, 54]), roughness: 0.92 }), board: std({ map: signTex('First Street Towers', { sub: 'Purdue University Residences', font: 'bold 104px Georgia, "Times New Roman", serif' }), roughness: 0.6 }) } });
  const K = kit('fst-central', M, { FAR: 250 }); leafyShrubs(K); F_FAR.add(K);
  const S = fstKit(K, { floors: FL, slope: 0.745, storey: 3.18 });
  const { B, F } = K;
  S.building(SPEC);

  // ---------------------------------------------------------------- north community base: two arcade flanks + the portal
  const NT = 6.4; // parapet top
  for (const [xa, xb] of [[-908.15, -894.8], [-882.4, -869.1]]) {
    const f = K.face([xa, 253.6], [xb, 253.6], [0, -1]), L = f.L, pitch = (L - 1.0) / 4, w = pitch - 0.85;
    const ops = Array.from({ length: 4 }, (_, i) => { const c = 0.5 + pitch * (i + 0.5); return { s0: c - w / 2, s1: c + w / 2, type: 'loggia', D: 2.55, door: i === 1 || i === 2 }; });
    baseFace(K, S, f, { top: NT, ops, oh: 3.35, warm: true });
    K.blk(B.stone, f, -0.05, 3.62, L + 0.05, 3.86, -0.02, 1.35); K.blk(B.fascia, f, -0.05, 3.55, L + 0.05, 3.62, 1.2, 1.35); // flat canopy ledge (stock3)
    K.flatRoof([[xa, 253.6], [xb, 253.6], [xb, 257.3], [xa, 257.3]], 5.8, { ph: NT - 5.8, t: 0.3, cop: 'stone', copO: 0.06 });
  }
  // portal block: brick face with a segmental-arched limestone opening, vestibule, sign, sconces
  {
    const x0 = -894.8, x1 = -882.4, zf = 252.6, PT = 6.75, f = K.face([x0, zf], [x1, zf], [0, -1]), L = f.L, c = L / 2, hw = 4.0, ys = 3.15, yc = 4.45, D = 2.7, y0 = -0.4;
    const A = arc(c, hw, ys, yc), Ao = arc(c, hw, ys, yc, 14, 0.5);
    S.faceShape(B.brick2, f, [[0, y0], [c - hw - 0.5, y0], [c - hw - 0.5, ys], ...Ao.map(([s, y]) => [s, y]), [c + hw + 0.5, ys], [c + hw + 0.5, y0], [L, y0], [L, PT], [0, PT]]);
    // voussoir band and jamb pilasters (limestone, slightly proud)
    S.faceShape(B.stone, f, [...A.map(([s, y]) => [s, y]), ...Ao.slice().reverse().map(([s, y]) => [s, y])], [], 0.07, 0.5, 0.5);
    for (let i = 0; i + 1 < Ao.length; i++) { const [sa, ya, ta] = Ao[i], [sb, yb, tb] = Ao[i + 1], tm = (ta + tb) / 2; S.qd(B.stone, f.P(sa, ya, 0), f.P(sb, yb, 0), f.P(sb, yb, 0.07), f.P(sa, ya, 0.07), [f.e[0] * Math.sin(tm) + f.n[0] * 0, Math.cos(tm), f.e[1] * Math.sin(tm)]); }
    for (const [sa, sb] of [[c - hw - 0.5, c - hw], [c + hw, c + hw + 0.5]]) K.blk(B.stone, f, sa, y0, sb, ys, -0.02, 0.07);
    K.blk(B.stone, f, c - hw - 0.62, ys - 0.12, c - hw + 0.02, ys + 0.06, -0.02, 0.12); K.blk(B.stone, f, c + hw - 0.02, ys - 0.12, c + hw + 0.62, ys + 0.06, -0.02, 0.12); // imposts
    // arch soffit + jamb reveals (stone)
    for (let i = 0; i + 1 < A.length; i++) { const [sa, ya, ta] = A[i], [sb, yb, tb] = A[i + 1], tm = (ta + tb) / 2; S.qd(B.stone, f.P(sa, ya, 0), f.P(sb, yb, 0), f.P(sb, yb, -D), f.P(sa, ya, -D), [-f.e[0] * Math.sin(tm), -Math.cos(tm), -f.e[1] * Math.sin(tm)]); }
    S.qd(B.stone, f.P(c - hw, y0, 0), f.P(c - hw, y0, -D), f.P(c - hw, ys, -D), f.P(c - hw, ys, 0), [f.e[0], 0, f.e[1]]);
    S.qd(B.stone, f.P(c + hw, y0, 0), f.P(c + hw, y0, -D), f.P(c + hw, ys, -D), f.P(c + hw, ys, 0), [-f.e[0], 0, -f.e[1]]);
    // vestibule back wall: stone, window (left) and door (right, onto the plan's inner vestibule) with a frieze above (stock3, ratio-portal)
    const fb = S.shift(f, -D), wh = [c - hw + 0.55, 0.45, c - 0.35, 2.95], dh = [c + 0.45, 0, c + hw - 0.66, 2.95];
    S.faceShape(B.stone, fb, [[c - hw, y0], [c + hw, y0], [c + hw, ys], ...A.slice().reverse().map(([s, y]) => [s, y]), [c - hw, ys]], [S.rectHole(dh[0], dh[1], dh[2], dh[3]), S.rectHole(wh[0], wh[1], wh[2], wh[3])], 0, 0.5, 0.5);
    // clear storefront glazing (stock3): stone reveals, thin bronze frame, mullions and a transom
    const clearWin = (r, cols, tr) => {
      const [s0, y0w, s1, y1] = r, dep = 0.15, fw = 0.065, g0 = -dep, g1 = -dep + 0.06;
      for (const q of [[s0 - 0.02, y0w, s0, y1], [s1, y0w, s1 + 0.02, y1], [s0, y1, s1, y1 + 0.02], [s0, y0w - 0.02, s1, y0w]]) K.blk(B.stone, fb, q[0], q[1], q[2], q[3], -dep, 0);
      K.quad(B.clear, fb, s0, y0w, s1, y1, -dep + 0.02);
      for (const q of [[s0, y0w, s0 + fw, y1], [s1 - fw, y0w, s1, y1], [s0, y1 - fw, s1, y1], [s0, y0w, s1, y0w + fw * 1.6], [s0, tr - fw / 2, s1, tr + fw / 2]]) K.blk(B.bronze, fb, q[0], q[1], q[2], q[3], g0, g1);
      for (let i = 1; i < cols; i++) { const s = s0 + ((s1 - s0) * i) / cols; K.blk(B.bronze, fb, s - fw / 2, y0w, s + fw / 2, y1, g0, g1); }
      for (let i = 1; i < cols + 1; i++) { const s = s0 + ((s1 - s0) * (i - 0.5)) / cols; K.blk(B.bronze, fb, s - 0.025, tr, s + 0.025, y1, g0, g1 - 0.02); } // transom splits
    };
    // the door is an open doorway: a 1.3 m stone-lined passage to the room-kit shell (z 256.62); the window is backed by warm lit
    // plaster just short of the stair behind it
    for (const q of [[dh[0] - 0.12, 0, dh[0], dh[3]], [dh[2], 0, dh[2] + 0.12, dh[3]], [dh[0] - 0.12, dh[3], dh[2] + 0.12, dh[3] + 0.1]]) K.blk(B.stone, fb, q[0], q[1], q[2], q[3], -1.34, 0);
    clearWin(wh, 2, 2.3);
    K.blk(B.lobbyW, fb, wh[0], wh[1], wh[2], wh[3], -0.24, -0.2);
    K.blk(B.stone, fb, c - hw, 3.0, c + hw, 3.12, 0, 0.08);
    K.fillPoly(B.stone, [f.P(c - hw, 0, 0), f.P(c + hw, 0, 0), f.P(c + hw, 0, -D), f.P(c - hw, 0, -D)].map((p) => [p[0], p[2]]), 0.05, 0.5);
    K.fillPoly(B.stone, [fb.P(dh[0], 0, 0.05), fb.P(dh[2], 0, 0.05), fb.P(dh[2], 0, -1.36), fb.P(dh[0], 0, -1.36)].map((p) => [p[0], p[2]]), 0.05, 0.5);
    // "First Street Towers" individual metal letters on the brick above the arch, sconces either side of the arch
    B.sign.q(f.P(c - 3.35, 5.05, 0.04), f.P(c + 3.35, 5.05, 0.04), f.P(c + 3.35, 5.7, 0.04), f.P(c - 3.35, 5.7, 0.04), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (const s of [c - hw - 1.15, c + hw + 1.15]) { K.blk(B.bronze, f, s - 0.14, 2.2, s + 0.14, 2.62, -0.02, 0.14); K.blk(B.warm, f, s - 0.1, 2.26, s + 0.1, 2.56, 0.14, 0.15); }
    // brick returns and roof (parapet a touch above the flanks)
    for (const [xa, n] of [[x0, [-1, 0]], [x1, [1, 0]]]) { const g = K.face([xa, zf], [xa, 253.6], n); K.wall(B.brick2, g, 0, y0, g.L, PT, [], SU, SV); }
    K.flatRoof([[x0, zf], [x1, zf], [x1, 257.3], [x0, 257.3]], 6.0, { ph: PT - 6.0, t: 0.32, cop: 'stone', copO: 0.06 });
    K.quad(F.farB, f, 0, y0, L, PT);
  }
  // ---------------------------------------------------------------- south community base: seven stone-framed openings (exponent-stock2)
  {
    const xa = -902.27, xb = -875.1, zf = 277.35, f = K.face([xb, zf], [xa, zf], [0, 1]), L = f.L, w = 2.6, pier = 1.1, m = (L - 7 * w - 6 * pier) / 2;
    const ops = Array.from({ length: 7 }, (_, i) => { const s0 = m + i * (w + pier); return { s0, s1: s0 + w, h: 3.6, type: i < 2 || i > 4 ? 'loggia' : i === 3 ? 'door' : 'glass', D: 3.75 }; });
    baseFace(K, S, f, { top: 6.1, ops, oh: 3.6, warm: true });
    K.flatRoof([[xa, 269.5], [xb, 269.5], [xb, zf], [xa, zf]], 5.6, { ph: 0.5, t: 0.3, cop: 'stone', copO: 0.06 });
    for (const x of [-895.6, -881.6]) { K.box(B.coping, x - 0.7, 5.6, 274.6, x + 0.7, 6.35, 275.8); K.box(B.coping, x - 0.8, 6.35, 274.5, x + 0.8, 6.45, 275.9); } // vent hoods
  }
  K.prism(F.farB, N_BASE[0], -0.4, 6.4, 1, 1);

  // ---------------------------------------------------------------- site
  const lamps = [[-905, 229.2], [-872, 229.2], [-899.5, 246.5], [-877.7, 246.5], [-906, 283.5], [-871, 283.5], [-920, 283], [-857, 283], [-930.5, 247], [-846.5, 247]];
  const site = westSite(K, {
    id: 'fst-central', centre: [-888, 258], r: 62, rect: [-940, 220, -836, 330], avoid: [FSTC_SOLID, ...N_SOLID],
    lamps, racks: [[-903.5, 247.6, 0, 5], [-873.7, 247.6, 0, 5], [-915.5, 270.5, Math.PI / 2, 4]],
    benches: [[-899, 281.3, 0], [-878.2, 281.3, 0], [-893.5, 247.3, Math.PI], [-883.7, 247.3, Math.PI]],
  });
  // hedge beds along the north arcade and the south base, round planter at the drive (arch142, exponent-stock2)
  const bed = (x0, z0, x1, z1, gap = 1.2, h = 0.85) => { K.fillPoly(B.mulch, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.04, 0.5); const pts = [], lx = x1 - x0 > z1 - z0; for (let t = (lx ? x0 : z0) + 0.6; t < (lx ? x1 : z1) - 0.3; t += gap) pts.push(lx ? [t, (z0 + z1) / 2] : [(x0 + x1) / 2, t]); ferns(B.bush, pts, { r: 0.7, h: h * 1.1, n: 11, w: 0.6 }); ferns(B.bush, pts.map(([x, z]) => (lx ? [x + gap / 2, z] : [x, z + gap / 2])), { r: 0.5, h: h * 0.75, n: 8, w: 0.55 }); };
  bed(-907.6, 250.4, -896.2, 251.9); bed(-881.0, 250.4, -869.6, 251.9); bed(-901.8, 278.4, -890.3, 279.6, 1.1, 0.7); bed(-886.9, 278.4, -875.5, 279.6, 1.1, 0.7);
  // paved forecourt and walk from the drive's round planter up to the portal doors (stock3, arch142: paving to the doors, beds either side)
  K.fillPoly(B.conc, [[-892.3, 246.0], [-884.9, 246.0], [-884.9, 252.6], [-892.3, 252.6]], 0.035, 0.3);
  K.fillPoly(B.conc, Array.from({ length: 20 }, (_, i) => [AX + Math.cos((i / 20) * 6.283) * 4.0, 245.0 + Math.sin((i / 20) * 6.283) * 4.0]), 0.035, 0.3);
  { const cx = AX, cz = 245.0, ring = Array.from({ length: 16 }, (_, i) => [cx + Math.cos((i / 16) * 6.283) * 1.7, cz + Math.sin((i / 16) * 6.283) * 1.7]); K.prism(B.stone, ring, 0, 0.45, 0.5, 0.5); K.fillPoly(B.mulch, ring.map(([x, z]) => [cx + (x - cx) * 0.88, cz + (z - cz) * 0.88]), 0.46, 0.5);
    ferns(B.plum, [[cx, cz]], { r: 1.0, h: 1.3, n: 12, w: 0.55, y: 0.42 }); ferns(B.bush, [[cx - 0.9, cz + 0.2], [cx + 0.9, cz - 0.2], [cx + 0.1, cz + 0.95], [cx - 0.1, cz - 0.95]], { r: 0.5, h: 0.6, n: 8, w: 0.55, y: 0.42 }); }  for (const x of [-892.2, -885.0]) K.bollard(x, 249.6);
  // plum-leaved shrubs (purple smokebush / ninebark) in beds either side of the walk before the portal piers (exponent-stock3): two layers of arching plum fronds
  for (const [xa, xb] of [[-895.4, -892.3], [-884.9, -881.8]]) {
    K.fillPoly(B.mulch, [[xa, 249.4], [xb, 249.4], [xb, 252.5], [xa, 252.5]], 0.045, 0.5);
    const pts = [[xa + 0.7, 251.7], [(xa + xb) / 2, 251.2], [xb - 0.7, 251.8], [xa + 0.8, 250.2], [xb - 0.8, 250.1]];
    ferns(B.plum2, pts, { r: 0.85, h: 1.0, n: 10, w: 0.55 }); ferns(B.plum, pts.map(([x, z]) => [x + 0.1, z - 0.05]), { r: 0.7, h: 1.45, n: 9, w: 0.5 });
  }
  // free-standing black sign board on the north lawn (flickr-studentlife-48712066906)
  { const x = -873.5, z = 233.2, g = K.face([x + 1.4, z], [x - 1.4, z], [0, -1]);
    K.box(B.signboard, x - 1.5, 0, z - 0.12, x + 1.5, 0.35, z + 0.12); for (const s of [-1.35, 1.35]) K.box(B.signboard, x + s - 0.08, 0.35, z - 0.08, x + s + 0.08, 1.75, z + 0.08);
    K.box(B.signboard, x - 1.42, 0.55, z - 0.06, x + 1.42, 1.62, z + 0.04); B.board.q(g.P(0, 0.58, 0.07), g.P(g.L, 0.58, 0.07), g.P(g.L, 1.59, 0.07), g.P(0, 1.59, 0.07), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }

  const h = K.finish({ solids: [FSTC_SOLID, ...N_SOLID], centre: [-888, 258], trees: site.trees, stats: {} });
  // ground floor from the FMS plan (room kit, auto mode): the two stair-slot doors and the south base's centre door
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ ...h, view: { x: AX, z: 216, yaw: Math.PI }, replaces: ['way/283274998'] }, { auto: true, stoops: false });
}
