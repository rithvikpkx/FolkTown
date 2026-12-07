// R. B. Wetherill Laboratory of Chemistry (WTHR, OSM way/117146489), 1929 (Walter Scholer). Hero module, alt academic-core.
// Three storeys plus attic and a semi-basement, red-brown brick with Indiana limestone: 7 limestone window strips per south wing
// (carved chemists' names between the floors), rusticated corner piers, a limestone centre pavilion with six giant Ionic
// pilasters, a carved frieze and spandrels, attic windows, copper (verdigris) cornice with dentils and a red clay-tile hip skirt
// round a flat roof with two light wells and paired lab exhaust fans. Plain punched brick on east/west/north (Brown Lab's link
// abuts the east face). Site: front landing with 12 steps, cheek walls, patina lanterns, raised lawn planters with limestone
// curbs, roses, benches, sign pillars, a paver court, walks, lamps, west hedge, door stoops.
// Frame: x east, z south, y up; y = 0 is the front plaza (the loader lifts the module onto the terrain median, which the site
// clear box flattens). Measurements: docs/alt/academic-core/wetherill.md.
import { packPlain } from './lib/alt-academic-core-pack.js';
import { Group, Mesh, BoxGeometry, MeshBasicMaterial, InstancedMesh, Matrix4, Quaternion, Euler, Vector3, Color, Float32BufferAttribute, Shape, Path, ShapeGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit, pbr, flat, parallaxGlass, offsetRing, lodRoot, cv, ctex, hasDOM, shrubCluster } from './lib/g3-southwest-kit.js';
import { MATS, PROTO } from '../env/furniture.js';
import { leafMat, hedge, bush, bushRow } from './lib/alt-academic-core-brown-plants.js';
import { buildWalkTrees } from '../env/trees.js';
import { walkTreeSolids } from './lib/alt-academic-core-conifer.js';
import { liftLeaves } from './lib/alt-academic-core-leaflift.js';
import { tileBandRect, capRoll, spanishTileTexture } from './lib/alt-academic-core-tile.js';

import { trackPaving } from './lib/alt-academic-core-nograss.js';
import { createInterior, runPlan } from './lib/interior-kit.js';
import { wetherillPlan, wetherillInteriorMats, WTI } from './lib/alt-academic-core-wetherill-interior.js';
let PAVED = []; // this module's thin paving footprints (world), set in site(): loader `noGrass`
const ID = 'wetherill', FAR = 250;
// rectified footprint (OSM way/117146489 squared up and symmetrised about the front steps)
const XW = 44.0, XE = 120.36, ZN = 59.9, ZR = 62.52, ZS = 119.5, ZP = 122.15, XNW = 64.25, XNE = 99.21, XP0 = 67.355, XP1 = 96.355, XC = 81.855;
const C = [82, 91];
const FP = [[XW, ZN], [XNW, ZN], [XNW, ZR], [XNE, ZR], [XNE, ZN], [XE, ZN], [XE, ZS], [XP1, ZS], [XP1, ZP], [XP0, ZP], [XP0, ZS], [XW, ZS]];
// verticals (m above the front plaza)
const Y0 = 0.6, WT0 = 3.45, WT1 = 4.3, A0 = 4.85, A1 = 7.2, B0 = 8.95, B1 = 11.2, BD0 = 11.45, BD1 = 12.55, T0 = 12.8, T1 = 14.55, COR = 14.8, GUT = 15.88, LAND = 2.0;
// barrel clay-tile hip skirt: run RR (incl. the OH eave overhang) at RS rise/run (~29 deg: front photo shows a ~1 m red band
// above the cornice from 40 m), eave just inside the copper gutter lip, flat deck at TOP 19.16 (LiDAR max 19.5)
const RR = 6.0, RS = 0.55, OH = 0.55, EAVE = GUT - 0.02, TOP = EAVE + RS * RR;
const BAR = { P: 0.3, A: 0.085, seg: 6 }, ZM = 90.0; // ZM: where the wing bands meet the south band
const STEP_Z = 127.6, LAND_Z = 124.0, CHEEK0 = 6.9, CHEEK1 = 8.1;
const WELLS = [[56.0, 92.5, 67.5, 108.0], [96.2, 92.5, 107.7, 108.0]];
const SW_NAMES = ['FISCHER', 'GRIGNARD', 'GOMBERG', 'LAVOISIER', 'LEWIS', "VAN'T HOFF", 'WILLSTATTER']; // from the pavilion out
const SE_NAMES = ['BUNSEN', 'CURIE', 'DALTON', 'FARADAY', 'GIBBS', 'PASTEUR', 'RAMSAY'];
const NAMES = [...SW_NAMES, ...SE_NAMES, 'PRIESTLEY', 'BERZELIUS'];
const SPANDRELS = ['ANALYTICAL', 'BIOLOGICAL', 'INORGANIC', 'ORGANIC', 'PHYSICAL'];
const FRIEZE = 'WETHERILL CHEMISTRY LABORATORY';
// raised lawn planters (low limestone walls) either side of the steps, out to the front walk at z 133 with rounded
// inner corners flaring the paver court (Esri ortho + fl-47537137301)
const PL_Z = 133.0, PL_R = 3.5, PL_X = CHEEK1 + 0.2, PL_Z1 = PL_Z - PL_R;
const plArc = (s) => Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * (Math.PI / 2); return [XC + s * (PL_X + PL_R - PL_R * Math.cos(a)), PL_Z1 + PL_R * Math.sin(a)]; });
const W_PLANTER = [[XW, ZS], [XP0, ZS], [XP0, ZP], [XC - PL_X, ZP], ...plArc(-1), [XW, PL_Z]];
const E_PLANTER = [[XP1, ZS], [XE, ZS], [XE, PL_Z], ...plArc(1).reverse(), [XC + PL_X, ZP], [XP1, ZP]];
const RING_C = [XC, 135.0], RING_S = 32, PIL_Z = 134.6; // paver court: concentric ring pattern, texture spans 32 m about RING_C
const PLANTER_TOP = 0.95, LAWN_Y = 0.85;

// deterministic rng
let seed = 7;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

