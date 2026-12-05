// alt/dorms-north coverage kit: turns OSM footprints (the zone colliders, copied into ../data/alt-dorms-north-cover.json) into
// decent exteriors from a short per-building spec, so the State Street / Chauncey / north-edge rows can be covered quickly.
// Lives in lib/ so the hotspot glob does not register it. Area modules call coverModule({ ID, view, specs }) and re-export lod / build.
//
// spec (all optional except id):
//   { id: 'way/…', name, ring (override footprint), parts: [{ ring | rect:[x0,z0,x1,z1], …spec overrides }],
//     wall: material key (brickRed, brickBrown, brickDark, brickBuff, brickOrange, panelGrey, panelTan, stucco, siding, sidingGrey, sidingTan, conc, stone),
//     alt: { mat, maxL } (faces shorter than maxL use mat: projecting bays), g (ground storey m), storey, floors, ph (parapet), top (override height),
//     roof: 'flat' | 'hip' | 'gable' | 'hipish' | 'none', roofMat: shingle | tile | metalRoof | slate, pitch (rise / run), ov (eave overhang),
//     win: { w, h, bay, sill, edge, cols, rows: [fractions], frame: 'frame'|'white'|'bronze', lintel, sillBand, gh, gsill, gw },
//     faces: (f, i, b) => style  — 'punch' (default), 'shop' (storefront ground floor), 'pierbay', 'curtain', 'blank',
//     base (stone base band height), belts: [y…], cornice: true | { h, o }, quoins, crenel, entries: [{ dir:'N'|'S'|'E'|'W', at, w, h, canopy, kind }],
//     plant: roof-plant boxes on flat roofs (default true), extra: (ctx) => {} (building-specific features, local floor coordinates) }
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { buildWalkTrees } from '../../env/trees.js';
import { std, fillPoly } from './common.js';
import { kit, pbr, farTex, FORCE_FAR } from './g5-farwest-kit.js';
import { siteMats, membraneMat, brickTex, terrainOf, drapeRibbon, drapePoly, campusLamp, car, carPaint, shrubLine, canvasTex, rng } from './alt-dorms-north-kit.js';
import DATA from '../data/alt-dorms-north-cover.json';
// hardscape cells per module (tools/alt-dorms-north-pave.py): r [[x0, z0, x1, z1, 0 concrete | 1 asphalt]], lamps, trees
import PAVE from '../data/alt-dorms-north-pave.json';

export { DATA };
// ---------- plan helpers ----------
export const area2 = (r) => r.reduce((a, q, i) => { const n = r[(i + 1) % r.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0) / 2;
export function simp(poly, tol = 0.1) {
  const r = poly.slice();
  for (let k = 0; k < 60 && r.length > 3; k++) {
    let hit = -1;
    for (let i = 0; i < r.length; i++) {
      const a = r[(i - 1 + r.length) % r.length], b = r[i], c = r[(i + 1) % r.length];
      const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
      if (lu < 0.4 || lv < 0.4 || (Math.abs(u[0] * v[1] - u[1] * v[0]) / (lu * lv) < tol && u[0] * v[0] + u[1] * v[1] > 0)) { hit = i; break; }
    }
    if (hit < 0) break; r.splice(hit, 1);
  }
  return r;
}
export function orient(poly) {
  let best = 0, d = [1, 0];
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; } }
  const n = [-d[1], d[0]]; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of poly) { const u = x * d[0] + z * d[1], v = x * n[0] + z * n[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, c = [d[0] * cu + n[0] * cv, d[1] * cu + n[1] * cv];
  const P = (u, v) => [c[0] + d[0] * u + n[0] * v, c[1] + d[1] * u + n[1] * v];
  return { c, d, n, hl: (u1 - u0) / 2, hw: (v1 - v0) / 2, P };
}
export const rectOf = (o, hl = o.hl, hw = o.hw) => [o.P(-hl, -hw), o.P(hl, -hw), o.P(hl, hw), o.P(-hl, hw)];
export const rectRing = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export function outRing(ring, d) {
  const sg = area2(ring) > 0 ? 1 : -1, n = ring.length;
  return ring.map((c, i) => {
    const p = ring[(i - 1 + n) % n], q = ring[(i + 1) % n];
    const d0 = [c[0] - p[0], c[1] - p[1]], d1 = [q[0] - c[0], q[1] - c[1]], l0 = Math.hypot(...d0), l1 = Math.hypot(...d1);
    const n0 = [d0[1] / l0 * sg, -d0[0] / l0 * sg], n1 = [d1[1] / l1 * sg, -d1[0] / l1 * sg];
    const m = [n0[0] + n1[0], n0[1] + n1[1]], lm = Math.hypot(...m) || 1, mm = [m[0] / lm, m[1] / lm], k = 1 / Math.max(0.35, mm[0] * n0[0] + mm[1] * n0[1]);
    return [c[0] + mm[0] * d * k, c[1] + mm[1] * d * k];
  });
}
const bboxOf = (p) => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of p) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } return [x0, z0, x1, z1]; };
const absA = (r) => Math.abs(area2(r));
const DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

