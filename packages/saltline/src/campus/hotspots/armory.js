// Purdue Armory (OSM way/117147171) — Flagship #6: 360° Georgian Revival Exterior + Seamless Walk-In Drill Hall.
// Plan centre (-187, -81), axis-aligned envelope x -212.5..-161.5 (51 m), z -125.7..-36.4 (89.3 m).
//  - South front headhouse (z -52..-36.4, facing Third St): 11-bay red-brown brick on limestone water table, cream 3-part
//    Georgian muntins, diamond limestone lozenges, rusticated limestone main arch with triple-scroll keystone, wrought-iron
//    crest balcony, globe sconces, urn evergreens, Freedom Square pillars & HONOR flagpole.
//  - Seamless walk-in interior: open South arched entrance vestibule, East/West side vestibules & North service portal lead
//    straight into the vast 50.4 x 73.1 m column-free Drill Hall with 11 white painted steel gable trusses, clearArchGlass
//    ridge clerestory monitor + giant North semicircular fan window, sealed concrete drill floor with gold bullseye/track
//    markings, 2nd-floor South ROTC Gallery balcony (reachable via dual walkable K.stairs), ROTC banners, side bleachers,
//    and tactical expo/crate cover.
import { Group, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import {
  Kit, pbr, flat, clearGlass, parallaxGlass, lodRoot, cv, ctex, hasDOM, bayTexture,
  archHead, faceZ, slantBar, fanMuntins, shrubCluster,
} from './lib/g3-southwest-kit.js';
import { createInterior } from './lib/interior-kit.js';

const ID = 'armory', C = [-187, -81], FAR = 250;
const X0 = -212.5, X1 = -161.5, XM = -187.0, ZN = -125.7, ZF = -52.0, ZS = -36.4;
const Y_RIDGE = 18.4, SL = 0.53, OHR = 0.45, KX = 17.0, PAR = 1.0;
const Y_FB = 9.0, Y_DECK = 8.4, Y_FL1 = 0.30, Y_FL2 = 4.50;
const BW = (ZF - ZN) / 12; // 12 drill-hall bays (~6.142 m each)
const roofY = (x) => Y_RIDGE - SL * Math.abs(x - XM);
const dxRoof = (y) => (Y_RIDGE - y) / SL;
const Y_KN0 = roofY(XM + KX), Y_KN1 = Y_KN0 + PAR, Y_PTOP = Y_RIDGE + PAR - SL * 0.75;
const halfC = (y) => (y <= Y_KN1 ? KX : Math.max(0.75, (Y_RIDGE + PAR - y) / SL));
const SB = 1 / 1.74, SVB = 1 / 0.87;
// Giant North semicircular window
const WR = 5.0, WY0 = 6.8, WYS = 9.6;
// Front-block bays: symmetric offsets from XM
const FB_BAYS = [5.2, 9.3, 13.4, 17.5], FB_END = 22.0;
const POLE = [-189.5, -31], PILLAR_Z = -22.5, PILLAR_DX = 2.4, PIER_HW = 0.46; // gate pier plinth half-width (drawn + collider)
// East vestibule bounds (bay 4-5, centered at z = -98.0)
const VX = X1 + 2.8, VZ0 = -100.0, VZ1 = -96.0, VZC = -98.0;
// OSM outer footprint (passed in `footprints` so hifi/hotspots.js drops OSM massing even with open doorways)
const ARMORY_OUTER_POLY = [
  [-212.2, -36.3], [-188.6, -36.5], [-187.0, -36.5], [-177.7, -36.5],
  [-161.3, -36.6], [-161.6, -86.9], [-161.7, -88.0], [-161.8, -104.4],
  [-161.9, -125.7], [-166.5, -125.7], [-173.7, -125.7], [-212.8, -125.4],
];

function labels() {
  if (!hasDOM) return null;
  const c = cv(512, 288), g = c.getContext('2d');
  g.fillStyle = '#ddd3c0'; g.fillRect(0, 0, 512, 288);
  g.fillStyle = '#4a4238'; g.font = '700 58px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['FREEDOM', 'SQUARE', 'HONOR'].forEach((t, i) => g.fillText(t, 256, 96 * i + 50));
  return ctex(c);
}
function flagTex() {
  if (!hasDOM) return null;
  const c = cv(256, 136), g = c.getContext('2d');
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f4f1ea' : '#b22234'; g.fillRect(0, (i * 136) / 13, 256, 136 / 13 + 1); }
  g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, 102, 73); g.fillStyle = '#ffffff';
  for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) g.fillRect(6 + k * 17 + (r % 2 ? 8 : 0), 4 + r * 7.6, 3, 3);
  return ctex(c);
}
function bannerTex() {
  if (!hasDOM) return null;
  const c = cv(1024, 192), g = c.getContext('2d');
  g.fillStyle = '#18181a'; g.fillRect(0, 0, 1024, 192);
  g.strokeStyle = '#cfb991'; g.lineWidth = 8; g.strokeRect(8, 8, 1008, 176);
  g.fillStyle = '#cfb991'; g.font = '700 50px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('PURDUE  ARMY  ·  NAVAL  ·  AIR FORCE  ROTC', 512, 96);
  return ctex(c);
}
function drillFloorTex() {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#8a7050'; g.fillRect(0, 0, 256, 256);
  // subtle troweled concrete joint grid and sheen variation
  for (let i = 0; i < 64; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,245,220,0.035)' : 'rgba(40,30,20,0.04)';
    g.fillRect((i * 37) % 256, (i * 53) % 256, 48, 32);
  }
  g.strokeStyle = 'rgba(60,48,34,0.18)'; g.lineWidth = 2;
  for (let p = 0; p < 256; p += 64) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); }
  return ctex(c);
}

function mats() {
  const stone = pbr('hifi/math/concrete', { color: 0xece3cf, ns: 0.35 });
  const cGlass = clearGlass({ tint: 0xd0e2dc, minAlpha: 0.14, maxAlpha: 0.78, name: 'armory_clear_glass' });
  const M = {
    // darker, varied red-brown (Poly Haven red_brick via the Wetherill set; photos 01/03/04 read deep tapestry red-brown, not flat orange)
    brick: pbr('hifi/wetherill/brick', { color: 0xd8bcb0, ns: 1.1 }),
    stone,
    stoneCarved: pbr('hifi/math/concrete', { color: 0xf2ead8, ns: 0.45 }),
    tile: pbr('hifi/recitation/clay-tile', { color: 0xffb08c, ns: 0.9 }),
    glass: cGlass,
    // headhouse sashes: opaque parallax-room glass (the white interior walls sit right behind the reveals, so clear glass read as blank cream)
    pglass: parallaxGlass({ room: [2.2, 4.2, 5.0], lit: 0.3, color: 0x55626d, blinds: 0.2, fresnel: 1.3, seed: 7, name: 'armory_room_glass' }),
    // drill-hall ribbon windows: tinted see-through (the bright hall otherwise reads as blank white panes from outside)
    tglass: clearGlass({ tint: 0x27303a, minAlpha: 0.8, maxAlpha: 0.94, name: 'armory_tint_glass' }),
    frame: flat(0xe7e2d2, { roughness: 0.55 }), // cream Georgian sash
    steelFrame: flat(0x2d3238, { roughness: 0.5, metalness: 0.45 }), // dark industrial north-window frame
    door: flat(0x3a2e26, { roughness: 0.5, metalness: 0.3 }),
    iron: flat(0x1b1c1e, { roughness: 0.45, metalness: 0.6 }),
    soffit: flat(0x3a2c26, { roughness: 0.9 }),
    ridge: flat(0x8a4535, { roughness: 0.8 }),
    metal: flat(0x8d9192, { roughness: 0.48, metalness: 0.5 }),
    mwhite: flat(0xe6e5df, { roughness: 0.65 }),
    deck: flat(0x6f6c68, { roughness: 0.95 }),
    walk: flat(0xc6c1b6, { roughness: 0.92 }),
    bronze: flat(0x52422d, { roughness: 0.42, metalness: 0.62 }),
    mulch: flat(0x463224, { roughness: 1 }),
    shrub: flat(0x304b27, { roughness: 0.95 }),
    evergreen: flat(0x234224, { roughness: 0.92 }),
    pole: flat(0xe4e5e2, { roughness: 0.28, metalness: 0.7 }),
    gold: flat(0xd4b254, { roughness: 0.3, metalness: 0.75 }),
    sconce: flat(0xfff5dc, { extra: { emissive: 0xffe4aa, emissiveIntensity: 1.4 } }),
    farDeck: flat(0x9c9d9a, { roughness: 0.95 }), farRoof: flat(0x8f4a3a, { roughness: 0.9 }),
    farBrick: flat(0x6e3a30, { roughness: 0.9 }), farStone: flat(0xd8d0bf), farGlass: flat(0x3a454f, { roughness: 0.3 }),
  };
  // afternoon sun (az 235, el 19) leaves the east slope in shadow; a faint sky-fill keeps it reading as red tile, not black
  if (M.tile.map) M.tile.emissiveMap = M.tile.map;
  M.tile.emissive.setHex(M.tile.map ? 0xb08878 : 0x3a1a10);
  const Std = stone.constructor;
  M.label = hasDOM ? new Std({ map: labels(), roughness: 0.9 }) : stone;
  M.flag = hasDOM ? new Std({ map: flagTex(), roughness: 0.9, side: 2 }) : M.ridge;
  M.banner = hasDOM ? new Std({ map: bannerTex(), roughness: 0.75, side: 2 }) : M.iron;
  M.drillFloor = hasDOM ? new Std({ map: drillFloorTex(), roughness: 0.56, metalness: 0.04, side: 2 }) : flat(0x8a7050, { roughness: 0.58 });
  M.far = hasDOM ? new Std({ map: bayTexture({ wall: '#713a30', win: '#3a4048', frame: '#e3e0d8', wx: [0.28, 0.72], wy: [0.28, 0.8], mull: 1, band: { color: '#d8d0bf', y0: 0.0, y1: 0.1 } }), roughness: 0.9 }) : M.farBrick;
  M.farAisle = hasDOM ? new Std({ map: bayTexture({ wall: '#713a30', win: '#3a4048', frame: '#e3e0d8', wx: [0.2, 0.8], wy: [0.37, 0.64], mull: 2 }), roughness: 0.9 }) : M.farBrick;
  return M;
}

// axis box from wall-local (u, v, depth) coordinates
function fbox(K, mat, W, u0, u1, y0, y1, d0, d1, o) {
  const p = W.P(u0, y0, d0), q = W.P(u1, y1, d1);
  K.box(mat, Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2]), o);
}

// Fine cream-painted 3-part Georgian multi-pane window
const win = (uc, w, v0, v1, o = {}) => ({
  u0: uc - w / 2, u1: uc + w / 2, v0, v1, depth: 0.22, glass: 'pglass', frame: 'frame', fw: 0.052, recessMat: 'brick', ...o,
});

