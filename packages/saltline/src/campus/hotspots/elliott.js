// Elliott Hall of Music (1940, Walter Scholer; OSM way/74151922, ELLT). Hero exterior, academic-core (alt) team.
// build(G, zone) -> { id, group, solids, clear, footprints, replaces, floor, view, stats }.
//
// Measurements (docs/alt/academic-core/elliott.md; OSM footprint, LiDAR roof planes, reference/alt/elliott photos):
//   local frame: x = OSM v (0..58.6, NW face -> SE face), z = OSM u (0..56.4, NE end -> SW end), y up; origin at the
//   footprint's north vertex (-72.7, -109.4), Group rotation.y = -0.8831 (same as Hovde).
//   Hall 58.6 x 56.4: limestone base 0..3.95, plain dark red-brown brick to 17.0 with shallow recessed bay joints,
//   columns of three small square windows in stone frames flanked by dotted vents, a dentil cornice 14.0..15.2 with
//   palmette acroteria, a frieze of square carved medallions 15.5..16.3, metal coping/gutter to 17.6; hipped barrel
//   (Spanish) tile band (LiDAR 33.7 deg) round a flat membrane deck at 22.5.
//   SE statue bay (centred on the long SE face): six limestone pilasters 5.35..11.8 on a projecting podium, swag
//   frieze + palmettes, three niches with draped standing figures, three podium doors with lanterns, raised terrace
//   (2.3 m) with a carved retaining wall and a stair at its NE end. NW bay: same order, doors at grade (no photos).
//   SW lobby drum (main entrance, 3rd St loop): lower ring R 21 (limestone 0..3.55 and brick band 3.75..6.1 with grouped
//   windows, coping to 6.45) with the "PURDUE BANDS" Art Deco frontispiece; upper drum R 14 (brick 6.4..12.9, 15
//   limestone lesenes on a 12 deg period with carved capitals, paired vent slits, dentil cornice to 13.75) under a
//   low terracotta tile half-dome (quarter-ellipse to 17.35) with a bronze finial. Behind it a tall flat-topped brick box (x 13..45,
//   top 27.8) with stone bands, slit vents, corner piers and a small penthouse.
//   NE: low annex (OSM outline, 4.5 m) and the connector block that takes Hovde's bridge (to 12.85).
// Interior (lazy; rebuilt from the campus floor plans 7 Dec 2026, lib/alt-academic-core-elliott-interior.js): the public
//   way in is the NE annex front under the Hovde bridge connector (open porch -> glass vestibule -> ground lobby GH01 ->
//   two imperial stair halls -> first-floor lobby 1H01 -> six passages into the back of the house); the fan of raked rows
//   falls to a curved forestage and the stage at the SW end, under the fly tower (the tall box). The 1st-floor plan puts the
//   stair halls at first-floor height in the annex, so the annex is two storeys over x 14.9..43.5 (STB). The Deco door in
//   the drum is closed (no interior behind it). Colliders from a dry pass of the same plan; the shell is explicit solids.
import { packPlain } from './lib/alt-academic-core-pack.js';
import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { walkTreeSolids } from './lib/alt-academic-core-conifer.js';
import { distPath, fillPoly, inPoly, ribbon, std, tex } from './lib/common.js';
import { Kit, T, pbr, flat, glassMat, parallaxGlass, wallEdges, lodRoot, cv, ctex, hasDOM, strokeText3D } from './lib/g3-southwest-kit.js';
import { railing, handrail, lathe } from './lib/alt-academic-core-classical.js';
import { tileBandRect, capRoll, spanishTileTexture } from './lib/alt-academic-core-tile.js';
import data from './data/elliott.json';
import { createInterior, runPlan } from './lib/interior-kit.js';
import { EI, ELLIOTT_ROOMS, elliottPlan, elliottInteriorMats, elliottWarm } from './lib/alt-academic-core-elliott-interior.js';

const ID = 'elliott';
const OSM = 'way/74151922';
const O = [-72.7, -109.4], U = [-0.77272841, 0.6347368], V = [0.6347368, 0.77272841];
const TH = Math.atan2(-V[1], V[0]);
const W = (x, z) => [O[0] + V[0] * x + U[0] * z, O[1] + V[1] * x + U[1] * z]; // local -> world
const L = (X, Z) => { const dx = X - O[0], dz = Z - O[1]; return [dx * V[0] + dz * V[1], dx * U[0] + dz * U[1]]; }; // world -> local
const FAR = 250;
const D2R = Math.PI / 180;

// ---- plan / elevations (local) ----
const HX = 58.6, HZ = 56.4, HR = [[0, 0], [HX, 0], [HX, HZ], [0, HZ]];
const BASE = 3.95, WALL = 17.0, EAVE = 17.6, RS = 0.667, RR = 7.3, ROH = 0.45;
const DC = [29.1, 66.4], R1 = 21, R2 = 14.0, RING_TOP = 6.45, LES = 12; // upper drum radius (aerial tile ring ~14.5 m, distant photo ~13 m); lesene period in degrees, one on the axis
const UD = { les1: 11.55, cap1: 12.15, slit0: 12.25, slit1: 12.75, corn0: 12.85, top: 13.75 };
const DOME = { r0: 14.5, y0: 13.75, H: 3.6, rings: 7 }; // low terracotta dome cap over the drum
const BT = 27.8; // tall box top (distant photo scaled by the LiDAR hall eave: ~27-28 m)
const BX0 = 13, BX1 = 45, BW = BX1 - BX0; // tall box, 32 m wide on the drum axis
const BOX = [[BX0, 50.4], [BX1, 50.4], [BX1, 60.8], [BX1 + 0.35, 60.8], [BX1 + 0.35, 62.75], [BX1 - 1.6, 62.75], [BX1 - 1.6, 62.4], [BX0 + 1.6, 62.4], [BX0 + 1.6, 62.75], [BX0 - 0.35, 62.75], [BX0 - 0.35, 60.8], [BX0, 60.8]];
const BOXB = [[13.45, 13.85], [17.1, 17.5], [BT - 2.8, BT - 2.25]], SLITX = [19.4, 25.8, 32.2, 38.6], SLITY = [21.3, 22.9];
const BAY = 28.2, PIL = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5], NICHE = [-3, 0, 3], POD = 5.35;
const BAR = { P: 0.3, A: 0.085, seg: 6 };
const TERR = { x1: 62.4, z0: 18.2, z1: 38.2, y: 2.3 }, ST = { z0: 14.0, n: 14, t: 0.3, x0: 59.6, x1: 62.0 };
const ENT = { y: 0.76, x0: 26.4, x1: 31.8, z0: 87.0, z1: 89.2, n: 4, h: 0.19, t: 0.32, w: 3.6 };
// low curb step in front of the bottom tread [x0, z0, x1, z1] and its top (local; the sidewalk is ~0.1-0.2 below 0)
const PLINTH = [DC[0] - ENT.w / 2 - 0.2, ENT.z1 + ENT.n * ENT.t, DC[0] + ENT.w / 2 + 0.2, ENT.z1 + ENT.n * ENT.t + 0.4], PLINTH_Y = 0.04;
const ANNEX = [[55.9, 0], [55.8, -5.1], [55.4, -6.1], [54.7, -6.9], [53.6, -7.3], [46, -7.4], [45.9, -8.3], [45.3, -9], [44.5, -9.5], [32.9, -9.7], [25.6, -9.7], [14, -9.7], [13.1, -9.2], [12.7, -8.3], [12.5, -7.6], [5.1, -7.8], [4.2, -7.6], [3.3, -6.7], [2.9, -5.9], [2.8, 0]];
const AN_H = 4.5, CONN = { x0: 25.4, x1: 33.0, z0: -9.7, z1: 0, y1: 12.85 };
// two-storey part of the annex round the stair halls (the 1st-floor plan: stairs to the first floor either side of the
// connector, low roof only beyond them); its front follows the annex outline
const STB = { x0: 14.9, x1: 43.5, h: 7.6 };
const STBP = [[STB.x0, -9.7], [CONN.x0, -9.7], [CONN.x1, -9.7], [STB.x1, -9.7 + ((STB.x1 - 32.9) / (44.5 - 32.9)) * 0.2], [STB.x1, 0], [STB.x0, 0]];
const PORCH = { x0: EI.VX[0], x1: EI.VX[1], z0: -9.7, z1: EI.ZO, h: EI.GC }; // open porch under the connector
/** clip a polygon to x <= c (keep < 0) or x >= c (keep > 0) */
const clipX = (poly, c, keep) => {
  const out = [], ins = (p) => (keep < 0 ? p[0] <= c : p[0] >= c);
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    if (ins(p)) out.push(p);
    if (ins(p) !== ins(q)) { const t = (c - p[0]) / (q[0] - p[0]); out.push([c, p[1] + t * (q[1] - p[1])]); }
  }
  return out;
};
const ANNEX_W = clipX(ANNEX, STB.x0, -1), ANNEX_E = clipX(ANNEX, STB.x1, 1);
const STAGE_X = [13.4, 45.2]; // the proscenium / stage-house opening through the hall's SW wall (to the stage ceiling, 15.0)

// hall faces: a = left end seen from outside, u runs left -> right, n outward
const LONG = { joints: [6.9, 15.4, 41.0, 49.5], wins: [11.2, 45.2], bay: true }, ENDF = { joints: [7, 51.6], wins: [14, 44.6], bay: false };
const FACES = {
  nw: { a: [0, 0], b: [0, HZ], n: [-1, 0], ...LONG },
  se: { a: [HX, HZ], b: [HX, 0], n: [1, 0], ...LONG },
  ne: { a: [HX, 0], b: [0, 0], n: [0, -1], ...ENDF },
  sw: { a: [0, HZ], b: [HX, HZ], n: [0, 1], ...ENDF },
};
for (const [k, f] of Object.entries(FACES)) { f.k = k; f.L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]); f.t = [(f.b[0] - f.a[0]) / f.L, (f.b[1] - f.a[1]) / f.L]; }
const fp = (f, u, y, d = 0) => [f.a[0] + f.t[0] * u + f.n[0] * d, y, f.a[1] + f.t[1] * u + f.n[1] * d];
// SW face: hidden behind the drum ring (below 6.45) and the tall box (above)
const hidden = (f, u, y) => f.k === 'sw' && (y < RING_TOP ? u > 7.6 && u < 50.4 : u > BX0 - 0.6 && u < BX1 + 0.6);
const arcP = (r, deg) => [DC[0] + r * Math.sin(deg * D2R), DC[1] + r * Math.cos(deg * D2R)];
const arc = (r, step = 7.5) => { const p = []; for (let a = -90; a <= 90 + 1e-6; a += step) p.push(arcP(r, a)); return p; };
const LR = [[DC[0] - R1, HZ], ...arc(R1), [DC[0] + R1, HZ]];
const UR = [[DC[0] - R2, 62.4], ...arc(R2, LES / 2), [DC[0] + R2, 62.4]];
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// u of point p along Kit.wall(a, b, { normal: n }) (the kit swaps a/b so that its normal is (-tz, tx))
const uK = (a, b, n, p) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], o = a; if (-t[1] * n[0] + t[0] * n[1] < 0) { o = b; t = [-t[0], -t[1]]; } return (p[0] - o[0]) * t[0] + (p[1] - o[1]) * t[1]; };

