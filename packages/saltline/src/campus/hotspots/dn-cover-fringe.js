// alt/dorms-north coverage, batch 2 ("the cheap seven"): small stand-alone buildings round the edges of the team area.
//  - Wendy's (East State St, by the Starbucks): one-storey fast food, flat roof with a dark parapet, shop glass on the lot (west)
//    and street (south) sides; drive-through lane round it.
//  - Speedway (Brown St / River Rd): one-storey convenience store plus its fuel canopy and two pump islands. The canopy is not in
//    OSM: placed from the Esri aerial (light gridded square west of the store, ~19 x 20 m, turned ~30 deg).
//  - Boiler Upcycle (309 Brown St, alumni-run reuse / repurposed goods shop): one-storey metal-clad box, flat roof, glass on the south (lot) face.
//  - Williamsburg on the Wabash: the clubhouse (two storeys, hipped grey shingle roof) and the leasing office (one storey, hipped).
//  - Happy Hollow Park: shelter 1 and shelter East, open timber picnic shelters (posts, gabled roof, concrete slab, tables).
// Footprints are the OSM ways (data/alt-dorms-north-cover.json); heights from the cover data, roofs and the canopy from the aerial.
// No free photos of these, so walls are generic. Shop signs are decals in dn-signage.js.
import { std } from './lib/common.js';
import { coverModule, orient, simp, DATA } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-fringe';

const S = (f) => f.n[1] > 0.6, W = (f) => f.n[0] < -0.6, N = (f) => f.n[1] < -0.6;
// Speedway fuel canopy (world): centre, long axis, half sizes, clear height
export const CANOPY = { c: [1002.4, 697.5], a: Math.PI / 6, hl: 9.5, hw: 10, h: 4.9, dep: 1.0 };

// open picnic shelter on a slab: posts round the edge, timber gable roof (drawn in extra; the plan has no walls)
const shelter = (extra = {}) => ({
  parts: [], solidParts: true, plant: false, shrubs: false, ...extra,
  extra: (ctx) => {
    const { K, B, ring } = ctx, o = orient(ring), a = Math.atan2(o.d[1], o.d[0]);
    const at = (u, v) => o.P(u, v), hl = o.hl, hw = o.hw, eave = 2.75, rise = Math.min(2.4, hw * 0.55);
    const sl = [at(-hl + 0.15, -hw + 0.15), at(hl - 0.15, -hw + 0.15), at(hl - 0.15, hw - 0.15), at(-hl + 0.15, hw - 0.15)];
    K.prism(B.cconc, sl, ctx.yLow, 0.12, 0.5, 0.5);
    const n = Math.max(2, Math.round((2 * hl - 1.2) / 3.6) + 1), pu = hl - 0.7, pv = hw - 0.7, posts = [];
    for (let i = 0; i < n; i++) for (const sd of [-1, 1]) { const u = -pu + (2 * pu * i) / (n - 1), p = at(u, sd * pv); posts.push(p); K.obox(B.timber, p[0], p[1], a, 0.13, 0.13, 0, eave); }
    for (const sd of [-1, 1]) { const p = at(0, sd * pv); K.obox(B.timber, p[0], p[1], a, pu + 0.25, 0.1, eave - 0.3, eave); } // eave beams
    for (let i = 0; i < n; i++) { const p = at(-pu + (2 * pu * i) / (n - 1), 0); K.obox(B.timber, p[0], p[1], a, 0.08, pv + 0.1, eave - 0.25, eave - 0.05); } // tie beams
    const hb = hl - 0.25, wb = hw - 0.35, ridge = eave + rise;
    K.bar([at(-hb, 0), at(hb, 0)], wb * 2, eave, ridge, { ends: ['gable', 'gable'], roof: 'shingle', soffit: 'timber', gableBuf: 'timber', ov: 0.35, gov: 0.25, wallFn: () => {} });
    for (const sd of [-1, 1]) { // ceiling under each roof plane (the roof quads face up only)
      let q = [[...at(-hb, sd * wb)], [...at(hb, sd * wb)], [...at(hb, 0)], [...at(-hb, 0)]].map(([x, z], i) => [x, i < 2 ? eave - 0.04 : ridge - 0.04, z]);
      const ny = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]); if (ny > 0) q = [q[1], q[0], q[3], q[2]];
      B.timber.q(...q, 1, 1);
    }
    const nt = Math.max(1, Math.min(4, Math.floor((2 * hl - 1) / 4))); // picnic tables
    for (let i = 0; i < nt; i++) { const u = -hl + 2 * hl * (i + 0.5) / nt, p = at(u, 0); K.obox(B.wood, p[0], p[1], a + Math.PI / 2, 0.9, 0.38, 0.72, 0.78); for (const sd of [-1, 1]) { const q = at(u, sd * 0.7); K.obox(B.wood, q[0], q[1], a + Math.PI / 2, 0.9, 0.14, 0.42, 0.47); } K.obox(B.metal, p[0], p[1], a + Math.PI / 2, 0.75, 0.05, 0, 0.72); }
    extra.posts = posts;
  },
  extraSolids: [], // posts are added per plan below (world rings, local y)
});

