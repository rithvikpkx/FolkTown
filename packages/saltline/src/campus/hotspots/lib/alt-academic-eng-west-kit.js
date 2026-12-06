// alt/academic-eng west kit (hagle.js, bechtel.js): a private copy of g4-west-kit.js (shared, not edited) plus photo-matched
// canvas textures with generated normal maps (running-bond brick, stacked limestone, metal panels, triangle pavers, banners).
// Originally: G4 west kit (honors.js, hagle.js, bechtel.js, bcc.js): materials, canvas textures, and merged-geometry builders in world coordinates.
// Conventions: x east, z south, y up, metres. A "face" is a wall line a->b ([x,z]) with an outward normal n; P(s, y, o) = point s m along the wall, y up, o m out.
// Buf.q(P(s0,y0), P(s1,y0), P(s1,y1), P(s0,y1)) gives normal (-tz, tx) = n, so faces are built with n = (-tz, tx) and flipped by an inPoly test when a ring is given.
// Every builder writes into a per-material Buf (near) or a far Buf; kit.finish() turns them into one mesh per material and a near/far LOD switch.
import { BoxGeometry, CanvasTexture, Color, EquirectangularReflectionMapping, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, DoubleSide, RepeatWrapping, SRGBColorSpace } from 'three';
import { Buf, fillPoly, inPoly, rng, tex } from './common.js';
import { parallaxGlassMaterial, clearArchGlassMaterial } from './glass.js';
import { sharedTex } from './g7-extras-kit.js'; // world: content-keyed canvas cache

export const TEX = 'hifi/g4-west/';
const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const ctex = (c, srgb = true) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = SRGBColorSpace; return t; };
const hasDoc = typeof document !== 'undefined';
export const QS = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();

// ---------------- canvas textures ----------------
// ashlar: blocks bw x bh m on a tile of `tile` m; joints darker; per-block tone variation and fine speckle (limestone / cast stone)
export function ashlarTex({ base = [216, 208, 192], tile = 4, bw = 1.33, bh = 0.67, joint = 0.012, vary = 10, seed = 3, px = 512, bond = 0.5 } = {}) {
  return once('ashlar' + base + tile + bw + bh + seed, () => {
    const R = rng(seed), c = cv(px, px), g = c.getContext('2d'), s = px / tile;
    g.fillStyle = `rgb(${base.map((v) => v - 40).join(',')})`; g.fillRect(0, 0, px, px);
    const rows = Math.round(tile / bh), cols = Math.round(tile / bw);
    for (let r = 0; r < rows; r++) for (let k = -1; k <= cols; k++) {
      const x = (k + (r % 2 ? bond : 0)) * (px / cols), y = r * (px / rows), q = (R() - 0.5) * vary;
      g.fillStyle = `rgb(${base.map((v) => Math.round(v + q)).join(',')})`; g.fillRect(x + joint * s, y + joint * s, px / cols - 2 * joint * s, px / rows - 2 * joint * s);
    }
    const im = g.getImageData(0, 0, px, px), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '90,80,60' : '255,250,240'},0.035)`; g.beginPath(); g.ellipse(R() * px, R() * px, 20 + R() * 60, 10 + R() * 40, R() * 3, 0, 7); g.fill(); }
    return ctex(c);
  });
}
// asphalt shingles, 2 m tile: 14 courses, staggered tabs, charcoal with blend variation
export function shingleTex({ base = [62, 60, 60], seed = 7 } = {}) {
  return once('shingle' + base, () => {
    const R = rng(seed), c = cv(512, 512), g = c.getContext('2d'), rows = 14, rh = 512 / rows, tw = 512 / 6;
    g.fillStyle = '#1e1d1d'; g.fillRect(0, 0, 512, 512);
    for (let r = 0; r < rows; r++) for (let k = -1; k < 7; k++) {
      const x = k * tw + (r % 2 ? tw / 2 : 0) + (R() - 0.5) * 8, q = (R() - 0.5) * 22;
      g.fillStyle = `rgb(${base.map((v) => Math.round(v + q)).join(',')})`; g.fillRect(x + 1, r * rh + 1, tw - 2, rh - 2);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 1, r * rh + rh - 4, tw - 2, 3);
    }
    const im = g.getImageData(0, 0, 512, 512), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 30; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(im, 0, 0); return ctex(c);
  });
}
// metal panels: panel pw x ph m, tile 4 m, light seams; ribs = horizontal corrugation count per panel (0 = flat panels)
export function panelTex({ base = [186, 190, 194], pw = 1.0, ph = 2.0, ribs = 0, seed = 5 } = {}) {
  return once('panel' + base + pw + ph + ribs, () => {
    const R = rng(seed), c = cv(512, 512), g = c.getContext('2d'), s = 512 / 4;
    g.fillStyle = `rgb(${base.map((v) => v - 50).join(',')})`; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 4; y += ph) for (let x = 0; x < 4; x += pw) {
      const q = (R() - 0.5) * 10; g.fillStyle = `rgb(${base.map((v) => Math.round(v + q)).join(',')})`; g.fillRect(x * s + 1.5, y * s + 1.5, pw * s - 3, ph * s - 3);
      if (ribs) for (let k = 0; k < ribs; k++) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x * s + 1.5, (y + (k + 0.5) * (ph / ribs)) * s, pw * s - 3, 2); }
      const gr = g.createLinearGradient(x * s, y * s, x * s, (y + ph) * s); gr.addColorStop(0, 'rgba(255,255,255,.08)'); gr.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = gr; g.fillRect(x * s, y * s, pw * s, ph * s);
    }
    return ctex(c);
  });
}
// scored concrete sidewalk, 4 m tile, 1.5 m squares
export function sidewalkTex() {
  return once('sidewalk', () => {
    const R = rng(9), c = cv(512, 512), g = c.getContext('2d');
    g.fillStyle = '#b9b6ae'; g.fillRect(0, 0, 512, 512);
    const im = g.getImageData(0, 0, 512, 512), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n - 2; }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(${R() < 0.6 ? '80,78,70' : '240,238,230'},0.05)`; g.beginPath(); g.ellipse(R() * 512, R() * 512, 30 + R() * 80, 20 + R() * 50, R() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(60,58,54,.55)'; for (let k = 0; k < 4; k++) { g.fillRect(k * 128, 0, 2, 512); g.fillRect(0, k * 128, 512, 2); }
    return ctex(c);
  });
}
// equirect sky for glass reflections: gradient sky, light clouds, a dark ground band with building silhouettes at the horizon
export function skyEnv() {
  return once('sky', () => {
    if (!hasDoc) return null;
    const R = rng(21), c = cv(1024, 512), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#3f6fb0'); gr.addColorStop(0.75, '#9fbcdc'); gr.addColorStop(1, '#dfe7ee'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(R() * 1024, 60 + R() * 150, 40 + R() * 90, 8 + R() * 18, 0, 0, 7); g.fill(); }
    const gg = g.createLinearGradient(0, 256, 0, 512); gg.addColorStop(0, '#6c6a62'); gg.addColorStop(1, '#3a3a36'); g.fillStyle = gg; g.fillRect(0, 256, 1024, 256);
    for (let x = 0; x < 1024;) { const w = 20 + R() * 70, h = 6 + R() * 40; g.fillStyle = R() < 0.5 ? '#7a5446' : '#5d6168'; g.fillRect(x, 256 - h, w, h + 2); x += w + R() * 30; }
    for (let x = 0; x < 1024; x += 6 + R() * 30) { g.fillStyle = 'rgba(40,70,40,.5)'; g.beginPath(); g.arc(x, 250, 6 + R() * 14, 0, 7); g.fill(); }
    const t = new CanvasTexture(c); t.mapping = EquirectangularReflectionMapping; t.colorSpace = SRGBColorSpace; return t;
  });
}
// ornamental grass tuft (alpha-tested blades), used on crossed quads
export function grassTex({ col = [176, 152, 102], seed = 13 } = {}) {
  return once('grass' + col, () => {
    const R = rng(seed), c = cv(128, 128), g = c.getContext('2d');
    for (let i = 0; i < 90; i++) { const x0 = 64 + (R() - 0.5) * 30, x1 = 64 + (R() - 0.5) * 130, y1 = 4 + R() * 50, q = (R() - 0.5) * 50; g.strokeStyle = `rgb(${col.map((v) => Math.round(v + q)).join(',')})`; g.lineWidth = 1.5 + R() * 2; g.beginPath(); g.moveTo(x0, 128); g.quadraticCurveTo((x0 + x1) / 2, 60, x1, y1); g.stroke(); }
    const t = ctex(c); t.wrapS = t.wrapT = 1001; return t;
  });
}
// a text sign on a transparent canvas (letters only); returns a CanvasTexture and its aspect
export function textTex(text, { font = 'bold 120px "Trajan Pro", Georgia, serif', color = '#e8e2d2', h = 160, pad = 20, stroke = null, bg = null, spacing = 0 } = {}) {
  return once('text' + text + font + color + bg, () => {
    const c0 = cv(16, 16).getContext('2d'); c0.font = font; const w = Math.ceil(c0.measureText(text).width + spacing * text.length) + pad * 2;
    const c = cv(w, h), g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.font = font; g.textBaseline = 'middle'; g.fillStyle = color; if ('letterSpacing' in g) g.letterSpacing = spacing + 'px';
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 6; g.strokeText(text, pad, h / 2); } g.fillText(text, pad, h / 2);
    const t = ctex(c); t.wrapS = t.wrapT = 1001; return { t, aspect: w / h };
  });
}

