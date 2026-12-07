// Meredith Hall South ground-floor lounges (alt/dorms-north, interiors phase, 2026-12-06): the community kitchen and study lounge
//   in the middle block behind the north courtyard storefront, the lobby seen through the study's glass wall, and the stacked
//   glass-bay lounges at the east block's SW corner (seen from First Street).
//   - Kitchen (ms-13): polished concrete, charcoal lay-in ceiling, a white floating soffit over the island with three bronze
//     open-cube LED pendants, a grey-wood island with a white quartz top and waterfall ends, black mesh bar stools, the east wall
//     counter (grey wood, range, sink, dishwasher, walnut end panel) under a tumbling-block tile backsplash and a steel chimney
//     hood, maple cafe tables, a round white column. Entered through the storefront door from the courtyard.
//   - Study lounge (ms-14): grey plank carpet, white lay-in ceiling with LED slots and a bulkhead, white T-leg tables with black
//     task chairs, grey-wood cabinets with a quartz top under a green-framed window into the kitchen, a green band, a column,
//     a projection screen between drapes on the First Street windows, a whiteboard; the glass wall to the lobby (lime and
//     yellow walls, TV, reception counter, bench), see-only.
//   - Glass-bay lounges (ms-15), six floors, see-only: carpet with yellow chevrons, grey club chairs, grey-wood drum tables.
//   World x/z, module-local y (floor 0.02; meredith-south.js is not terrainAware: the loader lifts colliders, boxes and lights
//   with the module). Colliders eager (dry kit), meshes lazy (meshOnly kit, built in slices; interior.warm draws the canvases
//   and makes the materials first).
// References: reference/alt/meredith-south/ms-13-ground-floor-kitchen-view-north-msktd.jpg, ms-14-ground-floor-lounge-ur.jpg,
//   ms-15-glassbay-lounge-interior-ur.jpg.
import { CanvasTexture, ClampToEdgeWrapping, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { tex as fileTex } from './common.js';

const F = 0.02, CE = 3.9, CL = 3.88, E = 0.02; // floor, ceiling collider, ceiling face, wall inset
const KX0 = -780.8, KX1 = -767.5, KZ0 = 174.35, KZ1 = 184.0; // kitchen
const SX0 = -780.8, SX1 = -765.2, SZ0 = 184.2, SZ1 = 194.5, LX0 = -785.0; // study lounge, lobby west wall
const SF = [-780.3, -768.1], DX = [-772.675, -771.15], DH = 2.45; // storefront, its door bay (meredith-south.js)
const PX = [-780.25, -779.15], PH = 2.2, WX = [-777.0, -768.2], WY = [1.05, 2.55]; // partition door and window
const SW = [[-777.25, -774.75], [-771.05, -768.55]], SWY = [0.55, 3.85]; // the clear First Street windows
const GX0 = -751.3, GX1 = -745.5, GZ0 = 194.85, GZ1 = 202.0, GF = Array.from({ length: 6 }, (_, i) => 4.8 + 3.05 * i); // glass bay
const KCOL = [-773.2, 175.4], SCOL = [-778.0, 185.3], CR = 0.3;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map((v) => (v / 255) ** 2.2);
const C = {
  lime: lin(0x9cc43e), yellow: lin(0xf0c22e), green: lin(0x4f8a3a), bench: lin(0x5e9a46), leather: lin(0x6b6d70), drum: lin(0x3d3f42),
  drape: lin(0x3a3d42), lfloor: lin(0xd9d4ca), char: lin(0x2e3034), white: lin(0xf2f1ec), screen: lin(0xfafaf8), chev: lin(0xe0b830),
};

// ---------------------------------------------------------------- canvas textures (drawn once per page; warm draws them ahead)
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function acoTex(base, grid, dots) { // 1.2 m: 2 x 2 lay-in fissured tiles (0.6 m) in a tee grid
  const r = rng(61), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.6 ? dots[0] : dots[1]; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1); }
  g.fillStyle = grid; for (const k of [0, 128]) { g.fillRect(k, 0, 3, 256); g.fillRect(0, k, 256, 3); }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
