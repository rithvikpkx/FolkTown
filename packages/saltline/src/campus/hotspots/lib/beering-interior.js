// Beering Hall interior (alt/academic-core, plan-based hero interior, 2026-12-07): the walk-in ground floor behind beering.js's
//   east porch, laid out from the official floor plans (internal reference, not committed; no plan room names, numbers or areas
//   here) and published photos of the commons (reference/hifi-v2/interiors/beering/).
//   - Vestibule: the porch doors stand open into a two-zone glazed vestibule (bronze storefront screens, brick linings).
//   - Main hall / commons along the west block's east side: cream tile with a black border band, a cherry panel wall with the
//     two college names and a seal, cherry pilasters, an acoustic ceiling with round downlights, niches with a display case and
//     a drinking fountain, the elevator stub to the north, a glass screen into a small lounge and a corridor stub.
//   - The drum: an Active Learning Classroom (round pod tables, black chairs, a projection wall, TVs on the facets), reached by
//     two doors from the hall; its windows are the drum's exterior openings (a daylight panel sits behind each one).
// Frame: world x/z (origin [0, 0], yaw 0); kit y 0 = the ground floor (module base BY). Colliders eager (dry kit), meshes lazy
//   (meshOnly kit built in slices; interior.warm draws the canvases and makes the materials first).
// References: reference/hifi-v2/interiors/beering/layout-spec.md (element tags plan / photo / inferred), poses.json.
import { CanvasTexture, ClampToEdgeWrapping, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { currentTod } from '../../env/sky.js';

// ---------------------------------------------------------------- frame and layout (world x/z, kit-local y)
const PI = Math.PI;
const R4 = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// vestibule (porch glazing plane x -168.05, mid screen x -172, inner storefront x -177.6)
const VX0 = -177.6, VX1 = -168.05, VZ0 = 190.15, VZ1 = 198.95, VC = 3.95, VM = -172.0;
// main hall, elevator stub, lounge, corridor stub
const HX0 = -186.75, HX1 = -177.6, HZ0 = 185.25, HZ1 = 220.9, HC = 3.9;
const SX0 = -187.25, SX1 = -184.1, SZ0 = 178.0, SC = 3.3;
const LX1 = -174.6, LZ1 = 189.85, CX1 = -169.0, CZ1 = 186.95, LC = 3.3;
const NICHE = { x0: -179.6, back: -178.2, solid: [[206.25, 209.5], [211.0, 213.1], [214.6, 217.5]] };
// the drum (Active Learning Classroom): west face, north face, south face, ceiling, arc centre; the arc is beering.js's DARC
const AX = -176.8, AZ0 = 199.95, AZ1 = 226.35, AC = 4.2, DC = [-172.0, 212.0];
const DOORS = [[203.6, 205.3], [218.9, 220.5]]; // hall -> drum doors (z)
const DARC = [[-165.2, 199.5], [-163.7, 200.8], [-162.4, 202.3], [-161.3, 204.1], [-160.4, 206.0], [-159.8, 208.1], [-159.5, 210.2], [-159.4, 212.3],
  [-159.7, 214.4], [-160.2, 216.3], [-160.9, 218.1], [-161.9, 219.9], [-163.2, 221.5], [-164.6, 223.0], [-166.3, 224.3], [-168.2, 225.3], [-170.2, 226.1],
  [-172.2, 226.6], [-174.2, 226.8]];
const WIN = new Set([1, 4, 7, 10, 13, 16]); // facets with an exterior window (beering.js drum(): i % 3 === 1), kit y 1.2..3.25
const WY0 = 1.2, WY1 = 3.25;
// inner face of the drum wall: 0.45 m in from the outer arc toward its centre; the first facet is cut by the north face
const IN = DARC.map(([x, z]) => { const dx = DC[0] - x, dz = DC[1] - z, l = Math.hypot(dx, dz); return [x + (dx / l) * 0.45, z + (dz / l) * 0.45]; });
const cutZ = (a, b, z) => { const t = (z - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, z]; };
const NE = cutZ(IN[0], IN[1], AZ0), NEO = cutZ(DARC[0], DARC[1], AZ0);
const IN18 = [IN[18][0], Math.min(IN[18][1], AZ1)];
const CHAIN = [NE, ...IN.slice(1, 18), IN18]; // the inner arc from the NE corner to the south face
const ROOM = [[AX, AZ0], ...CHAIN, [AX, AZ1]]; // convex
const OUT = [NEO, ...DARC.slice(1)];
const arcX = (z) => { for (let i = 0; i + 1 < CHAIN.length; i++) { const a = CHAIN[i], b = CHAIN[i + 1]; if (z >= a[1] && z <= b[1]) return cutZ(a, b, z)[0]; } return z < AZ0 + 1 ? NE[0] : IN18[0]; };
/** pod tables: a 3.8 m grid, each 1.6 m clear of the walls, none in the door paths or the teaching zone (19 pods) */
const PODS = (() => {
  const inside = (p, r) => ROOM.every((a, i) => { const b = ROOM[(i + 1) % ROOM.length], ex = b[0] - a[0], ez = b[1] - a[1]; return -((p[0] - a[0]) * ez - (p[1] - a[1]) * ex) / Math.hypot(ex, ez) >= r; });
  const P = [];
  for (let x = AX + 1.7; x < -159; x += 3.8) for (let z = AZ0 + 1.7; z < AZ1; z += 3.8) {
    if (!inside([x, z], 1.6)) continue;
    if (x < -172.5 && DOORS.some(([a, b]) => Math.abs(z - (a + b) / 2) < 2.6)) continue;
    if (x < -172.4 && Math.abs(z - DC[1]) < 3.3) continue;
    P.push([x, z]);
  }
  return P;
})();
const AIR = 0.5; // render.js volumetric air in the camera boxes (unset = the dusty-shed default)

// ---------------------------------------------------------------- canvas textures (drawn once per page; warm draws them ahead)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
function rng(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function tileTex() { // 2.4 m: cream polished 0.6 m tiles, faint grout, one dark / grey 2 x 2 checker inlay per 2.4 m (photo)
  const r = rng(13), c = cv(512, 512), g = c.getContext('2d'), s = 128;
  g.fillStyle = '#d8ccb4'; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const v = 0.96 + r() * 0.05; g.fillStyle = `rgb(${(234 * v) | 0},${(224 * v) | 0},${(204 * v) | 0})`; g.fillRect(i * s + 1, j * s + 1, s - 2, s - 2);
    for (let k = 0; k < 140; k++) { g.fillStyle = r() < 0.5 ? 'rgba(170,150,120,.16)' : 'rgba(255,252,240,.4)'; g.fillRect(i * s + 2 + r() * (s - 6), j * s + 2 + r() * (s - 6), 1 + r() * 3, 1 + r() * 2); }
  }
  const q = 40; // 0.19 m squares, centred on one tile crossing
  for (const [a, b, col] of [[-1, -1, '#3a393b'], [0, 0, '#3a393b'], [0, -1, '#8f8a82'], [-1, 0, '#8f8a82']]) { g.fillStyle = col; g.fillRect(256 + a * q, 256 + b * q, q, q); }
  return tex(c, 1 / 2.4, 1 / 2.4);
}
function acousticTex() { // 1.2 m: 2 x 2 lay-in fissured acoustic tiles (0.6 m) in a white tee grid
  const r = rng(61), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#efede7'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1300; i++) { g.fillStyle = r() < 0.6 ? 'rgba(120,114,104,.18)' : 'rgba(255,255,255,.35)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1); }
  g.fillStyle = '#d4d1ca'; for (const k of [0, 128]) { g.fillRect(k, 0, 3, 256); g.fillRect(0, k, 256, 3); }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function carpetTex() { // 1 m: charcoal classroom carpet tile, a faint 0.5 m tile seam and fleck
  const r = rng(29), c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#34363a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) { const p = r(); g.fillStyle = p < 0.45 ? 'rgba(15,15,18,.3)' : p < 0.9 ? 'rgba(110,112,120,.18)' : 'rgba(150,120,70,.2)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1); }
  g.fillStyle = 'rgba(10,10,12,.35)'; for (const k of [0, 128]) { g.fillRect(k, 0, 1.5, 256); g.fillRect(0, k, 256, 1.5); }
  return tex(c, 1, 1);
}
function cherryTex() { // 1.2 m: vertical-grain cherry veneer panels (reddish brown), 0.6 m flitches with a fine reveal (photo)
  const r = rng(31), c = cv(256, 256), g = c.getContext('2d');
  for (let i = 0; i < 2; i++) {
    const v = 0.92 + r() * 0.12; g.fillStyle = `rgb(${(150 * v) | 0},${(78 * v) | 0},${(48 * v) | 0})`; g.fillRect(i * 128, 0, 128, 256);
    for (let k = 0; k < 90; k++) { g.fillStyle = r() < 0.6 ? 'rgba(80,30,16,.16)' : 'rgba(220,140,100,.10)'; g.fillRect(i * 128 + r() * 128, 0, 0.6 + r() * 1.6, 256); }
    g.fillStyle = 'rgba(40,14,8,.7)'; g.fillRect(i * 128, 0, 1.5, 256);
  }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function brickTex() { // 0.812 x 0.8 m: 4 modular bricks x 12 courses, running bond, red-orange mottled with light joints (photo)
  const r = rng(7), c = cv(256, 256), g = c.getContext('2d'), h = 256 / 12;
  g.fillStyle = '#b8ab98'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 12; j++) for (let i = -1; i < 5; i++) {
    const x = i * 64 + (j % 2 ? 32 : 0), y = j * h, v = 0.8 + r() * 0.3, p = r();
    g.fillStyle = `rgb(${((p < 0.3 ? 168 : 150) * v) | 0},${((p < 0.3 ? 78 : 70) * v) | 0},${((p < 0.3 ? 56 : 52) * v) | 0})`; g.fillRect(x + 1.5, y + 1.5, 61, h - 3);
    for (let k = 0; k < 16; k++) { g.fillStyle = r() < 0.5 ? 'rgba(60,20,14,.18)' : 'rgba(220,160,130,.10)'; g.fillRect(x + 2 + r() * 58, y + 2 + r() * (h - 5), 1 + r() * 4, 1 + r() * 2); }
  }
  return tex(c, 1 / 0.812, 1 / 0.8);
}
// atlas 1024 x 512: the two college names (dark letters on transparent), the seal, the projected slide, the lobby TV, the
//   elevator directory, EXIT, elevator indicator and call plate, a cork board (generic; no plan names or numbers)
const AW = 1024, AH = 512, auv = (x0, y0, x1, y1) => { const u0 = (x0 + 1) / AW, u1 = (x1 - 1) / AW, v1 = 1 - (y0 + 1) / AH, v0 = 1 - (y1 - 1) / AH; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
const UV = {
  la: auv(0, 0, 512, 64), ed: auv(512, 0, 1024, 64), slide: auv(256, 64, 640, 280), tv: auv(640, 64, 1024, 280), dir: auv(256, 280, 448, 512),
  exit: auv(448, 280, 576, 328), ind: auv(448, 328, 576, 376), call: auv(576, 280, 640, 408), cork: auv(640, 280, 1024, 472),
};
const SEAL = { cx: 128, cy: 192, r: 124 }; // atlas px
function atlasTex() {
  const c = cv(AW, AH), g = c.getContext('2d'), r = rng(5), SS = 'Georgia, "Times New Roman", serif', FT = 'Helvetica, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // college names: dark serif letters on a transparent ground (photo: dark lettering on the cherry)
  g.fillStyle = '#24140c';
  for (const [t, cx] of [['College of Liberal Arts', 256], ['College of Education', 768]]) { let f = 40; g.font = `bold ${f}px ${SS}`; while (f > 16 && g.measureText(t).width > 470) { f -= 2; g.font = `bold ${f}px ${SS}`; } g.fillText(t, cx, 34); }
  // seal (photo: a large brushed-silver disc with dark line art): lettered ring, shield with a chevron, a stylised wing
  const { cx, cy, r: sr } = SEAL;
  const sg = g.createRadialGradient(cx - 30, cy - 30, 10, cx, cy, sr); sg.addColorStop(0, '#f2f2ee'); sg.addColorStop(1, '#c9cbcb');
  g.fillStyle = sg; g.beginPath(); g.arc(cx, cy, sr, 0, 2 * PI); g.fill();
  g.strokeStyle = '#2a2c2e'; g.lineWidth = 3; for (const k of [sr - 4, sr - 38]) { g.beginPath(); g.arc(cx, cy, k, 0, 2 * PI); g.stroke(); }
  g.fillStyle = '#2a2c2e'; g.font = `bold 22px ${SS}`;
  const ring = (t, a0, a1, up = 1) => { const n = t.length; for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / n; g.save(); g.translate(cx + Math.cos(a) * (sr - 20), cy + Math.sin(a) * (sr - 20)); g.rotate(a + (up * PI) / 2); g.fillText(t[i], 0, 0); g.restore(); } };
  ring('PURDUE UNIVERSITY', -PI * 0.92, -PI * 0.08); ring('1869', PI * 0.62, PI * 0.38, -1);
  g.lineWidth = 4; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(cx - 30, cy - 10); g.lineTo(cx + 40, cy - 10); g.lineTo(cx + 40, cy + 22); g.quadraticCurveTo(cx + 36, cy + 50, cx + 5, cy + 64); g.quadraticCurveTo(cx - 26, cy + 50, cx - 30, cy + 22); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(cx - 24, cy + 46); g.lineTo(cx + 5, cy + 6); g.lineTo(cx + 34, cy + 46); g.stroke(); // chevron
  for (const k of [0, 1, 2]) { g.beginPath(); g.moveTo(cx - 40 + k * 10, cy - 20 - k * 4); g.quadraticCurveTo(cx - 20 + k * 14, cy - 64 + k * 6, cx + 18 + k * 12, cy - 70 + k * 12); g.stroke(); } // wing
  g.beginPath(); g.moveTo(cx - 52, cy - 8); g.quadraticCurveTo(cx - 60, cy - 46, cx - 30, cy - 66); g.stroke();
  // projected slide
  g.fillStyle = '#f4f4f0'; g.fillRect(256, 64, 384, 216); g.fillStyle = '#1d2f4e'; g.fillRect(256, 64, 384, 40);
  g.fillStyle = '#f4f4f0'; g.font = `bold 22px ${FT}`; g.fillText('Group Work: Round 2', 448, 85);
  g.fillStyle = '#333'; g.textAlign = 'left'; g.font = `18px ${FT}`;
  ['\u2022  Read the case at your table', '\u2022  Share your screen to the TV', '\u2022  Report back in 10 minutes'].forEach((t, i) => g.fillText(t, 280, 132 + i * 34));
  g.fillStyle = '#cfb991'; g.fillRect(256, 268, 384, 12); g.textAlign = 'center';
  // lobby TV: event slide
  const tv = g.createLinearGradient(640, 64, 1024, 280); tv.addColorStop(0, '#0f2240'); tv.addColorStop(1, '#2a4a7a'); g.fillStyle = tv; g.fillRect(640, 64, 384, 216);
  g.fillStyle = '#cfb991'; g.fillRect(640, 64, 384, 8); g.fillStyle = '#f2f2ee'; g.font = `bold 30px ${FT}`; g.fillText('Liberal Arts Week', 832, 140);
  g.font = `18px ${FT}`; g.fillText('Talks, workshops and open studios', 832, 182); g.fillStyle = '#cfb991'; g.fillText('All week in Beering Hall', 832, 216);
  // elevator directory: white lines on black
  g.fillStyle = '#111214'; g.fillRect(256, 280, 192, 232); g.fillStyle = '#e8e8e2'; g.font = `bold 15px ${FT}`; g.fillText('BEERING HALL', 352, 300);
  g.font = `11px ${FT}`; g.textAlign = 'left';
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 4 ? 'rgba(232,232,226,.75)' : '#cfb991'; g.fillRect(272, 322 + i * 14, 70 + r() * 70, 3); }
  g.textAlign = 'center';
  // EXIT (green), indicator, call plate
  g.fillStyle = '#0c0f0c'; g.fillRect(448, 280, 128, 48); g.fillStyle = '#29d65a'; g.font = `bold 34px ${FT}`; g.fillText('EXIT', 512, 306);
  g.fillStyle = '#0a0a0a'; g.fillRect(448, 328, 128, 48); g.fillStyle = '#ff6a2a'; g.font = `bold 30px ${FT}`; g.fillText('\u25B2 1', 512, 353);
  g.fillStyle = '#a9adb0'; g.fillRect(576, 280, 64, 128); g.fillStyle = '#5a5e62'; g.fillRect(578, 282, 60, 124);
  g.fillStyle = '#d8dadc'; for (const y of [322, 366]) { g.beginPath(); g.arc(608, y, 12, 0, 2 * PI); g.fill(); }
  g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(608, 322, 6, 0, 2 * PI); g.fill();
  // cork board with pinned notices
  g.fillStyle = '#6a4a2a'; g.fillRect(640, 280, 384, 192); g.fillStyle = '#b48a5a'; g.fillRect(648, 288, 368, 176);
  for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(90,60,30,.25)'; g.fillRect(648 + r() * 368, 288 + r() * 176, 2, 2); }
  for (let i = 0; i < 9; i++) {
    const x = 660 + (i % 5) * 70 + r() * 10, y = 300 + Math.floor(i / 5) * 84 + r() * 10, w = 48 + r() * 14, h = 60 + r() * 12;
    g.fillStyle = ['#f4f2ea', '#f3e27a', '#cfe3f4', '#f4c8c8', '#ffffff'][i % 5]; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(40,40,40,.55)'; for (let k = 0; k < 5; k++) g.fillRect(x + 5, y + 10 + k * 9, w - 10 - r() * 12, 2);
    g.fillStyle = '#c0281e'; g.beginPath(); g.arc(x + w / 2, y + 4, 3, 0, 2 * PI); g.fill();
  }
  const t = tex(c); t.wrapS = t.wrapT = ClampToEdgeWrapping; t.anisotropy = 4; return t;
}
const TEXF = { tile: tileTex, acoustic: acousticTex, carpet: carpetTex, cherry: cherryTex, brick: brickTex, at: atlasTex };
const TEXC = {}, tx = (k) => (TEXC[k] ??= TEXF[k]());
/** materials, keyed for the kit (only called in build() or its warm-up) */
function materials() {
  const std = (color, rough = 0.85, metal = 0, o = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: DoubleSide, ...o });
  const glow = (color, map, k = 1) => std(0x000000, 0.9, 0, { emissive: color, emissiveIntensity: k, emissiveMap: map || null });
  const at = tx('at');
  const glass = new MeshStandardMaterial({ color: 0xd6e4ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, side: DoubleSide });
  glass.userData.clearGlass = true;
  const M = {
    wall: std(0xe3d6bf, 0.9), trim: std(0xcdbfa6, 0.7), floor: std(0xffffff, 0.22, 0, { map: tx('tile') }), ceiling: std(0xffffff, 0.95, 0, { map: tx('acoustic') }),
    wood: std(0xffffff, 0.5, 0, { map: tx('cherry') }), steel: std(0xb4b8bc, 0.3, 0.75), dark: std(0x1e1e20, 0.7), fabric: std(0x1c1c1e, 0.9),
    glass, light: glow(0xfff4e0, null, 1.7), carpet: std(0xffffff, 1, 0, { map: tx('carpet') }), brick: std(0xffffff, 0.9, 0, { map: tx('brick') }),
    stone: std(0xe6dcc6, 0.6), bronze: std(0x3b3026, 0.45, 0.4), brass: std(0xc9a457, 0.35, 0.6), white: std(0xf3f2ee, 0.5),
    day: std(0xc8d4dc, 0.3, 0, { emissive: 0xdfe9f2, emissiveIntensity: 0.75 }),
    sign: std(0xffffff, 0.5, 0, { map: at }), screens: glow(0xffffff, at, 1.0), letters: std(0xffffff, 0.6, 0, { map: at, transparent: true, depthWrite: false, alphaTest: 0.02 }),
  };
  M.screens.color.set(0x111111); M.screens.map = at;
  for (const [k, m] of Object.entries(M)) { m.name = `brng_${k}`; if (k !== 'glass' && k !== 'light' && k !== 'day') m.userData.interior = true; }
  return M;
}
/** the drum's window panels follow the time of day */
function todPump(M) {
  let last = '';
  return () => {
    const t = currentTod(); if (t === last) return; last = t;
    M.day.emissive.set(t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : 0xdfe9f2);
    M.day.emissiveIntensity = t === 'night' ? 0.03 : t === 'sunset' ? 0.6 : t === 'overcast' ? 0.65 : 0.75;
  };
}
/**
 * The porch storefront glass (beering.js mats().sglass, the side bays and the transom of the east porch): tinted and near-opaque
 * while the interior is not built or hidden (so the empty massing never shows), clear once the vestibule is drawn.
 */
