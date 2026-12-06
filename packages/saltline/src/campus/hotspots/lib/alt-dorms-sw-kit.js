// alt/dorms-sw shared kit: residence halls + dining courts (hillenbrand, earhart, shreve, harrison, mccutcheon).
// Lives in lib/ so the hotspot glob skips it. Geometry is merged per material (one draw each); every buffer carries vertex
// colours (default white) so brick bands / tints share one textured material.
import { Group, ShapeUtils, Vector2 } from 'three';
import { buildWalkTrees } from '../../env/trees.js';
import { Buf, fillPoly, ribbon, std, tex, rng, inPoly } from './common.js';
import { canvasTex, makeFace, fq, fRevS, fRevY, fBox, xBox, aBox, rBox, tube, vCyl, blob, lodPump, sumTris } from './g7-extras-kit.js';

export { makeFace, fq, fRevS, fRevY, fBox, xBox, aBox, rBox, tube, vCyl, blob, fillPoly, ribbon, rng, inPoly, canvasTex };

// per-call species overrides for the shared tree builder: mature campus shade trees (photo lawns: tall clear trunks,
// grey bark, crowns broader than tall with more forks) instead of the default ball-on-a-stick near look
const TREE_SP = {
  oak: { trunkH: 4.6, trunkR: 0.27, forks: 6, crown: [6.2, 4.4, 6.2], cy: 8.8, clusters: 52, bark: '#3d3b38' },
  maple: { trunkH: 3.8, trunkR: 0.25, forks: 6, crown: [5.4, 4.8, 5.4], cy: 7.8, clusters: 54, bark: '#4b4845' },
  mapleA: { trunkH: 3.8, trunkR: 0.25, forks: 6, crown: [5.4, 4.8, 5.4], cy: 7.8, clusters: 54, bark: '#4b4845' },
  locust: { trunkH: 4.8, trunkR: 0.21, forks: 6, crown: [5.8, 3.3, 5.8], cy: 8.8, clusters: 42, bark: '#35322f' },
  locustA: { trunkH: 4.8, trunkR: 0.21, forks: 6, crown: [5.8, 3.3, 5.8], cy: 8.8, clusters: 42, bark: '#35322f' },
  linden: { trunkR: 0.24, forks: 4, bark: '#46433f' },
};
// smooth value noise in [0,1]
const vhash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const vnoise = (x, z) => {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = vhash(xi, zi), b = vhash(xi + 1, zi), c = vhash(xi, zi + 1), d = vhash(xi + 1, zi + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
};
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
// clip a (possibly concave) ring to an axis-aligned rectangle (Sutherland-Hodgman, convex clipper)
export function clipRect(ring, x0, z0, x1, z1) {
  let out = ring;
  for (const [ax, lim, keepLess] of [[0, x0, false], [0, x1, true], [1, z0, false], [1, z1, true]]) {
    const src = out; out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i], b = src[(i + 1) % src.length], ia = keepLess ? a[ax] <= lim : a[ax] >= lim, ib = keepLess ? b[ax] <= lim : b[ax] >= lim;
      if (ia) out.push(a);
      if (ia !== ib) { const t = (lim - a[ax]) / (b[ax] - a[ax]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    if (out.length < 3) return [];
  }
  // drop near-duplicate points (earcut dislikes them)
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
}

const TD = 'hifi/alt-dorms-sw/';
const TCACHE = {};
const T = (n, o) => (TCACHE[n] ??= tex(TD + n, o));
const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

// buffer with a current vertex colour (default white)
export class CBuf extends Buf {
  constructor(mat) { super(mat, true); this.col = [1, 1, 1]; }
  tri(a, b, c, ua, ub, uc, col) { super.tri(a, b, c, ua, ub, uc, col || this.col); }
}

// ---------------------------------------------------------------- canvas textures (cached per page)
const CC = {};
const C = (k, f) => (CC[k] ??= f());
// dorm window interiors, 4 x 2 atlas: curtains, blinds, lit rooms, posters, dark rooms
export const glassAtlas = () => C('glass', () => canvasTex(1024, 512, (g) => {
  const R = rng(31);
  for (let v = 0; v < 8; v++) {
    const x = (v % 4) * 256, y = (v >> 2) * 256, gr = g.createLinearGradient(0, y, 0, y + 256);
    gr.addColorStop(0, '#7a8ea4'); gr.addColorStop(0.45, '#4a5a6c'); gr.addColorStop(1, '#222a33'); g.fillStyle = gr; g.fillRect(x, y, 256, 256);
    if (v === 1 || v === 4 || v === 6) { g.fillStyle = 'rgba(255,220,160,.22)'; g.fillRect(x + 8, y + 70, 240, 186); g.fillStyle = 'rgba(255,245,220,.7)'; g.fillRect(x + 100, y + 8, 56, 7); }
    if (v === 4) { g.fillStyle = '#6a4a8a'; g.fillRect(x + 40, y + 100, 60, 80); g.fillStyle = '#c8a848'; g.fillRect(x + 150, y + 110, 50, 66); } // posters
    if (v === 6) { g.fillStyle = '#2c3a5a'; g.fillRect(x + 30, y + 180, 196, 76); } // bunk
    const blind = [0.92, 0.35, 0, 0.6, 0, 0, 0.15, 0][v];
    if (blind) { g.fillStyle = '#d6d0c2'; g.fillRect(x, y, 256, 256 * blind); g.fillStyle = 'rgba(0,0,0,.16)'; for (let k = 0; k < 256 * blind; k += 7) g.fillRect(x, y + k, 256, 2); }
    if (v === 2 || v === 5 || v === 7) { // curtains, both sides
      const hue = [0, 0, '#7a6458', 0, 0, '#4a5a6e', 0, '#c8bfa8'][v];
      for (let k = 0; k < 5; k++) { g.fillStyle = hue; g.globalAlpha = 0.6; g.fillRect(x + k * 15, y, 14, 256); g.fillRect(x + 256 - (k + 1) * 15, y, 14, 256); g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(x + k * 15 + 11, y, 3, 256); g.fillRect(x + 256 - (k + 1) * 15 + 11, y, 3, 256); }
    }
    g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x, y + 256); g.lineTo(x + 256, y + 30); g.lineTo(x + 256, y + 100); g.lineTo(x + 50, y + 256); g.fill();
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.03})`; g.fillRect(x + R() * 256, y + R() * 256, 30, 2); }
  }
}, { repeat: false }));
// dining hall interior (back wall of a storefront box), 12 m x 4.2 m: servery counters, pendant lights, tables, menu boards
export const diningTex = () => C('dining', () => canvasTex(1024, 360, (g, w, h) => {
  const R = rng(77); g.fillStyle = '#8a8378'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#5a4434'; g.fillRect(0, 0, w, 40); // wood ceiling slats edge
  for (let k = 0; k < 6; k++) { const x = 30 + k * 165; g.fillStyle = '#2a2a2a'; g.fillRect(x, 70, 130, 56); g.fillStyle = '#e8d8a0'; for (let r = 0; r < 4; r++) g.fillRect(x + 8, 78 + r * 12, 60 + R() * 50, 5); } // menu boards
  g.fillStyle = '#b8b2a6'; g.fillRect(0, 200, w, 50); g.fillStyle = '#d8d2c4'; g.fillRect(0, 196, w, 8); // servery counter
  g.fillStyle = 'rgba(255,230,170,.5)'; g.fillRect(0, 130, w, 66);
  for (let k = 0; k < 9; k++) { const x = 50 + k * 115; g.fillStyle = '#3a2c22'; g.fillRect(x, 270, 80, 10); g.fillRect(x + 36, 280, 8, 50); g.fillStyle = '#7a3a2a'; g.fillRect(x - 10, 290, 18, 40); g.fillRect(x + 72, 290, 18, 40); }
  for (let k = 0; k < 7; k++) { const x = 70 + k * 145; g.fillStyle = '#222'; g.fillRect(x + 14, 40, 2, 30); g.fillStyle = '#ffeec8'; g.beginPath(); g.arc(x + 15, 74, 12, 0, 7); g.fill(); }
  g.fillStyle = '#6a5a4a'; g.fillRect(0, 330, w, 30);
}));
// lobby interior: front desk, mailboxes, lounge chairs
export const lobbyTex = () => C('lobby', () => canvasTex(1024, 360, (g, w, h) => {
  g.fillStyle = '#b4ab9c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e0d0'; g.fillRect(0, 0, w, 30);
  g.fillStyle = '#8a6a4a'; g.fillRect(300, 210, 380, 90); g.fillStyle = '#d8d0c0'; g.fillRect(300, 200, 380, 12); // desk
  g.fillStyle = '#a89a7a'; for (let r = 0; r < 6; r++) for (let k = 0; k < 10; k++) g.fillRect(720 + k * 28, 90 + r * 22, 24, 18); // mailboxes
  g.fillStyle = '#c9a03a'; g.fillRect(400, 60, 180, 70); g.fillStyle = '#1e1e1e'; g.font = 'bold 44px Georgia, serif'; g.fillText('WELCOME', 405, 112);
  g.fillStyle = '#4a5a7a'; g.fillRect(40, 250, 90, 60); g.fillRect(160, 250, 90, 60); g.fillStyle = '#ffeec8'; for (const x of [150, 490, 830]) { g.beginPath(); g.arc(x, 20, 14, 0, 7); g.fill(); }
  g.fillStyle = '#6a5e50'; g.fillRect(0, 320, w, 40);
}));
export const ceilTex = () => C('ceil', () => canvasTex(256, 256, (g) => { g.fillStyle = '#dcdad4'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#bdbab2'; for (let k = 0; k < 256; k += 64) { g.fillRect(k, 0, 2, 256); g.fillRect(0, k, 256, 2); } g.fillStyle = '#fffbe8'; g.fillRect(20, 20, 88, 24); g.fillRect(148, 148, 88, 24); }));
// standing-seam metal (seams every 0.45 m: 1 tile = 0.9 m across), colour via material
export const seamTex = () => C('seam', () => canvasTex(128, 128, (g) => {
  g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, 128, 128);
  for (const x of [0, 64]) { g.fillStyle = '#f2f2f2'; g.fillRect(x, 0, 4, 128); g.fillStyle = '#8a8a8a'; g.fillRect(x + 4, 0, 3, 128); g.fillStyle = '#b8b8b8'; g.fillRect(x + 7, 0, 8, 128); }
}));
export const mulchTex = () => C('mulch', () => canvasTex(256, 256, (g) => { const R = rng(5); g.fillStyle = '#4a3326'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1600; i++) { const v = R(); g.fillStyle = `rgb(${60 + v * 50 | 0},${40 + v * 30 | 0},${28 + v * 20 | 0})`; g.fillRect(R() * 256, R() * 256, 2 + R() * 6, 1 + R() * 2); } }));
export const sandTex = () => C('sand', () => canvasTex(256, 256, (g) => { const R = rng(8); g.fillStyle = '#cdb88e'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 3000; i++) { const v = R(); g.fillStyle = `rgba(${150 + v * 80 | 0},${130 + v * 70 | 0},${90 + v * 60 | 0},.5)`; g.fillRect(R() * 256, R() * 256, 2, 2); } }));
export const pavTex = () => C('pav', () => canvasTex(512, 512, (g) => { // 4 x 4 m of 0.1 x 0.2 m brick pavers, herringbone-free running bond
  const R = rng(12); g.fillStyle = '#7a6a60'; g.fillRect(0, 0, 512, 512);
  const bw = 25.6, bh = 12.8;
  for (let r = 0; r < 40; r++) for (let k = -1; k < 21; k++) { const x = k * bw + (r % 2 ? bw / 2 : 0), q = R(); g.fillStyle = `rgb(${150 + q * 40 | 0},${84 + q * 26 | 0},${70 + q * 20 | 0})`; g.fillRect(x + 1, r * bh + 1, bw - 2, bh - 2); }
}));
// light warm-grey concrete pavers (Hillenbrand / Earhart plazas): u runs across 4 courses (0.8 m), v along 1.2 m of staggered
// 0.2 x 0.3 m units. Planar use reads as running rows; K.ringPlaza maps u radially so the courses run in concentric rings.
export const cpavTex = () => C('cpav', () => canvasTex(256, 384, (g) => {
  const R = rng(31); g.fillStyle = '#6f685f'; g.fillRect(0, 0, 256, 384);
  const cw = 64, pl = 96;
  for (let c = 0; c < 4; c++) for (let k = -1; k < 5; k++) { const y = k * pl + (c % 2 ? pl / 2 : 0), q = R(); g.fillStyle = `rgb(${168 + q * 40 | 0},${160 + q * 38 | 0},${148 + q * 34 | 0})`; g.fillRect(c * cw + 3, y + 3, cw - 6, pl - 6); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '90,84,76' : '230,226,218'},.18)`; g.fillRect(R() * 256, R() * 384, 2, 2); }
}));
// one floor of far facade: wall colour, windows (x0,w as fraction of bay; y0,y1 as fraction of floor), optional spandrel colour
export function farTile(key, { wall, win = '#2a3036', wins = [[0.35, 0.3, 0.3, 0.8]], span, band } = {}) {
  return C('far-' + key, () => canvasTex(128, 128, (g) => {
    g.fillStyle = wall; g.fillRect(0, 0, 128, 128);
    if (band) { g.fillStyle = band; g.fillRect(0, 128 - 0.32 * 128, 128, 8); g.fillRect(0, 128 - 0.84 * 128, 128, 8); }
    for (const [x0, w, y0, y1, c] of wins) { g.fillStyle = c || win; g.fillRect(x0 * 128, 128 - y1 * 128, w * 128, (y1 - y0) * 128); }
    if (span) { g.fillStyle = span; for (const [x0, w, y0] of wins) g.fillRect(x0 * 128, 128 - y0 * 128, w * 128, y0 * 128 * 0.8); }
  }));
}
// leaded "diamond lattice" glazing of the 1980s Hillenbrand low blocks: one tile = one 1.2 x 2.4 m lite
export const latticeTex = () => C('lattice', () => canvasTex(256, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#3c454c'); gr.addColorStop(1, '#161b20'); g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
  g.fillStyle = 'rgba(255,220,170,.10)'; g.fillRect(0, 300, 256, 212); // warm room glow low down
  g.strokeStyle = '#b9b2a2'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(40, 0); g.lineTo(40, 512); g.moveTo(216, 0); g.lineTo(216, 512); g.stroke();
  g.beginPath(); g.moveTo(128, 40); g.lineTo(212, 256); g.lineTo(128, 472); g.lineTo(44, 256); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(128, 150); g.lineTo(170, 256); g.lineTo(128, 362); g.lineTo(86, 256); g.closePath(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(0, 512); g.lineTo(256, 60); g.lineTo(256, 180); g.lineTo(60, 512); g.fill();
}, { repeat: true }));
// transparent overlay of dark headers in a diamond (diaper) pattern: one tile = 2.4 m x 0.8 m (12 courses)
export const diaperTex = () => C('diaper', () => canvasTex(512, 256, (g) => {
  g.clearRect(0, 0, 512, 256);
  const cw = 512 / 12, ch = 256 / 12; // brick 0.2 m long, course 0.0667 m
  for (let r = 0; r < 12; r++) {
    const t = Math.abs(r - 5.5) / 5.5, dx = (1 - t) * 6; // half-diamond spread in bricks
    for (const c of [0, 12]) for (const sx of [c - dx, c + dx]) {
      const x = Math.round(sx) * cw + (r % 2 ? cw / 2 : 0);
      g.fillStyle = `rgb(${52 + ((r * 7 + c) % 5) * 4},${40 + (r % 3) * 3},${38})`; g.fillRect(x - cw / 2 + 1, r * ch + 1, cw - 2, ch - 2);
    }
  }
}, { repeat: true }));

