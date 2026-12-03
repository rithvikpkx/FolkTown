// academic-eng: Purdue College of Veterinary Medicine helpers (lynn.js, vet-hospital.js). Lives in lib/ (not globbed).
// The vet complex sits on the town street grid, turned 1.4 deg from true axes: a local frame (a = metres east, b = metres south)
// makes every OSM edge axis-aligned. Shared canvas materials (one set for both modules), walls with window holes and limestone
// bands, storefronts, stairs, canopies, hip / ring roofs with soffits and fascias, rooftop boxes, signs and far-LOD textures.
import { DoubleSide, MeshStandardMaterial, Vector2 } from 'three';
import { tex } from './common.js';
import { parallaxGlassMaterial } from './glass.js';
import {
  brickTex, stoneTex, tileTex, farTex, steelWindow, holey, reveals, hipRoof, Buf, std, canvasTex, makeFace, fq, fRevS, fRevY, fBox, xBox,
  tube, vCyl, blob, fillPoly, ribbon, rng,
} from './alt-academic-eng-bhee-kit.js';

export const KB = 1 / 1.22, KS = 1 / 1.5;

/** street-grid frame: origin O (world [x,z]), rotation deg (a axis = east turned deg toward +z) */
export function vframe(O, deg) {
  const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const P = (a, b) => [O[0] + a * c - b * s, O[1] + a * s + b * c];
  const L = (x, z) => { const dx = x - O[0], dz = z - O[1]; return [dx * c + dz * s, -dx * s + dz * c]; };
  const rect = (a0, a1, b0, b1) => [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)];
  return { O, P, L, rect, poly: (pts) => pts.map(([a, b]) => P(a, b)) };
}
/** faces of a local rect: n (s = a - a0), e (s = b - b0), s (s = a1 - a), w (s = b1 - b); outward normals */
export function rfaces(fr, a0, a1, b0, b1) {
  const r = fr.rect(a0, a1, b0, b1);
  return { n: makeFace(r[0], r[1], r), e: makeFace(r[1], r[2], r), s: makeFace(r[2], r[3], r), w: makeFace(r[3], r[0], r), ring: r };
}
/** face along local (a0,b0)->(a1,b1), outward away from world ring */
export const lface = (fr, a0, b0, a1, b1, ring) => makeFace(fr.P(a0, b0), fr.P(a1, b1), ring);
/** closed box over a local rect */
export function lbox(buf, fr, a0, a1, b0, b1, y0, y1, k = 1) { xBox(buf, fr.rect(a0, a1, b0, b1), y0, y1, k); }
/** quad in face plane, wound to face inward (-n) */
export function fqi(buf, f, s0, y0, s1, y1, o = 0, ku = 1, kv = 1) {
  buf.q(f.P(s1, y0, o), f.P(s0, y0, o), f.P(s0, y1, o), f.P(s1, y1, o), 1, 1, [[s1 * ku, y0 * kv], [s0 * ku, y0 * kv], [s0 * ku, y1 * kv], [s1 * ku, y1 * kv]]);
}
/** add dy to every vertex the callback appends to any Buf of dict B (per-part terrain bases inside one merged buffer set) */
export function lift(B, dy, fn) {
  const n0 = new Map(Object.values(B).map((b) => [b, b.p.length]));
  fn();
  if (!dy) return;
  for (const b of Object.values(B)) for (let i = (n0.get(b) ?? 0) + 1; i < b.p.length; i += 3) b.p[i] += dy;
}

