// Mathematical Sciences Building (MATH, OSM way/117147177), generated in code at its true position (centre ~(-144, 122)).
// build(G, zone) -> { id: 'math', group, solids, stats }.
// Facts used (see docs/hifi/g3-southwest.md):
//  - OSM footprint (embedded). Its saw-tooth east/west edges are the GROUND-FLOOR CANOPY (fascia zig-zags under each window pair, seen in the
//    Apple flyover and photos); the brick tower above is a flat slab x -155.4..-132.2, z 102.1..143.0 (Google 3D-tiles heights: face edge
//    at the 33.5 m band, a 35.7 m attic screen ~1 m in, the 37.2 m roof over x -152.5..-135.5; N/S faces rise to 37.2 at the face).
//  - Photos (reference/hifi/math): 9 storeys of dark red-brown brick; five double window strips on each long face (each pair on a shallow
//    projecting fin, a light concrete block at the top and bottom of each strip), one column of punched windows near each end; the short faces
//    carry one central double strip and punched windows near both corners; light precast top band and panel attic; square concrete pilotis
//    under a 4.5 m concrete canopy, an open through-passage in the middle, limestone-clad enclosed lobbies at both ends; brick-paved plaza.
//  - Roof (Apple flyover): dark membrane, light steel beams across, open steel frame round the mechanical platform on the centre line.
// LOD: near (< FAR m) full detail; far = textured prisms with a canvas atlas (< 1k tris).
import { Group } from 'three';
import { Kit, pbr, flat, glassMat, edges, offsetRing, lodRoot, cv, ctex, hasDOM } from './lib/g3-southwest-kit.js';

const ID = 'math', C = [-144, 122], FAR = 250;
// full OSM outer ring
const FP = [[-152.7, 101.7], [-155.3, 101.7], [-155.3, 102.7], [-160.7, 102.7], [-160.7, 106.0], [-155.5, 106.0], [-155.5, 107.5], [-156.7, 108.4], [-156.7, 112.3], [-155.6, 113.1], [-155.6, 113.8], [-156.7, 114.4], [-156.7, 118.5], [-155.6, 119.1], [-155.6, 119.9], [-156.7, 120.5], [-156.7, 121.7], [-156.8, 124.6], [-155.6, 125.2], [-155.6, 126.0], [-156.8, 126.6], [-156.8, 130.6], [-155.7, 131.2], [-155.7, 132.1], [-156.8, 132.8], [-156.8, 136.4], [-167.8, 136.3], [-167.8, 139.6], [-164.9, 139.6], [-165.0, 143.1], [-157.2, 143.4], [-157.2, 142.2], [-155.6, 142.2], [-155.6, 143.0], [-152.0, 143.0], [-152.0, 148.9], [-136.8, 149.0], [-136.8, 144.5], [-135.3, 144.5], [-135.3, 143.0], [-132.1, 143.1], [-132.1, 137.6], [-130.7, 136.8], [-130.7, 132.9], [-132.1, 132.1], [-132.1, 131.4], [-130.7, 130.8], [-130.7, 126.8], [-132.0, 126.0], [-132.0, 125.4], [-130.7, 124.5], [-130.6, 122.0], [-130.6, 120.7], [-132.0, 120.0], [-132.0, 119.2], [-130.6, 118.3], [-130.6, 114.6], [-131.9, 113.9], [-131.9, 113.2], [-130.6, 112.4], [-130.5, 108.4], [-131.9, 107.7], [-131.9, 102.1], [-134.8, 102.1], [-134.7, 98.7], [-134.7, 96.5], [-135.8, 96.5], [-135.0, 94.4], [-138.3, 83.2], [-138.7, 82.0], [-139.0, 80.8], [-147.9, 80.8], [-151.9, 94.3], [-151.3, 96.5], [-152.6, 96.5], [-152.7, 98.8]];
// ground-floor canopy ring (OSM saw-tooth)
const CAN = [[-131.9, 102.1], [-131.9, 107.7], [-130.55, 108.4], [-130.6, 112.4], [-131.9, 113.2], [-131.9, 113.9], [-130.6, 114.6], [-130.6, 118.3], [-132.0, 119.2], [-132.0, 120.0], [-130.6, 120.7], [-130.6, 124.5], [-132.0, 125.4], [-132.0, 126.0], [-130.7, 126.8], [-130.7, 130.8], [-132.1, 131.4], [-132.1, 132.1], [-130.7, 132.9], [-130.7, 136.8], [-132.1, 137.6], [-132.1, 143.0],
  [-155.6, 143.0], [-155.6, 137.2], [-156.8, 136.4], [-156.8, 132.8], [-155.7, 132.1], [-155.7, 131.2], [-156.8, 130.6], [-156.8, 126.6], [-155.6, 126.0], [-155.6, 125.2], [-156.8, 124.6], [-156.7, 120.5], [-155.6, 119.9], [-155.6, 119.1], [-156.7, 118.5], [-156.7, 114.4], [-155.6, 113.8], [-155.6, 113.1], [-156.7, 112.3], [-156.7, 108.4], [-155.5, 107.5], [-155.5, 102.1]];
