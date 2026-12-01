// g1-core copy of src/campus/walc.js (hifi/g1-core), upgraded here so the shared module stays untouched; used by hotspots/walc.js.
// Wilmeth Active Learning Center (WALC, way/508846031, local ~(70,-2)), generated in code (no glb). buildWalc(G) -> Group.
// Everything below is MEASURED (docs/walc-hifi.md), in the campus frame (x east, z south, y up from the LiDAR ground), not taken from the OSM polygon
// (that polygon traces the roof edge, about 2 m outside the walls):
//   plan, ridges, eaves, flat roofs, monitor, notches: Google mesh top-down height/ortho (0.087 m px) + horizontal slices, cross-checked with LiDAR (data/pilot/roofs.json);
//   facades (bays, windows, belts, piers, lettering band): Apple Maps frames west-mid / east-mid / south-mid rectified with fitted camera poses (tools/walc-apple.json);
//   colonnade glazing, canopies, doors, pavilion proportions: Street View 2021 frame (heights rescaled to the Apple datum, they were 17% too tall before);
//   north face: the 2018 Purdue photo (reference/purdue-photos/walc-news-plant-wilmeth-now2LO.jpg), cross-ratio along the face, east half mirrored.
// Massing: two 3-storey brick pavilions under clay-tile hips joined on the west by a gabled bar (7 glazed bays between limestone piers over an open colonnade),
// a flat-roofed block with a glazed monitor in the middle, stair towers and a low lobe on the east, a 3-sided bay on the south.
// One mesh per material; near (detail) / far (textured boxes) LOD; roofs always drawn.
import { CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, NoColorSpace, RepeatWrapping, SphereGeometry, SRGBColorSpace, TextureLoader, Vector2 } from 'three';
import { Bucket, ring, offset, cap } from '../../facades.js';
import { clearArchGlassMaterial, parallaxGlassMaterial } from './glass.js';
import { createInterior } from './interior-kit.js';

const BASE = import.meta.env.BASE_URL + 'campus/walk/walc/';
// ---- measured levels (m) ----
const TOP = 16.55, YE = 17.0, SL = 0.42, YF = 16.2, YL = 7.2, DECK = 0.24; // pavilion wall top = soffit, tile edge, hip pitch (22.8 deg), flat roof, lobe roof, plaza deck
const BANDS = [[0, 1.0, 0.08], [4.8, 5.35, 0.09], [14.5, 14.72, 0.05], [15.75, TOP, 0.06]]; // limestone plinth, belt, string at the 3rd-floor heads, frieze: [y0, y1, proud]
const HIPS = [{ X0: 41.4, X1: 101.0, Z0: -56.05, Z1: -33.0, notch: [65.5, 67.95, -38.0] }, { X0: 41.5, X1: 101.0, Z0: 5.45, Z1: 30.55, notch: [66.8, 74.4, 10.5] }]; // roof edges; notch [x0, x1, z depth] cut into the inner slope
const BAR = { xw: 45.2, yw: 16.0, xs: 43.95, xr: 54.4, xe: 60.3, s: 0.41 }; // west bar gable: eave x / height, stair-bay eave x, ridge x, east edge x, pitch
const COLX = 48.4, PD = 0.7, PW = 1.08, CZ0 = -28.1, CZ1 = 7.5, PITCH = (CZ1 - CZ0) / 7, STORE = 2.2, TOPC = 15.6; // colonnade: glazing plane, pier depth/width, z range, bay pitch 5.086 m, storefront recess, soffit
const IX = 89.5, EX = 99.9, LX = 95.9; // inner block east wall, tower / wing east faces, lobe east wall
// wall footprint, interior on the left (outward normal = (dz, -dx))
const RING = [[43.4, -54.5], [98.9, -54.5], [98.9, -36.4], [EX, -36.4], [EX, -27.6], [EX, -21.75], [LX, -21.75], [LX, 0.9], [EX, 0.9], [EX, 7.5], [EX, 16.25], [98.9, 16.25], [98.9, 28.6],
  [63.4, 28.6], [59.0, 33.3], [48.9, 33.3], [44.5, 28.6], [43.5, 28.6], [43.5, 7.5], [COLX, 7.5], [COLX, CZ0], [46.0, CZ0], [46.0, -35.0], [43.4, -35.0]];
const pierU = (k) => Math.max(0, Math.min(CZ1 - CZ0, k * PITCH)); // pier centres along the colonnade, from the south end
// collision: the building is HOLLOW (walk-in interior, see buildWalcInterior). Solid blocks where there is no interior (the two
// pavilions, the stair towers), thin wall prisms around the enterable ground floor, open doorways W1/W2 (west storefront), E1/E2
// (east portals) and E3 (south pavilion east entrance), the free-standing colonnade piers. Lintels / slabs / stairs are boxes
// emitted by buildWalcInterior. floor: plaza deck under the colonnade (kept for walk.js; the hotspot uses deck boxes instead).
export const WALC_OUTER_RING = RING;
export const rc = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const OS = (poly, topY = 16.6) => ({ poly, baseY: -2, topY });
const W1Z = [CZ1 - PITCH + 0.75, CZ1 - 0.75], W2Z = [CZ1 - 7 * PITCH + 0.75, CZ1 - 6 * PITCH - 0.75]; // storefront door openings (z)
export const WALC_DOORS = { W1: W1Z, W2: W2Z, E1: [-26.7, -22.65], E2: [1.8, 6.6], E3: [19.2, 24.2] };
export const WALC_SOLIDS = [
  OS([[43.4, -54.5], [98.9, -54.5], [98.9, -36.4], [EX, -36.4], [EX, -27.2], [88.5, -27.2], [88.5, -34.6], [51.0, -34.6], [51.0, -28.1], [46.0, -28.1], [46.0, -35.0], [43.4, -35.0]]), // north pavilion + stair bay + north stair tower
  OS([[43.5, 7.5], [88.5, 7.5], [88.5, 28.6], [63.4, 28.6], [59.0, 33.3], [48.9, 33.3], [44.5, 28.6], [43.5, 28.6]]), // south pavilion + bay
  OS(rc(88.5, 24.2, 98.9, 28.6)), OS([[92.5, 7.5], [EX, 7.5], [EX, 16.25], [98.9, 16.25], [98.9, 19.2], [92.5, 19.2]]), // south pavilion SE corner, south stair tower
  ...[[-28.1, W2Z[0]], [W2Z[1], W1Z[0]], [W1Z[1], CZ1]].map(([a, b]) => OS(rc(50.45, a, 50.75, b), 4.85)), // storefront between the doors
  OS(rc(99.5, -27.2, EX, -26.7), 7.5), OS(rc(99.5, -22.65, EX, -21.75), 7.5), OS(rc(95.5, -22.15, EX, -21.75), 7.5), // E1 wing jambs, E(5) wall
  OS(rc(95.5, -21.75, LX, 0.9), 7.5), OS(rc(95.5, 0.9, EX, 1.3), 7.5), OS(rc(99.5, 1.3, EX, 1.8), 7.5), OS(rc(99.5, 6.6, EX, 7.5), 7.5), // lobe east wall, E(7) wall, E2 jambs
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const z = CZ1 - k * PITCH; return [[COLX - PD, z - PW / 2], [COLX, z - PW / 2], [COLX, z + PW / 2], [COLX - PD, z + PW / 2]]; }), // colonnade piers
];
export const walcFloor = (x, z) => (x > 45.9 && x < COLX + STORE + 0.1 && z > CZ0 - 0.1 && z < CZ1 + 0.1 ? DECK : undefined);

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, srgb = true) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = SRGBColorSpace; return t; };

