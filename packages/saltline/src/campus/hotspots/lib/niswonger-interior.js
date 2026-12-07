// Niswonger Aviation Technology Building interior, Purdue University Airport (alt/context, interiors phase).
//   LOBBY: the glazed west vestibule (its door pair stands open, swung in), cream walls, tile floor, walk-off mat, a
//   directory and a bench, the module's canopy soffit overhead. ATRIUM (the 2009 glass link): cream tile with dark
//   bands, a sloped white deck on doubled dark steel beams, a spiral duct, pendant fixtures, sixteen hanging national
//   flags (and Indiana's), a round grey sofa ring, cherry-wood boxes (a niche seat), the donor display with its navy
//   "In Honor" screen, office doors, and along the south side the ORIGINAL HANGAR WALL: red brick with five tall
//   windows behind steel bars, "PURDUE UNIVERSITY AIRPORT" laid in cream brick, tan base and sills, soldier courses,
//   a silver ledge, slim columns with a standpipe, black benches, and the open doorway into the hangar. HANGAR BAY
//   (the old 1930s hangar, now the maintenance lab): white-painted brick, tall steel windows, a white deck on light
//   trusses, LED strips, a red sprinkler run, epoxy floor with yellow lines, workbenches with a pegboard, yellow
//   cabinets, carts, an engine stand, a rolling stair, and two training aircraft (Piper Seminole in Purdue livery and
//   a Cirrus SR20). Context (W3): the south and west strips are GLASS BLOCK inside as outside (owner decision; the
//   atrium-side north wall keeps its steel sash), glowing by time of day; the south end of the bay is the
//   plan-based partition (NISW space plan, floor 1: hangar 115 against the room strip 120/121/122/1S01/124) at
//   HZ1 with its six door leaves and an exit sign, the strip behind it solid (HZ1..HZX); trusses, aircraft and
//   clutter moved north to suit. Polish: a glossy white epoxy floor with a 2 m line grid mirroring the room, a lit deck, warmer fill, and clutter: red roll cabs, a yellow
//   tug, a second engine stand with a flat-four, an A-frame ladder, blue drums, blue benches, wheel chocks, a hose reel.
//   References: reference/alt/airport-niswonger/ (atrium.jpg, atrium-display.jpg, atrium-event.jpg,
//   original-hangar-wall-1/2/3.jpg) and reference/alt/airport-hangars/ (hangar-interior-twin.jpg,
//   hangar-interior-maintenance.jpg), sources in sources.txt (needs-clearance, docs/assets.md). Everything here is
//   canvas except the aircraft: public/hifi/airport-aircraft/seminole-purdue.glb and cirrus-sr20.glb (FlightGear
//   fgdata models, GPL-2.0; the Purdue P livery needs-clearance; reference/alt/airport-models.md).
//
// Lazy (hifi/hotspots.js "Lazy interiors") and SLICED: plan() is a generator with a yield between sections. It runs
// whole on a dry kit at load (colliders, lights, interiorBoxes, navOpen) and in ~3 ms slices on a meshOnly kit on the
// first approach; interior.warm paints the canvases and makes the materials (and starts the aircraft fetch) ahead of
// it, and build() returns one memoised promise. Deterministic (seeded rng). Frame: world x/z; y above the kit floor
// baseY = tb + FY (airport-niswonger.js is terrainAware; tb is its slab datum, Y(v) = tb + v there, E(v) = v - FY here).
import {
  Box3, BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, DoubleSide, FrontSide, LinearFilter, LinearMipmapLinearFilter, Matrix3, Matrix4, Mesh, MeshStandardMaterial,
  RepeatWrapping, SRGBColorSpace, Sphere, Vector3,
} from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { currentTod } from '../../env/sky.js';
import { canvasTex } from './g7-extras-kit.js';
import { clearArchGlassMaterial } from './glass.js';
import { BASE, rng } from './common.js';

const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
// polish: the glossy epoxy mirrors the interior probe; keep its brightness, drop its colour (krach.js greyEnv), and keep
// the env weight (render.js overwrites envMapIntensity unless keepEnvIntensity); one keyed program
const greyEnv = (m, key) => {
  m.userData.keepEnvIntensity = true;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef USE_ENVMAP
      radiance = vec3(dot(radiance, vec3(0.2126, 0.7152, 0.0722)));
      iblIrradiance = vec3(dot(iblIrradiance, vec3(0.2126, 0.7152, 0.0722)));
      #endif`);
  };
  m.customProgramCacheKey = () => key + 'NisEnvGrey';
  return m;
};
function lazyMats(defs) {
  const o = {}, c = {};
  for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k].call(o)) });
  return o;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map((v) => v ** 2.2);

// ---------------------------------------------------------------- geometry (world x/z, y above the kit floor)
const FY = 0.08, E = (v) => v - FY;
// lobby: glass plane (module sash, d = -0.05), east and south walls, the door pair's clear opening
const LGX = -1330.95, LX1 = -1326.02, LZ0 = 1189.04, LZ1 = 1200, DZ0 = 1193.79, DZ1 = 1195.21;
// atrium: west / east inner faces, north wall, south-west glazing line; the brick wall (atrium face BA, bars and glass
// BG, hangar face BH), its top; the sloped deck yc(z)
const AWX = -1329.38, AEX = -1287.05, ANZ = 1200.02, ASZ = 1211.88, BA = 1211.98, BG = 1212.27, BH = 1212.55, BT = E(8.4);
const yc = (z) => E(9.84) + 0.22 * (z - 1200);
// hangar bay inner faces and deck. w3: HZ1 is the room-strip partition (Purdue space plan NISW-1013 1st floor: hangar
// 115 stops at a block wall, rooms 120, 121, 122, the 1S01 stair hall and 124 between it and the south wall HZX)
const HX0 = -1316.15, HX1 = -1287.35, HZ0 = BH, HZ1 = 1238.3, HZX = 1245.45, HD = E(7.9);
// partition door leaves (x), plan x mapped onto HX1..HX0: 124 (pair), 1S01, 122, 121, 120
const PDOORS = [[-1308.1, -1307.15], [-1307.15, -1306.2], [-1303.8, -1302.9], [-1298.5, -1297.6], [-1295.5, -1294.6], [-1292.9, -1291.95]];
const WINX = [-1314.3, -1308.9, -1303.5, -1298.1, -1292.7], WHW = 1.3, WY0 = 2.5, WY1 = 6.3; // brick-wall windows
const DX0 = -1290.6, DX1 = -1288.6, DH = 2.6; // the open doorway atrium -> hangar
const COLX = [-1311.6, -1306.2, -1300.8, -1295.4]; // atrium columns (and beam lines)
const SX = -1321.5, SZ = 1206.6; // sofa ring centre
// aircraft: [file, x, z] (nose to -z); colliders in plan(). w3: moved north (dz SEM_DZ, CIR_DZ) to fit the 25.75 m bay
const SEM_DZ = -2.94, CIR_DZ = -7.04;
const PLANES = [['seminole-purdue.glb', -1304, 1222 + SEM_DZ], ['cirrus-sr20.glb', -1297, 1236.5 + CIR_DZ]];

export const NISWONGER_INT = { FY, LGX, LX1, LZ0, LZ1, DZ0, DZ1, AWX, AEX, ANZ, ASZ, BA, BG, BH, HX0, HX1, HZ0, HZ1, HZX, DX0, DX1, DH };

// ---------------------------------------------------------------- canvas textures (warm / mesh pass only)
// A / FLAGR / GBLOCK are source pixels (the 2048 x 1024 sign canvas, the 256 x 832 glass-block canvas); perf: both are copied,
// scaled, into one 1024 x 1024 atlas (PACK, below) and UV() maps a source rect through it
const AW = 2048, AH = 1024;
const A = {
  lettersL: [0, 0, 1024, 128], lettersR: [1024, 0, 2048, 128], donor: [0, 128, 768, 608], honor: [768, 128, 1024, 608], hdr: [1024, 128, 2048, 224],
  dir: [1024, 224, 1280, 608], office: [1280, 224, 1536, 320], exit: [1536, 224, 1664, 288], nosmoke: [1664, 224, 1920, 352],
  fireS: [1920, 224, 2048, 352], safety: [1280, 352, 1536, 560], fod: [1536, 352, 2048, 557], peg: [1024, 640, 1792, 896],
};
const FLAGR = (i) => { const x = (i % 8) * 128, y = 640 + Math.floor(i / 8) * 192; return [x, y, x + 128, y + 192]; };
const FLAGS = ['us', 'ca', 'ie', 'cn', 'gb', 'de', 'jp', 'in', 'mx', 'fr', 'it', 'kr', 'br', 'nl', 'se', 'indiana'];
const FONT = (w, s, f = '"Avenir Next Condensed", "Helvetica Neue", Arial, sans-serif') => `${w} ${s}px ${f}`;
const SERIF = 'Georgia, "Times New Roman", serif';
function txt(g, s, x, y, font, fill, align = 'center') { g.font = font; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = fill; g.fillText(s, x, y); }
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

/** running-bond brick, 512 px = 1.2 m: 18 courses of 0.0667 m, 6 bricks of 0.2 m, odd canvas rows offset half a brick
 *  (the course at kit y 0 is canvas row 17); colours per (column, row) so the bricks over the wrap seam match */
