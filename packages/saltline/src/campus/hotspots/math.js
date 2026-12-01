// Mathematical Sciences Building (MATH, OSM way/117147177), generated in code at its true position (centre ~(-146, 119)).
// build(G, zone) -> { id: 'math', group, solids, stats }.
// Facts used: OSM footprint (embedded, incl. the saw-tooth east/west faces), Google 3D-tiles heights (parapet 37.3 m, ground-floor overhang 4.6 m,
//   north wing ~6 m, south annex 7.3 m, west blocks ~4 m), Apple Maps flyover views (window rhythm, top band, roof frame), tour photo tour-MATH-1.jpg.
// Form: 10-storey dark red-brown brick slab on a recessed glazed ground floor (round concrete columns, concrete soffit and fascia that follows the
//   saw-tooth plan); east and west faces have five projecting bays separated by V-notches, each bay carrying a continuous double window strip
//   (glass + dark spandrels); end bays with one column of punched windows; north/south faces with a central double strip and punched windows
//   near the corners; precast concrete top band; roof with a perimeter guard frame, walkway strips and a central mechanical penthouse/screen.
// LOD: near (< FAR m) full detail; far = textured prisms (one canvas atlas), < 1k tris.
import { Group } from 'three';
import { Kit, pbr, flat, glassMat, edges, offsetRing, lodRoot, cv, ctex, hasDOM } from './lib/g3-southwest-kit.js';