// ---------------- materials ----------------
export function materials(extra = {}) {
  const T = (f, o) => once('tex:' + f, () => tex(TEX + f, o));
  const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const alum = S({ color: 0xbec3c8, metalness: 0.68, roughness: 0.30, envMapIntensity: 1.0 });
  alum.userData.campusProbe = true;
  const panel = S({ map: panelTex(), metalness: 0.55, roughness: 0.34, envMapIntensity: 1.0 });
  panel.userData.campusProbe = true;
  const lazy = (k, f) => () => once('mat:' + k, f); // scan-textured bricks load only when a module asks for them
  const lz = {
    brickRed: lazy('brickRed', () => S({ map: T('brick-red.jpg'), normalMap: T('brick-red-n.jpg', { srgb: false }), roughness: 0.9, color: 0xffffff })),
    brickOrange: lazy('brickOrange', () => S({ map: T('brick-orange.jpg'), normalMap: T('brick-orange-n.jpg', { srgb: false }), roughness: 0.9 })),
    brickBrown: lazy('brickBrown', () => S({ map: T('brick-orange.jpg'), normalMap: T('brick-orange-n.jpg', { srgb: false }), roughness: 0.9, color: 0xc88f80 })),
    brickDeep: lazy('brickDeep', () => S({ map: T('brick-red.jpg'), normalMap: T('brick-red-n.jpg', { srgb: false }), roughness: 0.9, color: 0xb88a80 })),
  };
  const M = {
    get brickRed() { return lz.brickRed(); },
    get brickOrange() { return lz.brickOrange(); },
    get brickBrown() { return lz.brickBrown(); },
    get brickDeep() { return lz.brickDeep(); },
    stone: S({ map: ashlarTex(), roughness: 0.85 }),
    caststone: S({ map: ashlarTex({ base: [206, 185, 146], bw: 1.0, bh: 0.5, seed: 4 }), roughness: 0.85 }),
    trim: S({ color: 0xd6cfbf, roughness: 0.8 }),
    glass: parallaxGlassMaterial({ color: 0x7b92a6, room: [3.4, 3.6, 5.2], lit: 0.58, strength: 1.05, fresnel: 1.1, seed: 11, name: 'g4_parallax_glass' }),
    glassDark: parallaxGlassMaterial({ color: 0x425260, room: [3.2, 3.6, 5.0], lit: 0.42, strength: 0.85, fresnel: 1.25, seed: 23, name: 'g4_parallax_glass_dark' }),
    glassWarm: parallaxGlassMaterial({ color: 0x9aa8b4, room: [3.6, 4.0, 5.5], lit: 0.72, warm: [1.0, 0.82, 0.52], cool: [0.95, 0.86, 0.68], wall: [0.68, 0.62, 0.52], strength: 1.2, fresnel: 1.0, seed: 37, name: 'g4_parallax_glass_warm' }),
    glassClear: clearArchGlassMaterial({ tint: 0xc8dcd6, minAlpha: 0.10, maxAlpha: 0.78, envMapIntensity: 1.5, name: 'g4_clear_glass' }),
    frame: S({ color: 0x2f3236, metalness: 0.5, roughness: 0.45 }),
    alum,
    panel,
    dark: S({ color: 0x2a2b2d, metalness: 0.3, roughness: 0.6 }),
    shingle: S({ map: shingleTex(), roughness: 0.95 }),
    roofFlat: S({ color: 0xcfcfcb, roughness: 0.95 }),
    wood: S({ color: 0xa8673a, roughness: 0.7 }),
    iron: S({ color: 0x1b1c1e, metalness: 0.6, roughness: 0.5 }),
    lampGlass: S({ color: 0xfff4dc, emissive: 0x5a5040, roughness: 0.3 }),
    blueLight: S({ color: 0x44aaff, emissive: 0x1f88ff, emissiveIntensity: 2.0, roughness: 0.25 }),
    hydrant: S({ color: 0xdcb422, metalness: 0.3, roughness: 0.45 }),
    walk: S({ map: sidewalkTex(), roughness: 0.95, ...POFF }),
    pave: S({ color: 0xa9a49a, roughness: 0.95, ...POFF }),
    mulch: S({ color: 0x3d2c22, roughness: 1, ...POFF }),
    shrub: S({ color: 0x3f5a2c, roughness: 1 }),
    grass: S({ map: grassTex(), alphaTest: 0.45, roughness: 1 }),
    grassGreen: S({ map: grassTex({ col: [92, 112, 58], seed: 14 }), alphaTest: 0.45, roughness: 1 }),
    lawn: S({ color: 0x6f8240, roughness: 1, ...POFF }),
    white: S({ color: 0xe9e7e1, roughness: 0.6 }),
    interior: S({ color: 0xe8dcc0, emissive: 0x30281c, roughness: 0.9 }),
    ...extra,
  };
  return M;
}

