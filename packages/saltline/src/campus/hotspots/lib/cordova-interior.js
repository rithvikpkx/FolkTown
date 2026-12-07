// CoRec (France A. Córdova Recreational Sports Center) east entrance atrium: the glass vestibule under the sign canopy, the
// three-storey atrium behind the angled glass box (glossy white tile with black + gold inlay bands, gold fascias under the
// decks, perforated metal guards, silver columns on black bases), the sculpted dark-grey climbing tower in the rock-wall bays
// (CMU parapet, blue mats, coloured holds, ropes), the member-services desk, the olive lounge, the "fuel" café counter with its
// green glow, cardio decks along the glass, the running track at level 3 (white fascia, glass rail, grey lanes), the grey upper
// walls with vertical LED bars and the MULTI-ACTIVITY COURT doors, and a glimpse through the ground-floor glass into a gym court.
// References: reference/alt/cordova/interior/ (PurdueRecWell Flickr, needs-clearance; rw-24965997414 lobby, rw-25070524024 rock
// wall, rw-23123973284 track) and reference/hifi-v2/interiors/cordova/local-cordova-dusk-climbing-wall.jpg.
// All textures (tile, rock, CMU, maple, perforated metal, signs, screens) are drawn in code (canvas).
//
// Lazy (hifi/hotspots.js "Lazy interiors"): plan() runs on a dry kit at load (colliders, lights, interiorBoxes, navOpen) and on a
// mesh-only kit on first approach; it must stay deterministic.
// Frame: kit origin = the glass box SE corner, local x = s along the angled front (fE, south -> north), local z = -d (d = depth
// in from the upper glass line); kit y 0 = the plaza top = cordova module y 0.06 (module frame: the loader lifts it).
import { DoubleSide, MeshStandardMaterial, Vector2 } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { cv, ctex } from './g5-farwest-kit.js';
import { rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';

const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
function lazyMats(defs) {
  const o = {}, c = {};
  for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) });
  return o;
}
const rep = (t, r) => { t.repeat.set(r, r); return t; };

export const BASE_Y = 0.06;                               // plaza top (module frame)
const GH = 4.89, DK = 5.99, TR = 10.19, CEIL = 15.39, TT = 14.54; // deck soffit / deck top / track top / ceiling / tower top (kit y)
const VC = new Set(['paint', 'gloss']);                 // vertex-coloured buckets
// linear vertex colours
const WHITE = [0.8, 0.8, 0.78], GOLD = [0.74, 0.47, 0.07], BLACK = [0.012, 0.012, 0.014], GREY = [0.42, 0.43, 0.45], LGREY = [0.55, 0.56, 0.57];
const YEL = [0.93, 0.6, 0.035], UPW = [0.72, 0.72, 0.7], TREAD = [0.6, 0.58, 0.53], MGREY = [0.6, 0.61, 0.62], RV = [0.2, 0.21, 0.22]; // mezzanine fascia yellow, upper white wall, stair treads
const DGREY = [0.05, 0.055, 0.06], TRACKC = [0.17, 0.18, 0.2], RUBBER = [0.04, 0.045, 0.05], BLUE = [0.03, 0.1, 0.42], TAN = [0.4, 0.28, 0.13];
const DGLASS = [0.02, 0.026, 0.032], CYAN = [0.1, 0.45, 0.6], RED = [0.6, 0.03, 0.02];
const HOLD = [[0.75, 0.05, 0.03], [0.03, 0.22, 0.75], [0.85, 0.62, 0.02], [0.05, 0.5, 0.1], [0.8, 0.2, 0.5], [0.02, 0.02, 0.02], [0.9, 0.35, 0.02], [0.6, 0.15, 0.75], [0.85, 0.85, 0.8]];