const ID = 'math', C = [-146, 119], FAR = 250;
// full OSM outer ring (solid)
const FP = [[-152.7, 101.7], [-155.3, 101.7], [-155.3, 102.7], [-160.7, 102.7], [-160.7, 106.0], [-155.5, 106.0], [-155.5, 107.5], [-156.7, 108.4], [-156.7, 112.3], [-155.6, 113.1], [-155.6, 113.8], [-156.7, 114.4], [-156.7, 118.5], [-155.6, 119.1], [-155.6, 119.9], [-156.7, 120.5], [-156.7, 121.7], [-156.8, 124.6], [-155.6, 125.2], [-155.6, 126.0], [-156.8, 126.6], [-156.8, 130.6], [-155.7, 131.2], [-155.7, 132.1], [-156.8, 132.8], [-156.8, 136.4], [-167.8, 136.3], [-167.8, 139.6], [-164.9, 139.6], [-165.0, 143.1], [-157.2, 143.4], [-157.2, 142.2], [-155.6, 142.2], [-155.6, 143.0], [-152.0, 143.0], [-152.0, 148.9], [-136.8, 149.0], [-136.8, 144.5], [-135.3, 144.5], [-135.3, 143.0], [-132.1, 143.1], [-132.1, 137.6], [-130.7, 136.8], [-130.7, 132.9], [-132.1, 132.1], [-132.1, 131.4], [-130.7, 130.8], [-130.7, 126.8], [-132.0, 126.0], [-132.0, 125.4], [-130.7, 124.5], [-130.6, 122.0], [-130.6, 120.7], [-132.0, 120.0], [-132.0, 119.2], [-130.6, 118.3], [-130.6, 114.6], [-131.9, 113.9], [-131.9, 113.2], [-130.6, 112.4], [-130.5, 108.4], [-131.9, 107.7], [-131.9, 102.1], [-134.8, 102.1], [-134.7, 98.7], [-134.7, 96.5], [-135.8, 96.5], [-135.0, 94.4], [-138.3, 83.2], [-138.7, 82.0], [-139.0, 80.8], [-147.9, 80.8], [-151.9, 94.3], [-151.3, 96.5], [-152.6, 96.5], [-152.7, 98.8]];
// tower ring (north face z 102.1, south face z 143.0), saw-tooth east/west faces from OSM; walls are tagged by kind for the facade rules
const TOWER = [
  [-131.9, 102.1, 'end'], [-131.9, 107.7, 'step'], [-130.55, 108.4, 'bay'], [-130.6, 112.4, 'notch'], [-131.9, 113.2, 'notch'], [-131.9, 113.9, 'notch'], [-130.6, 114.6, 'bay'], [-130.6, 118.3, 'notch'], [-132.0, 119.2, 'notch'], [-132.0, 120.0, 'notch'],
  [-130.6, 120.7, 'bay'], [-130.6, 124.5, 'notch'], [-132.0, 125.4, 'notch'], [-132.0, 126.0, 'notch'], [-130.7, 126.8, 'bay'], [-130.7, 130.8, 'notch'], [-132.1, 131.4, 'notch'], [-132.1, 132.1, 'notch'], [-130.7, 132.9, 'bay'], [-130.7, 136.8, 'step'],
  [-132.1, 137.6, 'end'], [-132.1, 143.0, 'face'],
  [-155.6, 143.0, 'end'], [-155.6, 137.2, 'step'], [-156.8, 136.4, 'bay'], [-156.8, 132.8, 'notch'], [-155.7, 132.1, 'notch'], [-155.7, 131.2, 'notch'], [-156.8, 130.6, 'bay'], [-156.8, 126.6, 'notch'], [-155.6, 126.0, 'notch'], [-155.6, 125.2, 'notch'],
  [-156.8, 124.6, 'bay'], [-156.7, 120.5, 'notch'], [-155.6, 119.9, 'notch'], [-155.6, 119.1, 'notch'], [-156.7, 118.5, 'bay'], [-156.7, 114.4, 'notch'], [-155.6, 113.8, 'notch'], [-155.6, 113.1, 'notch'], [-156.7, 112.3, 'bay'], [-156.7, 108.4, 'step'],
  [-155.5, 107.5, 'end'], [-155.5, 102.1, 'face'],
];
const TR = TOWER.map((p) => [p[0], p[1]]);
const Y_SOFFIT = 4.0, Y_BRICK = 4.65, Y_TOPB = 33.8, Y_PAR = 37.3, Y_ROOF = 35.9, NF = 9, FH = (Y_TOPB - Y_BRICK) / NF;
const NWING = [[-147.9, 80.8], [-139.0, 80.8], [-138.3, 83.2], [-135.0, 94.4], [-135.8, 96.5], [-151.3, 96.5], [-151.9, 94.3]];
const CONN = [[-152.7, 96.5], [-134.7, 96.5], [-134.7, 102.1], [-152.7, 102.1]];
const ANNEX = [[-152.0, 143.0], [-136.8, 143.0], [-136.8, 149.0], [-152.0, 149.0]];
const WEST_A = [[-160.7, 102.7], [-155.4, 102.7], [-155.4, 106.0], [-160.7, 106.0]];
const WEST_B = [[-167.8, 136.3], [-156.0, 136.3], [-156.0, 143.4], [-165.0, 143.1], [-164.9, 139.6], [-167.8, 139.6]];

function mats() {
  const brick = pbr('hifi/math/brick-dark', { color: 0xd8b0a0, ns: 0.9 });
  const conc = pbr('hifi/math/concrete', { color: 0xe4e0d8, ns: 0.5 });
  return {
    brick, conc,
    concDark: pbr('hifi/math/concrete', { color: 0xb5b2ac, ns: 0.5 }),
    glass: glassMat({ color: 0x33414d }), gglass: glassMat({ color: 0x24303a, roughness: 0.08 }),
    spandrel: flat(0x3a3f45, { roughness: 0.55, metalness: 0.3 }), frame: flat(0xb9bcbc, { roughness: 0.5, metalness: 0.4 }), dframe: flat(0x3b3d40, { roughness: 0.5, metalness: 0.4 }),
    roof: flat(0x3d3f43, { roughness: 0.95 }), walk: flat(0x9a9c9e, { roughness: 0.9 }), metal: flat(0xc8cbcd, { roughness: 0.45, metalness: 0.5 }),
    shingle: flat(0x4a4c50, { roughness: 0.9 }), white: flat(0xdedbd3, { roughness: 0.8 }), door: flat(0x4b4f55, { roughness: 0.5, metalness: 0.4 }),
    far: hasDOM ? new (brick.constructor)({ map: farAtlas(), roughness: 0.9 }) : flat(0x8a5546),
  };
}