// ---------------- geometry kit ----------------
export class Kit {
  constructor(M) { this.M = M; this.B = {}; this.F = {}; this.extra = []; }
  b(k) { if (!this.M[k]) throw new Error('no material ' + k); return (this.B[k] ??= new Buf(this.M[k])); }
  f(k) { return (this.F[k] ??= new Buf(this.M[k])); }
  // face from wall line a->b; ring (optional) makes n point out of the ring
  face(a, b, ring) {
    let L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
    if (ring) { const mx = (a[0] + b[0]) / 2 - tz * 0.3, mz = (a[1] + b[1]) / 2 + tx * 0.3; if (inPoly(mx, mz, ring)) { [a, b] = [b, a]; tx = -tx; tz = -tz; } }
    return { a, b, L, t: [tx, tz], n: [-tz, tx], P: (s, y, o = 0) => [a[0] + tx * s - tz * o, y, a[1] + tz * s + tx * o] };
  }
  // part of a face from s0 to s1 (same direction / normal), optionally pushed out by o
  sub(f, s0, s1, o = 0) { const a = f.P(s0, 0, o), b = f.P(s1, 0, o); return this.face([a[0], a[2]], [b[0], b[2]]); }
  // station of a world point along a face
  sAt(f, x, z) { return (x - f.a[0]) * f.t[0] + (z - f.a[1]) * f.t[1]; }
  quad(buf, f, s0, y0, s1, y1, o = 0, k = 1, u0 = 0) { buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), k, k, [[(s0 + u0) * k, y0 * k], [(s1 + u0) * k, y0 * k], [(s1 + u0) * k, y1 * k], [(s0 + u0) * k, y1 * k]]); }
  // wall between y0..y1 with rectangular holes [s0,y0,s1,y1]; cells merged along each row
  wall(key, f, y0, y1, k = 1, holes = [], o = 0, u0 = 0, far = false) {
    const buf = far ? this.f(key) : this.b(key);
    const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > 0 && h[0] < f.L);
    if (!hs.length) return this.quad(buf, f, 0, y0, f.L, y1, o, k, u0);
    const xs = [...new Set([0, f.L, ...hs.flatMap((h) => [Math.max(0, h[0]), Math.min(f.L, h[2])])])].sort((a, b) => a - b);
    const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((a, b) => a - b);
    for (let j = 0; j + 1 < ys.length; j++) {
      const cy = (ys[j] + ys[j + 1]) / 2; let start = null;
      for (let i = 0; i + 1 <= xs.length; i++) {
        const open = i + 1 < xs.length && !hs.some((h) => (xs[i] + xs[i + 1]) / 2 > h[0] && (xs[i] + xs[i + 1]) / 2 < h[2] && cy > h[1] && cy < h[3]);
        if (open && start === null) start = xs[i];
        if (!open && start !== null) { this.quad(buf, f, start, ys[j], xs[i], ys[j + 1], o, k, u0); start = null; }
      }
    }
  }
  // closed block proud of a face: from offset o0 to o1 (front), back omitted
  slab(key, f, s0, y0, s1, y1, o0, o1, k = 1, far = false) {
    const B = far ? this.f(key) : this.b(key), P = f.P;
    this.quad(B, f, s0, y0, s1, y1, o1, k);
    B.q(P(s0, y1, o1), P(s1, y1, o1), P(s1, y1, o0), P(s0, y1, o0), k, k); B.q(P(s0, y0, o0), P(s1, y0, o0), P(s1, y0, o1), P(s0, y0, o1), k, k);
    B.q(P(s0, y0, o0), P(s0, y0, o1), P(s0, y1, o1), P(s0, y1, o0), k, k); B.q(P(s1, y0, o1), P(s1, y0, o0), P(s1, y1, o0), P(s1, y1, o1), k, k);
  }
  // recessed window: glass at -dep, reveals, frame + mullion grid, sill/lintel
  win(f, s0, y0, s1, y1, o = {}) {
    const { dep = 0.2, cols = 1, rows = 1, fw = 0.06, frame = 'frame', rev = 'trim', glass = 'glass', sill = 'trim', lintel = null, sillH = 0.12, sillO = 0.07, lintH = 0.3, colsAt = null, rowsAt = null, interior = 0 } = o;
    const B = this.b(glass), P = f.P;
    this.quad(B, f, s0, y0, s1, y1, -dep);
    if (interior && this.M[glass]?.transparent) this.quad(this.b('interior'), f, s0 + 0.1, y0, s1 - 0.1, y0 + (y1 - y0) * interior, -dep - 1.2); // lit ceiling/back wall hint (only when glass is transparent)
    if (dep > 0.01) { const R = this.b(rev); R.q(P(s0, y0, 0), P(s0, y0, -dep), P(s0, y1, -dep), P(s0, y1, 0)); R.q(P(s1, y0, -dep), P(s1, y0, 0), P(s1, y1, 0), P(s1, y1, -dep)); R.q(P(s0, y1, 0), P(s0, y1, -dep), P(s1, y1, -dep), P(s1, y1, 0)); R.q(P(s0, y0, -dep), P(s0, y0, 0), P(s1, y0, 0), P(s1, y0, -dep)); }
    const d = -dep, fo = d + 0.05;
    const fr = (a0, b0, a1, b1) => this.slab(frame, f, a0, b0, a1, b1, d, fo);
    fr(s0, y0, s0 + fw, y1); fr(s1 - fw, y0, s1, y1); fr(s0, y0, s1, y0 + fw); fr(s0, y1 - fw, s1, y1);
    const cs = colsAt || Array.from({ length: cols - 1 }, (_, i) => s0 + ((i + 1) * (s1 - s0)) / cols);
    const rs = rowsAt || Array.from({ length: rows - 1 }, (_, i) => y0 + ((i + 1) * (y1 - y0)) / rows);
    for (const c of cs) fr(c - fw / 2, y0, c + fw / 2, y1);
    for (const r of rs) fr(s0, r - fw / 2, s1, r + fw / 2);
    if (sill) this.slab(sill, f, s0 - 0.08, y0 - sillH, s1 + 0.08, y0, 0, sillO);
    if (lintel) this.slab(lintel, f, s0 - 0.1, y1, s1 + 0.1, y1 + lintH, 0, 0.03);
  }
  // world-axis or oriented box from a ring of 4 corners (closed prism, top + bottom)
  prism(key, ring, y0, y1, k = 1, { top = true, bottom = false, far = false, u0 = 0 } = {}) {
    const B = far ? this.f(key) : this.b(key); let acc = u0;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4) continue; B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], k, k, [[acc * k, y0 * k], [(acc + L) * k, y0 * k], [(acc + L) * k, y1 * k], [acc * k, y1 * k]]); acc += L; }
    if (top) fillPoly(B, ring, y1, k); if (bottom) fillPoly(B, ring, y0, k);
  }
  box(key, x0, y0, z0, x1, y1, z1, k = 1, far = false) { this.prism(key, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, k, { far, bottom: y0 > 0.05 }); }
  // oriented rectangle helpers: r = {c:[x,z], u:[ux,uz] unit, L, W}; local (a along u, b along v=(-uz,ux))
  rpt(r, a, b) { return [r.c[0] + r.u[0] * a - r.u[1] * b, r.c[1] + r.u[1] * a + r.u[0] * b]; }
  rring(r, ea = 0, eb = 0) { const a = r.L / 2 + ea, b = r.W / 2 + eb; return [this.rpt(r, -a, -b), this.rpt(r, a, -b), this.rpt(r, a, b), this.rpt(r, -a, b)]; }
  obox(key, r, y0, y1, k = 1, far = false) { this.prism(key, this.rring(r), y0, y1, k, { far, bottom: y0 > 0.05 }); }
  // cylinder / arc wall (segments), optional caps; a0..a1 radians measured from +x toward +z
  cyl(key, cx, cz, R, y0, y1, n = 16, { a0 = 0, a1 = Math.PI * 2, top = true, k = 1, far = false } = {}) {
    const B = far ? this.f(key) : this.b(key), pts = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); }
    let acc = 0;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], k, k, [[acc * k, y0 * k], [(acc + L) * k, y0 * k], [(acc + L) * k, y1 * k], [acc * k, y1 * k]]); acc += L; }
    if (top) fillPoly(B, a1 - a0 >= 6.28 ? pts.slice(0, n) : [[cx, cz], ...pts], y1, k);
    return pts;
  }
  // pitched roof over an oriented rectangle r: ridge along r.u. ends: 'gable' | 'hip' per end [a-, a+]. top caps the height (flat top / mansard).
  roof(r, { eave, pitch = 45, top = Infinity, ov = 0.45, ends = ['gable', 'gable'], mat = 'shingle', wall = 'brickRed', wallK = 1, fascia = 'dark', far = true, gov = 0.25, soffit = true } = {}) {
    const tn = Math.tan((pitch * Math.PI) / 180), W2 = r.W / 2, L2 = r.L / 2;
    const yt = Math.min(top, eave + W2 * tn), d = (yt - eave) / tn, y0 = eave - ov * tn;
    const ea = ends.map((e) => (e === 'hip' ? L2 + ov : L2 + gov)), ia = ends.map((e) => (e === 'hip' ? Math.max(0, L2 - d) : L2 + gov));
    const O = (s, a, b, y) => { const p = this.rpt(r, a * s, b); return [p[0], y, p[1]]; };
    const Bs = [this.b(mat)]; if (far) Bs.push(this.f(mat));
    const slopeLen = Math.hypot(d + ov, yt - y0);
    for (const B of Bs) for (const sb of [-1, 1]) { // long sides
      const a = O(1, -ea[0], sb * (W2 + ov), y0), b = O(1, ea[1], sb * (W2 + ov), y0), c = O(1, ia[1], sb * (W2 - d), yt), dd = O(1, -ia[0], sb * (W2 - d), yt);
      const wl = ea[0] + ea[1];
      B.q(a, b, c, dd, 1, 1, [[0, 0], [wl * 0.5, 0], [(ea[0] + ia[1]) * 0.5, slopeLen * 0.5], [(ea[0] - ia[0]) * 0.5, slopeLen * 0.5]]);
    }
    for (let e = 0; e < 2; e++) {
      const s = e ? 1 : -1;
      if (ends[e] === 'hip') { for (const B of Bs) { const a = O(s, ea[e], -(W2 + ov), y0), b = O(s, ea[e], W2 + ov, y0), c = O(s, ia[e], W2 - d, yt), dd = O(s, ia[e], -(W2 - d), yt); const hl = Math.hypot(ea[e] - ia[e], yt - y0); B.q(a, b, c, dd, 1, 1, [[0, 0], [(W2 + ov) , 0], [(W2 + ov + W2 - d) * 0.5, hl * 0.5], [(W2 + ov - W2 + d) * 0.5, hl * 0.5]]); } }
      else { // vertical gable wall in the wall plane (a = ±L2), from eave to the ridge / flat top
        const WB = [this.b(wall)]; if (far) WB.push(this.f(wall));
        for (const B of WB) {
          const a = O(s, L2, -W2, eave), b = O(s, L2, W2, eave), c = O(s, L2, W2 - d, yt), dd = O(s, L2, -(W2 - d), yt), k = wallK;
          B.q(a, b, c, dd, k, k, [[0, eave * k], [r.W * k, eave * k], [(r.W - d) * k, yt * k], [d * k, yt * k]]);
        }
        // rake trim (barge board) along both slopes of the gable
        const tb = this.b(fascia);
        for (const sb of [-1, 1]) { const p0 = O(s, L2 + gov, sb * (W2 + ov), y0), p1 = O(s, L2 + gov, sb * (W2 - d), yt); tb.q(p0, p1, [p1[0], p1[1] - 0.3, p1[2]], [p0[0], p0[1] - 0.3, p0[2]]); }
      }
    }
    if (W2 - d > 0.02) { // flat top (membrane)
      const ring = [O(1, -ia[0], -(W2 - d), yt), O(1, ia[1], -(W2 - d), yt), O(1, ia[1], W2 - d, yt), O(1, -ia[0], W2 - d, yt)].map((p) => [p[0], p[2]]);
      fillPoly(this.b('roofFlat'), ring, yt, 0.3); if (far) fillPoly(this.f('roofFlat'), ring, yt, 0.3);
    }
    if (soffit) { // soffit + fascia along the long sides (and hip ends)
      const fb = this.b(fascia);
      for (const sb of [-1, 1]) {
        const a = O(1, -ea[0], sb * (W2 + ov), y0), b = O(1, ea[1], sb * (W2 + ov), y0), aw = O(1, -ea[0], sb * W2, y0), bw = O(1, ea[1], sb * W2, y0);
        fb.q(aw, bw, b, a); fb.q(a, b, [b[0], y0 - 0.28, b[2]], [a[0], y0 - 0.28, a[2]]);
      }
      for (let e = 0; e < 2; e++) if (ends[e] === 'hip') { const s = e ? 1 : -1, a = O(s, ea[e], -(W2 + ov), y0), b = O(s, ea[e], W2 + ov, y0), aw = O(s, L2, -(W2 + ov), y0), bw = O(s, L2, W2 + ov, y0); fb.q(aw, bw, b, a); fb.q(a, b, [b[0], y0 - 0.28, b[2]], [a[0], y0 - 0.28, a[2]]); }
    }
    return { yt, d, y0, tn };
  }
  // dormer on the long side sb (±1) of roof rect r at position a (centre along u), width w, window height wh
  dormer(r, rf, sb, a, w, { eave, wh = 1.5, set = 0.6, clad = 'dark', cap = 'shingle', win = {} } = {}) {
    const tn = rf.tn, bF = sb * (r.W / 2 - set), yb = eave + set * tn - 0.05, yT = yb + wh + 0.5, bIn = sb * (r.W / 2 - (yT - eave) / tn - 0.1);
    const p = (aa, bb) => this.rpt(r, aa, bb);
    const fF = this.face(p(a - w / 2, bF), p(a + w / 2, bF)); const out = fF.n[0] * (p(a, bF + sb)[0] - p(a, bF)[0]) + fF.n[1] * (p(a, bF + sb)[1] - p(a, bF)[1]) > 0 ? fF : this.face(p(a + w / 2, bF), p(a - w / 2, bF));
    const ws = 0.35, we = w - 0.35, wy0 = yb + 0.3, wy1 = wy0 + wh;
    this.wall(clad, out, yb, yT, 1, [[ws, wy0, we, wy1]]);
    this.win(out, ws, wy0, we, wy1, { dep: 0.08, cols: 2, sill: null, rev: clad, ...win });
    for (const s of [-1, 1]) { const f = this.face(p(a + (s * w) / 2, bF), p(a + (s * w) / 2, bIn)); this.quad(this.b(clad), f, 0, yb, f.L, yT); }
    // low hip cap
    this.roof({ c: p(a, (bF + bIn) / 2), u: r.u, L: w, W: Math.abs(bF - bIn) }, { eave: yT, pitch: 25, ov: 0.15, ends: ['hip', 'hip'], mat: cap, fascia: clad, far: false, top: yT + 0.5 });
  }
  // ornamental grass tuft: three crossed alpha quads
  tuft(x, z, r = 0.45, h = 0.9, key = 'grass') { const B = this.b(key); for (let j = 0; j < 3; j++) { const a = (j / 3) * Math.PI + x * 1.7, c = Math.cos(a) * r, s = Math.sin(a) * r; B.q([x - c, 0, z - s], [x + c, 0, z + s], [x + c, h, z + s], [x - c, h, z - s], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
  // Purdue-style lamp post (black fluted post, lantern head)
  lamp(x, z, h = 4.2) {
    this.cyl('iron', x, z, 0.16, 0, 0.6, 8); this.cyl('iron', x, z, 0.07, 0.6, h - 0.5, 6, { top: false });
    this.box('iron', x - 0.2, h - 0.55, z - 0.2, x + 0.2, h - 0.45, z + 0.2);
    this.box('lampGlass', x - 0.16, h - 0.45, z - 0.16, x + 0.16, h + 0.05, z + 0.16);
    this.box('iron', x - 0.22, h + 0.05, z - 0.22, x + 0.22, h + 0.15, z + 0.22); this.cyl('iron', x, z, 0.06, h + 0.15, h + 0.35, 6);
  }
  // black steel security bollard
  bollard(x, z, h = 0.92, r = 0.09) {
    this.cyl('iron', x, z, r * 1.15, 0, 0.06, 8);
    this.cyl('iron', x, z, r, 0.06, h - 0.04, 10);
    this.cyl('iron', x, z, r * 0.85, h - 0.04, h, 10);
  }
  // Purdue campus blue-light emergency phone column
  blueLightPhone(x, z) {
    this.box('iron', x - 0.14, 0, z - 0.14, x + 0.14, 2.15, z + 0.14);
    this.box('alum', x - 0.1, 1.1, z - 0.155, x + 0.1, 1.45, z + 0.155);
    this.cyl('blueLight', x, z, 0.11, 2.15, 2.42, 10);
    this.cyl('iron', x, z, 0.12, 2.42, 2.48, 10);
  }
  // yellow Purdue fire hydrant
  hydrant(x, z) {
    this.cyl('hydrant', x, z, 0.13, 0, 0.68, 10);
    this.cyl('hydrant', x, z, 0.16, 0.56, 0.64, 10);
    this.cyl('hydrant', x, z, 0.09, 0.68, 0.78, 8);
    this.box('hydrant', x - 0.18, 0.36, z - 0.06, x + 0.18, 0.48, z + 0.06);
  }
  // row of black U-loop bike racks along direction [dx, dz]
  bikeRack(x, z, dx = 1, dz = 0, count = 4, spacing = 0.85) {
    const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, nx = -uz, nz = ux;
    for (let i = 0; i < count; i++) {
      const cx = x + ux * (i - (count - 1) / 2) * spacing, cz = z + uz * (i - (count - 1) / 2) * spacing;
      for (const s of [-0.32, 0.32]) this.cyl('iron', cx + nx * s, cz + nz * s, 0.025, 0, 0.76, 6, { top: false });
      const p0 = [cx - nx * 0.34, cz - nz * 0.34], p1 = [cx + nx * 0.34, cz + nz * 0.34];
      this.prism('iron', [[p0[0] - ux * 0.025, p0[1] - uz * 0.025], [p1[0] - ux * 0.025, p1[1] - uz * 0.025], [p1[0] + ux * 0.025, p1[1] + uz * 0.025], [p0[0] + ux * 0.025, p0[1] + uz * 0.025]], 0.74, 0.80, 1, { bottom: true });
    }
  }
  // planar text sign facing along normal n at centre (x,y,z), width w; returns mesh (added to near group)
  sign(text, { x, y, z, n, w, opts = {}, mat = {} }) {
    const { t, aspect } = textTex(text, opts), h = w / aspect;
    const g = new BoxGeometry(w, h, 0.001); const m = new Mesh(g, new MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.3, roughness: 0.5, metalness: 0.2, ...mat }));
    m.position.set(x, y, z); m.rotation.y = Math.atan2(n[0], n[1]); this.extra.push(m); return m;
  }
  ribbonQ(key, pts, w, y = 0.04, k = 0.25) { const B = this.b(key); let acc = 0; for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-3) continue; const nx = (-(z1 - z0) / L) * (w / 2), nz = ((x1 - x0) / L) * (w / 2); B.tri([x0 + nx, y, z0 + nz], [x1 + nx, y, z1 + nz], [x1 - nx, y, z1 - nz], [x0 * k, z0 * k], [x1 * k, z1 * k], [(x1 - nx * 2) * k, (z1 - nz * 2) * k]); B.tri([x0 + nx, y, z0 + nz], [x1 - nx, y, z1 - nz], [x0 - nx, y, z0 - nz], [x0 * k, z0 * k], [(x1 - nx * 2) * k, (z1 - nz * 2) * k], [(x0 - nx * 2) * k, (z0 - nz * 2) * k]); acc += L; } }
  flat(key, ring, y = 0.03, k = 0.25) { fillPoly(this.b(key), ring, y, k); }
  // build meshes and the near/far switch; C = [x,z] centre for the distance test
  finish(id, C, FAR = 250, onCam = null) {
    const near = new Group(), far = new Group(); near.name = id + '-near'; far.name = id + '-far';
    for (const b of Object.values(this.B)) if (b.p.length) { const m = b.mesh(); if (b.mat.transparent) { m.castShadow = false; m.renderOrder = 2; } near.add(m); }
    for (const b of Object.values(this.F)) if (b.p.length) { const m = b.mesh(); if (b.mat.transparent) { m.castShadow = false; m.renderOrder = 2; } far.add(m); }
    for (const m of this.extra) near.add(m);
    const group = new Group(); group.name = id; group.add(near, far);
    const force = QS.get('far') === '1' ? 1 : QS.get('near') === '1' ? 0 : -1;
    far.visible = force === 1; near.visible = !far.visible;
    const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false; pump.name = id + '-lod';
    pump.onBeforeRender = (r, sc, cam) => { if (!cam || !cam.isPerspectiveCamera || cam.parent?.type === 'CubeCamera') return; if (onCam) onCam(cam); if (force >= 0) return; const dd = Math.hypot(cam.position.x - C[0], cam.position.z - C[1]), f = dd > FAR + (far.visible ? -15 : 0); far.visible = f; near.visible = !f; };
    group.add(pump);
    const tris = Object.values(this.B).reduce((s, b) => s + b.tris, 0) + this.extra.length * 12, trisFar = Object.values(this.F).reduce((s, b) => s + b.tris, 0);
    return { group, near, far, tris, trisFar, draws: near.children.length, drawsFar: far.children.length };
  }
}
export const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export { Color };