// ---------- code-drawn textures ----------
// polished cream terrazzo (rw-24965997414): warm matrix, grey / tan / black chips, divider strips every 2.4 m (1024 px = 2.4 m).
// Painted in two warm steps (one was the module's ~15 ms build-slice spike): half() = matrix + the first half of the chips,
// tex() = the rest + the texture (calls half() itself if the warm never ran); same rng sequence, same pixels as one pass.
function floorPainter() {
  const c = cv(1024, 1024), g = c.getContext('2d'), R = rng(31);
  const chips = ['#8f897e', '#b8ad99', '#5e5952', '#2a2826', '#cdc2ab', '#9c907a', '#dcd2bb', '#a4a29c'];
  let i = -1, tex = null;
  const chipsTo = (n) => { for (; i < n; i++) { const r = 0.7 + R() * R() * 3.4; g.globalAlpha = 0.35 + R() * 0.5; g.fillStyle = chips[(R() * chips.length) | 0]; g.beginPath(); g.ellipse(R() * 1024, R() * 1024, r, r * (0.5 + R() * 0.5), R() * 3, 0, 6.3); g.fill(); } };
  const half = () => {
    if (i >= 0) return;
    g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, 1024, 1024);
    for (let k = 0; k < 70; k++) { const t = R(); g.fillStyle = t < 0.5 ? 'rgba(214,204,182,0.18)' : 'rgba(246,242,230,0.2)'; g.beginPath(); g.ellipse(R() * 1024, R() * 1024, 40 + R() * 140, 30 + R() * 90, R() * 3, 0, 6.3); g.fill(); }
    i = 0; chipsTo(4500);
  };
  return {
    half,
    tex: () => (tex ??= (() => {
      half(); chipsTo(9000);
      g.globalAlpha = 1; g.fillStyle = 'rgba(150,138,112,0.55)'; g.fillRect(0, 0, 1024, 2); g.fillRect(0, 0, 2, 1024);
      return rep(ctex(c), 1 / 2.4);
    })()),
  };
}
function rockTex() { // dark grey sculpted climbing-wall panels (rw-25070524024), 3 m tile
  const c = cv(512, 512), g = c.getContext('2d', { willReadFrequently: true }), R = rng(57);
  g.fillStyle = '#625e58'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { const l = R() < 0.5 ? 60 + R() * 40 : 110 + R() * 50; g.fillStyle = `rgba(${l | 0},${(l * 1.01) | 0},${(l * 1.03) | 0},0.22)`; g.beginPath(); g.ellipse(R() * 512, R() * 512, 6 + R() * 38, 4 + R() * 22, R() * 3, 0, 6.3); g.fill(); }
  g.strokeStyle = 'rgba(25,26,28,0.55)'; g.lineWidth = 2;
  for (let i = 0; i < 40; i++) { g.beginPath(); let x = R() * 512, y = R() * 512; g.moveTo(x, y); for (let s = 0; s < 5; s++) { x += (R() - 0.5) * 60; y += (R() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = 'rgba(40,42,44,0.6)'; g.lineWidth = 3; for (let k = 0; k <= 512; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + (R() - 0.5) * 30, 512); g.stroke(); } // panel joints
  const im = g.getImageData(0, 0, 512, 512), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0);
  return rep(ctex(c), 1 / 3);
}
function rockNrm() { // relief normal map for the sculpted panels (same 3 m tile): blob heights + crack grooves + panel joints -> central-difference normals
  const N = 256, c = cv(N, N), g = c.getContext('2d', { willReadFrequently: true }), R = rng(58);
  g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 300; i++) {
    const x = R() * N, y = R() * N, rx = 5 + R() * R() * 46, ry = rx * (0.4 + R() * 0.6), a = R() * 3, up = R() < 0.62, l = up ? 255 : 0, al = 0.12 + R() * 0.3;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.scale(1, ry / rx);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, `rgba(${l},${l},${l},${al})`); gr.addColorStop(1, `rgba(${l},${l},${l},0)`); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 6.3); g.fill(); g.restore();
    }
  }
  g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 1.6;
  for (let i = 0; i < 26; i++) { let x = R() * N, y = R() * N; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { const R2 = rng(900 + i); g.beginPath(); let px = x + ox, py = y + oy; g.moveTo(px, py); for (let s = 0; s < 5; s++) { px += (R2() - 0.5) * 34; py += (R2() - 0.5) * 34; g.lineTo(px, py); } g.stroke(); } }
  g.fillStyle = 'rgba(0,0,0,0.55)'; for (let k = 0; k < N; k += 64) g.fillRect(k, 0, 2, N); // panel joints (0.75 m)
  const h = g.getImageData(0, 0, N, N).data, im = g.createImageData(N, N), o = im.data, H = (x, y) => h[(((y + N) % N) * N + ((x + N) % N)) * 4] / 255, S2 = 6;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * S2, dy = (H(x, y + 1) - H(x, y - 1)) * S2, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
    o[i] = (-dx / l * 0.5 + 0.5) * 255; o[i + 1] = (dy / l * 0.5 + 0.5) * 255; o[i + 2] = (1 / l * 0.5 + 0.5) * 255; o[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return rep(ctex(c, false), 1 / 3);
}
function cmuTex() { // painted CMU, 0.4 x 0.2 m blocks, running bond (512 px = 3.2 m)
  const c = cv(512, 512), g = c.getContext('2d', { willReadFrequently: true }), R = rng(23);
  g.fillStyle = '#b8b4ab'; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) for (let x = -(r % 2) * 32; x < 512; x += 64) { const t = 208 + Math.round((R() - 0.5) * 10); g.fillStyle = `rgb(${t},${t - 2},${t - 7})`; g.fillRect(x + 2, r * 32 + 2, 60, 28); }
  const im = g.getImageData(0, 0, 512, 512), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0);
  return rep(ctex(c), 1 / 3.2);
}
function mapleTex() { // maple strip flooring, boards along v (courtMarkings uv: x / 2, z / 8)
  const c = cv(256, 512), g = c.getContext('2d'), R = rng(41);
  for (let x = 0; x < 256; x += 8) {
    let y = -R() * 512;
    while (y < 512) { const L = 120 + R() * 260, t = 0.85 + R() * 0.25; g.fillStyle = `rgb(${(201 * t) | 0},${(157 * t) | 0},${(99 * t) | 0})`; g.fillRect(x, y, 8, L); g.fillStyle = 'rgba(80,50,20,0.35)'; g.fillRect(x, y, 8, 1.5); y += L; }
    g.fillStyle = 'rgba(80,50,20,0.25)'; g.fillRect(x, 0, 1, 512);
  }
  return ctex(c);
}
function perfTex() { // perforated metal guard: alpha map, 8 cm pitch (64 px = 0.32 m)
  const c = cv(64, 64), g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#000000';
  for (let y = 8; y < 64; y += 16) for (let x = (y % 32 === 8 ? 8 : 0); x <= 64; x += 16) { g.beginPath(); g.arc(x, y, 5.2, 0, 7); g.fill(); }
  const t = ctex(c, false); t.repeat.set(1 / 0.32, 1 / 0.32); return t;
}
function fuelRow(g, y, W, H) {
  g.fillStyle = '#07120a'; g.fillRect(0, y, W, H);
  const gr = g.createRadialGradient(W / 2, y + H / 2, 10, W / 2, y + H / 2, W / 2); gr.addColorStop(0, 'rgba(90,255,90,0.55)'); gr.addColorStop(1, 'rgba(40,200,60,0.15)'); g.fillStyle = gr; g.fillRect(0, y, W, H);
  g.font = 'italic bold 96px "Avenir Next", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = '#5cff4a'; g.shadowBlur = 28; g.fillStyle = '#dcffd0'; g.fillText('fuel', W / 2, y + H / 2 + 4); g.shadowBlur = 0;
}
function recwellRow(g, y, W, H) {
  g.fillStyle = '#0d0d0e'; g.fillRect(0, y, W, H); g.textBaseline = 'middle';
  g.font = 'bold 60px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'right'; g.fillStyle = '#cfb991'; g.letterSpacing = '6px'; g.fillText('PURDUE', W * 0.43, y + H / 2 + 3);
  g.font = 'bold 84px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#f4f2ec'; g.letterSpacing = '0px'; g.fillText('RecWell', W * 0.47, y + H / 2 + 3);
  g.fillStyle = '#cfb991'; g.fillRect(W * 0.448, y + 22, 4, H - 44);
}
function tvRow(g, y, W, H) { // four screens (256 x 128 each): intramurals, group fitness, climbing, Boiler Gold
  const R = rng(88), sc = [['#0f3d7a', '#3a8ce0', 'IM SPORTS'], ['#5a1a6a', '#e0508a', 'GROUP X'], ['#2a2a2a', '#d0a040', 'CLIMB ON'], ['#1a1a1a', '#cfb991', 'BOILER UP']];
  sc.forEach(([a, b, t], i) => {
    const x0 = i * 256, gr = g.createLinearGradient(x0, y, x0 + 256, y + H); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(x0, y, 256, H);
    for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(255,255,255,${0.08 + R() * 0.12})`; g.beginPath(); g.ellipse(x0 + R() * 256, y + R() * H, 10 + R() * 40, 6 + R() * 20, R() * 3, 0, 7); g.fill(); }
    g.font = 'bold 34px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText(t, x0 + 128, y + H * 0.62);
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(x0 + 60, y + H * 0.8, 136, 4);
    g.strokeStyle = '#050505'; g.lineWidth = 6; g.strokeRect(x0 + 3, y + 3, 250, H - 6);
  });
}
function clockRow(g, y, W, H) { // red LED clock (left 256 px) + a member-ID scanner screen (next 256 px)
  g.fillStyle = '#050505'; g.fillRect(0, y, W, H);
  g.font = 'bold 86px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff2a10'; g.shadowBlur = 16; g.fillStyle = '#ff3a20'; g.fillText('10:42', 128, y + H / 2 + 4); g.shadowBlur = 0;
  const gr = g.createLinearGradient(256, y, 512, y + H); gr.addColorStop(0, '#0d2a4a'); gr.addColorStop(1, '#1e6aa8'); g.fillStyle = gr; g.fillRect(256, y, 256, H);
  g.font = 'bold 28px "Helvetica Neue", Arial, sans-serif'; g.fillStyle = '#ffffff'; g.fillText('SCAN ID', 384, y + 46); g.fillStyle = '#cfb991'; g.fillRect(320, y + 74, 128, 30);
  for (let i = 0; i < 4; i++) { const x0 = 512 + i * 128, gg = g.createLinearGradient(x0, y, x0 + 128, y); gg.addColorStop(0, '#1a1a1a'); gg.addColorStop(1, '#2c2c2c'); g.fillStyle = gg; g.fillRect(x0, y, 128, H); }
}
const LEDC = [['#ff5a00', '#ff9a4a'], ['#12c23a', '#6cf08a'], ['#0a5cff', '#5aa0ff'], ['#ffb000', '#ffd060']];
function ledRow(g, y, W, H) { // four vertical LED bar colours (256 px each): saturated edges, paler core
  LEDC.forEach(([c, p], i) => { const x0 = i * 256, gr = g.createLinearGradient(x0, y, x0 + 256, y); gr.addColorStop(0, c); gr.addColorStop(0.5, p); gr.addColorStop(1, c); g.fillStyle = gr; g.fillRect(x0, y, 256, H); });
}
const ROWS = [
  { t: 'MULTI-ACTIVITY COURT', font: 'bold 68px "Helvetica Neue", Arial, sans-serif', fg: '#f4f4f2', bg: '#1b222d', sp: 8 },
  { draw: fuelRow },
  { draw: recwellRow },
  { t: 'MEMBER SERVICES', font: 'bold 66px "Helvetica Neue", Arial, sans-serif', fg: '#f2efe6', bg: '#111214', sp: 10 },
  { draw: tvRow },
  { draw: clockRow },
  { draw: ledRow },
  { t: 'CÓRDOVA RECREATIONAL SPORTS CENTER', font: 'bold 54px "Helvetica Neue", Arial, sans-serif', fg: '#cfb991', bg: '#121212', sp: 4 },
];
const NR = ROWS.length;
let ATLAS = null;
function atlas() {
  if (ATLAS) return ATLAS;
  const W = 1024, H = 128, c = cv(W / 2, H * NR / 2), g = c.getContext('2d'), uv = []; g.scale(0.5, 0.5); // world: half-res canvas, same drawing + uvs (5.3 -> 1.3 MB)
  ROWS.forEach((r, i) => {
    const v0 = 1 - (i + 1) / NR, v1 = 1 - i / NR;
    if (r.draw) { r.draw(g, i * H, W, H); uv.push({ u0: 0, u1: 1, v0, v1, aspect: W / H }); return; }
    g.fillStyle = r.bg; g.fillRect(0, i * H, W, H);
    g.font = r.font; g.letterSpacing = `${r.sp ?? 0}px`; g.fillStyle = r.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(r.t, W / 2, i * H + H / 2 + 3); g.letterSpacing = '0px';
    const w = Math.min(W - 8, g.measureText(r.t).width + 72);
    uv.push({ u0: (W - w) / 2 / W, u1: (W + w) / 2 / W, v0, v1, aspect: w / H });
  });
  ATLAS = { tex: ctex(c), uv };
  return ATLAS;
}
const sub = (i, a, b) => { const r = atlas().uv[i]; return { ...r, u0: r.u0 + (r.u1 - r.u0) * a, u1: r.u0 + (r.u1 - r.u0) * b, aspect: r.aspect * (b - a) }; };

// ---------- plan ----------
function* plan(K, live, ctx) { // world: a generator (yields between sections), so the mesh pass is built ~6 ms a frame
  const { LE1, rs0, rs1, ex, ez } = ctx;
  const R = rng(5150);
  const sU = (d) => (d * ex) / ez;                 // upper south glass (world z = BOX_SE z)
  const sI = (d) => sU(d) + 0.32;                  // decks / tracks inset from it
  const sS = (d) => (2 - d * ex) / -ez;            // ground south storefront (2 m recessed)
  const SN = LE1 - 0.1;                            // upper north wall face
  const buf = (k) => {
    if (typeof k !== 'string') return k;
    const B = K.buf(k, VC.has(k));
    if (VC.has(k) && B.c && !B._w) { const t = B.tri.bind(B); B.tri = (a, b, c, ua, ub, uc, col) => t(a, b, c, ua, ub, uc, col ?? [1, 1, 1]); B._w = 1; }
    return B;
  };
  const L = (s, d) => [s, -d];
  const P = (s, y, d) => [s, y, -d];
  /** quad with an intended normal n (local 3D) */
  const Q = (k, a, b, c, d, n, uvs, col) => {
    const B = buf(k), e1 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], e2 = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0) B.q(a, b, c, d, 1, 1, uvs, col);
    else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col);
  };
  const T = (k, a, b, c, n, uvs, col) => {
    const B = buf(k), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], t = uvs || [[0, 0], [1, 0], [0.5, 1]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0) B.tri(a, b, c, t[0], t[1], t[2], col); else B.tri(a, c, b, t[0], t[2], t[1], col);
  };
  const N3 = (n) => [n[0], 0, -n[1]];
  const nrm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  /** vertical quad a -> b ([s, d]) y0..y1 facing n ([s, d]); uv metres (u from u0) * su, sv */
  const vq = (k, a, b, y0, y1, n, col, u0 = 0, su = 1, sv = 1) => {
    const Ln = Math.hypot(b[0] - a[0], b[1] - a[1]);
    Q(k, P(a[0], y0, a[1]), P(b[0], y0, b[1]), P(b[0], y1, b[1]), P(a[0], y1, a[1]), N3(n), [[u0 * su, y0 * sv], [(u0 + Ln) * su, y0 * sv], [(u0 + Ln) * su, y1 * sv], [u0 * su, y1 * sv]], col);
  };
  /** convex polygon ([s, d]) at y, up or down; uv = (s, d) * sc */
  const fan = (k, p, y, down, col, sc = 1) => { for (let i = 1; i + 1 < p.length; i++) T(k, P(p[0][0], y, p[0][1]), P(p[i][0], y, p[i][1]), P(p[i + 1][0], y, p[i + 1][1]), [0, down ? -1 : 1, 0], [p[0], p[i], p[i + 1]].map(([s, d]) => [s * sc, d * sc]), col); };
  /** axis box in (s, y, d) */
  const bx = (k, s0, y0, d0, s1, y1, d1, col) => K.box(buf(k), (s0 + s1) / 2, (y0 + y1) / 2, -(d0 + d1) / 2, Math.abs(s1 - s0), Math.abs(y1 - y0), Math.abs(d1 - d0), 0, col);
  /** oriented box: centre (s, d), length along u ([s, d] unit), width across, y0..y1 */
  const ob = (k, s, d, u, len, wid, y0, y1, col) => K.box(buf(k), s, (y0 + y1) / 2, -d, len, y1 - y0, wid, Math.atan2(u[1], u[0]), col);
  /** box spanning a -> b ([s, d]) with thickness th */
  const seg = (k, a, b, y0, y1, th, col) => { const u = nrm([b[0] - a[0], b[1] - a[1]]); ob(k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, u, Math.hypot(b[0] - a[0], b[1] - a[1]), th, y0, y1, col); };
  const cyl = (k, s, d, r, y0, y1, n, col) => {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
      Q(k, P(s + Math.cos(a0) * r, y0, d + Math.sin(a0) * r), P(s + Math.cos(a1) * r, y0, d + Math.sin(a1) * r), P(s + Math.cos(a1) * r, y1, d + Math.sin(a1) * r), P(s + Math.cos(a0) * r, y1, d + Math.sin(a0) * r), N3([Math.cos(am), Math.sin(am)]), [[a0 * r, y0], [a1 * r, y0], [a1 * r, y1], [a0 * r, y1]], col);
    }
  };
  /** textured panel a -> b ([s, d]) facing n, y0..y1, atlas uv r */
  const panel = (k, a, b, y0, y1, n, r) => Q(k, P(a[0], y0, a[1]), P(b[0], y0, b[1]), P(b[0], y1, b[1]), P(a[0], y1, a[1]), N3(n), [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]]);
  /** atlas sign row i (or a sub-range object) centred at (s, d) facing n: height h centred at yc (mesh pass only) */
  const sign = (i, s, d, n, h, yc) => {
    if (!live) return;
    const r = typeof i === 'number' ? atlas().uv[i] : i, w = h * r.aspect, t = [-n[1], n[0]];
    panel('sign', [s - (t[0] * w) / 2, d - (t[1] * w) / 2], [s + (t[0] * w) / 2, d + (t[1] * w) / 2], yc - h / 2, yc + h / 2, n, r);
  };
  const C = (poly, y0, y1, o) => K.collide(poly.map(([s, d]) => L(s, d)), y0, y1, o);
  const Cr = (s0, d0, s1, d1, y0, y1, o) => C([[s0, d0], [s1, d0], [s1, d1], [s0, d1]], y0, y1, o);
  /** thin collider along a -> b ([s, d]) */
  const thin = (a, b, y0, y1, t = 0.15, o) => { const u = nrm([b[0] - a[0], b[1] - a[1]]), n = [-u[1] * t / 2, u[0] * t / 2]; C([[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], y0, y1, o); };
  const FL = { noNav: true, noProxy: true };

  // ======================= FLOOR =======================
  const GND = [[sS(2), 2], [30.2, 2], [30.2, 16], [sS(16), 16]], POCK = [[rs0, 0], [rs1, 0], [rs1, 2], [rs0, 2]];
  fan('floor', GND, 0, false); fan('floor', POCK, 0, false);
  C(GND, -0.3, 0, FL); C(POCK, -0.3, 0, FL);
  // black + gold inlay bands (rw-24965997414): two cross bands and the entrance axis
  const band = (a, b, w, y, col) => { const u = nrm([b[0] - a[0], b[1] - a[1]]), n = [-u[1] * w / 2, u[0] * w / 2]; fan('gloss', [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], y, false, col); };
  const inlay = (a, b) => { band(a, b, 0.24, 0.004, BLACK); const u = nrm([b[0] - a[0], b[1] - a[1]]); for (const o of [-0.2, 0.2]) band([a[0] - u[1] * o, a[1] + u[0] * o], [b[0] - u[1] * o, b[1] + u[0] * o], 0.05, 0.005, GOLD); };
  inlay([sS(6.2) + 0.25, 6.2], [rs0 - 1.3, 6.2]); inlay([sS(11.0) + 0.25, 11.0], [29.9, 11.0]); inlay([5.9, 5.05], [5.9, 15.8]);

  yield;
  // ======================= VESTIBULE + STOREFRONT =======================
  const DW = [[3.4, 5.6], [5.8, 8.0]], DI = [[3.7, 5.6], [5.8, 8.0]], VS = 8.2, VD = 4.8, VH = 3.0;
  for (const [a, b] of DW) K.doubleGlassDoors(L(a, 2.06), L(b, 2.06), { y1: 2.5, frameMat: 'silver', glass: 'glass', thick: 0.12 });
  for (const [a, b] of DI) K.doubleGlassDoors(L(a, VD), L(b, VD), { y1: 2.5, frameMat: 'silver', glass: 'glass', thick: 0.12 });
  fan('paint', [[sS(2), 2], [VS, 2], [VS, VD], [sS(VD), VD]], 0.008, false, RUBBER); // walk-off mat
  // inner glass line: side lite, mullion, transom; painted head above
  vq('glass', [sS(VD), VD], [3.7, VD], 0, 2.5, [0, 1]); vq('glass', [sS(VD), VD], [VS, VD], 2.55, VH, [0, 1]);
  bx('silver', 5.6, 0, VD - 0.06, 5.8, VH, VD + 0.06); bx('silver', sS(VD), 2.5, VD - 0.05, VS, 2.56, VD + 0.05);
  bx('gloss', sS(VD) - 0.05, VH, VD - 0.1, VS + 0.1, GH, VD + 0.1, WHITE);
  // side glass at s = VS; header above
  vq('glass', [VS, 2.1], [VS, VD], 0, VH, [1, 0]); bx('silver', VS - 0.05, 0, VD - 0.08, VS + 0.05, VH, VD); bx('silver', VS - 0.05, 0, 2.05, VS + 0.05, VH, 2.15);
  bx('gloss', VS - 0.1, VH, 2.05, VS + 0.1, GH, VD - 0.1, WHITE);
  fan('ceiling', [[sS(2), 2], [VS, 2], [VS, VD], [sS(VD), VD]], VH, true);
  for (const s of [4.5, 6.9]) fan('led', [[s - 0.3, 3.1], [s + 0.3, 3.1], [s + 0.3, 3.7], [s - 0.3, 3.7]], VH - 0.01, true);
  // colliders: outer glass line d = 2 (doors open below 2.5), inner line, side glass
  thin([sS(2) - 0.2, 2], [3.4, 2], 0, GH); thin([5.6, 2], [5.8, 2], 0, GH); thin([8.0, 2], [rs0, 2], 0, GH); thin([rs1, 2], [LE1, 2], 0, GH);
  for (const [a, b] of DW) thin([a, 2], [b, 2], 2.5, GH);
  thin([sS(VD) - 0.2, VD], [3.7, VD], 0, GH); thin([5.6, VD], [5.8, VD], 0, GH); thin([8.0, VD], [VS + 0.08, VD], 0, GH);
  for (const [a, b] of DI) thin([a, VD], [b, VD], 2.5, GH);
  thin([VS, 2], [VS, VD], 0, GH);
  thin([sS(2), 2], [sS(10.3), 10.3], 0, GH);                       // south storefront (z = -130.5)
  thin([rs0, 0], [rs1, 0], 0, CEIL); thin([rs0, 0], [rs0, 2], 0, GH); thin([rs1, 0], [rs1, 2], 0, GH); // rock bays + returns
  thin([0, 0], [rs0, 0], DK, CEIL); thin([rs1, 0], [LE1, 0], DK, CEIL); thin([0, 0], [sU(16), 16], DK, CEIL); // upper glass + south wall
  if (!live) for (const s of [4.5, 6.9]) { const a = K.toW(s, 0.6), b = K.toW(s, -7); K.navOpen.push([a[0], a[1], b[0], b[1], 1.8]); }

  yield;
  // ======================= COLUMNS =======================
  for (const [s, d] of [[7.5, 11.65], [12, 11.65], [19, 11.65], [25.2, 11.65]]) { // silver on black bases (rw-24965997414)
    cyl('silver', s, d, 0.3, 0.9, CEIL, 14); cyl('gloss', s, d, 0.38, 0, 0.9, 14, BLACK); fan('gloss', Array.from({ length: 14 }, (_, i) => [s + Math.cos(i * 0.4488) * 0.38, d + Math.sin(i * 0.4488) * 0.38]), 0.9, false, BLACK);
    Cr(s - 0.38, d - 0.38, s + 0.38, d + 0.38, 0, CEIL);
  }
  for (const [s, d] of ctx.cols) Cr(s - 0.28, d - 0.28, s + 0.28, d + 0.28, 0, CEIL); // the shell's white columns (drawn by cordova.js)

  yield;
  // ======================= DECKS (level 2) =======================
  const D5 = sS(5.5) + 1.5, D12 = sS(12) + 1.5;
  // stair hole in the east deck (see STAIR): s SB0..30.2, d ZB..16
  const RH = DK / 34, TD = 0.29, SW0 = 27.4, SB0 = 27.55, SB1 = 28.85, SA0 = 29.0, SA1 = 30.18, ZB = 9.4, ZL = ZB + 16 * TD, ZN = 15.98, LY = 17 * RH;
  const decks = [
    [[sI(0.3), 0.3], [rs0, 0.3], [rs0, 2], [sI(2), 2]], [[sI(2), 2], [15.2, 2], [15.2, 5.5], [sI(5.5), 5.5]],
    [[sI(5.5), 5.5], [D5, 5.5], [D12, 12], [sI(12), 12]], [[sI(12), 12], [25.5, 12], [25.5, 16], [sI(16), 16]],
    [[rs1, 0.3], [SN, 0.3], [SN, 2], [rs1, 2]], [[25.5, 2], [SN, 2], [SN, ZB], [25.5, ZB]],
    [[25.5, ZB], [SB0, ZB], [SB0, 16], [25.5, 16]], [[30.2, ZB], [SN, ZB], [SN, 16], [30.2, 16]],
  ];
  for (const p of decks) { fan('floor', p, DK, false); C(p, DK - 0.3, DK, FL); } // terrazzo carries up onto the decks
  for (const p of [[[sS(2), 2], [15.2, 2], [15.2, 5.5], [sS(5.5), 5.5]], [[sS(5.5), 5.5], [D5, 5.5], [D12, 12], [sS(12), 12]], [[sS(12), 12], [25.5, 12], [25.5, 16], [sS(16), 16]], [[25.5, 2], [30.2, 2], [30.2, ZB], [25.5, ZB]], [[25.5, ZB], [SB0, ZB], [SB0, 16], [25.5, 16]]]) fan('ceiling', p, GH, true);
  /** deck guard a -> b: perforated panel on silver posts, steel cap rail, collider */
  const guard = (a, b, n) => {
    vq('perf', a, b, DK + 0.1, DK + 1.0, n, undefined, 0, 1, 1);
    K.beam(buf('silver'), P(a[0], DK + 1.07, a[1]), P(b[0], DK + 1.07, b[1]), 0.06);
    const Ln = Math.hypot(b[0] - a[0], b[1] - a[1]), np = Math.max(1, Math.round(Ln / 1.5));
    for (let k = 0; k <= np; k++) { const f = k / np, q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; K.beam(buf('silver'), P(q[0], DK, q[1]), P(q[0], DK + 1.07, q[1]), 0.045); }
    thin(a, b, DK, DK + 1.07, 0.1, { surface: 'metal', noNav: true });
  };
  // void edge: yellow fascia, guard
  const EDGE = [[rs0, 0.3], [rs0, 2], [15.2, 2], [15.2, 5.5], [D5, 5.5], [D12, 12], [25.5, 12], [25.5, 2], [rs1, 2], [rs1, 0.3]];
  for (let i = 0; i + 1 < EDGE.length; i++) {
    const a = EDGE[i], b = EDGE[i + 1], t = nrm([b[0] - a[0], b[1] - a[1]]), n = [t[1], -t[0]];
    const a2 = [a[0] + n[0] * 0.01, a[1] + n[1] * 0.01], b2 = [b[0] + n[0] * 0.01, b[1] + n[1] * 0.01];
    vq('gloss', a2, b2, GH, DK + 0.04, n, YEL);
    guard(a, b, n);
  }
  // cardio machines: treadmills along the east glass, bikes along the south glass and the balcony (2nd-floor photo)
  const machine = (s, d, u, kind) => {
    const len = kind ? 1.25 : 1.9, v = [-u[1], u[0]], f = (o) => [s + u[0] * o, d + u[1] * o];
    ob('gloss', s, d, u, len, 0.78, DK, DK + 0.28, DGREY);
    if (!kind) ob('gloss', s - u[0] * 0.1, d - u[1] * 0.1, u, len - 0.5, 0.52, DK + 0.28, DK + 0.3, RUBBER);
    else { const q = f(-0.25); ob('gloss', q[0], q[1], u, 0.32, 0.28, DK + 0.75, DK + 0.85, BLACK); const r = f(-0.25); ob('silver', r[0], r[1], u, 0.08, 0.08, DK + 0.28, DK + 0.78); }
    for (const sd of [-0.32, 0.32]) { const q = f(len / 2 - 0.12); ob('silver', q[0] + v[0] * sd, q[1] + v[1] * sd, u, 0.06, 0.06, DK + 0.28, DK + 1.3); }
    const c0 = f(len / 2 - 0.05); ob('gloss', c0[0], c0[1], u, 0.22, 0.7, DK + 1.25, DK + 1.5, BLACK);
    const c1 = f(len / 2 - 0.17); ob('gloss', c1[0], c1[1], u, 0.02, 0.36, DK + 1.3, DK + 1.48, CYAN);
    const h = len / 2, w = 0.4, cs = [[-h, -w], [h, -w], [h, w], [-h, w]].map(([a, b]) => [s + u[0] * a + v[0] * b, d + u[1] * a + v[1] * b]);
    C(cs, DK, DK + 1.5, { noNav: true });
  };
  for (let s = sI(1.6) + 1.0; s < rs0 - 0.9; s += 1.35) machine(s, 1.6, [0, -1], 0);
  for (let s = rs1 + 0.9; s < SN - 1.0; s += 1.35) machine(s, 1.6, [0, -1], 0);
  for (let s = 26.6; s < SN - 1.0; s += 1.35) machine(s, 4.2, [0, -1], 1);
  for (let d = 6.6; d < 11.4; d += 1.2) machine(sI(d) + 0.9, d, nrm([-ez, ex]).map((v) => -v), 1);
  for (let s = 9.0; s < 24.6; s += 1.3) machine(s, 14.9, [0, -1], 1);

  yield;
  // ======================= RUNNING TRACK (level 3) =======================
  const T1o = (d) => sI(d), T1i = (d) => sI(d) + 3.2, TN = SN - 3.2;
  const legs = [
    { p: [[T1o(0.3), 0.3], [T1i(0.3), 0.3], [T1i(16), 16], [T1o(16), 16]], lane: (f) => [[T1o(0.3) + f, 0.3], [T1o(16) + f, 16]] },
    { p: [[T1i(0.3), 0.3], [15.2, 0.3], [15.2, 3.5], [T1i(3.5), 3.5]], lane: (f) => [[T1i(0.3), 0.3 + f], [15.2, 0.3 + f]] },
    { p: [[25.6, 0.3], [SN, 0.3], [SN, 3.5], [25.6, 3.5]], lane: (f) => [[25.6, 0.3 + f], [SN - f, 0.3 + f]] },
    { p: [[TN, 3.5], [SN, 3.5], [SN, 16], [TN, 16]], lane: (f) => [[SN - f, 0.3 + f], [SN - f, 16]] },
    { p: [[T1i(12.8), 12.8], [TN, 12.8], [TN, 16], [T1i(16), 16]], lane: (f) => [[T1i(16 - f), 16 - f], [TN, 16 - f]] },
  ];
  for (const g of legs) {
    fan('paint', g.p, TR, false, TRACKC); fan('ceiling', g.p, TR - 0.6, true); C(g.p, TR - 0.6, TR, FL);
    for (const f of [1.07, 2.14]) { const [a, b] = g.lane(f); band(a, b, 0.05, TR + 0.004, WHITE); }
  }
  const TE = [[[T1i(3.5), 3.5], [T1i(12.8), 12.8]], [[T1i(3.5), 3.5], [15.2, 3.5]], [[15.2, 3.5], [15.2, 0.3]], [[25.6, 0.3], [25.6, 3.5]], [[25.6, 3.5], [TN, 3.5]], [[TN, 3.5], [TN, 12.8]], [[TN, 12.8], [T1i(12.8), 12.8]]];
  for (const [a, b] of TE) {
    const t = nrm([b[0] - a[0], b[1] - a[1]]);
    for (const sg of [1, -1]) vq('gloss', a, b, TR - 0.6, TR + 0.02, [t[1] * sg, -t[0] * sg], WHITE);
    K.railing(L(...a), L(...b), { y0: TR, h: 1.07, glass: true, mat: 'silver', every: 1.6, noNav: true });
  }

  yield;
  // ======================= CLIMBING TOWER =======================
  const TWR = [[15.9, 2.6], [24.2, 2.2], [25.4, 5.5], [22.5, 8.2], [17.0, 7.6], [15.4, 5.0]];
  const cen = TWR.reduce((c, p) => [c[0] + p[0] / TWR.length, c[1] + p[1] / TWR.length], [0, 0]);
  const NL = 21, grid = [];
  for (let i = 0; i < TWR.length; i++) {
    const a = TWR[i], b = TWR[(i + 1) % TWR.length], Ln = Math.hypot(b[0] - a[0], b[1] - a[1]), t = nrm([b[0] - a[0], b[1] - a[1]]);
    let n = [t[1], -t[0]]; if ((a[0] + b[0]) / 2 - cen[0] < 0 === n[0] > 0 && Math.abs(n[0]) > 1e-3) n = [-n[0], -n[1]];
    if (((a[0] + b[0]) / 2 - cen[0]) * n[0] + ((a[1] + b[1]) / 2 - cen[1]) * n[1] < 0) n = [-n[0], -n[1]];
    const nc = Math.max(2, Math.round(Ln / 0.7)), V = [];
    for (let k = 0; k <= nc; k++) {
      const col = [];
      for (let j = 0; j <= NL; j++) {
        const y = (TT * j) / NL, edge = k === 0 || k === nc, bulge = y > 3 ? 0.35 * Math.sin((y - 3) * 0.55 + i * 1.7) * Math.sin((Math.PI * k) / nc) : 0;
        const o = edge ? 0 : (R() - 0.65) * 0.4 + bulge, f = k / nc;
        col.push([a[0] + (b[0] - a[0]) * f + n[0] * o, y, a[1] + (b[1] - a[1]) * f + n[1] * o]);
      }
      V.push(col);
    }
    grid.push({ V, n, nc, Ln });
    for (let k = 0; k < nc; k++) for (let j = 0; j < NL; j++) {
      const p = (kk, jj) => P(V[kk][jj][0], V[kk][jj][1], V[kk][jj][2]), uv = (kk, jj) => [(kk / nc) * Ln, V[kk][jj][1]];
      T('rock', p(k, j), p(k + 1, j), p(k + 1, j + 1), N3(n), [uv(k, j), uv(k + 1, j), uv(k + 1, j + 1)]);
      T('rock', p(k, j), p(k + 1, j + 1), p(k, j + 1), N3(n), [uv(k, j), uv(k + 1, j + 1), uv(k, j + 1)]);
    }
  }
  fan('paint', TWR, TT, false, DGREY);
  C(TWR, 0, TT, { surface: 'concrete' });
  if (live) { // holds on every face, routes of one colour, top-rope lines
    for (let h = 0; h < 320; h++) {
      const gi = Math.floor(R() * grid.length), g = grid[gi], k = Math.min(g.nc - 1, Math.floor(R() * g.nc)), j = Math.min(NL - 1, Math.floor(R() * (NL - 1)));
      const fu = R(), fv = R(), A = g.V[k][j], B2 = g.V[k + 1][j], C2 = g.V[k][j + 1], p = [A[0] + (B2[0] - A[0]) * fu + (C2[0] - A[0]) * fv, A[1] + (C2[1] - A[1]) * fv, A[2] + (B2[2] - A[2]) * fu + (C2[2] - A[2]) * fv];
      const sz = 0.1 + R() * R() * 0.32, route = (gi * 3 + Math.floor((p[0] + p[2]) * 0.8)) % HOLD.length;
      K.box(buf('gloss'), p[0] + g.n[0] * 0.04, p[1], -(p[2] + g.n[1] * 0.04), sz, sz * (0.5 + R() * 0.6), sz * 0.6, Math.atan2(g.n[1], g.n[0]) + (R() - 0.5), HOLD[route]);
    }
    for (const [gi, f] of [[0, 0.2], [0, 0.45], [0, 0.7], [1, 0.5], [2, 0.5], [3, 0.35], [3, 0.7], [4, 0.4], [5, 0.5]]) {
      const g = grid[gi], k = Math.round(f * g.nc), top = g.V[k][NL], bot = g.V[k][0];
      K.beam(buf('gloss'), P(top[0] + g.n[0] * 0.5, TT + 0.1, top[2] + g.n[1] * 0.5), P(bot[0] + g.n[0] * 1.1, 0.3, bot[2] + g.n[1] * 1.1), 0.025, gi % 2 ? RED : WHITE);
      K.beam(buf('silver'), P(top[0], TT - 0.05, top[2]), P(top[0] + g.n[0] * 0.55, TT + 0.15, top[2] + g.n[1] * 0.55), 0.06);
    }
  }
  // CMU parapet with a cap, blue mats inside
  const ENC = [[15.75, 0.1], [24.35, 0.1], [24.35, 2.05], [26.9, 2.4], [27.4, 5.6], [23.4, 9.9], [16.5, 9.4], [13.9, 5.6], [14.5, 2.05], [15.75, 2.05]];
  for (let i = 0; i < ENC.length; i++) { const a = ENC[i], b = ENC[(i + 1) % ENC.length]; if (i === ENC.length - 1) continue; seg('cmug', a, b, 0, 1.3, 0.2); seg('paint', a, b, 1.3, 1.36, 0.26, LGREY); }
  seg('cmug', ENC[ENC.length - 1], ENC[0], 0, 1.3, 0.2);
  const ENC_A = [[15.75, 0.1], [24.35, 0.1], [24.35, 2.05], [15.75, 2.05]], ENC_B = [[14.5, 2.05], [26.9, 2.4], [27.4, 5.6], [23.4, 9.9], [16.5, 9.4], [13.9, 5.6]];
  fan('paint', ENC_A, 0.22, false, BLUE); fan('paint', ENC_B, 0.22, false, BLUE);
  C(ENC_A, 0, 1.36); C(ENC_B, 0, 1.36);

  yield;
  // ======================= GROUND WALLS =======================
  const SB = [1 / 1.9, 1 / 0.95];
  vq('brick', [sS(16), 15.99], [12.5, 15.99], 0, GH, [0, -1], undefined, sS(16), SB[0], SB[1]);
  vq('brick', [27.5, 15.99], [30.2, 15.99], 0, GH, [0, -1], undefined, 27.5, SB[0], SB[1]);
  vq('brick', [12.5, 15.99], [27.5, 15.99], 4.4, GH, [0, -1], undefined, 12.5, SB[0], SB[1]);
  { const a = [sS(10.3), 10.3], b = [sS(16), 16], t = nrm([b[0] - a[0], b[1] - a[1]]); vq('brick', a, b, 0, GH, [t[1], -t[0]], undefined, 0, SB[0], SB[1]); bx('silver', a[0] - 0.06, 0, a[1] - 0.06, a[0] + 0.06, GH, a[1] + 0.06); }
  vq('paint', [30.18, 2], [30.18, 16], 0, GH, [-1, 0], LGREY);
  // gym glass (the glimpse): mullions every 2.5 m, sill
  vq('glass', [12.5, 15.97], [27.5, 15.97], 0.2, 4.4, [0, -1]);
  for (let s = 12.5; s <= 27.51; s += 2.5) bx('silver', s - 0.04, 0, 15.88, s + 0.04, 4.42, 15.99);
  bx('silver', 12.5, 4.38, 15.88, 27.5, 4.44, 15.99); bx('gloss', 12.5, 0, 15.86, 27.5, 0.2, 15.99, DGREY);
  // TV wall + clock on the brick (lobby photos)
  if (live) {
    const tv = (k, s0, y0) => { bx('gloss', s0 - 0.05, y0 - 0.05, 15.88, s0 + 1.85, y0 + 1.03, 15.98, BLACK); panel('sign', [s0, 15.87], [s0 + 1.8, 15.87], y0, y0 + 0.98, [0, -1], sub(4, k / 4, (k + 1) / 4)); };
    tv(0, 7.4, 3.25); tv(1, 9.3, 3.25); tv(2, 7.4, 2.17); tv(3, 9.3, 2.17);
    bx('gloss', 10.4 - 0.05, 4.3, 15.9, 11.6 + 0.05, 4.82, 15.98, BLACK); panel('sign', [10.4, 15.89], [11.6, 15.89], 4.33, 4.79, [0, -1], sub(5, 0, 0.25));
  }

  yield;
  // ======================= FRONT DESK =======================
  { const s0 = 10, s1 = 14, d0 = 8, d1 = 8.8, H = 1.08;
    bx('gloss', s0, 0.1, d0, s1, H - 0.04, d1, WHITE); bx('gloss', s0 + 0.04, 0, d0 + 0.04, s1 - 0.04, 0.1, d1 - 0.04, BLACK);
    bx('gloss', s0 - 0.01, 0.62, d0 - 0.01, s1 + 0.01, 0.78, d0 + 0.05, GOLD);
    for (const [a, b] of [[s0, s0 + 0.8], [s1 - 0.8, s1]]) { bx('gloss', a, 0.1, d1, b, 0.9, 10.0, WHITE); bx('silver', a - 0.02, 0.9, d1, b + 0.02, 0.94, 10.02); }
    bx('silver', s0 - 0.04, H - 0.04, d0 - 0.06, s1 + 0.04, H, d1 + 0.02); bx('gloss', s0 + 0.8, 0.72, d1, s1 - 0.8, 0.76, 9.6, WHITE);
    for (const s of [10.9, 12, 13.1]) { bx('gloss', s - 0.28, 0.9, 8.55, s + 0.28, 1.25, 8.58, BLACK); bx('gloss', s - 0.25, 0.93, 8.54, s + 0.25, 1.22, 8.55, CYAN); bx('silver', s - 0.03, 0.76, 8.58, s + 0.03, 0.92, 8.64); }
    sign(2, 12, d0 - 0.02, [0, -1], 0.34, 0.4);
    Cr(s0, d0, s1, d1, 0, H); Cr(s0, d1, s0 + 0.8, 10.0, 0, 0.94); Cr(s1 - 0.8, d1, s1, 10.0, 0, 0.94);
    for (const s of [10.9, 12.9]) K.chair(s, -9.3, { yaw: 0, mat: 'olive', legMat: 'silver' });
    // hanging MEMBER SERVICES sign (both faces) on cables
    for (const s of [11.2, 12.8]) K.beam(buf('silver'), P(s, 3.65, 8.4), P(s, GH + 0.6, 8.4), 0.012);
    bx('gloss', 10.85, 3.25, 8.36, 13.15, 3.7, 8.44, BLACK); sign(3, 12, 8.35, [0, -1], 0.4, 3.475); sign(3, 12, 8.45, [0, 1], 0.4, 3.475);
  }
  // directory totem by the entrance axis
  { const s = 8.4, d = 6.6; bx('gloss', s - 0.35, 0, d - 0.12, s + 0.35, 1.9, d + 0.12, BLACK); sign(2, s, d - 0.13, [0, -1], 0.17, 1.72);
    for (let k = 0; k < 6; k++) bx('gloss', s - 0.28, 0.6 + k * 0.17, d - 0.135, s + 0.28, 0.6 + k * 0.17 + 0.07, d - 0.125, [HOLD[k][0] * 0.6, HOLD[k][1] * 0.6, HOLD[k][2] * 0.6]);
    Cr(s - 0.35, d - 0.12, s + 0.35, d + 0.12, 0, 1.9); }

  yield;
  // ======================= LOUNGE + CAFE =======================
  K.loungeSeating(9.3, -13.4, { mat: 'olive', tableMat: 'wood' });
  for (const [s, d] of [[7.2, 12.4], [11.4, 12.4]]) { bx('paint', s - 0.3, 0, d - 0.3, s + 0.3, 0.42, d + 0.3, TAN); Cr(s - 0.3, d - 0.3, s + 0.3, d + 0.3, 0, 0.42); }
  for (const [s, d] of [[22.1, 11.7], [24.0, 14.3], [20.8, 14.3], [17.6, 14.3]]) K.table(s, -d, { r: 0.45, h: 0.74, chairs: 3, mat: 'wood', legMat: 'silver', chairMat: 'olive' });
  // fuel cafe counter on the north wall: green glow front, wood top, menu boards (lobby photo)
  { const s0 = 28.7, s1 = 29.6, d0 = 3.2, d1 = 8.2, H = 1.06;
    bx('gloss', s0, 0, d0, s1, H, d1, DGREY);
    if (live) panel('sign', [s0 - 0.01, d0 + 0.1], [s0 - 0.01, d1 - 0.1], 0.12, 0.98, [-1, 0], { ...atlas().uv[1] });
    bx('wood', s0 - 0.06, H, d0 - 0.04, s1 + 0.02, H + 0.05, d1 + 0.04);
    bx('gloss', 29.75, 1.0, 3.6, 30.15, 1.45, 4.3, BLACK); bx('gloss', 29.75, 0, 3.3, 30.15, 1.0, 8.1, LGREY);
    for (const d of [4.0, 5.6, 7.2]) { bx('gloss', 30.12, 2.1, d - 0.7, 30.17, 2.95, d + 0.7, BLACK); sign(1, 30.11, d, [-1, 0], 0.62, 2.53); }
    sign(1, 30.11, 5.6, [-1, 0], 0.7, 3.7);
    Cr(s0 - 0.06, d0 - 0.04, 30.2, d1 + 0.04, 0, H + 0.05);
    for (let d = d0 + 0.5; d < d1; d += 1.1) { bx('gloss', 28.0 - 0.17, 0.74, d - 0.17, 28.0 + 0.17, 0.79, d + 0.17, GOLD); bx('silver', 27.97, 0, d - 0.03, 28.03, 0.74, d + 0.03); }
  }

  yield;
  // ======================= STAIR (ground -> east deck) =======================
  // switchback in the NE corner under a hole in the east deck: flight A up north along the east wall, landing on the brick, flight B
  // back south onto the deck; solid white guard walls (west + between the flights) with steel handrails, 34 risers of 0.176 m.
  {
    const bS = (d) => DK - ((d - ZB) / (ZL - ZB)) * (DK - LY), topW = (d) => (d < ZL ? bS(d) : LY) + 1.0;
    const dY = ZB + (1.0 / (DK - LY)) * (ZL - ZB); // guard top crosses DK
    for (let i = 1; i <= 16; i++) {
      const a0 = ZB + (i - 1) * TD, a1 = a0 + TD, ya = i * RH, b1 = ZL - (i - 1) * TD, b0 = b1 - TD, yb = LY + i * RH;
      fan('paint', [[SA0, a0], [SA1, a0], [SA1, a1], [SA0, a1]], ya, false, TREAD); vq('paint', [SA0, a0], [SA1, a0], ya - RH, ya, [0, -1], WHITE);
      fan('gloss', [[SA0, a0], [SA1, a0], [SA1, a0 + 0.05], [SA0, a0 + 0.05]], ya + 0.003, false, DGREY);
      fan('paint', [[SB0, b0], [SB1, b0], [SB1, b1], [SB0, b1]], yb, false, TREAD); vq('paint', [SB0, b1], [SB1, b1], yb - RH, yb, [0, 1], WHITE);
      fan('gloss', [[SB0, b1 - 0.05], [SB1, b1 - 0.05], [SB1, b1], [SB0, b1]], yb + 0.003, false, DGREY);
      Cr(SA0, a0, SA1, a1, 0, ya, FL); Cr(SB0, b0, SB1, b1, 0, yb, FL);
    }
    vq('paint', [SA0, ZL], [SA1, ZL], 16 * RH, LY, [0, -1], WHITE); vq('paint', [SB0, ZB], [SB1, ZB], LY + 16 * RH, DK, [0, 1], WHITE); // top risers
    fan('paint', [[SB0, ZL], [SA1, ZL], [SA1, ZN], [SB0, ZN]], LY, false, TREAD); Cr(SB0, ZL, SA1, ZN, 0, LY, FL); // landing
    // guard walls: west (SW0..SB0, d ZB..ZN) and centre (SB1..SA0, d ZB..ZL), tops at pitch + 1.0
    const wall = (s0, s1, d1, wOut) => {
      const pts = [[ZB, topW(ZB)], [ZL, topW(ZL)]]; if (d1 > ZL) pts.push([d1, LY + 1]);
      for (let k = 0; k + 1 < pts.length; k++) {
        const [da, ya] = pts[k], [db, yb] = pts[k + 1];
        if (!wOut) Q('paint', P(s0, 0, da), P(s0, 0, db), P(s0, yb, db), P(s0, ya, da), [-1, 0, 0], undefined, WHITE); // west face (towards flight B)
        Q('paint', P(s1, 0, da), P(s1, 0, db), P(s1, yb, db), P(s1, ya, da), [1, 0, 0], undefined, WHITE);
        Q('paint', P(s0, ya, da), P(s1, ya, da), P(s1, yb, db), P(s0, yb, db), [0, 1, 0], undefined, WHITE);              // cap
        K.beam(buf('silver'), P((s0 + s1) / 2, ya + 0.05, da), P((s0 + s1) / 2, yb + 0.05, db), 0.03);
      }
      vq('paint', [s0, ZB], [s1, ZB], DK, topW(ZB), [0, -1], WHITE); if (d1 <= ZL) vq('paint', [s0, d1], [s1, d1], 0, topW(d1), [0, 1], WHITE);
      for (let k = 0; k < 8; k++) { const d0 = ZB + (k * (ZL - ZB)) / 8; Cr(s0, d0, s1, d0 + (ZL - ZB) / 8, 0, topW(d0)); }
      if (d1 > ZL) Cr(s0, ZL, s1, d1, 0, LY + 1);
    };
    wall(SB1, SA0, ZL, false);
    // west side: white stringer core up to the pitch line (atrium face clipped at the deck soffit), clear glass guard above it to
    // pitch + 1.0 with a steel cap rail; collider = the core + guard envelope (stepped)
    const dG = ZB + ((DK - GH) / (DK - LY)) * (ZL - ZB), SM = (SW0 + SB0) / 2;          // pitch line crosses GH
    Q('paint', P(SW0, 0, ZB), P(SW0, 0, dG), P(SW0, GH, dG), P(SW0, GH, ZB), [-1, 0, 0], undefined, WHITE);
    Q('paint', P(SW0, 0, dG), P(SW0, 0, ZL), P(SW0, LY, ZL), P(SW0, GH, dG), [-1, 0, 0], undefined, WHITE);
    vq('paint', [SW0, ZL], [SW0, ZN], 0, LY, [-1, 0], WHITE);
    sign(2, SW0 - 0.015, 12.6, [-1, 0], 0.62, 2.3); // PURDUE RecWell on the stair core (faces the cafe)
    // core reveals (shadow-gap strips just proud of the white): base gap, a stringer line 0.22 below the pitch, two panel joints
    { const x = SW0 - 0.006, tp = (d) => (d < dG ? GH : d < ZL ? GH - ((d - dG) / (ZL - dG)) * (GH - LY) : LY) - 0.22, n = [-1, 0, 0];
      vq('paint', [x, ZB], [x, ZN], 0.12, 0.15, [-1, 0], RV);
      for (const [da, db] of [[dG, ZL], [ZL, ZN]]) Q('paint', P(x, tp(da) - 0.03, da), P(x, tp(db) - 0.03, db), P(x, tp(db), db), P(x, tp(da), da), n, undefined, RV);
      for (const d of [10.3, 14.9]) vq('paint', [x, d - 0.015], [x, d + 0.015], 0.15, d < dG ? GH : tp(d) - 0.03, [-1, 0], RV);
      vq('paint', [SW0, ZB - 0.006], [SA0, ZB - 0.006], 0.12, 0.15, [0, -1], RV); vq('paint', [28.2 - 0.015, ZB - 0.006], [28.2 + 0.015, ZB - 0.006], 0.15, GH, [0, -1], RV); }
    Q('paint', P(SW0, DK, ZB), P(SB0, DK, ZB), P(SB0, LY, ZL), P(SW0, LY, ZL), [0, 1, 0], undefined, WHITE);
    Q('paint', P(SB0, 0, ZB), P(SB0, 0, ZL), P(SB0, LY, ZL), P(SB0, DK, ZB), [1, 0, 0], undefined, WHITE); // skirt between the treads fan('paint', [[SW0, ZL], [SB0, ZL], [SB0, ZN], [SW0, ZN]], LY, false, WHITE);
    Q('glass', P(SM, DK, ZB), P(SM, LY, ZL), P(SM, LY + 1, ZL), P(SM, DK + 1, ZB), [-1, 0, 0]); Q('glass', P(SM, LY, ZL), P(SM, LY, ZN), P(SM, LY + 1, ZN), P(SM, LY + 1, ZL), [-1, 0, 0]);
    for (const [da, db, ya, yb] of [[ZB, ZL, DK, LY], [ZL, ZN, LY, LY]]) { K.beam(buf('silver'), P(SM, ya + 1.03, da), P(SM, yb + 1.03, db), 0.035); K.beam(buf('silver'), P(SM, ya + 0.02, da), P(SM, yb + 0.02, db), 0.03); }
    for (const d of [ZB + 0.05, ZB + 1.6, ZB + 3.1, ZL, ZN - 0.05]) { const y = d < ZL ? bS(d) : LY; K.beam(buf('silver'), P(SM, y, d), P(SM, y + 1.03, d), 0.025); }
    for (let k = 0; k < 8; k++) { const d0 = ZB + (k * (ZL - ZB)) / 8; Cr(SW0, d0, SB0, d0 + (ZL - ZB) / 8, 0, topW(d0)); }
    Cr(SW0, ZL, SB0, ZN, 0, LY + 1);
    vq('paint', [SW0, ZB], [SA0, ZB], 0, GH, [0, -1], WHITE);                 // closes the core under flight B (atrium side)
    K.beam(buf('silver'), P(SA1 - 0.07, RH + 0.9, ZB), P(SA1 - 0.07, LY + 0.9, ZL), 0.025); // wall rail on the east wall
    // hole: slab edges GH..DK (white), deck guards with the gap at the top of flight B
    vq('paint', [SA0, ZB], [30.2, ZB], GH, DK, [0, 1], WHITE); vq('paint', [30.19, ZB], [30.19, 16], GH, DK, [-1, 0], WHITE); vq('paint', [SB0, 15.98], [30.2, 15.98], GH, DK, [0, -1], WHITE);
    T('paint', P(SB0 + 0.002, DK, ZB), P(SB0 + 0.002, GH, dG), P(SB0 + 0.002, DK, dG), [1, 0, 0], undefined, WHITE); Q('paint', P(SB0 + 0.002, GH, dG), P(SB0 + 0.002, GH, 16), P(SB0 + 0.002, DK, 16), P(SB0 + 0.002, DK, dG), [1, 0, 0], undefined, WHITE);
    guard([SA0, ZB], [30.2, ZB], [0, -1]); guard([30.2, ZB], [30.2, 15.95], [1, 0]); guard([(SW0 + SB0) / 2, dY], [(SW0 + SB0) / 2, 15.95], [-1, 0]);
  }

  yield;
  // ======================= UPPER WALLS =======================
  // grey to the yellow band at track level, white above (rw-24965997414)
  vq('paint', [sU(16), 15.99], [SN, 15.99], DK, 8.9, [0, -1], MGREY); vq('paint', [sU(16), 15.99], [SN, 15.99], 8.9, CEIL, [0, -1], UPW);
  vq('paint', [SN, 0.05], [SN, 15.99], DK, 8.9, [-1, 0], MGREY); vq('paint', [SN, 0.05], [SN, 15.99], 8.9, CEIL, [-1, 0], UPW);
  { const a = [sU(10.86), 10.86], b = [sU(16), 16], t = nrm([b[0] - a[0], b[1] - a[1]]); vq('paint', [a[0] + t[1] * 0.02, a[1]], [b[0] + t[1] * 0.02, b[1]], DK, CEIL, [t[1], -t[0]], UPW); }
  bx('gloss', sU(16) + 0.05, 8.82, 15.92, SN, 9.2, 15.99, YEL); bx('gloss', SN - 0.07, 8.82, 0.3, SN, 9.2, 15.95, YEL);
  // MAC doors (wood, double) and the court windows above the track
  for (const s of [8.0, 20.5]) { bx('gloss', s - 0.1, DK, 15.86, s + 1.9, DK + 2.45, 15.99, LGREY); bx('wood', s, DK, 15.84, s + 0.88, DK + 2.35, 15.9); bx('wood', s + 0.92, DK, 15.84, s + 1.8, DK + 2.35, 15.9); for (const x of [s + 0.75, s + 1.05]) bx('silver', x - 0.02, DK + 0.9, 15.8, x + 0.02, DK + 1.5, 15.84); }
  sign(0, 21.4, 15.85, [0, -1], 0.55, DK + 3.0);
  sign(7, 15.5, 15.9, [0, -1], 0.5, 12.0 - 0.95);
  { const y0 = 11.6, y1 = 14.7, s0 = 9.0, s1 = 30.0; bx('gloss', s0, y0, 15.93, s1, y1, 15.97, DGLASS);
    for (let s = s0; s <= s1 + 0.01; s += 1.5) bx('silver', s - 0.035, y0, 15.88, s + 0.035, y1, 15.93);
    for (const y of [y0, (y0 + y1) / 2, y1]) bx('silver', s0, y - 0.035, 15.88, s1, y + 0.035, 15.93); }
  sign(2, SN - 0.03, 8.5, [-1, 0], 1.1, 12.9);
  // vertical LED bars (orange / green / blue / gold) at deck eye level with white sconces between (rw-24965997414); emissive, no lights
  if (live) {
    // one colour cell (a quarter of the row) per bar; staggered heights like the ref
    let k = 0; const bar = (a, b, n) => { const r = sub(6, ((k % 4) + 0.08) / 4, ((k % 4) + 0.92) / 4), yo = [0.3, 0, 0.45, 0.15][(k * 3) % 4]; panel('ledbar', a, b, DK + 0.9 + yo, DK + 2.3 + yo, n, r); k++; };
    for (let s = 5.6; s < SN - 0.5; s += 2.15) { if ((s > 7.6 && s < 10.2) || (s > 20.1 && s < 22.6)) continue; bar([s - 0.16, 15.96], [s + 0.16, 15.96], [0, -1]); if (s + 1.07 < SN - 0.5 && !(s + 1.07 > 7.6 && s + 1.07 < 10.2) && !(s + 1.07 > 20.1 && s + 1.07 < 22.6)) vq('led', [s + 1.0, 15.96], [s + 1.14, 15.96], DK + 1.7, DK + 2.4, [0, -1]); }
    for (let d = 1.2; d < 15.5; d += 2.4) { bar([SN - 0.02, d - 0.16], [SN - 0.02, d + 0.16], [-1, 0]); vq('led', [SN - 0.02, d + 1.13], [SN - 0.02, d + 1.27], DK + 1.7, DK + 2.4, [-1, 0]); }
  }

  yield;
  // ======================= CEILING =======================
  fan('ceiling', [[0, 0], [LE1, 0], [LE1, 16], [sU(16), 16]], CEIL, true);
  for (const d of [1.0, 4.4, 7.8, 11.2, 14.6]) K.fixtureStrip(L(sU(d) + 0.6, d), L(SN - 0.6, d), CEIL, { w: 0.22, mat: 'led', housingMat: 'silver' });
  for (let s = 4.8; s < SN; s += 4.3) bx('paint', s - 0.16, CEIL - 0.55, (s >= 16 * ex / ez ? 0.05 : Math.min(15.9, Math.max(0.05, s * ez / ex))), s + 0.16, CEIL, 15.95, WHITE);

  yield;
  // ======================= GYM (seen through the glass) =======================
  { const g0 = 12.5, g1 = 27.5, gd0 = 16.0, gd1 = 44.5, GHt = 9.5;
    K.courtMarkings({ x0: 13, z0: -44, x1: 27, z1: -16.4 }, { floorMat: 'court', lineMat: 'ceiling', accentMat: 'wood', sport: 'basketball' });
    fan('court', [[g0, gd0 + 0.02], [g1, gd0 + 0.02], [g1, 16.4], [g0, 16.4]], 0.002, false);
    for (const [a, b, n] of [[[g0, gd0], [g0, gd1], [1, 0]], [[g1, gd0], [g1, gd1], [-1, 0]], [[g0, gd1], [g1, gd1], [0, -1]]]) {
      vq('cmu', a, b, 0, GHt, n, undefined, 0); vq('paint', [a[0] + n[0] * 0.01, a[1] + n[1] * 0.01], [b[0] + n[0] * 0.01, b[1] + n[1] * 0.01], 2.3, 2.75, n, BLUE);
    }
    vq('cmu', [g0, gd0 + 0.02], [g1, gd0 + 0.02], 4.45, GHt, [0, 1]);
    fan('paint', [[g0, gd0], [g1, gd0], [g1, gd1], [g0, gd1]], GHt, true, DGREY);
    K.trussBay({ x0: g0, z0: -gd1, x1: g1, z1: -gd0 }, GHt - 1.3, { mat: 'silver', spacing: 5.6, depth: 1.0, member: 0.1 });
    for (const d of [19, 24.5, 30, 35.5, 41]) K.fixtureStrip(L(g0 + 1.5, d), L(g1 - 1.5, d), GHt - 1.4, { w: 0.2, mat: 'led', housingMat: 'silver' });
    for (const [d, sg] of [[17.6, 1], [42.9, -1]]) { // backboards hung from the trusses
      const s = 20; bx('glass', s - 0.9, 2.9, d - 0.02, s + 0.9, 3.95, d + 0.02); bx('silver', s - 0.92, 2.88, d - 0.03, s + 0.92, 2.92, d + 0.03); bx('silver', s - 0.92, 3.93, d - 0.03, s + 0.92, 3.97, d + 0.03);
      bx('gloss', s - 0.3, 3.0, d - 0.025, s + 0.3, 3.4, d + 0.025, RED);
      cyl('gloss', s, d + sg * 0.32, 0.23, 3.03, 3.05, 12, [0.8, 0.2, 0.02]);
      K.beam(buf('silver'), P(s, 3.95, d), P(s, GHt - 1.3, d - sg * 1.5), 0.08); K.beam(buf('silver'), P(s, 3.4, d), P(s, GHt - 1.3, d - sg * 0.2), 0.06);
    }
    if (live) for (let s = g0 + 1; s < g1 - 1; s += 1.7) { bx('paint', s, 0, gd1 - 0.6, s + 1.2, 0.45, gd1 - 0.05, BLUE); }
  }

  yield;
  // ======================= LIGHTS =======================
  K.light(12, 11.9, -8, { color: 0xfff3e2, intensity: 64, distance: 32 });
  K.light(25, 11.9, -11, { color: 0xfff3e2, intensity: 64, distance: 32 });
  K.light(20, 4.0, -1.0, { color: 0xffe0ad, intensity: 18, distance: 14 });
  K.light(20, 4.0, -10.6, { color: 0xffeccc, intensity: 14, distance: 12 });
  K.light(6.0, 4.3, -6.5, { color: 0xfff0dc, intensity: 12, distance: 12 });
  K.light(11.0, 4.3, -12.6, { color: 0xffe2b8, intensity: 12, distance: 12 });
  K.light(20, 7.0, -24, { color: 0xf4f6ff, intensity: 30, distance: 30 });
  K.light(27.4, 4.3, -8.0, { color: 0xfff0dc, intensity: 12, distance: 12 });
  K.lightPool(6, -6.5, 2.6, { intensity: 0.12 }); K.lightPool(12, -8.4, 2.8, { intensity: 0.14 }); K.lightPool(9.3, -13.8, 3.0, { intensity: 0.14, color: 0xffd9a8 });
  K.lightPool(25.5, -12.5, 3.2, { intensity: 0.12, color: 0xffe2b8 }); K.lightPool(27.8, -5.6, 2.2, { intensity: 0.2, color: 0x8cff8c, sx: 0.6, sz: 1.4 });
  K.lightPool(20, -1.0, 3.2, { y: 0.24, intensity: 0.14, color: 0xffd9a0 }); K.lightPool(20, -26, 6, { intensity: 0.12, color: 0xf0f4ff });

  yield;
  // ======================= interiorBoxes (world-axis z slabs inside each convex region) =======================
  if (!live) {
    const slabs = (poly, y0, y1) => {
      const W = poly.map(([s, d]) => K.toW(s, -d)), zs = W.map((p) => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const xr = (z) => { const xs = []; for (let i = 0; i < W.length; i++) { const a = W[i], b = W[(i + 1) % W.length]; if ((a[1] - z) * (b[1] - z) <= 0 && a[1] !== b[1]) xs.push(a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])); } return xs.length ? [Math.min(...xs), Math.max(...xs)] : null; };
      for (let z = z0; z < z1 - 0.2; z += 2.5) {
        const za = z + 0.01, zb = Math.min(z1, z + 2.5) - 0.01, A = xr(za), B2 = xr(zb); if (!A || !B2) continue;
        const lo = Math.max(A[0], B2[0]) + 0.1, hi = Math.min(A[1], B2[1]) - 0.1; if (hi - lo < 0.3) continue;
        K.interiorBoxes.push({ min: [lo, K.baseY + y0, za], max: [hi, K.baseY + y1, zb] });
      }
    };
    slabs([[sS(2), 2], [SN, 2], [SN, 16], [sS(16), 16]], 0, CEIL);
    slabs([[sI(0.3), 0.3], [SN, 0.3], [SN, 16], [sI(16), 16]], DK, CEIL);
    slabs(POCK, 0, CEIL);
  }
}

/**
 * Build-result fields for the cordova module's east atrium: eager colliders / lights / interiorBoxes / navOpen + the lazy
 * `interior`. All in the module frame (the loader lifts them). brick: the module's brick material; ctx: { origin (the box SE
 * corner), e (fE unit direction), LE1, rs0, rs1, cols: [[s, d]] the shell's full-height columns }.
 */
export function cordovaInterior({ brick, ctx }) {
  // canvas textures as their own warm steps (each <= ~5 ms; the rock getter used to paint both rock canvases in one), and
  // one CMU canvas for both CMU materials
  const fl = floorPainter();
  let rk = null, rn = null, cm = null;
  const rockMap = () => (rk ??= rockTex()), rockNormal = () => (rn ??= rockNrm()), cmuMap = () => (cm ??= cmuTex());
  const materials = lazyMats({
    floor: () => S({ map: fl.tex(), roughness: 0.14, metalness: 0.02, envMapIntensity: 1.3, name: 'corec_int_tile' }),
    paint: () => S({ vertexColors: true, roughness: 0.85, name: 'corec_int_paint' }),
    gloss: () => S({ vertexColors: true, roughness: 0.3, metalness: 0.08, name: 'corec_int_gloss' }),
    brick: () => brick,
    silver: () => S({ color: 0xc9ccd0, metalness: 0.85, roughness: 0.28, name: 'corec_int_silver' }),
    glass: () => clearArchGlassMaterial({ tint: 0xd2e2e8, minAlpha: 0.08, maxAlpha: 0.6, name: 'corec_int_glass' }),
    perf: () => S({ color: 0xb4b8bc, metalness: 0.55, roughness: 0.42, alphaMap: perfTex(), transparent: true, depthWrite: false, name: 'corec_int_perf' }),
    rock: () => S({ map: rockMap(), normalMap: rockNormal(), normalScale: new Vector2(2.2, 2.2), roughness: 0.92, name: 'corec_int_rock' }),
    cmu: () => S({ map: cmuMap(), roughness: 0.9, name: 'corec_int_cmu' }),
    cmug: () => S({ map: cmuMap(), color: 0x8c8b88, roughness: 0.95, name: 'corec_int_cmu_grey' }), // split-face grey parapet (rw-25070524024)
    court: () => S({ map: mapleTex(), roughness: 0.35, name: 'corec_int_maple' }),
    ceiling: () => S({ color: 0xedede9, emissive: 0xfffcf4, emissiveIntensity: 0.14, roughness: 0.95, name: 'corec_int_ceiling' }), // emissive: stand-in for the bounce off the white ceiling
    led: () => S({ color: 0xffffff, emissive: 0xfff4e2, emissiveIntensity: 2.2, roughness: 0.4, name: 'corec_int_led' }),
    sign: () => S({ map: atlas().tex, emissiveMap: atlas().tex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.45, name: 'corec_int_sign' }),
    ledbar: () => S({ map: atlas().tex, emissiveMap: atlas().tex, emissive: 0xffffff, emissiveIntensity: 1.5, roughness: 0.4, name: 'corec_int_ledbar' }),
    wood: () => S({ color: 0xb98a56, roughness: 0.55, name: 'corec_int_wood' }),
    olive: () => S({ color: 0x77744a, roughness: 0.9, name: 'corec_int_olive' }),
  });
  const [ex, ez] = ctx.e, yaw = Math.atan2(-ez, ex);
  const pc = { ...ctx, ex, ez };
  const o = { origin: ctx.origin, yaw, materials, name: 'cordova-interior', baseY: BASE_Y };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, false, pc)); // world: unsliced (colliders now)
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  const out = { solids, boxes, interiorBoxes, lights, navOpen, group: null, tris: 0, draws: 0 };
  const W = (s, d, y) => { const p = D.toW(s, -d); return [p[0], p[1], BASE_Y + y]; };
  const entrances = [W(4.5, 2, 1.75), W(6.9, 2, 1.75), W(18, 0, 4), W(22, 0, 4), W(9, 0, 8), W(30, 0, 8)];
  const an = W(16, 8, 0);
  let building = null;
  out.interior = {
    warm: [fl.half, rockMap, rockNormal, materials], anchor: [an[0], an[1]], radius: 120, show: 12, see: 40, entrances, // see 40: past ~45 m the shell's vertex-coloured stand-in (fk) shows instead (far cost = old)
    // world: build in slices (~6 ms a frame); one build only (a re-entry gets the same promise)
    build: () => (building ??= (async () => {
      const K = createInterior({ ...o, meshOnly: true });
      await runPlan(plan(K, true, pc), 6);
      const { tris } = K.finish();
      K.group.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; }); // world: no sun-shadow streaks inside
      K.group.userData.tris = tris;
      out.group = K.group; out.tris = tris; out.draws = K.group.children.length;
      return { group: K.group };
    })()),
  };
  return out;
}
