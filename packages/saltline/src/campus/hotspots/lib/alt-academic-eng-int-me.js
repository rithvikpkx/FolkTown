// Mechanical Engineering, Gatewood Wing: the walk-in Hollander atrium, its east entry and corridor, and the tiered lecture
// hall north of it, built from the official floor plans (team alt/academic-eng; me.js's owner team is inactive, see its header).
// Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): meInterior() runs plan() once on a DRY
// interior kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which paints the textures one per
// frame and re-runs plan() on a MESH-ONLY kit in <= 4 ms slices the first time the camera comes near. plan() is deterministic.
// Frame: kit origin (0, 0), yaw so that local x = s and local z = t of the phys-kit st frame (lib/alt-academic-eng-phys-kit.js
// W(s, t)), baseY 0. me.js splits its MID solid with meCuts() and cuts the Gatewood block's north strip (GBB) the same way.
// Sources (reference/hifi-v2/interiors/me/layout-spec.md tags every element plan / photo / registrar / inferred):
//  - plan: the official ground and second floor plans, registered to the massing (IoU .839): the atrium outline, the east
//    entry vestibule with its two glass screens off MIDW face 3, the corridor, the lab glazing and doors on the south wall,
//    the two-storey void with the clock balcony, the column, the room strip on the north side and the lecture hall behind it
//    (two door alcoves, recessed board wall, three tiers, side ramps), the second-floor offices, commons and skylight;
//  - photos (reference/alt/me/interior/, sources.txt): terrazzo, cream panels, oak doors, tile ceilings, the glass-guard
//    gallery with a wood rail, the Heavilon Hall clock (Roman dial with a clear centre, brown tube arches, green cast-iron
//    movement, the pendulum in a glass case under the balcony), the ochre commons, the toy cases;
//  - registrar: the lecture hall's 120 stations at fixed tables on a tiered floor, a large AV screen, a 30 ft chalkboard and
//    wheelchair seating (here: the two side ramps up to the first tier).
// The upper level is visual only (no colliders): the void is seen from the atrium floor.
import { Color, MeshStandardMaterial, Path, Shape, ShapeGeometry, Vector2 } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';
import { ST, W, U, V } from './alt-academic-eng-phys-kit.js';
import { frame as gwFrame } from './alt-academic-eng-me-kit.js';

// polished floor: keep the env brightness, drop most of its colour (after krach.js greyEnv; one keyed program, compiled
// while the lazy group is hidden), so the sky probe does not tint the cream terrazzo blue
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

// ---------------------------------------------------------------- plan (local = st metres)
// heights: floor, ground ceiling, upper floor, upper ceiling, balcony soffit, MID roof, Gatewood cornice top, entry door head
const FL = 0.02, CE = 4.1, L2 = 4.6, CE2 = 8.1, BS = 3.85, MIDH = 13, GE = 16.4, DH = 3.7;
// Gatewood frame lines (v: GBB north face VS, atrium wall VW, void edge VG, office front VO; u: GBB east end US), the atrium's
// east wall XE and the room strip's west / east faces SL / SR (s)
const VS = 22, US = 46.81, VW = 18.1, VG = 19.0, VO = 16.2, XE = 25.86, SL = 7.32, SR = 23.23;
const GF = gwFrame([42.7, -74.9], [0.98491, 0.17304]); // = me.js GF
const GS = (u, v) => ST(...GF.P(u, v));
const GI = (p) => GF.inv(...W(p[0], p[1]));
/** point on the Gatewood line v where st coordinate k (0 = s, 1 = t) equals val */
const onV = (v, k, val) => { const p = GS(0, v), q = GS(1, v), u = (val - p[k]) / (q[k] - p[k]); return GS(u, v); };
// east entry: MIDW face 3 (me.js) P3 -> P4, EU along it, EN inward; FP(u, o) = point u along, o inward
const P3 = ST(99.4, -73.9), P4 = ST(103.8, -73.2);
const EL = Math.hypot(P4[0] - P3[0], P4[1] - P3[1]), EU = [(P4[0] - P3[0]) / EL, (P4[1] - P3[1]) / EL], EN = [EU[1], -EU[0]];
const FP = (u, o) => [P3[0] + EU[0] * u + EN[0] * o, P3[1] + EU[1] * u + EN[1] * o];
const F3 = (u, o, y) => { const p = FP(u, o); return [p[0], y, p[1]]; };
// me.js gwFace on face 3: one bay, the 2 m door in it; facade inner face OI; vestibule u UA..UB, depth OA (west) / OB (east)
const DC = EL / 2, DU = [DC - 1, DC + 1], OI = 0.25, UA = -0.36, UB = 4.24, OA = 5.76;
const OB = (130.7 - P3[1] - EU[1] * UB) / EN[1];
const SCR = [2.10, 4.89], SDU = [1.05, 3.41]; // vestibule glass screens (depth) and their door opening (u)
// plan points
const a1 = FP(UA, OA), a2 = [-1.63, 127.33], P1202 = [0.635, 125.37], NWC = GS(GI(P1202)[0], VW), NE0 = onV(VW, 0, XE);
const a17 = FP(UB, OB), VC0 = onV(VG, 1, 127.3), VC4 = onV(VG, 0, XE), A22 = onV(VS, 0, XE);
const O0 = onV(VO, 0, 4.5), O1 = onV(VO, 0, XE);
// atrium + corridor + vestibule + entry threshold (index = edge from that point; 7 / 11 are the lecture door lines, 18..20 the
// threshold: no wall)
const ATR = [a1, a2, P1202, NWC, NE0, [XE, 130.46], [25.52, 130.46], [25.52, 131.40], [SR, 131.40], [SR, 128.8], [SL, 128.8],
  [SL, 131.42], [5.05, 131.42], [5.05, 130.49], [4.48, 130.49], [4.48, 130.7], a17, FP(UB, OI), FP(DU[1], OI), FP(DU[1], -0.05),
  FP(DU[0], -0.05), FP(DU[0], OI), FP(UA, OI)];
// the two-storey void, the ground ceiling (atrium minus void), the lecture hall (edges 0 / 8: door lines), its flat front
const VOID = [VC0, [21.5, 127.3], [21.5, 121.5], [XE, 121.5], VC4];
const CEIL = [a1, a2, P1202, NWC, NE0, VC4, VC0, [21.5, 127.3], [21.5, 121.5], [XE, 121.5], ...ATR.slice(5, 18), ATR[22]];
const LECT = [[5.05, 131.42], [SL, 131.42], [SL, 133.48], [9.69, 133.48], [9.69, 132.74], [20.88, 132.74], [20.88, 133.46],
  [SR, 133.46], [SR, 131.40], [25.52, 131.40], [25.52, 141.61], [25.89, 141.61], [25.89, 147.25], [4.70, 147.25], [4.70, 141.64],
  [5.05, 141.64]];
const LFRONT = [...LECT.slice(0, 10), [25.52, 137.7], [5.05, 137.7]];
// room strip between the atrium and the lecture hall (solid), the upper floor's wall loop, the skylight
const STRIP = [[SL, 128.8], [SR, 128.8], [SR, 133.46], [20.88, 133.46], [20.88, 132.74], [9.69, 132.74], [9.69, 133.48], [SL, 133.48]];
const UPC = [O0, O1, [XE, 121.5], [21.5, 121.5], [21.5, 130.3], [13.5, 130.3], [13.5, 133], [4.5, 133]];
const SKY = [GS(28, 22.3), GS(40, 22.3), GS(40, 24.8), GS(28, 24.8)];

const c3 = (h) => new Color(h).toArray();
const WH = c3(0xeeeee8), GOLD = c3(0xcfa24c), BRN = c3(0x5a3a2a), DST = c3(0x3a3d41), STEEL = c3(0xbfc3c7);
const ALU = c3(0xd6d8da), BLK = c3(0x141516), BLUE = c3(0x1f4fb0), IRON = c3(0x1f4a3e), BRASS = c3(0xc9a24a), COPPER = c3(0xb46c3c);
const MATC = c3(0x3a3c40), BAND = c3(0x5c4636), TEAL = c3(0x2f6f7a), RUST = c3(0xa4552e), TRIM = c3(0x6e4a30);
const NAVY = c3(0x2f3a4a), BOARD = c3(0x24302a), PALE = c3(0xd4d6d2);

// ---------------------------------------------------------------- geometry helpers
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
const unit = (d) => { const l = Math.hypot(d[0], d[1]) || 1; return [d[0] / l, d[1] / l]; };
const dir = (a, b) => unit([b[0] - a[0], b[1] - a[1]]);
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const add = (p, n, k) => [p[0] + n[0] * k, p[1] + n[1] * k];
const P3d = (p, y) => [p[0], y, p[1]];
const area = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
/** inward normal of ring edge i */
const inN = (r, i) => { const d = dir(r[i], r[(i + 1) % r.length]), sg = Math.sign(area(r)); return [-d[1] * sg, d[0] * sg]; };
/** normal of segment a-b pointing to the side of p */
const toward = (a, b, p) => { const d = dir(a, b), n = [-d[1], d[0]]; return (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] >= 0 ? n : [-n[0], -n[1]]; };
/** point u metres from a towards b */
const lerp2 = (a, b, u) => { const d = dir(a, b); return [a[0] + d[0] * u, a[1] + d[1] * u]; };
const uAtS = (a, b, s) => (s - a[0]) / dir(a, b)[0];
const uAtT = (a, b, t) => (t - a[1]) / dir(a, b)[1];
const pip = (p, r) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, zi] = r[i], [xj, zj] = r[j]; if ((zi > p[1]) !== (zj > p[1]) && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) c = !c; }
  return c;
};
/** kit box yaw whose local x runs along direction d */
const yawOf = (d) => Math.atan2(-d[1], d[0]);
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const ring = (cx, cz, r, n = 12) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cz + Math.sin((i / n) * Math.PI * 2) * r]);
/** local (lx, lz) of an object at (cx, cz) with kit yaw ry -> local [x, z] (interior-kit box convention) */
const L = (cx, cz, ry, lx, lz) => [cx + lx * Math.cos(ry) + lz * Math.sin(ry), cz - lx * Math.sin(ry) + lz * Math.cos(ry)];
/** canvas-pixel rectangle of the 1024 atlas -> quad uvs (bottom-left, bottom-right, top-right, top-left); SGN: sign block */
const AT = (x0, y0, x1, y1) => [[x0 / 1024, 1 - y1 / 1024], [x1 / 1024, 1 - y1 / 1024], [x1 / 1024, 1 - y0 / 1024], [x0 / 1024, 1 - y0 / 1024]];
const SGN = (px) => AT(px[0] + 512, px[1], px[2] + 512, px[3]);