function brickPaint(white) {
  return (g, w, h) => {
    const R = rng(white ? 23 : 17), rows = 18, cols = 6, bh = h / rows, bw = w / cols, m = 2.4;
    g.fillStyle = white ? '#cfcdc6' : '#b9b2a6'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < rows; j++) {
      const cs = [];
      for (let i = 0; i < cols; i++) {
        if (white) { const v = 226 + R() * 22 - 11; cs.push(`rgb(${v | 0},${(v - 2) | 0},${(v - 7) | 0})`); }
        else { const t = R(), r = 150 + t * 50 + R() * 8, gg = 70 + t * 18 + R() * 8, b = 52 + t * 12 + R() * 6; cs.push(`rgb(${r | 0},${gg | 0},${b | 0})`); }
      }
      const off = j % 2 ? bw / 2 : 0;
      for (let i = -1; i < cols; i++) { g.fillStyle = cs[(i + cols) % cols]; g.fillRect(i * bw + off + m / 2, j * bh + m / 2, bw - m, bh - m); }
    }
    speckle(g, w, h, R, 5000, '40,30,25', '255,245,235', white ? 0.1 : 0.16, 1.4);
  };
}
function tilePaint(g, w, h) { // 512 px = 1.2 m: 2 x 2 cream tiles of 0.6 m, fine speckle, grout
  const R = rng(11);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const v = 211 + R() * 8; g.fillStyle = `rgb(${(v + 4) | 0},${(v - 2) | 0},${(v - 15) | 0})`; g.fillRect(i * 256, j * 256, 256, 256); }
  speckle(g, w, h, R, 9000, '96,86,74', '255,250,238', 0.3, 1.4);
  g.fillStyle = '#a49d90';
  g.fillRect(0, 0, w, 1.5); g.fillRect(0, h - 1.5, w, 1.5); g.fillRect(0, 254.5, w, 3);
  g.fillRect(0, 0, 1.5, h); g.fillRect(w - 1.5, 0, 1.5, h); g.fillRect(254.5, 0, 3, h);
}
function epoxyPaint(g, w, h) { // 512 px = 4 m: white epoxy (polish: was mid grey), a faint mottle, fine speckle, a
  // painted 2 m line grid and a saw cut on the 4 m grid
  const R = rng(13);
  g.fillStyle = '#dcdedd'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 30; k++) {
    const x = 60 + R() * (w - 120), y = 60 + R() * (h - 120), r = 30 + R() * 55, c = R() < 0.5 ? '186,189,188' : '238,239,238';
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c},0.07)`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  speckle(g, w, h, R, 7000, '120,122,122', '250,250,250', 0.14, 1.0);
  g.fillStyle = 'rgba(160,163,163,0.45)'; g.fillRect(255, 0, 2, h); g.fillRect(0, 255, w, 2);
  g.fillStyle = 'rgba(110,112,112,0.5)'; g.fillRect(0, 0, w, 1.5); g.fillRect(0, 0, 1.5, h);
}
/** w3: the hangar's glass-block strips (photo: niswonger-older-wing-entrance.jpg; the polish pass had steel sash):
 *  256 x 832 px over one 1.6 x 5.2 m opening, 8 x 26 blocks of 0.2 m, white mortar, each block a pale sky-lit
 *  square with a darker rim and the wavy pressed ribs, brighter towards the top */
function gblockPaint(g, w, h) {
  const R = rng(37), cols = 8, rows = 26, bw = w / cols, bh = h / rows;
  g.fillStyle = '#d9dad6'; g.fillRect(0, 0, w, h);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const t = j / (rows - 1), v = (R() - 0.5) * 16, x = i * bw + 2, y = j * bh + 2, s = bw - 4, c = (a, b) => Math.round(a + (b - a) * t + v);
    const gr = g.createRadialGradient(x + s / 2, y + s / 2, 2, x + s / 2, y + s / 2, s * 0.75);
    gr.addColorStop(0, `rgb(${c(238, 214)},${c(244, 226)},${c(248, 236)})`); gr.addColorStop(0.7, `rgb(${c(206, 176)},${c(218, 194)},${c(228, 210)})`); gr.addColorStop(1, `rgb(${c(168, 140)},${c(178, 154)},${c(188, 170)})`);
    g.fillStyle = gr; g.fillRect(x, y, s, s);
    g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 1; g.beginPath();
    for (let k = 0; k < 3; k++) { const yy = y + 6 + k * 8 + R() * 2; g.moveTo(x + 3, yy); g.bezierCurveTo(x + 10, yy - 3, x + 18, yy + 3, x + s - 3, yy); }
    g.stroke();
  }
}
function woodPaint(g, w, h) { // 512 px = 1 m: vertical cherry grain
  const R = rng(5);
  g.fillStyle = '#86452a'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x++) {
    const v = Math.sin(x * 0.11) * 0.45 + Math.sin(x * 0.027 + 1.3) * 0.4 + Math.sin(x * 0.53) * 0.15;
    g.fillStyle = v > 0 ? `rgba(58,24,12,${0.08 + 0.14 * v})` : `rgba(178,98,62,${0.06 - 0.12 * v})`; g.fillRect(x, 0, 1, h);
  }
  g.lineWidth = 1;
  for (let k = 0; k < 160; k++) {
    const x = R() * w, a = 2 + R() * 6, f = 0.004 + R() * 0.01, p = R() * 6;
    g.strokeStyle = `rgba(50,20,10,${0.1 + R() * 0.15})`; g.beginPath();
    for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y * f + p) * a, y);
    g.stroke();
  }
}
function deckPaint(g, w, h) { // 128 px = 0.6 m: ribbed deck, rib every 0.15 m (varies along u)
  for (let x = 0; x < w; x++) { const p = (x % 32) / 32, v = p < 0.12 ? 236 : p < 0.26 ? 198 : p < 0.56 ? 246 : p < 0.66 ? 214 : 240; g.fillStyle = `rgb(${v},${v},${v - 3})`; g.fillRect(x, 0, 1, h); }
}
/** one flag in 192 x 128 local pixels (hoist left, top up) */
function flag(g, code) {
  const W = 192, H = 128;
  const hb = (cs) => cs.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (i * H) / cs.length, W, H / cs.length + 0.5); });
  const vb = (cs, ws = cs.map(() => 1)) => { const t = ws.reduce((a, b) => a + b); let x = 0; cs.forEach((c, i) => { const w = (ws[i] / t) * W; g.fillStyle = c; g.fillRect(x, 0, w + 0.5, H); x += w; }); };
  const star = (cx, cy, r, fill, rot = 0) => { g.fillStyle = fill; g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + rot + (k * Math.PI) / 5, rr = k % 2 ? r * 0.4 : r; g.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); } g.closePath(); g.fill(); };
  const fill = (c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
  const circ = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  switch (code) {
    case 'us':
      for (let k = 0; k < 13; k++) { g.fillStyle = k % 2 ? '#ffffff' : '#b22234'; g.fillRect(0, (k * H) / 13, W, H / 13 + 0.5); }
      g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, W * 0.4, (H * 7) / 13);
      for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) star(7 + c * 12.4 + (r % 2 ? 6.2 : 0), 5 + r * 7.4, 2.6, '#ffffff');
      break;
    case 'ca': {
      vb(['#d52b1e', '#ffffff', '#d52b1e'], [1, 2, 1]);
      g.fillStyle = '#d52b1e'; g.beginPath(); // maple leaf, simplified
      const L = [[0, -38], [7, -24], [14, -28], [11, -8], [26, -18], [22, -10], [32, -6], [20, 4], [24, 12], [4, 9], [4, 26], [-4, 26], [-4, 9], [-24, 12], [-20, 4], [-32, -6], [-22, -10], [-26, -18], [-11, -8], [-14, -28], [-7, -24]];
      L.forEach(([x, y], i) => (i ? g.lineTo(96 + x, 66 + y) : g.moveTo(96 + x, 66 + y))); g.closePath(); g.fill();
      break;
    }
    case 'ie': vb(['#169b62', '#ffffff', '#ff883e']); break;
    case 'cn': fill('#de2910'); star(32, 32, 19, '#ffde00'); for (const [x, y] of [[64, 13], [77, 26], [77, 45], [64, 58]]) star(x, y, 6.5, '#ffde00', 0.4); break;
    case 'gb': {
      fill('#012169');
      const ln = (w, c, pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); g.lineTo(pts[2], pts[3]); g.stroke(); };
      for (const p of [[0, 0, W, H], [W, 0, 0, H]]) ln(26, '#ffffff', p);
      for (const p of [[0, 0, W, H], [W, 0, 0, H]]) ln(9, '#c8102e', p);
      ln(42, '#ffffff', [W / 2, 0, W / 2, H]); ln(42, '#ffffff', [0, H / 2, W, H / 2]);
      ln(25, '#c8102e', [W / 2, 0, W / 2, H]); ln(25, '#c8102e', [0, H / 2, W, H / 2]);
      break;
    }
    case 'de': hb(['#000000', '#dd0000', '#ffce00']); break;
    case 'jp': fill('#ffffff'); circ(96, 64, 38, '#bc002d'); break;
    case 'in':
      hb(['#ff9933', '#ffffff', '#138808']);
      g.strokeStyle = '#000080'; g.lineWidth = 2.5; g.beginPath(); g.arc(96, 64, 17, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 24; k++) { const a = (k * Math.PI) / 12; g.moveTo(96, 64); g.lineTo(96 + 17 * Math.cos(a), 64 + 17 * Math.sin(a)); } g.stroke();
      break;
    case 'mx': vb(['#006847', '#ffffff', '#ce1126']); circ(96, 64, 17, '#8c5a2b'); circ(96, 64, 10, '#5d7a2e'); break;
    case 'fr': vb(['#0055a4', '#ffffff', '#ef4135']); break;
    case 'it': vb(['#009246', '#ffffff', '#ce2b37']); break;
    case 'kr': {
      fill('#ffffff');
      g.save(); g.translate(96, 64); g.rotate(Math.atan2(2, 3));
      g.fillStyle = '#cd2e3a'; g.beginPath(); g.arc(0, 0, 32, Math.PI, 0); g.fill();
      g.fillStyle = '#0047a0'; g.beginPath(); g.arc(0, 0, 32, 0, Math.PI); g.fill();
      circ(-16, 0, 16, '#cd2e3a'); circ(16, 0, 16, '#0047a0');
      g.restore();
      for (const [x, y, a] of [[40, 28, -0.98], [152, 100, -0.98], [152, 28, 0.98], [40, 100, 0.98]]) {
        g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#000000'; for (let k = -1; k <= 1; k++) g.fillRect(-14, k * 8 - 2.5, 28, 5); g.restore();
      }
      break;
    }
    case 'br':
      fill('#009c3b'); g.fillStyle = '#ffdf00'; g.beginPath(); g.moveTo(14, 64); g.lineTo(96, 12); g.lineTo(178, 64); g.lineTo(96, 116); g.closePath(); g.fill();
      circ(96, 64, 27, '#002776'); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.arc(110, 104, 46, -2.4, -1.25); g.stroke();
      break;
    case 'nl': hb(['#ae1c28', '#ffffff', '#21468b']); break;
    case 'se': fill('#006aa7'); g.fillStyle = '#fecc00'; g.fillRect(56, 0, 22, H); g.fillRect(0, 53, W, 22); break;
    case 'indiana':
      fill('#002f87');
      g.fillStyle = '#d4a017'; g.beginPath(); g.moveTo(90, 98); g.lineTo(102, 98); g.lineTo(99, 66); g.lineTo(93, 66); g.closePath(); g.fill(); // torch
      g.beginPath(); g.moveTo(96, 34); g.quadraticCurveTo(108, 52, 100, 64); g.lineTo(92, 64); g.quadraticCurveTo(84, 52, 96, 34); g.fill(); // flame
      for (let k = 0; k < 13; k++) { const a = Math.PI * (1.05 + (k / 12) * 0.9); star(96 + 52 * Math.cos(a), 74 + 50 * Math.sin(a), 4.2, '#d4a017'); }
      for (let k = 0; k < 5; k++) { const a = Math.PI * (1.25 + (k / 4) * 0.5); star(96 + 34 * Math.cos(a), 74 + 32 * Math.sin(a), 4.2, '#d4a017'); }
      star(96, 18, 6, '#d4a017');
      break;
  }
}

function* atlasPaint(g) { // perf: a generator, one section a step (warm), the same rng sequence
  g.clearRect(0, 0, AW, AH);
  const R = rng(91);
  const box = (r) => [r[0], r[1], r[2] - r[0], r[3] - r[1]];
  // --- the cream-brick letters laid in the hangar wall (transparent between the letters); per-brick tints and mortar
  //     joints on the letters only, on the wall's bond (bw = 0.2 m over 13.8 m, 13 courses of 0.0667 m; the course in
  //     canvas row j is offset half a brick when (23 - j) is even, matching the wall texture from kit y 0)
  {
    g.save(); g.beginPath(); g.rect(0, 0, 2048, 128); g.clip();
    const s = 'PURDUE UNIVERSITY AIRPORT', F = '"Helvetica Neue", Arial, sans-serif';
    g.font = FONT('800', 112, F); const w = g.measureText(s).width;
    const fs = Math.min(116, (112 * 1990) / w);
    txt(g, s, 1024, 66, FONT('800', fs, F), '#efe6cf');
    g.globalCompositeOperation = 'source-atop';
    const bw = (2048 / 13.8) * 0.2, ch = 128 / 13;
    for (let j = 0; j < 13; j++) {
      const off = (23 - j) % 2 === 0 ? bw / 2 : 0;
      for (let x = off - bw; x < 2048; x += bw) { const v = 226 + R() * 22 - 11; g.fillStyle = `rgb(${(v + 12) | 0},${(v + 2) | 0},${(v - 22) | 0})`; g.fillRect(x, j * ch, bw, ch); }
    }
    g.fillStyle = 'rgba(122,112,100,0.95)';
    for (let j = 0; j <= 13; j++) g.fillRect(0, j * ch - 1, 2048, 2);
    for (let j = 0; j < 13; j++) { const off = (23 - j) % 2 === 0 ? bw / 2 : 0; for (let x = off; x < 2048; x += bw) g.fillRect(x - 1, j * ch, 2, ch); }
    g.restore();
  }
  yield;
  // --- donor print: sepia, an aircraft silhouette, the title, columns of names
  {
    const [x, y, w, h] = box(A.donor);
    const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, '#dccaa4'); gr.addColorStop(1, '#b49a70');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    const vg = g.createRadialGradient(x + w / 2, y + h / 2, h * 0.3, x + w / 2, y + h / 2, w * 0.62); vg.addColorStop(0, 'rgba(60,40,20,0)'); vg.addColorStop(1, 'rgba(60,40,20,0.35)');
    g.fillStyle = vg; g.fillRect(x, y, w, h);
    g.save(); g.translate(x + w / 2, y + 100); g.fillStyle = 'rgba(64,44,26,0.7)';
    g.beginPath(); g.ellipse(0, 0, 150, 13, 0, 0, Math.PI * 2); g.fill(); // fuselage (side view, nose right)
    g.beginPath(); g.moveTo(-40, -2); g.lineTo(30, -2); g.lineTo(18, 9); g.lineTo(-52, 9); g.closePath(); g.fill(); // wing
    g.beginPath(); g.moveTo(-118, -6); g.lineTo(-150, -54); g.lineTo(-128, -54); g.lineTo(-96, -6); g.closePath(); g.fill(); // fin
    g.fillRect(146, -26, 5, 52); // prop
    g.restore();
    txt(g, 'NISWONGER AVIATION TECHNOLOGY', x + w / 2, y + 200, FONT('700', 34, SERIF), '#3b2a1a');
    txt(g, 'BUILDING DONORS', x + w / 2, y + 238, FONT('600', 24, SERIF), '#4a3622');
    g.fillStyle = 'rgba(70,50,30,0.6)'; g.fillRect(x + 120, y + 258, w - 240, 2);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 12; r++) { g.fillStyle = 'rgba(58,40,24,0.78)'; g.fillRect(x + 46 + c * 236, y + 280 + r * 15, 80 + R() * 110, 6); }
  }
  yield;
  // --- "In Honor" screen: navy, glowing edge, compass rose
  {
    const [x, y, w, h] = box(A.honor);
    g.fillStyle = '#16244a'; g.fillRect(x, y, w, h);
    g.save(); g.shadowColor = '#6fa8ff'; g.shadowBlur = 14; g.strokeStyle = '#6fa8ff'; g.lineWidth = 4; g.strokeRect(x + 8, y + 8, w - 16, h - 16); g.restore();
    const cx = x + w / 2, cy = y + 150;
    g.strokeStyle = '#d8bf86'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 62, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(cx, cy, 48, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#d8bf86';
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, r = k % 2 ? 46 : 76, b = a + Math.PI / 2;
      g.beginPath(); g.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); g.lineTo(cx + 8 * Math.cos(b), cy + 8 * Math.sin(b)); g.lineTo(cx - 8 * Math.cos(b), cy - 8 * Math.sin(b)); g.closePath(); g.fill();
    }
    txt(g, 'IN HONOR', cx, y + 270, FONT('700', 34, SERIF), '#e9dcb4');
    txt(g, 'of those who', cx, y + 310, FONT('italic 400', 20, SERIF), '#c9c3b0');
    txt(g, 'taught us to fly', cx, y + 336, FONT('italic 400', 20, SERIF), '#c9c3b0');
    for (let r = 0; r < 6; r++) { g.fillStyle = 'rgba(210,205,190,0.55)'; g.fillRect(cx - 70 + R() * 20, y + 372 + r * 14, 100 + R() * 30, 4); }
  }
  yield;
  // --- header: gold serif "PURDUE UNIVERSITY" (transparent)
  { const [x, y, w, h] = box(A.hdr); txt(g, 'PURDUE UNIVERSITY', x + w / 2, y + h / 2 + 3, FONT('600', 64, SERIF), '#c9a85a'); }
  yield;
  // --- directory
  {
    const [x, y, w, h] = box(A.dir);
    g.fillStyle = '#1d2125'; g.fillRect(x, y, w, h); g.fillStyle = '#c9a85a'; g.fillRect(x, y + 64, w, 3);
    txt(g, 'NISWONGER', x + w / 2, y + 24, FONT('700', 26), '#ffffff'); txt(g, 'AVIATION TECHNOLOGY', x + w / 2, y + 48, FONT('600', 18), '#d8d8d8');
    const L = [['Atrium', '100'], ['Hangar Lab', '150'], ['Offices', '110-128'], ['Simulators', '140'], ['Classrooms', '2nd Fl'], ['Advising', '118'], ['Restrooms', '>']];
    L.forEach(([a, b], i) => { txt(g, a, x + 16, y + 92 + i * 40, FONT('500', 20), '#f0f0f0', 'left'); txt(g, b, x + w - 16, y + 92 + i * 40, FONT('500', 20), '#c9a85a', 'right'); });
  }
  yield;
  // --- office plate
  { const [x, y, w, h] = box(A.office); g.fillStyle = '#5b5f63'; g.fillRect(x, y, w, h); txt(g, '112', x + w / 2, y + 30, FONT('700', 30), '#ffffff'); txt(g, 'AVIATION TECHNOLOGY', x + w / 2, y + 66, FONT('500', 18), '#e2e2e2'); }
  yield;
  // --- exit sign (lit)
  { const [x, y, w, h] = box(A.exit); g.fillStyle = '#f4f1ea'; g.fillRect(x, y, w, h); txt(g, 'EXIT', x + w / 2, y + h / 2 + 2, FONT('800', 44, '"Helvetica Neue", Arial, sans-serif'), '#c8102e'); }
  yield;
  // --- no smoking
  {
    const [x, y, w, h] = box(A.nosmoke);
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h);
    g.fillStyle = '#333333'; g.fillRect(x + 30, y + 58, 66, 12); g.fillStyle = '#d0d0d0'; g.fillRect(x + 82, y + 58, 14, 12);
    g.strokeStyle = '#c8102e'; g.lineWidth = 9; g.beginPath(); g.arc(x + 64, y + 64, 48, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(x + 30, y + 30); g.lineTo(x + 98, y + 98); g.stroke();
    txt(g, 'NO', x + 178, y + 46, FONT('800', 36), '#111111'); txt(g, 'SMOKING', x + 178, y + 86, FONT('800', 30), '#111111');
  }
  yield;
  // --- fire extinguisher
  {
    const [x, y, w, h] = box(A.fireS);
    g.fillStyle = '#c8102e'; g.fillRect(x, y, w, h);
    txt(g, 'FIRE', x + w / 2, y + 26, FONT('800', 26), '#ffffff'); txt(g, 'EXTINGUISHER', x + w / 2, y + 52, FONT('700', 15), '#ffffff');
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x + 44, y + 72); g.lineTo(x + 84, y + 72); g.lineTo(x + 84, y + 92); g.lineTo(x + 98, y + 92); g.lineTo(x + 64, y + 122); g.lineTo(x + 30, y + 92); g.lineTo(x + 44, y + 92); g.closePath(); g.fill();
  }
  yield;
  // --- safety sign
  {
    const [x, y, w, h] = box(A.safety);
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h); g.fillStyle = '#1b7d3a'; g.fillRect(x, y, w, 58);
    txt(g, 'SAFETY FIRST', x + w / 2, y + 30, FONT('800', 30), '#ffffff');
    ['EYE PROTECTION REQUIRED', 'KEEP AISLES CLEAR', 'CHOCK ALL AIRCRAFT', 'REPORT ALL INCIDENTS'].forEach((s, i) => txt(g, s, x + w / 2, y + 86 + i * 32, FONT('700', 17), '#111111'));
    g.strokeStyle = '#1b7d3a'; g.lineWidth = 4; g.strokeRect(x + 2, y + 2, w - 4, h - 4);
  }
  yield;
  // --- FOD sign
  {
    const [x, y, w, h] = box(A.fod);
    g.fillStyle = '#111111'; g.fillRect(x, y, w, h); g.fillStyle = '#f2c200'; g.fillRect(x + 10, y + 10, w - 20, h - 20);
    txt(g, 'FOD', x + 120, y + h / 2 + 4, FONT('900', 108, '"Helvetica Neue", Arial, sans-serif'), '#111111');
    txt(g, 'FOREIGN OBJECT', x + 360, y + 62, FONT('800', 34), '#111111'); txt(g, 'DEBRIS', x + 360, y + 102, FONT('800', 34), '#111111');
    txt(g, 'PICK IT UP!', x + 360, y + 150, FONT('900', 36), '#b00000');
  }
  yield;
  // --- pegboard with outlined tools
  {
    const [x, y, w, h] = box(A.peg);
    g.fillStyle = '#c9a97a'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(60,40,20,0.55)'; for (let j = 8; j < h; j += 16) for (let i = 8; i < w; i += 16) g.fillRect(x + i - 1.5, y + j - 1.5, 3, 3);
    // polish: a mixed shadow board (was 14 tools in a strict 4-kind cycle on a fixed pitch): 9 tool shapes at irregular
    // spacing and lean, handle colours varied, some outlines left empty (tool out), bare hooks, a socket rail on top
    const hook = (hx, hy) => { g.fillStyle = '#9aa0a6'; g.fillRect(x + hx - 2, y + hy - 2, 4, 9); g.fillStyle = '#5b6066'; g.fillRect(x + hx - 2, y + hy + 5, 6, 2); };
    const HANDLE = ['#b3262a', '#e8b417', '#1f4fa8', '#2f7d32', '#d9661c', '#111111'];
    const tool = (tx, ty, kind, s, rot, empty, hc) => {
      g.save(); g.translate(x + tx, y + ty); g.rotate(rot); g.scale(s, s);
      const shape = () => {
        g.beginPath();
        if (kind === 0) { g.rect(-4, -56, 8, 104); g.arc(0, -62, 12, 0, Math.PI * 2); g.arc(0, 52, 9, 0, Math.PI * 2); } // combination wrench
        else if (kind === 1) { g.rect(-4, -40, 8, 90); g.rect(-26, -56, 44, 16); g.rect(18, -54, 10, 6); } // claw hammer
        else if (kind === 2) { g.rect(-6, 4, 12, 44); g.rect(-2, -46, 4, 50); } // screwdriver
        else if (kind === 3) { g.moveTo(-6, -34); g.lineTo(-18, 50); g.lineTo(-10, 52); g.lineTo(0, -26); g.lineTo(10, 52); g.lineTo(18, 50); g.lineTo(6, -34); g.lineTo(3, -58); g.lineTo(-3, -58); g.closePath(); } // pliers
        else if (kind === 4) { g.rect(-5, -30, 10, 80); g.arc(0, -40, 17, 0, Math.PI * 2); } // ratchet
        else if (kind === 5) { g.rect(-5, -24, 10, 76); g.rect(-16, -50, 32, 26); } // adjustable wrench
        else if (kind === 6) { g.rect(-3, -54, 6, 62); g.rect(-6, 8, 12, 40); } // file
        else if (kind === 7) { g.rect(-14, -50, 9, 34); g.rect(5, -50, 9, 34); g.rect(-12, -18, 9, 66); g.rect(3, -18, 9, 66); } // tin snips
        else { g.rect(-19, -19, 38, 38); } // tape measure
      };
      g.lineWidth = 6; g.strokeStyle = '#111111'; shape(); g.stroke();
      if (empty) { g.fillStyle = 'rgba(20,20,20,0.18)'; shape(); g.fill(); } // outline only: the tool is out
      else {
        g.fillStyle = kind === 8 ? '#e8b417' : '#8d9399'; shape(); g.fill();
        g.fillStyle = hc; // handle grips over the steel
        if (kind === 2) g.fillRect(-6, 4, 12, 44); else if (kind === 3 || kind === 7) { g.fillRect(-14, 14, 8, 34); g.fillRect(6, 14, 8, 34); }
        else if (kind === 1 || kind === 4) g.fillRect(-4, 14, 8, 36); else if (kind === 6) g.fillRect(-6, 8, 12, 40);
      }
      g.restore();
    };
    let cx = 26 + R() * 20;
    while (cx < w - 30) {
      const kind = Math.floor(R() * 9), s = kind === 8 ? 0.8 : 0.7 + R() * 0.4;
      if (R() < 0.12) hook(cx, 70 + R() * 30); // a bare hook
      else tool(cx, 140 + (R() - 0.5) * 36, kind, s, (R() - 0.5) * 0.16, R() < 0.18, HANDLE[Math.floor(R() * HANDLE.length)]);
      cx += 30 + R() * 46 + (R() < 0.15 ? 40 : 0);
    }
    // socket rail: graded sockets, a couple missing
    g.fillStyle = '#5b6066'; g.fillRect(x + 60, y + 30, 300, 6);
    for (let i = 0, sx = 72; i < 12; i++) { const r = 6 + i * 0.7; if (R() > 0.15) { g.fillStyle = '#b8bec4'; g.beginPath(); g.arc(x + sx, y + 26 - r, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2a2d30'; g.lineWidth = 2; g.stroke(); } sx += 2 * r + 4; }
    for (let i = 0; i < 6; i++) hook(420 + i * (40 + R() * 30), 26 + R() * 10);
  }
  yield;
  // --- flags: portrait cells, hoist along the top, canton top-left (as they hang from the battens)
  for (let i = 0; i < FLAGS.length; i++) {
    const code = FLAGS[i];
    if (i % 4 === 0) yield;
    const [x, y] = FLAGR(i);
    g.save(); g.translate(x, y); g.transform(0, 1, 1, 0, 0, 0); g.beginPath(); g.rect(0, 0, 192, 128); g.clip(); flag(g, code); g.restore();
  }
}

// lobby night fill (no light left in the 6-light budget): a baked lightmap look, emissive at a low level.
// ceiling: 256 x 512 over the whole lobby rect (u = x LGX..LX1, v = z LZ0..LZ1), 0.6 m acoustic tile grid, a soft
// pool round each downlight. wall wash: one downlight bay (u 0..1 = one spacing, v 0..1 = floor..ceiling), a
// scallop under the light at the top fading down the wall.
const LOBL = [[-1329.7, 1189.7], [-1329.7, 1192.3], [-1329.7, 1194.9], [-1329.7, 1197.5], [-1327.4, 1189.7], [-1327.4, 1192.3], [-1327.4, 1194.9], [-1327.4, 1197.5]];
function lobCeilPaint(g, w, h) {
  const X = (x) => (w * (x - LGX)) / (LX1 - LGX), Z = (z) => h * (1 - (z - LZ0) / (LZ1 - LZ0)), m = w / (LX1 - LGX);
  g.fillStyle = '#bdb7ab'; g.fillRect(0, 0, w, h);
  for (const [x, z] of LOBL) {
    const r = 1.9 * m, gr = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r);
    gr.addColorStop(0, 'rgba(255,250,238,1)'); gr.addColorStop(0.35, 'rgba(246,240,226,0.75)'); gr.addColorStop(1, 'rgba(246,240,226,0)');
    g.fillStyle = gr; g.fillRect(X(x) - r, Z(z) - r, 2 * r, 2 * r);
  }
  g.strokeStyle = 'rgba(120,114,104,0.45)'; g.lineWidth = 1.2;
  for (let x = LGX + 0.25; x < LX1; x += 0.6) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), h); g.stroke(); }
  for (let z = LZ0 + 0.35; z < LZ1; z += 0.6) { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(w, Z(z)); g.stroke(); }
  speckle(g, w, h, rng(41), 2500, '90,86,80', '255,255,250', 0.18, 1.2);
}
function washPaint(g, w, h) {
  g.fillStyle = '#c9c2b2'; g.fillRect(0, 0, w, h);
  const gr = g.createRadialGradient(w / 2, h * 0.02, 0, w / 2, h * 0.02, h * 0.62);
  gr.addColorStop(0, 'rgba(255,248,232,1)'); gr.addColorStop(0.45, 'rgba(240,233,216,0.8)'); gr.addColorStop(1, 'rgba(231,224,207,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}

// perf (V-INT-023: at most 6 interior textures, none over 1024 px; there were 12, the atlas 2048 x 1024): brick, one
// 1024 x 1024 atlas, two 512 x 512 'mono' textures and the two aircraft maps.
// atlas: the signs are painted on the 2048 x 1024 canvas as before (same painter, same rng sequence) and the glass block on its
// own canvas, then each item is copied scaled into the atlas: [source rect, atlas x, y, scale], a 2 px gap between items
// (filled with one pixel of the item's own source neighbourhood, as on the old atlas where the items touched)
const PS = 1024, GBLOCK = Object.assign([0, 0, 256, 832], { src: 'gblock' });
const PACK = [
  [A.safety, 0, 0, 0.75], [A.lettersL, 194, 0, 0.75], [A.donor, 194, 98, 0.75], [A.exit, 772, 98, 0.75], [A.fireS, 772, 148, 0.75],
  [GBLOCK, 870, 98, 0.5], [A.dir, 0, 158, 0.75], [A.peg, 0, 460, 0.5], [A.fod, 386, 460, 0.75], [A.honor, 772, 516, 0.75],
  [A.hdr, 0, 616, 0.75], [A.lettersR, 0, 690, 0.75], [[0, 640, 1024, 1024], 0, 788, 0.5] /* flags */, [A.office, 514, 788, 0.75],
  [A.nosmoke, 514, 862, 0.75],
];
/** atlas uvs (BL, BR, TR, TL) of a source rect: through the PACK item that holds it */
const UV = (r) => {
  const [s, x, y, k] = PACK.find(([q]) => (q.src || '') === (r.src || '') && r[0] >= q[0] && r[1] >= q[1] && r[2] <= q[2] && r[3] <= q[3]);
  const u0 = (x + (r[0] - s[0]) * k) / PS, u1 = (x + (r[2] - s[0]) * k) / PS, v0 = 1 - (y + (r[1] - s[1]) * k) / PS, v1 = 1 - (y + (r[3] - s[1]) * k) / PS;
  return [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
};
const SRC = {}, cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** perf: rasterise a canvas's pending (deferred) drawing now, in this warm step, not in whichever later step first reads
 *  it (a 1 x 1 copy forces the flush) */
let FL = null;
export const flushCanvas = (c) => {
  FL ??= cnv(1, 1).getContext('2d');
  FL.drawImage(c, 0, 0, 1, 1);
};
let atlasGen = null;
/** one section of the sign canvas (warm: one a step; flushed, so each part is rasterised in its own step) */
const atlasStep = () => {
  if (SRC.atlas || TEXC.atlas) return;
  if (!atlasGen) { const c = cnv(AW, AH); atlasGen = { c, it: atlasPaint(c.getContext('2d')) }; }
  const done = atlasGen.it.next().done; flushCanvas(atlasGen.c);
  if (done) { SRC.atlas = atlasGen.c; atlasGen = null; }
};
const atlasSrc = () => { while (!SRC.atlas) atlasStep(); return SRC.atlas; };
const gblockSrc = () => { if (!SRC.gblock && !TEXC.atlas) { const c = cnv(256, 832); gblockPaint(c.getContext('2d'), 256, 832); flushCanvas(c); SRC.gblock = c; } return SRC.gblock; };
/**
 * perf: copy pack items ([source rect (its .src names the source, default ''), x, y, scale], each with a 1 px gutter of
 * its own source neighbourhood) into a w x h canvas, `n` items a warm step (each step flushed), so no one step pays the
 * whole scaled copy. srcs() gives { key: canvas } (or one canvas) and is called at the first step. canvas() finishes and
 * returns it; tex(opts) wraps it as canvasTex() would (no extra copy); redo() recomposes all (a source changed). dest()
 * (optional) gives the canvas to compose into (already painted elsewhere) instead of a new one.
 */
export function composer(w, h, items, srcs, n = 4, dest = null) {
  let c = null, g = null, S = null, i = 0;
  const step = () => {
    if (i >= items.length) return;
    if (!c) { c = dest ? dest() : cnv(w, h); g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; }
    if (!S) { const s = srcs(); S = s.getContext ? { '': s } : s; }
    for (const end = Math.min(items.length, i + n); i < end; i++) {
      const [s, x, y, k] = items[i], e = 1 / k, sw = s[2] - s[0], sh = s[3] - s[1];
      g.drawImage(S[s.src || ''], s[0] - e, s[1] - e, sw + 2 * e, sh + 2 * e, x - 1, y - 1, sw * k + 2, sh * k + 2);
    }
    flushCanvas(c);
    if (i >= items.length) S = null;
  };
  const canvas = () => { while (i < items.length) step(); return c; };
  const tex = ({ repeat = false, srgb = true, aniso = 8 } = {}) => {
    const t = new CanvasTexture(canvas());
    if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
    if (srgb) t.colorSpace = SRGBColorSpace;
    t.anisotropy = aniso; t.minFilter = LinearMipmapLinearFilter;
    return t;
  };
  const redo = () => { i = 0; if (c && !dest) g.clearRect(0, 0, w, h); return canvas(); };
  return { step, canvas, tex, redo, steps: Math.ceil(items.length / n) };
}
const ATLAS_C = composer(PS, PS, PACK, () => { const r = { '': atlasSrc(), gblock: gblockSrc() }; delete SRC.atlas; delete SRC.gblock; return r; }, 4);

// mono: the near-monochrome repeating surfaces, one per channel of an RGBA DataTexture (each painted at its old size,
// scaled to the texture): the channel holds the luminance, the material colour gets the image's mean colour over its
// mean luminance (so each keeps its average colour and its pattern; the hue no longer varies within one). Alpha is not
// sRGB-decoded, so it holds the brightest linearly. monoSet is shared with simcenter-interior.js.
const S2L = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const L2S = Uint8Array.from({ length: 4096 }, (_, i) => { const l = i / 4095; return Math.round(255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055)); });
/** defs: { key: { size: [w, h], ch: [[paint(g, w, h), w, h, steps = 1], ...up to 4] } } (a generator painter runs over
 *  `steps` warm steps, a part a step); returns { steps (warm: each channel's painting, then its channel, then the
 *  texture), tex(key), mat(material, key, channel, metres or [mu, mv] (or [mu, 0, v]: the channel's row at v, a pattern
 *  that varies along u only), emissive) } */
export function monoSet(defs, tag) {
  const D = {}, T = {}, TX = {};
  let cv = null, held = '', run = null;
  const ctx = () => cv.getContext('2d', { willReadFrequently: true });
  function paint(key, ch, all = false) {
    if (TX[key] || T[key]?.[ch] || held === key + ch) return;
    if (run?.id !== key + ch) {
      const [W, H] = defs[key].size, [p, w, h] = defs[key].ch[ch];
      if (!cv || cv.width !== W || cv.height !== H) cv = cnv(W, H);
      const g = ctx();
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(W / w, 0, 0, H / h, 0, 0);
      const r = p(g, w, h);
      run = { id: key + ch, it: r?.next ? r : null };
    }
    while (run.it) { if (run.it.next().done) run.it = null; else if (!all) break; }
    ctx().getImageData(0, 0, 1, 1); // perf: rasterise this step's drawing now (not all at once in the channel's read-back)
    if (!run.it) { ctx().setTransform(1, 0, 0, 1, 0, 0); held = key + ch; run = null; }
  }
  // the channel in two warm steps (half the rows each; part 0 reads the canvas back), or all of it (part undefined)
  let cs = null;
  function channel(key, ch, part) {
    if (TX[key] || T[key]?.[ch]) return;
    const [W, H] = defs[key].size;
    if (cs?.id !== key + ch) {
      paint(key, ch, true);
      D[key] ??= new Uint8Array(W * H * 4).fill(255);
      cs = { id: key + ch, px: ctx().getImageData(0, 0, W, H).data, y: 0, sr: 0, sg: 0, sb: 0, sl: 0 };
      held = '';
    }
    const d = D[key], px = cs.px, y1 = part === 0 ? H >> 1 : H;
    let { sr, sg, sb, sl } = cs, y = cs.y;
    for (; y < y1; y++) {
      let i = y * W * 4, o = (H - 1 - y) * W * 4 + ch; // canvas top row = v 1 (data rows run bottom up, no flipY)
      for (let x = 0; x < W; x++, i += 4, o += 4) {
        const r = S2L[px[i]], gg = S2L[px[i + 1]], b = S2L[px[i + 2]], l = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
        sr += r; sg += gg; sb += b; sl += l;
        d[o] = ch === 3 ? Math.round(l * 255) : L2S[Math.round(l * 4095)];
      }
    }
    Object.assign(cs, { sr, sg, sb, sl, y });
    if (y < H) return;
    cs = null;
    T[key] ??= [];
    T[key][ch] = [sr / sl, sg / sl, sb / sl];
  }
  function tex(key) {
    if (TX[key]) return TX[key];
    for (let ch = 0; ch < defs[key].ch.length; ch++) channel(key, ch);
    const [W, H] = defs[key].size, t = new DataTexture(D[key], W, H);
    t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8;
    t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    delete D[key];
    if (Object.keys(defs).every((k) => TX[k] || k === key)) cv = null;
    TX[key] = t;
    return t;
  }
  const steps = Object.keys(defs).flatMap((k) => [...defs[k].ch.flatMap((c, ch) => [...Array.from({ length: c[3] || 1 }, () => () => paint(k, ch)), () => channel(k, ch, 0), () => channel(k, ch, 1)]), () => tex(k)]);
  /** channel ch of a mono texture as the map (and the emissive map), repeat every m metres (or [mu, mv]): colour (and
   *  emissive) times the channel's tint; chains any onBeforeCompile already on the material (greyEnv) */
  function mat(m, key, ch, rm, emissive = false) {
    const src = tex(key), ver = src.source.version, t = src.clone(); t.source.version = ver; // (clone bumps the shared source)
    const [mu, mv, ov] = Array.isArray(rm) ? rm : [rm, rm];
    t.repeat.set(1 / mu, mv ? 1 / mv : 0); if (ov != null) t.offset.y = ov; // [mu, 0, v]: one row band (v), along u only
    m.map = t; if (emissive) m.emissiveMap = t;
    const tint = new Color().setRGB(...T[key][ch]);
    m.color.multiply(tint); if (emissive) m.emissive.multiply(tint);
    const c = 'rgba'[ch], prev = m.onBeforeCompile, pk = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '';
    m.onBeforeCompile = (s, r) => {
      prev.call(m, s, r);
      s.fragmentShader = s.fragmentShader
        .replace('#include <map_fragment>', `#ifdef USE_MAP\n  diffuseColor.rgb *= texture2D(map, vMapUv).${c};\n#endif`)
        .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP\n  totalEmissiveRadiance *= texture2D(emissiveMap, vEmissiveMapUv).${c};\n#endif`);
    };
    m.customProgramCacheKey = () => `${pk}${tag}Mono${c}`;
    return m;
  }
  return { steps, tex, mat };
}
const MONO = monoSet({
  mono1: { size: [512, 512], ch: [[tilePaint, 512, 512], [epoxyPaint, 512, 512], [brickPaint(true), 512, 512], [deckPaint, 512, 512]] }, // deck: 512 px = 2.4 m
  mono2: { size: [512, 512], ch: [[woodPaint, 512, 512], [washPaint, 128, 256], [lobCeilPaint, 256, 512]] },
}, 'Nis');
const monoMat = MONO.mat;
const rep = (t, m) => { t.repeat.set(1 / m, 1 / m); return t; };
const TEXF = {
  brick: () => rep(canvasTex(512, 512, brickPaint(false)), 1.2),
  atlas: () => ATLAS_C.tex(),
};
const TEXC = {}, tx = (k) => (TEXC[k] ??= TEXF[k]());
// warm: one canvas per step (each mono channel its own step), then the textures
const TEXW = [() => tx('brick'), ...Array.from({ length: 18 }, () => atlasStep), gblockSrc, ...Array.from({ length: ATLAS_C.steps }, () => ATLAS_C.step), () => tx('atlas'), ...MONO.steps];

