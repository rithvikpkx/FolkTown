// alt/dorms-north west-bank riverfront (x ≥ 1000, west of the Wabash): Wabash Landing (the shopping centre and the apartment
// block east of it), Hilton Garden Inn, Hampton Inn & Suites, the Purdue Crew boathouse, Better World Market, JL Records, the
// Levee Laundry strip, CrossFit and Riverside Skating Center. Plans follow the OSM footprints; the split of the shopping centre
// into the taller cinema block and the one-storey shop ranges, and the roof shapes, are from the aerial
// (reference/alt/wabash-landing/riverfront-aerial-esri.jpg). No lidar here: heights come from the photos (storey counts) and
// the aerial shadows. Photos: wabash-landing-055 (shop fronts), boathouse-backside (crew bays), skyline (Hilton, 6 storeys).
import { std } from './lib/common.js';
import { coverModule, DATA, orient, rectOf, simp } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-riverfront';

const S = (f) => f.n[1] > 0.6, N = (f) => f.n[1] < -0.6, E = (f) => f.n[0] > 0.6, W = (f) => f.n[0] < -0.6;
// half-plane clip (keep a*x + b*z + c <= 0), Sutherland-Hodgman; fine for the simple cuts used here
const clip = (ring, a, b, c) => {
  const out = [], v = (p) => a * p[0] + b * p[1] + c;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], vp = v(p), vq = v(q);
    if (vp <= 0) out.push(p);
    if ((vp < 0 && vq > 0) || (vp > 0 && vq < 0)) { const t = vp / (vp - vq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return simp(out);
};
const obb = (id) => rectOf(orient(simp(DATA[id].p)));
// bounding rectangle along a given axis (for jagged footprints whose longest single edge is not the long side)
const obbAlong = (id, [ax, az], [bx, bz]) => {
  const L = Math.hypot(bx - ax, bz - az), d = [(bx - ax) / L, (bz - az) / L], n = [-d[1], d[0]];
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of DATA[id].p) { const u = x * d[0] + z * d[1], v = x * n[0] + z * n[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const P = (u, v) => [d[0] * u + n[0] * v, d[1] * u + n[1] * v];
  return [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
};
// faces of a part ring that point along dir (for doors / bays drawn in extra)
const facesOf = (K, ring, test) => K.ringFaces(ring, 0.25).filter(test);
// roll-up / bay doors on a face: n doors w wide, h high, evenly spaced (metal panel door with a frame)
const bays = (K, B, f, n, w, h, { m0 = 2, m1 = 2, mat = 'panelWhite' } = {}) => {
  const span = f.L - m0 - m1;
  for (let i = 0; i < n; i++) {
    const c = m0 + span * (i + 0.5) / n;
    K.quad(B[mat], f, c - w / 2, 0, c + w / 2, h, 0.04, 1 / 2.4, 1 / 0.6);
    K.blk(B.metal, f, c - w / 2 - 0.12, 0, c - w / 2, h + 0.12, 0, 0.08); K.blk(B.metal, f, c + w / 2, 0, c + w / 2 + 0.12, h + 0.12, 0, 0.08);
    K.blk(B.metal, f, c - w / 2 - 0.12, h, c + w / 2 + 0.12, h + 0.14, 0, 0.1);
  }
};
// decorative gabled parapet (the Hilton's roofline): a wall-coloured triangle with a brown cap, standing on the parapet
const gablet = (K, B, f, s, w, y, h, wall = 'stucco', cap = 'brownRoof') => {
  const P = (u, yy, o) => f.P(u, yy, o), o0 = -0.6, o1 = 0.15;
  B[wall].tri(P(s - w / 2, y, o1), P(s + w / 2, y, o1), P(s, y + h, o1), [0, 0], [w / 2, 0], [w / 4, h / 2]);
  for (const sd of [-1, 1]) B[cap].q(P(s + sd * (w / 2 + 0.2), y - 0.1, o1 + 0.1), P(s, y + h + 0.15, o1 + 0.1), P(s, y + h + 0.15, o0), P(s + sd * (w / 2 + 0.2), y - 0.1, o0), 1, 1);
  K.blk(B[wall], f, s - w / 2, y - 1.2, s + w / 2, y, o0, o1);
};

// ---- Wabash Landing shopping centre (relation/13928949#1): cut into the cinema block (NW), the shop ranges and the white-roofed south end
const WL1 = simp(DATA['relation/13928949#1'].p);
const cutA = [-0.19, 1, -(639 - 0.19 * 1050)]; // z - 639 - 0.19 (x - 1050) <= 0  -> north of the cinema's south wall
const north = clip(WL1, ...cutA), southOfA = clip(WL1, ...cutA.map((v) => -v));
const cinema = clip(north, 1, 0, -1114), neTip = clip(north, -1, 0, 1114);
const shops = clip(southOfA, 0, 1, -692), southEnd = clip(southOfA, 0, -1, 692);
const SHOP = {
  wall: 'stucco', floors: 1, g: 4.4, ph: 1.9, base: 0.5, baseMat: 'brickRed', cornice: { h: 0.35, o: 0.2, mat: 'brownTrim' },
  win: { w: 1.4, h: 2.4, bay: 3.2, sill: 0.4, frame: 'bronze', cols: 2, edge: 1.0 },
  faces: (f) => (N(f) ? 'blank' : f.L > 6 ? 'shop' : 'punch'), plant: true,
};
const AWN = (dir, at) => ({ dir, at, w: 2.0, h: 2.7, cdep: 1.4, cmat: 'awnRed' });

const specs = [
  { id: 'relation/13928949#1', name: 'Wabash Landing', solidParts: true,
    parts: [
      { ring: cinema, wall: 'stucco', floors: 1, g: 10.6, ph: 1.4, lower: { mat: 'brickTan', h: 5.2, trim: 'stone' }, belts: [8.4], cornice: { h: 0.45, o: 0.25, mat: 'brownTrim' },
        faces: () => 'blank', entries: [] },
      // the NE tip stands on the low side of the plan: own floor (lower percentile) so its brick base is not a 1 m plinth
      { ring: neTip, ...SHOP, wall: 'brickTan', entries: [], flPct: 0.15, flUp: 0.05, base: 0.3 },
      { ring: shops, ...SHOP, entries: [AWN('S', 0.25), AWN('S', 0.55), AWN('S', 0.85), AWN('W', 0.5), { dir: 'E', at: 0.4, w: 2.0, h: 2.7, cdep: 1.4, cmat: 'awning' }] },
      { ring: southEnd, ...SHOP, wall: 'brickTan', ph: 2.2, entries: [AWN('W', 0.3), { dir: 'S', at: 0.5, w: 2.4, h: 2.7, cdep: 1.8, cmat: 'signBg' }, { dir: 'E', at: 0.5, w: 2.0, h: 2.7 }] },
    ],
    extra: ({ K, B, parts }) => { // the corner tower over the south end's plaza entrance (Panera corner)
      const r = parts[3].ring, f = facesOf(K, r, S).sort((a, b) => b.L - a.L)[0];
      if (f) { const y = parts[3].top; K.blk(B.brickTan, f, f.L / 2 - 2.6, y - 0.5, f.L / 2 + 2.6, y + 2.2, -4.5, 0.3); K.blk(B.brownTrim, f, f.L / 2 - 2.9, y + 2.2, f.L / 2 + 2.9, y + 2.6, -4.8, 0.6); }
    } },
  // apartments east of the shops (relation/13928949): four storeys, buff brick base, stucco above, white roof
  { id: 'relation/13928949', name: 'Wabash Landing (apartments)', wall: 'stucco', g: 4.0, storey: 3.1, floors: 4, ph: 1.0, solidParts: true,
    lower: { mat: 'brickBuff', h: 4.0, trim: 'stone' }, cornice: { h: 0.4, o: 0.2, mat: 'brownTrim' },
    win: { w: 1.3, h: 1.6, bay: 3.4, sill: 0.9, frame: 'bronze', cols: 2, edge: 1.2 },
    faces: (f) => (W(f) && f.L > 8 ? 'shop' : 'punch'), entries: [{ dir: 'W', at: 0.35, w: 2.0, h: 2.7, cdep: 1.6, cmat: 'awning' }, { dir: 'E', at: 0.5, w: 2.0, h: 2.6 }] },
  // Hilton Garden Inn: six-storey beige hotel bar with gabled parapets and a brown roofline (skyline photo); porte-cochère on the west
  { id: 'way/283273587', name: 'Hilton Garden Inn', ring: obbAlong('way/283273587', [1201.5, 715.8], [1177.0, 760.0]), wall: 'beige', g: 4.0, storey: 3.0, floors: 6, ph: 1.2, solidParts: true,
    lower: { mat: 'panelTan', h: 4.0, trim: 'brownTrim' }, belts: [10.0], cornice: { h: 0.5, o: 0.3, mat: 'brownTrim' },
    win: { w: 1.5, h: 1.5, bay: 3.7, sill: 0.9, frame: 'bronze', cols: 2, edge: 2.0 },
    entries: [{ dir: 'W', at: 0.7, w: 2.6, h: 2.8, cdep: 6.5, cmat: 'brownTrim', posts: true }],
    extra: ({ K, B, parts }) => { const p = parts[0]; for (const f of K.ringFaces(p.ring, 0.25)) { if (f.L < 30) { gablet(K, B, f, f.L / 2, 7, p.top, 2.6, 'beige'); continue; } for (const t of [0.2, 0.5, 0.8]) gablet(K, B, f, f.L * t, 6, p.top, 2.2, 'beige'); } } },
  // Hampton Inn & Suites: five storeys on a bent bar, brick base, grey and white panels, flat white roof; canopy on the inner (west) face
  { id: 'way/555857540', name: 'Hampton Inn & Suites', wall: 'panelGrey', alt: { mat: 'panelWhite', maxL: 7 }, g: 4.2, storey: 3.0, floors: 5, ph: 1.1, solidParts: true,
    lower: { mat: 'brickBrown', h: 4.2, trim: 'stone' }, cornice: { h: 0.45, o: 0.25, mat: 'coping' },
    win: { w: 1.6, h: 1.5, bay: 3.8, sill: 0.9, frame: 'silver', cols: 2, edge: 1.5 },
    entries: [{ dir: 'W', at: 0.45, w: 2.6, h: 2.8, cdep: 6.0, cmat: 'silver', posts: true }] },
  // Purdue Crew boathouse: beige metal-clad shed with a brick wainscot and a low gable; six shell bays in the west gable (photo)
  { id: 'way/283273616', name: 'Purdue Crew boathouse', ring: obb('way/283273616'), wall: 'stucco', roof: 'gable', roofMat: 'metalRoof', floors: 1, g: 6.0, rise: 4.4, ov: 0.35, solidParts: true,
    lower: { mat: 'brickRed', h: 3.9, trim: 'fascia' }, faces: () => 'blank', entries: [{ dir: 'S', at: 0.85, w: 1.0, h: 2.2, kind: 'door', leaf: 'door', canopy: false }],
    extra: ({ K, B, parts }) => {
      const r = parts[0].ring, fw = facesOf(K, r, W)[0], fe = facesOf(K, r, E)[0];
      if (fw) { bays(K, B, fw, 6, 3.6, 3.6, { m0: 1.6, m1: 1.6 }); for (const t of [-2.6, 0, 2.6]) { const s = fw.L / 2 + t; K.quad(B.glass, fw, s - 0.45, 6.4, s + 0.45, 8.0, 0.05); K.blk(B.silver, fw, s - 0.55, 6.3, s + 0.55, 6.4, 0, 0.1); K.blk(B.silver, fw, s - 0.55, 8.0, s + 0.55, 8.1, 0, 0.1); K.blk(B.silver, fw, s - 0.55, 6.4, s - 0.45, 8.0, 0, 0.1); K.blk(B.silver, fw, s + 0.45, 6.4, s + 0.55, 8.0, 0, 0.1); } }
      if (fe) bays(K, B, fe, 3, 4.0, 3.8, { m0: 6, m1: 6 });
    } },
  // Better World Market: one-storey metal-roofed store, brick base, glass front to the street (south)
  { id: 'way/283273618', name: 'Better World Market', ring: obb('way/283273618'), wall: 'panelTan', roof: 'gable', roofMat: 'metalRoof', floors: 1, g: 4.6, rise: 2.4, ov: 0.4, solidParts: true,
    lower: { mat: 'brickRed', h: 1.2, trim: 'fascia' }, win: { w: 1.6, h: 1.6, bay: 4.5, sill: 1.0, gsill: 1.0, frame: 'bronze', cols: 2, edge: 2 },
    faces: (f) => (S(f) ? 'shop' : N(f) ? 'blank' : 'punch'), entries: [{ dir: 'S', at: 0.5, w: 2.4, h: 2.7, cdep: 2.0, cmat: 'awnGreen' }],
    extra: ({ K, B, parts }) => { const f = facesOf(K, parts[0].ring, N)[0]; if (f) bays(K, B, f, 2, 3.4, 3.4, { m0: 5, m1: 14 }); } },
  // JL Records: long one-storey metal shed, shop end to the south
  { id: 'way/283273619', name: 'JL Records', ring: obb('way/283273619'), wall: 'sidingGrey', roof: 'gable', roofMat: 'metalRoof', floors: 1, g: 4.2, rise: 1.8, ov: 0.35, solidParts: true,
    win: { w: 1.4, h: 1.4, bay: 6, sill: 1.0, gsill: 1.0, frame: 'frame', cols: 1, edge: 3 },
    faces: (f) => (S(f) ? 'shop' : 'punch'), entries: [{ dir: 'S', at: 0.5, w: 2.0, h: 2.6, cdep: 1.4, cmat: 'awning' }, { dir: 'W', at: 0.3, w: 1.0, h: 2.2, kind: 'door', canopy: false }] },
  // Levee strip (Levee Laundry & Tan and neighbours): one-storey brick strip, shop fronts and awnings to the parking on the south
  { id: 'way/283273600', name: 'Levee Laundry & Tan', ring: obb('way/283273600'), wall: 'brickTan', floors: 1, g: 4.4, ph: 1.2, solidParts: true, cornice: { h: 0.35, o: 0.2, mat: 'stone' },
    win: { w: 1.2, h: 1.2, bay: 6, sill: 1.4, gsill: 1.4, frame: 'frame', edge: 3 },
    faces: (f) => (S(f) ? 'shop' : 'blank'), entries: [AWN('S', 0.14), { ...AWN('S', 0.38), cmat: 'awning' }, AWN('S', 0.62), { ...AWN('S', 0.86), cmat: 'awnGreen' }] },
  // CrossFit: one-storey grey metal box, roll-up doors to the lot on the east
  { id: 'way/230052559', name: 'CrossFit', ring: obb('way/230052559'), wall: 'panelGrey', floors: 1, g: 5.0, ph: 0.6, solidParts: true, cornice: { h: 0.3, o: 0.1, mat: 'coping' },
    faces: () => 'blank', entries: [{ dir: 'E', at: 0.15, w: 1.8, h: 2.5, cdep: 1.2 }],
    extra: ({ K, B, parts }) => { const f = facesOf(K, parts[0].ring, E)[0]; if (f) bays(K, B, f, 3, 3.6, 3.6, { m0: 9, m1: 3 }); } },
  // Riverside Skating Center: one-storey brick lodge under brown hip roofs (main range and the north wing)
  { id: 'way/547374963', name: 'Riverside Skating Center', wall: 'brickBrown', roof: 'hip', roofMat: 'brownRoof', floors: 1, g: 4.0, rise: 2.6, ov: 0.6, solidParts: true,
    win: { w: 1.4, h: 1.5, bay: 3.4, sill: 0.9, frame: 'white', cols: 2, edge: 1.2 },
    parts: [
      { ring: [[1274.6, 715.1], [1293.4, 723.6], [1297.7, 714.1], [1278.9, 705.6]], entries: [{ dir: 'W', at: 0.5, w: 2.0, h: 2.6, cdep: 1.8, cmat: 'brownTrim', posts: true }] },
      { ring: [[1283.6, 707.0], [1291.1, 710.4], [1295.1, 702.2], [1287.2, 698.6]], rise: 2.3, entries: [] },
    ] },
];

const M = coverModule({
  ID, view: { x: 1150, z: 600, yaw: 3.1 }, specs, clusterR: 140, pave: true, /* lots and aprons from tools/alt-dorms-north-pave.py */
  mats: () => ({
    beige: std({ color: 0xcdb895, roughness: 0.95, emissive: 0x2a2014, emissiveIntensity: 1 }),
    brownRoof: std({ color: 0x5c4434, roughness: 0.9 }),
    brownTrim: std({ color: 0x5a4232, roughness: 0.7 }),
    coping: std({ color: 0xcfcac0, roughness: 0.8 }),
    awnRed: std({ color: 0x8e2a24, roughness: 0.85 }),
    awnGreen: std({ color: 0x2f5a3a, roughness: 0.85 }),
  }),
});
export const lod = M.lod;
export const build = M.build;
export const plans = M.plans;
