// Ford Dining Court interior (Scholer 2004): the SE glass entrance lobby, the dining room under the gabled hall (brick piers with
// torch sconces between the east slot windows, light maple lattice ceiling on dark girders, drum pendants, slate diamond carpet,
// maple tables / chairs, the long communal table, banquettes, food murals, the curved mezzanine with stainless columns, a glass
// rail and a white fascia over a curved navy tufted banquette), the upper dining gallery on that mezzanine (a grey terrazzo
// flight up the west wall, acoustic tile soffit, artichoke pendants, banquette with maroon / grey-blue two-tops and cherry
// chairs) and the Thyme Square servery (round island with perforated silver fronts and plate cubbies under a blue-lit
// soffit with blue glass pendants, glossy white terrazzo with a magenta band, the Thyme Square name on a green produce
// backdrop, grill / pizza / deli / dessert stations on beige tile).
// References: reference/alt/ford-dining/interior/ (scholer-0201-39 dining room, -24 stair, -33 upper dining, -65 Thyme Square servery).
// Murals, signs, carpet, terrazzo and upholstery textures are drawn in code (canvas).
//
// Lazy (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): plan() runs on a dry interior kit at load (colliders,
// light descriptors, interiorBoxes, navOpen) and on a mesh-only kit on first approach; it must stay deterministic.
// Frame: world x/z; kit y 0 = the interior floor = ford module y 0.15 (the module is terrainAware: colliders in world y).
import { Color, DoubleSide, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { cv, ctex } from './g5-farwest-kit.js';
import { rng, inPoly } from './common.js';
import { clearArchGlassMaterial } from './glass.js';

const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
function lazyMats(defs) {
  const o = {}, c = {};
  for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) });
  return o;
}
const rep = (t, r) => { t.repeat.set(r, r); return t; };

export const FLOOR_Y = 0.15; // interior floor above the module base (the plaza sits at 0.05)
const DH = 8.8, SH = 4.0, LH = 4.25, MY = 3.0;
const FX0 = -471.9, FXE = -451.55, FZ0 = -548.45, FZ1 = -501.45;     // dining room (FXE: deepest east lining)
const SX0 = -481.55, SX1 = -472.1, SZ0 = -541.65, SZ1 = -519.15;     // servery
const LXW = -469.65, LZN = -501.15, LXE = -456.6;                    // lobby (west wall face, partition face, east return glass)
const IC = [-476.5, -530.4], IR = 2.4;                               // Thyme Square island
const MZ0 = -520.5, MZ1 = -501.45, MX = -469.0, MB = 2.6;            // curved mezzanine edge x = MX + MB sin(..)
const mzX = (z) => MX + MB * Math.sin((Math.PI * (z - MZ0)) / (MZ1 - MZ0));
const GIRD = [-546.1, -541.4, -536.7, -532.0, -527.3, -522.6, -517.9, -513.2, -508.5, -503.8];
const GABLE = [[-470.48, -468.48, 8.0], [-466.9, -463.9, 7.9], [-462.32, -460.32, 8.0]]; // south gable windows (x0, x1, sill: module y)
const FOOD = [[0.78, 0.22, 0.14], [0.86, 0.62, 0.2], [0.42, 0.6, 0.24], [0.9, 0.84, 0.66], [0.55, 0.32, 0.18], [0.7, 0.16, 0.2], [0.95, 0.9, 0.82], [0.3, 0.55, 0.16], [0.56, 0.76, 0.3], [0.92, 0.45, 0.12]];

