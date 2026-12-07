// Stewart Center interior (alt/academic-core, plan-based hero interior, 2026-12-07): the walk-in ground floor behind stewart.js's
//   exterior, laid out from the official floor plans (internal reference, not committed; no plan room names, numbers or areas here)
//   and two published photos (Fowler Hall from the rear; the west lobby), see reference/hifi-v2/interiors/stewart/.
//   - West lobby: the three portals open into glazed vestibules in an inner screen wall; a tall coffered hall with terrazzo, the
//     Eugene Savage mural over a travertine wall on the east side, Loeb Playhouse doors on the north side, gold pendants.
//   - Grand corridor out east (library and Welcome Center doors, Team Store window), a display case and the Fowler Hall door.
//   - Fowler Hall, seen from its main floor: raked house (maroon seats, centre aisle, side aisles), wood wainscot under warm cove
//     light, peach plaster, a downlit ceiling, a rear soffit with the control-room window (no balcony), a broad black proscenium
//     with a navy border and a blue LED strip, a convex apron with side stairs, the stage behind (curtains, legs, lectern).
//   - East foyer (stairs down to the PMU courtyard doors), south passages and foyers toward Hicks, Welcome Center, HSSE Library.
// Frame: world x/z (origin [0, 0], yaw 0); kit y 0 = the main floor (module base BY + FL; grade is D = -FL). stewart.js is
//   terrainAware (lift 0), so the module frame is world. Colliders eager (dry kit + shell() below), meshes lazy (meshOnly kit built
//   in slices; interior.warm draws the canvases and makes the materials first).
// References: reference/hifi-v2/interiors/stewart/layout-spec.md (element tags plan / photo / inferred), poses.json.
import { AdditiveBlending, CanvasTexture, ClampToEdgeWrapping, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { mats } from './g2-southeast-sh-kit.js';

// ---------------------------------------------------------------- frame and layout (world x/z, kit-local y)
const PI = Math.PI;
const FL = 0.95, D = -FL; // main floor above grade; grade in kit y
const DG = D + 0.03; // the grade foyers' floor top: 3 cm over the flattened ground (no z-fight with the terrain mesh)
const GRADE = [[175.8, 268.0, 182.0, 274.8], [82.3, 280.5, 89.7, 291.0], [150.3, 280.5, 157.7, 290.8]]; // grade foyer rects
const R4 = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// Fowler Hall
const HX0 = 61.0, HX1 = 82.3, HZ0 = 274.8, HZ1 = 288.7, HZM = (HZ0 + HZ1) / 2;
const PX = 60.8, PZ0 = 276.2, PZ1 = 286.8, PH = 5.65; // proscenium wall centre (0.4 thick), opening, head
const SX0 = 54.2, SY = 0.45, SC = 7.35; // stage back wall, stage floor, stage ceiling
const HF = -0.6, XF = 64.6, XR = 78.3, HC = 6.45; // house front floor, rake start / end, house ceiling
const SOF = 3.0, XS = 77.4, WT = 2.4; // rear soffit underside and edge, wainscot top
const AX = 62.4, AB = 62.9; // apron edge at the ends / at the centre line
const fy = (x) => (x <= XF ? HF : x >= XR ? 0 : (HF * (XR - x)) / (XR - XF));
const ax = (z) => AX + (AB - AX) * (1 - ((z - HZM) / ((HZ1 - HZ0) / 2)) ** 2);
// west lobby
const LX = 56.5, VEST = [[242.0, 245.8], [248.7, 252.5], [255.4, 259.2]], SMALL = [236.1, 237.75, 239.4, 261.7, 263.35, 265.0];
const SEATS = [[275.8, 281.05], [282.45, 287.7]];
// render.js volumetric air in the camera boxes (1 = outdoors; unset = the 7x dusty-shed default, which veiled the stage)
const AIR = 0.5, HALL_AIR = 0.35;

// ---------------------------------------------------------------- canvas textures (drawn once per page; warm draws them ahead)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
function rng(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function terraTex() { // 2.4 m: cream terrazzo, fine speckle, brass divider strips on a 0.6 m grid, small red diamonds at the crossings (photo)
  const r = rng(23), c = cv(512, 512), g = c.getContext('2d'), s = 512 / 4;
  g.fillStyle = '#e2d5bd'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const p = r(); g.fillStyle = p < 0.45 ? 'rgba(150,128,100,.35)' : p < 0.75 ? 'rgba(255,250,238,.6)' : p < 0.9 ? 'rgba(120,70,50,.3)' : 'rgba(80,80,80,.25)'; g.fillRect(r() * 512, r() * 512, 1 + r() * 2.5, 1 + r() * 2); }
  g.fillStyle = 'rgba(168,140,88,.75)'; for (let k = 0; k < 4; k++) { g.fillRect(k * s, 0, 2, 512); g.fillRect(0, k * s, 512, 2); }
  g.fillStyle = '#8f3a2a';
  for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const x = i * s + 1, y = j * s + 1; g.beginPath(); g.moveTo(x, y - 13); g.lineTo(x + 13, y); g.lineTo(x, y + 13); g.lineTo(x - 13, y); g.closePath(); g.fill(); }
  return tex(c, 1 / 2.4, 1 / 2.4);
}
function hcarpetTex() { // 1 m: maroon theatre carpet with a small dark-and-gold lattice (photo)
  const r = rng(29), c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#5a2228'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(30,8,10,.22)' : 'rgba(150,70,70,.16)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 64 + 32, y = j * 64 + 32;
    g.strokeStyle = 'rgba(25,8,10,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x + 22, y); g.lineTo(x, y + 22); g.lineTo(x - 22, y); g.closePath(); g.stroke();
    g.fillStyle = 'rgba(190,150,80,.5)'; g.beginPath(); g.arc(x, y, 4, 0, 2 * PI); g.fill();
  }
  return tex(c, 1, 1);
}
function panelTex() { // 1.2 m: vertical wood boards 0.15 m wide, warm mid-brown with grain (photo)
  const r = rng(31), c = cv(256, 256), g = c.getContext('2d'), w = 256 / 8;
  for (let i = 0; i < 8; i++) {
    const v = 0.86 + r() * 0.2; g.fillStyle = `rgb(${(150 * v) | 0},${(98 * v) | 0},${(60 * v) | 0})`; g.fillRect(i * w, 0, w, 256);
    for (let k = 0; k < 26; k++) { g.fillStyle = r() < 0.6 ? 'rgba(70,40,20,.18)' : 'rgba(230,180,130,.12)'; g.fillRect(i * w + 2 + r() * (w - 4), 0, 1 + r(), 256); }
    g.fillStyle = 'rgba(40,22,12,.7)'; g.fillRect(i * w, 0, 1.5, 256);
  }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function booksCanvas() { // 1.2 m x 1.0 m: two shelf rows of book spines (cloth reds, blues, greens, tans), dark shelf back above them
  const r = rng(37), c = cv(256, 256), g = c.getContext('2d'), pal = ['#7a2a22', '#24406b', '#2f5a34', '#b49a5a', '#4a3424', '#9a948a', '#1c1c20', '#6a4a7a'];
  g.fillStyle = '#1e1712'; g.fillRect(0, 0, 256, 256);
  for (const y1 of [128, 256]) for (let x = 2; x < 254;) {
    const w = 4 + r() * 8, hh = 128 * (0.6 + r() * 0.3);
    if (r() < 0.05) { x += w * 2.5; continue; }
    const col = pal[(r() * pal.length) | 0]; g.fillStyle = col; g.fillRect(x, y1 - hh, w - 0.8, hh);
    g.fillStyle = 'rgba(255,240,200,.18)'; g.fillRect(x + w * 0.2, y1 - hh * 0.8, w * 0.5, 2); g.fillRect(x + w * 0.2, y1 - hh * 0.3, w * 0.5, 2);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + w - 1.6, y1 - hh, 0.8, hh);
    x += w;
  }
  return c; // drawn into the atlas (BOOKS region); shelf boards at y 0.05 + 0.5 k
}
// atlas 1024 x 512: signs (public venue names only), EXIT, the blue LED strip, the cove-light wash gradient (y 0..256); the
//   library book-spine tile (x 0..256, y 264..512: BOOKS, uv u 0..0.25, v 0..BV; shelf faces are cut into 1.2 m x 1 m quads)
const AW = 1024, AH = 512, BU = 256 / AW, BV = 248 / AH, auv = (x0, y0, x1, y1) => { const u0 = (x0 + 1) / AW, u1 = (x1 - 1) / AW, v1 = 1 - (y0 + 1) / AH, v0 = 1 - (y1 - 1) / AH; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
const UV = {
  name: auv(0, 0, 1024, 80), fowler: auv(0, 80, 512, 144), loeb: auv(512, 80, 1024, 144), hsse: auv(0, 144, 768, 208),
  exit: auv(768, 144, 896, 208), led: auv(896, 144, 1024, 208), hicks: auv(0, 208, 512, 256), wash: auv(512, 208, 1024, 256),
};
function atlasTex() {
  const c = cv(AW, AH), g = c.getContext('2d'), SS = 'Georgia, "Times New Roman", serif', FT = 'Helvetica, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#d6c8ab'; g.fillRect(0, 0, 1024, 80); // bronze letters on travertine
  g.fillStyle = '#5a3f26'; g.font = `bold 52px ${SS}`; g.fillText('S T E W A R T   C E N T E R', 512, 42);
  const band = (x0, y0, w, h, t, px) => { g.fillStyle = '#17181b'; g.fillRect(x0, y0, w, h); g.fillStyle = '#cfb991'; g.fillRect(x0, y0 + 3, w, 2); g.fillRect(x0, y0 + h - 5, w, 2); g.font = `bold ${px}px ${SS}`; g.fillText(t, x0 + w / 2, y0 + h / 2 + 1); };
  band(0, 80, 512, 64, 'F O W L E R   H A L L', 36); band(512, 80, 512, 64, 'L O E B   P L A Y H O U S E', 34);
  band(0, 144, 768, 64, 'HUMANITIES, SOCIAL SCIENCE & EDUCATION LIBRARY', 26); band(0, 208, 512, 48, 'HICKS LIBRARY  \u2192', 26);
  g.fillStyle = '#0c0c0c'; g.fillRect(768, 144, 128, 64); g.fillStyle = '#ff2a1a'; g.font = `bold 40px ${FT}`; g.fillText('EXIT', 832, 177);
  const led = g.createLinearGradient(0, 144, 0, 208); led.addColorStop(0, '#0a1a60'); led.addColorStop(0.5, '#4a7dff'); led.addColorStop(1, '#0a1a60');
  g.fillStyle = led; g.fillRect(896, 144, 128, 64);
  const wash = g.createLinearGradient(0, 256, 0, 208); wash.addColorStop(0, 'rgba(255,176,100,1)'); wash.addColorStop(0.35, 'rgba(150,92,46,1)'); wash.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = wash; g.fillRect(512, 208, 512, 48);
  g.fillStyle = '#1e1712'; g.fillRect(0, 256, 264, 256); g.drawImage(booksCanvas(), 0, 264, 256, 248);
  const t = tex(c); t.wrapS = t.wrapT = ClampToEdgeWrapping; t.anisotropy = 4; return t;
}
const TEXF = { terra: terraTex, hcarpet: hcarpetTex, panel: panelTex, at: atlasTex };
const TEXC = {}, tx = (k) => (TEXC[k] ??= TEXF[k]());
/** materials, keyed for the kit (only called in build() or its warm-up) */
function materials() {
  const std = (color, rough = 0.85, metal = 0, o = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: DoubleSide, ...o });
  const glow = (color, map, k = 1) => std(0x000000, 0.9, 0, { emissive: color, emissiveIntensity: k, emissiveMap: map || null });
  const at = tx('at');
  const M = {
    // stewart.js's palette (unchanged)
    wall: std(0xe6dfd2, 0.9), floor: std(0xb9b2a6, 0.35), trim: std(0xd8cbb0, 0.7), wood: std(0x6b4a32, 0.55), ceiling: std(0xf1ede4, 0.95),
    carpet: std(0x6a3b33, 0.97), fabric: std(0x2f3e55, 0.95), gold: std(0xcfb991, 0.5, 0.3), dark: std(0x2a2724, 0.8),
    books: std(0xffffff, 0.85, 0, { map: at }), // library stacks: book-spine quads from the atlas
    // lobby and Fowler Hall
    terra: std(0xffffff, 0.3, 0, { map: tx('terra') }), hcarpet: std(0xffffff, 1, 0, { map: tx('hcarpet') }), panel: std(0xffffff, 0.6, 0, { map: tx('panel') }),
    plaster: std(0xd9c0a5, 0.92), navy: std(0x1c2a5a, 0.95), black: std(0x141416, 0.85), stage: std(0x2b211b, 0.6), seat: std(0x5b2229, 0.95),
    cove: glow(0xffc98a, null, 1.4), ctrl: std(0x1a2230, 0.1, 0.3, { emissive: 0x1a2a40, emissiveIntensity: 0.4 }),
    sign: std(0xffffff, 0.5, 0, { map: at }), signGlow: glow(0xffffff, at, 1.3),
    wash: new MeshBasicMaterial({ map: at, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }),
    // the Eugene Savage mural; veined travertine on the lobby walls (photo; ambientCG Travertine009, 1.8 m tile, slab joints 0.9 m)
    ...mats('stewart', { mural: { map: 'mural-1k.jpg', fb: 0x8a7a5a, rough: 0.85 }, trav: { map: 'travertine-1k.jpg', fb: 0xd8cbb0, rough: 0.45 } }),
  };
  M.trav.map.repeat.set(1 / 1.8, 1 / 1.8);
  M.signGlow.color.set(0x111111); M.signGlow.map = at;
  for (const [k, m] of Object.entries(M)) { m.name = `stew_${k}`; m.userData.interior = true; }
  return M;
}

