// Grissom Hall (1906, built as the Civil Engineering building; Industrial Engineering today), De Bedout Plaza / N. Grant
// St, West Lafayette. alt/dorms-sw helper central-b.
// Footprint: OSM way/117146493 (north block 266.6..288.5 x 65.5..126.3, south block west to 248.9, west annex, low west wing
// + link, north projection). Heights from USGS 3DEP LiDAR (ground 187.8): slate hips with the eave line at 14.15 and slope
// 0.46, so the north block's N-S ridge reaches 19.2 and the south block's E-W ridge 18.5, joined by valleys; annex and
// north projection flat at 13.6, west wing 4.1, link 3.3, a one-storey north vestibule (LiDAR + ortho, not in OSM) 4.0.
// Look (reference/alt/grissom, Purdue archives + Exponent + IE photos): orange-red brick over a limestone plinth and
// water table, a raised basement with vertical slots, grouped white one-over-one sashes with limestone sills and floor-one
// lintels, a limestone entablature and cornice under a brick attic of small paired windows, a boxed white eave under
// grey-blue slate. West front: a four-column Ionic portico on pedestals with a limestone door surround (GRISSOM HALL),
// a basket-weave brick panel and a hanging bronze lantern, facing De Bedout Plaza (pavers, umbrella tables, arborvitae).
import { makeKit, fillPoly, inPoly } from './lib/alt-dorms-sw-kit.js';
import { siteKit } from './lib/alt-dorms-sw-es.js';
import { std } from './lib/common.js';
import SITE from './lib/alt-dorms-sw-central-b-site-gr.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/grissom.json';
import {
  addSlate, addMat, basketTex, hipUnion, winGroup, doorSet, ionic, hangLantern, sconce, umbrellaTable, metalBench, arborvitae, ramp, steps,
  farBays, makeFace, fq, fBox, rBox, vCyl,
} from './lib/alt-dorms-sw-central-b.js';

const ID = 'grissom';
const C = [267, 94];
const PAD = [[240, 54], [311, 54], [311, 139], [240, 139]];
const YE = 14.15, SL = 0.46, OV = 0.6, TOP = YE - OV * SL - 0.22; // wall top = boxed soffit (13.65)
const XW = 266.6, XE = 288.5, ZN = 65.5, ZS = 126.3, XB = 248.9, ZB = 107.5;
const RING_A = [[XW, ZN], [XE, ZN], [XE, ZS], [XW, ZS]];
const RING_BW = [[XB, ZB], [XW, ZB], [XW, ZS], [XB, ZS]];
const ANNEX = [[244.9, ZB], [XB, ZB], [XB, 119.3], [244.9, 119.3]];
const PROJ = [[276, 62.2], [285.3, 62.2], [285.3, ZN], [276, ZN]];
const VEST = [[277.8, 58.8], [287.4, 58.8], [287.4, 62.2], [277.8, 62.2]];
const WING = [[249, 87.8], [XW, 87.8], [XW, 97.3], [249, 97.3]];
const LINK = [[248.8, 101.4], [XW, 101.4], [XW, ZB], [248.8, ZB]];
const OUTLINE = [[XW, ZN], [276, ZN], [276, 62.2], [285.3, 62.2], [285.3, ZN], [XE, ZN], [XE, ZS], [XB, ZS], [XB, 119.3], [244.9, 119.3], [244.9, ZB], [248.8, ZB], [248.8, 101.4], [XW, 101.4], [XW, 97.3], [249, 97.3], [249, 87.8], [XW, 87.8]];
const PLAZA = SITE.misc.find((m) => m.id === 'way/663313311').pts;
const BED = SITE.gardens[0];

