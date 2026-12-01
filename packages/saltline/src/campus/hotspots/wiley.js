// Wiley Hall (1958 residence hall; footprint Purdue GIS OBJECTID 290, not in OSM) + Wiley Dining Court (WDCT, OSM way/184280688), W campus between
// Jischke Dr and the Hillenbrand/Meredith quad. build(G, zone) -> { id, group, solids, update, stats }.
// Form (tour-Wiley.jpg = the NW lobby (x -594..-582, z -257) seen from the north court looking south; aerial ortho; GIS):
//   * H plan: two long 4-storey red-brick wings (x -607..-594 and -532..-518) with white panel bands on the ground floor, punched windows with
//     cast-stone sills; a cream-stone centre block (lounges) with tall narrow windows; low cream connectors; flat roofs with thin coping.
//   * entrances: 2-storey glazed lobbies on the two connectors facing the north court (between the wings) up a broad flight of steps, + one south;
//     big spruces either side of the NW entrance walk (photo).
//   * Wiley Dining Court: brick, big windows; dark-shingle hipped roof ring around a flat centre with cross gables N and S; rounded west end; flat east part.
// m: measured (GIS/OSM rings, aerial); g: guessed (storey heights from the photo and aerial shadows).
import { std } from './lib/common.js';
import { farTex, kit, pbr, simplify } from './lib/g5-farwest-kit.js';
import data from './data/wiley.json';

const HALL = simplify(data.gis['290'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), 0.3);
const DINE = simplify(data.osm['way/184280688'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), 0.3);
const SB = [1 / 1.9, 1 / 0.95];
const WFL = [0, 3.6, 6.6, 9.6], WROOF = 12.6, WTOP = 13.4; // g: wings, 4 storeys (tall ground floor), parapet 0.8
// x bands (cuts nudged so façade lines at -593.9/-581.7/-544.5/-532.4 stay in the band they belong to)
const XB = [{ k: 'W', x0: -620, x1: -593.85, h: WTOP }, { k: 'cW', x0: -593.85, x1: -581.75, h: 8.6 }, { k: 'C', x0: -581.75, x1: -544.45, h: 11.6 }, { k: 'cE', x0: -544.45, x1: -532.45, h: 8.6 }, { k: 'E', x0: -532.45, x1: -505, h: WTOP }];
const CUTS = [-593.85, -581.75, -544.45, -532.45];

