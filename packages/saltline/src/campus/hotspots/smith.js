// Smith Hall (SMTH): 1912-13 Agricultural (Dairy) Building, two storeys of red brick and limestone over a raised basement under a clay-tile
// hip roof; 1950 one-storey wings either side of the north front, the 1913 one-storey rear (creamery) block behind a connector, and the
// 1972-77 two-storey west addition (Purdue GIS buildingidlong 211, construction year 1972 is that addition). OSM way/117396598.
// build(G, zone) -> contract object. Helpers: lib/alt-dorms-w-ag-west.js. References in reference/alt/smith/:
//  - cb211-0 (north entrance today): limestone surround with "SMITH HALL" on the lintel, brick-lined recessed vestibule at landing level,
//    tripartite window above, bronze replacement windows (transom over two lights) on a continuous limestone sill band, grey stone base,
//    black wall lantern; raised brick terraces with limestone caps either side of the stair, mulch beds with hostas, block bench, grey bin.
//  - cb211-3 (c.1950s, north-west): five window bays each side of the entrance bay (a pair next to it, then three), full-height brick
//    piers at the bay groups and corners, a stone band at the upper window heads, wide boxed eaves; the 1950 wings with big windows.
// Measured from GIS rings, the 0.15 m ortho and USGS 3DEP LiDAR (data/raw/alt-dorms-w/lidar-agw.npz): main block 37.2 x 18.2 m, roof at
// the wall line 10.4 m, ridge 14.2 m (slope 0.43, 19 m ridge); wings roof 4.85-5.0 m, parapets to 5.55 m; connector 5.0 m; rear block eave
// 4.9, ridge 7.3 m; 1972 addition 6.65 m with a 4.4 m stair vestibule on the south. The north "projection" in GIS is the entrance terrace
// (LiDAR ground). No photos of the south side or the 1972 addition were found: those facades are designed from the massing.
import { kit, farTex } from './lib/g5-farwest-kit.js';
import { std } from './lib/common.js';
import { brickTex } from './lib/alt-dorms-w-tudor.js';
import { canvasTex } from './lib/g7-extras-kit.js';
import { clayTile, carvedTex, hipRoof, sconce } from './lib/alt-dorms-w-fh.js';
import { SU as SU0, SV as SV0, pieceKit, planter, hostas, walk, blockBench, bin, replant, agwMats } from './lib/alt-dorms-w-ag-west.js';

const SU = SU0 * 1.3, SV = SV0 * 1.3; // finer coursing than the shared tile so the running bond still reads at the forecourt distance
// 1913 face brick (cb211-0): deep red with a few purple-brown flashed units, even range, crisp pale grey mortar in a thin running bond.
// Darker and finer than the Tudor tapestry brick: 8 x 16 units per tile with 4 px joints, so the coursing survives the mip chain.
const smithBrick = (seed, base, mortar) => canvasTex(1024, 683, (g, w, h) => {
  let sd = seed; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  g.fillStyle = mortar; g.fillRect(0, 0, w, h);
  const bw = w / 8, bh = h / 16;
  for (let r = 0; r < 16; r++) for (let k = -1; k < 9; k++) {
    const x = k * bw + (r % 2 ? bw / 2 : 0), q = R(), f = R(), dk = f < 0.11 ? 0.66 : f < 0.24 ? 0.84 : f > 0.93 ? 1.12 : 1, pu = f < 0.11 ? 10 : 0;
    g.fillStyle = `rgb(${(base[0] + q * 18) * dk | 0},${(base[1] + q * 8) * dk | 0},${(base[2] + q * 7 + pu) * dk | 0})`;
    g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + 2, r * bh + bh - 5, bw - 4, 3);
    for (let s = 0; s < 5; s++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,215,195'},.07)`; g.fillRect(x + 4 + R() * (bw - 12), r * bh + 4 + R() * (bh - 10), 3 + R() * 6, 2); }
  }
});
const NOTREES = typeof location !== 'undefined' && /[?&]notrees=1/.test(location.search);

