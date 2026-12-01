// Purdue Armory (OSM way/117147171), generated in code at its true position (centre ~(-187, -81)).
// build(G, zone) -> { id: 'armory', group, solids, stats }.
// Facts used (docs/hifi/g3-southwest.md; photos reference/hifi/armory; Google 3D-tiles height grid; OSM footprint):
//  - Front block (south, facing Third St, z -52..-36.4): 2-storey dark red-brown brick on a limestone water table, flat roof ~9 m
//    behind a brick parapet with limestone coping; rectangular ground-floor windows, round-headed upper windows with limestone arch
//    rings + keystones, limestone sill course and frieze, carved limestone crests on the corner piers, a round-arched limestone
//    doorway in the centre with an iron balcony and arched window above. FREEDOM / SQUARE brick gate pillars, flagpole on an
//    "HONOR" plinth.
//  - Drill hall behind (z -52..-125.7, full 51 m width): one big clay-tile gable roof (ridge ~18.4 m, x ~-187) sweeping down over
//    the side aisles to ~4.9 m eaves; white louvred ridge monitor; brick aisle walls with piers and ribbon windows; north gable with
//    a stepped parapet, limestone kneelers and coping, and the huge semicircular-headed multi-pane window.
// LOD: near (< FAR m) full detail; far = textured prisms + roof planes (< 1k tris).
import { Group } from 'three';
import { Kit, pbr, flat, glassMat, lodRoot, cv, ctex, hasDOM, bayTexture, archHead, faceZ, slantBar } from './lib/g3-southwest-kit.js';

const ID = 'armory', C = [-187, -81], FAR = 250;
const X0 = -212.5, X1 = -161.5, XM = -187.0, ZN = -125.7, ZF = -52.0, ZS = -36.4;
const Y_RIDGE = 18.4, SL = 0.53, OHR = 0.45, KX = 17.0, PAR = 1.0; // roof, aisle-roof overhang, parapet half-width, parapet height
const Y_FB = 9.0, Y_DECK = 8.4; // front block parapet top / roof deck
const BW = (ZF - ZN) / 12; // aisle bay width (12 bays)
const roofY = (x) => Y_RIDGE - SL * Math.abs(x - XM), dxRoof = (y) => (Y_RIDGE - y) / SL;
const Y_KN0 = roofY(XM + KX), Y_KN1 = Y_KN0 + PAR, Y_PTOP = Y_RIDGE + PAR - SL * 0.75;
const halfC = (y) => (y <= Y_KN1 ? KX : Math.max(0.75, (Y_RIDGE + PAR - y) / SL)); // parapet outline half-width
const SB = 1 / 1.74, SVB = 1 / 0.87; // brick texture scale
// big north window
const WR = 5.0, WY0 = 6.8, WYS = 9.6;
// front-block bays: offsets from XM
const FB_BAYS = [5.2, 9.3, 13.4, 17.5], FB_END = 22.0;
const POLE = [-189.5, -31], PILLAR_Z = -22.5, PILLAR_DX = 2.4;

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
function louvreTex() {
  if (!hasDOM) return null;
  const c = cv(64, 64), g = c.getContext('2d');
  g.fillStyle = '#e9e8e2'; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) { const gr = g.createLinearGradient(0, y, 0, y + 8); gr.addColorStop(0, '#f4f3ee'); gr.addColorStop(0.6, '#cfcdc5'); gr.addColorStop(1, '#8f8d86'); g.fillStyle = gr; g.fillRect(0, y, 64, 8); }
  return ctex(c);
}