// glass is eager: airport-niswonger.js puts it on hidden copies of its lobby / curtain-wall glazing at load
const GLASS = clearArchGlassMaterial({ name: 'niswonger_clear_glass' });
const GLASS_BLUE = clearArchGlassMaterial({ tint: 0x9fc8ea, edge: new Vector3(0.45, 0.66, 0.86), name: 'niswonger_blue_clear_glass' });
function mats() {
  return lazyMats({
    floor: () => monoMat(S({ name: 'niswonger_floor', roughness: 0.3 }), 'mono1', 0, 1.2),
    // polish: glossy white epoxy that mirrors the room (interior probe, colour dropped, full weight kept)
    epoxy: () => monoMat(greyEnv(S({ name: 'niswonger_epoxy', roughness: 0.32, envMapIntensity: 1.0 }), 'nisEpoxy'), 'mono1', 1, 4), // polish: 0.32, at 0.2 the lamps left hot specular blobs
    brick: () => S({ name: 'niswonger_brick', map: tx('brick'), roughness: 0.88 }),
    brickD: () => S({ name: 'niswonger_brick_soldier', map: tx('brick'), color: 0x8f7a74, roughness: 0.88 }),
    wbrick: () => monoMat(S({ name: 'niswonger_white_brick', roughness: 0.8, emissive: 0xfff0dc, emissiveIntensity: 0.05 }), 'mono1', 2, 1.2), // polish: faint warm self-light
    cream: () => S({ name: 'niswonger_cream', color: 0xe7e0cf, roughness: 0.9 }),
    lobceil: () => monoMat(S({ name: 'niswonger_lobby_ceiling', emissive: 0xffffff, emissiveIntensity: 0.38, roughness: 0.92 }), 'mono2', 2, 1, true),
    lobwall: () => monoMat(S({ name: 'niswonger_lobby_wash', emissive: 0xffffff, emissiveIntensity: 0.14, roughness: 0.9 }), 'mono2', 1, 1, true),
    // polish: the deck read dark grey (it only sees the lights from below at a grazing angle); a warm self-light on the ribs
    ceil: () => monoMat(S({ name: 'niswonger_deck', color: 0xf1f0ec, emissive: 0xfff4e6, emissiveIntensity: 0.3, roughness: 0.8 }), 'mono1', 3, 2.4, true),
    wood: () => monoMat(S({ name: 'niswonger_cherry', roughness: 0.45 }), 'mono2', 0, 1),
    fabric: () => S({ name: 'niswonger_fabric', color: 0x8d9094, roughness: 0.95 }),
    paint: () => S({ name: 'niswonger_paint', vertexColors: true, roughness: 0.62 }),
    metal: () => S({ name: 'niswonger_metal', vertexColors: true, roughness: 0.35, metalness: 0.7 }),
    light: () => S({ name: 'niswonger_light', color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 3 }),
    atlas: () => S({ name: 'niswonger_atlas', map: tx('atlas'), alphaTest: 0.5, roughness: 0.7 }),
    screen: function () { const a = this.atlas.map; return S({ name: 'niswonger_screen', map: a, emissiveMap: a, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.3 }); },
    // the glass-block strips' daylight by time of day (todPump), 'light' in the name keeps it off the interior probe;
    // front side only (faces into the bay): it sits outside the module's exterior glass block and would hide it from outside
    gblock: () => { const t = tx('atlas'); return S({ name: 'niswonger_glass_block_light', side: FrontSide, map: t, emissiveMap: t, emissive: 0xdfe9f2, emissiveIntensity: 0.9, roughness: 0.3, envMapIntensity: 0.3 }); },
    glass: () => GLASS,
    glassBlue: () => GLASS_BLUE,
  });
}

