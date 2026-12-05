// alt/dorms-north: storefront signs along State Street, Chauncey and the Village (Harry's, Von's, Target, McDonald's, ...).
// Decals only: one atlas (public/campus/hifi/dn-signage/atlas.webp, built by tools/alt-dorms-north-signs.py, cells in
// data/alt-dorms-north-signs.json), quads ~2 cm proud of the face each building actually draws:
//  - 'cover': the dn-cover-* modules (their exported plans; local y from the same floor level the kit uses). Shop faces carry
//    a dark sign band (g-0.85 .. g-0.25, 0.12 proud), so band signs sit on it at 0.14;
//  - 'mass': the generic ctx-massing walls, which run one quad per edge of the zone collider ring on the lifted base;
//  - 'ring': context's ctx-b-rise podium (its ring copied here, base = the apt kit's median of the ring heights).
//  - 'roof': a two-sided board on posts above a massing roof (the Triple XXX roof sign);
//  - 'pylon': a free-standing pole with a two-sided logo panel and board (the McDonald's arches pylon, the only collider).
// Sizes are the real fascia sizes from the photos (channel letters ~0.6-1.2 m tall, anchors 5-9 m wide); every atlas cell has
// a 6 px edge-extruded gutter so mips do not bleed. One merged mesh per block (one material, one draw), blocks hidden beyond
// BLOCK_HIDE m. Night: lib/glass.js nightSign (shared KG_NIGHT uniform, dim; the owner wants night dark), scaled per vertex by
// aSignK: 1 for the small signs, BIG for the anchor logos (still well under the lit shop windows).
import { BoxGeometry, BufferAttribute, BufferGeometry, FrontSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, TextureLoader } from 'three';
import { terrainOf } from './lib/alt-dorms-north-kit.js';
import { orient, rectOf, area2 } from './lib/alt-dorms-north-cover.js';
import { nightSign } from './lib/glass.js';
import { plans as DOWNTOWN } from './dn-cover-downtown.js';
import { plans as RIVER } from './dn-cover-riverfront.js';
import { plans as FRINGE, CANOPY } from './dn-cover-fringe.js';
import CELLS from './data/alt-dorms-north-signs.json';

const ID = 'dn-signage', BLOCK_HIDE = 330, NIGHT_K = 0.35, BIG = 1.7;
// ctx-b-rise.js footprint (north wing ring, same point order), for Raising Cane's on the podium's north face
const RP = [[599.2, 504.6], [597.9, 508.5], [596.5, 508.1], [590.6, 516], [631.4, 549.6], [643.6, 533], [636, 526.2], [656, 503], [649.8, 497.4], [652.5, 492.5], [645.6, 487.7], [625.8, 513.5], [630.9, 517.6], [628.7, 520.2], [622.3, 515.2], [617.3, 510.9], [618.9, 506.1], [628.1, 478.1], [622.4, 476], [621.8, 478], [617.2, 476.7], [616.9, 477.5], [609, 475], [608.1, 478.1], [606.3, 477.5], [604.2, 484.1], [605.8, 484.6], [605, 487], [603.5, 486.5], [597.9, 504.2]];
const RR = (...ix) => ix.map((i) => RP[i]);
const RISE = [RR(1, 0, 29, 28, 27, 26, 25, 24, 23, 22, 21, 20, 19, 18, 17, 16, 15), RR(2, 3, 4, 5, 6, 13, 14, 15, 1), RR(6, 7, 8, 9, 10, 11, 12, 13), RR(10, 11, 12, 13, 14, 15, 16, 17)];

