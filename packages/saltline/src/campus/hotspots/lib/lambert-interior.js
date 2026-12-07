// Lambert Fieldhouse interior (alt/context, interiors phase): the 1937 fieldhouse hall under its 14 arched steel ribs, entered
//   from the west entrance tower (a glazed storefront with two open door pairs, a terrazzo vestibule with a trophy case) through
//   a 4 m opening in the west end wall. The hall: grey sport floor, a 5-lane charcoal oval with white lane lines, an 8-lane gold
//   sprint straight with upside-down lane numbers, a motion-P floor logo, the pole-vault and high-jump pits (tan tops on black
//   bases, PURDUE TRACK & FIELD), a long-jump sand pit, hurdle carts and PPP plyo boxes; north and south balconies (black
//   fascia with record banners, 5-row bleachers, walkable stairs at their open ends); end walls of white CMU under dark
//   brown brick with six tall daylight windows, Big Ten pennants, the flag and a P banner; arched daylight windows along the
//   south wall, small dark windows and one big window on the north; a pale fluted roof deck with purlin lattices and LED bars.
//   References: reference/alt/lambert/ps-lambert-p00.jpg (east end, looking west), ps-lambert-p01.jpg (SE balcony, WNW).
//
// Lazy (hifi/hotspots.js "Lazy interiors"): plan() runs on a dry kit at load (colliders, lights, interiorBoxes, navOpen) and on
// a meshOnly kit on first approach; it stays deterministic. Frame: world x/z, y above the lambert module's Y0 (the module is
// terrainAware, so the kit carries baseY = Y0 and every collider is world). Canvas textures only.
import { DoubleSide, MeshStandardMaterial } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { canvasTex } from './g7-extras-kit.js';
import { brickTex } from './alt-athletics-kit.js';
import { rng } from './common.js';
import { currentTod } from '../../env/sky.js';

const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
function lazyMats(defs) {
  const o = {}, c = {};
  for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) });
  return o;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map((v) => v ** 2.2);

// ---------------------------------------------------------------- geometry (world x/z, y above Y0)
const FY = 0.05;
const WX = -203.4, EX = -113.2, NZ = -590.1, SZ = -539.75; // hall inner faces
const XC = (WX + EX) / 2, ZC = (NZ + SZ) / 2;
const H3 = 14.5, RIDGE = 23.1, HZM = -565.25, HALF = 26.05; // lambert.js roof: eave, ridge, ridge z, half span
const roofY = (z) => H3 + (RIDGE - H3) * (1 - Math.abs(z - HZM) / HALF);
const DECK = (z) => roofY(z) - 0.9; // underside of the roof deck
const KS = (RIDGE - H3) / HALF; // deck slope
const faceX = (z) => -208.09 - 0.24 * (z + 579.56) / 27.99; // west tower face (OSM ring segment)
const VX1 = -204.3, VZ0 = -571.5, VZ1 = -559.6, VH = 3.6; // vestibule (inside the west tower)
const SFX = -208.0, SF0 = -571.17, SF1 = -559.93, TRH = 3.0; // storefront plane, span, head
const DOORS = [[-568.35, -566.35], [-564.75, -562.75]], DH = 2.3;
const MULL = [-571.17, -569.76, -568.35, -566.35, -564.75, -562.75, -561.34, -559.93];
const OZ0 = -566.95, OZ1 = -562.9, OH = 3.0; // hall opening in the west end wall
const BAL = 3.25; // balcony deck
const BN0 = WX + 8, BN1 = EX - 3, BS0 = WX + 3, BS1 = EX - 8;
const RIBX = Array.from({ length: 14 }, (_, i) => WX + 3.3 + i * 6.431);
const BAYX = RIBX.slice(0, 13).map((x) => x + 3.2155);
const LS = 23, RIN = 13.5, LANE = 0.85, NL = 5, ROUT = RIN + NL * LANE; // oval
const GX0 = XC - 29, GX1 = XC + 20.5, GZ0 = ZC + 3.0, GL = 0.9; // gold sprint straight (8 lanes)

export const LAMBERT_INT = { WX, EX, NZ, SZ, VX1, VZ0, VZ1, VH, SFX, SF0, SF1, TRH, OZ0, OZ1, OH, FY, faceX, roofY, DECK };