// far atlas: left half = long (east/west) face 41 m x 37.3 m, right half = short (north/south) face 23.5 m x 37.3 m
function farAtlas() {
  const W = 512, H = 256, c = cv(W, H), g = c.getContext('2d');
  const face = (x0, w, Lm, cols) => {
    const sx = w / Lm, sy = H / Y_PAR, Y = (y) => H - y * sy;
    g.fillStyle = '#8b5442'; g.fillRect(x0, 0, w, H);
    g.fillStyle = '#2c3138'; g.fillRect(x0, Y(Y_SOFFIT), w, Y_SOFFIT * sy); // recessed ground floor
    g.fillStyle = '#d4d1ca'; g.fillRect(x0, Y(Y_BRICK), w, (Y_BRICK - Y_SOFFIT) * sy); g.fillRect(x0, Y(Y_PAR), w, (Y_PAR - Y_TOPB) * sy);
    for (const [u, cw, kind] of cols) for (let f = 0; f < NF; f++) {
      const y = Y_BRICK + f * FH;
      if (kind === 'strip') { g.fillStyle = '#3a3f45'; g.fillRect(x0 + (u - cw / 2) * sx, Y(y + FH), cw * sx, FH * sy); g.fillStyle = '#5d6b77'; g.fillRect(x0 + (u - cw / 2) * sx, Y(y + 2.4), cw * sx, 1.5 * sy); }
      else { g.fillStyle = '#56636e'; g.fillRect(x0 + (u - cw / 2) * sx, Y(y + 2.2), cw * sx, 1.25 * sy); }
    }
  };
  const lc = [[3.0, 0.85, 'p'], [38.0, 0.85, 'p']]; for (const z of [110.4, 116.45, 122.6, 128.8, 134.85]) { lc.push([z - 102.1 - 0.68, 0.75, 'strip'], [z - 102.1 + 0.68, 0.75, 'strip']); }
  face(0, 320, 41, lc);
  face(320, 192, 23.5, [[1.6, 0.85, 'p'], [21.8, 0.85, 'p'], [11.15, 0.7, 'strip'], [12.35, 0.7, 'strip']]);
  return ctex(c);
}