// ---------------------------------------------------------------- materials (shared, built once)
function paverTex() { // red clay pavers, running bond 0.2 x 0.1 m; tile spans 4 m (fillPoly / ribbon uv scale 0.25)
  return canvasTex(1024, 1024, (g, w, h) => {
    const R = rng(77); g.fillStyle = '#b3a593'; g.fillRect(0, 0, w, h);
    const u = w / 40, bw = 2 * u, rows = 40, cols = 20; // u = 0.1 m
    for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
      const x = i * bw + (j % 2 ? u : 0), y = j * u, q = R(), t = R() * 0.5 - 0.25;
      const c = [152 + q * 26 + t * 20, 74 + q * 12, 62 + q * 10].map((v) => v | 0);
      g.fillStyle = `rgb(${c})`; g.fillRect(x + 1.5, y + 1.5, bw - 3, u - 3);
      g.fillStyle = 'rgba(40,20,15,.10)'; g.fillRect(x + 1.5, y + u - 4, bw - 3, 2.5);
    }
    for (let i = 0; i < 2500; i++) { g.fillStyle = i % 2 ? 'rgba(30,20,15,.07)' : 'rgba(255,240,220,.06)'; g.fillRect(R() * w, R() * h, 2, 2); }
  });
}
function lynnSignTex() {
  return canvasTex(1024, 704, (g, w, h) => {
    g.fillStyle = '#121314'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c4a465'; g.fillRect(0, 0, w, 104); g.fillRect(0, h - 44, w, 44);
    g.fillStyle = '#d8bf86'; g.fillRect(0, 0, w, 6); g.fillStyle = '#8e7442'; g.fillRect(0, 98, w, 6);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#1a1a1a'; g.font = '600 64px "Times New Roman", Georgia, serif'; g.fillText('PURDUE UNIVERSITY', w / 2, 56);
    g.fillStyle = '#f2f0ea'; g.font = '700 112px "Times New Roman", Georgia, serif';
    ['SCHOOL OF', 'VETERINARY', 'MEDICINE'].forEach((t, i) => g.fillText(t, w / 2, 206 + i * 150));
  }, { repeat: false });
}
function panelTex(text, { w = 1024, h = 128, bg = '#d9cfb8', fg = '#5a4a3a', font = '600 78px "Times New Roman", Georgia, serif', sp = 10 } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); for (let i = 0; i < 800; i++) { g.fillStyle = i % 2 ? 'rgba(90,80,60,.06)' : 'rgba(255,255,255,.07)'; g.fillRect((i * 97) % w, (i * 53) % h, 3, 2); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font; g.fillStyle = fg;
    if (g.letterSpacing !== undefined) g.letterSpacing = `${sp}px`;
    g.fillText(text, w / 2, h / 2 + 4);
  }, { repeat: false });
}
function louvreTex() {
  return canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#9c9a94'; g.fillRect(0, 0, w, h); for (let y = 2; y < h; y += 6) { g.fillStyle = '#5f5e5a'; g.fillRect(0, y, w, 2); } });
}
let MATS = null;
export function vetMats() {
  if (MATS) return MATS;
  const lb = brickTex({ seed: 21, flemish: false, base: [116, 50, 38], vary: 30, head: [96, 44, 36], mortar: '#8b8178' });
  const bb = brickTex({ seed: 23, flemish: false, base: [152, 68, 48], vary: 30, mortar: '#b9b0a4' });
  const ab = brickTex({ seed: 25, flemish: false, base: [128, 62, 46], vary: 24, mortar: '#9d9488' });
  const sign = (t, o = {}) => new MeshStandardMaterial({ map: t, roughness: 0.6, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o });
  const conc = tex('walk/concrete-albedo.jpg');
  MATS = {
    lbrick: std({ map: lb.col, normalMap: lb.nrm, normalScale: new Vector2(0.6, 0.6), roughness: 0.9 }),
    bbrick: std({ map: bb.col, normalMap: bb.nrm, normalScale: new Vector2(0.6, 0.6), roughness: 0.88 }),
    abrick: std({ map: ab.col, normalMap: ab.nrm, normalScale: new Vector2(0.6, 0.6), roughness: 0.9 }),
    stone: std({ map: stoneTex({ seed: 31, base: [208, 201, 184] }), roughness: 0.85 }),
    cast: std({ map: stoneTex({ seed: 33, base: [218, 206, 182], blockW: 1.5, blockH: 0.5 }), roughness: 0.8 }),
    tile: std({ map: tileTex({ seed: 35, base: [160, 70, 48] }), roughness: 0.7 }),
    tileL: std({ map: tileTex({ seed: 37, base: [168, 92, 66] }), roughness: 0.75 }),
    roof: std({ color: 0x55575a, roughness: 0.95 }), roofL: std({ color: 0xb3b4b1, roughness: 0.92 }), roofW: std({ color: 0xd6d7d2, roughness: 0.85 }),
    metal: std({ color: 0x9ea1a2, roughness: 0.55, metalness: 0.45 }), dmetal: std({ color: 0x3c3f42, roughness: 0.5, metalness: 0.5 }),
    black: std({ color: 0x161718, roughness: 0.45, metalness: 0.5 }), frame: std({ color: 0x1e2022, roughness: 0.5, metalness: 0.5 }),
    bronze: std({ color: 0x2b2824, roughness: 0.45, metalness: 0.55 }), white: std({ color: 0xe8e7e2, roughness: 0.55 }),
    glass: parallaxGlassMaterial({ room: [3.2, 3.6, 6], lit: 0.15, seed: 41, strength: 0.45, color: 0x323a44, envMapIntensity: 0.7 }),
    glassC: parallaxGlassMaterial({ room: [3.0, 4.6, 9], lit: 0.5, seed: 43, strength: 0.7, color: 0x4a5a66, envMapIntensity: 1.3 }),
    glassD: std({ color: 0x20272d, roughness: 0.1, metalness: 0.6 }),
    soffit: std({ color: 0x4a3428, roughness: 0.8 }), soffitW: std({ color: 0xe4e2dc, roughness: 0.7 }), fascia: std({ color: 0x5e2a20, roughness: 0.7 }),
    louvre: std({ map: louvreTex(), roughness: 0.7 }), door: std({ color: 0x3a3532, roughness: 0.5, metalness: 0.4 }),
    conc: std({ map: conc, color: 0xe0dcd4, roughness: 0.92 }), paver: std({ map: paverTex(), roughness: 0.9 }), asph: std({ color: 0x3d3e40, roughness: 0.95 }),
    mulch: std({ color: 0x3b2a1e, roughness: 1 }), gravel: std({ color: 0xcfc8ba, roughness: 1 }),
    shrub: std({ color: 0x33502a, roughness: 0.9 }), shrub2: std({ color: 0x4c6a32, roughness: 0.9 }), ever: std({ color: 0x1f3a24, roughness: 0.9 }),
    flower: std({ color: 0x8c5fae, roughness: 0.9 }), flower2: std({ color: 0xd06a8e, roughness: 0.9 }),
    lsign: sign(lynnSignTex()),
    gold: std({ color: 0xc4a465, roughness: 0.5, metalness: 0.3 }),
    sEntB: sign(panelTex('ENTRANCE B')), sEntA: sign(panelTex('ENTRANCE A')), sEmer: sign(panelTex('EMERGENCY', { bg: '#d9cfb8', fg: '#7a1f1a' })),
    sBrun: sign(panelTex('DAVID AND BONNIE BRUNNER PURDUE VETERINARY MEDICAL HOSPITAL', { w: 2048, h: 128, font: '600 66px "Times New Roman", Georgia, serif', sp: 4 })),
    sAddl: sign(panelTex('ANIMAL DISEASE DIAGNOSTIC LABORATORY', { w: 2048, h: 128, bg: '#cfc6b0', font: '600 80px "Times New Roman", Georgia, serif', sp: 6 })),
    sLynn: sign(panelTex('LYNN HALL', { bg: '#cfc7b4', fg: '#4a3f36', sp: 30 })),
  };
  return MATS;
}
export const bufsFor = (M) => { const B = {}; for (const k of Object.keys(M)) B[k] = new Buf(M[k]); return B; };
/** far-LOD material set */
let FMATS = null;
export function vetFarMats() {
  if (FMATS) return FMATS;
  FMATS = {
    lwall: std({ map: farTex({ wall: '#743427', win: '#262b30', band: '#c9c0ac', bay: 3.0, storey: 3.6, ww: 2.4, wh: 1.7, sill: 1.0 }), roughness: 0.9 }),
    lblank: std({ map: farTex({ wall: '#763528', bay: 3, storey: 3.6, ww: 0, band: '#c9c0ac' }), roughness: 0.9 }),
    vwall: std({ map: farTex({ wall: '#6e3024', win: '#23282d', band: '#cfc6b2', bay: 3.1, storey: 4.0, ww: 1.1, wh: 2.3, sill: 0.9 }), roughness: 0.9 }),
    bwall: std({ map: farTex({ wall: '#934530', win: '#2a3138', band: '#ddd2bb', bay: 3.2, storey: 5.0, ww: 1.2, wh: 2.6, sill: 1.2, bandH: 0.5 }), roughness: 0.88 }),
    bbase: std({ map: farTex({ wall: '#d8cdb5', win: '#2c343b', band: '#e6dcc6', bay: 3.2, storey: 5.0, ww: 2.4, wh: 2.8, sill: 0.8 }), roughness: 0.88 }),
    awall: std({ map: farTex({ wall: '#82402e', win: '#262b30', band: '#d0c6b0', bay: 3.4, storey: 4.0, ww: 2.2, wh: 1.4, sill: 1.1, bandH: 0.3 }), roughness: 0.9 }),
    plain: std({ map: farTex({ wall: '#7a3a2b', bay: 3, storey: 3, ww: 0 }), roughness: 0.9 }),
    tile: std({ color: 0x9c4834, roughness: 0.8 }), roof: std({ color: 0x55575a, roughness: 0.95 }), roofL: std({ color: 0xb0b1ae, roughness: 0.92 }),
    roofW: std({ color: 0xd2d3ce, roughness: 0.9 }), stone: std({ color: 0xd2c9b4, roughness: 0.9 }), glass: std({ color: 0x4f5e6a, roughness: 0.2, metalness: 0.4 }),
    soffit: std({ color: 0x4a3428, roughness: 0.8 }),
  };
  return FMATS;
}
/** far prism walls around a world ring (uv = s/bay, y/storey) */
export function prism(buf, ring, y0, y1, bay = 3, st = 3.6) {
  ring.forEach((A, i) => { const Bq = ring[(i + 1) % ring.length], f = makeFace(A, Bq, ring); fq(buf, f, 0, y0, f.L, y1, 0, 1 / bay, 1 / st); });
}