/** vertical wall a -> b over y0..y1 facing n ([nx, nz]), split round holes [u0, y0, u1, y1] (u metres from a); uv metres */
function wallAB(B, a, b, y0, y1, n, holes, col) {
  const Ln = dist(a, b), d = dir(a, b), N = [n[0], 0, n[1]], hs = holes || [];
  const P = (u, y) => [a[0] + d[0] * u, y, a[1] + d[1] * u];
  const us = [...new Set([0, Ln, ...hs.flatMap((h) => [h[0], h[2]]).filter((v) => v > 0 && v < Ln)])].sort((p, q) => p - q);
  const vs = [...new Set([y0, y1, ...hs.flatMap((h) => [h[1], h[3]]).filter((v) => v > y0 && v < y1)])].sort((p, q) => p - q);
  const open = (u, v) => hs.some((h) => u > h[0] && u < h[2] && v > h[1] && v < h[3]);
  for (let j = 0; j + 1 < vs.length; j++) {
    const vc = (vs[j] + vs[j + 1]) / 2;
    let i = 0;
    while (i + 1 < us.length) {
      if (open((us[i] + us[i + 1]) / 2, vc)) { i++; continue; }
      let k = i + 1;
      while (k + 1 < us.length && !open((us[k] + us[k + 1]) / 2, vc)) k++;
      const ua = us[i], ub = us[k], va = vs[j], vb = vs[j + 1];
      qn(B, P(ua, va), P(ub, va), P(ub, vb), P(ua, vb), N, [[ua, va], [ub, va], [ub, vb], [ua, vb]], col);
      i = k;
    }
  }
}
/** flat polygon (with holes) at y, facing up (or down), uv = metres */
function fillShape(B, rg, holes, y, down = false, col) {
  const sh = new Shape(rg.map(([x, z]) => new Vector2(x, -z)));
  for (const h of holes || []) sh.holes.push(new Path(h.map(([x, z]) => new Vector2(x, -z))));
  const g = new ShapeGeometry(sh), p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(ix[i + k]), y, -p.getY(ix[i + k])]);
    const e1 = [v[1][0] - v[0][0], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][2] - v[0][2]], up = e1[1] * e2[0] - e1[0] * e2[1] > 0;
    const [a, b, c] = up !== down ? v : [v[0], v[2], v[1]];
    B.tri(a, b, c, [a[0], a[2]], [b[0], b[2]], [c[0], c[2]], col);
  }
  g.dispose();
}
/** vertical quad centred on c, facing n, w wide over y0..y1, uvs in viewer order (left-bottom first), pushed off along n */
function vq(B, c, n, w, y0, y1, uvs, col, off = 0) {
  const r = [n[1], -n[0]], h = w / 2, o = [c[0] + n[0] * off, c[1] + n[1] * off];
  const p = (s, y) => [o[0] + r[0] * s * h, y, o[1] + r[1] * s * h];
  qn(B, p(-1, y0), p(1, y0), p(1, y1), p(-1, y1), [n[0], 0, n[1]], uvs || [[0, y0], [w, y0], [w, y1], [0, y1]], col);
}
/** vertical cylinder (n sides) r over y0..y1, optional top cap */
function cyl(B, cx, cz, r, y0, y1, n, col, { top = true } = {}) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    const p = (a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    qn(B, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [Math.cos(am), 0, Math.sin(am)], [[a0 * r, y0], [a1 * r, y0], [a1 * r, y1], [a0 * r, y1]], col);
    if (top) tn(B, [cx, y1, cz], p(a0, y1), p(a1, y1), [0, 1, 0], [0, 0], [0, 0], [0, 0], col);
  }
}