export function beeringStorefrontGlass() {
  const m = new MeshStandardMaterial({ color: 0x29323b, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.94, depthWrite: false, side: DoubleSide });
  m.name = 'brng_sglass';
  return m;
}

// ---------------------------------------------------------------- the plan (runs twice: dry kit now, meshOnly kit in build)
function* plan(K) {
  const B = (k) => K.buf(k), p3 = (p, y) => [p[0], y, p[1]];
  const qn = (Bk, a, b, c, d, n, uvs) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]); };
  const bx = (k, x0, y0, z0, x1, y1, z1) => K.box(typeof k === 'string' ? B(k) : k, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  const solid = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(R4(x0, z0, x1, z1), y0, y1, op);
  const sbx = (k, x0, y0, z0, x1, y1, z1, op) => { bx(k, x0, y0, z0, x1, y1, z1); solid(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y0, y1, op); };
  // horizontal quad (uv metres), vertical quad a -> b ([x, z]) facing n (uv metres along the wall)
  const hq = (k, x0, z0, x1, z1, y, down = false) => qn(B(k), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const vq = (k, a, b, y0, y1, n, ua = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); qn(B(k), p3(a, y0), p3(b, y0), p3(b, y1), p3(a, y1), n, [[ua, y0], [ua + L, y0], [ua + L, y1], [ua, y1]]); };
  // wall a -> b, y0..y1, facing n, with holes [u0, u1, h0, h1] (u in metres from a)
  const wallH = (k, a, b, y0, y1, n, holes = []) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, P = (u) => [a[0] + ux * u, a[1] + uz * u];
    const U = [...new Set([0, L, ...holes.flatMap((h) => [Math.max(0, h[0]), Math.min(L, h[1])])])].sort((p, q) => p - q);
    const Y = [...new Set([y0, y1, ...holes.flatMap((h) => [Math.max(y0, h[2]), Math.min(y1, h[3])])])].sort((p, q) => p - q);
    for (let j = 0; j + 1 < Y.length; j++) for (let i = 0; i + 1 < U.length; i++) {
      if (U[i + 1] - U[i] < 1e-4 || Y[j + 1] - Y[j] < 1e-4) continue;
      const cu = (U[i] + U[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2;
      if (holes.some((h) => cu > h[0] && cu < h[1] && cy > h[2] && cy < h[3])) continue;
      vq(k, P(U[i]), P(U[i + 1]), Y[j], Y[j + 1], n, U[i]);
    }
  };
  // upright panel centred at x, z facing (nx, nz), width w, y0..y1, atlas uvs BL BR TR TL as seen from the front
  const pnl = (k, x, z, nx, nz, w, y0, y1, uvs) => { const rx = (nz * w) / 2, rz = (-nx * w) / 2; qn(B(k), [x - rx, y0, z - rz], [x + rx, y0, z + rz], [x + rx, y1, z + rz], [x - rx, y1, z - rz], [nx, 0, nz], uvs); };
  const L = (x, y, z, i, d, c = 0xfff1dc) => K.light(x, y, z, { intensity: i, distance: d, color: c });
  // a closed door on a wall face at x = xf (facing sx = +-1) or z = zf (facing sz = +-1): trim frame + cherry leaf + pull
  const doorX = (xf, sx, z0, z1, h = 2.2) => { bx('trim', xf, 0, z0 - 0.07, xf + sx * 0.03, h + 0.07, z1 + 0.07); bx('wood', xf, 0, z0, xf + sx * 0.05, h, z1); bx('steel', xf + sx * 0.05, 0.95, z1 - 0.12, xf + sx * 0.08, 1.15, z1 - 0.09); };
  const doorZ = (zf, sz, x0, x1, h = 2.2) => { bx('trim', x0 - 0.07, 0, zf, x1 + 0.07, h + 0.07, zf + sz * 0.03); bx('wood', x0, 0, zf, x1, h, zf + sz * 0.05); bx('steel', x1 - 0.12, 0.95, zf + sz * 0.05, x1 - 0.09, 1.15, zf + sz * 0.08); };
  const storefront = { mat: 'bronze', revealMat: 'bronze', frameMat: 'bronze', thick: 0.12 };
  const glassPair = (x, za, zb, y1) => { const zm = (za + zb) / 2; K.doubleGlassDoors([x, za], [x, zm], { y1, thick: 0.12, frameMat: 'bronze' }); K.doubleGlassDoors([x, zm], [x, zb], { y1, thick: 0.12, frameMat: 'bronze' }); solid(x - 0.83, zm - 0.12, x + 0.05, zm + 0.12, 0, y1 - 0.01); }; // the seam: mullion + the two back-to-back open leaves (swung 80 deg to -x)

  yield; // the build's synchronous part stays empty
  // ================================================================ floors
  K.slab({ x0: VX0, z0: VZ0, x1: VX1, z1: VZ1 }, 0, { thick: 0.15 }); // vestibule
  K.slab({ x0: HX0, z0: HZ0, x1: HX1, z1: HZ1 }, 0, { thick: 0.15 }); // hall
  K.slab({ x0: SX0, z0: SZ0, x1: SX1, z1: HZ0 }, 0, { thick: 0.15 }); // elevator stub
  K.slab({ x0: HX1, z0: HZ0, x1: LX1, z1: LZ1 }, 0, { thick: 0.15 }); // lounge
  K.slab({ x0: LX1, z0: HZ0, x1: CX1, z1: CZ1 }, 0, { thick: 0.15 }); // corridor stub
  for (const [z0, z1] of DOORS) K.slab({ x0: HX1, z0, x1: AX, z1 }, 0, { thick: 0.15, mat: 'carpet' }); // drum door thresholds
  { // drum: carpet fan + one convex floor collider
    const c = [ROOM.reduce((s, p) => s + p[0], 0) / ROOM.length, ROOM.reduce((s, p) => s + p[1], 0) / ROOM.length], CP = B('carpet'), CE = B('ceiling');
    for (let i = 0; i < ROOM.length; i++) {
      const a = ROOM[i], b = ROOM[(i + 1) % ROOM.length];
      qn(CP, [c[0], 0, c[1]], [a[0], 0, a[1]], [b[0], 0, b[1]], [c[0], 0, c[1]], [0, 1, 0], [c, a, b, c]);
      qn(CE, [c[0], AC, c[1]], [a[0], AC, a[1]], [b[0], AC, b[1]], [c[0], AC, c[1]], [0, -1, 0], [c, a, b, c]);
    }
    K.collide(ROOM, -0.15, 0, { surface: 'carpet', noNav: true, noProxy: true });
  }

  yield;
  // ================================================================ vestibule: porch doors, mid screen, inner storefront, linings
  {
    glassPair(VX1, 196.31, 192.79, 2.99); // the porch's centre door pairs, open (the exterior frames them)
    for (const [z0, z1] of [[196.32, 198.94], [190.16, 192.78]]) solid(VX1 - 0.05, z0, VX1 + 0.05, z1, 0, 3.98); // the porch side bays' glass (drawn by beering.js)
    // mid screen (bronze storefront): door pairs in the centre, side lights, a transom line at 2.55 (photo)
    K.wallWithOpenings([VM, VZ1], [VM, VZ0], { ...storefront, y1: 2.55, doors: [{ u0: 2.65, u1: 6.15, y1: 2.5 }], windows: [{ u0: 0.1, u1: 2.6, y0: 0.1, y1: 2.5 }, { u0: 6.2, u1: 8.7, y0: 0.1, y1: 2.5 }] });
    K.wallWithOpenings([VM, VZ1], [VM, VZ0], { ...storefront, y0: 2.55, y1: VC, windows: [{ u0: 0.1, u1: 2.6, y0: 2.6, y1: 3.8 }, { u0: 2.65, u1: 6.15, y0: 2.6, y1: 3.8 }, { u0: 6.2, u1: 8.7, y0: 2.6, y1: 3.8 }] });
    glassPair(VM, 196.3, 192.8, 2.5);
    // inner storefront into the hall (plan: offset north of the porch axis), a solid wall south of it
    K.wallWithOpenings([VX0, VZ1], [VX0, 196.55], { y1: VC, thick: 0.3 });
    K.wallWithOpenings([VX0, 196.55], [VX0, VZ0], { ...storefront, y1: 2.55, doors: [{ u0: 0.95, u1: 4.55, y1: 2.5 }], windows: [{ u0: 0.1, u1: 0.85, y0: 0.1, y1: 2.5 }, { u0: 4.65, u1: 6.3, y0: 0.1, y1: 2.5 }] });
    K.wallWithOpenings([VX0, 196.55], [VX0, VZ0], { ...storefront, y0: 2.55, y1: VC, windows: [{ u0: 0.1, u1: 0.85, y0: 2.6, y1: 3.8 }, { u0: 0.95, u1: 4.55, y0: 2.6, y1: 3.8 }, { u0: 4.65, u1: 6.3, y0: 2.6, y1: 3.8 }] });
    glassPair(VX0, 195.6, 192.0, 2.5);
    // north and south walls (the south one is the drum's north face), brick linings and a limestone band in the vestibule (photo)
    K.wallWithOpenings([VX1, 190.0], [-177.68, 190.0], { y1: VC, thick: 0.3 });
    K.wallWithOpenings([VX0, 199.45], [VX1, 199.45], { y1: AC, thick: 1.0 });
    vq('brick', [-177.54, VZ0 + 0.01], [VX1, VZ0 + 0.01], 0, VC, [0, 0, 1]); vq('brick', [-177.54, VZ1 - 0.01], [VX1, VZ1 - 0.01], 0, VC, [0, 0, -1]);
    for (const [y0, y1] of [[0, 0.12], [2.62, 2.78]]) { bx('stone', -177.54, y0, VZ0, VX1, y1, VZ0 + 0.05); bx('stone', -177.54, y0, VZ1 - 0.05, VX1, y1, VZ1); }
    hq('dark', -171.75, 192.4, -168.3, 196.7, 0.006); hq('dark', -177.3, 191.7, -172.25, 196.9, 0.006); // walk-off mats
    hq('ceiling', VX0, VZ0, VX1, VZ1, VC, true);
    for (const [x, z] of [[-170.0, 194.55], [-175.0, 192.6], [-175.0, 196.5]]) hq('light', x - 0.15, z - 0.15, x + 0.15, z + 0.15, VC - 0.012, true);
    L(-173.5, 3.6, 194.55, 9, 12);
    K.lightPool(-172.8, 194.55, 3.4, { y: 0.008, intensity: 0.2, sx: 1.4 });
    K.interior({ x0: VX0, z0: VZ0, x1: VX1, z1: VZ1 }, 0, VC, { fog: AIR });
  }

  yield;
  // ================================================================ hall: walls, elevator stub, lounge and corridor stub
  {
    K.wallWithOpenings([-186.9, 221.05], [-186.9, 185.1], { y1: HC, thick: 0.3 }); // west
    K.wallWithOpenings([SX1, 185.1], [CX1, 185.1], { y1: HC, thick: 0.3 }); // north (hall, lounge, corridor)
    K.wallWithOpenings([-186.9, 221.05], [HX1, 221.05], { y1: HC, thick: 0.3 }); // south
    // the hall -> drum wall: two open doors (cherry leaves folded back inside the drum)
    K.wallWithOpenings([-177.2, AZ0], [-177.2, AZ1], { y1: AC, thick: 0.8, doors: DOORS.map(([a, b]) => ({ u0: a - AZ0, u1: b - AZ0, y1: 2.2 })) });
    for (const [a, b] of DOORS) { vq('wood', [AX + 0.03, a - 0.88], [AX + 0.03, a - 0.03], 0, 2.15, [1, 0, 0]); vq('wood', [AX + 0.03, b + 0.03], [AX + 0.03, b + 0.88], 0, 2.15, [1, 0, 0]); }
    // elevator stub (plan): two steel cars each side, call plates, indicators, the black directory; a bulkhead to the hall
    K.wallWithOpenings([-187.4, HZ0], [-187.4, 177.85], { y1: SC, thick: 0.3 });
    K.wallWithOpenings([-183.95, 177.85], [-183.95, HZ0], { y1: SC, thick: 0.3 });
    K.wallWithOpenings([-187.55, 177.85], [-183.8, 177.85], { y1: SC, thick: 0.3 });
    K.wallWithOpenings([-187.55, 185.18], [HX0, 185.18], { y1: HC, thick: 0.15 });
    bx('wall', HX0, SC, 185.1, SX1, HC, 185.4);
    for (const [z0, z1] of [[179.9, 180.9], [182.5, 183.5]]) for (const [xf, s] of [[SX0, 1], [SX1, -1]]) {
      bx('steel', xf, 0, z0 - 0.1, xf + s * 0.04, 2.3, z1 + 0.1); bx('steel', xf, 0, z0, xf + s * 0.07, 2.2, z1); bx('dark', xf + s * 0.07, 0, (z0 + z1) / 2 - 0.006, xf + s * 0.075, 2.2, (z0 + z1) / 2 + 0.006);
      pnl('screens', xf + s * 0.05, (z0 + z1) / 2, s, 0, 0.36, 2.36, 2.5, UV.ind); pnl('sign', xf + s * 0.02, z1 + 0.28, s, 0, 0.12, 1.0, 1.24, UV.call);
    }
    pnl('sign', SX1 - 0.02, 181.7, -1, 0, 1.1, 1.0, 2.3, UV.dir);
    doorZ(SZ0, 1, -186.3, -185.05); // service double door at the stub's end
    hq('ceiling', SX0, SZ0, SX1, HZ0, SC, true); hq('light', -185.9, 179.0, -185.45, 184.2, SC - 0.012, true);
    // hall <-> lounge: bronze glass screen with an open glass door pair (plan), wall over it up to the hall ceiling
    K.wallWithOpenings([HX1, LZ1], [HX1, HZ0], { ...storefront, y1: 2.55, doors: [{ u0: 1.15, u1: 2.95, y1: 2.5 }], windows: [{ u0: 0.1, u1: 1.05, y0: 0.1, y1: 2.5 }, { u0: 3.05, u1: 4.5, y0: 0.1, y1: 2.5 }] });
    K.wallWithOpenings([HX1, LZ1], [HX1, HZ0], { ...storefront, y0: 2.55, y1: LC, windows: [{ u0: 0.1, u1: 4.5, y0: 2.6, y1: 3.25 }] });
    K.wallWithOpenings([HX1, LZ1], [HX1, HZ0], { y0: LC, y1: HC, thick: 0.2 });
    K.doubleGlassDoors([HX1, 188.7], [HX1, 186.9], { y1: 2.5, thick: 0.12, frameMat: 'bronze' });
    // lounge (sofa, side table) and the corridor stub (closed doors, fire doors at the end)
    K.wallWithOpenings([-174.45, CZ1], [-174.45, 190.0], { y1: LC, thick: 0.3 });
    K.wallWithOpenings([LX1, 187.1], [CX1, 187.1], { y1: LC, thick: 0.3 });
    K.wallWithOpenings([-168.85, 185.1], [-168.85, 187.25], { y1: LC, thick: 0.3 });
    K.loungeSeating(-176.1, 188.1, { yaw: PI, n: 1 });
    doorZ(CZ1, -1, -174.3, -173.5); doorZ(CZ1, -1, -171.4, -170.5); doorX(CX1, -1, 185.4, 186.8);
    doorZ(HZ0, 1, -174.0, -172.95); bx('dark', -172.85, 0.1, HZ0, -172.3, 2.2, HZ0 + 0.03); // corridor door with a sidelight
    hq('ceiling', HX1, HZ0, LX1, LZ1, LC, true); hq('ceiling', LX1, HZ0, CX1, CZ1, LC, true);
    for (const [x, z] of [[-176.1, 186.6], [-176.1, 188.6], [-173.0, 186.1], [-170.5, 186.1]]) hq('light', x - 0.14, z - 0.14, x + 0.14, z + 0.14, LC - 0.012, true);
    pnl('screens', CX1 + 0.02, 186.1, -1, 0, 0.4, 2.35, 2.5, UV.exit);
    L(-174.4, 3.0, 186.7, 6, 9);
    K.lightPool(-176.1, 187.6, 2.0, { y: 0.008, intensity: 0.18 });
    K.interior({ x0: SX0, z0: SZ0, x1: SX1, z1: HZ0 }, 0, SC, { fog: AIR });
    K.interior({ x0: HX1, z0: HZ0, x1: LX1, z1: LZ1 }, 0, LC, { fog: AIR });
    K.interior({ x0: LX1, z0: HZ0, x1: CX1, z1: CZ1 }, 0, LC, { fog: AIR });
  }

  yield;
  // ================================================================ hall: finishes (photo: cherry panel wall, seal, tile, downlights)
  {
    const E = [1, 0, 0], xw = HX0 + 0.01;
    // cherry panel wall (horizontal panels, photo) with brass reveals, the two college names and the large seal at mid-height,
    //   a cove light under a cherry-faced soffit
    qn(B('wood'), [xw, 0, 189.5], [xw, 0, 199.5], [xw, 3.1, 199.5], [xw, 3.1, 189.5], E, [[0, 0], [0, 10], [3.1, 10], [3.1, 0]]); // u = height: grain runs along the wall
    for (const y of [1.3, 2.2]) bx('brass', xw, y - 0.015, 189.5, xw + 0.02, y + 0.015, 199.5);
    pnl('letters', xw + 0.03, 197.15, 1, 0, 3.2, 1.75, 2.15, UV.la); pnl('letters', xw + 0.03, 191.95, 1, 0, 3.2, 1.75, 2.15, UV.ed);
    {
      const SG = B('sign'), zc = 194.55, yc = 1.75, rr = 0.75, n = 32, x = xw + 0.03, U = (a) => [(SEAL.cx + SEAL.r * Math.cos(a)) / AW, 1 - (SEAL.cy - SEAL.r * Math.sin(a)) / AH];
      const c = [SEAL.cx / AW, 1 - SEAL.cy / AH];
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI;
        qn(SG, [x, yc, zc], [x, yc + rr * Math.sin(a0), zc - rr * Math.cos(a0)], [x, yc + rr * Math.sin(a1), zc - rr * Math.cos(a1)], [x, yc, zc], E, [c, U(a0), U(a1), c]);
      }
    }
    hq('ceiling', HX0, 189.3, -185.6, 199.7, 3.3, true); bx('wood', -185.63, 3.1, 189.3, -185.57, 3.32, 199.7);
    vq('wall', [-185.6, 189.3], [-185.6, 199.7], 3.32, HC, E); for (const z of [189.3, 199.7]) bx('wall', HX0, 3.3, z - 0.01, -185.6, HC, z + 0.01);
    hq('light', xw, 189.5, xw + 0.12, 199.5, 3.28, true);
    // cherry pilasters with brass diamond inlays, a cork board, the closed doors on the west wall (plan positions)
    for (const z of [204.3, 208.4, 213.2]) {
      bx('wood', HX0, 0, z - 0.3, HX0 + 0.14, 3.1, z + 0.3); bx('brass', HX0 + 0.14, 0, z - 0.3, HX0 + 0.15, 0.12, z + 0.3);
      for (const y of [1.15, 2.15]) qn(B('brass'), [HX0 + 0.145, y - 0.16, z], [HX0 + 0.145, y, z - 0.16], [HX0 + 0.145, y + 0.16, z], [HX0 + 0.145, y, z + 0.16], E);
    }
    pnl('sign', xw + 0.02, 210.8, 1, 0, 3.0, 1.0, 2.5, UV.cork); bx('wood', xw, 0.95, 209.25, xw + 0.04, 2.55, 212.35);
    for (const [z0, z1] of [[185.5, 186.3], [201.5, 202.4], [215.9, 216.8]]) doorX(HX0, 1, z0, z1);
    doorX(HX0, 1, 219.1, 220.0); doorX(HX0, 1, 220.0, 220.88);
    // north wall: the stair doors (closed); south wall: a door between dark sidelights; EXIT signs
    doorZ(HZ0, 1, -180.6, -179.68); doorZ(HZ0, 1, -179.68, -178.75);
    doorZ(HZ1, -1, -181.5, -180.6); for (const [x0, x1] of [[-184.0, -181.6], [-180.5, -178.25]]) bx('dark', x0, 0.1, HZ1 - 0.03, x1, 2.2, HZ1);
    pnl('screens', -181.05, HZ1 - 0.02, 0, -1, 0.4, 2.4, 2.55, UV.exit);
    for (const [a, b] of DOORS) { bx('trim', HX1 - 0.03, 0, a - 0.08, HX1, 2.28, a); bx('trim', HX1 - 0.03, 0, b, HX1, 2.28, b + 0.08); bx('trim', HX1 - 0.03, 2.2, a, HX1, 2.28, b); } // doorway casings
    // TV on the drum wall (photo: lobby screens), facing the panel wall
    bx('dark', HX1 - 0.06, 1.24, 200.85, HX1, 2.16, 202.35); pnl('screens', HX1 - 0.065, 201.6, -1, 0, 1.4, 1.28, 2.12, UV.tv);
    // niches between the hall and the drum wall: a display case and a drinking fountain
    for (const [z0, z1] of NICHE.solid) { solid(NICHE.x0, z0, HX1, z1, 0, HC); vq('wall', [NICHE.x0, z0], [NICHE.x0, z1], 0, HC, [-1, 0, 0]); }
    for (const [z0, z1] of [[209.5, 211.0], [213.1, 214.6]]) {
      solid(NICHE.back, z0, HX1, z1, 0, HC); vq('wall', [NICHE.back, z0], [NICHE.back, z1], 0, 2.4, [-1, 0, 0]);
      vq('wall', [NICHE.x0, z0], [NICHE.back, z0], 0, 2.4, [0, 0, 1]); vq('wall', [NICHE.x0, z1], [NICHE.back, z1], 0, 2.4, [0, 0, -1]);
      bx('wall', NICHE.x0, 2.4, z0, NICHE.back, HC, z1);
    }
    for (const z of [206.25, 217.5]) vq('wall', [NICHE.x0, z], [HX1, z], 0, HC, [0, 0, z < 210 ? -1 : 1]);
    sbx('wood', -179.5, 0, 209.6, -178.25, 0.9, 210.9); sbx('glass', -179.45, 0.9, 209.65, -178.3, 2.1, 210.85); bx('light', -179.45, 2.09, 209.65, -178.3, 2.1, 210.85);
    for (const z of [209.95, 210.5]) bx('brass', -179.0, 0.9, z - 0.12, -178.7, 1.25 + (z % 1) * 0.3, z + 0.12);
    sbx('steel', -178.75, 0.7, 213.45, -178.25, 0.95, 214.25); bx('dark', -178.3, 0.95, 213.5, -178.22, 1.35, 214.2);
    // cherry dado (photo) with a cap rail: west wall (behind the pilasters), drum wall, inner-storefront wall
    const dado = (x, z0, z1, s) => { vq('wood', [x, z0], [x, z1], 0, 0.95, [s, 0, 0]); bx('wood', x, 0.95, z0, x + s * 0.03, 1.0, z1); };
    for (const [z0, z1] of [[186.3, 189.5], [199.5, 201.5], [202.4, 215.9], [216.8, 219.1]]) dado(xw, z0, z1, 1);
    for (const [z0, z1] of [[199.95, 203.52], [205.38, 206.25], [217.5, 218.82], [220.58, 220.9]]) dado(HX1 - 0.01, z0, z1, -1);
    dado(-177.76, 196.55, 198.95, -1);
    // ...and the niche wall between the drum doors: its three faces and both returns (bake-6 review nit)
    for (const [z0, z1] of NICHE.solid) dado(NICHE.x0 - 0.01, z0, z1, -1);
    for (const [z, s] of [[206.24, -1], [217.51, 1]]) { vq('wood', [NICHE.x0 - 0.01, z], [HX1 - 0.01, z], 0, 0.95, [0, 0, s]); bx('wood', NICHE.x0 - 0.04, 0.95, z, HX1 - 0.01, 1.0, z + s * 0.03); }
    for (const [x0, z0, x1, z1] of [[-185.55, 189.6, -178.6, 189.75], [-185.55, 199.25, -178.6, 199.4], [-178.75, 189.75, -178.6, 199.25]]) bx('wood', x0, HC - 0.32, z0, x1, HC, z1); // coffer edge
    // floor border band, acoustic ceiling with round downlights on a 2.4 m grid (photo)
    for (const [x0, z0, x1, z1] of [[-186.3, 185.7, -186.1, 220.45], [-180.25, 185.7, -180.05, 220.45], [-186.1, 185.7, -180.25, 185.9], [-186.1, 220.25, -180.25, 220.45]]) hq('dark', x0, z0, x1, z1, 0.004);
    hq('ceiling', HX0, HZ0, -185.6, 189.3, HC, true); hq('ceiling', HX0, 199.7, -185.6, HZ1, HC, true); hq('ceiling', -185.6, HZ0, HX1, HZ1, HC, true);
    const LT = B('light'), dl = (x, z, y) => { for (let i = 0; i < 8; i++) { const a0 = (i / 8) * 2 * PI, a1 = ((i + 1) / 8) * 2 * PI; qn(LT, [x, y, z], [x + 0.16 * Math.cos(a0), y, z + 0.16 * Math.sin(a0)], [x + 0.16 * Math.cos(a1), y, z + 0.16 * Math.sin(a1)], [x, y, z], [0, -1, 0]); } };
    for (let x = -184.35; x < HX1 - 0.5; x += 2.4) for (let z = 186.6; z < HZ1 - 0.4; z += 2.4) if (!(x > NICHE.x0 - 0.3 && z > 206 && z < 217.7)) dl(x, z, HC - 0.012);
    for (const z of [192, 203.5, 215]) { L(-182.2, 3.5, z, 11, 15); K.lightPool(-182.2, z, 3.4, { y: 0.008, intensity: 0.2, sz: 1.3 }); }
    K.interior({ x0: HX0, z0: HZ0, x1: HX1, z1: HZ1 }, 0, HC, { fog: AIR });
  }

  yield;
  // ================================================================ the drum: walls, windows, colliders
  {
    for (let i = 0; i + 1 < CHAIN.length; i++) {
      const a = CHAIN[i], b = CHAIN[i + 1], oa = OUT[i], ob = OUT[i + 1];
      K.collide([a, b, ob, oa], 0, AC + 0.3);
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(DC[0] - m[0], DC[1] - m[1]), n = [(DC[0] - m[0]) / l, 0, (DC[1] - m[1]) / l];
      if (!WIN.has(i)) { vq('wall', a, b, 0, AC, n); continue; }
      const Ln = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / Ln, uz = (b[1] - a[1]) / Ln, no = [-n[0], -n[2]], ry = Math.atan2(ux, uz) - PI / 2;
      wallH('wall', a, b, 0, AC, n, [[Ln / 2 - 0.8, Ln / 2 + 0.8, WY0, WY1]]);
      const P = (s, o, y) => [m[0] + ux * s + no[0] * o, y, m[1] + uz * s + no[1] * o];
      for (const sg of [-1, 1]) { // splayed reveals from the 1.6 m inner hole to the 1.0 m exterior opening
        const e = [ux * sg * -0.3 + no[0] * 0.15, uz * sg * -0.3 + no[1] * 0.15], rn = [-e[1], 0, e[0]], fix = (rn[0] * -ux * sg + rn[2] * -uz * sg) >= 0 ? 1 : -1;
        qn(B('wall'), P(sg * 0.8, 0, WY0), P(sg * 0.5, 0.15, WY0), P(sg * 0.5, 0.15, WY1), P(sg * 0.8, 0, WY1), [rn[0] * fix, 0, rn[2] * fix]);
      }
      qn(B('wall'), P(-0.8, 0, WY1), P(0.8, 0, WY1), P(0.5, 0.15, WY1), P(-0.5, 0.15, WY1), [0, -1, 0]);
      qn(B('day'), P(-0.5, 0.15, WY0), P(0.5, 0.15, WY0), P(0.5, 0.15, WY1), P(-0.5, 0.15, WY1), n);
      let c = P(0, 0.06, WY0 - 0.02); K.box(B('wood'), c[0], c[1], c[2], 1.72, 0.06, 0.32, ry); // sill
      c = P(0, 0.14, WY0 + 0.7 * (WY1 - WY0)); K.box(B('bronze'), c[0], c[1], c[2], 1.0, 0.06, 0.03, ry); // transom bar
    }
    vq('wall', [VX1, AZ0], NE, 0, AC, [0, 0, 1]); // the porch end of the north face
    vq('wall', [AX, AZ1], IN18, 0, AC, [0, 0, -1]); solid(AX, AZ1, IN18[0] + 0.05, AZ1 + 0.5, 0, AC + 0.3); // south face
    for (let zb = AZ0; zb < AZ1 - 0.01; zb += (AZ1 - AZ0) / 9) { // camera boxes: the drum in z bands
      const z1 = Math.min(AZ1, zb + (AZ1 - AZ0) / 9);
      K.interior({ x0: AX, z0: zb, x1: Math.min(arcX(zb), arcX(z1)), z1 }, 0, AC, { fog: AIR });
    }
  }

  yield;
  // ================================================================ the drum: pods, teaching wall, TVs, ceiling lights
  {
    for (let i = 0; i < PODS.length; i++) {
      const [x, z] = PODS[i];
      K.table(x, z, { r: 0.95, seg: 16, chairs: 9, mat: 'white', legMat: 'steel', chairMat: 'fabric' });
      if (i % 5 === 4) yield;
    }
    // teaching wall: projection screen, lectern station (inferred)
    bx('dark', AX + 0.01, 0.94, 209.42, AX + 0.04, 3.86, 214.58); pnl('screens', AX + 0.05, DC[1], 1, 0, 5.0, 1.0, 3.8, UV.slide);
    sbx('wood', -175.0, 0, 211.3, -174.3, 1.0, 212.7); bx('white', -175.05, 1.0, 211.25, -174.25, 1.04, 212.75);
    // TVs on three facets (each pod group shares a screen)
    for (const i of [3, 9, 15]) {
      const a = CHAIN[i], b = CHAIN[i + 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(DC[0] - m[0], DC[1] - m[1]), nx = (DC[0] - m[0]) / l, nz = (DC[1] - m[1]) / l;
      K.box(B('dark'), m[0] + nx * 0.03, 1.65, m[1] + nz * 0.03, 1.7, 0.98, 0.06, Math.atan2(-nz, nx) - PI / 2); // long side along the facet
      pnl('screens', m[0] + nx * 0.065, m[1] + nz * 0.065, nx, nz, 1.6, 1.2, 2.1, UV.tv);
    }
    for (let x = AX + 1.2; x < -160; x += 2.4) for (let z = AZ0 + 1.2; z < AZ1 - 0.6; z += 2.4) {
      if (x + 0.3 > arcX(z - 0.6) - 0.4 || x + 0.3 > arcX(z + 0.6) - 0.4) continue;
      hq('light', x - 0.3, z - 0.6, x + 0.3, z + 0.6, AC - 0.012, true);
    }
    for (const [x, z] of [[-170.5, 205.5], [-166.0, 212.5], [-170.5, 220.0]]) { L(x, 3.8, z, 12, 15); K.lightPool(x, z, 4.0, { y: 0.008, intensity: 0.16 }); }
  }
}

// ---------------------------------------------------------------- module hook (beering.js)
/**
 * The walk-in ground floor: colliders (world), interiorBoxes, navOpen and light descriptors now (dry kit), meshes and materials in
 * interior.build() (sliced, a single build per page), canvases and materials made ahead in interior.warm.
 * ctx: { BY (module floor y), glass (beering.js's porch storefront glass, beeringStorefrontGlass; cleared while drawn) }
 */
export function beeringInterior(ctx = {}) {
  const BY = ctx.BY ?? 0.05, o = { baseY: BY, origin: [0, 0], yaw: 0, name: 'beering-interior' };
  const Dk = createInterior({ ...o, dry: true });
  runPlan(plan(Dk));
  const { solids, boxes, interiorBoxes, lights, navOpen } = Dk.finish();
  const glass = ctx.glass || null;
  let warmM = null, building = null, pump = null, grp = null, shown = null;
  const setGlass = (on) => {
    if (!glass || on === shown) return; shown = on;
    glass.color.set(on ? 0xd6e4ea : 0x29323b); glass.opacity = on ? 0.16 : 0.94; glass.roughness = on ? 0.05 : 0.08; glass.needsUpdate = true;
  };
  return {
    update: () => { if (pump) pump(); setGlass(!!(grp?.visible && grp.parent)); },
    solids, boxes, interiorBoxes, lights, navOpen,
    interior: {
      // the porch glass clears once the vestibule is drawn (contents hidden past 40 m)
      anchor: [-176, 204], radius: 120, show: 40, see: 120,
      entrances: [[-167.5, 194.55, BY + 1.2]],
      warm: [...Object.keys(TEXF).map((k) => () => tx(k)), () => { warmM ??= materials(); }],
      // one build only (re-entry mid-build or a retry gets the same promise); the plan runs ~2 ms a frame
      build: () => (building ??= (async () => {
        const M = warmM ?? materials(), K = createInterior({ ...o, materials: M, meshOnly: true });
        warmM = null; pump = todPump(M); pump(); await runPlan(plan(K), 2);
        const { tris } = K.finish();
        K.group.userData.tris = tris;
        K.group.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; }); // interior: no sun-shadow streaks
        grp = K.group;
        return { group: K.group };
      })()),
    },
  };
}