function nearKit(M) {
  const K = new Kit(M), SB = 1 / 1.74, SVB = 1 / 0.87; // brick texture tile = 1.74 m x 0.87 m
  // ---------------- tower facades ----------------
  const E = edges(TR);
  E.forEach((e, idx) => {
    const kind = TOWER[e.i][2], ops = [];
    const isNS = Math.abs(e.n[1]) > 0.9 && (kind === 'face');
    const strip = (uc) => { // double window strip centred at uc: two 0.75 m columns, 0.6 m brick pier between
      for (const s of [-1, 1]) {
        const u0 = uc + s * 0.3 - (s < 0 ? 0.75 : 0), u1 = u0 + 0.75, ov = [];
        for (let f = 0; f < NF; f++) { const y = Y_BRICK + f * FH; ov.push({ mat: 'spandrel', v0: y, v1: y + 0.95 }, { mat: 'spandrel', v0: y + 2.45, v1: y + FH }); ov.push({ mat: 'frame', v0: y + 0.95, v1: y + 1.0, d: 0.02 }, { mat: 'frame', v0: y + 2.4, v1: y + 2.45, d: 0.02 }); }
        ops.push({ u0, u1, v0: Y_BRICK + 0.25, v1: Y_TOPB, depth: 0.22, glass: 'glass', frame: 'frame', fw: 0.05, mull: [0.5], overlay: ov, recessMat: 'conc' });
      }
    };
    const punched = (uc) => { for (let f = 0; f < NF; f++) { const y = Y_BRICK + f * FH; ops.push({ u0: uc - 0.43, u1: uc + 0.43, v0: y + 0.95, v1: y + 2.25, depth: 0.18, glass: 'glass', frame: 'frame', fw: 0.05, tran: [0.35], sill: { mat: 'conc', h: 0.1, out: 0.05, ext: 0.05 } }); } };
    if (kind === 'bay') strip(e.L / 2);
    else if (kind === 'end') punched(e.L - 2.8 > 1 ? (e.i === 0 || e.i === 42 ? e.L - 2.6 : 2.6) : e.L / 2);
    else if (kind === 'face') { punched(1.6); punched(e.L - 1.6); strip(e.L / 2); }
    K.wall(e.a, e.b, { y0: Y_BRICK, y1: Y_TOPB, ops, mat: 'brick', su: SB, sv: SVB, normal: e.n });
    void idx; void isNS;
  });
  // fascia (concrete, follows the saw-tooth) and soffit over the recessed ground floor
  K.band('conc', TR, Y_SOFFIT, Y_BRICK, 0.08, { s: 0.5 });
  K.cap('conc', TR, Y_SOFFIT, 0.5);
  // ground floor: recessed glass enclosure 2 m inside, mullions every ~1.6 m, doors on the east
  const GF = [[-153.6, 104.2], [-133.9, 104.2], [-133.9, 141.0], [-153.6, 141.0]];
  for (const e of edges(GF)) {
    const n = Math.max(1, Math.round(e.L / 1.6)), w = e.L / n, ops = [];
    for (let k = 0; k < n; k++) ops.push({ u0: k * w + 0.06, u1: (k + 1) * w - 0.06, v0: 0.15, v1: Y_SOFFIT - 0.35, depth: 0.08, glass: 'gglass', frame: 'dframe', fw: 0.05, tran: [0.72] });
    K.wall(e.a, e.b, { y0: 0, y1: Y_SOFFIT, ops, mat: 'dframe', su: 1, sv: 1, normal: e.n });
  }
  // columns under the tower edge: at every bay centre and the corners (inset 0.7 m)
  const cols = [[-132.7, 103.0], [-132.8, 142.2], [-154.8, 103.0], [-154.8, 142.2]];
  for (const z of [110.4, 116.45, 122.6, 128.8, 134.85]) { cols.push([-131.6, z], [-155.7, z]); }
  for (const x of [-148.2, -139.5]) cols.push([x, 142.3], [x, 102.9]);
  for (const [x, z] of cols) K.cyl('conc', x, z, 0.36, 0, Y_SOFFIT, 14, { caps: false });
  // ---------------- top band + roof ----------------
  K.band('conc', TR, Y_TOPB, Y_TOPB + 0.32, 0.16, { s: 0.5 });
  const TRo = offsetRing(TR, 0.04);
  { // precast panel parapet with vertical joints
    K.ringWalls('conc', TRo, Y_TOPB + 0.32, Y_PAR, 0.5);
    const inner = offsetRing(TR, -0.35); K.ringWalls('concDark', inner, Y_ROOF, Y_PAR, 0.5);
    K.band('concDark', TRo, Y_PAR, Y_PAR + 0.12, 0.06, { s: 0.5 });
    for (const e of edges(TRo)) { const n = Math.max(1, Math.round(e.L / 3.0)); for (let k = 1; k < n; k++) { const t = k / n, x = e.a[0] + (e.b[0] - e.a[0]) * t, z = e.a[1] + (e.b[1] - e.a[1]) * t; K.obox('concDark', [x - e.n[1] * 0.02, z + e.n[0] * 0.02], [x + e.n[1] * 0.02, z - e.n[0] * 0.02], 0.02, Y_TOPB + 0.32, Y_PAR, { off: 0 }); } }
    K.cap('roof', inner, Y_ROOF, 0.5);
    // top of parapet (between outer and inner)
    const B = K.b('concDark'); for (let k = 0; k < TRo.length; k++) { const j = (k + 1) % TRo.length; B.q([TRo[k][0], Y_PAR, TRo[k][1]], [TRo[j][0], Y_PAR, TRo[j][1]], [inner[j][0], Y_PAR, inner[j][1]], [inner[k][0], Y_PAR, inner[k][1]]); }
  }
  // perimeter guard frame (posts + two rails), 1.1 m above the parapet, set 0.6 m in
  const G1 = offsetRing([[-131.9, 102.1], [-131.9, 143.0], [-155.5, 143.0], [-155.5, 102.1]], -0.9);
  for (const e of edges(G1)) {
    const n = Math.max(1, Math.round(e.L / 3.4));
    for (let k = 0; k <= n; k++) { const t = k / n, x = e.a[0] + (e.b[0] - e.a[0]) * t, z = e.a[1] + (e.b[1] - e.a[1]) * t; K.box('metal', x - 0.05, Y_ROOF, z - 0.05, x + 0.05, Y_PAR + 1.15, z + 0.05); }
    for (const y of [Y_PAR + 0.55, Y_PAR + 1.1]) K.obox('metal', e.a, e.b, 0.06, y, y + 0.06);
  }
  // walkway strips E-W and the central mechanical penthouse (brick lower box, open light-grey frame above, AC units)
  for (const z of [110.0, 122.5, 135.0]) K.box('walk', -155.0, Y_ROOF, z - 0.6, -132.4, Y_ROOF + 0.15, z + 0.6);
  K.box('walk', -155.0, Y_ROOF, 102.6, -154.2, Y_ROOF + 0.15, 142.5); K.box('walk', -133.2, Y_ROOF, 102.6, -132.4, Y_ROOF + 0.15, 142.5);
  const PH = [-146.5, 105.9, -141.5, 135.3];
  K.box('brick', PH[0], Y_ROOF, PH[1], PH[2], Y_ROOF + 2.4, PH[3], { s: 1 / 1.74 });
  K.box('metal', PH[0] - 0.1, Y_ROOF + 2.4, PH[1] - 0.1, PH[2] + 0.1, Y_ROOF + 2.6, PH[3] + 0.1);
  const PT = 40.8;
  for (let z = PH[1]; z <= PH[3] + 0.01; z += (PH[3] - PH[1]) / 8) for (const x of [PH[0], PH[2]]) K.box('metal', x - 0.08, Y_ROOF + 2.6, z - 0.08, x + 0.08, PT, z + 0.08);
  for (const x of [PH[0], PH[2]]) K.box('metal', x - 0.1, PT - 0.25, PH[1], x + 0.1, PT, PH[3]);
  for (let z = PH[1]; z <= PH[3] + 0.01; z += (PH[3] - PH[1]) / 4) K.box('metal', PH[0], PT - 0.25, z - 0.1, PH[2], PT, z + 0.1);
  for (const z of [109, 113, 117, 121, 126, 130]) { K.box('white', -145.6, Y_ROOF + 2.6, z, -142.4, Y_ROOF + 4.0, z + 2.2); K.cyl('dframe', -144, z + 1.1, 0.7, Y_ROOF + 4.0, Y_ROOF + 4.1, 10); }
  // ---------------- north wing (brick, dark low hip roof) ----------------
  for (const e of edges(NWING)) {
    const ops = []; const n = Math.floor((e.L - 1.5) / 3.2);
    if (e.L > 6) for (let k = 0; k < n; k++) { const uc = (e.L - (n - 1) * 3.2) / 2 + k * 3.2; ops.push({ u0: uc - 0.6, u1: uc + 0.6, v0: 1.0, v1: 3.2, depth: 0.2, glass: 'glass', frame: 'dframe', fw: 0.05, mull: [0.5], sill: { mat: 'conc', h: 0.1 } }); }
    K.wall(e.a, e.b, { y0: 0, y1: 4.4, ops, mat: 'brick', su: SB, sv: SVB, normal: e.n });
  }
  K.band('conc', NWING, 4.25, 4.45, 0.05, { s: 0.5 });
  K.hipRing('shingle', NWING, 4.45, 3.4, 1.75, { oh: 0.45, fascia: 'conc', fh: 0.18, soffit: 'conc' });
  // connector (flat, brick, glazed entrance on the east)
  for (const e of edges(CONN)) { if (e.n[1] > 0.9 || e.n[1] < -0.9) continue; const ops = e.n[0] > 0 ? [{ u0: 1.0, u1: e.L - 1.0, v0: 0, v1: 3.2, depth: 0.3, glass: 'gglass', frame: 'dframe', mull: [0.25, 0.5, 0.75], tran: [0.75] }] : []; K.wall(e.a, e.b, { y0: 0, y1: 4.8, ops, mat: 'brick', su: SB, sv: SVB, normal: e.n }); }
  K.cap('roof', CONN, 4.8, 0.5); K.band('conc', CONN, 4.6, 4.95, 0.06, { s: 0.5 });
  // south annex (light concrete, 7.3 m) and the low west blocks (4 m)
  for (const [R, h, mat] of [[ANNEX, 7.3, 'white'], [WEST_A, 4.0, 'white'], [WEST_B, 3.9, 'white']]) {
    for (const e of edges(R)) {
      const ops = [];
      if (R === ANNEX && e.n[1] > 0.9) { ops.push({ u0: 2, u1: 6.5, v0: 0, v1: 3.0, depth: 0.25, glass: 'gglass', frame: 'dframe', mull: [0.5] }); for (let u = 8; u < e.L - 1.5; u += 2.4) ops.push({ u0: u, u1: u + 1.4, v0: 4.2, v1: 6.0, depth: 0.15, glass: 'glass', frame: 'dframe' }); }
      if (R === WEST_B && e.n[0] < -0.9) ops.push({ u0: 0.6, u1: 3.0, v0: 0, v1: 3.0, depth: 0.2, glass: 'door', frame: 'dframe' });
      K.wall(e.a, e.b, { y0: 0, y1: h, ops, mat, su: 0.5, sv: 0.5, normal: e.n });
    }
    K.cap('roof', R, h, 0.5); K.band('concDark', R, h, h + 0.25, 0.05, { s: 0.5 });
  }
  return K;
}