// ---------------------------------------------------------------- kit
export function makeKit(seed = 1) {
  const R = rng(seed);
  const vc = { vertexColors: true };
  const M = {
    // real textures (ambientCG CC0)
    brick: std({ map: T('brick-red2-c.jpg'), normalMap: T('brick-red2-n.jpg', { srgb: false }), roughness: 0.92, ...vc }), // Bricks059, 1.02 m tile
    brickD: std({ map: T('brick-brown-c.jpg'), normalMap: T('brick-brown-n.jpg', { srgb: false }), roughness: 0.92, ...vc }), // Bricks057, same family
    brickO: std({ map: T('brick-orange-c.jpg'), normalMap: T('brick-orange-n.jpg', { srgb: false }), roughness: 0.9, ...vc }), // Bricks101, 1.625 m tile
    lime: std({ map: T('limestone-c.jpg'), normalMap: T('limestone-n.jpg', { srgb: false }), roughness: 0.85, ...vc }), // Concrete048
    pre: std({ map: T('precast-c.jpg'), roughness: 0.85, ...vc }), // Concrete034
    conc: std({ map: T('walk-c.jpg'), roughness: 0.95, ...vc, ...POFF }), // Concrete015
    asph: std({ map: T('asphalt-c.jpg'), roughness: 0.95, ...vc, ...POFF }), // Asphalt025A
    // painted / canvas
    glass: std({ map: glassAtlas(), roughness: 0.06, metalness: 0.3, envMapIntensity: 1.5, ...vc }),
    glassT: std({ color: 0x3a4650, roughness: 0.04, metalness: 0.7, transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 1.8 }),
    dining: std({ map: diningTex(), emissive: 0xffffff, emissiveMap: diningTex(), emissiveIntensity: 0.25, roughness: 0.9, ...vc }),
    lobby: std({ map: lobbyTex(), emissive: 0xffffff, emissiveMap: lobbyTex(), emissiveIntensity: 0.22, roughness: 0.9, ...vc }),
    ceil: std({ map: ceilTex(), emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.9, ...vc }),
    ifloor: std({ color: 0xa89a84, roughness: 0.6, ...vc }),
    frame: std({ color: 0x3a3631, roughness: 0.45, metalness: 0.45, ...vc }), // dark bronze anodised
    alum: std({ color: 0xb8bab8, roughness: 0.4, metalness: 0.6, ...vc }), // clear anodised
    dark: std({ color: 0x34373b, roughness: 0.55, metalness: 0.3, ...vc }),
    seam: std({ map: seamTex(), color: 0x7aa892, roughness: 0.45, metalness: 0.45, ...vc }), // green standing seam
    metal: std({ map: seamTex(), color: 0xd0d2d0, roughness: 0.5, metalness: 0.4, ...vc }), // light metal siding
    roof: std({ color: 0xb8b8b2, roughness: 0.95, ...vc }), // membrane
    gravel: std({ color: 0x8a8580, roughness: 1, ...vc }),
    lawn: std({ map: tex('walk/grass-albedo.jpg'), color: 0xc6e09c, roughness: 1, ...vc, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    mulch: std({ map: mulchTex(), roughness: 1, ...vc, ...POFF }),
    sand: std({ map: sandTex(), roughness: 1, ...vc, ...POFF }),
    pav: std({ map: T('pavers-c.jpg'), normalMap: T('pavers-n.jpg', { srgb: false }), roughness: 0.9, ...vc, ...POFF }), // PavingStones123, 2.4 m tile
    paint: std({ color: 0xf2f0e8, roughness: 0.7, ...vc, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    shrub: std({ color: 0x4d6b2e, roughness: 0.9, ...vc }),
    shrub2: std({ color: 0x6b7d36, roughness: 0.9, ...vc }),
    black: std({ color: 0x1d1e20, roughness: 0.5, metalness: 0.5, ...vc }),
    steel: std({ color: 0x8a8d90, roughness: 0.5, metalness: 0.6, ...vc }),
    lamp: std({ color: 0xfff4d8, emissive: 0xfff0c8, emissiveIntensity: 0.7, ...vc }),
    rubber: std({ color: 0x151515, roughness: 0.9, ...vc }),
    car: std({ color: 0xffffff, roughness: 0.35, metalness: 0.5, ...vc }),
    wood: std({ color: 0x8a6a4a, roughness: 0.8, ...vc }),
    lattice: std({ map: latticeTex(), roughness: 0.08, metalness: 0.3, envMapIntensity: 1.4, ...vc }), // uv: s / 1.2, y / 2.4
    diaper: std({ map: diaperTex(), transparent: true, alphaTest: 0.4, roughness: 0.9, ...vc, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), // uv: s / 2.4, y / 0.8
    yellow: std({ color: 0xd8b020, roughness: 0.6, ...vc }),
    breeze: std({ color: 0xffffff, roughness: 0.9, ...vc }), // breeze-block screen (map assigned by the module)
    spandrel: std({ color: 0x86aed0, roughness: 0.35, metalness: 0.25, ...vc }),
    cream: std({ map: T('cream-c.jpg'), roughness: 0.8, ...vc }), // Concrete034 relevelled to cast-stone cream (South Hall)
    wfr: std({ color: 0xd9dad6, roughness: 0.45, metalness: 0.2, ...vc }), // white / light-grey window frames
    straw: std({ color: 0xc8b07a, roughness: 0.9, ...vc }), // dry ornamental grass / mulch straw
    cpav: std({ map: cpavTex(), roughness: 0.92, ...vc, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), // uv: planar 1/0.8, 1/1.2
    bronze: std({ color: 0x5c4434, roughness: 0.42, metalness: 0.7, ...vc }), // statuary bronze
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new CBuf(m)]));
  const FM = {}; const F = {};
  const farMat = (k, m) => (F[k] ??= new CBuf((FM[k] = m)));
  // tile sizes (m): brick red2/brown 1.02 sq, orange 1.625 sq
  const KB = { brick: [1 / 1.02, 1 / 1.02], brickD: [1 / 1.02, 1 / 1.02], brickO: [1 / 1.625, 1 / 1.625], lime: [1 / 2.5, 1 / 2.5], pre: [1 / 3, 1 / 1.5], cream: [1 / 3, 1 / 1.5], lattice: [1 / 1.2, 1 / 2.4], diaper: [1 / 2.4, 1 / 0.8], seam: [1 / 0.9, 1 / 2], metal: [1 / 0.9, 1 / 2] };
  const kOf = (buf) => KB[Object.keys(B).find((k) => B[k] === buf)] || [0.5, 0.5];

  const K = { M, B, F, R, KB, farMat };
  K.face = makeFace;
  // wall with rectangular holes [s0,y0,s1,y1]; bands [[y0,y1,col|buf]] split rows (col: colour multiplier, or another CBuf)
  K.wall = (buf, f, s0, s1, y0, y1, holes = [], { o = 0, bands = [], k } = {}) => {
    const kk = k || kOf(buf);
    const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > s0 && h[0] < s1);
    const xs = [...new Set([s0, s1, ...hs.flatMap((h) => [Math.max(s0, h[0]), Math.min(s1, h[2])])])].sort((a, b) => a - b);
    const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])]), ...bands.flatMap((b) => [b[0], b[1]]).filter((y) => y > y0 && y < y1)])].sort((a, b) => a - b);
    for (let j = 0; j + 1 < ys.length; j++) {
      const cy = (ys[j] + ys[j + 1]) / 2, bd = bands.find((b) => cy > b[0] && cy < b[1]);
      const tb = bd && bd[2] instanceof CBuf ? bd[2] : buf, col = bd && Array.isArray(bd[2]) ? bd[2] : undefined, tk = tb === buf ? kk : kOf(tb);
      for (let i = 0; i + 1 < xs.length; i++) {
        const cs = (xs[i] + xs[i + 1]) / 2;
        if (hs.some((h) => cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3])) continue;
        fq(tb, f, xs[i], ys[j], xs[i + 1], ys[j + 1], o, tk[0], tk[1], 0, col);
      }
    }
  };
  K.reveals = (buf, f, s0, y0, s1, y1, dep, o = 0) => { const k = kOf(buf)[0]; fRevS(buf, f, s0, y0, y1, o, o - dep, k); fRevS(buf, f, s1, y0, y1, o, o - dep, k); fRevY(buf, f, s0, s1, y0, o, o - dep, k); fRevY(buf, f, s0, s1, y1, o, o - dep, k); };
  K.glassQ = (f, s0, y0, s1, y1, o, v = R() * 8 | 0) => { const u0 = (v % 4) / 4 + 0.01, u1 = u0 + 0.23, v0 = (v >> 2) / 2 + 0.01, v1 = v0 + 0.48; B.glass.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); };
  // punched window set in a wall opening: reveals (rev buf), glass at -dep, frame border + mullions (nm) + transom (tr = y), sill (buf or null)
  K.window = (f, s0, y0, s1, y1, { dep = 0.14, rev = B.brick, fr = B.frame, nm = 0, tr = 0, sill = B.pre, lintel = null, v, panel = null } = {}) => {
    K.reveals(rev, f, s0, y0, s1, y1, dep);
    const o = -dep, t = 0.05;
    if (panel) { fq(panel[0], f, s0, y0, s1, y0 + panel[1], o + 0.01); K.glassQ(f, s0, y0 + panel[1], s1, y1, o, v); }
    else K.glassQ(f, s0, y0, s1, y1, o, v);
    fq(fr, f, s0, y0, s1, y0 + t, o + 0.03); fq(fr, f, s0, y1 - t, s1, y1, o + 0.03); fq(fr, f, s0, y0, s0 + t, y1, o + 0.03); fq(fr, f, s1 - t, y0, s1, y1, o + 0.03);
    for (let i = 1; i <= nm; i++) { const s = s0 + ((s1 - s0) * i) / (nm + 1); fq(fr, f, s - 0.025, y0, s + 0.025, y1, o + 0.035); }
    if (tr) fq(fr, f, s0, tr - 0.025, s1, tr + 0.025, o + 0.035);
    if (panel) fq(fr, f, s0, y0 + panel[1] - 0.025, s1, y0 + panel[1] + 0.025, o + 0.035);
    if (sill) fBox(sill, f, s0 - 0.06, s1 + 0.06, -0.02, 0.06, y0 - 0.1, y0, 1);
    if (lintel) fBox(lintel, f, s0 - 0.1, s1 + 0.1, -0.01, 0.03, y1, y1 + 0.2, 1);
  };
  // recessed storefront with an interior box; y1 = head height; door: centre s of a door pair (or array of them)
  // interior (dorms-north, Earhart; opt-in, defaults unchanged): inter null drops the fake room behind the glass (floor, ceiling,
  // backdrop) for a real interior; open: door centres (from doors) whose leaves stand open (no glass below the door head, no
  // meeting stile, no pulls; the interior draws the swung leaves)
  K.store = (f, s0, s1, y1, { doors = [], dep = 0.3, dI = 6, inter = B.dining, fr = B.alum, head = null, mw = 1.5, ends = [true, true], tr = 0, soffit = B.dark, jamb = B.dark, open = null } = {}) => {
    const o = -dep, y0 = 0.02;
    if (open && open.length) { // glass split round the open door spans: full height between them, the transom over them
      const sp = open.map((c) => [c - 1.0, c + 1.0]).sort((a, b) => a[0] - b[0]);
      let a = s0;
      for (const [p, q] of sp) { if (p > a) fq(B.glassT, f, a, 0.15, p, y1, o); fq(B.glassT, f, p, 2.35, q, y1, o); a = q; }
      if (s1 > a) fq(B.glassT, f, a, 0.15, s1, y1, o);
    } else fq(B.glassT, f, s0, 0.15, s1, y1, o);
    const inOpen = (s) => open && open.some((c) => s > c - 1.0 + 1e-3 && s < c + 1.0 - 1e-3); // (open doorways: no sill, mullions stop at the head)
    if (open && open.length) { let a = s0; for (const c of [...open].sort((p, q) => p - q)) { if (c - 1.0 > a) fq(fr, f, a, y0, c - 1.0, 0.15, o + 0.02); a = c + 1.0; } if (s1 > a) fq(fr, f, a, y0, s1, 0.15, o + 0.02); }
    else fq(fr, f, s0, y0, s1, 0.15, o + 0.02);
    if (head) { fq(head, f, s0, y1, s1, head.top ?? y1 + 0.4, 0); }
    const kj = kOf(jamb)[0];
    fRevS(jamb, f, s0, y0, y1, 0, o, kj); fRevS(jamb, f, s1, y0, y1, 0, o, kj); fRevY(soffit, f, s0, s1, y1, 0, o, 0.5);
    if (dep > 0.8) B.ifloor.q(f.P(s0, y0, 0), f.P(s1, y0, 0), f.P(s1, y0, o), f.P(s0, y0, o), 0.5, 0.5); // vestibule floor
    const n = Math.max(1, Math.round((s1 - s0) / mw)), w = (s1 - s0) / n;
    for (let i = 0; i <= n; i++) { const s = s0 + i * w; fBox(fr, f, s - 0.04, s + 0.04, o - 0.02, o + 0.06, inOpen(s) ? 2.35 : 0.15, y1, 1); }
    fBox(fr, f, s0, s1, o - 0.02, o + 0.05, y1 - 0.08, y1, 1);
    if (tr) fBox(fr, f, s0, s1, o - 0.02, o + 0.05, tr - 0.04, tr + 0.04, 1);
    for (const c of [].concat(doors)) {
      const op = open && open.includes(c);
      fBox(fr, f, c - 1.0, c + 1.0, o - 0.02, o + 0.07, 2.25, 2.35, 1);
      for (const s of op ? [c - 1.0, c + 1.0] : [c - 1.0, c, c + 1.0]) fBox(fr, f, s - 0.05, s + 0.05, o - 0.02, o + 0.07, 0.02, 2.3, 1);
      if (!op) { fBox(B.steel, f, c - 0.75, c - 0.12, o + 0.07, o + 0.11, 1.0, 1.04, 1); fBox(B.steel, f, c + 0.12, c + 0.75, o + 0.07, o + 0.11, 1.0, 1.04, 1); }
    }
    if (inter === null) return;
    const yc = Math.min(y1 + 0.1, 4.2);
    B.ifloor.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y0, -dI), f.P(s0, y0, -dI), 0.5, 0.5);
    B.ceil.q(f.P(s0, yc, -dI), f.P(s1, yc, -dI), f.P(s1, yc, o), f.P(s0, yc, o), 0.3, 0.3);
    fq(inter, f, s0, y0, s1, yc, -dI, 1 / 12, 1 / 4.2, y0);
    if (ends[0]) fRevS(inter, f, s0 + 0.01, y0, yc, o, -dI, 0.08);
    if (ends[1]) fRevS(inter, f, s1 - 0.01, y0, yc, o, -dI, 0.08);
  };
  // flat canopy: slab y..y+th projecting dep from the face, soffit lights, optional posts at the outer edge
  K.canopy = (f, s0, s1, y, dep, { th = 0.45, mat = B.pre, posts = 0, fascia = null, postMat = B.frame, lights = true } = {}) => {
    fBox(mat, f, s0, s1, 0, dep, y, y + th, 1 / 2);
    if (fascia) fBox(fascia, f, s0 - 0.02, s1 + 0.02, dep - 0.04, dep + 0.03, y - 0.02, y + th + 0.04, 1);
    if (lights) for (let s = s0 + 1.2; s < s1 - 0.6; s += 2.4) for (const d of dep > 3 ? [dep * 0.3, dep * 0.75] : [dep * 0.55]) fBox(B.lamp, f, s - 0.15, s + 0.15, d - 0.15, d + 0.15, y - 0.02, y, 1);
    if (posts) for (let i = 0; i < posts; i++) { const s = s0 + 0.3 + ((s1 - s0 - 0.6) * i) / Math.max(1, posts - 1), p = f.P(s, 0, dep - 0.3); vCyl(postMat, p[0], p[2], 0.11, 0, y, 10); }
  };
  // sloped standing-seam band (mansard fascia) along a face: from y0 at offset o0 up to y1 at offset o1 (o1 < o0 leans in)
  K.mansard = (f, s0, s1, y0, y1, o0, o1, buf = B.seam) => {
    buf.q(f.P(s0, y0, o0), f.P(s1, y0, o0), f.P(s1, y1, o1), f.P(s0, y1, o1), 1, 1, [[s0 / 0.9, 0], [s1 / 0.9, 0], [s1 / 0.9, 1], [s0 / 0.9, 1]]);
  };
  // flat roof inside a ring: membrane at y, parapet ph tall, coping in cope buf (overhang 0.05)
  K.roof = (ring, y, { ph = 0.6, pw = 0.3, cope = B.pre, wallBuf = B.brick, mem = B.roof, far = null } = {}) => {
    const inner = inset(ring, pw), n = ring.length;
    fillPoly(mem, inner, y, 0.3);
    inner.forEach((p, i) => { const q = inner[(i + 1) % n], a = ring[i], b = ring[(i + 1) % n];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      wallBuf.q([p[0], y, p[1]], [q[0], y, q[1]], [q[0], y + ph, q[1]], [p[0], y + ph, p[1]], 1, 1, [[0, 0], [L, 0], [L, ph], [0, ph]].map(([u, v]) => [u * kOf(wallBuf)[0], v * kOf(wallBuf)[1]]));
      cope.q([a[0], y + ph + 0.08, a[1]], [b[0], y + ph + 0.08, b[1]], [q[0], y + ph + 0.08, q[1]], [p[0], y + ph + 0.08, p[1]], 1, 1);
      const f = makeFace(a, b, ring); fq(cope, f, 0, y + ph - 0.02, f.L, y + ph + 0.08, 0.05, 1, 1); fRevY(cope, f, 0, f.L, y + ph - 0.02, 0, 0.05);
      fRevY(cope, makeFace(p, q, ring), 0, L, y + ph, 0, 0); });
    if (far) fillPoly(far, ring, y + ph, 0.3);
    return inner;
  };
  K.rtu = (x, z, w, d, h, y, yaw = 0) => { rBox(B.metal, x, z, w / 2, d / 2, yaw, y, y + h, 0.5); rBox(B.dark, x, z, w / 2 - 0.2, d / 2 - 0.2, yaw, y + h, y + h + 0.12, 1); for (const k of [-0.25, 0.25]) { const c = Math.cos(yaw), s = Math.sin(yaw); vCyl(B.dark, x + c * k * w, z - s * k * w, Math.min(w, d) * 0.18, y + h + 0.12, y + h + 0.3, 10); } };
  // extruded solid prism over a ring (walls only + top), buf with brick uv
  K.prism = (buf, ring, y0, y1, top = B.roof) => { const n = ring.length; for (let i = 0; i < n; i++) { const f = makeFace(ring[i], ring[(i + 1) % n], ring); fq(buf, f, 0, y0, f.L, y1, 0, ...kOf(buf)); } if (top) fillPoly(top, ring, y1, 0.3); };
  K.kOf = kOf;
  // exposure of each edge of a part ring against neighbouring parts [{ring, top}]: per edge, runs {s0, s1, h} where h is the
  // top of the tallest neighbour just outside that stretch (0 = open ground). Walls are needed from h up to the part's own top.
  K.edgeRuns = (ring, others, { step = 0.5, probe = 0.6, minLen = 0.8 } = {}) => {
    const n = ring.length, out = [];
    for (let i = 0; i < n; i++) {
      const f = makeFace(ring[i], ring[(i + 1) % n], ring), N = Math.max(1, Math.round(f.L / step)), ds = f.L / N, hs = [];
      for (let k = 0; k < N; k++) { const p = f.P((k + 0.5) * ds, 0, probe); let h = 0; for (const o of others) if (o.top > h && o.ring !== ring && inPoly(p[0], p[2], o.ring)) h = o.top; hs.push(h); }
      let runs = []; let k0 = 0;
      for (let k = 1; k <= N; k++) if (k === N || hs[k] !== hs[k0]) { runs.push({ s0: k0 * ds, s1: k * ds, h: hs[k0] }); k0 = k; }
      // absorb slivers (OSM noise at shared corners) into the longer neighbour
      for (let pass = 0; pass < 3 && runs.length > 1; pass++) {
        runs = runs.map((r, j) => { if (r.s1 - r.s0 >= minLen) return r; const a = runs[j - 1], b = runs[j + 1], nb = !a ? b : !b ? a : (a.s1 - a.s0 >= b.s1 - b.s0 ? a : b); return { ...r, h: nb.h }; });
        const m = []; for (const r of runs) { const l = m[m.length - 1]; if (l && l.h === r.h) l.s1 = r.s1; else m.push({ ...r }); } runs = m;
      }
      out.push({ f, i, runs });
    }
    return out;
  };
  // centres of n equal bays of width ~period that fit s0..s1 (margin kept clear at both ends)
  K.bays = (s0, s1, period, margin = 0, round = Math.floor) => { const L = s1 - s0 - 2 * margin, n = Math.max(0, round(L / period)); if (!n) return []; const w = L / n; return Array.from({ length: n }, (_, i) => s0 + margin + w * (i + 0.5)); };
  // wall with punched windows: wins [[s0,y0,s1,y1]...], window opts passed through to K.window
  K.punch = (buf, f, s0, s1, y0, y1, wins, { bands = [], o = 0, win = {} } = {}) => {
    K.wall(buf, f, s0, s1, y0, y1, wins, { bands, o });
    for (const w of wins) K.window(f, w[0], w[1], w[2], w[3], { rev: buf, ...win, ...(w[4] || {}) });
  };
  // cylinder-ish hipped cap over a convex ring: from ring at y0 up to the ring scaled by k about its centroid at y1
  K.hip = (buf, ring, y0, y1, k, { ku = 1 / 0.9, flat = null } = {}) => {
    const c = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]), inner = ring.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], pi = inner[i], qi = inner[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), sl = Math.hypot(Math.hypot(pi[0] - p[0], pi[1] - p[1]), y1 - y0);
      buf.q([p[0], y0, p[1]], [q[0], y0, q[1]], [qi[0], y1, qi[1]], [pi[0], y1, pi[1]], 1, 1, [[0, 0], [L * ku, 0], [L * ku * (0.5 + k / 2), sl / 2], [L * ku * (0.5 - k / 2), sl / 2]]); });
    if (flat) fillPoly(flat, inner, y1, 0.3);
    return inner;
  };

  // ---- signage: raised letters from a shared atlas (each text one 64 px row of a 2048 x 1024 canvas)
  const signs = []; let signMat = null;
  K.sign = (f, sc, y, text, h, { o = 0.04, color = '#d8d4c8', font = 'Georgia, "Times New Roman", serif', weight = '', spacing = 0.18, align = 'c', mat = 'raised' } = {}) => {
    const row = signs.length; if (row >= 16) return;
    const cv = document.createElement('canvas').getContext('2d'); const px = 52; cv.font = `${weight} ${px}px ${font}`;
    const chars = [...text], cw = chars.map((ch) => cv.measureText(ch).width), wpx = cw.reduce((a, b) => a + b, 0) + spacing * px * (chars.length - 1);
    const sw = Math.min(2040, wpx) / 2048;
    signs.push({ text, chars, cw, px, font: cv.font, color, spacing, wpx, mat });
    const W = h * (wpx / (px * 0.74)), s0 = align === 'c' ? sc - W / 2 : align === 'l' ? sc : sc - W, s1 = s0 + W;
    const v0 = 1 - (row + 1) / 16, v1 = 1 - row / 16; // canvas y is flipped vs uv v
    const hh = h / 0.74; // full row height in metres (cap height ~ 0.74 of the row)
    // s runs to the viewer's right only when u x n > 0; otherwise mirror the uvs so the text reads correctly
    const rightward = f.u[0] * f.n[1] - f.u[1] * f.n[0] > 0, ua = rightward ? 0.002 : sw, ub = rightward ? sw : 0.002;
    K._signQ.push([f, s0, s1, y - hh * 0.13, y + hh * 0.87, o, [[ua, v0], [ub, v0], [ub, v1], [ua, v1]]]);
    return [s0, s1];
  };
  K._signQ = [];
  const paintSigns = () => {
    if (!signs.length) return;
    const t = canvasTex(2048, 1024, (g) => {
      g.clearRect(0, 0, 2048, 1024);
      signs.forEach((s, r) => {
        g.font = s.font; g.textBaseline = 'alphabetic'; let x = 4; const by = r * 64 + 52;
        s.chars.forEach((ch, i) => {
          g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(ch, x + 2, by + 2); // shadow cast on the wall
          g.fillStyle = s.color; g.fillText(ch, x, by);
          g.fillStyle = 'rgba(255,255,255,.25)'; g.fillText(ch, x - 1, by - 1); g.fillStyle = s.color; g.fillText(ch, x, by);
          x += s.cw[i] + s.spacing * s.px;
        });
      });
    }, { repeat: false });
    signMat = std({ map: t, transparent: true, alphaTest: 0.35, roughness: 0.4, metalness: 0.15, ...POFF });
    const sb = new CBuf(signMat);
    for (const [f, s0, s1, y0, y1, o, uv] of K._signQ) sb.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, uv);
    B._sign = sb;
  };

  // ---------------------------------------------------------------- site kit
  K.lawn = (ring, y = 0.012) => fillPoly(B.lawn, ring, y, 0.25);
  K.pave = (ring, buf = B.conc, y = 0.03, s = buf === B.pav ? 1 / 2.4 : 0.33) => fillPoly(buf, ring, y, s);
  K.walk = (pts, w = 2.4, buf = B.conc, y = 0.035) => ribbon(buf, pts, w, y, 0.33);
  K.bed = (pts, w, y = 0.03) => ribbon(B.mulch, pts, w, y, 0.3);
  K.shrubRow = (pts, w, dens = 0.7, rMax = 0.45) => {
    for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
      for (let t = 0.3; t < L; t += dens * (0.7 + R() * 0.6)) { const off = (R() - 0.5) * Math.max(0, w - 0.8), x = x0 + ((x1 - x0) * t) / L + nx * off, z = z0 + ((z1 - z0) * t) / L + nz * off, r = 0.3 + R() * rMax; blob(R() < 0.6 ? B.shrub : B.shrub2, [x, r * 0.6, z], r, r * 0.75, r, R); } }
  };
  // hedge: continuous clipped box hedge along a polyline
  K.hedge = (pts, w = 1.0, h = 1.0) => { for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); rBox(B.shrub, (x0 + x1) / 2, (z0 + z1) / 2, L / 2, w / 2, -Math.atan2(z1 - z0, x1 - x0), 0, h, 1); for (let t = 0.5; t < L; t += 1.1) { const x = x0 + ((x1 - x0) * t) / L, z = z0 + ((z1 - z0) * t) / L; blob(B.shrub, [x, h - 0.05, z], w * 0.55, 0.25, w * 0.55, R); } } };
  // Purdue campus post lamp: black fluted pole, acorn/lantern head (Earhart plaza photo)
  K.lamp = (x, z, h = 3.9) => { vCyl(B.black, x, z, 0.14, 0, 0.5, 10, undefined, 0.09); vCyl(B.black, x, z, 0.06, 0.5, h, 8); vCyl(B.black, x, z, 0.14, h, h + 0.1, 8); vCyl(B.lamp, x, z, 0.15, h + 0.1, h + 0.62, 8, undefined, 0.17); vCyl(B.black, x, z, 0.2, h + 0.62, h + 0.72, 8, undefined, 0.05); vCyl(B.black, x, z, 0.03, h + 0.72, h + 0.85, 4); };
  // parking-lot pole light (shoebox head)
  K.pole = (x, z, h = 9, yaw = 0, heads = 1) => { vCyl(B.pre, x, z, 0.3, 0, 0.7, 10); vCyl(B.steel, x, z, 0.08, 0.7, h, 8); for (let k = 0; k < heads; k++) { const a = yaw + k * Math.PI, c = Math.cos(a), s = Math.sin(a); tube(B.steel, [x, h - 0.1, z], [x + c * 0.9, h - 0.1, z - s * 0.9], 0.04, 6); rBox(B.dark, x + c * 1.2, z - s * 1.2, 0.4, 0.25, a, h - 0.25, h - 0.05, 1); rBox(B.lamp, x + c * 1.2, z - s * 1.2, 0.35, 0.2, a, h - 0.27, h - 0.25, 1); } };
  K.bollard = (x, z, h = 0.9, mat = B.pre) => { vCyl(mat, x, z, 0.16, 0, h, 10); vCyl(mat, x, z, 0.12, h, h + 0.06, 10, undefined, 0.04); };
  K.bench = (x, z, yaw, L = 1.8) => { rBox(B.wood, x, z, L / 2, 0.22, yaw, 0.42, 0.47, 1); const c = Math.cos(yaw), s = Math.sin(yaw); rBox(B.wood, x + s * 0.24, z + c * 0.24, L / 2, 0.03, yaw, 0.5, 0.85, 1); for (const k of [-0.4, 0.4]) rBox(B.black, x + c * k * L, z - s * k * L, 0.04, 0.25, yaw, 0, 0.47, 1); };
  K.trash = (x, z) => { vCyl(B.black, x, z, 0.3, 0, 0.95, 10); vCyl(B.dark, x, z, 0.32, 0.95, 1.02, 10); };
  // bicycle (third-west pattern), yaw = heading
  const bikeCols = () => [B.black, B.dark, B.steel, B.car, B.frame];
  K.bike = (x, z, yaw, col) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, y) => [x + c * u, y, z + s * u];
    for (const u of [-0.52, 0.52]) for (let k = 0; k < 10; k++) { const a0 = (k / 10) * Math.PI * 2, a1 = ((k + 1) / 10) * Math.PI * 2, r = 0.34; tube(B.rubber, P(u + Math.cos(a0) * r, 0.34 + Math.sin(a0) * r), P(u + Math.cos(a1) * r, 0.34 + Math.sin(a1) * r), 0.022, 4); }
    for (const [a, b] of [[[-0.52, 0.34], [-0.05, 0.36]], [[-0.05, 0.36], [0.4, 0.78]], [[-0.05, 0.36], [-0.18, 0.84]], [[-0.18, 0.84], [0.4, 0.78]], [[0.4, 0.78], [0.52, 0.34]], [[-0.52, 0.34], [-0.18, 0.84]]]) tube(col, P(a[0], a[1]), P(b[0], b[1]), 0.022, 4);
    tube(B.black, P(0.4, 0.78), P(0.38, 0.98), 0.02, 4); const hx = [x + c * 0.38, z + s * 0.38]; tube(B.black, [hx[0] - s * 0.28, 0.98, hx[1] + c * 0.28], [hx[0] + s * 0.28, 0.98, hx[1] - c * 0.28], 0.018, 4);
    rBox(B.black, x + c * -0.2, z + s * -0.2, 0.13, 0.05, -yaw, 0.86, 0.92, 1);
  };
  // row of inverted-U racks from a to b (bikes parked perpendicular), fill = share of slots with bikes
  K.bikeRack = (a, b, fill = 0.6, pad = true) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = Math.max(1, Math.floor(L / 0.9)), yaw = Math.atan2(-u[0], u[1]);
    if (pad) ribbon(B.conc, [[a[0] - u[0] * 0.5, a[1] - u[1] * 0.5], [b[0] + u[0] * 0.5, b[1] + u[1] * 0.5]], 2.4, 0.04, 0.33);
    const cols = bikeCols();
    for (let i = 0; i <= n; i++) { const x = a[0] + u[0] * i * (L / n), z = a[1] + u[1] * i * (L / n);
      const p0 = [x - u[1] * 0.35, 0, z + u[0] * 0.35], p1 = [x + u[1] * 0.35, 0, z - u[0] * 0.35];
      tube(B.steel, p0, [p0[0], 0.8, p0[2]], 0.025, 6); tube(B.steel, p1, [p1[0], 0.8, p1[2]], 0.025, 6); tube(B.steel, [p0[0], 0.8, p0[2]], [p1[0], 0.8, p1[2]], 0.025, 6);
      if (i < n && R() < fill) K.bike(x + u[0] * 0.45, z + u[1] * 0.45, yaw + (R() < 0.5 ? Math.PI : 0) + (R() - 0.5) * 0.08, cols[R() * cols.length | 0]); }
  };
  // sand volleyball court (16 x 8 m playing area + 3 m run-off), centre, yaw (long axis along +x when 0)
  K.volley = (cx, cz, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [cx + c * u + s * v, cz - s * u + c * v];
    fillPoly(B.sand, [P(-11, -7), P(11, -7), P(11, 7), P(-11, 7)], 0.05, 0.3);
    for (const [u0, v0, u1, v1] of [[-8, -4, 8, -4], [8, -4, 8, 4], [8, 4, -8, 4], [-8, 4, -8, -4]]) ribbon(B.paint, [P(u0, v0), P(u1, v1)], 0.05, 0.06, 1);
    for (const v of [-4.6, 4.6]) { const p = P(0, v); vCyl(B.steel, p[0], p[1], 0.05, 0, 2.6, 8); }
    const a = P(0, -4.6), b = P(0, 4.6); B.black.col = [1, 1, 1];
    for (const y of [2.43, 1.43]) tube(B.car, [a[0], y, a[1]], [b[0], y, b[1]], 0.02, 4);
    for (let k = 0; k <= 18; k++) { const p = P(0, -4.5 + k * 0.5); tube(B.black, [p[0], 1.45, p[1]], [p[0], 2.42, p[1]], 0.006, 3); }
    for (let k = 0; k < 4; k++) { const y = 1.6 + k * 0.22; tube(B.black, [a[0], y, a[1]], [b[0], y, b[1]], 0.006, 3); }
    // timber edge
    const e = [P(-11, -7), P(11, -7), P(11, 7), P(-11, 7)]; for (let i = 0; i < 4; i++) { const p = e[i], q = e[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]); rBox(B.wood, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, L / 2, 0.08, -Math.atan2(q[1] - p[1], q[0] - p[0]), 0, 0.2, 1); }
  };
  // half or full basketball court on asphalt (full 28 x 15 m), centre, yaw (long axis +x)
  K.hoops = (cx, cz, yaw, full = true) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [cx + c * u + s * v, cz - s * u + c * v], hl = full ? 15.5 : 8.5, ho = full ? 0 : 7;
    fillPoly(B.asph, [P(-hl + ho, -9), P(hl + ho, -9), P(hl + ho, 9), P(-hl + ho, 9)], 0.04, 0.25);
    const L = (pts) => ribbon(B.paint, pts.map(([u, v]) => P(u, v)), 0.06, 0.05, 1);
    const umin = full ? -14 : 0;
    L([[umin, -7.5], [14, -7.5], [14, 7.5], [umin, 7.5]]); if (full) { L([[-14, 7.5], [-14, -7.5]]); L([[0, -7.5], [0, 7.5]]); }
    for (const sd of full ? [-1, 1] : [1]) {
      const bx = sd * 14; L([[bx, -2.45], [bx - sd * 5.8, -2.45], [bx - sd * 5.8, 2.45], [bx, 2.45]]);
      const arc = []; for (let k = 0; k <= 20; k++) { const a = -Math.PI / 2 + (k / 20) * Math.PI; arc.push([bx - sd * (1.6 + Math.cos(a) * 6.75), Math.sin(a) * 6.75]); } L(arc);
      const pole = P(bx + sd * 1.0, 0); vCyl(B.steel, pole[0], pole[1], 0.1, 0, 3.4, 10);
      const arm = P(bx - sd * 0.1, 0); tube(B.steel, [pole[0], 3.2, pole[1]], [arm[0], 3.2, arm[1]], 0.06, 6);
      const bb = P(bx - sd * 0.15, 0); rBox(B.car, bb[0], bb[1], 0.03, 0.9, yaw, 2.9, 3.95, 1);
      const rim = P(bx - sd * 0.5, 0); for (let k = 0; k < 10; k++) { const a0 = (k / 10) * 6.283, a1 = ((k + 1) / 10) * 6.283; tube(B.black, [rim[0] + Math.cos(a0) * 0.23, 3.05, rim[1] + Math.sin(a0) * 0.23], [rim[0] + Math.cos(a1) * 0.23, 3.05, rim[1] + Math.sin(a1) * 0.23], 0.012, 3); }
    }
    if (full) L([[-1.8, 0], [1.8, 0]].map(([u]) => [u, 0]).slice(0, 0).concat(Array.from({ length: 17 }, (_, k) => [Math.cos((k / 16) * 6.283) * 1.8, Math.sin((k / 16) * 6.283) * 1.8])));
  };
  // parking row: stalls along a->b (each 2.7 m wide, dep m deep, on the left of a->b), with stripes, wheel stops, cars
  const carCols = [[0.85, 0.85, 0.86], [0.12, 0.12, 0.13], [0.55, 0.57, 0.6], [0.5, 0.06, 0.06], [0.15, 0.2, 0.35], [0.9, 0.9, 0.88], [0.3, 0.32, 0.33]];
  K.stalls = (a, b, dep = 5.5, fill = 0.7, { stops = true, w = 2.7 } = {}) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], N = Math.floor(L / w);
    for (let i = 0; i <= N; i++) { const p = [a[0] + u[0] * i * w, a[1] + u[1] * i * w]; ribbon(B.paint, [p, [p[0] + n[0] * dep, p[1] + n[1] * dep]], 0.1, 0.05, 1); }
    for (let i = 0; i < N; i++) { const c = [a[0] + u[0] * (i + 0.5) * w + n[0] * dep * 0.5, a[1] + u[1] * (i + 0.5) * w + n[1] * dep * 0.5], yaw = Math.atan2(-n[0], -n[1]) - Math.PI / 2;
      if (stops) { const p = [c[0] + n[0] * (dep * 0.5 - 0.6), c[1] + n[1] * (dep * 0.5 - 0.6)]; rBox(B.pre, p[0], p[1], 0.9, 0.1, Math.atan2(u[1], u[0]) * -1, 0, 0.13, 1); }
      if (R() < fill) K.car(c[0] + n[0] * 0.2, c[1] + n[1] * 0.2, Math.atan2(n[1], n[0]), carCols[R() * carCols.length | 0]); }
  };
  // simple low-poly car (4.6 x 1.8 m): body, glasshouse, wheels; heading angle h (radians, direction of +x of the car in world xz)
  K.car = (x, z, h, col) => {
    const c = Math.cos(h), s = Math.sin(h), P = (u, v) => [x + c * u - s * v, z + s * u + c * v];
    const box = (buf, u0, u1, v0, v1, y0, y1, cl) => xBox(buf, [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], y0, y1, 1, cl);
    box(B.car, -2.3, 2.3, -0.88, 0.88, 0.3, 0.85, col);
    // glasshouse: tapered prism
    const g0 = [P(-1.25, -0.8), P(0.85, -0.8), P(0.85, 0.8), P(-1.25, 0.8)], g1 = [P(-0.95, -0.68), P(0.3, -0.68), P(0.3, 0.68), P(-0.95, 0.68)];
    for (let i = 0; i < 4; i++) { const a0 = g0[i], b0 = g0[(i + 1) % 4], a1 = g1[i], b1 = g1[(i + 1) % 4]; B.glass.q([a0[0], 0.85, a0[1]], [b0[0], 0.85, b0[1]], [b1[0], 1.38, b1[1]], [a1[0], 1.38, a1[1]], 1, 1, [[0.76, 0.02], [0.99, 0.02], [0.99, 0.2], [0.76, 0.2]]); }
    B.car.q([g1[0][0], 1.38, g1[0][1]], [g1[1][0], 1.38, g1[1][1]], [g1[2][0], 1.38, g1[2][1]], [g1[3][0], 1.38, g1[3][1]], 1, 1, undefined, col);
    for (const [u, v] of [[-1.45, -0.8], [1.45, -0.8], [-1.45, 0.8], [1.45, 0.8]]) { const p = P(u, v), q = P(u, v * 1.12); tube(B.rubber, [p[0], 0.33, p[1]], [q[0], 0.33, q[1]], 0.33, 10, true); }
    box(B.lamp, 2.28, 2.31, -0.75, -0.45, 0.62, 0.72); box(B.lamp, 2.28, 2.31, 0.45, 0.75, 0.62, 0.72);
    box(B.dark, -2.31, -2.28, -0.8, 0.8, 0.6, 0.75, [1.6, 0.3, 0.3]);
  };
  // curb (0.15 m) along a polyline
  K.curb = (pts, h = 0.15) => { for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); rBox(B.pre, (x0 + x1) / 2, (z0 + z1) / 2, L / 2, 0.08, -Math.atan2(z1 - z0, x1 - x0), 0, h, 1); } };
  // low wall (brick body + concrete cap) along a polyline, e.g. curved planter walls
  K.lowWall = (pts, h = 0.75, t = 0.35, body = B.brick, cap = B.pre) => { for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), yaw = -Math.atan2(z1 - z0, x1 - x0); rBox(body, (x0 + x1) / 2, (z0 + z1) / 2, L / 2 + 0.02, t / 2, yaw, 0, h, kOf(body)[0]); rBox(cap, (x0 + x1) / 2, (z0 + z1) / 2, L / 2 + 0.05, t / 2 + 0.05, yaw, h, h + 0.1, 1); } };
  // annulus of concentric paver courses round (cx, cz) from r0 to r1 at height y (uv: radial courses, arc-length units)
  K.ringPlaza = (cx, cz, r0, r1, y, n = 48, buf = B.cpav) => {
    const P = (r, a) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    for (let r = r0; r < r1 - 1e-3; r += 0.8) {
      const ra = r, rb = Math.min(r1, r + 0.8), ub = (rb - ra) / 0.8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, va = (a * ra) / 1.2, vb = (b * ra) / 1.2, wa = (a * rb) / 1.2, wb = (b * rb) / 1.2;
        buf.q(P(ra, a), P(ra, b), P(rb, b), P(rb, a), 1, 1, [[0, va], [0, vb], [ub, wb], [ub, wa]]);
      }
    }
  };
  K.arc = (cx, cz, r, a0, a1, n = 16) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + ((a1 - a0) * k) / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
  // loading dock on a face: apron, n overhead doors (3 m wide x 3.2 m) with bumpers, one man door, dock lights
  K.dock = (f, s0, n, { dw = 3.0, gap = 1.2, deck = 1.2, wallBuf = B.brick } = {}) => {
    for (let i = 0; i < n; i++) { const a = s0 + i * (dw + gap), b = a + dw;
      fq(B.metal, f, a, deck, b, deck + 3.0, -0.12, 1 / 0.9, 1 / 0.6); K.reveals(B.dark, f, a, deck, b, deck + 3.0, 0.12);
      for (let k = 1; k < 10; k++) fq(B.steel, f, a, deck + k * 0.3, b, deck + k * 0.3 + 0.03, -0.1);
      for (const s of [a - 0.25, b + 0.05]) fBox(B.rubber, f, s, s + 0.2, 0, 0.12, deck - 0.6, deck + 0.15, 1);
      fBox(B.yellow ?? B.paint, f, a - 0.4, a - 0.25, 0, 0.05, 0, deck, 1);
      fBox(B.lamp, f, b + 0.3, b + 0.5, 0, 0.3, deck + 3.3, deck + 3.45, 1); }
    fBox(B.pre, f, s0 - 1, s0 + n * (dw + gap), 0, 1.0, -0.2, deck, 1 / 2); // dock deck edge
  };
  K.dumpster = (x, z, yaw, col = [0.2, 0.32, 0.22]) => { rBox(B.car, x, z, 1.0, 0.85, yaw, 0.15, 1.3, 1, col); rBox(B.dark, x, z, 1.02, 0.88, yaw, 1.3, 1.38, 1); for (const k of [-0.8, 0.8]) { const c = Math.cos(yaw), s = Math.sin(yaw); vCyl(B.rubber, x + c * k, z - s * k, 0.08, 0, 0.15, 6); } };
  // shared walk-mode trees with dorm-lawn overrides (mature shade trees: clear grey trunks, broad branchy crowns); the
  // positions are kept so lawns can darken a soft shade patch under each crown
  K._treePts = [];
  K.trees = (list, scale = [0.75, 0.3]) => {
    const tl = list.map(([x, z, sp, sc]) => ({ x, z, sp, scale: sc ?? scale[0] + R() * scale[1] }));
    for (const t of tl) K._treePts.push([t.x, t.z, 6.2 * t.scale]);
    return buildWalkTrees({ species: TREE_SP, trees: tl });
  };
  // lawn with per-vertex colour (two octaves of mottling, a few drier straw patches) and soft shade under the tree crowns,
  // clipped per grid cell so the colour varies inside the polygon; bounded by the OSM grass areas (walk edges), so no seams
  K.lawnPoly = (ring, { y = 0.015, cell = 2.5, shade = K._treePts } = {}) => {
    const b = B.lawn, xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    const sh = shade.filter(([x, z, r]) => x > Math.min(...xs) - r * 1.5 && x < Math.max(...xs) + r * 1.5 && z > Math.min(...zs) - r * 1.5 && z < Math.max(...zs) + r * 1.5);
    const col = (x, z) => {
      const n1 = vnoise(x / 11, z / 11), n2 = vnoise(x / 3.7 + 50, z / 3.7 - 20), dry = Math.max(0, vnoise(x / 19 + 9, z / 19 + 3) - 0.62) * 2.4;
      let v = 0.8 + 0.3 * n1 + 0.13 * n2;
      for (const [tx, tz, r] of sh) { const d = Math.hypot(x - tx - r * 0.18, z - tz - r * 0.12); if (d < r) v *= 1 - 0.34 * (1 - smooth(r * 0.3, r, d)); }
      return [v * (1 + 0.28 * dry), v * (1 + 0.05 * dry), v * (1 - 0.35 * dry)];
    };
    const x0 = Math.floor(Math.min(...xs) / cell) * cell, z0 = Math.floor(Math.min(...zs) / cell) * cell;
    for (let cx = x0; cx < Math.max(...xs); cx += cell) for (let cz = z0; cz < Math.max(...zs); cz += cell) {
      const poly = clipRect(ring, cx, cz, cx + cell, cz + cell); if (poly.length < 3) continue;
      const ix = ShapeUtils.triangulateShape(poly.map(([x, z]) => new Vector2(x, z)), []);
      for (const [i, j, k] of ix) {
        let A = poly[i], Bv = poly[j], Cv = poly[k];
        if ((Bv[1] - A[1]) * (Cv[0] - A[0]) - (Bv[0] - A[0]) * (Cv[1] - A[1]) <= 0) [Bv, Cv] = [Cv, Bv];
        for (const [x, z] of [A, Bv, Cv]) { b.p.push(x, y, z); b.n.push(0, 1, 0); b.uv.push(x * 0.25, z * 0.25); b.c.push(...col(x, z)); }
        b.tris++;
      }
    }
  };

  // ---------------------------------------------------------------- far LOD helpers
  // far skin quad on a face: tile spec -> canvas material; one tile = bay x floor
  K.farFace = (key, spec, f, s0, s1, y0, y1, bay, fh, o = 0) => { const buf = farMat(key, std({ map: farTile(key, spec), roughness: 0.9 })); fq(buf, f, s0, y0, s1, y1, o, 1 / bay, 1 / fh, y0); };
  K.farRoof = (ring, y) => fillPoly(farMat('roof', M.roof), ring, y, 0.3);
  K.farPrism = (key, spec, ring, y0, y1, bay, fh) => { const n = ring.length; for (let i = 0; i < n; i++) { const f = makeFace(ring[i], ring[(i + 1) % n], ring); K.farFace(key, spec, f, 0, f.L, y0, y1, bay, fh); } K.farRoof(ring, y1); };

  // ---------------------------------------------------------------- assemble
  // terrain: one baseY from `shared` (same rectangle for neighbouring modules so their grounds meet), pad flattened to it;
  // solids [{poly, top}] in module heights -> world topY (terrainAware contract)
  K.base = (G, shared) => { const T = G?.terrain || null; return T ? T.footprintBaseY(shared) : 0; };
  K.finish = ({ id, G = {}, baseY = 0, pad = null, C: Cc, FAR = 260, trees = null, solids = [], clear, view, replaces = [], footprints = [], extra = {} }) => {
    paintSigns();
    const T = G.terrain || null;
    if (T && T.flattenPoly && pad) T.flattenPoly(pad, baseY, 5);
    const near = new Group(), far = new Group();
    const qq = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, hide = (qq?.get('hide') || '').split(','); // debug: ?hide=glass,brick
    for (const [k, b] of Object.entries(B)) if (b.p.length && !hide.includes(k)) near.add(b.mesh());
    for (const b of Object.values(F)) if (b.p.length) { const m = b.mesh(); m.castShadow = false; far.add(m); }
    far.visible = false;
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
    const group = new Group(); group.name = id; group.position.y = baseY;
    const pump = lodPump(near, far, Cc, forceFar ? -1e9 : FAR, (camera) => { trees?.update?.(camera); });
    group.add(near, far, pump); if (trees) { trees.name = id + '_trees'; group.add(trees); }
    const tris = sumTris(B), trisFar = sumTris(F);
    const sol = solids.map((s) => ({ poly: s.poly, topY: baseY + s.top, surface: s.surface || 'concrete' }));
    return { id, group, solids: sol, clear, view, replaces, footprints, terrainAware: true, update() {}, stats: { tris, trisFar, draws: near.children.length, drawsFar: far.children.length, baseY, centre: Cc, ...extra } };
  };
  return K;
}

