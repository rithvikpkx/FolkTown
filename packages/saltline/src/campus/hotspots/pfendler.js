// David C. Pfendler Hall of Agriculture (PFEN), Purdue. The north block is the 1901-02 Agricultural Hall (later Entomology Hall): an
// H-plan of orange-red brick over a rusticated limestone basement, two quoined end wings, grouped double-hung windows between continuous
// stone bands, a dentil cornice, a red clay-tile hip roof with a flat top, and a pedimented centre pavilion with a three-arch rusticated
// arcade (AGRICULTURE frieze, three tall windows and three small arched windows). Schmidt Associates renovated it and added the south
// block in 2001-04 (brick on a stone base, tile-hipped east and west legs, a taller flat-roofed lab block and a low glazed link/atrium).
// Plan from Purdue GIS (buildingidlong 28), squared in a local frame; heights from 2018 Indiana LiDAR (old block eaves 15.2, flat top 19.2,
// legs 17.1-17.4, lab block 18.1, court 15.5, link 13.5). Detail from cdb arch28, e-archives pb84 / pb87 / pb2553 / pb2552 and flickr
// (jaci starkey 9405973252; Schmidt Associates 6060192532, 6060192390). OSM way/117396619 merges Pfendler and Whistler: this module
// replaces it, whistler.js draws the south half from the GIS line z ~442. Exteriors only, plus a shallow lobby behind the centre arch.
import { kit, farTex, pbr } from './lib/g5-farwest-kit.js';
import { std } from './lib/common.js';
import { brickTex } from './lib/alt-dorms-w-tudor.js';
import { SU, SV } from './lib/alt-dorms-w-modern.js';
import { hipRoof, railing, clayTile, leafMat } from './lib/alt-dorms-w-fh.js';
import { canvasTex } from './lib/g7-extras-kit.js';
import { frame, carvedLines, slab, archWin, archBand, blocks, gableRoof, lobby, ironFence } from './lib/alt-dorms-w-ag-east.js';
import { bushes, foliageMat, domeShrubs } from './lib/alt-dorms-w-ag-south.js';

// GIS footprint (world), used as the collision solid
const RING = [[-124.65, 441.52], [-109.1, 441.81], [-108.94, 441.8], [-108.91, 438.61], [-97.61, 438.7], [-97.41, 415.4], [-97.82, 415.4], [-97.81, 414.79], [-89.5, 415.0], [-89.33, 395.28], [-98.46, 395.2], [-98.46, 395.81], [-108.34, 395.72], [-108.32, 392.98], [-120.48, 392.87], [-120.51, 395.62], [-130.39, 395.53], [-130.39, 394.92], [-139.51, 394.85], [-139.79, 414.34], [-130.55, 414.46], [-130.55, 413.85], [-129.94, 413.85], [-129.98, 418.89], [-130.59, 418.88], [-130.76, 438.42], [-124.62, 438.47]];

const TOP = 14.75; // soffit / top of the crown moulding
const Y = { bot: -0.5, b0: 0.35, b1: 1.7, wt0: 2.0, wt1: 2.4, f0: 3.05, f1: 6.65, l1: 7.15, sb0: 8.15, sb1: 8.45, s0: 8.45, s1: 11.35, l2: 11.8, cb: 13.15 };
const GT = [0.3, 0.36, 0.42]; // sky-reflecting glass
// the 1902 hip is steep (about 30 degrees, fl-9405973252 / arch28): from the street it is the main silhouette, rising behind the pediment
// to a narrow flat top a little above the pediment apex (LiDAR 19.2 is the smoothed top; the tile ridge is ~20.8)
const OV = 0.8, FH = 0.35, KR = 0.58, KL = 0.6, RIDGE = 20.8;
const W_O = TOP + FH + OV * KR, INS = (RIDGE - W_O) / KR, W_L = TOP + FH + OV * KL;