// ---------- generated textures (small, runtime) ----------
function innerTexture() { // interior seen through the glazing, 6 x 6 m: dim rooms, ceiling light strips, a few lit bays
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#211e1b'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${150 + rnd() * 90 | 0},${130 + rnd() * 70 | 0},${95 + rnd() * 50 | 0},${0.05 + rnd() * 0.12})`; g.fillRect(rnd() * 256, rnd() * 256, 20 + rnd() * 60, 30 + rnd() * 70); }
  for (let r = 0; r < 4; r++) { g.fillStyle = 'rgba(255,226,170,.55)'; for (let k = 0; k < 7; k++) g.fillRect(k * 37 + 6, r * 64 + 8, 22, 2); g.fillStyle = 'rgba(8,7,6,.6)'; g.fillRect(0, r * 64 + 58, 256, 6); }
  return tex(c);
}
function flatTexture(base, speck) { // membrane / gravel, 6 m tile
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${speck})` : `rgba(0,0,0,${speck})`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 3); }
  if (speck < 0.1) { g.fillStyle = 'rgba(0,0,0,.22)'; for (let k = 0; k < 2; k++) g.fillRect(0, k * 128, 256, 2); g.fillStyle = 'rgba(210,205,190,.10)'; for (let i = 0; i < 5; i++) g.fillRect(rnd() * 200, rnd() * 240, 30 + rnd() * 50, 4 + rnd() * 8); }
  return tex(c);
}
function farTexture() { // one 5.08 m bay x one storey of brick wall with a paired window, for the distant boxes
  const w = 128, h = 128, c = cv(w, h), g = c.getContext('2d');
  g.fillStyle = '#8c6657'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(60,25,18,.2)' : 'rgba(200,120,95,.15)'; g.fillRect(rnd() * w, rnd() * h, 6, 2); }
  g.fillStyle = '#ddd5bf'; g.fillRect(20, 30, 88, 66); g.fillRect(0, 118, w, 8); g.fillStyle = '#2c3338'; g.fillRect(24, 36, 38, 54); g.fillRect(68, 36, 36, 54);
  return tex(c);
}
// ---------- stroke font for raised metal lettering (no canvas text): 4 x 6 unit grid, polylines ----------
const O8 = [[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]], CC = [[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1]];
const PB = [[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]];
const GLYPHS = {
  T: [4, [[[0, 6], [4, 6]], [[2, 6], [2, 0]]]], H: [4, [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]]], O: [4, [O8]],
  M: [4, [[[0, 0], [0, 6], [2, 3], [4, 6], [4, 0]]]], A: [4, [[[0, 0], [2, 6], [4, 0]], [[0.7, 2], [3.3, 2]]]],
  S: [4, [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]]], N: [4, [[[0, 0], [0, 6], [4, 0], [4, 6]]]],
  D: [4, [[[0, 0], [0, 6], [2.5, 6], [4, 4.5], [4, 1.5], [2.5, 0], [0, 0]]]], R: [4, [PB, [[2, 3], [4, 0]]]], V: [4, [[[0, 6], [2, 0], [4, 6]]]],
  E: [4, [[[4, 6], [0, 6], [0, 0], [4, 0]], [[0, 3], [3, 3]]]], Y: [4, [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]]],
  W: [5, [[[0, 6], [1.25, 0], [2.5, 4], [3.75, 0], [5, 6]]]], I: [0, [[[0, 0], [0, 6]]]], L: [3.5, [[[0, 6], [0, 0], [3.5, 0]]]],
  C: [4, [CC]], G: [4, [[...CC, [4, 3], [2.2, 3]]]], B: [4, [PB, [[3, 3], [4, 2], [4, 1], [3, 0], [0, 0]]]],
  K: [4, [[[0, 0], [0, 6]], [[4, 6], [0, 2.5]], [[1.3, 3.6], [4, 0]]]], '.': [0, [[[0, 0], [0, 0.55]]]],
};
/** str -> { segs: [[x0, y0, x1, y1]] in glyph units (cap 6), width } */
export function strokeSegs(str) {
  const segs = []; let x = 0;
  for (const ch of str.toUpperCase()) {
    const g = GLYPHS[ch]; if (!g) { x += 3; continue; }
    for (const pl of g[1]) for (let i = 0; i + 1 < pl.length; i++) segs.push([x + pl[i][0], pl[i][1], x + pl[i + 1][0], pl[i + 1][1]]);
    x += g[0] + 1.5;
  }
  return { segs, width: Math.max(0, x - 1.5) };
}
/** raised stroke letters into bucket B (anything with q(a,b,c,d)). P(s, y, o) -> world point (s along the text, y up, o out of the
 *  wall); text centred in s0..s1, cap height from y0, stroke width w, depth dep, standing off the wall at o0 */
export function strokeText(B, P, str, s0, s1, y0, cap, w, dep, o0) {
  const { segs, width } = strokeSegs(str), k = cap / 6, sx = Math.min(k, (s1 - s0) / (width || 1)), off = s0 + (s1 - s0 - width * sx) / 2;
  for (const [x0, y0g, x1, y1g] of segs) {
    let ua = off + x0 * sx, va = y0 + y0g * k, ub = off + x1 * sx, vb = y0 + y1g * k;
    const L = Math.hypot(ub - ua, vb - va) || 1, ex = ((ub - ua) / L) * w / 2, ey = ((vb - va) / L) * w / 2;
    ua -= ex; va -= ey; ub += ex; vb += ey;
    const c = [[ua + ey, va - ex], [ub + ey, vb - ex], [ub - ey, vb + ex], [ua - ey, va + ex]], V = (i, o) => P(c[i][0], c[i][1], o);
    B.q(V(0, o0 + dep), V(1, o0 + dep), V(2, o0 + dep), V(3, o0 + dep));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.q(V(i, o0), V(j, o0), V(j, o0 + dep), V(i, o0 + dep)); }
  }
}
export const WALC_NAME = 'THOMAS S. AND HARVEY D. WILMETH ACTIVE LEARNING CENTER';

function materials() {
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const load = (u, srgb = true) => { const t = new TextureLoader().load(BASE + u); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; return t; };
  const bn = load('brick-n.jpg', false), rn = load('roof-tile-n.jpg', false), rt = load('roof-tile.jpg'), ns = (v) => new Vector2(v, v);
  return {
    brick: std({ map: load('brick-hifi.jpg'), normalMap: bn, normalScale: ns(0.9), roughness: 0.93 }),
    diaper: std({ map: load('brick-diaper.jpg'), normalMap: bn, normalScale: ns(0.9), roughness: 0.93 }),
    stone: std({ map: load('limestone-hifi.jpg'), roughness: 0.82 }),
    roof: std({ map: rt, normalMap: rn, normalScale: ns(1.3), roughness: 0.8, name: 'tile' }),
    ridge: std({ map: rt, color: 0xfff0e6, roughness: 0.8, name: 'tile-trim' }), // ridge / hip caps and eave tile ends (not 'tile': tools/walc-holes.mjs only tests roof planes)
    flat: std({ map: flatTexture('#55585b', 0.05), roughness: 0.92 }), // dark grey membrane (Apple frames: 121,121,120 sunlit)
    gravel: std({ map: flatTexture('#8f857e', 0.16), roughness: 1 }), // ballasted lobe roof (154,143,137 sunlit)
    pave: std({ map: flatTexture('#b9b2a4', 0.07), roughness: 0.95 }),
    dark: std({ color: 0x2a2623, roughness: 0.6, metalness: 0.3 }), // bronze-brown soffits, fascias, rafter tails, brackets
    frame: std({ color: 0x33302c, roughness: 0.45, metalness: 0.55 }), // dark bronze window frames
    steel: std({ color: 0x4a4f4e, roughness: 0.4, metalness: 0.7 }),
    canopy: std({ color: 0xeef2f0, emissive: 0x1a1e1d, roughness: 0.6, metalness: 0.05, transparent: true, opacity: 0.55, depthWrite: false }), // frosted (acid-etched) glass canopies on steel stays
    inner: std({ map: innerTexture(), emissive: 0xffc890, emissiveMap: innerTexture(), emissiveIntensity: 0.22, roughness: 1 }),
    glass: parallaxGlassMaterial({ room: [5.0, 4.8, 6.0], seed: 3 }), // un-entered windows: parallax rooms (opaque, FrontSide)
    oldGlass: std({ vertexColors: true, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.3, transparent: true, opacity: 0.72, depthWrite: false }), // monitor + stair windows (stairs drawn behind)
    clear: clearArchGlassMaterial(), // entered glazing: colonnade bays, storefront, portals, lobe ribbons, doors
    bronze: std({ color: 0x4a3a28, roughness: 0.4, metalness: 0.7 }), // pin-mounted letters
    far: std({ map: farTexture(), roughness: 0.9 }),
  };
}

export async function buildWalc(G) {
  seed = 7;
  const M = materials(), buckets = new Map();
  const bk = (key, mat, colored, sx = 1) => { const b = new Bucket(mat, colored); b.sx = b.sy = sx; buckets.set(key, b); return b; };
  const W = bk('brick', M.brick, false, 1 / 2.4384), WD = bk('diaper', M.diaper, false, 1 / 2.4384), S = bk('stone', M.stone, false, 1 / 1.6), RF = bk('roof', M.roof), RC = bk('ridge', M.ridge), TE = bk('tile-ends', M.ridge),
    DK = bk('dark', M.dark), TL = bk('tails', M.dark), FD = bk('frame', M.frame), ST = bk('steel', M.steel), CG = bk('canopy', M.canopy), GL = bk('glass', M.glass, false), IN = bk('inner', M.inner, false, 1 / 6),
    FL = bk('flat', M.flat, false, 1 / 6), GV = bk('gravel', M.gravel, false, 1 / 4), PV = bk('pave', M.pave, false, 1 / 3), BZ = bk('bronze', M.bronze), FW = bk('far', M.far), MG = bk('mglass', M.oldGlass, true), MF = bk('mframe', M.frame),
    GO = bk('oglass', M.oldGlass, true), CGL = bk('clear', M.clear, false);
  const ROOT = new Set(['roof', 'ridge', 'flat', 'gravel', 'dark', 'mglass', 'mframe']); // always visible
  const tint = () => { const v = 0.55 + rnd() * 0.5; return [0.10 * v, 0.14 * v, 0.17 * v]; };
  const uvq = (B, p) => p.map(([u, v]) => [u * B.sx, v * B.sy]);

  // ---------- face-local drawing: u along the wall, v = height, o = offset along the outward normal ----------
  const face = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), tx = dx / L, tz = dz / L; return { a, b, L, uo: (a[0] + a[1]) % 2.4384, P: (u, y, o = 0) => [a[0] + tx * u + tz * o, y, a[1] + tz * u - tx * o] }; };
  const rect = (F, B, u0, v0, u1, v1, o = 0, col) => B.q(F.P(u0, v0, o), F.P(u0, v1, o), F.P(u1, v1, o), F.P(u1, v0, o), col, uvq(B, [[u0 + F.uo, v0], [u0 + F.uo, v1], [u1 + F.uo, v1], [u1 + F.uo, v0]]));
  const side = (F, B, u, v0, v1, o0, o1) => B.q(F.P(u, v0, o0), F.P(u, v1, o0), F.P(u, v1, o1), F.P(u, v0, o1), null, uvq(B, [[o0, v0], [o0, v1], [o1, v1], [o1, v0]]));
  const ledge = (F, B, u0, u1, v, o0, o1) => B.q(F.P(u0, v, o0), F.P(u0, v, o1), F.P(u1, v, o1), F.P(u1, v, o0), null, uvq(B, [[u0, o0], [u0, o1], [u1, o1], [u1, o0]]));
  const box = (F, B, u0, v0, u1, v1, o0, o1, f = 'flrtb') => { // f: front (at o1), left (u0), right (u1), top, bottom, k = back (at o0)
    if (f.includes('f')) rect(F, B, u0, v0, u1, v1, o1); if (f.includes('k')) rect(F, B, u0, v0, u1, v1, o0);
    if (f.includes('l')) side(F, B, u0, v0, v1, o0, o1); if (f.includes('r')) side(F, B, u1, v0, v1, o0, o1);
    if (f.includes('t')) ledge(F, B, u0, u1, v1, o0, o1); if (f.includes('b')) ledge(F, B, u0, u1, v0, o0, o1);
  };
  // wall sheet with rectangular holes [u0, v0, u1, v1]
  const panel = (F, B, u0, v0, u1, v1, holes = [], o = 0) => {
    const cut = (a, lo, hi) => [...new Set([lo, hi, ...a.filter((x) => x > lo + 1e-6 && x < hi - 1e-6)])].sort((x, y) => x - y);
    const us = cut(holes.flatMap((h) => [h[0], h[2]]), u0, u1), vs = cut(holes.flatMap((h) => [h[1], h[3]]), v0, v1);
    for (let j = 0; j < vs.length - 1; j++) {
      const vc = (vs[j] + vs[j + 1]) / 2; let s = null;
      for (let i = 0; i < us.length; i++) {
        const uc = (us[i] + us[i + 1]) / 2, open = i === us.length - 1 || holes.some((h) => uc > h[0] && uc < h[2] && vc > h[1] && vc < h[3]);
        if (!open && s === null) s = us[i];
        if (open && s !== null) { rect(F, B, s, vs[j], us[i], vs[j + 1], o); s = null; }
      }
    }
  };
  const band = (F, v0, v1, pr, holes = []) => { // limestone course standing proud, broken where an opening crosses it
    let u = 0;
    for (const h of [...holes.filter((q) => q[1] < v1 - 0.01 && q[3] > v0 + 0.01).sort((a, b) => a[0] - b[0]), [F.L, 0, F.L, 0]]) { if (h[0] > u + 0.01) box(F, S, u, v0, h[0], v1, 0, pr); u = Math.max(u, h[2]); }
  };
  // one framed light: glass, bronze frame with returns, muntins. rows = count or fractions of the height
  const light = (F, a, s0, b, s1, o, pc, rows, door, GB = GL) => {
    const fw = 0.055, fd = 0.07;
    rect(F, GB, a, s0, b, s1, o, GB.c ? tint() : null);
    box(F, FD, a, s0, a + fw, s1, o, o + fd, 'fr'); box(F, FD, b - fw, s0, b, s1, o, o + fd, 'fl'); box(F, FD, a + fw, s1 - fw, b - fw, s1, o, o + fd, 'fb'); box(F, FD, a + fw, s0, b - fw, s0 + fw, o, o + fd, 'ft');
    const gw = (b - a - 2 * fw) / pc, H = s1 - s0 - 2 * fw, fr = Array.isArray(rows) ? rows : Array(rows).fill(1 / rows);
    for (let i = 1; i < pc; i++) box(F, FD, a + fw + i * gw - 0.02, s0 + fw, a + fw + i * gw + 0.02, s1 - fw, o, o + 0.045, 'flr');
    let y = s0 + fw;
    for (let j = 0; j < fr.length - 1; j++) { y += fr[j] * H; box(F, FD, a + fw, y - 0.02, b - fw, y + 0.02, o, o + 0.04, 'ftb'); }
    if (door) { // glass door leaves: bottom rail, head rail at 2.3 m, push bars
      const m = (a + b) / 2;
      box(F, ST, a + fw, s0 + fw, b - fw, s0 + 0.3, o, o + 0.06, 'ft'); box(F, ST, a + fw, s0 + 2.25, b - fw, s0 + 2.37, o, o + 0.08, 'ftb'); box(F, ST, m - 0.05, s0 + fw, m + 0.05, s0 + 2.25, o, o + 0.08, 'flr');
      for (const q of [-1, 1]) box(F, ST, m + q * 0.14 - 0.02, s0 + 0.9, m + q * 0.14 + 0.02, s0 + 1.35, o + 0.08, o + 0.14, 'flrtb');
    }
  };
  // opening: reveals with depth, limestone sill and lintel, limestone mullions between lights, limestone transoms, framed lights
  const win = (F, h, q = {}) => {
    const [u0, v0, u1, v1] = h, d = q.d ?? 0.24, n = q.lights ?? 1, mw = q.mw ?? 0.3, o0 = q.o ?? 0, RB = q.reveal ?? W;
    side(F, RB, u0, v0, v1, o0 - d, o0); side(F, RB, u1, v0, v1, o0 - d, o0); ledge(F, RB, u0, u1, v1, o0 - d, o0);
    if (q.sill === false) ledge(F, S, u0, u1, v0, o0 - d, o0);
    else { ledge(F, S, u0 - 0.06, u1 + 0.06, v0, o0 - d, o0 + 0.07); rect(F, S, u0 - 0.06, v0 - 0.14, u1 + 0.06, v0, o0 + 0.07); ledge(F, S, u0 - 0.06, u1 + 0.06, v0 - 0.14, o0, o0 + 0.07); }
    if (q.lintel) box(F, S, u0 - 0.14, v1, u1 + 0.14, v1 + 0.26, o0, o0 + 0.04, 'fblr');
    if (q.jambs !== false) { box(F, S, u0 - 0.14, v0, u0, v1, o0, o0 + 0.03, 'fl'); box(F, S, u1, v0, u1 + 0.14, v1, o0, o0 + 0.03, 'fr'); } // limestone surround (cream frames in the Apple frames)
    const lw = (u1 - u0 - (n - 1) * mw) / n, segs = []; let lo = v0;
    for (const [t0, t1] of q.trans ?? []) { segs.push([lo, t0]); box(F, S, u0, t0, u1, t1, o0 - d, o0 + 0.02, 'ftb'); lo = t1; }
    segs.push([lo, v1]);
    for (let i = 0; i < n; i++) {
      const a = u0 + i * (lw + mw);
      if (i) box(F, S, a - mw, q.open ? q.trans?.[0]?.[0] ?? v0 : v0, a, v1, o0 - d, o0 + 0.02, q.open ? 'flrb' : 'flr'); // open doorways: mullion stops at the transom
      segs.forEach(([s0, s1], k) => {
        if (q.open && k === 0) openDoor(F, a, a + lw, s0, s1, o0 - d); // real walk-through doorway: leaves standing open
        else light(F, a, s0, a + lw, s1, o0 - d, q.pc ?? 2, Array.isArray(q.pr) ? q.pr[k] ?? 2 : q.pr ?? 3, q.door && k === 0, q.glass ?? GL);
      });
    }
    return h;
  };
  // open doorway a..b (u) from y0 to y1 at offset o: bronze jambs + head, two frameless glass leaves swung 80 deg inward (-o)
  const openDoor = (F, a, b, y0, y1, o) => {
    box(F, FD, a, y0, a + 0.06, y1, o - 0.04, o + 0.07, 'flrk'); box(F, FD, b - 0.06, y0, b, y1, o - 0.04, o + 0.07, 'flrk'); box(F, FD, a, y1 - 0.08, b, y1, o - 0.04, o + 0.07, 'fkb');
    const leaf = (b - a) / 2 - 0.08, sw = (80 * Math.PI) / 180, gy0 = y0 + 0.03, gy1 = Math.min(y1 - 0.1, y0 + 2.5);
    for (const [h, sg] of [[a + 0.06, 1], [b - 0.06, -1]]) {
      const tip = (t) => [h + sg * Math.cos(sw) * leaf * t, o - Math.sin(sw) * leaf * t];
      const P2 = (t, y) => { const [u, oo] = tip(t); return F.P(u, y, oo); };
      CGL.q(P2(0, gy0), P2(1, gy0), P2(1, gy1), P2(0, gy1));
      for (const [ya, yb] of [[gy0, gy0 + 0.1], [gy1 - 0.06, gy1]]) ST.q(P2(0, ya), P2(1, ya), P2(1, yb), P2(0, yb)); // bottom / top rails
      ST.q(P2(0.86, gy0 + 0.75), P2(0.9, gy0 + 0.75), P2(0.9, gy0 + 1.6), P2(0.86, gy0 + 1.6)); // pull bar
    }
  };
  const pipe = (F, u, v0, v1, o = 0) => { box(F, DK, u - 0.06, v0, u + 0.06, v1 - 0.5, o, o + 0.13, 'flr'); box(F, DK, u - 0.16, v1 - 0.5, u + 0.16, v1, o, o + 0.22, 'flrb'); }; // square downpipe with a leader head
  // wall around the openings: brick (diaper bond between belt and string on the west pavilion faces), limestone courses, interior backdrop, far-LOD sheet
  const shell = (F, holes, q = {}) => {
    const y0 = q.y0 ?? 0, top = q.top ?? TOP;
    if (q.diaper) { panel(F, W, 0, y0, F.L, 5.35, holes); panel(F, WD, 0, 5.35, F.L, 14.5, holes); panel(F, W, 0, 14.5, F.L, top, holes); } else panel(F, q.mat ?? W, 0, y0, F.L, top, holes);
    for (const [v0, v1, pr] of q.bands ?? BANDS) if (v0 >= y0 - 0.01 && v1 <= top + 0.01) band(F, v0, v1, pr, holes);
    if (q.coping) box(F, S, 0, top, F.L, top + 0.1, -0.3, 0.1, 'fktb');
    if (holes.length && !q.noBack) rect(F, IN, 0, y0, F.L, top, -(q.bd ?? 0.9));
    FW.q(F.P(0, y0), F.P(0, top), F.P(F.L, top), F.P(F.L, y0), null, [[0, 0], [0, (top - y0) / 5.2], [F.L / PITCH, (top - y0) / 5.2], [F.L / PITCH, 0]]);
    for (const u of q.pipes ?? []) pipe(F, u, 0.3, top - 0.9);
    return F;
  };
  // standard pavilion face: bays {c, w, n lights, g: ground 'win' | 'door' | 'none'} on three floors (levels shared by every measured face)
  const pav = (F, bays, q = {}) => {
    const holes = [];
    for (const b of bays) {
      const u0 = b.c - b.w / 2, u1 = b.c + b.w / 2, n = b.n ?? 1, g = b.g ?? 'win';
      if (g !== 'none') holes.push(win(F, [u0, g === 'door' ? 0.12 : 1.0, u1, 4.6], { lights: n, trans: [[3.85, 4.2]], pr: [2, 1], sill: g !== 'door', door: g === 'door', open: g === 'door' && b.open, glass: g === 'door' && b.open ? CGL : GL }));
      holes.push(win(F, [u0, 7.4, u1, 9.95], { lights: n, lintel: true }), win(F, [u0, 12.0, u1, 14.5], { lights: n }));
    }
    return shell(F, holes, q);
  };
  const stairWin = (c, v0, v1, tr) => (F) => {
    for (let k = 0, y = 0.3; y < v1 - 1; k++, y += 1.75) { // stair flights and handrails seen through the glass
      const a = c + (k % 2 ? 1.5 : -1.5), b = c - (k % 2 ? 1.5 : -1.5);
      for (const [dy, t, B] of [[0, 0.22, S], [1.0, 0.05, ST]]) B.q(F.P(a, y + dy, -1.1), F.P(b, y + dy + 1.75, -1.1), F.P(b, y + dy + 1.75 + t, -1.1), F.P(a, y + dy + t, -1.1));
    }
    return win(F, [c - 1.8, v0, c + 1.8, v1], { lights: 2, mw: 0.45, trans: tr, pr: 2, glass: GO });
  }; // tall two-light stair window with limestone transoms
  // glass canopy on the face: flat teal glass in a steel frame, two tie rods
  const beam3 = (B, p, q, w = 0.05) => { // square-section member between two world points
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d); if (L < 1e-4) return;
    const u = d.map((x) => x / L); let r = [u[2], 0, -u[0]]; const rl = Math.hypot(...r); r = rl < 1e-3 ? [1, 0, 0] : r.map((x) => x / rl);
    const t = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]], h = w / 2, cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const C3 = (o, [a, b]) => [o[0] + (r[0] * a + t[0] * b) * h, o[1] + (r[1] * a + t[1] * b) * h, o[2] + (r[2] * a + t[2] * b) * h];
    for (let i = 0; i < 4; i++) { const c0 = cs[i], c1 = cs[(i + 1) % 4]; B.q(C3(p, c0), C3(p, c1), C3(q, c1), C3(q, c0)); }
  };
  const canopy = (F, u0, u1, v, o0, o1) => { // frosted glass slab (top + underside) in a steel channel, square stays back to wall brackets
    for (const y of [v, v - 0.02]) CG.q(F.P(u0, y, o0), F.P(u0, y, o1), F.P(u1, y, o1), F.P(u1, y, o0));
    box(F, ST, u0, v - 0.12, u1, v + 0.04, o1 - 0.07, o1, 'fktb'); box(F, ST, u0, v - 0.12, u1, v + 0.04, o0, o0 + 0.07, 'ftb');
    box(F, ST, u0, v - 0.12, u0 + 0.07, v + 0.04, o0, o1, 'lrbt'); box(F, ST, u1 - 0.07, v - 0.12, u1, v + 0.04, o0, o1, 'lrbt');
    const n = Math.max(1, Math.round((u1 - u0) / 2.5));
    for (let i = 0; i <= n; i++) {
      const u = u0 + 0.12 + ((u1 - u0 - 0.24) * i) / n;
      beam3(ST, F.P(u, v + 0.02, o1 - 0.1), F.P(u, v + 1.5, o0 + 0.05), 0.045); // stay
      box(F, ST, u - 0.08, v + 1.38, u + 0.08, v + 1.62, o0, o0 + 0.07, 'flrtb'); // wall bracket
    }
  };
  const R = RING, E = (i) => face(R[i], R[(i + 1) % R.length]);

  // ---------- pavilion and service faces ----------
  { // north face (photo-measured): end bays of two narrow singles, a slit window, and a centre section standing 0.3 m proud with four tall three-light windows
    const F = E(0), holes = [];
    for (const c of [2.6, 5.5, 50.0, 52.9]) holes.push(win(F, [c - 0.6, 1.0, c + 0.6, 4.6], { trans: [[3.85, 4.2]], pr: [2, 1], pc: 1 }), win(F, [c - 0.6, 7.4, c + 0.6, 9.95], { lintel: true, pc: 1 }), win(F, [c - 0.6, 12.0, c + 0.6, 14.5], { pc: 1 }));
    for (const c of [14.5, 41.0]) holes.push(win(F, [c - 0.4, 7.0, c + 0.4, 14.5], { pc: 1, pr: 7 }));
    holes.push([15.5, 0, 40.0, TOP]); shell(F, holes, { pipes: [11.5, 44.0] });
    const C = face([R[0][0] + 15.5, R[0][1] - 0.3], [R[0][0] + 40.0, R[0][1] - 0.3]), ch = [];
    for (const c of [4.6, 9.7, 14.8, 19.9]) ch.push(win(C, [c - 1.35, 6.8, c + 1.35, 14.5], { lights: 3, mw: 0.12, pc: 1, pr: 8, d: 0.3 }), win(C, [c - 1.35, 1.0, c + 1.35, 4.6], { lights: 2, mw: 0.2, trans: [[3.85, 4.2]], pr: [2, 1], pc: 1 }));
    shell(C, ch, { bd: 1.2, pipes: [0.25, 12.25, 24.25] }); side(C, W, 0, 0, TOP, -0.3, 0); side(C, W, C.L, 0, TOP, -0.3, 0);
    box(C, S, 0, 15.2, C.L, 15.75, 0, 0.12, 'ftblr'); // stepped limestone cornice over the tall windows
  }
  pav(E(1), [3.1, 6.3, 13.1, 16.3].map((c) => ({ c, w: 1.5 })), { pipes: [0.3] }); // north pavilion, east face: four singles (east-mid)
  shell(E(2), []); // stair tower north return
  { const F = E(3); shell(F, [stairWin(4.1, 3.9, 14.35, [[6.4, 6.6], [8.8, 9.4], [11.8, 12.0]])(F)], { bands: [BANDS[0], BANDS[1], [14.6, 14.95, 0.05]], bd: 2 }); } // north stair tower (flat-roofed south of the hip)
  const portal = (F) => { // lobe entrance wing: limestone surround, glazed doors, glass canopy
    const h = win(F, [0.9, 0.12, F.L - 0.9, 4.2], { lights: 2, mw: 0.12, sill: false, door: true, open: true, glass: CGL, trans: [[2.9, 3.0]], pr: [1, 1], pc: 2, reveal: S });
    shell(F, [h], { top: 7.5, mat: S, bands: [], coping: true, noBack: true }); canopy(F, 0.7, F.L - 0.7, 4.45, 0, 1.9);
  };
  portal(E(4)); shell(E(5), [], { top: 7.5, bands: [BANDS[0], BANDS[1]], coping: true });
  { const F = E(6), holes = [4.35, 9.5, 14.65].map((u) => win(F, [u, 2.75, u + 4.12, 4.05], { lights: 3, mw: 0.25, pr: 2, pc: 2, lintel: true, glass: CGL })); shell(F, holes, { top: 7.5, bands: [[0, 1.7, 0.08], BANDS[1]], coping: true, noBack: true }); } // lobe east face: three ribbon windows
  shell(E(7), [], { top: 7.5, bands: [BANDS[0], BANDS[1]], coping: true }); portal(E(8));
  for (const [a, b] of [[[EX, -21.6], [EX + 0.7, -21.6]], [[EX + 0.7, -21.6], [EX + 0.7, 0.75]], [[EX + 0.7, 0.75], [EX, 0.75]]]) { const F = face(a, b); panel(F, W, 0, 0, F.L, 1.1); panel(F, W, 0, 0, F.L, 1.1, [], -0.3); box(F, S, 0, 1.1, F.L, 1.2, -0.36, 0.06, 'fktb'); } // low garden wall between the two entrance wings
  { const F = E(9); shell(F, [stairWin(4.6, 3.9, 14.35, [[6.4, 6.6], [8.8, 9.4], [11.8, 12.0]])(F)], { bands: [BANDS[0], BANDS[1], [14.6, 14.95, 0.05]], bd: 2 }); } // south stair tower, under the hip
  shell(E(10), []);
  { const F = pav(E(11), [{ c: 1.15, w: 1.4 }, { c: 5.45, w: 5.0, n: 3, g: 'door', open: true }, { c: 10.35, w: 1.4 }], { pipes: [12.0], noBack: true }); canopy(F, 2.7, 8.2, 4.68, 0, 2.0); } // south pavilion east face: single, triple over the east entrance, single
  { // south face: eight singles on the upper floors (six + two), service ground floor with louvre, dock door and canopy, two tall doors
    const F = E(12), holes = [], xs = [68.7, 71.95, 75.1, 78.25, 81.5, 84.7, 94.5, 97.1].map((x) => 98.9 - x);
    for (const c of xs) holes.push(win(F, [c - 0.75, 7.4, c + 0.75, 9.95], { lintel: true }), win(F, [c - 0.75, 12.0, c + 0.75, 14.5]));
    for (const c of xs.slice(6)) holes.push(win(F, [c - 0.75, 0.12, c + 0.75, 4.6], { sill: false, door: true, trans: [[2.5, 2.7]], pr: [1, 2], pc: 2 }));
    const lv = [98.9 - 69.5, 3.1, 98.9 - 67.0, 4.5], dock = [98.9 - 76.5, 0.1, 98.9 - 72.5, 2.9]; holes.push(lv, dock);
    box(F, DK, lv[0], lv[1], lv[2], lv[3], -0.2, -0.1, 'f'); for (let y = 3.2; y < 4.45; y += 0.16) box(F, ST, lv[0], y, lv[2], y + 0.03, -0.1, 0, 'ftb'); // louvre
    box(F, ST, dock[0], dock[1], dock[2], dock[3], -0.3, -0.2, 'f'); for (let y = 0.4; y < 2.8; y += 0.3) box(F, DK, dock[0], y, dock[2], y + 0.02, -0.2, -0.18, 'f'); // roller door
    for (const h of [lv, dock]) { side(F, W, h[0], h[1], h[3], -0.3, 0); side(F, W, h[2], h[1], h[3], -0.3, 0); ledge(F, W, h[0], h[2], h[3], -0.3, 0); }
    shell(F, holes, { pipes: [98.9 - 86.6, 98.9 - 64.9] }); canopy(F, 98.9 - 77.1, 98.9 - 71.6, 3.3, 0, 2.2);
  }
  { // south bay (bulge): tall four-tier windows, two on the south face and one on each splay; flat roof at 16.05 behind a coped parapet
    const tall = (F, c) => win(F, [c - 1.33, 5.5, c + 1.33, 14.45], { lights: 2, trans: [[7.0, 7.55], [9.3, 9.55], [11.75, 12.3]], pr: 2 });
    const bb = [[0, 1.3, 0.08], [4.95, 5.5, 0.09], [14.55, 14.9, 0.05]];
    for (const [i, cs] of [[13, [0.5]], [14, [3.15, 7.25]], [15, [0.5]]]) { const F = E(i); shell(F, cs.map((c) => tall(F, c < 1 ? F.L * c : c)), { top: 16.15, bands: bb, coping: true, bd: 1.5 }); }
    shell(E(16), []); shell(face(R[13], R[16]), [], { y0: 16.05, bands: [] }); // short return west of the bay; pavilion wall above the bay roof
  }
  pav(E(17), [2.7, 7.75, 12.8, 17.85].map((c) => ({ c, w: 3.3, n: 2 })), { diaper: true, pipes: [0.3, 20.8] }); // south pavilion west face: four pairs (west-mid, Street View)
  shell(E(18), [], { pipes: [] }); // south pavilion north return at the colonnade
  shell(E(20), [], { top: TOPC, bands: [BANDS[0], BANDS[1]] }); // stair bay south return
  { const F = E(21); shell(F, [stairWin(4.17, 3.6, 13.25, [[5.9, 6.05], [8.4, 8.85], [10.9, 11.05]])(F)], { top: 15.1, bands: [BANDS[0], BANDS[1]], bd: 2 }); } // stair bay west face
  shell(E(22), []);
  pav(E(23), [{ c: 3.1, w: 1.4 }, { c: 7.2, w: 3.4, n: 2 }, { c: 12.25, w: 3.4, n: 2 }, { c: 16.4, w: 1.4 }], { diaper: true, pipes: [0.3, 19.2] }); // north pavilion west face: single, pair, pair, single (west-mid)
  // walls standing on the lobe roof: inner block east face (pair + six triples on two floors, east-mid), stair strip south face, south pavilion north face
  { const F = face([IX, -27.6], [IX, 7.5]), holes = [];
    for (let k = 0; k < 7; k++) { const u = k < 6 ? 0.3 + k * 5.11 : 30.7, w = k < 6 ? 4.1 : 2.5, n = k < 6 ? 3 : 2; holes.push(win(F, [u, 8.0, u + w, 10.3], { lights: n, mw: 0.28, lintel: true }), win(F, [u, 12.6, u + w, 14.95], { lights: n, mw: 0.28, lintel: true })); }
    shell(F, holes, { y0: YL, bands: [[15.2, 15.4, 0.04]], coping: true }); }
  shell(face([EX, -27.6], [IX, -27.6]), [], { y0: YL, bands: [], coping: true }); shell(face([IX, 7.5], [EX, 7.5]), [], { y0: YL, bands: [[14.5, 14.72, 0.05], BANDS[3]] });

  // ---------- west bar: seven glazed bays between limestone piers over the colonnade ----------
  {
    const C = E(19), L = C.L;
    box(C, S, 0, 4.85, L, 6.6, 0, PD, 'ftb'); rect(C, S, 0, 4.6, L, 4.85, 0); // frieze beam, flush with the pier faces (the lettering runs across the piers)
    strokeText(BZ, (s, y, o) => C.P(28.1 - s, y, o), WALC_NAME, 0, 20.6, 5.62, 0.45, 0.06, 0.035, PD + 0.025); // pin-mounted bronze letters, z -20.6..0.0, cap 0.45 m, 25 mm standoff
    for (let u = 7.9; u < 28.0; u += 1.6) box(C, BZ, u - 0.012, 5.8, u + 0.012, 5.83, PD, PD + 0.025, 'flrtb'); // standoff pins (glimpsed in the gaps)
    for (let k = 0; k <= 7; k++) {
      const uc = pierU(k), u0 = Math.max(0, uc - PW / 2), u1 = Math.min(L, uc + PW / 2);
      box(C, S, u0, 6.6, u1, TOPC, 0, PD, 'flr'); box(C, S, u0, 0, u1, 4.85, 0, PD, 'flrk'); box(C, S, u0 - 0.07, 0, u1 + 0.07, 0.95, -0.07, PD + 0.07, 'flrkt'); // upper pier, free-standing column, base block
      box(C, S, u0 - 0.05, 14.1, u1 + 0.05, 14.3, 0, PD + 0.05, 'flrtb'); // necking under the brackets
      for (const q of [-0.27, 0.27]) { // paired bronze brackets carrying the eave
        const ub = Math.max(0.08, Math.min(L - 0.08, uc + q));
        box(C, DK, ub - 0.07, 14.35, ub + 0.07, TOPC, PD, PD + 0.28, 'flrb'); box(C, DK, ub - 0.07, 15.34, ub + 0.07, TOPC, PD + 0.28, PD + 2.3, 'flrb');
        for (const s of [-0.07, 0.07]) DK.q(C.P(ub + s, 14.4, PD + 0.28), C.P(ub + s, 14.62, PD + 0.28), C.P(ub + s, 15.34, PD + 1.7), C.P(ub + s, 15.34, PD + 1.45));
        DK.q(C.P(ub - 0.07, 14.4, PD + 0.28), C.P(ub + 0.07, 14.4, PD + 0.28), C.P(ub + 0.07, 15.34, PD + 1.45), C.P(ub - 0.07, 15.34, PD + 1.45));
      }
    }
    for (let k = 0; k < 7; k++) {
      const ua = pierU(k) + PW / 2, ub = pierU(k + 1) - PW / 2, g = -0.15, cs = 0.2, mw = 0.22, lw = (ub - ua - 2 * cs - mw) / 2;
      // bronze window unit 6.6..13.7 (Street View): casing, centre mullion, transom bar at 11.15, lights of 2 panes with short top and bottom rows
      box(C, FD, ua, 6.6, ua + cs, 13.7, g, 0.12, 'frt'); box(C, FD, ub - cs, 6.6, ub, 13.7, g, 0.12, 'flt'); box(C, FD, ua + cs, 13.5, ub - cs, 13.7, g, 0.12, 'fbt'); box(C, FD, ua + cs, 6.6, ub - cs, 6.8, g, 0.12, 'ft');
      box(C, FD, ua + cs + lw, 6.8, ua + cs + lw + mw, 13.5, g, 0.12, 'flr'); box(C, FD, ua + cs, 11.04, ub - cs, 11.26, g, 0.16, 'ftb');
      for (const a of [ua + cs, ua + cs + lw + mw]) { light(C, a, 6.8, a + lw, 11.04, g, 2, [0.11, 0.78, 0.11], false, CGL); light(C, a, 11.26, a + lw, 13.5, g, 2, [0.3, 0.7], false, CGL); } // clear: the Reading Room is behind
      rect(C, FD, ua, 13.7, ub, TOPC, 0.05); for (let i = 1; i < 4; i++) box(C, DK, ua + (i * (ub - ua)) / 4 - 0.04, 13.7, ua + (i * (ub - ua)) / 4 + 0.04, TOPC, 0.05, 0.16, 'flr'); // bronze spandrel with ribs under the soffit
      // ground floor: storefront set back behind the colonnade, entrance doors in the south bay (Street View), glass canopy between the piers
      const sa = pierU(k), sb = pierU(k + 1), n = 3, w = (sb - sa) / n;
      if (k === 0 || k === 6) { // W1 (south bay) / W2 (north bay): sidelights, open double doors (walk-through), transom
        light(C, sa, DECK, sa + 0.75, 4.3, -STORE, 1, [0.72, 0.28], false, CGL); light(C, sb - 0.75, DECK, sb, 4.3, -STORE, 1, [0.72, 0.28], false, CGL);
        openDoor(C, sa + 0.75, sb - 0.75, DECK, 3.44, -STORE); light(C, sa + 0.75, 3.44, sb - 0.75, 4.3, -STORE, 2, 1, false, CGL);
      } else for (let i = 0; i < n; i++) light(C, sa + i * w, DECK, sa + (i + 1) * w, 4.3, -STORE, 1, [0.72, 0.28], false, CGL);
      canopy(C, ua + 0.06, ub - 0.06, 3.95, 0, PD + 1.7);
    }
    box(C, FD, 0, 4.3, L, 4.6, -STORE - 0.1, -STORE + 0.06, 'fb'); ledge(C, DK, 0, L, 4.6, -STORE, 0); // storefront head, walkway ceiling
    side(C, W, 0, 0, 4.6, -STORE, 0); side(C, W, L, 0, 4.6, -STORE, 0);
    rect(C, DK, 0, 4.3, L, 4.85, -STORE - 0.1); // storefront head seen from the lobby (the real interior is buildWalcInterior)
    FW.q(C.P(0, 0), C.P(0, TOPC), C.P(L, TOPC), C.P(L, 0), null, [[0, 0], [0, 3], [7, 3], [7, 0]]);
  }

  // ---------- roofs ----------
  const V = (x, y, z) => [x, y, z], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]);
  const along = (a, d, t) => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t], unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // clay-tile slope: convex polygon (first two points on the eave), uv in tile metres (4.0 m across, 5.92 m up the slope per texture)
  const tiles = (pts, o = pts[0], e = unit(sub(pts[1], pts[0]))) => { // o, e: shared origin and eave direction, so pieces of one slope keep one tile grid
    const n = unit(cross(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0]))), s0 = unit(cross(n, e)), s = s0[1] < 0 ? s0.map((v) => -v) : s0;
    const uv = (p) => [dot(sub(p, o), e) / 4.0, dot(sub(p, o), s) / 5.92];
    for (let i = 1; i < pts.length - 1; i++) RF.t(pts[0], pts[i], pts[i + 1], [uv(pts[0]), uv(pts[i]), uv(pts[i + 1])]);
  };
  const clip = (pts, ax, lim, keepLess) => { // clip a plan polygon [x, z] by a line x = lim or z = lim
    const out = [], ins = (p) => (keepLess ? p[ax] <= lim : p[ax] >= lim);
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if (ins(p)) out.push(p); if (ins(p) !== ins(q)) { const t = (lim - p[ax]) / (q[ax] - p[ax]); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
    return out;
  };
  // half-round clay cap along a ridge or hip, and half-round tile ends along an eave (a: start, b: end, s: up-slope unit)
  const capLine = (a, b, r = 0.15) => {
    const d = unit(sub(b, a)), h = unit(cross(d, [0, 1, 0])), up = unit(cross(h, d));
    const L = len(sub(b, a)), n = Math.max(1, Math.round(L / 0.45)), ring4 = (p, q) => [0, 1, 2, 3, 4].map((k) => along(along(p, h, q * Math.cos((k * Math.PI) / 4)), up, q * Math.sin((k * Math.PI) / 4) - 0.03));
    for (let i = 0; i < n; i++) { // one tapered cap tile per 0.45 m, each lapping the next
      const A = ring4(along(a, d, (i * L) / n), r), B = ring4(along(a, d, Math.min(L, ((i + 1) * L) / n + 0.05)), r * 0.8);
      for (let k = 0; k < 4; k++) RC.q(A[k], B[k], B[k + 1], A[k + 1], null, [[0.02, 0.01], [0.1, 0.01], [0.1, 0.05], [0.02, 0.05]]);
      RC.q(A[0], A[1], A[3], A[4], null, [[0.02, 0.01], [0.03, 0.01], [0.03, 0.02], [0.02, 0.02]]); RC.t(A[1], A[2], A[3], [[0, 0], [0.01, 0], [0, 0.01]]);
    }
  };
  const eaveTiles = (a, b, s) => {
    const e = unit(sub(b, a)), n0 = unit(cross(e, s)), n = n0[1] < 0 ? n0.map((v) => -v) : n0, L = len(sub(b, a)), r = 0.085, uv = [[0.02, 0.01], [0.04, 0.01], [0.04, 0.03], [0.02, 0.03]], N = 5;
    for (let t = 0.1; t < L - 0.05; t += 0.25) {
      const p = along(a, e, t), q = along(along(p, s, 0.32), n, -0.05), arc = (c, k) => along(along(c, e, r * Math.cos((k * Math.PI) / N)), n, r * Math.sin((k * Math.PI) / N));
      for (let k = 1; k < N - 1; k++) TE.t(arc(p, 0), arc(p, k), arc(p, k + 1), uv); TE.t(arc(p, 0), arc(p, N - 1), arc(p, N), uv); for (let k = 0; k < N; k++) TE.q(arc(p, k), arc(q, k), arc(q, k + 1), arc(p, k + 1), null, uv);
    }
  };
  // rafter tails under a soffit: every 0.8 m along a -> b, running inwards (dir) from the fascia
  const tails = (a, b, dir, y, depth) => {
    const e = unit(sub(b, a)), L = len(sub(b, a)), n = Math.max(1, Math.round(L / 0.8));
    for (let i = 0; i <= n; i++) {
      const t = Math.min(L - 0.08, Math.max(0.08, (i * L) / n)), p = along(a, e, t), q = (du, dv, dy) => [p[0] + e[0] * du + dir[0] * dv, y + dy, p[2] + e[2] * du + dir[2] * dv];
      TL.q(q(-0.05, 0.12, -0.2), q(0.05, 0.12, -0.2), q(0.05, depth, -0.2), q(-0.05, depth, -0.2)); TL.q(q(-0.05, 0.12, 0), q(-0.05, 0.12, -0.2), q(-0.05, depth, -0.2), q(-0.05, depth, 0));
      TL.q(q(0.05, depth, 0), q(0.05, depth, -0.2), q(0.05, 0.12, -0.2), q(0.05, 0.12, 0)); TL.q(q(-0.05, 0.04, 0), q(0.05, 0.04, 0), q(0.05, 0.12, -0.2), q(-0.05, 0.12, -0.2)); TL.t(q(-0.05, 0.04, 0), q(-0.05, 0.12, -0.2), q(-0.05, 0.12, 0), [[0, 0], [1, 0], [0, 1]]); TL.t(q(0.05, 0.04, 0), q(0.05, 0.12, -0.2), q(0.05, 0.12, 0), [[0, 0], [1, 0], [0, 1]]);
    }
  };
  const hq = (B, x0, z0, x1, z1, y) => B.q([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], null, uvq(B, [[x0, z0], [x0, z1], [x1, z1], [x1, z0]])); // horizontal quad
  const vq = (B, a, b, y0, y1) => B.q([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], null, uvq(B, [[0, y0], [0, y1], [Math.hypot(b[0] - a[0], b[1] - a[1]), y1], [Math.hypot(b[0] - a[0], b[1] - a[1]), y0]])); // vertical quad over a plan segment

  HIPS.forEach((h, hi) => {
    const { X0, X1, Z0, Z1 } = h, hd = (Z1 - Z0) / 2, zc = (Z0 + Z1) / 2, ry = YE + SL * hd, north = hi === 0, [nx0, nx1, nz] = h.notch;
    const yAt = (x, z) => YE + SL * Math.min(x - X0, X1 - x, z - Z0, Z1 - z), P3 = ([x, z]) => V(x, yAt(x, z), z);
    const outer = north ? [[X0, Z0], [X1, Z0], [X1 - hd, zc], [X0 + hd, zc]] : [[X1, Z1], [X0, Z1], [X0 + hd, zc], [X1 - hd, zc]]; // slope facing away from the courtyard
    const inner = north ? [[X1, Z1], [X0, Z1], [X0 + hd, zc], [X1 - hd, zc]] : [[X0, Z0], [X1, Z0], [X1 - hd, zc], [X0 + hd, zc]], ze = north ? Z1 : Z0; // slope with the notch
    tiles(outer.map(P3)); tiles([[X0, Z1], [X0, Z0], [X0 + hd, zc]].map(P3)); tiles([[X1, Z0], [X1, Z1], [X1 - hd, zc]].map(P3));
    const io = P3(inner[0]), ie = unit(sub(P3(inner[1]), io));
    for (const piece of [clip(inner, 0, nx0, true), clip(inner, 0, nx1, false), clip(clip(clip(inner, 0, nx0, false), 0, nx1, true), 1, nz, north)]) if (piece.length > 2) tiles(piece.map(P3), io, ie);
    // notch: side walls, back wall, floor at the flat-roof level
    for (const x of [nx0, nx1]) S.q(V(x, YF, ze), V(x, YF, nz), V(x, yAt(x, nz), nz), V(x, YE, ze)); vq(S, [nx0, nz], [nx1, nz], YF, yAt(nx0, nz)); hq(FL, nx0, Math.min(ze, nz), nx1, Math.max(ze, nz), YF);
    // ridge and hip caps
    capLine(V(X0 + hd, ry, zc), V(X1 - hd, ry, zc)); for (const [cx, cz, rx] of [[X0, Z0, X0 + hd], [X0, Z1, X0 + hd], [X1, Z0, X1 - hd], [X1, Z1, X1 - hd]]) capLine(V(cx, YE, cz), V(rx, ry, zc), 0.13);
    // eave: fascia at the tile edge, flat soffit back to the walls, rafter tails, half-round tile ends. The courtyard edge only has an open eave at its ends
    const edges = [[[X0, Z0], [X1, Z0], [0, 1]], [[X1, Z0], [X1, Z1], [-1, 0]], [[X1, Z1], [X0, Z1], [0, -1]], [[X0, Z1], [X0, Z0], [1, 0]]], ci = north ? 2 : 0;
    edges.forEach(([a, b, d], i) => {
      const s = unit([d[0], SL, d[1]]);
      if (i !== ci) { vq(DK, a, b, TOP - 0.05, YE); eaveTiles(V(a[0], YE, a[1]), V(b[0], YE, b[1]), s); tails(V(a[0], TOP, a[1]), V(b[0], TOP, b[1]), [d[0], 0, d[1]], TOP, i % 2 ? 1.95 : north && i === 0 ? 1.45 : 1.95); return; }
      for (const [p, q] of north ? [[X1, nx1], [nx0, X0]] : [[X0, nx0], [nx1, X1]]) { vq(DK, [p, ze], [q, ze], TOP - 0.05, YE); eaveTiles(V(p, YE, ze), V(q, YE, ze), s); } // courtyard edge, split at the notch
    });
    const wz0 = north ? -54.5 : 7.5, wz1 = north ? -35.0 : 28.6; // pavilion wall lines; soffit ring runs 0.3 m in over the wall tops
    hq(DK, X0, Z0, 43.8, Z1, TOP); hq(DK, 98.5, Z0, X1, Z1, TOP); // west and east eaves
    if (north) { hq(DK, X0, Z0, X1, wz0 + 0.3, TOP); hq(DK, X0, wz1 - 0.3, 48.7, Z1, TOP); tails(V(46.0, TOP, Z1), V(X0, TOP, Z1), [0, 0, -1], TOP, 1.95); }
    else { hq(DK, X0, wz1 - 0.3, X1, Z1, TOP); hq(DK, X0, Z0, 48.7, wz0 + 0.3, TOP); hq(DK, IX - 0.3, Z0, X1, wz0 + 0.3, TOP); tails(V(X0, TOP, Z0), V(46.0, TOP, Z0), [0, 0, 1], TOP, 1.95); tails(V(IX + 0.5, TOP, Z0), V(X1, TOP, Z0), [0, 0, 1], TOP, 1.95); }
    // courtyard edge over the flat roof and the bar: fascia carried down to the flat roof (16.2); a wedge closes the gap above the bar's lower eave
    for (const [p, q] of [[47.6, Math.min(nx0, north ? EX : IX)], [nx1, north ? EX : IX]]) vq(DK, [p, ze], [q, ze], YF, TOP - 0.05);
    const xb = north ? BAR.xs : BAR.xw, yb = BAR.yw - BAR.s * (BAR.xw - xb); DK.t(V(xb, yb, ze), V(xb + (TOP - 0.05 - yb) / BAR.s, TOP - 0.05, ze), V(xb, TOP - 0.05, ze), [[0, 0], [1, 0], [0, 1]]);
  });
  { // west bar gable between the hips: slopes run in under the hip tiles (to the hip ridge lines), so the valleys come out of the intersection
    const { xw, yw, xs, xr, xe, s } = BAR, zn = (HIPS[0].Z0 + HIPS[0].Z1) / 2, zs = (HIPS[1].Z0 + HIPS[1].Z1) / 2, yr = yw + s * (xr - xw), ye = yr - s * (xe - xr), ys = yw - s * (xw - xs);
    const wo = V(xw, yw, zs), we = [0, 0, -1];
    tiles([V(xs, ys, CZ0), V(xs, ys, zn), V(xr, yr, zn), V(xr, yr, CZ0)], wo, we); tiles([V(xw, yw, zs), V(xw, yw, CZ0), V(xr, yr, CZ0), V(xr, yr, zs)], wo, we); // west slope: stair-bay strip (eave 1.2 m further out and lower), main strip
    tiles([V(xe, ye, zn), V(xe, ye, zs), V(xr, yr, zs), V(xr, yr, zn)]); // east slope
    vq(DK, [xe, HIPS[0].Z1], [xe, HIPS[1].Z0], YF, ye); // inner fascia down to the flat roof
    const j = (h, inner) => (yr - YE) / SL * (inner ? -1 : 1) + h; capLine(V(xr, yr, j(HIPS[0].Z1, true)), V(xr, yr, j(HIPS[1].Z0, false)));
    // colonnade eave: fascia, soffit at 15.6 back to the glazing, tile ends, rafter tails between the pier brackets
    vq(DK, [xw, CZ0], [xw, CZ1], TOPC, yw); hq(DK, xw, CZ0, COLX + 0.3, CZ1, TOPC); eaveTiles(V(xw, yw, HIPS[1].Z0), V(xw, yw, CZ0), unit([1, s, 0])); tails(V(xw, TOPC, CZ1), V(xw, TOPC, CZ0), [1, 0, 0], TOPC, COLX - PD - xw);
    // stair-bay eave (lower): fascia, soffit at 15.1, closing gable where the two eaves step
    vq(DK, [xs, -35.0], [xs, CZ0], 15.1, ys); hq(DK, xs, -35.0, 46.3, CZ0, 15.1); eaveTiles(V(xs, ys, CZ0), V(xs, ys, HIPS[0].Z1), unit([1, s, 0])); tails(V(xs, 15.1, CZ0), V(xs, 15.1, -35.0), [1, 0, 0], 15.1, 1.9);
    DK.q(V(xs, 15.1, CZ0), V(46.0, 15.1, CZ0), V(46.0, ys + s * (46.0 - xs), CZ0), V(xs, ys, CZ0));
  }
  // flat roofs: courtyard block and stair strip (16.2), lobe (7.2, ballast), south bay (16.0)
  for (const [x0, z0, x1, z1] of [[BAR.xe, HIPS[0].Z1, IX, -24.2], [BAR.xe, 3.6, IX, HIPS[1].Z0], [BAR.xe, -24.2, 64.3, 3.6], [75.9, -24.2, IX, 3.6]]) hq(FL, x0, z0, x1, z1, YF); // open under the monitor (atrium)
  hq(FL, IX, HIPS[0].Z1, EX, -27.6, YF); box(face([EX, HIPS[0].Z1], [EX, -27.6]), S, 0, TOP, 5.4, TOP + 0.1, -0.3, 0.1, 'fktb');
  hq(GV, IX, -27.6, EX, -21.75, YL); hq(GV, IX, -21.75, LX, 0.9, YL); hq(GV, IX, 0.9, EX, 7.5, YL);
  cap(FL, ring([63.4, 28.6, 59.0, 33.3, 48.9, 33.3, 44.5, 28.6]), 16.05);
  { // glazed monitor over the atrium: x 64.3..75.9, z -24.2..3.6, top 19.4 (LiDAR); curb, glazing with mullions every 1.16 m, dark roof slab; plus a few roof vents
    const x0 = 64.3, x1 = 75.9, z0 = -24.2, z1 = 3.6, yb = YF + 0.5, yt = YF + 2.75;
    for (const [a, b] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) {
      const F = face(a, b), n = Math.round(F.L / 1.16);
      rect(F, MF, 0, YF, F.L, yb, 0.04); rect(F, MG, 0, yb, F.L, yt, 0, tint()); box(F, MF, 0, yt - 0.1, F.L, yt, 0, 0.06, 'fb'); box(F, MF, 0, (yb + yt) / 2 - 0.03, F.L, (yb + yt) / 2 + 0.03, 0, 0.05, 'ftb');
      for (let k = 0; k <= n; k++) { const u = Math.min(F.L - 0.04, Math.max(0.04, (k * F.L) / n)); box(F, MF, u - 0.04, yb, u + 0.04, yt, 0, 0.08, 'flr'); }
    }
    hq(FL, x0 - 0.4, z0 - 0.4, x1 + 0.4, z1 + 0.4, YF + 3.2); hq(DK, x0 - 0.4, z0 - 0.4, x1 + 0.4, z1 + 0.4, yt); for (const [a, b] of [[[x0 - 0.4, z0 - 0.4], [x1 + 0.4, z0 - 0.4]], [[x1 + 0.4, z0 - 0.4], [x1 + 0.4, z1 + 0.4]], [[x1 + 0.4, z1 + 0.4], [x0 - 0.4, z1 + 0.4]], [[x0 - 0.4, z1 + 0.4], [x0 - 0.4, z0 - 0.4]]]) vq(DK, a, b, yt, YF + 3.2);
    for (const [x, z, w] of [[62.5, -29, 0.9], [80, -29.5, 0.7], [84, -12, 1.1], [79.5, 1.5, 0.8], [86.5, -22, 0.6]]) { for (const [a, b] of [[[x, z], [x + w, z]], [[x + w, z], [x + w, z + w]], [[x + w, z + w], [x, z + w]], [[x, z + w], [x, z]]]) vq(MF, a, b, YF, YF + 0.55); hq(MF, x, z, x + w, z + w, YF + 0.55); }
  }
  // ---------- ground: paving apron under the eaves (the campus ground stops at the old roof-edge footprint), raised terrace on the plaza side ----------
  cap(PV, offset(ring(R.flat()), 2.7), 0.03); cap(DK, ring(R.flat()), 0.2);
  cap(PV, ring([40.9, -45.7, 43.4, -45.7, 43.4, -35.0, 46.0, -35.0, 46.0, CZ0, COLX + STORE, CZ0, COLX + STORE, CZ1, 43.5, CZ1, 43.5, 25.1, 41.3, 25.1, 41.3, 5.6, 45.1, 5.6, 45.1, -26.4, 43.9, -26.4, 43.9, -32.7, 40.9, -32.7]), DECK + 0.012);
  vq(PV, [40.9, -45.7], [43.4, -45.7], 0, DECK); vq(PV, [41.3, 25.1], [43.5, 25.1], 0, DECK);

  // ---------- assemble ----------
  const root = new Group(), near = new Group(), far = new Group();
  let tris = 0, trisFar = 0;
  for (const [k, b] of buckets) {
    if (!b.p.length) continue;
    const m = b.mesh();
    if (b.mat.transparent) { m.castShadow = false; m.renderOrder = 2; }
    if (k === 'far') { far.add(m); trisFar += b.p.length / 9; } else { (ROOT.has(k) ? root : near).add(m); tris += b.p.length / 9; }
  }
  // ---------- site details: lamp posts on the terrace ----------
  const props = new Group(), lampMat = new MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffe2a8, emissiveIntensity: 0.6 });
  const pole = new CylinderGeometry(0.05, 0.08, 4.4, 8).translate(0, 2.2, 0), base = new CylinderGeometry(0.14, 0.18, 0.5, 8).translate(0, 0.25, 0), glob = new SphereGeometry(0.2, 10, 8).translate(0, 4.65, 0), cage = new CylinderGeometry(0.12, 0.22, 0.2, 8).translate(0, 4.4, 0);
  const add = (geo, mat, x, y, z) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = mat !== lampMat; m.receiveShadow = true; props.add(m); tris += geo.index.count / 3; };
  for (const z of [-25.5, -15.4, -5.2, 5.0]) { add(pole, M.dark, 44.6, DECK, z); add(base, M.dark, 44.6, DECK, z); add(cage, M.dark, 44.6, DECK, z); add(glob, lampMat, 44.6, DECK, z); }
  near.name = 'near'; far.name = 'far'; props.name = 'props';
  root.add(near, far, props);
  // g1-core: LOD switching lives in hotspots/walc.js (camera-distance pump), not in G.campusTick
  root.userData.stats = { tris: Math.round(tris), trisFar: Math.round(trisFar + [...buckets].filter(([k]) => ROOT.has(k)).reduce((s, [, b]) => s + b.p.length / 9, 0)) };
  if (typeof window !== 'undefined') {
    window.__walcEdges = [...R.map((a, i) => [a, R[(i + 1) % R.length], 'wall', TOP]), [[IX, -27.6], [IX, 7.5], 'inner', TOP]]; // tools/walc-holes.mjs: footprint (last entry is not part of the ring)
    // probe volumes for the hole checker, inside the measured plan (clear of the two roof notches, which are open air)
    window.__walcVol = [['north pavilion', 46, 96, -51, -39.5, [2.5, 7.9, 13.7, 16.2, 17.8]], ['south pavilion', 46, 96, 11.5, 25, [2.5, 7.9, 13.7, 16.2, 17.8]], ['mid block', 52, 88, -30, 3, [2.5, 7.6, 13, 15.6]],
      ['east wing', 91.5, 94.5, -20, 0, [2.5, 5.5]], ['south bulge', 49, 59, 29.5, 31, [2.5, 7, 12]], ['north stair tower', 99.2, 99.6, -35, -29, [3, 10, 15]], ['south stair tower', 99.2, 99.6, 9, 15, [3, 10, 15]], ['colonnade lobby', 51.5, 51.6, -26, 5, [1.5, 3.5]]];
    window.__walcRoot = root; window.__walcTris = root.userData.stats; window.__walcSpecs = ['hifi: plan from Google mesh + LiDAR, facades from Apple Maps frames, north from the 2018 photo'];
  }
  return root;
}


// =====================================================================================================================
// Walk-in interior (reference/hifi-v2/interiors/walc/layout-spec.md), campus frame, y = local ground datum (deck 0.24).
//   ground floor (0.24): terrazzo concourse behind the west storefront, Boilermaker Market cafe (brick counter, espresso bar,
//     walnut sign), info desk, study tables + lounges, 3-storey atrium under the glazed monitor, Room 1055 active-learning
//     classroom behind a glass wall (teal accent wall, screens, team tables), east lobe with the E1 / E2 portals, corridor to
//     the south-pavilion east entrance E3;
//   crisscross monumental stairs in the atrium: A (ground -> 2nd, x 68, north -> south) and B (2nd -> 3rd, x 72.5, south ->
//     north), oak treads, steel stringers, glass balustrades, 0.196 m risers;
//   2nd floor (5.35): Library of Engineering and Science Reading Room 2001 over the colonnade (double height, oak slat gable
//     ceiling on walnut king-post trusses, wall + low shelves, long oak tables with brass lamps, glass doors to the gallery),
//     carpeted gallery ringing the atrium with a glass guard and book stacks; 3rd floor (10.45) with a bridge over the atrium.
// Collision: slabs / stair steps / guards / furniture are kit boxes; the perimeter is WALC_SOLIDS.
// =====================================================================================================================
function terrazzoTexture() { // 3 m tile: cream matrix, grey / white / amber / slate chips, zinc divider strips
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#cdc6b8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) { const r = rnd(), sz = 1 + rnd() * 2.5; g.fillStyle = r < 0.35 ? 'rgba(96,90,84,.55)' : r < 0.62 ? 'rgba(244,240,232,.75)' : r < 0.82 ? 'rgba(158,114,78,.45)' : 'rgba(62,72,76,.5)'; g.fillRect(rnd() * 256, rnd() * 256, sz, sz); }
  g.fillStyle = 'rgba(118,112,102,.7)'; g.fillRect(0, 0, 256, 2); g.fillRect(0, 0, 2, 256);
  const t = tex(c); t.repeat.set(1 / 3, 1 / 3); return t;
}

export function buildWalcInterior() {
  seed = 11;
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const MI = {
    floor: std({ map: terrazzoTexture(), roughness: 0.32, metalness: 0.04 }), carpet: std({ color: 0x5f6367, roughness: 0.98 }),
    wall: std({ color: 0xe8e2d6, roughness: 0.92 }), ceiling: std({ color: 0xf2f0ea, roughness: 0.95 }), trim: std({ color: 0xbdb5a6, roughness: 0.8 }),
    wood: std({ color: 0xb5895a, roughness: 0.55 }), walnut: std({ color: 0x5b3a24, roughness: 0.6 }), teal: std({ color: 0x2f8f8a, roughness: 0.7 }),
    brick: std({ color: 0x7a4234, roughness: 0.9 }), conc: std({ color: 0xd9d3c7, roughness: 0.8 }), quartz: std({ color: 0xeeeae2, roughness: 0.3 }),
    steel: std({ color: 0x5c6670, roughness: 0.45, metalness: 0.7 }), metal: std({ color: 0x8a9096, roughness: 0.35, metalness: 0.65 }),
    dark: std({ color: 0x2a2c30, roughness: 0.7 }), fabric: std({ color: 0x3d4f63, roughness: 0.95 }), gold: std({ color: 0xcfb991, roughness: 0.5, metalness: 0.3 }),
    brass: std({ color: 0xb08d57, roughness: 0.35, metalness: 0.8 }), books: std({ vertexColors: true, roughness: 0.85 }),
    light: new MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e2, emissiveIntensity: 2.2, roughness: 0.4 }),
    sky: std({ color: 0xf4f7fb, emissive: 0xeef4ff, emissiveIntensity: 0.9, roughness: 0.9 }),
    lamp: std({ color: 0xfff1d0, emissive: 0xffd9a0, emissiveIntensity: 1.6 }), screen: std({ color: 0x1b2430, emissive: 0x2a4a70, emissiveIntensity: 0.6, roughness: 0.3 }),
    glass: clearArchGlassMaterial(),
  };
  const kit = (baseY, name) => createInterior({ baseY, materials: MI, name });
  const K0 = kit(0, 'walc_interior'), Kg = kit(DECK, 'walc_int_ground'), K2 = kit(5.35, 'walc_int_2nd'), K3 = kit(10.45, 'walc_int_3rd');
  const Y2 = 5.35, Y3 = 10.45, SOF = 4.85, CEIL = 16.0;
  // ---- primitives (K0: world y) ----
  const Q = (K, k, a, b, c, d) => K.buf(k).q(a, b, c, d);
  const hz = (K, k, x0, z0, x1, z1, y) => Q(K, k, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
  const vx = (K, k, x, z0, z1, y0, y1) => Q(K, k, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]);
  const vz = (K, k, z, x0, x1, y0, y1) => Q(K, k, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  const bx = (K, k, x0, y0, z0, x1, y1, z1) => K.box(K.buf(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  const col = (K, x0, z0, x1, z1, y0, y1, o = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);
  const panel = (K, k, axis, c, a0, a1, y0, y1, holes = []) => { // plane x = c (axis 'x') or z = c with rectangular holes [a0, y0, a1, y1]
    const cut = (arr, lo, hi) => [...new Set([lo, hi, ...arr.filter((v) => v > lo + 1e-6 && v < hi - 1e-6)])].sort((p, q) => p - q);
    const as = cut(holes.flatMap((h) => [h[0], h[2]]), a0, a1), ys = cut(holes.flatMap((h) => [h[1], h[3]]), y0, y1);
    for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < as.length; i++) {
      const am = (as[i] + as[i + 1]) / 2, ym = (ys[j] + ys[j + 1]) / 2;
      if (holes.some((h) => am > h[0] && am < h[2] && ym > h[1] && ym < h[3])) continue;
      (axis === 'x' ? vx : vz)(K, k, c, as[i], as[i + 1], ys[j], ys[j + 1]);
    }
  };
  const fan = (K, k, pts) => { const B = K.buf(k); for (let i = 1; i + 1 < pts.length; i++) B.tri(pts[0], pts[i], pts[i + 1], [0, 0], [1, 0], [0, 1]); };

  // ================= floors =================
  for (const [x0, z0, x1, z1] of [[50.6, -34.6, 88.5, 7.5], [88.5, -27.2, 99.9, -22.15], [88.5, -22.15, 95.5, 1.3], [88.5, 1.3, 99.9, 7.5], [88.5, 19.2, 98.9, 24.2], [88.5, 7.5, 92.5, 19.2]])
    K0.slab({ x0, z0, x1, z1 }, DECK, { thick: DECK, mat: 'floor' });
  hz(K0, 'carpet', 79.1, -21.4, 95.3, 0.7, DECK + 0.005); // Room 1055
  // plaza deck under the colonnade + raised terrace (walk surface; replaces the old floor() hook)
  for (const [x0, z0, x1, z1] of [[45.9, -28.1, 50.6, 7.5], [40.9, -45.7, 43.4, -32.7], [43.4, -35.0, 46.0, -32.7], [43.9, -32.7, 46.0, -28.1], [43.9, -28.1, 50.6, -26.4], [45.1, -26.4, 50.6, 5.6], [41.3, 5.6, 50.6, 7.5], [41.3, 7.5, 43.5, 25.1]])
    col(K0, x0, z0, x1, z1, 0, DECK, { noNav: true });
  const HOLE2 = { x0: 63.5, z0: -24.5, x1: 76.5, z1: 3.5 }, HOLE3A = { x0: 63.5, z0: -24.5, x1: 76.5, z1: -8.9 }, HOLE3B = { x0: 63.5, z0: -6.5, x1: 76.5, z1: 3.5 };
  K0.slab({ x0: 48.6, z0: -28.0, x1: 59.8, z1: 7.5 }, Y2, { thick: 0.5, mat: 'carpet' }); // Reading Room 2001
  K0.slab({ x0: 51.0, z0: -34.6, x1: 59.8, z1: -28.0 }, Y2, { thick: 0.5, mat: 'carpet' });
  K0.slab({ x0: 59.8, z0: -34.6, x1: 88.5, z1: 7.5 }, Y2, { thick: 0.5, mat: 'carpet', holes: [HOLE2] });
  K0.slab({ x0: 59.8, z0: -34.6, x1: 88.5, z1: 7.5 }, Y3, { thick: 0.5, mat: 'carpet', holes: [HOLE3A, HOLE3B] });
  K0.slab({ x0: 51.0, z0: -34.6, x1: 59.8, z1: -28.0 }, Y3, { thick: 0.5, mat: 'carpet' });
  // ================= ceilings, skylight well =================
  const MX0 = 64.3, MX1 = 75.9, MZ0 = -24.2, MZ1 = 3.6;
  for (const [x0, z0, x1, z1] of [[59.8, -34.6, 88.5, MZ0], [59.8, MZ1, 88.5, 7.5], [59.8, MZ0, MX0, MZ1], [MX1, MZ0, 88.5, MZ1]]) hz(K0, 'ceiling', x0, z0, x1, z1, CEIL);
  hz(K0, 'ceiling', 51.0, -34.6, 59.8, -28.0, 15.5);
  vx(K0, 'ceiling', MX0, MZ0, MZ1, CEIL, 16.75); vx(K0, 'ceiling', MX1, MZ0, MZ1, CEIL, 16.75); vz(K0, 'ceiling', MZ0, MX0, MX1, CEIL, 16.75); vz(K0, 'ceiling', MZ1, MX0, MX1, CEIL, 16.75);
  hz(K0, 'sky', MX0, MZ0, MX1, MZ1, 18.9); // monitor underside, lit by its clerestory glazing
  for (let x = MX0 + 1.16; x < MX1 - 0.5; x += 2.32) K0.beam(K0.buf('steel'), [x, 18.75, MZ0], [x, 18.75, MZ1], 0.18);
  K0.beam(K0.buf('steel'), [MX0, 18.75, (MZ0 + MZ1) / 2], [MX1, 18.75, (MZ0 + MZ1) / 2], 0.14);
  hz(K0, 'ceiling', 88.5, -27.2, 99.9, 7.5, SOF); // east lobe (roof 7.2)
  hz(K0, 'ceiling', 88.5, 7.5, 92.5, 19.2, 3.9); hz(K0, 'ceiling', 88.5, 19.2, 98.9, 24.2, 3.9); // E3 corridor
  for (let x = 52.5; x < 88; x += 3.0) for (let z = -33; z < 7; z += 3.0) { // troffers on the 2nd-floor soffit (not over the atrium)
    if (x > HOLE2.x0 - 0.8 && x < HOLE2.x1 + 0.8 && z > HOLE2.z0 - 0.8 && z < HOLE2.z1 + 0.8) continue;
    hz(K0, 'light', x - 0.3, z - 0.6, x + 0.3, z + 0.6, SOF - 0.01);
  }
  for (let x = 90.5; x < 95; x += 3.0) for (let z = -20; z < 0; z += 3.0) hz(K0, 'light', x - 0.3, z - 0.6, x + 0.3, z + 0.6, SOF - 0.01);

  // ================= perimeter faces (interior side of WALC_SOLIDS) =================
  vz(K0, 'wall', -34.58, 51.0, 88.5, DECK, CEIL); // north (Hiller Theater side)
  for (const x of [61.0, 81.0]) { vz(K0, 'walnut', -34.55, x - 1.2, x + 1.2, DECK, 2.95); bx(K0, 'brass', x - 0.05, 1.1, -34.54, x + 0.05, 1.9, -34.5); bx(K0, 'trim', x - 1.3, 2.95, -34.57, x + 1.3, 3.1, -34.5); }
  vz(K0, 'wall', 7.48, 59.8, 88.5, DECK, CEIL); vz(K0, 'wall', 7.48, 50.6, 59.8, DECK, SOF);
  vx(K0, 'wall', 51.02, -34.6, -28.1, DECK, CEIL); vz(K0, 'wall', -28.08, 50.6, 51.0, DECK, SOF); vx(K0, 'wall', 88.48, -34.6, -27.2, DECK, CEIL);
  vz(K0, 'wall', -27.18, 88.5, 99.9, DECK, SOF); vz(K0, 'wall', -22.17, 95.5, 99.5, DECK, SOF); vz(K0, 'wall', 1.32, 95.5, 99.5, DECK, SOF); vz(K0, 'wall', 7.48, 92.5, 99.5, DECK, SOF);
  for (const [z0, z1, d0, d1] of [[-27.2, -22.15, -26.7, -22.65], [1.3, 7.5, 1.8, 6.6]]) { vx(K0, 'wall', 99.48, z0, d0, DECK, SOF); vx(K0, 'wall', 99.48, d1, z1, DECK, SOF); vx(K0, 'wall', 99.48, d0, d1, 4.2, SOF); } // E1 / E2 wing ends
  // E3 corridor
  vz(K0, 'wall', 24.18, 88.5, 98.9, DECK, 3.9); vz(K0, 'wall', 19.22, 92.5, 98.9, DECK, 3.9); vx(K0, 'wall', 88.52, 7.5, 24.2, DECK, 3.9); vx(K0, 'wall', 92.48, 7.5, 19.2, DECK, 3.9);
  vx(K0, 'wall', 98.88, 19.2, 24.2, 3.85, 3.9);
  // upper east wall of the atrium block (stands on the lobe roof outside)
  col(K0, 88.35, -27.6, 88.65, 7.5, SOF, CEIL + 0.6, { noNav: true }); vx(K0, 'wall', 88.33, -27.2, 7.5, SOF, CEIL);
  // lintels over the entrances (the exterior shell draws them)
  for (const [x0, z0, x1, z1, y0, y1] of [[99.5, -26.7, 99.9, -22.65, 2.9, 7.5], [99.5, 1.8, 99.9, 6.6, 2.9, 7.5], [98.5, 19.2, 98.9, 24.2, 3.85, 16.6], [50.45, W1Z[0], 50.75, W1Z[1], 3.44, SOF], [50.45, W2Z[0], 50.75, W2Z[1], 3.44, SOF]])
    col(K0, x0, z0, x1, z1, y0, y1, { noNav: true });

  // ================= Room 1055: glass wall on the concourse, teal accent wall, team tables, screens =================
  const g55 = []; for (let u = 4.05; u < 17.9; u += 2.32) g55.push({ u0: u, u1: Math.min(17.95, u + 2.22), y0: DECK + 0.1, y1: 4.6 });
  K0.wallWithOpenings([79, -21.5], [79, 0.8], { y0: DECK, y1: SOF, thick: 0.12, doors: [{ u: 3, width: 1.8, y1: 2.64, glass: true }, { u: 19, width: 1.8, y1: 2.64, glass: true }], windows: [{ u0: 0.15, u1: 1.95, y0: DECK + 0.1, y1: 4.6 }, ...g55, { u0: 20.05, u1: 22.15, y0: DECK + 0.1, y1: 4.6 }] });
  K0.wallWithOpenings([79, -21.5], [95.5, -21.5], { y0: DECK, y1: SOF, thick: 0.15 }); K0.wallWithOpenings([95.5, 0.8], [79, 0.8], { y0: DECK, y1: SOF, thick: 0.15 });
  bx(K0, 'teal', 95.35, DECK, -21.42, 95.45, 2.6, 0.72);
  const ribbons = [[-17.4, -13.28], [-12.25, -8.13], [-7.1, -2.98]];
  panel(K0, 'wall', 'x', 95.48, -21.5, 0.8, 2.6, SOF, ribbons.map(([a, b]) => [a, 2.75, b, 4.05]));
  for (const [a, b] of ribbons) { vz(K0, 'trim', a, 95.48, 95.66, 2.75, 4.05); vz(K0, 'trim', b, 95.48, 95.66, 2.75, 4.05); hz(K0, 'trim', 95.48, a, 95.66, b, 2.75); hz(K0, 'trim', 95.48, a, 95.66, b, 4.05); }
  for (const x of [83.0, 88.0]) { bx(K0, 'dark', x - 1.9, 1.35, -21.4, x + 1.9, 3.45, -21.36); vz(K0, 'screen', -21.35, x - 1.8, x + 1.8, 1.45, 3.35); }
  bx(K0, 'dark', 79.12, 1.6, -12.0, 79.16, 3.4, -9.0);
  Kg.studyTables({ x0: 81, z0: -19.5, x1: 93.5, z1: -1 }, { tableW: 1.6, tableD: 0.8, gapX: 1.4, gapZ: 1.8 });

  // ================= Boilermaker Market (cafe) along the west storefront =================
  bx(Kg, 'brick', 52.8, 0, -16.0, 54.0, 1.0, -6.4); bx(Kg, 'quartz', 52.7, 1.0, -16.1, 54.1, 1.06, -6.3); col(Kg, 52.8, -16.0, 54.0, -6.4, 0, 1.06);
  bx(Kg, 'walnut', 51.1, 0, -16.0, 51.8, 0.9, -6.4); bx(Kg, 'quartz', 51.05, 0.9, -16.05, 51.85, 0.94, -6.35); col(Kg, 51.1, -16.0, 51.8, -6.4, 0, 0.94);
  for (const z of [-14.2, -11.0, -8.0]) { bx(Kg, 'steel', 51.2, 0.94, z - 0.35, 51.7, 1.42, z + 0.35); bx(Kg, 'dark', 51.68, 1.05, z - 0.25, 51.72, 1.3, z + 0.25); }
  for (const y of [1.8, 2.3]) bx(Kg, 'walnut', 51.05, y, -15.8, 51.4, y + 0.04, -6.6);
  bx(Kg, 'walnut', 51.42, 2.92, -15.5, 51.5, 3.8, -6.9); // sign board
  strokeText(Kg.buf('gold'), (s, y, o) => [51.5 + o, y, -7.1 - s], 'BOILERMAKER MARKET', 0, 8.2, 3.14, 0.42, 0.05, 0.03, 0);
  for (let z = -15.2; z <= -7.0; z += 1.64) { Kg.beam(Kg.buf('dark'), [53.4, SOF - DECK, z], [53.4, 2.75, z], 0.012); bx(Kg, 'lamp', 53.25, 2.5, z - 0.15, 53.55, 2.75, z + 0.15); }
  Kg.studyTables({ x0: 55, z0: -17, x1: 59, z1: -5 }, { tableW: 0.9, tableD: 0.9, gapX: 1.2, gapZ: 1.4 });
  // ================= concourse furniture =================
  bx(Kg, 'walnut', 67.0, 0, -26.9, 70.0, 1.05, -26.1); bx(Kg, 'quartz', 66.95, 1.05, -26.95, 70.05, 1.1, -26.05); col(Kg, 67.0, -26.9, 70.0, -26.1, 0, 1.1); // info desk
  strokeText(Kg.buf('gold'), (s, y, o) => [67.2 + s, y, -26.05 + o], 'WALC', 0, 2.6, 0.45, 0.32, 0.04, 0.02, 0);
  Kg.studyTables({ x0: 55, z0: -23.5, x1: 62.5, z1: -18 }, {});
  Kg.loungeSeating(58.6, -0.6); Kg.loungeSeating(72.5, -14, { yaw: Math.PI / 2 }); Kg.loungeSeating(72.5, -20.5, { yaw: Math.PI / 2 });
  Kg.studyTables({ x0: 80, z0: 2.4, x1: 87.5, z1: 6.8 }, { tableW: 1.6, tableD: 0.8, rows: 1 });

  // ================= structure: atrium columns =================
  for (const x of [63.5, 76.5]) for (const z of [-24.5, -18.9, -13.3, -7.7, -2.1, 3.5]) K0.column(x, z, { r: 0.36, seg: 16, y0: DECK, y1: CEIL, mat: 'conc' });

  // ================= crisscross monumental stairs =================
  const SW = 3.4, sOpt = { width: SW, maxStep: 0.2, mat: 'wood', riserMat: 'trim', stringerMat: 'steel', railMat: 'steel' };
  const balustrade = (x, z0, len, d, y0, rise) => { // glass panels on both sides of a flight (x centre, starts z0, heading d = +-1 in z)
    for (const sd of [-1, 1]) { const xs = x + sd * (SW / 2 - 0.04); Q(K0, 'glass', [xs, y0 + 0.08, z0], [xs, y0 + rise + 0.08, z0 + d * len], [xs, y0 + rise + 1.0, z0 + d * len], [xs, y0 + 1.0, z0]); }
  };
  const A1 = K0.stairs({ ...sOpt, x: 68, z: -6.5, dir: 0, y0: DECK, rise: 2.555 }); balustrade(68, -6.5, A1.length, 1, DECK, 2.555);
  bx(K0, 'wood', 66.3, 2.495, -2.6, 69.7, 2.795, -0.4); col(K0, 66.3, -2.6, 69.7, -0.4, 2.495, 2.795, { noNav: true }); // landing A
  for (const x of [66.45, 69.55]) { bx(K0, 'steel', x - 0.08, DECK, -0.62, x + 0.08, 2.495, -0.46); col(K0, x - 0.08, -0.62, x + 0.08, -0.46, DECK, 2.495); }
  const A2 = K0.stairs({ ...sOpt, x: 68, z: -0.4, dir: 0, y0: 2.795, rise: 2.555, solidUnder: false }); balustrade(68, -0.4, A2.length, 1, 2.795, 2.555);
  const B1 = K0.stairs({ ...sOpt, x: 72.5, z: 3.5, dir: Math.PI, y0: Y2, rise: 2.55, solidUnder: false }); balustrade(72.5, 3.5, B1.length, -1, Y2, 2.55);
  bx(K0, 'wood', 70.8, 7.6, -2.6, 74.2, 7.9, -0.4); col(K0, 70.8, -2.6, 74.2, -0.4, 7.6, 7.9, { noNav: true }); // landing B (hung)
  for (const x of [70.95, 74.05]) K0.beam(K0.buf('steel'), [x, 7.9, -1.5], [x, Y3 - 0.5, -1.5], 0.05);
  const B2 = K0.stairs({ ...sOpt, x: 72.5, z: -2.6, dir: Math.PI, y0: 7.9, rise: 2.55, solidUnder: false }); balustrade(72.5, -2.6, B2.length, -1, 7.9, 2.55);
  for (const [x, z0, z1, y] of [[66.3, -2.6, -0.4, 2.795], [69.7, -2.6, -0.4, 2.795], [70.8, -2.6, -0.4, 7.9], [74.2, -2.6, -0.4, 7.9]]) { Q(K0, 'glass', [x, y, z0], [x, y, z1], [x, y + 1.0, z1], [x, y + 1.0, z0]); col(K0, x - 0.04, z0, x + 0.04, z1, y, y + 1.05, { noNav: true }); }
  // ================= guards around the atrium / bridge =================
  const guard = (x0, z0, x1, z1, y) => { // glass panel + steel top rail + posts along an axis-aligned edge
    Q(K0, 'glass', [x0, y, z0], [x1, y, z1], [x1, y + 1.02, z1], [x0, y + 1.02, z0]);
    K0.beam(K0.buf('steel'), [x0, y + 1.08, z0], [x1, y + 1.08, z1], 0.06);
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.6));
    for (let i = 0; i <= n; i++) { const t = i / n; K0.beam(K0.buf('steel'), [x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t], [x0 + (x1 - x0) * t, y + 1.05, z0 + (z1 - z0) * t], 0.04); }
    col(K0, Math.min(x0, x1) - 0.04, Math.min(z0, z1) - 0.04, Math.max(x0, x1) + 0.04, Math.max(z0, z1) + 0.04, y, y + 1.1, { noNav: true });
  };
  const H = HOLE2;
  guard(H.x0, H.z0, H.x1, H.z0, Y2); guard(H.x0, H.z0, H.x0, H.z1, Y2); guard(H.x1, H.z0, H.x1, H.z1, Y2);
  guard(H.x0, H.z1, 66.3, H.z1, Y2); guard(69.7, H.z1, 70.8, H.z1, Y2); guard(74.2, H.z1, H.x1, H.z1, Y2);
  for (const R of [HOLE3A, HOLE3B]) { guard(R.x0, R.z0, R.x0, R.z1, Y3); guard(R.x1, R.z0, R.x1, R.z1, Y3); }
  guard(HOLE3A.x0, HOLE3A.z0, HOLE3A.x1, HOLE3A.z0, Y3); guard(HOLE3A.x0, HOLE3A.z1, HOLE3A.x1, HOLE3A.z1, Y3);
  guard(HOLE3B.x0, HOLE3B.z0, 70.8, HOLE3B.z0, Y3); guard(74.2, HOLE3B.z0, HOLE3B.x1, HOLE3B.z0, Y3); guard(HOLE3B.x0, HOLE3B.z1, HOLE3B.x1, HOLE3B.z1, Y3);

  // ================= Reading Room 2001 (Library of Engineering and Science) =================
  const RX0 = 48.6, RX1 = 59.8, RZ0 = -28.0, RZ1 = 7.5, RXC = 54.4, yR = (x) => 17.9 - 0.4 * Math.abs(x - RXC);
  col(K0, 48.2, RZ0, 48.6, RZ1, SOF, 15.8, { noNav: true }); // west glazing line (colonnade bays)
  vx(K0, 'walnut', 48.62, RZ0, RZ1, Y2, 6.6); bx(K0, 'walnut', 48.6, 6.6, RZ0, 48.7, 6.66, RZ1); // wainscot + cap
  for (let k = 0; k <= 7; k++) { const zc = RZ1 - k * PITCH, z0 = Math.max(RZ0, zc - 0.6), z1 = Math.min(RZ1 - 0.02, zc + 0.6); bx(K0, 'wall', 48.4, Y2, z0, 48.85, 15.6, z1); }
  for (const z of [RZ1 - 0.02, RZ0 + 0.02]) fan(K0, 'wall', [[RX0, Y2, z], [RX1, Y2, z], [RX1, yR(RX1), z], [RXC, yR(RXC), z], [RX0, yR(RX0), z]]); // gable ends
  col(K0, RX0, RZ0 - 0.2, RX1, RZ0, Y2, 17.9, { noNav: true }); vz(K0, 'wall', RZ0 - 0.22, 51.0, RX1, Y2, 15.5);
  const rrWin = []; for (const [a, b] of [[1.0, 7.0], [10.0, 26.0], [29.0, 34.5]]) { const n = Math.max(1, Math.round((b - a) / 3)); for (let i = 0; i < n; i++) rrWin.push({ u0: a + ((b - a) * i) / n + 0.05, u1: a + ((b - a) * (i + 1)) / n - 0.05, y0: 6.2, y1: 9.6 }); }
  for (let i = 0; i < 11; i++) rrWin.push({ u0: 1.0 + i * 3.05 + 0.05, u1: 1.0 + (i + 1) * 3.05 - 0.05, y0: 11.3, y1: 14.3 });
  K0.wallWithOpenings([RX1, RZ0], [RX1, RZ1], { y0: Y2, y1: 15.74, thick: 0.2, doors: [{ u: 8.5, width: 2.4, y1: 7.95, glass: true }, { u: 27.5, width: 2.4, y1: 7.95, glass: true }], windows: rrWin });
  // oak slat gable ceiling on a walnut backing, walnut king-post trusses at the pier lines
  for (const [xa, xb] of [[RX0, RXC], [RXC, RX1]]) Q(K0, 'walnut', [xa, yR(xa), RZ0], [xb, yR(xb), RZ0], [xb, yR(xb), RZ1], [xa, yR(xa), RZ1]);
  for (let x = RX0 + 0.15; x < RX1 - 0.1; x += 0.25) { const y = yR(x) - 0.04; K0.beam(K0.buf('wood'), [x, y, RZ0], [x, y, RZ1], 0.07); }
  const TB = 14.2, tr = (a, b, w = 0.22) => K0.beam(K0.buf('walnut'), a, b, w);
  for (let k = 1; k <= 6; k++) {
    const z = RZ1 - k * PITCH, P = (x, y) => [x, y, z];
    tr(P(48.85, TB), P(59.7, TB)); tr(P(48.85, yR(48.85) - 0.2), P(RXC, yR(RXC) - 0.2)); tr(P(RXC, yR(RXC) - 0.2), P(59.7, yR(59.7) - 0.2));
    tr(P(RXC, TB), P(RXC, yR(RXC) - 0.2), 0.2); tr(P(RXC, TB), P(51.5, yR(51.5) - 0.2), 0.16); tr(P(RXC, TB), P(57.3, yR(57.3) - 0.2), 0.16);
    tr(P(48.85, 12.8), P(50.0, TB), 0.16); tr(P(59.7, 12.8), P(58.6, TB), 0.16);
  }
  K2.bookshelves([48.8, RZ0 + 0.25], [59.5, RZ0 + 0.25], { h: 2.6, shelves: 6, depth: 0.35 });
  K2.bookshelves([59.5, RZ1 - 0.2], [48.8, RZ1 - 0.2], { h: 2.6, shelves: 6, depth: 0.35 });
  for (let k = 0; k < 7; k++) { const za = Math.min(RZ1 - 0.6, RZ1 - k * PITCH - 0.65), zb = Math.max(RZ0 + 0.65, RZ1 - (k + 1) * PITCH + 0.65); K2.bookshelves([48.86, za], [48.86, zb], { h: 1.15, shelves: 2, depth: 0.32 }); }
  K2.studyTables({ x0: 50, z0: -24.5, x1: 59, z1: 4.5 }, { tableW: 3.6, tableD: 1.2, gapX: 1.4, gapZ: 2.6, rows: 7, mat: 'wood', chairMat: 'walnut' });
  for (const x of [52.0, 57.0]) for (let j = 0; j < 7; j++) { const z = -21.4 + j * 3.8; for (const dx of [-0.9, 0.9]) { K2.beam(K2.buf('brass'), [x + dx, 0.76, z], [x + dx, 1.12, z], 0.025); bx(K2, 'lamp', x + dx - 0.2, 1.12, z - 0.09, x + dx + 0.2, 1.2, z + 0.09); } }
  // ================= 2nd / 3rd floor galleries =================
  for (const z of [-20.0, -15.0]) { K2.bookshelves([79.5, z], [85.5, z], { h: 2.1, shelves: 5 }); K2.bookshelves([85.5, z], [79.5, z], { h: 2.1, shelves: 5 }); }
  K2.loungeSeating(66.5, -30.5); K2.loungeSeating(73.5, -30.5);
  K2.studyTables({ x0: 78, z0: -33, x1: 87, z1: -26 }, { tableW: 1.6, tableD: 0.8 });
  K2.studyTables({ x0: 78, z0: -10, x1: 87, z1: 5 }, { tableW: 1.6, tableD: 0.8 });
  K3.studyTables({ x0: 78, z0: -22, x1: 87, z1: 4 }, { tableW: 1.6, tableD: 0.8 }); K3.loungeSeating(68, -30.5);
  K3.studyTables({ x0: 52, z0: -34, x1: 59, z1: -29 }, { tableW: 1.6, tableD: 0.8 });

  // ================= lights (<= 8), containment, nav =================
  for (const [x, y, z, d] of [[70, 4.2, -10, 26], [70, 13, -10, 30], [54.2, 11.5, -16, 22], [54.2, 11.5, -1, 22], [53.5, 3.8, -11, 18], [86, 3.8, -10, 18], [94, 3.6, 4, 16], [60, 3.8, -29, 16]])
    K0.light(x, y, z, { intensity: 14, distance: d, color: 0xffe2b8, decay: 1.6 });
  K0.interior({ x0: 50.6, z0: -34.6, x1: 89.5, z1: 7.5 }, 0, 16.6); K0.interior({ x0: 48.6, z0: -28, x1: 50.6, z1: 7.5 }, 4.6, 16.6);
  K0.interior({ x0: 89.5, z0: -27.6, x1: 99.9, z1: 7.5 }, 0, 7.2); K0.interior({ x0: 88.5, z0: 19.2, x1: 98.9, z1: 24.2 }, 0, 4.6); K0.interior({ x0: 88.5, z0: 7.5, x1: 92.5, z1: 19.2 }, 0, 4.6);
  K0.navOpen.push([49, (W1Z[0] + W1Z[1]) / 2, 53, (W1Z[0] + W1Z[1]) / 2, 3.0], [49, (W2Z[0] + W2Z[1]) / 2, 53, (W2Z[0] + W2Z[1]) / 2, 3.0],
    [101.5, -24.67, 97.5, -24.67, 3.4], [101.5, 4.2, 97.5, 4.2, 4.0], [100.5, 21.7, 96.5, 21.7, 4.4], [97, 21.7, 90.5, 21.7, 4.4], [90.5, 23, 90.5, 6, 3.6]);

  const group = new Group(); group.name = 'walc_interior';
  const out = { group, solids: [], boxes: [], interiorBoxes: [], lights: [], navOpen: [], tris: 0, stairs: { A1, A2, B1, B2 } };
  for (const K of [K0, Kg, K2, K3]) {
    const f = K.finish(); group.add(K.group);
    for (const k of ['solids', 'boxes', 'interiorBoxes', 'lights', 'navOpen']) out[k].push(...f[k]);
    out.tris += f.tris;
  }
  return out;
}
