// Horticulture Building (HORT), 1938 (Walter Scholer): three storeys of red-brown brick on a limestone base under a red clay-tile hip roof
// with a deep boxed eave and a copper cornice. U plan open to the south: the front bar on the Agricultural Mall with two projecting end
// pavilions, the west wing and the east block, the paved courtyard between them looking onto the greenhouses. OSM way/117396620, Purdue
// GIS buildingidlong 234. build(G, zone) -> contract object. Helpers: lib/alt-dorms-w-ag-south.js, lib/alt-dorms-w-fh.js.
// Read from reference/alt/horticulture/ (hort-north-front: the Mall front at about 43 px/m; hort-east-wing-garden: east block, roof and
// chimney from the Janick garden; hort-courtyard-face: courtyard windows and eave) and USGS 3DEP LiDAR (data/raw/alt-dorms-w/lidar-hort.npz,
// ground 187.57 m) with the 2024 ortho (ortho-hort.jpg):
//  - wall line 12.05 m (eave cells 11.7-11.9), hip planes at about 29 deg to flat membrane strips at 16.0-16.3 m along the wings (ortho:
//    white strips x -53..-50.5 and x -11..-6), a brick chimney at (-14.4, 628) on the east block to about 17 m.
//  - north front: limestone base to 1.0 m, ground windows 1.0-3.25, string course 3.6-3.8, second floor 4.8-6.9 and third floor 8.3-10.2 on
//    limestone sills, a thin stone belt at 10.5 with small louvred attic vents above every window column, dark soffit, copper fascia.
//    Centre section (21.7 m, recessed 1.1-1.6 m behind the pavilions): windows at 0, +-1.45 (narrow, over the door), +-4.65, +-7.1 (paired),
//    +-9.6 m from the door; limestone door surround 4.5 m wide with the HORTICULTURE frieze, dark double door and transom, two lanterns,
//    an iron-railed balcony on the surround's cornice. Black 1-over-1 sash, window air conditioners, copper downpipes.
//  - pavilions, west and east faces, courtyard faces: no full photos; same storey lines and sash with the window rhythm designed from the
//    photographed faces (east block south face: chimney, a pair and singles; east face: regular singles).
import { kit, farTex, simplify } from './lib/g5-farwest-kit.js';
import { std } from './lib/common.js';
import { clayTile, carvedTex, hipRoof, railing, sconce, chimney, leafMat, leafyShrubs, fernMat, ferns } from './lib/alt-dorms-w-fh.js';
import { ventTex, sash, hipCaps, gutters, setTex, herringTex, bandBrickTex, NB_SU as SU, NB_SV as SV, pathPoly, flowerMats, flowerBeds, gatePier, lattice, foliageMat, domeShrubs } from './lib/alt-dorms-w-ag-south.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/horticulture.json';

const NOTREES = typeof location !== 'undefined' && /[?&]notrees=1/.test(location.search);

const OSM = [[-45.12, 640.42], [-44.58, 623.51], [-44.35, 616.19], [-30.9, 616.62], [-19.98, 616.96], [-20.02, 618.16], [-16.77, 618.26], [-17.11, 628.88], [-15.27, 628.94], [0.52, 629.44], [0.92, 616.72], [0.96, 615.4], [1.43, 600.79], [-19.29, 600.14], [-19.32, 601.28], [-30.23, 600.94], [-41.0, 600.59], [-40.96, 599.64], [-61.56, 598.99], [-62.2, 619.32], [-62.85, 639.86]];
const RING = simplify(OSM, 0.12);
const WALL = 12.05, SLOPE = 0.545;
const Y = { base: 1.0, s1: 1.0, h1: 3.25, sc0: 3.6, sc1: 3.78, s2: 4.8, h2: 6.9, s3: 8.3, h3: 10.2, b0: 10.42, b1: 10.56, v0: 10.75, v1: 11.05 };
const FLOORS = [[Y.s1, Y.h1, false], [Y.s2, Y.h2, true], [Y.s3, Y.h3, true]];