// ---------- textures ----------
const TX = {};
const shingleTex = () => (TX.shingle ??= canvasTex(256, 256, (g, w, h) => {
  const R = rng(57); g.fillStyle = '#3c3e41'; g.fillRect(0, 0, w, h);
  const rows = 14, tab = w / 6, rh = h / rows;
  for (let r = 0; r < rows; r++) for (let c = -1; c < 7; c++) { const v = 52 + R() * 26, x = c * tab + (r % 2 ? tab / 2 : 0); g.fillStyle = `rgb(${v | 0},${(v + 2) | 0},${(v + 5) | 0})`; g.fillRect(x + 1, r * rh + 1, tab - 2, rh - 1); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, r * rh + rh - 2, tab, 2); }
}));
const tileTex = () => (TX.tile ??= canvasTex(256, 256, (g, w, h) => { // clay barrel tile: 2 x 2 m per tile (uv 0.5), 9 columns, 6 courses
  const R = rng(91); g.fillStyle = '#7a3a22'; g.fillRect(0, 0, w, h);
  const cols = 9, rows = 6, cw = w / cols, rh = h / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = c * cw, y = r * rh, k = 0.85 + R() * 0.3, gr = g.createLinearGradient(x, 0, x + cw, 0);
    gr.addColorStop(0, `rgb(${120 * k | 0},${52 * k | 0},${32 * k | 0})`); gr.addColorStop(0.5, `rgb(${178 * k | 0},${86 * k | 0},${52 * k | 0})`); gr.addColorStop(1, `rgb(${110 * k | 0},${48 * k | 0},${30 * k | 0})`);
    g.fillStyle = gr; g.fillRect(x + 1, y, cw - 2, rh - 3); g.fillStyle = 'rgba(30,10,5,.45)'; g.fillRect(x, y + rh - 4, cw, 4);
  }
}));
const seamTex = () => (TX.seam ??= canvasTex(128, 128, (g, w, h) => { // standing seam metal, seams every 0.5 m (uv 0.5 -> 4 per tile)
  g.fillStyle = '#7d8286'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(i * w / 4, 0, 2, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(i * w / 4 + 2, 0, 2, h); }
}));
const sidingTex = () => (TX.siding ??= canvasTex(128, 256, (g, w, h) => { // lap siding, 0.2 m exposure, tile 1 x 2 m (su 1, sv 0.5)
  const R = rng(17); g.fillStyle = '#ebe8e0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i++) { const y = (i * h) / 10; g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, y + h / 10 - 3, w, 3); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, y, w, 2); }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.04})`; g.fillRect(R() * w, R() * h, 6, 1); }
}));
const panelTex = () => (TX.panel ??= canvasTex(256, 256, (g, w, h) => { // fibre-cement rainscreen panels 1.2 x 0.6 m, tile 2.4 x 2.4 (su sv 1/2.4)
  g.fillStyle = '#e0e0e0'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.35)';
  for (let i = 0; i < 4; i++) g.fillRect(0, (i * h) / 4, w, 2); for (let i = 0; i < 2; i++) g.fillRect((i * w) / 2, 0, 2, h);
}));

// brick variants: [base rgb, mortar, colour multiplier]
const BRICKS = {
  brickRed: [[164, 78, 58], '#bdb2a4', [1.3, 1.12, 1.05]], // Purdue red-brown
  brickBrown: [[128, 62, 48], '#b3a898', [1.3, 1.12, 1.05]], // darker 1930s red-brown (City Hall)
  brickDark: [[104, 58, 48], '#a59a8c', [1.3, 1.15, 1.08]],
  brickOrange: [[176, 98, 66], '#c4b9aa', [1.25, 1.1, 1.0]],
  brickBuff: [[206, 176, 136], '#d6ccbc', [1.15, 1.1, 1.05]],
  brickTan: [[178, 142, 108], '#cfc3b0', [1.2, 1.1, 1.05]],
};
export const SB = [1 / 2.4, 1 / 1.62];
// shared spec for brick fraternity / sorority houses and large brick houses (hip roof, white sash windows, classical porch on the street side)
export const FRAT = { wall: 'brickRed', roof: 'hip', roofMat: 'shingle', g: 3.6, storey: 3.1, ov: 0.5, rise: 3.2, base: 0.6, solidParts: true,
  win: { w: 1.0, h: 1.7, bay: 2.9, sill: 0.85, frame: 'white', cols: 2, rows: [0.5], lintel: true, edge: 1.2 },
  entries: [{ dir: 'road', w: 1.8, h: 2.5, kind: 'door', leaf: 'door', surround: 'whiteFrame', portico: {} }] };
// Greek-row variants built on FRAT (FRAT itself is unchanged; world borrows its proportions):
//   FRAT_COLONIAL: two-storey white columned portico with a pediment, stone quoins, dark brick
//   FRAT_TUDOR: brick ground storey, cream stucco with half-timbering above, steep gables, no portico
//   FRAT_BLOCK: three-storey flat-roofed brick chapter block with a stone cornice and a flat-roofed columned porch
export const FRAT_COLONIAL = { ...FRAT, wall: 'brickBrown', quoins: true,
  entries: [{ dir: 'road', w: 1.8, h: 2.6, kind: 'door', leaf: 'door', surround: 'whiteFrame', portico: { w: 8, dep: 3.0, cols: 4 } }] };
export const FRAT_TUDOR = { ...FRAT, wall: 'stucco', roof: 'gable', timber: true, lower: { mat: 'brickBrown', h: 3.6, trim: 'stone' }, rise: 5.0, ov: 0.45, base: 0.5,
  win: { ...FRAT.win, w: 1.1, h: 1.6, bay: 2.6, cols: 3, rows: [0.6], lintel: false },
  entries: [{ dir: 'road', w: 1.6, h: 2.4, kind: 'door', leaf: 'door', surround: 'stone', canopy: false }] };
export const FRAT_BLOCK = { ...FRAT, roof: 'flat', ph: 0.9, floors: 3, cornice: { h: 0.45, o: 0.2, mat: 'stone' }, belts: [3.5],
  entries: [{ dir: 'road', w: 1.8, h: 2.6, kind: 'door', leaf: 'door', surround: 'whiteFrame', portico: { w: 6.5, dep: 2.6, cols: 4, ped: false } }] };