// Front-block face: 3-part Georgian windows, radial arched upper windows, diamond limestone lozenges, parapet stone panels
function frontFace(K, a, b, n, bays, extraOps = []) {
  const ops = [...extraOps], arches = [];
  for (const B of bays) {
    const mull3 = B.w > 2.2 ? [0.18, 0.34, 0.50, 0.66, 0.82] : [0.22, 0.45, 0.55, 0.78];
    ops.push(win(B.u, B.w, 1.35, 3.55, { mull: mull3, tran: [0.26, 0.52, 0.76], sill: { mat: 'stone', h: 0.13, out: 0.07 } }));
    const rise = B.w > 2.2 ? 0.72 : 0.58, vs = 7.25 - rise;
    ops.push(win(B.u, B.w, 4.78, 7.25, { mull: mull3, tran: [(vs - 4.78) / 2.47 * 0.48] }));
    arches.push({ u0: B.u - B.w / 2, u1: B.u + B.w / 2, vs, rise });
  }
  const W = K.wall(a, b, { y0: 0, y1: Y_FB, ops, mat: 'brick', su: SB, sv: SVB, normal: n });
  for (const A of arches) {
    archHead(K, W, { ...A, mat: 'brick', trim: 'stone', tw: 0.22, tout: 0.055, key: 0.34, depth: 0.22, su: SB, sv: SVB });
    fanMuntins(K, W, { ...A, d: -0.18, mat: 'frame', fw: 0.032, rays: 4 });
  }
  const S = K.b('stoneCarved');
  // Signature diamond limestone lozenges centered directly above EVERY ground-floor window (photo 02)
  for (const B of bays) {
    const r = 0.23, yc = 3.94;
    S.q(W.P(B.u, yc - r, 0.035), W.P(B.u + r, yc, 0.035), W.P(B.u, yc + r, 0.035), W.P(B.u - r, yc, 0.035));
    // Parapet recessed stone-framed panels over each bay
    const hw = Math.max(0.92, B.w / 2 + 0.22), y0 = 7.98, y1 = 8.72, t = 0.1;
    fbox(K, 'stone', W, B.u - hw, B.u + hw, y0, y0 + t, 0, 0.055);
    fbox(K, 'stone', W, B.u - hw, B.u + hw, y1 - t, y1, 0, 0.055);
    fbox(K, 'stone', W, B.u - hw, B.u - hw + t, y0, y1, 0, 0.055);
    fbox(K, 'stone', W, B.u + hw - t, B.u + hw, y0, y1, 0, 0.055);
  }
  return W;
}

