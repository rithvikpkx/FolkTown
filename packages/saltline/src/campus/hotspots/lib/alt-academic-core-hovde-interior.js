// Hovde Hall of Administration: lazy interior (academic-core alt team, interiors phase, 6 Dec 2026).
// Frame: hovde.js local (x along the facade, -z = the front toward the fountain; facing +z, +x is the viewer's left), local
// y 0 = the porch level (world PORCH 2.75 above the module base). Behind the centre bronze door of the portico:
//   Entrance lobby (x -6.92..6.92, z -9.5..-1.15, ceiling 3.6): terrazzo with a dark border, an inlay band and a bronze-ringed
//     seal at the centre; walnut wainscot on a dark marble base, a stepped plaster cornice and a coffered ceiling with a bronze
//     drum chandelier; the two side doors of the portico closed (bronze leaves, daylight in their panels and transoms), the
//     centre pair open; presidents' portraits in gilt frames with picture lights, the Registrar and Bursar doors, benches,
//     the US and Indiana flags either side of the stair-hall opening, a directory and a bronze dedication plaque.
//   Stair hall (z -0.85..9.87, ceiling 7.6 with a leaded laylight): a marble imperial stair (a 3.4 m central flight to a
//     landing, two return flights to a U-shaped gallery on marble piers), bronze balustrades with walnut handrails, a red
//     runner, a bronze lantern in the well, John Purdue's portrait on the landing, the Office of the President, the Board of
//     Trustees and the Provost on the gallery.
// No interior photographs were found (reference/alt/hovde 23, 24 are the porch doors): the rooms are inferred for a 1937
// collegiate Georgian administration building. Canvas textures are generated in code (no source found).
// Colliders, lights, nav come from a dry pass of the same plan (hovde.js). Deterministic. Sliced: hovdePlan is a generator
// that yields between rooms (runPlan), and the materials are lazy (interior.warm paints the canvases ahead of the build).
import { std } from './common.js';
import { T, cv, ctex, hasDOM } from './g3-southwest-kit.js';

/** plan constants (local; y from the porch level) */
export const HVI = {
  X: 6.92, XW: 7.08,
  LZ0: -9.5, LZ1: -1.15, ZC: -5.325, LC: 3.6, // lobby
  HZ0: -0.85, HZ1: 9.87, HC: 7.6, GY: 3.8, LT: 1.9, S0: 3.63, S1: 7.47, // stair hall: gallery, landing, flight ends
  DOOR_HW: 0.74, DOOR_TOP: 2.4,
};

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

/** run a plan generator: all at once (budget 0), or in slices of `budget` ms, one per animation frame (returns a promise) */
export function runPlan(g, budget = 0) {
  if (!budget) { for (let r = g.next(); !r.done; r = g.next()); return null; }
  return (async () => {
    let t0 = performance.now();
    for (let r = g.next(); !r.done; r = g.next()) if (performance.now() - t0 > budget) { await new Promise((ok) => requestAnimationFrame(ok)); t0 = performance.now(); }
  })();
}

// ---- canvas textures (generated: nothing to photograph) ----
function aoTexture() { // contact shadow ramp: dark at v = 0, clear at v = 1
  const c = cv(4, 64), g = c.getContext('2d'), gr = g.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, 'rgba(20,16,12,0.42)'); gr.addColorStop(0.35, 'rgba(20,16,12,0.16)'); gr.addColorStop(1, 'rgba(20,16,12,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const t = ctex(c); t.wrapS = t.wrapT = 1001; // ClampToEdgeWrapping
  return t;
}
function exitTexture() {
  const c = cv(128, 54), g = c.getContext('2d');
  g.fillStyle = '#120808'; g.fillRect(0, 0, 128, 54);
  g.strokeStyle = '#7a1010'; g.lineWidth = 3; g.strokeRect(3, 3, 122, 48);
  g.fillStyle = '#ff2a1e'; g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('EXIT', 64, 29);
  return ctex(c);
}
function sealTexture() { // terrazzo floor seal: brass rings, lettering round a griffin shield, on dark terrazzo
  const c = cv(512, 512), g = c.getContext('2d'), r = rng(19), C = 256;
  g.fillStyle = '#3e342b'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const v = r(); g.fillStyle = v < 0.5 ? 'rgba(200,190,170,0.35)' : v < 0.85 ? 'rgba(20,16,12,0.35)' : 'rgba(176,138,72,0.5)'; g.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 3); }
  const ring = (rad, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(C, C, rad, 0, Math.PI * 2); g.stroke(); };
  ring(246, 10, '#b08a48'); ring(178, 6, '#b08a48');
  // lettering round the band (top: the name; bottom: the year), letters standing on the circle
  g.fillStyle = '#d9b874'; g.font = 'bold 40px "Times New Roman", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const arc = (txt, a0, span, rad, flip) => {
    for (let i = 0; i < txt.length; i++) {
      const a = a0 + (span * (i + 0.5)) / txt.length;
      g.save(); g.translate(C + Math.cos(a) * rad, C + Math.sin(a) * rad); g.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2)); g.fillText(txt[i], 0, 0); g.restore();
    }
  };
  arc('PURDUE UNIVERSITY', Math.PI * 1.08, Math.PI * 0.84, 212, false);
  arc('1869', Math.PI * 0.68, -Math.PI * 0.36, 212, true);
  g.fillStyle = '#b08a48'; for (const a of [Math.PI * 1.0, Math.PI * 0.0]) { g.beginPath(); g.arc(C + Math.cos(a) * 212, C + Math.sin(a) * 212, 7, 0, 7); g.fill(); }
  // shield in three fields with a griffin over it
  g.save(); g.translate(C, C + 34);
  g.beginPath(); g.moveTo(-74, -70); g.lineTo(74, -70); g.lineTo(74, 6); g.quadraticCurveTo(70, 66, 0, 96); g.quadraticCurveTo(-70, 66, -74, 6); g.closePath();
  g.fillStyle = '#c9a868'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#1c1712'; g.stroke();
  g.clip();
  g.fillStyle = '#1c1712'; g.fillRect(-4, -70, 8, 170); g.fillRect(-74, -8, 148, 8);
  g.fillStyle = '#1c1712'; // three small charges: a book, a lamp, a sheaf
  g.fillRect(-56, -54, 36, 26); g.fillStyle = '#c9a868'; g.fillRect(-39, -54, 2, 26);
  g.fillStyle = '#1c1712'; g.beginPath(); g.ellipse(38, -36, 18, 9, 0, 0, 7); g.fill(); g.fillRect(52, -40, 12, 4);
  for (let k = -2; k <= 2; k++) g.fillRect(-3 + k * 7, 14, 4, 46); g.fillRect(-20, 34, 40, 5);
  g.restore();
  g.save(); g.translate(C, C - 78); g.fillStyle = '#c9a868'; g.strokeStyle = '#1c1712'; g.lineWidth = 4;
  g.beginPath(); // griffin: eagle head and wing over a lion's back
  g.moveTo(-58, 30); g.quadraticCurveTo(-40, -6, -6, -10); g.lineTo(6, -36); g.quadraticCurveTo(22, -52, 34, -34); g.lineTo(52, -30); g.lineTo(34, -22);
  g.quadraticCurveTo(30, 4, 52, 30); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-6, -10); g.quadraticCurveTo(-34, -48, -64, -40); g.quadraticCurveTo(-46, -24, -30, -4); g.stroke();
  g.fillStyle = '#1c1712'; g.beginPath(); g.arc(28, -36, 3.5, 0, 7); g.fill();
  g.restore();
  return ctex(c);
}
function laylightTexture() { // leaded laylight: one 1.5 x 1.25 m bay of warm cathedral glass in lead cames, a diamond in each pane
  const c = cv(256, 256), g = c.getContext('2d'), r = rng(29);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 64, y = j * 64, v = r();
    g.fillStyle = v < 0.5 ? '#fbf3e0' : v < 0.85 ? '#f6ead0' : '#efe2c2'; g.fillRect(x, y, 64, 64);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,250,236' : '214,196,160'},0.25)`; g.beginPath(); g.arc(x + r() * 64, y + r() * 64, 2 + r() * 6, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(70,60,44,0.65)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x + 32, y + 8); g.lineTo(x + 56, y + 32); g.lineTo(x + 32, y + 56); g.lineTo(x + 8, y + 32); g.closePath(); g.stroke();
  }
  g.fillStyle = '#3a3226'; for (let k = 0; k <= 4; k++) { g.fillRect(k * 64 - 2, 0, 4, 256); g.fillRect(0, k * 64 - 2, 256, 4); }
  g.fillStyle = '#2a241c'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 251, 256, 5); g.fillRect(0, 0, 5, 256); g.fillRect(251, 0, 5, 256); // bay bars
  return ctex(c);
}

