// world: TREC turf hall interior (alt/world, round 9o). The Turf Recreation Exercise Center's single clear-span hall under nine
//   white tapered rigid frames: wall-to-wall green turf with yellow/white soccer markings (centre circle, halfway band, penalty
//   boxes, two portable goals), a pale concrete strip along the walls, cream liner band to 4.6 m with grey-padded pilasters at
//   the frame lines, white ribbed liner above with dark louvres, a row of small daylight windows under the eaves, the white
//   ribbed roof deck on purlins with 60 round high-bay pendants, a black divider net bunched under the roof at mid-length, a
//   roll-up door and man doors with EXIT signs, a scoreboard on the north end wall. Entered from the glazed NE vestibule
//   (trec.js) through a 2 m door in the hall's east wall.
//   References: data/raw/alt-fields-corec/web/flickr-purdue-turf-recreation-exercise-center/fl-000..018 (PurdueRecWell, all
//   rights reserved: needs-clearance; fl-009 elevated from the north end, fl-010/011 floor level toward the end walls).
//
// Lazy (hifi/hotspots.js "Lazy interiors"): plan() runs on a dry kit at load (colliders, lights, interiorBoxes, navOpen) and on
// a meshOnly kit on first approach (runPlan slices); it stays deterministic. Frame: local x across the hall (+x east), z along
// it from the north end wall (z 0) to the south end (z L), y above the module's floor (trec.js is lifted by the loader, so the
// kit's baseY is 0 and the colliders are relative). Canvas textures only.
import { DoubleSide, MeshStandardMaterial } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { canvasTex } from './g7-extras-kit.js';
import { rng } from './common.js';
import { currentTod } from '../../env/sky.js';

const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
function lazyMats(defs) {
  const o = {}, c = {};
  for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) });
  return o;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map((v) => v ** 2.2);

// ---------------------------------------------------------------- frame (must match trec.js: PTS, W / 2, EAVE, RIDGE, VR)
const PTS = [[-864.0, -172.75], [-865.35, -98.7]];
const HW = 21.5, EAVE = 10.5, RIDGE = 14.3, VH = 4.6;
const VRW = [[-845.8, -173.1], [-840.8, -172.9], [-840.9, -166.6], [-845.8, -166.6]];
const O = PTS[0], L = Math.hypot(PTS[1][0] - O[0], PTS[1][1] - O[1]);
const sy = (PTS[1][0] - O[0]) / L, cy = (PTS[1][1] - O[1]) / L, yaw = Math.atan2(sy, cy);
const toW = (x, z) => [O[0] + x * cy + z * sy, O[1] - x * sy + z * cy];
const toL = (wx, wz) => { const dx = wx - O[0], dz = wz - O[1]; return [dx * cy - dz * sy, dx * sy + dz * cy]; };
const VRL = VRW.map(([x, z]) => toL(x, z)); // NW, NE, SE, SW
const [V0, V1, V2, V3] = VRL;
const zAt = (p, q, x) => p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]);
const xAt = (p, q, z) => p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]);
const zN = (x) => zAt(V0, V1, x), zS = (x) => zAt(V3, V2, x);
const zD = (V1[1] + V2[1]) / 2, xD = (V1[0] + V2[0]) / 2; // vestibule east door centre (trec.js: c = L / 2 of that face)
const xW0 = xAt(V0, V3, 0);
export const TREC_F = { PTS, L, HW, EAVE, RIDGE, VH, cy, sy, yaw, toW, toL, VRW, VRL, zD, xD, zS: zS(HW), zN: zN(HW), xW0 };

const XI = 21.15, ZN = 0.35, ZS = L - 0.35, BAY = L / 10; // liner faces; rigid-frame bays (trec.js: 10 bays, windows at bay centres)
const SL = (RIDGE - EAVE) / HW, roofExt = (a) => RIDGE - Math.abs(a) * SL, DECK = (a) => roofExt(a) - 0.45, DK = DECK(XI);
const FX = 20.1, TZ0 = 1.0, TZ1 = L - 1.0, FL = TZ1 - TZ0, TY = 0.035, BI = 0.5; // turf; field boundary inset