const MAIN = [[-254.13, 420.2], [-216.94, 420.2], [-216.94, 402.0], [-254.13, 402.0]]; // 1913 front block (GIS)
const WW = [[-253.69, 399.2], [-253.67, 390.99], [-268.95, 390.72], [-269.05, 399.88], [-273.67, 399.87], [-273.8, 416.91], [-267.79, 417.24], [-267.97, 427.42], [-254.14, 427.09], [-254.13, 420.2], [-254.13, 402.0]]; // 1950 west wing
const EW = [[-217.25, 391.51], [-202.02, 391.72], [-201.95, 400.94], [-197.61, 400.96], [-197.84, 419.91], [-202.4, 419.9], [-202.42, 429.01], [-217.74, 428.81], [-217.63, 420.84], [-217.62, 420.2], [-217.4, 402.0]]; // 1950 east wing
const CONN = [[-240.5, 420.1], [-230.6, 420.1], [-230.6, 426.5], [-240.5, 426.5]];
const REAR = [[-247.2, 426.5], [-240.5, 426.5], [-230.6, 426.5], [-224.5, 426.5], [-224.5, 438.8], [-247.2, 438.8]]; // 1913 one-storey rear block
const ADD = [[-275.01, 428.31], [-275.37, 467.15], [-266.46, 467.35], [-263.04, 467.37], [-254.34, 467.47], [-254.4, 452.75], [-252.23, 452.73], [-252.27, 447.24], [-254.34, 447.25], [-254.22, 427.09], [-267.97, 427.9]]; // 1972-77
const STAIR = [[-266.46, 467.35], [-266.6, 472.27], [-263.13, 472.25], [-263.04, 467.37]];
const NUB = [[-275.9, 418.4], [-273.9, 418.4], [-273.9, 428.3], [-275.9, 428.3]];
const CLEAR = [[-287.5, 388.5], [-188, 388.5], [-188, 433], [-200, 447], [-250, 447], [-250, 478], [-287.5, 478]];

const WALL = 10.4, K43 = 0.43;
const Y = { wt: 0.42, sb0: 1.22, sb1: 1.4, s1: 1.4, h1: 3.95, s2: 5.3, h2: 7.95, fr0: 8.4, fr1: 8.68, ffl: 0.85 };