const S = [0, 1], N = [0, -1], E = [1, 0], W = [-1, 0];
// Speedway canopy deck outline (dn-cover-fringe draws it: centre, long axis a, half sizes hl / hw, deck from h to h + dep)
const CANOPY_RING = (() => { const { c, a, hl, hw } = CANOPY, cs = Math.cos(a), sn = Math.sin(a); return [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([u, v]) => [c[0] + cs * u - sn * v, c[1] + sn * u + cs * v]); })();
const DT = { kind: 'cover', plans: DOWNTOWN }, band = { band: true }, big = { big: true };
// sign table. at: OSM POI (or the spot on the frontage) used to pick the face (nearest among faces whose normal is within ~45 deg
// of dir) and the position along it; y0/h in m above the building's own floor / base; o = offset from the face. band signs sit
// centred on the kit's shop sign band (h = letter height); big = anchor logo (brighter at night)
export const SIGNS = [
  // block 'west': State St west of Northwestern, Northwestern Ave
  { b: 'west', cell: 'harrys', ...DT, id: 'way/116427236', dir: W, at: [420.4, 387.4], y0: 3.1, h: 1.1, o: 0.02, ...big }, // painted wall sign, Harry's Chocolate Shop
  { b: 'west', cell: 'harrysblade', ...DT, id: 'way/116427236', dir: N, at: [421.9, 377.4], y0: 3.0, h: 2.8, blade: [0.15, 0.85], ...big },
  { b: 'west', cell: 'vons', ...DT, id: 'way/116427236', dir: N, at: [445, 378.4], ...band, h: 1.1, ...big },
  { b: 'west', cell: 'madmush', ...DT, id: 'way/116427224', dir: S, at: [430, 357.5], ...band, h: 0.75 },
  { b: 'west', cell: 'target', ...DT, id: 'dn/muinzer', dir: S, at: [490, 359.2], ...band, h: 0.9, ...big },
  { b: 'west', cell: 'target', ...DT, id: 'dn/muinzer', dir: E, at: [502.5, 351], ...band, h: 1.1, ...big },
  { b: 'west', cell: 'greyhouse', ...DT, id: 'way/71497514', dir: S, at: [526, 361], ...band, h: 0.7 },
  { b: 'west', cell: 'einstein', ...DT, id: 'way/71497505', dir: E, at: [502.5, 243.5], y0: 3.0, h: 0.6, o: 0.02, mid: true },
  { b: 'west', cell: 'jj', kind: 'mass', id: 'way/116427223', dir: [0.16, -0.99], at: [481, 381], y0: 3.7, h: 0.7 },
  { b: 'west', cell: 'potbelly', kind: 'mass', id: 'way/107141384', dir: E, at: [505, 304], y0: 4.3, h: 0.9, mid: true },
  { b: 'west', cell: 'panda', kind: 'mass', id: 'way/71497488', dir: W, at: [524.5, 289.5], y0: 4.1, h: 0.8, mid: true },
  // block 'chauncey': State St east of Northwestern, Chauncey Ave, Rise
  { b: 'chauncey', cell: 'ampm', ...DT, id: 'way/116427239', dir: S, at: [577, 363], ...band, h: 0.8 },
  { b: 'chauncey', cell: 'maru', ...DT, id: 'way/302408404', dir: W, at: [613.5, 306], ...band, h: 0.7 },
  { b: 'chauncey', cell: 'fiesta', ...DT, id: 'way/302408404', dir: W, at: [613.3, 322], ...band, h: 0.7 },
  { b: 'chauncey', cell: 'noodles', ...DT, id: 'way/302408404', dir: W, at: [612.8, 350], ...band, h: 0.7 },
  { b: 'chauncey', cell: 'noodles', ...DT, id: 'way/302408404', dir: S, at: [622.3, 364.6], y0: 3.0, h: 0.75, o: 0.02, mid: true },
  { b: 'chauncey', cell: 'chase', kind: 'mass', id: 'way/116427263', dir: [-0.52, 0.85], at: [541, 389.5], y0: 4.0, h: 0.8 },
  { b: 'chauncey', cell: 'chipotle', kind: 'mass', id: 'way/71497490', dir: [-0.51, 0.86], at: [578, 413], y0: 4.0, h: 0.8, mid: true },
  { b: 'chauncey', cell: 'chipotle', kind: 'mass', id: 'way/71497490', dir: E, at: [592.4, 404.4], y0: 4.0, h: 0.8, mid: true },
  // on the podium's west face toward Chauncey Ave (the north face sits below the State St walk behind its street trees)
  { b: 'chauncey', cell: 'canes', kind: 'ring', ring: RISE[0], rings: RISE, dir: [-0.95, -0.3], at: [601.5, 492], y0: 8.3, h: 0.9, o: 0.04 },
  // block 'village': the Triple XXX / McDonald's corner (State, Salisbury, Littleton)
  { b: 'village', cell: 'triplexxx', kind: 'mass', id: 'way/116427250', dir: W, at: [725, 505.5], y0: 4.0, h: 0.9, mid: true, ...big },
  { b: 'village', cell: 'triplexxx', kind: 'mass', id: 'way/116427250', dir: [0.88, 0.48], at: [735, 510.5], y0: 4.0, h: 0.9, mid: true, ...big },
  // roof sign: board along State St (both faces), on two posts
  { b: 'village', cell: 'triplexxx', kind: 'roof', id: 'way/116427250', c: [729.8, 509.5], d: [0.86, 0.5], w: 8.6, lift: 2.0, ...big },
  { b: 'village', cell: 'mcd', kind: 'mass', id: 'way/116427228', dir: [-0.32, 0.95], at: [783, 528], y0: 3.8, h: 1.0, ...big },
  { b: 'village', cell: 'mcd', kind: 'mass', id: 'way/116427228', dir: [-0.95, -0.32], at: [773.6, 518.2], y0: 3.8, h: 1.0, mid: true, ...big },
  // arches pylon on the lawn between the drive-thru lane, its exit and the State St walk (clear of the street trees); panel
  // faces along State St
  { b: 'village', cell: 'mcdsq', kind: 'pylon', p: [778, 538.3], d: [0.86, 0.5], top: 8.6, panel: 2.4, board: [2.8, 0.7], ...big },
  // block 'east': Starbucks, State & Brown
  { b: 'east', cell: 'starbucks', kind: 'mass', id: 'way/116427262', dir: [-0.28, 0.96], at: [970, 636.5], y0: 2.6, h: 0.6, mid: true },
  // block 'landing': Wabash Landing (Panera on the south-end corner tower: front 0.3 proud, local y 6.1 .. 8.8)
  { b: 'landing', cell: 'panera', kind: 'cover', plans: RIVER, id: 'relation/13928949#1', part: 3, dir: S, longest: true, mid: true, y0: 7.0, h: 1.0, o: 0.32 },
  // block 'fringe' (batch 2, dn-cover-fringe): Wendy's, Speedway (store band + the canopy fascia), Boiler Upcycle
  { b: 'fringe', cell: 'wendys', kind: 'cover', plans: FRINGE, id: 'way/116427259', dir: W, mid: true, ...band, h: 0.8 },
  { b: 'fringe', cell: 'wendys', kind: 'cover', plans: FRINGE, id: 'way/116427259', dir: S, mid: true, ...band, h: 0.8 },
  { b: 'fringe', cell: 'speedway', kind: 'cover', plans: FRINGE, id: 'way/860777066', dir: W, mid: true, ...band, h: 0.7 },
  { b: 'fringe', cell: 'speedway', kind: 'rect', ring: CANOPY_RING, baseAt: CANOPY.c, dir: [-Math.cos(CANOPY.a), -Math.sin(CANOPY.a)], mid: true, y0: CANOPY.h + (CANOPY.dep - 0.55) / 2, h: 0.55, o: 0.02 },
  { b: 'fringe', cell: 'speedway', kind: 'rect', ring: CANOPY_RING, baseAt: CANOPY.c, dir: [Math.sin(CANOPY.a), -Math.cos(CANOPY.a)], mid: true, y0: CANOPY.h + (CANOPY.dep - 0.55) / 2, h: 0.55, o: 0.02 },
  { b: 'fringe', cell: 'boilerupcycle', kind: 'cover', plans: FRINGE, id: 'way/860684560', dir: S, mid: true, ...band, h: 0.7 },
  // block 'wburg': Williamsburg on the Wabash clubhouse (between the storeys of the west face) and leasing office (west face,
  // north of the entry canopy, under the eave)
  { b: 'wburg', cell: 'williamsburg', kind: 'cover', plans: FRINGE, id: 'way/283273633', dir: W, mid: true, y0: 3.5, h: 0.5, o: 0.02 },
  { b: 'wburg', cell: 'leasing', kind: 'cover', plans: FRINGE, id: 'way/349878282', dir: W, at: [1194, -275.6], y0: 2.55, h: 0.5, o: 0.02 },
];