// ======================================================================================================================
// alt/academic-eng additions (photo-matched textures). All canvases <= 1024 px, cached per key.
// ======================================================================================================================
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
const rgb = (a, q = 0) => `rgb(${a.map((v) => clamp(v + q)).join(',')})`;
// tangent-space normal map from a height canvas (red channel = height); wraps at the edges so tiles stay seamless
export function normalFromHeight(hc, strength = 2) {
  const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const c = cv(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  const H = (x, y) => src[((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = (-dx / l) * 127.5 + 127.5; d[i + 1] = (dy / l) * 127.5 + 127.5; d[i + 2] = (1 / l) * 127.5 + 127.5; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return ctex(c, false);
}
const noise = (g, w, h, R, amp, warm = 0) => {
  const im = g.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * amp; d[i] += n + warm; d[i + 1] += n; d[i + 2] += n - warm; }
  g.putImageData(im, 0, 0);
};
// running-bond modular brick: tile x tile m, cols bricks x rows courses; per-brick colour from pal, light grey mortar.
// returns { map, normal }; UV scale k = 1 / tile.
export function brickRunTex({ key = 'b', pal, mortar = [170, 165, 156], tile = 2.4, cols = 12, rows = 36, seed = 31, px = 1024, joint = 0.011, flash = 0.18 } = {}) {
  return once('brickRun' + key, () => {
    const R = rng(seed), c = cv(px, px), g = c.getContext('2d'), hc = cv(px, px), hg = hc.getContext('2d');
    const s = px / tile, bw = px / cols, bh = px / rows, j = Math.max(2, joint * s);
    g.fillStyle = rgb(mortar); g.fillRect(0, 0, px, px); noise(g, px, px, R, 26);
    hg.fillStyle = '#383838'; hg.fillRect(0, 0, px, px);
    for (let r = 0; r < rows; r++) for (let k = -1; k <= cols; k++) {
      const x = (k + (r % 2 ? 0.5 : 0)) * bw, y = r * bh, p = pal[Math.floor(R() * pal.length)], q = (R() - 0.5) * 16;
      const x0 = x + j / 2, y0 = y + j / 2, w = bw - j, hh = bh - j;
      g.fillStyle = rgb(p, q); g.fillRect(x0, y0, w, hh);
      if (R() < flash) { const gr = g.createLinearGradient(x0, 0, x0 + w, 0); const e = R() < 0.5; gr.addColorStop(0, `rgba(40,22,14,${e ? 0.28 : 0})`); gr.addColorStop(1, `rgba(40,22,14,${e ? 0 : 0.28})`); g.fillStyle = gr; g.fillRect(x0, y0, w, hh); }
      g.fillStyle = 'rgba(255,240,220,.05)'; g.fillRect(x0, y0, w, hh * 0.35);
      const hv = 200 + R() * 40; hg.fillStyle = `rgb(${hv},${hv},${hv})`; hg.fillRect(x0, y0, w, hh);
      hg.fillStyle = `rgb(${hv - 25},${hv - 25},${hv - 25})`; hg.fillRect(x0 + 1, y0 + hh - 2, w - 2, 2);
    }
    noise(g, px, px, R, 22);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '30,20,14' : '235,215,190'},${0.05 + R() * 0.08})`; g.fillRect(R() * px, R() * px, 1 + R() * 3, 1 + R() * 2); }
    hg.filter = 'blur(0.6px)'; hg.drawImage(hc, 0, 0); hg.filter = 'none';
    return { map: ctex(c), normal: normalFromHeight(hc, 2.2) };
  });
}
// large sawn limestone / cast-stone panels: tile m square, panels bw x bh, bond offset per course; returns { map, normal }, k = 1/tile
export function stoneTex({ key = 's', base = [196, 188, 172], tile = 4.8, bw = 1.6, bh = 0.8, bond = 0.5, joint = 0.009, vary = 9, seed = 7, px = 1024, jointCol = null } = {}) {
  return once('stone' + key, () => {
    const R = rng(seed), c = cv(px, px), g = c.getContext('2d'), hc = cv(px, px), hg = hc.getContext('2d'), s = px / tile;
    const rows = Math.round(tile / bh), cols = Math.round(tile / bw), cw = px / cols, rh = px / rows, j = Math.max(1.5, joint * s);
    g.fillStyle = rgb(jointCol || base.map((v) => v - 46)); g.fillRect(0, 0, px, px);
    hg.fillStyle = '#404040'; hg.fillRect(0, 0, px, px);
    for (let r = 0; r < rows; r++) for (let k = -1; k <= cols; k++) {
      const x = (k + ((r % 2) ? bond : 0)) * cw, y = r * rh, q = (R() - 0.5) * vary * 2;
      g.fillStyle = rgb(base, q); g.fillRect(x + j / 2, y + j / 2, cw - j, rh - j);
      const gr = g.createLinearGradient(0, y, 0, y + rh); gr.addColorStop(0, 'rgba(255,250,240,.05)'); gr.addColorStop(1, 'rgba(70,60,45,.06)'); g.fillStyle = gr; g.fillRect(x + j / 2, y + j / 2, cw - j, rh - j);
      hg.fillStyle = '#d0d0d0'; hg.fillRect(x + j / 2, y + j / 2, cw - j, rh - j);
    }
    noise(g, px, px, R, 14, 1);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.6 ? '110,100,84' : '240,234,222'},${0.08 + R() * 0.1})`; g.beginPath(); g.arc(R() * px, R() * px, 0.6 + R() * 1.6, 0, 7); g.fill(); }
    for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '96,86,70' : '250,246,236'},0.04)`; g.beginPath(); g.ellipse(R() * px, R() * px, 20 + R() * 70, 8 + R() * 30, R() * 3, 0, 7); g.fill(); }
    hg.filter = 'blur(0.8px)'; hg.drawImage(hc, 0, 0); hg.filter = 'none';
    return { map: ctex(c), normal: normalFromHeight(hc, 1.6) };
  });
}
// flat metal panels with recessed seams (soffits, rainscreen): returns { map, normal }, k = 1/tile
export function seamPanelTex({ key = 'p', base = [184, 182, 176], tile = 4.8, pw = 0.6, ph = 2.4, vary = 6, seed = 5, px = 512, ribs = 0, dots = null } = {}) {
  return once('seam' + key, () => {
    const R = rng(seed), c = cv(px, px), g = c.getContext('2d'), hc = cv(px, px), hg = hc.getContext('2d'), s = px / tile;
    g.fillStyle = rgb(base, -55); g.fillRect(0, 0, px, px); hg.fillStyle = '#303030'; hg.fillRect(0, 0, px, px);
    for (let y = 0; y < tile - 1e-6; y += ph) for (let x = 0; x < tile - 1e-6; x += pw) {
      const q = (R() - 0.5) * vary * 2; g.fillStyle = rgb(base, q); g.fillRect(x * s + 1.5, y * s + 1.5, pw * s - 3, ph * s - 3);
      hg.fillStyle = '#c0c0c0'; hg.fillRect(x * s + 1.5, y * s + 1.5, pw * s - 3, ph * s - 3);
      if (ribs) for (let k = 0; k < ribs; k++) { const yy = (y + ((k + 0.5) * ph) / ribs) * s; g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x * s + 1.5, yy, pw * s - 3, 2); hg.fillStyle = '#e8e8e8'; hg.fillRect(x * s + 1.5, yy - 1, pw * s - 3, 2); }
    }
    if (dots) for (const [dx, dy] of dots) { g.fillStyle = '#fff8e6'; g.beginPath(); g.arc(dx * s, dy * s, 0.09 * s, 0, 7); g.fill(); g.strokeStyle = '#6a6862'; g.lineWidth = 2; g.stroke(); }
    noise(g, px, px, R, 8);
    // world: the height canvas depends only on px, tile, pw, ph and ribs (no rng, no colour), so equal seam layouts share one normal map
    return { map: ctex(c), normal: sharedTex(`west-kit:seamNrm:${px}:${tile}:${pw}:${ph}:${ribs}`, () => normalFromHeight(hc, 1.2)) };
  });
}
// whole-area triangle-paver intersection (Hagle hero photo): buff concrete, dense grey triangle grid in a central field, sparser
// scattered triangles towards the edges, saw-cut joints. W x H metres mapped onto uv 0..1.
export function triPaverTex({ key = 't', W = 13.4, H = 14.8, inset = 2.4, tri = 0.62, px = 1024, seed = 5 } = {}) {
  return once('tri' + key, () => {
    const R = rng(seed), c = cv(px, px), g = c.getContext('2d'), sx = px / W, sy = px / H;
    g.fillStyle = '#cbc2b2'; g.fillRect(0, 0, px, px); noise(g, px, px, R, 18, 2);
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(${R() < 0.6 ? '120,112,98' : '240,236,226'},0.05)`; g.beginPath(); g.ellipse(R() * px, R() * px, 20 + R() * 80, 10 + R() * 50, R() * 3, 0, 7); g.fill(); }
    const rh = tri * 0.866, m = 0.025;
    for (let r = 0; r * rh < H; r++) for (let i = 0; i * tri * 0.5 < W + tri; i++) {
      const x = i * tri * 0.5 - tri * 0.5, y = r * rh, up = (i + r) % 2 === 0, cx = x + tri / 2, cy = y + rh / 2;
      const dEdge = Math.min(cx, W - cx, cy, H - cy);
      const p = dEdge > inset ? 1 : dEdge > 0.35 ? 0.16 * (dEdge / inset) + (R() < 0.08 ? 0.3 : 0) : 0;
      if (up || R() > p) continue; // photo 01: only the down-pointing triangles are dark, touching at their corners
      g.fillStyle = `rgb(${clamp(74 + (R() - 0.5) * 12)},${clamp(73 + (R() - 0.5) * 12)},${clamp(72 + (R() - 0.5) * 12)})`;
      g.beginPath();
      if (up) { g.moveTo((x + m * 1.7) * sx, (y + rh - m) * sy); g.lineTo((x + tri - m * 1.7) * sx, (y + rh - m) * sy); g.lineTo(cx * sx, (y + m * 1.6) * sy); }
      else { g.moveTo((x + m * 1.7) * sx, (y + m) * sy); g.lineTo((x + tri - m * 1.7) * sx, (y + m) * sy); g.lineTo(cx * sx, (y + rh - m * 1.6) * sy); }
      g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(70,66,60,.45)'; g.lineWidth = 2;
    for (let x = 2.4; x < W; x += 2.4) { g.beginPath(); g.moveTo(x * sx, 0); g.lineTo(x * sx, px); g.stroke(); }
    for (let y = 2.4; y < H; y += 2.4) { g.beginPath(); g.moveTo(0, y * sy); g.lineTo(px, y * sy); g.stroke(); }
    noise(g, px, px, R, 10);
    const t = ctex(c); t.wrapS = t.wrapT = 1001; return t;
  });
}
// Purdue Bands & Orchestras "TAKE YOUR NEXT SMALL STEP" banner (Hagle west wall, 2026 street view): navy-black field, giant
// partial gold rings at the left, chrome band helmet with plume top right, black uniform with gold-outlined "P", white type.
export function bandsBannerTex() {
  return once('bandsBanner', () => {
    const W = 640, H = 1024, c = cv(W, H), g = c.getContext('2d'), R = rng(77);
    const bg = g.createLinearGradient(0, 0, W * 0.4, H); bg.addColorStop(0, '#1b2130'); bg.addColorStop(0.5, '#232634'); bg.addColorStop(1, '#14161c'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // giant partial gold "O" rings bleeding off the left edge (photo: cream-gold arcs behind the type)
    g.lineWidth = 46; g.strokeStyle = '#c9b27a'; g.beginPath(); g.ellipse(70, 330, 150, 210, 0, -1.2, 1.9); g.stroke();
    g.strokeStyle = '#b39a62'; g.lineWidth = 34; g.beginPath(); g.ellipse(230, 250, 120, 170, 0, 2.2, 5.6); g.stroke();
    g.strokeStyle = 'rgba(232,220,190,.85)'; g.lineWidth = 10; g.beginPath(); g.ellipse(70, 330, 182, 242, 0, -1.0, 1.6); g.stroke();
    // body: dark uniform from the right half down
    g.fillStyle = '#121214'; g.beginPath(); g.moveTo(330, 330); g.quadraticCurveTo(470, 300, 640, 320); g.lineTo(640, H); g.lineTo(300, H); g.quadraticCurveTo(290, 640, 330, 330); g.fill();
    // gold piping / cross-belt and white gloves hint
    g.strokeStyle = '#c8a95a'; g.lineWidth = 12; g.beginPath(); g.moveTo(350, 360); g.quadraticCurveTo(480, 520, 630, 560); g.stroke();
    g.strokeStyle = '#e8e4da'; g.lineWidth = 16; g.beginPath(); g.moveTo(330, 420); g.lineTo(350, 1000); g.stroke();
    g.fillStyle = '#ece8de'; g.beginPath(); g.ellipse(560, 980, 70, 44, -0.3, 0, 7); g.fill();
    // big gold-outlined block "P" on the chest
    g.font = 'bold 300px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 22; g.strokeStyle = '#d1b46e'; g.strokeText('P', 470, 700); g.fillStyle = '#18181a'; g.fillText('P', 470, 700);
    g.lineWidth = 5; g.strokeStyle = '#f1e3b6'; g.strokeText('P', 470, 700);
    // chrome helmet with dark visor and plume (top right)
    const hg = g.createLinearGradient(330, 60, 600, 300); hg.addColorStop(0, '#f4f6f8'); hg.addColorStop(0.35, '#9fb0c0'); hg.addColorStop(0.6, '#e9eef2'); hg.addColorStop(1, '#5a6672');
    g.fillStyle = hg; g.beginPath(); g.ellipse(470, 200, 135, 120, -0.2, 0, 7); g.fill();
    g.fillStyle = '#20252c'; g.beginPath(); g.ellipse(455, 255, 110, 40, -0.15, 0, 7); g.fill();
    g.fillStyle = '#cfd8e0'; g.beginPath(); g.moveTo(420, 90); g.quadraticCurveTo(470, -20, 600, 10); g.quadraticCurveTo(520, 40, 500, 110); g.fill();
    g.fillStyle = '#c9a85a'; g.fillRect(380, 300, 190, 22);
    // type: TAKE / YOUR NEXT (small white), SMALL / STEP (big condensed white)
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#f4f2ec';
    g.font = 'bold 44px "Arial Narrow", Arial, Helvetica, sans-serif'; g.fillText('TAKE', 40, 470); g.fillText('YOUR NEXT', 40, 520);
    g.font = 'bold 120px Impact, "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
    if ('letterSpacing' in g) g.letterSpacing = '-2px';
    g.fillText('SMALL', 34, 640); g.fillText('STEP', 34, 760);
    noise(g, W, H, R, 10);
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
    const t = ctex(c); t.wrapS = t.wrapT = 1001; return t;
  });
}
// carved Indiana limestone inscription panel (incised text with lit/shadow edges)
export function carvedPanelTex(lines, { key = 'cp', base = [196, 188, 172], W = 512, H = 320, font = 'bold 44px "Trajan Pro", Georgia, serif', seal = true } = {}) {
  return once('carve' + key, () => {
    const R = rng(9), c = cv(W, H), g = c.getContext('2d');
    g.fillStyle = rgb(base); g.fillRect(0, 0, W, H); noise(g, W, H, R, 14, 1);
    g.strokeStyle = rgb(base, -40); g.lineWidth = 6; g.strokeRect(12, 12, W - 24, H - 24);
    g.strokeStyle = rgb(base, 30); g.lineWidth = 2; g.strokeRect(17, 17, W - 34, H - 34);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font;
    const n = lines.length, y0 = seal ? H * 0.58 : H / 2 - ((n - 1) * 52) / 2;
    if (seal) { g.strokeStyle = rgb(base, -38); g.lineWidth = 5; g.beginPath(); g.arc(W / 2, H * 0.3, 44, 0, 7); g.stroke(); g.font = 'bold 54px Georgia, serif'; g.fillStyle = rgb(base, -46); g.fillText('P', W / 2, H * 0.3 + 3); g.font = font; }
    lines.forEach((t, i) => { const y = y0 + i * 52; g.fillStyle = rgb(base, 26); g.fillText(t, W / 2 + 1.5, y + 1.5); g.fillStyle = rgb(base, -52); g.fillText(t, W / 2, y); });
    const t = ctex(c); t.wrapS = t.wrapT = 1001; return t;
  });
}
// "World's Largest Drum" head: white calfskin-look head, gold "Purdue" script with black outline, black/gold rim band with lettering
export function bigDrumHeadTex() {
  return once('bigDrum', () => {
    const S = 512, c = cv(S, S), g = c.getContext('2d'), R = rng(3), C = S / 2;
    g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#c8a24e'; g.beginPath(); g.arc(C, C, 254, 0, 7); g.fill();
    g.fillStyle = '#141414'; g.beginPath(); g.arc(C, C, 236, 0, 7); g.fill();
    g.fillStyle = '#f2efe6'; g.beginPath(); g.arc(C, C, 196, 0, 7); g.fill();
    g.save(); g.translate(C, C); g.fillStyle = '#d6b45e'; g.font = 'bold 26px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const txt = "WORLD'S LARGEST DRUM  \u2022  PURDUE ALL-AMERICAN MARCHING BAND  \u2022  ";
    for (let i = 0; i < txt.length; i++) { const a = -Math.PI / 2 + (i / txt.length) * Math.PI * 2; g.save(); g.rotate(a); g.translate(0, -216); g.fillText(txt[i], 0, 0); g.restore(); }
    g.restore();
    g.save(); g.translate(C, C); g.rotate(-0.18); g.font = 'italic bold 112px "Brush Script MT", "Snell Roundhand", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 12; g.strokeStyle = '#111'; g.strokeText('Purdue', 0, 8); g.fillStyle = '#d4ae52'; g.fillText('Purdue', 0, 8); g.restore();
    noise(g, S, S, R, 8);
    const t = ctex(c); t.wrapS = t.wrapT = 1001; return t;
  });
}
// horizontal-blade black louvre screen (service enclosures); k = 1/2 m tile
export function louvreTex({ key = 'l', base = [36, 38, 42] } = {}) {
  return once('louvre' + key, () => {
    const c = cv(256, 256), g = c.getContext('2d'), R = rng(4);
    g.fillStyle = rgb(base, -14); g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) { const gr = g.createLinearGradient(0, y, 0, y + 13); gr.addColorStop(0, rgb(base, 26)); gr.addColorStop(1, rgb(base, -4)); g.fillStyle = gr; g.fillRect(0, y, 256, 13); }
    noise(g, 256, 256, R, 6); return ctex(c);
  });
}
// plane y(x,z) through three [x,y,z] points
export function plane3(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  return (x, z) => a[1] - (nx * (x - a[0]) + nz * (z - a[2])) / ny;
}

