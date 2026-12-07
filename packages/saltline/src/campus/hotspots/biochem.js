// Biochemistry Building (BCHM), the old Agricultural Chemistry Building: 1929 north-south range on University Street and its 1938 south
// range (an L), three storeys and an attic over a raised basement, red-brown brick with limestone, a hipped tile roof with a flat deck,
// arched dormers and a brick cupola; low 1950s infill and north-west block in the angle; the 1981 west addition (three storeys, flat).
// Purdue GIS buildingidlong 70, OSM way/117396603. build() -> contract object. Helpers: lib/alt-dorms-w-ag-west.js.
// References in reference/alt/biochem/ (Purdue Libraries campus buildings database):
//  - cb70-0 (east portal today): four limestone pilasters with carved capitals, AGRICULTURAL CHEMISTRY on the entablature, carved panels
//    between the floor 1 and 2 windows, a limestone door surround with a carved hood, two black bracket lanterns, six steps, four black rails.
//  - cb70-1, cb70-3, cb70-4 (east front): 19 bays (5 + 9 + 5, the middle nine 0.8 m proud), stone water table, a stone band at the
//    entablature line, an attic storey, three arched dormers on the east slope round the cupola (square brick stage with arched openings,
//    smaller belfry stage, cap).
//  - cb70-2 (from the south-east): the 1938 south range, five arched dormers, four limestone pilasters at the south entrance.
// Measured from the GIS ring, the 0.15 m orthos and USGS 3DEP LiDAR: eave 12.6 m at the wall line, hip slope 0.52, flat deck 15.25 m,
// west-slope dormers at z 466.5-500.5 (peaks 14.5), cupola (-188.3, 491.5) 5.2 m square to 20.2, belfry to 23.6, finial 24.3; 1981
// addition roof 12.2 (parapet 13.2), penthouse 18.1, west stair 15.1; north-west block 4.1; infill 5.2. No photos of the west side or the
// 1981 addition were found: those facades are designed from the massing.
import { kit, farTex, cv, ctex } from './lib/g5-farwest-kit.js';
import { std } from './lib/common.js';
import { brickTex } from './lib/alt-dorms-w-tudor.js';
import { clayTile, carvedTex, hipRoof, sconce, archDormer, railing } from './lib/alt-dorms-w-fh.js';
import { SU, SV, pieceKit, hostas, walk, bin, replant, agwMats } from './lib/alt-dorms-w-ag-west.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/biochem.json';

const NOTREES = typeof location !== 'undefined' && /[?&]notrees=1/.test(location.search);

const zS = (x) => 520.91 + 0.0311 * (x + 180.08); // south wall line of the 1938 range
const xE = (z) => -178.3 - 0.0305 * (z - 461.16); // east wall line (GIS grid is turned ~1.7 deg)
const RR = [[-196.84, 460.9], [-178.3, 461.16], [-180.08, 520.91], [-214.15, 519.85], [-213.78, 503.25], [-198.09, 503.9]]; // roof ring (L)
const WR = [[-196.84, 460.9], [-178.3, 461.16], [xE(476.9), 476.9], [xE(476.9) + 0.8, 476.9], [xE(505.15) + 0.8, 505.15], [xE(505.15), 505.15], [-180.08, 520.91],
  [-192.1, zS(-192.1)], [-202.1, zS(-202.1)], [-214.15, 519.85], [-213.78, 503.25], [-198.09, 503.9]]; // wall ring (main + south range)
const PAV = [[-192.1, zS(-192.1) - 0.3], [-192.1, 523.9], [-202.1, 523.9], [-202.1, zS(-202.1) - 0.3]]; // south entrance pavilion
const NWB = [[-208.6, 461.3], [-196.9, 461.3], [-196.6, 469.5], [-208.6, 469.5]]; // low north-west block
const INF = [[-206.2, 493.4], [-197.7, 493.4], [-197.9, 503.75], [-206.2, 503.75]]; // infill in the angle
const ADDN = [[-237.5, 496.4], [-215.3, 496.4], [-215.3, 503.35], [-213.9, 503.35], [-213.9, 519.9], [-237.5, 520.1]]; // 1981 addition
const ST = [[-242.4, 508.6], [-237.4, 508.6], [-237.4, 512.6], [-242.4, 512.6]]; // its west stair tower
const PH = [[-232, 501.2], [-221.5, 501.2], [-221.5, 513.5], [-232, 513.5]]; // penthouse
const CLEAR = [[-213, 447], [-174.6, 447], [-174.6, 526], [-210, 526], [-210, 529], [-275, 529], [-275, 505], [-252, 505], [-252, 494], [-213, 494]];