// ---------------------------------------------------------------- canvas textures (mesh pass only)
const AW = 2048, AH = 1024;
const UV = (r) => { const u0 = r[0] / AW, u1 = r[2] / AW, v0 = 1 - r[1] / AH, v1 = 1 - r[3] / AH; return [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]; };
const A = {
  P: [0, 0, 512, 320], num: (j) => [512 + (j - 1) * 64, 0, 512 + j * 64, 128], label: [512, 128, 1024, 256], ppp: [512, 256, 800, 352],
  board: [512, 352, 1024, 512], sign: [0, 320, 512, 400], pv: [0, 400, 160, 560], pen: (j) => [1024 + j * 128, 0, 1152 + j * 128, 256],
  flag: [1024, 256, 1536, 512], pban: [1536, 256, 2048, 512], rec: (j) => [j * 512, 576, (j + 1) * 512, 704],
  boiler: [0, 704, 1024, 832], hammer: [1024, 704, 2048, 832],
};
function motionP(g, x, y, s, fill, stroke, sx = 1) {
  g.save(); g.translate(x, y); g.scale(sx, 1); g.transform(1, 0, -0.28, 1, 0, 0);
  g.font = `900 ${s}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'miter';
  if (stroke) { g.lineWidth = s * 0.12; g.strokeStyle = stroke; g.strokeText('P', 0, 0); }
  g.fillStyle = fill; g.fillText('P', 0, 0); g.restore();
}
function txt(g, s, x, y, font, fill, align = 'center', maxW = 0) { g.font = font; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = fill; if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y); }
// painted in AW x AH atlas units onto a half-size canvas (perf: 2.8 MB of GPU memory with mips instead of 11 MB; UV() is unchanged)
function atlasTex() {
  return canvasTex(AW / 2, AH / 2, (g) => {
    g.scale(0.5, 0.5);
    g.clearRect(0, 0, AW, AH);
    const GOLD = '#cfb991';
    motionP(g, 256, 168, 300, GOLD, '#111111', 1.55); // floor logo
    for (let j = 1; j <= 8; j++) txt(g, String(j), 512 + (j - 0.5) * 64, 66, 'bold 112px Arial, sans-serif', '#f4f4f4');
    g.fillStyle = '#121212'; g.fillRect(512, 128, 512, 128);
    txt(g, 'PURDUE', 768, 172, '900 64px Arial, sans-serif', '#f2f2f2'); txt(g, 'TRACK & FIELD', 768, 226, 'bold 30px Arial, sans-serif', '#f2f2f2');
    g.fillStyle = '#f2f2f2'; g.fillRect(512, 256, 288, 96); g.strokeStyle = '#111111'; g.lineWidth = 6; g.strokeRect(518, 262, 276, 84);
    txt(g, 'PPP', 656, 306, '900 66px Arial, sans-serif', '#111111');
    g.fillStyle = '#0c0c0c'; g.fillRect(512, 352, 512, 160); g.strokeStyle = '#5a5a5a'; g.lineWidth = 8; g.strokeRect(516, 356, 504, 152);
    txt(g, 'LAMBERT FIELDHOUSE', 768, 380, 'bold 22px Arial, sans-serif', '#e8e8e8');
    txt(g, '12:00.0', 700, 450, 'bold 86px "Courier New", monospace', '#ffb43a'); txt(g, 'LAP', 930, 420, 'bold 26px Arial', '#e8e8e8'); txt(g, '3', 930, 462, 'bold 54px "Courier New", monospace', '#ff4a3a');
    txt(g, 'LAMBERT FIELDHOUSE', 256, 360, 'bold 46px Georgia, serif', '#3a2f24', 'center', 488); // fit the 512-wide sign slot (it clipped 'L' and 'E')
    g.fillStyle = '#f4f4f4'; g.fillRect(0, 400, 160, 160); motionP(g, 82, 482, 128, '#111111', null);
    const PEN = [['#e87722', '#ffffff'], ['#c8102e', '#ffffff'], ['#ffcb05', '#00274c'], ['#18453b', '#ffffff'], ['#4e2a84', '#ffffff'], ['#7a0019', '#ffcc33'], ['#bb0000', '#a7b1b7'], ['#000000', '#cfb991']];
    PEN.forEach(([a, b], j) => {
      const ox = 1024 + j * 128;
      g.fillStyle = a; g.beginPath(); g.moveTo(ox + 10, 6); g.lineTo(ox + 118, 6); g.lineTo(ox + 118, 170); g.lineTo(ox + 64, 250); g.lineTo(ox + 10, 170); g.closePath(); g.fill();
      g.fillStyle = b; g.fillRect(ox + 10, 6, 108, 16); g.fillRect(ox + 10, 150, 108, 8);
      g.beginPath(); g.arc(ox + 64, 86, 30, 0, 7); g.fill(); g.fillStyle = a; g.beginPath(); g.arc(ox + 64, 86, 18, 0, 7); g.fill();
    });
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f4f4f4' : '#b22234'; g.fillRect(1024, 256 + i * (256 / 13), 512, 256 / 13 + 1); }
    g.fillStyle = '#3c3b6e'; g.fillRect(1024, 256, 205, 138); g.fillStyle = '#f4f4f4';
    for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) { g.beginPath(); g.arc(1024 + 17 + k * 34 + (r % 2 ? 17 : 0), 256 + 10 + r * 14.5, 4, 0, 7); g.fill(); }
    g.fillStyle = '#101010'; g.fillRect(1536, 256, 512, 256); g.strokeStyle = GOLD; g.lineWidth = 10; g.strokeRect(1546, 266, 492, 236); motionP(g, 1792, 386, 190, GOLD, null, 1.3);
    const EV = ["MEN'S HIGH JUMP", "WOMEN'S LONG JUMP", "MEN'S POLE VAULT", "WOMEN'S 60M HURDLES"], MK = ['7-05.00', '21-04.25', '18-02.50', '8.01'];
    EV.forEach((e, j) => {
      const ox = j * 512, oy = 576;
      g.fillStyle = '#0d0d0d'; g.fillRect(ox, oy, 512, 128); g.fillStyle = GOLD; g.fillRect(ox, oy + 6, 512, 6); g.fillRect(ox, oy + 116, 512, 6);
      g.fillStyle = '#5c5c5c'; g.fillRect(ox + 10, oy + 16, 110, 96); g.fillStyle = '#9a9a9a'; g.beginPath(); g.arc(ox + 65, oy + 38, 13, 0, 7); g.fill(); g.fillRect(ox + 52, oy + 52, 26, 46);
      txt(g, 'PURDUE RECORD', ox + 136, oy + 34, 'bold 20px Arial', GOLD, 'left'); txt(g, e, ox + 136, oy + 66, 'bold 30px Arial', '#f2f2f2', 'left'); txt(g, MK[j], ox + 136, oy + 98, 'bold 24px Arial', GOLD, 'left');
    });
    for (const [ox, s] of [[0, 'BOILER UP'], [1024, 'HAMMER DOWN']]) {
      g.fillStyle = '#0d0d0d'; g.fillRect(ox, 704, 1024, 128); g.fillStyle = GOLD; g.fillRect(ox, 712, 1024, 5); g.fillRect(ox, 819, 1024, 5);
      txt(g, s, ox + 512, 768, 'italic 900 84px "Arial Black", Arial, sans-serif', GOLD);
    }
  }, { repeat: false });
}
function speckleTex() { // 2 m of sport-floor rubber / terrazzo: near-white field with light and dark flecks (colour comes from the vertices)
  return canvasTex(256, 256, (g) => {
    const R = rng(71); g.fillStyle = '#d9d9d9'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) { const v = R() < 0.5 ? 196 + R() * 18 : 226 + R() * 14; g.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; g.fillRect(R() * 256, R() * 256, 1 + R() * 1.4, 1 + R() * 1.4); }
  });
}
function deckTex() { // 2 m of fluted roof deck: pale warm grey, flutes along the slope (constant u), a panel seam
  return canvasTex(512, 512, (g) => {
    const R = rng(73); g.fillStyle = '#cfccc4'; g.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 32) { g.fillStyle = '#aeaba3'; g.fillRect(x + 4, 0, 8, 512); g.fillStyle = '#dedbd3'; g.fillRect(x + 12, 0, 3, 512); }
    g.fillStyle = '#9e9b93'; g.fillRect(0, 0, 512, 3);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},0.05)`; g.fillRect(R() * 512, R() * 512, 2 + R() * 5, 1 + R() * 3); }
  });
}
function cmuTex() { // 2 m of painted concrete block: 0.4 x 0.2 m running bond, soft mortar joints
  return canvasTex(512, 512, (g) => {
    const R = rng(75); g.fillStyle = '#cfcdc8'; g.fillRect(0, 0, 512, 512);
    const bw = 102.4, bh = 51.2;
    for (let r = 0; r < 10; r++) for (let k = -1; k < 6; k++) { const v = 232 + R() * 10; g.fillStyle = `rgb(${v | 0},${(v - 1) | 0},${(v - 4) | 0})`; g.fillRect(k * bw + (r % 2 ? bw / 2 : 0) + 2, r * bh + 2, bw - 4, bh - 4); }
  });
}
function windowTex() { // steel-sash daylight window (emissive map): white lights, dark muntins (3 x 6), frame
  return canvasTex(128, 256, (g) => {
    g.fillStyle = '#2c3036'; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) {
      const x = 7 + i * 38.7, y = 7 + j * 40.7, gr = g.createLinearGradient(0, y, 0, y + 36);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#e4e8ec'); g.fillStyle = gr; g.fillRect(x, y, 35, 37);
    }
  }, { repeat: false });
}