// one canvas for both lay-in ceilings (perf: interior textures <= 6): drawn white (ms-14); the charcoal kitchen ceiling (ms-13)
// is the same canvas under a material tint (materials()) that maps its base colour exactly onto the charcoal
const acoWTex = () => acoTex('#ebe9e3', '#cfcbc2', ['rgba(120,112,98,.2)', 'rgba(255,255,255,.35)']);
// atlas 1024 x 512: EXIT, the lobby TV, the kitchen bulletin board, the lobby sign, the study whiteboard
const AW = 1024, AH = 512, auv = (x0, y0, x1, y1) => { const u0 = (x0 + 1) / AW, u1 = (x1 - 1) / AW, v1 = 1 - (y0 + 1) / AH, v0 = 1 - (y1 - 1) / AH; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
const UV = { exit: auv(0, 0, 128, 48), tv: auv(0, 64, 512, 352), board: auv(512, 0, 1024, 320), sign: auv(512, 320, 1024, 384), wb: auv(0, 352, 512, 512) };
function atlasTex() {
  const r = rng(73), c = cv(AW, AH), g = c.getContext('2d'); g.fillStyle = '#141414'; g.fillRect(0, 0, AW, AH);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const sans = (px, b = '') => `${b} ${px}px Helvetica, Arial, sans-serif`;
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#d0201a'; g.font = sans(34, 'bold'); g.fillText('EXIT', 64, 26);
  // lobby TV: welcome slide, lime bar
  const gr = g.createLinearGradient(0, 64, 0, 352); gr.addColorStop(0, '#1f262e'); gr.addColorStop(1, '#0b0d10'); g.fillStyle = gr; g.fillRect(0, 64, 512, 288);
  g.fillStyle = '#9cc43e'; g.fillRect(0, 300, 512, 18); g.fillStyle = '#cfb991'; g.fillRect(56, 232, 400, 2);
  g.font = 'italic 30px Georgia, serif'; g.fillText('Welcome to', 256, 140); g.font = 'bold 54px Georgia, serif'; g.fillText('Meredith South', 256, 196);
  g.fillStyle = '#e8e8e8'; g.font = sans(17); g.fillText('Hall Council meets Thursdays at 7 PM', 256, 262);
  g.fillStyle = '#1a2410'; g.font = sans(13, 'bold'); g.fillText('BOILER UP!', 256, 310);
  // bulletin board: cork, six flyers, pins
  g.fillStyle = '#8a6a44'; g.fillRect(512, 0, 512, 320);
  for (let i = 0; i < 5000; i++) { g.fillStyle = ['#9c7a50', '#6e5234', '#a98a5e', '#7d5f3e'][(r() * 4) | 0]; g.fillRect(512 + r() * 512, r() * 320, 1 + r() * 2, 1 + r() * 2); }
  const FL = [['HALL COUNCIL', 'Thursdays 7 PM', '#f0c22e'], ['BOILER UP!', 'Home game Saturday', '#e6e2d8'], ['MA 261 STUDY GROUP', 'Sundays 4 PM, Lounge', '#b9d77a'],
    ['KITCHEN RULES', 'Clean up after yourself', '#ffffff'], ['INTRAMURALS', 'Sign up at RecWell', '#9cc4e4'], ['FREE PIZZA', 'Floor meeting Friday', '#f4b0a8']];
  FL.forEach(([t, s, col], k) => {
    const w = 140, h = 128, x = 530 + (k % 3) * 164 + (r() - 0.5) * 14, y = 16 + ((k / 3) | 0) * 152 + (r() - 0.5) * 12;
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((r() - 0.5) * 0.12);
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(-w / 2 + 3, -h / 2 + 4, w, h); g.fillStyle = col; g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle = '#1e1e20'; g.font = sans(t.length > 14 ? 12 : 15, 'bold'); g.fillText(t, 0, -h / 2 + 28); g.fillRect(-w / 2 + 14, -h / 2 + 42, w - 28, 2);
    g.font = sans(11); g.fillText(s, 0, -h / 2 + 62);
    for (let l = 0; l < 3; l++) { g.fillStyle = 'rgba(30,30,32,.35)'; g.fillRect(-w / 2 + 16, -h / 2 + 82 + l * 12, (w - 32) * (0.55 + r() * 0.45), 3); }
    g.fillStyle = ['#c0201a', '#1a5ac0', '#e0c020'][k % 3]; g.beginPath(); g.arc(0, -h / 2 + 8, 5, 0, 7); g.fill(); g.restore();
  });
  // lobby sign: dark letters on lime
  g.fillStyle = '#9cc43e'; g.fillRect(512, 320, 512, 64); g.fillStyle = '#1e2a12'; g.font = sans(40, 'bold'); g.fillText('MEREDITH SOUTH', 768, 354);
  // whiteboard: marker notes
  g.fillStyle = '#f6f6f2'; g.fillRect(0, 352, 512, 160);
  for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(120,130,150,.05)'; g.beginPath(); g.ellipse(r() * 512, 352 + r() * 160, 20 + r() * 50, 6 + r() * 14, r() * 3, 0, 7); g.fill(); }
  g.textAlign = 'left'; const mk = '"Marker Felt", "Comic Sans MS", cursive';
  g.fillStyle = '#1d4f9a'; g.font = `24px ${mk}`; g.fillText('MA 261  Exam 2 review', 18, 380);
  g.fillStyle = '#222'; g.font = `18px ${mk}`; g.fillText('\u222B\u222B (x + y) dA   over 0 \u2264 y \u2264 x \u2264 2', 18, 414); g.fillText('= \u222B (3x\u00B2 / 2) dx = 4', 40, 442);
  g.fillStyle = '#1f7a3a'; g.fillText('CS 180: project due Fri', 300, 414);
  g.fillStyle = '#b8261e'; g.font = `20px ${mk}`; g.fillText('Floor meeting FRI 9 PM!', 290, 482);
  const t = tex(c); t.wrapS = t.wrapT = ClampToEdgeWrapping; t.anisotropy = 4; return t;
}
const TEXF = { aco: acoWTex, at: atlasTex };
const TEXC = {}, tx = (k) => (TEXC[k] ??= TEXF[k]());
/** materials, keyed for the kit (only called in build() or its warm-up) */
function materials() {
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const glow = (color, map, k = 1) => std({ color: 0x000000, emissive: color, emissiveIntensity: k, emissiveMap: map || null, roughness: 0.9 });
  const ft = (p, rx, ry = rx) => { const t = fileTex(p); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); return t; };
  const glass = std({ color: 0xd6e4ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }); glass.userData.clearGlass = true;
  const at = tx('at');
  const M = {
    paint: std({ color: 0xf1f0eb, roughness: 0.88 }), pc: std({ vertexColors: true, roughness: 0.7 }),
    conc: std({ map: ft('hifi/g5-farwest/concrete034-c.jpg', 1 / 2.5), color: 0xa4a6a8, roughness: 0.32 }), // polished concrete (ms-13)
    carpet: std({ map: ft('hifi/dn-interiors/ms-carpet.jpg', 1), roughness: 0.95 }),
    acoC: std({ map: tx('aco'), roughness: 0.95 }), acoW: std({ map: tx('aco'), roughness: 0.95 }),
    quartz: std({ map: ft('hifi/dn-interiors/ms-quartz.jpg', 1 / 1.2), roughness: 0.2 }),
    gwood: std({ map: ft('hifi/dn-interiors/ms-greywood.jpg', 1), roughness: 0.55 }), maple: std({ map: ft('hifi/dn-interiors/ms-maple.jpg', 1), roughness: 0.5 }),
    walnut: std({ map: ft('hifi/dn-interiors/ms-maple.jpg', 1), color: 0x512e16, roughness: 0.55 }), tile: std({ vertexColors: true, roughness: 0.25 }),
    steel: std({ color: 0xb4b8bc, roughness: 0.3, metalness: 0.75 }), frame: std({ color: 0x1c1d1f, roughness: 0.5, metalness: 0.3 }),
    bronze: std({ color: 0x8a6a44, roughness: 0.35, metalness: 0.8 }),
    glass, light: glow(0xfff6ea, null, 1.6), prints: std({ map: at, roughness: 0.5 }), screens: glow(0xffffff, at, 1.0),
  };
  M.screens.color.set(0x111111); M.screens.map = at; { const c = M.acoC.color, w = c.clone().set(0xebe9e3); c.set(0x45474a); c.setRGB(c.r / w.r, c.g / w.g, c.b / w.b); } // #ebe9e3 -> #45474a
  for (const [k, m] of Object.entries(M)) { m.name = 'mersouth_' + k; if (k !== 'glass' && k !== 'light') m.userData.interior = true; }
  return M;
}