// ---------------------------------------------------------------- textures (build only, one canvas per frame)
const rep = (t, x, y = x) => { t.repeat.set(x, y); return t; };
// terrazzo: polished cream with fine white / grey / black chips (metour-atrium2; 512 px = 2 m)
const terrTex = (R) => rep(canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#ede6d8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,252,244,0.10)' : 'rgba(196,182,160,0.07)'; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 70, 20 + R() * 50, R() * 3, 0, Math.PI * 2); g.fill(); }
  const C = ['#fbf8f1', '#d6cdbd', '#e2dacb', '#b9ad99', '#f3eee4', '#6a6258', '#948a7b'];
  for (let i = 0; i < 16000; i++) { g.fillStyle = C[(R() * (R() < 0.05 ? 7 : 5)) | 0]; const s = 0.7 + R() * R() * 1.6; g.fillRect(R() * w, R() * h, s, s * (0.6 + R() * 0.8)); }
}), 1 / 2);
// cream wall panels: one canvas per 2.4 x 1.6 m panel, reveal joint on the left and bottom edges
const panelTex = (R) => rep(canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#e8e1cb'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? 'rgba(120,110,90,0.05)' : 'rgba(255,255,250,0.10)'; g.fillRect(R() * w, R() * h, 2, 2); }
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,250,0.06)'); gr.addColorStop(1, 'rgba(90,80,60,0.06)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#a99f88'; g.fillRect(0, 0, 3, h); g.fillRect(0, h - 3, w, 3);
  g.fillStyle = 'rgba(255,255,250,0.6)'; g.fillRect(3, 0, 1, h - 3); g.fillRect(3, h - 4, w - 3, 1);
}), 1 / 2.4, 1 / 1.6);
// ceiling tile: 2 x 2 tiles of 0.6 m (256 px = 1.2 m) with fissures
const tileTex = (R) => rep(canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#f0efea'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++) { g.fillStyle = 'rgba(120,118,110,0.10)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
  g.fillStyle = '#d2d0c8'; g.fillRect(0, 0, w, 3); g.fillRect(0, h / 2 - 1, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w / 2 - 1, 0, 3, h);
}), 1 / 1.2);
// carpet: taupe 0.6 m tiles laid in quarter turns (metour-commons; 256 px = 1.2 m)
const carpetTex = (R) => rep(canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#8c8377'; g.fillRect(0, 0, w, h);
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const x0 = tx * 128, y0 = ty * 128, vert = (tx + ty) % 2;
    for (let k = 0; k < 64; k++) { g.fillStyle = R() < 0.5 ? 'rgba(60,52,44,0.18)' : 'rgba(190,180,165,0.14)'; if (vert) g.fillRect(x0 + k * 2, y0, 1, 128); else g.fillRect(x0, y0 + k * 2, 128, 1); }
    for (let i = 0; i < 500; i++) { g.fillStyle = R() < 0.5 ? 'rgba(50,44,38,0.2)' : 'rgba(205,195,180,0.18)'; g.fillRect(x0 + R() * 128, y0 + R() * 128, 1.5, 1.5); }
  }
  g.fillStyle = 'rgba(40,34,28,0.25)'; g.fillRect(0, 0, w, 1); g.fillRect(0, h / 2, w, 1); g.fillRect(0, 0, 1, h); g.fillRect(w / 2, 0, 1, h);
}), 1 / 1.2);
// oak (doors, tables, wainscot, rails): honey ground, wavy vertical grain that tiles both ways, pores (256 x 512 px = 0.8 x 1.6 m)
const woodTex = (R) => rep(canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#b8834f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { g.fillStyle = R() < 0.5 ? 'rgba(120,70,30,0.10)' : 'rgba(230,185,125,0.10)'; const x = R() * w, bw = 6 + R() * 22; g.fillRect(x, 0, bw, h); g.fillRect(x - w, 0, bw, h); }
  for (let i = 0; i < 110; i++) {
    const x0 = R() * w, amp = 1.5 + R() * 5, k = 1 + ((R() * 3) | 0), ph = R() * 6.28;
    g.strokeStyle = R() < 0.6 ? `rgba(95,52,20,${0.12 + R() * 0.2})` : 'rgba(235,190,130,0.16)'; g.lineWidth = 0.6 + R() * 1.8;
    for (const dx of [0, -w, w]) {
      g.beginPath();
      for (let y = 0; y <= h; y += 8) { const x = x0 + dx + Math.sin((y / h) * k * Math.PI * 2 + ph) * amp; if (y) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
  }
  for (let i = 0; i < 2600; i++) { g.fillStyle = 'rgba(60,32,14,0.22)'; g.fillRect(R() * w, R() * h, 1, 2 + R() * 3); }
}), 1 / 0.8, 1 / 1.6);
// atlas 1024 x 1024 (no repeat): clock dial (0..512, 0..512, alpha), sign block (512..1024, 0..512), toy cases (0..1024,
// 512..768: two 1.8 m cases), lab backdrop (0..1024, 768..1024)
function paintDial(g) { // white ring with radial Roman numerals and minute marks, clear centre (metour-clock)
  g.save(); g.scale(0.5, 0.5);
  const c = 512, R0 = c * 0.985, Ri = c * 0.58;
  g.clearRect(0, 0, 1024, 1024);
  g.fillStyle = '#f3f1ea'; g.beginPath(); g.arc(c, c, R0, 0, Math.PI * 2); g.arc(c, c, Ri, 0, Math.PI * 2, true); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, Ri + 2, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#121212';
  for (let m = 0; m < 60; m++) { if (m % 5 === 0) continue; g.save(); g.translate(c, c); g.rotate((m / 60) * Math.PI * 2); g.fillRect(-5, -R0 + 22, 10, 30); g.restore(); }
  const RN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 118px "Times New Roman", Georgia, serif';
  for (let k = 0; k < 12; k++) { g.save(); g.translate(c, c); g.rotate((k / 12) * Math.PI * 2); g.translate(0, -c * 0.775); g.scale(0.62, 1); g.fillText(RN[k], 0, 0); g.restore(); }
  g.restore();
}
function paintSign(g) { // atrium name (y 0..64), school band (64..128), clock plaque / hall sign / nameplate (128..256), banner (256..384), posters + screen (384..512)
  g.save(); g.translate(512, 0); g.beginPath(); g.rect(0, 0, 512, 512); g.clip();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#efeee8'; g.fillRect(0, 0, 512, 64);
  g.fillStyle = '#5a4630'; g.font = '600 25px Georgia, serif'; g.fillText('DR. MILTON B. HOLLANDER ATRIUM', 256, 33);
  g.fillStyle = '#26282b'; g.fillRect(0, 64, 512, 64);
  g.fillStyle = '#f2f2ee'; g.font = 'bold 30px Helvetica, Arial, sans-serif'; g.fillText('MECHANICAL ENGINEERING', 256, 92);
  g.fillStyle = '#cfb991'; g.fillRect(150, 112, 212, 3);
  g.fillStyle = '#6a4a2a'; g.fillRect(0, 128, 256, 128); g.strokeStyle = '#d9b97a'; g.lineWidth = 4; g.strokeRect(8, 136, 240, 112);
  g.fillStyle = '#f1dfb0'; g.font = 'bold 22px Georgia, serif'; g.fillText('HEAVILON HALL', 128, 166); g.fillText('CLOCK', 128, 194);
  g.font = '600 26px Georgia, serif'; g.fillText('1895', 128, 226);
  g.fillStyle = '#2b2d30'; g.fillRect(256, 128, 128, 128); g.fillStyle = '#ffffff'; g.font = 'bold 22px Helvetica, Arial, sans-serif'; g.fillText('LECTURE', 320, 176); g.fillText('HALL', 320, 208);
  g.fillStyle = '#efe9da'; g.fillRect(384, 128, 128, 128);
  g.fillStyle = '#1d1e20'; g.beginPath(); g.ellipse(448, 192, 58, 30, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c9a24a'; g.lineWidth = 3; g.beginPath(); g.ellipse(448, 192, 54, 26, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#d9c08a'; g.font = '600 11px Georgia, serif'; g.fillText('GIFT OF', 448, 184); g.fillText('THE CLASS OF 1962', 448, 200);
  g.fillStyle = '#18191b'; g.fillRect(0, 256, 512, 128);
  g.fillStyle = '#cfb991'; g.font = 'bold 34px Helvetica, Arial, sans-serif'; g.fillText('MECHANICAL ENGINEERING', 256, 304);
  g.fillStyle = '#ffffff'; g.font = '18px Helvetica, Arial, sans-serif'; g.fillText('Purdue University', 256, 348);
  for (const [x, c] of [[0, '#f6f4ee'], [128, '#eef2f4']]) {
    g.fillStyle = c; g.fillRect(x, 384, 128, 128); g.fillStyle = '#1e3f7a'; g.fillRect(x + 6, 390, 116, 16);
    for (let i = 0; i < 4; i++) { g.fillStyle = ['#d23a2a', '#2a62c8', '#e0b020', '#2c9a4a'][(i + x / 128) % 4]; g.fillRect(x + 10 + (i % 2) * 56, 414 + ((i / 2) | 0) * 40, 50, 34); }
  }
  g.fillStyle = '#0d0e10'; g.fillRect(256, 384, 256, 128);
  g.fillStyle = '#cfb991'; g.font = 'bold 40px Georgia, serif'; g.fillText('PURDUE', 384, 430);
  g.fillStyle = '#ffffff'; g.font = '600 15px Helvetica, Arial, sans-serif'; g.fillText('Mechanical Engineering', 384, 470);
  g.restore();
}
function paintToy(g, R) { // lit shelves of colourful toys (Commons toys photo), drawn at 512 px tall and squeezed into 256
  g.save(); g.translate(0, 512); g.scale(1, 0.5);
  const h = 512;
  for (let half = 0; half < 2; half++) {
    const x0 = half * 512;
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c9c0a0'); gr.addColorStop(1, '#8f8770'); g.fillStyle = gr; g.fillRect(x0, 0, 512, h);
    for (let s = 0; s < 4; s++) {
      const y1 = ((s + 1) / 4) * h, y0 = (s / 4) * h;
      for (const lx of [0.25, 0.75]) { const rg = g.createRadialGradient(x0 + lx * 512, y0 + 6, 2, x0 + lx * 512, y0 + 30, 110); rg.addColorStop(0, 'rgba(255,240,200,0.75)'); rg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = rg; g.fillRect(x0, y0, 512, y1 - y0); }
      let x = x0 + 14;
      while (x < x0 + 490) {
        const tw = 34 + R() * 70, th = 28 + R() * 72;
        g.fillStyle = ['#e0b020', '#d23a2a', '#2a62c8', '#2c9a4a', '#f2f2ee', '#1a1a1a', '#e87a20', '#8a4ad0', '#c8c8c8'][(R() * 9) | 0];
        const kind = R();
        if (kind < 0.35) g.fillRect(x, y1 - th - 6, tw, th);
        else if (kind < 0.65) { g.beginPath(); g.ellipse(x + tw / 2, y1 - th / 2 - 6, tw / 2, th / 2, 0, 0, Math.PI * 2); g.fill(); }
        else { g.fillRect(x + tw * 0.25, y1 - th * 0.6 - 6, tw * 0.5, th * 0.6); g.beginPath(); g.arc(x + tw / 2, y1 - th * 0.6 - 6 - tw * 0.2, tw * 0.22, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 2, y1 - 6, tw, 3);
        x += tw + 10 + R() * 18;
      }
      g.fillStyle = 'rgba(235,245,240,0.8)'; g.fillRect(x0, y1 - 6, 512, 3);
    }
    g.fillStyle = '#b8922e'; g.fillRect(x0, 0, 6, h); g.fillRect(x0 + 506, 0, 6, h); g.fillRect(x0 + 253, 0, 6, h);
  }
  g.restore();
}
function paintLab(g, R) { // workshop seen through the lab glass (benches, machines, pegboard)
  g.save(); g.translate(0, 768);
  const w = 1024, h = 256;
  g.fillStyle = '#c9ccc8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#b3a07a'; g.fillRect(0, 40, w, 90);
  for (let y = 46; y < 128; y += 8) for (let x = 4; x < w; x += 8) { g.fillStyle = 'rgba(60,50,30,0.35)'; g.fillRect(x, y, 2, 2); }
  for (let i = 0; i < 40; i++) { g.fillStyle = ['#c23a2a', '#2a4a8a', '#222', '#d8a020', '#777'][(R() * 5) | 0]; g.fillRect(R() * w, 50 + R() * 60, 6 + R() * 18, 4 + R() * 20); }
  for (let k = 0; k < 7; k++) { const x = 20 + k * 145; g.fillStyle = k % 3 === 1 ? '#4a6a8a' : '#5f6468'; g.fillRect(x, 120, 100, 100); g.fillStyle = '#2b2d30'; g.fillRect(x + 10, 135, 50, 30); g.fillStyle = '#9aa0a4'; g.fillRect(x + 70, 140, 20, 60); }
  g.fillStyle = '#7a6a52'; g.fillRect(0, 205, w, 14); g.fillStyle = '#3a3c40'; g.fillRect(0, 219, w, 37);
  g.restore();
}

// ---------------------------------------------------------------- materials (6 own textures: terr, panel, tile, carpet, wood, atlas)
function materials(T) {
  const M = {
    terr: greyEnv(std({ map: T.terr, roughness: 0.16, envMapIntensity: 1.0, emissive: 0x2e2a22 }), 'meTerr'),
    panel: std({ map: T.panel, roughness: 0.8, emissive: 0x24211b }),
    tile: std({ map: T.tile, roughness: 0.9, emissive: 0x3a3730 }),
    carpet: std({ map: T.carpet, roughness: 1, emissive: 0x0e0c0a }),
    white: std({ color: 0xefeee9, roughness: 0.75, emissive: 0x2a2925 }),
    colm: std({ color: 0x5a3a2a, roughness: 0.32, metalness: 0.2 }),
    vc: std({ vertexColors: true, roughness: 0.85, emissive: 0x1c1915 }),
    vcS: std({ vertexColors: true, roughness: 0.35, metalness: 0.6 }),
    fab: std({ vertexColors: true, roughness: 0.95, emissive: 0x080808 }),
    wood: std({ map: T.wood, roughness: 0.5, emissive: 0x1a0c04 }),
    glass: clearArchGlassMaterial({ name: 'me_int_glass' }),
    frost: std({ color: 0xe6efec, transparent: true, opacity: 0.26, roughness: 0.15, depthWrite: false }),
    light: new MeshStandardMaterial({ name: 'me_int_light', color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 2.0, roughness: 0.4 }),
    dial: std({ map: T.atlas, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: T.atlas, emissiveIntensity: 0.25, roughness: 0.4 }),
    toy: std({ map: T.atlas, emissiveMap: T.atlas, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.5 }),
    sign: std({ map: T.atlas, emissiveMap: T.atlas, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5 }),
    sky: std({ color: 0xdfe8ef, emissive: 0xd8e6f2, emissiveIntensity: 0.55, roughness: 0.6 }),
  };
  for (const [k, m] of Object.entries(M)) { if (!m.name) m.name = `me_int_${k}`; if (!['glass', 'light', 'frost', 'sky'].includes(k)) m.userData.interior = true; }
  return M;
}

/**
 * Cut chains (st) for me.js's solids: nw = the MID block's west part from the entry door (face 3) round the corridor and the
 * atrium's south-west wall to the Gatewood block's north side; se = from the Gatewood north face round the atrium's east wall,
 * the lecture hall and the corridor's north wall back to the door; gbb = the Gatewood block's north strip over the atrium.
 */
export function meCuts() {
  return {
    nw: [FP(DU[0], 0), FP(DU[0], OI), FP(UA, OI), a1, a2, P1202, NWC, GS(US, VW)],
    se: [A22, [XE, 130.46], [25.52, 130.46], [25.52, 141.61], [25.89, 141.61], [25.89, 147.25], [4.70, 147.25], [4.70, 141.64],
      [5.05, 141.64], [5.05, 130.49], [4.48, 130.49], [4.48, 130.7], a17, FP(UB, OI), FP(DU[1], OI), FP(DU[1], 0)],
    gbb: [GS(US, VW), NE0, A22],
  };
}

const frame = () => new Promise((ok) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => ok()) : setTimeout(ok, 16)));

