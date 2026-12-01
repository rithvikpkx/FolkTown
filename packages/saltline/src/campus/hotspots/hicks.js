// Hicks Undergraduate Library (OSM way/158307900), Purdue, 1982: mostly underground. Exterior only, at its true Bell-Tower-local position (x 103.8..135, z 296.6..315.5).
// Contract: export async function build(G, zone) -> { id: 'hicks', group, solids, stats, groundHoles }. Ground y = 0, metres, x east / z south.
// Facts: OSM footprint (solids), LiDAR (pavilion ~4.9 m), Google top-down (white membrane roof, four corner skylight "hips", the sunken
//   light-well band x 73..143 / z 326.6..330 and the round court), Street View user pano by Kaho Sakaue (south entrance: dark brown-red
//   brick pavilion, thin metal coping, recessed 6-leaf storefront under a brick lintel, sloped brick ramps wrapping each corner with a
//   dark clerestory slot above), Street View 2023 from State St (light well: low brick parapets with 3-rail brown pipe railings).
// Ground layers (lawns from OSM landuse=grass, walks from OSM footways, cycleway pavers) sit at y 0.035 / 0.06 above the game ground.
// The light well and court floors are built below y = 0; the game ground must be cut there to see them (groundHoles), otherwise only parapets and railings show.
import { Kit, assemble, frame, mats, orient, P } from './lib/g2-southeast-sh-kit.js';
import { fillPoly, ribbon } from './lib/common.js';

const FAR = 250, C = [119, 312];
const FP = [[103.8, 296.8], [103.8, 300.9], [106.6, 300.9], [106.6, 305.4], [106.6, 306.7], [106.6, 308.1], [103.9, 308.1], [104.0, 315.5], [114.1, 315.5], [115.7, 315.4], [115.7, 312.8], [117.4, 312.8], [121.1, 312.8], [122.9, 312.8], [122.9, 315.4], [124.6, 315.4], [135.0, 315.4], [135.0, 307.6], [132.2, 307.6], [132.2, 306.3], [132.2, 305.2], [132.2, 300.7], [134.8, 300.7], [134.8, 296.6], [128.0, 296.6], [128.0, 299.4], [110.8, 299.5], [110.8, 296.7]];
const X0 = 106.6, X1 = 132.2, Z0 = 299.5, Z1 = 312.8, H = 4.65, RD = 2.8, RYH = 1.75, RYL = 0.12; // pavilion box, ramp depth / top / toe
const PAV = orient([[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]]);
const WELL = { x0: 73, x1: 143, z0: 326.6, z1: 330, y: -4.2 };
const COURT = { x: 115.3, z: 341.4, r: 4.3 };
// OSM ground: lawns (landuse=grass) and walks (footway / cycleway), local metres
const LAWNS = [
  [[103.9, 308.1], [99.2, 308], [96.8, 309.2], [95.3, 311.2], [94.8, 313.6], [94.9, 316.2], [95.8, 318.4], [97.6, 320], [100.1, 320.6], [109.4, 320.6], [111.4, 319.3], [113.2, 317.5], [114.1, 316.2], [114.1, 315.5], [104, 315.5]],
  [[106.6, 305.4], [106.6, 300.9], [103.8, 300.9], [103.8, 296.8], [110.8, 296.7], [110.8, 299.5], [128, 299.4], [128, 296.6], [134.8, 296.6], [134.8, 300.7], [132.2, 300.7], [132.2, 305.2], [140.4, 305.2], [142.5, 304.3], [144, 302], [144, 298.3], [142.4, 296.6], [140.4, 295.5], [98.9, 295.9], [96.6, 296.6], [95.3, 298.2], [94.6, 300.3], [95, 302.5], [96.7, 304.7], [99, 305.4]],
  [[124.6, 315.4], [124.7, 316.4], [125.7, 317.7], [127.9, 319.4], [130, 320.3], [139.3, 320.4], [141.4, 319.4], [143.3, 317.4], [144.1, 314.4], [143.7, 311.2], [141.8, 308.6], [139.5, 307.7], [135, 307.6], [135, 315.4]],
  [[91.5, 316.7], [92.4, 315.7], [92.4, 313.6], [90.8, 308.1], [88.5, 304.4], [85.3, 301.1], [81.5, 298.8], [76.9, 297.6], [69.5, 297.1], [68.4, 297.8], [67.7, 298.8], [68, 299.8], [90.2, 316.7]],
  [[92.5, 291], [92.5, 291.9], [147.4, 291.6], [147.4, 290.9], [146.6, 290.9], [146.6, 287.5], [93.2, 287.7], [93.2, 291]],
];
const GARDEN = [[115.5, 318.3], [115.1, 319.3], [115.6, 320.1], [116.4, 320.5], [122.3, 320.3], [123.1, 319.8], [123.3, 318.9], [122.9, 318], [122, 317.7], [116.3, 317.9]];
const WALKS = [ // [width, points]
  [3.0, [[145.5, 296.4], [145.3, 306.4], [145.3, 317], [144.3, 319.4], [142.4, 321.6], [127, 321.6], [112.1, 321.7], [98.1, 321.9], [93.6, 320.5], [89.7, 317.8], [62, 297.1]]],
  [3.0, [[158, 304.9], [157.9, 297.1], [157, 296.4], [154.2, 296.4], [145.5, 296.4], [142.1, 294.4], [140.6, 294.1], [95.6, 294.3], [93, 295.5], [86.1, 295.3], [55, 295.4]]],
  [2.4, [[132.2, 306.3], [145.3, 306.4], [155.8, 306.3], [156.5, 306.1], [158, 304.9], [170, 305]]],
  [2.4, [[93.6, 320.5], [93.7, 306.6], [86.1, 295.3]]], [2.0, [[93.7, 306.6], [106.6, 306.7]]], [2.0, [[86.1, 295.3], [86, 291.1]]], [2.0, [[154.1, 290.8], [154.2, 296.4]]],
  [2.0, [[127, 321.6], [123.1, 316.7], [115.5, 316.7], [112.1, 321.7]]],
  [2.6, [[142.2, 346.5], [142.4, 321.6]]],
  [3.0, [[164.8, 347.3], [159, 347.1], [145.6, 346.7], [142.2, 346.5], [119.9, 345.8], [110.5, 345.6], [50, 344.2]]],
  [1.8, [[110.5, 345.6], [110.7, 341.4], [111.8, 339.6], [113.3, 338.5], [115.6, 338], [117.4, 338.6], [119, 339.7], [120, 341.6], [119.9, 345.8]]],
];
const CYCLE = [[164.3, 354.1], [145.4, 353.3], [50, 349.9]];

