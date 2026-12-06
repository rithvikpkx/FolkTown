// Hall of Data Science and AI (DSAI): walk-in interior behind the 2024 entrance (team alt/academic-eng; dsai.js is ours too).
// Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): dsaiInterior() runs plan() once on a DRY
// interior kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on a
// MESH-ONLY kit with the real materials the first time the camera comes near. plan() is deterministic.
// Frame: kit origin O, yaw ROT, so local x = s and local z = t of dsai.js's (s, t) frame (world = O + s*U + t*V); the meshes
// hang under dsai.js's group (which carries baseY), the colliders are world (baseY added by the kit).
// Refs (reference/alt/dsai/interior/, sources.txt): MSKTD photos of the finished building: v110 (the wood learning stair with
// teal / blue / purple / grey cushions, the purple-blue data-network wall, the glass-front computer classroom with an oak
// door, dark porcelain floor, white shell chairs on oak legs, exposed white structure with linear LED pendants, ducts and
// cable trays, the blue band over the whiteboard wall), v19 (the gold Purdue seal set into white terrazzo, the "In gratitude
// to our donors" wall of cream stone tiles, board-formed concrete columns, dark green lounge chairs, black-framed windows),
// v1 (the gallery with its glass guard and dark fascia, the oak feature stair, blue lower wall band, high oak tables).
// No plan was found, so the layout is INFERRED (documented in docs/alt/academic-eng/interiors.md):
//   lobby s 9.9..15.6 x t 22.4..30.8 in the NW bar behind the storefront (terrazzo + seal, ceiling 4.2); commons s 15.6..25.8 x
//   t 17.9..40.2 in the 1-storey infill (porcelain, ceiling 4.9); atrium s 25.8..33.5 x t 17.9..40.2 in the cross wing (8.9 to
//   the ceiling) with the learning stair (10 oak tiers t 23.6..31.6, s 27.9..31.9) and a stair lane beside it (s 31.9..33.5) up
//   to a gallery at 4.6 (t 31.6..40.2) over a glass-front classroom; the network wall on the atrium's east wall and the
//   gallery's south wall; the cross wing's real upper windows (dsai.js wall89 rows at 6.1..8.5) open in the atrium walls.
import { Color, MeshStandardMaterial } from 'three';
import { createInterior } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';

// dsai.js frame (same values; the lib does not import its module)
const O = [-61.9398, -223.7178], U = [0.6242978, 0.7811864];
const ROT = Math.atan2(-U[1], U[0]);

// polished floor: keep the env brightness, drop most of its colour (after krach.js greyEnv; one keyed program shared by the
// terrazzo and the seal, compiled while the lazy group is hidden), so the sky probe does not tint the white terrazzo blue
const greyEnv = (m, key) => {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef USE_ENVMAP
      radiance = mix(vec3(dot(radiance, vec3(0.2126, 0.7152, 0.0722))), radiance, 0.15);
      iblIrradiance = mix(vec3(dot(iblIrradiance, vec3(0.2126, 0.7152, 0.0722))), iblIrradiance, 0.15);
      #endif`);
  };
  m.customProgramCacheKey = () => key + 'EnvGrey';
  return m;
};

// ---------------------------------------------------------------- plan (local = st metres)
const FL = 0.02;
// lobby, commons, atrium (x = s, z = t), ceilings
const LX0 = 9.9, LX1 = 15.6, LZ0 = 22.4, LZ1 = 30.8, LCE = 4.2;
const CX1 = 25.8, CZ0 = 17.9, CZ1 = 40.2, CCE = 4.9;
const AX0 = 26.1, AX1 = 33.5, ACE = 8.9;
// gallery edge, gallery floor, soffit under it; classroom glass front and ceiling
const GZ = 31.6, GL = 4.6, GS = 4.2, KX = 29.6, KCE = 3.2;
// learning stair tiers, stair lane (beside it, along +t)
const TX0 = 27.9, TX1 = 31.9, TZ0 = 23.6, NT = 10, TH = (GL - FL) / NT, TD = 0.8;
const LNX = 32.7, LNW = 1.56, LNT = 0.364, LNS = Math.ceil((GL - FL) / 0.21 - 1e-9), LNH = (GL - FL) / LNS;
// entrance door opening (t) and its axis; the seal
const DZ0 = 26.2, DZ1 = 28.2, DT = 27.2, SC = 13.15, TC = 27.2, SH = 2.05;
// the cross wing's upper windows (dsai.js wall89 rows, y 6.1..8.5): west wall pairs (t), east singles (t centres), south pair (s)
const WY0 = 6.1, WY1 = 8.5;
const WIN_W = [[18.765, 19.715], [20.065, 21.015], [23.345, 24.295], [24.645, 25.595], [27.925, 28.875], [29.225, 30.175], [32.505, 33.455], [33.805, 34.755], [37.085, 38.035], [38.385, 39.335]];
const WIN_E = [20.7, 23.1, 25.5, 27.9, 30.3, 32.7, 35.1].map((c) => [c - 0.5, c + 0.5]);
const WIN_S = [[28.675, 29.625], [29.975, 30.925]];