// ------------------------------------------------------------------------------------------------ canvases
const AT = { W: 2048, H: 1024 };
const CELL = {
  frieze: [0, 0, 2048, 112],
  name: (i) => [(i % 8) * 256, 112 + Math.floor(i / 8) * 72, 256, 72],
  spandrel: (i) => [i * 256, 400, 256, 176],
  symbol: (i) => [i * 400, 600, 400, 100],
  anthemion: [1280, 400, 192, 140],
  volute: [1500, 400, 256, 64],
};
// text in a cell whose decal measures wm x hm metres (canvas units = cm, so glyphs keep their true aspect)
function cellText(g, cell, text, wm, hm, { cap = 0.62, engrave = true, maxW = 0.92, font = 'Georgia, "Times New Roman", serif', weight = '600', track = 0.12, ink = 'rgba(64,56,44,0.95)' } = {}) {
  const [cx, cy, cw, ch] = cell, sx = cw / (wm * 100), sy = ch / (hm * 100);
  g.save(); g.setTransform(sx, 0, 0, sy, cx, cy);
  const capCm = hm * 100 * cap, fs = capCm / 0.7;
  g.font = `${weight} ${fs}px ${font}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const chars = [...text], wOf = (c) => g.measureText(c).width;
  let total = chars.reduce((a, c) => a + wOf(c), 0) + track * fs * (chars.length - 1);
  const lim = wm * 100 * maxW, k = total > lim ? lim / total : 1;
  g.setTransform(sx * k, 0, 0, sy, cx, cy);
  let x = (wm * 100 / k - total) / 2; const y = (hm * 100 + capCm) / 2;
  for (const c of chars) {
    if (engrave) { g.fillStyle = 'rgba(250,244,228,0.75)'; g.fillText(c, x, y + fs * 0.035); g.fillStyle = ink; g.fillText(c, x, y); }
    else { g.fillStyle = 'rgba(70,62,50,0.9)'; g.fillText(c, x + fs * 0.03, y + fs * 0.03); g.fillStyle = 'rgba(236,228,210,1)'; g.fillText(c, x, y); }
    x += wOf(c) + track * fs;
  }
  g.restore();
}
function carveAtlas() {
  const c = cv(AT.W, AT.H), g = c.getContext('2d');
  g.clearRect(0, 0, AT.W, AT.H);
  cellText(g, CELL.frieze, FRIEZE, 8.4, 0.6, { cap: 0.5, track: 0.2, ink: 'rgba(118,106,86,0.8)', weight: '500', maxW: 0.98 });
  NAMES.forEach((n, i) => cellText(g, CELL.name(i), n, 1.35, 0.3, { cap: 0.46, track: 0.14, ink: 'rgba(132,121,101,0.78)' }));
  // spandrels: shallow carved relief panel (photo: low-contrast scrolls round a small emblem, the branch name below)
  SPANDRELS.forEach((n, i) => {
    const [cx, cy, cw, ch] = CELL.spandrel(i);
    g.strokeStyle = 'rgba(128,117,96,0.7)'; g.lineWidth = 4; g.strokeRect(cx + 10, cy + 10, cw - 20, ch - 20);
    g.strokeStyle = 'rgba(250,244,228,0.6)'; g.lineWidth = 3; g.strokeRect(cx + 15, cy + 15, cw - 30, ch - 30);
    // emblem: flask / retort silhouette
    g.fillStyle = 'rgba(126,114,94,0.8)'; g.beginPath();
    const ex = cx + cw / 2, ey = cy + 74;
    if (i % 2) { g.arc(ex, ey + 6, 16, 0, Math.PI * 2); g.rect(ex - 4, ey - 24, 8, 20); } else { g.moveTo(ex - 6, ey - 26); g.lineTo(ex + 6, ey - 26); g.lineTo(ex + 6, ey - 10); g.lineTo(ex + 22, ey + 20); g.lineTo(ex - 22, ey + 20); g.lineTo(ex - 6, ey - 10); g.closePath(); }
    g.fill();
    g.strokeStyle = 'rgba(126,114,94,0.8)'; g.lineWidth = 3; g.beginPath();
    for (const sd of [-1, 1]) { const x0 = ex + sd * 34; g.moveTo(x0, ey + 6); g.bezierCurveTo(x0 + sd * 30, ey - 28, x0 + sd * 70, ey + 26, x0 + sd * 86, ey - 6); g.moveTo(x0 + sd * 50, ey + 2); g.arc(x0 + sd * 58, ey + 2, 8, 0, Math.PI * 2); }
    g.stroke();
    cellText(g, [cx + 18, cy + 112, cw - 36, 46], n, 1.7, 0.3, { cap: 0.5, track: 0.1, ink: 'rgba(124,113,94,0.8)' });
  });
  // alchemical symbol panels over the doors
  for (let i = 0; i < 4; i++) {
    const [cx, cy, cw, ch] = CELL.symbol(i);
    g.strokeStyle = 'rgba(126,115,95,0.75)'; g.lineWidth = 4; g.strokeRect(cx + 6, cy + 6, cw - 12, ch - 12);
    const n = 5, sp = (cw - 40) / n;
    for (let k = 0; k < n; k++) {
      const x = cx + 20 + sp * (k + 0.5), y = cy + ch / 2, r = 26, t = (k + i * 2) % 6;
      g.lineWidth = 4; g.strokeStyle = 'rgba(120,109,90,0.85)'; g.beginPath();
      if (t === 0) { g.arc(x, y, r, 0, Math.PI * 2); g.moveTo(x + 4, y); g.arc(x, y, 4, 0, Math.PI * 2); }
      else if (t === 1) { g.moveTo(x, y - r); g.lineTo(x + r, y + r * 0.8); g.lineTo(x - r, y + r * 0.8); g.closePath(); }
      else if (t === 2) { g.moveTo(x, y + r); g.lineTo(x + r, y - r * 0.8); g.lineTo(x - r, y - r * 0.8); g.closePath(); }
      else if (t === 3) { g.arc(x, y, r, Math.PI * 0.35, Math.PI * 1.65); g.moveTo(x, y - r); g.arc(x + 10, y, r * 0.85, -Math.PI * 0.6, Math.PI * 0.6); }
      else if (t === 4) { g.arc(x, y - 6, r * 0.6, 0, Math.PI * 2); g.moveTo(x, y + 10); g.lineTo(x, y + r + 4); g.moveTo(x - 12, y + 18); g.lineTo(x + 12, y + 18); }
      else { g.arc(x, y, r, 0, Math.PI * 2); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); }
      g.stroke();
    }
  }
  // anthemion (raised palmette) over the pilasters at the attic base
  {
    const [cx, cy, cw, ch] = CELL.anthemion, bx = cx + cw / 2, by = cy + ch - 18;
    for (let k = -3; k <= 3; k++) {
      const a = -Math.PI / 2 + k * 0.32, L = 92 - Math.abs(k) * 9;
      g.save(); g.translate(bx, by); g.rotate(a + Math.PI / 2);
      g.beginPath(); g.ellipse(0, -L / 2, 11, L / 2, 0, 0, Math.PI * 2);
      g.fillStyle = 'rgba(232,224,204,1)'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(96,86,70,0.95)'; g.stroke(); g.restore();
    }
    g.beginPath(); g.lineWidth = 6; g.strokeStyle = 'rgba(96,86,70,0.95)';
    g.arc(bx - 34, by + 2, 16, 0, Math.PI * 1.6); g.moveTo(bx + 50, by + 2); g.arc(bx + 34, by + 2, 16, 0, -Math.PI * 1.6, true); g.stroke();
  }
  // Ionic capital: egg-and-dart band with a volute at each end (drawn for a 1.24 x 0.25 m echinus face)
  {
    const [cx, cy, cw, ch] = CELL.volute;
    g.fillStyle = 'rgba(214,205,184,1)'; g.fillRect(cx + 34, cy + 10, cw - 68, ch - 20);
    for (let x = cx + 46; x < cx + cw - 46; x += 18) { g.beginPath(); g.ellipse(x, cy + ch / 2, 6, 14, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(236,228,210,1)'; g.fill(); g.strokeStyle = 'rgba(90,80,64,0.95)'; g.lineWidth = 2; g.stroke(); }
    for (const [vx, dir] of [[cx + 26, 1], [cx + cw - 26, -1]]) {
      g.beginPath(); g.arc(vx, cy + ch / 2, 26, 0, Math.PI * 2); g.fillStyle = 'rgba(236,228,210,1)'; g.fill();
      g.beginPath(); g.lineWidth = 3; g.strokeStyle = 'rgba(80,70,56,1)';
      for (let t = 0; t < 14; t += 0.2) { const r = 24 - t * 1.6, a = t * dir; const x = vx + Math.cos(a) * r, y = cy + ch / 2 + Math.sin(a) * r; if (t === 0) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke();
    }
  }
  return ctex(c);
}
function copperTex() {
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#5a7272'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * 256, w = 1 + rnd() * 5, l = 30 + rnd() * 200;
    g.fillStyle = rnd() < 0.5 ? `rgba(26,36,36,${0.15 + rnd() * 0.3})` : `rgba(92,122,114,${0.08 + rnd() * 0.18})`;
    g.fillRect(x, rnd() * 256 - 40, w, l);
  }
  return ctex(c);
}
function paverTex() {
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#948a80'; g.fillRect(0, 0, 256, 256);
  const cols = ['#bdb3a7', '#b3a99d', '#c4baae', '#aca296', '#b8aea2', '#c9c0b4'];
  for (let r = 0; r < 16; r++) for (let k = -1; k < 9; k++) { g.fillStyle = cols[(r * 5 + k * 3 + 7) % cols.length]; g.fillRect(k * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14); }
  return ctex(c);
}
// paver court: 32 m square about RING_C; concentric courses of small pavers with two dark border rings out to r 8.6 m,
// running bond beyond (uv set by courtCap)
function ringTex() {
  const N = 1024, c = cv(N, N), g = c.getContext('2d'), px = N / RING_S, cx = N / 2;
  const cols = ['#bdb3a7', '#b3a99d', '#c4baae', '#aca296', '#b8aea2', '#c9c0b4'];
  g.fillStyle = '#948a80'; g.fillRect(0, 0, N, N);
  // running bond 0.3 x 0.15 m
  const bw = 0.3 * px, bh = 0.15 * px;
  for (let r = 0; r * bh < N; r++) for (let k = -1; k * bw < N; k++) { g.fillStyle = cols[(r * 5 + k * 3 + 7) % cols.length]; g.fillRect(k * bw + (r % 2) * bw / 2 + 1, r * bh + 1, bw - 2, bh - 2); }
  // ring field
  const R = 8.6 * px;
  g.fillStyle = '#948a80'; g.beginPath(); g.arc(cx, cx, R + 2, 0, Math.PI * 2); g.fill();
  const ringW = 0.2 * px;
  for (let k = 0, r = 0.5 * px; r < R; k++, r += ringW) {
    const dark = Math.abs(r - 3.0 * px) < 0.45 * px || r > R - 0.5 * px;
    const n = Math.max(6, Math.round((2 * Math.PI * r) / (0.3 * px)));
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + (k % 2) * (Math.PI / n), a1 = a0 + (Math.PI * 2) / n - 1.6 / r;
      g.strokeStyle = dark ? ['#857668', '#7c6e61', '#8d7f71'][(i + k) % 3] : cols[(i * 7 + k * 3) % cols.length];
      g.lineWidth = ringW - 1.6; g.beginPath(); g.arc(cx, cx, r + ringW / 2, a0, a1); g.stroke();
    }
  }
  g.fillStyle = '#9b8f82'; g.beginPath(); g.arc(cx, cx, 0.5 * px, 0, Math.PI * 2); g.fill();
  // grime
  let s = 97; const r1 = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${r1() < 0.5 ? '70,64,58' : '235,230,222'},${0.03 + r1() * 0.05})`; g.fillRect(r1() * N, r1() * N, 3 + r1() * 9, 3 + r1() * 9); }
  return ctex(c);
}
function walkTex() {
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#c9c4ba'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '90,86,80' : '255,255,250'},0.05)`; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  g.strokeStyle = '#9d988e'; g.lineWidth = 2; for (let p = 0; p <= 256; p += 128) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); }
  return ctex(c);
}