// near materials shared by the cover modules (one set per module; textures cached across modules)
export function coverMats() {
  const M = { ...siteMats() };
  for (const [k, [base, mortar, mul]] of Object.entries(BRICKS)) {
    TX[k] ??= brickTex({ seed: k.length * 31 + base[0], base, jit: 20, dark: 0.14, light: 0.07, mortar, px: 512 });
    M[k] = std({ map: TX[k], roughness: 0.88 }); M[k].color.setRGB(...mul);
  }
  const warm = { emissive: 0x2a2014, emissiveIntensity: 1 };
  Object.assign(M, {
    panelGrey: std({ map: panelTex(), color: 0x8f9192, roughness: 0.8 }),
    panelTan: std({ map: panelTex(), color: 0xb9a888, roughness: 0.8 }),
    panelWhite: std({ map: panelTex(), color: 0xd8d6d0, roughness: 0.7, ...warm }),
    stucco: std({ color: 0xd9d0bf, roughness: 0.95, ...warm }),
    siding: std({ map: sidingTex(), color: 0xf0ede6, roughness: 0.8, ...warm }),
    sidingGrey: std({ map: sidingTex(), color: 0x9aa0a4, roughness: 0.8 }),
    sidingTan: std({ map: sidingTex(), color: 0xe2ccb2, roughness: 0.8, ...warm }),
    sidingBlue: std({ map: sidingTex(), color: 0x7f93a6, roughness: 0.8 }),
    cconc: pbr('concrete034', { color: 0xd2cdc2, rough: 0.9, ns: 0.5 }),
    stone: std({ color: 0xe2d8c0, roughness: 0.85, emissive: 0x30261a, emissiveIntensity: 1 }), // flat light limestone (concrete034 reads slate-grey on thin trims)
    silver: std({ color: 0xc4c8cc, roughness: 0.35, metalness: 0.6 }),
    bronze: std({ color: 0x4a3c30, roughness: 0.45, metalness: 0.5 }),
    whiteFrame: std({ color: 0xefece4, roughness: 0.5, ...warm }),
    teal: std({ color: 0x4f8a86, roughness: 0.6 }),
    timber: std({ color: 0x3b2b20, roughness: 0.85 }),
    door: std({ color: 0x2c2e30, roughness: 0.5, metalness: 0.4 }),
    soffit: std({ color: 0xe0dbd0, roughness: 0.7 }),
    fascia: std({ color: 0xece8de, roughness: 0.5 }),
    shingle: std({ map: shingleTex(), roughness: 0.92 }),
    tile: std({ map: tileTex(), roughness: 0.85 }),
    metalRoof: std({ map: seamTex(), roughness: 0.45, metalness: 0.5 }),
    membrane: membraneMat(),
    awning: std({ color: 0x2d3a4a, roughness: 0.8 }),
    signBg: std({ color: 0x23262a, roughness: 0.6 }),
  });
  return M;
}
const FARTX = new Map();
const WALLHEX = { brickRed: '#94503d', brickBrown: '#7a4234', brickDark: '#6a4136', brickOrange: '#a1603f', brickBuff: '#c4ab86', brickTan: '#a8896a', panelGrey: '#8b8c8c', panelTan: '#b0a083', panelWhite: '#d4d2cc', stucco: '#d2c9b8', siding: '#e4e1d9', sidingGrey: '#959ba0', sidingTan: '#d4bea4', sidingBlue: '#7d90a2', conc: '#bdb8ad', cconc: '#c3beb3', stone: '#d8cfb8', beige: '#c4b08e' };
// far material for a wall + window rhythm (bay x storey tile)
function farMat(K, key, b) {
  const W = b.win, id = `far_${key}_${W.bay}_${b.storey}_${W.w}_${W.h}_${W.sill}_${W.frame}`;
  if (!FARTX.has(id)) FARTX.set(id, farTex({ wall: WALLHEX[key] ?? '#94503d', win: '#3e4954', frame: W.frame === 'white' ? '#e8e6de' : W.frame === 'bronze' ? '#4a3c30' : '#3a3d40', bay: W.bay, storey: b.storey, ww: Math.min(W.w, W.bay - 0.3), wh: Math.min(W.h, b.storey - 0.3), sill: W.sill, seed: id.length }));
  K.M[id] ??= std({ map: FARTX.get(id), roughness: 0.9 });
  return id;
}