function farKit(M) {
  const K = new Kit(M);
  // tower as a simplified box with the atlas: long faces u 0..0.625, short faces u 0.625..1
  const x0 = -156.2, x1 = -131.2, z0 = 102.1, z1 = 143.0, B = K.b('far');
  const q = (a, b, u0, u1) => B.q([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], Y_PAR, b[1]], [a[0], Y_PAR, a[1]], 1, 1, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
  q([x1, z1], [x1, z0], 0, 0.625); q([x0, z0], [x0, z1], 0, 0.625); q([x0, z1], [x1, z1], 0.625, 1); q([x1, z0], [x0, z0], 0.625, 1);
  K.cap('roof', [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], Y_PAR - 0.05);
  K.box('brick', -146.5, Y_PAR - 0.1, 105.9, -141.5, 40.6, 135.3, { skip: ['bottom'], s: 1 / 1.74 });
  K.prism('brick', NWING, 0, 4.4, { top: null }); K.hipRing('shingle', NWING, 4.4, 3.4, 1.75, { oh: 0.4 });
  K.prism('brick', CONN, 0, 4.8, { top: 'roof' });
  for (const [R, h] of [[ANNEX, 7.3], [WEST_A, 4.0], [WEST_B, 3.9]]) K.prism('white', R, 0, h, { top: 'roof' });
  return K;
}

export async function build(G = {}, zone) {
  void G; void zone;
  const M = mats();
  const nearK = nearKit(M), farK = farKit(M);
  const near = nearK.group('math-near'), far = farK.group('math-far');
  M.roof.name = 'tile';
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const stats = { tris: near.userData.tris, draws: near.userData.draws, trisFar: far.userData.tris, drawsFar: far.userData.draws };
  group.userData.stats = stats;
  return { id: ID, group, solids: [FP.map((p) => [p[0], p[1]])], stats, update() {} };
}