// vertical section (m above grade)
const ROWS = { f1: [1.95, 4.85], f2: [6.3, 9.0], at: [11.8, 12.95] };
const WL = 1.15, WA = 0.7, MW = 0.12; // light widths (main, attic), mullion

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(1906), { B, R } = K;
  K.M.brick.color.setRGB(0.98, 0.68, 0.58); // orange-red pressed brick (ea-1115, x03)
  K.M.lime.color.setRGB(0.98, 0.95, 0.86); // pale buff Indiana limestone
  K.M.wfr.color.setRGB(0.95, 0.95, 0.93);
  const slate = addSlate(K); K.M.slate.color.setRGB(0.86, 0.9, 0.98);
  const basket = addMat(K, 'basket', std({ map: basketTex(), roughness: 0.9 }), [1, 1]);
  const baseY = K.base(G, PAD);
  // ground floor interior from the FMS plan (tools/plans): ground-floor glass is veiled, the east, portico and projection
  // doors open; the one-storey wing, link and vestibule stay outside it
  const RK = roomkit(K, LAYOUT, { baseY });
  const PORT = { c: 76.5, cols: [71.4, 74.8, 78.2, 81.6], o: 1.2, r: 0.45 };
  const eBays = K.bays(ZN, ZS, 4.35, 0.9), eDoor = eBays[6];

  // ------------------------------------------------------------- walls
  RK.veil(() => {
  const BANDS = [[0, 0.55, B.lime], [1.55, 1.85, B.lime], [9.6, 11.3, B.lime], [13.2, 14, B.lime]];
  const COURSES = [[0, 0.55, 0.05], [1.55, 1.85, 0.1], [9.6, 10.85, 0.06], [10.85, 11.0, 0.22], [11.0, 11.3, 0.42], [13.2, 13.4, 0.12], [13.4, 14, 0.28]];
  const courses = (f, s0, s1, yb, top, ext) => {
    for (const [y0, y1, pr] of COURSES) {
      if (y0 < yb - 0.01 || y0 >= top) continue;
      fBox(B.lime, f, s0 - (ext[0] ? pr : 0), s1 + (ext[1] ? pr : 0), -0.02, pr, y0, Math.min(y1, top), 1 / 2.5);
    }
  };
  // groups: [c (world coord along the face), n lights, rows ('f1','f2','at'), opts]
  const along = (f, c) => (Math.abs(f.u[0]) > 0.5 ? (c - f.A[0]) * f.u[0] : (c - f.A[1]) * f.u[1]);
  const mainWall = (f, s0, s1, yb, groups, { top = TOP, ext = [true, true], extraHoles = [] } = {}) => {
    const holes = [...extraHoles], wins = [];
    for (const [c, n, rows, op = {}] of groups) {
      const s = along(f, c); if (s < s0 - 0.01 || s > s1 + 0.01) continue;
      for (const r of rows) {
        const [y0, y1] = ROWS[r]; if (y0 < yb + 0.3) continue;
        const w = r === 'at' ? WA : (op.w || WL), nn = r === 'at' ? 2 : n, gw = nn * w + (nn - 1) * (r === 'at' ? 0.24 : MW);
        const h = [s - gw / 2, y0, s + gw / 2, y1]; holes.push(h); wins.push([h, nn, r]);
      }
      if (rows.includes('f1') && yb < 0.5 && !op.noSlot) { const gw = n * (op.w || WL) + (n - 1) * MW, h = [s - gw / 2 + 0.05, 0.68, s + gw / 2 - 0.05, 1.42]; holes.push(h); wins.push([h, 0, 'slot']); }
    }
    K.wall(B.brick, f, s0, s1, yb, top, holes, { bands: BANDS });
    courses(f, s0, s1, yb, top, ext);
    for (const [h, n, r] of wins) {
      if (r === 'slot') { // raised-basement slot: dark recess behind vertical brick fins
        K.reveals(B.brick, f, h[0], h[1], h[2], h[3], 0.16); fq(B.dark, f, h[0], h[1], h[2], h[3], -0.16);
        for (let s = h[0] + 0.2; s < h[2] - 0.1; s += 0.24) fBox(B.brick, f, s - 0.05, s + 0.05, -0.16, -0.01, h[1], h[3], 1 / 1.02);
        continue;
      }
      winGroup(K, f, h[0], h[1], h[2], h[3], n, { mw: r === 'at' ? 0.24 : MW, lintel: r === 'f1' ? 0.45 : null, dep: r === 'at' ? 0.2 : 0.24, meet: r !== 'at' });
      if (r === 'at') fBox(B.brick, f, (h[0] + h[2]) / 2 - 0.12, (h[0] + h[2]) / 2 + 0.12, -0.2, 0, h[1], h[3], 1 / 1.02);
    }
    return holes;
  };
  const ALL = ['f1', 'f2', 'at'], UP = ['f2', 'at'];

  // west front of the north block (s = z - 65.5): portico bays + plaza, behind the wing / link above their roofs
  const fW = makeFace([XW, ZN], [XW, ZB], RING_A);
  const doorS = along(fW, PORT.c);
  mainWall(fW, 0, along(fW, 87.7), 0, [[68.3, 2, ALL], [73.1, 1, ALL, { noSlot: true }], [79.9, 1, ALL, { noSlot: true }], [84.6, 2, ALL], [PORT.c, 1, ['at']]], {
    ext: [true, false],
    extraHoles: [[doorS - 0.8, 0.12, doorS + 0.8, 2.75], [doorS - 1.25, 3.9, doorS + 1.25, 8.9]],
  });
  mainWall(fW, along(fW, 87.7), along(fW, 97.3), 4.1, [[90.3, 2, UP], [94.6, 2, UP]], { ext: [false, false] });
  mainWall(fW, along(fW, 97.3), along(fW, 101.4), 0, [[99.35, 2, ALL]], { ext: [false, false] });
  mainWall(fW, along(fW, 101.4), along(fW, ZB), 3.3, [[104.4, 2, UP]], { ext: [false, false] });
  portico(K, fW, PORT, doorS, basket, RK);

  // north face of the north block, either side of the projection
  const fN = makeFace([XW, ZN], [XE, ZN], RING_A);
  mainWall(fN, 0, along(fN, 276), 0, [[271.3, 2, ALL]], { ext: [true, false] });
  mainWall(fN, along(fN, 285.3), fN.L, 0, [[286.9, 1, ALL, { w: 1.05 }]], { ext: [false, true] });
  fq(B.lime, fN, along(fN, 276), 13.6, along(fN, 285.3), TOP, 0); // sliver above the projection parapet

  // east face on Grant St: 13 bays of paired sashes, the east door (OSM walk way/936496100) in bay 7
  const fE = makeFace([XE, ZN], [XE, ZS], RING_A);
  mainWall(fE, 0, fE.L, 0, eBays.map((z) => [z, 2, z === eDoor ? UP : ALL]), { extraHoles: [[along(fE, eDoor) - 0.95, 0.02, along(fE, eDoor) + 0.95, 3.0]] });
  entrance(K, fE, along(fE, eDoor), 1.9, 3.0, { sign: 'GRISSOM HALL', RK });

  // south face (both blocks, one plane at z 126.3)
  const fS = makeFace([XE, ZS], [XB, ZS], OUTLINE);
  const sBays = K.bays(XB, XE, 4.4, 0.6);
  mainWall(fS, 0, fS.L, 0, sBays.map((x) => [x, 2, ALL]));
  // south block: west end beside the annex, and the north face above the link
  const fBWw = makeFace([XB, ZS], [XB, 119.3], OUTLINE);
  mainWall(fBWw, 0, fBWw.L, 0, [[122.8, 2, ALL]], { ext: [true, false] });
  fq(B.lime, fBWw, fBWw.L, 13.6, fBWw.L + 11.8, TOP, 0);
  const fBN = makeFace([XB, ZB], [XW, ZB], RING_BW);
  mainWall(fBN, 0, fBN.L, 3.3, K.bays(XB, XW, 4.4, 0.5).map((x) => [x, 2, UP]), { ext: [false, false] });

  // west annex (stair + west door up a ramp, OSM ways 936496104..107) and the north projection: flat at 13.6
  const fAW = makeFace([244.9, 119.3], [244.9, ZB], ANNEX), annexDoor = 115.6;
  mainWall(fAW, 0, fAW.L, 0, [[110.6, 2, ALL], [annexDoor, 1, UP]], { top: 13.6, extraHoles: [[along(fAW, annexDoor) - 0.85, 0.75, along(fAW, annexDoor) + 0.85, 3.45]] });
  entrance(K, fAW, along(fAW, annexDoor), 1.7, 3.45, { y0: 0.75, ped: false });
  const fAN = makeFace([244.9, ZB], [XB, ZB], ANNEX); mainWall(fAN, 0, fAN.L, 0, [[246.9, 1, ALL]], { top: 13.6 });
  const fAS = makeFace([XB, 119.3], [244.9, 119.3], ANNEX); mainWall(fAS, 0, fAS.L, 0, [[246.9, 1, ALL]], { top: 13.6 });
  K.roof(ANNEX, 13.0, { ph: 0.6, wallBuf: B.lime, cope: B.lime });
  const fPW = makeFace([276, ZN], [276, 62.2], PROJ), projDoor = 63.85;
  mainWall(fPW, 0, fPW.L, 0, [[projDoor, 1, UP, { w: 1.0 }]], { top: 13.6, extraHoles: [[along(fPW, projDoor) - 0.6, 0.02, along(fPW, projDoor) + 0.6, 2.7]] });
  entrance(K, fPW, along(fPW, projDoor), 1.2, 2.7, { n: 1, ped: false, RK });
  const fPN = makeFace([276, 62.2], [285.3, 62.2], PROJ);
  mainWall(fPN, 0, along(fPN, 277.8), 0, [], { top: 13.6, ext: [true, false] });
  mainWall(fPN, along(fPN, 277.8), fPN.L, 4.0, [[280.65, 2, UP], [283.9, 1, UP, { w: 0.9 }]], { top: 13.6, ext: [false, true] });
  const fPE = makeFace([285.3, 62.2], [285.3, ZN], PROJ); mainWall(fPE, 0, fPE.L, 0, [[63.85, 1, ALL, { w: 1.0 }]], { top: 13.6 });
  K.roof(PROJ, 13.0, { ph: 0.6, wallBuf: B.lime, cope: B.lime });
  });

  // ------------------------------------------------------------- low parts
  lowBlock(K, WING, 4.1, { N: [[251.6, 2], [256.0, 2], [260.5, 2], [264.6, 2]], W: [[92.55, 2]], S: [[252.4, 2], [263.6, 2]], doorS: 258.0 });
  lowBlock(K, LINK, 3.3, { N: [[252.5, 1], [262.0, 1]], W: [], doorW: 104.0, low: true });
  vestibule(K);

  // ------------------------------------------------------------- roof
  const hips = [{ x0: XW, z0: ZN, x1: XE, z1: ZS, yE: YE, s: SL, ov: OV }, { x0: XB, z0: ZB, x1: XE, z1: ZS, yE: YE, s: SL, ov: OV }];
  hipUnion(K, hips, { buf: slate, cap: B.dark, fascia: B.wfr, soffit: B.wfr, gutter: B.dark });
  // light-metal roof boxes (ortho + LiDAR)
  for (const [x0, z0, x1, z1, y0, y1] of [[271.8, 73.5, 274.6, 78.3, 16.2, 20.1], [267.5, 113.5, 270.5, 118.5, 15.0, 20.2], [259.2, 115.2, 260.8, 116.8, 17.6, 20.1]]) {
    rBox(B.metal, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, y0, y1, 0.5);
    rBox(B.dark, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + 0.08, (z1 - z0) / 2 + 0.08, 0, y1, y1 + 0.12, 1);
  }

  // ------------------------------------------------------------- far LOD
  const fspec = { wall: '#a0533e', win: '#46525c', frame: '#e6e4de', bay: 4.4, H: TOP, ww: 2.42, rows: [[1.95, 4.85], [6.3, 9.0], [11.8, 12.95, 1.64]], bands: [[0, 0.55, '#d6cfbd'], [1.55, 1.85, '#d6cfbd'], [9.6, 11.3, '#d6cfbd'], [13.2, TOP, '#d6cfbd']] };
  const LRING = [[XW, ZN], [XE, ZN], [XE, ZS], [XB, ZS], [XB, ZB], [XW, ZB]];
  for (const ring of [LRING]) ring.forEach((p, i) => { const f = makeFace(p, ring[(i + 1) % ring.length], ring); farBays(K, 'gr', fspec, f, 0, f.L, f.L / 2); });
  for (const ring of [ANNEX, PROJ]) ring.forEach((p, i) => { const f = makeFace(p, ring[(i + 1) % ring.length], ring); farBays(K, 'gr', { ...fspec, H: 13.6 }, f, 0, f.L, f.L / 2); });
  K.farRoof(ANNEX, 13.6); K.farRoof(PROJ, 13.6);
  const farLow = K.farMat('grlow', std({ color: '#9c5240', roughness: 0.9 }));
  for (const [ring, h] of [[WING, 4.1], [LINK, 3.3], [VEST, 4.0]]) { ring.forEach((p, i) => { const f = makeFace(p, ring[(i + 1) % ring.length], ring); fq(farLow, f, 0, 0, f.L, h, 0.02); }); K.farRoof(ring, h); }
  hipUnion(K, hips, { buf: K.farMat('grslate', std({ color: '#4c5258', roughness: 0.7 })), far: true });

  // ------------------------------------------------------------- site
  const rings = [OUTLINE, VEST];
  const S = siteKit(K, { PAD, SITE, rings });
  // De Bedout Plaza: square concrete pavers over the whole park polygon, the foundation bed along the west front on top
  fillPoly(B.cpav, PLAZA, 0.05, 1 / 1.0);
  plazaBed(K, PORT);
  for (const x of [254.6, 262.0]) for (const z of [70.8, 74.0, 77.2, 80.4]) umbrellaTable(K, x + (R() - 0.5) * 0.4, z + (R() - 0.5) * 0.3);
  for (const z of [68.5, 73.5, 79.0]) metalBench(K, 250.6, z + 2, -Math.PI / 2);
  metalBench(K, 257.5, 61.0, 0); metalBench(K, 253.0, 86.2, Math.PI);
  for (const [x, z] of [[258.3, 68.6], [258.3, 82.6], [251.5, 64.6], [266.2, 59.6], [249.8, 86.6], [258.3, 75.6]]) arborvitae(K, x, z, 2.4 + R() * 0.6, 0.55);
  K.trash(259.6, 61.2); K.trash(250.4, 84.0);
  // west service apron by the annex and the link, a parking slot in the notch between wing and link
  fillPoly(B.conc, [[240.2, 97.3], [248.8, 97.3], [248.8, ZB], [244.9, ZB], [244.9, 119.3], [XB, 119.3], [XB, 128.5], [240.2, 128.5]], 0.045, 0.33);
  fillPoly(B.asph, [[248.8, 97.3], [XW, 97.3], [XW, 101.4], [248.8, 101.4]], 0.04, 0.25);
  K.car(258.5, 99.35, 0, [0.62, 0.64, 0.66]);
  K.bikeRack([241.4, 99.6], [246.4, 99.6], 0.6);
  // annex door: concrete landing, steps west to the walk, and the switchback ramp of OSM way/936496106
  rBox(B.conc, 244.4, 116.3, 0.5, 2.0, 0, 0, 0.75, 1 / 3);
  steps(K, [242.6, 115.65], [243.9, 115.65], 1.6, 0.75);
  ramp(K, [[240.9, 116.4], [240.9, 122.5], [242.35, 122.5], [242.35, 117.7], [243.9, 117.7]], 1.2, 0.03, 0.75);
  // walks (plaza ones are pavers already), foundation hedges east and south, lamps, OSM trees
  const PLZ = new Set(['way/936496111', 'way/936496112', 'way/936496113']);
  S.walks((w) => PLZ.has(w.id));
  S.hedgeAlong([XE, ZN + 1], [XE, ZS - 1], 1.3, [[XE, eDoor]], 1.0);
  S.hedgeAlong([XE - 1, ZS], [XB + 1, ZS], 1.3, [], 1.0);
  S.hedgeAlong([285.3, 62.2 + 0.3], [285.3, ZN - 0.3], 1.1, [], 0.9);
  const lamps = S.lamps([[263.0, 61.0], [249.6, 76.0], [246.2, 96.4], [292.0, 95.0]]);
  const trees = S.trees((x, z) => !(inPoly(x, z, PLAZA) && Math.abs(x - 258) < 5 && z > 68 && z < 84));

  // RING_A, RING_BW, ANNEX and PROJ: the room-kit's skin, floor and upper-storey colliders
  const solids = [
    { poly: VEST, top: 4.0 }, { poly: WING, top: 4.1 }, { poly: LINK, top: 3.3 },
  ];
  const view = { x: 249.5, z: 76.5, yaw: -Math.PI / 2 };
  const h = K.finish({ id: ID, G, baseY, pad: PAD, C, FAR: 300, trees, solids, clear: [PAD], view, replaces: ['way/117146493'], extra: { lamps: lamps.length } });
  return RK.finish(h, { covers: [RING_A, RING_BW, ANNEX, PROJ] });
}

