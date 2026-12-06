// Hall of Data Science and AI (DSAI, OSM way/117146492, ref SCHL; formerly Helen B. Schleman Hall: 1930 Pharmacy building + 1987-90
// U-shaped addition, renovated 2023-24 by MSKTD / Payette / Workshop, dedicated Oct 2024). Generated in code. Team alt/academic-eng.
// build(G, zone) -> { id, replaces, group, solids, clear, view, terrainAware, update, stats }.
// Everything is modelled in a local frame (s, t) aligned with the walls: world = O + s*U + t*V (the near/far groups are rotated).
// Masses (local): the 1930 wing (s 0-43.5, t 0-17.6: limestone quoins, stone base + belt, flat-arch lintels, hipped tile roof with
// deep bronze-guttered eaves and two arcaded brick chimneys), the 1989 NW bar (s 9.6-15.6), SW wing (t 48.8-55.3), SE blocks and the
// cross wing (s 25.8-33.8), all 3 storeys under hipped clay-tile roofs (union of hip rectangles: the z-buffer forms the valleys),
// a 1-storey infill under a flat roof, and the 1-storey east block whose roof is the green-roof terrace (pavers, sedum, red rail).
// The 2024 entrance (black louvred portal, white canopy, storefront) sits in the NW face of the NW bar beside the 1930 wing.
// References: reference/alt/dsai/ (MSKTD key photo, JMoga11 green-roof photos; see sources.txt), Esri ortho (scratch only), OSM.
// Walk-in interior (lib/alt-academic-eng-int-dsai.js: lobby, commons, learning-stair atrium, gallery): the NW bar, infill and
// cross-wing solids are split round it (slab y0), and a veil (dsai-veil: the storefront glass, mullions, transoms and door
// leaves) hides while the interior is shown so the open door reads from inside.
import { Group } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, fillPoly, ribbon, std, tex, rng, inPoly } from './lib/common.js';
import { canvasTex, makeFace, fRevS, fRevY, fBox, aBox, tube, vCyl, blob, lodPump, sumTris } from './lib/g7-extras-kit.js';
import { pbr } from './lib/g5-farwest-kit.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import { dsaiInterior } from './lib/alt-academic-eng-int-dsai.js';

const ID = 'dsai', FAR = 250;
const O = [-61.9398, -223.7178], U = [0.6242978, 0.7811864], V = [-0.7811864, 0.6242978];
const W = (s, t) => [O[0] + s * U[0] + t * V[0], O[1] + s * U[1] + t * V[1]];
const L2 = (x, z) => { const dx = x - O[0], dz = z - O[1]; return [dx * U[0] + dz * U[1], dx * V[0] + dz * V[1]]; };
const ROT = Math.atan2(-U[1], U[0]); // three.js Ry: local +x -> U, local +z -> V
const C = W(26, 28);

const rr = (s0, s1, t0, t1) => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
const RING = [[0, 0], [43.5, 0], [43.5, 17.6], [33.8, 17.6], [33.8, 20.1], [40.9, 20.1], [40.9, 28], [53.2, 28], [53.2, 36.5], [47.65, 36.5], [47.65, 42.6], [49.2, 42.6], [49.2, 55.3], [9.6, 55.3], [9.6, 17.6], [0, 17.6]];
const NE = rr(0, 43.5, 0, 17.6), NWB = rr(9.6, 15.6, 17.6, 55.3), SWW = rr(9.6, 49.2, 48.8, 55.3), XW = rr(25.8, 33.8, 17.6, 40.5);
const SE2 = rr(33.8, 47.65, 36.5, 46), SE = rr(33.8, 49.2, 42.6, 55.3), SEU = rr(33.8, 49.2, 36.5, 55.3);
const TER = [[33.8, 20.1], [40.9, 20.1], [40.9, 28], [53.2, 28], [53.2, 36.5], [33.8, 36.5]];
const INF = [[15.6, 17.6], [25.8, 17.6], [25.8, 40.5], [33.8, 40.5], [33.8, 48.8], [15.6, 48.8]];
const Y_INF = 5.4, Y_TER = 5.25, Y_PAR = 6.05, TOP30 = 12.8, TOP89 = 12.25;
const R30 = [[2.15, 4.65], [6.2, 9.05], [10.0, 12.55]];
const R89 = [[2.0, 4.3], [6.1, 8.5], [10.4, 11.95]];
const BANDS30 = [[-1, 1.2], [9.85, 11.0]], BANDS89 = [[-1, 1.0], [9.3, 10.0]];

// hipped roofs: union of rectangles. ye = plane height at the wall line, k = pitch (rise/run), ov = eave overhang, fh = fascia height
const E30 = { ye: 13.36, k: 0.3, ov: 1.1, fh: 0.28, br: true }, E89 = { ye: 12.75, k: 0.3, ov: 0.9, fh: 0.26 };
const ROOFS = [
  [[0, 43.5, 0, 17.6], E30], [[9.6, 15.6, 12, 55.3], E89], [[9.6, 40, 48.8, 55.3], E89],
  [[33.8, 49.2, 42.6, 55.3], E89], [[33.8, 47.65, 36.5, 46], E89], [[25.8, 33.8, 10, 40.5], E89],
].map(([r, e]) => ({ r, e, X: [r[0] - e.ov, r[1] + e.ov, r[2] - e.ov, r[3] + e.ov], y0: e.ye - e.k * e.ov }));
const hR = (R, s, t) => { const [a, b, c, d] = R.X; if (s < a || s > b || t < c || t > d) return -1e9; return R.y0 + R.e.k * Math.min(s - a, b - s, t - c, d - t); };
const HU = (s, t) => Math.max(...ROOFS.map((R) => hR(R, s, t)));
const CUP = [[11.5, 7.3], [33.5, 7.3]]; // arcaded brick chimneys on the 1930 roof