// ---------------------------------------------------------------- walls
/** evenly spaced window rects: n windows of width w centred in n equal bays over s0..s1 */
export function winRow(s0, s1, n, w, y0, y1) { const bw = (s1 - s0) / n, out = []; for (let i = 0; i < n; i++) { const c = s0 + bw * (i + 0.5); out.push([c - w / 2, y0, c + w / 2, y1]); } return out; }
/** horizontal band boxes s0..s1 at ya..yb, split around holes; proud o1 */
export function bandAround(buf, f, s0, s1, ya, yb, holes, o1 = 0.05, k = KS, o0 = -0.05) {
  let segs = [[s0, s1]];
  for (const h of holes) if (ya < h[3] && yb > h[1]) segs = segs.flatMap(([a, b]) => (b <= h[0] || a >= h[2] ? [[a, b]] : [[a, Math.min(b, h[0])], [Math.max(a, h[2]), b]].filter(([x, y]) => y - x > 0.05)));
  for (const [a, b] of segs) fBox(buf, f, a, b, o0, o1, ya, yb, k);
}
/**
 * wall face f over s0..s1, y0..y1 in material buffer `mat` (uv k), with windows `wins` (rects + per-window opts via w[4]),
 * extra holes (doors, storefronts) `holes`, bands [[ya, yb, proud]], coping {h, out} at the top, optional inner parapet face
 * from `par` (roof level) to y1. W = {glass, frame, rev, sill, louvre}.
 */