const c3 = (h) => new Color(h).toArray();
const WH = c3(0xeeeee8), BLK = c3(0x141516), DST = c3(0x2e3034), STEEL = c3(0xbfc3c7), ALU = c3(0xd6d8da);
const BLUE = c3(0x1d4f9c), NAVY = c3(0x22305a), GREEN = c3(0x1f4a44), TEAL = c3(0x2a8c9a), PURP = c3(0x6a4c9c), CGRY = c3(0x4a4c52), TAN = c3(0xb88a5a);
const OAKC = c3(0xd2a670), DOAK = c3(0x5e4128), CHW = c3(0xf2f2ee), MAT = c3(0x3a3c40), PLANT = c3(0x3f6a34), CARP = c3(0x2c4a7a), SPL = c3(0xdfe3e6);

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
function cyl(B, cx, cz, r, y0, y1, n, col, { top = true } = {}) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    const p = (a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    qn(B, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [Math.cos(am), 0, Math.sin(am)], [[(a0 * r), y0], [(a1 * r), y0], [(a1 * r), y1], [(a0 * r), y1]], col);
    if (top) tn(B, [cx, y1, cz], p(a0, y1), p(a1, y1), [0, 1, 0], [cx, cz], [p(a0, y1)[0], p(a0, y1)[2]], [p(a1, y1)[0], p(a1, y1)[2]], col);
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
const TA = atl(1024, 768);
// the network texture is laid out for the gallery's south wall (u = s, v = y, mirrored: the viewer looks +t); NW(a, b) gives
// the attribute uv that shows image point (a, b) in 0..1 under that transform (used on the atrium's east-wall panel)
const NET = { w: 7.4, h: 4.3, s1: AX1, y0: GL };
const NW = (a, b) => [NET.s1 - NET.w * a, NET.y0 + NET.h * b];

// ---------------------------------------------------------------- materials (build only: no textures load before)
function materials() {
  const R = rng(2024);
  const rep = (t, x, y = x) => { t.repeat.set(x, y); return t; };
  // white terrazzo with sparse grey / black chips and zinc divider strips on a 2.4 m grid (v19; 512 px = 2.4 m)
  const terr = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#efede7'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,252,0.10)' : 'rgba(190,184,172,0.06)'; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 70, 20 + R() * 50, R() * 3, 0, Math.PI * 2); g.fill(); }
    const C = ['#ffffff', '#dcd9d2', '#cfcbc2', '#f7f5f0', '#b8b3a9', '#8a867f', '#3b3a37', '#5e5b55'];
    for (let i = 0; i < 15000; i++) { g.fillStyle = C[(R() * (R() < 0.06 ? 8 : 5)) | 0]; const s = 0.7 + R() * R() * 1.8; g.fillRect(R() * w, R() * h, s, s * (0.6 + R() * 0.8)); }
    g.fillStyle = '#aeaba3'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
  });
  // the gold Purdue seal in yellow terrazzo: ring lettering, the shield with its chevron, the griffin's wing strokes (v19)
  const seal = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#d8b54c'; g.fillRect(0, 0, w, h);
    const C = ['#f0d47c', '#b8952f', '#e6c55e', '#c9a43c', '#fff1c0', '#6e5a1e'];
    for (let i = 0; i < 26000; i++) { g.fillStyle = C[(R() * (R() < 0.05 ? 6 : 5)) | 0]; const s = 0.8 + R() * R() * 2.2; g.fillRect(R() * w, R() * h, s, s); }
    g.fillStyle = '#9c8030'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5); g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h);
    const c = w / 2, ink = '#1d1b17';
    g.strokeStyle = ink; g.lineCap = 'round'; g.lineJoin = 'round';
    g.lineWidth = 12; g.beginPath(); g.arc(c, c + 20, 300, Math.PI * 0.05, Math.PI * 0.95); g.stroke(); // lower ring
    // shield: half-disc with a chevron and a pale line (left)
    g.lineWidth = 13; g.beginPath(); g.moveTo(205, 500); g.lineTo(565, 500); g.arc(385, 500, 180, 0, Math.PI); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(230, 560); g.lineTo(385, 680); g.lineTo(540, 560); g.stroke();
    g.beginPath(); g.moveTo(385, 500); g.lineTo(385, 680); g.stroke();
    // griffin: head, beak and wing feathers (right)
    g.lineWidth = 12; g.beginPath(); g.moveTo(560, 420); g.bezierCurveTo(600, 360, 690, 360, 720, 410); g.lineTo(770, 400); g.stroke();
    for (let k = 0; k < 5; k++) { const y = 470 + k * 52; g.beginPath(); g.moveTo(600 + k * 6, y); g.bezierCurveTo(680, y - 20, 760, y - 10, 830 - k * 18, y + 12); g.stroke(); }
    g.beginPath(); g.moveTo(600, 760); g.bezierCurveTo(660, 720, 720, 740, 760, 700); g.stroke();
    // ring lettering over the top
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 96px Helvetica, Arial, sans-serif';
    const txt = 'purdue university', span = Math.PI * 1.05, a0 = -Math.PI / 2 - span / 2;
    for (let i = 0; i < txt.length; i++) { const a = a0 + (span * (i + 0.5)) / txt.length; g.save(); g.translate(c + Math.cos(a) * 395, c + 20 + Math.sin(a) * 395); g.rotate(a + Math.PI / 2); g.fillText(txt[i], 0, 0); g.restore(); }
  }, { repeat: false });
  // dark porcelain: 0.6 x 1.2 m tiles, light grout (v110; 512 px = 2.4 m)
  const tile = canvasTex(512, 512, (g, w, h) => {
    for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 2; tx++) {
      const v = 108 + ((R() * 12) | 0); g.fillStyle = `rgb(${v},${v + 4},${v + 8})`; g.fillRect(tx * 256, ty * 128, 256, 128);
      for (let i = 0; i < 700; i++) { g.fillStyle = R() < 0.5 ? 'rgba(60,64,70,0.12)' : 'rgba(170,175,180,0.10)'; g.fillRect(tx * 256 + R() * 256, ty * 128 + R() * 128, 2, 1.5); }
    }
    g.fillStyle = '#9a9ea2'; for (let ty = 0; ty < 4; ty++) g.fillRect(0, ty * 128, w, 2); g.fillRect(0, 0, 2, h); g.fillRect(256, 0, 2, h);
  });
  // grey mottled carpet (v1; 256 px = 1.2 m)
  const carpet = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#80838a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = R() < 0.5 ? 'rgba(175,178,184,0.22)' : 'rgba(60,62,68,0.2)'; g.beginPath(); g.ellipse(R() * w, R() * h, 6 + R() * 22, 3 + R() * 10, R() * 3, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 3000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(40,42,48,0.25)' : 'rgba(210,212,216,0.2)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
  });
  // board-formed concrete (v19 columns; 256 px = 1.2 m, boards 0.15 m)
  const conc = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#a7a49e'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,250' : '70,66,60'},0.07)`; g.fillRect(0, y, w, 32); g.fillStyle = 'rgba(80,76,70,0.25)'; g.fillRect(0, y, w, 1); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.5 ? 'rgba(80,76,70,0.14)' : 'rgba(225,222,215,0.12)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(60,58,54,0.4)'; g.beginPath(); g.arc(R() * w, R() * h, 0.8 + R() * 1.2, 0, Math.PI * 2); g.fill(); }
  });
  // the data-network wall: purple-blue field, linked glowing nodes, bokeh (v110)
  const net = canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1d2a6e'); gr.addColorStop(0.5, '#3a3290'); gr.addColorStop(1, '#5a3c96'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { const x = R() * w, y = R() * h, r = 80 + R() * 200, rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, R() < 0.5 ? 'rgba(140,120,255,0.35)' : 'rgba(90,190,255,0.28)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h); }
    const P = Array.from({ length: 150 }, () => [R() * w, R() * h, R()]);
    g.lineWidth = 1.2;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d > 120) continue;
      g.strokeStyle = `rgba(205,195,255,${(0.45 * (1 - d / 120)).toFixed(3)})`; g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[j][0], P[j][1]); g.stroke();
    }
    for (const [x, y, k] of P) { const r = 2 + k * 7, rg = g.createRadialGradient(x, y, 0, x, y, r * 2.4); rg.addColorStop(0, 'rgba(255,255,255,0.95)'); rg.addColorStop(0.35, k < 0.5 ? 'rgba(170,150,255,0.6)' : 'rgba(120,210,255,0.6)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8); }
    for (let i = 0; i < 36; i++) { g.fillStyle = `rgba(200,180,255,${(0.04 + R() * 0.07).toFixed(3)})`; g.beginPath(); g.arc(R() * w, R() * h, 12 + R() * 40, 0, Math.PI * 2); g.fill(); }
  });
  // donor wall: cream stone tiles in 1.2 m columns, the header plaque and three name plaques (v19; 1024 x 768 = 4.8 x 3.5 m)
  const donor = canvasTex(1024, 768, (g, w, h) => {
    g.fillStyle = '#ebe8df'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 34) for (let x = 0; x < w; x += 52) { const v = 222 + ((R() * 22) | 0); g.fillStyle = `rgb(${v},${v - 3},${v - 10})`; g.fillRect(x + (((y / 34) | 0) % 2) * 26 - 26, y, 52, 34); }
    for (let i = 0; i < 4000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(150,140,120,0.10)' : 'rgba(255,255,250,0.14)'; g.fillRect(R() * w, R() * h, 2, 2); }
    g.fillStyle = '#b4b0a6'; for (let k = 1; k < 4; k++) g.fillRect(k * 256 - 1, 0, 3, h);
    g.fillStyle = '#f4f4f2'; g.fillRect(352, 250, 320, 44); g.strokeStyle = '#9fa1a4'; g.lineWidth = 2; g.strokeRect(352, 250, 320, 44);
    g.fillStyle = '#26282b'; g.font = 'bold 19px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('IN GRATITUDE TO OUR DONORS', 512, 273);
    for (const x of [372, 466, 560]) {
      g.fillStyle = '#d9dadc'; g.fillRect(x, 304, 88, 168); g.strokeStyle = '#a9abae'; g.strokeRect(x, 304, 88, 168);
      g.fillStyle = '#4a4c50'; for (let k = 0; k < 18; k++) g.fillRect(x + 10, 316 + k * 8.4, 34 + R() * 34, 2.4);
    }
  }, { repeat: false });
  // sign atlas (1024 x 768): name panel (0..128), whiteboard (128..384), P screen / room sign / banner (384..512), the
  // PURDUE UNIVERSITY wall panel (512..768, x 0..576; v18)
  const sign = canvasTex(1024, 768, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#2a2c30'; g.fillRect(0, 0, 1024, 128);
    g.fillStyle = '#f4f4f0'; g.font = 'bold 50px Helvetica, Arial, sans-serif'; g.fillText('HALL OF DATA SCIENCE AND AI', 512, 58);
    g.fillStyle = '#cfb991'; g.fillRect(352, 96, 320, 4);
    // whiteboard with marker work
    g.fillStyle = '#fbfbfa'; g.fillRect(0, 128, 1024, 256);
    g.strokeStyle = '#2a4aa8'; g.lineWidth = 3; g.beginPath(); g.moveTo(80, 340); g.lineTo(80, 170); g.moveTo(80, 340); g.lineTo(380, 340); g.stroke();
    g.beginPath(); for (let x = 0; x <= 290; x += 5) { const y = 330 - 140 / (1 + Math.exp(-(x - 140) / 30)); x ? g.lineTo(90 + x, y) : g.moveTo(90 + x, y); } g.stroke();
    g.fillStyle = '#1f1f22'; g.font = '28px "Comic Sans MS", "Marker Felt", cursive'; g.textAlign = 'left';
    g.fillText('σ(z) = 1 / (1 + e^-z)', 450, 190); g.fillText('L = -Σ y log ŷ', 450, 240); g.fillText('∇w ← w - η ∂L/∂w', 450, 290);
    g.strokeStyle = '#b8322a'; g.beginPath(); g.ellipse(560, 240, 120, 26, 0, 0, Math.PI * 2); g.stroke();
    g.textAlign = 'center';
    // P screen
    g.fillStyle = '#f6f6f4'; g.fillRect(0, 384, 256, 128);
    g.fillStyle = '#121316'; g.font = 'italic bold 96px Georgia, serif'; g.fillText('P', 128, 446);
    // room sign
    g.fillStyle = '#2b2d30'; g.fillRect(256, 384, 256, 128);
    g.fillStyle = '#ffffff'; g.font = 'bold 40px Helvetica, Arial, sans-serif'; g.fillText('DSAI 1013', 384, 430);
    g.font = '20px Helvetica, Arial, sans-serif'; g.fillText('Computing Lab', 384, 474);
    // banner
    g.fillStyle = '#121316'; g.fillRect(512, 384, 512, 128); g.fillStyle = '#cfb991'; g.fillRect(512, 384, 512, 10); g.fillRect(512, 502, 512, 10);
    g.fillStyle = '#cfb991'; g.font = 'bold 44px Helvetica, Arial, sans-serif'; g.fillText('DATA SCIENCE  ·  AI', 768, 436);
    g.fillStyle = '#ffffff'; g.font = '20px Helvetica, Arial, sans-serif'; g.fillText('PURDUE UNIVERSITY', 768, 476);
    // wall panel: black frame, white field, the slanted P mark and the wordmark
    g.fillStyle = '#141414'; g.fillRect(0, 512, 576, 256); g.fillStyle = '#fbfbf9'; g.fillRect(10, 522, 556, 236);
    g.fillStyle = '#141414'; g.save(); g.translate(150, 640); g.transform(1, 0, -0.25, 1, 0, 0);
    g.fillRect(-52, -46, 26, 92); g.fillRect(-52, -46, 70, 22); g.fillRect(-52, -6, 70, 20); g.fillRect(4, -46, 24, 60);
    g.fillRect(-82, 30, 40, 16); g.fillRect(-30, -46, 6, 4); g.restore();
    g.textAlign = 'left'; g.font = 'bold 64px Georgia, serif'; g.fillText('PURDUE', 220, 622); g.font = 'bold 30px Georgia, serif'; g.fillText('UNIVERSITY', 224, 676);
    g.textAlign = 'center';
  }, { repeat: false });
  rep(terr, 1 / 2.4); rep(tile, 1 / 2.4); rep(carpet, 1 / 1.2); rep(conc, 1 / 1.2);
  net.repeat.set(-1 / NET.w, 1 / NET.h); net.offset.set(NET.s1 / NET.w, -NET.y0 / NET.h);
  const maple = rep(tex('hotspots/academic-eng/maple.jpg'), 0.8);
  const M = {
    terr: greyEnv(std({ map: terr, roughness: 0.14, envMapIntensity: 1.0, emissive: 0x302d28 }), 'dsaiTerr'),
    seal: greyEnv(std({ map: seal, roughness: 0.14, envMapIntensity: 1.0, emissive: 0x302d28, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'dsaiTerr'),
    tile: std({ map: tile, roughness: 0.55, emissive: 0x1a1712 }),
    carpet: std({ map: carpet, roughness: 1, emissive: 0x12100d }),
    white: std({ color: 0xf1f0ec, roughness: 0.8, emissive: 0x2e2b26 }),
    conc: std({ map: conc, roughness: 0.9, emissive: 0x201d19 }),
    oak: std({ map: maple, color: 0xfff3e0, roughness: 0.5, emissive: 0x3a2b16 }), // pale honey maple (v110, v113)
    vc: std({ vertexColors: true, roughness: 0.85, emissive: 0x1c1915 }),
    vcS: std({ vertexColors: true, roughness: 0.35, metalness: 0.6 }),
    fab: std({ vertexColors: true, roughness: 0.95, emissive: 0x0a0908 }),
    glass: clearArchGlassMaterial({ name: 'dsai_int_glass' }),
    frost: std({ color: 0xe6efec, transparent: true, opacity: 0.2, roughness: 0.15, depthWrite: false }),
    light: new MeshStandardMaterial({ name: 'dsai_int_light', color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 2.0, roughness: 0.4 }),
    net: std({ map: net, emissiveMap: net, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.6 }),
    donor: std({ map: donor, roughness: 0.6, emissive: 0x26231e }),
    sign: std({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5 }),
  };
  for (const [k, m] of Object.entries(M)) { if (!m.name) m.name = 'dsai_int_' + k; if (k !== 'glass' && k !== 'light' && k !== 'frost') m.userData.interior = true; }
  return M;
}

/**
 * @param {number} baseY dsai.js's footprint base (world y of local 0)
 * @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior }
 */
export function dsaiInterior(baseY = 0) {
  const o = { origin: O, yaw: ROT, name: 'dsai_interior', surface: 'concrete' };
  const D = createInterior({ ...o, baseY, dry: true });
  plan(D, true);
  const res = D.finish();
  for (const l of res.lights) l.position.y -= baseY; // the loader parents them to dsai.js's group, which carries baseY
  const interior = {
    anchor: D.toW(24, 29), radius: 120, show: 40,
    entrances: [[...D.toW(9.0, DT), baseY + 1.2]],
    build: async () => {
      const materialsReady = materials();
      await new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : r()));
      const K = createInterior({ ...o, baseY: 0, meshOnly: true, materials: materialsReady });
      plan(K, false);
      const { tris } = K.finish();
      K.group.userData.tris = tris;
      K.group.traverse((m) => { if (m.isMesh) m.castShadow = false; });
      interior.built = K.group;
      return { group: K.group };
    },
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior };
}