// ---------------------------------------------------------------- canvas textures (mesh pass only)
const TW = 512, TH = 1024;
function turfTex() { // the whole carpet, x -FX..FX across (u), z TZ0..TZ1 down the canvas (v = 1 at TZ0); drawn in metres
  return canvasTex(TW, TH, (g) => { // 512 x 1024 (12.7 px/m, 2.8 MB with mips; was 1024 x 2048, 11.2 MB)
    const sx = TW / (2 * FX), sz = TH / FL, R = rng(91);
    g.setTransform(sx, 0, 0, sz, FX * sx, 0);
    // world: polish, darker olive carpet with brushed bands across the hall (refs fl-009/010), grain, and worn, infilled patches
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#47641e' : '#527128'; g.fillRect(-FX, (FL * i) / 16, 2 * FX, FL / 16 + 0.02); }
    for (let i = 0; i < 60; i++) { const x = (R() - 0.5) * 2 * FX, z = R() * FL, r = 1.5 + R() * 4, gr = g.createRadialGradient(x, z, 0, x, z, r); gr.addColorStop(0, R() < 0.6 ? 'rgba(18,30,14,0.09)' : 'rgba(110,140,70,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, z - r, 2 * r, 2 * r); }
    { // grain: one 256 px tile of specks, laid as a pattern (one blit instead of ~26k rects in the warm slice)
      const tc = document.createElement('canvas'); tc.width = tc.height = 256; const q = tc.getContext('2d');
      for (let i = 0; i < 5000; i++) { const k = R(); q.fillStyle = k < 0.45 ? 'rgba(16,34,12,0.22)' : k < 0.9 ? 'rgba(96,136,64,0.20)' : 'rgba(26,22,20,0.35)'; q.fillRect(R() * 256, R() * 256, 1 + R() * 1.3, 1 + R() * 2); }
      g.save(); g.setTransform(TW / 1024, 0, 0, TH / 2048, 0, 0); g.fillStyle = g.createPattern(tc, 'repeat'); g.fillRect(0, 0, 1024, 2048); g.restore(); // same specks per metre as at 1024 px
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(120,150,80,0.07)'; g.fillRect((R() - 0.5) * 2 * FX, R() * FL, 0.6 + R() * 2.4, 0.02 + R() * 0.02); } // brushed grain
    const W = '#f2f2ee', Y = '#e8c22a', lw = Math.max(0.1, 1.6 / sx), m = FL / 2, xa = -FX + BI, xb = FX - BI, za = BI, zb = FL - BI;
    const line = (c, x0, z0, x1, z1) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); };
    const rect = (c, x0, z0, x1, z1) => { g.strokeStyle = c; g.lineWidth = lw; g.strokeRect(x0, z0, x1 - x0, z1 - z0); };
    rect(W, xa, za, xb, zb);
    line(Y, xa, m, xb, m); line(W, xa, m - 0.8, xb, m - 0.8); line(W, xa, m + 0.8, xb, m + 0.8);
    g.strokeStyle = Y; g.lineWidth = lw; g.beginPath(); g.ellipse(0, m, 6.8, 6.8, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = Y; g.beginPath(); g.ellipse(0, m, 0.18, 0.18, 0, 0, Math.PI * 2); g.fill();
    for (const s of [-1, 1]) {
      line(Y, xa, m + s * 16, xb, m + s * 16);
      const e = s < 0 ? za : zb, d = s < 0 ? 1 : -1;
      rect(Y, -12, Math.min(e, e + d * 7), 12, Math.max(e, e + d * 7)); // penalty box
      rect(Y, -6, Math.min(e, e + d * 2.5), 6, Math.max(e, e + d * 2.5)); // goal area
      g.fillStyle = Y; g.beginPath(); g.ellipse(0, e + d * 5.5, 0.15, 0.15, 0, 0, Math.PI * 2); g.fill();
      for (const xs of [-1, 1]) { const x0 = xs < 0 ? xa + 1 : xb - 7; rect(W, x0, Math.min(e + d * 4, e + d * 7), x0 + 6, Math.max(e + d * 4, e + d * 7)); } // small-sided grids
    }
  }, { repeat: false });
}
function linerTex() { // 4 m x 14.4 m of wall (u = metres / 4, v = y / 14.4): cream band to 4.6 m, a grey ledge, white ribbed liner above
  return canvasTex(512, 1024, (g, w, h) => {
    const R = rng(93), py = (y) => h - (y / 14.4) * h, yc = py(4.6);
    g.fillStyle = '#ece7da'; g.fillRect(0, 0, w, yc); // ribbed liner (white-grey)
    for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(x, 0, 3, yc); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + 3, 0, 2, yc); }
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, py(9.4), w, 2); g.fillRect(0, py(12.8), w, 2);
    g.fillStyle = '#e3d6b8'; g.fillRect(0, yc, w, h - yc); // cream band (painted block / panel)
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},0.04)`; g.fillRect(R() * w, yc + R() * (h - yc), 2 + R() * 4, 1 + R() * 3); }
    g.fillStyle = 'rgba(90,80,60,0.18)'; for (let x = 0; x < w; x += 128) g.fillRect(x, yc, 2, h - yc); // 1 m panel seams
    g.fillStyle = '#9a9890'; g.fillRect(0, yc - 6, w, 9); // ledge at 4.6 m
  });
}
function deckTex() { // 1.2 m of ribbed roof deck: ribs at constant u (E-W across the hall)
  return canvasTex(256, 256, (g) => {
    const R = rng(95); g.fillStyle = '#e4e3de'; g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 64) { g.fillStyle = '#b9b8b2'; g.fillRect(x + 6, 0, 14, 256); g.fillStyle = '#f4f3ef'; g.fillRect(x + 20, 0, 4, 256); }
    for (let i = 0; i < 800; i++) { g.fillStyle = 'rgba(0,0,0,0.04)'; g.fillRect(R() * 256, R() * 256, 2 + R() * 4, 1 + R() * 2); }
  });
}
function windowTex() { // small two-light daylight window (emissive map)
  return canvasTex(256, 128, (g) => {
    g.fillStyle = '#3a3e44'; g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 2; i++) { const x = 10 + i * 121, gr = g.createLinearGradient(0, 10, 0, 118); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#dfe6ee'); g.fillStyle = gr; g.fillRect(x, 10, 115, 108); }
  }, { repeat: false });
}
function netTex() { // 1 m of black knotted netting (alpha), 10 cm diamonds
  return canvasTex(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128); g.strokeStyle = 'rgba(20,20,22,0.95)'; g.lineWidth = 3.6;
    for (let k = -128; k <= 256; k += 12.8) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 128, 128); g.stroke(); g.beginPath(); g.moveTo(k, 128); g.lineTo(k + 128, 0); g.stroke(); }
  });
}
const AW = 1024, AH = 512;
const UV = (r) => { const u0 = r[0] / AW, u1 = r[2] / AW, v0 = 1 - r[1] / AH, v1 = 1 - r[3] / AH; return [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]; };
const A = { board: [0, 0, 512, 200], exit: [512, 0, 768, 96] };
function atlasTex() { // scoreboard face, EXIT sign (map = emissiveMap)
  return canvasTex(AW, AH, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, AW, AH);
    const t = (s, x, y, px, c, f = 'bold') => { g.font = `${f} ${px}px Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y); };
    g.fillStyle = '#121418'; g.fillRect(4, 4, 504, 192); g.strokeStyle = '#3a3d42'; g.lineWidth = 4; g.strokeRect(6, 6, 500, 188);
    t('HOME', 90, 40, 30, '#f2f2f2'); t('GUEST', 422, 40, 30, '#f2f2f2'); t('PURDUE TREC', 256, 34, 22, '#d8b34a');
    t('00', 90, 120, 76, '#ff3a2a'); t('00', 422, 120, 76, '#ff3a2a'); t('20:00', 256, 110, 58, '#ffb22a'); t('PERIOD 1', 256, 168, 18, '#f2f2f2', '600');
    g.fillStyle = '#e8eae6'; g.fillRect(512, 0, 256, 96); g.fillStyle = '#c4161c'; g.fillRect(522, 10, 236, 76); t('EXIT', 640, 50, 58, '#ffffff');
  }, { repeat: false });
}