// four-column Ionic portico on the west front (x01..x03, ea-1115): pedestals, columns, projecting entablature + cornice,
// limestone door surround with GRISSOM HALL in the frieze, sconces, basket-weave panel, bronze lantern on a chain
function portico(K, f, P, sD, basket, RK) {
  const B = K.B, cs = P.cols.map((z) => z - f.A[1]), sa = cs[0] - 0.95, sb = cs[3] + 0.95;
  fBox(B.lime, f, sa - 0.3, sb + 0.3, -0.02, 2.0, 0, 0.14, 1 / 2.5); // platform
  for (const s of cs) ionic(K, f, s, P.o, 0.14, 2.0, 9.0, 9.6, P.r);
  fBox(B.lime, f, sa, sb, -0.02, P.o + 0.66, 9.6, 10.85, 1 / 2.5);
  fBox(B.lime, f, sa - 0.04, sb + 0.04, P.o + 0.66, P.o + 0.72, 10.0, 10.2, 1 / 2.5);
  fBox(B.lime, f, sa - 0.2, sb + 0.2, -0.02, P.o + 0.9, 10.85, 11.0, 1 / 2.5);
  fBox(B.lime, f, sa - 0.4, sb + 0.4, -0.02, P.o + 1.1, 11.0, 11.3, 1 / 2.5);
  for (let s = sa + 0.2; s < sb - 0.1; s += 0.45) fBox(B.lime, f, s - 0.07, s + 0.07, P.o + 0.9, P.o + 1.06, 10.88, 11.0, 1); // dentils
  // pilasters behind the end columns
  for (const s of [cs[0], cs[3]]) fBox(B.lime, f, s - 0.5, s + 0.5, -0.02, 0.12, 1.85, 9.6, 1 / 2.5);
  // door surround: pilasters, frieze with the name, cornice
  const d0 = sD - 0.8, d1 = sD + 0.8;
  RK.hide(() => doorSet(K, f, d0, d1, 2.75, { y0: 0.14, n: 2, transom: 0.55, lite: 5 }), ['wfr', 'glass', 'steel']);
  RK.door(f, d0, d1, { y0: 0.14, y1: 2.2, o: 0.35 });
  fBox(B.lime, f, d0 - 0.45, d0, -0.02, 0.2, 0.14, 2.75, 1 / 2.5); fBox(B.lime, f, d1, d1 + 0.45, -0.02, 0.2, 0.14, 2.75, 1 / 2.5);
  fBox(B.lime, f, d0 - 0.5, d1 + 0.5, -0.02, 0.26, 2.75, 3.35, 1 / 2.5);
  fBox(B.lime, f, d0 - 0.62, d1 + 0.62, -0.02, 0.36, 3.35, 3.52, 1 / 2.5);
  K.sign(f, sD, 2.93, 'GRISSOM HALL', 0.2, { o: 0.27, color: '#8f8676', spacing: 0.22 });
  sconce(K, f, d0 - 0.75, 2.35); sconce(K, f, d1 + 0.75, 2.35);
  // basket-weave panel recessed in a limestone frame above the door
  const p0 = sD - 1.25, p1 = sD + 1.25;
  K.reveals(B.lime, f, p0, 3.9, p1, 8.9, 0.1); fq(basket, f, p0, 3.9, p1, 8.9, -0.1, 1, 1);
  hangLantern(K, f, sD, P.o - 0.1, 9.6, 6.5, 7.35);
}