// ------------------------------------------------------------------------------------------------ far atlas bookkeeping
const FAR_COL = { brick: '#7a5a4b', lime: '#d3ccbd', limep: '#d9d2c3', limeD: '#9c968a', glass: '#27303a', panel: '#4c4843', door: '#3a2a1f', grille: '#34312d', copper: '#587070', copperD: '#26332d', frame: '#dedcd6' };
const FAR_PX = 2048 / 80, FAR_RH = 128, FAR_V0 = -1.2, FAR_VH = 17.1;
let REC = [];
function rec(F, u0, u1, v0, v1, key) {
  if (F.row == null) return; const col = FAR_COL[key]; if (!col) return;
  const a = F.mapU(u0), b = F.mapU(u1);
  REC.push([F.row, Math.min(a, b), Math.max(a, b), v0, v1, col]);
}
const farV = (row, y) => 1 - (row * FAR_RH + FAR_RH * (1 - (y - FAR_V0) / FAR_VH)) / 512;
function farAtlas() {
  const c = cv(2048, 512), g = c.getContext('2d');
  g.fillStyle = FAR_COL.brick; g.fillRect(0, 0, 2048, 512);
  for (const [r, a, b, v0, v1, col] of REC) {
    const x0 = a * FAR_PX, x1 = b * FAR_PX, y0 = r * FAR_RH + FAR_RH * (1 - (v1 - FAR_V0) / FAR_VH), y1 = r * FAR_RH + FAR_RH * (1 - (v0 - FAR_V0) / FAR_VH);
    g.fillStyle = col; g.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
  }
  return ctex(c);
}

// ------------------------------------------------------------------------------------------------ materials
function mats() {
  const brick = pbr('hifi/wetherill/brick', { color: 0xeeeeee, ns: 0.9 });
  const Std = brick.constructor;
  const tex = (fn, o = {}) => (hasDOM ? new Std({ map: fn(), roughness: o.roughness ?? 0.9, metalness: o.metalness ?? 0, side: 2 }) : flat(o.fb ?? 0x888888));
  const M = {
    brick,
    lime: pbr('hifi/wetherill/lime', { color: 0xe2dccf, ns: 0.6 }),
    limep: pbr('hifi/wetherill/limep', { color: 0xe6e0d3, noNormal: true, noRough: true, roughness: 0.88 }),
    limeD: flat(0x8c8a84, { roughness: 0.95 }),
    tileB: hasDOM ? new Std({ map: spanishTileTexture({ seed: 41, hue: [354, 364], sat: [20, 32], lit: [36, 47] }), color: 0xd8cccc, roughness: 0.75, side: 2 }) : flat(0x86564c),
    tileF: flat(0x84574c, { roughness: 0.85 }),
    copper: tex(copperTex, { roughness: 0.55, metalness: 0.15, fb: 0x587070 }),
    copperD: flat(0x24302b, { roughness: 0.6, metalness: 0.3 }),
    frame: flat(0xe8e6e0, { roughness: 0.6, metalness: 0.05 }),
    glass: parallaxGlass({ color: 0x3a4652, room: [3.0, 3.2, 5.0], lit: 0.22, blinds: 0.45, fresnel: 1.25, seed: 29, name: 'wthr_glass' }),
    panel: flat(0x4b4843, { roughness: 0.55, metalness: 0.35 }),
    door: flat(0x3e2a1d, { roughness: 0.5, metalness: 0.1 }),
    grille: flat(0x2b2a28, { roughness: 0.5, metalness: 0.6 }),
    roof: flat(0x7a7770, { roughness: 0.95 }),
    memb: flat(0xb9bab6, { roughness: 0.9 }),
    white: flat(0xe9e9e4, { roughness: 0.55, metalness: 0.2 }),
    metal: flat(0xb8bcbf, { roughness: 0.38, metalness: 0.7 }),
    patina: flat(0x5f8a78, { roughness: 0.5, metalness: 0.45 }),
    black: flat(0x18191b, { roughness: 0.45, metalness: 0.6 }),
    paver: tex(paverTex, { fb: 0xb3a99d }),
    court: tex(ringTex, { fb: 0xb3a99d }),
    walk: tex(walkTex, { fb: 0xc4bfb3 }),
    lawn: flat(0x557f33, { roughness: 1 }),
    mulch: flat(0x3d2b20, { roughness: 1 }),
    shrub: leafMat(0xffffff, { base: [50, 78, 40], seed: 13 }),
    rose: leafMat(0xffffff, { base: [62, 88, 46], seed: 17, span: 0.9 }),
    light: flat(0xfff2d6, { extra: { emissive: 0xffe6b8, emissiveIntensity: 1.4 } }),
  };
  if (hasDOM) M.carve = new Std({ map: carveAtlas(), alphaTest: 0.3, roughness: 0.9, side: 2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return M;
}
const SOF = { brick: 0.8, lime: 1 / 2.4, limep: 0.5 };
const sOf = (m) => SOF[m] ?? 0.5;

// ------------------------------------------------------------------------------------------------ face helpers
// a facade line a->b with outward normal n; u runs so that n = (-tz, tx) (Kit.wall's convention). row/mapU: far-atlas placement.
function face(a, b, n, row, patch = null) {
  let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz); tx /= L; tz /= L;
  if (-tz * n[0] + tx * n[1] < 0) { [a, b] = [b, a]; tx = -tx; tz = -tz; }
  const P2 = (u, d = 0) => [a[0] + tx * u + n[0] * d, a[1] + tz * u + n[1] * d];
  const P = (u, v, d = 0) => [a[0] + tx * u + n[0] * d, v, a[1] + tz * u + n[1] * d];
  const au = (p) => (row === 0 ? p[0] - XW : row === 1 ? ZP - p[1] : row === 2 ? XE - p[0] : p[1] - ZN);
  const mapU = patch != null ? (u) => patch + u : (u) => au(P2(u));
  return { a, b, L, t: [tx, tz], n, row, P2, P, mapU };
}
// wall section u0..u1, y0..y1 at offset d with openings (ops u in face coordinates)
function sec(K, F, u0, u1, y0, y1, mat, ops = [], d = 0) {
  if (u1 - u0 < 1e-3 || y1 - y0 < 1e-3) return;
  const s = sOf(mat);
  K.wall(F.P2(u0, d), F.P2(u1, d), { y0, y1, mat, normal: F.n, uoff: u0, su: s, sv: s, ops: ops.map((o) => ({ ...o, u0: o.u0 - u0, u1: o.u1 - u0 })) });
  rec(F, u0, u1, y0, y1, mat);
  for (const o of ops) rec(F, o.u0, o.u1, o.v0, o.v1, o.glass === null ? 'panel' : o.glass || 'glass');
}
// axis box spanning u0..u1, y0..y1, d0..d1 off the face
function slab(K, mat, F, u0, u1, y0, y1, d0, d1, { far = true, skip = ['bottom'] } = {}) {
  const p = F.P2(u0, d0), q = F.P2(u1, d1);
  K.box(mat, Math.min(p[0], q[0]), y0, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y1, Math.max(p[1], q[1]), { s: sOf(mat), skip });
  if (far) rec(F, u0, u1, y0, y1, mat);
}
// winding-safe quad (normal wanted nw)
function qn(B, a, b, c, d, nw, uvs) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * nw[0] + ny * nw[1] + nz * nw[2] >= 0) B.q(a, b, c, d, 1, 1, uvs); else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
}
// return (side) face at u from offset d0 to d1, facing -t (side -1) or +t (side +1)
function ret(K, F, u, y0, y1, d0, d1, mat, side) {
  const s = sOf(mat);
  qn(K.b(mat), F.P(u, y0, d0), F.P(u, y0, d1), F.P(u, y1, d1), F.P(u, y1, d0), [F.t[0] * side, 0, F.t[1] * side], [[d0 * s, y0 * s], [d1 * s, y0 * s], [d1 * s, y1 * s], [d0 * s, y1 * s]]);
}
function decal(K, F, uc, vc, w, h, d, cell) {
  if (!K.M.carve) return;
  const [cx, cy, cw, ch] = cell, u0 = cx / AT.W, u1 = (cx + cw) / AT.W, vt = 1 - cy / AT.H, vb = 1 - (cy + ch) / AT.H;
  K.b('carve').q(F.P(uc - w / 2, vc - h / 2, d), F.P(uc + w / 2, vc - h / 2, d), F.P(uc + w / 2, vc + h / 2, d), F.P(uc - w / 2, vc + h / 2, d), 1, 1, [[u0, vb], [u1, vb], [u1, vt], [u0, vt]]);
}
// openings
const ACS = [];
const win = (uc, v0, v1, w = 1.45, x = {}) => ({ u0: uc - w / 2, u1: uc + w / 2, v0, v1, depth: 0.2, glass: 'glass', frame: 'frame', fw: 0.055, mull: [1 / 3, 2 / 3], tran: [0.25, 0.5, 0.75], recessMat: 'limep', ...x });
const bwin = (uc, v0, v1, w = 1.45) => win(uc, v0, v1, w, { recessMat: 'brick', sill: { mat: 'limep', h: 0.12, out: 0.05, ext: 0.06 }, head: { mat: 'limep', h: 0.25, out: 0.03, ext: 0.08 } });
const panelOp = (uc, v0, v1, w = 1.6, rm = 'brick') => ({ u0: uc - w / 2, u1: uc + w / 2, v0, v1, depth: 0.1, glass: 'panel', frame: 'frame', fw: 0.04, mull: [0.5], recessMat: rm });
function maybeAC(F, uc, v0, d) { if (rnd() < 0.14) ACS.push({ F, uc, v0, d }); }
function drawACs(K) { for (const { F, uc, v0, d } of ACS) slab(K, 'white', F, uc - 0.32, uc + 0.32, v0 + 0.02, v0 + 0.44, d - 0.15, d + 0.32, { far: false }); }
// rusticated limestone pier (proud by d) with dark channel joints between y c0..c1
function rust(K, F, u0, u1, y0, y1, d, c0 = WT1, c1 = BD0) {
  sec(K, F, u0, u1, y0, y1, 'lime', [], d);
  ret(K, F, u0, y0, y1, 0, d, 'lime', -1); ret(K, F, u1, y0, y1, 0, d, 'lime', 1);
  const B = K.b('limeD');
  for (let y = c0 + 0.6; y < c1 - 0.1; y += 0.6) B.q(F.P(u0, y - 0.035, d + 0.004), F.P(u1, y - 0.035, d + 0.004), F.P(u1, y + 0.035, d + 0.004), F.P(u0, y + 0.035, d + 0.004));
}

