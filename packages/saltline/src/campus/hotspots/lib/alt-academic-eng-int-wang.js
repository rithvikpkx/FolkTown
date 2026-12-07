// Seng-Liang Wang Hall: walk-in ground lobby behind the entrance tower's west door and the Purdue Engineering Professional
// Education (ProEd) suite on the second floor (team alt/academic-eng; wang.js is ours too). Lazy interior (hifi/hotspots.js
// "Lazy interiors": colliders eager, meshes lazy): wangInterior() runs plan() once on a DRY interior kit (colliders,
// interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on three MESH-ONLY kits (lobby, stair,
// suite) sharing one material set, sliced (plan is a function*, yields between rooms; runPlan builds ~6 ms a frame) the first
// time the camera comes near; the canvases are painted one per slice in interior.warm. build() returns `floors` so a camera
// inside sees only the floor its eye is on (the lobby, or the suite); the stair enclosure is always shown. plan() is
// deterministic (seeded rng only).
// Frame: wang.js's st frame (s along U = NW, t along V = NE; W(s, t) = s U + t V) = kit origin [0, 0], yaw atan2(Vx, Vz), so
// local x = s and local z = t; y above grade (wang.js is not terrain-aware; the plaza is y 0.03).
// Refs (reference/alt/wang/, sources.txt; CSO Architects project photos, needs-clearance): cso-03 (the huddle room open to the
// corridor: white oval high table, grey drafting stools with orange seats, a dual-monitor cart, a white shelf with orange
// backs, glass offices along the corridor), cso-04 (the corridor: white wall, grey-brown textured carpet tile, 2 x 2 tile
// ceiling with troffers; the navy wall with clear acrylic panels of big white stacked words, a white circle-relief panel and
// the wood "PURDUE ENGINEERING PROFESSIONAL EDUCATION" plaque with the mission text in steel letters), cso-05 (the open
// workspace: white benching desks with frosted screens, blue task chairs, lime armchairs by the windows, glass offices),
// cso-06 (the cafe: red box soffit with linear LEDs and pendants, orange end wall, multicolour glass-tile backsplash, fridge,
// granite waterfall bar on a pale floor pad with white stools), cso-07 (the maker lab: green walls, butcher-block benches on
// black tool chests, white cabinets, orange cord reels, grey floor, the interior window).
// No floor plan was found, so the layout is INFERRED (docs/alt/academic-eng/interiors.md): the ground lobby is generic
// ("layout inferred"); a 26-riser stair in an enclosure behind the lobby rises toward -s to the second floor (4.9); the suite
// fills s 152..190 behind the Northwestern Ave windows (open floor + cafe), a corridor (t 316.7..319) with the navy wall,
// glass offices (not walkable), the maker lab behind glass (not walkable) and the walk-in huddle room.
import { Color, DoubleSide, Group, MeshStandardMaterial } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';

const YAW = Math.atan2(0.7714101, -0.6363383); // wang.js W(): U = [-0.6363383, -0.7714101], V = [0.7714101, -0.6363383]

// ---------------------------------------------------------------- plan (local x = s, z = t)
// levels: lobby floor, lobby ceiling, second floor, its ceiling; the 26-riser stair (two flights of 13, a mid landing)
const E = 0.05, LCE = 4.3, F2 = 4.9, CE = 7.6, NR = 26, RH = (F2 - E) / NR, TR = 0.29;
// the tower's recessed storefront (wang.js: glass 1.4 behind the tower face t 305.2) and its limestone piers / bays (s)
const TF = 305.2, TG = 306.6, PIERS = [[178.4, 179.6], [186.47, 187.47], [190.03, 191.03], [197.9, 199.1]];
const D0 = 182.03, D1 = 184.03, DH = 2.7, DC2 = 194.465; // the open west door (bay 0), the closed east door (bay 2)
// lobby, stair enclosure (foot landing at the east end, flights rising toward -s, top landing at the west end)
const LS0 = 178.4, LS1 = 199.1, LT1 = 314.9, ST0 = 186, ST1 = 199.1, SZ0 = 314.9, SZ1 = 316.7;
const SF = 197.05, SM1 = SF - 12 * TR, SM0 = SM1 - 1.2, STP = SM0 - 12 * TR; // first riser, mid landing, top riser (188.89)
const SO0 = 197.2, SO1 = 199.0, SU0 = 186.3, SU1 = 188.5; // the enclosure's openings: from the lobby, onto the corridor
// suite: window wall, open floor, cafe bay, corridor, huddle room, maker lab, glass offices
const WT = 307.95, OS0 = 152, OS1 = 182, CS0 = 175.5, CT0 = 309.6;
const KS0 = 172, KS1 = 190, KT0 = 316.7, KT1 = 319, HS0 = 184.5, HT1 = 323.5, BS0 = 175, BT1 = 325, OT1 = 320.8;
const SILL = 5.75; // wang.js floor 2-3 windows: 5.75..11.4 (two-storey pairs; the ceiling cuts them here)
const WCEN = [155.37, 161.83, 168.3, 174.77], WPAIR = (c) => [[c - 2.51, c - 0.16], [c + 0.16, c + 2.51]];

const c3 = (h) => new Color(h).toArray();
const WH = c3(0xeeeee8), W1 = c3(0xffffff), BLK = c3(0x141516), DST = c3(0x2e3034), STEEL = c3(0xbfc3c7), ALU = c3(0xc9ccce);
const NAVY = c3(0x1e2844), ORNG = c3(0xe0682a), ORS = c3(0xf08a2c), RED = c3(0xb02428), LIME = c3(0xa4c43c), BLUEC = c3(0x2c5aa8);
const GRNL = c3(0x5f9a3e), GBASE = c3(0x5e6064), CARP = c3(0xaaa298), CARPD = c3(0x8c867e), PORC = c3(0xd6d3cc), PALE = c3(0xe9e5dc);
const LABF = c3(0x9a9b99), GTER = c3(0xb2b0aa), DTER = c3(0x7e7c78), CREAM = c3(0xe4dccb), FROST = c3(0xe2e8ea), SCRN = c3(0xdfe3e2);
const GRAN = c3(0x45423f), CUSH = c3(0x8a8e94), PLANT = c3(0x3f6a34), POT = c3(0x3a3c40), BEIGE = c3(0xc8bba4);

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
/** vertical elliptic cylinder (n sides) rx x rz over y0..y1, optional caps */
function cyl(B, cx, cz, rx, rz, y0, y1, n, col, { top = true, bottom = false } = {}) {
  const p = (a, y) => [cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2, r = (rx + rz) / 2;
    qn(B, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [Math.cos(am) * rz, 0, Math.sin(am) * rx], [[a0 * r, y0], [a1 * r, y0], [a1 * r, y1], [a0 * r, y1]], col);
    if (top) tn(B, [cx, y1, cz], p(a0, y1), p(a1, y1), [0, 1, 0], [cx, cz], [p(a0, y1)[0], p(a0, y1)[2]], [p(a1, y1)[0], p(a1, y1)[2]], col);
    if (bottom) tn(B, [cx, y0, cz], p(a0, y0), p(a1, y0), [0, -1, 0], [cx, cz], [p(a0, y0)[0], p(a0, y0)[2]], [p(a1, y0)[0], p(a1, y0)[2]], col);
  }
}
const ring = (cx, cz, rx, rz = rx, n = 12) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cz + Math.sin((i / n) * Math.PI * 2) * rz]);
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** local (lx, lz) of an object at (cx, cz) with kit yaw ry -> local [x, z] (interior-kit box convention) */
const L = (cx, cz, ry, lx, lz) => [cx + lx * Math.cos(ry) + lz * Math.sin(ry), cz - lx * Math.sin(ry) + lz * Math.cos(ry)];
/** kit yaw for furniture whose front (local -z) faces local direction (dx, dz) */
const face = (dx, dz) => Math.atan2(-dx, -dz);
/** canvas-pixel rectangle of a W x H atlas -> aq uvs; mirrored for faces whose u axis runs right-to-left for the viewer */
const atl = (W, H) => (x0, y0, x1, y1, axis, n) => {
  const u0 = x0 / W, u1 = x1 / W, v0 = 1 - y1 / H, v1 = 1 - y0 / H, flip = (axis === 'x' && n > 0) || (axis === 'z' && n < 0);
  return flip ? [[u1, v0], [u0, v0], [u0, v1], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
};
const TA = atl(2048, 1024);
// sign atlas rectangles (2048 x 1024 px)
const S = {
  w1: [0, 0, 256, 256], w2: [256, 0, 512, 256], w3: [512, 0, 768, 256], w4: [768, 0, 1024, 256], plaq: [1024, 0, 1536, 256], miss: [1536, 0, 2048, 256],
  circ: [0, 256, 256, 512], name: [256, 256, 1024, 384], dir: [256, 384, 512, 512], mon: [512, 384, 768, 512], tv: [768, 384, 1024, 512],
  tile: [1024, 256, 1536, 512], gran: [1536, 256, 2048, 512], wb: [0, 512, 512, 768], exit: [512, 512, 768, 640], room: [512, 640, 768, 768],
  htv: [768, 512, 1280, 768], peg: [1280, 512, 1792, 768], up: [1792, 512, 2048, 768], art: [0, 768, 512, 1024], code: [512, 768, 768, 896],
  lab: [512, 896, 768, 1024], drw: [768, 768, 1024, 1024],
};

// polished floor: keep the env brightness, drop most of its colour (after krach.js greyEnv), so the sky probe does not tint it
const greyEnv = (m, key) => {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef USE_ENVMAP
      radiance = mix(vec3(dot(radiance, vec3(0.2126, 0.7152, 0.0722))), radiance, 0.15);
      iblIrradiance = mix(vec3(dot(iblIrradiance, vec3(0.2126, 0.7152, 0.0722))), iblIrradiance, 0.15);
      #endif`);
  };
  m.customProgramCacheKey = () => `${key}EnvGrey`;
  return m;
};

