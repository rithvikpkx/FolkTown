// Stewart Center (OSM way/117146484), Purdue. Exterior only, built at its true Bell-Tower-local position (x 47.6..182, z 198.8..291.1).
// Contract: export async function build(G, zone) -> { id: 'stewart', group, solids, stats }. Ground y = 0, metres, x east / z south.
// Facts: OSM footprint (solids), Google top-down + LiDAR heights (upper mass eave 12.6 with a 4.8 m red clay-tile hip skirt round a flat roof,
//   fly tower 23 m with a white roof and 5 skylights, west lobby 9 m with limestone coping, NE hipped wings eave 12.7 / ridge 15.4,
//   raised auditorium box 20.2 m), Street View 2023 (west lobby: 3 tall limestone portals with 4-light glazing and white grille band,
//   broad 5-tread stair with rails, flanking small stone-framed windows, limestone planter, corner pilaster, relief panel;
//   NW block west face: stone plinth, two stone-framed doors on stair landings, belt course, 5 square windows, limestone frieze).
// Faces never photographed (east, north of the NE wings) use the NW-block window rhythm: an honest guess, see docs/hifi/g2-southeast-stewart-hicks.md.
// LOD: near = full detail; far (> FAR m from the centre) = one quad per wall + window strips; roofs and ground are always drawn.
import { Kit, assemble, frame, mats, orient, P } from './lib/g2-southeast-sh-kit.js';
import { fillPoly } from './lib/common.js';

const FAR = 250, C = [117, 245];
const EAVE = 12.6, DEP = 4.8, SLOPE = 0.625; // 32 deg
// OSM outline (way/117146484), local metres
const FP = [[47.6, 203.9], [47.6, 207.0], [47.6, 212.3], [47.7, 234.4], [50.9, 234.4], [51.0, 251.8], [51.1, 289.7], [51.7, 289.7], [78.3, 289.5], [78.3, 291.1], [79.0, 291.1], [86.0, 291.1], [92.5, 291.0], [93.2, 291.0], [93.2, 287.7], [146.6, 287.5], [146.6, 290.9], [147.4, 290.9], [154.1, 290.8], [160.9, 290.8], [162.0, 290.8], [161.9, 287.4], [182.0, 287.3], [182.1, 283.0], [181.8, 270.5], [181.6, 260.8], [173.3, 260.6], [173.3, 243.9], [171.3, 243.9], [171.2, 231.8], [172.9, 231.8], [172.8, 209.7], [159.1, 209.8], [159.1, 211.3], [153.3, 211.3], [148.6, 211.3], [148.6, 209.8], [134.8, 209.9], [134.9, 226.6], [129.2, 226.6], [129.2, 220.4], [107.5, 220.5], [107.4, 203.8], [97.4, 203.9], [97.4, 198.8], [82.9, 198.8], [83.0, 203.7], [72.8, 203.7], [64.7, 203.8], [59.8, 203.8], [54.5, 203.8]];
// upper mass (tile skirt round flat roof)
const U = orient([[47.6, 203.8], [83, 203.8], [83, 234.4], [107.4, 234.4], [107.4, 226.6], [134.9, 226.6], [134.9, 258.4], [173.3, 258.4], [173.3, 260.6], [182, 260.6], [182, 287.3], [162, 287.4], [162, 290.8], [146.6, 290.9], [146.6, 287.5], [93.2, 287.7], [93.2, 291.1], [79, 291.1], [79, 268], [66, 268], [66, 234.4], [47.6, 234.4]]);
const LOBBY = orient([[50.9, 234.4], [66, 234.4], [66, 268], [79, 268], [79, 289.6], [51.1, 289.7]]);
const TOWER = orient([[83, 198.8], [97.4, 198.8], [97.4, 234.4], [83, 234.4]]);
const NWING = orient([[97.4, 203.8], [107.4, 203.8], [107.4, 234.4], [97.4, 234.4]]);
const CONN = orient([[107.4, 220.5], [129.2, 220.5], [129.2, 226.6], [107.4, 226.6]]);
const NE = orient([[134.8, 209.9], [148.6, 209.8], [148.6, 211.3], [159.1, 211.3], [159.1, 209.8], [172.8, 209.7], [172.9, 231.8], [171.3, 231.8], [171.2, 243.9], [173.3, 243.9], [173.3, 258.4], [134.9, 258.4]]);
const NES = orient([[134.9, 234], [171.2, 234], [171.2, 243.9], [173.3, 243.9], [173.3, 258.4], [134.9, 258.4]]);
const AUD = orient([[99, 260.6], [128, 260.6], [128, 268], [99, 268]]);
const PORTALS = [243.9, 250.6, 257.3];