// ---- canvas textures ----
let seedS = 1;
const rnd = () => ((seedS = (seedS * 16807) % 2147483647) / 2147483647);
const STONE = '#c6c3b8', STONE_D = '#8a877c', STONE_L = '#e2e0d8'; // cooler grey-buff (photo: Elliott's Indiana limestone reads grey, not cream)
function palmTexture() {
  if (!hasDOM) return null;
  const c = cv(128, 128), g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  for (let i = -3; i <= 3; i++) {
    g.save(); g.translate(64, 118); g.rotate(i * 0.3);
    const len = 92 - Math.abs(i) * 9;
    g.fillStyle = STONE; g.strokeStyle = STONE_D; g.lineWidth = 3;
    g.beginPath(); g.ellipse(0, -len / 2, 9, len / 2, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }
  g.fillStyle = STONE; g.fillRect(40, 108, 48, 20); g.strokeStyle = STONE_D; g.strokeRect(40, 108, 48, 20);
  return ctex(c);
}
function medalTexture() {
  if (!hasDOM) return null;
  const c = cv(128, 128), g = c.getContext('2d');
  g.fillStyle = STONE; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = STONE_D; g.lineWidth = 6; g.strokeRect(10, 10, 108, 108);
  g.strokeStyle = STONE_L; g.lineWidth = 3; g.strokeRect(16, 16, 96, 96);
  for (let i = 0; i < 8; i++) {
    g.save(); g.translate(64, 64); g.rotate((i * Math.PI) / 4);
    g.fillStyle = i % 2 ? '#b8b5aa' : '#dcdad2'; g.strokeStyle = STONE_D; g.lineWidth = 2;
    g.beginPath(); g.ellipse(0, -24, 10, 22, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore();
  }
  g.fillStyle = '#aaa79c'; g.beginPath(); g.arc(64, 64, 10, 0, 7); g.fill();
  return ctex(c);
}
function swagTexture() {
  if (!hasDOM) return null;
  const c = cv(256, 64), g = c.getContext('2d');
  g.fillStyle = STONE; g.fillRect(0, 0, 256, 64);
  const garland = (col, w, dy) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(22, 14 + dy); g.quadraticCurveTo(128, 78 + dy, 234, 14 + dy); g.stroke(); };
  garland(STONE_D, 12, 2); garland('#dedcd4', 8, -1);
  for (let i = 0; i < 18; i++) { const t = (i + 0.5) / 18, x = 22 + 212 * t, y = 14 + 64 * 2 * t * (1 - t) * 0.98; g.fillStyle = i % 2 ? '#adaa9f' : STONE_L; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  for (const x of [22, 234]) { g.fillStyle = STONE_D; g.fillRect(x - 3, 8, 6, 30); g.fillStyle = STONE_L; g.beginPath(); g.arc(x, 10, 6, 0, 7); g.fill(); }
  return ctex(c);
}
function panelTexture() {
  if (!hasDOM) return null;
  const c = cv(128, 64), g = c.getContext('2d');
  g.fillStyle = STONE; g.fillRect(0, 0, 128, 64);
  g.strokeStyle = STONE_D; g.lineWidth = 4; g.strokeRect(6, 6, 116, 52);
  g.strokeStyle = STONE_L; g.lineWidth = 2; g.strokeRect(11, 11, 106, 42);
  g.fillStyle = '#bfb49d'; g.beginPath(); g.moveTo(64, 14); g.lineTo(96, 32); g.lineTo(64, 50); g.lineTo(32, 32); g.closePath(); g.fill();
  g.fillStyle = STONE_L; g.beginPath(); g.arc(64, 32, 7, 0, 7); g.fill();
  return ctex(c);
}
// "Purdue Bands" doorway relief backing: panel shade behind the 3D staves (photo bands-sign)
function reliefTexture() {
  if (!hasDOM) return null;
  const c = cv(512, 256), g = c.getContext('2d');
  g.fillStyle = '#c8c5ba'; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = STONE_D; g.lineWidth = 8; g.strokeRect(6, 6, 500, 244);
  // staves and notes are real geometry now; the canvas only adds weathering streaks and the recessed-panel shade
  for (let i = 0; i < 6; i++) { const x = 24 + i * 80; g.fillStyle = 'rgba(60,58,50,0.28)'; g.fillRect(x, 14, 72, 228); g.fillStyle = 'rgba(70,68,60,0.08)'; g.fillRect(x + 6, 200, 60, 40); }
  return ctex(c);
}
function ventTexture() { // dotted ventilation strip (cast stone grille): dots on transparent, alpha-tested
  if (!hasDOM) return null;
  const c = cv(32, 512), g = c.getContext('2d');
  g.clearRect(0, 0, 32, 512);
  g.fillStyle = '#2a201c';
  for (let y = 8; y < 512; y += 16) for (const x of [9, 23]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  return ctex(c);
}

// ---- far LOD atlas (1024 x 2048): every elevation painted at ~18 px/m ----
const AT = {
  A: [0, 0, 1024, 320], B: [0, 320, 1024, 640], C: [0, 640, 1024, 960], D: [0, 960, 1024, 1500],
  E: [0, 1500, 256, 2040], F: [256, 1500, 512, 1800], F2: [512, 1500, 768, 1800], F3: [768, 1500, 1024, 1800],
  G: [256, 1800, 512, 2040], H: [512, 1800, 768, 2040], I: [768, 1800, 1024, 2040],
};
const BRICK_FAR = '#6e3b2f', LIME_FAR = '#bdb9ac', LIME_LT = '#cdcac0', GLASS_FAR = '#2a3036', JOINT_FAR = '#552c22';
function farAtlas() {
  if (!hasDOM) return null;
  const c = cv(1024, 2048), g = c.getContext('2d');
  seedS = 99;
  const reg = (rect, Lm, Hm) => {
    const [x0, y0, x1, y1] = rect, sx = (x1 - x0) / Lm, sy = (y1 - y0) / Hm;
    const f = (u0, v0, u1, v1, col) => { g.fillStyle = col; g.fillRect(x0 + u0 * sx, y1 - v1 * sy, (u1 - u0) * sx, (v1 - v0) * sy); };
    const brick = (v0 = 0, v1 = Hm) => {
      f(0, v0, Lm, v1, BRICK_FAR);
      const n = Math.floor((Lm * (v1 - v0)) * 1.5);
      for (let i = 0; i < n; i++) { const u = rnd() * Lm, v = v0 + rnd() * (v1 - v0); f(u, v, u + 0.3 + rnd() * 0.6, v + 0.1 + rnd() * 0.2, rnd() < 0.5 ? 'rgba(40,16,10,0.25)' : 'rgba(150,90,70,0.18)'); }
    };
    return { f, brick, Lm, Hm };
  };
  const winCol = (r, cU) => { for (const y of [6.3, 8.4, 10.5]) { r.f(cU - 0.72, y - 0.17, cU + 0.72, y + 1.27, LIME_LT); r.f(cU - 0.55, y, cU + 0.55, y + 1.1, GLASS_FAR); } for (const s of [-1, 1]) r.f(cU + s * 1.0 - 0.12, 6.2, cU + s * 1.0 + 0.12, 11.7, '#4e2d24'); };
  const hallBands = (r) => {
    r.f(0, 0, r.Lm, BASE, LIME_FAR); r.f(0, 0, r.Lm, 0.25, '#aaa79c'); r.f(0, 3.75, r.Lm, BASE, LIME_LT);
    r.f(0, 13.95, r.Lm, 15.2, LIME_LT); r.f(0, 14.3, r.Lm, 14.5, '#9a978c'); r.f(0, 14.95, r.Lm, 15.2, '#dcdad2');
    r.f(0, 17.0, r.Lm, 17.6, '#8f8d86');
    const n = Math.floor(r.Lm / 8.8), st = (r.Lm - (n - 1) * 8.8) / 2;
    for (let i = 0; i < n; i++) r.f(st + i * 8.8 - 0.45, 15.45, st + i * 8.8 + 0.45, 16.35, LIME_LT);
    for (let u = 1.5; u < r.Lm - 1; u += 3) r.f(u - 0.2, 15.2, u + 0.2, 15.75, '#cdc4b0');
  };
  // A / B: long faces (SE with niches + terrace door band, NW with doors at grade)
  for (const [key, se] of [['A', true], ['B', false]]) {
    const r = reg(AT[key], HZ, EAVE); r.brick();
    hallBands(r);
    for (const j of LONG.joints) r.f(j - 0.2, BASE, j + 0.2, 13.95, JOINT_FAR);
    for (const w of LONG.wins) winCol(r, w);
    r.f(BAY - 8.6, 0, BAY + 8.6, POD, LIME_FAR); r.f(BAY - 8.72, POD - 0.2, BAY + 8.72, POD, LIME_LT);
    for (const p of PIL) { r.f(BAY + p - 0.5, POD, BAY + p + 0.5, 11.8, LIME_LT); r.f(BAY + p - 0.25, 13.1, BAY + p + 0.25, 13.8, LIME_LT); }
    r.f(BAY - 8.6, 11.8, BAY + 8.6, 13.1, LIME_LT); r.f(BAY - 8.6, 12.6, BAY + 8.6, 12.75, '#9a978c');
    for (const n of NICHE) {
      if (se) { r.f(BAY + n - 0.6, 5.4, BAY + n + 0.6, 10.0, LIME_LT); r.f(BAY + n - 0.45, 5.5, BAY + n + 0.45, 9.9, '#6b5b4c'); r.f(BAY + n - 0.2, 5.75, BAY + n + 0.2, 8.85, '#d6d4cc'); r.f(BAY + n - 0.11, 8.85, BAY + n + 0.11, 9.15, '#d6d4cc'); }
      r.f(BAY + n - 0.55, 10.8, BAY + n + 0.55, 11.4, LIME_LT);
      if (se) r.f(BAY + n - 0.7, 2.3, BAY + n + 0.7, 4.45, GLASS_FAR); else r.f(BAY + n - 0.75, 0, BAY + n + 0.75, 2.7, GLASS_FAR);
    }
    if (se) { r.f(2.6, 0, 4.0, 2.7, GLASS_FAR); r.f(2.4, 2.75, 4.2, 3.15, '#1f5a3a'); }
  }
  { // C: end faces
    const r = reg(AT.C, HX, EAVE); r.brick(); hallBands(r);
    for (const j of ENDF.joints) r.f(j - 0.2, BASE, j + 0.2, 13.95, JOINT_FAR);
    for (const w of ENDF.wins) winCol(r, w);
  }
  { // D: tall box, v = y - 6.4, u = x - 11
    const H = BT - 6.4, r = reg(AT.D, BW, H), y = (yy) => yy - 6.4; r.brick();
    for (const [a, b] of BOXB) r.f(0, y(a), BW, y(b), LIME_LT);
    r.f(0, y(BT - 0.25), BW, H, '#cfc6b2');
    for (const cx of SLITX) for (const s of [-0.55, 0, 0.55]) r.f(cx - BX0 + s - 0.125, y(SLITY[0]), cx - BX0 + s + 0.125, y(SLITY[1]), '#2a201c');
    r.f(0, 0, 0.35, H, 'rgba(30,12,8,0.35)'); r.f(BW - 0.35, 0, BW, H, 'rgba(30,12,8,0.35)');
  }
  { // E: one 15 deg period of the upper drum (lesene in the middle, slits on the edges), v = y - 6.4
    const Hm = UD.top - 6.4, Lm = (R2 * Math.PI * LES) / 180, r = reg(AT.E, Lm, Hm), m = Lm / 2, y = (yy) => yy - 6.4; r.brick();
    r.f(m - 0.42, 0, m + 0.42, y(UD.les1), LIME_LT); r.f(m - 0.55, y(UD.les1), m + 0.55, y(UD.cap1), LIME_LT); r.f(0, y(11.45), Lm, y(11.6), LIME_LT);
    for (const s of [-0.2, 0.2]) r.f(s - 0.06, y(UD.slit0), s + 0.06, y(UD.slit1), '#2a201c'), r.f(Lm + s - 0.06, y(UD.slit0), Lm + s + 0.06, y(UD.slit1), '#2a201c');
    r.f(0, y(UD.corn0), Lm, Hm, LIME_LT); r.f(0, y(13.05), Lm, y(13.2), '#9a978c');
  }
  for (const [key, win] of [['F', false], ['F2', true]]) { // lower drum chord (7.5 deg = 2.75 m)
    const r = reg(AT[key], 2.75, RING_TOP); r.f(0, 0, 2.75, 3.55, LIME_FAR); r.f(0, 3.55, 2.75, 3.75, LIME_LT); r.brick(3.75, 6.1); r.f(0, 6.1, 2.75, RING_TOP, LIME_LT);
    if (win) { r.f(0.9, 0.7, 1.85, 2.2, GLASS_FAR); r.f(0.92, 4.35, 1.83, 5.55, GLASS_FAR); }
  }
  { // F3: annex bay 6.4 m
    const r = reg(AT.F3, 6.4, AN_H); r.brick(); r.f(0, 0, 6.4, 0.6, LIME_FAR); r.f(2.55, 1.2, 3.85, 2.9, GLASS_FAR); r.f(2.45, 1.08, 3.95, 1.2, LIME_LT); r.f(0, 3.9, 6.4, AN_H, LIME_LT);
  }
  { // G: frontispiece front, x 27.4..30.8, y 0..5.3
    const r = reg(AT.G, 3.4, 5.3); r.f(0, 0, 3.4, 5.3, LIME_LT); r.f(0, 0, 3.4, ENT.y, '#b4b1a6');
    r.f(0.8, ENT.y, 2.6, 2.85, '#1d2228'); r.f(0.85, 2.98, 2.55, 3.24, '#6a5a48'); r.f(0.75, 3.4, 2.65, 5.2, '#c4b9a2');
    for (let k = 0; k < 7; k++) r.f(0.8 + k * 0.3 - 0.045, 3.4, 0.8 + k * 0.3 + 0.045, 5.28, '#e0d8c6');
    for (let k = 0; k < 4; k++) for (const x of [0.05, 2.7]) r.f(x, 4.55 + k * 0.17, x + 0.65, 4.58 + k * 0.17, '#8d8371');
  }
  { // H: connector side (9.7 m x 8.85 m, y 4..12.85)
    const r = reg(AT.H, 9.7, 8.85); r.brick(); r.f(0, 8.5, 9.7, 8.85, LIME_LT);
    for (const u of [2.5, 4.9, 7.3]) for (const [v0, v1] of [[0.9, 2.9], [4.1, 6.3]]) r.f(u - 0.6, v0, u + 0.6, v1, GLASS_FAR);
  }
  { const r = reg(AT.I, 4, 4); r.brick(); }
  const t = ctex(c); t.anisotropy = 8; return t;
}
const uvR = (rect, fu0 = 0, fv0 = 0, fu1 = 1, fv1 = 1) => {
  const [x0, y0, x1, y1] = rect, u = (f) => (x0 + (x1 - x0) * f) / 1024, v = (f) => 1 - (y1 - (y1 - y0) * f) / 2048;
  return [[u(fu0), v(fv0)], [u(fu1), v(fv0)], [u(fu1), v(fv1)], [u(fu0), v(fv1)]];
};

// low red-tile half-dome over the upper drum (barrel-corrugated, ridged normals), θ from -90 (NW side) to +90 (SE side).
// Profile: quarter ellipse from the cornice (r0, y0) up to the apex at the drum centre (0, y0 + H), in `rings` rings; the
// corrugation count is fixed from the base so the barrels converge toward the apex like real tile courses.
function tileDome(B, { r0, y0, H, rings = 7 }, barrel) {
  const A = barrel ? barrel.A : 0, Lc = Math.PI * r0, Nc = Math.round(Lc / (barrel ? barrel.P : 1));
  const put = (p, n, uv) => { B.p.push(p[0], p[1], p[2]); B.n.push(n[0], n[1], n[2]); B.uv.push(uv[0], uv[1]); };
  const prof = [], vs = [0];
  for (let j = 0; j <= rings; j++) { const ph = (j / rings) * (Math.PI / 2) * 0.985; prof.push([r0 * Math.cos(ph), y0 + H * Math.sin(ph), Math.cos(ph) / r0, Math.sin(ph) / H]); }
  for (let j = 1; j <= rings; j++) vs.push(vs[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]));
  for (let j = 0; j < rings; j++) {
    const segs = barrel ? Nc * (prof[j][0] > r0 * 0.5 ? barrel.seg : 4) : 24;
    const vert = (i, jj) => {
      const [r, y, nr0, ny0] = prof[jj], nl0 = Math.hypot(nr0, ny0), nr = nr0 / nl0, ny = ny0 / nl0;
      const f = i / segs, th = (-90 + 180 * f) * D2R, sx = Math.sin(th), cz = Math.cos(th);
      const N = [sx * nr, ny, cz * nr], Tn = [cz, 0, -sx], k = r / r0;
      const ph = f * Nc, h = (A * k * (1 - Math.cos(2 * Math.PI * ph))) / 2, dh = barrel ? (A * Math.PI * Math.sin(2 * Math.PI * ph)) / barrel.P : 0;
      const nn = [N[0] - dh * Tn[0], N[1], N[2] - dh * Tn[2]], l2 = Math.hypot(...nn);
      return { p: [DC[0] + r * sx + N[0] * h, y + N[1] * h, DC[1] + r * cz + N[2] * h], n: nn.map((q) => q / l2), uv: [(f * Lc * k) / (0.3 * 8), vs[jj] / (0.4 * 8)] };
    };
    for (let i = 0; i < segs; i++) {
      const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1);
      put(a.p, a.n, a.uv); put(b.p, b.n, b.uv); put(c.p, c.n, c.uv); B.tris++;
      put(a.p, a.n, a.uv); put(c.p, c.n, c.uv); put(d.p, d.n, d.uv); B.tris++;
    }
  }
  return prof;
}
// straight extension of the half-dome profile back to the stage-house wall (z 62.4 → DC z) on both flanks, plus an apex strip
function domeExt(B, prof, z0 = 62.4) {
  const put = (p, n, uv) => { B.p.push(p[0], p[1], p[2]); B.n.push(n[0], n[1], n[2]); B.uv.push(uv[0], uv[1]); };
  const z1 = DC[1], quad = (a, b, c, d, n, ua) => { put(a, n, ua[0]); put(b, n, ua[1]); put(c, n, ua[2]); B.tris++; put(a, n, ua[0]); put(c, n, ua[2]); put(d, n, ua[3]); B.tris++; };
  let v = 0;
  for (let j = 0; j < prof.length - 1; j++) {
    const [r0, y0, a0, b0] = prof[j], [r1, y1, a1, b1] = prof[j + 1], nr = (a0 + a1) / 2, ny = (b0 + b1) / 2, l = Math.hypot(nr, ny);
    const dv = Math.hypot(r1 - r0, y1 - y0) / 3.2, uv = [[z0 / 2.4, v], [z1 / 2.4, v], [z1 / 2.4, v + dv], [z0 / 2.4, v + dv]];
    for (const s of [-1, 1]) {
      const n = [(s * nr) / l, ny / l, 0], A = [DC[0] + s * r0, y0, z0], Bp = [DC[0] + s * r0, y0, z1], C = [DC[0] + s * r1, y1, z1], D = [DC[0] + s * r1, y1, z0];
      if (s < 0) quad(A, Bp, C, D, n, uv); else quad(Bp, A, D, C, n, uv);
    }
    v += dv;
  }
  const [ra, ya] = prof[prof.length - 1];
  quad([DC[0] - ra, ya, z1 + ra], [DC[0] + ra, ya, z1 + ra], [DC[0] + ra, ya, z0], [DC[0] - ra, ya, z0], [0, 1, 0], [[0, v], [0.2, v], [0.2, v + 0.3], [0, v + 0.3]]);
}
// standing draped figure / bust / lantern profiles [r, y]
const FIG = [[0.001, 0], [0.27, 0], [0.28, 0.12], [0.26, 0.5], [0.23, 1.0], [0.2, 1.4], [0.215, 1.75], [0.19, 2.05], [0.13, 2.25], [0.08, 2.31], [0.09, 2.39], [0.115, 2.5], [0.105, 2.63], [0.06, 2.72], [0.001, 2.74]];
const BUST = [[0.001, 0], [0.24, 0], [0.25, 0.12], [0.16, 0.2], [0.27, 0.32], [0.25, 0.44], [0.08, 0.52], [0.07, 0.57], [0.11, 0.64], [0.12, 0.77], [0.09, 0.87], [0.001, 0.92]];
const rep = (m, sx, sy = sx) => { for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].repeat.set(sx, sy); return m; };