// ---------------------------------------------------------------- canvases (painted one per slice in interior.warm)
// large-format porcelain: 0.6 x 1.2 m light tiles, soft clouding, fine grout (tinted per vertex; 512 px = 2.4 m)
function porcTex() {
  const R = rng(31);
  return canvasTex(512, 512, (g, w, h) => {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
      const v = 228 + ((R() * 14) | 0); g.fillStyle = `rgb(${v},${v - 1},${v - 4})`; g.fillRect(c * 256 + (r % 2) * 128, r * 128, 256, 128);
      g.fillRect(c * 256 + (r % 2) * 128 - 512, r * 128, 256, 128);
    }
    for (let i = 0; i < 70; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,252,0.10)' : 'rgba(150,146,138,0.07)'; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 70, 8 + R() * 30, R() * 3, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 3000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(120,118,112,0.12)' : 'rgba(255,255,255,0.18)'; g.fillRect(R() * w, R() * h, 1, 1); }
    g.fillStyle = 'rgba(110,108,104,0.55)';
    for (let r = 0; r < 4; r++) { g.fillRect(0, r * 128, w, 1.5); for (let c = 0; c < 3; c++) g.fillRect(c * 256 + (r % 2) * 128, r * 128, 1.5, 128); }
  });
}
// grey-brown textured carpet tile (cso-04): 0.6 m tiles laid quarter-turn, fine directional ribs (tinted; 256 px = 1.2 m)
function carpTex() {
  const R = rng(32);
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#bdb8b0'; g.fillRect(0, 0, w, h);
    for (let ty = 0; ty < 2; ty++) for (let tx2 = 0; tx2 < 2; tx2++) {
      const x0 = tx2 * 128, y0 = ty * 128, hor = (tx2 + ty) % 2 === 0;
      for (let k = 0; k < 128; k += 2) { const v = 170 + ((R() * 40) | 0); g.fillStyle = `rgba(${v},${v - 4},${v - 10},0.55)`; if (hor) g.fillRect(x0, y0 + k, 128, 1.2); else g.fillRect(x0 + k, y0, 1.2, 128); }
      for (let i = 0; i < 260; i++) { g.fillStyle = R() < 0.5 ? 'rgba(70,64,58,0.30)' : 'rgba(240,236,228,0.25)'; const l = 4 + R() * 14; if (hor) g.fillRect(x0 + R() * 128, y0 + R() * 128, l, 1.2); else g.fillRect(x0 + R() * 128, y0 + R() * 128, 1.2, l); }
    }
    g.fillStyle = 'rgba(80,74,68,0.25)'; g.fillRect(0, 0, w, 1); g.fillRect(0, 128, w, 1); g.fillRect(0, 0, 1, h); g.fillRect(128, 0, 1, h);
  });
}
// 2 x 2 ft acoustic tile ceiling (0.6 m grid, fissures; 256 px = 1.2 m)
function ceilTex() {
  const R = rng(33);
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.6 ? 'rgba(150,150,145,0.22)' : 'rgba(255,255,255,0.5)'; g.fillRect(R() * w, R() * h, 0.8 + R() * 2.2, 0.8); }
    g.fillStyle = '#c8c8c2'; for (const v of [0, 128]) { g.fillRect(v, 0, 3, h); g.fillRect(0, v, w, 3); }
  });
}
// sign atlas (2048 x 1024; rectangles in S)
function signTex() {
  const R = rng(34);
  return canvasTex(2048, 1024, (g) => {
    const F = 'Helvetica, Arial, sans-serif';
    const txt = (s, x, y, px, col, al = 'center', wt = 700, fam = F) => { g.fillStyle = col; g.font = `${wt} ${px}px ${fam}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    // acrylic word panels on the navy wall (cso-04): a faint clear sheet with standoffs, big white stacked words
    [['ELECTRICAL', 'COMPUTER', 'ENGINEERING'], ['AERONAUTICS', '&', 'ASTRONAUTICS'], ['MECHANICAL', 'ENGINEERING'], ['INDUSTRIAL', 'ENGINEERING']].forEach((ws, i) => {
      const x = i * 256;
      g.fillStyle = '#1e2844'; g.fillRect(x, 0, 256, 256);
      const gr = g.createLinearGradient(x, 0, x + 256, 256); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.03)'); gr.addColorStop(1, 'rgba(255,255,255,0.08)');
      g.fillStyle = gr; g.fillRect(x + 8, 8, 240, 240); g.strokeStyle = 'rgba(220,230,255,0.35)'; g.lineWidth = 2; g.strokeRect(x + 8, 8, 240, 240);
      for (const [a, b] of [[22, 22], [234, 22], [22, 234], [234, 234]]) { g.fillStyle = '#c8ccd2'; g.beginPath(); g.arc(x + a, b, 6, 0, Math.PI * 2); g.fill(); }
      const y0 = 128 - ((ws.length - 1) * 50) / 2;
      ws.forEach((s, k) => { const px = Math.min(40, Math.floor(400 / s.length)); txt(s, x + 30, y0 + k * 50, px, '#ffffff', 'left', 800); });
    });
    // the wood ProEd plaque (cso-04): warm wood grain, brushed letters
    { g.fillStyle = '#9a6a3c'; g.fillRect(1024, 0, 512, 256);
      for (let i = 0; i < 120; i++) { g.strokeStyle = R() < 0.5 ? 'rgba(70,40,18,0.18)' : 'rgba(210,160,100,0.16)'; g.lineWidth = 1 + R() * 2; g.beginPath(); const y = R() * 256; g.moveTo(1024, y); g.bezierCurveTo(1190, y + R() * 16 - 8, 1370, y + R() * 16 - 8, 1536, y + R() * 10 - 5); g.stroke(); }
      txt('PURDUE ENGINEERING', 1282, 94, 40, 'rgba(0,0,0,0.3)'); txt('PURDUE ENGINEERING', 1280, 90, 40, '#e8e6e0');
      txt('PROFESSIONAL EDUCATION', 1282, 154, 40, 'rgba(0,0,0,0.3)'); txt('PROFESSIONAL EDUCATION', 1280, 150, 40, '#e8e6e0'); }
    // mission text in steel letters on navy
    { g.fillStyle = '#1e2844'; g.fillRect(1536, 0, 512, 256);
      ['Purdue Engineering Professional Education', 'delivers Purdue\'s world-class engineering', 'degrees, certificates and courses to working', 'professionals, online and on campus, so they', 'can lead, innovate and advance their careers.'].forEach((s, k) => { txt(s, 1560, 50 + k * 38, 22, '#c5cad2', 'left', 600); }); }
    // white circle-relief panel (cso-04): rows of shallow domes, shaded
    { g.fillStyle = '#f2f2ef'; g.fillRect(0, 256, 256, 256);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
        const x = 22 + c * 42 + (r % 2) * 10, y = 278 + r * 42, rr = 12 + ((r * 7 + c * 3) % 5) * 2;
        const gr = g.createRadialGradient(x - rr * 0.4, y - rr * 0.4, 1, x, y, rr); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#e6e6e2'); gr.addColorStop(1, '#bdbdb8');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
      } }
    // lobby lettering on the pale wall
    g.fillStyle = '#ecebe6'; g.fillRect(256, 256, 768, 128);
    txt('SENG-LIANG WANG HALL', 643, 299, 56, 'rgba(0,0,0,0.22)', 'center', 300); txt('SENG-LIANG WANG HALL', 640, 296, 56, '#5a5d62', 'center', 300);
    txt('PURDUE UNIVERSITY', 640, 350, 24, '#8b7a52', 'center', 600);
    // directory
    g.fillStyle = '#202226'; g.fillRect(256, 384, 256, 128); txt('WANG HALL', 384, 404, 20, '#cfb991');
    [['2', 'Engineering Professional Education'], ['2', 'ProEd Maker Lab'], ['1', 'Purdue Federal'], ['3-4', 'Research Park offices']].forEach(([f, n], k) => { txt(f, 270, 432 + k * 20, 13, '#cfb991', 'left'); txt(n, 306, 432 + k * 20, 13, '#ffffff', 'left', 400); });
    // monitor: a lecture-capture editor
    g.fillStyle = '#16191e'; g.fillRect(512, 384, 256, 128); g.fillStyle = '#2b3240'; g.fillRect(512, 384, 256, 14);
    g.fillStyle = '#3a6db0'; g.fillRect(520, 404, 150, 84); g.fillStyle = '#d8dde4'; g.fillRect(528, 412, 134, 60);
    for (let k = 0; k < 6; k++) { g.fillStyle = ['#e0682a', '#6aa84f', '#cfb991'][k % 3]; g.fillRect(680, 408 + k * 15, 40 + R() * 40, 8); }
    // lobby TV: ProEd slide
    g.fillStyle = '#0f0f10'; g.fillRect(768, 384, 256, 128); g.fillStyle = '#cfb991'; g.fillRect(768, 384, 256, 8);
    txt('PURDUE ENGINEERING', 896, 418, 18, '#cfb991'); txt('Professional Education', 896, 448, 20, '#ffffff', 'center', 400); txt('2nd floor  ↑', 896, 482, 18, '#c8c8c8', 'center', 400);
    // multicolour glass-tile backsplash (cso-06): 1 x 2 in tiles in blues, greens, oranges, greys
    { const C = ['#2a6fa8', '#4a90c0', '#7ab8d8', '#3f8a5a', '#8cbf4a', '#e0782c', '#f2a83a', '#c8c8c4', '#8a8e92', '#5a5e64', '#f4f2ea'];
      for (let y = 256; y < 512; y += 16) for (let x = 1024; x < 1536; x += 32) { g.fillStyle = C[(R() * C.length) | 0]; g.fillRect(x + ((y / 16) % 2) * 16 - 16, y, 31, 15); }
      g.fillStyle = 'rgba(255,255,255,0.12)'; for (let y = 256; y < 512; y += 16) g.fillRect(1024, y, 512, 3); }
    // granite (cso-06): speckled black, grey and cream
    { g.fillStyle = '#4a4744'; g.fillRect(1536, 256, 512, 256);
      const C = ['#1c1b1a', '#2c2a28', '#8a8580', '#c8c0b4', '#e6ddd0', '#6a625a'];
      for (let i = 0; i < 18000; i++) { g.fillStyle = C[(R() * C.length) | 0]; const s = 1 + R() * R() * 5; g.fillRect(1536 + R() * 512, 256 + R() * 256, s, s * (0.5 + R())); } }
    // whiteboard: a systems-engineering sketch
    g.fillStyle = '#fbfbfa'; g.fillRect(0, 512, 512, 256); g.strokeStyle = '#2a4aa8'; g.lineWidth = 3;
    for (const [x, y, s] of [[40, 560, 'Requirements'], [200, 560, 'Design'], [340, 560, 'Verify']]) { g.strokeRect(x, y, 120, 46); txt(s, x + 60, y + 23, 18, '#2a4aa8', 'center', 600, '"Marker Felt", "Comic Sans MS", cursive'); }
    g.beginPath(); g.moveTo(160, 583); g.lineTo(200, 583); g.moveTo(320, 583); g.lineTo(340, 583); g.stroke();
    g.strokeStyle = '#b8322a'; g.beginPath(); g.moveTo(60, 700); for (let x = 60; x < 460; x += 10) g.lineTo(x, 700 - Math.sqrt(x - 60) * 4); g.stroke();
    txt('MSE capstone  ·  week 9', 260, 735, 20, '#1f1f22', 'center', 400, '"Marker Felt", "Comic Sans MS", cursive');
    // EXIT and the room plate
    g.fillStyle = '#f4f4f2'; g.fillRect(512, 512, 256, 128); txt('EXIT', 640, 578, 70, '#d0202a');
    g.fillStyle = '#2b2d30'; g.fillRect(512, 640, 256, 128); txt('WANG 2581', 640, 682, 30, '#ffffff'); txt('PROED MAKER LAB', 640, 728, 18, '#d8d8d8', 'center', 400);
    // huddle TV: a webinar slide
    g.fillStyle = '#0c1a33'; g.fillRect(768, 512, 512, 256); g.fillStyle = '#cfb991'; g.fillRect(768, 512, 512, 10);
    txt('Online MSECE', 1024, 576, 40, '#ffffff'); txt('Info session  ·  Thursday 12:00 ET', 1024, 630, 24, '#cfd6e6', 'center', 400);
    g.fillStyle = '#e0682a'; g.fillRect(940, 676, 168, 40); txt('JOIN', 1024, 697, 22, '#ffffff');
    // pegboard tool wall (cso-07)
    { g.fillStyle = '#d6cdb8'; g.fillRect(1280, 512, 512, 256); g.fillStyle = 'rgba(80,70,50,0.45)';
      for (let y = 522; y < 768; y += 12) for (let x = 1290; x < 1792; x += 12) g.fillRect(x, y, 2.5, 2.5);
      const C = ['#e0682a', '#1c1c1c', '#c8282a', '#3060b0', '#8a8e92', '#f2c230'];
      for (let i = 0; i < 26; i++) { const x = 1300 + R() * 470, y = 530 + R() * 200; g.fillStyle = C[(R() * C.length) | 0]; if (R() < 0.5) { g.fillRect(x, y, 6, 34 + R() * 20); g.fillRect(x - 6, y, 18, 8); } else { g.beginPath(); g.arc(x, y + 14, 10 + R() * 8, 0, Math.PI * 2); g.fill(); } } }
    // ProEd direction sign
    g.fillStyle = '#1e2844'; g.fillRect(1792, 512, 256, 256); txt('PURDUE', 1920, 560, 26, '#cfb991'); txt('ENGINEERING', 1920, 596, 22, '#ffffff');
    txt('Professional', 1920, 640, 22, '#ffffff', 'center', 400); txt('Education', 1920, 670, 22, '#ffffff', 'center', 400); txt('2nd floor  ↑', 1920, 724, 22, '#cfb991', 'center', 600);
    // lobby art: a collage of Purdue engineering photos (blocks of colour with captions)
    { const C = ['#5a6e86', '#b89a62', '#3e5a3a', '#8a4a3a', '#6a7a8a', '#c8b48a'];
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const x = 8 + c * 126, y = 776 + r * 124; g.fillStyle = C[(r * 4 + c) % 6]; g.fillRect(x, y, 118, 116);
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 10 + R() * 40, y + 20 + R() * 30, 30 + R() * 40, 20 + R() * 40); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y + 96, 118, 20); } }
    // code screen, lab monitor, drawer front
    g.fillStyle = '#1b1e24'; g.fillRect(512, 768, 256, 128);
    for (let k = 0; k < 9; k++) { g.fillStyle = ['#7ab8d8', '#cfb991', '#9ccc6c', '#d8d8d8'][k % 4]; g.fillRect(522 + (k % 3) * 12, 778 + k * 12, 60 + R() * 120, 6); }
    g.fillStyle = '#10151a'; g.fillRect(512, 896, 256, 128); g.strokeStyle = '#3ad08a'; g.lineWidth = 3; g.beginPath();
    for (let x = 0; x <= 256; x += 4) { const y = 960 + Math.sin(x / 14) * 30 * Math.exp(-x / 200); x ? g.lineTo(512 + x, y) : g.moveTo(512, y); } g.stroke();
    { g.fillStyle = '#1a1b1d'; g.fillRect(768, 768, 256, 256); for (let k = 0; k < 6; k++) { g.fillStyle = '#26282b'; g.fillRect(776, 776 + k * 41, 240, 36); g.fillStyle = '#9aa0a6'; g.fillRect(856, 790 + k * 41, 80, 6); } }
  }, { repeat: false });
}
const TEXW = [porcTex, carpTex, ceilTex, signTex];
const TEXC = new Map(), tx = (f) => { if (!TEXC.has(f)) TEXC.set(f, f()); return TEXC.get(f); };

// ---------------------------------------------------------------- materials (build only: no textures load before)
function materials() {
  const rep = (t, x, y = x) => { t.repeat.set(x, y); return t; };
  const porc = rep(tx(porcTex), 1 / 2.4), carp = rep(tx(carpTex), 1 / 1.2), ceil = rep(tx(ceilTex), 1 / 1.2), sign = tx(signTex);
  const maple = rep(tex('hotspots/academic-eng/maple.jpg'), 0.8);
  const M = {
    porc: greyEnv(std({ map: porc, vertexColors: true, roughness: 0.4, envMapIntensity: 0.5, emissive: 0x24221e }), 'wangPorc'),
    // the shared interior probe is captured over grass: grey its colour on the big white and carpet faces (it read sage)
    carp: greyEnv(std({ map: carp, vertexColors: true, roughness: 1, emissive: 0x24211d }), 'wangCarp'),
    ceil: greyEnv(std({ map: ceil, roughness: 0.95, emissive: 0x4a463e }), 'wangCeil'),
    white: greyEnv(std({ color: 0xf1f0ec, roughness: 0.85, emissive: 0x34312b }), 'wangWhite'),
    vc: greyEnv(std({ vertexColors: true, roughness: 0.8, emissive: 0x1c1915 }), 'wangVc'),
    vcS: std({ vertexColors: true, roughness: 0.35, metalness: 0.6 }),
    fab: std({ vertexColors: true, roughness: 0.95, emissive: 0x0e0d0b }),
    oak: std({ map: maple, vertexColors: true, roughness: 0.55, emissive: 0x3a2b16 }), // butcher block, the plaque's frame, doors
    glass: clearArchGlassMaterial({ name: 'wang_int_glass' }),
    light: new MeshStandardMaterial({ name: 'wang_int_light', color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 2.0, roughness: 0.4 }),
    // daylight behind the window glass (wang.js's facade windows are opaque from inside); follows the time of day
    day: new MeshStandardMaterial({ name: 'wang_int_day', color: 0x000000, emissive: 0xdfe9f2, emissiveIntensity: 1.2, roughness: 1 }),
    sign: std({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5, side: DoubleSide }),
  };
  for (const [k, m] of Object.entries(M)) { if (!m.name) m.name = `wang_int_${k}`; if (k !== 'glass' && k !== 'light' && k !== 'day') m.userData.interior = true; }
  return M;
}

/** the keyhole cut into wang.js's SOLID (st, inserted between [178, 305.2] and [199.5, 305.2]): its hole is the interior */
export function wangNotch() {
  return [[D0, TF], [D0, TG], [LS0, TG], [LS0, WT], [OS0, WT], [OS0, OT1], [BS0, OT1], [BS0, BT1], [HS0, BT1], [HS0, HT1], [190.3, HT1],
    [190.3, 316.9], [199.3, 316.9], [199.3, TG], [D1, TG], [D1, TF]];
}

/** @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior } */
export function wangInterior() {
  const o = { origin: [0, 0], yaw: YAW, baseY: 0, surface: 'concrete' };
  const D = createInterior({ ...o, name: 'wang_interior', dry: true });
  runPlan(plan({ lob: D, st: D, su: D }, true)); // unsliced: colliders now
  const res = D.finish();
  let warmM = null, building = null, dayM = null, lastTod = '', todOf = null; // sky.js: loaded in build() (node: no import.meta.env)
  const interior = {
    /** wang.js update(): the window daylight follows the time of day (noon ~1.2, sunset warm, night ~0.03) */
    tod: () => {
      if (!dayM || !todOf) return; const t = todOf(); if (t === lastTod) return; lastTod = t;
      dayM.emissive.set(t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : 0xdfe9f2);
      dayM.emissiveIntensity = t === 'night' ? 0.03 : t === 'sunset' ? 0.7 : t === 'overcast' ? 0.9 : 1.2;
    },
    anchor: D.toW(185, 313), radius: 120, show: 40,
    entrances: [[...D.toW((D0 + D1) / 2, 305.6), 1.6]],
    // canvases one per slice, then the materials, while approaching; the build in ~6 ms slices, once (re-entry: same promise)
    warm: [...TEXW.map((f) => () => tx(f)), () => { warmM ??= materials(); }],
    build: () => (building ??= (async () => {
      const M = warmM ?? materials(); warmM = null; dayM = M.day;
      import('../../env/sky.js').then((m) => { todOf = m.currentTod; }, () => {});
      const mk = (name) => createInterior({ ...o, name, meshOnly: true, materials: M });
      const Ks = { lob: mk('wang_lobby_interior'), st: mk('wang_stair_interior'), su: mk('wang_suite_interior') };
      await runPlan(plan(Ks, false), 6);
      const group = new Group(); group.name = 'wang_interior';
      let tris = 0;
      for (const K of Object.values(Ks)) { tris += K.finish().tris; group.add(K.group); }
      group.userData.tris = tris;
      group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // collider-only shell: no sun inside
      interior.built = group;
      // a camera inside sees the floor its eye is on (eye = feet + 1.7): lobby below 5.2, the suite above 2.5; the stair always
      return { group, floors: [{ y0: -3, y1: 5.2, group: Ks.lob.group }, { y0: 2.5, y1: 20, group: Ks.su.group }, { y0: -3, y1: 20, group: Ks.st.group, always: true }] };
    })()),
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior };
}

function* plan(Ks, dry) {
  let K = Ks.lob;
  const COLK = new Set(['vc', 'vcS', 'fab', 'porc', 'carp', 'oak']);
  const B = (k) => K.buf(k, COLK.has(k));
  const cc = (k, col) => (COLK.has(k) ? col || (k === 'oak' ? W1 : WH) : undefined);
  const Q = (k, axis, c, u0, u1, v0, v1, n, col, uvs) => { if (!dry) aq(B(k), axis, c, u0, u1, v0, v1, n, uvs, cc(k, col)); };
  const WR = (k, axis, c, u0, u1, v0, v1, holes, n, col) => { if (!dry) wallRect(B(k), axis, c, u0, u1, v0, v1, holes, n, cc(k, col)); };
  const fx = (x0, y0, z0, x1, y1, z1, k, col) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, cc(k, col)); };
  const rb = (cx, cy, cz, sx, sy, sz, ry, k, col) => { if (!dry) K.box(B(k), cx, cy, cz, sx, sy, sz, ry, cc(k, col)); };
  const beam = (k, p, q, w, col) => { if (!dry) K.beam(B(k), p, q, w, cc(k, col)); };
  const CY = (k, cx, cz, rx, rz, y0, y1, n, col, op) => { if (!dry) cyl(B(k), cx, cz, rx, rz, y0, y1, n, cc(k, col), op); };
  const hit = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(rect(x0, z0, x1, z1), y0, y1, { surface: 'concrete', ...op });
  const hitP = (poly, y0, y1, op = {}) => K.collide(poly, y0, y1, { surface: 'concrete', ...op });
  const hitR = (cx, cz, sx, sz, ry, y0, y1, op = {}) => hitP([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => L(cx, cz, ry, (a * sx) / 2, (b * sz) / 2)), y0, y1, op);
  const fl = { noNav: true };
  /** sign-atlas quad on an axis plane */
  const SG = (axis, c, u0, u1, v0, v1, n, px) => Q('sign', axis, c, u0, u1, v0, v1, n, null, TA(...px, axis, n));
  /** downlight disc facing down */
  const dl = (x, z, y, r = 0.1) => { if (dry) return; const Lt = B('light'); for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; tn(Lt, [x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, -1, 0]); } };
  /** 0.6 x 1.2 troffers on a tile ceiling at y over a rect, every (dx, dz) */
  const troffers = (x0, x1, z0, z1, y, dx = 2.4, dz = 2.4, along = 'z') => {
    for (let x = x0 + dx / 2; x < x1 - 0.3; x += dx) for (let z = z0 + dz / 2; z < z1 - 0.3; z += dz) {
      const hx = along === 'z' ? 0.3 : 0.6, hz = along === 'z' ? 0.6 : 0.3;
      Q('light', 'y', y - 0.014, x - hx, x + hx, z - hz, z + hz, -1); fx(x - hx - 0.03, y - 0.012, z - hz - 0.03, x + hx + 0.03, y - 0.003, z + hz + 0.03, 'vcS', ALU);
    }
  };
  /** wall base strip on an axis plane */
  const base = (axis, c, u0, u1, y, n) => Q('vc', axis, c + n * 0.004, u0, u1, y, y + 0.1, n, GBASE);
  /** cell grid of camera boxes over a local rect (the frame is yawed, so the world AABBs stay tight), outdoor air */
  const cells = (x0, x1, z0, z1, y0, y1, st = 3) => {
    if (!dry) return;
    const nx = Math.max(1, Math.round((x1 - x0) / st)), nz = Math.max(1, Math.round((z1 - z0) / st));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.interior({ x0: x0 + ((x1 - x0) * i) / nx, z0: z0 + ((z1 - z0) * j) / nz, x1: x0 + ((x1 - x0) * (i + 1)) / nx, z1: z0 + ((z1 - z0) * (j + 1)) / nz }, y0, y1, { fog: 1.0 });
  };
  // furniture -------------------------------------------------------------------------------------------------------------
  /** blue mesh task chair (cso-05) at floor y */
  const task = (x, z, ry, y, col = BLUEC) => {
    rb(x, y + 0.46, z, 0.48, 0.08, 0.46, ry, 'fab', col);
    { const b = L(x, z, ry, 0, 0.23); rb(b[0], y + 0.82, b[1], 0.44, 0.5, 0.05, ry, 'fab', col); }
    beam('vcS', [x, y + 0.08, z], [x, y + 0.42, z], 0.05, BLK);
    for (const a of [0, 1.26, 2.51, 3.77, 5.03]) beam('vcS', [x, y + 0.06, z], [x + Math.cos(a) * 0.3, y + 0.03, z + Math.sin(a) * 0.3], 0.035, BLK);
    hitR(x, z, 0.56, 0.56, ry, y, y + 1.05);
  };
  /** drafting stool, grey frame, orange seat (cso-03) */
  const dstool = (x, z, y, col = ORS) => {
    CY('fab', x, z, 0.2, 0.2, y + 0.72, y + 0.8, 12, col);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; beam('vcS', [x + Math.cos(a) * 0.27, y, z + Math.sin(a) * 0.27], [x + Math.cos(a) * 0.12, y + 0.72, z + Math.sin(a) * 0.12], 0.025, c3(0x8a8e92)); }
    CY('vcS', x, z, 0.22, 0.22, y + 0.3, y + 0.32, 10, c3(0x8a8e92), { top: false });
    hitP(ring(x, z, 0.26, 0.26, 8), y, y + 0.8);
  };
  /** white bar stool (cso-06) */
  const bstool = (x, z, ry, y) => {
    CY('vc', x, z, 0.19, 0.19, y + 0.74, y + 0.8, 12, W1);
    { const b = L(x, z, ry, 0, 0.17); rb(b[0], y + 0.95, b[1], 0.34, 0.26, 0.04, ry, 'vc', W1); }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; beam('vcS', [x + Math.cos(a) * 0.22, y, z + Math.sin(a) * 0.22], [x + Math.cos(a) * 0.13, y + 0.74, z + Math.sin(a) * 0.13], 0.022, STEEL); }
    hitP(ring(x, z, 0.24, 0.24, 8), y, y + 1.08);
  };
  /** boxy upholstered armchair (cso-05 lime lounge chairs) */
  const arm = (x, z, ry, y, col) => {
    const dk = [col[0] * 0.7, col[1] * 0.7, col[2] * 0.7];
    { const c = L(x, z, ry, 0, 0.02); rb(c[0], y + 0.2, c[1], 0.8, 0.28, 0.76, ry, 'fab', dk); }
    { const c = L(x, z, ry, 0, -0.04); rb(c[0], y + 0.41, c[1], 0.58, 0.14, 0.62, ry, 'fab', col); }
    { const c = L(x, z, ry, 0, 0.32); rb(c[0], y + 0.62, c[1], 0.8, 0.56, 0.14, ry, 'fab', col); }
    for (const sx of [-0.33, 0.33]) { const c = L(x, z, ry, sx, 0.02); rb(c[0], y + 0.5, c[1], 0.14, 0.32, 0.76, ry, 'fab', col); }
    for (const [lx, lz] of [[-0.34, -0.32], [0.34, -0.32], [-0.34, 0.36], [0.34, 0.36]]) { const c = L(x, z, ry, lx, lz); beam('vcS', [c[0], y, c[1]], [c[0], y + 0.06, c[1]], 0.04, BLK); }
    hitR(x, z, 0.84, 0.82, ry, y, y + 0.9);
  };
  /** monitor on a stand (screen faces local -z of ry) */
  const mon = (x, z, ry, y, px = S.mon) => {
    const c = L(x, z, ry, 0, 0); rb(c[0], y + 0.33, c[1], 0.56, 0.34, 0.03, ry, 'vc', BLK);
    if (!dry) { const P = (lx, ly) => { const p = L(x, z, ry, lx, -0.016); return [p[0], y + ly, p[1]]; }; const u0 = px[0] / 2048, u1 = px[2] / 2048, v0 = 1 - px[3] / 1024, v1 = 1 - px[1] / 1024;
      const n = L(0, 0, ry, 0, -1); qn(B('sign'), P(-0.26, 0.18), P(0.26, 0.18), P(0.26, 0.48), P(-0.26, 0.48), [n[0], 0, n[1]], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
    beam('vcS', [x, y, z], [x, y + 0.18, z], 0.04, DST); { const b = L(x, z, ry, 0, 0.02); rb(b[0], y + 0.01, b[1], 0.22, 0.02, 0.18, ry, 'vcS', DST); }
  };
  /** potted plant */
  const plant = (x, z, y, h = 1.4) => { CY('vc', x, z, 0.24, 0.24, y, y + 0.45, 10, POT); CY('fab', x, z, 0.36, 0.36, y + 0.45, y + h, 7, PLANT); hitP(ring(x, z, 0.3, 0.3, 8), y, y + h); };

  // ======================================================================================================================
  // LOBBY (layout inferred: generic)
  // ======================================================================================================================
  K = Ks.lob;
  cells(LS0, LS1, TG, LT1, -0.5, LCE); // first: interior-perf's default inside pose is the first box's centre
  cells(D0, D1, TF, TG, -0.5, DH, 2);
  // floor: light porcelain, a dark walk-off mat at the open door, the reveal floor of the door lane
  Q('porc', 'y', E, LS0, LS1, TG, LT1, 1, PORC);
  Q('vc', 'y', E + 0.004, D0 - 0.6, D1 + 0.6, TG + 0.02, TG + 2.2, 1, c3(0x2e3034));
  Q('porc', 'y', 0.04, D0, D1, TF, TG, 1, c3(0xa9a7a2));
  hit(LS0, TG, LS1, LT1, -0.5, E, fl); hit(D0, TF, D1, TG, -0.5, 0.035, fl);
  // ceiling: tile with downlights and a wood-look slot over the desk; the bulkhead over the storefront
  Q('ceil', 'y', LCE, LS0, LS1, TG + 0.6, LT1, -1);
  Q('white', 'y', 3.95, LS0, LS1, TG, TG + 0.6, -1); Q('white', 'z', TG + 0.6, LS0, LS1, 3.95, LCE, 1);
  for (let x = 180.2; x < LS1 - 0.5; x += 2.4) for (const z of [308.6, 311.2, 313.8]) dl(x, z, LCE - 0.004, 0.1);
  Q('light', 'y', LCE - 0.006, 183.4, 189.6, 311.15, 311.3, -1);
  yield;
  // the storefront from inside (wang.js veils its dark glass + the west door while this shows): pier backs, glass, mullions
  for (const [p0, p1] of PIERS) { Q('vc', 'z', TG + 0.004, p0, p1, E, 3.95, 1, CREAM); }
  for (let i = 0; i < 3; i++) {
    const x0 = PIERS[i][1], x1 = PIERS[i + 1][0], m = Math.max(2, Math.round((x1 - x0) / 1.7));
    if (i === 0) { Q('glass', 'z', TG + 0.01, x0, D0, 0, 3.95, 1); Q('glass', 'z', TG + 0.01, D1, x1, 0, 3.95, 1); Q('glass', 'z', TG + 0.01, D0, D1, DH + 0.1, 3.95, 1); }
    else Q('glass', 'z', TG + 0.01, x0, x1, 0, 3.95, 1);
    for (let k = 0; k <= m; k++) { const x = x0 + ((x1 - x0) * k) / m; if (i === 0 && x > D0 - 0.06 && x < D1 + 0.06) continue; fx(x - 0.045, E, TG, x + 0.045, 3.95, TG + 0.08, 'vcS', ALU); }
    fx(x0, DH, TG, x1, DH + 0.1, TG + 0.08, 'vcS', ALU);
    fx(x0, E, TG, x1, E + 0.1, TG + 0.08, 'vcS', ALU);
  }
  for (const x of [D0, D1]) fx(x - 0.05, E, TG, x + 0.05, DH, TG + 0.1, 'vcS', ALU);
  // the west door: both glass leaves swung in against the jambs (aluminium stiles, push bars)
  for (const [x, sg] of [[D0 + 0.06, 1], [D1 - 0.06, -1]]) {
    const z0 = TG + 0.06, z1 = TG + 1.0;
    for (const [a, b, y0, y1] of [[z0, z1, E, E + 0.12], [z0, z1, DH - 0.1, DH - 0.02], [z0, z0 + 0.08, E, DH - 0.02], [z1 - 0.08, z1, E, DH - 0.02]]) fx(x - 0.03, y0, a, x + 0.03, y1, b, 'vcS', ALU);
    Q('glass', 'x', x, z0 + 0.08, z1 - 0.08, E + 0.12, DH - 0.1, sg);
    beam('vcS', [x + sg * 0.07, E + 0.8, z1 - 0.15], [x + sg * 0.07, E + 1.7, z1 - 0.15], 0.03, STEEL);
    hit(x - 0.05, z0, x + 0.05, z1, E, DH);
  }
  // the east door (closed): stiles, a meeting rail, push bars on the inside
  { const a = DC2 - 1.0, b = DC2 + 1.0;
    for (const x of [a + 0.04, DC2, b - 0.04]) fx(x - 0.04, E, TG + 0.02, x + 0.04, DH, TG + 0.07, 'vcS', ALU);
    fx(a, E, TG + 0.02, b, E + 0.12, TG + 0.07, 'vcS', ALU);
    for (const [p, q] of [[a + 0.15, DC2 - 0.1], [DC2 + 0.1, b - 0.15]]) fx(p, E + 0.95, TG + 0.1, q, E + 1.0, TG + 0.14, 'vcS', STEEL); }
  // storefront collider (the open door's gap left), the east wall (the west wall is the keyhole's edge + the void fill)
  hit(LS0, TG, D0, TG + 0.1, 0, LCE); hit(D1, TG, 199.3, TG + 0.1, 0, LCE);
  hit(LS1, TG, 199.3, LT1, 0, LCE);
  yield;
  // walls: white; the west wall a light wood-look feature panel with the art collage, the back wall with the lettering
  Q('white', 'x', LS0, TG, LT1, E, LCE, 1); base('x', LS0, TG + 0.1, LT1, E, 1);
  Q('vc', 'x', LS0 + 0.01, 308.4, 313.6, E + 0.6, 3.6, 1, BEIGE);
  SG('x', LS0 + 0.02, 309.2, 312.8, 1.3, 3.0, 1, S.art);
  Q('white', 'x', LS1, TG, LT1, E, LCE, -1); base('x', LS1, TG + 0.1, LT1, E, -1);
  fx(LS1 - 0.06, 1.35, 308.6, LS1, 2.25, 310.2, 'vc', BLK); SG('x', LS1 - 0.062, 308.65, 310.15, 1.39, 2.21, -1, S.dir);
  fx(LS1 - 0.06, 1.35, 311.4, LS1, 2.25, 313.0, 'vc', BLK); SG('x', LS1 - 0.062, 311.45, 312.95, 1.39, 2.21, -1, S.tv);
  WR('white', 'z', LT1, LS0, LS1, E, LCE, [[SO0, E, SO1, 2.5]], -1); base('z', LT1, LS0, SO0, E, -1);
  for (const [x, n] of [[SO0, 1], [SO1, -1]]) Q('white', 'x', x, LT1, LT1 + 0.2, E, 2.5, n);
  Q('white', 'y', 2.5, SO0, SO1, LT1, LT1 + 0.2, -1);
  SG('z', LT1 - 0.012, 180.4, 188.4, 2.75, 4.05, -1, S.name);
  SG('z', LT1 - 0.012, 195.7, 196.9, 1.4, 2.6, -1, S.up);
  // lift doors (brushed steel pair in a frame) between the lettering and the stair
  for (const x0 of [190.2, 192.6]) { fx(x0 - 0.1, E, LT1 - 0.06, x0 + 1.3, 2.5, LT1, 'vcS', c3(0xa8acb0)); fx(x0, E, LT1 - 0.07, x0 + 1.2, 2.32, LT1 - 0.06, 'vcS', STEEL); fx(x0 + 0.595, E, LT1 - 0.075, x0 + 0.605, 2.32, LT1 - 0.07, 'vcS', DST); fx(x0 + 1.35, 1.1, LT1 - 0.04, x0 + 1.45, 1.3, LT1, 'vcS', STEEL); }
  hit(LS0, LT1, SO0, LT1 + 0.1, 0, LCE); hit(SO1, LT1, LS1, LT1 + 0.1, 0, LCE);
  // welcome desk: white body, oak top, a monitor; lounge chairs and a low table by the west wall; plants
  fx(184.4, E, 311.9, 188.6, E + 1.02, 312.6, 'vc', W1); fx(184.3, E + 1.02, 311.85, 188.7, E + 1.07, 312.7, 'oak');
  fx(184.6, E + 0.72, 312.6, 188.4, E + 0.76, 313.3, 'vc', W1); hit(184.3, 311.85, 188.7, 313.3, 0, E + 1.07);
  mon(186.5, 313.05, face(0, 1), E + 0.76);
  for (const [x, z, ry] of [[180.0, 308.6, face(1, 0.3)], [180.0, 310.4, face(1, -0.3)], [182.0, 307.6, face(-0.2, 1)]]) arm(x, z, ry, E, CUSH);
  fx(180.9, E, 309.0, 181.7, E + 0.42, 310.0, 'vc', W1); hit(180.9, 309.0, 181.7, 310.0, 0, E + 0.42);
  plant(179.1, 313.9, E); plant(198.3, 307.5, E);
  // bench along the east wall
  fx(197.9, E + 0.42, 309.0, 198.6, E + 0.47, 313.4, 'oak'); for (const z of [309.2, 313.2]) fx(198.0, E, z - 0.04, 198.5, E + 0.42, z + 0.04, 'vcS', DST); hit(197.9, 309.0, 198.6, 313.4, 0, E + 0.47);
  K.light(188.7, 3.6, 310.8, { intensity: 22, distance: 10, color: 0xffe8cc, decay: 1.6 });
  for (const [x, z, r] of [[185.5, 309.5, 3.2], [192.5, 310.5, 3.0], [181.0, 312.0, 2.4]]) K.lightPool(x, z, r, { y: E + 0.012, intensity: 0.1 });

  yield;
  // ======================================================================================================================
  // STAIR ENCLOSURE (always shown): grey porcelain treads with steel nosings, two flights of 13 risers rising toward -s
  // ======================================================================================================================
  K = Ks.st;
  cells(ST0, ST1, SZ0, SZ1, -0.5, CE, 3);
  Q('porc', 'y', E, SF, ST1, SZ0, SZ1, 1, GTER); hit(SF, SZ0, 199.3, SZ1, -0.5, E, fl);
  const step = (xr, top) => { // riser at s = xr (faces +s), tread xr - TR .. xr at `top`
    Q('porc', 'y', top, xr - TR, xr, SZ0, SZ1, 1, GTER); Q('porc', 'x', xr, SZ0, SZ1, top - RH, top, 1, DTER);
    fx(xr - 0.05, top - 0.012, SZ0, xr + 0.006, top + 0.004, SZ1, 'vcS', STEEL);
    hit(xr - TR, SZ0, xr, SZ1, -0.5, top, fl);
  };
  for (let k = 1; k <= 12; k++) step(SF - (k - 1) * TR, E + k * RH);
  // mid landing (riser 13), flight 2 (risers 14..25), the top landing (riser 26)
  { const y = E + 13 * RH; Q('porc', 'y', y, SM0, SM1, SZ0, SZ1, 1, GTER); Q('porc', 'x', SM1, SZ0, SZ1, y - RH, y, 1, DTER);
    fx(SM1 - 0.05, y - 0.012, SZ0, SM1 + 0.006, y + 0.004, SZ1, 'vcS', STEEL); hit(SM0, SZ0, SM1, SZ1, -0.5, y, fl); }
  for (let k = 14; k <= 25; k++) step(SM0 - (k - 14) * TR, E + k * RH);
  Q('porc', 'y', F2, ST0, STP, SZ0, SZ1, 1, GTER); Q('porc', 'x', STP, SZ0, SZ1, F2 - RH, F2, 1, DTER);
  fx(STP - 0.05, F2 - 0.012, SZ0, STP + 0.006, F2 + 0.004, SZ1, 'vcS', STEEL); hit(ST0, SZ0, STP, SZ1, -0.5, F2, fl);
  // walls (white, painted block), the two openings, ceiling with a slot light
  WR('white', 'z', SZ0, ST0, ST1, 0, CE, [[SO0, E, SO1, 2.5]], 1);
  WR('white', 'z', SZ1, ST0, ST1, 0, CE, [[SU0, F2, SU1, F2 + 2.4]], -1);
  Q('white', 'x', ST1, SZ0, SZ1, 0, CE, -1); Q('white', 'x', ST0, SZ0, SZ1, F2 - 0.3, CE, 1);
  for (const [x, n] of [[SU0, 1], [SU1, -1]]) Q('white', 'x', x, SZ1, SZ1 + 0.2, F2, F2 + 2.4, n);
  Q('white', 'y', F2 + 2.4, SU0, SU1, SZ1, SZ1 + 0.2, -1); Q('porc', 'y', F2, SU0, SU1, SZ1, SZ1 + 0.2, 1, GTER);
  Q('white', 'y', CE, ST0, ST1, SZ0, SZ1, -1);
  Q('light', 'y', CE - 0.006, 187.5, 198.5, 315.75, 315.85, -1);
  // painted base following the pitch (a dark band at the wall foot of every tread) and the steel wall rails
  for (const [z, n] of [[SZ0 + 0.004, 1], [SZ1 - 0.004, -1]]) {
    beam('vcS', [SF + 0.3, E + 0.9, z + n * 0.07], [SM1, E + 13 * RH + 0.9, z + n * 0.07], 0.045, STEEL);
    beam('vcS', [SM1, E + 13 * RH + 0.9, z + n * 0.07], [SM0, E + 13 * RH + 0.9, z + n * 0.07], 0.045, STEEL);
    beam('vcS', [SM0, E + 13 * RH + 0.9, z + n * 0.07], [STP - 0.3, F2 + 0.9, z + n * 0.07], 0.045, STEEL);
  }
  // the enclosure's walls as colliders: the lobby side (above the lobby's own wall), the corridor side, the east end
  hit(ST0, SZ0 - 0.05, SO0, SZ0 + 0.02, 0, CE + 0.6); hit(SO0, SZ0 - 0.05, SO1, SZ0 + 0.02, 2.5, CE + 0.6); hit(SO1, SZ0 - 0.05, ST1, SZ0 + 0.02, 0, CE + 0.6);
  hit(ST0, SZ1, SU0, 316.9, F2, CE + 0.6); hit(SU1, SZ1, 199.3, 316.9, 0, CE + 0.6); hit(SU0, SZ1, SU1, 316.9, F2 + 2.4, CE + 0.6);
  hit(ST1, SZ0, 199.3, 316.9, 0, CE + 0.6);
  K.light(192.5, 6.9, 315.8, { intensity: 14, distance: 9, color: 0xfff0dc, decay: 1.6 });
  K.lightPool(SF + 1.0, 315.8, 1.6, { y: E + 0.012, intensity: 0.1 });

  yield;
  // ======================================================================================================================
  // SUITE (second floor)
  // ======================================================================================================================
  K = Ks.su;
  cells(OS0, OS1, WT, KT0, F2 - 0.2, CE);
  cells(KS0, KS1, KT0, KT1, F2 - 0.2, CE);
  cells(HS0, KS1, KT1, HT1, F2 - 0.2, CE);
  // the void under the second floor and the rooms beyond the glass (not walkable) are solid; their tops are the floor
  hit(OS0, WT, LS0, OT1, -0.5, F2); hit(BS0, OT1, HS0, BT1, -0.5, F2); hit(LS0, LT1, ST0, OT1, -0.5, F2);
  hit(HS0, OT1, 190.3, HT1, -0.5, F2); hit(ST0, SZ1, 190.3, OT1, -0.5, F2);
  hit(LS0, WT, OS1, LT1, LCE, F2, fl); // the slab over the lobby's west end
  hit(LS0, TG, OS1, WT, LCE, CE + 0.6); hit(OS1, TG, 199.3, LT1, LCE, CE + 0.6); hit(OS1, LT1, ST0, SZ1, 0, CE + 0.6); // office block + tower
  hit(OS0, KT0, KS0, OT1, F2, CE + 0.6); hit(KS0, KT1, BS0, OT1, F2, CE + 0.6); hit(BS0, KT1, HS0, BT1, F2, CE + 0.6); // offices, lab
  hit(KS1, KT0, 190.3, HT1, F2, CE + 0.6); // corridor + huddle east end
  // floors: grey-brown carpet tile; the cafe's pale porcelain pad; the lab's grey floor
  Q('carp', 'y', F2, OS0, CS0, WT, KT0, 1, CARP); Q('carp', 'y', F2, CS0, OS1, WT, CT0, 1, CARP);
  Q('porc', 'y', F2, CS0, OS1, CT0, KT0, 1, PALE);
  Q('carp', 'y', F2, KS0, KS1, KT0, KT1, 1, CARP); Q('carp', 'y', F2, HS0, KS1, KT1, HT1, 1, CARPD);
  Q('carp', 'y', F2, OS0, KS0, KT0, OT1, 1, CARPD); Q('porc', 'y', F2, BS0, HS0, KT1, BT1, 1, LABF);
  // ceilings: tile with troffers; the cafe's red box soffit; the lab's white deck
  Q('ceil', 'y', CE, OS0, OS1, WT, KT0, -1); Q('ceil', 'y', CE, KS0, KS1, KT0, KT1, -1); Q('ceil', 'y', CE, HS0, KS1, KT1, HT1, -1);
  Q('ceil', 'y', CE, OS0, KS0, KT0, OT1, -1); Q('white', 'y', CE, BS0, HS0, KT1, BT1, -1);
  troffers(OS0, CS0 - 0.4, WT + 0.4, KT0, CE, 2.4, 2.4); troffers(KS0, KS1, KT0, KT1, CE, 2.4, 2.3, 'x');
  troffers(HS0 + 0.6, KS1 - 0.6, KT1 + 1.0, HT1 - 0.8, CE, 2.4, 2.4);
  for (let x = OS0 + 2.5; x < KS0; x += 5) troffers(x - 1.2, x + 1.2, KT0 + 0.6, OT1 - 0.6, CE, 2.4, 3.0);
  yield;
  // window wall (t 307.95): the two-storey pairs cut by the ceiling, white reveals, sills, slim frames, clear glass
  { const holes = []; for (const c of WCEN) for (const [a, b] of WPAIR(c)) holes.push([a, SILL, b, CE + 0.1]);
    WR('white', 'z', WT, OS0, OS1, F2, CE, holes, 1); base('z', WT, OS0, OS1, F2, 1);
    for (const c of WCEN) for (const [a, b] of WPAIR(c)) {
      for (const [x, n] of [[a, 1], [b, -1]]) Q('white', 'x', x, 307.8, WT, SILL, CE, n);
      fx(a - 0.04, SILL - 0.04, 307.8, b + 0.04, SILL, WT + 0.06, 'white');
      Q('glass', 'z', 307.82, a, b, SILL, CE, 1); Q('day', 'z', 307.8, a, b, SILL, CE, 1);
      fx(a, SILL, 307.82, b, SILL + 0.05, 307.86, 'vcS', ALU); fx(a, 9.0 - 2.4, 307.82, b, 9.0 - 2.35, 307.86, 'vcS', ALU);
      for (const x of [a, b]) fx(x - 0.025, SILL, 307.82, x + 0.025, CE, 307.86, 'vcS', ALU);
    }
    // the open floor's end wall, the office block's west face behind the cafe
    Q('white', 'x', OS0, WT, KT0, F2, CE, 1); base('x', OS0, WT, KT0, F2, 1);
  }
  // roller shades half down in two pairs (cso-05: light grey)
  for (const c of [161.83, 174.77]) for (const [a, b] of WPAIR(c)) Q('vc', 'z', 307.9, a, b, 6.7, CE - 0.02, 1, c3(0xc8c6c0));
  yield;
  // glass offices (s 152..172, t 316.7..320.8; not walkable): glass fronts with a frosted band, aluminium frames, doors
  for (let i = 0; i < 4; i++) {
    const x0 = OS0 + i * 5, x1 = x0 + 5, dx = x1 - 1.25;
    Q('glass', 'z', KT0, x0, x1, F2, F2 + 2.75, -1);
    Q('vc', 'z', KT0 - 0.004, x0 + 0.05, dx - 0.55, F2 + 1.05, F2 + 1.5, -1, FROST);
    fx(x0, F2, KT0 - 0.05, x1, F2 + 0.08, KT0 + 0.03, 'vcS', ALU); fx(x0, F2 + 2.72, KT0 - 0.05, x1, F2 + 2.8, KT0 + 0.03, 'vcS', ALU);
    for (const x of [x0 + 0.03, dx - 0.5, dx + 0.45, x1 - 0.03]) fx(x - 0.03, F2, KT0 - 0.05, x + 0.03, F2 + 2.75, KT0 + 0.03, 'vcS', ALU);
    beam('vcS', [dx + 0.3, F2 + 0.9, KT0 - 0.07], [dx + 0.3, F2 + 1.5, KT0 - 0.07], 0.025, STEEL);
    // inside: white desk, a dark chair, a low credenza, a monitor; partition, back wall
    fx(x0 + 1.0, F2 + 0.72, 318.9, x0 + 3.0, F2 + 0.76, 319.7, 'vc', W1); for (const x of [x0 + 1.05, x0 + 2.92]) fx(x, F2, 318.95, x + 0.03, F2 + 0.72, 319.65, 'vc', W1);
    mon(x0 + 2.0, 319.5, face(0, -1), F2 + 0.76);
    task(x0 + 2.0, 318.4, face(0, 1), F2, c3(0x2a2c30));
    fx(x0 + 0.3, F2, 320.3, x0 + 4.2, F2 + 0.7, 320.75, 'vc', c3(0xd8d4cc));
    if (i > 0) { fx(x0 - 0.05, F2, KT0, x0 + 0.05, CE, OT1, 'white'); }
    SG('z', OT1 - 0.01, x0 + 1.2, x0 + 3.0, F2 + 1.4, F2 + 2.3, -1, i % 2 ? S.art : S.wb);
  }
  Q('white', 'z', OT1, OS0, KS0, F2, CE, -1); Q('white', 'x', OS0, KT0, OT1, F2, CE, 1);
  Q('white', 'z', KT0, OS0, KS0, F2 + 2.8, CE, -1);
  Q('white', 'x', KS0, KT0, OT1, F2, CE, -1);
  yield;
  // open workspace (cso-05): two rows of white bench desks with frosted screens and monitors, blue task chairs
  for (const [z0, z1] of [[310.2, 311.8], [313.0, 314.6]]) {
    const zm = (z0 + z1) / 2;
    for (const [x0, x1] of [[157.6, 163.6], [164.6, 170.6]]) {
      fx(x0, F2 + 0.71, z0, x1, F2 + 0.75, z1, 'vc', W1);
      for (const x of [x0 + 0.03, (x0 + x1) / 2, x1 - 0.06]) fx(x, F2, z0 + 0.05, x + 0.03, F2 + 0.71, z1 - 0.05, 'vc', W1);
      fx(x0 + 0.05, F2 + 0.75, zm - 0.015, x1 - 0.05, F2 + 1.22, zm + 0.015, 'vc', SCRN);
      fx(x0 + 0.05, F2 + 1.22, zm - 0.02, x1 - 0.05, F2 + 1.24, zm + 0.02, 'vcS', ALU);
      hit(x0, z0, x1, z1, F2, F2 + 1.24);
      for (let x = x0 + 0.75; x < x1; x += 1.5) {
        mon(x, zm - 0.2, face(0, -1), F2 + 0.75, (x * 10) % 3 < 1.5 ? S.mon : S.code);
        mon(x, zm + 0.2, face(0, 1), F2 + 0.75, (x * 10) % 3 < 1.5 ? S.code : S.mon);
        if ((x * 7) % 5 > 1) task(x, z0 - 0.45, face(0, 1), F2); if ((x * 3) % 4 > 1) task(x, z1 + 0.45, face(0, -1), F2);
      }
    }
  }
  // lime lounge chairs by the windows with a white low table; a tall plant; a storage wall of white lockers
  for (const [x, z, ry] of [[153.2, 309.1, face(1, 0.4)], [153.2, 310.7, face(1, -0.4)], [155.4, 308.8, face(-0.3, 1)], [155.5, 311.2, face(-0.3, -1)]]) arm(x, z, ry, F2, LIME);
  CY('vc', 154.4, 310.0, 0.45, 0.45, F2 + 0.38, F2 + 0.42, 18, W1); CY('vcS', 154.4, 310.0, 0.05, 0.05, F2, F2 + 0.38, 8, W1, { top: false }); hitP(ring(154.4, 310.0, 0.45, 0.45, 10), F2, F2 + 0.42);
  plant(152.6, 312.4, F2, 1.7); plant(156.8, 308.5, F2, 1.2);
  fx(OS0, F2, 313.2, OS0 + 0.6, F2 + 1.9, KT0 - 0.2, 'vc', W1); hit(OS0, 313.2, OS0 + 0.6, KT0 - 0.2, F2, F2 + 1.9);
  for (let z = 313.4; z < KT0 - 0.3; z += 0.6) fx(OS0 + 0.6, F2 + 0.1, z, OS0 + 0.605, F2 + 1.85, z + 0.008, 'vc', c3(0xb8b8b4));
  // a printer station and a whiteboard on wheels by the office fronts
  fx(171.0, F2, 315.2, 172.0, F2 + 1.1, 316.2, 'vc', c3(0xdcdcd8)); fx(171.05, F2 + 1.1, 315.25, 171.95, F2 + 1.18, 316.15, 'vc', c3(0x5a5c60)); hit(171.0, 315.2, 172.0, 316.2, F2, F2 + 1.18);
  K.light(158.5, 7.1, 312.4, { intensity: 16, distance: 8, color: 0xfff1dc, decay: 1.6 });
  K.light(167.5, 7.1, 312.4, { intensity: 16, distance: 8, color: 0xfff1dc, decay: 1.6 });
  for (const [x, z, r] of [[160.6, 312.4, 3.4], [167.6, 312.4, 3.4], [154.4, 310.0, 2.2]]) K.lightPool(x, z, r, { y: F2 + 0.012, intensity: 0.09 });
  yield;
  // cafe (cso-06): red box soffit with linear LEDs and pendants, orange end wall, glass-tile backsplash, counter, fridge,
  // granite waterfall bar with white stools; the corridor wall's cafe face
  { const SB = 6.9;
    Q('vc', 'y', SB, CS0, OS1, CT0, KT0 - 0.1, -1, RED);
    Q('vc', 'x', CS0, CT0, KT0 - 0.1, SB, CE, -1, RED); Q('vc', 'z', CT0, CS0, OS1, SB, CE, -1, RED);
    for (const z of [310.6, 312.3, 314.0, 315.7]) Q('light', 'y', SB - 0.005, CS0 + 0.4, OS1 - 0.4, z - 0.04, z + 0.04, -1);
    for (const z of [312.0, 313.2, 314.4]) { CY('vc', 178.35, z, 0.17, 0.17, 5.95, 6.25, 12, c3(0xf2f0ea), { bottom: true }); dl(178.35, z, 5.945, 0.14); beam('vcS', [178.35, 6.25, z], [178.35, SB, z], 0.012, DST); }
    // the office block's cafe face: orange panel, then the counter wall
    Q('vc', 'x', OS1 - 0.005, WT, CT0, F2, CE, -1, WH); Q('vc', 'x', OS1 - 0.005, CT0, 312.3, F2, SB, -1, ORNG);
    Q('white', 'x', OS1 - 0.005, 312.3, KT0 - 0.1, F2, SB, -1);
    fx(181.35, F2, 312.4, OS1, F2 + 0.86, 315.75, 'vc', W1); fx(181.3, F2 + 0.86, 312.38, OS1, F2 + 0.9, 315.77, 'vc', GRAN); SG('y', F2 + 0.902, 181.3, OS1, 312.38, 315.77, 1, S.gran);
    SG('x', OS1 - 0.01, 312.4, 315.75, F2 + 0.9, F2 + 1.45, -1, S.tile);
    fx(181.62, F2 + 1.45, 312.4, OS1, F2 + 2.2, 315.75, 'vc', W1);
    for (let z = 312.4; z < 315.7; z += 0.6) fx(181.345, F2 + 0.1, z + 0.02, 181.35, F2 + 0.8, z + 0.58, 'vc', c3(0xe6e6e2));
    fx(181.25, F2, 315.85, OS1, F2 + 1.92, KT0 - 0.12, 'vcS', c3(0xb4b8bc)); fx(181.22, F2 + 1.2, 315.9, 181.25, F2 + 1.6, 315.94, 'vcS', DST);
    hit(181.25, 312.38, OS1, KT0 - 0.1, F2, F2 + 1.92);
    // granite waterfall bar on the pad
    fx(177.95, F2 + 1.0, 311.2, 178.75, F2 + 1.05, 315.0, 'vc', GRAN); SG('y', F2 + 1.052, 177.95, 178.75, 311.2, 315.0, 1, S.gran);
    for (const [z, n] of [[311.2, -1], [314.95, 1]]) { fx(177.95, F2, z, 178.75, F2 + 1.0, z + 0.05, 'vc', GRAN); SG('z', n < 0 ? z - 0.002 : z + 0.052, 177.95, 178.75, F2, F2 + 1.0, n, S.gran); }
    fx(178.05, F2 + 0.05, 311.3, 178.7, F2 + 1.0, 314.9, 'vc', c3(0x3a3a3c));
    hit(177.95, 311.2, 178.75, 315.0, F2, F2 + 1.05);
    for (let z = 311.6; z < 314.8; z += 0.62) bstool(177.35, z, face(1, 0), F2);
    // the cafe's +t wall (the corridor wall's other face), an exit sign at the corridor mouth
    Q('white', 'z', KT0 - 0.1, CS0, OS1, F2, CE, -1);
    fx(173.2, CE - 0.36, KT0 - 0.04, 174.4, CE - 0.06, KT0 + 0.04, 'vc', W1); SG('z', KT0 - 0.045, 173.25, 174.35, CE - 0.34, CE - 0.08, -1, S.exit);
    hit(CS0, KT0 - 0.1, OS1, KT0 + 0.1, F2, CE + 0.6);
    K.light(178.7, 6.6, 313.4, { intensity: 14, distance: 7.5, color: 0xffe6c8, decay: 1.6 });
    K.lightPool(178.4, 313.2, 2.8, { y: F2 + 0.012, intensity: 0.12, color: 0xfff0dc });
  }
  yield;
  // corridor (cso-04): the navy wall with the acrylic word panels, the circle relief and the ProEd plaque on the -t side;
  // white walls, the lab's interior window, an office door and the huddle room's open front on the +t side
  Q('vc', 'z', KT0 + 0.1, CS0, SU0, F2, CE, 1, NAVY); base('z', KT0 + 0.1, CS0, SU0, F2, 1);
  Q('white', 'z', KT0 + 0.1, SU1, KS1, F2, CE, 1); base('z', KT0 + 0.1, SU1, KS1, F2, 1);
  Q('white', 'x', CS0, KT0 - 0.1, KT0 + 0.1, F2, CE, -1);
  for (const [x, n] of [[SU0, -1], [SU1, 1]]) Q('white', 'x', x, KT0 + 0.1, KT0 - 0.0, F2, F2 + 2.4, n);
  Q('white', 'z', KT0 + 0.1, SU0, SU1, F2 + 2.4, CE, 1);
  [S.w1, S.w2, S.w3, S.w4].forEach((px, i) => { const x0 = 176.0 + i * 1.5; SG('z', KT0 + 0.13, x0, x0 + 1.3, F2 + 0.95, F2 + 2.25, 1, px); fx(x0, F2 + 0.95, KT0 + 0.1, x0 + 1.3, F2 + 2.25, KT0 + 0.125, 'glass'); });
  SG('z', KT0 + 0.12, 182.15, 183.1, F2 + 0.95, F2 + 1.9, 1, S.circ);
  fx(183.4, F2 + 1.62, KT0 + 0.1, 185.9, F2 + 2.42, KT0 + 0.14, 'oak'); SG('z', KT0 + 0.145, 183.45, 185.85, F2 + 1.66, F2 + 2.38, 1, S.plaq);
  SG('z', KT0 + 0.112, 183.45, 185.85, F2 + 0.6, F2 + 1.5, 1, S.miss);
  // +t side: office door (oak, steel frame), the lab window over a white dado, the huddle front stubs, the end wall
  WR('white', 'z', KT1, KS0, HS0, F2, CE, [[173.0, F2, 174.0, F2 + 2.3], [175.5, F2 + 0.9, 184.0, F2 + 2.6]], -1);
  base('z', KT1, KS0, 173.0, F2, -1); base('z', KT1, 174.0, HS0, F2, -1);
  Q('oak', 'z', KT1 + 0.04, 173.0, 174.0, F2, F2 + 2.3, -1, c3(0xe8c8a0));
  for (const [x0, x1, y0, y1] of [[172.94, 173.0, F2, F2 + 2.36], [174.0, 174.06, F2, F2 + 2.36], [172.94, 174.06, F2 + 2.3, F2 + 2.36]]) fx(x0, y0, KT1 - 0.02, x1, y1, KT1 + 0.04, 'vcS', ALU);
  beam('vcS', [173.85, F2 + 1.0, KT1 - 0.06], [173.65, F2 + 1.0, KT1 - 0.06], 0.025, STEEL);
  Q('glass', 'z', KT1 + 0.02, 175.5, 184.0, F2 + 0.9, F2 + 2.6, -1);
  for (const [y0, y1] of [[F2 + 0.86, F2 + 0.92], [F2 + 2.58, F2 + 2.64]]) fx(175.5, y0, KT1 - 0.02, 184.0, y1, KT1 + 0.06, 'vcS', ALU);
  for (let x = 175.5; x <= 184.01; x += 8.5 / 4) fx(x - 0.03, F2 + 0.9, KT1 - 0.02, x + 0.03, F2 + 2.6, KT1 + 0.06, 'vcS', ALU);
  for (const [x, n] of [[175.5, 1], [184.0, -1]]) Q('white', 'x', x, KT1, KT1 + 0.12, F2 + 0.9, F2 + 2.6, n);
  Q('white', 'y', F2 + 0.9, 175.5, 184.0, KT1, KT1 + 0.12, 1); Q('white', 'y', F2 + 2.6, 175.5, 184.0, KT1, KT1 + 0.12, -1);
  SG('z', KT1 - 0.01, 174.3, 174.9, F2 + 1.45, F2 + 1.75, -1, S.room);
  // huddle front: stubs and a header, open between
  for (const [x0, x1] of [[HS0, 185.0], [189.5, KS1]]) { Q('white', 'z', KT1, x0, x1, F2, CE, -1); fx(x0, F2, KT1, x1, F2 + 0.003, KT1 + 0.12, 'white'); }
  Q('white', 'z', KT1, 185.0, 189.5, F2 + 2.6, CE, -1); Q('white', 'y', F2 + 2.6, 185.0, 189.5, KT1, KT1 + 0.12, -1);
  for (const [x, n] of [[185.0, 1], [189.5, -1]]) Q('white', 'x', x, KT1, KT1 + 0.12, F2, F2 + 2.6, n);
  hit(HS0, KT1, 185.0, KT1 + 0.12, F2, CE + 0.6); hit(189.5, KT1, KS1, KT1 + 0.12, F2, CE + 0.6);
  // end walls: the corridor's west end (the offices' east wall face), the east end with the exit door and sign
  Q('white', 'x', KS0, KT0, KT1, F2, CE, 1);
  Q('white', 'x', KS1, KT0, KT1, F2, CE, -1);
  Q('vcS', 'x', KS1 - 0.02, 317.3, 318.4, F2, F2 + 2.3, -1, c3(0x8a9096)); beam('vcS', [KS1 - 0.08, F2 + 1.0, 317.45], [KS1 - 0.08, F2 + 1.0, 318.25], 0.04, STEEL);
  fx(KS1 - 0.08, F2 + 2.45, 317.25, KS1, F2 + 2.75, 318.45, 'vc', W1); SG('x', KS1 - 0.082, 317.3, 318.4, F2 + 2.47, F2 + 2.73, -1, S.exit);
  K.light(181.0, 7.15, 317.85, { intensity: 12, distance: 8, color: 0xfff1dc, decay: 1.6 });
  for (const x of [176.0, 181.0, 186.5]) K.lightPool(x, 317.85, 1.7, { y: F2 + 0.012, intensity: 0.1 });
  yield;
  // huddle room (cso-03): white walls, the oval high table with drafting stools, a dual-monitor cart, the orange-backed shelf
  Q('white', 'x', HS0, KT1, HT1, F2, CE, 1); Q('white', 'x', KS1, KT1, HT1, F2, CE, -1); Q('white', 'z', HT1, HS0, KS1, F2, CE, -1);
  base('x', HS0, KT1 + 0.12, HT1, F2, 1); base('x', KS1, KT1 + 0.12, HT1, F2, -1); base('z', HT1, HS0, KS1, F2, -1);
  { const x = 187.4, z = 321.4;
    CY('vc', x, z, 1.15, 0.62, F2 + 1.0, F2 + 1.04, 24, W1, { bottom: true }); CY('vcS', x, z, 0.06, 0.06, F2, F2 + 1.0, 8, W1, { top: false });
    CY('vcS', x, z, 0.5, 0.3, F2, F2 + 0.02, 16, W1); hitP(ring(x, z, 1.15, 0.62, 14), F2, F2 + 1.04);
    for (const a of [0.0, 1.3, 1.85, 3.14, 4.45, 5.0]) dstool(x + Math.cos(a) * 1.45, z + Math.sin(a) * 0.95, F2);
  }
  // monitor cart at the room's east wall facing the table
  { const x = 189.4, z = 321.4; fx(x - 0.3, F2, z - 0.3, x + 0.3, F2 + 0.06, z + 0.3, 'vcS', DST); beam('vcS', [x, F2, z], [x, F2 + 1.3, z], 0.08, DST);
    for (const dz of [-0.36, 0.36]) { fx(x - 0.06, F2 + 1.2, z + dz - 0.34, x - 0.02, F2 + 1.62, z + dz + 0.34, 'vc', BLK); SG('x', x - 0.062, z + dz - 0.32, z + dz + 0.32, F2 + 1.22, F2 + 1.6, -1, dz < 0 ? S.htv : S.code); }
    hit(x - 0.3, z - 0.7, x + 0.3, z + 0.7, F2, F2 + 1.62); }
  // shelf unit on the west wall: white carcass, orange backs, books and bins
  { const x0 = HS0, x1 = HS0 + 0.4, z0 = 319.8, z1 = 323.0;
    Q('vc', 'x', x0 + 0.01, z0, z1, F2, F2 + 1.9, 1, ORNG);
    for (const z of [z0, (z0 + z1) / 2, z1]) fx(x0, F2, z - 0.02, x1, F2 + 1.9, z + 0.02, 'vc', W1);
    for (const y of [F2, F2 + 0.62, F2 + 1.26, F2 + 1.88]) fx(x0, y, z0, x1, y + 0.03, z1, 'vc', W1);
    const R = rng(77), BC = [c3(0x2a4a8a), c3(0xe8e2d0), c3(0x8a2a22), c3(0x3a3c40), c3(0xcfb991)];
    for (const y of [F2 + 0.03, F2 + 0.65]) for (let z = z0 + 0.1; z < z1 - 0.2; z += 0.35 + R() * 0.3) fx(x0 + 0.05, y, z, x0 + 0.32, y + 0.2 + R() * 0.12, z + 0.04 + R() * 0.12, 'vc', BC[(R() * 5) | 0]);
    hit(x0, z0, x1, z1, F2, F2 + 1.9); }
  fx(HS0 + 1.6, F2 + 0.9, HT1 - 0.02, HS0 + 4.0, F2 + 2.1, HT1, 'vcS', ALU); SG('z', HT1 - 0.022, HS0 + 1.64, HS0 + 3.96, F2 + 0.94, F2 + 2.06, -1, S.wb);
  K.light(187.3, 7.15, 321.3, { intensity: 10, distance: 7, color: 0xfff1dc, decay: 1.6 });
  K.lightPool(187.4, 321.4, 2.4, { y: F2 + 0.012, intensity: 0.1 });
  yield;
  // maker lab (cso-07; seen through the corridor window, not walkable): green walls, butcher-block benches on black tool
  // chests, white cabinets with a pegboard, orange cord reels from the deck, a ducted white ceiling
  Q('vc', 'x', BS0, KT1, BT1, F2, CE, 1, GRNL); Q('vc', 'z', BT1, BS0, HS0, F2, CE, -1, GRNL); Q('white', 'x', HS0, KT1, BT1, F2, CE, -1);
  Q('white', 'z', KT1 + 0.12, BS0, 175.5, F2, CE, 1); Q('white', 'z', KT1 + 0.12, 184.0, HS0, F2, CE, 1);
  Q('white', 'z', KT1 + 0.12, 175.5, 184.0, F2, F2 + 0.9, 1); Q('white', 'z', KT1 + 0.12, 175.5, 184.0, F2 + 2.6, CE, 1);
  for (const [x0, x1] of [[176.3, 179.6], [180.4, 183.7]]) {
    fx(x0, F2 + 0.88, 321.3, x1, F2 + 0.95, 322.3, 'oak');
    for (const xc of [x0 + 0.05, x1 - 0.85]) { fx(xc, F2, 321.35, xc + 0.8, F2 + 0.88, 322.25, 'vc', c3(0x1a1b1d)); SG('z', 321.345, xc + 0.04, xc + 0.76, F2 + 0.06, F2 + 0.84, -1, S.drw); }
    mon((x0 + x1) / 2, 322.1, face(0, -1), F2 + 0.95, S.lab);
  }
  fx(BS0 + 0.6, F2, 324.3, HS0 - 0.6, F2 + 0.88, BT1, 'vc', W1); fx(BS0 + 0.6, F2 + 0.88, 324.25, HS0 - 0.6, F2 + 0.93, BT1, 'oak');
  SG('z', BT1 - 0.01, 176.2, 183.4, F2 + 1.15, F2 + 2.35, -1, S.peg);
  fx(BS0 + 0.6, F2 + 2.45, 324.65, HS0 - 0.6, F2 + 3.0, BT1, 'vc', W1);
  for (const [x, z] of [[177.9, 321.8], [181.2, 321.8], [183.0, 323.4], [176.6, 323.4]]) { CY('vc', x, z, 0.17, 0.17, CE - 0.95, CE - 0.83, 12, c3(0xf07a1a), { bottom: true }); beam('vcS', [x, CE - 0.83, z], [x, CE, z], 0.02, BLK); beam('vcS', [x, CE - 0.95, z], [x, F2 + 1.3, z], 0.012, c3(0xf07a1a)); }
  for (const z of [320.6, 323.6]) { const y = CE - 0.4; fx(BS0, y - 0.25, z - 0.25, HS0, y + 0.25, z + 0.25, 'vc', c3(0xe8e8e4)); } // white ducts
  Q('light', 'y', CE - 0.01, 176.0, 183.5, 322.2, 322.35, -1); Q('light', 'y', CE - 0.01, 176.0, 183.5, 324.0, 324.15, -1);
  K.light(179.7, 7.1, 322.4, { intensity: 10, distance: 7, color: 0xfff6ea, decay: 1.6 });
  K.lightPool(179.9, 321.8, 2.8, { y: F2 + 0.012, intensity: 0.1 });

  // ---------------------------------------------------------------- nav (the ground lobby; the suite is above the ground nav)
  if (dry) {
    const nav = (ax, az, bx, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
    nav((D0 + D1) / 2, 303.4, (D0 + D1) / 2, 309.0, 1.6);
    nav(181.0, 309.6, 197.6, 309.6, 2.4);
    nav(198.1, 309.6, 198.1, 316.0, 1.4);
  }
}