// ---------- the builder ----------
// one coverage building into the kit buffers; local y = 0 at the ground floor (the caller lifts by the floor level)
export function makeCover(K) {
  const { B, F } = K;
  const resolve = (s, d, H) => {
    const g = s.g ?? (s.storey ?? 3.3) + 0.4, storey = s.storey ?? 3.3, ph = s.ph ?? (s.roof && s.roof !== 'flat' ? 0 : 0.9);
    const pitched = s.roof && s.roof !== 'flat' && s.roof !== 'none';
    const top = s.top ?? H;
    let floors = s.floors;
    if (!floors) { const roofH = pitched ? (s.rise ?? 2.2) : ph; floors = Math.max(1, Math.round((top - roofH - g) / storey) + 1); }
    const Hw = g + (floors - 1) * storey; // wall top (eave / roof deck)
    const win = { w: 1.3, h: 1.6, bay: 3.2, sill: 0.9, edge: 1.0, cols: 1, frame: 'frame', ...s.win };
    return { ...s, g, storey, ph, floors, Hw, top: Hw + ph, win, wall: s.wall ?? 'brickRed', pitched };
  };
  const winFrame = (W) => W.frame === 'white' ? B.whiteFrame : W.frame === 'bronze' ? B.bronze : W.frame === 'silver' ? B.silver : B.frame;
  // stone band split around holes (doors) so it does not cross openings
  const band = (buf, f, s0, s1, y0, y1, o, holes = []) => {
    const cuts = holes.filter((h) => h[1] < y1 && h[3] > y0).map((h) => [h[0], h[2]]).sort((a, b) => a[0] - b[0]);
    let s = s0; for (const [a, c] of cuts) { if (a > s + 0.05) K.blk(buf, f, s, y0, Math.min(a, s1), y1, 0, o); s = Math.max(s, c); } if (s < s1 - 0.05) K.blk(buf, f, s, y0, s1, y1, 0, o);
  };
  const doorAt = (f, e, b, gl) => { // entry: glazed double door (or arched stone portal) + canopy + stoop; returns front point
    const w = e.w ?? 2.0, h = e.h ?? Math.min(2.7, b.g - 0.4), c = e.s, P = f.P;
    K.wall(B.cconc, f, c - w / 2, 0, c + w / 2, h, [], 1, 1, -0.2);
    if (e.kind === 'glass' || !e.kind) { K.curtain(f, c - w / 2, 0, c + w / 2, h, { dep: 0.18, bay: Math.max(0.9, w / 2), rows: [h - 0.6], mw: 0.07, md: 0.08, mbuf: B[e.frame ?? 'frame'], reveal: B.cconc, blinds: 0 }); }
    else { K.quad(B[e.leaf ?? 'door'], f, c - w / 2 + 0.05, 0, c + w / 2 - 0.05, h - 0.05, -0.18); K.quad(B.whiteFrame, f, c - 0.02, 0, c + 0.02, h - 0.05, -0.17); }
    for (const sd of [-1, 1]) B.cconc.q(P(c + sd * w / 2, 0, sd < 0 ? 0 : -0.2), P(c + sd * w / 2, 0, sd < 0 ? -0.2 : 0), P(c + sd * w / 2, h, sd < 0 ? -0.2 : 0), P(c + sd * w / 2, h, sd < 0 ? 0 : -0.2), 1, 1);
    B.cconc.q(P(c - w / 2, h, 0), P(c - w / 2, h, -0.2), P(c + w / 2, h, -0.2), P(c + w / 2, h, 0), 1, 1);
    if (e.surround) { K.blk(B[e.surround], f, c - w / 2 - 0.35, 0, c - w / 2, h + 0.35, 0, 0.12); K.blk(B[e.surround], f, c + w / 2, 0, c + w / 2 + 0.35, h + 0.35, 0, 0.12); K.blk(B[e.surround], f, c - w / 2 - 0.35, h, c + w / 2 + 0.35, h + 0.45, 0, 0.14); }
    if (e.portico) { // classical porch (frat houses): white columns, entablature, pediment with a shingle roof back to the wall
      const pp = e.portico, pw = pp.w ?? 6, pd = pp.dep ?? 2.6, ph = pp.h ?? Math.min(b.Hw - 0.6, b.g + b.storey - 0.3), n = pp.cols ?? 4, wf = B.whiteFrame;
      for (let i = 0; i < n; i++) { const s = c - pw / 2 + 0.35 + ((pw - 0.7) * i) / (n - 1), q = f.P(s, 0, pd - 0.3); K.cyl(wf, q[0], q[2], 0.2, 0, ph - 0.5, 10, 0.16); K.box(wf, q[0] - 0.26, ph - 0.52, q[2] - 0.26, q[0] + 0.26, ph - 0.35, q[2] + 0.26, 1); }
      K.blk(wf, f, c - pw / 2 - 0.1, ph - 0.35, c + pw / 2 + 0.1, ph + 0.3, 0, pd);
      if (pp.ped !== false) {
        const y0 = ph + 0.3, rise = pw * 0.2, l = (o) => f.P(c - pw / 2 - 0.2, y0, o), r = (o) => f.P(c + pw / 2 + 0.2, y0, o), t = (o) => f.P(c, y0 + rise, o);
        wf.tri(l(pd + 0.05), r(pd + 0.05), t(pd + 0.05), [0, 0], [1, 0], [0.5, 0.5]);
        const up = (q) => ((q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) > 0 ? q : [q[1], q[0], q[3], q[2]]);
        for (const side of [l, r]) { const q = up([side(pd + 0.25), t(pd + 0.25), t(-0.1), side(-0.1)]); B.shingle.q(...q, 0.5, 0.5); }
      }
    } else if (e.canopy !== false) { // flat canopy (metal) over the entry
      const cw = w / 2 + 0.7, dep = e.cdep ?? 1.6, y = h + 0.35; K.blk(B[e.cmat ?? 'silver'], f, c - cw, y, c + cw, y + 0.22, 0, dep);
      if (e.posts) for (const sd of [-1, 1]) { const p = f.P(c + sd * (cw - 0.15), 0, dep - 0.15); K.cyl(B.silver, p[0], p[2], 0.07, -0.3, y, 8); }
      const lp = f.P(c, y - 0.02, dep * 0.5); K.cyl(B.lamp, lp[0], lp[2], 0.12, y - 0.06, y, 8);
    }
    // stoop
    const P0 = f.P(c, 0, 1.5), g0 = gl(P0[0], P0[2]), yb = Math.min(-0.4, g0 - 0.3), dw = w + 1.4;
    K.blk(B.cconc, f, c - dw / 2, yb, c + dw / 2, -0.02, 0, 1.5);
    const drop = -0.02 - g0, n = Math.max(0, Math.min(10, Math.round(drop / 0.17)));
    for (let i = 0; i < n; i++) { const y1 = -0.02 - (drop * (i + 1)) / (n + 1), o0 = 1.5 + i * 0.3; K.blk(B.cconc, f, c - dw / 2 + 0.1, Math.min(yb, y1 - 0.5), c + dw / 2 - 0.1, y1, o0, o0 + 0.3); }
    return f.P(c, 0, 1.5 + n * 0.3 + 0.3);
  };
  // windows for one storey band on a face (holes + draw list)
  const punchRow = (f, b, y0, y1, avoid, out, W = b.win) => {
    const L = f.L, edge = Math.min(W.edge, L / 4); let n = Math.floor((L - 2 * edge + 0.01) / W.bay);
    const ww = Math.min(W.w, W.bay - 0.5);
    if (n < 1) { if (L >= ww + 1.0) n = 1; else return; }
    for (let i = 0; i < n; i++) {
      const c = n === 1 ? L / 2 : edge + ((L - 2 * edge) / n) * (i + 0.5);
      if (avoid.some((h) => c + ww / 2 > h[0] - 0.3 && c - ww / 2 < h[2] + 0.3 && y0 < h[3] && y1 > h[1])) continue;
      out.push([c - ww / 2, y0, c + ww / 2, y1]);
    }
  };
  // one façade face from yLow to yTop (pitched: yTop = eave)
  const facade = (f, b, ctx, yTop, style) => {
    const L = f.L, W = b.win, holes = [], wins = [], doors = ctx.doorsOn(f);
    const wallKey = b.alt && L < b.alt.maxL ? b.alt.mat : b.wall, wallB = B[wallKey], [su, sv] = wallKey.startsWith('brick') ? SB : wallKey.startsWith('siding') ? [1, 0.5] : wallKey.startsWith('panel') ? [1 / 2.4, 1 / 2.4] : [0.5, 0.5];
    for (const e of doors) holes.push([e.s - (e.w ?? 2) / 2, 0, e.s + (e.w ?? 2) / 2, e.h ?? Math.min(2.7, b.g - 0.4)]);
    const custom = [];
    if (style === 'blank' || L < 1.6) { /* plain wall */ }
    else if (style === 'curtain') { // full-height glass between thin corner piers
      const s0 = Math.min(0.5, L * 0.1), s1 = L - s0; holes.push([s0, 0.3, s1, yTop - 0.6]);
      const rows = []; for (let k = 1; k < b.floors; k++) rows.push(b.g + (k - 1) * b.storey);
      custom.push(() => K.curtain(f, s0, 0.3, s1, yTop - 0.6, { dep: 0.2, bay: b.cbay ?? 1.5, rows, spandrel: [], mw: 0.08, md: 0.16, mbuf: B[b.cframe ?? 'silver'], reveal: B.cconc, blinds: 0.2 }));
    } else if (style === 'pierbay') { // brick piers alternating with recessed glass bays (sunshades at each floor head)
      const pw = b.pier ?? 3.0, bw = b.bayW ?? 8.0, n = Math.max(1, Math.round((L - pw) / (pw + bw))), bwA = (L - pw * (n + 1)) / n;
      for (let i = 0; i < n; i++) {
        const s0 = pw + i * (pw + bwA), s1 = s0 + bwA, y0 = 0.5, y1 = yTop - 1.0;
        if (doors.some((e) => e.s > s0 - 1 && e.s < s1 + 1)) { holes.push([s0, b.g, s1, y1]); custom.push(() => K.curtain(f, s0, b.g, s1, y1, { dep: 0.35, bay: 1.6, rows: [], mw: 0.08, md: 0.12, mbuf: B.silver, reveal: B.cconc })); continue; }
        holes.push([s0, y0, s1, y1]);
        const rows = []; for (let k = 1; k < b.floors; k++) rows.push(b.g + (k - 1) * b.storey - 0.3, b.g + (k - 1) * b.storey + 0.4);
        custom.push(() => {
          K.curtain(f, s0, y0, s1, y1, { dep: 0.45, bay: 1.6, rows, spandrel: rows.map((_, j) => j * 2 + 1), sbuf: B.silver, mw: 0.07, md: 0.1, mbuf: B.silver, reveal: B.cconc, blinds: 0.1 });
          for (let k = 0; k < b.floors; k++) { const yh = k === b.floors - 1 ? y1 - 0.25 : b.g + k * b.storey - 0.45; K.blk(B.silver, f, s0 - 0.1, yh, s1 + 0.1, yh + 0.18, -0.2, 1.1); }
        });
      }
    } else { // punched windows per storey (style 'shop' puts a storefront in the ground floor)
      for (let k = 0; k < b.floors; k++) {
        const fy = k === 0 ? 0 : b.g + (k - 1) * b.storey, sh = k === 0 ? b.g : b.storey;
        if (k === 0 && style === 'shop') {
          const s0 = 0.6, s1 = L - 0.6; if (s1 - s0 > 2) { holes.push([s0, 0.35, s1, b.g - 0.9]); custom.push(() => { K.curtain(f, s0, 0.35, s1, b.g - 0.9, { dep: 0.25, bay: 2.4, rows: [b.g - 1.6], mw: 0.08, md: 0.1, mbuf: B.frame, reveal: B.cconc, blinds: 0.05, tint: [0.16, 0.19, 0.22] }); K.blk(B.signBg, f, s0, b.g - 0.85, s1, b.g - 0.25, 0, 0.12); }); }
          continue;
        }
        const sill = k === 0 ? (W.gsill ?? W.sill) : W.sill, h = Math.min(k === 0 ? (W.gh ?? W.h) : W.h, sh - sill - 0.35);
        if (h < 0.6) continue;
        punchRow(f, b, fy + sill, fy + sill + h, holes.slice(0, doors.length), wins, k === 0 && W.gw ? { ...W, w: W.gw } : W);
      }
      for (const w of wins) holes.push(w);
    }
    const yLow = ctx.yLow;
    if (b.lower && b.lower.h < yTop) { const lk = b.lower.mat, ls = lk.startsWith('brick') ? SB : lk.startsWith('siding') ? [1, 0.5] : lk.startsWith('panel') ? [1 / 2.4, 1 / 2.4] : [0.5, 0.5]; K.wall(B[lk], f, 0, yLow, L, b.lower.h, holes, ...ls); K.wall(wallB, f, 0, b.lower.h, L, yTop, holes, su, sv); K.blk(B[b.lower.trim ?? 'stone'], f, -0.03, b.lower.h - 0.12, L + 0.03, b.lower.h + 0.1, 0, 0.06); }
    else K.wall(wallB, f, 0, yLow, L, yTop, holes, su, sv);
    for (const fn of custom) fn();
    for (const w of wins) {
      const rows = (W.rows ?? []).map((t) => w[1] + (w[3] - w[1]) * t);
      K.win(f, w[0], w[1], w[2], w[3], { dep: W.dep ?? 0.16, reveal: B.cconc, frame: winFrame(W), cols: W.cols ?? 1, rows, fw: 0.07, flatFrame: true, blinds: 0.3, sill: W.noSill ? undefined : { buf: B[W.sillMat ?? 'stone'], h: 0.09, ext: 0.06, o: 0.07 }, lintel: W.lintel ? { buf: B[W.lintel === true ? 'stone' : W.lintel], h: 0.22, ext: 0.08, o: 0.04 } : undefined });
    }
    // trims
    if (b.base) band(B[b.baseMat ?? 'stone'], f, -0.02, L + 0.02, yLow, b.base, 0.05, holes.slice(0, doors.length));
    for (const y of b.belts ?? []) if (y < yTop - 0.3) band(B.stone, f, -0.03, L + 0.03, y, y + 0.22, 0.05, holes.filter((h) => !(y + 0.22 <= h[1] || y >= h[3])));
    if (b.timber && b.lower && L > 3) { // Tudor half-timbering on the upper storeys: beams at the floor lines and under the eave, posts at the corners and window jambs
      const tb = B.timber, y0 = b.lower.h + 0.1, ys = [y0]; for (let k = 1; k < b.floors; k++) { const y = b.g + (k - 1) * b.storey; if (y > y0 + 0.5) ys.push(y); } ys.push(yTop - 0.25);
      for (const y of ys) band(tb, f, 0, L, y, y + 0.2, 0.04, holes.filter((h) => !(y + 0.2 <= h[1] || y >= h[3])));
      for (let i = 1; i < ys.length; i++) { const ya = ys[i - 1] + 0.2, yb = ys[i]; if (yb - ya < 0.4) continue; const xs = [0.05, L - 0.27]; for (const w of wins) if (w[1] < yb && w[3] > ya) xs.push(w[0] - 0.24, w[2] + 0.02); for (const x of xs) K.blk(tb, f, x, ya, x + 0.22, yb, 0, 0.04); }
    }
    if (b.cornice && !b.pitched) { const c = b.cornice === true ? { h: 0.4, o: 0.14 } : b.cornice; K.blk(B[c.mat ?? 'stone'], f, -c.o, yTop - b.ph - c.h, L + c.o, yTop - b.ph, 0, c.o); }
    if (b.quoins && L > 3) for (const s of [0, L]) for (let y = Math.max(0, yLow) + 0.2, i = 0; y < yTop - 0.6; y += 0.62, i++) { const w = i % 2 ? 0.45 : 0.75, s0 = s === 0 ? 0 : L - w; K.blk(B.stone, f, s0, y, s0 + w, y + 0.52, 0, 0.05); }
    if (b.crenel && !b.pitched && L > 4) { const n = Math.max(2, Math.round(L / 3.2)); for (let i = 0; i < n; i++) { const c = (L * (i + 0.5)) / n; K.blk(B[wallKey], f, c - 0.7, yTop, c + 0.7, yTop + 0.5, -0.3, 0); K.blk(B.stone, f, c - 0.78, yTop + 0.5, c + 0.78, yTop + 0.62, -0.36, 0.06); } }
    // far LOD (window tile per bay x storey above the floor; plain wall below)
    const fk = farMat(K, wallKey, b); K.quad(F[fk], f, 0, 0, L, yTop, 0, 1 / W.bay, 1 / b.storey);
    if (yLow < -0.05) K.quad(F[fk], f, 0, yLow, L, 0, 0, 0.001, 0.001);
    for (const e of doors) ctx.fronts.push({ f, front: doorAt(f, e, b, ctx.gl) });
  };
  // a pitched "hipish" roof over any ring: eave ring (outset ov) at yE up to an inset ring at yR, flat cap
  const hipish = (ring, yE, b) => {
    const ov = b.ov ?? 0.5, rise = b.rise ?? 2.2, o = orient(ring), d = Math.min(o.hw * 0.85, rise / (b.pitch ?? 0.5));
    const out = outRing(ring, ov), inn = K.offsetRing(ring, d), yo = yE - ov * (b.pitch ?? 0.5), yR = yE + rise, rb = B[b.roofMat ?? 'shingle'], rf = F[b.roofMat ?? 'shingle'];
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length, q = [[out[i][0], yo, out[i][1]], [out[j][0], yo, out[j][1]], [inn[j][0], yR, inn[j][1]], [inn[i][0], yR, inn[i][1]]];
      const nx = (q[1][1] - q[0][1]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][1] - q[0][1]), ny = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]); void nx;
      const Lb = Math.hypot(q[1][0] - q[0][0], q[1][2] - q[0][2]), sl = Math.hypot(d + ov, rise + ov * (b.pitch ?? 0.5)), uv = [[0, 0], [Lb * 0.5, 0], [Lb * 0.5, sl * 0.5], [0, sl * 0.5]];
      const qq = ny > 0 ? q : [q[1], q[0], q[3], q[2]]; rb.q(...qq, 1, 1, uv); rf.q(...qq, 1, 1, uv);
      const s = [[ring[i][0], yE, ring[i][1]], [ring[j][0], yE, ring[j][1]], [out[j][0], yo, out[j][1]], [out[i][0], yo, out[i][1]]];
      const sy = (s[1][2] - s[0][2]) * (s[2][0] - s[0][0]) - (s[1][0] - s[0][0]) * (s[2][2] - s[0][2]);
      if (sy < 0) B.soffit.q(...s, 0.5, 0.5); else B.soffit.q(s[3], s[2], s[1], s[0], 0.5, 0.5);
    }
    fillPoly(rb, inn, yR, 0.5); fillPoly(rf, inn, yR, 0.5);
    return yR;
  };
  // roof plant on a flat roof (condensers, a hatch box, stair / lift overrun on tall ones)
  const plant = (ring, y, b, R) => {
    const a = absA(ring), n = Math.min(10, Math.floor(a / 380)), inn = K.offsetRing(ring, 2.2), bb = bboxOf(inn);
    for (let i = 0, t = 0; i < n && t < 60; t++) {
      const x = bb[0] + R() * (bb[2] - bb[0]), z = bb[1] + R() * (bb[3] - bb[1]); if (!K.inPoly(x, z, inn)) continue; i++;
      const w = 0.9 + R() * 1.4, d = 0.9 + R() * 1.2; K.box(B.metal, x - w / 2, y, z - d / 2, x + w / 2, y + 0.8 + R() * 0.7, z + d / 2, 1);
    }
    if (b.top > 12 && a > 500) { const o = orient(inn); const r = rectOf({ ...o, P: (u, v) => o.P(u + o.hl * 0.3, v) }, Math.min(3, o.hl * 0.3), Math.min(2.4, o.hw * 0.5)); K.prism(B[b.wall], r, y, y + 3.0, SB[0], SB[1]); fillPoly(B.membrane, r, y + 3.02, 0.5); fillPoly(F.membrane, r, y + 3.02, 0.5); }
  };

  // build one building (or part) — returns { fronts, top (local), ring }
  const part = (s, ring, H, ctx, R) => {
    const b = resolve(s, ring, H);
    const faces = K.ringFaces(ring, 0.25);
    // entries: pick the face best matching each entry direction (long faces preferred)
    const ents = [];
    for (const e of b.entries ?? []) {
      if (e.dir === 'road' && ctx.roadDist) { // face nearest a street (frat houses, small houses)
        let best = null, bd = Infinity; for (const f of faces) { if (f.L < (e.w ?? 2) + 1.2) continue; const m = f.P(f.L / 2, 0, 3), d = ctx.roadDist(m[0], m[2]) - Math.min(f.L, 20) * 0.15; if (d < bd) { bd = d; best = f; } }
        if (best) ents.push({ ...e, f: best, s: best.L * (e.at ?? 0.5) }); continue;
      }
      let best = null, bs = -1; const dv = DIRS[e.dir] ?? DIRS.S;
      for (const f of faces) { const dt = f.n[0] * dv[0] + f.n[1] * dv[1]; if (dt < 0.6 || f.L < (e.w ?? 2) + 1.2) continue; const sc = dt * Math.min(f.L, 30); if (sc > bs) { bs = sc; best = f; } }
      if (best) ents.push({ ...e, f: best, s: Math.max((e.w ?? 2) / 2 + 0.5, Math.min(best.L - (e.w ?? 2) / 2 - 0.5, best.L * (e.at ?? 0.5))) });
    }
    ctx.doorsOn = (f) => ents.filter((e) => e.f === f || (Math.hypot(e.f.a[0] - f.a[0], e.f.a[1] - f.a[1]) < 0.05 && Math.abs(e.f.L - f.L) < 0.05));
    let top;
    const style = (f, i) => (b.faces ? b.faces(f, i, b) : 'punch') ?? 'punch';
    if (b.roof === 'hip' || b.roof === 'gable') {
      const o = orient(ring), hw = o.hw, rise = b.rise ?? hw * (b.pitch ?? 0.45), ridge = b.Hw + rise;
      const ends = b.roof === 'hip' ? ['hip', 'hip'] : ['gable', 'gable'];
      const wb = b.wall, [su, sv] = wb.startsWith('brick') ? SB : wb.startsWith('siding') ? [1, 0.5] : [0.5, 0.5];
      // entries are resolved against the bar's own faces below
      const res = K.bar([o.P(-o.hl, 0), o.P(o.hl, 0)], hw * 2, b.Hw, ridge, {
        ends, roof: b.roofMat ?? 'shingle', soffit: 'soffit', wall: B[wb], su, sv, ov: b.ov ?? 0.5, gov: 0.3,
        wallFn: (f, y0, y1, info) => {
          // re-home entries onto the bar faces
          for (const e of ents) if (!e.bar && e.f.n[0] * f.n[0] + e.f.n[1] * f.n[1] > 0.9 && Math.abs((e.f.a[0] - f.a[0]) * f.n[0] + (e.f.a[1] - f.a[1]) * f.n[1]) < 0.6) { e.bar = true; e.f = f; e.s = Math.max((e.w ?? 2) / 2 + 0.5, Math.min(f.L - (e.w ?? 2) / 2 - 0.5, f.L * (e.at ?? 0.5))); }
          facade(f, b, ctx, y1, style(f, -1));
          if (info.end !== undefined && b.roof === 'gable') { const fk = farMat(K, wb, b), t = f.P(f.L / 2, ridge), l = f.P(0, y1), r2 = f.P(f.L, y1); F[fk].tri(l, r2, t, [0, 0], [0.001, 0], [0.0005, 0.001]); }
        },
      });
      void res; top = ridge;
    } else {
      faces.forEach((f, i) => facade(f, b, ctx, b.Hw + b.ph, style(f, i)));
      if (b.roof === 'hipish') top = hipish(ring, b.Hw, b);
      else if (b.roof === 'none') top = b.Hw;
      else { K.flatRoof(ring, b.Hw, { ph: b.ph, t: 0.3, roof: 'membrane', cop: 'coping' }); top = b.Hw + b.ph; if (b.plant !== false) plant(ring, b.Hw, b, R); }
    }
    return { top, b };
  };
  return { resolve, facade, part, hipish, plant, doorAt, band };
}

