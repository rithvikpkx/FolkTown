// Purdue Memorial Union interior (alt/dorms-north, interiors phase), laid out to the official floor G and floor 1 plans (registered to
//   the world; the plans themselves stay out of the repo): Great Hall (Tudor arcade, three wrought-iron chandeliers, stone gallery),
//   the main corridor and the imperial stair behind it, East and West Main Lounges behind the colonnade, the Atlas Family
//   Marketplace food hall at -2.8 m and the lower lobby, joined to the hall by the imperial stair's lower flights. Built against the union.js
//   exterior (world x/z, module local y; main floor 1.0). Colliders eager (dry kit), meshes lazy (interior.build, meshOnly kit).
// References: reference/hifi-v2/interiors/union/ (layout-spec.md; Wikimedia Great Hall photo, Atlas Tipton photos). Vendor list
//   from Purdue Dining (2026): Sol Toro, Aatish, BBQ District, Chef Bill Kim's, Fresh Fare, Pizza & Parm Shop, Sushi Boss, Zen,
//   Starbucks. All textures are canvas-drawn here (no files).
import { CanvasTexture, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { currentTod } from '../../env/sky.js';

const F = 1.0, G = -2.8;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ---------------------------------------------------------------- exterior carving (union.js buckets)
/** cut the parts of every triangle inside any box {x0,x1,y0,y1,z0,z1} out of facades.js Buckets (Map k -> Bucket) */
export function clipBuckets(buckets, boxes, skip = () => false) {
  for (const [k, b] of buckets) {
    if (skip(k) || !b.p.length) continue;
    const col = !!b.c && b.c.length === b.p.length;
    if (b.c && !col) continue; // t() pushes no colour: cannot map, leave it
    const P = b.p, N = b.n, U = b.uv, C = b.c, np = [], nn = [], nu = [], nc = [];
    let changed = false;
    for (let t = 0; t < P.length / 9; t++) {
      const V = [0, 1, 2].map((i) => { const j = t * 3 + i; return [P[j * 3], P[j * 3 + 1], P[j * 3 + 2], U[j * 2], U[j * 2 + 1], ...(col ? [C[j * 3], C[j * 3 + 1], C[j * 3 + 2]] : [])]; });
      const n = [N[t * 9], N[t * 9 + 1], N[t * 9 + 2]];
      let pieces = [V];
      for (const bx of boxes) {
        const lo = [bx.x0, bx.y0, bx.z0], hi = [bx.x1, bx.y1, bx.z1], next = [];
        for (const poly of pieces) {
          let inside = poly; let hit = true;
          for (let a = 0; a < 3 && hit; a++) { const mn = Math.min(...poly.map((v) => v[a])), mx = Math.max(...poly.map((v) => v[a])); if (mx <= lo[a] + 1e-5 || mn >= hi[a] - 1e-5) hit = false; }
          if (!hit) { next.push(poly); continue; }
          for (let a = 0; a < 3 && inside.length >= 3; a++) for (const [lim, sg] of [[lo[a], -1], [hi[a], 1]]) {
            if (inside.length < 3) break;
            const out = [], keep = [], d = (v) => (v[a] - lim) * sg; // d > 0: outside this plane
            for (let i = 0; i < inside.length; i++) {
              const p = inside[i], q = inside[(i + 1) % inside.length], dp = d(p), dq = d(q);
              if (dp > 0) out.push(p); else keep.push(p);
              if ((dp > 0) !== (dq > 0) && Math.abs(dp - dq) > 1e-12) { const s = dp / (dp - dq), m = p.map((x, j) => x + (q[j] - x) * s); out.push(m); keep.push(m); }
            }
            if (out.length >= 3) next.push(out);
            inside = keep;
          }
          changed = true;
        }
        pieces = next;
      }
      for (const poly of pieces) for (let i = 1; i + 1 < poly.length; i++) for (const v of [poly[0], poly[i], poly[i + 1]]) {
        np.push(v[0], v[1], v[2]); nn.push(...n); nu.push(v[3], v[4]); if (col) nc.push(v[5], v[6], v[7]);
      }
    }
    if (!changed) continue;
    b.p = np; b.n = nn; b.uv = nu; if (col) b.c = nc;
  }
}
/** proxy bucket that swings a door leaf about a vertical hinge at x = hx on the plane z = zb (dir +1: leaf right of the hinge) */
export function swingProxy(B, hx, zb, dir) {
  const f = dir > 0 ? (p) => [hx + (p[2] - zb), p[1], zb - (p[0] - hx)] : (p) => [hx - (p[2] - zb), p[1], zb + (p[0] - hx)];
  return { c: B.c, sx: B.sx, sy: B.sy, q: (a, b, c, d, col, uvs) => B.q(f(a), f(b), f(c), f(d), col, uvs) };
}
/** half-plane Sutherland-Hodgman clip of a polygon [[x,z]..]: keep a*x + b*z <= c */
export function clipHalf(poly, a, b, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], dp = a * p[0] + b * p[1] - c, dq = a * q[0] + b * q[1] - c;
    if (dp <= 0) out.push(p);
    if ((dp <= 0) !== (dq <= 0)) { const s = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]); }
  }
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
}
export const CARVE = [
  { x0: 244.1, x1: 257.7, z0: 286.3, z1: 301.2, y0: 0.5, y1: 21.0 }, // tower interior: Great Hall
  { x0: 244.1, x1: 257.7, z0: 285.5, z1: 286.5, y0: 0.5, y1: 12.9 }, // tower north face inside the arcade wall
  { x0: 211.0, x1: 243.5, z0: 286.4, z1: 301.3, y0: 0.5, y1: 7.3 }, // East Main Lounge and its south bay (MAIN south wall at z 297)
  { x0: 243.3, x1: 244.4, z0: 286.9, z1: 300.0, y0: 0.5, y1: 7.3 }, // the hall's three west arches through the tower's west face
  { x0: 210.6, x1: 244.2, z0: 282.3, z1: 287.5, y0: 0.5, y1: 4.3 }, // the main corridor
  { x0: 250.12, x1: 251.78, z0: 301.2, z1: 301.52, y0: 1.0, y1: 3.34 }, // front door: tower wall behind the open leaves
];
export const PIT = [[204, 265], [245, 265], [245, 285], [246.9, 285], [246.9, 276.6], [255.1, 276.6], [255.1, 285], [259, 285], [259, 297], [204, 297]];

