// Stanley Coulter Hall: lazy interior (academic-core alt team, interiors phase, 6 Dec 2026).
// World frame (hotspots/stanley-coulter.js: origin [0, 0], yaw 0, so local x/z = world x/z; local y 0 = the ground-floor level,
// world 1.19 = the top of the seven portal steps). Behind the south portal:
//   Lobby (x -30.4..-21.5, z 99..108.03, ceiling 4.6): terrazzo with a dark border and an inlay band, dark-oak wainscot with a
//     cap rail, plaster walls with a crown moulding, a plaster ceiling crossed by three beams, two drum pendants; aluminium
//     glass double doors under the arched transom of the portal; bronze plaque, a heritage display case (specimen jars: the
//     1917 Biology Building), benches, a directory board and a cork board.
//   Corridors (z 102..105, ceiling 3.0, lay-in grid): west to the lecture hall, east to a closed double door; closed
//     classroom doors with vision panels, cork boards, a bottle filler, EXIT signs.
//   Lecture hall (west pavilion, x -53.9..-40.4, z 91.8..108.1, ceiling 5.0): six carpeted tiers rising north (0.3 m risers,
//     1.1 m treads) with continuous desks and 96 fold-down seats in two runs, three aisles with half steps, a cross aisle at
//     the back; the front wall in oak slats with a 6 m chalkboard, a centre projection screen and two side displays, a
//     lecture bench with a document camera, a lectern; windows with lowered blinds on the west wall, acoustic panels.
// References: reference/alt/stanley-coulter/w16.jpg (portal, glass double doors under the arched transom) and w01..w15
// (exterior); no interior photographs were found, so the rooms are inferred from the Registrar room data (SC 239: tiered
// lecture room, ~90 stations, 20 ft chalkboard, multiple AV screens, document camera, lectern; SC G060: ground-level
// classroom) and the 2023-26 College of Liberal Arts renovation. Canvas textures are generated in code (no source found).
// Colliders, lights, nav and containment come from a dry pass of the same plan (stanley-coulter.js). Deterministic.
import { std } from './common.js';
import { T, cv, ctex, hasDOM } from './g3-southwest-kit.js';

/** plan constants (world) */
export const SCI = {
  FL: 1.19, PC: -25.95,
  HALL: { x0: -53.9, z0: 91.8, x1: -40.4, z1: 108.1, c: 5.0 },
  LOBBY: { x0: -30.4, z0: 99, x1: -21.5, z1: 108.03, c: 4.6 },
  WC: { x0: -40.4, x1: -30.4 }, EC: { x0: -21.5, x1: -12.4 }, CZ0: 102, CZ1: 105, CC: 3.0,
  DOOR_W: 1.9, DOOR_TOP: 3.26, TRANSOM: 2.31,
};

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

