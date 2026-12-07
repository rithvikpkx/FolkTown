// Holleman-Niswonger Simulator Center interior, Purdue University Airport (alt/context, interiors phase).
//   NORTH WING (brick office block): an OPERATIONS room (2 x 2 monitor wall on fabric, dispatch desk with monitors, three
//   chairs), the LOBBY (vinyl tile, walk-off mat, the glazed entrance with its door pair swung in, the black and gold
//   "HOLLEMAN-NISWONGER SIMULATOR CENTER" wall graphic, benches, a schedule screen, extinguisher, exit signs) and a
//   BRIEFING room (table and eight chairs, slide screen, whiteboard), acoustic tile ceilings with troffers. The opening
//   in the shared wall leads into the SIMULATOR BAY (the metal shed): white liner walls, a ribbed deck on white rafters,
//   a spiral duct, LED strips. North end: the GA / RTD lab (two rows of five grey consoles with G1000-style PFD / MFD
//   screens, white shrouds lettered RTD, runway visuals, red office chairs), two wall TVs and the closed glazed doors.
//   Middle: two Redbird XWIND sims (white body, black and gold swoosh, three screens on a stand, black racing seat,
//   arc frame, control box) behind steel crowd barriers; three Frasca cubicles. South: the enclosed Boeing 737-800 FTD
//   (panel and overhead photos, a curved cumulus visual, pedestal, two seats, instructor station) and, behind yellow
//   rails in a navy, blue-lit bay, the FlightSafety Hawker 900XP full-motion sim (white pod on a hexapod, access stair).
//   References: reference/alt/airport-simcenter/ (8 photos, sources.txt; needs-clearance, docs/assets.md). The cockpit
//   screens are public/campus/hotspots/airport/simcenter-inst.jpg and simcenter-vis.jpg (composited from those sources,
//   needs-clearance); everything else is canvas or vertex colour.
//
// Lazy (hifi/hotspots.js "Lazy interiors") and SLICED: plan() is a generator with a yield between rooms. It runs whole on
// a dry kit at load (colliders, lights, interiorBoxes, navOpen) and in ~3 ms slices on a meshOnly kit on the first
// approach; interior.warm paints the canvases, starts the two photo loads and makes the materials ahead of it, and
// build() returns one memoised promise. Deterministic (seeded rng).
// Frame: the kit's local frame, origin Pn (the SIML shed's north-west corner, airport-hangars.js), yaw so local +z runs
// down the shed's west wall (north -> south), local +x across the shed (west -> east); the wing is local x < 0. y is
// above the interior floor F (world), which simInterior() sets from the terrain under both footprints.
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshStandardMaterial, SRGBColorSpace, TextureLoader } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { clearArchGlassMaterial } from './glass.js';
import { BASE, rng } from './common.js';
import { composer, flushCanvas, monoSet, premesh, trackBufs } from './niswonger-interior.js';
import { H6_PACK, atlasPaint as h6AtlasPaint, baffPaint, cmuPaint, epoxyPaint as h6EpoxyPaint } from './h6-propulsion-interior.js';

const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
function lazyMats(defs) {
  const o = {}, c = {};
  for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k].call(o)) });
  return o;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map((v) => v ** 2.2);

// ---------------------------------------------------------------- geometry (local metres, y above the floor F)
// shed inner faces, ridge line (x) and the deck's rise; footprint (module) x 0..19.62, z 0..38.735
const SX0 = 0.15, SX1 = 19.47, SZ0 = 0.15, SZ1 = 38.585, RX = 9.81, RISE = 1.4, SL = 19.62, SLZ = 38.735;
// wing inner faces and ceiling; footprint x -6.241..0, z 0..17.636
const WX0 = -6.03, WX1 = -0.2, WZ0 = 0.21, WZ1 = 17.43, WC = 3.0, WLX = -6.241, WLZ = 17.636;
// the opening wing -> shed (module hole z 8.0..10.4 up to F + 2.6; jambs inset 2 cm over the module's brick reveal)
const OZ0 = 8.02, OZ1 = 10.38, OH = 2.58;
// partitions (north face z, thickness) and their door; entrance (wing face 0, z = 17.636 - u) and its door bay
const P1Z = 4.98, P2Z = 12.48, PT = 0.12, PDX0 = -2.1, PDX1 = -1.1;
const EZ0 = 7.59, EZ1 = 9.99, DZ0 = 8.19, DZ1 = 9.39;
// module window openings (z on the west face, x on the north / south faces)
const WWIN = [[15.04, 16.34], [12.94, 14.24], [10.84, 12.14], [5.44, 6.74], [3.34, 4.64], [1.24, 2.54]];
const NWIN = [[-5.09, -3.59], [-2.64, -1.14]], SWIN = [[-5.1, -3.6], [-2.65, -1.15]];
// the shed's fake west windows (module wins(), opaque outside) behind closed blinds; z ranges
const BLINDS = [[33.13, 35.73], [28.93, 31.53], [24.73, 27.33], [20.53, 23.13], [16.33, 18.93]];
const LABX = [2.3, 6.0, 9.7, 13.4, 17.1], LABZ = [2.6, 6.2]; // GA / RTD consoles (centre x, console row z)
const RBX = [2.8, 6.6]; // Redbird centres (front z 12.5, rear z 16.4)
const FZ = [11.4, 14.3, 17.2, 20.1]; // Frasca cubicle partitions (z), x 13.6..SX1
const B7 = { x0: 1.6, x1: 8.4, z0: 26.4, z1: 33.6, h: 3.2, t: 0.1, dx0: 4.4, dx1: 5.6 }; // 737 FTD enclosure
const HX = 15, HZ = 31, HRX = 11, HRZ = 24.2; // Hawker pod centre; its rails (x = HRX, z = HRZ)

export const SIMCENTER_INT = { SX0, SX1, SZ0, SZ1, WX0, WX1, WZ0, WZ1, WC, OZ0, OZ1, OH, P1Z, P2Z, EZ0, EZ1, DZ0, DZ1, B7, HX, HZ, HRX, HRZ };

// ---------------------------------------------------------------- canvas textures (warm / mesh pass only)
// A / MON are source pixels on the 2048 x 1024 sign canvas; perf (V-INT-023): each is copied, scaled, into one 1024 x
// 1024 atlas (PACK, below) and UV() maps a source rect through it
const AW = 2048, AH = 1024;
const UVr = (r, W, H) => { const u0 = r[0] / W, u1 = r[2] / W, v0 = 1 - r[1] / H, v1 = 1 - r[3] / H; return [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]; };
const UP = (r) => UVr(r, 1024, 1024);
const A = {
  lobby: [0, 0, 2048, 320], rb: [0, 320, 704, 640], slide: [704, 320, 1216, 608], board: [1216, 320, 1600, 512],
  poster: [1600, 320, 1856, 704], rbLabel: [1856, 320, 2048, 416], rtd: [1856, 416, 2048, 488], exit: [1856, 488, 1984, 552],
  ops: [0, 640, 256, 704], brief: [256, 640, 512, 704], b737: [512, 640, 960, 704], caution: [960, 640, 1408, 704], frasca: [1408, 640, 1600, 704],
  gauges: [1856, 552, 2048, 616], sw: [1856, 616, 2048, 664], // polish: sim console standby gauges and switch row
};
const MON = [0, 1, 2, 3].map((k) => [k * 512, 704, k * 512 + 512, 992]); // radar, track map, schedule, weather
// [source rect, atlas x, y, scale]: 2 px between items (filled with one pixel of the item's own source neighbourhood)
const PS = 1024;
const PACK = [
  [A.lobby, 0, 0, 0.5], [A.rb, 0, 162, 0.75], [A.slide, 530, 162, 0.75], [MON[0], 530, 380, 0.75], [MON[1], 0, 404, 0.75],
  [MON[2], 386, 598, 0.75], [MON[3], 0, 622, 0.75], [A.poster, 772, 598, 0.75], [A.board, 386, 816, 0.75], [A.b737, 0, 840, 0.75],
  [A.caution, 676, 888, 0.75], [A.gauges, 0, 890, 1], [A.rbLabel, 194, 890, 0.75], [A.ops, 676, 938, 0.75], [A.brief, 0, 956, 0.75],
  [A.sw, 340, 962, 1], [A.rtd, 870, 938, 0.75], [A.frasca, 194, 964, 0.75], [A.exit, 916, 162, 0.75],
];
/** atlas uvs (BL, BR, TR, TL) of a source rect: through the PACK item that holds it */
const UV = (r) => {
  const [s, x, y, k] = PACK.find(([q]) => r[0] >= q[0] && r[1] >= q[1] && r[2] <= q[2] && r[3] <= q[3]);
  return UVr([x + (r[0] - s[0]) * k, y + (r[1] - s[1]) * k, x + (r[2] - s[0]) * k, y + (r[3] - s[1]) * k], PS, PS);
};
// photo regions (1024 x 1024): simcenter-inst.jpg and simcenter-vis.jpg
const I = { b737: [0, 0, 1024, 400], over: [0, 400, 1024, 624], pfd: [0, 624, 512, 1024], mfd: [512, 624, 1024, 1024] };
const V = { cu: [0, 0, 1024, 320], tv: [0, 320, 1024, 896], wide: [0, 540, 1024, 950], third: (k) => [k * 341, 572, k * 341 + 341, 772] };

const FONT = (w, s, f = '"Helvetica Neue", Arial, sans-serif') => `${w} ${s}px ${f}`;
const MONO = 'Menlo, "Courier New", monospace';
function txt(g, s, x, y, font, fill, align = 'center', maxW) { g.font = font; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = fill; if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y); }
// perf: the two colours parsed once, the alpha as globalAlpha (was an rgba() string built and parsed per speck); the
// same rng sequence
const speckle = (g, w, h, R, n, dark, light, a = 0.25, sz = 1.6) => {
  const D = `rgb(${dark})`, L = `rgb(${light})`, ga = g.globalAlpha;
  let cur = null;
  for (let k = 0; k < n; k++) {
    const c = R() < 0.5 ? D : L; if (c !== cur) { g.fillStyle = c; cur = c; }
    g.globalAlpha = ga * a * R(); g.fillRect(R() * w, R() * h, 0.8 + R() * sz, 0.8 + R() * sz);
  }
  g.globalAlpha = ga;
};