export async function build(G, zone) {
  // ================= materials =================
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const limePT = T('hifi/academic-core/limep-col.jpg'); limePT.repeat.set(1 / 2.5, 1 / 2.5);
  const stepT = T('hifi/academic-core/limep-col.jpg'); stepT.repeat.set(1 / 2.5, 1 / 2.5);
  const at = farAtlas();
  const M = {
    brick: rep(pbr('hifi/academic-core/brick', { ns: 0.9, color: 0xa88a80 }), 1 / 1.4),
    lime: rep(pbr('hifi/academic-core/lime', { noRough: true, roughness: 0.82, ns: 0.6, color: 0xe3e0d6 }), 1 / 3),
    limeP: std({ map: limePT, roughness: 0.85, color: 0xe8e5dc }),
    statue: std({ map: limePT, roughness: 0.8, color: 0xdedfda }),
    step: std({ map: stepT, roughness: 0.9, color: 0xdadbd6 }),
    tileB: std({ map: spanishTileTexture({ seed: 41 }), roughness: 0.72 }),
    tileF: flat(0xa24527, { roughness: 0.85 }),
    roofF: flat(0x6b6862, { roughness: 0.95 }),
    roofL: flat(0x9d9a93, { roughness: 0.95 }),
    metal: flat(0x8d9091, { roughness: 0.55, metalness: 0.3 }),
    glass: parallaxGlass({ color: 0x6f7f8a, room: [3.0, 3.0, 4.0], lit: 0.35, blinds: 0.6, fresnel: 1.2, seed: 53, name: 'ellt_glass' }),
    glassD: glassMat({ color: 0x1b2026, roughness: 0.1, metalness: 0.6 }),
    bronze: flat(0x3d3128, { roughness: 0.45, metalness: 0.5 }),
    bust: flat(0x4a3a26, { roughness: 0.4, metalness: 0.6 }),
    letters: flat(0x3a332c, { roughness: 0.5, metalness: 0.4 }),
    rail: flat(0x2e2f30, { roughness: 0.5, metalness: 0.5 }),
    lamp: flat(0x2a2a28, { roughness: 0.5, metalness: 0.4 }),
    lampG: std({ color: 0xfff1d0, emissive: new Color(0x6a5a3a), roughness: 0.3 }),
    slit: flat(0x221b18, { roughness: 0.9 }),
    pent: flat(0x3a3836, { roughness: 0.8 }),
    awning: flat(0x1f5a3a, { roughness: 0.7 }),
    canopy: flat(0xd6d6d2, { roughness: 0.6 }),
    conc: std({ map: tex('walk/concrete-albedo.jpg'), roughness: 0.95 }),
    palm: std({ map: palmTexture(), roughness: 0.85, alphaTest: 0.5 }),
    medal: std({ map: medalTexture(), roughness: 0.85 }),
    swag: std({ map: swagTexture(), roughness: 0.85 }),
    panel: std({ map: panelTexture(), roughness: 0.85 }),
    relief: std({ map: reliefTexture(), roughness: 0.85 }),
    vent: std({ map: ventTexture(), roughness: 0.9, alphaTest: 0.5 }),
    farA: std({ map: at, roughness: 0.95 }),
    concG: std({ map: tex('walk/concrete-albedo.jpg'), roughness: 0.95, ...POFF }),
    asph: std({ map: tex('walk/asphalt-albedo.jpg'), roughness: 0.95, ...POFF }),
    mark: std({ color: 0xe6e4da, roughness: 0.9, ...POFF }),
    yel: std({ color: 0xd9b432, roughness: 0.9, ...POFF }),
  };
  const K = new Kit(M), F = new Kit(M), GK = new Kit(M);
  const solids = [];
  const fbox = (f, mat, u0, u1, y0, y1, d0, d1, o) => { const p = fp(f, u0, 0, d0), q = fp(f, u1, 0, d1); K.box(mat, Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2]), o); };
  const fquad = (Kt, f, mat, u0, u1, y0, y1, d, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]) => Kt.b(mat).q(fp(f, u0, y0, d), fp(f, u1, y0, d), fp(f, u1, y1, d), fp(f, u0, y1, d), 1, 1, uvs);
  const lantern = (x, z, y, s = 1) => { // small wall lantern (bracket + lathe)
    lathe(K.b('lamp'), x, z, [[0.001, y], [0.09 * s, y + 0.02], [0.13 * s, y + 0.06]], 8, { crease: 0.5 });
    lathe(K.b('lampG'), x, z, [[0.12 * s, y + 0.06], [0.15 * s, y + 0.3 * s], [0.13 * s, y + 0.38 * s]], 8, { crease: 0.5 });
    lathe(K.b('lamp'), x, z, [[0.14 * s, y + 0.38 * s], [0.1 * s, y + 0.46 * s], [0.02, y + 0.55 * s], [0.001, y + 0.57 * s]], 8, { crease: 0.5 });
  };

  // ================= hall facades =================
  for (const f of Object.values(FACES)) {
    const bops = [], lops = [];
    for (const j of f.joints) if (!hidden(f, j, 10)) bops.push({ u0: j - 0.2, u1: j + 0.2, v0: BASE, v1: 13.95, depth: 0.12, glass: null, recessMat: 'slit', overlay: [{ mat: 'brick', v0: BASE, v1: 13.95, d: 0 }] });
    for (const w of f.wins) {
      if (hidden(f, w, 10)) continue;
      for (const y of [6.3, 8.4, 10.5]) {
        bops.push({ u0: w - 0.55, u1: w + 0.55, v0: y, v1: y + 1.1, depth: 0.22, glass: 'glass', frame: 'bronze', fw: 0.05, mull: [0.5], recessMat: 'limeP' });
        fbox(f, 'limeP', w - 0.72, w - 0.55, y - 0.17, y + 1.27, 0, 0.06); fbox(f, 'limeP', w + 0.55, w + 0.72, y - 0.17, y + 1.27, 0, 0.06);
        fbox(f, 'limeP', w - 0.55, w + 0.55, y + 1.1, y + 1.27, 0, 0.06); fbox(f, 'limeP', w - 0.62, w + 0.62, y - 0.17, y, 0, 0.1);
      }
      for (const s of [-1, 1]) fquad(K, f, 'vent', w + s * 1.0 - 0.15, w + s * 1.0 + 0.15, 6.15, 11.75, 0.01);
    }
    if (f.bay) {
      const se = f.k === 'se';
      for (const n of NICHE) {
        const u = BAY + n;
        if (se) {
          bops.push({ u0: u - 0.45, u1: u + 0.45, v0: 5.5, v1: 9.9, depth: 0.5, glass: null, recessMat: 'limeP', overlay: [{ mat: 'limeP', v0: 5.5, v1: 9.9, d: 0 }] });
          fbox(f, 'limeP', u - 0.6, u - 0.45, 5.4, 9.9, 0, 0.08); fbox(f, 'limeP', u + 0.45, u + 0.6, 5.4, 9.9, 0, 0.08);
          fbox(f, 'limeP', u - 0.62, u + 0.62, 9.9, 10.12, 0, 0.12); fbox(f, 'limeP', u - 0.62, u + 0.62, 5.3, 5.5, 0, 0.16);
          const [sx, , sz] = fp(f, u, 0, -0.25);
          K.box('limeP', sx - 0.3, 5.5, sz - 0.3, sx + 0.3, 5.75, sz + 0.3, { skip: ['bottom'] });
          lathe(K.b('statue'), sx, sz, FIG.map(([r, y]) => [r * 1.08, 5.75 + y * 1.08]), 10, { crease: 0.7 });
        }
        fbox(f, 'limeP', u - 0.55, u + 0.55, 10.8, 11.4, 0, 0.05); fquad(K, f, 'panel', u - 0.5, u + 0.5, 10.83, 11.37, 0.06);
      }
    }
    if (f.k === 'sw') { // the stage house opens through the SW wall (the interior's black stage walls and ceiling at 15.0)
      bops.push({ u0: STAGE_X[0], u1: STAGE_X[1], v0: BASE, v1: 15.0, depth: 0, glass: null });
      lops.push({ u0: STAGE_X[0], u1: STAGE_X[1], v0: -0.3, v1: BASE, depth: 0, glass: null });
    }
    if (f.k === 'ne') { // the stair halls / vestibule / bridge bay stand against the NE wall inside the two-storey annex
      bops.push({ u0: HX - STB.x1, u1: HX - STB.x0, v0: BASE, v1: STB.h, depth: 0, glass: null });
      lops.push({ u0: HX - STB.x1, u1: HX - STB.x0, v0: -0.3, v1: BASE, depth: 0, glass: null });
    }
    K.wall(f.a, f.b, { y0: BASE, y1: WALL, ops: bops, mat: 'brick', su: 1, sv: 1, normal: f.n });
    if (f.k === 'se') lops.push({ u0: 2.6, u1: 4.0, v0: 0, v1: 2.7, depth: 0.25, glass: 'glassD', frame: 'bronze', fw: 0.06, mull: [0.5], recessMat: 'limeP', noSillFace: true });
    if (f.k === 'nw') for (const n of NICHE) lops.push({ u0: BAY + n - 0.75, u1: BAY + n + 0.75, v0: 0, v1: 2.7, depth: 0.85, glass: 'glassD', frame: 'bronze', fw: 0.07, mull: [0.5], tran: [0.8], recessMat: 'limeP', noSillFace: true });
    K.wall(f.a, f.b, { y0: -0.3, y1: BASE, ops: lops, mat: 'lime', su: 1, sv: 1, normal: f.n });
    // cornice ornaments (dentils under the corona, palmettes on it, medallions in the frieze)
    for (let u = 0.3; u < f.L - 0.3; u += 0.26) if (!hidden(f, u, 14)) fbox(f, 'limeP', u, u + 0.14, 14.3, 14.5, 0.1, 0.22, { skip: ['bottom'] });
    const nM = Math.floor(f.L / 8.8), stM = (f.L - (nM - 1) * 8.8) / 2, med = [];
    for (let i = 0; i < nM; i++) med.push(stM + i * 8.8);
    for (const u of med) { if (hidden(f, u, 16)) continue; fbox(f, 'limeP', u - 0.45, u + 0.45, 15.45, 16.35, 0, 0.05); fquad(K, f, 'medal', u - 0.4, u + 0.4, 15.5, 16.3, 0.06); }
    for (let u = 1.5; u < f.L - 1; u += 3) { if (hidden(f, u, 16) || med.some((m) => Math.abs(m - u) < 0.8)) continue; fquad(K, f, 'palm', u - 0.28, u + 0.28, 15.2, 15.8, 0.15); }
    if (f.bay) { // statue/portal bay: pilasters, capitals with roundels, swag frieze, cornice, palmettes, podium
      const se = f.k === 'se';
      fbox(f, 'lime', BAY - 8.6, BAY + 8.6, -0.3, POD - 0.2, 0, 0.6); fbox(f, 'limeP', BAY - 8.72, BAY + 8.72, POD - 0.2, POD, 0, 0.72);
      for (const p of PIL) {
        const u = BAY + p;
        fbox(f, 'lime', u - 0.5, u + 0.5, POD, 11.8, 0, 0.3); fbox(f, 'limeP', u - 0.6, u + 0.6, POD, POD + 0.3, 0, 0.36);
        fbox(f, 'limeP', u - 0.6, u + 0.6, 11.8, 12.6, 0, 0.36); fquad(K, f, 'medal', u - 0.25, u + 0.25, 11.95, 12.45, 0.37);
        fquad(K, f, 'palm', u - 0.35, u + 0.35, 13.1, 13.85, 0.32);
      }
      fbox(f, 'limeP', BAY - 8.4, BAY + 8.4, 11.85, 12.6, 0, 0.14);
      for (let i = 0; i + 1 < PIL.length; i++) fquad(K, f, 'swag', BAY + PIL[i] + 0.65, BAY + PIL[i + 1] - 0.65, 11.9, 12.55, 0.15);
      fbox(f, 'limeP', BAY - 8.7, BAY + 8.7, 12.6, 12.8, 0, 0.3); fbox(f, 'limeP', BAY - 8.8, BAY + 8.8, 12.8, 13.1, 0, 0.5);
      for (let u = BAY - 8.55; u < BAY + 8.55; u += 0.24) fbox(f, 'limeP', u, u + 0.12, 12.62, 12.8, 0.3, 0.4, { skip: ['bottom'] });
      for (let i = 0; i < 3; i++) {
        const u = BAY + NICHE[i], y0 = se ? TERR.y : 0, y1 = se ? 4.45 : 2.7;
        if (se) { // podium doors (dark glass in bronze frames, flush with the podium face)
          fquad(K, f, 'glassD', u - 0.7, u + 0.7, y0, y1, 0.61);
          fbox(f, 'bronze', u - 0.78, u - 0.7, y0, y1, 0.55, 0.66); fbox(f, 'bronze', u + 0.7, u + 0.78, y0, y1, 0.55, 0.66); fbox(f, 'bronze', u - 0.03, u + 0.03, y0, y1 - 0.5, 0.55, 0.64);
          fbox(f, 'bronze', u - 0.78, u + 0.78, y1 - 0.55, y1 - 0.48, 0.55, 0.65);
        }
        fbox(f, 'limeP', u - 0.95, u + 0.95, y1, y1 + 0.3, 0, se ? 0.75 : 0.25); // hood
      }
      for (const p of [-4.68, -1.56, 1.56, 4.68]) { const [lx, , lz] = fp(f, BAY + p, 0, se ? 0.82 : 0.22); K.box('lamp', lx - 0.04, (se ? 3.6 : 1.9), lz - 0.04, lx + 0.04, (se ? 3.92 : 2.22), lz + 0.04); lantern(lx, lz, se ? 3.9 : 2.2); }
    }
  }
  // limestone bands round the hall (open at the stage opening and, below the annex top, at the stair-hall block)
  const lowB = [[[STB.x1, 0], [HX, 0], [HX, HZ], [STAGE_X[1], HZ]], [[STAGE_X[0], HZ], [0, HZ], [0, 0], [STB.x0, 0]]];
  const midB = [[[STAGE_X[0], HZ], [0, HZ], [0, 0], [HX, 0], [HX, HZ], [STAGE_X[1], HZ]]];
  for (const p of lowB) { K.band('limeP', p, -0.3, 0.25, 0.06, { closed: false }); K.band('limeP', p, 3.75, BASE, 0.08, { closed: false }); }
  for (const p of midB) { K.band('limeP', p, 14.0, 14.3, 0.1, { closed: false }); K.band('limeP', p, 14.5, 14.95, 0.32, { closed: false }); K.band('limeP', p, 14.95, 15.2, 0.22, { closed: false }); }
  K.band('limeP', HR, WALL, 17.4, 0.1);
  K.band('metal', HR, 17.4, EAVE, ROH);
  // SE: green awning over the service door at the SW end
  { const f = FACES.se, B = K.b('awning'); B.q(fp(f, 2.4, 2.75, 1.2), fp(f, 4.2, 2.75, 1.2), fp(f, 4.2, 3.15, 0), fp(f, 2.4, 3.15, 0)); fquad(K, f, 'awning', 2.4, 4.2, 2.5, 2.75, 1.2); }

  // ================= hall roof =================
  {
    const B = K.b('tileB'), r = tileBandRect(B, { x0: -ROH, z0: -ROH, x1: HX + ROH, z1: HZ + ROH, e: EAVE, s: RS, R: RR, barrel: BAR });
    const [dx0, dz0, dx1, dz1] = r.deck, dk = rect(dx0, dz0, dx1, dz1);
    fillPoly(K.b('roofF'), dk, r.y + 0.02, 0.5);
    for (const [a, b] of [...r.hips, ...r.edges]) capRoll(B, a, b, 0.13);
    for (const [x, z, w, d, h] of [[14, 12, 3.2, 2.0, 1.1], [44, 14, 2.4, 2.4, 0.9], [20, 30, 1.6, 1.2, 0.7], [40, 34, 2.0, 1.4, 0.8]]) K.box('metal', x - w / 2, r.y, z - d / 2, x + w / 2, r.y + h, z + d / 2, { skip: ['bottom'] });
  }

  // ================= tall box behind the drum =================
  {
    for (const e of wallEdges(BOX)) {
      const ne = e.n[1] < -0.5, ops = [], t = [(e.b[0] - e.a[0]) / e.L, (e.b[1] - e.a[1]) / e.L], uAt = (x, z) => (x - e.a[0]) * t[0] + (z - e.a[1]) * t[1];
      const slits = (cx, cz) => { for (const s of [-0.55, 0, 0.55]) { const u = uAt(cx, cz) + s; ops.push({ u0: u - 0.125, u1: u + 0.125, v0: SLITY[0], v1: SLITY[1], depth: 0.15, glass: null, recessMat: 'slit', overlay: [{ mat: 'slit', v0: SLITY[0], v1: SLITY[1], d: 0 }] }); } };
      if (e.L > 20 && e.n[1] > 0.5) for (const cx of SLITX) slits(cx, 62.4);
      if (e.L > 8 && Math.abs(e.n[0]) > 0.5) slits(e.a[0], 55.6);
      if (e.L > 8 && Math.abs(e.n[0]) > 0.5) { const ua = uK(e.a, e.b, e.n, [e.a[0], 50.4]), ub = uK(e.a, e.b, e.n, [e.a[0], 56.4]); ops.push({ u0: Math.min(ua, ub), u1: Math.max(ua, ub), v0: 6.4, v1: 16.4, depth: 0, glass: null }); } // inside the house: no box wall below its ceiling
      K.wall(e.a, e.b, { y0: ne ? 20 : 6.4, y1: BT, ops, mat: 'brick', su: 1, sv: 1, normal: e.n });
    }
    for (const [a, b] of BOXB.slice(0, 2)) K.band('limeP', BOX, a, b, 0.1);
    K.band('limeP', BOX, BT - 2.8, BT - 2.4, 0.12); K.band('limeP', BOX, BT - 2.4, BT - 2.25, 0.22);
    K.band('limeP', BOX, BT - 0.25, BT, 0.1);
    fillPoly(K.b('roofF'), BOX, BT - 0.01, 0.5);
    K.box('pent', 25.5, BT, 52.0, 32.5, BT + 2.4, 56.0, { skip: ['bottom'] });
    K.box('glassD', 20.5, BT, 57.4, 37.5, BT + 0.8, 60.2, { skip: ['bottom', 'top'] }); K.box('roofF', 20.4, BT + 0.8, 57.3, 37.6, BT + 0.95, 60.3);
  }

  // ================= lower drum ring =================
  {
    // windows in groups (drum-sw-front): two per 7.5 deg chord, the band row denser than the base row; none at the doorway or where the ring meets the hall
    const baseW = [18.75, 26.25, 33.75, 48.75, 56.25, 63.75, 78.75], bandW = [18.75, 26.25, 41.25, 48.75, 56.25, 71.25, 78.75], ac = [26.25, 56.25, -48.75, -78.75];
    for (const e of wallEdges(LR)) {
      if (e.a[1] <= HZ + 1e-3 && e.b[1] <= HZ + 1e-3) continue; // closing edge inside the hall
      const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2, th = Math.atan2(mx - DC[0], mz - DC[1]) / D2R, a = Math.round(Math.abs(th) * 100) / 100;
      const u = e.L / 2, lops = [], bops = [], ch = e.L < 3;
      if (ch && baseW.includes(a)) for (const d of [-0.68, 0.68]) lops.push({ u0: u + d - 0.42, u1: u + d + 0.42, v0: 0.75, v1: 2.25, depth: 0.22, glass: 'glass', frame: 'bronze', fw: 0.05, mull: [0.5], sill: { mat: 'limeP', h: 0.08, out: 0.05 } });
      if (ch && bandW.includes(a)) for (const d of [-0.68, 0.68]) bops.push({ u0: u + d - 0.4, u1: u + d + 0.4, v0: 4.3, v1: 5.6, depth: 0.18, glass: 'glass', frame: 'bronze', fw: 0.05, recessMat: 'limeP', sill: { mat: 'limeP', h: 0.08, out: 0.05 } });
      K.wall(e.a, e.b, { y0: -0.3, y1: 3.55, ops: lops, mat: 'lime', su: 1, sv: 1, normal: e.n });
      K.wall(e.a, e.b, { y0: 3.75, y1: 6.1, ops: bops, mat: 'brick', su: 1, sv: 1, normal: e.n });
      if (ch && ac.some((q) => Math.abs(q - th) < 0.1)) { // window AC unit under one of the band windows
        const t = [(e.b[0] - e.a[0]) / e.L, (e.b[1] - e.a[1]) / e.L], c = [mx + t[0] * 0.68 + e.n[0] * 0.25, mz + t[1] * 0.68 + e.n[1] * 0.25]; K.box('metal', c[0] - 0.3, 4.3, c[1] - 0.3, c[0] + 0.3, 4.72, c[1] + 0.3);
      }
    }
    K.band('limeP', LR, -0.3, 0.25, 0.05, { closed: false });
    K.band('limeP', LR, 3.55, 3.75, 0.07, { closed: false });
    K.band('limeP', LR, 6.1, RING_TOP, 0.14, { closed: false });
    { // ring roof: an annulus round the upper drum + the crossover under the tall box, open over the stage (x 13.4..45.2)
      const RL = K.b('roofL'), y = RING_TOP - 0.03;
      for (const q of [rect(DC[0] - R1, HZ, STAGE_X[0], 62.4), rect(STAGE_X[1], HZ, DC[0] + R1, 62.4), rect(STAGE_X[0], 62.3, STAGE_X[1], 62.4), rect(DC[0] - R1, 62.4, DC[0] - R2 + 0.1, DC[1]), rect(DC[0] + R2 - 0.1, 62.4, DC[0] + R1, DC[1])]) fillPoly(RL, q, y, 0.5);
      for (let a = -90; a < 90 - 1e-6; a += 1.5) fillPoly(RL, [arcP(R2 - 0.1, a), arcP(R2 - 0.1, a + 1.5), arcP(R1 - 0.05, a + 1.5), arcP(R1 - 0.05, a)], y, 0.5);
    }
  }

  // ================= upper drum + tile half-dome =================
  {
    for (const e of wallEdges(UR)) {
      if (e.a[1] <= 62.4 + 1e-3 && e.b[1] <= 62.4 + 1e-3) continue;
      K.wall(e.a, e.b, { y0: 6.3, y1: UD.corn0 + 0.05, mat: 'brick', su: 1, sv: 1, normal: e.n });
    }
    const tang = (deg) => [Math.cos(deg * D2R), -Math.sin(deg * D2R)];
    for (let deg = -84; deg <= 84; deg += LES) { // limestone lesenes (one on the axis, over the doorway) with small carved square capitals
      const t = tang(deg), p = arcP(R2 + 0.02, deg), pc = arcP(R2 + 0.06, deg);
      K.obox('lime', [p[0] - t[0] * 0.42, p[1] - t[1] * 0.42], [p[0] + t[0] * 0.42, p[1] + t[1] * 0.42], 0.18, 6.45, UD.les1);
      K.obox('limeP', [pc[0] - t[0] * 0.52, pc[1] - t[1] * 0.52], [pc[0] + t[0] * 0.52, pc[1] + t[1] * 0.52], 0.28, UD.les1, UD.cap1);
      const pr = arcP(R2 + 0.35, deg); K.b('medal').q([pr[0] - t[0] * 0.24, UD.les1 + 0.07, pr[1] - t[1] * 0.24], [pr[0] + t[0] * 0.24, UD.les1 + 0.07, pr[1] + t[1] * 0.24], [pr[0] + t[0] * 0.24, UD.cap1 - 0.07, pr[1] + t[1] * 0.24], [pr[0] - t[0] * 0.24, UD.cap1 - 0.07, pr[1] - t[1] * 0.24], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    for (let deg = -78; deg <= 78; deg += LES) for (const d of [-0.2, 0.2]) { // pairs of small vent slits between the capitals
      const t = tang(deg), p = arcP(R2 + 0.01, deg), c = [p[0] + t[0] * d, p[1] + t[1] * d];
      K.obox('slit', [c[0] - t[0] * 0.06, c[1] - t[1] * 0.06], [c[0] + t[0] * 0.06, c[1] + t[1] * 0.06], 0.04, UD.slit0, UD.slit1);
    }
    K.band('limeP', UR, 11.45, 11.6, 0.06, { closed: false });
    K.band('limeP', UR, UD.corn0, 13.0, 0.08, { closed: false });
    K.band('limeP', UR, 13.2, 13.4, 0.36, { closed: false });
    K.band('limeP', UR, 13.4, UD.top, 0.55, { closed: false });
    for (let deg = -88.5; deg <= 88.5; deg += 1.5) { const t = tang(deg), p = arcP(R2 + 0.1, deg); K.obox('limeP', [p[0] - t[0] * 0.07, p[1] - t[1] * 0.07], [p[0] + t[0] * 0.07, p[1] + t[1] * 0.07], 0.2, 13.0, 13.2); } // dentils
    const B = K.b('tileB');
    const prof = tileDome(B, DOME, BAR);
    domeExt(B, prof);
    lathe(K.b('metal'), DC[0], 64.4, [[0.001, DOME.y0 + DOME.H - 0.05], [0.42, DOME.y0 + DOME.H - 0.05], [0.3, DOME.y0 + DOME.H + 0.12], [0.001, DOME.y0 + DOME.H + 0.16]], 10, { crease: 0.5 });
  }

  // ================= "PURDUE BANDS" frontispiece (drum centre, facing the 3rd St loop) =================
  {
    const zf = 87.8, y0 = ENT.y;
    K.box('step', ENT.x0, -0.3, ENT.z0, ENT.x1, y0, ENT.z1);
    K.steps('step', [DC[0], ENT.z1 + ENT.n * ENT.t], [0, -1], ENT.w, ENT.n, ENT.h, ENT.t);
    K.box('step', PLINTH[0], -0.5, PLINTH[1], PLINTH[2], PLINTH_Y, PLINTH[3]); // curb step from the sidewalk
    for (const [x0, x1] of [[27.4, 28.15], [30.05, 30.8]]) { // outer piers with grooved, stepped tops (entrance-deco-door)
      K.box('lime', x0, y0, 86.9, x1, 5.3, 87.95);
      K.box('limeP', x0 - 0.06, y0, 86.9, x1 + 0.06, y0 + 0.3, 88.0);
      for (let k = 0; k < 4; k++) K.box('slit', x0 + 0.06, 4.55 + k * 0.17, 87.95, x1 - 0.06, 4.58 + k * 0.17, 87.97); // horizontal grooves
      const xi = x0 < 29 ? x1 - 0.3 : x0; K.box('lime', xi, 5.3, 86.9, xi + 0.3, 5.62, 87.85); // stepped top beside the ribs
    }
    K.wall([28.15, zf], [30.05, zf], { y0, y1: 5.3, mat: 'lime', su: 1, sv: 1, normal: [0, 1], ops: [{ u0: 0.05, u1: 1.85, v0: y0, v1: 2.9, depth: 0.3, glass: 'glassD', frame: 'bronze', fw: 0.07, mull: [0.5], recessMat: 'limeP', noSillFace: true }] }); // the Deco doors (1.8 x 2.14 m), closed: the public way in is the NE annex
    K.box('limeP', 28.05, 2.9, zf, 30.15, 3.0, zf + 0.08);
    K.box('limeP', 28.15, 3.32, zf, 30.05, 3.38, zf + 0.1);
    strokeText3D(K, 'letters', 'PURDUE BANDS', (u) => ({ p: [DC[0] + u, 3.135, zf], t: [1, 0], n: [0, 1] }), { h: 0.26, w: 0.13, gap: 0.03, space: 0.12, thick: 0.05, depth: 0.018 });
    // music-staff relief (bands-sign): 7 rolled ribs with bullnose tops and staggered feet; between them, stepped panels with
    // raised five-line staves, note heads and stems, all real geometry so it reads at grazing light
    K.b('relief').q([28.15, 3.4, zf + 0.005], [30.05, 3.4, zf + 0.005], [30.05, 5.2, zf + 0.005], [28.15, 5.2, zf + 0.005], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    K.box('limeP', 28.15, 3.38, zf, 30.05, 3.46, zf + 0.07); // sill under the panels
    const FEET = [3.46, 3.95, 3.6, 4.05, 3.5, 3.85, 3.46];
    for (let k = 0; k < 7; k++) { const x = 28.2 + k * 0.3, y0r = FEET[k], y1r = 5.3; lathe(K.b('limeP'), x, zf + 0.01, [[0.001, y0r - 0.02], [0.04, y0r], [0.052, y0r + 0.05], [0.052, y1r - 0.06], [0.04, y1r - 0.015], [0.001, y1r]], 8, { crease: 0.6 }); }
    const STAVE = [[3.55, 4.25], [4.1, 4.75], [3.7, 4.45], [4.2, 4.85], [3.6, 4.3], [4.0, 4.7]];
    for (let k = 0; k < 6; k++) {
      const xa = 28.2 + k * 0.3 + 0.06, xb = xa + 0.18;
      for (const [si, ys] of STAVE[k].entries()) {
        for (let l = 0; l < 5; l++) K.box('limeP', xa, ys + l * 0.05, zf, xb, ys + l * 0.05 + 0.016, zf + 0.03, { skip: ['bottom', 'nz'] });
        const nx = xa + 0.05 + ((k + si) % 2) * 0.07, ny = ys + 0.05 * (1 + ((k * 3 + si) % 3));
        K.box('limeP', nx - 0.034, ny - 0.02, zf, nx + 0.034, ny + 0.02, zf + 0.055, { skip: ['bottom', 'nz'] }); // note head
        K.box('limeP', nx + 0.02, ny, zf, nx + 0.034, ny + 0.17, zf + 0.045, { skip: ['bottom', 'nz'] }); // stem
        if ((k + si) % 2) K.box('limeP', nx + 0.02, ny + 0.145, zf, nx + 0.085, ny + 0.17, zf + 0.045, { skip: ['bottom', 'nz'] }); // flag/beam
      }
    }
    for (const x of [27.775, 30.425]) lantern(x, 88.12, 1.95, 1.1); // wall lanterns on the pier faces
    for (const x of [27.35, 30.85]) handrail(K, 'rail', [x, ENT.z1 + ENT.n * ENT.t - 0.1], [x, ENT.z1 + 0.05], ENT.h, y0 - ENT.h, { h: 0.9, th: 0.045, posts: 2 });
    for (const [x0, x1] of [[23.4, 25.9], [32.3, 34.8]]) { K.box('step', x0, -0.2, 88.2, x1, 0.62, 89.6, { skip: ['bottom'] }); K.box('limeP', x0 - 0.04, 0.62, 88.16, x1 + 0.04, 0.7, 89.64); solids.push({ poly: rect(x0, 88.2, x1, 89.6).map(([x, z]) => W(x, z)), topY: 0.7 }); }
    for (const x of [21.6, 36.6]) { // bronze busts on limestone plinths beside the doorway
      const z = DC[1] + Math.sqrt(R1 * R1 - (x - DC[0]) ** 2) + 1.4; K.box('limeP', x - 0.32, -0.2, z - 0.32, x + 0.32, 1.25, z + 0.32, { skip: ['bottom'] }); K.box('limeP', x - 0.38, 1.25, z - 0.38, x + 0.38, 1.35, z + 0.38);
      lathe(K.b('bust'), x, z, BUST.map(([r, y]) => [r, 1.35 + y]), 10, { crease: 0.7 });
      solids.push({ poly: rect(x - 0.4, z - 0.4, x + 0.4, z + 0.4).map(([a, b]) => W(a, b)), topY: 2.3 });
    }
  }

  // ================= SE terrace + stair =================
  {
    const { x1, z0, z1, y } = TERR;
    K.box('step', HX, -0.3, z0, x1, y, z1, { skip: ['bottom'] });
    K.box('lime', x1, -0.3, z0, x1 + 0.4, y + 0.95, z1 + 0.4, { skip: ['bottom'] });
    K.box('lime', HX, -0.3, z1, x1, y + 0.95, z1 + 0.4, { skip: ['bottom'] });
    K.box('limeP', x1 - 0.05, y + 0.95, z0 - 0.05, x1 + 0.5, y + 1.07, z1 + 0.45);
    K.box('limeP', HX, y + 0.95, z1 - 0.05, x1, y + 1.07, z1 + 0.45);
    K.box('limeP', x1 - 0.05, -0.3, z0 - 0.05, x1 + 0.48, 0.35, z1 + 0.45);
    for (const zc of [22.0, 28.2, 34.4]) K.b('panel').q([x1 + 0.41, 0.7, zc + 1.1], [x1 + 0.41, 0.7, zc - 1.1], [x1 + 0.41, 2.1, zc - 1.1], [x1 + 0.41, 2.1, zc + 1.1], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const RISE = y / ST.n;
    K.steps('step', [(ST.x0 + ST.x1) / 2, ST.z0], [0, 1], ST.x1 - ST.x0, ST.n, RISE, ST.t);
    const slopeBox = (mat, xa, xb, za, zb, yA, yB) => { const B = K.b(mat), y0 = -0.3; B.q([xa, y0, za], [xb, y0, za], [xb, yA, za], [xa, yA, za]); B.q([xb, y0, zb], [xa, y0, zb], [xa, yB, zb], [xb, yB, zb]); B.q([xa, y0, zb], [xa, y0, za], [xa, yA, za], [xa, yB, zb]); B.q([xb, y0, za], [xb, y0, zb], [xb, yB, zb], [xb, yA, za]); B.q([xa, yA, za], [xb, yA, za], [xb, yB, zb], [xa, yB, zb]); };
    slopeBox('lime', HX, ST.x0, ST.z0, z0, RISE + 0.3, y + 0.3); slopeBox('lime', ST.x1, x1 + 0.4, ST.z0, z0, RISE + 0.3, y + 0.95);
    handrail(K, 'rail', [ST.x1 - 0.15, ST.z0 + 0.1], [ST.x1 - 0.15, z0 - 0.05], RISE, y - RISE, { h: 0.9, th: 0.045, posts: 4 });
    handrail(K, 'rail', [ST.x0 + 0.15, ST.z0 + 0.1], [ST.x0 + 0.15, z0 - 0.05], RISE, y - RISE, { h: 0.9, th: 0.045, posts: 4 });
    solids.push({ poly: rect(x1, z0, x1 + 0.45, z1 + 0.45).map(([a, b]) => W(a, b)), topY: y + 1.07 });
    solids.push({ poly: rect(HX, z1, x1, z1 + 0.45).map(([a, b]) => W(a, b)), topY: y + 1.07 });
    solids.push({ poly: rect(HX, ST.z0, ST.x0, z0).map(([a, b]) => W(a, b)), topY: y + 0.3 });
    solids.push({ poly: rect(ST.x1, ST.z0, x1 + 0.45, z0).map(([a, b]) => W(a, b)), topY: y + 0.95 });
  }

  // ================= NE annex, Hovde bridge connector, modern canopy =================
  {
    const AP = ANNEX;
    for (const e of wallEdges(AP)) {
      if (e.a[1] >= -0.01 && e.b[1] >= -0.01) continue; // on the hall face
      const ops = [], t = [(e.b[0] - e.a[0]) / e.L, (e.b[1] - e.a[1]) / e.L];
      if (e.L > 6) for (let q = 3; q < e.L - 2; q += 6.4) {
        const x = e.a[0] + t[0] * (q + 0.65), z = e.a[1] + t[1] * (q + 0.65);
        if (z < -9.5 && x > CONN.x0 - 1 && x < CONN.x1 + 1) continue;
        ops.push({ u0: q, u1: q + 1.3, v0: 1.2, v1: 2.9, depth: 0.25, glass: 'glass', frame: 'bronze', fw: 0.05, mull: [0.5], sill: { mat: 'limeP', h: 0.1, out: 0.06 } });
      }
      if (Math.abs(e.a[0] - 55.9) < 0.2 && Math.abs(e.b[0] - 55.8) < 0.3) ops.push({ u0: e.L / 2 - 1.0, u1: e.L / 2 + 1.0, v0: 0, v1: 2.4, depth: 0.2, glass: 'glassD', frame: 'bronze', fw: 0.06, mull: [0.5], noSillFace: true });
      if (e.a[1] < -9.6 && e.b[1] < -9.6 && Math.min(e.a[0], e.b[0]) < PORCH.x0 && Math.max(e.a[0], e.b[0]) > PORCH.x1) { // the porch mouth
        const ua = uK(e.a, e.b, e.n, [PORCH.x0, -9.7]), ub = uK(e.a, e.b, e.n, [PORCH.x1, -9.7]);
        ops.push({ u0: Math.min(ua, ub), u1: Math.max(ua, ub), v0: -0.3, v1: PORCH.h, depth: 0.3, glass: null, recessMat: 'limeP' });
      }
      K.wall(e.a, e.b, { y0: -0.3, y1: 3.9, ops, mat: 'brick', su: 1, sv: 1, normal: e.n });
    }
    { // base band: split at the porch mouth
      const i = AP.findIndex(([x, z]) => z < -9.6 && x > PORCH.x1);
      K.band('limeP', [...AP.slice(0, i + 1), [PORCH.x1 + 0.3, -9.7]], -0.3, 0.6, 0.06, { closed: false });
      K.band('limeP', [[PORCH.x0 - 0.3, -9.7], ...AP.slice(i + 1)], -0.3, 0.6, 0.06, { closed: false });
    }
    K.band('limeP', AP, 3.9, AN_H, 0.25, { closed: false });
    for (const p of [ANNEX_W, ANNEX_E]) fillPoly(K.b('roofF'), p, AN_H - 0.02, 0.5); // (none over the two-storey block)
    // porch: limestone reveals, soffit with downlights, a step-free floor, the vestibule's outer glass doors (z -5.2; the
    // interior's colliders: closed side leaves, two open centre leaves)
    {
      const { x0: px0, x1: px1, z0: pz0, z1: pz1, h: ph } = PORCH, AXp = EI.AX;
      K.box('step', px0, -0.3, pz0 - 0.3, px1, EI.GY, pz1, { skip: ['bottom'] });
      K.box('limeP', px0 - 0.3, -0.3, pz0, px0, ph, pz1, { skip: ['bottom'] });
      K.box('limeP', px1, -0.3, pz0, px1 + 0.3, ph, pz1, { skip: ['bottom'] });
      K.box('limeP', px0 - 0.3, ph, pz0 - 0.3, px1 + 0.3, ph + 0.4, pz1, { skip: ['top'] });
      for (const z of [-8.6, -6.6]) for (const x of [AXp - 1.6, AXp + 1.6]) { K.box('lamp', x - 0.2, ph - 0.03, z - 0.2, x + 0.2, ph, z + 0.2); K.box('lampG', x - 0.15, ph - 0.035, z - 0.15, x + 0.15, ph - 0.03, z + 0.15); }
      const zd = pz1;
      for (const x of [px0 + 0.05, AXp - 1.6, AXp + 1.6, px1 - 0.05]) K.box('bronze', x - 0.05, EI.GY, zd - 0.06, x + 0.05, ph, zd + 0.06);
      K.box('bronze', px0, 2.4, zd - 0.07, px1, 2.5, zd + 0.07);
      for (const [a, b] of [[px0 + 0.1, AXp - 1.65], [AXp + 1.65, px1 - 0.1]]) {
        K.box('glassD', a, EI.GY + 0.12, zd - 0.01, b, 2.4, zd + 0.01);
        K.box('bronze', a, EI.GY, zd - 0.03, b, EI.GY + 0.12, zd + 0.03);
      }
      K.box('glassD', px0 + 0.1, 2.5, zd - 0.01, px1 - 0.1, ph, zd + 0.01); // transom
      for (const [hx, s] of [[AXp - 1.6, 1], [AXp + 1.6, -1]]) { // open leaves, swung out onto the porch
        const xa = hx + s * 0.06, xb = hx + s * 0.1;
        K.box('glassD', Math.min(xa, xb), EI.GY + 0.12, zd - 1.5, Math.max(xa, xb), 2.36, zd - 0.06);
        K.box('bronze', Math.min(xa, xb) - 0.02, EI.GY, zd - 1.5, Math.max(xa, xb) + 0.02, EI.GY + 0.12, zd - 0.06);
      }
      solids.push(...[[AXp - 1.6, 1], [AXp + 1.6, -1]].map(([hx, s]) => ({ poly: rect(hx + s * 0.02, zd - 1.5, hx + s * 0.14, zd - 0.06).map(([a, b]) => W(a, b)), topY: 2.4, noNav: true })));
    }
    // two-storey block over the stair halls (brick, limestone coping, dark first-floor windows), the connector in its middle
    for (const e of wallEdges(STBP)) {
      if (e.a[1] > -0.01 && e.b[1] > -0.01) continue; // on the hall face
      if (e.a[1] < -9.6 && e.b[1] < -9.6 && Math.min(e.a[0], e.b[0]) >= CONN.x0 - 0.01 && Math.max(e.a[0], e.b[0]) <= CONN.x1 + 0.01) continue; // the connector's
      const ops = [];
      if (e.L > 8) for (let q = 2.4; q < e.L - 1.8; q += 3.2) ops.push({ u0: q, u1: q + 1.2, v0: 5.0, v1: 6.8, depth: 0.2, glass: 'glassD', frame: 'bronze', fw: 0.05, mull: [0.5], sill: { mat: 'limeP', h: 0.1, out: 0.06 } });
      K.wall(e.a, e.b, { y0: AN_H - 0.1, y1: STB.h, ops, mat: 'brick', su: 1, sv: 1, normal: e.n });
    }
    fillPoly(K.b('roofF'), STBP, STB.h - 0.02, 0.5);
    for (const p of [[STBP[5], STBP[0], STBP[1]], [STBP[2], STBP[3], STBP[4]]]) K.band('limeP', p, STB.h - 0.25, STB.h + 0.1, 0.12, { closed: false });
    // connector block that receives Hovde's 2-storey bridge on its NE face
    const { x0, x1, z0, z1, y1 } = CONN, cr = rect(x0, z0, x1, z1);
    for (const e of wallEdges(cr)) {
      if (e.n[1] > 0.5) continue;
      const ops = [];
      const side = Math.abs(e.n[0]) > 0.5; // the sides rise out of the two-storey block (the stair halls stand against them)
      if (side) for (const zc of [-7.2, -4.8, -2.4]) for (const [v0, v1] of [[8.1, 10.3]]) { const u = (zc - e.a[1]) * Math.sign(e.b[1] - e.a[1]); ops.push({ u0: u - 0.6, u1: u + 0.6, v0, v1, depth: 0.2, glass: 'glass', frame: 'bronze', fw: 0.06, mull: [0.5], sill: { mat: 'limeP', h: 0.1, out: 0.06 } }); }
      K.wall(e.a, e.b, { y0: side ? STB.h - 0.1 : AN_H - 0.1, y1, ops, mat: 'brick', su: 1, sv: 1, normal: e.n });
    }
    K.parapet('brick', cr, y1 - 0.5, y1, 0.3, { coping: 'limeP', copOut: 0.05, copH: 0.1 });
    fillPoly(K.b('roofF'), cr, y1 - 0.5, 0.5);
    // modern flat cantilevered canopy over the annex door at the east corner
    K.box('canopy', 55.9, 2.9, -4.2, 59.6, 3.12, -0.6);
    for (const z of [-3.9, -0.9]) K.box('metal', 59.25, -0.2, z - 0.08, 59.41, 2.9, z + 0.08, { skip: ['bottom', 'top'] });
    for (const z of [-3.9, -0.9]) solids.push({ poly: rect(59.2, z - 0.12, 59.45, z + 0.12).map(([a, b]) => W(a, b)), topY: 3.1 });
  }

  // ================= far LOD =================
  {
    const FA = F.b('farA');
    for (const f of Object.values(FACES)) FA.q(fp(f, 0, -0.3), fp(f, f.L, -0.3), fp(f, f.L, EAVE), fp(f, 0, EAVE), 1, 1, uvR(f.k === 'se' ? AT.A : f.k === 'nw' ? AT.B : AT.C));
    F.band('limeP', HR, 14.0, 15.2, 0.3, { bottom: false });
    F.band('roofF', HR, WALL, EAVE, ROH);
    const r = tileBandRect(F.b('tileF'), { x0: -ROH, z0: -ROH, x1: HX + ROH, z1: HZ + ROH, e: EAVE, s: RS, R: RR });
    fillPoly(F.b('roofF'), rect(...r.deck), r.y + 0.02, 0.5);
    for (const f of [FACES.se, FACES.nw]) { const se = f.k === 'se'; const p = fp(f, BAY - 8.72, 0, 0), q = fp(f, BAY + 8.72, 0, se ? 0.72 : 0.6); F.box('limeP', Math.min(p[0], q[0]), -0.3, Math.min(p[2], q[2]), Math.max(p[0], q[0]), POD, Math.max(p[2], q[2]), { skip: ['bottom'] }); }
    F.box('limeP', HX, -0.3, TERR.z0, TERR.x1 + 0.45, TERR.y + 1.07, TERR.z1 + 0.45, { skip: ['bottom'] });
    // lower ring
    for (const e of wallEdges(LR)) {
      if (e.a[1] <= HZ + 1e-3 && e.b[1] <= HZ + 1e-3) continue;
      const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2, th = Math.abs(Math.atan2(mx - DC[0], mz - DC[1]) / D2R), win = e.L < 3 && th > 30;
      const fu1 = Math.min(1, e.L / 2.75);
      FA.q([e.a[0], -0.3, e.a[1]], [e.b[0], -0.3, e.b[1]], [e.b[0], RING_TOP, e.b[1]], [e.a[0], RING_TOP, e.a[1]], 1, 1, uvR(win ? AT.F2 : AT.F, 0, 0, fu1, 1));
    }
    F.band('limeP', LR, 6.1, RING_TOP, 0.14, { closed: false, bottom: false });
    fillPoly(F.b('roofL'), LR, RING_TOP - 0.03, 0.5);
    // upper drum: 7.5 deg chords map to half a 15 deg atlas period
    for (const e of wallEdges(UR)) {
      if (e.a[1] <= 62.4 + 1e-3 && e.b[1] <= 62.4 + 1e-3) continue;
      const th = (p) => Math.atan2(p[0] - DC[0], p[1] - DC[1]) / D2R, ta = th(e.a), tb = th(e.b);
      let fu0 = 0, fu1 = 1;
      if (e.L < 2) { const lo = Math.min(ta, tb), ph = ((((lo - LES / 2) % LES) + LES) % LES) / LES; fu0 = ph < 0.25 ? 0 : 0.5; fu1 = fu0 + 0.5; if (ta > tb) [fu0, fu1] = [fu1, fu0]; } else { fu0 = 0; fu1 = 0.45; }
      FA.q([e.a[0], 6.4, e.a[1]], [e.b[0], 6.4, e.b[1]], [e.b[0], UD.top, e.b[1]], [e.a[0], UD.top, e.a[1]], 1, 1, uvR(AT.E, fu0, 0, fu1, 1));
    }
    F.band('limeP', UR, 13.2, UD.top, 0.5, { closed: false, bottom: false });
    domeExt(F.b('tileF'), tileDome(F.b('tileF'), { ...DOME, rings: 4 }, null));
    // tall box
    for (const e of wallEdges(BOX)) {
      if (e.L < 1) { F.b('limeP').q([e.a[0], 6.4, e.a[1]], [e.b[0], 6.4, e.b[1]], [e.b[0], BT, e.b[1]], [e.a[0], BT, e.a[1]]); continue; }
      const sw = e.n[1] > 0.5, side = Math.abs(e.n[0]) > 0.5, y0 = e.n[1] < -0.5 ? 20 : 6.4, H = BT - 6.4;
      const fu0 = sw ? (e.a[0] - BX0) / BW : side ? 0.05 : 0, fu1 = sw ? (e.b[0] - BX0) / BW : side ? 0.05 + e.L / BW : 1;
      FA.q([e.a[0], y0, e.a[1]], [e.b[0], y0, e.b[1]], [e.b[0], BT, e.b[1]], [e.a[0], BT, e.a[1]], 1, 1, uvR(AT.D, fu0, (y0 - 6.4) / H, fu1, 1));
    }
    fillPoly(F.b('roofF'), BOX, BT, 0.5);
    F.box('roofF', 25.5, BT, 52.0, 32.5, BT + 2.4, 56.0, { skip: ['bottom'] });
    // frontispiece + entrance steps
    F.box('limeP', 27.4, ENT.y, 86.9, 30.8, 5.3, 87.95, { skip: ['bottom', 'pz'] });
    FA.q([27.4, 0, 87.96], [30.8, 0, 87.96], [30.8, 5.3, 87.96], [27.4, 5.3, 87.96], 1, 1, uvR(AT.G));
    F.box('limeP', ENT.x0, -0.3, ENT.z0, ENT.x1, ENT.y, ENT.z1 + ENT.n * ENT.t, { skip: ['bottom'] });
    // annex in 6.4 m bays + connector
    for (const e of wallEdges(ANNEX)) {
      if (e.a[1] >= -0.01 && e.b[1] >= -0.01) continue;
      const n = e.L > 4 ? Math.max(1, Math.round(e.L / 6.4)) : 1;
      for (let i = 0; i < n; i++) {
        const A = [e.a[0] + (e.b[0] - e.a[0]) * (i / n), e.a[1] + (e.b[1] - e.a[1]) * (i / n)], Bp = [e.a[0] + (e.b[0] - e.a[0]) * ((i + 1) / n), e.a[1] + (e.b[1] - e.a[1]) * ((i + 1) / n)];
        FA.q([A[0], -0.3, A[1]], [Bp[0], -0.3, Bp[1]], [Bp[0], AN_H, Bp[1]], [A[0], AN_H, A[1]], 1, 1, e.L > 4 ? uvR(AT.F3) : uvR(AT.F3, 0, 0, Math.min(0.35, e.L / 6.4), 1));
      }
    }
    fillPoly(F.b('roofF'), ANNEX, AN_H, 0.5);
    for (const e of wallEdges(STBP)) { // two-storey block
      if ((e.a[1] > -0.01 && e.b[1] > -0.01) || (e.a[1] < -9.6 && e.b[1] < -9.6 && Math.min(e.a[0], e.b[0]) >= CONN.x0 - 0.01 && Math.max(e.a[0], e.b[0]) <= CONN.x1 + 0.01)) continue;
      FA.q([e.a[0], AN_H, e.a[1]], [e.b[0], AN_H, e.b[1]], [e.b[0], STB.h, e.b[1]], [e.a[0], STB.h, e.a[1]], 1, 1, uvR(AT.F3, 0, 0.3, Math.min(1, e.L / 6.4), 1));
    }
    fillPoly(F.b('roofF'), STBP, STB.h, 0.5);
    { const { x0, x1, z0, z1, y1 } = CONN; for (const e of wallEdges(rect(x0, z0, x1, z1))) { if (e.n[1] > 0.5) continue; FA.q([e.a[0], AN_H, e.a[1]], [e.b[0], AN_H, e.b[1]], [e.b[0], y1, e.b[1]], [e.a[0], y1, e.a[1]], 1, 1, Math.abs(e.n[0]) > 0.5 ? uvR(AT.H) : uvR(AT.I)); } fillPoly(F.b('roofF'), rect(x0, z0, x1, z1), y1, 0.5); }
  }

  // ================= ground: paving from OSM within 130 m, lot markings (local coords) =================
  const cx = W(40, 40);
  // keep clear of the neighbours that pave their own ground: Hovde's forecourt and the Engineering Fountain ring
  const HOVDE_SITE = [[-9.5, -172.8], [38.7, -114.0], [-16.1, -69.0], [-64.4, -127.7]];
  const own = (x, z) => Math.hypot(x - cx[0], z - cx[1]) < 130 && !inPoly(x, z, HOVDE_SITE) && Math.hypot(x - 23.83, z + 150.88) > 34;
  const loc = (pts) => pts.map(([X, Z]) => L(X, Z));
  const noGrass = []; // world polygons of this module's paving (loader `noGrass`: the grass tufts stay off them)
  const segPoly = (a, b, hw) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * hw, nz = (dx / l) * hw, ex = (dx / l) * hw, ez = (dz / l) * hw;
    return [[a[0] + nx - ex, a[1] + nz - ez], [b[0] + nx + ex, b[1] + nz + ez], [b[0] - nx + ex, b[1] - nz + ez], [a[0] - nx - ex, a[1] - nz - ez]]; };
  for (const p of data.paths) {
    if (p.hw === 'steps') continue;
    const road = p.kind === 'road' && p.hw !== 'pedestrian', w = p.hw === 'service' ? 5.5 : road ? 7 : p.hw === 'pedestrian' ? 4.5 : p.hw === 'cycleway' ? 2.6 : 2.4;
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        ribbon(GK.b(road ? 'asph' : 'concG'), loc(run), w, 0.05, 0.35);
        if (!road) for (let k = 1; k < run.length; k++) noGrass.push(segPoly(run[k - 1], run[k], w / 2 + 0.25)); // paving: no grass tufts
      }
      run = [];
    };
    for (let i = 0; i + 1 < p.points.length; i++) {
      const [x0, z0] = p.points[i], [x1, z1] = p.points[i + 1];
      if (!own((x0 + x1) / 2, (z0 + z1) / 2)) { flush(); continue; }
      if (!run.length) run.push(p.points[i]);
      run.push(p.points[i + 1]);
    }
    flush();
  }
  fillPoly(GK.b('concG'), rect(20.5, ENT.z1, 37.7, ENT.z1 + ENT.n * ENT.t + 3.0), 0.045, 0.35); // entrance apron
  noGrass.push(rect(20.3, ENT.z1 - 0.3, 37.9, ENT.z1 + ENT.n * ENT.t + 3.2).map(([x, z]) => W(x, z)));
  // lot markings: white stall lines both sides of the service/parking aisles, a yellow curb line (Street View)
  for (const p of data.paths) {
    if (p.kind !== 'road' || p.hw !== 'service' || !p.points.some(([x, z]) => Math.hypot(x - cx[0], z - cx[1]) < 60)) continue;
    for (let i = 0; i + 1 < p.points.length; i++) {
      const [x0, z0] = p.points[i], [x1, z1] = p.points[i + 1], Ls = Math.hypot(x1 - x0, z1 - z0); if (Ls < 6) continue;
      const ux = (x1 - x0) / Ls, uz = (z1 - z0) / Ls, nx = -uz, nz = ux;
      for (let t = 1.5; t < Ls - 1; t += 2.7) for (const sd of [-1, 1]) {
        const bx = x0 + ux * t + nx * sd * 2.8, bz = z0 + uz * t + nz * sd * 2.8; if (Math.hypot(bx - cx[0], bz - cx[1]) > 70) continue;
        const ex = bx + nx * sd * 4.8, ez = bz + nz * sd * 4.8, hw = 0.06;
        const q = loc([[bx - ux * hw, bz - uz * hw], [ex - ux * hw, ez - uz * hw], [ex + ux * hw, ez + uz * hw], [bx + ux * hw, bz + uz * hw]]);
        fillPoly(GK.b('mark'), q, 0.07, 1);
      }
      if (Math.hypot(x0 - cx[0], z0 - cx[1]) < 45) ribbon(GK.b('yel'), loc([[x0 + nx * 3.4, z0 + nz * 3.4], [x1 + nx * 3.4, z1 + nz * 3.4]]), 0.2, 0.075, 1);
    }
  }

  // ================= assemble =================
  packPlain(K, F, GK);
  const near = K.group(ID + ':near'), far = F.group(ID + ':far'), always = GK.group(ID + ':ground');
  for (const m of always.children) m.castShadow = false;
  const inner = new Group(); inner.name = ID + ':local'; inner.position.set(O[0], 0, O[1]); inner.rotation.y = TH;
  const { root } = lodRoot(ID, near, far, [0, 0], FAR, always);
  const pump = root.children.find((c) => c.name === ID + ':lod'); root.remove(pump);
  inner.add(root);
  const group = new Group(); group.name = ID; group.add(inner);
  const C = W(29.3, 40);
  const pump2 = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump2.frustumCulled = false; pump2.name = ID + ':lod'; pump2.position.set(C[0], 0, C[1]);
  const forceFar = typeof location !== 'undefined' && /[?&]far=1/.test(location.search || '');
  near.visible = !forceFar; far.visible = forceFar;
  // site trees: the OSM tree nodes within 45 m of the hall (a lime by the SE face, street trees along 3rd St)
  const ringW = data.ring.map(([x, z]) => [x, z]);
  const treePts0 = data.trees.filter(([x, z]) => distPath(x, z, [...ringW, ringW[0]]) < 45 && !data.paths.some((p) => p.kind === 'road' && distPath(x, z, p.points) < 3.2)).slice(0, 70);
  // the photos show the drum front and the Deco door clear: drop OSM trees inside a 40 deg wedge in front of the door
  const treePts = treePts0.filter(([x, z]) => { const [lx, lz] = L(x, z), dx = lx - DC[0], dz = lz - DC[1]; return !(dz > 0 && Math.hypot(dx, dz) < R1 + 12 && Math.abs(Math.atan2(dx, dz)) < 40 * D2R); });
  // summer greens (explicit species disable the late-season orange/yellow accents) with crowns lifted clear of the drum's limestone base
  const SP = ['oak', 'linden', 'oak', 'maple'];
  const walkPts = treePts.map(([x, z], i) => ({ x, z, sp: SP[i % SP.length] }));
  const trees = buildWalkTrees({ trees: walkPts, species: { oak: { trunkH: 5.4, cy: 9.6 }, linden: { trunkH: 4.6, cy: 9.4 }, maple: { trunkH: 4.6, cy: 8.8 } } });
  trees.name = 'trees';
  pump2.onBeforeRender = (r, sc, camera) => {
    if (camera.isPerspectiveCamera && !forceFar) { const d = Math.hypot(camera.position.x - C[0], camera.position.z - C[1]), isFar = d > FAR + (far.visible ? -15 : 0); near.visible = !isFar; far.visible = isFar; }
    trees.update(camera);
  };
  group.add(pump2, trees);

  // ================= solids / clear / floor / view =================
  // The building is enterable (lazy interior): instead of one prism over the whole footprint, the shell is explicit solids
  // (hall walls open at the annex block and the stage opening, the drum and ring sealed, the two-storey annex block and the
  // connector round the stair halls / vestibule / porch, roofs and the box from their soffits, with proxyFrom 0 so the far
  // proxy stays a closed block); the interior's own colliders come from a dry pass of the plan.
  const S = (poly, o = {}) => solids.push({ poly: poly.map(([x, z]) => W(x, z)), ...o });
  for (const q of [rect(0, 0, 0.5, HZ), rect(HX - 0.5, 0, HX, HZ), rect(0.5, 0, STB.x0, 0.5), rect(STB.x1, 0, HX - 0.5, 0.5), rect(0.5, HZ - 0.5, STAGE_X[0], HZ), rect(STAGE_X[1], HZ - 0.5, HX - 0.5, HZ)]) S(q, { topY: EAVE });
  S(rect(STB.x0, 0, STB.x1, 0.5), { baseY: EI.SC, topY: EAVE }); // NE wall over the stair halls / vestibule openings
  S(rect(STAGE_X[0], HZ - 0.5, STAGE_X[1], HZ), { baseY: 15.0, topY: EAVE }); // SW wall over the stage opening
  // the drum and the lower ring are sealed (no interior behind the Deco door): solid from the ground, round the stage house
  S(rect(DC[0] - R1, HZ, STAGE_X[0], DC[1]), { topY: RING_TOP }); S(rect(STAGE_X[1], HZ, DC[0] + R1, DC[1]), { topY: RING_TOP });
  S(rect(STAGE_X[0], 62.3, STAGE_X[1], DC[1]), { topY: RING_TOP });
  for (let a = -90; a < 90 - 1e-6; a += 7.5) S([DC, arcP(R1, a), arcP(R1, a + 7.5)], { topY: RING_TOP });
  S(rect(27.4, 86.9, 28.15, 87.95), { topY: 5.62 }); S(rect(30.05, 86.9, 30.8, 87.95), { topY: 5.62 });
  S(rect(28.15, 86.85, 30.05, 87.95), { topY: RING_TOP }); // the closed Deco doors
  // entrance landing + steps (K.steps: step i covers i*t..(i+1)*t out from the bottom edge at height (i+1)*h)
  S(rect(ENT.x0, ENT.z0, ENT.x1, ENT.z1), { topY: ENT.y });
  for (let i = 0, zb = ENT.z1 + ENT.n * ENT.t; i < ENT.n; i++) S(rect(DC[0] - ENT.w / 2, zb - (i + 1) * ENT.t, DC[0] + ENT.w / 2, zb - i * ENT.t), { topY: (i + 1) * ENT.h });
  // curb step: the sidewalk sits 0.1-0.2 m below the module base, so without it the first rise from the ground to step 2
  // (within walk mode's 0.4 m radius of the bottom tread) is more than a step and ?walk=1 stalls at the foot of the stair
  S(rect(...PLINTH), { topY: PLINTH_Y });
  // annex: the low wings either side, the two-storey block (front + side walls, roof over the stair halls), the connector
  // (porch reveals, over the porch, over the bridge bay)
  for (const p of [ANNEX_W, ANNEX_E]) S(p, { topY: AN_H });
  S(rect(STB.x0, -9.7, CONN.x0, -7.3), { topY: STB.h }); S([[CONN.x1, -9.7], [STB.x1, STBP[3][1]], [STB.x1, -7.3], [CONN.x1, -7.3]], { topY: STB.h });
  S(rect(STB.x0, -7.3, EI.HALLS[0][0], 0), { topY: STB.h }); S(rect(EI.HALLS[1][1], -7.3, STB.x1, 0), { topY: STB.h });
  S(STBP, { baseY: EI.SC, topY: STB.h, proxyFrom: 0 });
  S(rect(CONN.x0, -9.7, PORCH.x0, -7.0), { topY: CONN.y1 }); S(rect(PORCH.x1, -9.7, CONN.x1, -7.0), { topY: CONN.y1 });
  S(rect(PORCH.x0, -9.7, PORCH.x1, -7.0), { baseY: PORCH.h, topY: CONN.y1, proxyFrom: 0 });
  S(rect(CONN.x0, -9.7, CONN.x1, 0), { baseY: EI.C1, topY: CONN.y1, proxyFrom: 0 });
  S(HR, { baseY: 16.4, topY: 22.5, proxyFrom: 0 }); // hall roof over the house ceiling
  S(UR, { topY: DOME.y0 + DOME.H }); // upper drum + dome (sealed)
  S(rect(BX0, 50.4, BX1, HZ), { baseY: 16.4, topY: BT, proxyFrom: 0 }); // tall box over the house ceiling
  S([[BX0, HZ], [BX1, HZ], ...BOX.slice(2)], { baseY: 15.0, topY: BT, proxyFrom: 0 }); // tall box over the stage ceiling
  for (const q of [rect(BX0 - 0.35, HZ, STAGE_X[0], 62.75), rect(STAGE_X[1], HZ, BX1 + 0.35, 62.75), rect(STAGE_X[0], 62.3, STAGE_X[1], 62.75)]) S(q, { baseY: RING_TOP - 0.1, topY: 15.0, proxyFrom: 0 }); // round the stage house
  // interior colliders, lights, nav (eager); meshes are lazy (interior.build)
  const DK = createInterior({ baseY: 0, origin: O, yaw: TH, dry: true, name: ID + '-interior' });
  runPlan(elliottPlan(DK, true)); // world: unsliced (colliders now)
  const dk = DK.finish();
  // world: the canvas atlas in staged steps and the materials (lazy getters) made ahead while approaching (interior.warm);
  // the build in ~6 ms slices, once (re-entry: same promise)
  const IM = elliottInteriorMats();
  let building = null;
  const ibuild = () => (building ??= (async () => {
    const IK = createInterior({ baseY: 0, origin: O, yaw: TH, meshOnly: true, materials: IM, name: ID + '-interior' });
    await runPlan(elliottPlan(IK, false), 6);
    IK.finish();
    for (const o of [...IK.group.children]) if (o.isMesh && o.material?.visible === false) { IK.group.remove(o); o.geometry.dispose(); }
    let tris = 0;
    IK.group.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false; o.receiveShadow = false; // no sun shadow inside (the shells cast none)
      const g = o.geometry; tris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
    });
    IK.group.userData.tris = Math.round(tris);
    return { group: IK.group };
  })());
  // camera-containment boxes: world-aligned 2.5 m rows of runs inside each room outline (house + stage, lobbies, stair halls,
  // vestibule / bridge bay), plus the kit's own
  const interiorBoxes = [];
  for (const [poly, by0, by1] of ELLIOTT_ROOMS) {
    const HW = poly.map(([x, z]) => W(x, z)), xs = HW.map((p) => p[0]), zs = HW.map((p) => p[1]);
    const inH = (X, Z) => { const [x, z] = L(X, Z); return inPoly(x, z, poly); };
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    for (let z0 = Math.min(...zs); z0 < Math.max(...zs); z0 += 2.5) {
      const z1 = z0 + 2.5; let run = null;
      const close = (xe) => { if (run !== null && xe - run >= 2) interiorBoxes.push({ min: [run, by0, z0], max: [xe, by1, z1] }); run = null; };
      for (let x = x0; x <= x1 + 1e-6; x += 0.5) {
        const ok = inH(x, z0) && inH(x, z0 + 1.25) && inH(x, z1);
        if (ok && run === null) run = x; else if (!ok && run !== null) close(x - 0.5);
      }
      close(x1);
    }
  }
  interiorBoxes.push(...dk.interiorBoxes);
  const covers = [data.ring.map(([x, z]) => [x, z])]; // the old footprint stands in for the split solids (street furniture)
  const terrW = rect(HX, ST.z0, TERR.x1 + 0.5, TERR.z1 + 0.5).map(([x, z]) => W(x, z));
  const entW = rect(ENT.x0, ENT.z0, ENT.x1, ENT.z1 + ENT.n * ENT.t).map(([x, z]) => W(x, z));
  const clear = [ringW, terrW, entW, rect(20.5, 86, 37.7, ENT.z1 + ENT.n * ENT.t + 3.0).map(([x, z]) => W(x, z)), rect(55.9, -4.4, 59.8, -0.4).map(([x, z]) => W(x, z)), rect(PORCH.x0 - 0.5, -12.5, PORCH.x1 + 0.5, PORCH.z1).map(([x, z]) => W(x, z)),
    // the shared context-tree layer plants the same OSM nodes (random species, late-season yellow/orange accents): a 1 m clear
    // square on each node removes its copy so only this module's summer-green, crown-lifted tree (or none, in the door wedge) stands
    ...treePts0.map(([x, z]) => rect(x - 0.5, z - 0.5, x + 0.5, z + 0.5))];
  const floor = (X, Z) => {
    const [x, z] = L(X, Z);
    if (x >= HX && x <= TERR.x1 && z >= TERR.z0 && z <= TERR.z1) return TERR.y;
    if (x >= ST.x0 && x <= ST.x1 && z >= ST.z0 && z < TERR.z0) return Math.min(ST.n, Math.floor((z - ST.z0) / ST.t) + 1) * (TERR.y / ST.n);
    if (x >= ENT.x0 && x <= ENT.x1 && z >= ENT.z0 && z <= ENT.z1) return ENT.y;
    const zs = ENT.z1 + ENT.n * ENT.t;
    if (Math.abs(x - DC[0]) <= ENT.w / 2 && z > ENT.z1 && z <= zs) return Math.min(ENT.n, Math.floor((zs - z) / ENT.t) + 1) * ENT.h;
    return undefined;
  };
  const [vx, vz] = W(DC[0], 105.0), door = W(DC[0], 87.4);
  const view = { x: vx, z: vz, yaw: Math.atan2(-(door[0] - vx), -(door[1] - vz)) };
  const stats = { tris: near.userData.tris + always.userData.tris, draws: near.userData.draws + always.userData.draws, trisFar: far.userData.tris + always.userData.tris, drawsFar: far.userData.draws + always.userData.draws, trees: treePts.length };
  void G; void zone;
  solids.push(...walkTreeSolids(walkPts)); // trunk colliders appended
  solids.push(...dk.solids); // interior (dry pass)
  noGrass.push(ringW);
  const navOpen = [...dk.navOpen]; // (the porch route in from the annex front is the plan's)
  // the loader shows the built interior when the porch mouth is in view within `see`; through the open vestibule doors the
  // cut-away hall wall would show the void behind it otherwise
  const interior = { anchor: W(EI.XC, 25), radius: 120, show: 10, see: 120, entrances: [[...W(EI.AX, -10.5), EI.GY + 1.5]], warm: [...elliottWarm(), IM], build: ibuild };
  // team world: the house and the stage house as yawed air boxes for render.js' interior haze (hotspots.js `hazeBoxes`), so the
  // haze fills the whole house instead of the 2.5 m camera row the camera stands in
  const hb = (x0, y0, z0, x1, y1, z1) => { const c = W((x0 + x1) / 2, (z0 + z1) / 2); return { c: [c[0], (y0 + y1) / 2, c[1]], h: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], yaw: TH }; };
  const hazeBoxes = [hb(3.1, EI.HF, EI.ZB, 55.5, EI.HC, EI.ZP), hb(13.7, EI.SY, EI.ZP, 44.9, 15.0, EI.ZS)];
  // interiorFog 0.12 (hifi/hotspots.js): the default 7x dusty-interior air greyed the 58 m house, and 0.3 still bloomed at the stage
  return { id: ID, group, solids, interiorFog: 0.12, boxes: dk.boxes, interiorBoxes, hazeBoxes, lights: dk.lights, navOpen, interior, covers, clear, noGrass, replaces: [OSM], footprints: [ringW], floor, view, stats };
}