function mats() {
  const glow = (emissive, emissiveIntensity, emissiveMap = null) => S({ color: 0x000000, emissive, emissiveIntensity, emissiveMap, roughness: 1 });
  return lazyMats({
    turf: () => S({ map: turfTex(), roughness: 0.95 }),
    liner: () => S({ map: linerTex(), roughness: 0.85, emissive: 0x2a2822, emissiveIntensity: 1 }),
    paint: () => S({ vertexColors: true, roughness: 0.8 }),
    steel: () => S({ color: 0xc4c4c0, roughness: 0.55, metalness: 0.1, emissive: 0x6c6c69, emissiveIntensity: 1 }),
    // world: polish, the deck and frames face the turf, so the hemisphere's green ground colour tinted them: less diffuse, more neutral glow
    deck: () => { const t = deckTex(); return S({ map: t, color: 0x9c9b98, roughness: 0.85, emissive: 0xbebdb8, emissiveMap: t, emissiveIntensity: 0.62 }); },
    vinyl: () => S({ color: 0xb4b4b0, roughness: 0.9, emissive: 0xcfcfca, emissiveIntensity: 0.55 }),
    day: () => glow(0xdfe9f2, 1.3, windowTex()),
    light: () => glow(0xffffff, 9),
    housing: () => S({ color: 0x8a8c8e, roughness: 0.5, metalness: 0.3, emissive: 0x404244, emissiveIntensity: 1 }),
    net: () => S({ map: netTex(), color: 0x101012, transparent: true, depthWrite: false, roughness: 1 }),
    dark: () => S({ color: 0x232427, roughness: 0.7 }),
    atlas: () => { const t = atlasTex(); return S({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.6 }); },
    glass: () => S({ color: 0xb4c4cc, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, depthWrite: false }),
  });
}
/** daylight windows follow the time of day */
function todPump(M) {
  let last = '';
  return () => {
    const t = currentTod(); if (t === last) return; last = t;
    const day = t === 'night' ? 0.03 : t === 'sunset' ? 0.8 : t === 'overcast' ? 1.0 : t === 'morning' ? 1.2 : 1.4;
    M.day.emissive.set(t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : 0xdfe9f2); M.day.emissiveIntensity = day;
  };
}