// perf: vinyl / carpet are generators (monoSet paints them over 2 / 3 warm steps; the speckle split, the same sequence)
function* vinylPaint(g, w, h) { // 512 px = 1.2 m: 4 x 4 VCT tiles of 0.3 m, chips, faint joints
  const R = rng(41), n = 4, s = w / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = 206 + R() * 12; g.fillStyle = `rgb(${v | 0},${(v - 3) | 0},${(v - 9) | 0})`; g.fillRect(i * s, j * s, s, s); }
  speckle(g, w, h, R, 7000, '112,106,98', '250,248,240', 0.32, 1.8);
  yield;
  speckle(g, w, h, R, 7000, '112,106,98', '250,248,240', 0.32, 1.8);
  g.fillStyle = 'rgba(128,122,112,0.45)';
  for (let k = 0; k <= n; k++) { g.fillRect(k * s - 0.5, 0, 1, h); g.fillRect(0, k * s - 0.5, w, 1); }
}
function* carpetPaint(g, w, h) { // 512 px = 2 m: 0.5 m carpet tiles laid quarter-turn, charcoal loop pile
  const R = rng(43), n = 4, s = w / n;
  g.fillStyle = '#3d4148'; g.fillRect(0, 0, w, h);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const vert = (i + j) % 2;
    for (let k = 0; k < 64; k++) { const t = k / 64; g.fillStyle = `rgba(${R() < 0.5 ? '22,24,28' : '96,102,112'},${0.1 + R() * 0.12})`; if (vert) g.fillRect(i * s + t * s, j * s, 2, s); else g.fillRect(i * s, j * s + t * s, s, 2); }
  }
  speckle(g, w, h, R, 7000, '16,17,21', '124,130,142', 0.3, 1.2);
  yield;
  speckle(g, w, h, R, 7000, '16,17,21', '124,130,142', 0.3, 1.2);
  yield;
  speckle(g, w, h, R, 6000, '16,17,21', '124,130,142', 0.3, 1.2);
}
function epoxyPaint(g, w, h) { // 512 px = 4 m: light grey epoxy, very soft mottle, fine speckle, saw cuts on a 4 m grid
  const R = rng(45);
  g.fillStyle = '#c4c7c6'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 24; k++) {
    const x = 60 + R() * (w - 120), y = 60 + R() * (h - 120), r = 40 + R() * 60, c = R() < 0.5 ? '170,173,172' : '214,216,215';
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c},0.1)`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  speckle(g, w, h, R, 9000, '96,98,98', '244,244,244', 0.2, 1.0);
  g.fillStyle = 'rgba(90,92,92,0.5)'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h);
}
function linerPaint(g, w, h) { // 128 px = 0.9 m: white liner panel, a shallow rib every 0.225 m
  for (let x = 0; x < w; x++) { const p = (x % 32) / 32, v = p < 0.1 ? 216 : p < 0.2 ? 236 : p < 0.7 ? 245 : p < 0.8 ? 228 : 240; g.fillStyle = `rgb(${v},${v},${v - 2})`; g.fillRect(x, 0, 1, h); }
}
function ceilPaint(g, w, h) { // 256 px = 1.2 m: 2 x 2 acoustic tiles of 0.6 m, fissures, T-bar grid
  const R = rng(47);
  g.fillStyle = '#ecebe6'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, R, 5000, '150,148,140', '255,255,255', 0.35, 1.3);
  g.strokeStyle = 'rgba(150,148,140,0.35)'; g.lineWidth = 1;
  for (let k = 0; k < 220; k++) { const x = R() * w, y = R() * h, a = R() * Math.PI, l = 2 + R() * 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  g.fillStyle = '#d2d2ce'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(0, h / 2 - 1.5, w, 3); g.fillRect(w / 2 - 1.5, 0, 3, h);
}
function deckPaint(g, w, h) { // 128 px = 0.6 m: ribbed deck, rib every 0.15 m (varies along u)
  for (let x = 0; x < w; x++) { const p = (x % 32) / 32, v = p < 0.12 ? 236 : p < 0.26 ? 198 : p < 0.56 ? 246 : p < 0.66 ? 214 : 240; g.fillStyle = `rgb(${v},${v},${v - 3})`; g.fillRect(x, 0, 1, h); }
}

function* atlasPaint(g, w, h) { // perf: a generator, a section a step (warm), the same rng sequence
  g.clearRect(0, 0, w, h);
  const R = rng(61), box = (r, c) => { g.fillStyle = c; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); };
  yield;
  // lobby wall graphic: black panel, gold rule, lettering
  { const [x0, y0, x1] = A.lobby; box(A.lobby, '#131313');
    txt(g, 'HOLLEMAN-NISWONGER', (x0 + x1) / 2, y0 + 100, FONT('bold', 138), '#f2efe6', 'center', 1900);
    g.fillStyle = '#cfb991'; g.fillRect(x0 + 60, y0 + 176, x1 - x0 - 120, 6);
    txt(g, 'SIMULATOR CENTER', (x0 + x1) / 2, y0 + 232, FONT('600', 64), '#cfb991', 'center', 1800);
    txt(g, 'PURDUE UNIVERSITY  \u00b7  SCHOOL OF AVIATION AND TRANSPORTATION TECHNOLOGY', (x0 + x1) / 2, y0 + 290, FONT('500', 30), '#9a9893', 'center', 1800); }
  yield;
  // Redbird side panel: white body, black and gold swoosh, REDBIRD XWIND
  { const [x0, y0, x1, y1] = A.rb, W = x1 - x0, H = y1 - y0; box(A.rb, '#f3f3f1');
    g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip();
    const sw = (a, b, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x0, y0 + H * a[0]); g.bezierCurveTo(x0 + W * 0.35, y0 + H * a[1], x0 + W * 0.7, y0 + H * a[2], x1, y0 + H * a[3]); g.lineTo(x1, y0 + H * b[3]); g.bezierCurveTo(x0 + W * 0.7, y0 + H * b[2], x0 + W * 0.35, y0 + H * b[1], x0, y0 + H * b[0]); g.closePath(); g.fill(); };
    sw([0.74, 0.9, 0.42, 0.24], [0.78, 0.96, 0.5, 0.33], '#c5a24c');
    sw([0.8, 0.98, 0.54, 0.38], [1.02, 1.12, 0.84, 0.66], '#151515');
    txt(g, 'REDBIRD', x0 + W * 0.3, y0 + H * 0.3, FONT('italic 900', 70, '"Arial Black", "Helvetica Neue", Arial, sans-serif'), '#151515');
    txt(g, 'XWIND', x0 + W * 0.3, y0 + H * 0.5, FONT('italic 700', 40), '#a8853a');
    g.restore(); }
  yield;
  // briefing slide
  { const [x0, y0, x1, y1] = A.slide; box(A.slide, '#fbfbf9'); g.fillStyle = '#141414'; g.fillRect(x0, y0, x1 - x0, 46);
    txt(g, 'CROSSWIND LANDINGS', x0 + 16, y0 + 24, FONT('bold', 26), '#cfb991', 'left');
    for (let k = 0; k < 5; k++) { g.fillStyle = '#2b2b2b'; g.fillRect(x0 + 20, y0 + 76 + k * 38, 8, 8); g.fillStyle = '#8c8c8c'; g.fillRect(x0 + 38, y0 + 74 + k * 38, 150 + R() * 90, 10); }
    g.fillStyle = '#5a5e63'; g.save(); g.translate(x0 + 400, y0 + 170); g.rotate(-0.25); g.fillRect(-26, -95, 52, 190); g.fillStyle = '#f0f0f0'; for (let k = -4; k <= 4; k++) g.fillRect(-2, k * 20 - 6, 4, 12); g.restore();
    g.strokeStyle = '#2a63b8'; g.lineWidth = 6; g.beginPath(); g.moveTo(x0 + 300, y0 + 110); g.lineTo(x0 + 370, y0 + 140); g.stroke();
    g.fillStyle = '#2a63b8'; g.beginPath(); g.moveTo(x0 + 382, y0 + 145); g.lineTo(x0 + 360, y0 + 148); g.lineTo(x0 + 368, y0 + 128); g.fill();
    txt(g, 'PURDUE AVIATION', x1 - 12, y1 - 14, FONT('bold', 14), '#8e6f2e', 'right'); }
  yield;
  // whiteboard
  { const [x0, y0] = A.board; box(A.board, '#f6f7f7');
    for (let k = 0; k < 10; k++) { g.fillStyle = `rgba(150,160,170,${0.05 + R() * 0.05})`; g.fillRect(x0 + R() * 340, y0 + R() * 160, 40 + R() * 80, 10 + R() * 20); }
    const lines = [['RWY 10/28  -  WIND 240@12G18', '#1f4fa8'], ['ATIS K  ALT 30.02', '#1f4fa8'], ['STEEP TURNS 45\u00b0', '#b02a2a'], ['V-SPEEDS: VR 55  VY 79', '#1f4fa8'], ['STALLS / SLOW FLIGHT', '#2d2d2d']];
    lines.forEach(([s, c], k) => txt(g, s, x0 + 18, y0 + 26 + k * 34, FONT('italic 600', 22, '"Marker Felt", "Comic Sans MS", cursive'), c, 'left', 350)); }
  yield;
  // poster
  { const [x0, y0, x1, y1] = A.poster, W = x1 - x0; const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#2c5f9e'); gr.addColorStop(0.65, '#9cc3e6'); gr.addColorStop(1, '#e8d7b0');
    g.fillStyle = gr; g.fillRect(x0, y0, W, y1 - y0);
    g.fillStyle = '#f4f4f4'; g.save(); g.translate(x0 + W / 2, y0 + 170); g.rotate(-0.18); g.fillRect(-90, -9, 180, 18); g.fillRect(-14, -70, 28, 140); g.fillRect(-82, -6, 30, -30); g.restore();
    g.fillStyle = '#141414'; g.fillRect(x0, y1 - 96, W, 96);
    txt(g, 'FLY PURDUE', x0 + W / 2, y1 - 62, FONT('bold', 34), '#cfb991', 'center', W - 20); txt(g, 'SCHOOL OF AVIATION', x0 + W / 2, y1 - 28, FONT('500', 16), '#e6e2d8', 'center', W - 20); }
  yield;
  // Redbird rear label, RTD, exit
  { const [x0, y0, x1, y1] = A.rbLabel; box(A.rbLabel, '#f3f3f1'); txt(g, 'REDBIRD', (x0 + x1) / 2, y0 + 34, FONT('italic 900', 38, '"Arial Black", Arial, sans-serif'), '#151515', 'center', 180); txt(g, 'XWIND', (x0 + x1) / 2, y1 - 24, FONT('italic 700', 26), '#a8853a'); }
  yield;
  { const [x0, y0, x1, y1] = A.rtd; box(A.rtd, '#f4f4f2'); txt(g, 'RTD', (x0 + x1) / 2, (y0 + y1) / 2 + 2, FONT('900', 58, '"Arial Black", Arial, sans-serif'), '#111111'); }
  yield;
  { const [x0, y0, x1, y1] = A.exit; box(A.exit, '#1b1b1b'); txt(g, 'EXIT', (x0 + x1) / 2, (y0 + y1) / 2 + 2, FONT('bold', 46), '#ff2a1c'); }
  yield;
  // room signs, 737 plate, caution, Frasca
  for (const [r, s] of [[A.ops, 'OPERATIONS'], [A.brief, 'BRIEFING ROOM']]) { box(r, '#3b3d40'); txt(g, s, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + 2, FONT('600', 30), '#f0f0ec', 'center', 236); }
  yield;
  { const r = A.b737; box(r, '#1b2a4a'); txt(g, 'BOEING 737-800  FTD', (r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + 2, FONT('bold', 40), '#f2f2ee', 'center', 420); }
  yield;
  { const r = A.caution; box(r, '#f2c414'); g.fillStyle = '#151515';
    for (let x = r[0] - 64; x < r[2]; x += 28) { g.beginPath(); g.moveTo(x, r[1]); g.lineTo(x + 14, r[1]); g.lineTo(x + 14 + 10, r[1] + 10); g.lineTo(x + 10, r[1] + 10); g.fill(); g.beginPath(); g.moveTo(x, r[3] - 10); g.lineTo(x + 14, r[3] - 10); g.lineTo(x + 24, r[3]); g.lineTo(x + 10, r[3]); g.fill(); }
    txt(g, 'CAUTION  -  MOTION SIMULATOR  -  KEEP CLEAR', (r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + 1, FONT('900', 26), '#151515', 'center', 430); }
  yield;
  { const r = A.frasca; box(r, '#141414'); txt(g, 'FRASCA', (r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + 2, FONT('italic 900', 44), '#f2f2ee', 'center', 180); }
  yield;
  // polish: standby gauges for the RTD / Frasca consoles (airspeed with its arcs, attitude, altimeter) and a switch row
  { const [x0, y0] = A.gauges, P2 = Math.PI * 2; box(A.gauges, '#1b1c1e');
    for (let k = 0; k < 3; k++) {
      const cx = x0 + 32 + k * 64, cy = y0 + 32, r = 26;
      g.fillStyle = '#4a4d52'; g.beginPath(); g.arc(cx, cy, r + 4, 0, P2); g.fill();
      g.fillStyle = '#0c0c0d'; g.beginPath(); g.arc(cx, cy, r, 0, P2); g.fill();
      if (k === 1) { // attitude: sky over ground, horizon, pitch ladder, the yellow aircraft symbol
        g.save(); g.beginPath(); g.arc(cx, cy, r - 1, 0, P2); g.clip(); g.translate(cx, cy); g.rotate(-0.12);
        g.fillStyle = '#2f78c8'; g.fillRect(-r, -r, 2 * r, r + 2); g.fillStyle = '#7b4f2c'; g.fillRect(-r, 2, 2 * r, r);
        g.fillStyle = '#f4f4f4'; g.fillRect(-r, 1, 2 * r, 2); for (const y of [-12, -6, 8]) g.fillRect(-6, y, 12, 1.4); g.restore();
        g.fillStyle = '#f2c414'; g.fillRect(cx - 15, cy, 10, 3); g.fillRect(cx + 5, cy, 10, 3); g.fillRect(cx - 2, cy - 1, 4, 4);
      } else {
        if (k === 0) for (const [a0, a1, c] of [[-2.2, -0.2, '#2fa84a'], [-0.2, 0.5, '#e8c21a'], [-2.6, -1.4, '#f4f4f4']]) { g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r - (c === '#f4f4f4' ? 6 : 2), a0, a1); g.stroke(); }
        g.strokeStyle = '#e8e8e8'; g.lineWidth = 1.2;
        for (let t = 0; t < 20; t++) { const a = (t / 20) * P2, l = t % 2 ? 3 : 6; g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1)); g.lineTo(cx + Math.cos(a) * (r - 1 - l), cy + Math.sin(a) * (r - 1 - l)); g.stroke(); }
        const nd = (a, l, w) => { g.strokeStyle = '#f6f6f6'; g.lineWidth = w; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.stroke(); };
        if (k === 0) nd(-0.9, r - 5, 2.2); else { nd(-2.3, r - 12, 3); nd(0.6, r - 4, 1.6); }
        g.fillStyle = '#888'; g.beginPath(); g.arc(cx, cy, 2.5, 0, P2); g.fill();
      }
    } }
  yield;
  { const [x0, y0, x1, y1] = A.sw; box(A.sw, '#26282b'); g.fillStyle = '#d8d8d4'; g.fillRect(x0 + 6, y0 + 4, x1 - x0 - 12, 2);
    for (let k = 0; k < 9; k++) { const x = x0 + 14 + k * 20.5, red = k === 0 || k === 8;
      g.fillStyle = '#121314'; g.fillRect(x - 6, y0 + 14, 12, 22); g.fillStyle = red ? '#c4262a' : '#d9dadc'; g.fillRect(x - 3, y0 + 12 + (k % 3 === 1 ? 14 : 4), 6, 10);
      g.fillStyle = '#bfbfba'; g.fillRect(x - 6, y0 + 40, 12, 2); } }
  yield;
  // monitors: weather radar, track map, sim schedule, METAR
  { const [x0, y0] = MON[0]; box(MON[0], '#050807'); const cx = x0 + 256, cy = y0 + 270;
    for (let k = 0; k < 18; k++) { const x = cx + (R() - 0.5) * 360, y = cy - 60 - R() * 180, r = 14 + R() * 40; for (const [f, c] of [[1, '#1bbf3a'], [0.6, '#e8d21a'], [0.3, '#e0331c']]) { g.fillStyle = c; g.globalAlpha = 0.7; g.beginPath(); g.ellipse(x, y, r * f, r * f * 0.7, R(), 0, Math.PI * 2); g.fill(); } }
    g.globalAlpha = 1; g.strokeStyle = '#38c8c8'; g.lineWidth = 1.5; for (let k = 1; k <= 4; k++) { g.beginPath(); g.arc(cx, cy, k * 62, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
    txt(g, 'WX  40 NM', x0 + 14, y0 + 20, FONT('bold', 18, MONO), '#38c8c8', 'left'); }
  yield;
  { const [x0, y0, x1, y1] = MON[1]; box(MON[1], '#1c2733'); g.strokeStyle = '#3b4c5e'; g.lineWidth = 2;
    for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(x0 + R() * 512, y0); g.lineTo(x0 + R() * 512, y1); g.stroke(); g.beginPath(); g.moveTo(x0, y0 + R() * 288); g.lineTo(x1, y0 + R() * 288); g.stroke(); }
    g.strokeStyle = '#c9ced4'; g.lineWidth = 6; g.beginPath(); g.moveTo(x0 + 200, y0 + 160); g.lineTo(x0 + 300, y0 + 140); g.stroke(); g.beginPath(); g.moveTo(x0 + 230, y0 + 120); g.lineTo(x0 + 260, y0 + 185); g.stroke();
    for (let k = 0; k < 7; k++) { const x = x0 + 40 + R() * 430, y = y0 + 30 + R() * 230; g.fillStyle = '#f2c414'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 5, y + 6); g.lineTo(x - 5, y + 6); g.fill(); txt(g, 'PUR' + (10 + ((R() * 80) | 0)), x + 9, y - 8, FONT('bold', 12, MONO), '#e8eef4', 'left'); } }
  yield;
  { const [x0, y0, x1] = MON[2]; box(MON[2], '#14213d'); g.fillStyle = '#cfb991'; g.fillRect(x0, y0, x1 - x0, 40); txt(g, 'SIMULATOR SCHEDULE  -  TODAY', x0 + 14, y0 + 21, FONT('bold', 20), '#141414', 'left');
    const dev = ['737 FTD', 'HAWKER 900XP', 'REDBIRD 1', 'REDBIRD 2', 'FRASCA 1', 'RTD LAB']; for (let k = 0; k < 6; k++) { const y = y0 + 64 + k * 36; if (k % 2) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x0, y - 16, 512, 34); }
      txt(g, `${8 + k * 2}:00`, x0 + 14, y, FONT('600', 18, MONO), '#e6e9ee', 'left'); txt(g, dev[k], x0 + 100, y, FONT('600', 18), '#e6e9ee', 'left'); txt(g, k === 1 ? 'IN SESSION' : 'BOOKED', x0 + 380, y, FONT('bold', 16), k === 1 ? '#5fd35f' : '#cfb991', 'left'); } }
  yield;
  { const [x0, y0] = MON[3]; box(MON[3], '#060606'); txt(g, 'KLAF  METAR', x0 + 16, y0 + 24, FONT('bold', 22, MONO), '#5fd35f', 'left');
    ['KLAF 061353Z 24012G18KT 10SM', 'FEW035 BKN060 08/M02 A3002', 'RMK AO2 SLP171', '', 'TAF KLAF 061120Z 0612/0712', '24010KT P6SM SCT040'].forEach((s, k) => txt(g, s, x0 + 16, y0 + 66 + k * 34, FONT('600', 19, MONO), '#9ff09f', 'left', 480)); }
}

function podPaint(g, w, h) { // Hawker pod: u around (1 - a / 2 pi), v = (y - 2.25) / 3.45
  const R = rng(67), Y = (y) => (1 - (y - 2.25) / 3.45) * h;
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f4f5f4'); gr.addColorStop(0.75, '#eceeed'); gr.addColorStop(1, '#d9dcdc');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c9cdcf'; g.fillRect(0, Y(2.6), w, Y(2.25) - Y(2.6)); // lower skirt
  g.fillStyle = 'rgba(80,86,92,0.35)';
  for (let x = 0; x < w; x += 128) g.fillRect(x, 0, 1.5, h);
  for (const y of [3.3, 4.0, 5.25]) g.fillRect(0, Y(y), w, 1.5);
  for (let k = 0; k < 18; k++) { const x = R() * w, y = Y(3.4 + R() * 1.6); g.fillStyle = 'rgba(70,74,80,0.3)'; g.fillRect(x, y, 22, 10); }
  // "Hawker 900XP" (u 0.43..0.57, y 4.0..5.0) and FlightSafety lettering (u 0.36..0.46, y 2.6..3.2)
  txt(g, 'Hawker', w * 0.5, Y(4.68), FONT('italic bold', 92, 'Georgia, "Times New Roman", serif'), '#1d3f8f', 'center', w * 0.13);
  txt(g, '900XP', w * 0.5, Y(4.2), FONT('bold', 50), '#141414', 'center', w * 0.1);
  txt(g, 'FlightSafety', w * 0.41, Y(3.07), FONT('bold', 34), '#1a2a55', 'center', w * 0.095);
  txt(g, 'international', w * 0.41, Y(2.9), FONT('italic 500', 22), '#1a2a55', 'center', w * 0.095);
  txt(g, 'Simulation', w * 0.41, Y(2.73), FONT('600', 24), '#3a3f46', 'center', w * 0.095);
}

// perf (V-INT-023: at most 6 interior textures, none over 1024 px, for the merged airport-hangars interior, this and
// lib/h6-propulsion-interior.js; there were 10 here, the atlas 2048 x 1024, the pod 2048 x 512, and 5 in H6): the two
// photos, a 1024 x 1024 atlas, 'pod' (1024 x 1024: the pod's map at 1024 x 512 over H6's sign atlas at half scale) and
// two 'mono' textures (niswonger-interior.js monoSet: one surface per channel, its luminance, the material colour times
// its mean tint). HANGAR_TEX hands H6 its share.
// atlas: the signs are painted on the 2048 x 1024 canvas as before (same painter, same rng sequence; a section a warm
// step, flushed so each part is rasterised in its own step), then each item is copied
// scaled into the atlas
const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let atlasGen = null, atlasCv = null;
const atlasStep = () => {
  if (atlasCv || TEXC.atlas) return;
  if (!atlasGen) { const c = cnv(AW, AH); atlasGen = { c, it: atlasPaint(c.getContext('2d'), AW, AH) }; }
  const done = atlasGen.it.next().done; flushCanvas(atlasGen.c);
  if (done) { atlasCv = atlasGen.c; atlasGen = null; }
};
const ATLAS_C = composer(PS, PS, PACK, () => { while (!atlasCv) atlasStep(); const c = atlasCv; atlasCv = null; return c; }, 4);
// mono1: vinyl 512 px = 1.2 m, carpet 512 = 2 m, epoxy 512 = 4 m, ceiling tile (alpha) 256 = 1.2 m; mono2: liner (top
// half) and deck (bottom half; both vary along u only, each read on one row band) 512 px = 3.6 m (its 128 px = 0.9 m
// pattern four times) and 2.4 m, H6's block 256 px = 0.8 m, baffle 128 px = 0.6 m and epoxy (alpha) 512 px = 4 m
const linerDeck = (g, w, h) => { linerPaint(g, w, h / 2); g.translate(0, h / 2); deckPaint(g, w, h / 2); };
const MONO_T = monoSet({
  mono1: { size: [512, 512], ch: [[vinylPaint, 512, 512, 2], [carpetPaint, 512, 512, 3], [epoxyPaint, 512, 512], [ceilPaint, 256, 256]] },
  mono2: { size: [512, 512], ch: [[linerDeck, 512, 32], [cmuPaint, 256, 256], [baffPaint, 128, 128], [h6EpoxyPaint, 512, 512]] },
}, 'Sim');
const LINER = [3.6, 0, 0.75], DECK = [2.4, 0, 0.25];
// pod: the pod's map (drawn as at 2048 x 512) on the top half of a 1024 x 1024 canvas, then H6's sign canvas (painted a
// section a step) copied at half scale under it (H6_PACK, a strip a step)
let podCv = null, h6Gen = null, h6Cv = null, h6Used = false;
const podBase = () => {
  if (!podCv) { podCv = cnv(1024, 1024); const g = podCv.getContext('2d'); g.save(); g.scale(0.5, 1); podPaint(g, 2048, 512); g.restore(); flushCanvas(podCv); }
  return podCv;
};
const h6Step = () => {
  if (h6Cv || h6Used) return;
  if (!h6Gen) { const c = cnv(2048, 896); h6Gen = { c, it: h6AtlasPaint(c.getContext('2d'), 2048, 896) }; }
  const done = h6Gen.it.next().done; flushCanvas(h6Gen.c);
  if (done) { h6Cv = h6Gen.c; h6Gen = null; }
};
const POD_C = composer(1024, 1024, H6_PACK, () => { while (!h6Cv) h6Step(); const c = h6Cv; h6Cv = null; h6Used = true; return c; }, 1, podBase);
const LOADER = new TextureLoader();
const photo = (f) => { const t = LOADER.load(BASE + 'hotspots/airport/' + f); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
const TEXF = {
  inst: () => photo('simcenter-inst.jpg'),
  vis: () => photo('simcenter-vis.jpg'),
  atlas: () => ATLAS_C.tex(),
  pod: () => POD_C.tex(),
};
const TEXC = {}, tx = (k) => (TEXC[k] ??= TEXF[k]());
// warm: the photo loads, one canvas (or part) per step, then the textures
const TEXW = [() => tx('inst'), () => tx('vis'), ...Array.from({ length: 19 }, () => atlasStep), ...Array.from({ length: ATLAS_C.steps }, () => ATLAS_C.step), () => tx('atlas'), podBase, ...Array.from({ length: 8 }, () => h6Step), ...Array.from({ length: POD_C.steps }, () => POD_C.step), () => tx('pod'), ...MONO_T.steps];
/** H6's share (lib/h6-propulsion-interior.js mats): mono2 channels, the deck's band, the texture holding its sign atlas */
export const HANGAR_TEX = { mono: (m, ch, rm) => MONO_T.mat(m, 'mono2', ch, rm), deck: DECK, atlas: () => tx('pod') };

// glass is eager: airport-hangars.js puts it on hidden copies of the wing's window and entrance glazing at load
const GLASS = clearArchGlassMaterial({ name: 'simcenter_clear_glass' });
function mats() {
  const mm = MONO_T.mat;
  const scr = (k, i, name) => () => { const t = tx(k); return S({ name, map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: i, roughness: 0.35 }); };
  return lazyMats({
    vinyl: () => mm(S({ name: 'simcenter_vinyl', roughness: 0.4 }), 'mono1', 0, 1.2),
    carpet: () => mm(S({ name: 'simcenter_carpet', roughness: 0.97 }), 'mono1', 1, 2),
    epoxy: () => mm(S({ name: 'simcenter_epoxy', roughness: 0.32, envMapIntensity: 0.7 }), 'mono1', 2, 4),
    liner: () => mm(S({ name: 'simcenter_liner', roughness: 0.6 }), 'mono2', 0, LINER),
    ceil: () => mm(S({ name: 'simcenter_ceiling_tile', roughness: 0.95 }), 'mono1', 3, 1.2),
    deck: () => mm(S({ name: 'simcenter_deck', color: 0xf1f0ec, roughness: 0.8 }), 'mono2', 0, DECK),
    paint: () => S({ name: 'simcenter_paint', vertexColors: true, roughness: 0.62 }),
    metal: () => S({ name: 'simcenter_metal', vertexColors: true, roughness: 0.35, metalness: 0.7 }),
    light: () => S({ name: 'simcenter_light', color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2.6 }),
    atlas: () => S({ name: 'simcenter_atlas', map: tx('atlas'), alphaTest: 0.5, roughness: 0.7 }),
    screen: function () { const a = this.atlas.map; return S({ name: 'simcenter_screen', map: a, emissiveMap: a, emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.3 }); },
    inst: scr('inst', 0.8, 'simcenter_inst_screen'),
    vis: scr('vis', 0.95, 'simcenter_vis_screen'),
    // the top half of the shared texture (a clone: same source, so one upload)
    pod: () => { const b = tx('pod'), ver = b.source.version, t = b.clone(); t.source.version = ver; t.repeat.set(1, 0.5); t.offset.set(0, 0.5); return S({ name: 'simcenter_pod', map: t, roughness: 0.38, envMapIntensity: 0.8 }); },
    glass: () => GLASS,
  });
}

// Hawker pod: superellipse rings [y, rx, rz, dz] around (HX, HZ + dz), closed by tiny rings top and bottom
const RINGS = [[2.2, 0.05, 0.05, 0], [2.25, 1.9, 2.5, 0], [2.45, 2.4, 3.0, 0], [2.75, 2.55, 3.15, 0], [3.25, 2.6, 3.2, 0], [3.35, 2.42, 3.0, 0],
  [3.9, 2.5, 3.3, -0.3], [4.6, 2.6, 3.5, -0.4], [5.2, 2.45, 3.3, -0.35], [5.55, 2.0, 2.6, -0.2], [5.7, 1.2, 1.5, -0.1], [5.74, 0.05, 0.05, -0.1]];
function podMesh(mat) {
  const N = 48, e = 2 / 2.6, pos = [], uv = [], idx = [];
  for (const [y, rx, rz, dz] of RINGS) for (let j = 0; j <= N; j++) {
    const a = (j / N) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    pos.push(HX + rx * Math.sign(c) * Math.abs(c) ** e, y, HZ + dz + rz * Math.sign(s) * Math.abs(s) ** e);
    uv.push(1 - j / N, Math.min(1, Math.max(0, (y - 2.25) / 3.45)));
  }
  for (let i = 0; i + 1 < RINGS.length; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  const m = new Mesh(g, mat); m.name = 'simcenter_hawker_pod';
  return m;
}

// ---------------------------------------------------------------- the plan (dry kit at load, meshOnly kit in slices)
/** G: SC (shed ceiling at the eaves), dyw (wing slab datum - F), by0 / by1 (shed blinds), dH (apron door head) */
function* plan(K, live, G) {
  const PI = Math.PI, { SC, dyw, by0, by1, dH } = G;
  const wy0 = dyw + 0.95, wy1 = dyw + 2.75, ey1 = dyw + 2.75, tr = dyw + 2.25;
  const dk = (x) => SC + RISE * (1 - Math.abs(x - RX) / (RX - SX0)); // deck height over the shed
  const B = (k, c = false) => K.buf(k, c);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const C = {
    white: lin(0xeeeeea), wall: lin(0xe4e1da), wallB: lin(0xd9d5cc), grey: lin(0x8d9195), lgrey: lin(0xc9ccce), cGrey: lin(0x6f7377), dGrey: lin(0x3a3d41),
    black: lin(0x18191b), chrome: lin(0xc4c7cb), silver: lin(0xa9adb1), red: lin(0xb3262a), green: lin(0x2f9e44), yellow: lin(0xe8b417),
    navy: lin(0x1a2440), navyD: lin(0x121a2e), blue: lin(0x1f4fa8), fabric: lin(0xb4b7b9), fabricB: lin(0x3a4250), wood: lin(0x9a6a44),
    desk: lin(0xd4d1ca), mat: lin(0x34302c), bronze: lin(0x3b3530), frost: lin(0xc9d3d8), door: lin(0x8f9599), encl: lin(0xd9dbdc),
    seat: lin(0x2b2d31), blind: lin(0xe6e4dc), blindD: lin(0xcac7bd), floorD: lin(0x2b3140),
  };
  const box = (k, x0, y0, z0, x1, y1, z1, col) => K.box(B(k, !!col), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const solid = (x0, z0, x1, z1, y0, y1, surface = 'concrete', noNav = false) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, { surface, noNav });
  const sbox = (k, x0, y0, z0, x1, y1, z1, surface, col) => { box(k, x0, y0, z0, x1, y1, z1, col); solid(x0, z0, x1, z1, y0, y1, surface); };
  const P3 = (ax, u, y, c) => (ax === 'x' ? [u, y, c] : [c, y, u]);
  const N3 = (ax, s) => (ax === 'x' ? [0, 0, s] : [s, 0, 0]);
  /** vertical quad on z = c (ax 'x', spans x) or x = c (ax 'z', spans z), facing s; uv = metres * us */
  const vq = (k, ax, c, s, u0, u1, y0, y1, us = 1, col) => qn(B(k, !!col), P3(ax, u0, y0, c), P3(ax, u1, y0, c), P3(ax, u1, y1, c), P3(ax, u0, y1, c), N3(ax, s), [[u0 * us, y0 * us], [u1 * us, y0 * us], [u1 * us, y1 * us], [u0 * us, y1 * us]], col);
  const hq = (k, x0, z0, x1, z1, y, down, us = 1, col) => qn(B(k, !!col), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0 * us, z0 * us], [x1 * us, z0 * us], [x1 * us, z1 * us], [x0 * us, z1 * us]], col);
  /** image quad (uvs BL, BR, TR, TL) read from the s side */
  const img = (k, ax, c, s, u0, u1, y0, y1, uvs) => { const [l, r] = (ax === 'x') === (s > 0) ? [u0, u1] : [u1, u0]; qn(B(k), P3(ax, l, y0, c), P3(ax, r, y0, c), P3(ax, r, y1, c), P3(ax, l, y1, c), N3(ax, s), uvs); };
  const panel = (ax, c, s, u0, u1, y0, y1, r, k = 'atlas') => img(k, ax, c, s, u0, u1, y0, y1, UV(r));
  /** free image quad: bottom-left a, bottom-right b ([x, z] as seen from the front), y0..y1, facing n */
  const fq = (k, a, b, y0, y1, n, uvs) => qn(B(k), [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n, uvs);
  const cylY = (k, x, z, y0, y1, r, n, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI, am = (a0 + a1) / 2, p = (a, y) => [x + r * Math.cos(a), y, z + r * Math.sin(a)]; qn(Bk, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [Math.cos(am), 0, Math.sin(am)], null, col); } };
  const cylZ = (k, x, y, z0, z1, r, n, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI, am = (a0 + a1) / 2, p = (a, z) => [x + r * Math.cos(a), y + r * Math.sin(a), z]; qn(Bk, p(a0, z0), p(a1, z0), p(a1, z1), p(a0, z1), [Math.cos(am), Math.sin(am), 0], null, col); } };
  /** wall plane (as vq) from u0..u1, y0..y1, cut by holes [{u0,u1,y0,y1}] (one hole per u span) */
  const face = (k, ax, c, s, u0, u1, y0, y1, holes = [], col) => {
    const us = [...new Set([u0, u1, ...holes.flatMap((h) => [h.u0, h.u1])])].filter((v) => v >= u0 && v <= u1).sort((p, q) => p - q);
    for (let i = 0; i + 1 < us.length; i++) {
      const a = us[i], b = us[i + 1], m = (a + b) / 2, h = holes.find((o) => m > o.u0 && m < o.u1);
      for (const [ya, yb] of h ? [[y0, h.y0], [h.y1, y1]] : [[y0, y1]]) { const p = Math.max(ya, y0), q = Math.min(yb, y1); if (q - p > 0.005) vq(k, ax, c, s, a, b, p, q, 1, col); }
    }
  };
  /** reveal of hole h through a wall (ax as vq) between planes ca and cb: two jambs, the head, the sill when raised */
  const jambs = (ax, ca, cb, h, col) => {
    const lo = Math.min(ca, cb), hi = Math.max(ca, cb), o = ax === 'x' ? 'z' : 'x', y0 = Math.max(h.y0, 0);
    vq('paint', o, h.u0, 1, lo, hi, y0, h.y1, 1, col); vq('paint', o, h.u1, -1, lo, hi, y0, h.y1, 1, col);
    if (ax === 'x') { hq('paint', h.u0, lo, h.u1, hi, h.y1, true, 1, col); if (h.y0 > 0.05) hq('paint', h.u0, lo, h.u1, hi, h.y0, false, 1, col); }
    else { hq('paint', lo, h.u0, hi, h.u1, h.y1, true, 1, col); if (h.y0 > 0.05) hq('paint', lo, h.u0, hi, h.u1, h.y0, false, 1, col); }
  };
  /** box spanning u0..u1 along a wall (ax as vq) between planes ca..cb */
  const wb = (k, ax, ca, cb, u0, u1, y0, y1, col) => { const lo = Math.min(ca, cb), hi = Math.max(ca, cb); if (ax === 'x') box(k, u0, y0, lo, u1, y1, hi, col); else box(k, lo, y0, u0, hi, y1, u1, col); };
  const exitSign = (ax, c, s, u, y) => { wb('paint', ax, c, c + s * 0.04, u - 0.32, u + 0.32, y - 0.02, y + 0.26, C.white); panel(ax, c + s * 0.042, s, u - 0.3, u + 0.3, y, y + 0.24, A.exit, 'screen'); };
  /** screen in a black bezel on a wall (ax as vq), face at c + s * 0.06 */
  const tv = (ax, c, s, u0, u1, y0, y1, k, uvs) => { wb('paint', ax, c, c + s * 0.055, u0 - 0.04, u1 + 0.04, y0 - 0.04, y1 + 0.04, C.black); img(k, ax, c + s * 0.057, s, u0, u1, y0, y1, uvs); };
  /** office chair at x,z facing yaw (0 = facing -z, back on +z) */
  const chair = (x, z, ry, col, big = false) => {
    const c = Math.cos(ry), s = Math.sin(ry), Bp = B('paint', true), Bm = B('metal', true), bk = big ? 0.3 : 0.25, bh = big ? 0.85 : 0.5;
    K.box(Bp, x, 0.47, z, 0.5, 0.08, 0.48, ry, col);
    K.box(Bp, x + bk * s, 0.55 + bh / 2, z + bk * c, 0.48, bh, 0.07, ry, col);
    K.box(Bm, x, 0.23, z, 0.05, 0.4, 0.05, 0, C.dGrey);
    K.box(Bm, x, 0.04, z, 0.58, 0.04, 0.06, ry, C.dGrey); K.box(Bm, x, 0.04, z, 0.06, 0.04, 0.58, ry, C.dGrey);
  };
  /** steel crowd barrier from a to b ([x, z]) */
  const barrier = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.1)), Bm = B('metal', true), P = (t, y) => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t];
    for (let i = 0; i < n; i++) {
      const t0 = i / n + 0.004, t1 = (i + 1) / n - 0.004;
      for (const y of [0.12, 1.05]) K.beam(Bm, P(t0, y), P(t1, y), 0.035, C.silver);
      for (const t of [t0, t1]) { K.beam(Bm, P(t, 0.02), P(t, 1.07), 0.04, C.silver); const p = P(t, 0.02), dx = (b[1] - a[1]) / L * 0.3, dz = -(b[0] - a[0]) / L * 0.3; K.beam(Bm, [p[0] - dx, 0.02, p[2] - dz], [p[0] + dx, 0.02, p[2] + dz], 0.04, C.silver); }
      const m = Math.max(2, Math.round((t1 - t0) * L / 0.2));
      for (let k = 1; k < m; k++) { const t = t0 + (t1 - t0) * k / m; K.beam(Bm, P(t, 0.12), P(t, 1.05), 0.018, C.silver); }
    }
  };
  /** yellow safety rail from a to b, posts every ~1.5 m */
  const rail = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.5)), Bp = B('paint', true), P = (t, y) => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t];
    for (const y of [1.08, 0.55]) K.beam(Bp, P(0, y), P(1, y), 0.05, C.yellow);
    K.beam(Bp, P(0, 0.06), P(1, 0.06), 0.1, C.yellow);
    for (let i = 0; i <= n; i++) K.beam(Bp, P(i / n, 0), P(i / n, 1.1), 0.06, C.yellow);
  };
  /** polish: box in a local frame P (centre o, half-axis vectors ex / ey / ez, all local; P maps local [x, y, z] to the plan frame) */
  const ob = (k, P, o, ex, ey, ez, col) => {
    const Bk = B(k, !!col), V = (t) => P(o[0] + t[0] * ex[0] + t[1] * ey[0] + t[2] * ez[0], o[1] + t[0] * ex[1] + t[1] * ey[1] + t[2] * ez[1], o[2] + t[0] * ex[2] + t[1] * ey[2] + t[2] * ez[2]), O = P(...o);
    for (let a = 0; a < 3; a++) for (const sg of [-1, 1]) {
      const [i, j] = [0, 1, 2].filter((q) => q !== a), f = (u, v) => { const t = [0, 0, 0]; t[a] = sg; t[i] = u; t[j] = v; return V(t); };
      qn(Bk, f(-1, -1), f(1, -1), f(1, 1), f(-1, 1), sub(f(0, 0), O), null, col);
    }
  };
  /** panel-local frame for a console face (ax / c / s as vq, centre u m): x to the pilot's right (+u for both console sets),
   *  y up, z out of the panel towards the pilot */
  const LP = (ax, c, s, m) => (ax === 'x' ? (lx, y, lz) => [m + s * lx, y, c + s * lz] : (lx, y, lz) => [c + s * lz, y, m - s * lx]);
  /** seat-local frame at x, z, yaw ry (as chair: 0 faces -z, back on +z) */
  const SP = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (lx, y, lz) => [x + lx * c + lz * s, y, z - lx * s + lz * c]; };
  /** polish: G1000-style console face: narrower PFD and MFD photos, standby gauges and a switch row between them, a ram's-horn
   *  yoke at the left seat (u m - 0.33, shaft under the PFD) and a three-lever throttle quadrant under the MFD */
  const avionics = (ax, c, s, m) => {
    const P = LP(ax, c, s, m), Bp = B('paint', true), Bm = B('metal', true), Q = (x, y, z) => P(x - 0.33, y, z);
    img('inst', ax, c, s, m - 0.74, m - 0.22, 0.875, 1.28, UP(I.pfd)); img('inst', ax, c, s, m + 0.22, m + 0.74, 0.875, 1.28, UP(I.mfd));
    panel(ax, c, s, m - 0.2, m + 0.2, 1.14, 1.273, A.gauges, 'screen'); panel(ax, c, s, m - 0.2, m + 0.2, 0.99, 1.09, A.sw);
    K.beam(Bp, Q(0, 0.8, -0.005), Q(0, 0.8, 0.04), 0.07, C.black); K.beam(Bm, Q(0, 0.8, 0.04), Q(0, 0.8, 0.2), 0.03, C.chrome);
    ob('paint', Q, [0, 0.8, 0.22], [0.045, 0, 0], [0, 0.04, 0], [0, 0, 0.03], C.dGrey); ob('paint', Q, [0, 0.8, 0.252], [0.025, 0, 0], [0, 0.022, 0], [0, 0, 0.003], C.lgrey);
    for (const sx of [-1, 1]) { K.beam(Bp, Q(sx * 0.04, 0.79, 0.23), Q(sx * 0.125, 0.805, 0.235), 0.035, C.black); K.beam(Bp, Q(sx * 0.125, 0.79, 0.235), Q(sx * 0.15, 0.935, 0.245), 0.042, C.black); }
    ob('paint', Q, [-0.15, 0.94, 0.25], [0.011, 0, 0], [0, 0.008, 0], [0, 0, 0.011], C.red); ob('paint', Q, [0.15, 0.94, 0.25], [0.008, 0, 0], [0, 0.008, 0], [0, 0, 0.008], C.dGrey);
    ob('paint', P, [0.12, 0.81, 0.07], [0.1, 0, 0], [0, 0.05, 0], [0, 0, 0.07], C.black);
    [[0.06, C.black], [0.12, C.blue], [0.18, C.red]].forEach(([x, col]) => { K.beam(Bm, P(x, 0.86, 0.06), P(x, 0.94, 0.11), 0.012, C.chrome); ob('paint', P, [x, 0.95, 0.115], [0.016, 0, 0], [0, 0.016, 0], [0, 0, 0.016], col); });
  };
  /** polish: Frasca sim seat (replaces the office chair): pedestal on a rail base, cushion with bolsters, a backrest reclined
   *  12 degrees with side wings, headrest, the FRASCA badge on the back */
  const simSeat = (x, z, ry) => {
    const P = SP(x, z, ry), cb = Math.cos(0.21), sb = Math.sin(0.21), up = (h) => [0, cb * h, sb * h], th = (t) => [0, -sb * t, cb * t], bc = (h, lx = 0) => [lx, 0.52 + h * cb, 0.25 + h * sb];
    ob('metal', P, [0, 0.03, 0.02], [0.22, 0, 0], [0, 0.03, 0], [0, 0, 0.3], C.dGrey); ob('metal', P, [0, 0.24, 0.02], [0.05, 0, 0], [0, 0.19, 0], [0, 0, 0.05], C.dGrey);
    ob('paint', P, [0, 0.47, 0], [0.25, 0, 0], [0, 0.05, 0], [0, 0, 0.25], C.seat);
    for (const sx of [-1, 1]) { ob('paint', P, [sx * 0.22, 0.545, 0], [0.04, 0, 0], [0, 0.035, 0], [0, 0, 0.24], C.black); ob('paint', P, bc(0.3, sx * 0.22), [0.04, 0, 0], up(0.28), th(0.08), C.black); }
    ob('paint', P, bc(0.36), [0.24, 0, 0], up(0.36), th(0.06), C.seat); ob('paint', P, bc(0.84), [0.14, 0, 0], up(0.1), th(0.06), C.seat);
    const rq = (h, lx) => { const c = bc(h, lx); return P(c[0], c[1] - sb * 0.062, c[2] + cb * 0.062); };
    qn(B('atlas'), rq(0.42, -0.2), rq(0.42, 0.2), rq(0.56, 0.2), rq(0.56, -0.2), sub(P(0, -sb, cb), P(0, 0, 0)), UV(A.frasca));
  };
  const nav = (ax, az, bx, bz, w) => { if (live) return; const p = K.toW(ax, az), q = K.toW(bx, bz); K.navOpen.push([p[0], p[1], q[0], q[1], w]); };

  // ================================================================ floors (shed, wing, opening), floor colliders
  hq('carpet', SX0, SZ0, SX1, 7.45, 0, false);
  hq('epoxy', SX0, 7.45, SX1, SZ1, 0, false);
  hq('vinyl', WX1, OZ0, SX0, OZ1, 0, false);
  hq('carpet', WX0, WZ0, WX1, P1Z, 0, false);
  hq('vinyl', WX0, P1Z, WX1, P2Z + PT, 0, false);
  hq('carpet', WX0, P2Z + PT, WX1, WZ1, 0, false);
  hq('metal', WLX - 0.01, EZ0, WX0, EZ1, 0, false, 1, C.silver); // threshold through the entrance reveal
  hq('paint', WX0, EZ0 + 0.1, WX0 + 1.5, EZ1 - 0.1, 0.006, false, 1, C.mat); // walk-off mat
  solid(WLX, 0, 0, WLZ, -0.6, 0, 'stone');
  solid(0, 0, SL, SLZ, -0.6, 0, 'concrete');
  yield;

  // ================================================================ shed shell: liner walls, gable ends, deck, rafters, duct, LED strips
  const HO = { u0: OZ0, u1: OZ1, y0: 0, y1: OH };
  face('liner', 'z', SX0, 1, SZ0, SZ1, 0, SC, [HO]);
  vq('liner', 'z', SX1, -1, SZ0, 22, 0, SC); vq('paint', 'z', SX1, -1, 22, SZ1, 0, SC, 1, C.navy);
  vq('liner', 'x', SZ0, 1, SX0, SX1, 0, SC);
  vq('liner', 'x', SZ1, -1, SX0, 10.5, 0, SC); vq('paint', 'x', SZ1, -1, 10.5, SX1, 0, SC, 1, C.navy);
  const gq = (k, c, s, xa, xb, col) => qn(B(k, !!col), [xa, SC, c], [xb, SC, c], [xb, dk(xb), c], [xa, dk(xa), c], [0, 0, s], [[xa, SC], [xb, SC], [xb, dk(xb)], [xa, dk(xa)]], col);
  gq('liner', SZ0, 1, SX0, RX); gq('liner', SZ0, 1, RX, SX1);
  gq('liner', SZ1, -1, SX0, RX); gq('liner', SZ1, -1, RX, 10.5); gq('paint', SZ1, -1, 10.5, SX1, C.navy);
  const dq = (k, xa, xb, z0, z1, col) => qn(B(k, !!col), [xa, dk(xa), z0], [xb, dk(xb), z0], [xb, dk(xb), z1], [xa, dk(xa), z1], [0, -1, 0], [[z0, xa], [z0, xb], [z1, xb], [z1, xa]], col);
  dq('deck', SX0, RX, SZ0, 22); dq('deck', RX, SX1, SZ0, 22); dq('deck', SX0, RX, 22, SZ1); dq('deck', RX, 10.5, 22, SZ1); dq('paint', 10.5, SX1, 22, SZ1, C.navyD);
  // rafters every 3.2 m, a ridge beam, the spiral duct on hangers with diffusers
  { const Bp = B('paint', true);
    for (let z = 1.6; z < SZ1; z += 3.2) { K.beam(Bp, [SX0, SC - 0.12, z], [RX, dk(RX) - 0.12, z], 0.22, z > 22 ? C.navyD : C.white); K.beam(Bp, [RX, dk(RX) - 0.12, z], [SX1, SC - 0.12, z], 0.22, z > 22 ? C.navyD : C.white); }
    K.beam(Bp, [RX, dk(RX) - 0.1, SZ0], [RX, dk(RX) - 0.1, SZ1], 0.16, C.white);
    cylZ('metal', RX, 7.1, SZ0 + 0.3, SZ1 - 0.3, 0.32, 14, C.silver);
    for (let z = 3.2; z < SZ1; z += 3.2) { K.beam(B('metal', true), [RX, 7.42, z], [RX, dk(RX) - 0.2, z], 0.03, C.dGrey); box('metal', RX - 0.24, 6.7, z + 1.3, RX + 0.24, 6.8, z + 1.78, C.lgrey); }
  }
  // LED strip fixtures in four rows, hung 0.6 m under the deck
  for (const x of [3.6, 7.0, 12.6, 16.0]) for (let z = 1.2; z < SZ1 - 2; z += 4.2) {
    const y = dk(x) - 0.6; box('paint', x - 0.09, y, z, x + 0.09, y + 0.07, z + 2.6, C.white); hq('light', x - 0.07, z + 0.05, x + 0.07, z + 2.55, y - 0.003, true);
    K.beam(B('metal', true), [x, y + 0.07, z + 0.3], [x, dk(x) - 0.02, z + 0.3], 0.012, C.dGrey); K.beam(B('metal', true), [x, y + 0.07, z + 2.3], [x, dk(x) - 0.02, z + 2.3], 0.012, C.dGrey);
  }
  // closed blinds over the west windows (opaque from outside), base trim
  for (const [z0, z1] of BLINDS) {
    wb('paint', 'z', SX0, SX0 + 0.04, z0 - 0.06, z1 + 0.06, by0 - 0.06, by1 + 0.06, C.lgrey);
    vq('paint', 'z', SX0 + 0.042, 1, z0, z1, by0, by1, 1, C.blind);
    for (let y = by0 + 0.07; y < by1; y += 0.075) vq('paint', 'z', SX0 + 0.044, 1, z0, z1, y, y + 0.012, 1, C.blindD);
  }
  for (const [ax, c, s, u0, u1] of [['z', SX0, 1, SZ0, OZ0], ['z', SX0, 1, OZ1, SZ1], ['x', SZ0, 1, SX0, SX1], ['z', SX1, -1, SZ0, 22], ['x', SZ1, -1, SX0, 3.81]]) wb('paint', ax, c, c + s * 0.015, u0, u1, 0, 0.1, C.dGrey);
  yield;

  // ================================================================ shed north wall: TVs, closed glazed doors, exit; south wall: apron door leaves
  for (const [u0, u1] of [[2.4, 5.2], [14.4, 17.2]]) tv('x', SZ0, 1, u0, u1, 2.0, 3.575, 'vis', UP(V.tv));
  { const x0 = 7.61, x1 = 12.01, n = 4, w = (x1 - x0) / n;
    wb('paint', 'x', SZ0, SZ0 + 0.06, x0 - 0.08, x1 + 0.08, 2.6, 2.7, C.bronze);
    for (let i = 0; i < n; i++) { const a = x0 + i * w; vq('paint', 'x', SZ0 + 0.03, 1, a + 0.05, a + w - 0.05, 0.12, 2.55, 1, C.frost); wb('paint', 'x', SZ0, SZ0 + 0.06, a, a + 0.05, 0, 2.6, C.bronze); wb('paint', 'x', SZ0, SZ0 + 0.06, a + w - 0.05, a + w, 0, 2.6, C.bronze); wb('paint', 'x', SZ0, SZ0 + 0.06, a, a + w, 0, 0.12, C.bronze); wb('metal', 'x', SZ0 + 0.06, SZ0 + 0.1, a + 0.12, a + w - 0.12, 1.0, 1.05, C.chrome); }
    exitSign('x', SZ0, 1, (x0 + x1) / 2, 2.76);
  }
  { const x0 = 3.81, x1 = 15.81, n = 4, w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) { const a = x0 + i * w, d = i % 2 ? 0.03 : 0.07; wb('paint', 'x', SZ1, SZ1 - d, a, a + w, 0, dH, i < 2 ? C.door : C.navy); for (let y = 0.6; y < dH; y += 0.6) wb('paint', 'x', SZ1 - d, SZ1 - d - 0.012, a + 0.05, a + w - 0.05, y, y + 0.03, i < 2 ? C.grey : C.navyD); }
    wb('metal', 'x', SZ1, SZ1 - 0.2, x0 - 0.2, x1 + 0.2, dH, dH + 0.25, C.grey);
    exitSign('x', SZ1, -1, 2.6, 2.4);
  }
  yield;

  // ================================================================ wing shell: walls with window / entrance / opening holes, jambs, sills, ceiling, troffers
  { const ins = (u0, u1, y0, y1) => ({ u0: u0 + 0.01, u1: u1 - 0.01, y0: y0 + 0.01, y1: y1 - 0.01 });
    const hW = WWIN.map(([a, b]) => ins(a, b, wy0, wy1)), hE = { u0: EZ0 + 0.01, u1: EZ1 - 0.01, y0: 0, y1: ey1 - 0.01 };
    face('paint', 'z', WX0, 1, WZ0, WZ1, 0, WC, [...hW, hE], C.wall);
    for (const hh of [...hW, hE]) jambs('z', WX0 - 0.03, WX0, hh, C.white);
    for (const hh of hW) wb('paint', 'z', WX0 - 0.03, WX0 + 0.05, hh.u0 - 0.05, hh.u1 + 0.05, hh.y0 - 0.03, hh.y0, C.white);
    const hN = NWIN.map(([a, b]) => ins(a, b, wy0, wy1)), hS = SWIN.map(([a, b]) => ins(a, b, wy0, wy1));
    face('paint', 'x', WZ0, 1, WX0, WX1, 0, WC, hN, C.wall); for (const hh of hN) { jambs('x', WZ0 - 0.03, WZ0, hh, C.white); wb('paint', 'x', WZ0 - 0.03, WZ0 + 0.05, hh.u0 - 0.05, hh.u1 + 0.05, hh.y0 - 0.03, hh.y0, C.white); }
    face('paint', 'x', WZ1, -1, WX0, WX1, 0, WC, hS, C.wall); for (const hh of hS) { jambs('x', WZ1, WZ1 + 0.03, hh, C.white); wb('paint', 'x', WZ1 - 0.05, WZ1 + 0.03, hh.u0 - 0.05, hh.u1 + 0.05, hh.y0 - 0.03, hh.y0, C.white); }
    face('paint', 'z', WX1, -1, WZ0, WZ1, 0, WC, [HO], C.wall);
    jambs('z', WX1, SX0, HO, C.white);
    for (const [c, s] of [[WX1, -1], [SX0, 1]]) { wb('metal', 'z', c, c + s * 0.03, OZ0 - 0.06, OZ0, 0, OH + 0.06, C.silver); wb('metal', 'z', c, c + s * 0.03, OZ1, OZ1 + 0.06, 0, OH + 0.06, C.silver); wb('metal', 'z', c, c + s * 0.03, OZ0 - 0.06, OZ1 + 0.06, OH, OH + 0.06, C.silver); }
    exitSign('z', SX0, 1, (OZ0 + OZ1) / 2, OH + 0.14);
    // base trim
    for (const [ax, c, s, u0, u1] of [['z', WX0, 1, WZ0, EZ0], ['z', WX0, 1, EZ1, WZ1], ['x', WZ0, 1, WX0, WX1], ['x', WZ1, -1, WX0, WX1], ['z', WX1, -1, WZ0, OZ0], ['z', WX1, -1, OZ1, WZ1]]) wb('paint', ax, c, c + s * 0.012, u0, u1, 0, 0.1, C.dGrey);
  }
  hq('ceil', WX0, WZ0, WX1, WZ1, WC, true);
  for (const z of [1.6, 3.6, 6.4, 8.8, 11.2, 14.0, 16.0]) for (const x of [-4.6, -1.7]) { hq('light', x - 0.3, z - 0.6, x + 0.3, z + 0.6, WC - 0.004, true); K.lightPool(x, z, 1.6, { intensity: 0.16 }); }
  // partitions with their doors (leaf standing open into the ops / briefing room)
  for (const [z, into] of [[P1Z, -1], [P2Z, 1]]) {
    const z1 = z + PT;
    sbox('paint', WX0, 0, z, PDX0, WC, z1, 'plaster', C.wall); sbox('paint', PDX1, 0, z, WX1, WC, z1, 'plaster', C.wall);
    box('paint', PDX0, 2.2, z, PDX1, WC, z1, C.wall); solid(PDX0, z, PDX1, z1, 2.2, WC, 'plaster', true);
    for (const u of [PDX0 - 0.05, PDX1]) box('paint', u, 0, z - 0.015, u + 0.05, 2.25, z1 + 0.015, C.grey);
    box('paint', PDX0 - 0.05, 2.2, z - 0.015, PDX1 + 0.05, 2.25, z1 + 0.015, C.grey);
    const zl = into < 0 ? z - 0.9 : z1, zh = into < 0 ? z : z1 + 0.9;
    box('paint', PDX1 - 0.05, 0.01, zl, PDX1 - 0.01, 2.18, zh, C.wood);
    for (const s of [-1, 1]) wb('paint', 'x', s < 0 ? z : z1, (s < 0 ? z : z1) + s * 0.012, WX0, PDX0 - 0.05, 0, 0.1, C.dGrey);
  }
  yield;

  // ================================================================ lobby: wall graphic, signs, benches, schedule screen, poster, extinguisher, entrance leaves
  { const zf = P1Z + PT;
    wb('paint', 'x', zf, zf + 0.02, -5.85, -2.45, 1.4, 2.02, C.black);
    panel('x', zf + 0.022, 1, -5.8, -2.5, 1.45, 1.97, A.lobby);
    panel('x', zf + 0.004, 1, PDX0, PDX1, 2.32, 2.57, A.ops);
    panel('x', P2Z - 0.004, -1, PDX0, PDX1, 2.32, 2.57, A.brief);
    for (const [z0, z1] of [[zf, zf + 0.45], [P2Z - 0.45, P2Z]]) {
      box('paint', -5.6, 0.4, z0 + 0.02, -3.0, 0.45, z1 - 0.02, C.wood);
      for (const x of [-5.45, -3.15]) box('paint', x - 0.04, 0, z0 + 0.06, x + 0.04, 0.4, z1 - 0.06, C.black);
      solid(-5.6, z0, -3.0, z1, 0, 0.45, 'wood');
    }
    tv('z', WX1, -1, 5.6, 7.4, 1.3, 2.3, 'screen', UV(MON[2]));
    wb('paint', 'z', WX1, WX1 - 0.02, 10.9, 11.5, 1.2, 2.1, C.black); panel('z', WX1 - 0.022, -1, 10.92, 11.48, 1.22, 2.08, A.poster);
    cylY('paint', WX1 - 0.1, 11.85, 0.3, 0.78, 0.08, 8, C.red); box('paint', WX1 - 0.12, 0.78, 11.83, WX1 - 0.08, 0.86, 11.87, C.black);
    exitSign('z', WX0, 1, (DZ0 + DZ1) / 2, 2.73);
    // the entrance door pair, swung in against the sidelight mullions (the module hides its closed leaves while this shows)
    for (const [zh, s] of [[DZ0, 1], [DZ1, -1]]) {
      const z = zh + s * 0.04, xa = WLX + 0.17, xb = xa + 0.6;
      box('metal', xa, 0, z - 0.025, xa + 0.05, tr, z + 0.025, C.bronze); box('metal', xb - 0.05, 0, z - 0.025, xb, tr, z + 0.025, C.bronze);
      box('metal', xa, 0, z - 0.025, xb, 0.22, z + 0.025, C.bronze); box('metal', xa, tr - 0.06, z - 0.025, xb, tr, z + 0.025, C.bronze);
      vq('glass', 'x', z, s, xa + 0.05, xb - 0.05, 0.22, tr - 0.06);
      box('metal', xb - 0.1, 0.9, z - 0.07, xb - 0.08, 1.6, z + 0.07, C.chrome);
    }
  }
  yield;

  // ================================================================ operations room and briefing room
  { // ops: monitor wall on fabric (east wall), dispatch desk with monitors, chairs
    wb('paint', 'z', WX1, WX1 - 0.03, 0.8, 4.4, 0.85, 2.8, C.fabricB);
    [[0.95, 2.55, 1.85, 2.7, 0], [2.65, 4.25, 1.85, 2.7, 1], [0.95, 2.55, 0.95, 1.8, 3], [2.65, 4.25, 0.95, 1.8, 2]].forEach(([z0, z1, y0, y1, k]) => tv('z', WX1 - 0.03, -1, z0, z1, y0, y1, 'screen', UV(MON[k])));
    // desk ends at z 4.0: a 0.98 m way between it and the partition from the door
    box('paint', -2.6, 0.72, 0.8, -1.8, 0.76, 4.0, C.desk); box('paint', -1.86, 0.05, 0.8, -1.82, 0.72, 4.0, C.cGrey);
    for (const z of [0.85, 3.95]) box('paint', -2.58, 0, z - 0.03, -1.82, 0.72, z + 0.03, C.cGrey);
    [[1.3, 0], [2.4, 1], [3.5, 3]].forEach(([z, k]) => { box('paint', -2.02, 0.76, z - 0.06, -1.98, 0.95, z + 0.06, C.black); box('paint', -2.05, 0.93, z - 0.29, -2.01, 1.27, z + 0.29, C.black); panel('z', -2.052, -1, z - 0.27, z + 0.27, 0.95, 1.25, MON[k], 'screen'); box('paint', -2.45, 0.76, z - 0.22, -2.3, 0.78, z + 0.22, C.dGrey); });
    solid(-2.6, 0.8, -1.8, 4.0, 0, 1.3, 'wood');
    for (const z of [1.3, 2.4, 3.5]) chair(-3.2, z, -PI / 2, C.fabricB);
    panel('x', WZ0 + 0.004, 1, -3.55, -2.68, 1.2, 2.5, A.poster);
  }
  { // briefing: table, eight chairs, slide screen, whiteboard
    box('paint', -4.4, 0.72, 14.4, -1.8, 0.76, 15.6, C.wood);
    for (const [x, z] of [[-4.25, 14.55], [-1.95, 14.55], [-4.25, 15.45], [-1.95, 15.45]]) box('paint', x - 0.03, 0, z - 0.03, x + 0.03, 0.72, z + 0.03, C.dGrey);
    solid(-4.4, 14.4, -1.8, 15.6, 0, 0.76, 'wood');
    for (const x of [-3.95, -3.1, -2.25]) { chair(x, 14.0, PI, C.fabricB); chair(x, 16.0, 0, C.fabricB); }
    chair(-4.8, 15.0, -PI / 2, C.fabricB); chair(-1.4, 15.0, PI / 2, C.fabricB);
    tv('z', WX1, -1, 13.6, 16.4, 0.9, 2.475, 'screen', UV(A.slide));
    const zb = P2Z + PT;
    wb('metal', 'x', zb, zb + 0.03, -5.65, -3.35, 0.85, 2.05, C.silver); panel('x', zb + 0.032, 1, -5.6, -3.4, 0.9, 2.0, A.board);
    wb('metal', 'x', zb, zb + 0.08, -5.6, -3.4, 0.86, 0.89, C.silver);
  }
  yield;

  // ================================================================ GA / RTD lab: two rows of five consoles facing north
  for (const zr of LABZ) for (const cx of LABX) {
    box('paint', cx - 0.8, 0, zr - 0.6, cx + 0.8, 0.74, zr + 0.2, C.cGrey);
    box('paint', cx - 0.8, 0.74, zr - 0.6, cx + 0.8, 1.32, zr + 0.18, C.cGrey);
    avionics('x', zr + 0.182, 1, cx); // polish: screens, gauges, switches, yoke, throttle quadrant
    box('paint', cx - 0.82, 1.32, zr - 0.62, cx + 0.82, 1.4, zr + 0.3, C.white);
    box('paint', cx - 0.8, 1.4, zr - 0.6, cx + 0.8, 2.08, zr - 0.45, C.white);
    img('vis', 'x', zr - 0.448, 1, cx - 0.75, cx + 0.75, 1.44, 2.04, UP(V.wide));
    panel('x', zr - 0.602, -1, cx - 0.3, cx + 0.3, 1.63, 1.85, A.rtd);
    chair(cx - 0.33, zr + 0.85, 0, C.red);
    solid(cx - 0.8, zr - 0.6, cx + 0.8, zr + 0.35, 0, 2.1, 'metal');
  }
  K.lightPool(9.8, 4.4, 6, { intensity: 0.18, sx: 1.5 });
  yield;

  // ================================================================ Redbird XWIND pair behind barriers
  for (const c of RBX) {
    box('paint', c - 0.95, 0, 13.4, c + 0.95, 0.25, 16.0, C.black);
    for (const s of [-1, 1]) {
      box('paint', c + s * 0.75 - 0.03, 0.25, 13.6, c + s * 0.75 + 0.03, 1.15, 15.8, C.white);
      img('atlas', 'z', c + s * 0.782, s, 13.62, 15.78, 0.3, 1.13, UV(A.rb));
    }
    box('paint', c - 0.72, 0.25, 13.6, c + 0.72, 1.22, 13.75, C.white);
    img('inst', 'x', 13.752, 1, c - 0.5, c - 0.02, 0.8, 1.17, UP(I.pfd)); img('inst', 'x', 13.752, 1, c + 0.02, c + 0.5, 0.8, 1.17, UP(I.mfd));
    box('paint', c - 0.6, 1.2, 13.6, c + 0.6, 1.27, 13.92, C.black);
    box('paint', c - 0.72, 0.25, 15.74, c + 0.72, 0.92, 15.8, C.white); panel('x', 15.802, 1, c - 0.42, c + 0.42, 0.45, 0.87, A.rbLabel);
    hq('paint', c - 0.72, 13.75, c + 0.72, 15.74, 0.26, false, 1, C.dGrey);
    box('paint', c - 0.04, 0.85, 13.75, c + 0.04, 0.93, 14.1, C.black); box('paint', c - 0.2, 0.82, 14.08, c + 0.2, 0.98, 14.13, C.black);
    // racing seat: shell, bolsters, headrest
    box('paint', c - 0.27, 0.5, 14.72, c + 0.27, 0.62, 15.25, C.black); box('paint', c - 0.27, 0.6, 15.18, c + 0.27, 1.32, 15.3, C.black);
    for (const s of [-1, 1]) box('paint', c + s * 0.25 - 0.04, 0.6, 14.75, c + s * 0.25 + 0.04, 1.0, 15.28, C.seat);
    box('paint', c - 0.03, 0.62, 15.0, c + 0.03, 1.2, 15.18, C.red);
    // arc frame over the rear
    { const Bp = B('paint', true), P = (t) => [c - 0.95 * Math.cos(t * PI), 0.25 + 1.6 * Math.sin(t * PI), 15.95]; for (let k = 0; k < 8; k++) K.beam(Bp, P(k / 8), P((k + 1) / 8), 0.09, C.black); }
    // screen stand and three screens (runway visual in thirds)
    for (const s of [-1, 1]) box('paint', c + s * 1.1 - 0.04, 0, 12.62, c + s * 1.1 + 0.04, 1.0, 12.9, C.black);
    box('paint', c - 1.3, 0.94, 12.7, c + 1.3, 1.0, 12.86, C.black);
    box('paint', c - 0.54, 0.98, 12.8, c + 0.54, 1.64, 12.86, C.black); img('vis', 'x', 12.862, 1, c - 0.5, c + 0.5, 1.01, 1.61, UP(V.third(1)));
    for (const s of [-1, 1]) {
      const a = [c + s * 0.52, 12.83], b = [c + s * (0.52 + 0.95 * Math.cos(PI / 6)), 12.83 + 0.95 * Math.sin(PI / 6)], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      K.box(B('paint', true), m[0] - s * 0.5 * 0.03, 1.31, m[1] - 0.866 * 0.03, 1.02, 0.66, 0.04, s * PI / 6, C.black);
      const n = [-s * 0.5, 0, 0.866], [l, r] = s < 0 ? [b, a] : [a, b];
      fq('vis', l, r, 1.01, 1.61, n, UP(V.third(s < 0 ? 0 : 2)));
    }
    // control box with red and green buttons
    box('paint', c + 1.0, 0, 15.6, c + 1.4, 1.0, 16.2, C.white);
    box('paint', c + 1.08, 1.0, 15.75, c + 1.16, 1.03, 15.83, C.red); box('paint', c + 1.24, 1.0, 15.75, c + 1.32, 1.03, 15.83, C.green);
    box('paint', c + 1.05, 1.0, 15.95, c + 1.35, 1.02, 16.15, C.dGrey);
    solid(c - 1.42, 12.5, c + 1.45, 16.4, 0, 2.2, 'metal');
  }
  barrier([8.3, 13.0], [8.3, 19.2]); barrier([SX0 + 0.05, 19.2], [8.3, 19.2]);
  solid(8.25, 13.0, 8.35, 19.25, 0, 1.1, 'metal'); solid(SX0, 19.15, 8.35, 19.25, 0, 1.1, 'metal');
  K.lightPool(4.7, 15.2, 4.5, { intensity: 0.16 });
  yield;

  // ================================================================ Frasca cubicles (east wall)
  for (const z of FZ) { box('paint', 13.6, 0, z - 0.03, SX1, 1.8, z + 0.03, C.fabric); box('metal', 13.6, 1.8, z - 0.035, SX1, 1.83, z + 0.035, C.silver); solid(13.6, z - 0.03, SX1, z + 0.03, 0, 1.83, 'fabric'); }
  for (let i = 0; i + 1 < FZ.length; i++) {
    const zc = (FZ[i] + FZ[i + 1]) / 2;
    box('paint', 17.4, 0, zc - 0.85, SX1, 0.75, zc + 0.85, C.cGrey);
    box('paint', 17.55, 0.75, zc - 0.72, 17.95, 1.3, zc + 0.72, C.cGrey);
    avionics('z', 17.548, -1, zc); // polish: as the RTD consoles
    box('paint', 17.55, 1.3, zc - 0.3, 17.6, 1.46, zc + 0.3, C.black); panel('z', 17.548, -1, zc - 0.24, zc + 0.24, 1.3, 1.46, A.frasca);
    tv('z', SX1, -1, zc - 0.8, zc + 0.8, 1.5, 2.4, 'vis', UP(V.tv));
    simSeat(16.62, zc - 0.33, -PI / 2); // polish: a sim seat, not an office chair
    solid(17.4, zc - 0.85, SX1, zc + 0.85, 0, 1.5, 'metal');
  }
  yield;

  // ================================================================ Boeing 737-800 FTD enclosure
  { const { x0, x1, z0, z1, h: H, t, dx0, dx1 } = B7, Hd = 2.2, hD = { u0: dx0, u1: dx1, y0: 0, y1: Hd };
    vq('paint', 'z', x0, -1, z0, z1, 0, H + 0.1, 1, C.encl); vq('paint', 'z', x0 + t, 1, z0 + t, z1 - t, 0, H, 1, C.black);
    vq('paint', 'z', x1, 1, z0, z1, 0, H + 0.1, 1, C.encl); vq('paint', 'z', x1 - t, -1, z0 + t, z1 - t, 0, H, 1, C.black);
    vq('paint', 'x', z0, -1, x0, x1, 0, H + 0.1, 1, C.encl); vq('paint', 'x', z0 + t, 1, x0 + t, x1 - t, 0, H, 1, C.black);
    face('paint', 'x', z1, 1, x0, x1, 0, H + 0.1, [hD], C.encl); face('paint', 'x', z1 - t, -1, x0 + t, x1 - t, 0, H, [hD], C.black);
    jambs('x', z1 - t, z1, hD, C.grey);
    hq('paint', x0, z0, x1, z1, H + 0.1, false, 1, C.encl); hq('paint', x0 + t, z0 + t, x1 - t, z1 - t, H, true, 1, C.black);
    for (let u = x0 + 1.2; u < x1 - 0.2; u += 1.2) for (const [zz, s] of [[z0, -1], [z1, 1]]) if (u < dx0 - 0.05 || u > dx1 + 0.05) wb('paint', 'x', zz, zz + s * 0.01, u - 0.012, u + 0.012, 0, H + 0.1, C.lgrey);
    for (let u = z0 + 1.2; u < z1 - 0.2; u += 1.2) for (const [xx, s] of [[x0, -1], [x1, 1]]) wb('paint', 'z', xx, xx + s * 0.01, u - 0.012, u + 0.012, 0, H + 0.1, C.lgrey);
    panel('x', z1 + 0.003, 1, 2.0, 4.2, 2.35, 2.66, A.b737); panel('z', x1 + 0.003, 1, 28.2, 30.4, 2.35, 2.66, A.b737);
    hq('carpet', x0 + t, z0 + t, x1 - t, z1 - t, 0.004, false);
    // curved visual (cumulus), panel, glareshield, window posts, overhead, pedestal, seats, instructor station
    { const n = 20, r = 2.6, cx = 5, cz = 29.6, Bv = B('vis'), [[u0, v1], [u1], , [, v0]] = UP(V.cu);
      for (let i = 0; i < n; i++) {
        const a0 = (-75 + (150 * i) / n) * PI / 180, a1 = (-75 + (150 * (i + 1)) / n) * PI / 180, am = (a0 + a1) / 2, p = (a, y) => [cx + r * Math.sin(a), y, cz - r * Math.cos(a)];
        const ua = u0 + (u1 - u0) * i / n, ub = u0 + (u1 - u0) * (i + 1) / n;
        qn(Bv, p(a0, 0.6), p(a1, 0.6), p(a1, 3.0), p(a0, 3.0), [-Math.sin(am), 0, Math.cos(am)], [[ua, v1], [ub, v1], [ub, v0], [ua, v0]]);
      }
    }
    box('paint', 3.2, 0, 28.3, 6.8, 1.32, 28.55, C.dGrey); img('inst', 'x', 28.552, 1, 3.75, 6.25, 0.6, 1.3, UP(I.b737));
    box('paint', 3.2, 1.3, 28.25, 6.8, 1.42, 28.75, C.black);
    for (const x of [3.3, 4.35, 5.65, 6.7]) K.beam(B('paint', true), [x, 1.42, 28.5], [x, 2.32, 28.72], 0.07, C.black);
    box('paint', 3.85, 2.45, 28.7, 6.15, 2.6, 29.5, C.black);
    qn(B('inst'), [3.9, 2.3, 28.75], [6.1, 2.3, 28.75], [6.1, 2.45, 29.45], [3.9, 2.45, 29.45], [0, -1, 0.2], UP(I.over));
    box('paint', 4.7, 0, 28.4, 5.3, 0.9, 29.6, C.dGrey);
    for (const x of [4.88, 5.12]) box('paint', x - 0.02, 0.9, 28.7, x + 0.02, 1.05, 28.78, C.black);
    for (const x of [4.25, 5.75]) chair(x, 29.45, 0, C.seat, true);
    box('paint', 7.4, 0, 30.4, 8.3, 0.75, 32.4, C.cGrey);
    [[30.6, 31.3, 1], [31.5, 32.2, 3]].forEach(([za, zb, k]) => { box('paint', 7.72, 0.75, za - 0.02, 7.76, 1.27, zb + 0.02, C.black); panel('z', 7.718, -1, za, zb, 0.85, 1.25, MON[k], 'screen'); });
    chair(6.9, 31.4, -PI / 2, C.seat);
    // colliders: walls (door gap), lintel, roof, the panel / visual block, pedestal, seats, desk
    solid(x0, z0, x0 + t, z1, 0, H + 0.1, 'metal'); solid(x1 - t, z0, x1, z1, 0, H + 0.1, 'metal'); solid(x0, z0, x1, z0 + t, 0, H + 0.1, 'metal');
    solid(x0, z1 - t, dx0, z1, 0, H + 0.1, 'metal'); solid(dx1, z1 - t, x1, z1, 0, H + 0.1, 'metal'); solid(dx0, z1 - t, dx1, z1, Hd, H + 0.1, 'metal', true);
    solid(x0, z0, x1, z1, H, H + 0.1, 'metal', true);
    solid(x0 + t, z0 + t, x1 - t, 28.95, 0, H, 'metal', true);
    solid(4.7, 28.95, 5.3, 29.6, 0, 0.9, 'metal');
    for (const x of [4.25, 5.75]) solid(x - 0.3, 29.15, x + 0.3, 29.8, 0, 1.2, 'fabric');
    solid(7.4, 30.4, 8.3, 32.4, 0, 1.27, 'metal');
    K.lightPool(5, 31.4, 2.2, { intensity: 0.26 });
  }
  yield;

  // ================================================================ Hawker 900XP full-motion sim: navy bay, rails, platform, hexapod, pod, access stair
  hq('paint', HRX + 0.03, HRZ + 0.03, SX1, SZ1, 0.003, false, 1, C.floorD);
  for (const [x0, z0, x1, z1] of [[HRX + 0.3, HRZ + 0.3, SX1 - 0.3, HRZ + 0.4], [HRX + 0.3, SZ1 - 0.4, SX1 - 0.3, SZ1 - 0.3], [HRX + 0.3, HRZ + 0.3, HRX + 0.4, SZ1 - 0.3], [SX1 - 0.4, HRZ + 0.3, SX1 - 0.3, SZ1 - 0.3],
    [12.0, 26.6, 18.0, 26.7], [12.0, 35.3, 18.0, 35.4], [12.0, 26.6, 12.1, 35.4], [17.9, 26.6, 18.0, 35.4]]) hq('paint', x0, z0, x1, z1, 0.006, false, 1, C.yellow);
  rail([HRX, HRZ], [HRX, SZ1 - 0.02]); rail([HRX, HRZ], [SX1 - 0.02, HRZ]);
  solid(HRX - 0.03, HRZ, HRX + 0.03, SZ1, 0, 1.1, 'metal'); solid(HRX, HRZ - 0.03, SX1, HRZ + 0.03, 0, 1.1, 'metal');
  for (const [ax, c, s, u] of [['x', HRZ - 0.04, -1, 15], ['z', HRX - 0.04, -1, 30.5]]) { wb('paint', ax, c, c - s * 0.02, u - 0.74, u + 0.74, 0.7, 0.98, C.black); panel(ax, c + s * 0.002, s, u - 0.7, u + 0.7, 0.74, 0.94, A.caution); }
  { const Bm = B('metal', true), Bp = B('paint', true);
    box('paint', 12.9, 1.95, 28.4, 17.1, 2.22, 33.6, C.dGrey);
    for (let k = 0; k < 6; k++) {
      const ab = (k * 60 + (k % 2 ? 12 : -12)) * PI / 180, at = (Math.floor(k / 2) * 120 + 60 + (k % 2 ? -14 : 14) - 60) * PI / 180;
      const b = [HX + 2.1 * Math.cos(ab), 0.12, HZ + 2.1 * Math.sin(ab)], t = [HX + 1.5 * Math.cos(at), 1.96, HZ + 1.5 * Math.sin(at)], m = [b[0] + (t[0] - b[0]) * 0.55, b[1] + (t[1] - b[1]) * 0.55, b[2] + (t[2] - b[2]) * 0.55];
      K.beam(Bp, b, m, 0.2, C.grey); K.beam(Bm, m, t, 0.1, C.chrome);
      box('paint', b[0] - 0.2, 0, b[2] - 0.2, b[0] + 0.2, 0.12, b[2] + 0.2, C.dGrey);
    }
    // access stair and platform to the cab's rear door
    box('metal', 14.2, 2.85, 35.0, 15.8, 2.92, 36.4, C.lgrey); box('metal', 14.6, 2.85, 34.0, 15.4, 2.92, 35.0, C.lgrey);
    for (const [x, z] of [[14.25, 35.05], [15.75, 35.05], [14.25, 36.35], [15.75, 36.35]]) K.beam(Bm, [x, 0, z], [x, 2.85, z], 0.08, C.grey);
    for (const z of [35.3, 36.1]) K.beam(Bm, [11.6, 0, z], [14.2, 2.88, z], 0.08, C.grey);
    for (let k = 1; k < 12; k++) { const t = k / 12, x = 11.6 + 2.6 * t, y = 2.88 * t; box('metal', x - 0.11, y - 0.03, 35.3, x + 0.11, y, 36.1, C.lgrey); }
    for (const z of [35.25, 36.15]) { K.beam(Bp, [11.6, 0.95, z], [14.2, 3.85, z], 0.04, C.yellow); K.beam(Bp, [14.2, 3.85, z], [15.8, 3.85, z], 0.04, C.yellow); }
    for (const x of [14.6, 15.4]) K.beam(Bp, [x, 3.85, 34.0], [x, 3.85, 35.0], 0.04, C.yellow);
  }
  if (live) K.group.add(podMesh(K.mat('pod')));
  solid(12.4, 27.0, 17.6, 34.8, 0, 5.8, 'metal', true);
  K.lightPool(HX, HZ, 4.2, { intensity: 0.45, color: 0x3a62ff });
  K.lightPool(5, 36.2, 4, { intensity: 0.14 });
  yield;

  // ================================================================ lights (5), interior boxes, nav
  // perf (V-INT-023: 8 lights for SimCenter and H6 together; there were 8 here): the corridor's three lamps as one with
  // a longer reach, the lobby's low lamp as its floor pool (brighter)
  K.light(-3.1, 2.7, 8.8, { color: 0xfff1dc, intensity: 16, distance: 12 });
  K.light(9.8, 6.2, 4.6, { color: 0xf4f7ff, intensity: 40, distance: 20 });
  K.light(9.8, 6.2, 17.0, { color: 0xf4f7ff, intensity: 40, distance: 22 });
  K.light(HX, 0.8, HZ, { color: 0x3d6bff, intensity: 22, distance: 12 });
  K.light(5.0, 6.0, 36.0, { color: 0xf4f7ff, intensity: 28, distance: 16 });
  const tile = (x0, z0, x1, z1, nx, nz, y0, y1, fog = 0.5) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.interior({ x0: x0 + (x1 - x0) * i / nx, z0: z0 + (z1 - z0) * j / nz, x1: x0 + (x1 - x0) * (i + 1) / nx, z1: z0 + (z1 - z0) * (j + 1) / nz }, y0, y1, { fog }); };
  tile(0, 0, SL, SLZ, 5, 10, -0.3, SC + 1.5);
  tile(WLX, 0, 0, WLZ, 2, 5, -0.3, WC + 0.1, 0); // polish: the wing's small rooms clear (the camera box sets the haze density)
  nav(-7.6, 8.79, -3.1, 8.79, 1.1); nav(-3.1, 5.7, -3.1, 11.9, 2); nav(-3.1, 9.2, 1.5, 9.2, 2);
  nav(-1.6, 3.9, -1.6, 6.0, 0.9); nav(-1.6, 11.8, -1.6, 13.4, 0.9);
  nav(0.6, 9.2, 19, 9.2, 3); nav(0.6, 4.4, 19, 4.4, 1.2); nav(9.75, 7.6, 9.75, 34.5, 2);
  nav(0.6, 36.2, 10.5, 36.2, 2.5); nav(5, 34.6, 5, 31, 0.9); nav(4.7, 11.2, 4.7, 18.5, 0.8); nav(11.5, 21.5, 19, 21.5, 1.2);
}

// ---------------------------------------------------------------- module hook (airport-hangars.js)
/**
 * The SimCenter wing and simulator bay: colliders, light descriptors, interiorBoxes and navOpen now (dry kit at baseY F,
 * origin Pn, yaw along the shed's west wall), meshes in interior.build() (meshOnly kit, sliced). `shell` replaces the
 * module's two footprint prisms (shed and wing) with walls, lintels and roof slabs (world y) so the rooms are walkable.
 * `glass` is the clear glazing the module swaps onto the wing's windows and entrance while the interior shows.
 * Arguments (world): h (terrain height), Pn and P3 (the shed's west wall, north and south ends), b0 / bw (the module's
 * shed and wing slab datums).
 */
export function simInterior({ h, Pn, P3, b0, bw }) {
  const yaw = Math.atan2(P3[0] - Pn[0], P3[1] - Pn[1]), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const toW = (x, z) => [Pn[0] + x * cy + z * sy, Pn[1] - x * sy + z * cy];
  // floor: above the wing slab and 3 cm over the highest terrain under both footprints
  let top = -Infinity;
  for (let i = 0; i <= 13; i++) for (let j = 0; j <= 20; j++) {
    const x = -6.2 + (25.75 * i) / 13, z = 0.1 + (38.55 * j) / 20;
    if (x < 0 && z > 17.55) continue;
    const [wx, wz] = toW(x, z), v = h(wx, wz); if (isFinite(v)) top = Math.max(top, v);
  }
  const F = Math.max(bw + 0.02, isFinite(top) ? top + 0.03 : bw + 0.02);
  const eL = b0 + 7.6 - F, G = { SC: eL - 0.12, dyw: bw - F, by0: b0 - F + 1.0, by1: b0 - F + 2.3, dH: b0 - F + 5.0 };
  const name = 'simcenter-interior', M = mats(), origin = Pn;
  const D = createInterior({ dry: true, baseY: F, origin, yaw, name });
  runPlan(plan(D, false, G));
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();

  // shell (world y): walls from below the falling terrain to the eaves / coping, the opening and entrance lintels, the
  // shed roof in ten bands under its gable, the wing roof slab; elevated pieces go to the far proxy from wbY
  const wbY = F - 2.2, eW = b0 + 7.6, cop = bw + 5.35, pf = { proxyFrom: wbY };
  const sh = (x0, z0, x1, z1, y0, y1, surface = 'metal', o = {}) => ({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => toW(x, z)), baseY: y0, topY: y1, surface, ...o });
  const roofAt = (x) => eW + 0.07 + RISE * Math.max(0, 1 - Math.abs(x - RX) / RX);
  const xs = Array.from({ length: 11 }, (_, k) => -0.12 + (19.86 * k) / 10);
  const shell = [
    // shed: shared wall (opening gap + lintel), west wall south of the wing, east, north, south
    sh(-0.2, -0.12, 0.15, 8.0, wbY, eW), sh(-0.2, 10.4, 0.15, WLZ + 0.12, wbY, eW), sh(-0.2, 8.0, 0.15, 10.4, F + 2.6, eW, 'metal', { noNav: true, ...pf }),
    sh(-0.12, WLZ, 0.15, SLZ + 0.12, wbY, eW), sh(SX1, -0.12, SL + 0.12, SLZ + 0.12, wbY, eW),
    sh(-0.2, -0.12, SL + 0.12, SZ0, wbY, eW), sh(-0.12, SZ1, SL + 0.12, SLZ + 0.12, wbY, eW),
    ...xs.slice(0, -1).map((x0, k) => { const x1 = xs[k + 1], hi = Math.abs(x0 - RX) < Math.abs(x1 - RX) ? x0 : x1; return sh(x0, -0.12, x1, SLZ + 0.12, eW, roofAt(x0 < RX && x1 > RX ? RX : hi) + 0.05, 'metal', pf); }),
    // wing: west wall (entrance gap + lintel), north, south, roof slab
    sh(WLX - 0.12, -0.12, WX0, DZ0, wbY, cop, 'brick'), sh(WLX - 0.12, DZ1, WX0, WLZ + 0.12, wbY, cop, 'brick'),
    sh(WLX - 0.12, DZ0, WX0, DZ1, bw + 2.25, cop, 'brick', { noNav: true, ...pf }),
    sh(WLX - 0.12, -0.12, -0.2, WZ0, wbY, cop, 'brick'), sh(WLX - 0.12, WZ1, -0.2, WLZ + 0.12, wbY, cop, 'brick'),
    sh(WLX - 0.12, -0.12, -0.2, WLZ + 0.12, F + WC + 0.05, bw + 5.04, 'concrete', pf),
  ];
  // the yawed air volumes for render.js' haze (hotspots.js hazeBoxes)
  // polish: fog set (bay 0.5 like its interior boxes, the wing's small rooms clear); unset, both got the default dusty-shed
  // air (7x), which veiled the small wing rooms by day
  const hz = (x, z, hx, hzz, y, hy, fog) => { const c = toW(x, z); return { c: [c[0], y, c[1]], h: [hx, hy, hzz], yaw, fog }; };
  const hazeBoxes = [hz(SL / 2, SLZ / 2, 9.66, 19.22, F + (G.SC + RISE) / 2, (G.SC + RISE) / 2 + 0.1, 0.5), hz((WX0 + WX1) / 2, (WZ0 + WZ1) / 2, 2.92, 8.61, F + WC / 2, WC / 2 + 0.05, 0)];

  const out = { F, solids, boxes, interiorBoxes, hazeBoxes, lights, navOpen, shell, glass: GLASS, group: null, tris: 0, draws: 0 };
  let building = null;
  const mark = (m) => {
    if (!m.isMesh) return;
    // polish: no sun shadows either (they, not the haze, drew the grainy streaks on the lobby / ops walls by day)
    m.castShadow = false; m.receiveShadow = false;
    const mm = m.material;
    if (mm && mm !== GLASS && !/light|screen|pool/.test(mm.name || '')) mm.userData.interior = true;
  };
  out.interior = {
    anchor: toW(6, 19), radius: 120, show: 8, see: 70,
    entrances: [[...toW(-6.9, 8.79), F + 1.5]],
    // warm (hotspots.js): start the photo loads, paint the canvases one per slice, then make the materials
    warm: [...TEXW, () => Object.values(M)],
    // sliced build: ~3 ms a frame (+ one step); one build only (re-entry gets the same promise). perf: the merged buffers become meshes
    // in the slices too (niswonger-interior.js premesh)
    build: () => (building ??= (async () => {
      const K = createInterior({ baseY: F, origin, yaw, materials: M, meshOnly: true, name });
      const bufs = trackBufs(K);
      await runPlan((function* () { yield* plan(K, true, G); yield* premesh(bufs); })(), 3);
      const { tris } = K.finish();
      K.group.traverse(mark);
      let t = tris; K.group.traverse((m) => { if (m.name === 'simcenter_hawker_pod') t += m.geometry.index.count / 3; });
      out.group = K.group; out.tris = t; out.draws = K.group.children.length; K.group.userData.tris = t;
      return { group: K.group };
    })()),
  };
  out.update = () => {};
  // polish: walks the ancestors (the loader toggles the merged wrapper group, lib/h6-propulsion-interior.js mergeInteriors)
  out.isShown = () => { let g = out.group; if (!g || !g.parent) return false; for (; g; g = g.parent) if (!g.visible) return false; return true; };
  out.noGrass = [[[0, 0], [SL, 0], [SL, SLZ], [0, SLZ]].map(([x, z]) => toW(x, z)), [[WLX, 0], [0, 0], [0, WLZ], [WLX, WLZ]].map(([x, z]) => toW(x, z))];
  return out;
}