export async function build(G = {}, zone = {}) {
  void G; void zone;
  const M = mats('stewart', {
    brick: { map: 'brick.jpg', fb: 0x8a4a3a, rough: 0.92 },
    stone: { map: 'stone.jpg', fb: 0xbdb39e, rough: 0.85 },
    tile: { map: 'tile.jpg', fb: 0x9a4a30, rough: 0.8, name: 'tile' }, // 'tile' = roof material tools/hotspot-holes.mjs looks for from below
    flat: { color: 0x55534f, rough: 0.95 },
    white: { color: 0xd9d8d2, rough: 0.8 },
    glass: { color: 0x6d8293, rough: 0.12, metal: 0.15, emissive: 0x1b252d, ei: 0.6 }, // light sky-reflection tint (no env map in game)
    frame: { color: 0x2d2a27, rough: 0.6, metal: 0.3 },
    grille: { color: 0xe6e4dc, rough: 0.6 },
    door: { color: 0x2c3c58, rough: 0.5, metal: 0.2 },
    conc: { map: 'conc.jpg', fb: 0xa8a49c, rough: 0.95 },
    pavers: { map: 'pavers.jpg', fb: 0x8a6e62, rough: 0.95 },
    mulch: { color: 0x3b2a20, rough: 1 },
    hedge: { color: 0x3c5a2c, rough: 1 },
    iron: { color: 0x151515, rough: 0.5, metal: 0.5 },
    lampglass: { color: 0xfff4dc, emissive: 0xffe6b0, ei: 0.6, rough: 0.3 },
    rail: { color: 0x9a9a96, rough: 0.4, metal: 0.7 },
    pglass: { color: 0xa9bccb, rough: 0.05, metal: 0.2, emissive: 0x18222a, ei: 0.5, opacity: 0.55 }, lobby: { color: 0xb8a68c, emissive: 0x5a4a36, ei: 0.7, rough: 0.9 }, lobbyfl: { color: 0x9a948a, rough: 0.6 }, // lobby glazing: bright, reflective, lit lobby behind
    leaf: { color: 0x4f7330, rough: 1 },
    bark: { color: 0x4a3a2c, rough: 1 },
    roofL: { color: 0xa8a7a1, rough: 0.95 },
    banner: { color: 0x17181b, rough: 0.8 },
    gold: { color: 0xc5a052, rough: 0.6 },
  });
  const S = { brick: 0.7, stone: 0.33, tile: 0.55, conc: 0.25, pavers: 0.5, flat: 0.1, white: 0.1 };
  const N = new Kit(M, S), F = new Kit(M, S), R = new Kit(M, S);

  // ---------- helpers ----------
  const win = (u0, u1, y0, y1, o = {}) => ({ u0, u1, y0, y1, frame: true, fw: 0.16, fp: 0.06, dep: 0.22, ...o });
  const centred = (L, n, pitch, w, y0, y1, o) => { const a = (L - (n - 1) * pitch) / 2; return Array.from({ length: n }, (_, i) => win(a + i * pitch - w / 2, a + i * pitch + w / 2, y0, y1, o)); };
  const row = (L, pitch, w, y0, y1, o, margin = 1.6) => { const n = Math.max(0, Math.floor((L - 2 * margin) / pitch) + 1); return n ? centred(L, n, pitch, w, y0, y1, o) : []; };
  const squares = (L, n) => centred(L, n, 2.5, 1.25, 10.0, 11.25);
  const office = (L) => [...row(L, 3.0, 1.3, 1.1, 3.1), ...row(L, 3.0, 1.3, 5.0, 7.3), ...row(L, 3.0, 1.25, 10.0, 11.25)];
  const groups = (L, wantLow = true) => { // south face: groups of 4 lights in one stone surround just under the frieze
    const out = [], pitch = 7.0, n = Math.max(1, Math.floor((L - 2) / pitch)), a = (L - (n - 1) * pitch) / 2;
    for (let i = 0; i < n; i++) {
      const c = a + i * pitch;
      for (let k = 0; k < 4; k++) { const u0 = c - 2.0 + k * 1.05; out.push({ u0, u1: u0 + 0.85, y0: 9.95, y1: 11.45, dep: 0.2, grp: c }); }
      if (wantLow) out.push(win(c - 0.8, c + 0.8, 1.2, 3.4, { mull: [2, 2] }));
    }
    return out;
  };
  const stoneFrame = (K, W, u0, u1, y0, y1, fw = 0.2, fp = 0.08) => { K.wbox('stone', W, u0 - fw, u1 + fw, y1, y1 + fw, 0, fp, 'in'); K.wbox('stone', W, u0 - fw, u0, y0 - fw, y1, 0, fp, 'in'); K.wbox('stone', W, u1, u1 + fw, y0 - fw, y1, 0, fp, 'in'); K.wbox('stone', W, u0 - fw - 0.05, u1 + fw + 0.05, y0 - fw - 0.06, y0, 0, fp + 0.06, 'in'); };
  // far LOD: wall quad + window strips (dark) for the rows used near
  const farWall = (W, y0, y1, holes) => {
    F.wq('brick', W, 0, W.L, y0, y1);
    const rows = new Map();
    for (const h of holes) { const k = h.y0.toFixed(1) + ':' + h.y1.toFixed(1); const r = rows.get(k) || { y0: h.y0, y1: h.y1, us: [] }; r.us.push(h); rows.set(k, r); }
    for (const r of rows.values()) for (const h of r.us) F.wq('glass', W, h.u0, h.u1, r.y0, r.y1, 0.03);
  };

  // ---------- upper mass ----------
  const kindOf = (W) => {
    const mx = W.ax + (W.dx * W.L) / 2, mz = W.az + (W.dz * W.L) / 2;
    if (W.nx < -0.9 && mx < 48) return 'nwW';
    if (W.nz < -0.9 && mz < 205) return 'nwN';
    if (W.nx > 0.9 && Math.abs(mx - 83) < 0.5) return 'skip';
    if (W.nx > 0.9 && Math.abs(mx - 134.9) < 0.5) return 'skip';
    if (W.nz < -0.9 && Math.abs(mz - 258.4) < 0.5) return 'skip';
    if (W.nz > 0.9 && mz > 286 && W.L > 8) return 'south';
    if (W.nx > 0.9 && mx > 181) return 'east';
    if (W.nz < -0.9 && Math.abs(mz - 226.6) < 0.5) return 'north';
    return 'plain';
  };
  for (let i = 0; i < U.length; i++) {
    const W = frame(U[i], U[(i + 1) % U.length]), kind = kindOf(W);
    if (kind === 'skip') continue;
    let holes = [];
    if (kind === 'nwW') {
      holes = [win(7.4, 9.6, 0.72, 3.1, { gk: 'door', mull: [2, 1], fw: 0.32, fp: 0.1, dep: 0.3 }), win(21.6, 24.0, 0.72, 3.1, { gk: 'door', mull: [2, 1], fw: 0.32, fp: 0.1, dep: 0.3 }), ...[11.6, 14.1, 16.6, 19.1, 21.7].map((c) => win(c - 0.62, c + 0.62, 10.0, 11.25))];
      for (const y of [1.55, 2.3, 3.05]) N.wbox('stone', W, 11.2, 19.8, y, y + 0.16, 0, 0.04, 'in'); // banded panel between the doors
      N.wbox('stone', W, 12.5, 18.5, 1.55, 3.21, 0, 0.02, 'in');
    } else if (kind === 'nwN') holes = squares(W.L, 5);
    else if (kind === 'south') holes = groups(W.L);
    else if (kind === 'east') holes = office(W.L);
    else if (kind === 'north') holes = [...row(W.L, 3.0, 1.25, 10.0, 11.25)];
    if (kind === 'nwW' || kind === 'nwN' || kind === 'north') N.wbox('stone', W, 0, W.L, 3.5, 3.78, 0, 0.06, 'in'); // stone string course over the ground floor
    if (kind === 'nwN' || kind === 'north') N.wq('stone', W, 0, W.L, 0.5, 1.0, 0.03); // taller stone base on the north block
    N.fac('brick', W, 0.5, 11.9, holes.map((h) => ({ ...h, rev: h.grp ? 'stone' : undefined })), { dep: 0.22 });
    for (const g of new Set(holes.filter((h) => h.grp).map((h) => h.grp))) { stoneFrame(N, W, g - 2.0, g + 2.0, 9.95, 11.45, 0.22); for (let k = 1; k < 4; k++) N.wbox('stone', W, g - 2.0 + k * 1.05 - 0.2, g - 2.0 + k * 1.05, 9.95, 11.45, -0.2, 0.02, 'in'); }
    N.wq('stone', W, 0, W.L, 11.9, EAVE); // frieze
    farWall(W, 0, 11.9, holes.filter((h) => h.y0 > 0.9));
    F.wq('stone', W, 0, W.L, 11.9, EAVE);
  }
  N.band('stone', U, 0, 0.5, 0.05, true, false); // plinth
  N.band('stone', U, 8.8, 9.45, 0.07); // belt course
  N.band('stone', U, 12.3, EAVE, 0.18); // cornice lip under the tiles
  F.band('stone', U, 8.8, 9.45, 0.07, false, false);
  const top = R.skirt('tile', 'roofL', U, EAVE, DEP, SLOPE, 0.55, 'stone');
  fillPoly(R.b('flat'), [[52.4, 208.6], [78.2, 208.6], [78.2, 229.6], [52.4, 229.6]], top - 0.035, 0.1); // stained dark membrane over the NW block (top-down)
  // NW block: door landings, stairs, terrace planter between the doors, pavers in front
  for (const zc of [213.4 - 1.1, 227.8 - 1.2]) {
    N.box('conc', 45.2, 0, zc - 1.9, 47.6, 0.72, zc + 1.9);
    for (let s = 0; s < 3; s++) N.box('conc', 45.2 - (s + 1) * 0.36, 0, zc - 1.9, 45.2 - s * 0.36, 0.54 - s * 0.18, zc + 1.9);
    for (const dz of [-1.75, 1.75]) N.bar('rail', [[43.6, 0.95, zc + dz], [45.3, 0.95 + 0.72, zc + dz], [47.3, 0.95 + 0.72, zc + dz]], 0.025);
  }
  N.box('stone', 45.6, 0, 216.2, 47.6, 0.75, 225.0); N.box('hedge', 45.75, 0.75, 216.35, 47.55, 1.25, 224.85);
  for (const [z0, z1] of [[205, 209], [230, 233.5]]) N.box('hedge', 46.6, 0, z0, 47.55, 0.9, z1);

  // ---------- west lobby ----------
  {
    const H = 8.3;
    for (let i = 0; i < LOBBY.length; i++) {
      const W = frame(LOBBY[i], LOBBY[(i + 1) % LOBBY.length]), west = W.nx < -0.9, mx = W.ax + (W.dx * W.L) / 2;
      if (W.nx > 0.9 && mx > 65) continue; // inner faces against the upper mass
      if (!west) { N.wq('brick', W, 0, W.L, 0, H); F.wq('brick', W, 0, W.L, 0, H); continue; }
      const z2u = (z) => z - 234.4, holes = [];
      for (const zc of PORTALS) holes.push({ u0: z2u(zc) - 1.8, u1: z2u(zc) + 1.8, y0: 0.95, y1: 6.8, dep: 0.65, rev: 'stone', mull: [4, 1], mk: 'frame', gk: 'pglass' });
      for (const zc of [236.1, 237.75, 239.4, 261.7, 263.35, 265.0]) holes.push(win(z2u(zc) - 0.5, z2u(zc) + 0.5, 1.35, 2.75, { fw: 0.2, fp: 0.08, mull: [1, 2] }));
      N.fac('brick', W, 0, H, holes, { dep: 0.22 });
      for (const zc of PORTALS) {
        const u = z2u(zc);
        N.wbox('stone', W, u - 2.6, u - 1.8, 0, 7.7, 0, 0.35, 'in'); N.wbox('stone', W, u + 1.8, u + 2.6, 0, 7.7, 0, 0.35, 'in');
        N.wbox('stone', W, u - 1.8, u + 1.8, 6.8, 7.7, 0, 0.35, 'in'); N.wbox('stone', W, u - 2.75, u + 2.75, 7.7, 7.85, 0, 0.42, 'in');
        N.wbox('stone', W, u - 2.6, u - 2.45, 0.9, 7.55, 0.35, 0.45, 'in'); N.wbox('stone', W, u + 2.45, u + 2.6, 0.9, 7.55, 0.35, 0.45, 'in'); // fluted edge
        N.wbox('grille', W, u - 1.8, u + 1.8, 3.15, 3.75, -0.6, -0.5, 'in'); for (let k = 0; k < 18; k++) N.wbox('frame', W, u - 1.75 + k * 0.2, u - 1.72 + k * 0.2, 3.2, 3.7, -0.5, -0.47, 'in');
        N.room('lobby', W, u - 1.8, u + 1.8, 0.95, 6.8, -4.2, -0.66, 'lobbyfl'); N.wbox('frame', W, u - 1.8, u + 1.8, 3.08, 3.16, -0.65, -0.52, 'in'); for (const y of [4.77, 5.78]) N.wbox('frame', W, u - 1.8, u + 1.8, y - 0.04, y + 0.04, -0.65, -0.55, 'in'); // 3 x 4 lights over the door transom
        for (let d = 0; d < 4; d++) N.wbox('frame', W, u - 1.8 + d * 0.9 + 0.38, u - 1.8 + d * 0.9 + 0.52, 1.8, 1.86, -0.65, -0.57, 'in'); // push bars
        F.wq('stone', W, u - 2.6, u + 2.6, 0, 7.7, 0.1); F.wq('pglass', W, u - 1.8, u + 1.8, 0.95, 6.8, 0.14);
      }
      for (const zc of [247.25, 253.95]) { const u = z2u(zc); N.wbox('banner', W, u - 0.5, u + 0.5, 2.1, 6.4, 0.3, 0.33, 'in'); N.wbox('gold', W, u - 0.5, u + 0.5, 2.1, 2.75, 0.33, 0.335, 'in'); N.wbox('gold', W, u - 0.42, u + 0.42, 5.7, 5.86, 0.33, 0.335, 'in'); for (let k = 0; k < 5; k++) N.wbox('gold', W, u - 0.12, u + 0.12, 3.2 + k * 0.45, 3.5 + k * 0.45, 0.33, 0.335, 'in'); for (const e of [-0.5, 0.5]) N.wbox('iron', W, u + e - 0.02, u + e + 0.02, 6.4, 6.5, 0, 0.33, 'in'); N.bar('iron', [[W.ax + W.nx * 0.32 + W.dx * (u - 0.5), 6.45, W.az + W.nz * 0.32 + W.dz * (u - 0.5)], [W.ax + W.nx * 0.32 + W.dx * (u + 0.5), 6.45, W.az + W.nz * 0.32 + W.dz * (u + 0.5)]], 0.02); } // black-and-gold banners between the portals
      N.wbox('stone', W, z2u(288.5), z2u(289.7), 0, H, 0, 0.18, 'in'); // SW corner pilaster
      N.wbox('stone', W, z2u(234.4), z2u(235.3), 0, H, 0, 0.12, 'in');
      N.wbox('stone', W, z2u(281.9), z2u(284.6), 3.6, 6.9, 0, 0.1, 'in'); N.wbox('stone', W, z2u(282.2), z2u(284.3), 3.9, 6.6, 0.1, 0.16, 'in'); // carved relief panel
      F.wq('brick', W, 0, W.L, 0, H);
    }
    N.band('stone', LOBBY, H, 9.0, 0.14); F.band('stone', LOBBY, H, 9.0, 0.14, false, false);
    fillPoly(R.b('flat'), LOBBY, 8.95, 0.1);
    // broad stair: 5 treads of 0.18 m, 0.48 m deep, z 238.6..261.1, landing at +0.9
    for (let s = 0; s < 5; s++) N.box('conc', 48.5 + s * 0.48, 0, 238.6, 50.95, (s + 1) * 0.18, 261.1);
    N.box('conc', 50.6, 0, 238.6, 51.0, 0.95, 261.1);
    for (const z of [241.4, 246.8, 254.7, 260.2]) { N.bar('rail', [[48.2, 0.95, z], [50.6, 0.95 + 0.9, z], [51.0, 0.95 + 0.9, z]], 0.025); N.bar('rail', [[48.25, 0, z], [48.25, 0.95, z]], 0.025); }
    for (const zc of PORTALS) N.box('frame', 50.95, 0.9, zc - 1.8, 50.97, 0.96, zc + 1.8);
    // limestone planter south of the stair, beds and mulch
    N.box('stone', 48.7, 0, 261.3, 50.95, 0.9, 269.6); N.box('hedge', 48.85, 0.9, 261.45, 50.95, 1.3, 269.45);
    N.box('stone', 48.7, 0, 233.0, 50.95, 0.9, 238.4); N.box('hedge', 48.85, 0.9, 233.15, 50.95, 1.25, 238.25);
    fillPoly(N.b('mulch'), [[45.8, 270.5], [51.0, 270.5], [51.0, 289.6], [45.8, 289.6]], 0.06, 0.2);
  }

  // ---------- fly tower ----------
  {
    const H = 22.2;
    for (let i = 0; i < TOWER.length; i++) {
      const W = frame(TOWER[i], TOWER[(i + 1) % TOWER.length]);
      N.wq('brick', W, 0, W.L, 0, H); F.wq('brick', W, 0, W.L, 0, H);
      if (W.nz < -0.9) { N.wbox('door', W, 3, 6.6, 0, 4.2, 0, 0.05, 'in'); stoneFrame(N, W, 3, 6.6, 0.01, 4.2, 0.25); } // loading door on the north face
      N.wq('stone', W, 0, W.L, 11.9, EAVE, 0.02);
    }
    N.band('stone', TOWER, H, 23.0, 0.16); F.band('stone', TOWER, H, 23.0, 0.16, false, false);
    fillPoly(R.b('white'), TOWER, 22.9, 0.1);
    for (let k = 0; k < 5; k++) { const z = 203.5 + k * 6.2; R.box('white', 88.4, 22.9, z, 92.0, 23.35, z + 3.0); R.quad('glass', [88.6, 23.36, z + 0.2], [91.8, 23.36, z + 0.2], [91.8, 23.36, z + 2.8], [88.6, 23.36, z + 2.8]); }
  }

  // ---------- north wing, connector ----------
  for (const [ring, H, kindFn] of [[NWING, 8.4, (W) => (W.nx < -0.9 ? 'skip' : W.nz > 0.9 ? 'skip' : 'office2')], [CONN, 5.0, (W) => (W.nz > 0.9 ? 'skip' : W.nx < -0.9 ? 'skip' : 'low')]]) {
    for (let i = 0; i < ring.length; i++) {
      const W = frame(ring[i], ring[(i + 1) % ring.length]), k = kindFn(W);
      if (k === 'skip') continue;
      const holes = k === 'office2' ? [...row(W.L, 3.0, 1.3, 1.1, 3.1), ...row(W.L, 3.0, 1.3, 4.6, 6.9)] : row(W.L, 3.0, 1.4, 1.2, 3.4);
      N.fac('brick', W, 0.5, H, holes); N.wq('stone', W, 0, W.L, 0, 0.5, 0.04); farWall(W, 0, H, holes);
      if (k === 'office2') { N.wbox('stone', W, 0, W.L, 3.5, 3.78, 0, 0.06, 'in'); N.wq('stone', W, 0, W.L, 0.5, 1.0, 0.03); }
    }
    N.band('stone', ring, H, H + 0.6, 0.12); F.band('stone', ring, H, H + 0.6, 0.12, false, false);
    fillPoly(R.b('flat'), ring, H + 0.55, 0.1);
  }

  // ---------- NE block: two hipped wings, flat link, south hip-ring block ----------
  for (let i = 0; i < NE.length; i++) {
    const W = frame(NE[i], NE[(i + 1) % NE.length]), mx = W.ax + (W.dx * W.L) / 2, mz = W.az + (W.dz * W.L) / 2;
    if (W.nx < -0.9 && mz > 226.6) continue; // against the upper mass
    if (W.nz > 0.9 && Math.abs(mz - 258.4) < 0.5) continue;
    const link = W.nz < -0.9 && mx > 148.6 && mx < 159.1 && Math.abs(mz - 211.3) < 0.3, H = link ? 11 : EAVE;
    const holes = W.L > 4 ? (link ? [...row(W.L, 3.0, 1.3, 1.1, 3.1), ...row(W.L, 3.0, 1.3, 5.0, 7.3)] : office(W.L)) : [];
    N.fac('brick', W, 0.5, link ? H : 11.9, holes); N.wq('stone', W, 0, W.L, 0, 0.5, 0.04);
    if (W.L > 4) N.wbox('stone', W, 0, W.L, 3.6, 3.88, 0, 0.06, 'in'); // ground-floor string course
    if (!link) N.wq('stone', W, 0, W.L, 11.9, EAVE);
    farWall(W, 0, H, holes.filter((h) => h.y0 > 0.9));
  }
  N.band('stone', NE, 8.8, 9.45, 0.07);
  R.hip('tile', 134.8, 209.8, 148.6, 236, 12.7, 15.4, 0.55); R.hip('tile', 159.1, 209.7, 172.9, 236, 12.7, 15.4, 0.55);
  R.box('stone', 148.6, 10.6, 211.3, 159.1, 11.2, 236); // link coping + flat roof
  fillPoly(R.b('flat'), [[148.6, 211.3], [159.1, 211.3], [159.1, 236], [148.6, 236]], 11.21, 0.1);
  const topS = R.skirt('tile', 'roofL', NES, 12.4, 3.2, SLOPE, 0.5, 'stone');
  for (const [x, z, w, d, h] of [[145, 240, 5, 4, 2.2], [156, 247, 7, 3.5, 1.6], [150, 251, 3, 3, 1.2]]) R.box('white', x, topS - 0.05, z, x + w, topS + h, z + d);

  // ---------- raised auditorium box + roof clutter on the upper flat roof ----------
  for (let i = 0; i < AUD.length; i++) { const W = frame(AUD[i], AUD[(i + 1) % AUD.length]); N.wq('brick', W, 0, W.L, top - 0.2, 19.6); F.wq('brick', W, 0, W.L, top - 0.2, 19.6); }
  N.band('stone', AUD, 19.6, 20.2, 0.12); F.band('stone', AUD, 19.6, 20.2, 0.12, false, false); fillPoly(R.b('flat'), AUD, 20.15, 0.1);
  for (const [x, z, w, d, h] of [[70, 215, 4, 6, 2.0], [115, 245, 6, 4, 1.8], [150, 270, 5, 5, 2.4], [62, 275, 3, 3, 1.4]]) R.box('white', x, top - 0.05, z, x + w, top + h, z + d);

  // ---------- plaza, walks, lamps (west side) ----------
  fillPoly(R.b('conc'), [[40.5, 199], [47.6, 199], [47.6, 234.4], [48.5, 234.4], [48.5, 270.5], [45.8, 270.5], [45.8, 291.5], [40.5, 291.5]], 0.03, 0.25);
  fillPoly(R.b('pavers'), [[43.4, 201], [47.55, 201], [47.55, 233], [43.4, 233]], 0.045, 0.5);
  fillPoly(R.b('pavers'), [[44.2, 240], [48.45, 240], [48.45, 259.5], [44.2, 259.5]], 0.045, 0.5);
  fillPoly(R.b('pavers'), [[43.6, 262.5], [48.45, 262.5], [48.45, 269.5], [43.6, 269.5]], 0.045, 0.5);
  for (const [x, z] of [[42.6, 206], [42.6, 222], [42.6, 240.5], [42.6, 262], [42.6, 280]]) N.lamp(x, z);
  // street trees on the west plaza (Street View w1: a young tree in a grate by the portals, two larger ones in the mulch bed)
  for (const [x, z, s] of [[45.0, 263.6, 0.6], [47.6, 275.5, 1.0], [47.2, 285.6, 1.15]]) {
    N.cyl('bark', x, z, 0.12 * s + 0.05, 0.08 * s + 0.03, 0, 2.4 * s + 0.6, 6);
    const y0 = 1.9 * s + 0.4;
    N.cyl('leaf', x, z, 0.4 * s, 2.3 * s, y0, y0 + 1.4 * s, 9); N.cyl('leaf', x, z, 2.3 * s, 1.5 * s, y0 + 1.4 * s, y0 + 2.6 * s, 9); N.cyl('leaf', x, z, 1.5 * s, 0.2 * s, y0 + 2.6 * s, y0 + 3.4 * s, 9, true);
    if (s < 0.8) N.box('iron', x - 0.6, 0.04, z - 0.6, x + 0.6, 0.07, z + 0.6); // tree grate
  }
  void P; void top;

  const { group, stats } = assemble('stewart', R, N, F, C, FAR);
  const solids = [FP.map((p) => [p[0], p[1]])];
  return { id: 'stewart', group, solids, stats };
}