// ---------------------------------------------------------------- the plan (dry kit at load, meshOnly kit in build)
function* plan(K, live) {
  const B = (k, c = false) => K.buf(k, c);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const tn = (Bk, a, b, c, n, col) => { const u = [[0, 0], [1, 0], [1, 1]]; if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.tri(a, b, c, u[0], u[1], u[2], col); else Bk.tri(a, c, b, u[0], u[2], u[1], col); };
  const C = {
    conc: lin(0xa7a5a0), cream: lin(0xe4d8bc), pad: lin(0x7c7f84), door: lin(0xbfc2c4), frame: lin(0x6f7276), white: lin(0xf0f0ee),
    brick: lin(0x9a5a48), vfloor: lin(0x8f8b85), ceil: lin(0xe9e7e1), mat: lin(0x2a2b2d), roll: lin(0xdcdcd8), black: lin(0x1a1b1d), ledge: lin(0x8e8c86),
  };
  /** vertical quad on x = c facing s (+1 / -1 along x), spanning z0..z1, y0..y1; uv = (z * us, y * vs) */
  const vx = (k, c, s, z0, z1, y0, y1, us = 1, vs = 1, col) => qn(B(k, !!col), [c, y0, z0], [c, y0, z1], [c, y1, z1], [c, y1, z0], [s, 0, 0], [[z0 * us, y0 * vs], [z1 * us, y0 * vs], [z1 * us, y1 * vs], [z0 * us, y1 * vs]], col);
  /** vertical quad on z = c facing s, spanning x0..x1 */
  const vz = (k, c, s, x0, x1, y0, y1, us = 1, vs = 1, col) => qn(B(k, !!col), [x0, y0, c], [x1, y0, c], [x1, y1, c], [x0, y1, c], [0, 0, s], [[x0 * us, y0 * vs], [x1 * us, y0 * vs], [x1 * us, y1 * vs], [x0 * us, y1 * vs]], col);
  const hq = (k, x0, z0, x1, z1, y, down, us = 1, col) => qn(B(k, !!col), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0 * us, z0 * us], [x1 * us, z0 * us], [x1 * us, z1 * us], [x0 * us, z1 * us]], col);
  const bx = (k, x0, y0, z0, x1, y1, z1, col) => K.box(B(k, !!col), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  /** image quad (uvs BL, BR, TR, TL) on x = c read from the s side / on z = c read from the s side */
  const imgX = (k, c, s, z0, z1, y0, y1, uvs) => { const [l, r] = s > 0 ? [z1, z0] : [z0, z1]; qn(B(k), [c, y0, l], [c, y0, r], [c, y1, r], [c, y1, l], [s, 0, 0], uvs); };
  const imgZ = (k, c, s, x0, x1, y0, y1, uvs) => { const [l, r] = s > 0 ? [x0, x1] : [x1, x0]; qn(B(k), [l, y0, c], [r, y0, c], [r, y1, c], [l, y1, c], [0, 0, s], uvs); };
  const U1 = [[0, 0], [1, 0], [1, 1], [0, 1]];
  /** convex polygon in the x-y plane at z = zc, extruded +-t along z (a frame web) */
  const plate = (k, pts, zc, t, col) => {
    const Bk = B(k, !!col), n = pts.length, F = pts.map(([x, y]) => [x, y, zc + t]), Bp = pts.map(([x, y]) => [x, y, zc - t]);
    for (let i = 1; i + 1 < n; i++) { tn(Bk, F[0], F[i], F[i + 1], [0, 0, 1], col); tn(Bk, Bp[0], Bp[i], Bp[i + 1], [0, 0, -1], col); }
    const cx = pts.reduce((s, p) => s + p[0], 0) / n, cyy = pts.reduce((s, p) => s + p[1], 0) / n;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, e = [pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]]; let nn = [e[1], -e[0], 0];
      if (((pts[i][0] + pts[j][0]) / 2 - cx) * nn[0] + ((pts[i][1] + pts[j][1]) / 2 - cyy) * nn[1] < 0) nn = [-nn[0], -nn[1], 0];
      qn(Bk, Bp[i], Bp[j], F[j], F[i], nn, null, col);
    }
  };
  const cr = (x0, z0, x1, z1, y0, y1, o) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);

  // ================================================================ floors: concrete strip, turf carpet
  hq('paint', -XI, ZN, XI, ZS, 0.02, false, 1, C.conc);
  qn(B('turf'), [-FX, TY, TZ0], [FX, TY, TZ0], [FX, TY, TZ1], [-FX, TY, TZ1], [0, 1, 0], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  hq('paint', XI - 0.01, zD - 1.0, HW + 0.02, zD + 1.0, 0.03, false, 1, C.conc); // threshold of the vestibule door
  cr(-XI, ZN, HW, ZS, -0.3, 0.02, { noNav: true, noProxy: true });
  yield;

  // ================================================================ liner walls (u = metres / 4, v = y / 14.4)
  const lu = 0.25, lv = 1 / 14.4;
  vx('liner', XI, -1, ZN, zD - 1.0, 0, 4.6, lu, lv); vx('liner', XI, -1, zD + 1.0, ZS, 0, 4.6, lu, lv); vx('liner', XI, -1, zD - 1.0, zD + 1.0, 2.4, 4.6, lu, lv);
  vx('liner', XI, -1, ZN, ZS, 4.6, DK, lu, lv);
  vx('liner', -XI, 1, ZN, ZS, 0, DK, lu, lv);
  for (const [z, s] of [[ZN, 1], [ZS, -1]]) {
    vz('liner', z, s, -XI, XI, 0, DK, lu, lv);
    const a = [-XI, DK, z], b = [XI, DK, z], c = [0, DECK(0), z], ua = [-XI * lu, DK * lv], ub = [XI * lu, DK * lv], uc = [0, DECK(0) * lv];
    if (dot(crs(sub(b, a), sub(c, a)), [0, 0, s]) >= 0) B('liner').tri(a, b, c, ua, ub, uc); else B('liner').tri(a, c, b, ua, uc, ub);
  }
  yield;

  // ================================================================ windows, louvres, girts, ledges
  const louvre = (ax, c, s, u0, u1, y0, y1) => {
    if (ax === 'x') vx('dark', c, s, u0, u1, y0, y1); else vz('dark', c, s, u0, u1, y0, y1);
    for (let y = y0 + 0.12; y < y1 - 0.05; y += 0.18) { if (ax === 'x') vx('steel', c + s * 0.015, s, u0 + 0.04, u1 - 0.04, y, y + 0.05); else vz('steel', c + s * 0.015, s, u0 + 0.04, u1 - 0.04, y, y + 0.05); }
  };
  for (const sd of [1, -1]) {
    const x = sd * (XI - 0.01), s = -sd;
    for (let i = 0; i < 10; i++) { const zc = BAY * (i + 0.5); imgX('day', x, s, zc - 1.1, zc + 1.1, 8.0, 8.9, U1); }
    for (const i of [1, 4, 7]) { const zc = BAY * (i + 0.5); louvre('x', x, s, zc - 1.2, zc + 1.2, 5.6, 7.6); }
    for (const y of [7.7, 9.25]) bx('steel', sd > 0 ? XI - 0.12 : -XI, y, ZN, sd > 0 ? XI : -XI + 0.12, y + 0.15, ZS);
    bx('paint', sd > 0 ? XI - 0.06 : -XI, 4.55, ZN, sd > 0 ? XI : -XI + 0.06, 4.66, ZS, C.ledge);
  }
  for (const [z, s, wins, lvs] of [[ZN, 1, [-12.04, 12.04], [-16, 16]], [ZS, -1, [-12.04, 0, 12.04], [-17.9, -10.75, 10.75, 17.9]]]) {
    const zz = z + s * 0.01;
    for (const c of wins) imgZ('day', zz, s, c - 1.2, c + 1.2, 8.1, 8.9, U1);
    for (const c of lvs) louvre('z', zz, s, c - 1.2, c + 1.2, 5.6, 7.6);
    for (const c of [-1.4, 1.4]) louvre('z', zz, s, c - 1.1, c + 1.1, 11.3, 12.2);
    for (const y of [7.7, 9.25]) bx('steel', -XI, y, s > 0 ? z : z - 0.12, XI, y + 0.15, s > 0 ? z + 0.12 : z);
    bx('paint', -XI, 4.55, s > 0 ? z : z - 0.06, XI, 4.66, s > 0 ? z + 0.06 : z, C.ledge);
  }
  yield;

  // ================================================================ rigid frames, pilasters, end-wall columns
  const YK = DK - 0.95, colW = (y) => 0.35 + (0.45 * y) / YK;
  const RA = [XI, 15, 8, 0], RD = [0.95, 0.75, 0.55, 0.5];
  for (let i = 1; i <= 9; i++) {
    const zf = BAY * i;
    for (const sd of [1, -1]) {
      const X = (a) => sd * a, top = (a) => DECK(a) - 0.02;
      plate('steel', [[X(XI), 4.66], [X(XI - colW(4.66)), 4.66], [X(XI - 0.8), YK], [X(XI), YK]], zf, 0.15);
      for (let k = 0; k < 3; k++) plate('steel', [[X(RA[k]), top(RA[k])], [X(RA[k + 1]), top(RA[k + 1])], [X(RA[k + 1]), top(RA[k + 1]) - RD[k + 1]], [X(RA[k]), top(RA[k]) - RD[k]]], zf, 0.13);
      plate('steel', [[X(XI - 0.8), YK - 1.3], [X(XI - 0.8), YK + 0.2], [X(XI - 3.2), top(XI - 3.2) - 0.86]], zf, 0.13); // haunch
      const door = sd > 0 && Math.abs(zf - L / 2) < 1.5; // the east man door at mid-length: no pilaster
      if (!door) {
        bx('paint', Math.min(X(XI - 0.4), X(XI)), 0, zf - 0.38, Math.max(X(XI - 0.4), X(XI)), 4.55, zf + 0.38, C.cream);
        bx('paint', Math.min(X(XI - 0.46), X(XI)), 0, zf - 0.42, Math.max(X(XI - 0.46), X(XI)), 1.8, zf + 0.42, C.pad);
        if (!live) cr(Math.min(X(XI - 0.46), X(XI)), zf - 0.42, Math.max(X(XI - 0.46), X(XI)), zf + 0.42, 0, 4.55, { noProxy: true });
      }
    }
    if (i % 3 === 0) yield;
  }
  for (const [z, s] of [[ZN, 1], [ZS, -1]]) for (const x of [-14.33, -7.17, 7.17, 14.33]) {
    const z0 = s > 0 ? z : z - 0.42, z1 = s > 0 ? z + 0.42 : z;
    bx('steel', x - 0.15, 4.66, s > 0 ? z : z - 0.25, x + 0.15, DECK(x) - 0.4, s > 0 ? z + 0.25 : z);
    bx('paint', x - 0.36, 0, s > 0 ? z : z - 0.36, x + 0.36, 4.55, s > 0 ? z + 0.36 : z, C.cream);
    bx('paint', x - 0.4, 0, z0, x + 0.4, 1.8, z1, C.pad);
    if (!live) cr(x - 0.4, z0, x + 0.4, z1, 0, 4.55, { noProxy: true });
  }
  yield;

  // ================================================================ roof: deck, purlins, ridge beam, bracing
  for (const sd of [1, -1]) {
    const a = [0, DECK(0), ZN], b = [sd * XI, DK, ZN], c = [sd * XI, DK, ZS], d = [0, DECK(0), ZS];
    qn(B('deck'), a, b, c, d, [-sd * SL, -1, 0], [[ZN / 1.2, 0], [ZN / 1.2, XI / 1.2], [ZS / 1.2, XI / 1.2], [ZS / 1.2, 0]]);
    for (let p = 0.75; p < XI - 0.5; p += 1.5) { const x = sd * p; bx('steel', x - 0.05, DECK(p) - 0.24, ZN, x + 0.05, DECK(p) - 0.03, ZS); }
    for (const [z0, z1] of [[ZN, BAY], [L - BAY, ZS]]) {
      const P = (a2, z) => [sd * a2, DECK(a2) - 0.3, z];
      K.beam(B('steel'), P(XI - 0.3, z0), P(1, z1), 0.05); K.beam(B('steel'), P(1, z0), P(XI - 0.3, z1), 0.05);
      K.beam(B('steel'), [sd * (XI - 0.1), 4.8, z0 + 0.2], [sd * (XI - 0.1), YK - 0.2, z1 - 0.2], 0.04); K.beam(B('steel'), [sd * (XI - 0.1), YK - 0.2, z0 + 0.2], [sd * (XI - 0.1), 4.8, z1 - 0.2], 0.04);
    }
  }
  bx('steel', -0.16, DECK(0) - 0.5, ZN, 0.16, DECK(0) - 0.02, ZS);
  yield;

  // ================================================================ 160 round LED high-bays close under the deck (world: polish, refs show a
  //   dense grid of bright discs rather than low black domes): 8 across, two per bay
  for (const x of [-18, -13, -8, -3, 3, 8, 13, 18]) {
    const yt = DECK(Math.abs(x)) - 0.26, yb = yt - 0.16, r0 = 0.3, r1 = 0.36, Hs = B('housing'), Lt = B('light');
    for (let i = 0; i < 20; i++) {
      const zc = BAY * (i / 2 + 0.25);
      for (let j = 0; j < 8; j++) {
        const a0 = (j / 8) * Math.PI * 2, a1 = ((j + 1) / 8) * Math.PI * 2;
        const p = (r, a, y) => [x + Math.cos(a) * r, y, zc + Math.sin(a) * r];
        qn(Hs, p(r1, a0, yb), p(r1, a1, yb), p(r0, a1, yt), p(r0, a0, yt), [Math.cos((a0 + a1) / 2), 0.3, Math.sin((a0 + a1) / 2)]);
        tn(Lt, [x, yb - 0.01, zc], p(r1 - 0.04, a0, yb - 0.01), p(r1 - 0.04, a1, yb - 0.01), [0, -1, 0]);
      }
    }
    if (x === -3) yield;
  }
  yield;

  // ================================================================ divider net bunched under the roof at mid-length
  {
    const zc = L / 2;
    for (const sd of [1, -1]) {
      const a = [0, DECK(0) - 0.4, zc], b = [sd * XI, DK - 0.4, zc], c = [sd * XI, DK - 2.6, zc], d = [0, DECK(0) - 2.6, zc];
      qn(B('net'), a, b, c, d, [0, 0, 1], [[0, a[1]], [XI, b[1]], [XI, c[1]], [0, d[1]]]);
      K.beam(B('dark'), [sd * XI, DK - 2.6, zc], [0, DECK(0) - 2.6, zc], 0.22);
      K.beam(B('dark'), [sd * XI, DK - 0.45, zc], [0, DECK(0) - 0.45, zc], 0.08);
    }
    // world: polish, the white vinyl divider curtain rolled up on its batten below the net (ref fl-000), on four lift lines
    const zv = zc + 1.2;
    K.beam(B('steel'), [-XI + 0.2, 9.7, zv], [XI - 0.2, 9.7, zv], 0.08);
    bx('vinyl', -XI + 0.4, 8.25, zv - 0.22, XI - 0.4, 9.62, zv + 0.22);
    for (const x of [-15, -5, 5, 15]) K.beam(B('dark'), [x, 9.75, zv], [x, DECK(Math.abs(x)) - 0.1, zv], 0.015);
    K.beam(B('steel'), [-XI + 0.2, 9.6, zc - 1.2], [XI - 0.2, 9.6, zc - 1.2], 0.12);
  }
  yield;

  // ================================================================ doors, EXIT signs, roll-up door, scoreboard
  const exitX = (c, s, zc, y = 2.45) => imgX('atlas', c, s, zc - 0.3, zc + 0.3, y, y + 0.225, UV(A.exit));
  const exitZ = (c, s, xc, y = 2.45) => imgZ('atlas', c, s, xc - 0.3, xc + 0.3, y, y + 0.225, UV(A.exit));
  for (const [sd, zs] of [[1, [12.59, L / 2]], [-1, [18.5, 53.3]]]) for (const zc of zs) {
    const c = sd * XI, s = -sd;
    vx('paint', c + s * 0.01, s, zc - 1.03, zc + 1.03, 0, 2.28, 1, 1, C.frame);
    vx('paint', c + s * 0.02, s, zc - 0.94, zc - 0.01, 0, 2.2, 1, 1, C.door); vx('paint', c + s * 0.02, s, zc + 0.01, zc + 0.94, 0, 2.2, 1, 1, C.door);
    vx('paint', c + s * 0.03, s, zc - 0.6, zc + 0.6, 1.0, 1.05, 1, 1, C.frame); // push bars
    exitX(c + s * 0.02, s, zc);
  }
  for (const xc of [-4.25, 4.25]) {
    const z = ZN, s = 1;
    vz('paint', z + 0.01, s, xc - 1.03, xc + 1.03, 0, 2.28, 1, 1, C.frame);
    vz('paint', z + 0.02, s, xc - 0.94, xc - 0.01, 0, 2.2, 1, 1, C.door); vz('paint', z + 0.02, s, xc + 0.01, xc + 0.94, 0, 2.2, 1, 1, C.door);
    exitZ(z + 0.02, s, xc);
  }
  exitX(XI - 0.02, -1, zD, 2.6); // over the vestibule door
  { // roll-up door (north end, centre): slats, hood, guide rails
    vz('paint', ZN + 0.03, 1, -2.5, 2.5, 0, 4.9, 1, 1, C.roll);
    for (let y = 0.3; y < 4.85; y += 0.3) vz('paint', ZN + 0.04, 1, -2.5, 2.5, y, y + 0.025, 1, 1, C.ledge);
    bx('paint', -2.75, 4.9, ZN, 2.75, 5.45, ZN + 0.5, C.roll);
    for (const x of [-2.62, 2.5]) bx('paint', x, 0, ZN, x + 0.12, 4.9, ZN + 0.14, C.frame);
    bx('paint', 2.9, 1.1, ZN, 3.05, 1.35, ZN + 0.08, C.black);
  }
  { // scoreboard (north end wall, west of the roll-up door)
    bx('dark', -12.5, 5.4, ZN, -8.9, 6.8, ZN + 0.22);
    imgZ('atlas', ZN + 0.225, 1, -12.42, -8.98, 5.47, 6.73, UV(A.board));
  }
  yield;

  // ================================================================ two portable goals on the end lines
  for (const [zl, d] of [[TZ0 + BI, -1], [TZ1 - BI, 1]]) {
    const zb = zl + d * 0.95, z0 = Math.min(zl, zb), z1 = Math.max(zl, zb), hw = 2.5, H = 2.0, HB = 1.1;
    for (const x of [-hw, hw]) {
      bx('paint', x - 0.05, 0, zl - 0.05, x + 0.05, H, zl + 0.05, C.white);
      bx('paint', x - 0.03, 0, z0, x + 0.03, 0.06, z1, C.white);
      K.beam(B('paint', true), [x, H, zl], [x, HB, zb], 0.05, C.white);
      bx('paint', x - 0.03, 0, zb - 0.03, x + 0.03, HB, zb + 0.03, C.white);
      if (!live) cr(x - 0.08, zl - 0.08, x + 0.08, zl + 0.08, 0, H, { noNav: true, noProxy: true });
    }
    bx('paint', -hw - 0.05, H - 0.1, zl - 0.05, hw + 0.05, H, zl + 0.05, C.white);
    bx('paint', -hw, 0, zb - 0.03, hw, 0.06, zb + 0.03, C.white); bx('paint', -hw, HB - 0.06, zb - 0.03, hw, HB, zb + 0.03, C.white);
    const Nt = B('net'), uvq = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];
    Nt.q([-hw, 0, zb], [hw, 0, zb], [hw, HB, zb], [-hw, HB, zb], 1, 1, uvq(2 * hw, HB));
    Nt.q([-hw, H, zl], [hw, H, zl], [hw, HB, zb], [-hw, HB, zb], 1, 1, uvq(2 * hw, 1.4));
    for (const x of [-hw, hw]) Nt.q([x, 0, zl], [x, 0, zb], [x, HB, zb], [x, H, zl], 1, 1, [[0, 0], [0.95, 0], [0.95, HB], [0, H]]);
  }
  yield;

  // ================================================================ vestibule (inside trec.js's NE glazed jog, x HW..east edge)
  {
    const a = [HW, zN(HW)], b = [HW, zS(HW)], cen = [(HW + xD) / 2, zD];
    const lface = (p, q) => {
      const Lf = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / Lf, (q[1] - p[1]) / Lf];
      let n = [d[1], -d[0]]; const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if ((cen[0] - m[0]) * n[0] + (cen[1] - m[1]) * n[1] < 0) n = [-n[0], -n[1]];
      return { L: Lf, n, P: (s, y, o) => [p[0] + d[0] * s + n[0] * o, y, p[1] + d[1] * s + n[1] * o] };
    };
    const lq = (k, f, s0, y0, s1, y1, o, col) => qn(B(k, !!col), f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), [f.n[0], 0, f.n[1]], null, col);
    const glazed = (f, s0, s1, y0, y1, rows = [2.4]) => { // inside of a curtain bay: faint glass, mullions at the ends, sill/head, transoms
      lq('glass', f, s0, y0, s1, y1, 0.11);
      for (const s of [s0, s1]) lq('paint', f, s - 0.035, y0, s + 0.035, y1, 0.125, C.black);
      for (const y of [y0, ...rows, y1]) lq('paint', f, s0, Math.max(y0, y - 0.035), s1, Math.min(y1, y + 0.035), 0.125, C.black);
    };
    const pier = (f, s0, s1) => lq('paint', f, s0, 0, s1, 3.6, 0.12, C.brick);
    const fN = lface(a, V1), fE = lface(V1, V2), fS = lface(V2, b);
    pier(fN, fN.L - 0.6, fN.L); glazed(fN, 0, fN.L - 0.6, 0, 3.6);
    const c = fE.L / 2;
    pier(fE, 0, 0.6); pier(fE, fE.L - 0.6, fE.L);
    glazed(fE, 0.6, c - 1.08, 0, 3.6); glazed(fE, c + 1.08, fE.L - 0.6, 0, 3.6); glazed(fE, c - 1.08, c + 1.08, 2.48, 3.6, []);
    pier(fS, 0, 0.6); glazed(fS, 0.6, fS.L, 0, 3.6);
    // floor (with a walk-off mat), ceiling with a light strip, nook filler at the hall wall's north end
    qn(B('paint', true), [a[0], 0.035, a[1]], [V1[0], 0.035, V1[1]], [V2[0], 0.035, V2[1]], [b[0], 0.035, b[1]], [0, 1, 0], null, C.vfloor);
    qn(B('paint', true), [a[0], 3.6, a[1]], [V1[0], 3.6, V1[1]], [V2[0], 3.6, V2[1]], [b[0], 3.6, b[1]], [0, -1, 0], null, C.ceil);
    hq('paint', HW + 0.25, zD - 0.9, xD - 0.25, zD + 0.9, 0.042, false, 1, C.mat);
    hq('light', cen[0] - 0.15, zD - 1.0, cen[0] + 0.15, zD + 1.0, 3.58, true);
    vx('paint', HW + 0.005, 1, zN(HW) - 0.02, 0.01, 0, 3.4, 1, 1, C.brick); vx('paint', HW + 0.005, 1, zN(HW) - 0.02, 0.01, 3.4, 3.6, 1, 1, C.cream);
    // the hall-side door pair standing open into the hall
    for (const z of [zD - 1.0, zD + 0.95]) { bx('paint', XI - 0.96, 0.03, z, XI - 0.02, 2.36, z + 0.05, C.door); bx('paint', XI - 0.9, 1.0, z - 0.01, XI - 0.3, 1.05, z + 0.06, C.frame); }
  }
  yield;

  // ================================================================ colliders (dry pass): shell, roof, vestibule
  if (!live) {
    const cseg = (p, q, th, y0, y1, o) => { // a wall th thick on the inside of edge p -> q (inside: toward the vestibule centre)
      const Lf = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / Lf, (q[1] - p[1]) / Lf], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      let n = [d[1], -d[0]]; if (((HW + xD) / 2 - m[0]) * n[0] + (zD - m[1]) * n[1] < 0) n = [-n[0], -n[1]];
      K.collide([p, q, [q[0] + n[0] * th, q[1] + n[1] * th], [p[0] + n[0] * th, p[1] + n[1] * th]], y0, y1, o);
    };
    cr(XI, -0.55, HW, zD - 1.0, 0, EAVE); cr(XI, zD + 1.0, HW, L, 0, EAVE); cr(XI, zD - 1.0, HW, zD + 1.0, 2.4, EAVE, { noNav: true });
    cr(-HW, 0, -XI, L, 0, EAVE);
    for (const sd of [1, -1]) for (let k = 0; k < 6; k++) {
      const a0 = (k * HW) / 6, a1 = ((k + 1) * HW) / 6, x0 = Math.min(sd * a0, sd * a1), x1 = Math.max(sd * a0, sd * a1);
      cr(x0, 0, x1, ZN, 0, roofExt(a0) + 0.05); cr(x0, ZS, x1, L, 0, roofExt(a0) + 0.05);
    }
    for (const sd of [1, -1]) for (let k = 0; k < 12; k++) { // the gable roof as 12 stepped bands per slope (all above the deck)
      const a0 = (k * HW) / 12, a1 = ((k + 1) * HW) / 12, x0 = Math.min(sd * a0, sd * a1), x1 = Math.max(sd * a0, sd * a1);
      cr(x0, 0, x1, L, roofExt(a0) - 0.42, roofExt(a0) + 0.05);
    }
    const eL = Math.hypot(V2[0] - V1[0], V2[1] - V1[1]), on = (s) => [V1[0] + ((V2[0] - V1[0]) * s) / eL, V1[1] + ((V2[1] - V1[1]) * s) / eL];
    const dA = on(eL / 2 - 1.0), dB = on(eL / 2 + 1.0);
    cseg(V0, V1, 0.25, 0, VH); cseg(V1, dA, 0.25, 0, VH); cseg(dB, V2, 0.25, 0, VH); cseg(dA, dB, 0.25, 2.4, VH, { noNav: true });
    cseg(V2, [HW, zS(HW)], 0.25, 0, VH);
    K.collide([V0, [xW0, 0], [xW0 + 0.25, 0], [V0[0] + 0.25, V0[1]]], 0, VH);
    K.collide([V0, [HW, zN(HW)], [HW, 0], [xW0, 0]], VH - 0.6, VH); // vestibule roof: the nook, then the room
    K.collide([[HW, zN(HW)], V1, V2, [HW, zS(HW)]], VH - 0.6, VH);
    K.collide([[XI, zN(XI)], V1, V2, [XI, zS(XI)]], -0.3, 0.035, { noNav: true, noProxy: true });
  }

  // ================================================================ lights, interior boxes, nav
  for (const x of [-10, 10]) for (const z of [12, 37, 62]) K.light(x, 9.0, z, { color: 0xf6f7ff, intensity: 125, distance: 40 }); // world: polish, brighter
  K.light((HW + xD) / 2, 3.2, zD, { color: 0xfff1dc, intensity: 8, distance: 7 });
  for (let k = 0; k < 4; k++) K.interior({ x0: -HW, z0: (k * L) / 4, x1: HW, z1: ((k + 1) * L) / 4 }, -0.3, RIDGE, { fog: 1.3 });
  K.interior({ x0: XI, z0: -0.7, x1: 23.25, z1: 5.85 }, -0.3, VH - 0.6);
  if (!live) {
    const p = toW(25.5, zD), q = toW(18, zD), r = toW(0, 3), t = toW(0, L - 3);
    K.navOpen.push([p[0], p[1], q[0], q[1], 1.8], [r[0], r[1], t[0], t[1], 40]);
  }
}

