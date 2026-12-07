// Morgan J. Burke Boilermaker Aquatic Center interior (alt/context, interiors phase): the natatorium hall and the north lobby.
//   Entered from the plaza under the white entrance canopy (aquatic.js cuts a 4.5 m opening in the brick: glass side lites,
//   transom, open sliding leaves), through a terrazzo lobby (name sign, desk, motion-P floor logo) and a glass partition with
//   two door pairs onto the north deck. The hall: white small-tile decks, a 50 m 8-lane competition pool split by a bulkhead,
//   a separate dive well with 1 m / 3 m springboards and a 5 / 7.5 / 10 m platform tower, aluminium bleachers on the east,
//   gold wall band under a navy line, cream CMU above, white NCAA pennants alternating with blue triangles across the hall,
//   small gold/black pennants on the side walls, high daylight windows (west, north), dark windows high on the east, the
//   scoreboard and the records board on the south wall, white trusses and LED fixtures under a light roof deck.
//   The basins are a dry walk: their floors are walkable at -2 m (corner step stairs); the water is a transparent sheet at
//   -0.1 m with a caustic texture that scrolls (one texture offset per frame, only while the interior is shown).
//   References: reference/alt/aquatic/fl-000-8682844277.jpg (starting blocks, lane ropes), fl-001-23292345350.jpg (gold band,
//   pennants, bleachers, high windows), fl-039-8738798330.jpg (the entrance).
//
// Lazy (hifi/hotspots.js "Lazy interiors"): plan() runs on a dry kit at load (colliders, lights, interiorBoxes, navOpen) and on
// a meshOnly kit on first approach; it stays deterministic. Frame: world x/z, y in the aquatic module's frame (the module is
// not terrainAware: the loader lifts its group, solids, boxes and interiorBoxes by the same baseY). Canvas textures only.
import { DoubleSide, MeshStandardMaterial } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { canvasTex } from './g7-extras-kit.js';
import { rng } from './common.js';
import { currentTod } from '../../env/sky.js';

const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
// polish: the interior env probe sees the aqua pools, which tinted the white roof deck / trusses teal; keep the env brightness,
// drop its colour (the krach.js greyEnv, fully grey; one keyed program per key)
const greyEnv = (m, key) => {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef USE_ENVMAP
      radiance = vec3(dot(radiance, vec3(0.2126, 0.7152, 0.0722)));
      iblIrradiance = vec3(dot(iblIrradiance, vec3(0.2126, 0.7152, 0.0722)));
      #endif`);
  };
  m.customProgramCacheKey = () => key + 'AqEnvGrey';
  return m;
};
function lazyMats(defs) {
  const o = {}, c = {};
  for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) });
  return o;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map((v) => v ** 2.2);

// ---------------------------------------------------------------- geometry (world x/z, module-frame y)
const FY = 0.06, PF = -1.94, WY = -0.1; // deck, basin floor, water
const TU = 1 / 1.2; // tile uv per metre (the tile texture covers 1.2 m)
// hall inner faces; the ceiling steps down over the south block (z > ZS)
const HX0 = -804, HX1 = -768.6, HZ0 = -131, HZ1 = -50, ZS = -84, CH1 = 18.4, CH2 = 12.6;
const chAt = (z) => (z < ZS ? CH1 : CH2);
// lobby (north, under the 9.6 m brick block); its north wall plane sits WO in from the slanted brick face z = zf(x)
const LX0 = -781.2, LX1 = -768.3, LZ1 = -131.6, CL = 7.6, WO = 0.4;
const zf = (x) => -142.72 + 0.0427 * (x + 759.71);
const EX0 = -781.0, EX1 = -776.5, EO0 = -779.85, EO1 = -777.65, EH = 3.3, EDH = 2.4; // entrance opening, door clear span
const RY = -Math.atan(0.0427), SEC = Math.hypot(1, 0.0427);
// partition between the lobby and the hall: glass with two door pairs
const PZA = -131.6, PZB = -131.0, GX0 = -780.4, GX1 = -769.4, GH = 3.6, GZ = -131.3;
const PDOORS = [[-775.6, -773.8], [-772.0, -770.2]], PDH = 2.3;
// dive well, competition pool (bulkhead BZ0..BZ1), lanes
const DX0 = -797, DX1 = -773, DZ0 = -126.5, DZ1 = -111.5;
const PX0 = -800.5, PX1 = -777.6, PZ0 = -107.5, PZ1 = -57.5, BZ0 = -84.6, BZ1 = -83.4;
const LANE = 2.5, LBUF = 1.45, laneX = (i) => PX0 + LBUF + LANE * (i + 0.5);
const TRZ = [-128, -122, -116, -110, -104, -98, -92, -86, -80, -74, -68, -62, -56]; // roof trusses

export const AQUATIC_INT = { FY, PF, WY, HX0, HX1, HZ0, HZ1, ZS, CH1, CH2, LX0, LX1, LZ1, CL, WO, zf, EX0, EX1, EO0, EO1, EH, PZA, PZB, DX0, DX1, DZ0, DZ1, PX0, PX1, PZ0, PZ1 };