// ---------------------------------------------------------------- the plan (dry kit at load, meshOnly kit in slices)
function* plan(K, live) {
  const PI = Math.PI;
  const B = (k, c = false) => K.buf(k, c);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const tn = (Bk, a, b, c, n, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.tri(a, b, c, [0, 0], [1, 0], [1, 1], col); else Bk.tri(a, c, b, [0, 0], [1, 1], [1, 0], col); };
  const C = {
    base: lin(0x2a2a2a), door: lin(0x6a3a2a), grey: lin(0x8d9195), chrome: lin(0xc4c7cb), silver: lin(0xb8bcbf), steelD: lin(0x3a3e42), col: lin(0x55585b),
    tan: lin(0xcdb48a), band: lin(0x5d5248), white: lin(0xeeeeea), lgrey: lin(0xd6d8da), red: lin(0xb3262a), yellow: lin(0xe8b417),
    blue: lin(0x1f4fa8), navy: lin(0x16244a), black: lin(0x18191b), seam: lin(0xd0d2d4), mat: lin(0x34302c), lineY: lin(0xe6c21e),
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
  const cylY = (k, x, z, y0, y1, r, n, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI, am = (a0 + a1) / 2, p = (a, y) => [x + r * Math.cos(a), y, z + r * Math.sin(a)]; qn(Bk, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [Math.cos(am), 0, Math.sin(am)], null, col); } };
  const cylZ = (k, x, y, z0, z1, r, n, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI, am = (a0 + a1) / 2, p = (a, z) => [x + r * Math.cos(a), y + r * Math.sin(a), z]; qn(Bk, p(a0, z0), p(a1, z0), p(a1, z1), p(a0, z1), [Math.cos(am), Math.sin(am), 0], null, col); } };
  const cylX = (k, y, z, x0, x1, r, n, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI, am = (a0 + a1) / 2, p = (a, x) => [x, y + r * Math.cos(a), z + r * Math.sin(a)]; qn(Bk, p(a0, x0), p(a1, x0), p(a1, x1), p(a0, x1), [0, Math.cos(am), Math.sin(am)], null, col); } };
  /** horizontal disc (faces down, or up) */
  const disc = (k, x, z, y, r, n, col, up = false) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI; tn(Bk, [x, y, z], [x + r * Math.cos(a0), y, z + r * Math.sin(a0)], [x + r * Math.cos(a1), y, z + r * Math.sin(a1)], [0, up ? 1 : -1, 0], col); } };
  /** end cap of an x-axis tube, facing s (+-x) */
  const capX = (k, x, y, z, r, n, s, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI; tn(Bk, [x, y, z], [x, y + r * Math.cos(a0), z + r * Math.sin(a0)], [x, y + r * Math.cos(a1), z + r * Math.sin(a1)], [s, 0, 0], col); } };
  /** wall plane (as vq) from u0..u1, y0..y1, cut by holes [{u0,u1,y0,y1}] */
  const face = (k, ax, c, s, u0, u1, y0, y1, holes = [], col) => {
    const us = [...new Set([u0, u1, ...holes.flatMap((h) => [h.u0, h.u1])])].filter((v) => v >= u0 && v <= u1).sort((p, q) => p - q);
    for (let i = 0; i + 1 < us.length; i++) {
      const a = us[i], b = us[i + 1], m = (a + b) / 2, h = holes.find((o) => m > o.u0 && m < o.u1);
      for (const [ya, yb] of h ? [[y0, h.y0], [h.y1, y1]] : [[y0, y1]]) { const p = Math.max(ya, y0), q = Math.min(yb, y1); if (q - p > 0.005) vq(k, ax, c, s, a, b, p, q, 1, col); }
    }
  };
  /** reveal of hole h through a wall (ax as vq) between planes ca and cb: two jambs, the head, the sill when raised */
  const jambs = (k, ax, ca, cb, h) => {
    const lo = Math.min(ca, cb), hi = Math.max(ca, cb), o = ax === 'x' ? 'z' : 'x';
    vq(k, o, h.u0, 1, lo, hi, Math.max(h.y0, 0), h.y1); vq(k, o, h.u1, -1, lo, hi, Math.max(h.y0, 0), h.y1);
    if (ax === 'x') { hq(k, h.u0, lo, h.u1, hi, h.y1, true); if (h.y0 > 0.05) hq(k, h.u0, lo, h.u1, hi, h.y0, false); }
    else { hq(k, lo, h.u0, hi, h.u1, h.y1, true); if (h.y0 > 0.05) hq(k, lo, h.u0, hi, h.u1, h.y0, false); }
  };
  /** box spanning u0..u1 along a wall (ax as vq) between planes ca..cb */
  const wb = (k, ax, ca, cb, u0, u1, y0, y1, col) => { const lo = Math.min(ca, cb), hi = Math.max(ca, cb); if (ax === 'x') box(k, u0, y0, lo, u1, y1, hi, col); else box(k, lo, y0, u0, hi, y1, u1, col); };
  /** closed door drawn on a wall face (leaf, frame, lever) */
  const door = (ax, c, s, u0, u1, h = 2.2, col = C.door) => {
    const o = c + s * 0.015; vq('paint', ax, o, s, u0, u1, 0, h, 1, col);
    const fr = (a, b, ya, yb) => wb('paint', ax, c, c + s * 0.05, a, b, ya, yb, C.grey);
    fr(u0 - 0.06, u0, 0, h + 0.06); fr(u1, u1 + 0.06, 0, h + 0.06); fr(u0 - 0.06, u1 + 0.06, h, h + 0.06);
    const lu = u1 - 0.12; wb('metal', ax, o, o + s * 0.06, lu - 0.1, lu, 1.0, 1.04, C.chrome);
  };
  const exitSign = (ax, c, s, u, y) => { wb('paint', ax, c, c + s * 0.04, u - 0.32, u + 0.32, y - 0.02, y + 0.26, C.white); panel(ax, c + s * 0.042, s, u - 0.3, u + 0.3, y, y + 0.24, A.exit, 'screen'); };

  // ================================================================ floors, slabs
  hq('floor', LGX, LZ0, LX1, LZ1, 0, false);
  hq('floor', AWX, LZ1, AEX, BA, 0, false);
  hq('floor', DX0, BA, DX1, BH, 0, false);
  hq('epoxy', HX0, HZ0, HX1, HZ1, 0, false);
  hq('paint', -1330.9, 1193.5, -1328.9, 1195.5, 0.006, false, 1, C.mat); // walk-off mat inside the doors
  for (const z of [1203.0, 1209.6]) hq('paint', AWX, z - 0.15, AEX, z + 0.15, 0.004, false, 1, C.band);
  for (const x of COLX) hq('paint', x - 0.15, 1209.75, x + 0.15, BA, 0.004, false, 1, C.band);
  solid(-1331.1, 1189, -1326, 1200, -0.6, 0, 'stone');
  solid(-1329.6, 1200, -1287, 1212.2, -0.6, 0, 'stone');
  solid(-1316.5, 1212.2, -1287, 1245.8, -0.6, 0, 'concrete');
  yield;

  // ================================================================ lobby
  {
    const LH = E(4.78);
    // walls with a baked downlight wash (uv: one light bay per texture repeat, floor to ceiling), the tile ceiling
    // with baked pools under the canopy soffit: the lobby's night fill (it has no point light)
    const wash = (ax, c, s, u0, u1, uc, sp) => qn(B('lobwall'), P3(ax, u0, 0, c), P3(ax, u1, 0, c), P3(ax, u1, LH, c), P3(ax, u0, LH, c), N3(ax, s),
      [[(u0 - uc) / sp + 0.5, 0], [(u1 - uc) / sp + 0.5, 0], [(u1 - uc) / sp + 0.5, 1], [(u0 - uc) / sp + 0.5, 1]]);
    wash('z', LX1, -1, LZ0, LZ1, 1189.7, 2.6); wash('x', LZ0, 1, LGX, LX1, -1329.7, 2.3);
    qn(B('lobceil'), [LGX, E(4.7) - 0.01, LZ0], [LX1, E(4.7) - 0.01, LZ0], [LX1, E(4.7) - 0.01, LZ1], [LGX, E(4.7) - 0.01, LZ1], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    vq('paint', 'z', LX1 - 0.012, -1, LZ0, LZ1, 0, 0.12, 1, C.base); vq('paint', 'x', LZ0 + 0.012, 1, LGX, LX1, 0, 0.12, 1, C.base);
    vq('brick', 'x', LZ1, -1, LGX, -1329.25, 0, LH); // the pier's south face
    door('z', LX1, -1, 1190.2, 1191.2);
    box('paint', LX1 - 0.04, 1.06, 1196.15, LX1, 2.34, 1197.05, C.black); panel('z', LX1 - 0.042, -1, 1196.2, 1197.0, 1.1, 2.3, A.dir, 'screen');
    // bench against the east wall
    box('wood', -1326.62, 0.42, 1192, -1326.07, 0.47, 1193.8);
    for (const z of [1192.15, 1193.65]) box('metal', -1326.55, 0, z - 0.03, -1326.14, 0.42, z + 0.03, C.black);
    solid(-1326.62, 1192, -1326.07, 1193.8, 0, 0.47, 'wood');
    // header over the opening into the atrium, the atrium face above it, the pier's inner face
    box('cream', -1329.25, E(4.72), 1199.98, -1326.02, E(5.75), 1200.32);
    vq('cream', 'x', ANZ + 0.3, 1, -1329.25, -1326, E(5.75), yc(ANZ));
    vq('brick', 'z', -1329.2, 1, LZ1, 1203.2, 0, yc(1203.2));
    // the door pair, swung in against the reveal (the module draws them closed while the interior is hidden)
    for (const zc of [DZ1 - 0.03, DZ0 + 0.03]) {
      const s = zc > (DZ0 + DZ1) / 2 ? -1 : 1;
      vq('glass', 'x', zc, 1, -1330.88, -1330.24, 0.12, 2.24);
      box('metal', -1330.92, 0.02, zc - 0.025, -1330.86, 2.3, zc + 0.025, C.silver); box('metal', -1330.25, 0.02, zc - 0.025, -1330.19, 2.3, zc + 0.025, C.silver);
      box('metal', -1330.88, 2.24, zc - 0.025, -1330.24, 2.3, zc + 0.025, C.silver); box('metal', -1330.88, 0.02, zc - 0.025, -1330.24, 0.14, zc + 0.025, C.silver);
      for (const d of [s, -s]) box('metal', -1330.4, 0.9, Math.min(zc + d * 0.03, zc + d * 0.07), -1330.36, 1.6, Math.max(zc + d * 0.03, zc + d * 0.07), C.chrome);
    }
    solid(-1330.93, DZ1 - 0.06, -1330.19, DZ1, 0, 2.3, 'metal');
    solid(-1330.93, DZ0, -1330.19, DZ0 + 0.06, 0, 2.3, 'metal');
    // hanging exit sign inside the doors
    box('paint', -1330.63, 2.75, 1194.2, -1330.57, 2.98, 1194.8, C.white);
    panel('z', -1330.635, -1, 1194.22, 1194.78, 2.76, 2.97, A.exit, 'screen'); panel('z', -1330.565, 1, 1194.22, 1194.78, 2.76, 2.97, A.exit, 'screen');
    for (const z of [1194.3, 1194.7]) box('metal', -1330.61, 2.98, z - 0.006, -1330.59, E(4.7), z + 0.006, C.chrome);
    for (const x of [-1329.7, -1327.4]) for (const z of [1189.7, 1192.3, 1194.9, 1197.5]) { disc('light', x, z, E(4.7) - 0.02, 0.11, 10); K.lightPool(x, z, 1.4, { intensity: 0.26 }); }
  }
  yield;

  // ================================================================ atrium: west / south-west glazing walls, north and east walls
  {
    const sill = E(2.86), bandLo = E(5.1), bandHi = E(6.4);
    vq('brick', 'z', AWX, 1, 1203.2, ASZ, 0, sill);
    box('metal', AWX, sill, 1203.2, -1329.15, E(2.96), ASZ, C.silver);
    vq('metal', 'z', -1329.37, 1, 1203.2, ASZ, bandLo, bandHi, 1, C.silver);
    box('metal', -1329.37, bandHi - 0.02, 1203.2, -1329.15, bandHi + 0.02, ASZ, C.silver); box('metal', -1329.37, bandLo - 0.02, 1203.2, -1329.15, bandLo + 0.02, ASZ, C.silver);
    vq('brick', 'x', ASZ, -1, AWX, -1317.3, 0, sill);
    box('metal', AWX, sill, 1211.65, -1317.3, E(2.96), ASZ, C.silver);
    vq('metal', 'x', 1211.86, -1, AWX, -1317.3, bandLo, bandHi, 1, C.silver);
    box('metal', AWX, bandHi - 0.02, 1211.65, -1317.3, bandHi + 0.02, 1211.86, C.silver); box('metal', AWX, bandLo - 0.02, 1211.65, -1317.3, bandLo + 0.02, 1211.86, C.silver);
    box('brick', -1317.3, 0, 1211.4, -1316.5, yc(1212.8), 1212.8); // pier between the glazing and the brick wall
    // north (cream, full height to the deck) and east (cream to the upper glazing)
    vq('cream', 'x', ANZ, 1, -1326, AEX, 0, yc(ANZ)); vq('paint', 'x', ANZ + 0.012, 1, -1326, AEX, 0, 0.12, 1, C.base);
    vq('cream', 'z', AEX, -1, ANZ, BA, 0, E(9.15)); vq('paint', 'z', AEX - 0.012, -1, ANZ, BA, 0, 0.12, 1, C.base);
    door('z', AEX, -1, 1205, 1205.9, 2.3); door('z', AEX, -1, 1205.9, 1206.8, 2.3); exitSign('z', AEX, -1, 1205.9, 2.48);
  }
  yield;

  // ================================================================ the original hangar wall (brick, windows, letters)
  {
    const HOLES = [...WINX.map((x) => ({ u0: x - WHW, u1: x + WHW, y0: WY0, y1: WY1 })), { u0: DX0, u1: DX1, y0: -0.01, y1: DH }];
    const DOOR = [HOLES[5]];
    face('brick', 'x', BA, -1, -1316.5, AEX, 0, BT, HOLES);
    face('wbrick', 'x', BH, 1, HX0, HX1, 0, HD, HOLES);
    face('paint', 'x', BH + 0.006, 1, HX0, HX1, 0, 0.3, DOOR, C.base);
    for (const h of HOLES) { jambs('brick', 'x', BA, BG, h); jambs('wbrick', 'x', BG, BH, h); }
    // steel window bars (4 x 7 lights) and glass, tan sills both sides
    for (const x of WINX) {
      const x0 = x - WHW, x1 = x + WHW;
      for (let k = 0; k <= 4; k++) { const u = x0 + ((x1 - x0) * k) / 4, hw = k % 4 ? 0.01 : 0.02; box('metal', Math.max(x0, u - hw), WY0, BG - 0.03, Math.min(x1, u + hw), WY1, BG + 0.03, C.steelD); }
      for (let r = 0; r <= 7; r++) { const y = WY0 + ((WY1 - WY0) * r) / 7, hw = r % 7 ? 0.01 : 0.02; box('metal', x0, Math.max(WY0, y - hw), BG - 0.03, x1, Math.min(WY1, y + hw), BG + 0.03, C.steelD); }
      vq('glass', 'x', BG, -1, x0, x1, WY0, WY1);
      box('paint', x0 - 0.05, WY0 - 0.08, BA - 0.06, x1 + 0.05, WY0, BG - 0.03, C.tan); box('paint', x0 - 0.05, WY0 - 0.08, BG + 0.03, x1 + 0.05, WY0, BH + 0.06, C.tan);
    }
    // tan base, two soldier courses, the cream-brick letters, the silver ledge on top
    for (const [a, b] of [[-1316.5, DX0], [DX1, AEX]]) {
      box('paint', a, 0, BA - 0.02, b, 0.42, BA, C.tan);
      vq('brickD', 'x', BA - 0.004, -1, a, b, 0.62, 0.70); vq('brickD', 'x', BA - 0.004, -1, a, b, 1.62, 1.70);
    }
    // (perf: two halves, each its own atlas item; the image's left half is at the +x end, read from -z)
    panel('x', BA - 0.006, -1, -1303.5, -1296.6, 0.7333, 1.6, A.lettersL); panel('x', BA - 0.006, -1, -1310.4, -1303.5, 0.7333, 1.6, A.lettersR);
    box('metal', -1316.5, BT, BA - 0.12, AEX, E(8.7), BH, C.silver);
    // doorway: grey frame on the atrium side, exit signs over it on both faces
    wb('paint', 'x', BA, BA - 0.05, DX0 - 0.07, DX0, 0, DH + 0.07, C.grey); wb('paint', 'x', BA, BA - 0.05, DX1, DX1 + 0.07, 0, DH + 0.07, C.grey); wb('paint', 'x', BA, BA - 0.05, DX0 - 0.07, DX1 + 0.07, DH, DH + 0.07, C.grey);
    exitSign('x', BA, -1, (DX0 + DX1) / 2, 2.85); exitSign('x', BH, 1, (DX0 + DX1) / 2, 2.85);
  }
  yield;

  // ================================================================ atrium deck, beams, duct, pendants, columns
  {
    const k = Math.hypot(1, 0.22), x0 = -1329.15;
    qn(B('ceil'), [x0, yc(1200), 1200], [AEX, yc(1200), 1200], [AEX, yc(1211.65), 1211.65], [x0, yc(1211.65), 1211.65], [0, -1, 0.22], [[x0, 0], [AEX, 0], [AEX, 11.65 * k], [x0, 11.65 * k]]);
    qn(B('ceil'), [-1317.3, yc(1211.65), 1211.65], [AEX, yc(1211.65), 1211.65], [AEX, yc(1211.9), 1211.9], [-1317.3, yc(1211.9), 1211.9], [0, -1, 0.22], [[-1317.3, 11.65 * k], [AEX, 11.65 * k], [AEX, 11.9 * k], [-1317.3, 11.9 * k]]);
    const Bp = B('paint', true);
    for (const x of [-1323.5, -1317.4, ...COLX, -1290]) for (const d of [0.15, 0.45]) K.beam(Bp, [x, yc(1200) - d, 1200], [x, yc(1211.9) - d, 1211.9], 0.3, C.steelD);
    // spiral duct along the north side (under the beams), seams, hangers, end caps
    const dy = E(9.1), dz = 1201.4, dr = 0.4;
    cylX('metal', dy, dz, -1326, -1289, dr, 16, C.lgrey);
    for (let x = -1325.4; x < -1289.2; x += 1.2) cylX('metal', dy, dz, x - 0.02, x + 0.02, dr + 0.012, 16, C.seam);
    capX('metal', -1326, dy, dz, dr, 16, -1, C.lgrey); capX('metal', -1289, dy, dz, dr, 16, 1, C.lgrey);
    for (let x = -1325; x < -1289; x += 2.4) box('metal', x - 0.015, dy + dr, dz - 0.015, x + 0.015, yc(dz), dz + 0.015, C.steelD);
    // pendant fixtures, pools
    for (const z of [1203.5, 1208.5]) for (let x = -1325.5; x <= -1290.4; x += 5) {
      box('paint', x - 0.6, 8.35, z - 0.15, x + 0.6, 8.45, z + 0.15, C.white); hq('light', x - 0.55, z - 0.1, x + 0.55, z + 0.1, 8.345, true);
      for (const d of [-0.45, 0.45]) box('metal', x + d - 0.006, 8.45, z - 0.006, x + d + 0.006, yc(z), z + 0.006, C.steelD);
      K.lightPool(x, z, 2.0, { intensity: 0.2 });
    }
    // slim dark steel columns along the brick wall, each with a standpipe beside it
    for (const x of COLX) {
      const top = yc(1211) - 0.35;
      box('paint', x - 0.15, 0, 1210.9, x + 0.15, top, 1211.2, C.col); box('metal', x - 0.22, 0, 1210.83, x + 0.22, 0.02, 1211.27, C.steelD);
      cylY('metal', x + 0.32, 1211.05, 0, top + 0.05, 0.07, 10, C.steelD);
      for (let y = 0.6; y < top; y += 2.2) cylY('metal', x + 0.32, 1211.05, y, y + 0.07, 0.085, 10, C.grey);
      solid(x - 0.15, 1210.9, x + 0.4, 1211.2, 0, top, 'metal');
    }
  }
  yield;

  // ================================================================ atrium: flags, sofa ring, wood boxes, donor display, benches
  {
    // sixteen flags in two rows on battens (two-sided)
    for (let i = 0; i < 16; i++) {
      const x = i < 8 ? -1325 + i * 3 : -1323.5 + (i - 8) * 3, z = i < 8 ? 1204.2 : 1207.8, uv = UV(FLAGR(i));
      img('atlas', 'x', z - 0.003, -1, x - 0.5, x + 0.5, 7.6, 9.2, uv); img('atlas', 'x', z + 0.003, 1, x - 0.5, x + 0.5, 7.6, 9.2, uv);
      box('metal', x - 0.55, 9.2, z - 0.02, x + 0.55, 9.24, z + 0.02, C.chrome);
      for (const d of [-0.45, 0.45]) box('metal', x + d - 0.005, 9.24, z - 0.005, x + d + 0.005, yc(z), z + 0.005, C.steelD);
    }
    // round grey sofa ring (three arcs) with a centre table
    {
      const P = (r, a, y) => [SX + r * Math.cos(a), y, SZ + r * Math.sin(a)];
      const arcBox = (k, r0, r1, a0, a1, y0, y1, col, caps = 0) => {
        const Bk = B(k, !!col), am = (a0 + a1) / 2;
        qn(Bk, P(r0, a0, y1), P(r1, a0, y1), P(r1, a1, y1), P(r0, a1, y1), [0, 1, 0], null, col);
        qn(Bk, P(r0, a0, y0), P(r0, a1, y0), P(r0, a1, y1), P(r0, a0, y1), [-Math.cos(am), 0, -Math.sin(am)], null, col);
        qn(Bk, P(r1, a0, y0), P(r1, a1, y0), P(r1, a1, y1), P(r1, a0, y1), [Math.cos(am), 0, Math.sin(am)], null, col);
        if (caps & 1) qn(Bk, P(r0, a0, y0), P(r1, a0, y0), P(r1, a0, y1), P(r0, a0, y1), [Math.sin(a0), 0, -Math.cos(a0)], null, col);
        if (caps & 2) qn(Bk, P(r0, a1, y0), P(r1, a1, y0), P(r1, a1, y1), P(r0, a1, y1), [-Math.sin(a1), 0, Math.cos(a1)], null, col);
      };
      const D = PI / 180;
      for (const [d0, d1] of [[10, 90], [130, 210], [250, 330]]) {
        const n = 8, a0 = d0 * D, a1 = d1 * D;
        for (let i = 0; i < n; i++) {
          const s0 = a0 + ((a1 - a0) * i) / n, s1 = a0 + ((a1 - a0) * (i + 1)) / n, caps = (i === 0 ? 1 : 0) | (i === n - 1 ? 2 : 0);
          arcBox('paint', 1.45, 2.25, s0, s1, 0, 0.1, C.black, caps);
          arcBox('fabric', 1.5, 2.05, s0, s1, 0.1, 0.45, null, caps);
          arcBox('fabric', 2.05, 2.2, s0, s1, 0.1, 0.85, null, caps);
        }
        for (let j = 0; j < 2; j++) { // colliders: two convex 40-degree chunks per arc
          const c0 = a0 + ((a1 - a0) * j) / 2, c1 = a0 + ((a1 - a0) * (j + 1)) / 2, cm = (c0 + c1) / 2, Q = (r, a) => [SX + r * Math.cos(a), SZ + r * Math.sin(a)];
          if (!live) K.collide([Q(1.45, c0), Q(2.25, c0), Q(2.25, cm), Q(2.25, c1), Q(1.45, c1)], 0, 0.85, { surface: 'wood' });
        }
      }
      cylY('wood', SX, SZ, 0, 0.45, 0.5, 18); disc('wood', SX, SZ, 0.45, 0.5, 18, null, true);
      solid(SX - 0.5, SZ - 0.5, SX + 0.5, SZ + 0.5, 0, 0.45, 'wood');
    }
    // cherry box with the seat niche (north wall)
    {
      const hole = { u0: -1321.4, u1: -1318.6, y0: 0.45, y1: 3.2 };
      face('wood', 'x', 1201, 1, -1323, -1317, 0, 4.6, [hole]);
      vq('wood', 'z', -1323, -1, ANZ, 1201, 0, 4.6); vq('wood', 'z', -1317, 1, ANZ, 1201, 0, 4.6); hq('wood', -1323, ANZ, -1317, 1201, 4.6, false);
      jambs('wood', 'x', 1200.3, 1201, hole); vq('cream', 'x', 1200.3, 1, hole.u0, hole.u1, hole.y0, hole.y1);
      for (const x of [-1320.6, -1319.4]) disc('light', x, 1200.65, 3.19, 0.05, 8);
      for (const x of [-1322.2, -1317.8]) box('paint', x - 0.006, 0, 1200.995, x + 0.006, 4.6, 1201.006, C.black);
      solid(-1323, ANZ, -1321.4, 1201, 0, 4.6, 'wood'); solid(-1318.6, ANZ, -1317, 1201, 0, 4.6, 'wood');
      solid(hole.u0, ANZ, hole.u1, 1201, 0, 0.45, 'wood'); solid(hole.u0, ANZ, hole.u1, 1200.3, 0.45, 3.2, 'wood'); solid(hole.u0, ANZ, hole.u1, 1201, 3.2, 4.6, 'wood');
    }
    // donor display: framed print, gold "PURDUE UNIVERSITY" header, the navy "In Honor" screen, ledge
    {
      box('paint', -1313.2, 1.0, ANZ, -1309.8, 2.8, ANZ + 0.12, C.black); panel('x', ANZ + 0.125, 1, -1313.1, -1309.9, 1.08, 2.72, A.donor);
      box('paint', -1313.3, 2.8, ANZ, -1309.7, 3.1, ANZ + 0.2, C.black); panel('x', ANZ + 0.205, 1, -1313.2, -1309.8, 2.83, 3.07, A.hdr);
      box('paint', -1313.4, 0.95, ANZ, -1312.3, 2.85, ANZ + 0.2, C.navy); panel('x', ANZ + 0.205, 1, -1313.35, -1312.35, 1.0, 2.8, A.honor, 'screen');
      box('wood', -1313.3, 0.9, ANZ, -1309.7, 0.95, ANZ + 0.25);
      for (const x of [-1312.4, -1310.6]) disc('light', x, ANZ + 0.12, 3.098, 0.04, 8);
      solid(-1313.4, ANZ, -1309.7, ANZ + 0.3, 0, 3.1, 'wood');
    }
    // office doors and plates
    for (const [a, b] of [[-1306, -1305], [-1303.5, -1302.5]]) { door('x', ANZ, 1, a, b); panel('x', ANZ + 0.02, 1, b + 0.15, b + 0.55, 1.4, 1.55, A.office); }
    // second cherry box, recycling bin
    sbox('wood', -1297, 0, ANZ, -1293.5, 5.0, 1200.9, 'wood');
    sbox('paint', -1288.3, 0, 1200.7, -1287.7, 0.9, 1201.3, 'metal', C.blue);
    // black benches along the brick wall
    for (const x of [-1314.3, -1292.7]) {
      box('paint', x - 0.9, 0.4, 1211.4, x + 0.9, 0.46, 1211.95, C.black);
      for (const d of [-0.75, 0.75]) box('metal', x + d - 0.03, 0, 1211.45, x + d + 0.03, 0.4, 1211.9, C.chrome);
      solid(x - 0.9, 1211.4, x + 0.9, 1211.95, 0, 0.46, 'metal');
    }
  }
  yield;

  // ================================================================ hangar bay: walls, glass block, overheads, doors
  {
    const GY0 = E(1.4), GY1 = E(6.6);
    // w3: glass-block strips (the exterior's six on the west wall; the one at z 1242 lights room 124A/B, behind the
    // partition, and the south strips light the room strip, so neither shows in the bay)
    const WH = [[1236.5, 1238.1], [1231, 1232.6], [1225.5, 1227.1], [1220, 1221.6], [1214.5, 1216.1]].map(([a, b]) => ({ u0: a, u1: b, y0: GY0, y1: GY1 }));
    face('wbrick', 'z', HX0, 1, HZ0, HZ1, 0, HD, WH); face('wbrick', 'x', HZ1, -1, HX0, HX1, 0, HD); vq('wbrick', 'z', HX1, -1, HZ0, HZ1, 0, HD);
    vq('paint', 'z', HX0 + 0.006, 1, HZ0, HZ1, 0, 0.3, 1, C.base); vq('paint', 'x', HZ1 - 0.006, -1, HX0, HX1, 0, 0.3, 1, C.base); vq('paint', 'z', HX1 - 0.006, -1, HZ0, HZ1, 0, 0.3, 1, C.base);
    const gblock = (ax, cg, cr, h) => img('gblock', ax, cg, cr > cg ? 1 : -1, h.u0, h.u1, h.y0, h.y1, UV(GBLOCK));
    for (const h of WH) { jambs('wbrick', 'z', HX0, HX0 - 0.16, h); gblock('z', HX0 - 0.16, HX0 - 0.11, h); box('paint', HX0 - 0.16, h.y0 - 0.06, h.u0 - 0.04, HX0 + 0.05, h.y0, h.u1 + 0.04, C.tan); }
    // white deck, light trusses along x, purlins along z
    hq('ceil', HX0, HZ0, HX1, HZ1, HD, true);
    const Bt = B('paint', true);
    for (const z of [1218.5, 1225, 1231.5, 1237.6]) { // w3: four trusses over the shorter bay
      K.beam(Bt, [HX0, 7.6, z], [HX1, 7.6, z], 0.12, C.lgrey); K.beam(Bt, [HX0, 6.6, z], [HX1, 6.6, z], 0.12, C.lgrey);
      const n = 16; for (let i = 0; i < n; i++) { const xa = HX0 + ((HX1 - HX0) * i) / n, xb = HX0 + ((HX1 - HX0) * (i + 1)) / n; K.beam(Bt, [xa, i % 2 ? 7.6 : 6.6, z], [xb, i % 2 ? 6.6 : 7.6, z], 0.06, C.lgrey); }
    }
    for (let x = HX0 + 1.8; x < HX1; x += 3.6) box('paint', x - 0.05, 7.66, HZ0, x + 0.05, 7.78, HZ1, C.lgrey);
    // LED strips along z under the trusses
    for (const x of [-1312, -1305, -1298, -1291]) for (let z = 1214; z + 1.6 < HZ1; z += 2.5) {
      box('paint', x - 0.08, 6.3, z, x + 0.08, 6.36, z + 1.6, C.white); hq('light', x - 0.06, z + 0.02, x + 0.06, z + 1.58, 6.298, true);
      for (const d of [0.2, 1.4]) box('metal', x - 0.005, 6.36, z + d - 0.005, x + 0.005, 6.6, z + d + 0.005, C.steelD);
    }
    // red sprinkler main along x, branches along z with pendant heads
    cylX('metal', 7.3, 1215, HX0, HX1, 0.06, 8, C.red);
    for (let x = -1314; x < HX1; x += 4) {
      cylZ('metal', x, 7.3, 1215, HZ1 - 0.6, 0.03, 6, C.red);
      for (let z = 1217; z < HZ1 - 0.6; z += 3) box('metal', x - 0.02, 7.18, z - 0.02, x + 0.02, 7.28, z + 0.02, C.chrome);
    }
    // closed doors: the partition's (space plan: 124 double, the 1S01 stair hall with the exit to the AVIATION TECHNOLOGY
    // door, 122, 121, 120), the east pair; the doorway leaves stand open flat against the brick wall
    for (const [a, b] of PDOORS) door('x', HZ1, -1, a, b, 2.2, C.grey);
    exitSign('x', HZ1, -1, -1303.35, 2.4);
    door('z', HX1, -1, 1228, 1229, 2.4, C.grey); door('z', HX1, -1, 1229, 1230, 2.4, C.grey); exitSign('z', HX1, -1, 1229, 2.58);
    for (const [a, b] of [[-1291.6, DX0], [DX1, -1287.6]]) { box('paint', a, 0.01, BH, b, 2.55, BH + 0.05, C.grey); box('metal', (a + b) / 2 - 0.04, 1.0, BH + 0.05, (a + b) / 2 + 0.04, 1.04, BH + 0.1, C.chrome); solid(a, BH, b, BH + 0.06, 0, 2.55, 'metal'); }
    wb('paint', 'x', BH, BH + 0.05, DX0 - 0.07, DX0, 0, DH + 0.07, C.grey); wb('paint', 'x', BH, BH + 0.05, DX1, DX1 + 0.07, 0, DH + 0.07, C.grey); wb('paint', 'x', BH, BH + 0.05, DX0 - 0.07, DX1 + 0.07, DH, DH + 0.07, C.grey);
  }
  yield;

  // ================================================================ hangar bay: floor lines, benches, cabinets, carts, stands, signs
  {
    const ly = 0.005, Y = (x0, z0, x1, z1) => hq('paint', x0, z0, x1, z1, ly, false, 1, C.lineY);
    const i0 = HX0 + 0.6, i1 = HX1 - 0.6, j0 = HZ0 + 0.6, j1 = HZ1 - 0.6;
    Y(i0, j0, DX0, j0 + 0.1); Y(i0, j1 - 0.1, i1, j1); Y(i0, j0, i0 + 0.1, j1); Y(i1 - 0.1, j0, i1, j1);
    Y(DX0 - 0.1, BH, DX0, j1); Y(DX1, BH, DX1 + 0.1, j1); // walkway from the doorway
    for (const [x, z] of [[-1304, 1218.0 + SEM_DZ], [-1297, 1232.0 + CIR_DZ]]) { Y(x - 0.6, z - 0.05, x + 0.6, z + 0.05); Y(x - 0.05, z - 1.0, x + 0.05, z - 0.05); } // nose T-marks
    // workbenches with a pegboard over them (west wall); polish: blue frames as in the refs
    for (const [z0, z1] of [[1227.4, 1230.8], [1232.9, 1236.2]]) {
      box('wood', HX0, 0.86, z0, HX0 + 0.75, 0.92, z1);
      for (const z of [z0 + 0.08, z1 - 0.08]) for (const x of [HX0 + 0.06, HX0 + 0.69]) box('metal', x - 0.03, 0, z - 0.03, x + 0.03, 0.86, z + 0.03, C.blue);
      box('metal', HX0 + 0.05, 0.25, z0 + 0.05, HX0 + 0.7, 0.28, z1 - 0.05, C.blue); box('paint', HX0 + 0.72, 0.74, z0, HX0 + 0.75, 0.86, z1, C.blue);
      panel('z', HX0 + 0.012, 1, z0, z1, 1.05, 2.1, A.peg);
      solid(HX0, z0, HX0 + 0.75, z1, 0, 0.92, 'metal');
    }
    // yellow tool cabinets (partition, between the 1S01 and 122 doors)
    for (let i = 0; i < 3; i++) {
      const a = -1302.55 + i * 1.15, b = a + 1.13;
      box('paint', a, 0, HZ1 - 0.6, b, 1.85, HZ1, C.yellow);
      for (let r = 0; r < 5; r++) { const y = 0.25 + r * 0.32; box('paint', a + 0.05, y, HZ1 - 0.605, b - 0.05, y + 0.012, HZ1 - 0.6, C.black); box('metal', (a + b) / 2 - 0.2, y + 0.12, HZ1 - 0.63, (a + b) / 2 + 0.2, y + 0.14, HZ1 - 0.6, C.chrome); }
    }
    solid(-1302.55, HZ1 - 0.6, -1299.12, HZ1, 0, 1.85, 'metal');
    // blue tool chest, engine on a stand
    sbox('paint', HX0, 0, 1236.3, HX0 + 0.6, 1.1, 1237.7, 'metal', C.blue);
    for (let r = 0; r < 4; r++) box('metal', HX0 + 0.6, 0.3 + r * 0.2, 1236.5, HX0 + 0.62, 0.32 + r * 0.2, 1237.5, C.chrome);
    {
      const x0 = -1311.7, x1 = -1310.3, z0 = 1234.2, z1 = 1236.2;
      for (const x of [x0 + 0.05, x1 - 0.05]) { box('paint', x - 0.04, 0.08, z0, x + 0.04, 0.16, z1, C.red); box('paint', x - 0.03, 0.16, (z0 + z1) / 2 - 0.03, x + 0.03, 0.75, (z0 + z1) / 2 + 0.03, C.red); }
      box('paint', x0, 0.08, z0, x1, 0.14, z0 + 0.08, C.red); box('paint', x0, 0.08, z1 - 0.08, x1, 0.14, z1, C.red);
      cylZ('metal', (x0 + x1) / 2, 0.92, z0 + 0.25, z1 - 0.25, 0.38, 14, C.grey);
      for (const d of [-0.32, 0, 0.32]) cylY('metal', (x0 + x1) / 2 + d, z0 + 0.6, 1.2, 1.3, 0.09, 8, C.steelD);
      solid(x0, z0, x1, z1, 0, 1.3, 'metal');
    }
    // red tool carts
    for (const [x, z] of [[-1310.5, 1226.5], [-1298.5, 1217.0]]) {
      for (const y of [0.18, 0.55, 0.9]) box('paint', x - 0.5, y, z - 0.3, x + 0.5, y + 0.05, z + 0.3, C.red);
      for (const dx of [-0.47, 0.47]) for (const dz of [-0.27, 0.27]) box('metal', x + dx - 0.02, 0.06, z + dz - 0.02, x + dx + 0.02, 0.95, z + dz + 0.02, C.chrome);
      solid(x - 0.5, z - 0.3, x + 0.5, z + 0.3, 0, 0.95, 'metal');
    }
    // rolling maintenance stair by the Seminole's wing
    {
      const x0 = -1298.4, x1 = -1297.6, z0 = 1222.4 + SEM_DZ, z1 = 1224.4 + SEM_DZ;
      for (let s = 0; s < 4; s++) { const y = 0.25 * (s + 1), za = z1 - 0.4 * (s + 1); box('metal', x0, y - 0.03, za, x1, y, za + 0.4, C.grey); }
      box('metal', x0, 0.97, z0, x1, 1.0, z0 + 0.45, C.grey);
      for (const x of [x0, x1 - 0.04]) { K.beam(B('metal', true), [x + 0.02, 0.05, z1], [x + 0.02, 1.0, z0 + 0.4], 0.04, C.yellow); box('metal', x, 0, z0, x + 0.04, 2.0, z0 + 0.04, C.yellow); K.beam(B('metal', true), [x + 0.02, 1.95, z0 + 0.02], [x + 0.02, 1.0, z1 - 0.3], 0.03, C.yellow); }
      solid(x0, z0, x1, z1, 0, 1.3, 'metal');
    }
    // jack stands under the Seminole's wing (inside its collider)
    for (const [x, z] of [[-1307.8, 1221.2 + SEM_DZ], [-1300.2, 1221.2 + SEM_DZ]]) {
      cylY('metal', x, z, 0.3, 1.18, 0.03, 6, C.red);
      for (let k = 0; k < 3; k++) { const a = (k * 2 * PI) / 3; K.beam(B('metal', true), [x + 0.38 * Math.cos(a), 0, z + 0.38 * Math.sin(a)], [x, 0.35, z], 0.04, C.red); }
    }
    // extinguisher and signs
    cylY('metal', HX1 - 0.12, 1222, 0.9, 1.45, 0.08, 10, C.red); disc('metal', HX1 - 0.12, 1222, 1.45, 0.08, 10, C.red, true);
    panel('z', HX1 - 0.012, -1, 1221.8, 1222.2, 1.7, 2.1, A.fireS);
    panel('x', BH + 0.012, 1, -1306.9, -1305.5, 2.0, 2.7, A.nosmoke);
    panel('x', HZ1 - 0.012, -1, -1311.4, -1310.4, 1.5, 2.31, A.safety);
    panel('z', HX1 - 0.012, -1, 1224.6, 1226.6, 1.6, 2.4, A.fod);
  }
  yield;

  // ================================================================ polish: hangar clutter (tool chests, tug, stand, ladder,
  // drums, east benches, chocks, hose reel); colliders on everything a player can bump, clear of the navOpen lanes and doors
  {
    const capZ = (k, x, y, z, r, n, s, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI; tn(Bk, [x, y, z], [x + r * Math.cos(a0), y + r * Math.sin(a0), z], [x + r * Math.cos(a1), y + r * Math.sin(a1), z], [0, 0, s], col); } };
    const wheelZ = (x, y, z0, z1, r, col = C.black) => { cylZ('metal', x, y, z0, z1, r, 10, col); capZ('metal', x, y, z0, r, 10, -1, col); capZ('metal', x, y, z1, r, 10, 1, col); };
    // red roll cabs with a top chest: (ax: the wall the back is on, c0/c1 the depth planes front last, u0..u1 along it)
    const rollCab = (ax, cb, cf, u0, u1) => {
      const s = cf > cb ? 1 : -1, H = 1.45, f = (a, b, y0, y1, col, d0 = 0, d1 = 0) => wb('paint', ax, cb + s * d0, cf + s * d1, a, b, y0, y1, col);
      f(u0, u1, 0.12, 0.98, C.red); f(u0 + 0.05, u1 - 0.05, 0.98, H - 0.03, C.red, 0.08, -0.06); f(u0, u1, H - 0.03, H, C.black, 0.06, -0.04);
      for (const [y, n] of [[0.2, 3], [0.62, 4], [1.04, 4]]) for (let r = 0; r < n; r++) {
        const yy = y + r * (y < 0.6 ? 0.13 : 0.095), fc = y > 1 ? cf - s * 0.06 : cf;
        wb('paint', ax, fc, fc + s * 0.006, u0 + 0.04, u1 - 0.04, yy, yy + 0.008, C.black);
        wb('metal', ax, fc, fc + s * 0.03, u0 + 0.12, u1 - 0.12, yy + 0.03, yy + 0.045, C.chrome);
      }
      for (const u of [u0 + 0.06, u1 - 0.06]) for (const d of [0.08, Math.abs(cf - cb) - 0.08]) { const c = cb + s * d; ax === 'x' ? cylY('metal', u, c, 0, 0.12, 0.05, 6, C.black) : cylY('metal', c, u, 0, 0.12, 0.05, 6, C.black); }
      ax === 'x' ? solid(u0, Math.min(cb, cf), u1, Math.max(cb, cf), 0, H, 'metal') : solid(Math.min(cb, cf), u0, Math.max(cb, cf), u1, 0, H, 'metal');
    };
    rollCab('z', HX0, HX0 + 0.55, 1217.2, 1218.4);
    rollCab('x', HZ1, HZ1 - 0.6, -1297.3, -1295.9);
    // yellow aircraft tug (tow bar to the east, past its collider)
    {
      const x0 = -1309, x1 = -1306.6, z0 = 1230.2, z1 = 1231.4;
      box('paint', x0, 0.2, z0 + 0.21, x1, 0.62, z1 - 0.21, C.yellow); box('paint', x0, 0.62, z0 + 0.21, x0 + 0.9, 0.95, z1 - 0.21, C.yellow);
      for (const z of [z0 + 0.02, z1 - 0.2]) box('paint', x0, 0.5, z, x1, 0.56, z + 0.18, C.yellow); // fenders
      box('paint', x0 + 0.05, 0.12, z0 + 0.21, x1 - 0.05, 0.2, z1 - 0.21, C.black);
      box('paint', x0 + 1.05, 0.62, z0 + 0.3, x0 + 1.5, 0.72, z1 - 0.3, C.black); box('paint', x0 + 0.95, 0.72, z0 + 0.3, x0 + 1.05, 1.1, z1 - 0.3, C.black); // seat
      K.beam(B('metal', true), [x0 + 1.95, 0.62, (z0 + z1) / 2], [x0 + 1.7, 1.05, (z0 + z1) / 2], 0.04, C.black); cylY('metal', x0 + 1.7, (z0 + z1) / 2, 1.04, 1.08, 0.16, 10, C.black);
      for (const x of [x0 + 0.45, x1 - 0.45]) { wheelZ(x, 0.24, z0, z0 + 0.2, 0.24); wheelZ(x, 0.24, z1 - 0.2, z1, 0.24); }
      box('paint', x0 + 0.1, 0.3, z0 + 0.2, x0 + 0.8, 0.45, z0 + 0.21, C.black); box('paint', x0 + 0.1, 0.3, z1 - 0.21, x0 + 0.8, 0.45, z1 - 0.2, C.black); // vents
      K.beam(B('metal', true), [x1, 0.32, (z0 + z1) / 2], [x1 + 0.85, 0.22, (z0 + z1) / 2], 0.05, C.steelD);
      solid(x0, z0, x1, z1, 0, 1.1, 'metal');
    }
    // second engine stand (yellow) with a flat-four on it
    {
      const x0 = -1313.4, x1 = -1312.0, z0 = 1220.6, z1 = 1222.6, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
      for (const x of [x0 + 0.05, x1 - 0.05]) { box('paint', x - 0.04, 0.08, z0, x + 0.04, 0.16, z1, C.yellow); box('paint', x - 0.03, 0.16, zm - 0.03, x + 0.03, 0.62, zm + 0.03, C.yellow); }
      box('paint', x0, 0.08, z0, x1, 0.14, z0 + 0.08, C.yellow); box('paint', x0, 0.08, z1 - 0.08, x1, 0.14, z1, C.yellow);
      for (const x of [x0 + 0.05, x1 - 0.05]) for (const z of [z0 + 0.04, z1 - 0.04]) cylY('metal', x, z, 0, 0.08, 0.04, 6, C.black);
      box('metal', xm - 0.25, 0.62, zm - 0.45, xm + 0.25, 0.98, zm + 0.4, C.grey); // crankcase
      for (const dz of [-0.28, 0.12]) for (const s of [-1, 1]) {
        cylX('metal', 0.82, zm + dz, s > 0 ? xm + 0.25 : xm - 0.6, s > 0 ? xm + 0.6 : xm - 0.25, 0.1, 8, C.steelD); // cylinders
        box('metal', s > 0 ? xm + 0.6 : xm - 0.66, 0.74, zm + dz - 0.1, s > 0 ? xm + 0.66 : xm - 0.6, 0.92, zm + dz + 0.1, C.silver); // heads
      }
      cylZ('metal', xm, 0.84, zm - 0.6, zm - 0.45, 0.13, 10, C.silver); capZ('metal', xm, 0.84, zm - 0.6, 0.13, 10, -1, C.silver); // prop flange
      box('metal', xm - 0.12, 0.98, zm - 0.2, xm + 0.12, 1.15, zm + 0.25, C.black); // sump / induction on top
      solid(x0, z0, x1, z1, 0, 1.15, 'metal');
    }
    // aluminium A-frame ladder (open along z)
    {
      const x0 = -1294.8, x1 = -1294.2, z0 = 1219.1, z1 = 1219.9, zt = (z0 + z1) / 2, H = 1.86, Bm = B('metal', true);
      for (const x of [x0 + 0.03, x1 - 0.03]) { K.beam(Bm, [x, 0, z0], [x, H - 0.05, zt - 0.06], 0.045, C.silver); K.beam(Bm, [x, 0, z1], [x, H - 0.05, zt + 0.06], 0.045, C.silver); }
      for (let k = 1; k <= 5; k++) { const y = k * 0.3, f = y / H, z = z0 + (zt - 0.06 - z0) * f; box('metal', x0 + 0.03, y - 0.02, z - 0.05, x1 - 0.03, y, z + 0.05, C.silver); }
      box('paint', x0, H - 0.06, zt - 0.14, x1, H, zt + 0.14, C.yellow);
      solid(x0, z0, x1, z1, 0, H, 'metal');
    }
    // blue drums in the south-west corner
    for (const [x, z] of [[-1314.6, 1237.65], [-1313.85, 1237.7]]) {
      cylY('metal', x, z, 0, 0.88, 0.29, 14, C.blue); disc('metal', x, z, 0.88, 0.29, 14, C.blue, true);
      for (const y of [0.29, 0.58]) cylY('metal', x, z, y - 0.015, y + 0.015, 0.297, 14, C.navy);
      cylY('metal', x + 0.12, z, 0.88, 0.9, 0.04, 6, C.navy);
      solid(x - 0.29, z - 0.29, x + 0.29, z + 0.29, 0, 0.88, 'metal');
    }
    // blue workbenches on the east wall with pegboards
    for (const [z0, z1] of [[1231.2, 1234.6], [1235.3, 1237.7]]) {
      const xa = -1288.1;
      box('paint', xa, 0.86, z0, HX1, 0.92, z1, C.grey);
      for (const z of [z0 + 0.08, z1 - 0.08]) for (const x of [xa + 0.06, HX1 - 0.06]) box('metal', x - 0.03, 0, z - 0.03, x + 0.03, 0.86, z + 0.03, C.blue);
      box('metal', xa + 0.05, 0.25, z0 + 0.05, HX1 - 0.05, 0.28, z1 - 0.05, C.blue); box('paint', xa, 0.74, z0, xa + 0.03, 0.86, z1, C.blue);
      box('paint', xa + 0.1, 0.92, z0 + 0.3, xa + 0.4, 1.04, z0 + 0.75, C.red); // a parts bin
      panel('z', HX1 - 0.012, -1, z0, z1, 1.05, 1.05 + (z1 - z0) / 3.2, A.peg);
      solid(xa, z0, HX1, z1, 0, 0.92, 'metal');
    }
    // yellow wheel chocks at the mains (no collider: ankle height, under the wings)
    const chock = (x, z) => { box('paint', x - 0.09, 0, z - 0.07, x + 0.09, 0.07, z + 0.07, C.yellow); box('paint', x - 0.09, 0.07, z - 0.04, x + 0.09, 0.11, z + 0.04, C.yellow); };
    for (const [x, z] of [[-1306.4, 1221.2 + SEM_DZ], [-1301.6, 1221.2 + SEM_DZ]]) { chock(x, z - 0.24); chock(x, z + 0.24); }
    for (const [x, z] of [[-1298.6, 1236.05 + CIR_DZ], [-1295.4, 1236.05 + CIR_DZ]]) { chock(x, z - 0.4); chock(x, z + 0.4); }
    // hose reel on the partition
    {
      const x = -1309.6, y = 1.25, zw = HZ1;
      box('paint', x - 0.2, y - 0.38, zw - 0.04, x + 0.2, y - 0.3, zw, C.steelD);
      for (const d of [0.06, 0.3]) { const z = zw - d; capZ('metal', x, y, z, 0.32, 14, 1, C.red); capZ('metal', x, y, z, 0.32, 14, -1, C.red); }
      cylZ('metal', x, y, zw - 0.29, zw - 0.07, 0.22, 12, C.black);
      K.beam(B('metal', true), [x + 0.2, y - 0.1, zw - 0.18], [x + 0.32, 0.4, zw - 0.3], 0.025, C.black);
      K.beam(B('metal', true), [x + 0.32, 0.4, zw - 0.3], [x + 0.2, 0.02, zw - 0.5], 0.025, C.black);
    }
  }
  yield;

  // ================================================================ aircraft colliders, lights (6), interior boxes, nav
  {
    const m = 'metal';
    // Seminole at (-1304, 1222 + SEM_DZ): fuselage, wing, nacelles
    const sa = (x0, z0, x1, z1, h) => solid(x0, z0 + SEM_DZ, x1, z1 + SEM_DZ, 0, h, m), ca = (x0, z0, x1, z1, h) => solid(x0, z0 + CIR_DZ, x1, z1 + CIR_DZ, 0, h, m);
    sa(-1304.65, 1218.44, -1303.35, 1225.56, 1.9); sa(-1309.19, 1220.6, -1298.81, 1221.8, 1.25);
    sa(-1307.3, 1218.9, -1305.5, 1220.6, 1.9); sa(-1302.5, 1218.9, -1300.7, 1220.6, 1.9);
    // Cirrus at (-1297, 1236.5 + CIR_DZ): fuselage, prop, wing, tailplane
    ca(-1297.6, 1232.54, -1296.4, 1240.46, 1.9); ca(-1297.95, 1232.5, -1296.05, 1232.9, 1.9);
    ca(-1302.79, 1235.0, -1291.21, 1236.3, 1.3); ca(-1298.96, 1239.5, -1295.04, 1240.46, 1.5);
  }
  for (const x of [-1321, -1307, -1293]) K.light(x, 8, 1206, { color: 0xfff4e6, intensity: 45, distance: 22 });
  for (const [x, z] of [[-1309, 1220], [-1295, 1228], [-1305, 1234]]) K.light(x, 6, z, { color: 0xfff2e0, intensity: 40, distance: 18 }); // polish: warmer, a little brighter (was 0xf2f6ff, 35)
  K.interior({ x0: -1331, z0: 1189, x1: -1326, z1: 1200 }, -0.3, 4.7, { fog: 1 });
  K.interior({ x0: -1329.5, z0: 1200, x1: -1287, z1: 1212.2 }, -0.3, 12.6, { fog: 1 });
  // polish: the bay's air at 0.3 (was 1, the outdoor haze), so the far end of the bright bay stays crisp by day
  K.interior({ x0: -1316.5, z0: 1212.2, x1: -1287, z1: 1245.8 }, -0.3, 7.85, { fog: 0.3 });
  if (!live) {
    K.navOpen.push([-1333.5, 1194.5, -1328.5, 1194.5, 1.4], [-1328, 1194.5, -1328, 1202.5, 2], [-1327.5, 1202.5, -1290, 1202.5, 2.5], [-1318, 1209.6, -1290, 1209.6, 2]);
    K.navOpen.push([-1289.6, 1209, -1289.6, 1216, 1.6], [-1289.6, 1213, -1289.6, 1237.6, 1.6], [-1315, 1214.3, -1289, 1214.3, 1.2], [-1315, 1224, -1289, 1224, 1.2], [-1312.5, 1236.9, -1289, 1236.9, 1.0]);
  }
}