const WALL = 10.4 + 2.2, K52 = 0.52;
const FL = { b: [0.35, 0.95, 1.05], f1: [1.85, 4.35, 1.35], f2: [5.35, 7.85, 1.35], f3: [9.55, 11.0, 1.3] }; // [y0, y1, width]
const ZF = 491.03; // frontispiece centre

// carved limestone ornament (capitals, spandrel panels, cartouche): scrolls and leaves in low relief, drawn on canvas
function ornTex(seed = 3) {
  const c = cv(256, 128), g = c.getContext('2d'); let s = seed; const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  g.fillStyle = '#d3c8ad'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#a99d82'; g.lineWidth = 6; g.strokeRect(5, 5, 246, 118);
  for (let i = 0; i < 9; i++) {
    const x = 28 + i * 25 + (R() - 0.5) * 6, y = 64 + (i % 2 ? -14 : 14), r = 12 + R() * 6;
    g.lineWidth = 5; g.strokeStyle = '#8c8068'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 1.6); g.stroke();
    g.lineWidth = 2; g.strokeStyle = '#ece4cf'; g.beginPath(); g.arc(x - 1, y - 1, r - 3, Math.PI, Math.PI * 1.9); g.stroke();
    g.fillStyle = '#968a71'; g.beginPath(); g.arc(x, y, 3.5, 0, 6.283); g.fill();
  }
  g.lineWidth = 3; g.strokeStyle = '#9a8e75'; g.beginPath(); g.moveTo(14, 64); for (let x = 14; x <= 242; x += 4) g.lineTo(x, 64 + Math.sin(x / 12.5) * 18); g.stroke();
  return ctex(c);
}