export async function build() {
  const K = kit('horticulture', {
    leaf: leafMat({ base: [58, 88, 42], seed: 11 }), fern: fernMat({ base: [70, 104, 48], seed: 12 }), grass: fernMat({ base: [98, 128, 58], seed: 13 }),
    brick: std({ map: bandBrickTex(234, [124, 60, 45], [116, 55, 42], '#8f857b'), roughness: 0.92 }), // red-brown, light grey mortar (hort-north-front)
    farW: std({ map: farTex({ wall: '#7c3b2d', win: '#23282c', frame: '#1c1d1f', bay: 3.3, storey: 3.75, ww: 1.3, wh: 2.15, sill: 1.0 }), roughness: 0.9 }),
    roof: clayTile(0xe2d2cc), cap: clayTile(0xc8b2aa),
    soffit: std({ color: 0x3a2f28, roughness: 0.75 }),
    fascia: std({ color: 0x4f6b5e, roughness: 0.6, metalness: 0.3 }), copper: std({ color: 0x55806b, roughness: 0.5, metalness: 0.4 }),
    pipe: std({ color: 0x4e3a2e, roughness: 0.5, metalness: 0.4 }),
    sash: std({ color: 0x1b1c1e, roughness: 0.55, metalness: 0.3 }), acunit: std({ color: 0xd9d6cc, roughness: 0.6 }),
    vent: std({ map: ventTex(), roughness: 0.8 }), frieze: std({ map: carvedTex('HORTICULTURE', { px: 70, sp: 16 }), roughness: 0.85 }),
    door: std({ color: 0x2f2620, roughness: 0.6 }), membrane: std({ color: 0xd8d8d2, roughness: 0.9 }),
    stone: std({ color: 0xdcd3bd, roughness: 0.85 }),
    pave: std({ map: setTex(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    hpanel: std({ map: herringTex({ base: [128, 58, 44] }), roughness: 0.9 }), plaque: std({ map: carvedTex('JANICK GARDEN', { px: 60, sp: 8 }), roughness: 0.8 }),
    timber: std({ color: 0xb39a7c, roughness: 0.85 }), ...flowerMats(),
    bush: foliageMat({ base: [70, 102, 46], seed: 31 }),
  }, { FAR: 250 }); domeShrubs(K, 'bush', 'leaf');
  const { B, F } = K;

  // ---------------------------------------------------------------- roof first (soffit height = wall top)
  const hr = hipRoof(K, RING, { wall: WALL, slope: SLOPE, ov: 0.85, inset: 7.4, fh: 0.36, rsu: 0.2, top: 'membrane' });
  const TOP = hr.ys + 0.02;
  hipCaps(K, RING, hr, B.cap, { r: 0.1 });
  gutters(K, RING, hr, B.copper, { h: 0.2, d: 0.16 });

  // ---------------------------------------------------------------- façades
  const faces = K.ringFaces(RING, 0.5);
  const mid = (f) => f.P(f.L / 2, 0, 0);
  const isN = (f) => f.n[1] < -0.95, isS = (f) => f.n[1] > 0.95, isW = (f) => f.n[0] < -0.95, isE = (f) => f.n[0] > 0.95;
  const reg = (L, n, m) => Array.from({ length: n }, (_, i) => ({ c: n === 1 ? L / 2 : m + (i * (L - 2 * m)) / (n - 1), w: 1.3 }));
  const col = (c, w = 1.3, o = {}) => ({ c, w, ...o });
  let doorFace = null;
  for (const f of faces) {
    const L = f.L, m = mid(f); let cols = [], door = null, kind = 'plain';
    if (L < 4) cols = [];
    else if (isN(f) && m[0] > -41.1 && m[0] < -19.2) { // centre section of the Mall front
      kind = 'front'; const c = L / 2; door = c; doorFace = f;
      cols = [col(c - 9.6), col(c - 7.1, 2.6, { pair: true }), col(c - 4.65), col(c - 1.45, 1.0, { up: true }), col(c, 1.15, { up: true }), col(c + 1.45, 1.0, { up: true }), col(c + 4.65), col(c + 7.1, 2.6, { pair: true }), col(c + 9.6)];
    } else if (isN(f)) { kind = 'pav'; cols = [col(2.5), col(5.5), col(L / 2, 2.6, { pair: true }), col(L - 5.5), col(L - 2.5)]; }
    else if (isW(f) && L > 30) cols = reg(L, 12, 2.2);
    else if (isE(f) && L > 25) cols = reg(L, 8, 2.4);
    else if (isS(f) && m[2] > 639) cols = [col(3.4), col(L / 2, 2.6, { pair: true }), col(L - 3.4)];
    else if (isS(f) && m[2] > 628) cols = [col(6.4, 2.6, { pair: true }), col(10.2), col(13.3), col(16.1)];
    else if (isS(f) && L > 20) { cols = reg(L, 7, 2.4).map((q, i) => (i === 3 ? { ...q, up: true } : q)); door = L / 2; kind = 'back'; }
    else if (isE(f) && L > 20) cols = reg(L, 7, 2.2);
    else if (isW(f) && L > 8) cols = reg(L, 3, 2.0);
    // wall with holes
    const holes = [], R = K.R;
    for (const q of cols) for (const [fl, [y0, y1]] of FLOORS.entries()) {
      if (fl === 0 && q.up) continue; // the door surround fills the ground floor in the middle
      holes.push([q.c - q.w / 2, y0, q.c + q.w / 2, y1, q, fl]);
    }
    if (door !== null && kind === 'front') holes.push([door - 0.95, 0.05, door + 0.95, 3.05, 'door']);
    if (door !== null && kind === 'back') holes.push([door - 0.9, 0.05, door + 0.9, 2.75, 'bdoor']);
    K.wall(B.brick, f, 0, -0.5, L, TOP, holes.map((h) => h.slice(0, 4)), SU, SV);
    K.quad(F.farW, f, 0, -0.5, L, TOP, 0, 1 / 3.3, 1 / 3.75);
    for (const [s0, y0, s1, y1, q, fl] of holes) {
      if (q === 'door' || q === 'bdoor') continue;
      sash(K, f, s0, y0, s1, y1, { pair: q.pair, sill: fl > 0, ac: fl > 0 && R() < 0.22, blinds: 0.5, tint: [0.34, 0.40, 0.41] });
    }
    for (const q of cols) { const a = q.c - Math.min(0.45, q.w * 0.35), b = q.c + Math.min(0.45, q.w * 0.35); B.vent.q(f.P(a, Y.v0, 0.008), f.P(b, Y.v0, 0.008), f.P(b, Y.v1, 0.008), f.P(a, Y.v1, 0.008), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    // limestone base and bands, broken by the entrance
    const gap = kind === 'front' ? [door - 2.25, door + 2.25] : null, gap2 = kind === 'front' ? [door - 3.6, door + 3.6] : null;
    const runs = (g) => (g ? [[0, g[0]], [g[1], L]] : [[0, L]]);
    for (const [a, b] of runs(gap)) { K.blk(B.stone, f, a - 0.06, -0.5, b + 0.06, Y.base - 0.08, 0, 0.07); K.blk(B.stone, f, a - 0.06, Y.base - 0.08, b + 0.06, Y.base, 0, 0.1); }
    if (kind === 'back') { /* back door: plain stone surround and a small copper hood */
      K.blk(B.stone, f, door - 1.15, 0, door - 0.9, 2.95, 0, 0.1); K.blk(B.stone, f, door + 0.9, 0, door + 1.15, 2.95, 0, 0.1); K.blk(B.stone, f, door - 1.15, 2.75, door + 1.15, 3.0, 0, 0.12);
      K.win(f, door - 0.9, 0.05, door + 0.9, 2.75, { dep: 0.18, reveal: B.stone, frame: B.sash, fw: 0.07, cols: 2, rows: [2.2], tint: [0.1, 0.11, 0.12], blinds: 0 });
      K.blk(B.copper, f, door - 1.4, 3.05, door + 1.4, 3.15, 0, 1.1); sconce(K, f, door - 1.5, 2.3);
    }
    if (L > 4) for (const [a, b] of runs(gap2)) K.blk(B.stone, f, a - 0.04, Y.sc0, b + 0.04, Y.sc1, 0, 0.06);
    K.blk(B.stone, f, -0.03, Y.b0, L + 0.03, Y.b1, 0, 0.05);
    // pavilion corner pilasters (brick strips proud of the wall), downpipes
    if (kind === 'pav' || (isW(f) && L > 30) || (isE(f) && L > 25)) {
      const ends = kind === 'pav' ? [0, L] : (isW(f) ? [f.at(-61.56, 598.99) < 1 ? 0 : L] : [f.at(1.43, 600.79) < 1 ? 0 : L]);
      for (const e of ends) { const a = e === 0 ? 0 : L - 0.95; K.blk(B.brick, f, a, Y.base, a + 0.95, Y.b0, 0, 0.09, SU, SV); }
    }
    const pipes = kind === 'front' ? [[0.3, 'copper'], [L - 0.3, 'copper'], [door - 2.9, 'pipe'], [door + 2.9, 'pipe']] : kind === 'pav' ? [] : L > 15 ? [[0.35, 'copper'], [L - 0.35, 'copper']] : [];
    for (const [s, m2] of pipes) { const p = f.P(s, 0, 0.13); K.cyl(B[m2], p[0], p[2], 0.06, 0.3, TOP + 0.1, 6); K.cyl(B[m2], p[0], p[2], 0.085, 0, 0.32, 6); const q2 = f.P(s, 0, 0.13); K.cyl(B[m2], q2[0], q2[2], 0.075, Y.sc0 - 0.06, Y.sc0 + 0.06, 6); }
  }

  // ---------------------------------------------------------------- the main entrance (hort-north-front)
  {
    const f = doorFace, c = f.L / 2, hw = 0.95, yh = 3.05;
    K.win(f, c - hw, 0.05, c + hw, yh, { dep: 0.5, reveal: B.stone, frame: B.door, fw: 0.1, cols: 2, rows: [2.35], tint: [0.1, 0.11, 0.12], blinds: 0 });
    for (const sd of [-1, 1]) { // leaves: dark timber with tall glazed upper panels
      const a = c + sd * (hw - 0.08), b = c + sd * 0.05, lo = Math.min(a, b), hi = Math.max(a, b), o = -0.44;
      K.quad(B.door, f, lo, 0.05, hi, 0.95, o); K.quad(B.door, f, lo, 2.1, hi, 2.35, o);
      K.quad(B.door, f, lo, 0.95, lo + 0.16, 2.1, o); K.quad(B.door, f, hi - 0.16, 0.95, hi, 2.1, o);
      K.blk(B.steel, f, c + sd * 0.16 - 0.015, 1.0, c + sd * 0.16 + 0.015, 1.25, o, o + 0.05);
    }
    // surround: wide limestone jambs with sunk panels, lintel, frieze, moulded cornice
    for (const sd of [-1, 1]) { const a = sd < 0 ? c - 2.25 : c + hw, b = sd < 0 ? c - hw : c + 2.25; K.blk(B.stone, f, a, 0, b, 3.4, 0, 0.16); const ia = a + 0.3, ib = b - 0.3; K.blk(B.stone, f, ia, 0.5, ib, 3.0, 0.16, 0.19); }
    K.blk(B.stone, f, c - hw - 0.12, 0, c - hw, yh + 0.12, 0, 0.24); K.blk(B.stone, f, c + hw, 0, c + hw + 0.12, yh + 0.12, 0, 0.24); K.blk(B.stone, f, c - hw - 0.12, yh, c + hw + 0.12, yh + 0.14, 0, 0.24); // architrave
    K.blk(B.stone, f, c - 2.25, 3.4, c + 2.25, 4.22, 0, 0.16);
    B.frieze.q(f.P(c - 1.9, 3.52, 0.161), f.P(c + 1.9, 3.52, 0.161), f.P(c + 1.9, 4.08, 0.161), f.P(c - 1.9, 4.08, 0.161), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    K.blk(B.stone, f, c - 2.38, 4.22, c + 2.38, 4.34, 0, 0.26); K.blk(B.stone, f, c - 2.45, 4.34, c + 2.45, 4.5, 0, 0.62); // cornice = balcony slab
    railing(K, [f.P(c - 2.38, 4.5, 0.08), f.P(c - 2.38, 4.5, 0.55), f.P(c + 2.38, 4.5, 0.55), f.P(c + 2.38, 4.5, 0.08)], { h: 0.72, gap: 0.12, r: 0.02 });
    sconce(K, f, c - 1.45, 2.55, { o: 0.16 }); sconce(K, f, c + 1.45, 2.55, { o: 0.16 });
  }

  // ---------------------------------------------------------------- chimney on the east block (LiDAR 16.4 m at (-14.4, 627.7); hort-east-wing-garden)
  chimney(K, -14.4, 628.15, 0.032, 10.5, 17.2, { wd: 1.7, dp: 1.1 }); K.obox(F.farW, -14.4, 628.15, 0.032, 0.8, 0.5, 11, 17.2);

  // ---------------------------------------------------------------- site (south of z 598 only: the Ag Mall strip is ag-mall.js)
  const pave = (ring, y = 0.04) => K.fillPoly(B.pave, ring, y, 0.5);
  pave([[-63.6, 598.0], [2.6, 598.0], [2.6, 601.6], [-63.6, 601.6]]); // foundation walk along the front (the entrance circle continues north in ag-mall.js)
  const CY = [[-44.4, 616.4], [-17.2, 617.2], [-17.0, 629.0], [-6.0, 629.4], [-6.0, 633.0], [-17.0, 633.0], [-17.0, 646.5], [-44.6, 646.5], [-44.9, 640.5]]; // courtyard
  K.fillPoly(B.conc, CY, 0.035, 0.3);
  // round planter in the courtyard (ortho circle at (-29.5, 633.8)): limestone curb, mulch, ferns and a small tree
  { const cx = -29.5, cz = 633.8, r = 2.7, n = 24, ring = Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * 6.283) * r, cz + Math.sin((i / n) * 6.283) * r]);
    K.prism(B.stone, ring, 0, 0.45, 0.5, 0.5, { top: false });
    for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], ia = K.offsetRing(ring, 0.3)[i], ib = K.offsetRing(ring, 0.3)[(i + 1) % n]; B.stone.q([a[0], 0.45, a[1]], [b[0], 0.45, b[1]], [ib[0], 0.45, ib[1]], [ia[0], 0.45, ia[1]], 1, 1); }
    K.fillPoly(B.mulch, K.offsetRing(ring, 0.3), 0.38, 0.5);
    ferns(B.fern, Array.from({ length: 9 }, (_, i) => [cx + Math.cos(i * 0.7) * 1.6, cz + Math.sin(i * 0.7) * 1.6]), { r: 0.55, h: 0.5, n: 7, w: 0.35, y: 0.38 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.3; K.bench(cx + Math.cos(a) * 4.6, cz + Math.sin(a) * 4.6, a + Math.PI / 2 + Math.PI, 1.8); }
  }
  // beds along the courtyard faces, foundation shrubs
  for (const [x0, z0, x1, z1] of [[-44.2, 619, -42.6, 645], [-41, 617.2, -33.5, 618.6], [-27, 617.4, -20.5, 618.8], [-18.6, 619.2, -17.2, 628]]) {
    K.fillPoly(B.mulch, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.05, 0.5);
    const pts = []; const lx = x1 - x0 > z1 - z0; for (let t = 0.8; t < (lx ? x1 - x0 : z1 - z0) - 0.4; t += 1.7) pts.push(lx ? [x0 + t, (z0 + z1) / 2] : [(x0 + x1) / 2, z0 + t]); K.shrubs(pts, 0.5, 0.75);
  }
  for (const [x, z] of [[-40, 645], [-21, 645], [-21, 620.5], [-41.5, 620.5]]) K.lamp(x, z, 4.0);
  // east of the building: the walk from the Mall (way/942297393), the east Hort Drive sidewalk on the west (way/942297394, 942297396)
  const WALKS = [[[3.5, 598.0], [4.1, 600.2], [4.6, 603.5], [4.3, 615.5], [4.6, 617.2]], [[-72.3, 598.0], [-72.9, 606.8], [-73.3, 619.1], [-73.7, 630.0], [-73.8, 634.3], [-74.0, 643.6]], [[-64.5, 598.0], [-64.6, 599.5], [-64.8, 609.5], [-68.1, 612.9], [-73.1, 613.2]]];
  for (const w of WALKS) K.ribbon(B.conc, w, 2.0, 0.05, 0.3);
  // the north part of the Jules Janick Horticulture Garden (OSM park way/547145358 north of z 646; the rest is hort-greenhouse.js):
  // brick gate piers on the walk from the Mall (hort-garden-gate), grey paver walks, annual beds, a lattice screen, benches
  const GARDEN = [[16.5, 617.0], [0.9, 616.7], [0.5, 629.4], [-6.0, 629.6], [-6.0, 633.2], [-17.0, 633.2], [-17.0, 646.0], [16.4, 646.0]];
  const GP = [[[[8.8, 615.6], [9.0, 632.2], [8.7, 635.5], [8.1, 638.0], [7.7, 639.9], [6.2, 643.3], [5.5, 644.8], [4.6, 646.3]], 2.4], [[[-17.0, 636.6], [-12.1, 636.7], [-9.2, 637.6], [-6.5, 639.0], [-5.2, 640.1], [-4.2, 641.1], [-2.4, 643.6], [-1.6, 646.3]], 2.0], [[[4.6, 617.2], [8.8, 618.0]], 1.8], [[[-6.0, 631.3], [-2.0, 631.6], [2.5, 633.0], [8.9, 633.2]], 1.8]];
  for (const [pts, w] of GP) K.ribbon(B.pave, pts, w, 0.06, 0.5);
  K.fillPoly(B.pave, [[6.2, 614.6], [11.4, 614.6], [11.4, 618.6], [6.2, 618.6]], 0.065, 0.5); // apron at the gate
  for (const x of [6.55, 11.05]) gatePier(K, x, 617.7, 0, { plaque: true });
  const benches = [[3.4, 635.6, Math.PI * 0.5], [12.2, 627, -Math.PI * 0.5], [-8.2, 640.8, Math.PI * 0.82]];
  for (const [x, z, a] of benches) K.bench(x, z, a, 1.8);
  const SCR = [[2.2, 639.8], [2.2, 645.4]], SCR2 = [[11.6, 641.2], [15.6, 641.2]];
  lattice(K, ...SCR); lattice(K, ...SCR2);
  flowerBeds(K, GARDEN, [...GP, ...WALKS.map((w) => [w, 2.0])], { out: [pathPoly(SCR, 0.8), pathPoly(SCR2, 0.8), ...benches.map(([x, z]) => [[x - 1.3, z - 1.3], [x + 1.3, z - 1.3], [x + 1.3, z + 1.3], [x - 1.3, z + 1.3]]), [[5.4, 613], [12.4, 613], [12.4, 619.2], [5.4, 619.2]]], seed: 7, shrubP: 0.3 });
  for (let i = 0; i < 5; i++) K.rack(-46.5 - i * 0.9, 645.5, Math.PI / 2);
  const trees = NOTREES ? [] : [[-21.0, 628.5, 'maple', 1.1], [-39.5, 625.5, 'pear', 1.0], [-38.5, 641.5, 'linden', 0.9], [-23.0, 641.0, 'pear', 0.9], [10.5, 621.5, 'oak', 1.0], [11.5, 636.5, 'maple', 0.95]];

  const h = K.finish({ solids: [OSM], centre: [-31, 620], trees, stats: {} });
  const vx = -31, vz = 571, tx = -31, tz = 606;
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, replaces: ['way/117396620'], clear: [CY, [[-63.6, 598.0], [2.6, 598.0], [2.6, 601.6], [-63.6, 601.6]], GARDEN, ...WALKS.map((w) => pathPoly(w, 2.2))] }, { auto: true });
}