// ---------------------------------------------------------------- canvas textures (built lazily, in build())
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function ashlarTex() { // 4.8 x 2.4 m of warm amber Indiana limestone ashlar, 0.4 m courses, per-block tone and broad weathering so it does not tile
  const r = rng(5), c = cv(1024, 512), g = c.getContext('2d'); g.fillStyle = '#a48a66'; g.fillRect(0, 0, 1024, 512);
  for (let k = 0; k < 6; k++) { let x = -r() * 120; while (x < 1024) { const w = 120 + r() * 130, v = 0.86 + r() * 0.2, h = r() * 0.06;
    g.fillStyle = `rgb(${Math.min(255, 228 * v) | 0},${190 * v * (1 - h) | 0},${140 * v * (1 - 2 * h) | 0})`; g.fillRect(x + 1.5, k * 85.33 + 1.5, w - 2.5, 82);
    for (let i = 0; i < 70; i++) { g.fillStyle = r() < 0.5 ? 'rgba(130,95,60,.07)' : 'rgba(255,240,215,.07)'; g.fillRect(x + r() * w, k * 85.33 + r() * 80, 2 + r() * 14, 1 + r() * 3); }
    if (r() < 0.3) { g.fillStyle = 'rgba(120,80,45,.06)'; g.fillRect(x + 2, k * 85.33 + 60 + r() * 15, w - 4, 6 + r() * 10); } x += w; } }
  for (let i = 0; i < 26; i++) { const x = r() * 1024, y = r() * 512, rad = 60 + r() * 180, warm = r() < 0.6; for (const ox of [-1024, 0, 1024]) for (const oy of [-512, 0, 512]) {
    const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); gr.addColorStop(0, warm ? 'rgba(170,110,55,.10)' : 'rgba(255,238,205,.09)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, 2 * rad, 2 * rad); } }
  return tex(c, 1 / 4.8, 1 / 2.4);
}
function quarryTex() { // 1.2 m: four 0.3 m red quarry tiles round a buff square, the hall floor
  const r = rng(9), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#5b4a3c'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 0.85 + r() * 0.25, buff = (i + j) % 4 === 0; g.fillStyle = buff ? `rgb(${196 * v | 0},${172 * v | 0},${134 * v | 0})` : `rgb(${128 * v | 0},${92 * v | 0},${74 * v | 0})`; g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function terrazzoTex() { // 1 m of the Atlas counter fronts: big black, grey and white chips in a white matrix (Tipton photo)
  const r = rng(3), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#e6e4df'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) { const v = r(), x = r() * 256, y = r() * 256, s = 5 + r() * 16; g.fillStyle = v < 0.45 ? '#1c1c1c' : v < 0.7 ? '#6d6d6b' : v < 0.85 ? '#a9a7a2' : '#fbfbf8'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y + r() * s * 0.4); g.lineTo(x + s * (0.4 + r() * 0.6), y + s); g.lineTo(x - r() * s * 0.3, y + s * 0.7); g.fill(); }
  return tex(c, 1, 1);
}
function tileTex() { // 2.4 m: the Atlas floor, 0.6 x 1.2 m light grey porcelain in running bond, faint mottling
  const r = rng(41), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#a7a59f'; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 4; j++) for (let i = -1; i < 2; i++) { const x = i * 256 + (j % 2) * 128, y = j * 128, v = 0.95 + r() * 0.07; g.fillStyle = `rgb(${206 * v | 0},${204 * v | 0},${199 * v | 0})`; g.fillRect(x + 1.5, y + 1.5, 253, 125);
    for (let k = 0; k < 90; k++) { g.fillStyle = r() < 0.5 ? 'rgba(120,118,112,.08)' : 'rgba(255,255,252,.10)'; g.beginPath(); g.arc(x + 4 + r() * 248, y + 4 + r() * 120, 2 + r() * 9, 0, 7); g.fill(); } }
  return tex(c, 1 / 2.4, 1 / 2.4);
}
function carpetTex() { // 1 m repeat: deep red field, gold and navy lattice
  const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#5a1a1c'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#8c6a2c'; g.lineWidth = 5; g.beginPath(); g.moveTo(128, 8); g.lineTo(248, 128); g.lineTo(128, 248); g.lineTo(8, 128); g.closePath(); g.stroke();
  g.fillStyle = '#1f2a44'; g.beginPath(); g.arc(128, 128, 26, 0, 7); g.fill(); g.fillStyle = '#9c7a34'; for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256]]) { g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); }
  return tex(c, 1, 1);
}
// rug, lancet and flags: painted into the sign atlas below (perf: 3 fewer textures for the module; same drawing)
function paintRug(g) { // one oriental rug, 512 x 352
  const r = rng(21); g.fillStyle = '#6e2420'; g.fillRect(0, 0, 512, 352);
  g.fillStyle = '#1e2c4a'; g.fillRect(18, 18, 476, 316); g.fillStyle = '#7b2a22'; g.fillRect(40, 40, 432, 272); g.fillStyle = '#c9a463';
  for (let i = 0; i < 60; i++) { g.fillRect(24 + (i * 8) % 466, 24, 4, 10); g.fillRect(24 + (i * 8) % 466, 318, 4, 10); }
  g.save(); g.translate(256, 176); g.fillStyle = '#d0ad6a'; g.beginPath(); g.ellipse(0, 0, 110, 70, 0, 0, 7); g.fill(); g.fillStyle = '#1e2c4a'; g.beginPath(); g.ellipse(0, 0, 80, 48, 0, 0, 7); g.fill(); g.restore();
  for (let i = 0; i < 300; i++) { g.fillStyle = r() < 0.5 ? 'rgba(220,180,110,.25)' : 'rgba(20,20,40,.25)'; g.fillRect(44 + r() * 424, 44 + r() * 264, 3, 3); }
}
function oakTex() { // 1.2 x 1.2 m raised oak panels
  const r = rng(13), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#4a2f1c'; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 2) { g.fillStyle = `rgba(${90 + r() * 40 | 0},${58 + r() * 20 | 0},${32 + r() * 14 | 0},.5)`; g.fillRect(x, 0, 2, 256); }
  for (const [x, y] of [[16, 16], [136, 16], [16, 136], [136, 136]]) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y, 104, 104); g.fillStyle = 'rgba(120,80,45,.45)'; g.fillRect(x + 6, y + 6, 92, 92); g.fillStyle = 'rgba(255,220,170,.08)'; g.fillRect(x + 6, y + 6, 92, 3); }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function cofferTex() { // 2.25 m: cream ceiling panel (Great Hall photo) with a sunk deep red field, a gold fillet and a small rosette
  const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#d8c7a4'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#b89a5c'; g.fillRect(40, 40, 176, 176); g.fillStyle = '#7a2a22'; g.fillRect(46, 46, 164, 164);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(46, 46, 164, 8); g.fillRect(46, 46, 8, 164); g.fillStyle = '#c9a458'; for (let k = 0; k < 8; k++) { g.save(); g.translate(128, 128); g.rotate(k * Math.PI / 4); g.beginPath(); g.ellipse(0, -16, 6, 16, 0, 0, 7); g.fill(); g.restore(); }
  return tex(c, 1 / 2.25, 1 / 2.25);
}
function beamTex() { // painted beam: blue ground, gold stencil chevrons, red edge
  const c = cv(128, 256), g = c.getContext('2d'); g.fillStyle = '#d4c3a0'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#2a3d60'; g.fillRect(34, 0, 60, 256); g.fillStyle = '#7a2420'; g.fillRect(30, 0, 4, 256); g.fillRect(94, 0, 4, 256);
  g.fillStyle = '#c9a24c'; for (let y = 0; y < 256; y += 32) { g.beginPath(); g.moveTo(40, y + 6); g.lineTo(64, y + 20); g.lineTo(88, y + 6); g.lineTo(88, y + 14); g.lineTo(64, y + 28); g.lineTo(40, y + 14); g.fill(); }
  return tex(c, 1 / 0.4, 1 / 1.6);
}
function paintStained(g) { // one lancet, 128 x 384: leaded quarries with a crest roundel
  const r = rng(31); g.fillStyle = '#111'; g.fillRect(0, 0, 128, 384);
  const pal = ['#c9b56a', '#8fa06a', '#6c88a8', '#b8b090', '#a0703c', '#d8cfa0'];
  for (let y = 0; y < 384; y += 24) for (let x = (y / 24) % 2 ? -12 : 0; x < 128; x += 24) { g.fillStyle = pal[(r() * pal.length) | 0]; g.beginPath(); g.moveTo(x + 12, y + 1); g.lineTo(x + 23, y + 12); g.lineTo(x + 12, y + 23); g.lineTo(x + 1, y + 12); g.fill(); }
  g.fillStyle = '#7a1c1c'; g.beginPath(); g.arc(64, 160, 34, 0, 7); g.fill(); g.fillStyle = '#d4a940'; g.beginPath(); g.arc(64, 160, 22, 0, 7); g.fill(); g.fillStyle = '#111'; g.fillRect(60, 140, 8, 40);
}
// vendor sign atlas, 1024 x 912: 12 sign cells of 256 x 64 (4 x 3, y 0..192: lit channel letters on the black fascia), 4 menu
//   screens of 256 x 144 (y 192..336), two kitchen backsplash patterns (y 336..512, halves of the width), and below an 8 px
//   gutter the rug (0..512 x 520..872), the stained lancet (520..648 x 520..904) and the flags (656..912 x 520..840)
export const VENDORS = [
  ['SOL TORO', '#ff3b2a', '#121212'], ['AATISH', '#ffb43a', '#121212'], ['BBQ DISTRICT', '#f4ead6', '#121212'], ["CHEF BILL KIM'S", '#ff4a4a', '#121212'],
  ['PIZZA & PARM', '#ffe9b8', '#121212'], ['SUSHI BOSS', '#ffffff', '#121212'], ['ZEN', '#9fe0a8', '#121212'], ['FRESH FARE', '#7fdc6a', '#121212'], ['STARBUCKS', '#ffffff', '#00704a'],
  ['ATLAS FAMILY MARKETPLACE', '#f0c860', '#121212'], ['SOUTH BALLROOM', '#d6c49a', '#2a1c12'], ['MENU', '#e8e4da', '#1d1d1d'],
];
const AW = 1024, AH = 912, auv = (x0, y0, x1, y1) => { const u0 = x0 / AW, u1 = x1 / AW, v1 = 1 - y0 / AH, v0 = 1 - y1 / AH; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
const CELLS = [[0, 520, 512, 352, paintRug], [520, 520, 128, 384, paintStained], [656, 520, 256, 320, paintFlag]];
/** cell-local uvs (0..1, v up) -> atlas uvs, half a texel inside the cell */
const cellUV = ([x, y, w, h], uvs) => uvs.map(([u, v]) => [(x + 0.5 + u * (w - 1)) / AW, 1 - (y + h - 0.5 - v * (h - 1)) / AH]);
const [RUG, LANCET, FLAG] = CELLS;
function signTex() {
  const r = rng(61), c = cv(AW, AH), g = c.getContext('2d'); g.fillStyle = '#121212'; g.fillRect(0, 0, AW, AH);
  VENDORS.forEach(([s, fg, bg], i) => {
    const x = (i % 4) * 256, y = ((i / 4) | 0) * 64; g.fillStyle = bg; g.fillRect(x + 4, y + 4, 248, 56);
    if (i === 11) { g.fillStyle = fg; for (let k = 0; k < 6; k++) { g.fillRect(x + 16, y + 10 + k * 8, 120 - (k % 3) * 20, 3); g.fillRect(x + 180, y + 10 + k * 8, 50, 3); } return; }
    const serif = i >= 9; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 44; const font = () => (g.font = serif ? `bold ${fs}px Georgia, serif` : `900 ${fs}px Helvetica, Arial, sans-serif`); font();
    while (g.measureText(s).width > 226 && fs > 14) { fs -= 2; font(); } g.shadowColor = fg; g.shadowBlur = serif ? 0 : 6; g.fillText(s, x + 128, y + 34); g.shadowBlur = 0;
  });
  for (let j = 0; j < 4; j++) { // menu screens: a brand header, a dish photo, item rows with prices
    const x = j * 256, y = 192, [, fg] = VENDORS[[0, 1, 4, 5][j]]; g.fillStyle = '#0e1114'; g.fillRect(x + 3, y + 3, 250, 138); g.fillStyle = fg; g.fillRect(x + 3, y + 3, 250, 20);
    g.fillStyle = '#111'; g.font = '900 14px Helvetica, Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(VENDORS[[0, 1, 4, 5][j]][0], x + 10, y + 13);
    const ph = j % 2 === 0; if (ph) { const gr = g.createRadialGradient(x + 70, y + 82, 4, x + 70, y + 82, 50); gr.addColorStop(0, '#f2e2b8'); gr.addColorStop(0.55, ['#c8502a', '#d89a2a', '#b83a26', '#e8e0d0'][j]); gr.addColorStop(0.62, '#f4f2ee'); gr.addColorStop(1, '#2a2622'); g.fillStyle = gr; g.fillRect(x + 8, y + 28, 124, 108);
      for (let k = 0; k < 14; k++) { g.fillStyle = ['#5a8a3a', '#e84a3a', '#f0d070', '#7a3a1a'][k % 4]; g.beginPath(); g.arc(x + 48 + r() * 44, y + 62 + r() * 40, 3 + r() * 5, 0, 7); g.fill(); } }
    for (let k = 0; k < 7; k++) { const tx = x + (ph ? 142 : 12), ty = y + 34 + k * 15; g.fillStyle = '#e8e6e0'; g.fillRect(tx, ty, (ph ? 60 : 150) + r() * 30, 4); g.fillStyle = '#9a988f'; g.fillRect(tx, ty + 6, (ph ? 40 : 110) + r() * 20, 2); g.fillStyle = fg; g.fillRect(x + 222, ty, 24, 4); }
  }
  // backsplash A: rust-orange interlocking arcs on white (Sol Toro); B: green and white glazed brick tile
  g.save(); g.beginPath(); g.rect(0, 336, 512, 176); g.clip(); g.fillStyle = '#f3efe8'; g.fillRect(0, 336, 512, 176); g.strokeStyle = '#b94e26'; g.lineWidth = 4.5;
  for (let row = 0; row < 5; row++) for (let k = 0; k < 4; k++) { const by = 336 + row * 40 + k * 9 + 4, ph = row % 2 ? Math.PI : 0; g.beginPath(); for (let x = 0; x <= 512; x += 4) { const y = by + 9 * Math.sin((x / 64) * 2 * Math.PI + ph); if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
  g.restore();
  for (let ty = 336, row = 0; ty < 512; ty += 22, row++) for (let tx = 512 - (row % 2) * 22; tx < 1024; tx += 44) { const v = 0.85 + r() * 0.25, gn = r() < 0.55; g.fillStyle = gn ? `rgb(${40 * v | 0},${120 * v | 0},${82 * v | 0})` : `rgb(${236 * v | 0},${236 * v | 0},${228 * v | 0})`; g.fillRect(Math.max(512, tx + 1.5), ty + 1.5, Math.min(1024, tx + 42.5) - Math.max(512, tx + 1.5), 19); }
  for (const [x, y, w, h, f] of CELLS) { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(g); g.restore(); }
  const t = tex(c); t.wrapS = t.wrapT = 1001; t.anisotropy = 4; return t;
}
export const signUV = (i) => auv((i % 4) * 256 + 6, ((i / 4) | 0) * 64 + 6, (i % 4) * 256 + 250, ((i / 4) | 0) * 64 + 58);
const screenUV = (j) => auv(j * 256 + 3, 195, j * 256 + 253, 333);
const splashUV = (j) => auv(j * 512 + 4, 340, j * 512 + 508, 508);
function paintFlag(g) { // 256 x 320: US (top half), Indiana (bottom half)
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f4f4f4' : '#b22234'; g.fillRect(0, i * 160 / 13, 256, 160 / 13 + 1); }
  g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, 104, 86); g.fillStyle = '#fff'; for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) g.fillRect(6 + k * 17 + (r % 2 ? 8 : 0), 5 + r * 9, 3, 3);
  g.fillStyle = '#002f87'; g.fillRect(0, 160, 256, 160); g.fillStyle = '#d4a017'; g.fillRect(122, 220, 12, 60); g.beginPath(); g.moveTo(128, 190); g.lineTo(138, 218); g.lineTo(118, 218); g.fill();
  for (let k = 0; k < 13; k++) { const a = Math.PI * (1.05 + k * 0.9 / 12); g.fillRect(128 + Math.cos(a) * 70 - 3, 245 + Math.sin(a) * 60 - 3, 6, 6); }
}
function brickTex() { const r = rng(17), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#9c968c'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 16; y++) for (let x = -1; x < 5; x++) { const v = 0.8 + r() * 0.3; g.fillStyle = `rgb(${140 * v | 0},${70 * v | 0},${52 * v | 0})`; g.fillRect(x * 64 + (y % 2 ? 32 : 0) + 2, y * 16 + 2, 60, 12); } return tex(c, 1 / 1.3, 1 / 1.3); }

// world: each canvas painted once (the warm list below paints them one per slice while the camera approaches)
const TEXW = [ashlarTex, quarryTex, terrazzoTex, tileTex, carpetTex, oakTex, cofferTex, beamTex, brickTex, signTex];
const TEXC = new Map(), tx = (f) => { if (!TEXC.has(f)) TEXC.set(f, f()); return TEXC.get(f); };
/** materials, keyed for the kit (only called in build() or its warm-up) */
function materials() {
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const glow = (color, map, k = 1) => std({ color: 0x000000, emissive: color, emissiveIntensity: k, emissiveMap: map || null, roughness: 0.9 });
  const glass = std({ color: 0xcfe0e6, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }); glass.userData.clearGlass = true;
  const M = {
    ashlar: std({ map: tx(ashlarTex), roughness: 0.85, emissive: 0x1a0f05 }), quarry: std({ map: tx(quarryTex), roughness: 0.6 }), terrazzo: std({ map: tx(terrazzoTex), roughness: 0.3 }),
    tile: std({ map: tx(tileTex), roughness: 0.2 }),
    carpet: std({ map: tx(carpetTex), roughness: 1 }), rug: std({ map: tx(signTex), roughness: 1 }), oak: std({ map: tx(oakTex), roughness: 0.55 }),
    plaster: std({ color: 0xecd9b6, roughness: 0.95 }), coffer: std({ map: tx(cofferTex), roughness: 0.8 }), beam: std({ map: tx(beamTex), roughness: 0.75 }),
    timber: std({ color: 0x3b2716, roughness: 0.7 }), iron: std({ color: 0x1d1b19, roughness: 0.55, metalness: 0.6 }), brass: std({ color: 0xa7843f, roughness: 0.35, metalness: 0.8 }),
    bronze: std({ color: 0x5a4128, roughness: 0.45, metalness: 0.7 }), marble: std({ color: 0xe9e6df, roughness: 0.3 }), model: std({ color: 0xffffff, roughness: 0.8, vertexColors: true }),
    black: std({ color: 0x141414, roughness: 0.9 }), duct: std({ color: 0x2c2c2d, roughness: 0.55, metalness: 0.4 }), concrete: std({ color: 0xaaa397, roughness: 0.9 }),
    fabric: std({ color: 0x6b4a32, roughness: 0.95 }), leather: std({ color: 0x4a2418, roughness: 0.6 }), wood: std({ color: 0x9a6a3c, roughness: 0.5 }), dark: std({ color: 0x2a2622, roughness: 0.7 }),
    chair: std({ color: 0x24211e, roughness: 0.6 }), velvet: std({ color: 0x6a1220, roughness: 0.9 }), flags: std({ map: tx(signTex), roughness: 0.9 }), brick: std({ map: tx(brickTex), roughness: 0.95 }),
    steel: std({ color: 0x6d5a3a, roughness: 0.35, metalness: 0.8 }), glass, books: std({ vertexColors: true, roughness: 0.85 }),
    light: glow(0xfff2dc, null, 1.5), candle: glow(0xffb45a, null, 3.2), led: glow(0xf8f6f2, null, 2.4),
    day: glow(0xdfe9f2, null, 1), stained: glow(0xffffff, tx(signTex), 0.8), signs: glow(0xffffff, tx(signTex), 1.0), ember: glow(0xff6a2a, null, 0.6),
  };
  M.signs.color.set(0x222222); M.signs.map = M.signs.emissiveMap; // lit channel letters and menu screens
  M.splash = std({ map: M.signs.map, roughness: 0.3, emissive: 0xffffff, emissiveMap: M.signs.map, emissiveIntensity: 0.22 }); // glazed backsplash under kitchen light
  for (const [k, m] of Object.entries(M)) m.name = 'pmu_' + k;
  return M;
}
/** daylight panes and stained glass follow the time of day (noon ~1, sunset warm ~0.6, night ~0.03) */
function todPump(M) {
  let last = '';
  return () => {
    const t = currentTod(); if (t === last) return; last = t;
    const day = t === 'night' ? 0.03 : t === 'sunset' ? 0.6 : t === 'overcast' ? 0.7 : t === 'morning' ? 0.85 : 1;
    M.day.emissive.set(t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : 0xdfe9f2); M.day.emissiveIntensity = day;
    M.stained.emissiveIntensity = Math.max(0.03, 0.8 * day);
  };
}

// ---------------------------------------------------------------- the plan (runs twice: dry kit now, meshOnly kit in build)
function* plan(K) { // world: a generator (yields between sections), so the mesh pass is built ~6 ms a frame
  const r = rng(77), PI = Math.PI;
  const B = (k, c = false) => K.buf(k, c);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const bx = (k, x0, y0, z0, x1, y1, z1, col) => K.box(B(k, !!col), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const solid = (x0, z0, x1, z1, y0, y1, o = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);
  const sbx = (k, x0, y0, z0, x1, y1, z1, o) => { bx(k, x0, y0, z0, x1, y1, z1); solid(x0, z0, x1, z1, y0, y1, o); };
  const hplane = (k, x0, z0, x1, z1, y, down) => qn(B(k), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const P = (ax, u, y, c) => (ax === 'x' ? [u, y, c] : [c, y, u]);
  const N = (ax, s) => (ax === 'x' ? [0, 0, s] : [s, 0, 0]);
  const U3 = (ax, s) => (ax === 'x' ? [s, 0, 0] : [0, 0, s]);
  const rectAt = (ax, u0, u1, c0, c1) => (ax === 'x' ? [u0, c0, u1, c1] : [c0, u0, c1, u1]);
  const vquad = (k, ax, c, u0, u1, y0, y1, s, uvs) => qn(B(k), P(ax, u0, y0, c), P(ax, u1, y0, c), P(ax, u1, y1, c), P(ax, u0, y1, c), N(ax, s), uvs || [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]);
  const nav = (ax, um, c, w) => { const a = P(ax, um, 0, c - 1.4), b = P(ax, um, 0, c + 1.4); K.navOpen.push([a[0], a[2], b[0], b[2], w]); };

  // ---- wall with arched / square openings along an axis: ax 'x' (runs along x, thickness z c0..c1) or 'z'
  //      ops: { u0, u1, y0, sp (spring / head), cr (crown; none = square head), fill: 'doors' | 'balus' | 'day' }, fc (fill plane; default mid-wall)
  const NS = 12;
  const head = (op, u) => { if (op.cr === undefined) return op.sp; const s = Math.min(1, Math.abs((2 * (u - op.u0)) / (op.u1 - op.u0) - 1)); return op.sp + (op.cr - op.sp) * (0.5 * Math.sqrt(1 - s * s) + 0.5 * (1 - s)); };
  function archWall(w) {
    const { ax, c0, c1, a0, a1, y0, y1 } = w, ops = (w.ops || []).slice().sort((p, q) => p.y0 - q.y0), cm = (c0 + c1) / 2, rev = w.rev || 'ashlar';
    const us = new Set([a0, a1]);
    for (const op of ops) for (let i = 0; i <= (op.cr === undefined ? 1 : NS); i++) us.add(op.u0 + ((op.u1 - op.u0) * i) / (op.cr === undefined ? 1 : NS));
    const ul = [...us].filter((u) => u >= a0 - 1e-6 && u <= a1 + 1e-6).sort((p, q) => p - q);
    for (let i = 0; i + 1 < ul.length; i++) {
      const ua = ul[i], ub = ul[i + 1], um = (ua + ub) / 2; if (ub - ua < 1e-4) continue;
      let ca = y0, cb = y0;
      const seg = (ta, tb) => { if (ta - ca < 1e-3 && tb - cb < 1e-3) return; for (const [c, s, k] of [[c1, 1, w.mPos], [c0, -1, w.mNeg]]) if (k) qn(B(k), P(ax, ua, ca, c), P(ax, ub, cb, c), P(ax, ub, tb, c), P(ax, ua, ta, c), N(ax, s), [[ua, ca], [ub, cb], [ub, tb], [ua, ta]]); };
      for (const op of ops.filter((o) => um > o.u0 && um < o.u1)) { seg(op.y0, op.y0); ca = head(op, ua); cb = head(op, ub); }
      seg(y1, y1);
    }
    for (const op of ops) {
      const n = op.cr === undefined ? 1 : NS, hs = op.sp;
      for (const [u, s] of [[op.u0, 1], [op.u1, -1]]) qn(B(rev), P(ax, u, op.y0, c0), P(ax, u, op.y0, c1), P(ax, u, hs, c1), P(ax, u, hs, c0), U3(ax, s), [[c0, op.y0], [c1, op.y0], [c1, hs], [c0, hs]]);
      for (let i = 0; i < n; i++) {
        const ua = op.u0 + ((op.u1 - op.u0) * i) / n, ub = op.u0 + ((op.u1 - op.u0) * (i + 1)) / n, ha = head(op, ua), hb = head(op, ub);
        const L = Math.hypot(ub - ua, hb - ha) || 1, nu = (hb - ha) / L, ny = -(ub - ua) / L;
        qn(B(rev), P(ax, ua, ha, c0), P(ax, ub, hb, c0), P(ax, ub, hb, c1), P(ax, ua, ha, c1), ax === 'x' ? [nu, ny, 0] : [0, ny, nu]);
        if (op.fill === 'doors' || op.fill === 'day') { const k = op.fill === 'doors' ? 'oak' : 'day', fc = op.fc ?? cm; qn(B(k), P(ax, ua, op.y0, fc), P(ax, ub, op.y0, fc), P(ax, ub, hb, fc), P(ax, ua, ha, fc), N(ax, 1), [[ua, op.y0], [ub, op.y0], [ub, hb], [ua, ha]]); }
      }
      if (op.y0 > y0 + 0.01) qn(B(rev), P(ax, op.u0, op.y0, c0), P(ax, op.u1, op.y0, c0), P(ax, op.u1, op.y0, c1), P(ax, op.u0, op.y0, c1), [0, 1, 0]);
      const um = (op.u0 + op.u1) / 2, wd = op.u1 - op.u0;
      if (op.fill === 'day') { // iron glazing bars: mullions and a transom
        const nm = Math.max(1, Math.round(wd / 0.9)); for (let k = 1; k < nm; k++) { const u = op.u0 + (wd * k) / nm, p = P(ax, u, 0, op.fc ?? cm); bx('iron', p[0] - 0.03, op.y0, p[2] - 0.03, p[0] + 0.03, head(op, u), p[2] + 0.03); }
        const ty = op.y0 + (op.sp - op.y0) * 0.72, pa = P(ax, op.u0, ty, op.fc ?? cm), pb = P(ax, op.u1, ty, op.fc ?? cm); bx('iron', Math.min(pa[0], pb[0]) - 0.03, ty - 0.03, Math.min(pa[2], pb[2]) - 0.03, Math.max(pa[0], pb[0]) + 0.03, ty + 0.03, Math.max(pa[2], pb[2]) + 0.03);
      } else if (op.fill === 'doors') { // a pair of closed oak leaves: rails, a centre stile, brass pulls, both faces
        for (const s of [-1, 1]) { const c = s > 0 ? c1 - 0.02 : c0 + 0.02;
          for (const y of [op.y0 + 0.15, op.y0 + 1.1, op.sp - 0.1]) { const pa = P(ax, op.u0, y, c), pb = P(ax, op.u1, y, c); bx('timber', Math.min(pa[0], pb[0]), y - 0.05, Math.min(pa[2], pb[2]) - 0.03, Math.max(pa[0], pb[0]), y + 0.05, Math.max(pa[2], pb[2]) + 0.03); }
          const pm = P(ax, um, 0, c); bx('timber', pm[0] - 0.05, op.y0, pm[2] - 0.05, pm[0] + 0.05, op.sp, pm[2] + 0.05);
          for (const du of [-0.12, 0.12]) { const p = P(ax, um + du, 0, c + s * 0.04); bx('brass', p[0] - 0.02, op.y0 + 1.0, p[2] - 0.02, p[0] + 0.02, op.y0 + 1.35, p[2] + 0.02); } }
      } else if (op.fill === 'balus') balus(ax, cm, op.u0, op.u1, op.y0, c1 - c0, false);
      else if (op.y0 <= y0 + 0.01) nav(ax, um, cm, Math.max(1.2, wd - 0.2));
    }
    if (w.collide === false) return;
    const cuts = [...new Set([a0, a1, ...ops.flatMap((o) => [o.u0, o.u1])])].sort((p, q) => p - q);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const ua = cuts[i], ub = cuts[i + 1], um = (ua + ub) / 2, R = rectAt(ax, ua, ub, c0, c1); let cur = y0;
      for (const op of ops.filter((o) => um > o.u0 && um < o.u1)) {
        if (op.y0 > cur + 0.01) solid(R[0], R[1], R[2], R[3], cur, op.y0, { surface: 'stone', noNav: cur > y0 + 0.01 });
        if (op.fill === 'doors' || op.fill === 'day') solid(R[0], R[1], R[2], R[3], op.y0, op.sp, { noNav: op.y0 > y0 + 0.01 });
        cur = op.sp;
      }
      if (y1 > cur + 0.01) solid(R[0], R[1], R[2], R[3], cur, y1, { surface: 'stone', noNav: cur > y0 + 0.01 });
    }
  }
  // stone balustrade along an axis at c (centre), u0..u1, base y0, depth d (rail 1.0 high, balusters every 0.24 m)
  function balus(ax, c, u0, u1, y0, d = 0.3, collide = true) {
    const R = (ua, ub, ya, yb, dd) => { const a = P(ax, ua, ya, c - dd / 2), b = P(ax, ub, yb, c + dd / 2); bx('ashlar', Math.min(a[0], b[0]), ya, Math.min(a[2], b[2]), Math.max(a[0], b[0]), yb, Math.max(a[2], b[2])); };
    R(u0, u1, y0, y0 + 0.14, d); R(u0, u1, y0 + 0.88, y0 + 1.02, d + 0.06);
    const n = Math.max(2, Math.round((u1 - u0) / 0.24));
    for (let i = 0; i < n; i++) { const u = u0 + ((u1 - u0) * (i + 0.5)) / n; R(u - 0.045, u + 0.045, y0 + 0.14, y0 + 0.88, 0.09); R(u - 0.07, u + 0.07, y0 + 0.4, y0 + 0.6, 0.14); }
    if (collide) { const q = rectAt(ax, u0, u1, c - d / 2, c + d / 2); solid(q[0], q[1], q[2], q[3], y0, y0 + 1.02, { surface: 'stone' }); }
  }
  // oak wainscot along a wall face: ax, face plane c, normal sign s (into the room), spans minus gaps
  function wains(ax, c, s, u0, u1, gaps = [], y0 = F, y1 = F + 1.25) {
    const cuts = [u0, u1, ...gaps.flat()].filter((u) => u >= u0 && u <= u1).sort((p, q) => p - q);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const ua = cuts[i], ub = cuts[i + 1], um = (ua + ub) / 2; if (ub - ua < 0.05 || gaps.some(([g0, g1]) => um > g0 && um < g1)) continue;
      const a = P(ax, ua, 0, c), b = P(ax, ub, 0, c + s * 0.03), e = P(ax, ub, 0, c + s * 0.06);
      bx('oak', Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2]));
      bx('timber', Math.min(a[0], e[0]), y1, Math.min(a[2], e[2]), Math.max(a[0], e[0]), y1 + 0.07, Math.max(a[2], e[2]));
      bx('timber', Math.min(a[0], e[0]), y0, Math.min(a[2], e[2]), Math.max(a[0], e[0]), y0 + 0.15, Math.max(a[2], e[2]));
    }
  }
  // furniture at any floor level (the kit's furniture sits on its y 0)
  function table(x, z, y, o = {}) {
    const w = o.w ?? 1.2, d = o.d ?? 0.8, ry = o.yaw ?? 0;
    K.box(B(o.mat ?? 'wood'), x, y + 0.74, z, w, 0.05, d, ry);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const c = Math.cos(ry), s = Math.sin(ry), lx = sx * (w / 2 - 0.07), lz = sz * (d / 2 - 0.07); K.box(B('chair'), x + lx * c + lz * s, y + 0.36, z - lx * s + lz * c, 0.05, 0.72, 0.05); }
    if (o.chairs !== false) for (const sz of [-1, 1]) for (const sx of w > 1 ? [-0.3, 0.3] : [0]) {
      const c = Math.cos(ry), s = Math.sin(ry), lx = sx * w, lz = sz * (d / 2 + 0.32), cx = x + lx * c + lz * s, cz = z - lx * s + lz * c, bl = sz * (d / 2 + 0.52), bxx = x + lx * c + bl * s, bzz = z - lx * s + bl * c;
      K.box(B('chair'), cx, y + 0.45, cz, 0.44, 0.05, 0.42, ry); K.box(B('chair'), bxx, y + 0.72, bzz, 0.44, 0.5, 0.04, ry); K.box(B('chair'), cx, y + 0.22, cz, 0.36, 0.44, 0.04, ry);
    }
    const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2, hd = d / 2;
    K.collide([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]), y, y + 0.76, { surface: 'wood' });
  }
  // n-sided cylinder from a to b (radius rad), capped both ends
  function cyl(k, a, b, rad, n = 8) {
    const d = sub(b, a), L = Math.hypot(...d); if (L < 1e-4) return; const u = d.map((v) => v / L);
    let e1 = crs(u, Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]); const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1); const e2 = crs(u, e1), Bk = B(k);
    const at = (o, t) => { const cs = Math.cos(t) * rad, sn = Math.sin(t) * rad; return [o[0] + e1[0] * cs + e2[0] * sn, o[1] + e1[1] * cs + e2[1] * sn, o[2] + e1[2] * cs + e2[2] * sn]; };
    for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2, nr = [e1[0] * Math.cos(tm) + e2[0] * Math.sin(tm), e1[1] * Math.cos(tm) + e2[1] * Math.sin(tm), e1[2] * Math.cos(tm) + e2[2] * Math.sin(tm)];
      qn(Bk, at(a, t0), at(a, t1), at(b, t1), at(b, t0), nr); qn(Bk, a, at(a, t0), at(a, t1), a, u.map((v) => -v)); qn(Bk, b, at(b, t0), at(b, t1), b, u); }
  }
  // upholstered sofa: plinth on short legs, loose seat and back cushions, rolled arms and a rolled back rail
  function sofa(x, z, y, len, ry, k = 'leather') {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], P3 = (u, yy, v) => { const q = at(u, v); return [q[0], y + yy, q[1]]; };
    const B3 = (kk, u, yy, v, w, h, d) => { const q = at(u, v); K.box(B(kk), q[0], y + yy, q[1], w, h, d, ry); };
    const hl = len / 2, inner = len - 0.4, n = Math.max(1, Math.round(inner / 0.62)), cw = inner / n;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B3('timber', u * (hl - 0.08), 0.045, v * 0.36, 0.06, 0.09, 0.06);
    B3(k, 0, 0.21, 0.02, len - 0.04, 0.24, 0.82); // plinth
    B3(k, 0, 0.56, -0.35, len - 0.3, 0.46, 0.16); // back frame
    for (let i = 0; i < n; i++) { const u = -inner / 2 + cw * (i + 0.5); B3(k, u, 0.4, 0.08, cw - 0.03, 0.14, 0.62); B3(k, u, 0.62, -0.215, cw - 0.04, 0.38, 0.13); }
    for (const sg of [-1, 1]) { const u = sg * (hl - 0.1); B3(k, u, 0.42, 0.0, 0.2, 0.18, 0.84); cyl(k, P3(u, 0.6, -0.43), P3(u, 0.6, 0.43), 0.115); }
    cyl(k, P3(-hl + 0.12, 0.8, -0.36), P3(hl - 0.12, 0.8, -0.36), 0.1);
    K.collide([[-hl, -0.45], [hl, -0.45], [hl, 0.45], [-hl, 0.45]].map(([u, v]) => at(u, v)), y, y + 0.85, { surface: 'wood' });
  }
  // Atlas cafe furniture: ladder-back bronze chair with a black seat; square (w) or long (w x d) pedestal tables in honey oak
  function chair(x, z, y, ry) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], B3 = (kk, u, yy, v, w, h, d) => { const q = at(u, v); K.box(B(kk), q[0], y + yy, q[1], w, h, d, ry); };
    B3('chair', 0, 0.46, 0, 0.44, 0.05, 0.42);
    for (const [u, v] of [[-0.19, -0.18], [0.19, -0.18]]) B3('steel', u, 0.22, v, 0.03, 0.44, 0.03);
    for (const u of [-0.19, 0.19]) B3('steel', u, 0.47, 0.19, 0.03, 0.94, 0.03);
    for (const yy of [0.66, 0.78, 0.9]) B3('steel', 0, yy, 0.19, 0.38, 0.05, 0.02);
  }
  function cafe(x, z, y, o = {}) {
    const w = o.w ?? 0.8, d = o.d ?? 0.8, ry = o.yaw ?? 0, c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    K.box(B('wood'), x, y + 0.73, z, w, 0.04, d, ry);
    for (const u of w > 1.2 ? [-w / 2 + 0.4, w / 2 - 0.4] : [0]) { const q = at(u, 0); K.box(B('black'), q[0], y + 0.36, q[1], 0.07, 0.7, 0.07, ry); K.box(B('black'), q[0], y + 0.015, q[1], 0.5, 0.03, 0.5, ry); }
    const per = o.per ?? (w > 1.2 ? 2 : 1);
    for (let i = 0; i < per; i++) for (const sv of o.sides ?? [-1, 1]) { const u = -w / 2 + (w / per) * (i + 0.5), q = at(u, sv * (d / 2 + 0.3)); chair(q[0], q[1], y, ry + (sv < 0 ? PI : 0)); }
    K.collide([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => at(u, v)), y, y + 0.76, { surface: 'wood' });
  }
  function rug(x, z, y, w, d) { qn(B('rug'), [x - w / 2, y + 0.012, z - d / 2], [x + w / 2, y + 0.012, z - d / 2], [x + w / 2, y + 0.012, z + d / 2], [x - w / 2, y + 0.012, z + d / 2], [0, 1, 0], cellUV(RUG, [[0, 0], [1, 0], [1, 1], [0, 1]])); }
  function lounge(x, z, y, ry = 0) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    rug(x, z, y, 4.2, 3.4);
    let p = at(0, -1.25); sofa(p[0], p[1], y, 2.3, ry);
    p = at(-1.55, 0.1); sofa(p[0], p[1], y, 1.0, ry + PI / 2, 'fabric'); p = at(1.55, 0.1); sofa(p[0], p[1], y, 1.0, ry - PI / 2, 'fabric');
    p = at(0, 0.1); K.box(B('wood'), p[0], y + 0.42, p[1], 1.2, 0.05, 0.65, ry); K.box(B('wood'), p[0], y + 0.2, p[1], 1.0, 0.4, 0.45, ry);
    p = at(-1.5, -1.25); K.lamp(p[0], p[1], { y, h: 1.55, mat: 'bronze', lightMat: 'light' }); K.box(B('wood'), p[0], y + 0.3, p[1], 0.5, 0.6, 0.5, ry);
  }
  function uvQuad(k, uv, ax, c, s, u0, u1, y0, y1) { qn(B(k), P(ax, u0, y0, c), P(ax, u1, y0, c), P(ax, u1, y1, c), P(ax, u0, y1, c), N(ax, s), s * (ax === 'x' ? 1 : -1) > 0 ? uv : [uv[1], uv[0], uv[3], uv[2]]); }
  function sign(i, ax, c, s, u0, u1, y0, y1) { uvQuad('signs', signUV(i), ax, c, s, u0, u1, y0, y1); }

  // ================================================================ Great Hall (official floor-1 plan: x 244.15..257.65, z 287.4..300.0, floor 1.0, ceiling 11.6)
  //   north: the three-bay arcade to the main corridor, the gallery openings over it; west: three arches open to the East Main Lounge;
  //   east: two oak doorways and the glazed south-east bay; south: the deep passage through the tower wall to the front door
  const HX0 = 244.15, HX1 = 257.65, HZ0 = 287.4, HZ1 = 300.0, CY4 = 4.2, YC = 7.2; // YC: the main lounges' ceiling
  const ARC = [[244.8, 247.4], [248.7, 253.3], [254.6, 257.2]], WARC = [[287.8, 291.5], [292.3, 296.0], [296.8, 299.6]];
  K.slab({ x0: HX0, z0: HZ0, x1: HX1, z1: 301.15 }, F, { thick: 0.45, mat: 'quarry', soffit: 'plaster', edge: 'ashlar' });
  sbx('ashlar', 249.975, 0.55, 301.1, 251.925, F, 301.6, { noNav: true }); // threshold
  archWall({ ax: 'x', c0: 286.4, c1: HZ0, a0: 243.5, a1: HX1, y0: F, y1: 12.9, mPos: 'ashlar', mNeg: 'ashlar', ops: ARC.flatMap(([u0, u1], i) => [
    { u0, u1, y0: F, sp: i === 1 ? 4.6 : 4.0, cr: i === 1 ? 5.5 : 4.9 }, { u0, u1, y0: 5.6, sp: 8.4, cr: i === 1 ? 9.6 : 9.2, fill: 'balus' }]) });
  for (const [u0, u1] of ARC) solid(u0, 286.4, u1, HZ0, 5.6, 6.62, { surface: 'stone', noNav: true }); // the gallery balustrades in the upper openings hold
  for (const x of [247.4, 248.7, 253.3, 254.6]) for (const z of [HZ0 + 0.02, 286.38]) bx('ashlar', x - 0.12, F, z - 0.05, x + 0.12, F + 0.5, z + 0.05); // pier bases
  bx('ashlar', HX0, 5.45, HZ0, HX1, 5.6, HZ0 + 0.15); // string course under the gallery openings
  yield; // split the section: keep each build slice under 8 ms
  archWall({ ax: 'z', c0: 243.5, c1: HX0, a0: HZ0, a1: HZ1, y0: F, y1: 11.7, mPos: 'ashlar', mNeg: 'plaster', ops: WARC.map(([u0, u1]) => ({ u0, u1, y0: F, sp: 4.0, cr: 4.9 })) });
  vquad('plaster', 'z', 243.5, HZ1, 301.0, F, YC, -1); // the south passage wall's end seen from the lounge
  archWall({ ax: 'z', c0: HX1, c1: 257.95, a0: HZ0, a1: HZ1, y0: F, y1: 11.7, mNeg: 'ashlar', ops: [
    { u0: 288.8, u1: 290.6, y0: F, sp: 3.4, cr: 4.1, fill: 'doors' }, { u0: 293.1, u1: 294.9, y0: F, sp: 3.4, cr: 4.1, fill: 'doors' }, { u0: 297.0, u1: 299.6, y0: F + 0.6, sp: 6.0, cr: 6.8, fill: 'day' }] });
  archWall({ ax: 'x', c0: HZ1, c1: 301.15, a0: 243.5, a1: HX1, y0: F, y1: 11.7, mNeg: 'ashlar', ops: [{ u0: 248.5, u1: 253.4, y0: F, sp: 3.6, cr: 4.4 }, { u0: 249.15, u1: 252.75, y0: 7.45, sp: 9.3, fill: 'day' }] });
  archWall({ ax: 'x', c0: 301.15, c1: 301.45, a0: 248.5, a1: 253.4, y0: F, y1: 4.5, mPos: 'ashlar', mNeg: 'ashlar', ops: [{ u0: 249.975, u1: 251.925, y0: F, sp: 3.34 }] });
  yield;
  // coffered ceiling, painted beams, cornice
  hplane('coffer', HX0, HZ0, HX1, HZ1, 11.6, true);
  for (const x of [246.4, 248.65, 250.9, 253.15, 255.4]) bx('beam', x - 0.18, 11.05, HZ0, x + 0.18, 11.6, HZ1);
  for (const z of [289.92, 292.44, 294.96, 297.48]) bx('timber', HX0, 11.2, z - 0.12, HX1, 11.6, z + 0.12);
  for (const [x0, z0, x1, z1] of [[HX0, HZ0, HX1, HZ0 + 0.35], [HX0, HZ1 - 0.35, HX1, HZ1], [HX0, HZ0, HX0 + 0.35, HZ1], [HX1 - 0.35, HZ0, HX1, HZ1]]) bx('ashlar', x0, 10.95, z0, x1, 11.6, z1);
  yield;
  // stained lancets high in the side walls (blind, lit by the time of day)
  for (const [xf, s] of [[HX0, 1], [HX1, -1]]) for (const zc of [289.4, 292.4, 295.4, 298.4]) {
    const x = xf + s * 0.02, z0 = zc - 0.5, z1 = zc + 0.5;
    qn(B('stained'), [x, 7.8, z0], [x, 7.8, z1], [x, 9.9, z1], [x, 9.9, z0], [s, 0, 0], cellUV(LANCET, [[0, 0], [1, 0], [1, 0.84], [0, 0.84]]));
    qn(B('stained'), [x, 9.9, z0], [x, 9.9, z1], [x, 10.3, zc], [x, 10.3, zc], [s, 0, 0], cellUV(LANCET, [[0, 0.84], [1, 0.84], [0.5, 1], [0.5, 1]]));
    const xo = xf + s * 0.09, xa = Math.min(xf, xo), xb = Math.max(xf, xo);
    bx('ashlar', xa, 7.65, z0 - 0.15, xb, 10.1, z0); bx('ashlar', xa, 7.65, z1, xb, 10.1, z1 + 0.15); bx('ashlar', xa - 0.04, 7.62, z0 - 0.2, xb + 0.04, 7.8, z1 + 0.2);
    for (let k = 0; k < 6; k++) { const t0 = k / 6, t1 = (k + 1) / 6, za = z0 - 0.15 + (zc - z0 + 0.15) * t0, zb2 = z0 - 0.15 + (zc - z0 + 0.15) * t1; bx('ashlar', xa, 9.9 + 0.55 * t0 - 0.06, Math.min(za, zb2), xb, 9.9 + 0.55 * t1 + 0.06, Math.max(za, zb2) + 0.02); bx('ashlar', xa, 9.9 + 0.55 * t0 - 0.06, 2 * zc - Math.max(za, zb2) - 0.02, xb, 9.9 + 0.55 * t1 + 0.06, 2 * zc - Math.min(za, zb2)); }
  }
  yield;
  // entrance passage (plan: the vestibule behind the front door): timber boarding over the arch springing, oak benches on its sides
  hplane('timber', 248.5, HZ1, 253.4, 301.15, 3.58, true);
  for (const x of [248.55, 252.95]) sbx('oak', x, F, 300.25, x + 0.4, F + 0.45, 300.95, { surface: 'wood' });
  yield;
  // chandeliers: two-tier wrought-iron rings, straps, candles, chain to the ceiling
  function chandelier(x, y, z, R, lit) {
    const I = B('brass'), ring = (rad, yy, n = 16) => { for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI; K.beam(I, [x + Math.sin(a0) * rad, yy, z + Math.cos(a0) * rad], [x + Math.sin(a1) * rad, yy, z + Math.cos(a1) * rad], 0.05); } };
    ring(R, y); ring(R * 0.62, y + 0.75, 12); ring(R * 0.25, y + 1.45, 8);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI, s = Math.sin(a), c = Math.cos(a), f = [x, y - 0.55, z];
      K.beam(I, f, [x + s * R, y, z + c * R], 0.04); K.beam(I, [x + s * R, y, z + c * R], [x + s * R * 0.62, y + 0.75, z + c * R * 0.62], 0.035); K.beam(I, [x + s * R * 0.62, y + 0.75, z + c * R * 0.62], [x + s * R * 0.25, y + 1.45, z + c * R * 0.25], 0.03); }
    bx('brass', x - 0.09, y - 0.75, z - 0.09, x + 0.09, y - 0.45, z + 0.09); K.beam(I, [x, y + 1.45, z], [x, 11.6, z], 0.04);
    for (const [rad, yy, n] of [[R, y, 20], [R * 0.62, y + 0.75, 12], [R * 0.25, y + 1.45, 6]]) for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 2 * PI, cx = x + Math.sin(a) * rad, cz = z + Math.cos(a) * rad;
      bx('marble', cx - 0.03, yy + 0.02, cz - 0.03, cx + 0.03, yy + 0.24, cz + 0.03); bx('candle', cx - 0.04, yy + 0.24, cz - 0.04, cx + 0.04, yy + 0.4, cz + 0.04); }
    if (lit) K.light(x, y + 0.2, z, { intensity: lit, distance: 22, color: 0xffb870 });
    K.lightPool(x, z, R * 3.0, { y: F + 0.012, color: 0xffc070, intensity: 0.32 });
  }
  chandelier(250.9, 8.0, 293.7, 2.0, 40); chandelier(245.9, 7.4, 289.3, 1.4, 0); chandelier(255.9, 7.4, 289.3, 1.4, 0);
  K.light(250.9, 7.6, 289.4, { intensity: 30, distance: 20, color: 0xffb870 }); // one light between the side chandeliers
  yield;
  // campus model in a glass case, brass stanchions and rope
  sbx('oak', 249.3, F, 290.6, 252.5, F + 0.8, 292.6, { surface: 'wood' }); bx('timber', 249.25, F, 290.55, 252.55, F + 0.12, 292.65);
  K.box(B('glass'), 250.9, F + 1.1, 291.6, 3.0, 0.6, 1.8); bx('brass', 249.38, F + 0.8, 290.68, 252.42, F + 0.83, 292.52);
  hplane('model', 249.45, 290.75, 252.35, 292.45, F + 0.81, false);
  for (let i = 0; i < 46; i++) { const x = 249.55 + r() * 2.6, z = 290.85 + r() * 1.4, w = 0.08 + r() * 0.22, d = 0.08 + r() * 0.2, h = 0.03 + r() * 0.12, v = 0.7 + r() * 0.3, red = r() < 0.7;
    bx('model', x, F + 0.81, z, Math.min(252.3, x + w), F + 0.81 + h, Math.min(292.4, z + d), red ? [0.62 * v, 0.34 * v, 0.27 * v] : [0.8 * v, 0.78 * v, 0.72 * v]); }
  bx('model', 250.86, F + 0.81, 291.6, 250.92, F + 1.2, 291.66, [0.6, 0.33, 0.26]);
  { const posts = [[248.7, 290.0], [253.1, 290.0], [253.1, 293.2], [248.7, 293.2]];
    posts.forEach(([x, z], i) => { bx('brass', x - 0.12, F, z - 0.12, x + 0.12, F + 0.04, z + 0.12); K.beam(B('brass'), [x, F, z], [x, F + 0.95, z], 0.05); bx('brass', x - 0.04, F + 0.95, z - 0.04, x + 0.04, F + 1.02, z + 0.04);
      const [nx, nz] = posts[(i + 1) % 4], mx = (x + nx) / 2, mz = (z + nz) / 2; K.beam(B('velvet'), [x, F + 0.9, z], [mx, F + 0.72, mz], 0.04); K.beam(B('velvet'), [mx, F + 0.72, mz], [nx, F + 0.9, nz], 0.04); }); }
  yield;
  // flags (US, Indiana) at the centre arch piers
  for (const [x, dir, v0] of [[248.55, -1, 0.5], [253.45, 1, 0]]) {
    const z = HZ0 + 0.35;
    bx('brass', x - 0.15, F, z - 0.15, x + 0.15, F + 0.1, z + 0.15); K.beam(B('brass'), [x, F, z], [x, F + 3.5, z], 0.05); bx('brass', x - 0.05, F + 3.5, z - 0.05, x + 0.05, F + 3.6, z + 0.05);
    const xa = x + dir * 0.05, xb = x + dir * 1.45; qn(B('flags'), [xa, F + 2.0, z + 0.05], [xb, F + 1.85, z + 0.1], [xb, F + 3.3, z + 0.1], [xa, F + 3.35, z + 0.05], [0, 0, 1], cellUV(FLAG, dir > 0 ? [[0, v0], [1, v0], [1, v0 + 0.5], [0, v0 + 0.5]] : [[1, v0], [0, v0], [0, v0 + 0.5], [1, v0 + 0.5]]));
  }
  yield;
  // bronze busts on marble plinths: before the arcade piers (as in the Great Hall photo), before the west piers and along the east wall; oak benches
  for (const [x, z, f] of [[244.55, 287.95, 1], [248.05, 287.95, 1], [253.95, 287.95, 1], [257.25, 287.95, 1], [244.8, 291.9, 0], [244.8, 296.4, 0], [257.0, 291.85, 0], [257.0, 295.95, 0]]) {
    bx('marble', x - 0.22, F + 0.1, z - 0.22, x + 0.22, F + 1.12, z + 0.22); bx('marble', x - 0.27, F, z - 0.27, x + 0.27, F + 0.1, z + 0.27); bx('marble', x - 0.26, F + 1.12, z - 0.26, x + 0.26, F + 1.2, z + 0.26);
    solid(x - 0.27, z - 0.27, x + 0.27, z + 0.27, F, F + 1.2, { surface: 'stone' });
    const fx = f ? 0 : x < 250 ? 1 : -1, fz = f ? 1 : 0, sd = (a, b) => [x + fx * b + fz * a, z + fz * b - fx * a]; // a across the face, b toward the viewer
    const BB = (a, b, y0, y1, wa, wb) => { const p = sd(a, b), hx = fz ? wa / 2 : wb / 2, hz = fz ? wb / 2 : wa / 2; bx('bronze', p[0] - hx, y0, p[1] - hz, p[0] + hx, y1, p[1] + hz); };
    BB(0, 0, F + 1.2, F + 1.27, 0.24, 0.18); BB(0, 0, F + 1.27, F + 1.45, 0.46, 0.24); BB(0, 0.01, F + 1.45, F + 1.53, 0.34, 0.2);
    cyl('bronze', [x, F + 1.5, z], [x, F + 1.6, z], 0.06, 6); BB(0, 0.01, F + 1.6, F + 1.82, 0.17, 0.2); BB(0, -0.01, F + 1.82, F + 1.88, 0.15, 0.18); BB(0, 0.105, F + 1.68, F + 1.74, 0.03, 0.03);
  }
  for (const x of [248.9, 252.9]) { sbx('oak', x - 0.9, F, 296.45, x + 0.9, F + 0.45, 296.9, { surface: 'wood' }); bx('oak', x - 0.9, F + 0.45, 296.85, x + 0.9, F + 0.95, 296.95); for (const s of [-1, 1]) bx('timber', x + s * 0.88 - 0.04, F, 296.43, x + s * 0.88 + 0.04, F + 0.7, 296.95); }
  K.interior({ x0: HX0, z0: HZ0, x1: HX1, z1: 301.15 }, F - 0.5, 11.6);

  yield;
  // ================================================================ the main corridor under the gallery and the imperial stair (plan: stair room x 246.9..255.1,
  //   z 276.6..282.7; three flights side by side). G -> landing -1.0: centre flight up north, side flights up south to F. F -> landing 3.4:
  //   centre flight north, then side flights south to the gallery at 5.6, each pair standing over the one below as the plan draws it
  const SX0 = 246.9, SX1 = 255.1, SZ0 = 276.6, Z1 = 282.7, SIDE = [[246.9, 249.45], [252.55, 255.1]], CX = 251.0, CWD = 2.6;
  const stair = (o) => K.stairs({ tread: 0.3, mat: 'marble', riserMat: 'ashlar', stringerMat: 'ashlar', railMat: 'brass', surface: 'stone', ...o });
  const guard = (xg, z0, dir, y0, n, h) => { for (let i = 0; i < n; i++) { const za = z0 + dir * i * 0.3, zb = z0 + dir * (i + 1) * 0.3, top = y0 + (i + 1) * h; solid(xg - 0.04, Math.min(za, zb), xg + 0.04, Math.max(za, zb), top, top + 1.0, { surface: 'metal', noNav: true }); } };
  // limestone soffit under a flight (ashlar coursed along the slope; flat plaster read as a dark grey-green plane)
  const soffit = (x0, x1, za, ya, zb, yb) => { const L = Math.hypot(zb - za, yb - ya); qn(B('ashlar'), [x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], [0, -1, 0], [[x0, ya], [x1, ya], [x1, ya + L], [x0, ya + L]]); };
  K.slab({ x0: HX0, z0: Z1, x1: HX1, z1: HZ0 }, F, { thick: 0.45, mat: 'quarry', soffit: 'plaster', edge: 'ashlar' });
  // G: lower landing, the solid under the side flights, centre flight, side flights, the dividers (parapets at F)
  hplane('marble', SX0, SZ0, SX1, 280.0, -1.0); solid(SX0, SZ0, SX1, 280.0, G - 0.3, -1.0, { surface: 'stone' });
  for (const [x0, x1] of SIDE) { solid(x0, 279.7, x1, Z1, G - 0.3, -1.0, { surface: 'stone' }); vquad('ashlar', 'x', Z1, x0, x1, G, F - 0.45, 1); } // their south faces, seen from the lower lobby
  stair({ x: CX, z: Z1, dir: PI, width: CWD, y0: G, rise: -1.0 - G });
  for (const [x0, x1] of SIDE) stair({ x: (x0 + x1) / 2, z: 279.7, dir: 0, width: x1 - x0, y0: -1.0, rise: F + 1.0 });
  for (const x0 of [249.45, 252.3]) { sbx('ashlar', x0, G, 280.0, x0 + 0.25, F + 1.0, Z1, { surface: 'stone' }); bx('oak', x0 - 0.04, F + 1.0, 279.96, x0 + 0.29, F + 1.07, Z1); }
  yield;
  // F: centre flight to the landing at 3.4, side flights to the gallery at 5.6 (open under, plaster soffits, brass rails that hold)
  stair({ x: CX, z: Z1, dir: PI, width: CWD, y0: F, rise: 2.4, solidUnder: false }); soffit(CX - CWD / 2, CX + CWD / 2, Z1, F - 0.05, 279.1, 3.1);
  for (const xg of [CX - CWD / 2, CX + CWD / 2]) guard(xg, Z1, -1, F, 12, 0.2);
  K.slab({ x0: SX0, z0: SZ0, x1: SX1, z1: 279.4 }, 3.4, { thick: 0.4, mat: 'marble', soffit: 'plaster', edge: 'ashlar' });
  for (const [x0, x1] of SIDE) { stair({ x: (x0 + x1) / 2, z: 279.4, dir: 0, width: x1 - x0, y0: 3.4, rise: 2.2, solidUnder: false }); soffit(x0, x1, 279.4, 3.05, Z1, 5.25); }
  guard(249.45, 279.4, 1, 3.4, 11, 0.2); guard(252.55, 279.4, 1, 3.4, 11, 0.2);
  K.slab({ x0: HX0, z0: Z1, x1: HX1, z1: 286.4 }, 5.6, { thick: 0.35, mat: 'marble', soffit: 'plaster', edge: 'ashlar', holes: [{ x0: 249.45, z0: Z1, x1: 252.55, z1: 283.9 }] });
  balus('x', 284.02, 249.21, 252.79, 5.6, 0.24); balus('z', 249.33, Z1, 283.9, 5.6, 0.24); balus('z', 252.67, Z1, 283.9, 5.6, 0.24);
  yield;
  // stair room walls, the sloped plaster ceiling and its ribs, the north window over the landing
  vquad('ashlar', 'z', SX0, SZ0, Z1, G, 12.85, 1); vquad('ashlar', 'z', SX1, SZ0, Z1, G, 12.85, -1);
  for (const [x0, x1] of [[HX0, SX0], [SX1, HX1]]) vquad('ashlar', 'x', Z1, x0, x1, F, 12.85, 1);
  qn(B('plaster'), [SX0, 8.4, SZ0], [SX1, 8.4, SZ0], [SX1, 12.85, 281.3], [SX0, 12.85, 281.3], [0, -1, 0.7]);
  yield; // split the section: keep each build slice under 8 ms
  hplane('plaster', HX0, 281.3, HX1, 286.4, 12.85, true);
  for (const x of [249.45, 252.55]) qn(B('timber'), [x - 0.12, 8.3, SZ0], [x + 0.12, 8.3, SZ0], [x + 0.12, 12.75, 281.3], [x - 0.12, 12.75, 281.3], [0, -1, 0.7]);
  archWall({ ax: 'x', c0: 276.35, c1: SZ0, a0: SX0, a1: SX1, y0: G, y1: 8.5, mPos: 'ashlar', ops: [{ u0: 249.4, u1: 252.6, y0: 3.75, sp: 6.9, cr: 7.45, fill: 'day', fc: 276.57 }] }); // fc: in front of the exterior model's own sash at z 276.52..276.55
  // corridor ends: the opening west into the main corridor (lounge side, ceiling 4.2) under a wall; closed oak doors east
  archWall({ ax: 'z', c0: 243.85, c1: HX0, a0: Z1, a1: 286.4, y0: F, y1: 12.9, mPos: 'ashlar', ops: [{ u0: Z1, u1: 286.4, y0: F, sp: CY4 }] });
  archWall({ ax: 'z', c0: HX1, c1: 257.95, a0: Z1, a1: 286.4, y0: F, y1: 12.9, mNeg: 'ashlar', ops: [{ u0: 283.4, u1: 285.6, y0: F, sp: 3.6, cr: 4.2, fill: 'doors' }] });
  sign(10, 'z', 244.17, 1, 283.5, 285.5, 4.75, 5.15);
  yield;
  // panelled oak double doors either side of the stair on the corridor's north wall, seen through the side arches of the arcade (Great Hall photo)
  for (const xc of [245.52, 256.38]) {
    const zf = Z1;
    bx('ashlar', xc - 1.3, F, zf, xc + 1.3, 3.35, zf + 0.12); bx('oak', xc - 1.0, F, zf + 0.12, xc + 1.0, F + 2.4, zf + 0.16);
    for (const y of [F + 0.12, F + 0.95, F + 1.75, F + 2.33]) bx('timber', xc - 1.0, y - 0.05, zf + 0.14, xc + 1.0, y + 0.05, zf + 0.2);
    for (const x of [xc - 0.97, xc, xc + 0.97]) bx('timber', x - 0.05, F, zf + 0.14, x + 0.05, F + 2.4, zf + 0.2);
    bx('ashlar', xc - 1.12, F + 2.4, zf + 0.12, xc + 1.12, F + 2.55, zf + 0.24); bx('oak', xc - 1.0, F + 2.55, zf + 0.12, xc + 1.0, 3.25, zf + 0.15);
    for (const du of [-0.1, 0.1]) bx('brass', xc + du - 0.02, F + 0.95, zf + 0.2, xc + du + 0.02, F + 1.3, zf + 0.24);
    solid(xc - 1.3, zf, xc + 1.3, zf + 0.24, F, 3.35, { surface: 'wood' });
  }
  bx('iron', 250.7, 8.9, 280.2, 251.3, 9.7, 280.8); bx('light', 250.78, 9.0, 280.28, 251.22, 9.6, 280.72); K.beam(B('iron'), [251.0, 9.7, 280.5], [251.0, 12.4, 280.5], 0.035);
  K.light(251.0, 8.6, 280.5, { intensity: 14, distance: 18, color: 0xffdcb0 });
  K.lightPool(251.0, 284.6, 4.5, { y: F + 0.012, color: 0xffd8a8, intensity: 0.18 }); K.lightPool(251.0, 277.9, 4, { y: 3.42, color: 0xffd8a8, intensity: 0.15 });
  K.lightPool(251.0, 278.3, 3.5, { y: -0.988, color: 0xffd8a8, intensity: 0.12 });
  K.interior({ x0: SX0, z0: SZ0, x1: SX1, z1: Z1 }, G - 0.2, 12.85); K.interior({ x0: HX0, z0: Z1, x1: HX1, z1: 286.4 }, F - 0.5, 12.85);

  yield;
  // box in a wall's frame: along u, d0..d1 out from the face plane c in the room direction s
  const wb = (k, ax, c, s, u0, u1, d0, d1, y0, y1, o) => { const a = P(ax, u0, 0, c + s * d0), b = P(ax, u1, 0, c + s * d1); (o ? sbx : bx)(k, Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2]), o); };
  yield;
  // limestone fireplace on a wall face: hearth, jambs, lintel, oak mantel, overmantel panel, firebox and embers
  function fireplace(ax, c, s, u, y) {
    wb('marble', ax, c, s, u - 1.6, u + 1.6, 0, 1.1, y, y + 0.05);
    wb('ashlar', ax, c, s, u - 1.4, u - 0.8, 0, 0.5, y, y + 1.5); wb('ashlar', ax, c, s, u + 0.8, u + 1.4, 0, 0.5, y, y + 1.5);
    wb('ashlar', ax, c, s, u - 0.8, u + 0.8, 0, 0.5, y + 1.1, y + 1.5); wb('oak', ax, c, s, u - 1.6, u + 1.6, 0, 0.62, y + 1.5, y + 1.62);
    wb('ashlar', ax, c, s, u - 1.1, u + 1.1, 0, 0.22, y + 1.62, y + 3.5); wb('timber', ax, c, s, u - 0.85, u + 0.85, 0.22, 0.25, y + 1.95, y + 3.15);
    wb('black', ax, c, s, u - 0.8, u + 0.8, 0, 0.08, y, y + 1.1); wb('timber', ax, c, s, u - 0.5, u + 0.5, 0.15, 0.35, y + 0.05, y + 0.2); wb('ember', ax, c, s, u - 0.4, u + 0.4, 0.17, 0.33, y + 0.2, y + 0.32);
    const q = rectAt(ax, u - 1.4, u + 1.4, Math.min(c, c + s * 0.5), Math.max(c, c + s * 0.5)); solid(q[0], q[1], q[2], q[3], y, y + 1.62, { surface: 'stone' });
    const p = P(ax, u, 0, c + s * 1.0); K.lightPool(p[0], p[2], 2.2, { y: y + 0.013, color: 0xff8a40, intensity: 0.28 });
  }
  yield;
  // a hanging iron lantern (emissive, no light) from ceiling yc
  const lantern = (x, z, y, yc) => { bx('iron', x - 0.28, y, z - 0.28, x + 0.28, y + 0.75, z + 0.28); bx('light', x - 0.22, y + 0.08, z - 0.22, x + 0.22, y + 0.66, z + 0.22); K.beam(B('iron'), [x, y + 0.75, z], [x, yc, z], 0.025); };

  yield;
  // ================================================================ the main corridor west of the hall (official floor-1 plan: x 211..244.15, z 282.7..286.4, ceiling 4.2) and the
  //   colonnade that opens it to both main lounges (square piers on the plan's column line z 286.4..287.4; a header up to the lounge ceiling)
  K.slab({ x0: 211, z0: 282.4, x1: HX0, z1: HZ0 }, F, { thick: 0.45, mat: 'quarry', soffit: 'black', edge: 'ashlar' });
  const CD = [[216.6, 218.4], [227.6, 229.4], [240.4, 242.2]]; // closed doors on the north side (rooms off the corridor)
  archWall({ ax: 'x', c0: 282.4, c1: Z1, a0: 210.7, a1: 243.85, y0: F, y1: CY4, mPos: 'plaster', ops: CD.map(([u0, u1]) => ({ u0, u1, y0: F, sp: 3.2, fill: 'doors' })) });
  archWall({ ax: 'z', c0: 210.7, c1: 211.0, a0: Z1, a1: 286.4, y0: F, y1: CY4, mPos: 'plaster', ops: [{ u0: 283.6, u1: 285.5, y0: F, sp: 3.2, fill: 'doors' }] }); // to the west stair
  const COL = [[211.3, 215.9], [216.5, 220.5], [221.1, 224.4], [225.6, 229.8], [230.4, 234.4], [235.0, 239.2], [239.8, 243.2]];
  archWall({ ax: 'x', c0: 286.4, c1: HZ0, a0: 201.2, a1: 243.5, y0: F, y1: YC, mPos: 'plaster', mNeg: 'plaster', ops: [{ u0: 205.4, u1: 207.4, y0: F, sp: 3.4, cr: 3.9, fill: 'doors' }, ...COL.map(([u0, u1]) => ({ u0, u1, y0: F, sp: CY4 }))] });
  yield; // split the section: keep each build slice under 8 ms
  hplane('plaster', 211.0, Z1, 243.85, 286.4, CY4, true);
  for (let x = 213.4; x < 243.5; x += 3.0) bx('timber', x - 0.12, CY4 - 0.24, Z1, x + 0.12, CY4, 286.4);
  wains('x', Z1, 1, 211.0, 243.85, CD);
  for (const x of [216.0, 226.0, 236.0]) { lantern(x, 284.55, 3.2, CY4); K.lightPool(x, 284.55, 2.6, { y: F + 0.013, color: 0xffd39a, intensity: 0.18 }); }
  K.interior({ x0: 211.0, z0: Z1, x1: 243.85, z1: 286.4 }, F - 0.5, CY4);

  yield;
  // ================================================================ East Main Lounge (plan: x 225.0..243.5, z 287.4..297, the south bay to 301.0; ceiling 7.2): open to the
  //   corridor through the colonnade, a column row under the bay header, three arches to the Great Hall, two to the West Lounge, fireplace on the west wall
  const EL = { x0: 225.0, z0: HZ0, x1: 243.5, z1: 297.0 };
  K.slab(EL, F, { thick: 0.45, mat: 'carpet', soffit: 'black', edge: 'ashlar' }); K.slab({ x0: 226.5, z0: 297.0, x1: 243.5, z1: 301.0 }, F, { thick: 0.45, mat: 'carpet', soffit: 'black', edge: 'ashlar' });
  const LD = [[287.8, 290.0], [293.8, 296.3]]; // the two arches between the lounges
  archWall({ ax: 'z', c0: 224.7, c1: 225.3, a0: HZ0, a1: 296.7, y0: F, y1: YC, mPos: 'plaster', mNeg: 'plaster', ops: LD.map(([u0, u1]) => ({ u0, u1, y0: F, sp: 3.8, cr: 4.6 })) });
  archWall({ ax: 'z', c0: 226.2, c1: 226.8, a0: 296.7, a1: 301.3, y0: F, y1: YC, mPos: 'plaster' });
  const EW = [228.95, 233.25, 237.55, 241.85];
  archWall({ ax: 'x', c0: 301.0, c1: 301.3, a0: 226.8, a1: 243.5, y0: F, y1: YC, mNeg: 'plaster', ops: EW.map((c) => ({ u0: c - 1.1, u1: c + 1.1, y0: F + 1.0, sp: 5.3, cr: 6.1, fill: 'day' })) });
  bx('ashlar', 225.3, 6.3, 296.75, 243.5, YC, 297.25); // cased header where the main block opens into the south bay
  for (const x of [230.1, 234.7, 239.5]) { K.column(x, 297.0, { r: 0.28, y0: F, y1: 6.3, mat: 'plaster', surface: 'stone', seg: 12 }); bx('ashlar', x - 0.36, F, 296.64, x + 0.36, F + 0.3, 297.36); bx('ashlar', x - 0.36, 6.05, 296.64, x + 0.36, 6.3, 297.36); }
  hplane('plaster', 225.3, HZ0, 243.5, 297.0, YC, true); hplane('plaster', 226.8, 297.0, 243.5, 301.0, YC, true);
  for (let x = 228.2; x < 243.4; x += 2.8) bx('timber', x - 0.14, YC - 0.36, HZ0, x + 0.14, YC, 301.0);
  bx('timber', 225.3, YC - 0.3, HZ0, 243.5, YC, HZ0 + 0.25); bx('timber', 226.8, YC - 0.3, 300.75, 243.5, YC, 301.0);
  wains('x', 301.0, -1, 226.8, 243.5); wains('z', 243.5, -1, HZ0, 301.0, WARC);
  wains('z', 225.3, 1, HZ0, 296.7, [...LD, [290.3, 293.5]]); wains('z', 226.8, 1, 297.0, 301.0);
  yield; // split the section: keep each build slice under 8 ms
  fireplace('z', 225.3, 1, 291.9, F);
  lounge(230.6, 291.6, F); lounge(239.4, 291.6, F); lounge(230.6, 298.9, F, PI); lounge(239.4, 298.9, F, PI);
  table(235.0, 299.0, F, { w: 1.6, d: 0.9, mat: 'oak' });
  for (const x of [230.6, 239.4]) { lantern(x, 293.6, 4.6, YC); K.lightPool(x, 293.6, 3.2, { y: F + 0.013, color: 0xffd39a, intensity: 0.2 }); }
  for (const c of EW) K.lightPool(c, 299.6, 2.2, { y: F + 0.013, color: 0xdfe9f2, intensity: 0.12, sz: 0.6 });
  K.light(235.0, 5.6, 293.0, { intensity: 10, distance: 18, color: 0xffd9a8 });
  K.interior(EL, F - 0.5, YC); K.interior({ x0: 226.8, z0: 297.0, x1: 243.5, z1: 301.0 }, F - 0.5, YC);

  yield;
  // ================================================================ West Main Lounge (plan: x 201.8..225.0, z 287.4..296.7; grand fireplace on the west wall, glazed doors to the terrace)
  const WL = { x0: 201.8, z0: HZ0, x1: 225.0, z1: 296.7 };
  K.slab(WL, F, { thick: 0.45, mat: 'carpet', soffit: 'black', edge: 'ashlar' });
  archWall({ ax: 'z', c0: 201.2, c1: 201.8, a0: HZ0, a1: 296.7, y0: F, y1: YC, mPos: 'plaster' });
  const WW = [205.0, 209.8, 214.6, 219.4];
  archWall({ ax: 'x', c0: 296.7, c1: 297.0, a0: 201.8, a1: 226.2, y0: F, y1: YC, mNeg: 'plaster', ops: WW.map((c) => ({ u0: c - 1.0, u1: c + 1.0, y0: F, sp: 3.7, cr: 4.3, fill: 'day' })) });
  hplane('plaster', 201.8, HZ0, 224.7, 296.7, YC, true);
  for (let x = 203.4; x < 224.6; x += 2.7) bx('timber', x - 0.15, YC - 0.4, HZ0, x + 0.15, YC, 296.7);
  for (const z of [290.5, 293.8]) bx('timber', 201.8, YC - 0.32, z - 0.12, 224.7, YC - 0.05, z + 0.12);
  wains('x', 296.7, -1, 201.8, 224.7, WW.map((c) => [c - 1.0, c + 1.0])); wains('x', HZ0, 1, 201.8, 211.3, [[205.4, 207.4]]);
  wains('z', 201.8, 1, HZ0, 296.7, [[290.45, 293.65]]); wains('z', 224.7, -1, HZ0, 296.7, LD);
  yield; // split the section: keep each build slice under 8 ms
  fireplace('z', 201.8, 1, 292.05, F);
  lounge(206.6, 292.05, F, -PI / 2); lounge(214.2, 290.3, F); lounge(221.0, 290.3, F);
  for (const x of [214.2, 220.6]) table(x, 294.6, F, { w: 1.8, d: 0.9, mat: 'oak' });
  for (const [x, z] of [[214.2, 294.6], [220.6, 294.6]]) K.lamp(x, z, { y: F + 0.76, h: 0.5, mat: 'brass', lightMat: 'light' });
  for (const x of [210.0, 218.0]) { lantern(x, 292.05, 4.6, YC); K.lightPool(x, 292.05, 3.2, { y: F + 0.013, color: 0xffd39a, intensity: 0.2 }); }
  for (const c of WW) K.lightPool(c, 295.6, 2.0, { y: F + 0.013, color: 0xdfe9f2, intensity: 0.1, sz: 0.6 });
  K.light(213.5, 5.6, 292.05, { intensity: 10, distance: 18, color: 0xffd9a8 });
  K.interior(WL, F - 0.5, YC);

  yield;
  // ================================================================ lower lobby (under the Great Hall) and the Atlas Family Marketplace, floor G, ceiling 0.55
  const CY = 0.54;
  K.slab({ x0: 204, z0: 265, x1: 245, z1: 297 }, G, { thick: 0.3, mat: 'tile', soffit: 'concrete', edge: 'concrete', surface: 'stone' });
  K.slab({ x0: 245, z0: 285, x1: 257.65, z1: 297 }, G, { thick: 0.3, mat: 'tile', soffit: 'concrete', edge: 'concrete', surface: 'stone' });
  K.slab({ x0: SX0, z0: Z1, x1: SX1, z1: 285 }, G, { thick: 0.3, mat: 'tile', soffit: 'concrete', edge: 'concrete', surface: 'stone' }); // the niche at the foot of the imperial stair
  for (const [x0, z0, x1, z1] of [[204, 265, 244.15, 297], [244.15, 265, 245, 285]]) hplane('black', x0, z0, x1, z1, CY, true);
  for (const [x0, z0, x1, z1] of [[244.15, 285, 257.65, 297], [SX0, Z1, SX1, 285]]) hplane('plaster', x0, z0, x1, z1, CY, true); // lower lobby: plaster ceiling
  const pw = (k, ax, c, s, u0, u1) => { vquad(k, ax, c, u0, u1, G, CY, s); const q = rectAt(ax, u0, u1, Math.min(c, c - s * 0.3), Math.max(c, c - s * 0.3)); solid(q[0], q[1], q[2], q[3], G - 0.3, CY, { surface: 'stone' }); };
  pw('brick', 'x', 265, 1, 204, 245); pw('brick', 'z', 245, -1, 265, 285); pw('ashlar', 'x', 285, 1, 245, SX0); pw('ashlar', 'x', 285, 1, SX1, 257.65); pw('ashlar', 'z', SX0, 1, Z1, 285); pw('ashlar', 'z', SX1, -1, Z1, 285); pw('ashlar', 'z', 257.65, -1, 285, 297);
  pw('brick', 'x', 297, -1, 204, 244.15); pw('ashlar', 'x', 297, -1, 244.15, 257.65); pw('brick', 'z', 204, 1, 265, 297);
  for (const [x0, x1] of [[204, 244.15], [244.15, 257.65]]) bx('concrete', x0, G, 296.85, x1, G + 0.12, 297); // base
  yield;
  // round board-formed concrete columns on the 5.5 x 6 m grid (Tipton photo)
  for (const x of [212, 217.5, 223, 228.5, 234, 239.5]) for (const z of [272, 278, 284, 290]) K.column(x, z, { r: 0.3, y0: G, y1: CY, mat: 'concrete', surface: 'stone', seg: 16 });
  yield;
  // open black ceiling: joists, a black rectangular duct per bay, round pipes and conduit, all under the black deck
  for (let x = 205; x < 244; x += 1.8) bx('black', x - 0.07, CY - 0.3, 265, x + 0.07, CY, 297);
  for (const z of [279.0, 291.0]) { bx('duct', 204, CY - 0.78, z - 0.32, 244.1, CY - 0.3, z + 0.32); for (let x = 206; x < 244; x += 4.5) bx('duct', x - 0.04, CY - 0.82, z - 0.36, x + 0.04, CY - 0.74, z + 0.36); }
  for (const [z, yy, rr] of [[276.6, CY - 0.5, 0.13], [277.2, CY - 0.4, 0.06], [288.4, CY - 0.5, 0.13], [289.0, CY - 0.42, 0.07], [285.5, CY - 0.36, 0.05], [295.5, CY - 0.36, 0.05]]) cyl('duct', [204, yy, z], [244.1, yy, z], rr, 8);
  yield;
  // linear LED pendants over every table (bars along z on two drop rods: black housing, a glowing diffuser) and a slot over the counters
  const LX = [207.8, 214.75, 220.25, 225.75, 231.25, 236.75, 242.2], LZ = [275, 281, 287, 293], LY = CY - 0.98;
  for (const xc of LX) for (const z of LZ) for (const dx of [-1.35, 1.35]) {
    const x = xc + dx; if (x > 243.4) continue;
    bx('led', x - 0.05, LY, z - 1.0, x + 0.05, LY + 0.05, z + 1.0); bx('black', x - 0.06, LY + 0.05, z - 1.02, x + 0.06, LY + 0.1, z + 1.02);
    for (const dz of [-0.75, 0.75]) K.beam(B('black'), [x, LY + 0.1, z + dz], [x, CY - 0.3, z + dz], 0.012);
  }
  yield;
  // vendor stalls along the north wall: black partitions, steel back counter under a glazed backsplash, terrazzo front counter with a
  //   quartz top and a glass guard, black fascia bulkhead with a menu screen and the lit brand sign, an LED slot over the counter
  for (let i = 0; i < 9; i++) {
    const x0 = 204 + i * 4.4, x1 = x0 + 4.4, xc = (x0 + x1) / 2;
    sbx('black', x0, G, 265, x0 + 0.12, CY, 268.7, { surface: 'metal' });
    bx('steel', x0 + 0.3, G, 265.05, x1 - 0.2, G + 0.92, 265.75); bx('marble', x0 + 0.3, G + 0.92, 265.02, x1 - 0.2, G + 0.96, 265.8);
    uvQuad('splash', splashUV(i % 2), 'x', 265.04, 1, x0 + 0.12, x1, G + 0.96, G + 2.4);
    bx('steel', x0 + 0.6, G + 1.55, 265.04, x1 - 0.6, G + 1.6, 265.4); // shelf
    sbx('terrazzo', x0 + 0.3, G, 268.0, x1 - 0.3, G + 1.0, 268.7, { surface: 'stone' }); bx('marble', x0 + 0.25, G + 1.0, 267.9, x1 - 0.25, G + 1.05, 268.8); bx('black', x0 + 0.32, G, 268.68, x1 - 0.32, G + 0.12, 268.72);
    { const W = x1 - x0 - 0.6; uvQuad('terrazzo', [[0, 0], [W, 0], [W, 0.88], [0, 0.88]], 'x', 268.722, 1, x0 + 0.3, x1 - 0.3, G + 0.12, G + 1.0); } // kit box side UVs run u up the face: re-skin the front in metres
    bx('glass', x0 + 0.6, G + 1.05, 268.2, xc + 0.6, G + 1.5, 268.24);
    bx('black', x0, G + 2.3, 266.4, x1, CY, 268.9); hplane('led', x0 + 0.3, 268.25, x1 - 0.3, 268.45, G + 2.29, true);
    bx('black', x0 + 0.28, G + 2.42, 268.9, x0 + 1.42, G + 3.1, 268.95); uvQuad('signs', screenUV(i % 4), 'x', 268.96, 1, x0 + 0.32, x0 + 1.38, G + 2.46, G + 3.06);
    sign(i, 'x', 268.92, 1, x0 + 1.65, x1 - 0.3, G + 2.5, G + 3.03);
    K.lightPool(xc, 268.9, 2.8, { y: G + 0.013, color: 0xfff4e4, intensity: 0.34, sx: 1, sz: 0.7 });
  }
  sbx('black', 243.6, G, 265, 245, CY, 268.7, { surface: 'metal' });
  yield;
  // ATLAS sign on a bulkhead over the opening from the lower lobby
  bx('black', 244.85, CY - 0.62, 285, 245.15, CY, 297); sign(9, 'z', 245.16, 1, 288.0, 294.0, CY - 0.58, CY - 0.06);
  yield;
  // dining: honey-oak pedestal tables (pairs of two-tops, or a four-top) with ladder-back chairs between the columns
  LX.forEach((xc, ix) => LZ.forEach((z, iz) => {
    if ((ix + iz) % 2) { cafe(xc, z, G, { w: 1.8, d: 0.8 }); return; }
    for (const dx of [-1.35, 1.35]) { const x = xc + dx; if (x > 243.2 && z > 284) continue; cafe(x, z, G, { w: 0.8, d: 0.8 }); }
  }));
  yield;
  // west terrace doors (blind daylight glazing in steel frames)
  vquad('day', 'x', 296.98, 213.6, 218.0, G, G + 2.7, -1);
  for (const x of [213.6, 214.7, 215.8, 216.9, 218.0]) bx('steel', x - 0.04, G, 296.9, x + 0.04, G + 2.7, 296.98);
  bx('steel', 213.56, G + 2.7, 296.9, 218.04, G + 2.82, 296.98); bx('steel', 213.56, G + 2.1, 296.9, 218.04, G + 2.15, 296.98);
  K.lightPool(215.8, 295.6, 2.5, { y: G + 0.013, color: 0xdfe9f2, intensity: 0.12, sz: 0.6 });
  for (const x of LX) for (const z of LZ) K.lightPool(x, z, 3.0, { y: G + 0.013, color: 0xfff2e0, intensity: 0.24, sx: 1.2 });
  for (const x of [209.5, 223.5, 237.5]) K.light(x, CY - 0.6, 281.5, { intensity: 24, distance: 26, color: 0xfff2e2 });
  yield;
  // lower lobby: oak benches along the east wall
  for (const z of [287.0, 290.5]) sbx('oak', 256.95, G, z, 257.6, G + 0.45, z + 2.6, { surface: 'wood' });
  yield;
  // south wall: an oak and glass display case of Union history between two framed boards; recessed downlights in the plaster
  sbx('oak', 249.0, G, 296.4, 252.8, G + 0.9, 297.0, { surface: 'wood' }); bx('brass', 249.0, G + 0.9, 296.38, 252.8, G + 0.94, 297.0);
  bx('glass', 249.05, G + 0.94, 296.42, 252.75, G + 2.2, 296.95); bx('oak', 249.0, G + 2.2, 296.38, 252.8, G + 2.32, 297.0);
  for (const y of [G + 1.35, G + 1.8]) bx('brass', 249.1, y - 0.01, 296.5, 252.7, y + 0.01, 296.95);
  bx('model', 249.08, G + 0.94, 296.93, 252.72, G + 2.2, 296.96, [0.42, 0.08, 0.1]); // red baize back
  for (const [y, h] of [[G + 0.94, 0.21], [G + 1.36, 0.18], [G + 1.81, 0.2]]) for (let i = 0; i < 9; i++) { const x = 249.35 + i * 0.4 + (y > G + 1 ? 0.2 : 0); if (x > 252.6) continue; bx('model', x - 0.08, y, 296.64, x + 0.08, y + h + (i % 4) * 0.05, 296.82, i % 3 ? [0.86, 0.68, 0.32] : [0.9, 0.88, 0.8]); } // cups, plaques, programmes
  for (const x0 of [246.6, 253.8]) { bx('timber', x0, G + 0.9, 296.94, x0 + 1.5, G + 2.3, 297.0); bx('model', x0 + 0.08, G + 0.98, 296.92, x0 + 1.42, G + 2.22, 296.94, [0.58, 0.44, 0.28]); bx('brass', x0 + 0.65, G + 2.32, 296.88, x0 + 0.85, G + 2.36, 297.0);
    for (let k = 0; k < 5; k++) { const a = x0 + 0.16 + (k % 3) * 0.42, b = G + 1.2 + ((k / 3) | 0) * 0.5 + (k % 2) * 0.06; bx('model', a, b, 296.91, a + 0.32, b + 0.42, 296.92, k === 1 ? [0.8, 0.64, 0.24] : k === 3 ? [0.12, 0.12, 0.12] : [0.92, 0.9, 0.84]); } } // cork notice boards with posters
  for (const [x, z] of [[248.5, 288.5], [253.3, 288.5], [250.9, 294.0], [251.0, 283.8]]) hplane('light', x - 0.25, z - 0.25, x + 0.25, z + 0.25, CY - 0.01, true);
  K.lightPool(250.9, 295.4, 2.6, { y: G + 0.013, color: 0xfff0d8, intensity: 0.16, sz: 0.6 });
  K.lightPool(251.0, 283.8, 2.6, { y: G + 0.013, color: 0xffe0b8, intensity: 0.16 }); // the stair foot
  K.lightPool(250.9, 288.5, 3.5, { y: G + 0.013, color: 0xffe0b8, intensity: 0.14 });
  K.interior({ x0: 204, z0: 265, x1: 245, z1: 297 }, G - 0.2, CY);
  K.interior({ x0: 245, z0: 285, x1: 257.65, z1: 297 }, G - 0.2, CY); K.interior({ x0: SX0, z0: Z1, x1: SX1, z1: 285 }, G - 0.2, CY);

  yield;
  // ================================================================ colliders for the parts of the PMU block the interior replaces (union.js drops its footprint
  //   solid over x 201.2..259, z 265..301.6): masses round the rooms, the porch, roof caps, the front-door lintel. Module-local y.
  const Y0 = -4.9, YR = 13.2, mass = (x0, z0, x1, z1, y0, y1) => solid(x0, z0, x1, z1, y0, y1, { surface: 'stone', noProxy: true });
  mass(204, 265, 245, 282.4, CY, YR); mass(201.2, 265, 204, 286.4, Y0, YR); mass(201.2, 286.4, 204, 297, Y0, F - 0.45);
  mass(204, 282.4, 210.7, 286.4, CY, YR); mass(211, 282.4, 243.85, 286.4, CY4, YR); // the west stair (not walk-in), the floors over the main corridor
  mass(243.85, 276.35, SX0, Z1, CY, 12.9); mass(245, 276.35, SX0, Z1, Y0, CY); mass(SX1, 276.35, 257.95, Z1, Y0, 12.9); // the rooms either side of the imperial stair
  mass(245, 265, 259, 276.35, Y0, YR); mass(243.5, 265, 245, 276.35, CY, YR); mass(257.95, 276.35, 259, 297, Y0, YR);
  mass(201.2, 297, 226.2, 301.6, Y0, 3.6); mass(226.2, 301.3, 243.8, 301.6, Y0, 7.6);
  mass(201.2, 286.4, 243.8, 297, YC, YR); mass(226.2, 297, 243.8, 301.6, YC, 7.6); mass(243.5, 276.35, 258, 286.4, 12.9, 21.5); mass(243.8, 286.4, 258, 301.5, 11.7, 21.5);
  solid(249.975, 301.1, 251.925, 302.5, 3.34, 21.5, { surface: 'stone', noNav: true, noProxy: true });
  yield;
  // the front door from the lawn, matching union.js frontispiece(): piers, the jambs either side of the open middle leaves (1.95 x 2.34 m clear),
  //   the wall over the arch, then the flight of 0.125 m steps (top landing 1.0, landing 0.5) and the lamp plinths with their cheeks
  const st = (x0, z0, x1, z1, y1) => solid(x0, z0, x1, z1, -1, y1, { surface: 'stone', noProxy: true });
  for (const [a, b] of [[246.8, 248.45], [253.45, 255.1]]) solid(a, 301.5, b, 303.6, -1, 11.25, { surface: 'stone', noNav: true, noProxy: true });
  for (const [a, b] of [[248.45, 249.975], [251.925, 253.45]]) solid(a, 301.5, b, 302.4, F, 3.45, { surface: 'stone', noNav: true, noProxy: true });
  solid(248.45, 301.5, 253.45, 302.4, 3.34, 11, { surface: 'stone', noNav: true, noProxy: true });
  st(246.8, 301.5, 255.1, 304, F); st(246.5, 304, 248, 305.26, F); st(253.9, 304, 255.4, 305.26, F);
  for (let s = 0; s < 3; s++) st(248, 304 + s * 0.42, 253.9, 304 + (s + 1) * 0.42, 0.875 - s * 0.125);
  st(246.5, 305.26, 255.4, 306.7, 0.5);
  for (const [s, xa, xb, y] of [[0, 246.5, 255.4, 0.375], [1, 244.6, 257.3, 0.25], [2, 244.3, 257.6, 0.125]]) st(xa, 306.7 + s * 0.42, xb, 307.12 + s * 0.42, y);
  for (const [a, b] of [[244.9, 246.5], [255.4, 257]]) { st(a, 303.4, b, 305.42, 1.08); solid(a, 305.42, b, 307.12, -1, 2.49, { surface: 'stone', noNav: true, noProxy: true }); }
}