function mats() {
  const glow = (emissive, emissiveIntensity, emissiveMap = null) => S({ color: 0x000000, emissive, emissiveIntensity, emissiveMap, roughness: 1 });
  const M = lazyMats({
    floor: () => S({ map: speckleTex(), vertexColors: true, roughness: 0.82 }),
    atlas: () => S({ map: atlasTex(), alphaTest: 0.5, roughness: 0.6 }),
    steel: () => S({ color: 0xe8e6e0, roughness: 0.62, emissive: 0x3a3934, emissiveIntensity: 1 }),
    deck: () => S({ map: deckTex(), color: 0x7a7976, emissive: 0x2a2a28, emissiveIntensity: 1, roughness: 0.85 }),
    wall: () => S({ map: cmuTex(), vertexColors: true, roughness: 0.9 }),
    brick: () => S({ map: brickTex(31, [86, 58, 46]), roughness: 0.9 }),
    day: () => glow(0xdfe9f2, 1, windowTex()),
    light: () => glow(0xffffff, 3.6),
    trim: () => S({ color: 0xdedbd2, roughness: 0.75 }),
    ceiling: () => S({ color: 0xf1efea, roughness: 0.92 }),
    dark: () => S({ color: 0x1c1c1e, roughness: 0.7 }),
    pad: () => S({ color: 0xc8ab80, roughness: 0.88 }),
    bleach: () => S({ color: 0x8b8c8e, roughness: 0.88 }),
    bench: () => S({ color: 0x55575b, roughness: 0.6 }),
    tread: () => S({ color: 0x6d6f73, roughness: 0.8 }),
    rail: () => S({ color: 0x2a2a2c, roughness: 0.5, metalness: 0.4 }),
    glass: () => S({ color: 0xa8bcc6, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false }),
    metal: () => S({ color: 0x2b2722, roughness: 0.45, metalness: 0.5 }),
    gold: () => S({ color: 0xc9a54a, roughness: 0.35, metalness: 0.8 }),
  });
  return M;
}
/** daylight windows follow the time of day (noon ~1, sunset warm ~0.6, night ~0.03) */
function todPump(M) {
  let last = '';
  return () => {
    const t = currentTod(); if (t === last) return; last = t;
    const day = t === 'night' ? 0.03 : t === 'sunset' ? 0.8 : t === 'overcast' ? 1.0 : t === 'morning' ? 1.2 : 1.4;
    M.day.emissive.set(t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : 0xdfe9f2); M.day.emissiveIntensity = day;
  };
}

