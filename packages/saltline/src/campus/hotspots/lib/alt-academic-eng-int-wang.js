// Seng-Liang Wang Hall: the walk-in ground floor behind the entrance tower's bay-2 (west) door and the second floor above it
// (team alt/academic-eng; wang.js is ours too). Lazy interior (hifi/hotspots.js
// "Lazy interiors": colliders eager, meshes lazy): wangInterior() runs plan() once on a DRY interior kit (colliders,
// interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on three MESH-ONLY kits (lobby, core,
// suite) sharing one material set, sliced (plan is a function*, yields between rooms; runPlan builds ~6 ms a frame) the first
// time the camera comes near; the canvases are painted one per slice in interior.warm. build() returns `floors` so a camera
// inside sees only the floor its eye is on (the lobby, or the suite); the stair and lift core is always shown. plan() is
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
// The layout is PLAN-BASED (Purdue FMS floor plans WANG floors 1-2: internal reference, not committed; room numbers only, no
// occupant names; reference/hifi-v2/interiors/wang/layout-spec.md marks every item plan / photo / inferred). Floor 1: the
// west vestibule behind the open bay-2 door, the front zone behind bay 1, the through-lobby between the 1H02 commons and the
// tenant (Purdue Federal), the core (stair 1S01 | passage | lifts 1E01), the north hall 1H01 to the parking-lot vestibules,
// the restroom stub. Floor 2: conference 2501 behind the tower's curtain wall, the lift lobby (2H03), lounge 2H02 fitted
// out as the cafe (cso-06), the Spatial Computing Hub 2500.7 (cso-05 benching, cso-07 maker bench), conference 2503 as the
// huddle room (cso-03), corridor 2H03 with the navy wall (cso-04). Inferred: furniture, finishes (from the CSO photos),
// which restroom is which, the office fronts inside the hub, the stair's flight direction. The plan's tower is ~4.5 m
// narrower on the SE side than wang.js's (s 182.3 vs 178): the exterior is kept and the interior fitted inside it.
import { Color, DoubleSide, Group, MeshStandardMaterial } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';

const YAW = Math.atan2(0.7714101, -0.6363383); // wang.js W(): U = [-0.6363383, -0.7714101], V = [0.7714101, -0.6363383]