// ---------------------------------------------------------------- module hook (union.js)
/**
 * The PMU interior for union.js: colliders, interiorBoxes, navOpen and light descriptors now (dry kit), meshes and materials in
 * interior.build() (meshOnly kit). Coordinates are world x/z and module-local y, like the rest of union.js.
 */
export function unionInterior() {
  const D = createInterior({ dry: true, name: 'pmu-interior' });
  runPlan(plan(D)); // world: unsliced (colliders now)
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  let pump = null, warmM = null, building = null;
  return {
    solids, boxes, interiorBoxes, lights, navOpen,
    interior: {
      // show 18: the south terrace and porch (lounge windows) only; see 45: the open front-door leaves show the Great Hall from
      //   the steps and the near lawn, hidden from the far lawn (z > ~346) where the door is a few pixels (A/B: +38 draws there)
      anchor: [242, 288], radius: 120, show: 18,
      entrances: [[250.95, 301.6, 2.6]], see: 45,
      // world: canvases one per slice, then the materials, while approaching; the build in ~6 ms slices, once (re-entry: same promise)
      warm: [...TEXW.map((f) => () => tx(f)), () => { warmM ??= materials(); }],
      build: () => (building ??= (async () => {
        const M = warmM ?? materials(), K = createInterior({ materials: M, meshOnly: true, name: 'pmu-interior' });
        warmM = null; await runPlan(plan(K), 4);
        const { tris } = K.finish();
        K.group.userData.tris = tris; pump = todPump(M); pump();
        K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // world: no sun-shadow streaks inside; the shell shades the rooms; no sun-cascade draws
        return { group: K.group };
      })()),
    },
    update: () => { if (pump) pump(); },
  };
}
/** extra exterior carving for the lounges and the basement (FL floor caps at 0.02 run through the Atlas) */
export const CARVE_LOW = [
  { x0: 201.8, x1: 226.6, z0: 286.4, z1: 296.95, y0: 0.5, y1: 7.3 },
  { x0: 202.9, x1: 245.1, z0: 264.9, z1: 297.05, y0: -3.6, y1: 0.56 },
  { x0: 244.1, x1: 257.7, z0: 284.9, z1: 297.05, y0: -3.6, y1: 0.56 },
  { x0: 246.8, x1: 255.2, z0: 276.4, z1: 285.1, y0: -3.6, y1: 1.0 }, // the imperial stair's lower flights and the niche at its foot
];