// ------------------------------------------------------------------------------------------------ facades
// south wing: 7 limestone window strips with names, brick piers, rusticated corner pier (corner at u=0 when pavAtEnd)
function wing(K, F, pavAtEnd, names) {
  const L = F.L, m0 = 0.3, p = (L - 1.9 - m0) / 7, sw = 0.565 * p;
  const span = (d0, d1) => { const a = pavAtEnd ? L - d0 : d0, b = pavAtEnd ? L - d1 : d1; return [Math.min(a, b), Math.max(a, b)]; };
  const brickCol = (u0, u1) => sec(K, F, u0, u1, Y0, COR, 'brick');
  brickCol(...span(0, m0));
  for (let k = 0; k < 7; k++) {
    const d0 = m0 + k * p, [u0, u1] = span(d0, d0 + sw), uc = (u0 + u1) / 2;
    sec(K, F, u0, u1, Y0, WT1, 'brick', [panelOp(uc, 1.45, 3.3, Math.min(1.6, sw - 0.1))]);
    sec(K, F, u0, u1, WT1, COR, 'lime', [win(uc, A0, A1, 1.45, { depth: 0.26 }), win(uc, B0, B1, 1.45, { depth: 0.26 }), win(uc, T0, T1, 1.45, { depth: 0.26 })], 0.06);
    ret(K, F, u0, WT1, COR, 0, 0.06, 'lime', -1); ret(K, F, u1, WT1, COR, 0, 0.06, 'lime', 1);
    slab(K, 'limep', F, uc - sw / 2 + 0.1, uc + sw / 2 - 0.1, 7.45, 8.65, 0.06, 0.1);
    decal(K, F, uc, 8.05, sw - 0.32, 0.3, 0.103, CELL.name(NAMES.indexOf(names[k])));
    for (const v of [A0, B0, T0]) maybeAC(F, uc, v, 0.06);
    const [b0, b1] = span(d0 + sw, d0 + p); brickCol(b0, b1);
  }
  const [c0, c1] = span(L - 1.9, L);
  rust(K, F, pavAtEnd ? c0 - 0.08 : c0, pavAtEnd ? c1 : c1 + 0.08, Y0, COR, 0.08);
}
// centre pavilion (29 m): rusticated piers, brick bays with windows, limestone colonnade with six giant pilasters and 3 doors
function pavilion(K, F) {
  const uc = F.L / 2, bays = [-6.12, -3.06, 0, 3.06, 6.12].map((d) => uc + d), pil = [-7.65, -4.59, -1.53, 1.53, 4.59, 7.65];
  rust(K, F, -0.08, 1.3, Y0, COR, 0.08); rust(K, F, 3.2, 4.4, Y0, COR, 0.08);
  rust(K, F, F.L - 4.4, F.L - 3.2, Y0, COR, 0.08); rust(K, F, F.L - 1.3, F.L + 0.08, Y0, COR, 0.08);
  for (const [u0, u1, name] of [[1.3, 3.2, 'PRIESTLEY'], [F.L - 3.2, F.L - 1.3, 'BERZELIUS']]) {
    const c = (u0 + u1) / 2;
    sec(K, F, u0, u1, Y0, WT1, 'lime', [panelOp(c, 1.9, 3.25, 1.45, 'limep')]);
    sec(K, F, u0, u1, WT1, BD1, 'brick', [bwin(c, A0, A1), bwin(c, B0, B1)]);
    sec(K, F, u0, u1, BD1, COR, 'lime', [win(c, T0, T1)]);
    slab(K, 'limep', F, c - 0.82, c + 0.82, 7.5, 8.6, 0, 0.06);
    decal(K, F, c, 8.05, 1.45, 0.3, 0.063, CELL.name(NAMES.indexOf(name)));
    maybeAC(F, c, B0, 0); maybeAC(F, c, T0, 0);
  }
  // brick bays run up through the attic to the cornice (front photo), crossed only by the entablature band
  for (const [u0, u1] of [[4.4, uc - 8.1], [uc + 8.1, F.L - 4.4]]) {
    sec(K, F, u0, u1, Y0, WT1, 'lime'); sec(K, F, u0, u1, WT1, COR, 'brick');
  }
  // colonnade wall
  const ops = [];
  bays.forEach((u, i) => {
    ops.push(win(u, A0, A1, 1.5), win(u, B0, B1, 1.5), win(u, T0, T1, 1.5));
    // the centre door stands open into Leighty Commons (lazy interior): an open portal through the reveal
    if (i === 2) ops.push({ u0: u - 0.8, u1: u + 0.8, v0: LAND, v1: 4.38, depth: 0.35, glass: null, frame: null, noSillFace: true, recessMat: 'limep' });
    else if (i >= 1 && i <= 3) ops.push({ u0: u - 0.8, u1: u + 0.8, v0: LAND, v1: 4.38, depth: 0.35, glass: 'door', frame: 'black', fw: 0.07, mull: [0.5], tran: [0.84], recessMat: 'limep' });
    else ops.push({ u0: u - 0.7, u1: u + 0.7, v0: 2.45, v1: 3.55, depth: 0.12, glass: 'grille', frame: 'black', fw: 0.05, mull: [0.2, 0.4, 0.6, 0.8], recessMat: 'limep' });
  });
  sec(K, F, uc - 8.1, uc + 8.1, Y0, COR, 'lime', ops);
  bays.forEach((u, i) => {
    decal(K, F, u, 8.05, 1.95, 1.34, 0.004, CELL.spandrel(i));
    if (i >= 1 && i <= 3) {
      // tall glazed doors in a moulded limestone architrave, hood with cartouche up to the A-window sill
      slab(K, 'limep', F, u - 1.0, u - 0.8, LAND, 4.38, 0, 0.12); slab(K, 'limep', F, u + 0.8, u + 1.0, LAND, 4.38, 0, 0.12);
      slab(K, 'limep', F, u - 1.06, u - 0.74, LAND, LAND + 0.3, 0, 0.15); slab(K, 'limep', F, u + 0.74, u + 1.06, LAND, LAND + 0.3, 0, 0.15);
      slab(K, 'limep', F, u - 1.08, u + 1.08, 4.38, 4.66, 0, 0.2);
      slab(K, 'limep', F, u - 1.16, u + 1.16, 4.66, 4.76, 0, 0.26);
      decal(K, F, u, 4.52, 1.5, 0.24, 0.205, CELL.symbol(i - 1));
    }
  });
  for (const du of pil) {
    const u = uc + du, outer = Math.abs(du) > 7;
    slab(K, 'limep', F, u - 0.575, u + 0.575, outer ? Y0 : LAND, 4.45, 0, 0.34);
    slab(K, 'limep', F, u - 0.625, u + 0.625, 4.45, 4.62, 0, 0.38);
    slab(K, 'limep', F, u - 0.525, u + 0.525, 4.62, 4.82, 0, 0.3);
    slab(K, 'limep', F, u - 0.45, u + 0.45, 4.82, 10.95, 0, 0.22);
    slab(K, 'limep', F, u - 0.62, u + 0.62, 10.95, 11.2, 0, 0.3);
    slab(K, 'limep', F, u - 0.5, u + 0.5, 11.2, 11.25, 0, 0.26);
    slab(K, 'limep', F, u - 0.6, u + 0.6, 11.25, BD0, 0, 0.34);
    decal(K, F, u, 11.075, 1.24, 0.25, 0.304, CELL.volute);
    slab(K, 'limep', F, u - 0.45, u + 0.45, 13.0, 14.45, 0, 0.06);
    decal(K, F, u, 12.77, 0.9, 0.4, 0.004, CELL.anthemion);
    if (!outer) {
      // bronze wall lanterns on the pilasters flanking the doors
      slab(K, 'patina', F, u - 0.12, u + 0.12, 3.3, 3.62, 0.34, 0.38, { far: false });
      slab(K, 'patina', F, u - 0.03, u + 0.03, 3.42, 3.48, 0.38, 0.56, { far: false });
      slab(K, 'patina', F, u - 0.13, u + 0.13, 3.0, 3.05, 0.47, 0.73, { far: false });
      slab(K, 'light', F, u - 0.1, u + 0.1, 3.05, 3.4, 0.5, 0.7, { far: false });
      slab(K, 'patina', F, u - 0.15, u + 0.15, 3.4, 3.47, 0.45, 0.75, { far: false });
      slab(K, 'patina', F, u - 0.07, u + 0.07, 3.47, 3.55, 0.53, 0.67, { far: false });
    }
  }
  decal(K, F, uc, 11.92, 8.4, 0.6, 0.104, CELL.frieze);
  for (const u of bays) { maybeAC(F, u, B0, 0); maybeAC(F, u, T0, 0); }
}
// plain punched brick face: windows at `wins` (rows L0/A/B/attic), doors at grade replacing the L0 window, skip zone, corner pier
function plain(K, F, { wins, doors = [], skip = null, pier = null, lanterns = false }) {
  const b0 = pier && pier[0] < 1 ? pier[1] : 0, b1 = pier && pier[0] >= 1 ? pier[0] : F.L;
  const ops = [];
  for (const u of wins) {
    if (skip && u + 0.725 > skip[0] - 0.3 && u - 0.725 < skip[1] + 0.3) continue;
    if (!doors.includes(u)) ops.push(bwin(u, 1.5, 3.1, 1.3));
    ops.push(bwin(u, A0, A1), bwin(u, B0, B1), bwin(u, T0, T1));
  }
  for (const u of doors) ops.push({ u0: u - 0.9, u1: u + 0.9, v0: Y0, v1: 3.2, depth: 0.3, glass: 'door', frame: 'black', fw: 0.07, mull: [0.5], tran: [0.8], recessMat: 'limep' });
  sec(K, F, b0, b1, Y0, COR, 'brick', ops);
  if (pier) rust(K, F, pier[0] < 1 ? -0.08 : pier[0], pier[0] < 1 ? pier[1] : F.L + 0.08, Y0, COR, 0.08);
  doors.forEach((u, i) => {
    slab(K, 'limep', F, u - 1.15, u - 0.9, Y0, 3.2, 0, 0.1); slab(K, 'limep', F, u + 0.9, u + 1.15, Y0, 3.2, 0, 0.1);
    slab(K, 'limep', F, u - 1.35, u + 1.35, 3.2, WT0, 0, 0.16);
    decal(K, F, u, 3.97, 1.6, 0.42, 0.104, CELL.symbol(3 - (i % 2)));
    // stoop: landing 1.6 deep at 0.6 + 4 risers
    slab(K, 'limep', F, u - 1.6, u + 1.6, 0, Y0, 0, 1.6, { far: false });
    const c = F.P2(u, 2.8); K.steps('limep', c, [-F.n[0], -F.n[1]], 3.2, 4, 0.15, 0.3);
    if (lanterns) for (const s of [-1, 1]) {
      slab(K, 'black', F, u + s * 1.5 - 0.04, u + s * 1.5 + 0.04, 2.45, 2.95, 0, 0.18, { far: false });
      slab(K, 'light', F, u + s * 1.5 - 0.12, u + s * 1.5 + 0.12, 2.5, 2.9, 0.18, 0.42, { far: false });
      slab(K, 'black', F, u + s * 1.5 - 0.15, u + s * 1.5 + 0.15, 2.9, 2.98, 0.15, 0.45, { far: false });
    }
  });
  return ops;
}