// static LOD circle from the sign spots (the build looks the faces up)
const SPOTS = SIGNS.map((s) => s.at ?? s.baseAt ?? s.c ?? s.p ?? (s.plans.find((p) => p.s.id === s.id)?.c ?? [0, 0]));
const BB = SPOTS.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [Infinity, Infinity, -Infinity, -Infinity]);
export const lod = { defer: true, centre: [(BB[0] + BB[2]) / 2, (BB[1] + BB[3]) / 2], radius: Math.hypot(BB[2] - BB[0], BB[3] - BB[1]) / 2 + 20, hide: 1200, replaces: [] };

// faces of a ring: a, unit d (a -> b), outward n (kit convention: sg = sign(area), n = [d1 sg, -d0 sg]), L
const facesOf = (ring) => {
  const sg = area2(ring) > 0 ? 1 : -1, out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; out.push({ a, d, n: [d[1] * sg, -d[0] * sg], L });
  }
  return out;
};
const segD = (p, f) => { const t = Math.max(0, Math.min(f.L, (p[0] - f.a[0]) * f.d[0] + (p[1] - f.a[1]) * f.d[1])); return Math.hypot(f.a[0] + f.d[0] * t - p[0], f.a[1] + f.d[1] * t - p[1]); };
const pickFace = (faces, sg) => {
  const dv = sg.dir, c = faces.filter((f) => !dv || f.n[0] * dv[0] + f.n[1] * dv[1] > 0.7);
  if (!c.length) return null;
  if (sg.longest || !sg.at) return c.reduce((a, f) => (f.L > a.L ? f : a));
  return c.reduce((a, f) => (segD(sg.at, f) < segD(sg.at, a) ? f : a));
};
const ringOf = (poly) => { // ctx-massing ringOf: flat or nested -> CCW, no repeats
  const P = typeof poly === 'string' ? JSON.parse(poly) : poly, nest = Array.isArray(P[0]), n = nest ? P.length : P.length / 2, r = [];
  for (let i = 0; i < n; i++) { const p = nest ? [P[i][0], P[i][1]] : [P[2 * i], P[2 * i + 1]], q = r[r.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05) r.push(p); }
  if (r.length > 2 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 0.05) r.pop();
  return area2(r) < 0 ? r.reverse() : r;
};