// rusticated limestone: 0.45 m courses of 0.9 m blocks, deep horizontal joints (tile 1.8 m)
const rustTex = () => canvasTex(512, 512, (g, w, h) => {
  let z = 7; const R = () => ((z = (z * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#e8e2d4'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.06)'; g.fillRect(R() * w, R() * h, 2 + R() * 3, 2); }
  const rows = 4, ch = h / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * ch, off = (r % 2) * w / 4;
    for (let k = -1; k < 3; k++) { const x = off + k * w / 2; g.fillStyle = R() < 0.5 ? `rgba(0,0,0,${R() * 0.07})` : `rgba(255,255,255,${R() * 0.08})`; g.fillRect(x, y, w / 2, ch); g.fillStyle = 'rgba(70,64,52,.5)'; g.fillRect(x, y, 3, ch); }
    g.fillStyle = 'rgba(60,55,45,.8)'; g.fillRect(0, y, w, 7); g.fillStyle = 'rgba(255,255,250,.4)'; g.fillRect(0, y + 7, w, 3);
  }
});

export async function build() {
  const clear = std({ color: 0xa8b4ba, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.4, depthWrite: false });
  const K = kit('pfendler', {
    brick: std({ map: brickTex(28, [166, 86, 60], '#c4b8a6'), roughness: 0.92 }),
    stone: pbr('concrete034', { color: 0xffffff, rough: 0.85, ns: 0.5 }),
    rust: std({ map: rustTex(), roughness: 0.9 }),
    cornice: std({ color: 0xebe7dc, roughness: 0.75 }),
    soffit: std({ color: 0xcdc7b9, roughness: 0.8 }),
    fascia: std({ color: 0xd2ccbf, roughness: 0.7 }),
    roof: clayTile(0xd6cfe6, { ns: 1.1 }), // muted brick-red tile, slightly purple of the texture orange (fl-9405973252, arch28)
    sash: std({ color: 0xf1eee6, roughness: 0.5 }),
    door: std({ color: 0x4a2c1c, roughness: 0.55 }),
    bronze: std({ color: 0x3a2c22, roughness: 0.4, metalness: 0.6 }),
    clear,
    lobbyW: std({ color: 0xc7b49a, emissive: 0x6a5232, emissiveIntensity: 0.5, roughness: 0.8 }),
    lobbyC: std({ color: 0xf0e8da, emissive: 0x5a4c38, emissiveIntensity: 0.5, roughness: 0.8 }),
    lobbyF: std({ color: 0x8e7a64, emissive: 0x2e2418, roughness: 0.25, metalness: 0.1 }),
    lamp: std({ color: 0xfff2d8, emissive: 0xffe2b0, emissiveIntensity: 1.3 }),
    frieze: std({ map: carvedLines(['AGRICULTURE'], { w: 1024, h: 128, px: 84, sp: 22, bg: '#ded8ca' }), roughness: 0.85 }),
    steps: std({ color: 0xc6c2b8, roughness: 0.92 }),
    leaf: leafMat({ base: [44, 76, 36], seed: 28 }), bushG: foliageMat({ base: [62, 92, 44], seed: 27 }), bushL: foliageMat({ base: [96, 128, 58], seed: 29 }), leafL: leafMat({ base: [84, 118, 50], seed: 30 }),
    flw: foliageMat({ base: [168, 52, 120], seed: 29 }), flwT: leafMat({ base: [182, 70, 150], seed: 30 }), // urn petunias
    farW: std({ map: farTex({ wall: '#a2543c', win: '#2a2e33', frame: '#e9e5db', bay: 1.5, storey: TOP / 3, ww: 1.1, wh: 2.7, sill: 0.8, seed: 28 }), roughness: 0.9 }),
  }, { FAR: 250 });
  const { B } = K;
  domeShrubs(K, 'bushG', 'leaf'); // clipped yew / boxwood domes along the beds (arch28), not leaf sprays
  const L = frame([-139.51, 394.85], 0.008569); // u east along the front, v south
  const F3 = (a, b, n) => K.face(L(...a), L(...b), L.n(...n));

  // ---------- old block façades ----------
  const grp = (c, n, w = 1.12, p = 0.36) => { const t = n * w + (n - 1) * p, a = c - t / 2; return Array.from({ length: n }, (_, i) => [a + i * (w + p), a + i * (w + p) + w]); };
  const quoins = (f, s, dir) => { for (let y = Y.wt1, k = 0; y < Y.cb - 0.4; y += 0.5, k++) { const w = k % 2 ? 0.55 : 0.95, a = dir > 0 ? s : s - w, b = dir > 0 ? s + w : s; K.blk(B.stone, f, a, y + 0.03, b, y + 0.47, 0, 0.05); } };
  const entab = (f, s0, s1, pr = 0.55) => {
    K.blk(B.cornice, f, s0 - 0.05, Y.cb, s1 + 0.05, Y.cb + 0.32, 0, 0.1);
    blocks(K, f, B.cornice, s0 + 0.1, s1 - 0.1, Y.cb + 0.32, Y.cb + 0.55, 0.1, 0.22, 0.3, 0.15); // dentils
    K.blk(B.cornice, f, s0 - 0.3, Y.cb + 0.55, s1 + 0.3, 14.25, 0, 0.42); // corona
    K.blk(B.cornice, f, s0 - 0.4, 14.25, s1 + 0.4, TOP, 0, pr); // cyma
  };
  // wins: [[s0,s1]...] window columns. o.base 'rust' (1902) or 'stone' (2004); o.top wall top; o.hip true = dentil cornice, else coping band
  const elev = (f, wins, { quo = [], base = 'rust', top = Y.cb, hip = true, third = false, pr = 0.55 } = {}) => {
    const Lf = f.L, hb = wins.map(([a, b]) => [a + 0.1, Y.b0, b - 0.1, Y.b1]);
    if (base === 'rust') K.wall(B.rust, f, 0, Y.bot, Lf, Y.wt1, hb, 1 / 1.8, 1 / 1.8); else K.wall(B.stone, f, 0, Y.bot, Lf, Y.wt1, hb, 0.4, 0.4);
    for (const h of hb) K.win(f, ...h, { dep: 0.25, reveal: B.stone, frame: B.sash, fw: 0.06, cols: 2, blinds: 0.15, flatFrame: true });
    K.blk(B.stone, f, -0.06, Y.wt0, Lf + 0.06, Y.wt1, 0, 0.08); // water table
    const rows = [[Y.f0, Y.f1], [Y.s0, Y.s1], ...(third ? [[12.6, 15.2]] : [])], holes = rows.flatMap(([y0, y1]) => wins.map(([a, b]) => [a, y0, b, y1]));
    K.wall(B.brick, f, 0, Y.wt1, Lf, top, holes, SU, SV);
    for (const h of holes) K.win(f, ...h, { dep: 0.22, reveal: B.brick, frame: B.sash, fw: 0.11, cols: 1, rows: [(h[1] + h[3]) / 2 + 0.25], blinds: 0.35, flatFrame: true, tint: GT });
    for (const [a, b] of wins) { K.blk(B.stone, f, a - 0.08, Y.f0 - 0.14, b + 0.08, Y.f0, -0.02, 0.08); if (third) K.blk(B.stone, f, a - 0.08, 12.46, b + 0.08, 12.6, -0.02, 0.08); }
    K.blk(B.stone, f, -0.04, Y.f1, Lf + 0.04, Y.l1, 0, 0.06); // lintel band over the first floor
    K.blk(B.stone, f, -0.06, Y.sb0, Lf + 0.06, Y.sb1, 0, 0.1); // sill band under the second
    K.blk(B.stone, f, -0.04, Y.s1, Lf + 0.04, Y.l2, 0, 0.06); // band over the second
    if (third) K.blk(B.stone, f, -0.04, 15.2, Lf + 0.04, 15.55, 0, 0.06);
    for (const q of quo) quoins(f, q[0], q[1]);
    if (hip) entab(f, 0, Lf, pr); else K.blk(B.stone, f, -0.05, top, Lf + 0.05, top + 0.55, 0, 0.06);
  };
  const W4 = (c) => grp(c, 4), side = (L0) => [...grp(3.6, 3), ...grp(L0 / 2, 2), ...grp(L0 - 3.6, 3)];
  { const f = F3([0, 0], [9.13, 0], [0, -1]); elev(f, W4(4.565), { quo: [[0, 1], [f.L, -1]] }); }
  { const f = F3([41.05, 0], [50.18, 0], [0, -1]); elev(f, W4(4.565), { quo: [[0, 1], [f.L, -1]] }); }
  elev(F3([9.13, 0.6], [19.01, 0.6], [0, -1]), [...grp(2.6, 2), ...grp(7.28, 2)], { pr: 1.15 });
  elev(F3([31.17, 0.6], [41.05, 0.6], [0, -1]), [...grp(2.6, 2), ...grp(7.28, 2)], { pr: 1.15 });
  elev(F3([9.13, 0], [9.13, 0.6], [1, 0]), []); elev(F3([41.05, 0], [41.05, 0.6], [-1, 0]), []);
  { const f = F3([0, 0], [0, 19.5], [-1, 0]); elev(f, side(f.L), { quo: [[0, 1], [f.L, -1]] }); }
  { const f = F3([50.18, 0], [50.18, 19.65], [1, 0]); elev(f, side(f.L), { quo: [[0, 1], [f.L, -1]] }); }
  { const f = F3([0, 19.5], [9.73, 19.5], [0, 1]); elev(f, grp(4.565, 3), { quo: [[0, 1]] }); }
  { const f = F3([42.27, 19.65], [50.18, 19.65], [0, 1]); elev(f, grp(3.95, 3), { quo: [[f.L, -1]] }); }
  { const f = F3([9.73, 19.5], [42.27, 19.5], [0, 1]); K.wall(B.brick, f, 0, 12.5, f.L, Y.cb, [], SU, SV); K.blk(B.stone, f, -0.04, Y.s1, f.L, Y.l2, 0, 0.06); entab(f, 0, f.L); }
  hipRoof(K, L.ring([[0, 0], [50.18, 0], [50.18, 19.6], [0, 19.6]]), { wall: W_O, slope: KR, ov: OV, inset: INS, fh: FH, rsu: 0.2, top: 'membrane' });

  // ---------- centre pavilion: rusticated three-arch arcade, AGRICULTURE frieze, pilasters, pediment ----------
  {
    const f = F3([19.01, -2.14], [31.17, -2.14], [0, -1]), P = f.P, Lf = f.L, cs = [Lf / 6, Lf / 2, (5 * Lf) / 6], A0 = 1.2, SP = 4.75, CR = 5.85, HW = 1.1, DP = 0.7;
    K.wall(B.rust, f, 0, Y.bot, Lf, 6.65, cs.map((c) => [c - HW, A0, c + HW, CR]), 1 / 1.8, 1 / 1.8);
    cs.forEach((c, i) => {
      archWin(K, f, c - HW, A0, c + HW, SP, CR, { wall: B.rust, su: 1 / 1.8, sv: 1 / 1.8, reveal: B.stone, dep: DP, cols: 0, frame: B.door, fw: 0.08, n: 12, blinds: 0 });
      archBand(K, f, B.stone, c, HW, SP, CR, 0.42, 0.06, { key: 0.42, n: 12 });
      K.blk(B.stone, f, c - HW - 0.3, SP - 0.28, c - HW, SP, 0, 0.1); K.blk(B.stone, f, c + HW, SP - 0.28, c + HW + 0.3, SP, 0, 0.1); // imposts
      if (i === 1) { // clear entrance doors with a lobby behind
        K.quad(B.clear, f, c - HW, A0, c + HW, SP, -DP + 0.04);
        for (const [a, b] of [[c - HW, c - HW + 0.1], [c - 0.05, c + 0.05], [c + HW - 0.1, c + HW]]) K.blk(B.bronze, f, a, A0, b, SP, -DP + 0.02, -DP + 0.08);
        for (const [a, b] of [[A0, A0 + 0.2], [3.55, 3.65], [SP - 0.1, SP]]) K.blk(B.bronze, f, c - HW, a, c + HW, b, -DP + 0.02, -DP + 0.08);
        lobby(K, f, c - 1.2, c + 1.2, A0, 4.8, SP - A0);
      } else { // panelled oak doors
        K.quad(B.door, f, c - HW, A0, c + HW, SP, -DP + 0.04);
        for (const s of [c - 0.6, c + 0.6]) for (const [y0, y1] of [[A0 + 0.25, A0 + 1.2], [A0 + 1.45, SP - 0.3]]) K.blk(B.door, f, s - 0.35, y0, s + 0.35, y1, -DP + 0.04, -DP + 0.08);
      }
      K.prism(B.steps, L.ring([[19.01 + c - HW, -2.14 - 0.02], [19.01 + c + HW, -2.14 - 0.02], [19.01 + c + HW, -2.14 + DP], [19.01 + c - HW, -2.14 + DP]]), 0, A0);
    });
    K.blk(B.stone, f, -0.08, 6.65, Lf + 0.08, 7.25, 0, 0.14); K.blk(B.stone, f, -0.14, 7.25, Lf + 0.14, 7.55, 0, 0.24); // arcade entablature
    const pil = [[0, 0.8], [Lf / 3 - 0.36, Lf / 3 + 0.36], [(2 * Lf) / 3 - 0.36, (2 * Lf) / 3 + 0.36], [Lf - 0.8, Lf]];
    const wins = cs.map((c) => [c - 0.7, 8.4, c + 0.7, 11.7]), smalls = cs.map((c) => [c - 0.5, 12.35, c + 0.5, 13.65]);
    K.wall(B.brick, f, 0, 7.55, Lf, 14.3, [...wins, ...smalls], SU, SV);
    for (const h of wins) {
      K.win(f, ...h, { dep: 0.25, reveal: B.stone, frame: B.sash, fw: 0.11, cols: 1, rows: [10.3], blinds: 0.35, flatFrame: true, tint: GT });
      K.blk(B.stone, f, h[0] - 0.12, 8.22, h[2] + 0.12, 8.4, -0.02, 0.12); K.blk(B.stone, f, h[0] - 0.18, 11.7, h[2] + 0.18, 12.0, 0, 0.12); // sill, cornice head
      K.blk(B.stone, f, h[0] - 0.14, 8.4, h[0], 11.7, 0, 0.05); K.blk(B.stone, f, h[2], 8.4, h[2] + 0.14, 11.7, 0, 0.05); // architrave
    }
    for (const h of smalls) { archWin(K, f, h[0], h[1], h[2], 13.15, 13.65, { wall: B.brick, su: SU, sv: SV, reveal: B.stone, dep: 0.2, cols: 1, frame: B.sash, fw: 0.06, blinds: 0.2 }); archBand(K, f, B.stone, (h[0] + h[2]) / 2, 0.5, 13.15, 13.65, 0.14, 0.05); K.blk(B.stone, f, h[0] - 0.08, 12.25, h[2] + 0.08, 12.35, -0.02, 0.08); }
    for (const [a, b] of pil) { K.blk(B.stone, f, a, 7.55, b, 13.95, 0, 0.15); K.blk(B.stone, f, a - 0.06, 7.55, b + 0.06, 7.95, 0, 0.2); K.blk(B.stone, f, a - 0.08, 13.95, b + 0.08, 14.3, 0, 0.24); }
    K.blk(B.stone, f, -0.1, 14.3, Lf + 0.1, 15.0, 0, 0.12); // frieze
    B.frieze.q(P(Lf / 2 - 2.6, 14.4, 0.13), P(Lf / 2 + 2.6, 14.4, 0.13), P(Lf / 2 + 2.6, 14.9, 0.13), P(Lf / 2 - 2.6, 14.9, 0.13), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    K.blk(B.cornice, f, -0.15, 15.0, Lf + 0.15, 15.2, 0, 0.18);
    blocks(K, f, B.cornice, 0, Lf, 15.2, 15.38, 0.18, 0.3, 0.3, 0.15);
    K.blk(B.cornice, f, -0.6, 15.38, Lf + 0.6, 15.75, 0, 0.6);
    // pediment: raking cornices, stone tympanum, roof running back into the main hip
    const kp = (19.2 - 16.15) / (Lf / 2 + 0.6);
    slab(f, B.cornice, -0.6, 16.15, Lf / 2, 19.2, 0.45, 0, 0.6); slab(f, B.cornice, Lf / 2, 19.2, Lf + 0.6, 16.15, 0.45, 0, 0.6);
    B.brick.tri(P(-0.4, 15.75, -0.05), P(Lf + 0.4, 15.75, -0.05), P(Lf / 2, 18.85, -0.05), [-0.4 * SU, 15.75 * SV], [(Lf + 0.4) * SU, 15.75 * SV], [(Lf / 2) * SU, 18.85 * SV]); // brick tympanum
    for (let s = 0.3; s < Lf - 0.2; s += 0.34) if (Math.abs(s - Lf / 2) > 0.3) { const y = 16.15 + (Math.min(s, Lf - s) + 0.6) * kp - 0.45; K.blk(B.cornice, f, s - 0.07, y - 0.16, s + 0.07, y, 0, 0.14); }
    gableRoof(K, L, 19.01, -2.14, 31.17, 9.5, 'v', 16.15 + 0.6 * kp, 19.2, { ov: 0.6, far: true });
    for (const [u, sd] of [[19.01, -1], [31.17, 1]]) { // pavilion returns
      const g = F3([u, -2.14], [u, 0.6], [sd, 0]);
      K.wall(B.rust, g, 0, Y.bot, g.L, 6.65, [], 1 / 1.8, 1 / 1.8); K.blk(B.stone, g, 0, 6.65, g.L, 7.25, 0, 0.14); K.blk(B.stone, g, 0, 7.25, g.L, 7.55, 0, 0.24);
      K.wall(B.brick, g, 0, 7.55, g.L, 14.3, [], SU, SV);
      const a = sd < 0 ? g.L - 0.6 : 0, b = sd < 0 ? g.L : 0.6;
      K.blk(B.stone, g, a, 7.55, b, 13.95, 0, 0.15); K.blk(B.stone, g, a, 13.95, b, 14.3, 0, 0.24);
      K.blk(B.stone, g, 0, 14.3, g.L, 15.0, 0, 0.12); K.blk(B.cornice, g, 0, 15.0, g.L, 15.2, 0, 0.18); K.blk(B.cornice, g, 0, 15.38, g.L, 16.15, 0, 0.6); K.blk(B.cornice, g, 0, 15.2, g.L, 15.38, 0, 0.3);
    }
    // steps: six risers to the arcade floor, low stone cheeks at the piers, a pair of steel rails per arch
    const st = (u0, u1) => { for (let j = 0; j < 6; j++) { const y = A0 - j * 0.2, v1 = -2.14 - j * 0.33, v0 = v1 - 0.33; K.prism(B.steps, L.ring([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), 0, y); } };
    st(19.4, 30.78);
    for (const s of [0.39, Lf / 3, (2 * Lf) / 3, Lf - 0.39]) { const u = 19.01 + s; K.prism(B.stone, L.ring([[u - 0.3, -4.12], [u + 0.3, -4.12], [u + 0.3, -2.14], [u - 0.3, -2.14]]), 0, 1.45); }
    for (const c of cs) for (const d of [-0.85, 0.85]) {
      const u = 19.01 + c + d, p = (v, y) => { const q = L(u, v); return [q[0], y, q[1]]; };
      railing(K, [p(-2.3, A0), p(-4.12, 0.03)], { h: 0.95, gap: 0, mid: false, buf: B.steel, r: 0.024 });
    }
  }

  // ---------- 2004 south block: legs, lab block, court, link / atrium ----------
  const PCS = [
    { r: [[9.12, 24], [15.26, 24], [15.26, 43.49], [9.12, 43.49]], h: TOP, hip: 3.0 },
    { r: [[35.5, 20.19], [42.27, 20.19], [42.27, 43.49], [35.5, 43.49]], h: TOP, hip: 3.3 },
    { r: [[17.5, 24], [29.5, 24], [29.5, 43.49], [30.97, 43.49], [30.97, 46.7], [15.26, 46.54], [15.26, 43.49], [17.5, 43.49]], h: 18.1 },
    { r: [[29.5, 39], [35.5, 39], [35.5, 43.49], [29.5, 43.49]], h: 17.2 },
    { r: [[29.5, 24], [35.5, 24], [35.5, 39], [29.5, 39]], h: 15.5 },
    { r: [[9.73, 19.5], [35.5, 19.5], [35.5, 24], [17.5, 24], [17.5, 43.49], [15.26, 43.49], [15.26, 24], [9.73, 24]], h: 13.5, sky: true },
  ];
  const OLDR = { r: [[0, 0], [50.18, 0], [50.18, 20.2], [0, 20.2]], h: TOP };
  const inP = (u, v, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [p, q] = r[j]; if ((b > v) !== (q > v) && u < ((p - a) * (v - b)) / (q - b) + a) c = !c; } return c; };
  const hAt = (u, v, self) => { let m = 0; for (const p of [OLDR, ...PCS]) if (p !== self && inP(u, v, p.r)) m = Math.max(m, p.h); return m; };
  for (const pc of PCS) {
    const r = pc.r, n = r.length;
    for (let i = 0; i < n; i++) {
      const a = r[i], b = r[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.05) continue;
      const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]; let nn = [d[1], -d[0]];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (inP(mid[0] + nn[0] * 0.05, mid[1] + nn[1] * 0.05, r)) nn = [-nn[0], -nn[1]];
      const k = Math.max(1, Math.ceil(len / 0.5)), hs = Array.from({ length: k }, (_, j) => { const t = (j + 0.5) / k; return hAt(a[0] + d[0] * len * t + nn[0] * 0.3, a[1] + d[1] * len * t + nn[1] * 0.3, pc); });
      for (let j0 = 0; j0 < k;) {
        let j1 = j0; while (j1 + 1 < k && hs[j1 + 1] === hs[j0]) j1++;
        const hn = hs[j0], t0 = j0 / k, t1 = (j1 + 1) / k, pa = [a[0] + d[0] * len * t0, a[1] + d[1] * len * t0], pb = [a[0] + d[0] * len * t1, a[1] + d[1] * len * t1];
        j0 = j1 + 1;
        const wallTop = pc.hip ? Y.cb : pc.h - 0.55;
        if (hn >= pc.h - 0.05) continue;
        const f = F3(pa, pb, nn);
        if (hn < 0.5) {
          const nb = f.L >= 3 ? Math.max(1, Math.round((f.L - 1) / 4.4)) : 0, wins = Array.from({ length: nb }, (_, q) => grp((f.L * (q + 0.5)) / nb, 2)).flat();
          if (pc.sky && f.L > 6) { // glazed link: stone base, a tall curtain wall in a brick frame
            K.wall(B.stone, f, 0, Y.bot, f.L, Y.wt1, [], 0.4, 0.4); K.blk(B.stone, f, -0.06, Y.wt0, f.L + 0.06, Y.wt1, 0, 0.08);
            const g = f.L > 2.4 ? [[0.6, Y.f0, f.L - 0.6, 11.6]] : [];
            K.wall(B.brick, f, 0, Y.wt1, f.L, wallTop, g, SU, SV);
            if (g.length) K.curtain(f, 0.6, Y.f0, f.L - 0.6, 11.6, { dep: 0.15, mbuf: B.sash, reveal: B.stone, bay: 1.5, rows: [7.0, 8.3], mw: 0.08, md: 0.12, blinds: 0.1 });
            K.blk(B.stone, f, -0.05, wallTop, f.L + 0.05, pc.h, 0, 0.06);
          } else elev(f, wins, { base: 'stone', top: wallTop, hip: !!pc.hip, third: !pc.hip && pc.h > 17 });
        } else {
          K.wall(B.brick, f, 0, hn - 0.2, f.L, wallTop, [], SU, SV);
          if (pc.hip) entab(f, 0, f.L); else K.blk(B.stone, f, -0.05, wallTop, f.L + 0.05, pc.h, 0, 0.06);
        }
      }
    }
    if (pc.hip) hipRoof(K, L.ring(r), { wall: W_L, slope: KL, ov: OV, inset: pc.hip, fh: FH, rsu: 0.2, top: 'roof' });
    else K.flatRoof(L.ring(r), pc.h - 0.55, { ph: 0.55, t: 0.25, roof: 'membrane', cop: 'stone' });
  }
  // atrium skylights over the link, rooftop units on the lab block
  for (const [u0, v0, u1, v1] of [[12.0, 20.6, 16.5, 23.0], [19.5, 20.6, 24.5, 23.0], [26.5, 20.6, 31.5, 23.0], [15.6, 27.0, 17.2, 40.0]]) {
    K.prism(B.sash, L.ring([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), 12.95, 13.25);
    K.prism(B.glass, L.ring([[u0 + 0.1, v0 + 0.1], [u1 - 0.1, v0 + 0.1], [u1 - 0.1, v1 - 0.1], [u0 + 0.1, v1 - 0.1]]), 13.25, 13.75);
  }
  for (const [u0, v0, u1, v1, h] of [[20.0, 28.0, 24.0, 33.0, 1.8], [25.0, 35.0, 28.0, 38.0, 1.4], [20.5, 38.5, 23.0, 41.0, 1.2]]) K.prism(B.steel, L.ring([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), 17.55, 17.55 + h);
  // west service door with a steel canopy on the west leg
  { const f = F3([9.12, 24], [9.12, 43.49], [-1, 0]); K.blk(B.steel, f, 15.2, 3.0, 18.6, 3.15, 0, 1.6); }

  // downspouts
  for (const [u, v] of [[9.28, 0.75], [40.9, 0.75], [-0.15, 19.65], [50.33, 19.8], [9.0, 43.6], [42.4, 43.6]]) { const p = L(u, v); K.cyl(B.fascia, p[0], p[1], 0.06, 0, TOP + 0.3, 6); }

  // far LOD: plan prisms with the window texture (roofs add their own far planes)
  K.prism(K.F.farW, L.ring([[0, 0], [9.13, 0], [9.13, 0.6], [19.01, 0.6], [19.01, -2.14], [31.17, -2.14], [31.17, 0.6], [41.05, 0.6], [41.05, 0], [50.18, 0], [50.18, 19.65], [0, 19.65]]), 0, TOP, 1 / 4.4, 3 / TOP, { top: false });
  for (const pc of PCS) K.prism(K.F.farW, L.ring(pc.r), 0, pc.hip ? TOP : pc.h, 1 / 4.4, 3 / TOP, { top: false });

  // ---------- site: front beds and shrubs, entrance plaza, west bike pad ----------
  const flat = (buf, r, y = 0.03, s = 0.3) => K.fillPoly(buf, L.ring(r), y, s);
  // foundation beds (arch28): a deep mulch bed, a near-continuous back row of clipped yews against the base, a lower front row of
  // lighter mounding shrubs, and a big shrub either side of the steps
  flat(B.mulch, [[-1.0, -2.9], [18.7, -2.9], [18.7, 0.6], [-1.0, 0.6]], 0.025);
  flat(B.mulch, [[31.5, -2.9], [51.2, -2.9], [51.2, 0.6], [31.5, 0.6]], 0.025);
  const sh = [], lo = []; for (let u = 0.3; u < 18.4; u += 1.15) sh.push(L(u, u > 9.13 ? -0.65 : -1.05)); for (let u = 32.0; u < 50.6; u += 1.15) sh.push(L(u, u < 41.05 ? -0.65 : -1.05));
  for (let u = 0.9; u < 17.6; u += 1.9) lo.push(L(u + ((u * 7) % 0.6), -2.15)); for (let u = 32.8; u < 50.2; u += 1.9) lo.push(L(u + ((u * 7) % 0.6), -2.15));
  K.shrubs(sh, 0.7, 1.15);
  bushes(B.bushL, B.leafL, lo, 0.5, 0.5);
  K.shrubs([L(17.6, -1.5), L(32.6, -1.5)], 1.25, 2.4);
  flat(B.conc, [[18.7, -4.12], [31.5, -4.12], [31.5, -7.0], [18.7, -7.0]], 0.04);
  flat(B.conc, [[-3.0, 21.0], [8.9, 21.0], [8.9, 33.0], [-3.0, 33.0]], 0.035);
  for (let v = 24.0; v < 32.5; v += 1.0) { const p = L(6.8, v); K.rack(p[0], p[1], Math.atan2(L.n(1, 0)[1], L.n(1, 0)[0])); }
  flat(B.conc, [[5.8, 37.8], [9.12, 37.8], [9.12, 42.8], [5.8, 42.8]], 0.04);

  // ---------- front lawn to Mitch Daniels Blvd (fl-9405973252): the straight mall walk from the street sidewalk to the steps, the black
  // three-rail iron fence along the back of the sidewalk (open at the walk), two big shade trees either side and a planter urn at the curb.
  const swZ = (x) => (x < -117.26 ? 363.17 + ((x + 148.58) / 31.32) * 0.58 : 363.75 + ((x + 117.26) / 35.17) * 1.1); // OSM footway centre
  const fz = (x) => swZ(x) + 1.55;
  const WU0 = 23.5, WU1 = 26.7, wv = (u) => { const x = L(u, 0)[0], z = fz(x) - 0.25; return -(x + 139.51) * Math.sin(0.008569) + (z - 394.85) * Math.cos(0.008569); }; // v of the fence line
  flat(B.conc, [[WU0, wv(WU0)], [WU1, wv(WU1)], [WU1, -7.0], [WU0, -7.0]], 0.045);
  const gx0 = L(WU0, -20)[0] - 0.15, gx1 = L(WU1, -20)[0] + 0.15, run = (x0, x1) => { const p = []; for (let x = x0; x < x1 - 0.01; x += 2.9) p.push([x, fz(x)]); p.push([x1, fz(x1)]); return p; };
  ironFence(K, run(-146.0, gx0)); ironFence(K, run(gx1, -84.5));
  { const x = -104.5, z = swZ(x) - 1.6; K.cyl(B.stone, x, z, 0.32, -0.5, 0.12, 12); K.cyl(B.stone, x, z, 0.2, 0.12, 0.3, 12); K.cyl(B.stone, x, z, 0.3, 0.3, 0.62, 12, 0.48); K.cyl(B.stone, x, z, 0.5, 0.62, 0.68, 12); bushes(B.flw, B.flwT, [[x, z]], 0.42, 0.28, { y: 0.6 }); }
  const TREES = [[-123.3, 372.3, 'linden', 1.3], [-101.5, 372.7, 'locust', 1.55], [-96.0, 384.5, 'maple', 1.25]];
  const TCLR = TREES.map(([x, z]) => [[x - 1.2, z - 1.2], [x + 1.2, z - 1.2], [x + 1.2, z + 1.2], [x - 1.2, z + 1.2]]);

  // fl-9405973252 / arch28: the front-lawn trees are big, full and mid green, not the default dark crowns. The linden left of the walk
  // is broad and dense down to ~2.5 m; the tree right of the walk is a tall sycamore (pale bark, crown from ~6 m to ~22 m), drawn with
  // the locust branching but a taller, narrower crown; the maple behind it fills the gap in front of the east wing.
  const pal = (late, autumn) => ({ late, summer: late, autumn, spring: ['#8cb040'], winter: ['#6a5a40'] });
  const species = {
    linden: { crown: [4.5, 5.4, 4.5], cy: 7.4, clusters: 58, cr: 1.6, pal: pal(['#557f34', '#4a7430', '#62903c', '#4f7a30'], ['#b8a838', '#a29a34', '#c4a83c']) },
    locust: { trunkH: 5.6, crown: [4.3, 5.6, 4.3], cy: 9.9, clusters: 50, cr: 1.4, bark: '#7c766a', pal: pal(['#5f8f36', '#6d9c3e', '#527f30', '#689440'], ['#d2b33c', '#c9a534', '#dcc14e']) },
    maple: { clusters: 52, cr: 1.55, pal: pal(['#4f8234', '#5a8e3a', '#46762e'], ['#c2401c', '#d8661e', '#e08a22']) },
  };
  const h = K.finish({ solids: [RING], centre: [-115, 417], trees: TREES, species });
  const vx = -114.4, vz = 372, tx = -114.4, tz = 405;
  const CLEAR = L.ring([[-3, -3], [18.5, -3], [18.5, -7], [31.7, -7], [31.7, -3], [53.2, -3], [53.2, 22.5], [45.3, 22.5], [45.3, 46.3], [15.0, 46.3], [15.0, 46.0], [5.8, 46.0], [5.8, 33.0], [-3, 33.0]]);
  return { ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, clear: [CLEAR, ...TCLR], replaces: ['way/117396619'] };
}
