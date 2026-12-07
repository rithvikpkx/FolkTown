// Krannert Building: walk-in ground floor, the Building Commons "Krannert Drawing Room" (room 105) behind the north (State
// Street) entrance (team alt/academic-eng; krannert.js itself is the alt/academic-core hero module). Lazy interior
// (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): krannertInterior() runs plan() once on a DRY interior
// kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on a MESH-ONLY kit
// with the real materials the first time the camera comes near. plan() is deterministic. Frame: world metres (kit origin
// 0,0, yaw 0, baseY 0), so local = world = krannert.js coordinates.
// Layout: Purdue FMS floor plan KRAN, floor 1 (the State Street level; read-only reference, never copied into the repo),
// registered at scale 1, no rotation: world x = plan x + 234.87, world z = 424.89 - plan y (entrance centre on the canopy
// axis, north wall on krannert.js ZN; the plan's west, east, tower and south faces land within 0.6 m of the module). Rooms,
// walls, doors and glazing follow the plan: the 1H02 vestibule with two door pairs, the open 105 Commons (x 261..296.9, the
// full depth of the slab) round the central island (105B and 105A glass rooms between three pairs of back-to-back booth
// niches, maple end pillars with counters), the solid block in the lobby, rooms 116 / 117 (closed), the 1H01 corridor
// opening, the 1S01 stair-tower doors in the east wall, and the 1S05 spiral stair in the south-west corner climbing 270
// degrees to the floor-2 (Parrish Library) landing. Finishes from the 2019 OfficeWorks photos
// (reference/alt/krannert/interior/): terrazzo, swirl carpet with blue runners, black window band over the window bars, the
// teal currency mural behind the white helical stair round a pebble planter, the blue wall and circle-lattice screen, blue
// LED fascia, starburst tubs, blue sectionals and booths, the quartz bar, the Purdue screen.
import { CanvasTexture, Color, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, Shape, ShapeGeometry, SRGBColorSpace, Vector2 } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';

// ---------------------------------------------------------------- plan (world metres; x east, z south)
// north facade: outer face ZW (krannert.js ZN), window glass ZG, door glass ZD, inner face ZI, black band edge ZB
const ZW = 383.4, ZG = 383.55, ZD = 383.65, ZI = 383.75, ZB = 385.0;
// south facade (krannert.js ZS 405.1): window glass ZSG, door glass ZSD (krannert.js, closed), inner face ZSI, band edge ZSB
const ZSG = 404.95, ZSD = 404.85, ZSI = 404.8, ZSB = 403.6;
// heights: floor, tile ceiling, window band, landing level, slab, upper ceiling
const FL = 0.02, CE = 3.7, CB = 3.95, L2 = 5.4, ST = 0.35, CE2 = 8.9;
// 105 Commons: west face XW0, 116 / 117 east face XV, east face XEI (z ZEN..ZES, the 1S01 tower) and XEC at the corners
const XW0 = 261.0, XV = 265.26, XEI = 296.25, XEC = 296.92, ZEN = 387.24, ZES = 401.15;
// 116 / 117 block: east face XV to z ZJ1, jog to XJ, to z ZJ2, then the west face XW0 southward
const ZJ1 = 391.32, XJ = 264.57, ZJ2 = 392.4;
// 1H01 main corridor: opening in the west face (z HZ0..HZ1), corridor stub to x HX0
const HZ0 = 395.0, HZ1 = 398.6, HX0 = 257.6;
// 1H02 vestibule (x XV..VX1, z ZI..VZ) and its outer / inner door pairs
const VX1 = 270.83, VZ = 386.92, DP = [[265.83, 267.5], [268.62, 270.29]];
// solid block in the open floor (no room on the plan; donor wall on its north face)
const BK = [266.54, 393.43, 269.59, 394.94];
// island: x IX0..IX1, end pillars to z IZN / IZS, north / south faces (outer planes FN / FS, 0.1 thick), niches recess to
// NBN / NBS; rooms [x0, x1, plaque]
const IX0 = 273.61, IX1 = 291.8, IZN = 391.47, IZS = 396.92, FN = 391.72, FS = 396.66, NBN = 393.49, NBS = 394.9;
const FNi = FN + 0.1, FSi = FS - 0.08;
const NICHE = [[274.1, 276.66], [281.42, 283.97], [288.73, 291.29]];
const ROOMS = [[276.86, 281.22, 1], [284.18, 288.53, 0]]; // 105B, 105A
// stair void (x XW0..VX, z VZ0..ZSI, open to CE2) and the landing stub at L2 (z SZ0..VZ0)
const VX = 268.15, VZ0 = 398.3, SZ0 = 396.4;
// spiral stair 1S05: centre, radii; bottom tread at angle A0 (x east, z south), climbing clockwise on plan (angle falling)
// through 270 degrees to the top at A0 - TD, under the floor-2 landing quadrant
const SCX = 264.2, SCZ = 401.0, RI = 1.35, RO = 2.65, NS = 26, A0 = (223 * Math.PI) / 180, TD = 1.5 * Math.PI, DT = TD / NS, SH = (L2 - FL) / NS;
const yAt = (t) => FL + ((L2 - FL) * t) / TD; // t = A0 - angle
const ang = (t) => A0 - t;
const pt = (r, t) => [SCX + r * Math.cos(ang(t)), SCZ + r * Math.sin(ang(t))];
// north wall openings (krannert.js buildNear ground ops) and piers
const GRL = [271.5, 274.7];
const WIN = [[277.75, 282.25], [283.15, 287.65], [288.55, 293.05]];
const PIERS = [[274.78, 275.92], [282.25, 283.15], [287.65, 288.55]];
// south wall: windows (1.0..3.9), the former door bay and the courtyard door (krannert.js doors, closed), piers, deep pier
const SWIN = [[270.25, 274.75], [284.85, 289.35], [292.15, 296.65]];
const SBAY = [279.2, 282.0], SDOOR = [265.4, 267.4];
const SPIERS = [[274.78, 275.92], [282.08, 283.25], [289.39, 290.56]];
const DPIER = [267.46, 402.09, 268.61];
// sign atlas regions [u0, v0, u1, v1]: Purdue screen, posters, team slide, room plaques (105A, 105B, 116, 117)
const T_PURDUE = [0, 0.4375, 1, 1], T_DANIELS = [0, 0, 0.25, 0.4375], T_DRAW = [0.25, 0, 0.5, 0.4375], T_SLIDE = [0.5, 46 / 512, 1, 0.4375];
const PLQ = (k) => [(256 + 64 * k) / 512, 0, (320 + 64 * k) / 512, 42 / 512];

const c3 = (h) => new Color(h).toArray();
const WH = c3(0xeeeeea), BLU = c3(0x2a5bb3), NAV = c3(0x1c2a4c), GRY = c3(0x8e9194), PIER = c3(0xd9d9d5), BLK = c3(0x121315);
const QZ = c3(0xf3f1ec), TEAL = c3(0x63b7d6), ORG = c3(0xd2602a), LIME = c3(0xa8c834), FBL = c3(0x4079c8), FBD = c3(0x3064b2);
const SEAM = c3(0x22467f);
const GRN = c3(0x5f9a4a), STEEL = c3(0xbfc3c7), DST = c3(0x3a3d41), RIM = c3(0xdcd9d2), MAT = c3(0x3a3c40);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** quad with an outward normal (flips the winding when needed); col: vertex colour for coloured buckets */
const qn = (B, a, b, c, d, n, uvs, col) => {
  if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) B.q(a, b, c, d, 1, 1, uvs, col);
  else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col);
};
/** triangle with an outward normal */
const tn = (B, a, b, c, n, ua = [0, 0], ub = [0, 0], uc = [0, 0], col) => {
  if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) B.tri(a, b, c, ua, ub, uc, col); else B.tri(a, c, b, ua, uc, ub, col);
};
/** axis-plane quad: axis 'x' (plane x=c, u=z), 'z' (plane z=c, u=x), 'y' (plane y=c, u=x, v=z); n = +-1 along the axis */
function aq(B, axis, c, u0, u1, v0, v1, n, uvs, col) {
  const P = axis === 'x' ? (u, v) => [c, v, u] : axis === 'z' ? (u, v) => [u, v, c] : (u, v) => [u, c, v];
  const N = axis === 'x' ? [n, 0, 0] : axis === 'z' ? [0, 0, n] : [0, n, 0];
  qn(B, P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), N, uvs || [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], col);
}
/** axis-plane wall u0..u1 x v0..v1 split round rectangular holes [hu0, hv0, hu1, hv1] */
function wallRect(B, axis, c, u0, u1, v0, v1, holes, n, col) {
  const us = [...new Set([u0, u1, ...holes.flatMap((h) => [h[0], h[2]]).filter((v) => v > u0 && v < u1)])].sort((a, b) => a - b);
  const vs = [...new Set([v0, v1, ...holes.flatMap((h) => [h[1], h[3]]).filter((v) => v > v0 && v < v1)])].sort((a, b) => a - b);
  const open = (u, v) => holes.some((h) => u > h[0] && u < h[2] && v > h[1] && v < h[3]);
  for (let j = 0; j + 1 < vs.length; j++) {
    let i = 0;
    while (i + 1 < us.length) {
      const vc = (vs[j] + vs[j + 1]) / 2;
      if (open((us[i] + us[i + 1]) / 2, vc)) { i++; continue; }
      let k = i + 1;
      while (k + 1 < us.length && !open((us[k] + us[k + 1]) / 2, vc)) k++;
      aq(B, axis, c, us[i], us[k], vs[j], vs[j + 1], n, undefined, col);
      i = k;
    }
  }
}
/** vertical cylinder (n sides) r over y0..y1, optional top cap; inward = faces point at the axis */
function cyl(B, cx, cz, r, y0, y1, n, col, { top = true, inward = false } = {}) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2, s = inward ? -1 : 1;
    const p = (a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    qn(B, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [s * Math.cos(am), 0, s * Math.sin(am)], undefined, col);
    if (top) tn(B, [cx, y1, cz], p(a0, y1), p(a1, y1), [0, 1, 0], [0, 0], [0, 0], [0, 0], col);
  }
}
const ring = (cx, cz, r, n = 12) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cz + Math.sin((i / n) * Math.PI * 2) * r]);
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** local (lx, lz) of an object at (cx, cz) with kit yaw ry -> world [x, z] (interior-kit box convention) */
const L = (cx, cz, ry, lx, lz) => [cx + lx * Math.cos(ry) + lz * Math.sin(ry), cz - lx * Math.sin(ry) + lz * Math.cos(ry)];
/** kit yaw for furniture whose front (local -z) faces world direction (dx, dz) */
const face = (dx, dz) => Math.atan2(-dx, -dz);