// one 512 x 512 atlas for the printed and painted things (one draw): portraits, flags, the directory, plaque, door signs
export const HV_ATLAS = {
  portrait: (i) => [(i % 5) * 102, Math.floor(i / 5) * 128, 102, 128], // 9 portraits (0-7 presidents, 8 John Purdue)
  flag: (k) => [k * 128, 256, 128, 80], // US, Indiana, Purdue
  directory: [0, 336, 256, 136],
  plaque: [256, 336, 256, 136],
  sign: (i) => [(i % 2) * 256, 472 + Math.floor(i / 2) * 20, 256, 20], // REGISTRAR, BURSAR, OFFICE OF THE PRESIDENT, BOARD OF TRUSTEES
  provost: [384, 312, 128, 22],
};
const PRES = [
  ['EMERSON E. WHITE', '1876–1883', { hair: '#a29c92', beard: 'full', bc: '#b4ada2', skin: '#d6ae90' }],
  ['JAMES H. SMART', '1883–1900', { hair: '#3a2a1e', beard: 'full', bc: '#3e2c1e', skin: '#d8b08e' }],
  ['WINTHROP E. STONE', '1900–1921', { hair: '#4a3a2a', beard: 'moustache', bc: '#4a3828', skin: '#dcb492' }],
  ['EDWARD C. ELLIOTT', '1922–1945', { hair: '#a8a298', glasses: true, skin: '#d8b090', thin: true }],
  ['FREDERICK L. HOVDE', '1946–1971', { hair: '#2e2620', skin: '#dcb290' }],
  ['ARTHUR G. HANSEN', '1971–1982', { hair: '#9c968e', glasses: true, skin: '#dab292' }],
  ['STEVEN C. BEERING', '1983–2000', { hair: '#ece8e0', glasses: true, skin: '#dcb496' }],
  ['MITCHELL E. DANIELS, JR.', '2013–2022', { hair: '#6e665c', bald: true, skin: '#deb898' }],
  ['JOHN PURDUE', '1802–1876', { hair: '#e8e4dc', side: true, skin: '#d8b090', old: true }],
];
function atlasTexture() {
  const c = cv(512, 512), g = c.getContext('2d');
  g.fillStyle = '#5a4630'; g.fillRect(0, 0, 512, 512);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const ell = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  // ---- oil portraits: a dark ground, a lit bust, a gilt name band ----
  PRES.forEach(([name, yrs, P], i) => {
    const [x, y] = HV_ATLAS.portrait(i), cx = x + 51;
    const gr = g.createRadialGradient(cx - 10, y + 40, 6, cx, y + 60, 78); gr.addColorStop(0, i % 2 ? '#6a5236' : '#5e5a40'); gr.addColorStop(1, '#1a130c');
    g.fillStyle = gr; g.fillRect(x, y, 102, 128);
    // shoulders and dark suit
    g.fillStyle = P.old ? '#0e0c0a' : '#17130f';
    g.beginPath(); g.moveTo(x + 6, y + 112); g.quadraticCurveTo(x + 12, y + 76, cx, y + 72); g.quadraticCurveTo(x + 90, y + 76, x + 96, y + 112); g.closePath(); g.fill();
    g.fillStyle = 'rgba(120,100,80,0.25)'; g.beginPath(); g.moveTo(x + 14, y + 104); g.quadraticCurveTo(x + 20, y + 82, cx - 8, y + 76); g.lineTo(cx - 4, y + 80); g.quadraticCurveTo(x + 24, y + 86, x + 20, y + 104); g.fill();
    // collar and tie (a stock for the old men)
    g.fillStyle = '#ece6d8'; g.beginPath(); g.moveTo(cx - 10, y + 70); g.lineTo(cx, y + 92); g.lineTo(cx + 10, y + 70); g.closePath(); g.fill();
    g.fillStyle = P.old || P.beard ? '#151210' : ['#5a1e1e', '#1e2e4a', '#3a2e1e', '#2a3a2a', '#4a1e2a'][i % 5];
    g.beginPath(); g.moveTo(cx - 3, y + 74); g.lineTo(cx + 3, y + 74); g.lineTo(cx + 4, y + 92); g.lineTo(cx, y + 96); g.lineTo(cx - 4, y + 92); g.closePath(); g.fill();
    // neck and head
    g.fillStyle = '#b48a6a'; g.fillRect(cx - 7, y + 58, 14, 14);
    ell(cx, y + 46, P.thin ? 13 : 15, 19, P.skin);
    ell(cx - 4, y + 42, 7, 9, 'rgba(255,236,214,0.35)'); // key light from the left
    ell(cx + 9, y + 50, 5, 10, 'rgba(90,60,40,0.25)');
    // hair
    g.fillStyle = P.hair;
    if (P.bald) { g.beginPath(); g.ellipse(cx - 13, y + 42, 4, 9, 0, 0, 7); g.ellipse(cx + 13, y + 42, 4, 9, 0, 0, 7); g.fill(); }
    else { g.beginPath(); g.ellipse(cx, y + 33, 16, 10, 0, Math.PI, 0); g.fill(); g.fillRect(cx - 16, y + 32, 4, 12); g.fillRect(cx + 12, y + 32, 4, 12); }
    if (P.side) { g.fillRect(cx - 16, y + 38, 5, 20); g.fillRect(cx + 11, y + 38, 5, 20); g.beginPath(); g.ellipse(cx, y + 64, 12, 6, 0, 0, Math.PI); g.fill(); }
    // eyes, brows, mouth
    g.fillStyle = '#2a1e16'; g.fillRect(cx - 8, y + 43, 4, 2); g.fillRect(cx + 4, y + 43, 4, 2);
    g.fillStyle = 'rgba(60,40,28,0.7)'; g.fillRect(cx - 9, y + 39, 6, 1.5); g.fillRect(cx + 3, y + 39, 6, 1.5);
    g.fillStyle = 'rgba(120,70,60,0.7)'; g.fillRect(cx - 4, y + 56, 8, 1.5);
    g.fillStyle = 'rgba(120,80,60,0.35)'; g.fillRect(cx - 1, y + 45, 2, 7); // nose
    if (P.beard === 'full') { g.fillStyle = P.bc; g.beginPath(); g.moveTo(cx - 15, y + 46); g.quadraticCurveTo(cx - 14, y + 72, cx, y + 76); g.quadraticCurveTo(cx + 14, y + 72, cx + 15, y + 46); g.quadraticCurveTo(cx, y + 60, cx - 15, y + 46); g.fill(); }
    if (P.beard) { g.fillStyle = P.bc; g.beginPath(); g.ellipse(cx, y + 54, 8, 2.6, 0, 0, 7); g.fill(); }
    if (P.glasses) { g.strokeStyle = 'rgba(30,24,18,0.9)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(cx - 6, y + 44, 4.5, 3.5, 0, 0, 7); g.moveTo(cx + 10.5, y + 44); g.ellipse(cx + 6, y + 44, 4.5, 3.5, 0, 0, 7); g.moveTo(cx - 1.5, y + 44); g.lineTo(cx + 1.5, y + 44); g.stroke(); }
    // craquelure varnish
    g.fillStyle = 'rgba(200,170,100,0.06)'; g.fillRect(x, y, 102, 128);
    // gilt name band
    const gb = g.createLinearGradient(0, y + 106, 0, y + 126); gb.addColorStop(0, '#d8b870'); gb.addColorStop(0.5, '#a88440'); gb.addColorStop(1, '#7a5e2a');
    g.fillStyle = gb; g.fillRect(x + 5, y + 106, 92, 19);
    g.fillStyle = '#2a1e0e'; g.font = `bold ${name.length > 18 ? 7 : 8}px "Times New Roman", Georgia, serif`; g.fillText(name, cx, y + 112);
    g.font = '7px "Times New Roman", Georgia, serif'; g.fillText(yrs, cx, y + 120.5);
  });
  // ---- flags (hoist at the left of each cell) ----
  { const [x, y] = HV_ATLAS.flag(0); // United States
    for (let k = 0; k < 13; k++) { g.fillStyle = k % 2 ? '#f4f0e8' : '#b2222c'; g.fillRect(x, y + (k * 80) / 13, 128, 80 / 13 + 0.5); }
    g.fillStyle = '#2a2f5e'; g.fillRect(x, y, 52, (80 * 7) / 13);
    g.fillStyle = '#f4f0e8'; for (let j = 0; j < 9; j++) for (let k = 0; k < (j % 2 ? 5 : 6); k++) g.fillRect(x + 3 + k * 8.4 + (j % 2 ? 4.2 : 0), y + 2.5 + j * 4.5, 1.6, 1.6); }
  { const [x, y] = HV_ATLAS.flag(1); // Indiana: gold torch in a ring of stars on blue
    g.fillStyle = '#1f3a8a'; g.fillRect(x, y, 128, 80);
    g.fillStyle = '#e0b84a'; g.fillRect(x + 62, y + 36, 4, 26); g.beginPath(); g.moveTo(x + 58, y + 36); g.lineTo(x + 70, y + 36); g.lineTo(x + 66, y + 42); g.lineTo(x + 62, y + 42); g.fill();
    g.beginPath(); g.moveTo(x + 64, y + 20); g.quadraticCurveTo(x + 72, y + 30, x + 64, y + 35); g.quadraticCurveTo(x + 56, y + 30, x + 64, y + 20); g.fill();
    for (let k = 0; k < 13; k++) { const a = Math.PI * (0.95 + (1.1 * k) / 12); g.fillRect(x + 64 + Math.cos(a) * 26 - 1, y + 42 + Math.sin(a) * 22 - 1, 2.4, 2.4); }
    g.font = 'bold 9px Arial, Helvetica, sans-serif'; g.fillText('INDIANA', x + 64, y + 10); }
  { const [x, y] = HV_ATLAS.flag(2); // Purdue: old gold on black
    g.fillStyle = '#121212'; g.fillRect(x, y, 128, 80);
    g.fillStyle = '#cfb991'; g.fillRect(x, y + 4, 128, 2); g.fillRect(x, y + 74, 128, 2);
    g.font = 'bold 40px Georgia, serif'; g.fillText('P', x + 64, y + 34);
    g.font = 'bold 13px Georgia, serif'; g.fillText('PURDUE', x + 64, y + 62); }
  // ---- directory: white letters on black felt in a walnut frame ----
  { const [x, y, w, h] = HV_ATLAS.directory;
    g.fillStyle = '#4a3220'; g.fillRect(x, y, w, h); g.fillStyle = '#18171a'; g.fillRect(x + 6, y + 6, w - 12, h - 12);
    g.fillStyle = 'rgba(255,255,255,0.05)'; for (let k = y + 8; k < y + h - 8; k += 5) g.fillRect(x + 6, k, w - 12, 1);
    g.fillStyle = '#f0ece2'; g.font = 'bold 12px Arial, Helvetica, sans-serif'; g.fillText('HOVDE HALL OF ADMINISTRATION', x + w / 2, y + 18);
    g.font = '10px Arial, Helvetica, sans-serif'; g.textAlign = 'left';
    [['FIRST FLOOR', ''], ['  REGISTRAR', 'WEST'], ['  BURSAR', 'EAST'], ['SECOND FLOOR', ''], ['  OFFICE OF THE PRESIDENT', 'NORTH'], ['  BOARD OF TRUSTEES', 'WEST'], ['  PROVOST', 'EAST'], ['THIRD FLOOR   TREASURER', '']].forEach(([a, b], k) => {
      g.fillText(a, x + 16, y + 36 + k * 12); if (b) { g.textAlign = 'right'; g.fillText(b, x + w - 16, y + 36 + k * 12); g.textAlign = 'left'; }
    });
    g.textAlign = 'center'; }
  // ---- cast-bronze dedication plaque ----
  { const [x, y, w, h] = HV_ATLAS.plaque, gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#8d6c3c'); gr.addColorStop(0.5, '#6e522c'); gr.addColorStop(1, '#4f3a1f'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.strokeStyle = '#c9a868'; g.lineWidth = 3; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
    const L = (t, yy, px) => { g.font = `600 ${px}px "Times New Roman", Georgia, serif`; g.fillStyle = '#3a2a14'; g.fillText(t, x + w / 2 + 1, yy + 1); g.fillStyle = '#ecd298'; g.fillText(t, x + w / 2, yy); };
    L('FREDERICK L. HOVDE HALL', y + 28, 17); L('OF ADMINISTRATION', y + 48, 14);
    g.fillStyle = '#c9a868'; g.fillRect(x + 70, y + 62, w - 140, 2);
    L('EXECUTIVE BUILDING  ·  ERECTED 1937', y + 80, 11); L('WALTER SCHOLER, ARCHITECT', y + 96, 10);
    L('NAMED FOR FREDERICK L. HOVDE', y + 112, 10); L('PRESIDENT OF THE UNIVERSITY 1946–1971', y + 124, 9); }
  // ---- door signs: gilt letters on walnut ----
  const sign = ([x, y, w, h], t) => {
    g.fillStyle = '#3e2818'; g.fillRect(x, y, w, h); g.fillStyle = '#b08a48'; g.fillRect(x + 1, y + 1, w - 2, 1); g.fillRect(x + 1, y + h - 2, w - 2, 1);
    g.font = `600 ${h - 7}px "Times New Roman", Georgia, serif`; g.fillStyle = '#e6c884'; g.fillText(t, x + w / 2, y + h / 2 + 1);
  };
  ['REGISTRAR', 'BURSAR', 'OFFICE OF THE PRESIDENT', 'BOARD OF TRUSTEES'].forEach((t, i) => sign(HV_ATLAS.sign(i), t));
  sign(HV_ATLAS.provost, 'PROVOST');
  return ctex(c);
}

const lazyMats = (defs) => { const o = {}, c = {}; for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) }); return o; };
const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
/** interior materials (lazy: each property builds its material and canvas on first read, so interior.warm can slice them) */
export function hovdeInteriorMats() {
  const m = (color, roughness = 0.85, o = {}) => { const s = std({ color, roughness, ...o }); s.userData.interior = true; s.userData.lampLit = true; return s; };
  const mapped = (s, t, rx, ry = rx) => { if (t) { s.map = t; t.repeat.set(rx, ry); } return s; };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const canvas = (fn, base, rough, ei = 0, rx = 1, ry = 1, o = {}) => {
    const t = hasDOM ? fn() : null;
    const s = m(t ? 0xffffff : base, rough, { ...o, ...(ei > 0 ? (t ? { emissive: 0xffffff, emissiveIntensity: ei, emissiveMap: t } : { emissive: base, emissiveIntensity: 0.5 }) : {}) });
    if (t) { s.map = t; t.repeat.set(rx, ry); }
    return s;
  };
  let marbleT = null, oakT = null;
  const mt = () => (marbleT ??= T('hifi/univ/marble.jpg')), ot = () => (oakT ??= T('hifi/univ/oak.jpg'));
  return lazyMats({
    terrazzo: () => mapped(m(0xe8e0d2, 0.62), T('hifi/elliott/terrazzo.jpg'), 0.25),
    terrB: () => m(0x5a4a3c, 0.35, POFF),
    seal: () => canvas(sealTexture, 0x5a4a3c, 0.35, 0, 1, 1, POFF),
    // warm Botticino cream (the probe's sky read it blue-grey) and a warm dark base marble instead of the green-grey one
    marble: () => mapped(m(0xffdcae, 0.3, { envMapIntensity: 0.15, emissive: 0xffd9a8, emissiveIntensity: 0.1 }), mt(), 1, 1 / 1.2),
    marbleD: () => mapped(m(0x5c4a3c, 0.3, { envMapIntensity: 0.2 }), mt(), 1, 1 / 1.2),
    walnut: () => mapped(m(0x7a5236, 0.5), ot(), 1 / 1.2),
    atlas: () => canvas(atlasTexture, 0x5a4630, 0.6, 0.16),
    // plaster: low env weight (the probe's lawn and sky tinted the coffers green-grey), a little warm self-light instead
    wall: () => m(0xe6dccb, 0.9, { emissive: 0xfff0dc, emissiveIntensity: 0.08, envMapIntensity: 0.35 }),
    ceil: () => m(0xf3eee3, 0.92, { emissive: 0xfff0dc, emissiveIntensity: 0.14, envMapIntensity: 0.25 }),
    ceilL: () => m(0xf2ebde, 0.92, { emissive: 0xfff0dc, emissiveIntensity: 0.17, envMapIntensity: 0.06 }), // lobby coffers: almost no lawn-green probe
    trim: () => m(0xe4dccd, 0.65, { emissive: 0xfff0dc, emissiveIntensity: 0.06, envMapIntensity: 0.35 }),
    glassI: () => m(0x1c2226, 0.12, { metalness: 0.5, emissive: 0x8a9298, emissiveIntensity: 0.12 }),
    bronze: () => m(0x5a4128, 0.4, { metalness: 0.6 }),
    gilt: () => m(0xb08a48, 0.35, { metalness: 0.7 }),
    day: () => emi(0xdfe6ea, 0.72),
    laylight: () => canvas(laylightTexture, 0xf4ecd8, 0.6, 1.2, 1 / 1.5, 1 / 1.25),
    shade: () => emi(0xffe2b4, 1.4),
    runner: () => m(0x7a1e20, 0.95, POFF),
    aoS: () => (() => { const s = m(0xffffff, 1, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); const t = hasDOM ? aoTexture() : null; if (t) s.map = t; else s.opacity = 0.2; return s; })(),
    exit: () => canvas(exitTexture, 0x3a0806, 0.6, 1.4),
  });
}

