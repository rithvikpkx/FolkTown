// Agricultural Administration Building (AGAD), Purdue, 1908-13: three-storey Beaux-Arts block of dark red-brown brick over a raised limestone
// basement, an E-shaped front of two hipped end pavilions, recessed mid bays and a pedimented centre projection, salmon standing-seam metal
// hip roofs, a heavy grey modillion cornice, and a grand centre entrance (ERECTED / A.D. 1908 tablet, bronze doors, concrete steps).
// Plan from Purdue GIS (buildingidlong 96) squared in a local frame; heights from 2018 Indiana LiDAR (eaves 14.5, wing ridges 21.0, bar
// ridge 20.5). Façade detail from cdb arch96 (front today), e-archives pb120 (front 1913), pb80 (NW 1910s) and flickr 53919953823 (NW today).
// Exteriors only, plus a shallow lit lobby behind the clear entrance doors.
import { kit, farTex, pbr } from './lib/g5-farwest-kit.js';
import { std } from './lib/common.js';
import { brickTex } from './lib/alt-dorms-w-tudor.js';
import { SU, SV } from './lib/alt-dorms-w-modern.js';
import { hipRoof, railing, leafMat, leafyShrubs, fernMat, ferns } from './lib/alt-dorms-w-fh.js';
import { frame, seamMat, carvedLines, arcPts, slab, archWin, recess, blocks, slopes, gableRoof, lobby } from './lib/alt-dorms-w-ag-east.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/agad.json';

// GIS footprint (world), used as the collision solid
const RING = [[-60.59, 440.95], [-59.37, 440.98], [-59.45, 444.87], [-44.95, 445.18], [-44.86, 441.34], [-43.39, 441.38], [-43.24, 435.18], [-31.52, 435.47], [-31.56, 437.05], [-27.8, 437.15], [-27.75, 435.56], [-15.18, 435.92], [-15.77, 456.84], [1.57, 457.34], [2.73, 416.98], [-14.75, 416.39], [-14.77, 417.94], [-22.66, 417.86], [-22.66, 417.12], [-34.25, 417.0], [-34.26, 417.36], [-42.58, 417.21], [-42.55, 415.48], [-60.09, 415.14]];

// heights above grade (m)
const TOP = 14.05; // soffit / top of the modillions
const Y = { bot: -0.5, bw0: 0.35, bws: 1.7, bwc: 2.3, p0: 0.8, p1: 2.25, wt0: 2.55, wt1: 3.05, f0: 3.15, f1: 6.6, ftr: 5.65, s0: 7.35, sSp: 10.62, sC: 10.92, str: 9.05, sc0: 11.75, sc1: 12.05 };
const OV = 0.95, FH = 0.4, K_W = 0.686, K_M = 0.608;
const W_W = TOP + FH + OV * K_W, W_M = TOP + FH + OV * K_M;