export async function build() {
  const K = kit('smith', {
    ...agwMats(),
    brick: std({ map: smithBrick(211, [112, 40, 33], '#a8a39b'), roughness: 0.92 }), // deep red, pale grey mortar (cb211-0)
    brickN: std({ map: smithBrick(212, [106, 44, 36], '#a39e96'), roughness: 0.92 }), // 1950 wings, matched to the 1913 brick
    brick72: std({ map: brickTex(213, [94, 50, 41], '#8a837a'), roughness: 0.93 }), // 1970s addition: darker, browner
    farW: std({ map: farTex({ wall: '#6c3a2f', win: '#2c3034', frame: '#cbc2ad', bay: 2.6, storey: 4.0, ww: 1.35, wh: 2.5, sill: 1.2 }), roughness: 0.9 }),
    farN: std({ map: farTex({ wall: '#704036', win: '#30363b', frame: '#c8c4b8', bay: 3.4, storey: 4.8, ww: 1.8, wh: 2.6, sill: 1.1 }), roughness: 0.9 }),
    far72: std({ map: farTex({ wall: '#653a30', win: '#2a2f33', frame: '#653a30', bay: 2.4, storey: 3.2, ww: 0.8, wh: 1.9, sill: 0.9 }), roughness: 0.9 }),
    roof: clayTile(0xb39486), // weathered red-brown clay tile (ortho)
    shingle: std({ color: 0x3b3936, roughness: 0.92 }),
    frieze: std({ map: carvedTex('SMITH HALL', { px: 80, sp: 18 }), roughness: 0.85 }),
    stoneG: std({ color: 0xa9a7a0, roughness: 0.9 }), // grey stone base course
    mulch: std({ color: 0x57402f, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), // shredded hardwood, redder and lighter than the kit's (cb211-0)
    dark: std({ color: 0x55585a, roughness: 0.7 }), // grey campus bin
  }, { FAR: 250 });
  const { B, F } = K;
  const pieces = [{ ring: MAIN, top: 9.7 }, { ring: WW, top: 5.55 }, { ring: EW, top: 5.25 }, { ring: CONN, top: 5.0 }, { ring: REAR, top: 4.45 }, { ring: ADD, top: 6.65 }, { ring: STAIR, top: 4.4 }, { ring: NUB, top: 4.4 }];
  const { coverAt, plain, grid } = pieceKit(K, pieces);

  // ---------------------------------------------------------------- 1913 block: clay-tile hip, then the four elevations
  const hr = hipRoof(K, MAIN, { wall: WALL, slope: K43, ov: 1.15, inset: 9.095, fh: 0.3, rsu: 0.2 });
  const TOP = hr.ys + 0.02;
  const fr = K.face(MAIN[3], MAIN[2], [0, -1]), bk = K.face(MAIN[0], MAIN[1], [0, 1]), we = K.face(MAIN[0], MAIN[3], [-1, 0]), ea = K.face(MAIN[1], MAIN[2], [1, 0]);
  const C = fr.L / 2;
  const LONG = [4.7, 7.3, 10.6, 13.2, 15.8], LPIER = [[3.0, 1.0], [9.0, 0.9], [C - 0.6, 1.2]]; // offsets from the centre (cb211-3)
  const elev = (f, o = {}) => {
    const c = f.L / 2, holes = [], ws = (o.wins ?? LONG).flatMap((d) => [c - d, c + d]);
    const cov = (s) => coverAt(f, s, MAIN);
    for (const s of ws) {
      const h = cov(s);
      if (h < Y.s1) holes.push([s - 0.68, Y.s1, s + 0.68, Y.h1, 'l']);
      if (h < Y.s2) holes.push([s - 0.68, Y.s2, s + 0.68, Y.h2, 'u']);
    }
    if (o.centre === 'door') { holes.push([c - 1.25, Y.ffl, c + 1.25, 4.05, 'd']); holes.push([c - 1.75, Y.s2, c + 1.75, Y.h2, 't']); }
    else if (o.centre === 'tri' && cov(c) < Y.s2) holes.push([c - 1.75, Y.s2, c + 1.75, Y.h2, 't']);
    K.wall(B.brick, f, 0, -0.5, f.L, TOP, holes.map((h) => h.slice(0, 4)), SU, SV);
    K.quad(F.farW, f, 0, -0.5, f.L, TOP, 0, 1 / 2.6, 1 / 4.0);
    for (const [s0, y0, s1, y1, t] of holes) {
      if (t === 'l' || t === 'u') { // bronze replacement windows: dark transom panel over two lights (cb211-0)
        K.win(f, s0, y0, s1, y1, { dep: 0.2, reveal: B.brick, frame: B.bronze, fw: 0.07, fd: 0.05, cols: 2, rows: [y0 + (y1 - y0) * 0.5, y1 - 0.62], tint: [0.17, 0.2, 0.22], blinds: 0.35, flatFrame: true });
        K.quad(B.bronze, f, s0 + 0.07, y1 - 0.6, s1 - 0.07, y1 - 0.07, -0.16); // transom infill panel
        if (t === 'u') K.blk(B.stone, f, s0 - 0.08, y0 - 0.12, s1 + 0.08, y0, -0.02, 0.07);
        K.blk(B.stone, f, s0 - 0.1, y1, s1 + 0.1, y1 + 0.2, -0.01, 0.03); // flat stone lintel
      }
      if (t === 't') { // tripartite stair window over the entrance
        K.win(f, s0, y0, s1, y1, { dep: 0.22, reveal: B.stone, frame: B.bronze, fw: 0.08, cols: 3, rows: [y1 - 0.75], tint: [0.17, 0.2, 0.22], blinds: 0.2, flatFrame: true });
        K.blk(B.stone, f, s0 - 0.25, y1, s1 + 0.25, y1 + 0.3, -0.01, 0.08);
        for (const s of [s0 - 0.25, s1]) K.blk(B.stone, f, s, y0, s + 0.25, y1, -0.01, 0.06);
      }
    }
    // stone base, continuous sill band, frieze band at the upper window heads, piers with stone caps, corbelled brick under the soffit
    const runs = o.centre === 'door' ? [[0, c - 1.8], [c + 1.8, f.L]] : [[0, f.L]];
    for (const [a, b] of runs) { K.blk(B.stoneG, f, a - (a ? 0 : 0.02), -0.5, b + (b < f.L ? 0 : 0.02), Y.wt, 0, 0.06); if (cov((a + b) / 2) < Y.sb1 || o.centre === 'door') K.blk(B.stone, f, a - (a ? 0 : 0.02), Y.sb0, b + (b < f.L ? 0 : 0.02), Y.sb1, 0, 0.07); }
    K.blk(B.stone, f, -0.03, Y.fr0, f.L + 0.03, Y.fr1, 0, 0.16);
    for (const [d, w] of o.piers ?? LPIER) for (const s of d === 0 ? [c] : [c - d, c + d]) {
      if (s - w / 2 < -0.01 || s + w / 2 > f.L + 0.01) continue;
      const y0 = Math.max(Y.wt, cov(s)); K.blk(B.brick, f, Math.max(0, s - w / 2), y0, Math.min(f.L, s + w / 2), Y.fr0, 0, 0.1, SU, SV);
      K.blk(B.stone, f, Math.max(0, s - w / 2) - 0.04, Y.fr1, Math.min(f.L, s + w / 2) + 0.04, Y.fr1 + 0.42, 0, 0.13); // pier cap panel
    }
    K.blk(B.brick, f, -0.04, TOP - 0.55, f.L + 0.04, TOP - 0.42, -0.01, 0.06, SU, SV); K.blk(B.brick, f, -0.08, TOP - 0.25, f.L + 0.08, TOP, -0.01, 0.12, SU, SV);
    for (let s = 0.25; s < f.L - 0.2; s += 0.45) K.blk(B.brick, f, s, TOP - 0.42, s + 0.22, TOP - 0.25, -0.01, 0.09, SU, SV);
  };
  elev(fr, { centre: 'door' });
  elev(bk, { centre: 'tri' });
  const END = [1.6, 5.0];
  elev(we, { wins: END, piers: [[we.L / 2 - 0.6, 1.2]] }); elev(ea, { wins: END, piers: [[ea.L / 2 - 0.6, 1.2]] });

  // entrance: limestone surround, "SMITH HALL" lintel, brick-lined vestibule with a bronze and glass door at its back (cb211-0)
  {
    const f = fr, c = C, y0 = Y.ffl, hw = 1.25, yh = 4.05, dep = 2.3;
    K.win(f, c - hw, y0, c + hw, yh, { dep, reveal: B.brick, frame: B.bronze, fw: 0.08, cols: 2, rows: [y0 + 2.3], tint: [0.3, 0.33, 0.33], blinds: 0 });
    K.quad(B.bronze, f, c - 0.04, y0, c + 0.04, y0 + 2.3, -dep + 0.08);
    for (const sd of [-1, 1]) K.blk(B.steel, f, c + sd * 0.15 - 0.015, y0 + 0.9, c + sd * 0.15 + 0.015, y0 + 1.3, -dep + 0.06, -dep + 0.12);
    K.fillPoly(B.conc, [f.P(c - hw, 0, 0), f.P(c + hw, 0, 0), f.P(c + hw, 0, -dep), f.P(c - hw, 0, -dep)].map((p) => [p[0], p[2]]), y0 + 0.01, 0.3);
    K.blk(B.stone, f, c - 1.8, y0 - 0.02, c - hw, yh, 0, 0.16); K.blk(B.stone, f, c + hw, y0 - 0.02, c + 1.8, yh, 0, 0.16); // jambs
    K.blk(B.stone, f, c - 1.8, yh, c + 1.8, 4.95, 0, 0.16); // lintel
    B.frieze.q(f.P(c - 1.55, 4.22, 0.161), f.P(c + 1.55, 4.22, 0.161), f.P(c + 1.55, 4.8, 0.161), f.P(c - 1.55, 4.8, 0.161), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    K.blk(B.stone, f, c - 2.0, 4.95, c + 2.0, 5.12, 0, 0.26); // cornice / sill shelf of the stair window
    for (const s of [c - 2.15, c + 2.15]) K.blk(B.stone, f, s - 0.12, Y.sb0, s + 0.12, 5.0, 0, 0.05);
    sconce(K, f, c + 2.55, 3.55); sconce(K, f, c - 2.55, 3.55);
  }

  // downpipes at the corners of the long faces
  for (const [f, s] of [[fr, 0.25], [fr, fr.L - 0.25], [bk, 0.25], [bk, bk.L - 0.25]]) { const p = f.P(s, 0, 0.16); K.cyl(B.fascia, p[0], p[2], 0.055, Math.max(0, coverAt(f, s, MAIN)), TOP + 0.1, 6); }
  // two small skylight curbs on the south slope (ortho)
  for (const x of [-241, -232]) { const z = 414.6, y = WALL + (420.2 - z) * K43; K.box(B.coping, x - 0.8, y - 0.3, z - 0.7, x + 0.8, y + 0.25, z + 0.7); K.box(B.glass, x - 0.7, y + 0.25, z - 0.6, x + 0.7, y + 0.3, z + 0.6); }

  // ---------------------------------------------------------------- 1950 wings: one storey, tall windows (upper part infilled today)
  const wingOps = (f, i, c0) => {
    if (c0 > 0 || f.L < 2.5) return [];
    const r = grid(f.L, 1.8, 1.55, 1.1, 4.15, 'panel', 0.9);
    if (Math.abs(f.n[0]) > 0.9 && f.P(0, 0, 0)[2] < 403 && f.P(f.L, 0, 0)[2] < 403) { // forecourt doors to the walks
      const s = f.at(f.P(0, 0, 0)[0], f.n[0] > 0 ? 395.4 : 395.6); return [...r.filter((o) => o.s1 < s - 1.2 || o.s0 > s + 1.2), { s0: s - 0.9, y0: 0, s1: s + 0.9, y1: 2.6, t: 'door', canopy: 1.2 }];
    }
    return r;
  };
  plain(WW, 5.55, 5.0, { su: SU, sv: SV, cop: 'stone', ops: wingOps, sillBand: [0.92, 1.04], band: 0.3 });
  plain(EW, 5.25, 4.85, { su: SU, sv: SV, cop: 'stone', ops: wingOps, sillBand: [0.92, 1.04], band: 0.3 });
  plain(CONN, 5.0, 4.6, { su: SU, sv: SV, brick: 'brick', cop: 'stone', ops: (f) => (Math.abs(f.n[0]) > 0.9 ? [{ s0: f.L / 2 - 0.9, y0: 0.15, s1: f.L / 2 + 0.9, y1: 2.6, t: 'door', canopy: 1.3 }] : []) });
  for (const [x0, z0, x1, z1, y0, y1] of [[-262, 404, -258.5, 407, 5.0, 6.3], [-263, 410, -260.5, 412.5, 5.0, 6.0], [-211, 409, -207.5, 412, 4.85, 6.1], [-206, 397, -204, 399, 4.85, 5.6]]) { K.box(B.unit, x0, y0, z0, x1, y1 - 0.1, z1); K.box(B.coping, x0 - 0.04, y1 - 0.1, z0 - 0.04, x1 + 0.04, y1, z1 + 0.04); }

  // ---------------------------------------------------------------- 1913 rear block: one storey, low shingle hip
  {
    const rr = hipRoof(K, REAR, { wall: 4.9, slope: 0.39, ov: 0.7, inset: 6.145, fh: 0.22, rsu: 0.3, roof: 'shingle' });
    const top = rr.ys + 0.02;
    plain(REAR, top, null, { su: SU, sv: SV, brick: 'brick', far: 'farW', fu: 2.6, fv: 4.0, band: 0.35, sillBand: [1.0, 1.12], ops: (f, i, c0) => {
      if (c0 > 0) return [];
      if (f.n[1] > 0.9) return [...grid(f.L, 1.5, 1.6, 1.12, 3.5, 'win', 1.0, { rows: [2.9] }).filter((o) => o.s1 < 8.5 || o.s0 > 12.6), { s0: 9.0, y0: 0, s1: 12.0, y1: 3.2, t: 'dock' }, { s0: 13.2, y0: 0, s1: 14.2, y1: 2.3, t: 'steel', canopy: true }];
      return grid(f.L, 1.5, 1.6, 1.12, 3.5, 'win', 1.0, { rows: [2.9] });
    } });
    K.fillPoly(B.asph, [[-247.2, 438.8], [-224.5, 438.8], [-224.5, 446.5], [-247.2, 446.5]], 0.04, 0.3); // service apron to the drive
    K.fillPoly(B.conc, [[-238.6, 438.8], [-235.2, 438.8], [-235.2, 441.5], [-238.6, 441.5]], 0.06, 0.3);
  }

  // ---------------------------------------------------------------- 1972-77 west addition: two storeys, narrow paired windows
  const add = (f, i, c0) => {
    if (c0 > 0 || f.L < 2) return [];
    const r = [];
    if (f.L > 8) for (const [y0, y1] of [[1.0, 2.9], [4.0, 5.9]]) for (const o of grid(f.L, 0.8, 1.6, y0, y1, 'win', 1.6, { cols: 1, sill: false })) r.push(o);
    const mid = f.P(f.L / 2, 0, 0);
    if (f.L < 6 && f.n[0] > 0.9) return [{ s0: f.L / 2 - 0.9, y0: 0, s1: f.L / 2 + 0.9, y1: 2.6, t: 'door', canopy: 1.2 }, { s0: f.L / 2 - 0.4, y0: 3.4, s1: f.L / 2 + 0.4, y1: 5.9, t: 'win', cols: 1, sill: false }];
    if (f.n[0] < -0.9 && mid[2] > 440 && mid[2] < 450) r.push({ s0: f.at(-275.2, 447) - 1, y0: 0, s1: f.at(-275.2, 447) + 1, y1: 2.6, t: 'steel', canopy: true });
    return r.filter((o, k, a) => o.t !== 'win' || !a.some((q) => q !== o && q.t !== 'win' && o.s1 > q.s0 - 0.3 && o.s0 < q.s1 + 0.3 && o.y0 < q.y1));
  };
  plain(ADD, 6.65, 6.25, { su: SU, sv: SV, brick: 'brick72', far: 'far72', fu: 2.4, fv: 3.2, ops: add, cop: 'coping', reveal: B.brick72 });
  for (const f of K.ringFaces(ADD, 8)) { if (coverAt(f, f.L / 2, ADD) > 0) continue; K.blk(B.precast, f, -0.02, 3.2, f.L + 0.02, 3.5, 0, 0.04); } // precast floor band
  plain(STAIR, 4.4, 4.0, { su: SU, sv: SV, brick: 'brick72', far: 'far72', ops: (f) => (f.n[1] > 0.9 ? [{ s0: f.L / 2 - 1.0, y0: 0, s1: f.L / 2 + 1.0, y1: 2.7, t: 'door' }] : []) });
  plain(NUB, 4.4, 4.0, { su: SU, sv: SV, brick: 'brick72', far: 'far72', ops: (f) => (f.n[0] < -0.9 ? [{ s0: f.L / 2 - 0.5, y0: 0, s1: f.L / 2 + 0.5, y1: 2.2, t: 'steel' }] : []) });
  for (const [x0, z0, x1, z1, y1] of [[-268, 438, -263, 442, 7.9], [-262, 452, -258, 455, 7.6], [-270, 458, -267, 461, 7.4]]) { K.box(B.unit, x0, 6.25, z0, x1, y1 - 0.1, z1); K.box(B.coping, x0 - 0.04, y1 - 0.1, z0 - 0.04, x1 + 0.04, y1, z1 + 0.04); }

  // ---------------------------------------------------------------- north forecourt: terraces, stair, walks, beds, bench, bin (cb211-0)
  {
    const xd = -216.94 - C; // door centre x
    K.fillPoly(B.mulch, [[-253.6, 391.4], [-217.4, 391.6], [-217.4, 402], [-253.6, 402]], 0.035, 0.5);
    const P2 = [[xd - 5.3, 397.0], [xd + 1.5, 397.0], [xd + 1.5, 399.4], [xd - 1.5, 399.4], [xd - 1.5, 402], [xd - 5.3, 402]];
    const P1 = [[xd + 3.3, 398.2], [xd + 6.9, 398.2], [xd + 6.9, 402], [xd + 3.3, 402]];
    planter(K, P2, 0.98, { su: SU, sv: SV }); planter(K, P1, 0.98, { su: SU, sv: SV });
    K.box(B.conc, xd - 1.5, 0, 399.4, xd + 3.3, Y.ffl, 402); // landing
    for (let i = 0; i < 5; i++) { const y = (i + 1) * Y.ffl / 5; K.box(B.conc, xd + 1.5, 0, 397.0 + i * 0.48, xd + 3.3, y, 399.4); } // stair between the terraces
    walk(K, [[xd - 1.2, 387.6], [xd - 0.6, 391.0], [xd + 1.6, 394.4], [xd + 2.4, 397.0]], 2.4);
    walk(K, [[xd + 2.2, 395.9], [xd + 7, 395.3], [-217.4, 395.6]], 2.0); // east along the front to the wing door and the bin pad
    walk(K, [[-253.7, 395.4], [-249, 395.0], [-246, 391.0], [-246, 387.6]], 1.8); // west wing door to the State Street walk
    K.fillPoly(B.conc, [[-221.5, 393.5], [-217.4, 393.5], [-217.4, 398.5], [-221.5, 398.5]], 0.05, 0.3);
    blockBench(K, xd - 2.6, 394.7, 0.08, 2.1);
    bin(K, -219.2, 397.6);
    hostas(K, [[-252.8, 392], [xd - 6, 392], [xd - 6, 394.4], [-252.8, 394.4]], { n: 40, r: 0.55, h: 0.48, seed: 3 });
    hostas(K, [[xd + 2.5, 391.8], [-222, 391.8], [-222, 394.5], [xd + 3.0, 394.5]], { n: 28, r: 0.55, h: 0.48, seed: 7 });
    hostas(K, [[-252.8, 397], [xd - 6, 396.8], [xd - 6, 401.6], [-252.8, 401.6]], { n: 20, seed: 11 });
    hostas(K, [[xd + 7.4, 396.8], [-218, 396.8], [-218, 401.6], [xd + 7.4, 401.6]], { n: 10, seed: 13 });
  }
  // west walk to the 1972 addition, its south vestibule and racks; lamps along the service side
  walk(K, [[-264.8, 472.3], [-264.8, 477.5]], 3.0);
  walk(K, [[-252.2, 450], [-249.5, 450]], 2.2);
  for (let i = 0; i < 5; i++) K.rack(-259 + i * 0.9, 474.5, Math.PI / 2);
  for (const [x, z] of [[-269.5, 474.5], [-249, 444]]) K.lamp(x, z);

  const solids = [MAIN, WW, EW, CONN, REAR, ADD, STAIR, NUB];
  // big shade trees over the north forecourt (cb211-0: honey locusts and maples whose canopies reach the second-floor windows)
  const big = ([x, z, sp, sc]) => (z < 397 && x > -256 && x < -214 ? [x, z, sp ?? (x < -236 ? 'maple' : 'locust'), sc ?? 1.4] : [x, z, sp, sc]);
  const trees = NOTREES ? [] : replant(K, CLEAR, solids, { gap: 2.5, drop: [[-238.2, 393.8, 1]], extra: [[-231.2, 391.4, 'locust', 1.45], [-250.6, 390.2, 'maple', 1.35]] }).map(big);
  const h = K.finish({ solids, centre: [-240, 428], trees, stats: {} });
  const vx = -236, vz = 372, tx = -236, tz = 405;
  return { ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, clear: [CLEAR], replaces: ['way/117396598'] };
}
