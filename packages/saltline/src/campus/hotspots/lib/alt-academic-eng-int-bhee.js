// Max W & Maileen Brown Family Hall (BHEE): walk-in first floor behind the centre door on Northwestern Ave (team alt/academic-eng;
// bhee.js is ours too). Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): bheeInterior() runs
// plan() once on a DRY interior kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs
// plan() on a MESH-ONLY kit with the real materials, sliced (plan is a function*, yields between rooms; the kit's runPlan builds
// ~6 ms a frame) the first time the camera comes near; the canvases are painted one per slice in interior.warm. plan() is
// deterministic (seeded rng only).
// Frame: bhee.js's (a, b) frame = kit origin O, yaw ROT, so local x = a (metres NE, the front is a = 57) and local z = b (metres
// SE along the front); y above the mall grade (bhee.js is not terrain-aware).
// Refs (reference/alt/bhee/interior/, sources.txt): MSKTD photos of the 2023-25 renovation: 8 / 9 / 7 (the undergraduate
// teaming lounge: blue walls, black exposed deck with a cloud of folded gold panels and black cylinder cans, tile ceiling with
// a linear LED over the corridor strip, tan leather sectional under the steel windows, blue tube-frame armchairs, white tables
// on blue disc bases, pale oak slab-ended high-tops with woven stools, charcoal carpet meeting grey wood-look LVT on a curve,
// a framed cartoon; grey terrazzo steps with steel nosings and white half-walls up to a raised collaboration area), 11 and
// Header12 (the HKN hub: glass front on the corridor with a frieze of wood-framed chapter plaques and gold pennant strings,
// white counters on black posts with white stools, a pale oak "LOUNGE OPEN" table with a chess board, blue-grey herringbone
// carpet, a red-wood door), 6 / 1.2 (the undergraduate wing corridor: grey LVT, white walls, grey base, 2x2 tile ceiling with
// LED slots, an aluminium-framed lab window, grey 3D letters EMMETT KILGORE UNDERGRADUATE WING, lit display cases), 3 (the
// teaming studio: green wall, white exposed ceiling and ducts, blue shell chairs, round oak tables on white wire bases).
// No floor plan was found, so the layout is INFERRED (documented in docs/alt/academic-eng/interiors.md): vestibule a 53.4..56.4
// at the door sill (0.45) behind the three entrance bays, a 5 m grey terrazzo stair (16 risers) up to the first floor (3.05)
// between solid cheeks topped by galleries; a corridor a 41.6..45.6 along the wing (b 14..56); the lounge in front bays 4..7
// (b 39.77..53.28), the HKN hub in bays 11..14 (b 16.12..29.63); a raised collaboration platform (3.53) off the corridor's far
// side (a 33..41.6, b 42.5..54) and a lab seen through glass (a 32..41.6, b 16.5..29.4, not walkable).
import { Color, DoubleSide, MeshStandardMaterial } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';

// bhee.js frame (same values; the lib does not import its module): P(a, b) = O + a V + b U, TH = 50.6 deg
const TH = (50.6 * Math.PI) / 180, O = [130, -168.3], ROT = Math.PI / 2 - TH;

// ---------------------------------------------------------------- plan (local x = a, z = b)
// levels: door sill / vestibule, first floor, collaboration platform; the 16-riser stair
const E = 0.45, F1 = 3.05, UP = 3.53, NR = 16, RH = (F1 - E) / NR, TR = 0.3;
// inner face of the NE facade, interior glass (bhee.js glass at 56.78), door leaves (56.7)
const XF = 56.4, XG = 56.77, XD = 56.7;
// bay edges of the NE front (bhee.js classical(): n 19, cp 2.6; b = 69.4 - s): HKN bays 11..14, hall 8..10, lounge 4..7
const BW = 64.2 / 19, cen = (i) => 69.4 - (2.6 + BW * (i + 0.5)), edg = (k) => 69.4 - (2.6 + BW * k);
const KB0 = edg(15), HB0 = edg(11), HB1 = edg(8), LB1 = edg(4);
const DC = [8, 9, 10].map(cen), DH = 0.95, DY = 3.35, DT = 3.0; // doorway centres, half width, head, transom bar
const LWIN = [4, 5, 6, 7].map(cen), KWIN = [11, 12, 13, 14].map(cen), WH2 = 0.86, WY0 = 4.25, WY1 = 7.0, EY0 = 6.4, EY1 = 9.1;
// corridor, stair, collaboration platform, lab
const CX0 = 41.6, CX1 = 45.6, CZ0 = 14, CZ1 = 56;
const SX = 53.4, SZ0 = 32.2, SZ1 = 37.2, LX = SX - TR * (NR - 1); // stair foot, width, landing edge (48.9)
const PX0 = 33, PZ0 = 42.5, PZ1 = 54, SP0 = 44.5, SP1 = 49.0;
const LBX0 = 32, LBZ0 = 16.5, LBZ1 = 29.4;
// ceilings: hall, corridor, lounge deck, HKN, platform / lab
const HCE = 9.5, CCE = 6.05, LCE = 7.45, KCE = 7.15, PCE = 6.9, HG = 5.65; // HG: HKN glass head
// the centre door's opening (b): the keyhole's gap in bhee.js's RING
const DZ0 = DC[1] - DH, DZ1 = DC[1] + DH;

