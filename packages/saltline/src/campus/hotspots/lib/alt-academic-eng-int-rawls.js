// Rawls Hall (rawls): walk-in atrium behind the west door on Grant Street (team alt/academic-eng, in alt/academic-core's
// rawls.js by the krannert.js precedent: a lib plus a small hook). Lazy interior (hifi/hotspots.js "Lazy interiors":
// colliders eager, meshes lazy): rawlsInterior() runs plan() once on a DRY interior kit (colliders, interiorBoxes, navOpen,
// light descriptors) and returns build(), which re-runs plan() on a MESH-ONLY kit with the real materials, sliced (plan is a
// function*, yields between parts; the kit's runPlan builds ~6 ms a frame) the first time the camera comes near; the two
// canvases are painted one per slice in interior.warm. plan() is deterministic (seeded rng only).
// Frame: world metres (origin [0, 0], yaw 0), x east, z south, y above grade (rawls.js is not terrain-aware).
// Refs (reference/alt/rawls/interior/, sources.txt): r3d835368 (looking up the atrium: curving cream balcony fascias with
// glass guards and cherry rails, warm-lit soffits, tan columns, a bridge, the white ribbed barrel vault, punched windows in
// the cream south wall, the cherry stair block), rf02479ad (the stair rising beside a tall stepped cherry wall, steel rails,
// dark carpet treads), r15748b62 (rendering from the upper west end: the vault, bridges, tall cherry panels on an end wall,
// lounge clusters on a dark carpet), rbed4cc58 / r706c2950 (looking down: blue-grey pilasters between cream panels and cherry
// doors on the balcony back walls, curved glass guards, the stair between its cheeks), r98c63a73 / ra6bf471c (cherry slat
// walls stepped beside the stair, cove-lit balconies, wood-sleeved columns, glazed corner).
// No floor plan was found, so the layout is INFERRED (documented in docs/alt/academic-eng/interiors.md): a lobby x 332.2..
// 340.6 behind the double door (z 381..383), the atrium x 332.2..376.6 / z 385.8..399 under the wave roof, balconies on the
// north side at the four upper floors (4.9, 8.82, 12.74, 16.66) with wave-shaped edges, a 28-riser stair up to the first
// balcony, two bridges to the south wall (8.82 and 12.74), a colonnade of six tan columns, lounges and a café on the floor.
import { Color, MeshStandardMaterial } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';
import { currentTod } from '../../env/sky.js';

// rawls.js values (the lib does not import its module): the wave roof underside
const ZE = 385.0, RS = 21.4, RT = 0.6, XW = 331.7;
const prof = (s) => (s <= 15.0 ? 24.6 + 3.9 * Math.sin((Math.PI / 2) * (s / 15.0)) : ((t) => 28.5 - 0.6 * t * t - 0.9 * t ** 4)((s - 15.0) / 6.4));
const yUnder = (z) => prof(Math.max(0, Math.min(RS, z - ZE))) - RT;

// ---------------------------------------------------------------- plan (world x, z)
/** layout rawls.js carves its shell solids around: door plane / lobby / atrium (x, z), lobby ceiling */
export const RAWLS_INT = { XD: 332.2, LX1: 340.6, LZ0: 378.9, AZ0: 385.8, AX1: 376.6, AZ1: 399.0, LC: 4.4, DZ0: 380.0, DZ1: 384.0, DH: 2.62 };
const { XD, LX1, LZ0, AZ0, AX1, AZ1, LC, DZ0, DZ1, DH } = RAWLS_INT;
const FY = 0.04, ST = 0.5, LV = [4.9, 8.82, 12.74, 16.66], RF = 20.58, CT = RF - ST; // floor, slab, levels, roof slab, its soffit
const yV = (z) => yUnder(z) - 0.2; // the vault, just under the wave roof's soffit
const WIN = [[333.4, 336.2], [337.2, 339.8]], WY0 = 0.45, WY1 = 4.25, ZG = 378.71; // State St storefronts seen from inside
// balcony edges (z of the guard line) per level; the roof slab's edge is straight
const cw = (x, p, a, ph = 0) => 390.2 + a * (0.5 - 0.5 * Math.cos((2 * Math.PI * (x - XD)) / p + ph));
const EDGE = [
  (x) => (x < 352 ? 390.2 : 390.2 + 0.9 * Math.sin((Math.PI * (x - 352)) / 24.6)),
  (x) => cw(x, 22.2, 1.4),
  (x) => cw(x, 22.2, 1.0, Math.PI),
  (x) => cw(x, 14.8, 0.7),
  () => 390.6,
];
// the stair: 28 risers from the floor to the first balcony, rising east; landing; the stepped cherry cheek block on its south
const NR = 28, RH = (LV[0] - FY) / NR, TR = 0.28, SX0 = 338.6, SZ0 = 390.45, SZ1 = 392.25, SXL = SX0 + TR * (NR - 1), SXE = 348.6, CZ1 = 392.65;
const yS = (x) => FY + RH + ((x - SX0) / TR) * RH; // the nosing line
const CHEEK = [[338.3, 341.0, 2.6], [341.0, 343.7, 4.3], [343.7, SXE, 6.0]];
const COLX = [336.0, 343.4, 350.8, 358.2, 365.6, 373.0], COLZ = 389.75, COLR = 0.36;
const BRIDGE = [[1, 361.6, 364.6], [2, 343.2, 346.2]]; // [level, x0, x1]
const GAPS = [[[SXL, SXE]], [[361.6, 364.6]], [[343.2, 346.2]], [], []]; // no guard where the landing / a bridge joins
const WX = Array.from({ length: 12 }, (_, k) => 334.05 + 3.7 * k); // south wall window centres (all four upper floors)