// ---------------------------------------------------------------- the training aircraft (GLB, mesh pass only)
/** both aircraft as meshes in the kit frame: textured primitives keep their material; the rest merge into one
 *  vertex-colour mesh. gltfpack-quantized: node matrices carry the dequantization, so positions are read through
 *  fromBufferAttribute (normalized ints come back as floats) and baked with placement x matrixWorld.
 *  perf: loadScenes() only fetches and parses (warm); planeMeshes() is a generator (runPlan / sliced) that does the
 *  per-vertex baking a chunk at a time (it ran in one block when the GLBs landed). */
async function loadScenes() {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
  return Promise.all(PLANES.map(([f]) => ld.loadAsync(BASE + 'hifi/airport-aircraft/' + f).then((g) => g.scene)));
}
function* planeMeshes(scenes) {
  const CH = 6000; // vertices per step
  const out = [], vp = [], vn = [], vc = [], vi = [], v = new Vector3(), Nm = new Matrix3();
  let base = 0, noNormals = false;
  for (let pi = 0; pi < scenes.length; pi++) {
    const root = scenes[pi], [file, px, pz] = PLANES[pi];
    root.updateMatrixWorld(true);
    const meshes = []; root.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.position) meshes.push(o); });
    const bb = new Box3();
    for (const o of meshes) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { bb.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); if (i % CH === CH - 1) yield; } yield; }
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    // nose (model -x) to world -z: Ry(-90deg), wheels on the floor, centred on (px, pz)
    const P = new Matrix4().makeRotationY(-Math.PI / 2).setPosition(px, 0, pz).multiply(new Matrix4().makeTranslation(-cx, -bb.min.y, -cz));
    for (const o of meshes) {
      const Mw = new Matrix4().multiplyMatrices(P, o.matrixWorld); Nm.getNormalMatrix(Mw);
      const g0 = o.geometry, pa = g0.attributes.position, na = g0.attributes.normal, ua = g0.attributes.uv, n = pa.count;
      const pos = new Float32Array(n * 3), nor = na ? new Float32Array(n * 3) : null;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(Mw); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
        if (nor) { v.fromBufferAttribute(na, i).applyMatrix3(Nm).normalize(); nor[i * 3] = v.x; nor[i * 3 + 1] = v.y; nor[i * 3 + 2] = v.z; }
        if (i % CH === CH - 1) yield;
      }
      yield;
      const idx = g0.index ? Array.from(g0.index.array) : Array.from({ length: n }, (_, i) => i);
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && m.map && ua) {
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(pos, 3));
        if (nor) g.setAttribute('normal', new BufferAttribute(nor, 3));
        const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = ua.getX(i); uv[i * 2 + 1] = ua.getY(i); }
        g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(new BufferAttribute(new Uint32Array(idx), 1));
        if (!nor) g.computeVertexNormals();
        g.computeBoundingSphere();
        const mesh = new Mesh(g, m); mesh.name = 'niswonger_aircraft_' + file.replace(/\.glb$/, ''); out.push(mesh);
        yield;
      } else {
        const c = m?.color ?? { r: 0.6, g: 0.6, b: 0.6 };
        if (!nor) noNormals = true;
        for (let i = 0; i < n; i++) { vp.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); if (nor) vn.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); else vn.push(0, 1, 0); vc.push(c.r, c.g, c.b); if (i % CH === CH - 1) yield; }
        for (const k of idx) vi.push(k + base);
        base += n;
        yield;
      }
    }
  }
  if (vi.length) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(vp), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(vn), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(vc), 3)); g.setIndex(new BufferAttribute(new Uint32Array(vi), 1));
    yield;
    if (noNormals) g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh = new Mesh(g, S({ name: 'niswonger_aircraft_parts', vertexColors: true, roughness: 0.45, metalness: 0.15 })); mesh.name = 'niswonger_aircraft_parts'; out.push(mesh);
  }
  return out;
}