// ---------------------------------------------------------------- canvas textures (mesh pass only)
const AW = 2048, AH = 1024;
const UV = (r) => { const u0 = r[0] / AW, u1 = r[2] / AW, v0 = 1 - r[1] / AH, v1 = 1 - r[3] / AH; return [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]; };
const A = {
  ncaa: [0, 0, 192, 320], ban: (j) => [192 + 208 * j, 0, 400 + 208 * j, 320],
  depth: (j) => [1024 + 192 * j, 0, 1216 + 192 * j, 96], num: (j) => [1024 + 128 * (j - 1), 96, 1024 + 128 * j, 224],
  board: [0, 320, 1024, 704], sign: [1024, 224, 2048, 352], rec: [1024, 352, 2048, 704],
  men: [0, 704, 256, 832], women: [256, 704, 512, 832], boiler: [512, 704, 1536, 832], P: [1536, 704, 1792, 960], blockP: [1792, 704, 2048, 960],
};
function motionP(g, x, y, s, fill, stroke, sx = 1) {
  g.save(); g.translate(x, y); g.scale(sx, 1); g.transform(1, 0, -0.28, 1, 0, 0);
  g.font = `900 ${s}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'miter';
  if (stroke) { g.lineWidth = s * 0.12; g.strokeStyle = stroke; g.strokeText('P', 0, 0); }
  g.fillStyle = fill; g.fillText('P', 0, 0); g.restore();
}
function txt(g, s, x, y, font, fill, align = 'center', maxW = 0) {
  g.save(); g.font = font; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = fill;
  const w = g.measureText(s).width;
  if (maxW && w > maxW) { g.translate(x, y); g.scale(maxW / w, 1); g.fillText(s, 0, 0); } else g.fillText(s, x, y);
  g.restore();
}
// painted in AW x AH atlas units onto a half-size canvas (perf: 2.8 MB of GPU memory with mips instead of 11 MB; UV() is unchanged)
function atlasTex() {
  return canvasTex(AW / 2, AH / 2, (g) => {
    g.scale(0.5, 0.5);
    g.clearRect(0, 0, AW, AH);
    const GOLD = '#cfb991', BLUE = '#1f5fbf';
    // NCAA pennant: white, pointing down, blue disc
    g.fillStyle = '#f4f4f2'; g.beginPath(); g.moveTo(4, 4); g.lineTo(188, 4); g.lineTo(96, 316); g.closePath(); g.fill();
    g.fillStyle = BLUE; g.beginPath(); g.arc(96, 86, 58, 0, 7); g.fill();
    txt(g, 'NCAA', 96, 88, 'bold 36px Arial, sans-serif', '#ffffff');
    // black and gold banners
    const BAN = [['PURDUE', 'SWIMMING', '& DIVING'], ['BIG TEN', 'CONFERENCE', ''], ['BOILER', 'UP', ''], ['HAMMER', 'DOWN', '']];
    BAN.forEach((ls, j) => {
      const ox = 192 + 208 * j;
      g.fillStyle = '#0e0e0e'; g.fillRect(ox + 4, 0, 200, 320); g.fillStyle = GOLD; g.fillRect(ox + 4, 0, 200, 10); g.fillRect(ox + 4, 304, 200, 16);
      motionP(g, ox + 104, 92, 124, GOLD, null, 1.25);
      ls.forEach((s, k) => s && txt(g, s, ox + 104, 194 + k * 40, 'bold 34px Arial, sans-serif', k ? '#f2f2f2' : GOLD, 'center', 184));
    });
    // depth markers (deck tiles)
    ['7 FT', '2.1 M', '17 FT', '5.2 M', 'NO DIVING'].forEach((s, j) => {
      const ox = 1024 + 192 * j;
      g.fillStyle = '#f0f0ec'; g.fillRect(ox + 2, 2, 188, 92); g.strokeStyle = '#1b2a55'; g.lineWidth = 4; g.strokeRect(ox + 7, 7, 178, 82);
      txt(g, s, ox + 96, 50, `bold ${s.length > 6 ? 34 : 54}px Arial, sans-serif`, j === 4 ? '#b3121b' : '#151a2e', 'center', 170);
    });
    // lane numbers (starting block faces)
    for (let j = 1; j <= 8; j++) { const ox = 1024 + 128 * (j - 1); g.fillStyle = '#121212'; g.fillRect(ox + 2, 98, 124, 124); txt(g, String(j), ox + 64, 162, 'bold 104px Arial, sans-serif', '#f4f4f4'); }
    // scoreboard
    g.fillStyle = '#0a0a0a'; g.fillRect(0, 320, 1024, 384); g.strokeStyle = '#3a3a3a'; g.lineWidth = 8; g.strokeRect(4, 324, 1016, 376);
    g.fillStyle = GOLD; g.fillRect(8, 328, 1008, 46); txt(g, 'PURDUE  BOILERMAKERS', 512, 352, 'bold 32px Arial, sans-serif', '#0a0a0a');
    txt(g, 'EVENT 4', 40, 404, 'bold 28px "Courier New", monospace', '#ffb43a', 'left'); txt(g, '200 FREESTYLE', 300, 404, 'bold 28px "Courier New", monospace', '#ffb43a', 'left');
    txt(g, '1:47.32', 990, 404, 'bold 44px "Courier New", monospace', '#ff4a3a', 'right');
    const PL = [3, 1, 5, 2, 7, 4, 8, 6];
    for (let k = 0; k < 8; k++) {
      const y = 446 + k * 31;
      txt(g, String(k + 1), 40, y, 'bold 26px "Courier New", monospace', '#ffb43a', 'left');
      txt(g, k % 2 ? 'VISITOR' : 'PURDUE', 110, y, 'bold 26px "Courier New", monospace', '#e8e8e8', 'left');
      txt(g, String(PL[k]), 640, y, 'bold 26px "Courier New", monospace', '#ffb43a', 'left');
      txt(g, `1:${(47 + PL[k] * 0.61).toFixed(2)}`, 990, y, 'bold 26px "Courier New", monospace', '#e8e8e8', 'right');
    }
    // the name sign (lobby)
    g.fillStyle = '#121212'; g.fillRect(1024, 224, 1024, 128); g.fillStyle = GOLD; g.fillRect(1024, 230, 1024, 5); g.fillRect(1024, 341, 1024, 5);
    txt(g, 'MORGAN J. BURKE', 1536, 268, 'bold 44px Georgia, serif', GOLD, 'center', 980);
    txt(g, 'BOILERMAKER AQUATIC CENTER', 1536, 316, 'bold 36px Georgia, serif', '#f2f2f2', 'center', 980);
    // records board
    g.fillStyle = '#13213f'; g.fillRect(1024, 352, 1024, 352); g.fillStyle = GOLD; g.fillRect(1024, 352, 1024, 56);
    txt(g, 'POOL RECORDS', 1536, 381, 'bold 40px Arial, sans-serif', '#13213f');
    const EV = ['50 FREE', '100 FREE', '200 FREE', '100 BACK', '100 BREAST', '100 FLY', '200 IM', '1 M DIVING', '3 M DIVING'];
    EV.forEach((e, k) => {
      const y = 432 + k * 30;
      txt(g, e, 1060, y, 'bold 24px Arial, sans-serif', '#f2f2f2', 'left');
      txt(g, '— — — — —', 1536, y, 'bold 20px Arial, sans-serif', '#8a96b0');
      txt(g, k > 6 ? `${(400 + k * 17).toFixed(2)}` : `${(19 + k * 9.7).toFixed(2)}`, 2012, y, 'bold 24px Arial, sans-serif', GOLD, 'right');
    });
    // restroom signs
    for (const [ox, s] of [[0, 'MEN'], [256, 'WOMEN']]) {
      g.fillStyle = '#1f3b73'; g.fillRect(ox + 4, 708, 248, 120);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ox + 46, 738, 12, 0, 7); g.fill(); g.fillRect(ox + 36, 754, 20, 52);
      txt(g, s, ox + 150, 768, 'bold 46px Arial, sans-serif', '#ffffff', 'center', 150);
    }
    // BOILER UP banner, floor / wall P, starting-block P plate
    g.fillStyle = '#0d0d0d'; g.fillRect(512, 704, 1024, 128); g.fillStyle = GOLD; g.fillRect(512, 712, 1024, 5); g.fillRect(512, 819, 1024, 5);
    txt(g, 'BOILER UP', 1024, 768, 'italic 900 84px "Arial Black", Arial, sans-serif', GOLD);
    motionP(g, 1664, 834, 236, GOLD, '#111111', 1.0);
    g.fillStyle = '#f4f4f2'; g.fillRect(1800, 712, 240, 240); motionP(g, 1922, 834, 200, '#111111', null);
  }, { repeat: false });
}
function tileTex() { // 1.2 m of 0.15 m ceramic tile (8 x 8): near-white tiles (colour from the vertices), grey grout
  return canvasTex(256, 256, (g) => {
    const R = rng(81); g.fillStyle = '#b4b8b8'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = 238 + R() * 12; g.fillStyle = `rgb(${v | 0},${v | 0},${(v - 1) | 0})`; g.fillRect(i * 32 + 1.5, j * 32 + 1.5, 29, 29); }
  });
}
function causticTex() { // tileable caustic net (integer-frequency sines): dim field, bright thin lines
  return canvasTex(256, 256, (g) => {
    const im = g.createImageData(256, 256), d = im.data, T = 2 * Math.PI;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const u = x / 256, v = y / 256;
      const a = Math.sin(T * (3 * u + v) + 1.7 * Math.sin(T * (2 * v - u)));
      const b = Math.sin(T * (-2 * u + 3 * v) + 1.3 * Math.sin(T * (2 * u + v)));
      const c = Math.sin(T * (u + 4 * v) + 1.1 * Math.sin(T * (3 * u - 2 * v)) + 0.6);
      const l = Math.pow(1 - Math.abs((a + b + c) / 3), 7), i = (y * 256 + x) * 4;
      d[i] = 70 + 185 * l; d[i + 1] = 78 + 177 * l; d[i + 2] = 84 + 171 * l; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
}
function cmuTex() { // 2 m of painted concrete block: 0.4 x 0.2 m running bond, soft mortar joints
  return canvasTex(512, 512, (g) => {
    const R = rng(75); g.fillStyle = '#cfcdc8'; g.fillRect(0, 0, 512, 512);
    const bw = 102.4, bh = 51.2;
    for (let r = 0; r < 10; r++) for (let k = -1; k < 6; k++) { const v = 232 + R() * 10; g.fillStyle = `rgb(${v | 0},${(v - 1) | 0},${(v - 4) | 0})`; g.fillRect(k * bw + (r % 2 ? bw / 2 : 0) + 2, r * bh + 2, bw - 4, bh - 4); }
  });
}
function deckTex() { // 2 m of light ribbed acoustic roof deck: ribs along v
  return canvasTex(512, 512, (g) => {
    const R = rng(83); g.fillStyle = '#e4e3df'; g.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 32) { g.fillStyle = '#c4c3bf'; g.fillRect(x + 4, 0, 7, 512); g.fillStyle = '#f2f1ed'; g.fillRect(x + 11, 0, 3, 512); }
    for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},0.04)`; g.fillRect(R() * 512, R() * 512, 2 + R() * 5, 1 + R() * 3); }
  });
}
function windowTex() { // one tileable daylight bay (emissive map): bright light, half a dark frame at every edge
  return canvasTex(128, 256, (g) => {
    g.fillStyle = '#2c3036'; g.fillRect(0, 0, 128, 256);
    const gr = g.createLinearGradient(0, 6, 0, 250); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#dfe6ee');
    g.fillStyle = gr; g.fillRect(5, 6, 118, 244);
  });
}
function speckleTex() { // 2 m of terrazzo: near-white field with light and dark flecks (colour comes from the vertices)
  return canvasTex(256, 256, (g) => {
    const R = rng(71); g.fillStyle = '#d9d9d9'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) { const v = R() < 0.5 ? 196 + R() * 18 : 226 + R() * 14; g.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; g.fillRect(R() * 256, R() * 256, 1 + R() * 1.4, 1 + R() * 1.4); }
  });
}

