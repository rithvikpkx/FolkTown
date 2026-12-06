// Wiley Dining Court interior (alt/dorms-north, interiors phase): the ground floor behind the bowed west front, entered by the two
//   open bronze door pairs either side of the bow. West: the entrance lobby (cream terrazzo, plaster with a honey wainscot, a
//   coffered slat ceiling with an amber bowl chandelier, two card-swipe podiums) and the bow, five burgundy high-back booths under
//   its tall windows. Centre: the dining hall (Scholer photo 0510-17: a sloped wood-slat ceiling rising from the walls to a flat
//   well on six tall dark columns, brick walls with a stone band, white cylinder-cluster chandeliers, wave carpet under rows of
//   slate tables with honey ladder-back chairs, a cream terrazzo aisle). East: the curved servery (0510-03 / -21: veneer counters
//   with slate tops and sneeze guards, a red soffit fascia with black station letters, amber pendants, lattice wallpaper, menu
//   screens, a pizza oven and a hooded grill), a high counter with stools, a coffee bar and drink coolers in the corners.
//   World x/z, module-local y (exterior grade 0, floor 0.1). Colliders eager (dry kit), meshes lazy (meshOnly kit).
// References: reference/alt/wiley/interior/ (Scholer Corporation project photos 0510-03, -17, -18, -21). Canvas textures + the
//   exterior's brick photo (bricks085, already in the build).
import { CanvasTexture, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { tex as fileTex } from './common.js';
import { currentTod } from '../../env/sky.js';

const F = 0.1, LY = 4.4, WT = 5.3, CT = 10.5, SY = 3.4; // floor, lobby ceiling, hall wall top, well ceiling, servery soffit
const XA = -594.35, XB = -556.15, ZA = -157.55, ZC = -119.65; // hall inner faces
const HX0 = -594.7, HX1 = -555.8, HZ0 = -157.9, HZ1 = -119.3; // hall outer faces (exterior)
const XO = -602.7, XL = -602.4, ZLN = -149.75, ZLS = -125.25, ZLNO = -150.1, ZLSO = -124.9; // lobby: west outer / inner, N / S inner, outer
const OZ0 = -148.6, OZ1 = -126.4; // the lobby's opening into the hall
const IR = [-587.45, -150.65, -562.85, -126.55]; // the flat ceiling well (x0, z0, x1, z1)
const BOW_C = [-571.24, -137.5], BOW_R = 34.6, RI = BOW_R - 0.45, RP = BOW_R - 0.36; // bow circle, inner wall, daylight panes
const ZRN = -146.01, ZRS = -128.31; // bow returns (inner faces)
const DN = [-149.48, -146.98], DS = [-128.04, -125.54], DH = 3.25, DT = 2.55; // door openings (z), head, transom
const CS = [-529.0, -138.6]; // servery arc centre
const AX = (R, z) => CS[0] - Math.sqrt(R * R - (z - CS[1]) ** 2);
const bowX = (z, r = BOW_R) => BOW_C[0] - Math.sqrt(r * r - (z - BOW_C[1]) ** 2);
const STA = [[-147.1, -143.075, 1], [-142.775, -138.75, 0], [-138.45, -134.425, 2], [-134.125, -130.1, 3]]; // DELI, OPEN FLAME, HEARTH, SWEETS (sign rows)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// hall windows (exterior wiley-dining.js spans, y 0.75..3.6, glass 0.24 in from the outer face)
const WIN_N = [[-592.84, -590.2], [-589.19, -586.55], [-563.65, -561.02], [-560.0, -557.37]];
const WIN_S = [[-592.91, -590.27], [-589.26, -586.63], [-563.72, -561.09], [-560.08, -557.44]];
// bow run (exterior): brick 0.95, pier 0.7, 5 x (window 2.27, pier 0.75 / 0.7), brick 0.95, scaled onto z -146.36..-128.66
const BOW = (() => {
  const run = [['brick', 0.95], ['pier', 0.7]]; for (let i = 0; i < 5; i++) { run.push(['win', 2.27]); run.push(['pier', i < 4 ? 0.75 : 0.7]); } run.push(['brick', 0.95]);
  const total = run.reduce((a, r) => a + r[1], 0), k = 17.7 / total; let z = -146.36;
  return run.map(([kind, w]) => { const za = z; z += w * k; return { kind, za, zb: z }; });
})();

// ---------------------------------------------------------------- canvas textures (built lazily, in build())
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const wrap9 = (fn) => { for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) fn(ox, oy); };
function terrazzoTex() { // 1.5 m of terrazzo: a light neutral matrix (tinted per material) with marble chips and fine grit (seamless)
  const r = rng(17), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#e4ded4'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) { const x = r() * 512, y = r() * 512, rad = 40 + r() * 120, col = r() < 0.5 ? 'rgba(200,190,175,.18)' : 'rgba(250,246,238,.2)'; wrap9((ox, oy) => { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, 2 * rad, 2 * rad); }); }
  const pal = ['#8a8178', '#5e5750', '#b8a890', '#f4efe6', '#9a7a5a', '#3a3632', '#c9b79a', '#7a6a5c'];
  for (let i = 0; i < 2600; i++) {
    const x = r() * 512, y = r() * 512, s = 1.5 + r() * (r() < 0.12 ? 9 : 4), col = pal[(r() * pal.length) | 0], n = 5, a0 = r() * 6.3;
    wrap9((ox, oy) => { if (x + ox < -12 || x + ox > 524 || y + oy < -12 || y + oy > 524) return; g.fillStyle = col; g.beginPath(); for (let k = 0; k < n; k++) { const a = a0 + (k / n) * 6.283, rr = s * (0.6 + 0.4 * Math.sin(k * 2.3 + i)); g.lineTo(x + ox + Math.cos(a) * rr, y + oy + Math.sin(a) * rr); } g.fill(); });
  }
  return tex(c, 1 / 1.5, 1 / 1.5);
}
function carpetTex() { // 2 m of the hall carpet: brown field, rust / gold / teal waves (seamless: whole periods across, rows dividing 512)
  const r = rng(29), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#6a4630'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,24,14,.18)' : 'rgba(150,110,80,.14)'; g.fillRect(r() * 512, r() * 512, 2, 2); }
  const rows = [['#8a3a22', 10, 2, 22], ['#c08a3a', 5, 3, 14], ['#3f6464', 4, 2, 30], ['#a85a2c', 7, 1, 18]];
  for (let row = 0; row < 8; row++) for (const [col, lw, k, amp] of rows) {
    const y0 = row * 64 + rows.indexOf(rows.find((q) => q[0] === col)) * 14;
    for (const oy of [-512, 0, 512]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (let x = 0; x <= 512; x += 4) g.lineTo(x, y0 + oy + amp * Math.sin((x / 512) * 6.2832 * k + row)); g.stroke(); }
  }
  return tex(c, 1 / 2, 1 / 2);
}
function slatTex() { // 1 m of wood slats: ten 10 cm slats (vertical in uv) with dark reveals, grain along v
  const r = rng(41), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#24160c'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10; i++) {
    const x = i * 51.2 + 3, w = 45, v = 0.85 + r() * 0.3; g.fillStyle = `rgb(${Math.min(255, 196 * v) | 0},${140 * v | 0},${84 * v | 0})`; g.fillRect(x, 0, w, 512);
    for (let k = 0; k < 40; k++) { g.fillStyle = r() < 0.5 ? 'rgba(90,50,20,.18)' : 'rgba(240,200,140,.12)'; const gx = x + r() * w; g.fillRect(gx, 0, 1 + r() * 2, 512); }
    const gl = g.createLinearGradient(x, 0, x + w, 0); gl.addColorStop(0, 'rgba(0,0,0,.18)'); gl.addColorStop(0.3, 'rgba(255,230,190,.08)'); gl.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = gl; g.fillRect(x, 0, w, 512);
  }
  return tex(c);
}
// atlas 1024 x 512: station signs, paintings, menus, swipe screen, cooler, lattice wallpaper, grill backsplash, the court's name
const AW = 1024, AH = 512, auv = (x0, y0, x1, y1) => { const u0 = x0 / AW, u1 = x1 / AW, v1 = 1 - y0 / AH, v0 = 1 - y1 / AH; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
const SIGNS = ['OPEN FLAME', 'DELI', 'HEARTH', 'SWEETS', 'CAFFE ORIGINS'];
const UV = {
  sign: SIGNS.map((_, i) => auv(2, i * 56 + 2, 510, i * 56 + 54)), art: [0, 1, 2].map((i) => auv(514 + i * 128, 2, 638 + i * 128, 158)),
  menu: auv(898, 2, 1022, 158), swipe: auv(898, 162, 1022, 238), cooler: auv(898, 242, 1022, 510), lattice: auv(2, 290, 254, 510),
  splash: auv(258, 290, 510, 414), name: auv(514, 322, 894, 382), oven: auv(258, 418, 510, 510),
};
function atlasTex() {
  const r = rng(73), c = cv(AW, AH), g = c.getContext('2d'); g.fillStyle = '#141414'; g.fillRect(0, 0, AW, AH);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // station signs: black letters on the red fascia (photos)
  SIGNS.forEach((s, i) => { g.fillStyle = '#a3201e'; g.fillRect(0, i * 56, 512, 56); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, i * 56, 512, 6); g.fillStyle = '#111'; g.font = 'bold 40px Helvetica, Arial, sans-serif'; g.fillText(s, 256, i * 56 + 30); });
  // three paintings: warm abstract fields (lobby and hall walls)
  const pal = [['#c27a3a', '#e8c070', '#7a3a22', '#f2e2c0'], ['#3f6a72', '#d8c49a', '#9a4a2a', '#e8dcc0'], ['#8a2a22', '#e0a050', '#2e3a44', '#f0e6d0']];
  pal.forEach((p, i) => { const x0 = 512 + i * 128; g.fillStyle = p[3]; g.fillRect(x0, 0, 128, 160); for (let k = 0; k < 9; k++) { g.fillStyle = p[(r() * 3) | 0]; g.globalAlpha = 0.55 + r() * 0.4; if (r() < 0.5) g.fillRect(x0 + 8 + r() * 80, 8 + r() * 110, 20 + r() * 50, 12 + r() * 50); else { g.beginPath(); g.arc(x0 + 20 + r() * 88, 20 + r() * 120, 8 + r() * 26, 0, 7); g.fill(); } } g.globalAlpha = 1; g.strokeStyle = '#3a2a1a'; g.lineWidth = 4; g.strokeRect(x0 + 2, 2, 124, 156); });
  // menu screen: dark board, coloured headers, item lines and prices
  g.fillStyle = '#16181c'; g.fillRect(896, 0, 128, 160); g.fillStyle = '#c8202a'; g.fillRect(900, 6, 120, 16); g.fillStyle = '#fff'; g.font = 'bold 12px Helvetica, Arial, sans-serif'; g.fillText("TODAY'S MENU", 960, 15);
  for (let k = 0; k < 9; k++) { const y = 32 + k * 13; g.fillStyle = k % 4 === 0 ? '#f0b030' : '#e8e8e8'; g.fillRect(904, y, 50 + r() * 30, 4); if (k % 4) { g.fillStyle = '#9ad06a'; g.fillRect(1002, y, 14, 4); } }
  g.fillStyle = '#e0a040'; g.beginPath(); g.arc(1000, 140, 12, 0, 7); g.fill();
  // card-swipe screen
  g.fillStyle = '#0e2a3a'; g.fillRect(896, 160, 128, 80); g.fillStyle = '#c9a43a'; g.fillRect(900, 166, 120, 12); g.fillStyle = '#fff'; g.font = 'bold 13px Helvetica, Arial, sans-serif'; g.fillText('SWIPE CARD', 960, 200); g.fillStyle = '#5ad25a'; g.fillRect(940, 216, 40, 10);
  // drink cooler: glass door, shelves of bottles, a lit header
  g.fillStyle = '#1a1c20'; g.fillRect(896, 240, 128, 272); g.fillStyle = '#e8eef2'; g.fillRect(902, 246, 116, 18); g.fillStyle = '#1a4a8a'; g.font = 'bold 13px Helvetica, Arial, sans-serif'; g.fillText('COLD DRINKS', 960, 256);
  for (let row = 0; row < 6; row++) { g.fillStyle = '#9aa0a6'; g.fillRect(902, 304 + row * 34, 116, 3); for (let k = 0; k < 8; k++) { g.fillStyle = ['#d23a2a', '#f0c030', '#3a6ad2', '#2a9a4a', '#e86a20', '#f2f2f2', '#8a3ad2'][(r() * 7) | 0]; g.fillRect(905 + k * 14, 276 + row * 34, 10, 26); g.fillRect(908 + k * 14, 270 + row * 34, 4, 7); } }
  const gl = g.createLinearGradient(902, 0, 1018, 0); gl.addColorStop(0, 'rgba(255,255,255,.16)'); gl.addColorStop(0.4, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(255,255,255,.1)'); g.fillStyle = gl; g.fillRect(902, 266, 116, 240);
  // lattice wallpaper: cream trellis on warm gold (servery back wall)
  g.fillStyle = '#c8963e'; g.fillRect(0, 288, 256, 224); g.strokeStyle = '#f2e2b8'; g.lineWidth = 3;
  for (let k = -8; k < 16; k++) { g.beginPath(); g.moveTo(k * 28, 288); g.lineTo(k * 28 + 224, 512); g.stroke(); g.beginPath(); g.moveTo(k * 28 + 224, 288); g.lineTo(k * 28, 512); g.stroke(); }
  for (let i = 0; i < 10; i++) for (let j = 0; j < 9; j++) { g.fillStyle = '#8a5a22'; g.beginPath(); g.arc(i * 28 + 14, 288 + j * 28, 3, 0, 7); g.fill(); }
  // grill backsplash: orange glazed tile with dark grout
  g.fillStyle = '#3a1a0a'; g.fillRect(256, 288, 256, 128); for (let i = 0; i < 16; i++) for (let j = 0; j < 8; j++) { const v = 0.85 + r() * 0.25; g.fillStyle = `rgb(${Math.min(255, 226 * v) | 0},${108 * v | 0},${34 * v | 0})`; g.fillRect(258 + i * 16, 290 + j * 16, 14, 14); g.fillStyle = 'rgba(255,230,190,.25)'; g.fillRect(259 + i * 16, 291 + j * 16, 6, 3); }
  // the court's name: gold letters on dark walnut
  g.fillStyle = '#2a1a10'; g.fillRect(512, 320, 384, 64); g.fillStyle = '#d8b062'; g.font = 'bold 34px Georgia, serif'; g.shadowColor = '#000'; g.shadowBlur = 4; g.fillText('WILEY DINING COURT', 704, 353); g.shadowBlur = 0;
  // pizza oven face: red tile with an arched mouth glowing with embers
  g.fillStyle = '#7a1c16'; g.fillRect(256, 416, 256, 96); for (let i = 0; i < 2000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,10,6,.25)' : 'rgba(200,80,60,.18)'; g.fillRect(256 + r() * 256, 416 + r() * 96, 3, 3); }
  const og = g.createRadialGradient(384, 500, 4, 384, 500, 70); og.addColorStop(0, '#fff0a0'); og.addColorStop(0.4, '#ff8a20'); og.addColorStop(1, '#3a0c04'); g.fillStyle = og; g.beginPath(); g.moveTo(320, 506); g.lineTo(320, 470); g.arc(384, 470, 64, Math.PI, 0); g.lineTo(448, 506); g.fill();
  const t = tex(c); t.wrapS = t.wrapT = 1001; t.anisotropy = 4; return t;
}

/** materials, keyed for the kit (only called in build()) */
// world: each canvas painted once (interior.warm paints them one per slice while the camera approaches)
const TEXW = [terrazzoTex, slatTex, atlasTex, carpetTex];
const TEXC = new Map(), tx = (f) => { if (!TEXC.has(f)) TEXC.set(f, f()); return TEXC.get(f); };
function materials() {
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const glow = (color, map, k = 1) => std({ color: 0x000000, emissive: color, emissiveIntensity: k, emissiveMap: map || null, roughness: 0.9 });
  const glass = std({ color: 0xd6e4ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }); glass.userData.clearGlass = true;
  const tz = tx(terrazzoTex), st = tx(slatTex), at = tx(atlasTex);
  const brick = fileTex('hifi/g5-farwest/bricks085-c.jpg'); brick.wrapS = brick.wrapT = RepeatWrapping; brick.repeat.set(1 / 1.9, 1 / 0.95);
  const M = {
    terrC: std({ map: tz, color: 0xf2e6cf, roughness: 0.3, metalness: 0.05 }), terrD: std({ map: tz, color: 0x6e6a66, roughness: 0.34, metalness: 0.05 }),
    carpet: std({ map: tx(carpetTex), roughness: 1 }), slat: std({ map: st, color: 0xfad6ac, roughness: 0.7 }), veneer: std({ map: st, color: 0xf4c48a, roughness: 0.45 }), barwood: std({ map: st, color: 0x7a4a2c, roughness: 0.38 }), cherry: std({ map: st, color: 0x9a3e26, roughness: 0.4 }),
    plaster: std({ color: 0xe8dcc4, roughness: 0.92 }), ceil: std({ color: 0xece2cc, roughness: 0.95 }), brick: std({ map: brick, color: 0xe0a08c, roughness: 0.88 }),
    stone: std({ color: 0xdcd0b8, roughness: 0.8 }), dwood: std({ color: 0x3a2416, roughness: 0.55 }), woodc: std({ color: 0xc89058, roughness: 0.42 }),
    slate: std({ color: 0x3a3c3e, roughness: 0.35 }), red: std({ color: 0xa3201e, roughness: 0.55 }), lime: std({ color: 0x9ab83a, roughness: 0.55 }),
    frame: std({ color: 0x18181a, roughness: 0.5, metalness: 0.3 }), steel: std({ color: 0xb4b8bc, roughness: 0.3, metalness: 0.75 }), glass,
    light: glow(0xfff4e0, null, 1.7), day: glow(0xdfe9f2, null, 1), amber: glow(0xffa040, null, 1.5), prints: std({ map: at, roughness: 0.5 }),
    screens: glow(0xffffff, at, 1.0), seat: std({ color: 0xe8d8b0, roughness: 0.7 }), fabric: std({ color: 0xc9a46e, roughness: 0.9 }),
    seatRed: std({ color: 0x6a1a22, roughness: 0.8 }), reveal: std({ color: 0xeee2ca, roughness: 0.9 }), brass: std({ color: 0xc9a050, roughness: 0.35, metalness: 0.7 }),
    food: std({ vertexColors: true, roughness: 0.6 }),
  };
  M.screens.color.set(0x111111); M.screens.map = at;
  M.slat.color.setRGB(1.35, 1.1, 0.88); // linear gain > 1: a lighter honey ceiling from the shared slat map
  for (const [k, m] of Object.entries(M)) { m.name = 'wiley_' + k; if (k !== 'glass' && k !== 'light') m.userData.interior = true; }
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
function* plan(K) { // world: a generator (yields between sections), so the mesh pass is built ~6 ms a frame
  const PI = Math.PI, B = (k) => K.buf(k), R = rng(97);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const bx = (k, x0, y0, z0, x1, y1, z1) => K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0);
  const solid = (x0, z0, x1, z1, y0, y1, o = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);
  const sbx = (k, x0, y0, z0, x1, y1, z1, o) => { bx(k, x0, y0, z0, x1, y1, z1); solid(x0, z0, x1, z1, y0, y1, o); };
  const hplane = (k, x0, z0, x1, z1, y, down) => qn(B(k), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const lineH = (k, ax0, az, bx0, bz, y, w) => { const L = Math.hypot(bx0 - ax0, bz - az) || 1, nx = (-(bz - az) / L) * w / 2, nz = ((bx0 - ax0) / L) * w / 2; qn(B(k), [ax0 + nx, y, az + nz], [bx0 + nx, y, bz + nz], [bx0 - nx, y, bz - nz], [ax0 - nx, y, az - nz], [0, 1, 0], [[ax0, az], [bx0, bz], [bx0, bz + w], [ax0, az + w]]); };
  const rectLine = (k, x0, z0, x1, z1, y, w) => { lineH(k, x0, z0 + w / 2, x1, z0 + w / 2, y, w); lineH(k, x0, z1 - w / 2, x1, z1 - w / 2, y, w); lineH(k, x0 + w / 2, z0 + w, x0 + w / 2, z1 - w, y, w); lineH(k, x1 - w / 2, z0 + w, x1 - w / 2, z1 - w, y, w); };
  function disc(k, x, y, z, rad, down, n = 12) { const Bk = B(k); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI; qn(Bk, [x, y, z], [x + Math.sin(t0) * rad, y, z + Math.cos(t0) * rad], [x + Math.sin(t1) * rad, y, z + Math.cos(t1) * rad], [x, y, z], [0, down ? -1 : 1, 0]); } }
  function cone(k, x, z, ya, ra, yb, rb, n = 10) { const Bk = B(k); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2; qn(Bk, [x + Math.sin(t0) * ra, ya, z + Math.cos(t0) * ra], [x + Math.sin(t1) * ra, ya, z + Math.cos(t1) * ra], [x + Math.sin(t1) * rb, yb, z + Math.cos(t1) * rb], [x + Math.sin(t0) * rb, yb, z + Math.cos(t0) * rb], [Math.sin(tm), 0.4, Math.cos(tm)]); } }
  function cyl(k, a, b, rad, n = 8) { // n-sided capped cylinder from a to b
    const d = sub(b, a), L = Math.hypot(...d); if (L < 1e-4) return; const u = d.map((v) => v / L);
    let e1 = crs(u, Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]); const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1); const e2 = crs(u, e1), Bk = B(k);
    const at = (o, t) => { const cs = Math.cos(t) * rad, sn = Math.sin(t) * rad; return [o[0] + e1[0] * cs + e2[0] * sn, o[1] + e1[1] * cs + e2[1] * sn, o[2] + e1[2] * cs + e2[2] * sn]; };
    for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2, nr = [0, 1, 2].map((j) => e1[j] * Math.cos(tm) + e2[j] * Math.sin(tm));
      qn(Bk, at(a, t0), at(a, t1), at(b, t1), at(b, t0), nr); qn(Bk, a, at(a, t0), at(a, t1), a, u.map((v) => -v)); qn(Bk, b, at(b, t0), at(b, t1), b, u); }
  }
  // wall frame from a to b ([x, z]); n: unit normal into the room. P(s, y, o): s along a->b, o along n
  const frame = (a, b, nHint) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let n = [-d[1], d[0]]; if (n[0] * nHint[0] + n[1] * nHint[1] < 0) n = [d[1], -d[0]];
    return { L, d, n, N: [n[0], 0, n[1]], D: [d[0], 0, d[1]], P: (s, y, o = 0) => [a[0] + d[0] * s + n[0] * o, y, a[1] + d[1] * s + n[1] * o] };
  };
  const fq = (k, f, s0, s1, y0, y1, o = 0, uvs) => qn(B(k), f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), f.N, uvs || [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
  // picture quad on a frame (atlas uvs [bottom-left, bottom-right, top-right, top-left] as seen from the room)
  const fpanel = (k, f, s0, s1, y0, y1, o, uvs) => { const right = f.d[0] * f.n[1] - f.d[1] * f.n[0] > 0, [l, r] = right ? [s0, s1] : [s1, s0]; qn(B(k), f.P(l, y0, o), f.P(r, y0, o), f.P(r, y1, o), f.P(l, y1, o), f.N, uvs); };
  const fbox = (k, f, s0, s1, y0, y1, o0, o1) => { const p = [f.P(s0, 0, o0), f.P(s1, 0, o0), f.P(s1, 0, o1), f.P(s0, 0, o1)]; const xs = p.map((q) => q[0]), zs = p.map((q) => q[2]); bx(k, Math.min(...xs), y0, Math.min(...zs), Math.max(...xs), y1, Math.max(...zs)); }; // axis-aligned frames only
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
  // window in a frame: plaster reveals from the face to the pane plane (o = -dp), stone sill, daylight pane, bronze mullion + transom
  function win(f, u0, u1, y0, y1, dp, ty) {
    for (const [uu, sg] of [[u0, 1], [u1, -1]]) qn(B('reveal'), f.P(uu, y0, 0), f.P(uu, y0, -dp), f.P(uu, y1, -dp), f.P(uu, y1, 0), f.D.map((v) => v * sg));
    qn(B('reveal'), f.P(u0, y1, 0), f.P(u1, y1, 0), f.P(u1, y1, -dp), f.P(u0, y1, -dp), [0, -1, 0]);
    const a = f.P(u0 - 0.06, 0, -dp), b = f.P(u1 + 0.06, 0, 0.05); bx('stone', Math.min(a[0], b[0]), y0 - 0.04, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y0, Math.max(a[2], b[2]));
    fq('day', f, u0, u1, y0, y1, -dp);
    const um = (u0 + u1) / 2, o1 = -dp + 0.04;
    K.beam(B('frame'), f.P(um, y0, o1 - 0.02), f.P(um, y1, o1 - 0.02), 0.05);
    K.beam(B('frame'), f.P(u0, ty, o1 - 0.02), f.P(u1, ty, o1 - 0.02), 0.05);
    for (const uu of [u0 + 0.03, u1 - 0.03]) K.beam(B('frame'), f.P(uu, y0, o1 - 0.02), f.P(uu, y1, o1 - 0.02), 0.05);
  }
  // closed door on a frame (leaf, frame, push plate)
  function door(f, u0, u1, h, leaf = 'woodc', o = 0) {
    const L = (s0, s1, y0, y1, a, b, k) => { const p = f.P(s0, 0, o + a), q = f.P(s1, 0, o + b); bx(k, Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2])); };
    L(u0, u1, F, F + h, 0, 0.04, leaf);
    L(u0 - 0.07, u0, F, F + h + 0.07, 0, 0.06, 'dwood'); L(u1, u1 + 0.07, F, F + h + 0.07, 0, 0.06, 'dwood'); L(u0 - 0.07, u1 + 0.07, F + h, F + h + 0.07, 0, 0.06, 'dwood');
    L(u1 - 0.2, u1 - 0.1, F + 0.95, F + 1.3, 0.04, 0.06, 'steel');
  }

  // ================================================================ dining hall: floor
  hplane('terrC', XA, ZA, XB, ZC, F);
  const CARPET = [[-592.6, -156.0, -568.0, -141.4], [-592.6, -135.8, -568.0, -121.2]];
  for (const [x0, z0, x1, z1] of CARPET) {
    hplane('carpet', x0, z0, x1, z1, F + 0.006);
    rectLine('terrD', x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, F + 0.002, 0.3);
    rectLine('brass', x0 - 0.33, z0 - 0.33, x1 + 0.33, z1 + 0.33, F + 0.003, 0.03);
  }
  yield;
  // aisle: a wide dark inlay band with brass edges, light medallions with a brass ring and a dark eye
  lineH('terrD', XA + 0.2, -138.6, -566.0, -138.6, F + 0.002, 1.3);
  for (const z of [-139.27, -137.93]) lineH('brass', XA + 0.2, z, -566.0, z, F + 0.003, 0.035);
  for (let x = -590.0; x < -567; x += 4.0) { disc('brass', x, F + 0.0035, -138.6, 0.5, false, 20); disc('terrC', x, F + 0.004, -138.6, 0.45, false, 20); disc('terrD', x, F + 0.0045, -138.6, 0.16, false, 12); }
  yield;
  // servery floor: a dark terrazzo arc band and a brass line in front of the counters
  const arcH = (k, R0, R1, z0, z1, y, down, n) => {
    n = n ?? Math.max(2, Math.ceil(Math.abs(z1 - z0) / 0.6)); const Bk = B(k);
    for (let i = 0; i < n; i++) { const za = z0 + ((z1 - z0) * i) / n, zb = z0 + ((z1 - z0) * (i + 1)) / n, p = [[AX(R0, za), za], [AX(R0, zb), zb], [AX(R1, zb), zb], [AX(R1, za), za]]; qn(Bk, ...p.map(([x, z]) => [x, y, z]), [0, down ? -1 : 1, 0], p); }
  };
  const arcV = (k, Rr, z0, z1, y0, y1, out = true, uvf) => {
    const n = Math.max(2, Math.ceil(Math.abs(z1 - z0) / 0.6)), Bk = B(k);
    for (let i = 0; i < n; i++) {
      const za = z0 + ((z1 - z0) * i) / n, zb = z0 + ((z1 - z0) * (i + 1)) / n, xa = AX(Rr, za), xb = AX(Rr, zb), zm = (za + zb) / 2, xm = AX(Rr, zm), sg = out ? 1 : -1;
      qn(Bk, [xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za], [(xm - CS[0]) * sg, 0, (zm - CS[1]) * sg], uvf ? uvf(za, zb) : [[za, y0], [zb, y0], [zb, y1], [za, y1]]);
    }
  };
  const arcCap = (k, z, R0, R1, y0, y1, sg) => qn(B(k), [AX(R0, z), y0, z], [AX(R1, z), y0, z], [AX(R1, z), y1, z], [AX(R0, z), y1, z], [0, 0, sg]);
  const arcSolid = (R0, R1, z0, z1, y0, y1, surface, n) => { n = n ?? Math.max(1, Math.ceil(Math.abs(z1 - z0) / 2.2)); for (let i = 0; i < n; i++) { const za = z0 + ((z1 - z0) * i) / n, zb = z0 + ((z1 - z0) * (i + 1)) / n; K.collide([[AX(R0, za), za], [AX(R0, zb), zb], [AX(R1, zb), zb], [AX(R1, za), za]], y0, y1, { surface }); } };
  const radial = (Rr, z) => { const x = AX(Rr, z), l = Math.hypot(x - CS[0], z - CS[1]); return [(x - CS[0]) / l, (z - CS[1]) / l]; }; // unit, pointing west (away from CS)
  arcH('terrD', 33.6, 34.4, -152.4, -124.8, F + 0.002, false);
  for (let i = 0, n = 46; i < n; i++) { const za = -152.4 + (27.6 * i) / n, zb = -152.4 + (27.6 * (i + 1)) / n; lineH('brass', AX(35.2, za), za, AX(35.2, zb), zb, F + 0.003, 0.04); }

  yield;
  // ================================================================ dining hall: walls
  const WN = frame([XA, ZA], [XB, ZA], [0, 1]), WS = frame([XA, ZC], [XB, ZC], [0, -1]);
  const WWn = frame([XA, ZA], [XA, OZ0], [1, 0]), WWs = frame([XA, OZ1], [XA, ZC], [1, 0]), WE = frame([XB, ZA], [XB, ZC], [-1, 0]);
  const brickWall = (f, s0, s1, holes = []) => { face('brick', f, s0, s1, F, 3.95, holes); face('stone', f, s0, s1, 3.95, 4.15, holes); face('plaster', f, s0, s1, 4.15, WT, holes); fbox('stone', f, s0, s1, 3.95, 4.15, 0, 0.04); fbox('dwood', f, s0, s1, F, F + 0.12, 0, 0.015); };
  for (const [f, list, z0] of [[WN, WIN_N, ZA], [WS, WIN_S, ZC]]) {
    const holes = list.map(([a, b]) => ({ u0: a - XA, u1: b - XA, y0: 0.75, y1: 3.6 }));
    brickWall(f, 0, f.L, holes);
    const dp = Math.abs((z0 === ZA ? -157.62 : -119.58) - z0);
    for (const h of holes) win(f, h.u0, h.u1, h.y0, h.y1, dp, 2.98);
  }
  brickWall(WWn, 0, WWn.L); brickWall(WWs, 0, WWs.L);
  face('plaster', frame([XA, OZ0], [XA, OZ1], [1, 0]), 0, OZ1 - OZ0, LY, WT); // header over the lobby opening (hall side)
  face('plaster', WE, 0, WE.L, F, WT); fbox('dwood', WE, 0, WE.L, F, F + 0.12, 0, 0.015);
  yield;
  // restroom doors (to the pavilions) with signs; steel double doors to the kitchen
  for (const z of [-153.2, -122.9]) { const f = frame([XA, z - 0.5], [XA, z + 0.5], [1, 0]); door(f, 0, 1.0, 2.2, 'woodc'); fpanel('frame', f, 0.2, 0.8, F + 2.45, F + 2.75, 0.02, undefined); }
  for (const [z0, z1] of [[-151.6, -150.0], [-127.2, -125.6]]) {
    const f = frame([XB, z0], [XB, z1], [-1, 0]); door(f, 0, 0.8, 2.3, 'steel'); door(f, 0.8, 1.6, 2.3, 'steel');
    for (const s of [0.4, 1.2]) { const p = f.P(s, 0, 0.045); cyl('frame', [p[0], F + 1.55, p[2]], [p[0] - 0.005, F + 1.55, p[2]], 0.16, 12); }
  }
  yield;
  // paintings on the closed gable bays (north and south walls between the windows)
  [[-580.5, 0], [-575.15, 1], [-569.8, 2]].forEach(([x, i]) => { for (const [f, sg] of [[WN, 1], [WS, -1]]) { const s = x - XA, zf = sg > 0 ? ZA : ZC; bx('dwood', x - 0.85, F + 1.5, Math.min(zf, zf + sg * 0.05), x + 0.85, F + 3.1, Math.max(zf, zf + sg * 0.05)); fpanel('prints', f, s - 0.78, s + 0.78, F + 1.57, F + 3.03, 0.055, UV.art[(i + (sg < 0 ? 1 : 0)) % 3]); } });

  yield;
  // ================================================================ dining hall: sloped slat ceiling, the well, columns
  {
    const [x0, z0, x1, z1] = IR, slN = Math.hypot(z0 - ZA, CT - WT), slS = Math.hypot(ZC - z1, CT - WT), slW = Math.hypot(x0 - XA, CT - WT), slE = Math.hypot(XB - x1, CT - WT);
    const Bk = B('slat');
    qn(Bk, [XA, WT, ZA], [XB, WT, ZA], [x1, CT, z0], [x0, CT, z0], [0, -1, 0.75], [[XA, 0], [XB, 0], [x1, slN], [x0, slN]]);
    qn(Bk, [XA, WT, ZC], [XB, WT, ZC], [x1, CT, z1], [x0, CT, z1], [0, -1, -0.75], [[XA, 0], [XB, 0], [x1, slS], [x0, slS]]);
    qn(Bk, [XA, WT, ZA], [XA, WT, ZC], [x0, CT, z1], [x0, CT, z0], [0.75, -1, 0], [[ZA, 0], [ZC, 0], [z1, slW], [z0, slW]]);
    qn(Bk, [XB, WT, ZA], [XB, WT, ZC], [x1, CT, z1], [x1, CT, z0], [-0.75, -1, 0], [[ZA, 0], [ZC, 0], [z1, slE], [z0, slE]]);
    hplane('slat', x0, z0, x1, z1, CT, true);
    // dark beams: the well's ring, the hips, cross beams, an eave beam on the walls
    for (const [a, b] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) K.beam(B('dwood'), [a[0], CT - 0.2, a[1]], [b[0], CT - 0.2, b[1]], 0.28);
    for (const [c, w] of [[[XA, ZA], [x0, z0]], [[XB, ZA], [x1, z0]], [[XB, ZC], [x1, z1]], [[XA, ZC], [x0, z1]]]) K.beam(B('dwood'), [c[0], WT - 0.1, c[1]], [w[0], CT - 0.15, w[1]], 0.24);
    for (const x of [-581.3, -575.15, -569.0]) K.beam(B('dwood'), [x, CT - 0.15, z0], [x, CT - 0.15, z1], 0.18);
    K.beam(B('dwood'), [x0, CT - 0.15, -138.6], [x1, CT - 0.15, -138.6], 0.18);
    for (const [a, b] of [[[XA, ZA], [XB, ZA]], [[XB, ZA], [XB, ZC]], [[XB, ZC], [XA, ZC]], [[XA, ZC], [XA, ZA]]]) K.beam(B('dwood'), [a[0], WT - 0.12, a[1]], [b[0], WT - 0.12, b[1]], 0.18);
    // downlights in the slope bands
    for (let x = -590; x < -558; x += 4) for (const z of [-154.6, -122.6]) disc('light', x, WT + 5.2 * (Math.abs(z - (z < -138 ? ZA : ZC)) / 6.9) - 0.03, z, 0.1, true, 8);
    for (let z = -150; z < -126; z += 4) disc('light', -590.9, WT + 5.2 * (3.45 / 6.9) - 0.03, z, 0.1, true, 8);
    for (let x = -584; x < -564; x += 4) for (let z = -147.5; z < -127; z += 4) disc('light', x, CT - 0.01, z, 0.12, true, 8);
  }
  for (const [x, z] of [[IR[0], IR[1]], [IR[2], IR[1]], [IR[0], IR[3]], [IR[2], IR[3]], [-575.15, IR[1]], [-575.15, IR[3]]]) {
    K.column(x, z, { r: 0.32, y0: F, y1: CT - 0.2, mat: 'dwood', seg: 16, surface: 'wood' });
    cyl('stone', [x, F, z], [x, F + 0.35, z], 0.4, 16); cyl('dwood', [x, 3.95, z], [x, 4.15, z], 0.38, 16);
  }
  yield;
  // white cylinder-cluster chandeliers on long rods
  const ceilY = (x, z) => Math.min(CT, WT + 5.2 * Math.min((x - XA) / 6.9, (XB - x) / 6.7, (z - ZA) / 6.9, (ZC - z) / 6.9));
  for (const [x, z] of [[-589.5, -153], [-581.5, -153], [-573.5, -153], [-589.5, -124.2], [-581.5, -124.2], [-573.5, -124.2], [-585, -138.6], [-575, -138.6]]) {
    const top = ceilY(x, z); K.beam(B('frame'), [x, top, z], [x, 4.95, z], 0.025); cyl('frame', [x, 4.9, z], [x, 4.98, z], 0.5, 12);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI, cx = x + Math.sin(a) * 0.42, cz = z + Math.cos(a) * 0.42, yb = 4.25 + (i % 2) * 0.12; K.beam(B('frame'), [cx, 4.9, cz], [cx, yb + 0.4, cz], 0.012); cyl('light', [cx, yb, cz], [cx, yb + 0.42, cz], 0.075, 8); }
    cyl('light', [x, 4.05, z], [x, 4.6, z], 0.09, 8);
  }

  yield;
  // ================================================================ dining hall: tables and chairs
  yield;
  // honey ladder-back chair facing local +v (yaw ry)
  function chair(x, z, ry) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    const B3 = (k, u, y, v, sw, sh, sd) => { const q = at(u, v); K.box(B(k), q[0], F + y, q[1], sw, sh, sd, ry); };
    B3('woodc', 0, 0.46, 0.0, 0.44, 0.05, 0.42);
    for (const [u, v] of [[-0.19, 0.18], [0.19, 0.18]]) { const q = at(u, v); K.beam(B('woodc'), [q[0], F, q[1]], [q[0], F + 0.44, q[1]], 0.035); }
    for (const u of [-0.19, 0.19]) { const q = at(u, -0.19); K.beam(B('woodc'), [q[0], F, q[1]], [q[0], F + 0.98, q[1]], 0.035); }
    for (const y of [0.64, 0.77, 0.9]) B3('woodc', 0, y, -0.19, 0.36, 0.055, 0.02);
  }
  function dtable(x, z, round) {
    const y = F + 0.74, rt = round ? 0.5 : 0.43;
    if (round) { const n = 16; disc('slate', x, y, z, rt, false, n); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI; qn(B('woodc'), [x + Math.sin(t0) * rt, y - 0.04, z + Math.cos(t0) * rt], [x + Math.sin(t1) * rt, y - 0.04, z + Math.cos(t1) * rt], [x + Math.sin(t1) * rt, y, z + Math.cos(t1) * rt], [x + Math.sin(t0) * rt, y, z + Math.cos(t0) * rt], [Math.sin((t0 + t1) / 2), 0, Math.cos((t0 + t1) / 2)]); } }
    else { bx('slate', x - rt, y - 0.015, z - rt, x + rt, y, z + rt); bx('woodc', x - rt - 0.01, y - 0.045, z - rt - 0.01, x + rt + 0.01, y - 0.015, z + rt + 0.01); }
    K.beam(B('frame'), [x, F, z], [x, y - 0.04, z], 0.08);
    bx('frame', x - 0.3, F, z - 0.04, x + 0.3, F + 0.04, z + 0.04); bx('frame', x - 0.04, F, z - 0.3, x + 0.04, F + 0.04, z + 0.3);
    const a0 = round ? PI / 4 : 0;
    for (let k = 0; k < 4; k++) { const a = a0 + (k * PI) / 2 + (R() - 0.5) * 0.12, d = rt + 0.3 + R() * 0.08; chair(x + Math.sin(a) * d, z + Math.cos(a) * d, a + PI + (R() - 0.5) * 0.2); }
    K.collide(round ? [...Array(8)].map((_, i) => [x + Math.sin((i * PI) / 4) * rt, z + Math.cos((i * PI) / 4) * rt]) : [[x - rt, z - rt], [x + rt, z - rt], [x + rt, z + rt], [x - rt, z + rt]], F, y + 0.02, { surface: 'wood' });
  }
  const COLS = [[IR[0], IR[1]], [IR[2], IR[1]], [IR[0], IR[3]], [IR[2], IR[3]], [-575.15, IR[1]], [-575.15, IR[3]]];
  for (const sg of [1, -1]) for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
    const x = -591 + 3.1 * i, z0 = -154.5 + 3.2 * j, z = sg > 0 ? z0 : -277.2 - z0;
    if (COLS.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 1.8)) continue;
    dtable(x, z, (i + j) % 2 === 0);
  }

  yield;
  // ================================================================ servery: counters, soffit, back wall
  const Z0 = STA[0][0], Z1 = STA[3][1];
  arcV('veneer', 31.5, Z0, Z1, F + 0.12, F + 0.88); arcV('frame', 31.44, Z0, Z1, F, F + 0.12); arcV('steel', 30.7, Z0, Z1, F, F + 0.88, false);
  arcH('slate', 30.62, 31.66, Z0, Z1, F + 0.92, false); arcV('slate', 31.66, Z0, Z1, F + 0.88, F + 0.92); arcH('slate', 31.5, 31.66, Z0, Z1, F + 0.88, true);
  for (const [z, sg] of [[Z0, -1], [Z1, 1]]) { arcCap('veneer', z, 30.7, 31.5, F, F + 0.88, sg); arcCap('slate', z, 30.62, 31.66, F + 0.88, F + 0.92, sg); }
  arcH('steel', 31.66, 32.0, Z0, Z1, F + 0.8, false); arcV('steel', 32.0, Z0, Z1, F + 0.76, F + 0.82); // tray slide
  arcV('glass', 31.18, Z0, Z1, F + 0.96, F + 1.42); arcH('steel', 30.9, 31.22, Z0, Z1, F + 1.42, false);
  arcSolid(30.62, 32.0, Z0, Z1, F, F + 0.92, 'wood');
  for (const z of [Z0, ...STA.slice(1).map((s) => (s[0] + STA[STA.indexOf(s) - 1][1]) / 2), Z1]) { const x = AX(31.2, z); K.beam(B('steel'), [x, F + 0.92, z], [x, F + 1.44, z], 0.03); bx('frame', AX(31.5, z) - 0.04, F, z - 0.05, AX(31.5, z) + 0.06, F + 0.88, z + 0.05); }
  yield;
  // food pans in each station (vertex-coloured food on steel)
  const FOOD = [[[0.32, 0.55, 0.2], [0.85, 0.2, 0.15], [0.92, 0.8, 0.35], [0.95, 0.92, 0.82], [0.6, 0.35, 0.2]], [[0.45, 0.25, 0.12], [0.62, 0.38, 0.18], [0.85, 0.65, 0.3], [0.3, 0.5, 0.2], [0.55, 0.3, 0.15]],
    [[0.85, 0.45, 0.2], [0.9, 0.7, 0.35], [0.8, 0.25, 0.15], [0.92, 0.82, 0.55], [0.7, 0.4, 0.2]], [[0.92, 0.75, 0.5], [0.95, 0.6, 0.7], [0.4, 0.22, 0.12], [0.98, 0.95, 0.88], [0.8, 0.5, 0.25]]];
  const Bf = K.buf('food', true);
  STA.forEach(([z0, z1], si) => { for (let i = 0; i < 6; i++) { const z = z0 + 0.4 + i * ((z1 - z0 - 0.8) / 5), x = AX(30.95, z), [rx, rz] = radial(30.95, z), ry = Math.atan2(-rz, rx); K.box(B('steel'), x, F + 0.935, z, 0.36, 0.03, 0.56, ry); K.box(Bf, x, F + 0.955, z, 0.32, 0.02, 0.52, ry, FOOD[si][(i + si) % 5]); } });
  yield;
  // soffit over the servery: cream underside, wood / red / lime fascia, black station letters, downlights, amber pendants
  const SZ0 = -149.0, SZ1 = -128.2;
  { const n = 32, Bk = B('ceil'); for (let i = 0; i < n; i++) { const za = SZ0 + ((SZ1 - SZ0) * i) / n, zb = SZ0 + ((SZ1 - SZ0) * (i + 1)) / n; qn(Bk, [AX(33, za), SY, za], [AX(33, zb), SY, zb], [XB, SY, zb], [XB, SY, za], [0, -1, 0], [[AX(33, za), za], [AX(33, zb), zb], [XB, zb], [XB, za]]); } }
  arcV('woodc', 33, SZ0, SZ1, SY, SY + 0.18); arcV('red', 33, SZ0, SZ1, SY + 0.18, SY + 0.7); arcV('lime', 33, SZ0, SZ1, SY + 0.7, SY + 0.85);
  for (const [z, sg] of [[SZ0, -1], [SZ1, 1]]) qn(B('red'), [AX(33, z), SY, z], [XB, SY, z], [XB, SY + 0.85, z], [AX(33, z), SY + 0.85, z], [0, 0, sg]);
  STA.forEach(([z0, z1, row]) => { const uv = UV.sign[row], U0 = uv[0][0], U1 = uv[1][0], V0 = uv[0][1], V1 = uv[2][1], w = z1 - z0, zc = (z0 + z1) / 2, za = zc - Math.min(w, 3.6) / 2, zb = zc + Math.min(w, 3.6) / 2;
    arcV('prints', 33.025, za, zb, SY + 0.2, SY + 0.68, true, (a, b) => { const u = (z) => U0 + ((U1 - U0) * (z - za)) / (zb - za); return [[u(a), V0], [u(b), V0], [u(b), V1], [u(a), V1]]; });
    for (let i = 0; i < 3; i++) { const z = z0 + w * (0.2 + 0.3 * i), x = AX(31.1, z); K.beam(B('frame'), [x, SY, z], [x, 2.62, z], 0.012); cone('amber', x, z, 2.42, 0.13, 2.64, 0.05, 10); disc('light', x, 2.42, z, 0.12, true, 10); }
    for (let i = 0; i < 4; i++) { const z = z0 + w * (0.125 + 0.25 * i); disc('light', AX(32.2, z), SY - 0.005, z, 0.08, true, 8); }
  });
  yield;
  // back counter (split by the HEARTH oven), the OPEN FLAME grill under a hood, lattice wallpaper and menu screens on the wall
  const OV = [-137.45, -135.45];
  for (const [z0, z1] of [[-148.6, OV[0]], [OV[1], -129.4]]) { sbx('steel', -556.85, F, z0, XB, F + 0.88, z1, { surface: 'metal' }); bx('slate', -556.9, F + 0.88, z0, XB, F + 0.92, z1); }
  sbx('red', -557.9, F, OV[0], XB, F + 2.1, OV[1], { surface: 'brick' }); bx('red', -558.0, F + 2.1, OV[0] - 0.1, XB, F + 2.25, OV[1] + 0.1);
  qn(B('screens'), [-557.905, F + 0.7, OV[0]], [-557.905, F + 0.7, OV[1]], [-557.905, F + 1.75, OV[1]], [-557.905, F + 1.75, OV[0]], [-1, 0, 0], UV.oven);
  K.beam(B('steel'), [-557.2, F + 2.25, -136.45], [-557.2, SY, -136.45], 0.3);
  { const z0 = -142.6, z1 = -138.9; qn(B('prints'), [XB - 0.012, F + 0.92, z1], [XB - 0.012, F + 0.92, z0], [XB - 0.012, 2.3, z0], [XB - 0.012, 2.3, z1], [-1, 0, 0], UV.splash);
    bx('steel', -557.75, 2.3, z0, XB, 2.4, z1); qn(B('steel'), [-557.75, 2.4, z0], [-557.75, 2.4, z1], [-557.2, 3.15, z1], [-557.2, 3.15, z0], [-0.8, 0.6, 0]); bx('steel', -557.2, 3.15, z0, XB, 3.4, z1);
    for (const z of [z0, z1]) qn(B('steel'), [-557.75, 2.3, z], [XB, 2.3, z], [XB, 3.15, z], [-557.2, 3.15, z], [0, 0, z === z0 ? -1 : 1]);
    bx('frame', -556.82, F + 0.92, -142.3, -556.25, F + 1.0, -139.2); hplane('amber', -556.78, -142.2, -556.29, -139.3, F + 1.003); }
  for (const [z0, z1] of [[-148.4, -143.0], [-134.2, -129.6]]) qn(B('prints'), [XB - 0.012, F + 0.92, z1], [XB - 0.012, F + 0.92, z0], [XB - 0.012, SY, z0], [XB - 0.012, SY, z1], [-1, 0, 0], UV.lattice);
  STA.forEach(([z0, z1]) => { for (const c of [0.3, 0.7]) { const z = z0 + (z1 - z0) * c; bx('frame', XB - 0.06, 2.48, z - 0.62, XB, 3.12, z + 0.62); qn(B('screens'), [XB - 0.062, 2.51, z - 0.58], [XB - 0.062, 2.51, z + 0.58], [XB - 0.062, 3.09, z + 0.58], [XB - 0.062, 3.09, z - 0.58], [-1, 0, 0], UV.menu); } });
  yield;
  // the hall's curved dark-wood bar (0510-17): two arcs either side of the aisle, a brass foot rail, tall ladder-back stools,
  //   under a round mahogany soffit with downlights and mini pendants, and a cluster of white cylinder pendants west of it
  for (const [z0, z1] of [[-147.0, -140.6], [-136.6, -130.2]]) {
    arcV('barwood', 36.55, z0, z1, F + 0.1, F + 1.0); arcV('barwood', 36.0, z0, z1, F + 0.1, F + 1.0, false); arcV('frame', 36.5, z0, z1, F, F + 0.1); arcV('frame', 36.05, z0, z1, F, F + 0.1, false);
    for (let i = 0, n = Math.ceil((z1 - z0) / 0.5); i < n; i++) { const za = z0 + 0.1 + ((z1 - z0 - 0.2) * i) / n, zb = z0 + 0.1 + ((z1 - z0 - 0.2) * (i + 1)) / n; K.beam(B('brass'), [AX(36.82, za), F + 0.24, za], [AX(36.82, zb), F + 0.24, zb], 0.022); }
    for (const z of [z0 + 0.15, (z0 + z1) / 2, z1 - 0.15]) K.beam(B('brass'), [AX(36.6, z), F + 0.24, z], [AX(36.82, z), F + 0.24, z], 0.015);
    arcH('slate', 35.92, 36.68, z0, z1, F + 1.05, false); arcV('slate', 36.68, z0, z1, F + 1.0, F + 1.05); arcV('slate', 35.92, z0, z1, F + 1.0, F + 1.05, false); arcH('slate', 35.92, 36.68, z0, z1, F + 1.0, true);
    for (const [z, sg] of [[z0, -1], [z1, 1]]) arcCap('barwood', z, 36.0, 36.55, F, F + 1.0, sg);
    arcSolid(35.92, 36.68, z0, z1, F, F + 1.05, 'wood');
    for (let i = 0; i < 8; i++) { // ladder-back bar stool facing the bar: splayed legs, rung ring, cream seat, back posts and three slats
      const z = z0 + 0.4 + (i * (z1 - z0 - 0.8)) / 7, x = AX(37.25, z), [rx, rz] = radial(37.25, z), tx = -rz, tz = rx, ry = Math.atan2(-rz, rx), at = (r, t) => [x + rx * r + tx * t, z + rz * r + tz * t];
      const legs = [[-0.16, -0.16], [0.16, -0.16], [0.16, 0.16], [-0.16, 0.16]];
      for (const [r, t] of legs) { const a = at(r, t), b = at(r * 0.72, t * 0.72); K.beam(B('woodc'), [a[0], F, a[1]], [b[0], F + 0.74, b[1]], 0.022); }
      for (let k = 0; k < 4; k++) { const a = at(legs[k][0] * 0.88, legs[k][1] * 0.88), b = at(legs[(k + 1) % 4][0] * 0.88, legs[(k + 1) % 4][1] * 0.88); K.beam(B('woodc'), [a[0], F + 0.3, a[1]], [b[0], F + 0.3, b[1]], 0.014); }
      cyl('seat', [x, F + 0.74, z], [x, F + 0.8, z], 0.2, 12);
      for (const t of [-0.15, 0.15]) { const a = at(0.15, t), b = at(0.19, t); K.beam(B('woodc'), [a[0], F + 0.76, a[1]], [b[0], F + 1.22, b[1]], 0.02); }
      for (const y of [0.98, 1.08, 1.18]) { const c = at(0.175 + (y - 0.98) * 0.08, 0); K.box(B('woodc'), c[0], F + y, c[1], 0.02, 0.06, 0.3, ry); }
    }
  }
  { // round soffit over the bar: cream underside 3.75, mahogany fascia inside and out, hangers, downlights, mini pendants
    const R0 = 34.9, R1 = 38.2, SB = 3.4, ST = 4.25, z0 = -148.2, z1 = -129.0;
    arcH('ceil', R0, R1, z0, z1, SB, true, 32); arcH('ceil', R0, R1, z0, z1, ST, false, 32);
    arcV('cherry', R1, z0, z1, SB, ST, true); arcV('cherry', R0, z0, z1, SB, ST, false);
    for (const [z, sg] of [[z0, -1], [z1, 1]]) arcCap('cherry', z, R0, R1, SB, ST, sg);
    arcV('brass', R1 + 0.005, z0, z1, SB + 0.04, SB + 0.07, true);
    for (const z of [-146, -139.5, -137.7, -131.2]) { const x = AX(36.6, z); K.beam(B('frame'), [x, ST, z], [x, CT - 0.2, z], 0.02); }
    for (let z = z0 + 0.8; z < z1 - 0.5; z += 1.6) { disc('light', AX(35.6, z), SB - 0.005, z, 0.07, true, 8); disc('light', AX(37.6, z), SB - 0.005, z, 0.07, true, 8); }
    for (const [za, zb] of [[-147.0, -140.6], [-136.6, -130.2]]) for (let i = 0; i < 6; i++) { const z = za + 0.5 + (i * (zb - za - 1.0)) / 5, x = AX(36.3, z);
      K.beam(B('frame'), [x, SB, z], [x, 2.79, z], 0.008); cyl('light', [x, 2.45, z], [x, 2.75, z], 0.055, 8); cyl('frame', [x, 2.75, z], [x, 2.79, z], 0.06, 8); }
  }
  { // cluster of white cylinder pendants on long rods over the east end of the hall (west of the bar), staggered heights
    const Rc = rng(41);
    for (let i = 0; i < 34; i++) {
      const z = -147.2 + (i % 17) * 1.05 + (Rc() - 0.5) * 0.5, x = -571.6 + (i < 17 ? 0 : 2.3) + (Rc() - 0.5) * 1.2, y = 4.3 + Rc() * 2.6, h = 0.42 + Rc() * 0.18;
      if (Math.abs(x + 575.15) < 0.8 && (Math.abs(z - IR[1]) < 0.8 || Math.abs(z - IR[3]) < 0.8)) continue;
      K.beam(B('frame'), [x, y + h + 0.05, z], [x, CT - 0.2, z], 0.006); cyl('light', [x, y, z], [x, y + h, z], 0.085, 8); cyl('frame', [x, y + h, z], [x, y + h + 0.05, z], 0.092, 8); // dark top cap
    }
  }
  yield;
  // NE coffee bar (CAFFE ORIGINS): counter, pastry case, back bar with espresso machines, sign
  { const z0 = -156.9, z1 = -152.9;
    sbx('veneer', -557.9, F, z0, -557.25, F + 0.95, z1, { surface: 'wood' }); bx('slate', -557.98, F + 0.95, z0 - 0.05, -557.2, F + 0.99, z1 + 0.05);
    bx('frame', -557.85, F + 0.99, z0 + 0.2, -557.3, F + 1.45, z0 + 1.6); bx('glass', -557.86, F + 1.0, z0 + 0.21, -557.29, F + 1.44, z0 + 1.59);
    for (let i = 0; i < 6; i++) K.box(Bf, -557.58, F + 1.06 + (i % 2) * 0.18, z0 + 0.4 + ((i / 2) | 0) * 0.42, 0.3, 0.06, 0.25, 0, FOOD[3][i % 5]);
    sbx('frame', -556.8, F, z0, XB, F + 0.9, z1, { surface: 'metal' }); bx('slate', -556.82, F + 0.9, z0, XB, F + 0.93, z1);
    for (const z of [z0 + 0.8, z0 + 2.4]) { bx('steel', -556.7, F + 0.93, z - 0.38, -556.2, F + 1.42, z + 0.38); bx('frame', -556.72, F + 1.15, z - 0.3, -556.68, F + 1.3, z + 0.3); }
    const uv = UV.sign[4]; bx('red', XB - 0.04, 2.35, z0 + 0.1, XB, 2.95, z1 - 0.1); qn(B('prints'), [XB - 0.045, 2.4, z0 + 0.15], [XB - 0.045, 2.4, z1 - 0.15], [XB - 0.045, 2.9, z1 - 0.15], [XB - 0.045, 2.9, z0 + 0.15], [-1, 0, 0], uv);
    qn(B('screens'), [XB - 0.012, 1.5, z0 + 0.3], [XB - 0.012, 1.5, z1 - 0.3], [XB - 0.012, 2.25, z1 - 0.3], [XB - 0.012, 2.25, z0 + 0.3], [-1, 0, 0], UV.menu); }
  yield;
  // SE drink coolers and a cup counter
  { const z0 = -124.3, z1 = -120.3;
    for (let i = 0; i < 3; i++) { const za = z0 + i * 1.33, zb = za + 1.25; bx('frame', -556.95, F, za, XB, F + 2.05, zb); qn(B('screens'), [-556.955, F + 0.1, za + 0.05], [-556.955, F + 0.1, zb - 0.05], [-556.955, F + 1.98, zb - 0.05], [-556.955, F + 1.98, za + 0.05], [-1, 0, 0], UV.cooler); }
    solid(-556.95, z0, XB, z1, F, F + 2.05, { surface: 'metal' });
    sbx('veneer', -559.6, F, z0 + 0.4, -558.9, F + 0.92, z1 - 0.4, { surface: 'wood' }); bx('slate', -559.65, F + 0.92, z0 + 0.35, -558.85, F + 0.96, z1 - 0.35); }

  yield;
  // ================================================================ lobby
  hplane('terrC', XL, ZLN, HX0, ZLS, F); hplane('terrC', HX0, OZ0, XA, OZ1, F);
  rectLine('terrD', XL + 0.15, ZLN + 0.15, HX0 - 0.15, ZLS - 0.15, F + 0.002, 0.35);
  disc('terrD', -598.3, F + 0.002, -137.5, 2.2, false, 32); disc('terrC', -598.3, F + 0.003, -137.5, 1.9, false, 32); disc('brass', -598.3, F + 0.004, -137.5, 0.5, false, 24);
  const LN = frame([XL, ZLN], [HX0, ZLN], [0, 1]), LS = frame([XL, ZLS], [HX0, ZLS], [0, -1]);
  const lobbyWall = (f, s0, s1, holes = []) => { face('plaster', f, s0, s1, F, LY, holes); fbox('veneer', f, s0, s1, F, F + 0.95, 0, 0.03); fbox('dwood', f, s0, s1, F + 0.95, F + 1.01, 0, 0.05); for (let s = s0 + 0.15; s + 0.9 < s1; s += 1.1) fbox('dwood', f, s + 0.1, s + 0.9, F + 0.18, F + 0.8, 0.03, 0.035); };
  lobbyWall(LN, 0, LN.L); lobbyWall(LS, 0, LS.L);
  yield;
  // the opening into the hall: lobby-side pier faces, reveals, soffit
  for (const [z0, z1, sg] of [[ZLN, OZ0, 1], [OZ1, ZLS, -1]]) { const f = frame([HX0, z0], [HX0, z1], [-1, 0]); face('plaster', f, 0, f.L, F, LY); qn(B('plaster'), [HX0, F, sg > 0 ? OZ0 : OZ1], [XA, F, sg > 0 ? OZ0 : OZ1], [XA, WT, sg > 0 ? OZ0 : OZ1], [HX0, WT, sg > 0 ? OZ0 : OZ1], [0, 0, sg]); }
  hplane('plaster', HX0, OZ0, XA, OZ1, LY, true);
  bx('dwood', HX0 - 0.05, LY - 0.25, OZ0, XA + 0.05, LY, OZ1);
  yield;
  // west wall pieces (door holes) and the bow returns
  for (const [z0, z1, d] of [[ZLN, ZRN, DN], [ZRS, ZLS, DS]]) {
    const f = frame([XL, z0], [XL, z1], [1, 0]), hole = { u0: Math.abs(d[0] - z0), u1: Math.abs(d[1] - z0), y0: 0, y1: DH };
    if (hole.u0 > hole.u1) [hole.u0, hole.u1] = [hole.u1, hole.u0];
    face('plaster', f, 0, f.L, F, LY, [hole]);
    for (const [a, b] of [[0, hole.u0], [hole.u1, f.L]]) if (b - a > 0.05) fbox('veneer', f, a, b, F, F + 0.95, 0, 0.03);
    const p = f.P(hole.u0, 0, 0.03), q = f.P(hole.u1, 0, 0.03); qn(B('day'), [p[0], DT, p[2]], [q[0], DT, q[2]], [q[0], DH, q[2]], [p[0], DH, p[2]], [1, 0, 0]);
    for (const u of [hole.u0, hole.u1]) { const a = f.P(u - 0.09, 0, 0), b = f.P(u + 0.09, 0, 0.06); bx('dwood', Math.min(a[0], b[0]), F, Math.min(a[2], b[2]), Math.max(a[0], b[0]), DH + 0.09, Math.max(a[2], b[2])); }
    { const a = f.P(hole.u0 - 0.09, 0, 0), b = f.P(hole.u1 + 0.09, 0, 0.06); bx('dwood', Math.min(a[0], b[0]), DH, Math.min(a[2], b[2]), Math.max(a[0], b[0]), DH + 0.12, Math.max(a[2], b[2])); }
  }
  yield;
  // ceiling: plaster with a raised slat coffer, beam grid, amber bowl chandelier, downlights
  const CF = [-600.8, -144.0, -595.8, -131.0];
  for (const r of [[XL, ZLN, HX0, CF[1]], [XL, CF[3], HX0, ZLS], [XL, CF[1], CF[0], CF[3]], [CF[2], CF[1], HX0, CF[3]]]) hplane('ceil', ...r, LY, true);
  hplane('slat', CF[0], CF[1], CF[2], CF[3], LY + 0.35, true);
  for (const [a, b, n] of [[[CF[0], CF[1]], [CF[2], CF[1]], [0, 0, 1]], [[CF[2], CF[1]], [CF[2], CF[3]], [-1, 0, 0]], [[CF[2], CF[3]], [CF[0], CF[3]], [0, 0, -1]], [[CF[0], CF[3]], [CF[0], CF[1]], [1, 0, 0]]]) qn(B('veneer'), [a[0], LY, a[1]], [b[0], LY, b[1]], [b[0], LY + 0.35, b[1]], [a[0], LY + 0.35, a[1]], n);
  for (const x of [-599.55, -598.3, -597.05]) bx('dwood', x - 0.06, LY + 0.2, CF[1], x + 0.06, LY + 0.35, CF[3]);
  for (let z = CF[1] + 1.3; z < CF[3] - 0.1; z += 1.3) bx('dwood', CF[0], LY + 0.2, z - 0.06, CF[2], LY + 0.35, z + 0.06);
  bx('dwood', CF[0] - 0.15, LY - 0.06, CF[1] - 0.15, CF[2] + 0.15, LY, CF[1]); bx('dwood', CF[0] - 0.15, LY - 0.06, CF[3], CF[2] + 0.15, LY, CF[3] + 0.15);
  bx('dwood', CF[0] - 0.15, LY - 0.06, CF[1], CF[0], LY, CF[3]); bx('dwood', CF[2], LY - 0.06, CF[1], CF[2] + 0.15, LY, CF[3]);
  { const x = -598.3, z = -137.5; K.beam(B('brass'), [x, LY + 0.35, z], [x, 3.62, z], 0.03); cone('amber', x, z, 3.3, 0.2, 3.62, 0.7, 16); disc('light', x, 3.3, z, 0.2, true, 12); cyl('brass', [x, 3.6, z], [x, 3.66, z], 0.72, 16); }
  for (const z of [-147.4, -142.5, -132.5, -127.6]) for (const x of [-600.9, -596.4]) disc('light', x, LY - 0.005, z, 0.08, true, 8);
  yield;
  // the court's name, paintings, card-swipe podiums
  bx('dwood', -600.4, F + 2.55, ZLN, -596.2, F + 3.15, ZLN + 0.05); fpanel('prints', LN, -600.35 - XL, -596.25 - XL, F + 2.6, F + 3.1, 0.055, UV.name);
  for (const [f, s, i] of [[LN, 2.1, 0], [LN, 6.5, 1], [LS, 2.1, 2], [LS, 6.5, 0]]) { fbox('dwood', f, s - 0.65, s + 0.65, F + 1.35, F + 2.45, 0, 0.04); fpanel('prints', f, s - 0.6, s + 0.6, F + 1.4, F + 2.4, 0.045, UV.art[i]); }
  for (const z of [-141.2, -135.8]) { sbx('veneer', -595.55, F, z - 0.25, -595.05, F + 1.05, z + 0.25, { surface: 'wood' }); bx('frame', -595.6, F + 1.05, z - 0.2, -595.1, F + 1.12, z + 0.2); qn(B('screens'), [-595.605, F + 0.8, z + 0.17], [-595.605, F + 0.8, z - 0.17], [-595.605, F + 1.02, z - 0.17], [-595.605, F + 1.02, z + 0.17], [-1, 0, 0], UV.swipe); }

  yield;
  // ================================================================ bow: walls with windows, booths
  const out = BOW.map((s) => [bowX(s.za), s.za]).concat([[bowX(BOW[BOW.length - 1].zb), BOW[BOW.length - 1].zb]]);
  const proj = (p, r) => { const dx = p[0] - BOW_C[0], dz = p[1] - BOW_C[1], l = Math.hypot(dx, dz); return [BOW_C[0] + (dx * r) / l, BOW_C[1] + (dz * r) / l]; };
  const inn = out.map((p) => proj(p, RI)); inn[0] = [bowX(ZRN, RI), ZRN]; inn[inn.length - 1] = [bowX(ZRS, RI), ZRS];
  BOW.forEach((seg, i) => {
    const a = inn[i], b = inn[i + 1], f = frame(a, b, [1, 0]);
    if (seg.kind !== 'win') { face('plaster', f, 0, f.L, F, LY); qn(B('veneer'), f.P(0, F, 0.02), f.P(f.L, F, 0.02), f.P(f.L, 0.55, 0.02), f.P(0, 0.55, 0.02), f.N); return; }
    const Lo = Math.hypot(out[i + 1][0] - out[i][0], out[i + 1][1] - out[i][1]), hs0 = 0.06 * (f.L / Lo), hs1 = (Lo - 0.06) * (f.L / Lo), y0 = 0.6, y1 = 3.65;
    face('plaster', f, 0, f.L, F, LY, [{ u0: hs0, u1: hs1, y0, y1 }]);
    qn(B('veneer'), f.P(0, F, 0.02), f.P(f.L, F, 0.02), f.P(f.L, 0.55, 0.02), f.P(0, 0.55, 0.02), f.N);
    // pane chord (radial projections of the exterior hole edges) and reveals from the inner wall to it
    const oa = out[i], ob = out[i + 1], od = [(ob[0] - oa[0]) / Lo, (ob[1] - oa[1]) / Lo], e0 = [oa[0] + od[0] * 0.06, oa[1] + od[1] * 0.06], e1 = [ob[0] - od[0] * 0.06, ob[1] - od[1] * 0.06];
    const p0 = proj(e0, RP), p1 = proj(e1, RP), w0 = f.P(hs0, 0, 0), w1 = f.P(hs1, 0, 0);
    const Q = (p, y) => [p[0], y, p[1]];
    qn(B('reveal'), Q([w0[0], w0[2]], y0), Q(p0, y0), Q(p0, y1), Q([w0[0], w0[2]], y1), f.D);
    qn(B('reveal'), Q([w1[0], w1[2]], y0), Q(p1, y0), Q(p1, y1), Q([w1[0], w1[2]], y1), f.D.map((v) => -v));
    qn(B('reveal'), Q([w0[0], w0[2]], y1), Q([w1[0], w1[2]], y1), Q(p1, y1), Q(p0, y1), [0, -1, 0]);
    qn(B('stone'), Q([w0[0], w0[2]], y0), Q([w1[0], w1[2]], y0), Q(p1, y0), Q(p0, y0), [0, 1, 0]);
    qn(B('day'), Q(p0, y0), Q(p1, y0), Q(p1, y1), Q(p0, y1), f.N);
    const pf = frame(p0, p1, f.n), fo = 0.025;
    for (const s of [0.03, pf.L / 2, pf.L - 0.03]) K.beam(B('frame'), pf.P(s, y0, fo), pf.P(s, y1, fo), 0.05);
    K.beam(B('frame'), pf.P(0, 3.0, fo), pf.P(pf.L, 3.0, fo), 0.05);
    // booth under the window: radial table between two burgundy high-back benches, an amber mini pendant
    const zc = (seg.za + seg.zb) / 2, oc = [bowX(zc), zc], rr = [(oc[0] - BOW_C[0]) / BOW_R, (oc[1] - BOW_C[1]) / BOW_R], t = [-rr[1], rr[0]], c = proj(oc, RI - 0.75), ry = Math.atan2(-rr[1], rr[0]);
    const at = (u, v) => [c[0] + rr[0] * u + t[0] * v, c[1] + rr[1] * u + t[1] * v];
    const Bx = (k, u, v, y0b, y1b, su, sv) => { const p = at(u, v); K.box(B(k), p[0], (y0b + y1b) / 2, p[1], su, y1b - y0b, sv, ry); };
    Bx('woodc', 0, 0, F + 0.71, F + 0.75, 1.3, 0.75); Bx('frame', 0, 0, F, F + 0.71, 0.1, 0.1); Bx('frame', 0, 0, F, F + 0.03, 0.9, 0.4);
    for (const sv of [-1, 1]) {
      Bx('dwood', 0, sv * 0.68, F, F + 0.4, 1.36, 0.5); Bx('fabric', 0, sv * 0.68, F + 0.4, F + 0.5, 1.36, 0.5);
      Bx('seatRed', 0, sv * 0.99, F + 0.4, F + 1.3, 1.36, 0.14); Bx('dwood', 0, sv * 0.99, F + 1.3, F + 1.35, 1.4, 0.18);
      Bx('seatRed', 0, sv * 0.89, F + 0.52, F + 1.1, 1.3, 0.08);
    }
    K.collide([at(-0.7, -1.08), at(0.7, -1.08), at(0.7, 1.08), at(-0.7, 1.08)], F, F + 1.35, { surface: 'wood' });
    K.beam(B('brass'), [c[0], LY, c[1]], [c[0], 2.35, c[1]], 0.012); cone('amber', c[0], c[1], 2.12, 0.16, 2.35, 0.05, 10); disc('light', c[0], 2.12, c[1], 0.15, true, 10);
  });
  yield;
  // bow returns, floor and ceiling (fans over the convex arc + the XL line)
  for (const [z, x0, sg] of [[ZRN, inn[0][0], 1], [ZRS, inn[inn.length - 1][0], -1]]) { const f = frame([x0, z], [XL, z], [0, sg]); face('plaster', f, 0, f.L, F, LY); fbox('veneer', f, 0, f.L, F, F + 0.55, 0, 0.02); }
  { const ctr = [-603.6, -137.16], ring = [...inn, [XL, ZRS], [XL, ZRN]];
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], uv = [ctr, a, b, ctr];
      qn(B('terrC'), [ctr[0], F, ctr[1]], [a[0], F, a[1]], [b[0], F, b[1]], [ctr[0], F, ctr[1]], [0, 1, 0], uv);
      qn(B('ceil'), [ctr[0], LY, ctr[1]], [a[0], LY, a[1]], [b[0], LY, b[1]], [ctr[0], LY, ctr[1]], [0, -1, 0], uv); }
    for (let i = 0; i + 1 < inn.length; i++) { const a = proj(inn[i], RI - 0.35), b = proj(inn[i + 1], RI - 0.35); lineH('terrD', a[0], a[1], b[0], b[1], F + 0.002, 0.3); }
  }

  yield;
  // ================================================================ lights (8) and fake pools
  const L = [
    [-598.3, 3.6, -137.5, 16, 14, 0xffe0b8], [-603.6, 3.0, -137.5, 10, 9, 0xffcf96],
    [-588.5, 4.8, -148.5, 26, 22, 0xffdcb0], [-588.5, 4.8, -128.5, 26, 22, 0xffdcb0], [-574.0, 4.8, -148.5, 26, 22, 0xffdcb0], [-574.0, 4.8, -128.5, 26, 22, 0xffdcb0],
    [-561.5, 3.0, -143.0, 16, 12, 0xfff0dc], [-561.5, 3.0, -134.0, 16, 12, 0xfff0dc],
  ];
  for (const [x, y, z, intensity, distance, color] of L) K.light(x, y, z, { intensity, distance, color });
  for (const [x, z] of [[-589.5, -153], [-581.5, -153], [-573.5, -153], [-589.5, -124.2], [-581.5, -124.2], [-573.5, -124.2], [-585, -138.6], [-575, -138.6]]) K.lightPool(x, z, 3.2, { y: F + 0.012, color: 0xffe2bc, intensity: 0.12 });
  K.lightPool(-598.3, -137.5, 2.6, { y: F + 0.012, color: 0xffd09a, intensity: 0.16 });
  for (let z = -146; z < -129; z += 3.3) K.lightPool(AX(31.9, z), z, 1.4, { y: F + 0.012, color: 0xffe0b0, intensity: 0.12 });

  yield;
  // ================================================================ colliders for the shell (y -2..; the exterior solids keep the volumes above)
  const W = { surface: 'brick' }, Wn = { surface: 'brick', noNav: true };
  solid(XA, ZA, XB, ZC, -2, F, { surface: 'stone' }); solid(XL, ZLN, XA, ZLS, -2, F, { surface: 'stone' });
  for (const d of [DN, DS]) solid(XO - 0.05, d[0], XL, d[1], -2, F, { surface: 'stone' });
  for (let i = 0; i + 1 < out.length; i++) K.collide([out[i], out[i + 1], [XL, out[i + 1][1]], [XL, out[i][1]]], -2, F, { surface: 'stone' });
  solid(HX0, HZ0, HX1, ZA, -2, WT + 0.2, W); solid(HX0, ZC, HX1, HZ1, -2, WT + 0.2, W); solid(XB, ZA, HX1, ZC, -2, WT + 0.2, W);
  solid(HX0, ZA, XA, OZ0, -2, WT + 0.2, W); solid(HX0, OZ1, XA, ZC, -2, WT + 0.2, W); solid(HX0, OZ0, XA, OZ1, LY, WT + 0.2, Wn);
  solid(XO, ZLNO, HX0, ZLN, -2, LY, W); solid(XO, ZLS, HX0, ZLSO, -2, LY, W);
  for (const [z0, z1] of [[ZLN, DN[0]], [DN[1], ZRN], [ZRS, DS[0]], [DS[1], ZLS]]) solid(XO, z0, XL, z1, -2, LY, W);
  for (const d of [DN, DS]) solid(XO, d[0], XL, d[1], DH, LY, Wn);
  solid(-604.8, -146.36, XL, ZRN, -2, LY, W); solid(-604.8, ZRS, XL, -128.66, -2, LY, W);
  for (let i = 0; i + 1 < out.length; i++) K.collide([out[i], out[i + 1], inn[i + 1], inn[i]], -2, LY, W);
  K.navOpen.push([-607, -148.23, -598, -148.23, 2], [-607, -126.79, -598, -126.79, 2], [-598, -138.5, -568, -138.5, 3]);
  K.interior({ x0: XA, z0: ZA, x1: XB, z1: ZC }, -0.2, CT);
  K.interior({ x0: XO, z0: ZLN, x1: XA, z1: ZLS }, -0.2, LY);
  K.interior({ x0: -605.9, z0: ZRN, x1: XO, z1: ZRS }, -0.2, LY);
}