/** @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior } */
export function meInterior() {
  const o = { origin: [0, 0], yaw: Math.atan2(V[0], U[0]), name: 'me_interior', surface: 'concrete', baseY: 0 };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, true));
  const res = D.finish();
  let building = null;
  const interior = {
    anchor: D.toW(14, 124), radius: 120, show: 40,
    entrances: [[...D.toW(...FP(DC, -0.3)), 1.2]],
    build: () => {
      if (building) return building;
      building = (async () => {
        const R = rng(1895), T = {};
        await frame(); T.terr = terrTex(R);
        await frame(); T.panel = panelTex(R); T.tile = tileTex(R);
        await frame(); T.carpet = carpetTex(R); T.wood = woodTex(R);
        await frame(); T.atlas = canvasTex(1024, 1024, paintDial, { repeat: false });
        const g = T.atlas.image.getContext('2d');
        await frame(); paintSign(g);
        await frame(); paintToy(g, R);
        await frame(); paintLab(g, R); T.atlas.needsUpdate = true;
        await frame();
        const K = createInterior({ ...o, meshOnly: true, materials: materials(T) });
        await runPlan(plan(K, false), 4);
        const { tris } = K.finish();
        K.group.userData.tris = tris;
        K.group.traverse((m) => { if (m.isMesh) m.castShadow = false; });
        interior.built = K.group;
        return { group: K.group };
      })();
      return building;
    },
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior };
}