function mats() {
  const glow = (emissive, emissiveIntensity, emissiveMap = null) => S({ color: 0x000000, emissive, emissiveIntensity, emissiveMap, roughness: 1 });
  let tt = null, ct = null;
  const tile = () => (tt ??= tileTex());
  const caus = () => { if (!ct) { ct = causticTex(); ct.repeat.set(0.3, 0.3); } return ct; }; // 4 m period on uv = metres / 1.2
  const M = lazyMats({
    tile: () => S({ map: tile(), vertexColors: true, roughness: 0.32 }),
    pfloor: () => S({ map: tile(), vertexColors: true, roughness: 0.4, emissiveMap: caus(), emissive: 0x4aa6bb, emissiveIntensity: 0.45 }),
    white: () => S({ map: tile(), color: 0xeef0ec, roughness: 0.4 }),
    water: () => S({ map: caus(), emissiveMap: caus(), color: 0x6fd0e6, emissive: 0x3aa8c8, emissiveIntensity: 0.5, transparent: true, opacity: 0.6, roughness: 0.06, metalness: 0.1, depthWrite: false }),
    wall: () => greyEnv(S({ map: cmuTex(), vertexColors: true, roughness: 0.9 }), 'wall'),
    deck: () => greyEnv(S({ map: deckTex(), color: 0xd6d6d6, emissive: 0x3a3a3a, emissiveIntensity: 1, roughness: 0.9, envMapIntensity: 0.6 }), 'deck'),
    steel: () => greyEnv(S({ color: 0xebebe9, roughness: 0.65, emissive: 0x3a3a39, emissiveIntensity: 1, envMapIntensity: 0.6 }), 'steel'),
    day: () => glow(0xdfe9f2, 1, windowTex()),
    light: () => glow(0xffffff, 3.6),
    atlas: () => S({ map: atlasTex(), alphaTest: 0.5, roughness: 0.6 }),
    bleach: () => S({ color: 0xb4b7ba, roughness: 0.45, metalness: 0.6 }),
    bench: () => S({ color: 0xc9ccce, roughness: 0.4, metalness: 0.5 }),
    rail: () => S({ color: 0x9ea3a8, roughness: 0.35, metalness: 0.7 }),
    paint: () => S({ vertexColors: true, roughness: 0.7 }),
    glass: () => S({ color: 0xa8bcc6, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false }),
    floor: () => S({ map: speckleTex(), vertexColors: true, roughness: 0.5 }),
    metal: () => S({ color: 0x2b2d31, roughness: 0.45, metalness: 0.5 }),
    dkglass: () => S({ color: 0x1d2630, roughness: 0.1, metalness: 0.4 }),
    conc: () => S({ color: 0xc9c7c0, roughness: 0.9 }),
    dark: () => S({ color: 0x1c1c1e, roughness: 0.7 }),
    block: () => S({ color: 0x80858b, roughness: 0.6, metalness: 0.3 }),
    ceiling: () => greyEnv(S({ color: 0xf1efea, roughness: 0.92 }), 'ceil'),
  });
  M.caustic = caus;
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
  const B = (k, c = false) => K.buf(k, c);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const tn = (Bk, a, b, c, n, u, col) => { u = u || [[0, 0], [1, 0], [1, 1]]; if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.tri(a, b, c, u[0], u[1], u[2], col); else Bk.tri(a, c, b, u[0], u[2], u[1], col); };
  const C = {
    deck: lin(0xdcdad3), aqua: lin(0x8fd3dc), band: lin(0x1d4f8c), navy: lin(0x1b2a55), gold: lin(0xd9a92e), cream: lin(0xeee6d2),
    black: lin(0x161616), blue: lin(0x1f5fbf), white: lin(0xf2f2ee), terr: lin(0xd8d0c0), terrD: lin(0x6a6258), wains: lin(0x8f8a82), lcream: lin(0xefe8da),
    rgold: lin(0xe0b030), rblue: lin(0x2a6fd6), rblack: lin(0x1a1a1a),
  };
  const box = (k, x0, y0, z0, x1, y1, z1, col) => K.box(B(k, !!col), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const solid = (x0, z0, x1, z1, y0, y1, surface = 'concrete', o = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, { surface, ...o });
  const sbox = (k, x0, y0, z0, x1, y1, z1, surface, col) => { box(k, x0, y0, z0, x1, y1, z1, col); solid(x0, z0, x1, z1, y0, y1, surface); };
  const P3 = (ax, u, y, c) => (ax === 'x' ? [u, y, c] : [c, y, u]);
  const N3 = (ax, s) => (ax === 'x' ? [0, 0, s] : [s, 0, 0]);
  /** vertical quad on z = c (ax 'x', spans x) or x = c (ax 'z', spans z), facing s; uv = metres * us */
  const vq = (k, ax, c, s, u0, u1, y0, y1, us = 0.5, col) => qn(B(k, !!col), P3(ax, u0, y0, c), P3(ax, u1, y0, c), P3(ax, u1, y1, c), P3(ax, u0, y1, c), N3(ax, s), [[u0 * us, y0 * us], [u1 * us, y0 * us], [u1 * us, y1 * us], [u0 * us, y1 * us]], col);
  const hq = (k, x0, z0, x1, z1, y, down, us = 0.5, col) => qn(B(k, !!col), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0 * us, z0 * us], [x1 * us, z0 * us], [x1 * us, z1 * us], [x0 * us, z1 * us]], col);
  /** image quad (uvs BL, BR, TR, TL) read from the s side */
  const img = (k, ax, c, s, u0, u1, y0, y1, uvs) => { const [l, r] = (ax === 'x') === (s > 0) ? [u0, u1] : [u1, u0]; qn(B(k), P3(ax, l, y0, c), P3(ax, r, y0, c), P3(ax, r, y1, c), P3(ax, l, y1, c), N3(ax, s), uvs); };
  const panel = (ax, c, s, u0, u1, y0, y1, r) => img('atlas', ax, c, s, u0, u1, y0, y1, UV(r));
  /** floor decal: centre, width (along right) x height (along up U = [ux, uz]) */
  const decal = (cx, cz, w, h, U, r, y = FY + 0.012) => {
    const R = [-U[1], U[0]], pt = (a, b) => [cx + R[0] * a + U[0] * b, y, cz + R[1] * a + U[1] * b];
    qn(B('atlas'), pt(-w / 2, -h / 2), pt(w / 2, -h / 2), pt(w / 2, h / 2), pt(-w / 2, h / 2), [0, 1, 0], UV(r));
  };
  /** wall cells over u0..u1, 0..top with rectangular holes [u0, y0, u1, y1] and colour bands [y0, y1, col]; merged runs */
  const cells = (u0, u1, top, holes, bands, emit) => {
    const hs = holes.filter((h) => h[2] > u0 && h[0] < u1 && h[3] > 0 && h[1] < top);
    const us = [...new Set([u0, u1, ...hs.flatMap((h) => [Math.max(u0, h[0]), Math.min(u1, h[2])])])].sort((a, b) => a - b);
    const ys = [...new Set([0, top, ...bands.map((b) => b[0]).filter((y) => y > 0 && y < top), ...hs.flatMap((h) => [Math.max(0, h[1]), Math.min(top, h[3])])])].sort((a, b) => a - b);
    for (let j = 0; j + 1 < ys.length; j++) {
      const cy = (ys[j] + ys[j + 1]) / 2, col = (bands.find((b) => cy >= b[0] && cy < b[1]) || bands[bands.length - 1])[2];
      let run = null;
      for (let i = 0; i + 1 < us.length; i++) {
        const cu = (us[i] + us[i + 1]) / 2, sol = !hs.some((h) => cu > h[0] && cu < h[2] && cy > h[1] && cy < h[3]);
        if (sol) run = run ?? us[i];
        if ((!sol || i + 2 === us.length) && run !== null) { emit(run, sol ? us[i + 1] : us[i], ys[j], ys[j + 1], col); run = null; }
      }
    }
  };
  /** recessed window in a wall hole: k quad dep behind the wall face (uv in bays x rows), cream reveals */
  const win = (ax, c, s, u0, u1, y0, y1, bay, rows, k = 'day', dep = 0.18) => {
    const cb = c - s * dep, nb = Math.max(1, Math.round((u1 - u0) / bay));
    img(k, ax, cb, s, u0, u1, y0, y1, [[0, 0], [nb, 0], [nb, rows], [0, rows]]);
    const Bw = B('wall', true);
    for (const [u, su] of [[u0, 1], [u1, -1]]) qn(Bw, P3(ax, u, y0, c), P3(ax, u, y0, cb), P3(ax, u, y1, cb), P3(ax, u, y1, c), ax === 'x' ? [su, 0, 0] : [0, 0, su], undefined, C.cream);
    for (const [y, sy] of [[y0, 1], [y1, -1]]) qn(Bw, P3(ax, u0, y, c), P3(ax, u1, y, c), P3(ax, u1, y, cb), P3(ax, u0, y, cb), [0, sy, 0], undefined, C.cream);
    return nb;
  };

  // ================================================================ decks, basins, bulkhead
  const DECKS = [[HX0, HZ0, HX1, DZ0], [HX0, DZ0, DX0, DZ1], [DX1, DZ0, HX1, DZ1], [HX0, DZ1, HX1, PZ0], [HX0, PZ0, PX0, PZ1], [PX1, PZ0, HX1, PZ1], [HX0, PZ1, HX1, HZ1]];
  for (const [x0, z0, x1, z1] of DECKS) { hq('tile', x0, z0, x1, z1, FY, false, TU, C.deck); solid(x0, z0, x1, z1, -2.5, FY); }
  yield;
  // bulkhead (walkable across the pool)
  hq('white', PX0, BZ0, PX1, BZ1, FY, false, TU);
  for (const [z, s] of [[BZ0, -1], [BZ1, 1]]) vq('white', 'x', z, s, PX0, PX1, PF, FY, TU);
  solid(PX0, BZ0, PX1, BZ1, -2.5, FY);
  const basin = (x0, z0, x1, z1) => {
    hq('pfloor', x0, z0, x1, z1, PF, false, TU, C.aqua);
    solid(x0, z0, x1, z1, -2.5, PF);
    for (const [ax, c, s, u0, u1] of [['x', z0, 1, x0, x1], ['x', z1, -1, x0, x1], ['z', x0, 1, z0, z1], ['z', x1, -1, z0, z1]]) {
      vq('tile', ax, c, s, u0, u1, PF, -0.32, TU, C.aqua); vq('tile', ax, c, s, u0, u1, -0.32, FY, TU, C.band);
    }
    hq('water', x0, z0, x1, z1, WY, false, TU);
    const cw = 0.3, cy = FY + 0.008; // white coping
    hq('white', x0 - cw, z0 - cw, x1 + cw, z0, cy, false, TU); hq('white', x0 - cw, z1, x1 + cw, z1 + cw, cy, false, TU);
    hq('white', x0 - cw, z0, x0, z1, cy, false, TU); hq('white', x1, z0, x1 + cw, z1, cy, false, TU);
  };
  basin(DX0, DZ0, DX1, DZ1); basin(PX0, PZ0, PX1, BZ0); basin(PX0, BZ1, PX1, PZ1);
  yield;
  // lane lines with T ends, end-wall targets
  const laneLines = (z0, z1) => {
    for (let i = 0; i < 8; i++) {
      const x = laneX(i);
      hq('pfloor', x - 0.125, z0 + 2, x + 0.125, z1 - 2, PF + 0.006, false, TU, C.navy);
      for (const z of [z0 + 2, z1 - 2]) hq('pfloor', x - 0.5, z - 0.125, x + 0.5, z + 0.125, PF + 0.007, false, TU, C.navy);
      for (const [z, s] of [[z0 + 0.006, 1], [z1 - 0.006, -1]]) { vq('pfloor', 'x', z, s, x - 0.125, x + 0.125, PF + 0.3, -0.62, TU, C.navy); vq('pfloor', 'x', z, s, x - 0.25, x + 0.25, -0.78, -0.62, TU, C.navy); }
    }
  };
  laneLines(PZ0, BZ0); laneLines(BZ1, PZ1);
  yield;
  // lane ropes: 9 lines, gold near the walls, black with every fourth float blue
  const ropes = (z0, z1) => {
    const Bp = B('paint', true), n = Math.round((z1 - z0) / 0.5);
    for (let k = 0; k <= 8; k++) {
      const x = PX0 + LBUF + LANE * k;
      for (let i = 0; i < n; i++) {
        const za = z0 + ((z1 - z0) * i) / n, zb = z0 + ((z1 - z0) * (i + 1)) / n, zc = (za + zb) / 2;
        const col = zc - z0 < 5 || z1 - zc < 5 ? C.rgold : i % 4 === 2 ? C.rblue : C.rblack;
        K.box(Bp, x, WY + 0.02, zc, 0.11, 0.1, zb - za - 0.03, 0, col);
      }
    }
  };
  ropes(PZ0, BZ0); ropes(BZ1, PZ1);
  yield;
  // corner step stairs down to the dry basin floors
  const st = { width: 1.2, y0: PF, rise: FY - PF, tread: 0.3, mat: 'white', riserMat: 'white', stringerMat: 'white', railMat: 'rail', surface: 'concrete' };
  K.stairs({ ...st, x: -799.9, z: PZ1 - 3, dir: [0, 1] });
  K.stairs({ ...st, x: -778.2, z: PZ0 + 3, dir: [0, -1] });
  K.stairs({ ...st, x: -796.35, z: DZ1 - 3, dir: [0, 1] });
  yield;
  // depth markers on the deck (text up toward the water)
  for (const z of [PZ0 + 1.5, -96, BZ1 + 1.5, -70, PZ1 - 1.5]) { decal(PX0 - 0.75, z, 0.9, 0.45, [1, 0], A.depth(0)); decal(PX1 + 0.75, z, 0.9, 0.45, [-1, 0], A.depth(1)); }
  for (const x of [-793, -785, -777]) decal(x, DZ1 + 0.75, 0.9, 0.45, [0, -1], A.depth(2));
  decal(DX0 - 0.75, -119, 0.9, 0.45, [1, 0], A.depth(3)); decal(DX1 + 0.75, -119, 0.9, 0.45, [-1, 0], A.depth(3));
  decal(PX1 + 0.75, -102.5, 0.9, 0.45, [-1, 0], A.depth(4));

  yield;
  // starting blocks (south end): grey top with the white P plate, white front edge, lane number on the back
  for (let i = 0; i < 8; i++) {
    const x = laneX(i), z0 = PZ1 + 0.02, z1 = PZ1 + 0.78;
    for (const [dx, zz] of [[-0.2, z0 + 0.06], [0.2, z0 + 0.06], [-0.2, z1 - 0.12], [0.2, z1 - 0.12]]) box('bleach', x + dx - 0.03, 0, zz, x + dx + 0.03, 0.7, zz + 0.06);
    box('block', x - 0.26, 0.68, z0, x + 0.26, 0.76, z1);
    box('white', x - 0.26, 0.6, z0, x + 0.26, 0.765, z0 + 0.04);
    box('block', x - 0.22, 0.22, z1 - 0.05, x + 0.22, 0.68, z1);
    box('block', x - 0.24, 0.76, z1 - 0.3, x + 0.24, 0.86, z1 - 0.2); // kick plate
    decal(x, z0 + 0.3, 0.32, 0.32, [0, -1], A.blockP, 0.766);
    panel('x', z1 + 0.005, 1, x - 0.18, x + 0.18, 0.27, 0.63, A.num(i + 1));
    solid(x - 0.26, z0, x + 0.26, z1, 0, 0.78, 'metal');
  }
  yield;
  // backstroke flags (posts, wire, gold / black / white triangles)
  for (const z of [PZ0 + 5, BZ0 - 5, BZ1 + 5, PZ1 - 5]) {
    for (const x of [PX0 - 0.6, PX1 + 0.6]) K.beam(B('rail'), [x, FY, z], [x, 2.1, z], 0.06);
    K.beam(B('dark'), [PX0 - 0.6, 1.95, z], [PX1 + 0.6, 1.95, z], 0.015);
    const Bp = B('paint', true);
    let k = 0;
    for (let x = PX0 - 0.3; x < PX1 + 0.2; x += 0.45, k++) tn(Bp, [x, 1.95, z], [x + 0.36, 1.95, z], [x + 0.18, 1.62, z], [0, 0, 1], null, [C.rgold, C.black, C.white][k % 3]);
  }
  yield;
  // bleachers (east)
  {
    const z0 = -104, z1 = -61, bw = (z1 - z0) / 4;
    for (let i = 0; i < 4; i++) K.bleacherTier({ x0: -775, z0: z0 + i * bw, x1: -770.2, z1: z0 + (i + 1) * bw }, { dir: '+x', rows: 6, rise: 0.4, tread: 0.8, y0: FY, aisle: 1.2, mat: 'bleach', seatMat: 'bench', aisleMat: 'bleach' });
    K.railing([-770.3, z0], [-770.3, z1], { y0: FY + 2.4, mat: 'rail' });
  }
  yield;
  // dive tower: cream core, 5 / 7.5 / 10 m platforms (not reachable), springboards
  sbox('wall', -790.5, 0, HZ0, -782.5, 10.4, -128.6, 'concrete', C.cream);
  panel('x', -128.58, 1, -789.0, -786.2, 2.4, 5.2, A.P);
  const plat = (x0, x1, y, zt) => {
    box('conc', x0, y - 0.35, -128.6, x1, y, zt); box('white', x0, y - 0.35, zt, x1, y, zt + 0.02);
    solid(x0, -128.6, x1, zt + 0.02, y - 0.35, y, 'concrete', { noNav: true });
    for (const x of [x0 + 0.04, x1 - 0.04]) K.railing([x, -128.6], [x, zt + 0.5], { y0: y, mat: 'rail', collide: false });
  };
  plat(-787.5, -784.5, 10, -125.0); plat(-790.5, -788.5, 7.5, -125.6); plat(-784.3, -782.6, 5, -126.0);
  const board = (x, h, z0, z1, sz0, sz1) => {
    box('white', x - 0.25, h, z0, x + 0.25, h + 0.06, z1);
    box('block', x - 0.3, 0, sz0, x + 0.3, h, sz1);
    solid(x - 0.3, sz0, x + 0.3, sz1, 0, h + 0.06, 'metal');
    solid(x - 0.25, sz1, x + 0.25, DZ0, h, h + 0.06, 'metal', { noNav: true });
    if (h > 2) for (const dx of [-0.32, 0.32]) K.railing([x + dx, sz0], [x + dx, sz1 + 0.6], { y0: h, mat: 'rail', collide: false });
  };
  board(-795.5, 1, -129.2, -124.4, -129.4, -127.4); board(-777.4, 1, -129.2, -124.4, -129.4, -127.4);
  board(-792.8, 3, -129.8, -125.0, -130.0, -127.8); board(-780.0, 3, -129.8, -125.0, -130.0, -127.8);

  yield;
  // ================================================================ hall walls: navy base, gold band, navy line, cream CMU
  const BANDS = [[0, 0.15, C.navy], [0.15, 5.6, C.gold], [5.6, 6.2, C.navy], [6.2, 99, C.cream]];
  const wallH = (ax, c, s, u0, u1, top, holes) => cells(u0, u1, top, holes, BANDS, (a, b, ya, yb, col) => vq('wall', ax, c, s, a, b, ya, yb, 0.5, col));
  yield;
  // west (x = HX0, faces +x): high daylight strip, the leisure window wall, punched pairs in the south block
  const WH = [[-129, 12.2, -86.5, 17.6], [-110.1, 0.7, -91.1, 7.4]];
  for (const zc of [-77.5, -65.3, -58.05, -50.8]) { const a = zc - 0.8, b = Math.min(zc + 0.8, HZ1 - 0.15); WH.push([a, 1.2, b, 3.4], [a, 7.6, b, 10.4]); }
  wallH('z', HX0, 1, HZ0, ZS, CH1, WH); wallH('z', HX0, 1, ZS, HZ1, CH2, WH);
  win('z', HX0, 1, -129, -86.5, 12.2, 17.6, 1.6, 3); win('z', HX0, 1, -110.1, -91.1, 0.7, 7.4, 1.7, 3);
  for (const h of WH.slice(2)) win('z', HX0, 1, h[0], h[2], h[1], h[3], 0.8, 2);
  yield;
  // north (z = HZ0, faces +z): high daylight strip, the partition opening
  wallH('x', HZ0, 1, HX0, HX1, CH1, [[-802.2, 14, -770.2, 17.6], [GX0, 0, GX1, GH]]);
  win('x', HZ0, 1, -802.2, -770.2, 14, 17.6, 1.6, 2);
  yield;
  // east (x = HX1, faces -x): dark windows high up, metal mullions
  const EWH = [[-129, 8.0, -86, 10.2], [-82, 8.0, -52, 10.2]];
  wallH('z', HX1, -1, HZ0, ZS, CH1, EWH); wallH('z', HX1, -1, ZS, HZ1, CH2, EWH);
  for (const [a, y0, b, y1] of EWH) {
    const nb = win('z', HX1, -1, a, b, y0, y1, 1.5, 1, 'dkglass', 0.15);
    for (let i = 1; i < nb; i++) { const z = a + ((b - a) * i) / nb; box('metal', HX1, y0, z - 0.04, HX1 + 0.12, y1, z + 0.04); }
  }
  yield;
  // south (z = HZ1, faces -z)
  wallH('x', HZ1, -1, HX0, HX1, CH2, []);
  yield;
  // CMU piers under the trusses
  for (const z of TRZ) {
    if (!(z > -111 && z < -90)) sbox('wall', HX0, 0, z - 0.3, HX0 + 0.25, 6.2, z + 0.3, 'concrete', C.cream);
    sbox('wall', HX1 - 0.25, 0, z - 0.3, HX1, 6.2, z + 0.3, 'concrete', C.cream);
  }
  yield;
  // small gold / black pennants along the side walls
  const wallPen = (ax, c, s, u0, u1, skip) => {
    const Bp = B('paint', true), cc = c + s * 0.03;
    let k = 0;
    for (let u = u0 + 0.6; u < u1 - 0.4; u += 0.8, k++) {
      if (skip.some(([a, b]) => u > a - 0.5 && u < b + 0.5)) continue;
      tn(Bp, P3(ax, u - 0.32, 7.45, cc), P3(ax, u + 0.32, 7.45, cc), P3(ax, u, 6.35, cc), N3(ax, s), null, k % 2 ? C.black : C.gold);
    }
  };
  wallPen('z', HX0, 1, HZ0, HZ1, [[-110.1, -91.1]]); wallPen('z', HX1, -1, HZ0, HZ1, []);
  yield;
  // banners and BOILER UP (north), scoreboard, records, locker-room doors (south)
  [-801.5, -798.5, -795.5, -792.5].forEach((x, j) => panel('x', HZ0 + 0.03, 1, x - 1.0, x + 1.0, 8.5, 11.6, A.ban(j)));
  panel('x', HZ0 + 0.03, 1, -779, -771, 9.6, 10.6, A.boiler);
  box('dark', -794.25, 6.45, HZ1 - 0.2, -784.35, 10.45, HZ1);
  panel('x', HZ1 - 0.205, -1, -794.0, -784.6, 6.7, 10.2, A.board);
  for (const [x, sg] of [[-793, A.men], [-776, A.women]]) {
    vq('metal', 'x', HZ1 - 0.02, -1, x - 0.9, x + 0.9, 0, 2.3, 0.5);
    box('dark', x - 1.0, 2.3, HZ1 - 0.06, x + 1.0, 2.4, HZ1);
    panel('x', HZ1 - 0.03, -1, x - 0.5, x + 0.5, 2.5, 3.0, sg);
  }
  box('dark', -803.35, 1.85, HZ1 - 0.08, -797.85, 3.95, HZ1);
  panel('x', HZ1 - 0.085, -1, -803.2, -798.0, 2.0, 3.8, A.rec);

  yield;
  // ================================================================ roof: deck, step over the south block, trusses, purlins, LEDs
  hq('deck', HX0, HZ0, HX1, ZS, CH1, true, 0.5);
  hq('deck', HX0, ZS, HX1, HZ1, CH2, true, 0.5);
  vq('wall', 'x', ZS - 0.05, -1, HX0, HX1, CH2, CH1, 0.5, C.cream);
  const Bs = B('steel');
  for (const z of TRZ) {
    const ch = chAt(z), yb = ch - 2.0, yt = ch - 0.3, n = 16;
    K.beam(Bs, [HX0, yb, z], [HX1, yb, z], 0.2); K.beam(Bs, [HX0, yt, z], [HX1, yt, z], 0.2);
    for (let i = 0; i <= n; i++) {
      const x = HX0 + ((HX1 - HX0) * i) / n;
      K.beam(Bs, [x, yb, z], [x, yt, z], 0.07);
      if (i < n) { const x2 = HX0 + ((HX1 - HX0) * (i + 1)) / n; K.beam(Bs, [x, i % 2 ? yt : yb, z], [x2, i % 2 ? yb : yt, z], 0.09); }
    }
  }
  for (let k = 0; k < 6; k++) { const x = HX0 + 3 + 5.9 * k; K.beam(Bs, [x, CH1 - 0.15, HZ0], [x, CH1 - 0.15, ZS], 0.12); K.beam(Bs, [x, CH2 - 0.15, ZS], [x, CH2 - 0.15, HZ1], 0.12); }
  for (const z of [-125, -119, -113, -107, -101, -95, -89, -77, -71, -65, -59, -53]) for (let k = 0; k < 6; k++) {
    const x = HX0 + 3 + 5.9 * k;
    K.fixtureStrip([x - 0.6, z], [x + 0.6, z], chAt(z) - 1.4, { w: 0.45, mat: 'light', housingMat: 'dark' });
  }
  yield;
  // pennant strings across the hall: NCAA pennants alternating with big blue triangles, small blue triangles between
  for (const [z, y] of [[-119, 12.0], [-101, 12.0], [-89, 12.0], [-76, 9.2], [-64, 9.2]]) {
    K.beam(B('dark'), [HX0, y, z], [HX1, y, z], 0.02);
    const Bp = B('paint', true);
    let k = 0;
    for (let x = HX0 + 1.5; x < HX1 - 1; x += 2, k++) {
      if (k % 2 === 0) { panel('x', z + 0.005, 1, x - 0.55, x + 0.55, y - 1.85, y, A.ncaa); panel('x', z - 0.005, -1, x - 0.55, x + 0.55, y - 1.85, y, A.ncaa); }
      else tn(Bp, [x - 0.5, y, z], [x + 0.5, y, z], [x, y - 1.4, z], [0, 0, 1], null, C.blue);
      if (x + 1.2 < HX1) tn(Bp, [x + 0.8, y, z], [x + 1.2, y, z], [x + 1.0, y - 0.5, z], [0, 0, 1], null, C.blue);
    }
  }

  yield;
  // ================================================================ lobby (slanted north wall z = zf(x) + WO)
  const NN = [-0.0427, 0, 1];
  const zo = (x, o) => zf(x) + o;
  const p3 = (x, y, o) => [x, y, zo(x, o)];
  const sq = (k, xa, xb, ya, yb, o, col, uvs) => qn(B(k, !!col), p3(xa, ya, o), p3(xb, ya, o), p3(xb, yb, o), p3(xa, yb, o), NN, uvs ?? [[xa * 0.5, ya * 0.5], [xb * 0.5, ya * 0.5], [xb * 0.5, yb * 0.5], [xa * 0.5, yb * 0.5]], col);
  const fbox = (k, xa, xb, ya, yb, o0, o1) => { const cx = (xa + xb) / 2; K.box(B(k), cx, (ya + yb) / 2, zo(cx, (o0 + o1) / 2), (xb - xa) * SEC, yb - ya, o1 - o0, RY); };
  const spoly = (xa, xb, o0, o1) => [[xa, zo(xa, o0)], [xb, zo(xb, o0)], [xb, zo(xb, o1)], [xa, zo(xa, o1)]];
  const hsq = (k, xa, xb, oa, zb, y, down, col) => { // horizontal quad from the slanted line (offset oa) to z = zb
    const v = [[xa, y, zo(xa, oa)], [xb, y, zo(xb, oa)], [xb, y, zb], [xa, y, zb]];
    qn(B(k, !!col), v[0], v[1], v[2], v[3], [0, down ? -1 : 1, 0], v.map((p) => [p[0] * 0.5, p[2] * 0.5]), col);
  };
  const sreveal = (xa, xb, ya, yb, o0, o1, k, col) => {
    const Bk = B(k, !!col);
    qn(Bk, p3(xa, ya, o0), p3(xa, ya, o1), p3(xa, yb, o1), p3(xa, yb, o0), [1, 0, 0], undefined, col);
    qn(Bk, p3(xb, ya, o0), p3(xb, ya, o1), p3(xb, yb, o1), p3(xb, yb, o0), [-1, 0, 0], undefined, col);
    qn(Bk, p3(xa, ya, o0), p3(xb, ya, o0), p3(xb, ya, o1), p3(xa, ya, o1), [0, 1, 0], undefined, col);
    qn(Bk, p3(xa, yb, o0), p3(xb, yb, o0), p3(xb, yb, o1), p3(xa, yb, o1), [0, -1, 0], undefined, col);
  };
  yield;
  // terrazzo: dark border, light field, the motion P; ceiling and light strips
  hsq('floor', LX0, LX1, 0, LZ1, FY, false, C.terrD);
  hsq('floor', LX0 + 0.6, LX1 - 0.6, WO + 0.6, LZ1 - 0.6, FY + 0.003, false, C.terr);
  hq('floor', GX0, PZA, GX1, PZB, FY, false, 0.5, C.terrD);
  decal(-774.7, -137.4, 3.2, 3.2, [0, 1], A.P, FY + 0.008);
  K.collide(spoly(LX0, LX1, 0, 0).map((p, i) => (i < 2 ? p : [p[0], LZ1])), -0.5, FY, { surface: 'concrete', noNav: true });
  solid(LX0, PZA, HX1, PZB, -0.5, FY);
  hsq('ceiling', LX0, LX1, 0, LZ1, CL, true);
  for (const z of [-140.6, -137.2, -133.8]) K.fixtureStrip([LX0 + 1.5, z], [LX1 - 1.5, z], CL - 0.01, { w: 0.14, mat: 'light', housing: false });
  yield;
  // walls: grey wainscot under cream plaster
  const LB = [[0, 1.1, C.wains], [1.1, 99, C.lcream]];
  const SFX0 = -773.7, RBX0 = -780.3;
  cells(LX0, LX1, CL, [[EX0, 0, EX1, EH], [SFX0, 1, LX1, 3], [RBX0, 6, LX1, 7]], LB, (a, b, ya, yb, col) => sq('wall', a, b, ya, yb, WO, col));
  yield;
  // storefront and clerestory ribbon: daylight behind the exterior glass, plaster reveals
  sq('day', SFX0, LX1, 1, 3, WO - 0.06, null, [[0, 0], [5, 0], [5, 1], [0, 1]]); sreveal(SFX0, LX1, 1, 3, WO - 0.06, WO, 'wall', C.lcream);
  sq('day', RBX0, LX1, 6, 7, WO - 0.06, null, [[0, 0], [10, 0], [10, 1], [0, 1]]); sreveal(RBX0, LX1, 6, 7, WO - 0.06, WO, 'wall', C.lcream);
  cells(zf(LX0), LZ1, CL, [], LB, (a, b, ya, yb, col) => vq('wall', 'z', LX0, 1, a, b, ya, yb, 0.5, col));
  cells(zf(LX1), LZ1, CL, [], LB, (a, b, ya, yb, col) => vq('wall', 'z', LX1, -1, a, b, ya, yb, 0.5, col));
  cells(LX0, LX1, CL, [[GX0, 0, GX1, GH]], LB, (a, b, ya, yb, col) => vq('wall', 'x', LZ1, -1, a, b, ya, yb, 0.5, col));
  panel('z', LX0 + 0.02, 1, -141.6, -133.6, 4.2, 5.2, A.sign);
  yield;
  // desk
  sbox('dark', -771.0, 0, -139.6, -770.2, 1.05, -134.6, 'wood');
  box('white', -771.05, 1.05, -139.65, -770.15, 1.09, -134.55);

  yield;
  // ================================================================ entrance (brick opening EX0..EX1 in aquatic.js)
  const Bc = B('conc');
  qn(Bc, p3(EX0, 0, 0), p3(EX0, 0, WO), p3(EX0, EH, WO), p3(EX0, EH, 0), [1, 0, 0]);
  qn(Bc, p3(EX1, 0, 0), p3(EX1, 0, WO), p3(EX1, EH, WO), p3(EX1, EH, 0), [-1, 0, 0]);
  qn(Bc, p3(EX0, EH, 0), p3(EX1, EH, 0), p3(EX1, EH, WO), p3(EX0, EH, WO), [0, -1, 0]);
  for (const [xa, xb] of [[EX0, EO0], [EO1, EX1]]) sq('glass', xa, xb, 0.1, EH - 0.05, 0.12);
  sq('glass', EO0, EO1, EDH + 0.05, EH - 0.05, 0.12);
  for (const x of [EX0, EO0, EO1, EX1]) fbox('metal', x - 0.04, x + 0.04, 0, EH, 0.06, 0.18);
  for (const [xa, xb] of [[EX0, EO0], [EO1, EX1]]) fbox('metal', xa, xb, 0, 0.1, 0.06, 0.18);
  fbox('metal', EX0, EX1, EDH, EDH + 0.08, 0.06, 0.18); fbox('metal', EX0, EX1, EH - 0.08, EH, 0.06, 0.18);
  for (const [xa, xb] of [[EX0 + 0.05, EO0 + 0.05], [EO1 - 0.05, EX1 - 0.05]]) { // sliding leaves, parked open behind the side lites
    sq('glass', xa, xb, 0.1, EDH - 0.06, 0.23);
    for (const x of [xa, xb - 0.05]) fbox('metal', x, x + 0.05, 0, EDH, 0.2, 0.26);
    fbox('metal', xa, xb, 0, 0.1, 0.2, 0.26); fbox('metal', xa, xb, EDH - 0.06, EDH, 0.2, 0.26);
  }
  K.collide(spoly(EX0, EO0, 0.04, 0.28), 0, EH, { surface: 'glass' });
  K.collide(spoly(EO1, EX1, 0.04, 0.28), 0, EH, { surface: 'glass' });
  K.collide(spoly(EO0, EO1, 0.04, 0.28), EDH, EH, { surface: 'glass', noNav: true });
  { const Bd = B('dark'), y = FY + 0.006; qn(Bd, p3(EX0 + 0.1, y, WO), p3(EX1 - 0.1, y, WO), p3(EX1 - 0.1, y, WO + 2.0), p3(EX0 + 0.1, y, WO + 2.0), [0, 1, 0]); }
  yield;
  // exterior landing (precast) in front of the doors
  {
    const lx0 = EX0 - 0.6, lx1 = EX1 + 0.6, o0 = -2.2;
    qn(Bc, p3(lx0, FY, o0), p3(lx1, FY, o0), p3(lx1, FY, 0), p3(lx0, FY, 0), [0, 1, 0]);
    qn(Bc, p3(lx0, -0.5, o0), p3(lx1, -0.5, o0), p3(lx1, FY, o0), p3(lx0, FY, o0), [0.0427, 0, -1]);
    qn(Bc, p3(lx0, -0.5, o0), p3(lx0, -0.5, 0), p3(lx0, FY, 0), p3(lx0, FY, o0), [-1, 0, 0]);
    qn(Bc, p3(lx1, -0.5, o0), p3(lx1, -0.5, 0), p3(lx1, FY, 0), p3(lx1, FY, o0), [1, 0, 0]);
    K.collide(spoly(lx0, lx1, o0, 0.04), -0.5, FY, { surface: 'concrete', noNav: true });
  }

  yield;
  // ================================================================ partition: glass with two door pairs (leaves open into the lobby)
  vq('wall', 'z', GX0, 1, PZA, PZB, 0, GH, 0.5, C.cream); vq('wall', 'z', GX1, -1, PZA, PZB, 0, GH, 0.5, C.cream);
  hq('wall', GX0, PZA, GX1, PZB, GH, true, 0.5, C.cream);
  const panes = [[GX0, PDOORS[0][0]], [PDOORS[0][1], PDOORS[1][0]], [PDOORS[1][1], GX1]];
  for (const [a, b] of panes) {
    vq('glass', 'x', GZ, 1, a, b, 0.06, GH - 0.06, 1);
    box('metal', a, 0, GZ - 0.05, b, 0.06, GZ + 0.05);
    solid(a, GZ - 0.06, b, GZ + 0.06, 0, GH, 'glass');
  }
  for (const [a, b] of PDOORS) {
    vq('glass', 'x', GZ, 1, a, b, PDH + 0.06, GH - 0.06, 1);
    box('metal', a, PDH, GZ - 0.05, b, PDH + 0.06, GZ + 0.05);
    solid(a, GZ - 0.06, b, GZ + 0.06, PDH, GH, 'glass', { noNav: true });
    for (const [xh, sg] of [[a, 1], [b, -1]]) {
      const xa = Math.min(xh + sg * 0.02, xh + sg * 0.07), xb = Math.max(xh + sg * 0.02, xh + sg * 0.07), z0 = GZ - 0.92, z1 = GZ - 0.06;
      box('metal', xa, 0, z0, xb, 0.12, z1); box('metal', xa, PDH - 0.1, z0, xb, PDH, z1);
      box('metal', xa, 0, z0, xb, PDH, z0 + 0.06); box('metal', xa, 0, z1 - 0.06, xb, PDH, z1);
      vq('glass', 'z', (xa + xb) / 2, sg, z0, z1, 0.12, PDH - 0.1, 1);
      solid(xa, z0, xb, z1, 0, PDH, 'glass');
    }
  }
  for (const x of [GX0, ...PDOORS.flat(), GX1]) box('metal', x - 0.04, 0, GZ - 0.05, x + 0.04, GH, GZ + 0.05);
  box('metal', GX0, GH - 0.06, GZ - 0.05, GX1, GH, GZ + 0.05);
  solid(LX0, PZA, GX0, PZB, 0, CL); solid(GX1, PZA, LX1, PZB, 0, CL); solid(GX0, PZA, GX1, PZB, GH, CL);

  yield;
  // ================================================================ lights (5), interior boxes, nav
  for (const [z, y] of [[-118, 13.5], [-96, 13.5], [-74, 10.5], [-58, 10.5]]) K.light(-786, y, z, { color: 0xf4f6ff, intensity: 115, distance: 44 });
  K.light(-774.7, 6.5, -137.5, { color: 0xfff1dc, intensity: 10, distance: 12 });
  K.interior({ x0: HX0, z0: PZA, x1: HX1, z1: HZ1 }, -2.6, CH1 + 0.2, { fog: 1.3 });
  K.interior({ x0: LX0, z0: zf(LX0), x1: LX1, z1: LZ1 }, -0.3, CL, { fog: 1.1 });
  if (!live) {
    K.navOpen.push(
      [-802.25, -129, -802.25, -52, 2.6], [-776.3, -110, -776.3, -55, 2.0], [-770.8, -131, -770.8, -109, 3],
      [HX0 + 1, -109.5, HX1 - 1, -109.5, 3], [HX0 + 1, -53.5, HX1 - 1, -53.5, 5],
      [LX0 + 0.8, -137.5, LX1 - 0.8, -137.5, 9], [(EO0 + EO1) / 2, -148, (EO0 + EO1) / 2, -137.5, 1.8],
    );
    for (const [a, b] of PDOORS) { const xc = (a + b) / 2; K.navOpen.push([xc, -133.5, xc, -129, 1.6]); }
  }
}

