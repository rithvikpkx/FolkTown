// Beering Hall of Liberal Arts and Education: lazy interior (academic-core alt team, interiors phase, 6 Dec 2026).
// Frame: createInterior origin [-168.05, 194.55] (the porch glazing plane at the centre doors), yaw -pi/2: local +z runs into
// the building (world west), local +x is world south, y 0 = the porch paving (world 0.05).
// Behind the east porch doors:
//   Lobby (x -5.5..5.2, z 0.2..8.55, ceiling 4.4): terrazzo, the storefront and its open doors, a lounge (sofa, armchairs, a
//     coffee table) under the building sign, closed oak doors to the lecture halls, a teal accent wall with a TV and the
//     directory, a high-top table, recycling bins, drum pendants.
//   Main corridor (x -9.1..-5.5, z -25.45..8.55, ceiling 3.7) running east along the tall wing's south face: white VCT with a
//     lighter centre band and a coloured inlay, painted block walls (cream, teal accents), red-framed oak doors with room
//     signs, cork boards, a drinking fountain, window nooks with armchairs and a sofa under the south windows, 2x4 troffers.
//   Two study alcoves off the north side (teal back wall, an upholstered bench, tables and chairs, pendants).
//   Classroom (x -17.6..-9.4, z -1.5..8.55, ceiling 3.0) through a door off the corridor: carpet tile, tables in two
//     columns facing the front wall (whiteboards, a pull-down screen, the instructor desk, a lectern), a ceiling projector.
// Reference: reference/alt/beering/interior (i01 a Beering corridor: cream painted block, a teal accent wall, red-framed wood
// doors, white VCT with a lighter band and a coloured inlay, 2x2 acoustic ceiling; i02 an upper conference room). Both are
// Flickr, all rights reserved (needs-clearance), reference only. The LAYOUT IS INFERRED from the shell and the 1997 plan type
// (lobby + double-loaded corridor + classrooms); kept generic. Canvas textures are generated in code. Deterministic. Sliced:
// beeringPlan is a generator that yields between rooms (runPlan); the materials are lazy (interior.warm paints the canvases).
import { std } from './common.js';
import { T, cv, ctex, hasDOM } from './g3-southwest-kit.js';