// ------------------------------------------------------------------------------------------------ near kit
function faces() {
  return {
    SW: face([XW, ZS], [XP0, ZS], [0, 1], 0), PV: face([XP0, ZP], [XP1, ZP], [0, 1], 0), SE: face([XP1, ZS], [XE, ZS], [0, 1], 0),
    RW: face([XP0, ZS], [XP0, ZP], [-1, 0], 3), RE: face([XP1, ZS], [XP1, ZP], [1, 0], 1),
    E: face([XE, ZS], [XE, ZN], [1, 0], 1), NE: face([XE, ZN], [XNE, ZN], [0, -1], 2), RR: face([XNE, ZN], [XNE, ZR], [-1, 0], 2, 77.0),
    NR: face([XNE, ZR], [XNW, ZR], [0, -1], 2), RL: face([XNW, ZN], [XNW, ZR], [1, 0], 2, 77.0), NW: face([XNW, ZN], [XW, ZN], [0, -1], 2),
    W: face([XW, ZN], [XW, ZS], [-1, 0], 3),
  };
}
// FP ring opened across the colonnade (water table and base course stop at the pilaster pedestals / landing)
const OPEN = [[XC - CHEEK1, ZP], [XP0, ZP], [XP0, ZS], [XW, ZS], [XW, ZN], [XNW, ZN], [XNW, ZR], [XNE, ZR], [XNE, ZN], [XE, ZN], [XE, ZS], [XP1, ZS], [XP1, ZP], [XC + CHEEK1, ZP]];