// ---------------------------------------------------------------- module hook (aquatic.js)
/**
 * The natatorium + north lobby: colliders, light descriptors, interiorBoxes and navOpen now (dry kit, module frame), meshes in
 * interior.build() (meshOnly kit, module frame, parented under the aquatic module's group by the loader).
 */
export function aquaticInterior() {
  const materials = mats();
  const o = { baseY: 0, origin: [0, 0], yaw: 0, materials, name: 'aquatic-interior' };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, false)); // world: unsliced (colliders now)
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  let pump = null, water = null, building = null;
  const out = { solids, boxes, interiorBoxes, lights, navOpen, group: null, tris: 0, draws: 0 };
  out.interior = {
    // the shell's glass is opaque, so the hall shows from inside, near the walls and through the entrance doors
    anchor: [-786, -95], radius: 140, show: 8, see: 70,
    entrances: [[(EO0 + EO1) / 2, zf(-778.75) - 0.6, 1.5]],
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
        const mm = m.material; if (mm && mm !== materials.glass && mm !== materials.light && mm !== materials.day && mm !== materials.water) mm.userData.interior = true;
      });
      K.group.userData.tris = tris;
      out.group = K.group; out.tris = tris; out.draws = K.group.children.length;
      pump = todPump(materials); pump();
      water = materials.caustic();
      // polish: from a dry basin floor (eye below the sheet) the sheet's underside fades to a faint film, so the basin reads dry
      const wm = materials.water;
      K.group.traverse((m) => {
        if (!m.isMesh || m.material !== wm) return;
        m.onBeforeRender = (r, sc, cam) => {
          if (!cam || !cam.isPerspectiveCamera || (cam.parent && cam.parent.type === 'CubeCamera')) return;
          const under = cam.matrixWorld.elements[13] < m.matrixWorld.elements[13] + WY;
          wm.opacity = under ? 0.08 : 0.6; wm.emissiveIntensity = under ? 0.05 : 0.5; materials.pfloor.emissiveIntensity = under ? 0.12 : 0.45;
        };
      });
      return { group: K.group };
    })()),
  };
  out.isShown = () => !!(out.group && out.group.visible && out.group.parent);
  out.update = () => {
    if (pump) pump();
    if (water && out.isShown()) { const t = performance.now() / 1000; water.offset.set((t * 0.02) % 1, (t * 0.013) % 1); }
  };
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  // terrain sunk under the decks and lobby (aquatic.js afterLift), deeper under the basins; grass kept off the rooms
  out.pads = [rect(HX0 + 0.3, HZ0 + 0.3, HX1 - 0.3, HZ1 - 0.3), [[LX0 + 0.3, zf(LX0) + 0.7], [LX1 - 0.3, zf(LX1) + 0.7], [LX1 - 0.3, LZ1 - 0.3], [LX0 + 0.3, LZ1 - 0.3]]];
  out.pits = [rect(DX0 - 2.5, DZ0 - 2.5, DX1 + 2.5, DZ1 + 2.5), rect(PX0 - 2.5, PZ0 - 2.5, PX1 + 2.5, PZ1 + 2.5)];
  out.noGrass = [
    rect(HX0, HZ0, HX1, HZ1),
    [[LX0, zf(LX0)], [LX1, zf(LX1)], [LX1, LZ1], [LX0, LZ1]],
    [[EX0 - 0.6, zf(EX0 - 0.6) - 2.2], [EX1 + 0.6, zf(EX1 + 0.6) - 2.2], [EX1 + 0.6, zf(EX1 + 0.6)], [EX0 - 0.6, zf(EX0 - 0.6)]],
  ];
  return out;
}