// offset a closed ring inward by d (mitred), using each edge's outward normal (third-west)
export function inset(ring, d) {
  const n = ring.length, F = ring.map((a, i) => makeFace(a, ring[(i + 1) % n], ring));
  return ring.map((_, i) => {
    const f0 = F[(i - 1 + n) % n], f1 = F[i];
    const p0 = [f0.A[0] - f0.n[0] * d, f0.A[1] - f0.n[1] * d], p1 = [f1.A[0] - f1.n[0] * d, f1.A[1] - f1.n[1] * d];
    const den = f0.u[0] * f1.u[1] - f0.u[1] * f1.u[0]; if (Math.abs(den) < 1e-6) return p1;
    const t = ((p1[0] - p0[0]) * f1.u[1] - (p1[1] - p0[1]) * f1.u[0]) / den;
    return [p0[0] + f0.u[0] * t, p0[1] + f0.u[1] * t];
  });
}
// polygon area-weighted helpers
export const ringBox = (r) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))];
// drop near-duplicate and collinear vertices (OSM rings carry entrance nodes on straight edges)
export function simplify(ring, eps = 0.25) {
  let r = ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
  let changed = true;
  while (changed && r.length > 3) { changed = false;
    for (let i = 0; i < r.length; i++) { const a = r[(i - 1 + r.length) % r.length], b = r[i], c = r[(i + 1) % r.length];
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, d = Math.abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / L;
      if (d < eps) { r.splice(i, 1); changed = true; break; } } }
  return r;
}
export const SHARED_HILL = [[-1142, -4.5], [-995, -4.5], [-995, 186], [-1142, 186]];
