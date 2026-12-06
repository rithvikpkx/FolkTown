// Beering Hall of Liberal Arts and Education (BRNG, OSM way/117147176), 1997, centre (-170, 190). academic-core team (helper h1).
// Massing from the OSM / ArcGIS footprint, LiDAR 30.5 m, drone + eye-level photos (reference/alt/beering):
//  - West block (WB) on University St: 3 storeys of red brick with limestone belt courses, red clay-tile hip roof (flat deck on top);
//  - Tall wing (TW) along the south lawn: 6 storeys + cream attic storey under a tile hip roof, dark curtain-wall strips, SE rounded
//    corner crowned by a white colonnaded drum;
//  - West stair tower with a louvred lantern and pyramidal tile roof; NE block with rooftop penthouse;
//  - Lecture-hall drum (south-east of the WB) with a deep cream cornice and the east porch facing the yellow pencil sculpture.
// Lazy interior (lib/alt-academic-core-beering-interior.js) behind the porch doors, which stand open: the lobby, the main
// corridor along the tall wing's south face with its window nooks and two study alcoves, one classroom; layout inferred.
import { packPlain } from './lib/alt-academic-core-pack.js';
import { createInterior, runPlan } from './lib/interior-kit.js';
import { beeringPlan, beeringInteriorMats, BRI } from './lib/alt-academic-core-beering-interior.js';
import { Group, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';
import {
  Kit, pbr, flat, parallaxGlass, offsetRing, lodRoot, cv, ctex, hasDOM, shrubCluster, bayTexture,
} from './lib/g3-southwest-kit.js';
import { buildWalkTrees } from '../env/trees.js';
import { SEASON } from '../env/season.js';
import { coniferSolids, conifers, walkTreeSolids } from './lib/alt-academic-core-conifer.js';

import { trackPaving } from './lib/alt-academic-core-nograss.js';
let PAVED = []; // this module's thin paving footprints (world), set in site(): loader `noGrass`
const ID = 'beering', C = [-170, 190], FAR = 250;
const FP = [
  [-176.7, 226.8], [-171.2, 226.8], [-167.3, 225.4], [-164.6, 223.6], [-162.4, 221.4], [-160.5, 218.2], [-159.7, 215.0], [-159.1, 211.6],
  [-159.6, 207.8], [-160.7, 204.9], [-162.7, 201.8], [-165.2, 199.5], [-165.2, 197.9], [-165.2, 195.2], [-165.3, 190.7], [-135.5, 190.7],
  [-133.8, 190.3], [-132.9, 189.3], [-132.2, 188.2], [-132.2, 178.7], [-131.0, 178.7], [-131.0, 171.5], [-176.9, 171.6], [-176.9, 155.2],
  [-177.0, 152.7], [-183.8, 152.7], [-189.2, 152.7], [-192.3, 152.7], [-206.4, 152.8], [-206.2, 228.1], [-191.3, 228.1], [-189.0, 228.1],
  [-185.0, 228.1], [-176.7, 228.0],
];
const D2R = Math.PI / 180;
const arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + ((a1 - a0) * i) / n) * D2R; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

// ---- west block ----
const WX0 = -206.2, WX1 = -176.8, WZ0 = 152.6, WZ1 = 227.9, W_EAVE = 13.6, W_RIDGE = 18.4;
const GF = [1.9, 3.85], F2 = [5.3, 7.5], F3 = [9.0, 11.3];
// ---- tall wing / tower / NE block ----
// Tall wing (TW) x -176.8..-133.1 along the south lawn (6 storeys + attic). The square stair/office tower with the lantern rises
// through the WB roof at x -195.3..-176.8 (ortho: pyramid roof square directly west of the TW, south face flush with the TW's).
const TX0 = -176.8, TX1 = -133.1, TZ0 = 171.4, TZ1 = 189.6;
const FLOORS = [4.8, 8.55, 12.3, 16.05, 19.8], T_TOP = 24.25, T_ROOF = 24.1;
const CC = [-136.2, 186.1], CR = 4.0;
const CORNER = arc(CC[0], CC[1], CR, 118.3, -38.8, 8); // south face end -> east face start
const SX_END = CORNER[0][0], EZ_START = CORNER[CORNER.length - 1][1];
const NX0 = -144, NX1 = -131.2, NZ1 = 178.6, N_TOP = 28.6, N_COP = 28.9; // NE block (z TZ0..NZ1), one tall storey above the TW
const RX0 = -195.3, RX1 = -176.8; // tower x (z TZ0..TZ1)
const R_TOP = 29.0, R_COP = 29.3, LAN = 31.2;
const ATT = [-176.8, 171.4, -144, 183.3], ATT_TOP = 27.2; // cream attic storey, set back 6.3 m from the south face
// curtain strips on the TW south face (photo w02: 5 equal strips + a wider 6th next to the corner), punched columns before the corner
const STRIPS = [[-174.4, 2.8], [-169.0, 2.8], [-163.6, 2.8], [-158.2, 2.8], [-152.8, 2.8], [-145.1, 5.0]];
const PUNCH = [-141.3, -139.4];
const LOBBY_X = -165.25; // east face of the lobby/drum block (TW south face below D_COR is hidden west of this)
// ---- lecture-hall drum ----
const DARC = [[-165.2, 199.5], [-163.7, 200.8], [-162.4, 202.3], [-161.3, 204.1], [-160.4, 206.0], [-159.8, 208.1], [-159.5, 210.2], [-159.4, 212.3],
  [-159.7, 214.4], [-160.2, 216.3], [-160.9, 218.1], [-161.9, 219.9], [-163.2, 221.5], [-164.6, 223.0], [-166.3, 224.3], [-168.2, 225.3], [-170.2, 226.1],
  [-172.2, 226.6], [-174.2, 226.8]];
const DRUM = [[-176.8, 189.6], [-165.25, 189.6], ...DARC, [-176.8, 226.8]];
const D_WALL = 8.7, D_COR = 9.75, D_ROOF = 9.6;
const TW_RING = [[TX0, TZ0], [NX1, TZ0], [NX1, NZ1], [TX1, NZ1], ...CORNER.slice().reverse(), [RX0, TZ1]];
const TW_TOPR = [[TX0, TZ0], [NX0, TZ0], [NX0, NZ1], [TX1, NZ1], ...CORNER.slice().reverse(), [TX0, TZ1]];
const PENCIL = [-158.6, 192.4];

function signTex() {
  if (!hasDOM) return null;
  const c = cv(512, 192), g = c.getContext('2d');
  g.fillStyle = '#1d1d1f'; g.fillRect(0, 0, 512, 192);
  g.fillStyle = '#c9a457'; g.fillRect(0, 0, 512, 10);
  g.fillStyle = '#f2efe6'; g.textAlign = 'center';
  g.font = 'bold 46px Georgia, serif'; g.fillText('Beering Hall', 256, 82);
  g.font = '24px Georgia, serif'; g.fillText('of Liberal Arts and Education', 256, 126);
  g.fillStyle = '#c9a457'; g.font = 'bold 18px sans-serif'; g.fillText('PURDUE UNIVERSITY', 256, 166);
  return ctex(c);
}
function pavingTex() {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#c3bdb1'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${90 + (i % 40)},${88 + (i % 30)},${80 + (i % 20)},0.08)`; g.fillRect((i * 97) % 256, (i * 57) % 256, 2, 2); }
  g.strokeStyle = '#9d978b'; g.lineWidth = 2;
  for (let p = 0; p <= 256; p += 128) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); }
  return ctex(c);
}

