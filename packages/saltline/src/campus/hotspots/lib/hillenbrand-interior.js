// Hillenbrand Dining Court interior (alt/dorms-sw, interiors W8, 2026-12-07): the dining court in the 1993 base block behind
//   the storefront on the SE diagonal face (hillenbrand.js DINING_FACE), laid out from the official floor plans (internal
//   reference, not committed; no room names, numbers or areas here) and dressed from the 2024-25 renovation photos.
//   - Entry: the two storefront door pairs stand open; a swipe podium between them; a corridor behind the leaded lattice
//     windows, glazed to the hall through black-framed windows, the HILLENBRAND DINING COURT name board over them.
//   - Hall (about 35 x 13 m): terrazzo, white walls, an acoustic ceiling at 3.6 m with a raised coffer (3.9 m) and white
//     cylinder pendants, a row of square columns, blue-grey 4-tops with lime and teal chairs (photo i01), a beverage counter.
//   - SafeBytes (photos i02/i03): the allergen-free station in a recess off the west wall: large-format tile, a waterfall quartz
//     counter on white bevel tile, sneeze guard, steel fridges, kitchen doors, the white soffit with its sign, the allergen sign.
//   - Servery: GRILL and HOME STYLE behind the hall's north wall; PIZZA, DELI and SALADS round the court under the clerestory
//     (a light well up to the ribbon windows of hillenbrand.js's CLER). Behind the counters is not walkable (colliders).
//   - The dining octagon (415): a lounge off the hall's east wall with its lantern open above (a light shaft), a chandelier,
//     round tables, the exterior windows clear glass (hillenbrand.js octagon(), octWins).
// Local frame: origin = the dining face's first corner A, x = s along the face (A -> B), z = d inward; module-local y (floor
//   0.03; hillenbrand.js is terrainAware: colliders world y = baseY + y). Colliders eager (dry kit), meshes lazy (meshOnly kit,
//   built in slices; interior.warm draws the canvases and makes the materials first). No sun shadows inside.
// References: reference/alt/hillenbrand/interior/ (i01 seating 2024, i02/i03 SafeBytes 2025, i04 pre-renovation 2024);
//   reference/hifi-v2/interiors/hillenbrand/layout-spec.md.
import { CanvasTexture, ClampToEdgeWrapping, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { currentTod } from '../../env/sky.js';

// ---------------------------------------------------------------- frame and layout (local s, d)
const A = [-1062.2, 85.5], AB = [-1082.3, 105.1], LF = Math.hypot(AB[0] - A[0], AB[1] - A[1]);
const CY = (AB[0] - A[0]) / LF, SY = -(AB[1] - A[1]) / LF, TH = Math.atan2(SY, CY);
const toW = (x, z) => [A[0] + x * CY + z * SY, A[1] - x * SY + z * CY];
const toL = ([x, z]) => { const dx = x - A[0], dz = z - A[1]; return [dx * CY - dz * SY, dx * SY + dz * CY]; };
const F = 0.03, CE = 3.6, CO = 3.9, CC = 3.0, SOF = 2.75, OCE = 4.2, LOW = 4.3, MANS = 5.5; // floor, ceilings, soffit, base block
const WX = -6.6, EX = 28.07, ND = 16.9, CD = 20.3, CX = 13.2; // hall west / east walls, north wall, court north edge, court east wall
const PD0 = 3.8, PD1 = 4.0, PX = 13.6; // corridor partition, corridor end
const SB = [-9.4, 8.5, 15]; // SafeBytes recess: back wall s, d range
const FS = [14.0, 27.3], FD = 18.6; // grill / home style opening and back wall
const BS = [-5.6, 13.0], BD = 25.5, WT = 7.0; // pizza / deli / salads band, back wall, light-well top
const OD = [2.2, 6.0, 2.9]; // octagon doorway: d range, head
const COLS = [6.4, 13.0, 19.7, 26.4].map((s) => [s, 13]);
const ZN = [[0.4, 0], [EX, 0], [EX, ND], [CX, ND], [CX, CD], [WX, CD], [WX, 7], [-3.6, 4], [0.4, 4]]; // the public zone
const PIECES = [ // ZN in convex pieces (floors, camera boxes)
  [[0.4, 0], [EX, 0], [EX, 4], [0.4, 4]], [[-3.6, 4], [EX, 4], [EX, ND], [WX, ND], [WX, 7]], [[WX, ND], [CX, ND], [CX, CD], [WX, CD]],
];
const OCTW = [[-1080.1, 114.2], [-1080.3, 107.2], [-1088.1, 99.2], [-1094.8, 99.0], [-1099.4, 104.0], [-1099.6, 110.4], [-1091.4, 118.5], [-1085.0, 118.7]]; // 415
const OCT = OCTW.map(toL);
const sarea = (r) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
/** inward normals of a ring's edges (local) */
const inN = (r) => { const sg = sarea(r) > 0 ? 1 : -1; return r.map((p, i) => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(-sg * (q[1] - p[1])) / l, (sg * (q[0] - p[0])) / l]; }); };
/** offset a closed ring inward by d (mitred) */
function insetL(r, d) {
  const n = r.length, N = inN(r);
  const L = r.map((p, i) => { const q = r[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { p: [p[0] + N[i][0] * d, p[1] + N[i][1] * d], u: [(q[0] - p[0]) / l, (q[1] - p[1]) / l] }; });
  return r.map((_, i) => {
    const a = L[(i - 1 + n) % n], b = L[i], den = a.u[0] * b.u[1] - a.u[1] * b.u[0];
    if (Math.abs(den) < 1e-9) return b.p;
    const t = ((b.p[0] - a.p[0]) * b.u[1] - (b.p[1] - a.p[1]) * b.u[0]) / den;
    return [a.p[0] + a.u[0] * t, a.p[1] + a.u[1] * t];
  });
}
const OCTI = insetL(OCT, 0.3), ON = inN(OCTI);
const OC = OCTI.reduce((a, p) => [a[0] + p[0] / OCTI.length, a[1] + p[1] / OCTI.length], [0, 0]);
const LRS = OCTI.map((p) => [OC[0] + (p[0] - OC[0]) * 0.38, OC[1] + (p[1] - OC[1]) * 0.38]); // light shaft (inside the lantern)
// the octagon's west edge (onto the hall): outer / inner points at a given d
const WE = OCT.findIndex((p, i) => { const q = OCT[(i + 1) % OCT.length]; return Math.abs(p[0] - 28.1) < 0.3 && Math.abs(q[0] - 28.1) < 0.3; });
const atD = (a, b, d) => { const t = (d - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, d]; };
const oW = (d) => atD(OCT[WE], OCT[(WE + 1) % OCT.length], d), iW = (d) => atD(OCTI[WE], OCTI[(WE + 1) % OCTI.length], d);
const DEF_FACE = { wins: [[1.84, 5.44, 0.6, 2.95], [7.92, 11.52, 0.6, 2.95]], store: [14.37, 27.37], doors: [16.87, 23.37] };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map((v) => (v / 255) ** 2.2);

// ---------------------------------------------------------------- canvas textures (drawn once per page; warm draws them ahead)
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
function rng(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function terrazzoTex() { // 2 m of light grey terrazzo (photos i01/i02): cream-grey matrix, white / grey / black / tan chips
  const r = rng(29), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#d6d2c9'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? 'rgba(120,112,100,.05)' : 'rgba(255,255,250,.07)'; g.beginPath(); g.ellipse(r() * 512, r() * 512, 10 + r() * 30, 8 + r() * 22, r() * 3, 0, 7); g.fill(); }
  const COL = ['#f4f2ec', '#a9a59c', '#5c5a56', '#c9b497', '#2a2a2a', '#e8e4da', '#8d8a84'];
  for (let i = 0; i < 7000; i++) { // chips: the small two thirds as rects, the rest ellipses (warm slice)
    g.fillStyle = COL[(r() * COL.length) | 0]; const s = 0.6 + r() * r() * 3.2, x = r() * 512, y = r() * 512, e = s * (0.5 + r() * 0.5), a = r() * 3;
    if (s < 1.6) g.fillRect(x - s, y - e, 2 * s, 2 * e); else { g.beginPath(); g.ellipse(x, y, s, e, a, 0, 2 * Math.PI); g.fill(); }
  }
  return tex(c, 1 / 2, 1 / 2);
}
function acousticTex() { // 1.2 m: 2 x 2 lay-in fissured acoustic tiles (0.6 m) in a white tee grid
  const r = rng(61), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#efede7'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1300; i++) { g.fillStyle = r() < 0.6 ? 'rgba(120,114,104,.18)' : 'rgba(255,255,255,.35)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1); }
  g.fillStyle = '#d4d1ca'; for (const k of [0, 128]) { g.fillRect(k, 0, 3, 256); g.fillRect(0, k, 256, 3); }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function tileTex() { // 0.6 m of white bevelled 7.5 x 15 cm brick tile, running bond (photo i03: the SafeBytes counter base)
  const r = rng(23), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#c9c7c2'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) {
    const x = i * 64 + (j % 2 ? 32 : 0), y = j * 32, v = 0.95 + r() * 0.05;
    g.fillStyle = `rgb(${250 * v | 0},${250 * v | 0},${247 * v | 0})`; g.fillRect(x + 2, y + 2, 60, 28);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x + 3, y + 3, 58, 3); g.fillRect(x + 3, y + 3, 3, 26);
    g.fillStyle = 'rgba(120,118,112,.22)'; g.fillRect(x + 3, y + 27, 58, 3); g.fillRect(x + 59, y + 3, 3, 26);
  }
  return tex(c, 1 / 0.6, 1 / 0.6);
}
function quartzTex() { // 2.4 x 1.2 m of white quartz with soft grey veins (photo i03: the waterfall counter)
  const r = rng(37), c = cv(1024, 512), g = c.getContext('2d'); g.fillStyle = '#f1f0ec'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 2500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(200,198,192,.18)' : 'rgba(255,255,255,.3)'; g.fillRect(r() * 1024, r() * 512, 2 + r() * 4, 2 + r() * 4); }
  g.lineCap = 'round';
  for (let v = 0; v < 16; v++) {
    let x = r() * 1024, y = r() * 512, a = r() * 6.28; const w = 0.6 + r() * 2.4;
    g.strokeStyle = `rgba(120,120,124,${0.12 + r() * 0.25})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 60; k++) { a += (r() - 0.5) * 0.7; x += Math.cos(a) * 14; y += Math.sin(a) * 9; g.lineTo(x, y); }
    g.stroke();
  }
  return tex(c, 1 / 2.4, 1 / 1.2);
}
// atlas 1024 x 512: station plates, the SafeBytes plate, four menus, name board, EXIT, allergen sign, swipe screen, fountain face
const AW = 1024, AH = 512, auv = (x0, y0, x1, y1) => { const u0 = (x0 + 1) / AW, u1 = (x1 - 1) / AW, v1 = 1 - (y0 + 1) / AH, v0 = 1 - (y1 - 1) / AH; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
const UV = {
  pizza: auv(0, 0, 256, 64), deli: auv(256, 0, 512, 64), salads: auv(512, 0, 768, 64), grill: auv(768, 0, 1024, 64),
  home: auv(0, 64, 256, 128), bev: auv(256, 64, 512, 128), safe: auv(512, 64, 1024, 128),
  menu: [0, 1, 2, 3].map((i) => auv(i * 256, 128, i * 256 + 256, 320)), name: auv(0, 320, 512, 400), exit: auv(512, 320, 640, 368),
  allergen: auv(640, 320, 768, 480), swipe: auv(768, 320, 896, 400), fount: auv(896, 320, 1024, 416),
};
// menu items are generic dining-hall fare (inferred, not Hillenbrand's menus)
const MENUS = [
  ['GRILL', '#b5452c', [['Cheeseburger', '6.25'], ['Grilled Chicken Sandwich', '6.50'], ['Veggie Burger', '5.95'], ['Chicken Tenders', '6.75'], ['Seasoned Fries', '2.50'], ['Onion Rings', '2.75']]],
  ['HOME STYLE', '#4a5f78', [['Roast Chicken', '7.50'], ['Mashed Potatoes & Gravy', '2.25'], ['Green Beans', '2.25'], ['Mac & Cheese', '3.25'], ['Roasted Vegetables', '2.50'], ['Dinner Rolls', '1.25']]],
  ['PIZZA', '#c18a2a', [['Pepperoni', '2.75'], ['Cheese', '2.50'], ['Margherita', '2.75'], ['Sausage & Peppers', '3.00'], ['Veggie', '3.00'], ['Breadsticks', '2.25']]],
  ['DELI', '#5d7f52', [['Turkey & Swiss', '6.50'], ['Italian Sub', '7.25'], ['Ham & Cheddar', '6.25'], ['Veggie Wrap', '6.00'], ['Soup of the Day', '3.25'], ['Build Your Own', '6.75']]],
];
function atlasTex() {
  const c = cv(AW, AH), g = c.getContext('2d'); g.fillStyle = '#141414'; g.fillRect(0, 0, AW, AH);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const plate = (x, y, w, h, text, size, col = '#f4f4f2') => { // black plates, white sans letters (the renovated stations; inferred)
    g.fillStyle = '#161616'; g.fillRect(x, y, w, h); g.strokeStyle = '#3a3a3a'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = col; g.font = `bold ${size}px Helvetica, Arial, sans-serif`; g.fillText(text, x + w / 2, y + h / 2 + 1);
  };
  plate(0, 0, 256, 64, 'PIZZA', 34); plate(256, 0, 256, 64, 'DELI', 34); plate(512, 0, 256, 64, 'SALADS', 34); plate(768, 0, 256, 64, 'GRILL', 34);
  plate(0, 64, 256, 64, 'HOME STYLE', 30); plate(256, 64, 256, 64, 'BEVERAGES', 30);
  g.fillStyle = '#fbfbf8'; g.fillRect(512, 64, 512, 64); g.fillStyle = '#2f7d3a'; g.font = 'bold 40px Helvetica, Arial, sans-serif'; g.fillText('SAFEBYTES', 768, 92); // photo i02: white soffit, sign
  g.fillStyle = '#2f7d3a'; g.fillRect(560, 116, 416, 4);
  MENUS.forEach(([title, col, items], i) => {
    const x = i * 256, y = 128; g.fillStyle = '#111315'; g.fillRect(x, y, 256, 192); g.fillStyle = col; g.fillRect(x + 4, y + 4, 248, 28);
    g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = 'bold 17px Helvetica, Arial, sans-serif'; g.fillText(title, x + 128, y + 19);
    items.forEach(([n, p], k) => { const yy = y + 50 + k * 22; g.textAlign = 'left'; g.fillStyle = '#ececec'; g.font = '12.5px Helvetica, Arial, sans-serif'; g.fillText(n, x + 10, yy); g.textAlign = 'right'; g.fillStyle = '#f0c040'; g.font = 'bold 12.5px Helvetica, Arial, sans-serif'; g.fillText(p, x + 246, yy); });
    g.textAlign = 'center'; g.fillStyle = '#c8b072'; g.font = '11px Helvetica, Arial, sans-serif'; g.fillText('Meal swipes and Dining Dollars accepted', x + 128, y + 182);
  });
  g.textAlign = 'center';
  g.fillStyle = '#1c1c1e'; g.fillRect(0, 320, 512, 80); g.fillStyle = '#f2f1ec'; g.font = 'bold 34px Helvetica, Arial, sans-serif'; g.fillText('HILLENBRAND DINING COURT', 256, 361);
  g.fillStyle = '#c9a43a'; g.fillRect(40, 388, 432, 3);
  g.fillStyle = '#f4f4f0'; g.fillRect(512, 320, 128, 48); g.fillStyle = '#d0201a'; g.font = 'bold 34px Helvetica, Arial, sans-serif'; g.fillText('EXIT', 576, 346);
  g.fillStyle = '#fbfbf8'; g.fillRect(640, 320, 128, 160); g.fillStyle = '#2f7d3a'; g.fillRect(640, 320, 128, 30); // allergen line sign (photo i02)
  g.fillStyle = '#fff'; g.font = 'bold 15px Helvetica, Arial, sans-serif'; g.fillText('SAFEBYTES', 704, 336);
  g.fillStyle = '#222'; g.font = 'bold 21px Helvetica, Arial, sans-serif'; g.fillText('Allergen', 704, 378); g.fillText('Line', 704, 404); g.fillText('Starts Here', 704, 430);
  g.fillStyle = '#2f7d3a'; g.beginPath(); g.moveTo(684, 450); g.lineTo(724, 450); g.lineTo(704, 472); g.fill();
  g.fillStyle = '#0e2a3a'; g.fillRect(768, 320, 128, 80); g.fillStyle = '#c9a43a'; g.fillRect(772, 326, 120, 12); g.fillStyle = '#fff'; g.font = 'bold 13px Helvetica, Arial, sans-serif'; g.fillText('SWIPE CARD', 832, 360); g.fillStyle = '#5ad25a'; g.fillRect(812, 378, 40, 10);
  g.fillStyle = '#2a2c30'; g.fillRect(896, 320, 128, 96); // fountain face: three flavour labels over the nozzles (generic names)
  [['COLA', '#8a1e1e'], ['LEMON LIME', '#3a8a3a'], ['ICED TEA', '#a8742a']].forEach(([n, col], k) => { const x = 900 + k * 41; g.fillStyle = col; g.fillRect(x, 324, 38, 44); g.fillStyle = '#fff'; g.font = 'bold 8px Helvetica, Arial, sans-serif'; g.fillText(n, x + 19, 346); g.fillStyle = '#9aa0a6'; g.fillRect(x + 14, 374, 10, 14); });
  const t = tex(c); t.wrapS = t.wrapT = ClampToEdgeWrapping; t.anisotropy = 4; return t;
}
const TEXF = { terrazzo: terrazzoTex, acoustic: acousticTex, tile: tileTex, quartz: quartzTex, at: atlasTex };
const TEXC = {}, tx = (k) => (TEXC[k] ??= TEXF[k]());
/** materials, keyed for the kit (only called in build() or its warm-up) */
function materials() {
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const glow = (color, map, k = 1) => std({ color: 0x000000, emissive: color, emissiveIntensity: k, emissiveMap: map || null, roughness: 0.9 });
  const glass = std({ color: 0xd6e4ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }); glass.userData.clearGlass = true;
  const at = tx('at');
  const M = {
    terrazzo: std({ map: tx('terrazzo'), roughness: 0.42 }), acoustic: std({ map: tx('acoustic'), roughness: 0.95 }),
    paint: std({ color: 0xf2f1ed, roughness: 0.9 }), white: std({ color: 0xf7f7f3, roughness: 0.55 }), black: std({ color: 0x19191b, roughness: 0.55, metalness: 0.2 }),
    steel: std({ color: 0xb4b8bc, roughness: 0.3, metalness: 0.75 }), quartz: std({ map: tx('quartz'), roughness: 0.16 }), tile: std({ map: tx('tile'), roughness: 0.22 }),
    table: std({ color: 0xb7c9d0, roughness: 0.45 }), uph: std({ vertexColors: true, roughness: 0.6 }), food: std({ vertexColors: true, roughness: 0.32 }),
    glass, light: glow(0xfff4e0, null, 1.7), day: std({ color: 0xc8d4dc, emissive: 0xdfe9f2, emissiveIntensity: 0.75, roughness: 0.3 }), // the clerestory / lantern glass seen from below
    prints: std({ map: at, roughness: 0.5 }), screens: glow(0xffffff, at, 1.0),
  };
  M.screens.color.set(0x111111); M.screens.map = at;
  for (const [k, m] of Object.entries(M)) { m.name = 'hill_' + k; if (k !== 'glass' && k !== 'light' && k !== 'day') m.userData.interior = true; }
  return M;
}
/** the clerestory and lantern glass follow the time of day */
function todPump(M) {
  let last = '';
  return () => {
    const t = currentTod(); if (t === last) return; last = t;
    M.day.emissive.set(t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : 0xdfe9f2);
    M.day.emissiveIntensity = t === 'night' ? 0.03 : t === 'sunset' ? 0.6 : t === 'overcast' ? 0.65 : 0.75;
  };
}

// ---------------------------------------------------------------- the plan (runs twice: dry kit now, meshOnly kit in build)
function* plan(K, o) {
  const PI = Math.PI, B = (k) => K.buf(k), R = rng(131), RJ = rng(211), Bf = K.buf('food', true), Bu = K.buf('uph', true);
  const face = o.face || DEF_FACE, doors = [...face.doors].sort((a, b) => a - b);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const tn = (Bk, a, b, c, n, ua, ub, uc) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.tri(a, b, c, ua, ub, uc); else Bk.tri(a, c, b, ua, uc, ub); };
  const bx = (k, x0, y0, z0, x1, y1, z1, col) => K.box(typeof k === 'string' ? B(k) : k, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const solid = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, op);
  const sbx = (k, x0, y0, z0, x1, y1, z1, op) => { bx(k, x0, y0, z0, x1, y1, z1); solid(x0, z0, x1, z1, y0, y1, op); };
  const hplane = (k, x0, z0, x1, z1, y, down) => qn(B(k), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const hpoly = (k, P, y, down) => { for (let i = 1; i + 1 < P.length; i++) { const a = P[0], b = P[i], c = P[i + 1]; tn(B(k), [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [0, down ? -1 : 1, 0], a, b, c); } };
  // vertical quad a -> b ([s, d]) from y0 to y1 facing n; uv metres along the wall (x us)
  const vq = (k, a, b, y0, y1, n, ua = 0, us = 1) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); qn(B(k), [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n, [[ua * us, y0 * us], [(ua + L) * us, y0 * us], [(ua + L) * us, y1 * us], [ua * us, y1 * us]]); };
  // wall a -> b, y0..y1, facing n, with holes [u0, u1, h0, h1] (u in metres from a)
  const wallH = (k, a, b, y0, y1, n, holes = [], us = 1) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, P = (u) => [a[0] + ux * u, a[1] + uz * u];
    const hs = holes.filter((h) => h[1] > 0 && h[0] < L && h[3] > y0 && h[2] < y1);
    const U = [...new Set([0, L, ...hs.flatMap((h) => [Math.max(0, h[0]), Math.min(L, h[1])])])].sort((p, q) => p - q);
    const Y = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[2]), Math.min(y1, h[3])])])].sort((p, q) => p - q);
    for (let j = 0; j + 1 < Y.length; j++) for (let i = 0; i + 1 < U.length; i++) {
      if (U[i + 1] - U[i] < 1e-4 || Y[j + 1] - Y[j] < 1e-4) continue;
      const cu = (U[i] + U[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2;
      if (hs.some((h) => cu > h[0] && cu < h[1] && cy > h[2] && cy < h[3])) continue;
      vq(k, P(U[i]), P(U[i + 1]), Y[j], Y[j + 1], n, U[i], us);
    }
  };
  const kick = (a, b, n) => vq('black', [a[0] + n[0] * 0.006, a[1] + n[2] * 0.006], [b[0] + n[0] * 0.006, b[1] + n[2] * 0.006], F, F + 0.1, n);
  // upright panel centred at x, z facing (nx, nz), width w, y0..y1, atlas uvs BL BR TR TL as seen from the front
  const pnl = (k, x, z, nx, nz, w, y0, y1, uvs) => { const rx = (nz * w) / 2, rz = (-nx * w) / 2; qn(B(k), [x - rx, y0, z - rz], [x + rx, y0, z + rz], [x + rx, y1, z + rz], [x - rx, y1, z - rz], [nx, 0, nz], uvs); };
  const discC = (Bk, x, y, z, rad, down, n = 12, col) => { for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, a = [x + Math.sin(t0) * rad, y, z + Math.cos(t0) * rad], b = [x + Math.sin(t1) * rad, y, z + Math.cos(t1) * rad]; if (col) { const c = [x, y, z]; if (dot(crs(sub(a, c), sub(b, c)), [0, down ? -1 : 1, 0]) >= 0) Bk.tri(c, a, b, [0, 0], [0, 0], [0, 0], col); else Bk.tri(c, b, a, [0, 0], [0, 0], [0, 0], col); } else tn(Bk, [x, y, z], a, b, [0, down ? -1 : 1, 0], [x, z], [a[0], a[2]], [b[0], b[2]]); } };
  const disc = (k, x, y, z, rad, down, n = 12) => discC(B(k), x, y, z, rad, down, n);
  const coneC = (Bk, x, z, ya, ra, yb, rb, n = 10, col) => { for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2; qn(Bk, [x + Math.sin(t0) * ra, ya, z + Math.cos(t0) * ra], [x + Math.sin(t1) * ra, ya, z + Math.cos(t1) * ra], [x + Math.sin(t1) * rb, yb, z + Math.cos(t1) * rb], [x + Math.sin(t0) * rb, yb, z + Math.cos(t0) * rb], [Math.sin(tm), 0.2, Math.cos(tm)], undefined, col); } };
  const cone = (k, x, z, ya, ra, yb, rb, n = 10) => coneC(B(k), x, z, ya, ra, yb, rb, n);
  const cylV = (Bk, x, z, y0, y1, rad, n = 12, col) => { coneC(Bk, x, z, y0, rad, y1, rad, n, col); discC(Bk, x, y1, z, rad, false, n, col); };
  const rot = (x, z, ry, ox, oz) => [x + ox * Math.cos(ry) + oz * Math.sin(ry), z - ox * Math.sin(ry) + oz * Math.cos(ry)];
  const FOOD = [[0.85, 0.62, 0.28], [0.62, 0.38, 0.18], [0.92, 0.82, 0.45], [0.35, 0.55, 0.22], [0.85, 0.22, 0.15], [0.95, 0.9, 0.8], [0.55, 0.32, 0.16], [0.95, 0.75, 0.2]];
  const GREENS = [[0.3, 0.58, 0.2], [0.45, 0.7, 0.25], [0.85, 0.2, 0.15], [0.95, 0.85, 0.35], [0.9, 0.5, 0.15], [0.55, 0.3, 0.45], [0.95, 0.95, 0.88], [0.2, 0.45, 0.18]];
  // a steel hotel pan at (x, z) turned ry, food base and a few glossy mounds (counter top at 0.94)
  const fpan = (x, z, ry, i, w = 0.5, d = 0.32, pal = FOOD) => {
    K.box(B('steel'), x, 0.944, z, w + 0.04, 0.016, d + 0.03, ry); const fc = pal[((i % pal.length) + pal.length) % pal.length]; K.box(Bf, x, 0.955, z, w - 0.03, 0.012, d - 0.03, ry, fc);
    for (let k = 0; k < 4; k++) { const t = 0.82 + R() * 0.32, hh = 0.012 + R() * 0.05, p = rot(x, z, ry, (R() - 0.5) * (w - 0.18), (R() - 0.5) * (d - 0.14)); K.box(Bf, p[0], 0.96 + hh / 2, p[1], 0.08 + R() * 0.12, hh, 0.07 + R() * 0.08, ry + R() * 1.4, fc.map((v) => Math.min(1, v * t))); }
  };
  const troffer = (s, d, y, alongS = false) => { const hs = alongS ? 0.63 : 0.33, hd = alongS ? 0.33 : 0.63; bx('white', s - hs, y - 0.03, d - hd, s + hs, y, d + hd); hplane('light', s - hs + 0.04, d - hd + 0.04, s + hs - 0.04, d + hd - 0.04, y - 0.032, true); };

  yield; // the build's synchronous part stays empty
  // ================================================================ floors, the storefront's inner face, corridor and partition
  for (const P of PIECES) hpoly('terrazzo', P, F);
  hplane('terrazzo', SB[0], SB[1], WX, SB[2], F); hplane('terrazzo', FS[0], ND, FS[1], FD, F); hplane('terrazzo', BS[0], CD, BS[1], BD, F);
  hplane('terrazzo', EX, OD[0], iW(OD[0])[0], OD[1], F); hpoly('terrazzo', OCTI, F);
  const sto = face.store;
  wallH('paint', [0.4, 0.4], [EX, 0.4], F, CE, [0, 0, 1], [...face.wins.map((w) => [w[0] - 0.4, w[1] - 0.4, w[2], w[3]]), [sto[0] - 0.4, sto[1] - 0.4, 0, 2.95]]);
  for (const [s0, s1, y0, y1] of face.wins) { // lattice windows: jambs and head back to the lattice (d 0.3), a white sill
    vq('white', [s0, 0.3], [s0, 0.4], y0, y1, [1, 0, 0]); vq('white', [s1, 0.3], [s1, 0.4], y0, y1, [-1, 0, 0]); hplane('white', s0, 0.3, s1, 0.4, y1, true);
    bx('white', s0 - 0.05, y0 - 0.04, 0.3, s1 + 0.05, y0, 0.47);
  }
  vq('white', [sto[0], 0.35], [sto[0], 0.4], F, 2.95, [1, 0, 0]); vq('white', [sto[1], 0.35], [sto[1], 0.4], F, 2.95, [-1, 0, 0]); hplane('white', sto[0], 0.35, sto[1], 0.4, 2.95, true);
  kick([0.4, 0.4], [face.wins[0]?.[0] ?? sto[0], 0.4], [0, 0, 1]);
  hplane('acoustic', 0.4, 0.4, PX, PD0, CC, true);
  vq('paint', [0.4, 0.4], [0.4, PD0], F, CC, [1, 0, 0]); vq('paint', [PX, 0.4], [PX, PD1], CC, CE, [1, 0, 0]);
  const PW = [[1.0, 6.6], [7.4, 13.0]], ph = PW.map(([a, b]) => [a - 0.4, b - 0.4, 0.9, 2.4]);
  wallH('paint', [0.4, PD0], [PX, PD0], F, CC, [0, 0, -1], ph); wallH('paint', [0.4, PD1], [PX, PD1], F, CE - 0.01, [0, 0, 1], ph);
  vq('paint', [PX, PD0], [PX, PD1], F, CE - 0.01, [1, 0, 0]); kick([0.4, PD0], [PX, PD0], [0, 0, -1]); kick([0.4, PD1], [PX, PD1], [0, 0, 1]);
  for (const [a, b] of PW) { // black-framed interior windows (photo i01)
    vq('black', [a, PD0], [a, PD1], 0.9, 2.4, [1, 0, 0]); vq('black', [b, PD0], [b, PD1], 0.9, 2.4, [-1, 0, 0]); hplane('black', a, PD0, b, PD1, 2.4, true); hplane('white', a, PD0 - 0.03, b, PD1 + 0.03, 0.9);
    qn(B('glass'), [a, 0.9, 3.9], [b, 0.9, 3.9], [b, 2.4, 3.9], [a, 2.4, 3.9], [0, 0, 1]);
    const n = Math.max(1, Math.round((b - a) / 1.85));
    for (let i = 1; i < n; i++) { const s = a + ((b - a) * i) / n; bx('black', s - 0.025, 0.9, 3.86, s + 0.025, 2.4, 3.94); }
    bx('black', a, 1.55, 3.87, b, 1.58, 3.93);
  }
  pnl('prints', 7.0, PD1 + 0.012, 0, 1, 3.6, 2.66, 3.22, UV.name);

  yield;
  // ================================================================ hall walls, SafeBytes recess, servery openings, court, band shell
  vq('paint', [WX, 7], [-3.6, 4], F, CE, [Math.SQRT1_2, 0, Math.SQRT1_2]); kick([WX, 7], [-3.6, 4], [Math.SQRT1_2, 0, Math.SQRT1_2]);
  vq('paint', [-3.6, 4], [0.4, 4], F, CE, [0, 0, 1]); kick([-3.6, 4], [0.4, 4], [0, 0, 1]);
  wallH('paint', [WX, 7], [WX, CD], F, CE, [1, 0, 0], [[SB[1] - 7, SB[2] - 7, 0, SOF]]); kick([WX, 7], [WX, SB[1]], [1, 0, 0]); kick([WX, SB[2]], [WX, CD], [1, 0, 0]);
  wallH('paint', [EX, 0.4], [EX, ND], F, CE, [-1, 0, 0], [[OD[0] - 0.4, OD[1] - 0.4, 0, OD[2]]]); kick([EX, 0.4], [EX, OD[0]], [-1, 0, 0]); kick([EX, OD[1]], [EX, ND], [-1, 0, 0]);
  vq('paint', [EX, OD[0]], iW(OD[0]), F, OD[2], [0, 0, 1]); vq('paint', [EX, OD[1]], iW(OD[1]), F, OD[2], [0, 0, -1]); hplane('paint', EX, OD[0], iW(OD[0])[0], OD[1], OD[2], true);
  wallH('paint', [CX, ND], [EX, ND], F, CE, [0, 0, -1], [[FS[0] - CX, FS[1] - CX, 0, SOF]]); kick([CX, ND], [FS[0], ND], [0, 0, -1]);
  vq('paint', [CX, ND], [CX, CD], F, CE, [-1, 0, 0]); kick([CX, ND], [CX, CD], [-1, 0, 0]);
  vq('paint', [WX, CD], [BS[0], CD], F, CE, [0, 0, -1]); vq('paint', [BS[1], CD], [CX, CD], F, CE, [0, 0, -1]);
  bx('paint', BS[0], 3.1, CD, BS[1], CE, 20.6); // the band's fascia (signs)
  vq('paint', [BS[0], CD], [BS[0], BD], F, WT, [1, 0, 0]); vq('paint', [BS[1], CD], [BS[1], BD], F, WT, [-1, 0, 0]);
  // SafeBytes recess (photo i02): large-format tile, soffit ceiling
  vq('tile', [SB[0], SB[1]], [SB[0], SB[2]], F, SOF, [1, 0, 0], SB[1], 0.25);
  vq('tile', [SB[0], SB[1]], [WX, SB[1]], F, SOF, [0, 0, 1], 0, 0.25); vq('tile', [SB[0], SB[2]], [WX, SB[2]], F, SOF, [0, 0, -1], 0, 0.25);
  hplane('paint', SB[0], SB[1], WX, SB[2], SOF, true);
  // grill / home style bay: tile back wall, side walls, soffit
  vq('tile', [FS[0], FD], [FS[1], FD], F, SOF, [0, 0, -1], FS[0]); vq('paint', [FS[0], ND], [FS[0], FD], F, SOF, [1, 0, 0]); vq('paint', [FS[1], ND], [FS[1], FD], F, SOF, [-1, 0, 0]);
  hplane('paint', FS[0], ND, FS[1], FD, SOF, true);

  yield;
  // ================================================================ ceilings: acoustic at 3.6, the raised coffer, troffers, pendants
  for (const P of [[[-3.6, 4], [EX, 4], [EX, 6], [-5.6, 6]], [[-5.6, 6], [1, 6], [1, 15], [WX, 15], [WX, 7]]]) hpoly('acoustic', P, CE, true);
  hplane('acoustic', WX, 15, EX, ND, CE, true); hplane('acoustic', 26, 6, EX, 15, CE, true); hplane('acoustic', PX, 0.4, EX, 4, CE, true); hplane('acoustic', WX, ND, CX, CD, CE, true);
  hplane('acoustic', 1, 6, 26, 15, CO, true);
  vq('white', [1, 6], [26, 6], CE, CO, [0, 0, 1]); vq('white', [1, 15], [26, 15], CE, CO, [0, 0, -1]); vq('white', [1, 6], [1, 15], CE, CO, [1, 0, 0]); vq('white', [26, 6], [26, 15], CE, CO, [-1, 0, 0]);
  for (const s of [5, 9, 13, 17, 21]) troffer(s, 9.95, CO, true);
  for (let s = -3.5; s < EX - 0.8; s += 3.5) { troffer(s, 15.95, CE, true); if (s > -3) troffer(s, 5.0, CE, true); }
  for (const d of [9.2, 12.6]) troffer(-3.6, d, CE);
  yield;
  for (let s = -4; s < CX - 0.8; s += 3.5) troffer(s, 18.6, CE, true);
  for (const s of [15.4, 19.0, 22.6, 26.2]) troffer(s, 2.2, CE, true);
  for (const s of [1.7, 4.3, 6.9, 9.5, 12.1]) troffer(s, 2.1, CC, true);
  for (const s of [3, 7, 11, 15, 19, 23]) for (const d of [8.0, 11.9]) { // white cylinder pendants (photo i01)
    K.beam(B('black'), [s, CO, d], [s, 3.05, d], 0.012); cylV(B('white'), s, d, 2.72, 3.05, 0.17, 14); disc('light', s, 2.7185, d, 0.15, true, 14);
  }

  yield;
  // ================================================================ columns, SafeBytes station
  for (const [s, d] of COLS) { const top = s > 1 && s < 26 ? CO : CE; sbx('paint', s - 0.25, F, d - 0.25, s + 0.25, top, d + 0.25, { surface: 'concrete' }); bx('black', s - 0.262, F, d - 0.262, s + 0.262, F + 0.1, d + 0.262); }
  bx('steel', SB[0], F, 9.0, -8.75, 2.05, 10.9); // steel reach-in fridges, handles
  for (const d of [9.47, 10.43]) { bx('black', -8.75, F + 0.02, d - 0.005, -8.745, 2.03, d + 0.005); bx('steel', -8.75, 1.0, d - 0.08, -8.71, 1.6, d - 0.05); }
  bx('steel', SB[0], F, 10.95, -8.8, 0.9, 12.3); bx('quartz', SB[0], 0.9, 10.93, -8.78, 0.94, 12.32);
  pnl('black', SB[0] + 0.006, 13.3, 1, 0, 1.84, F, 2.14); // kitchen double doors
  for (const d of [12.85, 13.75]) { pnl('steel', SB[0] + 0.01, d, 1, 0, 0.8, F + 0.02, 0.32); pnl('glass', SB[0] + 0.012, d, 1, 0, 0.3, 1.4, 1.75); bx('steel', SB[0] + 0.01, 1.0, d + (d < 13.3 ? 0.28 : -0.32), SB[0] + 0.05, 1.3, d + (d < 13.3 ? 0.32 : -0.28)); }
  bx('steel', SB[0] + 0.01, F, 13.29, SB[0] + 0.02, 2.1, 13.31);
  { // the waterfall quartz counter on white bevel tile (photo i03)
    const s0 = -7.02, s1 = -6.28, d0 = 9.0, d1 = 14.5;
    bx('white', s0 + 0.02, F, d0 + 0.06, s1 - 0.02, 0.9, d1 - 0.06); bx('quartz', s0, 0.9, d0, s1, 0.94, d1);
    bx('quartz', s0, F, d0, s1, 0.9, d0 + 0.06); bx('quartz', s0, F, d1 - 0.06, s1, 0.9, d1);
    vq('tile', [s1 - 0.01, d0 + 0.06], [s1 - 0.01, d1 - 0.06], F + 0.1, 0.9, [1, 0, 0], d0); vq('black', [s1 - 0.012, d0 + 0.06], [s1 - 0.012, d1 - 0.06], F, F + 0.1, [1, 0, 0]);
    let i = 3; for (let d = d0 + 0.45; d < d1 - 0.3; d += 0.6) fpan(-6.66, d, PI / 2, i++);
    qn(B('glass'), [s1 + 0.02, 1.12, d0 + 0.1], [s1 + 0.02, 1.12, d1 - 0.1], [-6.6, 1.45, d1 - 0.1], [-6.6, 1.45, d0 + 0.1], [0.7, 0.7, 0]);
    hplane('glass', -6.95, d0 + 0.1, -6.6, d1 - 0.1, 1.45); bx('steel', -6.63, 1.45, d0 + 0.1, -6.59, 1.48, d1 - 0.1);
    for (let d = d0 + 0.12; d <= d1 - 0.11; d += (d1 - d0 - 0.24) / 4) K.beam(B('steel'), [-6.61, 0.94, d], [-6.61, 1.47, d], 0.025);
    solid(s0, d0, s1, d1, F, 1.0, { surface: 'stone' });
  }
  bx('white', WX, SOF, 8.3, -6.0, CE - 0.005, 15.2); // the white soffit over the station, its sign and downlights
  pnl('prints', -5.988, 11.75, 1, 0, 3.6, 2.93, 3.38, UV.safe);
  for (let d = 9.0; d < 14.6; d += 1.1) disc('light', -6.3, SOF - 0.002, d, 0.07, true, 10);
  K.beam(B('steel'), [-5.95, F, 15.05], [-5.95, 1.62, 15.05], 0.03); disc('steel', -5.95, F + 0.012, 15.05, 0.18, false, 10); // allergen sign on a stand
  pnl('prints', -5.93, 15.05, 1, 0, 0.42, 1.08, 1.6, UV.allergen); pnl('white', -5.97, 15.05, -1, 0, 0.42, 1.08, 1.6);
  solid(-6.1, 14.9, -5.8, 15.2, F, 1.6, { surface: 'metal', noNav: true });

  yield;
  // ================================================================ grill and home style (behind the hall's north wall)
  for (const [a, b] of [[FS[0], 19.7], [21.5, FS[1]]]) { bx('steel', a, F, 18.0, b, 0.88, FD); bx('quartz', a, 0.88, 17.98, b, 0.92, FD); }
  bx('steel', 14.4, 2.12, 17.9, 20.0, 2.6, FD); bx('steel', 14.8, 0.92, 18.05, 16.6, 0.97, 18.55); // hood, griddle
  for (const s of [20.2, 21.0]) pnl('steel', s, FD - 0.012, 0, -1, 0.78, F, 2.1); // kitchen doors
  bx('black', 19.74, F, FD - 0.06, 19.8, 2.16, FD); bx('black', 21.4, F, FD - 0.06, 21.46, 2.16, FD); bx('black', 19.74, 2.1, FD - 0.06, 21.46, 2.16, FD);
  for (const s of [20.2, 21.0]) pnl('black', s, FD - 0.016, 0, -1, 0.26, 1.35, 1.75);
  for (const [s, m] of [[17.0, 0], [24.3, 1]]) { bx('black', s - 0.57, 1.72, FD - 0.012, s + 0.57, 2.58, FD); pnl('screens', s, FD - 0.014, 0, -1, 1.07, 1.75, 2.55, UV.menu[m]); }
  for (const [x0, x1, home] of [[14.4, 20.2, false], [21.0, 26.9, true]]) {
    bx('white', x0, F + 0.1, ND, x1, 0.9, 17.55); vq('tile', [x0, ND - 0.004], [x1, ND - 0.004], F + 0.1, 0.9, [0, 0, -1], x0); vq('black', [x0, ND - 0.006], [x1, ND - 0.006], F, F + 0.1, [0, 0, -1]);
    bx('quartz', x0 - 0.02, 0.9, ND - 0.03, x1 + 0.02, 0.94, 17.58);
    let i = home ? 9 : 1; for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.6) fpan(x, 17.25, 0, i++);
    qn(B('glass'), [x0, 1.15, ND + 0.02], [x1, 1.15, ND + 0.02], [x1, 1.5, ND + 0.3], [x0, 1.5, ND + 0.3], [0, 0.7, -0.7]);
    hplane('glass', x0, ND + 0.3, x1, ND + 0.62, 1.5);
    for (let x = x0 + 0.05; x <= x1 - 0.04; x += (x1 - x0 - 0.1) / 4) K.beam(B('steel'), [x, 0.94, ND + 0.32], [x, 1.52, ND + 0.32], 0.025);
    for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.2) disc('light', x, SOF - 0.002, 17.6, 0.08, true, 10);
  }
  pnl('prints', 17.3, ND - 0.012, 0, -1, 1.6, 3.0, 3.4, UV.grill); pnl('prints', 23.95, ND - 0.012, 0, -1, 1.6, 3.0, 3.4, UV.home);

  yield;
  // ================================================================ pizza, deli, salads round the court, under the clerestory well
  vq('tile', [BS[0], BD], [BS[1], BD], F, 2.6, [0, 0, -1], BS[0]); vq('paint', [BS[0], BD], [BS[1], BD], 2.6, WT, [0, 0, -1]);
  vq('paint', [BS[0], 20.6], [BS[1], 20.6], CE, WT, [0, 0, 1]); hplane('paint', BS[0], 20.6, BS[1], BD, WT, true);
  for (const [d, n] of [[BD - 0.01, -1], [20.61, 1]]) { // the clerestory's ribbon glass, seen from below
    vq('day', [BS[0] + 0.3, d], [BS[1] - 0.3, d], 5.75, 6.6, [0, 0, n]);
    const m = Math.round((BS[1] - BS[0] - 0.6) / 1.6);
    for (let k = 0; k <= m; k++) { const s = BS[0] + 0.3 + ((BS[1] - BS[0] - 0.6) * k) / m; bx('black', s - 0.05, 5.75, Math.min(d, d + n * 0.04), s + 0.05, 6.6, Math.max(d, d + n * 0.04)); }
  }
  for (const [a, b] of [[BS[0], -3.1], [-0.9, BS[1]]]) { bx('steel', a, F, 24.9, b, 0.88, BD); bx('quartz', a, 0.88, 24.88, b, 0.92, BD); }
  bx('black', -3.1, F, 24.3, -0.9, 1.95, BD); bx('steel', -3.1, 1.95, 24.3, -0.9, 2.05, BD); // pizza oven, its mouth
  qn(B('light'), [-2.5, 0.85, 24.29], [-1.5, 0.85, 24.29], [-1.5, 1.2, 24.29], [-2.5, 1.2, 24.29], [0, 0, -1]); bx('steel', -2.6, 1.2, 24.27, -1.4, 1.26, 24.3);
  for (const [s, m] of [[-2.0, 2], [3.0, 3]]) { bx('black', s - 0.57, 2.72, BD - 0.012, s + 0.57, 3.58, BD); pnl('screens', s, BD - 0.014, 0, -1, 1.07, 2.75, 3.55, UV.menu[m]); }
  const STN = [[-5.3, -0.4, 'pizza'], [0.4, 5.6, 'deli'], [6.4, 12.7, 'salads']];
  for (const [x0, x1, k] of STN) {
    bx('white', x0, F + 0.1, CD, x1, 0.9, 20.95); vq('tile', [x0, CD - 0.004], [x1, CD - 0.004], F + 0.1, 0.9, [0, 0, -1], x0); vq('black', [x0, CD - 0.006], [x1, CD - 0.006], F, F + 0.1, [0, 0, -1]);
    bx('quartz', x0 - 0.02, 0.9, CD - 0.03, x1 + 0.02, 0.94, 20.98);
    let i = 0;
    for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.6, i++) {
      if (k === 'pizza') { // round pies on steel trays
        bx('steel', x - 0.25, 0.94, 20.4, x + 0.25, 0.952, 20.9);
        cylV(Bf, x, 20.65, 0.952, 0.968, 0.22, 12, [0.78, 0.5, 0.22]); discC(Bf, x, 0.97, 20.65, 0.19, false, 12, i % 2 ? [0.95, 0.8, 0.35] : [0.86, 0.55, 0.25]);
        if (i % 2 === 0) for (let q = 0; q < 6; q++) { const a = q * 1.05 + R(); discC(Bf, x + Math.sin(a) * 0.11, 0.972, 20.65 + Math.cos(a) * 0.11, 0.03, false, 6, [0.6, 0.12, 0.08]); }
      } else fpan(x, 20.65, 0, i + (k === 'deli' ? 4 : 0), 0.5, 0.32, k === 'salads' ? GREENS : FOOD);
    }
    qn(B('glass'), [x0, 1.15, CD + 0.02], [x1, 1.15, CD + 0.02], [x1, 1.5, CD + 0.3], [x0, 1.5, CD + 0.3], [0, 0.7, -0.7]);
    hplane('glass', x0, CD + 0.3, x1, CD + 0.62, 1.5);
    for (let x = x0 + 0.05; x <= x1 - 0.04; x += (x1 - x0 - 0.1) / 3) K.beam(B('steel'), [x, 0.94, CD + 0.32], [x, 1.52, CD + 0.32], 0.025);
    pnl('prints', (x0 + x1) / 2, CD - 0.012, 0, -1, 1.6, 3.15, 3.55, UV[k]);
    yield;
  }
  bx('steel', BS[0] + 0.3, 3.04, 20.62, BS[1] - 0.3, 3.09, 20.7); // pendant rail under the fascia
  for (let s = BS[0] + 0.7; s < BS[1] - 0.4; s += 1.3) { K.beam(B('black'), [s, 3.04, 20.66], [s, 2.42, 20.66], 0.01); cone('white', s, 20.66, 2.22, 0.12, 2.42, 0.04, 10); disc('light', s, 2.222, 20.66, 0.11, true, 10); }

  yield;
  // ================================================================ the dining octagon: windows, ceiling, light shaft, chandelier
  const ow = o.octWins || [];
  for (let i = 0; i < OCTI.length; i++) {
    const a = OCTI[i], b = OCTI[(i + 1) % OCTI.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const oa = OCT[i], ob = OCT[(i + 1) % OCT.length], ol = Math.hypot(ob[0] - oa[0], ob[1] - oa[1]), on = [-(ob[1] - oa[1]) / ol, (ob[0] - oa[0]) / ol];
    const onEdge = (p) => Math.abs((p[0] - oa[0]) * on[0] + (p[1] - oa[1]) * on[1]) < 0.15;
    const proj = (p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
    const holes = ow.map((w) => [toL([w[0], w[1]]), toL([w[2], w[3]]), w[4], w[5]]).filter(([p, q]) => onEdge(p) && onEdge(q)).map(([p, q, y0, y1]) => [Math.min(proj(p), proj(q)), Math.max(proj(p), proj(q)), y0, y1]);
    if (i === WE) holes.push([proj(iW(OD[0])), proj(iW(OD[1]))].sort((p, q) => p - q).concat([0, OD[2]]));
    const n = [ON[i][0], 0, ON[i][1]];
    wallH('paint', a, b, F, OCE, n, holes);
    const c = [OC[0], OC[1]], la = LRS[i], lb = LRS[(i + 1) % LRS.length];
    qn(B('paint'), [a[0], OCE, a[1]], [b[0], OCE, b[1]], [lb[0], OCE, lb[1]], [la[0], OCE, la[1]], [0, -1, 0], [a, b, lb, la]);
    const mn = [(la[0] + lb[0]) / 2, (la[1] + lb[1]) / 2], ml = Math.hypot(c[0] - mn[0], c[1] - mn[1]), sn = [(c[0] - mn[0]) / ml, 0, (c[1] - mn[1]) / ml];
    vq('paint', la, lb, OCE, 7.55, sn); vq('white', la, lb, 7.55, 7.6, sn); vq('day', la, lb, 7.6, 8.4, sn); vq('white', la, lb, 8.4, 8.55, sn);
    bx('black', la[0] - 0.04, 7.6, la[1] - 0.04, la[0] + 0.04, 8.4, la[1] + 0.04);
  }
  hpoly('paint', LRS, 8.55, true);
  { // chandelier: a rod from the lantern cap, a ring of eight shaded lamps
    const [x, z] = OC, hub = [x, 3.62, z], P = [];
    K.beam(B('black'), [x, 8.55, z], hub, 0.03); cylV(B('black'), x, z, 3.55, 3.68, 0.1, 10);
    for (let k = 0; k < 8; k++) { const t = (k / 8) * 2 * PI; P.push([x + Math.sin(t) * 1.1, z + Math.cos(t) * 1.1]); }
    P.forEach(([px, pz], k) => {
      K.beam(B('black'), hub, [px, 3.52, pz], 0.02); const q = P[(k + 1) % 8]; K.beam(B('black'), [px, 3.52, pz], [q[0], 3.52, q[1]], 0.02);
      cone('white', px, pz, 3.3, 0.16, 3.5, 0.05, 10); disc('light', px, 3.298, pz, 0.14, true, 10);
    });
  }
  pnl('screens', EX - 0.012, (OD[0] + OD[1]) / 2, -1, 0, 0.3, 3.02, 3.16, UV.exit); bx('white', EX - 0.04, 2.99, (OD[0] + OD[1]) / 2 - 0.17, EX, 3.19, (OD[0] + OD[1]) / 2 + 0.17);

  yield;
  // ================================================================ seating
  const UPH = [0xa4c639, 0x1f8a8a, 0x8fbf2f, 0x23757a].map(lin); // lime and teal chairs (photo i01)
  const leg = (q, ry) => { // a 22 mm square steel chair leg, sides only (8 tris: ~1000 legs)
    const c = Math.cos(ry) * 0.011, sn = Math.sin(ry) * 0.011, C = [[-c - sn, sn - c], [c - sn, -sn - c], [c + sn, -sn + c], [-c + sn, sn + c]].map(([dx, dz]) => [q[0] + dx, q[1] + dz]);
    for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4], n = [(a[0] + b[0]) / 2 - q[0], 0, (a[1] + b[1]) / 2 - q[1]]; qn(B('steel'), [a[0], F, a[1]], [b[0], F, b[1]], [b[0], 0.45, b[1]], [a[0], 0.45, a[1]], n); }
  };
  const chair = (x, z, ry, col) => {
    const P = (ox, oz) => rot(x, z, ry, ox, oz);
    let q = P(0, 0); K.box(Bu, q[0], 0.47, q[1], 0.44, 0.04, 0.42, ry, col);
    q = P(0, 0.19); K.box(Bu, q[0], 0.72, q[1], 0.42, 0.4, 0.035, ry, col);
    for (const [ox, oz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.18], [0.18, 0.18]]) leg(P(ox, oz), ry); // seat 0.45
  };
  const seat = (x, z, ry) => { const out = RJ() < 0.25, d = out ? 0.12 + RJ() * 0.15 : RJ() * 0.06, t = ry + (RJ() - 0.5) * (out ? 0.8 : 0.3); chair(x - Math.sin(ry) * d, z - Math.cos(ry) * d, t, UPH[(R() * UPH.length) | 0]); };
  const table4 = (s, d) => { // blue-grey 4-top (1.2 x 0.8), four steel legs, two chairs a side
    bx('table', s - 0.6, 0.73, d - 0.4, s + 0.6, 0.76, d + 0.4);
    for (const [ox, oz] of [[-0.54, -0.34], [0.54, -0.34], [-0.54, 0.34], [0.54, 0.34]]) bx('steel', s + ox - 0.018, F, d + oz - 0.018, s + ox + 0.018, 0.73, d + oz + 0.018);
    solid(s - 0.61, d - 0.41, s + 0.61, d + 0.41, F, 0.76, { surface: 'wood' });
    for (const ox of [-0.3, 0.3]) { seat(s + ox, d - 0.65, PI); seat(s + ox, d + 0.65, 0); }
  };
  let nt = 0;
  for (const d of [5.6, 8.1, 11.9, 14.4]) {
    for (let s = -3.6; s <= 25.2; s += 2.05) {
      if (d < 9 && doors.some((c) => Math.abs(s - c) < 1.6)) continue;
      if (d === 5.6 && (s < -2.4 || s > 24.6)) continue;
      if (d > 9 && (COLS.some(([c]) => Math.abs(s - c) < 0.9) || Math.abs(s - 9.7) < 1.2)) continue;
      table4(s + (RJ() - 0.5) * 0.16, d + (RJ() - 0.5) * 0.12);
      if (++nt % 5 === 0) yield;
    }
    yield;
  }
  const round = (s, d) => { // octagon: round tables, five chairs
    cylV(B('table'), s, d, 0.73, 0.76, 0.6, 16); K.beam(B('steel'), [s, F, d], [s, 0.73, d], 0.07); disc('steel', s, F + 0.01, d, 0.28, false, 10);
    solid(s - 0.6, d - 0.6, s + 0.6, d + 0.6, F, 0.76, { surface: 'wood' });
    const a0 = R() * 2 * PI; for (let k = 0; k < 5; k++) { const a = a0 + (k / 5) * 2 * PI; seat(s + Math.sin(a) * 0.82, d + Math.cos(a) * 0.82, a); }
  };
  for (const [s, d] of [[39.9, 6.3], [32.6, 7.2], [32.6, -2.0], [39.9, -1.4], [36.3, 2.4]]) { round(s, d); yield; }

  yield;
  // ================================================================ beverage counter, swipe podium, the open door leaves, EXIT signs
  { const s0 = 27.4, d0 = 8.5, d1 = 12.5;
    bx('white', s0, F, d0, EX, 0.9, d1); bx('quartz', s0 - 0.02, 0.9, d0 - 0.02, EX, 0.94, d1 + 0.02); vq('black', [s0 - 0.004, d0], [s0 - 0.004, d1], F, F + 0.1, [-1, 0, 0]);
    for (const d of [9.2, 10.5, 11.8]) { bx('steel', s0 + 0.08, 0.94, d - 0.38, EX - 0.02, 1.6, d + 0.38); pnl('prints', s0 + 0.075, d, -1, 0, 0.76, 0.98, 1.58, UV.fount); bx('black', s0 - 0.02, 0.94, d - 0.3, s0 + 0.2, 0.96, d + 0.3); }
    for (const d of [9.85, 11.15]) for (const dd of [-0.1, 0.1]) cylV(B('white'), s0 + 0.2, d + dd, 0.94, 1.2, 0.045, 8);
    pnl('prints', EX - 0.012, 10.5, -1, 0, 1.6, 2.1, 2.5, UV.bev);
    solid(s0 - 0.02, d0, EX, d1, F, 1.6, { surface: 'metal' });
  }
  sbx('black', 19.85, F, 2.4, 20.35, 1.05, 2.8, { surface: 'metal' }); bx('quartz', 19.83, 1.05, 2.38, 20.37, 1.08, 2.82);
  pnl('screens', 20.1, 2.388, 0, -1, 0.36, 0.8, 1.02, UV.swipe);
  const leaf = (hs, dir) => { // a glass door leaf swung open 90 degrees, standing along d from its hinge at (hs, 0.4)
    const d0 = 0.42, d1 = 1.3, w = 0.025, h = 2.3;
    bx('black', hs - w, F, d0, hs + w, h, d0 + 0.07); bx('black', hs - w, F, d1 - 0.07, hs + w, h, d1); bx('black', hs - w, F, d0, hs + w, F + 0.2, d1); bx('black', hs - w, h - 0.1, d0, hs + w, h, d1);
    qn(B('glass'), [hs, F + 0.2, d0 + 0.07], [hs, F + 0.2, d1 - 0.07], [hs, h - 0.1, d1 - 0.07], [hs, h - 0.1, d0 + 0.07], [1, 0, 0]);
    for (const sg of [-1, 1]) K.beam(B('steel'), [hs + sg * 0.07, 0.75, d1 - 0.14], [hs + sg * 0.07, 1.6, d1 - 0.14], 0.03);
    solid(hs - 0.03, d0, hs + 0.03, d1, F, h, { surface: 'metal', noNav: true });
    void dir;
  };
  for (const c of doors) {
    for (const sg of [-1, 1]) leaf(c + sg * 0.92, sg);
    bx('white', c - 0.17, 3.05, 0.4, c + 0.17, 3.27, 0.44); pnl('screens', c, 0.442, 0, 1, 0.3, 3.08, 3.22, UV.exit);
    bx('black', c - 0.9, F, 0.45, c + 0.9, F + 0.012, 2.2); // walk-off mats
  }

  yield;
  // ================================================================ 8 lights (hifi/lights.js pool), fake pools on the floor
  for (const [s, d] of [[-2, 11], [7, 9], [15, 11.5], [23, 9]]) K.light(s, 3.1, d, { intensity: 18, distance: 16, color: 0xfbf7ee });
  K.light(7, 2.6, 2.2, { intensity: 10, distance: 10, color: 0xfbf7ee });
  K.light(4, 2.9, 18.8, { intensity: 14, distance: 12, color: 0xffeedc });
  K.light(20.6, 2.4, 17.6, { intensity: 12, distance: 10, color: 0xffe6c8 });
  K.light(OC[0], 3.4, OC[1], { intensity: 16, distance: 14, color: 0xfff1dc });
  for (const [s, d, r] of [[-2, 11, 4.5], [7, 9, 4.5], [15, 11.5, 4.5], [23, 9, 4.5], [7, 2.2, 3], [4, 18.8, 3.5], [20.6, 17.4, 3], [OC[0], OC[1], 4.5], [-7.5, 11.75, 2.2]]) K.lightPool(s, d, r, { y: F + 0.006, intensity: 0.2 });
}

/**
 * Shell colliders (world y) replacing hillenbrand.js's 415 prism and the cut-away part of 413 (see cut413): the storefront wall
 * split at the open doors (lintels over them), the corridor partition, the octagon's wall ring split at the hall doorway, the
 * roofs over the hall and the octagon (elevated: the far proxy stays closed via proxyFrom), and the floors.
 */
function shell(BY, face) {
  const S = (poly, y0, y1, o = {}) => ({ poly: poly.map(([x, z]) => toW(x, z)), baseY: BY + y0, topY: BY + y1, surface: 'concrete', ...o });
  const R4 = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const up = { noNav: true, proxyFrom: BY }, br = { surface: 'brick' };
  const doors = [...face.doors].sort((a, b) => a - b), solids = [];
  let a = 0.4;
  for (const c of doors) { solids.push(S(R4(a, -0.05, c - 0.95, 0.4), -2, LOW, br), S(R4(c - 0.95, -0.05, c + 0.95, 0.4), 2.35, LOW, { ...up, ...br })); a = c + 0.95; }
  solids.push(S(R4(a, -0.05, EX, 0.4), -2, LOW, br));
  solids.push(S(R4(0.4, PD0, PX, PD1), -0.3, CE));
  const n = OCT.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (i !== WE) { solids.push(S([OCT[i], OCT[j], OCTI[j], OCTI[i]], -2, LOW, br)); continue; }
    solids.push(S([OCT[i], oW(OD[0]), iW(OD[0]), OCTI[i]], -2, LOW, br), S([oW(OD[1]), OCT[j], OCTI[j], iW(OD[1])], -2, LOW, br));
    solids.push(S([[EX, OD[0]], [EX, OD[1]], iW(OD[1]), iW(OD[0])], OD[2], LOW, { ...up, ...br }));
  }
  solids.push(S(OCT, OCE + 0.05, 9.5, up));
  solids.push(S(ZN.map(([s, d]) => [s, d === 0 ? -0.05 : d]), CO + 0.1, MANS, up));
  solids.push(S(ZN, -0.3, F, { noNav: true }), S(OCTI, -0.3, F, { noNav: true }), S(R4(EX - 0.05, OD[0], iW(OD[0])[0] + 0.05, OD[1]), -0.3, F, { noNav: true }));
  return solids;
}

/**
 * 413 (the base block) without the dining court: the ring's dining-face edge A -> B is replaced by the court's outline (the
 * public zone's boundary, back to the octagon's west edge), so the block stays solid everywhere else. World ring in, world out.
 */
export function cut413(ring) {
  const iA = ring.findIndex((p) => Math.hypot(p[0] - A[0], p[1] - A[1]) < 0.05);
  const iB = (iA + 1) % ring.length;
  if (iA < 0 || Math.hypot(ring[iB][0] - AB[0], ring[iB][1] - AB[1]) > 0.05) return ring;
  const path = [[0.4, 0], [0.4, 4], [-3.6, 4], [WX, 7], [WX, CD], [CX, CD], [CX, ND], [EX + 0.02, ND]].map(([s, d]) => toW(s, d));
  return [...ring.slice(0, iA + 1), ...path, ...ring.slice(iA + 2)];
}

/**
 * The 414 roof (the clerestory band's membrane at MANS - 0.1) less the light well over the servery: world ring in, the parts
 * either side of the well out (s <= BS[0], s >= BS[1]); render only (the band stays solid, the counters front it).
 */
export function cutWell(ring) {
  const clip = (P, k, sg) => { // keep sg * (s - k) >= 0
    const out = [];
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length], fp = sg * (p[0] - k), fq = sg * (q[0] - k);
      if (fp >= 0) out.push(p);
      if (fp * fq < 0) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  };
  const L = ring.map(toL);
  return [clip(L, BS[0], -1), clip(L, BS[1], 1)].filter((P) => P.length > 2 && Math.abs(sarea(P)) > 0.05).map((P) => P.map(([s, d]) => toW(s, d)));
}

// world-aligned camera boxes over a local convex polygon: x slabs (w m), each z range the polygon's span common to the slab
function slabs(P, y0, y1, BY, w = 2) {
  const W = P.map(([x, z]) => toW(x, z)), xs = W.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), n = Math.max(1, Math.ceil((x1 - x0) / w)), out = [];
  const span = (x) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < W.length; i++) { const a = W[i], b = W[(i + 1) % W.length]; if (a[0] === b[0] || (a[0] - x) * (b[0] - x) > 0) continue; const z = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); lo = Math.min(lo, z); hi = Math.max(hi, z); } return [lo, hi]; };
  for (let k = 0; k < n; k++) {
    const a = x0 + ((x1 - x0) * k) / n, b = x0 + ((x1 - x0) * (k + 1)) / n;
    let lo = -Infinity, hi = Infinity;
    for (let j = 0; j <= 4; j++) { const x = Math.min(x1 - 1e-3, Math.max(x0 + 1e-3, a + ((b - a) * j) / 4)), [l, h] = span(x); lo = Math.max(lo, l); hi = Math.min(hi, h); }
    if (hi - lo > 0.3) out.push({ min: [a, BY + y0, lo], max: [b, BY + y1, hi] });
  }
  return out;
}

// ---------------------------------------------------------------- module hook (hillenbrand.js)
/**
 * The dining court: colliders (world), interiorBoxes, hazeBoxes, navOpen and light descriptors now (dry kit at the module's
 * baseY BY; light descriptors in module-local y since the loader parents them to the module group at BY), meshes and materials
 * in interior.build() (sliced, a single build per page), with the canvases and materials made ahead in interior.warm.
 * opts.face: { wins: [[s0, s1, y0, y1]], store: [s0, s1], doors: [s] } along the dining face; opts.octWins: the octagon's
 * window openings [ax, az, bx, bz, y0, y1] (world, on its outer face).
 */
export function hillenbrandInterior(BY, opts = {}) {
  const o = { face: opts.face || DEF_FACE, octWins: opts.octWins || [] };
  const D = createInterior({ dry: true, baseY: BY, origin: A, yaw: TH, name: 'hillenbrand-interior' });
  runPlan(plan(D, o));
  const { solids, boxes, lights } = D.finish();
  for (const l of lights) l.position.y -= BY;
  const doors = o.face.doors;
  const navOpen = [...doors.map((c) => { const p = toW(c, -2.5), q = toW(c, 3); return [p[0], p[1], q[0], q[1], 1.6]; }), (() => { const p = toW(27, 4.1), q = toW(29.6, 4.1); return [p[0], p[1], q[0], q[1], 3]; })()];
  const interiorBoxes = [...PIECES.flatMap((P) => slabs(P, -0.2, CE + 0.35, BY)), ...slabs(OCTI, -0.2, OCE + 0.05, BY)];
  const hz = (s0, d0, s1, d1, h) => { const c = toW((s0 + s1) / 2, (d0 + d1) / 2); return { c: [c[0], BY + h / 2, c[1]], h: [(s1 - s0) / 2, h / 2, (d1 - d0) / 2], yaw: TH }; };
  const oxs = OCTI.map((p) => p[0]), ozs = OCTI.map((p) => p[1]);
  const hazeBoxes = [hz(WX, 0.4, EX, ND, 3.7), hz(WX, ND, CX, CD, 3.7), hz(Math.min(...oxs), Math.min(...ozs), Math.max(...oxs), Math.max(...ozs), 4.3)];
  let warmM = null, building = null, pump = null;
  return {
    update: () => { if (pump) pump(); },
    solids: [...solids, ...shell(BY, o.face)], boxes, interiorBoxes, hazeBoxes, lights, navOpen, interiorFog: 0.12,
    interior: {
      // the storefront glass is clear: the hall shows from the plaza (contents hidden past 40 m)
      anchor: toW(14, 10), radius: 120, show: 40, see: 120,
      entrances: doors.map((c) => { const p = toW(c, 0); return [p[0], p[1], BY + 1.5]; }),
      warm: [...Object.keys(TEXF).map((k) => () => tx(k)), () => { warmM ??= materials(); }],
      // one build only (re-entry mid-build or a retry gets the same promise); the plan runs ~3 ms a frame
      build: () => (building ??= (async () => {
        const M = warmM ?? materials(), K = createInterior({ materials: M, meshOnly: true, origin: A, yaw: TH, name: 'hillenbrand-interior' });
        warmM = null; pump = todPump(M); pump(); await runPlan(plan(K, o), 2);
        const { tris } = K.finish();
        K.group.userData.tris = tris;
        K.group.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; }); // interior: no sun-shadow streaks
        return { group: K.group };
      })()),
    },
  };
}
