// Windsor Dining Court interior (alt/dorms-north, interiors phase): the 2005 dining court's ground floor between Vawter and
//   Warren, entered from the east courtyard through the open oak doors of the limestone frontispiece.
//   - Entrance lobby (the court's front of house at the courtyard door): a short vestibule in the frontispiece, a cream terrazzo
//     floor with a dark medallion, two card-swipe podiums, the court's name board over the door and an amber bowl chandelier.
//   - Nave (the pitched dining hall, x -595.7..-566.5): plaster walls to an oak crown, a pitched ceiling of diagonal oak lattice
//     coffers (2007 award photo) rising to a flat well, oak ribs, the middle bay glazed (the 7.4 m skylight), clerestories in both
//     side walls, brick-pier arcades into the two aisles, a spine of teal-stripe banquettes with an oak cap and a dark rail,
//     green laminate tables, honey chairs with purple seats, green-grey patterned carpet, brass bowl chandeliers.
//   - Aisles (the flat-roofed wings along Vawter and Warren): booths on the inner diagonal walls, loose 4-tops, brick and plaster
//     window walls under a flat ceiling with an oak crown.
//   - Servery (west, open to the nave below a bulkhead): cherry counters with granite tops and sneeze glass under an oak-faced
//     soffit with station signs and white cone pendants (2005 servery photo), the copper soup kettles on a granite island, a
//     maple butcher-block table on turned legs, a back counter with harlequin tile and an oak plant shelf, cereal dispensers,
//     coolers and a dessert case.
//   World x/z, module-local y (exterior grade 0, floor 0.1; windsor.js is sprawl-lifted, the loader adds the lift). Colliders
//   eager (dry kit), meshes lazy (meshOnly kit).
// The exterior's flat roof membrane is at 2.52, so every flat ceiling here is at 2.45 (below it); windsor.js cuts the membrane
//   out over the nave. Exterior windows on the walls of these rooms arrive as `wins` ({ f, c, y0, w, h } on windsor.js faces) and
//   are cut through the interior walls generically (reveal back to the exterior pane, day-lit pane, oak sill, mullion).
// References: reference/alt/windsor/interior/ (Purdue news photos 2005 servery, 2007 award). Canvas textures + the exterior
//   brick photo (bricks085, already in the build).
import { CanvasTexture, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior } from './interior-kit.js';
import { tex as fileTex } from './common.js';
import { currentTod } from '../../env/sky.js';

const F = 0.1, CA = 2.45, WT = 4.7, CT = 7.25, KP = 0.957; // floor, flat ceilings, nave wall top, nave well, roof pitch
const NX0 = -595.7, NX1 = -566.5, NZ0 = 50.05, NZ1 = 60.75, ZM = 55.4; // nave inner faces
const HZ0 = 49.76, HZ1 = 61.05; // hall outer faces (exterior), the arcade lines
const WZ0 = NZ0 + (CT - WT) / KP, WZ1 = NZ1 - (CT - WT) / KP; // flat well
const SKX = [-588, -580]; // skylight bay
const DZ0 = 54.6, DZ1 = 56.2, VX = -565.76; // courtyard door (z), vestibule's outer plane (back of the frontispiece reveal)
const SX0 = -605.4, SX1 = NX0, SZ0 = 44.8, SZ1 = 66.0; // servery
const AN = [-589.51, -566.84], AS = [-589.66, -566.74]; // arcade spans (x), north / south
const PIERS = [-584.6, -578.2, -571.8];
const NA = [[-589.51, 49.76], [-572.44, 33.75], [-567.27, 38.885], [-567.27, 44.36], [-566.84, 44.36], [-566.84, 49.76]];
const SA = [[-589.66, 61.05], [-566.74, 61.05], [-566.74, 66.43], [-567.12, 66.43], [-567.12, 71.93], [-572.22, 77.1]];
const NAC = [-574, 46], SAC = [-574, 64.8]; // fan centres (both rings are star-shaped about these)
const CLER = [-593.3, -590.7, -586, -584, -582, -578.3, -575.7, -573.1, -570.5, -567.9]; // clerestory centres (windsor.js hall wallFn)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const slice = (P, z) => { const xs = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] - z) * (b[1] - z) < 0 || (a[1] === z && b[1] !== z)) xs.push(a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])); } return xs.length >= 2 ? [Math.min(...xs), Math.max(...xs)] : null; };

