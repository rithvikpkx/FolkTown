// Ford Dining Court interior (Scholer 2004): the SE glass entrance lobby, the dining room under the gabled hall (brick piers with
// torch sconces between the east slot windows, light maple lattice ceiling on dark girders, drum pendants, slate diamond carpet,
// maple tables / chairs, the long communal table, banquettes, food murals, the curved mezzanine with stainless columns, a glass
// rail and a white fascia over a curved navy tufted banquette) and the Thyme Square servery (round island under a blue-lit
// soffit with blue glass pendants, white terrazzo with a purple ring, grill / pizza / deli / dessert stations on beige tile).
// References: reference/alt/ford-dining/interior/ (scholer-0201-39 dining room, scholer-0201-65 Thyme Square servery).
// Murals, signs, carpet, terrazzo and upholstery textures are drawn in code (canvas).
//
// Lazy (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): plan() runs on a dry interior kit at load (colliders,
// light descriptors, interiorBoxes, navOpen) and on a mesh-only kit on first approach; it must stay deterministic.
// Frame: world x/z; kit y 0 = the interior floor = ford module y 0.15 (the module is terrainAware: colliders in world y).
import { DoubleSide, MeshStandardMaterial } from 'three';
import { createInterior } from './interior-kit.js';
import { ashlarTex } from './g4-west-kit.js';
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
const FOOD = [[0.78, 0.22, 0.14], [0.86, 0.62, 0.2], [0.42, 0.6, 0.24], [0.9, 0.84, 0.66], [0.55, 0.32, 0.18], [0.7, 0.16, 0.2], [0.95, 0.9, 0.82]];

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
];
let ATLAS = null;
function atlas() {
  if (ATLAS) return ATLAS;
  const W = 1024, H = 128, c = cv(W, H * ROWS.length), g = c.getContext('2d'), uv = [];
  ROWS.forEach((r, i) => {
    g.fillStyle = r.bg; g.fillRect(0, i * H, W, H);
    g.font = r.font; g.letterSpacing = `${r.sp ?? 0}px`; g.fillStyle = r.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(r.t, W / 2, i * H + H / 2 + 3);
    const w = Math.min(W - 8, g.measureText(r.t).width + 64);
    g.globalAlpha = 0.55; g.strokeStyle = r.fg; g.lineWidth = 3; g.strokeRect((W - w) / 2 + 10, i * H + 12, w - 20, H - 24); g.globalAlpha = 1;
    uv.push({ u0: (W - w) / 2 / W, u1: (W + w) / 2 / W, v0: 1 - (i + 1) / ROWS.length, v1: 1 - i / ROWS.length, aspect: w / H });
  });
  ATLAS = { tex: ctex(c), uv };
  return ATLAS;
}
function muralTex() { // four abstract produce paintings (2 x 2 cells of 512 x 256)
  const c = cv(1024, 512), g = c.getContext('2d'), R = rng(77);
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
  return ctex(c);
}
function carpetTex() { // slate diamond carpet, 2 m tile
  const c = cv(256, 256), g = c.getContext('2d'), R = rng(5);
  g.fillStyle = '#4b5156'; g.fillRect(0, 0, 256, 256);
  const im = g.getImageData(0, 0, 256, 256), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
  const diag = (col, w, off) => { g.strokeStyle = col; g.lineWidth = w; for (const k of [-256, 0, 256]) { g.beginPath(); g.moveTo(k + off, 0); g.lineTo(k + 256 + off, 256); g.moveTo(k + 256 + off, 0); g.lineTo(k + off, 256); g.stroke(); } };
  diag('#3a3f43', 7, 0); diag('#7d7258', 2, 12); diag('#7d7258', 2, -12);
  g.fillStyle = '#6d5f48'; for (const [x, y] of [[128, 0], [0, 128], [256, 128], [128, 256], [128, 128], [0, 0], [256, 0], [0, 256], [256, 256]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  return rep(ctex(c), 0.5);
}
function terrazzoTex() { // white terrazzo, 2 m tile
  const c = cv(512, 512), g = c.getContext('2d'), R = rng(9), cols = ['#b9b2a6', '#8c867c', '#d6cfc2', '#5d5a55', '#c9b89a', '#f7f5f0', '#a89c88'];
  g.fillStyle = '#e9e5dc'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) { g.fillStyle = cols[Math.floor(R() * cols.length)]; const s = 0.8 + R() * R() * 4; g.fillRect(R() * 512, R() * 512, s, s * (0.6 + R() * 0.8)); }
  return rep(ctex(c), 0.5);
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

function plan(K, live, ctx) {
  const { se, line, slots } = ctx;
  const R = rng(4040);
  const buf = (k) => (typeof k === 'string' ? K.buf(k, k === 'food') : k);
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
    const u0 = (cell % 2) * 0.5, v1 = 1 - Math.floor(cell / 2) * 0.5;
    K.box(buf('dark'), cx + n2[0] * 0.02, (y0 + y1) / 2, cz + n2[1] * 0.02, w + 0.12, y1 - y0 + 0.12, 0.04, Math.atan2(n2[0], n2[1])); // box local z along n2
    panel('mural', cx + n2[0] * 0.042, cz + n2[1] * 0.042, n2, w, y0, y1, [u0, v1 - 0.5, u0 + 0.5, v1]);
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

  // south wall: lower partition with the 10 m opening to the lobby, upper lining with the gable windows cut through
  K.wallWithOpenings([-472.1, -501.3], [-451.9, -501.3], { y1: 7.0, thick: 0.3, mat: 'wall', revealMat: 'stoneInt', doors: [{ u0: 3.9, u1: 13.9, y1: 3.4 }] });
  holeWall('wall', [-472.1, FZ1], [-451.9, FZ1], [0, -1], 7.0, DH, GABLE.map(([x0, x1, y]) => [x0 + 472.1, x1 + 472.1, y - FLOOR_Y, DH]), { rev: 0.22 });
  sign(0, -463.2, LZN + 0.01, [0, 1], 0.6, 3.8);
  mural(2, -456.45, FZ1, [0, -1], 2.3, 2.6, 3.75); mural(3, -453.65, FZ1, [0, -1], 2.3, 2.6, 3.75);
  banq(-457.6, -452.9, FZ1, -1);
  for (const x of [-456.4, -454.2]) { K.table(x, -502.85, { ...TO, w: 0.8, d: 0.8, chairs: 0 }); chair(x, -503.75, Math.PI); }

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

  // curved mezzanine stub: banquette wall below, carpet deck, glass rail, stainless columns, white fascia + soffit
  {
    const NS = 16, MC = [], MN = [], AL = [0];
    for (let i = 0; i <= NS; i++) { const z = MZ0 + ((MZ1 - MZ0) * i) / NS; MC.push([mzX(z), z]); }
    for (let i = 0; i <= NS; i++) { const a = MC[Math.max(0, i - 1)], b = MC[Math.min(NS, i + 1)], d = nrm2([b[0] - a[0], b[1] - a[1]]); MN.push([d[1], -d[0]]); }
    for (let i = 1; i <= NS; i++) AL.push(AL[i - 1] + dist2(MC[i - 1], MC[i]));
    const off = (i, o) => [MC[i][0] + MN[i][0] * o, MC[i][1] + MN[i][1] * o];
    const segN = (i) => { const d = nrm2([MC[i + 1][0] - MC[i][0], MC[i + 1][1] - MC[i][1]]); return [d[1], -d[0]]; };
    const poly = [[FX0, MZ0], ...MC, [FX0, MZ1]];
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
    }
    K.beam(buf('steel'), V(off(NS, -0.1), MY), V(off(NS, -0.1), MY + 1.03), 0.04);
    // north return, banquette end
    vq('wall', [FX0, MZ0], [MX, MZ0], 0, MY, [0, -1]); vq('stoneInt', [FX0, MZ0 - 0.01], [MX, MZ0 - 0.01], 1.15, 1.45, [0, -1]);
    vq('wall', [FX0, MZ0], [MX, MZ0], 6.2, 7.0, [0, -1]);
    vq('glass', [FX0, MZ0 + 0.1], off(0, -0.1), MY + 0.06, MY + 1.0, [0, -1]);
    K.beam(buf('steel'), V([FX0, MZ0 + 0.1], MY + 1.03), V(off(0, -0.1), MY + 1.03), 0.05);
    vq('tan', off(0, 0), off(0, 0.6), 0, 0.45, [0, -1]);
    fan('carpet', poly, MY, false);
    fan('ceiling', poly, 6.2, true);
    K.collide(poly, 0, MY, { noProxy: true });
    for (const z of [-517, -513, -509, -505]) { const x = mzX(z) - 0.8; lathe('steel', x, z, [[0.36, MY], [0.36, MY + 0.08], [0.28, MY + 0.08], [0.28, 6.12], [0.36, 6.12], [0.36, 6.2]], 16); }
    for (const z of [-518.5, -514.5, -510.5, -506.5, -503]) { const x = mzX(z) - 1.4; hq('lamp', [[x - 0.12, z - 0.12], [x + 0.12, z - 0.12], [x + 0.12, z + 0.12], [x - 0.12, z + 0.12]], 6.19, true); K.lightPool(x, z, 1.6, { y: MY + 0.012, intensity: 0.14, color: 0xffe2b8 }); }
    // banquette tables + chairs along the curve
    for (let k = 0; k < 9; k++) {
      const z = MZ0 + 1.2 + ((MZ1 - MZ0 - 2.4) * k) / 8, dxdz = ((MB * Math.PI) / (MZ1 - MZ0)) * Math.cos((Math.PI * (z - MZ0)) / (MZ1 - MZ0));
      const d = nrm2([dxdz, 1]), nn = [d[1], -d[0]], c = [mzX(z), z], yaw = Math.atan2(nn[0], nn[1]);
      K.table(c[0] + nn[0] * 1.15, z + nn[1] * 1.15, { ...TO, w: 0.8, d: 0.8, chairs: 0, yaw });
      chair(c[0] + nn[0] * 1.91, z + nn[1] * 1.91, yaw);
    }
  }

  // furniture: maple four-tops (west field), round tables (east fields), the long communal table with loose chairs
  // two blocks each side of a 3 m cross aisle (z -535.5..-532.5), looser rows, as in the photos
  for (const [z0, z1] of [[-544.6, -535.5], [-532.5, -523.2]]) {
    K.tableGrid({ x0: -467, z0, x1: -460, z1 }, { ...TO, w: 1.4, d: 0.8, chairs: 2, gapX: 1.4, gapZ: 2.4 });
    K.tableGrid({ x0: -458.6, z0, x1: -453.6, z1 }, { ...TO, r: 0.6, chairs: 4, gapX: 1.6, gapZ: 2.0 });
  }
  K.table(-459.6, -512.5, { ...TO, w: 14, d: 1.0, yaw: Math.PI / 2, chairs: 0 });
  for (const u of [-3.5, 0, 3.5]) for (const v of [-0.44, 0.44]) bx('dark', -459.6 + v - 0.02, 0, -512.5 - u - 0.02, -459.6 + v + 0.02, 0.7, -512.5 - u + 0.02);
  K.chairRows({ x0: -460.76, z0: -519.5, x1: -460.16, z1: -505.5 }, { sz: 0.62, yaw: -Math.PI / 2, mat: 'chairWood', legMat: 'dark' });
  K.chairRows({ x0: -459.04, z0: -519.5, x1: -458.44, z1: -505.5 }, { sz: 0.62, yaw: Math.PI / 2, mat: 'chairWood', legMat: 'dark' });
  K.tableGrid({ x0: -457.6, z0: -521, x1: -453.4, z1: -505.2 }, { ...TO, r: 0.55, chairs: 4, gapX: 1.4, gapZ: 2.1 });

  // white drum pendants on long cords (warm pools on the carpet), four real lights down the room
  for (const x of [-469.0, -464.2, -459.4, -454.6]) for (let z = -546; z <= -502.7; z += 4.8) {
    if (z > MZ0 - 0.5 && x < mzX(z) + 0.5) continue;
    K.beam(buf('dark'), [x, DH - 0.3, z], [x, 5.95, z], 0.015);
    lathe('shade', x, z, [[0.3, 5.6], [0.3, 5.95], [0.03, 5.95]], 12);
    lathe('lamp', x, z, [[0, 5.62], [0.28, 5.62]], 12);
    K.lightPool(x, z, 2.2, { intensity: 0.12, color: 0xffe2b8 });
  }
  for (const z of [-542, -530, -518, -506]) K.light(-462, 6.5, z, { color: 0xffe0b0, intensity: 20, distance: 22 });

  // ======================= THYME SQUARE SERVERY =======================
  const sw = { y1: SH + 0.3, thick: 0.3, caps: false, mat: 'wall' };
  K.wallWithOpenings([-481.7, -541.8], [-481.7, -519], sw);
  K.wallWithOpenings([-481.7, -541.8], [-472.0, -541.8], sw);
  K.wallWithOpenings([-481.7, -519], [-472.0, -519], sw);
  K.slab({ x0: SX0, z0: SZ0, x1: SX1, z1: SZ1 }, 0, { thick: 0.02, mat: 'terrazzo' });
  const ip = (r, t) => [IC[0] + Math.cos(t) * r, IC[1] + Math.sin(t) * r], deg = (a) => (a * Math.PI) / 180;
  for (let i = 0; i < 32; i++) { const t0 = (i / 32) * Math.PI * 2, t1 = ((i + 1) / 32) * Math.PI * 2; hq('purple', [ip(2.8, t0), ip(2.8, t1), ip(4.2, t1), ip(4.2, t0)], 0.004, false); }
  K.ceilingGrid({ x0: SX0, z0: SZ0, x1: SX1, z1: SZ1 }, SH, { lights: false, every: 3.0, tile: 0.6, gridMat: 'steel', mat: 'ceiling', lightMat: 'lamp' });
  // the round island: ten counter segments facing out, granite top, sneeze guard, food pans
  for (let k = 0; k < 10; k++) {
    const t0 = deg(-150 + 30 * k), t1 = deg(-120 + 30 * k);
    K.counter(ip(IR, t0), ip(IR, t1), { h: 0.9, depth: 0.85, mat: 'maple', topMat: 'granite', kickMat: 'steel', glassGuard: true });
    for (const f of [0.3, 0.7]) { const t = t0 + (t1 - t0) * f, p = ip(IR - 0.42, t); K.box(buf('food'), p[0], 0.93, p[1], 0.5, 0.06, 0.3, Math.atan2(-Math.cos(t), -Math.sin(t)), FOOD[Math.floor(R() * FOOD.length)]); }
  }
  for (let k = 0; k <= 10; k++) { const p = ip(IR, deg(-150 + 30 * k)); bx('steel', p[0] - 0.02, 0.9, p[1] - 0.02, p[0] + 0.02, 1.45, p[1] + 0.02); }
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
  // stations on the perimeter: counters with pans, beige tile backsplashes, name plaques, grill hood, pizza oven
  const ST = [
    { a: [-480.75, -540.8], b: [-480.75, -536], n: [1, 0], c: SX0 + 0.01, row: 2 },
    { a: [-480.75, -524.8], b: [-480.75, -520], n: [1, 0], c: SX0 + 0.01, row: 3 },
    { a: [-473.2, -540.9], b: [-479.5, -540.9], n: [0, 1], c: SZ0 + 0.01, row: 4 },
    { a: [-479.5, -519.9], b: [-473.2, -519.9], n: [0, -1], c: SZ1 - 0.01, row: 5 },
  ];
  for (const s of ST) {
    K.counter(s.a, s.b, { h: 0.9, depth: 0.75, mat: 'maple', topMat: 'granite', kickMat: 'steel', glassGuard: true });
    const L = dist2(s.a, s.b), mid = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], wc = s.n[0] ? [s.c, mid[1]] : [mid[0], s.c];
    panel('tile', wc[0], wc[1], s.n, L + 0.4, 0.9, 2.4, null);
    sign(s.row, wc[0] + s.n[0] * 0.01, wc[1] + s.n[1] * 0.01, s.n, 0.5, 2.9);
    const u = [(s.b[0] - s.a[0]) / L, (s.b[1] - s.a[1]) / L], nn = [-u[1], u[0]];
    for (let k = 0; k < 4; k++) { const f = (k + 0.5) / 4, p = [s.a[0] + u[0] * L * f + nn[0] * 0.4, s.a[1] + u[1] * L * f + nn[1] * 0.4]; K.box(buf('food'), p[0], 0.93, p[1], 0.95, 0.06, 0.38, Math.atan2(-u[1], u[0]), FOOD[Math.floor(R() * FOOD.length)]); }
  }
  bx('steel', SX0, 2.2, -540.8, -480.7, 2.5, -536);
  bx('brick', SX0, 0.9, -523.6, -481.25, 2.2, -521.2); bx('dark', -481.25, 1.2, -522.9, -481.23, 1.75, -521.9);
  // thresholds in the openings
  for (const [z0, z1] of [[-538, -532], [-528.5, -522.5]]) K.slab({ x0: -472.1, z0, x1: FX0, z1 }, 0, { thick: 0.02, mat: 'stoneInt' });
  K.slab({ x0: -468.2, z0: FZ1, x1: -458.2, z1: LZN }, 0, { thick: 0.02, mat: 'stoneInt' });
  K.light(-476.5, 3.5, -535.5, { color: 0xfff0dc, intensity: 10, distance: 12 });
  K.light(-476.5, 3.5, -525, { color: 0xfff0dc, intensity: 10, distance: 12 });

  // ======================= ENTRANCE LOBBY =======================
  const P = se.P, sAt = (x, o) => { const a = P(0, o), b = P(1, o); return (x - a[0]) / (b[0] - a[0]); };
  const e = nrm2([P(1, 0)[0] - P(0, 0)[0], P(1, 0)[1] - P(0, 0)[1]]), nO = nrm2([P(0, 1)[0] - P(0, 0)[0], P(0, 1)[1] - P(0, 0)[1]]), nI = [-nO[0], -nO[1]];
  const { L, xs, PW } = se, DS0 = L - 4.6, DS1 = L - 1.0, DM = L - 2.8;
  const LA = [LXW, LZN], LB = [LXE, LZN], LC = P(sAt(LXE, -0.36), -0.36), LD = P(sAt(LXW, -0.36), -0.36), LP = [LA, LB, LC, LD];
  hq('terrazzo', LP, 0, false); hq('ceiling', LP, LH, true);
  K.collide(LP, -0.12, 0, { noNav: true, noProxy: true });
  K.wallWithOpenings([-469.8, -501.3], [-469.8, -489.5], { y1: LH, thick: 0.3, mat: 'wall', revealMat: 'stoneInt' });
  vq('wall', P(sAt(LXW, -0.42), -0.42), P(PW, -0.42), 0, LH, nI);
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
  K.light(-464, 3.9, -497, { color: 0xfff0dc, intensity: 10, distance: 12 });
  K.light(-459.5, 3.9, -499.3, { color: 0xfff0dc, intensity: 10, distance: 12 });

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
    terrazzo: () => S({ map: terrazzoTex(), roughness: 0.32, name: 'ford_int_terrazzo' }),
    ceilDark: () => S({ color: 0x2a2622, roughness: 0.9, name: 'ford_int_ceiling_dark' }),
    lattice: () => S({ color: 0xc9a878, roughness: 0.7, name: 'ford_int_lattice' }),
    wall: () => S({ color: 0xe8e1d4, roughness: 0.9, name: 'ford_int_plaster' }),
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
    lamp: () => S({ color: 0xffffff, emissive: 0xffe2b8, emissiveIntensity: 2.2, roughness: 0.4, name: 'ford_int_lamp' }),
    mural: () => S({ map: muralTex(), roughness: 0.85, name: 'ford_int_mural' }),
    sign: () => S({ map: atlas().tex, roughness: 0.5, metalness: 0.1, name: 'ford_int_sign' }),
    granite: () => S({ color: 0x3a3634, roughness: 0.3, metalness: 0.1, name: 'ford_int_granite' }),
    food: () => S({ vertexColors: true, roughness: 0.6, name: 'ford_int_food' }),
    purple: () => S({ color: 0x5a3a7a, roughness: 0.35, name: 'ford_int_purple' }),
    blueBand: () => S({ color: 0x2f6cff, emissive: 0x2f6cff, emissiveIntensity: 1.5, roughness: 0.4, name: 'ford_int_blue_band' }),
    blueGlass: () => S({ color: 0x2a5fc0, emissive: 0x1b48a8, emissiveIntensity: 1.3, roughness: 0.2, metalness: 0.1, name: 'ford_int_blue_glass' }),
    tile: () => S({ map: ashlarTex({ base: [214, 196, 160], tile: 1, bw: 0.3, bh: 0.3, bond: 0, joint: 0.008, vary: 8, seed: 17 }), roughness: 0.4, name: 'ford_int_tile' }),
    ceiling: () => S({ color: 0xf1efe9, roughness: 0.95, name: 'ford_int_ceiling' }),
    champ: () => S({ color: 0x463e33, roughness: 0.42, metalness: 0.5, name: 'ford_int_champagne' }),
  });
  const ctx = { se, line: east.line, slots: east.slots.map((s) => ({ x: s.x, z0: Math.min(s.z0, s.z1), z1: Math.max(s.z0, s.z1) })) };
  const o = { origin: [0, 0], yaw: 0, materials, name: 'ford-interior' };
  const D = createInterior({ ...o, baseY: baseY + FLOOR_Y, dry: true });
  plan(D, false, ctx);
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  for (const l of lights) l.position.y -= baseY; // the loader parents them to the module group (y = baseY)
  const out = { solids, boxes, interiorBoxes, lights, navOpen, group: null, tris: 0, draws: 0 };
  const entrances = [se.P(se.L - 2.8, 0), se.P(5, 0), se.P(9, 0), se.P(se.L - 7, 0), [-456.25, -499.45]].map(([x, z]) => [x, z, baseY + 1.75]);
  for (const s of ctx.slots) entrances.push([s.x, (s.z0 + s.z1) / 2, baseY + 4]);
  out.interior = {
    anchor: [-466, -525], radius: 120, show: 12, see: 70, entrances,
    build: () => {
      const K = createInterior({ ...o, baseY: FLOOR_Y, meshOnly: true }); // group is parented to the module group
      plan(K, true, ctx);
      const { tris } = K.finish();
      // the shell already shades the rooms; interior meshes casting into the sun cascades cost ~2 extra draws each for
      // furniture shadows that only the glass bays would show
      K.group.traverse((m) => { if (m.isMesh) m.castShadow = false; });
      K.group.userData.tris = tris;
      out.group = K.group; out.tris = tris; out.draws = K.group.children.length;
      return { group: K.group };
    },
  };
  return out;
}