// ---------------------------------------------------------------- the plan (runs twice: dry kit now, meshOnly kit in build)
function* plan(K) {
  const PI = Math.PI, R = rng(97), RJ = rng(211), WH = [1, 1, 1];
  const Bk = (k) => (typeof k === 'string' ? K.buf(k, k === 'pc' || k === 'tile') : k);
  const qn = (b, a, bb, c, d, n, uvs, col) => { if (b.c && !col) col = WH; if (dot(crs(sub(bb, a), sub(c, a)), n) >= 0) b.q(a, bb, c, d, 1, 1, uvs, col); else b.q(a, d, c, bb, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const obx = (k, cx, cy, cz, sx, sy, sz, ry, col) => { const b = Bk(k); K.box(b, cx, cy, cz, sx, sy, sz, ry, col ?? (b.c ? WH : undefined)); };
  const bx = (k, x0, y0, z0, x1, y1, z1, col) => obx(k, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const solid = (x0, z0, x1, z1, y0, y1, o = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);
  const sbx = (k, x0, y0, z0, x1, y1, z1, o, col) => { bx(k, x0, y0, z0, x1, y1, z1, col); solid(x0, z0, x1, z1, y0, y1, o); };
  const hp = (k, x0, z0, x1, z1, y, down, col) => qn(Bk(k), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], col);
  // vertical quad a -> b ([x, z]) from y0 to y1 facing n; uv metres along the wall
  const vq = (k, a, b, y0, y1, n, ua = 0, col) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); qn(Bk(k), [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n, [[ua, y0], [ua + L, y0], [ua + L, y1], [ua, y1]], col); };
  // wall plane with rectangular holes [[a0, y0, a1, y1]] (cells merged into runs, as the g5 kit's wall): ax 'x' runs along x
  // at z = c facing (0, 0, sg); ax 'z' runs along z at x = c facing (sg, 0, 0); uv in world metres
  const wallH = (k, ax, c, a0, a1, y0, y1, sg, holes = [], col) => {
    const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > a0 && h[0] < a1), b = Bk(k), n = ax === 'x' ? [0, 0, sg] : [sg, 0, 0];
    const P = (a, y) => (ax === 'x' ? [a, y, c] : [c, y, a]);
    const xs = [...new Set([a0, a1, ...hs.flatMap((h) => [Math.max(a0, h[0]), Math.min(a1, h[2])])])].sort((p, q) => p - q);
    const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((p, q) => p - q);
    const quad = (s0, t0, s1, t1) => qn(b, P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1), n, [[s0, t0], [s1, t0], [s1, t1], [s0, t1]], col);
    for (let j = 0; j + 1 < ys.length; j++) {
      let run = null;
      for (let i = 0; i + 1 < xs.length; i++) {
        const cs = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2, sol = !hs.some((h) => cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3]);
        if (sol) run = run ?? xs[i];
        if ((!sol || i + 2 === xs.length) && run !== null) { quad(run, ys[j], sol ? xs[i + 1] : xs[i], ys[j + 1]); run = null; }
      }
    }
  };
  // upright panel centred at x, z facing (nx, nz), width w, y0..y1, atlas uvs BL BR TR TL as seen from the front
  const pnl = (k, x, z, nx, nz, w, y0, y1, uvs, col) => { const rx = (nz * w) / 2, rz = (-nx * w) / 2; qn(Bk(k), [x - rx, y0, z - rz], [x + rx, y0, z + rz], [x + rx, y1, z + rz], [x - rx, y1, z - rz], [nx, 0, nz], uvs, col); };
  const disc = (k, x, y, z, rad, down, n = 12, col) => { const b = Bk(k); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, a = [x + Math.sin(t0) * rad, y, z + Math.cos(t0) * rad], c = [x + Math.sin(t1) * rad, y, z + Math.cos(t1) * rad]; qn(b, [x, y, z], a, c, [x, y, z], [0, down ? -1 : 1, 0], [[x, z], [a[0], a[2]], [c[0], c[2]], [x, z]], col); } };
  const cone = (k, x, z, ya, ra, yb, rb, n = 10, col) => { const b = Bk(k); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2; qn(b, [x + Math.sin(t0) * ra, ya, z + Math.cos(t0) * ra], [x + Math.sin(t1) * ra, ya, z + Math.cos(t1) * ra], [x + Math.sin(t1) * rb, yb, z + Math.cos(t1) * rb], [x + Math.sin(t0) * rb, yb, z + Math.cos(t0) * rb], [Math.sin(tm), 0.4, Math.cos(tm)], [[t0 * ra, ya], [t1 * ra, ya], [t1 * ra, yb], [t0 * ra, yb]], col); } };
  const cylV = (k, x, z, y0, y1, rad, n = 12, col) => { cone(k, x, z, y0, rad, y1, rad, n, col); disc(k, x, y1, z, rad, false, n, col); };
  const rot = (x, z, ry, ox, oz) => [x + ox * Math.cos(ry) + oz * Math.sin(ry), z - ox * Math.sin(ry) + oz * Math.cos(ry)];
  // chamfered box (centre, size, rotation ry about y, bevel r on all 12 edges; 44 tris), as earhart-interior.js
  const rbox = (k, cx, cy, cz, sx, sy, sz, ry, r, col) => {
    const Bb = Bk(k), c = Math.cos(ry), s = Math.sin(ry), h = [sx / 2, sy / 2, sz / 2], ins = h.map((v) => Math.max(0.001, v - r));
    const P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c], N = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
    const V = (g, ax) => P(...[0, 1, 2].map((q) => g[q] * (q === ax ? h[q] : ins[q])));
    const z2 = [0, 0];
    for (let ax = 0; ax < 3; ax++) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
      for (const sg of [-1, 1]) { const g = (u, v) => { const t = [0, 0, 0]; t[ax] = sg; t[a1] = u; t[a2] = v; return t; }, n = [0, 0, 0]; n[ax] = sg;
        qn(Bb, V(g(-1, -1), ax), V(g(1, -1), ax), V(g(1, 1), ax), V(g(-1, 1), ax), N(...n), undefined, col); }
      for (const u of [-1, 1]) for (const v of [-1, 1]) { const g = (w) => { const t = [0, 0, 0]; t[ax] = w; t[a1] = u; t[a2] = v; return t; }, n = [0, 0, 0]; n[a1] = u; n[a2] = v;
        qn(Bb, V(g(-1), a1), V(g(1), a1), V(g(1), a2), V(g(-1), a2), N(...n), undefined, col); }
    }
    for (const gx of [-1, 1]) for (const gy of [-1, 1]) for (const gz of [-1, 1]) {
      const g = [gx, gy, gz], p0 = V(g, 0), p1 = V(g, 1), p2 = V(g, 2), cc = col ?? (Bb.c ? WH : undefined);
      if (dot(crs(sub(p1, p0), sub(p2, p0)), N(gx, gy, gz)) >= 0) Bb.tri(p0, p1, p2, z2, z2, z2, cc); else Bb.tri(p0, p2, p1, z2, z2, z2, cc);
    }
  };
  // ms-13 backsplash at x = xb facing -x: tumbling-block mosaic (white top, grey and charcoal sides; 0.15 m hexagons, 0.3 x 0.5196 m
  // repeat) as vertex-coloured faces over a grout quad, clipped to z0..z1 x y0..y1 (was a repeating 128 x 222 canvas; same layout)
  const backsplash = (xb, z0, z1, y0, y1) => {
    const b = Bk('tile'), n = [-1, 0, 0], sx = 0.3 / 128, sy = 0.5196 / 222, w = 64, r = 37, k = 0.9376; // px scale; faces inset by the 1 px grout
    qn(b, [xb + 0.003, y0, z0], [xb + 0.003, y0, z1], [xb + 0.003, y1, z1], [xb + 0.003, y1, z0], n, undefined, lin(0xd4d4d0));
    const clip = (poly, ax, v, keepLess) => { // Sutherland-Hodgman against one edge; points [z, y]
      const o = [], inn = (p) => (keepLess ? p[ax] <= v : p[ax] >= v);
      poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; if (inn(p)) o.push(p); if (inn(p) !== inn(q)) { const t = (v - p[ax]) / (q[ax] - p[ax]); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
      return o;
    };
    const face = (pts, col) => {
      const cx = pts.reduce((a, p) => a + p[0], 0) / 4, cy = pts.reduce((a, p) => a + p[1], 0) / 4;
      let poly = pts.map(([px, py]) => [(cx + (px - cx) * k) * sx, -(cy + (py - cy) * k) * sy]);
      for (const [ax, v, lt] of [[0, z0, false], [0, z1, true], [1, y0, false], [1, y1, true]]) if (poly.length) poly = clip(poly, ax, v, lt);
      const P = poly.map(([z, y]) => [xb, y, z]);
      for (let i = 1; i + 1 < P.length; i++) if (dot(crs(sub(P[i], P[0]), sub(P[i + 1], P[0])), n) >= 0) b.tri(P[0], P[i], P[i + 1], [0, 0], [0, 0], [0, 0], col); else b.tri(P[0], P[i + 1], P[i], [0, 0], [0, 0], [0, 0], col);
    };
    const TOP = lin(0xf4f4f0), LEFT = lin(0xb4b4b0), RIGHT = lin(0x76767a);
    for (let j = Math.floor(-y1 / sy / (1.5 * r)) - 1; j <= Math.ceil(-y0 / sy / (1.5 * r)) + 1; j++) for (let i = Math.floor(z0 / sx / w) - 1; i <= Math.ceil(z1 / sx / w) + 1; i++) {
      const cx = i * w + (j & 1 ? w / 2 : 0), cy = j * 1.5 * r, P = [cx, cy];
      const T = [cx, cy - r], UR = [cx + w / 2, cy - r / 2], LR = [cx + w / 2, cy + r / 2], Bo = [cx, cy + r], LL = [cx - w / 2, cy + r / 2], UL = [cx - w / 2, cy - r / 2];
      face([P, UL, T, UR], TOP); face([P, UL, LL, Bo], LEFT); face([P, Bo, LR, UR], RIGHT);
    }
  };
  const downlight = (x, z, y, trim = 'paint') => { disc(trim, x, y - 0.002, z, 0.1, true, 12); disc('light', x, y - 0.008, z, 0.075, true, 12); };

  // ================================================================ floors, walls, ceilings
  hp('conc', KX0, KZ0, KX1, KZ1, F); hp('conc', DX[0], 174.0, DX[1], KZ0, F); hp('conc', PX[0], KZ1, PX[1], SZ0, F);
  hp('carpet', SX0, SZ0, SX1, SZ1, F); hp('pc', LX0, SZ0, SX0, SZ1, F, false, C.lfloor);
  wallH('paint', 'z', KX0 + E, KZ0, KZ1, 0, CL, 1); // kitchen west
  wallH('paint', 'x', KZ0 + E, KX0, KX1, 0, CL, 1, [[SF[0], 0, SF[1], 3.0]]); hp('paint', SF[0], 174.22, SF[1], KZ0 + E, 3.0, true); // north, storefront
  wallH('paint', 'z', KX1 - E, KZ0, KZ1, 0, CL, -1, [[174.9, 0, 178.96, 3.0]]); backsplash(KX1 - E - 0.004, 174.9, 178.96, 0.92, 3.0); // east
  const PH_ = [[PX[0], 0, PX[1], PH], [WX[0], WY[0], WX[1], WY[1]]];
  wallH('paint', 'x', KZ1 - E, KX0, KX1, 0, CL, -1, PH_); // partition, kitchen face
  wallH('paint', 'x', SZ0 + E, LX0 + E, SX1 - E, 0, CL, 1, PH_); // partition, study and lobby face
  for (const [a, b, y0, y1] of [[PX[0], PX[1], 0, PH], [WX[0], WX[1], WY[0], WY[1]]]) { // reveals through the partition
    vq('paint', [a, KZ1 - E], [a, SZ0 + E], y0, y1, [1, 0, 0]); vq('paint', [b, KZ1 - E], [b, SZ0 + E], y0, y1, [-1, 0, 0]); hp('paint', a, KZ1 - E, b, SZ0 + E, y1, true);
  }
  bx('quartz', WX[0] - 0.03, WY[0] - 0.03, KZ1 - 0.06, WX[1] + 0.03, WY[0], SZ0 + 0.08); // window stool (ms-14)
  wallH('paint', 'z', SX1 - E, SZ0, SZ1, 0, CL, -1); // study east
  wallH('paint', 'x', SZ1 - E, LX0 + E, SX1 - E, 0, CL, -1, SW.map(([a, b]) => [a, SWY[0], b, SWY[1]])); // south, First St windows
  for (const [a, b] of SW) { bx('paint', a - 0.03, SWY[0] - 0.03, SZ1 - 0.14, b + 0.03, SWY[0], SZ1 + 0.01); hp('paint', a, SZ1 - E, b, SZ1 + 0.01, SWY[1], true); }
  wallH('pc', 'z', LX0 + E, SZ0, SZ1, 0, CL, 1, [], C.lime); vq('pc', [LX0 + 0.03, 190.6], [LX0 + 0.03, 193.2], 0, 3.0, [1, 0, 0], 0, C.yellow); // lobby west (ms-14)
  hp('acoC', KX0, KZ0, KX1, KZ1, CL, true);
  hp('acoW', SX0, 185.2, SX1, SZ1, CL, true); hp('acoW', LX0, SZ0, SX0, SZ1, CL, true);
  bx('paint', SX0, 3.3, SZ0, SX1 - E, CL, 185.2); // bulkhead along the partition (ms-14)
  for (const [z0, z1, x0, x1] of [[KZ0, KZ1, KX0, KX1], [SZ0, SZ1, SX0, SX1]]) { // dark cove base
    bx('frame', x0 + E, F, z0 + E, x0 + E + 0.012, 0.1, z1 - E); bx('frame', x1 - E - 0.012, F, z0 + E, x1 - E, 0.1, z1 - E);
  }

  yield; // (build slices: interior.build runs the plan a section a frame)
  // ================================================================ kitchen: east wall counter, range, sink, hood
  const CX = KX1 - E, FX = -768.12;
  for (const [z0, z1] of [[174.9, 175.6], [176.36, 178.9]]) {
    bx('gwood', FX, 0.1, z0, CX, 0.88, z1); bx('frame', FX + 0.06, F, z0, CX, 0.1, z1);
    const n = Math.max(1, Math.round((z1 - z0) / 0.5)), dz = (z1 - z0) / n;
    for (let i = 0; i < n; i++) {
      const za = z0 + i * dz, zb = za + dz; if (za > 178.2) continue; // the dishwasher bay
      if (i) bx('frame', FX - 0.003, 0.12, za - 0.003, FX, 0.86, za + 0.003);
      bx('frame', FX - 0.003, 0.7, za, FX, 0.706, zb); bx('steel', FX - 0.03, 0.77, (za + zb) / 2 - 0.08, FX - 0.01, 0.785, (za + zb) / 2 + 0.08);
    }
  }
  bx('steel', FX - 0.006, 0.1, 178.27, FX, 0.86, 178.88); bx('steel', FX - 0.04, 0.8, 178.32, FX - 0.02, 0.82, 178.83); // dishwasher
  bx('walnut', FX - 0.03, F, 178.92, CX, 0.92, 178.98); // walnut end panel (ms-13)
  for (const [z0, z1] of [[174.88, 175.6], [176.36, 177.65], [178.15, 178.92]]) bx('quartz', FX - 0.03, 0.88, z0, CX, 0.92, z1);
  bx('quartz', FX - 0.03, 0.88, 177.65, FX + 0.14, 0.92, 178.15); bx('quartz', -767.62, 0.88, 177.65, CX, 0.92, 178.15);
  hp('steel', FX + 0.14, 177.65, -767.62, 178.15, 0.72); // sink basin
  vq('steel', [FX + 0.14, 177.65], [-767.62, 177.65], 0.72, 0.88, [0, 0, 1]); vq('steel', [FX + 0.14, 178.15], [-767.62, 178.15], 0.72, 0.88, [0, 0, -1]);
  vq('steel', [FX + 0.14, 177.65], [FX + 0.14, 178.15], 0.72, 0.88, [1, 0, 0]); vq('steel', [-767.62, 177.65], [-767.62, 178.15], 0.72, 0.88, [-1, 0, 0]);
  K.beam(Bk('steel'), [-767.58, 0.92, 177.9], [-767.58, 1.22, 177.9], 0.025); K.beam(Bk('steel'), [-767.58, 1.22, 177.9], [-767.82, 1.18, 177.9], 0.022);
  bx('steel', FX, F, 175.6, CX, 0.92, 176.36); bx('frame', FX - 0.01, 0.16, 175.66, FX, 0.7, 176.3); // range, oven door
  K.beam(Bk('steel'), [FX - 0.05, 0.76, 175.68], [FX - 0.05, 0.76, 176.28], 0.02);
  hp('frame', FX + 0.02, 175.62, CX - 0.01, 176.34, 0.925);
  for (const x of [FX + 0.17, FX + 0.43]) for (const z of [175.8, 176.16]) disc('steel', x, 0.928, z, 0.085, false, 10);
  for (let i = 0; i < 4; i++) bx('frame', FX - 0.025, 0.8, 175.72 + i * 0.16, FX, 0.84, 175.76 + i * 0.16);
  bx('steel', -768.02, 1.9, 175.58, CX, 2.0, 176.38); // hood canopy, taper, chimney
  { const lo = [[-768.02, 175.58], [CX, 175.58], [CX, 176.38], [-768.02, 176.38]], hi = [[-767.8, 175.83], [CX, 175.83], [CX, 176.13], [-767.8, 176.13]], nn = [[0, 0.5, -1], [1, 0, 0], [0, 0.5, 1], [-1, 0.5, 0]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; qn(Bk('steel'), [lo[i][0], 2.0, lo[i][1]], [lo[j][0], 2.0, lo[j][1]], [hi[j][0], 2.25, hi[j][1]], [hi[i][0], 2.25, hi[i][1]], nn[i]); } }
  bx('steel', -767.8, 2.25, 175.83, CX, 3.0, 176.13);
  bx('steel', -768.0, 0.92, 176.6, CX - 0.02, 1.22, 177.12); bx('frame', -768.008, 0.95, 176.63, -768.0, 1.19, 176.98); // microwave
  solid(FX - 0.04, 174.88, CX, 178.98, F, 0.92, { surface: 'wood' });

  yield;
  // ================================================================ kitchen: island, stools, floating soffit, cube pendants
  { const x0 = -770.5, x1 = -769.15, z0 = 176.2, z1 = 180.2;
    bx('gwood', -770.25, 0.1, z0 + 0.04, x1 - 0.04, 0.88, z1 - 0.04); bx('frame', -770.2, F, z0 + 0.08, x1 - 0.08, 0.1, z1 - 0.08);
    for (let z = z0 + 0.8; z < z1 - 0.3; z += 0.8) bx('frame', -770.253, 0.1, z - 0.003, -770.25, 0.88, z + 0.003);
    bx('quartz', x0, 0.88, z0, x1, 0.92, z1); bx('quartz', x0, F, z0, x1, 0.88, z0 + 0.04); bx('quartz', x0, F, z1 - 0.04, x1, 0.88, z1);
    solid(x0, z0, x1, z1, F, 0.92, { surface: 'stone' });
  }
  // black mesh bar stools on chrome legs with a footrest ring (ms-13)
  const stool = (x, z, h, ry) => {
    const P = (ox, oz) => rot(x, z, ry, ox, oz);
    rbox('pc', x, h, z, 0.42, 0.05, 0.4, ry, 0.02, C.char); let q = P(0, 0.19); rbox('pc', q[0], h + 0.22, q[1], 0.4, 0.36, 0.04, ry, 0.015, C.char);
    for (const [ox, oz] of [[-0.17, -0.16], [0.17, -0.16], [-0.17, 0.16], [0.17, 0.16]]) { const a = P(ox * 1.2, oz * 1.2), b = P(ox, oz); K.beam(Bk('steel'), [a[0], F, a[1]], [b[0], h - 0.03, b[1]], 0.018); }
    const r = [[-0.19, -0.18], [0.19, -0.18], [0.19, 0.18], [-0.19, 0.18]].map(([ox, oz]) => P(ox, oz));
    for (let i = 0; i < 4; i++) { const a = r[i], b = r[(i + 1) % 4]; K.beam(Bk('steel'), [a[0], 0.3, a[1]], [b[0], 0.3, b[1]], 0.014); }
  };
  for (const z of [177.0, 178.2, 179.4]) stool(-770.92 + (R() - 0.5) * 0.08, z + (R() - 0.5) * 0.1, 0.66, -PI / 2 + (R() - 0.5) * 0.4);
  bx('paint', -771.1, 3.0, 175.0, CX, CL, 181.0); // the white floating soffit
  for (const [x, z] of [[-767.95, 177.0], [-767.95, 178.4], [-770.4, 175.6], [-770.4, 180.4]]) downlight(x, z, 3.0);
  // pendants: an open bronze cube with an LED square ring inside, on a cord from the soffit (ms-13)
  const pend = (x, z) => {
    const s = 0.34, y0 = 2.4, h = s / 2, yc = y0 + h, Bb = Bk('bronze');
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      K.beam(Bb, [x - h, yc + a * h, z + b * h], [x + h, yc + a * h, z + b * h], 0.016);
      K.beam(Bb, [x + a * h, yc - h, z + b * h], [x + a * h, yc + h, z + b * h], 0.016);
      K.beam(Bb, [x + a * h, yc + b * h, z - h], [x + a * h, yc + b * h, z + h], 0.016);
    }
    const q = [[0, -0.2], [0.2, 0], [0, 0.2], [-0.2, 0]].map(([u, v]) => [x + u, z + v]);
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; K.beam(Bk('light'), [a[0], yc, a[1]], [b[0], yc, b[1]], 0.014); }
    K.beam(Bk('frame'), [x, yc + h, z], [x, 3.0, z], 0.006); bx('bronze', x - 0.05, 2.97, z - 0.05, x + 0.05, 3.0, z + 0.05);
  };
  for (const z of [177.2, 178.2, 179.2]) pend(-769.825, z);
  for (const x of [-779.2, -776.3, -773.4]) for (const z of [176.4, 179.2, 182.0]) downlight(x, z, CL, 'steel');

  yield;
  // ================================================================ kitchen: cafe tables, bar table, column, bulletin board, back door
  const chair = (x, z, ry, col) => { // black-frame cafe chair, moulded seat and back
    const P = (ox, oz) => rot(x, z, ry, ox, oz);
    let q = P(0, 0); rbox('pc', q[0], 0.46, q[1], 0.44, 0.04, 0.42, ry, 0.015, col);
    q = P(0, 0.2); rbox('pc', q[0], 0.72, q[1], 0.42, 0.32, 0.035, ry, 0.012, col);
    for (const [ox, oz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.18], [0.18, 0.18]]) { q = P(ox, oz); obx('frame', q[0], (F + 0.44) / 2, q[1], 0.022, 0.44 - F, 0.022, ry); }
    for (const ox of [-0.18, 0.18]) { const a = P(ox, 0.18), b = P(ox, 0.2); K.beam(Bk('frame'), [a[0], 0.44, a[1]], [b[0], 0.88, b[1]], 0.02); }
  };
  // every chair pulled out and turned a little, about one in four well out (rng 211, as earhart-interior.js)
  const seat = (x, z, ry, col) => { const out = RJ() < 0.25, d = out ? 0.12 + RJ() * 0.12 : RJ() * 0.05, t = ry + (RJ() - 0.5) * (out ? 0.8 : 0.3); chair(x + Math.sin(ry) * d, z + Math.cos(ry) * d, t, col); };
  for (const [x, z] of [[-775.6, 177.8], [-775.8, 180.8]]) {
    bx('maple', x - 0.6, 0.73, z - 0.4, x + 0.6, 0.76, z + 0.4); bx('frame', x - 0.61, 0.7, z - 0.41, x + 0.61, 0.73, z + 0.41);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bx('frame', x + sx * 0.55 - 0.02, F, z + sz * 0.35 - 0.02, x + sx * 0.55 + 0.02, 0.7, z + sz * 0.35 + 0.02);
    solid(x - 0.61, z - 0.41, x + 0.61, z + 0.41, F, 0.76, { surface: 'wood' });
    for (const [ox, oz, ry] of [[-0.3, -0.62, PI], [0.3, -0.62, PI], [-0.3, 0.62, 0], [0.3, 0.62, 0]]) seat(x + ox, z + oz, ry, R() < 0.5 ? C.lime : C.char);
  }
  { const x = -778.3, z = 175.3; // bar-height round table, two stools
    cylV('maple', x, z, 1.02, 1.05, 0.4, 16); disc('maple', x, 1.02, z, 0.4, true, 16); cylV('steel', x, z, F, 1.02, 0.035, 8); cylV('steel', x, z, F, F + 0.02, 0.25, 12);
    solid(x - 0.4, z - 0.4, x + 0.4, z + 0.4, F, 1.05, { surface: 'wood' });
    stool(x - 0.62, z + 0.1, 0.76, -PI / 2 + 0.3); stool(x + 0.15, z + 0.62, 0.76, PI + 0.4);
  }
  cylV('paint', KCOL[0], KCOL[1], F, CL, CR, 16); solid(KCOL[0] - CR, KCOL[1] - CR, KCOL[0] + CR, KCOL[1] + CR, F, CE);
  bx('walnut', KX0 + E, 1.06, 178.6 - 0.92, KX0 + E + 0.03, 2.24, 178.6 + 0.92); pnl('prints', KX0 + E + 0.032, 178.6, 1, 0, 1.76, 1.1, 2.2, UV.board);
  bx('walnut', KX0 + E, F, 181.4, KX0 + E + 0.04, 2.15, 182.35); // closed back door with casings and a lever
  bx('frame', KX0 + E, F, 181.33, KX0 + E + 0.05, 2.22, 181.4); bx('frame', KX0 + E, F, 182.35, KX0 + E + 0.05, 2.22, 182.42); bx('frame', KX0 + E, 2.15, 181.33, KX0 + E + 0.05, 2.22, 182.42);
  bx('steel', KX0 + E + 0.04, 0.99, 182.12, KX0 + E + 0.08, 1.01, 182.26); bx('steel', KX0 + E + 0.04, 0.98, 182.24, KX0 + E + 0.08, 1.02, 182.27);

  yield;
  // ================================================================ partition window and door, storefront door leaves, EXIT signs
  qn(Bk('glass'), [WX[0], WY[0], 184.1], [WX[1], WY[0], 184.1], [WX[1], WY[1], 184.1], [WX[0], WY[1], 184.1], [0, 0, 1]);
  { const fw = 0.06, n = 4, xs = Array.from({ length: n + 1 }, (_, i) => WX[0] + ((WX[1] - WX[0]) * i) / n);
    for (const [k, za, zb, col] of [['pc', 184.1, SZ0 + E + 0.04, C.green], ['frame', KZ1 - E - 0.04, 184.1]]) {
      bx(k, WX[0], WY[0], za, WX[1], WY[0] + fw, zb, col); bx(k, WX[0], WY[1] - fw, za, WX[1], WY[1], zb, col);
      for (const x of xs) bx(k, Math.max(WX[0], x - fw / 2), WY[0], za, Math.min(WX[1], x + fw / 2), WY[1], zb, col);
    }
  }
  bx('walnut', PX[0] + 0.02, F, SZ0 + E, PX[0] + 0.06, PH - 0.02, 185.2); // walnut leaf, open into the study
  for (const x of [PX[0] + 0.01, PX[0] + 0.07]) bx('steel', x - 0.01, 0.99, 185.0, x + 0.01, 1.01, 185.14);
  solid(PX[0] + 0.01, SZ0, PX[0] + 0.07, 185.22, F, PH, { surface: 'wood', noNav: true });
  for (const [k, za, zb, col] of [['pc', SZ0 + E, SZ0 + E + 0.04, C.green], ['frame', KZ1 - E - 0.04, KZ1 - E]]) {
    bx(k, PX[0] - 0.07, F, za, PX[0], PH + 0.07, zb, col); bx(k, PX[1], F, za, PX[1] + 0.07, PH + 0.07, zb, col); bx(k, PX[0] - 0.07, PH, za, PX[1] + 0.07, PH + 0.07, zb, col);
  }
  // storefront door: two glass leaves swung in 90 degrees, standing along z from their hinges (earhart-interior.js leaf, width wd)
  const leaf = (hx, z0, dir, h, wd) => {
    const za = Math.min(z0, z0 + dir * wd), zb = Math.max(z0, z0 + dir * wd), w = 0.025;
    bx('frame', hx - w, F, za, hx + w, h, za + 0.07); bx('frame', hx - w, F, zb - 0.07, hx + w, h, zb); bx('frame', hx - w, F, za, hx + w, F + 0.22, zb); bx('frame', hx - w, h - 0.1, za, hx + w, h, zb);
    qn(Bk('glass'), [hx, F + 0.22, za + 0.07], [hx, F + 0.22, zb - 0.07], [hx, h - 0.1, zb - 0.07], [hx, h - 0.1, za + 0.07], [1, 0, 0]);
    const zp = dir < 0 ? za + 0.14 : zb - 0.14; for (const s of [-1, 1]) K.beam(Bk('steel'), [hx + s * 0.07, 0.75, zp], [hx + s * 0.07, 1.6, zp], 0.03);
    solid(hx - 0.03, za, hx + 0.03, zb, F, h, { surface: 'metal', noNav: true });
  };
  leaf(DX[0] + 0.04, 174.3, 1, 2.4, 0.7); leaf(DX[1] - 0.04, 174.3, 1, 2.4, 0.7);
  { const cx = (PX[0] + PX[1]) / 2; bx('paint', cx - 0.17, 2.31, SZ0 + E, cx + 0.17, 2.47, SZ0 + 0.1); pnl('screens', cx, SZ0 + 0.102, 0, 1, 0.3, 2.33, 2.45, UV.exit); }
  { const cx = (DX[0] + DX[1]) / 2; bx('paint', cx - 0.17, 2.6, 174.66, cx + 0.17, 2.76, 174.74); pnl('screens', cx, 174.742, 0, 1, 0.3, 2.62, 2.74, UV.exit); K.beam(Bk('frame'), [cx, 2.76, 174.7], [cx, CL, 174.7], 0.012); }

  yield;
  // ================================================================ study: cabinets, band, column, screen and drapes, whiteboard, LED slots
  { const x0 = -777.2, x1 = -767.6, z0 = SZ0 + E, z1 = 184.8;
    bx('gwood', x0, 0.1, z0, x1, 0.88, z1); bx('frame', x0, F, z0, x1, 0.1, z1 - 0.06); bx('quartz', x0 - 0.02, 0.88, z0, x1 + 0.02, 0.92, z1 + 0.03);
    for (let x = x0 + 0.6; x < x1 - 0.1; x += 0.6) bx('frame', x - 0.003, 0.12, z1, x + 0.003, 0.86, z1 + 0.003);
    for (let x = x0 + 0.3; x < x1; x += 0.6) bx('steel', x - 0.006, 0.6, z1, x + 0.006, 0.78, z1 + 0.025);
    solid(x0 - 0.02, SZ0, x1 + 0.02, z1 + 0.03, F, 0.92, { surface: 'wood' });
  }
  vq('pc', [SX0, SZ0 + E + 0.005], [SX1 - E, SZ0 + E + 0.005], 2.75, 2.95, [0, 0, 1], 0, C.green); // green band (ms-14)
  cylV('paint', SCOL[0], SCOL[1], F, 3.3, CR, 16); solid(SCOL[0] - CR, SCOL[1] - CR, SCOL[0] + CR, SCOL[1] + CR, F, CE);
  { const x0 = -774.2, x1 = -771.6, z = SZ1 - E - 0.03; // projection screen, case, bottom bar; projector on a ceiling pole
    pnl('pc', (x0 + x1) / 2, z, 0, -1, x1 - x0, 1.3, 3.28, undefined, C.screen); bx('frame', x0, 1.28, z - 0.02, x1, 1.31, z + 0.01);
    bx('paint', x0 - 0.08, 3.28, z - 0.08, x1 + 0.08, 3.38, SZ1 - E);
    bx('paint', -773.1, 3.4, 189.85, -772.7, 3.52, 190.2); bx('frame', -772.96, 3.42, 190.2, -772.84, 3.5, 190.23); K.beam(Bk('frame'), [-772.9, 3.52, 190.02], [-772.9, CL, 190.02], 0.03);
  }
  for (const [a, b] of SW) { // pleated charcoal drapes either side of each window, on a black rod
    for (const [s0, s1] of [[a - 0.42, a + 0.06], [b - 0.06, b + 0.42]]) {
      const n = 6, d = (s1 - s0) / n;
      for (let i = 0; i < n; i++) vq('pc', [s0 + i * d, SZ1 - 0.14 - (i % 2) * 0.07], [s0 + (i + 1) * d, SZ1 - 0.14 - ((i + 1) % 2) * 0.07], 0.12, 3.8, [0, 0, -1], 0, C.drape);
    }
    K.beam(Bk('frame'), [a - 0.5, 3.82, SZ1 - 0.17], [b + 0.5, 3.82, SZ1 - 0.17], 0.025);
  }
  { const x = SX1 - E, z = 189.4; // whiteboard on the east wall, steel frame and tray
    bx('steel', x - 0.02, 0.97, z - 1.53, x, 1.97, z + 1.53); pnl('prints', x - 0.022, z, -1, 0, 3.0, 1.0, 1.94, UV.wb); bx('steel', x - 0.08, 0.95, z - 1.5, x, 0.98, z + 1.5);
  }
  for (const z of [187, 189.8, 192.6]) { hp('frame', SX0 + 0.55, z - 0.05, SX1 - 0.55, z + 0.05, CL - 0.002, true); hp('light', SX0 + 0.6, z - 0.035, SX1 - 0.6, z + 0.035, CL - 0.006, true); }

  yield;
  // ================================================================ study: white T-leg tables, black task chairs on casters (ms-14)
  const task = (x, z, ry) => {
    const P = (ox, oz) => rot(x, z, ry, ox, oz);
    rbox('pc', x, 0.47, z, 0.46, 0.06, 0.44, ry, 0.02, C.char); let q = P(0, 0.22); rbox('pc', q[0], 0.78, q[1], 0.44, 0.42, 0.04, ry, 0.015, C.char);
    for (const ox of [-0.2, 0.2]) { const a = P(ox, 0.05), b = P(ox, 0.2); K.beam(Bk('frame'), [a[0], 0.47, a[1]], [b[0], 0.6, b[1]], 0.02); }
    cylV('steel', x, z, 0.1, 0.44, 0.022, 6);
    for (let i = 0; i < 5; i++) { const a = ry + (i / 5) * 2 * PI, ex = x + Math.sin(a) * 0.3, ez = z + Math.cos(a) * 0.3; K.beam(Bk('steel'), [x, 0.1, z], [ex, 0.07, ez], 0.03); bx('frame', ex - 0.025, F, ez - 0.025, ex + 0.025, 0.06, ez + 0.025); }
  };
  for (const z of [188.0, 190.9]) for (const x of [-776.6, -773.0, -769.4]) {
    const jx = x + (RJ() - 0.5) * 0.3, jz = z + (RJ() - 0.5) * 0.2;
    bx('maple', jx - 0.75, 0.72, jz - 0.3, jx + 0.75, 0.75, jz + 0.3);
    for (const s of [-1, 1]) {
      const lx = jx + s * 0.62; bx('pc', lx - 0.025, F + 0.08, jz - 0.025, lx + 0.025, 0.72, jz + 0.025, C.white); bx('pc', lx - 0.03, F + 0.05, jz - 0.27, lx + 0.03, F + 0.09, jz + 0.27, C.white);
      for (const dz of [-0.24, 0.24]) bx('frame', lx - 0.02, F, jz + dz - 0.02, lx + 0.02, F + 0.05, jz + dz + 0.02);
    }
    bx('pc', jx - 0.62, 0.6, jz - 0.012, jx + 0.62, 0.63, jz + 0.012, C.white);
    solid(jx - 0.76, jz - 0.31, jx + 0.76, jz + 0.31, F, 0.75, { surface: 'wood' });
    for (const ox of [-0.38, 0.38]) if (RJ() < 0.85) task(jx + ox + (RJ() - 0.5) * 0.12, jz - 0.58 - RJ() * 0.12, PI + (RJ() - 0.5) * 0.6);
  }

  yield;
  // ================================================================ lobby (see-only): glass wall, TV, sign, reception counter, bench
  qn(Bk('glass'), [SX0, F, SZ0 + E], [SX0, F, SZ1 - E], [SX0, 3.04, SZ1 - E], [SX0, 3.04, SZ0 + E], [1, 0, 0]);
  { const n = 8, d = (SZ1 - SZ0 - 2 * E) / n;
    for (let i = 0; i <= n; i++) { const z = SZ0 + E + i * d; bx('frame', SX0 - 0.03, F, Math.max(SZ0 + E, z - 0.025), SX0 + 0.03, 3.04, Math.min(SZ1 - E, z + 0.025)); }
    bx('frame', SX0 - 0.03, F, SZ0 + E, SX0 + 0.03, 0.1, SZ1 - E); bx('frame', SX0 - 0.03, 2.98, SZ0 + E, SX0 + 0.03, 3.04, SZ1 - E);
    bx('paint', SX0 - 0.05, 3.04, SZ0 + E, SX0 + 0.05, CL, SZ1 - E);
  }
  const LW = LX0 + E;
  bx('frame', LW, 1.42, 188.025 - 0.755, LW + 0.05, 2.28, 188.025 + 0.755); pnl('screens', LW + 0.052, 188.025, 1, 0, 1.45, 1.45, 2.25, UV.tv);
  bx('frame', LW, 3.12, 191.9 - 1.23, LW + 0.015, 3.48, 191.9 + 1.23); pnl('prints', LW + 0.017, 191.9, 1, 0, 2.4, 3.15, 3.45, UV.sign);
  bx('pc', -783.6, F + 0.1, 185.6, -782.9, 1.05, 189.8, C.white); bx('quartz', -783.65, 1.05, 185.55, -782.85, 1.09, 189.85); bx('pc', -783.58, F, 185.62, -782.92, F + 0.1, 189.78, C.lime);
  bx('frame', -783.36, 1.12, 187.4, -783.33, 1.42, 187.9); bx('frame', -783.4, 1.09, 187.6, -783.36, 1.14, 187.7);
  rbox('pc', -784.25, 0.44, 191.95, 0.5, 0.08, 2.1, 0, 0.02, C.bench); rbox('pc', -784.8, 0.76, 191.95, 0.1, 0.52, 2.1, 0, 0.02, C.bench);
  bx('frame', -784.5, 0.38, 190.95, -784.0, 0.4, 192.95); for (const z of [191.0, 192.9]) for (const x of [-784.45, -784.05]) bx('frame', x - 0.02, F, z - 0.02, x + 0.02, 0.38, z + 0.02);
  for (const z of [186.5, 189.5, 192.5]) downlight(-783, z, CL);

  yield;
  // ================================================================ glass-bay lounges, six floors (see-only, ms-15)
  const RUG = [lin(0x8a8f94), lin(0x7a7f84), lin(0x93979b)];
  const club = (x, z, yf, ry, col) => { // grey leather club chair: base, seat cushion, back, two arms, dark feet
    const P = (ox, oz) => rot(x, z, ry, ox, oz); let q;
    q = P(0, 0); rbox('pc', q[0], yf + 0.24, q[1], 0.78, 0.3, 0.78, ry, 0.05, col);
    q = P(0, -0.04); rbox('pc', q[0], yf + 0.43, q[1], 0.56, 0.1, 0.62, ry, 0.04, col);
    q = P(0, 0.31); rbox('pc', q[0], yf + 0.62, q[1], 0.78, 0.48, 0.16, ry, 0.05, col);
    for (const s of [-1, 1]) { q = P(s * 0.32, 0); rbox('pc', q[0], yf + 0.52, q[1], 0.14, 0.28, 0.78, ry, 0.04, col); }
    for (const [ox, oz] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) { q = P(ox, oz); bx('frame', q[0] - 0.025, yf, q[1] - 0.025, q[0] + 0.025, yf + 0.09, q[1] + 0.025); }
  };
  for (let k = 0; k < GF.length; k++) {
    if (k === 3) yield;
    const yf = GF[k], r = rng(301 + k), yc = yf + 2.86;
    hp('carpet', GX0 + 0.05, GZ0 + 0.08, GX1 - 0.08, GZ1 - 0.05, yf + 0.015);
    for (let i = 0; i < 4; i++) { // yellow chevrons in the carpet
      const cx = -750.4 + r() * 3.6, cz = 195.8 + i * 1.6 + r() * 0.6, w = 0.5 + r() * 0.5, d = 0.18;
      qn(Bk('pc'), [cx - w, yf + 0.02, cz], [cx, yf + 0.02, cz - 0.4], [cx, yf + 0.02, cz - 0.4 + d], [cx - w, yf + 0.02, cz + d], [0, 1, 0], undefined, C.chev);
      qn(Bk('pc'), [cx, yf + 0.02, cz - 0.4], [cx + w, yf + 0.02, cz], [cx + w, yf + 0.02, cz + d], [cx, yf + 0.02, cz - 0.4 + d], [0, 1, 0], undefined, C.chev);
    }
    hp('acoW', GX0 + 0.04, GZ0 + 0.04, GX1 - 0.04, GZ1 - 0.04, yc, true);
    for (const x of [-749.85, -747.0]) for (const z of [197.2, 200.0]) downlight(x, z, yc);
    vq('paint', [GX0, GZ0 + 0.07], [GX1, GZ0 + 0.07], yf, yc, [0, 0, 1]); vq('pc', [-750.4, GZ0 + 0.075], [-747.4, GZ0 + 0.075], yf + 0.02, yc, [0, 0, 1], 0, k % 2 ? C.yellow : C.lime);
    vq('paint', [GX1 - 0.07, GZ0], [GX1 - 0.07, GZ1], yf, yc, [-1, 0, 0]); pnl('pc', GX1 - 0.075, 196.0, -1, 0, 1.0, yf + 0.02, yf + 2.15, undefined, RUG[k % 3].map((v) => v * 0.3));
    club(-750.3 + (r() - 0.5) * 0.3, 199.9 + (r() - 0.5) * 0.4, yf, -PI / 2 + (r() - 0.5) * 0.5, C.leather);
    club(-748.3 + (r() - 0.5) * 0.3, 200.9 + (r() - 0.5) * 0.4, yf, PI / 2 + (r() - 0.5) * 0.5, C.leather);
    cylV('gwood', -749.3 + (r() - 0.5) * 0.2, 200.4, yf, yf + 0.42, 0.32, 16);
    if (r() < 0.6) cylV('gwood', -746.6, 197.4 + r(), yf, yf + 0.42, 0.3, 16);
    { const x = -748.6, z = 196.8; cylV('maple', x, z, yf + 0.71, yf + 0.74, 0.45, 16); cylV('frame', x, z, yf, yf + 0.71, 0.03, 6); cylV('frame', x, z, yf, yf + 0.02, 0.22, 10);
      const n = 2 + (r() < 0.5 ? 1 : 0); for (let i = 0; i < n; i++) { const a = r() * 0.5 + (i * 2 * PI) / n; // chairs round it
        const P = (ox, oz) => rot(x + Math.sin(a) * 0.72, z + Math.cos(a) * 0.72, a, ox, oz); let q = P(0, 0);
        rbox('pc', q[0], yf + 0.46, q[1], 0.44, 0.04, 0.42, a, 0.015, C.char); q = P(0, 0.2); rbox('pc', q[0], yf + 0.72, q[1], 0.42, 0.32, 0.035, a, 0.012, C.char);
        for (const [ox, oz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.18], [0.18, 0.18]]) { q = P(ox, oz); obx('frame', q[0], yf + 0.22, q[1], 0.022, 0.44, 0.022, a); } }
    }
  }

  yield;
  // ================================================================ lights, pools, interior boxes, nav
  K.light(-775.5, 3.3, 178.5, { intensity: 14, distance: 12, color: 0xfbf6ec });
  K.light(-769.6, 2.6, 178.2, { intensity: 10, distance: 8, color: 0xffe2c0 });
  for (const x of [-776, -769.5]) K.light(x, 3.4, 189.5, { intensity: 14, distance: 13, color: 0xf4f6fa });
  K.light(-783, 3.3, 189.3, { intensity: 9, distance: 8, color: 0xfbf6ec });
  K.light(-748.4, GF[0] + 2.4, 198.4, { intensity: 8, distance: 8, color: 0xfbf6ec });
  for (const [x, z, r] of [[-775.5, 178.5, 4], [-769.8, 178.2, 2.5], [-776.5, 182.2, 3], [-776, 189.5, 4.5], [-769.5, 189.5, 4.5], [-772.8, 192.8, 3], [-783, 189.3, 3]]) K.lightPool(x, z, r, { y: F + 0.006, intensity: 0.2 });
  for (const yf of GF) K.lightPool(-748.4, 198.4, 3, { y: yf + 0.025, intensity: 0.18 });
  K.interior({ x0: KX0, z0: 174.0, x1: KX1, z1: 184.1 }, -0.2, CE + 0.05);
  K.interior({ x0: SX0, z0: 184.1, x1: SX1, z1: SZ1 }, -0.2, CE + 0.05);
  K.navOpen.push([-771.91, 171.5, -771.91, 177, 1.4], [-779.7, 182.5, -779.7, 186, 1.0]);
}

