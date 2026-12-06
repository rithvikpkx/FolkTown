// Lilly Hall of Life Sciences: lazy interior (academic-core alt team, interiors phase, 6 Dec 2026).
// Frame: createInterior origin [-325.1, 397.2] (the centre door bay's glass plane in the limestone frame), yaw 0: local x =
// world x + 325.1, local +z = world south (into the building), y 0 = the stair landing (world 1.4).
// Behind the centre doors of the State Street pavilion:
//   Lobby (x -11.4..11.4, z 0.3..8.8, ceiling 3.6): terrazzo, the storefront behind the five limestone bays (the centre bay's
//     doors open), the building sign on the bulkhead, a TV and the directory, benches, a stair door, recessed downlights.
//   Long corridor (x -57.9..11.4, z 8.8..11.6, ceiling 3.0) running west into the north-west wing behind the lobby: two-tone
//     VCT, cream painted walls, oak doors with louvres and vision strips (room signs), oak-framed cork boards, a fountain,
//     2x4 lay-in ceiling with troffers, EXIT doors at both ends.
//   LILY 1105 (x -55.9..-24.9, z 11.9..27.9, ceiling 7.0) through a door off the corridor at the front: 446 seats in 24
//     tiered table rows rising west from the stage (two banks, a centre and two side aisles), tan split-face block, a dark
//     acoustic grid ceiling with troffers, whiteboards, the projection screen, a lectern and the instructor desk.
// References: reference/alt/lilly/interior: i01 a Lilly lecture hall (English106 on Flickr, CC BY 2.0: split-face block,
// dark ceiling grid, oak modesty panels, laminate table rows, black swivel chairs, concrete steps); i02 a Lilly corridor
// (all rights reserved, needs-clearance: cream walls, oak louvred doors with vision panels, cork boards, VCT, 2x4 lay-in);
// i03 the Registrar's LILY 1105 seating chart (446 seats, table rows, two banks; needs-clearance). The LOBBY AND CORRIDOR
// LAYOUT IS INFERRED, as is 1105's position in the wing; kept generic. Canvas textures are generated in code. Deterministic.
// Sliced: lillyPlan is a generator that yields between rooms (runPlan); the materials are lazy (interior.warm paints them).
// The 446 chairs are one InstancedMesh (lillySeats) from the seat list the mesh pass returns.
import { InstancedMesh, Matrix4 } from 'three';
import { std, Buf } from './common.js';
import { T, cv, ctex, hasDOM } from './g3-southwest-kit.js';

/** plan constants (local; y from the landing) */
export const LLI = {
  LX0: -11.4, LX1: 11.4, LZ0: 0.3, LZ1: 8.8, LC: 3.6,
  CX0: -57.9, CZ1: 11.6, CC: 3.0,
  HX0: -55.9, HX1: -24.9, HZ0: 11.9, HZ1: 27.9, HC: 7.0,
  SX: -28.5, TR: 1.1, RISE: 0.16, ROWS: 24,
  DX: -26.7, DW: 1.8, DH: 2.3,
  BAYS: [-8.08, -4.04, 0, 4.04, 8.08], BW: 1.1, DTOP: 2.32, OTOP: 2.9,
  A0: 13.0, A1: 19.25, B0: 20.55, B1: 26.8, PITCH: 0.625,
};
/** seats per row: [bank A (north of the centre aisle), bank B] (446 in all) */
export const llRowSeats = (i) => (i === 0 ? [6, 8] : i <= 20 ? [10, 10] : i <= 22 ? [5, 6] : [5, 5]);

