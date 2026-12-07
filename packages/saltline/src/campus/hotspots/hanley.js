// Bill and Sally Hanley Hall (HNLY): 2009-11, VOA Associates. Human Development and Family Studies, and part of the Miller Child
// Development Laboratory School, joined to Fowler House (fowler.js) by the 2-storey link (OSM way/1072474689, built here).
// OSM way/283275000; Purdue GIS footprint gis.hnly (simplified to its pier lines). build(G, zone) -> contract object.
// Read from reference/alt/hanley/ (arch163 the east entrance and State Street corner; commons Meredith South view the north side and the
// playground; Flickr 2010 construction view the overhang frame) and USGS 3DEP LiDAR (data/raw/alt-dorms-w/lidar-fowler.npz):
//  - 3 storeys of dark red-brown brick under one low clay-tile hip roof with a 2.5 m boxed overhang (light grey soffit at 12.3 m, thin dark
//    fascia, flat membrane top at 15.4 m); the State Street face kinks with the street (GIS), piers every 8.9 m with buff precast dots.
//  - each bay: tall ground storefront, beige metal spandrel and 2nd-floor window stacked in one recessed strip; buff band at the 3rd-floor
//    sill; the 3rd floor is a continuous ribbon of windows and white panels tucked under the soffit.
//  - entrance on the east face (GIS recess): glazed double door, two storefronts and a champagne-panel box canopy 7.7 x 3.3 m; red paver
//    patio with concrete bands, black mesh cafe sets, stainless bollard, bioswale with small birches along State Street.
//  - north: 1-storey white-panel lab-school wing on the playground (GIS ring), playground with shade sail, sand pit, slide tower, shed,
//    playhouse and black picket fence (commons photo). West and north elevations are not photographed close up; designed from the same rhythm.
import { kit, farTex, pbr } from './lib/g5-farwest-kit.js';
import { std } from './lib/common.js';
import { brickTex } from './lib/alt-dorms-w-tudor.js';
import { westSite, picnic, signTex, SU, SV } from './lib/alt-dorms-w-modern.js';
import { clayTile, hipRoof, panelTex, picketMat, paverTex, cafeSet, shadeSail, vq, fernMat, ferns, leafMat, leafyShrubs } from './lib/alt-dorms-w-fh.js';
import { upN } from './lib/g5-farwest-kit.js';
import data from './data/alt-dorms-w.json';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/hanley.json';

const NOTREES = typeof location !== 'undefined' && /[?&]notrees=1/.test(location.search); // comparison shots against tree-less archive photos

// simplified roof/wall polygon (GIS pier lines): S1 SW corner, State Street face east to the kink S2, east wing S3-S6, north face S6-S7, west jogs
const S = [[-768.93, 305.35], [-733.15, 296.49], [-723.66, 296.68], [-723.12, 268.4], [-733.05, 268.2], [-733.08, 276.76], [-764.64, 284.58], [-762.99, 291.12], [-770.88, 293.07]];
const WWE = [-733.11, 273.03]; // where the white wing meets the east wing's west face
const WW = [[-733.11, 273.03], [-745.62, 272.77], [-745.66, 274.91], [-751.21, 274.79], [-751.17, 272.66], [-763.56, 272.41], [-763.8, 284.38], [-764.64, 284.58], [-733.08, 276.76]];
const LINK = [[-723.3, 277.92], [-710.4, 277.92], [-710.45, 281.44], [-723.3, 281.44]];
const CAN = [[-723.5, 288.2], [-720.2, 288.2], [-720.2, 295.9], [-723.5, 295.9]];
const TOPW = 12.32, WWT = 5.1;