// ---------------------------------------------------------------- module hook (trec.js)
/**
 * The TREC turf hall + the NE vestibule room: colliders, light descriptors, interiorBoxes and navOpen now (dry kit, module
 * frame, lifted with the module by the loader), meshes in interior.build() (meshOnly kit parented under the module group).
 */
export function trecInterior() {
  const materials = mats();
  const o = { baseY: 0, origin: O, yaw, materials, name: 'trec-interior' };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, false)); // world: unsliced (colliders now)
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  for (const s of solids) if (s.baseY > 0.3) s.proxyFrom = 0; // lintels, roof bands: the far proxy stays a closed block
  let pump = null, building = null;
  const out = { solids, boxes, interiorBoxes, lights, navOpen, group: null, tris: 0, draws: 0 };
  out.interior = {
    // the hall is closed from outside (opaque glass, small high windows), so it shows from the vestibule door only
    anchor: [-864, -136], radius: 140, show: 6, see: 90,
    entrances: [[...toW(xD + 0.1, zD), 1.5]],
    warm: materials, // world: the lazy materials (and their canvas textures) one per slice while the camera approaches
    build: () => (building ??= (async () => {
      const K = createInterior({ ...o, meshOnly: true });
      await runPlan(plan(K, true), 6);
      const { tris } = K.finish();
      K.group.traverse((m) => {
        if (!m.isMesh) return;
        m.castShadow = false; m.receiveShadow = false; // world: no sun-shadow streaks inside
        const mm = m.material; if (mm && mm !== materials.glass && mm !== materials.light && mm !== materials.day) mm.userData.interior = true;
      });
      K.group.userData.tris = tris;
      out.group = K.group; out.tris = tris; out.draws = K.group.children.length;
      pump = todPump(materials); pump();
      return { group: K.group };
    })()),
  };
  out.update = () => { if (pump) pump(); };
  out.isShown = () => !!(out.group && out.group.visible && out.group.parent);
  out.noGrass = [[toW(-HW, 0), toW(HW, 0), toW(HW, L), toW(-HW, L)], VRW.map((p) => p.slice())];
  return out;
}