function nearKit(M) {
  const K = new Kit(M), F = faces();
  // ---- facades
  wing(K, F.SW, true, SW_NAMES); wing(K, F.SE, false, SE_NAMES); pavilion(K, F.PV);
  for (const R of [F.RW, F.RE]) sec(K, R, 0, R.L, Y0, COR, 'lime');
  for (const R of [F.RR, F.RL]) sec(K, R, 0, R.L, Y0, COR, 'brick');
  const ax = (L, n, p) => Array.from({ length: n }, (_, k) => L / 2 + (k - (n - 1) / 2) * p);
  const eWins = Array.from({ length: 18 }, (_, k) => 3.9 + 3.1 * k);
  const LINK = [ZS - 87.53, ZS - 70.46];
  plain(K, F.E, { wins: eWins, doors: [3.9 + 3.1 * 2], skip: LINK, pier: [0, 1.9] });
  // service door into Brown's open ground passage (way/117147179, z 79.6)
  const uL = ZS - 79.6;
  sec(K, F.E, uL - 0.9, uL + 0.9, Y0, 3.2, 'door', [], 0.004);
  slab(K, 'limep', F.E, uL - 1.15, uL + 1.15, 3.2, 3.45, 0, 0.12);
  plain(K, F.NE, { wins: ax(F.NE.L, 6, 3.4) });
  const nr = ax(F.NR.L, 11, 3.1), nrDoor = nr.reduce((b, u) => (Math.abs(XNE - u - 69.33) < Math.abs(XNE - b - 69.33) ? u : b), nr[0]);
  plain(K, F.NR, { wins: nr, doors: [nrDoor] });
  const nw = ax(F.NW.L, 6, 3.3), nwDoor = nw.reduce((b, u) => (Math.abs(XNW - u - 52.475) < Math.abs(XNW - b - 52.475) ? u : b), nw[0]);
  plain(K, F.NW, { wins: nw, doors: [nwDoor] });
  const wWins = Array.from({ length: 18 }, (_, k) => 3.0 + 3.1 * k);
  plain(K, F.W, { wins: wWins, doors: [wWins[7], wWins[15]], pier: [F.W.L - 1.9, F.W.L], lanterns: true });
  drawACs(K);
  // ---- bands
  K.band('lime', OPEN, -1.2, Y0, 0.1, { closed: false, s: sOf('lime') });
  K.band('lime', OPEN, 3.65, WT1, 0.1, { closed: false, s: sOf('lime') });
  K.band('limep', OPEN, WT0, 3.65, 0.17, { closed: false });
  K.band('lime', FP, BD0, BD1, 0.1, { s: sOf('lime') });
  K.band('limep', FP, 12.33, BD1, 0.2);
  K.band('copper', FP, COR, 15.0, 0.18, { s: 0.25 });
  K.band('copperD', FP, 15.0, 15.25, 0.1);
  K.band('copper', FP, 15.25, 15.75, 0.55, { s: 0.25 });
  K.band('copper', FP, 15.75, GUT, 0.62, { s: 0.25, bottom: false });
  // dentils under the corona
  for (let i = 0; i < FP.length; i++) {
    const a = FP[i], b = FP[(i + 1) % FP.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
    const nx = tz, nz = -tx; // FP runs clockwise on screen (x east, z south) -> outward = (tz, -tx)
    for (let u = 0.3; u < L - 0.2; u += 0.4) {
      const x = a[0] + tx * u, z = a[1] + tz * u, p = [x - tx * 0.09 + nx * 0.1, z - tz * 0.09 + nz * 0.1], q = [x + tx * 0.09 + nx * 0.36, z + tz * 0.09 + nz * 0.36];
      K.box('copperD', Math.min(p[0], q[0]), 15.02, Math.min(p[1], q[1]), Math.max(p[0], q[0]), 15.24, Math.max(p[1], q[1]), { skip: ['top'] });
    }
  }
  // ---- roof: barrel clay-tile hip skirt, flat roof with light wells, fans, stacks, penthouse
  roofs(K, 'tileB', 'roof', BAR);
  for (const [x0, z0, x1, z1] of WELLS) {
    const R = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const wf = [face([x0, z0], [x1, z0], [0, 1], null), face([x1, z0], [x1, z1], [-1, 0], null), face([x1, z1], [x0, z1], [0, -1], null), face([x0, z1], [x0, z0], [1, 0], null)];
    for (const G of wf) { const n = Math.max(1, Math.floor(G.L / 3.1)); const ops = []; for (const u of ax(G.L, n, 3.1)) ops.push(bwin(u, A0, A1), bwin(u, B0, B1), bwin(u, T0, T1)); sec(K, G, 0, G.L, WT1, TOP, 'brick', ops); }
    K.cap('roof', R, WT1, 0.25);
    K.band('limep', R, TOP, TOP + 0.18, -0.05, { bottom: false });
  }
  // raised centre block (aerial: light membrane, north half higher) and the white mechanical penthouse (NE)
  K.prism('memb', [[73.5, 84], [91, 84], [91, 96.5], [73.5, 96.5]], TOP, TOP + 1.6, { s: 0.25 });
  K.prism('roof', [[73.5, 96.5], [91, 96.5], [91, 104], [73.5, 104]], TOP, TOP + 0.9, { s: 0.25 });
  K.prism('white', [[100, 70], [105.5, 70], [105.5, 75.5], [100, 75.5]], TOP, TOP + 2.6, { s: 0.5 });
  // white exhaust ductwork (aerial): runs 0.8 m wide, 0.6 m high
  const DUCTS = [[51.3, 66.5, 52.1, 110], [52, 109.0, 76, 109.8], [89, 109.0, 113, 109.8], [56, 66.8, 112.5, 67.6], [60, 77.3, 76, 78.1], [83, 70.6, 98, 71.4], [111.6, 67, 112.4, 104], [66, 84, 66.8, 88.5], [70, 84, 70.8, 88.5], [62, 84, 62.8, 88.5], [58, 84, 58.8, 88.5]];
  for (const [x0, z0, x1, z1] of DUCTS) K.box('white', x0, TOP, z0, x1, TOP + 0.6, z1, { skip: ['bottom'] });
  // clusters of 4 lab exhaust fans (aerial) besides the front pair of rows
  for (const [cx, cz] of [[68.3, 75.2], [73.8, 75.2], [80.6, 81.5], [96.4, 74.6]]) for (const dx of [-0.9, 0.9]) for (const dz of [-0.9, 0.9]) {
    const x = cx + dx, z = cz + dz;
    K.cyl('white', x, z, 0.36, TOP, TOP + 1.4, 10, { caps: false });
    K.cyl('metal', x, z, 0.46, TOP + 1.4, TOP + 2.1, 10, { caps: false });
    K.cyl('metal', x, z, 0.46, TOP + 2.1, TOP + 2.35, 10, { r1: 0.25 });
  }
  // lab exhaust stacks on the centre block: the middle pair are the two tall cowled stacks that show above the front
  // hip roof (fl-47537137301: ~1.6 m cowls on ~1.2 m stacks, tops ~6.5 m above the deck); the others are low fans
  for (const z of [104, 107, 110]) for (const x of [78.96, 81.06]) {
    K.box('metal', x - 0.75, TOP, z - 0.75, x + 0.75, TOP + 0.45, z + 0.75, { skip: ['bottom'] });
    if (z === 107) {
      K.cyl('white', x, z, 0.6, TOP + 0.45, TOP + 4.4, 14, { caps: false });
      K.cyl('white', x, z, 0.6, TOP + 4.4, TOP + 4.7, 14, { r1: 0.8, caps: false });
      K.cyl('white', x, z, 0.8, TOP + 4.7, TOP + 5.95, 14, { caps: false });
      K.cyl('metal', x, z, 0.82, TOP + 5.25, TOP + 5.35, 14, { caps: false });
      K.cyl('white', x, z, 0.8, TOP + 5.95, TOP + 6.45, 14, { r1: 0.32 });
      K.cyl('metal', x, z, 0.12, TOP + 6.45, TOP + 6.7, 6);
      continue;
    }
    K.cyl('white', x, z, 0.42, TOP + 0.45, TOP + 1.6, 12, { caps: false });
    K.cyl('metal', x, z, 0.56, TOP + 1.6, TOP + 2.3, 12, { caps: false });
    K.cyl('metal', x, z, 0.56, TOP + 2.3, TOP + 2.6, 12, { r1: 0.3 });
  }
  // white vent stubs round the inner ring, taller stacks on the wings
  const ring = offsetRing(FP, -RR - 0.6, true);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let u = 2.2; u < L - 1.5; u += 3.4) { const x = a[0] + ((b[0] - a[0]) * u) / L, z = a[1] + ((b[1] - a[1]) * u) / L; K.cyl('white', x, z, 0.17, TOP - 0.1, TOP + (i % 2 ? 1.5 : 1.9), 8); }
  }
  for (const [x, z] of [[60, 72], [66, 72], [98, 72], [104, 72], [52, 104], [112, 104], [70, 110], [93, 110], [76, 72], [88, 72], [56, 86], [108, 86]]) K.cyl('white', x, z, 0.24, TOP - 0.1, TOP + 2.8, 10);
  // ---- site
  site(K);
  return K;
}

// tile skirt from five abutting / overlapping tileBandRect pieces (no coplanar overlaps): the two north wings (open
// to the south), the recessed north centre (front slope only, valleys against the wings by the upper envelope),
// the south block (open to the north) and the projecting pavilion (valleys against the south slope); one deck
// polygon (FP offset in by RR - OH) with the two light wells cut out, cap rolls on the hips and the deck edge.
function roofs(K, mat, deckMat, barrel) {
  const B = K.b(mat), o = OH, R = RR, rolls = [];
  const band = (x0, z0, x1, z1, sloped) => rolls.push(...tileBandRect(B, { x0, z0, x1, z1, e: EAVE, s: RS, R, sloped, barrel }).hips);
  band(XW - o, ZN - o, XNW + o, ZM, { pz: false });
  band(XNE - o, ZN - o, XE + o, ZM, { pz: false });
  band(XNW + o - R, ZR - o, XNE - o + R, ZM, { nx: false, px: false, pz: false });
  band(XW - o, ZM, XE + o, ZS + o, { nz: false });
  band(XP0 - o, ZS + o - R - 0.01, XP1 + o, ZP + o, { nz: false });
  const d = R - o;
  const deck = [[XW + d, ZN + d], [XNW - d, ZN + d], [XNW - d, ZR + d], [XNE + d, ZR + d], [XNE + d, ZN + d], [XE - d, ZN + d], [XE - d, ZS - d], [XP1 - d, ZS - d], [XP1 - d, ZP - d], [XP0 + d, ZP - d], [XP0 + d, ZS - d], [XW + d, ZS - d]];
  fillHoles(K.b(deckMat), deck, WELLS.map(([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), TOP + 0.01, 0.25);
  if (!barrel) return;
  for (const [a, b] of rolls) capRoll(B, a, b, 0.13);
  for (let i = 0; i < deck.length; i++) { const a = deck[i], b = deck[(i + 1) % deck.length]; capRoll(B, [a[0], TOP, a[1]], [b[0], TOP, b[1]], 0.12); }
}

// flat roof with holes (ShapeGeometry), normal up; uv = world * s, or uvf(x, z)
function fillHoles(B, outer, holes, y, s, uvf = null) {
  const UV = uvf ?? ((x, z) => [x * s, z * s]);
  const sh = new Shape(outer.map(([x, z]) => ({ x, y: -z })));
  for (const h of holes) sh.holes.push(new Path(h.map(([x, z]) => ({ x, y: -z }))));
  const g = new ShapeGeometry(sh), p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(ix[i + k]), y, -p.getY(ix[i + k])]);
    const e1 = [v[1][0] - v[0][0], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][2] - v[0][2]], up = e1[1] * e2[0] - e1[0] * e2[1] > 0;
    const [a, b, c] = up ? v : [v[0], v[2], v[1]];
    B.tri(a, b, c, UV(a[0], a[2]), UV(b[0], b[2]), UV(c[0], c[2]));
  }
  g.dispose();
}
// sloped round bar (handrail) along z from (zA,yA) to (zB,yB) at x
function rail(K, mat, x, zA, yA, zB, yB, t = 0.05) {
  const B = K.b(mat), h = t / 2;
  const p = (dx, dy, z, y) => [x + dx, y + dy, z];
  for (const [d0, d1, n] of [[[-h, h], [h, h], [0, 1, 0]], [[h, h], [h, -h], [1, 0, 0]], [[h, -h], [-h, -h], [0, -1, 0]], [[-h, -h], [-h, h], [-1, 0, 0]]]) {
    qn(B, p(d0[0], d0[1], zA, yA), p(d1[0], d1[1], zA, yA), p(d1[0], d1[1], zB, yB), p(d0[0], d0[1], zB, yB), n);
  }
}

