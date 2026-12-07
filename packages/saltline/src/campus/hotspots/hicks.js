// Hicks Undergraduate Library (OSM way/158307900, 1982), centre (119, 312). academic-core team (H7 exterior, H8 interior).
// The library is underground; what shows above grade (reference/alt/hicks, notes.md):
//  - a low square pavilion of dark purple-brown modular brick (x 106.6..132.2, z 299.5..312.8, wall top 4.75 m, thin light metal coping,
//    white membrane roof with a grey penthouse unit), carried on four sloped brick "ramps" that wrap the corners (hips at the corners,
//    vertical cheeks at the openings, courses running down the slope), a recessed horizontal slot over each long arm, a soldier course
//    over every slot and opening, and light control joints at the slot / opening ends;
//  - one opening per face between the arms: S main entrance (6-leaf bronze storefront under a soffit, recessed 1.4 m), E double door +
//    4-bay window wall over a brick knee wall, W 4-bay windows + single door + decal sidelight, N 12-bay window wall;
//  - south of the pavilion lawn, the sunken garden that lights the reading rooms (re-surveyed from the Esri ortho and the State St
//    Street View: x 72.5..129.5, z 331.4..342): a glazed lit curtain wall on its north side, a planted terrace at -1.5 m on the west,
//    a -4.2 m court with brick planters, trees, benches and ivy-covered walls, a semicircular overlook notch on State St, a small east
//    well; brick parapets with light caps and brown 3-rail pipe railings all round; a shrub bed on the lawn just north of it.
// Interior (H8, reference/hifi-v2/interiors/stewart-hicks/layout-spec.md, Hicks part; reference/alt/hicks/interior; re-laid 7 Dec
// from the official floor 1 and G plans, which stay out of the repo): the pavilion is the entrance lobby (S storefront into a glass
// vestibule, E double door into a side vestibule, a corridor round two stair wells and two side voids over light wells), twin
// U-stairs drop 4.25 m through a landing to the stair hall, whose door row opens onto the underground reading court
// (x 76..140, z 308.1..331.4, floor B-4.2, with a north bay of stacks and four group rooms behind it): oak floor, concrete columns
// with leaning oak V-fins on the 7.92 m grid, linear LED strips, grey high-backed booth pods with mustard armchairs, angled study
// counters, two glass group rooms on the east, the lit curtain wall onto the sunken garden (the south lightwell). No tunnel to Stewart.
// Terrain: the module is terrainAware. It lifts itself like the loader did (B = footprintBaseY(CLEAR), flatten the site), then digs a
// HIDDEN sink (terrain.js flattenPoly opts.hidden) under the hall: physics heightAt drops to B-4.45 there while the rendered ground
// stays at grade, and the lawn is walkable on roof-slab boxes at B. The ground is cut away (opts.holes) over the stair void, the
// sunken garden and the east well. Flat terrain (no sink possible): the old depth-lid trick hides the ground over the garden.
import { packPlain } from './lib/alt-academic-core-pack.js';
import { Group, Mesh, MeshBasicMaterial, BoxGeometry, DoubleSide, Color } from 'three';
import {
  Kit, Buf, T, flat, parallaxGlass, lodRoot, cv, ctex, hasDOM, shrubCluster, offsetRing, fillPoly, inPoly, clearGlass,
} from './lib/g3-southwest-kit.js';
import { createInterior, runPlan } from './lib/interior-kit.js';
import { std } from './lib/common.js';
import { buildWalkTrees } from '../env/trees.js';
import { coniferSolids, conifers, walkTreeSolids } from './lib/alt-academic-core-conifer.js';
import { liftMaterial } from './lib/alt-academic-core-leaflift.js';
import { walkNoGrass } from './lib/alt-academic-core-nograss.js';
import { addLampLights } from '../hifi/night.js';

const ID = 'hicks', C = [119, 312], FAR = 250;
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const ell = (cx, cz, rx, rz, n = 16) => Array.from({ length: n }, (_, i) => [cx + rx * Math.cos((i / n) * 6.2832), cz + rz * Math.sin((i / n) * 6.2832)]);
const arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });

const FP = [[103.8, 296.8], [103.8, 300.9], [106.6, 300.9], [106.6, 305.4], [106.6, 306.7], [106.6, 308.1], [103.9, 308.1], [104.0, 315.5], [114.1, 315.5], [115.7, 315.4], [115.7, 312.8], [117.4, 312.8], [121.1, 312.8], [122.9, 312.8], [122.9, 315.4], [124.6, 315.4], [135.0, 315.4], [135.0, 307.6], [132.2, 307.6], [132.2, 306.3], [132.2, 305.2], [132.2, 300.7], [134.8, 300.7], [134.8, 296.6], [128.0, 296.6], [128.0, 299.4], [110.8, 299.5], [110.8, 296.7]];
const X0 = 106.6, X1 = 132.2, Z0 = 299.5, Z1 = 312.8;
const LAMP_XZ = [[100.5, 315.3], [139.6, 314.6], [100.2, 298.4], [139, 297.6], [96, 323.6], [128, 323.6]];
let lampsAdded = false;
const H = 4.75, COP = 4.88, YO = 2.45, ST = 2.45, RY = 1.95, RT = 0.03, BR = 1.7067, SH = 0.213; // wall top, coping, opening head, slot top, ramp top / toe, brick tile, soldier
const PAV = rect(X0, Z0, X1, Z1);
// faces pre-oriented so that the outward normal is n = (-tz, tx) (Kit.wall never swaps); u runs from a. D = ramp depth.
const FACES = [
  { k: 'S', a: [X0, Z1], b: [X1, Z1], D: 2.65, arms: [[0, 9.1], [16.3, 25.6]], op: [9.1, 16.3], rec: 1.4, slots: [[2.2, 7.6], [18.0, 23.4]] },
  { k: 'E', a: [X1, Z1], b: [X1, Z0], D: 2.7, arms: [[0, 5.2], [12.1, 13.3]], op: [5.2, 12.1], rec: 0.5, slots: [[1.3, 4.4]] },
  { k: 'N', a: [X1, Z0], b: [X0, Z0], D: 2.8, arms: [[0, 4.2], [21.4, 25.6]], op: [4.2, 21.4], rec: 0.6, slots: [[1.0, 3.4], [22.2, 24.6]] },
  { k: 'W', a: [X0, Z0], b: [X0, Z1], D: 2.8, arms: [[0, 1.4], [8.6, 13.3]], op: [1.4, 8.6], rec: 0.5, slots: [[9.4, 12.4]] },
].map((f) => { const dx = f.b[0] - f.a[0], dz = f.b[1] - f.a[1], L = Math.hypot(dx, dz), t = [dx / L, dz / L]; return { ...f, L, t, n: [-t[1], t[0]] }; });
const P = (f, u, y, d = 0) => [f.a[0] + f.t[0] * u + f.n[0] * d, y, f.a[1] + f.t[1] * u + f.n[1] * d];
const P2 = (f, u, d = 0) => [f.a[0] + f.t[0] * u + f.n[0] * d, f.a[1] + f.t[1] * u + f.n[1] * d];

// sunken garden (Esri ortho, ortho features ~1.6 m north of OSM corrected): west terrace at -1.5, court at -4.2, overlook notch on State St
const YF = -4.2, YT = -1.5, PH = 0.45, CAPY = 0.53, RAILY = 1.4, LIDY = 0.12;
const NOTCH = { x: 115.4, z: 342, r: 5.75 };
const NARC = arc(NOTCH.x, NOTCH.z, NOTCH.r, 0, -Math.PI, 14);
const GP = [[72.5, 331.4], [101, 331.4], [129.5, 331.4], [129.5, 342], ...NARC, [72.5, 342], [72.5, 335.6]];
const MID = [[101, 331.4], [129.5, 331.4], [129.5, 342], ...NARC, [101, 342]];
const SWL = rect(130.3, 331.6, 138.8, 333.8);
const CLEAR = rect(70, 293.2, 147, 343.6);

// OSM ground: lawns (landuse=grass) and walks (footways), local metres; north of z 293 belongs to Stewart Center
const LAWNS = [
  [[103.9, 308.1], [99.2, 308], [96.8, 309.2], [95.3, 311.2], [94.8, 313.6], [94.9, 316.2], [95.8, 318.4], [97.6, 320], [100.1, 320.6], [109.4, 320.6], [111.4, 319.3], [113.2, 317.5], [114.1, 316.2], [114.1, 315.5], [104, 315.5]],
  [[106.6, 305.4], [106.6, 300.9], [103.8, 300.9], [103.8, 296.8], [110.8, 296.7], [110.8, 299.5], [128, 299.4], [128, 296.6], [134.8, 296.6], [134.8, 300.7], [132.2, 300.7], [132.2, 305.2], [140.4, 305.2], [142.5, 304.3], [144, 302], [144, 298.3], [142.4, 296.6], [140.4, 295.5], [98.9, 295.9], [96.6, 296.6], [95.3, 298.2], [94.6, 300.3], [95, 302.5], [96.7, 304.7], [99, 305.4]],
  [[124.6, 315.4], [124.7, 316.4], [125.7, 317.7], [127.9, 319.4], [130, 320.3], [139.3, 320.4], [141.4, 319.4], [143.3, 317.4], [144.1, 314.4], [143.7, 311.2], [141.8, 308.6], [139.5, 307.7], [135, 307.6], [135, 315.4]],
  [[91.5, 316.7], [92.4, 315.7], [92.4, 313.6], [90.8, 308.1], [88.5, 304.4], [85.3, 301.1], [81.5, 298.8], [76.9, 297.6], [69.5, 297.1], [68.4, 297.8], [67.7, 298.8], [68, 299.8], [90.2, 316.7]],
  // lawn round the sunken garden, leaving the ground holes over the garden and the east well open
  rect(69.5, 323.0, 147.5, 331.05), rect(69.5, 331.05, 72.15, 344.1), rect(129.85, 331.05, 147.5, 331.25), rect(139.15, 331.25, 147.5, 334.15),
  rect(129.85, 334.15, 147.5, 344.1), rect(72.15, 342.35, 129.85, 344.1),
];
const WALKS = [ // [width, points]; clipped to the hotspot clear area
  [3.0, [[145.5, 296.4], [145.3, 306.4], [145.3, 317], [144.3, 319.4], [142.4, 321.6], [127, 321.6], [112.1, 321.7], [98.1, 321.9], [93.6, 320.5], [89.7, 317.8], [62, 297.1]]],
  [3.0, [[158, 304.9], [157.9, 297.1], [157, 296.4], [154.2, 296.4], [145.5, 296.4], [142.1, 294.4]]],
  [3.0, [[93, 295.5], [86.1, 295.3], [55, 295.4]]],
  [2.4, [[132.9, 306.3], [145.3, 306.4], [155.8, 306.3]]],
  [2.4, [[93.6, 320.5], [93.7, 306.6], [86.1, 295.3]]], [2.0, [[93.7, 306.6], [105.9, 306.7]]],
  [2.0, [[127, 321.6], [123.1, 316.7], [115.5, 316.7], [112.1, 321.7]]],
  [2.6, [[142.2, 346.5], [142.4, 321.6]]],
];
const PAVED = [
  [[93, 293.0], [142.1, 293.0], [142.1, 295.9], [140.6, 295.6], [95.6, 295.8], [93, 297.0]], // walk between Stewart and Hicks (south half)
  [[115.7, 312.8], [122.9, 312.8], [122.9, 315.4], [124.6, 315.4], [124.7, 316.4], [125.7, 317.7], [113.2, 317.6], [114.1, 316.2], [114.1, 315.5], [115.7, 315.4]], // S apron
  [[132.2, 300.7], [134.8, 300.7], [134.8, 298.4], [139.5, 297.6], [142.6, 298.6], [143.8, 301], [143.8, 305.6], [132.2, 305.6]], // E patio (ortho)
];
const GARDEN = [[115.5, 318.3], [115.1, 319.3], [115.6, 320.1], [116.4, 320.5], [122.3, 320.3], [123.1, 319.8], [123.3, 318.9], [122.9, 318], [122, 317.7], [116.3, 317.9]];

