// Frieda Parker Hall (OSM way/886353320, old name Griffin Residence Hall North; Mackey Mitchell Architects + MSKTD, opened 2020,
// renamed 2021 for Frieda Parker Jefferson). On N. Russell Street, north of Winifred Parker Hall (module `tss`).
// build(G, zone) -> { id, group, solids, view, update, stats }. alt/fields-corec hero module (refs: reference/alt/frieda-parker/*).
// Form (photos: Plenary frontal from Russell St, Purdue news from the SE, Mackey Mitchell breezeway, Purdue "Parker halls" walk; aerial):
//   6 storeys of red-brown brick over a glazed ground floor of shops and lounges (Chick-fil-A and Jersey Mike's face Russell St) under a
//   projecting white precast fascia. Upper rooms: single white-framed windows with an awning light and precast sills; precast belt at the
//   6th-floor sills; light cornice. On Russell: an E-shaped plan split by a ground-floor breezeway; above it a five-storey glass bridge
//   (2nd floor glazing recessed under a white fascia, 3rd-5th flush white-mullioned glass, 6th set back) beside the entrance tower, a
//   white-framed blue glass lantern with a deep white cap, rising ~2.4 m above the parapet, entrance doors between round white columns.
//   The breezeway's west mouth is flanked by a cream precast block with blue glass columns (Parker halls photo).
// m: measured (OSM ring, aerial, photo pixel ratios against the 6 levels); g: guessed (west and north faces are not photographed).
// The LiDAR predates the building (2018), so heights come from the photos: ground 4.7 m, rooms 3.1 m, parapet 0.7 m.
import { std } from './lib/common.js';
import { farTex, pbr } from './lib/g5-farwest-kit.js';
import { glassT, hallKit, panelTex, pgGlass, signTex } from './lib/alt-fields-corec-halls.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/frieda-parker.json';

const G1 = 4.7, ST = 3.1, FLs = [4.7, 7.8, 10.9, 14.0, 17.1], ROOF = 20.2, TOP = 20.9, TT = 23.3; // m: photos (6 levels, tall shop floor)
const FASC = [4.0, 4.7]; // m: plenary photo: white precast fascia over the shopfronts
// facade ring: OSM way/886353320 with sub-metre jogs dropped (m)
const FR = [[-464.7, -159.4], [-445.3, -159.4], [-445.4, -123.2], [-442.4, -122.5], [-444.3, -113.9], [-448.9, -115.0], [-450.2, -109.0], [-450.9, -105.6],
  [-445.3, -105.6], [-445.7, -60.8], [-453.6, -60.8], [-453.6, -60.3], [-457.3, -60.3], [-457.3, -62.9], [-462.7, -63.0], [-462.6, -94.3], [-463.2, -94.4],
  [-463.2, -105.5], [-457.6, -105.6], [-457.6, -115.1], [-492.7, -115.2], [-492.7, -113.1], [-503.1, -113.2], [-503.2, -133.1], [-462.7, -133.0],
  [-462.7, -148.9], [-464.7, -149.0]];
const TOWER = [[-448.9, -115.0], [-444.3, -113.9], [-442.4, -122.5], [-445.4, -123.2]];
const BRIDGE = [[-457.6, -105.6], [-450.9, -105.6], [-450.2, -109.0], [-448.9, -115.0], [-457.6, -115.1]]; // m: breezeway under the bridge
// solids: the two blocks either side of the breezeway (it stays walkable) + its columns
const SOL_S = [[-463.2, -105.5], [-450.9, -105.6], [-445.3, -105.6], [-445.7, -60.8], [-453.6, -60.8], [-453.6, -60.3], [-457.3, -60.3], [-457.3, -62.9],
  [-462.7, -63.0], [-462.6, -94.3], [-463.2, -94.4]];