// Rectangular opening cut in a faceZ plane (zf, facing nz): reveal, optional clear glass, frame bars
function holeZ(K, zf, nz, x0, x1, y0, y1, d, mull = [], tran = [], drawGlass = true) {
  const zi = zf - nz * d, R = K.b('brick');
  const P = (x, y, z) => [x, y, z];
  R.q(P(x0, y0, zf), P(x0, y0, zi), P(x0, y1, zi), P(x0, y1, zf));
  R.q(P(x1, y0, zi), P(x1, y0, zf), P(x1, y1, zf), P(x1, y1, zi));
  R.q(P(x0, y1, zf), P(x1, y1, zf), P(x1, y1, zi), P(x0, y1, zi));
  R.q(P(x0, y0, zi), P(x1, y0, zi), P(x1, y0, zf), P(x0, y0, zf));
  if (drawGlass) K.b('glass').q(P(x0, y0, zi), P(x1, y0, zi), P(x1, y1, zi), P(x0, y1, zi), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const fz0 = Math.min(zi, zi + nz * 0.05), fz1 = Math.max(zi, zi + nz * 0.05), fw = 0.05;
  const bar = (a0, b0, a1, b1) => K.box('frame', a0, b0, fz0, a1, b1, fz1);
  bar(x0, y0, x1, y0 + fw); bar(x0, y1 - fw, x1, y1); bar(x0, y0, x0 + fw, y1); bar(x1 - fw, y0, x1, y1);
  for (const f of mull) { const x = x0 + (x1 - x0) * f; bar(x - fw / 2, y0, x + fw / 2, y1); }
  for (const f of tran) { const y = y0 + (y1 - y0) * f; bar(x0, y - fw / 2, x1, y + fw / 2); }
  K.box('stone', x0 - 0.08, y0 - 0.12, Math.min(zf, zf + nz * 0.08), x1 + 0.08, y0, Math.max(zf, zf + nz * 0.08));
}

// Giant semicircular multi-pane north gable drill-hall window (see-through clearArchGlassMaterial)
function bigWindow(K) {
  const zf = ZN, zi = ZN + 0.36, n = 28, xl = XM - WR, xr = XM + WR;
  const arc = (i) => { const a = Math.PI - (Math.PI * i) / n; return [XM + WR * Math.cos(a), WYS + WR * Math.sin(a)]; };
  const G = K.b('glass'), R = K.b('brick'), T = K.b('stone');
  G.q([xl, WY0, zi], [xr, WY0, zi], [xr, WYS, zi], [xl, WYS, zi], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  R.q([xl, WY0, zf], [xl, WY0, zi], [xl, WYS, zi], [xl, WYS, zf]);
  R.q([xr, WY0, zi], [xr, WY0, zf], [xr, WYS, zf], [xr, WYS, zi]);
  const tw = 0.46;
  for (let i = 0; i < n; i++) {
    const [xa, ya] = arc(i), [xb, yb] = arc(i + 1);
    G.tri([XM, WYS, zi], [xa, ya, zi], [xb, yb, zi], [0.5, 0], [0, 1], [1, 1]);
    R.q([xa, ya, zf], [xb, yb, zf], [xb, yb, zi], [xa, ya, zi]);
    const o = (x, y) => [XM + ((x - XM) / WR) * (WR + tw), WYS + ((y - WYS) / WR) * (WR + tw)];
    const [Xa, Ya] = o(xa, ya), [Xb, Yb] = o(xb, yb);
    T.q([xa, ya, zf - 0.08], [Xa, Ya, zf - 0.08], [Xb, Yb, zf - 0.08], [xb, yb, zf - 0.08]);
    T.q([Xa, Ya, zf - 0.08], [Xa, Ya, zf], [Xb, Yb, zf], [Xb, Yb, zf - 0.08]);
  }
  K.box('stoneCarved', XM - 0.38, WYS + WR - 0.12, zf - 0.15, XM + 0.38, WYS + WR + tw + 0.24, zf + 0.02); // keystone
  for (const s of [-1, 1]) K.box('stone', s < 0 ? xl - 0.24 : xr, WY0, zf - 0.07, s < 0 ? xl : xr + 0.24, WYS, zf);
  K.box('stone', xl - 0.38, WY0 - 0.30, zf - 0.20, xr + 0.38, WY0, zf + 0.12); // heavy sill
  // Fine dark industrial steel mullions & transoms visible from both exterior and Drill Hall interior
  const zb0 = zi - 0.07, zb1 = zi + 0.04, fw = 0.065;
  for (let k = 0; k <= 16; k++) {
    const x = xl + (2 * WR * k) / 16, dx = Math.abs(x - XM);
    const top = dx >= WR ? WYS : WYS + Math.sqrt(WR * WR - dx * dx);
    K.box('steelFrame', x - fw / 2, WY0, zb0, x + fw / 2, top, zb1);
  }
  for (let y = WY0 + 0.95; y < WYS + WR - 0.25; y += 0.95) {
    const hw = y <= WYS ? WR : Math.sqrt(WR * WR - (y - WYS) ** 2);
    K.box('steelFrame', XM - hw, y - fw / 2, zb0, XM + hw, y + fw / 2, zb1);
  }
  K.box('steelFrame', xl, WYS - 0.06, zb0 - 0.02, xr, WYS + 0.06, zb1 + 0.02); // primary springing transom
}

// Multi-stepped brick & limestone gable parapet outline (photo 05)
function gableCoping(K, z0, z1) {
  const t = 0.12, th = 0.32;
  for (const s of [-1, 1]) slantBar(K, 'stone', z0, z1, [XM + s * (KX + 0.05), Y_KN1 + t], [XM + s * 0.75, Y_PTOP + t], th);
  K.box('stone', XM - 0.75, Y_PTOP + t - th, z0, XM + 0.75, Y_PTOP + t, z1);
  // raised stepped apex block + twin shoulder steps down each slope
  K.box('brick', XM - 1.15, Y_PTOP - 0.95, z0 + 0.04, XM + 1.15, Y_PTOP + 0.65, z1 - 0.04, { s: SB });
  K.box('stone', XM - 1.32, Y_PTOP + 0.65, z0 - 0.05, XM + 1.32, Y_PTOP + 0.92, z1 + 0.05, { s: 0.5 });
  for (const s of [-1, 1]) {
    for (const [f, hw, h] of [[0.32, 0.72, 0.55], [0.64, 0.85, 0.68]]) {
      const x = XM + s * (0.75 + (KX - 0.75) * f), y = Y_PTOP - (Y_PTOP - Y_KN1) * f;
      K.box('brick', x - hw, y - 0.95, z0 + 0.04, x + hw, y + h, z1 - 0.04, { s: SB });
      K.box('stone', x - hw - 0.12, y + h, z0 - 0.05, x + hw + 0.12, y + h + 0.24, z1 + 0.05, { s: 0.5 });
    }
    // multi-stepped limestone kneeler at the eave junction
    const xa = XM + s * KX;
    K.box('stone', Math.min(xa - s * 0.45, xa + s * 0.85), Y_KN0 - 0.28, z0 - 0.06, Math.max(xa - s * 0.45, xa + s * 0.85), Y_KN1 + 0.24, z1 + 0.06, { s: 0.5 });
    K.box('stone', Math.min(xa - s * 0.25, xa + s * 0.45), Y_KN1 + 0.24, z0 - 0.05, Math.max(xa - s * 0.25, xa + s * 0.45), Y_KN1 + 0.52, z1 + 0.05, { s: 0.5 });
  }
}

// Build the 360° exterior near-LOD shell (with open walkable portals matching the interior)
function nearKit(M) {
  const K = new Kit(M);
  // ---------------- South Front Headhouse Block ----------------
  const southBays = [];
  for (const s of [-1, 1]) {
    for (const o of FB_BAYS) southBays.push({ u: XM + s * o - X0, w: 1.95, mull: [0.22, 0.45, 0.55, 0.78] });
    southBays.push({ u: XM + s * FB_END - X0, w: 2.7, mull: [0.18, 0.34, 0.50, 0.66, 0.82] });
  }
  const uc = XM - X0;
  // Hero South doorway: OPEN walkable portal (glass: null, noSillFace: true) with deep stone-lined reveal!
  const door = { u0: uc - 1.45, u1: uc + 1.45, v0: Y_FL1, v1: 4.05, depth: 0.42, glass: null, frame: null, recessMat: 'stone', noSillFace: true };
  const above = win(uc, 1.95, 4.78, 7.42, { mull: [0.24, 0.5, 0.76], tran: [0.36, 0.66], depth: 0.24 });
  const WS = frontFace(K, [X0, ZS], [X1, ZS], [0, 1], southBays, [door, above]);
  // Main arched stone portal surround + triple-scroll keystone (photo 02)
  archHead(K, WS, { u0: uc - 1.45, u1: uc + 1.45, vs: 2.60, rise: 1.45, mat: 'brick', trim: 'stoneCarved', tw: 0.48, tout: 0.14, key: 0.0, depth: 0.42, su: SB, sv: SVB, n: 18 });
  archHead(K, WS, { u0: uc - 0.975, u1: uc + 0.975, vs: 6.45, rise: 0.97, mat: 'brick', trim: 'stone', tw: 0.24, tout: 0.06, key: 0.36, depth: 0.24, su: SB, sv: SVB });
  fanMuntins(K, WS, { u0: uc - 0.975, u1: uc + 0.975, vs: 6.45, rise: 0.97, d: -0.20, mat: 'frame', fw: 0.034, rays: 4 });
  // Sculpted triple-scroll keystone supporting balcony cornice slab
  fbox(K, 'stoneCarved', WS, uc - 0.28, uc + 0.28, 3.88, 4.46, 0.02, 0.34); // central scroll key
  for (const s of [-1, 1]) {
    fbox(K, 'stoneCarved', WS, uc + s * 0.44 - 0.14, uc + s * 0.44 + 0.14, 3.92, 4.46, 0.02, 0.26); // flanking scroll consoles
    fbox(K, 'stoneCarved', WS, uc + s * 0.28 - 0.05, uc + s * 0.28 + 0.05, 4.02, 4.42, 0.02, 0.30);
    // Rusticated carved Indiana limestone jamb piers (stepped ashlar courses)
    const ja = s < 0 ? uc - 2.02 : uc + 1.45, jb = s < 0 ? uc - 1.45 : uc + 2.02;
    fbox(K, 'stone', WS, ja, jb, 0.30, 2.62, 0, 0.14);
    for (let y = 0.55; y < 2.55; y += 0.38) fbox(K, 'stoneCarved', WS, ja - 0.03, jb + 0.03, y, y + 0.24, 0.10, 0.19);
    fbox(K, 'stoneCarved', WS, ja - 0.06, jb + 0.06, 2.56, 2.74, 0, 0.22); // impost moulding
    // Classic globe wall sconces flanking the archway
    const sx = uc + s * 2.32;
    fbox(K, 'bronze', WS, sx - 0.07, sx + 0.07, 2.24, 2.48, 0, 0.14);
    const sp = WS.P(sx, 2.54, 0.18);
    K.cyl('sconce', sp[0], sp[2], 0.12, 2.44, 2.66, 10, { r1: 0.09 });
    // Twin conical trimmed evergreens in round stone urn planters (photo 02)
    const up = WS.P(uc + s * 2.38, 0, 1.05);
    K.cyl('stone', up[0], up[2], 0.44, 0.02, 0.46, 14, { r1: 0.48 });
    K.cyl('stoneCarved', up[0], up[2], 0.50, 0.46, 0.54, 14, { r1: 0.50 });
    K.cyl('evergreen', up[0], up[2], 0.38, 0.54, 2.45, 10, { r1: 0.04 });
  }
  // Arched fanlight transom frame above open doorway (y 3.50..4.05, clear above 1.8 m player!)
  fbox(K, 'bronze', WS, uc - 1.45, uc + 1.45, 3.55, 3.63, -0.36, -0.26);
  // Two shallow exterior limestone steps leading smoothly from walk (0.0) to interior floor (0.30)
  fbox(K, 'stone', WS, uc - 2.15, uc + 2.15, 0.0, 0.15, 0.0, 1.00);
  fbox(K, 'stone', WS, uc - 1.90, uc + 1.90, 0.15, Y_FL1, -0.45, 0.55);
  // Ornate black wrought-iron balcony with scrolled corbels & forged central oval crest medallion (photo 02)
  fbox(K, 'stoneCarved', WS, uc - 1.80, uc + 1.80, 4.38, 4.56, 0, 0.94);
  for (const s of [-1, 1]) fbox(K, 'stoneCarved', WS, uc + s * 1.42 - 0.18, uc + s * 1.42 + 0.18, 3.85, 4.38, 0, 0.78);
  fbox(K, 'iron', WS, uc - 1.72, uc + 1.72, 5.48, 5.56, 0.84, 0.92); // top rail
  fbox(K, 'iron', WS, uc - 1.72, uc + 1.72, 4.62, 4.68, 0.85, 0.91); // bottom rail
  fbox(K, 'iron', WS, uc - 1.72, uc + 1.72, 5.34, 5.38, 0.86, 0.90); // frieze bar
  for (let u = uc - 1.66; u <= uc + 1.67; u += 0.14) fbox(K, 'iron', WS, u - 0.014, u + 0.014, 4.56, 5.48, 0.86, 0.90);
  // Central forged crest medallion & scrollwork panel
  fbox(K, 'iron', WS, uc - 0.42, uc + 0.42, 4.76, 5.30, 0.84, 0.93);
  fbox(K, 'bronze', WS, uc - 0.24, uc + 0.24, 4.86, 5.20, 0.91, 0.96);
  for (const s of [-1, 1]) {
    fbox(K, 'iron', WS, uc + s * 1.70 - 0.02, uc + s * 1.70 + 0.02, 5.48, 5.56, 0.02, 0.92);
    for (let d = 0.12; d < 0.86; d += 0.15) fbox(K, 'iron', WS, uc + s * 1.70 - 0.015, uc + s * 1.70 + 0.015, 4.56, 5.48, d, d + 0.03);
  }
  // Side faces of front headhouse (3 bays each)
  const sideBays = [3.9, 7.8, 11.7].map((u) => ({ u, w: 2.6, mull: [0.18, 0.34, 0.50, 0.66, 0.82] }));
  const WE = frontFace(K, [X1, ZS], [X1, ZF], [1, 0], sideBays);
  const WW = frontFace(K, [X0, ZF], [X0, ZS], [-1, 0], sideBays);
  // Water table (split around main doorway), sill course, frieze, coping, roof deck
  fbox(K, 'stone', WS, 0, uc - 2.15, 0, 0.95, 0, 0.09);
  fbox(K, 'stone', WS, uc + 2.15, WS.L, 0, 0.95, 0, 0.09);
  for (const W of [WE, WW]) fbox(K, 'stone', W, 0, W.L, 0, 0.95, 0, 0.09);
  const FB = [[X0, ZF], [X1, ZF], [X1, ZS], [X0, ZS]];
  K.band('stone', FB, 4.25, 4.52, 0.08, { s: 0.5 });
  K.band('stone', FB, 7.58, 7.82, 0.07, { s: 0.5 });
  K.band('stone', FB, Y_FB, Y_FB + 0.32, 0.13, { s: 0.5, bottom: true });
  K.band('brick', FB, Y_DECK, Y_FB + 0.32, -0.35, { top: true, bottom: false });
  K.box('deck', X0 + 0.3, Y_DECK - 0.05, ZF + 0.3, X1 - 0.3, Y_DECK, ZS - 0.3, { skip: ['bottom'] });
  // Corner brick piers with sculpted limestone military crest shields (photo 04)
  for (const [cx, cz, sx, sz] of [[X0, ZS, 1, -1], [X1, ZS, -1, -1], [X0, ZF, 1, 1], [X1, ZF, -1, 1]]) {
    const xa = cx - sx * 0.12, xb = cx + sx * 1.32, za = cz - sz * 0.12, zb = cz + sz * 1.32;
    K.box('brick', Math.min(xa, xb), 0.95, Math.min(za, zb), Math.max(xa, xb), Y_FB, Math.max(za, zb), { s: SB, skip: ['top', 'bottom'] });
    const xc = cx - sx * 0.18, xd = cx + sx * 1.38, zc = cz - sz * 0.18, zd = cz + sz * 1.38;
    K.box('stone', Math.min(xc, xd), 7.52, Math.min(zc, zd), Math.max(xc, xd), 8.98, Math.max(zc, zd), { s: 0.5 });
    // raised military shield medallion relief on the outward faces
    const mx = (xa + xb) / 2, mz = (za + zb) / 2;
    K.box('stoneCarved', mx - 0.34, 7.80, cz - sz * 0.24, mx + 0.34, 8.70, cz - sz * 0.16, { s: 0.5 });
    K.box('stoneCarved', cx - sx * 0.24, 7.80, mz - 0.34, cx - sx * 0.16, 8.70, mz + 0.34, { s: 0.5 });
  }
  // Natural low foundation planting beds along front (no cartoonish cone rows!)
  for (const [xa, xb] of [[X0 + 1.8, XM - 3.3], [XM + 3.3, X1 - 1.8]]) {
    K.box('mulch', xa, 0.0, ZS + 0.1, xb, 0.06, ZS + 1.9, { skip: ['bottom'] });
    // continuous clipped low hedge (photos 01/03) with a lumpy top
    K.box('shrub', xa + 0.35, 0.05, ZS + 0.5, xb - 0.35, 0.62, ZS + 1.4, { skip: ['bottom'] });
    for (let x = xa + 0.7; x <= xb - 0.6; x += 1.15) shrubCluster(K, 'shrub', x, ZS + 0.95, 0.05, 0.62, 0.78, x * 13.7);
  }

  // ---------------- Drill Hall Exterior Shell (open portals & clear glass!) ----------------
  const aisle = (a, b, n, uOfZ) => {
    const ops = [];
    for (let k = 0; k < 12; k++) {
      const zc = ZN + (k + 0.5) * BW;
      if (Math.abs(zc - VZC) < 2.8) {
        // Bay 4-5: open walkable side doorway (East vestibule & West flanking exit)
        ops.push({ u0: uOfZ(VZC) - 1.35, u1: uOfZ(VZC) + 1.35, v0: 0.0, v1: 2.95, depth: 0.35, glass: null, frame: null, recessMat: 'stone', noSillFace: true });
        continue;
      }
      // Clear-glass ribbon windows (glass drawn once by interior wallWithOpenings, exterior draws crisp cream sash frames!)
      ops.push(win(uOfZ(zc), 3.6, 2.3, 3.9, { depth: 0.22, glass: 'tglass', mull: [0.2, 0.4, 0.6, 0.8], tran: [0.5], sill: { mat: 'stone', h: 0.13, out: 0.06 } }));
    }
    const W = K.wall(a, b, { y0: 0, y1: roofY(X0), ops, mat: 'brick', su: SB, sv: SVB, normal: n });
    for (let k = 0; k <= 12; k++) {
      const u = uOfZ(ZN + k * BW);
      fbox(K, 'brick', W, u - 0.26, u + 0.26, 0.6, 4.02, 0, 0.36, { s: SB });
      fbox(K, 'stone', W, u - 0.32, u + 0.32, 4.02, 4.26, 0, 0.44, { s: 0.5 });
    }
    // split water table around the side door
    const ud = uOfZ(VZC);
    fbox(K, 'stone', W, 0, Math.max(0, ud - 1.55), 0, 0.62, 0, 0.08, { s: 0.5 });
    fbox(K, 'stone', W, Math.min(W.L, ud + 1.55), W.L, 0, 0.62, 0, 0.08, { s: 0.5 });
    return W;
  };
  aisle([X1, ZF], [X1, ZN], [1, 0], (z) => ZF - z);
  aisle([X0, ZN], [X0, ZF], [-1, 0], (z) => z - ZN);

  // North Gable: aisle end walls + stepped parapet centre with giant semicircular clear-glass window + open N service portal
  const aisleWinX = (s) => XM + s * 21.25;
  for (const s of [-1, 1]) {
    const xo = s < 0 ? X0 : X1, xin = XM + s * KX, wc = aisleWinX(s), ys = [0, 2.3, 3.9, roofY(xo), Y_KN0];
    const outer = (y) => (y <= roofY(xo) ? xo : XM + s * dxRoof(y));
    const xl = s < 0 ? outer : () => xin, xr = s < 0 ? () => xin : outer;
    faceZ(K, 'brick', ZN, -1, ys, xl, xr, (y) => (y >= 2.3 - 1e-6 && y <= 3.9 + 1e-6 ? [wc - 1.8, wc + 1.8] : null), SB, SVB);
    holeZ(K, ZN, -1, wc - 1.8, wc + 1.8, 2.3, 3.9, 0.22, [0.2, 0.4, 0.6, 0.8], [0.5], false);
    K.b('tglass').q([wc + 1.8, 2.3, ZN + 0.2], [wc - 1.8, 2.3, ZN + 0.2], [wc - 1.8, 3.9, ZN + 0.2], [wc + 1.8, 3.9, ZN + 0.2]);
    K.box('stone', s < 0 ? X0 - 0.08 : xin, 0, ZN - 0.08, s < 0 ? xin : X1 + 0.08, 0.62, ZN, { s: 0.5 });
  }
  {
    // Centre North gable with BOTH the giant semicircular fan window AND the open ground-floor double service portal!
    const ys = [0, 3.25, WY0, WYS];
    for (let i = 1; i <= 14; i++) ys.push(WYS + WR * Math.sin((Math.PI / 2) * (i / 14)));
    ys.push(Y_KN1, Y_PTOP);
    const hole = (y) => {
      if (y < 3.25 - 1e-6) return [XM - 1.8, XM + 1.8]; // ARM-N1 open service portal
      if (y < WY0 - 1e-6 || y > WYS + WR + 1e-6) return null;
      if (y <= WYS) return [XM - WR, XM + WR];
      const h = Math.sqrt(Math.max(0, WR * WR - (y - WYS) ** 2));
      return [XM - h, XM + h];
    };
    faceZ(K, 'brick', ZN, -1, [...new Set(ys)].sort((a, b) => a - b), (y) => XM - halfC(y), (y) => XM + halfC(y), hole, SB, SVB);
    bigWindow(K);
    // Stone lintel & jamb trim around ARM-N1 north service portal
    K.box('stone', XM - 2.1, 3.25, ZN - 0.14, XM + 2.1, 3.60, ZN + 0.04, { s: 0.5 });
    for (const s of [-1, 1]) K.box('stone', s < 0 ? XM - 2.05 : XM + 1.8, 0, ZN - 0.10, s < 0 ? XM - 1.8 : XM + 2.05, 3.25, ZN + 0.02, { s: 0.5 });
    K.box('stone', XM - KX, 0, ZN - 0.08, XM - 2.05, 0.62, ZN, { s: 0.5 });
    K.box('stone', XM + 2.05, 0, ZN - 0.08, XM + KX, 0.62, ZN, { s: 0.5 });
    for (const s of [-1, 1]) {
      const x = XM + s * KX;
      K.box('brick', x - 0.6, 0.62, ZN - 0.32, x + 0.6, Y_KN0 - 0.25, ZN, { s: SB, skip: ['pz'] });
      K.box('stone', x - 0.72, 0, ZN - 0.40, x + 0.72, 0.62, ZN, { s: 0.5 });
    }
    gableCoping(K, ZN - 0.15, ZN + 0.32);
  }
  // Front block north face above aisle roofs + South gable parapet above front block
  faceZ(K, 'brick', ZF, -1, [roofY(X0), Y_FB], () => X0, () => X1, (y) => [XM - dxRoof(y), XM + dxRoof(y)], SB, SVB);
  {
    const hs = (y) => (y < Y_KN0 ? dxRoof(y) : halfC(y));
    faceZ(K, 'brick', ZF, 1, [Y_FB, Y_KN0, Y_KN1, Y_PTOP], (y) => XM - hs(y), (y) => XM + hs(y), () => null, SB, SVB);
  }
  gableCoping(K, ZF - 0.32, ZF + 0.15);

  // Clay-tile gable roof planes (split cleanly around the ridge clerestory monitor x = XM ± 4.0 so real daylight enters!)
  const TB = K.b('tile'), ts = 1 / 2.4, MZ0 = -122.5, MZ1 = -55.5, MX = 4.0;
  for (const s of [-1, 1]) {
    const xe = s < 0 ? X0 - OHR : X1 + OHR, xk = XM + s * KX, xmSide = XM + s * MX;
    const plane = (xa, xb, za, zb) => {
      const ya = roofY(xa), yb = roofY(xb);
      const sa = Math.abs(xa - xe) * Math.hypot(1, SL), sb = Math.abs(xb - xe) * Math.hypot(1, SL);
      // CCW seen from above-outside on both slopes (east slope was wound downward and rendered black)
      if (s < 0) TB.q([xa, ya, za], [xa, ya, zb], [xb, yb, zb], [xb, yb, za], 1, 1, [[za * ts, sa * ts], [zb * ts, sa * ts], [zb * ts, sb * ts], [za * ts, sb * ts]]);
      else TB.q([xa, ya, zb], [xa, ya, za], [xb, yb, za], [xb, yb, zb], 1, 1, [[zb * ts, sa * ts], [za * ts, sa * ts], [za * ts, sb * ts], [zb * ts, sb * ts]]);
    };
    plane(xe, xk, ZN - 0.3, ZF);
    plane(xk, xmSide, ZN, ZF);
    // Short caps north & south of the ridge monitor
    plane(xmSide, XM, ZN, MZ0);
    plane(xmSide, XM, MZ1, ZF);
    const ye = roofY(xe);
    K.box('soffit', Math.min(xe, xe - s * 0.06), ye - 0.3, ZN - 0.3, Math.max(xe, xe - s * 0.06), ye + 0.03, ZF);
    K.b('soffit').q([s < 0 ? X0 : X1, ye - 0.27, ZN - 0.3], [s < 0 ? X0 : X1, ye - 0.27, ZF], [xe, ye - 0.27, ZF], [xe, ye - 0.27, ZN - 0.3]);
    slantBar(K, 'soffit', ZN - 0.34, ZN - 0.28, [xe, ye + 0.03], [xk, Y_KN0 + 0.03], 0.32);
  }
  K.box('ridge', XM - 0.2, Y_RIDGE - 0.12, ZN, XM + 0.2, Y_RIDGE + 0.1, MZ0);
  K.box('ridge', XM - 0.2, Y_RIDGE - 0.12, MZ1, XM + 0.2, Y_RIDGE + 0.1, ZF);

  // Ridge Clerestory Daylight Monitor: clearArchGlassMaterial windows + white mullions + low metal gable roof
  const MY0 = 16.28, MY1 = 18.65, MYR = 19.20, CG = K.b('glass'), MW = K.b('mwhite');
  for (const s of [-1, 1]) {
    const x = XM + s * MX;
    CG.q([x, MY0, MZ0], [x, MY0, MZ1], [x, MY1, MZ1], [x, MY1, MZ0], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    // crisp white vertical clerestory mullions + mid-transom
    for (let z = MZ0; z <= MZ1 + 0.01; z += 3.35) K.box('mwhite', x - 0.09, MY0, z - 0.09, x + 0.09, MY1, z + 0.09);
    K.box('mwhite', x - 0.06, (MY0 + MY1) / 2 - 0.04, MZ0, x + 0.06, (MY0 + MY1) / 2 + 0.04, MZ1);
    K.box('mwhite', x - 0.10, MY0 - 0.10, MZ0, x + 0.10, MY0 + 0.08, MZ1);
    // white louvre blades proud of the glass (photo 05: the ridge ventilator reads as a white louvred band)
    for (let y = MY0 + 0.24; y < MY1 - 0.1; y += 0.24) {
      const xo = x + s * 0.16;
      K.b('mwhite').q([xo, y - 0.1, MZ0], [xo, y - 0.1, MZ1], [x + s * 0.02, y + 0.06, MZ1], [x + s * 0.02, y + 0.06, MZ0]);
    }
    K.box('mwhite', Math.min(x, x + s * 0.3), MY1 - 0.02, MZ0, Math.max(x, x + s * 0.3), MY1 + 0.12, MZ1);
  }
  for (const z of [MZ0, MZ1]) {
    MW.q([XM - MX, MY0, z], [XM + MX, MY0, z], [XM + MX, MY1, z], [XM - MX, MY1, z]);
    MW.tri([XM - MX, MY1, z], [XM + MX, MY1, z], [XM, MYR, z], [0, 0], [1, 0], [0.5, 1]);
  }
  K.gableRect('metal', XM - MX, MZ0, XM + MX, MZ1, MY1, MYR, 'z', { oh: 0.42, s: 1 });

  // Open Walkable East Side Vestibule (x X1..VX, z VZ0..VZ1, portal open on East face!)
  K.box('brick', X1, 0, VZ0, VX, 3.6, VZ0 + 0.35, { s: SB, skip: ['bottom'] });
  K.box('brick', X1, 0, VZ1 - 0.35, VX, 3.6, VZ1, { s: SB, skip: ['bottom'] });
  K.box('brick', VX - 0.35, 2.85, VZ0, VX, 3.6, VZ1, { s: SB, skip: ['bottom'] }); // lintel over east doorway
  K.box('brick', VX - 0.35, 0, VZ0, VX, 2.85, VZC - 1.35, { s: SB, skip: ['bottom'] }); // north pier
  K.box('brick', VX - 0.35, 0, VZC + 1.35, VX, 2.85, VZ1, { s: SB, skip: ['bottom'] }); // south pier
  K.box('stone', X1, 3.55, VZ0 - 0.12, VX + 0.12, 3.88, VZ1 + 0.12, { s: 0.5 }); // coping & roof cap
  K.box('stone', VX - 0.10, 2.85, VZC - 1.55, VX + 0.10, 3.16, VZC + 1.55, { s: 0.5 }); // door lintel trim
  K.box('stone', X1, 0, VZ0 - 0.06, VX + 0.06, 0.55, VZ0 + 0.02, { s: 0.5 });
  K.box('stone', X1, 0, VZ1 - 0.02, VX + 0.06, 0.55, VZ1 + 0.06, { s: 0.5 });

  // ---------------- Civic Forecourt: Clean Concrete Walk, FREEDOM SQUARE Pillars, HONOR Flagpole ----------------
  K.box('walk', XM - 2.0, 0, ZS + 1.0, XM + 2.0, 0.04, -14, { skip: ['bottom'] });
  const LB = K.b('label');
  const lab = (row, x0, x1, y0, y1, z) => LB.q([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], 1, 1, [
    [0, 1 - (row + 1) / 3 + 0.02], [1, 1 - (row + 1) / 3 + 0.02], [1, 1 - row / 3 - 0.02], [0, 1 - row / 3 - 0.02],
  ]);
  for (const s of [-1, 1]) {
    const x = XM + s * PILLAR_DX, z = PILLAR_Z;
    // slim brick gate pier (photo 03): tall limestone plinth, ~0.7 m brick shaft, limestone cap slab + carved cap stone
    const PB = PIER_HW, PS = PB - 0.11, PC = PB - 0.03;
    K.box('stone', x - PB, 0, z - PB, x + PB, 0.52, z + PB, { s: 0.5, skip: ['bottom'] });
    K.box('stone', x - PB + 0.04, 0.52, z - PB + 0.04, x + PB - 0.04, 0.6, z + PB - 0.04, { s: 0.5, skip: ['bottom'] }); // plinth wash
    K.box('brick', x - PS, 0.6, z - PS, x + PS, 2.12, z + PS, { s: SB, skip: ['bottom', 'top'] });
    K.box('stone', x - PC, 2.12, z - PC, x + PC, 2.3, z + PC, { s: 0.5 });
    K.box('stoneCarved', x - PS + 0.06, 2.3, z - PS + 0.06, x + PS - 0.06, 2.4, z + PS - 0.06, { s: 0.5 });
    K.box('stoneCarved', x - PS + 0.03, 1.7, z + PS - 0.01, x + PS - 0.03, 1.98, z + PS + 0.02, { s: 0.5 });
    lab(s < 0 ? 0 : 1, x - PS + 0.05, x + PS - 0.05, 1.72, 1.96, z + PS + 0.025);
    K.box('bronze', x - 0.2, 1.02, z + PS - 0.01, x + 0.2, 1.48, z + PS + 0.02);
    // Decorative black iron lawn fence (photo 03): square posts with collar + ball finial every 2.4 m, top/bottom rails,
    // round pickets every 0.16 m with small spear tips
    const xa = x + s * (PIER_HW + 0.04), xb = XM + s * 16.5, lo = Math.min(xa, xb), hi = Math.max(xa, xb);
    const np = Math.round((hi - lo) / 2.4);
    for (let i = 0; i <= np; i++) {
      const xx = lo + ((hi - lo) * i) / np;
      K.box('iron', xx - 0.055, 0, z - 0.055, xx + 0.055, 1.08, z + 0.055);
      K.box('iron', xx - 0.075, 1.08, z - 0.075, xx + 0.075, 1.13, z + 0.075);
      K.cyl('iron', xx, z, 0.035, 1.13, 1.17, 6);
      K.cyl('iron', xx, z, 0.06, 1.17, 1.24, 6, { r1: 0.06 });
      K.cyl('iron', xx, z, 0.06, 1.24, 1.30, 6, { r1: 0.012 });
    }
    for (const y of [0.12, 0.88]) K.box('iron', lo, y - 0.02, z - 0.018, hi, y + 0.02, z + 0.018);
    for (let xx = lo + 0.16; xx < hi - 0.08; xx += 0.16) {
      K.box('iron', xx - 0.011, 0.1, z - 0.011, xx + 0.011, 0.96, z + 0.011);
      K.cyl('iron', xx, z, 0.024, 0.96, 1.03, 4, { r1: 0.002 });
    }
  }
  // HONOR flagpole plinth + tapered white pole + gold finial + U.S. flag
  K.box('stone', POLE[0] - 0.78, 0, POLE[1] - 0.78, POLE[0] + 0.78, 0.20, POLE[1] + 0.78, { s: 0.5, skip: ['bottom'] });
  K.box('stoneCarved', POLE[0] - 0.66, 0.20, POLE[1] - 0.66, POLE[0] + 0.66, 0.64, POLE[1] + 0.66, { s: 0.5, skip: ['bottom'] });
  lab(2, POLE[0] - 0.52, POLE[0] + 0.52, 0.28, 0.56, POLE[1] + 0.668);
  K.cyl('pole', POLE[0], POLE[1], 0.10, 0.64, 18.0, 10, { r1: 0.055 });
  K.cyl('gold', POLE[0], POLE[1], 0.13, 18.0, 18.28, 8, { r1: 0.05 });
  K.b('flag').q(
    [POLE[0] + 0.06, 15.9, POLE[1]], [POLE[0] + 2.75, 15.75, POLE[1] + 0.25],
    [POLE[0] + 2.75, 17.15, POLE[1] + 0.25], [POLE[0] + 0.06, 17.3, POLE[1]],
    1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]],
  );
  return K;
}

// Build the seamless walk-in Armory Interior (South Lobby, 2nd-Floor ROTC Gallery + Stairs, 50.4x73.1 m Drill Hall)
function buildInterior(M) {
  const K = createInterior({
    baseY: 0,
    origin: [0, 0],
    yaw: 0,
    name: 'armory-interior',
    materials: {
      wall: flat(0xe4e0d6, { roughness: 0.88 }), // white-painted brick interior
      trim: flat(0xd4cdc0, { roughness: 0.78 }),
      floor: M.drillFloor,
      wood: flat(0x8c6239, { roughness: 0.58 }),
      steel: flat(0xd6d9db, { roughness: 0.50, metalness: 0.35 }), // white/light-grey painted structural steel trusses
      dark: flat(0x282b30, { roughness: 0.65 }),
      metal: flat(0x9ca2a8, { roughness: 0.40, metalness: 0.65 }),
      gold: flat(0xdfb842, { roughness: 0.50 }),
      paint: flat(0xe5c24a, { roughness: 0.55 }),
      court: M.drillFloor,
      glass: M.glass,
      fabric: flat(0x1f4b2c, { roughness: 0.90 }), // Purdue athletic wall padding / expo drape
      ceiling: flat(0xedeae0, { roughness: 0.92 }),
      deckWood: flat(0xb9a88c, { roughness: 0.85 }), // warm tan wood roof sheathing underside
      crate: flat(0x525b3e, { roughness: 0.82 }), // olive military equipment crates
      drape: flat(0x1f2228, { roughness: 0.90 }), // black-and-gold draped expo tables
      banner: M.banner,
    },
  });

  // Exterior-visible parts go to the 'shell' layer (K.shell, always drawn with the near LOD): floors and threshold steps,
  // the perimeter walls with their ribbon-window glass, the gable faces, the lobby wall seen through the south door, the
  // ceilings and the lit pendants (seen through the north arch window at night). The rest (K.group) is shown by the
  // loader only near the building (`interior: { group, show }`). Collider order is unchanged.
  K.layer('shell');
  // ---- 1. Ground Floor Slab (y = 0.30 m) + Smooth Entry Step Aprons ----
  K.slab({ x0: X0 + 0.18, z0: ZN + 0.18, x1: X1 - 0.18, z1: ZS - 0.18 }, Y_FL1, { thick: 0.30, mat: 'floor', edge: 'trim' });
  // South exterior steps collision (0.0 -> 0.15 -> 0.30, stepH 0.15 m << 0.42 m moveCapsule step-up)
  K.collide([[XM - 2.15, ZS + 0.55], [XM + 2.15, ZS + 0.55], [XM + 2.15, ZS + 1.00], [XM - 2.15, ZS + 1.00]], 0.0, 0.15, { surface: 'concrete', noNav: true });
  K.collide([[XM - 1.90, ZS - 0.25], [XM + 1.90, ZS - 0.25], [XM + 1.90, ZS + 0.55], [XM - 1.90, ZS + 0.55]], 0.0, Y_FL1, { surface: 'concrete', noNav: true });
  // East vestibule floor (2 steps: 0.15 at outer half, 0.30 at inner half) + vestibule walls/roof colliders
  K.slab({ x0: VX - 1.2, z0: VZ0 + 0.35, x1: VX + 0.1, z1: VZ1 - 0.35 }, 0.15, { thick: 0.15, mat: 'trim' });
  K.slab({ x0: X1 - 0.3, z0: VZ0 + 0.35, x1: VX - 1.2, z1: VZ1 - 0.35 }, Y_FL1, { thick: 0.30, mat: 'trim' });
  K.wallWithOpenings([X1, VZ0 + 0.18], [VX, VZ0 + 0.18], { y0: 0, y1: 3.6, thick: 0.34, mat: 'wall' });
  K.wallWithOpenings([VX, VZ1 - 0.18], [X1, VZ1 - 0.18], { y0: 0, y1: 3.6, thick: 0.34, mat: 'wall' });
  K.wallWithOpenings([VX - 0.18, VZ0 + 0.3], [VX - 0.18, VZ1 - 0.3], {
    y0: 0, y1: 3.6, thick: 0.34, mat: 'wall',
    doors: [{ u: 1.7, width: 2.6, y0: 0.15, y1: 2.85, glass: true }],
  });
  K.slab({ x0: X1, z0: VZ0, x1: VX, z1: VZ1 }, 3.55, { thick: 0.25, mat: 'trim', soffit: 'ceiling' });
  // West & North threshold steps (so all 4 portals are smoothly walkable)
  K.slab({ x0: X0 - 1.0, z0: VZC - 1.6, x1: X0 + 0.2, z1: VZC + 1.6 }, 0.15, { thick: 0.15, mat: 'trim' });
  K.slab({ x0: XM - 2.1, z0: ZN - 1.0, x1: XM + 2.1, z1: ZN + 0.2 }, 0.15, { thick: 0.15, mat: 'trim' });

  // ---- 2. Perimeter Interior Walls (inset 0.20 m from outer brick face; open portals aligned with exterior!) ----
  const IX0 = X0 + 0.28, IX1 = X1 - 0.28, IZN = ZN + 0.28, IZS = ZS - 0.28;
  // headhouse inner walls sit 0.5 m in (outer face 0.36 m) so they stay behind the 0.22 m-deep sash glass
  const HX0 = X0 + 0.5, HX1 = X1 - 0.5, HZS = ZS - 0.5;
  // South Front Block Wall (ARM-S1 hero doorway at XM = -187.0, width 2.8 m)
  K.wallWithOpenings([HX0, HZS], [HX1, HZS], {
    y0: Y_FL1, y1: Y_DECK, thick: 0.28, mat: 'wall', revealMat: 'trim',
    doors: [{ u: XM - HX0, width: 2.8, y0: Y_FL1, y1: 3.55, glass: true }],
  });
  // East & West Headhouse Walls
  K.wallWithOpenings([HX1, HZS], [HX1, ZF], { y0: Y_FL1, y1: Y_DECK, thick: 0.28, mat: 'wall' });
  K.wallWithOpenings([HX0, ZF], [HX0, HZS], { y0: Y_FL1, y1: Y_DECK, thick: 0.28, mat: 'wall' });

  // East & West Drill Hall Aisle Walls (11 clear-glass ribbon windows + 1 open 2.6 m doorway each)
  const aisleWinsE = [], aisleWinsW = [];
  for (let k = 0; k < 12; k++) {
    const zc = ZN + (k + 0.5) * BW;
    if (Math.abs(zc - VZC) < 2.8) continue;
    aisleWinsE.push({ u: ZF - zc, width: 3.6, y0: 2.3, y1: 3.9, glass: 'glass' });
    aisleWinsW.push({ u: zc - IZN, width: 3.6, y0: 2.3, y1: 3.9, glass: 'glass' });
  }
  K.wallWithOpenings([IX1, ZF], [IX1, IZN], {
    y0: Y_FL1, y1: 4.95, thick: 0.28, mat: 'wall', revealMat: 'trim', frameMat: 'trim',
    doors: [{ u: ZF - VZC, width: 2.6, y0: Y_FL1, y1: 2.95, glass: true }],
    windows: aisleWinsE,
  });
  K.wallWithOpenings([IX0, IZN], [IX0, ZF], {
    y0: Y_FL1, y1: 4.95, thick: 0.28, mat: 'wall', revealMat: 'trim', frameMat: 'trim',
    doors: [{ u: VZC - IZN, width: 2.6, y0: Y_FL1, y1: 2.95, glass: true }],
    windows: aisleWinsW,
  });
  // North Drill Hall Lower Wall (up to WY0 = 6.8 m; open ARM-N1 portal + 2 aisle clear windows)
  K.wallWithOpenings([IX1, IZN], [IX0, IZN], {
    y0: Y_FL1, y1: WY0, thick: 0.28, mat: 'wall', revealMat: 'trim', frameMat: 'trim',
    doors: [{ u: IX1 - XM, width: 3.6, y0: Y_FL1, y1: 3.25, glass: true }],
    windows: [
      { u: IX1 - (XM + 21.25), width: 3.6, y0: 2.3, y1: 3.9, glass: 'glass' },
      { u: IX1 - (XM - 21.25), width: 3.6, y0: 2.3, y1: 3.9, glass: 'glass' },
    ],
  });
  // Upper North Gable Interior White-Brick Face (y = 6.8..18.0 m, leaving giant semicircular fan window open!)
  {
    const W = K.buf('wall'), zIn = ZN + 0.42;
    const ys = [WY0, WYS];
    for (let i = 1; i <= 14; i++) ys.push(WYS + WR * Math.sin((Math.PI / 2) * (i / 14)));
    ys.push(Y_RIDGE - 0.35);
    const hole = (y) => {
      if (y < WY0 - 1e-6 || y > WYS + WR + 1e-6) return null;
      if (y <= WYS) return [XM - WR, XM + WR];
      const h = Math.sqrt(Math.max(0, WR * WR - (y - WYS) ** 2));
      return [XM - h, XM + h];
    };
    const xl = (y) => Math.max(IX0, XM - dxRoof(y + 0.35)), xr = (y) => Math.min(IX1, XM + dxRoof(y + 0.35));
    const quad = (xa0, xb0, ya, xa1, xb1, yb) => {
      if (Math.max(xb0 - xa0, xb1 - xa1) < 1e-3) return;
      W.q([xa0, ya, zIn], [xb0, ya, zIn], [xb1, yb, zIn], [xa1, yb, zIn], 0.5, 0.5);
    };
    for (let i = 0; i + 1 < ys.length; i++) {
      const ya = ys[i], yb = ys[i + 1]; if (yb - ya < 1e-4) continue;
      const h = hole((ya + yb) / 2);
      if (!h) { quad(xl(ya), xr(ya), ya, xl(yb), xr(yb), yb); continue; }
      const mid = (h[0] + h[1]) / 2, ha = hole(ya) || [mid, mid], hb = hole(yb) || [mid, mid];
      quad(xl(ya), ha[0], ya, xl(yb), hb[0], yb);
      quad(ha[1], xr(ya), ya, hb[1], xr(yb), yb);
    }
    // South Gable Interior White-Brick Face above 2nd-floor headhouse (y = Y_DECK..18.0 m at z = ZF - 0.25)
    const ysS = [Y_DECK, Y_RIDGE - 0.35];
    W.q([xr(ysS[0]), ysS[0], ZF - 0.20], [xl(ysS[0]), ysS[0], ZF - 0.20], [xl(ysS[1]), ysS[1], ZF - 0.20], [xr(ysS[1]), ysS[1], ZF - 0.20], 0.5, 0.5);
  }

  // ---- 3. Headhouse Interior Lobby, ROTC Partitions & 2nd-Floor South Gallery Balcony ----
  // Ground-floor wall between South Lobby and Drill Hall (z = ZF): 3 grand central portal archways + 2 wide stair portals!
  K.wallWithOpenings([IX0, ZF], [IX1, ZF], {
    y0: Y_FL1, y1: Y_FL2 - 0.28, thick: 0.30, mat: 'wall', revealMat: 'trim',
    doors: [
      { u: -205.5 - IX0, width: 2.8, y0: Y_FL1, y1: 3.65 }, // West Gallery Stair access
      { u: -191.2 - IX0, width: 3.2, y0: Y_FL1, y1: 3.75 }, // Left central archway
      { u: XM - IX0, width: 3.4, y0: Y_FL1, y1: 3.75 },     // Hero central archway (aligned with South main entrance!)
      { u: -182.8 - IX0, width: 3.2, y0: Y_FL1, y1: 3.75 }, // Right central archway
      { u: -168.5 - IX0, width: 2.8, y0: Y_FL1, y1: 3.65 }, // East Gallery Stair access
    ],
  });
  K.layer('');
  // Flanking Lobby-to-ROTC wing partitions (x = -195.5 and -178.5, open central corridor doors)
  for (const px of [-195.5, -178.5]) {
    K.wallWithOpenings([px, ZF + 0.16], [px, IZS - 0.16], {
      y0: Y_FL1, y1: Y_FL2 - 0.28, thick: 0.22, mat: 'wall', revealMat: 'trim',
      doors: [{ u: 7.8, width: 2.6, y0: Y_FL1, y1: 2.85 }],
    });
  }
  // 8 Square Cream Concrete Columns supporting the projecting 2nd-Floor South Gallery Balcony (z = -54.2)
  for (const cx of [-208, -202, -196, -190, -184, -178, -172, -166]) {
    K.column(cx, -54.2, { size: 0.44, y0: Y_FL1, y1: Y_FL2 - 0.30, mat: 'trim' });
  }
  // Two Symmetrical Walkable Staircases (West x = -205.5 & East x = -168.5: z = -51.2 -> -44.9, rising 0.30 -> 4.50 m!)
  const stW = K.stairs({ x: -205.5, z: -51.2, dir: 0, width: 2.2, y0: Y_FL1, rise: Y_FL2 - Y_FL1, tread: 0.30, maxStep: 0.20, mat: 'wood', riserMat: 'trim', railMat: 'dark' });
  const stE = K.stairs({ x: -168.5, z: -51.2, dir: 0, width: 2.2, y0: Y_FL1, rise: Y_FL2 - Y_FL1, tread: 0.30, maxStep: 0.20, mat: 'wood', riserMat: 'trim', railMat: 'dark' });
  // 2nd-Floor South ROTC Gallery & Balcony Slab (y = 4.50 m, projecting north to z = -54.5 with stair well cutouts)
  const holeW = { x0: -206.75, z0: -51.6, x1: -204.25, z1: -51.2 + stW.length - 0.02 };
  const holeE = { x0: -169.75, z0: -51.6, x1: -167.25, z1: -51.2 + stE.length - 0.02 };
  K.inShell(() => K.slab({ x0: IX0 + 0.14, z0: -54.5, x1: IX1 - 0.14, z1: IZS - 0.14 }, Y_FL2, {
    thick: 0.30, mat: 'trim', soffit: 'ceiling', edge: 'trim', holes: [holeW, holeE],
  }));
  // Balcony Parapet Railing (z = -54.45, y = 4.50..5.60) + Stairwell Guardrails (open at top z = -44.9!)
  const Dk = K.buf('dark'), Tr = K.buf('trim');
  K.box(Tr, XM, Y_FL2 + 0.42, -54.42, IX1 - IX0 - 0.3, 0.84, 0.16);
  K.box(Dk, XM, Y_FL2 + 1.08, -54.42, IX1 - IX0 - 0.3, 0.06, 0.08);
  for (let x = IX0 + 0.6; x <= IX1 - 0.6; x += 2.0) K.box(Dk, x, Y_FL2 + 0.96, -54.42, 0.05, 0.24, 0.05);
  K.collide([[IX0 + 0.14, -54.52], [IX1 - 0.14, -54.52], [IX1 - 0.14, -54.32], [IX0 + 0.14, -54.32]], Y_FL2, Y_FL2 + 1.12, { surface: 'concrete', noNav: true });
  // Stairwell guardrails on the 2nd floor along the sides and north end of each stair hole
  for (const h of [holeW, holeE]) {
    for (const sx of [h.x0 - 0.06, h.x1 + 0.06]) {
      K.box(Dk, sx, Y_FL2 + 0.55, (h.z0 + h.z1) / 2, 0.08, 1.10, h.z1 - h.z0);
      K.collide([[sx - 0.05, h.z0], [sx + 0.05, h.z0], [sx + 0.05, h.z1], [sx - 0.05, h.z1]], Y_FL2, Y_FL2 + 1.10, { surface: 'metal', noNav: true });
    }
    K.box(Dk, (h.x0 + h.x1) / 2, Y_FL2 + 0.55, h.z0 - 0.06, h.x1 - h.x0 + 0.16, 1.10, 0.08);
    K.collide([[h.x0, h.z0 - 0.10], [h.x1, h.z0 - 0.10], [h.x1, h.z0 + 0.02], [h.x0, h.z0 + 0.02]], Y_FL2, Y_FL2 + 1.10, { surface: 'metal', noNav: true });
  }
  // Black-and-Gold Hanging ROTC Banners along the South Balcony Fascia (z = -54.56)
  const BN = K.buf('banner');
  for (const bx of [-200, -187, -174]) {
    BN.q([bx + 5.2, Y_FL2 - 0.20, -54.56], [bx - 5.2, Y_FL2 - 0.20, -54.56], [bx - 5.2, Y_FL2 + 0.85, -54.56], [bx + 5.2, Y_FL2 + 0.85, -54.56], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  // 2nd-Floor Headhouse Ceiling Grid + Lights, plus 1st-Floor South Lobby/Balcony Under-Soffit Lights
  // Light budget (8 per interior, V-INT-022): 2 real lights per floor here, the troffers and soffit lamps are emissive and
  // each former point light leaves a soft lightPool on the floor below it (one additive draw for all pools)
  K.ceilingGrid({ x0: IX0 + 0.2, z0: ZF + 0.2, x1: IX1 - 0.2, z1: IZS - 0.2 }, 8.15, { every: 3.6, lights: false });
  for (const lx of [-200, -174]) K.light(lx, 7.2, -44.5, { intensity: 30, distance: 26, color: 0xfff1dc });
  for (const lx of [-192, -182]) K.light(lx, 3.95, -46.5, { intensity: 34, distance: 22, color: 0xfff2da });
  for (const lx of [-206, -196, -187, -178, -168]) K.lightPool(lx, -44.5, 3.2, { y: Y_FL2 + 0.012, intensity: 0.16 });
  for (const lx of [-204, -193, -187, -181, -170]) K.lightPool(lx, -45.0, 2.6, { y: Y_FL1 + 0.012, color: 0xfff2da, intensity: 0.26 });
  for (const lx of [-200, -187, -174]) K.lightPool(lx, -53.2, 2.6, { y: Y_FL1 + 0.012, color: 0xfff2da, intensity: 0.26 });
  // South Lobby ROTC Honor Display Cases (flanking the central walkway, leaving x -190..-184 wide open!)
  for (const s of [-1, 1]) {
    const cx = XM + s * 5.2;
    K.box(K.buf('wood'), cx, Y_FL1 + 0.50, -44.0, 1.1, 1.0, 3.2);
    K.box(K.buf('gold'), cx, Y_FL1 + 1.05, -44.0, 0.9, 0.08, 2.8);
    K.collide([[cx - 0.55, -45.6], [cx + 0.55, -45.6], [cx + 0.55, -42.4], [cx - 0.55, -42.4]], Y_FL1, Y_FL1 + 1.1, { surface: 'wood' });
  }

  // ---- 4. 11 Full-Span White Painted Steel Gable Roof Trusses + Wood Roof Sheathing Underside ----
  // shell: the trusses, purlins, lamps and roof underside read through the north arch window from 100 m (before/after shots)
  const [ST, WD, GL, DK] = K.inShell(() => [K.buf('steel'), K.buf('deckWood'), K.buf('light'), K.buf('dark')]);
  const topY = (x) => roofY(x) - 0.35;
  const Y_CHORD = 10.6;
  const trussZs = [];
  for (let k = 1; k <= 11; k++) trussZs.push(ZN + k * BW);
  for (const z of trussZs) {
    // Side aisle steel wall pilasters & knee-braced haunches (column-free floor!)
    for (const s of [-1, 1]) {
      const xWall = s < 0 ? IX0 + 0.25 : IX1 - 0.25;
      const xKnee = XM + s * 13.0;
      K.beam(ST, [xWall, Y_FL1, z], [xWall, topY(xWall), z], 0.26); // wall pilaster
      K.beam(ST, [xWall, topY(xWall), z], [XM, topY(XM), z], 0.24); // sloped top chord
      K.beam(ST, [xWall, 4.35, z], [xKnee, Y_CHORD, z], 0.20);      // sweeping knee brace
      K.beam(ST, [xWall, 4.35, z], [XM + s * 20.5, topY(XM + s * 20.5), z], 0.14); // outer strut
      // Pratt web struts & diagonals from bottom chord (y = 10.6) to sloped top chord
      const xs = [13.0, 10.2, 6.8, 3.8, 0.0].map((d) => XM + s * d);
      for (let i = 0; i < xs.length - 1; i++) {
        const xa = xs[i], xb = xs[i + 1];
        K.beam(ST, [xa, Y_CHORD, z], [xa, topY(xa), z], 0.13);
        K.beam(ST, [xa, Y_CHORD, z], [xb, topY(xb), z], 0.11);
      }
    }
    // Horizontal central nave bottom chord (x = -204..-170 at y = 10.6) + ridge king post
    K.beam(ST, [XM - 13.0, Y_CHORD, z], [XM + 13.0, Y_CHORD, z], 0.22);
    K.beam(ST, [XM, Y_CHORD, z], [XM, topY(XM), z], 0.15);
    // High-bay industrial pendant lamps hanging along the nave chord
    for (const lx of [-197.0, -177.0]) {
      K.beam(DK, [lx, Y_CHORD, z], [lx, Y_CHORD - 0.45, z], 0.05);
      K.box(GL, lx, Y_CHORD - 0.52, z, 0.55, 0.14, 0.55);
    }
  }
  // Longitudinal steel purlins + warm tan wood roof underside sheathing (open under the x = XM ± 4.0 ridge monitor!)
  for (const s of [-1, 1]) {
    for (const off of [24.0, 20.2, 16.4, 12.6, 8.8, 4.2]) {
      const px = XM + s * off;
      K.beam(ST, [px, topY(px) - 0.12, IZN], [px, topY(px) - 0.12, ZF], 0.14);
    }
    const xa = s < 0 ? IX0 : XM + 4.0, xb = s < 0 ? XM - 4.0 : IX1;
    // Sloped warm-tan acoustic wood underside visible from Drill Hall floor
    WD.q([xa, topY(xa) + 0.12, IZN], [xb, topY(xb) + 0.12, IZN], [xb, topY(xb) + 0.12, ZF], [xa, topY(xa) + 0.12, ZF], 0.25, 0.25);
  }
  // Luminous Ridge Clerestory Monitor ceiling & daylight lights
  const MZ0 = -122.5, MZ1 = -55.5;
  WD.q([XM - 4.0, 18.60, MZ0], [XM + 4.0, 18.60, MZ0], [XM + 4.0, 18.60, MZ1], [XM - 4.0, 18.60, MZ1], 0.25, 0.25);
  // Clerestory daylight + North Arch Window daylight + high-bay warm lights
  // 4 real lights for the drill hall (was 14): the arch window, 2 clerestory, 1 warm high-bay fill; the high-bay pendants
  // stay emissive and leave warm lightPools on the drill floor
  K.light(XM, 11.5, -122.5, { intensity: 48, distance: 46, color: 0xe6f2ff });
  for (const lz of [-102, -70]) K.light(XM, 16.2, lz, { intensity: 70, distance: 46, color: 0xf2f7ff });
  K.light(XM, 10.0, -86, { intensity: 46, distance: 48, color: 0xffe8c4 });
  for (const lz of [-112, -96, -80, -64]) for (const lx of [-197.0, -177.0]) K.lightPool(lx, lz, 6.5, { y: Y_FL1 + 0.012, color: 0xffe8c4, intensity: 0.1 });

  // ---- 5. Drill Floor Gold Court / Track Markings + West Athletic Wall Padding + Perimeter ROTC Rooms ----
  const PNT = K.buf('paint'), ly = Y_FL1 + 0.008;
  const line = (ax, az, bx, bz, w = 0.08) => {
    const L = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / L) * w / 2, nz = ((bx - ax) / L) * w / 2;
    PNT.q([ax + nx, ly, az + nz], [bx + nx, ly, bz + nz], [bx - nx, ly, bz - nz], [ax - nx, ly, az - nz]);
  };
  // Perimeter track rectangle & center court boundaries
  const tx0 = -205.5, tx1 = -168.5, tz0 = -120.0, tz1 = -58.5;
  line(tx0, tz0, tx1, tz0, 0.12); line(tx0, tz1, tx1, tz1, 0.12);
  line(tx0, tz0, tx0, tz1, 0.12); line(tx1, tz0, tx1, tz1, 0.12);
  line(tx0, -88.5, tx1, -88.5, 0.10);
  // Signature gold center bullseye circle at (-187.0, -88.5) (photo local-armory-drill-hall.jpg!)
  const ring = (rad, w, seg = 36) => {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      line(XM + Math.cos(a0) * rad, -88.5 + Math.sin(a0) * rad, XM + Math.cos(a1) * rad, -88.5 + Math.sin(a1) * rad, w);
    }
  };
  ring(4.2, 0.14, 40);
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
    PNT.tri([XM, ly, -88.5], [XM + Math.cos(a0) * 1.45, ly, -88.5 + Math.sin(a0) * 1.45], [XM + Math.cos(a1) * 1.45, ly, -88.5 + Math.sin(a1) * 1.45], [0, 0], [1, 0], [0, 1]);
  }
  // West aisle green-and-gold padded athletic wall strip (interior-drill-hall-from-stage.jpg)
  const PAD = K.buf('fabric'), GLD = K.buf('gold');
  for (const [za, zb] of [[-123.0, -100.5], [-95.5, -56.0]]) {
    K.box(PAD, IX0 + 0.22, Y_FL1 + 0.90, (za + zb) / 2, 0.10, 1.80, zb - za);
    K.box(GLD, IX0 + 0.25, Y_FL1 + 1.84, (za + zb) / 2, 0.08, 0.12, zb - za);
  }
  // Modular white ROTC perimeter office/storage rooms tucked into NE & SE corners (clear of East vestibule z -100..-96!)
  for (const [za, zb] of [[-124.2, -112.0], [-65.0, -56.0]]) {
    const x0 = IX1 - 4.4, x1 = IX1 - 0.18;
    K.box(K.buf('wall'), (x0 + x1) / 2, Y_FL1 + 1.55, (za + zb) / 2, x1 - x0, 3.10, zb - za);
    K.box(K.buf('dark'), x0 - 0.04, Y_FL1 + 1.15, (za + zb) / 2, 0.06, 2.30, 1.8); // office double door
    K.collide([[x0, za], [x1, za], [x1, zb], [x0, zb]], Y_FL1, Y_FL1 + 3.10, { surface: 'concrete' });
  }
  // Side-aisle portable steel bleachers (East & West aisles, z -91..-69, facing inward toward center!)
  K.bleacherTier({ x0: IX0 + 0.5, z0: -90.0, x1: IX0 + 4.5, z1: -70.0 }, { dir: '-x', rows: 5, rise: 0.38, tread: 0.80, y0: Y_FL1, mat: 'steel', seatMat: 'gold' });
  K.bleacherTier({ x0: IX1 - 4.5, z0: -90.0, x1: IX1 - 0.5, z1: -70.0 }, { dir: '+x', rows: 5, rise: 0.38, tread: 0.80, y0: Y_FL1, mat: 'steel', seatMat: 'gold' });

  // ---- 6. Tactical Arena Cover (Draped Expo Tables, Military Crates & Display Partitions; central & E-W lanes clear!) ----
  const CR = K.buf('crate'), DR = K.buf('drape'), TP = K.buf('trim');
  const crate = (cx, cz, sx, sy, sz) => {
    K.box(CR, cx, Y_FL1 + sy / 2, cz, sx, sy, sz);
    K.box(Dk, cx, Y_FL1 + sy - 0.06, cz, sx + 0.04, 0.06, sz + 0.04);
    K.collide([[cx - sx / 2, cz - sz / 2], [cx + sx / 2, cz - sz / 2], [cx + sx / 2, cz + sz / 2], [cx - sx / 2, cz + sz / 2]], Y_FL1, Y_FL1 + sy, { surface: 'wood' });
  };
  const expoTable = (cx, cz, sx, sz) => {
    K.box(DR, cx, Y_FL1 + 0.38, cz, sx, 0.76, sz);
    K.box(TP, cx, Y_FL1 + 0.78, cz, sx + 0.06, 0.05, sz + 0.06);
    K.collide([[cx - sx / 2, cz - sz / 2], [cx + sx / 2, cz - sz / 2], [cx + sx / 2, cz + sz / 2], [cx - sx / 2, cz + sz / 2]], Y_FL1, Y_FL1 + 0.80, { surface: 'wood' });
  };
  const booth = (cx, cz, sx, sz) => {
    K.box(DR, cx, Y_FL1 + 0.95, cz, sx, 1.90, sz);
    K.box(GLD, cx, Y_FL1 + 1.88, cz, sx + 0.04, 0.12, sz + 0.04);
    K.collide([[cx - sx / 2, cz - sz / 2], [cx + sx / 2, cz - sz / 2], [cx + sx / 2, cz + sz / 2], [cx - sx / 2, cz + sz / 2]], Y_FL1, Y_FL1 + 1.95, { surface: 'wood' });
  };
  // Symmetrical tactical cover flanking the central x = -187 axial corridor & z = -98 cross-corridor
  for (const s of [-1, 1]) {
    // Southern drill-floor cover pairs (z ~ -68, -78)
    expoTable(XM + s * 8.5, -67.5, 4.2, 1.0);
    crate(XM + s * 13.5, -72.0, 1.6, 1.15, 1.6);
    crate(XM + s * 15.2, -71.5, 1.2, 0.75, 1.2);
    booth(XM + s * 9.5, -79.5, 3.6, 0.35);
    expoTable(XM + s * 9.5, -78.3, 3.2, 0.85);
    // Mid-hall cover flanking the gold center circle (z ~ -88.5)
    crate(XM + s * 7.8, -88.5, 1.4, 1.10, 2.4);
    expoTable(XM + s * 14.0, -88.5, 1.0, 4.0);
    // Northern drill-floor cover (z ~ -106, -115; leaves z -98 cross-lane wide open!)
    booth(XM + s * 9.5, -106.5, 3.6, 0.35);
    expoTable(XM + s * 9.5, -105.3, 3.2, 0.85);
    crate(XM + s * 13.8, -112.5, 1.8, 1.20, 1.4);
    expoTable(XM + s * 7.5, -115.5, 4.0, 1.0);
  }

  // ---- 7. Interior Camera Containment Boxes + Nav Corridors ----
  K.interior({ x0: X0, z0: ZN, x1: X1, z1: ZF }, 0.0, Y_RIDGE + 0.6);
  K.interior({ x0: X0, z0: ZF, x1: X1, z1: ZS }, 0.0, Y_DECK + 0.2);
  K.interior({ x0: X1, z0: VZ0, x1: VX, z1: VZ1 }, 0.0, 3.6);
  // Explicit navOpen highways through all 4 entrances and down the Drill Hall
  K.navOpen.push(
    [XM, -32.0, XM, -58.0, 3.2],
    [XM, -56.0, XM, -128.0, 4.0],
    [VX + 2.5, VZC, X0 - 2.5, VZC, 3.0],
    [-205.5, -56.0, -205.5, -44.0, 2.4],
    [-168.5, -56.0, -168.5, -44.0, 2.4],
  );

  return K;
}