const c3 = (h) => new Color(h).toArray();
const WH = c3(0xeeeee8), W1 = c3(0xffffff), BLK = c3(0x141516), DST = c3(0x2e3034), STEEL = c3(0xbfc3c7), ALU = c3(0xd6d8da);
const BRASS = c3(0xc8a050), BLUEW = c3(0x3f6f8c), COBALT = c3(0x1f58a8), CUSH = c3(0xbcb8b0), CUSH2 = c3(0xe0dacb), TAN = c3(0xa86e3c);
const GBASE = c3(0x6a6c70), GTER = c3(0x8e9092), DTER = c3(0x5a5c60), BUFF = c3(0xf3ead8), CREAM = c3(0xe8e0cc), MAT = c3(0x3a3c40);
const GRNW = c3(0x3f8a4e), TEAL = c3(0x2a8a88), RWOOD = c3(0xb0603e), PURP = c3(0x6a3c8c), GOLD = c3(0xf0bf2c), WOVEN = c3(0xc9b48e);
const FOLD0 = c3(0xb8925a), FOLD1 = c3(0xf6dcae); // the cloud's dark / light facets
const SHELL = c3(0x2f6fb5), CHAR = c3(0x6e7178), GRNC = c3(0xa9bba6), PLANT = c3(0x3f6a34), PANE = c3(0x26303a), LABF = c3(0xa4a5a2);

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
/** vertical cylinder (n sides) r over y0..y1, optional top cap */
function cyl(B, cx, cz, r, y0, y1, n, col, { top = true, bottom = false } = {}) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    const p = (a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    qn(B, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [Math.cos(am), 0, Math.sin(am)], [[a0 * r, y0], [a1 * r, y0], [a1 * r, y1], [a0 * r, y1]], col);
    if (top) tn(B, [cx, y1, cz], p(a0, y1), p(a1, y1), [0, 1, 0], [cx, cz], [p(a0, y1)[0], p(a0, y1)[2]], [p(a1, y1)[0], p(a1, y1)[2]], col);
    if (bottom) tn(B, [cx, y0, cz], p(a0, y0), p(a1, y0), [0, -1, 0], [cx, cz], [p(a0, y0)[0], p(a0, y0)[2]], [p(a1, y0)[0], p(a1, y0)[2]], col);
  }
}
/** horizontal cylinder along local z: axis at (x, y), z0..z1 (ducts) */
function hcylZ(B, x, y, z0, z1, r, n, col) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    const p = (a, z) => [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
    qn(B, p(a0, z0), p(a1, z0), p(a1, z1), p(a0, z1), [Math.cos(am), Math.sin(am), 0], [[a0 * r, z0], [a1 * r, z0], [a1 * r, z1], [a0 * r, z1]], col);
  }
}
const ring = (cx, cz, r, n = 12) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cz + Math.sin((i / n) * Math.PI * 2) * r]);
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
  down: [0, 0, 2048, 128], wing: [0, 128, 1024, 384], cart: [1024, 128, 1280, 384], plaq: [1280, 128, 1536, 384], tv: [1536, 128, 2048, 384],
  wb: [0, 384, 512, 640], dir: [512, 384, 768, 640], stk: [768, 384, 1024, 640], chess: [1024, 384, 1280, 640], hkn: [1280, 384, 1536, 640],
  mon: [1536, 384, 2048, 640], hkns: [0, 640, 512, 768], room: [0, 768, 512, 896], meter: [512, 640, 768, 896], exit: [768, 640, 1024, 768],
  photo: [768, 768, 1024, 896], htv: [1024, 640, 1536, 896], post: [1536, 640, 2048, 896],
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
// terrazzo: light buff ground with grey / black / cream chips (tinted per vertex: buff vestibule, grey stair; 512 px = 2.4 m)
function terrTex() {
  const R = rng(11);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#ece8e0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 50; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,250,0.10)' : 'rgba(180,174,162,0.07)'; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 60, 20 + R() * 40, R() * 3, 0, Math.PI * 2); g.fill(); }
    const C = ['#ffffff', '#d8d4cc', '#c4bfb4', '#a8a398', '#7e7a72', '#4a4844', '#2e2d2b', '#b8a890'];
    for (let i = 0; i < 16000; i++) { g.fillStyle = C[(R() * (R() < 0.15 ? 8 : 5)) | 0]; const s = 0.8 + R() * R() * 2.4; g.fillRect(R() * w, R() * h, s, s * (0.6 + R() * 0.8)); }
  });
}
// grey wood-look LVT: 0.18 x 1.2 m planks, staggered, grain streaks (6 / 8; 512 px = 2.4 m)
function lvtTex() {
  const R = rng(12);
  return canvasTex(512, 512, (g, w, h) => {
    const pw = 38.4, pl = 256;
    for (let c = 0; c * pw < w; c++) {
      const off = (c * 97) % pl;
      for (let y = -off; y < h; y += pl) {
        const v = 168 + ((R() * 30) | 0), x = c * pw;
        g.fillStyle = `rgb(${v + 4},${v + 2},${v - 2})`; g.fillRect(x, y, pw, pl);
        for (let k = 0; k < 26; k++) { g.fillStyle = R() < 0.5 ? 'rgba(90,86,80,0.10)' : 'rgba(250,248,244,0.12)'; g.fillRect(x + R() * pw, y + R() * pl, 0.8 + R() * 1.5, 20 + R() * 90); }
        g.fillStyle = 'rgba(70,68,64,0.35)'; g.fillRect(x, y, pw, 1.2); g.fillRect(x, y, 1, pl);
      }
    }
  });
}
// carpet tile: mottled light grey (tinted per vertex: charcoal lounge, grey-green platform; 256 px = 1.2 m)
function carpTex() {
  const R = rng(13);
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b9bbbf'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) { g.fillStyle = R() < 0.5 ? 'rgba(235,236,240,0.25)' : 'rgba(80,82,90,0.22)'; g.beginPath(); g.ellipse(R() * w, R() * h, 4 + R() * 26, 2 + R() * 8, R() * 3, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 4000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(50,52,58,0.28)' : 'rgba(240,240,244,0.25)'; g.fillRect(R() * w, R() * h, 1.4, 1.4); }
  });
}
// HKN carpet: blue-grey herringbone of fine-striped planks with speckled patches (11; 512 px = 2.4 m)
function herrTex() {
  const R = rng(14);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#9aa4ba'; g.fillRect(0, 0, w, h);
    const pw = 32, pl = 128;
    for (let r = -2; r < 10; r++) for (let c = -2; c < 18; c++) {
      const left = (c + r) % 2 === 0, x = c * pw, y = r * pl / 2 + (c % 2) * pw;
      g.save(); g.translate(x, y); g.rotate(left ? Math.PI / 4 : -Math.PI / 4);
      const v = R(); g.fillStyle = v < 0.33 ? '#8e98b0' : v < 0.66 ? '#a9b2c6' : '#7f8aa6'; g.fillRect(0, 0, pl, pw - 2);
      for (let k = 2; k < pw - 2; k += 3) { g.fillStyle = R() < 0.5 ? 'rgba(240,242,250,0.22)' : 'rgba(50,60,90,0.18)'; g.fillRect(0, k, pl, 1); }
      g.restore();
    }
    for (let i = 0; i < 6; i++) { const x = R() * w, y = R() * h; for (let k = 0; k < 900; k++) { g.fillStyle = R() < 0.5 ? '#5c6680' : '#e6e8ee'; g.fillRect(x + (R() - 0.5) * 120, y + (R() - 0.5) * 80, 2, 2); } }
  });
}
// 2 x 2 ft acoustic tile ceiling (0.6 m grid, fissures; 256 px = 1.2 m)
function ceilTex() {
  const R = rng(15);
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.6 ? 'rgba(150,150,145,0.22)' : 'rgba(255,255,255,0.5)'; g.fillRect(R() * w, R() * h, 0.8 + R() * 2.2, 0.8); }
    g.fillStyle = '#c8c8c2'; for (const v of [0, 128]) { g.fillRect(v, 0, 3, h); g.fillRect(0, v, w, 3); }
  });
}
// sign atlas (2048 x 1024; rectangles in S)
function signTex() {
  const R = rng(16);
  return canvasTex(2048, 1024, (g) => {
    const txt = (s, x, y, px, col, al = 'center', wt = 700, fam = 'Helvetica, Arial, sans-serif') => { g.fillStyle = col; g.font = `${wt} ${px}px ${fam}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    // hall downstand: the school's name in brushed letters on white
    g.fillStyle = '#f1f0ec'; g.fillRect(0, 0, 2048, 128);
    txt('ELMORE FAMILY SCHOOL OF ELECTRICAL AND COMPUTER ENGINEERING', 1026, 68, 62, 'rgba(0,0,0,0.25)'); txt('ELMORE FAMILY SCHOOL OF ELECTRICAL AND COMPUTER ENGINEERING', 1024, 64, 62, '#3c3f44');
    // wing lettering: grey 3D letters on the white pier (6)
    g.fillStyle = '#f1f0ec'; g.fillRect(0, 128, 1024, 256);
    for (const [s, y, px] of [['EMMETT KILGORE', 214, 64], ['UNDERGRADUATE WING', 300, 64]]) { txt(s, 516, y + 5, px, 'rgba(0,0,0,0.22)'); txt(s, 512, y, px, '#7a7d82'); }
    // framed cartoon: black frame, white mat, an ink sketch of a tube amplifier and a student (8)
    g.fillStyle = '#141414'; g.fillRect(1024, 128, 256, 256); g.fillStyle = '#f6f4ee'; g.fillRect(1036, 140, 232, 232); g.fillStyle = '#fbfaf6'; g.fillRect(1060, 166, 184, 180);
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 2;
    for (let i = 0; i < 40; i++) { g.beginPath(); const x = 1070 + R() * 160, y = 180 + R() * 150; g.moveTo(x, y); g.bezierCurveTo(x + R() * 30 - 15, y + R() * 30 - 15, x + R() * 40 - 20, y + R() * 40 - 20, x + R() * 50 - 25, y + R() * 20 - 10); g.stroke(); }
    g.strokeRect(1090, 250, 60, 60); g.beginPath(); g.arc(1190, 230, 24, 0, Math.PI * 2); g.stroke(); txt('ECE', 1152, 330, 16, '#2a2a2a', 'center', 700, '"Comic Sans MS", cursive');
    // bronze plaque: building dedication
    { const gr = g.createLinearGradient(1280, 128, 1536, 384); gr.addColorStop(0, '#6b4a26'); gr.addColorStop(0.5, '#8a6534'); gr.addColorStop(1, '#5a3c1e'); g.fillStyle = gr; g.fillRect(1280, 128, 256, 256);
      g.strokeStyle = '#c9a25a'; g.lineWidth = 4; g.strokeRect(1290, 138, 236, 236);
      txt('MAX W & MAILEEN', 1408, 180, 20, '#e8cf8e', 'center', 700, 'Georgia, serif'); txt('BROWN FAMILY HALL', 1408, 206, 20, '#e8cf8e', 'center', 700, 'Georgia, serif');
      txt('ELECTRICAL ENGINEERING', 1408, 246, 15, '#e0c482', 'center', 400, 'Georgia, serif'); txt('BUILT 1924', 1408, 286, 15, '#e0c482', 'center', 400, 'Georgia, serif');
      txt('RENOVATED 2025', 1408, 310, 15, '#e0c482', 'center', 400, 'Georgia, serif'); txt('PURDUE UNIVERSITY', 1408, 346, 13, '#d8bb78', 'center', 700, 'Georgia, serif'); }
    // lounge TV: a black and gold slide
    g.fillStyle = '#101010'; g.fillRect(1536, 128, 512, 256); g.fillStyle = '#cfb991'; g.fillRect(1536, 128, 512, 14);
    txt('ELMORE FAMILY SCHOOL OF ECE', 1792, 190, 30, '#cfb991'); txt('Senior Design Showcase', 1792, 248, 36, '#ffffff', 'center', 400); txt('Thursday 4 PM  ·  BHEE 1st floor', 1792, 300, 22, '#c8c8c8', 'center', 400);
    // whiteboard: an op-amp circuit and equations
    g.fillStyle = '#fbfbfa'; g.fillRect(0, 384, 512, 256); g.strokeStyle = '#2a4aa8'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(60, 470); g.lineTo(60, 560); g.lineTo(140, 515); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(20, 490); g.lineTo(60, 490); g.moveTo(20, 540); g.lineTo(60, 540); g.moveTo(140, 515); g.lineTo(190, 515); g.moveTo(170, 515); g.lineTo(170, 440); g.lineTo(40, 440); g.lineTo(40, 490); g.stroke();
    g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(80 + k * 12, 440 + (k % 2 ? -8 : 8)); g.stroke();
    g.fillStyle = '#1f1f22'; g.font = '26px "Comic Sans MS", "Marker Felt", cursive'; g.textAlign = 'left';
    g.fillText('Vout = -(Rf/Rin) Vin', 230, 450); g.fillText('V = I R', 230, 500); g.fillText('f = 1 / (2π R C)', 230, 550);
    g.strokeStyle = '#b8322a'; g.beginPath(); g.ellipse(330, 550, 110, 24, 0, 0, Math.PI * 2); g.stroke();
    // directory
    g.fillStyle = '#26282c'; g.fillRect(512, 384, 256, 256); txt('BHEE', 640, 414, 26, '#cfb991');
    [['1st', 'Undergraduate Wing'], ['1st', 'HKN Hub'], ['1st', 'Teaming Lounge'], ['2nd', 'Graduate Studios'], ['3rd', 'Faculty Offices'], ['B', 'Instructional Labs']].forEach(([f, n], k) => { txt(f, 540, 456 + k * 28, 16, '#cfb991', 'left'); txt(n, 584, 456 + k * 28, 16, '#ffffff', 'left', 400); });
    // LOUNGE OPEN sticker: yellow disc with a black diamond band (11)
    g.fillStyle = '#141414'; g.fillRect(768, 384, 256, 256); g.fillStyle = '#f4c51c'; g.beginPath(); g.ellipse(896, 512, 120, 100, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#141414'; g.save(); g.translate(896, 512); g.rotate(Math.PI / 4); g.fillRect(-36, -36, 72, 72); g.restore(); g.fillStyle = '#f4c51c'; g.save(); g.translate(896, 512); g.rotate(Math.PI / 4); g.fillRect(-22, -22, 44, 44); g.restore();
    txt('LOUNGE', 830, 512, 26, '#141414'); txt('OPEN', 966, 512, 26, '#141414');
    // chess board
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#3a5a34' : '#eeead8'; g.fillRect(1024 + i * 32, 384 + j * 32, 32, 32); }
    for (let k = 0; k < 20; k++) { g.fillStyle = k < 10 ? '#fafafa' : '#111111'; g.beginPath(); g.arc(1024 + 16 + ((k * 3) % 8) * 32, 384 + 16 + (k < 10 ? (k % 2) * 32 + 192 : (k % 2) * 32), 10, 0, Math.PI * 2); g.fill(); }
    // HKN chapter plaque: wood frame, red border, cream field, crest, gold plate (11)
    g.fillStyle = '#6e3418'; g.fillRect(1280, 384, 256, 256); g.fillStyle = '#9a4a24'; g.fillRect(1290, 394, 236, 236); g.fillStyle = '#b02a26'; g.fillRect(1302, 406, 212, 212); g.fillStyle = '#f2ead6'; g.fillRect(1314, 418, 188, 188);
    g.fillStyle = '#1e3a8a'; g.beginPath(); g.moveTo(1408, 432); g.lineTo(1446, 446); g.lineTo(1440, 500); g.lineTo(1408, 520); g.lineTo(1376, 500); g.lineTo(1370, 446); g.closePath(); g.fill();
    g.fillStyle = '#d43a2a'; g.fillRect(1386, 460, 44, 10); g.fillStyle = '#d8b84a'; g.fillRect(1338, 540, 140, 46); txt('ETA KAPPA NU', 1408, 552, 13, '#3a2a10'); txt('OUTSTANDING CHAPTER', 1408, 572, 10, '#3a2a10', 'center', 400);
    // lab monitor: oscilloscope traces
    g.fillStyle = '#0c1014'; g.fillRect(1536, 384, 512, 256); g.strokeStyle = 'rgba(80,120,90,0.5)'; g.lineWidth = 1;
    for (let x = 1536; x < 2048; x += 51) { g.beginPath(); g.moveTo(x, 384); g.lineTo(x, 640); g.stroke(); } for (let y = 384; y < 640; y += 32) { g.beginPath(); g.moveTo(1536, y); g.lineTo(2048, y); g.stroke(); }
    g.lineWidth = 3; g.strokeStyle = '#f2e23a'; g.beginPath(); for (let x = 0; x <= 512; x += 4) { const y = 470 + Math.sin(x / 26) * 40; x ? g.lineTo(1536 + x, y) : g.moveTo(1536, y); } g.stroke();
    g.strokeStyle = '#34d4f0'; g.beginPath(); for (let x = 0; x <= 512; x += 4) { const y = 580 + (Math.sin(x / 13) > 0 ? -28 : 28); x ? g.lineTo(1536 + x, y) : g.moveTo(1536, y); } g.stroke();
    // HKN name panel and the lounge room plate
    g.fillStyle = '#1c1d20'; g.fillRect(0, 640, 512, 128); txt('ETA KAPPA NU', 256, 688, 48, '#ffffff'); txt('BETA CHAPTER  ·  HKN HUB', 256, 740, 24, '#cfb991');
    g.fillStyle = '#2b2d30'; g.fillRect(0, 768, 512, 128); txt('BHEE 160', 256, 808, 40, '#ffffff'); txt('UNDERGRADUATE TEAMING LOUNGE', 256, 856, 22, '#e0e0e0', 'center', 400);
    // antique panel meter (vitrine)
    g.fillStyle = '#1a1a1a'; g.fillRect(512, 640, 256, 256); g.fillStyle = '#f2ecd8'; g.beginPath(); g.arc(640, 800, 110, Math.PI, 2 * Math.PI); g.fill(); g.fillRect(530, 800, 220, 60);
    g.strokeStyle = '#222'; g.lineWidth = 2; for (let k = 0; k <= 10; k++) { const a = Math.PI + (k / 10) * Math.PI; g.beginPath(); g.moveTo(640 + Math.cos(a) * 92, 800 + Math.sin(a) * 92); g.lineTo(640 + Math.cos(a) * 104, 800 + Math.sin(a) * 104); g.stroke(); }
    g.strokeStyle = '#b02020'; g.lineWidth = 3; g.beginPath(); g.moveTo(640, 800); g.lineTo(640 + Math.cos(-0.8) * 96, 800 + Math.sin(-0.8) * 96); g.stroke(); txt('AMPERES', 640, 836, 18, '#222');
    // EXIT
    g.fillStyle = '#f4f4f2'; g.fillRect(768, 640, 256, 128); txt('EXIT', 896, 706, 70, '#d0202a');
    // sepia photo of the 1924 building
    { const gr = g.createLinearGradient(768, 768, 768, 896); gr.addColorStop(0, '#d8c8a8'); gr.addColorStop(1, '#8a7656'); g.fillStyle = gr; g.fillRect(768, 768, 256, 128);
      g.fillStyle = '#5a4630'; g.fillRect(790, 812, 212, 70); g.fillStyle = '#e4d6b8'; for (let k = 0; k < 9; k++) g.fillRect(798 + k * 23, 822, 12, 18); for (let k = 0; k < 9; k++) g.fillRect(798 + k * 23, 852, 12, 18);
      g.strokeStyle = '#2a2014'; g.lineWidth = 6; g.strokeRect(771, 771, 250, 122); }
    // HKN TV: tutoring board and the clock (11)
    g.fillStyle = '#0d1b3a'; g.fillRect(1024, 640, 512, 256); txt('2:22 PM', 1280, 700, 54, '#ffffff'); txt('HKN TUTORING', 1280, 770, 34, '#f4c51c'); txt('ECE 20001 · 20002 · 27000 · 30100', 1280, 822, 20, '#d0d8f0', 'center', 400); txt('Walk-ins welcome', 1280, 860, 20, '#d0d8f0', 'center', 400);
    // lab poster
    g.fillStyle = '#ffffff'; g.fillRect(1536, 640, 512, 256); g.fillStyle = '#000000'; g.fillRect(1536, 640, 512, 56); txt('ECE 27000  DIGITAL SYSTEMS LAB', 1792, 668, 24, '#cfb991');
    g.strokeStyle = '#30343a'; g.lineWidth = 3; for (let k = 0; k < 4; k++) { g.strokeRect(1570 + k * 116, 720, 90, 60); txt(['AND', 'OR', 'XOR', 'NOT'][k], 1615 + k * 116, 750, 18, '#30343a'); }
    txt('Lab hours  Mon-Fri 8-8', 1792, 830, 22, '#30343a', 'center', 400);
  }, { repeat: false });
}
const TEXW = [terrTex, lvtTex, carpTex, herrTex, ceilTex, signTex];
const TEXC = new Map(), tx = (f) => { if (!TEXC.has(f)) TEXC.set(f, f()); return TEXC.get(f); };

// ---------------------------------------------------------------- materials (build only: no textures load before)
function materials() {
  const rep = (t, x, y = x) => { t.repeat.set(x, y); return t; };
  const terr = rep(tx(terrTex), 1 / 2.4), lvt = rep(tx(lvtTex), 1 / 2.4), carp = rep(tx(carpTex), 1 / 1.2), herr = rep(tx(herrTex), 1 / 2.4), ceil = rep(tx(ceilTex), 1 / 1.2), sign = tx(signTex);
  const maple = rep(tex('hotspots/academic-eng/maple.jpg'), 0.8);
  const M = {
    // a matte-ish polish: the coordinator's DSAI note (lobby hot-spot glare), so rougher than DSAI's 0.3
    terr: greyEnv(std({ map: terr, vertexColors: true, roughness: 0.42, envMapIntensity: 0.55, emissive: 0x24221e }), 'bheeTerr'),
    lvt: std({ map: lvt, roughness: 0.6, envMapIntensity: 0.5, emissive: 0x1a1916 }),
    carp: std({ map: carp, vertexColors: true, roughness: 1, emissive: 0x0e0d0b }),
    herr: std({ map: herr, roughness: 1, emissive: 0x14130f }),
    ceil: std({ map: ceil, roughness: 0.95, emissive: 0x4a463e }),
    white: std({ color: 0xf1f0ec, roughness: 0.85, emissive: 0x2e2b26 }),
    vc: std({ vertexColors: true, roughness: 0.85, emissive: 0x1c1915 }),
    vcS: std({ vertexColors: true, roughness: 0.35, metalness: 0.6 }),
    fab: std({ vertexColors: true, roughness: 0.95, emissive: 0x0a0908 }),
    leath: std({ vertexColors: true, roughness: 0.5, emissive: 0x0c0806 }),
    oak: std({ map: maple, vertexColors: true, roughness: 0.5, emissive: 0x3a2b16 }), // pale maple (tinted per vertex: red-wood doors)
    gold: std({ vertexColors: true, roughness: 0.6, emissive: 0x2a1e10, side: DoubleSide }), // the folded cloud panels (8): light / dark facets per vertex
    glass: clearArchGlassMaterial({ name: 'bhee_int_glass' }),
    light: new MeshStandardMaterial({ name: 'bhee_int_light', color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 2.0, roughness: 0.4 }),
    sign: std({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5 }),
  };
  for (const [k, m] of Object.entries(M)) { if (!m.name) m.name = `bhee_int_${k}`; if (k !== 'glass' && k !== 'light') m.userData.interior = true; }
  return M;
}

/** the keyhole cut into bhee.js's RING (local (a, b), inserted between [57, 69.4] and [57, 0]): its hole is the interior's outer wall */
export function bheeNotch() {
  return [[57, DZ1], [XF, DZ1], [XF, LB1], [CX1, LB1], [CX1, CZ1], [CX0, CZ1], [CX0, PZ1], [PX0, PZ1], [PX0, PZ0], [CX0, PZ0],
    [CX0, CZ0], [CX1, CZ0], [CX1, KB0], [XF, KB0], [XF, DZ0], [57, DZ0]];
}

/** @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior } */
export function bheeInterior() {
  const o = { origin: O, yaw: ROT, baseY: 0, name: 'bhee_interior', surface: 'concrete' };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, true)); // unsliced: colliders now
  const res = D.finish();
  let warmM = null, building = null;
  const interior = {
    anchor: D.toW(49, 35), radius: 120, show: 40,
    entrances: [[...D.toW(57.6, DC[1]), 1.6]],
    // canvases one per slice, then the materials, while approaching; the build in ~6 ms slices, once (re-entry: same promise)
    warm: [...TEXW.map((f) => () => tx(f)), () => { warmM ??= materials(); }],
    build: () => (building ??= (async () => {
      const K = createInterior({ ...o, meshOnly: true, materials: warmM ?? materials() });
      warmM = null; await runPlan(plan(K, false), 6);
      const { tris } = K.finish();
      K.group.userData.tris = tris;
      K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // no sun shadow inside (collider-only shell) // the shell shades it
      interior.built = K.group;
      return { group: K.group };
    })()),
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior };
}

function* plan(K, dry) {
  const COLK = new Set(['vc', 'vcS', 'fab', 'leath', 'terr', 'carp', 'oak', 'gold']);
  const B = (k) => K.buf(k, COLK.has(k));
  const cc = (k, col) => (COLK.has(k) ? col || (k === 'oak' ? W1 : WH) : undefined);
  const Q = (k, axis, c, u0, u1, v0, v1, n, col, uvs) => { if (!dry) aq(B(k), axis, c, u0, u1, v0, v1, n, uvs, cc(k, col)); };
  const QN = (k, a, b, c, d, n, col, uvs) => { if (!dry) qn(B(k), a, b, c, d, n, uvs, cc(k, col)); };
  const TN = (k, a, b, c, n, col) => { if (!dry) tn(B(k), a, b, c, n, [a[0], a[2]], [b[0], b[2]], [c[0], c[2]], cc(k, col)); };
  const WR = (k, axis, c, u0, u1, v0, v1, holes, n, col) => { if (!dry) wallRect(B(k), axis, c, u0, u1, v0, v1, holes, n, cc(k, col)); };
  const fx = (x0, y0, z0, x1, y1, z1, k, col) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, cc(k, col)); };
  const rb = (cx, cy, cz, sx, sy, sz, ry, k, col) => { if (!dry) K.box(B(k), cx, cy, cz, sx, sy, sz, ry, cc(k, col)); };
  const beam = (k, p, q, w, col) => { if (!dry) K.beam(B(k), p, q, w, cc(k, col)); };
  const CY = (k, cx, cz, r, y0, y1, n, col, op) => { if (!dry) cyl(B(k), cx, cz, r, y0, y1, n, cc(k, col), op); };
  const CYZ = (k, x, y, z0, z1, r, n, col) => { if (!dry) hcylZ(B(k), x, y, z0, z1, r, n, cc(k, col)); };
  const hit = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(rect(x0, z0, x1, z1), y0, y1, { surface: 'concrete', ...op });
  const hitP = (poly, y0, y1, op = {}) => K.collide(poly, y0, y1, { surface: 'concrete', ...op });
  const hitR = (cx, cz, sx, sz, ry, y0, y1, op = {}) => hitP([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => L(cx, cz, ry, (a * sx) / 2, (b * sz) / 2)), y0, y1, op);
  const fl = { noNav: true };
  /** the black steel 3 x 4-light frame of a front window seen from inside (bhee.js draws its outside face only) */
  const mull = (c, y0, y1) => {
    const x = XG - 0.006, e = 0.06, b = 0.035;
    for (const [u0, u1, v0, v1] of [[c - WH2, c + WH2, y0, y0 + e], [c - WH2, c + WH2, y1 - e, y1], [c - WH2, c - WH2 + e, y0, y1], [c + WH2 - e, c + WH2, y0, y1]]) Q('vcS', 'x', x, u0, u1, v0, v1, -1, DST);
    for (let k = 1; k < 3; k++) { const z = c - WH2 + (2 * WH2 * k) / 3; Q('vcS', 'x', x - 0.002, z - b / 2, z + b / 2, y0, y1, -1, DST); }
    for (let k = 1; k < 4; k++) { const y = y0 + ((y1 - y0) * k) / 4; Q('vcS', 'x', x - 0.003, c - WH2, c + WH2, y - b / 2, y + b / 2, -1, DST); }
  };
  /** downlight disc facing down */
  const dl = (x, z, y, r = 0.1) => { if (dry) return; const Lt = B('light'); for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; tn(Lt, [x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, -1, 0]); } };
  /** sign-atlas quad on an axis plane */
  const SG = (axis, c, u0, u1, v0, v1, n, px) => Q('sign', axis, c, u0, u1, v0, v1, n, null, TA(...px, axis, n));
  /** sign-atlas quad on the floor / a table top, image up = +x (read from -x) */
  const SGY = (x0, z0, x1, z1, y, px) => { if (dry) return; const u0 = px[0] / 2048, u1 = px[2] / 2048, v0 = 1 - px[3] / 1024, v1 = 1 - px[1] / 1024;
    qn(B('sign'), [x0, y, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1], [0, 1, 0], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); };

  // camera boxes (render.js interior env probe, captured at a box's centre; air as outdoors): without them the rooms held whatever
  // probe another module last captured (a lawn-green one tinted every ceiling and wall green)
  if (dry) {
    const air = { fog: 1.0 };
    K.interior({ x0: CX1, z0: HB1, x1: XF, z1: LB1 }, F1 - 0.2, LCE, air); // lounge
    K.interior({ x0: CX1, z0: HB0, x1: XF, z1: HB1 }, E - 0.2, HCE, air); // stair hall
    K.interior({ x0: CX1, z0: KB0, x1: XF, z1: HB0 }, F1 - 0.2, KCE, air); // HKN
    K.interior({ x0: CX0, z0: CZ0, x1: CX1, z1: CZ1 }, F1 - 0.2, CCE, air); // corridor
    K.interior({ x0: PX0, z0: PZ0, x1: CX0, z1: PZ1 }, F1 - 0.2, PCE, air); // platform
  }
  // ---------------------------------------------------------------- floors (+ floor colliders)
  // vestibule: buff terrazzo with a dark border and a walk-off mat; the reveal floors of the three doors
  Q('terr', 'y', E, SX, XF, HB0, HB1, 1, BUFF);
  for (const [z0, z1] of [[HB0, HB0 + 0.25], [HB1 - 0.25, HB1]]) Q('terr', 'y', E + 0.002, SX, XF, z0, z1, 1, DTER);
  Q('terr', 'y', E + 0.002, XF - 0.25, XF, HB0, HB1, 1, DTER);
  for (const c of DC) Q('terr', 'y', E, XF, XD + (c === DC[1] ? 0.3 : 0), c - DH, c + DH, 1, DTER);
  Q('vc', 'y', E + 0.006, 54.4, XF - 0.3, DZ0 - 0.3, DZ1 + 0.3, 1, MAT);
  hit(SX, HB0, 57.0, HB1, -0.5, E, fl);
  // corridor LVT; the lounge's LVT strip meets its charcoal carpet on a curve (8); HKN herringbone (11)
  Q('lvt', 'y', F1, CX0, CX1, CZ0, CZ1, 1);
  { const xb = (z) => 46.8 + 0.9 * Math.sin((Math.PI * (z - HB1)) / (LB1 - HB1)), N = 14;
    for (let i = 0; i < N; i++) {
      const z0 = HB1 + ((LB1 - HB1) * i) / N, z1 = HB1 + ((LB1 - HB1) * (i + 1)) / N, a = xb(z0), b = xb(z1);
      QN('lvt', [CX1, F1, z0], [CX1, F1, z1], [b, F1, z1], [a, F1, z0], [0, 1, 0], null, [[CX1, z0], [CX1, z1], [b, z1], [a, z0]]);
      QN('carp', [a, F1, z0], [b, F1, z1], [XF, F1, z1], [XF, F1, z0], [0, 1, 0], CHAR, [[a, z0], [b, z1], [XF, z1], [XF, z0]]);
    }
  }
  Q('herr', 'y', F1, CX1, XF, KB0, HB0, 1);
  hit(CX0, CZ0, CX1, CZ1, F1 - 0.3, F1, fl);
  hit(CX1, HB1, XF, LB1, F1 - 0.3, F1, fl);
  hit(CX1, KB0, XF, HB0, F1 - 0.3, F1, fl);

  yield;
  // ---------------------------------------------------------------- the front wall from inside (bhee.js veils its centre leaf + row-1 glass while this shows)
  // hall: three doorways (the side doors closed: bhee.js's leaves at 56.7) and the three entrance-bay windows (6.4..9.1)
  { const holes = [...DC.map((c) => [c - DH, E, c + DH, DY]), ...DC.map((c) => [c - WH2, EY0, c + WH2, EY1])];
    WR('white', 'x', XF, HB0, HB1, E, HCE, holes, -1);
    for (const c of DC) {
      for (const [z, n] of [[c - DH, 1], [c + DH, -1]]) Q('vc', 'z', z, XF, XD, E, DY, n, CREAM);
      Q('vc', 'y', DY, XF, XD, c - DH, c + DH, -1, CREAM);
      fx(XF - 0.04, E, c - DH - 0.12, XF + 0.01, DY + 0.12, c - DH, 'vc', DST); fx(XF - 0.04, E, c + DH, XF + 0.01, DY + 0.12, c + DH + 0.12, 'vc', DST);
      fx(XF - 0.04, DY, c - DH, XF + 0.01, DY + 0.12, c + DH, 'vc', DST);
      // windows: white reveals, sill, clear glass
      for (const [z, n] of [[c - WH2, 1], [c + WH2, -1]]) Q('white', 'z', z, XF, XG + 0.01, EY0, EY1, n);
      Q('white', 'y', EY1, XF, XG + 0.01, c - WH2, c + WH2, -1);
      fx(XF - 0.1, EY0 - 0.04, c - WH2 - 0.06, XG, EY0, c + WH2 + 0.06, 'white');
      Q('glass', 'x', XG, c - WH2, c + WH2, EY0, EY1, -1); mull(c, EY0, EY1);
    }
    // the side doors from inside: dark glass panes and push bars on bhee.js's leaves
    for (const c of DC) Q('vcS', 'x', XD - 0.004, c - DH, c + DH, DT - 0.04, DY, -1, PANE); // the transoms (bhee.js: outside faces only)
    for (const c of [DC[0], DC[2]]) {
      Q('vcS', 'x', XD - 0.004, c - DH, c + DH, E, DT - 0.04, -1, c3(0x3a3f44)); // the leaves' inside face
      for (const [a, b] of [[c - DH + 0.06, c - 0.03], [c + 0.03, c + DH - 0.06]]) {
        Q('vcS', 'x', XD - 0.012, a + 0.12, b - 0.12, E + 0.75, DT - 0.18, -1, PANE);
        fx(XD - 0.09, E + 0.95, a + 0.1, XD - 0.05, E + 1.0, b - 0.1, 'vcS', STEEL);
        for (const z of [a + 0.12, b - 0.12]) beam('vcS', [XD - 0.07, E + 0.975, z], [XD - 0.012, E + 0.975, z], 0.025, STEEL);
      }
      fx(XD - 0.02, E, c - 0.03, XD - 0.005, DT, c + 0.03, 'vcS', DST);
    }
    // the centre door: both leaves swung in against the jambs (dark aluminium, glass, push bars)
    for (const [z, s] of [[DZ0 + 0.05, 1], [DZ1 - 0.05, -1]]) {
      const x0 = XD - 0.92, x1 = XD - 0.02;
      for (const [a, b, y0, y1] of [[x0, x1, E, E + 0.12], [x0, x1, DT - 0.1, DT], [x0, x0 + 0.1, E, DT], [x1 - 0.1, x1, E, DT]]) fx(a, y0, z - 0.03, b, y1, z + 0.03, 'vcS', c3(0x3a3f44));
      Q('glass', 'z', z, x0 + 0.1, x1 - 0.1, E + 0.12, DT - 0.1, s);
      fx(x0 + 0.15, E + 0.95, z + s * 0.05, x1 - 0.2, E + 1.0, z + s * 0.09, 'vcS', STEEL);
      hit(x0, z - 0.05, x1 + 0.02, z + 0.05, E, DT);
    }
  }
  // lounge + HKN: inner facade wall with the row-1 windows (4.25..7.0); blue reveals in the lounge (8), white in the HKN (11)
  for (const [z0, z1, wins, ce, k, col] of [[HB1, LB1, LWIN, LCE, 'vc', BLUEW], [KB0, HB0, KWIN, KCE, 'white', null]]) {
    WR(k, 'x', XF, z0, z1, F1, ce, wins.map((c) => [c - WH2, WY0, c + WH2, WY1]), -1, col);
    for (const c of wins) {
      for (const [z, n] of [[c - WH2, 1], [c + WH2, -1]]) Q(k, 'z', z, XF, XG + 0.01, WY0, WY1, n, col);
      Q(k, 'y', WY1, XF, XG + 0.01, c - WH2, c + WH2, -1, col);
      fx(XF - 0.1, WY0 - 0.05, c - WH2 - 0.08, XG, WY0, c + WH2 + 0.08, 'white');
      Q('glass', 'x', XG, c - WH2, c + WH2, WY0, WY1, -1); mull(c, WY0, WY1);
    }
    Q('vc', 'x', XF - 0.005, z0, z1, F1, F1 + 0.1, -1, GBASE);
  }

  yield;
  // ---------------------------------------------------------------- hall: stair, cheeks + galleries, balustrades, ceiling
  // 16 risers of grey terrazzo with steel nosings (8), foot at a 53.4, landing at the first floor a 45.6..48.9
  for (let k = 1; k < NR; k++) {
    const x1 = SX - TR * (k - 1), x0 = x1 - TR, top = E + k * RH;
    Q('terr', 'y', top, x0, x1, SZ0, SZ1, 1, GTER);
    Q('terr', 'x', x1, SZ0, SZ1, top - RH, top, 1, DTER);
    fx(x1 - 0.05, top - 0.012, SZ0, x1 + 0.006, top + 0.004, SZ1, 'vcS', STEEL);
    hit(x0, SZ0, x1, SZ1, 0, top, fl);
  }
  Q('terr', 'x', LX, SZ0, SZ1, F1 - RH, F1, 1, DTER);
  fx(LX - 0.05, F1 - 0.012, SZ0, LX + 0.006, F1 + 0.004, SZ1, 'vcS', STEEL);
  Q('terr', 'y', F1, CX1, LX, SZ0, SZ1, 1, GTER);
  hit(CX1, SZ0, LX, SZ1, 0, F1, fl);
  // cheeks (solid to the first floor) with terrazzo galleries on top; their vestibule fronts in cream stone
  for (const [z0, z1] of [[HB0, SZ0], [SZ1, HB1]]) {
    Q('terr', 'y', F1, CX1, SX, z0, z1, 1, BUFF);
    Q('vc', 'x', SX, z0, z1, E, F1, 1, CREAM);
    hit(CX1, z0, SX, z1, 0, F1, fl);
  }
  SG('x', SX + 0.01, HB0 + 0.5, HB0 + 1.5, E + 1.0, E + 2.0, 1, S.plaq);
  SG('x', SX + 0.01, HB1 - 1.5, HB1 - 0.5, E + 0.9, E + 1.9, 1, S.dir);
  // balustrades: white 1.05 m half-walls with caps along the stairwell and the galleries' fronts; brass wall rails (8)
  const BH = 1.05;
  for (const [z0, z1, sn] of [[SZ0 - 0.2, SZ0, 1], [SZ1, SZ1 + 0.2, -1]]) {
    const zs = sn > 0 ? z1 : z0, zg = sn > 0 ? z0 : z1;
    Q('white', 'z', zs, LX, SX, 0, F1 + BH, sn); // the stair side, down to the steps
    Q('white', 'z', zg, LX, SX, F1, F1 + BH, -sn);
    Q('white', 'x', LX, z0, z1, F1, F1 + BH, -1);
    fx(LX - 0.02, F1 + BH, z0 - 0.03, SX + 0.02, F1 + BH + 0.05, z1 + 0.03, 'white');
    hit(LX, z0, SX, z1, F1, F1 + BH + 0.05);
    const zr = zs + sn * 0.08;
    beam('vcS', [SX + 0.15, E + 0.9, zr], [LX, F1 + 0.9, zr], 0.045, BRASS);
    for (const t of [0.1, 0.5, 0.9]) { const x = SX - (SX - LX) * t, y = E + (F1 - E) * t + 0.9; beam('vcS', [x, y, zs], [x, y, zr], 0.02, BRASS); }
  }
  for (const [z0, z1] of [[HB0, SZ0 - 0.2], [SZ1 + 0.2, HB1]]) {
    Q('white', 'x', SX, z0, z1, F1, F1 + BH, 1); Q('white', 'x', SX - 0.2, z0, z1, F1, F1 + BH, -1);
    fx(SX - 0.23, F1 + BH, z0, SX + 0.03, F1 + BH + 0.05, z1, 'white');
    hit(SX - 0.2, z0, SX, z1, F1, F1 + BH + 0.05);
  }
  Q('white', 'x', SX, SZ0 - 0.2, SZ0, E, F1 + BH, 1); Q('white', 'x', SX, SZ1, SZ1 + 0.2, E, F1 + BH, 1);
  // partitions to the HKN and the lounge (hall faces), the downstand over the landing with the school's name
  for (const [z, n] of [[HB0 + 0.1, 1], [HB1 - 0.1, -1]]) Q('white', 'z', z, CX1, XF, E, HCE, n);
  hit(CX1, HB0 - 0.1, XF, HB0 + 0.1, 0, HCE); hit(CX1, HB1 - 0.1, XF, HB1 + 0.1, 0, HCE);
  Q('white', 'x', CX1, HB0, HB1, CCE, HCE, 1);
  Q('white', 'y', CCE, CX1 - 0.25, CX1, HB0, HB1, -1);
  SG('x', CX1 + 0.01, HB0 + 0.55, HB1 - 0.55, 6.5, 7.04, 1, S.down);
  // hall ceiling: white coffers between deep beams, three drum pendants
  Q('white', 'y', HCE, CX1, XF, HB0, HB1, -1);
  for (const x of [48.3, 51.0, 53.7]) fx(x - 0.15, HCE - 0.45, HB0, x + 0.15, HCE, HB1, 'white');
  for (const z of [32.17, 34.7, 37.23]) fx(CX1, HCE - 0.35, z - 0.12, XF, HCE, z + 0.12, 'white');
  for (const [x, z] of [[52.4, 33.0], [52.4, 36.4], [49.6, 34.7]]) {
    CY('vc', x, z, 0.62, 7.3, 7.7, 20, c3(0xd8d4cc), { bottom: false });
    Q('light', 'y', 7.31, x - 0.42, x + 0.42, z - 0.42, z + 0.42, -1);
    beam('vcS', [x, 7.7, z], [x, HCE - 0.45, z], 0.015, STEEL);
  }

  yield;
  // ---------------------------------------------------------------- corridor (6, 1.2): white walls, grey base, tile ceiling with LED slots
  // far (lab) side, a 41.6: lab glass, the wing lettering pier, a lit display case, a TV and a wood door; the platform opening
  { const holes = [[LBZ0, F1 + 0.9, LBZ1, F1 + 2.75], [33.6, F1 + 0.8, 36.0, F1 + 2.4], [38.4, F1, 39.4, F1 + 2.3]];
    WR('white', 'x', CX0, CZ0, PZ0, F1, CCE, holes, 1);
    WR('white', 'x', CX0, PZ1, CZ1, F1, CCE, [], 1);
    Q('vc', 'x', CX0 + 0.005, CZ0, PZ0, F1, F1 + 0.1, 1, GBASE); Q('vc', 'x', CX0 + 0.005, PZ1, CZ1, F1, F1 + 0.1, 1, GBASE);
    // lab window: aluminium frame and mullions
    Q('glass', 'x', CX0, LBZ0, LBZ1, F1 + 0.9, F1 + 2.75, 1);
    for (const [y0, y1] of [[F1 + 0.86, F1 + 0.94], [F1 + 2.71, F1 + 2.79]]) fx(CX0 - 0.03, y0, LBZ0, CX0 + 0.04, y1, LBZ1, 'vcS', ALU);
    for (let z = LBZ0; z <= LBZ1 + 0.01; z += (LBZ1 - LBZ0) / 6) fx(CX0 - 0.03, F1 + 0.9, z - 0.035, CX0 + 0.04, F1 + 2.75, z + 0.035, 'vcS', ALU);
    SG('x', CX0 + 0.012, 29.6, 33.4, F1 + 1.35, F1 + 2.3, 1, S.wing);
    // display case: white recess, glass front, glass shelves with meters, lit from the head
    Q('white', 'x', 41.0, 33.6, 36.0, F1 + 0.8, F1 + 2.4, 1);
    for (const [z, n] of [[33.6, 1], [36.0, -1]]) Q('white', 'z', z, 41.0, CX0, F1 + 0.8, F1 + 2.4, n);
    Q('white', 'y', F1 + 0.8, 41.0, CX0, 33.6, 36.0, 1); Q('light', 'y', F1 + 2.39, 41.05, 41.5, 33.7, 35.9, -1);
    Q('glass', 'x', CX0 - 0.01, 33.6, 36.0, F1 + 0.8, F1 + 2.4, 1);
    for (const y of [F1 + 1.3, F1 + 1.8]) fx(41.02, y - 0.01, 33.62, 41.55, y, 35.98, 'vcS', c3(0xcfe3e0));
    for (const [y, zs] of [[F1 + 0.8, [33.95, 34.8, 35.6]], [F1 + 1.3, [34.2, 35.3]], [F1 + 1.8, [34.0, 34.75, 35.5]]]) for (const z of zs) {
      fx(41.15, y, z - 0.16, 41.4, y + 0.32, z + 0.16, 'vc', c3(0x2a2420)); SG('x', 41.402, z - 0.14, z + 0.14, y + 0.03, y + 0.3, 1, S.meter);
    }
    // TV and the wood door
    fx(CX0, F1 + 1.35, 36.45, CX0 + 0.06, F1 + 2.2, 37.95, 'vc', BLK); SG('x', CX0 + 0.062, 36.5, 37.9, F1 + 1.38, F1 + 2.17, 1, S.tv);
    Q('oak', 'x', CX0 - 0.04, 38.4, 39.4, F1, F1 + 2.3, 1, RWOOD);
    for (const [z0, z1, y0, y1] of [[38.33, 38.4, F1, F1 + 2.37], [39.4, 39.47, F1, F1 + 2.37], [38.33, 39.47, F1 + 2.3, F1 + 2.37]]) fx(CX0 - 0.05, y0, z0, CX0 + 0.03, y1, z1, 'vcS', ALU);
    beam('vcS', [CX0 + 0.06, F1 + 1.0, 39.25], [CX0 + 0.06, F1 + 1.0, 39.05], 0.025, STEEL);
    SG('x', CX0 + 0.01, 39.55, 40.15, F1 + 1.45, F1 + 1.6, 1, S.room);
  }
  // street side, a 45.6: walls at the ends, the HKN header (corridor face); the far ends: teal wall with a red-wood door (6), exit
  for (const [z0, z1] of [[CZ0, KB0], [LB1, CZ1]]) { Q('white', 'x', CX1, z0, z1, F1, CCE, -1); Q('vc', 'x', CX1 - 0.005, z0, z1, F1, F1 + 0.1, -1, GBASE); }
  Q('white', 'x', CX1 - 0.05, KB0, HB0, HG, CCE, -1);
  WR('vc', 'z', CZ0, CX0, CX1, F1, CCE, [[42.6, F1, 43.6, F1 + 2.3], [43.75, F1 + 0.1, 44.2, F1 + 2.3]], 1, TEAL);
  Q('oak', 'z', CZ0 + 0.04, 42.6, 43.6, F1, F1 + 2.3, 1, RWOOD); Q('glass', 'z', CZ0 + 0.03, 43.75, 44.2, F1 + 0.1, F1 + 2.3, 1);
  for (const [x0, x1, y0, y1] of [[42.53, 42.6, F1, F1 + 2.37], [43.6, 43.75, F1, F1 + 2.37], [44.2, 44.27, F1, F1 + 2.37], [42.53, 44.27, F1 + 2.3, F1 + 2.37]]) fx(x0, y0, CZ0, x1, y1, CZ0 + 0.06, 'vcS', ALU);
  beam('vcS', [43.45, F1 + 1.0, CZ0 + 0.1], [43.25, F1 + 1.0, CZ0 + 0.1], 0.025, STEEL);
  WR('white', 'z', CZ1, CX0, CX1, F1, CCE, [[43.0, F1, 44.2, F1 + 2.3]], -1);
  Q('vc', 'z', CZ1 - 0.04, 43.0, 44.2, F1, F1 + 2.3, -1, c3(0x8a8e94));
  beam('vcS', [43.2, F1 + 1.0, CZ1 - 0.1], [44.0, F1 + 1.0, CZ1 - 0.1], 0.04, STEEL);
  SG('z', CZ1 - 0.012, 43.3, 43.9, F1 + 2.45, F1 + 2.75, -1, S.exit);
  for (const [z, n] of [[CZ0 + 0.005, 1], [CZ1 - 0.005, -1]]) Q('vc', 'z', z, CX0, CX1, F1, F1 + 0.1, n, GBASE);
  // tile ceiling with a linear LED slot down the middle (the hall's landing reads through, the collab platform has its own)
  Q('ceil', 'y', CCE, CX0, CX1, CZ0, CZ1, -1);
  for (let z = CZ0 + 1.2; z < CZ1 - 1; z += 3.6) Q('light', 'y', CCE - 0.005, 43.54, 43.66, z, z + 2.4, -1);
  for (const z of [16.5, 22, 27.5, 41.0, 51.0]) dl(42.4, z, CCE - 0.005, 0.08);

  yield;
  // ---------------------------------------------------------------- lounge (8, 9, 7): blue walls, black deck, the gold cloud
  Q('vc', 'z', LB1, CX1, XF, F1, LCE, -1, BLUEW); Q('vc', 'z', LB1 - 0.005, CX1, XF, F1, F1 + 0.1, -1, GBASE);
  Q('vc', 'z', HB1 + 0.1, CX1, XF, F1, LCE, 1, BLUEW); Q('vc', 'z', HB1 + 0.105, CX1, XF, F1, F1 + 0.1, 1, GBASE);
  // tile strip over the LVT, white downstand, black deck with joists and ducts
  Q('ceil', 'y', CCE, CX1, 47.6, HB1, LB1, -1);
  Q('white', 'x', 47.6, HB1, LB1, CCE, LCE, 1);
  Q('vc', 'y', LCE, 47.6, XF, HB1, LB1, -1, BLK);
  for (let z = HB1 + 1.0; z < LB1; z += 1.5) fx(47.6, LCE - 0.3, z - 0.05, XF, LCE, z + 0.05, 'vc', BLK);
  CYZ('vc', 49.2, LCE - 0.55, HB1, LB1, 0.32, 10, c3(0x1c1d20)); CYZ('vc', 54.8, LCE - 0.45, HB1, LB1, 0.2, 8, c3(0x1c1d20));
  for (let z = HB1 + 1.6; z < LB1; z += 3.0) beam('vcS', [49.2, LCE - 0.88, z], [51.4, LCE - 0.88, z], 0.05, c3(0x202124));
  Q('light', 'y', CCE - 0.005, 46.05, 46.2, HB1 + 0.6, LB1 - 0.6, -1);
  // the cloud: ~20 folded gold panels (a four-facet fold each), at 5.6..6.5 over a 48..55, b 41..51
  { const R = rng(160);
    for (let i = 0; i < 20; i++) {
      const cx = 48.4 + R() * 6.4, cz = 41.2 + R() * 9.8, y = 5.65 + R() * 0.75, s = 0.75 + R() * 0.5, ry = R() * Math.PI, f = 0.18 + R() * 0.14;
      const P = (lx, lz, dy) => { const p = L(cx, cz, ry, lx, lz); return [p[0], y + dy, p[1]]; };
      const c = P(0, 0, f), q = [P(-s, 0, 0.12 * (R() - 0.5)), P(0, -s * 0.7, -f * 0.4), P(s, 0, 0.12 * (R() - 0.5)), P(0, s * 0.7, -f * 0.4)];
      // each facet faces down; shade it by which side it turns to (the windows, +x), alternating so the fold reads
      for (let k = 0; k < 4; k++) {
        const a = q[k], b = q[(k + 1) % 4];
        let n = crs(sub(a, c), sub(b, c)); if (n[1] > 0) n = [-n[0], -n[1], -n[2]];
        const h = Math.hypot(n[0], n[2]) || 1, t = Math.min(1, Math.max(0, 0.5 + 0.4 * (n[0] * 0.85 + n[2] * 0.53) / h + (k % 2 ? -0.22 : 0.22)));
        TN('gold', c, a, b, n, [FOLD0[0] + (FOLD1[0] - FOLD0[0]) * t, FOLD0[1] + (FOLD1[1] - FOLD0[1]) * t, FOLD0[2] + (FOLD1[2] - FOLD0[2]) * t]);
      }
      if (!dry) beam('vcS', [cx, y + f, cz], [cx, LCE - 0.3, cz], 0.008, BLK);
    }
    // black cylinder cans among the panels (8)
    for (const [x, z, y] of [[49.0, 42.0, 5.9], [50.6, 45.6, 6.1], [52.2, 42.8, 5.8], [53.6, 46.4, 6.0], [50.0, 49.4, 5.85], [52.4, 50.4, 6.05], [54.6, 43.4, 6.15], [48.6, 46.8, 6.2], [54.2, 49.6, 5.9]]) {
      CY('vc', x, z, 0.12, y, y + 0.55, 10, BLK); dl(x, z, y - 0.002, 0.1); beam('vcS', [x, y + 0.55, z], [x, LCE - 0.3, z], 0.012, BLK);
    }
  }
  // the framed cartoon and the room plate on the end wall, the plate between the windows
  SG('z', LB1 - 0.012, 50.4, 51.4, F1 + 1.2, F1 + 2.2, -1, S.cart);
  SG('x', XF - 0.012, 46.15, 46.85, F1 + 1.35, F1 + 1.53, -1, S.room);

  // furniture
  /** box in a local frame P(lx, y, lz), its top leaning toward +lz by `tilt` rad */
  const tbox = (P, lx, ly, lz, sx, sy, sz, tilt, col) => {
    if (dry) return;
    const t = Math.tan(tilt), V = (a, b, c) => P(lx + (a * sx) / 2, ly + (b * sy) / 2, lz + (c * sz) / 2 + ((b * sy) / 2) * t), o = P(lx, ly, lz);
    for (const f of [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]],
      [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]]) {
      const v = f.map((s) => V(...s)), m = [0, 1, 2].map((i) => (v[0][i] + v[2][i]) / 2 - o[i]);
      QN('fab', v[0], v[1], v[2], v[3], m, col);
    }
  };
  const bchair = (x, z, ry, cush = CUSH) => { // blue tube-frame armchair with grey cushions (8)
    const P = (lx, y, lz) => { const p = L(x, z, ry, lx, lz); return [p[0], F1 + y, p[1]]; };
    for (const sx of [-0.34, 0.34]) { beam('vcS', P(sx, 0, -0.3), P(sx, 0.62, -0.3), 0.035, COBALT); beam('vcS', P(sx, 0.62, -0.3), P(sx, 0.64, 0.3), 0.035, COBALT); beam('vcS', P(sx, 0.64, 0.3), P(sx, 0, 0.34), 0.035, COBALT); }
    beam('vcS', P(-0.34, 0.04, 0.32), P(0.34, 0.04, 0.32), 0.03, COBALT);
    // a darker deck and backboard; an inset seat cushion and two back cushions split by a seam, leaning back ~10 deg
    const dk = [cush[0] * 0.62, cush[1] * 0.62, cush[2] * 0.64];
    { const c = L(x, z, ry, 0, -0.02); rb(c[0], F1 + 0.39, c[1], 0.64, 0.07, 0.6, ry, 'fab', dk); }
    { const c = L(x, z, ry, 0, -0.04); rb(c[0], F1 + 0.47, c[1], 0.58, 0.1, 0.54, ry, 'fab', cush); }
    tbox(P, 0, 0.71, 0.31, 0.64, 0.5, 0.04, 0.17, dk);
    for (const lx of [-0.151, 0.151]) tbox(P, lx, 0.73, 0.235, 0.29, 0.42, 0.1, 0.17, cush);
    hitR(x, z, 0.74, 0.72, ry, F1, F1 + 0.95);
  };
  const wtable = (x, z, w, d, r = 0.32) => { // white top on a black post and a blue disc base (8)
    fx(x - w / 2, F1 + 0.71, z - d / 2, x + w / 2, F1 + 0.75, z + d / 2, 'vc', W1);
    CY('vcS', x, z, 0.04, F1, F1 + 0.71, 8, BLK, { top: false }); CY('vcS', x, z, r, F1, F1 + 0.03, 20, COBALT);
    hit(x - w / 2, z - d / 2, x + w / 2, z + d / 2, F1, F1 + 0.75);
  };
  const stool = (x, z, ry, col = WOVEN, y0 = F1, h = 0.66) => { // woven bucket stool on black legs (8)
    CY('fab', x, z, 0.2, y0 + h, y0 + h + 0.08, 12, col);
    { const b = L(x, z, ry, 0, 0.17); rb(b[0], y0 + h + 0.22, b[1], 0.36, 0.28, 0.05, ry, 'fab', col); }
    for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) { const a = L(x, z, ry, lx * 1.2, lz * 1.2), b = L(x, z, ry, lx * 0.8, lz * 0.8); beam('vcS', [a[0], y0, a[1]], [b[0], y0 + h, b[1]], 0.022, BLK); }
    hitP(ring(x, z, 0.24, 8), y0, y0 + h + 0.36);
  };
  const hightop = (x, z0, z1) => { // pale oak top on oak slab ends (8), stools both sides
    fx(x - 0.42, F1 + 1.0, z0, x + 0.42, F1 + 1.05, z1, 'oak');
    for (const z of [z0 + 0.03, z1 - 0.03]) fx(x - 0.4, F1, z - 0.03, x + 0.4, F1 + 1.0, z + 0.03, 'oak');
    hit(x - 0.42, z0, x + 0.42, z1, F1, F1 + 1.05);
    for (let z = z0 + 0.45; z < z1 - 0.2; z += 0.75) { stool(x - 0.68, z, face(1, 0)); stool(x + 0.68, z, face(-1, 0)); }
  };
  // tan leather U sectional under the windows (8): seat cushions with seams, back cushions, returns
  { const y = F1, x0 = 55.3, x1 = XF - 0.05, z0 = 42.0, z1 = 49.6;
    fx(x0, y, z0, x1, y + 0.3, z1, 'leath', c3(0x7a4c28));
    for (let z = z0 + 0.9; z < z1 - 0.85; z += 0.95) fx(x0 + 0.02, y + 0.3, z + 0.015, x1 - 0.3, y + 0.44, z + 0.935, 'leath', TAN);
    for (let z = z0 + 0.9; z < z1 - 0.85; z += 0.95) fx(x1 - 0.3, y + 0.3, z + 0.015, x1 - 0.06, y + 0.82, z + 0.935, 'leath', TAN);
    for (const [za, zb] of [[z0, z0 + 0.88], [z1 - 0.88, z1]]) {
      fx(54.2, y, za, x0, y + 0.3, zb, 'leath', c3(0x7a4c28));
      fx(54.22, y + 0.3, za + 0.02, x1 - 0.3, y + 0.44, zb - 0.02, 'leath', TAN);
      const zw = za === z0 ? [z0, z0 + 0.24] : [z1 - 0.24, z1];
      fx(54.2, y + 0.3, zw[0], x1, y + 0.8, zw[1], 'leath', TAN);
      hit(54.2, za, x1, zb, y, y + 0.82);
    }
    hit(x0, z0, x1, z1, y, y + 0.82);
  }
  wtable(53.4, 45.8, 1.2, 0.75);
  bchair(52.2, 44.6, face(1, 0.6)); bchair(52.2, 47.0, face(1, -0.6));
  wtable(50.0, 43.4, 1.1, 0.7); bchair(50.0, 42.25, face(0, 1), CUSH2); bchair(48.8, 43.6, face(1, 0)); bchair(51.2, 43.6, face(-1, 0), CUSH2);
  wtable(50.2, 47.6, 1.1, 0.7); bchair(50.2, 46.45, face(0, 1)); bchair(49.0, 47.8, face(1, 0), CUSH2);
  hightop(49.7, 50.4, 52.9); hightop(52.4, 50.4, 52.9);

  yield;
  // ---------------------------------------------------------------- HKN hub (11, Header12)
  Q('white', 'z', KB0, CX1, XF, F1, KCE, 1); Q('vc', 'z', KB0 + 0.005, CX1, XF, F1, F1 + 0.1, 1, GBASE);
  Q('white', 'z', HB0 - 0.1, CX1, XF, F1, KCE, -1); Q('vc', 'z', HB0 - 0.105, CX1, XF, F1, F1 + 0.1, -1, GBASE);
  Q('ceil', 'y', KCE, CX1, XF, KB0, HB0, -1);
  for (const x of [48.6, 52.8]) Q('light', 'y', KCE - 0.005, x - 0.06, x + 0.06, KB0 + 0.8, HB0 - 0.8, -1);
  // glass front on the corridor with aluminium framing, the open red-wood door, the plaques frieze on the header (inside)
  { const DZa = 28.3, DZb = 29.3;
    Q('glass', 'x', CX1, KB0, DZa, F1 + 0.12, HG, 1); Q('glass', 'x', CX1, DZb, HB0, F1 + 0.12, HG, 1);
    for (const z of [KB0 + 0.04, 18.6, 21.1, 23.6, 26.1, DZa, DZb, HB0 - 0.04]) fx(CX1 - 0.04, F1, z - 0.035, CX1 + 0.04, HG, z + 0.035, 'vcS', ALU);
    fx(CX1 - 0.04, F1, KB0, CX1 + 0.04, F1 + 0.12, DZa, 'vcS', ALU); fx(CX1 - 0.04, F1, DZb, CX1 + 0.04, F1 + 0.12, HB0, 'vcS', ALU);
    fx(CX1 - 0.04, HG - 0.06, KB0, CX1 + 0.04, HG + 0.02, HB0, 'vcS', ALU);
    Q('white', 'x', CX1 + 0.05, KB0, HB0, HG, KCE, 1);
    Q('white', 'y', HG, CX1 - 0.05, CX1 + 0.05, KB0, HB0, -1);
    for (let z = KB0 + 0.35; z < HB0 - 0.5; z += 0.62) SG('x', CX1 + 0.055, z, z + 0.46, 5.8, 6.32, 1, S.hkn);
    for (let x = CX1 + 0.5; x < XF - 0.5; x += 0.62) SG('z', KB0 + 0.012, x, x + 0.46, 5.8, 6.32, 1, S.hkn);
    // door: swung 90 degrees into the room against z 29.3
    Q('oak', 'z', DZb - 0.03, CX1 + 0.06, CX1 + 1.0, F1, F1 + 2.3, -1, RWOOD); Q('oak', 'z', DZb + 0.01, CX1 + 0.06, CX1 + 1.0, F1, F1 + 2.3, 1, RWOOD);
    Q('glass', 'z', DZb - 0.035, CX1 + 0.5, CX1 + 0.7, F1 + 0.9, F1 + 2.0, -1);
    beam('vcS', [CX1 + 0.85, F1 + 1.0, DZb - 0.1], [CX1 + 0.85, F1 + 1.0, DZb - 0.03], 0.025, STEEL);
    hit(CX1 + 0.04, DZb - 0.04, CX1 + 1.02, DZb + 0.02, F1, F1 + 2.3);
    hit(CX1 - 0.05, KB0, CX1 + 0.05, DZa, F1, KCE); hit(CX1 - 0.05, DZb, CX1 + 0.05, HB0, F1, KCE);
    hit(CX1 - 0.05, DZa, CX1 + 0.05, DZb, F1 + 2.3, KCE, fl);
    Q('white', 'y', F1 + 2.3, CX1 - 0.05, CX1 + 0.05, DZa, DZb, -1); Q('white', 'x', CX1 + 0.05, DZa, DZb, F1 + 2.3, HG, 1); Q('white', 'x', CX1 - 0.05, DZa, DZb, F1 + 2.3, HG, -1);
    SG('x', CX1 - 0.06, 26.5, 28.1, F1 + 2.45, F1 + 2.85, -1, S.hkns);
    // gold pennant strings across the glass (11)
    for (let z = KB0 + 0.3; z < DZa - 0.2; z += 0.34) {
      for (const sn of [1, -1]) TN('vc', [CX1 + 0.18, 5.25, z], [CX1 + 0.18, 5.25, z + 0.24], [CX1 + 0.18, 4.98, z + 0.12], [sn, 0, 0], GOLD);
    }
    beam('vcS', [CX1 + 0.18, 5.26, KB0 + 0.1], [CX1 + 0.18, 5.26, DZa - 0.1], 0.008, BLK);
  }
  // white counters on black posts along the glass and the end wall, white stools (11)
  { const ct = (x0, z0, x1, z1) => { fx(x0, F1 + 1.0, z0, x1, F1 + 1.05, z1, 'vc', W1); hit(x0, z0, x1, z1, F1 + 0.95, F1 + 1.05); };
    ct(CX1 + 0.15, 17.0, CX1 + 0.8, 27.6); ct(CX1 + 0.8, KB0 + 0.15, 50.4, KB0 + 0.8);
    for (const z of [17.4, 20.0, 22.6, 25.2, 27.3]) { CY('vcS', CX1 + 0.45, z, 0.045, F1, F1 + 1.0, 8, BLK, { top: false }); hitP(ring(CX1 + 0.45, z, 0.06, 6), F1, F1 + 1.0); }
    for (const x of [47.6, 50.0]) { CY('vcS', x, KB0 + 0.47, 0.045, F1, F1 + 1.0, 8, BLK, { top: false }); hitP(ring(x, KB0 + 0.47, 0.06, 6), F1, F1 + 1.0); }
    for (const z of [17.8, 19.0, 20.6, 21.8, 23.4, 24.6, 26.2]) stool(CX1 + 1.15, z, face(-1, 0), W1, F1, 0.7);
    for (const x of [47.2, 48.4, 49.6]) stool(x, KB0 + 1.15, face(0, -1), W1, F1, 0.7);
  }
  // the LOUNGE OPEN table: pale oak top and side on a white slab end, the sticker and a chess board (11)
  { const x0 = 49.0, x1 = 50.7, z0 = 21.4, z1 = 22.2;
    fx(x0, F1 + 0.98, z0, x1, F1 + 1.03, z1, 'oak'); fx(x0, F1, z0, x0 + 0.05, F1 + 0.98, z1, 'oak'); fx(x1 - 0.06, F1, z0, x1, F1 + 0.98, z1, 'vc', W1);
    fx(x0, F1 + 0.1, z0 + 0.38, x1, F1 + 0.98, z0 + 0.42, 'oak');
    SGY(x1 - 0.5, z0 + 0.15, x1 - 0.1, z0 + 0.65, F1 + 1.032, S.stk); SGY(x0 + 0.2, z0 + 0.25, x0 + 0.55, z0 + 0.6, F1 + 1.032, S.chess);
    hit(x0, z0, x1, z1, F1, F1 + 1.03);
    stool(x0 + 0.5, z0 - 0.45, face(0, 1), W1, F1, 0.7); stool(x1 - 0.4, z1 + 0.45, face(0, -1), W1, F1, 0.7);
  }
  // sofa against the hall partition, round tables by the windows, the TV on the end wall
  { const y = F1; fx(50.6, y, 28.6, 53.4, y + 0.42, HB0 - 0.12, 'fab', c3(0x5a6070)); fx(50.6, y + 0.42, HB0 - 0.36, 53.4, y + 0.85, HB0 - 0.12, 'fab', c3(0x5a6070));
    for (const x of [50.6, 53.2]) fx(x, y, 28.6, x + 0.2, y + 0.62, HB0 - 0.12, 'fab', c3(0x4c5262));
    hit(50.6, 28.6, 53.4, HB0 - 0.1, y, y + 0.85);
    for (const [x, z] of [[54.4, 19.4], [54.4, 25.6]]) { CY('oak', x, z, 0.55, y + 0.72, y + 0.75, 18); CY('vcS', x, z, 0.04, y, y + 0.72, 8, W1, { top: false }); CY('vcS', x, z, 0.3, y, y + 0.02, 12, W1); hitP(ring(x, z, 0.55, 10), y, y + 0.75);
      for (const a of [0.6, 2.2, 3.8, 5.4]) { const cx = x + Math.cos(a) * 0.85, cz = z + Math.sin(a) * 0.85; stool(cx, cz, face(x - cx, z - cz), W1, y, 0.45); } }
    fx(51.0, F1 + 1.4, KB0, 52.7, F1 + 2.35, KB0 + 0.06, 'vc', BLK); SG('z', KB0 + 0.062, 51.05, 52.65, F1 + 1.44, F1 + 2.31, 1, S.htv);
  }

  yield;
  // ---------------------------------------------------------------- collaboration platform (8, 3): steps, half-walls, green wall
  Q('carp', 'y', UP, PX0, CX0, PZ0, PZ1, 1, GRNC); Q('carp', 'y', UP, CX0, 42.0, SP0, SP1, 1, GRNC);
  hit(PX0, PZ0, CX0, PZ1, F1 - 0.3, UP, fl); hit(CX0 - 0.01, SP0, 42.0, SP1, F1, UP, fl);
  for (const [x0, x1, t] of [[42.4, 42.8, F1 + 0.16], [42.0, 42.4, F1 + 0.32]]) {
    Q('terr', 'y', t, x0, x1, SP0, SP1, 1, GTER); Q('terr', 'x', x1, SP0, SP1, t - 0.16, t, 1, DTER);
    fx(x1 - 0.05, t - 0.012, SP0, x1 + 0.006, t + 0.004, SP1, 'vcS', STEEL);
    hit(x0, SP0, x1, SP1, F1 - 0.1, t, fl);
  }
  Q('terr', 'x', 42.0, SP0, SP1, UP - 0.16, UP, 1, DTER); fx(41.95, UP - 0.012, SP0, 42.006, UP + 0.004, SP1, 'vcS', STEEL);
  // half-walls (white, to 1.0 above the platform) with steel rails on their corridor faces, returns flanking the steps
  { const HT = UP + 1.0;
    for (const [z0, z1] of [[PZ0, SP0 - 0.2], [SP1 + 0.2, PZ1]]) { fx(41.4, F1, z0, CX0, HT, z1, 'white'); hit(41.4, z0, CX0, z1, F1, HT); beam('vcS', [CX0 + 0.08, F1 + 0.95, z0 + 0.1], [CX0 + 0.08, F1 + 0.95, z1 - 0.1], 0.04, STEEL); }
    for (const [z0, z1] of [[SP0 - 0.2, SP0], [SP1, SP1 + 0.2]]) {
      fx(41.4, F1, z0, 42.85, HT, z1, 'white'); hit(41.4, z0, 42.85, z1, F1, HT);
      const zr = z0 === SP0 - 0.2 ? SP0 + 0.07 : SP1 - 0.07;
      beam('vcS', [42.95, F1 + 0.9, zr], [41.7, UP + 0.9, zr], 0.04, STEEL);
      beam('vcS', [42.85, F1 + 0.9, zr], [42.85, F1 + 0.9, z0 === SP0 - 0.2 ? SP0 : SP1], 0.02, STEEL);
    }
  }
  Q('vc', 'x', PX0, PZ0, PZ1, UP, PCE, 1, GRNW);
  Q('white', 'z', PZ0, PX0, CX0, F1, PCE, 1); Q('white', 'z', PZ1, PX0, CX0, F1, PCE, -1);
  for (const [z, n] of [[PZ0 + 0.005, 1], [PZ1 - 0.005, -1]]) Q('vc', 'z', z, PX0, CX0, UP, UP + 0.1, n, GBASE);
  Q('white', 'x', CX0, PZ0, PZ1, CCE, PCE, -1);
  // white exposed deck, ducts, black cans
  Q('white', 'y', PCE, PX0, CX0, PZ0, PZ1, -1);
  CYZ('vc', 36.0, PCE - 0.45, PZ0, PZ1, 0.3, 10, c3(0xe4e4e0)); CYZ('vc', 39.6, PCE - 0.35, PZ0, PZ1, 0.18, 8, c3(0xe4e4e0));
  for (let z = PZ0 + 1.2; z < PZ1; z += 1.8) fx(PX0, PCE - 0.25, z - 0.05, CX0, PCE, z + 0.05, 'white');
  for (const [x, z] of [[34.6, 44.4], [37.6, 44.4], [34.6, 48.2], [37.6, 48.2], [34.6, 52.0], [37.6, 52.0], [40.2, 46.8], [40.2, 51.4]]) { CY('vc', x, z, 0.11, 5.75, 6.3, 10, BLK); dl(x, z, 5.748, 0.09); beam('vcS', [x, 6.3, z], [x, PCE - 0.25, z], 0.012, BLK); }
  // whiteboard and TV on the green wall
  fx(PX0, UP + 0.85, 44.0, PX0 + 0.03, UP + 2.05, 46.4, 'vcS', ALU); SG('x', PX0 + 0.032, 44.04, 46.36, UP + 0.89, UP + 2.01, 1, S.wb);
  fx(PX0, UP + 1.0, 49.4, PX0 + 0.06, UP + 1.85, 50.9, 'vc', BLK); SG('x', PX0 + 0.062, 49.44, 50.86, UP + 1.03, UP + 1.82, 1, S.tv);
  // round oak tables on white wire bases with blue shell chairs (3), a high table along the end wall
  { const shell = (x, z, ry) => {
      rb(x, UP + 0.45, z, 0.46, 0.04, 0.44, ry, 'vc', SHELL);
      const bk = L(x, z, ry, 0, 0.22); rb(bk[0], UP + 0.7, bk[1], 0.46, 0.44, 0.04, ry, 'vc', SHELL);
      for (const [lx, lz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) { const a = L(x, z, ry, lx * 1.15, lz * 1.15), b = L(x, z, ry, lx * 0.8, lz * 0.8); beam('vcS', [a[0], UP, a[1]], [b[0], UP + 0.43, b[1]], 0.025, W1); }
      hitR(x, z, 0.48, 0.48, ry, UP, UP + 0.92);
    };
    const rtable = (x, z, n = 4, a0 = Math.PI / 4) => {
      CY('oak', x, z, 0.6, UP + 0.72, UP + 0.75, 20);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.3; beam('vcS', [x + Math.cos(a) * 0.32, UP, z + Math.sin(a) * 0.32], [x, UP + 0.72, z], 0.02, W1); }
      hitP(ring(x, z, 0.6, 10), UP, UP + 0.75);
      for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2, cx = x + Math.cos(a) * 0.88, cz = z + Math.sin(a) * 0.88; shell(cx, cz, face(x - cx, z - cz)); }
    };
    rtable(36.0, 45.4); rtable(38.8, 49.6); rtable(35.6, 51.4, 3, Math.PI / 2);
    fx(34.0, UP + 1.0, PZ1 - 0.75, 37.4, UP + 1.04, PZ1 - 0.15, 'oak'); hit(34.0, PZ1 - 0.75, 37.4, PZ1 - 0.15, UP, UP + 1.04);
    for (const x of [34.1, 37.25]) fx(x, UP, PZ1 - 0.72, x + 0.05, UP + 1.0, PZ1 - 0.18, 'vc', W1);
    for (const x of [34.6, 35.7, 36.8]) stool(x, PZ1 - 1.15, face(0, 1), WOVEN, UP, 0.66);
    CY('vc', 40.6, 43.2, 0.28, UP, UP + 0.5, 12, MAT); fx(40.4, UP + 0.5, 43.0, 40.8, UP + 1.6, 43.4, 'fab', PLANT); hitP(ring(40.6, 43.2, 0.3, 8), UP, UP + 1.6);
  }

  yield;
  // ---------------------------------------------------------------- lab (seen through the corridor glass, not walkable)
  Q('vc', 'y', F1, LBX0, CX0, LBZ0, LBZ1, 1, LABF);
  Q('white', 'x', LBX0, LBZ0, LBZ1, F1, PCE, 1); Q('white', 'z', LBZ0, LBX0, CX0, F1, PCE, 1); Q('white', 'z', LBZ1, LBX0, CX0, F1, PCE, -1);
  Q('white', 'y', PCE, LBX0, CX0, LBZ0, LBZ1, -1);
  for (const x of [34.5, 38.5]) Q('light', 'y', PCE - 0.005, x - 0.06, x + 0.06, LBZ0 + 0.6, LBZ1 - 0.6, -1);
  for (const x of [35.0, 38.6]) {
    fx(x - 0.4, F1 + 0.88, LBZ0 + 1.2, x + 0.4, F1 + 0.92, LBZ1 - 1.2, 'vc', W1);
    for (const z of [LBZ0 + 1.3, LBZ1 - 1.3]) fx(x - 0.36, F1, z - 0.04, x + 0.36, F1 + 0.88, z + 0.04, 'vcS', c3(0x9a9ea4));
    for (let z = LBZ0 + 2.0; z < LBZ1 - 1.6; z += 1.4) { fx(x + 0.1, F1 + 0.95, z - 0.27, x + 0.14, F1 + 1.3, z + 0.27, 'vc', BLK); SG('x', x + 0.142, z - 0.25, z + 0.25, F1 + 0.97, F1 + 1.28, 1, S.mon); beam('vcS', [x + 0.2, F1 + 0.92, z], [x + 0.2, F1 + 0.98, z], 0.04, DST); }
  }
  fx(36.55, F1, 22.7, 37.05, PCE, 23.2, 'vc', PURP);
  SG('x', LBX0 + 0.012, 21.5, 24.5, F1 + 1.2, F1 + 2.7, 1, S.post);

  yield;
  // ---------------------------------------------------------------- outside: the entrance steps and rails become solid (bhee.js draws them)
  // three 0.15 steps (bhee.js steps(): landing 1.5, run 0.35) over s cen(8)-1.7..cen(10)+1.7 (b = 69.4 - s), the four hand rails
  { const za = cen(10) - 1.7, zb = cen(8) + 1.7;
    for (let k = 0; k < 3; k++) hit(57.0, za, 57 + 1.5 + 0.35 * (2 - k), zb, -0.5, 0.15 * (k + 1), fl);
    for (const z of [cen(8) + 1.45, edg(9), edg(10), cen(10) - 1.45]) hit(58.25, z - 0.04, 59.75, z + 0.04, 0, 1.4); }
  // ---------------------------------------------------------------- lights (8), pools
  const lt = (x, y, z, i, d) => K.light(x, y, z, { intensity: i, distance: d, color: 0xffe2c0, decay: 1.6 });
  lt(52.0, 7.6, 34.7, 26, 18); // hall
  lt(43.6, 5.4, 21.5, 16, 14); lt(43.6, 5.4, 47.5, 16, 14); // corridor
  lt(50.4, 6.0, 43.6, 22, 14); lt(52.6, 6.0, 49.8, 20, 13); // lounge
  lt(51.0, 6.4, 22.9, 24, 15); // HKN
  lt(37.0, 6.0, 48.0, 20, 13); // collaboration platform
  lt(37.0, 5.8, 23.0, 14, 12); // lab
  for (const [x, z, r, i, y] of [[54.9, 34.7, 2.6, 0.12, E], [43.6, 21.5, 2.4, 0.12, F1], [43.6, 47.5, 2.4, 0.12, F1], [50.4, 43.6, 3.0, 0.1, F1], [52.6, 49.8, 2.8, 0.1, F1], [51.0, 22.9, 3.4, 0.12, F1], [37.0, 48.0, 3.0, 0.1, UP], [37.0, 23.0, 3.2, 0.12, F1]])
    K.lightPool(x, z, r, { y: y + 0.012, intensity: i });

  // ---------------------------------------------------------------- camera containment (4 m cells: the frame is yawed), nav
  const cells = (x0, x1, z0, z1, y0, y1, st = 4) => {
    const nx = Math.max(1, Math.round((x1 - x0) / st)), nz = Math.max(1, Math.round((z1 - z0) / st));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.interior({ x0: x0 + ((x1 - x0) * i) / nx, z0: z0 + ((z1 - z0) * j) / nz, x1: x0 + ((x1 - x0) * (i + 1)) / nx, z1: z0 + ((z1 - z0) * (j + 1)) / nz }, y0, y1);
  };
  cells(CX1, XF, HB0, HB1, 0, HCE);
  cells(CX0, CX1, CZ0, CZ1, 0, CCE);
  cells(CX1, XF, HB1, LB1, 0, LCE);
  cells(CX1, XF, KB0, HB0, 0, KCE);
  cells(PX0, CX0, PZ0, PZ1, 0, PCE);
  K.interior({ x0: XF, z0: DZ0, x1: 57.0, z1: DZ1 }, 0, DY);
  if (dry) {
    const nav = (ax, az, bx, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
    nav(62, DC[1], SX, DC[1], 1.6);
    nav(SX, DC[1], CX1 - 0.5, DC[1], 3.0);
    nav(43.6, CZ0 + 0.6, 43.6, CZ1 - 0.6, 2.0);
    nav(CX1 - 1.0, 46.5, 54.0, 46.5, 3.0);
    nav(43.4, 28.8, 48.0, 28.8, 0.9);
    nav(43.8, 46.75, 36.0, 46.75, 2.4);
  }
}