// ---------------------------------------------------------------- the plan (dry kit at load, meshOnly kit in build)
function* plan(K, live) { // world: a generator (yields between sections: the build runs in ~6 ms slices)
  const PI = Math.PI;
  const B = (k, c = false) => K.buf(k, c);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const tn = (Bk, a, b, c, n, u, col) => { u = u || [[0, 0], [1, 0], [1, 1]]; if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.tri(a, b, c, u[0], u[1], u[2], col); else Bk.tri(a, c, b, u[0], u[2], u[1], col); };
  const C = {
    grey: lin(0x6e7074), char: lin(0x2a2b2f), white: lin(0xd4d4d4), gold: lin(0xe8bf5c), sand: lin(0xdccaa2), cream: lin(0xe2d8c4),
    cmu: lin(0xf6f5f1), lgrey: lin(0xd2d3d3), wallW: lin(0xf4f4f1), wains: lin(0x9a9893), vest: lin(0xece5d6), stone: lin(0xd8d2c4),
  };
  const box = (k, x0, y0, z0, x1, y1, z1, col) => K.box(B(k, !!col), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const solid = (x0, z0, x1, z1, y0, y1, surface = 'concrete') => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, { surface });
  const sbox = (k, x0, y0, z0, x1, y1, z1, surface, col) => { box(k, x0, y0, z0, x1, y1, z1, col); solid(x0, z0, x1, z1, y0, y1, surface); };
  const P3 = (ax, u, y, c) => (ax === 'x' ? [u, y, c] : [c, y, u]);
  const N3 = (ax, s) => (ax === 'x' ? [0, 0, s] : [s, 0, 0]);
  /** vertical quad on z = c (ax 'x', spans x) or x = c (ax 'z', spans z), facing s; uv = metres * us */
  const vq = (k, ax, c, s, u0, u1, y0, y1, us = 0.5, col) => qn(B(k, !!col), P3(ax, u0, y0, c), P3(ax, u1, y0, c), P3(ax, u1, y1, c), P3(ax, u0, y1, c), N3(ax, s), [[u0 * us, y0 * us], [u1 * us, y0 * us], [u1 * us, y1 * us], [u0 * us, y1 * us]], col);
  const hq = (k, x0, z0, x1, z1, y, down, us = 0.5, col) => qn(B(k, !!col), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0 * us, z0 * us], [x1 * us, z0 * us], [x1 * us, z1 * us], [x0 * us, z1 * us]], col);
  /** image quad (uvs BL, BR, TR, TL) read from the s side */
  const img = (k, ax, c, s, u0, u1, y0, y1, uvs) => { const [l, r] = (ax === 'x') === (s > 0) ? [u0, u1] : [u1, u0]; qn(B(k), P3(ax, l, y0, c), P3(ax, r, y0, c), P3(ax, r, y1, c), P3(ax, l, y1, c), N3(ax, s), uvs); };
  const panel = (ax, c, s, u0, u1, y0, y1, r) => img('atlas', ax, c, s, u0, u1, y0, y1, UV(r));
  const dayq = (ax, c, s, u0, u1, y0, y1) => img('day', ax, c, s, u0, u1, y0, y1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  /** floor decal: centre, width (along right) x height (along up U = [ux, uz]) */
  const decal = (cx, cz, w, h, U, r, y = FY + 0.025) => {
    const R = [-U[1], U[0]], pt = (a, b) => [cx + R[0] * a + U[0] * b, y, cz + R[1] * a + U[1] * b];
    qn(B('atlas'), pt(-w / 2, -h / 2), pt(w / 2, -h / 2), pt(w / 2, h / 2), pt(-w / 2, h / 2), [0, 1, 0], UV(r));
  };

  // ================================================================ hall floor and track
  hq('floor', WX, NZ, EX, SZ, FY, false, 0.5, C.grey);
  solid(WX, NZ, EX, SZ, -0.35, FY);
  const ST = [[XC - LS, ZC, 0, 1], [XC + LS, ZC, 0, 1]];
  const SEG = 28;
  for (let j = 1; j <= SEG; j++) { const t = (PI * j) / SEG; ST.push([XC + LS, ZC, Math.sin(t), Math.cos(t)]); }
  ST.push([XC - LS, ZC, 0, -1]);
  for (let j = 1; j <= SEG; j++) { const t = (PI * j) / SEG; ST.push([XC - LS, ZC, -Math.sin(t), -Math.cos(t)]); }
  const ring = (r0, r1, y, col) => {
    const Bf = B('floor', true), p = (s, r) => [s[0] + r * s[2], y, s[1] + r * s[3]];
    for (let i = 0; i < ST.length - 1; i++) {
      const a = ST[i], b = ST[i + 1], v = [p(a, r0), p(b, r0), p(b, r1), p(a, r1)];
      qn(Bf, v[0], v[1], v[2], v[3], [0, 1, 0], v.map((q) => [q[0] * 0.5, q[2] * 0.5]), col);
    }
  };
  ring(RIN, ROUT, FY + 0.01, C.char);
  for (let i = 0; i <= NL; i++) { const r = RIN + i * LANE; ring(r - 0.018, r + 0.018, FY + 0.02, C.white); }
  hq('floor', XC + 8, ZC + RIN, XC + 8.05, ZC + ROUT, FY + 0.02, false, 0.5, C.white); // start / finish line (south straight)
  hq('floor', XC - 8.05, ZC - ROUT, XC - 8, ZC - RIN, FY + 0.02, false, 0.5, C.white);
  yield;
  // gold sprint straight
  const GZ1 = GZ0 + 8 * GL;
  hq('floor', GX0, GZ0, GX1, GZ1, FY + 0.012, false, 0.5, C.gold);
  for (let j = 0; j <= 8; j++) { const z = GZ0 + j * GL; hq('floor', GX0, z - 0.02, GX1, z + 0.02, FY + 0.02, false, 0.5, C.white); }
  hq('floor', GX1 - 1.55, GZ0, GX1 - 1.5, GZ1, FY + 0.02, false, 0.5, C.white);
  hq('floor', GX0 + 1, GZ0, GX0 + 1.05, GZ1, FY + 0.02, false, 0.5, C.white);
  for (let j = 1; j <= 8; j++) decal(GX1 - 2.6, GZ0 + (j - 0.5) * GL, 0.55, 0.85, [1, 0], A.num(j));
  decal(XC + 15, ZC - 5, 15, 9.4, [0, -1], A.P);

  yield;
  // long-jump sand pit (low black frame) and take-off board
  box('dark', XC - 4.15, 0, ZC - 10.75, XC + 4.15, 0.1, ZC - 7.45);
  hq('floor', XC - 4, ZC - 10.6, XC + 4, ZC - 7.6, 0.104, false, 0.5, C.sand);
  solid(XC - 4.15, ZC - 10.75, XC + 4.15, ZC - 7.45, 0, 0.1);
  hq('floor', XC + 5.4, ZC - 9.6, XC + 5.6, ZC - 8.6, FY + 0.015, false, 0.5, C.white);

  yield;
  // pole-vault pit: black base, tan top with the P square, PURDUE label, front box, white uprights
  const pit = (x0, z0, x1, z1, hb, ht) => { box('dark', x0, 0, z0, x1, hb, z1); box('pad', x0 + 0.04, hb, z0 + 0.04, x1 - 0.04, ht, z1 - 0.04); solid(x0, z0, x1, z1, 0, ht); };
  pit(XC - 20, ZC - 9, XC - 15, ZC - 3, 0.55, 0.8);
  decal(XC - 17.5, ZC - 6, 2.2, 2.2, [1, 0], A.pv, 0.805);
  panel('z', XC - 14.99, 1, ZC - 8.9, ZC - 7.1, 0.08, 0.53, A.label);
  for (const [zz, s] of [[ZC - 9.01, -1], [ZC - 2.99, 1]]) panel('x', zz, s, XC - 18.3, XC - 16.7, 0.1, 0.5, A.label);
  sbox('dark', XC - 15, 0, ZC - 7, XC - 13.8, 0.35, ZC - 5, 'concrete');
  const upright = (x, z, h) => sbox('steel', x - 0.06, 0, z - 0.06, x + 0.06, h, z + 0.06, 'metal');
  upright(XC - 14.9, ZC - 8.6, 4.8); upright(XC - 14.9, ZC - 3.4, 4.8);
  box('steel', XC - 14.92, 4.58, ZC - 8.54, XC - 14.88, 4.62, ZC - 3.46);
  yield;
  // high-jump pit
  pit(XC + 27, ZC - 4, XC + 31, ZC + 2, 0.5, 0.7);
  decal(XC + 29, ZC - 1, 1.6, 1.6, [-1, 0], A.pv, 0.705);
  panel('z', XC + 26.99, -1, ZC - 1.9, ZC - 0.1, 0.04, 0.49, A.label);
  panel('x', ZC + 2.01, 1, XC + 28.2, XC + 29.8, 0.06, 0.46, A.label);
  upright(XC + 26.6, ZC - 3.3, 2.6); upright(XC + 26.6, ZC + 1.3, 2.6);
  box('steel', XC + 26.58, 1.88, ZC - 3.24, XC + 26.62, 1.92, ZC + 1.24);
  yield;
  // hurdle carts (black frames, stacked white hurdle boards)
  for (let k = 0; k < 4; k++) {
    const x0 = XC - 31, x1 = XC - 29.4, z0 = ZC - 8 + k * 2.0, z1 = z0 + 1.2;
    box('dark', x0, 0.1, z0, x1, 0.22, z1);
    for (const [px, pz] of [[x0, z0], [x1 - 0.06, z0], [x0, z1 - 0.06], [x1 - 0.06, z1 - 0.06]]) box('dark', px, 0, pz, px + 0.06, 0.8, pz + 0.06);
    for (let h = 0; h < 4; h++) box('steel', x0 + 0.02, 0.4 + h * 0.1, z0 + 0.15 + h * 0.22, x1 - 0.02, 0.48 + h * 0.1, z0 + 0.2 + h * 0.22);
    solid(x0, z0, x1, z1, 0, 0.85, 'metal');
  }
  yield;
  // PPP plyo boxes along the west strip
  for (const zg of [ZC - 10, ZC + 5]) for (let j = 0; j < 3; j++) {
    const z0 = zg + j * 1.7, z1 = z0 + 1.4;
    sbox('dark', -201.7, 0, z0, -200.95, 0.6, z1, 'wood');
    panel('z', -200.94, 1, z0 + 0.1, z1 - 0.1, 0.13, 0.53, A.ppp);
  }

  yield;
  // ================================================================ balconies: solid block, fascia with banners, bleachers, stairs
  const balcony = (x0, x1, zw, zf, s, word) => { // zw wall z, zf fascia z, s fascia normal (+1 north block faces +z)
    const z0 = Math.min(zw, zf), z1 = Math.max(zw, zf);
    solid(x0, z0, x1, z1, 0, BAL);
    vq('dark', 'x', zf, s, x0, x1, 0, BAL, 0.5);
    for (const [x, sx] of [[x0, -1], [x1, 1]]) vq('dark', 'z', x, sx, z0, z1, 0, BAL, 0.5);
    const za = zf - s * 1.6; // aisle deck between the fascia and the first row
    hq('bleach', x0, Math.min(za, zf), x1, Math.max(za, zf), BAL, false);
    box('bleach', x0, BAL - 0.02, Math.min(zf, zf - s * 0.12), x1, BAL + 0.1, Math.max(zf, zf - s * 0.12)); // curb on the fascia
    // under-balcony door pairs and the banner band (record banners, a BOILER UP / HAMMER DOWN banner per section)
    const zfo = zf + s * 0.02;
    for (let x = x0 + 4.5; x < x1 - 3; x += 9.9) vq('metal', 'x', zfo, s, x, x + 1.9, 0, 2.2, 0.5);
    let x = x0 + 0.6, k = 0;
    while (x < x1 - 4.6) {
      const big = k % 4 === 3 && x + 8.8 < x1 - 0.4, w = big ? 8.8 : 4.4;
      panel('x', zfo, s, x, x + w, 2.05, 3.15, big ? A[word] : A.rec(k % 4));
      x += w + 0.45; k++;
    }
    const bw = (x1 - x0) / 4;
    for (let i = 0; i < 4; i++) {
      K.bleacherTier({ x0: x0 + i * bw, z0: s > 0 ? zw : za, x1: x0 + (i + 1) * bw, z1: s > 0 ? za : zw }, { dir: s > 0 ? '-z' : '+z', rows: 5, rise: 0.4, tread: 0.88, y0: BAL, aisle: 1.2, mat: 'bleach', seatMat: 'bench', aisleMat: 'bleach' });
    }
    K.railing([x0, zf - s * 0.05], [x1, zf - s * 0.05], { y0: BAL, mat: 'rail' });
  };
  balcony(BN0, BN1, NZ, NZ + 6, 1, 'boiler');
  balcony(BS0, BS1, SZ, SZ - 6, -1, 'hammer');
  K.railing([BN1 - 0.05, NZ + 4.4], [BN1 - 0.05, NZ + 5.9], { y0: BAL, mat: 'rail' });
  K.railing([BS0 + 0.05, SZ - 5.9], [BS0 + 0.05, SZ - 4.4], { y0: BAL, mat: 'rail' });
  const stair = { width: 1.4, y0: FY, rise: BAL - FY, tread: 0.3, mat: 'tread', riserMat: 'bleach', stringerMat: 'dark', railMat: 'rail', surface: 'concrete' };
  K.stairs({ ...stair, x: BN0 - 4.8, z: NZ + 5.15, dir: [1, 0] });
  K.stairs({ ...stair, x: BS1 + 4.8, z: SZ - 5.15, dir: [-1, 0] });

  yield;
  // ================================================================ side walls (north z = NZ faces +z, south z = SZ faces -z)
  for (const [zw, s] of [[NZ, 1], [SZ, -1]]) {
    const top = DECK(zw);
    vq('wall', 'x', zw, s, WX, EX, 0, 5.45, 0.5, C.lgrey);
    vq('wall', 'x', zw, s, WX, EX, 5.45, top, 0.5, C.wallW);
    for (const x of RIBX) sbox('wall', x - 0.3, 0, Math.min(zw, zw + s * 1.25), x + 0.3, 5.4, Math.max(zw, zw + s * 1.25), 'stone', C.lgrey); // pilasters under the ribs
    const zo = zw + s * 0.02;
    BAYX.forEach((xb, i) => {
      if (s < 0) { // south: arched daylight windows, one per bay
        const x0 = xb - 2.1, y0 = 6.6, ys = 10.4, Rr = 2.4375, yc = 11.6 - Rr, t0 = Math.acos(2.1 / Rr), vH = 5.0;
        dayq('x', zo, s, x0, xb + 2.1, y0, ys);
        const Bd = B('day'), uv = (x, y) => [(x - x0) / 4.2, (y - y0) / vH * 0.999];
        for (let j = 0; j < 10; j++) {
          const a = t0 + ((PI - 2 * t0) * j) / 10, b = t0 + ((PI - 2 * t0) * (j + 1)) / 10;
          const pa = [xb + Rr * Math.cos(a), yc + Rr * Math.sin(a)], pb = [xb + Rr * Math.cos(b), yc + Rr * Math.sin(b)];
          tn(Bd, [xb, ys, zo], [pa[0], pa[1], zo], [pb[0], pb[1], zo], [0, 0, s], [uv(xb, ys), uv(...pa), uv(...pb)]);
        }
        box('trim', x0 - 0.1, y0 - 0.12, Math.min(zw, zo + s * 0.12), xb + 2.2, y0, Math.max(zw, zo + s * 0.12));
      } else if (i === 9) { // north: one big daylight window
        dayq('x', zo, s, xb - 2.1, xb + 2.1, 7.0, 12.5);
        box('trim', xb - 2.2, 6.88, zw, xb + 2.2, 7.0, zw + 0.14);
      } else for (const dx of [-1.3, 1.3]) { // north: two small dark windows per bay
        vq('metal', 'x', zo, s, xb + dx - 0.6, xb + dx + 0.6, 9.6, 10.6, 0.5);
        box('trim', xb + dx - 0.68, 9.5, zw, xb + dx + 0.68, 9.6, zw + 0.1);
      }
    });
  }

  yield;
  // ================================================================ end walls (west x = WX faces +x, east x = EX faces -x)
  const WINS = [[-9, 7.0, 13.4], [-5.4, 7.0, 14.2], [-1.8, 6.4, 15.8], [1.8, 6.4, 15.8], [5.4, 7.0, 14.2], [9, 7.0, 13.4]];
  for (const [xw, s] of [[WX, 1], [EX, -1]]) {
    if (s > 0) { // west: CMU split around the vestibule opening
      vq('wall', 'z', xw, s, NZ, OZ0, 0, 4.5, 0.5, C.cmu); vq('wall', 'z', xw, s, OZ1, SZ, 0, 4.5, 0.5, C.cmu); vq('wall', 'z', xw, s, OZ0, OZ1, OH, 4.5, 0.5, C.cmu);
    } else vq('wall', 'z', xw, s, NZ, SZ, 0, 4.5, 0.5, C.cmu);
    box('trim', Math.min(xw, xw + s * 0.16), 4.45, NZ, Math.max(xw, xw + s * 0.16), 4.62, SZ); // limestone ledge
    const Bb = B('brick');
    for (const [za, zb] of [[NZ, HZM], [HZM, SZ]]) {
      const v = [[xw, 4.62, za], [xw, 4.62, zb], [xw, DECK(zb), zb], [xw, DECK(za), za]];
      qn(Bb, v[0], v[1], v[2], v[3], [s, 0, 0], v.map((q) => [q[2] * 0.5, q[1] * 0.5]));
    }
    const xo = xw + s * 0.025, xp = xw + s * 0.14;
    WINS.forEach(([o, y0, y1], j) => {
      const zc = HZM + o;
      dayq('z', xo, s, zc - 1.5, zc + 1.5, y0, y1);
      box('trim', Math.min(xw, xw + s * 0.18), y0 - 0.14, zc - 1.6, Math.max(xw, xw + s * 0.18), y0, zc + 1.6);
      // pennants (two per window); the flag high in the centre-left window, the P banner low in the centre-right
      const pj = (j * 2 + (s > 0 ? 0 : 3)) % 8;
      if (j !== 3) for (const [dz, q] of [[-0.62, pj], [0.62, (pj + 1) % 8]]) panel('z', xp, s, zc + dz - 0.4, zc + dz + 0.4, y0 + 0.9, y0 + 2.5, A.pen(q));
      if (j === 2) panel('z', xp, s, zc - 1.0, zc + 1.0, 13.6, 14.7, A.flag);
      if (j === 3) panel('z', xp, s, zc - 1.0, zc + 1.0, 7.1, 8.1, A.pban);
    });
    // doors and scoreboards
    const doorZ = s > 0 ? [ZC - 14, ZC + 13] : [ZC - 12, ZC, ZC + 12];
    for (const zc of doorZ) {
      vq('metal', 'z', xo, s, zc - 1.0, zc + 1.0, 0, 2.3, 0.5);
      box('trim', Math.min(xw, xw + s * 0.06), 2.3, zc - 1.1, Math.max(xw, xw + s * 0.06), 2.42, zc + 1.1);
    }
    const [bz0, bz1, by0, by1] = s > 0 ? [ZC - 9.5, ZC - 5, 2.8, 4.2] : [ZC - 2.4, ZC + 2.4, 4.72, 6.22];
    box('dark', Math.min(xw, xw + s * 0.15), by0 - 0.05, bz0 - 0.05, Math.max(xw, xw + s * 0.15), by1 + 0.05, bz1 + 0.05);
    panel('z', xw + s * 0.155, s, bz0, bz1, by0, by1, A.board);
  }

  yield;
  // ================================================================ roof: 14 arched ribs, haunch posts, purlin lattices, deck, LED bars
  const Rr = 8, PHE = Math.atan2(1, KS), DEP = 1.25, YF = 5.4;
  const nk = Math.hypot(1, KS);
  for (const side of [1, -1]) {
    const z0 = side > 0 ? NZ : SZ, zOf = (d) => z0 + side * d, dk = (d) => DECK(zOf(d)) - 0.12;
    const dr = side > 0 ? HZM - NZ : SZ - HZM, yk = dk(0) - Rr * (Math.sin(PHE) - KS * (1 - Math.cos(PHE)));
    const O = [[0, YF, 0, 1], [0, yk, 0, 1]]; // d, y, t_d, t_y
    for (let j = 1; j <= 8; j++) { const f = (PHE * j) / 8; O.push([Rr * (1 - Math.cos(f)), yk + Rr * Math.sin(f), Math.sin(f), Math.cos(f)]); }
    O.push([dr, dk(dr), 1 / nk, KS / nk]);
    const I = O.map(([d, y, td, ty], i) => (i === O.length - 1 ? [d, y - DEP * nk] : [d + DEP * ty, y - DEP * td]));
    const arcY = (d) => yk + Rr * Math.sin(Math.acos(1 - d / Rr));
    const dEnd = Rr * (1 - Math.cos(PHE));
    const Bs = B('steel');
    for (const x of RIBX) {
      const W = (p, dx) => [x + dx, p[1], zOf(p[0])];
      for (let i = 0; i < O.length - 1; i++) {
        for (const dx of [-0.16, 0.16]) qn(Bs, W(O[i], dx), W(O[i + 1], dx), W(I[i + 1], dx), W(I[i], dx), [Math.sign(dx), 0, 0]);
        const nd = (O[i][3] + O[i + 1][3]) / 2, ny = -(O[i][2] + O[i + 1][2]) / 2;
        qn(Bs, W(I[i], -0.16), W(I[i + 1], -0.16), W(I[i + 1], 0.16), W(I[i], 0.16), [0, ny, side * nd]);
      }
      qn(Bs, W(O[0], -0.16), W(O[0], 0.16), W(I[0], 0.16), W(I[0], -0.16), [0, -1, 0]);
      // haunch: posts from the arc up to the deck, a top chord and diagonals
      const pts = [0.6, 1.8, 3.0, 4.2];
      for (const d of pts) K.beam(Bs, [x, arcY(d), zOf(d)], [x, dk(d), zOf(d)], 0.12);
      for (let i = 0; i < pts.length - 1; i++) K.beam(Bs, [x, arcY(pts[i]), zOf(pts[i])], [x, dk(pts[i + 1]), zOf(pts[i + 1])], 0.07);
      K.beam(Bs, [x, dk(0.05), zOf(0.05)], [x, dk(dEnd), zOf(dEnd)], 0.12);
    }
    // purlin lattices along x
    for (const d of [6.5, 11.5, 16.5, 21.5]) {
      const z = zOf(d), yt = dk(d) + 0.06, yb = dk(d) - 0.62;
      K.beam(Bs, [WX, yt, z], [EX, yt, z], 0.09); K.beam(Bs, [WX, yb, z], [EX, yb, z], 0.09);
      const n = 56;
      for (let i = 0; i < n; i++) { const xa = WX + ((EX - WX) * i) / n, xb = WX + ((EX - WX) * (i + 1)) / n; K.beam(Bs, [xa, i % 2 ? yb : yt, z], [xb, i % 2 ? yt : yb, z], 0.045); }
    }
    // the deck (fluted, uv along the slope) and the LED bars hanging under it, along the slope in every bay
    const Bk = B('deck'), sl = (d) => d * nk * 0.5, yd = (d) => DECK(zOf(d));
    qn(Bk, [WX, yd(0), z0], [EX, yd(0), z0], [EX, yd(dr), zOf(dr)], [WX, yd(dr), zOf(dr)], [0, -1, side * KS], [[WX * 0.5, sl(0)], [EX * 0.5, sl(0)], [EX * 0.5, sl(dr)], [WX * 0.5, sl(dr)]]);
    const Bl = B('light'), Bh = B('dark');
    for (const xb of BAYX) for (const d of [4, 9, 14, 19, 23.5]) {
      const da = d - 0.66, db = d + 0.66, h = 0.4;
      qn(Bl, [xb - 0.07, yd(da) - h, zOf(da)], [xb + 0.07, yd(da) - h, zOf(da)], [xb + 0.07, yd(db) - h, zOf(db)], [xb - 0.07, yd(db) - h, zOf(db)], [0, -1, side * KS]);
      qn(Bh, [xb - 0.1, yd(da) - h + 0.03, zOf(da)], [xb + 0.1, yd(da) - h + 0.03, zOf(da)], [xb + 0.1, yd(db) - h + 0.03, zOf(db)], [xb - 0.1, yd(db) - h + 0.03, zOf(db)], [0, -1, side * KS]);
    }
  }
  yield;
  // speaker cluster under the ridge, mid hall
  const yr = DECK(HZM);
  K.beam(B('dark'), [XC, yr, HZM], [XC, yr - 1.6, HZM], 0.06);
  box('dark', XC - 1.1, yr - 3.0, HZM - 1.1, XC + 1.1, yr - 1.6, HZM + 1.1);
  for (const [dx, dz] of [[-1.6, 0], [1.6, 0], [0, -1.6], [0, 1.6]]) box('dark', XC + dx - 0.45, yr - 2.9, HZM + dz - 0.45, XC + dx + 0.45, yr - 2.0, HZM + dz + 0.45);

  yield;
  // ================================================================ vestibule (west tower) and the hall opening
  const fx0 = faceX(VZ0), fx1 = faceX(VZ1);
  hq('floor', -208.15, VZ0, VX1, VZ1, FY, false, 0.5, C.cream);
  hq('floor', VX1, OZ0, WX, OZ1, FY, false, 0.5, C.cream);
  hq('dark', -207.9, -568.6, -206.3, -562.5, FY + 0.006, false);
  hq('ceiling', SFX, VZ0, VX1, VZ1, VH, true);
  solid(-208.35, VZ0, VX1, VZ1, -0.35, FY); solid(VX1, OZ0, WX, OZ1, -0.35, FY);
  yield;
  // walls: grey wainscot under cream plaster
  const vwall = (ax, c, s, u0, u1, y0 = 0) => {
    if (y0 < 1.1) vq('wall', ax, c, s, u0, u1, y0, 1.1, 0.5, C.wains);
    vq('wall', ax, c, s, u0, u1, Math.max(1.1, y0), VH, 0.5, C.vest);
  };
  vwall('x', VZ0, 1, fx0 - 0.1, VX1); vwall('x', VZ1, -1, fx1 - 0.1, VX1);
  vwall('z', VX1, -1, VZ0, OZ0); vwall('z', VX1, -1, OZ1, VZ1); vq('wall', 'z', VX1, -1, OZ0, OZ1, OH, VH, 0.5, C.vest);
  yield;
  // opening jambs and soffit, dark frame on the vestibule side
  vq('wall', 'x', OZ0, 1, VX1, WX, 0, OH, 0.5, C.cmu); vq('wall', 'x', OZ1, -1, VX1, WX, 0, OH, 0.5, C.cmu);
  hq('trim', VX1, OZ0, WX, OZ1, OH, true);
  box('metal', VX1 - 0.04, 0, OZ0, VX1 + 0.02, OH + 0.1, OZ0 + 0.1); box('metal', VX1 - 0.04, 0, OZ1 - 0.1, VX1 + 0.02, OH + 0.1, OZ1);
  box('metal', VX1 - 0.04, OH, OZ0, VX1 + 0.02, OH + 0.1, OZ1);
  yield;
  // storefront: inner wall faces either side and above, limestone jamb reveals, glass, bronze mullions, open door leaves
  vq('wall', 'z', SFX, 1, VZ0, SF0, 0, VH, 0.5, C.vest); vq('wall', 'z', SFX, 1, SF1, VZ1, 0, VH, 0.5, C.vest); vq('wall', 'z', SFX, 1, SF0, SF1, TRH, VH, 0.5, C.vest);
  vq('trim', 'x', SF0, 1, faceX(SF0) - 0.02, SFX, 0, TRH, 0.5); vq('trim', 'x', SF1, -1, faceX(SF1) - 0.02, SFX, 0, TRH, 0.5);
  hq('trim', -208.3, SF0, SFX, SF1, TRH, true);
  const Bg = B('glass');
  const gq = (z0, z1, y0, y1) => qn(Bg, [SFX, y0, z0], [SFX, y0, z1], [SFX, y1, z1], [SFX, y1, z0], [1, 0, 0]);
  gq(SF0, DOORS[0][0], 0.1, TRH); gq(DOORS[0][1], DOORS[1][0], 0.1, TRH); gq(DOORS[1][1], SF1, 0.1, TRH);
  for (const [z0, z1] of DOORS) gq(z0, z1, DH + 0.05, TRH);
  for (const z of MULL) box('metal', SFX - 0.05, 0, z - 0.04, SFX + 0.05, TRH, z + 0.04);
  for (const y of [0, DH, TRH - 0.08]) {
    for (const [z0, z1] of y === DH ? DOORS : [[SF0, SF1]]) box('metal', SFX - 0.05, y, z0, SFX + 0.05, y + 0.08, z1);
  }
  solid(-208.3, VZ0, -207.94, DOORS[0][0], 0, TRH, 'glass'); solid(-208.3, DOORS[0][1], -207.94, DOORS[1][0], 0, TRH, 'glass'); solid(-208.3, DOORS[1][1], -207.94, VZ1, 0, TRH, 'glass');
  solid(-208.3, VZ0, -207.94, VZ1, DH, VH, 'stone');
  for (const [z0, z1] of DOORS) for (const [zh, sg] of [[z0, 1], [z1, -1]]) { // leaves swung 90 degrees into the vestibule
    const za = Math.min(zh, zh + sg * 0.05), zb = Math.max(zh, zh + sg * 0.05), x0 = SFX + 0.06, x1 = SFX + 1.0;
    box('metal', x0, 0, za, x1, 0.12, zb); box('metal', x0, DH - 0.1, za, x1, DH, zb);
    box('metal', x0, 0, za, x0 + 0.06, DH, zb); box('metal', x1 - 0.08, 0, za, x1, DH, zb);
    box('metal', x1 - 0.2, 0.95, Math.min(zh + sg * 0.05, zh + sg * 0.1), x1 - 0.17, 1.15, Math.max(zh + sg * 0.05, zh + sg * 0.1)); // pull
    qn(Bg, [x0, 0.12, zh + sg * 0.025], [x1, 0.12, zh + sg * 0.025], [x1, DH - 0.1, zh + sg * 0.025], [x0, DH - 0.1, zh + sg * 0.025], [0, 0, sg]);
    solid(x0, za, x1, zb, 0, DH, 'glass');
  }
  yield;
  // trophy case on the north wall, the name on the south wall, ceiling light strips
  {
    const x0 = -207.3, x1 = -205.0, z0 = VZ0, z1 = VZ0 + 0.55;
    box('dark', x0, 0, z0, x1, 0.9, z1); box('dark', x0, 2.05, z0, x1, 2.2, z1);
    vq('dark', 'x', z0 + 0.02, 1, x0, x1, 0.9, 2.05, 0.5);
    box('trim', x0 + 0.05, 1.45, z0 + 0.04, x1 - 0.05, 1.47, z1 - 0.05);
    const R = rng(17);
    for (const y of [0.9, 1.47]) for (let i = 0; i < 6; i++) {
      const cx = x0 + 0.25 + i * 0.36, h = 0.18 + R() * 0.3;
      box('gold', cx - 0.06, y, z0 + 0.22, cx + 0.06, y + 0.04, z0 + 0.34); box('gold', cx - 0.03, y + 0.04, z0 + 0.25, cx + 0.03, y + h, z0 + 0.31);
      box('gold', cx - 0.07, y + h, z0 + 0.21, cx + 0.07, y + h + 0.08, z0 + 0.35);
    }
    qn(Bg, [x0, 0.9, z1], [x1, 0.9, z1], [x1, 2.05, z1], [x0, 2.05, z1], [0, 0, 1]);
    for (const x of [x0, x1]) qn(Bg, [x, 0.9, z0], [x, 0.9, z1], [x, 2.05, z1], [x, 2.05, z0], [x === x0 ? -1 : 1, 0, 0]);
    solid(x0, z0, x1, z1, 0, 2.2, 'wood');
  }
  panel('x', VZ1 - 0.02, -1, -207.6, -204.8, 2.55, 2.99, A.sign);
  for (const z of [-569.2, -561.9]) K.fixtureStrip([-207.3, z], [-205.0, z], VH - 0.01, { w: 0.14, mat: 'light', housingMat: 'trim', housing: false });
  K.fixtureStrip([-207.3, -565.55], [-205.0, -565.55], VH - 0.01, { w: 0.14, mat: 'light', housing: false });
  yield;
  // exterior limestone landing in front of the storefront
  sbox('trim', -210.6, -0.5, -569.4, -208.15, FY, -561.7, 'stone', undefined);

  yield;
  // ================================================================ lights (5), interior boxes, nav
  for (const dx of [-35, -13, 13, 35]) K.light(XC + dx, 11.5, ZC, { color: 0xf4f6ff, intensity: 115, distance: 44 });
  K.light(-206.1, 3.2, -565.5, { color: 0xfff1dc, intensity: 10, distance: 9 });
  K.interior({ x0: WX, z0: NZ, x1: EX, z1: SZ }, -0.3, DECK(HZM) + 0.3, { fog: 1.3 });
  K.interior({ x0: -208.3, z0: VZ0, x1: WX, z1: VZ1 }, -0.3, VH);
  if (!live) {
    for (const [z0, z1] of DOORS) { const zc = (z0 + z1) / 2; K.navOpen.push([-212, zc, -206.5, zc, 1.8]); }
    K.navOpen.push([-207, ZC, -199.5, ZC, 3.6], [WX + 2, ZC, EX - 2, ZC, 36]);
  }
}