// ---------------------------------------------------------------------------------------------------------------------------------
// textures and materials
const rnd = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
function ivyTex() {
  const c = cv(256, 256), g = c.getContext('2d'), r = rnd(11);
  g.fillStyle = '#25391c'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) { g.fillStyle = ['#3d6a2c', '#2f5524', '#4c7a34', '#1d3317', '#5a8a3e'][(r() * 5) | 0]; const x = r() * 256, y = r() * 256, w = 3 + r() * 5; g.beginPath(); g.ellipse(x, y, w, w * 0.8, r() * 6.28, 0, 6.28); g.fill(); }
  return ctex(c);
}
function gcoverTex() { // pachysandra / euonymus groundcover seen from above
  const c = cv(256, 256), g = c.getContext('2d'), r = rnd(23);
  g.fillStyle = '#2b3d20'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { g.fillStyle = ['#3e5a2a', '#4a6a30', '#2f4622', '#56763a', '#3a2c20'][(r() * 5) | 0]; const x = r() * 256, y = r() * 256, w = 2 + r() * 4; g.beginPath(); g.ellipse(x, y, w, w * 0.6, r() * 6.28, 0, 6.28); g.fill(); }
  return ctex(c);
}
function decalTex() { // door decal: gold Purdue mark + "Hicks Undergraduate Library" in white
  const c = cv(512, 160), g = c.getContext('2d');
  g.clearRect(0, 0, 512, 160);
  g.fillStyle = '#cfb991'; g.beginPath(); g.moveTo(18, 30); g.lineTo(62, 30); g.lineTo(50, 78); g.lineTo(30, 78); g.closePath(); g.fill();
  g.fillStyle = '#ffffff'; g.font = '600 36px Helvetica, Arial, sans-serif'; g.textBaseline = 'top';
  g.fillText('Hicks', 80, 14); g.fillText('Undergraduate', 80, 58); g.fillText('Library', 80, 102);
  const t = ctex(c); t.wrapS = t.wrapT = 1001; return t;
}
function farAtlas() { // 4 rows (S, E, N, W): u 0..L x y 0..COP of each face
  const c = cv(1024, 1024), g = c.getContext('2d'), r = rnd(5);
  FACES.forEach((f, row) => {
    const sx = 1024 / f.L, sy = 256 / COP, X = (u) => u * sx, Y = (y) => row * 256 + (COP - y) * sy;
    g.fillStyle = '#6c4c44'; g.fillRect(0, row * 256, 1024, 256);
    for (let i = 0; i < 1600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(30,18,20,0.18)' : 'rgba(120,80,70,0.16)'; g.fillRect(r() * 1024, row * 256 + r() * 256, 6, 2); }
    g.fillStyle = '#aaa398'; g.fillRect(0, Y(COP), 1024, (COP - H) * sy + 1);
    g.fillStyle = '#4a332e'; g.fillRect(X(f.op[0]), Y(YO + SH), X(f.op[1]) - X(f.op[0]), SH * sy);
    for (const [s0, s1] of f.slots) { g.fillRect(X(s0), Y(ST + SH), X(s1) - X(s0), SH * sy); g.fillStyle = '#21181a'; g.fillRect(X(s0), Y(ST), X(s1) - X(s0), (ST - RY) * sy); g.fillStyle = '#4a332e'; }
    const og = g.createLinearGradient(0, Y(YO), 0, Y(0)); og.addColorStop(0, '#1b2026'); og.addColorStop(1, '#2c343c');
    g.fillStyle = og; g.fillRect(X(f.op[0]), Y(YO), X(f.op[1]) - X(f.op[0]), YO * sy);
    g.fillStyle = '#3b3026'; const n = Math.max(2, Math.round((f.op[1] - f.op[0]) / 1.2));
    for (let k = 0; k <= n; k++) g.fillRect(X(f.op[0] + ((f.op[1] - f.op[0]) * k) / n) - 1.5, Y(YO), 3, YO * sy);
    g.fillStyle = '#c0b8ac'; for (const u of [f.op[0], f.op[1], ...f.slots.flat()]) g.fillRect(X(u) - 1, Y(H), 2, (H - ST - SH) * sy);
  });
  return ctex(c);
}
function farGardenTex() { // plan of the sunken garden, x 72.5..139 -> 0..1024, z 342 (top) .. 331.4 (bottom)
  const c = cv(1024, 256), g = c.getContext('2d'), r = rnd(9), X = (x) => ((x - 72.5) / 66.5) * 1024, Y = (z) => ((342 - z) / 10.6) * 256;
  const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.closePath(); g.fill(); };
  g.fillStyle = '#26331d'; g.fillRect(0, 0, 1024, 256);
  poly(rect(72.5, 331.4, 101, 335.6), '#3c5028');
  poly(rect(72.5, 335.6, 101, 337.0), '#6a665e');
  poly(MID, '#625e57'); poly(rect(101.8, 336.2, 107.8, 341.4), '#2c3c22'); poly(rect(122.8, 336.0, 128.8, 341.4), '#2c3c22');
  poly(SWL, '#5c5850'); poly(rect(101, 331.4, 129.5, 332.2), '#3a3530');
  for (let i = 0; i < 70; i++) { const x = 73 + r() * 65, z = 332 + r() * 9.5; g.fillStyle = r() < 0.5 ? 'rgba(40,62,28,0.85)' : 'rgba(58,82,38,0.8)'; g.beginPath(); g.arc(X(x), Y(z), 6 + r() * 12, 0, 6.28); g.fill(); }
  return ctex(c);
}