const c3 = (h) => new Color(h).toArray();
// polish (coordinator, 6 Dec): honey cherry (refs rf02479ad / r15748b62), not orange-red; the carpet a mid charcoal that
// catches light (its canvas carries the speckle; CARP / CARPD only shade it)
const W1 = c3(0xffffff), CHERRY = c3(0xdab896), TAN = c3(0xf8e2c0), DOORW = c3(0xbc9068), CARP = c3(0xeef0f4), CARPD = c3(0xdadde4);
const GROOVE = c3(0x80603e), RISER = c3(0x8c909c), COLT = c3(0xf2dcb4);
const SLATE = c3(0x7c7e82), SLATED = c3(0x55575b), FASC = c3(0xfffcf6), WARM = c3(0xffd29a), PIL = c3(0xa4b8cc), BAND = c3(0xf2e4cc);
const STEEL = c3(0xc6cacd), DST = c3(0x2e3034), GFR = c3(0x4f625f), PANE = c3(0x262e36), NAVY = c3(0x25355a), NAVY2 = c3(0x30436c);
const MAT = c3(0x34363a), RIB = c3(0x8c9094), TYMP = c3(0xe8eef2), CAFE = c3(0xf2eee6), PLANT = c3(0x3f6a34), POT = c3(0x3a3c40);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** quad with an outward normal (flips the winding when needed); col: vertex colour for coloured buckets */
const qn = (B, a, b, c, d, n, uvs, col) => {
  if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) B.q(a, b, c, d, 1, 1, uvs, col);
  else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col);
};
/** triangle with an outward normal */
const tn = (B, a, b, c, n, col) => {
  const ua = [a[0], a[2]], ub = [b[0], b[2]], uc = [c[0], c[2]];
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
/** vertical cylinder (n sides) r over y0..y1, optional caps */
function cyl(B, cx, cz, r, y0, y1, n, col, { top = true, bottom = false } = {}) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    const p = (a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    qn(B, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [Math.cos(am), 0, Math.sin(am)], [[a0 * r, y0], [a1 * r, y0], [a1 * r, y1], [a0 * r, y1]], col);
    if (top) tn(B, [cx, y1, cz], p(a0, y1), p(a1, y1), [0, 1, 0], col);
    if (bottom) tn(B, [cx, y0, cz], p(a0, y0), p(a1, y0), [0, -1, 0], col);
  }
}
const ring = (cx, cz, r, n = 10) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cz + Math.sin((i / n) * Math.PI * 2) * r]);
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** local (lx, lz) of an object at (cx, cz) with kit yaw ry -> world [x, z] (interior-kit box convention) */
const L = (cx, cz, ry, lx, lz) => [cx + lx * Math.cos(ry) + lz * Math.sin(ry), cz - lx * Math.sin(ry) + lz * Math.cos(ry)];
/** kit yaw for furniture whose front (local -z) faces direction (dx, dz) */
const face = (dx, dz) => Math.atan2(-dx, -dz);
/** x samples XD..AX1 (~1.1 m) with the guard gaps' ends as breakpoints */
const xsFor = (gaps) => [...new Set([...Array.from({ length: 41 }, (_, i) => XD + ((AX1 - XD) * i) / 40), ...gaps.flat()])].sort((a, b) => a - b);
/** canvas-pixel rectangle of a W x H atlas -> aq uvs; mirrored for faces whose u axis runs right-to-left for the viewer */
const atl = (W, H) => (x0, y0, x1, y1, axis, n) => {
  const u0 = x0 / W, u1 = x1 / W, v0 = 1 - y1 / H, v1 = 1 - y0 / H, flip = (axis === 'x' && n > 0) || (axis === 'z' && n < 0);
  return flip ? [[u1, v0], [u0, v0], [u0, v1], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
};
const TA = atl(2048, 1024);
// sign atlas rectangles (2048 x 1024 px)
const S = {
  ksm: [0, 0, 2048, 128], plaq: [0, 128, 512, 384], dir: [512, 128, 768, 384], tv: [768, 128, 1280, 384], menu: [1280, 128, 1536, 384],
  exit: [1536, 128, 1792, 256], r0: [1792, 128, 2048, 192], r1: [1792, 192, 2048, 256], r2: [1792, 256, 2048, 320], r3: [1792, 320, 2048, 384],
  seal: [0, 384, 512, 896], donor: [512, 384, 1024, 640], post: [1024, 384, 1280, 640], ban0: [1280, 384, 1408, 896], ban1: [1408, 384, 1536, 896],
  scr: [1536, 384, 2048, 640], post2: [512, 640, 768, 896], cafe: [768, 640, 1280, 768], clock: [1536, 256, 1792, 384],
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
// cream plaster panels: mottled warm white with a faint joint every 2.4 m (512 px = 2.4 m; tinted per vertex)
function creamTex() {
  const R = rng(31);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,252,244,0.10)' : 'rgba(190,180,160,0.06)'; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 80, 20 + R() * 50, R() * 3, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 6000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(160,150,130,0.10)' : 'rgba(255,255,255,0.14)'; g.fillRect(R() * w, R() * h, 1.2, 1.2); }
    g.fillStyle = 'rgba(150,140,120,0.30)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
  });
}
// sign atlas (2048 x 1024; rectangles in S)
function signTex() {
  const R = rng(32);
  return canvasTex(2048, 1024, (g) => {
    const txt = (s, x, y, px, col, al = 'center', wt = 700, fam = 'Helvetica, Arial, sans-serif') => { g.fillStyle = col; g.font = `${wt} ${px}px ${fam}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    // lobby band: gold letters on dark bronze
    g.fillStyle = '#2c2119'; g.fillRect(0, 0, 2048, 128);
    txt('KRANNERT SCHOOL OF MANAGEMENT', 1027, 68, 76, 'rgba(0,0,0,0.5)', 'center', 700, 'Georgia, serif'); txt('KRANNERT SCHOOL OF MANAGEMENT', 1024, 64, 76, '#d8b56a', 'center', 700, 'Georgia, serif');
    // bronze plaque
    { const gr = g.createLinearGradient(0, 128, 512, 384); gr.addColorStop(0, '#6b4a26'); gr.addColorStop(0.5, '#8f6a38'); gr.addColorStop(1, '#5a3c1e'); g.fillStyle = gr; g.fillRect(0, 128, 512, 256);
      g.strokeStyle = '#c9a25a'; g.lineWidth = 5; g.strokeRect(12, 140, 488, 232);
      txt('RAWLS HALL', 256, 196, 52, '#ecd292', 'center', 700, 'Georgia, serif'); txt('KRANNERT SCHOOL OF MANAGEMENT', 256, 262, 22, '#e0c482', 'center', 400, 'Georgia, serif');
      txt('PURDUE UNIVERSITY', 256, 300, 22, '#e0c482', 'center', 400, 'Georgia, serif'); txt('2003', 256, 340, 20, '#d8bb78', 'center', 700, 'Georgia, serif'); }
    // directory
    g.fillStyle = '#1f2124'; g.fillRect(512, 128, 256, 256); txt('RAWLS HALL', 640, 156, 24, '#cfb991');
    [['1', 'Atrium  ·  Café  ·  Classrooms'], ['2', 'Undergraduate Programs'], ['3', 'Graduate Programs'], ['4', 'Faculty Offices'], ['5', 'Research Centers'], ['B', 'Auditoria']].forEach(([f, n], k) => { txt(f, 536, 198 + k * 30, 18, '#cfb991', 'left'); txt(n, 562, 198 + k * 30, 15, '#ffffff', 'left', 400); });
    // lounge TV: a black and gold slide
    g.fillStyle = '#0e0e0f'; g.fillRect(768, 128, 512, 256); g.fillStyle = '#cfb991'; g.fillRect(768, 128, 512, 14);
    txt('KRANNERT', 1024, 186, 34, '#cfb991'); txt('Spring Career Fair', 1024, 246, 38, '#ffffff', 'center', 400); txt('Rawls Atrium  ·  Thursday 10-3', 1024, 300, 22, '#c8c8c8', 'center', 400);
    // café menu board
    g.fillStyle = '#1b1c1c'; g.fillRect(1280, 128, 256, 256); txt('CAFÉ', 1408, 160, 30, '#f2d27a');
    ['Coffee', 'Latte', 'Tea', 'Bagels', 'Salads', 'Wraps'].forEach((s, k) => { txt(s, 1300, 200 + k * 28, 17, '#f0f0f0', 'left', 400); txt((1.95 + k * 0.8).toFixed(2), 1516, 200 + k * 28, 17, '#f2d27a', 'right', 400); });
    // EXIT
    g.fillStyle = '#f4f4f2'; g.fillRect(1536, 128, 256, 128); txt('EXIT', 1664, 194, 70, '#d0202a');
    // room plates
    ['RAWL 1011', 'RAWL 1062', 'RAWL 1071', 'RAWL 1086'].forEach((s, k) => { g.fillStyle = '#2b2d30'; g.fillRect(1792, 128 + k * 64, 256, 64); txt(s, 1920, 160 + k * 64, 30, '#ffffff'); });
    // clock: black face, white hands at 2:22
    g.fillStyle = '#f6f4ee'; g.fillRect(1536, 256, 256, 128); g.fillStyle = '#111'; g.beginPath(); g.arc(1664, 320, 58, 0, Math.PI * 2); g.fill(); g.fillStyle = '#f4f4f2'; g.beginPath(); g.arc(1664, 320, 52, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 5; g.beginPath(); g.moveTo(1664, 320); g.lineTo(1664 + 28 * Math.sin((2.37 * Math.PI) / 6), 320 - 28 * Math.cos((2.37 * Math.PI) / 6)); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(1664, 320); g.lineTo(1664 + 44 * Math.sin((22 / 60) * Math.PI * 2), 320 - 44 * Math.cos((22 / 60) * Math.PI * 2)); g.stroke();
    // floor medallion: gold ring on the dark granite
    g.fillStyle = '#3c3e42'; g.fillRect(0, 384, 512, 512);
    g.strokeStyle = '#b89a5a'; g.lineWidth = 14; g.beginPath(); g.arc(256, 640, 230, 0, Math.PI * 2); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(256, 640, 196, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#b89a5a'; g.font = '700 26px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ringTxt = 'KRANNERT SCHOOL OF MANAGEMENT  ·  PURDUE UNIVERSITY  ·  ';
    for (let i = 0; i < ringTxt.length; i++) { const a = (i / ringTxt.length) * Math.PI * 2 - Math.PI / 2; g.save(); g.translate(256 + Math.cos(a) * 213, 640 + Math.sin(a) * 213); g.rotate(a + Math.PI / 2); g.fillText(ringTxt[i], 0, 0); g.restore(); }
    txt('K', 256, 640, 200, '#c9aa66', 'center', 700, 'Georgia, serif');
    // donor wall: bronze name plates on cherry
    g.fillStyle = '#6a3a1e'; g.fillRect(512, 384, 512, 256); txt('KRANNERT BUILDS', 768, 412, 26, '#ecd292', 'center', 700, 'Georgia, serif');
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { g.fillStyle = '#b8955a'; g.fillRect(530 + c * 122, 440 + r * 38, 112, 30); g.fillStyle = '#4a3418'; g.fillRect(540 + c * 122, 452 + r * 38, 40 + R() * 50, 5); }
    // posters
    g.fillStyle = '#ffffff'; g.fillRect(1024, 384, 256, 256); g.fillStyle = '#000'; g.fillRect(1024, 384, 256, 52); txt('DAVIDSON SCHOOL', 1152, 410, 18, '#cfb991');
    txt('Case', 1152, 480, 34, '#111'); txt('Competition', 1152, 520, 30, '#111'); txt('Feb 21  ·  RAWL 1086', 1152, 590, 16, '#444', 'center', 400);
    g.fillStyle = '#cfb991'; g.fillRect(512, 640, 256, 256); g.fillStyle = '#000'; g.fillRect(526, 654, 228, 228); txt('MBA', 640, 720, 54, '#cfb991'); txt('Info Session', 640, 790, 24, '#fff', 'center', 400); txt('Tue 5 PM', 640, 830, 20, '#ccc', 'center', 400);
    // banners: black and old gold (vertical)
    for (const [x, a, b] of [[1280, 'KRANNERT', '#cfb991'], [1408, 'PURDUE', '#ffffff']]) {
      g.fillStyle = '#121212'; g.fillRect(x, 384, 128, 512); g.fillStyle = '#cfb991'; g.fillRect(x, 384, 128, 18); g.fillRect(x, 878, 128, 18);
      g.save(); g.translate(x + 64, 640); g.rotate(-Math.PI / 2); txt(a, 0, 0, 52, b); g.restore();
    }
    // atrium info screen: market board
    g.fillStyle = '#081018'; g.fillRect(1536, 384, 512, 256); txt('KRANNERT MARKETS LAB', 1792, 410, 22, '#cfb991');
    for (let k = 0; k < 6; k++) { const up = R() < 0.6; txt(['DJIA', 'S&P 500', 'NASDAQ', 'RUSSELL', '10Y', 'GOLD'][k], 1560, 456 + k * 30, 18, '#d8e0e8', 'left', 400); txt(`${up ? '▲' : '▼'} ${(R() * 1.6).toFixed(2)}%`, 2024, 456 + k * 30, 18, up ? '#3ad070' : '#e04848', 'right', 400); }
    // café strip
    g.fillStyle = '#2a1d14'; g.fillRect(768, 640, 512, 128); txt('ATRIUM CAFÉ', 1024, 704, 54, '#f2d27a', 'center', 700, 'Georgia, serif');
  }, { repeat: false });
}
// atrium carpet: mid charcoal with a fine light / dark / blue fleck and faint mottling (512 px = 1.5 m; refs rbed4cc58, rf02479ad)
function carpTex() {
  const R = rng(34);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#737880'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = R() < 0.5 ? 'rgba(130,136,150,0.08)' : 'rgba(40,42,48,0.08)'; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 70, 14 + R() * 40, R() * 3, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 16000; i++) { const r = R(); g.fillStyle = r < 0.42 ? 'rgba(34,36,42,0.5)' : r < 0.84 ? 'rgba(150,154,164,0.45)' : r < 0.95 ? 'rgba(96,110,140,0.5)' : 'rgba(210,210,214,0.55)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
  });
}
const TEXW = [creamTex, signTex, carpTex];
const TEXC = new Map(), tx = (f) => { if (!TEXC.has(f)) TEXC.set(f, f()); return TEXC.get(f); };

// ---------------------------------------------------------------- materials (build only: no textures load before)
function materials() {
  const rep = (t, x, y = x) => { t.repeat.set(x, y); return t; };
  const cream = rep(tx(creamTex), 1 / 2.4), sign = tx(signTex);
  // polish: the atrium is daylit and bright (refs): plaster self-lit warm with a low envMap (no sky tint); the soffits and
  // the back walls' cove band glow amber from the concealed cove lights; the vault (and the end tympana) read white
  const M = {
    carp: std({ map: rep(tx(carpTex), 1 / 1.5), vertexColors: true, roughness: 0.9, envMapIntensity: 0.4, emissive: 0x2a2c31 }),
    slate: greyEnv(std({ map: rep(tex('hotspots/academic-eng/granite-tile.jpg'), 1 / 1.2), vertexColors: true, roughness: 0.38, envMapIntensity: 0.55, emissive: 0x101113 }), 'rawlsSlate'),
    wood: std({ map: rep(tex('hotspots/academic-eng/maple.jpg'), 0.8), vertexColors: true, roughness: 0.5, envMapIntensity: 0.6, emissive: 0x201810 }), // cherry / tan per vertex
    cream: std({ map: cream, vertexColors: true, roughness: 0.85, envMapIntensity: 0.3, emissive: 0x7a7262, emissiveMap: cream }),
    glow: std({ map: cream, vertexColors: true, roughness: 0.85, envMapIntensity: 0.2, emissive: 0xd08a42, emissiveMap: cream }),
    vault: std({ color: 0xffffff, roughness: 0.9, envMapIntensity: 0, emissive: 0xf4f2ec }), // the white translucent barrel, daylit
    cove: new MeshStandardMaterial({ name: 'rawls_int_cove', color: 0xffffff, emissive: 0xffb45e, emissiveIntensity: 1.5, roughness: 0.6 }),
    vc: std({ vertexColors: true, roughness: 0.8, emissive: 0x161410 }),
    vcS: std({ vertexColors: true, roughness: 0.35, metalness: 0.6 }),
    fab: std({ vertexColors: true, roughness: 0.95, emissive: 0x08080a }),
    // frameless low-iron guards: clear, a faint pale edge only (ref rbed4cc58), not the default green
    glass: clearArchGlassMaterial({ name: 'rawls_int_glass', tint: 0xf0f4f3, minAlpha: 0.04, maxAlpha: 0.4, edge: [0.92, 0.94, 0.94], envMapIntensity: 0.8 }),
    light: new MeshStandardMaterial({ name: 'rawls_int_light', color: 0xffffff, emissive: 0xffe6c4, emissiveIntensity: 2.0, roughness: 0.4 }),
    sign: std({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5 }),
  };
  for (const [k, m] of Object.entries(M)) { if (!m.name) m.name = `rawls_int_${k}`; if (k !== 'glass' && k !== 'light' && k !== 'cove') m.userData.interior = true; }
  return M;
}

/** @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior } */
export function rawlsInterior() {
  const o = { origin: [0, 0], yaw: 0, baseY: 0, name: 'rawls_interior', surface: 'concrete' };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, true)); // unsliced: colliders now
  const res = D.finish();
  let warmM = null, building = null, mats = null, lastTod = '';
  const interior = {
    // the vault and the end tympana are daylit glazing: white by day, warm at sunset, dark blue at night (rawls.js update())
    tod: () => {
      const t = mats && currentTod(); if (!t || t === lastTod) return; lastTod = t;
      mats.vault.emissive.set(t === 'night' ? 0x182030 : t === 'sunset' ? 0xe6c49c : t === 'overcast' ? 0xdcdcda : 0xf4f2ec);
    },
    anchor: [354, 392], radius: 120, show: 40,
    entrances: [[XW - 0.5, (DZ0 + DZ1) / 2, 1.6]],
    // canvases one per slice, then the materials, while approaching; the build in ~6 ms slices, once (re-entry: same promise)
    warm: [...TEXW.map((f) => () => tx(f)), () => { warmM ??= materials(); }],
    build: () => (building ??= (async () => {
      mats = warmM ?? materials();
      const K = createInterior({ ...o, meshOnly: true, materials: mats });
      warmM = null; interior.tod(); await runPlan(plan(K, false), 6);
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
  const COLK = new Set(['vc', 'vcS', 'fab', 'carp', 'slate', 'wood', 'cream', 'glow']);
  const B = (k) => K.buf(k, COLK.has(k));
  const cc = (k, col) => (COLK.has(k) ? col || W1 : undefined);
  const Q = (k, axis, c, u0, u1, v0, v1, n, col, uvs) => { if (!dry) aq(B(k), axis, c, u0, u1, v0, v1, n, uvs, cc(k, col)); };
  const QN = (k, a, b, c, d, n, col, uvs) => { if (!dry) qn(B(k), a, b, c, d, n, uvs, cc(k, col)); };
  const WR = (k, axis, c, u0, u1, v0, v1, holes, n, col) => { if (!dry) wallRect(B(k), axis, c, u0, u1, v0, v1, holes, n, cc(k, col)); };
  const fx = (x0, y0, z0, x1, y1, z1, k, col) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, cc(k, col)); };
  const rb = (cx, cy, cz, sx, sy, sz, ry, k, col) => { if (!dry) K.box(B(k), cx, cy, cz, sx, sy, sz, ry, cc(k, col)); };
  const beam = (k, p, q, w, col) => { if (!dry) K.beam(B(k), p, q, w, cc(k, col)); };
  const CY = (k, cx, cz, r, y0, y1, n, col, op) => { if (!dry) cyl(B(k), cx, cz, r, y0, y1, n, cc(k, col), op); };
  const hit = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(rect(x0, z0, x1, z1), y0, y1, { surface: 'concrete', ...op });
  const hitP = (poly, y0, y1, op = {}) => K.collide(poly, y0, y1, { surface: 'concrete', ...op });
  const hitR = (cx, cz, sx, sz, ry, y0, y1, op = {}) => hitP([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => L(cx, cz, ry, (a * sx) / 2, (b * sz) / 2)), y0, y1, op);
  const fl = { noNav: true };
  const R = rng(33);
  /** downlight disc facing down */
  const dl = (x, z, y, r = 0.1) => { if (dry) return; const Lt = B('light'); for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; tn(Lt, [x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, -1, 0]); } };
  /** sign-atlas quad on an axis plane */
  const SG = (axis, c, u0, u1, v0, v1, n, px) => Q('sign', axis, c, u0, u1, v0, v1, n, null, TA(...px, axis, n));
  /** sign-atlas quad on the floor, image up = +x (read from -x, i.e. walking in from the door) */
  const SGY = (x0, z0, x1, z1, y, px) => { if (dry) return; const u0 = px[0] / 2048, u1 = px[2] / 2048, v0 = 1 - px[3] / 1024, v1 = 1 - px[1] / 1024;
    qn(B('sign'), [x0, y, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1], [0, 1, 0], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); };
  /** a cherry door in a z-facing wall (n = the wall's normal): leaf, dark steel frame, lever; plate beside it */
  const doorZ = (x, zw, n, y0, w = 1.0, h = 2.3, plate = null) => {
    const z = zw + n * 0.012;
    Q('wood', 'z', z, x - w / 2, x + w / 2, y0, y0 + h, n, DOORW);
    for (const [a, b, c, d] of [[x - w / 2 - 0.06, x - w / 2, y0, y0 + h + 0.06], [x + w / 2, x + w / 2 + 0.06, y0, y0 + h + 0.06], [x - w / 2, x + w / 2, y0 + h, y0 + h + 0.06]])
      fx(a, c, Math.min(zw, zw + n * 0.03), b, d, Math.max(zw, zw + n * 0.03), 'vcS', DST);
    beam('vcS', [x + w / 2 - 0.1, y0 + 1.0, z + n * 0.05], [x + w / 2 - 0.26, y0 + 1.0, z + n * 0.05], 0.025, STEEL);
    if (plate) SG('z', zw + n * 0.014, x + w / 2 + 0.16, x + w / 2 + 0.56, y0 + 1.4, y0 + 1.5, n, plate);
  };

  // camera boxes (render.js interior env probe, captured at a box's centre; air as outdoors): without them the materials held
  // whatever probe another module last captured (BHEE's turned lawn green on the 6 Dec base)
  if (dry) {
    K.interior({ x0: XD, z0: AZ0, x1: AX1, z1: AZ1 }, FY - 0.2, RF, { fog: 1.0 }); // atrium
    K.interior({ x0: XD, z0: LZ0, x1: LX1, z1: AZ0 }, FY - 0.2, LC, { fog: 1.0 }); // lobby
  }
  // ---------------------------------------------------------------- floors (+ floor colliders)
  // lobby: dark granite with a darker border and the medallion; the door reveal; a walk-off mat; the atrium's navy-charcoal carpet
  Q('slate', 'y', FY, XD, LX1, LZ0, AZ0, 1, SLATE);
  for (const [x0, x1, z0, z1] of [[XD, LX1, LZ0, LZ0 + 0.3], [XD, LX1, AZ0 - 0.3, AZ0], [LX1 - 0.3, LX1, LZ0, AZ0]]) Q('slate', 'y', FY + 0.002, x0, x1, z0, z1, 1, SLATED);
  Q('slate', 'y', FY, XW, XD, DZ0, DZ1, 1, SLATED);
  Q('vc', 'y', FY + 0.006, XD + 0.15, XD + 2.4, DZ0 + 0.5, DZ1 - 0.5, 1, MAT);
  SGY(336.0, 381.4, 337.9, 383.3, FY + 0.004, S.seal);
  Q('carp', 'y', FY, XD, AX1, AZ0, AZ1, 1, CARP);
  hit(XW, LZ0, LX1, AZ0, -0.5, FY, fl);
  hit(XD, AZ0, AX1, AZ1, -0.5, FY, fl);

  yield;
  // ---------------------------------------------------------------- lobby: State St windows, the door wall, the cherry east wall, ceiling
  // north wall: two storefront openings (rawls.js veils their parallax glass while this shows): cream reveals, sill, clear
  // glass with the dark green frame's mullion and transom (store(): mull 0.5, tran 0.76)
  WR('cream', 'z', LZ0, XD, LX1, FY, LC, WIN.map(([a, b]) => [a, WY0, b, WY1]), 1);
  for (const [a, b] of WIN) {
    Q('cream', 'x', a, ZG, LZ0, WY0, WY1, 1); Q('cream', 'x', b, ZG, LZ0, WY0, WY1, -1); Q('cream', 'y', WY1, a, b, ZG, LZ0, -1);
    fx(a - 0.05, WY0 - 0.04, ZG, b + 0.05, WY0, LZ0 + 0.06, 'cream', BAND);
    Q('glass', 'z', ZG, a, b, WY0, WY1, 1);
    const z = ZG + 0.012, m = (a + b) / 2, yt = WY0 + 0.76 * (WY1 - WY0);
    for (const [u0, u1, v0, v1] of [[a, b, WY0, WY0 + 0.07], [a, b, WY1 - 0.07, WY1], [a, a + 0.07, WY0, WY1], [b - 0.07, b, WY0, WY1], [m - 0.04, m + 0.04, WY0, WY1], [a, b, yt - 0.04, yt + 0.04]]) Q('vcS', 'z', z, u0, u1, v0, v1, 1, GFR);
  }
  hit(XD, LZ0 - 0.2, LX1, LZ0, 0, LC);
  // west (door) wall: sidelights, transom, the double door's leaves swung in against the jambs (rawls.js veils its dark door glass)
  WR('cream', 'x', XD + 0.008, LZ0, AZ0, FY, LC, [[DZ0, FY, DZ1, 3.4]], 1); // proud of the shell's stone over the door (x XD)
  { const xg = XD + 0.012;
    for (const [a, b] of [[DZ0, DZ0 + 1], [DZ1 - 1, DZ1]]) { Q('glass', 'x', xg, a, b, FY + 0.1, DH, 1); fx(XD, FY, a, XD + 0.06, FY + 0.1, b, 'vcS', GFR); hit(XW, a, XD + 0.04, b, 0, DH); }
    Q('glass', 'x', xg, DZ0, DZ1, DH + 0.1, 3.3, 1);
    for (const z of [DZ0, DZ0 + 1, DZ1 - 1, DZ1]) fx(XD, FY, z - 0.05, XD + 0.07, 3.4, z + 0.05, 'vcS', GFR);
    for (const [y0, y1] of [[DH, DH + 0.1], [3.3, 3.4]]) fx(XD, y0, DZ0, XD + 0.07, y1, DZ1, 'vcS', GFR);
    for (const [z, s] of [[DZ0 + 1.05, 1], [DZ1 - 1.05, -1]]) {
      const x0 = XD + 0.04, x1 = XD + 0.96;
      for (const [a, b, y0, y1] of [[x0, x1, FY, FY + 0.12], [x0, x1, DH - 0.1, DH], [x0, x0 + 0.08, FY, DH], [x1 - 0.08, x1, FY, DH]]) fx(a, y0, z - 0.03, b, y1, z + 0.03, 'vcS', GFR);
      Q('glass', 'z', z, x0 + 0.08, x1 - 0.08, FY + 0.12, DH - 0.1, s);
      fx(x0 + 0.15, FY + 0.95, z + s * 0.05, x1 - 0.2, FY + 1.0, z + s * 0.09, 'vcS', STEEL);
      hit(x0, z - 0.05, x1, z + 0.05, FY, DH);
    }
  }
  // east wall: cherry panels with dark reveals, the school's name band, the building plaque, the directory
  Q('wood', 'x', LX1, LZ0, AZ0, FY, LC, -1, CHERRY);
  for (let z = LZ0 + 1.15; z < AZ0 - 0.3; z += 1.15) Q('vc', 'x', LX1 - 0.003, z - 0.012, z + 0.012, FY, LC, -1, DST);
  Q('vc', 'x', LX1 - 0.003, LZ0, AZ0, 2.9, 2.924, -1, DST);
  SG('x', LX1 - 0.006, LZ0 + 0.5, AZ0 - 0.5, 3.35, 3.72, -1, S.ksm);
  SG('x', LX1 - 0.006, 380.1, 381.3, 1.35, 1.95, -1, S.plaq);
  SG('x', LX1 - 0.006, 383.9, 384.75, 1.15, 2.0, -1, S.dir);
  hit(LX1, LZ0, LX1 + 0.2, AZ0, 0, LC);
  // ceiling: cream, a grid of downlights; a cherry bench under the windows' pier
  Q('cream', 'y', LC, XD, LX1, LZ0, AZ0, -1, BAND);
  for (const x of [334.2, 336.4, 338.6]) for (const z of [380.4, 382.35, 384.3]) dl(x, z, LC - 0.005);
  SG('x', XD + 0.014, 385.0, 385.5, 2.55, 2.8, 1, S.exit);
  fx(339.95, FY, 379.25, 340.45, FY + 0.45, 381.6, 'wood', CHERRY); hit(339.95, 379.25, 340.45, 381.6, FY, FY + 0.45);
  fx(339.9, FY, 379.3, 340.5, FY + 0.06, 381.55, 'vcS', DST);

  yield;
  // ---------------------------------------------------------------- the atrium's ground floor walls
  // north (under the first balcony, east of the lobby): cherry wainscot to 2.6, cream above, classroom doors, screen, donor wall
  Q('wood', 'z', AZ0, LX1, AX1, FY, 2.6, 1, CHERRY);
  Q('cream', 'z', AZ0, LX1, AX1, 2.6, LC, 1, BAND);
  for (let x = LX1 + 1.2; x < AX1; x += 1.2) Q('vc', 'z', AZ0 + 0.003, x - 0.01, x + 0.01, FY, 2.6, 1, DST);
  fx(LX1, 2.6, AZ0, AX1, 2.64, AZ0 + 0.04, 'wood', CHERRY);
  for (const [x, p] of [[344.6, S.r0], [352.0, S.r1], [362.0, S.r2], [371.5, S.r3]]) doorZ(x, AZ0, 1, FY, 1.0, 2.3, p);
  fx(356.4, 1.2, AZ0, 358.6, 2.45, AZ0 + 0.06, 'vc', DST); SG('z', AZ0 + 0.062, 356.46, 358.54, 1.25, 2.4, 1, S.scr);
  SG('z', AZ0 + 0.01, 365.6, 367.6, 1.0, 2.0, 1, S.donor);
  SG('z', AZ0 + 0.01, 348.0, 348.8, 1.2, 2.0, 1, S.post);
  SG('z', AZ0 + 0.01, 368.6, 369.4, 1.2, 2.0, 1, S.post2);
  // south: cherry panels to the first floor's band, four doors with plates; a cream band 4.4..4.9
  Q('wood', 'z', AZ1, XD, AX1, FY, LC, -1, CHERRY);
  for (let x = XD + 1.2; x < AX1; x += 1.2) Q('vc', 'z', AZ1 - 0.003, x - 0.012, x + 0.012, FY, LC, -1, DST);
  Q('vc', 'z', AZ1 - 0.003, XD, AX1, 2.9, 2.924, -1, DST);
  for (const [x, p] of [[338.8, S.r1], [349.6, S.r2], [361.4, S.r3], [374.2, S.r0]]) doorZ(x, AZ1, -1, FY, 1.0, 2.3, p);
  SG('z', AZ1 - 0.01, 360.4, 361.2, 3.2, 3.6, -1, S.clock);
  Q('cream', 'z', AZ1, XD, AX1, LC, LV[0], -1, BAND);
  // the end walls' ground storey: cherry (west, behind the café counter) and the foot of the east feature wall
  Q('wood', 'x', XD, AZ0, AZ1, FY, LC, 1, CHERRY);
  Q('wood', 'x', AX1, AZ0, AZ1, FY, LC, -1, CHERRY);
  for (let z = AZ0 + 1.2; z < AZ1; z += 1.2) { Q('vc', 'x', XD + 0.003, z - 0.012, z + 0.012, FY, LC, 1, DST); Q('vc', 'x', AX1 - 0.003, z - 0.012, z + 0.012, FY, LC, -1, DST); }
  SG('x', XD + 0.01, 394.6, 397.8, 2.5, 3.3, 1, S.cafe);
  SG('x', XD + 0.01, 395.6, 396.9, 1.25, 2.45, 1, S.menu);
  hit(XD, AZ1, AX1, AZ1 + 0.2, 0, LC); // walls (rawls.js's shell solids also stand behind them)

  yield;
  // ---------------------------------------------------------------- balconies: carpet floors, cream fascias, warm soffits with a
  // cove light, frameless glass guards with cherry rails (r3d835368, rbed4cc58); the roof slab's edge (4) has fascia + soffit only
  for (let i = 0; i < 5; i++) {
    const y = i < 4 ? LV[i] : RF, e = EDGE[i], gaps = GAPS[i], xs = xsFor(gaps);
    const inGap = (x) => gaps.some(([a, b]) => x > a + 1e-6 && x < b - 1e-6);
    for (let j = 0; j + 1 < xs.length; j++) {
      const x0 = xs[j], x1 = xs[j + 1], z0 = e(x0), z1 = e(x1), n = [-(z1 - z0), 0, x1 - x0], gap = inGap((x0 + x1) / 2);
      if (i < 4) QN('carp', [x0, y, AZ0], [x1, y, AZ0], [x1, y, z1], [x0, y, z0], [0, 1, 0], CARPD, [[x0, AZ0], [x1, AZ0], [x1, z1], [x0, z0]]);
      const ft = i < 4 && !gap ? y + 0.08 : y;
      QN('cream', [x0, y - ST, z0], [x1, y - ST, z1], [x1, ft, z1], [x0, ft, z0], n, FASC, [[x0, y - ST], [x1, y - ST], [x1, ft], [x0, ft]]);
      QN('glow', [x0, y - ST, AZ0], [x1, y - ST, AZ0], [x1, y - ST, z1], [x0, y - ST, z0], [0, -1, 0], WARM, [[x0, AZ0], [x1, AZ0], [x1, z1], [x0, z0]]);
      QN('cove', [x0, y - ST - 0.006, z0 - 0.42], [x1, y - ST - 0.006, z1 - 0.42], [x1, y - ST - 0.006, z1 - 0.32], [x0, y - ST - 0.006, z0 - 0.32], [0, -1, 0]);
      if (i < 4 && !gap) {
        const g0 = z0 - 0.06, g1 = z1 - 0.06;
        QN('glass', [x0, y + 0.08, g0], [x1, y + 0.08, g1], [x1, y + 1.0, g1], [x0, y + 1.0, g0], n);
        beam('wood', [x0, y + 1.04, g0], [x1, y + 1.04, g1], 0.08, CHERRY);
        if (i === 0) hitP([[x0, g0 - 0.06], [x1, g1 - 0.06], [x1, z1], [x0, z0]], y, y + 1.08);
      }
    }
    // slab collider (the first balcony is walkable; the others are not reached)
    hitP([[XD, AZ0], [AX1, AZ0], ...xs.slice().reverse().map((x) => [x, e(x)])], y - ST, y, i === 0 ? fl : { noNav: true });
    yield;
  }

  // ---------------------------------------------------------------- balcony back walls (z 385.8): cream panels with blue-grey
  // pilasters every 3.7 m, cherry office doors, the warm glow of the cove near the top (rbed4cc58)
  for (let i = 0; i < 4; i++) {
    const y = LV[i], top = (i < 3 ? LV[i + 1] : RF) - ST;
    Q('cream', 'z', AZ0, XD, AX1, y, top - 1.3, 1);
    Q('glow', 'z', AZ0, XD, AX1, top - 1.3, top, 1, WARM);
    Q('vc', 'z', AZ0 + 0.004, XD, AX1, y, y + 0.1, 1, DST);
    for (const x of WX) fx(x - 0.28, y, AZ0, x + 0.28, top, AZ0 + 0.12, 'vc', PIL);
    for (let k = 0; k < 11; k++) if (R() < 0.6) doorZ(WX[k] + 1.85, AZ0, 1, y, 1.0, 2.3);
  }

  yield;
  // ---------------------------------------------------------------- south wall above the ground storey: punched windows per floor
  // (dark panes, cream reveals), doors where the bridges land; plain cream up to the vault
  { const holes = [], doors = [];
    for (let i = 0; i < 4; i++) {
      const y = LV[i], br = BRIDGE.find(([l]) => l === i), bc = br ? (br[1] + br[2]) / 2 : null;
      for (const x of WX) if (bc === null || Math.abs(x - bc) > 2.2) holes.push([x - 0.7, y + 1.0, x + 0.7, y + 2.9]);
      if (bc !== null) { holes.push([bc - 0.9, y, bc + 0.9, y + 2.5]); doors.push([bc, y]); }
    }
    const top = yV(AZ1) + 0.02;
    WR('cream', 'z', AZ1, XD, AX1, LV[0], top, holes, -1);
    for (const [u0, v0, u1, v1] of holes) {
      const d = v0 === LV[0] || LV.includes(v0) ? 0.3 : 0.18; // doors deeper
      Q('cream', 'x', u0, AZ1, AZ1 + d, v0, v1, 1); Q('cream', 'x', u1, AZ1, AZ1 + d, v0, v1, -1); Q('cream', 'y', v1, u0, u1, AZ1, AZ1 + d, -1);
      if (LV.includes(v0)) { Q('wood', 'z', AZ1 + d, u0, u1, v0, v1, -1, DOORW); Q('carp', 'y', v0, u0, u1, AZ1, AZ1 + d, 1, CARPD); }
      else { Q('cream', 'y', v0, u0, u1, AZ1, AZ1 + d, 1); Q('vcS', 'z', AZ1 + d, u0, u1, v0, v1, -1, PANE); Q('vcS', 'z', AZ1 + d - 0.01, (u0 + u1) / 2 - 0.025, (u0 + u1) / 2 + 0.025, v0, v1, -1, GFR); fx(u0 - 0.04, v0 - 0.04, AZ1 - 0.05, u1 + 0.04, v0, AZ1 + 0.02, 'cream', BAND); }
    }
    for (const [x, y] of doors) beam('vcS', [x + 0.55, y + 1.0, AZ1 + 0.24], [x + 0.35, y + 1.0, AZ1 + 0.24], 0.025, STEEL);
  }

  yield;
  // ---------------------------------------------------------------- end walls (x 332.2 / 376.6) above the ground storey: cream to
  // the springing (23.6), a glazed tympanum under the vault; the east wall's tall cherry feature panel (r15748b62)
  for (const [x, n] of [[XD, 1], [AX1, -1]]) {
    Q('cream', 'x', x, AZ0, AZ1, LC, 23.6, n);
    const NZ = 12;
    for (let j = 0; j < NZ; j++) {
      const z0 = AZ0 + ((AZ1 - AZ0) * j) / NZ, z1 = AZ0 + ((AZ1 - AZ0) * (j + 1)) / NZ;
      QN('vault', [x, 23.6, z0], [x, 23.6, z1], [x, yV(z1) + 0.02, z1], [x, yV(z0) + 0.02, z0], [n, 0, 0], TYMP);
      beam('vcS', [x + n * 0.04, 23.6, z1], [x + n * 0.04, yV(z1), z1], 0.07, STEEL);
    }
    beam('vcS', [x + n * 0.04, 25.4, AZ0], [x + n * 0.04, 25.4, AZ1], 0.06, STEEL);
    fx(Math.min(x, x + n * 0.25), 23.48, AZ0, Math.max(x, x + n * 0.25), 23.6, AZ1, 'cream', FASC);
  }
  Q('wood', 'x', AX1 - 0.02, 391.6, 398.4, LC, CT, -1, CHERRY);
  for (let z = 391.9; z < 398.3; z += 0.3) Q('vc', 'x', AX1 - 0.024, z - 0.012, z + 0.012, LC, CT, -1, GROOVE);
  for (const y of LV) Q('vc', 'x', AX1 - 0.024, 391.6, 398.4, y - 0.02, y + 0.02, -1, GROOVE);

  yield;
  // ---------------------------------------------------------------- the barrel vault: white panels on the roof's curve, grey
  // transverse ribs every 2.22 m and three purlins (r3d835368, r15748b62)
  { const NZ = 16, zs = Array.from({ length: NZ + 1 }, (_, j) => AZ0 + ((AZ1 - AZ0) * j) / NZ);
    for (let j = 0; j < NZ; j++) QN('vault', [XD, yV(zs[j]), zs[j]], [AX1, yV(zs[j]), zs[j]], [AX1, yV(zs[j + 1]), zs[j + 1]], [XD, yV(zs[j + 1]), zs[j + 1]], [0, -1, 0]);
    for (let m = 1; m < 20; m++) {
      const x = XD + 2.22 * m;
      for (let j = 0; j < 10; j++) { const za = AZ0 + ((AZ1 - AZ0) * j) / 10, zb = AZ0 + ((AZ1 - AZ0) * (j + 1)) / 10; beam('vcS', [x, yV(za) - 0.08, za], [x, yV(zb) - 0.08, zb], 0.15, RIB); }
    }
    for (const z of [389.2, 392.6, 396.0]) beam('vcS', [XD, yV(z) - 0.06, z], [AX1, yV(z) - 0.06, z], 0.1, RIB);
    QN('light', [XD, CT + 0.6, 390.62], [AX1, CT + 0.6, 390.62], [AX1, CT + 0.66, 390.62], [XD, CT + 0.66, 390.62], [0, 0, 1]);
  }

  yield;
  // ---------------------------------------------------------------- the colonnade: six tan columns to the roof slab, wood sleeves
  for (const x of COLX) {
    CY('cream', x, COLZ, COLR, FY, CT, 16, COLT, { top: false }); // polish: smooth pale tan plaster (r3d835368, rbed4cc58), not wood
    CY('wood', x, COLZ, COLR + 0.04, FY, 2.6, 16, CHERRY);
    hitP(ring(x, COLZ, COLR + 0.04), 0, LC);
    hitP(ring(x, COLZ, COLR), LV[0], LV[1] - ST);
  }

  yield;
  // ---------------------------------------------------------------- the stair: dark carpet treads with steel nosings between a
  // glass guard (north) and the stepped cherry cheek block (south); the landing joins the first balcony (rf02479ad, r706c2950)
  for (let k = 1; k < NR; k++) {
    const x0 = SX0 + TR * (k - 1), x1 = x0 + TR, top = FY + k * RH;
    Q('carp', 'y', top, x0, x1, SZ0, SZ1, 1, CARPD);
    Q('carp', 'x', x0, SZ0, SZ1, top - RH, top, -1, RISER);
    fx(x0 - 0.006, top - 0.012, SZ0, x0 + 0.05, top + 0.004, SZ1, 'vcS', STEEL);
    Q('wood', 'z', SZ0, x0, x1, FY, top, -1, CHERRY);
    hit(x0, SZ0, x1, SZ1, 0, top, fl);
    hit(x0, SZ0, x1, SZ0 + 0.06, top, top + 1.0);
  }
  Q('carp', 'x', SXL, SZ0, SZ1, LV[0] - RH, LV[0], -1, RISER);
  fx(SXL - 0.006, LV[0] - 0.012, SZ0, SXL + 0.05, LV[0] + 0.004, SZ1, 'vcS', STEEL);
  Q('carp', 'y', LV[0], SXL, SXE, EDGE[0](SXL), SZ1, 1, CARPD);
  Q('wood', 'z', EDGE[0](SXL), SXL, SXE, FY, LV[0] - ST, -1, CHERRY);
  Q('wood', 'x', SXL, EDGE[0](SXL), SZ0, FY, LV[0], -1, CHERRY);
  Q('wood', 'x', SXE, EDGE[0](SXL), SZ1, FY, LV[0], 1, CHERRY);
  hit(SXL, EDGE[0](SXL), SXE, SZ1, 0, LV[0], fl);
  // north guard: sloped glass, steel posts and rail, continuing round the landing's east side
  { const z = SZ0 + 0.03, xa = SX0 - 0.05;
    QN('glass', [xa, yS(xa) - 0.12, z], [SXL, yS(SXL) - 0.12, z], [SXL, yS(SXL) + 0.92, z], [xa, yS(xa) + 0.92, z], [0, 0, -1]);
    beam('vcS', [SX0 - 0.35, yS(SX0) + 0.96, z], [SXL, LV[0] + 0.96, z], 0.05, STEEL);
    for (let x = SX0 + 0.1; x < SXL; x += 1.5) beam('vcS', [x, yS(x) - 0.1, z - 0.03], [x, yS(x) + 0.96, z - 0.03], 0.04, STEEL);
    Q('glass', 'x', SXE - 0.04, EDGE[0](SXE), SZ1, LV[0] + 0.08, LV[0] + 1.0, 1);
    beam('vcS', [SXE - 0.04, LV[0] + 1.0, EDGE[0](SXE) + 0.05], [SXE - 0.04, LV[0] + 1.0, SZ1], 0.05, STEEL);
    hit(SXE - 0.08, EDGE[0](SXE), SXE, SZ1, LV[0], LV[0] + 1.05);
    // the cheek's steel wall rail on brackets
    beam('vcS', [SX0 - 0.2, yS(SX0) + 0.9, SZ1 - 0.07], [SXE - 0.1, LV[0] + 0.9, SZ1 - 0.07], 0.045, STEEL);
  }
  // the stepped cherry block: three heights, slat grooves on its south face (r98c63a73), cream-free caps
  for (const [x0, x1, h] of CHEEK) {
    Q('wood', 'z', SZ1, x0, x1, FY, h, -1, CHERRY); Q('wood', 'z', CZ1, x0, x1, FY, h, 1, CHERRY);
    Q('wood', 'y', h, x0, x1, SZ1, CZ1, 1, CHERRY);
    for (let x = x0 + 0.15; x < x1 - 0.05; x += 0.15) Q('vc', 'z', CZ1 + 0.003, x - 0.012, x + 0.012, FY, h, 1, GROOVE);
    hit(x0, SZ1, x1, CZ1, 0, h);
  }
  Q('wood', 'x', CHEEK[0][0], SZ1, CZ1, FY, CHEEK[0][2], -1, CHERRY);
  for (let c = 0; c + 1 < CHEEK.length; c++) Q('wood', 'x', CHEEK[c][1], SZ1, CZ1, CHEEK[c][2], CHEEK[c + 1][2], -1, CHERRY);
  Q('wood', 'x', SXE, SZ1, CZ1, FY, CHEEK[2][2], 1, CHERRY);

  yield;
  // ---------------------------------------------------------------- bridges (8.82, 12.74) from the balconies to the south wall
  for (const [lv, x0, x1] of BRIDGE) {
    const y = LV[lv], e = EDGE[lv], za = Math.max(e(x0), e(x1)) - 0.3;
    QN('carp', [x0, y, e(x0)], [x1, y, e(x1)], [x1, y, AZ1], [x0, y, AZ1], [0, 1, 0], CARPD, [[x0, e(x0)], [x1, e(x1)], [x1, AZ1], [x0, AZ1]]);
    Q('cream', 'y', y - ST, x0, x1, e((x0 + x1) / 2), AZ1, -1, FASC);
    for (const [x, n] of [[x0, -1], [x1, 1]]) {
      QN('cream', [x, y - ST, e(x)], [x, y - ST, AZ1], [x, y + 0.08, AZ1], [x, y + 0.08, e(x)], [n, 0, 0], FASC);
      const xg = x - n * 0.06;
      Q('glass', 'x', xg, e(x), AZ1, y + 0.08, y + 1.0, n);
      beam('wood', [xg, y + 1.04, e(x)], [xg, y + 1.04, AZ1], 0.08, CHERRY);
    }
    for (let z = e((x0 + x1) / 2) + 1.2; z < AZ1 - 0.5; z += 2.4) dl((x0 + x1) / 2, z, y - ST - 0.005, 0.09);
    hit(x0, za, x1, AZ1, y - ST, y, { noNav: true });
  }

  yield;
  // ---------------------------------------------------------------- floor furniture: two navy lounges, the café, banners
  const sofa = (cx, cz, ry, len) => {
    const P = (lx, lz) => L(cx, cz, ry, lx, lz);
    let p = P(0, 0.05); rb(p[0], FY + 0.22, p[1], len, 0.36, 0.8, ry, 'fab', NAVY);
    p = P(0, 0.36); rb(p[0], FY + 0.6, p[1], len - 0.3, 0.44, 0.2, ry, 'fab', NAVY2);
    for (const s of [-1, 1]) { p = P(s * (len / 2 - 0.09), 0.05); rb(p[0], FY + 0.32, p[1], 0.18, 0.6, 0.86, ry, 'fab', NAVY); }
    for (let c = 1; c < Math.round(len / 0.75); c++) { const lx = -len / 2 + 0.15 + ((len - 0.3) * c) / Math.round(len / 0.75); p = P(lx, 0.27); rb(p[0], FY + 0.6, p[1], 0.03, 0.42, 0.03, ry, 'fab', c3(0x1a2440)); }
    hitR(cx, cz, len, 0.9, ry, FY, FY + 0.82);
  };
  const lounge = (cx, cz) => {
    sofa(cx, cz - 1.45, face(0, 1), 2.2); sofa(cx, cz + 1.45, face(0, -1), 2.2);
    sofa(cx - 2.2, cz, face(1, 0), 0.95); sofa(cx + 2.2, cz, face(-1, 0), 0.95);
    fx(cx - 0.7, FY + 0.36, cz - 0.4, cx + 0.7, FY + 0.42, cz + 0.4, 'wood', TAN);
    fx(cx - 0.6, FY, cz - 0.3, cx + 0.6, FY + 0.36, cz + 0.3, 'vc', DST);
    hit(cx - 0.7, cz - 0.4, cx + 0.7, cz + 0.4, FY, FY + 0.42);
  };
  lounge(354.5, 396.3); lounge(368.6, 396.3);
  // the café: a cherry counter on the west wall, round white tables with wood chairs
  fx(XD, FY, 394.4, XD + 0.75, FY + 1.02, 398.0, 'wood', CHERRY);
  fx(XD, FY + 1.02, 394.35, XD + 0.82, FY + 1.06, 398.05, 'vc', CAFE);
  fx(XD + 0.1, FY + 1.06, 396.9, XD + 0.5, FY + 1.5, 397.6, 'vcS', DST);
  hit(XD, 394.35, XD + 0.82, 398.05, 0, FY + 1.06);
  for (const z of [395.4, 397.6]) for (const x of [341.2, 344.0, 346.8]) {
    CY('vc', x, z, 0.42, FY + 0.72, FY + 0.75, 14, CAFE, { bottom: true });
    CY('vcS', x, z, 0.035, FY, FY + 0.72, 6, DST, { top: false });
    CY('vcS', x, z, 0.24, FY, FY + 0.02, 10, DST);
    hit(x - 0.3, z - 0.3, x + 0.3, z + 0.3, FY, FY + 0.75);
    const a0 = R() * Math.PI;
    for (let c = 0; c < 3; c++) {
      const a = a0 + (c * Math.PI * 2) / 3, ch = [x + Math.cos(a) * 0.7, z + Math.sin(a) * 0.7], ry = face(x - ch[0], z - ch[1]);
      rb(ch[0], FY + 0.45, ch[1], 0.42, 0.04, 0.42, ry, 'wood', TAN);
      const bk = L(ch[0], ch[1], ry, 0, 0.19); rb(bk[0], FY + 0.68, bk[1], 0.4, 0.4, 0.03, ry, 'wood', TAN);
      for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { const lp = L(ch[0], ch[1], ry, lx, lz); beam('vcS', [lp[0], FY, lp[1]], [lp[0], FY + 0.44, lp[1]], 0.025, DST); }
    }
  }
  // planters by the columns' ends
  for (const [x, z] of [[333.6, 393.6], [375.2, 393.6]]) { CY('vc', x, z, 0.32, FY, FY + 0.55, 12, POT); for (let k = 0; k < 5; k++) rb(x + (R() - 0.5) * 0.3, FY + 0.95 + R() * 0.3, z + (R() - 0.5) * 0.3, 0.45, 0.6, 0.45, R() * 3, 'fab', PLANT); hitP(ring(x, z, 0.34), 0, FY + 0.55); }
  // banners hanging under the top balcony's edge (black and old gold)
  for (const [x, px] of [[349.0, S.ban0], [355.0, S.ban1], [361.0, S.ban0]]) {
    const z = EDGE[3](x) + 0.1;
    SG('z', z, x - 0.55, x + 0.55, LV[3] - ST - 4.6, LV[3] - ST - 0.2, 1, px);
    beam('vcS', [x - 0.6, LV[3] - ST - 0.2, z], [x + 0.6, LV[3] - ST - 0.2, z], 0.03, DST);
  }

  yield;
  // ---------------------------------------------------------------- lights (8), pools
  const lt = (x, y, z, i, d, color = 0xffe2c0) => K.light(x, y, z, { intensity: i, distance: d, color, decay: 1.6 });
  lt(336.4, 3.4, 382.3, 16, 12); // lobby (below the ceiling: no hot spot on it)
  lt(341.0, 4.0, 395.0, 22, 16); lt(356.0, 4.0, 395.0, 22, 16); lt(370.0, 4.0, 395.0, 22, 16); // atrium floor
  lt(356.0, 3.9, 387.6, 14, 14); // colonnade
  // the cove up-light: warm, in the void just off the wave edges, washing the soffits and the back walls' cove bands
  lt(346.0, LV[1] - 1.6, 391.6, 30, 20, 0xffc68a); lt(366.0, LV[2] - 1.2, 391.8, 30, 20, 0xffc68a);
  lt(354.0, 22.0, 393.0, 60, 32, 0xfdfbf6); // daylight from the vault
  for (const [x, z, r, i] of [[336.4, 382.3, 3.0, 0.12], [341.0, 395.0, 3.4, 0.1], [356.0, 395.0, 3.6, 0.1], [370.0, 395.0, 3.6, 0.1], [356.0, 387.6, 3.0, 0.1]])
    K.lightPool(x, z, r, { y: FY + 0.012, intensity: i });
  for (let x = 343.0; x < AX1; x += 3.7) dl(x, 387.6, LV[0] - ST - 0.005); // colonnade downlights in the first balcony's soffit

  // ---------------------------------------------------------------- camera containment (the atrium first: interior-perf's pose), nav
  K.interior({ x0: XD, z0: AZ0, x1: AX1, z1: AZ1 }, 0, 28);
  K.interior({ x0: XD, z0: LZ0, x1: LX1, z1: AZ0 }, 0, LC);
  K.interior({ x0: XW, z0: DZ0, x1: XD, z1: DZ1 }, 0, 3.4);
  if (dry) {
    const nav = (ax, az, bx, bz, w) => K.navOpen.push([ax, az, bx, bz, w]);
    nav(328.5, 382.0, 336.4, 382.0, 1.6); // in from Grant St
    nav(336.4, 382.0, 336.4, 387.6, 2.4);
    nav(334.0, 387.6, 375.0, 387.6, 2.4); // colonnade
    nav(334.2, 387.6, 334.2, 393.6, 1.4);
    nav(334.2, 393.6, 375.0, 393.6, 1.6); // between the stair block and the furniture
    nav(337.8, 391.35, 347.4, 391.35, 1.4); // stair
    nav(347.4, 391.35, 347.4, 388.0, 1.6);
  }
}
