// Max W & Maileen Brown Family Hall (BHEE): walk-in first floor behind the centre door on Northwestern Ave (team alt/academic-eng;
// bhee.js is ours too). Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): bheeInterior() runs
// plan() once on a DRY interior kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs
// plan() on a MESH-ONLY kit with the real materials, sliced (plan is a function*, yields between rooms; the kit's runPlan builds
// ~4 ms a frame) the first time the camera comes near; the canvases are painted one per slice in interior.warm. plan() is
// deterministic (seeded rng only).
// Frame: bhee.js's (a, b) frame = kit origin O, yaw ROT, so local x = a (metres NE, the front is a = 57) and local z = b (metres
// SE along the front); y above the mall grade (bhee.js is not terrain-aware).
// PLAN: Purdue FMS floor plan BHEE, floor 1 (read-only reference, not in the repo); plan -> module: a = 57 + 1.036 (y_plan - 62.6),
// b = 34.7 + 1.036 (x_plan - 37.35) (plan units = 0.009872 m, no rotation or mirror; k = 1.036 fits the plan's front to
// bhee.js's 64.2 m NE front). Rooms as the plan has them (docs/alt/academic-eng/interiors.md): stair hall 1S01 behind the three
// entrance bays (vestibule with a glazed inner screen; a central flight up to the first floor between cheeks, outer flights up to
// a front mid-landing and a central upper flight to a second-floor landing, outer flights down to the ground floor); corridor
// 1H01 along the NE wing (a 46.4..49.6) with lecture hall 129 (closed) behind it and courtyard windows; research studio 130 in
// front bays 11..18 (glazed to the corridor); 126 / 122 (closed, 126 seen through glass); cross corridor 1H02 to the NW wing; the
// HKN hub 138 (glass front on 1H02, door from the lounge); the undergraduate teaming lounge 141 (courtyard steel windows); steps
// up to a collaboration area (part of 1H08); a courtyard light well seen through the windows (backdrop, not walkable).
// Refs (reference/alt/bhee/interior/, sources.txt): MSKTD photos of the 2023-25 renovation: 8 / 9 / 7 (the teaming lounge: blue
// walls, black exposed deck with a cloud of folded gold panels and black cylinder cans, tile ceiling with a linear LED over the
// walkway, tan leather sectional under the steel windows, blue tube-frame armchairs, white tables on blue disc bases, pale oak
// high-tops with woven stools, charcoal carpet meeting grey wood-look LVT on a curve, a framed cartoon; grey terrazzo steps with
// steel nosings and white half-walls up to a raised collaboration area), 11 and Header12 (the HKN hub: glass front with a frieze
// of wood-framed chapter plaques and gold pennant strings, white counters on black posts with white stools, a pale oak "LOUNGE
// OPEN" table with a chess board, blue-grey herringbone carpet, a red-wood door), 6 / 1.2 (the undergraduate wing corridor: grey
// LVT, white walls, grey base, 2x2 tile ceiling with LED slots, aluminium-framed lab glazing, grey 3D letters EMMETT KILGORE
// UNDERGRADUATE WING, lit display cases), 3 (the teaming studio: green wall, white exposed ceiling and ducts, blue shell chairs,
// round oak tables on white wire bases). No occupant names: room-number plaques only.
import { CanvasTexture, Color, DoubleSide, LinearMipmapLinearFilter, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';

// bhee.js frame (same values; the lib does not import its module): P(a, b) = O + a V + b U, TH = 50.6 deg
const TH = (50.6 * Math.PI) / 180, O = [130, -168.3], ROT = Math.PI / 2 - TH;

// ---------------------------------------------------------------- plan (local x = a, z = b; FMS BHEE floor 1 through the transform above)
// levels: door sill / vestibule (E), first floor (F1), ground-floor landing (G: 7 risers of 0.18 down), the front mid-landing,
// the second-floor landing, the raised collaboration area (UPW: 4 risers of 0.16)
const E = 0.45, F1 = 3.05, G = E - 7 * 0.18, MID = 5.3, F2 = 7.6, UPW = F1 + 4 * 0.16;
// inner face of the NE facade, interior glass (bhee.js glass at 56.78), door leaves (56.7)
const XF = 56.4, XG = 56.77, XD = 56.7;
// bay edges of the NE front (bhee.js classical(): n 19, cp 2.6; b = 69.4 - s): hall 8..10, studio 130 11..18, 126 / 122 4..7
const BW = 64.2 / 19, cen = (i) => 69.4 - (2.6 + BW * (i + 0.5)), edg = (k) => 69.4 - (2.6 + BW * k);
const DC = [8, 9, 10].map(cen), DH = 0.95, DY = 3.35, DT = 3.0; // doorway centres, half width, head, transom bar
const SWIN = [11, 12, 13, 14, 15, 16, 17, 18].map(cen), BWIN = [4, 5, 6, 7].map(cen), WH2 = 0.86, WY0 = 4.25, WY1 = 7.0, EY0 = 6.4, EY1 = 9.1;
// the centre door's opening (b): the keyhole's gap in bhee.js's RING
const DZ0 = DC[1] - DH, DZ1 = DC[1] + DH;
// stair hall 1S01: side walls, vestibule screen, foot of the flights (entry landing edge), top of the flights (first-floor edge),
// central-flight lane, cheeks (0.18), the second-floor landing's back screen, ceilings (vestibule, mid-landing soffit, hall)
const HZ0 = 30.32, HZ1 = 39.08, VX = 54.98, LX0 = 53.15, SL = 49.97, CF0 = 32.62, CF1 = 36.78, CK = 0.18, F2X = 48.8;
const VCE = 3.65, MSO = 5.0, HCE = 10.6, TR = (LX0 - SL) / 11, GL = LX0 - 6 * TR; // tread 0.289, ground landing edge 51.42
// corridor 1H01; studio 130; cross corridor 1H02 and the HKN hub 138; lounge 141; collaboration area; south wall opening
const CX0 = 46.4, CX1 = 49.6, CW = 49.75, CZ0 = 12.0, CZ1 = 49.5, CCE = 6.05;
const SZ0 = 0.36, SZW = 30.17, SCE = 7.2;
const KZ = 13.0, YZ = 16.5, K2X0 = 30.48, KW = 30.63, K2X1 = 36.3, KCE = 6.95, HG = 5.65; // HG: HKN glass head
const LX = 20.0, LZ0 = 6.6, LDN = 9.6, LCE = 7.2, PX0 = 14.6, PZ0 = 4.6, PCE = 7.2, OP0 = 7.63, OP1 = 9.27, SX0 = 21.43, SX1 = 22.39;
// courtyard light well (visual only)
const WX0 = 19.0, WX1 = 46.1, WZ0 = 16.8, WZ1 = 27.0, WTOP = 7.0;

const c3 = (h) => new Color(h).toArray();
const WH = c3(0xeeeee8), W1 = c3(0xffffff), BLK = c3(0x141516), DST = c3(0x2e3034), STEEL = c3(0xbfc3c7), ALU = c3(0xd6d8da);
const BRASS = c3(0xc8a050), BLUEW = c3(0x3f6f8c), COBALT = c3(0x1f58a8), CUSH = c3(0xbcb8b0), CUSH2 = c3(0xe0dacb), TAN = c3(0xa86e3c);
const GBASE = c3(0x6a6c70), GTER = c3(0x8e9092), DTER = c3(0x5a5c60), BUFF = c3(0xf3ead8), CREAM = c3(0xe8e0cc), MAT = c3(0x3a3c40);
const GRNW = c3(0x3f8a4e), TEAL = c3(0x2a8a88), RWOOD = c3(0xb0603e), GOLD = c3(0xf0bf2c), WOVEN = c3(0xc9b48e);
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
/** horizontal cylinder along local x: axis at (y, z), x0..x1 (ducts) */
function hcylX(B, y, z, x0, x1, r, n, col) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    const p = (a, x) => [x, y + Math.sin(a) * r, z + Math.cos(a) * r];
    qn(B, p(a0, x0), p(a1, x0), p(a1, x1), p(a0, x1), [0, Math.sin(am), Math.cos(am)], [[a0 * r, x0], [a1 * r, x0], [a1 * r, x1], [a0 * r, x1]], col);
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
// room-number plaques (bottom row, 256 x 128 each)
const PLQ = ['130', '129', '126', '122', '136', '134', '140', '142'], PL = Object.fromEntries(PLQ.map((n, i) => [n, [i * 256, 896, i * 256 + 256, 1024]]));
const PLN = ['RESEARCH LAB', 'LECTURE HALL', 'LAB', 'OFFICE', 'OFFICE', 'OFFICE', 'WOMEN', 'MEN'];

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
// sign atlas: laid out in 2048 x 1024 px (rectangles in S), painted at half scale on a 1024 x 512 canvas (texture budget)
// painted in two warm slices (rows 0..384, then 384..1024 of the 2048 x 1024 layout) on one canvas, so neither passes ~4 ms
function signTop() {
  const R = rng(16);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const g = cv.getContext('2d');
  {
    g.scale(0.5, 0.5);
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
  }
  return cv;
}
function signTex() {
  const cv = tx(signTop), g = cv.getContext('2d');
  {
    const txt = (s, x, y, px, col, al = 'center', wt = 700, fam = 'Helvetica, Arial, sans-serif') => { g.fillStyle = col; g.font = `${wt} ${px}px ${fam}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    // whiteboard: an op-amp circuit and equations
    g.fillStyle = '#fbfbfa'; g.fillRect(0, 384, 512, 256); g.strokeStyle = '#2a4aa8'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(60, 470); g.lineTo(60, 560); g.lineTo(140, 515); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(20, 490); g.lineTo(60, 490); g.moveTo(20, 540); g.lineTo(60, 540); g.moveTo(140, 515); g.lineTo(190, 515); g.moveTo(170, 515); g.lineTo(170, 440); g.lineTo(40, 440); g.lineTo(40, 490); g.stroke();
    g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(80 + k * 12, 440 + (k % 2 ? -8 : 8)); g.stroke();
    g.fillStyle = '#1f1f22'; g.font = '26px "Comic Sans MS", "Marker Felt", cursive'; g.textAlign = 'left';
    g.fillText('Vout = -(Rf/Rin) Vin', 230, 450); g.fillText('V = I R', 230, 500); g.fillText('f = 1 / (2π R C)', 230, 550);
    g.strokeStyle = '#b8322a'; g.beginPath(); g.ellipse(330, 550, 110, 24, 0, 0, Math.PI * 2); g.stroke();
    // directory
    g.fillStyle = '#26282c'; g.fillRect(512, 384, 256, 256); txt('BHEE', 640, 414, 26, '#cfb991');
    [['1st', 'Undergraduate Wing'], ['1st', 'HKN Hub 138'], ['1st', 'Teaming Lounge 141'], ['1st', 'Research Lab 130'], ['1st', 'Lecture Hall 129'], ['2nd', 'Graduate Studios']].forEach(([f, n], k) => { txt(f, 540, 456 + k * 28, 16, '#cfb991', 'left'); txt(n, 584, 456 + k * 28, 16, '#ffffff', 'left', 400); });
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
    g.fillStyle = '#2b2d30'; g.fillRect(0, 768, 512, 128); txt('BHEE 141', 256, 808, 40, '#ffffff'); txt('UNDERGRADUATE TEAMING LOUNGE', 256, 856, 22, '#e0e0e0', 'center', 400);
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
    // room-number plaques: brushed grey, white number, label (no occupant names)
    PLQ.forEach((n, i) => { const x = i * 256; g.fillStyle = '#3a3d42'; g.fillRect(x, 896, 256, 128); g.fillStyle = '#cfb991'; g.fillRect(x, 896, 256, 6);
      txt(n, x + 128, 948, 52, '#ffffff'); txt(PLN[i], x + 128, 998, 20, '#d8d8d8', 'center', 400); });
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter;
  return t;
}
const TEXW = [terrTex, lvtTex, carpTex, herrTex, ceilTex, signTop, signTex];
const TEXC = new Map(), tx = (f) => { if (!TEXC.has(f)) TEXC.set(f, f()); return TEXC.get(f); };

// ---------------------------------------------------------------- materials (build only: no textures load before)
function materials() {
  const rep = (t, x, y = x) => { t.repeat.set(x, y); return t; };
  const terr = rep(tx(terrTex), 1 / 2.4), lvt = rep(tx(lvtTex), 1 / 2.4), carp = rep(tx(carpTex), 1 / 1.2), herr = rep(tx(herrTex), 1 / 2.4), ceil = rep(tx(ceilTex), 1 / 1.2), sign = tx(signTex);
  // the light well's brick: the LVT canvas again (shared source, no new texture), turned 90 deg so its staggered planks lie as
  // courses (38.4 px columns = 0.075 m), each plank cut to a 0.23 m brick, tinted red-brown by the material colour
  const brick = tx(lvtTex).clone(); brick.repeat.set(1, 0.5 / 0.23); brick.rotation = Math.PI / 2;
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
    brick: std({ map: brick, color: 0xb4624a, roughness: 0.9, emissive: 0x1c120c }),
    // the light well's sky: an emissive cap (the courtyard sits under bhee.js's 7 m infill)
    sky: new MeshStandardMaterial({ name: 'bhee_int_sky', color: 0xdfe8f2, emissive: 0xc8daee, emissiveIntensity: 1.1, roughness: 1 }),
  };
  for (const [k, m] of Object.entries(M)) { if (!m.name) m.name = `bhee_int_${k}`; if (k !== 'glass' && k !== 'light' && k !== 'sky') m.userData.interior = true; }
  return M;
}


/** the keyhole cut into bhee.js's RING (local (a, b), inserted between [57, 69.4] and [57, 0]): its hole is the interior's outer wall */
export function bheeNotch() {
  return [[57, DZ1], [XF, DZ1], [XF, HZ1], [CX1, HZ1], [CX1, CZ1], [CX0, CZ1], [CX0, YZ], [PX0, YZ], [PX0, PZ0], [19.7, PZ0], [19.7, LZ0],
    [K2X0, LZ0], [K2X0, SZ0], [K2X1, SZ0], [K2X1, KZ], [CX0, KZ], [CX0, CZ0], [CX1, CZ0], [CX1, SZ0], [XF, SZ0], [XF, DZ0], [57, DZ0]];
}

/** @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior } */
export function bheeInterior() {
  const o = { origin: O, yaw: ROT, baseY: 0, name: 'bhee_interior', surface: 'concrete' };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, true)); // unsliced: colliders now
  const res = D.finish();
  let warmM = null, building = null;
  const interior = {
    anchor: D.toW(40, 24), radius: 120, show: 45,
    entrances: [[...D.toW(57.6, DC[1]), 1.6]],
    // canvases one per slice, then the materials, while approaching; the build in ~6 ms slices, once (re-entry: same promise)
    warm: [...TEXW.map((f) => () => tx(f)), () => { warmM ??= materials(); }],
    build: () => (building ??= (async () => {
      const K = createInterior({ ...o, meshOnly: true, materials: warmM ?? materials() });
      warmM = null; await runPlan(plan(K, false), 4);
      const { tris } = K.finish();
      K.group.userData.tris = tris;
      K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // no sun shadow inside (collider-only shell)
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
  const CYX = (k, y, z, x0, x1, r, n, col) => { if (!dry) hcylX(B(k), y, z, x0, x1, r, n, cc(k, col)); };
  const hit = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(rect(x0, z0, x1, z1), y0, y1, { surface: 'concrete', ...op });
  const hitP = (poly, y0, y1, op = {}) => K.collide(poly, y0, y1, { surface: 'concrete', ...op });
  const hitR = (cx, cz, sx, sz, ry, y0, y1, op = {}) => hitP([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => L(cx, cz, ry, (a * sx) / 2, (b * sz) / 2)), y0, y1, op);
  const fl = { noNav: true };
  /** point on a wall plane axis = c: (u along the wall, y, d along +axis) */
  const AP = (axis, c) => (u, y, d = 0) => (axis === 'x' ? [c + d, y, u] : [u, y, c + d]);
  /** box in wall coordinates: u0..u1 along the wall, y0..y1, d0..d1 offsets along +axis from c */
  const bxw = (axis, c, u0, u1, y0, y1, d0, d1, k, col) => {
    const a = c + Math.min(d0, d1), b = c + Math.max(d0, d1);
    if (axis === 'x') fx(a, y0, u0, b, y1, u1, k, col); else fx(u0, y0, a, u1, y1, b, k, col);
  };
  /** steel / aluminium glazing frame on glass at cg (n: toward the viewer): perimeter, cols - 1 mullions, rows - 1 transoms */
  const mullG = (axis, cg, n, u0, u1, y0, y1, cols, rows, col = DST, e = 0.06, b = 0.035) => {
    const c = cg + n * 0.006;
    for (const [a0, a1, v0, v1] of [[u0, u1, y0, y0 + e], [u0, u1, y1 - e, y1], [u0, u0 + e, y0, y1], [u1 - e, u1, y0, y1]]) Q('vcS', axis, c, a0, a1, v0, v1, n, col);
    for (let k = 1; k < cols; k++) { const u = u0 + ((u1 - u0) * k) / cols; Q('vcS', axis, c + n * 0.002, u - b / 2, u + b / 2, y0, y1, n, col); }
    for (let k = 1; k < rows; k++) { const y = y0 + ((y1 - y0) * k) / rows; Q('vcS', axis, c + n * 0.003, u0, u1, y - b / 2, y + b / 2, n, col); }
  };
  /** window in a wall plane axis = c whose room side is n (the caller cuts the hole): reveals back to c - n dep, head, sill, glass at g,
   *  a frame; shade: fraction of the height covered by a drawn blind (from the head) */
  const wwin = (axis, c, n, u0, u1, y0, y1, { dep = 0.3, g = null, k = 'white', col, cols = 3, rows = 4, fcol = DST, shade = 0, sill = true } = {}) => {
    const o = axis === 'x' ? 'z' : 'x', lo = Math.min(c, c - n * dep), hi = Math.max(c, c - n * dep), gc = g ?? c - n * (dep - 0.04);
    Q(k, o, u0, lo, hi, y0, y1, 1, col); Q(k, o, u1, lo, hi, y0, y1, -1, col);
    if (axis === 'x') { Q(k, 'y', y1, lo, hi, u0, u1, -1, col); Q(k, 'y', y0, lo, hi, u0, u1, 1, col); }
    else { Q(k, 'y', y1, u0, u1, lo, hi, -1, col); Q(k, 'y', y0, u0, u1, lo, hi, 1, col); }
    if (sill) bxw(axis, c, u0 - 0.06, u1 + 0.06, y0 - 0.04, y0, -n * 0.02, n * 0.1, 'white');
    Q('glass', axis, gc, u0, u1, y0, y1, n); mullG(axis, gc, n, u0, u1, y0, y1, cols, rows, fcol);
    if (shade > 0) { const ys = y1 - (y1 - y0) * shade; Q('vc', axis, gc + n * 0.06, u0 + 0.02, u1 - 0.02, ys, y1, n, CUSH2); bxw(axis, gc, u0 + 0.02, u1 - 0.02, ys - 0.03, ys, n * 0.05, n * 0.08, 'vcS', ALU); }
  };
  /** closed door in a wall plane (the caller cuts the hole): leaf recessed 0.03, frame, lever(s), vision panels, a plaque beside it */
  const door = (axis, c, n, u0, u1, y0, { h = 2.3, k = 'oak', col = RWOOD, pair = false, frame = ALU, plaque = null, vis = false } = {}) => {
    const P = AP(axis, c), o = axis === 'x' ? 'z' : 'x', lo = Math.min(c, c - n * 0.03), hi = Math.max(c, c - n * 0.03);
    Q(k, axis, c - n * 0.03, u0, u1, y0, y0 + h, n, col);
    Q('vcS', o, u0, lo, hi, y0, y0 + h, 1, frame); Q('vcS', o, u1, lo, hi, y0, y0 + h, -1, frame);
    for (const [a, b, ya, yb] of [[u0 - 0.06, u0, y0, y0 + h + 0.06], [u1, u1 + 0.06, y0, y0 + h + 0.06], [u0 - 0.06, u1 + 0.06, y0 + h, y0 + h + 0.06]]) bxw(axis, c, a, b, ya, yb, 0, n * 0.03, 'vcS', frame);
    const lever = (u, s) => beam('vcS', P(u, y0 + 1.0, n * 0.03), P(u + s * 0.16, y0 + 1.0, n * 0.03), 0.022, STEEL);
    const m = (u0 + u1) / 2;
    if (pair) { bxw(axis, c, m - 0.008, m + 0.008, y0, y0 + h, -n * 0.03, -n * 0.025, 'vcS', DST); lever(m - 0.08, -1); lever(m + 0.08, 1); }
    else lever(u1 - 0.1, -1);
    if (vis) for (const [a, b] of pair ? [[u0 + 0.2, m - 0.25], [m + 0.25, u1 - 0.2]] : [[u0 + 0.25, u1 - 0.35]]) Q('vcS', axis, c - n * 0.025, a, b, y0 + 1.2, y0 + 2.0, n, PANE);
    if (plaque) SG(axis, c + n * 0.012, u1 + 0.14, u1 + 0.44, y0 + 1.45, y0 + 1.6, n, plaque);
  };
  /** downlight disc facing down */
  const dl = (x, z, y, r = 0.1) => { if (dry) return; const Lt = B('light'); for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; tn(Lt, [x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, -1, 0]); } };
  /** sign-atlas quad on an axis plane */
  const SG = (axis, c, u0, u1, v0, v1, n, px) => Q('sign', axis, c, u0, u1, v0, v1, n, null, TA(...px, axis, n));
  /** sign-atlas quad on a table top, image up = +x (read from -x) */
  const SGY = (x0, z0, x1, z1, y, px) => { if (dry) return; const u0 = px[0] / 2048, u1 = px[2] / 2048, v0 = 1 - px[3] / 1024, v1 = 1 - px[1] / 1024;
    qn(B('sign'), [x0, y, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1], [0, 1, 0], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); };

  // camera boxes (render.js interior env probe, captured at a box's centre; air as outdoors)
  if (dry) {
    const air = { fog: 1.0 };
    K.interior({ x0: CX1, z0: HZ0, x1: XF, z1: HZ1 }, G - 0.2, HCE, air); // stair hall
    K.interior({ x0: CX0, z0: CZ0, x1: CX1, z1: CZ1 }, F1 - 0.2, CCE, air); // corridor 1H01
    K.interior({ x0: CW, z0: SZ0, x1: XF, z1: SZW }, F1 - 0.2, SCE, air); // studio 130
    K.interior({ x0: K2X0, z0: KZ, x1: CX0, z1: YZ }, F1 - 0.2, CCE, air); // 1H02
    K.interior({ x0: KW, z0: SZ0, x1: K2X1, z1: KZ }, F1 - 0.2, KCE, air); // HKN 138
    K.interior({ x0: LX, z0: LZ0, x1: K2X0, z1: YZ }, F1 - 0.2, LCE, air); // lounge 141
    K.interior({ x0: PX0, z0: PZ0, x1: 19.7, z1: YZ }, F1 - 0.2, PCE, air); // collaboration area
  }

  // ================================================================ stair hall 1S01
  // ---------------------------------------------------------------- vestibule + entry landing floor (door sill level), the reveal floors
  Q('terr', 'y', E, LX0, XF, HZ0, HZ1, 1, BUFF);
  for (const [z0, z1] of [[HZ0, HZ0 + 0.25], [HZ1 - 0.25, HZ1]]) Q('terr', 'y', E + 0.002, LX0, XF, z0, z1, 1, DTER);
  Q('terr', 'y', E + 0.002, VX - 0.12, VX + 0.12, HZ0, HZ1, 1, DTER);
  for (const c of DC) Q('terr', 'y', E, XF, XD + (c === DC[1] ? 0.3 : 0), c - DH, c + DH, 1, DTER);
  Q('vc', 'y', E + 0.006, VX + 0.2, XF - 0.25, DZ0 - 0.3, DZ1 + 0.3, 1, MAT);
  hit(LX0, HZ0, 57.0, HZ1, -0.5, E, fl);
  // ---------------------------------------------------------------- the front wall from inside (bhee.js veils its centre leaf + row-1 glass while this shows)
  { const holes = [...DC.map((c) => [c - DH, E, c + DH, DY]), ...DC.map((c) => [c - WH2, EY0, c + WH2, EY1])];
    WR('white', 'x', XF, HZ0, HZ1, E, HCE, holes, -1);
    for (const c of DC) {
      for (const [z, n] of [[c - DH, 1], [c + DH, -1]]) Q('vc', 'z', z, XF, XD, E, DY, n, CREAM);
      Q('vc', 'y', DY, XF, XD, c - DH, c + DH, -1, CREAM);
      fx(XF - 0.04, E, c - DH - 0.12, XF + 0.01, DY + 0.12, c - DH, 'vc', DST); fx(XF - 0.04, E, c + DH, XF + 0.01, DY + 0.12, c + DH + 0.12, 'vc', DST);
      fx(XF - 0.04, DY, c - DH, XF + 0.01, DY + 0.12, c + DH, 'vc', DST);
      wwin('x', XF, -1, c - WH2, c + WH2, EY0, EY1, { dep: XG + 0.01 - XF, g: XG });
      Q('vcS', 'x', XD - 0.004, c - DH, c + DH, DT - 0.04, DY, -1, PANE); // the transoms (bhee.js: outside faces only)
    }
    // the side doors from inside: dark glass panes and push bars on bhee.js's leaves
    for (const c of [DC[0], DC[2]]) {
      Q('vcS', 'x', XD - 0.004, c - DH, c + DH, E, DT - 0.04, -1, c3(0x3a3f44));
      for (const [a, b] of [[c - DH + 0.06, c - 0.03], [c + 0.03, c + DH - 0.06]]) {
        Q('vcS', 'x', XD - 0.012, a + 0.12, b - 0.12, E + 0.75, DT - 0.18, -1, PANE);
        fx(XD - 0.09, E + 0.95, a + 0.1, XD - 0.05, E + 1.0, b - 0.1, 'vcS', STEEL);
        for (const z of [a + 0.12, b - 0.12]) beam('vcS', [XD - 0.07, E + 0.975, z], [XD - 0.012, E + 0.975, z], 0.025, STEEL);
      }
      fx(XD - 0.02, E, c - 0.03, XD - 0.005, DT, c + 0.03, 'vcS', DST);
    }
    // the centre door: both leaves swung in against the jambs
    for (const [z, s] of [[DZ0 + 0.05, 1], [DZ1 - 0.05, -1]]) {
      const x0 = XD - 0.92, x1 = XD - 0.02;
      for (const [a, b, y0, y1] of [[x0, x1, E, E + 0.12], [x0, x1, DT - 0.1, DT], [x0, x0 + 0.1, E, DT], [x1 - 0.1, x1, E, DT]]) fx(a, y0, z - 0.03, b, y1, z + 0.03, 'vcS', c3(0x3a3f44));
      Q('glass', 'z', z, x0 + 0.1, x1 - 0.1, E + 0.12, DT - 0.1, s);
      fx(x0 + 0.15, E + 0.95, z + s * 0.05, x1 - 0.2, E + 1.0, z + s * 0.09, 'vcS', STEEL);
      hit(x0, z - 0.05, x1 + 0.02, z + 0.05, E, DT);
    }
  }
  // ---------------------------------------------------------------- vestibule: ceiling, glazed inner screen (three pairs in line with the doors; the centre pair open)
  Q('white', 'y', VCE, VX, XF, HZ0, HZ1, -1);
  for (const z of [32.2, 34.7, 37.2]) dl(55.7, z, VCE - 0.005, 0.09);
  { const SH = E + 2.5; // screen door head; transom glass above to the vestibule ceiling
    const jambs = [HZ0, ...DC.flatMap((c) => [c - DH, c + DH]), HZ1].sort((a, b) => a - b);
    for (let i = 0; i + 1 < jambs.length; i += 2) { // fixed glass between the door pairs (none when a pair meets the wall)
      const a = jambs[i], b = jambs[i + 1];
      if (b - a > 0.05) { Q('glass', 'x', VX, a, b, E + 0.1, VCE, 1); mullG('x', VX, -1, a, b, E + 0.1, VCE, 1, 2, DST); hit(VX - 0.05, a, VX + 0.05, b, E, VCE); }
    }
    for (const c of DC) {
      Q('glass', 'x', VX, c - DH, c + DH, SH, VCE, 1); fx(VX - 0.05, SH - 0.05, c - DH, VX + 0.05, SH + 0.05, c + DH, 'vcS', DST);
      hit(VX - 0.05, c - DH, VX + 0.05, c + DH, SH, VCE, fl);
      for (const z of [c - DH, c + DH]) fx(VX - 0.05, E, z - 0.04, VX + 0.05, VCE, z + 0.04, 'vcS', DST);
      if (c === DC[1]) continue;
      // closed pair: dark frames, glass, push bars both faces
      for (const [a, b] of [[c - DH + 0.04, c - 0.01], [c + 0.01, c + DH - 0.04]]) {
        for (const [u0, u1, y0, y1] of [[a, b, E, E + 0.14], [a, b, SH - 0.14, SH - 0.05], [a, a + 0.09, E, SH], [b - 0.09, b, E, SH]]) fx(VX - 0.03, y0, u0, VX + 0.03, y1, u1, 'vcS', c3(0x3a3f44));
        Q('glass', 'x', VX, a + 0.09, b - 0.09, E + 0.14, SH - 0.14, 1);
        for (const s of [-1, 1]) fx(VX + s * 0.05 - 0.015, E + 0.95, a + 0.12, VX + s * 0.05 + 0.015, E + 1.0, b - 0.12, 'vcS', STEEL);
      }
      hit(VX - 0.05, c - DH, VX + 0.05, c + DH, E, SH);
    }
    // the centre pair swung into the landing against the jambs
    for (const [z, s] of [[DZ0 + 0.05, 1], [DZ1 - 0.05, -1]]) {
      const x0 = VX - 0.92, x1 = VX - 0.04;
      for (const [a, b, y0, y1] of [[x0, x1, E, E + 0.14], [x0, x1, SH - 0.14, SH - 0.05], [x0, x0 + 0.09, E, SH - 0.05], [x1 - 0.09, x1, E, SH - 0.05]]) fx(a, y0, z - 0.03, b, y1, z + 0.03, 'vcS', c3(0x3a3f44));
      Q('glass', 'z', z, x0 + 0.09, x1 - 0.09, E + 0.14, SH - 0.14, s);
      hit(x0, z - 0.05, x1 + 0.02, z + 0.05, E, SH);
    }
    // white bulkhead over the screen up to the mid-landing soffit
    fx(VX - 0.1, VCE, HZ0, VX + 0.1, MSO, HZ1, 'white'); hit(VX - 0.1, HZ0, VX + 0.1, HZ1, VCE, MSO);
    for (const z of [32.0, 37.4]) dl(54.1, z, MSO - 0.005, 0.1);
  }

  yield;
  // ---------------------------------------------------------------- flights: grey terrazzo treads with steel nosings (8)
  /** one tread: top y over x0..x1 x z0..z1, riser below on the face at xr (facing nr), its collider solid from yb (slab: top - 0.3) */
  const tread = (x0, x1, z0, z1, top, rise, xr, nr, yb) => {
    Q('terr', 'y', top, x0, x1, z0, z1, 1, GTER);
    Q('terr', 'x', xr, z0, z1, top - rise, top, nr, DTER);
    fx(xr - (nr > 0 ? 0.05 : -0.006), top - 0.012, z0, xr + (nr > 0 ? 0.006 : 0.05), top + 0.004, z1, 'vcS', STEEL);
    hit(x0, z0, x1, z1, yb ?? top - 0.3, top, fl);
  };
  const RH = (F1 - E) / 12, RO = (MID - F1) / 12, RU = (F2 - MID) / 12, RG = 0.18, OUT = [[HZ0, CF0 - CK], [CF1 + CK, HZ1]];
  // central lower flight: 12 risers from the entry landing (a 53.15) up to the first floor at a 49.97 (solid below)
  for (let k = 1; k <= 11; k++) { const x1 = LX0 - TR * (k - 1); tread(x1 - TR, x1, CF0, CF1, E + k * RH, RH, x1, 1, G - 0.5); }
  Q('terr', 'x', SL, CF0, CF1, F1 - RH, F1, 1, DTER); fx(SL - 0.05, F1 - 0.012, CF0, SL + 0.006, F1 + 0.004, CF1, 'vcS', STEEL);
  // outer flights up from the first floor (a 49.97) to the mid-landing (a 53.15): slabs with sloped soffits
  for (const [z0, z1] of OUT) {
    for (let k = 1; k <= 11; k++) { const x0 = SL + TR * (k - 1); tread(x0, x0 + TR, z0, z1, F1 + k * RO, RO, x0, -1); }
    Q('terr', 'x', LX0, z0, z1, MID - RO, MID, -1, DTER);
    QN('white', [SL, F1 - 0.3, z0], [SL, F1 - 0.3, z1], [LX0, MID - 0.3 - RO, z1], [LX0, MID - 0.3 - RO, z0], [-0.58, -0.81, 0]);
    // ground-floor flights below: 7 risers of 0.18 down from the entry landing to a landing (a 49.6..51.42) and a closed door
    for (let k = 1; k <= 6; k++) { const x1 = LX0 - TR * (k - 1); tread(x1 - TR, x1, z0, z1, E - k * RG, -RG, x1, 1, G - 0.5); }
    Q('terr', 'x', LX0, z0, z1, E - RG, E, 1, DTER);
    Q('terr', 'y', G, CX1, GL, z0, z1, 1, GTER); hit(CX1, z0, GL, z1, G - 0.5, G, fl);
    Q('white', 'y', F1 - 0.3, CX1, SL, z0, z1, -1);
    Q('white', 'x', CX1, z0, z1, G, F1 - 0.3, 1); Q('vc', 'x', CX1 + 0.005, z0, z1, G, G + 0.1, 1, GBASE);
    const dz = (z0 + z1) / 2;
    door('x', CX1 + 0.04, 1, dz - 0.5, dz + 0.5, G, { k: 'vc', col: c3(0x8a8e94), frame: DST });
    dl(50.5, dz, F1 - 0.305, 0.08);
    // view only: the ground floor sits below the terrain (a hard floor in game physics), so a glass gate closes the flight head
    Q('glass', 'x', LX0 + 0.03, z0, z1, E + 0.05, E + 1.05, 1); fx(LX0, E + 1.02, z0, LX0 + 0.06, E + 1.07, z1, 'vcS', STEEL);
    for (const z of [z0 + 0.03, z1 - 0.03]) fx(LX0, E, z - 0.025, LX0 + 0.06, E + 1.07, z + 0.025, 'vcS', STEEL);
    hit(LX0 - 0.02, z0, LX0 + 0.08, z1, E, E + 2.4);
  }
  hit(CX1 - 0.15, HZ0, CX1, HZ1, G - 0.5, F1 - 0.3);
  // mid-landing (front, full width) and its soffit over the entry landing
  Q('terr', 'y', MID, LX0, XF, HZ0, HZ1, 1, GTER); Q('white', 'y', MSO, LX0, XF, HZ0, HZ1, -1);
  hit(LX0, HZ0, XF, HZ1, MSO, MID, fl);
  // central upper flight: mid-landing up to the second-floor landing (a 53.15 -> 49.97), sloped soffit, stringers, glass balustrades
  for (let k = 1; k <= 11; k++) { const x1 = LX0 - TR * (k - 1); tread(x1 - TR, x1, CF0, CF1, MID + k * RU, RU, x1, 1); }
  Q('terr', 'x', SL, CF0, CF1, F2 - RU, F2, 1, DTER);
  QN('white', [LX0, MSO, CF0], [LX0, MSO, CF1], [SL, F2 - 0.3 - RU, CF1], [SL, F2 - 0.3 - RU, CF0], [0.58, -0.81, 0]);
  for (const [z, n] of [[CF0, -1], [CF1, 1]]) {
    QN('white', [LX0, MSO, z], [SL, F2 - 0.3 - RU, z], [SL, F2 + 0.05, z], [LX0, MID + 0.05, z], [0, 0, n]);
    QN('glass', [LX0, MID + 0.1, z + n * 0.03], [SL, F2 + 0.1, z + n * 0.03], [SL, F2 + 1.0, z + n * 0.03], [LX0, MID + 1.0, z + n * 0.03], [0, 0, n]);
    beam('vcS', [LX0 + 0.2, MID + 1.02, z + n * 0.03], [SL - 0.2, F2 + 1.02, z + n * 0.03], 0.045, STEEL);
  }
  // cheeks between the central and outer flights: white, solid from the ground floor to 1.0 over the outer flights, cream ends
  for (const [z0, z1] of [[CF0 - CK, CF0], [CF1, CF1 + CK]]) {
    for (const [z, n] of [[z0, -1], [z1, 1]]) QN('white', [SL, G, z], [LX0, G, z], [LX0, MID + 1.0, z], [SL, F1 + 1.0, z], [0, 0, n]);
    QN('white', [SL, F1 + 1.0, z0], [LX0, MID + 1.0, z0], [LX0, MID + 1.0, z1], [SL, F1 + 1.0, z1], [-0.4, 0.92, 0]);
    Q('vc', 'x', LX0, z0, z1, G, MSO, 1, CREAM); Q('white', 'x', SL, z0, z1, G, F1 + 1.0, -1);
    hit(SL, z0, LX0, z1, G - 0.5, 8.65);
    beam('vcS', [SL + 0.15, F1 + 0.95, (z0 + z1) / 2 + (z0 < 34.7 ? -0.14 : 0.14)], [LX0 - 0.1, MID + 0.95, (z0 + z1) / 2 + (z0 < 34.7 ? -0.14 : 0.14)], 0.04, BRASS);
  }
  // central handrail of the lower flight on posts (thin collider), brass wall rails on the hall's side walls
  beam('vcS', [LX0 - 0.1, E + 0.95, 34.7], [SL + 0.1, F1 + 0.95, 34.7], 0.045, BRASS);
  for (let t = 0.08; t < 1; t += 0.28) { const x = LX0 - 0.1 - (LX0 - SL - 0.2) * t, y = E + (F1 - E) * t; beam('vcS', [x, y, 34.7], [x, y + 0.95, 34.7], 0.025, STEEL); }
  hit(SL + 0.1, 34.66, LX0 - 0.1, 34.74, G, F1 + 1.0);
  for (const [z, s] of [[HZ0 + 0.07, 1], [HZ1 - 0.07, -1]]) {
    beam('vcS', [SL - 0.3, F1 + 0.9, z], [LX0, MID + 0.9, z], 0.04, BRASS);
    beam('vcS', [LX0, E + 0.9, z], [GL, G + 0.9, z], 0.04, BRASS);
    for (const [x, y] of [[SL, F1 + 0.9], [LX0 - 0.3, MID + 0.7], [LX0 - 0.2, E + 0.85], [GL + 0.2, G + 0.9]]) beam('vcS', [x, y, z], [x, y, z - s * 0.07], 0.02, BRASS);
  }
  // first-floor strip and second-floor landing (back screen with closed doors, glass balustrades over the outer flights)
  Q('lvt', 'y', F1, CX1, SL, HZ0, HZ1, 1); hit(CX1, HZ0, SL, HZ1, F1 - 0.3, F1, fl);
  Q('terr', 'y', F2, F2X, SL, HZ0, HZ1, 1, GTER); Q('white', 'y', F2 - 0.3, F2X, SL, HZ0, HZ1, -1);
  hit(F2X, HZ0, SL, HZ1, F2 - 0.3, F2, fl);
  for (const [z0, z1] of [[HZ0, CF0], [CF1, HZ1]]) {
    Q('white', 'x', SL, z0, z1, F2 - 0.3, F2, 1);
    Q('glass', 'x', SL - 0.03, z0, z1, F2 + 0.05, F2 + 1.05, 1); fx(SL - 0.06, F2 + 1.02, z0, SL, F2 + 1.07, z1, 'vcS', STEEL);
    hit(SL - 0.06, z0, SL + 0.02, z1, F2, F2 + 1.1);
  }
  WR('white', 'x', F2X, HZ0, HZ1, F2, HCE, [[DZ0, F2, DZ1, F2 + 2.4]], 1);
  door('x', F2X, 1, DZ0, DZ1, F2, { h: 2.4, pair: true, vis: true });
  hit(F2X - 0.15, HZ0, F2X, HZ1, F2, HCE);
  for (const z of [HZ0, HZ1]) hit(F2X - 0.15, z - (z === HZ0 ? 0.15 : 0), CX1, z + (z === HZ1 ? 0.15 : 0), F2 - 0.5, HCE);
  // fascia over the corridor with the school's name, the hall's side walls, coffered ceiling, three drum pendants
  Q('white', 'x', F2X, HZ0, HZ1, CCE, F2 - 0.3, 1);
  SG('x', F2X + 0.01, HZ0 + 0.4, HZ1 - 0.4, 6.42, 6.97, 1, S.down);
  for (const [z, n] of [[HZ0, 1], [HZ1, -1]]) {
    Q('white', 'z', z, CX1, XF, G, HCE, n); Q('white', 'z', z, F2X, CX1, CCE, HCE, n);
    Q('vc', 'z', z + n * 0.005, CX1, LX0, F1, F1 + 0.1, n, GBASE); Q('vc', 'z', z + n * 0.005, LX0, XF, E, E + 0.1, n, GBASE);
  }
  hit(CX1, HZ0 - 0.15, XF, HZ0, G - 0.5, HCE); hit(CX1, HZ1, XF, HZ1 + 0.15, G - 0.5, HCE);
  Q('white', 'y', HCE, F2X, XF, HZ0, HZ1, -1);
  for (const x of [50.9, 53.0, 55.0]) fx(x - 0.15, HCE - 0.45, HZ0, x + 0.15, HCE, HZ1, 'white');
  for (const z of [32.5, 34.7, 36.9]) fx(F2X, HCE - 0.35, z - 0.12, XF, HCE, z + 0.12, 'white');
  for (const [x, z] of [[51.6, 31.4], [51.6, 38.0], [54.8, 34.7]]) {
    CY('vc', x, z, 0.62, 8.6, 9.0, 20, c3(0xd8d4cc), { bottom: false });
    Q('light', 'y', 8.61, x - 0.42, x + 0.42, z - 0.42, z + 0.42, -1);
    beam('vcS', [x, 9.0, z], [x, HCE - 0.45, z], 0.015, STEEL);
  }

  yield;
  // ================================================================ corridor 1H01 (6, 1.2): grey LVT, white walls, grey base, 2x2 tile ceiling, LED slot
  Q('lvt', 'y', F1, CX0, CX1, CZ0, CZ1, 1); hit(CX0, CZ0, CX1, CZ1, F1 - 0.3, F1, fl);
  Q('ceil', 'y', CCE, CX0, CX1, CZ0, HZ0, -1); Q('ceil', 'y', CCE, CX0, F2X, HZ0, HZ1, -1); Q('ceil', 'y', CCE, CX0, CX1, HZ1, CZ1, -1);
  for (let z = CZ0 + 1.0; z < CZ1 - 1; z += 3.6) Q('light', 'y', CCE - 0.005, 47.94, 48.06, z, Math.min(z + 2.4, CZ1 - 0.6), -1);
  for (const z of [14.75, 20.5, 26.0, 41.5, 46.5]) dl(46.9, z, CCE - 0.005, 0.08);
  // back wall (a 46.4): courtyard windows, a lit display case, a TV, lecture hall 129's two pairs (closed), directory, plaque, photo
  { const D1 = [30.5, 32.2], D2 = [37.03, 38.74];
    const holes = [[18.31, F1 + 0.9, 19.66, F1 + 2.75], [21.4, F1 + 0.9, 22.95, F1 + 2.75], [24.2, F1 + 0.8, 26.4, F1 + 2.4], [D1[0], F1, D1[1], F1 + 2.4], [D2[0], F1, D2[1], F1 + 2.4]];
    WR('white', 'x', CX0, CZ0, KZ, F1, CCE, [], 1); WR('white', 'x', CX0, YZ, CZ1, F1, CCE, holes, 1);
    for (const [z0, z1] of [[CZ0, KZ], [YZ, D1[0]], [D1[1], D2[0]], [D2[1], CZ1]]) Q('vc', 'x', CX0 + 0.005, z0, z1, F1, F1 + 0.1, 1, GBASE);
    for (const [z0, z1] of [[18.31, 19.66], [21.4, 22.95]]) wwin('x', CX0, 1, z0, z1, F1 + 0.9, F1 + 2.75, { cols: 2, rows: 1, fcol: ALU });
    // display case: white recess (to the light well's wall), glass front, glass shelves with meters, lit from the head
    { const XB = 46.12;
      Q('white', 'x', XB, 24.2, 26.4, F1 + 0.8, F1 + 2.4, 1);
      for (const [z, n] of [[24.2, 1], [26.4, -1]]) Q('white', 'z', z, XB, CX0, F1 + 0.8, F1 + 2.4, n);
      Q('white', 'y', F1 + 0.8, XB, CX0, 24.2, 26.4, 1); Q('white', 'y', F1 + 2.4, XB, CX0, 24.2, 26.4, -1); Q('light', 'y', F1 + 2.39, XB + 0.03, XB + 0.2, 24.3, 26.3, -1);
      Q('glass', 'x', CX0 - 0.01, 24.2, 26.4, F1 + 0.8, F1 + 2.4, 1);
      for (const y of [F1 + 1.3, F1 + 1.8]) fx(XB + 0.01, y - 0.01, 24.22, CX0 - 0.02, y, 26.38, 'vcS', c3(0xcfe3e0));
      for (const [y, zs] of [[F1 + 0.8, [24.5, 25.3, 26.05]], [F1 + 1.3, [24.75, 25.85]], [F1 + 1.8, [24.45, 25.15, 25.95]]]) for (const z of zs) {
        fx(XB + 0.04, y, z - 0.14, XB + 0.22, y + 0.28, z + 0.14, 'vc', c3(0x2a2420)); SG('x', XB + 0.222, z - 0.12, z + 0.12, y + 0.03, y + 0.26, 1, S.meter);
      }
    }
    fx(CX0, F1 + 1.35, 27.2, CX0 + 0.06, F1 + 2.2, 28.7, 'vc', BLK); SG('x', CX0 + 0.062, 27.25, 28.65, F1 + 1.38, F1 + 2.17, 1, S.tv);
    for (const d of [D1, D2]) door('x', CX0, 1, d[0], d[1], F1, { h: 2.4, pair: true, vis: true, plaque: PL['129'] });
    SG('x', CX0 + 0.012, 33.2, 34.2, F1 + 1.0, F1 + 2.0, 1, S.dir); SG('x', CX0 + 0.012, 35.2, 36.2, F1 + 1.0, F1 + 2.0, 1, S.plaq);
    SG('x', CX0 + 0.012, 44.0, 45.0, F1 + 1.2, F1 + 1.7, 1, S.photo);
  }
  // front wall, west (a 49.6 / 49.75): studio 130's aluminium glazing, a display case, the open door 130 and a sidelight
  { const DR = [27.7, 28.65], SLT = [28.75, 29.45], GZ = [[13.1, 17.6, 3], [19.7, 23.9, 3], [24.6, 27.4, 2]], CS = [17.9, 19.4], WM = (CX1 + CW) / 2;
    const holes = [...GZ.map(([a, b]) => [a, F1 + 0.1, b, F1 + 2.75]), [CS[0], F1 + 0.8, CS[1], F1 + 2.4], [DR[0], F1, DR[1], F1 + 2.3], [SLT[0], F1 + 0.1, SLT[1], F1 + 2.3]];
    WR('white', 'x', CX1, CZ0, SZW, F1, CCE, holes, -1);
    WR('white', 'x', CW, SZ0, SZW, F1, SCE, holes.filter((h) => h[0] !== CS[0]), 1);
    for (const [z0, z1] of [[CZ0, DR[0]], [DR[1], SZW]]) Q('vc', 'x', CX1 - 0.005, z0, z1, F1, F1 + 0.1, -1, GBASE);
    for (const [z0, z1] of [[SZ0, DR[0]], [DR[1], SZW]]) Q('vc', 'x', CW + 0.005, z0, z1, F1, F1 + 0.1, 1, GBASE);
    for (const [a, b, c] of [...GZ, [SLT[0], SLT[1], 1]]) {
      const y1 = a === SLT[0] ? F1 + 2.3 : F1 + 2.75;
      wwin('x', CW, 1, a, b, F1 + 0.1, y1, { dep: CW - CX1, g: WM, cols: c, rows: a === SLT[0] ? 1 : 2, fcol: ALU, sill: false });
      mullG('x', WM, -1, a, b, F1 + 0.1, y1, c, a === SLT[0] ? 1 : 2, ALU);
    }
    // the case: shallow, backed on the studio side, meter photos on its back
    Q('white', 'x', CW - 0.02, CS[0], CS[1], F1 + 0.8, F1 + 2.4, -1);
    for (const [z, n] of [[CS[0], 1], [CS[1], -1]]) Q('white', 'z', z, CX1, CW - 0.02, F1 + 0.8, F1 + 2.4, n);
    Q('white', 'y', F1 + 0.8, CX1, CW - 0.02, CS[0], CS[1], 1); Q('light', 'y', F1 + 2.39, CX1, CW - 0.02, CS[0] + 0.1, CS[1] - 0.1, -1);
    Q('glass', 'x', CX1 + 0.005, CS[0], CS[1], F1 + 0.8, F1 + 2.4, -1);
    for (const [y, zs] of [[F1 + 0.95, [18.25, 19.05]], [F1 + 1.5, [18.25, 19.05]], [F1 + 2.0, [18.65]]]) for (const z of zs) SG('x', CW - 0.022, z - 0.17, z + 0.17, y, y + 0.32, -1, S.meter);
    // door 130 (red wood) swung into the studio against z 28.62; aluminium frame in the reveal
    for (const [z, n] of [[DR[0], 1], [DR[1], -1]]) Q('vcS', 'z', z, CX1, CW, F1, F1 + 2.3, n, ALU);
    Q('vcS', 'y', F1 + 2.3, CX1, CW, DR[0], DR[1], -1, ALU);
    Q('oak', 'z', DR[1] - 0.05, CW + 0.04, CW + 0.97, F1, F1 + 2.3, -1, RWOOD); Q('oak', 'z', DR[1] - 0.01, CW + 0.04, CW + 0.97, F1, F1 + 2.3, 1, RWOOD);
    Q('oak', 'x', CW + 0.97, DR[1] - 0.05, DR[1] - 0.01, F1, F1 + 2.3, 1, RWOOD);
    Q('vcS', 'z', DR[1] - 0.055, CW + 0.3, CW + 0.55, F1 + 1.2, F1 + 2.0, -1, PANE);
    beam('vcS', [CW + 0.85, F1 + 1.0, DR[1] - 0.12], [CW + 0.85, F1 + 1.0, DR[1] - 0.05], 0.025, STEEL);
    hit(CW + 0.02, DR[1] - 0.07, CW + 0.99, DR[1], F1, F1 + 2.3);
    SG('x', CX1 - 0.012, 29.6, 29.9, F1 + 1.45, F1 + 1.6, -1, PL['130']);
    hit(CX1, CZ0, CW, DR[0], F1, SCE); hit(CX1, DR[1], CW, SZW, F1, SCE); hit(CX1, DR[0], CW, DR[1], F1 + 2.3, SCE, fl); hit(CX1, SZ0, CW, CZ0, F1, SCE);
    Q('white', 'x', CX1, SZW, HZ0, F1, CCE, -1);
  }
  // front wall, east (a 49.6): lab 126's glass and door, office 122's red-wood door
  { const holes = [[39.5, F1 + 0.1, 42.9, F1 + 2.75], [43.0, F1, 43.95, F1 + 2.3], [46.5, F1, 47.45, F1 + 2.3]];
    WR('white', 'x', CX1, HZ1, CZ1, F1, CCE, holes, -1);
    for (const [z0, z1] of [[HZ1, 43.0], [43.95, 46.5], [47.45, CZ1]]) Q('vc', 'x', CX1 - 0.005, z0, z1, F1, F1 + 0.1, -1, GBASE);
    wwin('x', CX1, -1, 39.5, 42.9, F1 + 0.1, F1 + 2.75, { dep: 0.15, cols: 3, rows: 2, fcol: ALU, sill: false });
    door('x', CX1, -1, 43.0, 43.95, F1, { k: 'vc', col: c3(0xd8d8d4), vis: true, plaque: PL['126'] });
    door('x', CX1, -1, 46.5, 47.45, F1, { plaque: PL['122'] });
    // 126 behind the glass (not walkable): pale floor, white walls, a light strip, a bench of monitors
    const X2 = 52.75, Z0 = 39.5, Z1 = 43.0, C2 = 6.3;
    Q('vc', 'y', F1, CW, X2, Z0, Z1, 1, LABF);
    Q('white', 'x', X2, Z0, Z1, F1, C2, -1); Q('white', 'z', Z0, CW, X2, F1, C2, 1); Q('white', 'z', Z1, CW, X2, F1, C2, -1); Q('white', 'y', C2, CW, X2, Z0, Z1, -1);
    Q('light', 'y', C2 - 0.005, 51.0, 51.12, Z0 + 0.4, Z1 - 0.4, -1);
    fx(51.9, F1 + 0.88, Z0 + 0.3, X2 - 0.05, F1 + 0.92, Z1 - 0.3, 'vc', W1);
    for (const z of [Z0 + 0.4, Z1 - 0.4]) fx(51.95, F1, z - 0.04, X2 - 0.1, F1 + 0.88, z + 0.04, 'vcS', c3(0x9a9ea4));
    for (const z of [40.4, 41.3, 42.2]) { fx(52.3, F1 + 0.95, z - 0.27, 52.34, F1 + 1.3, z + 0.27, 'vc', BLK); SG('x', 52.298, z - 0.25, z + 0.25, F1 + 0.97, F1 + 1.28, -1, S.mon); }
    SG('x', X2 - 0.012, Z0 + 0.6, Z0 + 2.2, F1 + 1.4, F1 + 2.2, -1, S.post);
  }
  // the corridor's ends: teal wall with a red-wood door and a dark sidelight (west, 6), white wall with grey exit pair (east)
  WR('vc', 'z', CZ0, CX0, CX1, F1, CCE, [[47.4, F1, 48.4, F1 + 2.3], [48.55, F1 + 0.1, 49.0, F1 + 2.3]], 1, TEAL);
  Q('oak', 'z', CZ0 - 0.04, 47.4, 48.4, F1, F1 + 2.3, 1, RWOOD); Q('vcS', 'z', CZ0 - 0.03, 48.55, 49.0, F1 + 0.1, F1 + 2.3, 1, PANE);
  for (const [x0, x1, y0, y1] of [[47.33, 47.4, F1, F1 + 2.37], [48.4, 48.55, F1, F1 + 2.37], [49.0, 49.07, F1, F1 + 2.37], [47.33, 49.07, F1 + 2.3, F1 + 2.37]]) fx(x0, y0, CZ0 - 0.04, x1, y1, CZ0 + 0.03, 'vcS', ALU);
  beam('vcS', [48.25, F1 + 1.0, CZ0 + 0.06], [48.05, F1 + 1.0, CZ0 + 0.06], 0.025, STEEL);
  WR('white', 'z', CZ1, CX0, CX1, F1, CCE, [[47.0, F1, 49.0, F1 + 2.3]], -1);
  door('z', CZ1, -1, 47.0, 49.0, F1, { k: 'vc', col: c3(0x8a8e94), pair: true, frame: DST });
  SG('z', CZ1 - 0.012, 47.7, 48.3, F1 + 2.45, F1 + 2.75, -1, S.exit);
  for (const [z, n] of [[CZ0 + 0.005, 1], [CZ1 - 0.005, -1]]) Q('vc', 'z', z, CX0, CX1, F1, F1 + 0.1, n, GBASE);

  // ---------------------------------------------------------------- furniture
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
  const bchair = (x, z, ry, cush = CUSH, y0 = F1) => { // blue tube-frame armchair with grey cushions (8)
    const P = (lx, y, lz) => { const p = L(x, z, ry, lx, lz); return [p[0], y0 + y, p[1]]; };
    for (const sx of [-0.34, 0.34]) { beam('vcS', P(sx, 0, -0.3), P(sx, 0.62, -0.3), 0.035, COBALT); beam('vcS', P(sx, 0.62, -0.3), P(sx, 0.64, 0.3), 0.035, COBALT); beam('vcS', P(sx, 0.64, 0.3), P(sx, 0, 0.34), 0.035, COBALT); }
    beam('vcS', P(-0.34, 0.04, 0.32), P(0.34, 0.04, 0.32), 0.03, COBALT);
    const dk = [cush[0] * 0.62, cush[1] * 0.62, cush[2] * 0.64];
    { const c = L(x, z, ry, 0, -0.02); rb(c[0], y0 + 0.39, c[1], 0.64, 0.07, 0.6, ry, 'fab', dk); }
    { const c = L(x, z, ry, 0, -0.04); rb(c[0], y0 + 0.47, c[1], 0.58, 0.1, 0.54, ry, 'fab', cush); }
    tbox(P, 0, 0.71, 0.31, 0.64, 0.5, 0.04, 0.17, dk);
    for (const lx of [-0.151, 0.151]) tbox(P, lx, 0.73, 0.235, 0.29, 0.42, 0.1, 0.17, cush);
    hitR(x, z, 0.74, 0.72, ry, y0, y0 + 0.95);
  };
  const wtable = (x, z, w, d, r = 0.32, y0 = F1) => { // white top on a black post and a blue disc base (8)
    fx(x - w / 2, y0 + 0.71, z - d / 2, x + w / 2, y0 + 0.75, z + d / 2, 'vc', W1);
    CY('vcS', x, z, 0.04, y0, y0 + 0.71, 8, BLK, { top: false }); CY('vcS', x, z, r, y0, y0 + 0.03, 20, COBALT);
    hit(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y0, y0 + 0.75);
  };
  const stool = (x, z, ry, col = WOVEN, y0 = F1, h = 0.66) => { // woven bucket stool on black legs (8)
    CY('fab', x, z, 0.2, y0 + h, y0 + h + 0.08, 12, col);
    { const b = L(x, z, ry, 0, 0.17); rb(b[0], y0 + h + 0.22, b[1], 0.36, 0.28, 0.05, ry, 'fab', col); }
    for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) { const a = L(x, z, ry, lx * 1.2, lz * 1.2), b = L(x, z, ry, lx * 0.8, lz * 0.8); beam('vcS', [a[0], y0, a[1]], [b[0], y0 + h, b[1]], 0.022, BLK); }
    hitP(ring(x, z, 0.24, 8), y0, y0 + h + 0.36);
  };
  const hightopA = (z, x0, x1, y0 = F1) => { // pale oak top along a on oak slab ends (8), stools both sides
    fx(x0, y0 + 1.0, z - 0.42, x1, y0 + 1.05, z + 0.42, 'oak');
    for (const x of [x0 + 0.03, x1 - 0.03]) fx(x - 0.03, y0, z - 0.4, x + 0.03, y0 + 1.0, z + 0.4, 'oak');
    hit(x0, z - 0.42, x1, z + 0.42, y0, y0 + 1.05);
    for (let x = x0 + 0.45; x < x1 - 0.2; x += 0.75) { stool(x, z - 0.68, face(0, 1), WOVEN, y0); stool(x, z + 0.68, face(0, -1), WOVEN, y0); }
  };
  const shell = (x, z, ry, y0 = F1) => { // blue shell chair on white wire legs (3)
    rb(x, y0 + 0.45, z, 0.46, 0.04, 0.44, ry, 'vc', SHELL);
    const bk = L(x, z, ry, 0, 0.22); rb(bk[0], y0 + 0.7, bk[1], 0.46, 0.44, 0.04, ry, 'vc', SHELL);
    for (const [lx, lz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) { const a = L(x, z, ry, lx * 1.15, lz * 1.15), b = L(x, z, ry, lx * 0.8, lz * 0.8); beam('vcS', [a[0], y0, a[1]], [b[0], y0 + 0.43, b[1]], 0.025, W1); }
    hitR(x, z, 0.48, 0.48, ry, y0, y0 + 0.92);
  };
  const rtable = (x, z, n = 4, a0 = Math.PI / 4, y0 = F1) => { // round oak table on a white wire base (3)
    CY('oak', x, z, 0.6, y0 + 0.72, y0 + 0.75, 20);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.3; beam('vcS', [x + Math.cos(a) * 0.32, y0, z + Math.sin(a) * 0.32], [x, y0 + 0.72, z], 0.02, W1); }
    hitP(ring(x, z, 0.6, 10), y0, y0 + 0.75);
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2, cx = x + Math.cos(a) * 0.88, cz = z + Math.sin(a) * 0.88; shell(cx, cz, face(x - cx, z - cz), y0); }
  };
  const tchair = (x, z, ry, y0 = F1) => { // black task chair on a five-star base
    CY('vcS', x, z, 0.03, y0 + 0.08, y0 + 0.45, 6, BLK, { top: false });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; beam('vcS', [x, y0 + 0.08, z], [x + Math.cos(a) * 0.3, y0 + 0.04, z + Math.sin(a) * 0.3], 0.025, BLK); }
    rb(x, y0 + 0.48, z, 0.48, 0.07, 0.46, ry, 'fab', c3(0x3a3e46));
    const b = L(x, z, ry, 0, 0.24); rb(b[0], y0 + 0.82, b[1], 0.44, 0.5, 0.05, ry, 'fab', c3(0x3a3e46));
    hitR(x, z, 0.56, 0.56, ry, y0, y0 + 1.07);
  };

  yield;
  // ================================================================ research studio 130 (3): grey carpet, green wall, white exposed deck and ducts
  Q('carp', 'y', F1, CW, XF, SZ0, SZW, 1, c3(0x8a8d92)); hit(CW, SZ0, XF, SZW, F1 - 0.3, F1, fl);
  // the NE front from inside: bays 11..18 (bhee.js veils their row-1 glass while this shows)
  WR('white', 'x', XF, SZ0, SZW, F1, SCE, SWIN.map((c) => [c - WH2, WY0, c + WH2, WY1]), -1);
  for (const c of SWIN) wwin('x', XF, -1, c - WH2, c + WH2, WY0, WY1, { dep: XG + 0.01 - XF, g: XG });
  // NW wall (the building's NW face): a shaded window, a research poster
  WR('white', 'z', SZ0, CW, XF, F1, SCE, [[51.81, WY0, 53.53, WY1]], 1);
  wwin('z', SZ0, 1, 51.81, 53.53, WY0, WY1, { dep: 0.2, shade: 0.55 });
  fx(54.4, F1 + 1.1, SZ0, 56.0, F1 + 1.9, SZ0 + 0.02, 'vcS', ALU); SG('z', SZ0 + 0.022, 54.44, 55.96, F1 + 1.14, F1 + 1.86, 1, S.post);
  // the green wall on the stair hall side: whiteboard, TV
  Q('vc', 'z', SZW, CW, XF, F1, SCE, -1, GRNW);
  fx(51.0, F1 + 0.85, SZW - 0.03, 53.4, F1 + 2.05, SZW, 'vcS', ALU); SG('z', SZW - 0.032, 51.04, 53.36, F1 + 0.89, F1 + 2.01, -1, S.wb);
  fx(54.0, F1 + 1.0, SZW - 0.06, 55.6, F1 + 1.8, SZW, 'vc', BLK); SG('z', SZW - 0.062, 54.04, 55.56, F1 + 1.03, F1 + 1.77, -1, S.tv);
  for (const [z, n] of [[SZ0 + 0.005, 1], [SZW - 0.005, -1]]) Q('vc', 'z', z, CW, XF, F1, F1 + 0.1, n, GBASE);
  Q('vc', 'x', XF - 0.005, SZ0, SZW, F1, F1 + 0.1, -1, GBASE);
  // exposed white deck: joists, two ducts, suspended light strips, the teal bulkhead along the corridor glazing
  Q('white', 'y', SCE, CW, XF, SZ0, SZW, -1);
  for (let z = SZ0 + 1.0; z < SZW; z += 1.8) fx(CW, SCE - 0.3, z - 0.05, XF, SCE, z + 0.05, 'white');
  CYZ('vc', 52.2, SCE - 0.45, SZ0, SZW, 0.3, 10, c3(0xe4e4e0)); CYZ('vc', 55.0, SCE - 0.45, SZ0, SZW, 0.18, 8, c3(0xe4e4e0));
  for (const x of [51.6, 54.4]) {
    fx(x - 0.07, 5.865, SZ0 + 1.2, x + 0.07, 5.92, SZW - 1.2, 'vc', c3(0xdcdcd8)); Q('light', 'y', 5.86, x - 0.055, x + 0.055, SZ0 + 1.25, SZW - 1.25, -1);
    for (let z = SZ0 + 1.6; z < SZW - 1; z += 4.0) beam('vcS', [x, 5.92, z], [x, SCE - 0.3, z], 0.01, STEEL);
  }
  fx(CW, SCE - 1.1, SZ0, 51.0, SCE, SZW, 'vc', TEAL);
  // workstation pods (desks back to back, a screen, monitors, task chairs)
  for (const z of [4.0, 10.0, 16.0]) {
    const x = 51.9;
    fx(x - 0.75, F1 + 0.72, z - 1.5, x + 0.75, F1 + 0.76, z + 1.5, 'vc', W1);
    fx(x - 0.02, F1 + 0.76, z - 1.5, x + 0.02, F1 + 1.2, z + 1.5, 'fab', c3(0x7c8a96));
    for (const zz of [z - 1.48, z + 1.48]) fx(x - 0.7, F1, zz - 0.02, x + 0.7, F1 + 0.72, zz + 0.02, 'vc', c3(0x9a9ea4));
    hit(x - 0.75, z - 1.5, x + 0.75, z + 1.5, F1, F1 + 1.2);
    for (const s of [-1, 1]) for (const zz of [z - 0.75, z + 0.75]) {
      const mx = x + s * 0.2;
      fx(mx - 0.02, F1 + 0.95, zz - 0.27, mx + 0.02, F1 + 1.3, zz + 0.27, 'vc', BLK); SG('x', mx + s * 0.022, zz - 0.25, zz + 0.25, F1 + 0.97, F1 + 1.28, s, S.mon);
      tchair(x + s * 1.15, zz + (s > 0 ? 0.1 : -0.1), face(-s, 0));
    }
  }
  for (const z of [7.0, 13.0, 19.2, 25.0]) rtable(55.3, z);
  // booths: teal high-backed benches facing across an oak table
  for (const [z0, z1] of [[21.6, 23.9], [24.4, 26.7]]) {
    for (const [a, b, s] of [[z0, z0 + 0.55, 1], [z1 - 0.55, z1, -1]]) {
      fx(50.3, F1, a, 52.3, F1 + 0.45, b, 'fab', TEAL);
      const bz = s > 0 ? [a, a + 0.15] : [b - 0.15, b];
      fx(50.3, F1 + 0.45, bz[0], 52.3, F1 + 1.3, bz[1], 'fab', TEAL);
      hit(50.3, a, 52.3, b, F1, F1 + 1.3);
    }
    fx(50.5, F1 + 0.72, z0 + 0.7, 52.1, F1 + 0.76, z1 - 0.7, 'oak'); CY('vcS', 51.3, (z0 + z1) / 2, 0.05, F1, F1 + 0.72, 8, BLK, { top: false });
    hit(50.5, z0 + 0.7, 52.1, z1 - 0.7, F1, F1 + 0.76);
  }

  yield;
  // ================================================================ cross corridor 1H02 to the NW wing (LVT, tile ceiling), offices 136 / 134, a courtyard window
  Q('lvt', 'y', F1, K2X0, CX0, KZ, YZ, 1); TN('lvt', [K2X0, F1, 12], [31.5, F1, KZ], [K2X0, F1, KZ], [0, 1, 0]);
  hit(K2X0, SZ0, K2X1, YZ, F1 - 0.3, F1, fl); hit(K2X1, KZ, CX0, YZ, F1 - 0.3, F1, fl);
  Q('ceil', 'y', CCE, K2X0, CX0, KZ, YZ, -1); TN('ceil', [K2X0, CCE, 12], [31.5, CCE, KZ], [K2X0, CCE, KZ], [0, -1, 0]);
  Q('light', 'y', CCE - 0.005, 31.4, 45.9, 14.69, 14.81, -1);
  for (const x of [34.0, 38.5, 43.0]) dl(x, 15.6, CCE - 0.005, 0.08);
  WR('white', 'z', KZ, K2X1, CX0, F1, CCE, [[38.0, F1, 38.95, F1 + 2.3], [42.6, F1, 43.55, F1 + 2.3]], 1);
  door('z', KZ, 1, 38.0, 38.95, F1, { plaque: PL['136'] }); door('z', KZ, 1, 42.6, 43.55, F1, { plaque: PL['134'] });
  for (const [x0, x1] of [[K2X1, 38.0], [38.95, 42.6], [43.55, CX0]]) Q('vc', 'z', KZ + 0.005, x0, x1, F1, F1 + 0.1, 1, GBASE);
  WR('white', 'z', YZ, K2X0, CX0, F1, CCE, [[32.03, F1 + 0.9, 35.14, F1 + 2.75]], -1);
  wwin('z', YZ, -1, 32.03, 35.14, F1 + 0.9, F1 + 2.75, { cols: 2, rows: 1, fcol: ALU });
  Q('vc', 'z', YZ - 0.005, K2X0, CX0, F1, F1 + 0.1, -1, GBASE);
  SG('z', YZ - 0.012, 40.5, 41.5, F1 + 1.2, F1 + 1.7, -1, S.photo);
  // the lounge's downstand at the cross corridor's mouth
  Q('white', 'x', K2X0, 12, YZ, CCE, LCE, -1);

  // ================================================================ HKN hub 138 (11, Header12): glass front on 1H02, herringbone carpet, the door from the lounge
  Q('herr', 'y', F1, KW, K2X1, SZ0, 12, 1); Q('herr', 'y', F1, 31.5, K2X1, 12, KZ, 1); TN('herr', [K2X0, F1 + 0.001, 12], [31.5, F1 + 0.001, 12], [31.5, F1 + 0.001, KZ], [0, 1, 0]);
  Q('ceil', 'y', KCE, KW, K2X1, SZ0, KZ, -1);
  for (const x of [32.4, 34.8]) Q('light', 'y', KCE - 0.005, x - 0.06, x + 0.06, SZ0 + 0.8, KZ - 0.8, -1);
  // glass front (b 13) and the chamfer, aluminium framing, headers to each ceiling
  { const N = [-0.7, 0, 0.714], off = (p, s) => [p[0] + N[0] * s, p[2] + N[2] * s];
    Q('glass', 'z', KZ, 31.5, K2X1, F1 + 0.12, HG, 1);
    QN('glass', [K2X0, F1 + 0.12, 12], [31.5, F1 + 0.12, KZ], [31.5, HG, KZ], [K2X0, HG, 12], N);
    for (const x of [31.54, 32.7, 33.9, 35.1, K2X1 - 0.04]) fx(x - 0.035, F1, KZ - 0.04, x + 0.035, HG, KZ + 0.04, 'vcS', ALU);
    for (const [y0, y1] of [[F1, F1 + 0.12], [HG - 0.06, HG + 0.02]]) {
      fx(31.5, y0, KZ - 0.04, K2X1, y1, KZ + 0.04, 'vcS', ALU);
      beam('vcS', [K2X0, (y0 + y1) / 2, 12], [31.5, (y0 + y1) / 2, KZ], 0.08, ALU);
    }
    beam('vcS', [K2X0 + 0.03, F1, 12.03], [K2X0 + 0.03, HG, 12.03], 0.07, ALU);
    Q('white', 'z', KZ + 0.05, 31.5, K2X1, HG, CCE, 1); Q('white', 'z', KZ - 0.05, 31.5, K2X1, HG, KCE, -1);
    Q('white', 'y', HG, 31.5, K2X1, KZ - 0.05, KZ + 0.05, -1);
    QN('white', [K2X0, HG, 12], [31.5, HG, KZ], [31.5, CCE, KZ], [K2X0, CCE, 12], N);
    QN('white', [K2X0, HG, 12], [31.5, HG, KZ], [31.5, KCE, KZ], [K2X0, KCE, 12], [-N[0], 0, -N[2]]);
    hit(31.5, KZ - 0.05, K2X1, KZ + 0.05, F1, KCE);
    hitP([off([K2X0, 0, 12], 0.04), off([31.5, 0, KZ], 0.04), off([31.5, 0, KZ], -0.04), off([K2X0, 0, 12], -0.04)], F1, KCE);
    // the chapter-plaque frieze on the header (inside) and on the end wall, gold pennant strings across the glass (11)
    for (let x = 31.6; x < K2X1 - 0.5; x += 0.62) SG('z', KZ - 0.055, x, x + 0.46, 5.8, 6.32, -1, S.hkn);
    for (let z = 0.8; z < KZ - 0.5; z += 0.62) SG('x', K2X1 - 0.012, z, z + 0.46, 5.8, 6.32, -1, S.hkn);
    for (let x = 31.7; x < K2X1 - 0.3; x += 0.34) for (const sn of [1, -1]) TN('vc', [x, 5.25, 12.82], [x + 0.24, 5.25, 12.82], [x + 0.12, 4.98, 12.82], [0, 0, sn], GOLD);
    beam('vcS', [31.6, 5.26, 12.82], [K2X1 - 0.1, 5.26, 12.82], 0.008, BLK);
  }
  // the south wall (lounge 141 side blue, HKN side white) with the red-wood door, swung open into the hub
  { const D = [6.9, 7.9];
    WR('vc', 'x', K2X0, LZ0, 12, F1, LCE, [[D[0], F1, D[1], F1 + 2.3]], -1, BLUEW);
    WR('white', 'x', KW, SZ0, 12, F1, KCE, [[D[0], F1, D[1], F1 + 2.3]], 1);
    for (const [z, n] of [[D[0], 1], [D[1], -1]]) Q('oak', 'z', z, K2X0, KW, F1, F1 + 2.3, n, RWOOD);
    Q('oak', 'y', F1 + 2.3, K2X0, KW, D[0], D[1], -1, RWOOD);
    Q('oak', 'z', D[1] - 0.05, KW + 0.03, KW + 0.95, F1, F1 + 2.3, -1, RWOOD); Q('oak', 'z', D[1] - 0.01, KW + 0.03, KW + 0.95, F1, F1 + 2.3, 1, RWOOD);
    Q('oak', 'x', KW + 0.95, D[1] - 0.05, D[1] - 0.01, F1, F1 + 2.3, 1, RWOOD);
    Q('vcS', 'z', D[1] - 0.055, KW + 0.45, KW + 0.65, F1 + 0.9, F1 + 2.0, -1, PANE);
    beam('vcS', [KW + 0.8, F1 + 1.0, D[1] - 0.12], [KW + 0.8, F1 + 1.0, D[1] - 0.05], 0.025, STEEL);
    hit(KW + 0.01, D[1] - 0.07, KW + 0.97, D[1], F1, F1 + 2.3);
    SG('x', K2X0 - 0.012, 6.4, 8.4, F1 + 2.45, F1 + 2.95, -1, S.hkns);
    hit(K2X0, SZ0, KW, D[0], F1, LCE); hit(K2X0, D[1], KW, 12, F1, LCE); hit(K2X0, D[0], KW, D[1], F1 + 2.3, LCE, fl);
    for (const [z0, z1] of [[LZ0, D[0]], [D[1], 12]]) Q('vc', 'x', K2X0 - 0.005, z0, z1, F1, F1 + 0.1, -1, GBASE);
    for (const [z0, z1] of [[SZ0, D[0]], [D[1], 12]]) Q('vc', 'x', KW + 0.005, z0, z1, F1, F1 + 0.1, 1, GBASE);
  }
  // the end wall (TV, a counter) and the NW wall (two shaded windows)
  Q('white', 'x', K2X1, SZ0, KZ, F1, KCE, -1); Q('vc', 'x', K2X1 - 0.005, SZ0, KZ, F1, F1 + 0.1, -1, GBASE);
  fx(K2X1 - 0.06, F1 + 1.4, 2.5, K2X1, F1 + 2.25, 4.2, 'vc', BLK); SG('x', K2X1 - 0.062, 2.55, 4.15, F1 + 1.44, F1 + 2.21, -1, S.htv);
  WR('white', 'z', SZ0, KW, K2X1, F1, KCE, [[31.09, WY0, 32.81, WY1], [34.54, WY0, 36.2, WY1]], 1);
  for (const [a, b] of [[31.09, 32.81], [34.54, 36.2]]) wwin('z', SZ0, 1, a, b, WY0, WY1, { dep: 0.2, shade: 0.55 });
  Q('vc', 'z', SZ0 + 0.005, KW, K2X1, F1, F1 + 0.1, 1, GBASE);
  // white counters on black posts along the glass and the end wall, white stools (11)
  { const ct = (x0, z0, x1, z1) => { fx(x0, F1 + 1.0, z0, x1, F1 + 1.05, z1, 'vc', W1); hit(x0, z0, x1, z1, F1 + 0.95, F1 + 1.05); };
    const post = (x, z) => { CY('vcS', x, z, 0.045, F1, F1 + 1.0, 8, BLK, { top: false }); hitP(ring(x, z, 0.06, 6), F1, F1 + 1.0); };
    ct(31.7, 12.2, 36.1, 12.85); ct(35.65, 5.0, 36.25, 11.5);
    for (const x of [32.0, 33.9, 35.8]) post(x, 12.52);
    for (const z of [5.3, 8.25, 11.2]) post(35.95, z);
    for (const x of [32.3, 33.4, 34.5, 35.5]) stool(x, 11.85, face(0, 1), W1, F1, 0.7);
    for (const z of [5.8, 7.0, 8.2, 9.4, 10.6]) stool(35.3, z, face(1, 0), W1, F1, 0.7);
  }
  // the LOUNGE OPEN table: pale oak top and side on a white slab end, the sticker and a chess board (11)
  { const x0 = 32.6, x1 = 34.3, z0 = 8.6, z1 = 9.4;
    fx(x0, F1 + 0.98, z0, x1, F1 + 1.03, z1, 'oak'); fx(x0, F1, z0, x0 + 0.05, F1 + 0.98, z1, 'oak'); fx(x1 - 0.06, F1, z0, x1, F1 + 0.98, z1, 'vc', W1);
    fx(x0, F1 + 0.1, z0 + 0.38, x1, F1 + 0.98, z0 + 0.42, 'oak');
    SGY(x1 - 0.5, z0 + 0.15, x1 - 0.1, z0 + 0.65, F1 + 1.032, S.stk); SGY(x0 + 0.2, z0 + 0.25, x0 + 0.55, z0 + 0.6, F1 + 1.032, S.chess);
    hit(x0, z0, x1, z1, F1, F1 + 1.03);
    stool(x0 + 0.5, z0 - 0.45, face(0, 1), W1, F1, 0.7); stool(x1 - 0.4, z1 + 0.45, face(0, -1), W1, F1, 0.7);
  }
  // sofa under the NW windows, round tables with white stools
  { const y = F1, SF = c3(0x5a6070);
    fx(32.0, y, 0.48, 34.8, y + 0.42, 1.3, 'fab', SF); fx(32.0, y + 0.42, 0.48, 34.8, y + 0.85, 0.72, 'fab', SF);
    for (const x of [32.0, 34.6]) fx(x, y, 0.48, x + 0.2, y + 0.62, 1.3, 'fab', c3(0x4c5262));
    hit(32.0, 0.48, 34.8, 1.3, y, y + 0.85);
    for (const [x, z] of [[31.9, 3.4], [34.0, 5.8]]) {
      CY('oak', x, z, 0.55, y + 0.72, y + 0.75, 18); CY('vcS', x, z, 0.04, y, y + 0.72, 8, W1, { top: false }); CY('vcS', x, z, 0.3, y, y + 0.02, 12, W1); hitP(ring(x, z, 0.55, 10), y, y + 0.75);
      for (const a of [0.6, 2.2, 3.8, 5.4]) { const cx = x + Math.cos(a) * 0.85, cz = z + Math.sin(a) * 0.85; stool(cx, cz, face(x - cx, z - cz), W1, y, 0.45); }
    }
  }

  yield;
  // ================================================================ undergraduate teaming lounge 141 (8, 9, 7): blue walls, black deck, the gold cloud, steel windows
  // the NE wall (b 6.6): restrooms 142 / 140, the 1S02 stair door, the cartoon, the room plate
  WR('vc', 'z', LZ0, LX, K2X0, F1, LCE, [[22.6, F1, 23.5, F1 + 2.3], [24.6, F1, 25.5, F1 + 2.3], [28.4, F1, 29.4, F1 + 2.3]], 1, BLUEW);
  door('z', LZ0, 1, 22.6, 23.5, F1, { k: 'vc', col: c3(0xd8d8d4), plaque: PL['142'] }); door('z', LZ0, 1, 24.6, 25.5, F1, { k: 'vc', col: c3(0xd8d8d4), plaque: PL['140'] });
  door('z', LZ0, 1, 28.4, 29.4, F1, { k: 'vc', col: c3(0x8a8e94), frame: DST, vis: true });
  SG('z', LZ0 + 0.012, 28.6, 29.2, F1 + 2.45, F1 + 2.75, 1, S.exit);
  fx(26.05, F1 + 1.15, LZ0, 27.15, F1 + 2.25, LZ0 + 0.03, 'vc', BLK); SG('z', LZ0 + 0.032, 26.1, 27.1, F1 + 1.2, F1 + 2.2, 1, S.cart);
  SG('z', LZ0 + 0.012, 27.4, 28.1, F1 + 1.45, F1 + 1.625, 1, S.room);
  for (const [x0, x1] of [[SX1, 22.6], [23.5, 24.6], [25.5, 28.4], [29.4, K2X0]]) Q('vc', 'z', LZ0 + 0.005, x0, x1, F1, F1 + 0.1, 1, GBASE);
  // the courtyard wall (b 16.5): three steel windows onto the light well
  { const W = [[21.15, 23.74], [24.78, 27.37], [28.2, 30.3]];
    WR('vc', 'z', YZ, LX, K2X0, F1, LCE, W.map(([a, b]) => [a, WY0, b, 6.6]), -1, BLUEW);
    for (const [a, b] of W) wwin('z', YZ, -1, a, b, WY0, 6.6, { cols: 4, rows: 3 });
    Q('vc', 'z', YZ - 0.005, LX, K2X0, F1, F1 + 0.1, -1, GBASE);
  }
  // the SW wall (a 20): the opening at the top of the steps, the wing lettering
  WR('vc', 'x', LX, LZ0, LDN, F1, CCE, [[OP0, UPW, OP1, UPW + 2.3]], 1, BLUEW); WR('vc', 'x', LX, LDN, YZ, F1, LCE, [], 1, BLUEW);
  Q('vc', 'x', LX + 0.005, 10.2, YZ, F1, F1 + 0.1, 1, GBASE);
  SG('x', LX + 0.012, 10.8, 14.8, F1 + 1.35, F1 + 2.3, 1, S.wing);
  for (const [z, n] of [[OP0, 1], [OP1, -1]]) Q('white', 'z', z, 19.7, LX, UPW, UPW + 2.3, n);
  Q('white', 'y', UPW + 2.3, 19.7, LX, OP0, OP1, -1); Q('terr', 'y', UPW, 19.7, LX, OP0, OP1, 1, GTER);
  hit(19.7, LZ0, LX, OP0, F1 - 0.5, LCE); hit(19.7, OP1, LX, YZ, F1 - 0.5, LCE); hit(19.7, OP0, LX, OP1, UPW + 2.3, LCE, fl); hit(19.7, OP0, LX, OP1, F1 - 0.5, UPW, fl);
  // ceiling: tile strip over the walkway with a linear LED, white downstand, black deck with joists and ducts
  Q('ceil', 'y', CCE, LX, K2X0, LZ0, LDN, -1);
  Q('light', 'y', CCE - 0.005, 21.0, 29.9, 8.04, 8.16, -1);
  Q('white', 'z', LDN, LX, K2X0, CCE, LCE, 1);
  Q('vc', 'y', LCE, LX, K2X0, LDN, YZ, -1, BLK);
  for (let x = LX + 1.0; x < K2X0; x += 1.5) fx(x - 0.05, LCE - 0.3, LDN, x + 0.05, LCE, YZ, 'vc', BLK);
  CYX('vc', LCE - 0.55, 11.2, LX, K2X0, 0.32, 10, c3(0x1c1d20)); CYX('vc', LCE - 0.45, 15.2, LX, K2X0, 0.2, 8, c3(0x1c1d20));
  for (let x = LX + 1.6; x < K2X0; x += 3.0) beam('vcS', [x, LCE - 0.88, 11.2], [x, LCE - 0.88, 13.4], 0.05, c3(0x202124));
  // the cloud: ~20 folded gold panels (a four-facet fold each) over the seating
  { const R = rng(160);
    for (let i = 0; i < 20; i++) {
      const cx = 21.6 + R() * 7.6, cz = 10.6 + R() * 5.0, y = 5.6 + R() * 0.7, s = 0.75 + R() * 0.5, ry = R() * Math.PI, f = 0.18 + R() * 0.14;
      const P = (lx, lz, dy) => { const p = L(cx, cz, ry, lx, lz); return [p[0], y + dy, p[1]]; };
      const c = P(0, 0, f), q = [P(-s, 0, 0.12 * (R() - 0.5)), P(0, -s * 0.7, -f * 0.4), P(s, 0, 0.12 * (R() - 0.5)), P(0, s * 0.7, -f * 0.4)];
      // each facet faces down; shade it by which side it turns to (the windows, +z), alternating so the fold reads
      for (let k = 0; k < 4; k++) {
        const a = q[k], b = q[(k + 1) % 4];
        let n = crs(sub(a, c), sub(b, c)); if (n[1] > 0) n = [-n[0], -n[1], -n[2]];
        const h = Math.hypot(n[0], n[2]) || 1, t = Math.min(1, Math.max(0, 0.5 + 0.4 * (n[2] * 0.85 + n[0] * 0.53) / h + (k % 2 ? -0.22 : 0.22)));
        TN('gold', c, a, b, n, [FOLD0[0] + (FOLD1[0] - FOLD0[0]) * t, FOLD0[1] + (FOLD1[1] - FOLD0[1]) * t, FOLD0[2] + (FOLD1[2] - FOLD0[2]) * t]);
      }
      beam('vcS', [cx, y + f, cz], [cx, LCE - 0.3, cz], 0.008, BLK);
    }
    // black cylinder cans among the panels (8)
    for (const [x, z, y] of [[22.0, 10.8, 5.7], [23.6, 14.4, 5.9], [25.2, 11.2, 5.6], [26.4, 15.2, 5.8], [27.8, 11.6, 5.95], [29.0, 14.2, 5.75], [24.4, 12.8, 6.0], [21.8, 15.0, 5.85], [28.6, 10.6, 6.05]]) {
      CY('vc', x, z, 0.12, y, y + 0.55, 10, BLK); dl(x, z, y - 0.002, 0.1); beam('vcS', [x, y + 0.55, z], [x, LCE - 0.3, z], 0.012, BLK);
    }
  }
  // floor: grey LVT walkway meeting charcoal carpet on a curve (8); terrazzo steps with steel nosings up to the raised landing
  { const zb = (x) => 9.8 + 0.8 * Math.sin((Math.PI * (x - SX1)) / (K2X0 - SX1)), N = 12;
    for (let i = 0; i < N; i++) {
      const xa = SX1 + ((K2X0 - SX1) * i) / N, xb = SX1 + ((K2X0 - SX1) * (i + 1)) / N, za = zb(xa), zc = zb(xb);
      QN('lvt', [xa, F1, LZ0], [xb, F1, LZ0], [xb, F1, zc], [xa, F1, za], [0, 1, 0], null, [[xa, LZ0], [xb, LZ0], [xb, zc], [xa, za]]);
      QN('carp', [xa, F1, za], [xb, F1, zc], [xb, F1, YZ], [xa, F1, YZ], [0, 1, 0], CHAR, [[xa, za], [xb, zc], [xb, YZ], [xa, YZ]]);
    }
    Q('carp', 'y', F1, LX, SX1, 10.2, YZ, 1, CHAR);
    hit(LX, LZ0, K2X0, YZ, F1 - 0.3, F1, fl);
  }
  { const ZS = 10.0;
    tread(22.07, SX1, LZ0, ZS, F1 + 0.16, 0.16, SX1, 1, F1 - 0.3);
    tread(21.75, 22.07, LZ0, ZS, F1 + 0.32, 0.16, 22.07, 1, F1 - 0.3);
    tread(SX0, 21.75, LZ0, ZS, F1 + 0.48, 0.16, 21.75, 1, F1 - 0.3);
    Q('terr', 'y', UPW, LX, SX0, LZ0, ZS, 1, GTER); Q('terr', 'x', SX0, LZ0, ZS, UPW - 0.16, UPW, 1, DTER);
    fx(SX0 - 0.05, UPW - 0.012, LZ0, SX0 + 0.006, UPW + 0.004, ZS, 'vcS', STEEL);
    hit(LX, LZ0, SX0, ZS, F1 - 0.3, UPW, fl);
    // white half-wall between the steps and the carpet, a steel rail on it and on the NE wall
    fx(LX, F1, ZS, SX1, UPW + 1.0, ZS + 0.2, 'white'); hit(LX, ZS, SX1, ZS + 0.2, F1, UPW + 1.0);
    Q('white', 'x', SX1, ZS, ZS + 0.2, F1, UPW + 1.0, 1);
    beam('vcS', [SX1 + 0.1, F1 + 0.9, LZ0 + 0.07], [LX + 0.3, UPW + 0.9, LZ0 + 0.07], 0.04, STEEL);
    beam('vcS', [SX1 + 0.1, F1 + 0.9, ZS - 0.07], [SX0, UPW + 0.9, ZS - 0.07], 0.04, STEEL);
  }
  // furniture: tan leather sectional under the windows (8), white tables with blue armchairs, a pale oak high-top
  { const y = F1, z0 = 15.4, z1 = YZ - 0.05, x0 = 21.0, x1 = 27.8, DK = c3(0x7a4c28);
    fx(x0, y, z0, x1, y + 0.3, z1, 'leath', DK);
    for (let x = x0 + 0.9; x + 0.935 <= x1 - 0.86; x += 0.95) { fx(x + 0.015, y + 0.3, z0 + 0.02, x + 0.935, y + 0.44, z1 - 0.3, 'leath', TAN); fx(x + 0.015, y + 0.3, z1 - 0.3, x + 0.935, y + 0.82, z1 - 0.06, 'leath', TAN); }
    for (const [xa, xb] of [[x0, x0 + 0.88], [x1 - 0.88, x1]]) {
      fx(xa, y, 14.3, xb, y + 0.3, z0, 'leath', DK);
      fx(xa + 0.02, y + 0.3, 14.32, xb - 0.02, y + 0.44, z1 - 0.3, 'leath', TAN);
      const xw = xa === x0 ? [x0, x0 + 0.24] : [x1 - 0.24, x1];
      fx(xw[0], y + 0.3, 14.3, xw[1], y + 0.8, z1, 'leath', TAN);
      fx(xa + 0.02, y + 0.3, z1 - 0.3, xb - 0.02, y + 0.82, z1 - 0.06, 'leath', TAN);
      hit(xa, 14.3, xb, z1, y, y + 0.82);
    }
    hit(x0, z0, x1, z1, y, y + 0.82);
  }
  wtable(24.4, 13.9, 1.2, 0.75); bchair(23.2, 12.85, face(1.2, 1.05)); bchair(25.6, 12.85, face(-1.2, 1.05), CUSH2);
  wtable(28.9, 11.6, 1.1, 0.7); bchair(28.9, 12.75, face(0, -1)); bchair(27.75, 11.6, face(1, 0), CUSH2);
  hightopA(10.75, 23.2, 26.4);
  fx(K2X0 - 0.06, F1 + 1.4, 9.2, K2X0, F1 + 2.25, 10.7, 'vc', BLK); SG('x', K2X0 - 0.062, 9.25, 10.65, F1 + 1.44, F1 + 2.21, -1, S.htv);

  yield;
  // ================================================================ collaboration area (part of 1H08; 8, 3): raised, green carpet, green wall, white exposed deck
  Q('carp', 'y', UPW, PX0, 19.7, PZ0, YZ, 1, GRNC); hit(PX0, PZ0, 19.7, YZ, F1 - 0.5, UPW, fl);
  Q('vc', 'x', PX0, PZ0, YZ, UPW, PCE, 1, GRNW);
  Q('white', 'z', PZ0, PX0, 19.7, UPW, PCE, 1); Q('white', 'z', YZ, PX0, 19.7, UPW, PCE, -1);
  WR('white', 'x', 19.7, PZ0, YZ, UPW, PCE, [[OP0, UPW, OP1, UPW + 2.3]], -1);
  for (const [z, n] of [[PZ0 + 0.005, 1], [YZ - 0.005, -1]]) Q('vc', 'z', z, PX0, 19.7, UPW, UPW + 0.1, n, GBASE);
  for (const [z0, z1] of [[PZ0, OP0], [OP1, YZ]]) Q('vc', 'x', 19.7 - 0.005, z0, z1, UPW, UPW + 0.1, -1, GBASE);
  Q('white', 'y', PCE, PX0, 19.7, PZ0, YZ, -1);
  CYZ('vc', 16.0, PCE - 0.45, PZ0, YZ, 0.3, 10, c3(0xe4e4e0)); CYZ('vc', 18.2, PCE - 0.35, PZ0, YZ, 0.18, 8, c3(0xe4e4e0));
  for (let z = PZ0 + 1.2; z < YZ; z += 1.8) fx(PX0, PCE - 0.25, z - 0.05, 19.7, PCE, z + 0.05, 'white');
  for (const [x, z] of [[15.2, 6.4], [17.1, 6.4], [15.2, 9.8], [17.1, 9.8], [15.2, 13.2], [17.1, 13.2], [19.0, 11.5], [19.0, 14.6]]) {
    CY('vc', x, z, 0.11, UPW + 2.6, UPW + 3.15, 10, BLK); dl(x, z, UPW + 2.598, 0.09); beam('vcS', [x, UPW + 3.15, z], [x, PCE - 0.25, z], 0.012, BLK);
  }
  fx(PX0, UPW + 0.85, 6.0, PX0 + 0.03, UPW + 2.05, 8.4, 'vcS', ALU); SG('x', PX0 + 0.032, 6.04, 8.36, UPW + 0.89, UPW + 2.01, 1, S.wb);
  fx(PX0, UPW + 1.0, 11.4, PX0 + 0.06, UPW + 1.85, 12.9, 'vc', BLK); SG('x', PX0 + 0.062, 11.44, 12.86, UPW + 1.03, UPW + 1.82, 1, S.tv);
  rtable(16.6, 6.8, 4, Math.PI / 4, UPW); rtable(16.4, 10.4, 4, Math.PI / 4, UPW); rtable(17.2, 13.3, 3, Math.PI / 2, UPW);
  fx(15.0, UPW + 1.0, 15.75, 18.4, UPW + 1.04, 16.35, 'oak'); hit(15.0, 15.75, 18.4, 16.35, UPW, UPW + 1.04);
  for (const x of [15.1, 18.25]) fx(x, UPW, 15.78, x + 0.05, UPW + 1.0, 16.32, 'vc', W1);
  for (const x of [15.6, 16.7, 17.8]) stool(x, 15.35, face(0, 1), WOVEN, UPW, 0.66);
  CY('vc', 19.1, 5.2, 0.28, UPW, UPW + 0.5, 12, MAT); fx(18.9, UPW + 0.5, 5.0, 19.3, UPW + 1.6, 5.4, 'fab', PLANT); hitP(ring(19.1, 5.2, 0.3, 8), UPW, UPW + 1.6);

  yield;
  // ================================================================ the courtyard light well (seen through the windows, not walkable): brick, gravel, shrubs, sky
  { const Y0 = F1 - 0.5;
    WR('brick', 'z', WZ0, WX0, WX1, Y0, WTOP, [[21.15, WY0, 23.74, 6.6], [24.78, WY0, 27.37, 6.6], [28.2, WY0, 30.3, 6.6], [32.03, F1 + 0.9, 35.14, F1 + 2.75]], 1);
    WR('brick', 'x', WX1, WZ0, WZ1, Y0, WTOP, [[18.31, F1 + 0.9, 19.66, F1 + 2.75], [21.4, F1 + 0.9, 22.95, F1 + 2.75]], -1);
    Q('brick', 'z', WZ1, WX0, WX1, Y0, WTOP, -1); Q('brick', 'x', WX0, WZ0, WZ1, Y0, WTOP, 1);
    for (let x = 20.6; x < WX1 - 1.5; x += 3.0) { Q('vcS', 'z', WZ1 - 0.01, x, x + 1.4, F1 + 0.9, F1 + 2.75, -1, PANE); fx(x - 0.05, F1 + 0.84, WZ1 - 0.12, x + 1.45, F1 + 0.9, WZ1, 'vc', CREAM); }
    for (let z = 18.2; z < WZ1 - 1.5; z += 3.0) { Q('vcS', 'x', WX0 + 0.01, z, z + 1.4, F1 + 0.9, F1 + 2.75, 1, PANE); fx(WX0, F1 + 0.84, z - 0.05, WX0 + 0.12, F1 + 0.9, z + 1.45, 'vc', CREAM); }
    Q('terr', 'y', Y0, WX0, WX1, WZ0, WZ1, 1, c3(0x7c776c));
    for (const [x, z, r] of [[23.0, 24.6, 0.9], [29.5, 19.4, 0.7], [35.5, 24.8, 1.0], [41.8, 19.6, 0.8], [44.6, 25.2, 0.7]]) fx(x - r, Y0, z - r * 0.8, x + r, Y0 + r * 1.1, z + r * 0.8, 'fab', PLANT);
    Q('sky', 'y', WTOP - 0.32, WX0, WX1, WZ0, WZ1, -1); // (under bhee.js's 7 m infill roof slab, 0.25 thick)
  }
  // ================================================================ front bays 4..7 (behind 126 / 122): glass and drawn blinds facing the street (bhee.js veils its glass)
  for (const c of BWIN) {
    Q('glass', 'x', XG, c - WH2, c + WH2, WY0, WY1, 1);
    Q('vc', 'x', XG - 0.035, c - WH2, c + WH2, WY0, WY1, 1, CUSH2);
    for (let y = WY0 + 0.1; y < WY1 - 0.05; y += 0.14) Q('vc', 'x', XG - 0.033, c - WH2, c + WH2, y, y + 0.014, 1, c3(0xb8b1a2));
  }

  yield;
  // ---------------------------------------------------------------- outside: the entrance steps and rails become solid (bhee.js draws them)
  // three 0.15 steps (bhee.js steps(): landing 1.5, run 0.35) over s cen(8)-1.7..cen(10)+1.7 (b = 69.4 - s), the four hand rails
  { const za = cen(10) - 1.7, zb = cen(8) + 1.7;
    for (let k = 0; k < 3; k++) hit(57.0, za, 57 + 1.5 + 0.35 * (2 - k), zb, -0.5, 0.15 * (k + 1), fl);
    for (const z of [cen(8) + 1.45, edg(9), edg(10), cen(10) - 1.45]) hit(58.25, z - 0.04, 59.75, z + 0.04, 0, 1.4); }
  // the keyhole cuts the RING full height at the centre door's channel: close it above the door head (else the mid landing walks out)
  hit(XF, DZ0, 57.0, DZ1, DY, HCE);
  // ---------------------------------------------------------------- lights (8), pools
  const lt = (x, y, z, i, d) => K.light(x, y, z, { intensity: i, distance: d, color: 0xffe2c0, decay: 1.6 });
  lt(52.0, 8.4, 34.7, 26, 20); // stair hall
  lt(47.8, 5.4, 19.0, 16, 14); lt(48.0, 5.4, 43.0, 16, 13); // corridor 1H01
  lt(53.2, 6.2, 8.0, 20, 14); lt(53.2, 6.2, 22.0, 20, 14); // studio 130
  lt(33.4, 6.0, 6.5, 22, 13); // HKN
  lt(25.0, 6.2, 12.4, 22, 14); // lounge
  lt(17.0, 6.2, 10.5, 20, 13); // collaboration area
  for (const [x, z, r, i, y] of [[54.9, 34.7, 2.6, 0.12, E], [48, 19, 2.4, 0.12, F1], [48, 43, 2.4, 0.12, F1], [53.2, 8, 3, 0.1, F1], [53.2, 22, 3, 0.1, F1], [33.4, 6.5, 3, 0.12, F1], [25, 12.4, 3.4, 0.1, F1], [17, 10.5, 3, 0.1, UPW]])
    K.lightPool(x, z, r, { y: y + 0.012, intensity: i });

  // ---------------------------------------------------------------- camera containment (4 m cells: the frame is yawed), nav
  const cells = (x0, x1, z0, z1, y0, y1, st = 4) => {
    const nx = Math.max(1, Math.round((x1 - x0) / st)), nz = Math.max(1, Math.round((z1 - z0) / st));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.interior({ x0: x0 + ((x1 - x0) * i) / nx, z0: z0 + ((z1 - z0) * j) / nz, x1: x0 + ((x1 - x0) * (i + 1)) / nx, z1: z0 + ((z1 - z0) * (j + 1)) / nz }, y0, y1);
  };
  cells(CX1, XF, HZ0, HZ1, G - 0.5, HCE); // stair hall
  cells(F2X, CX1, HZ0, HZ1, CCE, HCE); // over the corridor at the second-floor landing
  cells(CX0, CX1, CZ0, CZ1, F1 - 0.5, CCE); // corridor 1H01
  cells(CW, XF, SZ0, SZW, F1 - 0.5, SCE); // studio 130
  cells(K2X0, CX0, KZ, YZ, F1 - 0.5, CCE); // 1H02
  cells(KW, K2X1, SZ0, KZ, F1 - 0.5, KCE); // HKN 138
  cells(LX, K2X0, LZ0, YZ, F1 - 0.5, LCE); // lounge 141
  cells(PX0, 19.7, PZ0, YZ, F1 - 0.5, PCE); // collaboration area
  K.interior({ x0: XF, z0: DZ0, x1: 57.0, z1: DZ1 }, 0, DY);
  if (dry) {
    const nav = (ax, az, bx, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
    nav(62, DC[1], LX0, DC[1], 1.6);
    nav(LX0, DC[1], CX1 - 0.5, DC[1], 3.0);
    nav(48.0, CZ0 + 0.6, 48.0, CZ1 - 0.6, 2.0);
    nav(48.0, 28.2, 53.8, 28.2, 0.9);
    nav(53.8, 28.2, 53.8, 2.5, 0.9);
    nav(46.9, 14.75, 31.0, 14.75, 2.4);
    nav(31.0, 14.75, 29.9, 13.5, 1.0);
    nav(29.9, 13.5, 29.9, 8.3, 0.9);
    nav(29.9, 8.3, 22.6, 8.3, 1.6);
    nav(29.5, 7.4, 33.5, 7.4, 0.9);
    nav(22.6, 8.45, 16.0, 8.45, 1.4);
  }
}