export async function build() {
  const K = kit('biochem', {
    ...agwMats(),
    brick: std({ map: brickTex(70, [104, 48, 37], '#8a8174'), roughness: 0.92 }), // red-brown with dark headers (cb70-0)
    brick81: std({ map: brickTex(81, [110, 56, 43], '#8a8378'), roughness: 0.93 }), // 1981 addition, matched brick
    farB: std({ map: farTex({ wall: '#7f3e2e', win: '#2c3236', frame: '#cbc2ad', bay: 3.14, storey: 3.75, ww: 1.35, wh: 2.4, sill: 1.0 }), roughness: 0.9 }),
    far81: std({ map: farTex({ wall: '#7c4232', win: '#2a2f33', frame: '#5a4a3c', bay: 1.5, storey: 4.1, ww: 1.2, wh: 1.6, sill: 1.0 }), roughness: 0.9 }),
    roof: clayTile(0x8e7f7c), // weathered red-brown tile (ortho)
    frieze: std({ map: carvedTex('AGRICULTURAL  CHEMISTRY', { w: 2048, h: 128, px: 70, sp: 22 }), roughness: 0.85 }),
    orn: std({ map: ornTex(3), roughness: 0.85 }),
    dfront: std({ color: 0xe0dbcd, roughness: 0.6 }), // painted dormer fronts (cb70-2)
    louvre: std({ color: 0x2e2c2a, roughness: 0.8 }),
    membrane: std({ color: 0x83878b, roughness: 0.95 }), // grey deck (ortho)
  }, { FAR: 250 });
  const { B, F } = K;
  const pieces = [{ ring: WR, top: 12.6 }, { ring: PAV, top: 12.5 }, { ring: NWB, top: 4.6 }, { ring: INF, top: 5.25 }, { ring: ADDN, top: 13.2 }, { ring: ST, top: 15.1 }];
  const { coverAt, plain, grid } = pieceKit(K, pieces);

  // ---------------------------------------------------------------- roof: tile hips round a flat deck, arched dormers, cupola
  const hr = hipRoof(K, RR, { wall: WALL, slope: K52, ov: 1.3, inset: 5.2, fh: 0.32, rsu: 0.2, top: 'membrane' });
  const TOP = hr.ys + 0.02;
  const fE = K.face(RR[1], RR[2], [1, 0]), fW = K.face(RR[5], RR[0], [-1, 0]), fS = K.face(RR[2], RR[3], [0, 1]);
  const dorm = { w: 2.0, hs: 1.0, ar: 0.42 };
  for (const z of [466.5, 472, 478, 483.7, 489.5, 494.7, 500.5]) archDormer(K, fW, fW.at(-197.5, z), 0.9, WALL, K52, dorm);
  for (const z of [485.5, 491.5, 497.8]) archDormer(K, fE, fE.at(-179, z), 0.9, WALL, K52, dorm);
  for (const x of [-208.5, -202.7, -197.1, -191.4, -185.6]) archDormer(K, fS, fS.at(x, 520.5), 0.9, WALL, K52, dorm);
  const YD = hr.yi; // deck level
  for (const [x, z, h] of [[-188, 471, 16.6], [-188, 479, 16.2], [-186, 496, 17.5], [-188, 503, 16.4], [-186, 515, 17.6], [-206, 511, 17.2]]) { K.box(B.unit, x - 0.45, YD, z - 0.45, x + 0.45, h - 0.12, z + 0.45); K.box(B.coping, x - 0.55, h - 0.12, z - 0.55, x + 0.55, h, z + 0.55); }
  // cupola: square brick stage with an arched opening each side, stone cornice, smaller belfry stage, cap and finial (cb70-1..4)
  {
    const cx = -188.3, cz = 491.5;
    const arch = (buf, f, s, y0, y1, w, o) => { // rectangle + semicircular head, flat on the face at offset o
      const hw = w / 2, ys = y1 - hw, N = 8; K.quad(buf, f, s - hw, y0, s + hw, ys, o);
      for (let i = 0; i < N; i++) { const a0 = Math.PI * (i / N), a1 = Math.PI * ((i + 1) / N); buf.tri(f.P(s, ys, o), f.P(s + Math.cos(a0) * hw, ys + Math.sin(a0) * hw, o), f.P(s + Math.cos(a1) * hw, ys + Math.sin(a1) * hw, o), [0, 0], [1, 0], [1, 1]); }
    };
    const stage = (hw, y0, y1, ow, oy0, oy1, frame) => {
      const ring = [[cx - hw, cz - hw], [cx + hw, cz - hw], [cx + hw, cz + hw], [cx - hw, cz + hw]];
      for (const f of K.ringFaces(ring)) {
        K.wall(B.brick, f, 0, y0, f.L, y1, [], SU, SV); K.quad(F.farB, f, 0, y0, f.L, y1, 0, 0.3, 0.3);
        if (frame) arch(B.dfront, f, f.L / 2, oy0 - 0.12, oy1 + 0.12, ow + 0.24, 0.01);
        arch(B.louvre, f, f.L / 2, oy0, oy1, ow, 0.02);
        K.blk(B.stone, f, f.L / 2 - ow / 2 - 0.2, oy0 - 0.2, f.L / 2 + ow / 2 + 0.2, oy0 - 0.06, 0, 0.08);
        for (const sd of [0.12, f.L - 0.12]) K.blk(B.stone, f, sd - 0.12, y0, sd + 0.12, y1, 0, 0.04); // stone quoin strips
      }
      K.box(B.stone, cx - hw - 0.18, y1, cz - hw - 0.18, cx + hw + 0.18, y1 + 0.32, cz + hw + 0.18);
    };
    stage(2.6, YD - 0.1, 20.0, 1.25, 16.3, 19.2, true);
    stage(1.55, 20.32, 23.2, 0.8, 21.0, 22.7, true);
    K.box(B.roof, cx - 1.4, 23.52, cz - 1.4, cx + 1.4, 23.62, cz + 1.4);
    K.cyl(B.roof, cx, cz, 1.4, 23.62, 24.0, 4, 0.25); K.cyl(B.coping, cx, cz, 0.06, 24.0, 24.35, 6);
  }

  // ---------------------------------------------------------------- elevations of the 1929/1938 ranges
  const cov = (f, s) => coverAt(f, s, WR);
  const elev = (f, bays, o = {}) => {
    const holes = [], ops = [];
    for (const s of bays) for (const k of ['b', 'f1', 'f2', 'f3']) {
      const [y0, y1, w] = FL[k];
      if (o.door !== undefined && Math.abs(s - o.door) < 0.1 && (k === 'b' || k === 'f1')) continue;
      if (cov(f, s) >= y0 - 0.05 || cov(f, s - w / 2) >= y0 - 0.05 || cov(f, s + w / 2) >= y0 - 0.05) continue;
      const ww = o.door !== undefined && Math.abs(s - o.door) < 0.1 && k === 'f2' ? 1.2 : w;
      holes.push([s - ww / 2, y0, s + ww / 2, y1]); ops.push([s, k, y0, y1, ww]);
    }
    if (o.door !== undefined) holes.push([o.door - 0.72, 1.2, o.door + 0.72, 4.3]);
    K.wall(B.brick, f, 0, -0.5, f.L, TOP, holes, SU, SV);
    K.quad(F.farB, f, 0, -0.5, f.L, TOP, 0, 1 / 3.14, 1 / 3.75);
    for (const [s, k, y0, y1, w] of ops) {
      const s0 = s - w / 2, s1 = s + w / 2;
      if (k === 'b') { K.win(f, s0, y0, s1, y1, { dep: 0.2, reveal: B.stone, frame: B.bronze, fw: 0.06, cols: 2, tint: [0.12, 0.13, 0.14], blinds: 0, flatFrame: true }); continue; }
      // replacement windows: tall lower light, middle light, small top light (cb70-0)
      const h = y1 - y0, rows = k === 'f3' ? [y0 + h * 0.6] : [y0 + h * 0.42, y0 + h * 0.82];
      K.win(f, s0, y0, s1, y1, { dep: 0.22, reveal: B.brick, frame: B.bronze, fw: 0.07, fd: 0.05, cols: 1, rows, tint: [0.17, 0.2, 0.23], blinds: 0.35, flatFrame: true, sill: { buf: B.stone, h: 0.12, o: 0.07, ext: 0.07 } });
      K.blk(B.brick, f, s0 - 0.06, y1, s1 + 0.06, y1 + 0.32, -0.01, 0.03, SU, SV); // soldier-course head
    }
    // stone water table, entablature line band, attic sill band, cornice (cb70-1/-4)
    K.blk(B.stone, f, -0.02, -0.5, f.L + 0.02, 0.3, 0, 0.05);
    K.blk(B.stone, f, -0.02, 1.08, f.L + 0.02, 1.3, 0, 0.09);
    K.blk(B.stone, f, -0.02, 8.35, f.L + 0.02, 8.62, 0, 0.12);
    K.blk(B.stone, f, -0.02, 9.28, f.L + 0.02, 9.42, 0, 0.08);
    K.blk(B.stone, f, -0.04, TOP - 0.42, f.L + 0.04, TOP - 0.22, 0, 0.16); K.blk(B.stone, f, -0.06, TOP - 0.22, f.L + 0.06, TOP, 0, 0.28);
    for (let s = 0.3; s < f.L - 0.25; s += 0.5) K.blk(B.stone, f, s, TOP - 0.52, s + 0.2, TOP - 0.42, 0, 0.12); // dentils
  };
  const bayRun = (f, za, zb, n, xf = xE) => Array.from({ length: n }, (_, i) => { const z = za + ((zb - za) * (i + 0.5)) / n; return f.at(xf(z), z); });
  // east front: north five, middle nine (0.8 m proud), south five; the north and south returns
  const eN = K.face(WR[1], WR[2], [1, 0]), eR1 = K.face(WR[2], WR[3], [0, -1]), eM = K.face(WR[3], WR[4], [1, 0]), eR2 = K.face(WR[4], WR[5], [0, 1]), eS = K.face(WR[5], WR[6], [1, 0]);
  elev(eN, bayRun(eN, 461.16, 476.9, 5));
  elev(eS, bayRun(eS, 505.15, 520.91, 5));
  const sF = eM.at(xE(ZF) + 0.8, ZF);
  elev(eM, bayRun(eM, 476.9, 505.15, 9, (z) => xE(z) + 0.8), { door: sF });
  for (const f of [eR1, eR2]) { K.wall(B.brick, f, 0, -0.5, f.L, TOP, [], SU, SV); K.blk(B.stone, f, -0.02, 1.08, f.L + 0.02, 1.3, 0, 0.09); K.blk(B.stone, f, -0.02, 8.35, f.L + 0.02, 8.62, 0, 0.12); K.blk(B.stone, f, -0.06, TOP - 0.42, f.L + 0.06, TOP, 0, 0.2); }
  // north end, west side, south range
  const nF = K.face(WR[0], WR[1], [0, -1]);
  elev(nF, [-3, -1.5, 0, 1.5, 3].map((d) => nF.L / 2 + d * 2.05));
  const wF = K.face(WR[11], WR[0], [-1, 0]);
  elev(wF, bayRun(wF, 460.9, 503.9, 14, (z) => -196.84 - (z - 460.9) * 0.0291));
  const sE = K.face(WR[6], WR[7], [0, 1]), sW = K.face(WR[8], WR[9], [0, 1]);
  const sBays = (f, xa, xb, n) => Array.from({ length: n }, (_, i) => { const x = xa + ((xb - xa) * (i + 0.5)) / n; return f.at(x, zS(x)); });
  elev(sE, sBays(sE, -180.08, -192.1, 4)); elev(sW, sBays(sW, -202.1, -214.15, 4));
  const snF = K.face(WR[10], WR[11], [0, -1]);
  elev(snF, Array.from({ length: 5 }, (_, i) => snF.L / 2 + (i - 2) * 3.0));
  const swF = K.face(WR[9], WR[10], [-1, 0]); K.wall(B.brick, swF, 0, -0.5, swF.L, TOP, [], SU, SV); K.quad(F.farB, swF, 0, -0.5, swF.L, TOP, 0, 1 / 3.14, 1 / 3.75);

  // ---------------------------------------------------------------- east frontispiece and portal (cb70-0)
  {
    const f = eM, c = sF, PW = 1.15, PO = 0.24;
    const pil = [-4.71, -1.57, 1.57, 4.71].map((d) => c + d);
    for (const s of pil) {
      K.blk(B.stone, f, s - PW / 2 - 0.08, 1.08, s + PW / 2 + 0.08, 1.75, 0, PO + 0.06); // plinth
      K.blk(B.stone, f, s - PW / 2, 1.75, s + PW / 2, 7.95, 0, PO);
      K.blk(B.stone, f, s - PW / 2 + 0.12, 1.95, s + PW / 2 - 0.12, 7.75, PO, PO + 0.03); // sunk panel edge
      K.blk(B.stone, f, s - PW / 2 - 0.06, 7.95, s + PW / 2 + 0.06, 8.35, 0, PO + 0.04); B.orn.q(f.P(s - PW / 2 - 0.06, 7.95, PO + 0.041), f.P(s + PW / 2 + 0.06, 7.95, PO + 0.041), f.P(s + PW / 2 + 0.06, 8.35, PO + 0.041), f.P(s - PW / 2 - 0.06, 8.35, PO + 0.041), 1, 1, [[0, 0], [0.5, 0], [0.5, 1], [0, 1]]);
      K.blk(B.stone, f, s - PW / 2, 9.45, s + PW / 2, TOP - 0.42, 0, 0.18); B.orn.q(f.P(s - PW / 2 + 0.1, 9.6, 0.181), f.P(s + PW / 2 - 0.1, 9.6, 0.181), f.P(s + PW / 2 - 0.1, TOP - 0.6, 0.181), f.P(s - PW / 2 + 0.1, TOP - 0.6, 0.181), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); // carved attic panel
    }
    // entablature with the carved name
    K.blk(B.stone, f, c - 5.45, 8.35, c + 5.45, 9.45, 0, 0.32);
    K.blk(B.stone, f, c - 5.55, 9.3, c + 5.55, 9.45, 0, 0.4);
    B.frieze.q(f.P(c - 4.6, 8.62, 0.321), f.P(c + 4.6, 8.62, 0.321), f.P(c + 4.6, 9.18, 0.321), f.P(c - 4.6, 9.18, 0.321), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (const sd of [-1, 1]) K.cyl(B.stone, f.P(c + sd * 4.95, 8.9, 0.33)[0], f.P(c + sd * 4.95, 8.9, 0.33)[2], 0.13, 8.77, 9.03, 8); // rosettes
    // carved panels between the floor 1 and 2 windows of the outer bays
    for (const s of [c - 3.14, c + 3.14]) { K.blk(B.stone, f, s - 0.8, 4.45, s + 0.8, 5.25, 0, 0.06); B.orn.q(f.P(s - 0.72, 4.52, 0.061), f.P(s + 0.72, 4.52, 0.061), f.P(s + 0.72, 5.18, 0.061), f.P(s - 0.72, 5.18, 0.061), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    // centre bay faced in limestone: door surround, carved hood, window surround
    const dh = 0.72;
    for (const sd of [-1, 1]) { K.blk(B.stone, f, sd < 0 ? c - 0.995 : c + dh, 1.2, sd < 0 ? c - dh : c + 0.995, 8.35, 0, 0.1); }
    K.blk(B.stone, f, c - dh, 4.3, c + dh, 5.35, 0, 0.1);
    K.blk(B.stone, f, c - 1.15, 4.55, c + 1.15, 5.05, 0, 0.3); B.orn.q(f.P(c - 1.1, 4.6, 0.301), f.P(c + 1.1, 4.6, 0.301), f.P(c + 1.1, 5.0, 0.301), f.P(c - 1.1, 5.0, 0.301), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    K.blk(B.stone, f, c - 1.2, 5.05, c + 1.2, 5.16, 0, 0.36);
    K.blk(B.stone, f, c - 0.6, 7.85, c + 0.6, 8.35, 0, 0.1);
    // door: bronze frame with a transom, glass into a shallow lit lobby
    const y0 = 1.2, dep = 0.9;
    K.win(f, c - dh, y0, c + dh, 4.3, { dep, reveal: B.stone, frame: B.bronze, fw: 0.09, cols: 1, rows: [3.35], tint: [0.42, 0.4, 0.34], blinds: 0 });
    K.quad(B.bronze, f, c - 0.035, y0, c + 0.035, 3.35, -dep + 0.1);
    K.quad(B.bronze, f, c - dh + 0.09, y0, c + dh - 0.09, y0 + 0.25, -dep + 0.09); // kick plate
    K.box(B.infill, ...(() => { const p = f.P(c - 1.6, 0, -dep - 3.2), q = f.P(c + 1.6, 0, -dep - 0.02); return [Math.min(p[0], q[0]), y0 + 2.9, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y0 + 3.0, Math.max(p[2], q[2])]; })()); // lobby ceiling
    K.quad(B.infill, f, c - 1.6, y0, c + 1.6, y0 + 3.0, -dep - 3.2); // lobby back wall
    K.quad(B.lampglass, f, c - 0.6, y0 + 2.88, c + 0.6, y0 + 2.9, -dep - 1.5);
    K.fillPoly(B.stone, [f.P(c - 1.6, 0, -0.02), f.P(c + 1.6, 0, -0.02), f.P(c + 1.6, 0, -dep - 3.2), f.P(c - 1.6, 0, -dep - 3.2)].map((p) => [p[0], p[2]]), y0 + 0.01, 0.4);
    for (const sd of [-1, 1]) sconce(K, f, c + sd * 1.57, 3.7, { o: PO });
    // six steps down to the walk, four black pipe rails
    for (let k = 0; k < 6; k++) K.blk(B.stone, f, c - 2.7, -0.4, c + 2.7, y0 - k * 0.2, 0, 0.55 + k * 0.32);
    for (const s of [c - 2.5, c - 0.85, c + 0.85, c + 2.5]) railing(K, [[...f.P(s, y0, 0.3)].map((v, i) => (i === 1 ? y0 : v)), [...f.P(s, 0, 0.55 + 6 * 0.32 + 0.3)].map((v, i) => (i === 1 ? 0 : v))], { h: 0.92, gap: 0, mid: false });
  }

  // ---------------------------------------------------------------- south entrance pavilion, 1938 (cb70-2)
  {
    const pf = K.face(PAV[1], PAV[2], [0, 1]), pe = K.face(PAV[0], PAV[1], [1, 0]), pw = K.face(PAV[2], PAV[3], [-1, 0]);
    const ptop = 12.45, c = pf.L / 2;
    const holes = [], wins = [];
    for (const s of [c - 3.33, c, c + 3.33]) for (const k of ['f1', 'f2', 'f3']) { if (k === 'f1' && s === c) continue; const [y0, y1, w] = FL[k]; holes.push([s - w / 2, y0, s + w / 2, y1]); wins.push([s, y0, y1, w]); }
    holes.push([c - 0.75, 1.2, c + 0.75, 4.2]);
    K.wall(B.brick, pf, 0, -0.5, pf.L, ptop, holes, SU, SV); K.quad(F.farB, pf, 0, -0.5, pf.L, ptop, 0, 1 / 3.33, 1 / 3.75);
    for (const [s, y0, y1, w] of wins) K.win(pf, s - w / 2, y0, s + w / 2, y1, { dep: 0.22, reveal: B.brick, frame: B.bronze, fw: 0.07, rows: [y0 + (y1 - y0) * 0.42, y0 + (y1 - y0) * 0.82], tint: [0.17, 0.2, 0.23], blinds: 0.3, flatFrame: true, sill: { buf: B.stone, h: 0.12, o: 0.07, ext: 0.07 } });
    for (const s of [c - 5, c - 1.665, c + 1.665, c + 5]) { const s0 = Math.max(-0.02, s - 0.5), s1 = Math.min(pf.L + 0.02, s + 0.5); K.blk(B.stone, pf, s0, 1.08, s1, 8.35, 0, 0.2); K.blk(B.stone, pf, s0 - 0.04, 7.95, s1 + 0.04, 8.35, 0, 0.24); }
    K.blk(B.stone, pf, -0.04, 8.35, pf.L + 0.04, 9.42, 0, 0.26); K.blk(B.stone, pf, -0.02, 1.08, pf.L + 0.02, 1.3, 0, 0.09); K.blk(B.stone, pf, -0.02, -0.5, pf.L + 0.02, 0.3, 0, 0.05);
    K.blk(B.stone, pf, -0.08, ptop - 0.6, pf.L + 0.08, ptop - 0.3, 0, 0.22); K.blk(B.stone, pf, -0.1, ptop - 0.3, pf.L + 0.1, ptop, 0, 0.32);
    K.win(pf, c - 0.75, 1.2, c + 0.75, 4.2, { dep: 0.6, reveal: B.stone, frame: B.bronze, fw: 0.09, rows: [3.3], tint: [0.4, 0.39, 0.34], blinds: 0 });
    K.blk(B.stone, pf, c - 1.2, 4.2, c + 1.2, 4.7, 0, 0.3); K.blk(B.stone, pf, c - 1.05, 1.2, c - 0.75, 4.2, 0, 0.12); K.blk(B.stone, pf, c + 0.75, 1.2, c + 1.05, 4.2, 0, 0.12);
    for (const sd of [-1, 1]) sconce(K, pf, c + sd * 1.665, 3.6, { o: 0.2 });
    for (let k = 0; k < 6; k++) K.blk(B.stone, pf, c - 2.2, -0.4, c + 2.2, 1.2 - k * 0.2, 0, 0.45 + k * 0.3);
    for (const s of [c - 2.0, c + 2.0]) railing(K, [[...pf.P(s, 0, 0.3)].map((v, i) => (i === 1 ? 1.2 : v)), [...pf.P(s, 0, 0.45 + 1.8 + 0.3)].map((v, i) => (i === 1 ? 0 : v))], { h: 0.92, gap: 0, mid: false });
    for (const f of [pe, pw]) { K.wall(B.brick, f, 0, -0.5, f.L, ptop, [], SU, SV); K.blk(B.stone, f, -0.02, 1.08, f.L + 0.02, 1.3, 0, 0.09); K.blk(B.stone, f, -0.02, 8.35, f.L + 0.02, 9.42, 0, 0.2); K.blk(B.stone, f, -0.06, ptop - 0.6, f.L + 0.06, ptop, 0, 0.25); }
    K.flatRoof(PAV, 12.05, { ph: 0.4, t: 0.3, cop: 'stone' });
  }

  // ---------------------------------------------------------------- low north-west block, infill, 1981 addition
  plain(NWB, 4.6, 4.1, { brick: 'brick', far: 'farB', cop: 'coping', band: 0.3, ops: (f, i, c0) => (c0 > 0 ? [] : f.n[1] < -0.9 ? [...grid(f.L, 1.4, 1.6, 1.3, 3.3, 'win', 1.0, { rows: [2.6] }).filter((o) => o.s1 < f.L - 3.4), { s0: f.L - 2.9, y0: 0, s1: f.L - 1.1, y1: 2.6, t: 'door', canopy: 1.2 }] : grid(f.L, 1.4, 1.6, 1.3, 3.3, 'win', 1.0, { rows: [2.6] })) });
  plain(INF, 5.25, 4.85, { brick: 'brick', far: 'farB', cop: 'coping', band: 0.3, ops: (f, i, c0) => (c0 > 0 ? [] : f.n[0] < -0.9 ? [{ s0: f.L / 2 - 1.0, y0: 0, s1: f.L / 2 + 1.0, y1: 2.7, t: 'door', canopy: 1.4 }, ...grid(f.L, 1.2, 1.4, 1.2, 3.6, 'win', 0.8).filter((o) => o.s1 < f.L / 2 - 1.5 || o.s0 > f.L / 2 + 1.5)] : grid(f.L, 1.2, 1.4, 1.2, 3.6, 'win', 0.8)) });
  const addOps = (f, i, c0) => {
    if (c0 > 0 || f.L < 2) return [];
    const r = [];
    for (const y0 of [1.0, 5.1, 9.2]) for (const o of grid(f.L, 1.2, 0.22, y0, y0 + 1.7, 'grid', 1.3, { cw: 1.2, sill: false })) r.push(o);
    const mid = f.P(f.L / 2, 0, 0);
    if (f.n[1] > 0.9 && mid[0] > -232) { const s = f.at(-226.5, 520); return [...r.filter((o) => o.y0 > 3 || o.s1 < s - 2.2 || o.s0 > s + 2.2), { s0: s - 1.6, y0: 0, s1: s + 1.6, y1: 2.8, t: 'door', canopy: 2.0 }]; }
    return r;
  };
  plain(ADDN, 13.2, 12.2, { brick: 'brick81', far: 'far81', fu: 1.42, fv: 4.1, cop: 'coping', reveal: B.brick81, ops: addOps, extra: (f, i, c0) => { if (c0 > 0) return; for (const y of [3.0, 7.1, 11.2]) K.blk(B.precastB, f, -0.02, y, f.L + 0.02, y + 0.35, 0, 0.05); } });
  plain(ST, 15.1, 14.7, { brick: 'brick81', far: 'far81', ops: (f) => (f.n[0] < -0.9 ? [{ s0: f.L / 2 - 0.5, y0: 0, s1: f.L / 2 + 0.5, y1: 2.3, t: 'steel', canopy: true }, { s0: f.L / 2 - 0.3, y0: 4.0, s1: f.L / 2 + 0.3, y1: 13.0, t: 'win', cols: 1, sill: false }] : []) });
  plain(PH, 18.1, 17.7, { brick: 'brick81', far: 'far81', ops: (f) => (f.L > 8 ? [{ s0: 1.5, y0: 13.6, s1: 4.5, y1: 16.2, t: 'louvre' }, { s0: f.L - 4.5, y0: 13.6, s1: f.L - 1.5, y1: 16.2, t: 'louvre' }] : []) });
  for (const [x0, z0, x1, z1, y1] of [[-236, 514, -233, 518.5, 13.9], [-224.5, 514.5, -220.5, 518.5, 14.0], [-219.2, 506, -217.4, 509, 17.3]]) { K.box(B.unit, x0, 12.2, z0, x1, y1 - 0.1, z1); K.box(B.coping, x0 - 0.04, y1 - 0.1, z0 - 0.04, x1 + 0.04, y1, z1 + 0.04); }

  // ---------------------------------------------------------------- site: portal and south walks, foundation shrubs, shade garden
  {
    const pE = eM.P(sF, 0, 0.55 + 6 * 0.32);
    walk(K, [[pE[0], pE[2]], [-174.4, ZF]], 4.4);
    walk(K, [[-180.2, 461.2 - 1.6], [-176, 455], [-174.4, 452]], 1.8); // north-east corner to the sidewalk
    const pS = [-197.1, 523.9 + 0.45 + 1.8];
    walk(K, [[pS[0], pS[1]], [pS[0], 525.9]], 4.0);
    // foundation shrubs along the east front, clear of the steps (cb70-4)
    const sh = [];
    for (let z = 463; z < 520; z += 1.45) { if (Math.abs(z - ZF) < 3.6) continue; sh.push([xE(z) + (z > 476.9 && z < 505.15 ? 0.8 : 0) + 0.85, z]); }
    K.shrubs(sh, 0.62, 0.95);
    K.fillPoly(B.mulch, [[xE(462) + 0.02, 462], [xE(462) + 1.7, 462], [xE(520) + 1.7, 520], [xE(520) + 0.02, 520]], 0.03, 0.5);
    for (const z of [470, 512]) K.lamp(-175.4, z);
    // shade garden between Biochemistry and Hansen: walks from the addition door south and west, hostas under the trees
    walk(K, [[-226.5, 520.1 + 2.0], [-226.5, 524.5], [-240, 526.6], [-262, 526.6], [-274.6, 527.4]], 2.2);
    walk(K, [[-226.5, 524.5], [-213, 525.4], [-210.2, 525.6]], 2.2);
    walk(K, [[-243.2, 510.6], [-246, 510.6], [-247, 526.5]], 1.8);
    for (const [r, n, sd] of [[[[-272, 507], [-249, 507], [-249, 524.5], [-272, 524.5]], 26, 3], [[[-236, 521.8], [-216, 521.6], [-216, 523.6], [-236, 523.6]], 10, 5], [[[-212.5, 505], [-207.5, 505], [-207.5, 518], [-212.5, 518]], 8, 9]]) { K.fillPoly(B.mulch, r, 0.03, 0.5); hostas(K, r, { n, seed: sd }); }
    for (let i = 0; i < 6; i++) K.rack(-233 + i * 0.9, 522.6, Math.PI / 2);
    bin(K, -221.5, 522.4);
  }

  const solids = [WR, PAV, NWB, INF, ADDN, ST];
  const trees = NOTREES ? [] : replant(K, CLEAR, solids, { gap: 2.5 });
  const h = K.finish({ solids, centre: [-205, 492], trees, stats: {} });
  const vx = -168, vz = 498, tx = -178, tz = 491;
  // room-kit interior from the FMS plan (auto mode: collider-only stoops under the drawn entrance steps up to the 1.2 m floor)
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, clear: [CLEAR], replaces: ['way/117396603'] }, { auto: true });
}