function mats() {
  const rep = (m, sx, sy = sx) => { for (const k of ['map', 'normalMap']) if (m[k]) m[k].repeat.set(sx, sy); return m; };
  const tx = (url, s, o = {}) => { const m = flat(o.color ?? 0xffffff, { roughness: o.r ?? 0.95, extra: o.extra }); m.map = T(url); m.map.repeat.set(s, s); return m; };
  const brick = new (flat(0xffffff).constructor)({ side: DoubleSide, map: T('hifi/hicks/brick-col.jpg'), normalMap: T('hifi/hicks/brick-nrm.jpg', false), roughness: 0.92, color: new Color(0xf2ece8) });
  brick.normalScale.set(0.9, 0.9); rep(brick, 1 / BR);
  const soldier = new (flat(0xffffff).constructor)({ side: DoubleSide, map: T('hifi/hicks/soldier-col.jpg'), roughness: 0.92, color: new Color(0xf2ece8), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  rep(soldier, 1 / BR, 1 / SH);
  // the pavilion is mostly seen on its shaded faces: lift the indirect light so the brick reads mid purple-brown, not near-black
  brick.color.set(0xffdcc6); soldier.color.set(0xffdcc6); // warm toward the photos' brown-red
  liftMaterial(brick, { gain: 2.0, through: 0 }); liftMaterial(soldier, { gain: 2.0, through: 0 });
  const off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const canvasMat = (fn, o = {}) => { const m = flat(o.color ?? 0xffffff, { roughness: o.r ?? 0.95, extra: o.extra }); if (hasDOM) m.map = fn(); return m; };
  const ivy = canvasMat(ivyTex, { extra: off }); if (ivy.map) ivy.map.repeat.set(1 / 2.5, 1 / 2.5);
  const gcover = canvasMat(gcoverTex); if (gcover.map) gcover.map.repeat.set(1 / 2.2, 1 / 2.2);
  const decal = canvasMat(decalTex, { r: 0.4, extra: { alphaTest: 0.5, ...off } });
  const farA = canvasMat(farAtlas, { r: 0.9 }), farG = canvasMat(farGardenTex, { r: 1 });
  if (farG.map) { farG.map.repeat.set(1 / 66.5, 1 / 10.6); farG.map.offset.set(-72.5 / 66.5, -331.4 / 10.6); }
  return {
    brick, soldier,
    joint: flat(0xa8a298, { roughness: 0.8, extra: off }),
    coping: flat(0xaaa396, { roughness: 0.5, metalness: 0.35 }),
    roof: flat(0xdcdbd4, { roughness: 0.9 }),
    mech: flat(0xbdbcb6, { roughness: 0.6, metalness: 0.3 }),
    soffit: liftMaterial(flat(0xe2ddd2, { roughness: 0.85 }), { gain: 2.0, through: 0 }),
    wglass: parallaxGlass({ color: 0x4c5864, room: [4.0, 2.6, 6.0], lit: 0.22, blinds: 0.15, fresnel: 2.8, metalness: 0.3, envMapIntensity: 2.1, seed: 81, name: 'hk_win' }), // R9: stronger sky / tree reflections
    dglass: parallaxGlass({ color: 0x4a5866, room: [6.0, 3.0, 9.0], lit: 0.95, strength: 1.2, blinds: 0, fresnel: 1.4, seed: 82, name: 'hk_door' }),
    gglass: parallaxGlass({ color: 0x3e4a56, room: [5.0, 3.3, 9.0], lit: 0.4, strength: 1.0, blinds: 0.1, fresnel: 2.6, metalness: 0.3, envMapIntensity: 2.0, seed: 83, name: 'hk_well' }), // R9: reflective curtain wall
    frame: liftMaterial(flat(0x5c4836, { roughness: 0.45, metalness: 0.35 }), { gain: 1.8, through: 0 }), // bronze storefront, legible in the shaded recess
    light: flat(0xfff5dc, { extra: { emissive: 0xffecc4, emissiveIntensity: 1.6 } }),
    conc: tx('hifi/hicks/conc.jpg', 0.25, { color: 0xf4f2ee }),
    grass: tx('hifi/hicks/grass.jpg', 0.2, { r: 1 }),
    pavers: tx('hifi/hicks/pavers.jpg', 0.45, { color: 0xd8d4cc }),
    cap: flat(0xbdb7ac, { roughness: 0.85 }),
    mulch: flat(0x3d2b20, { roughness: 1 }),
    gcover, ivy, decal,
    shrub: flat(0x35512a, { roughness: 0.96 }),
    shrub2: flat(0x4a4f2c, { roughness: 0.96 }),
    ograss: flat(0x9a9a5c, { roughness: 0.95 }),
    flower: flat(0xd97a2b, { roughness: 0.9 }),
    rock: flat(0x8f877b, { roughness: 0.9 }),
    rail: flat(0x7a5a44, { roughness: 0.6, metalness: 0.15 }), // photo: weathered mid-brown pipe rail, not near-black
    lampPole: flat(0x151618, { roughness: 0.5, metalness: 0.5 }),
    lampGlass: flat(0xfff2d6, { roughness: 0.3, extra: { emissive: 0xffdf9e, emissiveIntensity: 0.9 } }),
    bin: flat(0x3a3a38, { roughness: 0.6, metalness: 0.2 }),
    binLid: flat(0xb8a27a, { roughness: 0.6 }),
    bench: flat(0x6b4a30, { roughness: 0.8 }),
    bike: flat(0x8d9196, { roughness: 0.4, metalness: 0.7 }),
    lid: new MeshBasicMaterial({ colorWrite: false, depthWrite: true, side: DoubleSide }),
    clear: clearGlass({ name: 'hk_clear' }), // H8: the pavilion glazing and the curtain wall look into the lobby / reading court
    farA, farG,
    farR: flat(0x5c423b, { roughness: 0.95 }),
    farRoof: flat(0xcfcdc6, { roughness: 0.95 }),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// helpers
function qn(B, a, b, c, d, want, uvs) { // quad with its normal turned towards `want`
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] >= 0) B.q(a, b, c, d, 1, 1, uvs);
  else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
}
const wq = (B, a, b, y0, y1, u0 = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[u0, y0], [u0 + L, y0], [u0 + L, y1], [u0, y1]]); return L; };
function strip(B, ra, rb, y) { for (let i = 0; i < ra.length; i++) { const j = (i + 1) % ra.length; B.q([ra[i][0], y, ra[i][1]], [ra[j][0], y, ra[j][1]], [rb[j][0], y, rb[j][1]], [rb[i][0], y, rb[i][1]], 1, 1, [[ra[i][0], ra[i][1]], [ra[j][0], ra[j][1]], [rb[j][0], rb[j][1]], [rb[i][0], rb[i][1]]]); } }
// ribbon with world-metre uvs (overlaps with other paving are invisible) and round joints
function rib(B, pts, w, y) {
  const h = w / 2, U = (p) => [p[0], p[2]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-3) continue;
    const nx = (-(z1 - z0) / L) * h, nz = ((x1 - x0) / L) * h;
    const a = [x0 + nx, y, z0 + nz], b = [x0 - nx, y, z0 - nz], c = [x1 - nx, y, z1 - nz], d = [x1 + nx, y, z1 + nz];
    B.tri(a, d, c, U(a), U(d), U(c)); B.tri(a, c, b, U(a), U(c), U(b));
    if (i > 0) for (let k = 0; k < 10; k++) { const a0 = (k / 10) * 6.2832, a1 = ((k + 1) / 10) * 6.2832, p = [x0, y, z0], q = [x0 + Math.cos(a0) * h, y, z0 + Math.sin(a0) * h], r = [x0 + Math.cos(a1) * h, y, z0 + Math.sin(a1) * h]; B.tri(p, r, q, U(p), U(r), U(q)); }
  }
}
function clipPath(pts, [x0, z0, x1, z1]) { // Liang-Barsky per segment; returns the inside pieces
  const out = []; let cur = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p = pts[i], q = pts[i + 1], dx = q[0] - p[0], dz = q[1] - p[1]; let t0 = 0, t1 = 1, ok = true;
    for (const [pp, qq] of [[-dx, p[0] - x0], [dx, x1 - p[0]], [-dz, p[1] - z0], [dz, z1 - p[1]]]) {
      if (Math.abs(pp) < 1e-9) { if (qq < 0) ok = false; continue; }
      const t = qq / pp; if (pp < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    }
    if (!ok || t0 > t1) { if (cur) { out.push(cur); cur = null; } continue; }
    const A = [p[0] + dx * t0, p[1] + dz * t0], B = [p[0] + dx * t1, p[1] + dz * t1];
    if (!cur || t0 > 1e-6) { if (cur) out.push(cur); cur = [A]; }
    cur.push(B); if (t1 < 1 - 1e-6) { out.push(cur); cur = null; }
  }
  if (cur) out.push(cur);
  return out.filter((c) => c.length > 1);
}
function tuft(K, mat, x, z, r, h, y, n = 8, seed = 1) { // ornamental grass: fan of leaning blades
  const B = K.b(mat), R = rnd(seed * 31 + 7);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832 + R() * 0.6, c = Math.cos(a), s = Math.sin(a), w = 0.08, rr = r * (0.7 + R() * 0.5), hh = h * (0.75 + R() * 0.4);
    B.q([x - s * w, y, z + c * w], [x + s * w, y, z - c * w], [x + c * rr + s * w * 0.25, y + hh, z + s * rr - c * w * 0.25], [x + c * rr - s * w * 0.25, y + hh, z + s * rr + c * w * 0.25]);
  }
}
function lamp(K, x, z) { // Purdue black lantern post (west-face-dusk-lamp, east-face-lamp-mulch)
  K.cyl('lampPole', x, z, 0.2, 0, 0.55, 8, { r1: 0.12 }); K.cyl('lampPole', x, z, 0.065, 0.55, 3.35, 8, { caps: false });
  K.cyl('lampPole', x, z, 0.14, 3.35, 3.5, 8); K.cyl('lampGlass', x, z, 0.15, 3.5, 4.05, 8, { r1: 0.21 });
  K.cyl('lampPole', x, z, 0.27, 4.05, 4.17, 8, { r1: 0.1 }); K.cyl('lampPole', x, z, 0.05, 4.17, 4.4, 6, { r1: 0.01 });
}
function bin(K, x, z) { K.cyl('bin', x, z, 0.3, 0, 0.92, 10); K.cyl('binLid', x, z, 0.33, 0.92, 1.04, 10, { r1: 0.28 }); }
function bench(K, x, z, yaw, y = 0, back = 0) { // wood slat seat on two concrete supports; back > 0 adds a backrest on the +n side
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (u, o = 0) => [x + c * u - s * o, z + s * u + c * o];
  K.obox('bench', at(-0.95), at(0.95), 0.46, y + 0.4, y + 0.46);
  for (const u of [-0.75, 0.75]) K.obox('conc', at(u - 0.07), at(u + 0.07), 0.42, y, y + 0.4);
  if (back) K.obox('bench', at(-0.95, back * 0.22), at(0.95, back * 0.22), 0.05, y + 0.55, y + 0.88);
}
function hoop(K, x, z) { K.cyl('bike', x, z - 0.35, 0.03, 0, 0.82, 6, { caps: false }); K.cyl('bike', x, z + 0.35, 0.03, 0, 0.82, 6, { caps: false }); K.obox('bike', [x, z - 0.38], [x, z + 0.38], 0.06, 0.8, 0.86); }
function railRing(K, ring, y0, y1, step = 1.8) { // brown 3-rail pipe railing along a closed ring
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue;
    for (const y of [y0 + 0.1, (y0 + y1) / 2 + 0.05, y1 - 0.025]) K.obox('rail', a, b, 0.05, y - 0.025, y + 0.025);
    const n = Math.max(1, Math.round(L / step));
    for (let k = 0; k < n; k++) { const t = k / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = 0.03 / L; K.obox('rail', [p[0] - (b[0] - a[0]) * d, p[1] - (b[1] - a[1]) * d], [p[0] + (b[0] - a[0]) * d, p[1] + (b[1] - a[1]) * d], 0.06, y0, y1); }
  }
}
function capRing(K, ring, inner, outer) { // parapet coping (light concrete) from offset inner..outer, y PH..CAPY
  const ri = offsetRing(ring, inner), ro = offsetRing(ring, outer);
  strip(K.b('cap'), ro, ri, CAPY); K.ringWalls('cap', ro, PH - 0.02, CAPY); K.ringWalls('cap', ri, PH - 0.02, CAPY);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// pavilion
function ramps(K, mat, near) {
  FACES.forEach((f, i) => {
    const Dp = FACES[(i + 3) % 4].D, Dn = FACES[(i + 1) % 4].D, D = f.D, sl = Math.hypot(D, RY - RT), B = K.b(mat), up = [f.n[0], 1, f.n[1]];
    for (const [u0, u1] of f.arms) {
      const c0 = u0 < 1e-6, c1 = u1 > f.L - 1e-6, ua = c0 ? -Dp : u0, ub = c1 ? f.L + Dn : u1;
      qn(B, P(f, u0, RY, 0), P(f, u1, RY, 0), P(f, ub, RT, D), P(f, ua, RT, D), up, [[0, u0], [0, u1], [sl, ub], [sl, ua]]);
      qn(B, P(f, ua, -0.3, D), P(f, ub, -0.3, D), P(f, ub, RT, D), P(f, ua, RT, D), [f.n[0], 0, f.n[1]]);
      for (const [free, u, e] of [[!c0, u0, -1], [!c1, u1, 1]]) {
        if (!free) continue;
        qn(B, P(f, u, -0.3, 0), P(f, u, -0.3, D), P(f, u, RT, D), P(f, u, RY, 0), [f.t[0] * e, 0, f.t[1] * e], [[0, -0.3], [D, -0.3], [D, RT], [0, RY]]);
        if (!near) continue;
        const fl = K.b('coping'), w = 0.1, o = 0.012;
        qn(fl, P(f, u - e * w, RY + o, 0), P(f, u + e * o, RY + o, 0), P(f, u + e * o, RT + o, D), P(f, u - e * w, RT + o, D), up);
        qn(fl, P(f, u + e * o, RY - 0.07, 0), P(f, u + e * o, RT - 0.07, D), P(f, u + e * o, RT + o, D), P(f, u + e * o, RY + o, 0), [f.t[0] * e, 0, f.t[1] * e]);
      }
    }
  });
}
const FW = 0.065;
function infillOps(f) {
  const n = (k) => Array.from({ length: k - 1 }, (_, i) => (i + 1) / k);
  const door = (u0, u1, leaves = 1) => ({ u0, u1, v0: 0, v1: 2.3, depth: 0.08, glass: 'clear', frame: 'frame', fw: FW, mull: n(leaves), tran: [2.06 / 2.3], recessMat: 'frame', noSillFace: true });
  const win = (u0, u1, bays, v0 = 0.65) => ({ u0, u1, v0, v1: 2.3, depth: 0.08, glass: 'clear', frame: 'frame', fw: FW, mull: n(bays), recessMat: 'frame' });
  const open = (u0, u1, v1) => ({ u0, u1, v0: 0, v1, depth: 0.08, glass: null, recessMat: 'frame', noSillFace: true }); // doorway (leaves stand open: interior kit)
  if (f.k === 'S') { const g = (u0, u1) => ({ u0, u1, v0: 0, v1: 2.35, depth: 0.1, glass: 'clear', frame: 'frame', fw: 0.07, mull: n(2), tran: [2.04 / 2.35], recessMat: 'frame', noSillFace: true }); return [g(0.15, 2.45), open(2.45, 4.75, 2.35), g(4.75, 7.05)]; }
  if (f.k === 'E') return [open(0.1, 2.2, 2.3), win(2.32, 6.8, 4)];
  if (f.k === 'W') return [win(0.15, 4.6, 4), door(4.75, 5.75), { ...door(5.85, 6.5), mull: [], glass: 'clear' }];
  return [win(0.3, 16.9, 12, 0.6)];
}
function pavilion(K) {
  for (const f of FACES) {
    const ops = [{ u0: f.op[0], u1: f.op[1], v0: 0, v1: YO, depth: f.rec, glass: null, recessMat: 'brick', noSillFace: true }];
    for (const [s0, s1] of f.slots) ops.push({ u0: s0, u1: s1, v0: RY, v1: ST, depth: 0.55, glass: null, recessMat: 'brick' });
    K.wall(f.a, f.b, { y0: 0, y1: H, mat: 'brick', normal: f.n, ops });
    const out = [f.n[0], 0, f.n[1]];
    for (const [s0, s1] of f.slots) qn(K.b('brick'), P(f, s0, RY, -0.55), P(f, s1, RY, -0.55), P(f, s1, ST, -0.55), P(f, s0, ST, -0.55), out, [[s0, RY], [s1, RY], [s1, ST], [s0, ST]]);
    // soldier courses over the opening and the slots, light control joints at their ends
    const sold = (u0, u1, y) => qn(K.b('soldier'), P(f, u0, y, 0.004), P(f, u1, y, 0.004), P(f, u1, y + SH, 0.004), P(f, u0, y + SH, 0.004), out, [[u0, 0], [u1, 0], [u1, SH], [u0, SH]]);
    sold(f.op[0], f.op[1], YO); for (const [s0, s1] of f.slots) sold(s0, s1, ST);
    for (const u of [f.op[0], f.op[1], ...f.slots.flat()]) qn(K.b('joint'), P(f, u - 0.008, ST + SH, 0.005), P(f, u + 0.008, ST + SH, 0.005), P(f, u + 0.008, H, 0.005), P(f, u - 0.008, H, 0.005), out);
    // infill wall (doors / windows) at the back of the recess, floor of the recess
    const ia = P2(f, f.op[0], -f.rec), ib = P2(f, f.op[1], -f.rec);
    K.wall(ia, ib, { y0: 0, y1: YO, mat: 'brick', normal: f.n, ops: infillOps(f) });
    fillPoly(K.b('conc'), [P2(f, f.op[0], 0.02), P2(f, f.op[1], 0.02), P2(f, f.op[1], -f.rec), P2(f, f.op[0], -f.rec)], 0.06, 1);
    const I = (u, y, dd = 0) => P(f, f.op[0] + u, y, -f.rec + dd), dIn = -0.08 + 0.012;
    const dec = (u0, u1, v0, v1) => qn(K.b('decal'), I(u0, v0, dIn), I(u1, v0, dIn), I(u1, v1, dIn), I(u0, v1, dIn), out, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const pull = (u) => K.obox('frame', P2(f, f.op[0] + u - 0.012, -f.rec + 0.0), P2(f, f.op[0] + u + 0.012, -f.rec + 0.0), 0.03, 0.85, 1.55);
    if (f.k === 'E') sillBand(K, f, 2.32, 6.8); // (the double door stands open: no decal / pulls)
    if (f.k === 'W') { dec(5.88, 6.47, 1.45, 1.65); pull(5.55); sillBand(K, f, 0.15, 4.6); }
    if (f.k === 'N') sillBand(K, f, 0.3, 16.9, 0.6);
    if (f.k === 'S') {
      for (const k of [1, 4]) { const u = 0.15 + (k + 0.5) * 1.15; dec(u - 0.32, u + 0.32, 1.45, 1.67); }
      for (const k of [1, 4]) pull(0.15 + (k + (k % 2 ? 1 : 0)) * 1.15 + (k % 2 ? -0.12 : 0.12)); // middle pair: open doorway
      // soffit with downlights
      qn(K.b('soffit'), P(f, f.op[0], YO - 0.004, 0), P(f, f.op[1], YO - 0.004, 0), P(f, f.op[1], YO - 0.004, -f.rec), P(f, f.op[0], YO - 0.004, -f.rec), [0, -1, 0]);
      for (const u of [1.4, 3.6, 5.8]) for (const d of [-0.45, -1.05]) { const p = P2(f, f.op[0] + u, d); K.cyl('light', p[0], p[1], 0.09, YO - 0.03, YO - 0.006, 8); }
    }
  }
  // coping, parapet inner face, membrane roof, penthouse unit and hatch
  const IN = offsetRing(PAV, -0.27), OUT = offsetRing(PAV, 0.03);
  K.band('coping', PAV, H, COP, 0.03, { top: false, bottom: true });
  strip(K.b('coping'), OUT, IN, COP); K.ringWalls('coping', IN, H, COP); K.ringWalls('brick', IN, H - 0.35, H);
  K.cap('roof', IN, H - 0.35, 1);
  K.box('mech', 117.6, H - 0.35, 302.6, 122.8, 5.55, 306.4); K.box('mech', 125.5, H - 0.35, 308.2, 127.3, 5.0, 309.8);
  K.box('coping', 110.2, H - 0.35, 303.0, 111.2, H + 0.0, 304.0);
  ramps(K, 'brick', true);
}
function sillBand(K, f, u0, u1, v = 0.65) { // brick rowlock sill under a window band (soldier texture, at the infill plane)
  const out = [f.n[0], 0, f.n[1]], a = f.op[0] + u0, b = f.op[0] + u1, d = -f.rec + 0.004;
  qn(K.b('soldier'), P(f, a, v - SH * 0.5, d), P(f, b, v - SH * 0.5, d), P(f, b, v, d), P(f, a, v, d), out, [[a, 0], [b, 0], [b, SH * 0.5], [a, SH * 0.5]]);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// site at grade (near)
function site(K) {
  // garden oval on the apron walk: concrete curb, mulch, ornamental grasses, boulder
  K.ringWalls('conc', GARDEN, 0, 0.16); K.cap('conc', offsetRing(GARDEN, 0), 0.16, 1);
  fillPoly(K.b('mulch'), offsetRing(GARDEN, -0.16), 0.165, 1);
  [[117.0, 318.9], [118.3, 319.6], [120.4, 318.7], [121.9, 319.4]].forEach(([x, z], i) => tuft(K, 'ograss', x, z, 0.4, 0.55, 0.16, 9, i));
  K.cyl('rock', 119.4, 318.8, 0.42, 0.16, 0.48, 6, { r1: 0.25 });
  // mulch beds with grasses and boulders flanking the apron (south-entrance-pano)
  for (const [cx, cz, rx, rz, sd] of [[109.4, 318.0, 2.4, 1.5, 3], [129.4, 318.3, 2.6, 1.6, 4]]) {
    fillPoly(K.b('mulch'), ell(cx, cz, rx, rz, 16), 0.075, 1);
    for (let k = 0; k < 4; k++) tuft(K, 'ograss', cx + rx * 0.55 * Math.cos(k * 1.7), cz + rz * 0.5 * Math.sin(k * 1.7), 0.38, 0.5, 0.075, 9, sd * 10 + k);
    K.cyl('rock', cx + 0.4, cz - 0.2, 0.45, 0.07, 0.42, 6, { r1: 0.28 });
  }
  // W window bed: big ornamental grasses, daylilies, boulder (west-face-dusk-lamp)
  fillPoly(K.b('mulch'), ell(103.6, 302.9, 2.5, 2.7, 18), 0.075, 1);
  [[104.6, 302.2, 0.75, 1.45], [104.4, 304.0, 0.7, 1.35], [102.6, 301.6, 0.6, 1.1], [102.4, 303.6, 0.55, 1.0]].forEach(([x, z, r, h], i) => tuft(K, 'ograss', x, z, r, h, 0.075, 14, 40 + i));
  for (let k = 0; k < 7; k++) { const x = 102.0 + (k % 3) * 1.0, z = 300.8 + k * 0.62; tuft(K, 'shrub', x, z, 0.3, 0.45, 0.075, 7, 60 + k); K.cyl('flower', x + 0.15, z, 0.05, 0.4, 0.5, 4); }
  K.cyl('rock', 105.0, 305.2, 0.5, 0.07, 0.4, 6, { r1: 0.3 });
  // E window wall: narrow groundcover bed at the knee wall (east-face-lamp-mulch); the rest of the forecourt is the ortho patio
  fillPoly(K.b('gcover'), rect(132.25, 300.95, 133.15, 305.0), 0.075, 1);
  for (let k = 0; k < 5; k++) shrubCluster(K, 'shrub', 132.7, 301.4 + k * 0.85, 0.07, 0.4, 0.45, 70 + k);
  // bins, bike hoops, lamps, benches
  bin(K, 116.2, 313.4); bin(K, 117.0, 313.4); bin(K, 133.6, 307.25); bin(K, 105.3, 307.5);
  for (const x of [138, 139, 140, 141]) hoop(K, x, 308.6);
  for (const [x, z] of LAMP_XZ) lamp(K, x, z);
  bench(K, 106, 323.75, 0, 0, -1); bench(K, 124, 323.75, 0, 0, -1);
  // shrub bed on the lawn north of the sunken garden (the striped band in the ortho)
  fillPoly(K.b('mulch'), rect(73, 328.4, 129.5, 330.7), 0.075, 1);
  for (let x = 74, k = 0; x < 129; x += 1.7, k++) shrubCluster(K, k % 3 ? 'shrub' : 'shrub2', x, 329.55 + ((k % 2) - 0.5) * 0.35, 0.07, 0.62, 0.8, 100 + k);
  // State St side: mulch strips between the parapet and the sidewalk, dried shrubs, concrete block benches
  for (const r of [rect(70.5, 342.45, 109.5, 344.05), rect(121.3, 342.45, 141.0, 344.05)]) fillPoly(K.b('mulch'), r, 0.075, 1);
  for (const x of [80, 86, 92, 98, 104, 124, 130, 136]) shrubCluster(K, 'shrub2', x, 343.2, 0.07, 0.45, 0.55, x);
  K.box('conc', 73.6, 0, 342.95, 75.2, 0.45, 343.5); K.box('conc', 76.4, 0, 342.95, 78.0, 0.45, 343.5);
  // overlook notch (ortho): a paved half-disc reaching into the garden from the State St walk, one tree, benches against the parapet
  fillPoly(K.b('conc'), [...arc(NOTCH.x, NOTCH.z, NOTCH.r + 0.1, Math.PI, 2 * Math.PI, 16), [NOTCH.x + NOTCH.r + 0.1, 344.3], [NOTCH.x - NOTCH.r - 0.1, 344.3]], 0.07, 1);
  K.cyl('mulch', NOTCH.x, 340.2, 0.8, 0.07, 0.11, 12);
  for (const a of [-0.28 * Math.PI, -0.72 * Math.PI]) { const x = NOTCH.x + Math.cos(a) * 5.0, z = NOTCH.z + Math.sin(a) * 5.0; bench(K, x, z, a + Math.PI / 2, 0, -1); }
  // parapets (outer face, light caps) and railings round the garden and the east well
  for (const ring of [GP, SWL]) { K.ringWalls('brick', offsetRing(ring, 0.35), -0.3, PH); capRing(K, ring, -0.03, 0.38); railRing(K, offsetRing(ring, 0.175), CAPY, RAILY); }
}

// ---------------------------------------------------------------------------------------------------------------------------------
// sunken garden (drawn before the terrain)
function well(K) {
  // walls facing into the garden, floor -> parapet top (the curtain wall and the terrace front are Kit.walls below)
  for (let i = 0; i < GP.length; i++) {
    const a = GP[i], b = GP[(i + 1) % GP.length], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (Math.abs(mz - 331.4) < 0.01 && mx > 101) continue;
    const y0 = mx < 101 && mz < 335.6 ? YT : YF;
    wq(K.b('brick'), a, b, y0, PH);
    if (y0 === YF && (mz > 336 || mx > 129)) { // ivy on the south, drum and east walls
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.2)), R = rnd(i + 3);
      let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; if (!inPoly(mx + nx * 0.3, mz + nz * 0.3, GP)) { nx = -nx; nz = -nz; }
      for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, p = [a[0] + (b[0] - a[0]) * t0 + nx * 0.035, a[1] + (b[1] - a[1]) * t0 + nz * 0.035], q = [a[0] + (b[0] - a[0]) * t1 + nx * 0.035, a[1] + (b[1] - a[1]) * t1 + nz * 0.035]; wq(K.b('ivy'), p, q, YF, -2.4 + R() * 2.2); }
    }
  }
  wq(K.b('brick'), [101, 331.4], [101, 335.6], YF, YT); // step between the terrace and the court
  const bays = (L, w) => Array.from({ length: Math.round(L / w) - 1 }, (_, i) => (i + 1) / Math.round(L / w));
  K.wall([101, 331.4], [129.5, 331.4], { y0: YF, y1: PH, mat: 'brick', normal: [0, 1], ops: [{ u0: 0.4, u1: 28.1, v0: -3.95, v1: -0.7, depth: 0.12, glass: 'clear', frame: 'frame', fw: 0.07, mull: bays(27.7, 1.5), tran: [0.72], recessMat: 'frame' }] });
  K.wall([72.5, 335.6], [101, 335.6], { y0: YF, y1: YT, mat: 'brick', normal: [0, 1], ops: [{ u0: 0.6, u1: 27.9, v0: -3.9, v1: -2.0, depth: 0.12, glass: 'gglass', frame: 'frame', fw: 0.07, mull: bays(27.3, 1.5), recessMat: 'frame' }] });
  K.wall([130.3, 331.6], [138.8, 331.6], { y0: YF, y1: PH, mat: 'brick', normal: [0, 1], ops: [{ u0: 0.3, u1: 8.2, v0: -3.9, v1: -0.8, depth: 0.12, glass: 'clear', frame: 'frame', fw: 0.07, mull: bays(7.9, 1.6), recessMat: 'frame' }] });
  for (const [a, b] of [[[138.8, 331.6], [138.8, 333.8]], [[138.8, 333.8], [130.3, 333.8]], [[130.3, 333.8], [130.3, 331.6]]]) wq(K.b('brick'), a, b, YF, PH);
  // floors
  fillPoly(K.b('gcover'), rect(72.5, 331.4, 101, 335.6), YT, 1);
  fillPoly(K.b('pavers'), rect(72.5, 335.6, 101, 337.0), YF, 1);
  K.box('brick', 72.5, YF, 336.95, 101, YF + 0.3, 337.15, { skip: ['bottom'] });
  fillPoly(K.b('gcover'), rect(72.5, 337.1, 101, 342), YF + 0.28, 1);
  fillPoly(K.b('pavers'), MID, YF, 1); fillPoly(K.b('pavers'), SWL, YF, 1);
  // raised brick planters with concrete caps, round planter, benches, plants
  for (const r of [rect(101.8, 336.2, 107.8, 341.4), rect(122.8, 336.0, 128.8, 341.4)]) { K.ringWalls('brick', r, YF, YF + 0.5); capRing2(K, r, YF + 0.5); fillPoly(K.b('gcover'), offsetRing(r, -0.2), YF + 0.47, 1); }
  K.cyl('brick', 111.0, 335.0, 1.3, YF, YF + 0.5, 14, { caps: false }); K.cyl('gcover', 111.0, 335.0, 1.2, YF + 0.47, YF + 0.48, 14);
  for (const [x, z] of [[104.8, 335.55], [125.8, 335.35], [117.6, 334.3]]) bench(K, x, z, 0, YF, 1);
  const R = rnd(77);
  for (let k = 0; k < 8; k++) shrubCluster(K, k % 2 ? 'shrub' : 'shrub2', 102.6 + R() * 4.4, 336.9 + R() * 3.8, YF + 0.47, 0.55, 0.8, 300 + k);
  for (let k = 0; k < 8; k++) shrubCluster(K, k % 2 ? 'shrub' : 'shrub2', 123.6 + R() * 4.4, 336.7 + R() * 3.9, YF + 0.47, 0.55, 0.8, 320 + k);
  for (let k = 0; k < 14; k++) shrubCluster(K, k % 3 ? 'shrub' : 'shrub2', 74 + k * 1.95 + R() * 0.6, 338.2 + R() * 3.0, YF + 0.28, 0.6, 0.9, 340 + k);
  for (let k = 0; k < 10; k++) tuft(K, 'ograss', 74 + k * 2.8, 332.4 + R() * 2.2, 0.45, 0.7, YT, 10, 360 + k);
  for (let k = 0; k < 9; k++) shrubCluster(K, 'shrub', 75 + k * 3.0, 334.6, YT, 0.5, 0.7, 380 + k);
  for (const [x, z] of [[131.5, 333.1], [134.5, 333.2], [137.6, 333.0]]) shrubCluster(K, 'shrub', x, z, YF, 0.55, 0.9, x * 3);
  for (const [x, z] of [[101.6, 341.3], [129.0, 341.2], [129.0, 331.9]]) shrubCluster(K, 'shrub2', x, z, YF, 0.7, 1.1, x * 7);
}
function capRing2(K, r, y) { const ro = offsetRing(r, 0.03), ri = offsetRing(r, -0.25); strip(K.b('cap'), ro, ri, y + 0.06); K.ringWalls('cap', ro, y, y + 0.06); }