// limestone-framed entrance (east door, annex, projection): doors recessed in a surround with a cornice, optional name
function entrance(K, f, s, w, yt, { y0 = 0.02, n = 2, sign = null, ped = true, RK = null } = {}) {
  const B = K.B, d0 = s - w / 2, d1 = s + w / 2;
  // with RK (room-kit) the leaves show only while the interior is hidden and the opening is an entrance
  if (RK) {
    RK.hide(() => doorSet(K, f, d0, d1, yt, { y0, n, transom: 0.55 }), ['wfr', 'glass', 'steel']);
    RK.door(f, d0, d1, { y0, y1: yt - 0.55, o: 0.35 });
  } else doorSet(K, f, d0, d1, yt, { y0, n, transom: 0.55 });
  fBox(B.lime, f, d0 - 0.35, d0, -0.02, 0.16, y0, yt, 1 / 2.5); fBox(B.lime, f, d1, d1 + 0.35, -0.02, 0.16, y0, yt, 1 / 2.5);
  fBox(B.lime, f, d0 - 0.42, d1 + 0.42, -0.02, 0.24, yt, yt + 0.5, 1 / 2.5);
  fBox(B.lime, f, d0 - 0.55, d1 + 0.55, -0.02, 0.34, yt + 0.5, yt + 0.64, 1 / 2.5);
  if (sign) K.sign(f, s, yt + 0.14, sign, 0.18, { o: 0.25, color: '#8f8676', spacing: 0.2 });
  if (ped) fBox(B.conc, f, d0 - 0.8, d1 + 0.8, -0.02, 1.6, 0, 0.12, 1 / 3);
  sconce(K, f, d0 - 0.6, y0 + 2.3); sconce(K, f, d1 + 0.6, y0 + 2.3);
}