// ---------------------------------------------------------------- textures
function mulchTex() { return canvasTex(256, 256, (g) => { const R = rng(5); g.fillStyle = '#4a3326'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1600; i++) { const v = R(); g.fillStyle = `rgb(${(60 + v * 50) | 0},${(40 + v * 30) | 0},${(28 + v * 20) | 0})`; g.fillRect(R() * 256, R() * 256, 2 + R() * 6, 1 + R() * 2); } }); }
function paverTex() { // light concrete roof pavers 0.6 m, tile 2.4 m
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(8); g.fillStyle = '#8f8b84'; g.fillRect(0, 0, w, h); const n = 4, c = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 196 + R() * 22 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(i * c + 2, j * c + 2, c - 4, c - 4); for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${R() < 0.5 ? '60,55,50' : '255,255,250'},.08)`; g.fillRect(i * c + R() * c, j * c + R() * c, 3, 3); } }
  });
}
function concTex() { // light broom-finished site concrete, 2 m score joints, tile 4 m (fillPoly uv 0.25)
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(9); g.fillStyle = '#cfccc4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 170 + R() * 70 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 6},.18)`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(120,115,105,.06)'; g.beginPath(); g.arc(R() * w, R() * h, 10 + R() * 40, 0, 6.283); g.fill(); }
    g.fillStyle = 'rgba(95,92,86,.75)'; for (let k = 0; k < 2; k++) { const p = k * w / 2; g.fillRect(p, 0, 2, h); g.fillRect(0, p, w, 2); }
  });
}
function sedumTex() { // sedum mat: greens with red / yellow flecks, tile 2 m
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(12); g.fillStyle = '#4a4030'; g.fillRect(0, 0, w, h);
    const cols = ['#8fb03a', '#a6c24a', '#7a9a30', '#b8cf5a', '#6f8c2c', '#9cba44', '#c2c860', '#5e7a28'];
    for (let i = 0; i < 5000; i++) { g.fillStyle = cols[(R() * cols.length) | 0]; const r = 2 + R() * 5; g.beginPath(); g.arc(R() * w, R() * h, r, 0, 6.283); g.fill(); }
  });
}
const SIGN = 'HALL OF DATA SCIENCE AND AI';
function signTex() {
  let frac = 1, asp = 1;
  const t = canvasTex(2048, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); let px = 96; g.font = `500 ${px}px "Helvetica Neue", Arial, sans-serif`;
    let tw = g.measureText(SIGN).width; if (tw > w - 8) { px = Math.floor((px * (w - 8)) / tw); g.font = `500 ${px}px "Helvetica Neue", Arial, sans-serif`; tw = g.measureText(SIGN).width; }
    g.fillStyle = '#f4f3ee'; g.textBaseline = 'alphabetic'; g.fillText(SIGN, 2, 64 + px * 0.36); frac = (tw + 4) / w; asp = (tw + 4) / (px * 0.74);
  }, { repeat: false });
  return { t, frac: () => frac, asp: () => asp };
}
// far LOD facades: one bay x full height
function farTex(bay, H, draw) { return canvasTex(128, 512, (g, w, h) => { const y = (m) => h - (m / H) * h, s = w / bay; draw(g, w, h, y, s); }); }
const BR = '#7e4434', ST = '#d8ccb4', GL = '#2b343c';
function far30() { return farTex(3.2, 13, (g, w, h, y, s) => {
  g.fillStyle = BR; g.fillRect(0, 0, w, h); g.fillStyle = ST; for (const [a, b] of BANDS30) g.fillRect(0, y(b), w, y(Math.max(0, a)) - y(b));
  R30.forEach(([a, b], r) => { const x0 = (1.6 - 0.55) * s; if (r < 2) { g.fillStyle = ST; g.fillRect(x0 - 0.15 * s, y(b + 0.55), 1.4 * s, y(b) - y(b + 0.55)); } g.fillStyle = GL; g.fillRect(x0, y(b), 1.1 * s, y(a) - y(b)); });
}); }
function far89() { return farTex(5.0, 12.25, (g, w, h, y, s) => {
  g.fillStyle = BR; g.fillRect(0, 0, w, h); g.fillStyle = ST; for (const [a, b] of BANDS89) g.fillRect(0, y(b), w, y(Math.max(0, a)) - y(b));
  for (const [a, b] of R89) { g.fillStyle = GL; g.fillRect((2.5 - 1.125) * s, y(b), 0.95 * s, y(a) - y(b)); g.fillRect((2.5 + 0.175) * s, y(b), 0.95 * s, y(a) - y(b)); }
}); }
function farLow() { return farTex(4.0, 6.05, (g, w, h, y, s) => {
  g.fillStyle = BR; g.fillRect(0, 0, w, h); g.fillStyle = ST; g.fillRect(0, y(1.0), w, y(0) - y(1.0)); g.fillStyle = '#8a4a36'; g.fillRect(0, 0, w, y(5.9));
  const [a, b] = R89[0]; g.fillStyle = GL; g.fillRect((2 - 1.125) * s, y(b), 0.95 * s, y(a) - y(b)); g.fillRect((2 + 0.175) * s, y(b), 0.95 * s, y(a) - y(b));
}); }