// ---------------------------------------------------------------- sliced finish (perf, V-INT-022; also simcenter / terminal)
/** record every merged bucket a plan fills through K.buf (for premesh); call before the plan runs */
export function trackBufs(K) {
  const set = new Set(), buf = K.buf;
  K.buf = (k, c) => { const B = buf(k, c); if (B?.p) set.add(B); return B; };
  return set;
}
/**
 * Generator steps (run them in the plan's runPlan, after the plan) that turn each recorded bucket's JS arrays into typed
 * arrays, a BufferGeometry with its bounding sphere and a Mesh, a chunk at a time, then hand that mesh back from B.mesh(),
 * so K.finish() only adds ready meshes. K.finish() did all of it in one go (Buf.mesh: Float32BufferAttribute copies +
 * computeBoundingSphere: 57 ms on the Niswonger plan). Same arrays, same sphere (three's: box centre, max distance).
 */
export function* premesh(set, chunk = 18000) {
  for (const B of set) {
    const p = B.p, n = p.length;
    if (!n || B.premeshed) continue;
    const P = new Float32Array(n), N = new Float32Array(n), U = new Float32Array(B.uv.length), C = B.c ? new Float32Array(B.c.length) : null;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i += chunk) { // chunk: a multiple of 6 (xyz triples, uv pairs)
      const e = Math.min(n, i + chunk);
      for (let j = i; j < e; j += 3) {
        P[j] = p[j]; P[j + 1] = p[j + 1]; P[j + 2] = p[j + 2];
        const x = P[j], y = P[j + 1], z = P[j + 2];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      N.set(B.n.slice(i, e), i);
      if (C) C.set(B.c.slice(i, e), i);
      U.set(B.uv.slice((i / 3) * 2, (e / 3) * 2), (i / 3) * 2);
      yield;
    }
    const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, cz = (z0 + z1) * 0.5;
    let r2 = 0;
    for (let i = 0; i < n; i += chunk * 4) {
      const e = Math.min(n, i + chunk * 4);
      for (let j = i; j < e; j += 3) { const dx = P[j] - cx, dy = P[j + 1] - cy, dz = P[j + 2] - cz, d = dx * dx + dy * dy + dz * dz; if (d > r2) r2 = d; }
      yield;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('uv', new BufferAttribute(U, 2));
    if (C) g.setAttribute('color', new BufferAttribute(C, 3));
    g.boundingSphere = new Sphere(new Vector3(cx, cy, cz), Math.sqrt(r2));
    const m = new Mesh(g, B.mat); m.castShadow = m.receiveShadow = true;
    B.mesh = () => m; B.premeshed = true;
    yield;
  }
  set.clear();
}
/** run a generator to the end in `ms` slices a frame, off the loader's diagnostics (runPlan's) */
function sliced(g, ms = 4) {
  const frame = () => new Promise((ok) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => ok()) : setTimeout(ok, 16)));
  return (async () => {
    let t0 = performance.now(), r = g.next();
    while (!r.done) { if (performance.now() - t0 > ms) { await frame(); t0 = performance.now(); } r = g.next(); }
    return r.value;
  })();
}