function mats() {
  const stone = pbr('hifi/math/concrete', { color: 0xece3cf, ns: 0.35 });
  const M = {
    brick: pbr('hifi/math/brick-dark', { color: 0x9a5243, ns: 0.9 }),
    stone,
    tile: pbr('hifi/recitation/clay-tile', { color: 0xffb08c, ns: 0.9 }), // paler orange-red
    glass: glassMat({ color: 0x46535c, roughness: 0.08, metalness: 0.6 }),
    frame: flat(0xe9e7e0, { roughness: 0.6 }),
    door: flat(0x3b2f27, { roughness: 0.6 }), iron: flat(0x1b1c1e, { roughness: 0.5, metalness: 0.5 }),
    soffit: flat(0x3a2c26, { roughness: 0.9 }), ridge: flat(0x8a4535, { roughness: 0.8 }),
    metal: flat(0x8d9192, { roughness: 0.5, metalness: 0.5 }), mwhite: flat(0xe6e5df, { roughness: 0.7 }),
    deck: flat(0x8f8f8b, { roughness: 0.95 }), walk: flat(0xbcb7ac, { roughness: 0.95 }), bronze: flat(0x5a4a32, { roughness: 0.45, metalness: 0.6 }),
    shrub: flat(0x34502a, { roughness: 1 }), pole: flat(0xd8d9d8, { roughness: 0.3, metalness: 0.7 }),
    farDeck: flat(0x9c9d9a, { roughness: 0.95 }), farRoof: flat(0x8f4a3a, { roughness: 0.9 }), farBrick: flat(0x6e3a30, { roughness: 0.9 }), farStone: flat(0xd8d0bf), farGlass: flat(0x3a454f, { roughness: 0.3 }),
  };
  const Std = stone.constructor;
  M.louvre = hasDOM ? new Std({ map: louvreTex(), roughness: 0.7 }) : M.mwhite;
  M.label = hasDOM ? new Std({ map: labels(), roughness: 0.9 }) : stone;
  M.flag = hasDOM ? new Std({ map: flagTex(), roughness: 0.9, side: 2 }) : M.ridge;
  M.far = hasDOM ? new Std({ map: bayTexture({ wall: '#713a30', win: '#3a4048', frame: '#e3e0d8', wx: [0.28, 0.72], wy: [0.28, 0.8], mull: 1, band: { color: '#d8d0bf', y0: 0.0, y1: 0.1 } }), roughness: 0.9 }) : M.farBrick;
  M.farAisle = hasDOM ? new Std({ map: bayTexture({ wall: '#713a30', win: '#3a4048', frame: '#e3e0d8', wx: [0.2, 0.8], wy: [0.37, 0.64], mull: 2 }), roughness: 0.9 }) : M.farBrick;
  return M;
}

// axis box from wall-local (u, v, depth) coordinates (all our faces are axis-aligned)
function fbox(K, mat, W, u0, u1, y0, y1, d0, d1, o) {
  const p = W.P(u0, y0, d0), q = W.P(u1, y1, d1);
  K.box(mat, Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2]), o);
}

const win = (uc, w, v0, v1, o = {}) => ({ u0: uc - w / 2, u1: uc + w / 2, v0, v1, depth: 0.22, glass: 'glass', frame: 'frame', fw: 0.06, recessMat: 'brick', ...o });

// one front-block face: a->b with outward normal n; bays = [{u, w, mull}] ; returns W
function frontFace(K, a, b, n, bays, extraOps = []) {
  const ops = [...extraOps], arches = [];
  for (const B of bays) {
    ops.push(win(B.u, B.w, 1.3, 3.5, { mull: B.mull, tran: [0.62], sill: { mat: 'stone', h: 0.12, out: 0.06 } }));
    const rise = B.w > 2.2 ? 0.7 : 0.55, vs = 7.25 - rise;
    ops.push(win(B.u, B.w, 4.75, 7.25, { mull: B.mull, tran: [(vs - 4.75) / 2.5 * 0.62] }));
    arches.push({ u0: B.u - B.w / 2, u1: B.u + B.w / 2, vs, rise });
  }
  const W = K.wall(a, b, { y0: 0, y1: Y_FB, ops, mat: 'brick', su: SB, sv: SVB, normal: n });
  for (const A of arches) archHead(K, W, { ...A, mat: 'brick', trim: 'stone', tw: 0.2, tout: 0.05, key: 0.32, depth: 0.22, su: SB, sv: SVB });
  // stone panel frames in the parapet over each bay and diamond insets between the upper windows
  const S = K.b('stone');
  for (const B of bays) {
    const hw = Math.max(0.9, B.w / 2 + 0.2), y0 = 8.0, y1 = 8.7, t = 0.1;
    fbox(K, 'stone', W, B.u - hw, B.u + hw, y0, y0 + t, 0, 0.05); fbox(K, 'stone', W, B.u - hw, B.u + hw, y1 - t, y1, 0, 0.05);
    fbox(K, 'stone', W, B.u - hw, B.u - hw + t, y0, y1, 0, 0.05); fbox(K, 'stone', W, B.u + hw - t, B.u + hw, y0, y1, 0, 0.05);
  }
  const bs = [...bays].sort((p, q) => p.u - q.u), us = bs.map((B) => B.u);
  for (let i = 0; i + 1 < us.length; i++) {
    const u = (us[i] + us[i + 1]) / 2, gap = us[i + 1] - us[i] - (bs[i].w + bs[i + 1].w) / 2; if (gap < 0.9) continue;
    const r = 0.26, y = 5.9; S.q(W.P(u, y - r, 0.03), W.P(u + r, y, 0.03), W.P(u, y + r, 0.03), W.P(u - r, y, 0.03));
  }
  return W;
}