// ---------------------------------------------------------------- module hook (wiley-dining.js)
/**
 * The Wiley Dining Court ground floor: colliders, interiorBoxes, navOpen and light descriptors now (dry kit at the module's baseY,
 * so collision is world), meshes and materials in interior.build() (meshOnly kit, parented under the module group at baseY).
 */
export function wileyInterior(baseY = 0) {
  const D = createInterior({ dry: true, baseY, name: 'wiley-interior' });
  runPlan(plan(D)); // world: unsliced (colliders now)
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  for (const l of lights) l.position.y -= baseY; // hifi/hotspots.js parents these to the module group, which sits at baseY
  let pump = null, warmM = null, building = null;
  return {
    solids, boxes, interiorBoxes, lights, navOpen,
    interior: {
      // show 4: the exterior glass is opaque (tinted panes), so only the two open door pairs show the rooms (from the plaza, 35 m)
      anchor: [-578, -138.5], radius: 120, show: 4,
      entrances: [[-604.5, -148.23, baseY + 1.5], [-604.5, -126.79, baseY + 1.5]], see: 35,
      // world: canvases one per slice, then the materials, while approaching; the build in ~6 ms slices, once (re-entry: same promise)
      warm: [...TEXW.map((f) => () => tx(f)), () => { warmM ??= materials(); }],
      build: () => (building ??= (async () => {
        const M = warmM ?? materials(), K = createInterior({ materials: M, meshOnly: true, name: 'wiley-interior' });
        warmM = null; await runPlan(plan(K), 6);
        const { tris } = K.finish();
        K.group.userData.tris = tris; pump = todPump(M); pump();
        K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // world: no sun-shadow streaks inside; the shell shades the rooms; no sun-cascade draws
        return { group: K.group };
      })()),
    },
    update: () => { if (pump) pump(); },
  };
}