// ---------------------------------------------------------------- plan (local x = s, z = t)
// levels: lobby floor, lobby ceiling, second floor, its ceiling; the 26-riser stair (two flights of 13, a mid landing)
const E = 0.05, LCE = 4.3, F2 = 4.9, CE = 7.6, NR = 26, RH = (F2 - E) / NR, TR = 0.29;
// the tower's recessed storefront (wang.js: glass 1.4 behind the tower face t 305.2, soffit SB) and its piers / bays (s)
const TF = 305.2, TG = 306.6, SB = 3.95, PIERS = [[178.4, 179.6], [186.47, 187.47], [190.03, 191.03], [197.9, 199.1]];
const DC = 194.465, DL0 = DC - 1, DL1 = DC + 1, DH = 2.7; // the open bay-2 (west) door pair
// floor 1: the vestibule (bay 2) and front zone (bay 1) to VT; the lobby LB0..LB1 to the core (CT0..CT1: stair to CO1, the
// passage to PS1, the lift block to LB1); the north hall to NT1, its vestibules to NV1; the restroom stub RS0..LB0 x RT0..RT1
const VT = 309.6, VS0 = 191.03, VS1 = 197.9, FZ0 = 186.47;
const LB0 = 184.9, LB1 = 196.8, CT0 = 319.2, CT1 = 326.2, CO1 = 189.2, PS1 = 192.5, NT1 = 336.4, NV1 = 339.6;
const RS0 = 179.0, RT0 = 327.0, RT1 = 329.4;
const NDOOR = [[185.5, 188.5], [193.2, 196.2]];
// the stair core: flights A (SA0..SS1) and B (SS0..SB1), the foot / top landing SL..SZ1, the mid landing SZ0..SM; its door
const SS0 = 185.4, SS1 = 188.8, SZ0 = 319.5, SZ1 = 325.9, SA0 = 187.2, SB1 = 187.0, SL = 324.6, SM = SL - 12 * TR;
const SD0 = 187.2, SD1 = 188.6, SDH = 2.3;
// floor 2: 2501 (RE0..RW x RCW..RT, door RD0..RD1), the lounge / cafe (KS0..CO1 x RT..KT1, pad to KP1, door KD0..KD1),
// storage 2409 (GS0.., GT0..), the hub (RW..HB1 x HT0..CT0, door HD0..HD1), 2503 (QS0..QS1 x QT0..HT0, opening QO0..QO1),
// corridor 2H03 (LB0..LB1 x CT1..C2T1), the tower curtain wall CW0..CW1
const RE0 = 183.5, RW = 193.4, RCW = 305.4, RT = 315.5, RD0 = 190.3, RD1 = 192.3;
const KS0 = 172.5, KT1 = 319.2, KP1 = 181.5, KD0 = 316.0, KD1 = 317.8, GS0 = 185.2, GT0 = 318.0;
const HB1 = 204.5, HT0 = 313.8, HD0 = 316.5, HD1 = 318.0;
const QS0 = 193.8, QS1 = 197.7, QT0 = 307.6, QO0 = 195.8, QO1 = 197.0;
const C2T1 = 329.6, CW0 = 183.4, CW1 = 194.1;
const LIFT = [321.5, 323.9]; // the two lift cars' door centres (t) on the lift block's west face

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
  men: [1024, 768, 1152, 896], wom: [1152, 768, 1280, 896], r2501: [1280, 768, 1536, 832], r2503: [1280, 832, 1536, 896],
  r2599: [1536, 768, 1792, 832], stair: [1536, 832, 1792, 896], pf: [1024, 896, 1536, 1024], dirP: [1792, 768, 2048, 1024],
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
// sign atlas (2048 x 1024; rectangles in S), painted by a generator that yields between regions, so `warm` spreads it over
// several frames (painted whole it was one 32 to 55 ms frame under a 4 to 6x CPU throttle: the first-approach hitch)
function* signPaint(g) {
  const R = rng(34);
  {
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
    yield;
    // the wood ProEd plaque (cso-04): warm wood grain, brushed letters
    { g.fillStyle = '#9a6a3c'; g.fillRect(1024, 0, 512, 256);
      for (let i = 0; i < 120; i++) { g.strokeStyle = R() < 0.5 ? 'rgba(70,40,18,0.18)' : 'rgba(210,160,100,0.16)'; g.lineWidth = 1 + R() * 2; g.beginPath(); const y = R() * 256; g.moveTo(1024, y); g.bezierCurveTo(1190, y + R() * 16 - 8, 1370, y + R() * 16 - 8, 1536, y + R() * 10 - 5); g.stroke(); }
      txt('PURDUE ENGINEERING', 1282, 94, 40, 'rgba(0,0,0,0.3)'); txt('PURDUE ENGINEERING', 1280, 90, 40, '#e8e6e0');
      txt('PROFESSIONAL EDUCATION', 1282, 154, 40, 'rgba(0,0,0,0.3)'); txt('PROFESSIONAL EDUCATION', 1280, 150, 40, '#e8e6e0'); }
    // mission text in steel letters on navy
    { g.fillStyle = '#1e2844'; g.fillRect(1536, 0, 512, 256);
      ['Purdue Engineering Professional Education', 'delivers Purdue\'s world-class engineering', 'degrees, certificates and courses to working', 'professionals, online and on campus, so they', 'can lead, innovate and advance their careers.'].forEach((s, k) => { txt(s, 1560, 50 + k * 38, 22, '#c5cad2', 'left', 600); }); }
    yield;
    // white circle-relief panel (cso-04): rows of shallow domes, shaded
    { g.fillStyle = '#f2f2ef'; g.fillRect(0, 256, 256, 256);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
        const x = 22 + c * 42 + (r % 2) * 10, y = 278 + r * 42, rr = 12 + ((r * 7 + c * 3) % 5) * 2;
        const gr = g.createRadialGradient(x - rr * 0.4, y - rr * 0.4, 1, x, y, rr); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#e6e6e2'); gr.addColorStop(1, '#bdbdb8');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
      } }
    yield;
    // lobby lettering on the pale wall
    g.fillStyle = '#ecebe6'; g.fillRect(256, 256, 768, 128);
    txt('SENG-LIANG WANG HALL', 643, 299, 56, 'rgba(0,0,0,0.22)', 'center', 300); txt('SENG-LIANG WANG HALL', 640, 296, 56, '#5a5d62', 'center', 300);
    txt('PURDUE UNIVERSITY', 640, 350, 24, '#8b7a52', 'center', 600);
    // directory
    g.fillStyle = '#202226'; g.fillRect(256, 384, 256, 128); txt('WANG HALL', 384, 404, 20, '#cfb991');
    [['1', 'Purdue Federal'], ['1', 'ECE power + energy labs'], ['2', 'Engineering Professional Education'], ['2', 'Spatial Computing Hub']].forEach(([f, n], k) => { txt(f, 270, 432 + k * 20, 13, '#cfb991', 'left'); txt(n, 306, 432 + k * 20, 13, '#ffffff', 'left', 400); });
    // monitor: a lecture-capture editor
    g.fillStyle = '#16191e'; g.fillRect(512, 384, 256, 128); g.fillStyle = '#2b3240'; g.fillRect(512, 384, 256, 14);
    g.fillStyle = '#3a6db0'; g.fillRect(520, 404, 150, 84); g.fillStyle = '#d8dde4'; g.fillRect(528, 412, 134, 60);
    for (let k = 0; k < 6; k++) { g.fillStyle = ['#e0682a', '#6aa84f', '#cfb991'][k % 3]; g.fillRect(680, 408 + k * 15, 40 + R() * 40, 8); }
    // lobby TV: ProEd slide
    g.fillStyle = '#0f0f10'; g.fillRect(768, 384, 256, 128); g.fillStyle = '#cfb991'; g.fillRect(768, 384, 256, 8);
    txt('PURDUE ENGINEERING', 896, 418, 18, '#cfb991'); txt('Professional Education', 896, 448, 20, '#ffffff', 'center', 400); txt('2nd floor  ↑', 896, 482, 18, '#c8c8c8', 'center', 400);
    yield;
    // multicolour glass-tile backsplash (cso-06): 1 x 2 in tiles in blues, greens, oranges, greys
    { const C = ['#2a6fa8', '#4a90c0', '#7ab8d8', '#3f8a5a', '#8cbf4a', '#e0782c', '#f2a83a', '#c8c8c4', '#8a8e92', '#5a5e64', '#f4f2ea'];
      for (let y = 256; y < 512; y += 16) for (let x = 1024; x < 1536; x += 32) { g.fillStyle = C[(R() * C.length) | 0]; g.fillRect(x + ((y / 16) % 2) * 16 - 16, y, 31, 15); }
      g.fillStyle = 'rgba(255,255,255,0.12)'; for (let y = 256; y < 512; y += 16) g.fillRect(1024, y, 512, 3); }
    yield;
    // granite (cso-06): speckled black, grey and cream
    { g.fillStyle = '#4a4744'; g.fillRect(1536, 256, 512, 256);
      const C = ['#1c1b1a', '#2c2a28', '#8a8580', '#c8c0b4', '#e6ddd0', '#6a625a'];
      for (let i = 0; i < 18000; i++) { if (i === 6000 || i === 12000) yield; g.fillStyle = C[(R() * C.length) | 0]; const s = 1 + R() * R() * 5; g.fillRect(1536 + R() * 512, 256 + R() * 256, s, s * (0.5 + R())); } }
    yield;
    // whiteboard: a systems-engineering sketch
    g.fillStyle = '#fbfbfa'; g.fillRect(0, 512, 512, 256); g.strokeStyle = '#2a4aa8'; g.lineWidth = 3;
    for (const [x, y, s] of [[40, 560, 'Requirements'], [200, 560, 'Design'], [340, 560, 'Verify']]) { g.strokeRect(x, y, 120, 46); txt(s, x + 60, y + 23, 18, '#2a4aa8', 'center', 600, '"Marker Felt", "Comic Sans MS", cursive'); }
    g.beginPath(); g.moveTo(160, 583); g.lineTo(200, 583); g.moveTo(320, 583); g.lineTo(340, 583); g.stroke();
    g.strokeStyle = '#b8322a'; g.beginPath(); g.moveTo(60, 700); for (let x = 60; x < 460; x += 10) g.lineTo(x, 700 - Math.sqrt(x - 60) * 4); g.stroke();
    txt('MSE capstone  ·  week 9', 260, 735, 20, '#1f1f22', 'center', 400, '"Marker Felt", "Comic Sans MS", cursive');
    // EXIT and the room plate
    g.fillStyle = '#f4f4f2'; g.fillRect(512, 512, 256, 128); txt('EXIT', 640, 578, 70, '#d0202a');
    g.fillStyle = '#2b2d30'; g.fillRect(512, 640, 256, 128); txt('WANG 2500.7', 640, 682, 30, '#ffffff'); txt('SPATIAL COMPUTING HUB', 640, 728, 18, '#d8d8d8', 'center', 400);
    // huddle TV: a webinar slide
    g.fillStyle = '#0c1a33'; g.fillRect(768, 512, 512, 256); g.fillStyle = '#cfb991'; g.fillRect(768, 512, 512, 10);
    txt('Online MSECE', 1024, 576, 40, '#ffffff'); txt('Info session  ·  Thursday 12:00 ET', 1024, 630, 24, '#cfd6e6', 'center', 400);
    g.fillStyle = '#e0682a'; g.fillRect(940, 676, 168, 40); txt('JOIN', 1024, 697, 22, '#ffffff');
    yield;
    // pegboard tool wall (cso-07)
    { g.fillStyle = '#d6cdb8'; g.fillRect(1280, 512, 512, 256); g.fillStyle = 'rgba(80,70,50,0.45)';
      for (let y = 522; y < 768; y += 12) for (let x = 1290; x < 1792; x += 12) g.fillRect(x, y, 2.5, 2.5);
      const C = ['#e0682a', '#1c1c1c', '#c8282a', '#3060b0', '#8a8e92', '#f2c230'];
      for (let i = 0; i < 26; i++) { const x = 1300 + R() * 470, y = 530 + R() * 200; g.fillStyle = C[(R() * C.length) | 0]; if (R() < 0.5) { g.fillRect(x, y, 6, 34 + R() * 20); g.fillRect(x - 6, y, 18, 8); } else { g.beginPath(); g.arc(x, y + 14, 10 + R() * 8, 0, Math.PI * 2); g.fill(); } } }
    yield;
    // ProEd direction sign
    g.fillStyle = '#1e2844'; g.fillRect(1792, 512, 256, 256); txt('PURDUE', 1920, 560, 26, '#cfb991'); txt('ENGINEERING', 1920, 596, 22, '#ffffff');
    txt('Professional', 1920, 640, 22, '#ffffff', 'center', 400); txt('Education', 1920, 670, 22, '#ffffff', 'center', 400); txt('2nd floor  ↑', 1920, 724, 22, '#cfb991', 'center', 600);
    // lobby art: a collage of Purdue engineering photos (blocks of colour with captions)
    { const C = ['#5a6e86', '#b89a62', '#3e5a3a', '#8a4a3a', '#6a7a8a', '#c8b48a'];
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const x = 8 + c * 126, y = 776 + r * 124; g.fillStyle = C[(r * 4 + c) % 6]; g.fillRect(x, y, 118, 116);
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 10 + R() * 40, y + 20 + R() * 30, 30 + R() * 40, 20 + R() * 40); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y + 96, 118, 20); } }
    yield;
    // code screen, lab monitor, drawer front
    g.fillStyle = '#1b1e24'; g.fillRect(512, 768, 256, 128);
    for (let k = 0; k < 9; k++) { g.fillStyle = ['#7ab8d8', '#cfb991', '#9ccc6c', '#d8d8d8'][k % 4]; g.fillRect(522 + (k % 3) * 12, 778 + k * 12, 60 + R() * 120, 6); }
    g.fillStyle = '#10151a'; g.fillRect(512, 896, 256, 128); g.strokeStyle = '#3ad08a'; g.lineWidth = 3; g.beginPath();
    for (let x = 0; x <= 256; x += 4) { const y = 960 + Math.sin(x / 14) * 30 * Math.exp(-x / 200); x ? g.lineTo(512 + x, y) : g.moveTo(512, y); } g.stroke();
    { g.fillStyle = '#1a1b1d'; g.fillRect(768, 768, 256, 256); for (let k = 0; k < 6; k++) { g.fillStyle = '#26282b'; g.fillRect(776, 776 + k * 41, 240, 36); g.fillStyle = '#9aa0a6'; g.fillRect(856, 790 + k * 41, 80, 6); } }
    yield;
    // restroom pictograms (men, women) on dark plates
    { g.fillStyle = '#2b2d30'; g.fillRect(1024, 768, 256, 128); g.fillStyle = '#ffffff';
      for (const [x, skirt] of [[1088, false], [1216, true]]) {
        g.beginPath(); g.arc(x, 792, 10, 0, Math.PI * 2); g.fill();
        if (skirt) { g.beginPath(); g.moveTo(x - 9, 806); g.lineTo(x + 9, 806); g.lineTo(x + 20, 852); g.lineTo(x - 20, 852); g.closePath(); g.fill(); g.fillRect(x - 9, 852, 6, 28); g.fillRect(x + 3, 852, 6, 28); }
        else { g.fillRect(x - 13, 806, 26, 44); g.fillRect(x - 12, 850, 10, 30); g.fillRect(x + 2, 850, 10, 30); }
        g.fillRect(x - 21, 808, 6, 34); g.fillRect(x + 15, 808, 6, 34);
      } }
    // room plates (number, name) and the stair plate
    for (const [x, y, n, s] of [[1280, 768, '2501', 'CONFERENCE'], [1280, 832, '2503', 'CONFERENCE'], [1536, 768, '2599', 'MULTI-FUNCTION ROOM A'], [1536, 832, 'STAIR', '']]) {
      g.fillStyle = '#2b2d30'; g.fillRect(x, y, 256, 64); g.fillStyle = '#cfb991'; g.fillRect(x, y, 256, 3);
      if (s) { txt(n, x + 128, y + 22, 24, '#ffffff'); txt(s, x + 128, y + 47, s.length > 12 ? 13 : 15, '#d8d8d8', 'center', 400); } else txt(n, x + 128, y + 34, 30, '#ffffff');
    }
    yield;
    // the tenant's name on its frosted glazing (dark letters on frost)
    g.fillStyle = '#e2e8ea'; g.fillRect(1024, 896, 512, 128);
    txt('PURDUE FEDERAL', 1280, 942, 44, '#3a3e44'); txt('CREDIT UNION', 1280, 990, 26, '#5a5e64', 'center', 500);
    // second-floor wayfinding by the lifts
    g.fillStyle = '#1e2844'; g.fillRect(1792, 768, 256, 256); txt('PURDUE ENGINEERING', 1920, 806, 18, '#cfb991');
    [['Professional Education', '2599  →'], ['Spatial Computing Hub', '2500.7  ←'], ['Conference', '2501  2503  ←'], ['Stair  ·  Exit', '→']].forEach(([a, b], k) => {
      txt(a, 1808, 852 + k * 42, 15, '#ffffff', 'left', 500); txt(b, 2032, 870 + k * 42, 14, '#cfb991', 'right', 600);
      g.fillStyle = 'rgba(207,185,145,0.35)'; g.fillRect(1808, 884 + k * 42, 224, 1);
    });
  }
}
const TEXW = [porcTex, carpTex, ceilTex];
const TEXC = new Map(), tx = (f) => { if (!TEXC.has(f)) TEXC.set(f, f()); return TEXC.get(f); };
let signW = null; // the atlas being painted in warm slices: { t, it }
// the atlas is laid out in 2048 x 1024 px (S, uvs are fractions) but painted at half scale into 1024 x 512 (perf #88, V-INT-023)
const SIGN_SC = 0.5, SIGN_W = 2048 * SIGN_SC, SIGN_H = 1024 * SIGN_SC;
const signPaintScaled = (g) => { g.scale(SIGN_SC, SIGN_SC); return signPaint(g); };
/** the whole atlas (finishes one that warm has started) */
function signTex() {
  if (signW) { const { t, it } = signW; signW = null; while (!it.next().done); return t; }
  return canvasTex(SIGN_W, SIGN_H, (g) => { const it = signPaintScaled(g); while (!it.next().done); }, { repeat: false });
}
/** one warm slice of the atlas: the canvas first, then one region a call (a no-op once done) */
const signStep = () => {
  if (TEXC.has(signTex)) return;
  if (!signW) { let g = null; const t = canvasTex(SIGN_W, SIGN_H, (c) => { g = c; }, { repeat: false }); signW = { t, it: signPaintScaled(g) }; return; }
  if (signW.it.next().done) { TEXC.set(signTex, signW.t); signW = null; }
};
const SIGN_STEPS = 16; // > the yields in signPaint + 2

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
  return [[CW0, TF], [CW0, RT], [KS0, RT], [KS0, KT1], [LB0, KT1], [LB0, RT0], [RS0, RT0], [RS0, RT1], [LB0, RT1], [LB0, NT1], [LB1, NT1],
    [LB1, CT0], [HB1, CT0], [HB1, HT0], [VS1, HT0], [VS1, TG], [DL1, TG], [DL1, TF]];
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
    anchor: D.toW(190.5, 318), radius: 120, show: 40,
    entrances: [[...D.toW(DC, 305.6), 1.6]],
    // canvases one per slice, then the materials, while approaching; the build in ~6 ms slices, once (re-entry: same promise)
    warm: [...TEXW.map((f) => () => tx(f)), ...Array.from({ length: SIGN_STEPS }, () => signStep), () => { warmM ??= materials(); }],
    build: () => (building ??= (async () => {
      const M = warmM ?? materials(); warmM = null; dayM = M.day;
      import('../../env/sky.js').then((m) => { todOf = m.currentTod; }, () => {});
      const mk = (name) => createInterior({ ...o, name, meshOnly: true, materials: M });
      const Ks = { lob: mk('wang_lobby_interior'), st: mk('wang_core_interior'), su: mk('wang_suite_interior') };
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
  /** box spanning d0..d1 off an axis plane at c (axis 'x': u = z; axis 'z': u = x) */
  const ab = (axis, c, d0, d1, u0, u1, y0, y1, k, col) => {
    const a = c + Math.min(d0, d1), b = c + Math.max(d0, d1);
    if (axis === 'x') fx(a, y0, u0, b, y1, u1, k, col); else fx(u0, y0, a, u1, y1, b, k, col);
  };
  const P3 = (axis, c, u, y) => (axis === 'x' ? [c, y, u] : [u, y, c]);
  /** closed door on a wall face (plane c, face normal n): an oak (or coloured) leaf in an aluminium frame, a lever */
  const door = (axis, c, u0, u1, y, n, h = 2.3, col = c3(0xe8c8a0), k = 'oak') => {
    Q(k, axis, c + n * 0.02, u0, u1, y, y + h, n, col);
    ab(axis, c, 0, n * 0.05, u0 - 0.06, u0, y, y + h + 0.06, 'vcS', ALU); ab(axis, c, 0, n * 0.05, u1, u1 + 0.06, y, y + h + 0.06, 'vcS', ALU);
    ab(axis, c, 0, n * 0.05, u0, u1, y + h, y + h + 0.06, 'vcS', ALU);
    beam('vcS', P3(axis, c + n * 0.07, u1 - 0.12, y + 1.0), P3(axis, c + n * 0.07, u1 - 0.3, y + 1.0), 0.025, STEEL);
  };
  /** frosted (opaque) glazing over a wall face: a frost panel with slim aluminium mullions, head and sill */
  const frost = (axis, c, u0, u1, y0, y1, n, step = 1.2) => {
    Q('vc', axis, c + n * 0.01, u0, u1, y0, y1, n, FROST);
    const m = Math.max(1, Math.round((u1 - u0) / step));
    for (let k = 0; k <= m; k++) { const u = u0 + ((u1 - u0) * k) / m; ab(axis, c, 0, n * 0.05, u - 0.03, u + 0.03, y0, y1, 'vcS', ALU); }
    ab(axis, c, 0, n * 0.05, u0, u1, y0 - 0.04, y0, 'vcS', ALU); ab(axis, c, 0, n * 0.05, u0, u1, y1, y1 + 0.04, 'vcS', ALU);
  };
  /** a glass door leaf swung open against a jamb: along the axis-normal direction from c0 to c1, at u (aluminium stiles) */
  const leaf = (axis, u, c0, c1, y, sg) => {
    const a = Math.min(c0, c1), b = Math.max(c0, c1), at = (p, q, y0, y1) => ab(axis === 'x' ? 'z' : 'x', u, -0.03, 0.03, p, q, y0, y1, 'vcS', ALU);
    at(a, b, y, y + 0.12); at(a, b, DH - 0.1, DH - 0.02); at(a, a + 0.08, y, DH - 0.02); at(b - 0.08, b, y, DH - 0.02);
    Q('glass', axis === 'x' ? 'z' : 'x', u, a + 0.08, b - 0.08, y + 0.12, DH - 0.1, sg);
    const s = u + sg * 0.07; beam('vcS', axis === 'x' ? [b - 0.15, y + 0.8, s] : [s, y + 0.8, b - 0.15], axis === 'x' ? [b - 0.15, y + 1.7, s] : [s, y + 1.7, b - 0.15], 0.03, STEEL);
    if (axis === 'x') hit(a, u - 0.05, b, u + 0.05, y, DH); else hit(u - 0.05, a, u + 0.05, b, y, DH);
  };
  /** the two lift doors on the passage's west face (s PS1, facing -s) at floor y, with the call button between */
  const lifts = (y) => {
    for (const zc of LIFT) {
      fx(PS1 - 0.06, y, zc - 0.65, PS1, y + 2.5, zc + 0.65, 'vcS', c3(0xa8acb0)); fx(PS1 - 0.07, y, zc - 0.55, PS1 - 0.06, y + 2.32, zc + 0.55, 'vcS', STEEL);
      fx(PS1 - 0.075, y, zc - 0.005, PS1 - 0.07, y + 2.32, zc + 0.005, 'vcS', DST);
    }
    fx(PS1 - 0.04, y + 1.1, (LIFT[0] + LIFT[1]) / 2 - 0.08, PS1, y + 1.3, (LIFT[0] + LIFT[1]) / 2 + 0.08, 'vcS', STEEL);
  };

  // ======================================================================================================================
  // GROUND FLOOR (plan-based: FMS floor 1): the west vestibule behind the open bay-2 door, the front zone behind bay 1, the
  // through-lobby, the passage between the stair and the lifts, the north hall to the parking-lot vestibules, the restroom stub
  // ======================================================================================================================
  K = Ks.lob;
  cells(LB0, LB1, VT, CT0, -0.5, LCE); // first: interior-perf's default inside pose is the first box's centre
  cells(FZ0, VS1, TG, VT, -0.5, SB, 2);
  cells(DL0, DL1, TF, TG, -0.5, DH, 2);
  cells(CO1, PS1, CT0, CT1, -0.5, LCE, 2);
  cells(LB0, LB1, CT1, NT1, -0.5, LCE);
  cells(RS0, LB0, RT0, RT1, -0.5, 3.0, 2);
  // floors: light porcelain; the vestibule's dark walk-off floor, the reveal floor of the door lane, mats at the north doors
  Q('porc', 'y', E, LB0, LB1, VT, CT0, 1, PORC); Q('porc', 'y', E, FZ0, VS0, TG, VT, 1, PORC);
  Q('vc', 'y', E, VS0, VS1, TG, VT, 1, c3(0x34363a)); Q('porc', 'y', 0.04, DL0, DL1, TF, TG, 1, c3(0xa9a7a2));
  Q('porc', 'y', E, CO1, PS1, CT0, CT1, 1, PORC); Q('porc', 'y', E, LB0, LB1, CT1, NT1, 1, PORC); Q('porc', 'y', E, RS0, LB0, RT0, RT1, 1, PORC);
  for (const [a, b] of NDOOR) Q('vc', 'y', E + 0.004, a, b, NT1 - 1.8, NT1 - 0.02, 1, DST);
  hit(LB0, VT, LB1, CT0, -0.5, E, fl); hit(FZ0, TG, VS1, VT, -0.5, E, fl); hit(DL0, TF, DL1, TG, -0.5, 0.035, fl);
  hit(CO1, CT0, PS1, CT1, -0.5, E, fl); hit(LB0, CT1, LB1, NT1, -0.5, E, fl); hit(RS0, RT0, LB0, RT1, -0.5, E, fl);
  // the keyhole's other parts: solid below the second floor where floor 1 is not ours, the slabs over the walkable parts
  hit(CW0, TF, DL0, TG, -0.5, LCE); hit(DL0, TF, DL1, TG, DH, LCE); // the recess outside the storefront, over the door lane
  hit(CW0, TG, FZ0, VT, -0.5, LCE); hit(CW0, VT, LB0, RT, -0.5, LCE); // east of the front zone and the lobby (1H02 commons)
  hit(KS0, RT, LB0, KT1, -0.5, F2); // under the lounge (the commons, the restrooms)
  hit(LB1, VT, VS1, HT0, -0.5, F2); hit(LB1, HT0, HB1, CT0, -0.5, F2); // the tenant (Purdue Federal) under 2503 and the hub
  hit(CW0, TF, VS1, CT0, LCE, F2, fl); hit(CO1, CT0, PS1, CT1, LCE, F2, fl); hit(LB0, CT1, LB1, C2T1, LCE, F2, fl); // slabs
  hit(LB0, C2T1, LB1, NT1, LCE, CE + 0.6); hit(RS0, RT0, LB0, RT1, 3.0, CE + 0.6); // over the north hall's back half, the stub
  // ceilings: tile with downlights; the white soffit over the vestibule and the front zone, its fascia
  Q('ceil', 'y', LCE, LB0, LB1, VT, CT0, -1); Q('ceil', 'y', LCE, CO1, PS1, CT0, CT1, -1); Q('ceil', 'y', LCE, LB0, LB1, CT1, NT1, -1);
  Q('white', 'y', SB, FZ0, VS1, TG, VT, -1); Q('white', 'z', VT, FZ0, LB1, SB, LCE, 1);
  Q('white', 'y', 3.0, RS0, LB0, RT0, RT1, -1); Q('white', 'x', LB0, RT0, RT1, 3.0, LCE, 1);
  for (let x = 186.1; x < LB1 - 0.5; x += 2.4) for (const z of [311.4, 314.0, 316.6, 318.4, 327.6, 330.2, 332.8, 335.2]) dl(x, z, LCE - 0.004, 0.1);
  for (const x of [188.75, 192.95, 196.0]) dl(x, 308.1, SB - 0.004, 0.09);
  dl(190.85, 321.0, LCE - 0.004); dl(190.85, 324.4, LCE - 0.004); dl(182.0, 328.2, 2.996); dl(180.0, 328.2, 2.996);
  yield;
  // the storefront from inside (wang.js veils its dark glass in bays 1-2 and the bay-2 door while this shows): pier backs,
  // glass, mullions, the bay-2 door with both glass leaves swung in against the jambs
  for (const [p0, p1] of [PIERS[1], PIERS[2]]) Q('vc', 'z', TG + 0.004, p0, p1, E, SB, 1, CREAM);
  for (const [x0, x1, dr] of [[PIERS[1][1], PIERS[2][0], false], [PIERS[2][1], PIERS[3][0], true]]) {
    const m = Math.max(2, Math.round((x1 - x0) / 1.7));
    if (dr) { Q('glass', 'z', TG + 0.01, x0, DL0, 0, SB, 1); Q('glass', 'z', TG + 0.01, DL1, x1, 0, SB, 1); Q('glass', 'z', TG + 0.01, DL0, DL1, DH + 0.1, SB, 1); }
    else Q('glass', 'z', TG + 0.01, x0, x1, 0, SB, 1);
    for (let k = 0; k <= m; k++) { const x = x0 + ((x1 - x0) * k) / m; if (dr && x > DL0 - 0.06 && x < DL1 + 0.06) continue; fx(x - 0.045, E, TG, x + 0.045, SB, TG + 0.08, 'vcS', ALU); }
    fx(x0, DH, TG, x1, DH + 0.1, TG + 0.08, 'vcS', ALU); fx(x0, E, TG, x1, E + 0.1, TG + 0.08, 'vcS', ALU);
  }
  for (const x of [DL0, DL1]) fx(x - 0.05, E, TG, x + 0.05, DH, TG + 0.1, 'vcS', ALU);
  leaf('z', DL0 + 0.06, TG + 0.06, TG + 1.0, E, 1); leaf('z', DL1 - 0.06, TG + 0.06, TG + 1.0, E, -1);
  // the vestibule: inner glass wall (its door pair swung into the lobby), the glass partition to the front zone, the west wall
  Q('glass', 'z', VT, VS0, DL0, E, SB, 1); Q('glass', 'z', VT, DL1, LB1, E, SB, 1); Q('glass', 'z', VT, DL0, DL1, DH + 0.1, SB, 1);
  Q('white', 'z', VT, LB1, VS1, E, SB, -1);
  for (const x of [VS0 + 0.04, 192.25, DL0, DL1, LB1]) fx(x - 0.04, E, VT - 0.04, x + 0.04, SB, VT + 0.04, 'vcS', ALU);
  for (const y of [E, DH]) fx(VS0, y, VT - 0.04, LB1, y + 0.1, VT + 0.04, 'vcS', ALU);
  leaf('z', DL0 + 0.06, VT + 0.06, VT + 1.0, E, 1); leaf('z', DL1 - 0.06, VT + 0.06, VT + 1.0, E, -1);
  hit(VS0, VT - 0.05, DL0, VT + 0.05, 0, LCE); hit(DL1, VT - 0.05, VS1, VT + 0.05, 0, LCE); hit(DL0, VT - 0.05, DL1, VT + 0.05, DH, LCE);
  Q('glass', 'x', VS0, TG, VT, E, SB, 1);
  for (const z of [TG + 0.04, (TG + VT) / 2, VT - 0.04]) fx(VS0 - 0.04, E, z - 0.04, VS0 + 0.04, SB, z + 0.04, 'vcS', ALU);
  for (const y of [E, DH]) fx(VS0 - 0.04, y, TG, VS0 + 0.04, y + 0.1, VT, 'vcS', ALU);
  hit(VS0 - 0.05, TG, VS0 + 0.05, VT, 0, LCE);
  Q('white', 'x', VS1, TG, VT, E, SB, -1); base('x', VS1, TG, VT, E, -1);
  // the front zone: its east wall with the art collage, the lobby's return wall, a bench under the bay-1 glass
  Q('white', 'x', FZ0, TG, VT, E, SB, 1); base('x', FZ0, TG, VT, E, 1);
  Q('vc', 'x', FZ0 + 0.01, TG + 0.25, VT - 0.25, E + 0.7, 3.3, 1, BEIGE); SG('x', FZ0 + 0.02, TG + 0.4, VT - 0.4, 1.4, 2.5, 1, S.art);
  Q('white', 'z', VT, LB0, FZ0, E, LCE, 1); base('z', VT, LB0, FZ0, E, 1);
  fx(187.6, E + 0.42, TG + 0.5, 189.9, E + 0.47, TG + 1.0, 'oak'); for (const x of [187.8, 189.7]) fx(x - 0.04, E, TG + 0.55, x + 0.04, E + 0.42, TG + 0.95, 'vcS', DST);
  hit(187.6, TG + 0.5, 189.9, TG + 1.0, 0, E + 0.47);
  yield;
  // lobby walls: the commons (1H02) side with frosted glazing and a door, the Purdue Federal side, the core with the lettering
  Q('white', 'x', LB0, VT, CT0, E, LCE, 1); base('x', LB0, VT, CT0, E, 1);
  frost('x', LB0, 311.0, 314.1, E + 0.1, 2.7, 1); door('x', LB0, 314.4, 315.6, E, 1);
  Q('white', 'x', LB1, VT, CT0, E, LCE, -1); base('x', LB1, VT, CT0, E, -1);
  frost('x', LB1, 310.3, 314.2, E + 0.1, 2.7, -1); frost('x', LB1, 315.8, 318.8, E + 0.1, 2.7, -1); door('x', LB1, 314.4, 315.6, E, -1);
  SG('x', LB1 - 0.03, 310.9, 313.6, 1.65, 2.32, -1, S.pf);
  Q('white', 'z', CT0, LB0, CO1, E, LCE, -1); base('z', CT0, LB0, CO1, E, -1);
  SG('z', CT0 - 0.012, LB0 + 0.2, CO1 - 0.2, 2.85, 3.5, -1, S.name);
  fx(192.9, 1.35, CT0 - 0.06, 194.5, 2.17, CT0, 'vc', BLK); SG('z', CT0 - 0.062, 192.95, 194.45, 1.39, 2.13, -1, S.dir);
  fx(194.9, 1.35, CT0 - 0.06, 196.5, 2.17, CT0, 'vc', BLK); SG('z', CT0 - 0.062, 194.95, 196.45, 1.39, 2.13, -1, S.tv);
  SG('x', CO1 + 0.012, CT0 + 0.3, CT0 + 1.5, 1.4, 2.6, 1, S.up);
  lifts(E);
  // lounge chairs round a low table by the commons glass, a bench by the Purdue Federal door, plants
  for (const [x, z, ry] of [[185.9, 312.0, face(1, 0.3)], [185.9, 313.8, face(1, -0.3)], [187.6, 311.1, face(-0.2, 1)]]) arm(x, z, ry, E, CUSH);
  fx(186.8, E, 312.4, 187.6, E + 0.42, 313.4, 'vc', W1); hit(186.8, 312.4, 187.6, 313.4, 0, E + 0.42);
  fx(196.0, E + 0.42, 316.0, 196.6, E + 0.47, 318.4, 'oak'); for (const z of [316.2, 318.2]) fx(196.1, E, z - 0.04, 196.5, E + 0.42, z + 0.04, 'vcS', DST); hit(196.0, 316.0, 196.6, 318.4, 0, E + 0.47);
  plant(185.5, 318.5, E); plant(196.2, 310.2, E); plant(188.6, 318.5, E, 1.1);
  K.light(190.8, 3.6, 314.2, { intensity: 22, distance: 11, color: 0xffe8cc, decay: 1.6 });
  for (const [x, z, r] of [[187.0, 312.6, 3.0], [192.5, 313.0, 3.0], [190.8, 317.4, 2.6], [194.4, 308.1, 2.0]]) K.lightPool(x, z, r, { y: E + 0.012, intensity: 0.1 });
  yield;
  // the north hall (1H01): commons glazing and the restroom stub on the east, the tenant's door on the west, the two
  // parking-lot vestibules (closed glass door pairs, daylight beyond) on the north
  WR('white', 'x', LB0, CT1, NT1, E, LCE, [[RT0, E, RT1, 3.0]], 1); base('x', LB0, CT1, RT0, E, 1); base('x', LB0, RT1, NT1, E, 1);
  frost('x', LB0, 330.4, 335.6, E + 0.1, 2.7, 1);
  Q('white', 'x', LB1, CT1, NT1, E, LCE, -1); base('x', LB1, CT1, NT1, E, -1);
  door('x', LB1, 331.3, 332.5, E, -1); frost('x', LB1, 332.9, 335.8, E + 0.1, 2.7, -1);
  WR('white', 'z', NT1, LB0, LB1, E, LCE, NDOOR.map(([a, b]) => [a, E, b, 3.0]), -1);
  for (const [a, b] of NDOOR) {
    const c = (a + b) / 2;
    Q('glass', 'z', NT1, a, b, E, 3.0, -1);
    for (const x of [a + 0.04, a + 0.5, c, b - 0.5, b - 0.04]) fx(x - 0.04, E, NT1 - 0.04, x + 0.04, 3.0, NT1 + 0.04, 'vcS', ALU);
    for (const y of [E, 2.3, 2.94]) fx(a, y, NT1 - 0.04, b, y + 0.06, NT1 + 0.04, 'vcS', ALU);
    for (const [p, q] of [[a + 0.65, c - 0.12], [c + 0.12, b - 0.65]]) fx(p, E + 0.95, NT1 - 0.09, q, E + 1.0, NT1 - 0.05, 'vcS', STEEL);
    // the vestibule beyond (not walkable): walk-off floor, white walls and ceiling, the outer doors against daylight
    Q('vc', 'y', E, a, b, NT1, NV1, 1, DST); Q('white', 'x', a, NT1, NV1, E, 3.0, 1); Q('white', 'x', b, NT1, NV1, E, 3.0, -1); Q('white', 'y', 3.0, a, b, NT1, NV1, -1);
    Q('day', 'z', NV1, a, b, E, 3.0, -1);
    for (const x of [a + 0.5, c, b - 0.5]) fx(x - 0.04, E, NV1 - 0.08, x + 0.04, 3.0, NV1, 'vcS', ALU);
    fx(a, 2.3, NV1 - 0.08, b, 2.36, NV1, 'vcS', ALU);
  }
  // the restroom stub: two restroom doors with pictograms, a closed door at its end
  Q('white', 'z', RT0, RS0, LB0, E, 3.0, 1); base('z', RT0, RS0, LB0, E, 1);
  Q('white', 'z', RT1, RS0, LB0, E, 3.0, -1); base('z', RT1, RS0, LB0, E, -1);
  Q('white', 'x', RS0, RT0, RT1, E, 3.0, 1); door('x', RS0, 327.6, 328.8, E, 1);
  door('z', RT0, 182.9, 183.8, E, 1); SG('z', RT0 + 0.012, 184.05, 184.45, 1.45, 1.85, 1, S.men);
  door('z', RT0, 179.5, 180.4, E, 1); SG('z', RT0 + 0.012, 180.65, 181.05, 1.45, 1.85, 1, S.wom);
  // benches, a plant and a bin in the hall; the stair sign by its door
  fx(196.0, E + 0.42, 327.4, 196.6, E + 0.47, 330.4, 'oak'); for (const z of [327.6, 330.2]) fx(196.1, E, z - 0.04, 196.5, E + 0.42, z + 0.04, 'vcS', DST); hit(196.0, 327.4, 196.6, 330.4, 0, E + 0.47);
  plant(185.6, 335.6, E, 1.6); plant(196.1, 335.6, E, 1.2);
  CY('vcS', 191.0, 335.9, 0.22, 0.22, E, E + 0.8, 10, c3(0x6a6e72)); hitP(ring(191.0, 335.9, 0.24, 0.24, 8), 0, E + 0.8);
  SG('z', CT1 + 0.012, SD1 + 0.15, SD1 + 0.95, E + 1.45, E + 1.65, 1, S.stair);
  K.light(190.8, 3.6, 331.4, { intensity: 18, distance: 10, color: 0xfff0dc, decay: 1.6 });
  for (const [x, z, r] of [[190.8, 331.0, 3.4], [190.85, 322.8, 1.6], [182.0, 328.2, 1.4]]) K.lightPool(x, z, r, { y: E + 0.012, intensity: 0.1 });

  yield;
  // ======================================================================================================================
  // CORE (always shown; plan-based: stair 1S01/2S02 east of the passage, lifts west of it): two flights of 13 risers in the
  // stair core (flight A rises toward -t from the foot landing, the mid landing at the south end, flight B back to the top
  // landing over the foot landing), doors onto the north hall and corridor 2H03; the core and lift-block shells
  // ======================================================================================================================
  K = Ks.st;
  cells(SS0, SS1, SZ0, SZ1, -0.5, CE, 3);
  // foot landing (and its door threshold), flight A, the mid landing, flight B, the top landing (a slab over the foot landing)
  Q('porc', 'y', E, SS0, SS1, SL, SZ1, 1, GTER); Q('porc', 'y', E, SD0, SD1, SZ1, CT1, 1, GTER);
  hit(SS0, SL, SS1, SZ1, -0.5, E, fl); hit(SD0, SZ1, SD1, CT1, -0.5, E, fl);
  /** riser at t = tr facing n (+1: the tread is tr - TR .. tr; -1: tr .. tr + TR) over s0..s1, tread at `top` */
  const step = (s0, s1, tr, n, top) => {
    const z0 = n > 0 ? tr - TR : tr, z1 = n > 0 ? tr : tr + TR;
    Q('porc', 'y', top, s0, s1, z0, z1, 1, GTER); Q('porc', 'z', tr, s0, s1, top - RH, top, n, DTER);
    fx(s0, top - 0.012, n > 0 ? tr - 0.05 : tr - 0.006, s1, top + 0.004, n > 0 ? tr + 0.006 : tr + 0.05, 'vcS', STEEL);
    hit(s0, z0, s1, z1, -0.5, top, fl);
  };
  for (let k = 1; k <= 12; k++) step(SA0, SS1, SL - (k - 1) * TR, 1, E + k * RH);
  { const y = E + 13 * RH; Q('porc', 'y', y, SS0, SS1, SZ0, SM, 1, GTER); Q('porc', 'z', SM, SA0, SS1, y - RH, y, 1, DTER);
    fx(SA0, y - 0.012, SM - 0.05, SS1, y + 0.004, SM + 0.006, 'vcS', STEEL); hit(SS0, SZ0, SS1, SM, -0.5, y, fl); }
  for (let k = 14; k <= 25; k++) step(SS0, SB1, SM + (k - 14) * TR, -1, E + k * RH);
  Q('porc', 'y', F2, SS0, SS1, SL, SZ1, 1, GTER); Q('porc', 'z', SL, SS0, SB1, F2 - RH, F2, -1, DTER);
  fx(SS0, F2 - 0.012, SL - 0.006, SB1, F2 + 0.004, SL + 0.05, 'vcS', STEEL);
  Q('white', 'y', F2 - 0.25, SS0, SS1, SL, SZ1, -1); Q('white', 'z', SL, SB1, SS1, F2 - 0.25, F2 - RH, 1);
  Q('porc', 'y', F2, SD0, SD1, SZ1, CT1, 1, GTER);
  hit(SS0, SL, SS1, SZ1, F2 - 0.25, F2, fl); hit(SD0, SZ1, SD1, CT1, F2 - 0.25, F2, fl);
  // flight B's mass seen from the foot landing; the divider wall between the flights; the guard over flight A at the top
  Q('white', 'z', SL, SS0, SB1, E, F2 - RH, 1);
  fx(SB1, E, SM, SA0, F2 + 1.0, SL, 'white'); hit(SB1, SM, SA0, SL, -0.5, F2 + 1.0);
  fx(SA0, F2 + 0.96, SL - 0.03, SS1, F2 + 1.0, SL + 0.03, 'vcS', STEEL); for (const x of [SA0 + 0.05, (SA0 + SS1) / 2, SS1 - 0.05]) fx(x - 0.02, F2, SL - 0.02, x + 0.02, F2 + 0.96, SL + 0.02, 'vcS', STEEL);
  Q('glass', 'z', SL, SA0, SS1, F2 + 0.1, F2 + 0.9, 1); hit(SA0, SL - 0.05, SS1, SL + 0.05, F2, F2 + 1.05);
  // walls (white, painted block), the door reveals, the ceiling with a slot light, the wall rails
  Q('white', 'z', SZ0, SS0, SS1, 0, CE, 1); Q('white', 'x', SS0, SZ0, SZ1, 0, CE, 1); Q('white', 'x', SS1, SZ0, SZ1, 0, CE, -1);
  WR('white', 'z', SZ1, SS0, SS1, 0, CE, [[SD0, E, SD1, E + SDH], [SD0, F2, SD1, F2 + SDH]], -1);
  for (const y of [E, F2]) {
    Q('white', 'x', SD0, SZ1, CT1, y, y + SDH, 1); Q('white', 'x', SD1, SZ1, CT1, y, y + SDH, -1); Q('white', 'y', y + SDH, SD0, SD1, SZ1, CT1, -1);
    // the steel door held open against the core's north face, its frame
    fx(SD0 - 1.42, y, CT1 + 0.02, SD0 - 0.02, y + SDH - 0.02, CT1 + 0.07, 'vcS', c3(0x8a9096)); hit(SD0 - 1.42, CT1, SD0, CT1 + 0.08, y, y + SDH);
    for (const [a, b, y0, y1] of [[SD0 - 0.06, SD0, y, y + SDH + 0.06], [SD1, SD1 + 0.06, y, y + SDH + 0.06], [SD0, SD1, y + SDH, y + SDH + 0.06]]) fx(a, y0, CT1, b, y1, CT1 + 0.04, 'vcS', ALU);
  }
  Q('white', 'y', CE, SS0, SS1, SZ0, SZ1, -1); Q('light', 'y', CE - 0.006, 187.05, 187.15, SZ0 + 0.4, SZ1 - 0.4, -1);
  beam('vcS', [SS1 - 0.07, E + RH + 0.9, SL - TR / 2], [SS1 - 0.07, E + 12 * RH + 0.9, SM + TR / 2], 0.045, STEEL);
  beam('vcS', [SS0 + 0.07, E + 14 * RH + 0.9, SM + TR / 2], [SS0 + 0.07, E + 25 * RH + 0.9, SL - TR / 2], 0.045, STEEL);
  beam('vcS', [SS0 + 0.07, E + 13 * RH + 0.9, SZ0 + 0.07], [SS1 - 0.07, E + 13 * RH + 0.9, SZ0 + 0.07], 0.045, STEEL);
  // the core's walls as colliders (both floors), the lift block (solid on both floors)
  hit(LB0, CT0, CO1, SZ0, 0, CE + 0.6); hit(LB0, SZ0, SS0, SZ1, 0, CE + 0.6); hit(SS1, SZ0, CO1, SZ1, 0, CE + 0.6);
  hit(LB0, SZ1, SD0, CT1, 0, CE + 0.6); hit(SD1, SZ1, CO1, CT1, 0, CE + 0.6);
  hit(SD0, SZ1, SD1, CT1, E + SDH, F2 - 0.25); hit(SD0, SZ1, SD1, CT1, F2 + SDH, CE + 0.6);
  hit(PS1, CT0, LB1, CT1, -0.5, CE + 0.6);
  hitP(wangNotch(), CE + 0.6, 18.3); // the keyhole is cut through the full height: cap it above the second floor's ceiling
  // the core and lift-block shells seen from the passage / lift lobby, the north hall / corridor, the lobby / hub
  Q('white', 'x', CO1, CT0, CT1, 0, CE, 1); Q('white', 'x', PS1, CT0, CT1, 0, CE, -1);
  for (const y of [E, F2]) { base('x', CO1, CT0, CT1, y, 1); base('x', PS1, CT0, CT1, y, -1); base('z', CT1, LB0, SD0 - 1.42, y, 1); base('z', CT1, PS1, LB1, y, 1); }
  WR('white', 'z', CT1, LB0, CO1, 0, CE, [[SD0, E, SD1, E + SDH], [SD0, F2, SD1, F2 + SDH]], 1);
  Q('white', 'z', CT1, PS1, LB1, 0, CE, 1); Q('white', 'z', CT0, PS1, LB1, 0, CE, -1);
  K.light(187.1, 6.9, 322.7, { intensity: 14, distance: 9, color: 0xfff0dc, decay: 1.6 });
  K.lightPool(188.0, 325.2, 1.4, { y: E + 0.012, intensity: 0.1 });

  yield;
  // ======================================================================================================================
  // SECOND FLOOR (plan-based: FMS floor 2): conference 2501 behind the tower's curtain wall, the lift lobby (2H03), lounge
  // 2H02 fitted out as the cafe (cso-06), the Spatial Computing Hub 2500.7 (cso-05 benching, cso-07 maker bench), conference
  // 2503 as the huddle room (cso-03), corridor 2H03 with the navy wall (cso-04)
  // ======================================================================================================================
  K = Ks.su;
  cells(RE0, RW, RCW, RT, F2 - 0.2, CE);
  cells(CO1, RW, RT, CT0, F2 - 0.2, CE, 2); cells(CO1, PS1, CT0, CT1, F2 - 0.2, CE, 2);
  cells(KS0, CO1, RT, KT1, F2 - 0.2, CE);
  cells(RW, HB1, HT0, CT0, F2 - 0.2, CE);
  cells(QS0, QS1, QT0, HT0, F2 - 0.2, CE);
  cells(LB0, LB1, CT1, C2T1, F2 - 0.2, CE);
  // walls and the parts of the keyhole that are not ours on this floor (solid from the floor to above the ceiling)
  hit(RW, TF, VS1, QT0, F2, CE + 0.6); // in front of 2503, over the vestibule
  hit(CW0, TF, RW, RCW, F2, CE + 0.6); hit(CW0, RCW, RE0, RT, F2, CE + 0.6); // the curtain wall, 2501's east wall
  hit(RW, RCW, QS0, HT0, F2, CE + 0.6); hit(QS1, QT0, VS1, HT0, F2, CE + 0.6); // 2501 | 2503, 2503's west wall
  hit(RE0, RT - 0.05, RD0, RT + 0.05, F2, CE + 0.6); hit(RD1, RT - 0.05, RW, RT + 0.05, F2, CE + 0.6); hit(RD0, RT - 0.05, RD1, RT + 0.05, F2 + 2.4, CE + 0.6);
  hit(RW, HT0, RW + 0.1, HD0, F2, CE + 0.6); hit(RW, HD1, RW + 0.1, CT0, F2, CE + 0.6); hit(RW, HD0, RW + 0.1, HD1, F2 + 2.3, CE + 0.6);
  hit(CO1 - 0.1, RT, CO1, KD0, F2, CE + 0.6); hit(CO1 - 0.1, KD1, CO1, GT0, F2, CE + 0.6); hit(CO1 - 0.1, KD0, CO1, KD1, F2 + 2.6, CE + 0.6);
  hit(GS0, GT0, CO1, CT0, F2, CE + 0.6); // storage 2409
  hit(QS0, HT0 - 0.1, QO0, HT0, F2, CE + 0.6); hit(QO1, HT0 - 0.1, QS1, HT0, F2, CE + 0.6); hit(QO0, HT0 - 0.1, QO1, HT0, F2 + 2.4, CE + 0.6);
  // floors: grey-brown carpet tile; the cafe's pale porcelain pad; the maker bench's grey floor
  Q('carp', 'y', F2, RE0, RW, RCW, RT, 1, CARP); Q('carp', 'y', F2, CO1, RW, RT, CT0, 1, CARPD); Q('carp', 'y', F2, CO1, PS1, CT0, CT1, 1, CARPD);
  Q('carp', 'y', F2, LB0, LB1, CT1, C2T1, 1, CARP); Q('porc', 'y', F2, KS0, KP1, RT, KT1, 1, PALE); Q('carp', 'y', F2, KP1, CO1, RT, KT1, 1, CARP);
  Q('carp', 'y', F2, RW, HB1, HT0, 317.6, 1, CARP); Q('porc', 'y', F2, RW, HB1, 317.6, CT0, 1, LABF); Q('carp', 'y', F2, QS0, QS1, QT0, HT0, 1, CARPD);
  // ceilings: tile with troffers; the cafe's red box soffit
  for (const [x0, x1, z0, z1] of [[RE0, RW, RCW, RT], [CO1, RW, RT, CT0], [CO1, PS1, CT0, CT1], [LB0, LB1, CT1, C2T1], [KP1, CO1, RT, KT1], [RW, HB1, HT0, CT0], [QS0, QS1, QT0, HT0]]) Q('ceil', 'y', CE, x0, x1, z0, z1, -1);
  troffers(RE0 + 0.4, RW - 0.4, RCW + 0.8, RT - 0.4, CE, 2.4, 2.4); troffers(CO1, RW, RT, CT0, CE, 2.0, 2.4); troffers(CO1, PS1, CT0, CT1, CE, 3.3, 2.4);
  troffers(LB0, LB1, CT1, C2T1, CE, 2.4, 3.4, 'x'); troffers(RW + 0.4, HB1, HT0, CT0, CE, 2.4, 2.7); troffers(QS0, QS1, QT0, HT0, CE, 3.9, 2.4);
  troffers(KP1, CO1 - 0.6, RT, KT1, CE, 2.4, 2.0);
  yield;
  // 2501: the curtain wall from inside (white spandrel, glass and daylight, the 1.78 m mullion rhythm of wang.js's cw panel),
  // white walls, the double door (both leaves open into the room), the long table and chairs, a display and a whiteboard
  Q('white', 'z', RCW, RE0, RW, F2, 5.0, 1); fx(RE0, 4.96, RCW, RW, 5.02, RCW + 0.12, 'white');
  Q('day', 'z', RCW - 0.02, RE0, RW, 5.0, CE, 1); Q('glass', 'z', RCW, RE0, RW, 5.0, CE, 1);
  for (let k = 0; k <= 6; k++) { const x = CW0 + k * ((CW1 - CW0) / 6); if (x < RE0 || x > RW) continue; const w = k % 2 ? 0.035 : 0.07; fx(x - w, 5.0, RCW - 0.04, x + w, CE, RCW + 0.05, 'vcS', DST); }
  Q('white', 'x', RE0, RCW, RT, F2, CE, 1); base('x', RE0, RCW, RT, F2, 1);
  Q('white', 'x', RW, RCW, HT0, F2, CE, -1); base('x', RW, RCW, RT, F2, -1);
  WR('white', 'z', RT, RE0, RW, F2, CE, [[RD0, F2, RD1, F2 + 2.4]], -1); base('z', RT, RE0, RD0, F2, -1); base('z', RT, RD1, RW, F2, -1);
  Q('white', 'z', RT, KS0, RE0, F2, CE, 1); base('z', RT, KS0, RE0, F2, 1);
  for (const [x, n] of [[RD0, 1], [RD1, -1]]) ab('x', x, 0, n * 0.06, RT - 0.06, RT + 0.06, F2, F2 + 2.46, 'vcS', ALU);
  ab('z', RT, -0.06, 0.06, RD0, RD1, F2 + 2.4, F2 + 2.46, 'vcS', ALU);
  for (const [x, sg] of [[RD0 + 0.06, 1], [RD1 - 0.06, -1]]) { Q('oak', 'x', x, RT - 0.98, RT - 0.04, F2, F2 + 2.36, sg, c3(0xe8c8a0)); hit(x - 0.05, RT - 1.0, x + 0.05, RT, F2, F2 + 2.4); }
  SG('z', RT + 0.012, RD1 + 0.15, RD1 + 0.95, F2 + 1.45, F2 + 1.65, 1, S.r2501);
  { const x0 = 185.6, x1 = 191.4, z0 = 309.6, z1 = 311.0;
    fx(x0, F2 + 0.72, z0, x1, F2 + 0.76, z1, 'oak'); for (const x of [x0 + 0.6, x1 - 0.6]) fx(x - 0.04, F2, z0 + 0.25, x + 0.04, F2 + 0.72, z1 - 0.25, 'vcS', DST);
    hit(x0, z0, x1, z1, F2, F2 + 0.76);
    for (let x = x0 + 0.55; x < x1; x += 0.95) { task(x, z0 - 0.42, face(0, 1), F2, c3(0x2a2c30)); task(x, z1 + 0.42, face(0, -1), F2, c3(0x2a2c30)); }
  }
  fx(RE0, F2 + 1.0, 309.2, RE0 + 0.06, F2 + 2.16, 311.4, 'vc', BLK); SG('x', RE0 + 0.062, 309.25, 311.35, F2 + 1.04, F2 + 2.12, 1, S.htv);
  fx(RE0, F2, 308.9, RE0 + 0.45, F2 + 0.7, 311.7, 'vc', c3(0xd8d4cc)); hit(RE0, 308.9, RE0 + 0.45, 311.7, F2, F2 + 0.7);
  fx(RW - 0.04, F2 + 0.9, 308.6, RW, F2 + 2.3, 311.4, 'vcS', ALU); SG('x', RW - 0.042, 308.64, 311.36, F2 + 0.94, F2 + 2.26, -1, S.wb);
  for (const [a, b] of [[184.0, 186.9], [190.6, 193.0]]) Q('vc', 'z', RCW + 0.03, a, b, 6.4, CE - 0.02, 1, c3(0xc8c6c0)); // shades part down
  plant(184.1, 314.8, F2, 1.5);
  K.light(188.5, 7.1, 310.4, { intensity: 16, distance: 9, color: 0xfff1dc, decay: 1.6 });
  for (const [x, z, r] of [[188.5, 310.3, 3.6], [188.4, 306.6, 2.4]]) K.lightPool(x, z, r, { y: F2 + 0.012, intensity: 0.09 });
  yield;
  // the lift lobby: the lifts, the hub's door (open into the hub), the opening into the lounge, the storage door
  lifts(F2);
  WR('white', 'x', RW, HT0, CT0, F2, CE, [[HD0, F2, HD1, F2 + 2.3]], -1); base('x', RW, RT, HD0, F2, -1); base('x', RW, HD1, CT0, F2, -1);
  for (const [z, n] of [[HD0, 1], [HD1, -1]]) ab('z', z, 0, n * 0.06, RW - 0.06, RW + 0.1, F2, F2 + 2.36, 'vcS', ALU);
  Q('oak', 'z', HD1 - 0.06, RW + 0.1, RW + 1.45, F2, F2 + 2.28, -1, c3(0xe8c8a0)); hit(RW + 0.1, HD1 - 0.11, RW + 1.45, HD1 - 0.01, F2, F2 + 2.3);
  SG('x', RW - 0.012, HD1 + 0.15, HD1 + 0.95, F2 + 1.35, F2 + 1.75, -1, S.room);
  WR('white', 'x', CO1, RT, CT0, F2, CE, [[KD0, F2, KD1, F2 + 2.6]], 1); base('x', CO1, RT, KD0, F2, 1); base('x', CO1, KD1, CT0, F2, 1);
  Q('white', 'z', KD0, CO1 - 0.1, CO1, F2, F2 + 2.6, 1); Q('white', 'z', KD1, CO1 - 0.1, CO1, F2, F2 + 2.6, -1); Q('white', 'y', F2 + 2.6, CO1 - 0.1, CO1, KD0, KD1, -1);
  SG('x', CO1 + 0.012, CT0 + 0.4, CT0 + 1.6, F2 + 1.3, F2 + 2.5, 1, S.dirP);
  plant(CO1 + 0.45, CT1 - 0.6, F2, 1.5);
  // corridor 2H03: the navy wall (acrylic word panels, the circle relief, the ProEd plaque and mission) and the door to 2599 on
  // the north side; closed doors at both ends, an exit sign
  Q('vc', 'z', C2T1, LB0, 195.3, F2, CE, -1, NAVY); base('z', C2T1, LB0, 195.3, F2, -1);
  Q('white', 'z', C2T1, 195.3, LB1, F2, CE, -1); base('z', C2T1, 195.3, LB1, F2, -1);
  [S.w1, S.w2, S.w3, S.w4].forEach((px, i) => { const x0 = 185.3 + i * 1.5; SG('z', C2T1 - 0.03, x0, x0 + 1.3, F2 + 0.95, F2 + 2.25, -1, px); fx(x0, F2 + 0.95, C2T1 - 0.025, x0 + 1.3, F2 + 2.25, C2T1, 'glass'); });
  SG('z', C2T1 - 0.02, 191.45, 192.4, F2 + 0.95, F2 + 1.9, -1, S.circ);
  fx(192.7, F2 + 1.62, C2T1 - 0.04, 195.1, F2 + 2.42, C2T1, 'oak'); SG('z', C2T1 - 0.045, 192.75, 195.05, F2 + 1.66, F2 + 2.38, -1, S.plaq);
  SG('z', C2T1 - 0.012, 192.75, 195.05, F2 + 0.6, F2 + 1.5, -1, S.miss);
  door('z', C2T1, 195.5, 196.1, F2, -1); door('z', C2T1, 196.1, 196.7, F2, -1); SG('z', C2T1 - 0.012, 194.9 - 0.8, 194.9, F2 + 0.3, F2 + 0.5, -1, S.r2599);
  Q('white', 'x', LB0, CT1, C2T1, F2, CE, 1); base('x', LB0, CT1, C2T1, F2, 1); door('x', LB0, 327.2, 328.6, F2, 1);
  fx(LB0, CE - 0.36, 327.3, LB0 + 0.08, CE - 0.06, 328.5, 'vc', W1); SG('x', LB0 + 0.082, 327.35, 328.45, CE - 0.34, CE - 0.08, 1, S.exit);
  Q('white', 'x', LB1, CT1, C2T1, F2, CE, -1); base('x', LB1, CT1, C2T1, F2, -1); door('x', LB1, 327.2, 328.6, F2, -1);
  SG('z', CT1 + 0.012, SD1 + 0.15, SD1 + 0.95, F2 + 1.45, F2 + 1.65, 1, S.stair);
  plant(196.2, CT1 + 0.5, F2, 1.3);
  K.light(190.9, 7.1, 325.0, { intensity: 14, distance: 10, color: 0xfff1dc, decay: 1.6 });
  for (const [x, z, r] of [[190.9, 317.4, 2.2], [190.85, 322.8, 1.6], [187.5, 327.9, 1.7], [192.5, 327.9, 1.7]]) K.lightPool(x, z, r, { y: F2 + 0.012, intensity: 0.1 });
  yield;
  // lounge 2H02 as the cafe (cso-06): red box soffit with linear LEDs and pendants over the pale pad, the orange end wall, the
  // counter run with the glass-tile backsplash and a fridge, the granite waterfall bar with white stools; lime armchairs in
  // the carpeted end by the lift lobby; storage 2409's walls
  { const SBF = 6.9;
    Q('vc', 'y', SBF, KS0, KP1, RT, KT1, -1, RED); Q('vc', 'x', KP1, RT, KT1, SBF, CE, 1, RED);
    for (const z of [316.3, 317.2, 318.1, 318.9]) Q('light', 'y', SBF - 0.005, KS0 + 0.4, KP1 - 0.4, z - 0.04, z + 0.04, -1);
    for (const x of [175.3, 176.5, 177.7]) { CY('vc', x, 317.35, 0.17, 0.17, 5.95, 6.25, 12, c3(0xf2f0ea), { bottom: true }); dl(x, 317.35, 5.945, 0.14); beam('vcS', [x, 6.25, 317.35], [x, SBF, 317.35], 0.012, DST); }
    Q('vc', 'x', KS0, RT, KT1, F2, CE, 1, ORNG);
    Q('white', 'z', KT1, KS0, GS0, F2, CE, -1); base('z', KT1, 180.0, GS0, F2, -1);
    // the counter run on the north wall
    fx(173.0, F2, KT1 - 0.65, 179.0, F2 + 0.86, KT1, 'vc', W1); fx(172.98, F2 + 0.86, KT1 - 0.67, 179.0, F2 + 0.9, KT1, 'vc', GRAN); SG('y', F2 + 0.902, 172.98, 179.0, KT1 - 0.67, KT1, 1, S.gran);
    for (let x = 173.0; x < 178.9; x += 2.0) SG('z', KT1 - 0.01, x, x + 2.0, F2 + 0.9, F2 + 1.45, -1, S.tile);
    fx(173.0, F2 + 1.45, KT1 - 0.35, 179.0, F2 + 2.2, KT1, 'vc', W1);
    for (let x = 173.0; x < 178.9; x += 0.6) fx(x + 0.02, F2 + 0.1, KT1 - 0.655, x + 0.58, F2 + 0.8, KT1 - 0.65, 'vc', c3(0xe6e6e2));
    fx(179.05, F2, KT1 - 0.7, 179.95, F2 + 1.92, KT1, 'vcS', c3(0xb4b8bc)); fx(179.1, F2 + 1.2, KT1 - 0.74, 179.14, F2 + 1.6, KT1 - 0.7, 'vcS', DST);
    hit(172.98, KT1 - 0.7, 179.95, KT1, F2, F2 + 2.2);
    // the granite waterfall bar on the pad, stools on its south side
    fx(174.3, F2 + 1.0, 316.95, 178.3, F2 + 1.05, 317.75, 'vc', GRAN); SG('y', F2 + 1.052, 174.3, 178.3, 316.95, 317.75, 1, S.gran);
    for (const [x, n] of [[174.3, -1], [178.25, 1]]) { fx(x, F2, 316.95, x + 0.05, F2 + 1.0, 317.75, 'vc', GRAN); SG('x', n < 0 ? x - 0.002 : x + 0.052, 316.95, 317.75, F2, F2 + 1.0, n, S.gran); }
    fx(174.4, F2 + 0.05, 317.05, 178.2, F2 + 1.0, 317.7, 'vc', c3(0x3a3a3c));
    hit(174.3, 316.95, 178.3, 317.75, F2, F2 + 1.05);
    for (let x = 174.7; x < 178.1; x += 0.68) bstool(x, 316.38, face(0, 1), F2);
    // lime armchairs by the south wall either side of a low table (the lounge is 3.7 m deep: the lane north of them stays
    // clear to the bar); storage 2409 (its walls and door) by the lift lobby
    for (const x of [182.7, 184.6]) arm(x, 316.0, face(0, 1), F2, LIME);
    CY('vc', 183.65, 316.1, 0.34, 0.34, F2 + 0.38, F2 + 0.42, 18, W1); CY('vcS', 183.65, 316.1, 0.05, 0.05, F2, F2 + 0.38, 8, W1, { top: false }); hitP(ring(183.65, 316.1, 0.34, 0.34, 10), F2, F2 + 0.42);
    plant(181.2, 318.8, F2, 1.6); plant(188.7, 315.95, F2, 1.2);
    Q('white', 'x', GS0, GT0, KT1, F2, CE, -1); Q('white', 'z', GT0, GS0, CO1, F2, CE, -1); base('z', GT0, GS0, CO1 - 0.1, F2, -1);
    door('z', GT0, 186.4, 187.4, F2, -1);
    fx(173.2, CE - 0.36, RT, 174.4, CE - 0.06, RT + 0.08, 'vc', W1); SG('z', RT + 0.082, 173.25, 174.35, CE - 0.34, CE - 0.08, 1, S.exit);
    K.light(176.6, 6.6, 317.4, { intensity: 14, distance: 8, color: 0xffe6c8, decay: 1.6 });
    for (const [x, z, r] of [[176.4, 317.4, 2.8], [183.7, 316.6, 2.0]]) K.lightPool(x, z, r, { y: F2 + 0.012, intensity: 0.11, color: 0xfff0dc });
  }
  yield;
  // the Spatial Computing Hub 2500.7: white benching desks with frosted screens and monitors, blue task chairs (cso-05); the
  // maker bench (cso-07: butcher block on black tool chests, a pegboard on a green wall, cord reels) by the lift block; office
  // fronts (frosted, closed doors) on the south and north, the frosted west end with its door
  Q('white', 'z', HT0, RW, QS1, F2, CE, 1); // 2503's north wall (its opening cut by the WR below) and the hub's south wall
  WR('white', 'z', HT0, QS0, QS1, F2, CE, [[QO0, F2, QO1, F2 + 2.4]], 1);
  Q('white', 'z', HT0, QS1, HB1, F2, CE, 1); base('z', HT0, QS1, HB1, F2, 1);
  for (const [x0, x1] of [[QS1, 201.1], [201.1, HB1]]) { frost('z', HT0, x0 + 0.15, x1 - 1.35, F2 + 0.1, F2 + 2.6, 1); door('z', HT0, x1 - 1.15, x1 - 0.2, F2, 1); }
  Q('white', 'z', CT0, LB1, HB1, F2, CE, -1); base('z', CT0, LB1, HB1, F2, -1);
  door('z', CT0, 198.6, 199.6, F2, -1); door('z', CT0, 202.4, 203.4, F2, -1);
  Q('white', 'x', HB1, HT0, CT0, F2, CE, -1); frost('x', HB1, 314.2, 317.0, F2 + 0.1, F2 + 2.6, -1); door('x', HB1, 317.4, 318.6, F2, -1);
  Q('vc', 'z', CT0 - 0.005, RW, LB1, F2, CE, -1, GRNL); SG('z', CT0 - 0.01, 193.7, 196.5, F2 + 1.15, F2 + 2.35, -1, S.peg);
  { const z0 = CT0 - 0.85, z1 = CT0 - 0.05, x0 = 193.6, x1 = 196.6;
    fx(x0, F2 + 0.88, z0, x1, F2 + 0.95, z1, 'oak');
    for (const xc of [x0 + 0.05, x1 - 0.85]) { fx(xc, F2, z0 + 0.05, xc + 0.8, F2 + 0.88, z1, 'vc', c3(0x1a1b1d)); SG('z', z0 + 0.045, xc + 0.04, xc + 0.76, F2 + 0.06, F2 + 0.84, -1, S.drw); }
    mon((x0 + x1) / 2, z1 - 0.2, face(0, -1), F2 + 0.95, S.lab);
    hit(x0, z0, x1, z1, F2, F2 + 0.95);
    for (const x of [194.2, 196.0]) { CY('vc', x, z0 + 0.3, 0.17, 0.17, CE - 0.95, CE - 0.83, 12, c3(0xf07a1a), { bottom: true }); beam('vcS', [x, CE - 0.83, z0 + 0.3], [x, CE, z0 + 0.3], 0.02, BLK); beam('vcS', [x, CE - 0.95, z0 + 0.3], [x, F2 + 1.3, z0 + 0.3], 0.012, c3(0xf07a1a)); }
    task(195.1, z0 - 0.45, face(0, 1), F2);
  }
  for (const [x0, x1] of [[197.9, 200.9], [201.3, 204.3]]) {
    const z0 = 315.7, z1 = 317.3, zm = (z0 + z1) / 2;
    fx(x0, F2 + 0.71, z0, x1, F2 + 0.75, z1, 'vc', W1);
    for (const x of [x0 + 0.03, (x0 + x1) / 2, x1 - 0.06]) fx(x, F2, z0 + 0.05, x + 0.03, F2 + 0.71, z1 - 0.05, 'vc', W1);
    fx(x0 + 0.05, F2 + 0.75, zm - 0.015, x1 - 0.05, F2 + 1.22, zm + 0.015, 'vc', SCRN); fx(x0 + 0.05, F2 + 1.22, zm - 0.02, x1 - 0.05, F2 + 1.24, zm + 0.02, 'vcS', ALU);
    hit(x0, z0, x1, z1, F2, F2 + 1.24);
    for (let x = x0 + 0.75; x < x1; x += 1.5) {
      mon(x, zm - 0.2, face(0, -1), F2 + 0.75, (x * 10) % 3 < 1.5 ? S.mon : S.code); mon(x, zm + 0.2, face(0, 1), F2 + 0.75, (x * 10) % 3 < 1.5 ? S.code : S.mon);
      task(x, z0 - 0.45, face(0, 1), F2); if ((x * 3) % 4 > 1) task(x, z1 + 0.45, face(0, -1), F2);
    }
  }
  plant(193.95, 314.3, F2, 1.6);
  K.light(199.6, 7.1, 316.5, { intensity: 16, distance: 10, color: 0xfff1dc, decay: 1.6 });
  for (const [x, z, r] of [[199.4, 316.5, 3.4], [203.0, 316.5, 2.6], [195.1, 318.0, 1.8]]) K.lightPool(x, z, r, { y: F2 + 0.012, intensity: 0.09 });
  yield;
  // conference 2503 as the huddle room (cso-03): white walls, the oval high table with drafting stools, a dual-monitor cart,
  // the orange-backed shelf, a whiteboard; open to the hub through its north door opening
  Q('white', 'x', QS0, QT0, HT0, F2, CE, 1); Q('white', 'x', QS1, QT0, HT0, F2, CE, -1); Q('white', 'z', QT0, QS0, QS1, F2, CE, 1);
  base('x', QS0, QT0, HT0, F2, 1); base('x', QS1, QT0, HT0, F2, -1); base('z', QT0, QS0, QS1, F2, 1);
  for (const [x, n] of [[QO0, 1], [QO1, -1]]) ab('x', x, 0, n * 0.06, HT0 - 0.1, HT0 + 0.02, F2, F2 + 2.46, 'vcS', ALU);
  { const x = 195.75, z = 311.0;
    CY('vc', x, z, 0.62, 1.15, F2 + 1.0, F2 + 1.04, 24, W1, { bottom: true }); CY('vcS', x, z, 0.06, 0.06, F2, F2 + 1.0, 8, W1, { top: false });
    CY('vcS', x, z, 0.3, 0.5, F2, F2 + 0.02, 16, W1); hitP(ring(x, z, 0.62, 1.15, 14), F2, F2 + 1.04);
    for (const a of [0.0, 1.57, 3.14, 4.71, 0.75, 3.9]) dstool(x + Math.cos(a) * 0.98, z + Math.sin(a) * 1.5, F2);
  }
  { const x = 195.75, z = QT0 + 0.45; fx(x - 0.3, F2, z - 0.3, x + 0.3, F2 + 0.06, z + 0.3, 'vcS', DST); beam('vcS', [x, F2, z], [x, F2 + 1.3, z], 0.08, DST);
    for (const dx of [-0.36, 0.36]) { fx(x + dx - 0.34, F2 + 1.2, z + 0.02, x + dx + 0.34, F2 + 1.62, z + 0.06, 'vc', BLK); SG('z', z + 0.062, x + dx - 0.32, x + dx + 0.32, F2 + 1.22, F2 + 1.6, 1, dx < 0 ? S.htv : S.code); }
    hit(x - 0.7, z - 0.3, x + 0.7, z + 0.3, F2, F2 + 1.62); }
  { const x1 = QS1, x0 = QS1 - 0.4, z0 = 309.0, z1 = 312.2;
    Q('vc', 'x', x1 - 0.01, z0, z1, F2, F2 + 1.9, -1, ORNG);
    for (const z of [z0, (z0 + z1) / 2, z1]) fx(x0, F2, z - 0.02, x1, F2 + 1.9, z + 0.02, 'vc', W1);
    for (const y of [F2, F2 + 0.62, F2 + 1.26, F2 + 1.88]) fx(x0, y, z0, x1, y + 0.03, z1, 'vc', W1);
    const R = rng(77), BC = [c3(0x2a4a8a), c3(0xe8e2d0), c3(0x8a2a22), c3(0x3a3c40), c3(0xcfb991)];
    for (const y of [F2 + 0.03, F2 + 0.65]) for (let z = z0 + 0.1; z < z1 - 0.2; z += 0.35 + R() * 0.3) fx(x1 - 0.32, y, z, x1 - 0.05, y + 0.2 + R() * 0.12, z + 0.04 + R() * 0.12, 'vc', BC[(R() * 5) | 0]);
    hit(x0, z0, x1, z1, F2, F2 + 1.9); }
  fx(QS0, F2 + 0.9, 309.6, QS0 + 0.02, F2 + 2.1, 312.0, 'vcS', ALU); SG('x', QS0 + 0.022, 309.64, 311.96, F2 + 0.94, F2 + 2.06, 1, S.wb);
  SG('z', HT0 + 0.012, QO0 - 1.0, QO0 - 0.2, F2 + 1.45, F2 + 1.65, 1, S.r2503);
  K.light(195.75, 7.15, 311.0, { intensity: 10, distance: 7, color: 0xfff1dc, decay: 1.6 });
  K.lightPool(195.75, 311.0, 2.2, { y: F2 + 0.012, intensity: 0.1 });

  // ---------------------------------------------------------------- nav (the ground floor; the second floor is above the ground nav)
  if (dry) {
    const nav = (ax, az, bx, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
    nav(DC, 303.4, DC, 311.2, 1.6);
    nav(186.0, 312.6, 195.9, 312.6, 2.4);
    nav(190.85, 311.0, 190.85, 334.8, 2.4);
    nav(186.0, 331.0, 195.9, 331.0, 2.4);
  }
}