function farKit(M) {
  const K = new Kit(M), FB = [[X0, ZF], [X1, ZF], [X1, ZS], [X0, ZS]];
  K.ringWalls('far', FB, 0, Y_FB, 1 / 4.3);
  K.band('farStone', FB, Y_FB, Y_FB + 0.3, 0.12, { bottom: false });
  K.cap('farDeck', FB, Y_DECK);
  const A = K.b('farAisle'), s = 1 / BW, ye = roofY(X0);
  A.q([X1, 0, ZF], [X1, 0, ZN], [X1, ye, ZN], [X1, ye, ZF], 1, 1, [[0, 0], [(ZF - ZN) * s, 0], [(ZF - ZN) * s, ye * s], [0, ye * s]]);
  A.q([X0, 0, ZN], [X0, 0, ZF], [X0, ye, ZF], [X0, ye, ZN], 1, 1, [[0, 0], [(ZF - ZN) * s, 0], [(ZF - ZN) * s, ye * s], [0, ye * s]]);
  const xo = (y) => (y <= ye ? X1 - XM : dxRoof(y));
  faceZ(K, 'farBrick', ZN, -1, [0, ye, Y_KN0, Y_KN1, Y_PTOP], (y) => XM - (y <= Y_KN0 ? xo(y) : halfC(y)), (y) => XM + (y <= Y_KN0 ? xo(y) : halfC(y)));
  faceZ(K, 'farBrick', ZF, 1, [Y_FB, Y_KN0, Y_KN1, Y_PTOP], (y) => XM - (y < Y_KN0 ? dxRoof(y) : halfC(y)), (y) => XM + (y < Y_KN0 ? dxRoof(y) : halfC(y)));
  const G = K.b('farGlass'), z = ZN - 0.05, n = 10;
  G.q([XM - WR, WY0, z], [XM + WR, WY0, z], [XM + WR, WYS, z], [XM - WR, WYS, z]);
  for (let i = 0; i < n; i++) {
    const a0 = (Math.PI * i) / n, a1 = (Math.PI * (i + 1)) / n;
    G.tri([XM, WYS, z], [XM + WR * Math.cos(a0), WYS + WR * Math.sin(a0), z], [XM + WR * Math.cos(a1), WYS + WR * Math.sin(a1), z], [0, 0], [0, 0], [0, 0]);
  }
  const R = K.b('farRoof');
  for (const sg of [-1, 1]) {
    const xe = sg < 0 ? X0 - OHR : X1 + OHR;
    if (sg < 0) R.q([xe, roofY(xe), ZN - 0.3], [xe, roofY(xe), ZF], [XM, Y_RIDGE, ZF], [XM, Y_RIDGE, ZN - 0.3]);
    else R.q([xe, roofY(xe), ZF], [xe, roofY(xe), ZN - 0.3], [XM, Y_RIDGE, ZN - 0.3], [XM, Y_RIDGE, ZF]);
  }
  K.box('mwhite', XM - 4, 16.1, -122.5, XM + 4, 18.65, -55.5, { skip: ['bottom', 'top'] });
  K.gableRect('metal', XM - 4, -122.5, XM + 4, -55.5, 18.65, 19.2, 'z', { oh: 0.42, s: 1 });
  return K;
}