function clipX(r, x0, x1) {
  const clip = (pts, inside, x) => { const out = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], ia = inside(a), ib = inside(b); if (ia) out.push(a); if (ia !== ib) { const t = (x - a[0]) / (b[0] - a[0]); out.push([x, a[1] + (b[1] - a[1]) * t]); } } return out; };
  const o = clip(clip(r, (p) => p[0] >= x0, x0), (p) => p[0] <= x1, x1);
  let r2 = o.filter((p, i) => { const q = o[(i + 1) % o.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
  /* drop collinear points and zero-width spikes that the clip leaves along the cut line (they made the inset roof overhang the court) */
  for (let changed = true; changed && r2.length > 3;) {
    changed = false;
    for (let i = 0; i < r2.length; i++) {
      const a = r2[(i + r2.length - 1) % r2.length], p = r2[i], b = r2[(i + 1) % r2.length];
      const cr = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
      if (Math.abs(cr) < 0.02) { r2.splice(i, 1); changed = true; break; }
    }
  }
  return r2;
}

export async function build(G, zone) {
  const K = kit('wiley', {
    brick: pbr('bricks085', { color: 0xe2b5a6, ns: 0.9 }),
    dbrick: pbr('bricks094', { color: 0xd8b0a0, ns: 0.9 }),
    cream: pbr('concrete034', { color: 0xffe6da, rough: 0.85, ns: 0.5 }), // photo: warm pinkish-tan / salmon limestone
    roof: pbr('roofingtiles003', { color: 0x8a8580, ns: 0.8 }),
    farW: std({ map: farTex({ wall: '#86483a', win: '#3a4652', frame: '#d8d4c8', bay: 3.2, storey: 3.0, ww: 1.2, wh: 1.6, sill: 0.9 }), roughness: 0.9 }),
    farC: std({ map: farTex({ wall: '#d8ae94', win: '#3d4752', frame: '#d8ae94', bay: 4, storey: 5.8, ww: 0.9, wh: 4.4, sill: 0.8, speckle: false }), roughness: 0.9 }),
    farD: std({ map: farTex({ wall: '#8a4c3c', win: '#3a4652', frame: '#d8d4c8', bay: 4, storey: 5.5, ww: 2.4, wh: 3.2, sill: 0.8 }), roughness: 0.9 }),
  });
  const { B, F } = K;
  const win = { reveal: B.precast, frame: B.white, fw: 0.05, dep: 0.18, sill: { h: 0.1, o: 0.07, ext: 0.06 }, tint: [0.22, 0.27, 0.31], blinds: 0.5 };
  const rowsAt = (s0, s1, pitch) => { const n = Math.max(1, Math.floor((s1 - s0) / pitch)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2; return Array.from({ length: n }, (_, i) => st + i * pitch); };

  // ---------- Wiley Hall ----------
  const wingFace = (f, end) => {
    const holes = [], items = [];
    const W = (s0, s1, y0, y1, o = {}) => { holes.push([s0, y0, s1, y1]); items.push(() => K.win(f, s0, y0, s1, y1, { ...win, ...o })); };
    if (end) { if (f.L > 8) for (let k = 0; k < 4; k++) W(f.L / 2 - 0.6, f.L / 2 + 0.6, WFL[k] + 1.0, WFL[k] + 2.5, { rows: [WFL[k] + 1.6] }); } // stair window stack (g)
    else if (f.L > 2.5) for (const c of rowsAt(0.6, f.L - 0.6, 3.2)) {
      for (let k = 1; k < 4; k++) W(c - 0.62, c + 0.62, WFL[k] + 0.9, WFL[k] + 2.5, { rows: [WFL[k] + 1.45] }); // m: photo: single windows with a low vent row
      W(c - 0.95, c + 0.95, 0.9, 2.9, { cols: 2, rows: [1.4], frame: B.frame, sill: null }); // ground floor: wider windows set in white panels (photo)
    }
    // ground floor: white panel band (photo right) on the long faces; brick above
    if (!end) { K.wall(B.white, f, 0, 0.35, f.L, WFL[1] - 0.15, holes, 0.5, 0.5); K.blk(B.precast, f, 0, WFL[1] - 0.15, f.L, WFL[1] + 0.1, 0, 0.06); }
    else K.wall(B.brick, f, 0, 0.35, f.L, WFL[1], holes, SB[0], SB[1]);
    K.wall(B.precast, f, 0, 0, f.L, 0.35, holes, 0.5, 0.5);
    K.wall(B.brick, f, 0, WFL[1], f.L, WTOP, holes, SB[0], SB[1]);
    for (const it of items) it();
    K.quad(F.farW, f, 0, 0, f.L, WTOP, 0, 1 / 3.2, 1 / 3.0);
  };
  const creamFace = (f, h, tall) => {
    const holes = [], items = [];
    if (f.L > 3) {
      if (tall) for (const c of rowsAt(0.8, f.L - 0.8, 4.0)) { holes.push([c - 0.45, 1.0, c + 0.45, h - 2.2]); items.push(() => K.win(f, c - 0.45, 1.0, c + 0.45, h - 2.2, { ...win, rows: [3.6, 6.2], dep: 0.3, sill: null, frame: B.frame })); }
      else for (const c of rowsAt(0.8, f.L - 0.8, 3.2)) for (const y of [0.9, 4.6]) if (y + 2.0 < h - 1) { holes.push([c - 0.65, y, c + 0.65, y + 2.0]); items.push(() => K.win(f, c - 0.65, y, c + 0.65, y + 2.0, { ...win, rows: [y + 0.55] })); }
    }
    K.wall(B.cream, f, 0, 0, f.L, h, holes, 0.35, 0.35);
    K.blk(B.cream, f, 0, h - 0.6, f.L, h - 0.45, 0, 0.06);
    for (const it of items) it();
    K.quad(F.farC, f, 0, 0, f.L, h, 0, 1 / 4, 1 / 5.8);
  };
  // entrance lobby in a north notch: 2-storey glass between cream jambs, steps down to the lawn (photo; OSM steps at x -538)
  const lobby = (f, h) => {
    const s0 = 1.0, s1 = f.L - 1.0, y0 = 0.9, y1 = h - 1.6;
    K.wall(B.cream, f, 0, 0, f.L, h, [[s0, y0, s1, y1]], 0.35, 0.35);
    K.curtain(f, s0, y0, s1, y1, { dep: 0.35, xs: [s0, s0 + (s1 - s0) / 3, s0 + (2 * (s1 - s0)) / 3, s1], rows: [y0 + 2.4, y0 + 2.9, y0 + 5.0], spandrel: [1], sbuf: B.cream, mw: 0.1, md: 0.12, mbuf: B.white, reveal: B.cream, blinds: 0.05, tint: [0.5, 0.57, 0.62] }); // photo: light glass, white/aluminium frames
    for (const sd of [-1, 1]) { const c = (s0 + s1) / 2 + sd * 1.2; K.blk(B.white, f, c - 1.0, y0, c + 1.0, y0 + 2.3, -0.35, -0.25); }
    K.blk(B.cream, f, s0 - 0.3, y1, s1 + 0.3, y1 + 0.5, 0, 0.25); // head band
    // steps: 6 risers to a 0.9 m landing, the full width of the notch, cheek walls
    const P = f.P; for (let i = 0; i < 6; i++) { const y = 0.9 - i * 0.15, d = 1.6 + i * 0.5; /* photo: wide shallow treads */ K.blk(B.precast, f, 0.2, 0, f.L - 0.2, y, 0, d); }
    for (const s of [0.2, f.L - 0.2]) K.blk(B.cream, f, s - 0.2, 0, s + 0.2, 1.4, 0, 4.2);
    K.quad(F.farC, f, 0, 0, f.L, h, 0, 1 / 4, 1 / 5.8);
  };
  /* connectors cW/cE are plain rectangles: the clip left a 0.1 m sliver of the jagged wing face along the cut, which the roof inset blew up into a roof over the court */
  const rect = (p, x0, x1) => { const zs = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return Math.abs(b[0] - a[0]) > 5 ? [a[1], b[1]] : []; }), z0 = Math.min(...zs), z1 = Math.max(...zs); return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; };
  const bands = XB.map((b) => { const p = clipX(HALL, b.x0, b.x1); return { ...b, poly: b.k === 'cW' || b.k === 'cE' ? rect(p, b.x0, b.x1) : p }; });
  const hAt = (x) => bands.find((b) => x >= b.x0 && x <= b.x1)?.h ?? 0;
  for (const b of bands) {
    for (const f of K.ringFaces(b.poly, 0.05)) {
      const cut = CUTS.find((c) => Math.abs(f.a[0] - c) < 1e-6 && Math.abs(f.b[0] - c) < 1e-6);
      if (cut !== undefined) { const hn = hAt(cut + f.n[0] * 0.5); if (b.h > hn + 0.1) { const wing = b.k === 'W' || b.k === 'E'; K.wall(wing ? B.brick : B.cream, f, 0, hn - 0.3, f.L, b.h, [], wing ? SB[0] : 0.35, wing ? SB[1] : 0.35); K.quad(wing ? F.farW : F.farC, f, 0, hn, f.L, b.h, 0, 0.3, 0.3); } continue; }
      const mid = f.P(f.L / 2, 0), northFace = f.n[1] < -0.7, southFace = f.n[1] > 0.7;
      if (b.k === 'W' || b.k === 'E') wingFace(f, Math.abs(f.n[1]) > 0.7 && f.L > 8 && f.L < 16);
      else if ((b.k === 'cW' || b.k === 'cE') && ((northFace && mid[2] < -250) || (southFace && b.k === 'cE' && mid[2] > -225))) lobby(f, b.h); // north-court lobbies (photo) + south lobby at the OSM steps
      else creamFace(f, b.h, b.k === 'C');
    }
    K.flatRoof(b.poly, b.h - (b.k === 'W' || b.k === 'E' ? 0.8 : 0.6), { ph: b.k === 'W' || b.k === 'E' ? 0.8 : 0.6, t: 0.3 });
  }
  // rooftop: penthouse + units on the centre block (aerial)
  K.box(B.cream, -572, 11.0, -246, -560, 13.8, -240); K.box(F.cream, -572, 11.0, -246, -560, 13.8, -240);
  for (const [x, z] of [[-576, -232], [-552, -236], [-566, -252], [-602, -230], [-526, -260], [-601, -280], [-525, -200]]) K.box(B.coping, x, (x < -594 || x > -533) ? WROOF : 11.0, z, x + 2.2, ((x < -594 || x > -533) ? WROOF : 11.0) + 1.3, z + 1.8);

  // ---------- Wiley Dining Court ----------
  const DX = -556; // m: aerial: hipped west part / flat east part split
  const dW = clipX(DINE, -620, DX), dE = clipX(DINE, DX, -500), EAVE = 5.4, DTOP = 9.6;
  const dineFace = (f, h, big) => {
    const holes = [], items = [];
    if (f.L > 3.5) for (const c of rowsAt(0.6, f.L - 0.6, big ? 3.6 : 6)) { const w = big ? 1.2 : 0.9; holes.push([c - w, 0.8, c + w, big ? 4.2 : 3.4]); items.push(() => K.win(f, c - w, 0.8, c + w, big ? 4.2 : 3.4, { ...win, cols: 2, rows: [big ? 3.3 : 2.6], frame: B.white, lintel: { h: 0.25, o: 0.04 } })); }
    K.wall(B.precast, f, 0, 0, f.L, 0.5, holes, 0.5, 0.5); K.wall(B.dbrick, f, 0, 0.5, f.L, h, holes, SB[0], SB[1]);
    K.blk(B.precast, f, 0, h - 0.3, f.L, h, 0, 0.08);
    for (const it of items) it();
    K.quad(F.farD, f, 0, 0, f.L, h, 0, 1 / 4, 1 / 5.5);
  };
  for (const f of K.ringFaces(dW, 0.05)) { if (Math.abs(f.a[0] - DX) < 1e-6 && Math.abs(f.b[0] - DX) < 1e-6) continue; dineFace(f, EAVE, true); }
  for (const f of K.ringFaces(dE, 0.05)) { if (Math.abs(f.a[0] - DX) < 1e-6 && Math.abs(f.b[0] - DX) < 1e-6) { K.wall(B.dbrick, f, 0, 6.2, f.L, EAVE + 1.4, [], SB[0], SB[1]); continue; } dineFace(f, 6.8, false); }
  K.flatRoof(dE, 6.2, { ph: 0.6, t: 0.25 });
  // hipped roof ring around a flat centre (aerial): eave hull of the west part, inner ring 7 m in at 9.6 m
  { const hull = [[-603.6, -158.4], [DX + 0.4, -158.4], [DX + 0.4, -118.6], [-599.2, -118.6], [-604.2, -124], [-605.8, -130.5], [-606.4, -137.4], [-605.8, -144.3], [-603.9, -150.8]], ov = 0.6;
    const outer = K.offsetRing(hull, -ov), inner = K.offsetRing(hull, 7), yo = EAVE - ov * ((DTOP - EAVE) / 7);
    for (let i = 0; i < hull.length; i++) { const j = (i + 1) % hull.length, a = outer[i], b = outer[j], c = inner[j], d = inner[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (const bf of [B.roof, F.roof]) bf.q([a[0], yo, a[1]], [b[0], yo, b[1]], [c[0], DTOP, c[1]], [d[0], DTOP, d[1]], 1, 1, [[0, 0], [L * 0.5, 0], [L * 0.5, 3.8], [0, 3.8]]);
      B.dark.q([hull[i][0], EAVE, hull[i][1]], [hull[j][0], EAVE, hull[j][1]], [b[0], yo, b[1]], [a[0], yo, a[1]], 1, 1); }
    K.fillPoly(B.membrane, inner, DTOP, 0.5); K.fillPoly(F.membrane, inner, DTOP, 0.5);
    // cross gables over the N and S arms (aerial: dark gables pointing N and S)
    for (const [z0, z1] of [[-130, -114.9], [-146, -161.8]]) K.bar([[-575.4, z0], [-575.4, z1]], 16.2, EAVE, DTOP + 0.4, { roof: 'roof', ends: ['none', 'gable'], wallFn: () => {}, gableBuf: 'dbrick', ov: 0.5, gov: 0.4, rsu: 0.5, rsv: 0.5 });
  }

  // ---------- site ----------
  const C = [-563, -240];
  K.paths(data, C, 120);
  // north-court entrance plazas in front of the lobby steps (photo), and the south plaza at the OSM steps (x -538)
  K.fillPoly(B.conc, [[-593.6, -266.5], [-581.8, -266.5], [-581.8, -260.2], [-593.6, -260.2]], 0.055, 0.3);
  K.fillPoly(B.conc, [[-544.3, -266.5], [-532.5, -266.5], [-532.5, -260.1], [-544.3, -260.1]], 0.055, 0.3);
  K.fillPoly(B.conc, [[-544.3, -218.9], [-532.6, -218.9], [-532.6, -212], [-544.3, -212]], 0.055, 0.3);
  K.fillPoly(B.conc, [[-589.3, -290], [-586.1, -290], [-586.1, -266.4], [-589.3, -266.4]], 0.055, 0.3); // walk straight out to the court (photo)
  K.shrubs([[-592.6, -262.5], [-591.4, -263.4], [-582.8, -262.5], [-583.9, -263.4], [-543.2, -262.5], [-533.6, -262.5]], 0.7, 0.9);
  for (const [x, z] of [[-594.8, -267], [-580.6, -267]]) K.lamp(x, z);
  const spruce = new Set(['-586,-192', '-583,-185', '-574,-201', '-574,-211', '-546,-176', '-541,-193', '-543,-212', '-542,-207']);
  const trees = data.trees.filter(([x, z]) => Math.hypot(x - C[0], z - C[1]) < 120 && !K.inPoly(x, z, HALL) && !K.inPoly(x, z, DINE) && !(x > -594 && x < -581 && z < -257 && z > -292)).map(([x, z]) => (spruce.has(`${Math.round(x)},${Math.round(z)}`) ? [x, z, 'spruce'] : [x, z]));
  trees.push([-578.5, -270, 'spruce', 1.15], [-591, -276, 'spruce', 1.2], [-600, -268, 'spruce', 1.1], [-573, -279, 'spruce', 1.05], [-548, -270, 'spruce', 1.1], [-528, -272, 'spruce', 1.0]); // m: photo: big spruces either side of the NW entrance walk
  // the shared spruce palette (#1f3d2c) renders near-black at the entrance walk, where the viewpoint looks south into the sun
  // under the lower crowns: lift it for Wiley's spruces only
  const SPRUCE = ['#3a6448', '#447054'];
  const species = { spruce: { pal: { autumn: SPRUCE, summer: SPRUCE, spring: SPRUCE, winter: SPRUCE } } };
  return K.finish({ solids: [HALL, DINE], centre: C, trees, species, stats: {} });
}