// ---------------------------------------------------------------------------------------------------------------------------------
// ground (both LODs) and far LOD
function ground(K) {
  for (const L of LAWNS) fillPoly(K.b('grass'), L, 0.035, 1);
  const box = [69.5, 293.2, 147.5, 344.3];
  for (const [w, pts] of WALKS) for (const piece of clipPath(pts, box)) rib(K.b('conc'), piece, w, 0.06);
  for (const p of PAVED) fillPoly(K.b('conc'), p, 0.06, 1);
}
function farKit(Mt) {
  const K = new Kit(Mt);
  FACES.forEach((f, row) => { const v0 = 1 - (row + 1) / 4, v1 = 1 - row / 4; qn(K.b('farA'), P(f, 0, 0), P(f, f.L, 0), P(f, f.L, COP), P(f, 0, COP), [f.n[0], 0, f.n[1]], [[0, v0], [1, v0], [1, v1], [0, v1]]); });
  K.cap('farRoof', PAV, COP, 1);
  ramps(K, 'farR', false);
  fillPoly(K.b('farG'), GP, 0.07, 1); fillPoly(K.b('farG'), SWL, 0.07, 1);
  fillPoly(K.b('farRoof'), arc(NOTCH.x, NOTCH.z, NOTCH.r, Math.PI * 2, Math.PI, 12), 0.075, 1); // overlook notch
  for (const ring of [GP, SWL]) { K.ringWalls('farR', offsetRing(ring, 0.35), -0.2, CAPY); strip(K.b('farRoof'), offsetRing(ring, 0.35), ring, CAPY); }
  return K;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// H8 interior (layout-spec.md, Hicks part). Every interior kit runs in the HALL frame: kit y 0 = the reading-court floor
// (world B - 4.2), x/z world. Hall ceiling 3.7, roof slab underside 3.9 (its top is the lawn, B), lobby floor 4.25 (B + 0.05),
// lobby ceiling 8.55 (under the membrane roof). Plan registration (world = a + s * plan px, both plans north-up): floor 1
// x 51.65 + 0.0104 px, z 344.43 + 0.0104 py; G x 39.84 + 0.018 px, z 344.47 + 0.018 py (column grid 7.92 m: x 76.1 + 7.92 i,
// z 300.3 + 7.92 j). The court runs 2.9 m deeper than the plan (its curtain wall stays on the surveyed sunken garden).
const HY = -4.2, CEIL = 3.7, LOB = 4.25, LCEIL = 8.55, LA = LOB + 2.4, LAND = 2.125, RH = 1.07;
const VOIDW = [107.22, 300.86, 117.28, 305.45], VOIDE = [121.94, 300.86, 131.58, 305.45]; // W / E stair well + side void (ground holes)
const GPR = [72.5, 331.4, 129.5, 342], SWLR = [130.3, 331.6, 138.8, 333.8];
const PIT = rect(74, 298.2, 142, 333.4); // hidden sink: the hall + 2 m, so the grid's interpolation slope stays outside the walls
const MX = (x) => 239.22 - x; // the stair hall's east half mirrors its west half about x 119.61
const R4 = (x0, z0, x1, z1) => ({ x0, z0, x1, z1 });
const bx = (K, m, x0, y0, z0, x1, y1, z1, col = false, o) => {
  K.box(K.buf(m), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
  if (col) K.collide(rect(x0, z0, x1, z1), y0, y1, o);
};

// H8 polish (reference local-hicks-reading-room.jpg): warm oak plank floor (Poly Haven laminate_floor_02, CC0) with brown-red
// striated carpet islands under the pods / study tables / stacks, warm ceiling and LED strips, light oak cladding on the leaning
// posts, booth chairs with tall grey backs patterned in a gold / blue lattice. Interior materials skip the street-lamp term
// (userData.lampLit): the lawn lamps stand over the buried hall and must not light its floor through the roof slab.
function carpetTex() { // brown-red cut-pile with darker / orange striations (one tile = 2 m)
  const c = cv(512, 512), g = c.getContext('2d'), r = rnd(57);
  g.fillStyle = '#6a4039'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = ['#7b4b40', '#57322d', '#84563f', '#4a2c28', '#6f4a3a'][(r() * 5) | 0]; g.fillRect(r() * 512, r() * 512, 8 + r() * 60, 1 + r() * 2); }
  for (let i = 0; i < 1400; i++) { g.fillStyle = ['#a8693a', '#b9824a', '#8a3a2c', '#3c2420'][(r() * 4) | 0]; g.fillRect(r() * 512, r() * 512, 2 + r() * 5, 1); }
  return ctex(c);
}
function boothTex() { // booth-back upholstery: mid grey with a gold / slate-blue diamond lattice (one tile = 0.4 m)
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#76787b'; g.fillRect(0, 0, 256, 256);
  g.lineWidth = 10; g.strokeStyle = '#5d6066';
  for (const [a, b] of [[[0, 128], [128, 0]], [[128, 0], [256, 128]], [[256, 128], [128, 256]], [[128, 256], [0, 128]]]) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  g.lineWidth = 4; g.strokeStyle = '#c9a04c';
  for (const [a, b] of [[[0, 128], [128, 0]], [[128, 0], [256, 128]], [[256, 128], [128, 256]], [[128, 256], [0, 128]]]) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  for (const [x, y] of [[128, 128], [0, 0], [256, 0], [0, 256], [256, 256]]) {
    g.fillStyle = '#3f5f7c'; g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x + 30, y); g.lineTo(x, y + 30); g.lineTo(x - 30, y); g.closePath(); g.fill();
    g.fillStyle = '#d2ad5a'; g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 11, y); g.lineTo(x, y + 11); g.lineTo(x - 11, y); g.closePath(); g.fill();
  }
  return ctex(c);
}
function veneerTex() { // light rotary-cut oak veneer for the leaning posts: grain along u (the post's height), one tile = 2 x 0.5 m
  const c = cv(512, 128), g = c.getContext('2d'), r = rnd(23);
  g.fillStyle = '#d9b77f'; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 260; i++) { g.fillStyle = ['#cfa96d', '#e2c28c', '#c79f62', '#e8cb98'][(r() * 4) | 0]; g.globalAlpha = 0.55; g.fillRect(r() * 512, r() * 128, 40 + r() * 200, 1 + r() * 3); }
  g.globalAlpha = 1; g.fillStyle = '#b48a52'; for (const y of [0, 127]) g.fillRect(0, y, 512, 1); // veneer leaf joints
  return ctex(c);
}
function carpet2Tex() { // dark booth-zone carpet (ref: under the pods): charcoal-brown loop pile with a small rust / slate / ochre fleck grid (one tile = 1 m)
  const c = cv(256, 256), g = c.getContext('2d'), r = rnd(77);
  g.fillStyle = '#3a302c'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) { g.fillStyle = ['#463a34', '#2e2623', '#40352f'][(r() * 3) | 0]; g.fillRect(r() * 256, r() * 256, 3 + r() * 14, 1 + r() * 2); }
  for (let y = 8; y < 256; y += 32) for (let x = 8; x < 256; x += 32) { g.fillStyle = ['#8a3b2a', '#4f6378', '#a07a36', '#6b2f2a'][((x + y * 3) >> 5) % 4]; g.fillRect(x + (r() * 6 | 0), y + (r() * 6 | 0), 6, 3); }
  return ctex(c);
}
function concTex() { // board-formed concrete (one tile = 1 m): warm mid grey, vertical board seams, tie holes, mottling
  const c = cv(256, 256), g = c.getContext('2d'), r = rnd(91);
  g.fillStyle = '#a9a59d'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) { g.fillStyle = ['#b4b0a8', '#9d9990', '#a39f97', '#b9b5ac'][(r() * 4) | 0]; g.globalAlpha = 0.5; g.fillRect(r() * 256, r() * 256, 4 + r() * 30, 4 + r() * 30); }
  g.globalAlpha = 1;
  for (let x = 0; x < 256; x += 32) { g.fillStyle = '#8d8981'; g.fillRect(x, 0, 2, 256); }
  for (const y of [40, 168]) for (let x = 16; x < 256; x += 64) { g.fillStyle = '#6f6b64'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  return ctex(c);
}
// keep the env probe's brightness on the acoustic tile but drop most of its colour (krach.js 9h pattern, one keyed program)
const greyEnv = (s) => {
  s.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef USE_ENVMAP
      radiance = mix(vec3(dot(radiance, vec3(0.2126, 0.7152, 0.0722))), radiance, 0.15);
      iblIrradiance = mix(vec3(dot(iblIrradiance, vec3(0.2126, 0.7152, 0.0722))), iblIrradiance, 0.15);
      #endif`);
  };
  s.customProgramCacheKey = () => 'hkCeilEnvGrey';
  return s;
};
function imats(Mt) {
  const m = (color, roughness, o = {}) => { const s = std({ color, roughness, ...o }); s.userData.interior = true; s.userData.lampLit = true; return s; };
  const mapped = (s, tex, rep) => { if (tex) { s.map = tex; s.map.repeat.set(rep, rep); } return s; };
  return {
    carpet: mapped(m(hasDOM ? 0xffffff : 0x6a4039, 0.97), hasDOM ? carpetTex() : null, 0.5),
    floor: mapped(m(0xfff4e6, 0.55), T('hifi/hicks/oak-floor.jpg'), 0.5),
    // polish 2 (6 Dec): bright white acoustic tile with a faint self-glow, so the far end of the 64 m court does not fall off
    // to grey (the ref is evenly lit by its continuous fluorescent rows), light grid tees, board-formed concrete columns
    // polish 3 nit: warm off-white (the probe's cool sky irradiance tinted the 0.95-rough tiles blue-grey: envMapIntensity 0.35)
    // + greyEnv (krach.js pattern, one keyed program shared by tile and tee): the probe's colour drops out of the tile's light
    ceiling: greyEnv(m(0xfbf2e2, 0.95, { emissive: 0xffe9c8, emissiveIntensity: 0.5, envMapIntensity: 0.5 })), grid: greyEnv(m(0xebe3d3, 0.8, { emissive: 0xffe9c8, emissiveIntensity: 0.3, envMapIntensity: 0.5 })), wood: m(0xc29f72, 0.6), fabric: m(0xc29a3e, 0.9),
    conc: mapped(m(hasDOM ? 0xffffff : 0xb3afa7, 0.9), hasDOM ? concTex() : null, 1), part: m(0xcfcdc8, 0.8), part2: m(0x8f9196, 0.85), pattern: mapped(m(hasDOM ? 0xffffff : 0x76787b, 0.95), hasDOM ? boothTex() : null, 2.5),
    chrome: m(0xc9ccd0, 0.3, { metalness: 0.85 }), terrazzo: m(0xcfc8bb, 0.45), wall: m(0xe8e2d6, 0.92),
    light: m(0xffffff, 0.4, { emissive: 0xffe6c2, emissiveIntensity: 2.0 }),
    // polish 3: light oak veneer posts, dark patterned carpet under the pods, laptops / monitors on a share of the desks
    oak: (() => { const s = m(hasDOM ? 0xffffff : 0xd9b77f, 0.55); if (hasDOM) { s.map = veneerTex(); s.map.repeat.set(0.5, 2); } return s; })(),
    carpet2: mapped(m(hasDOM ? 0xffffff : 0x3a302c, 0.97), hasDOM ? carpet2Tex() : null, 1),
    device: m(0x2b2d31, 0.45, { metalness: 0.4 }), screen: m(0x18202c, 0.3, { emissive: 0xa9c8ff, emissiveIntensity: 0.6 }),
    trim: m(0xc4bcae, 0.8), brick: Mt.brick, glass: Mt.clear,
  };
}