// ---------------------------------------------------------------- canvas textures (built lazily, in build())
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const wrap9 = (fn) => { for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) fn(ox, oy); };
function terrazzoTex() { // 1.5 m of terrazzo: light matrix (tinted per material), marble chips, grit (seamless)
  const r = rng(17), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#e4ded4'; g.fillRect(0, 0, 512, 512);
  const pal = ['#8a8178', '#5e5750', '#b8a890', '#f4efe6', '#9a7a5a', '#3a3632', '#c9b79a', '#7a6a5c'];
  for (let i = 0; i < 2400; i++) { const x = r() * 512, y = r() * 512, s = 1.5 + r() * (r() < 0.12 ? 8 : 3.5), col = pal[(r() * pal.length) | 0]; wrap9((ox, oy) => { if (x + ox < -12 || x + ox > 524 || y + oy < -12 || y + oy > 524) return; g.fillStyle = col; g.beginPath(); g.arc(x + ox, y + oy, s, 0, 7); g.fill(); }); }
  return tex(c, 1 / 1.5, 1 / 1.5);
}
function carpetTex() { // 2 m of the hall carpet (award photo): green-grey field, small sage / gold / plum leaf sprigs on a diagonal grid
  const r = rng(29), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#6c7462'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,48,36,.2)' : 'rgba(160,170,140,.16)'; g.fillRect(r() * 512, r() * 512, 2, 2); }
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const x = i * 64 + (j % 2) * 32, y = j * 64; wrap9((ox, oy) => {
      if (x + ox < -40 || x + ox > 552 || y + oy < -40 || y + oy > 552) return;
      for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 + i; g.fillStyle = ['#9aa07a', '#b89a52', '#6a3a4a', '#4a5a44', '#a8a888'][k]; g.beginPath(); g.ellipse(x + ox + Math.cos(a) * 9, y + oy + Math.sin(a) * 9, 7, 3, a, 0, 7); g.fill(); }
    });
  }
  return tex(c, 1 / 2, 1 / 2);
}
function cofferTex() { // 2 m of the pitched ceiling (award photo): tan veneer panels, a diagonal lattice of oak strips every 1 m
  const r = rng(31), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#cdb28a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(150,110,70,.12)' : 'rgba(240,220,180,.12)'; g.lineWidth = 1 + r() * 2; const y = r() * 512; g.beginPath(); g.moveTo(0, y); g.lineTo(512, y + (r() - 0.5) * 20); g.stroke(); }
  g.strokeStyle = '#7a4e28'; g.lineWidth = 16;
  for (let k = -2; k <= 4; k++) { g.beginPath(); g.moveTo(k * 256 - 512, 0); g.lineTo(k * 256, 512); g.stroke(); g.beginPath(); g.moveTo(k * 256 + 512, 0); g.lineTo(k * 256, 512); g.stroke(); }
  g.strokeStyle = 'rgba(255,230,190,.35)'; g.lineWidth = 2;
  for (let k = -2; k <= 4; k++) { g.beginPath(); g.moveTo(k * 256 - 512 + 7, 0); g.lineTo(k * 256 + 7, 512); g.stroke(); g.beginPath(); g.moveTo(k * 256 + 512 - 7, 0); g.lineTo(k * 256 - 7, 512); g.stroke(); }
  return tex(c, 1 / 2, 1 / 2);
}
function woodTex() { // 1 m of grain along v (tinted per material)
  const r = rng(41), c = cv(256, 512), g = c.getContext('2d'); g.fillStyle = '#c8a070'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 220; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,50,20,.16)' : 'rgba(250,220,170,.12)'; g.fillRect(r() * 256, 0, 1 + r() * 3, 512); }
  return tex(c);
}
function fabricTex() { // 0.64 m of the banquette fabric: teal stripes and navy stripes with a gold / plum leaf print (award photo)
  const r = rng(43), c = cv(512, 256), g = c.getContext('2d');
  for (let i = 0; i < 4; i++) { const x = i * 128; g.fillStyle = '#3f8c84'; g.fillRect(x, 0, 40, 256); g.fillStyle = '#5aa59a'; g.fillRect(x + 14, 0, 10, 256); g.fillStyle = '#2b2f4a'; g.fillRect(x + 40, 0, 88, 256);
    for (let k = 0; k < 14; k++) { g.fillStyle = ['#b8904a', '#7a3a4a', '#4a7a6a'][k % 3]; g.beginPath(); g.ellipse(x + 48 + r() * 72, r() * 256, 8, 3.5, r() * 3, 0, 7); g.fill(); } }
  return tex(c, 1 / 0.64, 1 / 0.32);
}
function tileTex() { // 1.2 m of the servery floor: 30 cm beige quarry-look tiles, grey grout
  const r = rng(47), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#8a8274'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 0.92 + r() * 0.12; g.fillStyle = `rgb(${210 * v | 0},${196 * v | 0},${168 * v | 0})`; g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(120,100,80,.12)' : 'rgba(255,250,235,.12)'; g.fillRect(r() * 512, r() * 512, 2, 2); }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function graniteTex() { // 0.6 m of grey granite speckle (2005 servery photo)
  const r = rng(53), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#8c8680'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { g.fillStyle = ['#2a2624', '#c8c2ba', '#5a4a44', '#e8e2da', '#6a6460'][(r() * 5) | 0]; g.fillRect(r() * 256, r() * 256, 1 + r() * 2.5, 1 + r() * 2.5); }
  return tex(c, 1 / 0.6, 1 / 0.6);
}
// atlas 1024 x 512: station signs, paintings, menu, swipe screen, cooler, harlequin tile, the court's name
const AW = 1024, AH = 512, auv = (x0, y0, x1, y1) => { const u0 = x0 / AW, u1 = x1 / AW, v1 = 1 - y0 / AH, v0 = 1 - y1 / AH; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
const SIGNS = ['GRILL', 'DELI', 'HOME STYLE', 'PASTA', 'SWEETS'];
const UV = {
  sign: SIGNS.map((_, i) => auv(2, i * 56 + 2, 510, i * 56 + 54)), art: [0, 1, 2].map((i) => auv(514 + i * 128, 2, 638 + i * 128, 158)),
  menu: auv(898, 2, 1022, 158), swipe: auv(898, 162, 1022, 238), cooler: auv(898, 242, 1022, 510), harl: auv(2, 290, 254, 510), name: auv(514, 322, 894, 382),
};
function atlasTex() {
  const r = rng(73), c = cv(AW, AH), g = c.getContext('2d'); g.fillStyle = '#141414'; g.fillRect(0, 0, AW, AH);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGNS.forEach((s, i) => { g.fillStyle = '#6a3a1e'; g.fillRect(0, i * 56, 512, 56); g.fillStyle = 'rgba(255,230,190,.1)'; g.fillRect(0, i * 56, 512, 5); g.fillStyle = '#f2e6c8'; g.font = 'bold 38px Georgia, serif'; g.fillText(s, 256, i * 56 + 30); });
  const pal = [['#3f6a72', '#d8c49a', '#9a4a2a', '#e8dcc0'], ['#6a7a3a', '#e8c070', '#7a3a22', '#f2e2c0'], ['#8a2a22', '#e0a050', '#2e3a44', '#f0e6d0']];
  pal.forEach((p, i) => { const x0 = 512 + i * 128; g.fillStyle = p[3]; g.fillRect(x0, 0, 128, 160); for (let k = 0; k < 9; k++) { g.fillStyle = p[(r() * 3) | 0]; g.globalAlpha = 0.55 + r() * 0.4; g.beginPath(); g.arc(x0 + 20 + r() * 88, 20 + r() * 120, 8 + r() * 26, 0, 7); g.fill(); } g.globalAlpha = 1; g.strokeStyle = '#3a2a1a'; g.lineWidth = 5; g.strokeRect(x0 + 2, 2, 124, 156); });
  g.fillStyle = '#16181c'; g.fillRect(896, 0, 128, 160); g.fillStyle = '#3f8c84'; g.fillRect(900, 6, 120, 16); g.fillStyle = '#fff'; g.font = 'bold 12px Helvetica, Arial, sans-serif'; g.fillText("TODAY'S MENU", 960, 15);
  for (let k = 0; k < 9; k++) { const y = 32 + k * 13; g.fillStyle = k % 4 === 0 ? '#f0b030' : '#e8e8e8'; g.fillRect(904, y, 50 + r() * 30, 4); if (k % 4) { g.fillStyle = '#9ad06a'; g.fillRect(1002, y, 14, 4); } }
  g.fillStyle = '#0e2a3a'; g.fillRect(896, 160, 128, 80); g.fillStyle = '#c9a43a'; g.fillRect(900, 166, 120, 12); g.fillStyle = '#fff'; g.font = 'bold 13px Helvetica, Arial, sans-serif'; g.fillText('SWIPE CARD', 960, 200); g.fillStyle = '#5ad25a'; g.fillRect(940, 216, 40, 10);
  g.fillStyle = '#1a1c20'; g.fillRect(896, 240, 128, 272); g.fillStyle = '#e8eef2'; g.fillRect(902, 246, 116, 18); g.fillStyle = '#1a4a8a'; g.fillText('COLD DRINKS', 960, 256);
  for (let row = 0; row < 6; row++) { g.fillStyle = '#9aa0a6'; g.fillRect(902, 304 + row * 34, 116, 3); for (let k = 0; k < 8; k++) { g.fillStyle = ['#d23a2a', '#f0c030', '#3a6ad2', '#2a9a4a', '#e86a20', '#f2f2f2', '#8a3ad2'][(r() * 7) | 0]; g.fillRect(905 + k * 14, 276 + row * 34, 10, 26); } }
  // harlequin tile (award photo, behind the cereal dispensers): dark teal diamonds on cream with a teal border
  g.fillStyle = '#efe6d2'; g.fillRect(0, 288, 256, 224); g.fillStyle = '#2f5a5a';
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const x = i * 64, y = 288 + j * 64; g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x + 6, y); g.lineTo(x + 64, y + 58); g.lineTo(x + 58, y + 64); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x + 64, y + 4); g.lineTo(x + 58, y); g.lineTo(x, y + 58); g.lineTo(x + 6, y + 64); g.closePath(); g.fill(); }
  g.fillStyle = '#2f5a5a'; g.fillRect(0, 288, 256, 8); g.fillRect(0, 504, 256, 8);
  g.fillStyle = '#2a1a10'; g.fillRect(512, 320, 384, 64); g.fillStyle = '#d8b062'; g.font = 'bold 30px Georgia, serif'; g.fillText('WINDSOR DINING COURT', 704, 353);
  const t = tex(c); t.wrapS = t.wrapT = 1001; t.anisotropy = 4; return t;
}