export function wall(B, f, { s0 = 0, s1 = f.L, y0, y1, mat, k = KB, W, wins = [], holes = [], win = {}, bands = [], bandMat, cope = 0, copeMat, copeOut = 0.06, par = null, parT = 0.3 }) {
  const all = [...wins, ...holes];
  holey(mat, f, s0, s1, y0, y1, all, [k, k, 0]);
  for (const w of wins) steelWindow(W, f, w[0], w[2], w[1], w[3], { revK: k, ...win, ...(w[4] || {}) });
  const bm = bandMat || B.stone;
  for (const [ya, yb, pr = 0.05] of bands) bandAround(bm, f, s0, s1, ya, yb, all, pr);
  if (cope) fBox(copeMat || B.stone, f, s0 - copeOut, s1 + copeOut, -parT - copeOut, copeOut, y1, y1 + cope, KS);
  if (par != null) { fqi(mat, f, s0, par, s1, y1, -parT, k, k); }
}
/** aluminium storefront in an opening s0..s1 x y0..y1 recessed dep: mullions every `mul` m, transom at yt, door leaves on [d0,d1] */
export function storefront(B, f, s0, s1, y0, y1, { dep = 0.25, mul = 1.5, yt = null, door = null, frame, glass, revMat, revK = KB, bar = 0.06 } = {}) {
  const Fm = frame || B.frame, Gm = glass || B.glassC;
  if (revMat) reveals(revMat, f, s0, y0, s1, y1, dep, 0, revK);
  const o = -dep; fq(Gm, f, s0, y0, s1, y1, o);
  const ob = o + 0.04, n = Math.max(1, Math.round((s1 - s0) / mul));
  fBox(Fm, f, s0, s1, o, ob + 0.04, y0, y0 + 0.12); fBox(Fm, f, s0, s1, o, ob + 0.04, y1 - 0.1, y1);
  fBox(Fm, f, s0, s0 + 0.1, o, ob + 0.04, y0, y1); fBox(Fm, f, s1 - 0.1, s1, o, ob + 0.04, y0, y1);
  for (let i = 1; i < n; i++) { const s = s0 + ((s1 - s0) * i) / n; fq(Fm, f, s - bar / 2, y0, s + bar / 2, y1, ob); }
  if (yt) fq(Fm, f, s0, yt - bar / 2, s1, yt + bar / 2, ob + 0.005);
  if (door) {
    const [d0, d1] = door, yd = yt ? yt - 0.05 : y0 + 2.3, m = (d0 + d1) / 2;
    fq(B.glassD, f, d0, y0, d1, yd, ob + 0.01);
    fq(Fm, f, m - 0.04, y0, m + 0.04, yd, ob + 0.02);
    for (const s of [m - 0.25, m + 0.25]) fBox(B.metal, f, s - 0.02, s + 0.02, ob + 0.03, ob + 0.08, y0 + 0.9, y0 + 1.9);
  }
}
/** flat projecting canopy slab over s0..s1 at y (thickness t), depth d, with dark fascia; optional posts at the outer corners */
export function canopy(B, f, s0, s1, y, d, { t = 0.3, mat, posts = false, postMat } = {}) {
  fBox(mat || B.white, f, s0, s1, 0, d, y, y + t);
  fBox(B.dmetal, f, s0 - 0.02, s1 + 0.02, d - 0.02, d + 0.03, y - 0.02, y + t + 0.02);
  if (posts) for (const s of [s0 + 0.2, s1 - 0.2]) fBox(postMat || B.dmetal, f, s - 0.1, s + 0.1, d - 0.4, d - 0.2, 0, y);
}
/** flight of steps from yTop (landing depth land in front of the face) down to yBot, over s0..s1; returns outer depth */
export function stairs(buf, f, s0, s1, yTop, yBot, { land = 1.8, run = 0.32, rise = 0.16, oStart = 0 } = {}) {
  const n = Math.max(1, Math.round((yTop - yBot) / rise)), r = (yTop - yBot) / n;
  fBox(buf, f, s0, s1, oStart, oStart + land, yBot - 0.3, yTop, KS);
  for (let k = 1; k < n; k++) fBox(buf, f, s0, s1, oStart + land + run * (k - 1), oStart + land + run * k, yBot - 0.3, yTop - r * k, KS);
  return oStart + land + run * (n - 1);
}
/** handrail along points (world [x,y,z]) with posts every ~1.5 m */
export function rail(buf, pts, h = 0.95) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1]; tube(buf, [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.025, 5);
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 1.5));
    for (let k = 0; k <= n; k++) { if (k === n && i + 2 < pts.length) continue; const t = k / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; tube(buf, p, [p[0], p[1] + h, p[2]], 0.02, 4); }
  }
}
/** downpipe on face f at s from y0 to y1 */
export function downpipe(buf, f, s, y0, y1, o = 0.12) { tube(buf, f.P(s, y0, o), f.P(s, y1, o), 0.055, 6); }