// Exterior site colliders (pillars & flagpole only — the building itself uses hollow walkable colliders from createInterior!)
function siteSolids() {
  const R = (x0, z0, x1, z1, topY) => ({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], baseY: 0, topY, surface: 'concrete' });
  const S = [];
  for (const s of [-1, 1]) {
    const x = XM + s * PILLAR_DX;
    S.push(R(x - PIER_HW, PILLAR_Z - PIER_HW, x + PIER_HW, PILLAR_Z + PIER_HW, 2.4));
  }
  S.push(R(POLE[0] - 0.78, POLE[1] - 0.78, POLE[0] + 0.78, POLE[1] + 0.78, 0.7));
  return S;
}

export async function build(G = {}, zone) {
  void G; void zone;
  const M = mats();
  const nearExt = nearKit(M).group('armory-near-ext');
  const intK = buildInterior(M);
  const intFin = intK.finish();
  const near = new Group(); near.name = 'armory-near';
  near.add(nearExt, intK.shell, intK.group);
  const far = farKit(M).group('armory-far');
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  // mature shade trees on the Freedom Square lawn both sides of the walk (photos 03/07), shared campus tree system
  const TR = [[XM - 9.5, -29.5, 'oak', 0.95], [XM - 19, -27, 'maple', 0.9], [XM + 9.5, -30, 'oak', 0.92], [XM + 19, -27.5, 'maple', 0.9],
    [XM - 12, -17.5, 'linden', 0.8], [XM + 12.5, -17, 'linden', 0.8]];
  const trees = buildWalkTrees({ trees: TR.map(([x, z, sp, scale]) => ({ x, z, sp, scale })) });
  trees.name = 'armory_trees';
  const tpump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  tpump.frustumCulled = false; tpump.name = 'armory:trees'; tpump.position.set(C[0], 0.5, C[1]);
  tpump.onBeforeRender = (r, sc, camera) => trees.update?.(camera);
  group.add(trees, tpump);
  const stats = {
    tris: nearExt.userData.tris + intFin.tris,
    draws: nearExt.userData.draws + intK.shell.children.length + intK.group.children.filter((c) => c.isMesh).length,
    trisFar: far.userData.tris,
    drawsFar: far.userData.draws,
    interiorTris: intFin.tris - intFin.shellTris, // contents only (hidden beyond `show`); shell: intFin.shellTris
    shellTris: intFin.shellTris,
  };
  group.userData.stats = stats;
  return {
    id: ID,
    replaces: ['way/117147171'],
    footprints: [ARMORY_OUTER_POLY],
    clear: [[[-213.5, -126.5], [-158.0, -126.5], [-158.0, -14.0], [-213.5, -14.0]]],
    group,
    solids: [...siteSolids(), ...intFin.solids],
    boxes: intFin.boxes,
    interiorBoxes: intFin.interiorBoxes,
    lights: intFin.lights,
    navOpen: intFin.navOpen,
    // contents shown by the loader within 60 m of the interior boxes, or through an open portal within 80 m (hotspots.js)
    interior: { group: intK.group, show: 60, see: 80, entrances: [[XM, ZS], [VX, VZC], [X0, VZC], [XM, ZN]] },
    stats,
    update() {},
  };
}