export async function build(G, zone) {
  const T = G?.terrain || null;
  const RW = RING.map(([s, t]) => W(s, t));
  const baseY = T?.footprintBaseY ? T.footprintBaseY(RW) : 0;
  const SITE = [[-7.5, -10.5], [57.5, -10.5], [57.5, 60.5], [-7.5, 60.5]].map(([s, t]) => W(s, t));
  if (T?.flattenPoly) T.flattenPoly(SITE, baseY, 3);

  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const tileMap = tex('walk/walc/roof-tile.jpg'), tileN = tex('walk/walc/roof-tile-n.jpg', { srgb: false });
  const sign = signTex();
  const M = {
    brick: pbr('bricks085', { color: 0xbf8a76, ns: 0.9 }),
    stone: std({ map: tex('walk/walc/limestone-hifi.jpg'), color: 0xe8dcc6, roughness: 0.85 }),
    tile: std({ map: tileMap, normalMap: tileN, normalScale: { x: 1.2, y: 1.2 }, color: 0xd09684, roughness: 0.8 }),
    ridge: std({ map: tileMap, color: 0xb07a6a, roughness: 0.8 }),
    soffit: std({ color: 0x3a2a22, roughness: 0.8 }),
    bronze: std({ color: 0x5a3a28, roughness: 0.45, metalness: 0.6 }),
    wfr: std({ color: 0x1e1f21, roughness: 0.5, metalness: 0.3 }),
    win: parallaxGlassMaterial({ color: 0x4c5a66, room: [3.5, 4, 5], lit: 0.18, blinds: 0.25, strength: 0.6, envMapIntensity: 1.3, seed: 21, name: 'dsai_win' }),
    sf: parallaxGlassMaterial({ color: 0x4a5862, room: [6, 4.2, 9], lit: 0.3, blinds: 0, strength: 0.75, envMapIntensity: 1.3, seed: 22, name: 'dsai_sf' }),
    black: std({ color: 0x18191b, roughness: 0.55, metalness: 0.4 }),
    louvre: std({ color: 0x2a2c2f, roughness: 0.5, metalness: 0.5 }),
    white: std({ color: 0xeceae4, roughness: 0.6 }),
    memb: std({ color: 0x8f8d88, roughness: 0.95 }),
    mech: std({ color: 0xa9adb0, roughness: 0.6, metalness: 0.3 }),
    pav: std({ map: paverTex(), roughness: 0.9, ...POFF }),
    sedum: std({ map: sedumTex(), roughness: 1, ...POFF }),
    rail: std({ color: 0x9c3f2c, roughness: 0.5, metalness: 0.4 }),
    conc: std({ map: concTex(), roughness: 0.92, ...POFF }),
    cwall: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xdcd8d0, roughness: 0.9 }),
    mulch: std({ map: mulchTex(), roughness: 1, ...POFF }),
    shrub: std({ color: 0x4d6b2e, roughness: 0.9 }),
    grass: std({ color: 0x8f9a5a, roughness: 0.95 }),
    lamp: std({ color: 0xfff4d8, emissive: 0xfff0c8, emissiveIntensity: 0.6 }),
    bikeR: std({ color: 0x8e2a26, roughness: 0.5, metalness: 0.4 }),
    bikeB: std({ color: 0x2f4c78, roughness: 0.5, metalness: 0.4 }),
    wood: std({ color: 0x5e5248, roughness: 0.9 }),
    accent: std({ color: 0x4a4f56, roughness: 0.6 }),
    sign: std({ map: sign.t, transparent: true, alphaTest: 0.35, roughness: 0.4, ...POFF }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const VB = { sf: new Buf(M.sf), black: new Buf(M.black), mech: new Buf(M.mech) }; // the entrance veil (hidden while the interior shows)
  const FM = {
    f30: std({ map: far30(), roughness: 0.9 }), f89: std({ map: far89(), roughness: 0.9 }), fLow: std({ map: farLow(), roughness: 0.9 }),
    fTile: M.tile, fFlat: M.memb, fGreen: std({ color: 0x7d8466, roughness: 0.95 }), fDark: M.soffit, fCup: std({ color: 0x7e4434, roughness: 0.9 }),
  };
  const F = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  const R = rng(2024);
  const KB = [1 / 1.9, 1 / 0.95, 0];

  // ---------------------------------------------------------------- primitives (local frame: x = s, z = t; face frame: s along, y up, o outward)
  const face = (A, Bp, ring) => { const f = makeFace(A, Bp, ring); f.flip = -f.u[1] * f.n[0] + f.u[0] * f.n[1] < 0; return f; };
  const wq = (buf, f, s0, y0, s1, y1, o = 0, ku = 1, kv = 1, v0 = 0) => {
    const U0 = s0 * ku, U1 = s1 * ku, V0 = (y0 - v0) * kv, V1 = (y1 - v0) * kv;
    if (!f.flip) buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, [[U0, V0], [U1, V0], [U1, V1], [U0, V1]]);
    else buf.q(f.P(s1, y0, o), f.P(s0, y0, o), f.P(s0, y1, o), f.P(s1, y1, o), 1, 1, [[-U1, V0], [-U0, V0], [-U0, V1], [-U1, V1]]);
  };
  const ftri = (buf, f, a, b, c, o) => { // (s,y) triangle, CCW in (s,y) = outward
    const P = (p) => f.P(p[0], p[1], o), uv = (p) => [p[0], p[1]];
    if (!f.flip) buf.tri(P(a), P(b), P(c), uv(a), uv(b), uv(c)); else buf.tri(P(a), P(c), P(b), uv(a), uv(c), uv(b));
  };
  const flatTri = (buf, a, b, c, up, uvf) => { // 3D points, oriented to face +y (up) or -y
    const cy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    const [p, q, r] = (cy > 0) === up ? [a, b, c] : [a, c, b];
    buf.tri(p, q, r, uvf(p), uvf(q), uvf(r));
  };
  const holey = (buf, f, s0, s1, y0, y1, holes, k, o = 0) => {
    const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > s0 && h[0] < s1);
    const xs = [...new Set([s0, s1, ...hs.flatMap((h) => [Math.max(s0, h[0]), Math.min(s1, h[2])])])].sort((a, b) => a - b);
    const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
      const cs = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      if (hs.some((h) => cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3])) continue;
      wq(buf, f, xs[i], ys[j], xs[i + 1], ys[j + 1], o, k[0], k[1], k[2]);
    }
  };
  const wall = (f, s0, s1, y0, y1, holes, bands) => { // brick with holes + proud stone bands broken by the holes
    holey(B.brick, f, s0, s1, y0, y1, holes, KB);
    for (const [b0, b1] of bands) {
      if (b1 <= y0 || b0 >= y1) continue;
      let segs = [[s0, s1]];
      for (const h of holes.filter((q) => q[1] < b1 && q[3] > b0)) segs = segs.flatMap(([a, b]) => (h[2] <= a || h[0] >= b ? [[a, b]] : [[a, h[0]], [h[2], b]].filter(([p, q]) => q - p > 0.01)));
      for (const [a, b] of segs) { wq(B.stone, f, a, b0, b, b1, 0.04, 0.4, 0.4); fRevY(B.stone, f, a, b, b1, 0, 0.04); if (b0 > 0.01) fRevY(B.stone, f, a, b, b0, 0, 0.04); fRevS(B.stone, f, a, b0, b1, 0, 0.04); fRevS(B.stone, f, b, b0, b1, 0, 0.04); }
    }
  };
  const punch = (f, s0, y0, s1, y1, o = {}) => { // punched window: brick reveals, black frame, mullions, transom
    const dep = o.dep ?? 0.2, cols = o.cols ?? 1, t = 0.07, fo = -dep + 0.03;
    fRevS(B.brick, f, s0, y0, y1, 0, -dep, 0.5); fRevS(B.brick, f, s1, y0, y1, 0, -dep, 0.5); fRevY(B.brick, f, s0, s1, y1, 0, -dep, 0.5); fRevY(B.stone, f, s0, s1, y0, 0, -dep, 0.5);
    wq(B[o.glass || 'win'], f, s0, y0, s1, y1, -dep);
    wq(B.wfr, f, s0, y0, s1, y0 + t, fo); wq(B.wfr, f, s0, y1 - t, s1, y1, fo); wq(B.wfr, f, s0, y0, s0 + t, y1, fo); wq(B.wfr, f, s1 - t, y0, s1, y1, fo);
    for (let i = 1; i < cols; i++) { const s = s0 + ((s1 - s0) * i) / cols; fBox(B.wfr, f, s - 0.04, s + 0.04, -dep, fo + 0.02, y0, y1, 1); }
    if (o.tr) { const y = y0 + (y1 - y0) * o.tr; fBox(B.wfr, f, s0, s1, -dep, fo + 0.02, y - 0.04, y + 0.04, 1); }
    if (o.sill !== false) fBox(B.stone, f, s0 - 0.08, s1 + 0.08, -0.05, 0.08, y0 - 0.12, y0, 0.5);
  };
  const leaves = (f, c, o, h = 2.4, n = 2, mat = B.black, pull = B.mech) => { // glass door leaves: frames + pulls
    const w = 0.92, a0 = c - (n * w) / 2;
    for (let i = 0; i < n; i++) { const a = a0 + i * w; for (const s of [a, a + w]) fBox(mat, f, s - 0.05, s + 0.05, o - 0.02, o + 0.06, 0, h, 1); fBox(pull, f, a + w / 2 - 0.25, a + w / 2 + 0.25, o + 0.06, o + 0.1, 1.0, 1.04, 1); }
    fBox(mat, f, a0, a0 + n * w, o - 0.02, o + 0.06, h - 0.06, h + 0.06, 1); fBox(mat, f, a0, a0 + n * w, o - 0.02, o + 0.06, 0, 0.14, 1);
  };
  const quoin = (f, s0, y0, y1, ext) => { // rusticated limestone corner pilaster, 1.0 m wide, blocks 0.56 + 0.06 joints
    const a = s0 - (ext < 0 ? 0.07 : 0), b = s0 + 1.0 + (ext > 0 ? 0.07 : 0);
    wq(B.stone, f, s0, y0, s0 + 1.0, y1, 0, 0.4, 0.4);
    fBox(B.stone, f, a, b, 0, 0.07, y0, 1.2, 0.4);
    for (let y = 1.26; y < y1 - 0.1; y += 0.62) fBox(B.stone, f, a, b, 0, 0.07, y, Math.min(y + 0.56, y1), 0.4);
  };
  const lintel30 = (f, s0, s1, y1) => {
    fBox(B.stone, f, s0 - 0.15, s1 + 0.15, -0.02, 0.05, y1, y1 + 0.55, 0.5);
    if (s1 - s0 > 2) { const c = (s0 + s1) / 2; fBox(B.stone, f, c - 0.22, c + 0.22, -0.02, 0.09, y1 - 0.06, y1 + 0.6, 0.5); }
  };
  const diamond = (f, c, y, r = 0.13) => { ftri(B.accent, f, [c, y - r], [c + r, y], [c, y + r], 0.015); ftri(B.accent, f, [c, y - r], [c, y + r], [c - r, y], 0.015); };
  const lantern = (x, z, h = 3.8) => { vCyl(B.black, x, z, 0.1, 0, 0.5, 8); vCyl(B.black, x, z, 0.055, 0.5, h, 8); vCyl(B.black, x, z, 0.12, h, h + 0.08, 8); vCyl(B.lamp, x, z, 0.15, h + 0.08, h + 0.5, 8, undefined, 0.19); vCyl(B.black, x, z, 0.23, h + 0.5, h + 0.58, 8, undefined, 0.05); vCyl(B.black, x, z, 0.03, h + 0.58, h + 0.72, 6); };
  const signQ = (f, s0, y0, h) => { // white letters, left end at s0 seen from outside
    const w = h * sign.asp(), y1 = y0 + h * 1.35, o = 0.02, u1 = sign.frac(), v0 = 0.04, v1 = 0.96;
    if (!f.flip) B.sign.q(f.P(s0, y0, o), f.P(s0 + w, y0, o), f.P(s0 + w, y1, o), f.P(s0, y1, o), 1, 1, [[0, v0], [u1, v0], [u1, v1], [0, v1]]);
    else B.sign.q(f.P(s0 + w, y0, o), f.P(s0, y0, o), f.P(s0, y1, o), f.P(s0 + w, y1, o), 1, 1, [[0, v0], [u1, v0], [u1, v1], [0, v1]]);
    return w;
  };

  // ---------------------------------------------------------------- facade builders
  const farSegs = []; // [face, yb, top, kind]
  const wall30 = (f, c) => {
    const yb = c.yb ?? -1, top = TOP30, holes = [], wins = [];
    for (const w of c.wins || []) for (const r of w.rows ?? [0, 1, 2]) { if (R30[r][0] < yb) continue; const h = [w.c - w.w / 2, R30[r][0], w.c + w.w / 2, R30[r][1]]; holes.push(h); wins.push([h, w, r]); }
    if (c.q0) holes.push([0, yb, 1.0, top]); if (c.q1) holes.push([f.L - 1.0, yb, f.L, top]);
    if (c.p0) holes.push([0, yb, 0.6, top]); if (c.p1) holes.push([f.L - 0.6, yb, f.L, top]);
    wall(f, 0, f.L, yb, top, holes, BANDS30);
    for (const [h, w, r] of wins) { punch(f, h[0], h[1], h[2], h[3], { cols: w.cols ?? 1, tr: 0.72 }); if (r < 2) lintel30(f, h[0], h[2], h[3]); }
    if (c.q0) quoin(f, 0, yb, top, -1); if (c.q1) quoin(f, f.L - 1.0, yb, top, 1);
    if (c.p0) fBox(B.stone, f, 0, 0.6, 0, 0.05, yb, top, 0.4); if (c.p1) fBox(B.stone, f, f.L - 0.6, f.L, 0, 0.05, yb, top, 0.4);
    farSegs.push([f, Math.max(0, yb), top, '30']);
  };
  const pairAt = (c) => [[c - 1.125, c - 0.175], [c + 0.175, c + 1.125]];
  const wall89 = (f, c) => {
    const yb = c.yb ?? -1, top = c.top ?? TOP89, holes = [...(c.holes || [])], wins = [];
    for (const w of c.wins || []) for (const r of w.rows ?? [0, 1, 2]) {
      const [y0, y1] = R89[r]; if (y0 < yb + 0.3 || y1 > top - 0.1) continue;
      const ws = w.t === 's' ? [[w.c - (w.w ?? 1.0) / 2, w.c + (w.w ?? 1.0) / 2]] : pairAt(w.c);
      for (const [a, b] of ws) holes.push([a, y0, b, y1]); wins.push([w, r, ws]);
    }
    const pw = 0.55; if (c.p0) holes.push([0, yb, pw, top]); if (c.p1) holes.push([f.L - pw, yb, f.L, top]);
    wall(f, 0, f.L, yb, top, holes, c.bands ?? BANDS89);
    for (const [w, r, ws] of wins) {
      const [y0, y1] = R89[r], a0 = ws[0][0], b1 = ws[ws.length - 1][1];
      for (const [a, b] of ws) punch(f, a, y0, b, y1, { dep: 0.15, tr: r === 0 ? 0.72 : 0, sill: false });
      fBox(B.stone, f, a0 - 0.1, b1 + 0.1, -0.04, 0.07, y0 - 0.12, y0, 0.5);
      if (r === 0) fBox(B.stone, f, a0 - 0.1, b1 + 0.1, -0.02, 0.04, y1, y1 + 0.18, 0.5);
      else { // projecting brick frame around the upper windows, dark diamond accents beside pairs
        const e = 0.18, d = 0.05; fBox(B.brick, f, a0 - e - 0.05, a0 - 0.05, 0, d, y0 - 0.2, y1 + 0.2, 0.5); fBox(B.brick, f, b1 + 0.05, b1 + e + 0.05, 0, d, y0 - 0.2, y1 + 0.2, 0.5);
        fBox(B.brick, f, a0 - e - 0.05, b1 + e + 0.05, 0, d, y1 + 0.02, y1 + 0.2, 0.5);
        if (w.t !== 's' && !c.noDia) { diamond(f, w.c - 1.5, y1 - 0.25); diamond(f, w.c + 1.5, y1 - 0.25); }
      }
    }
    if (c.p0) fBox(B.stone, f, -(c.p0 === 2 ? 0.05 : 0), pw, 0, 0.05, yb, top, 0.4); if (c.p1) fBox(B.stone, f, f.L - pw, f.L + (c.p1 === 2 ? 0.05 : 0), 0, 0.05, yb, top, 0.4);
    farSegs.push([f, Math.max(0, yb), top, c.kind ?? '89']);
  };
  const doorBay = (f, c, w = 2.8, h = 4.0, d = 0.9) => { // recessed entrance: glass door + sidelight, white canopy
    const s0 = c - w / 2, s1 = c + w / 2;
    fRevS(B.brick, f, s0, 0, h, 0, -d, 0.5); fRevS(B.brick, f, s1, 0, h, 0, -d, 0.5); fRevY(B.white, f, s0, s1, h, 0, -d, 1);
    const dr = [s0 + 0.4, 0, s0 + 1.4, 2.5], sl = [s0 + 1.55, 0.6, s1 - 0.25, 3.6];
    holey(B.brick, f, s0, s1, 0, h, [dr, sl], KB, -d);
    wq(B.sf, f, dr[0], 0, dr[2], dr[3], -d - 0.05); wq(B.win, f, sl[0], sl[1], sl[2], sl[3], -d - 0.05);
    leaves(f, (dr[0] + dr[2]) / 2, -d - 0.04, 2.5, 1);
    for (const s of [sl[0], sl[2]]) fBox(B.black, f, s - 0.05, s + 0.05, -d - 0.05, -d + 0.03, sl[1], sl[3], 1);
    for (const y of [sl[1], sl[3]]) fBox(B.black, f, sl[0], sl[2], -d - 0.05, -d + 0.03, y - 0.05, y + 0.05, 1);
    fBox(B.white, f, s0 - 0.2, s1 + 0.2, 0, 0.75, h, h + 0.45, 1);
  };
  const smallDoor = (f, c, h = 2.7) => { // terrace-block doors
    const s0 = c - 0.95, s1 = c + 0.95, d = 0.25;
    fRevS(B.brick, f, s0, 0, h, 0, -d, 0.5); fRevS(B.brick, f, s1, 0, h, 0, -d, 0.5); fRevY(B.brick, f, s0, s1, h, 0, -d, 0.5);
    wq(B.sf, f, s0, 0, s1, h, -d); leaves(f, c, -d + 0.02, 2.4, 2);
    fBox(B.stone, f, s0 - 0.15, s1 + 0.15, -0.02, 0.05, h, h + 0.3, 0.5);
    fBox(B.white, f, s0 - 0.4, s1 + 0.4, 0, 1.2, h + 0.35, h + 0.55, 1);
  };

  // ---------------------------------------------------------------- 1930 wing
  const singles = (n0, step, n, w = 1.05, rows) => Array.from({ length: n }, (_, k) => ({ c: n0 + step * k, w, rows }));
  const fNW = face([0, 17.6], [0, 0], NE); wall30(fNW, { q0: 1, q1: 1, wins: singles(2.56, 3.12, 5) });
  const fNar = face([0, 17.6], [9.6, 17.6], NE); wall30(fNar, { q0: 1, p1: 1, wins: [{ c: 5.0, w: 3.4, cols: 3 }] });
  const fInf30 = face([15.6, 17.6], [25.8, 17.6], NE); wall30(fInf30, { yb: Y_INF, wins: [{ c: 2.55, w: 2.0, cols: 2, rows: [1, 2] }, { c: 7.65, w: 2.0, cols: 2, rows: [1, 2] }] });
  const fLW = face([33.8, 17.6], [43.5, 17.6], NE); wall30(fLW, { p0: 1, q1: 1, wins: [{ c: 4.85, w: 3.0, cols: 3 }] });
  const fSE30 = face([43.5, 17.6], [43.5, 0], NE); wall30(fSE30, { q0: 1, q1: 1, wins: singles(2.56, 3.12, 5) });
  const fNEf = face([43.5, 0], [0, 0], NE);
  { const bw = 3.19, wins = [];
    for (let i = 0; i < 13; i++) { const c = 1.0 + bw * (i + 0.5); wins.push(i === 6 ? { c, w: 2.4, cols: 3, rows: [1, 2] } : { c, w: 1.15 }); }
    wall30(fNEf, { q0: 1, q1: 1, wins });
    // Pharmacy entrance portal: limestone frontispiece, door at the raised first floor, 7 steps
    const c = 1.0 + bw * 6.5, f = fNEf;
    fBox(B.stone, f, c - 1.85, c - 0.9, 0, 1.0, -1, 5.4, 0.4); fBox(B.stone, f, c + 0.9, c + 1.85, 0, 1.0, -1, 5.4, 0.4); fBox(B.stone, f, c - 0.9, c + 0.9, 0, 1.0, 4.3, 5.4, 0.4);
    fBox(B.stone, f, c - 2.05, c + 2.05, 0, 1.2, 5.4, 5.75, 0.4);
    fRevS(B.stone, f, c - 0.9, 1.2, 4.3, 1.0, 0.6, 0.4); fRevS(B.stone, f, c + 0.9, 1.2, 4.3, 1.0, 0.6, 0.4); fRevY(B.stone, f, c - 0.9, c + 0.9, 4.3, 1.0, 0.6, 0.4);
    wq(B.sf, f, c - 0.9, 1.2, c + 0.9, 4.3, 0.6); leaves(f, c, 0.62, 2.5, 2); fBox(B.black, f, c - 0.9, c + 0.9, 0.6, 0.66, 3.65, 3.75, 1);
    for (let j = 1; j <= 7; j++) fBox(B.stone, f, c - 1.6, c + 1.6, j === 7 ? 0.6 : 1.0, 1.0 + (7 - j) * 0.3 + (j === 7 ? 0 : 0.3), -1, 0.171 * j, 0.4);
    for (const s of [c - 1.75, c + 1.75]) { const a = f.P(s, 1.1, 3.0), b = f.P(s, 2.25, 1.05); tube(B.black, a, b, 0.025, 6); tube(B.black, f.P(s, 0, 3.0), a, 0.025, 6); }
  }

  // ---------------------------------------------------------------- 1989 addition
  const fW = face([9.6, 17.6], [9.6, 55.3], NWB); // NW face of the NW bar (entrance side)
  { const pairs = Array.from({ length: 5 }, (_, i) => ({ c: 12.5 + 5.04 * (i + 0.5) }));
    wall89(fW, { p0: 1, p1: 2, holes: [[1.2, -1, 4.0, 4.0], [5.4, -1, 11.6, 4.3]], wins: [{ c: 2.6, rows: [1, 2] }, ...[6.3, 8.5, 10.7].map((c) => ({ c, t: 's', w: 1.0, rows: [1, 2] })), ...pairs] });
    doorBay(fW, 2.6);
    // 2024 entrance: black portal, storefront, louvre band, white canopy, sign
    const s0 = 5.4, s1 = 11.6, d = 0.3, f = fW;
    fBox(B.black, f, s0, s0 + 0.25, -d, 0.06, 0, 4.3, 1); fBox(B.black, f, s1 - 0.25, s1, -d, 0.06, 0, 4.3, 1);
    fRevY(B.black, f, s0, s1, 4.3, 0, -d, 1);
    wq(VB.sf, f, s0 + 0.25, 0, s1 - 0.25, 3.3, -d);
    const n = 5, cw = (s1 - s0 - 0.5) / n;
    for (let i = 0; i <= n; i++) { const s = s0 + 0.25 + i * cw; fBox(VB.black, f, s - 0.04, s + 0.04, -d, -d + 0.12, 0, 3.3, 1); }
    for (const y of [0.08, 2.6, 3.3]) fBox(VB.black, f, s0 + 0.25, s1 - 0.25, -d, -d + 0.1, y - 0.05, y + 0.05, 1);
    leaves(f, 9.6, -d + 0.03, 2.55, 2, VB.black, VB.mech);
    wq(B.louvre, f, s0 + 0.25, 3.3, s1 - 0.25, 4.3, -d + 0.01);
    for (let s = s0 + 0.35; s < s1 - 0.3; s += 0.14) fBox(B.black, f, s - 0.018, s + 0.018, -d, -d + 0.1, 3.35, 4.25, 1);
    fBox(B.white, f, 5.0, 11.95, 0, 0.9, 4.3, 4.85, 1);
    const sh = 0.2, sw = sh * sign.asp(); signQ({ ...f, P: (s, y, o) => f.P(s, y, o - d + 0.1) }, 8.5 - sw / 2, 3.62, sh);
  }
  const fSW = face([9.6, 55.3], [49.2, 55.3], SWW);
  { const wins = [{ c: 20.7, rows: [1, 2] }]; for (let j = 1; j <= 3; j++) for (const c of [20.7 - 4.95 * j, 20.7 + 4.95 * j]) if (c > 2 && c < fSW.L - 2) wins.push({ c });
    wall89(fSW, { p0: 2, p1: 2, holes: [[19.3, -1, 22.1, 4.0]], wins }); doorBay(fSW, 20.7); }
  const fSEe = face([49.2, 55.3], [49.2, 42.6], SE); wall89(fSEe, { p0: 2, wins: [{ c: 3.4 }, { c: 9.3 }] });
  const fSEs = face([49.2, 42.6], [47.65, 42.6], SE); wall89(fSEs, {});
  const fSE2e = face([47.65, 42.6], [47.65, 36.5], SE2); wall89(fSE2e, { p1: 2, wins: [{ c: 3.05 }] });
  const fSE2n = face([47.65, 36.5], [33.8, 36.5], SE2); wall89(fSE2n, { yb: Y_TER, wins: [3, 7, 11].map((c) => ({ c })) });
  const fXWe = face([33.8, 36.5], [33.8, 20.1], XW); wall89(fXWe, { yb: Y_TER, wins: Array.from({ length: 7 }, (_, i) => ({ c: 1.4 + 2.4 * i, t: 's', w: 1.0 })) });
  const fXWl = face([33.8, 20.1], [33.8, 17.6], XW); wall89(fXWl, {});
  const fNWBe = face([15.6, 17.6], [15.6, 48.8], NWB); wall89(fNWBe, { yb: Y_INF, wins: Array.from({ length: 6 }, (_, i) => ({ c: (31.2 / 6) * (i + 0.5) })) });
  const fXWw = face([25.8, 17.6], [25.8, 40.5], XW); wall89(fXWw, { yb: Y_INF, wins: Array.from({ length: 5 }, (_, i) => ({ c: (22.9 / 5) * (i + 0.5) })) });
  const fXWs = face([25.8, 40.5], [33.8, 40.5], XW); wall89(fXWs, { yb: Y_INF, wins: [{ c: 4 }] });
  const fSWWn = face([15.6, 48.8], [33.8, 48.8], SWW); wall89(fSWWn, { yb: Y_INF, wins: Array.from({ length: 4 }, (_, i) => ({ c: (18.2 / 4) * (i + 0.5) })) });
  const fSEw = face([33.8, 48.8], [33.8, 40.5], SEU); wall89(fSEw, { yb: Y_INF, wins: [{ c: 4.15 }] });
  // terrace block (1 storey, green roof): brick walls to the parapet
  const TW = [[[33.8, 20.1], [40.9, 20.1], { wins: [{ c: 3.55, rows: [0] }] }], [[40.9, 20.1], [40.9, 28], { wins: [{ c: 3.95, rows: [0] }], p0: 2 }],
    [[40.9, 28], [53.2, 28], { wins: [{ c: 3.5, rows: [0] }], door: 8.3, p0: 2 }], [[53.2, 28], [53.2, 36.5], { door: 4.1, p0: 2, p1: 2 }], [[53.2, 36.5], [47.65, 36.5], { wins: [{ c: 2.8, rows: [0] }] }]];
  const fTer = TW.map(([a, b, o]) => {
    const f = face(a, b, TER);
    wall89(f, { ...o, top: Y_PAR, bands: [[-1, 1.0]], kind: 'low', holes: o.door ? [[o.door - 0.95, -1, o.door + 0.95, 2.7]] : [] });
    if (o.door) smallDoor(f, o.door);
    // parapet: inner face, clay-tile coping, red pipe rail
    wq(B.brick, { ...f, flip: !f.flip }, 0, Y_TER, f.L, Y_PAR, -0.3, KB[0], KB[1]);
    fBox(B.ridge, f, -0.05, f.L + 0.05, -0.36, 0.06, Y_PAR, Y_PAR + 0.1, 0.5);
    const n = Math.max(1, Math.ceil(f.L / 1.8)), yt = Y_PAR + 0.95;
    for (let i = 0; i <= n; i++) { const s = 0.1 + ((f.L - 0.2) * i) / n; tube(B.rail, f.P(s, Y_PAR + 0.1, -0.15), f.P(s, yt, -0.15), 0.025, 6); }
    for (const y of [yt, Y_PAR + 0.5]) tube(B.rail, f.P(0.1, y, -0.15), f.P(f.L - 0.1, y, -0.15), 0.025, 6);
    return f;
  });

  // ---------------------------------------------------------------- roofs
  const roofFacets = (Rf, cb) => {
    const [a, b, c, d] = Rf.X, w = b - a, h = d - c;
    if (w >= h) { const r = h / 2, m = c + r, R0 = [a + r, m], R1 = [b - r, m]; cb([[a, c], [b, c], R1, R0], [0, 1]); cb([[b, d], [a, d], R0, R1], [0, -1]); cb([[a, d], [a, c], R0], [1, 0]); cb([[b, c], [b, d], R1], [-1, 0]); return [R0, R1]; }
    const r = w / 2, m = a + r, R0 = [m, c + r], R1 = [m, d - r]; cb([[b, c], [b, d], R1, R0], [-1, 0]); cb([[a, d], [a, c], R0, R1], [1, 0]); cb([[a, c], [b, c], R0], [0, 1]); cb([[b, d], [a, d], R1], [0, -1]); return [R0, R1];
  };
  const kq = Math.sqrt(1 + 0.09);
  const roofSurf = (buf, Rf) => roofFacets(Rf, (poly, n) => {
    const e = [n[1], -n[0]], d0 = poly[0][0] * n[0] + poly[0][1] * n[1], k = Rf.e.k;
    const P3 = (p) => [p[0], Rf.y0 + k * (p[0] * n[0] + p[1] * n[1] - d0), p[1]];
    const uvf = (p) => [(p[0] * e[0] + p[2] * e[1]) / 4.0, (p[0] * n[0] + p[2] * n[1]) * kq / 5.92];
    for (let i = 1; i + 1 < poly.length; i++) flatTri(buf, P3(poly[0]), P3(poly[i]), P3(poly[i + 1]), true, uvf);
  });
  for (const Rf of ROOFS) roofSurf(B.tile, Rf);
  // eaves: soffit, fascia, bronze gutter and (1930) brackets, only where no other roof covers the edge
  const hiddenAt = (i, s, t, y) => ROOFS.some((Rj, j) => { if (j === i) return false; const h = hR(Rj, s, t); return h > y + 0.03 || (j < i && h >= y - 0.01); });
  ROOFS.forEach((Rf, i) => {
    const [s0, s1, t0, t1] = Rf.r, { ov, fh, br } = Rf.e, ring = rr(s0, s1, t0, t1), ys = Rf.y0 - fh;
    const edges = [[[s0, t0], [s1, t0]], [[s1, t0], [s1, t1]], [[s1, t1], [s0, t1]], [[s0, t1], [s0, t0]]];
    for (const [A, Bp] of edges) {
      const f = face(A, Bp, ring), L = f.L, step = 0.25;
      const runs = (oo, yy) => { const out = []; let cur = null; for (let s = -ov; s <= L + ov + 1e-6; s += step) { const p = f.P(s, 0, oo), vis = !hiddenAt(i, p[0], p[2], yy); if (vis && !cur) cur = [s, s]; if (vis) cur[1] = Math.min(L + ov, s + step); if (!vis && cur) { out.push(cur); cur = null; } } if (cur) out.push(cur); return out; };
      for (const [a, b] of runs(ov * 0.5, ys)) { // soffit (mitred at true corners)
        const ia = Math.max(0, Math.min(L, a)), ib = Math.max(0, Math.min(L, b)), oa = Math.max(-ov, a), ob = Math.min(L + ov, b);
        const p = [f.P(ia, ys, 0), f.P(ib, ys, 0), f.P(ob, ys, ov), f.P(oa, ys, ov)];
        flatTri(B.soffit, p[0], p[1], p[2], false, (q) => [q[0], q[2]]); flatTri(B.soffit, p[0], p[2], p[3], false, (q) => [q[0], q[2]]);
      }
      for (const [a, b] of runs(ov - 0.05, Rf.y0)) {
        wq(B.bronze, f, a, ys, b, Rf.y0, ov);
        tube(B.bronze, f.P(a, ys + 0.1, ov + 0.1), f.P(b, ys + 0.1, ov + 0.1), 0.09, 6, true);
        if (br) for (let s = Math.ceil(Math.max(0.3, a) / 0.9) * 0.9; s < Math.min(L - 0.3, b); s += 0.9) fBox(B.soffit, f, s - 0.06, s + 0.06, 0, ov - 0.12, ys - 0.32, ys, 1);
      }
    }
  });
  // ridge + hip caps on convex creases of the union surface
  ROOFS.forEach((Rf, i) => {
    const [a, b, c, d] = Rf.X, [R0, R1] = roofFacets(Rf, () => {});
    const lines = [[R0, R1], [[a, c], Math.hypot(a - R0[0], c - R0[1]) < Math.hypot(a - R1[0], c - R1[1]) ? R0 : R1], [[b, c], Math.hypot(b - R0[0], c - R0[1]) < Math.hypot(b - R1[0], c - R1[1]) ? R0 : R1],
      [[a, d], Math.hypot(a - R0[0], d - R0[1]) < Math.hypot(a - R1[0], d - R1[1]) ? R0 : R1], [[b, d], Math.hypot(b - R0[0], d - R0[1]) < Math.hypot(b - R1[0], d - R1[1]) ? R0 : R1]];
    for (const [p, q] of lines) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.2) continue;
      const n = Math.max(2, Math.ceil(L / 1.2)), pd = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L];
      for (let k = 0; k < n; k++) {
        const A = [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n], Bq = [p[0] + ((q[0] - p[0]) * (k + 1)) / n, p[1] + ((q[1] - p[1]) * (k + 1)) / n], m = [(A[0] + Bq[0]) / 2, (A[1] + Bq[1]) / 2];
        const hm = hR(Rf, m[0], m[1]), Hm = HU(m[0], m[1]); if (hm < Hm - 0.02) continue;
        if (Hm - (HU(m[0] + pd[0] * 0.3, m[1] + pd[1] * 0.3) + HU(m[0] - pd[0] * 0.3, m[1] - pd[1] * 0.3)) / 2 < 0.02) continue;
        tube(B.ridge, [A[0], hR(Rf, A[0], A[1]) + 0.05, A[1]], [Bq[0], hR(Rf, Bq[0], Bq[1]) + 0.05, Bq[1]], 0.13, 5);
      }
    }
    void i;
  });
  // arcaded brick chimneys (stone band, corbel, cap)
  for (const [cx, cz] of CUP) {
    const h = 1.4, sq = rr(cx - h, cx + h, cz - h, cz + h);
    sq.forEach((A, k) => {
      const f = face(A, sq[(k + 1) % 4], sq), L = f.L;
      wq(B.brick, f, 0, 14.6, L, 19.0, 0, KB[0], KB[1]);
      fBox(B.stone, f, -0.04, L + 0.04, 0, 0.04, 16.6, 16.8, 0.4);
      fBox(B.brick, f, -0.1, L + 0.1, 0, 0.1, 19.0, 19.4, 0.5);
      for (const c of [L / 2 - 0.8, L / 2, L / 2 + 0.8]) {
        const r = 0.19, y0 = 17.4, yc = 18.9 - r; wq(B.black, f, c - r, y0, c + r, yc, 0.012);
        for (let j = 0; j < 6; j++) { const a0 = (j / 6) * Math.PI, a1 = ((j + 1) / 6) * Math.PI; ftri(B.black, f, [c, yc], [c + Math.cos(a0) * r, yc + Math.sin(a0) * r], [c + Math.cos(a1) * r, yc + Math.sin(a1) * r], 0.012); }
        fBox(B.stone, f, c - r - 0.05, c + r + 0.05, 0, 0.05, y0 - 0.08, y0, 0.4);
      }
    });
    aBox(B.stone, cx - h - 0.16, 19.4, cz - h - 0.16, cx + h + 0.16, 19.7, cz + h + 0.16, 0.4);
  }
  // louvred metal dormers on the NE slope, skylight curb on the SW slope, rooftop units on the infill
  for (const s of [9.5, 18.3, 27]) {
    const t0 = 1.6, t1 = 5.6, yT = 15.05, sq = rr(s - 1.2, s + 1.2, t0, t1);
    aBox(B.mech, s - 1.2, 13.4, t0, s + 1.2, yT, t1, 0.5); aBox(B.mech, s - 1.3, yT, t0 - 0.1, s + 1.3, yT + 0.12, t1, 0.5);
    const f = face(sq[0], sq[1], sq); for (let y = 14.1; y < yT - 0.1; y += 0.14) fBox(B.louvre, f, 0.15, 2.25, 0, 0.05, y, y + 0.05, 1);
  }
  aBox(B.mech, 19.6, 14.2, 10.6, 23.0, 15.55, 13.6, 0.5); aBox(B.white, 19.8, 15.55, 10.8, 22.8, 15.6, 13.4, 0.5);
  fillPoly(B.memb, INF, Y_INF, 0.25);
  for (const [s, t, hs, ht, h] of [[21.5, 19.5, 1.2, 0.9, 1.1], [19.5, 44.2, 1.0, 0.8, 0.9], [23.2, 44.6, 0.6, 0.6, 0.7]]) aBox(B.mech, s - hs, Y_INF, t - ht, s + hs, Y_INF + h, t + ht, 0.5);
  // downspouts
  for (const [s, t] of [[9.35, 17.75], [-0.14, 15.8], [43.64, 1.6], [43.64, 16.0], [-0.14, 1.6], [49.36, 54.0], [10.0, 55.45], [33.6, 17.75], [53.36, 28.4]]) {
    const top = s < 44 && t < 18 ? 12.6 : t < 37 && s > 40 ? 5.9 : 12.1;
    tube(B.bronze, [s, top, t], [s, 0.05, t], 0.06, 6);
  }

  // ---------------------------------------------------------------- green-roof terrace
  fillPoly(B.pav, TER, Y_TER, 1 / 2.4);
  const BEDS = [[34.3, 40.3, 20.6, 22.4], [35.0, 39.4, 26.2, 33.4], [41.6, 52.6, 28.6, 30.4], [44.2, 51.4, 32.6, 35.9]];
  for (const [s0, s1, t0, t1] of BEDS) {
    fillPoly(B.sedum, rr(s0, s1, t0, t1), Y_TER + 0.12, 0.5);
    for (const [a, b, c, d] of [[s0, s1, t0, t0 + 0.04], [s0, s1, t1 - 0.04, t1], [s0, s0 + 0.04, t0, t1], [s1 - 0.04, s1, t0, t1]]) aBox(B.mech, a, Y_TER, c, b, Y_TER + 0.14, d, 1);
  }
  const picnic = (s, t, yaw) => {
    const c = Math.cos(yaw), sn = Math.sin(yaw), Pq = (x, z) => [s + x * c - z * sn, t + x * sn + z * c];
    const box = (x0, x1, z0, z1, y0, y1, m = B.wood) => { const q = [Pq(x0, z0), Pq(x1, z0), Pq(x1, z1), Pq(x0, z1)]; const f = makeFace(q[0], q[1], q); fBox(m, f, 0, Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), -(z1 - z0), 0, Y_TER + y0, Y_TER + y1, 1); };
    box(-0.9, 0.9, -0.38, 0.38, 0.72, 0.77); for (const z of [-0.65, 0.65]) box(-0.9, 0.9, z - 0.14, z + 0.14, 0.42, 0.46);
    for (const x of [-0.7, 0.7]) box(x - 0.04, x + 0.04, -0.8, 0.8, 0.0, 0.72, B.black);
  };
  picnic(37.2, 24.4, 0.1); picnic(42.6, 33.6, 1.5); picnic(47.6, 31.4, 0.05);
  vCyl(B.black, 34.5, 35.7, 0.3, Y_TER, Y_TER + 0.95, 10);

  // ---------------------------------------------------------------- site (local y 0 = flattened grade)
  fillPoly(B.conc, [[-5.6, 17.6], [9.6, 17.6], [9.6, 31.5], [-5.6, 31.5]], 0.03, 0.25); // entrance plaza
  ribbon(B.conc, [[21.75, -3.1], [21.95, -9.4]], 3.2, 0.03, 0.25); // NE (Pharmacy) entry walk
  ribbon(B.conc, [[30.3, 55.3], [29.9, 60.3]], 2.6, 0.03, 0.25); // SW door walk
  ribbon(B.conc, [[49.2, 28.0], [49.6, 20.0]], 2.0, 0.03, 0.25); ribbon(B.conc, [[53.2, 32.1], [57.3, 32.0]], 2.0, 0.03, 0.25); // court doors
  fillPoly(B.conc, rr(0.8, 6.2, 46.5, 54.0), 0.03, 0.25); // bike pad
  const bed = (s0, s1, t0, t1, curb = 0.15, plants = 1) => {
    for (const [a, b, c, d] of [[s0, s1, t0, t0 + 0.15], [s0, s1, t1 - 0.15, t1], [s0, s0 + 0.15, t0, t1], [s1 - 0.15, s1, t0, t1]]) aBox(B.cwall, a, -0.3, c, b, curb, d, 0.4);
    fillPoly(B.mulch, rr(s0, s1, t0, t1), 0.07, 0.3);
    const n = Math.round((s1 - s0) * (t1 - t0) * 0.6 * plants);
    for (let i = 0; i < n; i++) { const r = 0.18 + R() * 0.25; blob(R() < 0.55 ? B.shrub : B.grass, [s0 + 0.35 + R() * (s1 - s0 - 0.7), 0.05 + r * 0.5, t0 + 0.35 + R() * (t1 - t0 - 0.7)], r, r * 0.8, r, R); }
  };
  bed(0, 9.6, 17.6, 19.9); bed(7.3, 9.6, 19.9, 22.6, 0.15, 0.8); bed(-2.2, 0, 3.5, 17.6, 0.12, 0.7); bed(2.8, 9.6, 29.8, 37.0); bed(-2.2, 0, 31.5, 46, 0.12, 0.6);
  // long low concrete planter / seat wall with grasses, block bench beside it
  { const s0 = 2.6, s1 = 7.0, t0 = 21.0, t1 = 22.4, h = 0.5;
    for (const [a, b, c, d] of [[s0, s1, t0, t0 + 0.2], [s0, s1, t1 - 0.2, t1], [s0, s0 + 0.2, t0, t1], [s1 - 0.2, s1, t0, t1]]) aBox(B.cwall, a, -0.3, c, b, h, d, 0.4);
    fillPoly(B.mulch, rr(s0, s1, t0, t1), h - 0.08, 0.3);
    for (let i = 0; i < 16; i++) { const r = 0.16 + R() * 0.14; blob(B.grass, [s0 + 0.4 + R() * (s1 - s0 - 0.8), h + r * 0.6, t0 + 0.35 + R() * (t1 - t0 - 0.7)], r, r * 1.5, r, R); }
    aBox(B.cwall, 7.2, -0.3, t0 + 0.1, 8.0, 0.46, t1 - 0.1, 0.4);
  }
  for (const [s, t] of [[-1.0, 20.6], [-1.2, 38.0], [-1.2, 52.5], [8.0, -6.5], [36.0, -6.5], [56.0, 24.0], [56.0, 40.0], [24.0, 58.5]]) lantern(s, t);
  // bike racks with bikes
  const bike = (p, yaw, col) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), Pq = (u, y) => [p[0] + c * u, y, p[1] + s * u];
    for (const u of [-0.52, 0.52]) for (let k = 0; k < 10; k++) { const a0 = (k / 10) * Math.PI * 2, a1 = ((k + 1) / 10) * Math.PI * 2, r = 0.34; tube(B.black, Pq(u + Math.cos(a0) * r, 0.34 + Math.sin(a0) * r), Pq(u + Math.cos(a1) * r, 0.34 + Math.sin(a1) * r), 0.022, 4); }
    for (const [a, b] of [[[-0.52, 0.34], [-0.05, 0.36]], [[-0.05, 0.36], [0.4, 0.78]], [[-0.05, 0.36], [-0.18, 0.84]], [[-0.18, 0.84], [0.4, 0.78]], [[0.4, 0.78], [0.52, 0.34]], [[-0.52, 0.34], [-0.18, 0.84]]]) tube(col, Pq(a[0], a[1]), Pq(b[0], b[1]), 0.022, 4);
  };
  { const bc = [B.black, B.bikeR, B.bikeB, B.mech];
    const rack = (s, t0, t1) => { for (let t = t0; t < t1; t += 1.0) {
      tube(B.black, [s, 0, t - 0.3], [s, 0.85, t - 0.3], 0.03, 6); tube(B.black, [s, 0, t + 0.3], [s, 0.85, t + 0.3], 0.03, 6); tube(B.black, [s, 0.85, t - 0.3], [s, 0.85, t + 0.3], 0.03, 6);
      if (R() < 0.65) bike([s + 0.05, t + 0.4], 0, bc[(R() * bc.length) | 0]); } };
    rack(3.5, 47.2, 53.5);
    for (let s = 43.0; s < 47.5; s += 1.0) { tube(B.black, [s - 0.3, 0, 19.2], [s - 0.3, 0.85, 19.2], 0.03, 6); tube(B.black, [s + 0.3, 0, 19.2], [s + 0.3, 0.85, 19.2], 0.03, 6); tube(B.black, [s - 0.3, 0.85, 19.2], [s + 0.3, 0.85, 19.2], 0.03, 6); }
  }

  // ---------------------------------------------------------------- trees: re-add base trees our solids' boxes / clears remove, cypress at the entrance
  const solidsL = [], coverL = [];
  const slab = (s0, s1, t0, t1, top, y0 = 0) => { const nS = Math.max(1, Math.ceil((s1 - s0) / 6)), nT = Math.max(1, Math.ceil((t1 - t0) / 6));
    for (let i = 0; i < nS; i++) for (let j = 0; j < nT; j++) solidsL.push([rr(s0 + ((s1 - s0) * i) / nS, s0 + ((s1 - s0) * (i + 1)) / nS, t0 + ((t1 - t0) * j) / nT, t0 + ((t1 - t0) * (j + 1)) / nT), top, y0]); };
  const cover = (s0, s1, t0, t1) => coverL.push(rr(s0, s1, t0, t1)); // the unsplit masses (hotspotCovers, tree clearing)
  for (const r of [[0, 43.5, 0, 17.6], [9.6, 15.6, 17.6, 48.8], [9.6, 49.2, 48.8, 55.3], [33.8, 49.2, 42.6, 48.8], [33.8, 47.65, 36.5, 42.6], [25.8, 33.8, 17.6, 40.5], [15.6, 25.8, 17.6, 48.8], [25.8, 33.8, 40.5, 48.8], [33.8, 40.9, 20.1, 36.5], [40.9, 53.2, 28, 36.5], [2.6, 7.0, 21.0, 22.4], [7.2, 8.0, 21.1, 22.3]]) cover(...r);
  slab(0, 43.5, 0, 17.6, 16.2); slab(9.6, 49.2, 48.8, 55.3, 13.7); slab(33.8, 49.2, 42.6, 48.8, 14.6); slab(33.8, 47.65, 36.5, 42.6, 14.2);
  // split round the walk-in interior (the lib adds the walls, the commons roof and the floors): the NW bar over the lobby
  // (from its 4.2 ceiling), the infill south of the commons, the cross wing over the atrium (from its 8.9 ceiling)
  slab(9.6, 15.6, 17.6, 22.4, 13.7); slab(9.6, 15.6, 30.8, 48.8, 13.7); slab(9.6, 15.6, 22.4, 30.8, 13.7, 4.2);
  slab(15.6, 25.8, 40.2, 48.8, Y_INF); slab(25.8, 33.8, 17.6, 40.5, 13.9, 8.9);
  slab(25.8, 33.8, 40.5, 48.8, Y_INF); slab(33.8, 40.9, 20.1, 36.5, Y_PAR); slab(40.9, 53.2, 28, 36.5, Y_PAR);
  slab(2.6, 7.0, 21.0, 22.4, 0.5); slab(7.2, 8.0, 21.1, 22.3, 0.46);
  const INT = dsaiInterior(baseY);
  const solids = [...solidsL.map(([p, top, y0]) => ({ poly: p.map(([s, t]) => W(s, t)), baseY: baseY + y0, topY: baseY + top })), ...INT.solids];
  const covers = coverL.map((p) => p.map(([s, t]) => W(s, t)));
  const clearL = [rr(-5.8, 9.6, 15, 37.5), rr(-1, 44.5, -9.6, 0), rr(9.6, 50, 55.3, 59.5), rr(40.9, 57.5, 17.6, 42.6)];
  const clear = clearL.map((p) => p.map(([s, t]) => W(s, t)));
  const cbox = covers.map((p) => { const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; });
  const covered = (x, z) => cbox.some((b) => x > b[0] - 0.8 && x < b[2] + 0.8 && z > b[1] - 0.8 && z < b[3] + 0.8) || clear.some((c) => inPoly(x, z, c));
  const TR = [];
  for (const p of zone?.props || []) {
    if (!isFinite(p.x) || !isFinite(p.z) || !covered(p.x, p.z)) continue;
    const [s, t] = L2(p.x, p.z); if (inPoly(s, t, RING) || (s > -1 && s < 54.5 && t > -1 && t < 56.5 && inPoly(s, t, rr(-1, 54.5, -1, 56.5)) && (inPoly(s + 1, t, RING) || inPoly(s - 1, t, RING) || inPoly(s, t + 1, RING) || inPoly(s, t - 1, RING)))) continue;
    if (Math.hypot(s - 8.3, t - 29.8) < 1.5) continue; // the entrance cypress, re-added below
    TR.push({ ...p });
  }
  { const [x, z] = W(8.3, 29.8); TR.push({ x, z, sp: 'locust', scale: 0.62 }); }
  for (const t of TR) t.y = T?.heightAt ? T.heightAt(t.x, t.z) - baseY : 0;
  const trees = buildWalkTrees({ trees: TR });
  trees.name = 'dsai_trees';

  // ---------------------------------------------------------------- far LOD
  for (const [f, yb, top, kind] of farSegs) wq(kind === '30' ? F.f30 : kind === 'low' ? F.fLow : F.f89, f, 0, yb, f.L, top, 0, 1 / (kind === '30' ? 3.2 : kind === 'low' ? 4.0 : 5.0), 1 / (kind === '30' ? 13 : kind === 'low' ? 6.05 : 12.25));
  for (const Rf of ROOFS) {
    roofSurf(F.fTile, Rf);
    const [s0, s1, t0, t1] = Rf.r, ys = Rf.y0 - Rf.e.fh, [a, b, c, d] = Rf.X;
    for (const q of [[[s0, t0], [s1, t0], [b, c], [a, c]], [[s1, t0], [s1, t1], [b, d], [b, c]], [[s1, t1], [s0, t1], [a, d], [b, d]], [[s0, t1], [s0, t0], [a, c], [a, d]]]) {
      const p = q.map(([s, t]) => [s, ys, t]); flatTri(F.fDark, p[0], p[1], p[2], false, (v) => [v[0], v[2]]); flatTri(F.fDark, p[0], p[2], p[3], false, (v) => [v[0], v[2]]);
    }
  }
  fillPoly(F.fFlat, INF, Y_INF, 0.25); fillPoly(F.fGreen, TER, Y_TER + 0.05, 0.25);
  for (const [cx, cz] of CUP) aBox(F.fCup, cx - 1.4, 14.6, cz - 1.4, cx + 1.4, 19.7, cz + 1.4, 0.5);

  // ---------------------------------------------------------------- assemble
  const near = new Group(), far = new Group(); near.name = 'dsai_near'; far.name = 'dsai_far';
  for (const b of Object.values(B)) if (b.p.length) near.add(b.mesh());
  const veil = new Group(); veil.name = 'dsai-veil';
  for (const b of Object.values(VB)) if (b.p.length) veil.add(b.mesh());
  near.add(veil);
  for (const b of Object.values(F)) if (b.p.length) far.add(b.mesh());
  for (const g of [near, far]) { g.rotation.y = ROT; g.position.set(O[0], 0, O[1]); }
  far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID; group.position.y = baseY;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => { trees.update?.(camera); });
  group.add(near, far, pump, trees);
  const tris = sumTris(B) + sumTris(VB), trisFar = sumTris(F);
  const vp = W(-12, 34), vt = W(5, 15);
  const view = { x: vp[0], z: vp[1], yaw: Math.atan2(-(vt[0] - vp[0]), -(vt[1] - vp[1])) };
  void fTer; void fSEs; void fXWl; void fSE2e; void fSEe;
  return {
    id: ID, replaces: ['way/117146492'], group, solids, covers, clear, view, terrainAware: true,
    boxes: INT.boxes, interiorBoxes: INT.interiorBoxes, lights: INT.lights, navOpen: INT.navOpen, interior: INT.interior,
    update() { const ib = INT.interior.built; veil.visible = !(ib && ib.visible); },
    stats: { tris, trisFar, draws: near.children.length - 1 + veil.children.length, drawsFar: far.children.length, trees: TR.length, baseY },
  };
}