// ---------------------------------------------------------------- module hook (lambert.js)
/**
 * The Lambert Fieldhouse hall + west vestibule: colliders, light descriptors, interiorBoxes and navOpen now (dry kit at baseY Y0:
 * all world), meshes in interior.build() (meshOnly kit at Y0, parented under the terrainAware module group at y 0).
 */
export function lambertInterior(Y0 = 0) {
  const materials = mats();
  const o = { baseY: Y0, origin: [0, 0], yaw: 0, materials, name: 'lambert-interior' };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, false)); // world: unsliced (colliders now)
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  let pump = null, building = null;
  const out = { solids, boxes, interiorBoxes, lights, navOpen, group: null, tris: 0, draws: 0 };
  out.interior = {
    // the hall is closed from outside (dark gable glass), so it shows from the storefront doors only
    anchor: [-158, -565], radius: 140, show: 6, see: 80,
    entrances: [[-208.2, -565.55, Y0 + 1.5]],
    // world: the lazy materials (and their canvas textures) one per slice while the camera approaches (hotspots.js warmList)
    warm: materials,
    // world: build in slices (~6 ms a frame); one build only (a re-entry gets the same promise)
    build: () => (building ??= (async () => {
      const K = createInterior({ ...o, meshOnly: true });
      await runPlan(plan(K, true), 6);
      const { tris } = K.finish();
      K.group.traverse((m) => {
        if (!m.isMesh) return;
        m.castShadow = false; m.receiveShadow = false; // world: no sun-shadow streaks inside
        const mm = m.material; if (mm && mm !== materials.glass && mm !== materials.light && mm !== materials.day) mm.userData.interior = true;
      });
      K.group.userData.tris = tris;
      out.group = K.group; out.tris = tris; out.draws = K.group.children.length;
      pump = todPump(materials); pump();
      return { group: K.group };
    })()),
  };
  out.update = () => { if (pump) pump(); };
  out.isShown = () => !!(out.group && out.group.visible && out.group.parent);
  // terrain sunk under the floors (lambert.js flattens these below the slab), grass kept off the rooms and the apron
  out.pads = [
    [[WX + 0.35, NZ + 0.35], [EX - 0.35, NZ + 0.35], [EX - 0.35, SZ - 0.35], [WX + 0.35, SZ - 0.35]],
    [[-207.9, VZ0 + 0.3], [WX + 0.3, VZ0 + 0.3], [WX + 0.3, VZ1 - 0.3], [-207.9, VZ1 - 0.3]],
  ];
  out.apron = [[-216, -572.5], [-208.4, -572.5], [-208.4, -558.6], [-216, -558.6]];
  out.noGrass = [
    [[WX, NZ], [EX, NZ], [EX, SZ], [WX, SZ]],
    [[-208.4, VZ0], [WX, VZ0], [WX, VZ1], [-208.4, VZ1]],
    out.apron,
  ];
  return out;
}