/**
 * Shell colliders replacing the middle block's footprint solid (module-local y, lifted by the loader): the blocks west
 * (tower side and lobby), east (east block and the kitchen's back closet), the storefront line split at the door, the First
 * Street wall, the partition split at its door, everything above the ceiling. Floors as boxes. Elevated pieces keep the far
 * proxy closed (proxyFrom). All inside the middle block's footprint, so the module's hull and lift are unchanged.
 */
function shell(BY) {
  const S = (poly, y0, y1, o = {}) => ({ poly, baseY: BY + y0, topY: BY + y1, surface: 'concrete', ...o });
  const R4 = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const up = { noNav: true, proxyFrom: BY }, br = { surface: 'brick' };
  return {
    solids: [
      S(R4(-785.2, 174, -780.85, 194.85), -2, 24, br), S(R4(-767.45, 174, -765.15, 184.2), -2, 24), S(R4(-765.15, 174, -751.3, 194.85), -2, 24, br),
      S(R4(-780.85, 174, DX[0], 174.35), -2, CE, br), S(R4(DX[1], 174, -767.45, 174.35), -2, CE, br), S(R4(DX[0], 174, DX[1], 174.35), DH, CE, { ...up, surface: 'metal' }),
      S(R4(-780.85, 194.5, -765.15, 194.85), -2, CE, br),
      S(R4(-780.85, 184.0, PX[0], 184.2), -2, CE), S(R4(PX[1], 184.0, -767.45, 184.2), -2, CE), S(R4(PX[0], 184.0, PX[1], 184.2), PH, CE, up),
      S(R4(-780.85, 174, -765.15, 194.85), CE, 24, up),
    ],
    boxes: [
      { min: [-780.85, BY - 0.3, 174.35], max: [-767.45, BY + F, 184.0], surface: 'concrete' },
      { min: [DX[0], BY - 0.3, 174.0], max: [DX[1], BY + F, 174.35], surface: 'concrete' },
      { min: [PX[0], BY - 0.3, 184.0], max: [PX[1], BY + F, 184.2], surface: 'concrete' },
      { min: [-780.85, BY - 0.3, 184.2], max: [-765.15, BY + F, 194.5], surface: 'concrete' },
    ],
  };
}