const X0 = -155.4, X1 = -132.2, Z0 = 102.1, Z1 = 143.0, ZM = (Z0 + Z1) / 2, XM = (X0 + X1) / 2;
const Y_SOF = 3.7, Y_CAN = 4.5, Y_BRICK = 5.1, Y_STRIP0 = 5.8, Y_STRIP1 = 32.0, Y_TB0 = 32.7, Y_TB1 = 33.5, Y_ATT = 35.3, Y_ROOF = 37.2;
const NF = 9, FH = (Y_STRIP1 - Y_STRIP0) / NF, RX0 = -152.5, RX1 = -135.5;
const PAIRS = [-2, -1, 0, 1, 2].map((k) => ZM + k * 6.15), FIN = 0.3, FINW = 2.9, SW = 0.85, SP = 0.75; // strip centres zc ± SP
const NWING = [[-147.9, 80.8], [-139.0, 80.8], [-138.3, 83.2], [-135.0, 94.4], [-135.8, 96.5], [-151.3, 96.5], [-151.9, 94.3]];
const CONN = [[-152.7, 96.5], [-134.7, 96.5], [-134.7, 102.1], [-152.7, 102.1]];
const ANNEX = [[-152.0, 143.0], [-136.8, 143.0], [-136.8, 149.0], [-152.0, 149.0]];
const WEST_A = [[-160.7, 102.7], [-155.4, 102.7], [-155.4, 106.0], [-160.7, 106.0]];
const WEST_B = [[-167.8, 136.3], [-156.0, 136.3], [-156.0, 143.4], [-165.0, 143.1], [-164.9, 139.6], [-167.8, 139.6]];
const LOBBY_S = [-153.6, 128.6, -134.0, 141.4], LOBBY_N = [-153.6, 103.6, -134.0, 110.6]; // enclosed limestone lobbies under the canopy
const COLS = (() => { // square pilotis (0.8 m) along both long sides and two inner rows through the passage
  const c = [];
  for (const z of [111.6, 114.65, 117.7, 120.75, 123.8, 126.85]) c.push([X0 + 1.3, z], [X1 - 1.3, z]);
  for (const z of [113.9, 119.6, 125.3]) c.push([-148.2, z], [-139.4, z]);
  return c;
})();