// ---------------------------------------------------------------- roofs
/** eave fascia band around local rect expanded by over, at eave y (height h) */
export function fascia(buf, fr, a0, a1, b0, b1, y, over, h = 0.25) {
  const F = rfaces(fr, a0 - over, a1 + over, b0 - over, b1 + over);
  for (const f of [F.n, F.e, F.s, F.w]) fq(buf, f, -0.02, y - h, f.L + 0.02, y + 0.02, 0.01);
}
/** rafter brackets under the eave every sp m along each side of local rect (wall at offset 0, eave out to over) */
export function brackets(buf, fr, a0, a1, b0, b1, y, over, sp = 2.4) {
  const F = rfaces(fr, a0, a1, b0, b1);
  for (const f of [F.n, F.e, F.s, F.w]) { const n = Math.max(1, Math.round(f.L / sp)); for (let i = 0; i <= n; i++) { const s = (f.L * i) / n; fBox(buf, f, s - 0.08, s + 0.08, 0, over - 0.15, y - 0.45, y - 0.02); } }
}
/** full tiled hip roof (or hip-on-flat when y1 is reached first) over local rect with eave over, soffit, fascia */
export function hipRect(B, fr, a0, a1, b0, b1, y0, y1, { over = 0.9, pitch = 0.5, tile, flat, soffit, fas = true, fasMat } = {}) {
  const r = hipRoof(tile || B.tile, flat === undefined ? B.roofL : flat, fr, a0, a1, b0, b1, y0, y1, { over, pitch, soffit: soffit === undefined ? B.soffit : soffit });
  if (fas) fascia(fasMat || B.fascia, fr, a0, a1, b0, b1, y0 + 0.02, over, 0.22);
  return r;
}
/** ring roof (tiled band around a central light court): outer rect O, inner rect I ([a0,a1,b0,b1]), eaves at y0, ridge at yr */
export function ringRoof(Bt, fr, O, I, y0, yr, soffit) {
  const R = [(O[0] + I[0]) / 2, (O[1] + I[1]) / 2, (O[2] + I[2]) / 2, (O[3] + I[3]) / 2];
  const C = (r) => [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]];
  const W = (p, y) => { const q = fr.P(p[0], p[1]); return [q[0], y, q[1]]; };
  const o = C(O), i = C(I), r = C(R);
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4, L = Math.hypot(o[k1][0] - o[k][0], o[k1][1] - o[k][1]), sl = Math.hypot(Math.abs(o[k][0] - r[k][0]), yr - y0);
    Bt.q(W(o[k], y0), W(o[k1], y0), W(r[k1], yr), W(r[k], yr), 1, 1, [[0, 0], [L, 0], [L, sl], [0, sl]]);
    const Li = Math.hypot(i[k1][0] - i[k][0], i[k1][1] - i[k][1]);
    Bt.q(W(i[k1], y0), W(i[k], y0), W(r[k], yr), W(r[k1], yr), 1, 1, [[0, 0], [Li, 0], [Li, sl], [0, sl]]);
  }
  if (soffit) { for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; soffit.q(W(o[k], y0 - 0.01), W(i[k], y0 - 0.01), W(i[k1], y0 - 0.01), W(o[k1], y0 - 0.01), 0.5, 0.5); } }
}
/** flat roof membrane over a world ring at y */
export const membrane = (buf, ring, y) => fillPoly(buf, ring, y, 0.25);
/** rooftop clutter: AHUs, fans, ducts inside local rect, seeded */
export function rooftop(B, fr, R, a0, a1, b0, b1, y, n = 4, { stacks = 0, big = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const w = (1.5 + R() * 3) * big, d = (1.2 + R() * 2.2) * big, h = 0.8 + R() * 1.4 * big;
    const a = a0 + w / 2 + R() * Math.max(0.1, a1 - a0 - w), b = b0 + d / 2 + R() * Math.max(0.1, b1 - b0 - d);
    lbox(B.metal, fr, a - w / 2, a + w / 2, b - d / 2, b + d / 2, y, y + h);
    if (R() < 0.5) { const p = fr.P(a + w * 0.2, b); vCyl(B.dmetal, p[0], p[1], 0.45, y + h, y + h + 0.35, 10); }
  }
  for (let i = 0; i < stacks; i++) { const p = fr.P(a0 + R() * (a1 - a0), b0 + R() * (b1 - b0)); vCyl(B.white, p[0], p[1], 0.32, y, y + 2.6 + R() * 1.2, 10); vCyl(B.white, p[0], p[1], 0.38, y, y + 0.5, 10); }
}