function acousticTex() { // 1.2 m of servery ceiling: 2 x 2 lay-in fissured acoustic tiles (0.6 m) in a light grey tee grid
  const r = rng(61), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#ebe7dd'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.6 ? 'rgba(120,112,98,.22)' : 'rgba(255,255,255,.35)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1); }
  g.fillStyle = '#c9c4ba'; for (const k of [0, 128]) { g.fillRect(k, 0, 3, 256); g.fillRect(0, k, 256, 3); }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
/** materials, keyed for the kit (only called in build()) */
function materials() {
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const glow = (color, map, k = 1) => std({ color: 0x000000, emissive: color, emissiveIntensity: k, emissiveMap: map || null, roughness: 0.9 });
  const glass = std({ color: 0xd6e4ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }); glass.userData.clearGlass = true;
  const tz = terrazzoTex(), wd = woodTex(), at = atlasTex();
  const brick = fileTex('hifi/g5-farwest/bricks085-c.jpg'); brick.wrapS = brick.wrapT = RepeatWrapping; brick.repeat.set(1 / 1.9, 1 / 0.95);
  const M = {
    terrC: std({ map: tz, color: 0xf0e4cc, roughness: 0.3, metalness: 0.05 }), terrD: std({ map: tz, color: 0x5e6460, roughness: 0.34, metalness: 0.05 }),
    tile: std({ map: tileTex(), roughness: 0.55 }), carpet: std({ map: carpetTex(), roughness: 1 }), coffer: std({ map: cofferTex(), roughness: 0.7 }),
    plaster: std({ color: 0xece4d2, roughness: 0.92 }), ceil: std({ color: 0xf0ead8, roughness: 0.95 }), acoustic: std({ map: acousticTex(), roughness: 0.95 }), brick: std({ map: brick, color: 0xe8a890, roughness: 0.88 }),
    oak: std({ map: wd, color: 0xd8a868, roughness: 0.45 }), dwood: std({ color: 0x3a2618, roughness: 0.55 }), cherry: std({ map: wd, color: 0xa85a34, roughness: 0.42 }), maple: std({ map: wd, color: 0xf6dca4, roughness: 0.5 }),
    stone: std({ color: 0xdcd0b8, roughness: 0.8 }), granite: std({ map: graniteTex(), roughness: 0.22, metalness: 0.1 }),
    steel: std({ color: 0xb4b8bc, roughness: 0.3, metalness: 0.75 }), frame: std({ color: 0x1c1c1e, roughness: 0.5, metalness: 0.3 }), glass,
    day: glow(0xdfe9f2, null, 1), light: glow(0xfff4e0, null, 1.7), amber: glow(0xffb060, null, 1.4),
    brass: std({ color: 0xc9a050, roughness: 0.35, metalness: 0.7 }), copper: std({ color: 0xd2804a, roughness: 0.25, metalness: 0.85 }),
    fabric: std({ map: fabricTex(), roughness: 0.9 }), seatP: std({ color: 0x5a2a44, roughness: 0.8 }), laminate: std({ color: 0x8a9278, roughness: 0.45 }), leaf: std({ color: 0x4a7a3a, roughness: 0.8 }),
    prints: std({ map: at, roughness: 0.5 }), screens: glow(0xffffff, at, 1.0), food: std({ vertexColors: true, roughness: 0.32 }),
  };
  M.screens.color.set(0x111111); M.screens.map = at;
  for (const [k, m] of Object.entries(M)) { m.name = 'windsor_' + k; if (k !== 'glass' && k !== 'light') m.userData.interior = true; }
  return M;
}
/** daylight panes follow the time of day (noon ~1, sunset warm ~0.6, night ~0.03) */
function todPump(M) {
  let last = '';
  return () => {
    const t = currentTod(); if (t === last) return; last = t;
    const day = t === 'night' ? 0.03 : t === 'sunset' ? 0.6 : t === 'overcast' ? 0.7 : t === 'morning' ? 0.85 : 1;
    M.day.emissive.set(t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : 0xdfe9f2); M.day.emissiveIntensity = day;
  };
}

// ---------------------------------------------------------------- the plan (runs twice: dry kit now, meshOnly kit in build)
function plan(K, W) {
  const PI = Math.PI, B = (k) => K.buf(k), R = rng(97);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const bx = (k, x0, y0, z0, x1, y1, z1, col) => K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const solid = (x0, z0, x1, z1, y0, y1, o = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);
  const sbx = (k, x0, y0, z0, x1, y1, z1, o) => { bx(k, x0, y0, z0, x1, y1, z1); solid(x0, z0, x1, z1, y0, y1, o); };
  const hplane = (k, x0, z0, x1, z1, y, down) => qn(B(k), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const lineH = (k, ax0, az, bx0, bz, y, w) => { const L = Math.hypot(bx0 - ax0, bz - az) || 1, nx = (-(bz - az) / L) * w / 2, nz = ((bx0 - ax0) / L) * w / 2; qn(B(k), [ax0 + nx, y, az + nz], [bx0 + nx, y, bz + nz], [bx0 - nx, y, bz - nz], [ax0 - nx, y, az - nz], [0, 1, 0], [[ax0, az], [bx0, bz], [bx0, bz + w], [ax0, az + w]]); };
  const rectLine = (k, x0, z0, x1, z1, y, w) => { lineH(k, x0, z0 + w / 2, x1, z0 + w / 2, y, w); lineH(k, x0, z1 - w / 2, x1, z1 - w / 2, y, w); lineH(k, x0 + w / 2, z0 + w, x0 + w / 2, z1 - w, y, w); lineH(k, x1 - w / 2, z0 + w, x1 - w / 2, z1 - w, y, w); };
  function disc(k, x, y, z, rad, down, n = 12) { const Bk = B(k); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI; qn(Bk, [x, y, z], [x + Math.sin(t0) * rad, y, z + Math.cos(t0) * rad], [x + Math.sin(t1) * rad, y, z + Math.cos(t1) * rad], [x, y, z], [0, down ? -1 : 1, 0], [[x, z], [x + Math.sin(t0) * rad, z + Math.cos(t0) * rad], [x + Math.sin(t1) * rad, z + Math.cos(t1) * rad], [x, z]]); } }
  function cone(k, x, z, ya, ra, yb, rb, n = 10) { const Bk = B(k); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2; qn(Bk, [x + Math.sin(t0) * ra, ya, z + Math.cos(t0) * ra], [x + Math.sin(t1) * ra, ya, z + Math.cos(t1) * ra], [x + Math.sin(t1) * rb, yb, z + Math.cos(t1) * rb], [x + Math.sin(t0) * rb, yb, z + Math.cos(t0) * rb], [Math.sin(tm), 0.4, Math.cos(tm)]); } }
  function cyl(k, a, b, rad, n = 8) {
    const d = sub(b, a), L = Math.hypot(...d); if (L < 1e-4) return; const u = d.map((v) => v / L);
    let e1 = crs(u, Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]); const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1); const e2 = crs(u, e1), Bk = B(k);
    const at = (o, t) => { const cs = Math.cos(t) * rad, sn = Math.sin(t) * rad; return [o[0] + e1[0] * cs + e2[0] * sn, o[1] + e1[1] * cs + e2[1] * sn, o[2] + e1[2] * cs + e2[2] * sn]; };
    for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2, nr = [0, 1, 2].map((j) => e1[j] * Math.cos(tm) + e2[j] * Math.sin(tm));
      qn(Bk, at(a, t0), at(a, t1), at(b, t1), at(b, t0), nr); qn(Bk, a, at(a, t0), at(a, t1), a, u.map((v) => -v)); qn(Bk, b, at(b, t0), at(b, t1), b, u); }
  }
  // wall frame from a to b ([x, z]); n: unit normal into the room. P(s, y, o): s along a->b, o along n
  const frame = (a, b, nHint) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let n = [-d[1], d[0]]; if (n[0] * nHint[0] + n[1] * nHint[1] < 0) n = [d[1], -d[0]];
    return { L, d, n, A: a, N: [n[0], 0, n[1]], D: [d[0], 0, d[1]], P: (s, y, o = 0) => [a[0] + d[0] * s + n[0] * o, y, a[1] + d[1] * s + n[1] * o] };
  };
  const fq = (k, f, s0, s1, y0, y1, o = 0, uvs) => qn(B(k), f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), f.N, uvs || [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
  const fpanel = (k, f, s0, s1, y0, y1, o, uvs) => { const right = f.d[0] * f.n[1] - f.d[1] * f.n[0] > 0, [l, r] = right ? [s0, s1] : [s1, s0]; qn(B(k), f.P(l, y0, o), f.P(r, y0, o), f.P(r, y1, o), f.P(l, y1, o), f.N, uvs); };
  // oriented box on a frame (s0..s1 along, o0..o1 off the wall), and its collider
  const fob = (k, f, s0, s1, o0, o1, y0, y1, col) => { const p = f.P((s0 + s1) / 2, 0, (o0 + o1) / 2); K.box(B(k), p[0], (y0 + y1) / 2, p[2], Math.abs(s1 - s0), y1 - y0, Math.abs(o1 - o0), Math.atan2(-f.d[1], f.d[0]), col); };
  const fsolid = (f, s0, s1, o0, o1, y0, y1, o) => K.collide([f.P(s0, 0, o0), f.P(s1, 0, o0), f.P(s1, 0, o1), f.P(s0, 0, o1)].map((p) => [p[0], p[2]]), y0, y1, o);
  const tri = (k, f, a, b, c, o = 0) => qn(B(k), f.P(a[0], a[1], o), f.P(b[0], b[1], o), f.P(c[0], c[1], o), f.P(c[0], c[1], o), f.N, [a, b, c, c]);
  const fan = (k, C, P, y, down) => { for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; qn(B(k), [C[0], y, C[1]], [a[0], y, a[1]], [b[0], y, b[1]], [C[0], y, C[1]], [0, down ? -1 : 1, 0], [C, a, b, C]); } };
  // wall face minus rectangular holes {u0, u1, y0, y1} (s coordinates)
  function face(k, f, s0, s1, y0, y1, holes = [], o = 0) {
    const us = [...new Set([s0, s1, ...holes.flatMap((h) => [h.u0, h.u1])])].filter((u) => u >= s0 && u <= s1).sort((a, b) => a - b);
    for (let i = 0; i + 1 < us.length; i++) {
      const ua = us[i], ub = us[i + 1], um = (ua + ub) / 2; if (ub - ua < 1e-4) continue;
      let cur = y0;
      for (const h of holes.filter((q) => um > q.u0 && um < q.u1 && q.y1 > y0 && q.y0 < y1).sort((a, b) => a.y0 - b.y0)) { if (h.y0 > cur + 1e-3) fq(k, f, ua, ub, cur, h.y0, o); cur = Math.max(cur, h.y1); }
      if (y1 > cur + 1e-3) fq(k, f, ua, ub, cur, y1, o);
    }
  }
  const segs = (s0, s1, holes, y) => { const out = []; let cur = s0; for (const h of holes.filter((q) => q.y0 <= y && q.y1 >= y).sort((a, b) => a.u0 - b.u0)) { if (h.u0 > cur + 0.02) out.push([cur, Math.min(h.u0, s1)]); cur = Math.max(cur, h.u1); } if (s1 > cur + 0.02) out.push([cur, s1]); return out; };
  // plaster wall with a dark base and an oak chair rail
  const wallRun = (f, s0, s1, y0, y1, holes = [], mat = 'plaster', rail = true) => {
    face(mat, f, s0, s1, y0, y1, holes);
    if (y0 <= F + 0.01) for (const [a, b] of segs(s0, s1, holes, F + 0.06)) fob('dwood', f, a, b, 0, 0.015, F, F + 0.12);
    if (rail && y0 < 0.9) for (const [a, b] of segs(s0, s1, holes, 0.93)) fob('oak', f, a, b, 0, 0.025, 0.9, 0.96);
  };
  // the exterior windows (windsor.js `wins`) that pierce this interior wall: hole, depth back to the exterior face, pane plane
  const holesFor = (f, top) => {
    const out = [];
    for (const w of W) {
      if (f.n[0] * w.n[0] + f.n[1] * w.n[1] > -0.9) continue;
      const pr = (p) => [(p[0] - f.A[0]) * f.d[0] + (p[1] - f.A[1]) * f.d[1], (p[0] - f.A[0]) * f.n[0] + (p[1] - f.A[1]) * f.n[1]];
      const [sa, oa] = pr(w.a), [sb, ob] = pr(w.b), u0 = Math.min(sa, sb), u1 = Math.max(sa, sb);
      if (oa < -1.3 || oa > 0.02 || ob < -1.3 || ob > 0.02 || u0 < -0.05 || u1 > f.L + 0.05) continue;
      const dp = -(oa + ob) / 2;
      out.push({ u0, u1, y0: w.y0, y1: Math.min(w.y0 + w.h, top - 0.08), po: -Math.max(0.02, dp - 0.21), ty: w.y0 + w.h * 0.78 });
    }
    return out;
  };
  // window in an interior wall: plaster reveals back to the pane, oak sill, day-lit pane, dark mullion + transom
  function winX(f, h, cols = 2) {
    const { u0, u1, y0, y1, po } = h;
    for (const [uu, sg] of [[u0, 1], [u1, -1]]) qn(B('plaster'), f.P(uu, y0, 0), f.P(uu, y0, po), f.P(uu, y1, po), f.P(uu, y1, 0), f.D.map((v) => v * sg));
    qn(B('plaster'), f.P(u0, y1, 0), f.P(u1, y1, 0), f.P(u1, y1, po), f.P(u0, y1, po), [0, -1, 0]);
    fob('oak', f, u0 - 0.05, u1 + 0.05, po, 0.05, y0 - 0.04, y0);
    fq('day', f, u0, u1, y0, y1, po);
    const o1 = po + 0.025;
    for (let i = 1; i < cols; i++) { const u = u0 + ((u1 - u0) * i) / cols; K.beam(B('frame'), f.P(u, y0, o1), f.P(u, y1, o1), 0.05); }
    if (h.ty > y0 + 0.2 && h.ty < y1 - 0.1) K.beam(B('frame'), f.P(u0, h.ty, o1), f.P(u1, h.ty, o1), 0.05);
    for (const uu of [u0 + 0.025, u1 - 0.025]) K.beam(B('frame'), f.P(uu, y0, o1), f.P(uu, y1, o1), 0.05);
    K.beam(B('frame'), f.P(u0, y1 - 0.025, o1), f.P(u1, y1 - 0.025, o1), 0.05);
  }
  // honey chair with a purple seat and a splat back, facing (fx, fz)
  function chair(x, z, fx, fz) {
    const ry = Math.atan2(fx, fz) + (R() - 0.5) * 0.2, c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    const B3 = (k, u, y, v, sw, sh, sd) => { const q = at(u, v); K.box(B(k), q[0], F + y, q[1], sw, sh, sd, ry); };
    B3('seatP', 0, 0.47, 0, 0.44, 0.06, 0.42);
    for (const u of [-0.19, 0.19]) { let q = at(u, 0.18); K.beam(B('oak'), [q[0], F, q[1]], [q[0], F + 0.44, q[1]], 0.035); q = at(u, -0.19); K.beam(B('oak'), [q[0], F, q[1]], [q[0], F + 0.96, q[1]], 0.04); }
    B3('oak', 0, 0.9, -0.19, 0.44, 0.09, 0.03); B3('oak', 0, 0.68, -0.19, 0.13, 0.36, 0.02);
  }
  function table(x, z, wx, wz) {
    bx('laminate', x - wx / 2, F + 0.72, z - wz / 2, x + wx / 2, F + 0.75, z + wz / 2); bx('oak', x - wx / 2 - 0.01, F + 0.7, z - wz / 2 - 0.01, x + wx / 2 + 0.01, F + 0.72, z + wz / 2 + 0.01);
    K.beam(B('frame'), [x, F, z], [x, F + 0.7, z], 0.08); bx('frame', x - 0.28, F, z - 0.04, x + 0.28, F + 0.04, z + 0.04); bx('frame', x - 0.04, F, z - 0.28, x + 0.04, F + 0.04, z + 0.28);
    solid(x - wx / 2, z - wz / 2, x + wx / 2, z + wz / 2, F, F + 0.76, { surface: 'wood' });
  }
  const four = (x, z) => { table(x, z, 0.9, 0.9); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (R() - 0.5) * 0.08; chair(x + dx * 0.74 + j, z + dz * 0.74 - j, -dx, -dz); } };
  // amber bowl pendant (award photo: brass-rimmed alabaster bowls)
  const bowl = (x, z, top, yb, r = 0.55) => { K.beam(B('brass'), [x, top, z], [x, yb + r * 0.55, z], 0.02); cone('amber', x, z, yb, r * 0.35, yb + r * 0.55, r, 14); disc('light', x, yb + 0.01, z, r * 0.35, true, 12); cyl('brass', [x, yb + r * 0.52, z], [x, yb + r * 0.6, z], r + 0.03, 14); };
  const slopeY = (z) => Math.min(CT, WT + KP * Math.min(z - NZ0, NZ1 - z));

  // ================================================================ nave: floor
  hplane('terrC', NX0, HZ0, NX1, HZ1, F);
  { const [x0, z0, x1, z1] = [-595.2, 50.75, -572.6, 60.05];
    hplane('carpet', x0, z0, x1, z1, F + 0.006); rectLine('terrD', x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, F + 0.002, 0.3); rectLine('brass', x0 - 0.33, z0 - 0.33, x1 + 0.33, z1 + 0.33, F + 0.003, 0.03); }
  lineH('terrD', -572.0, ZM, NX1, ZM, F + 0.002, 1.6); for (const z of [ZM - 0.83, ZM + 0.83]) lineH('brass', -572.0, z, NX1, z, F + 0.003, 0.035);
  disc('brass', -569.3, F + 0.0035, ZM, 1.45, false, 32); disc('terrC', -569.3, F + 0.004, ZM, 1.4, false, 32); disc('terrD', -569.3, F + 0.0045, ZM, 0.9, false, 24); disc('brass', -569.3, F + 0.005, ZM, 0.3, false, 16);

  // ================================================================ nave: side walls over the arcades, clerestories, piers
  for (const [z, sg, A] of [[NZ0, 1, AN], [NZ1, -1, AS]]) {
    const f = frame([NX0, z], [NX1, z], [0, sg]), L = f.L, a0 = A[0] - NX0, a1 = A[1] - NX0, zo = sg > 0 ? HZ0 : HZ1;
    wallRun(f, 0, a0, F, CA); wallRun(f, a1, L, F, CA);
    const holes = CLER.map((x) => ({ u0: x - 0.65 - NX0, u1: x + 0.65 - NX0, y0: 3.35, y1: 4.5, po: -0.075, ty: 0 }));
    face('plaster', f, 0, L, CA, WT, holes); for (const h of holes) winX(f, h, 2);
    fob('oak', f, 0, L, 0, 0.14, WT - 0.2, WT); fob('oak', f, 0, L, 0, 0.05, CA - 0.02, CA + 0.1);
    // arcade header (oak-cased beam) and the arcade's end faces
    const zA = Math.min(zo, z) - 0.04, zB = Math.max(zo, z) + 0.04; bx('oak', A[0], CA - 0.22, zA, A[1], CA, zB);
    for (const [x, nx] of [[A[0], 1], [A[1], -1]]) qn(B('plaster'), [x, F, zo], [x, F, z], [x, CA, z], [x, CA, zo], [nx, 0, 0]);
    for (const x of PIERS) { // brick piers with a limestone base and cap (award photo)
      const pz0 = Math.min(zo, z) - 0.155, pz1 = Math.max(zo, z) + 0.155;
      bx('brick', x - 0.3, F, pz0, x + 0.3, CA - 0.42, pz1); bx('stone', x - 0.34, F, pz0 - 0.04, x + 0.34, F + 0.3, pz1 + 0.04); bx('stone', x - 0.36, CA - 0.42, pz0 - 0.06, x + 0.36, CA - 0.22, pz1 + 0.06);
      solid(x - 0.34, pz0 - 0.04, x + 0.34, pz1 + 0.04, F, CA, { surface: 'brick' });
    }
  }
  // gable walls: rectangle to the wall top, then the roof profile with a window (day pane, stone sill, mullions)
  const gableWall = (f, h, cols) => {
    const sw0 = WZ0 - NZ0, sw1 = WZ1 - NZ0;
    tri('plaster', f, [0, WT], [sw0, WT], [sw0, CT]); tri('plaster', f, [sw1, WT], [f.L, WT], [sw1, CT]);
    face('plaster', f, sw0, sw1, WT, CT, [h]); winX(f, { ...h, po: -0.12, ty: h.y0 + (h.y1 - h.y0) * 0.6 }, cols);
  };
  { // east (courtyard) wall: the door, the two tall gable-flank windows, the big gable window; name board and oak casing
    const f = frame([NX1, NZ0], [NX1, NZ1], [-1, 0]), door = { u0: DZ0 - NZ0, u1: DZ1 - NZ0, y0: 0, y1: CA }, wins = holesFor(f, WT);
    wallRun(f, 0, f.L, F, WT, [door, ...wins]); for (const h of wins) winX(f, h, 2);
    fob('oak', f, 0, f.L, 0, 0.14, WT - 0.2, WT);
    gableWall(f, { u0: 3.85, u1: 6.85, y0: 4.85, y1: 7.2 }, 4);
    fob('oak', f, door.u0 - 0.14, door.u0, 0, 0.05, F, CA + 0.12); fob('oak', f, door.u1, door.u1 + 0.14, 0, 0.05, F, CA + 0.12); fob('oak', f, door.u0 - 0.14, door.u1 + 0.14, 0, 0.05, CA, CA + 0.14);
    fob('dwood', f, 3.55, 7.15, 0, 0.05, 2.75, 3.3); fpanel('prints', f, 3.6, 7.1, 2.8, 3.25, 0.055, UV.name);
  }
  { // west wall over the servery opening (bulkhead with an oak fascia), gable window
    const f = frame([NX0, NZ0], [NX0, NZ1], [1, 0]);
    face('plaster', f, 0, f.L, CA, WT); fob('oak', f, 0, f.L, 0, 0.14, WT - 0.2, WT); fob('oak', f, 0, f.L, 0, 0.06, CA - 0.05, CA + 0.22);
    gableWall(f, { u0: 4.55, u1: 6.15, y0: 5.4, y1: 7.0 }, 2);
  }
  // vestibule in the frontispiece: plaster sides, open oak leaves folded back, low ceiling, stone header at the arch, threshold
  for (const [z, sg] of [[DZ0, 1], [DZ1, -1]]) { const f = frame([NX1, z], [VX, z], [0, sg]); wallRun(f, 0, f.L, F, CA, [], 'plaster', false); bx('dwood', NX1 + 0.02, F, sg > 0 ? z : z - 0.05, VX - 0.04, F + 2.3, sg > 0 ? z + 0.05 : z); bx('brass', NX1 + 0.25, F + 0.95, sg > 0 ? z + 0.05 : z - 0.07, VX - 0.25, F + 1.0, sg > 0 ? z + 0.07 : z - 0.05); }
  hplane('terrC', NX1, DZ0, VX, DZ1, F); hplane('plaster', NX1, DZ0, VX, DZ1, CA, true);
  qn(B('stone'), [VX, CA, DZ0], [VX, CA, DZ1], [VX, 2.65, DZ1], [VX, 2.65, DZ0], [1, 0, 0]); bx('stone', VX, 0, DZ0, -565.25, F, DZ1);

  // ================================================================ nave: pitched lattice ceiling, flat well, glazed bay, ribs
  { const sl = Math.hypot(WZ0 - NZ0, CT - WT);
    qn(B('coffer'), [NX0, WT, NZ0], [NX1, WT, NZ0], [NX1, CT, WZ0], [NX0, CT, WZ0], [0, -1, KP], [[NX0, 0], [NX1, 0], [NX1, sl], [NX0, sl]]);
    qn(B('coffer'), [NX0, WT, NZ1], [NX1, WT, NZ1], [NX1, CT, WZ1], [NX0, CT, WZ1], [0, -1, -KP], [[NX0, 0], [NX1, 0], [NX1, sl], [NX0, sl]]); }
  hplane('coffer', NX0, WZ0, SKX[0], WZ1, CT, true); hplane('coffer', SKX[1], WZ0, NX1, WZ1, CT, true);
  hplane('day', SKX[0], WZ0, SKX[1], WZ1, CT + 0.01, true);
  for (let i = 0; i <= 6; i++) { const x = SKX[0] + ((SKX[1] - SKX[0]) * i) / 6; K.beam(B('frame'), [x, CT - 0.03, WZ0], [x, CT - 0.03, WZ1], 0.07); }
  K.beam(B('frame'), [SKX[0], CT - 0.03, ZM], [SKX[1], CT - 0.03, ZM], 0.07);
  for (const x of [-591.85, SKX[0], SKX[1], -576.6, -573.2, -569.8]) {
    K.beam(B('oak'), [x, WT - 0.08, NZ0], [x, CT - 0.08, WZ0], 0.2); K.beam(B('oak'), [x, CT - 0.08, WZ0], [x, CT - 0.08, WZ1], 0.2); K.beam(B('oak'), [x, CT - 0.08, WZ1], [x, WT - 0.08, NZ1], 0.2);
  }
  for (const z of [WZ0, WZ1]) K.beam(B('oak'), [NX0, CT - 0.1, z], [NX1, CT - 0.1, z], 0.22);
  for (let x = -593.8; x < -567; x += 3.4) { if (x > SKX[0] - 0.4 && x < SKX[1] + 0.4) continue; for (const z of [NZ0 + 1.33, NZ1 - 1.33]) disc('light', x, slopeY(z) - 0.1, z, 0.09, true, 8); }

  // ================================================================ nave: spine banquettes, tables, chandeliers, lobby podiums
  for (const [x0, x1] of [[-592.5, -585.5], [-582.5, -575.5]]) {
    bx('oak', x0, F, ZM - 0.08, x1, F + 1.2, ZM + 0.08); bx('oak', x0 - 0.04, F + 1.2, ZM - 0.15, x1 + 0.04, F + 1.27, ZM + 0.15);
    for (const sg of [-1, 1]) {
      const zi = ZM + sg * 0.08, zo = ZM + sg * 0.6;
      bx('dwood', x0, F, Math.min(zi, zo), x1, F + 0.38, Math.max(zi, zo)); bx('seatP', x0, F + 0.38, Math.min(zi, zo), x1, F + 0.47, Math.max(zi, zo));
      qn(B('fabric'), [x0, F + 0.47, ZM + sg * 0.24], [x1, F + 0.47, ZM + sg * 0.24], [x1, F + 1.15, ZM + sg * 0.1], [x0, F + 1.15, ZM + sg * 0.1], [0, 0.2, sg], [[x0, 0], [x1, 0], [x1, 0.69], [x0, 0.69]]);
      K.beam(B('frame'), [x0 + 0.1, F + 1.1, ZM + sg * 0.12], [x1 - 0.1, F + 1.1, ZM + sg * 0.12], 0.035);
      for (let i = 0; i < 5; i++) { const x = x0 + 0.7 + i * 1.4; table(x, ZM + sg * 1.0, 0.7, 0.75); chair(x, ZM + sg * 1.62, 0, -sg); }
    }
    for (const x of [x0 - 0.05, x1 + 0.05]) bx('oak', x - 0.05, F, ZM - 0.62, x + 0.05, F + 1.22, ZM + 0.62);
    solid(x0 - 0.1, ZM - 0.62, x1 + 0.1, ZM + 0.62, F, F + 1.27, { surface: 'wood' });
  }
  for (let x = -592.5; x <= -574.4; x += 3) for (const z of [51.85, 58.95]) { four(x, z); bowl(x, z, slopeY(z), 2.75, 0.32); }
  for (const x of [-590, -584, -578.3, -572.6]) bowl(x, ZM, CT - 0.05, 3.55, 0.62);
  bowl(-569.3, ZM, CT - 0.05, 3.2, 0.55);
  for (const z of [54.05, 56.75]) { sbx('oak', -569.25, F, z - 0.25, -568.75, F + 1.05, z + 0.25, { surface: 'wood' }); bx('frame', -569.3, F + 1.05, z - 0.2, -568.7, F + 1.12, z + 0.2); qn(B('screens'), [-568.745, F + 0.78, z - 0.17], [-568.745, F + 0.78, z + 0.17], [-568.745, F + 1.0, z + 0.17], [-568.745, F + 1.0, z - 0.17], [1, 0, 0], [UV.swipe[1], UV.swipe[0], UV.swipe[3], UV.swipe[2]]); }
  // paintings on the end-wall piers of the nave (beside the arcades)
  for (const [f, s, i] of [[frame([NX0, NZ0], [NX1, NZ0], [0, 1]), 3.1, 0], [frame([NX0, NZ1], [NX1, NZ1], [0, -1]), 3.1, 1]]) { fob('dwood', f, s - 0.7, s + 0.7, 0, 0.04, 1.2, 2.2); fpanel('prints', f, s - 0.64, s + 0.64, 1.25, 2.15, 0.045, UV.art[i]); }

  // ================================================================ aisles (flat-roofed wings): booths on the inner diagonal, loose 4-tops
  for (const [P, C, diag, open] of [[NA, NAC, 0, 5], [SA, SAC, 5, 0]]) {
    fan('carpet', C, P, F); fan('ceil', C, P, CA, true);
    const fr = [];
    for (let i = 0; i < P.length; i++) {
      if (i === open) continue;
      const a = P[i], b = P[(i + 1) % P.length], f = frame(a, b, [C[0] - (a[0] + b[0]) / 2, C[1] - (a[1] + b[1]) / 2]), hs = holesFor(f, CA);
      fr[i] = f;
      if (i === diag) wallRun(f, 0, f.L, F, CA, hs);
      else { // window walls: brick to a limestone band, plaster frieze (award photo)
        face('brick', f, 0, f.L, F, CA - 0.4, hs); face('stone', f, 0, f.L, CA - 0.4, CA - 0.32, hs); face('plaster', f, 0, f.L, CA - 0.32, CA, hs);
        for (const [s0, s1] of segs(0, f.L, hs, F + 0.06)) fob('dwood', f, s0, s1, 0, 0.015, F, F + 0.12);
      }
      for (const h of hs) winX(f, h, 2);
      fob('oak', f, 0, f.L, 0, 0.08, CA - 0.12, CA);
      fsolid(f, 0, f.L, 0, -0.33, -2, 3.1, { surface: 'brick' });
    }
    { const f = fr[diag]; // booths: a table off the wall between two benches, teal-stripe backs, an amber bowl over each
      for (let s = 2.2; s < f.L - 1.2; s += 2.05) {
        fob('laminate', f, s - 0.35, s + 0.35, 0.08, 1.2, F + 0.72, F + 0.75); fob('oak', f, s - 0.36, s + 0.36, 0.07, 1.21, F + 0.7, F + 0.72);
        K.beam(B('frame'), f.P(s, F, 0.8), f.P(s, F + 0.7, 0.8), 0.08);
        for (const sg of [-1, 1]) {
          const lo = Math.min(s + sg * 0.45, s + sg * 0.85), hi = Math.max(s + sg * 0.45, s + sg * 0.85), b0 = Math.min(s + sg * 0.85, s + sg * 0.95), b1 = Math.max(s + sg * 0.85, s + sg * 0.95);
          fob('dwood', f, lo, hi, 0.03, 1.27, F, F + 0.38); fob('seatP', f, lo, hi, 0.03, 1.27, F + 0.38, F + 0.47);
          fob('fabric', f, b0, b1, 0.03, 1.27, F, F + 1.15); fob('oak', f, b0 - 0.01, b1 + 0.01, 0.02, 1.29, F + 1.15, F + 1.19);
        }
        fsolid(f, s - 0.95, s + 0.95, 0.03, 1.29, F, F + 1.2, { surface: 'wood' });
        const p = f.P(s, 0, 0.7); bowl(p[0], p[2], CA, 1.95, 0.24);
      }
    }
    const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]);
    for (let x = Math.min(...xs) + 1.4; x < Math.max(...xs); x += 2.8) for (let z = Math.min(...zs) + 1.4; z < Math.max(...zs); z += 2.8) {
      if (!inPoly(x, z, P)) continue;
      let ok = true;
      for (let i = 0; i < P.length; i++) if (segD(x, z, P[i], P[(i + 1) % P.length]) < (i === diag ? 2.0 : i === open ? 1.5 : 1.1)) ok = false;
      if (ok) { four(x, z); disc('light', x, CA - 0.01, z, 0.1, true, 8); }
    }
    // interiorBoxes in 2.5 m z-bands covering the polygon
    const z0 = Math.min(...zs), z1 = Math.max(...zs);
    for (let za = z0; za < z1 - 1e-3; za += 2.5) {
      const zb = Math.min(z1, za + 2.5), X = [];
      for (const z of [za + 1e-3, zb - 1e-3]) { const s = slice(P, z); if (s) X.push(...s); }
      for (const p of P) if (p[1] >= za && p[1] <= zb) X.push(p[0]);
      if (X.length) K.interior({ x0: Math.min(...X), z0: za, x1: Math.max(...X), z1: zb }, -0.2, CA + 0.05);
    }
  }
  // aisle floors as convex pieces
  K.collide([[-589.51, 49.76], [-572.44, 33.75], [-567.27, 38.885], [-567.27, 49.76]], -2, F, { surface: 'concrete' });
  solid(-567.27, 44.36, -566.84, 49.76, -2, F, { surface: 'concrete' });
  K.collide([[-589.66, 61.05], [-567.12, 61.05], [-567.12, 71.93], [-572.22, 77.1]], -2, F, { surface: 'concrete' });
  solid(-567.12, 61.05, -566.74, 66.43, -2, F, { surface: 'concrete' });

  // ================================================================ servery (west, open to the nave under the bulkhead)
  hplane('tile', SX0, SZ0, SX1, SZ1, F); hplane('acoustic', SX0, SZ0, SX1, SZ1, CA, true);
  // 2 x 4 recessed troffers in the tile grid (two runs between the line and the nave), cans in the strip behind the line
  for (const x of [-599.9, -597.3]) for (let z = 46.4; z < 65; z += 2.4) { bx('steel', x - 0.33, CA - 0.025, z - 0.63, x + 0.33, CA - 0.005, z + 0.63); hplane('light', x - 0.29, z - 0.59, x + 0.29, z + 0.59, CA - 0.027, true); }
  for (let z = 46.4; z < 65; z += 2.4) { cyl('steel', [-604.5, CA - 0.03, z], [-604.5, CA - 0.005, z], 0.1, 10); disc('light', -604.5, CA - 0.032, z, 0.08, true, 10); }
  solid(SX0, SZ0, SX1, SZ1, -2, F, { surface: 'stone' });
  const fB = frame([SX0, SZ0], [SX0, SZ1], [1, 0]), fN = frame([SX0, SZ0], [SX1, SZ0], [0, 1]), fS = frame([SX0, SZ1], [SX1, SZ1], [0, -1]);
  for (const f of [fB, fN, fS, frame([SX1, SZ0], [SX1, NZ0], [-1, 0]), frame([SX1, NZ1], [SX1, SZ1], [-1, 0])]) {
    const hs = holesFor(f, CA); wallRun(f, 0, f.L, F, CA, hs, 'plaster', f !== fB); for (const h of hs) winX(f, h, 2);
    fob('oak', f, 0, f.L, 0, 0.08, CA - 0.12, CA); fsolid(f, 0, f.L, 0, -0.33, -2, 3.1, { surface: 'brick' });
  }
  for (const z of [48.4, 61.4]) { // steel kitchen double doors with vision panels (closed)
    const s = z - SZ0; fob('steel', fB, s - 0.06, s + 1.26, 0, 0.03, F, F + 2.36); fob('frame', fB, s + 0.59, s + 0.61, 0, 0.04, F, F + 2.3);
    for (const u of [s + 0.2, s + 0.75]) fob('frame', fB, u, u + 0.25, 0, 0.035, F + 1.4, F + 1.75);
  }
  // back counter: steel with a granite top, harlequin tile above, oak plant shelf, cereal dispensers
  for (const [z0, z1] of [[45.2, 48.3], [49.7, 61.3], [62.7, 65.6]]) { sbx('steel', SX0, F, z0, -604.7, F + 0.88, z1, { surface: 'metal' }); bx('granite', SX0, F + 0.88, z0 - 0.02, -604.65, F + 0.92, z1 + 0.02); }
  for (let z = 49.7; z < 61.25; z += 1.2) fpanel('prints', fB, z - SZ0, Math.min(z + 1.2, 61.3) - SZ0, F + 0.92, 1.9, 0.006, UV.harl);
  bx('oak', SX0, 1.95, 52, -605.0, 2.0, 58); for (const z of [52.4, 57.6]) bx('oak', SX0, 1.75, z - 0.03, -605.05, 1.95, z + 0.03);
  for (let z = 52.5; z < 58; z += 0.75) { bx('dwood', -605.3, 2.0, z - 0.1, -605.1, 2.16, z + 0.1); cone('leaf', -605.2, z, 2.16, 0.2, 2.42, 0.05, 7); }
  const Bf = K.buf('food', true);
  const FOOD = [[0.85, 0.62, 0.28], [0.62, 0.38, 0.18], [0.92, 0.82, 0.45], [0.35, 0.55, 0.22], [0.85, 0.22, 0.15], [0.95, 0.9, 0.8], [0.55, 0.32, 0.16]];
  for (let i = 0; i < 4; i++) { const z = 50.15 + i * 0.5; bx('steel', -605.35, F + 0.92, z - 0.12, -604.85, F + 1.1, z + 0.12); K.box(Bf, -605.1, F + 1.3, z, 0.15, 0.36, 0.15, 0, FOOD[i]); cyl('glass', [-605.1, F + 1.1, z], [-605.1, F + 1.52, z], 0.09, 10); disc('steel', -605.1, F + 1.52, z, 0.095, false, 10); }
  // front counter: cherry, granite top, food pans (a base and a few glossy mounds each), sneeze glass, steel tray slide
  const pr = rng(97);
  for (const [z0, z1] of [[46.6, 54.2], [56.6, 64.2]]) {
    bx('cherry', -602.9, F, z0, -601.9, F + 0.88, z1); bx('granite', -602.95, F + 0.88, z0 - 0.03, -601.85, F + 0.92, z1 + 0.03);
    bx('steel', -601.9, F + 0.8, z0, -601.6, F + 0.84, z1); for (let z = z0 + 0.3; z < z1; z += 1.5) bx('steel', -601.9, F + 0.5, z - 0.02, -601.7, F + 0.8, z + 0.02);
    for (let z = z0 + 0.35, i = 0; z < z1 - 0.3; z += 0.6, i++) { bx('steel', -602.7, F + 0.915, z - 0.27, -602.1, F + 0.935, z + 0.27); const fc = FOOD[(i * 3 + (z0 | 0)) % FOOD.length]; K.box(Bf, -602.4, F + 0.94, z, 0.52, 0.02, 0.48, 0, fc);
      for (let k = 0; k < 4; k++) { const t = 0.85 + pr() * 0.3, hh = 0.015 + pr() * 0.035; K.box(Bf, -602.4 + (pr() - 0.5) * 0.3, F + 0.95 + hh / 2, z + (pr() - 0.5) * 0.3, 0.12 + pr() * 0.12, hh, 0.12 + pr() * 0.12, pr() * 1.5, fc.map((v) => Math.min(1, v * t))); } }
    qn(B('glass'), [-602.0, F + 1.05, z0], [-602.0, F + 1.05, z1], [-602.3, F + 1.45, z1], [-602.3, F + 1.45, z0], [0.8, 0.6, 0]);
    for (let z = z0 + 0.05; z <= z1; z += (z1 - z0 - 0.1) / 4) K.beam(B('steel'), [-602.6, F + 0.92, z], [-602.3, F + 1.47, z], 0.025);
    solid(-602.95, z0 - 0.03, -601.6, z1 + 0.03, F, F + 1.0, { surface: 'wood' });
  }
  // soffit over the line: ceiling underside, oak fascias, station signs, white cone pendants
  { const x0 = -603.6, x1 = -601.2, z0 = 46.2, z1 = 64.6;
    hplane('ceil', x0, z0, x1, z1, 2.2, true);
    for (const x of [x0, x1]) bx('oak', x - 0.02, 2.2, z0, x + 0.02, CA, z1);
    for (const z of [z0, z1]) bx('oak', x0, 2.2, z - 0.02, x1, CA, z + 0.02);
    const fSo = frame([x1 + 0.021, z0], [x1 + 0.021, z1], [1, 0]);
    [48.5, 52.3, 58.5, 62.3].forEach((z, i) => fpanel('prints', fSo, z - z0 - 0.95, z - z0 + 0.95, 2.225, 2.42, 0, UV.sign[i]));
    for (let z = 47.2; z < 64; z += 1.55) { if (z > 54.3 && z < 56.5) continue; K.beam(B('frame'), [-602.4, 2.2, z], [-602.4, 1.9, z], 0.012); cone('ceil', -602.4, z, 1.76, 0.14, 1.92, 0.04, 10); disc('light', -602.4, 1.762, z, 0.13, true, 10); }
  }
  // soup island with three copper kettles; maple butcher block on turned legs
  sbx('cherry', -599.1, F, 52, -598.0, F + 0.86, 56, { surface: 'wood' }); bx('granite', -599.15, F + 0.86, 51.95, -597.95, F + 0.9, 56.05);
  for (const z of [52.7, 54.0, 55.3]) { // round copper kettle: steel base ring, brass band, domed hinged lid with knob, side ring handles
    const x = -598.55; bx('steel', x - 0.3, F + 0.9, z - 0.3, x + 0.3, F + 0.93, z + 0.3); cyl('steel', [x, F + 0.93, z], [x, F + 0.97, z], 0.2, 24);
    cone('copper', x, z, F + 0.97, 0.2, F + 1.03, 0.225, 24); cyl('copper', [x, F + 1.03, z], [x, F + 1.27, z], 0.225, 24); cyl('brass', [x, F + 1.18, z], [x, F + 1.21, z], 0.232, 24);
    cone('steel', x, z, F + 1.27, 0.232, F + 1.3, 0.2, 24); cone('steel', x, z, F + 1.3, 0.2, F + 1.36, 0.08, 24); cyl('frame', [x, F + 1.36, z], [x, F + 1.4, z], 0.025, 8);
    for (const s of [-1, 1]) { K.beam(B('brass'), [x, F + 1.2, z + s * 0.225], [x, F + 1.24, z + s * 0.27], 0.01); K.beam(B('brass'), [x, F + 1.24, z + s * 0.27], [x, F + 1.12, z + s * 0.27], 0.01); }
  }
  bx('maple', -599, F + 0.78, 57.5, -598, F + 0.92, 60.5); for (const [x, z] of [[-598.88, 57.62], [-598.12, 57.62], [-598.88, 60.38], [-598.12, 60.38]]) cyl('maple', [x, F, z], [x, F + 0.78, z], 0.05, 8);
  solid(-599, 57.5, -598, 60.5, F, F + 0.92, { surface: 'wood' });
  // coolers on the north wall, dessert case and its sign on the south wall
  for (let i = 0; i < 3; i++) { const s0 = -601.5 + i * 1.5 - SX0, s1 = s0 + 1.5; fob('frame', fN, s0, s1, 0, 0.7, F, F + 2.0); fpanel('screens', fN, s0 + 0.06, s1 - 0.06, F + 0.12, F + 1.92, 0.705, UV.cooler); }
  solid(-601.5, SZ0, -597, SZ0 + 0.7, F, F + 2.0, { surface: 'metal' });
  sbx('cherry', -601, F, 65.3, -598, F + 0.9, SZ1, { surface: 'wood' }); bx('glass', -600.95, F + 0.9, 65.35, -598.05, F + 1.35, 65.95); bx('granite', -601.02, F + 1.35, 65.3, -597.98, F + 1.38, SZ1);
  for (let i = 0; i < 8; i++) K.box(Bf, -600.7 + i * 0.36, F + 1.0, 65.65, 0.24, 0.1, 0.24, 0, FOOD[(i + 2) % FOOD.length]);
  fob('dwood', fS, -601.05 - SX0, -597.95 - SX0, 0, 0.03, 1.85, 2.15); fpanel('prints', fS, -600.95 - SX0, -598.05 - SX0, 1.87, 2.13, 0.031, UV.sign[4]);
  // menu screens on the bulkhead over the servery opening (facing the nave)
  { const f = frame([NX0, NZ0], [NX0, NZ1], [1, 0]); for (const z of [53.0, 55.4, 57.8]) { const s = z - NZ0; fob('frame', f, s - 0.31, s + 0.31, 0.06, 0.1, 2.74, 3.5); fpanel('screens', f, s - 0.28, s + 0.28, 2.77, 3.47, 0.101, UV.menu); } }

  // ================================================================ lights (8) and fake pools
  const L = [
    [-592, 4.0, 55.4, 22, 18, 0xffdcb0], [-584, 4.5, ZM, 24, 20, 0xffdcb0], [-576.5, 4.5, ZM, 24, 20, 0xffdcb0], [-569.5, 3.0, ZM, 16, 13, 0xffe2bc],
    [-577, 2.2, 43, 18, 16, 0xffe0b8], [-577, 2.2, 67.8, 18, 16, 0xffe0b8], [-600.5, 2.0, 50, 16, 13, 0xfff0dc], [-600.5, 2.0, 60.8, 16, 13, 0xfff0dc],
  ];
  for (const [x, y, z, intensity, distance, color] of L) K.light(x, y, z, { intensity, distance, color });
  for (const x of [-590, -584, -578.3, -572.6]) K.lightPool(x, ZM, 3.0, { y: F + 0.012, color: 0xffd8a8, intensity: 0.12 });
  K.lightPool(-569.3, ZM, 2.4, { y: F + 0.012, color: 0xffd09a, intensity: 0.14 });
  for (const z of [50.5, 55.4, 60.3]) K.lightPool(-601.0, z, 2.2, { y: F + 0.012, color: 0xfff0dc, intensity: 0.12 });

  // ================================================================ shell colliders (the exterior solids keep the volumes above)
  const Wb = { surface: 'brick' }, Wn = { surface: 'brick', noNav: true };
  solid(NX0, HZ0, NX1, HZ1, -2, F, { surface: 'stone' }); solid(NX1, DZ0, -565.25, DZ1, -2, F, { surface: 'stone' });
  solid(-566.84, HZ0, -566.2, NZ0, -2, CA, Wb); solid(-566.74, NZ1, -566.2, HZ1, -2, CA, Wb);
  solid(-566.5, NZ0, -566.2, DZ0, -2, 5.3, Wb); solid(-566.5, DZ1, -566.2, NZ1, -2, 5.3, Wb); solid(-566.5, DZ0, -566.2, DZ1, CA, 5.3, Wn);
  solid(-566.2, 53.5, -565.25, DZ0, -2, 4.8, Wb); solid(-566.2, DZ1, -565.25, 57.3, -2, 4.8, Wb); solid(-566.2, DZ0, -565.25, DZ1, CA, 4.8, Wn);
  solid(-596, HZ0, -566.2, NZ0, CA - 0.22, 5.0, Wn); solid(-596, NZ1, -566.2, HZ1, CA - 0.22, 5.0, Wn); solid(-596, NZ0, NX0, NZ1, CA, 5.0, Wn);
  K.navOpen.push([-563, ZM, -569, ZM, 1.4], [-597, ZM, -588, ZM, 3]);
  K.interior({ x0: NX0, z0: HZ0, x1: NX1, z1: HZ1 }, -0.2, CT + 0.05);
  K.interior({ x0: NX1, z0: DZ0, x1: -565.25, z1: DZ1 }, -0.2, CA + 0.05);
  K.interior({ x0: SX0, z0: SZ0, x1: SX1, z1: SZ1 }, -0.2, CA + 0.05);
}