const SOL_N = [[-457.6, -115.1], [-448.9, -115.0], [-444.3, -113.9], [-442.4, -122.5], [-445.4, -123.2], [-445.3, -159.4], [-464.7, -159.4], [-464.7, -149.0],
  [-462.7, -148.9], [-462.7, -133.0], [-503.2, -133.1], [-503.1, -113.2], [-492.7, -113.1], [-492.7, -115.2]];
const SB = [1 / 1.9, 1 / 0.95];
const C = [-470, -112];
// ground-floor storefronts look into the room-kit interior: no fake room box behind the glass (furn 'none' keeps the rng draws)
const GI = { floor: false, ceilQ: false, back: false, ends: [false, false], furn: 'none' };

export async function build(G, zone) {
  const K = hallKit('frieda-parker', {
    brick: pbr('bricks085', { color: 0xb47c6c, ns: 0.9 }), // m: photos: deep red-brown brick, darker than Krach
    glass: pgGlass({ room: [3.3, ST, 4.2], base: G1, lit: 0.5, seed: 23, blinds: 0.7 }),
    farW: std({ map: farTex({ wall: '#6a3a30', win: '#3a4652', frame: '#d8d6d0', bay: 3.3, storey: ST, ww: 1.2, wh: 1.7, sill: 0.8 }), roughness: 0.9 }),
    sign: std({ map: signTex([['FRIEDA PARKER HALL', 0.2, 0.42, 'Helvetica, Arial, sans-serif'], ['PURDUE UNIVERSITY RESIDENCES', 0.09, 0.75]], { w: 512, h: 200, fg: '#f2f2ee', bg: '#1d1e21', bar: '#c9a44a' }), roughness: 0.6 }),
    panelW: std({ map: panelTex({ col: '#dcd8cc', joint: '#b2ada0', pw: 1.5, ph: 0.75 }), roughness: 0.6 }), // m: Parker halls photo: cream precast
    blueG: glassT({ color: 0x3f6f98, opacity: 0.5 }), // m: photos: blue reflective curtain glass
    farG: std({ color: 0x55789a, roughness: 0.2, metalness: 0.5 }),
    col: std({ color: 0xeceae4, roughness: 0.55 }),
    canopy: std({ color: 0xdcdcd8, roughness: 0.5, metalness: 0.3 }),
    umb: std({ color: 0x2c2c30, roughness: 0.8 }),
  });
  const { B, F } = K;
  const faces = K.ringFaces(FR);
  const fid = (x, z) => faces.find((f) => { const p = f.P(f.L / 2, 0); return Math.hypot(p[0] - x, p[2] - z) < 1.0; });
  const F_NE = fid(-445.35, -141.3), F_TN = fid(-443.9, -122.85), F_TF = fid(-443.35, -118.2), F_TS = fid(-446.6, -114.45), F_BE1 = fid(-449.55, -112.0), F_BE2 = fid(-450.55, -107.3);
  const F_SN = fid(-448.1, -105.6), F_SE = fid(-445.5, -83.2), F_S1 = fid(-449.65, -60.8), F_S2 = fid(-455.45, -60.3), F_SW = fid(-462.65, -78.65);
  const F_PW = fid(-463.2, -99.95), F_PN = fid(-460.4, -105.55), F_BW = fid(-457.6, -110.35), F_WS = fid(-475.15, -115.15), F_WS2 = fid(-497.9, -113.15);
  const F_WW = fid(-503.15, -123.15), F_WN = fid(-482.95, -133.05), F_NW = fid(-462.7, -140.95), F_NW2 = fid(-464.7, -154.2), F_N = fid(-455, -159.4);
  const win = { reveal: B.precast, frame: B.white, fw: 0.06, fd: 0.05, dep: 0.2, sill: { h: 0.12, o: 0.07, ext: 0.08 }, lintel: null, blinds: 0.55 };
  const storeO = { dep: 0.35, bay: 1.6, rows: [3.0], mw: 0.07, md: 0.1, frame: B.white, kick: 0.25, ceil: FASC[0] - 0.05, dI: 6, ...GI };
  const layout = (s0, s1, pitch) => { const n = Math.max(1, Math.floor((s1 - s0) / pitch + 0.01)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2; return Array.from({ length: n }, (_, i) => st + i * pitch); };
  const farQ = (f, buf = F.farW, y0 = 0, y1 = TOP) => K.quad(buf, f, 0, y0, f.L, y1, 0, 1 / 3.3, 1 / ST);

  // white-framed full-height glass strip in a brick face (m: Russell east face near the N end; breezeway photo on the north wing)
  const strip = (f, s0, s1, holes, items) => {
    holes.push([s0, G1 + 0.3, s1, ROOF - 0.3]);
    items.push(() => {
      K.blk(B.precast, f, s0 - 0.25, G1 + 0.05, s1 + 0.25, ROOF - 0.05, -0.05, 0.12, 0.5, 0.5);
      for (let k = 0; k < FLs.length; k++) { const a = FLs[k] + 0.3, b = (FLs[k + 1] ?? ROOF) - 0.3; K.win(f, s0, k ? a - 0.3 : a, s1, b + (k < FLs.length - 1 ? 0.3 : 0), { ...win, cols: 1, rows: [a + 1.0], sill: null, dep: 0.3, blinds: 0.15 }); }
      for (const y of FLs.slice(1)) K.blk(B.white, f, s0, y - 0.12, s1, y + 0.12, -0.3, -0.1);
    });
  };
  // brick face: window columns cs (single 1.2 m lights), ground: 'store' (segs [[s0,s1,tex,doors]]) | 'win' | 'none'; strips [[s0,s1]]
  const brickFace = (f, cs, o = {}) => {
    const holes = [], items = [];
    const W = (s0, s1, y0, y1, oo = {}) => { holes.push([s0, y0, s1, y1]); items.push(() => K.win(f, s0, y0, s1, y1, { ...win, rows: [y0 + 0.55], ...oo })); };
    for (const c of cs) for (const y of FLs) W(c - 0.6, c + 0.6, y + 0.8, y + 2.5); // m: plenary photo: ~1.2 x 1.7 m lights
    for (const [a, b] of o.strips ?? []) strip(f, a, b, holes, items);
    const y0w = o.y0 ?? 0;
    if (o.ground === 'store') {
      for (const [s0, s1, tex, doors] of o.segs) { holes.push([s0, 0.05, s1, FASC[0]]); items.push(() => K.store(f, s0, s1, 0.05, FASC[0], { ...storeO, tex, doors })); }
      items.push(() => K.blk(B.precast, f, -0.1, FASC[0], f.L + 0.1, FASC[1], 0, 0.35, 0.5, 0.5)); // projecting fascia
    } else if (o.ground === 'win') for (const c of cs) W(c - 0.75, c + 0.75, 0.8, FASC[0] - 0.3, { cols: 2, rows: [FASC[0] - 1.2], blinds: 0.3 });
    if (y0w < 0.5 && o.ground !== 'store') K.wall(B.precast, f, 0, y0w, f.L, 0.5, holes, 0.5, 0.5);
    K.wall(B.brick, f, 0, o.ground === 'store' ? y0w : Math.max(y0w, 0.5), f.L, TOP, holes, SB[0], SB[1]);
    if (o.ground !== 'store' && y0w < G1) K.blk(B.precast, f, 0, G1 - 0.25, f.L, G1, 0, 0.06, 0.5, 0.5); // belt at the 2nd floor
    K.blk(B.precast, f, 0, FLs[4] + 0.6, f.L, FLs[4] + 0.75, 0, 0.06, 0.5, 0.5); // m: photos: belt at the 6th-floor sills
    K.blk(B.precast, f, -0.15, TOP - 0.5, f.L + 0.15, TOP - 0.15, 0, 0.18, 0.5, 0.5); // cornice under the coping
    for (const it of items) it();
    farQ(f, F.farW, y0w);
  };
  // precast face with glass columns [[s0,s1,nMull]] floors 2..6, ground storefront
  const precastFace = (f, cols, segs) => {
    const holes = [], items = [];
    for (const [a, b, n] of cols) for (let k = 0; k < FLs.length; k++) {
      const y0 = FLs[k] + 0.25, y1 = (FLs[k + 1] ?? ROOF) - 0.25; holes.push([a, y0, b, y1]);
      items.push(() => K.store(f, a, b, y0, y1, { dep: 0.22, dI: 3.5, frame: B.white, xs: Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), rows: [y0 + 0.8], kick: 0.05, tex: 'study', furn: false, reveal: B.panelW, ceil: y1 + 0.2 }));
    }
    for (const [s0, s1, tex, doors] of segs) { holes.push([s0, 0.05, s1, FASC[0]]); items.push(() => K.store(f, s0, s1, 0.05, FASC[0], { ...storeO, tex, doors })); }
    K.wall(B.panelW, f, 0, 0, f.L, TOP, holes, 1 / 1.5, 1 / 0.75);
    K.blk(B.precast, f, -0.1, FASC[0], f.L + 0.1, FASC[1], 0, 0.3, 0.5, 0.5);
    K.blk(B.precast, f, -0.15, TOP - 0.5, f.L + 0.15, TOP - 0.15, 0, 0.18, 0.5, 0.5);
    const sv = B.glassT; B.glassT = B.blueG; try { for (const it of items) it(); } finally { B.glassT = sv; }
    K.quad(F.panelW, f, 0, 0, f.L, TOP, 0, 1 / 1.5, 1 / 0.75);
  };
  // curtain glass per floor (lit lounge behind), on face f from s0..s1, levels lv, mullion pitch p; o: dep, tex
  const curtain = (f, s0, s1, lv, p, o = {}) => {
    const n = Math.max(1, Math.round((s1 - s0) / p)), xs = Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n);
    const sv = B.glassT; B.glassT = B.blueG;
    try { for (let k = 0; k + 1 < lv.length; k++) { const a = lv[k], b = lv[k + 1]; K.store(o.face ?? f, s0, s1, a + 0.05, b - 0.12, { dep: o.dep ?? 0.15, dI: o.dI ?? 5, frame: B.white, xs, rows: o.rows ? [a + o.rows] : [], kick: 0.08, tex: o.tex ?? 'lounge', furn: k === 0, reveal: false, ends: o.ends ?? [true, true], ceil: b - 0.12, mw: 0.08, md: 0.12, ...(a < 1 ? GI : {}) }); } } finally { B.glassT = sv; }
    for (const y of lv) K.blk(B.white, o.face ?? f, s0, y - 0.14, s1, y + 0.06, -(o.dep ?? 0.15) - 0.05, 0.08); // white floor transoms
  };

  // ---------- brick + precast faces
  for (const f of faces) {
    if ([F_TN, F_TF, F_TS, F_BE1, F_BE2, F_BW, F_S2, F_PW, F_PN].includes(f)) continue;
    if (f === F_SE) brickFace(f, layout(0.4, f.L - 0.4, 4.0), { ground: 'store', segs: [[0.6, 10.4, 'lounge', [5.2]], [11.2, 21.2, 'sub', [16.2]], [22.0, 32.6, 'lounge'], [33.4, 44.2, 'study', [38.8]]] }); // m: purdue SE photo; g: shop order
    else if (f === F_NE) brickFace(f, layout(6.6, f.L - 0.6, 3.3), { ground: 'store', segs: [[0.6, 18.6, 'lounge', [9.5]], [19.4, 35.6, 'chick', [27.5]]], strips: [[2.4, 5.4]] }); // m: plenary + SE photos: glass strip near the N end, Chick-fil-A by the tower
    else if (f === F_SN) brickFace(f, [f.L / 2], { ground: 'store', segs: [[0.4, f.L - 0.4, 'lobby', [f.L / 2]]] });
    else if (f === F_WS) brickFace(f, layout(4.6, f.L - 0.6, 3.3), { ground: 'store', segs: [[0.5, 11.4, 'lounge', [6]], [12.2, 23.2, 'dining', [17.7]], [24.0, 34.6, 'lounge']], strips: [[1.0, 3.4]] }); // m: aerial patio tables; breezeway photo strip
    else if (f === F_SW) brickFace(f, layout(0.6, f.L - 0.6, 3.3), { ground: 'win' });
    else if (f.L > 6) brickFace(f, layout(0.6, f.L - 0.6, 3.3), { ground: 'win' });
    else if (f.L > 2.4) brickFace(f, [f.L / 2], { ground: 'win' });
    else { K.wall(B.brick, f, 0, 0, f.L, TOP, [], SB[0], SB[1]); K.blk(B.precast, f, -0.15, TOP - 0.5, f.L + 0.15, TOP - 0.15, 0, 0.18, 0.5, 0.5); farQ(f); }
  }
  // m: Parker halls photo: cream precast block at the breezeway's west mouth, blue glass columns (one narrow, one wide)
  precastFace(F_PN, [[0.5, 1.5, 1], [2.0, 5.1, 3]], [[0.4, 5.2, 'lounge', [2.8]]]);
  precastFace(F_PW, [[0.8, 4.4, 3], [6.7, 10.3, 3]], [[0.5, 10.6, 'study', [5.5]]]);
  // m: aerial + photos: glazed stair column at the south end
  { const f = F_S2; K.wall(B.precast, f, 0, 0, 0.3, TOP, [], 0.5, 0.5); K.wall(B.precast, f, f.L - 0.3, 0, f.L, TOP, [], 0.5, 0.5); K.blk(B.precast, f, 0.3, ROOF - 0.2, f.L - 0.3, TOP, -0.2, 0, 0.5, 0.5);
    curtain(f, 0.3, f.L - 0.3, [0.05, ...FLs, ROOF - 0.2], 1.15, { tex: 'atrium', dI: 3, rows: 2.2 }); K.quad(F.farG, f, 0, 0, f.L, TOP, 0); }

  // ---------- breezeway + glass bridge (m: plenary + SE + breezeway photos)
  for (const f of [F_BE1, F_BE2, F_BW]) {
    const rec = K.offF(f, -1.2);
    curtain(f, 0, f.L, [G1, FASC[1] + 3.1 - 0.4], 1.5, { face: rec, tex: 'lounge', dI: 3.2, ends: [false, false] }); // 2nd floor recessed under the fascia
    K.blk(B.precast, f, 0, G1 + 2.7, f.L, G1 + 3.1, -1.2, 0.05, 0.5, 0.5); // fascia 7.4-7.8
    B.ceil.q(f.P(0, G1 + 2.7, -1.2), f.P(f.L, G1 + 2.7, -1.2), f.P(f.L, G1 + 2.7, 0.05), f.P(0, G1 + 2.7, 0.05), 0.3, 0.3); // soffit of the overhang
    K.quad(B.slab, f, 0, G1 - 0.02, f.L, G1, 0); B.slab.q(f.P(0, G1, 0), f.P(0, G1, -1.2), f.P(f.L, G1, -1.2), f.P(f.L, G1, 0), 1, 1); // floor edge
    curtain(f, 0, f.L, [FLs[1], FLs[2], FLs[3], FLs[4]], 1.5, { tex: 'lounge', dI: 3.2, rows: 0.5 }); // 3rd-5th flush
    curtain(f, 0, f.L, [FLs[4], ROOF], 1.5, { face: K.offF(f, -1.0), tex: 'lounge', dI: 2.2, ends: [false, false] }); // 6th set back
    B.slab.q(f.P(0, FLs[4] - 0.02, 0), f.P(0, FLs[4] - 0.02, -1.0), f.P(f.L, FLs[4] - 0.02, -1.0), f.P(f.L, FLs[4] - 0.02, 0), 1, 1);
    K.blk(B.precast, f, -0.1, ROOF - 0.1, f.L + 0.1, TOP, -1.0, 0.12, 0.5, 0.5); // roof edge fascia over the setback
    K.quad(F.farG, f, 0, G1, f.L, TOP, 0);
  }
  K.prism(B.precast, BRIDGE, FASC[0], G1, 0.5, 0.5, { top: false, bottom: true }); // bridge underside + fascia band
  for (const y of [FASC[0] - 0.01]) { const p = BRIDGE; B.ceil.q([p[0][0] + 0.3, y, p[0][1] - 0.3], [p[4][0] + 0.3, y, p[4][1] + 0.3], [p[3][0] - 0.3, y, p[3][1] + 0.3], [p[1][0] - 0.3, y, p[1][1] - 0.3], 0.3, 0.3); } // lit soffit
  for (const [x, z] of [[-451.2, -107.6], [-449.9, -113.3], [-456.9, -107.6], [-456.9, -113.3]]) K.vCyl(B.col, x, z, 0.4, 0, FASC[0], 14); // m: plenary: round white columns
  // breezeway side walls: glazed lobbies both sides (m: breezeway photo)
  { const fs = K.face([-450.9, -105.6], [-457.6, -105.6], [0, -1]), fn = K.face([-457.6, -115.1], [-448.9, -115.0], [0, 1]);
    for (const f of [fs, fn]) { K.wall(B.brick, f, 0, 0, f.L, FASC[0], [[0.6, 0.05, f.L - 0.6, FASC[0] - 0.3]], SB[0], SB[1]); K.store(f, 0.6, f.L - 0.6, 0.05, FASC[0] - 0.3, { ...storeO, tex: 'lobby', doors: [f.L / 2], ceil: FASC[0] - 0.35 }); } }

  // ---------- entrance tower: white frame, blue glass, deep white cap (m: plenary frontal, SE photo)
  { const lv = [G1 + 0.3, ...FLs.slice(1), ROOF, TT - 1.0];
    for (const [f, p] of [[F_TF, 1.1], [F_TN, 1.05], [F_TS, 1.2]]) {
      const holes = [[0.35, lv[0], f.L - 0.35, lv[lv.length - 1]]];
      if (f === F_TF) holes.push([0.9, 0.05, f.L - 0.9, FASC[0] - 0.2]); else holes.push([0.35, 0.05, f.L - 0.35, FASC[0] - 0.2]);
      K.wall(B.precast, f, 0, 0, f.L, TT, holes, 0.5, 0.5);
      curtain(f, 0.35, f.L - 0.35, lv, p, { tex: 'lounge', dI: 4.0, rows: 0.6, dep: 0.25 });
      K.blk(B.precast, f, -0.1, G1 - 0.6, f.L + 0.1, G1 + 0.3, 0, 0.25, 0.5, 0.5); // white base band (m: plenary 4.1-5.0)
      K.blk(B.precast, f, -0.1, 0, 0.35, TT, 0, 0.12, 0.5, 0.5); K.blk(B.precast, f, f.L - 0.35, 0, f.L + 0.1, TT, 0, 0.12, 0.5, 0.5); // corner piers
      if (f === F_TF) { // recessed entrance: doors in a glass wall 1.2 m back, round columns at the corners
        const r = K.offF(f, -1.2); K.store(r, 0.9, f.L - 0.9, 0.05, FASC[0] - 0.2, { ...storeO, tex: 'lobby', doors: [f.L / 2 - 1.3, f.L / 2 + 1.3], ceil: FASC[0] - 0.25, dI: 3.2 });
        B.ceil.q(f.P(0.9, FASC[0] - 0.2, -1.2), f.P(f.L - 0.9, FASC[0] - 0.2, -1.2), f.P(f.L - 0.9, FASC[0] - 0.2, 0), f.P(0.9, FASC[0] - 0.2, 0), 0.3, 0.3);
        for (const s of [0.9, f.L - 0.9]) B.precast.q(f.P(s, 0, 0), f.P(s, 0, -1.2), f.P(s, FASC[0] - 0.2, -1.2), f.P(s, FASC[0] - 0.2, 0), 1, 1);
        for (const s of [1.6, f.L - 1.6]) { const q = f.P(s, 0, 0.0); K.vCyl(B.col, q[0], q[2], 0.38, 0, FASC[0] - 0.2, 14); }
      } else K.store(f, 0.35, f.L - 0.35, 0.05, FASC[0] - 0.2, { ...storeO, tex: 'lobby' });
      K.quad(F.farG, f, 0, 0, f.L, TT, 0);
    }
    // back of the tower above the roof, roof, cap with a deep overhang
    const g = K.face([-445.4, -123.2], [-448.9, -115.0], [-0.919, -0.392]); K.wall(B.precast, g, 0, ROOF, g.L, TT, [], 0.5, 0.5); K.quad(F.precast, g, 0, ROOF, g.L, TT, 0);
    const cx = -445.0, cz = -118.4, cap = TOWER.map(([x, z]) => [cx + (x - cx) * 1.16, cz + (z - cz) * 1.12]);
    K.prism(B.precast, cap, TT - 0.9, TT, 0.5, 0.5, { bottom: true }); K.prism(F.precast, cap, TT - 0.9, TT, 0.5, 0.5);
  }

  // ---------- roof (m: aerial: membrane, RTU groups on each wing, stair/elevator overruns)
  K.flatRoof(FR, ROOF, { ph: TOP - ROOF, t: 0.3 });
  for (const [x0, z0, x1, z1, h] of [[-460, -85, -456, -80, 2.6], [-462, -146, -458, -141, 2.8], [-500, -128, -496, -123, 2.6]]) { K.box(B.coping, x0, ROOF, z0, x1, ROOF + h, z1); K.prism(F.coping, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], ROOF, ROOF + h); }
  for (const [x, z, w, d] of [[-452, -100, 3.0, 2.2], [-452, -92, 3.0, 2.2], [-452, -84, 2.6, 2.0], [-455, -150, 3.0, 2.2], [-455, -142, 3.0, 2.2], [-487, -127, 3.4, 2.2], [-481, -127, 3.4, 2.2], [-474, -121, 2.4, 1.8]]) K.rtu(x, z, w, d, 1.6);
  for (const [x, z] of [[-458, -70], [-450, -75], [-458, -150], [-470, -128], [-495, -118], [-450, -130]]) K.vCyl(B.dark, x, z, 0.18, ROOF, ROOF + 0.12, 8);

  // ---------- site (m: aerial + photos)
  K.fillPoly(B.conc, [[-445.4, -160], [-440.6, -160], [-440.6, -58], [-445.6, -58]], 0.05, 0.3); // Russell St walk
  K.fillPoly(B.pav, [[-444.5, -126], [-440.6, -126], [-440.6, -100], [-445.2, -100], [-445.3, -105.6], [-450.9, -105.6], [-448.9, -115], [-444.3, -113.9]], 0.06, 0.35); // red pavers at the entrance
  K.fillPoly(B.pav, [[-457.6, -105.6], [-450.9, -105.6], [-448.9, -115], [-457.6, -115.1]], 0.06, 0.35); // breezeway floor
  K.fillPoly(B.conc, [[-492.7, -120.6], [-457.6, -120.6], [-457.6, -115.1], [-492.7, -115.2]], 0.05, 0.3); // patio strip (m: aerial tables)
  for (let x = -489; x < -462; x += 4.2) { K.vCyl(B.iron, x, -118.2, 0.04, 0, 0.74, 6); K.vCyl(B.dark, x, -118.2, 0.5, 0.72, 0.76, 12); for (const a of [0, 2.1, 4.2]) K.box(B.iron, x + Math.cos(a) * 0.8 - 0.2, 0, -118.2 + Math.sin(a) * 0.8 - 0.2, x + Math.cos(a) * 0.8 + 0.2, 0.45, -118.2 + Math.sin(a) * 0.8 + 0.2); if ((x + 489) % 8.4 < 1) { K.vCyl(B.iron, x, -118.2, 0.03, 0.76, 2.3, 6); K.prism(B.umb, Array.from({ length: 8 }, (_, i) => [x + Math.cos((i / 8) * 6.283) * 1.3, -118.2 + Math.sin((i / 8) * 6.283) * 1.3]), 2.25, 2.35, 1, 1, { bottom: true }); } }
  // monument sign facing Russell St (m: plenary photo, right of the entrance)
  { const sx = -441.6, sz = -127.5; K.box(B.brick, sx - 0.35, 0, sz - 1.3, sx + 0.35, 0.9, sz + 1.3, 0.5); K.box(B.precast, sx - 0.4, 0.9, sz - 1.38, sx + 0.4, 0.98, sz + 1.38); K.box(B.dark, sx - 0.12, 0.98, sz - 1.15, sx + 0.12, 2.1, sz + 1.15);
    for (const [n, xx] of [[[1, 0], sx + 0.125], [[-1, 0], sx - 0.125]]) { const f = K.face([xx, n[0] > 0 ? sz + 1.1 : sz - 1.1], [xx, n[0] > 0 ? sz - 1.1 : sz + 1.1], n); K.sign(B.sign, f, 0, 1.02, f.L, 2.06, 0.005); } }
  for (const [x, z] of [[-441.2, -75], [-441.2, -89], [-441.2, -103], [-441.2, -123], [-441.2, -140], [-441.2, -155], [-483, -84], [-470, -118.8], [-490, -118.8]]) K.lamp(x, z);
  for (const [z0, z1] of [[-92, -78], [-74, -66]]) { const pts = []; for (let z = z0; z < z1; z += 1.0) pts.push([-464.1 + (K.R() - 0.5) * 0.4, z]); K.fillPoly(B.mulch, [[-465.2, z0 - 0.5], [-463.0, z0 - 0.5], [-463.0, z1 + 0.5], [-465.2, z1 + 0.5]], 0.07, 0.5); K.shrubs(pts, 0.45, 0.65); } // m: aerial: beds along the south wing west face
  K.bikeRow(-498.2, -64, -498.2, -108, 0.55, 1.0); K.bikeRow(-446.8, -101.5, -446.8, -96, 0.6); K.bikeRow(-456.5, -104.4, -452, -104.4, 0.7); // m: aerial + breezeway photo
  for (const [x, z] of [[-446.5, -124.5], [-458.4, -116], [-441.8, -95]]) K.trash(x, z);
  K.bench(-441.6, -110, Math.PI / 2); K.bench(-441.6, -80, Math.PI / 2);
  const trees = [[-484, -88, 'maple', 0.6], [-492, -96, 'linden', 0.55], [-483, -104, 'pear', 0.45], [-476, -105, 'linden', 0.5], [-475, -98, 'pear', 0.45],
    [-441.6, -96, 'pear', 0.42], [-441.6, -131, 'pear', 0.42], [-441.6, -146, 'linden', 0.45], [-441.6, -70, 'linden', 0.45], [-468, -138, 'maple', 0.55]];
  const out = K.finishH({ solids: [SOL_S, SOL_N, ...[[-451.2, -107.6], [-449.9, -113.3], [-456.9, -107.6], [-456.9, -113.3]].map(([x, z]) => [[x - 0.4, z - 0.4], [x + 0.4, z - 0.4], [x + 0.4, z + 0.4], [x - 0.4, z + 0.4]])], centre: C, trees, stats: {} });
  out.view = { x: -420, z: -112, yaw: Math.atan2(-(-446 + 420), -(-118 + 112)) };
  // room-kit ground floor from the plan (auto mode): the tower entrance and the two breezeway lobbies open
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(out, { auto: true, stoops: false });
}