/** plan constants (local; y from the porch paving) */
export const BRI = {
  LX0: -5.5, LX1: 5.2, LZ0: 0.2, WZ: 8.55, LC: 4.4,
  CX0: -9.1, CX1: -5.5, CZ0: -25.45, CC: 3.7,
  AX0: -11.6, AC: 3.0, AL: [[-11.5, -7.5], [-20.5, -16.5]],
  RX0: -17.6, RX1: -9.4, RZ0: -1.5, RC: 3.0,
  DHW: 1.73, DTOP: 3.04, OTOP: 4.0, WINX: 4.4,
  DOORZ: -0.6, DOORW: 1.2, DOORH: 2.25,
  WIN: [-3.7, -5.2, -9.1, -10.6, -14.5, -16.0, -21.35, -22.95, -24.55], WY0: 1.25, WY1: 3.55,
};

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
  g.fillStyle = '#0c140c'; g.fillRect(0, 0, 128, 54);
  g.strokeStyle = '#1e5a26'; g.lineWidth = 3; g.strokeRect(3, 3, 122, 48);
  g.fillStyle = '#5cff7a'; g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('EXIT', 64, 29);
  return ctex(c);
}
// painted concrete block: 0.4 x 0.2 m units in running bond; the canvas is 0.8 x 0.4 m (two units, two courses)
function blockTexture(face, mortar, seed) {
  const c = cv(256, 128), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = mortar; g.fillRect(0, 0, 256, 128);
  for (let j = 0; j < 2; j++) for (let i = -1; i < 3; i++) {
    const x = i * 128 + (j ? 64 : 0), y = j * 64;
    g.fillStyle = face; g.fillRect(x + 2, y + 2, 124, 60);
    for (let k = 0; k < 70; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${(0.03 + r() * 0.05).toFixed(3)})`; g.fillRect(x + 3 + r() * 120, y + 3 + r() * 56, 1 + r() * 2.5, 1 + r() * 2.5); }
    const gr = g.createLinearGradient(0, y + 2, 0, y + 62); gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0.06)');
    g.fillStyle = gr; g.fillRect(x + 2, y + 2, 124, 60);
  }
  return ctex(c);
}
function vctTexture() { // 12-inch vinyl composition tile, off-white with directional marbling; 4 x 4 per 1.22 m
  const c = cv(256, 256), g = c.getContext('2d'), r = rng(71);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 64, y = j * 64, rot = (i + j) % 2;
    g.fillStyle = r() < 0.5 ? '#e7e1d3' : '#e3dccd'; g.fillRect(x, y, 64, 64);
    for (let k = 0; k < 26; k++) {
      g.fillStyle = `rgba(${r() < 0.6 ? '176,166,146' : '128,120,104'},${(0.12 + r() * 0.16).toFixed(3)})`;
      const a = r() * 60, b = r() * 60, L = 6 + r() * 20;
      if (rot) g.fillRect(x + a, y + b, L, 1 + r()); else g.fillRect(x + a, y + b, 1 + r(), L);
    }
    g.fillStyle = 'rgba(120,112,98,0.25)'; g.fillRect(x, y, 64, 1); g.fillRect(x, y, 1, 64);
  }
  return ctex(c);
}
function terrazzoTexture() { // warm grey terrazzo with chips, a brass divider on the 2 m grid
  const c = cv(256, 256), g = c.getContext('2d'), r = rng(73);
  g.fillStyle = '#cfc6b6'; g.fillRect(0, 0, 256, 256);
  const P = ['#efe9de', '#a89f90', '#7d7466', '#e2d6bf', '#5e5a54', '#b8a888'];
  for (let k = 0; k < 2600; k++) { g.fillStyle = P[Math.floor(r() * P.length)]; const s = 1 + r() * 3.2; g.fillRect(r() * 256, r() * 256, s, s * (0.6 + r() * 0.8)); }
  g.fillStyle = '#9a7a44'; g.fillRect(0, 0, 256, 2); g.fillRect(0, 0, 2, 256);
  return ctex(c);
}
function carpetTexture() { // 0.5 m carpet tiles laid quarter-turn: blue-grey loop pile, 2 x 2 per metre
  const c = cv(128, 128), g = c.getContext('2d'), r = rng(79);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const x = i * 64, y = j * 64, rot = (i + j) % 2;
    g.fillStyle = '#4b5260'; g.fillRect(x, y, 64, 64);
    for (let k = 0; k < 16; k++) { g.fillStyle = k % 2 ? 'rgba(30,34,44,0.35)' : 'rgba(110,120,136,0.25)'; if (rot) g.fillRect(x, y + k * 4, 64, 2); else g.fillRect(x + k * 4, y, 2, 64); }
    for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,24,30' : '150,158,172'},0.25)`; g.fillRect(x + r() * 64, y + r() * 64, 1, 1); }
  }
  return ctex(c);
}
function acousticTexture() { // 2 x 2 ft lay-in tiles (fissured) in a white tee grid; 2 x 2 per 1.2 m
  const c = cv(256, 256), g = c.getContext('2d'), r = rng(83);
  g.fillStyle = '#ecebe6'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 1600; k++) { g.fillStyle = `rgba(110,108,100,${(0.08 + r() * 0.18).toFixed(3)})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1); }
  g.fillStyle = '#d6d5cf'; for (const p of [0, 128]) { g.fillRect(p, 0, 4, 256); g.fillRect(0, p, 256, 4); }
  g.fillStyle = '#f8f8f5'; for (const p of [1, 129]) { g.fillRect(p, 0, 2, 256); g.fillRect(0, p, 256, 2); }
  return ctex(c);
}
function corkTexture() {
  const c = cv(128, 128), g = c.getContext('2d'), r = rng(89);
  g.fillStyle = '#b48a5a'; g.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 900; k++) { g.fillStyle = r() < 0.5 ? 'rgba(90,60,30,0.35)' : 'rgba(220,180,130,0.35)'; g.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2); }
  return ctex(c);
}

// one 1024 x 1024 atlas for the printed things (one draw)
const AT = 1024;
export const BR_ATLAS = {
  sign: [0, 0, 1024, 200],
  directory: [0, 200, 320, 256],
  tv: [0, 456, 320, 256],
  flyer: (i) => [320 + (i % 4) * 176, 200 + Math.floor(i / 4) * 256, 176, 256],
  roomSign: (k) => [k * 128, 712, 128, 64],
  board: [0, 776, 512, 248],
  screen: [512, 776, 512, 248],
};
const ROOMS = ['1222', '1230', '1242', '1254', '1268', '1280', '1290', 'STAIR'];
function atlasTexture() {
  const c = cv(AT, AT), g = c.getContext('2d'), F = 'Arial, Helvetica, sans-serif';
  g.fillStyle = '#2a2e34'; g.fillRect(0, 0, AT, AT);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // ---- building sign: brushed letters on a dark panel ----
  { const [x, y, w, h] = BR_ATLAS.sign;
    g.fillStyle = '#23262b'; g.fillRect(x, y, w, h); g.fillStyle = '#cfb991'; g.fillRect(x, y + h - 10, w, 6);
    g.fillStyle = '#f2efe6'; g.font = `bold 78px Georgia, "Times New Roman", serif`; g.fillText('BEERING HALL', x + w / 2, y + 66);
    g.fillStyle = '#d8d2c4'; g.font = `32px Georgia, "Times New Roman", serif`; g.fillText('of Liberal Arts and Education', x + w / 2, y + 122);
    g.fillStyle = '#cfb991'; g.font = `bold 22px ${F}`; g.fillText('COLLEGE OF LIBERAL ARTS   ·   COLLEGE OF EDUCATION', x + w / 2, y + 166); }
  // ---- directory board ----
  { const [x, y, w, h] = BR_ATLAS.directory;
    g.fillStyle = '#1c2026'; g.fillRect(x, y, w, h); g.fillStyle = '#cfb991'; g.fillRect(x, y, w, 30);
    g.fillStyle = '#1c2026'; g.font = `bold 17px ${F}`; g.fillText('BUILDING DIRECTORY', x + w / 2, y + 16);
    g.textAlign = 'left'; g.font = `15px ${F}`;
    const L = [['Liberal Arts', 1], ['  History', 0], ['  Philosophy', 0], ['  Political Science', 0], ['  Sociology', 0], ['Education', 1], ['  Curriculum & Instruction', 0], ['  Educational Studies', 0], ['Classrooms', 1], ['Study areas', 1]];
    L.forEach(([t, b], i) => { g.fillStyle = b ? '#cfb991' : '#e8e6e0'; g.font = `${b ? 'bold ' : ''}15px ${F}`; g.fillText(t, x + 18, y + 52 + i * 20); });
    g.textAlign = 'center'; }
  // ---- TV: welcome slide ----
  { const [x, y, w, h] = BR_ATLAS.tv, gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, '#0f1c2e'); gr.addColorStop(1, '#22344a'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = '#cfb991'; g.fillRect(x, y + 60, w, 4);
    g.fillStyle = '#ffffff'; g.font = `bold 26px ${F}`; g.fillText('Welcome to', x + w / 2, y + 26); g.fillText('Beering Hall', x + w / 2, y + 48);
    g.font = `bold 18px ${F}`; g.fillStyle = '#cfb991'; g.fillText('THIS WEEK', x + w / 2, y + 92);
    g.font = `15px ${F}`; g.fillStyle = '#e8eef4';
    ['Study abroad info session', 'Thu 4:30 PM', 'Writing lab drop-in hours', 'Mon-Fri 10 AM - 4 PM', 'Liberal Arts career fair'].forEach((t, i) => g.fillText(t, x + w / 2, y + 122 + i * 24)); }
  // ---- flyers ----
  const FL = [['STUDY', 'ABROAD', '#c8302a', '#fff4e0'], ['HIST 15100', 'TUTORING', '#24489a', '#ffffff'], ['FILM', 'NIGHT', '#1a1a1a', '#f0c43a'], ['WRITING', 'LAB', '#2f8f9a', '#ffffff'],
    ['VOLUNTEER', 'FAIR', '#9cc83c', '#1a2a10'], ['PHILOSOPHY', 'TALK', '#6a3a7a', '#ffffff'], ['CAREER', 'FAIR', '#cfb991', '#1a1a1a'], ['SOC CLUB', 'MEETING', '#e87a2a', '#ffffff']];
  FL.forEach(([a, b, bg, fg], i) => {
    const [x, y, w, h] = BR_ATLAS.flyer(i);
    g.fillStyle = '#f4f2ec'; g.fillRect(x + 4, y + 4, w - 8, h - 8); g.fillStyle = bg; g.fillRect(x + 10, y + 10, w - 20, 120);
    g.fillStyle = fg; g.font = `bold ${a.length > 8 ? 18 : 24}px ${F}`; g.fillText(a, x + w / 2, y + 52); g.font = `bold ${b.length > 8 ? 20 : 30}px ${F}`; g.fillText(b, x + w / 2, y + 92);
    g.fillStyle = '#4a4e56'; for (let k = 0; k < 6; k++) g.fillRect(x + 22, y + 146 + k * 14, (w - 44) * (0.55 + ((i * 7 + k * 3) % 5) * 0.09), 5);
    g.fillStyle = '#9a9c9e'; for (let k = 0; k < 7; k++) g.fillRect(x + 14 + k * 21, y + h - 34, 10, 22); // tear-off tabs
  });
  // ---- room signs ----
  ROOMS.forEach((t, k) => {
    const [x, y, w, h] = BR_ATLAS.roomSign(k);
    g.fillStyle = '#3a3e44'; g.fillRect(x + 2, y + 2, w - 4, h - 4); g.fillStyle = '#cfb991'; g.fillRect(x + 2, y + h - 12, w - 4, 4);
    g.fillStyle = '#ffffff'; g.font = `bold ${t.length > 4 ? 24 : 30}px ${F}`; g.fillText(t, x + w / 2, y + 26);
  });
  // ---- whiteboard ----
  { const [x, y, w, h] = BR_ATLAS.board;
    g.fillStyle = '#f7f7f4'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(120,130,150,0.08)'; for (let k = 0; k < 9; k++) g.fillRect(x + 24 + k * 50, y + 40 + (k % 3) * 52, 80, 26);
    g.textAlign = 'left'; g.font = '22px "Comic Sans MS", "Marker Felt", Arial, sans-serif';
    g.fillStyle = '#1f3c8a'; g.fillText('SOC 10000  -  Week 9', x + 20, y + 34);
    g.fillStyle = '#222'; g.fillText('Socialization:', x + 20, y + 84); g.fillText('family, school, peers, media', x + 46, y + 116);
    g.fillStyle = '#b02a2a'; g.fillText('Read ch. 6 for Thursday', x + 20, y + 170);
    g.fillStyle = '#1f6a3a'; g.fillText('Quiz 3 opens Fri', x + 20, y + 212);
    g.textAlign = 'center'; }
  // ---- projection slide ----
  { const [x, y, w, h] = BR_ATLAS.screen;
    g.fillStyle = '#f6f4ee'; g.fillRect(x, y, w, h);
    g.fillStyle = '#1a1a1a'; g.fillRect(x, y, w, 42); g.fillStyle = '#cfb991'; g.fillRect(x, y + 42, w, 5);
    g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = `bold 21px ${F}`; g.fillText('SOC 10000  Introductory Sociology', x + 16, y + 22);
    g.fillStyle = '#1e2a3a'; g.font = `bold 19px ${F}`; g.fillText('Social stratification', x + 16, y + 76);
    g.fillStyle = '#3a4250'; g.font = `15px ${F}`;
    ['• Class, status and power', '• Income vs. wealth', '• Social mobility', '• Global inequality'].forEach((t, i) => g.fillText(t, x + 24, y + 110 + i * 28));
    g.fillStyle = '#2f8f9a'; [[350, 80], [384, 120], [418, 150], [452, 172]].forEach(([px, ph], i) => { void i; g.fillRect(x + px, y + 212 - ph, 24, ph); });
    g.fillStyle = '#9a9c9e'; g.font = `12px ${F}`; g.fillText('Purdue University  ·  College of Liberal Arts', x + 16, y + h - 12);
    g.textAlign = 'center'; }
  return ctex(c);
}

const lazyMats = (defs) => { const o = {}, c = {}; for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) }); return o; };
const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
/** interior materials (lazy: each property builds its material and canvas on first read, so interior.warm can slice them) */
export function beeringInteriorMats() {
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
    vct: () => canvas(vctTexture, 0xe5dfd1, 0.4, 0, 1 / 1.22, 1 / 1.22, { envMapIntensity: 0.35 }),
    vctL: () => m(0xf1ece2, 0.4, { ...POFF, envMapIntensity: 0.35 }),
    terr: () => canvas(terrazzoTexture, 0xcfc6b6, 0.3, 0, 1 / 2, 1 / 2, { envMapIntensity: 0.45 }),
    carpet: () => canvas(carpetTexture, 0x4b5260, 0.95, 0, 1, 1, { envMapIntensity: 0.1 }),
    tileC: () => canvas(acousticTexture, 0xecebe6, 0.92, 0.12, 1 / 1.2, 1 / 1.2, { envMapIntensity: 0.05 }),
    ceil: () => m(0xf2eee6, 0.92, { emissive: 0xfff2e2, emissiveIntensity: 0.14, envMapIntensity: 0.05 }),
    cmu: () => canvas(() => blockTexture('#e9e1cf', '#d9d0bc', 97), 0xe9e1cf, 0.85, 0.07, 1 / 0.8, 1 / 0.4, { envMapIntensity: 0.06 }),
    tealB: () => canvas(() => blockTexture('#0f6a6a', '#0c5a5a', 101), 0x0f6a6a, 0.75, 0, 1 / 0.8, 1 / 0.4, { envMapIntensity: 0.2 }),
    wall: () => m(0xece4d4, 0.9, paint),
    teal: () => m(0x136e6c, 0.8, { envMapIntensity: 0.25 }),
    base: () => m(0xa8977a, 0.6),
    oak: () => mapped(m(0xb98a52, 0.5), T('hifi/univ/oak.jpg'), 1 / 1.2),
    red: () => m(0x8a1e1a, 0.5),
    dark: () => m(0x1e2226, 0.6),
    steel: () => m(0xb8bcc0, 0.35, { metalness: 0.7 }),
    day: () => emi(0xdfe6ea, 0.72),
    lightS: () => emi(0xfff6e8, 1.5),
    shade: () => emi(0xffe6c4, 1.3),
    atlas: () => canvas(atlasTexture, 0x2a2e34, 0.6, 0.14),
    screenL: () => canvas(atlasTexture, 0x2a2e34, 0.6, 0.6), // the TV and projection slide: the same atlas, lit
    aoS: () => (() => { const s = m(0xffffff, 1, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); const t = hasDOM ? aoTexture() : null; if (t) s.map = t; else s.opacity = 0.2; return s; })(),
    exit: () => canvas(exitTexture, 0x0c3a12, 0.6, 1.4),
    cork: () => canvas(corkTexture, 0xb48a5a, 0.95, 0, 1 / 0.5, 1 / 0.5),
    fabric: () => m(0x37474f, 0.95),
    fabric2: () => m(0xa8642c, 0.9),
    laminate: () => m(0xd8c4a0, 0.45),
    white: () => m(0xf4f4f0, 0.5),
    chairShell: () => m(0x26292e, 0.55),
  });
}

/**
 * The whole interior on kit K (createInterior with origin [-168.05, 194.55], yaw -pi/2, baseY 0.05). dry: colliders, lights,
 * nav only (the eager pass in beering.js); otherwise geometry only (the lazy build). A generator: it yields between rooms.
 */
export function* beeringPlan(K, dry = false) {
  const { LX0, LX1, LZ0, WZ, LC, CX0, CX1, CZ0, CC, AX0, AC, AL, RX0, RX1, RZ0, RC, DHW, DTOP, OTOP, WINX, WIN, WY0, WY1 } = BRI;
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
  // rotated box in the furniture's frame (yaw 0 = facing local +z): u across, v front-back
  const rb = (k, x, z, yaw, u, v, w, d, y0, y1) => { if (dry) return; const c = Math.cos(yaw), s = Math.sin(yaw); K.box(B(k), x + u * c + v * s, (y0 + y1) / 2, z - u * s + v * c, w, y1 - y0, d, yaw); };
  // collider for furniture at a quarter-turn yaw: half-width hw (across), half-depth hd
  const colR = (x, z, yaw, hw, hd, h, surface = 'wood') => {
    const sw = Math.abs(Math.sin(yaw)) > 0.5, ex = sw ? hd : hw, ez = sw ? hw : hd;
    K.collide(rect(x - ex, z - ez, x + ex, z + ez), 0, h, { surface });
  };
  // shell chair on a steel frame
  const chair = (x, z, yaw) => {
    rb('chairShell', x, z, yaw, 0, 0.02, 0.46, 0.44, 0.43, 0.48);
    rb('chairShell', x, z, yaw, 0, -0.21, 0.44, 0.04, 0.5, 0.86);
    for (const [u, v] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.2], [0.2, 0.2]]) rb('steel', x, z, yaw, u, v, 0.025, 0.025, 0, 0.43);
  };
  // upholstered armchair / sofa (w across): plinth, seat, back, arms, a collider
  const lounge = (x, z, yaw, k, w = 0.82) => {
    const hw = w / 2;
    rb('dark', x, z, yaw, 0, 0, w - 0.04, 0.72, 0, 0.1);
    rb(k, x, z, yaw, 0, 0.05, w - 0.24, 0.66, 0.1, 0.45);
    rb(k, x, z, yaw, 0, -0.3, w, 0.2, 0.1, 0.84);
    for (const s of [-1, 1]) rb(k, x, z, yaw, s * (hw - 0.07), 0.02, 0.14, 0.76, 0.1, 0.62);
    if (w > 1.2) for (const s of [-1, 1]) rb('dark', x, z, yaw, s * 0.0, 0.05, 0.012, 0.62, 0.45, 0.452); // cushion seam
    colR(x, z, yaw, hw, 0.4, 0.84, 'wood');
  };
  // side / coffee table
  const lowTable = (x, z, w, d, h) => {
    bx('laminate', x - w / 2, h - 0.03, z - d / 2, x + w / 2, h, z + d / 2);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bx('dark', x + sx * (w / 2 - 0.05) - 0.02, 0, z + sz * (d / 2 - 0.05) - 0.02, x + sx * (w / 2 - 0.05) + 0.02, h - 0.03, z + sz * (d / 2 - 0.05) + 0.02);
    K.collide(rect(x - w / 2, z - d / 2, x + w / 2, z + d / 2), 0, h, { surface: 'wood' });
  };
  // pendant drum on a cord
  const pendant = (x, z, ceil, y, r = 0.25) => {
    if (!dry) K.beam(B('dark'), [x, y + 0.3, z], [x, ceil, z], 0.012);
    prism('dark', x, z, r, 12, y, y + 0.3, { bot: false }); prism('shade', x, z, r - 0.02, 12, y - 0.005, y, { top: false, sides: false });
  };
  // 2x4 troffer flush with a ceiling at y (long axis along z)
  const troffer = (x, z, y) => { bx('lightS', x - 0.29, y - 0.02, z - 0.59, x + 0.29, y, z + 0.59); bx('steel', x - 0.31, y - 0.012, z - 0.61, x + 0.31, y - 0.002, z + 0.61); };
  // closed oak door with a red hollow-metal frame on a wall face; sign k (atlas room sign) beside it
  const closedDoor = (p, n, w = 0.92, h = 2.15, k = -1) => {
    const t = [-n[1], n[0]], A = (s) => [p[0] + t[0] * s, p[1] + t[1] * s];
    onWall('oak', A(-w / 2), A(w / 2), n, 0, h, 0.02);
    onWall('red', A(-w / 2 - 0.06), A(-w / 2), n, 0, h + 0.06, 0.04); onWall('red', A(w / 2), A(w / 2 + 0.06), n, 0, h + 0.06, 0.04);
    onWall('red', A(-w / 2 - 0.06), A(w / 2 + 0.06), n, h, h + 0.06, 0.04);
    const hx = A(w / 2 - 0.12); bx('steel', hx[0] + n[0] * 0.02 - 0.03, 0.98, hx[1] + n[1] * 0.02 - 0.03, hx[0] + n[0] * 0.07 + 0.03, 1.04, hx[1] + n[1] * 0.07 + 0.03);
    if (k >= 0) { const sp = A(w / 2 + 0.38); cell(sp[0] + n[0] * 0.012, 1.55, sp[1] + n[1] * 0.012, 0.3, 0.15, [n[0], 0, n[1]], BR_ATLAS.roomSign(k)); }
  };
  const SURF = 'concrete';
  const F0 = 0.002; // inlays and mats: just above the floor

  // =============================== shell ===============================
  // storefront behind the porch glazing: the two open door pairs (y 0..4.0, a glazed transom over 3.04), the side bays glazed
  K.wallWithOpenings([-5.5, 0.1], [5.4, 0.1], { y1: LC, thick: 0.2, mat: 'wall', revealMat: 'dark', frameMat: 'dark', surface: SURF,
    doors: [{ u0: 5.5 - DHW, u1: 5.47, y1: OTOP }, { u0: 5.53, u1: 5.5 + DHW, y1: OTOP }],
    windows: [{ u0: 5.5 - WINX, u1: 5.5 - 1.76, y0: 0, y1: OTOP, glass: 'day' }, { u0: 5.5 + 1.76, u1: 5.5 + WINX, y0: 0, y1: OTOP, glass: 'day' }] });
  K.collide(rect(-DHW, 0, DHW, 0.2), DTOP, OTOP, { surface: 'glass', noNav: true }); // the transom
  K.wallWithOpenings([5.3, 0], [5.3, 8.75], { y1: LC, thick: 0.2, mat: 'wall', revealMat: 'wall', surface: SURF });
  K.wallWithOpenings([-5.5, 8.65], [5.4, 8.65], { y1: LC, thick: 0.2, mat: 'wall', revealMat: 'wall', surface: SURF });
  K.wallWithOpenings([-17.9, 8.65], [-5.5, 8.65], { y1: CC, thick: 0.2, mat: 'cmu', revealMat: 'cmu', surface: SURF });
  // corridor: the window wall (south), the north wall (classroom door, alcove openings), the east end
  K.wallWithOpenings([-5.35, -25.6], [-5.35, 0.2], { y1: CC, thick: 0.3, mat: 'cmu', revealMat: 'cmu', frameMat: 'dark', surface: SURF,
    windows: WIN.map((z) => ({ u: z + 25.6, width: 0.9, y0: WY0, y1: WY1, glass: 'day' })) });
  K.wallWithOpenings([-9.25, -25.6], [-9.25, WZ], { y1: CC, thick: 0.3, mat: 'cmu', revealMat: 'cmu', surface: SURF,
    doors: [{ u: BRI.DOORZ + 25.6, width: BRI.DOORW, y1: BRI.DOORH }, ...AL.map(([z0, z1]) => ({ u0: z0 + 25.6, u1: z1 + 25.6, y1: AC }))] });
  K.wallWithOpenings([-9.4, -25.6], [-5.2, -25.6], { y1: CC, thick: 0.25, mat: 'cmu', revealMat: 'cmu', surface: SURF });
  // classroom walls (east, north)
  K.wallWithOpenings([-17.9, -1.65], [-9.4, -1.65], { y1: RC, thick: 0.3, mat: 'cmu', revealMat: 'cmu', surface: SURF });
  K.wallWithOpenings([-17.75, -1.8], [-17.75, WZ], { y1: RC, thick: 0.3, mat: 'cmu', revealMat: 'cmu', surface: SURF });
  // alcoves: teal back walls, block sides
  for (const [z0, z1] of AL) {
    K.wallWithOpenings([-11.75, z0 - 0.3], [-11.75, z1 + 0.3], { y1: AC, thick: 0.3, mat: 'tealB', revealMat: 'tealB', surface: SURF });
    for (const z of [z0 - 0.15, z1 + 0.15]) K.wallWithOpenings([-9.4, z], [-11.6, z], { y1: AC, thick: 0.3, mat: 'cmu', revealMat: 'cmu', surface: SURF });
  }
  // floors
  fl('terr', LX0, LZ0, LX1, WZ);
  fl('vct', CX0, CZ0, CX1, WZ);
  fl('vctL', -8.1, CZ0, -6.5, WZ, F0);
  fl('steel', -DHW, 0, DHW, LZ0, 0.004); // threshold
  fl('vct', RX1, BRI.DOORZ - BRI.DOORW / 2, CX0, BRI.DOORZ + BRI.DOORW / 2);
  for (const [z0, z1] of AL) { fl('carpet', AX0, z0, RX1, z1); fl('vct', RX1, z0, CX0, z1); }
  fl('carpet', RX0, RZ0, RX1, WZ);
  // ceilings
  ce('ceil', -5.2, LZ0, LX1, WZ, LC);
  bx('wall', LX0, CC, LZ0, -5.2, LC, WZ); // bulkhead: corridor ceiling up to the lobby's
  ce('tileC', CX0, CZ0, CX1, WZ, CC);
  for (const [z0, z1] of AL) ce('tileC', AX0, z0, RX1, z1, AC);
  ce('tileC', RX0, RZ0, RX1, WZ, RC);
  yield;

  // =============================== lobby ===============================
  {
    // storefront: the transom pane and bars, the open door leaves (dark frames swung in to the outer jambs), push bars, a mat
    pan('day', 0, (DTOP + OTOP) / 2, 0.1, 2 * DHW, OTOP - DTOP, [0, 0, 1]);
    bx('dark', -DHW, DTOP - 0.04, 0.04, DHW, DTOP + 0.04, 0.16); bx('dark', -0.03, 0, 0.04, 0.03, OTOP, 0.16);
    for (const s of [-1, 1]) {
      bx('dark', Math.min(s * 4.4, s * 1.76), DTOP - 0.04, 0.06, Math.max(s * 4.4, s * 1.76), DTOP + 0.04, 0.14);
      const x0 = Math.min(s * (DHW - 0.05), s * DHW), x1 = Math.max(s * (DHW - 0.05), s * DHW);
      bx('dark', x0, 0.01, LZ0, x1, 2.94, LZ0 + 0.06); bx('dark', x0, 0.01, LZ0 + 0.76, x1, 2.94, LZ0 + 0.82);
      bx('dark', x0, 0.01, LZ0 + 0.06, x1, 0.22, LZ0 + 0.76); bx('dark', x0, 2.84, LZ0 + 0.06, x1, 2.94, LZ0 + 0.76);
      bx('steel', Math.min(s * (DHW - 0.05), s * (DHW - 0.1)), 1.0, LZ0 + 0.12, Math.max(s * (DHW - 0.05), s * (DHW - 0.1)), 1.04, LZ0 + 0.7);
      K.collide(rect(x0, LZ0, x1, LZ0 + 0.82), 0, 2.94, { surface: 'metal', noNav: true });
    }
    bx('dark', -1.9, 0, 0.25, 1.9, 0.012, 2.6);
    // base, contact shadows
    skirt([LX0, LZ0], [LX1, LZ0], [0, 1], [[-WINX, WINX]], LC);
    skirt([LX1, LZ0], [LX1, WZ], [-1, 0], [], LC);
    skirt([LX0, WZ], [LX1, WZ], [0, -1], [], LC);
    // the lounge: a sofa against the south wall, two armchairs, a coffee table, the building sign over the sofa
    lounge(4.75, 4.0, -Math.PI / 2, 'fabric', 2.1);
    lounge(2.0, 3.25, Math.PI / 2, 'fabric2'); lounge(2.0, 4.75, Math.PI / 2, 'fabric2');
    lowTable(3.3, 4.0, 0.6, 1.2, 0.42);
    onWall('dark', [LX1, 2.15], [LX1, 5.85], [-1, 0], 2.15, 2.95, 0.03);
    cell(LX1 - 0.032, 2.55, 4.0, 3.6, 0.7, [-1, 0, 0], BR_ATLAS.sign);
    // closed oak double doors to the lecture halls (south wall), an EXIT-free sign band over them
    closedDoor([LX1, 7.05], [-1, 0], 0.9, 2.3); closedDoor([LX1, 7.95], [-1, 0], 0.9, 2.3);
    // teal accent on the west wall: TV, directory; a high-top table with stools; bins at the storefront
    onWall('teal', [-1.6, WZ], [4.6, WZ], [0, -1], 0.1, LC, 0.01);
    onWall('dark', [-0.2, WZ], [2.2, WZ], [0, -1], 1.6, 2.98, 0.06, 0.01);
    cell(1.0, 2.29, WZ - 0.072, 2.3, 1.3, [0, 0, -1], BR_ATLAS.tv, 'screenL');
    onWall('dark', [2.85, WZ], [4.05, WZ], [0, -1], 1.05, 2.05, 0.03, 0.01);
    cell(3.45, 1.55, WZ - 0.042, 1.14, 0.94, [0, 0, -1], BR_ATLAS.directory);
    prism('laminate', 1.6, 7.0, 0.45, 12, 1.02, 1.06); prism('steel', 1.6, 7.0, 0.04, 6, 0.02, 1.02, { top: false, bot: false }); prism('steel', 1.6, 7.0, 0.3, 10, 0, 0.02, { bot: false });
    K.collide(rect(1.15, 6.55, 2.05, 7.45), 0, 1.06, { surface: 'metal' });
    for (const [x, z] of [[0.85, 7.0], [2.35, 7.0], [1.6, 6.25]]) { prism('steel', x, z, 0.025, 6, 0, 0.74, { top: false, bot: false }); prism('chairShell', x, z, 0.19, 10, 0.74, 0.79); }
    for (const [k, x] of [['steel', 4.15], ['teal', 4.62]]) { bx(k, x - 0.2, 0, 0.3, x + 0.2, 0.92, 0.75); bx('dark', x - 0.21, 0.92, 0.29, x + 0.21, 0.95, 0.76); }
    K.collide(rect(3.95, 0.29, 4.83, 0.76), 0, 0.95, { surface: 'metal' });
    // the column at the corridor edge (cmu, a cove base)
    bx('cmu', -5.6, 0, 4.15, -5.1, CC, 4.65); bx('base', -5.62, 0, 4.13, -5.08, 0.1, 4.67);
    K.collide(rect(-5.62, 4.13, -5.08, 4.67), 0, CC);
    // ceiling: two drum pendants over the lounge, recessed downlights in a grid
    pendant(3.3, 3.0, LC, 3.2, 0.32); pendant(3.3, 5.0, LC, 3.2, 0.32);
    for (const x of [-3.6, -1.2, 1.2]) for (const z of [1.8, 4.3, 6.8]) prism('lightS', x, z, 0.1, 10, LC - 0.01, LC, { top: false, sides: false });
    for (const z of [1.8, 4.3, 6.8]) prism('lightS', 4.0, z === 4.3 ? 7.2 : z, 0.1, 10, LC - 0.01, LC, { top: false, sides: false });
    K.lightPool(0, 4.3, 3.8, { intensity: 0.12 });
    K.lightPool(3.3, 4.0, 1.8, { intensity: 0.1 });
  }
  yield;

  // =============================== corridor: walls, doors, boards ===============================
  {
    const xs = CX1, xn = CX0; // south face x -5.5, north face x -9.1
    skirt([xs, CZ0], [xs, LZ0], [-1, 0], [], CC);
    skirt([xn, CZ0], [xn, WZ], [1, 0], [[BRI.DOORZ - 0.6, BRI.DOORZ + 0.6], ...AL], CC);
    skirt([xn, CZ0], [xs, CZ0], [0, 1], [], CC);
    skirt([xn, WZ], [xs, WZ], [0, -1], [], CC);
    // window sills (painted steel stools)
    for (const z of WIN) bx('white', xs - 0.08, WY0 - 0.03, z - 0.5, xs, WY0, z + 0.5);
    // the classroom door: a red frame, the oak leaf swung in (classroom side), the room sign
    {
      const z0 = BRI.DOORZ - BRI.DOORW / 2, z1 = BRI.DOORZ + BRI.DOORW / 2, H = BRI.DOORH;
      for (const xf of [xn, RX1]) {
        const n = xf === xn ? [1, 0] : [-1, 0];
        onWall('red', [xf, z0 - 0.06], [xf, z0], n, 0, H + 0.06, 0.04); onWall('red', [xf, z1], [xf, z1 + 0.06], n, 0, H + 0.06, 0.04);
        onWall('red', [xf, z0 - 0.06], [xf, z1 + 0.06], n, H, H + 0.06, 0.04);
      }
      bx('oak', RX1 - 1.12, 0.01, z0 + 0.0, RX1 - 0.02, H - 0.03, z0 + 0.045);
      bx('steel', RX1 - 1.0, 0.98, z0 + 0.045, RX1 - 0.94, 1.04, z0 + 0.1);
      K.collide(rect(RX1 - 1.14, z0 - 0.02, RX1 - 0.02, z0 + 0.06), 0, H - 0.03, { surface: 'wood', noNav: true });
      cell(xn + 0.012, 1.55, z1 + 0.45, 0.3, 0.15, [1, 0, 0], BR_ATLAS.roomSign(1));
    }
    // closed doors on the north wall with signs; the east stair door; the west doors (to the west block)
    [[-4.2, 0], [-14.0, 2], [-23.0, 4]].forEach(([z, k]) => closedDoor([xn, z], [1, 0], 0.92, 2.15, k));
    closedDoor([-7.3, CZ0], [0, 1], 0.92, 2.15, 7); exitSign(-7.3, 2.62, CZ0, [0, 1]);
    closedDoor([-7.75, WZ], [0, -1], 0.9, 2.15); closedDoor([-6.85, WZ], [0, -1], 0.9, 2.15); exitSign(-7.3, 2.62, WZ, [0, -1]);
    // recycling bins at the east end
    for (const [k, x] of [['teal', -8.6], ['steel', -8.1]]) { bx(k, x - 0.2, 0, CZ0 + 0.05, x + 0.2, 0.9, CZ0 + 0.5); bx('dark', x - 0.21, 0.9, CZ0 + 0.04, x + 0.21, 0.93, CZ0 + 0.51); }
    K.collide(rect(-8.82, CZ0 + 0.04, -7.88, CZ0 + 0.51), 0, 0.93, { surface: 'metal' });
    // cork boards with flyers
    let fi = 0;
    for (const [z0, z1] of [[-7.1, -5.2], [-16.3, -14.8], [-22.2, -20.8]]) {
      onWall('oak', [xn, z0 - 0.04], [xn, z1 + 0.04], [1, 0], 0.96, 2.04, 0.025);
      onWall('cork', [xn, z0], [xn, z1], [1, 0], 1.0, 2.0, 0.03);
      const n = Math.max(2, Math.floor((z1 - z0) / 0.36));
      for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0) * (i + 0.5) / n, y = 1.5 + ((i * 37 + fi * 11) % 5 - 2) * 0.06; cell(xn + 0.033, y, z, 0.27, 0.39, [1, 0, 0], BR_ATLAS.flyer(fi++ % 8)); }
    }
    // drinking fountain, a framed poster
    bx('steel', xn, 0.7, -12.68, xn + 0.42, 0.98, -12.12); bx('steel', xn, 0.98, -12.68, xn + 0.1, 1.2, -12.12);
    K.collide(rect(xn, -12.7, xn + 0.44, -12.1), 0, 1.0, { surface: 'metal' });
    onWall('dark', [xn, -3.0], [xn, -2.2], [1, 0], 1.3, 2.36, 0.02);
    cell(xn + 0.022, 1.83, -2.6, 0.72, 1.0, [1, 0, 0], BR_ATLAS.flyer(5));
    // teal accent and a bench on the window wall by the lobby
    onWall('tealB', [xs, -2.8], [xs, LZ0], [-1, 0], 0.1, CC, 0.01);
    bx('oak', xs - 0.45, 0.42, -2.6, xs - 0.02, 0.46, -0.6); for (const z of [-2.45, -0.75]) bx('steel', xs - 0.42, 0, z - 0.03, xs - 0.05, 0.42, z + 0.03);
    K.collide(rect(xs - 0.46, -2.6, xs, -0.6), 0, 0.46, { surface: 'wood' });
    // coloured inlay at the lobby junction (dark border, red and teal fields), as in the corridor photo
    bx('dark', -8.1, 0, 0.4, -6.5, 0.004, 1.6); bx('red', -8.0, 0, 0.5, -7.32, 0.006, 1.5); bx('teal', -7.28, 0, 0.5, -6.6, 0.006, 1.5);
    // troffers
    for (let z = CZ0 + 1.4; z < WZ - 0.6; z += 2.4) troffer(-7.3, z, CC);
  }
  yield;

  // =============================== corridor: window nooks ===============================
  {
    const xs = CX1;
    for (const [za, zb] of [[-3.75, -5.15], [-9.15, -10.55], [-14.55, -15.95]]) {
      lounge(xs - 0.42, za, -Math.PI / 2, 'fabric2'); lounge(xs - 0.42, zb, -Math.PI / 2, 'fabric2');
      lowTable(xs - 0.32, (za + zb) / 2, 0.45, 0.45, 0.55);
    }
    lounge(xs - 0.42, -22.95, -Math.PI / 2, 'fabric', 1.9);
    lowTable(xs - 0.32, -24.3, 0.45, 0.45, 0.55); lowTable(xs - 0.32, -21.6, 0.45, 0.45, 0.55);
    K.lightPool(-7.3, -9.5, 2.6, { intensity: 0.08, sx: 0.6 });
    K.lightPool(-7.3, -20.0, 2.6, { intensity: 0.08, sx: 0.6 });
  }
  yield;

  // =============================== alcoves ===============================
  for (const [z0, z1] of AL) {
    const zc = (z0 + z1) / 2;
    skirt([AX0, z0], [AX0, z1], [1, 0], [], AC);
    skirt([AX0, z0], [RX1, z0], [0, 1], [], AC); skirt([AX0, z1], [RX1, z1], [0, -1], [], AC);
    // upholstered bench on the back wall
    bx('dark', AX0, 0, z0 + 0.15, AX0 + 0.5, 0.12, z1 - 0.15);
    bx('fabric', AX0, 0.12, z0 + 0.15, AX0 + 0.52, 0.45, z1 - 0.15);
    bx('fabric', AX0, 0.45, z0 + 0.15, AX0 + 0.12, 1.0, z1 - 0.15);
    K.collide(rect(AX0, z0 + 0.15, AX0 + 0.52, z1 - 0.15), 0, 0.45, { surface: 'wood' });
    // two tables with a chair each on the corridor side, pendants over them
    for (const z of [zc - 1.0, zc + 1.0]) {
      bx('laminate', -10.95, 0.72, z - 0.4, -10.35, 0.75, z + 0.4);
      prism('dark', -10.65, z, 0.04, 6, 0.02, 0.72, { top: false, bot: false }); bx('dark', -10.9, 0, z - 0.3, -10.4, 0.02, z + 0.3);
      K.collide(rect(-10.95, z - 0.4, -10.35, z + 0.4), 0, 0.75, { surface: 'wood' });
      chair(-9.95, z, -Math.PI / 2);
      pendant(-10.65, z, AC, 2.15, 0.2);
    }
    // a poster on each side wall
    cell(-10.5, 1.65, z0 + 0.012, 0.6, 0.85, [0, 0, 1], BR_ATLAS.flyer(z0 < -15 ? 6 : 3));
    cell(-10.5, 1.65, z1 - 0.012, 0.6, 0.85, [0, 0, -1], BR_ATLAS.flyer(z0 < -15 ? 0 : 4));
    prism('lightS', -10.0, zc, 0.1, 10, AC - 0.01, AC, { top: false, sides: false });
    K.lightPool(-10.6, zc, 1.6, { intensity: 0.1, sz: 1.4 });
  }
  yield;

  // =============================== classroom: front wall, walls ===============================
  {
    const zf = WZ, n = [0, -1], N3 = [0, 0, -1];
    skirt([RX0, RZ0], [RX1, RZ0], [0, 1], [], RC);
    skirt([RX0, RZ0], [RX0, WZ], [1, 0], [], RC);
    skirt([RX1, RZ0], [RX1, WZ], [-1, 0], [[BRI.DOORZ - 0.66, BRI.DOORZ + 0.66]], RC);
    skirt([RX0, WZ], [RX1, WZ], [0, -1], [], RC);
    // whiteboards with trays, the pull-down screen (lowered over the boards' middle), the instructor desk and lectern
    for (const [x0, x1] of [[-16.95, -13.65], [-13.15, -9.85]]) {
      onWall('steel', [x0 - 0.03, zf], [x1 + 0.03, zf], n, 0.87, 2.13, 0.02);
      cell((x0 + x1) / 2, 1.5, zf - 0.022, x1 - x0, 1.2, N3, BR_ATLAS.board);
      onWall('steel', [x0, zf], [x1, zf], n, 0.86, 0.89, 0.07);
    }
    bx('white', -15.1, 2.75, zf - 0.2, -11.5, 2.85, zf - 0.08);
    cell(-13.3, 1.95, zf - 0.15, 3.4, 1.6, N3, BR_ATLAS.screen, 'screenL');
    bx('dark', -15.05, 1.12, zf - 0.155, -11.55, 1.15, zf - 0.14);
    bx('laminate', -11.5, 0.72, 6.9, -10.0, 0.76, 7.6); bx('dark', -11.45, 0, 6.95, -10.05, 0.72, 7.55);
    bx('dark', -11.0, 0.76, 7.2, -10.55, 0.79, 7.45); // laptop
    K.collide(rect(-11.5, 6.9, -10.0, 7.6), 0, 0.76, { surface: 'wood' });
    chair(-10.75, 8.0, Math.PI);
    bx('oak', -16.1, 0, 7.0, -15.5, 1.05, 7.45); bx('oak', -16.14, 1.05, 6.96, -15.46, 1.12, 7.49);
    K.collide(rect(-16.14, 6.96, -15.46, 7.49), 0, 1.12, { surface: 'wood' });
    // a clock over the boards, a teal accent stripe and the room sign inside the door
    onWall('dark', [-13.56, zf], [-13.24, zf], n, 2.72, 3.0 - 0.02, 0.03);
    onWall('tealB', [RX0, RZ0], [RX0, WZ], [1, 0], 0.9, 1.0, 0.01);
    onWall('tealB', [RX1, RZ0], [RX1, BRI.DOORZ - 0.66], [-1, 0], 0.9, 1.0, 0.01);
    onWall('tealB', [RX1, BRI.DOORZ + 0.66], [RX1, WZ], [-1, 0], 0.9, 1.0, 0.01);
  }
  yield;

  // =============================== classroom: tables, chairs, ceiling ===============================
  {
    for (const z0 of [1.2, 2.5, 3.8, 5.1]) for (const [x0, x1] of [[-16.95, -14.25], [-12.75, -10.05]]) {
      bx('laminate', x0, 0.72, z0, x1, 0.75, z0 + 0.5);
      bx('dark', x0 + 0.05, 0.3, z0 + 0.42, x1 - 0.05, 0.7, z0 + 0.44); // modesty panel
      for (const x of [x0 + 0.04, x1 - 0.08]) bx('steel', x, 0, z0 + 0.05, x + 0.04, 0.72, z0 + 0.45);
      K.collide(rect(x0, z0, x1, z0 + 0.5), 0, 0.75, { surface: 'wood' });
      for (let i = 0; i < 3; i++) chair(x0 + 0.45 + i * 0.9, z0 - 0.38, 0);
    }
    for (let z = RZ0 + 1.3; z < WZ - 0.5; z += 2.4) for (const x of [-15.6, -11.4]) troffer(x, z, RC);
    // ceiling projector
    if (!dry) K.beam(B('steel'), [-13.3, 2.68, 4.0], [-13.3, RC, 4.0], 0.04);
    bx('white', -13.5, 2.5, 3.8, -13.1, 2.68, 4.25); prism('dark', -13.3, 4.26, 0.05, 8, 2.56, 2.62);
    K.lightPool(-13.5, 3.5, 3.4, { intensity: 0.1, sz: 1.5 });
  }
  yield;

  // =============================== lights ===============================
  K.light(0, 3.9, 4.3, { intensity: 18, distance: 12, color: 0xfff1dc });
  K.light(3.3, 3.4, 4.0, { intensity: 8, distance: 7, color: 0xffe6c4 });
  K.light(-7.3, 3.3, 4.4, { intensity: 10, distance: 11, color: 0xf6f4ee });
  K.light(-7.3, 3.3, -9.5, { intensity: 10, distance: 11, color: 0xf6f4ee });
  K.light(-7.3, 3.3, -20.0, { intensity: 10, distance: 11, color: 0xf6f4ee });
  K.light(-13.5, 2.7, 1.5, { intensity: 12, distance: 9, color: 0xf6f4ee });
  K.light(-13.5, 2.7, 6.0, { intensity: 12, distance: 9, color: 0xf6f4ee });
}
