// Hangar 6 propulsion lab and engine test cell, Purdue University Airport (alt/context, interiors phase).
//   Layout: the official space plan (HGR6-1083, 1st floor; see the constants below). The lab is room 100, the aircraft
//   bay (x XW..XE), with its doors, the restroom box 100A, the column lines and the six-leaf apron door where the plan has
//   them; the room strips either side are closed (their doors drawn shut). Putting a propulsion lab in Hangar 6 and the
//   test cell in room 110 is inferred (the real powerplant lab is elsewhere at the airport); reference/hifi-v2/interiors/
//   airport-h6/layout-spec.md marks each element photo-based, plan-based or inferred.
//   The PROPULSION LAB (the metal shed's open bay): a glossy white epoxy floor with yellow walk lines, white painted block
//   walls with a blue stripe at 3.1 m, a ribbed white deck on white rafters, red sprinkler mains, LED high bays. Middle: a
//   small turbofan (grey fan case, white spinner, 28 blades, the core, gearbox and yellow harness) on a blue steel stand,
//   a blue rolling work platform beside it, its safety box painted on the floor. North wall: dark tool cabinets under black
//   teaching posters with a blue header stripe, the exit door, the coiling door, a 3D printer, a tall cabinet, the
//   PROPULSION LAB wall graphic; a workbench. East partition: red roll cabinets. South: the apron doors' inner leaves, the
//   big turbofan on its stand, two run booths, orange carts, a blue grated cart, a helicopter rotor blade on two stands, an
//   open red tool box and a tyre on the floor.
//   The TEST CELL (room 110, north-west, block-walled, with a ceiling): a turboprop with a black spinner and three black
//   blades on a black steel test frame, its exhaust stacks ducted up through the ceiling, acoustic baffles, an intake
//   louvre, the red propeller plane painted across the floor, a DANGER sign, a steel double door; an observation window in
//   its east wall with the control desk (engine gauge screens) outside it.
//   References: reference/alt/airport-hangars/ (hangar-interior-turbofan-lab.jpg, engine-test-cell.jpg,
//   hangar-interior-lab.jpg, hangar-interior-students.jpg; sources.txt; needs-clearance, docs/assets.md). Siting the lab in
//   Hangar 6 is an assumption (the photos do not say which hangar). Everything is canvas or vertex colour.
//
// Lazy (hifi/hotspots.js "Lazy interiors") and SLICED like lib/simcenter-interior.js: plan() is a generator with a yield
// between rooms, run whole on a dry kit at load (colliders, lights, interiorBoxes, navOpen) and in ~3 ms slices on a
// meshOnly kit on first approach; interior.warm makes the materials ahead of it. Deterministic.
// perf (V-INT-022/023, the merged airport-hangars interior: at most 8 lights and 6 textures for SimCenter and H6
// together): the canvases below are painted into simcenter-interior.js' texture set (the block, baffle and epoxy as
// 'mono' channels, the deck is SimCenter's, the sign atlas at half scale under the Hawker pod's map), passed in as `tex`.
// Frame: origin the shed's north-west corner, local +x east along the north wall (0..L), local +z south (0..D) to the
// apron door face; y above the interior floor F (world).
import { DoubleSide, Group, MeshStandardMaterial } from 'three';
import { rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { createInterior, runPlan } from './interior-kit.js';
import { premesh, trackBufs } from './niswonger-interior.js';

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
// shed footprint 0..L x 0..D, inner wall faces, ridge along x at z RZ, the deck's rise
const L = 36.29, D = 23.14, X0 = 0.15, X1 = L - 0.15, Z0 = 0.15, Z1 = D - 0.15, RZ = D / 2, RISE = 1.5;
// Room layout from the official space plan (HGR6-1083, Hangar No. 6, 1st floor; internal, not committed): the shed is the
// plan's east block. Room 100 (the aircraft bay, 6,086 SF) is x XW..XE; the west strip x 0..XW is room 110 (here the test
// cell, z 0..CZ) over 110A / 114 / 118.x (closed doors WD); the east strip XE..L is 120..132 + corridor 1H01 (closed door
// H1D) and is solid. Restroom 100A stands in the bay's north-east corner (RA). North wall: a steel door ND and an overhead
// coiling door OD (to shop 140). Measured off the plan, about +-0.2 m.
const XW = 6.25, XE = 29.9, WT = 0.25;
// apron door leaves (inner faces z DI; the plan's six 3.03 m leaves across x 8.84..27.37, split at the wicket) and the
// personnel door between them (module face 0 runs east -> west: x = L - u)
const DI = D - 0.36, DOORS = [[20.6, 27.37], [8.84, 19.0]], PX0 = 19.25, PX1 = 20.35, PH = 2.2;
// test cell (room 110): block walls (east x CX..CX + CT = the partition XW, south z CZ), ceiling CH; double door CD and
// the observation window CW in the east wall
const CX = XW - WT, CZ = 7.0, CT = WT, CH = 5.0, CD = { z0: 2.0, z1: 3.5 }, CW = { z0: 4.0, z1: 6.6, y0: 1.0, y1: 2.45 };
const RA = { x0: 26.3, z0: Z0, x1: XE, z1: 4.23, h: 3.0, dx0: 26.8, dx1: 27.7 }, H1D = [14.9, 15.8];
const WD = [[10.2, 11.2], [19.1, 19.8], [19.8, 20.5]], ND = [15.7, 16.6], OD = [17.0, 20.0], OH = 3.6;
// turbofan (axis along x, fan face east at TFX), turboprop (axis along x, prop plane at TPX)
const TFX = 24.5, TFY = 1.45, TFZ = 9.0, TPX = 3.9, TPY = 2.0, TPZ = 4.6;

export const H6LAB = { L, D, X0, X1, Z0, Z1, XW, XE, CX, CZ, CT, CH, CD, PX0, PX1, TFX, TFZ, TPX, TPZ };

// ---------------------------------------------------------------- canvas textures (warm / mesh pass only)
// A are source pixels on the 2048 x 1024 sign canvas (rows 0..896 used); perf: it is copied at half scale into the
// shared 1024 x 1024 texture at y H6Y, under the pod's map (H6_PACK: four strips, one a warm step), UV() maps through it
const H6Y = 520;
export const H6_PACK = [0, 1, 2, 3].map((i) => [[i * 512, 0, i * 512 + 512, 896], i * 256, H6Y, 0.5]);
const UVr = (r, W, H) => { const u0 = r[0] / W, u1 = r[2] / W, v0 = 1 - r[1] / H, v1 = 1 - r[3] / H; return [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]; };
const UV = (r) => UVr([r[0] / 2, H6Y + r[1] / 2, r[2] / 2, H6Y + r[3] / 2], 1024, 1024);
const A = {
  banner: [0, 0, 2048, 256],
  p0: [0, 256, 384, 768], p1: [384, 256, 768, 768], p2: [768, 256, 1152, 768], p3: [1152, 256, 1536, 768],
  danger: [1536, 256, 2048, 512], gauges: [1536, 512, 2048, 768],
  stripes: [0, 768, 512, 832], badge: [512, 768, 768, 832], cell: [768, 768, 1152, 832], smoke: [1152, 768, 1408, 832],
  exit: [1536, 768, 1664, 832], printer: [1664, 768, 1792, 864], ext: [1792, 768, 1856, 896], tag: [1856, 768, 1920, 832],
  ear: [0, 832, 512, 896], blade: [512, 832, 1024, 864],
};
const FONT = (w, s, f = '"Helvetica Neue", Arial, sans-serif') => `${w} ${s}px ${f}`;
const MONO = 'Menlo, "Courier New", monospace';
function txt(g, s, x, y, font, fill, align = 'center', maxW) { g.font = font; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = fill; if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y); }
// perf: the two colours parsed once, the alpha as globalAlpha (was an rgba() string built and parsed per speck); the
// same rng sequence
const speckle = (g, w, h, R, n, dark, light, a = 0.25, sz = 1.6) => {
  const Dk = `rgb(${dark})`, Lt = `rgb(${light})`, ga = g.globalAlpha;
  let cur = null;
  for (let k = 0; k < n; k++) {
    const c = R() < 0.5 ? Dk : Lt; if (c !== cur) { g.fillStyle = c; cur = c; }
    g.globalAlpha = ga * a * R(); g.fillRect(R() * w, R() * h, 0.8 + R() * sz, 0.8 + R() * sz);
  }
  g.globalAlpha = ga;
};