function mats() {
  const brick = pbr('hifi/math/brick-dark', { color: 0xa47a76, ns: 0.9 });
  return {
    brick,
    brickD: pbr('hifi/math/brick-dark', { color: 0x7d5c5a, ns: 0.9 }),
    conc: pbr('hifi/math/concrete', { color: 0xe2ded5, ns: 0.4 }),
    stone: pbr('hifi/math/concrete', { color: 0xe8e1d0, ns: 0.3 }),
    concDark: pbr('hifi/math/concrete', { color: 0xa8a59f, ns: 0.4 }),
    lobby: pbr('hifi/math/concrete', { color: 0x6c6964, ns: 0.3 }),
    soffit: pbr('hifi/math/concrete', { color: 0xbab6ad, ns: 0.3 }),
    glass: glassMat({ color: 0x5f7486, roughness: 0.08, metalness: 0.55 }), gglass: glassMat({ color: 0x1d262e, roughness: 0.08 }),
    spandrel: flat(0x2c3036, { roughness: 0.5, metalness: 0.35 }), frame: flat(0xd6d8d6, { roughness: 0.45, metalness: 0.3 }), dframe: flat(0x3b3d40, { roughness: 0.5, metalness: 0.4 }),
    roof: flat(0x3b3d41, { roughness: 0.95 }), metal: flat(0xc4c7c9, { roughness: 0.45, metalness: 0.5 }), grate: flat(0x55585c, { roughness: 0.7, metalness: 0.4 }),
    shingle: flat(0x45484d, { roughness: 0.9 }), white: flat(0xe4e2dc, { roughness: 0.8 }), door: flat(0x4b4f55, { roughness: 0.5, metalness: 0.4 }),
    paver: flat(0x8a5a4a, { roughness: 0.95 }), plaza: flat(0xb9b4a8, { roughness: 0.95 }), soil: flat(0x3e3226, { roughness: 1 }), shrub: flat(0x3f5a2c, { roughness: 1 }),
    light: flat(0xfff3d6, { extra: { emissive: 0xfff0d0, emissiveIntensity: 0.6 } }),
    far: hasDOM ? new (brick.constructor)({ map: farAtlas(), roughness: 0.9 }) : flat(0x7a4a3e),
  };
}

// far atlas: left 5/8 = long (east/west) face 40.9 m x 37.2 m, right 3/8 = short (north/south) face 23.2 m x 37.2 m
function farAtlas() {
  const W = 512, H = 256, c = cv(W, H), g = c.getContext('2d');
  const face = (x0, w, Lm, cols) => {
    const sx = w / Lm, sy = H / Y_ROOF, Y = (y) => H - y * sy;
    g.fillStyle = '#7b4a3e'; g.fillRect(x0, 0, w, H);
    g.fillStyle = '#2a2e33'; g.fillRect(x0, Y(Y_SOF), w, Y_SOF * sy);
    g.fillStyle = '#d6d2c9'; g.fillRect(x0, Y(Y_BRICK), w, (Y_BRICK - Y_SOF) * sy); g.fillRect(x0, Y(Y_ATT), w, (Y_ATT - Y_TB0) * sy);
    g.fillStyle = '#5a3a32'; g.fillRect(x0, 0, w, Y(Y_ATT));
    for (const [u, kind] of cols) {
      if (kind === 'strip') { g.fillStyle = '#2f343a'; g.fillRect(x0 + (u - SW / 2) * sx, Y(Y_STRIP1), SW * sx, (Y_STRIP1 - Y_STRIP0) * sy); for (let f = 0; f < NF; f++) { g.fillStyle = '#8796a3'; g.fillRect(x0 + (u - SW / 2) * sx, Y(Y_STRIP0 + f * FH + FH - 0.1), SW * sx, 1.4 * sy); } }
      else for (let f = 0; f < NF; f++) { g.fillStyle = '#8796a3'; g.fillRect(x0 + (u - 0.5) * sx, Y(Y_STRIP0 + f * FH + 2.3), 1.0 * sx, 1.4 * sy); }
    }
  };
  const lc = [[3.3, 'p'], [40.9 - 3.3, 'p']]; for (const z of PAIRS) lc.push([z - Z0 - SP, 'strip'], [z - Z0 + SP, 'strip']);
  face(0, 320, 40.9, lc);
  face(320, 192, 23.2, [[1.4, 'p'], [21.8, 'p'], [11.6 - SP, 'strip'], [11.6 + SP, 'strip']]);
  return ctex(c);
}

// a double window strip (two openings at uc ± SP) on a wall from wall(); per-floor dark spandrel below, light glass above, white frames
function stripOps(uc) {
  const ops = [];
  for (const s of [-1, 1]) {
    const u = uc + s * SP, ov = [];
    for (let f = 0; f < NF; f++) { const y = Y_STRIP0 + f * FH; ov.push({ mat: 'spandrel', v0: y, v1: y + 1.25 }, { mat: 'frame', v0: y + 1.25, v1: y + 1.31, d: 0.03 }, { mat: 'frame', v0: y - 0.04, v1: y + 0.04, d: 0.03 }); }
    ops.push({ u0: u - SW / 2, u1: u + SW / 2, v0: Y_STRIP0, v1: Y_STRIP1, depth: 0.14, glass: 'glass', frame: 'frame', fw: 0.06, mull: [0.5], overlay: ov, recessMat: 'conc' });
  }
  return ops;
}
const punchedOps = (uc, w = 0.95) => { const ops = []; for (let f = 0; f < NF; f++) { const y = Y_STRIP0 + f * FH; ops.push({ u0: uc - w / 2, u1: uc + w / 2, v0: y + 1.0, v1: y + 2.4, depth: 0.16, glass: 'glass', frame: 'frame', fw: 0.06, tran: [0.62], sill: { mat: 'conc', h: 0.1, out: 0.05, ext: 0.04 } }); } return ops; };