// ---------------------------------------------------------------- the plan (runs twice: dry kit now, meshOnly kit in build)
function* plan(K, ctx) {
  const { xw, eastWins = [] } = ctx;
  const B = (k) => K.buf(k), p3 = (p, y) => [p[0], y, p[1]];
  const qn = (Bk, a, b, c, d, n, uvs) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]); };
  const bx = (k, x0, y0, z0, x1, y1, z1) => K.box(typeof k === 'string' ? B(k) : k, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  const solid = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(R4(x0, z0, x1, z1), y0, y1, op);
  const sbx = (k, x0, y0, z0, x1, y1, z1, op) => { bx(k, x0, y0, z0, x1, y1, z1); solid(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y0, y1, op); };
  // horizontal quad (uv metres), vertical quad a -> b ([x, z]) facing n (uv metres along the wall)
  const hq = (k, x0, z0, x1, z1, y, down = false) => qn(B(k), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const vq = (k, a, b, y0, y1, n, ua = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); qn(B(k), p3(a, y0), p3(b, y0), p3(b, y1), p3(a, y1), n, [[ua, y0], [ua + L, y0], [ua + L, y1], [ua, y1]]); };
  // wall a -> b, y0..y1, facing n, with holes [u0, u1, h0, h1] (u in metres from a)
  const wallH = (k, a, b, y0, y1, n, holes = []) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, P = (u) => [a[0] + ux * u, a[1] + uz * u];
    const hs = holes.filter((h) => h[1] > 0 && h[0] < L && h[3] > y0 && h[2] < y1);
    const U = [...new Set([0, L, ...hs.flatMap((h) => [Math.max(0, h[0]), Math.min(L, h[1])])])].sort((p, q) => p - q);
    const Y = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[2]), Math.min(y1, h[3])])])].sort((p, q) => p - q);
    for (let j = 0; j + 1 < Y.length; j++) for (let i = 0; i + 1 < U.length; i++) {
      if (U[i + 1] - U[i] < 1e-4 || Y[j + 1] - Y[j] < 1e-4) continue;
      const cu = (U[i] + U[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2;
      if (hs.some((h) => cu > h[0] && cu < h[1] && cy > h[2] && cy < h[3])) continue;
      vq(k, P(U[i]), P(U[i + 1]), Y[j], Y[j + 1], n, U[i]);
    }
  };
  // upright panel centred at x, z facing (nx, nz), width w, y0..y1, atlas uvs BL BR TR TL as seen from the front
  const pnl = (k, x, z, nx, nz, w, y0, y1, uvs) => { const rx = (nz * w) / 2, rz = (-nx * w) / 2; qn(B(k), [x - rx, y0, z - rz], [x + rx, y0, z + rz], [x + rx, y1, z + rz], [x - rx, y1, z - rz], [nx, 0, nz], uvs); };
  // pleated drape: a zigzag of strips along z at x (depth dep), facing -x (the house); material is double-sided
  const pleat = (k, x, z0, z1, y0, y1, dep, n) => {
    for (let i = 0; i < n; i++) {
      const za = z0 + ((z1 - z0) * i) / n, zb = z0 + ((z1 - z0) * (i + 1)) / n, s = i % 2 ? 1 : -1;
      qn(B(k), [x + (s * dep) / 2, y0, za], [x - (s * dep) / 2, y0, zb], [x - (s * dep) / 2, y1, zb], [x + (s * dep) / 2, y1, za], [-1, 0, 0]);
    }
  };
  const L = (x, y, z, i, d, c = 0xfff1dc) => K.light(x, y, z, { intensity: i, distance: d, color: c });
  // library shelf run a -> b on its left side (as the kit's bookshelves, 2.1 m, 4 shelves): wood carcass, one book-spine face
  const shelf = (a, b, h = 2.1, dep = 0.35, nS = 4) => {
    const Ln = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / Ln, uz = (b[1] - a[1]) / Ln, nx = -uz, nz = ux, ry = Math.atan2(ux, uz) - PI / 2;
    const at = (u, o) => [a[0] + ux * u + nx * o, a[1] + uz * u + nz * o], WD = B('wood'), c = at(Ln / 2, 0.01), cm = at(Ln / 2, dep / 2);
    K.box(WD, c[0], h / 2, c[1], Ln, h, 0.02, ry);
    for (const u of [0.01, Ln - 0.01]) { const q = at(u, dep / 2); K.box(WD, q[0], h / 2, q[1], 0.02, h, dep, ry); }
    for (let k = 0; k <= nS; k++) K.box(WD, cm[0], 0.05 + k * ((h - 0.1) / nS), cm[1], Ln, 0.025, dep, ry);
    const yT = 0.05 + nS * ((h - 0.1) / nS) - 0.012, BK = B('books'), n = [nx, 0, nz];
    for (let u = 0.02; u < Ln - 0.03; u += 1.2) { // book-spine tile 1.2 m x 1.0 m (rows on the shelf boards at y 0.05 + 0.5 k)
      const u1 = Math.min(u + 1.2, Ln - 0.02), f = ((u1 - u) / 1.2) * BU, p0 = at(u, dep * 0.8), p1 = at(u1, dep * 0.8);
      for (let y = 0.05; y < yT; y += 1.0) {
        const ya = Math.max(y, 0.06), yb = Math.min(y + 1.0, yT), g0 = (ya - y) * BV, g1 = (yb - y) * BV;
        qn(BK, p3(p0, ya), p3(p1, ya), p3(p1, yb), p3(p0, yb), n, [[0, g0], [f, g0], [f, g1], [0, g1]]);
      }
    }
    K.collide([at(0, 0), at(Ln, 0), at(Ln, dep), at(0, dep)], 0, h, { surface: 'wood' });
  };

  yield; // the build's synchronous part stays empty
  // ================================================================ floors and foyer stairs
  K.slab({ x0: 51.0, z0: 234.4, x1: 66.0, z1: 268.0 }, 0, { thick: FL, mat: 'terra' }); // west lobby (photo: terrazzo)
  K.slab({ x0: 51.0, z0: 268.0, x1: 175.8, z1: 274.8 }, 0, { thick: FL }); // grand corridor
  K.slab({ x0: 66.0, z0: 237.9, x1: 112.1, z1: 268.0 }, 0, { thick: FL, mat: 'carpet' }); // HSSE Library
  K.slab({ x0: 162.0, z0: 274.8, x1: 181.75, z1: 287.3 }, 0, { thick: FL }); // Welcome Center
  K.slab({ x0: 82.3, z0: 274.8, x1: 89.7, z1: 280.5 }, 0, { thick: FL }); // south passages (upper part)
  K.slab({ x0: 150.3, z0: 274.8, x1: 157.7, z1: 280.5 }, 0, { thick: FL });
  K.slab({ x0: 175.8, z0: 268.0, x1: 182.0, z1: 274.8 }, DG, { thick: 0.15 }); // east foyer (grade)
  K.slab({ x0: 82.3, z0: 280.5, x1: 89.7, z1: 291.0 }, DG, { thick: 0.15 }); // south foyers (grade)
  K.slab({ x0: 150.3, z0: 280.5, x1: 157.7, z1: 290.8 }, DG, { thick: 0.15 });
  K.stairs({ x: 177.3, z: 271.5, dir: [-1, 0], width: 5.8, y0: DG, rise: FL - 0.03, mat: 'floor', riserMat: 'trim', railMat: 'gold' });
  K.stairs({ x: 86, z: 282, dir: [0, -1], width: 5.6, y0: DG, rise: FL - 0.03, mat: 'floor', riserMat: 'trim', railMat: 'gold' });
  K.stairs({ x: 154, z: 282, dir: [0, -1], width: 5.6, y0: DG, rise: FL - 0.03, mat: 'floor', riserMat: 'trim', railMat: 'gold' });

  yield;
  // ================================================================ west lobby: portal lining, vestibules, screen wall
  {
    const xl = (z) => xw(z) + 0.75, LA = [xl(234.75), 234.75], LB = [xl(274.5), 274.5], pu = (zc) => zc - 234.75;
    // west lining behind the portals: open double glass doors under clear transoms, small windows (blinds behind) (photo)
    K.wallWithOpenings(LA, LB, {
      y0: 0, y1: 2.15, thick: 0.16, mat: 'trav',
      doors: VEST.map(([a, b]) => (a + b) / 2).map((zc) => ({ u0: pu(zc) - 1.8, u1: pu(zc) + 1.8, y1: 2.15, glass: true })),
      windows: SMALL.map((zc) => ({ u0: pu(zc) - 0.5, u1: pu(zc) + 0.5, y0: 0.4, y1: 1.8 })),
    });
    K.wallWithOpenings(LA, LB, { y0: 2.15, y1: 7.15, thick: 0.16, mat: 'trav', windows: VEST.map(([a, b]) => (a + b) / 2).map((zc) => ({ u0: pu(zc) - 1.8, u1: pu(zc) + 1.8, y0: 2.15, y1: 5.85 })) });
    for (const zc of SMALL) vq('ceiling', [xl(zc) + 0.14, zc - 0.5], [xl(zc) + 0.14, zc + 0.5], 0.4, 1.8, [-1, 0, 0]); // blinds
    // inner screen wall: a glazed vestibule behind each portal (plan), transom glass over the doors; the pockets between are closed
    K.wallWithOpenings([LX, 268.0], [LX, 234.75], {
      y1: 7.15, thick: 0.2, mat: 'trav',
      doors: VEST.map(([a, b]) => { const zc = (a + b) / 2; return { u0: 268 - (zc + 1.6), u1: 268 - (zc - 1.6), y1: 2.4, glass: true }; }),
      windows: VEST.map(([a, b]) => { const zc = (a + b) / 2; return { u0: 268 - (zc + 1.6), u1: 268 - (zc - 1.6), y0: 2.55, y1: 5.85 }; }),
    });
    K.wallWithOpenings([LX, 274.5], [LX, 268.0], { y1: 7.15, thick: 0.2, mat: 'trav' });
    for (const [a, b] of VEST) {
      for (const z of [a, b]) K.wallWithOpenings([xl(z) + 0.08, z], [LX - 0.1, z], { y1: 7.15, thick: 0.16, mat: 'trav' });
      hq('dark', xl(a) + 0.25, a + 0.15, LX - 0.25, b - 0.15, 0.006); // walk-off mat
    }
    hq('ceiling', 51.0, 234.75, 66.0, 268.0, 7.15, true); hq('ceiling', 51.0, 268.0, LX, 274.5, 7.15, true);
    K.interior({ x0: 51.0, z0: 234.4, x1: 66.0, z1: 268.0 }, 0, 7.15, { fog: AIR });
  }
  yield;
  // ================================================================ west lobby: north (Loeb Playhouse), east (mural, library), ceiling
  {
    const WD = B('wood'), GD = B('gold'), TR = B('trim');
    K.wallWithOpenings([66.0, 234.6], [xw(234.6) + 0.05, 234.6], { y1: 7.15, thick: 0.3, mat: 'trav' });
    for (const xc of [60.75, 64.0]) { // walnut door pairs in travertine frames (plan positions; photo finishes)
      K.box(TR, xc, 1.3, 234.79, 2.3, 2.6, 0.06);
      for (const s of [-1, 1]) K.box(WD, xc + s * 0.48, 1.24, 234.84, 0.94, 2.44, 0.05);
      for (const s of [-0.1, 0.1]) K.box(GD, xc + s, 1.1, 234.88, 0.04, 0.6, 0.04);
    }
    bx('gold', 59.35, 2.88, 234.75, 65.45, 3.72, 234.8); pnl('sign', 62.4, 234.81, 0, 1, 5.6, 2.95, 3.65, UV.loeb);
    sbx('steel', 62.1, 0.72, 234.75, 62.6, 0.95, 235.12); bx('dark', 62.12, 0.95, 234.75, 62.58, 1.25, 234.8); // drinking fountain
    solid(62.1, 234.75, 62.6, 235.12, 0, 0.72);
    // east: one 0.6 m wall shared with the library (two glass doors), the Eugene Savage mural over a travertine wall (photo)
    K.wallWithOpenings([66.0, 268.0], [66.0, 234.75], { y1: 7.15, thick: 0.6, mat: 'trav', doors: [{ u0: 8.7, u1: 10.7, y1: 2.2, glass: true }, { u0: 22.3, u1: 24.5, y1: 2.4, glass: true }] });
    pnl('sign', 65.56, 258.3, -1, 0, 2.4, 2.24, 2.44, UV.hsse);
    for (const [z0, z1] of [[262.3, 264.3], [238.8, 240.7]]) { bx('wood', 65.66, 0, z0, 65.7, 2.3, z1); bx('trim', 65.64, 2.3, z0 - 0.08, 65.7, 2.38, z1 + 0.08); } // closed doors
    qn(B('mural'), [65.69, 2.65, 240.5], [65.69, 2.65, 258.0], [65.69, 6.95, 258.0], [65.69, 6.95, 240.5], [-1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    K.box(TR, 65.64, 2.5, 249.25, 0.12, 0.3, 17.9); K.box(TR, 65.64, 7.08, 249.25, 0.12, 0.26, 17.9); // travertine frame
    K.box(TR, 65.64, 4.8, 240.35, 0.12, 4.6, 0.3); K.box(TR, 65.64, 4.8, 258.15, 0.12, 4.6, 0.3);
    bx('trav', 65.62, 0, 246.2, 65.7, 2.45, 256.8); pnl('sign', 65.605, 251.25, -1, 0, 6.4, 1.45, 1.95, UV.name); // travertine wall + name
    for (const z of [247.4, 255.6]) bx('dark', 65.6, 0.95, z - 0.3, 65.62, 1.45, z + 0.3); // plaques
    // coffered ceiling, gold pendants
    for (const x of [59.0, 61.5, 64.0]) K.box(TR, x, 6.97, 251.4, 0.22, 0.36, 33.2);
    for (let z = 237.2; z < 267.9; z += 2.5) K.box(TR, 61.25, 6.97, z, 9.4, 0.36, 0.22);
    K.box(B('wall'), 61.25, 5.675, 268.2, 9.5, 2.95, 0.32); // bulkhead down to the corridor ceiling
    for (const zc of [242.0, 251.0, 260.0]) {
      K.box(B('light'), 61.25, 6.05, zc, 1.1, 0.06, 1.1); K.box(GD, 61.25, 6.1, zc, 1.3, 0.1, 1.3);
      for (const [dx, dz] of [[-0.6, -0.6], [0.6, 0.6]]) K.beam(GD, [61.25 + dx, 6.15, zc + dz], [61.25 + dx, 7.15, zc + dz], 0.025);
      K.lightPool(61.25, zc, 3.6, { y: 0.008, intensity: 0.22 });
    }
    L(61.25, 5.7, 242.0, 15, 20, 0xffeccc); L(61.25, 5.7, 260.0, 15, 20, 0xffeccc);
    K.loungeSeating(61.5, 239.6, { yaw: 0 }); K.loungeSeating(61.5, 263.2, { yaw: PI });
  }

  yield;
  // ================================================================ grand corridor (x 56.5..175.8, z 268..274.8)
  {
    const TR = B('trim'), GD = B('gold'), DK = B('dark');
    const north = [[99.0, 101.4]], south = [[78.6, 80.4], [82.6, 89.4], [150.6, 157.4], [163.0, 175.0]];
    K.wallWithOpenings([175.8, 268.2], [66.3, 268.2], { y1: 4.2, thick: 0.3, doors: [{ u0: 175.8 - 101.4, u1: 175.8 - 99.0, y1: 2.6, glass: true }] });
    K.wallWithOpenings([51.8, 274.65], [175.8, 274.65], {
      y1: 4.2, thick: 0.3,
      doors: south.map(([a, b]) => ({ u0: a - 51.8, u1: b - 51.8, y1: a < 80 ? 2.4 : 3.6 })),
      windows: [{ u0: 132 - 51.8, u1: 146 - 51.8, y0: 0.6, y1: 2.8 }],
    });
    K.ceilingGrid({ x0: 56.6, z0: 268.35, x1: 175.8, z1: 274.5 }, 4.2, { maxLights: 2, intensity: 12, distance: 22 });
    for (let x = 69.6; x < 175; x += 7.2) { // travertine pilasters every 7.2 m (skipping openings and the display case)
      if (!north.some(([a, b]) => x > a - 0.9 && x < b + 0.9)) K.box(TR, x, 2.1, 268.42, 0.75, 4.2, 0.14);
      if (!south.some(([a, b]) => x > a - 0.9 && x < b + 0.9) && !(x > 131.2 && x < 146.8) && !(x > 67.4 && x < 75)) K.box(TR, x, 2.1, 274.43, 0.75, 4.2, 0.14);
    }
    for (const z of [268.37, 274.48]) K.box(GD, 113.8, 3.6, z, 124, 0.06, 0.02);
    // display case on the south wall (photo), the Fowler Hall door's gold name band
    sbx('wood', 68.25, 0, 274.15, 74.1, 0.9, 274.5); sbx('glass', 68.3, 0.9, 274.17, 74.05, 2.3, 274.5);
    bx('wood', 68.25, 2.3, 274.15, 74.1, 2.4, 274.5); bx('light', 68.4, 2.29, 274.25, 73.95, 2.295, 274.45);
    for (const x of [69.7, 71.2, 72.7]) bx(DK, x - 0.25, 0.9, 274.3, x + 0.25, 1.35 + (x % 3) * 0.1, 274.45);
    bx('gold', 77.9, 2.66, 274.44, 81.1, 3.14, 274.49); pnl('sign', 79.5, 274.43, 0, -1, 3.0, 2.72, 3.08, UV.fowler);
    K.box(B('wood'), 58.5, 1.1, 274.47, 1.8, 2.2, 0.05); K.box(TR, 58.5, 1.13, 274.48, 2.0, 2.3, 0.03); // stage door (closed)
    K.box(DK, 139, 1.7, 275.6, 14, 3.4, 0.05); // Team Store window display
    for (const y of [0.6, 1.3, 2.0]) K.box(TR, 139, y, 275.3, 13.8, 0.04, 0.5);
    for (let k = 0; k < 18; k++) { const x = 132.6 + k * 0.75, y = [0.62, 1.32, 2.02][k % 3]; K.box(k % 2 ? GD : DK, x, y + 0.2, 275.25, 0.42, 0.36 + (k % 3) * 0.04, 0.3); }
    K.box(GD, 139, 3.15, 274.47, 6, 0.3, 0.04); // TEAM STORE sign
    K.interior({ x0: LX, z0: 268.0, x1: 175.8, z1: 274.8 }, 0, 4.2, { fog: AIR });
  }

  yield;
  // ================================================================ east foyer (grade) + PMU courtyard doors; south passages toward Hicks
  K.wallWithOpenings([175.8, 268.2], [181.75, 268.2], { y0: D, y1: 4.2, thick: 0.3 });
  K.wallWithOpenings([175.8, 274.65], [181.6, 274.65], { y0: D, y1: 4.2, thick: 0.3 });
  K.wallWithOpenings([181.75, 274.8], [181.75, 268.0], { y0: D, y1: 4.2, thick: 0.3, doors: [{ u0: 0.8, u1: 4.8, y1: 2.25, glass: true }] });
  K.ceilingGrid({ x0: 175.8, z0: 268.35, x1: 181.6, z1: 274.5 }, 4.2, { lights: false });
  K.lightPool(178.8, 271.4, 2.6, { y: DG + 0.008, intensity: 0.2 });
  K.interior({ x0: 175.8, z0: 268.0, x1: 182.0, z1: 274.8 }, D, 4.2, { fog: AIR });
  for (const [xa, xb, zL, xc] of [[82.45, 89.55, 290.85, 86], [150.45, 157.55, 290.6, 154]]) {
    // the west passage's wall carries Fowler Hall's east door (upper level, floor 0)
    K.wallWithOpenings([xa, 274.8], [xa, zL - 0.15], { y0: D, y1: 4.2, thick: 0.3, doors: xa < 100 ? [{ u0: 2.6, u1: 4.4, y0: 0, y1: 2.4 }] : [] });
    K.wallWithOpenings([xb, zL - 0.15], [xb, 274.8], { y0: D, y1: 4.2, thick: 0.3 });
    K.wallWithOpenings([xa - 0.15, zL], [xb + 0.15, zL], { y0: D, y1: 4.2, thick: 0.3, doors: [{ u0: xc - 1.8 - (xa - 0.15), u1: xc + 1.8 - (xa - 0.15), y1: 2.15, glass: true }] });
    K.ceilingGrid({ x0: xa + 0.15, z0: 274.8, x1: xb - 0.15, z1: zL - 0.15 }, 4.2, { lights: false });
    bx('gold', xc - 1.6, 2.92, 274.95, xc + 1.6, 3.28, 274.99); pnl('sign', xc, 274.94, 0, -1, 3.0, 2.96, 3.24, UV.hicks);
    K.lightPool(xc, 277.6, 2.4, { y: 0.008, intensity: 0.18 }); K.lightPool(xc, 286.0, 2.6, { y: DG + 0.008, intensity: 0.18 });
    K.interior({ x0: xa - 0.15, z0: 274.8, x1: xb + 0.15, z1: zL + 0.15 }, D, 4.2, { fog: AIR });
  }

  yield;
  // ================================================================ Welcome Center with the glazed drum
  {
    K.wallWithOpenings([162.15, 274.8], [162.15, 287.15], { y1: 4.2, thick: 0.3 });
    K.wallWithOpenings([181.75, 287.0], [162.3, 287.0], { y1: 4.2, thick: 0.3 });
    K.wallWithOpenings([181.75, 274.8], [181.75, 287.0], { y1: 4.2, thick: 0.3, windows: eastWins.map(([za, zb]) => ({ u0: za - 274.8, u1: zb - 274.8, y0: 0.15, y1: 2.15 })) });
    K.ceilingGrid({ x0: 162.3, z0: 274.8, x1: 181.6, z1: 286.85 }, 4.2, { lights: false });
    const [cx, cz, r] = [172, 281, 1.6], GL = B('glass'), BR = B('gold'), n = 16;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * PI * 2, a1 = ((i + 1) / n) * PI * 2, am = (a0 + a1) / 2;
      const p0 = [cx + r * Math.cos(a0), cz + r * Math.sin(a0)], p1 = [cx + r * Math.cos(a1), cz + r * Math.sin(a1)];
      qn(GL, [p0[0], 0.12, p0[1]], [p1[0], 0.12, p1[1]], [p1[0], 2.5, p1[1]], [p0[0], 2.5, p0[1]], [Math.cos(am), 0, Math.sin(am)]);
      K.beam(BR, [p0[0], 0.06, p0[1]], [p1[0], 0.06, p1[1]], 0.12); K.beam(BR, [p0[0], 2.56, p0[1]], [p1[0], 2.56, p1[1]], 0.12);
      if (i % 4 === 0) K.beam(BR, [p0[0], 0.1, p0[1]], [p0[0], 2.52, p0[1]], 0.05);
    }
    K.box(B('dark'), cx, 0.5, cz, 1.2, 1.0, 1.2); K.box(BR, cx, 1.35, cz, 0.7, 0.7, 0.12); // display plinth + gold block-P plaque
    K.collide(R4(cx - r, cz - r, cx + r, cz + r), 0, 2.6, { surface: 'glass' });
    K.box(B('wood'), 166.5, 0.52, 285.4, 3.4, 1.04, 0.75); K.box(B('trim'), 166.5, 1.06, 285.4, 3.6, 0.05, 0.9);
    K.collide(R4(164.7, 284.9, 168.3, 285.9), 0, 1.1, { surface: 'wood' });
    K.loungeSeating(177.5, 283.5, { yaw: PI, n: 2 });
    L(cx, 3.7, cz, 11, 15);
    K.interior({ x0: 162.0, z0: 274.8, x1: 181.9, z1: 287.3 }, 0, 4.2, { fog: AIR });
  }

  yield;
  // ================================================================ HSSE Library: rotunda with a circular desk, stacks, study tables
  {
    const TR = B('trim'), WD = B('wood'), CB = B('ceiling'), LT = B('light');
    K.wallWithOpenings([66.3, 238.05], [111.95, 238.05], { y1: 4.25, thick: 0.3 });
    K.wallWithOpenings([111.95, 238.05], [111.95, 268.05], { y1: 4.25, thick: 0.3 });
    const [rx, rz] = [100.5, 251], RQ = 6.6, CH = 4.25, DH = 5.6;
    K.ceilingGrid({ x0: 66.3, z0: 238.2, x1: 111.8, z1: rz - RQ }, CH, { lights: false });
    K.ceilingGrid({ x0: 66.3, z0: rz + RQ, x1: 111.8, z1: 268.05 }, CH, { lights: false });
    K.ceilingGrid({ x0: 66.3, z0: rz - RQ, x1: rx - RQ, z1: rz + RQ }, CH, { lights: false });
    K.ceilingGrid({ x0: rx + RQ, z0: rz - RQ, x1: 111.8, z1: rz + RQ }, CH, { lights: false });
    const n = 32, cp = (a, rr) => [rx + rr * Math.cos(a), rz + rr * Math.sin(a)];
    for (let i = 0; i < n; i++) { // square-to-circle ceiling, drum wall, shallow dome disc with an oculus light
      const a0 = (i / n) * PI * 2, a1 = ((i + 1) / n) * PI * 2, am = (a0 + a1) / 2;
      const s0 = RQ / Math.max(Math.abs(Math.cos(a0)), Math.abs(Math.sin(a0))), s1 = RQ / Math.max(Math.abs(Math.cos(a1)), Math.abs(Math.sin(a1)));
      const c0 = cp(a0, RQ), c1 = cp(a1, RQ), q0 = cp(a0, s0), q1 = cp(a1, s1), d0 = cp(a0, 1.4), d1 = cp(a1, 1.4);
      qn(CB, [c0[0], CH, c0[1]], [c1[0], CH, c1[1]], [q1[0], CH, q1[1]], [q0[0], CH, q0[1]], [0, -1, 0]);
      qn(CB, [c0[0], CH, c0[1]], [c1[0], CH, c1[1]], [c1[0], DH, c1[1]], [c0[0], DH, c0[1]], [-Math.cos(am), 0, -Math.sin(am)]);
      qn(CB, [c0[0], DH, c0[1]], [c1[0], DH, c1[1]], [d1[0], DH, d1[1]], [d0[0], DH, d0[1]], [0, -1, 0]);
      qn(LT, [d0[0], DH - 0.01, d0[1]], [d1[0], DH - 0.01, d1[1]], [rx, DH - 0.01, rz], [rx, DH - 0.01, rz], [0, -1, 0]);
      K.beam(TR, [c0[0], CH - 0.12, c0[1]], [c1[0], CH - 0.12, c1[1]], 0.24); // ring beam
    }
    yield;
    for (let k = 0; k < 12; k++) { const a = (k / 12) * PI * 2 + PI / 12, p = cp(a, 6.2); K.column(p[0], p[1], { r: 0.32, y1: CH, mat: 'trim', seg: 10 }); }
    yield;
    const nd = 20; // circular service desk r 2.4 (opening to the east for the staff)
    for (let i = 1; i < nd - 1; i++) {
      const a0 = (i / nd) * PI * 2, a1 = ((i + 1) / nd) * PI * 2, am = (a0 + a1) / 2, len = 2 * 2.4 * Math.sin(PI / nd) + 0.02;
      const p = cp(am, 2.4), ry = Math.atan2(-Math.cos(am), -Math.sin(am));
      K.box(WD, p[0], 0.5, p[1], len, 1.0, 0.5, ry); K.box(TR, p[0], 1.03, p[1], len + 0.04, 0.06, 0.62, ry);
      const o0 = cp(a0, 2.7), o1 = cp(a1, 2.7), i0 = cp(a0, 2.1), i1 = cp(a1, 2.1);
      K.collide([i0, o0, o1, i1], 0, 1.06, { surface: 'wood' });
    }
    for (const z of [242.0, 246.0, 250.0]) { shelf([69.5, z], [75.5, z]); shelf([75.5, z], [69.5, z]); }
    shelf([78.0, 238.22], [91.0, 238.22]);
    yield;
    K.studyTables({ x0: 79.0, z0: 242.5, x1: 91.5, z1: 248.5 });
    yield;
    K.studyTables({ x0: 79.0, z0: 248.5, x1: 91.5, z1: 254.5 });
    K.loungeSeating(75.0, 264.6, { yaw: 0 });
    K.box(B('gold'), 100.5, 3.6, 267.88, 5.0, 0.3, 0.04); // HSSE LIBRARY sign over the corridor door
    L(rx, 4.9, rz, 14, 16);
    for (const [x, z] of [[72.5, 246.0], [85.2, 248.5], [76.0, 262.0]]) K.lightPool(x, z, 3.2, { y: 0.008, intensity: 0.2 });
    K.interior({ x0: 66.0, z0: 237.9, x1: 112.1, z1: 268.0 }, 0, DH, { fog: AIR });
  }

  yield;
  // ================================================================ Fowler Hall: house floor, apron, stage floor (floor colliders noNav)
  {
    const s = -HF / (XR - XF);
    hq('hcarpet', HX0, HZ0, XF, HZ1, HF);
    qn(B('hcarpet'), [XF, HF, HZ0], [XR, 0, HZ0], [XR, 0, HZ1], [XF, HF, HZ1], [-s, 1, 0], [[XF, HZ0], [XR, HZ0], [XR, HZ1], [XF, HZ1]]);
    hq('hcarpet', XR, HZ0, HX1, HZ1, 0);
    solid(HX0, HZ0, XF, HZ1, D - 0.1, HF, { noNav: true });
    for (let i = 0; i < 12; i++) { const a = XF + ((XR - XF) * i) / 12, b = XF + ((XR - XF) * (i + 1)) / 12; solid(a, HZ0, b, HZ1, D - 0.1, fy((a + b) / 2), { noNav: true }); }
    solid(XR, HZ0, HX1, HZ1, D - 0.1, 0, { noNav: true });
    // stage floor and the convex apron (photo: the apron edge spans nearly the full width, bulging at the centre)
    hq('stage', SX0, HZ0, HX0, HZ1, SY);
    solid(SX0, HZ0, HX0, HZ1, D - 0.1, SY, { noNav: true });
    const NA = 8;
    for (let i = 0; i < NA; i++) {
      const za = HZ0 + ((HZ1 - HZ0) * i) / NA, zb = HZ0 + ((HZ1 - HZ0) * (i + 1)) / NA, xa = ax(za), xb = ax(zb);
      qn(B('stage'), [HX0, SY, za], [xa, SY, za], [xb, SY, zb], [HX0, SY, zb], [0, 1, 0], [[HX0, za], [xa, za], [xb, zb], [HX0, zb]]);
      const nx = zb - za, nz = -(xb - xa), nl = Math.hypot(nx, nz);
      vq('black', [xa, za], [xb, zb], HF, SY, [nx / nl, 0, nz / nl]);
      bx('stage', Math.min(xa, xb) - 0.04, SY - 0.03, za, Math.max(xa, xb) + 0.02, SY + 0.005, zb); // nosing
      solid(HX0, za, (xa + xb) / 2, zb, D - 0.1, SY, { noNav: true });
    }
    // side stairs up to the apron ends (photo: at the extreme ends along the side walls)
    for (const z of [HZ0 + 0.7, HZ1 - 0.7]) K.stairs({ x: 64.5, z, dir: [-1, 0], width: 1.3, y0: HF, rise: SY - HF, maxStep: 0.16, tread: 0.3, mat: 'hcarpet', riserMat: 'black', stringerMat: 'panel', railMat: 'metal' });
    K.interior({ x0: HX0, z0: HZ0, x1: HX1, z1: HZ1 }, HF, HC, { fog: HALL_AIR });
    K.interior({ x0: SX0, z0: HZ0, x1: HX0, z1: HZ1 }, HF, SC, { fog: HALL_AIR });
  }

  yield;
  // ================================================================ Fowler Hall: seats (15 rows x 2 sections x 10; maroon, wood ends; photo)
  {
    const ST = B('seat'), DK = B('dark'), WD = B('wood');
    for (let r = 0; r < 15; r++) {
      const xr = 65.3 + r * 0.86, y = fy(xr);
      for (const [z0, z1] of SEATS) {
        for (let k = 0; k < 10; k++) {
          const za = z0 + k * 0.525 + 0.03, zb = za + 0.465;
          qn(ST, [xr - 0.25, y + 0.45, za], [xr + 0.15, y + 0.45, za], [xr + 0.15, y + 0.45, zb], [xr - 0.25, y + 0.45, zb], [0, 1, 0]);
          qn(ST, [xr + 0.14, y + 0.45, za], [xr + 0.14, y + 0.45, zb], [xr + 0.28, y + 1.02, zb], [xr + 0.28, y + 1.02, za], [-0.97, 0.24, 0]);
          if (k) K.box(DK, xr, y + 0.62, z0 + k * 0.525, 0.42, 0.05, 0.05);
        }
        qn(DK, [xr + 0.3, y + 0.12, z0], [xr + 0.3, y + 0.12, z1], [xr + 0.3, y + 1.02, z1], [xr + 0.3, y + 1.02, z0], [1, 0, 0]);
        for (const zz of [z0, z1]) K.box(WD, xr + 0.02, y + 0.42, zz, 0.56, 0.84, 0.06);
        solid(xr - 0.28, z0 - 0.04, xr + 0.31, z1 + 0.04, y - 0.2, y + 0.9, { surface: 'wood' });
      }
      if (r % 3 === 2) yield;
    }
    // rear partition behind the last row (seat sections only), the aisle open at the centre and the sides
    for (const [z0, z1] of SEATS) { sbx('wood', 78.0, -0.05, z0, 78.15, 1.05, z1, { surface: 'wood' }); bx('dark', 77.98, 1.05, z0, 78.17, 1.09, z1); }
  }

  yield;
  // ================================================================ Fowler Hall: linings (wood wainscot, cove light, peach plaster), ceiling, soffit
  {
    const N = [0, 0, 1], S = [0, 0, -1], E = [-1, 0, 0];
    wallH('panel', [HX0, HZ0 + 0.03], [HX1, HZ0 + 0.03], HF, WT, N, [[17.6, 19.4, 0, 2.4]]);
    wallH('panel', [HX0, HZ1 - 0.03], [HX1, HZ1 - 0.03], HF, WT, S);
    wallH('panel', [HX1 - 0.03, HZ0], [HX1 - 0.03, HZ1], HF, WT, E, [[2.6, 4.4, 0, 2.4]]);
    vq('plaster', [HX0, HZ0 + 0.03], [XS, HZ0 + 0.03], WT, HC, N); vq('plaster', [XS, HZ0 + 0.03], [HX1, HZ0 + 0.03], WT, SOF, N);
    vq('plaster', [HX0, HZ1 - 0.03], [XS, HZ1 - 0.03], WT, HC, S); vq('plaster', [XS, HZ1 - 0.03], [HX1, HZ1 - 0.03], WT, SOF, S);
    vq('plaster', [HX1 - 0.03, HZ0], [HX1 - 0.03, HZ1], WT, SOF, E);
    // wood ledge with a warm cove strip along the wainscot top, a soft wash on the plaster above (photo)
    const wash = (a, b, n) => qn(B('wash'), p3(a, WT + 0.04), p3(b, WT + 0.04), p3(b, WT + 1.3), p3(a, WT + 1.3), n, UV.wash);
    bx('wood', HX0, WT - 0.06, HZ0, HX1, WT + 0.03, HZ0 + 0.16); bx('wood', HX0, WT - 0.06, HZ1 - 0.16, HX1, WT + 0.03, HZ1);
    bx('wood', HX1 - 0.16, WT - 0.06, HZ0, HX1, WT + 0.03, HZ1);
    vq('cove', [HX0, HZ0 + 0.165], [HX1, HZ0 + 0.165], WT + 0.03, WT + 0.07, N); vq('cove', [HX0, HZ1 - 0.165], [HX1, HZ1 - 0.165], WT + 0.03, WT + 0.07, S);
    vq('cove', [HX1 - 0.165, HZ0], [HX1 - 0.165, HZ1], WT + 0.03, WT + 0.07, E);
    wash([HX0, HZ0 + 0.045], [XS, HZ0 + 0.045], N); wash([HX0, HZ1 - 0.045], [XS, HZ1 - 0.045], S);
    // ceiling with downlights; the rear soffit (control room above, no balcony): window, fascia, downlights
    hq('ceiling', HX0, HZ0, XS, HZ1, HC, true);
    for (let x = 62.6; x < XS - 0.5; x += 2.4) for (let z = HZ0 + 1.15; z < HZ1 - 0.5; z += 2.3) hq('light', x - 0.16, z - 0.16, x + 0.16, z + 0.16, HC - 0.012, true);
    hq('ceiling', XS, HZ0, HX1, HZ1, SOF, true);
    for (let z = HZ0 + 1.2; z < HZ1 - 0.5; z += 2.3) for (const x of [79.0, 81.0]) hq('light', x - 0.14, z - 0.14, x + 0.14, z + 0.14, SOF - 0.012, true);
    const W0 = 279.75, W1 = 283.75, WY0 = 3.55, WY1 = 4.45;
    wallH('plaster', [XS, HZ0], [XS, HZ1], SOF, HC, E, [[W0 - HZ0, W1 - HZ0, WY0, WY1]]);
    qn(B('ctrl'), [XS + 0.12, WY0, W0], [XS + 0.12, WY0, W1], [XS + 0.12, WY1, W1], [XS + 0.12, WY1, W0], E);
    for (const [y0, y1] of [[WY0 - 0.06, WY0], [WY1, WY1 + 0.06]]) bx('dark', XS - 0.02, y0, W0 - 0.06, XS + 0.14, y1, W1 + 0.06);
    for (const z of [W0 - 0.06, (W0 + W1) / 2 - 0.03, W1]) bx('dark', XS - 0.02, WY0, z, XS + 0.14, WY1, z + 0.06);
    bx('wood', XS - 0.1, SOF - 0.28, HZ0, XS, SOF + 0.04, HZ1); // fascia
    // doors folded open against the linings, EXIT signs over them
    vq('wood', [77.7, HZ0 + 0.05], [78.6, HZ0 + 0.05], 0, 2.35, N); vq('wood', [80.4, HZ0 + 0.05], [81.3, HZ0 + 0.05], 0, 2.35, N);
    vq('wood', [HX1 - 0.05, 276.5], [HX1 - 0.05, 277.4], 0, 2.35, E); vq('wood', [HX1 - 0.05, 279.2], [HX1 - 0.05, 280.1], 0, 2.35, E);
    vq('wood', [HX1 - 0.05, 286.0], [HX1 - 0.05, 287.0], 0, 2.2, E); // service door (closed)
    pnl('signGlow', 79.5, HZ0 + 0.06, 0, 1, 0.4, 2.52, 2.72, UV.exit); pnl('signGlow', HX1 - 0.06, 278.3, -1, 0, 0.4, 2.52, 2.72, UV.exit);
  }

  yield;
  // ================================================================ Fowler Hall: proscenium, stage dressing, lights
  {
    // broad black proscenium (photo), a grille over the opening
    K.wallWithOpenings([PX, HZ1], [PX, HZ0], { y0: HF, y1: SC, thick: 0.4, mat: 'black', revealMat: 'black', doors: [{ u0: HZ1 - PZ1, u1: HZ1 - PZ0, y0: HF, y1: PH }] });
    bx('dark', HX0, 5.85, 280.3, HX0 + 0.04, 6.3, 282.8);
    for (let z = 280.4; z < 282.75; z += 0.16) bx('trim', HX0 + 0.04, 5.88, z, HX0 + 0.06, 6.27, z + 0.04);
    // stage box: black linings and ceiling, doors
    vq('black', [SX0, HZ0 + 0.03], [PX - 0.2, HZ0 + 0.03], SY, SC, [0, 0, 1]); vq('black', [SX0, HZ1 - 0.03], [PX - 0.2, HZ1 - 0.03], SY, SC, [0, 0, -1]);
    vq('black', [SX0 + 0.03, HZ0], [SX0 + 0.03, HZ1], SY, SC, [1, 0, 0]);
    hq('black', SX0, HZ0, PX - 0.2, HZ1, SC, true);
    vq('wood', [57.6, HZ0 + 0.05], [59.4, HZ0 + 0.05], SY, SY + 2.2, [0, 0, 1]); // stage door to the corridor
    vq('metal', [56.3, HZ1 - 0.05], [58.6, HZ1 - 0.05], SY, SY + 2.4, [0, 0, -1]); // exterior loading door
    // drapes: navy back curtain, navy border with the blue LED strip, gathered main-curtain tabs (photo); black legs and borders
    pleat('navy', 55.3, HZ0 + 0.05, HZ1 - 0.05, SY, SC - 0.3, 0.12, 44);
    pleat('navy', 60.35, PZ0 - 0.6, PZ1 + 0.6, PH - 0.85, PH + 0.1, 0.08, 40);
    pnl('signGlow', 60.28, HZM, -1, 0, PZ1 - PZ0 + 1.2, PH - 0.88, PH - 0.83, UV.led);
    pleat('navy', 60.3, PZ0, PZ0 + 1.3, SY, PH - 0.8, 0.1, 8); pleat('navy', 60.3, PZ1 - 1.3, PZ1, SY, PH - 0.8, 0.1, 8);
    for (const x of [58.4, 56.8]) {
      bx('black', x - 0.03, SY, HZ0, x + 0.03, SC, PZ0 + 1.0); bx('black', x - 0.03, SY, PZ1 - 1.0, x + 0.03, SC, HZ1);
      bx('black', x - 0.03, PH - 0.3, HZ0, x + 0.03, SC, HZ1);
    }
    sbx('wood', 59.15, SY, 284.95, 59.65, SY + 1.05, 285.45, { surface: 'wood' }); bx('wood', 59.1, SY + 1.05, 284.9, 59.7, SY + 1.1, 285.5); // lectern
    K.beam(B('metal'), [59.8, 6.4, HZ0 + 0.6], [59.8, 6.4, HZ1 - 0.6], 0.05);
    for (let z = HZ0 + 1.6; z < HZ1 - 1; z += 1.2) bx('dark', 59.68, 6.0, z - 0.14, 59.92, 6.36, z + 0.14);
    L(70.5, 5.7, HZM, 18, 26, 0xffe2c0); L(58.6, 5.4, 281.6, 14, 14);
    K.lightPool(58.2, HZM, 4.2, { y: SY + 0.008, intensity: 0.26, sz: 1.4 });
    K.lightPool(80.3, HZM, 2.2, { y: 0.008, intensity: 0.2, sz: 2.6 });
    K.lightPool(71.0, HZM, 3.0, { y: fy(71) + 0.02, intensity: 0.12, sx: 2.0, sz: 0.5 });
  }
}

/**
 * Shell colliders (world): the old closed Fowler box is now the hall and stage, so the masses round them stay closed: the backstage
 * strip, the strip south of the hall, the mass east of it, and roof caps over the hall (raised; the far proxy stays closed via
 * proxyFrom).
 */
function shell(BY) {
  const S = (poly, y0, y1, o = {}) => ({ poly, baseY: y0, topY: y1, surface: 'brick', ...o });
  return [
    S(R4(51.1, HZ0, SX0, 289.7), BY - 2, BY + 9.4), S(R4(SX0, HZ1, 79, 289.7), BY - 2, BY + 9.4), S(R4(79, HZ1, HX1, 291.1), BY - 2, BY + 15.6),
    S(R4(SX0, HZ0, 79, HZ1), BY + 8.4, BY + 9.4, { noNav: true, proxyFrom: BY - 2 }),
    S(R4(79, HZ0, HX1, HZ1), BY + FL + 6.5, BY + 15.6, { noNav: true, proxyFrom: BY - 2 }),
  ];
}

// ---------------------------------------------------------------- module hook (stewart.js)
/**
 * The walk-in ground floor: colliders (world), interiorBoxes, navOpen and light descriptors now (dry kit), meshes and materials in
 * interior.build() (sliced, a single build per page), canvases and materials made ahead in interior.warm.
 * ctx: { BY (module base), xw (west face x at z), portals (z of the three portals), eastWins (Welcome Center windows, z ranges) }
 */
export function stewartInterior(ctx) {
  const BY = ctx.BY ?? 0, o = { baseY: BY + FL, origin: [0, 0], yaw: 0, name: 'stewart-interior' };
  const Dk = createInterior({ ...o, dry: true });
  runPlan(plan(Dk, ctx));
  const { solids, boxes, interiorBoxes, lights, navOpen } = Dk.finish();
  let warmM = null, building = null;
  return {
    solids: [...solids, ...shell(BY)], boxes, interiorBoxes, lights, navOpen,
    noGrass: GRADE.map(([x0, z0, x1, z1]) => R4(x0, z0, x1, z1)), // no grass tufts on the grade foyer floors
    interior: {
      anchor: [100, 265], radius: 150, show: 40, see: 120,
      entrances: [...(ctx.portals || []).map((z) => [ctx.xw(z), z, BY + FL + 1.5]), [182, 271.5, BY + 1.5], [86, 291, BY + 1.5], [154, 291, BY + 1.5], [182, 281, BY + FL + 1.2]],
      warm: [...Object.keys(TEXF).map((k) => () => tx(k)), () => { warmM ??= materials(); }],
      // one build only (re-entry mid-build or a retry gets the same promise); the plan runs ~2 ms a frame
      build: () => (building ??= (async () => {
        const M = warmM ?? materials(), K = createInterior({ ...o, materials: M, meshOnly: true });
        warmM = null; await runPlan(plan(K, ctx), 2);
        const { tris } = K.finish();
        K.group.userData.tris = tris;
        return { group: K.group };
      })()),
    },
  };
}