function plan(K, dry) {
  const COLK = new Set(['vc', 'vcS', 'fab']);
  const B = (k) => K.buf(k, COLK.has(k));
  const cc = (k, col) => (COLK.has(k) ? col || WH : undefined);
  const Q = (k, axis, c, u0, u1, v0, v1, n, col, uvs) => { if (!dry) aq(B(k), axis, c, u0, u1, v0, v1, n, uvs, cc(k, col)); };
  const QN = (k, a, b, c, d, n, col, uvs) => { if (!dry) qn(B(k), a, b, c, d, n, uvs, cc(k, col)); };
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
  const dl = (x, z, y, r = 0.1) => { if (dry) return; const Lt = B('light'); for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; tn(Lt, [x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, -1, 0]); } };
  /** sign-atlas quad on an axis plane from canvas pixels */
  const SG = (axis, c, u0, u1, v0, v1, n, px) => Q('sign', axis, c, u0, u1, v0, v1, n, null, TA(...px, axis, n));
  /** box between depth d0..d1 off an axis wall, along it u0..u1 */
  const bw = (axis, d0, d1, u0, u1, y0, y1, k, col) => (axis === 'x' ? fx(Math.min(d0, d1), y0, u0, Math.max(d0, d1), y1, u1, k, col) : fx(u0, y0, Math.min(d0, d1), u1, y1, Math.max(d0, d1), k, col));

  // ---------------------------------------------------------------- floors (+ floor colliders)
  Q('terr', 'y', FL, LX0, LX1, LZ0, LZ1, 1);
  // the seal square is set on the diagonal (v19), lettering read from the door: canvas top-left at the far (+s) corner
  // (this floor quad shows canvas x = 1 - u, y = 1 - v)
  QN('seal', [SC - SH, FL + 0.003, TC], [SC, FL + 0.003, TC - SH], [SC + SH, FL + 0.003, TC], [SC, FL + 0.003, TC + SH], [0, 1, 0], null, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  Q('vc', 'y', FL, 9.6, LX0, 23.0, 29.2, 1, DST); // threshold
  Q('vc', 'y', FL + 0.004, 9.95, 11.1, DZ0 + 0.12, DZ1 - 0.12, 1, MAT); // walk-off mat
  Q('tile', 'y', FL, LX1, AX1, CZ0, CZ1, 1);
  for (const [z0, z1] of [[18.4, 22.8], [32.4, 36.8]]) Q('carpet', 'y', FL + 0.004, 16.4, 24.8, z0, z1, 1);
  hit(9.6, LZ0, LX1, LZ1, -0.3, FL, fl);
  hit(LX1, CZ0, AX1, CZ1, -0.3, FL, fl);

  // ---------------------------------------------------------------- the storefront from inside (dsai.js veils its own while this shows)
  WR('white', 'x', LX0, LZ0, LZ1, FL, LCE, [[23.0, 0, 29.2, LCE]], 1);
  Q('vc', 'x', LX0 + 0.005, 23.0, 29.2, 3.3, LCE, 1, BLK); // behind the louvre band
  for (const [a, b, y0] of [[23.25, DZ0, 0], [DZ1, 28.95, 0], [DZ0, DZ1, 2.6]]) Q('glass', 'x', LX0, a, b, y0, 3.3, 1);
  for (const t of [23.25, 24.39, 25.53, DZ0, DZ1, 28.95]) fx(9.78, 0, t - 0.04, 9.98, 3.3, t + 0.04, 'vc', BLK); // mullions + door posts
  for (const [a, b] of [[23.25, DZ0], [DZ1, 28.95]]) fx(9.8, 0.03, a, 9.98, 0.13, b, 'vc', BLK);
  for (const y of [2.6, 3.3]) fx(9.8, y - 0.05, 23.25, 9.98, y + 0.05, 28.95, 'vc', BLK);
  // two glass leaves swung inward along +s (clear width ~1.82 m)
  for (const [tz, sd] of [[DZ0 + 0.04, 1], [DZ1 - 0.04, -1]]) {
    const z0 = Math.min(tz, tz + sd * 0.05), z1 = Math.max(tz, tz + sd * 0.05);
    Q('glass', 'z', tz + sd * 0.025, 10.01, 10.81, FL + 0.14, 2.49, sd);
    fx(9.95, FL, z0, 10.01, 2.55, z1, 'vc', BLK); fx(10.81, FL, z0, 10.87, 2.55, z1, 'vc', BLK);
    fx(10.01, FL, z0, 10.81, FL + 0.14, z1, 'vc', BLK); fx(10.01, 2.49, z0, 10.81, 2.55, z1, 'vc', BLK);
    for (const s of [-1, 1]) { const zp = tz + sd * 0.025 + s * 0.09; beam('vcS', [10.66, 0.9, zp], [10.66, 1.9, zp], 0.03, STEEL); for (const y of [0.95, 1.85]) beam('vcS', [10.66, y, tz + sd * 0.025], [10.66, y, zp], 0.02, STEEL); }
    hit(9.95, z0, 10.87, z1, 0, 2.55);
  }
  hit(9.6, LZ0, LX0, 23.0, 0, LCE); hit(9.6, 29.2, LX0, LZ1, 0, LCE); // facade wall
  hit(9.85, 23.0, 9.95, DZ0, 0, LCE); hit(9.85, DZ1, 9.95, 29.2, 0, LCE); hit(9.85, DZ0, 9.95, DZ1, 2.6, LCE); // storefront

  // ---------------------------------------------------------------- lobby: name wall (N), donor wall (S), ceiling, columns
  WR('white', 'z', LZ0, LX0, LX1, FL, LCE, [], 1);
  fx(10.35, 2.55, LZ0, 15.25, 3.25, LZ0 + 0.03, 'vc', DST);
  SG('z', LZ0 + 0.032, 10.4, 15.2, 2.6, 3.2, 1, [0, 0, 1024, 128]);
  WR('white', 'z', LZ1, LX0, LX1, FL, LCE, [], -1);
  Q('donor', 'z', LZ1 - 0.012, 10.4, 15.2, FL + 0.1, 3.6, -1, null, [[1, 0], [0, 0], [0, 1], [1, 1]]);
  Q('vc', 'z', LZ1 - 0.014, 10.4, 15.2, FL, FL + 0.1, -1, DST);
  for (const [axis, c, u0, u1, n] of [['x', LX0, LZ0, 23.0, 1], ['x', LX0, 29.2, LZ1, 1], ['z', LZ0, LX0, LX1, 1], ['z', LZ1, LX0, 10.4, -1], ['z', LZ1, 15.2, LX1, -1]]) Q('vc', axis, c + n * 0.012, u0, u1, FL, FL + 0.1, n, DST); // base
  Q('white', 'y', LCE, LX0, LX1, LZ0, LZ1, -1);
  for (let t = 23.1; t < LZ1; t += 1.4) fx(LX0, LCE - 0.26, t - 0.08, LX1, LCE, t + 0.08, 'white');
  Q('white', 'x', LX1, LZ0, LZ1, LCE, CCE, 1); // step up to the commons ceiling
  const pendX = (x0, x1, z, y, top) => { fx(x0, y, z - 0.06, x1, y + 0.08, z + 0.06, 'vcS', ALU); Q('light', 'y', y - 0.002, x0 + 0.03, x1 - 0.03, z - 0.045, z + 0.045, -1); for (const x of [x0 + 0.3, x1 - 0.3]) beam('vcS', [x, y + 0.08, z], [x, top, z], 0.012, STEEL); };
  const pendZ = (x, z0, z1, y, top) => { fx(x - 0.06, y, z0, x + 0.06, y + 0.08, z1, 'vcS', ALU); Q('light', 'y', y - 0.002, x - 0.045, x + 0.045, z0 + 0.03, z1 - 0.03, -1); for (const z of [z0 + 0.3, z1 - 0.3]) beam('vcS', [x, y + 0.08, z], [x, top, z], 0.012, STEEL); };
  for (const t of [23.8, 26.5, 29.4]) pendX(10.5, 15.0, t, 3.7, LCE - 0.26);
  const column = (x, z, y0, y1, s = 0.55) => { fx(x - s / 2, y0, z - s / 2, x + s / 2, y1, z + s / 2, 'conc'); hit(x - s / 2, z - s / 2, x + s / 2, z + s / 2, y0, y1); };
  column(LX1, 24.0, FL, CCE); column(LX1, 29.6, FL, CCE);

  // ---------------------------------------------------------------- commons: walls, kitchenette, ceiling with exposed services
  WR('white', 'z', CZ0, LX1, CX1, FL, CCE, [], 1);
  Q('vc', 'z', CZ0 + 0.006, LX1, CX1, 3.4, CCE, 1, BLUE); // blue band over the whiteboard wall (v110)
  fx(16.95, 0.85, CZ0, 21.45, 2.15, CZ0 + 0.03, 'vcS', ALU);
  SG('z', CZ0 + 0.033, 17.0, 21.4, 0.9, 2.1, 1, [0, 128, 1024, 384]);
  fx(17.0, 0.83, CZ0, 21.4, 0.86, CZ0 + 0.08, 'vcS', ALU);
  WR('white', 'x', LX1, CZ0, LZ0, FL, CCE, [], 1);
  WR('white', 'x', LX1, LZ1, CZ1, FL, CCE, [], 1);
  Q('vc', 'x', LX1 + 0.006, LZ1, CZ1, FL, 0.9, 1, BLUE); // blue lower band (v1)
  Q('vc', 'x', LX1 + 0.006, CZ0, LZ0, FL, FL + 0.1, 1, DST);
  WR('white', 'z', CZ1, LX1, CX1, FL, CCE, [], -1);
  Q('vc', 'z', CZ1 - 0.006, 21.95, CX1, FL, FL + 0.1, -1, DST);
  Q('vc', 'z', CZ0 + 0.008, LX1, CX1, FL, FL + 0.1, 1, DST);
  // kitchenette (oak base and uppers, white top, splash) and a blue island
  fx(16, FL, 39.6, 21, 0.88, CZ1, 'oak'); fx(15.98, 0.88, 39.58, 21.02, 0.92, CZ1, 'vc', WH);
  Q('vc', 'z', CZ1 - 0.006, 16, 21, 0.92, 1.5, -1, SPL); fx(16, 1.5, 39.85, 21, 2.3, CZ1, 'oak');
  fx(21.05, FL, 39.5, 21.95, 2.1, CZ1, 'vcS', STEEL);
  for (let x = 16.5; x < 21; x += 0.62) fx(x - 0.12, 0.7, 39.58, x + 0.12, 0.72, 39.6, 'vcS', STEEL);
  hit(16, 39.55, 21.95, CZ1, 0, 2.3);
  fx(17.3, FL, 37.15, 19.7, 0.88, 38.05, 'vc', BLUE); fx(17.25, 0.88, 37.1, 19.75, 0.92, 38.1, 'vc', WH);
  hit(17.25, 37.1, 19.75, 38.1, 0, 0.92);
  // ceiling: white deck, joists, a girder on two columns, a round duct, a cable tray, linear pendants
  Q('white', 'y', CCE, LX1, CX1, CZ0, CZ1, -1);
  for (let t = 18.65; t < CZ1; t += 1.5) fx(LX1, CCE - 0.3, t - 0.06, CX1, CCE, t + 0.06, 'white');
  fx(20.55, 4.3, CZ0, 20.85, CCE - 0.3, CZ1, 'white');
  column(20.7, 23.0, FL, 4.3); column(20.7, 31.6, FL, 4.3);
  CYZ('vcS', 24.0, 4.32, CZ0, CZ1, 0.26, 12, ALU);
  fx(19.3, 4.4, CZ0, 19.8, 4.42, CZ1, 'vcS', ALU); fx(19.3, 4.4, CZ0, 19.32, 4.5, CZ1, 'vcS', ALU); fx(19.78, 4.4, CZ0, 19.8, 4.5, CZ1, 'vcS', ALU);
  for (let z = 18.6; z < CZ1 - 2; z += 3.6) { pendZ(17.9, z, z + 3.0, 3.85, CCE - 0.3); pendZ(22.9, z, z + 3.0, 3.85, CCE - 0.3); }
  // the commons / atrium edge: soffit and the downstand face
  Q('white', 'x', CX1, CZ0, CZ1, GS, CCE, -1);
  Q('white', 'y', GS, CX1, AX0, CZ0, GZ, -1);
  for (const z of [23.0, 31.6, 36.4]) column(25.95, z, FL, GS);

  // ---------------------------------------------------------------- atrium walls (+ the cross wing's real windows)
  const win = (axis, c, n, a, b, y0, y1, dep) => {
    const g = c - n * (dep - 0.02), lo = Math.min(c, c - n * dep), hi = Math.max(c, c - n * dep);
    if (axis === 'x') { Q('white', 'z', a, lo, hi, y0, y1, 1); Q('white', 'z', b, lo, hi, y0, y1, -1); Q('white', 'y', y1, lo, hi, a, b, -1); Q('white', 'y', y0, lo, hi, a, b, 1); }
    else { Q('white', 'x', a, lo, hi, y0, y1, 1); Q('white', 'x', b, lo, hi, y0, y1, -1); Q('white', 'y', y1, a, b, lo, hi, -1); Q('white', 'y', y0, a, b, lo, hi, 1); }
    Q('glass', axis, g, a, b, y0, y1, n);
    const d1 = g + n * 0.05, yt = y1 - 0.62;
    for (const [u0, u1, v0, v1] of [[a, b, y0, y0 + 0.06], [a, b, y1 - 0.06, y1], [a, a + 0.06, y0, y1], [b - 0.06, b, y0, y1], [a, b, yt - 0.03, yt + 0.03]]) bw(axis, g, d1, u0, u1, v0, v1, 'vc', BLK);
  };
  WR('white', 'z', CZ0, CX1, AX1, FL, ACE, [], 1);
  WR('white', 'x', AX1, CZ0, CZ1, FL, ACE, WIN_E.map(([a, b]) => [a, WY0, b, WY1]), -1);
  WR('white', 'z', CZ1, CX1, AX1, FL, GS, [], -1);
  WR('net', 'z', CZ1, AX0, AX1, GL, ACE, WIN_S.map(([a, b]) => [a, WY0, b, WY1]), -1);
  WR('white', 'x', AX0, CZ0, GZ, GS, ACE, WIN_W.map(([a, b]) => [a, WY0, b, WY1]), 1);
  WR('white', 'x', AX0, GZ, CZ1, GL, ACE, WIN_W.map(([a, b]) => [a, WY0, b, WY1]), 1);
  for (const [a, b] of WIN_W) win('x', AX0, 1, a, b, WY0, WY1, 0.15);
  for (const [a, b] of WIN_E) win('x', AX1, -1, a, b, WY0, WY1, 0.15);
  for (const [a, b] of WIN_S) win('z', CZ1, -1, a, b, WY0, WY1, 0.15);
  // oak slat wall on the atrium's north side, and the banner over it
  Q('vc', 'z', CZ0 + 0.008, CX1, AX1, FL, GS, 1, DST);
  for (let s = CX1 + 0.08; s < AX1 - 0.04; s += 0.12) fx(s - 0.025, FL + 0.1, CZ0 + 0.01, s + 0.025, GS - 0.08, CZ0 + 0.06, 'oak');
  fx(CX1, GS - 0.08, CZ0, AX1, GS, CZ0 + 0.08, 'oak'); fx(CX1, FL, CZ0, AX1, FL + 0.1, CZ0 + 0.07, 'vc', DST);
  SG('z', CZ0 + 0.01, 27.8, 31.8, 6.0, 7.0, 1, [512, 384, 1024, 512]);
  // the data-network panel on the east wall beside the stair lane: a rectangle and a trapezoid that follows the stair
  if (!dry) {
    const Nt = B('net'), x = AX1 - 0.012, P = (t, y) => [x, y, t], uv = (t, y) => NW((t - 20) / 9.0, (y - 0.9) / 5.0);
    const yB = 0.9 + (29.0 - TZ0) / LNT * LNH; // panel foot above the lane's stair line at t 29
    qn(Nt, P(20, 0.9), P(TZ0, 0.9), P(TZ0, 5.9), P(20, 5.9), [-1, 0, 0], [uv(20, 0.9), uv(TZ0, 0.9), uv(TZ0, 5.9), uv(20, 5.9)]);
    qn(Nt, P(TZ0, 0.9), P(29.0, yB), P(29.0, 5.9), P(TZ0, 5.9), [-1, 0, 0], [uv(TZ0, 0.9), uv(29.0, yB), uv(29.0, 5.9), uv(TZ0, 5.9)]);
    const S = B('vcS');
    for (const [p, q] of [[[x, 5.9, 20], [x, 5.9, 29]], [[x, 0.9, 20], [x, 0.9, TZ0]], [[x, 0.9, TZ0], [x, yB, 29]], [[x, 0.9, 20], [x, 5.9, 20]], [[x, yB, 29], [x, 5.9, 29]]]) K.beam(S, p, q, 0.03, DST);
  }
  // ceiling: deck, beams, a round duct, a cable tray, linear pendants
  Q('white', 'y', ACE, CX1, AX1, CZ0, CZ1, -1);
  for (const t of [20.9, 25.4, 29.9, 34.4, 38.9]) fx(AX0, ACE - 0.45, t - 0.15, AX1, ACE, t + 0.15, 'white');
  CYZ('vcS', 27.0, 8.25, CZ0, CZ1, 0.3, 12, ALU);
  fx(31.75, 7.95, CZ0, 32.25, 7.97, CZ1, 'vcS', ALU); fx(31.75, 7.95, CZ0, 31.77, 8.05, CZ1, 'vcS', ALU); fx(32.23, 7.95, CZ0, 32.25, 8.05, CZ1, 'vcS', ALU);
  for (let z = 18.5; z < CZ1 - 2; z += 3.5) { pendZ(28.5, z, z + 3.0, 7.5, ACE - 0.45); pendZ(31.0, z, z + 3.0, 7.5, ACE - 0.45); }

  // ---------------------------------------------------------------- the learning stair: 10 oak tiers with cushions, glass side guard
  const CUSH = [TEAL, BLUE, PURP, CGRY];
  for (let k = 0; k < NT; k++) {
    const z0 = TZ0 + k * TD, z1 = z0 + TD, y = FL + (k + 1) * TH, yp = FL + k * TH;
    Q('oak', 'y', y, TX0, TX1, z0, z1, 1);
    Q('oak', 'z', z0, TX0, TX1, yp, y, -1);
    Q('oak', 'x', TX0, z0, z1, FL, y, -1);
    Q('oak', 'x', TX1, z0, z1, FL, y, 1);
    fx(TX0, y - 0.025, z0 - 0.012, TX1, y, z0 + 0.012, 'vc', OAKC); // nosing
    // stepped edge band on the open side face so the tiers read as steps, not a wedge
    Q('vc', 'x', TX0 - 0.006, z0, z1, y - 0.05, y, -1, DOAK);
    Q('vc', 'x', TX0 - 0.006, z0, z0 + 0.05, yp, y - 0.05, -1, DOAK);
    for (const s of [28.6, 31.2]) Q('light', 'z', z0 - 0.004, s, s + 0.12, yp + 0.1, yp + 0.14, -1); // step lights
    hit(TX0, z0, TX1, z1, 0, y);
    // cushions on the front half of the tread (v110: teal, blue, purple, grey)
    for (let j = 0; j < 2; j++) {
      if ((k * 3 + j * 5) % 7 === 3) continue;
      const s0 = TX0 + 0.3 + j * 1.9 + ((k * 37) % 5) * 0.08;
      fx(s0, y, z0 + 0.06, s0 + 1.1, y + 0.09, z0 + 0.52, 'fab', CUSH[(k + j * 2) % 4]);
    }
    if (k >= 1) { // guard on the open (west) side
      Q('frost', 'x', TX0 + 0.02, z0, z1, y + 0.05, y + 1.0, -1);
      fx(TX0, y + 0.98, z0, TX0 + 0.05, y + 1.03, z1, 'vcS', STEEL);
      beam('vcS', [TX0 + 0.025, y, z0 + 0.04], [TX0 + 0.025, y + 1.0, z0 + 0.04], 0.035, STEEL);
      hit(TX0 - 0.02, z0, TX0 + 0.06, z1, y, y + 1.05);
    }
  }
  // stair lane beside the tiers (22 steps), a rail between, a wall rail
  if (!dry) K.stairs({ x: LNX, z: TZ0, dir: [0, 1], width: LNW, y0: FL, rise: GL - FL, tread: LNT, maxStep: 0.21, mat: 'oak', riserMat: 'oak', stringerMat: 'white', rails: false });
  else K.stairs({ x: LNX, z: TZ0, dir: [0, 1], width: LNW, y0: FL, rise: GL - FL, tread: LNT, maxStep: 0.21, rails: false });
  { const top = (i) => FL + (i + 1) * LNH, zc = (i) => TZ0 + (i + 0.5) * LNT;
    for (let i = 0; i < LNS; i++) hit(31.88, TZ0 + i * LNT, 31.96, TZ0 + (i + 1) * LNT, 0, top(i) + 1.0);
    for (let i = 0; i < LNS; i += 3) beam('vcS', [31.92, top(i), zc(i)], [31.92, top(i) + 0.95, zc(i)], 0.045, STEEL);
    beam('vcS', [31.92, top(0) + 0.95, zc(0)], [31.92, top(LNS - 1) + 0.95, zc(LNS - 1)], 0.05, STEEL);
    beam('vcS', [AX1 - 0.08, top(0) + 0.9, zc(0)], [AX1 - 0.08, top(LNS - 1) + 0.9, zc(LNS - 1)], 0.045, STEEL);
    for (let i = 1; i < LNS; i += 5) beam('vcS', [AX1 - 0.08, top(i) + 0.9, zc(i)], [AX1 - 0.005, top(i) + 0.9, zc(i)], 0.02, STEEL);
  }

  // ---------------------------------------------------------------- gallery at 4.6 over the classroom and open seating
  Q('terr', 'y', GL, AX0, AX1, GZ, CZ1, 1);
  hit(AX0, GZ, AX1, CZ1, GS, GL, fl);
  Q('vc', 'z', GZ - 0.005, CX1, TX0, GS, GL + 0.12, -1, DST); // dark fascia (v1)
  Q('frost', 'z', GZ, AX0, TX0, GL + 0.12, GL + 1.05, -1);
  fx(AX0, GL + 1.03, GZ - 0.03, TX0, GL + 1.08, GZ + 0.03, 'vcS', STEEL);
  hit(AX0, GZ - 0.04, TX0, GZ + 0.04, GL, GL + 1.1);
  for (const [axis, c, u0, u1, n] of [['z', CZ1, AX0, AX1, -1], ['x', AX0, GZ, CZ1, 1], ['x', AX1, GZ, CZ1, -1]]) Q('vc', axis, c + n * 0.012, u0, u1, GL, GL + 0.1, n, DST);
  Q('white', 'y', GS, CX1, KX, GZ, CZ1, -1); // soffit over the open seating
  for (const z of [33.0, 35.6, 38.2]) for (const x of [26.8, 28.6]) dl(x, z, GS - 0.005, 0.12);
  // classroom: glass front with an oak door, blue carpet, white desks with monitors, the P screen (v110)
  Q('white', 'z', GZ + 0.015, TX0, KX, FL, GS, 1);
  Q('white', 'z', GZ + 0.015, KX, AX1, FL, KCE, 1);
  for (const [a, b] of [[GZ, 32.4], [33.4, CZ1]]) Q('glass', 'x', KX, a, b, FL, KCE, -1);
  for (let t = GZ + 0.025; t < CZ1; t += 1.2) if (t < 32.3 || t > 33.5) fx(KX - 0.03, FL, t - 0.025, KX + 0.03, KCE, t + 0.025, 'vc', BLK);
  for (const y of [FL + 0.04, KCE - 0.03]) fx(KX - 0.03, y - 0.04, GZ, KX + 0.03, y + 0.04, CZ1, 'vc', BLK);
  Q('white', 'x', KX, GZ, CZ1, KCE, GS, -1);
  Q('oak', 'x', KX - 0.02, 32.45, 33.35, FL, 2.3, -1);
  Q('glass', 'x', KX - 0.025, 32.6, 32.75, 0.9, 2.1, -1);
  for (const [z0, z1, y0, y1] of [[32.4, 32.45, FL, 2.35], [33.35, 33.4, FL, 2.35], [32.4, 33.4, 2.3, 2.35]]) fx(KX - 0.04, y0, z0, KX + 0.03, y1, z1, 'vcS', ALU);
  beam('vcS', [KX - 0.08, 0.9, 33.2], [KX - 0.08, 1.4, 33.2], 0.025, STEEL);
  SG('x', KX - 0.012, 32.2, 33.4, 3.4, 4.0, -1, [256, 384, 512, 512]);
  hit(KX - 0.05, GZ, KX + 0.05, CZ1, 0, GS);
  Q('vc', 'y', FL + 0.004, KX, AX1, GZ, CZ1, 1, CARP);
  Q('white', 'y', KCE, KX, AX1, GZ, CZ1, -1);
  for (const z of [33.4, 36.0, 38.6]) Q('light', 'y', KCE - 0.005, 30.4, 32.8, z - 0.3, z + 0.3, -1);
  for (const z of [33.0, 34.6, 36.2, 37.8]) {
    fx(30.1, 0.72, z - 0.3, 33.2, 0.75, z + 0.3, 'vc', WH);
    for (const x of [30.15, 33.15]) fx(x - 0.03, FL, z - 0.27, x + 0.03, 0.72, z + 0.27, 'vcS', STEEL);
    for (const x of [30.65, 31.65, 32.65]) { fx(x - 0.26, 0.82, z + 0.18, x + 0.26, 1.14, z + 0.21, 'vc', BLK); beam('vcS', [x, 0.75, z + 0.22], [x, 0.84, z + 0.22], 0.03, DST); rb(x, 0.47, z - 0.62, 0.48, 0.06, 0.46, 0, 'vc', DST); rb(x, 0.78, z - 0.86, 0.46, 0.5, 0.05, 0, 'vc', DST); beam('vcS', [x, FL, z - 0.62], [x, 0.44, z - 0.62], 0.04, STEEL); }
    hit(30.05, z - 0.32, 33.25, z + 0.32, 0, 1.14);
  }
  SG('z', CZ1 - 0.02, 30.6, 32.6, 1.2, 2.2, -1, [0, 384, 256, 512]);
  fx(30.55, 1.15, CZ1 - 0.06, 32.65, 2.25, CZ1 - 0.015, 'vc', BLK);

  // ---------------------------------------------------------------- furniture (v110, v19, v1)
  const shell = (x, z, ry, y = FL) => { // white shell chair on splayed oak legs
    rb(x, y + 0.45, z, 0.46, 0.04, 0.44, ry, 'vc', CHW);
    const bk = L(x, z, ry, 0, 0.22); rb(bk[0], y + 0.68, bk[1], 0.46, 0.42, 0.04, ry, 'vc', CHW);
    for (const [lx, lz] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) { const a = L(x, z, ry, lx * 1.15, lz * 1.15), b = L(x, z, ry, lx * 0.8, lz * 0.8); beam('vc', [a[0], y, a[1]], [b[0], y + 0.43, b[1]], 0.03, OAKC); }
    hitR(x, z, 0.48, 0.48, ry, y, y + 0.9);
  };
  const rtable = (x, z, y = FL, r = 0.6) => { // round oak table on a steel star base
    CY('oak', x, z, r, y + 0.72, y + 0.75, 20); beam('vcS', [x, y, z], [x, y + 0.72, z], 0.06, STEEL);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; beam('vcS', [x, y + 0.02, z], [x + Math.cos(a) * 0.34, y + 0.02, z + Math.sin(a) * 0.34], 0.04, STEEL); }
    hitP(ring(x, z, r, 10), y, y + 0.75);
  };
  const group = (x, z, n = 4, y = FL, a0 = 0) => { rtable(x, z, y); for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2, cx = x + Math.cos(a) * 0.86, cz = z + Math.sin(a) * 0.86; shell(cx, cz, face(x - cx, z - cz), y); } };
  const lounge = (x, z, ry, col = GREEN, y = FL) => { // upholstered high-back shell on black legs
    rb(x, y + 0.4, z, 0.72, 0.12, 0.66, ry, 'fab', col);
    const bk = L(x, z, ry, 0, 0.28); rb(bk[0], y + 0.72, bk[1], 0.76, 0.66, 0.12, ry, 'fab', col);
    for (const s of [-1, 1]) { const p = L(x, z, ry, s * 0.36, 0.05); rb(p[0], y + 0.58, p[1], 0.1, 0.3, 0.56, ry, 'fab', col); }
    for (const [lx, lz] of [[-0.3, -0.26], [0.3, -0.26], [-0.3, 0.26], [0.3, 0.26]]) { const p = L(x, z, ry, lx, lz); beam('vcS', [p[0], y, p[1]], [p[0], y + 0.34, p[1]], 0.025, BLK); }
    hitR(x, z, 0.8, 0.76, ry, y, y + 1.05);
  };
  const ltable = (x, z, y = FL) => { CY('oak', x, z, 0.34, y + 0.5, y + 0.53, 16); beam('vcS', [x, y, z], [x, y + 0.5, z], 0.04, BLK); CY('vcS', x, z, 0.2, y, y + 0.02, 10, BLK); hitP(ring(x, z, 0.34, 8), y, y + 0.53); };
  const pairS = (x0, x1, z, col, y) => { ltable((x0 + x1) / 2, z, y); lounge(x0, z, face(1, 0), col, y); lounge(x1, z, face(-1, 0), col, y); };
  const pairZ = (x, z0, z1, col, y) => { ltable(x, (z0 + z1) / 2, y); lounge(x, z0, face(0, 1), col, y); lounge(x, z1, face(0, -1), col, y); };
  const htable = (x0, x1, z) => { // high oak table on black legs, stools both sides
    fx(x0, 1.0, z - 0.3, x1, 1.04, z + 0.3, 'oak');
    for (const x of [x0 + 0.15, x1 - 0.15]) { beam('vcS', [x, FL, z], [x, 1.0, z], 0.05, BLK); beam('vcS', [x, FL + 0.02, z - 0.25], [x, FL + 0.02, z + 0.25], 0.05, BLK); }
    hit(x0, z - 0.3, x1, z + 0.3, 0, 1.04);
    for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.75) for (const dz of [-0.55, 0.55]) { CY('oak', x, z + dz, 0.18, 0.72, 0.76, 12); beam('vcS', [x, FL, z + dz], [x, 0.72, z + dz], 0.04, BLK); CY('vcS', x, z + dz, 0.2, FL, FL + 0.02, 10, BLK); hitP(ring(x, z + dz, 0.2, 8), 0, 0.76); }
  };
  const planter = (x, z) => { CY('vc', x, z, 0.3, FL, 0.55, 12, MAT); fx(x - 0.22, 0.55, z - 0.22, x + 0.22, 1.6, z + 0.22, 'fab', PLANT); hitP(ring(x, z, 0.32, 8), 0, 1.6); };
  // lobby
  pairS(12.2, 13.8, 23.35, GREEN, FL);
  planter(10.45, 23.0); planter(15.0, 30.3);
  // commons
  for (const [x, z] of [[18, 20.5], [23, 20.5], [18, 34.5], [23, 34.5]]) group(x, z, 4, FL, Math.PI / 4);
  group(23.5, 38.0, 3, FL, Math.PI / 2);
  pairZ(17.6, 23.8, 25.4, GREEN, FL); pairZ(17.6, 29.0, 30.6, NAVY, FL);
  htable(19.2, 21.2, 25.0); htable(21.9, 24.0, 25.0); htable(19.2, 21.2, 29.6); htable(21.9, 24.0, 29.6);
  // atrium front
  group(27.8, 20.4, 4, FL, Math.PI / 4);
  pairS(30.9, 32.4, 19.0, NAVY, FL);
  // open seating under the gallery
  group(27.6, 33.8, 4, FL, Math.PI / 4); group(27.6, 37.6, 4, FL, Math.PI / 4);
  // gallery
  group(27.8, 35.0, 3, GL, Math.PI / 2); group(32.2, 36.4, 4, GL, Math.PI / 4);
  pairS(27.4, 28.9, 39.0, NAVY, GL);
  // PURDUE UNIVERSITY wall panel over a navy wingback and tan ottoman (v18)
  SG('x', AX1 - 0.012, 36.6, 39.3, 5.0, 6.2, -1, [0, 512, 576, 768]);
  lounge(32.75, 39.1, face(-1, 0), NAVY, GL);
  CY('fab', 31.55, 39.1, 0.36, GL, GL + 0.42, 16, TAN); hitP(ring(31.55, 39.1, 0.36, 8), GL, GL + 0.42);

  // ---------------------------------------------------------------- lights (8), pools
  const lt = (x, y, z, i, d) => K.light(x, y, z, { intensity: i, distance: d, color: 0xffe2c0, decay: 1.6 });
  lt(12.7, 3.8, 26.6, 22, 14); // lobby
  lt(20.5, 4.4, 22.0, 24, 16); lt(20.5, 4.4, 35.0, 24, 16); // commons
  lt(29.8, 4.6, 20.5, 22, 14); // atrium front, low
  lt(30.0, 7.4, 27.5, 26, 18); // over the stair
  lt(27.8, 3.9, 36.0, 18, 12); // open seating under the gallery
  lt(29.8, 7.6, 36.5, 24, 16); // gallery
  lt(31.6, 2.9, 36.0, 14, 9); // classroom
  for (const [x, z, r, i] of [[12.7, 26.6, 3.4, 0.16], [20.5, 22, 3.6, 0.13], [20.5, 35, 3.6, 0.13], [29.8, 20.5, 3.0, 0.14], [27.8, 36, 2.2, 0.14], [31.6, 36, 2.4, 0.12]]) K.lightPool(x, z, r, { y: FL + 0.012, intensity: i });
  for (const [x, z, r, i] of [[30, 36.5, 3.2, 0.12]]) K.lightPool(x, z, r, { y: GL + 0.012, intensity: i });

  // ---------------------------------------------------------------- shell colliders: walls and roofs dsai.js's split slabs leave open
  hit(LX1, 17.6, CX1, CZ0, 0, 5.4); // commons north wall
  hit(LX1, CZ0, CX1, CZ1, CCE, 5.4, fl); // commons roof (the infill roof stays walkable at 5.4)
  hit(CX1, 17.6, 33.8, CZ0, 0, ACE); hit(AX1, 17.6, 33.8, 40.5, 0, ACE); hit(CX1, CZ1, 33.8, 40.5, 0, ACE); // atrium N / E / S
  hit(CX1, CZ0, AX0, CZ1, GS, ACE); // west upper wall over the commons roof line

  // ---------------------------------------------------------------- camera containment (4 m cells: the frame is yawed), nav
  const cells = (x0, x1, z0, z1, y0, y1, st = 4) => {
    const nx = Math.max(1, Math.round((x1 - x0) / st)), nz = Math.max(1, Math.round((z1 - z0) / st));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.interior({ x0: x0 + ((x1 - x0) * i) / nx, z0: z0 + ((z1 - z0) * j) / nz, x1: x0 + ((x1 - x0) * (i + 1)) / nx, z1: z0 + ((z1 - z0) * (j + 1)) / nz }, y0, y1);
  };
  cells(LX0, LX1, LZ0, LZ1, 0, LCE);
  cells(LX1, CX1, CZ0, CZ1, 0, CCE);
  cells(CX1, AX1, CZ0, CZ1, 0, ACE);
  K.interior({ x0: 9.6, z0: 23.0, x1: LX0, z1: 29.2 }, 0, 3.3);
  if (dry) {
    const nav = (ax, az, bx, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
    nav(5, DT, 15, DT, 2.0);
    nav(15, DT, 27.4, DT, 3.0);
    nav(24.9, 18.6, 24.9, 39.6, 1.2);
    nav(LNX, 21.5, LNX, 32.2, 1.3);
    nav(30.0, 32.4, 30.0, 39.4, 2.0);
  }
}
