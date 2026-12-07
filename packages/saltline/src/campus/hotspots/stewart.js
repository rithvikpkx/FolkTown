// Stewart Center (OSM way/117146484), Purdue: 360-degree exterior + seamless walk-in ground floor, at its true Bell-Tower-local
//   position (x 47.6..182, z 198.8..291.1).
// Contract: export async function build(G, zone) -> { id: 'stewart', group, footprints, replaces, solids, boxes, interiorBoxes,
//   lights, navOpen, clear, terrainAware: true, stats }. Metres, x east / z south; the module sits on G.terrain itself.
// Facts: OSM footprint, Google top-down + LiDAR heights (upper mass eave 12.6 with a 4.8 m red clay-tile hip skirt round a flat roof,
//   fly tower 23 m with a white roof and 5 skylights, west lobby 9 m with limestone coping, NE hipped wings eave 12.7 / ridge 15.4,
//   raised auditorium box 20.2 m), Street View 2023 (west lobby: 3 tall chamfered limestone portals with 4-light glazing and white
//   grille band, broad granite stair with rails, flanking small stone-framed windows, limestone planters, corner pilaster, carved
//   figural relief; NW block west face: stone plinth, two stone-framed doors on stair landings, belt course, 5 square windows).
//   Interior: lib/stewart-interior.js, from the official plans + photos (reference/hifi-v2/interiors/stewart/layout-spec.md): West
//   Lobby (vestibules, the Eugene Savage mural, Loeb Playhouse doors), Grand Corridor, Fowler Hall (raked house, rear soffit with the
//   control-room window, proscenium, apron, stage), HSSE Library rotunda, Welcome Center drum, east foyer, south foyers to Hicks.
// Walk-in: Memorial Mall -> 6 granite risers -> the three open portals -> vestibules -> West Lobby (floor +0.95) -> Grand Corridor ->
//   Fowler Hall (rear doors) / east foyer stair -> PMU courtyard doors (landing, steps, ADA ramp); two south foyers open toward Hicks.
// LOD: near = full detail; far (> FAR m from the centre) = one quad per wall + window strips; roofs and ground always drawn; the
//   interior meshes are built lazily on approach (colliders, nav and lights are eager).
import { Group } from 'three';
import { Kit, assemble, frame, mats, orient, P } from './lib/g2-southeast-sh-kit.js';
import { fillPoly } from './lib/common.js';
import { clearArchGlassMaterial, parallaxGlassMaterial } from './lib/glass.js';
import { stewartInterior } from './lib/stewart-interior.js';

const FAR = 250, C = [117, 245];
const EAVE = 12.6, DEP = 4.8, SLOPE = 0.625; // 32 deg
const FL = 0.95; // main floor above grade (west lobby landing)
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
const PAD = [[40.5, 198.8], [182.1, 198.8], [182.1, 291.0], [40.5, 291.0]]; // ground flattened to the module base
// closed (not enterable) masses: [x0, z0, x1, z1, height]
const CLOSED = [[47.6, 203.8, 83, 234.4, 15.6], [83, 198.8, 97.4, 234.4, 23], [97.4, 203.8, 107.4, 234.4, 9], [107.4, 220.5, 129.2, 226.6, 5.6],
  [66, 234.4, 134.9, 237.9, 15.6], [107.4, 226.6, 134.9, 234.4, 15.6], [112.1, 237.9, 134.9, 268, 20.2], [134.9, 258.4, 173.3, 268, 15.6], [173.3, 260.6, 182, 268, 15.6],
  [89.7, 274.8, 93.2, 291, 15.6], [93.2, 274.8, 146.6, 287.6, 15.6], [146.6, 274.8, 150.3, 290.9, 15.6], [157.7, 274.8, 162, 290.8, 15.6]];