// rectangular opening cut in a faceZ plane (zf, facing nz): reveal, glass, frame bars
function holeZ(K, zf, nz, x0, x1, y0, y1, d, mull = [], tran = []) {
  const zi = zf - nz * d, R = K.b('brick');
  const P = (x, y, z) => [x, y, z];
  R.q(P(x0, y0, zf), P(x0, y0, zi), P(x0, y1, zi), P(x0, y1, zf)); R.q(P(x1, y0, zi), P(x1, y0, zf), P(x1, y1, zf), P(x1, y1, zi));
  R.q(P(x0, y1, zf), P(x1, y1, zf), P(x1, y1, zi), P(x0, y1, zi)); R.q(P(x0, y0, zi), P(x1, y0, zi), P(x1, y0, zf), P(x0, y0, zf));
  K.b('glass').q(P(x0, y0, zi), P(x1, y0, zi), P(x1, y1, zi), P(x0, y1, zi), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const fz0 = Math.min(zi, zi + nz * 0.05), fz1 = Math.max(zi, zi + nz * 0.05), fw = 0.06;
  const bar = (a0, b0, a1, b1) => K.box('frame', a0, b0, fz0, a1, b1, fz1);
  bar(x0, y0, x1, y0 + fw); bar(x0, y1 - fw, x1, y1); bar(x0, y0, x0 + fw, y1); bar(x1 - fw, y0, x1, y1);
  for (const f of mull) { const x = x0 + (x1 - x0) * f; bar(x - fw / 2, y0, x + fw / 2, y1); }
  for (const f of tran) { const y = y0 + (y1 - y0) * f; bar(x0, y - fw / 2, x1, y + fw / 2); }
  K.box('stone', x0 - 0.08, y0 - 0.12, Math.min(zf, zf + nz * 0.08), x1 + 0.08, y0, Math.max(zf, zf + nz * 0.08));
}

// the great semicircular-headed window of the north gable
function bigWindow(K) {
  const zf = ZN, zi = ZN + 0.35, n = 28, xl = XM - WR, xr = XM + WR;
  const arc = (i) => { const a = Math.PI - (Math.PI * i) / n; return [XM + WR * Math.cos(a), WYS + WR * Math.sin(a)]; };
  const G = K.b('glass'), R = K.b('brick'), T = K.b('stone');
  G.q([xl, WY0, zi], [xr, WY0, zi], [xr, WYS, zi], [xl, WYS, zi], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  R.q([xl, WY0, zf], [xl, WY0, zi], [xl, WYS, zi], [xl, WYS, zf]); R.q([xr, WY0, zi], [xr, WY0, zf], [xr, WYS, zf], [xr, WYS, zi]);
  const tw = 0.42;
  for (let i = 0; i < n; i++) {
    const [xa, ya] = arc(i), [xb, yb] = arc(i + 1);
    G.tri([XM, WYS, zi], [xa, ya, zi], [xb, yb, zi], [0.5, 0], [0, 1], [1, 1]);
    R.q([xa, ya, zf], [xb, yb, zf], [xb, yb, zi], [xa, ya, zi]);
    const o = (x, y) => [XM + ((x - XM) / WR) * (WR + tw), WYS + ((y - WYS) / WR) * (WR + tw)], [Xa, Ya] = o(xa, ya), [Xb, Yb] = o(xb, yb);
    T.q([xa, ya, zf - 0.06], [Xa, Ya, zf - 0.06], [Xb, Yb, zf - 0.06], [xb, yb, zf - 0.06]); T.q([Xa, Ya, zf - 0.06], [Xa, Ya, zf], [Xb, Yb, zf], [Xb, Yb, zf - 0.06]);
  }
  K.box('stone', XM - 0.35, WYS + WR - 0.1, zf - 0.12, XM + 0.35, WYS + WR + tw + 0.2, zf + 0.02); // keystone
  for (const s of [-1, 1]) K.box('stone', s < 0 ? xl - 0.2 : xr, WY0, zf - 0.06, s < 0 ? xl : xr + 0.2, WYS, zf); // jamb strips
  K.box('stone', xl - 0.35, WY0 - 0.28, zf - 0.18, xr + 0.35, WY0, zf + 0.1); // sill
  // mullions (every ~0.63 m) and transoms (~1.05 m)
  const zb0 = zi - 0.07, zb1 = zi, fw = 0.08;
  for (let k = 0; k <= 14; k++) { const x = xl + (2 * WR * k) / 14, dx = Math.abs(x - XM), top = dx >= WR ? WYS : WYS + Math.sqrt(WR * WR - dx * dx); K.box('frame', x - fw / 2, WY0, zb0, x + fw / 2, top, zb1); }
  for (let y = WY0 + 1.05; y < WYS + WR - 0.3; y += 1.05) { const hw = y <= WYS ? WR : Math.sqrt(WR * WR - (y - WYS) ** 2); K.box('frame', XM - hw, y - fw / 2, zb0, XM + hw, y + fw / 2, zb1); }
  K.box('frame', xl, WYS - fw / 2, zb0, xr, WYS + fw / 2, zb1);
}

// gable parapet outline (shared by north and south gables)
function gableCoping(K, z0, z1) {
  const t = 0.12, th = 0.3;
  for (const s of [-1, 1]) slantBar(K, 'stone', z0, z1, [XM + s * (KX + 0.05), Y_KN1 + t], [XM + s * 0.75, Y_PTOP + t], th);
  K.box('stone', XM - 0.75, Y_PTOP + t - th, z0, XM + 0.75, Y_PTOP + t, z1);
  // stepped crown: a raised apex block and a shoulder step part-way down each slope (brick with stone caps)
  K.box('brick', XM - 1.1, Y_PTOP - 0.9, z0 + 0.04, XM + 1.1, Y_PTOP + 0.55, z1 - 0.04, { s: 1 / 1.74 }); K.box('stone', XM - 1.25, Y_PTOP + 0.55, z0 - 0.04, XM + 1.25, Y_PTOP + 0.8, z1 + 0.04, { s: 0.5 });
  for (const s of [-1, 1]) { const f = 0.5, x = XM + s * (0.75 + (KX - 0.75) * f), y = Y_PTOP - (Y_PTOP - Y_KN1) * f; K.box('brick', x - 0.8, y - 0.9, z0 + 0.04, x + 0.8, y + 0.65, z1 - 0.04, { s: 1 / 1.74 }); K.box('stone', x - 0.92, y + 0.65, z0 - 0.04, x + 0.92, y + 0.88, z1 + 0.04, { s: 0.5 }); }
  for (const s of [-1, 1]) { const xa = XM + s * KX; K.box('stone', Math.min(xa - s * 0.35, xa + s * 0.75), Y_KN0 - 0.25, z0 - 0.05, Math.max(xa - s * 0.35, xa + s * 0.75), Y_KN1 + 0.2, z1 + 0.05); }
}

function nearKit(M) {
  const K = new Kit(M);
  // ---------------- front block ----------------
  const southBays = [];
  for (const s of [-1, 1]) { for (const o of FB_BAYS) southBays.push({ u: XM + s * o - X0, w: 1.9, mull: [0.5] }); southBays.push({ u: XM + s * FB_END - X0, w: 2.7, mull: [1 / 3, 2 / 3] }); }
  const uc = XM - X0;
  const door = { u0: uc - 1.4, u1: uc + 1.4, v0: 0.3, v1: 4.0, depth: 0.8, glass: 'door', frame: null, recessMat: 'stone' };
  const above = win(uc, 1.7, 4.75, 7.4, { mull: [0.5], tran: [0.55], depth: 0.25 });
  const WS = frontFace(K, [X0, ZS], [X1, ZS], [0, 1], southBays, [door, above]);
  archHead(K, WS, { u0: uc - 1.4, u1: uc + 1.4, vs: 2.6, rise: 1.4, mat: 'brick', trim: 'stone', tw: 0.45, tout: 0.1, key: 0.5, depth: 0.8, su: SB, sv: SVB, n: 16 });
  archHead(K, WS, { u0: uc - 0.85, u1: uc + 0.85, vs: 6.55, rise: 0.85, mat: 'brick', trim: 'stone', tw: 0.22, tout: 0.05, key: 0.34, depth: 0.25, su: SB, sv: SVB });
  // doorway: stone jambs, fanlight, door leaves, steps, balcony on corbels
  for (const s of [-1, 1]) fbox(K, 'stone', WS, s < 0 ? uc - 1.85 : uc + 1.4, s < 0 ? uc - 1.4 : uc + 1.85, 0.3, 2.6, 0, 0.1);
  fbox(K, 'glass', WS, uc - 1.4, uc + 1.4, 2.5, 2.6, -0.78, -0.7);
  fbox(K, 'stone', WS, uc - 2.1, uc + 2.1, 0, 0.15, 0, 1.0); fbox(K, 'stone', WS, uc - 1.8, uc + 1.8, 0.15, 0.3, 0, 0.55);
  fbox(K, 'stone', WS, uc - 1.6, uc + 1.6, 4.3, 4.45, 0, 0.9);
  for (const s of [-1, 1]) fbox(K, 'stone', WS, uc + s * 1.2 - 0.18, uc + s * 1.2 + 0.18, 3.85, 4.3, 0, 0.75);
  fbox(K, 'iron', WS, uc - 1.55, uc + 1.55, 5.47, 5.55, 0.82, 0.88);
  for (let u = uc - 1.5; u <= uc + 1.51; u += 0.15) fbox(K, 'iron', WS, u - 0.015, u + 0.015, 4.45, 5.47, 0.83, 0.86);
  for (const s of [-1, 1]) for (let d = 0.1; d < 0.85; d += 0.15) fbox(K, 'iron', WS, uc + s * 1.53 - 0.015, uc + s * 1.53 + 0.015, 4.45, 5.5, d, d + 0.03);
  // side faces (3 bays each)
  const sideBays = [3.9, 7.8, 11.7].map((u) => ({ u, w: 2.6, mull: [1 / 3, 2 / 3] }));
  const WE = frontFace(K, [X1, ZS], [X1, ZF], [1, 0], sideBays), WW = frontFace(K, [X0, ZF], [X0, ZS], [-1, 0], sideBays);
  // water table (split around the door), sill course, frieze, coping, roof deck
  fbox(K, 'stone', WS, 0, uc - 2.1, 0, 0.9, 0, 0.08); fbox(K, 'stone', WS, uc + 2.1, WS.L, 0, 0.9, 0, 0.08);
  for (const W of [WE, WW]) fbox(K, 'stone', W, 0, W.L, 0, 0.9, 0, 0.08);
  const FB = [[X0, ZF], [X1, ZF], [X1, ZS], [X0, ZS]];
  K.band('stone', FB, 4.25, 4.5, 0.08, { s: 0.5 });
  K.band('stone', FB, 7.6, 7.8, 0.06, { s: 0.5 });
  K.band('stone', FB, Y_FB, Y_FB + 0.3, 0.12, { s: 0.5, bottom: true });
  K.band('brick', FB, Y_DECK, Y_FB + 0.3, -0.35, { top: true, bottom: false });
  K.box('deck', X0 + 0.3, Y_DECK - 0.05, ZF + 0.3, X1 - 0.3, Y_DECK, ZS - 0.3, { skip: ['bottom'] });
  // corner piers with carved limestone crests
  for (const [cx, cz, sx, sz] of [[X0, ZS, 1, -1], [X1, ZS, -1, -1], [X0, ZF, 1, 1], [X1, ZF, -1, 1]]) {
    const xa = cx - sx * 0.12, xb = cx + sx * 1.3, za = cz - sz * 0.12, zb = cz + sz * 1.3;
    K.box('brick', Math.min(xa, xb), 0.9, Math.min(za, zb), Math.max(xa, xb), Y_FB, Math.max(za, zb), { s: SB, skip: ['top', 'bottom'] });
    const ya = 7.5, yb = 8.95, xc = cx - sx * 0.18, xd = cx + sx * 1.36, zc = cz - sz * 0.18, zd = cz + sz * 1.36;
    K.box('stone', Math.min(xc, xd), ya, Math.min(zc, zd), Math.max(xc, xd), yb, Math.max(zc, zd), { s: 0.5 });
  }
  // shrubs along the front
  for (const [xa, xb] of [[X0 + 2.5, XM - 3.2], [XM + 3.2, X1 - 2.5]]) for (let x = xa; x <= xb; x += 1.5) K.cyl('shrub', x, ZS + 1.0, 0.65, 0.0, 1.05, 8, { r1: 0.35 });

  // ---------------- drill hall ----------------
  // aisle walls: 12 bays, ribbon windows, brick piers with stone caps
  const aisle = (a, b, n, uOfZ) => {
    const ops = [];
    for (let k = 0; k < 12; k++) { const zc = ZN + (k + 0.5) * BW; if (n[0] > 0 && zc > -101.1 && zc < -95) continue; ops.push(win(uOfZ(zc), 3.6, 2.3, 3.9, { depth: 0.2, mull: [1 / 3, 2 / 3], sill: { mat: 'stone', h: 0.12, out: 0.06 } })); }
    const W = K.wall(a, b, { y0: 0, y1: roofY(X0), ops, mat: 'brick', su: SB, sv: SVB, normal: n });
    for (let k = 0; k <= 12; k++) { const u = uOfZ(ZN + k * BW); fbox(K, 'brick', W, u - 0.25, u + 0.25, 0.6, 4.0, 0, 0.35, { s: SB }); fbox(K, 'stone', W, u - 0.3, u + 0.3, 4.0, 4.22, 0, 0.42, { s: 0.5 }); }
    fbox(K, 'stone', W, 0, W.L, 0, 0.6, 0, 0.08, { s: 0.5 });
    return W;
  };
  aisle([X1, ZF], [X1, ZN], [1, 0], (z) => ZF - z);
  aisle([X0, ZN], [X0, ZF], [-1, 0], (z) => z - ZN);
  // north gable: two aisle end walls (following the roof) + parapeted centre with the great window
  const aisleWinX = (s) => XM + s * 21.25;
  for (const s of [-1, 1]) {
    const xo = s < 0 ? X0 : X1, xin = XM + s * KX, wc = aisleWinX(s), ys = [0, 2.3, 3.9, roofY(xo), Y_KN0];
    const outer = (y) => (y <= roofY(xo) ? xo : XM + s * dxRoof(y));
    const xl = s < 0 ? outer : () => xin, xr = s < 0 ? () => xin : outer;
    faceZ(K, 'brick', ZN, -1, ys, xl, xr, (y) => (y >= 2.3 - 1e-6 && y <= 3.9 + 1e-6 ? [wc - 1.8, wc + 1.8] : null), SB, SVB);
    holeZ(K, ZN, -1, wc - 1.8, wc + 1.8, 2.3, 3.9, 0.2, [1 / 3, 2 / 3]);
    K.box('stone', s < 0 ? X0 - 0.08 : xin, 0, ZN - 0.08, s < 0 ? xin : X1 + 0.08, 0.6, ZN, { s: 0.5 });
  }
  {
    const ys = [0, WY0, WYS]; for (let i = 1; i <= 14; i++) ys.push(WYS + WR * Math.sin((Math.PI / 2) * (i / 14)));
    ys.push(Y_KN1, Y_PTOP);
    const hole = (y) => { if (y < WY0 - 1e-6 || y > WYS + WR + 1e-6) return null; if (y <= WYS) return [XM - WR, XM + WR]; const h = Math.sqrt(Math.max(0, WR * WR - (y - WYS) ** 2)); return [XM - h, XM + h]; };
    faceZ(K, 'brick', ZN, -1, [...new Set(ys)].sort((a, b) => a - b), (y) => XM - halfC(y), (y) => XM + halfC(y), hole, SB, SVB);
    bigWindow(K);
    K.box('stone', XM - KX, 0, ZN - 0.08, XM + KX, 0.6, ZN, { s: 0.5 });
    for (const s of [-1, 1]) { const x = XM + s * KX; K.box('brick', x - 0.6, 0.6, ZN - 0.3, x + 0.6, Y_KN0 - 0.25, ZN, { s: SB, skip: ['pz'] }); K.box('stone', x - 0.7, 0, ZN - 0.38, x + 0.7, 0.6, ZN, { s: 0.5 }); }
    gableCoping(K, ZN - 0.14, ZN + 0.3);
  }
  // front block north face above the aisle roofs, and the south gable parapet above the front block
  faceZ(K, 'brick', ZF, -1, [roofY(X0), Y_FB], () => X0, () => X1, (y) => [XM - dxRoof(y), XM + dxRoof(y)], SB, SVB);
  { const hs = (y) => (y < Y_KN0 ? dxRoof(y) : halfC(y)); faceZ(K, 'brick', ZF, 1, [Y_FB, Y_KN0, Y_KN1, Y_PTOP], (y) => XM - hs(y), (y) => XM + hs(y), () => null, SB, SVB); }
  gableCoping(K, ZF - 0.3, ZF + 0.14);
  // roof planes (clay tile), the aisle portions overhanging the north end walls
  const TB = K.b('tile'), ts = 1 / 2.4;
  for (const s of [-1, 1]) {
    const xe = s < 0 ? X0 - OHR : X1 + OHR, xk = XM + s * KX;
    const plane = (xa, xb, za, zb) => {
      const ya = roofY(xa), yb = roofY(xb), sa = Math.abs(xa - xe) * Math.hypot(1, SL), sb = Math.abs(xb - xe) * Math.hypot(1, SL);
      TB.q([xa, ya, za], [xa, ya, zb], [xb, yb, zb], [xb, yb, za], 1, 1, [[za * ts, sa * ts], [zb * ts, sa * ts], [zb * ts, sb * ts], [za * ts, sb * ts]]);
    };
    plane(xe, xk, ZN - 0.3, ZF); plane(xk, XM, ZN, ZF);
    const ye = roofY(xe);
    K.box('soffit', Math.min(xe, xe - s * 0.06), ye - 0.3, ZN - 0.3, Math.max(xe, xe - s * 0.06), ye + 0.03, ZF); // fascia
    K.b('soffit').q([s < 0 ? X0 : X1, ye - 0.27, ZN - 0.3], [s < 0 ? X0 : X1, ye - 0.27, ZF], [xe, ye - 0.27, ZF], [xe, ye - 0.27, ZN - 0.3]);
    slantBar(K, 'soffit', ZN - 0.34, ZN - 0.28, [xe, ye + 0.03], [xk, Y_KN0 + 0.03], 0.32); // barge board on the aisle end
  }
  K.box('ridge', XM - 0.2, Y_RIDGE - 0.12, ZN, XM + 0.2, Y_RIDGE + 0.1, ZF);
  // ridge monitor: louvred white walls, posts, low metal gable roof
  const MZ0 = -122.5, MZ1 = -55.5, MX = 4.0, MY0 = 16.1, MY1 = 18.6, MYR = 19.1, L = K.b('louvre');
  for (const s of [-1, 1]) { const x = XM + s * MX; L.q([x, MY0, MZ0], [x, MY0, MZ1], [x, MY1, MZ1], [x, MY1, MZ0], 1, 1, [[MZ0, MY0 / 1.0], [MZ1, MY0], [MZ1, MY1], [MZ0, MY1]]); for (let z = MZ0; z <= MZ1 + 0.01; z += 3.5) K.box('mwhite', x - 0.1, MY0, z - 0.1, x + 0.1, MY1, z + 0.1); }
  const MW = K.b('mwhite');
  for (const z of [MZ0, MZ1]) { MW.q([XM - MX, MY0, z], [XM + MX, MY0, z], [XM + MX, MY1, z], [XM - MX, MY1, z]); MW.tri([XM - MX, MY1, z], [XM + MX, MY1, z], [XM, MYR, z], [0, 0], [1, 0], [0.5, 1]); }
  K.gableRect('metal', XM - MX, MZ0, XM + MX, MZ1, MY1, MYR, 'z', { oh: 0.4, s: 1 });
  // east vestibule
  const VX = X1 + 2.8, VZ0 = -100, VZ1 = -96;
  K.box('brick', X1, 0, VZ0, VX, 3.6, VZ1, { s: SB, skip: ['bottom', 'nx'] });
  K.box('stone', X1, 3.6, VZ0 - 0.12, VX + 0.12, 3.85, VZ1 + 0.12, { s: 0.5, skip: ['bottom'] });
  K.box('stone', X1, 0, VZ0 - 0.06, VX + 0.06, 0.5, VZ1 + 0.06, { s: 0.5, skip: ['bottom', 'top'] });
  K.box('door', VX, 0.05, -98.75, VX + 0.03, 2.45, -97.25); K.box('stone', VX, 2.45, -98.95, VX + 0.08, 2.75, -97.05);
  // ---------------- site: walk, gate pillars, fence, flagpole ----------------
  K.box('walk', XM - 1.6, 0, ZS, XM + 1.6, 0.04, -14, { skip: ['bottom'] });
  const LB = K.b('label'), lab = (row, x0, x1, y0, y1, z) => LB.q([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], 1, 1, [[0, 1 - (row + 1) / 3 + 0.02], [1, 1 - (row + 1) / 3 + 0.02], [1, 1 - row / 3 - 0.02], [0, 1 - row / 3 - 0.02]]);
  for (const s of [-1, 1]) {
    const x = XM + s * PILLAR_DX, z = PILLAR_Z;
    K.box('stone', x - 0.55, 0, z - 0.55, x + 0.55, 0.4, z + 0.55, { s: 0.5, skip: ['bottom'] });
    K.box('brick', x - 0.45, 0.4, z - 0.45, x + 0.45, 2.05, z + 0.45, { s: SB, skip: ['bottom', 'top'] });
    K.box('stone', x - 0.52, 2.05, z - 0.52, x + 0.52, 2.25, z + 0.52, { s: 0.5 }); K.box('stone', x - 0.36, 2.25, z - 0.36, x + 0.36, 2.36, z + 0.36, { s: 0.5 });
    K.box('stone', x - 0.42, 1.68, z + 0.45, x + 0.42, 1.98, z + 0.47, { s: 0.5 });
    lab(s < 0 ? 0 : 1, x - 0.4, x + 0.4, 1.7, 1.96, z + 0.475);
    K.box('bronze', x - 0.24, 1.0, z + 0.45, x + 0.24, 1.5, z + 0.47);
    // iron fence running outward from the pillar
    const xa = x + s * 0.6, xb = XM + s * 16;
    for (let xx = xa; s * (xb - xx) >= -1e-6; xx += s * 2.0) K.box('iron', xx - 0.04, 0, z - 0.04, xx + 0.04, 1.05, z + 0.04);
    for (const y of [0.32, 0.95]) K.box('iron', Math.min(xa, xb), y - 0.025, z - 0.025, Math.max(xa, xb), y + 0.025, z + 0.025);
  }
  K.box('stone', POLE[0] - 0.7, 0, POLE[1] - 0.7, POLE[0] + 0.7, 0.55, POLE[1] + 0.7, { s: 0.5, skip: ['bottom'] });
  lab(2, POLE[0] - 0.5, POLE[0] + 0.5, 0.18, 0.46, POLE[1] + 0.705);
  K.cyl('pole', POLE[0], POLE[1], 0.1, 0.55, 18, 10, { r1: 0.055 }); K.cyl('pole', POLE[0], POLE[1], 0.12, 18, 18.25, 8);
  K.b('flag').q([POLE[0] + 0.06, 15.9, POLE[1]], [POLE[0] + 2.7, 15.75, POLE[1] + 0.25], [POLE[0] + 2.7, 17.15, POLE[1] + 0.25], [POLE[0] + 0.06, 17.3, POLE[1]], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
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
  for (let i = 0; i < n; i++) { const a0 = (Math.PI * i) / n, a1 = (Math.PI * (i + 1)) / n; G.tri([XM, WYS, z], [XM + WR * Math.cos(a0), WYS + WR * Math.sin(a0), z], [XM + WR * Math.cos(a1), WYS + WR * Math.sin(a1), z], [0, 0], [0, 0], [0, 0]); }
  const R = K.b('farRoof');
  for (const sg of [-1, 1]) { const xe = sg < 0 ? X0 - OHR : X1 + OHR; R.q([xe, roofY(xe), ZN - 0.3], [xe, roofY(xe), ZF], [XM, Y_RIDGE, ZF], [XM, Y_RIDGE, ZN - 0.3]); }
  K.box('farDeck', XM - 4, 16.1, -116, XM + 4, 18.6, -60, { skip: ['bottom'] });
  return K;
}

function solids() {
  const R = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const S = [[[-212.2, -36.3], [-188.6, -36.5], [-187.0, -36.5], [-177.7, -36.5], [-161.3, -36.6], [-161.6, -86.9], [-161.7, -88.0], [-161.8, -104.4], [-161.9, -125.7], [-166.5, -125.7], [-173.7, -125.7], [-212.8, -125.4]]];
  S.push(R(X1, -100, X1 + 2.8, -96));
  for (const s of [-1, 1]) { const x = XM + s * PILLAR_DX; S.push(R(x - 0.55, PILLAR_Z - 0.55, x + 0.55, PILLAR_Z + 0.55)); }
  S.push(R(POLE[0] - 0.7, POLE[1] - 0.7, POLE[0] + 0.7, POLE[1] + 0.7));
  return S;
}

export async function build(G = {}, zone) {
  void G; void zone;
  const M = mats();
  const near = nearKit(M).group('armory-near'), far = farKit(M).group('armory-far');
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const stats = { tris: near.userData.tris, draws: near.userData.draws, trisFar: far.userData.tris, drawsFar: far.userData.draws };
  group.userData.stats = stats;
  return { id: ID, group, solids: solids(), stats, update() {} };
}