// what is seen from outside (storefront, curtain wall, down the stair wells): drawn with the near LOD, colliders via the dry kit.
// Plan-based unless noted (layout-spec.md, Hicks part, tags every element).
function shellPlan(K) {
  const T = 3.9, W = (a, b, o = {}) => K.wallWithOpenings(a, b, { y1: T, thick: 0.3, ...o });
  // ground floor (G): oak slab, lay-in ceiling with linear LED rows, fascias round the two stair wells
  K.slab(R4(76, 300.05, 140, 331.4), 0, { thick: 0.25, mat: 'floor' });
  for (const a of [R4(76, 308.1, 140, 331.4), R4(76, 303.3, 91.6, 308.1), R4(76, 300.35, 91.6, 303.3), R4(117.28, 300.35, 121.94, 305.28), R4(110.62, 305.28, 128.6, 308.1)]) K.ceilingGrid(a, CEIL, { tile: 1.2, every: 1e3, lights: false, gridMat: 'grid' });
  const led = (x0, z0, x1, z1) => K.fixtureStrip([x0, z0], [x1, z1], CEIL, { housing: false, w: 0.2 });
  for (let z = 309.3; z < 331; z += 2.4) for (const [x0, x1] of z < 311.9 ? [[76.6, 112.6], [116.2, 123.0], [126.6, 139.4]] : [[76.6, 139.4]]) led(x0, z, x1, z); // photo: continuous rows
  for (const z of [301.8, 304.9, 307.3]) led(76.6, z, 91.0, z);
  led(111.2, 306.7, 128.0, 306.7); led(119.61, 300.9, 119.61, 304.8);
  for (const s of [1, -1]) {
    const xr = (a, b) => (s > 0 ? [a, b] : [MX(b), MX(a)]);
    let [a, b] = xr(110.62, 117.28); bx(K, 'wall', a, CEIL, 305.28, b, T, 305.34);
    [a, b] = xr(117.25, 117.31); bx(K, 'wall', a, CEIL, 300.86, b, T, 305.34);
  }
  // perimeter: N / W walls, the court's N wall (door row to the stair hall, closed office doors), E wall, S brick + east well window
  W([76, 300.2], [91.6, 300.2]); W([76, 331.4], [76, 300.05]); W([91.6, 300.05], [91.6, 308.1]);
  W([91.45, 308.1], [112.94, 308.1]);
  W([115.84, 308.1], [123.38, 308.1], { thick: 0.2, doors: [{ u0: 0.35, u1: 3.05, y1: 2.4, glass: true }, { u0: 4.49, u1: 7.19, y1: 2.4, glass: true }] });
  W([126.28, 308.1], [140.15, 308.1], { doors: [{ u0: 0.12, u1: 1.22, y1: 2.2 }] });
  W([140, 308.1], [140, 331.4]);
  W([76, 331.25], [101, 331.25], { mat: 'brick' });
  W([129.5, 331.25], [140, 331.25], { windows: [{ u0: 1.1, u1: 9.0, y0: 0.3, y1: 3.4, glass: 'glass' }] });
  // stair hall between the two wells: W / E walls (closed office doors), N wall
  W([110.53, 305.45], [110.53, 308.1], { thick: 0.18 }); W([128.69, 305.45], [128.69, 308.1], { thick: 0.18 });
  W([110.44, 300.2], [128.78, 300.2]);
  // parapets between the stair landings and the lightwells (rise to rail height above the lobby floor)
  for (const [a, b] of [[110.44, 110.62], [128.6, 128.78]]) { bx(K, 'wall', a, 0, 300.86, b, LOB + RH, 305.45, true); bx(K, 'wall', a, 0, 300.05, b, T, 300.86, true); }
  // brick piers along the curtain wall (photo-based spacing)
  for (const [x, w] of [[102.3, 0.4], [104.9, 0.4], [107.7, 0.8], [110.3, 0.4], [112.9, 0.4], [115.7, 0.8], [118.3, 0.4], [120.8, 0.4], [123.6, 0.8], [126.2, 0.4], [128.8, 0.4]]) bx(K, 'brick', x - w / 2, 0, 330.7, x + w / 2, CEIL, 331.3, true);
  // restroom block by the curtain wall (closed doors only)
  for (const [a, b] of [[[91.5, 329.2], [100.3, 329.2]], [[91.5, 329.2], [91.5, 331.1]], [[100.3, 329.2], [100.3, 331.1]]]) W(a, b, { thick: 0.15 });
  // lightwells either side of the stair hall (inferred from the photo windows): concrete walls up to the lobby floor, gravel bed
  for (const [x0, x1, xw0, xw1] of [[106.95, 110.44, 106.65, 106.95], [128.78, 131.28, 131.28, 131.58]]) {
    bx(K, 'conc', xw0, 0, 300.05, xw1, LOB, 305.75, true);
    bx(K, 'conc', x0, 0, 300.05, x1, LOB, 300.35, true); bx(K, 'conc', x0, 0, 305.45, x1, LOB, 305.75, true);
    bx(K, 'conc', x0, 0, 300.35, x1, 0.02, 305.45);
  }
  // elevator / service shafts beside the door row (steel doors on both levels)
  bx(K, 'conc', 112.94, 0, 307.88, 115.84, T, 311.71, true); bx(K, 'conc', 123.38, 0, 307.88, 126.28, T, 311.71, true);
  bx(K, 'conc', 112.94, T, 307.88, 115.7, LCEIL, 311.4, true); bx(K, 'conc', 123.2, T, 307.88, 126.28, LCEIL, 311.4, true);
  bx(K, 'steel', 113.9, 0, 307.86, 114.9, 2.1, 307.88); bx(K, 'steel', 124.33, 0, 311.71, 125.33, 2.1, 311.73);
  bx(K, 'steel', 113.8, LOB, 307.86, 114.8, LOB + 2.1, 307.88); bx(K, 'steel', 124.2, LOB, 307.86, 125.2, LOB + 2.1, 307.88);
  // entrance lobby (floor 1, the pavilion): terrazzo floor round the stair wells + lightwells, lay-in ceiling, brick lining
  K.slab(R4(106.65, 299.55, 132.15, 311.4), LOB, { thick: 0.35, holes: [R4(107.22, 301.1, 110.44, 305.45), R4(110.62, 300.86, 117.28, 305.28), R4(121.94, 300.86, 128.6, 305.28), R4(128.78, 301.1, 131.58, 305.45)], mat: 'terrazzo' });
  K.slab(R4(106.65, 311.4, 115.7, 312.75), LOB, { thick: 0.35, mat: 'terrazzo' });
  K.slab(R4(122.9, 311.4, 132.15, 312.75), LOB, { thick: 0.35, mat: 'terrazzo' });
  K.ceilingGrid(R4(107.2, 300.1, 131.6, 312.14), LCEIL, { tile: 1.2, every: 2.4, lights: false });
  const lin = (x0, z0, x1, z1, y0 = LOB) => bx(K, 'brick', x0, y0, z0, x1, LCEIL, z1);
  lin(107.1, 300.1, 107.22, 300.9); lin(107.1, 300.9, 107.22, 308.1, LA); lin(107.1, 308.1, 107.22, 312.14);
  lin(131.58, 300.1, 131.7, 300.7); lin(131.58, 300.7, 131.7, 307.6, LA); lin(131.58, 307.6, 131.7, 312.14);
  lin(107.2, 300.1, 110.8, 300.16); lin(110.8, 300.1, 128, 300.16, LA); lin(128, 300.1, 131.6, 300.16);
  lin(107.2, 312.14, 115.4, 312.2); lin(123.2, 312.14, 131.6, 312.2);
  lin(115.34, 311.4, 115.4, 312.14); lin(123.2, 311.4, 123.26, 312.14); lin(115.4, 311.34, 123.2, 311.4, LA);
  // glazed partitions (steel-framed, a solid bulkhead above): vestibule screen, the two side vestibules round the lightwells
  const glassWall = (a, b, doors = []) => { K.wallWithOpenings(a, b, { y0: LOB, y1: LOB + 3.0, thick: 0.1, mat: 'glass', revealMat: 'steel', doors }); K.wallWithOpenings(a, b, { y0: LOB + 3.0, y1: LCEIL, thick: 0.1 }); };
  glassWall([115.7, 309.0], [123.2, 309.0], [{ u0: 2.45, u1: 4.75, y1: LOB + 2.7, glass: true }]);
  glassWall([110.53, 305.45], [110.53, 307.9], [{ u0: 0.2, u1: 2.0, y1: LOB + 2.35, glass: true }]);
  glassWall([107.22, 305.45], [110.53, 305.45]);
  glassWall([128.78, 305.45], [128.78, 307.9], [{ u0: 0.15, u1: 1.95, y1: LOB + 2.35, glass: true }]);
  glassWall([128.78, 305.45], [131.58, 305.45]);
  for (const [a, b] of [[107.22, 112.94], [126.28, 131.58]]) K.wallWithOpenings([a, 307.9], [b, 307.9], { y0: LOB, y1: LCEIL, thick: 0.15 }); // closed rooms
  // the open storefront pair and the open east double door
  K.doubleGlassDoors([118.15, 311.4], [120.45, 311.4], { y0: LOB, y1: LOB + 2.35, thick: 0.1 });
  K.doubleGlassDoors([131.7, 307.5], [131.7, 305.4], { y0: LOB, y1: LOB + 2.3, thick: 0.1 });
  K.interior(R4(107, 300, 132, 312.5), 3.9, 8.6);
  K.interior(R4(76, 299.9, 140, 331.4), 0, 3.9);
}