// ---------------------------------------------------------------- module hook (meredith-south.js)
/**
 * The lounges: colliders, interiorBoxes, navOpen and light descriptors now (dry kit, module-local y; the loader lifts and
 * parents them with the module), meshes and materials in interior.build() (sliced, a single build per page), with the
 * canvases and materials made ahead in interior.warm.
 */
export function meredithSouthInterior(BY = 0) {
  const D = createInterior({ dry: true, baseY: BY, name: 'meredith-south-interior' });
  runPlan(plan(D));
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  for (const l of lights) l.position.y -= BY;
  const sh = shell(BY);
  let warmM = null, building = null;
  return {
    solids: [...solids, ...sh.solids], boxes: [...boxes, ...sh.boxes], interiorBoxes, lights, navOpen,
    interior: {
      // the storefront, the First Street windows and the glass bay are clear: the rooms show from outside (contents past 40 m hidden)
      anchor: [-766, 188], radius: 120, show: 40, see: 120,
      entrances: [[-771.91, 174.0, BY + 1.5], [-776.0, 194.85, BY + 1.5], [-769.8, 194.85, BY + 1.5], [-751.3, 198.4, BY + 7], [-751.3, 198.4, BY + 16], [-748.4, 202, BY + 7], [-748.4, 202, BY + 16]],
      // warm (hotspots.js): the canvas textures one per slice, then the materials, before the build frame
      warm: [...Object.keys(TEXF).map((k) => () => tx(k)), () => { warmM ??= materials(); }],
      // one build only (re-entry mid-build or a retry gets the same promise); the plan runs ~6 ms a frame
      build: () => (building ??= (async () => {
        const M = warmM ?? materials(), K = createInterior({ materials: M, meshOnly: true, name: 'meredith-south-interior' });
        warmM = null; await runPlan(plan(K), 6);
        const { tris } = K.finish();
        K.group.userData.tris = tris;
        K.group.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; }); // interior: no sun-shadow streaks (the shells cast none onto the rooms)
        return { group: K.group };
      })()),
    },
  };
}