const rect = (x0, z0, x1, z1) => [[Math.min(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.max(z0, z1)], [Math.min(x0, x1), Math.max(z0, z1)]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

// ---- canvas textures (generated) ----
function aoTexture() { // contact shadow ramp: dark at v = 0, clear at v = 1
  const c = cv(4, 64), g = c.getContext('2d'), gr = g.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, 'rgba(18,18,22,0.42)'); gr.addColorStop(0.35, 'rgba(18,18,22,0.16)'); gr.addColorStop(1, 'rgba(18,18,22,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const t = ctex(c); t.wrapS = t.wrapT = 1001;
  return t;
}
function exitTexture() {
  const c = cv(128, 54), g = c.getContext('2d');
  g.fillStyle = '#140c0c'; g.fillRect(0, 0, 128, 54);
  g.strokeStyle = '#5a1e1e'; g.lineWidth = 3; g.strokeRect(3, 3, 122, 48);
  g.fillStyle = '#ff4a3a'; g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('EXIT', 64, 29);
  return ctex(c);
}
// split-face block (the hall's tan walls in i01): 0.4 x 0.2 m units in running bond, a rough face; canvas 0.8 x 0.4 m
function sfbTexture() {
  const c = cv(256, 128), g = c.getContext('2d'), r = rng(131);
  g.fillStyle = '#9c8a6c'; g.fillRect(0, 0, 256, 128);
  for (let j = 0; j < 2; j++) for (let i = -1; i < 3; i++) {
    const x = i * 128 + (j ? 64 : 0), y = j * 64, t = r();
    g.fillStyle = t < 0.33 ? '#c4ad86' : t < 0.66 ? '#bca57e' : '#c9b48f'; g.fillRect(x + 2, y + 2, 124, 60);
    for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(${r() < 0.55 ? '70,56,36' : '240,226,200'},${(0.06 + r() * 0.12).toFixed(3)})`; g.fillRect(x + 3 + r() * 120, y + 3 + r() * 56, 1 + r() * 4, 1 + r() * 3); }
    const gr = g.createLinearGradient(0, y + 2, 0, y + 62); gr.addColorStop(0, 'rgba(255,248,230,0.10)'); gr.addColorStop(1, 'rgba(40,30,20,0.12)');
    g.fillStyle = gr; g.fillRect(x + 2, y + 2, 124, 60);
  }
  return ctex(c);
}
function vctTexture() { // 12-inch VCT, two tones laid in a checker with speckle; 4 x 4 per 1.22 m
  const c = cv(256, 256), g = c.getContext('2d'), r = rng(137);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 64, y = j * 64, alt = (i + j) % 2;
    g.fillStyle = alt ? '#b9b09d' : '#d2cab8'; g.fillRect(x, y, 64, 64);
    for (let k = 0; k < 140; k++) { g.fillStyle = `rgba(${r() < 0.6 ? '120,110,92' : '240,234,220'},${(0.14 + r() * 0.2).toFixed(3)})`; g.fillRect(x + r() * 63, y + r() * 63, 1 + r() * 1.6, 1 + r() * 1.6); }
    g.fillStyle = 'rgba(90,84,72,0.3)'; g.fillRect(x, y, 64, 1); g.fillRect(x, y, 1, 64);
  }
  return ctex(c);
}
function terrazzoTexture() { // warm grey terrazzo with chips, a brass divider on the 2 m grid
  const c = cv(256, 256), g = c.getContext('2d'), r = rng(139);
  g.fillStyle = '#c9c0b0'; g.fillRect(0, 0, 256, 256);
  const P = ['#efe9de', '#a89f90', '#7d7466', '#e2d6bf', '#5e5a54', '#9a8a70'];
  for (let k = 0; k < 2600; k++) { g.fillStyle = P[Math.floor(r() * P.length)]; const s = 1 + r() * 3.2; g.fillRect(r() * 256, r() * 256, s, s * (0.6 + r() * 0.8)); }
  g.fillStyle = '#9a7a44'; g.fillRect(0, 0, 256, 2); g.fillRect(0, 0, 2, 256);
  return ctex(c);
}
function concTexture() { // sealed concrete steps: warm grey with fines
  const c = cv(128, 128), g = c.getContext('2d'), r = rng(149);
  g.fillStyle = '#8f8a82'; g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '60,56,50' : '200,194,184'},${(0.08 + r() * 0.14).toFixed(3)})`; g.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2); }
  return ctex(c);
}
function layInTexture() { // 2 x 4 ft lay-in tiles (fissured) in a white tee grid; canvas 1.2 x 1.2 m (two tiles)
  const c = cv(256, 256), g = c.getContext('2d'), r = rng(151);
  g.fillStyle = '#ecebe6'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 1600; k++) { g.fillStyle = `rgba(110,108,100,${(0.08 + r() * 0.18).toFixed(3)})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1); }
  g.fillStyle = '#d6d5cf'; g.fillRect(0, 0, 4, 256); g.fillRect(128, 0, 4, 256); g.fillRect(0, 0, 256, 4);
  g.fillStyle = '#f8f8f5'; g.fillRect(1, 0, 2, 256); g.fillRect(129, 0, 2, 256); g.fillRect(0, 1, 256, 2);
  return ctex(c);
}
function acDarkTexture() { // the hall's dark acoustic ceiling (i01): brown-black panels in a dark grid; canvas 1.2 x 1.2 m
  const c = cv(256, 256), g = c.getContext('2d'), r = rng(157);
  g.fillStyle = '#3e342b'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 1400; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,16,12' : '96,82,66'},${(0.12 + r() * 0.2).toFixed(3)})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1); }
  g.fillStyle = '#1e1a16'; g.fillRect(0, 0, 5, 256); g.fillRect(128, 0, 5, 256); g.fillRect(0, 0, 256, 5); g.fillRect(0, 128, 256, 5);
  return ctex(c);
}
function corkTexture() {
  const c = cv(128, 128), g = c.getContext('2d'), r = rng(163);
  g.fillStyle = '#b48a5a'; g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 900; k++) { g.fillStyle = r() < 0.5 ? 'rgba(90,60,30,0.35)' : 'rgba(220,180,130,0.35)'; g.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2); }
  return ctex(c);
}

// one 1024 x 1024 atlas for the printed things (one draw)
const AT = 1024;
export const LL_ATLAS = {
  sign: [0, 0, 1024, 180],
  directory: [0, 180, 320, 256],
  tv: [0, 436, 320, 256],
  flyer: (i) => [320 + (i % 4) * 176, 180 + Math.floor(i / 4) * 256, 176, 256],
  roomSign: (k) => [k * 128, 692, 128, 64],
  board: [0, 756, 512, 268],
  screen: [512, 756, 512, 268],
};
const ROOMS = ['1105', '1112', '1120', '1128', '1136', '1144', '1152', 'STAIR'];
function atlasTexture() {
  const c = cv(AT, AT), g = c.getContext('2d'), F = 'Arial, Helvetica, sans-serif';
  g.fillStyle = '#2a2e34'; g.fillRect(0, 0, AT, AT);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // ---- building sign: brushed letters on a dark panel ----
  { const [x, y, w, h] = LL_ATLAS.sign;
    g.fillStyle = '#23262b'; g.fillRect(x, y, w, h); g.fillStyle = '#cfb991'; g.fillRect(x, y + h - 10, w, 6);
    g.fillStyle = '#f2efe6'; g.font = 'bold 84px Georgia, "Times New Roman", serif'; g.fillText('LILLY HALL', x + w / 2, y + 66);
    g.fillStyle = '#d8d2c4'; g.font = '34px Georgia, "Times New Roman", serif'; g.fillText('of Life Sciences', x + w / 2, y + 128); }
  // ---- directory board ----
  { const [x, y, w, h] = LL_ATLAS.directory;
    g.fillStyle = '#1c2026'; g.fillRect(x, y, w, h); g.fillStyle = '#cfb991'; g.fillRect(x, y, w, 30);
    g.fillStyle = '#1c2026'; g.font = `bold 17px ${F}`; g.fillText('BUILDING DIRECTORY', x + w / 2, y + 16);
    g.textAlign = 'left';
    const L = [['Biological Sciences', 1], ['  Main office', 0], ['  Teaching labs', 0], ['Agronomy', 1], ['Botany & Plant Pathology', 1], ['Classrooms', 1], ['  Lecture hall 1105', 0], ['  Rooms 1112 - 1152', 0], ['Stairs / elevator', 1]];
    L.forEach(([t, b], i) => { g.fillStyle = b ? '#cfb991' : '#e8e6e0'; g.font = `${b ? 'bold ' : ''}15px ${F}`; g.fillText(t, x + 18, y + 54 + i * 21); });
    g.textAlign = 'center'; }
  // ---- TV: welcome slide ----
  { const [x, y, w, h] = LL_ATLAS.tv, gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, '#10241a'); gr.addColorStop(1, '#244a36'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = '#cfb991'; g.fillRect(x, y + 60, w, 4);
    g.fillStyle = '#ffffff'; g.font = `bold 26px ${F}`; g.fillText('Welcome to', x + w / 2, y + 26); g.fillText('Lilly Hall', x + w / 2, y + 48);
    g.font = `bold 18px ${F}`; g.fillStyle = '#cfb991'; g.fillText('THIS WEEK', x + w / 2, y + 92);
    g.font = `15px ${F}`; g.fillStyle = '#e8f4ee';
    ['Biology seminar series', 'Fri 3:30 PM  LILY 1105', 'BIOL 11000 help room', 'Mon-Thu 6 - 9 PM', 'Undergrad research fair'].forEach((t, i) => g.fillText(t, x + w / 2, y + 122 + i * 24)); }
  // ---- flyers ----
  const FL = [['BIOLOGY', 'SEMINAR', '#2f6a3a', '#ffffff'], ['BIOL 11000', 'HELP ROOM', '#24489a', '#ffffff'], ['PLANT', 'SALE', '#9cc83c', '#1a2a10'], ['RESEARCH', 'POSTERS', '#c8302a', '#fff4e0'],
    ['PRE-MED', 'CLUB', '#6a3a7a', '#ffffff'], ['GREEN-', 'HOUSE TOUR', '#3a8a5a', '#ffffff'], ['LAB TA', 'WANTED', '#cfb991', '#1a1a1a'], ['GENETICS', 'TALK', '#e87a2a', '#ffffff']];
  FL.forEach(([a, b, bg, fg], i) => {
    const [x, y, w, h] = LL_ATLAS.flyer(i);
    g.fillStyle = '#f4f2ec'; g.fillRect(x + 4, y + 4, w - 8, h - 8); g.fillStyle = bg; g.fillRect(x + 10, y + 10, w - 20, 120);
    g.fillStyle = fg; g.font = `bold ${a.length > 8 ? 18 : 24}px ${F}`; g.fillText(a, x + w / 2, y + 52); g.font = `bold ${b.length > 8 ? 20 : 30}px ${F}`; g.fillText(b, x + w / 2, y + 92);
    g.fillStyle = '#4a4e56'; for (let k = 0; k < 6; k++) g.fillRect(x + 22, y + 146 + k * 14, (w - 44) * (0.55 + ((i * 7 + k * 3) % 5) * 0.09), 5);
    g.fillStyle = '#9a9c9e'; for (let k = 0; k < 7; k++) g.fillRect(x + 14 + k * 21, y + h - 34, 10, 22); // tear-off tabs
  });
  // ---- room signs ----
  ROOMS.forEach((t, k) => {
    const [x, y, w, h] = LL_ATLAS.roomSign(k);
    g.fillStyle = '#3a3e44'; g.fillRect(x + 2, y + 2, w - 4, h - 4); g.fillStyle = '#cfb991'; g.fillRect(x + 2, y + h - 12, w - 4, 4);
    g.fillStyle = '#ffffff'; g.font = `bold ${t.length > 4 ? 24 : 30}px ${F}`; g.fillText(t, x + w / 2, y + 26);
  });
  // ---- whiteboard ----
  { const [x, y, w, h] = LL_ATLAS.board;
    g.fillStyle = '#f7f7f4'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(120,130,150,0.08)'; for (let k = 0; k < 9; k++) g.fillRect(x + 24 + k * 50, y + 40 + (k % 3) * 52, 80, 26);
    g.textAlign = 'left'; g.font = '22px "Comic Sans MS", "Marker Felt", Arial, sans-serif';
    g.fillStyle = '#1f3c8a'; g.fillText('BIOL 11000  -  Week 9', x + 20, y + 34);
    g.fillStyle = '#222'; g.fillText('Glycolysis -> Krebs cycle -> ETC', x + 20, y + 84); g.fillText('~ 32 ATP per glucose', x + 46, y + 116);
    g.fillStyle = '#b02a2a'; g.fillText('Exam 2: Thursday, 8 PM', x + 20, y + 170);
    g.fillStyle = '#1f6a3a'; g.fillText('Lab report due Fri', x + 20, y + 212);
    g.textAlign = 'center'; }
  // ---- projection slide ----
  { const [x, y, w, h] = LL_ATLAS.screen;
    g.fillStyle = '#f6f4ee'; g.fillRect(x, y, w, h);
    g.fillStyle = '#1a1a1a'; g.fillRect(x, y, w, 42); g.fillStyle = '#cfb991'; g.fillRect(x, y + 42, w, 5);
    g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = `bold 20px ${F}`; g.fillText('BIOL 11000  Fundamentals of Biology', x + 16, y + 22);
    g.fillStyle = '#1e2a3a'; g.font = `bold 19px ${F}`; g.fillText('Cellular respiration', x + 16, y + 76);
    g.fillStyle = '#3a4250'; g.font = `15px ${F}`;
    ['• Glycolysis (cytoplasm)', '• Pyruvate oxidation', '• Citric acid cycle', '• Oxidative phosphorylation'].forEach((t, i) => g.fillText(t, x + 24, y + 110 + i * 28));
    g.strokeStyle = '#2f6a3a'; g.lineWidth = 3; g.beginPath(); g.ellipse(x + 410, y + 160, 70, 42, 0, 0, Math.PI * 2); g.stroke(); // a mitochondrion
    g.beginPath(); for (let k = 0; k <= 8; k++) { const px = x + 350 + k * 15, py = y + 160 + (k % 2 ? -22 : 22); if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke();
    g.fillStyle = '#9a9c9e'; g.font = `12px ${F}`; g.fillText('Purdue University  ·  Department of Biological Sciences', x + 16, y + h - 12);
    g.textAlign = 'center'; }
  return ctex(c);
}

const lazyMats = (defs) => { const o = {}, c = {}; for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) }); return o; };
/** interior materials (lazy: each property builds its material and canvas on first read, so interior.warm can slice them) */
export function lillyInteriorMats() {
  const m = (color, roughness = 0.85, o = {}) => { const s = std({ color, roughness, ...o }); s.userData.interior = true; s.userData.lampLit = true; return s; };
  const mapped = (s, t, rx, ry = rx) => { if (t) { s.map = t; t.repeat.set(rx, ry); } return s; };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const canvas = (fn, base, rough, ei = 0, rx = 1, ry = 1, o = {}) => {
    const t = hasDOM ? fn() : null;
    const s = m(t ? 0xffffff : base, rough, { ...o, ...(ei > 0 ? (t ? { emissive: 0xffffff, emissiveIntensity: ei, emissiveMap: t } : { emissive: base, emissiveIntensity: 0.5 }) : {}) });
    if (t) { s.map = t; t.repeat.set(rx, ry); }
    return s;
  };
  // painted surfaces: almost no probe (the lawn outside tints them green), a little warm self-light
  const paint = { emissive: 0xfff2e2, emissiveIntensity: 0.08, envMapIntensity: 0.06 };
  return lazyMats({
    terr: () => canvas(terrazzoTexture, 0xc9c0b0, 0.3, 0, 1 / 2, 1 / 2, { envMapIntensity: 0.45 }),
    vct: () => canvas(vctTexture, 0xc6bdab, 0.45, 0, 1 / 1.22, 1 / 1.22, { envMapIntensity: 0.3 }),
    conc: () => canvas(concTexture, 0x8f8a82, 0.85, 0, 1 / 1.5, 1 / 1.5, { envMapIntensity: 0.15 }),
    ceil: () => m(0xf2eee6, 0.92, { emissive: 0xfff2e2, emissiveIntensity: 0.14, envMapIntensity: 0.05 }),
    layIn: () => canvas(layInTexture, 0xecebe6, 0.92, 0.12, 1 / 1.2, 1 / 1.2, { envMapIntensity: 0.05 }),
    acD: () => canvas(acDarkTexture, 0x3e342b, 0.95, 0, 1 / 1.2, 1 / 1.2, { envMapIntensity: 0.05 }),
    sfb: () => canvas(sfbTexture, 0xc0a982, 0.92, 0.05, 1 / 0.8, 1 / 0.4, { envMapIntensity: 0.06 }),
    wall: () => m(0xeee3c8, 0.9, paint),
    base: () => m(0x26282a, 0.6),
    oak: () => mapped(m(0xb98a52, 0.5), T('hifi/univ/oak.jpg'), 1 / 1.2),
    dark: () => m(0x1e2226, 0.6),
    steel: () => m(0xb8bcc0, 0.35, { metalness: 0.7 }),
    day: () => emi(0xdfe6ea, 0.72),
    vis: () => m(0x2c353b, 0.12, { metalness: 0.3, envMapIntensity: 0.8 }),
    lightS: () => emi(0xfff6e8, 1.5),
    atlas: () => canvas(atlasTexture, 0x2a2e34, 0.6, 0.14),
    screenL: () => canvas(atlasTexture, 0x2a2e34, 0.6, 0.6), // the TV and projection slide: the same atlas, lit
    aoS: () => (() => { const s = m(0xffffff, 1, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); const t = hasDOM ? aoTexture() : null; if (t) s.map = t; else s.opacity = 0.2; return s; })(),
    exit: () => canvas(exitTexture, 0x3a0c0c, 0.6, 1.4),
    cork: () => canvas(corkTexture, 0xb48a5a, 0.95, 0, 1 / 0.5, 1 / 0.5),
    laminate: () => m(0xe4dccb, 0.45),
    white: () => m(0xf4f4f0, 0.5),
    chairV: () => m(0xffffff, 0.6, { vertexColors: true }),
  });
}

/**
 * The whole interior on kit K (createInterior with origin [-325.1, 397.2], yaw 0, baseY 1.4). dry: colliders, lights, nav
 * only (the eager pass in lilly.js); otherwise geometry only (the lazy build), returning { seats } (local [x, y, z] chair
 * positions for lillySeats). A generator: it yields between rooms.
 */
export function* lillyPlan(K, dry = false) {
  const { LX0, LX1, LZ0, LZ1, LC, CX0, CZ1, CC, HX0, HX1, HZ0, HZ1, HC, SX, TR, RISE, ROWS, DX, DW, DH, BAYS, BW, DTOP, OTOP, A1, B0, PITCH } = LLI;
  const B = (k) => K.buf(k);
  const qn = (k, a, b, c, d, n, uvs) => {
    if (dry) return;
    const Bf = B(k);
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs);
    else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
  };
  const tn = (k, a, b, c, n) => {
    if (dry) return;
    const Bf = B(k), ua = [a[0], a[2]], ub = [b[0], b[2]], uc = [c[0], c[2]];
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.tri(a, b, c, ua, ub, uc); else Bf.tri(a, c, b, ua, uc, ub);
  };
  const bx = (k, x0, y0, z0, x1, y1, z1) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); };
  const fl = (k, x0, z0, x1, z1, y = 0) => qn(k, [x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [0, 1, 0], [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]);
  const ce = (k, x0, z0, x1, z1, y) => qn(k, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const pan = (k, cx, cy, cz, w, h, n, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => {
    const r = [n[2], 0, -n[0]], hw = w / 2, hh = h / 2, P = (a, b) => [cx + r[0] * a, cy + b, cz + r[2] * a];
    qn(k, P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), n, uv);
  };
  const cellUV = ([x, y, cw, chh]) => { const u0 = x / AT, u1 = (x + cw) / AT, v1 = 1 - y / AT, v0 = 1 - (y + chh) / AT; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
  const cell = (cx, cy, cz, w, h, n, c, k = 'atlas') => pan(k, cx, cy, cz, w, h, n, cellUV(c));
  // contact darkening (aoS ramp, dark at the junction)
  const ao = (p0, p1, n, y, dir, h, off = 0.012, fw = 0) => {
    if (dry) return;
    const A = [p0[0] + n[0] * off, y, p0[1] + n[1] * off], Bp = [p1[0] + n[0] * off, y, p1[1] + n[1] * off], up = (p, d) => [p[0], p[1] + d, p[2]];
    if (h > 0) qn('aoS', A, Bp, up(Bp, dir * h), up(A, dir * h), [n[0], 0, n[1]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (fw > 0) {
      const yy = y + dir * 0.004, out = (p) => [p[0] + n[0] * fw, yy, p[2] + n[1] * fw];
      const a2 = [A[0], yy, A[2]], b2 = [Bp[0], yy, Bp[2]];
      qn('aoS', a2, b2, out(b2), out(a2), [0, dir, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  };
  // box against an axis-aligned wall face: p0..p1 along the face, n ([x, z]) into the room, from off to off + dep, y0..y1
  const onWall = (k, p0, p1, n, y0, y1, dep, off = 0) => {
    const a = off, b = off + dep;
    bx(k, Math.min(p0[0], p1[0]) + Math.min(n[0] * a, n[0] * b), y0, Math.min(p0[1], p1[1]) + Math.min(n[1] * a, n[1] * b),
      Math.max(p0[0], p1[0]) + Math.max(n[0] * a, n[0] * b), y1, Math.max(p0[1], p1[1]) + Math.max(n[1] * a, n[1] * b));
  };
  const runs = (a, b, cuts = []) => {
    const ax = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1, lo = Math.min(a[ax], b[ax]), hi = Math.max(a[ax], b[ax]), out = [];
    let at = lo;
    for (const [c0, c1] of [...cuts].sort((p, q) => p[0] - q[0])) { if (c0 > at + 0.02) out.push([at, Math.min(c0, hi)]); at = Math.max(at, c1); }
    if (hi > at + 0.02) out.push([at, hi]);
    return out.map(([s0, s1]) => (ax === 0 ? [[s0, a[1]], [s1, a[1]]] : [[a[0], s0], [a[0], s1]]));
  };
  // cove base + floor/ceiling contact shadows along a wall face, cut at openings
  const skirt = (a, b, n, cuts, ceil) => {
    for (const [p0, p1] of runs(a, b, cuts)) { onWall('base', p0, p1, n, 0, 0.1, 0.012); ao(p0, p1, n, 0.1, 1, 0.22, 0.014); ao(p0, p1, n, 0, 1, 0, 0.014, 0.28); }
    if (ceil) ao(a, b, n, ceil, -1, 0.35, 0.012, 0.25);
  };
  // n-gon prism (vertical), sides + optional caps
  const prism = (k, cx, cz, r, n, y0, y1, o = {}) => {
    if (dry) return;
    const P = (i, y) => { const a = ((i % n) / n) * Math.PI * 2 + Math.PI / n; return [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) {
      const am = ((i + 0.5) / n) * Math.PI * 2 + Math.PI / n, s0 = (i / n) * Math.PI * 2 * r, s1 = ((i + 1) / n) * Math.PI * 2 * r;
      if (o.sides !== false) qn(k, P(i, y0), P(i + 1, y0), P(i + 1, y1), P(i, y1), [Math.sin(am), 0, Math.cos(am)], [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
      if (o.top !== false) tn(k, [cx, y1, cz], P(i, y1), P(i + 1, y1), [0, 1, 0]);
      if (o.bot !== false) tn(k, [cx, y0, cz], P(i, y0), P(i + 1, y0), [0, -1, 0]);
    }
  };
  const exitSign = (cx, cy, cz, n) => {
    const t = [-n[1], n[0]];
    onWall('dark', [cx - t[0] * 0.33, cz - t[1] * 0.33], [cx + t[0] * 0.33, cz + t[1] * 0.33], n, cy - 0.15, cy + 0.15, 0.04);
    pan('exit', cx + n[0] * 0.045, cy, cz + n[1] * 0.045, 0.6, 0.25, [n[0], 0, n[1]]);
  };
  // 2x4 troffer flush with a ceiling at y (long axis along ax)
  const troffer = (x, z, y, ax = 'z') => {
    const hx = ax === 'z' ? 0.29 : 0.59, hz = ax === 'z' ? 0.59 : 0.29;
    bx('lightS', x - hx, y - 0.02, z - hz, x + hx, y, z + hz); bx('steel', x - hx - 0.02, y - 0.012, z - hz - 0.02, x + hx + 0.02, y - 0.002, z + hz + 0.02);
  };
  const downlight = (x, z, y) => prism('lightS', x, z, 0.1, 10, y - 0.01, y, { top: false, sides: false });
  // closed oak door (i02): oak leaf in an oak frame, a dark louvre low down, a narrow vision strip; room sign k beside it
  const closedDoor = (p, n, w = 0.92, h = 2.15, k = -1) => {
    const t = [-n[1], n[0]], A = (s) => [p[0] + t[0] * s, p[1] + t[1] * s];
    onWall('oak', A(-w / 2), A(w / 2), n, 0, h, 0.02);
    onWall('oak', A(-w / 2 - 0.07), A(-w / 2), n, 0, h + 0.07, 0.045); onWall('oak', A(w / 2), A(w / 2 + 0.07), n, 0, h + 0.07, 0.045);
    onWall('oak', A(-w / 2 - 0.07), A(w / 2 + 0.07), n, h, h + 0.07, 0.045);
    onWall('dark', A(-w / 2 + 0.16), A(w / 2 - 0.16), n, 0.15, 0.55, 0.026); // louvre
    for (let y = 0.2; y < 0.53; y += 0.07) onWall('oak', A(-w / 2 + 0.16), A(w / 2 - 0.16), n, y, y + 0.025, 0.032);
    onWall('vis', A(-w / 2 + 0.14), A(-w / 2 + 0.26), n, 1.05, 1.9, 0.024); // vision strip (hinge side)
    const hx = A(w / 2 - 0.12); bx('steel', hx[0] + n[0] * 0.02 - 0.03, 0.98, hx[1] + n[1] * 0.02 - 0.03, hx[0] + n[0] * 0.07 + 0.03, 1.04, hx[1] + n[1] * 0.07 + 0.03);
    if (k >= 0) { const sp = A(w / 2 + 0.38); cell(sp[0] + n[0] * 0.012, 1.55, sp[1] + n[1] * 0.012, 0.3, 0.15, [n[0], 0, n[1]], LL_ATLAS.roomSign(k)); }
  };
  // oak-framed cork board with flyers on a wall face, centred at c along it
  let fi = 0;
  const cork = (face, c, w, n) => {
    const P = (s) => (n[0] === 0 ? [c + s, face] : [face, c + s]);
    onWall('oak', P(-w / 2 - 0.04), P(w / 2 + 0.04), n, 0.96, 2.04, 0.025);
    onWall('cork', P(-w / 2), P(w / 2), n, 1.0, 2.0, 0.03);
    const cnt = Math.max(2, Math.floor(w / 0.36));
    for (let i = 0; i < cnt; i++) {
      const s = -w / 2 + w * (i + 0.5) / cnt, y = 1.5 + ((i * 37 + fi * 11) % 5 - 2) * 0.06, q = P(s);
      cell(q[0] + n[0] * 0.033, y, q[1] + n[1] * 0.033, 0.27, 0.39, [n[0], 0, n[1]], LL_ATLAS.flyer(fi++ % 8));
    }
  };
  const poster = (face, c, n, i) => {
    const P = (s) => (n[0] === 0 ? [c + s, face] : [face, c + s]), q = P(0);
    onWall('dark', P(-0.4), P(0.4), n, 1.3, 2.36, 0.02);
    cell(q[0] + n[0] * 0.022, 1.83, q[1] + n[1] * 0.022, 0.72, 1.0, [n[0], 0, n[1]], LL_ATLAS.flyer(i));
  };
  const SURF = 'concrete';
  const W = (a, b, o) => K.wallWithOpenings(a, b, { thick: 0.3, surface: SURF, mat: 'wall', revealMat: o.mat ?? 'wall', ...o });

  // =============================== shell ===============================
  // storefront behind the five limestone bays: the centre bay's doors open (to 2.32, a glazed transom to 2.9), the side bays glazed
  W([-11.7, 0.15], [11.7, 0.15], { y1: LC, revealMat: 'dark', frameMat: 'dark',
    doors: [{ u0: 11.7 - BW, u1: 11.7 + BW, y1: OTOP }],
    windows: BAYS.filter((c) => c !== 0).map((c) => ({ u: c + 11.7, width: 2 * BW, y0: 0, y1: OTOP, glass: 'day' })) });
  K.collide(rect(-BW, 0, BW, 0.3), DTOP, OTOP, { surface: 'glass', noNav: true }); // the transom
  W([-11.55, 0], [-11.55, LZ1], { y1: LC });
  W([11.55, 0], [11.55, 11.9], { y1: LC });
  // corridor: north (rooms) wall, south wall (the 1105 door), the west end
  W([-58.05, 8.65], [-11.7, 8.65], { y1: CC });
  W([-58.05, 11.75], [11.7, 11.75], { y1: CC, doors: [{ u: DX + 58.05, width: DW, y1: DH }] });
  W([-58.05, 8.5], [-58.05, 11.9], { y1: CC });
  // 1105: split-face block above the corridor ceiling, the west (back), south and front walls
  W([-56.2, 11.75], [-24.6, 11.75], { y0: CC, y1: HC, mat: 'sfb' });
  W([-56.05, 11.75], [-56.05, 28.2], { y1: HC, mat: 'sfb' });
  W([-56.2, 28.05], [-24.6, 28.05], { y1: HC, mat: 'sfb' });
  W([-24.75, 11.75], [-24.75, 28.2], { y1: HC, mat: 'sfb' });
  // floors
  fl('terr', LX0, LZ0, LX1, CZ1);
  fl('vct', CX0, LZ1, LX0, CZ1);
  fl('steel', -BW, 0, BW, LZ0, 0.004); // threshold
  fl('vct', DX - DW / 2, CZ1, DX + DW / 2, HZ0);
  fl('vct', SX, HZ0, HX1, HZ1); // the stage / front
  // ceilings
  ce('ceil', LX0, LZ0, LX1, LZ1, LC);
  bx('wall', LX0, CC, 8.7, LX1, LC, 8.9); // bulkhead: the lobby ceiling down to the corridor's
  ce('layIn', CX0, LZ1, LX1, CZ1, CC);
  ce('acD', HX0, HZ0, HX1, HZ1, HC);
  yield;

  // =============================== lobby ===============================
  {
    // storefront: the transom pane and bar, the open door leaves (dark frames, glass, swung in at the jambs), a mat
    pan('day', 0, (DTOP + OTOP) / 2, 0.15, 2 * BW, OTOP - DTOP, [0, 0, 1]);
    bx('dark', -BW, DTOP - 0.04, 0.08, BW, DTOP + 0.04, 0.3); bx('dark', -0.03, DTOP, 0.08, 0.03, OTOP, 0.3);
    for (const s of [-1, 1]) {
      const x0 = Math.min(s * (BW - 0.05), s * BW), x1 = Math.max(s * (BW - 0.05), s * BW), z0 = LZ0, z1 = LZ0 + BW;
      bx('dark', x0, 0.01, z0, x1, DTOP - 0.02, z0 + 0.06); bx('dark', x0, 0.01, z1 - 0.06, x1, DTOP - 0.02, z1);
      bx('dark', x0, 0.01, z0 + 0.06, x1, 0.24, z1 - 0.06); bx('dark', x0, DTOP - 0.12, z0 + 0.06, x1, DTOP - 0.02, z1 - 0.06);
      bx('vis', x0 + 0.015, 0.24, z0 + 0.06, x1 - 0.015, DTOP - 0.12, z1 - 0.06);
      bx('steel', Math.min(s * (BW - 0.05), s * (BW - 0.1)), 1.0, z0 + 0.12, Math.max(s * (BW - 0.05), s * (BW - 0.1)), 1.04, z1 - 0.12);
      K.collide(rect(x0, z0, x1, z1), 0, DTOP - 0.02, { surface: 'metal', noNav: true });
    }
    bx('dark', -1.6, 0, 0.35, 1.6, 0.012, 2.6);
    // base, contact shadows
    skirt([LX0, LZ0], [LX1, LZ0], [0, 1], BAYS.map((c) => [c - BW, c + BW]), LC);
    skirt([LX0, LZ0], [LX0, LZ1], [1, 0], [[6.0, 7.0]], LC);
    skirt([LX1, LZ0], [LX1, CZ1], [-1, 0], [[9.65, 10.75]], LC);
    // columns at the corridor edge
    for (const x of [-5.7, 5.7]) {
      bx('wall', x - 0.25, 0, 8.55, x + 0.25, LC, 9.05); bx('base', x - 0.27, 0, 8.53, x + 0.27, 0.1, 9.07);
      K.collide(rect(x - 0.27, 8.53, x + 0.27, 9.07), 0, LC);
    }
    // the building sign on the bulkhead face (seen from the doors)
    onWall('dark', [-1.85, 8.7], [1.85, 8.7], [0, -1], 3.0, 3.6, 0.01);
    cell(0, 3.3, 8.688, 3.4, 0.56, [0, 0, -1], LL_ATLAS.sign);
    // east wall: TV, directory, bins; west wall: the stair door, EXIT
    onWall('dark', [LX1, 3.35], [LX1, 5.65], [-1, 0], 1.47, 2.73, 0.06);
    cell(LX1 - 0.062, 2.1, 4.5, 2.2, 1.2, [-1, 0, 0], LL_ATLAS.tv, 'screenL');
    onWall('dark', [LX1, 1.6], [LX1, 2.8], [-1, 0], 1.05, 2.05, 0.03);
    cell(LX1 - 0.032, 1.55, 2.2, 1.14, 0.94, [-1, 0, 0], LL_ATLAS.directory);
    for (const [k, z] of [['steel', 6.75], ['dark', 7.2]]) { bx(k, LX1 - 0.45, 0, z - 0.2, LX1 - 0.05, 0.92, z + 0.2); bx('dark', LX1 - 0.46, 0.92, z - 0.21, LX1 - 0.04, 0.95, z + 0.21); }
    K.collide(rect(LX1 - 0.46, 6.54, LX1, 7.41), 0, 0.95, { surface: 'metal' });
    closedDoor([LX0, 6.5], [1, 0], 0.92, 2.15, 7); exitSign(LX0, 2.62, 6.5, [1, 0]);
    // benches in front of the side bays
    for (const s of [-1, 1]) {
      const x0 = s * 10.3 - 0.8, x1 = s * 10.3 + 0.8;
      bx('oak', x0, 0.42, 0.55, x1, 0.46, 0.95);
      for (const x of [x0 + 0.12, x1 - 0.16]) bx('steel', x, 0, 0.6, x + 0.04, 0.42, 0.9);
      K.collide(rect(x0, 0.55, x1, 0.95), 0, 0.46, { surface: 'wood' });
    }
    // recessed downlights, a pool on the terrazzo
    for (const x of [-8, -4, 0, 4, 8]) for (const z of [2, 4.5, 7]) downlight(x, z, LC);
    K.lightPool(0, 4.4, 4.2, { intensity: 0.12, sx: 2.0 });
  }
  yield;

  // =============================== corridor: walls, doors, boards ===============================
  {
    const zn = LZ1, zs = CZ1; // north face z 8.8, south face z 11.6
    const nDoors = [-15, -22, -29, -40, -47, -54], sDoors = [-20, -14, -8.5, 8.5];
    skirt([CX0, zn], [LX0, zn], [0, 1], nDoors.map((x) => [x - 0.55, x + 0.55]), CC);
    skirt([CX0, zs], [LX1, zs], [0, -1], [...sDoors.map((x) => [x - 0.55, x + 0.55]), [DX - DW / 2 - 0.06, DX + DW / 2 + 0.06]], CC);
    skirt([CX0, zn], [CX0, zs], [1, 0], [[9.65, 10.75]], CC);
    nDoors.forEach((x, i) => closedDoor([x, zn], [0, 1], 0.92, 2.15, i + 1));
    for (const x of sDoors) closedDoor([x, zs], [0, -1], 0.92, 2.15);
    closedDoor([CX0, 10.2], [1, 0], 0.92, 2.15, 7); exitSign(CX0, 2.62, 10.2, [1, 0]);
    closedDoor([LX1, 10.2], [-1, 0], 0.92, 2.15, 7); exitSign(LX1, 2.62, 10.2, [-1, 0]);
    // the 1105 door: oak frames both faces, the leaves swung into the hall, the room sign, EXIT inside
    {
      const x0 = DX - DW / 2, x1 = DX + DW / 2;
      for (const [zf, n] of [[zs, [0, -1]], [HZ0, [0, 1]]]) {
        onWall('oak', [x0 - 0.07, zf], [x0, zf], n, 0, DH + 0.07, 0.045); onWall('oak', [x1, zf], [x1 + 0.07, zf], n, 0, DH + 0.07, 0.045);
        onWall('oak', [x0 - 0.07, zf], [x1 + 0.07, zf], n, DH, DH + 0.07, 0.045);
      }
      bx('oak', x0, 0.01, HZ0, x0 + 0.045, DH - 0.03, HZ0 + 0.88); bx('oak', x1 - 0.045, 0.01, HZ0, x1, DH - 0.03, HZ0 + 0.88);
      for (const x of [x0 + 0.045, x1 - 0.045]) bx('vis', Math.min(x, x + (x < DX ? 0.004 : -0.004)), 1.05, HZ0 + 0.62, Math.max(x, x + (x < DX ? 0.004 : -0.004)), 1.9, HZ0 + 0.74);
      K.collide(rect(x0 - 0.02, HZ0, x0 + 0.06, HZ0 + 0.9), 0, DH - 0.03, { surface: 'wood', noNav: true });
      K.collide(rect(x1 - 0.06, HZ0, x1 + 0.02, HZ0 + 0.9), 0, DH - 0.03, { surface: 'wood', noNav: true });
      cell(x1 + 0.45, 1.55, zs - 0.012, 0.3, 0.15, [0, 0, -1], LL_ATLAS.roomSign(0));
      exitSign(DX, 2.62, HZ0, [0, 1]);
    }
    for (const x of [-18.5, -25.5, -43.5, -50.5]) cork(zn, x, 1.6, [0, 1]);
    for (const x of [-47.5, -36.5]) cork(zs, x, 1.6, [0, -1]);
    poster(zs, -42, [0, -1], 0); poster(zs, -32, [0, -1], 3);
    poster(zs, -4, [0, -1], 1); poster(zs, 0, [0, -1], 5); poster(zs, 4, [0, -1], 6);
  }
  yield;

  // =============================== corridor: fountain, bins, ceiling ===============================
  {
    const zn = LZ1;
    bx('steel', -33.78, 0.7, zn, -33.22, 0.98, zn + 0.42); bx('steel', -33.78, 0.98, zn, -33.22, 1.2, zn + 0.1);
    K.collide(rect(-33.8, zn, -33.2, zn + 0.44), 0, 1.0, { surface: 'metal' });
    for (const [k, x] of [['dark', -36.75], ['steel', -36.25]]) { bx(k, x - 0.2, 0, zn + 0.05, x + 0.2, 0.9, zn + 0.5); bx('dark', x - 0.21, 0.9, zn + 0.04, x + 0.21, 0.93, zn + 0.51); }
    K.collide(rect(-36.97, zn + 0.04, -36.03, zn + 0.51), 0, 0.93, { surface: 'metal' });
    for (let x = CX0 + 1.4; x < LX1 - 0.6; x += 2.4) troffer(x, 10.2, CC, 'x');
    for (const x of [-48, -34, -20]) K.lightPool(x, 10.2, 2.2, { intensity: 0.07, sx: 2.2, sz: 0.55 });
  }
  yield;

  // =============================== 1105: lining, front wall, stage ===============================
  {
    const n = [-1, 0], N3 = [-1, 0, 0], xf = HX1, zc = (HZ0 + HZ1) / 2;
    // split-face lining on the corridor wall's hall face (cut at the door)
    const x0 = DX - DW / 2, x1 = DX + DW / 2;
    onWall('sfb', [HX0, HZ0], [x0 - 0.07, HZ0], [0, 1], 0, CC, 0.015);
    onWall('sfb', [x1 + 0.07, HZ0], [HX1, HZ0], [0, 1], 0, CC, 0.015);
    onWall('sfb', [x0 - 0.07, HZ0], [x1 + 0.07, HZ0], [0, 1], DH + 0.07, CC, 0.015);
    skirt([SX, HZ0], [HX1, HZ0], [0, 1], [[x0 - 0.08, x1 + 0.08]], 0);
    skirt([SX, HZ1], [HX1, HZ1], [0, -1], [], 0);
    skirt([HX1, HZ0], [HX1, HZ1], n, [], HC);
    // three whiteboards with trays, the projection screen above, a light cove at the top of the wall
    for (const c of [zc - 3.65, zc, zc + 3.65]) {
      onWall('steel', [xf, c - 1.73], [xf, c + 1.73], n, 0.92, 2.18, 0.02);
      cell(xf - 0.022, 1.55, c, 3.4, 1.2, N3, LL_ATLAS.board);
      onWall('steel', [xf, c - 1.7], [xf, c + 1.7], n, 0.9, 0.93, 0.07);
    }
    bx('white', xf - 0.24, 6.3, zc - 3.5, xf - 0.04, 6.45, zc + 3.5);
    bx('dark', xf - 0.16, 2.56, zc - 3.32, xf - 0.13, 2.62, zc + 3.32);
    cell(xf - 0.15, 4.45, zc, 6.6, 3.7, N3, LL_ATLAS.screen, 'screenL');
    bx('lightS', xf - 0.1, HC - 0.26, HZ0 + 0.2, xf - 0.02, HC - 0.2, HZ1 - 0.2);
    // lectern and instructor desk (laptop)
    bx('oak', -26.3, 0, 15.2, -25.7, 1.05, 15.8); bx('oak', -26.34, 1.05, 15.16, -25.66, 1.12, 15.84);
    K.collide(rect(-26.34, 15.16, -25.66, 15.84), 0, 1.12, { surface: 'wood' });
    bx('laminate', -27.0, 0.72, 22.1, -26.2, 0.76, 23.9); bx('dark', -26.95, 0, 22.15, -26.25, 0.72, 23.85);
    bx('dark', -26.75, 0.76, 22.8, -26.45, 0.79, 23.2);
    K.collide(rect(-27.0, 22.1, -26.2, 23.9), 0, 0.76, { surface: 'wood' });
    // a clock over the boards
    onWall('dark', [xf, zc - 0.16], [xf, zc + 0.16], n, 2.22, 2.54, 0.03);
    // ceiling troffers (3 x 11)
    for (let x = HX0 + 1.7; x < HX1 - 0.5; x += 2.6) for (const z of [15.4, zc, 24.4]) troffer(x, z, HC, 'x');
    K.lightPool(-26.7, zc, 3.0, { intensity: 0.1, sx: 0.6, sz: 2.6 });
  }
  yield;

  // =============================== 1105: tiers ===============================
  // row i: front edge xf = SX - TR i (the riser down to row i-1 / the stage), top RISE (i + 1); the last row runs to the back wall
  const AIS = [[HZ0, LLI.A0], [A1, B0], [LLI.B1, HZ1]];
  for (let i = 0; i < ROWS; i++) {
    const xf = SX - TR * i, xb = i === ROWS - 1 ? HX0 : xf - TR, top = RISE * (i + 1);
    fl('conc', xb, HZ0, xf, HZ1, top);
    qn('conc', [xf, top - RISE, HZ0], [xf, top - RISE, HZ1], [xf, top, HZ1], [xf, top, HZ0], [1, 0, 0], [[HZ0, top - RISE], [HZ1, top - RISE], [HZ1, top], [HZ0, top]]);
    for (const [z0, z1] of AIS) bx('dark', xf - 0.05, top - 0.004, z0, xf + 0.002, top + 0.003, z1); // aisle nosings
    K.collide(rect(xb, HZ0, xf, HZ1), 0, top, { surface: 'concrete', noNav: i > 0 });
  }
  yield;

  // =============================== 1105: table rows ===============================
  const seats = [];
  const tables = (i0, i1) => {
    for (let i = i0; i < i1; i++) {
      const xf = SX - TR * i, top = RISE * (i + 1), [nA, nB] = llRowSeats(i);
      for (const [z0, z1, cnt, side] of [[A1 - PITCH * nA, A1, nA, -1], [B0, B0 + PITCH * nB, nB, 1]]) {
        bx('laminate', xf - 0.47, top + 0.72, z0, xf - 0.02, top + 0.75, z1);
        bx('oak', xf - 0.06, top + 0.3, z0, xf - 0.02, top + 0.72, z1); // modesty panel
        const nl = Math.max(2, Math.round((z1 - z0) / 2) + 1);
        for (let k = 0; k < nl; k++) { const z = z0 + 0.05 + (z1 - z0 - 0.14) * k / (nl - 1); bx('steel', xf - 0.3, top, z, xf - 0.26, top + 0.72, z + 0.04); }
        K.collide(rect(xf - 0.47, z0, xf - 0.02, z1), top, top + 0.75, { surface: 'wood', noNav: true });
        K.collide(rect(xf - TR, z0, xf - 0.47, z1), top, top + 0.48, { surface: 'wood', noNav: true });
        if (!dry) for (let k = 0; k < cnt; k++) seats.push([xf - 0.8, top, side < 0 ? A1 - PITCH * (k + 0.5) : B0 + PITCH * (k + 0.5)]);
      }
    }
  };
  tables(0, 12);
  yield;
  tables(12, ROWS);
  yield;

  // =============================== lights ===============================
  for (const s of [-1, 1]) K.light(s * 4.5, 3.2, 4.5, { intensity: 14, distance: 12, color: 0xfff1dc });
  K.light(-22, 2.6, 10.2, { intensity: 10, distance: 12, color: 0xf6f4ee });
  K.light(-45, 2.6, 10.2, { intensity: 10, distance: 12, color: 0xf6f4ee });
  K.light(-26.5, 6.3, 19.9, { intensity: 20, distance: 16, color: 0xf6f4ee });
  for (const x of [-34, -43, -51.5]) K.light(x, 6.5, 19.9, { intensity: 22, distance: 16, color: 0xf6f4ee });
  return { seats };
}

// one swivel chair (seat, back, column, four-star base) as vertex-coloured boxes facing local +x; ~50 tris
function chairGeometry(mat) {
  const Bf = new Buf(mat, true), K0 = [0.06, 0.06, 0.065], SH = [0.13, 0.135, 0.15];
  const box = (x0, y0, z0, x1, y1, z1, col) => {
    const P = (x, y, z) => [x, y, z];
    Bf.q(P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), 1, 1, null, col); // top
    Bf.q(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), 1, 1, null, col); // +x
    Bf.q(P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), P(x0, y0, z0), 1, 1, null, col); // -x
    Bf.q(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), 1, 1, null, col); // +z
    Bf.q(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), 1, 1, null, col); // -z
  };
  box(-0.25, 0.0, -0.025, 0.25, 0.04, 0.025, K0);
  box(-0.025, 0.0, -0.25, 0.025, 0.04, 0.25, K0);
  box(-0.03, 0.04, -0.03, 0.03, 0.42, 0.03, K0);
  box(-0.22, 0.42, -0.23, 0.22, 0.49, 0.23, SH);
  box(-0.28, 0.5, -0.22, -0.23, 0.92, 0.22, SH);
  return Bf;
}
/** the hall's chairs as one InstancedMesh (local positions from lillyPlan's mesh pass; translation-only matrices) */
export function lillySeats(seats, mat) {
  const Bf = chairGeometry(mat), m = Bf.mesh(), g = m.geometry;
  const im = new InstancedMesh(g, mat, seats.length), M = new Matrix4();
  seats.forEach(([x, y, z], i) => im.setMatrixAt(i, M.makeTranslation(x, y, z)));
  im.instanceMatrix.needsUpdate = true;
  im.computeBoundingSphere?.();
  im.castShadow = false; im.receiveShadow = false;
  im.name = 'lilly-1105-seats';
  im.userData.tris = Bf.tris * seats.length;
  return im;
}