// ---------------------------------------------------------------- module hook (airport-niswonger.js)
/**
 * The Niswonger lobby, atrium and hangar bay: colliders, light descriptors, interiorBoxes and navOpen now (dry kit at
 * baseY tb + FY, all world), meshes in interior.build() (meshOnly kit, sliced). `shell` replaces the module's three
 * footprint prisms (lobby, glass link, old hangar) with walls, lintels and roof slabs (world y) so the rooms are
 * walkable. `glass` / `glassBlue` are the clear glazings the module swaps onto its lobby and curtain-wall glass while
 * the interior shows.
 */
export function niswongerInterior(tb = 0) {
  const baseY = tb + FY, name = 'niswonger-interior', M = mats();
  const D = createInterior({ dry: true, baseY, name });
  runPlan(plan(D, false));
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();

  // shell (world y): walls from below the falling terrain to the roofs; door gaps; elevated pieces into the far proxy
  const T = tb, wbY = T - 2.2, pf = { proxyFrom: wbY }, tWG = T + 13.15, tO = T + 8.52;
  const r = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const sh = (x0, z0, x1, z1, y0, y1, surface = 'brick', o = {}) => ({ poly: r(x0, z0, x1, z1), baseY: y0, topY: y1, surface, ...o });
  const shell = [
    // lobby: the glazing either side of the door pair, the door head, the canopy
    sh(-1331.1, 1189, -1330.85, DZ0, wbY, T + 4.75, 'glass'), sh(-1331.1, DZ1, -1330.85, 1200, wbY, T + 4.75, 'glass'),
    sh(-1331.1, DZ0, -1330.85, DZ1, T + 2.4, T + 4.75, 'glass', { noNav: true, ...pf }),
    sh(-1331.1, 1189, -1326, 1200.3, T + 4.72, T + 5.75, 'concrete', pf),
    // glass link: west and south-west walls, the pier, the brick wall (doorway gap and lintel), the header over the
    // lobby opening, the east upper strip, the sloped roof in four bands
    sh(-1329.6, 1203.2, -1329.25, 1212.2, wbY, tWG, 'glass'), sh(-1329.6, 1211.8, -1317.3, 1212.2, wbY, tWG, 'glass'),
    sh(-1317.3, 1211.4, -1316.5, 1212.8, wbY, tWG),
    sh(-1316.5, 1211.9, DX0, 1212.55, wbY, tWG), sh(DX1, 1211.9, -1287, 1212.55, wbY, tWG),
    sh(DX0, 1211.9, DX1, 1212.55, T + FY + DH, tWG, 'brick', { noNav: true, ...pf }),
    sh(-1329.25, 1199.9, -1326, 1200.3, T + 4.72, tWG, 'concrete', pf),
    sh(-1287.4, 1200, -1287, 1212, T + 9.0, tWG, 'glass', pf),
    ...[[1200, 1203], [1203, 1206], [1206, 1209], [1209, 1212.2]].map(([z0, z1]) => sh(-1329.6, z0, -1287, z1, T + 9.9 + 0.22 * (z0 - 1200) - 0.05, T + 9.9 + 0.22 * (z1 - 1200) + 0.55, 'metal', pf)),
    // old hangar: west, south and east walls, the roof slab; w3: the room strip (120..124, not modelled) as one block
    // from the partition HZ1 to the south wall
    sh(-1316.55, 1212.2, -1316.15, 1245.85, wbY, tO), sh(-1316.55, 1245.45, -1287, 1245.85, wbY, tO), sh(-1287.35, 1212.55, -1287, 1245.45, wbY, tO), sh(HX0, HZ1, HX1, HZX, wbY, tO),
    sh(-1316.5, 1212.2, -1287, 1245.8, T + 7.9, tO, 'concrete', pf),
  ];

  const out = { solids, boxes, interiorBoxes, lights, navOpen, shell, glass: GLASS, glassBlue: GLASS_BLUE, group: null, tris: 0, draws: 0 };
  let building = null, scenesP = null;
  const startPlanes = () => (scenesP ??= loadScenes().catch((e) => { console.warn('[niswonger-interior] aircraft:', e); return []; }));
  const NOPROBE = new Set([GLASS, GLASS_BLUE]);
  const mark = (m) => {
    if (!m.isMesh) return;
    // polish: no sun shadows either: the roof shell is collider-only, so the sun map let the outside reach in and drew
    // grainy dark streaks (trusses, tails) over the floor and walls by day (gone at night; not haze, not AO)
    m.castShadow = false; m.receiveShadow = false;
    const mm = m.material;
    if (mm && !NOPROBE.has(mm) && !/light|screen|pool/.test(mm.name || '')) mm.userData.interior = true;
  };
  out.interior = {
    anchor: [-1305, 1222], radius: 120, show: 8, see: 70,
    entrances: [[-1331, 1194.5, baseY + 1.5], [-1329.5, 1207.5, T + 4], [-1323, 1212, T + 4], [-1301, 1212, T + 10]],
    // warm (hotspots.js): start the aircraft fetch, paint the canvases one per slice, then make the materials
    warm: [startPlanes, ...TEXW, () => Object.values(M)],
    // sliced build: ~3 ms a frame (+ one step); one build only (re-entry gets the same promise). perf: the merged buffers become meshes
    // in the slices too (premesh), and the aircraft are baked in slices once their GLBs are in (usually during the plan;
    // at most 5 s is waited, after that they are baked off the build, 4 ms a frame, and added when done).
    build: () => (building ??= (async () => {
      const sp = startPlanes();
      const K = createInterior({ baseY, materials: M, meshOnly: true, name });
      const bufs = trackBufs(K);
      await runPlan((function* () { yield* plan(K, true); yield* premesh(bufs); })(), 3);
      const scenes = await Promise.race([sp, new Promise((ok) => setTimeout(() => ok(null), 5000))]);
      const planes = scenes ? await runPlan(planeMeshes(scenes), 3) : null;
      const { tris } = K.finish();
      K.group.traverse(mark);
      out.group = K.group; out.tris = tris; out.draws = K.group.children.length; K.group.userData.tris = tris;
      const addPlanes = (ms) => {
        if (!ms || !ms.length) return;
        let t = 0;
        for (const m of ms) { mark(m); K.group.add(m); t += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }
        out.tris = tris + Math.round(t); out.draws = K.group.children.length; K.group.userData.tris = out.tris;
      };
      if (planes) addPlanes(planes);
      else sp.then((sc) => sliced(planeMeshes(sc), 4)).then(addPlanes).catch((e) => console.warn('[niswonger-interior] aircraft:', e));
      return { group: K.group };
    })()),
  };
  // polish: the glass-block glazing follows the time of day (as aquatic-interior.js todPump): sky light by day, a warm glow at
  // sunset, dark blue-grey glass at night (albedo down too, so the room's lights don't paint the panes pale)
  let lastTod = '';
  out.update = () => {
    const t = currentTod(); if (t === lastTod || !out.group) return; lastTod = t;
    const m = M.gblock, day = t === 'night' ? 0.03 : t === 'sunset' ? 0.6 : t === 'overcast' ? 0.75 : t === 'morning' ? 0.85 : 0.95;
    m.emissive.set(t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : 0xdfe9f2); m.emissiveIntensity = day; m.color.set(t === 'night' ? 0x3a4450 : 0xffffff);
  };
  out.isShown = () => !!(out.group && out.group.visible && out.group.parent);
  out.noGrass = [r(-1331.1, 1189, -1326, 1200), r(-1329.5, 1200, -1287, 1212), r(-1316.5, 1212.2, -1287, 1245.8)];
  return out;
}
