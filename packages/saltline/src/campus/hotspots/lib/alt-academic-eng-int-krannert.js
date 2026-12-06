// Krannert Building: walk-in ground floor "Krannert Drawing Room" behind the north (State Street) entrance (team
// alt/academic-eng; krannert.js itself is the alt/academic-core hero module). Lazy interior (hifi/hotspots.js "Lazy
// interiors": colliders eager, meshes lazy): krannertInterior() runs plan() once on a DRY interior kit (colliders,
// interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on a MESH-ONLY kit with the real
// materials the first time the camera comes near. plan() is deterministic. Frame: world metres (kit origin 0,0, yaw 0,
// baseY 0), so local = world = krannert.js coordinates.
// Space (reference/alt/krannert/interior/: OfficeWorks project photos of the 2019 Drawing Room, sources.txt). No plan was
// found, so the layout is INFERRED from the photos and the north facade openings: a 3.7 m tile-ceiling ground floor behind
// the granite storey (black window band at 3.95 over the window bars), the lobby on the canopy axis with a white helical
// stair round a pebble planter climbing 5.4 m to a landing stub, a teal currency mural on the lift-core wall behind it, the
// west lounge (blue wall stub, circle-lattice screen, blue sectional, starburst tub chairs, high-back booths) and the east
// wing (wood-slat coffers, team rooms with trapezoid openings and booth alcoves under blue LED, a maple-slat pod with a
// quartz bar, club chairs, the Purdue screen).
import { Color, MeshStandardMaterial, Path, Shape, ShapeGeometry, Vector2 } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';

// ---------------------------------------------------------------- plan (world metres; x east, z south)
// north facade: outer face ZW (krannert.js ZN), window glass ZG, door glass ZD, inner face ZI, black band edge ZB
const ZW = 383.4, ZG = 383.55, ZD = 383.65, ZI = 383.75, ZB = 385.0;
// heights: floor, tile ceiling, window band, landing level, slab, upper ceiling
const FL = 0.02, CE = 3.7, CB = 3.95, L2 = 5.4, ST = 0.35, CE2 = 8.9;
// zones: lounge x XA..XLB (z ZI..ZLS), lobby XLB..XC, east wing XE0..XE1, all to ZS1; lift core CX0..XC x CZ0..CZ1
const XA = 245.2, XLB = 257.5, XC = 269.5, XE0 = 269.7, XE1 = 297.5, ZLS = 397.0, ZS1 = 398.6;
const CX0 = 266.6, CZ0 = 389.8, CZ1 = 396.6;
// stair void (x VX0..CX0, north edge an arc) and the helical stair
const VX0 = 259.6;
const zArc = (x) => CZ0 + 0.1247 * (x - 263.4) ** 2;
const SCX = 262.6, SCZ = 393.8, RI = 1.0, RO = 2.3, NS = 26, TS = Math.PI / 2, TD = 1.5 * Math.PI, DT = TD / NS, SH = (L2 - FL) / NS;
const yAt = (t) => FL + ((L2 - FL) * (t - TS)) / TD;
// north wall openings (krannert.js buildNear ground ops)
const WIN = [[245.65, 250.15], [251.05, 255.55], [277.75, 282.25], [283.15, 287.65], [288.55, 293.05]];
const GRL = [[259.9, 262.4], [269.8, 271.6]];
const DOOR = [263.8, 268.0], NARROW = [274.4, 275.3];
const PIERS = [[250.15, 251.05], [282.25, 283.15], [287.65, 288.55]];
// team block (x TB0..TB1, front z TF..TF2) and the maple pod
const TB0 = 273.0, TB1 = 288.5, TF = 394.45, TF2 = 394.7, TM = (TB1 - TB0) / 4;
// maple pod: x PX0..PX1 in front of the service block (TB1..PX1), ends leaning out: north PZb (floor) to PZt (top PH), south PSb to PSt
const PX0 = 290.4, PX1 = 293.0, PZb = 387.9, PZt = 387.25, PSb = 392.6, PSt = 393.25, PH = 3.1;