// one-storey brick wing / link with a limestone plinth and sill course, paired sashes, dark metal coping (x04)
function lowBlock(K, ring, H, { N = [], W = [], S = [], doorS = null, doorW = null, low = false }) {
  const B = K.B, x0 = ring[0][0], x1 = ring[1][0], z0 = ring[0][1], z1 = ring[2][1];
  const faces = { N: makeFace([x0, z0], [x1, z0], ring), W: makeFace([x0, z1], [x0, z0], ring), S: makeFace([x1, z1], [x0, z1], ring) };
  const lists = { N, W, S }, y0w = low ? 1.5 : 1.2, y1w = low ? 2.6 : 3.1;
  for (const k of ['N', 'W', 'S']) {
    const f = faces[k], holes = [], wins = [];
    for (const [c, n] of lists[k]) { const s = k === 'W' ? (z1 - c) : k === 'N' ? c - x0 : x1 - c, gw = n * 1.0 + (n - 1) * 0.12; holes.push([s - gw / 2, y0w, s + gw / 2, y1w]); wins.push([s - gw / 2, s + gw / 2, n]); }
    let door = null;
    if (k === 'S' && doorS != null) door = x1 - doorS;
    if (k === 'W' && doorW != null) door = z1 - doorW;
    if (door != null) holes.push([door - 0.55, 0.02, door + 0.55, 2.5]);
    K.wall(B.brick, f, 0, f.L, 0, H - 0.4, holes, { bands: [[0, 0.45, B.lime]] });
    fBox(B.lime, f, -0.05, f.L + 0.05, -0.02, 0.06, 0, 0.45, 1 / 2.5);
    fBox(B.lime, f, -0.05, f.L + 0.05, -0.02, 0.05, H - 0.75, H - 0.6, 1 / 2.5);
    for (const [a, b, n] of wins) winGroup(K, f, a, y0w, b, y1w, n, { lintel: 0.3, dep: 0.2 });
    if (door != null) doorSet(K, f, door - 0.55, door + 0.55, 2.5, { n: 1, transom: 0.4, door: B.wfr, rev: B.brick });
  }
  K.roof(ring, H - 0.4, { ph: 0.4, pw: 0.25, wallBuf: B.brick, cope: B.dark });
}