export async function build() {
  const K = kit('hanley', {
    leaf: leafMat({ base: [58, 90, 42], seed: 10 }),
    brick: std({ map: brickTex(81, [100, 56, 42]), roughness: 0.9 }), // dark red-brown blend (arch163; sampled pier ~124,87,66 in sun)
    buff: pbr('concrete034', { color: 0xdccfae, rough: 0.85, ns: 0.4 }),
    farW: std({ map: farTex({ wall: '#6e3428', win: '#39444c', frame: '#c9c1aa', bay: 2.35, storey: 4.1, ww: 1.4, wh: 2.6, sill: 0.6 }), roughness: 0.9 }),
    farWW: std({ map: farTex({ wall: '#dcdad4', win: '#3c4650', frame: '#b9bdc0', bay: 2.4, storey: 5.1, ww: 1.6, wh: 2.2, sill: 0.7, speckle: false }), roughness: 0.8 }),
    farG: std({ map: farTex({ wall: '#9aa0a4', win: '#3c4650', frame: '#80868a', bay: 4.3, storey: 4.6, ww: 2.6, wh: 2.6, sill: 1.0, speckle: false }), roughness: 0.6 }),
    roof: clayTile(0x9c9ca2), // red-brown tile-look roof (commons photo, ortho)
    soffit: std({ color: 0xe4e2dc, roughness: 0.6, metalness: 0.05, emissive: 0xaaa8a2 }), fascia: std({ color: 0x3a3734, roughness: 0.45, metalness: 0.5 }), // light metal soffit, lit by bounce light (arch163)
    alum: std({ color: 0xb9bdc0, roughness: 0.35, metalness: 0.7 }), // clear anodised frames
    beige: std({ color: 0xcdc3ab, roughness: 0.55, metalness: 0.2 }), wpan: std({ color: 0xe7e7e3, roughness: 0.5, metalness: 0.15 }),
    wpanel: std({ map: panelTex({ bg: '#e4e4e0', joint: '#b4b7b6', n: 2 }), roughness: 0.5, metalness: 0.15 }),
    cpanel: std({ map: panelTex({ bg: '#c8c5bd', joint: '#8f8c86', n: 1 }), roughness: 0.4, metalness: 0.35 }), // light silver-champagne metal panels (arch163)
    mdark: std({ color: 0x3b3c3e, roughness: 0.85 }), // the flat roof top reads black in the ortho
    gpanel: std({ map: panelTex({ bg: '#9da3a7', joint: '#6c7276', n: 4 }), roughness: 0.5, metalness: 0.3 }),
    plaque: std({ map: signTex('HANLEY HALL', { w: 1024, h: 320, bg: '#2a2725', fg: '#d8cfb8', border: '#d8cfb8', font: 'bold 120px Georgia, "Times New Roman", serif' }), roughness: 0.5, metalness: 0.4 }),
    sail: std({ color: 0xe2d6b6, roughness: 0.9 }), slide: std({ color: 0x3f8f3a, roughness: 0.45 }), sand: std({ color: 0xd6c69e, roughness: 1 }),
    fence: picketMat(), redw: std({ color: 0xa8392c, roughness: 0.8 }), shedw: std({ color: 0x6b4a33, roughness: 0.85 }), seam: std({ color: 0x4c3b30, roughness: 0.5, metalness: 0.4 }),
    fern: fernMat({ base: [66, 104, 46], seed: 5 }), fern2: fernMat({ base: [92, 112, 52], seed: 9 }), // ostrich fern / sedge-type native planting (arch163)
    pavers: std({ map: paverTex(), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
  }, { FAR: 250 }); leafyShrubs(K);
  const { B, F } = K;

  // ---------------------------------------------------------------- helpers
  const reveal = (f, s0, y0, s1, y1, dep, rv) => { const P = f.P; rv.q(P(s0, y0, 0), P(s0, y0, -dep), P(s0, y1, -dep), P(s0, y1, 0), SU, SV); rv.q(P(s1, y0, -dep), P(s1, y0, 0), P(s1, y1, 0), P(s1, y1, -dep), SU, SV); rv.q(P(s0, y1, 0), P(s0, y1, -dep), P(s1, y1, -dep), P(s1, y1, 0), SU, SV); rv.q(P(s0, y0, -dep), P(s0, y0, 0), P(s1, y0, 0), P(s1, y0, -dep), SU, SV); };
  const bars = (f, xs, ys, o, fw, deep = false, buf = B.alum) => {
    const s0 = xs[0], s1 = xs[xs.length - 1], y0 = ys[0], y1 = ys[ys.length - 1], cs = (v) => Math.max(s0, Math.min(s1, v)), cy = (v) => Math.max(y0, Math.min(y1, v));
    const put = deep ? (a, b, c, d) => K.blk(buf, f, a, b, c, d, o - 0.03, o + 0.05) : (a, b, c, d) => K.quad(buf, f, a, b, c, d, o);
    for (const x of xs) put(cs(x - fw / 2), y0, cs(x + fw / 2), y1);
    for (const y of ys) put(s0, cy(y - fw / 2), s1, cy(y + fw / 2));
  };
  const glaze = (f, s0, y0, s1, y1, o = {}) => {
    const dep = o.dep ?? 0.16, n = o.cols ?? Math.max(1, Math.round((s1 - s0) / 1.6)), xs = Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n), ys = [y0, ...(o.rows ?? []), y1];
    for (let i = 0; i < n; i++) for (let j = 0; j + 1 < ys.length; j++) K.pane(f, xs[i], ys[j], xs[i + 1], ys[j + 1], -dep, { tint: o.tint ?? [0.3, 0.37, 0.42], blinds: o.blinds ?? 0.22 });
    bars(f, xs, ys, -dep + 0.04, o.fw ?? 0.06, o.deep);
  };
  const strips = (a, b, w = 1.5, gap = 0.95, m = 0.45) => { const n = Math.max(0, Math.floor((b - a - 2 * m + gap) / (w + gap))), st = (a + b) / 2 - (n * w + (n - 1) * gap) / 2; return Array.from({ length: n }, (_, i) => [st + i * (w + gap), st + i * (w + gap) + w]); };
  const gaps = (piers, L) => { const r = [], ps = [...piers].sort((p, q) => p[0] - q[0]); let s = 0; for (const p of ps) { if (p[0] > s) r.push([s, p[0]]); s = Math.max(s, p[1]); } if (L > s) r.push([s, L]); return r; };

  // one Hanley elevation. o: y0 (wall base; 5.0 above the white wing), piers [[s0,s1,flat]], strips [[s0,s1]] (storefront + spandrel +
  // 2nd-floor window), up [[s0,s1]] (2nd-floor window only), ground [[s0,s1,y0,y1,type]] ('store' | 'door' = hole only), ribbon [s0,s1] | false
  const elev = (f, o = {}) => {
    const L = f.L, y0 = o.y0 ?? -0.5, low = y0 < 0.5, holes = [];
    const SS = o.strips ?? [], U = o.up ?? [], G = low ? o.ground ?? [] : [], P = o.piers ?? [], rb = o.ribbon === false ? null : o.ribbon ?? [0.9, L - 0.9];
    for (const [a, b] of SS) holes.push([a, low ? 0.45 : 5.25, b, 7.75]);
    for (const [a, b] of U) holes.push([a, 5.25, b, 7.75]);
    for (const g of G) holes.push([g[0], g[2] ?? 0.45, g[1], g[3] ?? 3.55]);
    if (rb) holes.push([rb[0], 8.95, rb[1], TOPW]);
    K.wall(B.brick, f, 0, y0, L, TOPW, holes, SU, SV);
    if (o.far !== false) K.quad(F.farW, f, 0, y0, L, TOPW, 0, 1 / 2.35, 1 / 4.1);
    for (const [a, b] of SS) {
      const yb = low ? 0.45 : 5.25; reveal(f, a, yb, b, 7.75, 0.2, B.brick);
      if (low) { glaze(f, a, 0.45, b, 3.5, { rows: [2.85], dep: 0.18, deep: true }); K.quad(B.beige, f, a, 3.5, b, 5.25, -0.17); bars(f, [a, b], [3.5, 5.25], -0.15, 0.06); }
      glaze(f, a, 5.25, b, 7.75, { rows: [5.95], dep: 0.18 });
    }
    for (const [a, b] of U) { reveal(f, a, 5.25, b, 7.75, 0.2, B.brick); glaze(f, a, 5.25, b, 7.75, { rows: [5.95], dep: 0.18, cols: b - a > 2 ? 2 : 1, tint: o.utint }); K.blk(B.buff, f, a - 0.08, 5.12, b + 0.08, 5.25, -0.02, 0.06); }
    for (const g of G) if (g[4] === 'store') { const ya = g[2] ?? 0.45, yb = g[3] ?? 3.55; reveal(f, g[0], ya, g[1], yb, 0.2, B.brick); glaze(f, g[0], ya, g[1], yb, { rows: [2.85], dep: 0.18, deep: true }); }
    if (rb) { // 3rd-floor ribbon: windows alternating with white panels, a white panel band up to the soffit
      const [a, b] = rb, n = Math.max(1, Math.round((b - a) / 2.3)), m = (b - a) / n, g = m * 0.62;
      reveal(f, a, 8.95, b, TOPW, 0.14, B.wpan);
      for (let i = 0; i < n; i++) { const s = a + i * m; glaze(f, s, 8.95, s + g, 11.8, { dep: 0.14, cols: 1, blinds: 0.45 }); K.quad(B.wpan, f, s + g, 8.95, s + m, 11.8, -0.12); }
      K.quad(B.wpan, f, a, 11.8, b, TOPW, -0.12); bars(f, Array.from({ length: n + 1 }, (_, i) => a + i * m), [8.95, 11.8], -0.1, 0.07);
      K.blk(B.buff, f, a - 0.04, 8.85, b + 0.04, 8.95, -0.02, 0.05);
    }
    // piers (proud, full height) with buff dots; base course; buff band at the 3rd-floor sill
    for (const [a, b, flat] of P) {
      if (!flat) K.blk(B.brick, f, a, y0, b, TOPW, 0, 0.12, SU, SV);
      for (const y of [2.95, 6.6]) if (y > y0 + 0.2) K.blk(B.buff, f, a + 0.09, y, b - 0.09, y + 0.3, flat ? -0.01 : 0.11, flat ? 0.03 : 0.15);
    }
    for (const s of o.dots ?? []) for (const y of [2.95, 6.6]) if (y > y0 + 0.2) K.blk(B.buff, f, s - 0.22, y, s + 0.22, y + 0.3, -0.01, 0.03);
    if (low) for (const [a, b] of gaps(G.filter((g) => g[4] === 'door').map((g) => [g[0], g[1]]), L)) K.blk(B.buff, f, a - (a ? 0 : 0.02), -0.5, b + (b < L ? 0 : 0.02), 0.45, 0, 0.05);
    K.blk(B.buff, f, -0.02, 8.3, L + 0.02, 8.62, 0, 0.16);
  };
  const FS = K.ringFaces(S);
  const zs = (f, x, z) => f.at(x, z);
  const pz = (f, x, z0, z1, flat) => { const a = zs(f, x, z0), b = zs(f, x, z1); return [Math.min(a, b), Math.max(a, b), flat]; };
  const px = (f, x0, z0, x1, z1, flat) => { const a = zs(f, x0, z0), b = zs(f, x1, z1); return [Math.min(a, b), Math.max(a, b), flat]; };
  const fill = (f, piers, w = 1.4, gap = 0.95) => gaps(piers, f.L).flatMap(([a, b]) => strips(a, b, w, gap, b - a > 4 ? 0.7 : 0.35));

  // ---------------------------------------------------------------- roof (soffit at 12.3 m, eave 12.6 m, flat top 15.4 m)
  const hr = hipRoof(K, S, { wall: 13.6, slope: 0.4, ov: 2.5, inset: 4.5, fh: 0.3, rsu: 0.2, top: 'mdark' });
  for (const [x, z, w, d, h] of [[-752, 291, 3.2, 2.2, 1.4], [-741, 288.5, 2.4, 1.8, 1.2], [-728.3, 280, 1.6, 2.4, 1.1]]) { // rooftop units on the flat top
    K.box(B.white, x - w / 2, hr.yi, z - d / 2, x + w / 2, hr.yi + h - 0.1, z + d / 2); K.box(B.coping, x - w / 2 - 0.04, hr.yi + h - 0.1, z - d / 2 - 0.04, x + w / 2 + 0.04, hr.yi + h, z + d / 2 + 0.04); K.cyl(B.dark, x, z, 0.32, hr.yi + h, hr.yi + h + 0.08, 8);
  }
  for (const [x, z] of [[-760, 293], [-746, 290], [-735, 289], [-728, 286]]) { K.cyl(B.coping, x, z, 0.16, hr.yi, hr.yi + 0.6, 8); K.cyl(B.coping, x, z, 0.24, hr.yi + 0.6, hr.yi + 0.7, 8, 0.05); }

  // ---------------------------------------------------------------- facades
  { // State Street face (S1-S2): corner piers, 0.6 m piers at 2.75 m in the west bay, 1.2 m piers every 8.9 m (GIS jogs)
    const f = FS[0], P = [px(f, -768.93, 305.35, -767.94, 305.1, true), px(f, -765.8, 304.45, -765.2, 304.38), px(f, -763.05, 303.78, -762.45, 303.7), px(f, -760.3, 303.09, -759.1, 302.87), px(f, -751.42, 300.97, -750.23, 300.72), px(f, -742.56, 298.78, -741.38, 298.53), px(f, -733.7, 296.59, -733.15, 296.49, true)];
    elev(f, { piers: P, strips: fill(f, P, 1.5, 0.95) });
  }
  { // east wing's State Street face (S2-S3): two strips by the kink, brick mass at the corner
    const f = FS[1]; elev(f, { strips: [[1.0, 2.5], [3.4, 4.9]], dots: [6.6, 8.1] });
  }
  const E = FS[2]; { // east face (S3-S4): corner pier, door recess, storefronts under the canopy, link, lab-school strips at the north end
    const f = E, x = -723.4, Z = (z) => zs(f, x, z), I = (z0, z1) => [Math.min(Z(z0), Z(z1)), Math.max(Z(z0), Z(z1))];
    const P = [[...I(295.66, 296.68), true], [...I(292.8, 293.42)], [...I(290.3, 290.9)], [...I(286.51, 287.73)], [...I(283.65, 284.27)], [...I(278.57, 279.59)], [...I(268.4, 269.41), true]];
    const D = I(293.42, 295.66);
    elev(f, { piers: P, ground: [[D[0] + 0.1, D[1] - 0.1, 0, 3.6, 'door'], [...I(290.9, 292.8), 0.45, 3.6, 'store'], [...I(288.75, 290.3), 0.45, 3.6, 'store'], [...I(284.6, 286.2), 0.6, 3.4, 'store']],
      up: [I(293.5, 295.45), I(291.0, 292.6), I(288.8, 290.2), I(284.6, 286.2), I(282.0, 283.4)], strips: [I(275.3, 276.8), I(272.6, 274.1), I(269.9, 271.4)], dots: [Z(288.0), Z(282.6), Z(277.9) + 0.4] });
    // entrance: recessed glazed double door with transom, threshold, pulls, sconce, plaque
    const [a, b] = [D[0] + 0.1, D[1] - 0.1], c = (a + b) / 2;
    reveal(f, a, 0, b, 3.6, 0.4, B.brick); K.quad(B.alum, f, a, 0, b, 3.6, -0.42);
    glaze(f, a + 0.1, 0.0, b - 0.1, 3.5, { dep: 0.36, cols: 2, rows: [2.45], fw: 0.1, deep: true, blinds: 0, tint: [0.14, 0.17, 0.19] });
    for (const sd of [-1, 1]) K.blk(B.steel, f, c + sd * 0.12 - 0.015, 0.9, c + sd * 0.12 + 0.015, 1.5, -0.32, -0.26);
    K.fillPoly(B.conc, [f.P(a, 0, 0).filter((_, i) => i !== 1), f.P(b, 0, 0).filter((_, i) => i !== 1), f.P(b, 0, -0.4).filter((_, i) => i !== 1), f.P(a, 0, -0.4).filter((_, i) => i !== 1)], 0.03, 0.5);
    const pl = (s0, s1, y0, y1) => B.plaque.q(f.P(s0, y0, 0.135), f.P(s1, y0, 0.135), f.P(s1, y1, 0.135), f.P(s0, y1, 0.135), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const cp = I(295.66, 296.68); pl(cp[0] + 0.1, cp[1] - 0.1, 2.35, 2.62); // small dark plaque on the corner pier (arch163)
  }
  { // north end of the east wing (S4-S5), facing the playground walk
    const f = FS[3]; elev(f, { strips: strips(0, f.L, 1.4, 1.05, 1.0) });
  }
  { // east wing's west face: exposed north of the white wing, above it to the south
    const n = FS[4].n, fa = K.face(S[4], WWE, n), fb = K.face(WWE, S[5], n);
    elev(fa, { strips: [[fa.L / 2 - 0.75, fa.L / 2 + 0.75]], ribbon: [0.9, fa.L] }); elev(fb, { y0: 5.0, up: [[fb.L / 2 - 0.7, fb.L / 2 + 0.7]], ribbon: [0, fb.L - 0.9] });
  }
  { // north face above the white wing (S6-S7): big 2nd-floor windows (commons photo)
    const f = FS[5]; elev(f, { y0: 5.0, up: strips(0, f.L, 2.8, 1.3, 0.9), utint: [0.3, 0.5, 0.47] }); // green-tinted glass (commons photo)
  }
  { // west faces: S7-S8 and the S8-S9 jog full height; S9-S1 with the 1 m brick chase and 0.6 m piers (GIS)
    const f6 = FS[6], f7 = FS[7], f8 = FS[8];
    elev(f6, { strips: strips(0, f6.L, 1.4, 1.4, 0.8) }); elev(f7, { strips: strips(0, f7.L, 1.4, 1.2, 0.8) });
    const P = [pz(f8, -770.9, 293.07, 293.6, true), pz(f8, -770.4, 295.42, 296.66, true), pz(f8, -770.4, 298.81, 299.41), pz(f8, -770.0, 301.57, 302.18), pz(f8, -769.2, 304.34, 305.35, true)];
    elev(f8, { piers: P, strips: fill(f8, P, 1.4, 0.95) });
    K.prism(B.brick, [[-770.3, 295.42], [-771.31, 295.66], [-771.07, 296.66], [-770.06, 296.42]], 0, TOPW, SU, SV); // brick chase (GIS jog)
  }

  // ---------------------------------------------------------------- canopy over the entrance: champagne metal box, light soffit, downlights
  {
    K.prism(B.cpanel, CAN, 3.85, 5.05, 1 / 1.55, 1 / 1.2, { top: false });
    K.fillPoly(B.membrane, CAN, 5.04, 0.5);
    let q = CAN.map(([x, z]) => [x, 3.85, z]); if (upN(q[0], q[1], q[2]) > 0) q = [q[0], q[3], q[2], q[1]]; B.soffit.q(...q, 0.5, 0.5);
    for (const z of [289.5, 291.9, 294.3]) for (const x of [-722.6, -721.1]) K.cyl(B.lampglass, x, z, 0.09, 3.83, 3.85, 6);
    K.cyl(B.steel, -721.9, 294.7, 0.1, 0, 1.0, 10); K.cyl(B.steel, -721.9, 294.7, 0.1, 1.0, 1.06, 10, 0.06); // stainless bollard
  }

  // ---------------------------------------------------------------- white-panel lab-school wing (1 storey, on the playground)
  {
    const onBar = (p) => Math.abs((p[0] + 733.08) * 0.2404 + (p[1] - 276.76) * 0.9707) < 0.3 && p[0] < -733.0;
    for (const f of K.ringFaces(WW)) {
      const m = f.P(f.L / 2, 0, 0); if (onBar([m[0], m[2]]) || (Math.abs(m[0] + 733.1) < 0.2 && m[2] > 272.9)) continue;
      const notch = Math.abs(m[2] - 274.85) < 0.2, west = f.n[0] < -0.9, side = f.L < 2.5;
      let ops = [];
      if (notch) ops = [{ s0: f.L / 2 - 1.6, y0: 0, s1: f.L / 2 + 1.6, y1: 2.9, door: true }];
      else if (!side) { ops = strips(0, f.L, 1.6, 0.8, 0.8).map(([a, b]) => ({ s0: a, y0: 0.7, s1: b, y1: 2.9 })); if (!west && m[0] < -752) { const ds = f.at(-757.6, 272.5); ops = ops.filter((o) => Math.abs((o.s0 + o.s1) / 2 - ds) > 1.5); ops.push({ s0: ds - 0.5, y0: 0, s1: ds + 0.5, y1: 2.4, door: true }); } }
      K.wall(B.wpanel, f, 0, -0.3, f.L, WWT, ops.map((o) => [o.s0, o.y0, o.s1, o.y1]), 1 / 2.4, 1 / 2.4);
      K.quad(F.farWW, f, 0, -0.3, f.L, WWT, 0, 1 / 2.4, 1 / 5.1);
      for (const o of ops) {
        reveal(f, o.s0, o.y0, o.s1, o.y1, 0.14, B.wpan);
        if (o.door) glaze(f, o.s0, o.y0, o.s1, o.y1, { dep: 0.14, cols: o.s1 - o.s0 > 2 ? 3 : 1, rows: [o.y1 - 0.55], fw: 0.09, deep: true, blinds: 0 });
        else glaze(f, o.s0, o.y0, o.s1, o.y1, { dep: 0.14, cols: 1, rows: [2.25], blinds: 0.5 });
      }
      K.blk(B.conc, f, -0.01, -0.3, f.L + 0.01, 0.25, 0, 0.03);
    }
    K.flatRoof(WW, 4.6, { ph: WWT - 4.6, t: 0.3, cop: 'coping' });
    K.box(B.wpan, -751.21, 2.95, 271.5, -745.62, 3.2, 274.85); // entry canopy in the notch
    for (const [x, z] of [[-756, 278], [-742, 276]]) { K.box(B.white, x - 1.1, 4.62, z - 0.8, x + 1.1, 5.6, z + 0.8); K.box(B.coping, x - 1.14, 5.6, z - 0.84, x + 1.14, 5.68, z + 0.84); }
  }

  // ---------------------------------------------------------------- link to Fowler: brick ground storey, grey square-panel upper storey proud 0.25 m
  {
    for (const f of K.ringFaces(LINK)) {
      if (Math.abs(f.n[0]) > 0.9) continue;
      const south = f.n[1] > 0, L = f.L;
      const gops = south ? [[1.0, 0, 2.9, 2.9, 'door'], [5.0, 0.8, 6.6, 3.2], [8.4, 0.8, 10.0, 3.2]] : [[3.0, 0.8, 4.6, 3.2], [7.6, 0.8, 9.2, 3.2]];
      const g = gops.map(([a, y0, b, y1, t]) => { const s0 = south ? a : L - b, s1 = south ? b : L - a; return [s0, y0, s1, y1, t]; });
      K.wall(B.brick, f, 0, -0.5, L, 4.5, g.map((o) => o.slice(0, 4)), SU, SV);
      for (const [s0, y0, s1, y1, t] of g) { reveal(f, s0, y0, s1, y1, 0.18, B.brick); glaze(f, s0, y0, s1, y1, { dep: 0.18, cols: t ? 2 : 1, rows: t ? [2.35] : [2.4], fw: t ? 0.09 : 0.06, deep: !!t, blinds: t ? 0 : 0.4 }); if (!t) K.blk(B.buff, f, s0 - 0.06, y0 - 0.1, s1 + 0.06, y0, -0.02, 0.06); }
      K.blk(B.buff, f, -0.01, -0.5, L + 0.01, 0.4, 0, 0.04);
      const o = 0.25, f2 = K.face(f.P(0, 0, o).filter((_, i) => i !== 1), f.P(L, 0, o).filter((_, i) => i !== 1), f.n);
      const ups = [[1.2, 3.8], [5.15, 7.75], [9.1, 11.7]].map(([a, b]) => [a, 5.4, b, 8.2]);
      K.wall(B.gpanel, f2, 0, 4.4, L, 9.6, ups, 1 / 4.8, 1 / 4.8);
      for (const [s0, y0, s1, y1] of ups) { reveal(f2, s0, y0, s1, y1, 0.2, B.gpanel); glaze(f2, s0, y0, s1, y1, { dep: 0.2, cols: 2, rows: [], fw: 0.07, blinds: 0.35 }); }
      K.blk(B.gpanel, f, 0, 4.4, L, 4.5, 0, o); // underside of the overhang
      K.quad(F.farG, f2, 0, -0.5, L, 9.6, 0, 1 / 4.3, 1 / 4.6);
    }
    K.flatRoof(LINK, 9.2, { ph: 0.4, t: 0.3, cop: 'coping', copO: 0.3 });
  }

  // ---------------------------------------------------------------- site: patio, bioswale, playground
  K.fillPoly(B.pavers, [[-723.4, 281.6], [-715.3, 281.6], [-715.3, 288.7], [-717.6, 288.9], [-717.6, 292.3], [-715.3, 292.4], [-716.2, 298.9], [-723.4, 298.9]], 0.065, 0.25);
  for (const [x, z, a] of [[-717.9, 284.6, 0.3], [-718.6, 287.6, 0.9], [-717.2, 294.6, 0.2], [-719.4, 297.6, 0.5]]) cafeSet(K, x, z, a);
  { // State Street walk and bioswale (native planting, small birches) along the south face
    const f = FS[0], P = (s, o) => { const p = f.P(s, 0, o); return [p[0], p[2]]; };
    K.fillPoly(B.conc, [P(26, 0), P(f.L, 0), P(f.L, 2.2), P(26, 2.2)], 0.05, 0.3);
    K.fillPoly(B.mulch, [P(1.0, 0.3), P(26, 0.3), P(26, 2.2), P(f.L - 1.5, 2.4), P(f.L - 1.5, 7.0), P(18, 7.0), P(14, 9.5), P(1.0, 9.5)], 0.045, 0.5);
    const pts = []; for (let s = 2.2; s < f.L - 2; s += 1.25) for (const o of [1.0, 2.6, 4.2, 5.8, 7.3, 8.7]) if (!(s > 26 && o < 2.4) && (o < 6.5 || s < 14)) pts.push(P(s + (o % 2.5) * 0.3, o + (Math.sin(s * 3.1 + o) * 0.25)));
    // lush native bed (arch163): a carpet of fern rosettes in two greens, low mounds, and taller clumps between
    ferns(B.fern, pts.filter((_, i) => i % 3 !== 2), { r: 0.75, h: 0.6 }); ferns(B.fern2, pts.filter((_, i) => i % 3 === 2), { r: 0.6, h: 0.45, n: 9, w: 0.22 });
    K.shrubs(pts.filter((_, i) => i % 5 === 0), 0.45, 0.55);
    const tall = []; for (let s = 2.8; s < f.L - 2; s += 2.1) for (const o of [1.8, 4.9]) if (!(s > 26 && o < 2.4)) tall.push(P(s + Math.sin(s) * 0.4, o + 0.4)); K.shrubs(tall.filter((_, i) => i % 2 === 0), 0.5, 1.15);
  }
  { // corner planting by the entrance walk (arch163: lush native bed SW of the door)
    const bed = [[-734.5, 297.4], [-724.1, 297.2], [-724.1, 299.6], [-729.0, 299.7], [-734.5, 300.6]];
    K.fillPoly(B.mulch, bed, 0.045, 0.5);
    const pts = []; for (let x = -733.9; x < -724.6; x += 0.95) for (const z of [297.95, 298.95, 299.85]) if (z < 299.4 || x < -729.4) pts.push([x + Math.sin(x * 2.3 + z) * 0.2, z]);
    ferns(B.fern, pts, { r: 0.75, h: 0.62 }); ferns(B.fern2, pts.map(([x, z]) => [x + 0.48, z + 0.3]).filter(([x, z]) => z < 299.6 || x < -729.4), { r: 0.55, h: 0.45, n: 9, w: 0.22 });
    K.shrubs([[-732.6, 298.7], [-727.4, 298.6]], 0.6, 1.2);
  }
  const birch = [[-765, 309.2], [-757.3, 307.3], [-749.5, 305.5], [-741.6, 303.4], [-736.5, 302.1], [-761.5, 308.3]].map(([x, z]) => [x, z, 'pear', 0.62]);
  { // playground: shade sail, sand pit, slide tower, shed, playhouse, picnic table, picket fence
    shadeSail(K, [[-757.6, 257.2], [-749.8, 256.0], [-753.2, 264.4]], { h: [3.3, 2.7, 3.0] });
    const [cx, cz, r] = [-745.2, 262.2, 2.2]; // timber-edged sand pit
    for (let i = 0; i < 16; i++) { const a0 = (i / 16) * 6.283, a1 = ((i + 1) / 16) * 6.283; const p = (a, rr, y) => [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr];
      B.wood.q(p(a1, r, 0), p(a0, r, 0), p(a0, r, 0.32), p(a1, r, 0.32), 1, 1); B.wood.q(p(a0, r - 0.2, 0.1), p(a1, r - 0.2, 0.1), p(a1, r - 0.2, 0.32), p(a0, r - 0.2, 0.32), 1, 1); B.wood.q(p(a1, r, 0.32), p(a0, r, 0.32), p(a0, r - 0.2, 0.32), p(a1, r - 0.2, 0.32), 1, 1); }
    K.fillPoly(B.sand, Array.from({ length: 16 }, (_, i) => [cx + Math.cos((i / 16) * 6.283) * (r - 0.2), cz + Math.sin((i / 16) * 6.283) * (r - 0.2)]), 0.14, 0.5);
    { // slide tower: four timber posts, deck, green roof panel, green slide, ladder; play mulch under it
      const [x, z] = [-765.0, 254.6];
      K.fillPoly(B.mulch, Array.from({ length: 12 }, (_, i) => [x + 0.6 + Math.cos((i / 12) * 6.283) * 3.6, z + Math.sin((i / 12) * 6.283) * 3.0]), 0.04, 0.5);
      for (const [u, v] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) K.box(B.wood, x + u - 0.06, 0, z + v - 0.06, x + u + 0.06, 2.9, z + v + 0.06);
      K.box(B.wood, x - 0.85, 1.15, z - 0.85, x + 0.85, 1.25, z + 0.85);
      B.slide.q([x - 1.0, 2.75, z - 1.0], [x + 1.0, 2.75, z - 1.0], [x + 1.0, 3.25, z], [x - 1.0, 3.25, z], 1, 1); B.slide.q([x + 1.0, 2.75, z + 1.0], [x - 1.0, 2.75, z + 1.0], [x - 1.0, 3.25, z], [x + 1.0, 3.25, z], 1, 1);
      for (const w of [-0.3, 0.3]) for (const [h0, h1] of [[1.25, 0.3], [1.55, 0.6]]) { const yy = h0 === 1.25 ? 0 : 1; B.slide.q([x + 0.85, h0, z + w], [x + 3.4, h1, z + w], [x + 3.4, h1 + 0.35 * yy + 0.02, z + w], [x + 0.85, h0 + 0.35 * yy + 0.02, z + w], 1, 1); }
      B.slide.q([x + 0.85, 1.27, z - 0.3], [x + 3.4, 0.32, z - 0.3], [x + 3.4, 0.32, z + 0.3], [x + 0.85, 1.27, z + 0.3], 1, 1);
      B.slide.q([x + 3.4, 0.32, z - 0.3], [x + 3.9, 0.3, z - 0.3], [x + 3.9, 0.3, z + 0.3], [x + 3.4, 0.32, z + 0.3], 1, 1);
      for (const w of [-0.3, 0.3]) K.box(B.wood, x - 1.6, 0, z + w - 0.03, x - 0.85, 1.3, z + w + 0.03); for (let y = 0.3; y < 1.2; y += 0.3) K.box(B.steel, x - 1.25, y, z - 0.3, x - 1.2, y + 0.04, z + 0.3);
    }
    // OSM sheds: s3 the brown storage shed on the north fence (way/988509818), s1 a red playhouse (way/988509816), s2 a storage box (way/988509817)
    K.bar([[-758.95, 246.8], [-751.66, 246.8]], 3.75, 2.6, 3.5, { ends: ['gable', 'gable'], wall: B.shedw, gableBuf: 'shedw', roof: 'seam', soffit: 'shedw', ov: 0.25, gov: 0.2, rsu: 1, rsv: 1 });
    K.box(B.dark, -756.4, 0, 248.68, -754.6, 2.1, 248.72); K.box(B.dark, -754.2, 1.0, 248.68, -753.2, 1.8, 248.72);
    K.bar([[-772.98, 263.55], [-772.98, 261.67]], 1.12, 1.45, 2.0, { ends: ['gable', 'gable'], wall: B.redw, gableBuf: 'redw', roof: 'seam', soffit: 'redw', ov: 0.15, gov: 0.12 });
    K.box(B.dark, -772.41, 0.35, 262.3, -772.39, 1.1, 262.9);
    K.box(B.shedw, -773.8, 0, 265.4, -772.34, 1.2, 266.58); K.box(B.seam, -773.85, 1.2, 265.36, -772.29, 1.3, 266.62);
    picnic(K, -744.2, 253.2, 0.4);
    K.bench(-744.6, 268.6, Math.PI, 1.8);
    // fence: east side x -737, north z 246.5, west x -769.5, back to the wing; gates where the walks cross
    const fence = [[-733.1, 268.5], [-737.0, 268.5], [-737.0, 244.3], [-775.6, 244.3], [-775.6, 271.0], [-763.7, 272.4]], gates = [[-736.6, 261.9, 1.6], [-769.6, 271.7, 1.6]];
    for (let i = 0; i + 1 < fence.length; i++) {
      const a = fence[i], b = fence[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [d[1], -d[0]];
      let cuts = [[0, L]];
      for (const [gx, gz, gw] of gates) { const t = (gx - a[0]) * d[0] + (gz - a[1]) * d[1], off = Math.abs((gx - a[0]) * n[0] + (gz - a[1]) * n[1]); if (off < 1.5 && t > 0 && t < L) cuts = cuts.flatMap(([u, v]) => (t - gw / 2 > u && t + gw / 2 < v ? [[u, t - gw / 2], [t + gw / 2, v]] : [[u, v]])); }
      for (const [u, v] of cuts) {
        const p = [a[0] + d[0] * u, a[1] + d[1] * u], q = [a[0] + d[0] * v, a[1] + d[1] * v];
        vq(B.fence, p, q, 0.04, 1.24, n, 1, 1 / 1.2);
        const np = Math.max(1, Math.round((v - u) / 2.4)); for (let k = 0; k <= np; k++) { const t = u + ((v - u) * k) / np; K.box(B.iron, a[0] + d[0] * t - 0.04, 0, a[1] + d[1] * t - 0.04, a[0] + d[0] * t + 0.04, 1.32, a[1] + d[1] * t + 0.04); }
      }
    }
  }
  const site = westSite(K, { id: 'hanley', centre: [-746, 287], r: 62, avoid: [data.gis.hnly.ring, LINK, WW, data.osm.s1.ring, data.osm.s2.ring, data.osm.s3.ring],
    lamps: [[-777.2, 266], [-777.2, 284], [-737.5, 304.5], [-756, 308.5], [-725.5, 301.5], [-736.2, 256], [-754.6, 243.0]],
    racks: [[-727.5, 300.4, 0, 4], [-773.4, 290.5, Math.PI / 2, 4]], benches: [[-762.2, 246.4, 0, 1.8]],
    treeGap: 2.5, noTree: [[-765, 254.6, 4], [-745.2, 262.2, 3], [-755.3, 246.8, 4], [-753.5, 259.2, 4], [-773, 264, 3], [-715, 303.5, 5]] });

  const h = K.finish({ solids: [data.gis.hnly.ring, LINK], centre: [-746, 287], trees: NOTREES ? [] : [...site.trees, ...birch], stats: {} });
  const vx = -705, vz = 312, tx = -728, tz = 290;
  // room-kit interior from the FMS plan (auto mode: the east door and the lab-school notch door are the entrances)
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, replaces: ['way/283275000', 'way/1072474689', 'way/988509816', 'way/988509817', 'way/988509818'] }, { auto: true });
}