function* plan(K, dry) {
  const COLK = new Set(['vc', 'vcS', 'fab']);
  const B = (k) => K.buf(k, COLK.has(k));
  const cc = (k, col) => (COLK.has(k) ? col || WH : undefined);
  const QN = (k, a, b, c, d, n, col, uvs) => { if (!dry) qn(B(k), a, b, c, d, n, uvs, cc(k, col)); };
  const TN = (k, a, b, c, n, col, ua, ub, uc) => { if (!dry) tn(B(k), a, b, c, n, ua, ub, uc, cc(k, col)); };
  const WL = (k, a, b, y0, y1, n, holes, col) => { if (!dry) wallAB(B(k), a, b, y0, y1, n, holes, cc(k, col)); };
  const FS = (k, r, holes, y, down, col) => { if (!dry) fillShape(B(k), r, holes, y, down, cc(k, col)); };
  const VQ = (k, c, n, w, y0, y1, uvs, col, off) => { if (!dry) vq(B(k), c, n, w, y0, y1, uvs, cc(k, col), off); };
  const fx = (x0, y0, z0, x1, y1, z1, k, col) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, cc(k, col)); };
  const rb = (cx, cy, cz, sx, sy, sz, ry, k, col) => { if (!dry) K.box(B(k), cx, cy, cz, sx, sy, sz, ry, cc(k, col)); };
  const beam = (k, p, q, w, col) => { if (!dry) K.beam(B(k), p, q, w, cc(k, col)); };
  const CY = (k, cx, cz, r, y0, y1, n, col, op) => { if (!dry) cyl(B(k), cx, cz, r, y0, y1, n, cc(k, col), op); };
  const hit = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(rect(x0, z0, x1, z1), y0, y1, { surface: 'concrete', ...op });
  const hitP = (poly, y0, y1, op = {}) => K.collide(poly, y0, y1, { surface: 'concrete', ...op });
  const hitR = (cx, cz, sx, sz, ry, y0, y1, op = {}) => hitP([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => L(cx, cz, ry, (a * sx) / 2, (b * sz) / 2)), y0, y1, op);
  /** thin collider along segment a-b, th thick */
  const hitSeg = (a, b, th, y0, y1, op) => { const d = dir(a, b), h = [(-d[1] * th) / 2, (d[0] * th) / 2]; hitP([[a[0] - h[0], a[1] - h[1]], [b[0] - h[0], b[1] - h[1]], [b[0] + h[0], b[1] + h[1]], [a[0] + h[0], a[1] + h[1]]], y0, y1, op); };
  const fl = { noNav: true };
  const dl = (x, z, y, r = 0.1) => { if (dry) return; const Lt = B('light'); for (let i = 0; i < 8; i++) { const b1 = (i / 8) * Math.PI * 2, b0 = ((i + 1) / 8) * Math.PI * 2; tn(Lt, [x, y, z], [x + Math.sin(b0) * r, y, z + Math.cos(b0) * r], [x + Math.sin(b1) * r, y, z + Math.cos(b1) * r], [0, -1, 0]); } };
  /** sign-atlas block quad (sign canvas pixels) centred on c facing n */
  const SG = (c, n, w, y0, y1, px, off = 0.012) => VQ('sign', c, n, w, y0, y1, SGN(px), null, off);
  /** wood door (single or double) drawn on a wall: c centre on the wall line, d along the wall, n into the room */
  const door = (c, d, n, w = 0.95, dbl = false, h = 2.3, y = FL) => {
    const r = w / 2, J = (u, o) => add(add(c, d, u), n, o);
    if (!dry) {
      const P = (u, yy) => P3d(J(u, 0.015), yy);
      qn(B('wood'), P(-r, y), P(r, y), P(r, y + h), P(-r, y + h), [n[0], 0, n[1]], [[0, 0], [w, 0], [w, h], [0, h]]);
    }
    for (const u of [-r - 0.035, r + 0.035]) { const p = J(u, 0.02); beam('vc', [p[0], y, p[1]], [p[0], y + h + 0.07, p[1]], 0.07, TRIM); }
    { const p = J(-r - 0.07, 0.02), q = J(r + 0.07, 0.02); beam('vc', [p[0], y + h + 0.035, p[1]], [q[0], y + h + 0.035, q[1]], 0.07, TRIM); }
    if (dbl) { const p = J(0, 0.022); beam('vc', [p[0], y, p[1]], [p[0], y + h, p[1]], 0.014, TRIM); }
    for (const u of dbl ? [-0.12, 0.12] : [r - 0.12]) { const p = J(u, 0.07); beam('vcS', [p[0], y + 0.85, p[1]], [p[0], y + 1.3, p[1]], 0.025, STEEL); }
  };
  const column = (x, z, y0, y1, r = 0.43, solid = true) => {
    CY('colm', x, z, r, y0, y1, 18, null, { top: false });
    CY('vcS', x, z, r + 0.06, y0, y0 + 0.28, 18, COPPER);
    if (solid) hitP(ring(x, z, r + 0.06, 10), y0, y1);
  };

  // ---------------------------------------------------------------- floors: terrazzo atrium, carpet lecture hall with tiers + ramps
  FS('terr', ATR, [], FL);
  const mat = (u0, u1, o0, o1) => QN('vc', F3(u0, o0, FL + 0.004), F3(u1, o0, FL + 0.004), F3(u1, o1, FL + 0.004), F3(u0, o1, FL + 0.004), [0, 1, 0], MATC);
  mat(0.95, 3.5, 0.35, SCR[0] - 0.08); mat(0.95, 3.5, SCR[0] + 0.08, SCR[1] - 0.08);
  hitP(ATR, -0.3, FL, fl);
  FS('carpet', LFRONT, [], FL);
  hitP(LECT, -0.3, FL, fl);
  const H1 = FL + 0.18, H2 = FL + 0.36, H3 = FL + 0.54;
  const T1 = [[6.06, 137.7], [24.51, 137.7], [24.51, 140.1], [25.52, 140.1], [25.52, 140.6], [5.05, 140.6], [5.05, 140.1], [6.06, 140.1]];
  const T2 = [[5.05, 140.6], [25.52, 140.6], [25.52, 141.61], [25.89, 141.61], [25.89, 143.7], [4.70, 143.7], [4.70, 141.64], [5.05, 141.64]];
  const T3 = rect(4.70, 143.7, 25.89, 147.25);
  FS('carpet', T1, [], H1); FS('carpet', T2, [], H2); FS('carpet', T3, [], H3);
  for (const [t, s0, s1, y0, y1] of [[137.7, 6.06, 24.51, FL, H1], [140.6, 5.05, 25.52, H1, H2], [143.7, 4.70, 25.89, H2, H3]]) {
    QN('white', [s0, y0, t], [s1, y0, t], [s1, y1, t], [s0, y1, t], [0, 0, -1]);
    QN('vc', [s0, y1 - 0.035, t - 0.004], [s1, y1 - 0.035, t - 0.004], [s1, y1, t - 0.004], [s0, y1, t - 0.004], [0, 0, -1], BAND);
  }
  for (const r of [rect(6.06, 137.7, 24.51, 140.6), rect(5.05, 140.1, 6.06, 140.6), rect(24.51, 140.1, 25.52, 140.6)]) hitP(r, 0, H1, fl);
  hitP(T2, 0, H2, fl); hitP(T3, 0, H3, fl);
  // side ramps to the first tier (wheelchair seating) with a curb and a steel rail on the tier side
  for (const [r0, r1, k0, k1] of [[5.05, 6.06, 6.06, 6.27], [24.51, 25.52, 24.30, 24.51]]) {
    QN('carpet', [r0, FL, 137.7], [r1, FL, 137.7], [r1, H1, 140.1], [r0, H1, 140.1], [0, 1, -0.075]);
    for (let i = 0; i < 4; i++) hit(r0, 137.7 + 0.6 * i, r1, 140.1, 0, FL + 0.045 * (i + 1), fl);
    fx(k0, FL, 137.7, k1, H1 + 0.08, 140.1, 'white');
    const xm = (k0 + k1) / 2;
    beam('vcS', [xm, FL + 0.9, 137.75], [xm, H1 + 0.9, 140.05], 0.045, STEEL);
    beam('vcS', [xm, FL + 0.08, 137.78], [xm, FL + 0.9, 137.78], 0.04, STEEL);
    beam('vcS', [xm, H1 + 0.08, 140.02], [xm, H1 + 0.9, 140.02], 0.04, STEEL);
    hit(k0, 137.7, k1, 140.1, 0, 1.0);
  }
  yield;

  // ---------------------------------------------------------------- lecture hall: 120 stations at fixed oak tables (registrar)
  const chair = (s, t, h) => { // navy task chair facing the front (-t)
    fx(s - 0.23, h + 0.43, t - 0.22, s + 0.23, h + 0.48, t + 0.22, 'fab', NAVY);
    fx(s - 0.22, h + 0.55, t + 0.2, s + 0.22, h + 0.95, t + 0.25, 'fab', NAVY);
    beam('vcS', [s, h, t], [s, h + 0.43, t], 0.05, DST);
    fx(s - 0.25, h, t - 0.25, s + 0.25, h + 0.03, t + 0.25, 'vcS', DST);
  };
  const TIERS = [[137.7, H1, [[8.6, 15], [16.2, 22.5]], 8, [0.25, 1.7]], [140.6, H2, [[7.2, 15], [16.2, 24]], 10, [0.3, 1.85]], [143.7, H3, [[5.8, 15], [16.2, 25]], 12, [0.35, 2.0]]];
  for (const [t0, h, segs, n, offs] of TIERS) {
    for (const off of offs) {
      const tr = t0 + off;
      for (const [s0, s1] of segs) {
        fx(s0, h + 0.74, tr, s1, h + 0.78, tr + 0.5, 'wood');
        fx(s0 + 0.02, h + 0.12, tr + 0.02, s1 - 0.02, h + 0.74, tr + 0.05, 'wood');
        for (const s of [s0 + 0.05, s1 - 0.05]) fx(s - 0.025, h, tr + 0.02, s + 0.025, h + 0.74, tr + 0.48, 'vcS', DST);
        for (let k = 0; k < n; k++) chair(s0 + ((k + 0.5) * (s1 - s0)) / n, tr + 0.85, h);
        hit(s0, tr, s1, tr + 1.15, h, h + 0.8);
      }
      yield;
    }
  }
  // front: 30 ft chalkboard on the recessed wall, AV screen, lectern, instructor table, projector
  { const t = 132.74, s0 = 10.75, s1 = 19.85;
    QN('vc', [s0, 0.85, t + 0.02], [s1, 0.85, t + 0.02], [s1, 2.15, t + 0.02], [s0, 2.15, t + 0.02], [0, 0, 1], BOARD);
    for (const [a, b] of [[[s0, 0.85], [s1, 0.85]], [[s0, 2.15], [s1, 2.15]], [[s0, 0.85], [s0, 2.15]], [[s1, 0.85], [s1, 2.15]]]) beam('vcS', [a[0], a[1], t + 0.03], [b[0], b[1], t + 0.03], 0.04, ALU);
    fx(s0, 0.8, t, s1, 0.84, t + 0.09, 'vcS', ALU);
    VQ('sign', [15.3, 133.1], [0, 1], 4.0, 1.9, 3.95, SGN([256, 384, 512, 512]));
    fx(13.15, 3.95, 133.0, 17.45, 4.08, 133.18, 'vc', DST);
    fx(11.2, FL, 134.35, 11.8, 1.12, 134.85, 'wood'); fx(11.15, 1.12, 134.3, 11.85, 1.16, 134.9, 'wood');
    hit(11.15, 134.3, 11.85, 134.9, 0, 1.16);
    fx(14.3, 0.74, 134.3, 17.3, 0.78, 135.0, 'wood'); fx(14.32, FL + 0.1, 134.32, 17.28, 0.74, 134.36, 'wood');
    for (const s of [14.35, 17.25]) fx(s - 0.03, FL, 134.32, s + 0.03, 0.74, 134.98, 'vcS', DST);
    hit(14.3, 134.3, 17.3, 135.0, 0, 0.78);
    fx(15.45, CE - 0.55, 138.82, 15.85, CE - 0.4, 139.18, 'vc', c3(0xd8dadc)); beam('vcS', [15.65, CE - 0.4, 139], [15.65, CE, 139], 0.04, DST);
  }
  // walls: oak wainscot to 1 m, cream panels, a chair rail; tile ceiling with light strips
  for (let i = 0; i < LECT.length; i++) {
    if (i === 0 || i === 8) continue;
    const a = LECT[i], b = LECT[(i + 1) % LECT.length], n = inN(LECT, i);
    WL('wood', a, b, FL, 1.0, n); WL('panel', a, b, 1.0, CE, n);
    const p = add(a, n, 0.015), q = add(b, n, 0.015); beam('vc', [p[0], 1.0, p[1]], [q[0], 1.0, q[1]], 0.05, BAND);
  }
  FS('tile', LECT, [], CE, true);
  for (const s of [8.2, 12.2, 15.6, 19.0, 23.0]) for (const t of [135.2, 139.2, 143.2, 146.2]) QN('light', [s - 0.3, CE - 0.01, t - 0.6], [s + 0.3, CE - 0.01, t - 0.6], [s + 0.3, CE - 0.01, t + 0.6], [s - 0.3, CE - 0.01, t + 0.6], [0, -1, 0]);
  // the two door lines off the atrium alcoves: wall stubs, header, oak frame, leaves standing open into the hall
  for (const [t, a0, a1, b0, b1] of [[131.42, 5.05, 5.29, 7.08, 7.32], [131.40, 23.23, 23.48, 25.25, 25.52]]) {
    for (const [s0, s1] of [[a0, a1], [b0, b1]]) { fx(s0, FL, t - 0.06, s1, CE, t + 0.06, 'panel'); hit(s0, t - 0.06, s1, t + 0.06, 0, CE); }
    fx(a1, 2.3, t - 0.06, b0, CE, t + 0.06, 'panel'); hit(a1, t - 0.06, b0, t + 0.06, 2.3, CE, fl);
    for (const tt of [t - 0.07, t + 0.07]) {
      for (const s of [a1, b0]) beam('vc', [s, FL, tt], [s, 2.33, tt], 0.05, TRIM);
      beam('vc', [a1 - 0.025, 2.33, tt], [b0 + 0.025, 2.33, tt], 0.05, TRIM);
    }
    const lw = (b0 - a1) / 2 - 0.02;
    for (const s of [a1 + 0.04, b0 - 0.04]) { fx(s - 0.022, FL + 0.01, t + 0.06, s + 0.022, 2.28, t + 0.06 + lw, 'wood'); hit(s - 0.03, t + 0.06, s + 0.03, t + 0.06 + lw, 0, 2.3); }
    SG([(a1 + b0) / 2, t - 0.06], [0, -1], 0.5, 2.45, 2.95, [256, 128, 384, 256]);
  }
  yield;

  // ---------------------------------------------------------------- atrium walls: cream panels, base band, the lab glazing
  const LABW = [[13, 14.4], [14.65, 15.7], [18.9, 19.9], [21.1, 22.2]], WY = [0.9, 2.5];
  for (let i = 0; i < ATR.length; i++) {
    if (i === 7 || i === 11 || (i >= 18 && i <= 20)) continue;
    const a = ATR[i], b = ATR[(i + 1) % ATR.length], n = inN(ATR, i);
    const holes = i === 3 ? LABW.map(([s0, s1]) => [uAtS(a, b, s0), WY[0], uAtS(a, b, s1), WY[1]]) : [];
    WL('panel', a, b, FL, CE, n, holes);
    WL('vc', add(a, n, 0.012), add(b, n, 0.012), FL, FL + 0.1, n, [], BAND);
  }
  // entry threshold: white returns and head, panel over the door
  for (const i of [18, 20]) WL('white', ATR[i], ATR[i + 1], FL, DH, inN(ATR, i));
  QN('white', F3(DU[0], -0.05, DH), F3(DU[1], -0.05, DH), F3(DU[1], OI, DH), F3(DU[0], OI, DH), [0, -1, 0]);
  WL('panel', FP(DU[0], OI), FP(DU[1], OI), DH, CE, EN);
  // lab glazing on the south-west wall: 1 m deep reveals, a lit workshop backdrop, glass, dark frames, the school band over it
  { const a = NWC, b = NE0, n = inN(ATR, 3);
    LABW.forEach(([s0, s1], k) => {
      const u0 = uAtS(a, b, s0), u1 = uAtS(a, b, s1), p0 = lerp2(a, b, u0), p1 = lerp2(a, b, u1), q0 = add(p0, n, -1), q1 = add(p1, n, -1);
      const [y0, y1] = WY, d = dir(a, b), c = lerp2(a, b, (u0 + u1) / 2);
      WL('vc', p0, q0, y0, y1, d, [], PALE); WL('vc', p1, q1, y0, y1, [-d[0], -d[1]], [], PALE);
      QN('vc', P3d(p0, y0), P3d(p1, y0), P3d(q1, y0), P3d(q0, y0), [0, 1, 0], c3(0x8a8d8a));
      QN('vc', P3d(p0, y1), P3d(p1, y1), P3d(q1, y1), P3d(q0, y1), [0, -1, 0], WH);
      VQ('sign', add(c, n, -1), n, u1 - u0, y0, y1, AT(k * 256, 808, k * 256 + 256, 998));
      VQ('glass', c, n, u1 - u0, y0, y1, undefined, null, 0.02);
      for (const [ua, ya, ub, yb] of [[u0, y0, u1, y0], [u0, y1, u1, y1], [u0, y0, u0, y1], [u1, y0, u1, y1]]) {
        const A = add(lerp2(a, b, ua), n, 0.025), Bp = add(lerp2(a, b, ub), n, 0.025);
        beam('vcS', [A[0], ya, A[1]], [Bp[0], yb, Bp[1]], 0.05, DST);
      }
    });
    SG(lerp2(a, b, uAtS(a, b, 17.6)), n, 2.8, 2.72, 3.07, [0, 64, 512, 128]);
  }
  // doors (oak, trimmed): plan door positions on the atrium walls
  const edgeDoor = (i, at, w, dbl, key = 's') => {
    const a = ATR[i], b = ATR[(i + 1) % ATR.length], u = at === null ? dist(a, b) / 2 : key === 's' ? uAtS(a, b, at) : uAtT(a, b, at);
    door(lerp2(a, b, u), dir(a, b), inN(ATR, i), w, dbl);
  };
  edgeDoor(1, null, 1.8, true);
  edgeDoor(3, 10.1, 1.6, true);
  edgeDoor(4, 122.5, 0.95, false, 't'); edgeDoor(4, 125.5, 0.95, false, 't'); edgeDoor(4, 110.9, 1.8, true, 't');
  for (const s of [14.015, 18.16, 20.61]) edgeDoor(9, s, 0.9, false);
  edgeDoor(10, 129.93, 0.95, false, 't');
  edgeDoor(15, 3.29, 2.2, true);
  // toy cases on the room strip's atrium face (Commons toys photo)
  { const n = 3, xs = 7.8, wd = 1.8, zf = 128.3, zb = 128.76, y0 = 0.45, y1 = 2.15;
    for (let i = 0; i < n; i++) {
      const a = xs + i * wd, b = a + wd;
      fx(a, FL, zf, b, y0, zb, 'wood'); fx(a - 0.01, y1, zf - 0.02, b + 0.01, 2.42, zb, 'wood');
      QN('glass', [a + 0.03, y0, zf], [b - 0.03, y0, zf], [b - 0.03, y1, zf], [a + 0.03, y1, zf], [0, 0, -1]);
      VQ('toy', [(a + b) / 2, zb - 0.005], [0, -1], wd, y0, y1, AT((i % 2) * 512, 512, (i % 2) * 512 + 512, 768));
      for (const x of [a + 0.015, (a + b) / 2, b - 0.015]) fx(x - 0.012, y0, zf - 0.012, x + 0.012, y1, zf + 0.012, 'vcS', BRASS);
      for (let s = 1; s < 4; s++) { const y = y0 + ((y1 - y0) * s) / 4; QN('frost', [a + 0.04, y, zf + 0.02], [b - 0.04, y, zf + 0.02], [b - 0.04, y, zb - 0.01], [a + 0.04, y, zb - 0.01], [0, 1, 0]); }
      for (const x of [a + wd * 0.25, a + wd * 0.75]) dl(x, (zf + zb) / 2, y1 - 0.01, 0.05);
      for (let s = 0; s < 4; s++) {
        const y = y0 + ((y1 - y0) * s) / 4 + 0.012;
        for (let k = 0; k < 3; k++) { const x = a + 0.2 + (k * (wd - 0.4)) / 2, h = 0.1 + ((i * 7 + s * 3 + k) % 5) * 0.035; fx(x - 0.07, y, zf + 0.08, x + 0.07, y + h, zf + 0.2, 'vc', [BLUE, RUST, GOLD, TEAL, WH][(i + s + k) % 5]); }
      }
    }
    for (const x of [xs, xs + n * wd]) fx(x - 0.02, y0, zf, x + 0.02, y1, zb, 'wood');
    hit(xs - 0.02, zf - 0.02, xs + n * wd + 0.02, 128.8, 0, 2.42);
  }
  // wall screen and the school banner on the same face, the column under the void corner
  fx(14.85, 1.0, 128.74, 17.35, 2.4, 128.8, 'vc', BLK);
  VQ('sign', [16.1, 128.74], [0, -1], 2.38, 1.06, 2.34, SGN([256, 384, 512, 512]), null, 0.005);
  SG([10.5, 128.8], [0, -1], 3.2, 2.8, 3.6, [0, 256, 512, 384]);
  column(21.58, 121.4, FL, CE);
  yield;

  // ---------------------------------------------------------------- east entry: open outer leaves, two glass vestibule screens
  { const S = 'vcS', o = OI;
    for (const u of [DU[0] + 0.03, DU[1] - 0.03]) { const p = FP(u, o); beam(S, [p[0], FL, p[1]], [p[0], DH, p[1]], 0.07, DST); }
    { const a = FP(DU[0], o), b = FP(DU[1], o); beam(S, [a[0], 3.2, a[1]], [b[0], 3.2, b[1]], 0.07, DST); }
    QN('glass', F3(DU[0], o, 3.22), F3(DU[1], o, 3.22), F3(DU[1], o, DH), F3(DU[0], o, DH), [EN[0], 0, EN[1]]);
    const leaf = (h, len, sd, top) => { // glass leaf hinged at h, standing open along +EN, its glass pushed sd toward the opening
      const e = add(h, EN, len), tq = [EU[0] * sd * 0.025, EU[1] * sd * 0.025], H = add(h, tq, 1), E = add(e, tq, 1);
      QN('glass', P3d(H, FL + 0.05), P3d(E, FL + 0.05), P3d(E, top - 0.08), P3d(H, top - 0.08), [EU[0] * sd, 0, EU[1] * sd]);
      for (const [y0, y1] of [[FL, FL + 0.12], [top - 0.1, top]]) beam(S, P3d(H, (y0 + y1) / 2), P3d(E, (y0 + y1) / 2), y1 - y0, DST);
      beam(S, P3d(E, FL), P3d(E, top), 0.06, DST);
      const pl = add(add(h, tq, 3), EN, len - 0.2); beam(S, P3d(pl, 0.9), P3d(pl, 1.9), 0.035, STEEL);
      hitP([h, e, add(e, tq, 2), add(h, tq, 2)], 0, top);
    };
    leaf(FP(DU[0] + 0.06, o + 0.05), 0.95, 1, 3.15); leaf(FP(DU[1] - 0.06, o + 0.05), 0.95, -1, 3.15);
    for (const os of SCR) {
      for (const [u0, u1] of [[UA, SDU[0]], [SDU[1], UB]]) {
        QN('glass', F3(u0, os, FL), F3(u1, os, FL), F3(u1, os, CE), F3(u0, os, CE), [EN[0], 0, EN[1]]);
        hitSeg(FP(u0, os), FP(u1, os), 0.08, 0, CE);
        beam(S, F3(u0, os, FL + 0.06), F3(u1, os, FL + 0.06), 0.06, DST);
      }
      QN('glass', F3(SDU[0], os, 2.4), F3(SDU[1], os, 2.4), F3(SDU[1], os, CE), F3(SDU[0], os, CE), [EN[0], 0, EN[1]]);
      hitSeg(FP(SDU[0], os), FP(SDU[1], os), 0.08, 2.4, CE, fl);
      for (const u of [UA + 0.03, (UA + SDU[0]) / 2, SDU[0], SDU[1], (SDU[1] + UB) / 2, UB - 0.03]) beam(S, F3(u, os, FL), F3(u, os, CE), 0.06, DST);
      for (const y of [2.4, CE - 0.04]) beam(S, F3(UA, os, y), F3(UB, os, y), 0.06, DST);
      leaf(FP(SDU[0] + 0.04, os + 0.04), 1.14, 1, 2.38); leaf(FP(SDU[1] - 0.04, os + 0.04), 1.14, -1, 2.38);
    }
    const sc = FP((SDU[0] + SDU[1]) / 2, SCR[1]), nb = [-EN[0], -EN[1]];
    VQ('vc', sc, nb, 2.4, 2.9, 3.2, undefined, DST, 0.02);
    SG(sc, nb, 2.36, 2.92, 3.18, [0, 64, 512, 128], 0.03);
  }
  yield;

  // ---------------------------------------------------------------- ceilings: tile at CE (atrium minus the void), downlights
  FS('tile', CEIL, [], CE, true);
  const inside = (p, r, m) => pip(p, r) && pip([p[0] + m, p[1]], r) && pip([p[0] - m, p[1]], r) && pip([p[0], p[1] + m], r) && pip([p[0], p[1] - m], r);
  for (let s = -8.4; s < 26; s += 2.4) for (let t = 105.6; t < 131.6; t += 2.4) if (inside([s, t], CEIL, 0.4)) dl(s, t, CE - 0.005);
  yield;

  // ---------------------------------------------------------------- void + upper level (visual only): fascias, balcony, guards
  const VCEN = [19, 121], BC = [15.75, 126.05];
  const fas = (a, b, y0, y1) => WL('white', a, b, y0, y1, toward(a, b, VCEN));
  fas(VC0, VC4, CE, L2); fas(VC0, [14, 127.3], CE, L2); fas([17.5, 127.3], [21.5, 127.3], CE, L2);
  fas([21.5, 127.3], [21.5, 121.5], CE, L2); fas([21.5, 121.5], [XE, 121.5], CE, L2); fas(VC4, [XE, 121.5], CE, L2);
  FS('white', rect(14, 124.8, 17.5, 127.3), [], BS, true);
  for (const [a, b] of [[[14, 127.3], [14, 124.8]], [[14, 124.8], [17.5, 124.8]], [[17.5, 124.8], [17.5, 127.3]]]) { const t = toward(a, b, BC); WL('white', a, b, BS, L2, [-t[0], -t[1]]); }
  WL('white', [14, 127.3], [17.5, 127.3], BS, CE, [0, 1]);
  const guard = (a, b) => {
    const d = dir(a, b), Ln = dist(a, b);
    QN('frost', P3d(a, L2 + 0.08), P3d(b, L2 + 0.08), P3d(b, L2 + 1.0), P3d(a, L2 + 1.0), [-d[1], 0, d[0]]);
    beam('vcS', P3d(a, L2 + 0.04), P3d(b, L2 + 0.04), 0.08, ALU);
    beam('wood', P3d(add(a, d, -0.02), L2 + 1.035), P3d(add(b, d, 0.02), L2 + 1.035), 0.07);
    const n = Math.max(1, Math.round(Ln / 1.5));
    for (let i = 0; i <= n; i++) { const p = lerp2(a, b, (Ln * i) / n); beam('vcS', P3d(p, L2 + 0.08), P3d(p, L2 + 1.0), 0.035, ALU); }
  };
  guard(VC0, VC4); guard(VC0, [14, 127.3]); guard([17.5, 127.3], [21.5, 127.3]);
  guard([14, 127.3], [14, 124.8]); guard([14, 124.8], [17.5, 124.8]); guard([17.5, 124.8], [17.5, 127.3]);
  // upper walls (cream; the commons ochre), offices, doors, posters, columns, the commons lounge
  for (let i = 0; i < UPC.length; i++) {
    const a = UPC[i], b = UPC[(i + 1) % UPC.length], n = inN(UPC, i);
    if (i === 6) WL('vc', a, b, L2, CE2, n, [], GOLD); else WL('panel', a, b, L2, CE2, n);
    WL('vc', add(a, n, 0.012), add(b, n, 0.012), L2, L2 + 0.1, n, [], BAND);
  }
  { const a = O0, b = O1, d = dir(a, b), n = inN(UPC, 0), Ln = dist(a, b);
    for (let k = 0; k < 5; k++) {
      const uc = (Ln * (k + 0.5)) / 5, c = lerp2(a, b, uc + 0.5);
      door(lerp2(a, b, uc - 1.3), d, n, 0.95, false, 2.3, L2);
      VQ('vc', c, n, 2.0, L2 + 0.9, L2 + 2.4, undefined, c3(0x2c3238), 0.006);
      VQ('glass', c, n, 2.0, L2 + 0.9, L2 + 2.4, undefined, null, 0.02);
      for (const [ua, ya, ub, yb] of [[-1, 0.9, 1, 0.9], [-1, 2.4, 1, 2.4], [-1, 0.9, -1, 2.4], [1, 0.9, 1, 2.4], [0, 0.9, 0, 2.4]]) {
        const A = add(add(c, d, ua), n, 0.025), Bp = add(add(c, d, ub), n, 0.025);
        beam('vcS', [A[0], L2 + ya, A[1]], [Bp[0], L2 + yb, Bp[1]], 0.05, DST);
      }
    }
  }
  const upDoor = (i, at, key = 's') => { const a = UPC[i], b = UPC[(i + 1) % UPC.length], u = key === 's' ? uAtS(a, b, at) : uAtT(a, b, at); door(lerp2(a, b, u), dir(a, b), inN(UPC, i), 0.95, false, 2.3, L2); };
  upDoor(4, 15.5); upDoor(4, 19.5); upDoor(3, 128.8, 't'); upDoor(7, 130, 't');
  for (const [s, px] of [[6, [0, 384, 128, 512]], [9, [128, 384, 256, 512]], [12, [0, 384, 128, 512]]]) {
    VQ('vc', [s, 133], [0, -1], 0.96, L2 + 0.97, L2 + 1.93, undefined, BLK, 0.008);
    SG([s, 133], [0, -1], 0.9, L2 + 1.0, L2 + 1.9, px, 0.014);
  }
  for (const [x, z] of [[12, 129], [19.15, 129], [6.95, 124.2], [11, 120.6], [16, 116.35], [20.25, 112.65]]) column(x, z, L2, CE2, 0.4, false);
  for (const [x, z] of [[7.6, 130.4], [10.9, 131.2]]) {
    CY('wood', x, z, 0.38, L2 + 0.42, L2 + 0.46, 16); beam('vcS', [x, L2, z], [x, L2 + 0.42, z], 0.06, DST);
    for (const [dx, dz] of [[-0.9, 0], [0.9, 0], [0, 0.95]]) {
      const ry = Math.atan2(dx, dz), cx = x + dx, cz = z + dz;
      rb(cx, L2 + 0.24, cz, 0.7, 0.3, 0.68, ry, 'fab', TEAL);
      const bk = L(cx, cz, ry, 0, 0.3); rb(bk[0], L2 + 0.55, bk[1], 0.72, 0.58, 0.14, ry, 'fab', TEAL);
    }
  }
  // upper ceiling with the skylight well (under me.js's sloped glazing), the atrium name on the void fascia
  FS('tile', UPC, [SKY], CE2, true);
  for (let s = 5.4; s < 26; s += 2.4) for (let t = 106.8; t < 133; t += 2.4) if (inside([s, t], UPC, 0.4) && !pip([s, t], SKY)) dl(s, t, CE2 - 0.005, 0.12);
  for (let i = 0; i < 4; i++) WL('white', SKY[i], SKY[(i + 1) % 4], CE2, CE2 + 0.8, inN(SKY, i));
  FS('sky', SKY, [], CE2 + 0.8, true);
  for (let k = 1; k < 10; k++) { const a = GS(28 + k * 1.2, 22.3), b = GS(28 + k * 1.2, 24.8); beam('vcS', P3d(a, CE2 + 0.76), P3d(b, CE2 + 0.76), 0.06, DST); }
  { const a = GS(28, 23.55), b = GS(40, 23.55); beam('vcS', P3d(a, CE2 + 0.75), P3d(b, CE2 + 0.75), 0.07, DST); }
  SG(onV(VG, 0, 14), toward(VC0, VC4, VCEN), 3.4, CE + 0.04, L2 - 0.04, [0, 0, 512, 64]);
  yield;

  // ---------------------------------------------------------------- the Heavilon Hall clock (1895) on its balcony, dial facing -t
  // clock frame: d behind the dial (+t), l to the viewer's right (-s); CK maps the earlier clock's (x = depth, z = right)
  // coordinates round the dial centre (17.6, 144.25) into it
  const C3 = (d, y, l) => [15.75 - l, y, 125.4 + d];
  const CK = (p) => C3(p[0] - 17.6, p[1], p[2] - 144.25);
  const CN = (n) => [-n[2], n[1], n[0]];
  const DY = 6.8, DR = 1.07;
  const beamK = (k, p, q, w, col) => beam(k, CK(p), CK(q), w, col);
  const fxK = (x0, y0, z0, x1, y1, z1, k, col) => { const a = CK([x0, y0, z0]), b = CK([x1, y1, z1]); fx(Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2]), k, col); };
  const aqK = (k, axis, c, u0, u1, v0, v1, n, col) => {
    const P = axis === 'x' ? (u, v) => [c, v, u] : axis === 'z' ? (u, v) => [u, v, c] : (u, v) => [u, c, v];
    const N = axis === 'x' ? [n, 0, 0] : axis === 'z' ? [0, 0, n] : [0, n, 0];
    QN(k, CK(P(u0, v0)), CK(P(u1, v0)), CK(P(u1, v1)), CK(P(u0, v1)), CN(N), col);
  };
  { const DX = 17.6, DZ = 144.25, ARZ = [143.0, 145.5], ARR = 1.25, ARC = 144.25;
    for (const x of [17.42, 17.78]) {
      for (const z of ARZ) beamK('vc', [x, L2, z], [x, DY, z], 0.075, BRN);
      for (let i = 0; i < 14; i++) {
        const b0 = (i / 14) * Math.PI, b1 = ((i + 1) / 14) * Math.PI;
        beamK('vc', [x, DY + Math.sin(b0) * ARR, ARC - Math.cos(b0) * ARR], [x, DY + Math.sin(b1) * ARR, ARC - Math.cos(b1) * ARR], 0.075, BRN);
      }
    }
    for (const z of ARZ) beamK('vcS', [17.42, DY, z], [17.78, DY, z], 0.05, ALU);
    beamK('vcS', [DX, DY, ARZ[0]], [DX, DY, DZ - DR], 0.04, ALU); beamK('vcS', [DX, DY, DZ + DR], [DX, DY, ARZ[1]], 0.04, ALU);
    if (!dry) {
      const n = 40;
      for (let i = 0; i < n; i++) {
        const b0 = (i / n) * Math.PI * 2, b1 = ((i + 1) / n) * Math.PI * 2;
        const P = (a) => CK([DX, DY + Math.sin(a) * DR, DZ + Math.cos(a) * DR]), uv = (a) => [0.25 + Math.cos(a) * 0.25, 0.75 + Math.sin(a) * 0.25];
        tn(B('dial'), CK([DX, DY, DZ]), P(b0), P(b1), [0, 0, -1], [0.25, 0.75], uv(b0), uv(b1));
      }
    }
    for (let i = 0; i < 32; i++) { const b0 = (i / 32) * Math.PI * 2, b1 = ((i + 1) / 32) * Math.PI * 2; beamK('vcS', [DX, DY + Math.sin(b0) * DR, DZ + Math.cos(b0) * DR], [DX, DY + Math.sin(b1) * DR, DZ + Math.cos(b1) * DR], 0.05, ALU); }
    beamK('vcS', [DX - 0.02, DY, DZ - DR * 0.58], [DX - 0.02, DY, DZ + DR * 0.58], 0.035, ALU);
    const hand = (deg, len, w, col, back = 0.12) => { const a = (deg * Math.PI) / 180, d = [Math.cos(a), Math.sin(a)]; beamK('vc', [DX - 0.05, DY - d[0] * back, DZ - d[1] * back], [DX - 0.05, DY + d[0] * len, DZ + d[1] * len], w, col); };
    hand(359, DR * 0.55, 0.075, BLK); hand(348, DR * 0.86, 0.055, BLK); hand(165, DR * 0.72, 0.012, ALU, 0.2);
    beamK('vc', [DX - 0.09, DY, DZ], [DX - 0.03, DY, DZ], 0.1, BLK);
    // movement: green cast-iron table on curved legs, brass wheels, on a wood plinth (seen through the dial centre)
    const x0 = 18.0, x1 = 19.1, z0 = 143.55, z1 = 144.95, ty = L2 + 0.95;
    fxK(x0 - 0.15, L2, z0 - 0.15, x1 + 0.15, L2 + 0.1, z1 + 0.15, 'wood');
    fxK(x0, ty - 0.08, z0, x1, ty, z1, 'vcS', IRON);
    for (const [x, z, sx, sz] of [[x0 + 0.06, z0 + 0.06, -1, -1], [x1 - 0.06, z0 + 0.06, 1, -1], [x0 + 0.06, z1 - 0.06, -1, 1], [x1 - 0.06, z1 - 0.06, 1, 1]]) {
      const pts = [[0, 0], [0.06, 0.25], [0.02, 0.55], [-0.08, 0.85]].map(([oo, f]) => [x + sx * oo, L2 + 0.1 + (f * (ty - 0.08 - L2 - 0.1)) / 0.85, z + sz * oo]);
      for (let i = 0; i + 1 < pts.length; i++) beamK('vcS', pts[i], pts[i + 1], 0.06, IRON);
    }
    if (!dry) {
      for (const [x, y, z, r] of [[18.3, ty + 0.25, 144.0, 0.2], [18.75, ty + 0.18, 144.4, 0.14], [18.5, ty + 0.32, 144.7, 0.24], [18.9, ty + 0.12, 143.9, 0.1]]) {
        for (let i = 0; i < 16; i++) { const b0 = (i / 16) * Math.PI * 2, b1 = ((i + 1) / 16) * Math.PI * 2; TN('vcS', CK([x, y, z]), CK([x + Math.cos(b0) * r, y + Math.sin(b0) * r, z]), CK([x + Math.cos(b1) * r, y + Math.sin(b1) * r, z]), CN([0, 0, -1]), BRASS); }
        beamK('vcS', [x, y, z - 0.08], [x, y, z + 0.08], 0.03, BRASS);
      }
    }
    for (const z of [143.75, 144.75]) for (const x of [18.15, 18.95]) beamK('vcS', [x, ty, z], [x, ty + 0.5, z], 0.04, IRON);
    beamK('vcS', [18.15, ty + 0.5, 143.75], [18.95, ty + 0.5, 143.75], 0.04, IRON); beamK('vcS', [18.15, ty + 0.5, 144.75], [18.95, ty + 0.5, 144.75], 0.04, IRON);
    beamK('vcS', [DX + 0.05, DY, DZ], [18.5, ty + 0.32, 144.7], 0.025, STEEL);
    // pendulum: rod through the balcony to a glass case hung under it (metour-clock)
    const px = 17.9, pz = 144.25, c0 = [17.6, 143.9], c1 = [18.2, 144.6], y0 = 2.8;
    beamK('vcS', [px, L2 + 0.95, pz], [px, 3.0, pz], 0.02, STEEL);
    aqK('glass', 'x', c0[0], c0[1], c1[1], y0, BS, -1); aqK('glass', 'x', c1[0], c0[1], c1[1], y0, BS, 1);
    aqK('glass', 'z', c0[1], c0[0], c1[0], y0, BS, -1); aqK('glass', 'z', c1[1], c0[0], c1[0], y0, BS, 1);
    for (const x of [c0[0], c1[0]]) for (const z of [c0[1], c1[1]]) beamK('vcS', [x, y0 - 0.06, z], [x, BS, z], 0.035, ALU);
    for (const y of [y0 - 0.04, y0 + 0.06]) {
      beamK('vcS', [c0[0], y, c0[1]], [c1[0], y, c0[1]], 0.03, ALU); beamK('vcS', [c0[0], y, c1[1]], [c1[0], y, c1[1]], 0.03, ALU);
      beamK('vcS', [c0[0], y, c0[1]], [c0[0], y, c1[1]], 0.03, ALU); beamK('vcS', [c1[0], y, c0[1]], [c1[0], y, c1[1]], 0.03, ALU);
    }
    if (!dry) {
      for (let i = 0; i < 12; i++) { // bob: bronze double cone
        const b0 = (i / 12) * Math.PI * 2, b1 = ((i + 1) / 12) * Math.PI * 2, r = 0.085, yc = 3.05, bm = (b0 + b1) / 2;
        const p = (a) => CK([px + Math.cos(a) * r, yc, pz + Math.sin(a) * r]);
        TN('vcS', CK([px, yc + 0.11, pz]), p(b0), p(b1), CN([Math.cos(bm), 0.6, Math.sin(bm)]), c3(0x3a2e24));
        TN('vcS', CK([px, yc - 0.14, pz]), p(b0), p(b1), CN([Math.cos(bm), -0.6, Math.sin(bm)]), c3(0x3a2e24));
      }
    }
  }
  SG([15.75, 124.8], [0, -1], 1.0, 4.0, 4.5, [0, 128, 256, 256]);
  yield;

  // ---------------------------------------------------------------- atrium furniture: oak benches, high tables, bins, a planter
  { const a = NWC, b = NE0, n = inN(ATR, 3), ry = yawOf(dir(a, b));
    for (const s of [12.2, 17]) {
      const c = add(lerp2(a, b, uAtS(a, b, s)), n, 0.9);
      rb(c[0], 0.445, c[1], 1.8, 0.05, 0.48, ry, 'wood');
      for (const lx of [-0.7, 0.7]) { const p = L(c[0], c[1], ry, lx, 0); rb(p[0], 0.22, p[1], 0.06, 0.4, 0.44, ry, 'vcS', DST); }
      hitR(c[0], c[1], 1.84, 0.52, ry, 0, 0.47);
    }
  }
  for (const [x, z] of [[21.6, 124.6], [23.0, 119.2]]) {
    CY('wood', x, z, 0.36, 1.02, 1.06, 16); beam('vcS', [x, FL, z], [x, 1.02, z], 0.07, DST); CY('vcS', x, z, 0.26, FL, FL + 0.03, 12, DST);
    hitP(ring(x, z, 0.36, 8), 0, 1.06);
  }
  for (const [x, z] of [[5.8, 126.0], [25.4, 118.0]]) { CY('vc', x, z, 0.24, FL, 0.95, 12, BLK); CY('vcS', x, z, 0.25, 0.95, 1.05, 12, STEEL); hitP(ring(x, z, 0.26, 8), 0, 1.05); }
  { const x = 25.2, z = 113.2; CY('vc', x, z, 0.3, FL, 0.55, 12, c3(0x3a3c40)); fx(x - 0.22, 0.55, z - 0.22, x + 0.22, 1.6, z + 0.22, 'fab', c3(0x3f6a34)); hitP(ring(x, z, 0.32, 8), 0, 1.6); }

  // ---------------------------------------------------------------- lights (8), pools on the ground floors
  const lt = (p, y, i, d) => K.light(p[0], y, p[1], { intensity: i, distance: d, color: 0xffe2c0, decay: 1.6 });
  const VL = FP(2.23, 3.4);
  lt(VL, 3.7, 14, 9); // vestibule
  lt([-0.5, 129.1], 3.8, 16, 12); // corridor
  lt([9.5, 127.0], 3.8, 20, 14); // atrium, under the gallery
  lt([19, 116.5], 6.5, 26, 20); // void
  lt([15.75, 122.6], 7.2, 18, 12); // the clock
  lt([15.3, 135.5], 3.85, 22, 14); lt([10.5, 141.5], 3.85, 20, 14); lt([20.5, 141.5], 3.85, 20, 14); // lecture hall
  for (const [x, z, r, i] of [[VL[0], VL[1], 2.2, 0.16], [-0.5, 129.1, 2.6, 0.16], [9.5, 127.0, 3.2, 0.14], [19, 116.5, 3.6, 0.14], [15.3, 135.5, 3.0, 0.12]]) K.lightPool(x, z, r, { y: FL + 0.012, intensity: i });

  // ---------------------------------------------------------------- roof colliders (the cut leaves the hall open in the solids)
  hitP(CEIL, CE, MIDH, fl);
  hitP(VOID, CE2, MIDH, fl);
  hitP(LECT, CE, MIDH, fl);
  hitP([GS(US, VW), GS(US, VS), A22, NE0], MIDH, GE, fl);
  hitP([FP(DU[0], -0.01), FP(DU[1], -0.01), FP(DU[1], OI), FP(DU[0], OI)], DH, MIDH, fl);
  hitP(STRIP, 0, MIDH);

  // ---------------------------------------------------------------- camera containment (4 m cells: the frame is yawed), nav
  for (let s = -10; s < 26; s += 4) for (let t = 104; t < 148; t += 4) {
    const pts = [[s + 2, t + 2], [s, t], [s + 4, t], [s + 4, t + 4], [s, t + 4]];
    if (!pts.some((p) => pip(p, ATR) || pip(p, LECT))) continue;
    K.interior({ x0: s, z0: t, x1: s + 4, z1: t + 4 }, 0, pip(pts[0], VOID) ? CE2 : CE);
  }
  if (dry) {
    const nav = (a, b, w) => { const p = K.toW(a[0], a[1]), q = K.toW(b[0], b[1]); K.navOpen.push([p[0], p[1], q[0], q[1], w]); };
    nav(FP(DC, -2), FP(DC, 3.5), 1.8);
    nav(FP(DC, 3.5), [-4, 129], 1.6);
    nav([-4, 129], [4.2, 129.5], 2.0);
    nav([4.2, 129.5], [14, 123.5], 3.0);
    nav([14, 123.5], [24, 112], 3.0);
    nav([14, 123.5], [24.4, 127.5], 2.5);
    nav([6.2, 129.6], [6.2, 134.5], 1.4);
    nav([24.4, 127.5], [24.4, 134.5], 1.4);
    nav([6.2, 135], [24.4, 135], 2.0);
    nav([15.6, 135], [15.6, 146.5], 1.0);
  }
}