const c3 = (h) => new Color(h).toArray();
const WH = c3(0xeeeeea), BLU = c3(0x2a5bb3), NAV = c3(0x1c2a4c), GRY = c3(0x8e9194), PIER = c3(0xd9d9d5), BLK = c3(0x121315);
const QZ = c3(0xf3f1ec), TEAL = c3(0x63b7d6), ORG = c3(0xd2602a), LIME = c3(0xa8c834), FBL = c3(0x4079c8), FBD = c3(0x3064b2);
const SEAM = c3(0x22467f);
const GOLD = c3(0xf0c860), GRN = c3(0x5f9a4a), STEEL = c3(0xbfc3c7), DST = c3(0x3a3d41), RIM = c3(0xdcd9d2), MAT = c3(0x3a3c40), CHAIR = c3(0x55606e);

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
/** wall in plane z=c from an (x, y) outline with polygon holes (ShapeGeometry), facing n */
function shapeZ(B, c, outer, holes, n, col) {
  const sh = new Shape(outer.map(([x, y]) => new Vector2(x, y)));
  for (const h of holes) sh.holes.push(new Path(h.map(([x, y]) => new Vector2(x, y))));
  const g = new ShapeGeometry(sh), p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(ix[i + k]), p.getY(ix[i + k]), c]);
    tn(B, v[0], v[1], v[2], [0, 0, n], [v[0][0], v[0][1]], [v[1][0], v[1][1]], [v[2][0], v[2][1]], col);
  }
  g.dispose();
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
// world: a generator that yields after each canvas, so the loader's warm list paints them one per slice ahead of the
// build (same order, same shared rng, so the same pixels); build() runs whatever is left in one go
function* materialSteps() {
  const R = rng(4351);
  const rep = (t, x, y = x) => { t.repeat.set(x, y); return t; };
  // carpet: grey-blue with dark meandering "map" lines (512 px = 3 m)
  const carpet = canvasTex(512, 512, (g, w, h) => {
    // light-grey field with darker curling swirls (photos 4351 / 4374)
    g.fillStyle = '#a7acb4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(70,78,94,0.14)' : 'rgba(225,228,234,0.18)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
    g.lineCap = 'round';
    for (let k = 0; k < 320; k++) {
      const cx = R() * w, cy = R() * h, r0 = 4 + R() * 9, turns = 1.2 + R() * 1.3, a0 = R() * Math.PI * 2, dir = R() < 0.5 ? 1 : -1;
      g.strokeStyle = R() < 0.7 ? 'rgba(62,70,88,0.55)' : 'rgba(92,100,118,0.45)'; g.lineWidth = 1.1 + R() * 0.9;
      g.beginPath();
      for (let s = 0; s <= 40; s++) { const t = s / 40, a = a0 + dir * t * turns * Math.PI * 2, r = r0 * (1 - 0.75 * t); const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (s) g.lineTo(x, y); else g.moveTo(x, y); }
      // tail leaving the curl
      let x = cx + Math.cos(a0) * r0, y = cy + Math.sin(a0) * r0, a = a0 + dir * Math.PI / 2;
      g.moveTo(x, y); for (let s = 0; s < 6; s++) { a += (R() - 0.5) * 0.8; x += Math.cos(a) * 5; y += Math.sin(a) * 5; g.lineTo(x, y); }
      g.stroke();
    }
  });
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
  // donor wall: navy panel, gold title, rows of names (512 x 256 = 3.9 m x 1.95 m)
  const donor = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#16233f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#cfb991'; g.fillRect(24, 22, w - 48, 3); g.fillRect(24, 64, w - 48, 1.5);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 24px Georgia, serif'; g.fillText('THE KRANNERT DRAWING ROOM', w / 2, 44);
    g.font = '600 10px Helvetica, Arial, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.85)';
    const N = ['Krannert', 'Daniels', 'Rawls', 'Jerry S. Rawls', 'Class of 1975', 'Class of 1988', 'Ross', 'Young', 'Mitchell', 'Purdue Research Foundation', 'Mackey', 'Lilly Endowment', 'Hockema', 'Boilermaker Fund', 'Elliott', 'Dauch', 'Stewart', 'Hicks', 'Lambert', 'Mollenkopf'];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) g.fillText(N[(r * 4 + c * 3 + r) % N.length], 72 + c * 123, 90 + r * 22);
    g.fillStyle = '#cfb991'; g.fillRect(24, h - 22, w - 48, 2);
  }, { repeat: false });
  // band: saturated blue runner with light rectangles (512 x 256 = 4 m x 1.8 m)
  const band = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#2f5fae'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? 'rgba(20,40,100,0.35)' : 'rgba(110,150,220,0.25)'; g.fillRect(R() * w, R() * h, 6 + R() * 18, 1.5); }
    g.fillStyle = '#a7b0bf'; for (const [x, y, rw] of [[40, 70, 70], [210, 150, 95], [380, 50, 60]]) g.fillRect(x, y, rw, 34);
  }, { repeat: true });
  yield;
  // ceiling tile: 2 x 2 tiles of 0.6 m (256 px = 1.2 m)
  const tile = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#efeeea'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { g.fillStyle = 'rgba(120,118,110,0.10)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
    g.fillStyle = '#cfcdc6'; g.fillRect(0, 0, w, 3); g.fillRect(0, h / 2 - 1, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w / 2 - 1, 0, 3, h);
  });
  // mural: teal, double height, currency symbols (512 x 640 = 6.8 m x 8.9 m)
  const mural = canvasTex(512, 640, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1d4855'); gr.addColorStop(0.5, '#2b6670'); gr.addColorStop(1, '#183f4c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,220,215,0.12)'; g.lineWidth = 1.5;
    for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 18); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const sy = ['$', '€', '£', '¥', '₹', '₩', '元', '¢', '₿', '₣'];
    for (let i = 0; i < 34; i++) {
      const s = 40 + R() * 120; g.font = `600 ${s | 0}px Georgia, "Times New Roman", serif`;
      g.fillStyle = `rgba(${140 + (R() * 60) | 0},${200 + (R() * 40) | 0},${195 + (R() * 40) | 0},${0.18 + R() * 0.3})`;
      g.fillText(sy[(R() * sy.length) | 0], R() * w, R() * h);
    }
    g.fillStyle = 'rgba(210,240,235,0.10)'; g.beginPath(); g.ellipse(360, 330, 70, 95, 0, 0, Math.PI * 2); g.fill(); g.fillRect(270, 420, 180, 220);
  }, { repeat: false });
  yield;
  // fabric weave (tinted by vertex colour)
  const weave = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { g.fillStyle = ((x + y) / 4) % 2 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.12)'; g.fillRect(x, y, 4, 2); }
  });
  // starburst upholstery (tub chairs)
  const star = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#2d5fae'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      const x = R() * w, y = R() * h, r = 14 + R() * 24, col = ['#7fd0e6', '#f0f4f8', '#b9d94a', '#1b3f86'][i % 4];
      g.strokeStyle = col; g.lineWidth = 2.5;
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
    }
  });
  // circle lattice (alpha): overlapping rings, 0.45 m tile
  const lattice = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 7;
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) { g.beginPath(); g.arc(x, y, w * 0.42, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.18, 0, Math.PI * 2); g.stroke();
  });
  // pebbles
  const pebble = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#5a5a58'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const v = 110 + ((R() * 110) | 0); g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.beginPath(); g.ellipse(R() * w, R() * h, 3 + R() * 5, 2 + R() * 4, R() * 3, 0, Math.PI * 2); g.fill(); }
  });
  // sign atlas: Purdue screen (top 288 rows), Daniels poster, Drawing Room poster, team-room slide (bottom row)
  const sign = canvasTex(512, 512, (g) => {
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
    g.fillStyle = '#1e3f7a'; g.fillRect(256, 288, 256, 224); g.fillStyle = '#ffffff';
    g.font = 'bold 20px Helvetica, Arial, sans-serif'; g.fillText('Team Project', 384, 330);
    for (let i = 0; i < 5; i++) g.fillRect(290, 360 + i * 22, 140 + ((i * 37) % 50), 6);
  }, { repeat: false });
  yield;
  // terrazzo: polished cream matrix with fine tan/white/grey chips (photo 4351; 512 px = 2 m)
  const terr = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#ede7dd'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,250,238,0.10)' : 'rgba(190,176,150,0.08)'; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 70, 20 + R() * 50, R() * 3, 0, Math.PI * 2); g.fill(); }
    const C = ['#c9b99c', '#f6f2e8', '#a99a82', '#bfae90', '#d8ccb4', '#8a7f70', '#efe6d4'];
    for (let i = 0; i < 9000; i++) { g.fillStyle = C[(R() * (R() < 0.04 ? 7 : 5)) | 0]; const s = 1 + R() * R() * 3.2; g.fillRect(R() * w, R() * h, s, s * (0.6 + R() * 0.8)); }
  });
  yield;
  rep(terr, 1 / 2);
  const maple = rep(tex('hotspots/academic-eng/maple.jpg'), 0.8);
  rep(print, 2);
  rep(carpet, 1 / 3); rep(tile, 1 / 1.2); rep(weave, 2); rep(star, 1.6); rep(lattice, 1 / 0.45); rep(pebble, 1 / 0.4);
  const M = {
    terr: std({ map: terr, roughness: 0.22, envMapIntensity: 0.25, emissive: 0x26221d }),
    carpet: std({ map: carpet, roughness: 1 }),
    band: std({ map: band, roughness: 1 }),
    tile: std({ map: tile, roughness: 0.9, emissive: 0x38342d }),
    vc: std({ vertexColors: true, roughness: 0.85, emissive: 0x1c1915 }),
    // bright room finishes behind the team-room glass (same program as vc: only the emissive colour differs)
    vcE: std({ vertexColors: true, roughness: 0.85, emissive: 0x5e5b55 }),
    print: std({ vertexColors: true, map: print, roughness: 0.95, emissive: 0x0c0a08 }),
    donor: std({ map: donor, emissiveMap: donor, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5 }),
    vcS: std({ vertexColors: true, roughness: 0.35, metalness: 0.6 }),
    fab: std({ vertexColors: true, map: weave, roughness: 0.95, emissive: 0x080808 }),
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
    pebble: std({ map: pebble, roughness: 0.9 }),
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
    anchor: [278, 390], radius: 120, show: 40,
    entrances: [[265.9, 383.0, 1.2], [252, 383.0, 1.2], [285, 383.0, 1.2]],
    warm: Array.from({ length: 9 }, () => step),
    build: () => (building ??= (async () => {
      while (!warmM) step();
      const materialsReady = warmM;
      const K = createInterior({ ...o, meshOnly: true, materials: materialsReady });
      await runPlan(plan(K, false), 6);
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

  // ---------------------------------------------------------------- floors (+ the floor collider)
  Q('terr', 'y', FL, XLB, XC, ZI, ZS1, 1);
  Q('terr', 'y', FL, DOOR[0], DOOR[1], ZW, ZI, 1); // threshold
  Q('terr', 'y', FL, XC, XE0, 385.4, 389.6, 1); // lobby -> east wing opening
  Q('carpet', 'y', FL, XA, XLB, ZI, ZLS, 1);
  Q('carpet', 'y', FL, XE0, XE1, ZI, ZS1, 1);
  Q('band', 'y', FL + 0.004, XE0, 295.6, 392.6, 394.4, 1, null, [[XE0 / 4, 0], [295.6 / 4, 0], [295.6 / 4, 1], [XE0 / 4, 1]]);
  Q('band', 'y', FL + 0.004, 293.0, 295.6, 386.2, 392.6, 1, null, [[386.2 / 4, 0], [386.2 / 4, 1], [392.6 / 4, 1], [392.6 / 4, 0]]); // bar aisle (photo 4383)
  Q('band', 'y', FL + 0.004, 252.0, XLB, 391.3, 393.1, 1, null, [[0, 0], [5.5 / 4, 0], [5.5 / 4, 1], [0, 1]]);
  Q('vc', 'y', FL + 0.005, 264.2, 267.6, ZI, 385.6, 1, MAT); // walk-off mat
  hit(XA, ZW, XE1, ZS1, -0.3, FL, fl);

  yield;
  // ---------------------------------------------------------------- north wall (inner face), reveals, glass, door
  const holesN = [...WIN.map(([a, b]) => [a, 1.0, b, 3.9]), ...GRL.map(([a, b]) => [a, 0.25, b, 3.7]), [DOOR[0], 0, DOOR[1], 3.9], [NARROW[0], 0.3, NARROW[1], 3.7]];
  if (!dry) {
    wallRect(B('vc'), 'z', ZI, XA, XE1, FL, CB, holesN, 1, WH);
    const V = B('vc');
    for (const [a, v0, b, v1] of holesN) {
      const z0 = a === DOOR[0] ? ZW : ZG - 0.02, y0 = Math.max(FL, v0);
      qn(V, [a, y0, z0], [a, y0, ZI], [a, v1, ZI], [a, v1, z0], [1, 0, 0], undefined, WH);
      qn(V, [b, y0, z0], [b, y0, ZI], [b, v1, ZI], [b, v1, z0], [-1, 0, 0], undefined, WH);
      qn(V, [a, v1, z0], [b, v1, z0], [b, v1, ZI], [a, v1, ZI], [0, -1, 0], undefined, WH);
      if (y0 > FL + 0.01) qn(V, [a, y0, z0], [b, y0, z0], [b, y0, ZI], [a, y0, ZI], [0, 1, 0], undefined, WH);
    }
    const G = B('glass');
    for (const [a, b] of WIN) aq(G, 'z', ZG, a, b, 1.0, 3.9, 1);
    aq(G, 'z', ZG, NARROW[0], NARROW[1], 0.3, 3.7, 1);
    for (const [a, b] of GRL) { aq(G, 'z', ZG, a, b, 0.25, 3.7, 1); aq(B('lattice'), 'z', 383.62, a, b, 0.25, 3.7, 1, [[0, 0], [b - a, 0], [b - a, 3.45], [0, 3.45]]); }
    // door: fixed outer leaves, centre pair swung open inward; transom glass; frames
    aq(G, 'z', ZD, 263.85, 264.85, FL, 2.4, 1); aq(G, 'z', ZD, 266.95, 267.95, FL, 2.4, 1);
    aq(G, 'x', 264.9, ZD, ZD + 1.0, FL, 2.4, 1); aq(G, 'x', 266.9, ZD, ZD + 1.0, FL, 2.4, 1);
    aq(G, 'z', ZD, DOOR[0], DOOR[1], 2.45, 3.85, 1);
  }
  { const S = 'vcS', y1 = 3.9;
    for (const x of [DOOR[0], 264.85, 266.95, DOOR[1] - 0.05]) fx(x, FL, ZD - 0.04, x + 0.05, y1, ZD + 0.04, S, STEEL);
    fx(DOOR[0], 2.4, ZD - 0.04, DOOR[1], 2.46, ZD + 0.04, S, STEEL); fx(DOOR[0], y1 - 0.05, ZD - 0.04, DOOR[1], y1, ZD + 0.04, S, STEEL);
    for (const x of [264.88, 266.92]) { fx(x - 0.03, FL, ZD + 0.95, x + 0.03, 2.4, ZD + 1.02, S, STEEL); fx(x - 0.03, 2.34, ZD, x + 0.03, 2.4, ZD + 1.0, S, STEEL); beam(S, [x, 0.9, ZD + 0.85], [x, 1.6, ZD + 0.85], 0.03, STEEL); }
  }
  hit(DOOR[0], ZW, 264.85, ZI, 0, 2.4); hit(266.95, ZW, DOOR[1], ZI, 0, 2.4);
  hit(264.86, ZD, 264.94, ZD + 1.0, 0, 2.4); hit(266.86, ZD, 266.94, ZD + 1.0, 0, 2.4);

  yield;
  // ---------------------------------------------------------------- window bars, piers, drum lamps, linear pendants
  for (const [a, b] of PIERS) { fx(a, FL, ZI, b, CB, 384.3, 'vc', PIER); hit(a, ZI, b, 384.3, 0, CB); }
  const stool = (x, z, ry, h = 0.75) => {
    rb(x, h, z, 0.38, 0.05, 0.36, ry, 'vc', TEAL);
    const bk = L(x, z, ry, 0, 0.17); rb(bk[0], h + 0.2, bk[1], 0.36, 0.34, 0.04, ry, 'vc', TEAL);
    beam('vcS', [x, FL, z], [x, h - 0.03, z], 0.05, STEEL);
    rb(x, FL + 0.01, z, 0.4, 0.02, 0.4, ry, 'vcS', DST); rb(x, h - 0.45, z, 0.34, 0.02, 0.34, ry, 'vcS', STEEL);
  };
  WIN.forEach(([a, b]) => {
    fx(a, FL, ZI, b, 1.02, 384.22, 'vc', GRY); fx(a, 1.02, ZI, b, 1.07, 384.3, 'vc', QZ);
    hit(a, ZI, b, 384.3, 0, 1.07);
    for (const f of [1 / 3, 2 / 3]) { const x = a + (b - a) * f; fx(x - 0.01, 1.07, ZI + 0.02, x + 0.01, 1.55, 384.2, 'frost'); }
    for (const f of [1 / 6, 1 / 2, 5 / 6]) stool(a + (b - a) * f, 384.75, 0);
    // drum lamp at the west end; linear pendant along the windows (photo 4351)
    const lx = a + 0.32; beam('vcS', [lx, 1.07, 384.0], [lx, 1.32, 384.0], 0.03, STEEL); CY('shade', lx, 384.0, 0.21, 1.32, 1.68, 10);
    fx(a + 0.25, 3.2, 385.85, b - 0.25, 3.26, 385.95, 'vc', WH); Q('light', 'y', 3.199, a + 0.28, b - 0.28, 385.86, 385.94, -1);
    for (const x of [a + 0.6, b - 0.6]) beam('vcS', [x, 3.26, 385.9], [x, CE, 385.9], 0.012, DST);
  });

  yield;
  // ---------------------------------------------------------------- ceilings: black window band, tile, lobby plaster, downlights
  Q('vc', 'y', CB, XA, XE1, ZI, ZB, -1, BLK);
  Q('vc', 'z', ZB, XA, XE1, CE, CB, -1, WH);
  Q('tile', 'y', CE, XA, XLB, ZB, ZLS, -1);
  const COF = [[270.6, 386.4, 274.4, 390.4], [275.6, 386.4, 281.0, 390.4], [283.0, 386.4, 288.4, 390.4]];
  if (!dry) wallRect(B('tile'), 'y', CE, XE0, XE1, ZB, ZS1, COF, -1);
  Q('vc', 'y', CE, XLB, XC, ZB, CZ0, -1, WH);
  Q('vc', 'y', CE, XLB, VX0, CZ0, ZS1, -1, WH);
  Q('vc', 'y', CE, VX0, XC, CZ1, ZS1, -1, WH);
  const NA = 14, ax = (i) => VX0 + ((CX0 - VX0) * i) / NA;
  for (let i = 0; i < NA; i++) {
    const x0 = ax(i), x1 = ax(i + 1), z0 = zArc(x0), z1 = zArc(x1), n = [-(z1 - z0), 0, x1 - x0];
    QN('vc', [x0, CE, CZ0], [x1, CE, CZ0], [x1, CE, z1], [x0, CE, z0], [0, -1, 0], WH); // arc fill
    QN('vc', [x0, 3.4, z0], [x1, 3.4, z1], [x1, CE, z1], [x0, CE, z0], n, NAV); // navy downstand
    QN('vc', [x0, 3.4, z0 - 0.08], [x1, 3.4, z1 - 0.08], [x1, 3.4, z1], [x0, 3.4, z0], [0, -1, 0], NAV);
    QN('vc', [x0, CE, z0], [x1, CE, z1], [x1, CE2, z1], [x0, CE2, z0], n, WH); // void fascia to the upper ceiling
  }
  Q('vc', 'x', VX0, zArc(VX0), CZ1, 3.4, CE, 1, NAV); Q('vc', 'y', 3.4, VX0 - 0.08, VX0, zArc(VX0), CZ1, -1, NAV);
  Q('wood', 'x', VX0 + 0.01, zArc(VX0), ZS1, CE, CE2, 1); // maple-clad void walls
  for (let z = zArc(VX0) + 1.2; z < ZS1 - 0.2; z += 1.2) Q('vc', 'x', VX0 + 0.015, z - 0.012, z + 0.012, CE, CE2, 1, BLK);
  Q('vc', 'z', CZ1, VX0, SCX, CE, L2, -1, WH); Q('vc', 'z', CZ1, SCX, CX0, CE, L2 - ST, -1, WH);
  Q('wood', 'z', ZS1 - 0.01, VX0, CX0, L2, CE2, -1);
  for (let x = VX0 + 1.2; x < CX0 - 0.2; x += 1.2) Q('vc', 'z', ZS1 - 0.015, x - 0.012, x + 0.012, L2, CE2, -1, BLK);
  Q('vc', 'x', CX0, CZ1, ZS1, L2, CE2, -1, WH);
  Q('tile', 'y', CE2, VX0, CX0, CZ0, ZS1, -1);
  // coffers: black recess, maple slats (running east-west), LED lines
  for (const [x0, z0, x1, z1] of COF) {
    Q('vc', 'y', 3.92, x0, x1, z0, z1, -1, BLK);
    for (const [ax2, c, a, b, n] of [['z', z0, x0, x1, 1], ['z', z1, x0, x1, -1], ['x', x0, z0, z1, 1], ['x', x1, z0, z1, -1]]) Q('vc', ax2, c, a, b, CE, 3.92, n, BLK);
    for (let z = z0 + 0.08; z < z1 - 0.05; z += 0.11) fx(x0, 3.82, z, x1, 3.88, z + 0.07, 'wood');
    for (const z of [z0 + 0.03, z1 - 0.03]) Q('light', 'y', 3.915, x0 + 0.1, x1 - 0.1, z - 0.015, z + 0.015, -1);
  }
  // lounge: suspended maple-slat cloud with LED edges over the deep lounge
  const CL = [248.0, 391.4, 255.6, 395.6], CLY = 3.42;
  { const [x0, z0, x1, z1] = CL;
    Q('vc', 'y', CLY + 0.06, x0, x1, z0, z1, -1, BLK);
    for (const [ax2, c, a, b, n] of [['z', z0, x0, x1, -1], ['z', z1, x0, x1, 1], ['x', x0, z0, z1, -1], ['x', x1, z0, z1, 1]]) Q('vc', ax2, c, a, b, CLY - 0.04, CLY + 0.06, n, BLK);
    for (let z = z0 + 0.06; z < z1 - 0.05; z += 0.11) fx(x0 + 0.05, CLY - 0.03, z, x1 - 0.05, CLY + 0.03, z + 0.07, 'wood');
    for (const z of [z0 + 0.12, z1 - 0.12]) Q('light', 'y', CLY - 0.035, x0 + 0.2, x1 - 0.2, z - 0.015, z + 0.015, -1);
    for (const [x, z] of [[x0 + 0.3, z0 + 0.3], [x1 - 0.3, z0 + 0.3], [x0 + 0.3, z1 - 0.3], [x1 - 0.3, z1 - 0.3]]) beam('vcS', [x, CLY + 0.06, z], [x, CE, z], 0.01, DST);
  }
  for (let x = 246.4; x < XLB; x += 2.4) for (const z of [386.4, 388.8, 391.2, 393.6, 396.0]) {
    if (x > CL[0] - 0.2 && x < CL[2] + 0.2 && z > CL[1] - 0.2 && z < CL[3] + 0.2) continue;
    dl(x, z, CE - 0.005);
  }
  for (let x = 271.0; x < XE1; x += 2.4) for (const z of [386.4, 388.8, 391.2, 393.6]) {
    if (COF.some(([a, b, c, d]) => x > a - 0.2 && x < c + 0.2 && z > b - 0.2 && z < d + 0.2)) continue;
    if (z > 393 && x > TB0 - 0.3 && x < 293.6) continue;
    dl(x, z, CE - 0.005);
  }
  for (const x of [258.6, 261.0, 263.4, 265.8, 268.2]) for (const z of [386.0, 388.4]) dl(x, z, CE - 0.005);
  for (const x of [258.6, 261.1, 265.8, 268.2]) dl(x, 397.6, CE - 0.005);
  for (const [x, z] of [[261.0, 392.4], [264.6, 392.0], [260.6, 397.6], [264.0, 397.6], [265.2, 395.2]]) dl(x, z, CE2 - 0.005, 0.16);

  yield;
  // ---------------------------------------------------------------- walls: lounge, lobby, corridor, core + mural, partition, east wing
  Q('vc', 'x', XA, ZI, ZLS, FL, CB, 1, WH);
  Q('vc', 'z', ZLS, XA, XLB, FL, CE, -1, WH);
  // blue wall stub (west face blue under a navy band, east face white, navy end) and the circle-lattice screen
  Q('vc', 'x', 257.4, ZI, 388.0, FL, 3.4, -1, BLU); Q('vc', 'x', 257.4, ZI, 388.0, 3.4, CB, -1, NAV);
  Q('vc', 'x', 257.6, ZI, 388.0, FL, CB, 1, WH); Q('vc', 'z', 388.0, 257.4, 257.6, FL, CE, 1, NAV);
  hit(257.4, ZI, 257.6, 388.0, 0, CB);
  Q('lattice', 'x', XLB, 388.4, 390.2, 0.3, 3.4, -1, null, [[0, 0], [1.8, 0], [1.8, 3.1], [0, 3.1]]);
  fx(257.47, 0.25, 388.35, 257.53, 3.45, 388.4, 'vcS', STEEL); fx(257.47, 0.25, 390.2, 257.53, 3.45, 390.25, 'vcS', STEEL);
  fx(257.47, 3.4, 388.35, 257.53, 3.45, 390.25, 'vcS', STEEL); fx(257.47, 0.25, 388.35, 257.53, 0.3, 390.25, 'vcS', STEEL);
  beam('vcS', [257.5, 3.45, 389.3], [257.5, CE, 389.3], 0.02, STEEL);
  hit(257.45, 388.35, 257.55, 390.25, 0, 3.45);
  Q('vc', 'x', XLB, ZLS, ZS1, FL, CE, 1, WH);
  // corridor: south wall with two lifts, east end with the Daniels poster
  Q('vc', 'z', ZS1, XLB, XC, FL, CE, -1, WH);
  // donor wall west of the lifts: maple backer, navy name panel, gold rail
  Q('wood', 'z', ZS1 - 0.02, 257.8, 263.3, 0.35, 3.3, -1);
  Q('donor', 'z', ZS1 - 0.04, 258.6, 262.5, 0.95, 2.9, -1, null, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  fx(258.55, 0.9, ZS1 - 0.05, 262.55, 0.95, ZS1 - 0.02, 'vcS', c3(0xcfb991)); fx(258.55, 2.9, ZS1 - 0.05, 262.55, 2.95, ZS1 - 0.02, 'vcS', c3(0xcfb991));
  for (const x0 of [263.6, 267.4]) {
    fx(x0, FL, ZS1 - 0.05, x0 + 1.4, 2.55, ZS1, 'vcS', STEEL);
    Q('vcS', 'z', ZS1 - 0.055, x0 + 0.1, x0 + 0.69, FL, 2.4, -1, c3(0xa9adb1)); Q('vcS', 'z', ZS1 - 0.055, x0 + 0.71, x0 + 1.3, FL, 2.4, -1, c3(0xa9adb1));
    fx(x0 + 1.5, 1.0, ZS1 - 0.03, x0 + 1.6, 1.25, ZS1, 'vcS', STEEL);
  }
  Q('vc', 'x', XC, CZ1, ZS1, FL, CE, -1, WH);
  Q('sign', 'x', XC - 0.03, 397.0, 398.2, 0.7, 2.75, -1, null, [[0, 0], [0.25, 0], [0.25, 0.4375], [0, 0.4375]]);
  fx(XC - 0.03, 0.66, 396.96, XC, 2.79, 398.24, 'vcS', DST);
  // lift core: north and south faces, mural west face (double height)
  Q('vc', 'z', CZ0, CX0, XC, FL, CE, -1, WH);
  Q('vc', 'z', CZ1, CX0, XC, FL, CE, 1, WH);
  Q('mural', 'x', CX0, CZ0, CZ1, FL, CE2, -1, null, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  // lobby / east wing partition (opening z 385.4..389.6, head 3.0)
  if (!dry) {
    wallRect(B('vc'), 'x', XC, ZI, CZ0, FL, CB, [[385.4, 0, 389.6, 3.0]], -1, WH);
    wallRect(B('vc'), 'x', XE0, ZI, ZS1, FL, CB, [[385.4, 0, 389.6, 3.0]], 1, WH);
    const V = B('vc');
    aq(V, 'z', 385.4, XC, XE0, FL, 3.0, 1, undefined, WH); aq(V, 'z', 389.6, XC, XE0, FL, 3.0, -1, undefined, WH); aq(V, 'y', 3.0, XC, XE0, 385.4, 389.6, -1, undefined, WH);
  }
  hit(XC, ZI, XE0, 385.4, 0, CB); hit(XC, 389.6, XE0, ZS1, 0, CB); hit(XC, 385.4, XE0, 389.6, 3.0, CB, fl);
  Q('vc', 'x', XE1, ZI, ZS1, FL, CB, -1, WH);
  Q('vc', 'z', ZS1, XE0, XE1, FL, CE, -1, WH);

  yield;
  // ---------------------------------------------------------------- the helical stair, planter and sculpture
  const SP = (r, t, y) => [SCX + r * Math.cos(t), y, SCZ + r * Math.sin(t)];
  const ys = (t) => yAt(t) - 0.3;
  for (let k = 0; k < NS; k++) {
    const t0 = TS + k * DT, t1 = t0 + DT, tm = (t0 + t1) / 2, y = FL + (k + 1) * SH;
    if (!dry) {
      const Tr = B('terr'), V = B('vc'), Fr = B('frost');
      for (const [a, b] of [[t0, tm], [tm, t1]]) qn(Tr, SP(RI, a, y), SP(RO, a, y), SP(RO, b, y), SP(RI, b, y), [0, 1, 0]);
      qn(V, SP(RI, t0, y - SH), SP(RO, t0, y - SH), SP(RO, t0, y), SP(RI, t0, y), [Math.sin(t0), 0, -Math.cos(t0)], undefined, WH);
      const b0 = Math.max(FL, ys(t0)), b1 = Math.max(FL, ys(t1));
      qn(V, SP(RI, t0, b0), SP(RI, t1, b1), SP(RI, t1, y), SP(RI, t0, y), [-Math.cos(tm), 0, -Math.sin(tm)], undefined, WH);
      const g0 = yAt(t0) + SH + 0.95, g1 = yAt(t1) + SH + 0.95, rg = RI + 0.03;
      qn(Fr, SP(rg, t0, y), SP(rg, t1, y), SP(rg, t1, g1), SP(rg, t0, g0), [-Math.cos(tm), 0, -Math.sin(tm)]);
      K.beam(B('vcS'), SP(rg, t0, g0 + 0.03), SP(rg, t1, g1 + 0.03), 0.045, STEEL);
    }
    const RO2 = RO / Math.cos(DT / 2);
    hitP([[SCX + RI * Math.cos(t0), SCZ + RI * Math.sin(t0)], [SCX + RO * Math.cos(t0), SCZ + RO * Math.sin(t0)], [SCX + RO2 * Math.cos(tm), SCZ + RO2 * Math.sin(tm)],
      [SCX + RO * Math.cos(t1), SCZ + RO * Math.sin(t1)], [SCX + RI * Math.cos(t1), SCZ + RI * Math.sin(t1)]], 0, y, { noNav: true });
    const arcP = (r0, r1) => [[r0, t0], [r1, t0], [r1, t1], [r0, t1]].map(([r, t]) => [SCX + r * Math.cos(t), SCZ + r * Math.sin(t)]);
    hitP(arcP(0.88, RI), 0, y + 1.0, { noNav: true });
    hitP(arcP(RO, RO + 0.12), 0, y + 1.1, { noNav: true });
  }
  if (!dry) {
    const V = B('vc'), NSEG = 52, R2 = RO + 0.1, bot = (t) => Math.max(FL, yAt(t) - 0.45), top = (t) => yAt(t) + SH + 1.0;
    for (let i = 0; i < NSEG; i++) {
      const t0 = TS + (TD * i) / NSEG, t1 = TS + (TD * (i + 1)) / NSEG, tm = (t0 + t1) / 2, c = Math.cos(tm), s = Math.sin(tm);
      if (ys(t1) > FL + 0.02) qn(V, SP(RI, t0, Math.max(FL, ys(t0))), SP(RO, t0, Math.max(FL, ys(t0))), SP(RO, t1, ys(t1)), SP(RI, t1, ys(t1)), [0, -1, 0], undefined, WH);
      qn(V, SP(RO, t0, bot(t0)), SP(RO, t1, bot(t1)), SP(RO, t1, top(t1)), SP(RO, t0, top(t0)), [-c, 0, -s], undefined, WH);
      qn(V, SP(R2, t0, bot(t0)), SP(R2, t1, bot(t1)), SP(R2, t1, top(t1)), SP(R2, t0, top(t0)), [c, 0, s], undefined, WH);
      qn(V, SP(RO, t0, top(t0)), SP(R2, t0, top(t0)), SP(R2, t1, top(t1)), SP(RO, t1, top(t1)), [0, 1, 0], undefined, WH);
      if (bot(t1) > FL + 0.01) qn(V, SP(RO, t0, bot(t0)), SP(R2, t0, bot(t0)), SP(R2, t1, bot(t1)), SP(RO, t1, bot(t1)), [0, -1, 0], undefined, WH);
    }
    for (const [t, sg] of [[TS, 1], [TS + TD, -1]]) qn(V, SP(RO, t, bot(t)), SP(R2, t, bot(t)), SP(R2, t, top(t)), SP(RO, t, top(t)), [sg * Math.sin(t), 0, -sg * Math.cos(t)], undefined, WH);
    // planter: white rim, pebble bed, twisting steel sculpture
    cyl(V, SCX, SCZ, 0.85, FL, 0.45, 20, RIM, { top: false });
    cyl(V, SCX, SCZ, 0.75, 0.32, 0.45, 20, RIM, { top: false, inward: true });
    for (let i = 0; i < 20; i++) {
      const a0 = (i / 20) * Math.PI * 2, a1 = ((i + 1) / 20) * Math.PI * 2;
      qn(V, SP(0.75, a0, 0.45), SP(0.85, a0, 0.45), SP(0.85, a1, 0.45), SP(0.75, a1, 0.45), [0, 1, 0], undefined, RIM);
      tn(B('pebble'), [SCX, 0.32, SCZ], SP(0.75, a0, 0.32), SP(0.75, a1, 0.32), [0, 1, 0], [SCX, SCZ], [SCX + 0.75 * Math.cos(a0), SCZ + 0.75 * Math.sin(a0)], [SCX + 0.75 * Math.cos(a1), SCZ + 0.75 * Math.sin(a1)]);
    }
    const S = B('vcS');
    for (const ph of [0, Math.PI]) for (let i = 0; i < 28; i++) {
      const h = (j) => [SCX + 0.22 * Math.cos(ph + j * 0.4), 0.4 + (2.0 * j) / 28, SCZ + 0.22 * Math.sin(ph + j * 0.4)];
      K.beam(S, h(i), h(i + 1), 0.06, STEEL);
    }
    K.beam(S, [SCX, 0.32, SCZ], [SCX, 2.5, SCZ], 0.03, STEEL);
  }
  hitP(ring(SCX, SCZ, 0.86, 12), 0, 0.5);

  yield;
  // ---------------------------------------------------------------- landing stub at 5.4: slabs, edges, glass guards, doors
  Q('terr', 'y', L2, SCX, CX0, SCZ, CZ1, 1); Q('terr', 'y', L2, VX0, CX0, CZ1, ZS1, 1);
  Q('vc', 'y', L2 - ST, SCX, CX0, SCZ, CZ1, -1, WH);
  Q('vc', 'x', SCX, SCZ, CZ1, L2 - ST, L2, -1, WH); Q('vc', 'z', SCZ, SCX, CX0, L2 - ST, L2, -1, WH);
  hit(SCX, SCZ, CX0, CZ1, L2 - ST, L2, fl); hit(VX0, CZ1, CX0, ZS1, L2 - ST, L2, fl);
  const guard = (x0, z0, x1, z1) => {
    const alongX = x1 - x0 > z1 - z0, c = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
    if (!dry) { if (alongX) aq(B('frost'), 'z', c, x0, x1, L2 + 0.05, L2 + 1.05, 1); else aq(B('frost'), 'x', c, z0, z1, L2 + 0.05, L2 + 1.05, 1); }
    const P3 = (s, y) => (alongX ? [s, y, c] : [c, y, s]), a = alongX ? x0 : z0, b = alongX ? x1 : z1;
    beam('vcS', P3(a, L2 + 1.08), P3(b, L2 + 1.08), 0.05, STEEL);
    if (alongX) fx(x0, L2, c - 0.04, x1, L2 + 0.06, c + 0.04, 'vcS', STEEL); else fx(c - 0.04, L2, z0, c + 0.04, L2 + 0.06, z1, 'vcS', STEEL);
    hit(Math.min(x0, x1) - (alongX ? 0 : 0.06), Math.min(z0, z1) - (alongX ? 0.06 : 0), Math.max(x0, x1) + (alongX ? 0 : 0.06), Math.max(z0, z1) + (alongX ? 0.06 : 0), L2, L2 + 1.1);
  };
  guard(SCX + 0.06, SCZ, SCX + 0.06, CZ1); guard(SCX, SCZ + 0.06, 263.6, SCZ + 0.06); guard(RO + SCX, SCZ + 0.06, CX0, SCZ + 0.06); guard(VX0, CZ1 + 0.06, SCX, CZ1 + 0.06);
  const doorX = (x, z, n) => {
    const d = x + n * 0.02;
    Q('wood', 'x', d, z - 0.5, z + 0.5, L2, L2 + 2.25, n);
    fx(Math.min(x, d), L2, z - 0.57, Math.max(x, d) + 0.01, L2 + 2.32, z - 0.5, 'vc', DST); fx(Math.min(x, d), L2, z + 0.5, Math.max(x, d) + 0.01, L2 + 2.32, z + 0.57, 'vc', DST);
    fx(Math.min(x, d), L2 + 2.25, z - 0.5, Math.max(x, d) + 0.01, L2 + 2.32, z + 0.5, 'vc', DST);
    fx(Math.min(d, d + n * 0.06), L2 + 1.0, z - 0.42, Math.max(d, d + n * 0.06), L2 + 1.04, z - 0.3, 'vcS', STEEL);
  };
  doorX(VX0, 397.6, 1); doorX(CX0, 397.6, -1);

  yield;
  // ---------------------------------------------------------------- team rooms (glass fronts + booth alcoves), blue LED fascia
  // density pass (photos 4374 / 4383): taller, wider glass with a white door mullion, a pull and a frosted manifestation
  // band so the glass reads as glass at a grazing angle; bright rooms (vcE finishes) with blue / teal chairs; the former
  // closed service block (TB1..PX1) is a fifth glass meeting room, with a lit display case on its east face
  const holes = [];
  /** glass front of one room: hole gl (trapezoid, CCW from bottom left), door mullion at xm, pull at xp */
  const glassFront = (gl, xm, xp) => {
    holes.push(gl);
    if (dry) return;
    const G = B('glass'); qn(G, [gl[0][0], gl[0][1], 394.58], [gl[1][0], gl[1][1], 394.58], [gl[2][0], gl[2][1], 394.58], [gl[3][0], gl[3][1], 394.58], [0, 0, -1]);
    fx(xm - 0.025, FL, 394.53, xm + 0.025, gl[2][1], 394.63, 'vc', WH); // door mullion
    fx(Math.max(gl[0][0], gl[3][0]) + 0.02, 2.2, 394.54, gl[1][0] - 0.02, 2.24, 394.62, 'vc', WH); // door head / transom rail
    K.beam(B('vcS'), [xp, 0.9, 394.53], [xp, 1.7, 394.53], 0.03, STEEL); K.beam(B('vcS'), [xp, 0.9, 394.63], [xp, 1.7, 394.63], 0.03, STEEL);
    aq(B('frost'), 'z', 394.565, Math.max(gl[0][0], gl[3][0]) + 0.02, gl[1][0] - 0.02, 1.08, 1.38, -1); // manifestation band
  };
  const reveals = (h) => {
    if (dry) return;
    const V = B('vc');
    for (let i = 1; i < 4; i++) {
      const a = h[i], b = h[(i + 1) % 4], cx = h.reduce((s, p) => s + p[0], 0) / 4, cy = h.reduce((s, p) => s + p[1], 0) / 4;
      const ex = b[0] - a[0], ey = b[1] - a[1]; let nx = ey, ny = -ex; if (nx * (cx - a[0]) + ny * (cy - a[1]) < 0) { nx = -nx; ny = -ny; }
      qn(V, [a[0], a[1], TF], [b[0], b[1], TF], [b[0], b[1], TF2], [a[0], a[1], TF2], [nx, ny, 0], undefined, WH);
    }
  };
  /** bright room box behind the glass, x0..x1 */
  const roomBox = (x0, x1) => {
    Q('vcE', 'y', 3.0, x0, x1, TF2, ZS1, -1, WH);
    Q('vcE', 'x', x0 + 0.02, TF2, ZS1, FL, 3.0, 1, WH); Q('vcE', 'x', x1 - 0.02, TF2, ZS1, FL, 3.0, -1, WH);
    Q('vcE', 'z', ZS1 - 0.01, x0 + 0.02, x1 - 0.02, FL, 3.0, -1, WH);
  };
  const chair = (cx, cz, ry, col) => {
    rb(cx, 0.45, cz, 0.44, 0.06, 0.42, ry, 'vc', col); const bk = L(cx, cz, ry, 0, -0.2); rb(bk[0], 0.75, bk[1], 0.44, 0.5, 0.05, ry, 'vc', col);
    beam('vcS', [cx, FL, cz], [cx, 0.42, cz], 0.04, STEEL);
  };
  /** wall display facing -x on the plane x = xw (the room's east side), black bezel, glowing team-project screen */
  const wallScreen = (xw, z0, z1) => {
    fx(xw - 0.04, 1.3, z0, xw - 0.005, 2.05, z1, 'vc', BLK);
    Q('sign', 'x', xw - 0.042, z0 + 0.04, z1 - 0.04, 1.34, 2.01, -1, null, [[0.5, 0], [1, 0], [1, 0.4375], [0.5, 0.4375]]);
  };
  /** white drum pendant (lit underside) on a cable from the room ceiling */
  const pendant = (x, z) => {
    CY('shade', x, z, 0.24, 2.12, 2.32, 12); Q('light', 'y', 2.118, x - 0.15, x + 0.15, z - 0.15, z + 0.15, -1);
    beam('vcS', [x, 2.32, z], [x, 3.0, z], 0.012, DST);
  };
  for (let m = 0; m < 4; m++) {
    const x0 = TB0 + m * TM;
    const gl = [[x0 + 0.3, FL], [x0 + 2.2, FL], [x0 + 2.2, 2.65], [x0 + 0.18, 2.65]], al = [[x0 + 2.45, FL], [x0 + 3.65, FL], [x0 + 3.7, 2.45], [x0 + 2.35, 2.45]];
    glassFront(gl, x0 + 1.25, x0 + 2.0); holes.push(al);
    reveals(gl); reveals(al);
    const AC = m % 2 ? GRN : BLU;
    if (!dry) {
      // alcove box (to z 396.1) in the accent colour. Polish 3: the box uses the brighter vcE finish (same program) so the
      // small deep alcove is not a dark AO pocket; the screen-space AO fades on bright pixels, so this softens the blotch
      const E = B('vcE');
      aq(E, 'z', 396.1, x0 + 2.35, x0 + 3.7, FL, 2.45, -1, undefined, AC);
      aq(E, 'x', x0 + 2.35, TF2, 396.1, FL, 2.45, 1, undefined, AC); aq(E, 'x', x0 + 3.7, TF2, 396.1, FL, 2.45, -1, undefined, AC);
      aq(E, 'y', 2.45, x0 + 2.35, x0 + 3.7, TF2, 396.1, -1, undefined, WH);
      // the alcove's room-side faces (the room wraps round it), so the glass does not show the alcove's inside
      aq(E, 'x', x0 + 2.33, TF2, 396.12, FL, 3.0, -1, undefined, WH); aq(E, 'z', 396.12, x0 + 2.33, x0 + TM - 0.02, FL, 3.0, 1, undefined, WH);
      aq(E, 'y', 2.47, x0 + 2.33, x0 + TM - 0.02, TF2, 396.12, 1, undefined, WH);
    }
    fx(x0 + 2.45, FL, 395.6, x0 + 3.65, 0.45, 396.08, 'fab', FBL); fx(x0 + 2.45, 0.45, 395.95, x0 + 3.65, 1.2, 396.08, 'fab', m % 2 ? LIME : GRN);
    fx(x0 + 2.65, 0.72, 395.0, x0 + 3.45, 0.76, 395.45, 'vc', ORG); beam('vcS', [x0 + 3.05, FL, 395.22], [x0 + 3.05, 0.72, 395.22], 0.05, STEEL);
    Q('light', 'y', 2.445, x0 + 2.85, x0 + 3.2, 395.2, 395.6, -1);
    // room behind the glass: bright box, light panel, table + chairs, screen
    roomBox(x0, x0 + TM);
    Q('light', 'y', 2.995, x0 + 0.7, x0 + 1.9, 396.4, 397.4, -1);
    Q('sign', 'z', ZS1 - 0.02, x0 + 0.5, x0 + 2.1, 1.1, 2.0, -1, null, [[1, 0], [0.5, 0], [0.5, 0.4375], [1, 0.4375]]);
    fx(x0 + 0.6, 0.72, 396.6, x0 + 2.2, 0.76, 397.5, 'vc', WH); beam('vcS', [x0 + 1.4, FL, 397.05], [x0 + 1.4, 0.72, 397.05], 0.07, STEEL);
    const CC = m % 2 ? TEAL : FBL;
    for (const [cx, cz, ry] of [[x0 + 1.0, 396.25, 0], [x0 + 1.8, 396.25, 0], [x0 + 1.0, 397.85, Math.PI], [x0 + 1.8, 397.85, Math.PI]]) chair(cx, cz, ry, CC);
    // polish 3: things that read above the frosted band from the corridor: a wall display on the alcove's room-side face
    // just inside the glass, and a drum pendant over the table
    wallScreen(x0 + 2.33, 394.95, 395.95);
    pendant(x0 + 1.4, 397.05);
    // colliders: room solid, alcove open to the seat
    hit(x0, TF, x0 + 2.4, ZS1, 0, CB); hit(x0 + 3.7, TF, x0 + TM, ZS1, 0, CB); hit(x0 + 2.4, 396.1, x0 + 3.7, ZS1, 0, CB);
    hit(x0 + 2.4, TF, x0 + 3.7, 396.1, 2.45, CB, fl); hit(x0 + 2.45, 395.6, x0 + 3.65, 396.1, 0, 1.2);
  }
  // fifth room in the former service block (TB1..PX1): glass meeting room, long table, six chairs, screen
  { const gl = [[TB1 + 0.3, FL], [PX1 - 0.3, FL], [PX1 - 0.3, 2.65], [TB1 + 0.3, 2.65]];
    glassFront(gl, PX1 - 1.25, PX1 - 0.5); reveals(gl);
    roomBox(TB1, PX1);
    Q('light', 'y', 2.995, TB1 + 1.0, PX1 - 1.0, 396.2, 397.4, -1);
    Q('sign', 'z', ZS1 - 0.02, TB1 + 1.2, PX1 - 1.2, 1.05, 2.15, -1, null, [[1, 0], [0.5, 0], [0.5, 0.4375], [1, 0.4375]]);
    fx(TB1 + 0.8, 0.72, 396.2, PX1 - 0.8, 0.76, 397.3, 'wood'); for (const x of [TB1 + 1.3, PX1 - 1.3]) beam('vcS', [x, FL, 396.75], [x, 0.72, 396.75], 0.07, STEEL);
    for (const f of [0.28, 0.5, 0.72]) { const x = TB1 + (PX1 - TB1) * f; chair(x, 395.85, 0, ORG); chair(x, 397.65, Math.PI, ORG); }
    wallScreen(PX1 - 0.02, 394.95, 396.15);
    pendant(TB1 + 1.6, 396.75); pendant(PX1 - 1.6, 396.75);
  }
  if (!dry) {
    const outer = [[TB0, 0], [PX1, 0], [PX1, 3.0], [TB0, 3.0]];
    shapeZ(B('vc'), TF, outer, holes, -1, WH); shapeZ(B('vc'), TF2, outer, holes, 1, WH);
  }
  Q('vc', 'x', TB0, TF, ZS1, FL, CE, -1, WH);
  Q('vc', 'x', PX1, TF, ZS1, FL, CE, 1, WH);
  hit(TB1, TF, PX1, ZS1, 0, CB);
  fx(TB0, 3.0, 394.15, PX1, CE, TF, 'wood');
  Q('led', 'y', 2.995, TB0, PX1, 394.17, TF2, -1);
  // display case on the meeting room's east face (x PX1, facing the cafe): maple plinth, glass box, white shelves, gold
  // awards and books, light strip under the head, a poster above
  { const xa = PX1, xb = PX1 + 0.48, za = 395.0, zb = 398.0;
    fx(xa, FL, za, xb, 0.9, zb, 'wood');
    if (!dry) {
      const G = B('glass');
      aq(G, 'x', xb, za, zb, 0.9, 2.1, 1); aq(G, 'z', za, xa, xb, 0.9, 2.1, -1); aq(G, 'z', zb, xa, xb, 0.9, 2.1, 1);
      aq(B('vcE'), 'x', xa + 0.01, za, zb, 0.9, 2.1, 1, undefined, WH);
    }
    fx(xa, 2.1, za, xb, 2.2, zb, 'vc', WH); Q('light', 'y', 2.095, xa + 0.06, xb - 0.06, za + 0.1, zb - 0.1, -1);
    fx(xa, 1.48, za + 0.02, xb - 0.02, 1.5, zb - 0.02, 'vc', WH);
    for (const [i, y] of [[0, 0.9], [1, 1.5]]) for (let k = 0; k < 5; k++) {
      const z = za + 0.35 + k * 0.58 + i * 0.2, x = xa + 0.24;
      if ((k + i) % 2) { CY('vc', x, z, 0.09, y, y + 0.03, 8, DST); CY('vc', x, z, 0.035, y + 0.03, y + 0.22, 8, GOLD); CY('vc', x, z, 0.08, y + 0.22, y + 0.34, 8, GOLD); }
      else for (let j = 0; j < 4; j++) fx(x - 0.1, y, z - 0.12 + j * 0.065, x + 0.1, y + 0.24 + (j % 2) * 0.03, z - 0.07 + j * 0.065, 'vc', [NAV, ORG, c3(0xcfb991), TEAL][j]);
    }
    Q('sign', 'x', PX1 + 0.01, 395.6, 397.4, 2.4, 3.35, 1, null, [[0.5, 0], [0.25, 0], [0.25, 0.4375], [0.5, 0.4375]]);
    hit(xa, za, xb, zb, 0, 2.2);
  }

  yield;
  // ---------------------------------------------------------------- maple pod with black reveals, quartz bar, teal stools, cylinder pendants
  if (!dry) {
    // a long slatted box standing free in front of the team block's east end, both ends leaning out (photo 4383):
    // horizontal maple slats (grain along the face) with black reveals every 0.26 m, black edge trims, bar on the east face
    const W = B('wood'), V = B('vc'), lerp = (a, b) => (y) => a + ((b - a) * (y - FL)) / (PH - FL), zN = lerp(PZb, PZt), zS = lerp(PSb, PSt);
    const RV = []; for (let y = FL + 0.26; y < PH - 0.05; y += 0.26) RV.push(y);
    const side = (x, n) => {
      qn(W, [x, FL, PZb], [x, FL, PSb], [x, PH, PSt], [x, PH, PZt], [n, 0, 0], [[0, 0], [0, PSb - PZb], [PH, PSt - PZb], [PH, PZt - PZb]]);
      const xx = x + n * 0.004;
      for (const y of RV) qn(V, [xx, y - 0.011, zN(y - 0.011)], [xx, y - 0.011, zS(y - 0.011)], [xx, y + 0.011, zS(y + 0.011)], [xx, y + 0.011, zN(y + 0.011)], [n, 0, 0], undefined, BLK);
    };
    side(PX0, -1); side(PX1, 1);
    const end = (zb, zt, s, zf) => { // s = -1 north end, +1 south end; normal points out and down
      const sl = Math.hypot(PH - FL, zt - zb), en = [0, -Math.abs(zt - zb) / sl, (s * (PH - FL)) / sl];
      qn(W, [PX0, FL, zb], [PX1, FL, zb], [PX1, PH, zt], [PX0, PH, zt], en, [[0, 0], [0, PX1 - PX0], [sl, PX1 - PX0], [sl, 0]]);
      for (const y of RV) { const za = zf(y - 0.011) + s * 0.004, zc = zf(y + 0.011) + s * 0.004; qn(V, [PX0, y - 0.011, za], [PX1, y - 0.011, za], [PX1, y + 0.011, zc], [PX0, y + 0.011, zc], en, undefined, BLK); }
      for (const x of [PX0, PX1]) beam('vc', [x, FL, zb + s * 0.01], [x, PH, zt + s * 0.01], 0.07, BLK);
      beam('vc', [PX0, PH, zt], [PX1, PH, zt], 0.07, BLK);
    };
    end(PZb, PZt, -1, zN); end(PSb, PSt, 1, zS);
    for (const x of [PX0, PX1]) beam('vc', [x, PH, PZt], [x, PH, PSt], 0.07, BLK);
    Q('vc', 'y', PH, PX0, PX1, PZt, PSt, 1, BLK);
    Q('vc', 'y', CE - 0.01, PX0 - 1.0, PX1 + 1.6, PZt - 0.9, PSt + 0.6, -1, NAV); // dark ceiling panel over the pod and bar
  }
  hitP([[PX0, PZt], [PX1, PZt], [PX1, PSt], [PX0, PSt]], 0, CB);
  fx(PX1, FL, PZb + 0.45, PX1 + 0.5, 1.02, PSb - 0.45, 'wood'); fx(PX1 - 0.02, 1.02, PZb + 0.35, PX1 + 0.62, 1.07, PSb - 0.35, 'vc', QZ);
  hit(PX1, PZb + 0.35, PX1 + 0.62, PSb - 0.35, 0, 1.07);
  for (let i = 0; i < 5; i++) stool(PX1 + 0.98, PZb + 0.8 + i * 0.78, Math.PI / 2);
  for (let i = 0; i < 4; i++) { const x = PX1 + 0.32, z = PZb + 0.75 + i * 1.05; CY('shade', x, z, 0.12, 2.25, 2.6, 10); Q('light', 'y', 2.249, x - 0.08, x + 0.08, z - 0.08, z + 0.08, -1); beam('vcS', [x, 2.6, z], [x, CE, z], 0.012, DST); }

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
  };
  const club = (x, z, ry) => {
    rb(x, 0.3, z, 0.6, 0.24, 0.66, ry, 'print', FBL);
    const bk = L(x, z, ry, 0, 0.32); rb(bk[0], 0.52, bk[1], 0.8, 0.68, 0.18, ry, 'print', FBD);
    for (const s of [-1, 1]) { const p = L(x, z, ry, s * 0.34, 0); rb(p[0], 0.4, p[1], 0.12, 0.44, 0.74, ry, 'print', FBD); rb(p[0], 0.635, p[1], 0.14, 0.03, 0.76, ry, 'wood'); }
    for (const [lx, lz] of [[-0.33, -0.3], [0.33, -0.3], [-0.33, 0.33], [0.33, 0.33]]) { const p = L(x, z, ry, lx, lz); rb(p[0], 0.1, p[1], 0.05, 0.18, 0.05, ry, 'wood'); }
  };
  const roundTable = (x, z, r, h, k = 'vc', col = WH) => { CY(k, x, z, r, h - 0.03, h, 14, col); beam('vcS', [x, FL, z], [x, h - 0.03, z], 0.05, STEEL); CY('vcS', x, z, 0.22, FL, FL + 0.02, 10, DST); };
  const booth = (x0, x1, zA, zB) => { // benches backed at zA (seat to +z) and zB (seat to -z), table between
    for (const [zb, d] of [[zA, 1], [zB, -1]]) {
      // polish 3: the back is no longer one slab: body to 1.36, two top rolls split at mid, vertical channel seams and a
      // horizontal seam just above the lime cushion, on both faces (thin proud strips in a darker blue)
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
  // west lounge
  sectional(249.4, 389.4, 1.6, 150, 300);
  tub(251.0, 389.0, face(249.6 - 251.0, 389.6 - 389.0)); tub(250.4, 390.8, face(249.6 - 250.4, 389.6 - 390.8));
  roundTable(249.6, 389.6, 0.36, 0.45);
  // deep lounge (south): wall booth + club pair
  booth(245.6, 248.0, 394.0, 396.9);
  roundTable(252.2, 395.0, 0.32, 0.5, 'wood'); club(251.3, 395.0, face(1, 0)); club(253.1, 395.0, face(-1, 0));
  for (const x of [251.3, 253.1]) hit(x - 0.4, 394.6, x + 0.4, 395.4, 0, 0.8);
  booth(254.6, 256.8, 393.3, 396.0);
  roundTable(251.6, 387.6, 0.24, 0.55); roundTable(247.6, 392.6, 0.24, 0.55);
  tub(250.4, 396.3, face(0.4, -1)); tub(251.6, 393.6, face(0.3, 1));
  { const x = 256.9, z = 396.4; CY('vc', x, z, 0.25, FL, 0.42, 10, c3(0xe8e6e0)); fx(x - 0.18, 0.42, z - 0.18, x + 0.18, 1.4, z + 0.18, 'fab', c3(0x3f6a34)); }
  booth(253.4, 255.8, 385.85, 388.55);
  { const x = 256.4, z = 389.5, ry = face(-1, 0);
    rb(x, 0.3, z, 0.7, 0.24, 0.66, ry, 'fab', FBL);
    const bk = L(x, z, ry, 0, 0.36); rb(bk[0], 0.72, bk[1], 0.8, 1.42, 0.12, ry, 'fab', FBD);
    for (const s of [-1, 1]) { const p = L(x, z, ry, s * 0.38, 0.05); rb(p[0], 0.62, p[1], 0.08, 1.2, 0.72, ry, 'fab', FBD); }
    const cu = L(x, z, ry, 0, 0.26); rb(cu[0], 0.7, cu[1], 0.6, 0.4, 0.1, ry, 'fab', LIME);
    hitR(x, z, 0.85, 0.85, ry, 0, 1.43);
  }
  // east wing: poster stand, club chairs, sectional + tubs, booths, café tables, credenza + Purdue screen
  { const x = 271.0, z = 385.6;
    Q('sign', 'x', x + 0.02, z - 0.35, z + 0.35, 0.6, 1.7, 1, null, [[0.5, 0], [0.25, 0], [0.25, 0.4375], [0.5, 0.4375]]);
    fx(x - 0.01, 0.56, z - 0.38, x + 0.015, 1.74, z + 0.38, 'vc', BLK);
    beam('vcS', [x - 0.35, FL, z], [x, 1.2, z], 0.03, DST); beam('vcS', [x + 0.1, FL, z - 0.3], [x, 0.6, z - 0.3], 0.03, DST); beam('vcS', [x + 0.1, FL, z + 0.3], [x, 0.6, z + 0.3], 0.03, DST);
  }
  roundTable(275.45, 388.0, 0.32, 0.5, 'wood'); club(274.5, 388.0, face(1, 0)); club(276.4, 388.0, face(-1, 0));
  roundTable(280.5, 388.4, 0.32, 0.5, 'wood'); club(279.6, 388.4, face(1, 0)); club(281.4, 388.4, face(-1, 0)); club(280.5, 389.3, face(0, -1));
  for (const [x, z] of [[274.5, 388.0], [276.4, 388.0], [279.6, 388.4], [281.4, 388.4], [280.5, 389.3]]) hit(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 0, 0.8);
  sectional(287.0, 388.2, 1.9, 20, 160);
  roundTable(287.0, 387.4, 0.36, 0.45);
  for (const [x, z] of [[286.0, 386.35], [287.0, 386.05], [288.0, 386.35]]) tub(x, z, face(287.0 - x, 387.4 - z));
  booth(278.4, 280.6, 390.5, 392.3); booth(270.8, 273.0, 389.9, 391.7);
  booth(274.6, 276.8, 390.0, 391.8); booth(283.4, 285.6, 390.7, 392.5);
  roundTable(282.0, 391.5, 0.3, 0.5, 'wood'); tub(282.0, 390.75, face(0, 1)); tub(282.0, 392.25, face(0, -1));
  // density pass: a tub pair and side table on the runner edge, in front of the sectional (photo 4374 foreground)
  roundTable(287.3, 391.2, 0.3, 0.45);
  for (const x of [286.45, 288.15]) { tub(x, 391.55, face(287.3 - x, 391.2 - 391.55)); hit(x - 0.38, 391.17, x + 0.38, 391.93, 0, 0.8); }
  roundTable(284.4, 389.4, 0.24, 0.55); roundTable(289.6, 389.4, 0.24, 0.55); roundTable(277.9, 388.2, 0.24, 0.55);
  club(275.45, 388.95, face(0, -1)); hit(275.05, 388.55, 275.85, 389.35, 0, 0.8);
  for (const [x, z] of [[294.8, 386.6], [296.2, 394.3], [296.2, 396.6]]) {
    roundTable(x, z, 0.38, 0.74);
    for (const s of [-1, 1]) { const cz = z + s * 0.65, ry = face(0, -s); rb(x, 0.45, cz, 0.42, 0.05, 0.4, ry, 'vc', TEAL); const bk = L(x, cz, ry, 0, 0.19); rb(bk[0], 0.72, bk[1], 0.42, 0.45, 0.04, ry, 'vc', TEAL); for (const lx of [-0.17, 0.17]) for (const lz of [-0.16, 0.16]) { const p = L(x, cz, ry, lx, lz); beam('vcS', [p[0], FL, p[1]], [p[0], 0.43, p[1]], 0.025, STEEL); } }
  }
 
  fx(297.0, FL, 387.6, XE1, 0.74, 391.6, 'wood'); fx(296.97, 0.74, 387.57, XE1, 0.77, 391.63, 'vc', QZ); hit(297.0, 387.6, XE1, 391.6, 0, 0.77);
  fx(297.4, 1.3, 387.95, 297.47, 3.15, 391.25, 'vc', BLK);
  Q('sign', 'x', 297.39, 388.0, 391.2, 1.35, 3.1, -1, null, [[0, 0.4375], [1, 0.4375], [1, 1], [0, 1]]);
  for (const [x, z] of [[XE1 - 0.6, 392.6], [XE1 - 0.6, 398.1]]) { CY('vc', x, z, 0.25, FL, 0.42, 10, c3(0xe8e6e0)); fx(x - 0.18, 0.42, z - 0.18, x + 0.18, 1.4, z + 0.18, 'fab', c3(0x3f6a34)); }

  yield;
  // ---------------------------------------------------------------- lights (8), pools
  const lt = (x, y, z, i, d) => K.light(x, y, z, { intensity: i, distance: d, color: 0xffe2c0, decay: 1.6 });
  lt(251, 3.3, 391.5, 24, 17); // lounge
  lt(262.5, 3.3, 389.0, 28, 16); // lobby
  lt(263, 7.5, 393.5, 30, 18); // stair hall
  lt(277, 3.3, 389, 20, 15); lt(285, 3.3, 389, 20, 15); lt(293, 3.3, 389.5, 19, 15); // east wing
  lt(283, 2.7, 396.6, 14, 12); // team rooms (five, 273..293)
  lt(261.5, 3.2, 397.2, 14, 10); // corridor + donor wall
  for (const [x, z, r, i] of [[251, 391.0, 3.6, 0.16], [262.5, 388.5, 3.6, 0.18], [263.5, 393.0, 3.0, 0.14], [277, 389, 3.4, 0.14], [285, 389, 3.4, 0.14], [293, 389, 3.4, 0.14], [264.5, 397.6, 2.0, 0.14], [293.6, 391.8, 2.2, 0.18]]) K.lightPool(x, z, r, { y: FL + 0.012, intensity: i });
  K.lightPool(264.6, 395.2, 1.8, { y: L2 + 0.012, intensity: 0.12 });

  yield;
  // ---------------------------------------------------------------- camera containment, nav
  K.interior({ x0: XA, z0: ZI, x1: XLB, z1: ZLS }, 0, CB);
  K.interior({ x0: XLB, z0: ZI, x1: XC, z1: ZS1 }, 0, CB);
  K.interior({ x0: VX0, z0: CZ0, x1: CX0, z1: ZS1 }, 0, CE2);
  K.interior({ x0: XC, z0: ZI, x1: XE1, z1: ZS1 }, 0, CB);
  if (dry) {
    const nav = (ax, az, bx, bz, w) => K.navOpen.push([ax, az, bx, bz, w]);
    nav(265.9, 380.0, 265.9, 388.0, 2.0);
    nav(247.0, 389.0, 269.0, 389.0, 3.0);
    nav(265.9, 388.0, 265.9, 397.6, 1.5);
    nav(258.5, 397.6, 269.0, 397.6, 1.8);
    nav(269.0, 387.5, 296.0, 387.5, 2.5);
  }
}