export function epoxyPaint(g, w, h) { // 512 px = 4 m: glossy white epoxy, a faint mottle, fine speckle, a saw cut on the 4 m grid
  const R = rng(71);
  g.fillStyle = '#e4e6e5'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 18; k++) {
    const x = 60 + R() * (w - 120), y = 60 + R() * (h - 120), r = 50 + R() * 70, c = R() < 0.5 ? '206,209,208' : '244,245,244';
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c},0.12)`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  speckle(g, w, h, R, 7000, '140,142,142', '255,255,255', 0.18, 1.0);
  g.fillStyle = 'rgba(150,152,152,0.45)'; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h);
}
export function cmuPaint(g, w, h) { // 256 px = 0.8 m: painted concrete block, 0.4 x 0.2 m, running bond, struck joints
  const R = rng(73), bw = w / 2, bh = h / 4;
  g.fillStyle = '#ecebe6'; g.fillRect(0, 0, w, h);
  for (let j = 0; j < 4; j++) for (let i = -1; i < 2; i++) {
    const x = i * bw + (j % 2 ? bw / 2 : 0), y = j * bh, v = 232 + R() * 10;
    g.fillStyle = `rgb(${v | 0},${(v - 1) | 0},${(v - 5) | 0})`; g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
  }
  speckle(g, w, h, R, 2600, '170,168,160', '255,255,250', 0.28, 1.4);
  g.fillStyle = 'rgba(160,158,150,0.7)';
  for (let j = 0; j <= 4; j++) g.fillRect(0, j * bh - 1, w, 2);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) g.fillRect(i * bw + (j % 2 ? bw / 2 : 0) - 1, j * bh, 2, bh);
  g.fillStyle = 'rgba(255,255,255,0.5)'; for (let j = 0; j < 4; j++) g.fillRect(0, j * bh + 2, w, 1);
}
export function baffPaint(g, w, h) { // 128 px = 0.6 m: perforated acoustic panel, grey, 6 mm holes on a 24 mm grid
  g.fillStyle = '#9a9ea2'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#4b4f54'; for (let y = 3; y < h; y += 5) for (let x = (y % 10 ? 3 : 5.5); x < w; x += 5) g.fillRect(x, y, 1.6, 1.6);
  g.fillStyle = 'rgba(40,42,46,0.6)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
}

/** perf: a generator, a section a warm step (simcenter-interior.js flushes each), the same rng sequence */
export function* atlasPaint(g, w, h) {
  g.clearRect(0, 0, w, h);
  const R = rng(79), box = (r, c) => { g.fillStyle = c; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); };
  // wall graphic: white panel, black lettering, gold rule
  { const [x0, y0, x1] = A.banner; box(A.banner, '#f6f6f3');
    g.fillStyle = '#cfb991'; g.fillRect(x0 + 40, y0 + 30, 14, 196);
    txt(g, 'PROPULSION LAB', x0 + 90, y0 + 100, FONT('bold', 130), '#141414', 'left', 1700);
    txt(g, 'PURDUE POLYTECHNIC  \u00b7  SCHOOL OF AVIATION AND TRANSPORTATION TECHNOLOGY  \u00b7  POWERPLANT', x0 + 94, y0 + 196, FONT('600', 36), '#5a5a58', 'left', 1900);
    void x1; }
  yield;
  // teaching posters: black, a blue header stripe, a diagram, captions
  const poster = (r, title, draw) => {
    const [x0, y0, x1, y1] = r, W = x1 - x0; box(r, '#121417');
    g.fillStyle = '#1f6fd1'; g.fillRect(x0, y0, W, 54); txt(g, title, x0 + W / 2, y0 + 28, FONT('bold', 30), '#ffffff', 'center', W - 20);
    g.save(); g.translate(x0, y0 + 60); draw(W, y1 - y0 - 60); g.restore();
    g.fillStyle = 'rgba(200,205,210,0.65)'; for (let k = 0; k < 6; k++) g.fillRect(x0 + 24, y1 - 120 + k * 17, (W - 48) * (0.5 + R() * 0.5), 6);
  };
  poster(A.p0, 'TURBOFAN ENGINE', (W) => { // section: fan, LPC, HPC, burner, turbines, nozzle
    g.strokeStyle = '#c9d2dc'; g.lineWidth = 3; g.beginPath(); g.moveTo(30, 60); g.lineTo(W - 40, 120); g.lineTo(W - 40, 220); g.lineTo(30, 280); g.closePath(); g.stroke();
    const sec = [['#5fb0ff', 40, 90], ['#7fd36b', 90, 150], ['#e8c440', 150, 200], ['#ff7a3a', 200, 240], ['#c84ad8', 240, 300]];
    for (const [c, a, b] of sec) { g.fillStyle = c; g.fillRect(a, 130, b - a - 4, 80); }
    g.fillStyle = '#e8edf2'; g.beginPath(); g.moveTo(14, 170); g.lineTo(40, 140); g.lineTo(40, 200); g.fill();
  });
  yield;
  poster(A.p1, 'BRAYTON CYCLE', (W) => {
    g.strokeStyle = '#c9d2dc'; g.lineWidth = 2; g.beginPath(); g.moveTo(40, 30); g.lineTo(40, 280); g.lineTo(W - 30, 280); g.stroke();
    g.strokeStyle = '#ffcc33'; g.lineWidth = 4; g.beginPath(); g.moveTo(70, 250); g.quadraticCurveTo(120, 140, 150, 90); g.lineTo(W - 80, 60); g.quadraticCurveTo(W - 90, 200, W - 60, 240); g.closePath(); g.stroke();
    for (const [x, y, s] of [[70, 262, '1'], [150, 78, '2'], [W - 80, 48, '3'], [W - 48, 252, '4']]) txt(g, s, x, y, FONT('bold', 24), '#ffffff');
  });
  yield;
  poster(A.p2, 'PT6A TURBOPROP', (W) => {
    g.fillStyle = '#3a4048'; g.fillRect(40, 120, W - 80, 90); g.fillStyle = '#8b939c'; g.fillRect(60, 135, W - 160, 60);
    g.fillStyle = '#e8edf2'; g.beginPath(); g.moveTo(W - 40, 120); g.lineTo(W - 10, 165); g.lineTo(W - 40, 210); g.fill();
    g.strokeStyle = '#e8edf2'; g.lineWidth = 8; g.beginPath(); g.moveTo(W - 26, 40); g.lineTo(W - 26, 290); g.stroke();
    g.fillStyle = '#ff7a3a'; for (let k = 0; k < 5; k++) g.fillRect(80 + k * 44, 150, 26, 30);
  });
  yield;
  poster(A.p3, 'SHOP SAFETY', (W) => {
    // tick drawn as a path: a U+2713 glyph sends the browser on a font-fallback search (~15 ms on first use)
    const tick = (x, y) => { g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x - 2, y + 5); g.lineTo(x + 7, y - 6); g.stroke(); g.lineCap = 'butt'; g.lineJoin = 'miter'; };
    const items = ['EYE PROTECTION', 'HEARING PROTECTION', 'NO LOOSE ITEMS', 'TOOL CONTROL', 'FOD WALK'];
    items.forEach((s, k) => { g.fillStyle = '#1f6fd1'; g.beginPath(); g.arc(46, 46 + k * 50, 16, 0, Math.PI * 2); g.fill(); tick(46, 47 + k * 50); txt(g, s, 76, 46 + k * 50, FONT('600', 22), '#e6e9ee', 'left', W - 90); });
  });
  yield;
  // DANGER sign
  { const [x0, y0, x1, y1] = A.danger, W = x1 - x0; box(A.danger, '#ffffff'); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(x0 + 8, y0 + 8, W - 16, y1 - y0 - 16);
    g.fillStyle = '#111'; g.fillRect(x0 + 16, y0 + 16, W - 32, 78); g.fillStyle = '#d4202a'; g.beginPath(); g.ellipse(x0 + W / 2, y0 + 55, 150, 30, 0, 0, Math.PI * 2); g.fill();
    txt(g, 'DANGER', x0 + W / 2, y0 + 56, FONT('bold', 50), '#ffffff');
    txt(g, 'PROPELLER', x0 + W / 2, y0 + 140, FONT('bold', 58), '#111');
    txt(g, 'STAND CLEAR OF PROP PLANE', x0 + W / 2, y0 + 196, FONT('bold', 30), '#111', 'center', W - 40);
    txt(g, 'HEARING PROTECTION REQUIRED', x0 + W / 2, y0 + 232, FONT('600', 24), '#d4202a', 'center', W - 40); }
  yield;
  // test cell control screens: N1 / ITT / TQ / NP arcs, digital readouts
  { const [x0, y0] = A.gauges; box(A.gauges, '#06080a');
    const gauge = (cx, cy, lab, val, f) => {
      g.strokeStyle = '#2f3840'; g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, 46, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
      g.strokeStyle = '#3fd25a'; g.beginPath(); g.arc(cx, cy, 46, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * f)); g.stroke();
      g.strokeStyle = '#e03030'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 52, Math.PI * 2.1, Math.PI * 2.25); g.stroke();
      txt(g, val, cx, cy + 6, FONT('bold', 22, MONO), '#e9eef2'); txt(g, lab, cx, cy + 66, FONT('bold', 18), '#8fd0ff');
    };
    gauge(x0 + 70, y0 + 80, 'TQ %', '62.4', 0.62); gauge(x0 + 190, y0 + 80, 'ITT \u00b0C', '645', 0.7); gauge(x0 + 310, y0 + 80, 'NG %', '91.8', 0.9); gauge(x0 + 430, y0 + 80, 'NP RPM', '1900', 0.86);
    g.fillStyle = '#10161c'; g.fillRect(x0 + 10, y0 + 170, 492, 76);
    for (const [k, s] of ['OIL P 92 PSI   OIL T 68 C   FF 310 PPH', 'VIB 0.21 IPS   T AMB 12 C   RUN 00:14:37'].entries()) txt(g, s, x0 + 24, y0 + 194 + k * 30, FONT('600', 20, MONO), '#9ff09f', 'left', 470); }
  yield;
  // hazard stripes, chest badge, TEST CELL 1, NO SMOKING, exit, printer screen, extinguisher, tag, ear protection, blade tip
  { const [x0, y0, x1, y1] = A.stripes; box(A.stripes, '#f2c21a'); g.fillStyle = '#141414';
    for (let x = x0 - 64; x < x1; x += 64) { g.beginPath(); g.moveTo(x, y1); g.lineTo(x + 32, y1); g.lineTo(x + 96, y0); g.lineTo(x + 64, y0); g.fill(); } }
  { const [x0, y0, x1, y1] = A.badge; box(A.badge, '#b8b8b4'); txt(g, 'SNAP-ON', (x0 + x1) / 2, (y0 + y1) / 2, FONT('bold italic', 40), '#c4161c'); }
  { const [x0, y0, x1, y1] = A.cell; box(A.cell, '#1f6fd1'); txt(g, 'TEST CELL 1', (x0 + x1) / 2, (y0 + y1) / 2 + 1, FONT('bold', 44), '#ffffff'); }
  { const [x0, y0, , y1] = A.smoke; box(A.smoke, '#ffffff'); g.strokeStyle = '#d4202a'; g.lineWidth = 6; g.beginPath(); g.arc(x0 + 34, (y0 + y1) / 2, 24, 0, Math.PI * 2); g.moveTo(x0 + 17, y0 + 15); g.lineTo(x0 + 51, y1 - 15); g.stroke();
    txt(g, 'NO SMOKING', x0 + 150, (y0 + y1) / 2, FONT('bold', 30), '#d4202a', 'center', 180); }
  { const [x0, y0, x1, y1] = A.exit; box(A.exit, '#101010'); txt(g, 'EXIT', (x0 + x1) / 2, (y0 + y1) / 2 + 2, FONT('bold', 44), '#ff3a2a'); }
  { const [x0, y0, x1, y1] = A.printer; box(A.printer, '#0d1d33'); g.fillStyle = '#2f8cff'; g.fillRect(x0 + 10, y0 + 60, (x1 - x0 - 20) * 0.64, 10);
    txt(g, 'PRINTING', (x0 + x1) / 2, y0 + 26, FONT('bold', 20), '#e6f0ff'); txt(g, '64%', (x0 + x1) / 2, y1 - 18, FONT('bold', 18), '#9fc6ff'); }
  { const [x0, y0, x1, y1] = A.ext; box(A.ext, '#c4161c'); txt(g, 'FIRE', (x0 + x1) / 2, y0 + 40, FONT('bold', 18), '#fff'); txt(g, 'EXT.', (x0 + x1) / 2, y0 + 64, FONT('bold', 18), '#fff');
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo((x0 + x1) / 2, y1 - 10); g.lineTo(x0 + 14, y1 - 34); g.lineTo(x1 - 14, y1 - 34); g.fill(); }
  { const [x0, y0, x1, y1] = A.tag; box(A.tag, '#d4202a'); txt(g, 'REMOVE', (x0 + x1) / 2, y0 + 22, FONT('bold', 11), '#fff'); txt(g, 'BEFORE', (x0 + x1) / 2, y0 + 34, FONT('bold', 11), '#fff'); txt(g, 'RUN', (x0 + x1) / 2, y0 + 46, FONT('bold', 11), '#fff'); void y1; }
  { const [x0, y0, x1, y1] = A.ear; box(A.ear, '#1f6fd1'); txt(g, 'HEARING PROTECTION BEYOND THIS POINT', (x0 + x1) / 2, (y0 + y1) / 2 + 1, FONT('bold', 26), '#fff', 'center', 490); }
  { const [x0, y0, x1, y1] = A.blade; box(A.blade, '#efefec'); for (const [a, b, c] of [[0.86, 0.9, '#d4202a'], [0.9, 0.94, '#f6f6f6'], [0.94, 1, '#d4202a']]) { g.fillStyle = c; g.fillRect(x0 + (x1 - x0) * a, y0, (x1 - x0) * (b - a), y1 - y0); } }
}

const GLASS = clearArchGlassMaterial({ name: 'h6lab_clear_glass' });
/** T (simcenter-interior.js HANGAR_TEX): mono(material, channel, metres, ...) on its 'mono2' texture (deck 0, block 1,
 *  baffle 2, epoxy 3; the same repeats as the old canvases), atlas() the shared texture holding the sign atlas */
function mats(T) {
  return lazyMats({
    epoxy: () => T.mono(S({ name: 'h6lab_epoxy', roughness: 0.2, envMapIntensity: 0.9 }), 3, 4),
    cmu: () => T.mono(S({ name: 'h6lab_cmu', roughness: 0.82 }), 1, 0.8),
    deck: () => T.mono(S({ name: 'h6lab_deck', color: 0xf1f0ec, roughness: 0.8 }), 0, T.deck),
    baff: () => T.mono(S({ name: 'h6lab_baffle', roughness: 0.7, metalness: 0.3 }), 2, 0.6),
    paint: () => S({ name: 'h6lab_paint', vertexColors: true, roughness: 0.55 }),
    gloss: () => S({ name: 'h6lab_gloss', vertexColors: true, roughness: 0.3, metalness: 0.15 }),
    metal: () => S({ name: 'h6lab_metal', vertexColors: true, roughness: 0.35, metalness: 0.7 }),
    light: () => S({ name: 'h6lab_light', color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2.6 }),
    atlas: () => S({ name: 'h6lab_atlas', map: T.atlas(), alphaTest: 0.5, roughness: 0.7 }),
    screen: function () { const a = this.atlas.map; return S({ name: 'h6lab_screen', map: a, emissiveMap: a, emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.3 }); },
    glass: () => GLASS,
  });
}

// ---------------------------------------------------------------- the plan (dry kit at load, meshOnly kit in slices)
/** G: SC (deck height at the eaves, above F) */
function* plan(K, live, G) {
  const PI = Math.PI, { SC } = G;
  const dk = (z) => SC + RISE * (1 - Math.abs(z - RZ) / (RZ - Z0)); // deck height over the shed
  const B = (k, c = false) => K.buf(k, c);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const C = {
    white: lin(0xeeeeea), grey: lin(0x8d9195), lgrey: lin(0xc9ccce), dGrey: lin(0x3a3d41), black: lin(0x18191b), chrome: lin(0xc4c7cb),
    red: lin(0xc0221f), redD: lin(0x8e1715), orange: lin(0xe0531c), yellow: lin(0xe8b417), blue: lin(0x1f6fd1), blueS: lin(0x1d63b8), navy: lin(0x1a2440),
    case: lin(0xb8b4a6), caseD: lin(0x8f8b7e), core: lin(0x9a968c), brass: lin(0xb08a3a), cab: lin(0x2e3236), cabD: lin(0x1f2225), wood: lin(0xa77b4c),
    door: lin(0xd9dcdd), doorB: lin(0xbfc3c4), tyre: lin(0x161616), olive: lin(0x6d6a55), hose: lin(0x2e6fc0),
    // powerplant-lab photos: the big fan case (silver, a green primer band, the tan fan cowl), the ribbed bronze turbine
    // case, the dull core, orange engine stands, the yellow run booths, the diamond plate
    silver: lin(0xa9adb0), primer: lin(0x9fb08a), tan: lin(0xc98a4a), bronze: lin(0x7d6047), bronzeL: lin(0x9a7a5c), dull: lin(0x6f706c),
    stand: lin(0xe2621e), booth: lin(0xf0c419), plate: lin(0x4a4c4e), alu: lin(0xb9bcbf), crank: lin(0x4b4d50), fins: lin(0x2b2c2e),
  };
  const box = (k, x0, y0, z0, x1, y1, z1, col) => K.box(B(k, !!col), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const solid = (x0, z0, x1, z1, y0, y1, surface = 'concrete', noNav = false) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, { surface, noNav });
  const P3 = (ax, u, y, c) => (ax === 'x' ? [u, y, c] : [c, y, u]);
  const N3 = (ax, s) => (ax === 'x' ? [0, 0, s] : [s, 0, 0]);
  /** vertical quad on z = c (ax 'x', spans x) or x = c (ax 'z', spans z), facing s; uv = metres * us */
  const vq = (k, ax, c, s, u0, u1, y0, y1, us = 1, col) => qn(B(k, !!col), P3(ax, u0, y0, c), P3(ax, u1, y0, c), P3(ax, u1, y1, c), P3(ax, u0, y1, c), N3(ax, s), [[u0 * us, y0 * us], [u1 * us, y0 * us], [u1 * us, y1 * us], [u0 * us, y1 * us]], col);
  const hq = (k, x0, z0, x1, z1, y, down, us = 1, col) => qn(B(k, !!col), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0 * us, z0 * us], [x1 * us, z0 * us], [x1 * us, z1 * us], [x0 * us, z1 * us]], col);
  /** image quad (uvs BL, BR, TR, TL) read from the s side */
  const img = (k, ax, c, s, u0, u1, y0, y1, uvs) => { const [l, r] = (ax === 'x') === (s > 0) ? [u0, u1] : [u1, u0]; qn(B(k), P3(ax, l, y0, c), P3(ax, r, y0, c), P3(ax, r, y1, c), P3(ax, l, y1, c), N3(ax, s), uvs); };
  const panel = (ax, c, s, u0, u1, y0, y1, r, k = 'atlas') => img(k, ax, c, s, u0, u1, y0, y1, UV(r));
  /** wall plane (as vq) from u0..u1, y0..y1, cut by holes [{u0,u1,y0,y1}] (one hole per u span) */
  const face = (k, ax, c, s, u0, u1, y0, y1, holes = [], col) => {
    const us = [...new Set([u0, u1, ...holes.flatMap((h) => [h.u0, h.u1])])].filter((v) => v >= u0 && v <= u1).sort((p, q) => p - q);
    for (let i = 0; i + 1 < us.length; i++) {
      const a = us[i], b = us[i + 1], m = (a + b) / 2, h = holes.find((o) => m > o.u0 && m < o.u1);
      for (const [ya, yb] of h ? [[y0, h.y0], [h.y1, y1]] : [[y0, y1]]) { const p = Math.max(ya, y0), q = Math.min(yb, y1); if (q - p > 0.005) vq(k, ax, c, s, a, b, p, q, 1, col); }
    }
  };
  /** box spanning u0..u1 along a wall (ax as vq) between planes ca..cb */
  const wb = (k, ax, ca, cb, u0, u1, y0, y1, col) => { const lo = Math.min(ca, cb), hi = Math.max(ca, cb); if (ax === 'x') box(k, u0, y0, lo, u1, y1, hi, col); else box(k, lo, y0, u0, hi, y1, u1, col); };
  const exitSign = (ax, c, s, u, y) => { wb('paint', ax, c, c + s * 0.04, u - 0.32, u + 0.32, y - 0.02, y + 0.26, C.white); panel(ax, c + s * 0.042, s, u - 0.3, u + 0.3, y, y + 0.24, A.exit, 'screen'); };
  /** surface of revolution about the x axis through (y, z): profile [[x, r], ...], n segments */
  const revX = (k, y, z, prof, n, col) => {
    const Bk = B(k, !!col);
    for (let i = 0; i + 1 < prof.length; i++) {
      const [xa, ra] = prof[i], [xb, rb] = prof[i + 1];
      if (ra < 1e-4 && rb < 1e-4) continue;
      for (let j = 0; j < n; j++) {
        const a0 = (j / n) * 2 * PI, a1 = ((j + 1) / n) * 2 * PI, am = (a0 + a1) / 2, P = (x, r, a) => [x, y + r * Math.cos(a), z + r * Math.sin(a)];
        const sl = (ra - rb) / Math.max(1e-4, Math.abs(xb - xa)) * Math.sign(xb - xa || 1);
        qn(Bk, P(xa, ra, a0), P(xa, ra, a1), P(xb, rb, a1), P(xb, rb, a0), [sl, Math.cos(am), Math.sin(am)], null, col);
      }
    }
  };
  /** flat annulus at x between r0 and r1 */
  const ringX = (k, x, y, z, r0, r1, n, col) => { const Bk = B(k, !!col); for (let j = 0; j < n; j++) { const a0 = (j / n) * 2 * PI, a1 = ((j + 1) / n) * 2 * PI, P = (r, a) => [x, y + r * Math.cos(a), z + r * Math.sin(a)]; qn(Bk, P(r0, a0), P(r1, a0), P(r1, a1), P(r0, a1), [1, 0, 0], null, col); } };
  const cylY = (k, x, z, y0, y1, r, n, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI, am = (a0 + a1) / 2, p = (a, y) => [x + r * Math.cos(a), y, z + r * Math.sin(a)]; qn(Bk, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [Math.cos(am), 0, Math.sin(am)], null, col); } };
  const pipeX = (k, y, z, x0, x1, r, n, col) => revX(k, y, z, [[x0, r], [x1, r]], n, col);
  const pipeZ = (k, x, y, z0, z1, r, n, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI, am = (a0 + a1) / 2, p = (a, z) => [x + r * Math.cos(a), y + r * Math.sin(a), z]; qn(Bk, p(a0, z0), p(a1, z0), p(a1, z1), p(a0, z1), [Math.cos(am), Math.sin(am), 0], null, col); } };
  /** office chair at x,z facing yaw (0 = facing -z) */
  const chair = (x, z, ry, col) => {
    const c = Math.cos(ry), s = Math.sin(ry), Bp = B('paint', true), Bm = B('metal', true);
    K.box(Bp, x, 0.47, z, 0.5, 0.08, 0.48, ry, col); K.box(Bp, x + 0.25 * s, 0.8, z + 0.25 * c, 0.48, 0.5, 0.07, ry, col);
    K.box(Bm, x, 0.23, z, 0.05, 0.4, 0.05, 0, C.dGrey); K.box(Bm, x, 0.04, z, 0.58, 0.04, 0.06, ry, C.dGrey); K.box(Bm, x, 0.04, z, 0.06, 0.04, 0.58, ry, C.dGrey);
  };
  /** roll cabinet (red / dark) x0..x1 against a wall; faces s along ax ('x': drawer fronts face +-z) */
  const rollCab = (ax, c, s, u0, u1, h, col, colD, top = true) => {
    const d = 0.62, ca = c, cb = c + s * d, Bp = 'gloss';
    wb(Bp, ax, ca, cb, u0, u1, 0.12, h, col);
    const n = Math.round((h - 0.2) / 0.16);
    for (let k = 0; k < n; k++) { const y = 0.18 + k * ((h - 0.24) / n); wb(Bp, ax, cb, cb + s * 0.012, u0 + 0.04, u1 - 0.04, y + 0.01, y + (h - 0.24) / n - 0.012, colD); wb('metal', ax, cb + s * 0.012, cb + s * 0.035, u0 + 0.12, u1 - 0.12, y + (h - 0.24) / n - 0.05, y + (h - 0.24) / n - 0.03, C.chrome); }
    wb('metal', ax, ca, cb, u0 + 0.03, u1 - 0.03, 0.02, 0.12, C.dGrey);
    if (top) wb('paint', ax, ca, cb + s * 0.02, u0 - 0.01, u1 + 0.01, h, h + 0.03, C.dGrey);
  };
  const nav = (ax, az, bx, bz, w) => { if (live) return; const p = K.toW(ax, az), q = K.toW(bx, bz); K.navOpen.push([p[0], p[1], q[0], q[1], w]); };

  // ================================================================ floor, floor collider, walk lines
  hq('epoxy', XW, Z0, XE, Z1, 0, false); hq('epoxy', X0, Z0, CX, CZ, 0, false); hq('epoxy', CX, CD.z0, XW, CD.z1, 0, false);
  hq('metal', PX0, Z1, PX1, D + 0.02, 0, false, 1, C.chrome); // threshold through the door reveal
  solid(0, 0, L, D, -0.6, 0, 'concrete');
  { const ln = (x0, z0, x1, z1, col = C.yellow) => hq('paint', x0, z0, x1, z1, 0.004, false, 1, col);
    // walk lane from the personnel door north to the cross aisle, along it, up the west side to the test cell door
    ln(19.75, 13.3, 19.85, Z1 - 0.1); ln(8.4, 13.2, 28.6, 13.3); ln(8.35, 2.75, 8.45, 13.3); ln(XW + 0.05, 2.7, 8.45, 2.8);
    // the turbofan's safety box, the big engine's
    const rect = (x0, z0, x1, z1, w = 0.08, col) => { ln(x0, z0, x1, z0 + w, col); ln(x0, z1 - w, x1, z1, col); ln(x0, z0, x0 + w, z1, col); ln(x1 - w, z0, x1, z1, col); };
    rect(19.4, 7.2, 26.4, 12.6); rect(15.1, 15.8, 27.8, 21.6, 0.06, C.white);
    // the cell's red propeller plane
    ln(TPX + 0.12, Z0 + 0.1, TPX + 0.32, CZ - 0.05, C.red);
  }
  yield;

  // ================================================================ shell: block walls, gables, deck, rafters, sprinklers, high bays
  const HP = { u0: PX0, u1: PX1, y0: 0, y1: PH };
  const doorH = 6.2 + G.dB; // apron door head above F
  // room 100: the north wall (its doors drawn proud), the west partition (the cell's double door and window cut through;
  // the closed doors to 110A / 114 / 118.x drawn proud), the east partition (1H01's door), the south wall around the
  // apron doors and the personnel door; the gables over the partitions
  vq('cmu', 'x', Z0, 1, XW, XE, 0, SC);
  face('cmu', 'z', XW, 1, Z0, Z1, 0, SC, [{ u0: CD.z0, u1: CD.z1, y0: 0, y1: 2.15 }, { u0: CW.z0, u1: CW.z1, y0: CW.y0, y1: CW.y1 }]);
  vq('cmu', 'z', XE, -1, Z0, Z1, 0, SC);
  { const holes = [HP, ...DOORS.map(([a, b]) => ({ u0: a, u1: b, y0: 0, y1: doorH }))];
    face('cmu', 'x', Z1, -1, XW, XE, 0, SC, holes); }
  const gq = (k, c, s, za, zb) => qn(B(k), [c, SC, za], [c, SC, zb], [c, dk(zb), zb], [c, dk(za), za], [s, 0, 0], [[za, SC], [zb, SC], [zb, dk(zb)], [za, dk(za)]]);
  gq('cmu', XW, 1, Z0, RZ); gq('cmu', XW, 1, RZ, Z1); gq('cmu', XE, -1, Z0, RZ); gq('cmu', XE, -1, RZ, Z1);
  const dq = (xa, xb, za, zb) => qn(B('deck'), [xa, dk(za), za], [xb, dk(za), za], [xb, dk(zb), zb], [xa, dk(zb), zb], [0, -1, 0], [[xa, za], [xb, za], [xb, zb], [xa, zb]]);
  dq(XW, XE, Z0, RZ); dq(XW, XE, RZ, Z1);
  // blue stripe at 3.1 m, dark base trim
  { const Bs = 'paint';
    for (const [u0, u1] of [[XW, OD[0]], [OD[1], XE]]) wb(Bs, 'x', Z0, Z0 + 0.012, u0, u1, 3.08, 3.13, C.blue);
    wb(Bs, 'z', XE, XE - 0.012, Z0, Z1, 3.08, 3.13, C.blue); wb(Bs, 'z', XW, XW + 0.012, Z0, Z1, 3.08, 3.13, C.blue);
    const tr = (ax, c, s, spans) => { for (const [u0, u1] of spans) wb(Bs, ax, c, c + s * 0.015, u0, u1, 0, 0.12, C.dGrey); };
    tr('x', Z0, 1, [[XW, ND[0]], [ND[1], OD[0]], [OD[1], RA.x0]]); tr('z', XW, 1, [[Z0, CD.z0], [CD.z1, Z1]]); tr('z', XE, -1, [[RA.z1, Z1]]);
    tr('x', Z1, -1, [[XW, DOORS[1][0]], [DOORS[1][1], PX0], [PX1, DOORS[0][0]], [DOORS[0][1], XE]]);
  }
  // portal frames on the plan's column lines (white I-section columns on the north wall, rafters), purlins, ridge; the
  // south columns stand in the door line
  { const Bp = B('paint', true), XF = [9.2, 15.3, 20.8, 26.9];
    for (const x of XF) {
      for (const [za, zc] of [[Z0 + 0.15, RZ], [Z1 - 0.15, RZ]]) K.beam(Bp, [x, SC - 0.25, za], [x, dk(zc) - 0.2, zc], 0.28, C.white);
      if (x < RA.x0) box('paint', x - 0.14, 0, Z0, x + 0.14, SC - 0.1, Z0 + 0.28, C.white);
    }
    for (const z of [2.8, 5.6, 8.4, RZ, 14.6, 17.4, 20.2]) K.beam(Bp, [XW, dk(z) - 0.08, z], [XE, dk(z) - 0.08, z], 0.12, C.white);
  }
  // red sprinkler mains along x, branch drops with heads
  { const Bm = B('metal', true);
    for (const z of [5.0, 18.0]) { const y = dk(z) - 0.5; pipeX('metal', y, z, XW + 0.2, XE - 0.2, 0.06, 8, C.red); for (let x = XW + 1.0; x < XE - 0.3; x += 3.6) { K.beam(Bm, [x, y, z], [x, y - 0.35, z], 0.03, C.red); box('metal', x - 0.04, y - 0.4, z - 0.04, x + 0.04, y - 0.35, z + 0.04, C.chrome); } }
    pipeZ('metal', XW + 0.5, SC - 1.0, Z0 + 0.2, Z1 - 0.2, 0.08, 8, C.red);
  }
  // LED high bays (round, on drop rods) in a 4 x 3 grid
  for (const x of [9.0, 15.0, 21.0, 27.0]) for (const z of [4.6, RZ, 18.6]) {
    const y = dk(z) - 1.4; cylY('paint', x, z, y, y + 0.18, 0.28, 12, C.grey); hq('light', x - 0.2, z - 0.2, x + 0.2, z + 0.2, y - 0.003, true);
    K.beam(B('metal', true), [x, y + 0.18, z], [x, dk(z) - 0.05, z], 0.02, C.dGrey);
  }
  yield;

  // ================================================================ apron door leaves (inside), personnel door, exits, extinguishers
  for (const [a, b] of DOORS) {
    const n = Math.max(1, Math.round((b - a) / 3.05)), w = (b - a) / n;
    for (let i = 0; i < n; i++) { const u = a + i * w, d = i % 2 ? 0.04 : 0.1; wb('paint', 'x', DI, DI - d, u, u + w, 0, doorH, C.door);
      for (let y = 0.6; y < doorH; y += 0.6) wb('paint', 'x', DI - d, DI - d - 0.012, u + 0.05, u + w - 0.05, y, y + 0.03, C.doorB);
      wb('paint', 'x', DI - d, DI - d - 0.02, u + 0.4, u + w - 0.4, doorH * 0.62, doorH * 0.62 + 0.5, C.dGrey); }
    wb('metal', 'x', DI, DI - 0.25, a - 0.2, b + 0.2, doorH, doorH + 0.3, C.grey);
    wb('paint', 'x', Z1, DI - 0.2, a - 0.2, a, 0, doorH, C.lgrey); wb('paint', 'x', Z1, DI - 0.2, b, b + 0.2, 0, doorH, C.lgrey);
  }
  // the personnel door: steel leaf swung in against the east wall side, frame, push bar, closer
  { const Bp = 'paint';
    for (const u of [PX0 - 0.06, PX1]) wb(Bp, 'x', Z1 + 0.15, Z1 - 0.04, u, u + 0.06, 0, PH + 0.06, C.dGrey);
    wb(Bp, 'x', Z1 + 0.15, Z1 - 0.04, PX0 - 0.06, PX1 + 0.06, PH, PH + 0.06, C.dGrey);
    const hx = PX1 - 0.02, W = PX1 - PX0 - 0.04; // hinge on the east jamb, leaf open ~100 degrees (against the wall)
    box('paint', hx - 0.05, 0.01, Z1 - 0.06 - W, hx, PH - 0.02, Z1 - 0.06, C.door);
    box('metal', hx - 0.09, 0.95, Z1 - 0.06 - W + 0.1, hx - 0.05, 1.0, Z1 - 0.06 - 0.15, C.chrome);
    exitSign('x', Z1, -1, (PX0 + PX1) / 2, PH + 0.2);
  }
  // closed steel doors: the north exit, 110A / 114 / 118.x on the west partition, 1H01 on the east, 100A's
  const sDoor = (ax, c, s, u0, u1) => {
    for (const [a, b] of [[u0 - 0.06, u0], [u1, u1 + 0.06], [u0 - 0.06, u1 + 0.06]]) wb('paint', ax, c, c + s * 0.05, a, b, a === u0 - 0.06 && b === u1 + 0.06 ? 2.13 : 0, 2.19, C.dGrey);
    wb('paint', ax, c, c + s * 0.035, u0, u1, 0.01, 2.13, C.door);
    wb('metal', ax, c + s * 0.035, c + s * 0.07, u1 - 0.2, u1 - 0.08, 0.95, 1.05, C.chrome);
  };
  sDoor('x', Z0, 1, ND[0], ND[1]); exitSign('x', Z0, 1, (ND[0] + ND[1]) / 2, 2.4);
  for (const [a, b] of WD) sDoor('z', XW, 1, a, b);
  sDoor('z', XE, -1, H1D[0], H1D[1]); exitSign('z', XE, -1, (H1D[0] + H1D[1]) / 2, 2.4);
  // the coiling door to shop 140: slatted curtain, bottom bar, guides, the hood, the push-button station
  { const [a, b] = OD;
    wb('metal', 'x', Z0, Z0 + 0.06, a, b, 0, OH, C.lgrey);
    for (let y = 0.15; y < OH; y += 0.15) wb('metal', 'x', Z0 + 0.06, Z0 + 0.07, a + 0.02, b - 0.02, y, y + 0.02, C.grey);
    wb('metal', 'x', Z0 + 0.06, Z0 + 0.1, a, b, 0, 0.1, C.dGrey);
    for (const u of [a - 0.12, b]) wb('metal', 'x', Z0, Z0 + 0.14, u, u + 0.12, 0, OH + 0.1, C.grey);
    wb('metal', 'x', Z0, Z0 + 0.5, a - 0.15, b + 0.15, OH + 0.05, OH + 0.6, C.grey);
    box('paint', b + 0.2, 1.2, Z0, b + 0.32, 1.4, Z0 + 0.08, C.dGrey);
  }
  // restroom 100A (block box with its door on the south face) and the block screen in front of 1H01's door (2.4 m, inferred)
  { const { x0, z0, x1, z1, h: hr } = RA;
    vq('cmu', 'z', x0, -1, z0, z1, 0, hr); vq('cmu', 'x', z1, 1, x0, x1, 0, hr); hq('paint', x0, z0, x1, z1, hr, false, 1, C.lgrey);
    wb('paint', 'z', x0, x0 - 0.015, z0, z1, 0, 0.12, C.dGrey); wb('paint', 'x', z1, z1 + 0.015, x0, RA.dx0 - 0.06, 0, 0.12, C.dGrey); wb('paint', 'x', z1, z1 + 0.015, RA.dx1 + 0.06, x1, 0, 0.12, C.dGrey);
    sDoor('x', z1, 1, RA.dx0, RA.dx1);
    solid(x0, 0, x1, z1, 0, hr, 'concrete');
    vq('cmu', 'z', 28.0, -1, 14.6, 18.15, 0, 2.4); vq('cmu', 'z', 28.12, 1, 14.72, 18.15, 0, 2.4); vq('cmu', 'x', 18.15, 1, 28.0, 28.12, 0, 2.4);
    vq('cmu', 'x', 14.6, -1, 28.0, XE, 0, 2.4); vq('cmu', 'x', 14.72, 1, 28.12, XE, 0, 2.4);
    hq('paint', 28.0, 14.6, 28.12, 18.15, 2.4, false, 1, C.lgrey); hq('paint', 28.12, 14.6, XE, 14.72, 2.4, false, 1, C.lgrey);
    solid(28.0, 14.6, 28.12, 18.15, 0, 2.4, 'concrete'); solid(28.0, 14.6, XE, 14.72, 0, 2.4, 'concrete');
  }
  // the room strips either side of the bay are closed (solid to the roof)
  solid(0, CZ, XW, D, 0, SC + RISE, 'concrete'); solid(XE, 0, L, D, 0, SC + RISE, 'concrete');
  for (const [ax, c, s, u] of [['z', RA.x0, -1, 3.4], ['z', XW, 1, 13.0], ['z', XE, -1, 13.6], ['x', Z1, -1, 8.45]]) {
    const p = ax === 'x' ? [u, c + s * 0.12] : [c + s * 0.12, u]; cylY('gloss', p[0], p[1], 0.35, 0.95, 0.085, 10, C.red); box('metal', p[0] - 0.03, 0.95, p[1] - 0.03, p[0] + 0.03, 1.08, p[1] + 0.03, C.black);
    panel(ax, c + s * 0.012, s, u - 0.1, u + 0.1, 1.3, 1.8, A.ext);
  }
  yield;

  // ================================================================ test cell (room 110): block walls, ceiling, window, door, baffles, louvre
  { const ex = XW;
    const WH = { u0: CW.z0, u1: CW.z1, y0: CW.y0, y1: CW.y1 }, DH = { u0: CD.z0, u1: CD.z1, y0: 0, y1: 2.15 };
    // inside faces (the partition's bay side is room 100's west wall), the north and west block walls, the ceiling slab
    face('cmu', 'z', CX, -1, Z0, CZ, 0, CH, [WH, DH]); vq('cmu', 'x', CZ, -1, X0, CX, 0, CH);
    vq('cmu', 'z', X0, 1, Z0, CZ, 0, CH); vq('cmu', 'x', Z0, 1, X0, CX, 0, CH);
    hq('paint', X0, Z0, CX, CZ, CH, true, 1, C.white);
    // reveals: window (frame, thick glass, sill) and the double door (frame, both steel leaves open into the cell)
    const jam = (ax, h, c0, c1) => { for (const u of [h.u0, h.u1]) wb('paint', ax, c0, c1, u - 0.05, u + 0.05, h.y0, h.y1, C.dGrey); wb('paint', ax, c0, c1, h.u0 - 0.05, h.u1 + 0.05, h.y1, h.y1 + 0.06, C.dGrey); if (h.y0 > 0) wb('paint', ax, c0 - 0.03, c1 + 0.03, h.u0 - 0.05, h.u1 + 0.05, h.y0 - 0.05, h.y0, C.dGrey); };
    jam('z', WH, CX, ex); jam('z', DH, CX, ex);
    for (const x of [CX + 0.08, ex - 0.08]) vq('glass', 'z', x, 1, CW.z0, CW.z1, CW.y0, CW.y1);
    const lw = (CD.z1 - CD.z0) / 2 - 0.02;
    box('paint', CX - lw, 0.01, CD.z0 + 0.06, CX - 0.04, 2.13, CD.z0 + 0.11, C.grey); box('paint', CX - lw, 0.01, CD.z1 - 0.11, CX - 0.04, 2.13, CD.z1 - 0.06, C.grey);
    panel('z', ex + 0.012, 1, CD.z0 - 0.1, CD.z1 + 0.1, 2.3, 2.55, A.cell); panel('z', ex + 0.012, 1, 0.6, 1.8, 1.2, 1.38, A.ear);
    panel('z', ex + 0.012, 1, 4.5, 6.1, 2.6, 3.4, A.danger);
    panel('x', CZ - 0.012, -1, 2.0, 3.6, 2.6, 3.4, A.danger);
    // west wall acoustic baffles, north wall intake louvre, fluorescent strips, the exhaust collectors up through the ceiling
    for (let z = 0.6; z + 1.2 <= CZ - 0.2; z += 1.3) { wb('baff', 'z', X0, X0 + 0.08, z, z + 1.2, 0.5, CH - 0.4); }
    wb('metal', 'x', Z0, Z0 + 0.1, 1.0, 5.0, 2.4, 4.6, C.grey);
    for (let y = 2.5; y < 4.55; y += 0.15) K.beam(B('metal', true), [1.05, y, Z0 + 0.13], [4.95, y - 0.04, Z0 + 0.18], 0.03, C.lgrey);
    for (const [x, z] of [[1.8, 1.6], [1.8, 5.6], [4.6, 1.6], [4.6, 5.6]]) { box('paint', x - 0.6, CH - 0.08, z - 0.08, x + 0.6, CH, z + 0.08, C.white); hq('light', x - 0.58, z - 0.06, x + 0.58, z + 0.06, CH - 0.083, true); }
    for (const sz2 of [-1, 1]) { const z = TPZ + sz2 * 0.62; revX('metal', TPY + 0.05, z, [[TPX - 1.4, 0.0], [TPX - 1.4, 0.13], [TPX - 1.15, 0.16]], 10, C.caseD);
      K.beam(B('metal', true), [TPX - 1.15, TPY + 0.1, z], [TPX - 1.15, TPY + 0.9, z + sz2 * 0.5], 0.32, C.dGrey); cylY('metal', TPX - 1.15, z + sz2 * 0.5, TPY + 0.9, CH, 0.25, 10, C.grey); }
    // colliders: the partition either side of the door (the window stays solid), the lintel
    solid(CX, 0, ex, CD.z0, 0, SC, 'concrete'); solid(CX, CD.z1, ex, CZ, 0, SC, 'concrete');
    solid(CX, CD.z0, ex, CD.z1, 2.15, SC, 'concrete', true);
  }
  yield;

  // ================================================================ turboprop on its test frame (cell)
  { const Bm = B('metal', true), y = TPY, z = TPZ;
    // black steel frame: two A-frames, base rails, top rails, the mount ring, X braces
    const fx0 = TPX - 2.3, fx1 = TPX - 0.55, fw = 0.75;
    for (const sz2 of [-1, 1]) { const zz = z + sz2 * fw;
      K.beam(Bm, [fx0, 0.05, zz], [fx1, 0.05, zz], 0.12, C.black); K.beam(Bm, [fx0, y - 0.25, zz], [fx1, y - 0.25, zz], 0.1, C.black);
      for (const x of [fx0, fx1]) K.beam(Bm, [x, 0, zz], [x, y - 0.2, zz], 0.12, C.black);
      K.beam(Bm, [fx0, 0.1, zz], [fx1, y - 0.3, zz], 0.07, C.black); K.beam(Bm, [fx1, 0.1, zz], [fx0, y - 0.3, zz], 0.07, C.black); }
    for (const x of [fx0, fx1]) { K.beam(Bm, [x, 0.05, z - fw], [x, 0.05, z + fw], 0.1, C.black); K.beam(Bm, [x, y - 0.25, z - fw], [x, y - 0.25, z + fw], 0.08, C.black); }
    revX('metal', y, z, [[fx1 + 0.05, 0.5], [fx1 + 0.12, 0.5]], 16, C.black);
    // engine: reduction gearbox, exhaust case, the long accessory body, the intake screen, accessory gearbox at the back
    revX('metal', y, z, [[TPX, 0.12], [TPX - 0.1, 0.28], [TPX - 0.45, 0.34], [TPX - 0.75, 0.36], [TPX - 1.0, 0.33], [TPX - 1.5, 0.3], [TPX - 2.1, 0.29], [TPX - 2.3, 0.33], [TPX - 2.65, 0.31], [TPX - 2.8, 0.0]], 18, C.olive);
    revX('metal', y, z, [[TPX - 2.12, 0.3], [TPX - 2.28, 0.3]], 18, C.dGrey);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * PI; K.beam(Bm, [TPX - 0.8, y + 0.36 * Math.cos(a), z + 0.36 * Math.sin(a)], [TPX - 2.0, y + 0.31 * Math.cos(a), z + 0.31 * Math.sin(a)], 0.025, k % 3 ? C.brass : C.red); }
    box('metal', TPX - 1.9, y - 0.62, z - 0.25, TPX - 1.2, y - 0.3, z + 0.25, C.dGrey);
    K.beam(Bm, [TPX - 1.3, y - 0.3, z + 0.3], [TPX - 0.3, y - 0.15, z + 0.75], 0.04, C.hose); K.beam(Bm, [TPX - 1.6, y - 0.3, z - 0.3], [TPX - 2.3, 0.4, z - 1.3], 0.04, C.red);
    // spinner (black, white rings) and three black blades with white tips
    revX('gloss', y, z, [[TPX, 0.32], [TPX + 0.18, 0.31], [TPX + 0.38, 0.25], [TPX + 0.55, 0.14], [TPX + 0.66, 0.0]], 20, C.black);
    revX('gloss', y, z, [[TPX + 0.17, 0.315], [TPX + 0.2, 0.31]], 20, C.white); revX('gloss', y, z, [[TPX + 0.52, 0.16], [TPX + 0.545, 0.145]], 20, C.white);
    const Bb = B('gloss', true);
    for (let k = 0; k < 3; k++) {
      const a = PI / 2 + (k / 3) * 2 * PI + 0.3, ca = Math.cos(a), sa = Math.sin(a), tc = -sa, ts = ca; // radial (ca, sa) in y / z; tangent (tc, ts)
      const P = (r, w, dx) => [TPX + 0.22 + dx, y + r * ca + w * tc, z + r * sa + w * ts], pt = 0.42; // pitch: chord tilted toward x
      const sec = [[0.28, 0.07], [0.5, 0.12], [0.8, 0.13], [1.1, 0.1], [1.24, 0.07]];
      for (let i = 0; i + 1 < sec.length; i++) { const [ra, wa] = sec[i], [rb, wbb] = sec[i + 1], col = rb > 1.1 ? C.white : C.black;
        qn(Bb, P(ra, -wa, wa * pt), P(ra, wa, -wa * pt), P(rb, wbb, -wbb * pt), P(rb, -wbb, wbb * pt), [1, 0, 0], null, col); }
    }
    panel('z', TPX - 0.9, 1, z - 0.06, z + 0.06, y + 0.35, y + 0.47, A.tag);
    solid(fx0 - 0.1, z - fw - 0.1, TPX + 0.7, z + fw + 0.1, 0, 2.9, 'metal');
    // the prop arc stays free of the walk: a rope line on stanchions across the cell east of the prop, the disc itself solid
    for (const zz of [3.6, 6.8]) { cylY('metal', TPX + 1.2, zz, 0, 0.95, 0.03, 6, C.chrome); cylY('metal', TPX + 1.2, zz, 0, 0.03, 0.16, 10, C.dGrey); }
    K.beam(Bm, [TPX + 1.2, 0.9, 3.6], [TPX + 1.2, 0.9, 6.8], 0.03, C.yellow);
    solid(TPX + 1.12, 3.5, TPX + 1.28, CZ, 0, 1.0, 'metal'); solid(TPX - 0.2, z - 1.3, TPX + 0.75, z + 1.3, 0, 3.3, 'metal');
  }
  yield;

  // ================================================================ control desk outside the window
  { const x0 = XW + 0.05, x1 = x0 + 0.75, z0 = 3.8, z1 = 6.8;
    box('paint', x0, 0.72, z0, x1, 0.76, z1, C.lgrey); box('paint', x0 + 0.02, 0, z0 + 0.02, x1 - 0.02, 0.72, z0 + 0.6, C.cab); box('paint', x0 + 0.02, 0, z1 - 0.6, x1 - 0.02, 0.72, z1 - 0.02, C.cab);
    for (const zc of [4.5, 5.3, 6.1]) { box('paint', x0 + 0.18, 0.76, zc - 0.05, x0 + 0.26, 0.98, zc + 0.05, C.black); box('paint', x0 + 0.12, 0.98, zc - 0.32, x0 + 0.17, 1.33, zc + 0.32, C.black); panel('z', x0 + 0.172, 1, zc - 0.3, zc + 0.3, 1.0, 1.31, A.gauges, 'screen'); }
    box('paint', x0 + 0.38, 0.76, 5.0, x0 + 0.62, 0.8, 5.8, C.dGrey); for (const zc of [5.15, 5.4, 5.65]) box('metal', x0 + 0.45, 0.8, zc - 0.015, x0 + 0.5, 0.95, zc + 0.015, zc === 5.4 ? C.red : C.black);
    chair(x1 + 0.55, 4.6, -PI / 2, C.navy); chair(x1 + 0.55, 6.0, -PI / 2, C.navy);
    solid(x0, z0, x1, z1, 0, 0.9, 'wood');
  }
  yield;

  // ================================================================ turbofan on its blue stand
  { const y = TFY, z = TFZ, Bm = B('metal', true), Bg = B('gloss', true);
    // fan case (outer, inner, lip), core casings, exhaust; spinner; fan blades; inlet guide vanes behind them
    revX('metal', y, z, [[TFX, 0.66], [TFX - 0.08, 0.7], [TFX - 0.62, 0.68], [TFX - 0.75, 0.58]], 28, C.case);
    revX('metal', y, z, [[TFX - 0.02, 0.6], [TFX - 0.6, 0.6]], 28, C.caseD); ringX('metal', TFX, y, z, 0.6, 0.66, 28, C.case);
    revX('metal', y, z, [[TFX - 0.75, 0.58], [TFX - 0.95, 0.5], [TFX - 1.6, 0.48], [TFX - 1.9, 0.44], [TFX - 2.5, 0.42], [TFX - 2.8, 0.36], [TFX - 3.15, 0.33]], 20, C.core);
    revX('metal', y, z, [[TFX - 3.15, 0.33], [TFX - 3.16, 0.27]], 20, C.dGrey); revX('metal', y, z, [[TFX - 3.16, 0.27], [TFX - 2.9, 0.18]], 16, C.black);
    revX('metal', y, z, [[TFX - 2.9, 0.18], [TFX - 3.35, 0.0]], 12, C.dGrey);
    revX('gloss', y, z, [[TFX - 0.1, 0.22], [TFX + 0.05, 0.215], [TFX + 0.2, 0.17], [TFX + 0.32, 0.1], [TFX + 0.42, 0.0]], 20, C.white);
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * 2 * PI, P = (r, da, dx) => [TFX - 0.18 + dx, y + r * Math.cos(a + da), z + r * Math.sin(a + da)];
      qn(Bm, P(0.2, 0, 0.07), P(0.2, 0.2, -0.07), P(0.595, 0.14, -0.035), P(0.595, 0, 0.035), [1, 0, 0], null, C.lgrey);
    }
    for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * PI; K.beam(Bm, [TFX - 0.45, y + 0.22 * Math.cos(a), z + 0.22 * Math.sin(a)], [TFX - 0.45, y + 0.59 * Math.cos(a), z + 0.59 * Math.sin(a)], 0.025, C.grey); }
    // accessories: gearbox under the core, harness and tubes (yellow / brass / orange), the starter on top, tags
    box('metal', TFX - 1.7, y - 0.78, z - 0.28, TFX - 0.95, y - 0.45, z + 0.28, C.caseD);
    cylY('metal', TFX - 1.3, z + 0.2, y + 0.4, y + 0.75, 0.13, 10, C.dGrey); box('metal', TFX - 1.42, y + 0.75, z + 0.08, TFX - 1.18, y + 0.85, z + 0.32, C.black);
    const R = rng(83);
    for (let k = 0; k < 12; k++) { const a0 = R() * 2 * PI, a1 = a0 + (R() - 0.5) * 1.4, r0 = 0.5 + R() * 0.06, x0 = TFX - 0.85 - R() * 0.4, x1 = TFX - 1.7 - R() * 1.1, r1 = 0.43 + R() * 0.05;
      K.beam(Bm, [x0, y + r0 * Math.cos(a0), z + r0 * Math.sin(a0)], [x1, y + r1 * Math.cos(a1), z + r1 * Math.sin(a1)], 0.02 + R() * 0.02, [C.yellow, C.brass, C.orange, C.chrome][k % 4]); }
    panel('z', z + 0.71, 1, TFX - 0.42, TFX - 0.26, y + 0.1, y + 0.3, A.tag); panel('x', z - 0.69, -1, TFX - 0.36, TFX - 0.2, y + 0.05, y + 0.25, A.tag);
    // blue stand: base rails, two uprights with the trunnion mounts, the arm to the rear mount, gussets, the right-hand frame
    for (const sz2 of [-1, 1]) { const zz = z + sz2 * 0.85; box('gloss', TFX - 3.4, 0, zz - 0.08, TFX + 0.3, 0.16, zz + 0.08, C.blue); }
    for (const x of [TFX - 3.3, TFX + 0.2]) box('gloss', x - 0.08, 0, z - 0.93, x + 0.08, 0.16, z + 0.93, C.blue);
    for (const [x, sz2] of [[TFX - 0.9, -1], [TFX - 0.9, 1], [TFX - 2.3, -1], [TFX - 2.3, 1]]) {
      const zz = z + sz2 * 0.85; box('gloss', x - 0.09, 0.16, zz - 0.09, x + 0.09, y - 0.05, zz + 0.09, C.blue);
      K.beam(Bg, [x, y - 0.1, zz], [x, y - 0.1, z + sz2 * 0.5], 0.12, C.blue); box('gloss', x - 0.12, y - 0.2, z + sz2 * 0.48 - 0.06, x + 0.12, y + 0.05, z + sz2 * 0.48 + 0.06, C.blueS);
      K.beam(Bg, [x - 0.5, 0.16, zz], [x, y - 0.4, zz], 0.08, C.blue);
    }
    box('gloss', TFX - 3.7, y - 0.25, z - 0.2, TFX - 3.3, y + 0.25, z + 0.2, C.blue); K.beam(Bg, [TFX - 3.5, 0.16, z], [TFX - 3.5, y - 0.25, z], 0.18, C.blue);
    pipeX('gloss', y, z, TFX - 3.35, TFX - 3.15, 0.12, 12, C.blue);
    box('gloss', TFX - 3.6, 0, z - 0.4, TFX - 3.4, 0.16, z + 0.4, C.blue);
    // spare spinner and a fan blade on the stand's base
    revX('gloss', 0.32, z + 0.65, [[TFX - 1.6, 0.18], [TFX - 1.45, 0.15], [TFX - 1.3, 0.06], [TFX - 1.22, 0.0]], 12, C.white);
    solid(TFX - 3.75, z - 1.0, TFX + 0.45, z + 1.0, 0, 2.3, 'metal');
  }
  yield;

  // ================================================================ blue rolling work platform beside the turbofan
  { const x0 = 20.0, x1 = 22.4, z0 = 10.6, z1 = 11.8, hp = 1.05, Bm = B('metal', true);
    for (const x of [x0, x1]) for (const z of [z0, z1]) { K.beam(Bm, [x, 0.12, z], [x, hp, z], 0.05, C.blue); cylY('metal', x, z, 0.0, 0.12, 0.06, 8, C.black); }
    box('metal', x0, hp - 0.04, z0, x1, hp, z1, C.grey); for (let x = x0 + 0.05; x < x1; x += 0.1) box('metal', x, hp, z0 + 0.02, x + 0.02, hp + 0.005, z1 - 0.02, C.dGrey);
    for (const z of [z0, z1]) { K.beam(Bm, [x0, hp + 1.0, z], [x1, hp + 1.0, z], 0.04, C.blue); K.beam(Bm, [x0, hp + 0.5, z], [x1, hp + 0.5, z], 0.03, C.blue); K.beam(Bm, [x0, hp, z], [x0, hp + 1.0, z], 0.04, C.blue); K.beam(Bm, [x1, hp, z], [x1, hp + 1.0, z], 0.04, C.blue); }
    K.beam(Bm, [x0, 0.2, z0], [x1, hp - 0.1, z1], 0.04, C.blue); K.beam(Bm, [x1, 0.2, z0], [x0, hp - 0.1, z1], 0.04, C.blue);
    // the stair (four treads down to the east)
    for (let k = 1; k <= 4; k++) { const xs = x1 + k * 0.26, ys = hp - k * 0.21; box('metal', xs - 0.26, ys - 0.03, z0 + 0.05, xs, ys, z1 - 0.05, C.grey); }
    for (const z of [z0 + 0.03, z1 - 0.03]) { K.beam(Bm, [x1, hp, z], [x1 + 1.05, 0.0, z], 0.05, C.blue); K.beam(Bm, [x1, hp + 1.0, z], [x1 + 1.05, 0.9, z], 0.04, C.blue); }
    solid(x0 - 0.05, z0 - 0.05, x1 + 1.1, z1 + 0.05, 0, 2.05, 'metal');
  }
  yield;

  // ================================================================ north wall: cabinets, printer, posters, banner, workbench
  { const zc = Z0;
    // dark lab cabinets with a worktop (9.5..15.0, between the column lines), spinner models and a binder row on it
    for (let x = 9.5; x < 14.9; x += 1.1) { box('paint', x, 0.1, zc, x + 1.08, 0.9, zc + 0.62, C.cab); for (const [ya, yb] of [[0.12, 0.38], [0.4, 0.62], [0.64, 0.88]]) box('paint', x + 0.03, ya, zc + 0.62, x + 1.05, yb, zc + 0.635, C.cabD); box('metal', x + 0.4, 0.82, zc + 0.635, x + 0.68, 0.84, zc + 0.66, C.chrome); }
    box('paint', 9.48, 0.9, zc, 15.0, 0.94, zc + 0.66, C.dGrey);
    for (const [x, r] of [[10.0, 0.12], [10.5, 0.09], [11.7, 0.1]]) { const Bk = B('gloss', true); for (let i = 0; i < 10; i++) { const a0 = (i / 10) * 2 * PI, a1 = ((i + 1) / 10) * 2 * PI, P = (a, rr, yy) => [x + rr * Math.cos(a), yy, zc + 0.35 + rr * Math.sin(a)]; qn(Bk, P(a0, r, 0.94), P(a1, r, 0.94), P(a1, 0, 0.94 + r * 2.2), P(a0, 0, 0.94 + r * 2.2), [Math.cos((a0 + a1) / 2), 0.4, Math.sin((a0 + a1) / 2)], null, C.white); } }
    for (let k = 0; k < 14; k++) box('paint', 13.8 + k * 0.08, 0.94, zc + 0.08, 13.86 + k * 0.08, 1.24, zc + 0.36, [C.blue, C.dGrey, C.red, C.white][k % 4]);
    // 3D printer (black cabinet, lit build window, screen), the tall cabinet (east of the coiling door and the column)
    box('paint', 21.1, 0, zc, 21.95, 1.75, zc + 0.8, C.black); box('paint', 21.18, 0.9, zc + 0.8, 21.87, 1.55, zc + 0.81, C.dGrey); hq('light', 21.2, zc + 0.1, 21.85, zc + 0.7, 1.52, true);
    panel('x', zc + 0.812, 1, 21.25, 21.5, 0.7, 0.85, A.printer, 'screen'); box('paint', 21.3, 0.95, zc + 0.3, 21.75, 1.05, zc + 0.6, C.white);
    box('paint', 22.15, 0, zc, 23.15, 2.0, zc + 0.6, C.cab); box('paint', 22.64, 0.05, zc + 0.6, 22.66, 1.95, zc + 0.61, C.black);
    // posters with the blue header (the refs' teaching boards) above the cabinets, the wall graphic further east
    [[9.7, A.p0], [11.0, A.p1], [12.3, A.p2], [13.6, A.p3]].forEach(([x, r]) => { box('paint', x - 0.03, 1.47, zc, x + 1.23, 2.73, zc + 0.02, C.black); panel('x', zc + 0.022, 1, x, x + 1.2, 1.5, 2.7, r); });
    panel('x', zc + 0.012, 1, 21.0, 26.2, 3.5, 4.15, A.banner);
    panel('x', zc + 0.012, 1, 23.4, 24.6, 1.5, 1.68, A.smoke);
    // workbench (blue steel frame, butcher block top, vise, pegboard) at the west end of the north wall
    { const x0 = 6.8, x1 = 8.8, Bm = B('metal', true);
      box('paint', x0, 0.86, zc, x1, 0.92, zc + 0.75, C.wood);
      for (const x of [x0 + 0.05, x1 - 0.05]) for (const z of [zc + 0.05, zc + 0.7]) K.beam(Bm, [x, 0, z], [x, 0.86, z], 0.05, C.blue);
      K.beam(Bm, [x0 + 0.05, 0.2, zc + 0.7], [x1 - 0.05, 0.2, zc + 0.7], 0.04, C.blue);
      box('metal', x1 - 0.45, 0.92, zc + 0.55, x1 - 0.2, 1.05, zc + 0.75, C.blue); box('metal', x1 - 0.4, 0.97, zc + 0.75, x1 - 0.25, 1.03, zc + 0.85, C.chrome);
      box('paint', x0, 1.05, zc, x1, 1.9, zc + 0.02, C.lgrey);
      const Rt = rng(89); for (let k = 0; k < 9; k++) { const x = x0 + 0.15 + k * 0.2 + (Rt() - 0.5) * 0.06, h = 0.12 + Rt() * 0.2, yt = 1.3 + Rt() * 0.45; box('metal', x - 0.012, yt - h, zc + 0.03, x + 0.012, yt, zc + 0.05, [C.red, C.dGrey, C.chrome][k % 3]); }
      solid(x0, zc, x1, zc + 0.8, 0, 0.95, 'wood');
    }
    solid(9.48, zc, 15.0, zc + 0.85, 0, 1.2, 'wood'); solid(21.1, zc, 23.2, zc + 0.85, 0, 2.0, 'wood');
  }
  yield;

  // ================================================================ east partition red roll cabinets; south: carts, blade, toolbox, tyre
  rollCab('z', XE, -1, 5.0, 6.2, 1.05, C.red, C.redD); rollCab('z', XE, -1, 6.3, 7.5, 1.05, C.red, C.redD); rollCab('z', XE, -1, 7.6, 8.5, 1.4, C.red, C.redD);
    rollCab('z', XE, -1, 9.6, 11.0, 1.05, C.red, C.redD);
    for (const z of [5.6, 6.9, 10.3]) panel('z', XE - 0.64, -1, z - 0.2, z + 0.2, 0.98, 1.03, A.badge);
    solid(XE - 0.7, 4.95, XE, 8.55, 0, 1.45, 'metal'); solid(XE - 0.7, 9.55, XE, 11.05, 0, 1.1, 'metal');
  { // orange carts (frame, two shelves, castors), one with a grey tool box and drawings on top
    const cart = (x0, z0, x1, z1) => { const Bm = B('metal', true);
      for (const x of [x0, x1]) for (const z of [z0, z1]) { K.beam(Bm, [x, 0.12, z], [x, 0.9, z], 0.04, C.orange); cylY('metal', x, z, 0, 0.12, 0.05, 8, C.black); }
      for (const y of [0.3, 0.88]) { box('paint', x0, y, z0, x1, y + 0.03, z1, C.wood); for (const z of [z0, z1]) K.beam(Bm, [x0, y, z], [x1, y, z], 0.045, C.orange); }
      solid(x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, 0, 0.95, 'metal'); };
    cart(15.4, 16.4, 17.0, 17.2); cart(26.2, 16.4, 27.8, 17.2);
    box('metal', 15.7, 0.91, 16.55, 16.3, 1.1, 16.95, C.grey); box('paint', 16.4, 0.915, 16.5, 16.9, 0.92, 17.1, C.white);
    // blue grated platform cart (the lab ref)
    { const x0 = 17.6, x1 = 18.8, z0 = 16.3, z1 = 17.3, hp = 0.75, Bm = B('metal', true);
      for (const x of [x0, x1]) for (const z of [z0, z1]) { K.beam(Bm, [x, 0.1, z], [x, hp, z], 0.05, C.navy); cylY('metal', x, z, 0, 0.1, 0.05, 8, C.black); }
      box('metal', x0, hp - 0.03, z0, x1, hp, z1, C.dGrey); for (let z = z0 + 0.05; z < z1; z += 0.08) box('metal', x0 + 0.02, hp, z, x1 - 0.02, hp + 0.004, z + 0.015, C.grey);
      K.beam(Bm, [x0, 0.15, z0], [x1, hp - 0.05, z1], 0.04, C.navy); K.beam(Bm, [x1, 0.15, z0], [x0, hp - 0.05, z1], 0.04, C.navy);
      solid(x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, 0, 0.8, 'metal'); }
    // helicopter rotor blade on two padded stands (white, red and white tip)
    { const y = 1.05, z = 19.6, xa = 21.0, xb = 28.3, Bb = B('paint', true);
      box('paint', xa, y - 0.02, z - 0.2, xb, y + 0.04, z + 0.2, C.white); qn(B('atlas'), [xa, y + 0.041, z + 0.2], [xb, y + 0.041, z + 0.2], [xb, y + 0.041, z - 0.2], [xa, y + 0.041, z - 0.2], [0, 1, 0], UV(A.blade));
      box('metal', xa - 0.35, y - 0.06, z - 0.12, xa, y + 0.08, z + 0.12, C.grey);
      for (const x of [22.1, 26.9]) { K.beam(Bb, [x, 0, z - 0.4], [x, y - 0.02, z], 0.06, C.red); K.beam(Bb, [x, 0, z + 0.4], [x, y - 0.02, z], 0.06, C.red); box('paint', x - 0.15, y - 0.08, z - 0.25, x + 0.15, y - 0.02, z + 0.25, C.black); }
      solid(21.9, z - 0.45, 22.3, z + 0.45, 0, 1.1, 'metal'); solid(26.7, z - 0.45, 27.1, z + 0.45, 0, 1.1, 'metal'); }
    // open red tool box and a main-wheel tyre on the floor (the students ref)
    { const x0 = 23.6, z0 = 17.9; box('gloss', x0, 0, z0, x0 + 0.75, 0.42, z0 + 0.4, C.red); box('gloss', x0, 0.42, z0 - 0.06, x0 + 0.75, 0.47, z0 + 0.4, C.redD);
      box('gloss', x0, 0.42, z0 - 0.38, x0 + 0.75, 0.82, z0 - 0.34, C.red); box('metal', x0 + 0.28, 0.83, z0 - 0.38, x0 + 0.47, 0.86, z0 - 0.34, C.chrome);
      revX('paint', 0.18, z0 + 1.0, [[x0 + 0.95, 0.06], [x0 + 0.95, 0.18], [x0 + 1.0, 0.2], [x0 + 1.12, 0.2], [x0 + 1.17, 0.18], [x0 + 1.17, 0.06]], 16, C.tyre);
      solid(x0, z0 - 0.4, x0 + 0.75, z0 + 0.4, 0, 0.5, 'metal'); }
  }
  yield;

  // ================================================================ powerplant-lab kit (polytechnic.purdue.edu powerplant-lab photos)
  // A PW4000-class high-bypass turbofan, cowls off, on a black stand with yellow-edged diamond plate and an aluminium step
  // (powerplant-lab-1.jpg); fan face east at BX, axis along x at (BY, BZ)
  { const BX = 14.0, BY = 2.05, BZ = 19.4, y = BY, z = BZ, Bm = B('metal', true);
    // fan case: silver lip, the green primer band, the tan fan cowl, the rear flange; the dark duct inside; the fan frame
    revX('metal', y, z, [[BX, 1.36], [BX - 0.05, 1.44], [BX - 0.5, 1.44]], 32, C.silver);
    revX('metal', y, z, [[BX - 0.5, 1.44], [BX - 0.62, 1.45]], 32, C.primer);
    revX('metal', y, z, [[BX - 0.62, 1.45], [BX - 1.45, 1.42], [BX - 1.55, 1.36]], 32, C.tan);
    revX('metal', y, z, [[BX - 0.02, 1.33], [BX - 1.5, 1.3]], 32, C.dGrey); ringX('metal', BX, y, z, 1.33, 1.38, 32, C.silver);
    ringX('metal', BX - 1.52, y, z, 0.8, 1.32, 24, C.fins);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * 2 * PI + 0.15; K.beam(Bm, [BX - 1.2, y + 0.8 * Math.cos(a), z + 0.8 * Math.sin(a)], [BX - 1.2, y + 1.3 * Math.cos(a), z + 1.3 * Math.sin(a)], 0.08, C.dGrey); }
    // spinner and 22 wide-chord fan blades (dark titanium)
    revX('gloss', y, z, [[BX - 0.35, 0.45], [BX - 0.1, 0.44], [BX + 0.1, 0.36], [BX + 0.3, 0.2], [BX + 0.42, 0.0]], 20, C.dGrey);
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * 2 * PI, P = (r, da, dx) => [BX - 0.3 + dx, y + r * Math.cos(a + da), z + r * Math.sin(a + da)];
      qn(Bm, P(0.44, 0, 0.14), P(0.44, 0.2, -0.14), P(1.3, 0.13, -0.08), P(1.3, -0.02, 0.08), [1, 0, 0], null, C.grey);
    }
    // core: intermediate case, compressor casings, the combustor; tubes, a yellow gearbox drum, white boxes, blue tape
    revX('metal', y, z, [[BX - 1.5, 0.95], [BX - 1.75, 0.82], [BX - 2.6, 0.74], [BX - 3.4, 0.68], [BX - 4.1, 0.72], [BX - 4.5, 0.66]], 24, C.dull);
    const Rk = rng(97);
    for (let k = 0; k < 16; k++) { const a0 = Rk() * 2 * PI, a1 = a0 + (Rk() - 0.5) * 1.6, x0 = BX - 1.8 - Rk() * 0.8, x1 = BX - 3.0 - Rk() * 1.4;
      K.beam(Bm, [x0, y + 0.8 * Math.cos(a0), z + 0.8 * Math.sin(a0)], [x1, y + 0.76 * Math.cos(a1), z + 0.76 * Math.sin(a1)], 0.03 + Rk() * 0.04, [C.chrome, C.brass, C.silver, C.yellow][k % 4]); }
    for (const [dx, a] of [[2.2, 2.2], [3.3, 1.9]]) { const cy2 = y + 0.82 * Math.cos(a), cz2 = z + 0.82 * Math.sin(a); revX('gloss', cy2, cz2, [[BX - dx + 0.12, 0.0], [BX - dx + 0.12, 0.13], [BX - dx - 0.12, 0.13], [BX - dx - 0.12, 0.0]], 12, C.yellow); }
    box('paint', BX - 2.9, y + 0.55, z + 0.45, BX - 2.4, y + 0.85, z + 0.8, C.white); box('paint', BX - 3.8, y - 0.9, z + 0.2, BX - 3.3, y - 0.6, z + 0.55, C.white);
    box('metal', BX - 3.2, y - 0.95, z - 0.4, BX - 2.0, y - 0.6, z + 0.15, C.dGrey);
    // turbine case: ribbed bronze (the photo's banded LPT case), the rear flange, the exhaust cone
    { const x0 = BX - 4.5, prof = [[x0, 0.82]]; for (let k = 1; k <= 12; k++) prof.push([x0 - k * 0.12, k % 2 ? 0.9 : 0.86]);
      for (let i = 0; i + 1 < prof.length; i++) revX('metal', y, z, [prof[i], prof[i + 1]], 28, i % 2 ? C.bronzeL : C.bronze); }
    revX('metal', y, z, [[BX - 5.94, 0.92], [BX - 6.02, 0.92], [BX - 6.02, 0.5]], 28, C.dGrey);
    revX('metal', y, z, [[BX - 6.02, 0.5], [BX - 6.6, 0.0]], 16, C.dull);
    // black stand: base frame, the cradle under the fan case, posts to the core / turbine mounts; diamond plate decks with
    // the yellow nosing either side; the aluminium step on the aisle side
    const sx0 = BX - 6.5, sx1 = BX + 0.6;
    for (const zz of [z - 1.05, z + 1.05]) box('paint', sx0, 0, zz - 0.12, sx1, 0.4, zz + 0.12, C.black);
    for (const x of [sx0 + 0.1, BX - 3.0, sx1 - 0.1]) box('paint', x - 0.1, 0, z - 1.05, x + 0.1, 0.4, z + 1.05, C.black);
    box('paint', BX - 1.3, 0.4, z - 0.7, BX - 0.6, y - 1.42, z + 0.7, C.black);
    for (const x of [BX - 2.6, BX - 5.2]) { box('paint', x - 0.1, 0.4, z - 0.12, x + 0.1, y - 0.7, z + 0.12, C.black); K.beam(B('paint', true), [x - 0.6, 0.4, z], [x, y - 0.75, z], 0.08, C.black); }
    for (const s2 of [-1, 1]) { const za = z + s2 * 1.17, zb = z + s2 * 1.5;
      box('paint', BX - 5.2, 0.4, Math.min(za, zb), BX - 1.6, 0.46, Math.max(za, zb), C.plate);
      box('paint', BX - 5.2, 0.4, s2 > 0 ? zb - 0.12 : zb, BX - 1.6, 0.463, s2 > 0 ? zb : zb + 0.12, C.yellow);
      box('paint', BX - 5.2, 0, Math.min(zb, zb - s2 * 0.08), BX - 1.6, 0.4, Math.max(zb, zb - s2 * 0.08), C.black); }
    { const zs = z + 1.5; for (let k = 0; k < 2; k++) { const zt = zs + 0.25 + k * 0.28, yt = 0.42 - k * 0.2; box('metal', BX - 3.7, yt - 0.03, zt - 0.14, BX - 2.9, yt, zt + 0.14, C.alu); }
      for (const x of [BX - 3.68, BX - 2.92]) { K.beam(Bm, [x, 0, zs + 0.85], [x, 0.44, zs + 0.1], 0.03, C.alu); K.beam(Bm, [x, 0.44, zs + 0.1], [x, 1.25, zs + 0.3], 0.025, C.alu); } }
    solid(sx0, z - 1.55, sx1, z + 1.55, 0, BY + 1.46, 'metal');
    solid(BX - 3.75, z + 1.55, BX - 2.85, z + 2.4, 0, 0.5, 'metal');
  }
  yield;

  // two yellow engine run booths against the south wall either side of the apron doors (featured photo): open fronts to
  // the bay, a dark window band, a flat-four with a black two-blade prop inside each
  { const zb = Z1 - 0.02, zf = zb - 1.6, hb = 2.05;
    for (const [x0, x1] of [[6.5, 8.05], [27.75, 29.3]]) {
      box('gloss', x0, 0, zf, x1, 0.12, zb, C.booth); box('gloss', x0, hb - 0.08, zf, x1, hb, zb, C.booth); box('gloss', x0, 0.12, zb - 0.06, x1, hb - 0.08, zb, C.booth);
      for (const x of [x0, x1 - 0.06]) box('gloss', x, 0.12, zf, x + 0.06, hb - 0.08, zb - 0.06, C.booth);
      box('paint', x0 + 0.06, 1.25, zb - 0.07, x1 - 0.06, 1.85, zb - 0.06, C.black); box('gloss', x0 - 0.01, 1.86, zf - 0.02, x1 + 0.01, hb - 0.08, zf + 0.04, C.booth);
      const cx = (x0 + x1) / 2, cz = zb - 0.8, Bm = B('metal', true);
      box('metal', cx - 0.25, 0.12, cz - 0.25, cx + 0.25, 0.75, cz + 0.25, C.dGrey); box('metal', cx - 0.3, 0.75, cz - 0.3, cx + 0.3, 1.05, cz + 0.2, C.crank);
      for (const s2 of [-1, 1]) for (const dz of [-0.12, 0.08]) K.beam(Bm, [cx, 0.92, cz + dz], [cx + s2 * 0.48, 0.95, cz + dz], 0.09, C.fins);
      cylY('metal', cx, cz - 0.38, 0.86, 0.98, 0.1, 10, C.chrome);
      K.beam(Bm, [cx - 0.62, 1.1, cz - 0.42], [cx + 0.62, 0.84, cz - 0.42], 0.06, C.black);
      solid(x0, zf, x1, zb, 0, hb, 'metal');
    }
  }
  // steel-grid workbench tables along the north wall (featured photo) with parts on them, and three flat-four engines on
  // orange stands in front of them
  { const zc = Z0;
    for (const x0 of [23.25, 24.75]) { const x1 = x0 + 1.5, z0 = zc + 0.25, z1 = zc + 1.15;
      for (const x of [x0 + 0.03, x1 - 0.03]) for (const z of [z0 + 0.03, z1 - 0.03]) box('metal', x - 0.025, 0, z - 0.025, x + 0.025, 0.9, z + 0.025, C.grey);
      for (const yy of [0.3, 0.88]) { box('metal', x0, yy, z0, x1, yy + 0.03, z0 + 0.04, C.grey); box('metal', x0, yy, z1 - 0.04, x1, yy + 0.03, z1, C.grey);
        box('metal', x0, yy, z0, x0 + 0.04, yy + 0.03, z1, C.grey); box('metal', x1 - 0.04, yy, z0, x1, yy + 0.03, z1, C.grey);
        for (let x = x0 + 0.15; x < x1 - 0.05; x += 0.15) box('metal', x - 0.006, yy + 0.005, z0, x + 0.006, yy + 0.025, z1, C.lgrey);
        for (let z = z0 + 0.15; z < z1 - 0.05; z += 0.15) box('metal', x0, yy + 0.008, z - 0.006, x1, yy + 0.022, z + 0.006, C.lgrey); }
      const Rp = rng(Math.round(x0 * 10));
      for (let k = 0; k < 3; k++) { const px = x0 + 0.25 + Rp() * 1.0, pz = z0 + 0.2 + Rp() * 0.5, c = [C.crank, C.chrome, C.red, C.fins][Math.floor(Rp() * 4)];
        if (Rp() < 0.5) cylY('metal', px, pz, 0.91, 0.91 + 0.12 + Rp() * 0.15, 0.06 + Rp() * 0.04, 8, c); else box('metal', px - 0.12, 0.91, pz - 0.08, px + 0.12, 0.91 + 0.08 + Rp() * 0.1, pz + 0.08, c); }
      solid(x0, z0, x1, z1, 0, 0.95, 'metal');
    }
    for (const ex of [21.8, 23.6, 25.4]) { const ez = 4.6, ey = 1.12;
      // orange stand: a post on three splayed legs, the mount plate
      box('gloss', ex - 0.05, 0.1, ez - 0.05, ex + 0.05, ey - 0.25, ez + 0.05, C.stand);
      for (let k = 0; k < 3; k++) { const a = (k / 3) * 2 * PI + 0.5; K.beam(B('gloss', true), [ex, 0.6, ez], [ex + 0.55 * Math.cos(a), 0.02, ez + 0.55 * Math.sin(a)], 0.05, C.stand); }
      box('gloss', ex - 0.18, ey - 0.27, ez - 0.18, ex + 0.18, ey - 0.22, ez + 0.18, C.stand);
      // flat-four: crankcase, four finned cylinders (two a side, along z), the prop flange to the east, accessory case
      box('metal', ex - 0.38, ey - 0.22, ez - 0.17, ex + 0.38, ey + 0.16, ez + 0.17, C.crank);
      for (const s2 of [-1, 1]) for (const dx of [-0.2, 0.16]) { pipeZ('metal', ex + dx, ey, ez + s2 * 0.17, ez + s2 * 0.5, 0.075, 8, C.fins); box('metal', ex + dx - 0.06, ey - 0.05, ez + s2 * 0.5 - 0.06, ex + dx + 0.06, ey + 0.12, ez + s2 * 0.5 + 0.06, C.crank); }
      ringX('metal', ex + 0.42, ey, ez, 0.0, 0.12, 10, C.chrome); revX('metal', ey, ez, [[ex + 0.38, 0.1], [ex + 0.42, 0.1]], 10, C.chrome);
      box('metal', ex - 0.52, ey - 0.15, ez - 0.14, ex - 0.38, ey + 0.12, ez + 0.14, C.dGrey);
      solid(ex - 0.6, ez - 0.6, ex + 0.6, ez + 0.6, 0, ey + 0.2, 'metal');
    }
  }
  // yellow flammables cabinet on the east partition north of the extinguisher
  { const z0 = 12.0, z1 = 13.1, h = 1.65;
    wb('gloss', 'z', XE, XE - 0.46, z0, z1, 0.05, h, C.booth); wb('gloss', 'z', XE - 0.46, XE - 0.47, z0 + 0.03, (z0 + z1) / 2 - 0.005, 0.1, h - 0.05, C.booth);
    wb('gloss', 'z', XE - 0.46, XE - 0.47, (z0 + z1) / 2 + 0.005, z1 - 0.03, 0.1, h - 0.05, C.booth); wb('paint', 'z', XE - 0.47, XE - 0.475, z0 + 0.2, z1 - 0.2, 1.1, 1.3, C.red);
    solid(XE - 0.5, z0, XE, z1, 0, h, 'metal');
  }
  yield;

  // ================================================================ lights (3), interior boxes, nav
  // perf (V-INT-023: 8 lights for SimCenter and H6 together; there were 7 here): the four high-bay lights as two on the
  // bay's mid line (brighter, longer reach), the door and control-desk lamps as floor pools
  K.light(12.5, SC - 0.6, 11.75, { color: 0xf4f7ff, intensity: 50, distance: 24 });
  K.light(24.0, SC - 0.6, 11.75, { color: 0xf4f7ff, intensity: 50, distance: 24 });
  K.light(3.1, CH - 0.5, 3.6, { color: 0xf2f6ff, intensity: 14, distance: 8 }); // the test cell
  K.lightPool(19.8, 21.4, 2.2, { intensity: 0.14 }); // over the personnel door
  K.lightPool(7.8, 4.8, 2.0, { intensity: 0.12, color: 0xf4f7ff }); // the control desk
  K.lightPool(TFX - 1.5, TFZ, 3.2, { intensity: 0.12, sx: 1.4 });
  K.lightPool(11.0, 19.4, 4.0, { intensity: 0.1, sx: 1.6 });
  K.lightPool(3.1, 3.6, 3.0, { intensity: 0.1 });
  const tile = (x0, z0, x1, z1, nx, nz, y0, y1, fog) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.interior({ x0: x0 + (x1 - x0) * i / nx, z0: z0 + (z1 - z0) * j / nz, x1: x0 + (x1 - x0) * (i + 1) / nx, z1: z0 + (z1 - z0) * (j + 1) / nz }, y0, y1, { fog }); };
  tile(0, 0, L, D, 6, 4, -0.3, SC + RISE + 0.2, 0.35);
  nav(19.8, D + 1.0, 19.8, D - 2.0, 1.1); nav(19.8, 21.0, 19.8, 13.3, 1.2); nav(8.4, 13.3, 28.6, 13.3, 1.6); nav(8.4, 13.3, 8.4, 2.75, 1.2);
  nav(8.4, 2.75, 5.0, 2.75, 1.0); nav(5.0, 2.75, 1.2, 1.6, 0.9); nav(28.6, 4.8, 28.6, 13.3, 1.0); nav(19.0, 13.3, 19.0, 1.4, 1.0); nav(9.0, 6.0, 19.0, 6.0, 1.2);
}

// ---------------------------------------------------------------- module hook (airport-hangars.js)
/**
 * Hangar 6's propulsion lab: colliders, light descriptors, interiorBoxes and navOpen now (dry kit), meshes in
 * interior.build() (meshOnly kit, sliced). `shell` replaces the module's footprint prism with walls (the personnel door
 * gap and lintel) and roof bands (world y). Arguments (world): h (terrain height), q (the H6 quad, edge 0 the apron door
 * face from q[0] to q[1], q[3] the north-west corner), b0 (the module's slab datum), eave (above b0).
 */
export function h6Interior({ h, q, b0, eave, tex }) {
  const O = q[3], yaw = Math.atan2(q[0][0] - q[3][0], q[0][1] - q[3][1]), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const toW = (x, z) => [O[0] + x * cy + z * sy, O[1] - x * sy + z * cy];
  let top = -Infinity;
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 8; j++) { const [wx, wz] = toW(0.2 + (L - 0.4) * i / 12, 0.2 + (D - 0.4) * j / 8), v = h(wx, wz); if (Number.isFinite(v)) top = Math.max(top, v); }
  const F = Math.max(b0 + 0.02, Number.isFinite(top) ? top + 0.03 : b0 + 0.02);
  const eW = b0 + eave, G = { SC: eW - F - 0.12, dB: b0 - F };
  const name = 'h6-propulsion-interior', M = mats(tex);
  const D0 = createInterior({ dry: true, baseY: F, origin: O, yaw, name });
  runPlan(plan(D0, false, G));
  const { solids, boxes, interiorBoxes, lights, navOpen } = D0.finish();

  // shell (world y): walls from below the terrain to the eaves (the personnel door gap and its lintel), roof in ten bands
  const wbY = F - 2.2, pf = { proxyFrom: wbY };
  const sh = (x0, z0, x1, z1, y0, y1, surface = 'metal', o = {}) => ({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => toW(x, z)), baseY: y0, topY: y1, surface, ...o });
  const roofAt = (z) => eW + 0.07 + RISE * Math.max(0, 1 - Math.abs(z - RZ) / RZ);
  const zs = Array.from({ length: 11 }, (_, k) => -0.12 + ((D + 0.24) * k) / 10);
  const shell = [
    sh(-0.12, -0.12, L + 0.12, Z0, wbY, eW), sh(-0.12, -0.12, X0, D + 0.12, wbY, eW), sh(X1, -0.12, L + 0.12, D + 0.12, wbY, eW),
    sh(-0.12, DI - 0.02, PX0, D + 0.12, wbY, eW), sh(PX1, DI - 0.02, L + 0.12, D + 0.12, wbY, eW),
    sh(PX0, Z1, PX1, D + 0.12, F + PH, eW, 'metal', { noNav: true, ...pf }),
    ...zs.slice(0, -1).map((z0, k) => { const z1 = zs[k + 1], hi = Math.abs(z0 - RZ) < Math.abs(z1 - RZ) ? z0 : z1; return sh(-0.12, z0, L + 0.12, z1, eW, roofAt(z0 < RZ && z1 > RZ ? RZ : hi) + 0.05, 'metal', pf); }),
  ];
  const hz = (x, z, hx, hzz, y, hy, fog) => { const c = toW(x, z); return { c: [c[0], y, c[1]], h: [hx, hy, hzz], yaw, fog }; };
  const hazeBoxes = [hz(L / 2, D / 2, L / 2 - 0.15, D / 2 - 0.15, F + (G.SC + RISE) / 2, (G.SC + RISE) / 2 + 0.1, 0.35)];

  const out = { F, solids, boxes, interiorBoxes, hazeBoxes, lights, navOpen, shell, group: null, tris: 0, draws: 0, door: { u0: L - PX1, u1: L - PX0, h: PH } };
  let building = null;
  const mark = (m) => {
    if (!m.isMesh) return;
    m.castShadow = false; m.receiveShadow = false; // no sun shadows through the collider-only roof (simcenter / niswonger polish)
    const mm = m.material;
    if (mm && mm !== GLASS && !/light|screen|pool/.test(mm.name || '')) mm.userData.interior = true;
  };
  out.interior = {
    anchor: toW(L / 2, D / 2), radius: 120, show: 8, see: 70,
    entrances: [[...toW((PX0 + PX1) / 2, D + 0.6), F + 1.5]],
    // warm: the materials (the textures are SimCenter's, warmed by its list ahead of this one)
    warm: [() => Object.values(M)],
    // perf: ~3 ms slices, the merged buffers become meshes in the slices too (niswonger-interior.js premesh)
    build: () => (building ??= (async () => {
      const K = createInterior({ baseY: F, origin: O, yaw, materials: M, meshOnly: true, name });
      const bufs = trackBufs(K);
      await runPlan((function* () { yield* plan(K, true, G); yield* premesh(bufs); })(), 3);
      const { tris } = K.finish();
      K.group.traverse(mark);
      out.group = K.group; out.tris = tris; out.draws = K.group.children.length; K.group.userData.tris = tris;
      return { group: K.group };
    })()),
  };
  out.isShown = () => { let g = out.group; if (!g?.parent) return false; for (; g; g = g.parent) if (!g.visible) return false; return true; };
  out.noGrass = [[[0, 0], [L, 0], [L, D], [0, D]].map(([x, z]) => toW(x, z))];
  return out;
}

/**
 * One module, several lazy interiors (hifi/hotspots.js takes one `interior` per module): one interior whose anchor sits
 * between theirs, whose radius reaches past each of theirs, whose warm lists and entrances are concatenated, and whose
 * build builds each in turn (sliced) into one group. Each part keeps its own group (part.group) for its own stats.
 */
const frame = () => new Promise((ok) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => ok()) : setTimeout(ok, 16)));
export function mergeInteriors(parts) {
  const I = parts.map((p) => p.interior), n = I.length;
  const anchor = [I.reduce((s, i) => s + i.anchor[0], 0) / n, I.reduce((s, i) => s + i.anchor[1], 0) / n];
  const radius = Math.max(...I.map((i) => Math.hypot(i.anchor[0] - anchor[0], i.anchor[1] - anchor[1]) + (i.radius ?? 120)));
  let building = null;
  const group = new Group(); group.name = 'merged-interiors';
  return {
    anchor, radius, show: Math.max(...I.map((i) => i.show ?? 40)), see: Math.max(...I.map((i) => i.see ?? 90)),
    entrances: I.flatMap((i) => i.entrances || []),
    warm: I.flatMap((i) => (Array.isArray(i.warm) ? i.warm : i.warm ? [i.warm] : [])),
    group: undefined,
    build: () => (building ??= (async () => {
      let tris = 0;
      for (const [k, i] of I.entries()) {
        if (k) await frame(); // perf: the next part's first slice in a fresh frame, not after the last one's finish
        const r = await i.build(); const g = r?.isObject3D ? r : r?.group; if (g) { group.add(g); tris += g.userData.tris || 0; }
      }
      group.userData.tris = tris;
      return { group };
    })()),
  };
}