const specs = [
  // Wendy's: brown stone-look base, tan upper band, glass to the lot and to State St
  { id: 'way/116427259', wall: 'brickTan', g: 4.4, floors: 1, ph: 1.2, base: 0.5, lower: { mat: 'brickDark', h: 1.2, trim: 'coping' }, cornice: { h: 0.35, o: 0.15, mat: 'brownTrim' },
    faces: (f) => ((W(f) || S(f)) && f.L > 6 ? 'shop' : 'blank'), entries: [{ dir: 'W', at: 0.3, w: 2.0, h: 2.6, cdep: 1.2, cmat: 'brownTrim' }, { dir: 'S', at: 0.5, w: 2.0, h: 2.6, cdep: 1.2, cmat: 'brownTrim' }] },
  // Speedway: white panel box, red band, glass front facing the pumps (west) and north; canopy + islands in extra
  { id: 'way/860777066', wall: 'panelWhite', g: 4.2, floors: 1, ph: 1.0, base: 0.4, cornice: { h: 0.5, o: 0.1, mat: 'svRed' },
    faces: (f) => ((W(f) || N(f)) && f.L > 6 ? 'shop' : 'blank'), entries: [{ dir: 'W', at: 0.5, w: 2.0, h: 2.6, canopy: false }],
    extra: (ctx) => {
      const { K, B, gl } = ctx, C = CANOPY, a = C.a, cs = Math.cos(a), sn = Math.sin(a), at = (u, v) => [C.c[0] + cs * u - sn * v, C.c[1] + sn * u + cs * v];
      const g0 = gl(C.c[0], C.c[1]), y0 = g0 + C.h, y1 = y0 + C.dep;
      K.obox(B.svWhite, C.c[0], C.c[1], a, C.hl, C.hw, y0, y1); // deck (obox closes the underside when above ground)
      for (const [u, v, L, isU] of [[0, -C.hw, C.hl, true], [0, C.hw, C.hl, true], [-C.hl, 0, C.hw, false], [C.hl, 0, C.hw, false]]) { // red stripe round the fascia
        const p = at(u, v); K.obox(B.svRed, p[0], p[1], a, isU ? L + 0.03 : 0.03, isU ? 0.03 : L + 0.03, y0 + 0.12, y0 + 0.36);
      }
      for (const v of [-4.2, 4.2]) {
        for (const u of [-5.8, 5.8]) { const p = at(u, v); K.obox(B.svWhite, p[0], p[1], a, 0.3, 0.3, gl(p[0], p[1]) - 0.3, y0); }
        const p = at(0, v); K.obox(B.cconc, p[0], p[1], a, 6.6, 0.7, gl(p[0], p[1]) - 0.3, gl(p[0], p[1]) + 0.18); // island curb
        for (const u of [-2.6, 2.6]) { const q = at(u, v), gq = gl(q[0], q[1]) + 0.18; K.obox(B.svPump, q[0], q[1], a, 0.55, 0.32, gq, gq + 1.75); K.obox(B.svRed, q[0], q[1], a, 0.56, 0.33, gq + 1.45, gq + 1.75); }
      }
      // lights under the deck
      for (const u of [-6, -2, 2, 6]) for (const v of [-6, 0, 6]) { const p = at(u, v); K.obox(B.lamp, p[0], p[1], a, 0.45, 0.45, y0 - 0.03, y0); }
    },
    // canopy columns and dispensers as solids (local y; ground under the canopy is ~ floor level)
    extraSolids: (() => {
      const C = CANOPY, cs = Math.cos(C.a), sn = Math.sin(C.a), sq = (u, v, hu, hv) => [[u - hu, v - hv], [u + hu, v - hv], [u + hu, v + hv], [u - hu, v + hv]].map(([a, b]) => [C.c[0] + cs * a - sn * b, C.c[1] + sn * a + cs * b]);
      const out = [];
      for (const v of [-4.2, 4.2]) { for (const u of [-5.8, 5.8]) out.push({ poly: sq(u, v, 0.3, 0.3), topY: C.h - 0.25, surface: 'concrete' }); for (const u of [-2.6, 2.6]) out.push({ poly: sq(u, v, 0.55, 0.32), topY: 1.7, surface: 'metal' }); }
      return out;
    })() },
  // Boiler Upcycle: corrugated grey metal box
  { id: 'way/860684560', wall: 'panelGrey', g: 4.4, floors: 1, ph: 0.6, base: 0.3, cornice: { h: 0.25, o: 0.08, mat: 'coping' },
    faces: (f) => (S(f) && f.L > 6 ? 'shop' : 'blank'), entries: [{ dir: 'S', at: 0.5, w: 2.0, h: 2.6, cdep: 1.2 }, { dir: 'N', at: 0.3, w: 1.8, h: 2.4, canopy: false }] },
  // Williamsburg on the Wabash clubhouse: two storeys, tan siding over a brick base, hipped grey shingle roof
  { id: 'way/283273633', name: 'Williamsburg Clubhouse', wall: 'sidingTan', lower: { mat: 'brickRed', h: 1.0, trim: 'stone' }, roof: 'hipish', roofMat: 'shingle', rise: 2.6, ov: 0.5, pitch: 0.5,
    g: 3.4, storey: 3.0, floors: 2, base: 0.4, win: { w: 1.1, h: 1.5, bay: 3.0, sill: 0.9, frame: 'white', cols: 2, rows: [0.5], edge: 1.0 },
    entries: [{ dir: 'road', w: 2.0, h: 2.6, kind: 'glass', cdep: 1.6, cmat: 'fascia', posts: true }] },
  // leasing office: one storey, same materials
  { id: 'way/349878282', name: 'Williamsburg Leasing Office', wall: 'sidingTan', lower: { mat: 'brickRed', h: 1.0, trim: 'stone' }, roof: 'hipish', roofMat: 'shingle', rise: 2.4, ov: 0.5, pitch: 0.5,
    g: 3.4, floors: 1, base: 0.4, win: { w: 1.4, h: 1.6, bay: 3.2, sill: 0.8, frame: 'white', cols: 2, edge: 1.0 },
    entries: [{ dir: 'W', at: 0.5, w: 2.0, h: 2.6, kind: 'glass', cdep: 1.8, cmat: 'fascia', posts: true }] },
  // Happy Hollow Park shelters
  { id: 'way/673013634', name: 'Happy Hollow Shelter East', ...shelter() },
  { id: 'way/673008965', name: 'Happy Hollow Shelter 1', ...shelter() },
];
// shelter posts as solids (computed from the same rings as extra draws them; local y)
for (const s of specs) if (s.parts && !s.parts.length) {
  const o = orient(simp(DATA[s.id].p)), n = Math.max(2, Math.round((2 * o.hl - 1.2) / 3.6) + 1), pu = o.hl - 0.7, pv = o.hw - 0.7;
  for (let i = 0; i < n; i++) for (const sd of [-1, 1]) { const u = -pu + (2 * pu * i) / (n - 1), v = sd * pv; s.extraSolids.push({ poly: [o.P(u - 0.13, v - 0.13), o.P(u + 0.13, v - 0.13), o.P(u + 0.13, v + 0.13), o.P(u - 0.13, v + 0.13)], topY: 2.75, surface: 'wood' }); }
}

const M = coverModule({
  ID, view: { x: 1000, z: 600, yaw: 0 }, specs, clusterR: 120,
  mats: () => ({
    brownTrim: std({ color: 0x5a4232, roughness: 0.7 }),
    coping: std({ color: 0xbdb6a8, roughness: 0.8 }),
    svWhite: std({ color: 0xeeeeea, roughness: 0.6, emissive: 0x202020, emissiveIntensity: 1 }),
    svRed: std({ color: 0xc8202a, roughness: 0.5 }),
    svPump: std({ color: 0xd9d9d6, roughness: 0.45, metalness: 0.3 }),
  }),
});
export const lod = M.lod;
export const build = M.build;
export const plans = M.plans;