// ---------------------------------------------------------------- massing solver
const inP = (x, z, poly) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[j], [c, d] = poly[i]; if ((b > z) !== (d > z) && x < ((c - a) * (z - b)) / (d - b) + a) r = !r; } return r; };
/**
 * Blocks of one building (local rings, tops in one datum). Every block edge is split into ~1 m samples; where another block sits
 * outside the edge the wall starts at that block's top (or is skipped when it is as tall), elsewhere it starts below the
 * terrain (ground(x,z) in the same datum). Runs get windows from the block's spec rows, bands, coping, an inner parapet face
 * and a flat membrane roof (top - par) unless block.roof === false.
 * block: { id, ring: [[a,b]...], top, par = 0.9, roof, spec: {} | (info) => {} }
 * spec: { mat, k, W, rows: [[y0, y1, winOpts]], bay = 3, ww = 1.8, margin = 1, bands, cope, copeMat, win, roofMat,
 *         holes(info) -> rects [s0,y0,s1,y1], after(info, wins), winOk(info, s) -> bool, wall: false (skip the run) }
 * info: { block, f, s0, s1, nb, yLo, gMax, edge: i, dir: 'n'|'e'|'s'|'w', mid: [a,b] }
 */
export function massing(B, fr, blocks, { ground = () => 0, step = 1 } = {}) {
  const W = blocks.map((bl) => bl.ring.map(([a, b]) => fr.P(a, b)));
  const runs = [];
  blocks.forEach((bl, bi) => {
    const ring = W[bi], n = ring.length, par = bl.par ?? 0.9;
    for (let i = 0; i < n; i++) {
      const A = ring[i], Bq = ring[(i + 1) % n], f = makeFace(A, Bq, ring);
      if (f.L < 0.2) continue;
      const ns = Math.max(1, Math.round(f.L / step)), sm = [];
      for (let k = 0; k < ns; k++) {
        const s = ((k + 0.5) * f.L) / ns, p = f.P(s, 0, 0.45), pl = fr.L(p[0], p[2]);
        let nb = -Infinity, np = 0; blocks.forEach((o, oi) => { if (oi !== bi && inP(pl[0], pl[1], o.ring) && o.top > nb) { nb = o.top; np = o.roof === false ? 0 : o.par ?? 0.9; } });
        const g = ground(p[0], p[2]);
        sm.push({ s, nb, np, g });
      }
      const q0 = f.P(f.L / 2, 0, 0), q1 = f.P(f.L / 2, 0, 1), l0 = fr.L(q0[0], q0[2]), l1 = fr.L(q1[0], q1[2]), na = l1[0] - l0[0], nbb = l1[1] - l0[1];
      const dir = Math.abs(na) > Math.abs(nbb) ? (na > 0 ? 'e' : 'w') : (nbb > 0 ? 's' : 'n');
      let k0 = 0;
      for (let k = 1; k <= ns; k++) {
        if (k < ns && (sm[k].nb === sm[k0].nb || Math.abs(sm[k].nb - sm[k0].nb) < 0.05)) continue;
        const s0 = (k0 * f.L) / ns, s1 = (k * f.L) / ns, nb = sm[k0].nb, gs = sm.slice(k0, k).map((q) => q.g);
        const gMin = Math.min(...gs), gMax = Math.max(...gs), yLo = nb > -Infinity ? nb - sm[k0].np : gMin - 0.7;
        k0 = k;
        if ((nb > -Infinity ? nb : yLo) >= bl.top - 0.02) continue;
        const sa = (s0 + s1) / 2, mp = f.P(sa, 0, 0), mid = fr.L(mp[0], mp[2]);
        const info = { block: bl, f, s0, s1, nb, yLo, gMax: nb > -Infinity ? nb : gMax, edge: i, dir, mid, top: bl.top, roofY: bl.top - par };
        runs.push(info);
        const sp = typeof bl.spec === 'function' ? bl.spec(info) : bl.spec;
        if (!sp || sp.wall === false) continue;
        const bay = sp.bay ?? 3, ww = sp.ww ?? 1.8, mg = sp.margin ?? 1, L = s1 - s0, wins = [];
        for (const [y0, y1, wo] of sp.rows || []) {
          if (y0 < info.gMax + 0.25 || y1 > bl.top - 0.2) continue;
          const rb = wo?.bay ?? bay, rw = wo?.ww ?? ww;
          let m = Math.floor((L - 2 * mg - rw) / rb) + 1; if (m < 1) continue;
          for (let j = 0; j < m; j++) { const c = s0 + L / 2 + (j - (m - 1) / 2) * rb; if (sp.winOk && !sp.winOk(info, c, y0)) continue; wins.push([c - rw / 2, y0, c + rw / 2, y1, wo]); }
        }
        const holes = sp.holes ? sp.holes(info) : [];
        const bands = (sp.bands || []).filter(([ya]) => ya > (nb > -Infinity ? nb : yLo) + 0.05 && ya < bl.top);
        wall(B, f, { s0, s1, y0: yLo, y1: bl.top, mat: sp.mat, k: sp.k ?? KB, W: sp.W, wins, holes, win: sp.win || {}, bands, bandMat: sp.bandMat, cope: sp.cope ?? 0.25, copeMat: sp.copeMat, par: par > 0 ? bl.top - par : null });
        if (sp.after) sp.after(info, wins);
      }
    }
    if (bl.roof !== false) membrane(bl.roofMat ? B[bl.roofMat] : B.roof, ring, bl.top - par);
  });
  return runs;
}