// ---------------------------------------------------------------- materials (build only: no textures load before)
// world: a generator that yields after every paint step (a canvas, or part of one), so the loader's warm list paints them
// one per slice ahead of the build (same order, same shared rng, so the same pixels); build() runs whatever is left in one
// go. Budget (V-INT-022/023): six interior-specific texture sources, none over 1024 px, no step over ~4 ms here. The four
// unrepeated pictures (sign, donor wall, mural, starburst) share one atlas (clones with their own offset / repeat), the
// blue runner is the carpet tinted, the planter pebbles are the terrazzo tinted, the sectional fabric is the upholstery print.
function* materialSteps() {
  const R = rng(4351);
  const rep = (t, x, y = x) => { t.repeat.set(x, y); return t; };
  /** a canvas painted over several steps; tex() wraps it the way canvasTex does */
  const sheet = (w, h) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const tex = (repeat = true) => { const t = new CanvasTexture(cv); if (repeat) t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; return t; };
    return { g: cv.getContext('2d'), w, h, tex };
  };
  /** clone sharing the Source (one canvas, one upload); Texture.copy bumps source.version, put it back */
  const clone = (t) => { const v = t.source.version, c = t.clone(); c.source.version = v; return c; };
  // carpet: blue-grey field with navy curling swirls (photos 4351 / 4374; 512 px = 3 m), in three steps
  const cp = sheet(512, 512);
  {
    const { g, w, h } = cp;
    g.fillStyle = '#7a8bab'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(50,62,92,0.14)' : 'rgba(205,214,230,0.16)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
    g.lineCap = 'round';
  }
  yield;
  const curls = (n) => {
    const { g, w, h } = cp;
    for (let k = 0; k < n; k++) {
      const cx = R() * w, cy = R() * h, r0 = 4 + R() * 9, turns = 1.2 + R() * 1.3, a0 = R() * Math.PI * 2, dir = R() < 0.5 ? 1 : -1;
      g.strokeStyle = R() < 0.7 ? 'rgba(40,52,82,0.55)' : 'rgba(70,84,112,0.45)'; g.lineWidth = 1.1 + R() * 0.9;
      g.beginPath();
      for (let s = 0; s <= 40; s++) { const t = s / 40, a = a0 + dir * t * turns * Math.PI * 2, r = r0 * (1 - 0.75 * t); const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (s) g.lineTo(x, y); else g.moveTo(x, y); }
      // tail leaving the curl
      let x = cx + Math.cos(a0) * r0, y = cy + Math.sin(a0) * r0, a = a0 + dir * Math.PI / 2;
      g.moveTo(x, y); for (let s = 0; s < 6; s++) { a += (R() - 0.5) * 0.8; x += Math.cos(a) * 5; y += Math.sin(a) * 5; g.lineTo(x, y); }
      g.stroke();
    }
  };
  curls(160);
  yield;
  curls(160);
  const carpet = cp.tex();
  yield;
  // printed upholstery (grey, tinted by vertex colour), 0.5 m tile. Density pass: a heathered weave of long horizontal
  // light / dark dashes with channel seams every 0.125 m (photo 4374), so the print still reads as texture at 10 m+,
  // over the small diamonds and dots of the first polish
  const print = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.20)' : 'rgba(255,255,255,0.55)'; g.fillRect(R() * w, R() * h, 5 + R() * 16, 1.6 + R() * 1.4); }
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) {
      const ox = (y / 32) % 2 ? 16 : 0, px = x + ox + 8, py = y + 8;
      g.fillStyle = 'rgba(0,0,0,0.30)'; g.beginPath(); g.moveTo(px, py - 5); g.lineTo(px + 5, py); g.lineTo(px, py + 5); g.lineTo(px - 5, py); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(px, py, 1.8, 0, Math.PI * 2); g.fill();
    }
    for (let y = 0; y < h; y += 64) { g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(0, y + 3, w, 2); }
  });
  yield;
  // picture atlas, 1024 x 768 (canvas px, y down): sign 0,0 512x512 | mural 512,0 512x512 (drawn 512 x 640, squeezed 0.8 so
  // the texel aspect matches the 6.8 x 8.9 m wall) | donor 0,512 512x256 | starburst 512,512 256x256 (1 m) | free 768,512
  const AT = sheet(1024, 768);
  const cell = (x, y, w, h, sy, draw) => { const { g } = AT; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.scale(1, sy); draw(g, w, h / sy); g.restore(); };
  /** atlas clone showing cell (x, y, w, h) over uv 0..1 (canvas textures are flipY: v = 1 is canvas row 0) */
  const atl = (x, y, w, h) => { const t = clone(AT.t); t.repeat.set(w / AT.w, h / AT.h); t.offset.set(x / AT.w, 1 - (y + h) / AT.h); return t; };
  // sign: Purdue screen (top 288 rows), Daniels poster, Drawing Room poster, team-room slide, room-number plaques (bottom row)
  cell(0, 0, 512, 512, 1, (g) => {
    g.fillStyle = '#0d0e10'; g.fillRect(0, 0, 512, 288);
    const gr = g.createLinearGradient(0, 0, 512, 288); gr.addColorStop(0, 'rgba(207,185,145,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 288);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#cfb991'; g.font = 'bold 92px Georgia, serif'; g.fillText('PURDUE', 256, 110);
    g.fillStyle = '#ffffff'; g.font = '600 24px Helvetica, Arial, sans-serif'; g.fillText('Mitchell E. Daniels, Jr. School of Business', 256, 185);
    g.fillStyle = '#cfb991'; g.fillRect(156, 210, 200, 4);
    // Daniels poster (x 0..128)
    g.fillStyle = '#c9d3dc'; g.fillRect(0, 288, 128, 224);
    g.fillStyle = '#3a4250'; g.beginPath(); g.ellipse(64, 352, 18, 22, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1d2a44'; g.beginPath(); g.moveTo(26, 470); g.quadraticCurveTo(64, 360, 102, 470); g.fill();
    g.fillStyle = '#000000'; g.fillRect(0, 470, 128, 42); g.fillStyle = '#cfb991'; g.font = 'bold 15px Helvetica, Arial, sans-serif'; g.fillText('DANIELS', 64, 490);
    // Drawing Room poster (x 128..256)
    g.fillStyle = '#f4f3ef'; g.fillRect(128, 288, 128, 224); g.fillStyle = '#cfb991'; g.fillRect(140, 300, 104, 6);
    g.fillStyle = '#16171a'; g.font = 'bold 19px Georgia, serif'; g.fillText('Krannert', 192, 350); g.fillText('Drawing', 192, 378); g.fillText('Room', 192, 406);
    g.font = '11px Helvetica, Arial, sans-serif'; g.fillText('PURDUE BUSINESS', 192, 470);
    // team-room slide (x 256..512)
    g.fillStyle = '#1e3f7a'; g.fillRect(256, 288, 256, 178); g.fillStyle = '#ffffff';
    g.font = 'bold 20px Helvetica, Arial, sans-serif'; g.fillText('Team Project', 384, 322);
    for (let i = 0; i < 5; i++) g.fillRect(290, 346 + i * 22, 140 + ((i * 37) % 50), 6);
    // room-number plaques (x 256 + 64k, y 470..512): plan room numbers only, no occupant names
    ['105A', '105B', '116', '117'].forEach((t, k) => {
      const x = 256 + 64 * k;
      g.fillStyle = '#cfb991'; g.fillRect(x + 1, 471, 62, 40);
      g.fillStyle = '#1a1c20'; g.fillRect(x + 4, 474, 56, 34);
      g.fillStyle = '#ffffff'; g.font = 'bold 20px Helvetica, Arial, sans-serif'; g.fillText(t, x + 32, 492);
    });
  });
  yield;
  // donor wall: navy panel, gold title, rows of names (512 x 256 = 3.9 m x 1.95 m)
  cell(0, 512, 512, 256, 1, (g, w, h) => {
    g.fillStyle = '#16233f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#cfb991'; g.fillRect(24, 22, w - 48, 3); g.fillRect(24, 64, w - 48, 1.5);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 24px Georgia, serif'; g.fillText('THE KRANNERT DRAWING ROOM', w / 2, 44);
    g.font = '600 10px Helvetica, Arial, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.85)';
    const N = ['Krannert', 'Daniels', 'Rawls', 'Jerry S. Rawls', 'Class of 1975', 'Class of 1988', 'Ross', 'Young', 'Mitchell', 'Purdue Research Foundation', 'Mackey', 'Lilly Endowment', 'Hockema', 'Boilermaker Fund', 'Elliott', 'Dauch', 'Stewart', 'Hicks', 'Lambert', 'Mollenkopf'];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) g.fillText(N[(r * 4 + c * 3 + r) % N.length], 72 + c * 123, 90 + r * 22);
    g.fillStyle = '#cfb991'; g.fillRect(24, h - 22, w - 48, 2);
  });
  // starburst upholstery (tub chairs): 256 px = 1 m (box uv is metres, the biggest face 0.68 m), the old 0.625 m density
  cell(512, 512, 256, 256, 1, (g, w, h) => {
    g.fillStyle = '#2d5fae'; g.fillRect(0, 0, w, h);
    g.lineWidth = 1.6;
    for (let i = 0; i < 36; i++) {
      const x = R() * w, y = R() * h, r = (14 + R() * 24) / 1.6, col = ['#7fd0e6', '#f0f4f8', '#b9d94a', '#1b3f86'][i % 4];
      g.strokeStyle = col;
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
    }
  });
  yield;
  // mural: teal, double height, currency symbols (drawn 512 x 640 = 6.8 m x 8.9 m)
  cell(512, 0, 512, 512, 0.8, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1d4855'); gr.addColorStop(0.5, '#2b6670'); gr.addColorStop(1, '#183f4c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,220,215,0.12)'; g.lineWidth = 1.5;
    for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 18); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // only glyphs Georgia / Times carry: a fallback-font glyph (rupee, won, yuan, bitcoin) costs a ~45 ms font search
    const sy = ['$', '€', '£', '¥', '¢'];
    for (let i = 0; i < 34; i++) {
      const s = 40 + R() * 120; g.font = `600 ${s | 0}px Georgia, "Times New Roman", serif`;
      g.fillStyle = `rgba(${140 + (R() * 60) | 0},${200 + (R() * 40) | 0},${195 + (R() * 40) | 0},${0.18 + R() * 0.3})`;
      g.fillText(sy[(R() * sy.length) | 0], R() * w, R() * h);
    }
    g.fillStyle = 'rgba(210,240,235,0.10)'; g.beginPath(); g.ellipse(360, 330, 70, 95, 0, 0, Math.PI * 2); g.fill(); g.fillRect(270, 420, 180, 220);
  });
  AT.t = AT.tex(false);
  const sign = atl(0, 0, 512, 512), mural = atl(512, 0, 512, 512), donor = atl(0, 512, 512, 256), star = atl(512, 512, 256, 256);
  yield;
  // ceiling tile: 2 x 2 tiles of 0.6 m (256 px = 1.2 m)
  const tile = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#efeeea'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { g.fillStyle = 'rgba(120,118,110,0.10)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
    g.fillStyle = '#cfcdc6'; g.fillRect(0, 0, w, 3); g.fillRect(0, h / 2 - 1, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w / 2 - 1, 0, 3, h);
  });
  // circle lattice (alpha): overlapping rings, 0.45 m tile
  const lattice = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 7;
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) { g.beginPath(); g.arc(x, y, w * 0.42, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.18, 0, Math.PI * 2); g.stroke();
  });
  yield;
  // terrazzo: polished cream matrix with fine tan/white/grey chips (photo 4351; 512 px = 2 m), in two steps
  const tz = sheet(512, 512);
  const C = ['#c9b99c', '#f6f2e8', '#a99a82', '#bfae90', '#d8ccb4', '#8a7f70', '#efe6d4'];
  const chips = (n) => { const { g, w, h } = tz; for (let i = 0; i < n; i++) { g.fillStyle = C[(R() * (R() < 0.04 ? 7 : 5)) | 0]; const s = 1 + R() * R() * 3.2; g.fillRect(R() * w, R() * h, s, s * (0.6 + R() * 0.8)); } };
  {
    const { g, w, h } = tz;
    g.fillStyle = '#ede7dd'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,250,238,0.10)' : 'rgba(190,176,150,0.08)'; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 70, 20 + R() * 50, R() * 3, 0, Math.PI * 2); g.fill(); }
    chips(4500);
  }
  yield;
  chips(4500);
  const terr = tz.tex();
  yield;
  rep(terr, 1 / 2);
  const maple = rep(tex('hotspots/academic-eng/maple.jpg'), 0.8);
  rep(print, 2);
  rep(carpet, 1 / 3); rep(tile, 1 / 1.2); rep(lattice, 1 / 0.45);
  // runner quads carry uv = metres / 4 along, 0..1 across the 1.5 m strip: the carpet's 3 m tile at the same scale
  const band = rep(clone(carpet), 4 / 3, 1.5 / 3);
  // pebbles: the terrazzo at 1 m (chips 2..12 mm), tinted mid-grey
  const pebble = rep(clone(terr), 1);
  const M = {
    terr: std({ map: terr, roughness: 0.22, envMapIntensity: 0.25, emissive: 0x26221d }),
    carpet: std({ map: carpet, color: 0xc8d4ec, roughness: 1 }), // cool tint: the warm cans grey the field otherwise
    band: std({ map: band, color: 0x4d8ef0, roughness: 1 }),
    tile: std({ map: tile, roughness: 0.9, emissive: 0x38342d }),
    vc: std({ vertexColors: true, roughness: 0.85, emissive: 0x1c1915 }),
    // bright room finishes behind the team-room glass (same program as vc: only the emissive colour differs)
    vcE: std({ vertexColors: true, roughness: 0.85, emissive: 0x5e5b55 }),
    print: std({ vertexColors: true, map: print, roughness: 0.95, emissive: 0x0c0a08 }),
    donor: std({ map: donor, emissiveMap: donor, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5 }),
    vcS: std({ vertexColors: true, roughness: 0.35, metalness: 0.6 }),
    fab: std({ vertexColors: true, map: print, roughness: 0.95, emissive: 0x080808 }),
    star: std({ map: star, roughness: 0.95 }),
    mural: std({ map: mural, emissiveMap: mural, emissive: 0xffffff, emissiveIntensity: 0.14, roughness: 0.55 }),
    wood: std({ map: maple, color: 0xffd6a0, roughness: 0.5, emissive: 0x1a0d04 }),
    light: new MeshStandardMaterial({ name: 'kran_int_light', color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 2.0, roughness: 0.4 }),
    shade: std({ color: 0xf4f2ee, emissive: 0xfff1dc, emissiveIntensity: 0.55, roughness: 0.8 }),
    led: new MeshStandardMaterial({ name: 'kran_int_led', color: 0x2a5cff, emissive: 0x3a6cff, emissiveIntensity: 1.6, roughness: 0.5 }),
    glass: clearArchGlassMaterial({ name: 'kran_int_glass' }),
    frost: std({ color: 0xf2f4f5, transparent: true, opacity: 0.42, roughness: 0.3, depthWrite: false }),
    lattice: std({ map: lattice, alphaTest: 0.5, color: 0xf0f0ee, metalness: 0.3, roughness: 0.45 }),
    sign: std({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.5 }),
    pebble: std({ map: pebble, color: 0x8f8c86, roughness: 0.9 }),
  };
  for (const [k, m] of Object.entries(M)) { if (!m.name) m.name = 'kran_int_' + k; if (k !== 'glass' && k !== 'light' && k !== 'frost') m.userData.interior = true; }
  return M;
}