// grass / tree / massing cover = the masses as they were before Fowler Hall was hollowed out (lib/stewart-interior.js closes its shell)
const COVER_RECTS = [...CLOSED, [79, 274.8, 82.3, 291.1], [51.1, 275, 79, 289.6]];
const rectXZ = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// quad with an explicit facing normal (Buf normals follow the winding)
const qn = (B, a, b, c, d, n, uvs) => {
  const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cx = e[1] * f[2] - e[2] * f[1], cy = e[2] * f[0] - e[0] * f[2], cz = e[0] * f[1] - e[1] * f[0];
  if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) B.q(a, b, c, d, 1, 1, uvs); else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
};

export async function build(G = {}, zone = {}) {
  void zone;
  const T = G.terrain || null;
  const BY = T?.footprintBaseY ? T.footprintBaseY(FP) : 0;
  if (T?.flattenPoly) T.flattenPoly(PAD, BY, 3); // loadAllHotspots runs before buildGround: ground mesh + walk floor together
  const hAt = (x, z) => (T?.heightAt ? T.heightAt(x, z) - BY : 0);

  const M = mats('stewart', {
    brick: { map: 'brick.jpg', fb: 0x8a4a3a, rough: 0.92 },
    stone: { map: 'stone.jpg', fb: 0xbdb39e, rough: 0.85 },
    tile: { map: 'tile.jpg', fb: 0x9a4a30, rough: 0.8, name: 'tile' }, // 'tile' = roof material tools/hotspot-holes.mjs looks for from below
    flat: { color: 0x55534f, rough: 0.95 },
    white: { color: 0xd9d8d2, rough: 0.8 },
    glass: { color: 0x6d8293, rough: 0.12, metal: 0.15 },
    frame: { color: 0x2d2a27, rough: 0.6, metal: 0.3 },
    grille: { color: 0xe6e4dc, rough: 0.6 },
    door: { color: 0x2c3c58, rough: 0.5, metal: 0.2 },
    dark: { color: 0x23211f, rough: 0.9 },
    conc: { map: 'conc.jpg', fb: 0xa8a49c, rough: 0.95 },
    granite: { map: 'conc.jpg', color: 0x8e8a86, fb: 0x7f7c78, rough: 0.55 }, // speckled grey granite treads
    pavers: { map: 'pavers.jpg', fb: 0x8a6e62, rough: 0.95 },
    mulch: { color: 0x3b2a20, rough: 1 },
    hedge: { color: 0x3c5a2c, rough: 1 },
    iron: { color: 0x151515, rough: 0.5, metal: 0.5 },
    lampglass: { color: 0xfff4dc, emissive: 0xffe6b0, ei: 0.6, rough: 0.3 },
    rail: { color: 0x9a9a96, rough: 0.4, metal: 0.7 },
    bronze: { color: 0x4a3626, rough: 0.45, metal: 0.6 },
    leaf: { color: 0x4f7330, rough: 1 },
    bark: { color: 0x4a3a2c, rough: 1 },
    roofL: { color: 0xa8a7a1, rough: 0.95 },
    banner: { color: 0x17181b, rough: 0.8 },
    gold: { color: 0xc5a052, rough: 0.6 },
    relief: { map: 'relief.jpg', fb: 0xc9bfa8, rough: 0.9 },
  });
  M.pglass = clearArchGlassMaterial(); // ground-floor portals, lobby windows, Welcome Center windows: see-through into the real rooms
  M.glass = parallaxGlassMaterial({ room: [3.0, 3.9, 5.0], seed: 3 }); // upper office / classroom floors
  const S = { brick: 0.7, stone: 0.33, tile: 0.55, conc: 0.25, granite: 0.6, pavers: 0.5, flat: 0.1, white: 0.1 };
  const N = new Kit(M, S), F = new Kit(M, S), R = new Kit(M, S);
  const boxes = [], solids = [];
  const wbox = (x0, y0, z0, x1, y1, z1, surface = 'concrete') => boxes.push({ min: [Math.min(x0, x1), y0, Math.min(z0, z1)], max: [Math.max(x0, x1), y1, Math.max(z0, z1)], surface });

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
  const farWall = (W, y0, y1, holes) => {
    F.wq('brick', W, 0, W.L, y0, y1);
    for (const h of holes) F.wq(h.y0 < 0.5 ? 'dark' : 'glass', W, h.u0, h.u1, h.y0, h.y1, 0.03);
  };
  const u4 = (W, x, z) => (x - W.ax) * W.dx + (z - W.az) * W.dz;
  const plinth = (W, u0, u1, gaps = []) => { // stone plinth 0..0.5 with gaps at the doors
    let u = u0;
    for (const [g0, g1] of gaps.slice().sort((a, b) => a[0] - b[0])) { if (g0 > u) N.wbox('stone', W, u, g0, 0, 0.5, 0, 0.05, 'in'); u = Math.max(u, g1); }
    if (u1 > u) N.wbox('stone', W, u, u1, 0, 0.5, 0, 0.05, 'in');
  };

  // ---------- upper mass ----------
  const kindOf = (W) => {
    const mx = W.ax + (W.dx * W.L) / 2, mz = W.az + (W.dz * W.L) / 2;
    if (W.nx < -0.9 && (Math.abs(mx - 66) < 0.5 || Math.abs(mx - 79) < 0.5)) return 'inL'; // faces above the west lobby roof
    if (W.nz > 0.9 && (Math.abs(mz - 268) < 0.5 || Math.abs(mz - 234.4) < 0.5) && mx < 80) return 'inL';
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
  const eastWins = []; // Welcome Center windows (world z ranges) for the interior lining
  for (let i = 0; i < U.length; i++) {
    const W = frame(U[i], U[(i + 1) % U.length]), kind = kindOf(W), mx = W.ax + (W.dx * W.L) / 2, mz = W.az + (W.dz * W.L) / 2;
    if (kind === 'skip') continue;
    if (kind === 'inL') { // below 8.95 these faces are inside the lobby (interior walls drawn by lib/stewart-interior.js); exterior bits stay brick
      N.wq('brick', W, 0, W.L, 8.95, 11.9); F.wq('brick', W, 0, W.L, 8.95, 11.9);
      const ex = Math.abs(mz - 234.4) < 0.5 ? [[47.6, 234.4], [50.9, 234.4]] : Math.abs(mx - 79) < 0.5 ? [[79, 289.6], [79, 291.1]] : null;
      if (ex) { const a = u4(W, ...ex[0]), b = u4(W, ...ex[1]), ua = Math.max(0, Math.min(a, b)), ub = Math.min(W.L, Math.max(a, b)); N.wq('brick', W, ua, ub, 0.5, 8.95); F.wq('brick', W, ua, ub, 0, 8.95); plinth(W, ua, ub); }
      N.wq('stone', W, 0, W.L, 11.9, EAVE); F.wq('stone', W, 0, W.L, 11.9, EAVE);
      continue;
    }
    let holes = [], door = null;
    if (kind === 'nwW') {
      holes = [win(7.4, 9.6, 0.72, 3.1, { gk: 'door', mull: [2, 1], fw: 0.32, fp: 0.1, dep: 0.3 }), win(21.6, 24.0, 0.72, 3.1, { gk: 'door', mull: [2, 1], fw: 0.32, fp: 0.1, dep: 0.3 }), ...[11.6, 14.1, 16.6, 19.1, 21.7].map((c) => win(c - 0.62, c + 0.62, 10.0, 11.25))];
      for (const y of [1.55, 2.3, 3.05]) N.wbox('stone', W, 11.2, 19.8, y, y + 0.16, 0, 0.04, 'in'); // banded panel between the doors
      N.wbox('stone', W, 12.5, 18.5, 1.55, 3.21, 0, 0.02, 'in');
    } else if (kind === 'nwN') holes = squares(W.L, 5);
    else if (kind === 'south') {
      holes = groups(W.L);
      if (mz > 290) { // south doors toward Hicks (S1 by the passage at x 86, S2 at x 154)
        const uc = u4(W, mx < 120 ? 86 : 154, mz);
        holes = holes.filter((h) => h.y0 > 5 || h.u1 < uc - 2.4 || h.u0 > uc + 2.4);
        door = { u0: uc - 1.8, u1: uc + 1.8, y0: 0, y1: 3.1, dep: 0.3, glass: false, rev: 'stone' };
      }
    } else if (kind === 'east') { // PMU courtyard face: office rhythm, double doors E1 at z 270..274, clear glass on the Welcome Center
      const uc = u4(W, 182, 272);
      holes = office(W.L).filter((h) => h.y0 > 4 || h.u1 < uc - 2.5 || h.u0 > uc + 2.5).map((h) => {
        if (h.y0 > 4) return h;
        const za = W.az + W.dz * h.u0, zb = W.az + W.dz * h.u1;
        if (Math.min(za, zb) > 275.2 && Math.max(za, zb) < 286.8) { eastWins.push([Math.min(za, zb), Math.max(za, zb)]); return { ...h, gk: 'pglass' }; }
        return h;
      });
      door = { u0: uc - 2, u1: uc + 2, y0: 0, y1: 3.2, dep: 0.3, glass: false, rev: 'stone' };
    } else if (kind === 'north') holes = [...row(W.L, 3.0, 1.25, 10.0, 11.25)];
    if (door) holes.push(door);
    if (kind === 'nwW' || kind === 'nwN' || kind === 'north') N.wbox('stone', W, 0, W.L, 3.5, 3.78, 0, 0.06, 'in'); // stone string course over the ground floor
    if (kind === 'nwN' || kind === 'north') N.wq('stone', W, 0, W.L, 0.5, 1.0, 0.03); // taller stone base on the north block
    N.fac('brick', W, 0.5, 11.9, holes.map((h) => ({ ...h, rev: h.rev ?? (h.grp ? 'stone' : undefined) })), { dep: 0.22 });
    for (const g of new Set(holes.filter((h) => h.grp).map((h) => h.grp))) { stoneFrame(N, W, g - 2.0, g + 2.0, 9.95, 11.45, 0.22); for (let k = 1; k < 4; k++) N.wbox('stone', W, g - 2.0 + k * 1.05 - 0.2, g - 2.0 + k * 1.05, 9.95, 11.45, -0.2, 0.02, 'in'); }
    if (door) { // limestone surround, bronze transom bar, gold name band
      stoneFrame(N, W, door.u0, door.u1, 0.01, door.y1, 0.3, 0.12);
      N.wbox('bronze', W, door.u0, door.u1, door.y1 - 0.12, door.y1, -0.3, -0.18, 'in');
      N.wbox('gold', W, door.u0 + 0.2, door.u1 - 0.2, door.y1 + 0.5, door.y1 + 0.8, 0, 0.05, 'in');
    }
    plinth(W, 0, W.L, holes.filter((h) => h.y0 < 0.5).map((h) => [h.u0 - (door ? 0.35 : 0), h.u1 + (door ? 0.35 : 0)]));
    N.wq('stone', W, 0, W.L, 11.9, EAVE); // frieze
    farWall(W, 0, 11.9, holes.filter((h) => h.y0 > 0.9 || h.y0 < 0.5));
    F.wq('stone', W, 0, W.L, 11.9, EAVE);
  }
  N.band('stone', U, 8.8, 9.45, 0.07); // belt course
  N.band('stone', U, 12.3, EAVE, 0.18); // cornice lip under the tiles
  F.band('stone', U, 8.8, 9.45, 0.07, false, false);
  const top = R.skirt('tile', 'roofL', U, EAVE, DEP, SLOPE, 0.55, 'stone');
  fillPoly(R.b('flat'), [[52.4, 208.6], [78.2, 208.6], [78.2, 229.6], [52.4, 229.6]], top - 0.035, 0.1); // stained dark membrane over the NW block (top-down)
  // NW block: door landings, stairs, terrace planter between the doors
  for (const zc of [213.4 - 1.1, 227.8 - 1.2]) {
    N.box('conc', 45.2, 0, zc - 1.9, 47.6, 0.72, zc + 1.9); wbox(45.2, BY - 0.5, zc - 1.9, 47.6, BY + 0.72, zc + 1.9);
    for (let s = 0; s < 3; s++) { N.box('conc', 45.2 - (s + 1) * 0.36, 0, zc - 1.9, 45.2 - s * 0.36, 0.54 - s * 0.18, zc + 1.9); wbox(45.2 - (s + 1) * 0.36, BY - 0.5, zc - 1.9, 45.2 - s * 0.36, BY + 0.54 - s * 0.18, zc + 1.9); }
    for (const dz of [-1.75, 1.75]) N.bar('rail', [[43.6, 0.95, zc + dz], [45.3, 0.95 + 0.72, zc + dz], [47.3, 0.95 + 0.72, zc + dz]], 0.025);
  }
  N.box('stone', 45.6, 0, 216.2, 47.6, 0.75, 225.0); N.box('hedge', 45.75, 0.75, 216.35, 47.55, 1.25, 224.85); wbox(45.6, BY - 0.5, 216.2, 47.6, BY + 1.25, 225.0, 'stone');
  for (const [z0, z1] of [[205, 209], [230, 233.5]]) N.box('hedge', 46.6, 0, z0, 47.55, 0.9, z1);

  // ---------- west lobby: exterior ----------
  const xw = (z) => 50.9 + (0.2 * (z - 234.4)) / 55.3; // slanted OSM west face
  {
    const H = 8.3;
    for (let i = 0; i < LOBBY.length; i++) {
      const W = frame(LOBBY[i], LOBBY[(i + 1) % LOBBY.length]);
      if (W.nz > 0.9) { N.wq('brick', W, 0, W.L, 0, H); F.wq('brick', W, 0, W.L, 0, H); continue; } // south face over the Fowler wing
      if (!(W.nx < -0.9)) continue; // the other faces are inside the upper mass
      const z2u = (z) => u4(W, xw(z), z), holes = [];
      for (const zc of PORTALS) holes.push({ u0: z2u(zc) - 1.8, u1: z2u(zc) + 1.8, y0: 0.95, y1: 6.8, dep: 0.65, rev: 'stone', glass: false }); // open portals (glazing on the lining behind)
      for (const zc of [236.1, 237.75, 239.4, 261.7, 263.35, 265.0]) holes.push(win(z2u(zc) - 0.5, z2u(zc) + 0.5, 1.35, 2.75, { fw: 0.2, fp: 0.08, mull: [1, 2], gk: 'pglass' }));
      N.fac('brick', W, 0, H, holes, { dep: 0.22 });
      for (const zc of PORTALS) {
        const u = z2u(zc);
        // chamfered limestone jambs + lintel
        for (const [o, s] of [[-1.8, -1], [1.8, 1]]) {
          const ua = u + o, ub = u + o + s * 0.8, uc = u + o + s * 0.15;
          N.wbox('stone', W, Math.min(uc, ub), Math.max(uc, ub), 0, 7.7, 0, 0.35, 'in');
          const C4 = [[uc, 0.35], [uc, 0], [ua, 0], [ua, 0.2]]; // chamfer prism: 0.15 x 0.15 bevel on the inner arris
          N.hexa('stone', [...C4.map(([uu, w]) => P(W, uu, 0, w)), ...C4.map(([uu, w]) => P(W, uu, 6.8, w))]);
        }
        N.wbox('stone', W, u - 1.8, u + 1.8, 6.8, 7.7, 0, 0.35, 'in'); N.wbox('stone', W, u - 2.75, u + 2.75, 7.7, 7.85, 0, 0.42, 'in');
        N.wbox('stone', W, u - 1.8, u + 1.8, 6.8, 6.95, 0.2, 0.35, 'b'); // lintel bevel
        N.wbox('stone', W, u - 2.6, u - 2.45, 0.9, 7.55, 0.35, 0.45, 'in'); N.wbox('stone', W, u + 2.45, u + 2.6, 0.9, 7.55, 0.35, 0.45, 'in'); // fluted edge
        N.wbox('grille', W, u - 1.8, u + 1.8, 3.15, 3.75, -0.6, -0.5, 'in'); for (let k = 0; k < 18; k++) N.wbox('frame', W, u - 1.75 + k * 0.2, u - 1.72 + k * 0.2, 3.2, 3.7, -0.5, -0.47, 'in');
        // 3 x 4-light transom mullions in front of the clear lining glass
        for (const y of [3.12, 4.77, 5.78]) N.wbox('frame', W, u - 1.8, u + 1.8, y - 0.04, y + 0.04, -0.66, -0.6, 'in');
        for (const du of [-0.9, 0, 0.9]) N.wbox('frame', W, u + du - 0.04, u + du + 0.04, 3.16, 6.8, -0.66, -0.6, 'in');
        F.wq('stone', W, u - 2.6, u + 2.6, 0, 7.7, 0.1); F.wq('pglass', W, u - 1.8, u + 1.8, 0.95, 6.8, 0.14);
      }
      for (const zc of [247.25, 253.95]) { const u = z2u(zc); N.wbox('banner', W, u - 0.5, u + 0.5, 2.1, 6.4, 0.3, 0.33, 'in'); N.wbox('gold', W, u - 0.5, u + 0.5, 2.1, 2.75, 0.33, 0.335, 'in'); N.wbox('gold', W, u - 0.42, u + 0.42, 5.7, 5.86, 0.33, 0.335, 'in'); for (let k = 0; k < 5; k++) N.wbox('gold', W, u - 0.12, u + 0.12, 3.2 + k * 0.45, 3.5 + k * 0.45, 0.33, 0.335, 'in'); for (const e of [-0.5, 0.5]) N.wbox('iron', W, u + e - 0.02, u + e + 0.02, 6.4, 6.5, 0, 0.33, 'in'); N.bar('iron', [[W.ax + W.nx * 0.32 + W.dx * (u - 0.5), 6.45, W.az + W.nz * 0.32 + W.dz * (u - 0.5)], [W.ax + W.nx * 0.32 + W.dx * (u + 0.5), 6.45, W.az + W.nz * 0.32 + W.dz * (u + 0.5)]], 0.02); } // black-and-gold banners between the portals
      N.wbox('stone', W, Math.min(z2u(288.5), z2u(289.7)), Math.max(z2u(288.5), z2u(289.7)), 0, H, 0, 0.18, 'in'); // SW corner pilaster
      N.wbox('stone', W, Math.min(z2u(234.4), z2u(235.3)), Math.max(z2u(234.4), z2u(235.3)), 0, H, 0, 0.12, 'in');
      // carved figural relief plaque (photo texture) in a limestone surround
      N.wbox('stone', W, Math.min(z2u(281.9), z2u(284.6)), Math.max(z2u(281.9), z2u(284.6)), 3.6, 6.9, 0, 0.1, 'in');
      const rp = (z, y) => { const p = P(W, z2u(z), y, 0.105); return p; };
      qn(N.b('relief'), rp(282.2, 3.9), rp(284.3, 3.9), rp(284.3, 6.6), rp(282.2, 6.6), [W.nx, 0, W.nz], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      F.wq('brick', W, 0, W.L, 0, H);
    }
    N.band('stone', LOBBY, H, 9.0, 0.14); F.band('stone', LOBBY, H, 9.0, 0.14, false, false);
    fillPoly(R.b('flat'), LOBBY, 8.95, 0.1);
    // broad speckled-granite stair: 6 risers of 0.158 m, 0.40 m treads, z 238.6..261.1, landing at +0.95
    for (let s = 0; s < 6; s++) {
      const x0 = 48.55 + s * 0.4, yt = ((s + 1) * FL) / 6;
      N.box('granite', x0, 0, 238.6, 50.95, yt, 261.1); wbox(x0, BY - 0.5, 238.6, 50.95, BY + yt, 261.1, 'stone');
    }
    N.box('granite', 50.95, 0, 238.6, 51.1, FL, 261.1); wbox(50.95, BY - 0.5, 238.6, 51.1, BY + FL, 261.1, 'stone');
    for (const z of [241.4, 246.8, 254.7, 260.2]) { N.bar('rail', [[48.25, 0.95, z], [50.75, 0.95 + FL, z], [51.0, 0.95 + FL, z]], 0.025); N.bar('rail', [[48.3, 0, z], [48.3, 0.95, z]], 0.025); }
    for (const zc of PORTALS) N.box('bronze', 51.0, FL - 0.02, zc - 1.8, 51.6, FL + 0.005, zc + 1.8); // bronze thresholds
    // limestone planters either side of the stair, beds and mulch
    N.box('stone', 48.7, 0, 261.3, 50.95, 0.9, 269.6); N.box('hedge', 48.85, 0.9, 261.45, 50.95, 1.3, 269.45); wbox(48.7, BY - 0.5, 261.3, 51.0, BY + 1.3, 269.6, 'stone');
    N.box('stone', 48.7, 0, 233.0, 50.95, 0.9, 238.4); N.box('hedge', 48.85, 0.9, 233.15, 50.95, 1.25, 238.25); wbox(48.7, BY - 0.5, 233.0, 51.0, BY + 1.25, 238.4, 'stone');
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

  // ---------- plaza, walks, lamps, bollards, trees (Memorial Mall side) ----------
  fillPoly(R.b('conc'), [[40.5, 199], [47.6, 199], [47.6, 234.4], [48.5, 234.4], [48.5, 270.5], [45.8, 270.5], [45.8, 291.5], [40.5, 291.5]], 0.03, 0.25);
  fillPoly(R.b('pavers'), [[43.4, 201], [47.55, 201], [47.55, 233], [43.4, 233]], 0.045, 0.5);
  fillPoly(R.b('pavers'), [[44.2, 240], [48.45, 240], [48.45, 259.5], [44.2, 259.5]], 0.045, 0.5);
  fillPoly(R.b('pavers'), [[43.6, 262.5], [48.45, 262.5], [48.45, 269.5], [43.6, 269.5]], 0.045, 0.5);
  for (const [x, z] of [[42.6, 206], [42.6, 222], [42.6, 240.5], [42.6, 262], [42.6, 280]]) { N.lamp(x, z); wbox(x - 0.18, BY - 0.5, z - 0.18, x + 0.18, BY + 3.5, z + 0.18, 'metal'); }
  for (const z of [241.0, 247.25, 253.95, 260.2]) { N.bollard(43.6, z); wbox(43.45, BY - 0.5, z - 0.15, 43.75, BY + 0.95, z + 0.15, 'stone'); } // fluted limestone bollard lamps
  for (const [x, z, s] of [[45.0, 263.6, 0.6], [47.6, 275.5, 1.0], [47.2, 285.6, 1.15]]) { // young tree in a grate by the portals, two larger ones in the mulch bed
    N.tree('bark', 'leaf', x, z, s, 'd'); F.cyl('leaf', x, z, 2.2 * s, 0.3, 2.5 * s, 7 * s, 6);
    wbox(x - 0.15, BY - 0.5, z - 0.15, x + 0.15, BY + 3, z + 0.15, 'wood');
    if (s < 0.8) N.box('iron', x - 0.6, 0.04, z - 0.6, x + 0.6, 0.07, z + 0.6); // tree grate
  }

  // ---------- PMU courtyard side: E1 landing, steps, ADA ramp, bollards, lamps ----------
  {
    const gE = Math.min(-0.02, hAt(186.6, 272)), nS = Math.max(1, Math.ceil(-gE / 0.16 - 1e-6)), sh = -gE / nS, tr = 0.32;
    const yb = Math.min(gE, hAt(182.2, 268.5), hAt(184.4, 275.5), hAt(184.4, 268.5)) - 0.15;
    N.box('granite', 182.0, yb, 268.5, 184.4, 0, 275.5); wbox(182.0, BY - 2.5, 268.5, 184.4, BY, 275.5, 'stone');
    for (let k = 0; k < nS; k++) {
      const x0 = 184.4 + k * tr, x1 = x0 + tr, yt = -(k + 1) * sh;
      N.box('granite', x0, yb, 268.8, x1, yt, 275.2); wbox(x0, BY - 2.5, 268.8, x1, BY + yt, 275.2, 'stone');
    }
    const xS = 184.4 + nS * tr;
    for (const z of [268.65, 275.35]) N.railing('rail', [[182.3, z], [184.4, z]], 0, 1.0, 2);
    // ADA ramp south along the facade, 1:12, from the landing down to grade
    const drop = Math.max(0, -hAt(183.3, 283)), Lr = Math.max(1.2, 12 * drop), z0 = 275.5, z1 = z0 + Lr, gR = -drop;
    R.quad('conc', [182.2, 0.01, z0], [184.4, 0.01, z0], [184.4, gR + 0.01, z1], [182.2, gR + 0.01, z1]);
    N.wbox('stone', frame([184.4, z0], [184.4, z1]), 0, Lr, Math.min(gR, hAt(184.6, z1)) - 0.1, 0.1, 0, 0.2); // curb cheek
    N.bar('rail', [[184.5, 0.95, z0], [184.5, gR + 0.95, z1]], 0.025); N.bar('rail', [[184.5, 0, z0], [184.5, 0.95, z0]], 0.025); N.bar('rail', [[184.5, gR, z1], [184.5, gR + 0.95, z1]], 0.025);
    const nR = Math.max(1, Math.ceil(Lr / 0.5));
    for (let k = 0; k < nR; k++) { const za = z0 + (k * Lr) / nR, zb = z0 + ((k + 1) * Lr) / nR; wbox(182.2, BY - 2.5, za, 184.4, BY + gR * ((k + 0.5) / nR), zb, 'concrete'); }
    for (const [x, z] of [[xS + 0.5, 267.9], [xS + 0.5, 276.1]]) { const y0 = hAt(x, z); N.bollard(x, z, y0); wbox(x - 0.15, BY + y0 - 0.5, z - 0.15, x + 0.15, BY + y0 + 0.95, z + 0.15, 'stone'); }
    for (const [x, z] of [[186.8, 264.5], [186.8, 280.5]]) { const y0 = hAt(x, z); N.lamp(x, z, 'iron', 'lampglass', 3.9, y0); wbox(x - 0.18, BY + y0 - 0.5, z - 0.18, x + 0.18, BY + y0 + 3.5, z + 0.18, 'metal'); }
    N.box('stone', 182.0, 3.55, 269.3, 183.7, 3.8, 274.7); // limestone canopy over the courtyard doors
  }


  // ---------- closed masses (colliders) ----------
  for (const [x0, z0, x1, z1, h] of CLOSED) solids.push({ poly: rectXZ(x0, z0, x1, z1), baseY: BY - 2, topY: BY + h, surface: 'brick' });
  solids.push({ poly: NE.map((p) => [p[0], p[1]]), baseY: BY - 2, topY: BY + 15.4, surface: 'brick' });

  // walk-in interior (lib/stewart-interior.js): colliders, nav and lights now, meshes on approach
  const I = stewartInterior({ BY, xw, portals: PORTALS, eastWins });

  const ext = assemble('stewart-ext', R, N, F, C, FAR);
  ext.group.position.y = BY;
  const group = new Group(); group.name = 'stewart'; group.add(ext.group);
  const stats = { ...ext.stats, lights: I.lights.length };
  group.userData.stats = stats;
  return {
    id: 'stewart', group, footprints: [FP], replaces: ['way/117146484'], terrainAware: true,
    clear: [FP.map((p) => p.slice()), rectXZ(40.5, 199, 51, 291.5), rectXZ(182, 266, 187, 290)],
    solids: [...solids, ...I.solids], boxes: [...boxes, ...I.boxes],
    interiorBoxes: I.interiorBoxes, lights: I.lights, navOpen: I.navOpen, noGrass: I.noGrass, interior: I.interior, stats,
    covers: [...COVER_RECTS.map(([x0, z0, x1, z1]) => rectXZ(x0, z0, x1, z1)), NE.map((p) => [p[0], p[1]]), ...I.solids.map((s) => s.poly)],
  };
}