// ---------------------------------------------------------------- module hook (windsor.js)
/**
 * The Windsor Dining Court ground floor: colliders, interiorBoxes, navOpen and light descriptors now (dry kit, baseY 0: windsor.js
 * is sprawl-lifted and the loader adds the lift to everything it returns), meshes and materials in interior.build().
 * wins: the exterior windows windsor.js placed ({ f: g5 face, c, y0, w, h }), so the interior walls can be cut to match.
 */
export function windsorInterior(wins = []) {
  const W = wins.map(({ f, c, y0, w, h }) => { const a = f.P(c - w / 2, 0, 0), b = f.P(c + w / 2, 0, 0); return { a: [a[0], a[2]], b: [b[0], b[2]], y0, h, n: f.n }; });
  const D = createInterior({ dry: true, baseY: 0, name: 'windsor-interior' });
  plan(D, W);
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  let pump = null;
  return {
    solids, boxes, interiorBoxes, lights, navOpen,
    interior: {
      // show 4: the exterior glass is opaque, so only the open courtyard door shows the rooms (from the courtyard, 45 m)
      anchor: [-584, 55], radius: 120, show: 4, entrances: [[-565.3, 55.4, 1.5]], see: 45,
      build: () => {
        const M = materials(), K = createInterior({ materials: M, meshOnly: true, name: 'windsor-interior' });
        plan(K, W);
        const { tris } = K.finish();
        K.group.userData.tris = tris; pump = todPump(M); pump();
        K.group.traverse((m) => { if (m.isMesh) m.castShadow = false; });
        return { group: K.group };
      },
    },
    update: () => { if (pump) pump(); },
  };
}