function nearKit(M) {
  const K = new Kit(M), SB = 1 / 1.74, SVB = 1 / 0.87; // brick texture tile = 1.74 m x 0.87 m
  // ---------------- tower brick faces ----------------
  // long faces: main wall with punched windows near the ends; fins carry the strips
  for (const [x, nx] of [[X1, 1], [X0, -1]]) {
    const ops = []; for (const u of [3.3, Z1 - Z0 - 3.3]) ops.push(...punchedOps(u));
    K.wall([x, Z0], [x, Z1], { y0: Y_BRICK, y1: Y_TB0, ops, mat: 'brick', su: SB, sv: SVB, normal: [nx, 0] });
    for (const zc of PAIRS) {
      const xf = x + nx * FIN, za = zc - FINW / 2, zb = zc + FINW / 2;
      K.wall([xf, za], [xf, zb], { y0: Y_BRICK, y1: Y_TB0, ops: stripOps(FINW / 2), mat: 'brick', su: SB, sv: SVB, normal: [nx, 0] });
      K.wall([x, za], [xf, za], { y0: Y_BRICK, y1: Y_TB0, mat: 'brick', su: SB, sv: SVB, normal: [0, -1] });
      K.wall([x, zb], [xf, zb], { y0: Y_BRICK, y1: Y_TB0, mat: 'brick', su: SB, sv: SVB, normal: [0, 1] });
      for (const s of [-1, 1]) { const z = zc + s * SP, x2 = xf + nx * 0.05; K.box('conc', Math.min(xf, x2) - (nx < 0 ? 0 : 0.01), Y_BRICK, z - SW / 2 - 0.06, Math.max(xf, x2), Y_STRIP0, z + SW / 2 + 0.06); K.box('conc', Math.min(xf, x2), Y_STRIP1, z - SW / 2 - 0.06, Math.max(xf, x2), Y_TB0, z + SW / 2 + 0.06); }
    }
  }
  // short faces: punched windows near both corners + one central pair on a fin; the brick continues past the band up to the roof
  for (const [z, nz] of [[Z1, 1], [Z0, -1]]) {
    const L = X1 - X0, ops = [...punchedOps(1.4), ...punchedOps(L - 1.4)];
    K.wall([X0, z], [X1, z], { y0: Y_BRICK, y1: Y_TB0, ops, mat: 'brick', su: SB, sv: SVB, normal: [0, nz] });
    const zf = z + nz * FIN, xa = XM - FINW / 2, xb = XM + FINW / 2;
    K.wall([xa, zf], [xb, zf], { y0: Y_BRICK, y1: Y_TB0, ops: stripOps(FINW / 2), mat: 'brick', su: SB, sv: SVB, normal: [0, nz] });
    K.wall([xa, z], [xa, zf], { y0: Y_BRICK, y1: Y_TB0, mat: 'brick', su: SB, sv: SVB, normal: [-1, 0] });
    K.wall([xb, z], [xb, zf], { y0: Y_BRICK, y1: Y_TB0, mat: 'brick', su: SB, sv: SVB, normal: [1, 0] });
    for (const s of [-1, 1]) { const x = XM + s * SP, z2 = zf + nz * 0.05; K.box('conc', x - SW / 2 - 0.06, Y_BRICK, Math.min(zf, z2), x + SW / 2 + 0.06, Y_STRIP0, Math.max(zf, z2)); K.box('conc', x - SW / 2 - 0.06, Y_STRIP1, Math.min(zf, z2), x + SW / 2 + 0.06, Y_TB0, Math.max(zf, z2)); }
    // upper brick between the attic screens, light coping
    K.wall([RX0, z], [RX1, z], { y0: Y_TB1, y1: Y_ROOF - 0.25, mat: 'brick', su: SB, sv: SVB, normal: [0, nz] });
  }
  // base band (light concrete) and top band, following the fins
  const ringWithFins = (() => { // tower outline incl. fins, clockwise from NE corner
    const r = [[X1, Z0]];
    for (const zc of PAIRS) r.push([X1, zc - FINW / 2], [X1 + FIN, zc - FINW / 2], [X1 + FIN, zc + FINW / 2], [X1, zc + FINW / 2]);
    r.push([X1, Z1], [XM + FINW / 2, Z1], [XM + FINW / 2, Z1 + FIN], [XM - FINW / 2, Z1 + FIN], [XM - FINW / 2, Z1], [X0, Z1]);
    for (const zc of [...PAIRS].reverse()) r.push([X0, zc + FINW / 2], [X0 - FIN, zc + FINW / 2], [X0 - FIN, zc - FINW / 2], [X0, zc - FINW / 2]);
    r.push([X0, Z0], [XM - FINW / 2, Z0], [XM - FINW / 2, Z0 - FIN], [XM + FINW / 2, Z0 - FIN], [XM + FINW / 2, Z0]);
    return r;
  })();
  K.band('conc', ringWithFins, Y_CAN, Y_BRICK, 0.04, { s: 0.5 });
  K.band('conc', ringWithFins, Y_TB0, Y_TB1, 0.1, { s: 0.5 });
  K.band('concDark', ringWithFins, Y_TB1 - 0.04, Y_TB1 + 0.02, 0.14, { s: 0.5 });
  // attic: brick parapet flush with the faces (photos: light top band, ~1.8 m of brick with a row of small vents, light coping)
  const PT0 = 0.32, segs = [[[X0, Z1], [X0, Z0], [-1, 0]], [[X1, Z0], [X1, Z1], [1, 0]], [[X0, Z0], [RX0, Z0], [0, -1]], [[RX1, Z0], [X1, Z0], [0, -1]], [[X0, Z1], [RX0, Z1], [0, 1]], [[RX1, Z1], [X1, Z1], [0, 1]]];
  for (const [a, b, n] of segs) {
    K.wall(a, b, { y0: Y_TB1, y1: Y_ATT, mat: 'brick', su: SB, sv: SVB, normal: n });
    const ia = [a[0] - n[0] * PT0, a[1] - n[1] * PT0], ib = [b[0] - n[0] * PT0, b[1] - n[1] * PT0];
    K.wall(ia, ib, { y0: Y_TB1, y1: Y_ATT, mat: 'brickD', su: SB, sv: SVB, normal: [-n[0], -n[1]] });
    K.box('conc', Math.min(a[0], b[0], ia[0], ib[0]) - (n[0] < 0 ? 0.06 : 0), Y_ATT, Math.min(a[1], b[1], ia[1], ib[1]) - (n[1] < 0 ? 0.06 : 0), Math.max(a[0], b[0], ia[0], ib[0]) + (n[0] > 0 ? 0.06 : 0), Y_ATT + 0.16, Math.max(a[1], b[1], ia[1], ib[1]) + (n[1] > 0 ? 0.06 : 0), { s: 0.5 });
    if (n[0] !== 0) for (let z = Math.min(a[1], b[1]) + 1.0; z < Math.max(a[1], b[1]) - 0.8; z += 0.9) K.box('grate', a[0] + n[0] * 0.005 - 0.01, 34.15, z - 0.15, a[0] + n[0] * 0.005 + 0.01, 34.4, z + 0.15);
  }
  for (const [xa, xb] of [[X0, RX0], [RX1, X1]]) K.box('roof', xa + PT0, Y_TB1 - 0.02, Z0 + PT0, xb - (xb === RX0 ? 0 : PT0), Y_TB1 + 0.01, Z1 - PT0, { skip: ['bottom'] });
  // setback storey (dark brick) and roof deck, light coping
  for (const [x, nx] of [[RX0, -1], [RX1, 1]]) K.wall([x, Z0], [x, Z1], { y0: Y_TB1, y1: Y_ROOF, ops: [], mat: 'brickD', su: SB, sv: SVB, normal: [nx, 0] });
  K.box('roof', RX0, Y_ROOF - 0.3, Z0, RX1, Y_ROOF, Z1, { skip: ['bottom', 'px', 'nx', 'pz', 'nz'] });
  K.band('conc', [[RX0, Z0], [RX1, Z0], [RX1, Z1], [RX0, Z1]], Y_ROOF - 0.25, Y_ROOF + 0.15, 0.06, { s: 0.5 });
  // roof: light steel beams across the whole slab (resting on the attic screens), mechanical platform with an open steel frame
  for (const z of [107.5, 115.2, 122.9, 130.6, 138.3]) K.box('metal', RX0 + 0.3, Y_ROOF + 0.15, z - 0.15, RX1 - 0.3, Y_ROOF + 0.5, z + 0.15);
  for (const xs of [RX0 + 0.6, RX1 - 0.6]) K.box('metal', xs - 0.1, Y_ROOF + 0.15, Z0 + 0.3, xs + 0.1, Y_ROOF + 0.45, Z1 - 0.3);
  const PH = [-146.2, 104.0, -141.8, 141.0], PT = 40.7;
  K.box('grate', PH[0], Y_ROOF, PH[1], PH[2], 38.0, PH[3]);
  const nz8 = 8; for (let k = 0; k <= nz8; k++) { const z = PH[1] + ((PH[3] - PH[1]) * k) / nz8; for (const x of [PH[0], PH[2]]) K.box('metal', x - 0.09, 38.0, z - 0.09, x + 0.09, PT, z + 0.09); K.box('metal', PH[0], PT - 0.22, z - 0.08, PH[2], PT, z + 0.08); }
  for (const x of [PH[0], PH[2]]) for (const y of [39.4, PT - 0.22]) K.box('metal', x - 0.1, y, PH[1], x + 0.1, y + 0.2, PH[3]);
  for (const z of [106, 109.5, 113, 117, 121, 125, 129, 133, 136.5]) { K.box('white', -145.4, 38.0, z, -142.6, 39.3, z + 2.3); K.cyl('dframe', -144, z + 1.15, 0.65, 39.3, 39.45, 10); }
  // ---------------- ground floor ----------------
  K.band('conc', CAN, Y_SOF, Y_CAN, 0.0, { s: 0.5, top: false, bottom: false });
  K.cap('soffit', CAN, Y_SOF, 0.5); K.cap('conc', CAN, Y_CAN, 0.5);
  // round downlights in the soffit
  for (let x = -153.5; x <= -134; x += 4.2) for (let z = 105; z <= 140; z += 3.6) { if (z > LOBBY_N[1] && z < LOBBY_N[3]) continue; if (z > LOBBY_S[1] && z < LOBBY_S[3]) continue; K.cyl('light', x, z, 0.16, Y_SOF - 0.03, Y_SOF - 0.01, 8); }
  // paving under the canopy: red brick pavers with a light border
  K.box('paver', -157.0, 0, 102.0, -129.9, 0.03, 143.2, { skip: ['bottom'], s: 0.5 });
  for (const [X0, z0, X1, z1] of [LOBBY_S, LOBBY_N]) {
    const x0 = X0 + 1.4, x1 = X1 - 1.4; // lobbies sit well back under the canopy (dark undercroft)
    const R = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    for (const e of edges(R)) {
      const ops = [], L = e.L, isE = e.n[0] > 0.9, isW = e.n[0] < -0.9, facesPassage = (z0 === LOBBY_S[1] && e.n[1] < -0.9) || (z0 === LOBBY_N[1] && e.n[1] > 0.9);
      if (isE || isW) { // glass entrance + a tall slot window, as in the photos
        ops.push({ u0: L / 2 - 2.0, u1: L / 2 + 2.0, v0: 0.03, v1: 3.2, depth: 0.25, glass: 'gglass', frame: 'dframe', fw: 0.07, mull: [0.25, 0.5, 0.75], tran: [0.72] });
        ops.push({ u0: 1.2, u1: 2.0, v0: 1.0, v1: 2.8, depth: 0.15, glass: 'gglass', frame: 'dframe' });
      } else if (facesPassage) { const n = Math.floor(L / 2.4); for (let k = 0; k < n; k++) { const u = (L - n * 2.4) / 2 + k * 2.4; ops.push({ u0: u + 0.1, u1: u + 2.3, v0: 0.03, v1: 3.1, depth: 0.12, glass: 'gglass', frame: 'dframe', fw: 0.05, tran: [0.75] }); } }
      K.wall(e.a, e.b, { y0: 0, y1: Y_SOF, ops, mat: 'lobby', su: 0.5, sv: 0.5, normal: e.n });
    }
    for (let u = x0 + 1.2; u < x1; u += 1.2) for (const z of [z0, z1]) K.box('concDark', u - 0.01, 0.4, z - 0.01, u + 0.01, Y_SOF, z + 0.01); // stone panel joints
  }
  for (const [x, z] of COLS) K.box('conc', x - 0.3, 0, z - 0.3, x + 0.3, Y_SOF, z + 0.3, { skip: ['top', 'bottom'], s: 0.5 });
  // ---------------- north wing (brick, dark low hip roof) ----------------
  for (const e of edges(NWING)) {
    const ops = []; const n = Math.floor((e.L - 1.5) / 3.2);
    if (e.L > 6) for (let k = 0; k < n; k++) { const uc = (e.L - (n - 1) * 3.2) / 2 + k * 3.2; ops.push({ u0: uc - 0.6, u1: uc + 0.6, v0: 1.0, v1: 3.2, depth: 0.2, glass: 'glass', frame: 'dframe', fw: 0.05, mull: [0.5], sill: { mat: 'conc', h: 0.1 } }); }
    K.wall(e.a, e.b, { y0: 0, y1: 4.4, ops, mat: 'brick', su: SB, sv: SVB, normal: e.n });
  }
  K.band('conc', NWING, 4.25, 4.45, 0.05, { s: 0.5 });
  K.hipRing('shingle', NWING, 4.45, 3.4, 1.75, { oh: 0.45, fascia: 'conc', fh: 0.18, soffit: 'conc' });
  // connector (flat, brick, glazed entrance on the east)
  for (const e of edges(CONN)) { if (Math.abs(e.n[1]) > 0.9) continue; const ops = e.n[0] > 0 ? [{ u0: 1.0, u1: e.L - 1.0, v0: 0, v1: 3.2, depth: 0.3, glass: 'gglass', frame: 'dframe', mull: [0.25, 0.5, 0.75], tran: [0.75] }] : []; K.wall(e.a, e.b, { y0: 0, y1: 4.8, ops, mat: 'brick', su: SB, sv: SVB, normal: e.n }); }
  K.cap('roof', CONN, 4.8, 0.5); K.band('conc', CONN, 4.6, 4.95, 0.06, { s: 0.5 });
  // south annex (light, 7.3 m), west block A (light, 4 m), west block B (brick with limestone bands and coping, 5.2 m)
  for (const [R, h, mat] of [[ANNEX, 7.3, 'white'], [WEST_A, 4.0, 'white'], [WEST_B, 5.2, 'brick']]) {
    for (const e of edges(R)) {
      const ops = [];
      if (R === ANNEX && e.n[1] > 0.9) { ops.push({ u0: 2, u1: 6.5, v0: 0, v1: 3.0, depth: 0.25, glass: 'gglass', frame: 'dframe', mull: [0.5] }); for (let u = 8; u < e.L - 1.5; u += 2.4) ops.push({ u0: u, u1: u + 1.4, v0: 4.2, v1: 6.0, depth: 0.15, glass: 'glass', frame: 'dframe' }); }
      if (R === WEST_B && e.n[0] < -0.9) ops.push({ u0: 0.6, u1: 2.6, v0: 0, v1: 2.8, depth: 0.2, glass: 'door', frame: 'dframe' });
      K.wall(e.a, e.b, { y0: 0, y1: h, ops, mat, su: mat === 'brick' ? SB : 0.5, sv: mat === 'brick' ? SVB : 0.5, normal: e.n });
    }
    K.cap('roof', R, h, 0.5); K.band(mat === 'brick' ? 'stone' : 'concDark', R, h - 0.1, h + 0.25, 0.06, { s: 0.5 });
    if (mat === 'brick') { K.band('stone', R, 0, 0.6, 0.04, { s: 0.5, bottom: false }); K.band('stone', R, 3.2, 3.5, 0.03, { s: 0.5 }); }
  }
  // ---------------- site: east plaza (concrete), two raised brick planters with shrubs ----------------
  K.box('plaza', -129.9, 0, 100.0, -112.0, 0.025, 146.0, { skip: ['bottom'], s: 0.5 });
  for (const [x0, z0, x1, z1] of [[-126.5, 106.0, -119.0, 111.5], [-126.5, 133.0, -119.0, 139.0]]) {
    const R = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    K.parapet('brick', R, 0, 0.55, 0.3, { coping: 'stone', copOut: 0.04, copH: 0.08 });
    K.cap('soil', offsetRing(R, -0.3), 0.45, 0.5);
    for (let i = 0; i < 6; i++) { const x = x0 + 1 + (i % 3) * ((x1 - x0 - 2) / 2), z = z0 + 1.2 + Math.floor(i / 3) * (z1 - z0 - 2.4); K.cyl('shrub', x, z, 0.7, 0.45, 1.3, 8, { r1: 0.35 }); }
  }
  return K;
}