// ---------- code-drawn textures ----------
const ROWS = [
  { t: 'FORD DINING COURT', font: 'bold 66px Georgia, "Times New Roman", serif', fg: '#d6b678', bg: '#2c241e', sp: 6 },
  { t: 'Thyme Square', font: 'italic bold 84px Georgia, "Times New Roman", serif', fg: '#5a3a7a', bg: '#f3f1ec', sp: 1 },
  { t: 'GRILL', font: 'bold 74px Helvetica, Arial, sans-serif', fg: '#f4efe6', bg: '#2a3036', sp: 12 },
  { t: 'PIZZA', font: 'bold 74px Helvetica, Arial, sans-serif', fg: '#f4efe6', bg: '#7a2b22', sp: 12 },
  { t: 'DELI', font: 'bold 74px Helvetica, Arial, sans-serif', fg: '#f4efe6', bg: '#2f4a33', sp: 12 },
  { t: 'DESSERTS', font: 'bold 74px Helvetica, Arial, sans-serif', fg: '#f4efe6', bg: '#5a3a7a', sp: 10 },
  { t: 'SERVERY', font: 'bold 64px Helvetica, Arial, sans-serif', fg: '#d6b678', bg: '#2c241e', sp: 12 },
  { t: 'TODAY AT FORD', font: 'bold 62px Georgia, "Times New Roman", serif', fg: '#ead7a8', bg: '#1f2a24', sp: 5 },
  { draw: thymeBackdrop }, // the Thyme Square name over a green produce photo panel (scholer-0201-65)
];
function thymeBackdrop(g, y, W, H) {
  const R = rng(65), gr = g.createLinearGradient(0, y, W, y + H);
  gr.addColorStop(0, '#2f5424'); gr.addColorStop(0.5, '#5f8a34'); gr.addColorStop(1, '#335a26'); g.fillStyle = gr; g.fillRect(0, y, W, H);
  const prod = ['#c8322a', '#e2b23a', '#79a83a', '#e86a2a', '#a5c94a', '#8a2a3a', '#f0e2b0'];
  for (let i = 0; i < 150; i++) { // produce heaped along the bottom and at both ends, leaving the name clear
    const x = R() * W, edge = Math.min(x, W - x) < 200, yy = y + H - R() * (edge ? H : H * 0.32), r = 5 + R() * 13;
    g.fillStyle = prod[Math.floor(R() * prod.length)]; g.beginPath(); g.arc(x, yy, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.arc(x - r * 0.3, yy - r * 0.3, r * 0.3, 0, 7); g.fill();
  }
  g.font = 'italic bold 80px "Brush Script MT", "Snell Roundhand", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(10,25,8,0.55)'; g.fillText('thyme square', W / 2 + 3, y + H * 0.42 + 4);
  g.fillStyle = '#f6f2e6'; g.fillText('thyme square', W / 2, y + H * 0.42);
  g.strokeStyle = '#d9d2c0'; g.lineWidth = 6; g.strokeRect(3, y + 3, W - 6, H - 6);
}
// world: one canvas, one texture (was 2) for the murals and the signs: the four murals on top (2 x 2 cells of 512 x 256), the sign
// rows below them at half res (512 x 64 each: ROWS 0-4 in the left column, 5-8 in the right). The murals and the signs are
// painted by their own warm steps (mural / sign materials); either part re-flags the texture if it was already uploaded.
const AW = 1024, AH = 832, MH = 512, SROWS = 5;
let ART = null;
const art = () => (ART ??= { c: cv(AW, AH), tex: null, uv: null, mural: false });
const artTex = () => { const a = art(); if (!a.tex) a.tex = ctex(a.c); return a.tex; };
function atlas() {
  const a = art();
  if (a.uv) return { tex: artTex(), uv: a.uv };
  const W = 1024, H = 128, g = a.c.getContext('2d'), uv = [], px = 1 / AW;
  ROWS.forEach((r, i) => { // same drawing as the old half-res sign canvas, row by row (state carries over, as it did there)
    const x0 = Math.floor(i / SROWS) * (W / 2), y0 = MH + (i % SROWS) * (H / 2), v0 = 1 - (y0 + H / 2) / AH, v1 = 1 - y0 / AH;
    g.setTransform(0.5, 0, 0, 0.5, x0, y0);
    if (r.draw) { r.draw(g, 0, W, H); uv.push({ u0: (x0 + 1) * px, u1: (x0 + W / 2 - 1) * px, v0, v1, aspect: W / H }); return; }
    g.fillStyle = r.bg; g.fillRect(0, 0, W, H);
    g.font = r.font; g.letterSpacing = `${r.sp ?? 0}px`; g.fillStyle = r.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(r.t, W / 2, H / 2 + 3);
    const w = Math.min(W - 8, g.measureText(r.t).width + 64);
    g.globalAlpha = 0.55; g.strokeStyle = r.fg; g.lineWidth = 3; g.strokeRect((W - w) / 2 + 10, 12, w - 20, H - 24); g.globalAlpha = 1;
    uv.push({ u0: (x0 + (W - w) / 4) * px, u1: (x0 + (W + w) / 4) * px, v0, v1, aspect: w / H });
  });
  g.setTransform(1, 0, 0, 1, 0, 0);
  a.uv = uv;
  if (a.tex) a.tex.needsUpdate = true;
  return { tex: artTex(), uv };
}
function muralTex() { // four abstract produce paintings (2 x 2 cells of 512 x 256) in the top of the shared canvas
  const a = art();
  if (a.mural) return artTex();
  a.mural = true;
  const g = a.c.getContext('2d'), R = rng(77);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const pals = [['#e8b04a', '#c8502e', '#6a8f3a', '#f3e3c0', '#7a3b2a'], ['#3f7f8c', '#e6c35c', '#d9653b', '#f1ead8', '#2f4f5a'], ['#9a3d4a', '#e9a23b', '#5c7f45', '#f4e6cf', '#3b2f2a'], ['#5a6fa0', '#e2b85a', '#c24f3a', '#efe4d0', '#2a3346']];
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * 512, oy = Math.floor(k / 2) * 256, P = pals[k];
    g.save(); g.beginPath(); g.rect(ox, oy, 512, 256); g.clip();
    const gr = g.createLinearGradient(ox, oy, ox + 512, oy + 256); gr.addColorStop(0, P[3]); gr.addColorStop(1, P[0]); g.fillStyle = gr; g.fillRect(ox, oy, 512, 256);
    for (let i = 0; i < 6; i++) {
      const y = oy + R() * 256, h = 18 + R() * 40; g.globalAlpha = 0.45 + R() * 0.25; g.fillStyle = P[(i + k) % 5];
      g.beginPath(); g.moveTo(ox - 20, y); g.bezierCurveTo(ox + 170, y - 70 + R() * 140, ox + 340, y - 70 + R() * 140, ox + 540, y + (R() - 0.5) * 90);
      g.lineTo(ox + 540, y + h); g.bezierCurveTo(ox + 340, y + h + (R() - 0.5) * 80, ox + 170, y + h + (R() - 0.5) * 80, ox - 20, y + h); g.closePath(); g.fill();
    }
    for (let i = 0; i < 10; i++) {
      const x = ox + 30 + R() * 452, y = oy + 34 + R() * 190, r = 16 + R() * 42; g.globalAlpha = 0.95;
      g.fillStyle = P[[1, 2, 4, 0][i % 4]]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.32)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.28, 0, 7); g.fill();
      g.fillStyle = P[2]; g.beginPath(); g.ellipse(x + r * 0.25, y - r * 0.98, r * 0.38, r * 0.14, -0.6, 0, 7); g.fill();
    }
    g.restore(); g.globalAlpha = 1;
    g.strokeStyle = '#2a211c'; g.lineWidth = 8; g.strokeRect(ox + 4, oy + 4, 504, 248);
  }
  if (a.tex) a.tex.needsUpdate = true;
  return artTex();
}
function carpetTex() { // grey-blue carpet with a small diamond tread (scholer-0201-39), 1.2 m tile of 8 x 8 diamonds
  const c = cv(256, 256), g = c.getContext('2d'), R = rng(5);
  g.fillStyle = '#676a70'; g.fillRect(0, 0, 256, 256);
  const im = g.getImageData(0, 0, 256, 256), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n * 1.1; }
  g.putImageData(im, 0, 0);
  g.strokeStyle = '#4f5359'; g.lineWidth = 3;
  for (let k = -256; k <= 256; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 256, 256); g.moveTo(k + 256, 0); g.lineTo(k, 256); g.stroke(); }
  g.fillStyle = '#7d7a72'; for (let y = 16; y < 256; y += 32) for (let x = 0; x <= 256; x += 32) { g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
  return rep(ctex(c), 1 / 1.2);
}
let TERRAZZO = null;
function terrazzoTex() { // glossy white terrazzo, fine chips, 2 m tile (shared by the white floor and the magenta band)
  if (TERRAZZO) return TERRAZZO;
  const c = cv(512, 512), g = c.getContext('2d'), R = rng(9), cols = ['#d8d2c6', '#c4bcae', '#e6e0d4', '#9a948a', '#dccbb0', '#ffffff', '#bfb3a0'];
  g.fillStyle = '#f2efe9'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { g.fillStyle = cols[Math.floor(R() * cols.length)]; const s = 0.7 + R() * R() * 2.6; g.fillRect(R() * 512, R() * 512, s, s * (0.6 + R() * 0.8)); }
  TERRAZZO = rep(ctex(c), 0.5);
  return TERRAZZO;
}
function tuftTex() { // navy diamond-tufted upholstery, 0.5 m tile
  const c = cv(128, 128), g = c.getContext('2d');
  g.fillStyle = '#1e2a46'; g.fillRect(0, 0, 128, 128);
  for (const [x, y] of [[64, 0], [0, 64], [128, 64], [64, 128], [64, 64], [0, 0], [128, 0], [0, 128], [128, 128]]) {
    const gr = g.createRadialGradient(x, y + 32, 2, x, y + 32, 40); gr.addColorStop(0, 'rgba(70,90,140,0.55)'); gr.addColorStop(1, 'rgba(70,90,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  g.strokeStyle = '#111a2e'; g.lineWidth = 3;
  for (const k of [-128, 0, 128]) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 128, 128); g.moveTo(k + 128, 0); g.lineTo(k, 128); g.stroke(); }
  g.fillStyle = '#0d1424'; for (const [x, y] of [[64, 0], [0, 64], [128, 64], [64, 128], [64, 64], [0, 0], [128, 0], [0, 128], [128, 128]]) { g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); }
  return rep(ctex(c), 2);
}
function acousticTex() { // 2 x 2 fissured acoustic tiles (0.6 m) in a white grid (scholer-0201-33)
  const c = cv(256, 256), g = c.getContext('2d'), R = rng(33);
  g.fillStyle = '#ebe8e1'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) { g.fillStyle = R() < 0.55 ? 'rgba(118,110,98,0.32)' : 'rgba(255,255,255,0.55)'; g.fillRect(R() * 256, R() * 256, 1 + R() * 3.2, 1 + R() * 1.3); }
  g.fillStyle = '#cfccc5'; for (const k of [0, 128]) { g.fillRect(k, 0, 3, 256); g.fillRect(0, k, 256, 3); }
  g.fillStyle = 'rgba(80,72,60,0.25)'; for (const k of [3, 131]) { g.fillRect(k, 0, 1, 256); g.fillRect(0, k, 256, 1); }
  return rep(ctex(c), 1 / 1.2);
}
function perfTex() { // brushed silver panel with a diamond field of perforations (the island front, scholer-0201-65), 0.3 m tile
  const c = cv(128, 128), g = c.getContext('2d'), R = rng(21);
  g.fillStyle = '#bdb9b0'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '70,66,60'},${0.04 + R() * 0.06})`; g.fillRect(0, y, 128, 1); }
  g.fillStyle = '#3b352e';
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    if ((i + j) % 2) continue;
    const x = i * 8 + 4, y = j * 8 + 4, d = 2.6 + 0.9 * Math.cos(((i - 7.5) * (j - 7.5)) / 18); // a soft diamond pattern in the hole sizes
    g.beginPath(); g.moveTo(x, y - d); g.lineTo(x + d, y); g.lineTo(x, y + d); g.lineTo(x - d, y); g.closePath(); g.fill();
  }
  return rep(ctex(c), 1 / 0.3);
}

// ---------- 2D helpers ----------
const nrm2 = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const dist2 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** mitred offset of an open polyline; + d goes to the side (dz, -dx) of each segment direction */
function inset(pts, d) {
  const N = [];
  for (let i = 0; i + 1 < pts.length; i++) { const t = nrm2([pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]]); N.push([t[1], -t[0]]); }
  return pts.map((p, i) => {
    const a = N[Math.max(0, i - 1)], b = N[Math.min(N.length - 1, i)], k = 1 + a[0] * b[0] + a[1] * b[1];
    return [p[0] + ((a[0] + b[0]) / k) * d, p[1] + ((a[1] + b[1]) / k) * d];
  });
}
/** a -> b clipped to z0 <= z <= z1: [p, q, t0] or null */
function clipSegZ(a, b, z0, z1) {
  let t0 = 0, t1 = 1; const dz = b[1] - a[1];
  if (Math.abs(dz) < 1e-9) { if (a[1] < z0 || a[1] > z1) return null; }
  else { let ta = (z0 - a[1]) / dz, tb = (z1 - a[1]) / dz; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(0, ta); t1 = Math.min(1, tb); if (t1 - t0 < 1e-6) return null; }
  const L = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return [L(t0), L(t1), t0];
}
/** Sutherland-Hodgman: polygon clipped to z0 <= z <= z1 */
function clipPolyZ(poly, z0, z1) {
  let P = poly;
  for (const [lim, keep] of [[z0, (z) => z >= z0], [z1, (z) => z <= z1]]) {
    const out = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], ia = keep(a[1]), ib = keep(b[1]);
      if (ia) out.push(a);
      if (ia !== ib) { const t = (lim - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, lim]); }
    }
    P = out; if (P.length < 3) return P;
  }
  return P;
}

function* plan(K, live, ctx) { // world: a generator (yields between rooms), so the mesh pass is built ~6 ms a frame
  const { se, line, slots } = ctx;
  const R = rng(4040);
  const buf = (k) => (typeof k === 'string' ? K.buf(k, k === 'food' || k === 'laminate' || k === 'tile') : k);
  const bx = (k, x0, y0, z0, x1, y1, z1) => K.box(buf(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  const C = (x0, z0, x1, z1, y0, y1, o) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);
  /** quad with an intended normal n (winding flipped when needed; works for degenerate quads) */
  const Q = (k, a, b, c, d, n, uvs, col) => {
    const B = buf(k), e1 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], e2 = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0) B.q(a, b, c, d, 1, 1, uvs, col);
    else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col);
  };
  const T = (k, a, b, c, n, uvs) => {
    const B = buf(k), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], t = uvs || [[0, 0], [1, 0], [0.5, 1]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0) B.tri(a, b, c, t[0], t[1], t[2]); else B.tri(a, c, b, t[0], t[2], t[1]);
  };
  const V = (p, y) => [p[0], y, p[1]];
  /** vertical quad p -> q (2D) from y0 to y1 facing n2; uv metres from u0 */
  const vq = (k, p, q, y0, y1, n2, u0 = 0, su = 1, sv = 1) => { const L = dist2(p, q); Q(k, V(p, y0), V(q, y0), V(q, y1), V(p, y1), [n2[0], 0, n2[1]], [[u0 * su, y0 * sv], [(u0 + L) * su, y0 * sv], [(u0 + L) * su, y1 * sv], [u0 * su, y1 * sv]]); };
  /** horizontal quad (4 [x,z]) at y, up or down; uv = world metres * s */
  const hq = (k, p, y, down, s = 1) => Q(k, V(p[0], y), V(p[1], y), V(p[2], y), V(p[3], y), [0, down ? -1 : 1, 0], p.map(([x, z]) => [x * s, z * s]));
  /** convex polygon fan at y */
  const fan = (k, p, y, down, s = 1) => { for (let i = 1; i + 1 < p.length; i++) T(k, V(p[0], y), V(p[i], y), V(p[i + 1], y), [0, down ? -1 : 1, 0], [p[0], p[i], p[i + 1]].map(([x, z]) => [x * s, z * s])); };
  /** surface of revolution about (x, z): profile [[r, y]..]; normals outward / up for rising, inward-closing profiles */
  const lathe = (k, x, z, prof, seg = 12) => {
    for (let j = 0; j + 1 < prof.length; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1];
      for (let i = 0; i < seg; i++) {
        const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2, tm = (t0 + t1) / 2, P = (r, y, t) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
        Q(k, P(r0, y0, t0), P(r0, y0, t1), P(r1, y1, t1), P(r1, y1, t0), [Math.cos(tm) * (y1 - y0), r0 - r1, Math.sin(tm) * (y1 - y0)], [[t0 * r0, y0], [t1 * r0, y0], [t1 * r1, y1], [t0 * r1, y1]]);
      }
    }
  };
  /** textured vertical panel centred at (cx, cz) facing n2: width w, y0..y1, uv rect [u0, v0, u1, v1] (null: metres) */
  const panel = (k, cx, cz, n2, w, y0, y1, r) => {
    const rx = n2[1], rz = -n2[0], a = [cx - (rx * w) / 2, cz - (rz * w) / 2], b = [cx + (rx * w) / 2, cz + (rz * w) / 2];
    const uv = r ? [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]] : [[0, y0], [w, y0], [w, y1], [0, y1]];
    Q(k, V(a, y0), V(b, y0), V(b, y1), V(a, y1), [n2[0], 0, n2[1]], uv);
  };
  /** atlas sign row i, height h centred at yc, on a wall point facing n2 (mesh pass only) */
  const sign = (i, cx, cz, n2, h, yc) => { if (!live) return; const r = atlas().uv[i]; panel('sign', cx, cz, n2, h * r.aspect, yc - h / 2, yc + h / 2, [r.u0, r.v0, r.u1, r.v1]); };
  /** framed mural (atlas cell 0..3) on a wall point facing n2 */
  const mural = (cell, cx, cz, n2, w, y0, y1) => {
    const u0 = (cell % 2) * 0.5, v1 = 1 - (Math.floor(cell / 2) * 256) / AH;
    K.box(buf('dark'), cx + n2[0] * 0.02, (y0 + y1) / 2, cz + n2[1] * 0.02, w + 0.12, y1 - y0 + 0.12, 0.04, Math.atan2(n2[0], n2[1])); // box local z along n2
    panel('mural', cx + n2[0] * 0.042, cz + n2[1] * 0.042, n2, w, y0, y1, [u0, v1 - 256 / AH, u0 + 0.5, v1]);
  };
  /** world: stack-bond tile (1/3 m, 16 mm joints) on a wall facing n2, placed like panel(): a grout panel and one vertex-coloured
   *  quad per tile, no texture (was a 512² canvas, the heaviest warm step); own seed, mesh pass only */
  const TR = rng(17), lin = (rgb) => { const c = new Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, SRGBColorSpace); return [c.r, c.g, c.b]; };
  const tileWall = (cx, cz, n2, w, y0, y1) => {
    if (!live) return;
    const rx = n2[1], rz = -n2[0], ax = cx - (rx * w) / 2, az = cz - (rz * w) / 2, s = 1 / 3, j = 0.008, n = [n2[0], 0, n2[1]];
    const P = (u, y, o) => [ax + rx * u + n2[0] * o, y, az + rz * u + n2[1] * o];
    Q('tile', P(0, y0, 0), P(w, y0, 0), P(w, y1, 0), P(0, y1, 0), n, null, lin([160, 136, 96]));
    for (let u = 0; u < w - j; u += s) for (let y = y0; y < y1 - j; y += s) {
      const u1 = Math.min(u + s - j, w), t1 = Math.min(y + s - j, y1), q = (TR() - 0.5) * 8;
      Q('tile', P(u + j, y + j, 0.003), P(u1, y + j, 0.003), P(u1, t1, 0.003), P(u + j, t1, 0.003), n, null, lin([200 + q, 176 + q, 136 + q]));
    }
  };
  /**
   * wall face p -> q (2D) facing n2 (room side), y0..y1, rectangular holes [[u0, u1, v0, v1]] (u metres from p) with reveals
   * `rev` deep back away from the room; returns the frame for further detail
   */
  const holeWall = (k, p, q, n2, y0, y1, holes, o = {}) => {
    const L = dist2(p, q), d = nrm2([q[0] - p[0], q[1] - p[1]]), uOff = o.uOff ?? 0, su = o.su ?? 1, sv = o.sv ?? 1, rev = o.rev ?? 0.1;
    const at = (u, y, off = 0) => [p[0] + d[0] * u + n2[0] * off, y, p[1] + d[1] * u + n2[1] * off];
    const hs = holes.map((h) => [Math.max(0, h[0]), Math.min(L, h[1]), Math.max(y0, h[2]), Math.min(y1, h[3])]).filter((h) => h[1] - h[0] > 0.05 && h[3] > h[2]).sort((a, b) => a[0] - b[0]);
    const N = [n2[0], 0, n2[1]];
    const rect = (ua, ub, va, vb) => { if (ub - ua < 1e-4 || vb - va < 1e-4) return; Q(k, at(ua, va), at(ub, va), at(ub, vb), at(ua, vb), N, [[(uOff + ua) * su, va * sv], [(uOff + ub) * su, va * sv], [(uOff + ub) * su, vb * sv], [(uOff + ua) * su, vb * sv]]); };
    const us = [...new Set([0, L, ...hs.flatMap((h) => [h[0], h[1]])])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < us.length; i++) {
      const ua = us[i], ub = us[i + 1], mid = (ua + ub) / 2, h = hs.find((g) => mid > g[0] && mid < g[1]);
      if (!h) rect(ua, ub, y0, y1); else { rect(ua, ub, y0, h[2]); rect(ua, ub, h[3], y1); }
    }
    for (const h of hs) {
      Q('stoneInt', at(h[0], h[2]), at(h[0], h[2], -rev), at(h[0], h[3], -rev), at(h[0], h[3]), [d[0], 0, d[1]]);
      Q('stoneInt', at(h[1], h[2]), at(h[1], h[2], -rev), at(h[1], h[3], -rev), at(h[1], h[3]), [-d[0], 0, -d[1]]);
      Q('stoneInt', at(h[0], h[3]), at(h[1], h[3]), at(h[1], h[3], -rev), at(h[0], h[3], -rev), [0, -1, 0]);
      if (h[2] > y0 + 0.01) Q('stoneInt', at(h[0], h[2]), at(h[1], h[2]), at(h[1], h[2], -rev), at(h[0], h[2], -rev), [0, 1, 0]);
    }
    return { L, d, at, hs };
  };
  const chair = (x, z, yaw) => K.chair(x, z, { yaw, mat: 'chairWood', legMat: 'dark' });
  const TO = { mat: 'maple', legMat: 'dark', chairMat: 'chairWood' };

  // ======================= DINING ROOM =======================
  K.slab({ x0: FX0, z0: FZ0, x1: FXE, z1: FZ1 }, 0, { thick: 0.02, mat: 'carpet' });
  hq('ceilDark', [[FX0, FZ0], [FXE, FZ0], [FXE, FZ1], [FX0, FZ1]], DH, true);
  for (let x = FX0 + 0.45; x < FXE; x += 0.9) bx('lattice', x - 0.03, DH - 0.3, FZ0, x + 0.03, DH, FZ1);
  for (let z = FZ0 + 0.45; z < FZ1; z += 0.9) bx('lattice', FX0, DH - 0.3, z - 0.03, FXE, DH, z + 0.03);
  for (const z of GIRD) bx('dark', FX0, DH - 0.95, z - 0.12, FXE, DH - 0.3, z + 0.12);

  yield;
  // west wall to the servery (two cased openings), maple wainscot, SERVERY signs over the openings
  K.wallWithOpenings([-472.0, -548.6], [-472.0, -501.3], { y1: DH, thick: 0.2, mat: 'wall', revealMat: 'stoneInt', doors: [{ u0: 10.6, u1: 16.6, y1: 3.6 }, { u0: 20.1, u1: 26.1, y1: 3.6 }] });
  for (const [z0, z1] of [[FZ0, -538], [-532, -528.5], [-522.5, MZ0]]) { bx('maple', FX0, 0, z0, FX0 + 0.04, 1.0, z1); bx('dark', FX0, 1.0, z0, FX0 + 0.06, 1.05, z1); }
  sign(6, FX0 + 0.01, -535, [1, 0], 0.4, 4.05); sign(6, FX0 + 0.01, -525.5, [1, 0], 0.4, 4.05);

  // north wall: murals over a long navy banquette with two-tops
  K.wallWithOpenings([-472.1, -548.525], [-452.64, -548.525], { y1: DH, thick: 0.15, caps: false, mat: 'wall' });
  mural(0, -466, FZ0, [0, 1], 3.2, 2.4, 4.0); mural(1, -458, FZ0, [0, 1], 3.2, 2.4, 4.0);
  const banq = (x0, x1, zw, sg) => { // straight banquette along x against a wall at z = zw, seat toward sg
    const z = (o) => zw + sg * o, lo = (a, b) => Math.min(z(a), z(b)), hi = (a, b) => Math.max(z(a), z(b));
    bx('maple', x0, 0, lo(0, 0.6), x1, 0.1, hi(0, 0.6)); bx('tan', x0, 0.1, lo(0, 0.58), x1, 0.45, hi(0, 0.58)); bx('navy', x0, 0.45, lo(0, 0.2), x1, 1.15, hi(0, 0.2));
    C(x0, lo(0, 0.6), x1, hi(0, 0.6), 0, 0.45, { surface: 'wood' });
  };
  banq(-470.5, -454, FZ0, 1);
  for (let i = 0; i < 9; i++) { const x = -469.6 + 1.8 * i; K.table(x, -547.1, { ...TO, w: 0.8, d: 0.8, chairs: 0 }); chair(x, -546.2, 0); }

  yield;
  // south wall: lower partition with the 10 m opening to the lobby, upper lining with the gable windows cut through
  K.wallWithOpenings([-472.1, -501.3], [-451.9, -501.3], { y1: 7.0, thick: 0.3, mat: 'wall', revealMat: 'stoneInt', doors: [{ u0: 3.9, u1: 13.9, y1: 3.4 }] });
  holeWall('wall', [-472.1, FZ1], [-451.9, FZ1], [0, -1], 7.0, DH, GABLE.map(([x0, x1, y]) => [x0 + 472.1, x1 + 472.1, y - FLOOR_Y, DH]), { rev: 0.22 });
  sign(0, -463.2, LZN + 0.01, [0, 1], 0.6, 3.8);
  mural(2, -456.45, FZ1, [0, -1], 2.3, 2.6, 3.75); mural(3, -453.65, FZ1, [0, -1], 2.3, 2.6, 3.75);
  banq(-457.6, -452.9, FZ1, -1);
  for (const x of [-456.4, -454.2]) { K.table(x, -502.85, { ...TO, w: 0.8, d: 0.8, chairs: 0 }); chair(x, -503.75, Math.PI); }

  yield;
  // east: brick linings over the GIS pilaster wall, slot windows with limestone reveals, torch sconces on the piers
  {
    const IN = inset(line, 0.3); let uAcc = 0;
    for (let i = 0; i + 1 < IN.length; i++) {
      const Lf = dist2(IN[i], IN[i + 1]), sg = clipSegZ(IN[i], IN[i + 1], FZ0, -501.3);
      if (sg) {
        const [p, q, t0] = sg, d = nrm2([IN[i + 1][0] - IN[i][0], IN[i + 1][1] - IN[i][1]]), n2 = [d[1], -d[0]], zRun = Math.abs(d[0]) < 0.1, L = dist2(p, q);
        const holes = [];
        if (zRun) for (const s of slots) if (Math.abs(s.x - 0.3 - p[0]) < 0.15) {
          const ua = (s.z0 - p[1]) / d[1], ub = (s.z1 - p[1]) / d[1];
          if (Math.max(ua, ub) > 0 && Math.min(ua, ub) < L) holes.push([Math.min(ua, ub), Math.max(ua, ub), 1.85, 8.65]);
        }
        const w = holeWall('brick', p, q, n2, 0, DH, holes, { uOff: uAcc + t0 * Lf, su: 1 / 2.4, sv: 1 / 1.62, rev: 0.1 });
        if (zRun && L > 3) {
          const ry = Math.atan2(-d[1], d[0]), edges = [0.3, ...w.hs.flatMap((h) => [h[0], h[1]]), L - 0.3];
          for (let j = 0; j + 1 < edges.length; j += 2) {
            if (edges[j + 1] - edges[j] < 1.2) continue;
            const u = (edges[j] + edges[j + 1]) / 2, pl = w.at(u, 2.8, 0.015), cup = w.at(u, 2.98, 0.1), gl = w.at(u, 3.18, 0.1);
            K.box(buf('bronze'), pl[0], 2.8, pl[2], 0.2, 0.6, 0.03, ry);
            K.box(buf('bronze'), cup[0], 2.98, cup[2], 0.16, 0.08, 0.16, ry);
            K.box(buf('lamp'), gl[0], 3.18, gl[2], 0.13, 0.32, 0.13, ry);
          }
        }
      }
      uAcc += Lf;
    }
    if (!live) { // the east shell as solids: collision + the far proxy massing (GIS wall from the outer face to the lining)
      const O = inset(line, -0.05), I = inset(line, 0.3);
      for (let i = 0; i + 1 < O.length; i++) {
        const poly = clipPolyZ([O[i], O[i + 1], I[i + 1], I[i]], -548.6, -501.0);
        if (poly.length >= 3) K.solids.push({ poly, baseY: K.baseY - FLOOR_Y - 1.0, topY: K.baseY - FLOOR_Y + 10.0, surface: 'brick', noNav: false, noProxy: false });
      }
    }
  }

  yield;
  // curved mezzanine stub: banquette wall below, carpet deck, glass rail, stainless columns, white fascia + soffit
  {
    const NS = 16, MC = [], MN = [], AL = [0];
    for (let i = 0; i <= NS; i++) { const z = MZ0 + ((MZ1 - MZ0) * i) / NS; MC.push([mzX(z), z]); }
    for (let i = 0; i <= NS; i++) { const a = MC[Math.max(0, i - 1)], b = MC[Math.min(NS, i + 1)], d = nrm2([b[0] - a[0], b[1] - a[1]]); MN.push([d[1], -d[0]]); }
    for (let i = 1; i <= NS; i++) AL.push(AL[i - 1] + dist2(MC[i - 1], MC[i]));
    const off = (i, o) => [MC[i][0] + MN[i][0] * o, MC[i][1] + MN[i][1] * o];
    const segN = (i) => { const d = nrm2([MC[i + 1][0] - MC[i][0], MC[i + 1][1] - MC[i][1]]); return [d[1], -d[0]]; };
    const poly = [[FX0, MZ0], ...MC, [FX0, MZ1]];
    // the stair to the upper dining gallery (scholer-0201-24): a straight grey terrazzo flight cut into the deck along the west
    // wall, entered from the north end, limestone stair wall with a glass guard above; the deck splits around its slot
    const STX = -470.6, SZA = MZ0 + 0.1, NR = 18, TR = 0.29, RH = MY / NR, STOP = SZA + (NR - 1) * TR;
    const clipX = (P, x0, x1) => clipPolyZ(P.map(([x, z]) => [z, x]), x0, x1).map(([z, x]) => [x, z]);
    const polyS = clipPolyZ(poly, STOP, MZ1), polyN = clipX(clipPolyZ(poly, MZ0, STOP), STX, 0);
    for (let i = 0; i < NS; i++) {
      const n = segN(i);
      vq('wall', off(i, 0), off(i + 1, 0), 1.45, MY, n, AL[i]);
      vq('stoneInt', off(i, 0.01), off(i + 1, 0.01), 1.15, 1.45, n, AL[i]);
      vq('wall', off(i, 0), off(i + 1, 0), 6.2, 7.0, n, AL[i]);                       // fascia
      vq('glass', off(i, -0.1), off(i + 1, -0.1), MY + 0.06, MY + 1.0, n);            // glass rail
      K.beam(buf('steel'), V(off(i, -0.1), MY + 1.03), V(off(i + 1, -0.1), MY + 1.03), 0.05);
      if (i % 2 === 0) K.beam(buf('steel'), V(off(i, -0.1), MY), V(off(i, -0.1), MY + 1.03), 0.04);
      // banquette: plinth, seat, reclined tufted back
      vq('maple', off(i, 0.6), off(i + 1, 0.6), 0, 0.1, n);
      vq('tan', off(i, 0.58), off(i + 1, 0.58), 0.1, 0.45, n);
      Q('tan', V(off(i, 0), 0.45), V(off(i + 1, 0), 0.45), V(off(i + 1, 0.58), 0.45), V(off(i, 0.58), 0.45), [0, 1, 0]);
      Q('navy', V(off(i, 0.16), 0.45), V(off(i + 1, 0.16), 0.45), V(off(i + 1, 0.02), 1.15), V(off(i, 0.02), 1.15), [n[0], 0.2, n[1]], [[AL[i], 0.45], [AL[i + 1], 0.45], [AL[i + 1], 1.15], [AL[i], 1.15]]);
      Q('tan', V(off(i, 0.02), 1.15), V(off(i + 1, 0.02), 1.15), V(off(i + 1, 0), 1.15), V(off(i, 0), 1.15), [0, 1, 0]);
      K.collide([off(i, 0), off(i + 1, 0), off(i + 1, 0.6), off(i, 0.6)], 0, 0.45, { noProxy: true, surface: 'wood' });
      K.collide([off(i, -0.05), off(i + 1, -0.05), off(i + 1, -0.15), off(i, -0.15)], MY, MY + 1.05, { noProxy: true, surface: 'glass' }); // glass rail
    }
    K.beam(buf('steel'), V(off(NS, -0.1), MY), V(off(NS, -0.1), MY + 1.03), 0.04);
    // north return, banquette end
    vq('wall', [STX, MZ0], [MX, MZ0], 0, MY, [0, -1]); vq('stoneInt', [STX, MZ0 - 0.01], [MX, MZ0 - 0.01], 1.15, 1.45, [0, -1]);
    vq('wall', [FX0, MZ0], [MX, MZ0], 6.2, 7.0, [0, -1]);
    vq('glass', [STX + 0.05, MZ0 + 0.1], off(0, -0.1), MY + 0.06, MY + 1.0, [0, -1]);
    K.beam(buf('steel'), V([STX + 0.05, MZ0 + 0.1], MY + 1.03), V(off(0, -0.1), MY + 1.03), 0.05);
    C(STX, MZ0 + 0.05, off(0, -0.1)[0], MZ0 + 0.15, MY, MY + 1.05, { noProxy: true, surface: 'glass' });
    vq('tan', off(0, 0), off(0, 0.6), 0, 0.45, [0, -1]);
    for (const p of [polyS, polyN]) { fan('carpet', p, MY, false); K.collide(p, 0, MY, { noProxy: true }); }
    fan('acoustic', poly, 6.2, true);
    // the flight: risers + treads with dark nosings (each tread solid from the floor), limestone stair wall, steel handrails both
    // sides, glass guard on the deck edge of the slot, cans in the soffit over it
    for (let k = 1; k <= NR; k++) {
      const z = SZA + (k - 1) * TR, h = k * RH;
      Q('terrazzoGrey', [FX0, h - RH, z], [STX, h - RH, z], [STX, h, z], [FX0, h, z], [0, 0, -1], [[FX0, h - RH], [STX, h - RH], [STX, h], [FX0, h]]);
      if (k === NR) break;
      hq('terrazzoGrey', [[FX0, z], [STX, z], [STX, z + TR], [FX0, z + TR]], h, false);
      bx('dark', FX0, h - 0.025, z - 0.005, STX, h + 0.004, z + 0.045);
      C(FX0, z, STX, z + TR, 0, h, { noProxy: true, surface: 'stone' });
    }
    vq('stoneInt', [STX, MZ0], [STX, STOP], 0, MY, [-1, 0]);
    bx('stoneInt', FX0, 0, MZ0 - 0.06, STX, 0.012, SZA); // landing sill
    for (const x of [FX0 + 0.06, STX - 0.06]) K.beam(buf('steel'), [x, RH + 0.92, SZA], [x, MY + 0.92, STOP + 0.15], 0.022);
    vq('glass', [STX + 0.05, MZ0 + 0.1], [STX + 0.05, STOP], MY + 0.06, MY + 1.0, [-1, 0]);
    K.beam(buf('steel'), [STX + 0.05, MY + 1.03, MZ0 + 0.1], [STX + 0.05, MY + 1.03, STOP], 0.05);
    for (const z of [MZ0 + 0.1, (MZ0 + STOP) / 2, STOP]) K.beam(buf('steel'), [STX + 0.05, MY, z], [STX + 0.05, MY + 1.03, z], 0.035);
    C(STX, MZ0 + 0.05, STX + 0.1, STOP, MY, MY + 1.05, { noProxy: true, surface: 'glass' });
    for (const z of [-519.6, -517.4]) hq('lamp', [[-471.37, z - 0.12], [-471.13, z - 0.12], [-471.13, z + 0.12], [-471.37, z + 0.12]], 6.19, true);
    for (const z of [-517, -513, -509, -505]) {
      const x = mzX(z) - 0.8;
      lathe('stoneInt', x, z, [[0.36, MY], [0.36, MY + 0.08], [0.28, MY + 0.08], [0.28, 6.12], [0.36, 6.12], [0.36, 6.2]], 16); // matte painted steel
      C(x - 0.36, z - 0.36, x + 0.36, z + 0.36, MY, 6.2, { noProxy: true, surface: 'metal' });
    }
    // the upper dining gallery (scholer-0201-33): navy banquette on the west wall, maroon and grey-blue square two-tops with
    // cherry chairs, artichoke pendants, two murals over the banquette, acoustic tile soffit
    {
      const B0 = STOP + 0.85, B1 = MZ1 - 0.15, TX = -470.85, TOPS = [[0.34, 0.07, 0.09], [0.33, 0.4, 0.5]];
      bx('maple', FX0, MY, B0, FX0 + 0.6, MY + 0.1, B1); bx('tan', FX0, MY + 0.1, B0, FX0 + 0.58, MY + 0.45, B1); bx('navy', FX0, MY + 0.45, B0, FX0 + 0.2, MY + 1.15, B1);
      C(FX0, B0, FX0 + 0.6, B1, MY, MY + 0.45, { noProxy: true, surface: 'wood' });
      for (let i = 0; i < 5; i++) {
        const z = -513.9 + 2.55 * i;
        K.box(buf('laminate'), TX, MY + 0.74, z, 0.8, 0.04, 0.8, 0, TOPS[i % 2]);
        bx('dark', TX - 0.04, MY, z - 0.04, TX + 0.04, MY + 0.72, z + 0.04); bx('dark', TX - 0.27, MY, z - 0.27, TX + 0.27, MY + 0.03, z + 0.27);
        C(TX - 0.4, z - 0.4, TX + 0.4, z + 0.4, MY, MY + 0.76, { noProxy: true, surface: 'wood' });
        K.chair(TX + 0.82, z, { yaw: Math.PI / 2, seatH: MY + 0.45, mat: 'cherry', legMat: 'dark' });
        K.beam(buf('dark'), [TX, 6.2, z], [TX, 5.32, z], 0.012);
        lathe('lattice', TX, z, [[0.17, 4.92], [0.23, 4.99], [0.14, 5.06], [0.2, 5.13], [0.1, 5.2], [0.14, 5.26], [0.03, 5.32]], 10);
        lathe('lamp', TX, z, [[0, 4.93], [0.16, 4.93]], 10);
      }
      mural(0, FX0, -511.15, [1, 0], 2.2, MY + 1.55, MY + 2.6); mural(3, FX0, -506.05, [1, 0], 2.2, MY + 1.55, MY + 2.6);
    }
    for (const z of [-518.5, -514.5, -510.5, -506.5, -503]) { const x = mzX(z) - 1.4; hq('lamp', [[x - 0.12, z - 0.12], [x + 0.12, z - 0.12], [x + 0.12, z + 0.12], [x - 0.12, z + 0.12]], 6.19, true); K.lightPool(x, z, 1.6, { y: MY + 0.012, intensity: 0.15, color: 0xffd09a }); }
    // banquette tables + chairs along the curve
    for (let k = 0; k < 9; k++) {
      const z = MZ0 + 1.2 + ((MZ1 - MZ0 - 2.4) * k) / 8, dxdz = ((MB * Math.PI) / (MZ1 - MZ0)) * Math.cos((Math.PI * (z - MZ0)) / (MZ1 - MZ0));
      const d = nrm2([dxdz, 1]), nn = [d[1], -d[0]], c = [mzX(z), z], yaw = Math.atan2(nn[0], nn[1]);
      K.table(c[0] + nn[0] * 1.15, z + nn[1] * 1.15, { ...TO, w: 0.8, d: 0.8, chairs: 0, yaw });
      chair(c[0] + nn[0] * 1.91, z + nn[1] * 1.91, yaw);
    }
  }

  yield;
  // furniture: maple four-tops (west field), round tables (east fields), the long communal table with loose chairs
  // two blocks each side of a 3 m cross aisle (z -535.5..-532.5), looser rows, as in the photos
  for (const [z0, z1] of [[-544.6, -535.5], [-532.5, -523.2]]) {
    K.tableGrid({ x0: -467, z0, x1: -460, z1 }, { ...TO, w: 1.4, d: 0.8, chairs: 2, gapX: 1.4, gapZ: 2.4 });
    K.tableGrid({ x0: -458.6, z0, x1: -453.6, z1 }, { ...TO, r: 0.6, chairs: 4, yaw: Math.PI / 4, gapX: 1.4, gapZ: 2.0 }); // chairs on the diagonals: clear aisles each side
  }
  K.table(-459.6, -512.5, { ...TO, w: 14, d: 1.0, yaw: Math.PI / 2, chairs: 0 });
  for (const u of [-3.5, 0, 3.5]) for (const v of [-0.44, 0.44]) bx('dark', -459.6 + v - 0.02, 0, -512.5 - u - 0.02, -459.6 + v + 0.02, 0.7, -512.5 - u + 0.02);
  K.chairRows({ x0: -460.76, z0: -519.5, x1: -460.16, z1: -505.5 }, { sz: 0.62, yaw: -Math.PI / 2, mat: 'chairWood', legMat: 'dark' });
  K.chairRows({ x0: -459.04, z0: -519.5, x1: -458.44, z1: -505.5 }, { sz: 0.62, yaw: Math.PI / 2, mat: 'chairWood', legMat: 'dark' });
  K.tableGrid({ x0: -457.95, z0: -521, x1: -453.95, z1: -505.2 }, { ...TO, r: 0.55, chairs: 4, yaw: Math.PI / 4, gapX: 1.4, gapZ: 2.1 });

  yield;
  // white drum pendants on long cords (warm pools on the carpet), four real lights down the room
  for (const x of [-469.0, -464.2, -459.4, -454.6]) for (let z = -546; z <= -502.7; z += 4.8) {
    if (z > MZ0 - 0.5 && x < mzX(z) + 0.5) continue;
    K.beam(buf('dark'), [x, DH - 0.3, z], [x, 5.95, z], 0.015);
    lathe('shade', x, z, [[0.3, 5.6], [0.3, 5.95], [0.03, 5.95]], 12);
    lathe('lamp', x, z, [[0, 5.62], [0.28, 5.62]], 12);
    K.lightPool(x, z, 2.4, { intensity: 0.15, color: 0xffd09a });
  }
  for (const z of [-542, -530, -518, -506]) K.light(-462, 6.5, z, { color: 0xffcf92, intensity: 36, distance: 26 });
  K.light(-470.6, 5.7, -513.5, { color: 0xffd7a0, intensity: 12, distance: 14 }); // the upper gallery + its stair, under the soffit

  // ======================= THYME SQUARE SERVERY =======================
  const sw = { y1: SH + 0.3, thick: 0.3, caps: false, mat: 'wallWarm' };
  K.wallWithOpenings([-481.7, -541.8], [-481.7, -519], sw);
  K.wallWithOpenings([-481.7, -541.8], [-472.0, -541.8], sw);
  K.wallWithOpenings([-481.7, -519], [-472.0, -519], sw);
  yield;
  // warm lining on the servery face of the hall wall (the openings cut through), beige stone tile on the station walls to 2.4 m
  holeWall('wallWarm', [-472.11, SZ0], [-472.11, SZ1], [-1, 0], 0, SH, [[3.65, 9.65, 0, 3.6], [13.15, 19.15, 0, 3.6]], { rev: 0.005 });
  tileWall(SX0 + 0.01, (SZ0 + SZ1) / 2, [1, 0], SZ1 - SZ0, 0, 2.4);
  tileWall((SX0 + SX1) / 2, SZ0 + 0.01, [0, 1], SX1 - SX0, 0, 2.4);
  tileWall((SX0 + SX1) / 2, SZ1 - 0.01, [0, -1], SX1 - SX0, 0, 2.4);
  for (const [a, b, n] of [[[SX0 + 0.02, SZ0], [SX0 + 0.02, SZ1], [1, 0]], [[SX0, SZ0 + 0.02], [SX1, SZ0 + 0.02], [0, 1]], [[SX0, SZ1 - 0.02], [SX1, SZ1 - 0.02], [0, -1]]]) vq('maple', a, b, 2.4, 2.47, n);
  K.slab({ x0: SX0, z0: SZ0, x1: SX1, z1: SZ1 }, 0, { thick: 0.02, mat: 'terrazzo' });
  const ip = (r, t) => [IC[0] + Math.cos(t) * r, IC[1] + Math.sin(t) * r], deg = (a) => (a * Math.PI) / 180;
  // magenta terrazzo band hugging the island kick, a thin white-metal divider strip at its outer edge
  for (let i = 0; i < 48; i++) { const t0 = (i / 48) * Math.PI * 2, t1 = ((i + 1) / 48) * Math.PI * 2; hq('magenta', [ip(2.25, t0), ip(2.25, t1), ip(3.75, t1), ip(3.75, t0)], 0.004, false, 1); hq('steel', [ip(3.75, t0), ip(3.75, t1), ip(3.79, t1), ip(3.79, t0)], 0.005, false); }
  K.ceilingGrid({ x0: SX0, z0: SZ0, x1: SX1, z1: SZ1 }, SH, { lights: false, every: 3.0, tile: 0.6, gridMat: 'steel', mat: 'ceiling', lightMat: 'lamp' });
  yield;
  // the round island: ten counter segments facing out, granite top, steel pans heaped with salad, an angled sneeze guard
  // (front glass + glass shelf on steel rails) on the posts
  const pan = (x, z, yaw, w, d) => { // a steel pan heaped with one dish: a base fill + a mound of pieces in two tones of it
    K.box(buf('steel'), x, 0.925, z, w, 0.05, d, yaw);
    const base = FOOD[Math.floor(R() * FOOD.length)], alt = FOOD[Math.floor(R() * FOOD.length)];
    K.box(buf('food'), x, 0.955, z, w - 0.04, 0.04, d - 0.04, yaw, base);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (let j = 0; j < 7; j++) {
      const a = (R() - 0.5) * (w - 0.14), b = (R() - 0.5) * (d - 0.12), s = 0.04 + R() * 0.05, c = R() < 0.65 ? base : alt, f = 0.78 + R() * 0.4, hh = 0.02 + R() * 0.035;
      K.box(buf('food'), x + a * cy + b * sy, 0.972 + hh / 2 + (1 - Math.hypot(a / w, b / d)) * 0.012, z - a * sy + b * cy, s, hh, s * (0.7 + R() * 0.6), yaw + R() * 3, [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)]);
    }
  };
  for (let k = 0; k < 10; k++) {
    const t0 = deg(-150 + 30 * k), t1 = deg(-120 + 30 * k), tm0 = (t0 + t1) / 2, plates = k % 3 === 1, rb = plates ? IR - 0.3 : IR;
    K.counter(ip(rb, t0), ip(rb, t1), { h: 0.9, depth: 0.85, mat: 'maple', topMat: 'granite', kickMat: 'steel' });
    const on = [Math.cos(tm0), Math.sin(tm0)], cw = 2 * IR * Math.sin(deg(15)), ca = IR * Math.cos(deg(15));
    if (plates) { // plate cubby (scholer-0201-65): the counter set back, granite top carried over, two shelves of white plate stacks
      const rm = ca - 0.15, cc = [IC[0] + on[0] * rm, IC[1] + on[1] * rm], ry = Math.atan2(on[0], on[1]);
      K.box(buf('granite'), cc[0], 0.88, cc[1], cw + 0.02, 0.04, 0.32, ry);
      K.box(buf('dark'), cc[0] - on[0] * 0.13, 0.48, cc[1] - on[1] * 0.13, cw - 0.3, 0.76, 0.02, ry);
      K.box(buf('maple'), cc[0], 0.47, cc[1], cw - 0.3, 0.03, 0.28, ry);
      K.box(buf('maple'), cc[0], 0.05, cc[1], cw - 0.3, 0.1, 0.28, ry);
      for (const y0 of [0.1, 0.485]) for (const f of [-0.33, -0.11, 0.11, 0.33]) {
        const px = cc[0] + on[1] * f * (cw - 0.3) * 1.05, pz = cc[1] - on[0] * f * (cw - 0.3) * 1.05;
        lathe('ceiling', px, pz, [[0.09, y0], [0.105, y0 + 0.012], [0.105, y0 + 0.17], [0.098, y0 + 0.175], [0, y0 + 0.175]], 10);
      }
      K.collide([ip(IR, t0), ip(IR, t1), ip(rb, t1), ip(rb, t0)], 0, 0.9, { surface: 'wood' });
    } else { // perforated silver front in a maple frame
      panel('perf', IC[0] + on[0] * (ca - 0.024), IC[1] + on[1] * (ca - 0.024), on, cw - 0.2, 0.16, 0.8, null);
    }
    for (const f of [0.2, 0.5, 0.8]) { const t = t0 + (t1 - t0) * f, p = ip(IR - 0.4, t); pan(p[0], p[1], Math.atan2(-Math.cos(t), -Math.sin(t)), 0.34, 0.5); }
    const A = (r, y, t) => [IC[0] + Math.cos(t) * r * Math.cos((t1 - t0) / 2) / Math.cos(t - (t0 + t1) / 2), y, IC[1] + Math.sin(t) * r * Math.cos((t1 - t0) / 2) / Math.cos(t - (t0 + t1) / 2)];
    const tm = (t0 + t1) / 2, out = [Math.cos(tm), 0.6, Math.sin(tm)];
    Q('guard', A(IR - 0.05, 1.05, t0), A(IR - 0.05, 1.05, t1), A(IR - 0.28, 1.44, t1), A(IR - 0.28, 1.44, t0), out);
    Q('guard', A(IR - 0.28, 1.44, t0), A(IR - 0.28, 1.44, t1), A(IR - 0.72, 1.44, t1), A(IR - 0.72, 1.44, t0), [0, 1, 0]);
    K.beam(buf('steel'), A(IR - 0.05, 1.05, t0), A(IR - 0.05, 1.05, t1), 0.012);
    K.beam(buf('steel'), A(IR - 0.28, 1.45, t0), A(IR - 0.28, 1.45, t1), 0.014);
    K.beam(buf('steel'), A(IR - 0.72, 1.45, t0), A(IR - 0.72, 1.45, t1), 0.012);
  }
  for (let k = 0; k <= 10; k++) { const t = deg(-150 + 30 * k), p = ip(IR - 0.5, t); bx('steel', p[0] - 0.02, 0.9, p[1] - 0.02, p[0] + 0.02, 1.45, p[1] + 0.02); }
  yield;
  // blue-lit soffit, fascia with the Thyme Square name, blue glass pendants
  lathe('ceiling', IC[0], IC[1], [[0, 3.3], [3.3, 3.3]], 32);
  lathe('blueBand', IC[0], IC[1], [[3.31, 3.3], [3.31, 3.45]], 32);
  lathe('wall', IC[0], IC[1], [[3.3, 3.45], [3.3, SH]], 32);
  K.lightPool(IC[0], IC[1], 5.6, { y: SH - 0.012, color: 0x3a8cff, intensity: 0.55, seg: 24 });
  K.lightPool(IC[0], IC[1], 4.6, { intensity: 0.16, color: 0xfff0dc });
  for (let a = -135; a <= 135; a += 45) {
    const p = ip(2.0, deg(a));
    K.beam(buf('dark'), [p[0], 3.3, p[1]], [p[0], 2.6, p[1]], 0.012);
    lathe('blueGlass', p[0], p[1], [[0, 2.25], [0.1, 2.28], [0.13, 2.42], [0.09, 2.6], [0, 2.6]], 10);
  }
  if (live) for (const th of [0, Math.PI]) {
    const r = atlas().uv[1], h = 0.42, w = h * r.aspect, rr = 3.33, al = w / rr, n = 10, yc = 3.72;
    for (let i = 0; i < n; i++) {
      const ta = th + al / 2 - (al * i) / n, tb = th + al / 2 - (al * (i + 1)) / n, ua = r.u0 + ((r.u1 - r.u0) * i) / n, ub = r.u0 + ((r.u1 - r.u0) * (i + 1)) / n;
      const A = ip(rr, ta), B = ip(rr, tb), tm = (ta + tb) / 2;
      Q('sign', V(A, yc - h / 2), V(B, yc - h / 2), V(B, yc + h / 2), V(A, yc + h / 2), [Math.cos(tm), 0, Math.sin(tm)], [[ua, r.v0], [ub, r.v0], [ub, r.v1], [ua, r.v1]]);
    }
  }
  yield;
  // stations on the perimeter: counters with pans, beige tile backsplashes, name plaques, grill hood, pizza oven
  const ST = [
    { a: [-480.75, -540.8], b: [-480.75, -536], n: [1, 0], c: SX0 + 0.01, row: 2 },
    { a: [-480.75, -524.8], b: [-480.75, -520], n: [1, 0], c: SX0 + 0.01, row: 3 },
    { a: [-473.2, -540.9], b: [-479.5, -540.9], n: [0, 1], c: SZ0 + 0.01, row: 4, thyme: true },
    { a: [-479.5, -519.9], b: [-473.2, -519.9], n: [0, -1], c: SZ1 - 0.01, row: 5 },
  ];
  for (const s of ST) {
    K.counter(s.a, s.b, { h: 0.9, depth: 0.75, mat: 'maple', topMat: 'granite', kickMat: 'steel' });
    const L = dist2(s.a, s.b), mid = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], wc = s.n[0] ? [s.c, mid[1]] : [mid[0], s.c];
    panel('perf', mid[0] - s.n[0] * 0.024, mid[1] - s.n[1] * 0.024, s.n, L - 0.24, 0.16, 0.8, null);
    if (s.thyme) { // the Thyme Square name on its green produce backdrop, framed in dark wood over the salad / deli station
      const h = 0.85, w = h * 8, yc = 3.1;
      bx('dark', mid[0] - w / 2 - 0.06, yc - h / 2 - 0.06, s.c, mid[0] + w / 2 + 0.06, yc + h / 2 + 0.06, s.c + 0.04);
      if (live) { const r = atlas().uv[8]; panel('sign', mid[0], s.c + 0.045, s.n, w, yc - h / 2, yc + h / 2, [r.u0, r.v0, r.u1, r.v1]); }
    } else sign(s.row, wc[0] + s.n[0] * 0.01, wc[1] + s.n[1] * 0.01, s.n, 0.5, 2.9);
    const u = [(s.b[0] - s.a[0]) / L, (s.b[1] - s.a[1]) / L], nn = [-u[1], u[0]];
    const np = Math.floor((L - 0.3) / 0.42);
    for (let k = 0; k < np; k++) { const f = (k + 0.5) / np, p = [s.a[0] + u[0] * L * f + nn[0] * 0.38, s.a[1] + u[1] * L * f + nn[1] * 0.38]; pan(p[0], p[1], Math.atan2(-u[1], u[0]), 0.34, 0.48); }
    const G = (f, o, y) => [s.a[0] + u[0] * L * f + nn[0] * o, y, s.a[1] + u[1] * L * f + nn[1] * o];
    Q('guard', G(0, 0.05, 1.05), G(1, 0.05, 1.05), G(1, 0.26, 1.42), G(0, 0.26, 1.42), [s.n[0], 0.6, s.n[1]]);
    Q('guard', G(0, 0.26, 1.42), G(1, 0.26, 1.42), G(1, 0.6, 1.42), G(0, 0.6, 1.42), [0, 1, 0]);
    for (const [o, y] of [[0.05, 1.05], [0.26, 1.43], [0.6, 1.43]]) K.beam(buf('steel'), G(0, o, y), G(1, o, y), 0.012);
    for (let k = 0; k <= 4; k++) K.beam(buf('steel'), G(k / 4, 0.6, 0.9), G(k / 4, 0.6, 1.43), 0.018);
  }
  bx('steel', SX0, 2.2, -540.8, -480.7, 2.5, -536);
  bx('brick', SX0, 0.9, -523.6, -481.25, 2.2, -521.2); bx('dark', -481.25, 1.2, -522.9, -481.23, 1.75, -521.9);
  yield;
  // thresholds in the openings
  for (const [z0, z1] of [[-538, -532], [-528.5, -522.5]]) K.slab({ x0: -472.1, z0, x1: FX0, z1 }, 0, { thick: 0.02, mat: 'stoneInt' });
  K.slab({ x0: -468.2, z0: FZ1, x1: -458.2, z1: LZN }, 0, { thick: 0.02, mat: 'stoneInt' });
  K.light(-476.5, 3.5, -535.5, { color: 0xfff0dc, intensity: 13, distance: 12 });
  K.light(-476.5, 3.5, -525, { color: 0xfff0dc, intensity: 13, distance: 12 });

  // ======================= ENTRANCE LOBBY =======================
  const P = se.P, sAt = (x, o) => { const a = P(0, o), b = P(1, o); return (x - a[0]) / (b[0] - a[0]); };
  const e = nrm2([P(1, 0)[0] - P(0, 0)[0], P(1, 0)[1] - P(0, 0)[1]]), nO = nrm2([P(0, 1)[0] - P(0, 0)[0], P(0, 1)[1] - P(0, 0)[1]]), nI = [-nO[0], -nO[1]];
  const { L, xs, PW } = se, DS0 = L - 4.6, DS1 = L - 1.0, DM = L - 2.8;
  const LA = [LXW, LZN], LB = [LXE, LZN], LC = P(sAt(LXE, -0.36), -0.36), LD = P(sAt(LXW, -0.36), -0.36), LP = [LA, LB, LC, LD];
  hq('terrazzo', LP, 0, false); hq('ceiling', LP, LH, true);
  K.collide(LP, -0.12, 0, { noNav: true, noProxy: true });
  K.wallWithOpenings([-469.8, -501.3], [-469.8, -489.5], { y1: LH, thick: 0.3, mat: 'wall', revealMat: 'stoneInt' });
  vq('wall', P(sAt(LXW, -0.42), -0.42), P(PW, -0.42), 0, LH, nI);
  yield;
  // interior face of the champagne curtain wall: mullions, transom, door head and jambs, sill rail
  const ry = Math.atan2(-e[1], e[0]);
  const seBox = (s0, s1, y0, y1, o0 = -0.44, o1 = -0.36) => { const c = P((s0 + s1) / 2, (o0 + o1) / 2); K.box(buf('champ'), c[0], (y0 + y1) / 2, c[1], s1 - s0, y1 - y0, Math.abs(o1 - o0), ry); };
  for (const s of xs) if (s <= DS0 + 0.01 || s >= L - 0.01) seBox(s - 0.04, s + 0.04, 0, LH);
  for (const s of [DM, DS1]) seBox(s - 0.04, s + 0.04, 0, LH);
  for (const s of [L - 3.7, L - 1.9]) seBox(s - 0.04, s + 0.04, 2.29, LH);
  seBox(PW, L, 2.71, 2.79); seBox(DS0, DS1, 2.21, 2.29); seBox(PW, DS0, 0, 0.06); seBox(DS1, L, 0, 0.06);
  for (const z of [-497.88, -499.45, -501.01]) bx('champ', -456.64, 0, z - 0.04, -456.56, LH, z + 0.04);
  bx('champ', -456.64, 2.71, -501.01, -456.56, 2.79, -497.88);
  K.doubleGlassDoors(P(DS0, -0.45), P(DM, -0.45), { y0: 0, y1: 2.21, frameMat: 'champ', thick: 0.12 });
  K.doubleGlassDoors(P(DM, -0.45), P(DS1, -0.45), { y0: 0, y1: 2.21, frameMat: 'champ', thick: 0.12 });
  yield;
  // columns, host podium, menu board, downlights
  for (const [x, z] of [[-468.6, -496.0], [-464.8, -497.6]]) { K.column(x, z, { r: 0.22, y1: LH, mat: 'steel', seg: 16 }); lathe('stoneInt', x, z, [[0.34, 0], [0.34, 0.12], [0.22, 0.12]], 16); }
  K.counter([-467.0, -498.6], [-467.0, -496.6], { h: 1.05, depth: 0.6, mat: 'maple', topMat: 'granite', kickMat: 'dark' });
  bx('dark', LXW, 1.1, -496.6, LXW + 0.04, 2.2, -494.4);
  for (let k = 0; k < 6; k++) { const y = 1.95 - k * 0.15; K.box(buf('food'), LXW + 0.045, y, -495.5 + (k % 2 ? 0.15 : 0), 0.004, 0.035, 1.5 - (k % 3) * 0.3, 0, [0.88, 0.85, 0.78]); }
  sign(7, LXW + 0.01, -495.5, [1, 0], 0.36, 2.48);
  for (let x = -468.4; x < LXE; x += 2.4) for (let z = -500.0; z < -489; z += 2.4) {
    if (!inPoly(x, z, LP) || !inPoly(x - 0.6, z + 0.6, LP) || !inPoly(x + 0.6, z + 0.6, LP)) continue;
    hq('lamp', [[x - 0.11, z - 0.11], [x + 0.11, z - 0.11], [x + 0.11, z + 0.11], [x - 0.11, z + 0.11]], LH - 0.005, true);
    K.lightPool(x, z, 1.5, { intensity: 0.1, color: 0xfff0d8 });
  }
  K.light(-462, 3.9, -497.8, { color: 0xfff0dc, intensity: 16, distance: 14 });

  // ======================= camera boxes, nav =======================
  K.interior({ x0: FX0, z0: FZ0, x1: -451.9, z1: FZ1 }, 0, DH);
  K.interior({ x0: SX0, z0: SZ0, x1: SX1, z1: SZ1 }, 0, SH);
  K.interior({ x0: LXW, z0: LZN, x1: -464, z1: -493.5 }, 0, LH);
  K.interior({ x0: -464, z0: LZN, x1: LXE, z1: -498.2 }, 0, LH);
  K.interior({ x0: LXW, z0: -493.5, x1: -467, z1: -491.6 }, 0, LH);
  if (!live) { const a = P(DM, 2.5), b = P(DM, -2.5); K.navOpen.push([a[0], a[1], b[0], b[1], 3.4]); }
}

/**
 * Build-result fields for the ford-dining module: eager colliders / lights / interiorBoxes / navOpen + the lazy `interior`.
 * baseY: the module base (world); brick: the exterior brick material; se: the SE curtain wall frame { P(s, o) -> [x, z], L, xs,
 * PW } (o < 0 inside); east: { line: the GIS east wall polyline (south -> north), slots: [{ x, z0, z1 }] the slot windows }.
 */
export function fordInterior({ baseY, brick, se, east }) {
  const materials = lazyMats({
    carpet: () => S({ map: carpetTex(), roughness: 0.96, name: 'ford_int_carpet' }),
    terrazzo: () => S({ map: terrazzoTex(), roughness: 0.14, name: 'ford_int_terrazzo' }),
    magenta: () => S({ map: terrazzoTex(), color: 0xa23a68, roughness: 0.16, name: 'ford_int_terrazzo_magenta' }),
    wallWarm: () => S({ color: 0xdcc8a6, roughness: 0.88, name: 'ford_int_plaster_warm' }),
    guard: () => S({ color: 0xdff0ee, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, depthWrite: false, name: 'ford_int_sneeze_guard' }),
    ceilDark: () => S({ color: 0x3a322a, roughness: 0.9, name: 'ford_int_ceiling_dark' }),
    // lifted a touch with its own map as emissive so the flight reads mid-grey in the dark slot (scholer-0201-24)
    terrazzoGrey: () => { const t = terrazzoTex(); return S({ map: t, color: 0xd8d5cf, emissiveMap: t, emissive: 0x9c988f, emissiveIntensity: 1, roughness: 0.45, name: 'ford_int_terrazzo_grey' }); },
    // world: no map (was a 128² streak / speckle canvas, barely visible on 0.8 m tops): its mean as colour and roughness
    laminate: () => S({ vertexColors: true, color: 0xd6d6d6, roughness: 0.57, name: 'ford_int_laminate' }),
    acoustic: () => S({ map: acousticTex(), color: 0xfff8ee, emissive: 0xfff0dc, emissiveIntensity: 0.1, roughness: 0.95, name: 'ford_int_acoustic' }),
    cherry: () => S({ color: 0x74361f, roughness: 0.55, name: 'ford_int_cherry' }),
    perf: () => S({ map: perfTex(), roughness: 0.45, metalness: 0.35, name: 'ford_int_perforated' }),
    lattice: () => S({ color: 0xc4925a, roughness: 0.7, name: 'ford_int_lattice' }),
    wall: () => S({ color: 0xebdfca, roughness: 0.9, name: 'ford_int_plaster' }),
    maple: () => S({ color: 0xc89a62, roughness: 0.5, name: 'ford_int_maple' }),
    dark: () => S({ color: 0x2a2724, roughness: 0.7, name: 'ford_int_dark' }),
    chairWood: () => S({ color: 0xb98a56, roughness: 0.55, name: 'ford_int_chair' }),
    navy: () => S({ map: tuftTex(), roughness: 0.8, name: 'ford_int_tufted' }),
    tan: () => S({ color: 0xb89a6c, roughness: 0.8, name: 'ford_int_tan' }),
    brick: () => brick,
    stoneInt: () => S({ color: 0xe6dccb, roughness: 0.8, name: 'ford_int_limestone' }),
    bronze: () => S({ color: 0x5a4632, metalness: 0.6, roughness: 0.4, name: 'ford_int_bronze' }),
    steel: () => S({ color: 0xc4c8cc, metalness: 0.8, roughness: 0.25, name: 'ford_int_steel' }),
    glass: () => clearArchGlassMaterial({ name: 'ford_int_glass' }),
    shade: () => S({ color: 0xf4f1ea, emissive: 0x6a5a44, emissiveIntensity: 0.6, roughness: 0.6, name: 'ford_int_shade' }),
    lamp: () => S({ color: 0xffffff, emissive: 0xffd8a2, emissiveIntensity: 2.2, roughness: 0.4, name: 'ford_int_lamp' }),
    mural: () => S({ map: muralTex(), roughness: 0.85, name: 'ford_int_mural' }),
    sign: () => S({ map: atlas().tex, roughness: 0.5, metalness: 0.1, name: 'ford_int_sign' }),
    granite: () => S({ color: 0x3a3634, roughness: 0.3, metalness: 0.1, name: 'ford_int_granite' }),
    food: () => S({ vertexColors: true, roughness: 0.6, name: 'ford_int_food' }),
    blueBand: () => S({ color: 0x2f6cff, emissive: 0x2f6cff, emissiveIntensity: 1.5, roughness: 0.4, name: 'ford_int_blue_band' }),
    blueGlass: () => S({ color: 0x2a5fc0, emissive: 0x1b48a8, emissiveIntensity: 1.3, roughness: 0.2, metalness: 0.1, name: 'ford_int_blue_glass' }),
    tile: () => S({ vertexColors: true, roughness: 0.4, name: 'ford_int_tile' }), // tiles and grout are geometry (tileWall)
    ceiling: () => S({ color: 0xf1efe9, roughness: 0.95, name: 'ford_int_ceiling' }),
    champ: () => S({ color: 0x463e33, roughness: 0.42, metalness: 0.5, name: 'ford_int_champagne' }),
  });
  const ctx = { se, line: east.line, slots: east.slots.map((s) => ({ x: s.x, z0: Math.min(s.z0, s.z1), z1: Math.max(s.z0, s.z1) })) };
  const o = { origin: [0, 0], yaw: 0, materials, name: 'ford-interior' };
  const D = createInterior({ ...o, baseY: baseY + FLOOR_Y, dry: true });
  runPlan(plan(D, false, ctx)); // world: unsliced (colliders now)
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  for (const l of lights) l.position.y -= baseY; // the loader parents them to the module group (y = baseY)
  const out = { solids, boxes, interiorBoxes, lights, navOpen, group: null, tris: 0, draws: 0 };
  const entrances = [se.P(se.L - 2.8, 0), se.P(5, 0), se.P(9, 0), se.P(se.L - 7, 0), [-456.25, -499.45]].map(([x, z]) => [x, z, baseY + 1.75]);
  for (const s of ctx.slots) entrances.push([s.x, (s.z0 + s.z1) / 2, baseY + 4]);
  let building = null;
  out.interior = {
    anchor: [-466, -525], radius: 120, show: 12, see: 70, entrances,
    // world: the lazy materials (and their canvas textures) one per slice while the camera approaches (hotspots.js warmList)
    warm: materials,
    // world: build in slices (~6 ms a frame); one build only (a re-entry gets the same promise)
    build: () => (building ??= (async () => {
      const K = createInterior({ ...o, baseY: FLOOR_Y, meshOnly: true }); // group is parented to the module group
      await runPlan(plan(K, true, ctx), 6);
      const { tris } = K.finish();
      // the shell already shades the rooms; interior meshes casting into the sun cascades cost ~2 extra draws each for
      // furniture shadows that only the glass bays would show
      K.group.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; }); // world: no sun-shadow streaks inside
      K.group.userData.tris = tris;
      out.group = K.group; out.tris = tris; out.draws = K.group.children.length;
      return { group: K.group };
    })()),
  };
  return out;
}