// corrugated / ribbed sheet metal (Bechtel rooftop screen, service enclosure): sinusoidal ribs every `period` m, horizontal by
// default; faint sheet laps every `lap` m. returns { map, normal }, k = 1/tile
export function corrugTex({ key = 'c', base = [170, 175, 180], tile = 4, period = 0.15, horiz = true, lap = 1, px = 512, seed = 9 } = {}) {
  return once('corr' + key, () => {
    const R = rng(seed), c = cv(px, px), g = c.getContext('2d'), hc = cv(px, px), hg = hc.getContext('2d');
    const n = Math.max(4, Math.round(tile / period)), p = px / n, laps = Math.max(1, Math.round(tile / lap));
    for (let i = 0; i < px; i++) {
      const t = (i % p) / p, sh = Math.sin(t * Math.PI * 2) * 20, hv = Math.round(128 + Math.cos(t * Math.PI * 2) * 100);
      g.fillStyle = rgb(base, sh); hg.fillStyle = `rgb(${hv},${hv},${hv})`;
      if (horiz) { g.fillRect(0, i, px, 1); hg.fillRect(0, i, px, 1); } else { g.fillRect(i, 0, 1, px); hg.fillRect(i, 0, 1, px); }
    }
    g.fillStyle = 'rgba(0,0,0,.16)';
    for (let j = 0; j < laps; j++) { const q = (j * px) / laps; if (horiz) g.fillRect(q, 0, 2, px); else g.fillRect(0, q, px, 2); }
    noise(g, px, px, R, 7);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '60,62,64' : '250,250,250'},0.05)`; g.fillRect(R() * px, R() * px, 20 + R() * 90, 4 + R() * 30); }
    return { map: ctex(c), normal: normalFromHeight(hc, 2.5) };
  });
}