function armchair(K, x, z, yaw, y = 0) { // booth chair (reference: local-hicks-reading-room.jpg): mustard bucket seat with side wings on
  // chrome sled legs, a tall tapered patterned back leaning slightly back (local u across, v towards the back)
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [x + u * c + v * s, z - u * s + v * c], F = K.buf('fabric'), Pt = K.buf('pattern'), Ch = K.buf('chrome');
  let p = P(0, -0.02); K.box(F, p[0], y + 0.44, p[1], 0.66, 0.16, 0.6, yaw);
  for (const u of [-0.35, 0.35]) { p = P(u, 0.0); K.box(F, p[0], y + 0.55, p[1], 0.08, 0.38, 0.56, yaw); }
  p = P(0, 0.24); K.box(F, p[0], y + 0.72, p[1], 0.62, 0.4, 0.1, yaw);
  for (const u of [-0.3, 0.3]) {
    p = P(u, 0); K.box(Ch, p[0], y + 0.015, p[1], 0.03, 0.03, 0.62, yaw);
    for (const v of [-0.27, 0.25]) { p = P(u, v); K.box(Ch, p[0], y + 0.19, p[1], 0.03, 0.34, 0.03, yaw); }
  }
  // tapered back: 0.76 wide at y 0.4, 0.56 at y 1.6, 0.09 thick, leaning back 0.06
  const V = (u, yy, v) => { const q = P(u, v); return [q[0], y + yy, q[1]]; }, n = (u, v) => [u * c + v * s, 0, -u * s + v * c];
  const b = [[-0.38, 0.4, 0.285], [0.38, 0.4, 0.285], [0.28, 1.6, 0.345], [-0.28, 1.6, 0.345]];
  const f = b.map(([u, yy, v]) => V(u, yy, v - 0.045)), r = b.map(([u, yy, v]) => V(u, yy, v + 0.045)), H = 1.2;
  const uvF = [[0, 0], [0.76, 0], [0.66, H], [0.1, H]];
  qn(Pt, f[0], f[1], f[2], f[3], n(0, -1), uvF); qn(Pt, r[0], r[1], r[2], r[3], n(0, 1), uvF);
  qn(Pt, f[1], r[1], r[2], f[2], n(1, 0)); qn(Pt, r[0], f[0], f[3], r[3], n(-1, 0)); qn(Pt, f[3], f[2], r[2], r[3], [0, 1, 0]);
  K.collide([P(-0.39, -0.37), P(0.39, -0.37), P(0.39, 0.37), P(-0.39, 0.37)], y, y + 0.75, { surface: 'wood' });
}
function pod(K, x, z, L) { // booth pod: grey divider, patterned panels, an armchair + side table in each bay on both sides
  bx(K, 'part', x - 0.04, 0, z - L / 2, x + 0.04, 1.55, z + L / 2, true, { surface: 'wood' });
  bx(K, 'part2', x - 0.05, 1.15, z - L / 2 - 0.01, x + 0.05, 1.56, z + L / 2 + 0.01); // darker grey top band (photo)
  for (const s of [-1, 1]) for (const dz of [-L * 0.228, L * 0.228]) {
    armchair(K, x + s * 0.5, z + dz, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    K.table(x + s * 1.3, z + dz, { r: 0.4, chairs: 0, seg: 10 });
    if (DEV() < 0.5) laptop(K, x + s * 1.3, z + dz, -s, true); // the user sits inboard (towards the divider)
  }
}
function column(K, x, z) { // square board-formed concrete column flanked by two wide leaning oak-veneer panels (a V opening upwards)
  K.column(x, z, { size: 0.62, y1: CEIL, mat: 'conc', cr: 0.3 });
  const W = K.buf('oak'); // light veneer, grain up the post (u along the height); panels 0.3 thick, 0.6 wide (ref: ~0.5 m deep)
  for (const s of [-1, 1]) {
    const c = (e, top, dz) => [x + s * (top ? 0.92 : 0.49) + e, top ? CEIL : 0, z + dz], H = Math.hypot(CEIL, 0.43);
    for (const e of [-0.15, 0.15]) qn(W, c(e, 0, -0.3), c(e, 0, 0.3), c(e, 1, 0.3), c(e, 1, -0.3), [Math.sign(e), 0, 0], [[0, 0], [0, 0.6], [H, 0.6], [H, 0]]);
    for (const dz of [-0.3, 0.3]) qn(W, c(-0.15, 0, dz), c(0.15, 0, dz), c(0.15, 1, dz), c(-0.15, 1, dz), [0, 0, Math.sign(dz)], [[0, 0.1], [0, 0.4], [H, 0.4], [H, 0.1]]);
  }
  K.collide(rect(x - 0.66, z - 0.3, x + 0.66, z + 0.3), 0, CEIL, { surface: 'wood' });
}
// solid wall from y 0 up to a sloped top (ya at x0, yb at x1) between z0 and z1: stair spines / balustrades; stepped colliders
function slopeWall(K, m, x0, x1, z0, z1, ya, yb, n = 6) {
  const B = K.buf(m), sg = Math.sign(x1 - x0);
  qn(B, [x0, 0, z0], [x1, 0, z0], [x1, yb, z0], [x0, ya, z0], [0, 0, -1]);
  qn(B, [x0, 0, z1], [x1, 0, z1], [x1, yb, z1], [x0, ya, z1], [0, 0, 1]);
  qn(B, [x0, ya, z0], [x1, yb, z0], [x1, yb, z1], [x0, ya, z1], [0, 1, 0]);
  qn(B, [x0, 0, z0], [x0, 0, z1], [x0, ya, z1], [x0, ya, z0], [-sg, 0, 0]);
  qn(B, [x1, 0, z0], [x1, 0, z1], [x1, yb, z1], [x1, yb, z0], [sg, 0, 0]);
  for (let i = 0; i < n; i++) {
    const xa = x0 + ((x1 - x0) * i) / n, xb = x0 + ((x1 - x0) * (i + 1)) / n, t = Math.max(ya + ((yb - ya) * i) / n, ya + ((yb - ya) * (i + 1)) / n);
    K.collide(rect(Math.min(xa, xb), z0, Math.max(xa, xb), z1), 0, t, { surface: 'concrete' });
  }
}
// angled study counter (the plan's reading-court runs): oak top, grey modesty panel on the far side, chairs every ~0.9 m on side s
function counterA(K, x, z, L, a, s = 1, screens = false) {
  const c = Math.cos(a), sn = Math.sin(a), P = (u, v) => [x + u * c - v * sn, z + u * sn + v * c];
  K.box(K.buf('wood'), x, 0.74, z, L, 0.04, 0.6, -a);
  let p = P(0, -s * 0.27); K.box(K.buf('part2'), p[0], 0.37, p[1], L, 0.72, 0.03, -a);
  for (const u of [-L / 2 + 0.02, L / 2 - 0.02]) { p = P(u, 0); K.box(K.buf('part2'), p[0], 0.36, p[1], 0.03, 0.72, 0.56, -a); }
  K.collide([P(-L / 2, -0.3), P(L / 2, -0.3), P(L / 2, 0.3), P(-L / 2, 0.3)], 0, 0.76, { surface: 'wood' });
  const n = Math.max(1, Math.round(L / 0.9)), D = K.buf('device'), S = K.buf('screen');
  for (let i = 0; i < n; i++) {
    const u = -L / 2 + ((i + 0.5) * L) / n;
    p = P(u, s * 0.62); K.chair(p[0], p[1], { yaw: s > 0 ? -a : Math.PI - a, mat: 'pattern' });
    if (screens) { p = P(u, -s * 0.16); K.box(D, p[0], 1.2, p[1], 0.56, 0.34, 0.03, -a); p = P(u, -s * 0.143); K.box(S, p[0], 1.205, p[1], 0.53, 0.31, 0.004, -a); p = P(u, -s * 0.19); K.box(D, p[0], 0.94, p[1], 0.05, 0.36, 0.03, -a); }
    else if (DEV() < 0.5) { p = P(u, s * 0.1); K.box(D, p[0], 0.77, p[1], 0.33, 0.02, 0.23, -a); }
  }
}
// closed door leaf (visual only) proud of a wall face, x0..x1 / z0..z1 its footprint, with a trim head
function shut(K, x0, z0, x1, z1, y = 0) {
  bx(K, 'wood', x0, y, z0, x1, y + 2.2, z1);
  const ex = x1 - x0 > z1 - z0 ? 0.05 : 0, ez = ex ? 0 : 0.05;
  bx(K, 'trim', x0 - ex, y + 2.2, z0 - ez, x1 + ex, y + 2.28, z1 + ez);
}
// laptop (base + lid shell + lit screen) at local seat offset; sv: the side the user sits on (+1 / -1 along the axis a)
function laptop(K, x, z, sv, alongX, h = 0.74) {
  const D = K.buf('device'), S = K.buf('screen'), at = (v) => (alongX ? [x + v * sv, z] : [x, z + v * sv]), yaw = alongX ? Math.PI / 2 : 0;
  let p = at(0); K.box(D, p[0], h + 0.01, p[1], 0.33, 0.02, 0.23, yaw);
  p = at(-0.12); K.box(D, p[0], h + 0.13, p[1], 0.33, 0.22, 0.012, yaw);
  p = at(-0.112); K.box(S, p[0], h + 0.135, p[1], 0.3, 0.19, 0.004, yaw);
}
function monitor(K, x, z, sv, h = 0.74) { // desktop monitor on a foot, facing the user on side sv (along z)
  const D = K.buf('device'), S = K.buf('screen');
  K.box(D, x, h + 0.008, z - sv * 0.18, 0.24, 0.016, 0.18); K.box(D, x, h + 0.2, z - sv * 0.22, 0.05, 0.36, 0.03);
  K.box(D, x, h + 0.46, z - sv * 0.2, 0.56, 0.34, 0.03); K.box(S, x, h + 0.465, z - sv * 0.183, 0.53, 0.31, 0.004);
  K.box(D, x, h + 0.012, z + sv * 0.02, 0.44, 0.015, 0.14); // keyboard
}

// contents: built lazily on approach (meshes), colliders eager through the dry kit
let DEV = rnd(311);
function* contentPlan(K) { // world: a generator (yields between sections), so the mesh pass is built ~6 ms a frame
  // twin stairs (plan): from the stair hall up a first flight west (east) to a landing over the lightwell side, back up a
  // second flight to the lobby alcove; a solid spine between the flights, a balustrade on the hall side
  const st = { tread: 0.27625, maxStep: 0.14, rise: LAND, mat: 'terrazzo', riserMat: 'trim', stringerMat: 'wall', railMat: 'steel' };
  for (const s of [1, -1]) {
    const X = (x) => (s > 0 ? x : MX(x)), XR = (a, b) => (s > 0 ? [a, b] : [MX(b), MX(a)]);
    K.stairs({ ...st, x: X(117.28), z: 304.215, width: 1.85, dir: (-s * Math.PI) / 2 });
    K.stairs({ ...st, x: X(112.86), z: 301.855, width: 1.99, y0: LAND, dir: (s * Math.PI) / 2 });
    let [a, b] = XR(110.62, 112.86); bx(K, 'conc', a, 0, 300.35, b, LAND, 305.25, true, { surface: 'concrete' });
    [a, b] = XR(112.86, 117.28); bx(K, 'wall', a, 0, 300.35, b, LAND, 302.85, true); bx(K, 'wall', a, LAND, 300.35, b, 3.9, 300.86, true);
    slopeWall(K, 'wall', X(112.86), X(117.28), 302.85, 303.29, LAND + 0.9, LOB + 0.9);
    slopeWall(K, 'wall', X(112.86), X(117.28), 305.14, 305.28, LAND + 1.0, 1.0);
    yield;
  }
  // glass rails round the wells and lightwells at the lobby, and along the landings
  const rail = (a, b, y0 = LOB) => K.railing(a, b, { y0, glass: true, mat: 'steel' });
  rail([107.22, 301.05], [110.44, 301.05]); rail([128.78, 301.05], [131.58, 301.05]);
  rail([110.62, 300.83], [117.28, 300.83]); rail([121.94, 300.83], [128.6, 300.83]);
  rail([117.31, 303.29], [117.31, 305.28]); rail([121.91, 303.29], [121.91, 305.28]);
  rail([110.62, 305.31], [117.31, 305.31]); rail([121.91, 305.31], [128.6, 305.31]);
  rail([110.62, 305.2], [112.86, 305.2], LAND); rail([126.36, 305.2], [128.6, 305.2], LAND);
  yield;
  // columns on the plan's 7.92 m grid, with the leaning oak fins (photo); the one inside the east rooms' corner stays plain
  for (const z of [316.1, 324.0]) for (const x of [84, 91.9, 99.8, 107.7, 115.6, 123.6, 131.5]) if (!(z < 320 && x === 131.5)) column(K, x, z);
  column(K, 84, 308.2); K.column(131.5, 316.1, { size: 0.62, y1: CEIL, mat: 'conc' });
  yield;
  // carpet islands (mesh only, 8 mm) under the stacks, study tables, group rooms; the dark booth carpet under the pods
  const rug = (x0, z0, x1, z1) => bx(K, 'carpet', x0, 0, z0, x1, 0.008, z1);
  rug(76.15, 303.45, 91.45, 307.95); rug(76.15, 309.8, 90.6, 330.0); rug(76.15, 300.35, 91.45, 303.22); rug(131.56, 312.06, 139.85, 316.04);
  const rug2 = (x0, z0, x1, z1) => bx(K, 'carpet2', x0, 0, z0, x1, 0.008, z1);
  rug2(94.45, 317.15, 113.0, 322.95); rug2(102.4, 324.8, 113.0, 330.6); rug2(126.2, 324.8, 137.0, 330.6);
  DEV = rnd(311); // deterministic share of desks with a laptop / monitor (same plan in the dry and mesh passes)
  yield;
  // stacks (plan, north-west bay): a single run on each wall, three back-to-back pairs between
  const sh = (p, q) => K.bookshelves(p, q, { h: 2.1, depth: 0.4, shelves: 5 });
  sh([76.2, 307.3], [76.2, 304.5]); yield;
  for (const x of [79.7, 83.8, 87.9]) { sh([x, 304.5], [x, 307.3]); sh([x + 0.02, 307.3], [x + 0.02, 304.5]); yield; }
  sh([91.4, 304.5], [91.4, 307.3]); yield;
  // study tables (west half of the court): computer desks on the front row, laptops on a share of the rest
  for (const [x, z] of [79.0, 87.95].flatMap((x) => [310.9, 313.4, 318.8, 321.3, 326.6, 329.0].map((z) => [x, z])).concat([[95.85, 310.9], [95.85, 313.4]])) {
    K.table(x, z, { w: 1.6, d: 0.8, chairs: 2, chairMat: 'pattern' });
    for (const u of [-0.4, 0.4]) for (const sv of [-1, 1]) { if (z === 310.9) monitor(K, x + u, z + sv * 0.2, sv); else if (DEV() < 0.55) laptop(K, x + u, z + sv * 0.2, sv, false); }
  }
  yield;
  // booth pods (photo) between the column rows and along the curtain wall
  for (const [x, z] of [[103.75, 320.05], [111.65, 320.05], [95.85, 320.05], [103.75, 327.7], [111.65, 327.7], [127.55, 327.7]]) pod(K, x, z, 4.6);
  pod(K, 135.45, 327.7, 3.6);
  yield;
  // angled study counters (plan reading-court runs), the east one with computer screens
  counterA(K, 120.0, 318.9, 5.7, (40.7 * Math.PI) / 180); counterA(K, 126.8, 317.2, 7.2, (50.6 * Math.PI) / 180); counterA(K, 136.2, 321.8, 5.6, (-32 * Math.PI) / 180, 1, true);
  yield;
  // group-study rooms: four along the north wall (inferred), two in the east bay (plan), glass fronts with doors
  K.wallWithOpenings([76, 303.3], [91.6, 303.3], {
    y1: CEIL, thick: 0.15, mat: 'part',
    doors: [0, 1, 2, 3].map((r) => ({ u: r * 3.9 + 0.9, width: 0.95, y1: 2.2 })),
    windows: [0, 1, 2, 3].map((r) => ({ u0: r * 3.9 + 1.6, u1: r * 3.9 + 3.6, y0: 0.9, y1: 2.9, glass: 'glass' })),
  });
  for (const x of [79.9, 83.8, 87.7]) K.wallWithOpenings([x, 300.35], [x, 303.22], { y1: CEIL, thick: 0.12, mat: 'part' });
  for (let r = 0; r < 4; r++) {
    const cx = 76 + r * 3.9 + 1.95;
    K.table(cx, 301.75, { w: 1.8, d: 0.9, chairs: 2, chairMat: 'pattern' }); bx(K, 'paint', cx - 0.9, 0.9, 300.35, cx + 0.9, 2.1, 300.39);
    for (const sv of [-1, 1]) if (DEV() < 0.45) laptop(K, cx, 301.75 + sv * 0.25, sv, false);
  }
  K.wallWithOpenings([131.5, 312], [139.85, 312], {
    y1: CEIL, thick: 0.15, mat: 'part',
    doors: [{ u: 0.9, width: 0.95, y1: 2.2 }, { u: 5.07, width: 0.95, y1: 2.2 }],
    windows: [{ u0: 1.6, u1: 3.8, y0: 0.9, y1: 2.9, glass: 'glass' }, { u0: 5.77, u1: 7.97, y0: 0.9, y1: 2.9, glass: 'glass' }],
  });
  K.wallWithOpenings([131.5, 316.1], [131.5, 312], { y1: CEIL, thick: 0.15, mat: 'part', windows: [{ u0: 0.6, u1: 3.5, y0: 0.9, y1: 2.9, glass: 'glass' }] });
  K.wallWithOpenings([135.67, 312.06], [135.67, 316.04], { y1: CEIL, thick: 0.12, mat: 'part' });
  K.wallWithOpenings([131.5, 316.1], [139.85, 316.1], { y1: CEIL, thick: 0.15, mat: 'part' });
  for (const x of [133.6, 137.75]) {
    K.table(x, 314.05, { w: 2.0, d: 0.9, chairs: 2, chairMat: 'pattern' }); bx(K, 'paint', x - 0.9, 0.9, 315.985, x + 0.9, 2.1, 316.025);
    for (const sv of [-1, 1]) if (DEV() < 0.45) laptop(K, x, 314.05 + sv * 0.25, sv, false);
  }
  yield;
  // closed doors to the office suites / restrooms / lobby rooms (not built: visual leaves only)
  shut(K, 93.5, 308.25, 94.5, 308.29); shut(K, 132.5, 308.25, 133.5, 308.29); shut(K, 135.9, 308.25, 136.9, 308.29);
  shut(K, 110.62, 305.6, 110.66, 307.6); shut(K, 128.56, 306.2, 128.6, 307.6); shut(K, 118.75, 300.35, 120.5, 300.39);
  shut(K, 94.1, 329.085, 95.1, 329.125); shut(K, 96.1, 329.085, 97.1, 329.125);
  shut(K, 111.4, 307.785, 112.4, 307.825, LOB); shut(K, 126.8, 307.785, 127.8, 307.825, LOB);
  yield;
  // lights: 8 (cool daylight along the curtain wall, warm over the court, one over the stair hall)
  for (const x of [104, 116, 128]) K.light(x, 3.0, 328.5, { color: 0xfff0dc, intensity: 11, distance: 14 });
  for (const [x, z] of [[84, 312], [98, 318], [112, 316], [133, 322]]) K.light(x, 3.2, z, { color: 0xffe8cc, intensity: 12, distance: 15 });
  K.light(119.6, 6.5, 303.0, { intensity: 12, distance: 16 });
  for (let x = 102; x <= 128; x += 4) K.lightPool(x, 329.2, 2.2, { color: 0xfff0dc, intensity: 0.25 });
  for (const [x, z] of [[84, 312], [98, 318], [112, 316], [133, 322], [119.6, 313]]) K.lightPool(x, z, 3, { intensity: 0.3 });
  K.lightPool(119.6, 306.5, 2.6, { intensity: 0.3 }); K.lightPool(119.6, 306.6, 2.6, { y: LOB + 0.012, intensity: 0.3 });
}

function solids(B) {
  const out = [];
  FACES.forEach((f, i) => {
    const Dp = FACES[(i + 3) % 4].D, Dn = FACES[(i + 1) % 4].D;
    for (const [u0, u1] of f.arms) {
      const ua = u0 < 1e-6 ? -Dp : u0, ub = u1 > f.L - 1e-6 ? f.L + Dn : u1;
      out.push({ poly: [P2(f, u0, 0), P2(f, u1, 0), P2(f, ub, f.D), P2(f, ua, f.D)], baseY: B, topY: B + 1.1, surface: 'concrete' });
    }
  });
  out.push({ poly: offsetRing(GP, 0.38), baseY: B + YF, topY: B + RAILY, surface: 'concrete' }, { poly: offsetRing(SWL, 0.38), baseY: B + YF, topY: B + RAILY, surface: 'concrete' });
  for (const [x, z] of LAMP_XZ) out.push({ poly: rect(x - 0.2, z - 0.2, x + 0.2, z + 0.2), baseY: B, topY: B + 4.2, surface: 'metal' });
  return out;
}
// world boxes: the pavilion's walls (open S doorway and E door), its roof, and the roof slabs that carry the lawn over the sink
function boxes(B) {
  const o = [], b = (x0, z0, x1, z1, y0, y1, noNav = false) => o.push({ min: [x0, B + y0, z0], max: [x1, B + y1, z1], surface: 'concrete', noNav });
  b(106.6, 299.5, 107.2, 312.8, 0, COP); b(106.6, 299.5, 132.2, 300.1, 0, COP);
  b(131.6, 299.5, 132.2, 305.4, 0, COP); b(131.6, 307.5, 132.2, 312.8, 0, COP); b(131.6, 305.4, 132.2, 307.5, 2.3, COP, true);
  b(106.6, 312.2, 115.7, 312.8, 0, COP); b(122.9, 312.2, 132.2, 312.8, 0, COP);
  b(115.4, 311.2, 115.7, 312.8, 0, COP); b(122.9, 311.2, 123.2, 312.8, 0, COP);
  b(115.7, 311.2, 118.15, 311.5, 0, COP); b(120.45, 311.2, 122.9, 311.5, 0, COP); b(115.7, 311.2, 122.9, 312.8, 2.4, COP, true);
  b(106.6, 299.5, 132.2, 312.8, 4.35, COP, true);
  for (const [x0, x1, z0, z1] of [[72, 144, 296, 300.1], [72, 106.65, 300.1, 331], [132.15, 144, 300.1, 331], [106.65, 132.15, 312.75, 331], [115.7, 122.9, 311.4, 312.75],
    [129.5, 130.4, 331, 335.4], [138.7, 144, 331, 335.4], [130.4, 138.7, 333.8, 335.4], [71.5, 72.5, 331, 335.4]]) b(x0, z0, x1, z1, -0.3, 0, true);
  return o;
}

export async function build(G = {}, zone) {
  void zone;
  // terrain: lift like the loader did, then dig the hidden sink under the reading court (header)
  const TR = G.terrain, sunk = !!(TR && !TR.flat && TR.flattenPoly && TR.footprintBaseY && TR.renderHeightAt);
  let B = 0;
  if (TR && !TR.flat && TR.footprintBaseY) {
    B = TR.footprintBaseY(CLEAR);
    if (TR.flattenPoly) TR.flattenPoly(rect(69.5, 292.7, 147.5, 344.1), B, 5);
    if (sunk) TR.flattenPoly(PIT, B - 4.45, 0.05, { hidden: true, holes: [VOIDW, VOIDE, GPR, SWLR] });
  }
  const Mt = mats(), IM = imats(Mt);
  const KN = new Kit(Mt); pavilion(KN); site(KN);
  const KW = new Kit(Mt); well(KW);
  const KA = new Kit(Mt); ground(KA);
  const KF = farKit(Mt);
  packPlain(KN, KF, KW, KA, /conc|mulch|gcover|joint|soldier|decal|light|pavers|ivy/);
  const near = KN.group(ID + '-near'), far = KF.group(ID + '-far'), wellG = KW.group(ID + '-well'), always = KA.group(ID + '-ground');
  for (const m of near.children) { m.castShadow = !/conc|mulch|gcover|joint|soldier|decal|light/.test(m.name); m.receiveShadow = true; }
  for (const m of wellG.children) { if (!sunk) m.renderOrder = -2; m.receiveShadow = true; m.castShadow = !/pavers|gcover|ivy/.test(m.name); }
  for (const m of always.children) { m.castShadow = false; m.receiveShadow = true; }
  for (const m of far.children) { m.castShadow = false; m.receiveShadow = true; }
  near.add(wellG);
  let lidTris = 0;
  if (!sunk) { // no sink possible (flat terrain): depth-only lid over the garden; the terrain (drawn after it) fails the depth test inside
    const lidB = new Buf(Mt.lid); fillPoly(lidB, GP, LIDY, 1); fillPoly(lidB, SWL, LIDY, 1);
    const lid = lidB.mesh(); lid.name = ID + ':lid'; lid.renderOrder = -1; lid.castShadow = lid.receiveShadow = false;
    near.add(lid); lidTris = lidB.tris;
  }
  // interior shell (near LOD, site frame): court slab, ceilings, perimeter, lobby, cores
  const SK = createInterior({ baseY: HY, meshOnly: true, materials: IM, name: ID + '-shell' });
  shellPlan(SK); const sk = SK.finish();
  SK.group.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  near.add(SK.group);
  const { root } = lodRoot(ID, near, far, C, FAR, always);
  const siteG = new Group(); siteG.name = ID + '-site'; siteG.position.y = B; siteG.add(root);
  const group = new Group(); group.name = ID; group.add(siteG);
  const gradeTrees = [[138.5, 321.2, 'maple', 0.8], [90.5, 325.5, 'oak', 0.9], [100.5, 326, 'linden', 0.8], [140, 337, 'pear', 0.6], [133, 339, 'linden', 0.7], [78, 312, 'oak', 0.8], [82, 300.5, 'maple', 0.7], [115.4, 340.2, 'pear', 0.55], [144.5, 330, 'maple', 0.75], [76, 316.5, 'oak', 0.85], [71.5, 304.5, 'linden', 0.8], [146.5, 318.5, 'maple', 0.7]];
  const wellTrees = [[111.0, 335.0, 'spruce', 0.9, YF + 0.5], [104.6, 338.6, 'maple', 0.65, YF + 0.5], [125.6, 338.4, 'linden', 0.65, YF + 0.5], [93.5, 339.6, 'pear', 0.6, YF + 0.28], [80, 339.4, 'pear', 0.55, YF + 0.28], [86.5, 333.4, 'pear', 0.45, YT]];
  const walkPts = [...gradeTrees.map(([x, z, sp, scale]) => ({ x, z, y: 0, sp, scale })), ...wellTrees.filter((t) => t[2] !== 'spruce').map(([x, z, sp, scale, y]) => ({ x, z, y, sp, scale }))];
  const firPts = wellTrees.filter((t) => t[2] === 'spruce').map(([x, z, , s, y]) => ({ x, z, y, h: 13.5 * s, r: 2.7 * s }));
  const trees = buildWalkTrees({ trees: walkPts });
  siteG.add(trees);
  // the well spruce is a stacked-cone conifer (the shared walk-tree spruce reads as a flat teal cutout)
  const firs = conifers(firPts); if (!sunk) firs.traverse((o) => { if (o.isMesh) o.renderOrder = -2; });
  siteG.add(firs);
  // flat-terrain fallback: trees are drawn with the garden (before the lid) so the sunken trunks and lower crowns are not cut at grade
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false; pump.position.set(C[0], 0, C[1]);
  pump.onBeforeRender = (r, sc, camera) => { if (camera.isPerspectiveCamera) trees.update?.(camera); if (!sunk) trees.traverse((o) => { if (o.isMesh) o.renderOrder = -2; }); };
  siteG.add(pump);
  // colliders, interior boxes, lights, nav corridors: one dry pass of both plans in world y
  const DK = createInterior({ baseY: B + HY, dry: true });
  shellPlan(DK); runPlan(contentPlan(DK)); // world: unsliced (colliders now)
  const dk = DK.finish();
  // world: the build in ~6 ms slices, once (re-entry: same promise)
  let building = null;
  const ibuild = () => (building ??= (async () => {
    const K = createInterior({ baseY: B + HY, meshOnly: true, materials: IM, name: ID + '-interior' });
    await runPlan(contentPlan(K), 4); const { tris } = K.finish(); K.group.userData.tris = tris;
    K.group.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    return { group: K.group };
  })());
  // the six lantern posts light the lawn at night (hifi/night.js lamp term; once per page)
  if (hasDOM && !lampsAdded) { lampsAdded = true; addLampLights(LAMP_XZ.map(([x, z]) => ({ x, y: B + 3.8, z, h: 3.8 }))); }
  const wy = (p) => ({ ...p, y: p.y + B });
  const stats = {
    tris: near.userData.tris + wellG.userData.tris + always.userData.tris + lidTris + firs.userData.tris + sk.tris, draws: near.userData.draws + wellG.userData.draws + always.userData.draws + SK.group.children.length + 2 + (sunk ? 0 : 1),
    trisFar: far.userData.tris + always.userData.tris, drawsFar: far.userData.draws + always.userData.draws, trees: gradeTrees.length + wellTrees.length,
    shellTris: sk.tris, shellDraws: SK.group.children.length, B, sunk,
  };
  group.userData.stats = stats; group.userData.B = B;
  if (typeof console !== 'undefined') console.info('[hicks] base', B.toFixed(2), sunk ? 'hidden sink to ' + (B - 4.45).toFixed(2) : 'no sink (flat terrain)');
  return {
    id: ID,
    replaces: ['way/158307900'],
    footprints: [FP],
    clear: [CLEAR],
    group,
    terrainAware: true,
    solids: [...solids(B), ...walkTreeSolids(walkPts.map(wy)), ...coniferSolids(firPts.map(wy)), ...dk.solids], // trunk colliders appended
    boxes: [...boxes(B), ...dk.boxes],
    interiorBoxes: dk.interiorBoxes,
    interiorFog: 0.12, // hifi/hotspots.js: thin air, so the 64 m court and its curtain wall stay crisp (the ref is clear and bright)
    lights: dk.lights,
    navOpen: [...dk.navOpen, [119.3, 309.8, 119.3, 315, 2.3], [130, 306.45, 134, 306.45, 2.1]],
    interior: { anchor: [119, 316], radius: 120, show: 25, see: 60, entrances: [[119.3, 311.4, B + 1.5], [131.7, 306.45, B + 1.5], [115, 331.4, B - 2.5]], build: ibuild },
    // paving: no grass tufts; R7 adds the sunken garden and east well outlines (+ parapets): grade-level tufts floated over the hole
    noGrass: [PAV, ...PAVED, ...walkNoGrass(WALKS.flatMap(([w, pts]) => clipPath(pts, [69.5, 293.2, 147.5, 344.3]).map((p) => [w, p]))), offsetRing(GP, 0.45), offsetRing(SWL, 0.45), rect(73, 328.4, 129.5, 330.7), rect(70.5, 342.45, 109.5, 344.05), rect(121.3, 342.45, 141.0, 344.05)],
    view: { x: 119.3, z: 323.2, yaw: 0 },
    stats,
    groundHoles: [GP, SWL],
    update() {},
  };
}