export async function build() {
  const clear = std({ color: 0xa8b4ba, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.4, depthWrite: false });
  const K = kit('agad', {
    brick: std({ map: brickTex(96, [56, 37, 40], "#77706a"), roughness: 0.92 }), // dark brown-purple tapestry brick (arch96)
    brickD: std({ map: brickTex(97, [48, 31, 34], "#5a534e"), roughness: 0.92 }),
    stone: pbr('concrete034', { color: 0xf4e6c8, rough: 0.85, ns: 0.5 }),
    cornice: std({ color: 0xbab6ad, roughness: 0.7 }),
    soffit: std({ color: 0xa9a59c, roughness: 0.8 }),
    fascia: std({ color: 0x9a9893, roughness: 0.45, metalness: 0.45 }),
    roof: seamMat(),
    frame: std({ color: 0x23211f, roughness: 0.5, metalness: 0.3 }),
    bronze: std({ color: 0x3a2c22, roughness: 0.4, metalness: 0.6 }),
    clear,
    lobbyW: std({ color: 0xb8976a, emissive: 0x6a4a26, emissiveIntensity: 0.5, roughness: 0.8 }),
    lobbyC: std({ color: 0xf0e8da, emissive: 0x5a4c38, emissiveIntensity: 0.5, roughness: 0.8 }),
    lobbyF: std({ color: 0x9a8670, emissive: 0x2e2418, roughness: 0.25, metalness: 0.1 }),
    lamp: std({ color: 0xfff2d8, emissive: 0xffe2b0, emissiveIntensity: 1.3 }),
    tablet: std({ map: carvedLines(['ERECTED', 'A.D. 1908']), roughness: 0.85 }),
    steps: std({ color: 0xb9b5ac, roughness: 0.92 }),
    leaf: leafMat({ base: [40, 70, 34], seed: 9 }),
    hosta: fernMat({ base: [74, 112, 62], seed: 5 }),
    farW: std({ map: farTex({ wall: '#6a3a2e', win: '#2a2e33', frame: '#cfc8b6', bay: 4.4, storey: TOP / 3, ww: 2.1, wh: 2.9, sill: 0.9, seed: 96 }), roughness: 0.9 }),
  }, { FAR: 250 });
  const { B } = K;
  leafyShrubs(K);
  const L = frame([-60.09, 415.14], Math.atan(0.0215)); // u east along the front, v south
  const F3 = (a, b, n) => K.face(L(...a), L(...b), L.n(...n));
  const S = (f, u, v) => f.at(...L(u, v)); // local point -> face s

  // ---------- standard façade bays ----------
  const entab = (f, s0, s1) => {
    K.blk(B.stone, f, s0 - 0.12, Y.sc0, s1 + 0.12, Y.sc1, 0, 0.12); // string course
    K.blk(B.cornice, f, s0 - 0.1, 13.1, s1 + 0.1, 13.3, 0, 0.1); // bed moulding
    K.blk(B.cornice, f, s0, 13.3, s1, 13.5, 0, 0.04);
    blocks(K, f, B.cornice, s0 + 0.05, s1 - 0.05, 13.3, 13.5, 0.04, 0.15, 0.28, 0.14); // dentils
    K.blk(B.cornice, f, s0 - 0.22, 13.5, s1 + 0.22, 13.68, 0, 0.22);
    blocks(K, f, B.cornice, s0 + 0.2, s1 - 0.2, 13.68, TOP, 0.22, 0.78, 0.5, 0.17); // modillions
    blocks(K, f, B.cornice, s0 + 0.2, s1 - 0.2, 13.82, TOP, 0, 0.22, 0.5, 0.17);
  };
  // f: face; bays: second-floor bay centres (s); lower: first-floor + basement centres; base: basement windows and brick panels
  const elev = (f, bays, { lower = bays, w1 = 2.3, w2 = 2.1, wb = 2.0, base = true, first = true } = {}) => {
    const Lf = f.L, hb = base ? lower.map((c) => [c - wb / 2, Y.bw0, c + wb / 2, Y.bwc]) : [], pan = [];
    if (base) { const xs = [0, ...lower.flatMap((c) => [c - wb / 2, c + wb / 2]), Lf]; for (let i = 0; i < xs.length; i += 2) { const a = xs[i] + (i ? 0.45 : 0.55), b = xs[i + 1] - (i + 2 < xs.length ? 0.45 : 0.55); if (b - a > 0.7) pan.push([a, Y.p0, b, Y.p1]); } }
    K.wall(B.stone, f, 0, Y.bot, Lf, Y.wt1, [...hb, ...pan], 0.4, 0.4);
    for (const h of hb) archWin(K, f, h[0], h[1], h[2], Y.bws, Y.bwc, { wall: B.stone, su: 0.4, sv: 0.4, reveal: B.stone, dep: 0.3, cols: wb > 1.5 ? 3 : 2, blinds: 0.1, fw: 0.06 });
    for (const p of pan) recess(K, f, p[0], p[1], p[2], p[3], 0.07, B.brickD, B.stone, SU, SV);
    K.blk(B.stone, f, -0.06, Y.wt0, Lf + 0.06, Y.wt1 - 0.12, 0, 0.06); K.blk(B.stone, f, -0.12, Y.wt1 - 0.12, Lf + 0.12, Y.wt1 + 0.04, 0, 0.12); // water table + sill course
    const h1 = first ? lower.map((c) => [c - w1 / 2, Y.f0, c + w1 / 2, Y.f1]) : [], h2 = bays.map((c) => [c - w2 / 2, Y.s0, c + w2 / 2, Y.sC]);
    K.wall(B.brick, f, 0, Y.wt1, Lf, TOP, [...h1, ...h2], SU, SV);
    for (const h of h1) {
      const c = (h[0] + h[2]) / 2;
      K.win(f, h[0], h[1], h[2], h[3], { dep: 0.3, reveal: B.brick, frame: B.frame, fw: 0.07, cols: 2, rows: [Y.ftr], blinds: 0.45, flatFrame: true });
      K.blk(B.stone, f, h[0] - 0.28, Y.f1, h[0] + 0.16, Y.f1 + 0.42, 0, 0.06); K.blk(B.stone, f, h[2] - 0.16, Y.f1, h[2] + 0.28, Y.f1 + 0.42, 0, 0.06); // head ears
      K.blk(B.stone, f, c - 0.2, Y.f1 - 0.06, c + 0.2, Y.f1 + 0.5, 0, 0.08); // keystone
    }
    for (const h of h2) {
      const c = (h[0] + h[2]) / 2;
      archWin(K, f, h[0], Y.s0, h[2], Y.sSp, Y.sC, { wall: B.brick, su: SU, sv: SV, reveal: B.brick, dep: 0.3, cols: 2, rows: [Y.str], blinds: 0.45, fw: 0.07 });
      K.blk(B.stone, f, h[0] - 0.1, Y.s0 - 0.15, h[2] + 0.1, Y.s0, -0.02, 0.1); // sill
      K.blk(B.stone, f, h[0] - 0.3, Y.sSp - 0.3, h[0] + 0.03, Y.sSp + 0.14, 0, 0.06); K.blk(B.stone, f, h[2] - 0.03, Y.sSp - 0.3, h[2] + 0.3, Y.sSp + 0.14, 0, 0.06); // springers
      K.blk(B.stone, f, c - 0.2, Y.sC - 0.14, c + 0.2, Y.sC + 0.44, 0, 0.08); // keystone
    }
    entab(f, 0, Lf);
  };
  const along = (f, a, b, us, vAx = false) => us.map((t) => (vAx ? S(f, a, t) : S(f, t, b))); // bay centres given in local u (or v) -> s
  const NARROW = { w1: 1.25, w2: 1.25, wb: 1.15 }, WIDE = { w1: 2.85, w2: 2.85, wb: 2.2 }; // front: wide paired 1-over-1 sashes (arch96)

  // front (north): pavilions, mid bays, pavilion and centre returns
  { const f = F3([0, 0.15], [17.45, 0.15], [0, -1]); elev(f, along(f, 0, 0.15, [3.95, 8.75, 13.55]), WIDE); }
  { const f = F3([45.3, 0.15], [62.8, 0.15], [0, -1]); elev(f, along(f, 0, 0.15, [49.25, 54.05, 58.85]), WIDE); }
  { const f = F3([17.45, 1.7], [25.9, 1.7], [0, -1]); elev(f, along(f, 0, 1.7, [19.75, 23.65]), WIDE); }
  { const f = F3([37.5, 1.7], [45.3, 1.7], [0, -1]); elev(f, along(f, 0, 1.7, [39.45, 43.35]), WIDE); }
  elev(F3([17.45, 0.15], [17.45, 1.7], [1, 0]), []); elev(F3([45.3, 0.15], [45.3, 1.7], [-1, 0]), []);
  elev(F3([25.9, 1.2], [25.9, 1.7], [-1, 0]), []); elev(F3([37.5, 1.2], [37.5, 1.7], [1, 0]), []);
  // sides and rear
  { const f = F3([0, 0.15], [0, 25.85], [-1, 0]); elev(f, along(f, 0, 0, [2.8, 6.2, 9.6, 13.0, 16.4, 19.8, 23.2], true), NARROW); }
  { const f = F3([62.8, 0.15], [62.8, 40.8], [1, 0]); elev(f, along(f, 62.8, 0, Array.from({ length: 11 }, (_, i) => 2.975 + i * 3.5), true), NARROW); }
  { const f = F3([45.3, 40.8], [62.8, 40.8], [0, 1]); elev(f, along(f, 0, 40.8, [49.25, 54.05, 58.85])); }
  { const f = F3([45.3, 19.7], [45.3, 40.8], [-1, 0]); elev(f, along(f, 45.3, 0, [23.25, 26.75, 30.25, 33.75, 37.25], true), NARROW); }
  { const f = F3([17.45, 19.7], [45.3, 19.7], [0, 1]); elev(f, along(f, 0, 19.7, [20.6, 24.7, 30.9, 35.2, 39.0, 42.7]), { lower: along(f, 0, 19.7, [20.6, 24.7, 35.2, 39.0, 42.7]) }); }
  { const f = F3([17.45, 19.7], [17.45, 25.85], [1, 0]); elev(f, along(f, 17.45, 0, [22.8], true), NARROW); }
  { const f = F3([0, 25.85], [17.45, 25.85], [0, 1]); elev(f, along(f, 0, 25.85, [3.95, 8.75, 13.55]), { base: false }); }

  // ---------- centre projection: stone surround, arched window, ERECTED tablet, bronze doors ----------
  const FC = F3([25.9, 1.2], [37.5, 1.2], [0, -1]);
  {
    const f = FC, P = f.P, Lf = f.L, c = Lf / 2, hwO = 2.3, sw = 0.55, dp = 0.3;
    const pan = [[0.55, Y.p0, c - hwO - sw - 0.5, Y.p1], [c + hwO + sw + 0.5, Y.p0, Lf - 0.55, Y.p1]];
    K.wall(B.stone, f, 0, Y.bot, Lf, Y.wt1, [...pan, [c - hwO, 1.5, c + hwO, Y.wt1]], 0.4, 0.4);
    for (const p of pan) recess(K, f, p[0], p[1], p[2], p[3], 0.07, B.brickD, B.stone, SU, SV);
    for (const [a, b] of [[-0.06, c - hwO - sw], [c + hwO + sw, Lf + 0.06]]) { K.blk(B.stone, f, a, Y.wt0, b, Y.wt1 - 0.12, 0, 0.06); K.blk(B.stone, f, a, Y.wt1 - 0.12, b, Y.wt1 + 0.04, 0, 0.12); }
    K.wall(B.brick, f, 0, Y.wt1, Lf, TOP, [[c - hwO - sw, Y.wt1, c + hwO + sw, Y.sc0]], SU, SV);
    for (const [a, b] of [[c - hwO - sw, c - hwO], [c + hwO, c + hwO + sw]]) K.blk(B.stone, f, a, 1.5, b, 10.6, 0, 0.05); // surround jambs
    const A = arcPts(c, hwO, 10.6, 11.2, 12), O = arcPts(c, hwO + sw, 10.6, 11.75, 12);
    for (let i = 0; i + 1 < A.length; i++) {
      B.stone.q(P(A[i][0], A[i][1], 0.05), P(A[i + 1][0], A[i + 1][1], 0.05), P(O[i + 1][0], O[i + 1][1], 0.05), P(O[i][0], O[i][1], 0.05), 1, 1);
      B.stone.q(P(O[i][0], O[i][1], 0), P(O[i + 1][0], O[i + 1][1], 0), P(O[i + 1][0], O[i + 1][1], 0.05), P(O[i][0], O[i][1], 0.05), 1, 1);
      const [sa, ya] = O[i], [sb, yb] = O[i + 1];
      B.brick.q(P(sa, ya, 0), P(sb, yb, 0), P(sb, Y.sc0, 0), P(sa, Y.sc0, 0), 1, 1, [[sa * SU, ya * SV], [sb * SU, yb * SV], [sb * SU, Y.sc0 * SV], [sa * SU, Y.sc0 * SV]]);
    }
    K.blk(B.stone, f, c - 0.32, 11.05, c + 0.32, Y.sc1, 0, 0.14); // keystone
    archWin(K, f, c - hwO, 6.6, c + hwO, 10.6, 11.2, { wall: B.stone, su: 0.4, sv: 0.4, reveal: B.stone, dep: dp, cols: 4, rows: [7.6, 8.65, 9.7], blinds: 0.12, fw: 0.08, n: 12 });
    K.blk(B.stone, f, c - hwO - 0.1, 6.42, c + hwO + 0.1, 6.6, -0.02, 0.12); // sill
    // door bay: stone reveals, clear bronze doors with a transom, sidelights over stone panels, pilasters
    B.stone.q(P(c - hwO, 1.5, 0), P(c - hwO, 1.5, -dp), P(c - hwO, 4.05, -dp), P(c - hwO, 4.05, 0), 1, 1);
    B.stone.q(P(c + hwO, 1.5, -dp), P(c + hwO, 1.5, 0), P(c + hwO, 4.05, 0), P(c + hwO, 4.05, -dp), 1, 1);
    K.quad(B.clear, f, c - 0.95, 1.5, c + 0.95, 4.05, -0.25);
    for (const [a, b] of [[c - 0.95, c - 0.85], [c - 0.06, c + 0.06], [c + 0.85, c + 0.95]]) K.blk(B.bronze, f, a, 1.5, b, 4.05, -0.27, -0.2);
    for (const [a, b] of [[1.5, 1.72], [3.42, 3.52], [3.95, 4.05]]) K.blk(B.bronze, f, c - 0.95, a, c + 0.95, b, -0.27, -0.2);
    for (const sd of [-1, 1]) {
      const a = c + sd * 1.35, b = c + sd * hwO, s0 = Math.min(a, b), s1 = Math.max(a, b);
      K.quad(B.stone, f, s0, 1.5, s1, 2.45, -0.22, 0.4, 0.4);
      K.pane(f, s0, 2.45, s1, 4.05, -0.25, { blinds: 0 });
      for (const [p, q] of [[s0, s0 + 0.06], [s1 - 0.06, s1]]) K.blk(B.bronze, f, p, 2.45, q, 4.05, -0.27, -0.2);
      K.blk(B.bronze, f, s0, 2.45, s1, 2.52, -0.27, -0.2);
      const p0 = Math.min(c + sd * 0.95, c + sd * 1.35), p1 = Math.max(c + sd * 0.95, c + sd * 1.35);
      K.blk(B.stone, f, p0, 1.5, p1, 4.05, -dp, 0.12); K.blk(B.stone, f, p0 - 0.04, 1.5, p1 + 0.04, 1.8, -dp, 0.16); K.blk(B.stone, f, p0 - 0.05, 3.82, p1 + 0.05, 4.05, -dp, 0.18);
    }
    lobby(K, f, c - 1.6, c + 1.6, 1.5, 4.5, 3.0);
    // entablature, ERECTED / A.D. 1908 tablet, segmental pediment, brick infill to the window sill
    K.blk(B.stone, f, c - hwO, 4.05, c + hwO, 4.42, -dp, 0.15); K.blk(B.stone, f, c - 1.55, 4.3, c + 1.55, 4.42, 0.15, 0.22);
    K.quad(B.stone, f, c - hwO, 4.42, c + hwO, 5.15, 0, 0.4, 0.4);
    K.blk(B.stone, f, c - 1.3, 4.45, c + 1.3, 5.12, 0, 0.04);
    B.tablet.q(P(c - 1.18, 4.5, 0.05), P(c + 1.18, 4.5, 0.05), P(c + 1.18, 5.08, 0.05), P(c - 1.18, 5.08, 0.05), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    K.blk(B.stone, f, c - 1.62, 5.08, c + 1.62, 5.2, 0, 0.2);
    const Ap = arcPts(c, 1.5, 5.2, 5.62, 10), Op = arcPts(c, 1.68, 5.2, 5.82, 10);
    for (let i = 0; i + 1 < Ap.length; i++) {
      B.stone.tri(P(c, 5.2, 0.02), P(Ap[i + 1][0], Ap[i + 1][1], 0.02), P(Ap[i][0], Ap[i][1], 0.02), [0, 0], [1, 0], [0, 1]);
      B.stone.q(P(Ap[i][0], Ap[i][1], 0.18), P(Ap[i + 1][0], Ap[i + 1][1], 0.18), P(Op[i + 1][0], Op[i + 1][1], 0.18), P(Op[i][0], Op[i][1], 0.18), 1, 1);
      B.stone.q(P(Op[i][0], Op[i][1], 0), P(Op[i + 1][0], Op[i + 1][1], 0), P(Op[i + 1][0], Op[i + 1][1], 0.18), P(Op[i][0], Op[i][1], 0.18), 1, 1);
      B.stone.q(P(Ap[i + 1][0], Ap[i + 1][1], 0.02), P(Ap[i][0], Ap[i][1], 0.02), P(Ap[i][0], Ap[i][1], 0.18), P(Ap[i + 1][0], Ap[i + 1][1], 0.18), 1, 1);
      const [sa, ya] = Op[i], [sb, yb] = Op[i + 1];
      B.brick.q(P(sa, ya, 0), P(sb, yb, 0), P(sb, 6.42, 0), P(sa, 6.42, 0), 1, 1, [[sa * SU, ya * SV], [sb * SU, yb * SV], [sb * SU, 6.42 * SV], [sa * SU, 6.42 * SV]]);
    }
    K.quad(B.brick, f, c - hwO, 5.2, c - 1.68, 6.42, 0, SU, SV); K.quad(B.brick, f, c + 1.68, 5.2, c + hwO, 6.42, 0, SU, SV);
    // scroll consoles with drops at the tops of the corner piers
    for (const s of [0.55, Lf - 0.55]) {
      K.blk(B.stone, f, s - 0.5, 11.55, s + 0.5, 12.25, 0, 0.18);
      K.blk(B.stone, f, s - 0.2, 11.0, s + 0.2, 11.55, 0, 0.14); K.blk(B.stone, f, s - 0.12, 10.75, s + 0.12, 11.0, 0, 0.1);
      for (const d of [-0.27, 0.27]) { K.blk(B.stone, f, s + d - 0.15, 12.25, s + d + 0.15, 13.68, 0, 0.32); K.blk(B.stone, f, s + d - 0.13, 12.9, s + d + 0.13, 13.68, 0.32, 0.55); }
    }
    entab(f, 0, Lf);
    // pediment: corona, raking cornices with modillions, brick tympanum
    K.blk(B.cornice, f, -0.95, TOP, Lf + 0.95, TOP + 0.4, 0, 0.95);
    const kp = (17.25 - 14.85) / (c + 0.95), yr = (s) => 14.85 + (Math.min(s, Lf - s) + 0.95) * kp;
    slab(f, B.cornice, -0.95, 14.85, c, 17.25, 0.5, 0, 1.0); slab(f, B.cornice, c, 17.25, Lf + 0.95, 14.85, 0.5, 0, 1.0);
    B.brick.tri(P(0, TOP + 0.4, 0), P(Lf, TOP + 0.4, 0), P(c, 16.75, 0), [0, (TOP + 0.4) * SV], [Lf * SU, (TOP + 0.4) * SV], [c * SU, 16.75 * SV]);
    for (let s = 0.4; s < Lf - 0.3; s += 0.62) if (Math.abs(s - c) > 0.4) { const y = yr(s) - 0.5; K.blk(B.cornice, f, s - 0.09, y - 0.3, s + 0.09, y + 0.05, 0, 0.7); }
    gableRoof(K, L, 25.0, 0.25, 38.4, 5.5, 'v', 14.8, 17.2, { ov: 0, far: true });
    // steps: landing at the door sill, seven treads, two-tier concrete cheek blocks, three stainless rails
    const SW = [29.4, 34.0];
    K.prism(B.steps, L.ring([[SW[0], -0.2], [SW[1], -0.2], [SW[1], 1.2], [SW[0], 1.2]]), 0, 1.5);
    for (let j = 0; j < 7; j++) { const y = 1.5 - (j + 1) * 0.1875, v0 = -0.2 - (j + 1) * 0.33, v1 = -0.2 - j * 0.33; K.prism(B.steps, L.ring([[SW[0], v0], [SW[1], v0], [SW[1], v1], [SW[0], v1]]), 0, y); }
    for (const [a, b] of [[28.7, SW[0]], [SW[1], 34.7]]) {
      K.prism(B.steps, L.ring([[a, -0.5], [b, -0.5], [b, 1.2], [a, 1.2]]), 0, 1.95);
      K.prism(B.steps, L.ring([[a, -2.8], [b, -2.8], [b, -0.5], [a, -0.5]]), 0, 1.15);
    }
    for (const u of [29.55, 31.7, 33.85]) {
      const p = (v, y) => { const q = L(u, v); return [q[0], y, q[1]]; };
      railing(K, [p(0.9, 1.5), p(-0.2, 1.5), p(-2.5, 0.19)], { h: 0.95, gap: 0, mid: false, buf: B.steel, r: 0.024 });
    }
  }

  // ---------- roofs ----------
  hipRoof(K, L.ring([[0, 0.15], [17.45, 0.15], [17.45, 25.85], [0, 25.85]]), { wall: W_W, slope: K_W, ov: OV, inset: 8.72, fh: FH, rsu: 0.2 });
  hipRoof(K, L.ring([[45.3, 0.15], [62.8, 0.15], [62.8, 40.8], [45.3, 40.8]]), { wall: W_W, slope: K_W, ov: OV, inset: 8.75, fh: FH, rsu: 0.2 });
  slopes(K, L, 8.7, 54.05, 1.7, 19.7, W_M, K_M, { ov: OV, fh: FH + 0.03 });

  // ---------- one-storey rear pieces: projection behind the centre, low addition behind the west wing ----------
  const low = (ring, h, doors, wins) => { // ring local CCW-ish; faces drawn for every edge not against the main walls
    const f0 = K.ringFaces(L.ring(ring));
    for (const f of f0) {
      const mid = f.P(f.L / 2, 0, 0.5), inside = K.inPoly(mid[0], mid[2], RING);
      if (inside) continue;
      const hs = [], dd = doors.filter((d) => d.f === f0.indexOf(f)), ww = wins.filter((d) => d.f === f0.indexOf(f));
      for (const d of dd) hs.push([d.s - 0.55, 0, d.s + 0.55, 2.3]);
      for (const w of ww) hs.push([w.s - 0.6, 0.9, w.s + 0.6, 2.3]);
      K.wall(B.stone, f, 0, Y.bot, f.L, 0.5, dd.map((d) => [d.s - 0.55, 0, d.s + 0.55, 2.3]), 0.4, 0.4);
      K.wall(B.brick, f, 0, 0.5, f.L, h, hs.map((q) => [q[0], Math.max(0.5, q[1]), q[2], q[3]]), SU, SV);
      for (const d of dd) { K.win(f, d.s - 0.55, 0, d.s + 0.55, 2.3, { dep: 0.15, reveal: B.stone, frame: B.frame, fw: 0.06, cols: 1, rows: [1.9], blinds: 0, tint: [0.12, 0.13, 0.14] }); K.blk(B.stone, f, d.s - 0.7, 2.3, d.s + 0.7, 2.5, 0, 0.06); }
      for (const w of ww) K.win(f, w.s - 0.6, 0.9, w.s + 0.6, 2.3, { dep: 0.2, reveal: B.brick, frame: B.frame, fw: 0.06, cols: 2, blinds: 0.4, sill: { buf: B.stone, h: 0.1, o: 0.08 }, lintel: { buf: B.stone, h: 0.22, o: 0.04 } });
      K.blk(B.stone, f, -0.05, h - 0.18, f.L + 0.05, h, 0, 0.06);
      K.quad(K.F.farW, f, 0, 0, f.L, h, 0, 1 / 4.4, 3 / TOP);
    }
    K.flatRoof(L.ring(ring), h - 0.4, { ph: 0.4, t: 0.25, roof: 'membrane', cop: 'stone' });
  };
  low([[29.0, 19.5], [32.8, 19.5], [32.8, 21.3], [29.0, 21.3]], 3.8, [{ f: 2, s: 1.9 }], []);
  low([[1.3, 25.7], [15.8, 25.7], [15.8, 29.7], [1.3, 29.7]], 3.4, [{ f: 2, s: 11.8 }], [{ f: 2, s: 2.4 }, { f: 2, s: 5.6 }, { f: 2, s: 8.6 }]);

  // downspouts at the inside corners and the rear
  for (const [u, v] of [[17.6, 1.55], [45.15, 1.55], [17.6, 19.85], [45.15, 19.85], [62.95, 40.95], [-0.15, 25.98], [45.15, 40.95]]) { const p = L(u, v); K.cyl(B.fascia, p[0], p[1], 0.06, 0, TOP + 0.3, 6); }

  // far LOD: squared plan prism with the window texture (roofs add their own far planes)
  const PLAN = [[0, 0.15], [17.45, 0.15], [17.45, 1.7], [25.9, 1.7], [25.9, 1.2], [37.5, 1.2], [37.5, 1.7], [45.3, 1.7], [45.3, 0.15], [62.8, 0.15], [62.8, 40.8], [45.3, 40.8], [45.3, 19.7], [17.45, 19.7], [17.45, 25.85], [0, 25.85]];
  K.prism(K.F.farW, L.ring(PLAN), 0, TOP, 1 / 4.4, 3 / TOP, { top: false });

  // ---------- site: foundation beds (hostas, yews), entrance plaza and walk, lamp, rear service court ----------
  const flat = (buf, r, y = 0.03, s = 0.3) => K.fillPoly(buf, L.ring(r), y, s);
  flat(B.mulch, [[-0.6, -1.9], [28.6, -1.9], [28.6, 1.7], [-0.6, 1.7]], 0.025);
  flat(B.mulch, [[34.8, -1.9], [63.4, -1.9], [63.4, 1.7], [34.8, 1.7]], 0.025);
  const hostas = [], yews = [];
  for (let u = 0.6; u < 28.2; u += 0.85) hostas.push(L(u, u > 17.45 && u < 26 ? 0.4 : -0.95));
  for (let u = 35.3; u < 62.8; u += 0.85) hostas.push(L(u, u > 37 && u < 45.3 ? 0.4 : -0.95));
  ferns(B.hosta, hostas, { r: 0.5, h: 0.42, n: 9, w: 0.9 });
  for (const u of [27.7, 35.7, 16.6, 46.2]) yews.push(L(u, -0.9));
  K.shrubs(yews, 0.6, 2.3);
  flat(B.conc, [[27.6, -2.8], [35.8, -2.8], [35.8, -5.2], [27.6, -5.2]], 0.04);
  flat(B.conc, [[29.6, -5.2], [33.8, -5.2], [33.8, -12.5], [29.6, -12.5]], 0.04);
  { const p = L(-1.6, -5.5); K.lamp(p[0], p[1]); }
  flat(B.asph, [[17.45, 19.7], [45.3, 19.7], [45.3, 42.5], [17.45, 42.5]], 0.03);
  for (let v = 22.3; v < 41; v += 2.7) for (const [a, b] of [[17.45, 22.9], [39.8, 45.3]]) flat(B.mark, [[a, v - 0.05], [b, v - 0.05], [b, v + 0.05], [a, v + 0.05]], 0.045, 1);
  flat(B.conc, [[28.3, 21.3], [33.5, 21.3], [33.5, 23.0], [28.3, 23.0]], 0.045);

  const h = K.finish({ solids: [RING], centre: [-29, 436], trees: [] });
  const vx = -28.4, vz = 385, tx = -28.4, tz = 425;
  const CLEAR = L.ring([[-2.5, -2.5], [29, -2.5], [29, -13], [34.4, -13], [34.4, -2.5], [65.3, -2.5], [65.3, 43.3], [16, 43.3], [16, 32.2], [-2.5, 32.2]]);
  // room-kit interior from the FMS plan (auto mode: collider-only stoop under the drawn steps up to the 1.5 m floor)
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, clear: [CLEAR], replaces: ['way/117396610'] }, { auto: true });
}