function mats() {
  const brick = pbr('hifi/beering/brick', { color: 0xb09a8c, ns: 0.9 });
  const Std = brick.constructor;
  return {
    brick,
    brickD: pbr('hifi/beering/brick', { color: 0x7e685c, ns: 0.9 }),
    stone: pbr('hifi/beering/stone', { color: 0xf1e9d8, ns: 0.4 }),
    cream: pbr('hifi/beering/stone', { color: 0xe9dfc8, ns: 0.25 }),
    white: flat(0xf1efe9, { roughness: 0.6 }),
    tile: pbr('hifi/beering/tile', { color: 0xffffff, ns: 0.85 }),
    roofW: flat(0xd6d6d1, { roughness: 0.9 }),
    eave: flat(0x4b3a2f, { roughness: 0.7 }),
    bronze: flat(0x4a5a4c, { roughness: 0.5, metalness: 0.6 }),
    conc: flat(0xb9b3a7, { roughness: 0.9 }),
    glass: parallaxGlass({ color: 0x46525e, room: [2.5, 3.75, 5.0], lit: 0.28, blinds: 0.55, fresnel: 1.3, seed: 21, name: 'brng_glass' }),
    cglass: parallaxGlass({ color: 0x232c35, room: [2.0, 3.75, 6.0], lit: 0.22, blinds: 0.3, fresnel: 1.35, seed: 22, name: 'brng_curtain' }),
    gglass: parallaxGlass({ color: 0x35434f, room: [3.4, 3.6, 6.2], lit: 0.72, strength: 1.2, blinds: 0.1, fresnel: 1.25, seed: 23, name: 'brng_lobby' }),
    frame: flat(0x3b3c3d, { roughness: 0.45, metalness: 0.45 }),
    spandrel: flat(0x262b30, { roughness: 0.45, metalness: 0.4 }),
    louvre: flat(0x2b2d2f, { roughness: 0.6, metalness: 0.3 }),
    door: flat(0x3e4248, { roughness: 0.48, metalness: 0.45 }),
    metal: flat(0xb9bcbe, { roughness: 0.45, metalness: 0.5 }),
    iron: flat(0x1b1c1e, { roughness: 0.5, metalness: 0.6 }),
    light: flat(0xfff5dc, { extra: { emissive: 0xffecc4, emissiveIntensity: 1.6 } }),
    pencil: flat(0xf1bf1a, { roughness: 0.55 }),
    wood: flat(0xd9b07c, { roughness: 0.8 }),
    eraser: flat(0xe7a0a6, { roughness: 0.8 }),
    paving: hasDOM ? new Std({ map: pavingTex(), roughness: 0.92, side: 2 }) : flat(0xc3bdb1, { roughness: 0.95 }),
    soil: flat(0x3b2f24, { roughness: 1 }),
    mulch: flat(0x5a3d2a, { roughness: 1 }),
    shrub: flat(0x34502a, { roughness: 0.96 }),
    shrub2: flat(0x2a4424, { roughness: 0.96 }),
    sign: hasDOM ? new Std({ map: signTex(), roughness: 0.6, side: 2 }) : flat(0x1d1d1f),
    farB: hasDOM ? new Std({ map: bayTexture({ wall: '#8e5547', win: '#2a3139', frame: '#d8cfbd', wx: [0.27, 0.73], wy: [0.36, 0.88], band: { color: '#cbbfa8', y0: 0.0, y1: 0.06 } }), roughness: 0.9, side: 2 }) : flat(0x8e5547),
    farS: hasDOM ? new Std({ map: bayTexture({ wall: '#8e5547', win: '#262d35', frame: '#3a3d40', wx: [0.22, 0.78], wy: [0.0, 1.0] }), roughness: 0.9, side: 2 }) : flat(0x3a3f45),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// helpers
const op = (uc, w, v0, v1, o = {}) => ({
  u0: uc - w / 2, u1: uc + w / 2, v0, v1, depth: o.d ?? 0.2, glass: o.glass ?? 'glass', frame: o.frame ?? 'frame', fw: o.fw ?? 0.05,
  mull: o.mull, tran: o.tran, overlay: o.overlay, recessMat: o.rm, noSillFace: o.noSill,
  sill: o.sill === false ? undefined : (o.sill ?? { mat: 'stone', h: 0.12, out: 0.06, ext: 0.06 }), head: o.head,
});
// a box proud of the wall face from u0..u1, v0..v1, projecting `out` (works on any wall direction)
function proud(K, W, mat, u0, u1, v0, v1, out, s = 1) {
  const A = W.P(u0, 0, 0), B = W.P(u1, 0, 0);
  K.obox(mat, [A[0], A[2]], [B[0], B[2]], out, v0, v1, { off: out / 2, s });
}
// wall + stone courses [y0, y1, out] interrupted automatically where an opening crosses them
function wallC(K, a, b, o, courses = []) {
  const W = K.wall(a, b, o); if (!W) return W;
  for (const [c0, c1, out, mat = 'stone'] of courses) {
    if (c1 <= (o.y0 ?? 0) + 1e-3 || c0 >= o.y1 - 1e-3) continue;
    const y0 = Math.max(c0, o.y0 ?? 0), y1 = Math.min(c1, o.y1);
    const cuts = (o.ops || []).filter((p) => p.v0 < y1 - 1e-3 && p.v1 > y0 + 1e-3).map((p) => [p.u0 - 0.02, p.u1 + 0.02]).sort((p, q) => p[0] - q[0]);
    let u = -(o.ext0 ?? out); const uEnd = W.L + (o.ext1 ?? out);
    for (const [k0, k1] of cuts) { if (k0 > u + 1e-3) proud(K, W, mat, u, Math.min(k0, uEnd), y0, y1, out, 0.5); u = Math.max(u, k1); }
    if (u < uEnd - 1e-3) proud(K, W, mat, u, uEnd, y0, y1, out, 0.5);
  }
  return W;
}
const SU = 1, SV = 0.926; // brick texture: 1.0 m x 1.08 m per tile
const BR = (y0, y1, ops = [], extra = {}) => ({ y0, y1, ops, mat: 'brick', su: SU, sv: SV, ...extra });
// lamp: Purdue black post lantern (~4.75 m)
function lamp(K, x, z) {
  K.cyl('iron', x, z, 0.21, 0, 0.62, 8, { r1: 0.17 });
  K.cyl('iron', x, z, 0.075, 0.62, 3.7, 8, { caps: false, r1: 0.06 });
  K.cyl('iron', x, z, 0.12, 3.7, 3.86, 8, { r1: 0.2 });
  K.cyl('light', x, z, 0.19, 3.86, 4.44, 8, { caps: false, r1: 0.23 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; K.box('iron', x + Math.cos(a) * 0.2 - 0.015, 3.86, z + Math.sin(a) * 0.2 - 0.015, x + Math.cos(a) * 0.2 + 0.015, 4.44, z + Math.sin(a) * 0.2 + 0.015); }
  K.cyl('iron', x, z, 0.28, 4.44, 4.66, 8, { r1: 0.06 });
  K.cyl('iron', x, z, 0.03, 4.66, 4.8, 6);
}
// row of inverted-U bike racks from (x0,z) along +x, each U spanning dz
function bikeRacks(K, x0, z, n, dz = 0.8, pitch = 0.9) {
  for (let i = 0; i < n; i++) {
    const x = x0 + i * pitch;
    for (const s of [-1, 1]) K.box('iron', x - 0.025, 0, z + (s * dz) / 2 - 0.025, x + 0.025, 0.86, z + (s * dz) / 2 + 0.025);
    K.box('iron', x - 0.025, 0.86, z - dz / 2 - 0.025, x + 0.025, 0.91, z + dz / 2 + 0.025);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
function westBlock(K) {
  const C3 = [[0, 0.75, 0.05], [1.75, 1.9, 0.05], [4.1, 4.6, 0.07], [8.6, 8.75, 0.05]];
  const cols = (us, rows, skip = () => false) => {
    const o = [];
    for (const u of us) for (const [i, [v0, v1]] of rows.entries()) if (!skip(u, i)) o.push(op(u, 1.2, v0, v1, { tran: [0.74] }));
    return o;
  };
  // west facade on University St: 30 bays at 2.5 m, brick pilasters every second bay
  {
    const us = Array.from({ length: 30 }, (_, k) => 1.45 + 2.5 * k);
    const W = wallC(K, [WX0, WZ0], [WX0, WZ1], BR(0, W_EAVE, cols(us, [GF, F2, F3]), { normal: [-1, 0] }), C3);
    for (let k = 1; k < 15; k++) { const u = 0.2 + 5 * k; proud(K, W, 'brick', u - 0.32, u + 0.32, 0.75, 12.55, 0.14); }
    proud(K, W, 'brick', -0.14, 0.5, 0.75, 12.55, 0.14); proud(K, W, 'brick', W.L - 0.5, W.L + 0.14, 0.75, 12.55, 0.14);
  }
  // south facade (Mathews Hall loop), photo w02: 4 windows | entrance bay with small square windows over a stone portal | 2 windows
  {
    const us = [1.7, 4.5, 7.3, 10.1, 23.4, 26.6];
    const ops = cols(us, [GF, F2, F3]);
    for (const u of [13.6, 16.5, 19.4]) for (const [v0, v1] of [F2, F3]) ops.push(op(u, 0.85, (v0 + v1) / 2 - 0.42, (v0 + v1) / 2 + 0.42, { sill: false }));
    ops.push(op(16.5, 3.4, 0, 3.2, { glass: 'gglass', d: 0.5, mull: [0.5], tran: [0.8], rm: 'stone', sill: false, noSill: true }));
    const W = wallC(K, [WX0, WZ1], [WX1, WZ1], BR(0, W_EAVE, ops, { normal: [0, 1] }), C3);
    proud(K, W, 'stone', 14.3, 14.75, 0, 4.0, 0.14); proud(K, W, 'stone', 18.25, 18.7, 0, 4.0, 0.14); proud(K, W, 'stone', 14.3, 18.7, 3.25, 4.0, 0.14);
    K.box('white', WX0 + 13.4, 3.85, WZ1, WX0 + 19.6, 4.2, WZ1 + 2.3);
    K.box('eave', WX0 + 13.4, 3.8, WZ1 + 2.2, WX0 + 19.6, 4.22, WZ1 + 2.32);
    for (const u of [11.9, 21.1]) proud(K, W, 'brick', u - 0.32, u + 0.32, 0.75, 12.55, 0.16);
    for (const u of [0.25, W.L - 0.25]) proud(K, W, 'brick', u - 0.4, u + 0.4, 0.75, 12.55, 0.14);
    for (const u of [13.85, 19.15]) { const p = W.P(u, 0, 0.18); K.box('light', p[0] - 0.13, 2.6, p[2] - 0.1, p[0] + 0.13, 3.1, p[2] + 0.1); }
    K.box('paving', WX0 + 13.0, 0, WZ1, WX0 + 20.0, 0.05, WZ1 + 2.6, { skip: ['bottom'], s: 0.3 });
  }
  // north facade (service drive): entrance
  {
    const us = Array.from({ length: 11 }, (_, k) => 1.6 + 2.6 * k);
    const ops = cols(us, [GF, F2, F3], (u, i) => i === 0 && Math.abs(u - 12.4) < 1.8);
    ops.push(op(12.4, 3.2, 0, 3.3, { glass: 'gglass', d: 0.4, mull: [0.33, 0.67], tran: [0.78], rm: 'stone', sill: false, noSill: true }));
    const W = wallC(K, [WX1, WZ0], [WX0, WZ0], BR(0, W_EAVE, ops, { normal: [0, -1] }), C3);
    proud(K, W, 'stone', 10.4, 10.8, 0, 4.1, 0.12); proud(K, W, 'stone', 14.0, 14.4, 0, 4.1, 0.12);
    K.box('white', WX1 - 15.0, 3.7, WZ0 - 1.8, WX1 - 9.8, 4.1, WZ0);
    for (const u of [3.3, 8.5, 16.3, 21.5, 26.7]) proud(K, W, 'brick', u - 0.3, u + 0.3, 0.75, 12.55, 0.14);
    K.box('paving', WX1 - 15.6, 0, WZ0 - 2.4, WX1 - 9.2, 0.04, WZ0, { skip: ['bottom'], s: 0.3 });
  }
  // east face: visible south of the drum, above the drum, and north of the tower
  wallC(K, [WX1, WZ1], [WX1, 226.8], BR(0, W_EAVE, [], { normal: [1, 0] }), C3);
  wallC(K, [WX1, 226.8], [WX1, TZ1], BR(D_COR - 0.1, W_EAVE, Array.from({ length: 14 }, (_, k) => op(1.6 + 2.6 * k, 1.2, F3[0], F3[1], { tran: [0.74] })), { normal: [1, 0] }), C3);
  wallC(K, [WX1, TZ0], [WX1, WZ0], BR(0, W_EAVE, cols(Array.from({ length: 7 }, (_, k) => 1.4 + 2.6 * k), [GF, F2, F3]), { normal: [1, 0] }), C3);
  // frieze, eave, roof
  const R = rect(WX0, WZ0, WX1, WZ1);
  K.band('stone', R, 12.55, 12.95, 0.07, { s: 0.5 });
  K.band('brick', R, 12.95, W_EAVE, 0.0, { s: 1, top: false, bottom: false });
  K.hipRect('tile', WX0, WZ0, WX1, WZ1, W_EAVE, 0.48, { oh: 0.85, fascia: 'eave', fh: 0.32, soffit: 'eave', ridgeMax: W_RIDGE, s: 1 / 2.2 });
  const run = (W_RIDGE - W_EAVE) / 0.48, ix0 = WX0 - 0.85 + run, ix1 = WX1 + 0.85 - run, iz0 = WZ0 - 0.85 + run, iz1 = WZ1 + 0.85 - run;
  K.box('roofW', ix0, W_RIDGE - 0.05, iz0, ix1, W_RIDGE + 0.06, iz1, { skip: ['bottom'] });
  K.band('metal', rect(ix0, iz0, ix1, iz1), W_RIDGE - 0.02, W_RIDGE + 0.14, 0.03, { bottom: false });
  for (const z of [194, 202, 210]) K.box('metal', -194.0, W_RIDGE + 0.06, z, -189.0, W_RIDGE + 1.4, z + 3.0);
  K.box('metal', -193, W_RIDGE + 0.06, 164.5, -190, W_RIDGE + 0.9, 167.5);
}

// tall wing + west tower + NE block
function tallWing(K) {
  const C6 = [[0, 0.8, 0.05], [4.3, 4.8, 0.07], [19.35, 19.8, 0.09], [23.4, 23.7, 0.13]];
  const CS = FLOORS.slice(1, 4).map((y) => [y + 0.62, y + 0.72, 0.03]); // thin stone lines on the piers, one per floor
  const CR7 = [[27.3, 27.6, 0.08]];
  const ALL = [...C6, ...CS];
  const floorWins = (u, w = 1.0, o = {}) => {
    const r = [op(u, w, 1.3, 3.6, { tran: [0.7], ...o })];
    for (const y of FLOORS) r.push(op(u, w, y + 0.75, y + 2.65, o));
    return r;
  };
  const lvl7 = (u, w = 1.0, v1 = 26.3) => op(u, w, 24.3, v1, { sill: { mat: 'stone', h: 0.1, out: 0.05 } });
  // ---- south face: six dark curtain strips (floors 2-5), punched windows on floor 6 and the ground floor, two punched columns ----
  {
    const ops = [];
    for (const [i, [xc, w]] of STRIPS.entries()) {
      const wide = w > 3, v0 = i < 2 ? D_COR + 0.6 : 5.5, ov = [];
      for (const y of FLOORS.slice(1, 4)) if (y - 0.45 > v0) ov.push({ mat: 'spandrel', v0: y - 0.45, v1: y + 0.55 }, { mat: 'frame', v0: y - 0.5, v1: y - 0.43, d: 0.03 }, { mat: 'frame', v0: y + 0.53, v1: y + 0.6, d: 0.03 });
      const mull = wide ? [0.25, 0.5, 0.75] : [0.5];
      for (const y of FLOORS.slice(1, 4).concat([FLOORS[0]])) if (y + 1.75 > v0) ov.push({ mat: 'frame', v0: y + 1.72, v1: y + 1.78, d: 0.03 });
      ops.push({ ...op(xc, w, v0, 19.3, { glass: 'cglass', d: 0.28, fw: 0.06, mull, overlay: ov, rm: 'stone', sill: { mat: 'stone', h: 0.16, out: 0.08, ext: 0.1 } }), x: xc });
      const f6 = wide ? [-1.6, 0, 1.6] : [-0.75, 0.75];
      for (const d of f6) ops.push({ ...op(xc + d, 0.9, FLOORS[4] + 0.75, FLOORS[4] + 2.65, { sill: { mat: 'stone', h: 0.1, out: 0.05 } }), x: xc + d });
      if (xc - w / 2 > LOBBY_X) for (const d of f6) ops.push({ ...op(xc + d, 0.9, 1.3, 3.6, { tran: [0.7] }), x: xc + d });
    }
    for (const x of PUNCH) for (const o of floorWins(0, 0.95)) ops.push({ ...o, x });
    // ops carry their world x centre; map to wall u for each segment
    const seg = (x0, x1, y0, ext0, ext1) => {
      const mapped = ops.filter((o) => o.x > x0 && o.x < x1).map((o) => { const w = o.u1 - o.u0, c = o.x - x0; return { ...o, u0: c - w / 2, u1: c + w / 2 }; });
      return wallC(K, [x0, TZ1], [x1, TZ1], BR(y0, T_TOP, mapped, { normal: [0, 1], ext0, ext1 }), ALL);
    };
    seg(TX0, LOBBY_X, D_COR - 0.15, 0.06, 0);
    seg(LOBBY_X, SX_END, 0, 0, 0);
  }
  // ---- rounded SE corner: 8 facets, windows on alternate facets ----
  for (let i = 0; i + 1 < CORNER.length; i++) {
    const a = CORNER[i], b = CORNER[i + 1], m = [(a[0] + b[0]) / 2 - CC[0], (a[1] + b[1]) / 2 - CC[1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ops = i % 2 === 1 ? floorWins(L / 2, 0.9) : [];
    wallC(K, a, b, BR(0, T_TOP, ops, { normal: m, ext0: 0.02, ext1: 0.02 }), ALL);
  }
  // ---- east face of TW (between the corner and the NE block) ----
  wallC(K, [TX1, EZ_START], [TX1, NZ1], BR(0, T_TOP, floorWins((EZ_START - NZ1) / 2), { normal: [1, 0], ext1: 0 }), ALL);
  // ---- north face of TW: paired punched windows ----
  {
    const ops = [];
    for (let k = 0; k < 9; k++) { const uc = 1.8 + 3.6 * k; ops.push(...floorWins(uc - 0.62), ...floorWins(uc + 0.62)); }
    wallC(K, [NX0, TZ0], [TX0, TZ0], BR(0, T_TOP, ops, { normal: [0, -1], ext0: 0, ext1: 0 }), ALL);
  }
  // TW coping, roof, parapet inner face, terrace plant
  K.band('stone', TW_TOPR, T_TOP, T_TOP + 0.2, 0.08, { s: 0.5 });
  K.cap('roofW', TW_TOPR, T_ROOF, 0.5);
  K.ringWalls('brickD', offsetRing(TW_TOPR, -0.3), T_ROOF, T_TOP + 0.2, 1);
  for (const x of [-170, -160, -150]) { K.box('metal', x - 1.2, T_ROOF, 185.4, x + 1.2, T_ROOF + 0.9, 186.8); K.box('metal', x - 0.35, T_ROOF + 0.9, 185.75, x + 0.35, T_ROOF + 1.2, 186.45); }

  // ---- NE block: one tall storey above the TW, rooftop penthouse with a steel frame ----
  {
    const NC = [...ALL, [28.0, 28.6, 0.07]];
    const e = []; for (const u of [1.9, 5.3]) e.push(...floorWins(u), lvl7(u));
    wallC(K, [NX1, NZ1], [NX1, TZ0], BR(0, N_TOP, e, { normal: [1, 0] }), NC);
    const n = []; for (let k = 0; k < 4; k++) { const u = 1.6 + 3.2 * k; n.push(...floorWins(u), lvl7(u)); }
    wallC(K, [NX1, TZ0], [NX0, TZ0], BR(0, N_TOP, n, { normal: [0, -1] }), NC);
    wallC(K, [TX1, NZ1], [NX1, NZ1], BR(0, N_TOP, [], { normal: [0, 1], ext0: 0 }), NC);
    const s = []; for (let k = 0; k < 4; k++) s.push(lvl7(1.6 + 3.0 * k));
    wallC(K, [NX0, NZ1], [TX1, NZ1], BR(T_TOP, N_TOP, s, { normal: [0, 1], ext1: 0 }), [[28.0, 28.6, 0.07]]);
    wallC(K, [NX0, TZ0], [NX0, NZ1], BR(26.5, N_TOP, [], { normal: [-1, 0] }), [[28.0, 28.6, 0.07]]);
    const NR = rect(NX0, TZ0, NX1, NZ1);
    K.band('stone', NR, N_TOP, N_COP, 0.1, { s: 0.5 });
    K.cap('roofW', NR, N_TOP + 0.05, 0.5);
    const PR = rect(-141.5, 172.4, -134.5, 177.6);
    K.prism('brick', PR, N_TOP, 31.6, { top: null, s: 1 });
    K.band('stone', PR, 31.6, 31.9, 0.06, { s: 0.5 });
    K.cap('roofW', PR, 31.9, 0.5);
    K.box('door', -138.9, N_TOP, 177.6, -137.9, N_TOP + 2.2, 177.64);
    const F = rect(-141.9, 172.0, -134.1, 178.0);
    for (const [x, z] of F) K.box('metal', x - 0.09, 31.9, z - 0.09, x + 0.09, 33.6, z + 0.09);
    for (let i = 0; i < 4; i++) { const p = F[i], q = F[(i + 1) % 4]; for (const y of [32.7, 33.45]) K.box('metal', Math.min(p[0], q[0]) - 0.07, y, Math.min(p[1], q[1]) - 0.07, Math.max(p[0], q[0]) + 0.07, y + 0.15, Math.max(p[1], q[1]) + 0.07); }
  }

  // ---- west tower: stone-framed central bay, window pairs at the edges, louvred lantern, pyramidal tile roof ----
  {
    const TC = [...ALL, ...CR7];
    const rows = (u, w, o = {}) => { const r = []; for (const y of FLOORS) if (y >= 12.3) r.push(op(u, w, y + 0.75, y + 2.65, o)); r.push(op(u, w, 24.3, 26.5, o)); return r; };
    const face = (L) => { const c = L / 2, r = []; for (const u of [c - 0.95, c + 0.95]) r.push(...rows(u, 1.2, { sill: false })); for (const u of [2.0, 3.6, L - 3.6, L - 2.0]) r.push(...rows(u, 1.0)); return r; };
    const frame = (W, v0) => {
      const c = W.L / 2;
      for (const s of [-1, 1]) proud(K, W, 'stone', c + s * 2.25 - 0.3, c + s * 2.25 + 0.3, v0, 27.3, 0.2, 0.5);
      proud(K, W, 'stone', c - 0.2, c + 0.2, v0, 26.9, 0.08, 0.5);
      for (const y of [...FLOORS.filter((f) => f >= 12.3), 23.55]) if (y + 0.6 > v0) proud(K, W, 'stone', c - 1.95, c + 1.95, y + 0.55, y + 0.75, 0.12, 0.5);
      proud(K, W, 'stone', c - 2.55, c + 2.55, 26.6, 27.3, 0.16, 0.5);
    };
    let W = wallC(K, [RX1, TZ0], [RX0, TZ0], BR(12.9, R_TOP, face(RX1 - RX0), { normal: [0, -1], ext0: 0 }), TC); frame(W, 13.6);
    W = wallC(K, [RX0, TZ1], [RX1, TZ1], BR(12.9, R_TOP, face(RX1 - RX0), { normal: [0, 1], ext1: 0 }), TC); frame(W, 13.6);
    W = wallC(K, [RX0, TZ0], [RX0, TZ1], BR(12.9, R_TOP, face(TZ1 - TZ0), { normal: [-1, 0] }), TC); frame(W, 13.6);
    // east face (above the TW roof, south of the attic)
    wallC(K, [RX1, TZ1], [RX1, TZ0], BR(T_ROOF, R_TOP, [op(3.0, 1.0, T_ROOF + 0.15, 26.4, { glass: 'door', sill: false }), lvl7(1.3, 1.0, 26.5)], { normal: [1, 0], ext0: 0, ext1: 0 }), CR7);
    const TR = rect(RX0, TZ0, RX1, TZ1);
    K.band('stone', TR, R_TOP, R_COP, 0.13, { s: 0.5 });
    K.cap('roofW', TR, R_COP, 0.5);
    // lantern: dark louvres behind square white posts, white band on top
    const LR = rect(RX0 + 0.6, TZ0 + 0.6, RX1 - 0.6, TZ1 - 0.6);
    K.ringWalls('louvre', LR, R_COP, LAN, 1);
    for (let i = 0; i < 4; i++) {
      const p = LR[i], q = LR[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(L / 1.45);
      for (let k = 0; k < n; k++) { const t = k / n, x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t; K.box('white', x - 0.17, R_COP, z - 0.17, x + 0.17, LAN, z + 0.17); }
      const o = offsetRing(LR, 0.04); const a = o[i], b = o[(i + 1) % 4];
      for (let y = R_COP + 0.2; y < LAN - 0.45; y += 0.24) K.obox('louvre', a, b, 0.05, y, y + 0.06);
    }
    K.band('white', LR, LAN - 0.35, LAN, 0.12, { s: 0.5 });
    K.hipRect('tile', RX0, TZ0, RX1, TZ1, LAN, 0.42, { oh: 0.8, fascia: 'white', fh: 0.3, soffit: 'white', s: 1 / 2.2 });
  }

  // ---- cream attic storey under a tile hip roof (set back from the south face) ----
  {
    const [x0, z0, x1, z1] = ATT, AV = [25.0, 26.4];
    const aw = (L, n, p) => Array.from({ length: n }, (_, k) => op((L - (n - 1) * p) / 2 + k * p, 1.1, AV[0], AV[1], { frame: 'white', sill: { mat: 'cream', h: 0.08, out: 0.04 } }));
    const cr = { mat: 'cream', su: 0.5, sv: 0.5 };
    K.wall([x0, z1], [x1, z1], { y0: T_ROOF, y1: ATT_TOP, ops: aw(x1 - x0, 13, 2.5), ...cr, normal: [0, 1] });
    K.wall([x1, z0], [x0, z0], { y0: T_TOP + 0.2, y1: ATT_TOP, ops: aw(x1 - x0, 13, 2.5), ...cr, normal: [0, -1] });
    K.wall([x1, z1], [x1, NZ1], { y0: T_ROOF, y1: ATT_TOP, ops: aw(z1 - NZ1, 1, 1), ...cr, normal: [1, 0] });
    K.band('white', rect(x0, z0, x1, z1), ATT_TOP - 0.45, ATT_TOP, 0.06, { s: 0.5 });
    K.hipRect('tile', x0, z0, x1, z1, ATT_TOP, 0.4, { oh: 0.55, fascia: 'white', fh: 0.22, soffit: 'white', s: 1 / 2.2 });
  }
  // ---- white colonnaded drum on the rounded corner ----
  {
    const [cx, cz] = CC;
    K.cyl('white', cx, cz, CR + 0.15, T_TOP, T_TOP + 0.35, 32);
    K.cyl('louvre', cx, cz, 3.0, T_TOP + 0.35, 27.0, 16, { caps: false });
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; const x = cx + Math.cos(a) * 3.7, z = cz + Math.sin(a) * 3.7; K.cyl('white', x, z, 0.19, T_TOP + 0.35, 27.0, 8, { caps: false, r1: 0.16 }); K.cyl('white', x, z, 0.26, 26.8, 27.0, 8); }
    K.cyl('white', cx, cz, 4.3, 27.0, 27.8, 32);
    K.cyl('white', cx, cz, 4.0, 27.8, 28.0, 32, { r1: 3.4 });
  }
}

// lecture-hall drum: brick, stone courses, deep cream cornice; east porch facing the pencil lawn
function drum(K) {
  const C = [[0, 0.75, 0.05], [3.9, 4.3, 0.06], [7.6, 7.75, 0.04]];
  // east porch wall (x = -165.25, z 189.6..199.5)
  // the centre door pairs stand open into the lazy interior (no glass there); the side bays and the transom keep the lobby glass
  const GOV = [{ mat: 'gglass', u0: 0.55, u1: 3.19, v0: 0, v1: 4.0 }, { mat: 'gglass', u0: 6.71, u1: 9.35, v0: 0, v1: 4.0 }, { mat: 'gglass', u0: 3.19, u1: 6.71, v0: 3.04, v1: 4.0 }];
  const W = wallC(K, [-165.25, 199.5], [-165.25, 189.6], BR(0, D_WALL, [op(4.95, 8.8, 0, 4.0, { glass: null, overlay: GOV, d: 2.8, mull: [0.12, 0.3, 0.5, 0.7, 0.88], tran: [0.76], rm: 'stone', sill: false, noSill: true })], { normal: [1, 0] }), C);
  void W;
  for (const z of [192.6, 196.4]) { K.cyl('brick', -165.75, z, 0.42, 0, 4.0, 10); K.cyl('stone', -165.75, z, 0.5, 0, 0.75, 10); K.cyl('stone', -165.75, z, 0.5, 3.6, 4.0, 10); }
  K.box('cream', -166.6, 4.0, 189.6, -163.0, 4.6, 199.0); // porch canopy
  K.box('stone', -163.1, 3.9, 189.6, -162.9, 4.7, 199.1);
  K.box('paving', -168.05, 0, 190.0, -164.4, 0.05, 199.1, { skip: ['bottom'], s: 0.3 });
  // arc facets
  const DC = [-172.0, 212.0];
  for (let i = 0; i + 1 < DARC.length; i++) {
    const a = DARC[i], b = DARC[i + 1], m = [(a[0] + b[0]) / 2 - DC[0], (a[1] + b[1]) / 2 - DC[1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ops = i % 3 === 1 ? [op(L / 2, 1.0, 1.25, 3.3, { tran: [0.7] })] : [];
    wallC(K, a, b, BR(0, D_WALL, ops, { normal: m, ext0: 0.02, ext1: 0.02 }), C);
  }
  wallC(K, DARC[DARC.length - 1], [WX1, 226.8], BR(0, D_WALL, [], { normal: [0, 1] }), C);
  // deep cream cornice + flat roof
  K.band('brick', DRUM, D_WALL, D_COR - 0.95, 0.0, { s: 1, top: false, bottom: false });
  K.band('cream', DRUM, D_COR - 0.95, D_COR, 0.9, { s: 0.5 });
  K.band('cream', DRUM, D_COR - 1.1, D_COR - 0.95, 0.75, { s: 0.5, top: false });
  K.cap('roofW', offsetRing(DRUM, -0.2), D_ROOF, 0.5);
  K.ringWalls('cream', offsetRing(DRUM, -0.2), D_ROOF, D_COR, 0.5);
}

// paving strip from p to q (centre line), width w, as a world-UV cap
const strip = (p, q, w) => { const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), nx = (-dz / L) * w / 2, nz = (dx / L) * w / 2; return [[p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz]]; };
function cone(K, mat, x, z, r, h, y0 = 0.06) { K.cyl(mat, x, z, r * 0.95, y0, y0 + 0.35, 7, { caps: false, r1: r }); K.cyl(mat, x, z, r, y0 + 0.35, y0 + h, 7, { r1: 0.05 }); }

function site(K) {
  PAVED = trackPaving(K, ['paving']); // grass tufts stay off the paving
  // ---- paving (world UVs; stacked heights avoid z-fighting where walks cross) ----
  const pave = (ring, y = 0.035) => K.cap('paving', ring, y, 1 / 3);
  pave(rect(-165.25, 193.2, -119.0, 196.3));                 // walk along the TW, past the pencil lawn
  pave(rect(-155.2, 196.3, -149.3, 233.0));                  // west walk of the diagonal lawn
  pave(strip([-150.5, 196.3], [-119.5, 233.3], 3.4), 0.04);  // diagonal walks
  pave(strip([-119.5, 196.3], [-150.5, 233.3], 3.4), 0.045);
  pave(rect(-135.3, 213.4, -119.0, 216.4), 0.05);            // east stub from the crossing
  pave(rect(-150.0, 233.0, -119.0, 235.3), 0.038);           // south walk
  pave(rect(-213.0, 228.0, -176.0, 231.0));                  // WB south sidewalk
  pave(rect(-176.0, 228.0, -150.0, 235.3), 0.033);           // plaza between the WB entrance and the diagonal lawn
  pave(rect(-214.5, 150.0, -211.5, 231.0));                  // University St sidewalk
  pave(rect(-206.2, 229.0, -204.0, 231.0), 0.04);
  pave(rect(-168.05, 189.6, -165.25, 193.2), 0.04);          // porch apron
  pave(rect(-164.0, 196.3, -160.4, 198.6), 0.04);            // bike-rack pad
  // ---- planting: west bed with clipped shrubs, TW bed with conical evergreens, drum garden ----
  K.box('mulch', WX0 - 2.0, 0, WZ0 + 2, WX0, 0.06, WZ1 - 2, { skip: ['bottom'], s: 0.5 });
  for (let z = WZ0 + 3.5, i = 0; z < WZ1 - 3; z += 2.6, i++) shrubCluster(K, i % 2 ? 'shrub' : 'shrub2', WX0 - 1.0, z, 0.06, 0.8, 0.85, z * 3.1);
  K.box('mulch', -165.0, 0, TZ1, -136.0, 0.06, TZ1 + 1.6, { skip: ['bottom'], s: 0.5 });
  for (let x = -163.6, i = 0; x < -137; x += 2.75, i++) cone(K, 'shrub2', x, TZ1 + 0.8, 0.5, 1.8 + (i % 3) * 0.15);
  K.box('mulch', -149.0, 0, 190.8, -119.5, 0.06, 193.2, { skip: ['bottom'], s: 0.5 });
  for (let x = -147.6, i = 0; x < -121; x += 2.3, i++) shrubCluster(K, i % 2 ? 'shrub' : 'shrub2', x, 192.0, 0.06, 0.7, 0.8, x * 1.7);
  // drum garden between the drum and the west walk: mulch + shrub masses
  K.cap('mulch', [[-165.2, 199.5], [-155.2, 196.6], [-155.2, 228.0], [-170.0, 228.0], [-166.3, 224.3], [-162.4, 221.4], [-160.0, 216.0], [-159.5, 210.0], [-160.7, 204.9], [-162.7, 201.8]], 0.03, 0.5);
  for (const [x, z] of [[-163.6, 201.2], [-160.2, 205.4], [-158.6, 209.5], [-158.4, 213.5], [-159.4, 217.6], [-161.3, 221.0], [-164.2, 224.6], [-157.4, 203.0], [-156.6, 218.5], [-156.6, 225.6], [-167.5, 226.8]]) shrubCluster(K, 'shrub', x, z, 0.03, 1.0, 1.1, x + z);
  // WB entrance evergreens + south bed with low shrubs
  cone(K, 'shrub2', -193.3, 229.0, 0.9, 3.4, 0.0); cone(K, 'shrub2', -184.7, 229.0, 0.9, 3.4, 0.0);
  // ---- bike racks ----
  bikeRacks(K, -163.6, 197.45, 4);
  bikeRacks(K, -202.2, 230.0, 6);
  // ---- pencil sculpture (yellow hexagonal pencil, tip down, ~6.7 m) on a pad in the lawn ----
  {
    const [x, z] = PENCIL;
    K.box('conc', x - 1.1, 0, z - 0.8, x + 1.1, 0.12, z + 0.8, { s: 0.5 });
    K.cyl('iron', x, z, 0.02, 0.12, 0.3, 6, { r1: 0.07 });
    K.cyl('wood', x, z, 0.07, 0.3, 1.2, 6, { caps: false, r1: 0.28 });
    K.cyl('pencil', x, z, 0.28, 1.2, 6.15, 6, { caps: false });
    K.cyl('metal', x, z, 0.29, 6.15, 6.45, 12, { caps: false });
    K.cyl('eraser', x, z, 0.27, 6.45, 6.75, 12, { r1: 0.24 });
  }
  // ---- building sign facing the diagonal walks ----
  K.box('conc', -158.0, 0, 197.0, -155.0, 0.25, 197.8, { s: 0.5 });
  K.box('iron', -157.7, 0.25, 197.3, -157.55, 1.25, 197.5); K.box('iron', -155.45, 0.25, 197.3, -155.3, 1.25, 197.5);
  K.box('sign', -157.75, 0.45, 197.28, -155.25, 1.35, 197.52);
  // ---- bronze sculpture on a stone plinth in the south triangle of the diagonal lawn ----
  {
    const [x, z] = [-141.0, 228.0];
    K.box('stone', x - 1.4, 0, z - 0.9, x + 1.4, 0.55, z + 0.9, { s: 0.5 });
    K.obox('bronze', [x - 1.1, z + 0.2], [x + 0.9, z - 0.3], 0.35, 0.55, 0.9);
    K.obox('bronze', [x - 0.6, z - 0.1], [x + 0.2, z + 0.1], 0.25, 0.9, 2.1);
    K.obox('bronze', [x + 0.1, z - 0.2], [x + 1.0, z - 0.5], 0.2, 1.6, 2.6);
    K.obox('bronze', [x - 0.9, z + 0.3], [x - 0.4, z + 0.1], 0.18, 0.9, 1.7);
  }
  // ---- lamps ----
  for (const [x, z] of [[-163.4, 199.4], [-155.9, 203.0], [-150.8, 214.0], [-150.8, 230.5], [-138.0, 197.0], [-124.0, 197.0], [-146.5, 203.0], [-124.0, 203.0],
    [-124.0, 227.0], [-146.5, 227.0], [-199.0, 230.4], [-183.0, 230.4], [-211.2, 162], [-211.2, 182], [-211.2, 202], [-211.2, 222], [-196, 149.8], [-182, 149.8]]) lamp(K, x, z);
}

function nearKit(M) {
  const K = new Kit(M);
  westBlock(K); tallWing(K); drum(K); site(K);
  return K;
}

function farKit(M) {
  const K = new Kit(M);
  const fw = (a, b, y0, y1, mat, su, sv, n) => K.wall(a, b, { y0, y1, mat, su, sv, normal: n });
  const ring = (R, y0, y1, mat, su, sv) => { let cx = 0, cz = 0; for (const p of R) { cx += p[0]; cz += p[1]; } cx /= R.length; cz /= R.length; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; fw(a, b, y0, y1, mat, su, sv, [(a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cz]); } };
  ring(rect(WX0, WZ0, WX1, WZ1), 0, W_EAVE, 'farB', 1 / 2.5, 1 / 3.9);
  K.hipRect('tile', WX0, WZ0, WX1, WZ1, W_EAVE, 0.48, { oh: 0.85, ridgeMax: W_RIDGE, s: 1 / 2.2 });
  ring(TW_RING, 0, T_TOP, 'farS', 1 / 5.4, 1 / 3.75);
  K.cap('roofW', TW_TOPR, T_TOP, 0.5);
  K.prism('farB', rect(RX0, TZ0, RX1, TZ1), W_EAVE, R_COP, { top: null, s: 1 / 3 });
  K.prism('farB', rect(NX0, TZ0, NX1, NZ1), T_TOP, N_COP, { top: 'roofW', s: 1 / 3 });
  K.prism('louvre', rect(RX0 + 0.6, TZ0 + 0.6, RX1 - 0.6, TZ1 - 0.6), R_COP, LAN, { top: null });
  K.hipRect('tile', RX0, TZ0, RX1, TZ1, LAN, 0.42, { oh: 0.8, s: 1 / 2.2 });
  K.prism('cream', rect(...ATT), T_TOP, ATT_TOP, { top: null, s: 0.5 });
  K.hipRect('tile', ATT[0], ATT[1], ATT[2], ATT[3], ATT_TOP, 0.4, { oh: 0.55, s: 1 / 2.2 });
  K.cyl('white', CC[0], CC[1], 4.1, T_TOP, 27.9, 12);
  ring(DRUM, 0, D_COR - 0.95, 'farB', 1 / 6, 1 / 4.5);
  K.prism('cream', offsetRing(DRUM, 0.8), D_COR - 0.95, D_COR, { top: 'roofW', s: 0.5 });
  return K;
}

function solids() {
  // indices 0..9 are stable (collision-fixes refer to them): the tall wing (1) and the drum (7) are split round the lazy
  // interior; the other pieces of the split are appended after 9 (see interiorSolids)
  return [
    { poly: rect(WX0, WZ0, WX1, WZ1), baseY: 0, topY: W_RIDGE, surface: 'concrete' },
    { poly: rect(TX0, TZ0, -166.25, 176.65), baseY: 0, topY: T_TOP + 0.2, surface: 'concrete' }, // TW north of the classroom
    { poly: rect(RX0, TZ0, RX1, TZ1), baseY: 0, topY: LAN + 4.5, surface: 'concrete' },
    { poly: rect(NX0, TZ0, NX1, NZ1), baseY: 0, topY: N_COP, surface: 'concrete' },
    { poly: rect(-141.9, 172.0, -134.1, 178.0), baseY: N_COP, topY: 33.6, surface: 'metal' },
    { poly: rect(...ATT), baseY: T_TOP, topY: 28.8, surface: 'concrete' },
    { poly: arc(CC[0], CC[1], 4.3, 0, 360, 12).slice(0, 12), baseY: T_TOP, topY: 28.0, surface: 'concrete' },
    { poly: [[-176.8, 199.95], [-164.68, 199.95], ...DARC.slice(1), [-176.8, 226.8]], baseY: 0, topY: D_COR, surface: 'concrete' }, // drum south of the lobby
    { poly: rect(PENCIL[0] - 0.4, PENCIL[1] - 0.4, PENCIL[0] + 0.4, PENCIL[1] + 0.4), baseY: 0, topY: 6.8, surface: 'metal' },
    { poly: rect(-142.4, 227.1, -139.6, 228.9), baseY: 0, topY: 2.6, surface: 'metal' },
    ...interiorSolids(),
  ];
}
// the rest of the tall wing and the drum round the interior (world; the interior floor is at BY): solid where there is no room,
// projectile proxies (proxyFrom 0, noNav) over the rooms' ceilings, the porch jambs and the lintel over the recess, the porch columns
const BY = 0.05;
function interiorSolids() {
  const top = T_TOP + 0.2, S = (poly, baseY, topY, o = {}) => ({ poly, baseY, topY, surface: 'concrete', ...o });
  const P = { proxyFrom: 0, noNav: true };
  return [
    S([[-166.25, TZ0], [NX0, TZ0], [NX0, NZ1], [-142.25, NZ1], [-142.25, 182.65], [-166.25, 182.65]], 0, top), // TW east of the classroom
    S(rect(-166.25, 182.65, -160.85, 185.15), 0, top), // between the classroom and alcove 1
    S(rect(-156.25, 182.65, -151.85, 185.15), 0, top), // between the alcoves
    S(rect(-147.25, 182.65, -142.25, 185.15), 0, top), // east of alcove 2
    S([[-142.25, NZ1], [TX1, NZ1], ...CORNER.slice().reverse(), [-142.25, TZ1]], 0, top), // TW east of the corridor
    S(rect(-168.05, 189.35, -142.25, TZ1), 0, top), // the south wall outside the corridor's window wall
    S(rect(TX0, 185.15, -142.25, 189.35), BY + BRI.CC + 0.05, top, P), // over the corridor
    S(rect(TX0, 176.65, -166.25, 185.15), BY + BRI.RC + 0.1, top, P), // over the classroom
    S(rect(-160.85, 182.65, -156.25, 185.15), BY + BRI.AC + 0.1, top, P), // over the alcoves
    S(rect(-151.85, 182.65, -147.25, 185.15), BY + BRI.AC + 0.1, top, P),
    S(rect(TX0, 189.35, -168.05, TZ1), BY + BRI.LC + 0.1, top, P), // over the lobby
    S(rect(TX0, TZ1, -168.05, 199.95), BY + BRI.LC + 0.1, D_COR, P),
    S(rect(-168.05, TZ1, LOBBY_X, 190.15), 0, D_COR), // porch jambs
    S([[-168.05, 198.95], [LOBBY_X, 198.95], [-165.2, 199.5], [-164.68, 199.95], [-168.05, 199.95]], 0, D_COR),
    S(rect(-168.05, 190.15, LOBBY_X, 198.95), 4.0, D_COR, { noNav: true }), // over the porch recess
    S(rect(-166.25, 192.1, LOBBY_X, 193.1), 0, 4.0), // porch columns
    S(rect(-166.25, 195.9, LOBBY_X, 196.9), 0, 4.0),
  ];
}

// interior colliders, lights and nav from a dry pass of the plan; the geometry is built lazily near the porch.
// Frame: origin at the porch glazing plane on the centre doors, yaw -pi/2 (local +z = world west, local +x = world south).
function interiorParts() {
  const frame = { origin: [-168.05, 194.55], yaw: -Math.PI / 2, baseY: BY, name: 'beering-interior' };
  const DK = createInterior({ ...frame, dry: true });
  runPlan(beeringPlan(DK, true));
  const dk = DK.finish();
  const IM = beeringInteriorMats();
  let building = null;
  const buildInterior = () => (building ??= (async () => {
    const IK = createInterior({ ...frame, meshOnly: true, materials: IM });
    await runPlan(beeringPlan(IK, false), 6);
    const { tris } = IK.finish();
    IK.group.userData.tris = tris;
    IK.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); // no sun shadow inside (the shells cast none)
    return { group: IK.group };
  })());
  const W = (x, z) => DK.toW(x, z);
  const interior = { anchor: W(-7, -6), radius: 120, show: 25, see: 60, entrances: [[...W(0, 1.0), BY + 1.2]], warm: IM, build: buildInterior };
  // camera containment and haze (world-aligned): lobby, corridor, classroom, the two alcoves
  const R = [
    [-176.6, 189.05, -168.25, 199.75, BRI.LC], [-176.6, 185.45, -142.6, 189.05, BRI.CC], [-176.6, 176.95, -166.55, 185.15, BRI.RC],
    [-160.55, 182.95, -156.55, 185.45, BRI.AC], [-151.55, 182.95, -147.55, 185.45, BRI.AC],
  ];
  const interiorBoxes = [...R.map(([x0, z0, x1, z1, h]) => ({ min: [x0, BY - 0.3, z0], max: [x1, BY + h + 0.1, z1] })), ...dk.interiorBoxes];
  const hazeBoxes = R.map(([x0, z0, x1, z1, h]) => ({ c: [(x0 + x1) / 2, BY + h / 2, (z0 + z1) / 2], h: [(x1 - x0) / 2, h / 2, (z1 - z0) / 2], yaw: 0 }));
  const navOpen = [...dk.navOpen, [-163.5, 194.55, -170.5, 194.55, 2.0]];
  return { solids: dk.solids, boxes: dk.boxes, lights: dk.lights, interiorBoxes, hazeBoxes, navOpen, interior };
}

export async function build(G = {}, zone) {
  void G; void zone;
  const IP = interiorParts();
  const M = mats();
  const nearK = nearKit(M), farK = farKit(M);
  packPlain(nearK, farK);
  const near = nearK.group('beering-near'), far = farK.group('beering-far');
  for (const m of near.children) { m.castShadow = true; m.receiveShadow = true; }
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  // trees of the immediate site; the conical "spruce" slots are the drum garden's bald cypresses (russet in autumn)
  const treePts = [
    [-160.5, 199.9, 'spruce', 1.25], [-157.2, 206.0, 'spruce', 1.45], [-156.6, 214.5, 'spruce', 1.55], [-157.6, 222.5, 'spruce', 1.4], [-162.8, 229.6, 'spruce', 1.1],
    [-141.5, 200.5, 'linden', 0.8], [-130.0, 200.5, 'linden', 0.75], [-145.5, 215.0, 'oak', 0.9], [-124.5, 206.0, 'maple', 0.85], [-124.5, 222.0, 'maple', 0.8],
    [-131.0, 229.0, 'oak', 0.85], [-209.2, 170.5, 'maple', 0.8], [-209.2, 196.0, 'pear', 0.7], [-209.2, 224.5, 'maple', 0.85],
  ];
  // the cypresses are narrow stacked-cone conifers (the shared walk-tree spruce read as a flat cutout); russet in autumn, bare-brown in winter
  const walkPts = treePts.filter((t) => t[2] !== 'spruce').map(([x, z, sp, scale]) => ({ x, z, y: 0, sp, scale }));
  const firPts = treePts.filter((t) => t[2] === 'spruce').map(([x, z, , s]) => ({ x, z, y: 0, h: 11.0 * s, r: 1.9 * s }));
  const trees = buildWalkTrees({ trees: walkPts });
  group.add(trees);
  const CYP = { autumn: [0x6a3a1c, 0x9a5a2a], winter: [0x4a3a2c, 0x6a5440], spring: [0x3d5a28, 0x6a8a40] }[SEASON] || [0x2c4a22, 0x52773a];
  const firs = conifers(firPts, { dark: CYP[0], light: CYP[1], trunk: 0x6a5446 }); group.add(firs);
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.position.set(C[0], 0, C[1]);
  pump.onBeforeRender = (r, sc, camera) => { if (camera.isPerspectiveCamera) trees.update?.(camera); };
  group.add(pump);
  const stats = { tris: near.userData.tris + firs.userData.tris, draws: near.userData.draws + 2, trisFar: far.userData.tris + firs.userData.tris, drawsFar: far.userData.draws + 2, trees: treePts.length };
  group.userData.stats = stats;
  const vx = -122, vz = 236;
  return {
    id: ID,
    replaces: ['way/117147176'],
    footprints: [FP],
    clear: [offsetRing(FP, 2.6), rect(-166, 189, -118, 235.3), rect(-215, 150, -205, 231), rect(-206, 228, -150, 235.3)],
    group,
    noGrass: PAVED,
    solids: [...solids(), ...IP.solids, ...walkTreeSolids(walkPts), ...coniferSolids(firPts)], // trunk colliders appended
    boxes: IP.boxes,
    interiorBoxes: IP.interiorBoxes, hazeBoxes: IP.hazeBoxes, lights: IP.lights, navOpen: IP.navOpen, interior: IP.interior, interiorFog: 0.1,
    view: { x: vx, z: vz, yaw: Math.atan2(-(-158 - vx), -(196 - vz)) },
    stats,
    update() {},
  };
}