export async function build(G = {}, zone = null) {
  const TT = terrainOf(G), T = G.terrain && !G.terrain.flat ? G.terrain : null;
  const cols = new Map((zone?.colliders ?? []).map((c) => [c.id, c]));
  const tex = new TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'campus/hifi/dn-signage/atlas.webp');
  tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8;
  const mat = nightSign(new MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0, alphaTest: 0.5, side: FrontSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), NIGHT_K, { attr: true });
  mat.name = 'dn_sign';
  const blocks = new Map(), missing = [], per = [], solids = [];
  const blk = (k) => { let b = blocks.get(k); if (!b) blocks.set(k, (b = { p: [], n: [], uv: [], k: [], ix: [], xs: [], zs: [] })); return b; };
  let curK = 1;
  // quad from 4 world corners (BL, BR, TR, TL as seen from outside) + uv corners; wound to face nrm
  const quad = (b, Q, nrm, UV) => {
    const e1 = [Q[1][0] - Q[0][0], Q[1][1] - Q[0][1], Q[1][2] - Q[0][2]], e2 = [Q[2][0] - Q[0][0], Q[2][1] - Q[0][1], Q[2][2] - Q[0][2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (cr[0] * nrm[0] + cr[1] * nrm[1] + cr[2] * nrm[2] < 0) { Q = [Q[0], Q[3], Q[2], Q[1]]; UV = [UV[0], UV[3], UV[2], UV[1]]; }
    const v = b.p.length / 3; for (let i = 0; i < 4; i++) { b.p.push(...Q[i]); b.n.push(...nrm); b.uv.push(...UV[i]); b.k.push(curK); b.xs.push(Q[i][0]); b.zs.push(Q[i][2]); } b.ix.push(v, v + 1, v + 2, v, v + 2, v + 3);
  };
  const cellUV = (C) => [[C[0], C[1]], [C[2], C[1]], [C[2], C[3]], [C[0], C[3]]];
  // vertical quad facing n (xz unit), centred at c (xz), width w, from yb to yt
  const face = (b, c, n, w, yb, yt, UV) => { const r = [n[1], -n[0]], L = [c[0] - r[0] * w / 2, c[1] - r[1] * w / 2], R = [c[0] + r[0] * w / 2, c[1] + r[1] * w / 2]; quad(b, [[L[0], yb, L[1]], [R[0], yb, R[1]], [R[0], yt, R[1]], [L[0], yt, L[1]]], [n[0], 0, n[1]], UV); };
  // horizontal quad (top / bottom cap) of a w x t box section centred at c, long axis d
  const cap = (b, c, d, w, t, y, up, UV) => { const n = [-d[1], d[0]], P = (u, v) => [c[0] + d[0] * u + n[0] * v, y, c[1] + d[1] * u + n[1] * v]; quad(b, [P(-w / 2, -t / 2), P(w / 2, -t / 2), P(w / 2, t / 2), P(-w / 2, t / 2)], [0, up ? 1 : -1, 0], UV); };
  // two-sided slab: faces +-n (n = d rotated), front uv on both broad faces, edge uv on the ends and caps
  const slab = (b, c, d, w, t, yb, yt, UV, EUV) => {
    const n = [-d[1], d[0]];
    for (const s of [1, -1]) { face(b, [c[0] + n[0] * s * t / 2, c[1] + n[1] * s * t / 2], [n[0] * s, n[1] * s], w, yb, yt, UV); face(b, [c[0] + d[0] * s * w / 2, c[1] + d[1] * s * w / 2], [d[0] * s, d[1] * s], t, yb, yt, EUV); }
    cap(b, c, d, w, t, yt, true, EUV); cap(b, c, d, w, t, yb, false, EUV);
  };
  // square post, half size a, axis-aligned to d
  const post = (b, c, d, a, yb, yt, UV) => slab(b, c, d, 2 * a, 2 * a, yb, yt, UV, UV);
  const riseBase = (() => { // ctx-apt-kit: median terrain height round every mass ring
    if (!T) return 0; const hs = [];
    for (const r of RISE) for (let i = 0; i < r.length; i++) { const a = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]), n = Math.max(1, Math.min(64, Math.floor(L / 2))); for (let k = 0; k < n; k++) hs.push(T.heightAt(a[0] + ((q[0] - a[0]) * k) / n, a[1] + ((q[1] - a[1]) * k) / n)); }
    hs.sort((a, b) => a - b); return hs[hs.length >> 1];
  })();

  for (const sg of SIGNS) {
    const C = CELLS[sg.cell]; if (!C) { missing.push(sg.cell + ':cell'); continue; }
    curK = sg.big ? BIG : 1;
    if (sg.kind === 'roof') { // board on posts above the massing roof
      const c = cols.get(sg.id); if (!c || !c.poly) { missing.push(sg.cell + ':' + sg.id); continue; }
      const ring = ringOf(c.poly), base = (c.baseY || 0) + (T ? T.liftBase(c.id, ring.flat()) : 0), top = base + (Number.isFinite(c.topY) ? c.topY - (c.baseY || 0) : 4);
      const B = blk(sg.b), w = sg.w, yb = top + sg.lift, yt = yb + w / C[4], PU = CELLS.pole, BU = CELLS.back;
      slab(B, sg.c, sg.d, w, 0.22, yb, yt, cellUV(C), cellUV(BU));
      for (const s of [-1, 1]) post(B, [sg.c[0] + sg.d[0] * s * (w / 2 - 0.9), sg.c[1] + sg.d[1] * s * (w / 2 - 0.9)], sg.d, 0.08, top - 0.2, yb + 0.1, cellUV(PU));
      per.push([sg.cell + ':roof', sg.id, sg.c[0], sg.c[1], Math.round(yb * 100) / 100, Math.round(w * 100) / 100, Math.round((yb - base) * 100) / 100]);
      continue;
    }
    if (sg.kind === 'pylon') { // pole + two-sided logo panel + board; the pole is a solid
      const g = TT.t ? TT.h(sg.p[0], sg.p[1]) : 0, B = blk(sg.b), PU = CELLS.pole, BU = CELLS.back, a = 0.18;
      const pt = g + sg.top, pb = pt - sg.panel, [bw, bh] = sg.board, bt = pb - 0.35, bb = bt - bh;
      post(B, sg.p, sg.d, a, g - 0.3, pb + 0.05, cellUV(PU));
      slab(B, sg.p, sg.d, sg.panel, 0.3, pb, pt, cellUV(C), cellUV(BU));
      slab(B, sg.p, sg.d, bw, 0.2, bb, bt, cellUV(CELLS.mcd), cellUV(BU));
      const sq = [[-a, -a], [a, -a], [a, a], [-a, a]].map(([u, v]) => [sg.p[0] + sg.d[0] * u - sg.d[1] * v, sg.p[1] + sg.d[1] * u + sg.d[0] * v]);
      solids.push({ poly: sq, baseY: g - 0.3, topY: pt, surface: 'metal' });
      per.push([sg.cell + ':pylon', 'pylon', sg.p[0], sg.p[1], Math.round(g * 100) / 100, sg.panel, sg.top]);
      continue;
    }
    let faces, base, y0 = sg.y0, h = sg.h, o = sg.o ?? 0.02, margin = 0.3, wallH = Infinity;
    if (sg.kind === 'cover') {
      const p = sg.plans.find((q) => q.s.id === sg.id); if (!p) { missing.push(sg.cell + ':' + sg.id); continue; }
      const pt = p.parts[sg.part ?? 0];
      faces = facesOf(pt.roof === 'hip' || pt.roof === 'gable' ? rectOf(orient(pt.ring)) : pt.ring);
      base = (TT.t ? TT.pct(p.ring, p.s.flPct ?? 0.6) : 0) + (p.s.flUp ?? 0.25);
      if (sg.band) { const g = pt.g ?? (pt.storey ?? 3.3) + 0.4; o = 0.14; margin = 0.75; if (sg.h) { h = sg.h; y0 = g - 0.55 - h / 2; } else { y0 = g - 0.8; h = 0.5; } }
    } else if (sg.kind === 'mass') {
      const c = cols.get(sg.id); if (!c || !c.poly) { missing.push(sg.cell + ':' + sg.id); continue; }
      const ring = ringOf(c.poly); faces = facesOf(ring);
      base = (c.baseY || 0) + (T ? T.liftBase(c.id, ring.flat()) : 0);
      if (Number.isFinite(c.topY)) wallH = c.topY - (c.baseY || 0); // massing wall top (eave for pitched roofs)
    } else if (sg.kind === 'rect') { faces = facesOf(sg.ring); base = TT.t ? TT.h(sg.baseAt[0], sg.baseAt[1]) : 0; }
    else { faces = facesOf(sg.ring); base = riseBase; }
    const f = pickFace(faces, sg); if (!f) { missing.push(sg.cell + ':face'); continue; }
    const asp = C[4];
    let w = h * asp;
    if (!sg.blade && w > f.L - 2 * margin) { const k = (f.L - 2 * margin) / w; w *= k; y0 += (h - h * k) / 2; h *= k; }
    if (y0 + h > wallH - 0.3) y0 = Math.max(0.6, wallH - 0.3 - h); // keep the board under the parapet / eave
    const half = sg.blade ? 0.3 : w / 2;
    let s = sg.mid || !sg.at ? f.L / 2 : (sg.at[0] - f.a[0]) * f.d[0] + (sg.at[1] - f.a[1]) * f.d[1];
    s = Math.max(half + margin, Math.min(f.L - half - margin, s));
    const P = (oo) => [f.a[0] + f.d[0] * s + f.n[0] * oo, f.a[1] + f.d[1] * s + f.n[1] * oo];
    const yb = base + y0, yt = yb + h, B = blk(sg.b);
    const [u0, v0, u1, v1] = C;
    if (sg.blade) { // two-sided board standing out from the face, text running down (rotated 90 deg clockwise)
      const p0 = P(sg.blade[0]), p1 = P(sg.blade[1]);
      for (const m of [[f.d[0], f.d[1]], [-f.d[0], -f.d[1]]]) {
        const r = [m[1], -m[0]], k0 = p0[0] * r[0] + p0[1] * r[1], k1 = p1[0] * r[0] + p1[1] * r[1], L = k0 < k1 ? p0 : p1, R = k0 < k1 ? p1 : p0, e = 0.004;
        const at = (q, y) => [q[0] + m[0] * e, y, q[1] + m[1] * e];
        quad(B, [at(L, yb), at(R, yb), at(R, yt), at(L, yt)], [m[0], 0, m[1]], [[u1, v0], [u1, v1], [u0, v1], [u0, v0]]);
      }
    } else {
      const c = P(o), r = [f.n[1], -f.n[0]], L = [c[0] - r[0] * w / 2, c[1] - r[1] * w / 2], R = [c[0] + r[0] * w / 2, c[1] + r[1] * w / 2];
      quad(B, [[L[0], yb, L[1]], [R[0], yb, R[1]], [R[0], yt, R[1]], [L[0], yt, L[1]]], [f.n[0], 0, f.n[1]], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    }
    per.push([sg.cell, sg.id ?? 'rise', Math.round(P(0)[0] * 10) / 10, Math.round(P(0)[1] * 10) / 10, Math.round(yb * 100) / 100, Math.round(w * 100) / 100, Math.round(y0 * 100) / 100]);
  }
  if (missing.length) console.warn('[dn-signage] skipped', missing.join(', '));

  const root = new Group(); root.name = ID;
  const list = [];
  for (const [k, b] of blocks) {
    if (!b.ix.length) continue;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(b.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(b.n), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(b.uv), 2));
    g.setAttribute('aSignK', new BufferAttribute(new Float32Array(b.k), 1));
    g.setIndex(b.ix); g.computeBoundingSphere();
    const m = new Mesh(g, mat); m.name = 'dn_signs_' + k; m.castShadow = false; m.receiveShadow = true;
    const xs = b.xs, zs = b.zs, c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2], rad = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2;
    root.add(m); list.push({ k, m, c, rad, tris: b.ix.length / 3 });
  }
  // per-block distance hide (the loader hides the whole group only beyond lod.hide from the module circle)
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.onBeforeRender = (r, sc, cam) => { for (const l of list) l.m.visible = Math.hypot(cam.position.x - l.c[0], cam.position.z - l.c[1]) < BLOCK_HIDE + l.rad; };
  root.add(pump);
  const tris = list.reduce((a, l) => a + l.tris, 0);
  return {
    id: ID, group: root, solids, boxes: [], terrainAware: true, update() {},
    view: { x: 600, z: 380, yaw: 0 },
    stats: { tris, draws: list.length, signs: per.length, blocks: list.map((l) => [l.k, l.tris]), missing, per },
  };
}