// north vestibule (LiDAR / ortho, 2010s): brick box, limestone coping, glass storefront + doors on the north
function vestibule(K) {
  const B = K.B, [p0, p1, p2, p3] = VEST, H = 4.0;
  const fN = makeFace(p0, p1, VEST), fW = makeFace(p3, p0, VEST), fE = makeFace(p1, p2, VEST), fS = makeFace(p2, [285.3, 62.2], VEST);
  K.wall(B.brick, fN, 0, fN.L, 0, H - 0.5, [[1.0, 0.02, fN.L - 1.0, 3.0]], { bands: [[0, 0.45, B.lime]] });
  K.store(fN, 1.0, fN.L - 1.0, 3.0, { doors: [fN.L / 2], dep: 0.25, inter: B.lobby, fr: B.alum, mw: 1.6, dI: 2.8 });
  for (const f of [fW, fE, fS]) { K.wall(B.brick, f, 0, f.L, 0, H - 0.5, f === fS ? [] : [[0.7, 1.0, f.L - 0.7, 3.0]], { bands: [[0, 0.45, B.lime]] }); if (f !== fS) K.store(f, 0.7, f.L - 0.7, 3.0, { dep: 0.2, inter: B.lobby, fr: B.alum, dI: 2, ends: [false, false] }); }
  K.roof(VEST, H - 0.5, { ph: 0.5, pw: 0.25, wallBuf: B.lime, cope: B.lime });
  K.rtu(282.0, 60.5, 1.6, 1.2, 0.8, H - 0.5);
}