// ---------- area module factory ----------
// cfg: { ID, view, specs: [spec], FARD = 260, site?: (api) => {} }
export function coverModule(cfg) {
  const { ID, specs } = cfg, FARD = cfg.FARD ?? 260;
  const plans = specs.map((s) => {
    const d = DATA[s.id] ?? { p: s.ring, t: s.top ?? 8, n: s.name ?? '' };
    const raw = d.p, ring = s.ring ?? simp(raw);
    const parts = (s.parts ?? [{}]).map((p) => ({ ...s, parts: undefined, ...p, ring: p.ring ?? (p.rect ? rectRing(p.rect) : ring) }));
    return { s, raw, ring, H: d.t, name: s.name ?? d.n, parts, c: (() => { const b = bboxOf(raw); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; })() };
  });
  // clusters: greedy by distance (one built per frame, each with its own near/far swap)
  const CL = [];
  for (const p of plans) { let cl = CL.find((c) => Math.hypot(c.c[0] - p.c[0], c.c[1] - p.c[1]) < (cfg.clusterR ?? 110)); if (!cl) { cl = { c: p.c.slice(), list: [] }; CL.push(cl); } cl.list.push(p); }
  for (const cl of CL) { cl.c = [cl.list.reduce((a, p) => a + p.c[0], 0) / cl.list.length, cl.list.reduce((a, p) => a + p.c[1], 0) / cl.list.length]; }
  const all = plans.flatMap((p) => p.raw), bb = bboxOf(all), centre = [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
  // cfg.pave: curb-to-face paving and lots from PAVE[ID]; its cells join the clear polygons (no OSM fences, lawn trees,
  // street-layer walks or grass tufts inside) and get their own lamps and street trees
  const PV = cfg.pave ? PAVE[ID] : null, PR = PV ? PV.r.map(([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) : [];
  const CLEAR = plans.map((p) => outRing(p.ring, 1.2)).concat(PR, PV?.fx ?? []);
  const lod = { defer: true, centre, radius: Math.hypot(bb[2] - bb[0], bb[3] - bb[1]) / 2, replaces: plans.map((p) => p.s.id), clear: CLEAR };

  async function build(G = {}, zone = null) {
    const TT = terrainOf(G), hW = TT.h;
    const K = kit(ID, { ...coverMats(), ...(cfg.mats ? cfg.mats() : {}) }, { FAR: FARD });
    const C = makeCover(K), { B, R } = K;
    const allBufs = () => [...Object.values(K.B), ...Object.values(K.F)];
    const mark = () => new Map(allBufs().map((b) => [b, b.p.length]));
    const lift = (m, dy) => { for (const b of allBufs()) { const s = m.get(b) ?? 0; for (let i = s + 1; i < b.p.length; i += 3) b.p[i] += dy; } };
    const segs = [];
    for (const p of zone?.paths ?? []) { if (p.hw === 'steps') continue; const pts = p.points; for (let i = 0; i + 1 < pts.length; i++) { const [a, b2] = [pts[i], pts[i + 1]]; if (Math.max(a[0], b2[0]) < bb[0] - 60 || Math.min(a[0], b2[0]) > bb[2] + 60 || Math.max(a[1], b2[1]) < bb[1] - 60 || Math.min(a[1], b2[1]) > bb[3] + 60) continue; segs.push([a, b2, p.kind === 'road' ? (p.hw === 'service' ? 3 : 4.75) : 1]); } }
    const nearest = (x, z) => { let best = null, bd = Infinity; for (const [a, b2, hw] of segs) { const dx = b2[0] - a[0], dz = b2[1] - a[1], L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)) : 0, px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - x, pz - z) - hw; if (d < bd) { bd = d; best = [px, pz, hw]; } } return best ? { p: [best[0], best[1]], d: bd, hw: best[2] } : null; };
    const inAnyClear = (x, z) => CLEAR.some((r) => K.inPoly(x, z, r));
    const roads = segs.filter((s) => s[2] > 3.5);
    const roadDist = (x, z) => { let bd = Infinity; for (const [a, b2] of roads) { const dx = b2[0] - a[0], dz = b2[1] - a[1], L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)) : 0; bd = Math.min(bd, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return bd; };
    const root = new Group(); root.name = ID;
    const clusters = CL.map((c) => ({ c: c.c, list: c.list, near: new Group(), far: new Group(), tris: 0, trisFar: 0 }));
    for (const cl of clusters) { cl.far.visible = FORCE_FAR; cl.near.visible = !FORCE_FAR; root.add(cl.near, cl.far); }
    const flush = (cl) => {
      for (const b of Object.values(K.B)) if (b.p.length) { cl.tris += b.tris; cl.near.add(b.mesh()); b.p = []; b.n = []; b.uv = []; if (b.c) b.c = []; b.tris = 0; }
      for (const b of Object.values(K.F)) if (b.p.length) { cl.trisFar += b.tris; const m = b.mesh(); m.receiveShadow = false; cl.far.add(m); b.p = []; b.n = []; b.uv = []; if (b.c) b.c = []; b.tris = 0; }
    };
    const yieldF = () => new Promise((res) => { let done = false; const go = () => { if (!done) { done = true; res(); } }; if (typeof requestAnimationFrame === 'function') requestAnimationFrame(go); setTimeout(go, 40); });
    const solids = [], trees = [], per = [];
    for (let ci = 0; ci < clusters.length; ci++) {
      if (ci) await yieldF();
      const cl = clusters[ci], t0 = cl.tris;
      for (const p of cl.list) {
        const fl = (TT.t ? TT.pct(p.ring, p.s.flPct ?? 0.6) : 0) + (p.s.flUp ?? 0.25);
        const gl = (x, z) => hW(x, z) - fl;
        const yLow = Math.min(...p.raw.map(([x, z]) => gl(x, z))) - 0.4;
        const m = mark(), ctx = { gl, yLow, fronts: [], hW, fl, K, B, R, roadDist };
        let top = 0;
        const done = [];
        for (const pt of p.parts) {
          // a part may carry its own floor (pt.flPct / pt.flUp, e.g. a low corner of a long range on a slope): its walls
          // and windows sit on that floor, its roof stays at the plan's height (dfl = part floor - plan floor; the ground
          // storey takes up the difference)
          const own = pt.flPct != null || pt.flUp != null, flP = own ? (TT.t ? TT.pct(pt.ring, pt.flPct ?? p.s.flPct ?? 0.6) : 0) + (pt.flUp ?? p.s.flUp ?? 0.25) : fl, dfl = flP - fl;
          const mp = dfl ? mark() : null, cx = dfl ? { ...ctx, gl: (x, z) => hW(x, z) - flP, yLow: Math.min(...pt.ring.map(([x, z]) => hW(x, z) - flP)) - 0.4, fl: flP } : ctx;
          const r = C.part(dfl ? { ...pt, g: (pt.g ?? (pt.storey ?? 3.3) + 0.4) - dfl } : pt, pt.ring, (pt.top ?? p.H) - dfl, cx, R);
          if (mp) lift(mp, dfl);
          done.push({ ring: pt.ring, ...r, top: r.top + dfl }); top = Math.max(top, r.top + dfl);
        }
        if (p.s.extra) p.s.extra({ ...ctx, C, parts: done, ring: p.ring, raw: p.raw });
        lift(m, fl);
        if (p.s.solidParts) for (const d of done) solids.push({ poly: d.ring, baseY: Math.min(...d.ring.map(([x, z]) => hW(x, z))) - 1.5, topY: fl + d.top, surface: d.b.wall.startsWith('brick') ? 'brick' : 'concrete' });
        else solids.push({ poly: p.raw, baseY: Math.min(...p.raw.map(([x, z]) => hW(x, z))) - 1.5, topY: fl + Math.max(...done.map((d) => d.top)), surface: done[0].b.wall.startsWith('brick') ? 'brick' : 'concrete' });
        for (const s of p.s.extraSolids ?? []) solids.push({ ...s, baseY: fl + (s.baseY ?? -1.5), topY: fl + s.topY });
        // entry walks to the nearest walk / street, a shrub each side
        for (const d of ctx.fronts) {
          const fr = [d.front[0], d.front[2]], nb = nearest(fr[0], fr[1]);
          if (nb && nb.d > 0.6 && nb.d < 30) { const L = Math.hypot(nb.p[0] - fr[0], nb.p[1] - fr[1]), k = Math.max(0, (L - nb.hw + 0.3) / L), q = [fr[0] + (nb.p[0] - fr[0]) * k, fr[1] + (nb.p[1] - fr[1]) * k]; drapeRibbon(B.conc, [fr, q], Math.min(2.4, (p.s.walkW ?? 1.8)), hW, 0, 0.06, 0.3); }
          if (p.s.shrubs !== false) { const f = d.f, s = f.at(fr[0], fr[1]); for (const sd of [-1, 1]) { const q0 = f.P(s + sd * 2.4, 0, 0.9); shrubLine(B, [[q0[0], q0[2]], [q0[0] + f.e[0] * sd * 2.2, q0[2] + f.e[1] * sd * 2.2]], (x, z) => hW(x, z), R, { gap: 0.9, r: 0.42, mats: [B.shrub, B.shrub2, B.yew] }); } }
        }
        per.push([p.s.id, p.name, Math.round(fl * 10) / 10, Math.round(top * 10) / 10]);
      }
      flush(cl); cl.list = cl.list.map((p) => p.s.id); void t0;
    }
    // site extras (cars, lamps, plazas) in one more batch
    const extra = { c: centre, near: new Group(), far: new Group(), tris: 0, trisFar: 0 };
    if (PV) {
      await yieldF();
      PV.r.forEach(([x0, z0, x1, z1, m], i) => drapePoly(m ? B.asph : B.conc, PR[i], hW, 0, m ? 0.03 : 0.045, m ? 0.12 : 0.25, 3.5));
      for (const [x, z] of PV.lamps) campusLamp(B, x, hW(x, z), z);
      PV.trees.forEach(([x, z], i) => trees.push([x, z, i % 3 ? 'pear' : 'linden', 0.55 + ((i * 37) % 10) * 0.03]));
    }
    if (cfg.site) { await yieldF(); cfg.site({ K, B, R, hW, inAnyClear, nearest, trees, car: (x, z, yaw) => { if (!inAnyClear(x, z)) car(B, x, hW(x, z) + 0.02, z, yaw, carPaint(B, R)); }, lamp: (x, z) => { if (!inAnyClear(x, z)) campusLamp(B, x, hW(x, z), z); } }); }
    if (cfg.site || PV) { flush(extra); root.add(extra.near); }
    const tg = trees.length ? buildWalkTrees({ trees: trees.map(([x, z, sp, scale]) => ({ x, z, y: hW(x, z), sp, scale })) }) : null;
    if (tg) { tg.name = 'props'; root.add(tg); }
    const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
    pump.onBeforeRender = (r, sc, camera) => {
      if (!FORCE_FAR) for (const cl of clusters) { const d = Math.hypot(camera.position.x - cl.c[0], camera.position.z - cl.c[1]), f = d > FARD + (cl.far.visible ? -12 : 0); cl.far.visible = f; cl.near.visible = !f; }
      extra.near.visible = !FORCE_FAR && Math.hypot(camera.position.x - extra.c[0], camera.position.z - extra.c[1]) < FARD + lod.radius;
      tg?.update(camera);
    };
    root.add(pump);
    const tris = clusters.reduce((s, c) => s + c.tris, 0) + extra.tris, trisFar = clusters.reduce((s, c) => s + c.trisFar, 0);
    return {
      id: ID, group: root, solids, boxes: [], terrainAware: true, view: cfg.view, clear: CLEAR, noGrass: PR, replaces: lod.replaces, update() {},
      stats: { tris, trisFar, draws: clusters.reduce((s, c) => s + c.near.children.length, 0) + extra.near.children.length, drawsFar: clusters.reduce((s, c) => s + c.far.children.length, 0), buildings: plans.length, clusters: clusters.map((c) => [c.list.join(' '), c.tris, c.trisFar, c.near.children.length]), props: extra.tris, per },
    };
  }
  return { lod, build, plans };
}