function farKit(M) {
  const K = new Kit(M), B = K.b('far');
  const q = (a, b, u0, u1) => B.q([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], Y_ROOF, b[1]], [a[0], Y_ROOF, a[1]], 1, 1, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
  q([X1, Z1], [X1, Z0], 0, 0.625); q([X0, Z0], [X0, Z1], 0, 0.625); q([X0, Z1], [X1, Z1], 0.625, 1); q([X1, Z0], [X0, Z0], 0.625, 1);
  K.cap('roof', [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], Y_ROOF - 0.05);
  K.box('metal', -146.2, Y_ROOF - 0.1, 104, -141.8, 40.4, 141, { skip: ['bottom'] });
  K.prism('brick', NWING, 0, 4.4, { top: null }); K.hipRing('shingle', NWING, 4.4, 3.4, 1.75, { oh: 0.4 });
  K.prism('brick', CONN, 0, 4.8, { top: 'roof' });
  for (const [R, h, m] of [[ANNEX, 7.3, 'white'], [WEST_A, 4.0, 'white'], [WEST_B, 5.2, 'brick']]) K.prism(m, R, 0, h, { top: 'roof' });
  return K;
}

// collision: the OSM ring minus the open passage under the tower (z 110.6..128.6), plus the pilotis inside the passage
function solids() {
  const zA = LOBBY_N[3], zB = LOBBY_S[1];
  const north = FP.filter(([, z]) => z <= zA), south = FP.filter(([, z]) => z >= zB);
  // rebuild as two simple polygons (the ring order is north part then south part around the outline)
  const clip = (ring, keep) => { // Sutherland-Hodgman against a horizontal line z = c (keep z<=c or z>=c)
    const out = [], c = keep.c, inside = (p) => (keep.le ? p[1] <= c : p[1] >= c);
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], ia = inside(a), ib = inside(b); if (ia) out.push(a); if (ia !== ib) { const t = (c - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, c]); } }
    return out;
  };
  void north; void south;
  const S = [clip(FP, { c: zA, le: true }), clip(FP, { c: zB, le: false })];
  // the clipped south part also contains the west block B and annex (fine: they are solid); add the pilotis in the passage
  for (const [x, z] of COLS) if (z > zA && z < zB) S.push([[x - 0.4, z - 0.4], [x + 0.4, z - 0.4], [x + 0.4, z + 0.4], [x - 0.4, z + 0.4]]);
  // the canopy edge strip along the passage is open; the planters are solid
  S.push([[-126.5, 106.0], [-119.0, 106.0], [-119.0, 111.5], [-126.5, 111.5]], [[-126.5, 133.0], [-119.0, 133.0], [-119.0, 139.0], [-126.5, 139.0]]);
  return S;
}

export async function build(G = {}, zone) {
  void G; void zone;
  const M = mats();
  const nearK = nearKit(M), farK = farKit(M);
  const near = nearK.group('math-near'), far = farK.group('math-far');
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const stats = { tris: near.userData.tris, draws: near.userData.draws, trisFar: far.userData.tris, drawsFar: far.userData.draws };
  group.userData.stats = stats;
  return { id: ID, group, solids: solids(), stats, update() {} };
}