// foundation bed along the west front (OSM garden), clear of the portico pedestals and the door walk (ea-1115)
function plazaBed(K, P) {
  const { B, R } = K;
  fillPoly(B.mulch, BED, 0.06, 0.3);
  const xs = BED.map((p) => p[0]), zs = BED.map((p) => p[1]);
  for (let x = Math.min(...xs) + 0.4; x < Math.max(...xs) - 0.2; x += 0.75) for (let z = Math.min(...zs) + 0.3; z < Math.max(...zs) - 0.2; z += 0.75) {
    const jx = x + (R() - 0.5) * 0.3, jz = z + (R() - 0.5) * 0.3;
    if (!inPoly(jx, jz, BED)) continue;
    if (Math.abs(jz - P.c) < 1.1 && jx > XW - 3.6) continue; // walk to the door
    if (P.cols.some((c) => Math.abs(jz - c) < 0.95 && jx > XW - P.o - 0.95)) continue;
    const r = 0.3 + R() * 0.28;
    if (R() < 0.2) continue;
    vCyl(R() < 0.5 ? B.shrub : B.shrub2, jx, jz, r, 0.06, 0.06 + r * 1.1, 6, undefined, r * 0.6);
  }
  fillPoly(B.cpav, [[XW - 3.6, P.c - 1.0], [XW - 0.05, P.c - 1.0], [XW - 0.05, P.c + 1.0], [XW - 3.6, P.c + 1.0]], 0.075, 1);
}