/**
 * The whole interior on kit K (createInterior with hovde.js origin and yaw, baseY = PORCH). dry: colliders, lights, nav only
 * (the eager pass in hovde.js); otherwise geometry only (the lazy build). A generator: it yields between rooms (runPlan).
 */
export function* hovdePlan(K, dry = false) {
  const { X, XW, LZ0, LZ1, ZC, LC, HZ0, HZ1, HC, GY, LT, S0, S1 } = HVI;
  const SURF = 'stone';
  const B = (k) => K.buf(k);
  const qn = (k, a, b, c, d, n, uvs) => {
    if (dry) return;
    const Bf = B(k);
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs);
    else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
  };
  const tn = (k, a, b, c, n, ua = [a[0], a[2]], ub = [b[0], b[2]], uc = [c[0], c[2]]) => {
    if (dry) return;
    const Bf = B(k);
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.tri(a, b, c, ua, ub, uc); else Bf.tri(a, c, b, ua, uc, ub);
  };
  const bx = (k, x0, y0, z0, x1, y1, z1) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); };
  const fl = (k, x0, z0, x1, z1, y = 0) => qn(k, [x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [0, 1, 0], [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]);
  const ce = (k, x0, z0, x1, z1, y) => qn(k, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const pan = (k, cx, cy, cz, w, h, n) => {
    const r = [n[2], 0, -n[0]], hw = w / 2, hh = h / 2, P = (a, b) => [cx + r[0] * a, cy + b, cz + r[2] * a];
    qn(k, P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  };
  const cell = (k, cx, cy, cz, w, h, n, [x, y, cw, chh]) => {
    const r = [n[2], 0, -n[0]], hw = w / 2, hh = h / 2, P = (a, b) => [cx + r[0] * a, cy + b, cz + r[2] * a];
    const u0 = x / 512, u1 = (x + cw) / 512, v1 = 1 - y / 512, v0 = 1 - (y + chh) / 512;
    qn(k, P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  };
  // contact darkening (aoS ramp, dark at the junction), as in the Stanley Coulter plan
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
  // floor disc with the seal's uvs (seen upright from the entrance: image left = +x, image up = +z)
  const disc = (k, cx, cz, r, y, seg = 48) => {
    if (dry) return;
    const uv = (p) => [0.5 - (p[0] - cx) / (2 * r), 0.5 + (p[2] - cz) / (2 * r)];
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, c = [cx, y, cz];
      const p0 = [cx + Math.sin(a0) * r, y, cz + Math.cos(a0) * r], p1 = [cx + Math.sin(a1) * r, y, cz + Math.cos(a1) * r];
      tn(k, c, p0, p1, [0, 1, 0], uv(c), uv(p0), uv(p1));
    }
  };
  const ring = (k, cx, cz, r0, r1, y, seg = 48) => {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, P = (a, r) => [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r];
      qn(k, P(a0, r0), P(a1, r0), P(a1, r1), P(a0, r1), [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  };
  const exitSign = (cx, cy, cz, n) => {
    const t = [-n[1], n[0]];
    onWall('bronze', [cx - t[0] * 0.33, cz - t[1] * 0.33], [cx + t[0] * 0.33, cz + t[1] * 0.33], n, cy - 0.15, cy + 0.15, 0.04);
    pan('exit', cx + n[0] * 0.045, cy, cz + n[1] * 0.045, 0.6, 0.25, [n[0], 0, n[1]]);
  };
  // walnut wainscot on a dark marble base with stiles and a cap rail, floor contact shadow
  const wains = (a, b, n, y, cuts = []) => {
    for (const [p0, p1] of runs(a, b, cuts)) {
      onWall('marbleD', p0, p1, n, y, y + 0.14, 0.03);
      onWall('walnut', p0, p1, n, y + 0.14, y + 1.0, 0.02);
      onWall('walnut', p0, p1, n, y + 1.0, y + 1.1, 0.05);
      onWall('walnut', p0, p1, n, y + 0.93, y + 1.0, 0.032);
      const ax = Math.abs(p0[0] - p1[0]) > Math.abs(p0[1] - p1[1]) ? 0 : 1, L = Math.abs(p1[ax] - p0[ax]), cnt = Math.max(1, Math.round(L / 0.9)), lo = Math.min(p0[ax], p1[ax]);
      for (let k = 0; k <= cnt; k++) {
        const s = Math.min(Math.max(lo + (k * L) / cnt, lo + 0.03), lo + L - 0.03), q0 = [...p0], q1 = [...p1];
        q0[ax] = s - 0.03; q1[ax] = s + 0.03;
        onWall('walnut', q0, q1, n, y + 0.14, y + 0.93, 0.032);
      }
      ao(p0, p1, n, y, 1, 0.3, 0.035, 0.3);
    }
  };
  // stepped plaster cornice at ceiling height y, contact shadows under it and on the ceiling
  const cornice = (a, b, n, y) => {
    onWall('trim', a, b, n, y - 0.13, y, 0.15); onWall('trim', a, b, n, y - 0.24, y - 0.13, 0.1); onWall('trim', a, b, n, y - 0.33, y - 0.24, 0.06);
    ao(a, b, n, y - 0.33, -1, 0.4); ao(a, b, n, y, -1, 0, 0.15, 0.4);
  };
  // panelled walnut door (single or pair) with casing, plinths, a cornice hood and a gilt sign plate above
  const door2 = (cx, cz, n, y0, w, h, sign) => {
    const t = [-n[1], n[0]], at = (s) => [cx + t[0] * s, cz + t[1] * s], hw = w / 2, cw = 0.14;
    onWall('walnut', at(-hw - cw), at(-hw), n, y0, y0 + h + cw, 0.045); onWall('walnut', at(hw), at(hw + cw), n, y0, y0 + h + cw, 0.045);
    onWall('walnut', at(-hw - cw), at(hw + cw), n, y0 + h, y0 + h + cw, 0.045);
    onWall('marbleD', at(-hw - cw - 0.01), at(-hw + 0.005), n, y0, y0 + 0.22, 0.055); onWall('marbleD', at(hw - 0.005), at(hw + cw + 0.01), n, y0, y0 + 0.22, 0.055);
    onWall('walnut', at(-hw - cw - 0.05), at(hw + cw + 0.05), n, y0 + h + cw, y0 + h + cw + 0.1, 0.07);
    onWall('walnut', at(-hw - cw - 0.12), at(hw + cw + 0.12), n, y0 + h + cw + 0.1, y0 + h + cw + 0.16, 0.13);
    const nl = w > 1.2 ? 2 : 1, lw = w / nl;
    for (let i = 0; i < nl; i++) {
      const s0 = -hw + i * lw;
      onWall('walnut', at(s0 + 0.004), at(s0 + lw - 0.004), n, y0, y0 + h, 0.03);
      for (const [v0, v1] of [[0.18, 0.92], [1.08, h - 0.18]]) onWall('walnut', at(s0 + 0.12), at(s0 + lw - 0.12), n, y0 + v0, y0 + v1, 0.016, 0.03);
      const ks = nl === 2 ? (i === 0 ? s0 + lw - 0.08 : s0 + 0.08) : s0 + lw - 0.1;
      onWall('gilt', at(ks - 0.03), at(ks + 0.03), n, y0 + 1.0, y0 + 1.06, 0.06, 0.03);
      onWall('gilt', at(ks - 0.02), at(ks + 0.02), n, y0 + 0.9, y0 + 1.16, 0.01, 0.03);
    }
    if (sign) {
      const sw = sign[2] === 256 ? 1.1 : 0.6, sh = (sw * sign[3]) / sign[2], sy = y0 + h + 0.38;
      onWall('walnut', at(-sw / 2 - 0.03), at(sw / 2 + 0.03), n, sy - sh / 2 - 0.03, sy + sh / 2 + 0.03, 0.02);
      cell('atlas', cx + n[0] * 0.022, sy, cz + n[1] * 0.022, sw, sh, [n[0], 0, n[1]], sign);
    }
  };
  // portrait in a gilt frame with a bronze slip and a picture light
  const portrait = (cx, cy, cz, n, w, h, i) => {
    const t = [-n[1], n[0]], at = (s) => [cx + t[0] * s, cz + t[1] * s], hw = w / 2, hh = h / 2, fw = Math.min(0.11, w * 0.13), sl = 0.02;
    onWall('walnut', at(-hw), at(hw), n, cy - hh, cy + hh, 0.03);
    onWall('gilt', at(-hw), at(hw), n, cy + hh - fw, cy + hh, 0.065); onWall('gilt', at(-hw), at(hw), n, cy - hh, cy - hh + fw, 0.065);
    onWall('gilt', at(-hw), at(-hw + fw), n, cy - hh + fw, cy + hh - fw, 0.065); onWall('gilt', at(hw - fw), at(hw), n, cy - hh + fw, cy + hh - fw, 0.065);
    const ih = hh - fw, iw = hw - fw;
    onWall('bronze', at(-iw), at(iw), n, cy + ih - sl, cy + ih, 0.045); onWall('bronze', at(-iw), at(iw), n, cy - ih, cy - ih + sl, 0.045);
    onWall('bronze', at(-iw), at(-iw + sl), n, cy - ih + sl, cy + ih - sl, 0.045); onWall('bronze', at(iw - sl), at(iw), n, cy - ih + sl, cy + ih - sl, 0.045);
    cell('atlas', cx + n[0] * 0.032, cy, cz + n[1] * 0.032, 2 * (iw - sl) + 0.004, 2 * (ih - sl) + 0.004, [n[0], 0, n[1]], HV_ATLAS.portrait(i));
    onWall('bronze', at(-0.035), at(0.035), n, cy + hh + 0.04, cy + hh + 0.16, 0.02);
    onWall('bronze', at(-0.02), at(0.02), n, cy + hh + 0.12, cy + hh + 0.15, 0.15, 0.02);
    onWall('bronze', at(-w * 0.34), at(w * 0.34), n, cy + hh + 0.1, cy + hh + 0.16, 0.07, 0.15);
    onWall('shade', at(-w * 0.32), at(w * 0.32), n, cy + hh + 0.088, cy + hh + 0.1, 0.05, 0.16);
  };
  // walnut bench (seat, end frames, stretcher), collider to the seat
  const bench = (x0, z0, x1, z1) => {
    bx('walnut', x0, 0.42, z0, x1, 0.47, z1);
    if (Math.abs(x1 - x0) > Math.abs(z1 - z0)) {
      for (const x of [x0 + 0.05, x1 - 0.11]) bx('walnut', x, 0, z0 + 0.04, x + 0.06, 0.42, z1 - 0.04);
      bx('walnut', x0 + 0.08, 0.3, (z0 + z1) / 2 - 0.025, x1 - 0.08, 0.36, (z0 + z1) / 2 + 0.025);
    } else {
      for (const z of [z0 + 0.05, z1 - 0.11]) bx('walnut', x0 + 0.04, 0, z, x1 - 0.04, 0.42, z + 0.06);
      bx('walnut', (x0 + x1) / 2 - 0.025, 0.3, z0 + 0.08, (x0 + x1) / 2 + 0.025, 0.36, z1 - 0.08);
    }
    K.collide(rect(x0, z0, x1, z1), 0, 0.47, { surface: 'wood' });
  };
  // flag on a bronze pole in a weighted base: pleated cloth draped from the pole toward dx (u = 0 at the hoist), facing -z
  const flag = (px, pz, k, dx, y0) => {
    prism('bronze', px, pz, 0.17, 12, y0, y0 + 0.05); prism('bronze', px, pz, 0.08, 8, y0 + 0.05, y0 + 0.16, { bot: false });
    prism('bronze', px, pz, 0.022, 6, y0 + 0.16, y0 + 2.55, { top: false, bot: false });
    prism('gilt', px, pz, 0.045, 8, y0 + 2.55, y0 + 2.6); prism('gilt', px, pz, 0.028, 6, y0 + 2.6, y0 + 2.74, { bot: false });
    if (!dry) {
      const [cx0, cy0, cw, chh] = HV_ATLAS.flag(k), u0 = cx0 / 512, u1 = (cx0 + cw) / 512, v1 = 1 - cy0 / 512, v0 = 1 - (cy0 + chh) / 512;
      const N = 6, Wd = 0.85, H = 1.35, top = (a) => y0 + 2.45 - 0.15 * a, zp = (j) => pz + (j % 2 ? 0.055 : -0.055) * (j === 0 ? 0.3 : 1);
      for (let j = 0; j < N; j++) {
        const a = j / N, b = (j + 1) / N, xa = px + dx * (0.03 + a * Wd), xb = px + dx * (0.03 + b * Wd);
        const ua = u0 + (u1 - u0) * a, ub = u0 + (u1 - u0) * b;
        qn('atlas', [xa, top(a) - H, zp(j)], [xb, top(b) - H + 0.02 * b, zp(j + 1)], [xb, top(b), zp(j + 1)], [xa, top(a), zp(j)], [0, 0, -1], [[ua, v0], [ub, v0], [ub, v1], [ua, v1]]);
      }
      bx('gilt', px - 0.012, y0 + 2.42, pz - 0.012, px + dx * 0.04, y0 + 2.47, pz + 0.012);
    }
    const xa = Math.min(px, px + dx * 0.9) - 0.2, xb = Math.max(px, px + dx * 0.9) + 0.2;
    K.collide(rect(xa, pz - 0.2, xb, pz + 0.2), y0, y0 + 2.7, { surface: 'metal' });
  };
  // bronze balustrade from a to b ([x, z]): balusters every 0.14 standing on base(p) (the slope line yA..yB for flights),
  // a bronze bottom rail and a walnut handrail h above the line
  const balus = (a, b, yA, yB, o = {}) => {
    if (dry) return;
    const h = o.h ?? 1.0, base = o.base ?? ((p, t) => yA + (yB - yA) * t), lift = o.lift ?? 0.08;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), cnt = Math.max(1, Math.round(L / 0.14));
    for (let i = 0; i <= cnt; i++) {
      const t = i / cnt, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], y = base(p, t), yr = yA + (yB - yA) * t + h;
      K.beam(B('bronze'), [p[0], y, p[1]], [p[0], yr - 0.03, p[1]], 0.022);
      if (i % 4 === 2) K.beam(B('gilt'), [p[0], y + (yr - y) * 0.45, p[1]], [p[0], y + (yr - y) * 0.5, p[1]], 0.04); // collars
    }
    K.beam(B('bronze'), [a[0], yA + lift, a[1]], [b[0], yB + lift, b[1]], 0.035);
    K.beam(B('bronze'), [a[0], yA + h - 0.06, a[1]], [b[0], yB + h - 0.06, b[1]], 0.03);
    K.beam(B('walnut'), [a[0], yA + h, a[1]], [b[0], yB + h, b[1]], 0.075);
  };
  const newel = (x, z, y0, hgt = 1.15, lamp = false) => {
    bx('marbleD', x - 0.13, y0, z - 0.13, x + 0.13, y0 + 0.18, z + 0.13);
    bx('bronze', x - 0.09, y0 + 0.18, z - 0.09, x + 0.09, y0 + hgt - 0.06, z + 0.09);
    bx('gilt', x - 0.11, y0 + hgt - 0.06, z - 0.11, x + 0.11, y0 + hgt, z + 0.11);
    if (lamp) { prism('bronze', x, z, 0.02, 6, y0 + hgt, y0 + hgt + 0.32, { top: false, bot: false }); prism('shade', x, z, 0.13, 10, y0 + hgt + 0.32, y0 + hgt + 0.6); prism('bronze', x, z, 0.05, 8, y0 + hgt + 0.6, y0 + hgt + 0.66); }
    K.collide(rect(x - 0.14, z - 0.14, x + 0.14, z + 0.14), y0, y0 + hgt + (lamp ? 0.66 : 0), { surface: 'metal' });
  };
  // window trim on a face: walnut casing, marble stool, a walnut apron under it
  const winTrim = (cx, cz, n, w, y0, y1, apron = 0) => {
    const t = [-n[1], n[0]], at = (s) => [cx + t[0] * s, cz + t[1] * s], hw = w / 2;
    onWall('walnut', at(-hw - 0.11), at(-hw), n, y0 - 0.02, y1 + 0.11, 0.035); onWall('walnut', at(hw), at(hw + 0.11), n, y0 - 0.02, y1 + 0.11, 0.035);
    onWall('walnut', at(-hw - 0.11), at(hw + 0.11), n, y1, y1 + 0.11, 0.035);
    onWall('marble', at(-hw - 0.15), at(hw + 0.15), n, y0 - 0.06, y0, 0.12);
    if (apron > 0) { onWall('marbleD', at(-hw - 0.11), at(hw + 0.11), n, y0 - apron, y0 - apron + 0.14, 0.03); onWall('walnut', at(-hw - 0.11), at(hw + 0.11), n, y0 - apron + 0.14, y0 - 0.06, 0.025); }
  };

  // =============================== shell ===============================
  // front (porch) wall: the centre door open, the side doors closed (drawn on the face), two windows behind the porch's
  K.wallWithOpenings([-XW, -9.6], [XW, -9.6], { y1: LC, thick: 0.2, revealMat: 'marble', frameMat: 'bronze',
    doors: [{ u: XW, width: 2 * HVI.DOOR_HW, y1: HVI.DOOR_TOP }],
    windows: [{ u: XW - 5.12, width: 1.3, y0: 0.55, y1: 3.35, glass: 'day' }, { u: XW + 5.12, width: 1.3, y0: 0.55, y1: 3.35, glass: 'day' }] });
  K.wallWithOpenings([-XW, -1.0], [XW, -1.0], { y1: HC, thick: 0.3, revealMat: 'marble', doors: [{ u: XW, width: 6.0, y1: 3.3 }] });
  K.wallWithOpenings([-7.0, -9.7], [-7.0, 10.03], { y1: HC, thick: 0.16 });
  K.wallWithOpenings([7.0, 10.03], [7.0, -9.7], { y1: HC, thick: 0.16 });
  K.wallWithOpenings([XW, 9.95], [-XW, 9.95], { y1: HC, thick: 0.16, revealMat: 'marble', frameMat: 'bronze',
    windows: [{ u: XW - 6, width: 1.35, y0: 4.25, y1: 6.75, glass: 'day' }, { u: XW + 6, width: 1.35, y0: 4.25, y1: 6.75, glass: 'day' }] });
  fl('terrazzo', -X, LZ0, X, HZ1, 0);
  yield;

  // =============================== lobby ===============================
  { // floor: dark border, inlay band, the seal in a bronze ring, the walk-off mat
    const bw = 0.3;
    for (const [x0, z0, x1, z1] of [[-X, LZ0, X, LZ0 + bw], [-X, LZ1 - bw, X, LZ1], [-X, LZ0 + bw, -X + bw, LZ1 - bw], [X - bw, LZ0 + bw, X, LZ1 - bw]]) fl('terrB', x0, z0, x1, z1, 0.002);
    const i0 = 1.2, w = 0.1, a = { x0: -X + i0, z0: LZ0 + i0, x1: X - i0, z1: LZ1 - i0 };
    for (const [x0, z0, x1, z1] of [[a.x0, a.z0, a.x1, a.z0 + w], [a.x0, a.z1 - w, a.x1, a.z1], [a.x0, a.z0 + w, a.x0 + w, a.z1 - w], [a.x1 - w, a.z0 + w, a.x1, a.z1 - w]]) fl('terrB', x0, z0, x1, z1, 0.002);
    disc('seal', 0, ZC, 1.25, 0.003);
    ring('terrB', 0, ZC, 1.45, 1.55, 0.002); ring('gilt', 0, ZC, 1.25, 1.29, 0.0035);
    const m0 = -0.65, m1 = 0.65, z0 = LZ0, z1 = -8.4, e = 0.04;
    fl('runner', m0 + e, z0, m1 - e, z1 - e, 0.006);
    for (const [x0, za, x1, zb] of [[m0, z1 - e, m1, z1], [m0, z0, m0 + e, z1 - e], [m1 - e, z0, m1, z1 - e]]) fl('bronze', x0, za, x1, zb, 0.008);
  }
  // wainscot + cornice on the four faces
  const LF = [
    { a: [-X, LZ0], b: [X, LZ0], n: [0, 1], cuts: [[-0.95, 0.95], [-3.47, -1.65], [1.65, 3.47], [-5.89, -4.35], [4.35, 5.89]] },
    { a: [-X, LZ0], b: [-X, LZ1], n: [1, 0], cuts: [[-6.3, -4.3]] },
    { a: [X, LZ0], b: [X, LZ1], n: [-1, 0], cuts: [[-6.3, -4.3]] },
    { a: [-X, LZ1], b: [X, LZ1], n: [0, -1], cuts: [[-3.47, 3.47]] },
  ];
  for (const f of LF) { wains(f.a, f.b, f.n, 0, f.cuts); cornice(f.a, f.b, f.n, LC); }
  // ceiling: plaster with crossing beams (nine coffers)
  ce('ceilL', -X, LZ0, X, LZ1, LC);
  for (const x of [-2.31, 2.31]) { bx('trim', x - 0.15, LC - 0.28, LZ0, x + 0.15, LC, LZ1); ao([x - 0.15, LZ0], [x - 0.15, LZ1], [-1, 0], LC, -1, 0, 0.004, 0.25); ao([x + 0.15, LZ0], [x + 0.15, LZ1], [1, 0], LC, -1, 0, 0.004, 0.25); }
  for (const z of [-6.72, -3.93]) { bx('trim', -X, LC - 0.28, z - 0.15, X, LC, z + 0.15); bx('trim', -X, LC - 0.33, z - 0.17, X, LC - 0.28, z + 0.17); }
  for (const x of [-2.31, 2.31]) bx('trim', x - 0.17, LC - 0.33, LZ0, x + 0.17, LC - 0.28, LZ1);
  // marble pilasters either side of the stair-hall opening (both faces)
  for (const s of [-1, 1]) for (const [zf, n, top] of [[LZ1, [0, -1], LC - 0.33], [HZ0, [0, 1], 3.5]]) {
    const p0 = [s * 3.0, zf], p1 = [s * 3.45, zf];
    // base: plinth, a torus step and a fillet; shaft; capital: necking, echinus and an abacus
    onWall('marbleD', [s * 2.96, zf], [s * 3.49, zf], n, 0, 0.22, 0.17);
    onWall('marble', [s * 2.98, zf], [s * 3.47, zf], n, 0.22, 0.3, 0.15);
    onWall('marble', [s * 2.99, zf], [s * 3.46, zf], n, 0.3, 0.34, 0.135);
    onWall('marble', p0, p1, n, 0.34, top - 0.3, 0.12);
    onWall('trim', [s * 2.99, zf], [s * 3.46, zf], n, top - 0.3, top - 0.26, 0.135);
    onWall('trim', [s * 2.98, zf], [s * 3.47, zf], n, top - 0.26, top - 0.08, 0.16);
    onWall('trim', [s * 2.94, zf], [s * 3.51, zf], n, top - 0.08, top, 0.2);
  }
  // the same base and capital wrapped round the reveal face of each pier (the opening's side, through the wall)
  for (const s of [-1, 1]) {
    const r0 = [s * 3.0, LZ1 - 0.17], r1 = [s * 3.0, HZ0 + 0.17], n = [-s, 0];
    onWall('marbleD', r0, r1, n, 0, 0.22, 0.04); onWall('marble', r0, r1, n, 0.22, 0.3, 0.02);
    onWall('trim', [s * 3.0, LZ1 - 0.2], [s * 3.0, HZ0 + 0.2], n, 3.04, 3.3, 0.04);
  }
  // marble casing round the entrance (inner face)
  for (const s of [-1, 1]) onWall('marble', [s * 0.74, LZ0], [s * 0.92, LZ0], [0, 1], 0, 2.58, 0.04);
  onWall('marble', [-0.92, LZ0], [0.92, LZ0], [0, 1], 2.4, 2.58, 0.04);
  // the open centre leaves (bronze, standing against the reveals; no collider) and the closed side doors on the face
  for (const s of [-1, 1]) {
    const x0 = Math.min(s * 0.74, s * 0.79), x1 = Math.max(s * 0.74, s * 0.79);
    bx('bronze', x0, 0.01, -9.48, x1, 2.38, -9.42); bx('bronze', x0, 0.01, -8.82, x1, 2.38, -8.76);
    bx('bronze', x0, 0.01, -9.42, x1, 0.32, -8.82); bx('bronze', x0, 2.26, -9.42, x1, 2.38, -8.82);
    for (const xf of [x0 - 0.002, x1 + 0.002]) qn('glassI', [xf, 0.32, -9.42], [xf, 0.32, -8.82], [xf, 2.26, -8.82], [xf, 2.26, -9.42], [xf < s * 0.765 ? -1 : 1, 0, 0]);
    const xb = s * 0.79, xc = s * 0.85; bx('gilt', Math.min(xb, xc), 1.0, -9.35, Math.max(xb, xc), 1.05, -8.9); // push bar
    const xd = s * 2.56, n = [0, 1], at = (u) => [xd + u, LZ0];
    onWall('bronze', at(-0.84), at(-0.74), n, 0, 3.16, 0.04); onWall('bronze', at(0.74), at(0.84), n, 0, 3.16, 0.04);
    onWall('bronze', at(-0.84), at(0.84), n, 2.4, 2.52, 0.04); onWall('bronze', at(-0.84), at(0.84), n, 3.1, 3.16, 0.04);
    onWall('bronze', at(-0.74), at(0.74), n, 0, 2.4, 0.02);
    onWall('bronze', at(-0.02), at(0.02), n, 0, 2.4, 0.035);
    for (const u of [-0.37, 0.37]) { onWall('day', at(u - 0.23), at(u + 0.23), n, 0.7, 2.2, 0.024); onWall('gilt', at(u - 0.3), at(u + 0.3), n, 1.0, 1.05, 0.03, 0.03); }
    onWall('day', at(-0.74), at(0.74), n, 2.52, 3.1, 0.018);
    for (let k = 1; k < 6; k++) onWall('bronze', at(-0.74 + (1.48 * k) / 6 - 0.012), at(-0.74 + (1.48 * k) / 6 + 0.012), n, 2.52, 3.1, 0.03);
    winTrim(s * 5.12, LZ0, [0, 1], 1.3, 0.55, 3.35, 0.5);
  }
  exitSign(0, 2.8, LZ0, [0, 1]);
  yield;
  // chandelier: canopy, chain, bronze rims round a glowing drum, a gilt finial; two smaller drums in the side coffers
  bx('bronze', -0.12, LC - 0.06, ZC - 0.12, 0.12, LC, ZC + 0.12);
  if (!dry) K.beam(B('bronze'), [0, LC - 0.06, ZC], [0, 2.9, ZC], 0.025);
  prism('bronze', 0, ZC, 0.48, 16, 2.84, 2.9); prism('shade', 0, ZC, 0.45, 16, 2.45, 2.84, { top: false });
  prism('bronze', 0, ZC, 0.48, 16, 2.42, 2.47, { top: false }); prism('gilt', 0, ZC, 0.05, 8, 2.3, 2.42);
  for (const s of [-1, 1]) {
    if (!dry) K.beam(B('bronze'), [s * 4.61, LC, ZC], [s * 4.61, 3.28, ZC], 0.02);
    prism('bronze', s * 4.61, ZC, 0.32, 12, 3.25, 3.29); prism('shade', s * 4.61, ZC, 0.3, 12, 2.98, 3.25, { top: false }); prism('bronze', s * 4.61, ZC, 0.32, 12, 2.95, 2.99, { top: false });
  }
  K.light(0, 2.3, ZC, { intensity: 18, distance: 13, color: 0xffe6c4 });
  for (const s of [-1, 1]) K.light(s * 4.61, 2.9, ZC, { intensity: 9, distance: 9, color: 0xffe6c4 });
  K.lightPool(0, ZC, 3.0, { intensity: 0.14 });
  // presidents in gilt frames along the side walls; the Registrar and Bursar doors between them; benches under them
  [-8.3, -7.0, -3.6, -2.3].forEach((z, j) => { portrait(-X, 1.85, z, [1, 0], 0.62, 0.78, j); portrait(X, 1.85, z, [-1, 0], 0.62, 0.78, 4 + j); });
  door2(-X, -5.3, [1, 0], 0, 1.6, 2.5, HV_ATLAS.sign(0));
  door2(X, -5.3, [-1, 0], 0, 1.6, 2.5, HV_ATLAS.sign(1));
  for (const s of [-1, 1]) for (const [z0, z1] of [[-8.65, -6.65], [-3.95, -1.95]]) bench(s > 0 ? X - 0.5 : -X, z0, s > 0 ? X : -X + 0.5, z1);
  // flags either side of the opening (the US on its own right, facing the entrance), the directory and the plaque
  flag(3.7, -1.75, 0, 1, 0); flag(-3.7, -1.75, 1, -1, 0);
  for (const [x, c] of [[-5.4, HV_ATLAS.directory], [5.4, HV_ATLAS.plaque]]) {
    onWall(x < 0 ? 'walnut' : 'bronze', [x - 0.66, LZ1], [x + 0.66, LZ1], [0, -1], 1.24, 1.96, 0.03);
    cell('atlas', x, 1.6, LZ1 - 0.032, 1.2, 0.64, [0, 0, -1], c);
  }
  yield;

  // =============================== stair hall ===============================
  // ceiling round the laylight well, the leaded laylight, beams, cornice
  const LL = { x0: -3, z0: 2, x1: 3, z1: 7 }, HW = HC + 0.25;
  ce('ceil', -X, HZ0, X, LL.z0, HC); ce('ceil', -X, LL.z1, X, HZ1, HC); ce('ceil', -X, LL.z0, LL.x0, LL.z1, HC); ce('ceil', LL.x1, LL.z0, X, LL.z1, HC);
  qn('ceil', [LL.x0, HC, LL.z0], [LL.x1, HC, LL.z0], [LL.x1, HW, LL.z0], [LL.x0, HW, LL.z0], [0, 0, 1]);
  qn('ceil', [LL.x0, HC, LL.z1], [LL.x1, HC, LL.z1], [LL.x1, HW, LL.z1], [LL.x0, HW, LL.z1], [0, 0, -1]);
  qn('ceil', [LL.x0, HC, LL.z0], [LL.x0, HC, LL.z1], [LL.x0, HW, LL.z1], [LL.x0, HW, LL.z0], [1, 0, 0]);
  qn('ceil', [LL.x1, HC, LL.z0], [LL.x1, HC, LL.z1], [LL.x1, HW, LL.z1], [LL.x1, HW, LL.z0], [-1, 0, 0]);
  ce('laylight', LL.x0, LL.z0, LL.x1, LL.z1, HW);
  for (let k = 1; k < 4; k++) bx('bronze', LL.x0 + k * 1.5 - 0.03, HW - 0.05, LL.z0, LL.x0 + k * 1.5 + 0.03, HW, LL.z1);
  for (let k = 1; k < 4; k++) bx('bronze', LL.x0, HW - 0.05, LL.z0 + k * 1.25 - 0.03, LL.x1, HW, LL.z0 + k * 1.25 + 0.03);
  for (const [x0, z0, x1, z1] of [[LL.x0 - 0.22, LL.z0 - 0.22, LL.x1 + 0.22, LL.z0], [LL.x0 - 0.22, LL.z1, LL.x1 + 0.22, LL.z1 + 0.22], [LL.x0 - 0.22, LL.z0, LL.x0, LL.z1], [LL.x1, LL.z0, LL.x1 + 0.22, LL.z1]]) bx('trim', x0, HC - 0.12, z0, x1, HC, z1);
  for (const z of [0.6, 8.25]) { bx('trim', -X, HC - 0.35, z - 0.15, X, HC, z + 0.15); bx('trim', -X, HC - 0.4, z - 0.17, X, HC - 0.35, z + 0.17); }
  const HF = [
    { a: [-X, HZ0], b: [X, HZ0], n: [0, 1] }, { a: [-X, HZ1], b: [X, HZ1], n: [0, -1] },
    { a: [-X, HZ0], b: [-X, HZ1], n: [1, 0] }, { a: [X, HZ0], b: [X, HZ1], n: [-1, 0] },
  ];
  for (const f of HF) cornice(f.a, f.b, f.n, HC);
  yield;
  // the imperial stair: central flight to the landing, two return flights to the gallery, marble spandrels under them
  const tread = 0.32, n1 = 12, sh = LT / n1;
  const ST = { tread, maxStep: 0.17, rails: false, mat: 'marble', riserMat: 'marble', stringerMat: 'marbleD', railMat: 'bronze', surface: SURF };
  K.stairs({ ...ST, x: 0, z: S0, dir: [0, 1], width: 3.4, y0: 0, rise: LT });
  K.collide(rect(-X, S1, X, HZ1), 0, LT, { surface: SURF, noNav: true });
  fl('terrazzo', -X, S1, X, HZ1, LT);
  for (const s of [-1, 1]) {
    const xa = s * 1.7, xb = s * 5.0, x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
    qn('marble', [x0, 0, S1], [x1, 0, S1], [x1, LT, S1], [x0, LT, S1], [0, 0, -1], [[x0, 0], [x1, 0], [x1, LT], [x0, LT]]);
    onWall('marbleD', [x0, S1], [x1, S1], [0, -1], 0, 0.15, 0.02);
    bx('marble', x0, LT - 0.06, S1 - 0.04, x1, LT, S1); // landing nosing
    ao([x0, S1], [x1, S1], [0, -1], 0, 1, 0.3, 0.025, 0.3);
    K.stairs({ ...ST, x: s * 5.95, z: S1, dir: [0, -1], width: 1.9, y0: LT, rise: LT });
    // spandrel under the return flight: marble inner and front faces on a dark base
    const xs = s * 5.0, xw = s * X, sx0 = Math.min(xs, xw), sx1 = Math.max(xs, xw);
    K.collide(rect(sx0, S0, sx1, S1), 0, LT, { surface: SURF });
    qn('marble', [xs, 0, S0], [xs, 0, S1], [xs, LT, S1], [xs, LT, S0], [-s, 0, 0], [[S0, 0], [S1, 0], [S1, LT], [S0, LT]]);
    qn('marble', [sx0, 0, S0], [sx1, 0, S0], [sx1, LT, S0], [sx0, LT, S0], [0, 0, -1], [[sx0, 0], [sx1, 0], [sx1, LT], [sx0, LT]]);
    onWall('marbleD', [xs, S0], [xs, S1], [-s, 0], 0, 0.15, 0.02); onWall('marbleD', [sx0, S0], [sx1, S0], [0, -1], 0, 0.15, 0.02);
    ao([xs, S0], [xs, S1], [-s, 0], 0, 1, 0.3, 0.025, 0.3);
    // the return flight's dark stringer face: a marble string course on the spandrel, a raking cream panel with a bronze bead
    bx('marble', Math.min(xs, xs - s * 0.035), LT - 0.06, S0, Math.max(xs, xs - s * 0.035), LT + 0.05, S1);
    if (!dry) {
      const k = LT / (S1 - S0), yb = LT + 0.14, yt = (z) => LT + (S1 - z) * k - 0.2, z1 = S1 - (0.14 + 0.2 + 0.2) / k, z0 = S0 + 0.15, xp = xs - s * 0.008;
      qn('marble', [xp, yb, z1], [xp, yb, z0], [xp, yt(z0), z0], [xp, yt(z1), z1], [-s, 0, 0], [[z1, yb], [z0, yb], [z0, yt(z0)], [z1, yt(z1)]]);
      const xr = xs - s * 0.014;
      K.beam(B('bronze'), [xr, yt(z1), z1], [xr, yt(z0), z0], 0.012); K.beam(B('bronze'), [xr, yb, z1], [xr, yb, z0], 0.012);
      K.beam(B('bronze'), [xr, yb, z0], [xr, yt(z0), z0], 0.012); K.beam(B('bronze'), [xr, yb, z1], [xr, yt(z1), z1], 0.012);
    }
    // raking marble skirting and a walnut wall rail along the return flight
    qn('marbleD', [s * 6.9, LT, S1], [s * 6.9, GY, S0], [s * 6.9, GY + 0.22, S0], [s * 6.9, LT + 0.22, S1], [-s, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (!dry) {
      K.beam(B('walnut'), [s * 6.84, LT + 0.95, S1 + 0.3], [s * 6.84, GY + 0.95, S0], 0.06);
      for (const t of [0.12, 0.5, 0.88]) { const z = S1 + 0.3 + (S0 - S1 - 0.3) * t, y = LT + 0.95 + LT * t; K.beam(B('bronze'), [s * 6.92, y - 0.06, z], [s * 6.84, y - 0.03, z], 0.025); }
    }
  }
  // runner: up the central flight, across the landing, up the return flights
  if (!dry) {
    for (let i = 0; i < n1; i++) {
      const u0 = i * tread, top = (i + 1) * sh;
      fl('runner', -0.8, S0 + u0 - 0.03, 0.8, S0 + u0 + tread, top + 0.004);
      qn('runner', [-0.8, top - sh, S0 + u0 - 0.004], [0.8, top - sh, S0 + u0 - 0.004], [0.8, top, S0 + u0 - 0.004], [-0.8, top, S0 + u0 - 0.004], [0, 0, -1]);
      for (const s of [-1, 1]) {
        const xr0 = s * 5.95 - 0.55, xr1 = s * 5.95 + 0.55, t2 = LT + top;
        fl('runner', xr0, S1 - u0 - tread, xr1, S1 - u0 + 0.03, t2 + 0.004);
        qn('runner', [xr0, t2 - sh, S1 - u0 + 0.004], [xr1, t2 - sh, S1 - u0 + 0.004], [xr1, t2, S1 - u0 + 0.004], [xr0, t2, S1 - u0 + 0.004], [0, 0, 1]);
      }
    }
    fl('runner', -0.8, S1, 0.8, 8.2, LT + 0.004); fl('runner', -6.5, 8.2, 6.5, 9.0, LT + 0.004);
    for (const s of [-1, 1]) fl('runner', s * 5.95 - 0.55, S1, s * 5.95 + 0.55, 8.2, LT + 0.004);
  }
  yield;
  // gallery: a U of marble-edged terrazzo slabs on four marble piers, plaster soffits, fascia beams on the open edges
  const SL = { thick: 0.3, mat: 'terrazzo', soffit: 'ceil', edge: 'marble', surface: SURF };
  K.slab({ x0: -X, z0: HZ0, x1: X, z1: 1.2 }, GY, SL);
  for (const s of [-1, 1]) K.slab({ x0: s > 0 ? 4.9 : -X, z0: 1.2, x1: s > 0 ? X : -4.9, z1: S0 }, GY, SL);
  bx('trim', -4.9, GY - 0.45, 1.0, 4.9, GY - 0.3, 1.2);
  for (const s of [-1, 1]) {
    bx('trim', Math.min(s * 4.9, s * 5.1), GY - 0.45, 1.2, Math.max(s * 4.9, s * 5.1), GY - 0.3, 3.13);
    for (const z of [0.95, 3.38]) {
      K.column(s * 5.15, z, { size: 0.5, y0: 0, y1: GY - 0.3, mat: 'marble', square: true, surface: SURF });
      bx('marbleD', s * 5.15 - 0.31, 0, z - 0.31, s * 5.15 + 0.31, 0.22, z + 0.31);
      bx('marble', s * 5.15 - 0.285, 0.22, z - 0.285, s * 5.15 + 0.285, 0.3, z + 0.285); // torus step
      bx('trim', s * 5.15 - 0.265, GY - 0.6, z - 0.265, s * 5.15 + 0.265, GY - 0.56, z + 0.265); // necking
      bx('trim', s * 5.15 - 0.31, GY - 0.52, z - 0.31, s * 5.15 + 0.31, GY - 0.45, z + 0.31);
      bx('trim', s * 5.15 - 0.28, GY - 0.45, z - 0.28, s * 5.15 + 0.28, GY - 0.3, z + 0.28);
    }
  }
  // balustrades: gallery front and sides, the landing edge, both sides of every flight; newels with lamps at the foot
  const stepTop = (i) => (Math.min(n1 - 1, Math.max(0, i)) + 1) * sh;
  balus([-4.9, 1.14], [4.9, 1.14], GY, GY);
  K.collide(rect(-4.9, 1.1, 4.9, 1.2), GY, GY + 1.05, { surface: 'metal', noNav: true });
  for (const s of [-1, 1]) {
    balus([s * 4.96, 1.14], [s * 4.96, S0], GY, GY);
    K.collide(rect(Math.min(s * 4.9, s * 5.0), 1.1, Math.max(s * 4.9, s * 5.0), S0), GY, GY + 1.05, { surface: 'metal', noNav: true });
    // landing edge
    balus([s * 1.64, 7.51], [s * 5.06, 7.51], LT, LT);
    K.collide(rect(Math.min(s * 1.6, s * 5.06), S1, Math.max(s * 1.6, s * 5.06), 7.55), 0, LT + 1.05, { surface: 'metal', noNav: true });
    // central flight side (slope line from the floor at S0 to the landing at S1)
    balus([s * 1.64, S0 + 0.1], [s * 1.64, S1], sh * (0.1 / tread), LT, { h: 1.05, lift: 0.22, base: (p) => stepTop(Math.floor((p[1] - S0) / tread)) });
    for (let j = 0; j < 4; j++) {
      const za = S0 + j * 3 * tread, zb = za + 3 * tread;
      K.collide(rect(Math.min(s * 1.6, s * 1.7), za, Math.max(s * 1.6, s * 1.7), zb), 0, stepTop(j * 3 + 2) + 1.0, { surface: 'metal', noNav: true });
    }
    // return flight inner side (from the landing at S1 up to the gallery at S0)
    balus([s * 5.06, S1 - 0.1], [s * 5.06, S0], LT + sh * (0.1 / tread), GY, { h: 1.05, lift: 0.22, base: (p) => LT + stepTop(Math.floor((S1 - p[1]) / tread)) });
    for (let j = 0; j < 4; j++) {
      const zb = S1 - j * 3 * tread, za = zb - 3 * tread;
      K.collide(rect(Math.min(s * 5.0, s * 5.1), za, Math.max(s * 5.0, s * 5.1), zb), 0, LT + stepTop(j * 3 + 2) + 1.0, { surface: 'metal', noNav: true });
    }
    newel(s * 1.64, S0 + 0.02, 0, 1.15, true);
    newel(s * 1.64, S1 + 0.04, LT); newel(s * 5.06, S1 + 0.04, LT); newel(s * 4.98, S0 - 0.02, GY); newel(s * 4.96, 1.14, GY);
  }
  yield;
  // walls: wainscot at the floor, the landing and the gallery; doors; John Purdue on the landing
  wains([-X, HZ0], [X, HZ0], [0, 1], 0, [[-3.47, 3.47]]);
  wains([-X, HZ0], [X, HZ0], [0, 1], GY, [[-1.0, 1.0]]);
  wains([-X, HZ1], [X, HZ1], [0, -1], LT, [[-6.85, -5.15], [5.15, 6.85]].filter(() => false));
  for (const s of [-1, 1]) {
    const xf = s * X, n = [-s, 0];
    wains([xf, HZ0], [xf, S0], n, 0, [[1.55, 3.25]]);
    wains([xf, S1], [xf, HZ1], n, LT);
    wains([xf, HZ0], [xf, S0], n, GY, [[-0.65, 1.05]]);
    door2(xf, 2.4, n, 0, 1.0, 2.3, null);
    door2(xf, 0.2, n, GY, 1.4, 2.4, s < 0 ? HV_ATLAS.sign(3) : HV_ATLAS.provost);
    winTrim(s * 6, HZ1, [0, -1], 1.35, 4.25, 6.75);
    ao([xf, S0], [xf, S1], n, HC, -1, 0.45, 0.012);
  }
  door2(0, HZ0, [0, 1], GY, 1.6, 2.5, HV_ATLAS.sign(2));
  portrait(0, 3.75, HZ1, [0, -1], 1.12, 1.4, 8);
  for (const s of [-1, 1]) { // sconces either side of the portrait
    const x = s * 1.0;
    onWall('bronze', [x - 0.06, HZ1], [x + 0.06, HZ1], [0, -1], 3.75, 4.0, 0.02);
    onWall('bronze', [x - 0.015, HZ1], [x + 0.015, HZ1], [0, -1], 3.84, 3.87, 0.16, 0.02);
    prism('shade', x, HZ1 - 0.18, 0.07, 8, 3.86, 4.06); prism('bronze', x, HZ1 - 0.18, 0.08, 8, 3.83, 3.86, { top: false });
  }
  flag(3.0, 9.4, 2, -1, LT);
  // benches against the mid wall and in the bays beside the central flight
  for (const s of [-1, 1]) { bench(s > 0 ? 4.0 : -6.0, HZ0, s > 0 ? 6.0 : -4.0, HZ0 + 0.45); bench(s > 0 ? 2.5 : -4.2, 7.0, s > 0 ? 4.2 : -2.5, S1 - 0.02); }
  // floor inlay: a dark band round the hall floor in front of the stair
  for (const [x0, z0, x1, z1] of [[-X, HZ0, X, HZ0 + 0.3], [-X, HZ0 + 0.3, -X + 0.3, S0], [X - 0.3, HZ0 + 0.3, X, S0], [-4.6, S0 - 0.5, 4.6, S0 - 0.4], [-4.6, -0.2, 4.6, -0.1], [-4.6, -0.1, -4.5, S0 - 0.5], [4.5, -0.1, 4.6, S0 - 0.5]]) fl('terrB', x0, z0, x1, z1, 0.002);
  // soffit lights under the gallery, the lantern in the well
  for (const [x, z] of [[-4, 0.18], [-1.3, 0.18], [1.3, 0.18], [4, 0.18], [-5.9, 2.4], [5.9, 2.4]]) { prism('bronze', x, z, 0.26, 12, GY - 0.33, GY - 0.3, { top: false }); prism('shade', x, z, 0.22, 12, GY - 0.37, GY - 0.33, { top: false }); }
  { const lz = 5.3;
    if (!dry) K.beam(B('bronze'), [0, 5.66, lz], [0, HW, lz], 0.025);
    prism('bronze', 0, lz, 0.37, 8, 5.6, 5.66); prism('gilt', 0, lz, 0.12, 8, 5.66, 5.74, { bot: false });
    prism('shade', 0, lz, 0.3, 8, 4.95, 5.6, { top: false }); prism('bronze', 0, lz, 0.34, 8, 4.9, 4.95);
    prism('gilt', 0, lz, 0.06, 8, 4.78, 4.9, { top: false });
    if (!dry) for (let i = 0; i < 8; i++) { const a = ((i) / 8) * Math.PI * 2 + Math.PI / 8; K.beam(B('bronze'), [Math.sin(a) * 0.315, 4.95, lz + Math.cos(a) * 0.315], [Math.sin(a) * 0.315, 5.6, lz + Math.cos(a) * 0.315], 0.03); } }
  // contact darkening under the gallery soffit and along the walls at each level
  for (const f of HF) ao(f.a, f.b, f.n, HC - 0.33, -1, 0.45, 0.012);
  ao([-X, HZ0], [X, HZ0], [0, 1], GY - 0.3, -1, 0.35, 0.012);
  ao([-4.9, 1.2], [4.9, 1.2], [0, 1], GY - 0.45, -1, 0, 0.004, 0);
  K.light(0, 3.1, 0.2, { intensity: 10, distance: 10, color: 0xffe6c4 });
  K.light(0, 4.8, 5.3, { intensity: 16, distance: 14, color: 0xffe2b8 });
  K.light(0, 4.2, 8.6, { intensity: 9, distance: 9, color: 0xffe6c4 });
  K.light(0, 7.0, 4.5, { intensity: 10, distance: 13, color: 0xf2f0ea });
  K.lightPool(0, 1.6, 2.2, { intensity: 0.12 });
  K.lightPool(0, 0.2, 2.0, { intensity: 0.08, sx: 1.8 });
  K.lightPool(0, 8.6, 1.6, { intensity: 0.1, y: LT + 0.012, sx: 2.2 });
}