// ---------------------------------------------------------------- site
/** drape: every vertex the callback appends to any Buf of B gets H(x, z) added to its y (site geometry built at y above grade) */
export function drape(B, H, fn) {
  const bufs = Array.isArray(B) ? B : Object.values(B), n0 = new Map(bufs.map((b) => [b, b.p.length]));
  fn();
  for (const b of bufs) for (let i = n0.get(b); i < b.p.length; i += 3) b.p[i + 1] += H(b.p[i], b.p[i + 2]);
}
/** insert points every `step` m along a polyline (open) or ring (closed = true) so draped edges follow the ground */
export function densify(pts, step = 2, closed = false) {
  const out = [], n = pts.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
/** flat-topped sign / bed polygon helpers */
export function bed(B, ring, y = 0.05) { fillPoly(B.mulch, ring, y, 0.25); }
export function walk(B, pts, w, y = 0.04, mat) { ribbon(mat || B.conc, pts, w, y, 0.25); }
/** shrub blobs on a grid of points */
export function shrubs(buf, R, pts, r = 0.5) { for (const [x, z, s = 1] of pts) { const rr = r * s * (0.8 + R() * 0.4); blob(buf, [x, rr * 0.7, z], rr, rr * 0.8, rr, R); } }
/** conical evergreen (arborvitae / juniper) */
export function cone(buf, x, z, r, h, y = 0) { vCyl(buf, x, z, r, y, y + h, 8, undefined, 0.05); }
export { fq, fRevS, fRevY, fBox, xBox, tube, vCyl, blob, fillPoly, makeFace, steelWindow, reveals, holey };