// ---- canvas textures (generated: nothing to photograph) ----
function blindsTexture() { // lowered horizontal blinds lit from behind (one window)
  const c = cv(64, 128), g = c.getContext('2d');
  g.fillStyle = '#efe9da'; g.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 128; y += 6) {
    const gr = g.createLinearGradient(0, y, 0, y + 6); gr.addColorStop(0, '#fbf7ec'); gr.addColorStop(0.7, '#ddd5c2'); gr.addColorStop(1, '#a89f8b');
    g.fillStyle = gr; g.fillRect(0, y, 64, 6);
  }
  g.fillStyle = 'rgba(80,70,55,0.35)'; g.fillRect(20, 0, 1, 128); g.fillRect(44, 0, 1, 128); // ladder cords
  return ctex(c);
}
function boardTexture() { // chalkboard with a lecture's notes
  const c = cv(1024, 224), g = c.getContext('2d'), r = rng(7);
  g.fillStyle = '#26352e'; g.fillRect(0, 0, 1024, 224);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(230,236,232,${0.02 + r() * 0.04})`; g.fillRect(r() * 1024, r() * 224, 40 + r() * 160, 8 + r() * 30); }
  g.fillStyle = 'rgba(236,240,238,0.88)'; g.textBaseline = 'middle';
  g.font = 'bold 30px Georgia, serif'; g.fillText('ENGL 106  First-Year Composition', 40, 40);
  g.font = '24px Georgia, serif';
  g.fillText('Thesis = claim + reasons + evidence', 60, 92);
  g.fillText('Counter-argument -> concede / rebut', 60, 132);
  g.fillText('Draft 2 due Friday (peer review)', 60, 172);
  g.strokeStyle = 'rgba(236,240,238,0.7)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(640, 70); g.lineTo(940, 70); g.lineTo(940, 180); g.lineTo(640, 180); g.closePath(); g.stroke();
  g.fillText('ethos  pathos  logos', 660, 125);
  return ctex(c);
}
function screenTexture() { // projected slide
  const c = cv(512, 288), g = c.getContext('2d');
  g.fillStyle = '#f5f2ea'; g.fillRect(0, 0, 512, 288);
  g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, 512, 46);
  g.fillStyle = '#cfb991'; g.fillRect(0, 46, 512, 5);
  g.fillStyle = '#cfb991'; g.font = 'bold 22px Arial, Helvetica, sans-serif'; g.textBaseline = 'middle'; g.fillText('PURDUE UNIVERSITY', 20, 24);
  g.fillStyle = '#e8e2d2'; g.font = '16px Arial, Helvetica, sans-serif'; g.fillText('College of Liberal Arts', 330, 24);
  g.fillStyle = '#1c1c1c'; g.font = 'bold 30px Georgia, serif'; g.fillText('Rhetoric and the Essay', 28, 92);
  g.font = '19px Arial, Helvetica, sans-serif'; g.fillStyle = '#3a3a3a';
  ['Audience and purpose', 'Arrangement: claim, support, response', 'Style: clarity before ornament', 'Week 9: research memo'].forEach((t, i) => { g.fillRect(36, 134 + i * 34, 7, 7); g.fillText(t, 54, 138 + i * 34); });
  return ctex(c);
}
function plaqueTexture() { // cast-bronze dedication plaque
  const c = cv(1024, 168), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 168); gr.addColorStop(0, '#8d6c3c'); gr.addColorStop(0.5, '#6e522c'); gr.addColorStop(1, '#4f3a1f');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 168);
  g.strokeStyle = '#c9a868'; g.lineWidth = 6; g.strokeRect(10, 10, 1004, 148);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '600 64px "Times New Roman", Georgia, serif'; g.fillStyle = '#3a2a14'; g.fillText('STANLEY  COULTER  HALL', 514, 62);
  g.fillStyle = '#e6cc92'; g.fillText('STANLEY  COULTER  HALL', 512, 60);
  g.font = '600 30px "Times New Roman", Georgia, serif'; g.fillStyle = '#3a2a14'; g.fillText('1917  ·  COLLEGE OF LIBERAL ARTS', 513, 121);
  g.fillStyle = '#e6cc92'; g.fillText('1917  ·  COLLEGE OF LIBERAL ARTS', 512, 120);
  return ctex(c);
}
function corkTexture() { // cork board with pinned notices
  const c = cv(256, 208), g = c.getContext('2d'), r = rng(23);
  g.fillStyle = '#b4875a'; g.fillRect(0, 0, 256, 208);
  for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,60,30,0.25)' : 'rgba(225,190,140,0.25)'; g.fillRect(r() * 256, r() * 208, 2, 2); }
  const pal = ['#f6f3ea', '#f3e27a', '#cfe3f0', '#f2c9c2', '#ffffff', '#d8eccb'];
  for (let i = 0; i < 9; i++) {
    const w = 40 + r() * 34, h = 46 + r() * 30, x = 8 + (i % 3) * 82 + r() * 10, y = 8 + Math.floor(i / 3) * 66 + r() * 6;
    g.fillStyle = pal[i % pal.length]; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(40,40,40,0.55)'; for (let k = 0; k < 5; k++) g.fillRect(x + 5, y + 9 + k * 8, w * (0.5 + r() * 0.4), 2);
    g.fillStyle = '#b8261e'; g.fillRect(x + w / 2 - 2, y + 2, 4, 4);
  }
  return ctex(c);
}
function directoryTexture() { // felt letter board
  const c = cv(256, 208), g = c.getContext('2d');
  g.fillStyle = '#1c1c1f'; g.fillRect(0, 0, 256, 208);
  g.fillStyle = 'rgba(255,255,255,0.05)'; for (let y = 4; y < 208; y += 6) g.fillRect(0, y, 256, 1);
  g.fillStyle = '#f2f0ea'; g.textBaseline = 'middle'; g.font = 'bold 16px Arial, Helvetica, sans-serif'; g.fillText('STANLEY COULTER HALL', 22, 20);
  g.font = '12px Arial, Helvetica, sans-serif';
  ['G060   CLASSROOM', '239    LECTURE HALL', '1ST FL  CLASSROOMS', '2ND FL  ENGLISH', '3RD FL  FACULTY OFFICES', 'RESTROOMS   EAST WING', 'ELEVATOR    NORTH'].forEach((t, i) => g.fillText(t, 22, 50 + i * 21));
  return ctex(c);
}
function exitTexture() {
  const c = cv(128, 54), g = c.getContext('2d');
  g.fillStyle = '#120808'; g.fillRect(0, 0, 128, 54);
  g.strokeStyle = '#7a1010'; g.lineWidth = 3; g.strokeRect(3, 3, 122, 48);
  g.fillStyle = '#ff2a1e'; g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('EXIT', 64, 29);
  return ctex(c);
}
function slatTexture() { // vertical oak slats with dark reveals (one 0.6 m tile across)
  const c = cv(128, 32), g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    const x = i * 16, gr = g.createLinearGradient(x, 0, x + 16, 0);
    gr.addColorStop(0, '#2a1d12'); gr.addColorStop(0.18, '#a87b52'); gr.addColorStop(0.6, '#c79a6c'); gr.addColorStop(0.85, '#9a6e46'); gr.addColorStop(1, '#2a1d12');
    g.fillStyle = gr; g.fillRect(x, 0, 16, 32);
  }
  return ctex(c);
}
function carpetTexture() { // blue-grey commercial loop pile with a fleck
  const c = cv(128, 128), g = c.getContext('2d'), r = rng(41);
  g.fillStyle = '#4a5466'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2600; i++) { const v = r(); g.fillStyle = v < 0.4 ? '#3d4657' : v < 0.8 ? '#57627a' : v < 0.95 ? '#6b7690' : '#8a7a5a'; g.fillRect(r() * 128, r() * 128, 1.5, 1.5); }
  g.fillStyle = 'rgba(30,34,44,0.25)'; for (let y = 0; y < 128; y += 4) g.fillRect(0, y, 128, 1);
  return ctex(c);
}

function vctTexture() { // two-tone vinyl composition tile, 2 x 2 tiles of 0.3 m: cream and warm grey, mottled with a direction
  const c = cv(256, 256), g = c.getContext('2d'), r = rng(53);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const dk = (i + j) % 2 === 1, x = i * 128, y = j * 128;
    g.fillStyle = dk ? '#a89a86' : '#ddd5c4'; g.fillRect(x, y, 128, 128);
    for (let k = 0; k < 260; k++) { // VCT chip mottle, stretched along the tile
      const v = r(); g.fillStyle = dk ? (v < 0.5 ? 'rgba(120,106,88,0.45)' : 'rgba(196,184,164,0.4)') : (v < 0.5 ? 'rgba(186,176,158,0.45)' : 'rgba(246,240,228,0.5)');
      g.fillRect(x + r() * 128, y + r() * 128, 3 + r() * 9, 1 + r() * 2);
    }
    g.fillStyle = 'rgba(60,50,40,0.28)'; g.fillRect(x, y, 128, 1); g.fillRect(x, y, 1, 128); // joints
  }
  return ctex(c);
}
function aoTexture() { // contact shadow ramp: dark at v = 0 (the bottom row with flipY), clear at v = 1
  const c = cv(4, 64), g = c.getContext('2d'), gr = g.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, 'rgba(20,16,12,0.42)'); gr.addColorStop(0.35, 'rgba(20,16,12,0.16)'); gr.addColorStop(1, 'rgba(20,16,12,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const t = ctex(c); t.wrapS = t.wrapT = 1001; // ClampToEdgeWrapping
  return t;
}
// one 512 x 512 atlas for the small printed things (one draw): room plaques, flyers, book spines, photographs, plaques
export const ATLAS = {
  room: (i) => [i * 64, 0, 64, 64], // 8 room-number plaques
  flyer: (i) => [(i % 4) * 128, 64 + Math.floor(i / 4) * 160, 128, 160], // 8 flyers
  books: [0, 384, 512, 64],
  photo: (i) => [i * 128, 448, 128, 64], // 2 sepia photographs
  plaque: (i) => [256 + i * 128, 448, 128, 64], // 2 small bronze plaques
};
export const SC_ROOMS = ['G010', 'G013', 'G060', 'G064', 'G067', 'G070', 'G002', 'G004'];
function atlasTexture() {
  const c = cv(512, 512), g = c.getContext('2d'), r = rng(61);
  g.fillStyle = '#d8d0c0'; g.fillRect(0, 0, 512, 512);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // room plaques: dark-brown ADA sign, cream number, braille dots
  SC_ROOMS.forEach((t, i) => {
    const [x, y] = ATLAS.room(i);
    g.fillStyle = '#2e2620'; g.fillRect(x + 2, y + 2, 60, 60);
    g.strokeStyle = '#8a7a64'; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, 54, 54);
    g.fillStyle = '#efe6d2'; g.font = 'bold 19px Arial, Helvetica, sans-serif'; g.fillText(t, x + 32, y + 26);
    g.fillStyle = 'rgba(239,230,210,0.75)'; for (let k = 0; k < 6; k++) g.fillRect(x + 16 + k * 6 + (k > 2 ? 4 : 0), y + 46 + (k % 2) * 4, 2, 2);
  });
  // flyers
  const fl = [
    ['#f4e04d', '#1c1c1c', 'STUDY', 'ABROAD', 'Info session Thu 5pm'], ['#ffffff', '#8e6f3e', 'CLA', 'CAREER FAIR', 'PMU Ballroom 10-3'],
    ['#cfe3f0', '#1d3c5a', 'WRITING', 'LAB', 'HEAV 226 drop-in'], ['#f2c9c2', '#7a1f1f', 'POETRY', 'READING', 'Fri 7pm SC 239'],
    ['#1c1c1c', '#cfb991', 'PURDUE', 'THEATRE', 'Auditions open'], ['#d8eccb', '#2f5a2a', 'ENGLISH', 'CLUB', 'Weds 6pm G060'],
    ['#f6f3ea', '#3a3a3a', 'TUTORS', 'WANTED', 'Tear a tab'], ['#f3b36a', '#3a2412', 'FILM', 'NIGHT', 'Sat 8pm free'],
  ];
  fl.forEach(([bg, fg, a, b, s], i) => {
    const [x, y] = ATLAS.flyer(i);
    g.fillStyle = bg; g.fillRect(x + 4, y + 4, 120, 152);
    g.fillStyle = fg; g.font = 'bold 22px Arial, Helvetica, sans-serif'; g.fillText(a, x + 64, y + 30); g.fillText(b, x + 64, y + 56);
    g.fillRect(x + 18, y + 72, 92, 3);
    g.globalAlpha = 0.55; for (let k = 0; k < 4; k++) g.fillRect(x + 20, y + 86 + k * 9, 60 + r() * 28, 3); g.globalAlpha = 1;
    g.font = '12px Arial, Helvetica, sans-serif'; g.fillText(s, x + 64, y + 134);
    if (i === 6) { g.strokeStyle = 'rgba(60,60,60,0.5)'; g.lineWidth = 1; for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(x + 4 + k * 15, y + 140); g.lineTo(x + 4 + k * 15, y + 156); g.stroke(); } }
    g.fillStyle = '#b8261e'; g.fillRect(x + 61, y + 7, 6, 6); // push pin
  });
  // book spines
  { const [x0, y0] = ATLAS.books; let x = x0;
    g.fillStyle = '#241c16'; g.fillRect(x0, y0, 512, 64);
    const pal = ['#5a1e1a', '#1f3a5a', '#2f4a2a', '#6a5232', '#3a2a40', '#7a6a4a', '#1c1c1c', '#8a3a22', '#40505a'];
    while (x < 512) {
      const w = 9 + Math.floor(r() * 14), h = 44 + Math.floor(r() * 20); g.fillStyle = pal[Math.floor(r() * pal.length)]; g.fillRect(x, y0 + 64 - h, w - 1, h);
      g.fillStyle = 'rgba(214,190,120,0.8)'; g.fillRect(x + 2, y0 + 64 - h + 6, w - 5, 2); g.fillRect(x + 2, y0 + 60, w - 5, 1);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + w - 2, y0 + 64 - h, 1, h);
      x += w;
    }
  }
  // sepia photographs: the 1917 Biology Building (a pedimented brick front) and a class portrait
  { const [x, y] = ATLAS.photo(0);
    g.fillStyle = '#e6d8b8'; g.fillRect(x, y, 128, 64); g.fillStyle = '#cbb68e'; g.fillRect(x + 4, y + 4, 120, 56);
    g.fillStyle = '#d9c8a2'; g.fillRect(x + 4, y + 4, 120, 26); // sky
    g.fillStyle = '#6e5636'; g.fillRect(x + 16, y + 26, 96, 28); // facade
    g.beginPath(); g.moveTo(x + 46, y + 26); g.lineTo(x + 64, y + 16); g.lineTo(x + 82, y + 26); g.closePath(); g.fill(); // pediment
    g.fillStyle = '#d6c39a'; for (let k = 0; k < 4; k++) g.fillRect(x + 50 + k * 8, y + 27, 3, 24); // columns
    g.fillStyle = '#3e2e1c'; for (let k = 0; k < 6; k++) { g.fillRect(x + 20 + k * 5, y + 31, 3, 6); g.fillRect(x + 87 + k * 4, y + 31, 2, 6); g.fillRect(x + 20 + k * 5, y + 42, 3, 6); g.fillRect(x + 87 + k * 4, y + 42, 2, 6); }
    g.fillStyle = '#8a7650'; g.fillRect(x + 4, y + 54, 120, 6); }
  { const [x, y] = ATLAS.photo(1);
    g.fillStyle = '#e6d8b8'; g.fillRect(x, y, 128, 64); g.fillStyle = '#bfa982'; g.fillRect(x + 4, y + 4, 120, 56);
    for (let row = 0; row < 3; row++) for (let k = 0; k < 9; k++) {
      const cx = x + 14 + k * 12.5 + (row % 2) * 5, cy = y + 20 + row * 12;
      g.fillStyle = '#3a2c1c'; g.fillRect(cx - 4, cy + 3, 8, 14 - row * 2); g.fillStyle = '#d4bc94'; g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill();
    } }
  // small bronze plaques
  ['BIOLOGY BUILDING', 'CLASS OF 1922'].forEach((t, i) => {
    const [x, y] = ATLAS.plaque(i), gr = g.createLinearGradient(0, y, 0, y + 64);
    gr.addColorStop(0, '#8d6c3c'); gr.addColorStop(1, '#4f3a1f'); g.fillStyle = gr; g.fillRect(x + 2, y + 2, 124, 60);
    g.strokeStyle = '#c9a868'; g.lineWidth = 2; g.strokeRect(x + 6, y + 6, 116, 52);
    g.fillStyle = '#e6cc92'; g.font = '600 13px "Times New Roman", Georgia, serif'; g.fillText(t, x + 64, y + 24);
    g.font = '600 11px "Times New Roman", Georgia, serif'; g.fillText(i ? 'GIFT TO THE UNIVERSITY' : '1917  ·  PURDUE', x + 64, y + 42);
  });
  return ctex(c);
}

const lazyMats = (defs) => { const o = {}, c = {}; for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) }); return o; };
/** interior materials (lazy pass only: textures load on first approach) */
export function scInteriorMats() {
  const m = (color, roughness = 0.85, o = {}) => { const s = std({ color, roughness, ...o }); s.userData.interior = true; s.userData.lampLit = true; return s; };
  const mapped = (s, t, rx, ry = rx) => { if (t) { s.map = t; t.repeat.set(rx, ry); } return s; };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const canvas = (fn, base, rough, ei = 0, rx = 1, ry = 1, o = {}) => {
    const t = hasDOM ? fn() : null;
    const s = m(t ? 0xffffff : base, rough, { ...o, ...(ei > 0 ? (t ? { emissive: 0xffffff, emissiveIntensity: ei, emissiveMap: t } : { emissive: base, emissiveIntensity: 0.5 }) : {}) });
    if (t) { s.map = t; t.repeat.set(rx, ry); }
    return s;
  };
  let oak = null; const oakT = () => (oak ??= T('hifi/univ/oak.jpg'));
  // lazy: each property builds its material (and canvas texture) on first read, so interior.warm can make them in slices
  return lazyMats({
    terrazzo: () => mapped(m(0xf2ece0, 0.35), T('hifi/elliott/terrazzo.jpg'), 0.25),
    terrB: () => m(0x4a4038, 0.35, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    vinyl: () => canvas(vctTexture, 0xd9d3c6, 0.4, 0, 1 / 0.6, 1 / 0.6),
    atlas: () => canvas(atlasTexture, 0xd8d0c0, 0.7),
    aoS: () => (() => { const s = m(0xffffff, 1, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); const t = hasDOM ? aoTexture() : null; if (t) s.map = t; else s.opacity = 0.2; return s; })(),
    wall: () => m(0xe9e3d6, 0.9), lceil: () => m(0xf5f1e7, 0.92, { emissive: 0xfff0dc, emissiveIntensity: 0.1 }), lwall: () => m(0xe9e3d6, 0.9, { emissive: 0xfff0dc, emissiveIntensity: 0.07 }), trim: () => m(0xddd5c5, 0.65),
    wains: () => mapped(m(0x9a6a46, 0.55), oakT(), 1 / 1.2), wood: () => mapped(m(0xd2a47c, 0.55), oakT(), 1 / 1.2),
    slat: () => canvas(slatTexture, 0x9a6e46, 0.6, 0, 1 / 0.6, 1),
    carpet: () => canvas(carpetTexture, 0x4a5466, 0.97, 0, 1 / 1.2, 1 / 1.2),
    riser: () => m(0x353b47, 0.9), seat: () => m(0x34405a, 0.9), frame: () => m(0x232428, 0.6), desk: () => m(0xdccfb6, 0.45),
    ceiling: () => m(0xf8f2e6, 0.95, { emissive: 0xffeed6, emissiveIntensity: 0.1 }), grid: () => m(0xebe5d9, 0.6),
    light: () => emi(0xfff4e2, 1.65), shade: () => emi(0xffe2b4, 1.4),
    steel: () => m(0xa8acb0, 0.4, { metalness: 0.6 }), dark: () => m(0x26272a, 0.6), panel: () => m(0x5a6472, 0.95), jar: () => m(0xbccb9c, 0.2, { metalness: 0.1 }),
    blinds: () => canvas(blindsTexture, 0xdcd6c8, 0.7, 0.85, 1 / 2.0, 1 / 2.4),
    board: () => canvas(boardTexture, 0x26352e, 0.9),
    screen: () => canvas(screenTexture, 0x303a46, 0.5, 1.1),
    plaque: () => canvas(plaqueTexture, 0x6e522c, 0.4, 0, 1, 1, { metalness: 0.55 }),
    cork: () => canvas(corkTexture, 0xb4875a, 0.95),
    directory: () => canvas(directoryTexture, 0x1c1c1f, 0.8, 0.3),
    exit: () => canvas(exitTexture, 0x3a0806, 0.6, 1.4),
  });

}

/**
 * The whole interior on kit K (createInterior with origin [0, 0], yaw 0, baseY SCI.FL). dry: colliders, lights, nav and
 * containment only (the eager pass in stanley-coulter.js); otherwise geometry only (the lazy build).
 */
export function scPlan(K, dry = false) {
  const { PC, FL } = SCI;
  const B = (k) => K.buf(k);
  const qn = (k, a, b, c, d, n, uvs) => {
    if (dry) return;
    const Bf = B(k);
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs);
    else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
  };
  const bx = (k, x0, y0, z0, x1, y1, z1) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); };
  const fl = (k, x0, z0, x1, z1, y = 0) => qn(k, [x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [0, 1, 0], [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]);
  const ce = (k, x0, z0, x1, z1, y) => qn(k, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  // textured panel facing n (unit uvs, reading left to right for the viewer)
  const pan = (k, cx, cy, cz, w, h, n) => {
    const r = [n[2], 0, -n[0]], hw = w / 2, hh = h / 2, P = (a, b) => [cx + r[0] * a, cy + b, cz + r[2] * a];
    qn(k, P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  };
  // atlas panel: cell [x, y, w, h] in atlas pixels (512 x 512, flipY)
  const cell = (k, cx, cy, cz, w, h, n, [x, y, cw, chh]) => {
    const r = [n[2], 0, -n[0]], hw = w / 2, hh = h / 2, P = (a, b) => [cx + r[0] * a, cy + b, cz + r[2] * a];
    const u0 = x / 512, u1 = (x + cw) / 512, v1 = 1 - y / 512, v0 = 1 - (y + chh) / 512;
    qn(k, P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  };
  // contact darkening (aoS ramp, dark at the junction): along an axis-aligned wall face p0..p1 with n ([x, z]) into the room,
  // a vertical strip from y up (dir 1) or down (dir -1) by h, `off` proud of the face, and with fw > 0 a floor / ceiling strip
  // fw wide running out from the face at y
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
  // a face from a to b (axis-aligned) minus cuts [[s0, s1]] along its axis -> runs [[p0, p1]]
  const runs = (a, b, cuts = []) => {
    const ax = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1, lo = Math.min(a[ax], b[ax]), hi = Math.max(a[ax], b[ax]), out = [];
    let at = lo;
    for (const [c0, c1] of [...cuts].sort((p, q) => p[0] - q[0])) { if (c0 > at + 0.02) out.push([at, Math.min(c0, hi)]); at = Math.max(at, c1); }
    if (hi > at + 0.02) out.push([at, hi]);
    return out.map(([s0, s1]) => (ax === 0 ? [[s0, a[1]], [s1, a[1]]] : [[a[0], s0], [a[0], s1]]));
  };
  const floorBox = (x0, z0, x1, z1) => K.collide(rect(x0, z0, x1, z1), -FL - 0.05, 0, { noNav: true, noProxy: true });
  // closed door on a wall face at (cx, cz), n into the room: steel frame, oak leaf, vision slit, lever
  const door = (cx, cz, n, w = 0.95, h = 2.2) => {
    const t = [-n[1], n[0]], at = (s) => [cx + t[0] * s, cz + t[1] * s];
    onWall('steel', at(-w / 2 - 0.07), at(w / 2 + 0.07), n, 0, h + 0.07, 0.03);
    onWall('wood', at(-w / 2), at(w / 2), n, 0, h, 0.05);
    onWall('dark', at(w * 0.18), at(w * 0.18 + 0.14), n, 1.15, 1.95, 0.055);
    onWall('steel', at(-w / 2 + 0.06), at(-w / 2 + 0.2), n, 1.0, 1.05, 0.11);
  };
  const exitSign = (cx, cy, cz, n) => {
    const t = [-n[1], n[0]];
    onWall('dark', [cx - t[0] * 0.33, cz - t[1] * 0.33], [cx + t[0] * 0.33, cz + t[1] * 0.33], n, cy - 0.15, cy + 0.15, 0.04);
    pan('exit', cx + n[0] * 0.045, cy, cz + n[1] * 0.045, 0.6, 0.25, [n[0], 0, n[1]]);
  };

  // =============================== lecture hall ===============================
  const H = SCI.HALL, HI = { x0: -53.8, z0: 91.9, x1: -40.5, z1: 108.0 }, HC = H.c, ZR = 101.5, ZB = 94.9, BACK = 1.5;
  floorBox(H.x0, H.z0, H.x1, H.z1);
  K.interior({ x0: H.x0, z0: H.z0, x1: H.x1, z1: H.z1 }, -0.2, HC + 0.2);
  fl('carpet', HI.x0, HI.z0, HI.x1, HI.z1, 0);
  // back cross aisle level with the top tier
  K.collide(rect(HI.x0, HI.z0, HI.x1, ZB), 0, BACK, { noNav: true });
  fl('carpet', HI.x0, HI.z0, HI.x1, ZB, BACK);
  // six tiers rising north, 96 seats in two runs, three aisles with half steps
  K.seatRows({ x0: HI.x0, x1: HI.x1, z0: ZB, z1: ZR }, { dir: '-z', rows: 6, rise: 0.3, tread: 1.1, pitch: 0.6, aisle: 1.2, aisles: [0.6, 6.65, 12.7], lite: true, dividers: 4, mat: 'carpet', riserMat: 'riser', seatMat: 'seat', frameMat: 'frame' });
  for (let i = 0; i < 6; i++) for (const [s0, s1] of [[1.2, 6.05], [7.25, 12.1]]) { // continuous desks on the modesty panels
    const top = i * 0.3, zf = ZR - i * 1.1;
    bx('desk', HI.x0 + s0, top + 0.84, zf - 0.38, HI.x0 + s1, top + 0.87, zf - 0.04);
  }
  // walls: west windows (blinds) at the facade bays, east door to the corridor
  const ZW = [93.4, 96.71, 100.02, 103.33, 106.64];
  K.wallWithOpenings([H.x0, H.z1], [H.x0, H.z0], { y1: HC, thick: 0.2, windows: ZW.map((zc) => ({ u: H.z1 - zc, width: 2.0, y0: 1.81, y1: 4.21, glass: 'blinds' })) });
  K.wallWithOpenings([H.x0, H.z0], [H.x1, H.z0], { y1: HC, thick: 0.2 });
  K.wallWithOpenings([H.x1, H.z0], [H.x1, H.z1], { y1: HC, thick: 0.2, doors: [{ u: 103.5 - H.z0, width: 1.8, y1: 2.4 }] });
  K.wallWithOpenings([H.x1, H.z1], [H.x0, H.z1], { y1: HC, thick: 0.2 });
  // the hall door: oak leaves standing open into the hall, casing on both faces
  for (const z of [102.62, 104.34]) bx('wood', -41.4, 0.01, z, -40.5, 2.38, z + 0.045);
  for (const [x, n] of [[-40.5, [-1, 0]], [-40.3, [1, 0]]]) {
    onWall('wood', [x, 102.48], [x, 102.6], n, 0, 2.52, 0.03); onWall('wood', [x, 104.4], [x, 104.52], n, 0, 2.52, 0.03);
    onWall('wood', [x, 102.48], [x, 104.52], n, 2.4, 2.52, 0.03);
  }
  exitSign(-40.5, 2.72, 103.5, [-1, 0]);
  door(-40.5, 93.4, [-1, 0], 0.95, 2.1); // back cross-aisle door (closed; the wall is level BACK here)
  // front wall: oak slats, chalkboard + tray, projection screen, two side displays
  onWall('slat', [HI.x0, HI.z1], [HI.x1, HI.z1], [0, -1], 0, HC, 0.04);
  onWall('frame', [-50.25, HI.z1], [-44.05, HI.z1], [0, -1], 0.8, 2.3, 0.05, 0.04);
  pan('board', -47.15, 1.55, HI.z1 - 0.095, 6.0, 1.3, [0, 0, -1]);
  onWall('trim', [-50.2, HI.z1], [-44.1, HI.z1], [0, -1], 0.8, 0.84, 0.12, 0.04);
  onWall('dark', [-49.05, HI.z1], [-45.25, HI.z1], [0, -1], 2.35, 4.55, 0.03, 0.04);
  pan('screen', -47.15, 3.45, HI.z1 - 0.075, 3.6, 2.0, [0, 0, -1]);
  for (const xc of [-52.2, -42.1]) {
    onWall('dark', [xc - 1.15, HI.z1], [xc + 1.15, HI.z1], [0, -1], 1.45, 2.8, 0.06, 0.04);
    pan('screen', xc, 2.125, HI.z1 - 0.105, 2.2, 1.25, [0, 0, -1]);
  }
  // lecture bench, document camera + monitor, lectern
  K.counter([-44.5, 106.4], [-49.8, 106.4], { h: 0.95, depth: 0.75, mat: 'wood', topMat: 'desk', kickMat: 'dark' });
  bx('dark', -45.5, 0.95, 105.85, -45.15, 0.99, 106.15); bx('dark', -45.36, 0.99, 106.05, -45.3, 1.42, 106.11); bx('dark', -45.42, 1.38, 105.9, -45.24, 1.44, 106.1);
  bx('dark', -48.2, 0.95, 106.0, -47.6, 1.33, 106.06); bx('dark', -47.95, 0.95, 106.0, -47.85, 1.0, 106.25);
  bx('wood', -42.9, 0, 106.35, -42.3, 1.02, 106.85); bx('desk', -42.95, 1.02, 106.3, -42.25, 1.07, 106.9);
  K.collide(rect(-42.95, 106.3, -42.25, 106.9), 0, 1.07, { surface: 'wood' });
  // ceiling projector
  if (!dry) K.beam(B('steel'), [-47.15, HC, 98.5], [-47.15, 4.72, 98.5], 0.05);
  bx('dark', -47.42, 4.52, 98.25, -46.88, 4.74, 98.78); bx('steel', -47.22, 4.56, 98.78, -47.08, 4.7, 98.8);
  // acoustic panels: east wall bays, the window piers, the back wall; a clock over the cross aisle
  for (const z of [95.0, 97.4, 99.8]) onWall('panel', [HI.x1, z], [HI.x1, z + 1.6], [-1, 0], 2.4, 4.4, 0.05);
  for (let i = 0; i + 1 < ZW.length; i++) { const zc = (ZW[i] + ZW[i + 1]) / 2; onWall('panel', [HI.x0, zc - 0.5], [HI.x0, zc + 0.5], [1, 0], 2.0, 4.0, 0.05); }
  for (const x of [-53.3, -50.7, -45.6, -43.0]) onWall('panel', [x, HI.z0], [x + 2.0, HI.z0], [0, 1], 2.3, 4.3, 0.05);
  onWall('dark', [-47.42, HI.z0], [-46.88, HI.z0], [0, 1], 3.63, 4.17, 0.04);
  pan('lceil', -47.15, 3.9, HI.z0 + 0.045, 0.46, 0.46, [0, 0, 1]);
  bx('dark', -47.165, 3.9, HI.z0 + 0.046, -47.135, 4.08, HI.z0 + 0.052); bx('dark', -47.15, 3.885, HI.z0 + 0.046, -47.02, 3.915, HI.z0 + 0.052);
  K.ceilingGrid(HI, HC, { tile: 0.6, every: 2.4, lights: false, mat: 'ceiling', gridMat: 'grid', lightMat: 'light' });
  for (const [x, z] of [[-50.5, 98], [-43.8, 98], [-47.15, 93.5], [-47.15, 105]]) K.light(x, 3.7, z, { intensity: 12, distance: 15, color: 0xfff1dc });
  K.lightPool(-47.15, 104.6, 3.4, { intensity: 0.16, sx: 1.6 });
  // contact darkening: front floor (z 100.4..), each tier, the back aisle; every wall under the ceiling
  ao([HI.x0, HI.z1], [HI.x1, HI.z1], [0, -1], 0, 1, 0.4, 0.045, 0.35);
  ao([HI.x0, 100.4], [HI.x0, HI.z1 - 0.04], [1, 0], 0, 1, 0.4, 0.012, 0.3);
  ao([HI.x1, 104.4], [HI.x1, HI.z1 - 0.04], [-1, 0], 0, 1, 0.4, 0.012, 0.3); ao([HI.x1, 100.4], [HI.x1, 102.6], [-1, 0], 0, 1, 0.4, 0.012, 0.3);
  for (let i = 1; i < 5; i++) { const za = ZR - (i + 1) * 1.1, zb = ZR - i * 1.1; ao([HI.x0, za], [HI.x0, zb], [1, 0], i * 0.3, 1, 0.4); ao([HI.x1, za], [HI.x1, zb], [-1, 0], i * 0.3, 1, 0.4); }
  ao([HI.x0, HI.z0], [HI.x1, HI.z0], [0, 1], BACK, 1, 0.4, 0.012, 0.3);
  ao([HI.x0, HI.z0], [HI.x0, ZB + 1.1], [1, 0], BACK, 1, 0.4, 0.012, 0.3); ao([HI.x1, HI.z0], [HI.x1, ZB + 1.1], [-1, 0], BACK, 1, 0.4, 0.012, 0.3);
  ao([HI.x0, HI.z1], [HI.x1, HI.z1], [0, -1], HC, -1, 0.45, 0.045);
  ao([HI.x0, HI.z0], [HI.x1, HI.z0], [0, 1], HC, -1, 0.45, 0.052);
  ao([HI.x0, HI.z0], [HI.x0, HI.z1], [1, 0], HC, -1, 0.45); ao([HI.x1, HI.z0], [HI.x1, HI.z1], [-1, 0], HC, -1, 0.45);

  // =============================== lobby ===============================
  const L = SCI.LOBBY, LI = { x0: L.x0 + 0.08, z0: L.z0 + 0.08, x1: L.x1 - 0.08, z1: L.z1 - 0.08 }, LC = L.c, DH = SCI.DOOR_W / 2;
  floorBox(L.x0, L.z0, L.x1, L.z1 + 0.08);
  K.interior({ x0: L.x0, z0: L.z0, x1: L.x1, z1: L.z1 + 0.08 }, -0.2, LC + 0.2);
  K.wallWithOpenings([L.x0, L.z1], [L.x1, L.z1], { y1: LC, thick: 0.16, mat: 'lwall', doors: [{ u: PC - L.x0, width: SCI.DOOR_W, y1: SCI.DOOR_TOP }] });
  K.wallWithOpenings([L.x0, L.z0], [L.x1, L.z0], { y1: LC, thick: 0.16, mat: 'lwall' });
  K.wallWithOpenings([L.x0, L.z1], [L.x0, L.z0], { y1: LC, thick: 0.16, mat: 'lwall', doors: [{ u: L.z1 - 103.5, width: 2.8, y1: 2.8 }] });
  K.wallWithOpenings([L.x1, L.z0], [L.x1, L.z1], { y1: LC, thick: 0.16, mat: 'lwall', doors: [{ u: 103.5 - L.z0, width: 2.8, y1: 2.8 }] });
  // entrance: aluminium-framed glass double doors under the portal's arched transom (w16), both leaves standing open 90 deg
  // against the jambs (stiles, rails, a deep kick rail and a push bar each, so they read as doors; no collider, 1.74 m clear)
  for (const sg of [-1, 1]) {
    const xo = PC + sg * DH, xi = xo - sg * 0.06, x0 = Math.min(xo, xi), x1 = Math.max(xo, xi);
    bx('steel', x0, 0, 108.09, x1, SCI.TRANSOM, 108.21); // jamb
    const lx0 = xi - sg * 0.065, lx = [Math.min(xi, lx0), Math.max(xi, lx0)], zA = 107.24, zB = 108.08, top = SCI.TRANSOM - 0.05;
    bx('steel', lx[0], 0.015, zB - 0.1, lx[1], top, zB); bx('steel', lx[0], 0.015, zA, lx[1], top, zA + 0.1); // stiles
    bx('steel', lx[0], 0.015, zA + 0.1, lx[1], 0.27, zB - 0.1); bx('steel', lx[0], top - 0.1, zA + 0.1, lx[1], top, zB - 0.1); // rails
    qn('glass', [xi - sg * 0.032, 0.27, zA + 0.1], [xi - sg * 0.032, 0.27, zB - 0.1], [xi - sg * 0.032, top - 0.1, zB - 0.1], [xi - sg * 0.032, top - 0.1, zA + 0.1], [-sg, 0, 0]);
    const xp = lx0 - sg * 0.06; bx('steel', Math.min(lx0, xp), 1.0, zA + 0.16, Math.max(lx0, xp), 1.05, zB - 0.2); // push bar
  }
  bx('steel', PC - DH, SCI.TRANSOM - 0.08, 108.09, PC + DH, SCI.TRANSOM, 108.21); // head
  qn('glass', [PC - DH, SCI.TRANSOM, 108.16], [PC + DH, SCI.TRANSOM, 108.16], [PC + DH, SCI.DOOR_TOP, 108.16], [PC - DH, SCI.DOOR_TOP, 108.16], [0, 0, 1]);
  bx('steel', PC - DH, SCI.TRANSOM - 0.04, 108.12, PC + DH, SCI.TRANSOM + 0.04, 108.19);
  // terrazzo: field, dark border, inlay band
  fl('terrazzo', L.x0, L.z0, L.x1, L.z1 + 0.08, 0);
  const bw = 0.32;
  for (const [x0, z0, x1, z1] of [[LI.x0, LI.z0, LI.x1, LI.z0 + bw], [LI.x0, LI.z1 - bw, LI.x1, LI.z1], [LI.x0, LI.z0 + bw, LI.x0 + bw, LI.z1 - bw], [LI.x1 - bw, LI.z0 + bw, LI.x1, LI.z1 - bw]]) fl('terrB', x0, z0, x1, z1, 0.002);
  { const i0 = 1.3, w = 0.1, a = { x0: LI.x0 + i0, z0: LI.z0 + i0, x1: LI.x1 - i0, z1: LI.z1 - i0 };
    for (const [x0, z0, x1, z1] of [[a.x0, a.z0, a.x1, a.z0 + w], [a.x0, a.z1 - w, a.x1, a.z1], [a.x0, a.z0 + w, a.x0 + w, a.z1 - w], [a.x1 - w, a.z0 + w, a.x1, a.z1 - w]]) fl('terrB', x0, z0, x1, z1, 0.002); }
  // walk-off mat inside the doors: dark loop pile in a recessed aluminium frame
  { const m0 = PC - 1.0, m1 = PC + 1.0, z0 = 106.78, z1 = 107.93, e = 0.04;
    fl('carpet', m0 + e, z0 + e, m1 - e, z1 - e, 0.006);
    for (const [x0, za, x1, zb] of [[m0, z0, m1, z0 + e], [m0, z1 - e, m1, z1], [m0, z0 + e, m0 + e, z1 - e], [m1 - e, z0 + e, m1, z1 - e]]) fl('steel', x0, za, x1, zb, 0.008); }
  // wainscot + cap rail (skipping the openings), crown moulding
  const faces = [
    { a: [LI.x0, LI.z1], b: [LI.x1, LI.z1], n: [0, -1], cuts: [[PC - DH - 0.12, PC + DH + 0.12]] },
    { a: [LI.x0, LI.z0], b: [LI.x1, LI.z0], n: [0, 1], cuts: [] },
    { a: [LI.x0, LI.z0], b: [LI.x0, LI.z1], n: [1, 0], cuts: [[102.0, 105.0]] },
    { a: [LI.x1, LI.z0], b: [LI.x1, LI.z1], n: [-1, 0], cuts: [[102.0, 105.0]] },
  ];
  for (const f of faces) {
    for (const [p0, p1] of runs(f.a, f.b, f.cuts)) { onWall('wains', p0, p1, f.n, 0, 1.1, 0.025); onWall('trim', p0, p1, f.n, 1.1, 1.16, 0.05); ao(p0, p1, f.n, 0, 1, 0.32, 0.03, 0.32); }
    // stepped cornice: bed bead, two fascias, the crown projecting 0.15
    onWall('trim', f.a, f.b, f.n, 4.47, LC, 0.15); onWall('trim', f.a, f.b, f.n, 4.36, 4.47, 0.1); onWall('trim', f.a, f.b, f.n, 4.27, 4.36, 0.06);
    onWall('wains', f.a, f.b, f.n, 4.22, 4.25, 0.03);
    ao(f.a, f.b, f.n, 4.27, -1, 0.4); ao(f.a, f.b, f.n, LC, -1, 0, 0.15, 0.4);
  }
  // casings: the entrance and the two corridor openings
  onWall('wood', [PC - DH - 0.12, LI.z1], [PC - DH, LI.z1], [0, -1], 0, SCI.DOOR_TOP + 0.12, 0.035);
  onWall('wood', [PC + DH, LI.z1], [PC + DH + 0.12, LI.z1], [0, -1], 0, SCI.DOOR_TOP + 0.12, 0.035);
  onWall('wood', [PC - DH - 0.12, LI.z1], [PC + DH + 0.12, LI.z1], [0, -1], SCI.DOOR_TOP, SCI.DOOR_TOP + 0.12, 0.035);
  for (const [x, n] of [[LI.x0, [1, 0]], [LI.x1, [-1, 0]]]) {
    onWall('wood', [x, 101.98], [x, 102.1], n, 0, 2.92, 0.035); onWall('wood', [x, 104.9], [x, 105.02], n, 0, 2.92, 0.035);
    onWall('wood', [x, 101.98], [x, 105.02], n, 2.8, 2.92, 0.035);
  }
  // plaster ceiling with three beams, two drum pendants
  ce('lceil', L.x0, L.z0, L.x1, L.z1, LC);
  for (const z of [101.0, 103.6, 106.2]) bx('trim', LI.x0, LC - 0.26, z - 0.15, LI.x1, LC, z + 0.15);
  for (const z of [102.3, 104.9]) {
    if (!dry) K.beam(B('steel'), [PC, LC, z], [PC, 3.36, z], 0.02);
    bx('steel', PC - 0.33, 3.33, z - 0.33, PC + 0.33, 3.38, z + 0.33);
    bx('shade', PC - 0.3, 3.0, z - 0.3, PC + 0.3, 3.33, z + 0.3);
    K.light(PC, 2.85, z, { intensity: 16, distance: 13, color: 0xffe8c8 });
    K.lightPool(PC, z, 2.6, { intensity: 0.14 });
  }
  // heritage display case on the north wall (specimen jars of the 1917 Biology Building), bronze plaque above
  bx('wood', -28.2, 0, LI.z0, -23.7, 0.9, 99.7); bx('wood', -28.2, 2.0, LI.z0, -23.7, 2.15, 99.7);
  for (const x of [-28.2, -23.74]) bx('steel', x, 0.9, 99.66, x + 0.04, 2.0, 99.7);
  bx('trim', -28.16, 1.43, LI.z0 + 0.02, -23.74, 1.45, 99.62);
  qn('glass', [-28.2, 0.9, 99.7], [-23.7, 0.9, 99.7], [-23.7, 2.0, 99.7], [-28.2, 2.0, 99.7], [0, 0, 1]);
  for (const x of [-28.2, -23.7]) qn('glass', [x, 0.9, LI.z0], [x, 0.9, 99.7], [x, 2.0, 99.7], [x, 2.0, LI.z0], [x < PC ? -1 : 1, 0, 0]);
  // heritage display: lower shelf books, two framed photographs, specimen jars; upper shelf a small plaque, jars, a book run
  const ZC = 99.38, jar = (x, y, h, w) => { bx('jar', x - w / 2, y, ZC - w / 2, x + w / 2, y + h, ZC + w / 2); bx('dark', x - w / 2 - 0.005, y + h, ZC - w / 2 - 0.005, x + w / 2 + 0.005, y + h + 0.03, ZC + w / 2 + 0.005); };
  const books = (x0, x1, y, u0) => { bx('dark', x0, y, 99.22, x1, y + 0.25, 99.5); cell('atlas', (x0 + x1) / 2, y + 0.125, 99.502, x1 - x0, 0.25, [0, 0, 1], [u0, 384, (x1 - x0) * 400, 64]); };
  const frame = (x, y, w, h, c) => { bx('dark', x - w / 2, y, 99.36, x + w / 2, y + h, 99.4); bx('dark', x - 0.02, y, 99.28, x + 0.02, y + h * 0.7, 99.36); cell('atlas', x, y + h / 2, 99.402, w - 0.05, h - 0.05, [0, 0, 1], c); };
  books(-28.05, -27.15, 0.9, 0); frame(-26.75, 0.9, 0.46, 0.27, ATLAS.photo(0)); frame(-26.2, 0.9, 0.36, 0.22, ATLAS.photo(1));
  jar(-25.6, 0.9, 0.26, 0.12); jar(-25.3, 0.9, 0.2, 0.1); jar(-25.0, 0.9, 0.3, 0.13); books(-24.75, -23.85, 0.9, 140);
  jar(-27.85, 1.45, 0.22, 0.11); jar(-27.55, 1.45, 0.3, 0.13); frame(-26.95, 1.45, 0.4, 0.22, ATLAS.plaque(0));
  jar(-26.35, 1.45, 0.18, 0.1); jar(-26.05, 1.45, 0.26, 0.12); books(-25.75, -24.55, 1.45, 280); jar(-24.25, 1.45, 0.24, 0.12); jar(-23.97, 1.45, 0.17, 0.1);
  K.collide(rect(-28.2, L.z0, -23.7, 99.7), 0, 2.2, { surface: 'wood' });
  onWall('dark', [PC - 3.1, LI.z0], [PC + 3.1, LI.z0], [0, 1], 2.55, 3.65, 0.015);
  pan('plaque', PC, 3.1, LI.z0 + 0.02, 6.1, 1.0, [0, 0, 1]);
  // benches against the side walls (south of the corridor openings)
  for (const [x0, x1] of [[LI.x0, LI.x0 + 0.5], [LI.x1 - 0.5, LI.x1]]) {
    bx('wood', x0 + 0.02, 0.42, 105.4, x1 - 0.02, 0.47, 107.4);
    for (const z of [105.5, 107.25]) bx('steel', x0 + 0.06, 0, z, x1 - 0.06, 0.42, z + 0.05);
    K.collide(rect(x0, 105.4, x1, 107.4), 0, 0.47, { surface: 'wood' });
  }
  // directory (east wall), cork board (west wall), EXIT over the entrance
  onWall('wood', [LI.x1, 100.15], [LI.x1, 101.75], [-1, 0], 1.25, 2.55, 0.04);
  pan('directory', LI.x1 - 0.045, 1.9, 100.95, 1.5, 1.2, [-1, 0, 0]);
  onWall('wood', [LI.x0, 100.15], [LI.x0, 101.75], [1, 0], 1.25, 2.55, 0.03);
  pan('cork', LI.x0 + 0.035, 1.9, 100.95, 1.5, 1.2, [1, 0, 0]);
  cell('atlas', LI.x0 + 0.04, 2.05, 100.55, 0.22, 0.28, [1, 0, 0], ATLAS.flyer(2)); cell('atlas', LI.x0 + 0.04, 1.7, 101.3, 0.22, 0.28, [1, 0, 0], ATLAS.flyer(7));
  // dedication plaque beside the display case
  onWall('dark', [-22.88, LI.z0], [-22.32, LI.z0], [0, 1], 1.5, 1.8, 0.012); cell('atlas', -22.6, 1.65, LI.z0 + 0.014, 0.52, 0.26, [0, 0, 1], ATLAS.plaque(1));
  exitSign(PC, 3.75, LI.z1, [0, -1]);

  // =============================== corridors ===============================
  const CZ0 = SCI.CZ0, CZ1 = SCI.CZ1, CC = SCI.CC;
  const corridor = (x0, x1) => {
    floorBox(x0, CZ0, x1, CZ1);
    K.interior({ x0, z0: CZ0, x1, z1: CZ1 }, -0.2, CC + 0.2);
    K.wallWithOpenings([x0, CZ0], [x1, CZ0], { y1: CC, thick: 0.2 });
    K.wallWithOpenings([x1, CZ1], [x0, CZ1], { y1: CC, thick: 0.2 });
    fl('vinyl', x0, CZ0, x1, CZ1, 0);
    K.ceilingGrid({ x0: x0 + 0.08, z0: CZ0 + 0.1, x1: x1 - 0.08, z1: CZ1 - 0.1 }, CC, { tile: 0.6, every: 2.4, lights: false, mat: 'ceiling', gridMat: 'grid', lightMat: 'light' });
    for (const [z, n] of [[CZ0 + 0.1, [0, 1]], [CZ1 - 0.1, [0, -1]]]) {
      fl('terrB', x0, Math.min(z, z + n[1] * 0.3), x1, Math.max(z, z + n[1] * 0.3), 0.002); // dark border course
      onWall('dark', [x0 + 0.1, z], [x1 - 0.1, z], n, 0, 0.15, 0.02); onWall('trim', [x0 + 0.1, z], [x1 - 0.1, z], n, 0.95, 1.0, 0.03);
      ao([x0 + 0.1, z], [x1 - 0.1, z], n, 0.15, 1, 0.3, 0.012, 0); ao([x0 + 0.1, z], [x1 - 0.1, z], n, 0, 1, 0, 0.02, 0.3);
      ao([x0 + 0.1, z], [x1 - 0.1, z], n, CC, -1, 0.3, 0.008);
    }
  };
  corridor(SCI.WC.x0, SCI.WC.x1); corridor(SCI.EC.x0, SCI.EC.x1);
  K.wallWithOpenings([SCI.EC.x1, CZ0], [SCI.EC.x1, CZ1], { y1: CC, thick: 0.2 });
  const zN = CZ0 + 0.1, zS = CZ1 - 0.1, xE = SCI.EC.x1 - 0.1;
  const DOORS = [[-36.0, zN, [0, 1]], [-34.0, zS, [0, -1]], [-19.0, zN, [0, 1]], [-14.6, zN, [0, 1]], [-16.5, zS, [0, -1]]];
  DOORS.forEach(([x, z, n], i) => { // closed classroom doors, a room-number plaque on the latch side of each
    door(x, z, n);
    const t = [-n[1], n[0]], s = -(0.95 / 2 + 0.07 + 0.2);
    cell('atlas', x + t[0] * s, 1.55, z + n[1] * 0.006, 0.2, 0.2, [n[0], 0, n[1]], ATLAS.room(i));
  });
  door(xE, 103.05, [-1, 0], 0.9); door(xE, 103.95, [-1, 0], 0.9);
  cell('atlas', xE - 0.006, 1.55, 102.35, 0.2, 0.2, [-1, 0, 0], ATLAS.room(5));
  exitSign(xE, 2.62, 103.5, [-1, 0]);
  // cork boards with flyers pinned proud
  onWall('wood', [-38.6, zS], [-37.0, zS], [0, -1], 1.2, 2.3, 0.03); pan('cork', -37.8, 1.75, zS - 0.035, 1.5, 1.0, [0, 0, -1]);
  onWall('wood', [-17.6, zN], [-16.0, zN], [0, 1], 1.2, 2.3, 0.03); pan('cork', -16.8, 1.75, zN + 0.035, 1.5, 1.0, [0, 0, 1]);
  [[-38.25, 1.92, 0], [-37.75, 1.62, 1], [-37.3, 1.95, 3]].forEach(([x, y, i]) => cell('atlas', x, y, zS - 0.04, 0.22, 0.28, [0, 0, -1], ATLAS.flyer(i)));
  [[-17.25, 1.66, 4], [-16.75, 1.95, 5], [-16.3, 1.6, 6]].forEach(([x, y, i]) => cell('atlas', x, y, zN + 0.04, 0.22, 0.28, [0, 0, 1], ATLAS.flyer(i)));
  // bottle filler over a drinking fountain: back plate, filler housing with a dark recess + spout, projecting basin, apron
  { const X0 = -32.3, X1 = -31.7, XC = -32.0;
    bx('steel', X0 - 0.02, 0.5, zN, X1 + 0.02, 2.0, zN + 0.015);
    bx('steel', XC - 0.21, 1.2, zN + 0.015, XC + 0.21, 1.95, zN + 0.17); bx('trim', XC - 0.2, 1.95, zN + 0.015, XC + 0.2, 1.97, zN + 0.16);
    bx('dark', XC - 0.12, 1.33, zN + 0.1, XC + 0.12, 1.62, zN + 0.172); bx('steel', XC - 0.025, 1.56, zN + 0.1, XC + 0.025, 1.6, zN + 0.155);
    bx('dark', XC - 0.09, 1.78, zN + 0.171, XC + 0.09, 1.84, zN + 0.173); // display
    bx('steel', X0, 0.8, zN + 0.015, X1, 0.95, zN + 0.42); bx('dark', XC - 0.18, 0.948, zN + 0.12, XC + 0.18, 0.953, zN + 0.34); // basin + bowl
    bx('steel', XC - 0.22, 0.55, zN + 0.015, XC + 0.22, 0.8, zN + 0.3); bx('dark', XC - 0.04, 0.84, zN + 0.42, XC + 0.04, 0.9, zN + 0.425); }
  // recycling bin: blue-grey body, steel lid with a slot, dark kick
  { const x0 = -33.25, x1 = -32.75, z0 = zN + 0.03, z1 = zN + 0.43;
    bx('dark', x0 + 0.02, 0, z0 + 0.02, x1 - 0.02, 0.05, z1 - 0.02); bx('panel', x0, 0.05, z0, x1, 0.74, z1);
    bx('steel', x0 - 0.01, 0.74, z0 - 0.01, x1 + 0.01, 0.79, z1 + 0.01); bx('dark', x0 + 0.1, 0.79, z0 + 0.15, x1 - 0.1, 0.792, z1 - 0.15); }
  for (const x of [-35.4, -17.0]) { K.light(x, 2.7, 103.5, { intensity: 8, distance: 10, color: 0xfff1e0 }); K.lightPool(x, 103.5, 2.0, { intensity: 0.12, sx: 1.6 }); }
}