/**
 * @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior }
 */
export function krannertInterior() {
  const o = { origin: [0, 0], yaw: 0, name: 'krannert_interior', surface: 'concrete', baseY: 0 };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, true)); // world: unsliced (colliders now)
  const res = D.finish();
  // world: the canvases paint one per warm slice while the camera approaches (hotspots.js warmList), the plan runs in
  // ~6 ms slices (kit runPlan); a second build() call shares the first
  let steps = null, warmM = null, building = null;
  const step = () => { if (warmM) return; steps ??= materialSteps(); const r = steps.next(); if (r.done) warmM = r.value; };
  const interior = {
    anchor: [279, 394], radius: 120, show: 40,
    entrances: [[268.05, 383.0, 1.2], [285.4, 383.0, 1.2], [280.6, 405.4, 1.2], [272.5, 405.4, 1.2]],
    warm: Array.from({ length: 12 }, () => step),
    build: () => (building ??= (async () => {
      while (!warmM) step();
      const materialsReady = warmM;
      const K = createInterior({ ...o, meshOnly: true, materials: materialsReady });
      await runPlan(plan(K, false), 4);
      const { tris } = K.finish();
      K.group.userData.tris = tris;
      K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // no sun shadow inside (collider-only shell)
      interior.built = K.group;
      return { group: K.group };
    })()),
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior };
}