function site(K) {
  PAVED = trackPaving(K, ['paver', 'walk', 'pave']); // grass tufts stay off the paving
  // front landing, 12 steps, cheek walls
  K.box('limep', XC - CHEEK1, 0, ZP, XC + CHEEK1, LAND, LAND_Z, { s: 0.5, skip: ['bottom'] });
  K.steps('limep', [XC, STEP_Z], [0, -1], CHEEK0 * 2, 12, LAND / 12, (STEP_Z - LAND_Z) / 12);
  for (const s of [-1, 1]) {
    const x0 = XC + s * CHEEK0, x1 = XC + s * CHEEK1, xa = Math.min(x0, x1), xb = Math.max(x0, x1);
    K.box('lime', xa, 0, ZP, xb, 2.45, LAND_Z, { s: sOf('lime'), skip: ['bottom'] });
    K.box('lime', xa, 0, LAND_Z, xb, 1.75, 125.8, { s: sOf('lime'), skip: ['bottom'] });
    K.box('lime', xa, 0, 125.8, xb, 1.1, STEP_Z, { s: sOf('lime'), skip: ['bottom'] });
    for (const [z0, z1, h] of [[ZP, LAND_Z, 2.45], [LAND_Z, 125.8, 1.75], [125.8, STEP_Z, 1.1]]) K.box('limep', xa - 0.04, h, z0 - (z0 === ZP ? 0 : 0.04), xb + 0.04, h + 0.08, z1 + 0.04, { skip: ['bottom'] });
    // patina lanterns on the upper cheek blocks
    const lx = XC + s * 7.5;
    K.box('patina', lx - 0.22, 2.53, 122.98, lx + 0.22, 2.68, 123.42); K.cyl('patina', lx, 123.2, 0.16, 2.68, 2.85, 8, { r1: 0.1 });
    K.cyl('patina', lx, 123.2, 0.085, 2.85, 4.25, 8, { r1: 0.06 }); K.cyl('patina', lx, 123.2, 0.11, 4.0, 4.07, 8);
    K.cyl('patina', lx, 123.2, 0.08, 4.25, 4.42, 8, { r1: 0.2 });
    K.cyl('light', lx, 123.2, 0.2, 4.42, 5.02, 6, { r1: 0.25 });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; K.box('patina', lx + Math.cos(a) * 0.23 - 0.018, 4.42, 123.2 + Math.sin(a) * 0.23 - 0.018, lx + Math.cos(a) * 0.23 + 0.018, 5.02, 123.2 + Math.sin(a) * 0.23 + 0.018); }
    K.cyl('patina', lx, 123.2, 0.31, 5.02, 5.1, 8); K.cyl('patina', lx, 123.2, 0.29, 5.1, 5.38, 8, { r1: 0.05 });
    K.cyl('patina', lx, 123.2, 0.035, 5.38, 5.6, 6, { r1: 0.01 });
  }
  for (const dx of [-5.6, -1.85, 1.85, 5.6]) {
    const x = XC + dx;
    rail(K, 'metal', x, STEP_Z - 0.2, 0.95, LAND_Z, LAND + 0.95); rail(K, 'metal', x, LAND_Z, LAND + 0.95, LAND_Z - 0.6, LAND + 0.95);
    for (const [z, y] of [[STEP_Z - 0.2, 0.0333], [125.8, 1.0], [LAND_Z + 0.1, LAND]]) K.cyl('metal', x, z, 0.025, y, y + 0.95, 6, { caps: false });
  }
  // raised lawn planters with limestone curbs, mulch beds and roses along the walls
  for (const R of [W_PLANTER, E_PLANTER]) {
    K.parapet('lime', R, 0, PLANTER_TOP - 0.07, 0.35, { coping: 'limep', copOut: 0.04, copH: 0.07 });
    K.cap('lawn', offsetRing(R, -0.35), LAWN_Y, 0.25);
  }
  for (const [x0, x1] of [[XW + 0.35, XP0 - 0.1], [XP1 + 0.1, XE - 0.35]]) {
    K.box('mulch', x0, LAWN_Y, ZS, x1, LAWN_Y + 0.03, ZS + 1.3, { skip: ['bottom'] });
    bushRow(K, 'rose', x0 + 0.5, x1 - 0.5, ZS + 0.7, LAWN_Y, { pitch: 1.4, rx: 0.6, h: 0.75, seed: Math.round(x0) });
  }
  for (const s of [-1, 1]) {
    K.box('mulch', s < 0 ? XP0 + 0.1 : XC + CHEEK1 + 0.55, LAWN_Y, ZP, s < 0 ? XC - CHEEK1 - 0.55 : XP1 - 0.1, LAWN_Y + 0.03, ZP + 1.6, { skip: ['bottom'] });
    // dense clipped mounds flanking the stair (front photo), front row lower along the planter coping
    bushRow(K, 'shrub', Math.min(XC + s * 9.0, XC + s * 13.6), Math.max(XC + s * 9.0, XC + s * 13.6), ZP + 0.75, LAWN_Y, { pitch: 1.15, rx: 0.75, h: 1.05, seed: 5 + s });
    bushRow(K, 'shrub', Math.min(XC + s * 9.4, XC + s * 13.2), Math.max(XC + s * 9.4, XC + s * 13.2), ZP + 1.7, LAWN_Y, { pitch: 1.3, rx: 0.6, h: 0.7, seed: 9 + s });
  }
  // paver court (concentric rings) between the planters out to the clear edge, running-bond walk band along z 133-137
  const court = [[XC - PL_X, STEP_Z], [XC + PL_X, STEP_Z], ...plArc(1), [XC + 16, PL_Z], [XC + 16, 137.0], [XC - 16, 137.0], [XC - 16, PL_Z], ...plArc(-1).reverse()];
  fillHoles(K.b('court'), court, [], 0.05, 0, (x, z) => [(x - RING_C[0]) / RING_S + 0.5, 0.5 - (z - RING_C[1]) / RING_S]);
  K.box('paver', XW - 3, 0, PL_Z, XC - 16, 0.05, 137.0, { s: 0.25, skip: ['bottom'] });
  K.box('paver', XC + 16, 0, PL_Z, XE + 1.2, 0.05, 137.0, { s: 0.25, skip: ['bottom'] });
  // limestone sign pillars at the front corners of the court
  for (const x of [XC - 15.2, XC + 15.2]) { K.cyl('limep', x, PIL_Z, 0.3, 0, 1.55, 14); K.cyl('limep', x, PIL_Z, 0.34, 1.55, 1.65, 14); K.box('black', x - 0.2, 1.05, PIL_Z + 0.29, x + 0.2, 1.4, PIL_Z + 0.33); }
  // west hedge with gaps at the two doors
  const gaps = [ZN + 3.0 + 3.1 * 7, ZN + 3.0 + 3.1 * 15];
  let z0 = ZN + 1.2;
  for (const g of [...gaps, ZS - 2.4 + 2.2]) {
    const z1 = g - 2.2;
    if (z1 - z0 > 1) hedge(K, 'shrub', XW - 1.7, z0, XW - 0.25, z1, 0, 0.95, 0.18);
    z0 = g + 2.2;
  }
}

// ------------------------------------------------------------------------------------------------ far kit
function farKit(M) {
  const K = new Kit(M), B = K.b('far'), F = faces();
  for (const G of Object.values(F)) {
    const u0 = G.mapU(0) / 80, u1 = G.mapU(G.L) / 80, a = G.P2(0), b = G.P2(G.L), y0 = -1.2, y1 = GUT;
    B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[u0, farV(G.row, y0)], [u1, farV(G.row, y0)], [u1, farV(G.row, y1)], [u0, farV(G.row, y1)]]);
  }
  K.band('copper', FP, 15.25, GUT, 0.6, { s: 0.25, top: false });
  roofs(K, 'tileF', 'roof', null);
  K.box('limep', XC - CHEEK1, 0, ZP, XC + CHEEK1, LAND, STEP_Z, { skip: ['bottom'] });
  K.box('memb', 73.5, TOP, 84, 91, TOP + 1.6, 104, { skip: ['bottom'] });
  for (const z of [104, 107, 110]) for (const x of [78.96, 81.06]) K.cyl('metal', x, z, 0.5, TOP, TOP + 3.3, 6);
  return K;
}
function farMats(M) {
  const Std = M.brick.constructor;
  return { ...M, far: hasDOM ? new Std({ map: farAtlas(), roughness: 0.9, side: 2 }) : flat(0x76574a) };
}