export async function build(G = {}, zone = {}) {
  void G; void zone;
  const M = mats('hicks', {
    brick: { map: 'brick.jpg', fb: 0x5e3a2e, rough: 0.92 },
    coping: { color: 0x3a2e28, rough: 0.5, metal: 0.4 },
    white: { color: 0xdcdcd6, rough: 0.85 },
    glass: { color: 0x6f8494, rough: 0.1, metal: 0.15, emissive: 0x2a2620, ei: 0.6 }, // light reflective tint, warm lit interior
    frame: { color: 0x2a2522, rough: 0.5, metal: 0.4 },
    conc: { map: 'conc.jpg', fb: 0xa8a49c, rough: 0.95 },
    pavers: { map: 'pavers.jpg', fb: 0x8c8882, rough: 0.95 },
    grass: { map: 'grass.jpg', fb: 0x55702f, rough: 1 },
    mulch: { color: 0x3d2b20, rough: 1 },
    plant: { color: 0x7d8a45, rough: 1 },
    rock: { color: 0x8a8278, rough: 0.9 },
    rail: { color: 0x5b3b29, rough: 0.6, metal: 0.4 },
    iron: { color: 0x151515, rough: 0.5, metal: 0.5 },
    lampglass: { color: 0xfff4dc, emissive: 0xffe6b0, ei: 0.6, rough: 0.3 },
    dark: { color: 0x2a2724, rough: 1 },
    sglass: { color: 0xa3b5c2, rough: 0.05, metal: 0.2, emissive: 0x18222a, ei: 0.5, opacity: 0.55 },
    lobby: { color: 0xc2b6a2, emissive: 0x5e5240, ei: 0.7, rough: 0.9 },
    lobbyfl: { color: 0x8a8f94, rough: 0.7 },
  });
  const S = { brick: 0.35, conc: 0.25, pavers: 0.45, grass: 0.2, white: 0.1 };
  const N = new Kit(M, S), F = new Kit(M, S), R = new Kit(M, S);
  // ornamental grass clump: fan of leaning blades (two-sided quads) round a centre
  const tuft = (x, z, r, h, y) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), px = -s * 0.12, pz = c * 0.12; N.quad('plant', [x + px, y, z + pz], [x - px, y, z - pz], [x + c * r - px, y + h, z + s * r - pz], [x + c * r + px, y + h, z + s * r + pz]); } };

  // ---------- pavilion walls ----------
  // per face (my ring order: west, south, east, north): ramp arms [u0, u1, cornerAtStart, cornerAtEnd], extra holes
  const slot = (u0, u1) => ({ u0: u0 + 0.3, u1: u1 - 0.3, y0: 1.95, y1: 2.35, dep: 0.4, mull: [Math.max(1, Math.round((u1 - u0) / 1.5)), 1] });
  const door = (c) => ({ u0: c - 1.0, u1: c + 1.0, y0: 0, y1: 2.4, dep: 0.5, mull: [2, 1] });
  const faces = PAV.map((p, i) => frame(p, PAV[(i + 1) % 4]));
  const spec = faces.map((W) => {
    if (W.nx < -0.9) return { arms: [[0, 1.4, 1, 0], [8.6, W.L, 0, 1]], holes: [door(7.2)] }; // west (u = z - 299.5)
    if (W.nz > 0.9) return { arms: [[0, 9.1, 1, 0], [16.3, W.L, 0, 1]], holes: [], entrance: true }; // south (u = x - 106.6)
    if (W.nx > 0.9) return { arms: [[0, 5.2, 1, 0], [12.1, W.L, 0, 1]], holes: [door(6.5)] }; // east (u = 312.8 - z)
    return { arms: [[0, 4.2, 1, 0], [21.4, W.L, 0, 1]], holes: [] }; // north (u = 132.2 - x)
  });
  faces.forEach((W, i) => {
    const sp = spec[i], holes = [...sp.holes, ...sp.arms.map(([a, b]) => slot(a, b))];
    if (sp.entrance) holes.push({ u0: 9.1, u1: 16.3, y0: 0, y1: 3.0, dep: 0.6, glass: false });
    N.fac('brick', W, 0, H, holes);
    for (const h of holes) if (h.y0 > 1) N.wbox('brick', W, h.u0 - 0.1, h.u1 + 0.1, h.y1, h.y1 + 0.25, 0, 0.03, 'in'); // soldier-course lintel over each slot
    F.wq('brick', W, 0, W.L, 0, H, 0); for (const h of holes) F.wq(h.glass === false ? 'dark' : 'glass', W, h.u0, h.u1, h.y0, h.y1, 0.03);
    // ramps: sloped brick planes from the wall (y RYH) to the toe RD out (y RYL); hips at the corners, brick cheeks at free ends
    for (const [u0, u1, c0, c1] of sp.arms) {
      const a = c0 ? u0 - RD : u0, b = c1 ? u1 + RD : u1, sl = Math.hypot(RD, RYH - RYL), s = S.brick;
      R.b('brick').q(P(W, u0, RYH, 0), P(W, a, RYL, RD), P(W, b, RYL, RD), P(W, u1, RYH, 0), 1, 1, [[u0 * s, sl * s], [a * s, 0], [b * s, 0], [u1 * s, sl * s]]);
      R.quad('conc', P(W, a, 0, RD), P(W, b, 0, RD), P(W, b, RYL, RD), P(W, a, RYL, RD));
      if (!c0) R.quad('brick', P(W, u0, 0, 0), P(W, u0, 0, RD), P(W, u0, RYL, RD), P(W, u0, RYH, 0));
      if (!c1) R.quad('brick', P(W, u1, 0, RD), P(W, u1, 0, 0), P(W, u1, RYH, 0), P(W, u1, RYL, RD));
    }
    if (sp.entrance) { // recessed storefront: 6 glass leaves with dark frames, brick cheeks, lintel band, door pulls
      const W2 = { ...W, ax: W.ax - W.nx * 0.6, az: W.az - W.nz * 0.6 };
      N.fac('brick', W2, 0, 3.0, [{ u0: 9.35, u1: 16.05, y0: 0, y1: 2.6, dep: 0.5, mull: [6, 1], mt: 0.05, gk: 'sglass' }], { u0: 9.1, u1: 16.3 });
      N.room('lobby', W2, 9.35, 16.05, 0, 2.6, -4.0, -0.51, 'lobbyfl'); // lit entrance hall behind the storefront
      N.wbox('frame', W2, 9.35, 16.05, 2.12, 2.2, -0.5, -0.44, 'in'); N.wbox('frame', W2, 9.35, 16.05, 2.58, 2.66, -0.5, -0.4, 'in');
      for (let k = 0; k < 6; k++) { const u = 9.35 + (k + 0.5) * (6.7 / 6); N.wbox('frame', W2, u + (k % 2 ? -0.32 : 0.28), u + (k % 2 ? -0.28 : 0.32), 0.9, 1.5, -0.45, -0.4, 'in'); }
      N.wbox('brick', W, 8.9, 16.5, 3.0, 3.38, 0, 0.04, 'in');
      F.wq('dark', W, 9.1, 16.3, 0, 3.0, 0.03);
      fillPoly(N.b('conc'), [[115.7, 312.2], [122.9, 312.2], [122.9, 312.81], [115.7, 312.81]], 0.02, 0.25);
    }
  });
  N.band('coping', PAV, H, H + 0.25, 0.08); F.band('coping', PAV, H, H + 0.25, 0.08, false, false);
  fillPoly(R.b('white'), PAV, H + 0.2, 0.1);
  for (const [x, z, w, d, h] of [[114, 303, 3.2, 2.4, 1.3], [125, 304.5, 2.4, 2.4, 1.0], [119, 309, 1.2, 1.2, 0.8]]) R.box('white', x, H + 0.15, z, x + w, H + 0.15 + h, z + d);
  R.box('coping', 109, H + 0.15, 302, 110.5, H + 0.75, 303.5);

  // ---------- ground: lawns, walks, entrance apron, garden oval, cycleway ----------
  for (const L of LAWNS) fillPoly(R.b('grass'), L, 0.035, S.grass);
  for (const [w, pts] of WALKS) ribbon(R.b('conc'), pts, w, 0.06, S.conc);
  ribbon(R.b('pavers'), CYCLE, 3.4, 0.05, S.pavers);
  fillPoly(R.b('conc'), [[115.7, 312.8], [122.9, 312.8], [122.9, 315.4], [124.6, 315.4], [124.7, 316.4], [125.7, 317.7], [113.2, 317.6], [114.1, 316.2], [114.1, 315.5], [115.7, 315.4]], 0.055, S.conc);
  fillPoly(R.b('conc'), [[132.2, 300.7], [134.8, 300.7], [134.8, 298.4], [139.5, 297.6], [142.6, 298.6], [143.8, 301], [143.8, 305.6], [132.2, 305.6]], 0.05, S.conc); // east patio (top-down)
  {
    const g = GARDEN; for (let i = 0; i < g.length; i++) { const W = frame(g[(i + 1) % g.length], g[i]); N.wbox('conc', W, -0.05, W.L + 0.05, 0, 0.28, -0.18, 0.0); }
    fillPoly(N.b('mulch'), g, 0.24, 0.3);
    for (const [x, z, r, h] of [[117.0, 318.9, 0.4, 0.45], [118.3, 319.6, 0.35, 0.4], [120.4, 318.7, 0.42, 0.5], [121.9, 319.4, 0.35, 0.38]]) tuft(x, z, r, h, 0.24);
    N.cyl('rock', 119.4, 318.8, 0.4, 0.22, 0.24, 0.52, 6, true);
  }
  // mulch beds with ornamental grasses and boulders flanking the apron (pano)
  for (const [cx, cz, rx, rz] of [[109.4, 318.0, 2.4, 1.5], [129.4, 318.3, 2.6, 1.6]]) {
    const ring = Array.from({ length: 14 }, (_, i) => [cx + rx * Math.cos((i / 14) * Math.PI * 2), cz + rz * Math.sin((i / 14) * Math.PI * 2)]);
    fillPoly(N.b('mulch'), ring, 0.08, 0.3);
    for (let k = 0; k < 4; k++) tuft(cx + rx * 0.55 * Math.cos(k * 1.7), cz + rz * 0.5 * Math.sin(k * 1.7), 0.38, 0.45, 0.08);
    N.cyl('rock', cx + 0.4, cz - 0.2, 0.42, 0.24, 0.08, 0.42, 6, true);
  }
  // ---------- sunken light well (State St side): brick walls to y -4.2, glazed north wall, parapets with 3-rail brown pipe railings ----------
  {
    const { x0, x1, z0, z1, y } = WELL, t = 0.35, PY = 0.45;
    const inner = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    for (let i = 0; i < 4; i++) {
      const a = inner[i], b = inner[(i + 1) % 4], W = frame(a, b); // walls facing into the well (w < 0 = outside)
      const north = i === 0;
      N.fac('brick', W, y, 0, north ? [{ u0: 1.5, u1: W.L - 1.5, y0: y + 0.6, y1: -0.8, dep: 0.15, mull: [Math.round((W.L - 3) / 2.2), 2] }] : []);
      N.wbox('brick', W, -t, W.L + t, 0, PY, -t, 0, 'b'); N.wbox('conc', W, -t, W.L + t, PY, PY + 0.08, -t - 0.03, 0.03, 'b');
      F.wbox('brick', W, -t, W.L + t, 0, PY, -t, 0, 'b');
    }
    fillPoly(N.b('conc'), inner, y, S.conc);
    for (const z of [z0 - t / 2, z1 + t / 2]) N.railing('rail', [[x0 - t / 2, z], [x1 + t / 2, z]], PY + 0.08, 1.0, 3, 0.025);
    for (const x of [x0 - t / 2, x1 + t / 2]) N.railing('rail', [[x, z0 - t / 2], [x, z1 + t / 2]], PY + 0.08, 1.0, 3, 0.025);
    for (let x = x0 + 4; x < x1 - 2; x += 9) N.box('dark', x, y, z0 + 0.6, x + 1.4, y + 0.8, z0 + 1.4); // planters / grates on the well floor
  }
  // ---------- round court: paved disc, curved brick seat wall on the north side ----------
  {
    const { x, z, r } = COURT, n = 14, disc = Array.from({ length: 20 }, (_, i) => [x + r * Math.cos((i / 20) * Math.PI * 2), z + r * Math.sin((i / 20) * Math.PI * 2)]);
    fillPoly(R.b('conc'), disc, 0.07, S.conc);
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI * (1.08 + (0.84 * i) / n), a1 = Math.PI * (1.08 + (0.84 * (i + 1)) / n), rr = r + 0.25;
      const W = frame([x + rr * Math.cos(a0), z + rr * Math.sin(a0)], [x + rr * Math.cos(a1), z + rr * Math.sin(a1)]);
      N.wbox('brick', W, 0, W.L, 0, 0.48, -0.2, 0.2, 'b'); N.wbox('conc', W, -0.02, W.L + 0.02, 0.48, 0.55, -0.24, 0.24, 'b');
    }
  }
  // ---------- lamps ----------
  for (const [x, z] of [[96, 323.6], [128, 323.6], [146.8, 300], [70, 342.6], [100, 343.4], [130, 344.2]]) N.lamp(x, z);

  const { group, stats } = assemble('hicks', R, N, F, C, FAR);
  const solids = [FP.map((p) => [p[0], p[1]]), [[WELL.x0 - 0.35, WELL.z0 - 0.35], [WELL.x1 + 0.35, WELL.z0 - 0.35], [WELL.x1 + 0.35, WELL.z1 + 0.35], [WELL.x0 - 0.35, WELL.z1 + 0.35]]];
  const groundHoles = [[[WELL.x0, WELL.z0], [WELL.x1, WELL.z0], [WELL.x1, WELL.z1], [WELL.x0, WELL.z1]]];
  return { id: 'hicks', group, solids, stats, groundHoles };
}