function* plan(K, dry) { // world: generator (kit runPlan)
  const COLK = new Set(['vc', 'vcE', 'vcS', 'fab', 'print']);
  const B = (k) => K.buf(k, COLK.has(k));
  const cc = (k, col) => (COLK.has(k) ? col || WH : undefined);
  const Q = (k, axis, c, u0, u1, v0, v1, n, col, uvs) => { if (!dry) aq(B(k), axis, c, u0, u1, v0, v1, n, uvs, cc(k, col)); };
  const QN = (k, a, b, c, d, n, col, uvs) => { if (!dry) qn(B(k), a, b, c, d, n, uvs, cc(k, col)); };
  const fx = (x0, y0, z0, x1, y1, z1, k, col) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, cc(k, col)); };
  const rb = (cx, cy, cz, sx, sy, sz, ry, k, col) => { if (!dry) K.box(B(k), cx, cy, cz, sx, sy, sz, ry, cc(k, col)); };
  const beam = (k, p, q, w, col) => { if (!dry) K.beam(B(k), p, q, w, cc(k, col)); };
  const CY = (k, cx, cz, r, y0, y1, n, col, op) => { if (!dry) cyl(B(k), cx, cz, r, y0, y1, n, cc(k, col), op); };
  const hit = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(rect(x0, z0, x1, z1), y0, y1, { surface: 'concrete', ...op });
  const hitP = (poly, y0, y1, op = {}) => K.collide(poly, y0, y1, { surface: 'concrete', ...op });
  /** collider of a yawed box (centre cx, cz; size sx, sz) */
  const hitR = (cx, cz, sx, sz, ry, y0, y1, op = {}) => hitP([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => L(cx, cz, ry, (a * sx) / 2, (b * sz) / 2)), y0, y1, op);
  const fl = { noNav: true };
  const dl = (x, z, y, r = 0.12) => { if (dry) return; const Lt = B('light'); for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; tn(Lt, [x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, -1, 0]); } };
  /** texture-region quad (reg [u0, v0, u1, v1]) that reads unmirrored from the front: u runs right-to-left on -z / +x faces */
  const SQ = (k, axis, c, u0, u1, v0, v1, n, reg = [0, 0, 1, 1]) => {
    const [a, b, e, d] = reg, flip = (axis === 'z' && n < 0) || (axis === 'x' && n > 0);
    Q(k, axis, c, u0, u1, v0, v1, n, null, flip ? [[e, b], [a, b], [a, d], [e, d]] : [[a, b], [e, b], [e, d], [a, d]]);
  };
  /** axis-aligned box given along a wall: plane coordinate c0..c1 on `axis`, u0..u1 along the wall */
  const fxA = (axis, c0, c1, u0, u1, y0, y1, k, col) => (axis === 'x' ? fx(Math.min(c0, c1), y0, u0, Math.max(c0, c1), y1, u1, k, col) : fx(u0, y0, Math.min(c0, c1), u1, y1, Math.max(c0, c1), k, col));
  /** closed door leaf on the wall plane axis = c (facing n), u0..u1 along it: leaf, dark frame, lever */
  const shut = (axis, c, u0, u1, n, k = 'wood', col, y0 = FL, h = 2.25) => {
    const d = c + n * 0.02;
    Q(k, axis, d, u0, u1, y0, y0 + h, n, col);
    fxA(axis, c, d + n * 0.01, u0 - 0.07, u0, y0, y0 + h + 0.07, 'vc', DST); fxA(axis, c, d + n * 0.01, u1, u1 + 0.07, y0, y0 + h + 0.07, 'vc', DST);
    fxA(axis, c, d + n * 0.01, u0, u1, y0 + h, y0 + h + 0.07, 'vc', DST);
    fxA(axis, d, d + n * 0.06, u1 - 0.2, u1 - 0.08, y0 + 1.0, y0 + 1.04, 'vcS', STEEL);
  };
  const shut2 = (axis, c, u0, u1, n, k, col, y0, h) => { const m = (u0 + u1) / 2; shut(axis, c, u0, m - 0.005, n, k, col, y0, h); shut(axis, c, m + 0.005, u1, n, k, col, y0, h); };
  /** reveals of the holes [a, v0, b, v1] in a z wall, from the inner face zi to the plane zo(hole) */
  const revealsZ = (holes, zi, zo) => {
    if (dry) return;
    const V = B('vc');
    for (const h of holes) {
      const [a, v0, b, v1] = h, z0 = zo(h), y0 = Math.max(FL, v0);
      qn(V, [a, y0, z0], [a, y0, zi], [a, v1, zi], [a, v1, z0], [1, 0, 0], undefined, WH);
      qn(V, [b, y0, z0], [b, y0, zi], [b, v1, zi], [b, v1, z0], [-1, 0, 0], undefined, WH);
      qn(V, [a, v1, z0], [b, v1, z0], [b, v1, zi], [a, v1, zi], [0, -1, 0], undefined, WH);
      if (y0 > FL + 0.01) qn(V, [a, y0, z0], [b, y0, z0], [b, y0, zi], [a, y0, zi], [0, 1, 0], undefined, WH);
    }
  };
  /** glass door pair in a storefront at z (a..b), both leaves swung open 90 degrees toward d (+-1 in z); transom, frame */
  const doorPair = (z, a, b, d) => {
    const w = (b - a) / 2, z1 = z + d * w, za = Math.min(z, z1), zb = Math.max(z, z1);
    if (!dry) {
      const G = B('glass');
      for (const x of [a + 0.05, b - 0.05]) aq(G, 'x', x, za, zb, FL + 0.08, 2.32, 1);
      aq(G, 'z', z, a, b, 2.46, 3.85, 1); // transom
    }
    for (const x of [a, b - 0.05]) fx(x, FL, z - 0.04, x + 0.05, 3.9, z + 0.04, 'vcS', STEEL);
    fx(a, 2.4, z - 0.04, b, 2.46, z + 0.04, 'vcS', STEEL); fx(a, 3.85, z - 0.04, b, 3.9, z + 0.04, 'vcS', STEEL);
    for (const x of [a + 0.05, b - 0.05]) {
      fx(x - 0.03, FL, Math.min(z1, z1 - d * 0.06), x + 0.03, 2.4, Math.max(z1, z1 - d * 0.06), 'vcS', STEEL); // free stile
      fx(x - 0.03, 2.32, za, x + 0.03, 2.4, zb, 'vcS', STEEL); fx(x - 0.03, FL, za, x + 0.03, FL + 0.1, zb, 'vcS', STEEL);
      beam('vcS', [x + (x < (a + b) / 2 ? 0.06 : -0.06), 0.95, z + d * w * 0.8], [x + (x < (a + b) / 2 ? 0.06 : -0.06), 1.55, z + d * w * 0.8], 0.03, STEEL);
      hit(x - 0.04, za, x + 0.04, zb, 0, 2.4); // open leaf
    }
  };
  const stool = (x, z, ry, h = 0.75) => {
    rb(x, h, z, 0.38, 0.05, 0.36, ry, 'vc', TEAL);
    const bk = L(x, z, ry, 0, 0.17); rb(bk[0], h + 0.2, bk[1], 0.36, 0.34, 0.04, ry, 'vc', TEAL);
    beam('vcS', [x, FL, z], [x, h - 0.03, z], 0.05, STEEL);
    rb(x, FL + 0.01, z, 0.4, 0.02, 0.4, ry, 'vcS', DST); rb(x, h - 0.45, z, 0.34, 0.02, 0.34, ry, 'vcS', STEEL);
  };
  /** chair whose front is local +z */
  const chair = (cx, cz, ry, col) => {
    rb(cx, 0.45, cz, 0.44, 0.06, 0.42, ry, 'vc', col); const bk = L(cx, cz, ry, 0, -0.2); rb(bk[0], 0.75, bk[1], 0.44, 0.5, 0.05, ry, 'vc', col);
    beam('vcS', [cx, FL, cz], [cx, 0.42, cz], 0.04, STEEL);
  };
  /** wall display facing -x on the plane x = xw, black bezel, glowing team-project slide */
  const wallScreen = (xw, z0, z1) => {
    fx(xw - 0.04, 1.3, z0, xw - 0.005, 2.05, z1, 'vc', BLK);
    SQ('sign', 'x', xw - 0.042, z0 + 0.04, z1 - 0.04, 1.34, 2.01, -1, T_SLIDE);
  };
  /** white drum pendant (lit underside) on a cable from the ceiling at yc */
  const pendant = (x, z, yc) => {
    CY('shade', x, z, 0.24, 2.12, 2.32, 12); Q('light', 'y', 2.118, x - 0.15, x + 0.15, z - 0.15, z + 0.15, -1);
    beam('vcS', [x, 2.32, z], [x, yc, z], 0.012, DST);
  };
  /** seat-height stools (front local -z) along a window counter a..b at z, facing ry */
  const counterStools = (a, b, z, ry) => { for (const f of [1 / 6, 1 / 2, 5 / 6]) stool(a + (b - a) * f, z, ry); };

  // ---------------------------------------------------------------- floors (+ the floor collider)
  // terrazzo: thresholds, vestibule, lobby (x < 273), corridor stub; carpet in the 105 Commons east of x 273
  Q('terr', 'y', FL, XV, 273.0, ZI, ZSI, 1);
  Q('terr', 'y', FL, XJ, XV, ZJ1, ZJ2, 1);
  Q('terr', 'y', FL, XW0, XV, ZJ2, ZSI, 1);
  Q('terr', 'y', FL, HX0, XW0, HZ0, HZ1, 1);
  for (const [a, b] of DP) Q('terr', 'y', FL, a, b, ZW, ZI, 1);
  Q('carpet', 'y', FL, 273.0, XEC, ZI, ZSI, 1);
  for (const [z0, z1] of [[389.7, 391.2], [397.4, 398.9]]) Q('band', 'y', FL + 0.004, 274.0, 291.4, z0, z1, 1, null, [[274.0 / 4, 0], [291.4 / 4, 0], [291.4 / 4, 1], [274.0 / 4, 1]]);
  Q('vc', 'y', FL + 0.005, XV + 0.25, VX1 - 0.25, ZI + 0.1, VZ - 0.2, 1, MAT); // walk-off mat in the vestibule
  hit(HX0, ZW, XEC, ZSI, -0.3, FL, fl);

  yield;
  // ---------------------------------------------------------------- north wall (inner face), reveals, glass, door pairs
  const holesN = [...DP.map(([a, b]) => [a, 0, b, 3.9]), [GRL[0], 0.25, GRL[1], 3.7], ...WIN.map(([a, b]) => [a, 1.0, b, 3.9])];
  if (!dry) {
    wallRect(B('vc'), 'z', ZI, XV, XEC, FL, CB, holesN, 1, WH);
    const G = B('glass');
    for (const [a, b] of WIN) aq(G, 'z', ZG, a, b, 1.0, 3.9, 1);
    aq(G, 'z', ZG, GRL[0], GRL[1], 0.25, 3.7, 1);
    aq(B('lattice'), 'z', 383.62, GRL[0], GRL[1], 0.25, 3.7, 1, [[0, 0], [GRL[1] - GRL[0], 0], [GRL[1] - GRL[0], 3.45], [0, 3.45]]);
  }
  revealsZ(holesN, ZI, (h) => (h[1] === 0 ? ZW : ZG - 0.02));
  for (const [a, b] of DP) { doorPair(ZD, a, b, 1); fx(a, FL, ZD - 0.04, b, 0.02, ZI, 'vcS', DST); } // outer pairs (1H02), sill
  for (const [a, b] of PIERS) { fx(a, FL, ZI, b, CB, 384.29, 'vc', PIER); hit(a, ZI, b, 384.29, 0, CB); }
  // window bars: grey base, quartz top, frosted dividers, drum lamp, linear pendant; stools at the outer two (photo 4351)
  WIN.forEach(([a, b], i) => {
    fx(a, FL, ZI, b, 1.02, 384.22, 'vc', GRY); fx(a, 1.02, ZI, b, 1.07, 384.3, 'vc', QZ);
    hit(a, ZI, b, 384.3, 0, 1.07);
    for (const f of [1 / 3, 2 / 3]) { const x = a + (b - a) * f; fx(x - 0.01, 1.07, ZI + 0.02, x + 0.01, 1.55, 384.2, 'frost'); }
    if (i !== 1) counterStools(a, b, 384.75, 0);
    const lx = a + 0.32; beam('vcS', [lx, 1.07, 384.0], [lx, 1.32, 384.0], 0.03, STEEL); CY('shade', lx, 384.0, 0.21, 1.32, 1.68, 10);
    fx(a + 0.25, 3.2, 385.85, b - 0.25, 3.26, 385.95, 'vc', WH); Q('light', 'y', 3.199, a + 0.28, b - 0.28, 385.86, 385.94, -1);
    for (const x of [a + 0.6, b - 0.6]) beam('vcS', [x, 3.26, 385.9], [x, CE, 385.9], 0.012, DST);
  });

  yield;
  // ---------------------------------------------------------------- 1H02 vestibule: inner storefront at VZ, east glass at VX1
  {
    const [[a0, b0], [a1, b1]] = DP, fixed = [[XV, a0], [b0, a1], [b1, VX1]];
    if (!dry) { const G = B('glass'); for (const [a, b] of fixed) aq(G, 'z', VZ, a, b, FL, CE, -1); aq(G, 'x', VX1, ZI, VZ, FL, CE, 1); aq(G, 'x', VX1, ZI, ZB, CE, CB, 1); }
    for (const [a, b] of DP) doorPair(VZ, a, b, 1);
    for (const x of [XV, VX1 - 0.05]) fx(x, FL, VZ - 0.04, x + 0.05, CE, VZ + 0.04, 'vcS', STEEL);
    for (const z of [ZI, VZ - 0.05]) fx(VX1 - 0.025, FL, z, VX1 + 0.025, CE, z + 0.05, 'vcS', STEEL);
    fx(VX1 - 0.025, FL, ZI, VX1 + 0.025, 0.1, VZ, 'vcS', STEEL); fx(VX1 - 0.025, 2.4, ZI, VX1 + 0.025, 2.45, VZ, 'vcS', STEEL);
    for (const [a, b] of fixed) { fx(a, FL, VZ - 0.04, b, 0.1, VZ + 0.04, 'vcS', STEEL); hit(a, VZ - 0.04, b, VZ + 0.04, 0, CE); }
    for (const [a, b] of DP) hit(a, VZ - 0.04, b, VZ + 0.04, 2.4, CE, fl);
    hit(VX1 - 0.04, ZI, VX1 + 0.04, VZ + 0.04, 0, CB);
  }

  yield;
  // ---------------------------------------------------------------- rooms 116 / 117 (closed), the blue wall, lattice screen
  Q('vc', 'x', XV, ZI, ZJ1, FL, CB, 1, WH);
  Q('vc', 'z', ZJ1, XJ, XV, FL, CE, 1, WH);
  Q('vc', 'x', XJ, ZJ1, ZJ2, FL, CE, 1, WH);
  Q('vc', 'z', ZJ2, XW0, XJ, FL, 3.4, 1, BLU); Q('vc', 'z', ZJ2, XW0, XJ, 3.4, CE, 1, NAV);
  Q('vc', 'x', XW0, ZJ2, HZ0, FL, 3.4, 1, BLU); Q('vc', 'x', XW0, ZJ2, HZ0, 3.4, CE, 1, NAV);
  hit(XW0, ZI, XV, ZJ1, 0, CB); hit(XW0, ZJ1, XJ, ZJ2, 0, CB);
  shut('x', XV, 389.0, 389.85, 1); shut('x', XV, 390.2, 391.1, 1);
  SQ('sign', 'x', XV + 0.012, 388.5, 388.82, 1.42, 1.63, 1, PLQ(2)); // 116
  SQ('sign', 'z', ZJ1 + 0.012, 264.75, 265.07, 1.42, 1.63, 1, PLQ(3)); // 117
  Q('lattice', 'x', 262.2, 392.7, 394.5, 0.3, 3.4, -1, null, [[0, 0], [1.8, 0], [1.8, 3.1], [0, 3.1]]);
  fx(262.17, 0.25, 392.65, 262.23, 3.45, 392.7, 'vcS', STEEL); fx(262.17, 0.25, 394.5, 262.23, 3.45, 394.55, 'vcS', STEEL);
  fx(262.17, 3.4, 392.65, 262.23, 3.45, 394.55, 'vcS', STEEL); fx(262.17, 0.25, 392.65, 262.23, 0.3, 394.55, 'vcS', STEEL);
  beam('vcS', [262.2, 3.45, 393.6], [262.2, CE, 393.6], 0.02, STEEL);
  hit(262.15, 392.65, 262.25, 394.55, 0, 3.45);

  yield;
  // ---------------------------------------------------------------- 1H01 corridor stub: lift, 1S02 door, corridor doors, poster
  Q('vc', 'z', HZ0, HX0, XW0, FL, CE, 1, WH); Q('vc', 'z', HZ1, HX0, XW0, FL, CE, -1, WH); Q('vc', 'x', HX0, HZ0, HZ1, FL, CE, 1, WH);
  Q('tile', 'y', CE, HX0, XW0, HZ0, HZ1, -1);
  shut2('x', HX0, 395.9, 397.7, 1, 'vcS', GRY, FL, 2.4);
  { const x0 = 258.1;
    fx(x0, FL, HZ0, x0 + 1.4, 2.55, HZ0 + 0.05, 'vcS', STEEL);
    Q('vcS', 'z', HZ0 + 0.055, x0 + 0.1, x0 + 0.69, FL, 2.4, 1, c3(0xa9adb1)); Q('vcS', 'z', HZ0 + 0.055, x0 + 0.71, x0 + 1.3, FL, 2.4, 1, c3(0xa9adb1));
    fx(x0 + 1.5, 1.0, HZ0, x0 + 1.6, 1.25, HZ0 + 0.03, 'vcS', STEEL);
  }
  SQ('sign', 'z', HZ0 + 0.03, 259.95, 260.75, 0.75, 2.15, 1, T_DANIELS); fx(259.91, 0.71, HZ0, 260.79, 2.19, HZ0 + 0.025, 'vcS', DST);
  shut('z', HZ1, 258.5, 259.45, -1, 'vcS', GRY); // 1S02
  dl(259.3, 396.8, CE - 0.005);

  yield;
  // ---------------------------------------------------------------- stair hall (1S05 void): mural, downstands, fascias, upper walls
  SQ('mural', 'x', XW0 + 0.01, HZ1, ZSI, FL, CE2, 1);
  Q('vc', 'x', XW0 + 0.01, VZ0, HZ1, CE, CE2, 1, WH);
  Q('vc', 'z', VZ0, XW0, VX, 3.4, CE, 1, NAV); Q('vc', 'y', 3.4, XW0, VX, VZ0 - 0.08, VZ0, -1, NAV);
  Q('vc', 'z', VZ0, XW0, VX, CE, L2, 1, WH);
  Q('vc', 'x', VX, VZ0, ZSB, 3.4, CE, -1, NAV); Q('vc', 'y', 3.4, VX, VX + 0.08, VZ0, ZSB, -1, NAV);
  Q('vc', 'x', VX, VZ0, ZSB, CE, L2, -1, WH); Q('vc', 'x', VX, ZSB, ZSI, CB, L2, -1, WH);
  Q('wood', 'x', VX - 0.01, VZ0, ZSI, L2, CE2, -1);
  for (let z = VZ0 + 1.2; z < ZSI - 0.2; z += 1.2) Q('vc', 'x', VX - 0.015, z - 0.012, z + 0.012, L2, CE2, -1, BLK);
  Q('wood', 'z', ZSI - 0.01, XW0, VX, CB, CE2, -1);
  for (let x = XW0 + 1.2; x < VX - 0.2; x += 1.2) Q('vc', 'z', ZSI - 0.015, x - 0.012, x + 0.012, CB, CE2, -1, BLK);
  Q('tile', 'y', CE2, XW0, VX, SZ0, ZSI, -1);
  for (const [x, z] of [[262.4, 397.4], [266.8, 397.4], [262.4, 403.4], [266.8, 401.0], [264.2, 403.6]]) dl(x, z, CE2 - 0.005, 0.16);
  // floor-2 landing stub (z SZ0..VZ0): Parrish Library doors (closed), Drawing Room poster, east door
  Q('terr', 'y', L2, XW0, VX, SZ0, VZ0, 1);
  hit(XW0, SZ0, VX, VZ0, L2 - ST, L2, fl);
  if (!dry) wallRect(B('vc'), 'z', SZ0, XW0, VX, L2, CE2, [], 1, WH);
  Q('vc', 'x', XW0 + 0.01, SZ0, VZ0, L2, CE2, 1, WH); Q('vc', 'x', VX - 0.01, SZ0, VZ0, L2, CE2, -1, WH);
  shut2('z', SZ0, 263.4, 265.2, 1, 'wood', undefined, L2, 2.4);
  SQ('sign', 'z', SZ0 + 0.03, 263.65, 264.95, L2 + 2.55, L2 + 2.95, 1, [0.0, 0.4375 + 0.2, 1, 0.4375 + 0.36]); // PURDUE band over the doors
  SQ('sign', 'x', XW0 + 0.03, 396.8, 397.9, L2 + 0.55, L2 + 2.47, 1, T_DRAW); fx(XW0 + 0.01, L2 + 0.51, 396.76, XW0 + 0.025, L2 + 2.51, 397.94, 'vcS', DST);
  shut('x', VX - 0.01, 396.85, 397.85, -1);
  dl(264.3, 397.35, CE2 - 0.005, 0.16);

  yield;
  // ---------------------------------------------------------------- east wall (the 1S01 tower bulge), credenza, Purdue screen
  { const P = [[XEC, ZI], [XEC, 386.4], [XEI, ZEN], [XEI, ZES], [XEC, 402.0], [XEC, ZSI]];
    for (let i = 0; i + 1 < P.length; i++) { const [px, pz] = P[i], [qx, qz] = P[i + 1]; QN('vc', [px, FL, pz], [qx, FL, qz], [qx, CB, qz], [px, CB, pz], [-(qz - pz), 0, qx - px], WH); }
    hitP([[XEI, ZEN], [XEC, 386.4], [XEC, 402.0], [XEI, ZES]], 0, CB);
  }
  shut2('x', XEI, 392.0, 393.8, -1, 'vcS', GRY, FL, 2.3); shut2('x', XEI, 394.6, 396.4, -1, 'vcS', GRY, FL, 2.3);
  fx(XEI - 0.5, FL, 387.7, XEI, 0.74, 391.5, 'wood'); fx(XEI - 0.53, 0.74, 387.67, XEI, 0.77, 391.53, 'vc', QZ); hit(XEI - 0.53, 387.67, XEI, 391.53, 0, 0.77);
  fx(XEI - 0.07, 1.3, 387.95, XEI, 3.15, 391.25, 'vc', BLK);
  SQ('sign', 'x', XEI - 0.075, 388.0, 391.2, 1.35, 3.1, -1, T_PURDUE);

  yield;
  // ---------------------------------------------------------------- south wall: windows, closed doors, piers, counters
  const holesS = [[SDOOR[0], 0, SDOOR[1], 3.4], [SBAY[0], 0, SBAY[1], 3.4], ...SWIN.map(([a, b]) => [a, 1.0, b, 3.9])];
  if (!dry) { wallRect(B('vc'), 'z', ZSI, XW0, XEC, FL, CB, holesS, -1, WH); for (const [a, b] of SWIN) aq(B('glass'), 'z', ZSG, a, b, 1.0, 3.9, -1); }
  revealsZ(holesS, ZSI, (h) => (h[1] === 0 ? ZSD : ZSG + 0.02));
  for (const [a, b] of [SDOOR, SBAY]) { const m = (a + b) / 2; for (const x of [m - 0.25, m + 0.25]) beam('vcS', [x, 0.95, ZSD - 0.06], [x, 1.6, ZSD - 0.06], 0.03, STEEL); hit(a, ZSI, b, ZSD + 0.02, 0, 3.4); }
  for (const [a, b] of SPIERS) { fx(a, FL, 404.26, b, CB, ZSI, 'vc', PIER); hit(a, 404.26, b, ZSI, 0, CB); }
  { const [a, z0, b] = DPIER; fx(a, FL, z0, b, CE2, ZSI, 'vc', PIER); hit(a, z0, b, ZSI, 0, CE2); }
  SWIN.forEach(([a, b]) => {
    fx(a, FL, 404.2, b, 1.02, ZSI, 'vc', GRY); fx(a, 1.02, 404.12, b, 1.07, ZSI, 'vc', QZ); hit(a, 404.12, b, ZSI, 0, 1.07);
    counterStools(a, b, 403.75, Math.PI);
  });
  // low wall closing the stair's south side (1.05 high)
  { const p = [265.58, 403.38], q = [265.35, ZSI], dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
    rb((p[0] + q[0]) / 2, 0.535, (p[1] + q[1]) / 2, len, 1.03, 0.16, ry, 'vc', WH); hitR((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, len, 0.16, ry, 0, 1.05); }

  yield;
  // ---------------------------------------------------------------- ceilings: black window bands, tile, coffers, downlights
  Q('vc', 'y', CB, XV, XEC, ZI, ZB, -1, BLK); Q('vc', 'z', ZB, XV, XEC, CE, CB, -1, WH);
  Q('vc', 'y', CB, VX, XEC, ZSB, ZSI, -1, BLK); Q('vc', 'z', ZSB, VX, XEC, CE, CB, 1, WH);
  const COF = [[275.2, 385.8, 281.4, 389.4], [283.4, 385.8, 289.6, 389.4], [275.2, 398.0, 281.4, 402.4], [283.4, 398.0, 289.6, 402.4]];
  const ISL = [IX0, FN - 0.3, IX1, FS + 0.3];
  if (!dry) wallRect(B('tile'), 'y', CE, XW0, XEC, ZB, ZSB, [[XW0, ZB, XV, ZJ1], [XW0, ZJ1, XJ, ZJ2], [XW0, VZ0, VX, ZSB], ISL, ...COF], -1);
  // coffers: black recess, maple slats (running east-west), LED lines
  for (const [x0, z0, x1, z1] of COF) {
    Q('vc', 'y', 3.92, x0, x1, z0, z1, -1, BLK);
    for (const [ax2, c, a, b, n] of [['z', z0, x0, x1, 1], ['z', z1, x0, x1, -1], ['x', x0, z0, z1, 1], ['x', x1, z0, z1, -1]]) Q('vc', ax2, c, a, b, CE, 3.92, n, BLK);
    for (let z = z0 + 0.08; z < z1 - 0.05; z += 0.11) fx(x0, 3.82, z, x1, 3.88, z + 0.07, 'wood');
    for (const z of [z0 + 0.03, z1 - 0.03]) Q('light', 'y', 3.915, x0 + 0.1, x1 - 0.1, z - 0.015, z + 0.015, -1);
  }
  const inR = (x, z, [a, b, c, d], m = 0.25) => x > a - m && x < c + m && z > b - m && z < d + m;
  for (let x = 262.4; x < XEC - 0.3; x += 2.4) for (let z = 386.2; z < ZSB; z += 2.4) {
    if (COF.some((r) => inR(x, z, r)) || inR(x, z, ISL) || inR(x, z, BK) || inR(x, z, [XW0, VZ0 - 0.2, VX, ZSI]) || (x < XV + 0.3 && z < ZJ2 + 0.3)) continue;
    if (x > XEI - 0.4 || (x > XV - 0.3 && x < VX1 + 0.3 && z < VZ + 0.3)) continue;
    dl(x, z, CE - 0.005);
  }
  for (const x of [266.6, 269.5]) dl(x, 385.4, CE - 0.005); // vestibule

  yield;
  // ---------------------------------------------------------------- the 1S05 helical stair (270 degrees to L2), planter, sculpture
  const SP = (r, t, y) => { const [x, z] = pt(r, t); return [x, y, z]; };
  const TN = (t) => [Math.sin(ang(t)), 0, -Math.cos(ang(t))]; // climbing direction
  const RN = (t) => [Math.cos(ang(t)), 0, Math.sin(ang(t))]; // radial, outward
  const ng = (v) => [-v[0], -v[1], -v[2]];
  const ys = (t) => yAt(t) - 0.3;
  for (let k = 0; k < NS; k++) {
    const t0 = k * DT, t1 = t0 + DT, tm = (t0 + t1) / 2, y = FL + (k + 1) * SH;
    if (!dry) {
      const Tr = B('terr'), V = B('vc'), Fr = B('frost');
      for (const [a, b] of [[t0, tm], [tm, t1]]) qn(Tr, SP(RI, a, y), SP(RO, a, y), SP(RO, b, y), SP(RI, b, y), [0, 1, 0]);
      qn(V, SP(RI, t0, y - SH), SP(RO, t0, y - SH), SP(RO, t0, y), SP(RI, t0, y), ng(TN(t0)), undefined, WH); // riser
      const b0 = Math.max(FL, ys(t0)), b1 = Math.max(FL, ys(t1));
      qn(V, SP(RI, t0, b0), SP(RI, t1, b1), SP(RI, t1, y), SP(RI, t0, y), ng(RN(tm)), undefined, WH); // inner face
      const g0 = yAt(t0) + SH + 0.95, g1 = yAt(t1) + SH + 0.95, rg = RI + 0.03;
      qn(Fr, SP(rg, t0, y), SP(rg, t1, y), SP(rg, t1, g1), SP(rg, t0, g0), ng(RN(tm)));
      K.beam(B('vcS'), SP(rg, t0, g0 + 0.03), SP(rg, t1, g1 + 0.03), 0.045, STEEL);
    }
    const RO2 = RO / Math.cos(DT / 2);
    hitP([pt(RI, t0), pt(RO, t0), pt(RO2, tm), pt(RO, t1), pt(RI, t1)], 0, y, fl);
    const arcP = (r0, r1) => [pt(r0, t0), pt(r1, t0), pt(r1, t1), pt(r0, t1)];
    hitP(arcP(RI - 0.12, RI), 0, y + 1.0, fl);
    hitP(arcP(RO, RO + 0.12), 0, y + 1.1, fl);
  }
  if (!dry) {
    // outer stringer (white, RO..R2) and the soffit
    const V = B('vc'), NSEG = 52, R2 = RO + 0.1, bot = (t) => Math.max(FL, yAt(t) - 0.45), top = (t) => yAt(t) + SH + 1.0;
    for (let i = 0; i < NSEG; i++) {
      const t0 = (TD * i) / NSEG, t1 = (TD * (i + 1)) / NSEG, tm = (t0 + t1) / 2, n = RN(tm);
      if (ys(t1) > FL + 0.02) qn(V, SP(RI, t0, Math.max(FL, ys(t0))), SP(RO, t0, Math.max(FL, ys(t0))), SP(RO, t1, ys(t1)), SP(RI, t1, ys(t1)), [0, -1, 0], undefined, WH);
      qn(V, SP(RO, t0, bot(t0)), SP(RO, t1, bot(t1)), SP(RO, t1, top(t1)), SP(RO, t0, top(t0)), ng(n), undefined, WH);
      qn(V, SP(R2, t0, bot(t0)), SP(R2, t1, bot(t1)), SP(R2, t1, top(t1)), SP(R2, t0, top(t0)), n, undefined, WH);
      qn(V, SP(RO, t0, top(t0)), SP(R2, t0, top(t0)), SP(R2, t1, top(t1)), SP(RO, t1, top(t1)), [0, 1, 0], undefined, WH);
      if (bot(t1) > FL + 0.01) qn(V, SP(RO, t0, bot(t0)), SP(R2, t0, bot(t0)), SP(R2, t1, bot(t1)), SP(RO, t1, bot(t1)), [0, -1, 0], undefined, WH);
    }
    for (const [t, n] of [[0, ng(TN(0))], [TD, TN(TD)]]) qn(V, SP(RO, t, bot(t)), SP(R2, t, bot(t)), SP(R2, t, top(t)), SP(RO, t, top(t)), n, undefined, WH);
    // planter: white rim, pebble bed, twisting steel sculpture
    const PC = (r, a, y) => [SCX + r * Math.cos(a), y, SCZ + r * Math.sin(a)];
    cyl(V, SCX, SCZ, 1.25, FL, 0.45, 24, RIM, { top: false });
    cyl(V, SCX, SCZ, 1.13, 0.32, 0.45, 24, RIM, { top: false, inward: true });
    for (let i = 0; i < 24; i++) {
      const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
      qn(V, PC(1.13, a0, 0.45), PC(1.25, a0, 0.45), PC(1.25, a1, 0.45), PC(1.13, a1, 0.45), [0, 1, 0], undefined, RIM);
      tn(B('pebble'), [SCX, 0.32, SCZ], PC(1.13, a0, 0.32), PC(1.13, a1, 0.32), [0, 1, 0], [SCX, SCZ], [SCX + 1.13 * Math.cos(a0), SCZ + 1.13 * Math.sin(a0)], [SCX + 1.13 * Math.cos(a1), SCZ + 1.13 * Math.sin(a1)]);
    }
    const S = B('vcS');
    for (const ph of [0, Math.PI]) for (let i = 0; i < 32; i++) {
      const h = (j) => [SCX + 0.3 * Math.cos(ph + j * 0.4), 0.4 + (2.4 * j) / 32, SCZ + 0.3 * Math.sin(ph + j * 0.4)];
      K.beam(S, h(i), h(i + 1), 0.07, STEEL);
    }
    K.beam(S, [SCX, 0.32, SCZ], [SCX, 2.9, SCZ], 0.035, STEEL);
  }
  hitP(ring(SCX, SCZ, 1.2, 12), 0, 0.5);

  yield;
  // ---------------------------------------------------------------- floor-2 landing over the stair foot, glass guards
  {
    const [LX1, LZ1] = pt(RO, TD), [LX0, LZ0] = pt(RO, 0), NL = 6, QT = (2 * Math.PI - TD) / NL;
    const arc = Array.from({ length: NL + 1 }, (_, i) => pt(RI, TD + i * QT));
    const outline = [[LX0, VZ0], [LX1, VZ0], [LX1, LZ1], ...arc, [LX0, LZ0]];
    if (!dry) {
      shapeY(B('terr'), L2, outline, 1); shapeY(B('vc'), L2 - ST, outline, -1, WH);
      const V = B('vc'), edge = (p, q) => qn(V, [p[0], L2 - ST, p[1]], [q[0], L2 - ST, q[1]], [q[0], L2, q[1]], [p[0], L2, p[1]], [q[1] - p[1], 0, -(q[0] - p[0])], undefined, WH);
      edge([LX0, LZ0], [LX0, VZ0]); edge([LX1, VZ0], [LX1, LZ1]);
      for (let i = 0; i < NL; i++) edge(arc[i], arc[i + 1]);
      edge(arc[NL], [LX0, LZ0]);
    }
    hit(LX0, VZ0, LX1, Math.max(LZ0, LZ1), L2 - ST, L2, fl);
    for (let i = 0; i < NL; i++) hitP([arc[i], pt(RO, TD + i * QT), pt(RO, TD + (i + 1) * QT), arc[i + 1]], L2 - ST, L2, fl);
    const guard = (p, q) => {
      const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
      QN('frost', [p[0], L2 + 0.05, p[1]], [q[0], L2 + 0.05, q[1]], [q[0], L2 + 1.05, q[1]], [p[0], L2 + 1.05, p[1]], [-dz, 0, dx]);
      beam('vcS', [p[0], L2 + 1.08, p[1]], [q[0], L2 + 1.08, q[1]], 0.05, STEEL);
      beam('vcS', [p[0], L2 + 0.03, p[1]], [q[0], L2 + 0.03, q[1]], 0.06, STEEL);
      hitR((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, len + 0.04, 0.08, Math.atan2(-dz, dx), L2, L2 + 1.1);
    };
    guard([XW0, VZ0 + 0.04], [LX0 + 0.04, VZ0 + 0.04]); guard([LX1 - 0.04, VZ0 + 0.04], [VX, VZ0 + 0.04]);
    guard([LX0 + 0.04, VZ0 + 0.04], [LX0 + 0.04, LZ0]); guard([LX1 - 0.04, VZ0 + 0.04], [LX1 - 0.04, LZ1]);
    guard(pt(RO - 0.04, 2 * Math.PI - 0.02), pt(RI, 2 * Math.PI - 0.02)); // over the stair foot
    for (let i = 0; i < NL; i++) guard(pt(RI + 0.04, TD + i * QT), pt(RI + 0.04, TD + (i + 1) * QT));
  }

  yield;
  // ---------------------------------------------------------------- island: 105B / 105A glass rooms, booth niches, maple pillars
  const faceHoles = [...NICHE.map(([a, b]) => [a, 0, b, 2.45]), ...ROOMS.map(([a, b]) => [a + 0.15, 0, b - 0.15, 2.65])];
  if (!dry) {
    wallRect(B('vc'), 'z', FN, IX0 + 0.49, IX1 - 0.51, FL, 3.0, faceHoles, -1, WH);
    wallRect(B('vc'), 'z', FS, IX0 + 0.49, IX1 - 0.51, FL, 3.0, faceHoles, 1, WH);
    const V = B('vc');
    for (const [a, b] of ROOMS) for (const [z0, z1] of [[FN, FNi], [FSi, FS]]) {
      const ga = a + 0.15, gb = b - 0.15;
      aq(V, 'x', ga, z0, z1, FL, 2.65, 1, undefined, WH); aq(V, 'x', gb, z0, z1, FL, 2.65, -1, undefined, WH); aq(V, 'y', 2.65, ga, gb, z0, z1, -1, undefined, WH);
    }
  }
  // wood top box over the island (3.0..CE) with the blue LED fascia under its overhang
  fx(ISL[0], 3.0, ISL[1], ISL[2], CE, ISL[3], 'wood');
  Q('led', 'y', 2.995, IX0, IX1, ISL[1], FN, -1); Q('led', 'y', 2.995, IX0, IX1, FS, ISL[3], -1);
  // maple end pillars with black reveals
  for (const [x0, x1] of [[IX0, IX0 + 0.49], [IX1 - 0.51, IX1]]) {
    fx(x0, FL, IZN, x1, 3.0, IZS, 'wood');
    for (let y = FL + 0.26; y < 2.95; y += 0.26) fx(x0 - 0.004, y - 0.011, IZN - 0.004, x1 + 0.004, y + 0.011, IZS + 0.004, 'vc', BLK);
    hit(x0, IZN, x1, IZS, 0, CB);
  }
  // booth niches, back to back: accent box, light panel, benches on both side walls, orange table
  NICHE.forEach(([a, b], i) => {
    for (const [zo, zb, s] of [[FN, NBN, -1], [FS, NBS, 1]]) {
      const AC = (i + (s > 0 ? 1 : 0)) % 2 ? GRN : BLU, zlo = Math.min(zo, zb), zhi = Math.max(zo, zb), zm = (zlo + zhi) / 2;
      Q('vcE', 'z', zb, a, b, FL, 2.45, s, AC); Q('vcE', 'x', a, zlo, zhi, FL, 2.45, 1, AC); Q('vcE', 'x', b, zlo, zhi, FL, 2.45, -1, AC);
      Q('vcE', 'y', 2.45, a, b, zlo, zhi, -1, WH); Q('light', 'y', 2.445, a + 0.85, b - 0.85, zm - 0.22, zm + 0.22, -1);
      const b0 = s < 0 ? zlo + 0.08 : zlo, b1 = s < 0 ? zhi : zhi - 0.08;
      for (const [xw, d] of [[a, 1], [b, -1]]) {
        const x1 = xw + d * 0.14, x2 = xw + d * 0.6, x3 = xw + d * 0.24;
        fx(Math.min(xw, x1), FL, b0, Math.max(xw, x1), 1.2, b1, 'fab', FBL);
        fx(Math.min(x1, x2), 0.18, b0 + 0.04, Math.max(x1, x2), 0.45, b1 - 0.04, 'fab', FBL);
        fx(Math.min(x1, x3), 0.5, b0 + 0.08, Math.max(x1, x3), 0.95, b1 - 0.08, 'fab', i % 2 ? GRN : LIME);
        hit(Math.min(xw, x2), b0, Math.max(xw, x2), b1, 0, 1.2);
      }
      const t0 = s < 0 ? zlo + 0.35 : zlo + 0.15, t1 = s < 0 ? zhi - 0.15 : zhi - 0.35;
      fx(a + 0.75, 0.72, t0, b - 0.75, 0.76, t1, 'vc', ORG); beam('vcS', [(a + b) / 2, FL, (t0 + t1) / 2], [(a + b) / 2, 0.72, (t0 + t1) / 2], 0.06, STEEL);
      hit(a + 0.75, t0, b - 0.75, t1, 0, 0.76);
    }
    hit(a, NBN, b, NBS, 0, CB); // the core between the two backs
  });
  // 105B / 105A: glass on both faces (door mullions, head rail, pulls, manifestation band, plaque), bright room behind
  const ZC = (FN + FS) / 2;
  for (const [a, b, pk] of ROOMS) {
    const xm = (a + b) / 2;
    for (const [zf, zg, s] of [[FN, FN + 0.05, -1], [FS, FS - 0.04, 1]]) {
      if (!dry) aq(B('glass'), 'z', zg, a + 0.15, b - 0.15, FL, 2.65, s);
      for (const x of [xm - 0.47, xm + 0.47]) fx(x - 0.025, FL, zg - 0.04, x + 0.025, 2.65, zg + 0.04, 'vc', WH);
      fx(xm - 0.47, 2.2, zg - 0.035, xm + 0.47, 2.24, zg + 0.035, 'vc', WH);
      for (const dz of [-0.05, 0.05]) beam('vcS', [xm + 0.36, 0.9, zg + dz], [xm + 0.36, 1.7, zg + dz], 0.03, STEEL);
      Q('frost', 'z', zg + s * 0.006, a + 0.17, b - 0.17, 1.08, 1.38, s);
      SQ('sign', 'z', zf + s * 0.012, xm - 0.16, xm + 0.16, 2.7, 2.91, s, PLQ(pk));
    }
    Q('vcE', 'y', 2.98, a + 0.02, b - 0.02, FNi, FSi, -1, WH);
    Q('vcE', 'x', a + 0.02, FNi, FSi, FL, 2.98, 1, WH); Q('vcE', 'x', b - 0.02, FNi, FSi, FL, 2.98, -1, WH);
    Q('light', 'y', 2.975, xm - 0.6, xm + 0.6, ZC - 1.0, ZC + 1.0, -1);
    fx(xm - 0.5, 0.72, ZC - 1.1, xm + 0.5, 0.76, ZC + 1.1, 'wood');
    for (const z of [ZC - 0.6, ZC + 0.6]) beam('vcS', [xm, FL, z], [xm, 0.72, z], 0.07, STEEL);
    for (const dz of [-0.7, 0, 0.7]) { chair(xm - 0.8, ZC + dz, Math.PI / 2, pk ? TEAL : FBL); chair(xm + 0.8, ZC + dz, -Math.PI / 2, pk ? TEAL : FBL); }
    wallScreen(b - 0.02, ZC - 0.75, ZC + 0.75);
    pendant(xm, ZC, 2.98);
    hit(a - 0.2, FN, b + 0.2, FS, 0, CB);
  }
  // counters on the pillar ends: maple, quartz top, teal stools, cylinder pendants
  for (const [x0, x1, xs, ry, xp] of [[273.0, 273.58, 272.55, -Math.PI / 2, 273.3], [291.84, 292.4, 292.85, Math.PI / 2, 292.12]]) {
    fx(x0, FL, 391.52, x1, 1.02, 396.86, 'wood'); fx(x0 - 0.06, 1.02, 391.47, x1 + 0.06, 1.07, 396.92, 'vc', QZ);
    hit(x0 - 0.06, 391.47, x1 + 0.06, 396.92, 0, 1.07);
    for (let i = 0; i < 5; i++) stool(xs, 392.2 + i * 1.08, ry);
    for (let i = 0; i < 4; i++) { const z = 392.3 + i * 1.3; CY('shade', xp, z, 0.12, 2.25, 2.6, 10); Q('light', 'y', 2.249, xp - 0.08, xp + 0.08, z - 0.08, z + 0.08, -1); beam('vcS', [xp, 2.6, z], [xp, CE, z], 0.012, DST); }
  }

  yield;
  // ---------------------------------------------------------------- the block in the lobby: donor wall on its north face
  { const [x0, z0, x1, z1] = BK, GD = c3(0xcfb991);
    Q('vc', 'z', z0, x0, x1, FL, CE, -1, WH); Q('vc', 'z', z1, x0, x1, FL, CE, 1, WH); Q('vc', 'x', x0, z0, z1, FL, CE, -1, WH); Q('vc', 'x', x1, z0, z1, FL, CE, 1, WH);
    Q('wood', 'z', z0 - 0.02, x0 + 0.08, x1 - 0.08, 0.6, 2.75, -1);
    SQ('donor', 'z', z0 - 0.04, x0 + 0.2, x1 - 0.2, 1.0, 2.33, -1);
    fx(x0 + 0.15, 0.95, z0 - 0.05, x1 - 0.15, 1.0, z0 - 0.02, 'vcS', GD); fx(x0 + 0.15, 2.33, z0 - 0.05, x1 - 0.15, 2.38, z0 - 0.02, 'vcS', GD);
    hit(x0, z0, x1, z1, 0, CE);
  }

  yield;
  // ---------------------------------------------------------------- furniture
  const sectional = (cx, cz, r, a0, a1) => {
    const n = Math.round((a1 - a0) / 15), da = (a1 - a0) / n;
    for (let i = 0; i < n; i++) {
      const a = ((a0 + (i + 0.5) * da) * Math.PI) / 180, ry = Math.PI / 2 - a, w = (r + 0.3) * ((da * Math.PI) / 180) + 0.02;
      const s = L(cx, cz, 0, Math.cos(a) * r, Math.sin(a) * r), bk = L(cx, cz, 0, Math.cos(a) * (r + 0.42), Math.sin(a) * (r + 0.42));
      rb(s[0], 0.24, s[1], w, 0.44, 0.75, ry, 'print', FBL);
      rb(bk[0], 0.45, bk[1], w + 0.05, 0.86, 0.2, ry, 'print', FBD);
      hitR((s[0] + bk[0]) / 2, (s[1] + bk[1]) / 2, w, 0.95, ry, 0, 0.8);
    }
  };
  const tub = (x, z, ry) => {
    rb(x, 0.3, z, 0.68, 0.2, 0.66, ry, 'star');
    for (const [lx, lz, w, a] of [[0, 0.3, 0.6, 0], [-0.3, 0.08, 0.42, Math.PI / 2.6], [0.3, 0.08, 0.42, -Math.PI / 2.6]]) {
      const p = L(x, z, ry, lx, lz); rb(p[0], 0.52, p[1], w, 0.62, 0.12, ry + a, 'star');
      if (lx) { const q = L(x, z, ry, lx * 1.02, lz - 0.08); rb(q[0], 0.84, q[1], 0.1, 0.03, 0.4, ry, 'wood'); }
    }
    for (const [lx, lz] of [[-0.26, -0.24], [0.26, -0.24], [-0.26, 0.24], [0.26, 0.24]]) { const p = L(x, z, ry, lx, lz); rb(p[0], 0.1, p[1], 0.05, 0.18, 0.05, ry, 'wood'); }
    hit(x - 0.38, z - 0.38, x + 0.38, z + 0.38, 0, 0.8);
  };
  const club = (x, z, ry) => {
    rb(x, 0.3, z, 0.6, 0.24, 0.66, ry, 'print', FBL);
    const bk = L(x, z, ry, 0, 0.32); rb(bk[0], 0.52, bk[1], 0.8, 0.68, 0.18, ry, 'print', FBD);
    for (const s of [-1, 1]) { const p = L(x, z, ry, s * 0.34, 0); rb(p[0], 0.4, p[1], 0.12, 0.44, 0.74, ry, 'print', FBD); rb(p[0], 0.635, p[1], 0.14, 0.03, 0.76, ry, 'wood'); }
    for (const [lx, lz] of [[-0.33, -0.3], [0.33, -0.3], [-0.33, 0.33], [0.33, 0.33]]) { const p = L(x, z, ry, lx, lz); rb(p[0], 0.1, p[1], 0.05, 0.18, 0.05, ry, 'wood'); }
    hit(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 0, 0.8);
  };
  const roundTable = (x, z, r, h, k = 'vc', col = WH) => { CY(k, x, z, r, h - 0.03, h, 14, col); beam('vcS', [x, FL, z], [x, h - 0.03, z], 0.05, STEEL); CY('vcS', x, z, 0.22, FL, FL + 0.02, 10, DST); };
  const booth = (x0, x1, zA, zB) => { // benches backed at zA (seat to +z) and zB (seat to -z), table between
    for (const [zb, d] of [[zA, 1], [zB, -1]]) {
      const za = Math.min(zb, zb + d * 0.14), zz = Math.max(zb, zb + d * 0.14), xm = (x0 + x1) / 2;
      fx(x0, FL, za, x1, 1.36, zz, 'fab', FBL);
      for (const [a, b] of [[x0, xm - 0.012], [xm + 0.012, x1]]) { fx(a + 0.01, 1.36, za + 0.008, b - 0.01, 1.425, zz - 0.008, 'fab', FBL); fx(a + 0.03, 1.425, za + 0.025, b - 0.03, 1.45, zz - 0.025, 'fab', FBL); }
      fx(xm - 0.012, 1.36, za + 0.03, xm + 0.012, 1.41, zz - 0.03, 'fab', SEAM);
      for (let k = 1; k < 4; k++) { const x = x0 + ((x1 - x0) * k) / 4; fx(x - 0.009, 0.06, za - 0.004, x + 0.009, 1.36, zz + 0.004, 'fab', SEAM); }
      fx(x0 - 0.004, 0.965, za - 0.004, x1 + 0.004, 0.985, zz + 0.004, 'fab', SEAM);
      fx(x0 + 0.05, 0.18, Math.min(zb + d * 0.14, zb + d * 0.62), x1 - 0.05, 0.45, Math.max(zb + d * 0.14, zb + d * 0.62), 'fab', FBL);
      fx(x0 + 0.1, 0.5, Math.min(zb + d * 0.14, zb + d * 0.24), x1 - 0.1, 0.95, Math.max(zb + d * 0.14, zb + d * 0.24), 'fab', LIME);
      hit(x0, Math.min(zb, zb + d * 0.62), x1, Math.max(zb, zb + d * 0.62), 0, 1.45);
    }
    const zc = (zA + zB) / 2;
    fx(x0 + 0.15, 0.72, zc - 0.4, x1 + 0.35, 0.76, zc + 0.4, 'vc', ORG);
    for (const x of [x0 + 0.5, x1 - 0.1]) beam('vcS', [x, FL, zc], [x, 0.72, zc], 0.05, STEEL);
    hit(x0 + 0.15, zc - 0.4, x1 + 0.35, zc + 0.4, 0, 0.76);
  };
  const cafe = (x, z) => {
    roundTable(x, z, 0.38, 0.74);
    for (const s of [-1, 1]) { const cz = z + s * 0.65, ry = face(0, -s); rb(x, 0.45, cz, 0.42, 0.05, 0.4, ry, 'vc', TEAL); const bk = L(x, cz, ry, 0, 0.19); rb(bk[0], 0.72, bk[1], 0.42, 0.45, 0.04, ry, 'vc', TEAL); for (const lx of [-0.17, 0.17]) for (const lz of [-0.16, 0.16]) { const p = L(x, cz, ry, lx, lz); beam('vcS', [p[0], FL, p[1]], [p[0], 0.43, p[1]], 0.025, STEEL); } }
    hit(x - 0.38, z - 0.9, x + 0.38, z + 0.9, 0, 0.74);
  };
  const planter = (x, z) => { CY('vc', x, z, 0.25, FL, 0.42, 10, c3(0xe8e6e0)); fx(x - 0.18, 0.42, z - 0.18, x + 0.18, 1.4, z + 0.18, 'fab', c3(0x3f6a34)); hit(x - 0.26, z - 0.26, x + 0.26, z + 0.26, 0, 1.4); };
  const clubGroup = (x, z) => { roundTable(x, z, 0.32, 0.5, 'wood'); club(x - 0.95, z, face(1, 0)); club(x + 0.95, z, face(-1, 0)); club(x, z + 0.9, face(0, -1)); };
  // north (State Street) side
  booth(271.5, 273.7, 385.5, 388.2);
  clubGroup(279.8, 387.9);
  sectional(285.4, 386.0, 1.7, 20, 160); roundTable(285.4, 386.6, 0.36, 0.45);
  tub(284.75, 385.35, face(0.65, 1.25)); tub(286.05, 385.35, face(-0.65, 1.25));
  cafe(294.6, 386.4); cafe(294.6, 389.0);
  planter(296.3, 384.5);
  { const x = 271.4, z = 388.9; // poster stand by the vestibule glass
    SQ('sign', 'x', x + 0.02, z - 0.35, z + 0.35, 0.6, 1.7, 1, T_DRAW);
    fx(x - 0.01, 0.56, z - 0.38, x + 0.015, 1.74, z + 0.38, 'vc', BLK);
    beam('vcS', [x - 0.35, FL, z], [x, 1.2, z], 0.03, DST); beam('vcS', [x + 0.1, FL, z - 0.3], [x, 0.6, z - 0.3], 0.03, DST); beam('vcS', [x + 0.1, FL, z + 0.3], [x, 0.6, z + 0.3], 0.03, DST);
    hit(x - 0.36, z - 0.38, x + 0.12, z + 0.38, 0, 1.74);
  }
  // south (courtyard) side
  roundTable(272.4, 400.6, 0.3, 0.45); tub(271.6, 400.6, face(1, 0)); tub(273.2, 400.6, face(-1, 0));
  booth(275.8, 278.0, 398.6, 401.3);
  sectional(280.6, 402.4, 1.7, 200, 340); roundTable(280.6, 401.9, 0.36, 0.45);
  clubGroup(286.8, 400.4);
  cafe(294.4, 398.6); cafe(294.4, 401.4);
  planter(295.8, 397.2);

  yield;
  // ---------------------------------------------------------------- lights (8), pools
  const lt = (x, y, z, i, d) => K.light(x, y, z, { intensity: i, distance: d, color: 0xffe2c0, decay: 1.6 });
  lt(268.0, 3.3, 389.5, 26, 16); // vestibule + lobby
  lt(264.4, 6.6, 400.6, 30, 17); // stair hall
  lt(279, 3.3, 387.6, 20, 15); lt(288.5, 3.3, 387.6, 20, 15); // north lounge
  lt(278, 3.3, 400.4, 20, 15); lt(288.5, 3.3, 400.4, 20, 15); // south lounge
  lt(282.7, 2.7, 394.2, 14, 12); // the island rooms and niches
  lt(294.4, 3.3, 394.2, 18, 14); // east end, Purdue screen
  for (const [x, z, r, i] of [[268, 389.5, 3.4, 0.18], [264.4, 397.6, 2.4, 0.14], [279, 387.6, 3.2, 0.14], [288.5, 387.6, 3.2, 0.14], [278, 400.4, 3.2, 0.14], [288.5, 400.4, 3.2, 0.14], [294.4, 394.2, 2.6, 0.16], [272.6, 394.2, 2.0, 0.16]]) K.lightPool(x, z, r, { y: FL + 0.012, intensity: i });
  K.lightPool(264.3, 397.35, 1.6, { y: L2 + 0.012, intensity: 0.12 });

  yield;
  // ---------------------------------------------------------------- camera containment, nav
  K.interior({ x0: XV, z0: ZI, x1: XEC, z1: ZSI }, 0, CB);
  K.interior({ x0: XW0, z0: ZJ2, x1: XV, z1: ZSI }, 0, CB);
  K.interior({ x0: XW0, z0: SZ0, x1: VX, z1: ZSI }, 0, CE2);
  K.interior({ x0: HX0, z0: HZ0, x1: XW0, z1: HZ1 }, 0, CE);
  if (dry) {
    const nav = (ax, az, bx, bz, w) => K.navOpen.push([ax, az, bx, bz, w]);
    for (const [a, b] of DP) nav((a + b) / 2, 380.0, (a + b) / 2, 389.0, 1.3);
    nav(266.2, 388.0, 266.2, 396.8, 1.5); // lobby, west of the block
    nav(268.0, 389.0, 273.5, 390.4, 1.6); nav(273.5, 390.4, 291.5, 390.4, 1.6); nav(273.5, 398.0, 291.5, 398.0, 1.6); // the two aisles
    nav(266.2, 396.8, 273.5, 398.0, 1.6);
    nav(266.0, 396.8, 258.2, 396.8, 2.0); // lobby -> 1H01 corridor
    nav(264.6, 397.2, 263.4, 398.9, 1.0); // lobby -> stair foot
  }
}

/** horizontal polygon (x, z outline, ShapeGeometry) at height y, facing n (+1 up) */
function shapeY(B, y, outline, n, col) {
  const g = new ShapeGeometry(new Shape(outline.map(([x, z]) => new Vector2(x, z)))), p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(ix[i + k]), y, p.getY(ix[i + k])]);
    tn(B, v[0], v[1], v[2], [0, n, 0], [v[0][0], v[0][2]], [v[1][0], v[1][2]], [v[2][0], v[2][2]], col);
  }
  g.dispose();
}