// ------------------------------------------------------------------------------------------------ props, solids, floor
function inst(proto, items) {
  const out = [], Q = new Quaternion(), E = new Euler(), Mx = new Matrix4(), P = new Vector3(), S = new Vector3();
  if (!items.length) return out;
  for (const [key, geos] of Object.entries(proto)) {
    const geo = mergeGeometries(geos.map((g) => { const c = g.index ? g.toNonIndexed() : g.clone(); for (const a of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(a)) c.deleteAttribute(a); if (!c.attributes.uv) c.setAttribute('uv', new Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2)); return c; }));
    const m = new InstancedMesh(geo, MATS[key](), items.length); m.castShadow = m.receiveShadow = true; m.name = ID + ':' + key;
    items.forEach((it, i) => { E.set(0, it.yaw || 0, 0); Q.setFromEuler(E); Mx.compose(P.set(it.x, it.y ?? 0, it.z), Q, S.setScalar(it.s || 1)); m.setMatrixAt(i, Mx); if (key === 'tint') m.setColorAt(i, it.color || new Color(0x884422)); });
    m.instanceMatrix.needsUpdate = true; out.push(m);
  }
  return out;
}
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// the lazy interior (Leighty Commons + Room 200) behind the centre door: local frame origin [XC, ZP], yaw pi (local x = world
// west, local z = world north), y from the landing. IX0..IX1 / IZ0..ZP: the world rectangle the shell solid leaves open.
const IX0 = XC - 11.3, IX1 = XC + 11.3, IZ0 = ZP - 31.3, IZH = ZP - WTI.NZ1;
function solids() {
  // the shell split round the interior: west and east blocks, the north middle, the basement under the landing-level floor,
  // the front wall's jambs and lintel at the centre door, the upper floors over the commons and the hall (projectile proxies)
  const S = [
    { poly: [[XW, ZN], [XNW, ZN], [XNW, ZR], [IX0, ZR], [IX0, ZP], [XP0, ZP], [XP0, ZS], [XW, ZS]], baseY: 0, topY: TOP, surface: 'concrete' },
    { poly: [[IX1, ZR], [XNE, ZR], [XNE, ZN], [XE, ZN], [XE, ZS], [XP1, ZS], [XP1, ZP], [IX1, ZP]], baseY: 0, topY: TOP, surface: 'concrete' },
    { poly: rect(IX0, ZR, IX1, IZ0), baseY: 0, topY: TOP, surface: 'concrete' },
    { poly: rect(IX0, IZ0, IX1, ZP), baseY: 0, topY: LAND, surface: 'concrete' },
    { poly: rect(IX0, ZP - 0.35, XC - WTI.DOOR_HW, ZP), baseY: LAND, topY: TOP, surface: 'concrete' },
    { poly: rect(XC + WTI.DOOR_HW, ZP - 0.35, IX1, ZP), baseY: LAND, topY: TOP, surface: 'concrete' },
    { poly: rect(XC - WTI.DOOR_HW, ZP - 0.35, XC + WTI.DOOR_HW, ZP), baseY: LAND + WTI.DOOR_TOP, topY: TOP, surface: 'concrete', noNav: true },
    { poly: rect(IX0, IZH, IX1, ZP - 0.35), baseY: LAND + WTI.CC, topY: TOP, surface: 'concrete', proxyFrom: 0, noNav: true },
    { poly: rect(IX0, IZ0, IX1, IZH), baseY: LAND + WTI.HC, topY: TOP, surface: 'concrete', proxyFrom: 0, noNav: true },
  ];
  for (const R of [W_PLANTER, E_PLANTER]) S.push({ poly: R, baseY: 0, topY: PLANTER_TOP, surface: 'concrete' });
  for (const s of [-1, 1]) { const xa = Math.min(XC + s * CHEEK0, XC + s * CHEEK1), xb = Math.max(XC + s * CHEEK0, XC + s * CHEEK1); S.push({ poly: rect(xa, ZP, xb, STEP_Z), baseY: 0, topY: 2.45, surface: 'concrete' }); }
  for (const x of [XC - 15.2, XC + 15.2]) S.push({ poly: rect(x - 0.32, PIL_Z - 0.3, x + 0.32, PIL_Z + 0.3), baseY: 0, topY: 1.65, surface: 'concrete' });
  return S;
}
function boxes() {
  const B = [{ min: [XC - CHEEK0, 0, ZP], max: [XC + CHEEK0, LAND, LAND_Z], surface: 'concrete', noNav: true }];
  for (let i = 0; i < 12; i++) B.push({ min: [XC - CHEEK0, 0, LAND_Z + (11 - i) * 0.3], max: [XC + CHEEK0, (i + 1) * (LAND / 12), LAND_Z + (12 - i) * 0.3], surface: 'concrete' });
  return B;
}
function floor(x, z) {
  if (Math.abs(x - XC) < CHEEK0 && z >= ZP - 0.05 && z <= LAND_Z) return LAND;
  if (Math.abs(x - XC) < CHEEK0 && z > LAND_Z && z <= STEP_Z) return Math.ceil((STEP_Z - z) / 0.3 - 1e-6) * (LAND / 12);
  return undefined;
}

// interior colliders, lights and nav from a dry pass of the plan; the geometry is built lazily near the door
function interiorParts() {
  const frame = { origin: [XC, ZP], yaw: Math.PI, baseY: LAND, name: 'wetherill-interior' };
  const DK = createInterior({ ...frame, dry: true });
  runPlan(wetherillPlan(DK, true));
  const dk = DK.finish();
  const IM = wetherillInteriorMats();
  let building = null;
  const buildInterior = () => (building ??= (async () => {
    const IK = createInterior({ ...frame, meshOnly: true, materials: IM });
    await runPlan(wetherillPlan(IK, false), 6);
    const { tris } = IK.finish();
    IK.group.userData.tris = tris;
    IK.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); // no sun shadow inside (the shells cast none)
    return { group: IK.group };
  })());
  const W = (x, z) => DK.toW(x, z);
  const interior = { anchor: W(0, 15), radius: 120, show: 25, see: 60, entrances: [[...W(0, 1.0), LAND + 1.2]], warm: IM, build: buildInterior };
  // camera containment (world-aligned: yaw pi) and haze: the commons and the hall
  const interiorBoxes = [
    { min: [XC - WTI.X, LAND - 0.3, ZP - WTI.NZ0], max: [XC + WTI.X, LAND + WTI.CC, ZP - WTI.FZ] },
    { min: [XC - WTI.X, LAND - 0.3, ZP - WTI.HZ1], max: [XC + WTI.X, LAND + WTI.HC, ZP - WTI.NZ1] },
    ...dk.interiorBoxes,
  ];
  const hazeBoxes = [
    { c: [XC, LAND + WTI.CC / 2, ZP - (WTI.FZ + WTI.NZ0) / 2], h: [WTI.X, WTI.CC / 2, (WTI.NZ0 - WTI.FZ) / 2], yaw: Math.PI },
    { c: [XC, LAND + WTI.HC / 2, ZP - (WTI.NZ1 + WTI.HZ1) / 2], h: [WTI.X, WTI.HC / 2, (WTI.HZ1 - WTI.NZ1) / 2], yaw: Math.PI },
  ];
  const navOpen = [...dk.navOpen, [XC, ZP + 1.8, XC, ZP - 2.5, 1.4]];
  return { solids: dk.solids, boxes: dk.boxes, lights: dk.lights, interiorBoxes, hazeBoxes, navOpen, interior };
}

export async function build(G = {}, zone) {
  void zone; REC = []; ACS.length = 0; seed = 7;
  const IP = interiorParts();
  const M = mats();
  const nearK = nearKit(M), farK = farKit(farMats(M));
  packPlain(nearK, farK, /lawn|mulch|paver|court|walk|carve/);
  const near = nearK.group(ID + '-near'), far = farK.group(ID + '-far');
  for (const m of near.children) { m.receiveShadow = true; m.castShadow = !/lawn|mulch|paver|court|walk|carve/.test(m.name); }
  // furniture
  const lamps = [50, 63, 101, 114].map((x) => ({ x, z: 135.9 }));
  const benches = [XC - 13.2, XC + 13.2, 54, 61, 103, 110].map((x) => ({ x, z: PL_Z + 0.65, yaw: 0 }));
  const bins = [{ x: XC - 7.6, z: 128.2 }, { x: XC + 7.6, z: 128.2 }];
  const racks = []; for (let z = 87.6; z <= 92.2; z += 0.9) racks.push({ x: XW - 4.6, z, yaw: Math.PI / 2 });
  for (const m of [...inst(PROTO.lamp, lamps), ...inst(PROTO.bench, benches), ...inst(PROTO.bin, bins), ...inst(PROTO.rack, racks)]) near.add(m);
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const TREES = [[58, 135.5, 'linden', 1.15], [106, 135.5, 'linden', 1.15], [39.5, 66, 'linden', 1.0], [39.5, 99, 'linden', 1.0], [39.5, 121, 'linden', 0.55]];
  const walkPts = TREES.map(([x, z, sp, scale]) => ({ x, z, y: 0, sp, scale }));
  const trees = buildWalkTrees({ trees: walkPts });
  // the east linden, seen from the plaza against the noon sun, had a near-black shaded half (see lib/alt-academic-core-leaflift.js)
  liftLeaves(trees);
  group.add(trees);
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.position.set(C[0], 0, C[1]);
  pump.onBeforeRender = (r, sc, camera) => { if (camera.isPerspectiveCamera) trees.update?.(camera); };
  group.add(pump);
  let instTris = 0, instDraws = 0;
  for (const m of near.children) if (m.isInstancedMesh) { instDraws++; const g = m.geometry; instTris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * m.count; }
  const stats = { tris: near.userData.tris + instTris, draws: near.userData.draws + instDraws, trisFar: far.userData.tris, drawsFar: far.userData.draws, trees: TREES.length };
  group.userData.stats = stats;
  return {
    id: ID,
    replaces: ['way/117146489'],
    footprints: [FP],
    clear: [[[38, 55.5], [121.6, 55.5], [121.6, 137.0], [38, 137.0]]],
    group,
    noGrass: PAVED,
    solids: [...solids(), ...IP.solids, ...walkTreeSolids(walkPts)], // trunk colliders appended
    boxes: [...boxes(), ...IP.boxes],
    floor,
    interiorBoxes: IP.interiorBoxes, hazeBoxes: IP.hazeBoxes, lights: IP.lights, navOpen: IP.navOpen, interior: IP.interior, interiorFog: 0.1,
    view: { x: 81.9, z: 160, yaw: 0 },
    stats,
    update() {},
  };
}
