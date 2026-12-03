// Stewart Center (1958, Walter Scholer & Associates; OSM way/117146484), Purdue. Hero exterior, academic-core (alt) team, H6.
// build(G, zone) -> { id, group, solids, clear, footprints, replaces, floor, view, stats, terrainAware }.
// World frame = Bell-Tower-local metres (x east, z south), no rotation; group lifted to footprintBaseY (terrain-aware).
//
// Facts (reference/alt/stewart/notes.md + sources.txt; Esri ortho aerial-esri.jpg; LiDAR; docs/hifi/g2-southeast-stewart-hicks.md):
//   footprint: OSM outline squared to the ortho (x 47.6..182, z 198.8..291.1).
//   masses: main block eave 12.6 with a red barrel-tile hip skirt (run 4.8, pitch 0.625) round one flat light membrane deck
//     at 15.6 (LiDAR 16.4 incl. units); the skirt runs round the NW block (darker deck), along the west edges at x 66 / x 79
//     sloping onto the low west lobby roof, round the south side and the SE block; open (no slope) against the fly tower
//     and the NE block. Fly tower x 83..97.4, z 198.8..234.4, 23 m, white roof with 5 skylights. North wing 8.4 m, connector
//     5 m, raised auditorium box (x 99.5..128.5, z 260..268.5) to 20.5. NE block: two hipped tile wings (hips north, eave
//     12.7, pitch 0.39) and a tile ring round a dark deck, flat 11 m link between the wings.
//   west lobby (Memorial Mall side, the main entrance): brick to 8.4, heavy limestone coping to 9.1; three tall limestone
//     portals (centres z 243.9 / 250.6 / 257.3, pitch 6.7): 5.4 m surrounds, deep splayed jambs, 3.7 m glazing set 0.6 m
//     back (4 doors, silver grille band, 4 x 2 lights); 6-riser granite stair with tube rails; small stone-framed windows,
//     long limestone planter, relief panel, full-height limestone SW corner pilaster, brick plaza, Purdue lantern.
//   NW block west face: stone base, two blue doors on a raised terrace reached by side stairs, banded stone panel,
//     string course, belt 8.8..9.45, five square windows, limestone frieze 11.9..12.6.
//   south faces: 4-light groups in limestone surrounds under the frieze (7 m pitch) over lower 3-light windows; SW bump:
//     three 2-light windows + a tall 3-light group. East / NE faces: tall 4-light groups in stone surrounds, belt course,
//     3-light upper groups (dogwood-wing.jpg); east entrance (position from the ortho, detail guessed).
// LOD: near (<= FAR m from C) full detail; far = canvas-atlas facades + flat-tile roofs (< 5k tris). Ground + trees always.
import { Color, Group } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { fillPoly, std, tex } from './lib/common.js';
import { Kit, T, pbr, flat, glassMat, parallaxGlass, lodRoot, cv, ctex, hasDOM, wallEdges } from './lib/g3-southwest-kit.js';
import { handrail, lathe } from './lib/alt-academic-core-classical.js';
import { tileBandRect, capRoll, spanishTileTexture } from './lib/alt-academic-core-tile.js';
import { ringSkirt, tileRegion } from './lib/alt-academic-core-stewart-roof.js';
import { liftMaterial, liftLeaves } from './lib/alt-academic-core-leaflift.js';

const ID = 'stewart';
const OSM = 'way/117146484';
const FAR = 250, C = [117, 245];
const Y0 = -0.8; // walls start below grade (terrain min -1.15 vs footprint base ~-0.9)

// ---- plan ----
const FP = [[47.6, 203.8], [83, 203.8], [83, 198.8], [97.4, 198.8], [97.4, 203.8], [107.4, 203.8], [107.4, 220.5], [129.2, 220.5], [129.2, 226.6], [134.85, 226.6], [134.85, 209.8], [148.6, 209.8], [148.6, 211.3], [159.1, 211.3], [159.1, 209.8], [172.85, 209.8], [172.85, 231.8], [171.25, 231.8], [171.25, 243.9], [173.3, 243.9], [173.3, 260.6], [182, 260.6], [182, 287.4], [162, 287.4], [162, 290.8], [146.6, 290.8], [146.6, 287.5], [93.2, 287.5], [93.2, 291.1], [79, 291.1], [79, 289.6], [51, 289.6], [51, 234.4], [47.6, 234.4]];
// FP edge index -> facade kind
const KIND = ['nwN', 'tw', 'tw', 'tw', 'nwg', 'nwg', 'con', 'con', 'plain', 'ne', 'ne', 'linkR', 'link', 'linkR', 'ne', 'ne', 'neP', 'ne', 'neP', 'ne', 'ne', 'east', 'south', 'plain', 'south', 'plain', 'south', 'plain', 'bump', 'plain', 'lobS', 'lobW', 'plain', 'nwW'];
// main-block skirt outline (eave 12.6) and its open (unsloped) edges: tower west + south, NE block west, north, stub
const U = [[47.6, 203.8], [83, 203.8], [83, 234.4], [97.4, 234.4], [107.4, 234.4], [107.4, 226.6], [134.9, 226.6], [134.9, 258.4], [173.3, 258.4], [173.3, 260.6], [182, 260.6], [182, 287.4], [162, 287.4], [162, 290.8], [146.6, 290.8], [146.6, 287.5], [93.2, 287.5], [93.2, 291.1], [79, 291.1], [79, 268], [66, 268], [66, 234.4], [47.6, 234.4]];
const U_OPEN = new Set([1, 2, 6, 7, 8]);
const EAVE = 12.6, RS = 0.625, RR = 4.8, OH = 0.45, DECK = EAVE + RS * RR; // deck 15.6
const NE_E = 12.7, NE_S = 0.39, WINGS = [[134.85, 148.6], [159.1, 172.85]], WZ0 = 209.8, WZ1 = 234;
const RINGB = [134.9, 234, 173.3, 258.4];
const LOBBY = [[51, 234.4], [66, 234.4], [66, 268], [79, 268], [79, 289.6], [51, 289.6]];
const LOB_T = 8.95, LOB_C = 9.55, LOB_ROOF = 9.4; // brick top, coping top, roof deck (Street View: portal h/w 1.35, coping 0.6)
const PT = 8.2, PO = 2.2, PB = 0.45, PG = 1.7; // portal surround top, opening half-width, band width, glazing half-width
const TWR = [83, 198.8, 97.4, 234.4], TWR_T = 22.95;
const NWG = [97.4, 203.8, 107.4, 234.4], CON = [107.4, 220.5, 129.2, 226.6], LINK = [148.6, 211.3, 159.1, 234];
const AUD = [99.5, 260, 128.5, 268.5], AUD_T = 20.2;
// west lobby portals + stair
const PORT = [243.9, 250.6, 257.3];
const ST = { x0: 47.9, x1: 50.0, z0: 240.5, z1: 260.7, n: 6, h: 0.15, t: 0.35 }; // landing 0.9
// NW terrace (west face) + side stairs
const TER = { x0: 45.6, x1: 47.6, z0: 211, z1: 227.8, h: 0.72, n: 5, rh: 0.144, t: 0.35 };
const SITE = [[40, 193], [188, 193], [188, 292], [40, 292]];
// east entrance landing (x 182..ELX, z ELZ0..ELZ1, height EL) with 3 risers down to the east plaza
const EL = 0.6, ELX = 184.4, ELZ0 = 270.6, ELZ1 = 277.4, ELN = 3, ELT = 0.35;

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const bays = (L, p, m) => { const n = Math.max(1, Math.floor((L - 2 * m) / p + 1e-6) + 1); return Array.from({ length: n }, (_, k) => L / 2 + (k - (n - 1) / 2) * p); };
const rep = (m, sx, sy = sx) => { for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].repeat.set(sx, sy); return m; };

// oriented facade record: a->b runs so that Kit.wall's outward normal (-tz, tx) equals nrm
function mkFace(a, b, nrm, kind, extra = {}) {
  let A = a, B = b; const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
  if (-tz * nrm[0] + tx * nrm[1] < 0) { A = b; B = a; tx = -tx; tz = -tz; }
  const fz = Math.abs(nrm[1]) > 0.5, ax = fz ? 0 : 1, n = Math.sign(fz ? nrm[1] : nrm[0]), t = fz ? tx : tz;
  return { a: A, b: B, L, fz, ax, plane: fz ? A[1] : A[0], n, t, nrm: fz ? [0, n] : [n, 0], uOf: (c) => (c - A[ax]) * t, aOf: (u) => A[ax] + u * t, lo: Math.min(A[ax], B[ax]), hi: Math.max(A[ax], B[ax]), kind, ...extra };
}

// ---- canvas textures ----
const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function grilleTexture() {
  if (!hasDOM) return null;
  const c = cv(256, 64), g = c.getContext('2d');
  g.fillStyle = '#2e3438'; g.fillRect(0, 0, 256, 64);
  for (let x = 2; x < 256; x += 10) { const gr = g.createLinearGradient(x, 0, x + 6, 0); gr.addColorStop(0, '#9ea3a6'); gr.addColorStop(0.5, '#eef0f0'); gr.addColorStop(1, '#8c9194'); g.fillStyle = gr; g.fillRect(x, 4, 6, 56); }
  g.fillStyle = '#d6d9da'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 59, 256, 5);
  return ctex(c);
}
function graniteTexture() {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d'), r = rnd(91);
  g.fillStyle = '#8e8e8b'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7000; i++) { const v = r(); g.fillStyle = v < 0.45 ? `rgba(40,40,42,${0.3 + r() * 0.5})` : v < 0.8 ? `rgba(200,200,196,${0.3 + r() * 0.5})` : `rgba(120,108,104,0.6)`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
  return ctex(c);
}
function reliefTexture() {
  if (!hasDOM) return null;
  const c = cv(256, 320), g = c.getContext('2d'), r = rnd(17);
  g.fillStyle = '#d3ccbc'; g.fillRect(0, 0, 256, 320);
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.strokeRect(6, 6, 244, 308);
  // carved figures: soft shaded ovals and limbs (light from the upper left)
  for (const [x, y, rx, ry] of [[80, 70, 22, 26], [170, 90, 20, 24], [70, 180, 40, 70], [170, 200, 36, 74], [128, 280, 90, 18]]) {
    g.fillStyle = 'rgba(255,255,250,0.45)'; g.beginPath(); g.ellipse(x - 3, y - 3, rx, ry, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(90,80,64,0.35)'; g.beginPath(); g.ellipse(x + 4, y + 4, rx, ry, 0, 0, 7); g.fill();
    g.fillStyle = '#d6cfbf'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(80,70,56,${0.2 + r() * 0.2})`; g.beginPath(); const x = 40 + r() * 176, y = 40 + r() * 240; g.moveTo(x, y); g.quadraticCurveTo(x + r() * 40 - 20, y + 30, x + r() * 60 - 30, y + 60); g.stroke(); }
  return ctex(c);
}
function bannerTexture() {
  if (!hasDOM) return null;
  const c = cv(128, 512), g = c.getContext('2d');
  g.fillStyle = '#17171a'; g.fillRect(0, 0, 128, 512);
  g.fillStyle = '#c9a04a'; g.fillRect(0, 420, 128, 92); g.fillRect(10, 40, 108, 4);
  g.fillStyle = '#e8e2d0'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center';
  g.save(); g.translate(64, 230); g.rotate(-Math.PI / 2); g.fillText('STEWART', 0, -8); g.font = 'bold 22px sans-serif'; g.fillStyle = '#c9a04a'; g.fillText('PURDUE EVENTS', 0, 24); g.restore();
  g.fillStyle = '#17171a'; g.font = 'bold 18px sans-serif'; g.fillText('PURDUE', 64, 472);
  return ctex(c);
}
function flowerTexture() {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d'), r = rnd(5);
  g.fillStyle = '#34502a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = `hsl(${95 + r() * 30},${35 + r() * 20}%,${18 + r() * 14}%)`; g.beginPath(); g.arc(r() * 256, r() * 256, 3 + r() * 5, 0, 7); g.fill(); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = `hsl(50,${10 + r() * 30}%,${82 + r() * 15}%)`; g.beginPath(); g.arc(r() * 256, r() * 256, 1.5 + r() * 2.2, 0, 7); g.fill(); }
  return ctex(c);
}
// far LOD facade atlas: 8 strips x 128 px, each one bay wide (u repeats) and one wall height tall (v inside the strip)
const STRIPS = [
  { bay: 7, ya: Y0, yb: 12.6 },    // 0 south: 4-light upper group + lower window
  { bay: 6.5, ya: Y0, yb: 12.7 },  // 1 east / NE: tall 4-light group, belt, 3-light upper group
  { bay: 30.6, ya: Y0, yb: 12.6 }, // 2 NW block: whole west elevation
  { bay: 6.7, ya: Y0, yb: 9.55 },   // 3 west lobby portal bay (with stair)
  { bay: 10, ya: Y0, yb: 9.55 },    // 4 lobby blank brick + coping
  { bay: 14.4, ya: Y0, yb: 22.95 },// 5 fly tower
  { bay: 3, ya: Y0, yb: 8.7 },     // 6 north wing / connector offices
  { bay: 10, ya: Y0, yb: 12.7 },   // 7 plain brick + frieze
];
const SPX = 256, SPY = 128, PADP = 4;
const vOf = (k, y) => { const s = STRIPS[k], f = Math.min(1, Math.max(0, (y - s.ya) / (s.yb - s.ya))); return 1 - (k * SPY + PADP + (1 - f) * (SPY - 2 * PADP)) / (SPY * STRIPS.length); };
function farAtlas() {
  if (!hasDOM) return null;
  const c = cv(SPX, SPY * STRIPS.length), g = c.getContext('2d');
  const BRK = '#7a4537', LIME = '#d6cebd', GL = '#2c3640', GLL = '#4d5d69', FR = '#c6c9cb';
  STRIPS.forEach((s, k) => {
    const X = (m) => (m / s.bay) * SPX, Y = (y) => k * SPY + PADP + (1 - (y - s.ya) / (s.yb - s.ya)) * (SPY - 2 * PADP);
    const R = (x0, y0, x1, y1, col) => { g.fillStyle = col; g.fillRect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1)); };
    g.fillStyle = BRK; g.fillRect(0, k * SPY, SPX, SPY);
    const top = s.yb + 0.4, bot = s.ya - 0.4, B = s.bay, m = B / 2;
    if (k !== 3 && k !== 4) R(0, bot, B, 0.6, LIME);
    if (k === 0) {
      R(0, 11.9, B, top, LIME);
      R(m - 2.425, 9.5, m + 2.425, 11.9, LIME);
      for (let i = 0; i < 4; i++) { const x0 = m - 1.975 + i * 1.05; R(x0, 9.95, x0 + 0.8, 11.45, GL); }
      R(m - 1.45, 1.05, m + 1.45, 1.2, LIME); R(m - 1.3, 1.2, m + 1.3, 3.4, GL);
      R(m - 0.47, 1.2, m - 0.4, 3.4, FR); R(m + 0.4, 1.2, m + 0.47, 3.4, FR);
    } else if (k === 1) {
      R(0, 8.0, B, 8.5, LIME); R(0, 12.0, B, top, LIME);
      R(m - 2.09, 0.52, m + 2.09, 7.58, LIME);
      for (let i = 0; i < 4; i++) { const x0 = m - 1.71 + i * 0.9; R(x0, 0.9, x0 + 0.72, 3.7, GL); R(x0, 4.4, x0 + 0.72, 7.2, GL); }
      R(m - 1.71, 3.88, m + 1.71, 4.22, BRK);
      R(m - 1.4, 8.55, m + 1.4, 11.35, LIME);
      for (let i = 0; i < 3; i++) { const x0 = m - 1.05 + i * 0.75; R(x0, 8.9, x0 + 0.6, 11.0, GL); }
    } else if (k === 2) {
      R(0, 3.5, B, 3.8, LIME); R(0, 8.8, B, 9.45, LIME); R(0, 11.9, B, top, LIME);
      R(7.2, bot, 24.0, 0.72, '#a9a59c');
      R(11.2, 0.72, 19.8, 3.8, '#c9c1ae'); for (const y of [1.55, 2.3, 3.05]) R(11.2, y, 19.8, y + 0.1, '#e4ddcd');
      for (const [u0, u1] of [[7.4, 9.6], [21.6, 24.0]]) { R(u0 - 0.25, 0.72, u1 + 0.25, 3.35, LIME); R(u0, 0.72, u1, 3.1, '#2c3c58'); }
      for (const u of [11.5, 14.1, 16.6, 19.1, 21.7]) { R(u - 0.775, 9.85, u + 0.775, 11.4, LIME); R(u - 0.625, 10, u + 0.625, 11.25, GL); }
    } else if (k === 3) {
      R(0, LOB_T, B, top, LIME);
      R(0, bot, B, 0.9, '#8f8f8c'); for (let i = 1; i < 6; i++) R(0, i * 0.15 - 0.02, B, i * 0.15, '#6c6c6a');
      R(m - PO - PB, 0.9, m + PO + PB, PT, LIME); R(m - PO, 0.9, m + PO, 7.75, '#e6e0d3');
      R(m - PG, 0.9, m + PG, 3.1, '#3a4550'); R(m - PG, 3.1, m + PG, 3.7, '#c7cacb'); R(m - PG, 3.7, m + PG, 7.45, GLL);
      for (let i = 0; i <= 4; i++) R(m - PG + i * (PG / 2) - 0.05, 0.9, m - PG + i * (PG / 2) + 0.05, 7.45, FR);
      R(m - PG, 5.53, m + PG, 5.63, FR); R(m - PG, 7.45, m + PG, 7.55, FR);
    } else if (k === 4) {
      R(0, LOB_T, B, top, LIME);
    } else if (k === 5) {
      R(0, 22.2, B, top, LIME);
    } else if (k === 6) {
      R(0, 8.4, B, top, LIME);
      for (const [v0, v1] of [[1.1, 3.1], [5.0, 7.3]]) { R(m - 0.75, v0 - 0.1, m + 0.75, v0, LIME); R(m - 0.65, v0, m + 0.65, v1, GL); }
    } else if (k === 7) {
      R(0, 11.9, B, top, LIME);
    }
  });
  return ctex(c);
}

export async function build(G, zone) {
  const TR = G?.terrain;
  const baseY = TR?.footprintBaseY ? TR.footprintBaseY(FP) : 0;
  if (TR?.flattenPoly) TR.flattenPoly(SITE, baseY, 3);

  // ================= materials =================
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const limePT = T('hifi/academic-core/limep-col.jpg'); limePT.repeat.set(1 / 2.5, 1 / 2.5);
  const pavT = tex('hifi/engineering-fountain/pavers.jpg'), pavN = tex('hifi/engineering-fountain/pavers-n.jpg', { srgb: false });
  pavT.repeat.set(1 / 1.1, 1 / 1.1); pavN.repeat.set(1 / 1.1, 1 / 1.1);
  const concT = tex('hifi/stewart/conc.jpg'); concT.repeat.set(1 / 3, 1 / 3);
  const hedgeT = tex('walk/grass-albedo.jpg'); hedgeT.repeat.set(1.1, 1.1);
  const grT = graniteTexture(); if (grT) grT.repeat.set(1 / 1.2, 1 / 1.2);
  const flT = flowerTexture(); if (flT) flT.repeat.set(0.7, 0.7);
  const atlas = farAtlas();
  const M = {
    brick: liftMaterial(rep(pbr('hifi/academic-core/brick', { ns: 0.9, color: 0xc49a8a }), 1 / 1.3), { gain: 1.8, through: 0 }),
    brickF: flat(0x94553f, { roughness: 0.95 }),
    lime: liftMaterial(rep(pbr('hifi/academic-core/lime', { noRough: true, roughness: 0.82, ns: 0.6 }), 1 / 3), { gain: 1.5, through: 0 }),
    limeP: liftMaterial(std({ map: limePT, roughness: 0.85, color: 0xf0ebe0 }), { gain: 1.5, through: 0 }),
    soffit: flat(0xcfc8b8, { roughness: 0.9 }),
    tileB: std({ map: spanishTileTexture({ seed: 58 }), color: 0xe6cfc6, roughness: 0.72, name: 'tile' }),
    tileF: flat(0xa5502f, { roughness: 0.85 }),
    deckL: flat(0xb5b3ad, { roughness: 0.95 }),
    deckD: flat(0x575550, { roughness: 0.95 }),
    towerW: flat(0xe3e1db, { roughness: 0.9 }),
    sky: glassMat({ color: 0x9fb2bb, roughness: 0.2, metalness: 0.4 }),
    metal: flat(0x8d9091, { roughness: 0.55, metalness: 0.3 }),
    glass: parallaxGlass({ color: 0x7d8c96, room: [3.0, 3.2, 5.0], lit: 0.45, blinds: 0.6, fresnel: 1.2, seed: 58, name: 'stew_glass' }),
    glassL: parallaxGlass({ color: 0x6d808e, room: [6.0, 7.0, 12.0], lit: 0.25, strength: 0.45, blinds: 0, fresnel: 1.9, seed: 59, name: 'stew_lobby' }),
    frame: flat(0xc9ccce, { roughness: 0.35, metalness: 0.6 }),
    door: flat(0x66748e, { roughness: 0.5, metalness: 0.2 }),
    grille: std({ map: grilleTexture(), roughness: 0.4, metalness: 0.4 }),
    granite: liftMaterial(std({ map: grT, roughness: 0.6, color: 0xd8d8d6 }), { gain: 1.8, through: 0 }),
    rail: flat(0xdfe1e2, { roughness: 0.25, metalness: 0.8 }),
    relief: std({ map: reliefTexture(), roughness: 0.85, ...POFF }),
    banner: std({ map: bannerTexture(), roughness: 0.8, side: 2, ...POFF }),
    lamp: flat(0x1c1c1c, { roughness: 0.5, metalness: 0.4 }),
    lampG: std({ color: 0xfff4dc, emissive: new Color(0x6a5e44), roughness: 0.3 }),
    flowers: std({ map: flT, roughness: 0.95 }),
    hedge: std({ map: hedgeT, color: 0x9fb060, roughness: 1 }),
    mulch: std({ color: 0x3f2c20, roughness: 1, ...POFF }),
    pav: std({ map: pavT, normalMap: pavN, roughness: 0.92, color: 0xc99a86, ...POFF }),
    conc: std({ map: concT, roughness: 0.95, color: 0xd9d6cf, ...POFF }),
    concB: std({ map: concT, roughness: 0.95, color: 0xc8c4bc }),
    far: std({ map: atlas, roughness: 0.95 }),
  };
  const K = new Kit(M), F = new Kit(M), GK = new Kit(M);
  const solids = [];
  const W = (pts) => pts; // world frame = local

  // ================= face helpers =================
  const fpt = (fc, a, y, d) => { const p = fc.plane + fc.n * d; return fc.fz ? [a, y, p] : [p, y, a]; };
  const faceBox = (Kt, fc, mat, a0, a1, y0, y1, d0, d1, o = {}) => {
    const p0 = fc.plane + fc.n * d0, p1 = fc.plane + fc.n * d1, lo = Math.min(p0, p1), hi = Math.max(p0, p1);
    if (fc.fz) Kt.box(mat, Math.min(a0, a1), y0, lo, Math.max(a0, a1), y1, hi, o); else Kt.box(mat, lo, y0, Math.min(a0, a1), hi, y1, Math.max(a0, a1), o);
  };
  // quad in the face plane offset d (outward +), facing out; uv 'unit' (0..1) or metres
  const fq = (Kt, fc, mat, a0, a1, y0, y1, d = 0, unit = true) => {
    const A = Math.min(a0, a1), Bb = Math.max(a0, a1), nat = fc.fz ? fc.n > 0 : fc.n < 0, [s0, s1] = nat ? [A, Bb] : [Bb, A], L = Bb - A;
    Kt.b(mat).q(fpt(fc, s0, y0, d), fpt(fc, s1, y0, d), fpt(fc, s1, y1, d), fpt(fc, s0, y1, d), 1, 1, unit ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, y0], [L, y0], [L, y1], [0, y1]]);
  };
  const opA = (fc, a0, a1, v0, v1, o = {}) => { const u0 = fc.uOf(a0), u1 = fc.uOf(a1); return { u0: Math.min(u0, u1), u1: Math.max(u0, u1), v0, v1, depth: 0.22, glass: 'glass', frame: 'frame', fw: 0.06, recessMat: 'limeP', ...o }; };
  const frameAround = (fc, a0, a1, y0, y1, bw, out, sill = true, mat = 'limeP') => {
    const A = Math.min(a0, a1), Bb = Math.max(a0, a1), yb = sill ? y0 - bw : y0;
    faceBox(K, fc, mat, A - bw, A, yb, y1 + bw, 0, out);
    faceBox(K, fc, mat, Bb, Bb + bw, yb, y1 + bw, 0, out);
    faceBox(K, fc, mat, A, Bb, y1, y1 + bw, 0, out);
    if (sill) faceBox(K, fc, mat, A - bw - 0.04, Bb + bw + 0.04, y0 - bw, y0, 0, out + 0.03);
  };
  const bands = (fc, list) => { for (const [mat, y0, y1, out] of list) faceBox(K, fc, mat, fc.lo - out, fc.hi + out, y0, y1, 0, out); };
  const BASE = ['lime', Y0, 0.6, 0.04];
  const UB = [BASE, ['lime', 11.9, EAVE, 0.06]];
  const NWB = [...UB, ['limeP', 8.8, 9.45, 0.08]];
  const NEB = [BASE, ['limeP', 8.0, 8.5, 0.06], ['lime', 12.0, NE_E, 0.06]];
  // window groups
  const S_UP = { w: 4.45, fw: 0.25, mull: [1.175, 2.225, 3.275].map((x) => x / 4.45) };
  const NE_LO = { w: 3.78, fw: 0.18, mull: [0, 1, 2].map((k) => (0.99 + 0.9 * k) / 3.78) };
  const NE_UP = { w: 2.4, fw: 0.15, mull: [0, 1].map((k) => (0.825 + 0.75 * k) / 2.4) };
  const southUpper = (fc, ops, a) => {
    ops.push(opA(fc, a - S_UP.w / 2, a + S_UP.w / 2, 9.7, 11.7, { frame: 'limeP', fw: S_UP.fw, mull: S_UP.mull, depth: 0.2 }));
    frameAround(fc, a - S_UP.w / 2, a + S_UP.w / 2, 9.7, 11.7, 0.2, 0.06);
  };
  const neBay = (fc, ops, a, { lower = true, upper = true } = {}) => {
    if (lower) {
      for (const [v0, v1] of [[0.72, 3.88], [4.22, 7.38]]) ops.push(opA(fc, a - NE_LO.w / 2, a + NE_LO.w / 2, v0, v1, { frame: 'limeP', fw: NE_LO.fw, mull: NE_LO.mull, depth: 0.2 }));
      frameAround(fc, a - NE_LO.w / 2, a + NE_LO.w / 2, 0.72, 7.38, 0.2, 0.06);
    }
    if (upper) {
      ops.push(opA(fc, a - NE_UP.w / 2, a + NE_UP.w / 2, 8.75, 11.15, { frame: 'limeP', fw: NE_UP.fw, mull: NE_UP.mull, depth: 0.2 }));
      frameAround(fc, a - NE_UP.w / 2, a + NE_UP.w / 2, 8.75, 11.15, 0.2, 0.06);
    }
  };
  const smallWin = (fc, ops, a, w, v0, v1, bw = 0.15) => {
    ops.push(opA(fc, a - w / 2, a + w / 2, v0, v1, { mull: [0.5], depth: 0.18 }));
    frameAround(fc, a - w / 2, a + w / 2, v0, v1, bw, 0.05);
  };
  // glazing panel at depth d (negative = inside the face) with frame bars: cols/rows fractions
  const glaze = (fc, a0, a1, y0, y1, d, { mat = 'glassL', cols = [], rows = [], fw = 0.07, frame = 'frame', edge = true } = {}) => {
    fq(K, fc, mat, a0, a1, y0, y1, d);
    const bar = (b0, b1, c0, c1) => faceBox(K, fc, frame, b0, b1, c0, c1, d, d + 0.06, { skip: ['bottom'] });
    if (edge) { bar(a0, a0 + fw, y0, y1); bar(a1 - fw, a1, y0, y1); bar(a0, a1, y0, y0 + fw); bar(a0, a1, y1 - fw, y1); }
    for (const f of cols) { const a = a0 + (a1 - a0) * f; bar(a - fw / 2, a + fw / 2, y0, y1); }
    for (const f of rows) { const y = y0 + (y1 - y0) * f; bar(a0, a1, y - fw / 2, y + fw / 2); }
  };

  // ================= facades =================
  const faces = wallEdges(FP).map((e) => mkFace(e.a, e.b, e.n, KIND[e.i], { i: e.i }));
  const fcOf = (i) => faces.find((f) => f.i === i);
  for (const fc of faces) {
    const ops = [], k = fc.kind;
    let y1 = EAVE, bl = UB, mat = 'brick';
    if (k === 'south') {
      for (const u of bays(fc.L, 7, 3)) {
        const a = fc.aOf(u);
        southUpper(fc, ops, a);
        ops.push(opA(fc, a - 1.3, a + 1.3, 1.2, 3.4, { mull: [1 / 3, 2 / 3], recessMat: 'brick', sill: { mat: 'limeP', h: 0.12, out: 0.06, ext: 0.1 } }));
      }
    } else if (k === 'bump') {
      for (const x of [84, 86, 88]) smallWin(fc, ops, x, 1.2, 10.0, 11.4);
      ops.push(opA(fc, 84.3, 87.7, 1.6, 7.6, { frame: 'limeP', fw: 0.28, mull: [1 / 3, 2 / 3], tran: [0.68], depth: 0.25 }));
      frameAround(fc, 84.3, 87.7, 1.6, 7.6, 0.3, 0.07);
    } else if (k === 'nwW') {
      bl = NWB;
      for (const [u0, u1] of [[7.4, 9.6], [21.6, 24.0]]) {
        ops.push(opA(fc, fc.aOf(u0), fc.aOf(u1), TER.h, 3.1, { glass: 'door', frame: 'frame', fw: 0.05, mull: [0.5], depth: 0.25, noSillFace: true }));
        frameAround(fc, fc.aOf(u0), fc.aOf(u1), TER.h, 3.1, 0.25, 0.06, false);
      }
      for (const u of [11.5, 14.1, 16.6, 19.1, 21.7]) smallWin(fc, ops, fc.aOf(u), 1.25, 10.0, 11.25);
      faceBox(K, fc, 'lime', fc.aOf(11.2), fc.aOf(19.8), TER.h, 3.8, 0, 0.03);
      for (const y of [1.55, 2.3, 3.05]) faceBox(K, fc, 'limeP', fc.aOf(11.2), fc.aOf(19.8), y, y + 0.1, 0, 0.07);
    } else if (k === 'nwN') {
      bl = NWB;
      for (const kx of [-2, -1, 0, 1, 2]) smallWin(fc, ops, 65.3 + kx * 2.55, 1.25, 10.0, 11.25);
      ops.push(opA(fc, 56.2, 58.0, 0, 2.6, { glass: 'door', frame: 'frame', fw: 0.05, mull: [0.5], depth: 0.2, noSillFace: true }));
      frameAround(fc, 56.2, 58.0, 0, 2.6, 0.2, 0.05, false);
    } else if (k === 'ne' || k === 'neP' || k === 'east') {
      y1 = NE_E; bl = NEB;
      if (k === 'ne') for (const u of bays(fc.L, 6.5, 2.2)) neBay(fc, ops, fc.aOf(u));
      if (k === 'east') {
        for (const z of [267.5, 280.5]) neBay(fc, ops, z);
        neBay(fc, ops, 274, { lower: false });
        // east entrance (dogwood-wing.jpg motif): deep stone surround, 4 doors, grille band, 4 tall lights, on a raised landing
        ops.push(opA(fc, 272.2, 275.8, EL, 7.55, { glass: null, frame: null, depth: 0.4, noSillFace: true }));
        frameAround(fc, 272.2, 275.8, EL, 7.55, 0.35, 0.08, false);
        glaze(fc, 272.2, 275.8, EL, 3.0, -0.4, { mat: 'glassL', cols: [0.25, 0.5, 0.75] });
        fq(K, fc, 'grille', 272.2, 275.8, 3.0, 3.8, -0.38);
        glaze(fc, 272.2, 275.8, 3.8, 7.55, -0.4, { mat: 'glassL', cols: [0.25, 0.5, 0.75] });
      }
    } else if (k === 'link' || k === 'linkR') {
      y1 = 11.0; bl = [BASE, ['limeP', 8.0, 8.5, 0.06], ['lime', 11.0, 11.4, 0.08]];
      if (k === 'link') neBay(fc, ops, (fc.lo + fc.hi) / 2, { upper: false });
    } else if (k === 'tw') {
      y1 = TWR_T - 0.75; bl = [BASE];
      if (fc.i === 2) {
        ops.push(opA(fc, 86, 89.6, 0, 4.2, { glass: 'door', frame: 'frame', fw: 0.06, tran: [0.25, 0.5, 0.75], depth: 0.25, noSillFace: true }));
        frameAround(fc, 86, 89.6, 0, 4.2, 0.3, 0.06, false);
      }
    } else if (k === 'nwg') {
      y1 = 8.4; bl = [BASE, ['limeP', 8.4, 8.7, 0.08]];
      for (const u of bays(fc.L, 3, 1.2)) for (const [v0, v1] of [[1.1, 3.1], [5.0, 7.3]]) ops.push(opA(fc, fc.aOf(u) - 0.65, fc.aOf(u) + 0.65, v0, v1, { recessMat: 'brick', sill: { mat: 'limeP', h: 0.1, out: 0.05 } }));
    } else if (k === 'con') {
      y1 = 5.0; bl = [BASE, ['limeP', 5.0, 5.3, 0.08]];
      for (const u of bays(fc.L, 3, 1.2)) ops.push(opA(fc, fc.aOf(u) - 0.8, fc.aOf(u) + 0.8, 1.0, 3.2, { mull: [0.5], recessMat: 'brick', sill: { mat: 'limeP', h: 0.1, out: 0.05 } }));
    } else if (k === 'lobS') {
      y1 = LOB_T; bl = [];
      for (const x of [58.4, 72.9]) faceBox(K, fc, 'lime', x - 0.35, x + 0.35, Y0, LOB_T, 0, 0.08);
      faceBox(K, fc, 'lime', 78.3, 79, Y0, LOB_T, 0, 0.08);
      ops.push(opA(fc, 53, 55, 0, 2.6, { glass: 'door', frame: 'frame', fw: 0.05, depth: 0.15, noSillFace: true, recessMat: 'brick' }));
    } else if (k === 'lobW') {
      y1 = LOB_T; bl = [];
      for (const zc of PORT) ops.push(opA(fc, zc - PO, zc + PO, 0.9, 7.75, { glass: null, frame: null, depth: 0 }));
      for (const z of [236.0, 237.6]) smallWin(fc, ops, z, 0.9, 1.5, 2.9);
      for (const z of [263.0, 265.2, 267.4, 272.5, 274.7, 276.9]) smallWin(fc, ops, z, 0.85, 1.2, 2.6);
    }
    K.wall(fc.a, fc.b, { y0: Y0, y1, ops, mat, su: 1, sv: 1, normal: fc.nrm });
    bands(fc, bl);
  }

  // ---- upper walls rising from the lower roofs (no footprint edge) ----
  const UW = [
    mkFace([97.4, 234.4], [107.4, 234.4], [0, -1], 'plainU', { y0: 8.4 }),
    mkFace([107.4, 234.4], [107.4, 226.6], [-1, 0], 'plainU', { y0: 8.4 }),
    mkFace([107.4, 226.6], [129.2, 226.6], [0, -1], 'southU', { y0: 5.0 }),
    mkFace([51, 234.4], [66, 234.4], [0, 1], 'plainU', { y0: LOB_ROOF - 0.15 }),
    mkFace([66, 234.4], [66, 268], [-1, 0], 'plainU', { y0: LOB_ROOF - 0.15 }),
    mkFace([66, 268], [79, 268], [0, 1], 'plainU', { y0: LOB_ROOF - 0.15 }),
    mkFace([79, 268], [79, 289.6], [-1, 0], 'plainU', { y0: LOB_ROOF - 0.15 }),
    mkFace([83, 203.8], [83, 234.4], [-1, 0], 'twU', { y0: DECK - 0.6 }),
    mkFace([83, 234.4], [97.4, 234.4], [0, 1], 'twU', { y0: DECK - 0.6 }),
    mkFace([97.4, 203.8], [97.4, 234.4], [1, 0], 'twU', { y0: 8.0 }),
  ];
  for (const fc of UW) {
    const ops = [];
    if (fc.kind === 'southU') for (const u of bays(fc.L, 7, 3)) southUpper(fc, ops, fc.aOf(u));
    const y1 = fc.kind === 'twU' ? TWR_T - 0.75 : EAVE;
    K.wall(fc.a, fc.b, { y0: fc.y0, y1, ops, mat: 'brick', su: 1, sv: 1, normal: fc.nrm });
    if (fc.kind !== 'twU') bands(fc, [['lime', 11.9, EAVE, 0.06]]);
  }

  // ---- fly tower top: limestone coping, white roof, skylights ----
  const twr = rect(TWR[0], TWR[1], TWR[2], TWR[3]);
  K.band('limeP', twr, TWR_T - 0.75, TWR_T - 0.2, 0.1);
  K.band('limeP', twr, TWR_T - 0.2, TWR_T, 0.17);
  fillPoly(K.b('towerW'), twr, TWR_T, 0.5);
  for (let k = 0; k < 5; k++) { const z0 = 211 + k * 2.45; K.box('sky', 89.3, TWR_T, z0, 93.5, TWR_T + 0.35, z0 + 1.9, { skip: ['bottom'] }); }
  K.box('metal', 85.0, TWR_T, 226.5, 86.6, TWR_T + 0.9, 228.5, { skip: ['bottom'] });

  // ---- low roofs ----
  const lowRoofs = (Kt) => {
    fillPoly(Kt.b('deckD'), LOBBY, LOB_ROOF, 0.5);
    fillPoly(Kt.b('deckD'), rect(NWG[0], NWG[1], NWG[2], NWG[3]), 8.62, 0.5);
    fillPoly(Kt.b('deckD'), rect(CON[0], CON[1], CON[2], CON[3]), 5.22, 0.5);
    fillPoly(Kt.b('deckD'), rect(LINK[0], LINK[1], LINK[2], LINK[3]), 11.3, 0.5);
  };
  lowRoofs(K);
  // lobby coping: tall limestone fascia with a drip lip (photo west-portals-front)
  for (const i of [31, 30]) {
    const fc = fcOf(i);
    faceBox(K, fc, 'limeP', fc.lo - 0.12, fc.hi + 0.12, LOB_T, LOB_C, -0.45, 0.12);
    faceBox(K, fc, 'limeP', fc.lo - 0.18, fc.hi + 0.18, LOB_T, LOB_T + 0.12, 0.0, 0.18);
  }
  // mushroom vents on the lobby roof
  for (const [x, z] of [[55, 240], [55, 252], [55, 264], [60, 276], [60, 285], [70, 274], [70, 284], [61, 246]]) {
    K.cyl('metal', x, z, 0.12, LOB_ROOF, LOB_ROOF + 0.5, 8, { caps: false });
    K.cyl('metal', x, z, 0.32, LOB_ROOF + 0.5, LOB_ROOF + 0.7, 8);
  }
  // auditorium box above the deck
  {
    const ring = rect(AUD[0], AUD[1], AUD[2], AUD[3]);
    for (const e of wallEdges(ring)) { const fc = mkFace(e.a, e.b, e.n, 'aud'); K.wall(fc.a, fc.b, { y0: DECK - 0.3, y1: AUD_T, mat: 'brick', su: 1, sv: 1, normal: fc.nrm }); }
    K.band('limeP', ring, AUD_T, AUD_T + 0.3, 0.08);
    fillPoly(K.b('deckD'), ring, AUD_T + 0.28, 0.5);
    K.box('metal', 110, AUD_T + 0.28, 262, 113, AUD_T + 1.3, 265, { skip: ['bottom'] });
  }

  // ================= roofs (shared near / far) =================
  const roofs = (Kt, mat, barrel, near) => {
    const B = Kt.b(mat), rolls = [];
    const sk = ringSkirt(B, U, { e: EAVE, s: RS, R: RR, oh: OH, open: U_OPEN, barrel, roll: 0.12, soffit: near ? Kt.b('soffit') : null, fascia: near ? Kt.b('limeP') : null, fh: 0.25, closure: Kt.b(near ? 'brick' : 'brickF'), closeY0: 11.9 });
    fillPoly(Kt.b('deckL'), sk.deck, sk.y + 0.01, 0.5);
    fillPoly(Kt.b('deckD'), rect(52.4, 208.6, 83, 229.6), sk.y + 0.03, 0.5);
    // NE block: two hipped wings (hips north) running into the tile ring round the south block
    const eD = NE_E - NE_S * OH, H = (WINGS[0][1] - WINGS[0][0]) / 2 + OH, za = WZ0 - OH, zr = WZ1 - OH, Lw = zr - za, yR = eD + NE_S * H;
    for (const [x0, x1] of WINGS) {
      const xa = x0 - OH, xb = x1 + OH, cm = { e: eD, s: NE_S, barrel };
      const lo = (u) => Math.max(0, u - Lw), hi = (u) => Math.min(H, u);
      tileRegion(B, { S: [xa, za], t: [0, 1], m: [1, 0], u0: 0, u1: Lw + H, vlo: lo, vhi: hi, brk: [H, Lw], ...cm });
      tileRegion(B, { S: [xb, za], t: [0, 1], m: [-1, 0], u0: 0, u1: Lw + H, vlo: lo, vhi: hi, brk: [H, Lw], ...cm });
      tileRegion(B, { S: [xa, za], t: [1, 0], m: [0, 1], u0: 0, u1: 2 * H, vlo: () => 0, vhi: (u) => Math.min(u, 2 * H - u), brk: [H], ...cm });
      rolls.push([[xa + H, yR, za + H], [xa + H, yR, zr + H]], [[xa, eD, za], [xa + H, yR, za + H]], [[xb, eD, za], [xb - H, yR, za + H]]);
      if (near) Kt.box('soffit', xa, eD - 0.2, za, xb, eD - 0.04, zr, { skip: ['top'] });
    }
    const ring = tileBandRect(B, { x0: RINGB[0] - OH, z0: RINGB[1] - OH, x1: RINGB[2] + OH, z1: RINGB[3] + OH, e: eD, s: NE_S, R: H, barrel });
    rolls.push(...ring.hips, ...ring.edges);
    fillPoly(Kt.b('deckD'), rect(...ring.deck), ring.y + 0.02, 0.5);
    if (near) Kt.box('soffit', RINGB[0] - OH, eD - 0.2, RINGB[1] - OH, RINGB[2] + OH, eD - 0.04, RINGB[3] + OH, { skip: ['top'] });
    if (barrel) for (const [a, b] of rolls) capRoll(B, a, b, 0.12);
    return { deckY: sk.y, ringY: ring.y, ringDeck: ring.deck };
  };
  const R0 = roofs(K, 'tileB', { P: 0.3, A: 0.085, seg: 6 }, true);
  // rooftop units on the decks (ortho)
  for (const [x, z, w, d, h] of [[112, 241, 3.2, 2.2, 1.3], [121, 279, 2.4, 1.8, 1.0], [150, 272, 2.6, 2.0, 1.1], [165, 279, 1.8, 1.6, 0.9], [72, 224, 2.0, 1.6, 0.9], [92, 250, 2.2, 1.6, 1.0]]) K.box('metal', x - w / 2, R0.deckY, z - d / 2, x + w / 2, R0.deckY + h, z + d / 2, { skip: ['bottom'] });
  {
    const [x0, z0, x1, z1] = R0.ringDeck, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (const [dx, w] of [[-6, 2.4], [5, 1.8]]) K.box('metal', cx + dx - w / 2, R0.ringY, cz - 1, cx + dx + w / 2, R0.ringY + 0.9, cz + 1, { skip: ['bottom'] });
  }

  // ================= west lobby: portals =================
  {
    const fc = fcOf(31), d = -0.6, hw = PG, ht = 7.75, hb = 7.5;
    for (const zc of PORT) {
      const L = K.b('limeP');
      // splayed jambs and a sloping head soffit (face opening PO wide, glazing plane PG wide, 0.6 deep)
      for (const s of [-1, 1]) { const aF = zc + s * PO, aB = zc + s * hw; L.q(fpt(fc, aF, 0.9, 0), fpt(fc, aB, 0.9, d), fpt(fc, aB, hb, d), fpt(fc, aF, ht, 0)); }
      L.q(fpt(fc, zc - PO, ht, 0), fpt(fc, zc + PO, ht, 0), fpt(fc, zc + hw, hb, d), fpt(fc, zc - hw, hb, d));
      K.b('granite').q(fpt(fc, zc - PO, 0.901, 0), fpt(fc, zc - hw, 0.901, d), fpt(fc, zc + hw, 0.901, d), fpt(fc, zc + PO, 0.901, 0));
      // surround: limestone band proud 0.12 + lintel
      for (const s of [-1, 1]) faceBox(K, fc, 'lime', zc + s * PO, zc + s * (PO + PB), 0.9, PT, 0, 0.12);
      faceBox(K, fc, 'lime', zc - PO - PB, zc + PO + PB, ht, PT, 0, 0.12);
      // glazing set back 0.6: 4 doors, grille band, 4 x 2 lights, head frame
      glaze(fc, zc - hw, zc + hw, 0.9, 3.1, d, { cols: [0.25, 0.5, 0.75], fw: 0.08 });
      for (const f of [0.125, 0.375, 0.625, 0.875]) faceBox(K, fc, 'rail', zc - hw + 2 * hw * f - 0.04, zc - hw + 2 * hw * f + 0.04, 1.6, 2.4, d, d + 0.1);
      fq(K, fc, 'grille', zc - hw, zc + hw, 3.1, 3.7, d + 0.01);
      glaze(fc, zc - hw, zc + hw, 3.7, 7.45, d, { cols: [0.25, 0.5, 0.75], rows: [0.5], fw: 0.07 });
      faceBox(K, fc, 'frame', zc - hw, zc + hw, 7.45, hb, d, d + 0.04);
      for (const o of [-1.1, 0, 1.1]) faceBox(K, fc, 'lampG', zc + o - 0.12, zc + o + 0.12, hb + 0.05, hb + 0.1, -0.42, -0.18);
    }
    // black / gold event banners on the brick piers between the portals (west-lobby-street.jpg)
    for (const z of [PORT[0] + 3.35, PORT[1] + 3.35]) {
      faceBox(K, fc, 'metal', z - 0.55, z + 0.55, 6.85, 6.9, 0, 0.12);
      fq(K, fc, 'banner', z - 0.5, z + 0.5, 1.9, 6.85, 0.1);
    }
    // relief panel (south part) + SW corner pilaster (wraps the corner)
    faceBox(K, fc, 'lime', 281.9, 284.6, 3.6, 6.9, 0, 0.05);
    fq(K, fc, 'relief', 281.95, 284.55, 3.65, 6.85, 0.052);
    K.box('lime', 50.88, Y0, 288.6, 52.0, LOB_T, 289.72);
  }
  // ---- stair, landing, rails, cheek wall, planter, benches, bollards, lantern ----
  K.steps('granite', [ST.x0, (ST.z0 + ST.z1) / 2], [1, 0], ST.z1 - ST.z0, ST.n, ST.h, ST.t);
  K.box('granite', ST.x1, 0, ST.z0, 51.2, ST.n * ST.h, ST.z1, { skip: ['bottom'] });
  for (const z of [242.2, 245.6, 248.9, 255.6]) {
    handrail(K, 'rail', [ST.x0 + 0.2, z], [ST.x1 - 0.1, z], ST.h, (ST.n - 1) * ST.h, { h: 0.9, th: 0.045, posts: 3 });
    handrail(K, 'rail', [ST.x1 - 0.1, z], [50.7, z], ST.n * ST.h, 0, { h: 0.9, th: 0.045, posts: 2 });
  }
  K.box('brick', 47.6, 0, 239.9, 51, 1.2, 240.5, { skip: ['bottom'] });
  K.box('limeP', 47.5, 1.2, 239.85, 51, 1.32, 240.55, { skip: ['bottom'] });
  solids.push({ poly: rect(47.5, 239.85, 51, 240.55), baseY, topY: baseY + 1.32 });
  // limestone planter along the south part of the lobby
  // (west-lamp-planter.jpg: the planter stands on a low stepped limestone plinth, top about 1.05 m)
  K.box('limeP', 49.1, 0, 260.6, 51, 0.3, 270.4, { skip: ['bottom'] });
  K.box('limeP', 49.5, 0.3, 261, 51, 1.05, 270, { skip: ['bottom'] });
  K.box('limeP', 49.44, 1.05, 260.94, 51, 1.11, 270.06, { skip: ['bottom'] });
  K.box('flowers', 49.62, 1.11, 261.12, 50.95, 1.28, 269.88, { skip: ['bottom'] });
  solids.push({ poly: rect(49.1, 260.6, 51, 270.4), baseY, topY: baseY + 0.3 });
  solids.push({ poly: rect(49.44, 260.94, 51, 270.06), baseY, topY: baseY + 1.3 });
  for (const z of [274.5, 279.5]) { K.box('limeP', 48.6, 0, z - 1, 49.2, 0.45, z + 1, { skip: ['bottom'] }); solids.push({ poly: rect(48.6, z - 1, 49.2, z + 1), baseY, topY: baseY + 0.45 }); }
  // tall finned luminaires on the stair landing at both ends (west-lamp-planter.jpg): dark base disc, 4 aluminium fins, white lens
  for (const z of [241.0, 260.1]) {
    const x = 50.55, y = ST.n * ST.h;
    lathe(K.b('lamp'), x, z, [[0.3, y], [0.3, y + 0.08], [0.24, y + 0.1]], 12, { crease: 0.5 });
    lathe(K.b('lampG'), x, z, [[0.17, y + 1.15], [0.17, y + 1.75]], 12, { crease: 0.5 });
    lathe(K.b('rail'), x, z, [[0.19, y + 1.75], [0.19, y + 1.82], [0.001, y + 1.84]], 12, { crease: 0.5 });
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) K.box('rail', x + dx * 0.2 - 0.025, y + 0.08, z + dz * 0.2 - 0.025, x + dx * 0.2 + 0.025, y + 1.8, z + dz * 0.2 + 0.025, { skip: ['bottom'] });
    K.cyl('rail', x, z, 0.05, y + 0.1, y + 1.15, 6, { caps: false });
    solids.push({ poly: rect(x - 0.3, z - 0.3, x + 0.3, z + 0.3), baseY: baseY + y, topY: baseY + y + 1.84, noNav: true });
  }
  {
    const x = 44, z = 266;
    lathe(K.b('lamp'), x, z, [[0.16, 0], [0.14, 0.4], [0.08, 0.55], [0.065, 3.5], [0.1, 3.62]], 10, { crease: 0.5 });
    lathe(K.b('lampG'), x, z, [[0.17, 3.62], [0.24, 4.05], [0.2, 4.35]], 10, { crease: 0.5 });
    lathe(K.b('lamp'), x, z, [[0.24, 4.35], [0.06, 4.65], [0.001, 4.75]], 10, { crease: 0.5 });
    solids.push({ poly: rect(x - 0.2, z - 0.2, x + 0.2, z + 0.2), baseY, topY: baseY + 4.75 });
  }

  // ================= NW block: raised terrace, side stairs, benches =================
  K.box('concB', TER.x0, 0, TER.z0, TER.x1, TER.h, TER.z1, { skip: ['bottom'] });
  K.box('limeP', TER.x0 - 0.05, TER.h, TER.z0, TER.x0 + 0.3, TER.h + 0.08, TER.z1, { skip: ['bottom'] });
  K.steps('concB', [(TER.x0 + TER.x1) / 2, TER.z0 - TER.n * TER.t], [0, 1], TER.x1 - TER.x0, TER.n, TER.rh, TER.t);
  K.steps('concB', [(TER.x0 + TER.x1) / 2, TER.z1 + TER.n * TER.t], [0, -1], TER.x1 - TER.x0, TER.n, TER.rh, TER.t);
  for (const x of [TER.x0 + 0.1, TER.x1 - 0.15]) {
    handrail(K, 'rail', [x, TER.z0 - TER.n * TER.t + 0.1], [x, TER.z0], TER.rh, TER.h - TER.rh, { h: 0.9, th: 0.045, posts: 2 });
    handrail(K, 'rail', [x, TER.z1 + TER.n * TER.t - 0.1], [x, TER.z1], TER.rh, TER.h - TER.rh, { h: 0.9, th: 0.045, posts: 2 });
  }
  for (const z of [215.2, 222.6]) { K.box('limeP', 44.7, 0, z - 1.1, 45.3, 0.45, z + 1.1, { skip: ['bottom'] }); solids.push({ poly: rect(44.7, z - 1.1, 45.3, z + 1.1), baseY, topY: baseY + 0.45 }); }

  // ================= far LOD =================
  const farQuad = (fc, s0, s1, y0, y1, k, uOfS) => {
    const P = (s, y) => [fc.a[0] + (fc.b[0] - fc.a[0]) * (s / fc.L), y, fc.a[1] + (fc.b[1] - fc.a[1]) * (s / fc.L)];
    F.b('far').q(P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), 1, 1, [[uOfS(s0), vOf(k, y0)], [uOfS(s1), vOf(k, y0)], [uOfS(s1), vOf(k, y1)], [uOfS(s0), vOf(k, y1)]]);
  };
  const farFace = (fc, k, y0, y1, pitch = null, margin = 0) => {
    const bay = pitch ?? STRIPS[k].bay, c0 = pitch ? bays(fc.L, pitch, margin)[0] : 0;
    farQuad(fc, 0, fc.L, y0, y1, k, (s) => (s - c0) / bay + 0.5);
  };
  for (const fc of faces) {
    const k = fc.kind;
    if (k === 'south') farFace(fc, 0, Y0, EAVE, 7, 3);
    else if (k === 'ne') farFace(fc, 1, Y0, NE_E, 6.5, 2.2);
    else if (k === 'east') farQuad(fc, 0, fc.L, Y0, NE_E, 1, (s) => (s - 6.9) / 6.5 + 0.5);
    else if (k === 'neP') farFace(fc, 7, Y0, NE_E);
    else if (k === 'nwW' || k === 'nwN') farQuad(fc, 0, fc.L, Y0, EAVE, 2, (s) => s / fc.L);
    else if (k === 'link' || k === 'linkR') farFace(fc, k === 'link' ? 1 : 7, Y0, 11.4, k === 'link' ? 6.5 : null);
    else if (k === 'tw') farFace(fc, 5, Y0, TWR_T);
    else if (k === 'nwg') farFace(fc, 6, Y0, 8.7, 3, 1.2);
    else if (k === 'con') farFace(fc, 6, Y0, 5.3, 3, 1.2);
    else if (k === 'lobS') farFace(fc, 4, Y0, LOB_C);
    else if (k === 'lobW') {
      const s0 = fc.uOf(PORT[0] - 3.35), s1 = fc.uOf(PORT[2] + 3.35), lo = Math.min(s0, s1), hi = Math.max(s0, s1), cs = fc.uOf(PORT[0]);
      farQuad(fc, 0, lo, Y0, LOB_C, 4, (s) => s / 10);
      farQuad(fc, lo, hi, Y0, LOB_C, 3, (s) => (s - cs) / 6.7 + 0.5);
      farQuad(fc, hi, fc.L, Y0, LOB_C, 4, (s) => s / 10);
    } else farFace(fc, 7, Y0, EAVE);
  }
  for (const fc of UW) {
    if (fc.kind === 'southU') farFace(fc, 0, fc.y0, EAVE, 7, 3);
    else if (fc.kind === 'twU') farFace(fc, 5, fc.y0, TWR_T);
    else farFace(fc, 7, fc.y0, EAVE);
  }
  F.box('limeP', TWR[0] - 0.17, TWR_T - 0.2, TWR[1] - 0.17, TWR[2] + 0.17, TWR_T, TWR[3] + 0.17, { skip: ['bottom'] });
  F.box('towerW', TWR[0], TWR_T, TWR[1], TWR[2], TWR_T + 0.01, TWR[3], { skip: ['bottom', 'px', 'nx', 'pz', 'nz'] });
  F.ringWalls('brickF', rect(AUD[0], AUD[1], AUD[2], AUD[3]), DECK - 0.3, AUD_T + 0.3);
  fillPoly(F.b('deckD'), rect(AUD[0], AUD[1], AUD[2], AUD[3]), AUD_T + 0.3, 0.5);
  lowRoofs(F);
  roofs(F, 'tileF', null, false);
  F.b('granite').q([ST.x0, 0, ST.z1], [ST.x0, 0, ST.z0], [ST.x1, 0.9, ST.z0], [ST.x1, 0.9, ST.z1]);

  // ================= ground (always drawn) =================
  // west plaza: rose brick pavers with concrete bands (photos west-portals-front, west-lamp-planter)
  fillPoly(GK.b('pav'), rect(41.5, 234.4, 51, 289.6), 0.03, 1);
  for (let z = 236; z < 289; z += 6.7) fillPoly(GK.b('conc'), rect(41.5, z, ST.x0, z + 0.45), 0.034, 1);
  fillPoly(GK.b('conc'), rect(40, 203.8, 47.6, 234.4), 0.03, 1);
  fillPoly(GK.b('conc'), rect(40, 234.4, 41.5, 292), 0.03, 1);
  const beds = [];
  for (const z of [214.3, 225.7]) { const p = rect(42.1, z - 0.9, 43.9, z + 0.9); beds.push(p); fillPoly(GK.b('mulch'), p, 0.04, 1); }
  // loading apron north of the fly tower, east plaza, south walk (kept north of z 293 by Hicks)
  fillPoly(GK.b('conc'), rect(81, 192.5, 99.5, 198.8), 0.03, 1);
  fillPoly(GK.b('conc'), rect(182, 262, 191, 286), 0.03, 1);
  fillPoly(GK.b('pav'), rect(ELX + ELN * ELT, 269.5, 189, 278.5), 0.034, 1);
  fillPoly(GK.b('conc'), rect(93.2, 288.6, 182, 291.6), 0.03, 1);
  // east entrance landing + steps + rails, bike racks, lantern (dogwood-wing.jpg; layout guessed)
  K.box('concB', 182, 0, ELZ0, ELX, EL, ELZ1, { skip: ['bottom'] });
  K.steps('concB', [ELX + ELN * ELT, (ELZ0 + ELZ1) / 2], [-1, 0], ELZ1 - ELZ0, ELN, EL / ELN, ELT);
  for (const z of [ELZ0 + 0.15, ELZ1 - 0.15]) handrail(K, 'rail', [ELX + ELN * ELT - 0.1, z], [ELX, z], EL / ELN, EL - EL / ELN, { h: 0.9, th: 0.045, posts: 2 });
  for (const [z0, z1] of [[262.5, 268.5], [279.5, 285.5]]) {
    for (let z = z0; z <= z1 + 1e-6; z += 0.75) {
      const x0 = 183.2, x1 = 184.9; // inverted-U hoops
      for (const [a, b] of [[[x0, 0], [x0, 0.75]], [[x0, 0.75], [x1, 0.75]], [[x1, 0.75], [x1, 0]]]) K.box('rail', Math.min(a[0], b[0]) - 0.02, Math.min(a[1], b[1]), z - 0.02, Math.max(a[0], b[0]) + 0.02, Math.max(a[1], b[1]) + 0.04, z + 0.02, { skip: ['bottom'] });
    }
    solids.push({ poly: rect(183.2, z0, 184.9, z1), baseY, topY: baseY + 0.8, noNav: true });
  }

  // ================= assemble =================
  const near = K.group(ID + ':near'), far = F.group(ID + ':far'), always = GK.group(ID + ':ground');
  for (const m of always.children) m.castShadow = false;
  const { root } = lodRoot(ID, near, far, C, FAR, always);
  const group = new Group(); group.name = ID; group.position.y = baseY; group.add(root);
  const trees = buildWalkTrees({ trees: [[43, 214.3], [43, 225.7]].map(([x, z], i) => ({ x, z, y: 0, sp: 'pear', scale: 0.92 + i * 0.05 })) });
  trees.name = 'trees'; liftLeaves(trees);
  const pump = root.children.find((c) => c.name === ID + ':lod');
  if (pump) { const chk = pump.onBeforeRender; pump.onBeforeRender = (r, sc, cam, ...rest) => { chk(r, sc, cam, ...rest); trees.update(cam); }; }
  group.add(trees);

  // ================= solids / clear / areas / floor =================
  solids.push({ poly: W(FP), baseY: baseY - 2, topY: baseY + DECK });
  solids.push({ poly: twr, baseY: baseY - 2, topY: baseY + TWR_T });
  solids.push({ poly: rect(AUD[0], AUD[1], AUD[2], AUD[3]), baseY: baseY + DECK - 1, topY: baseY + AUD_T + 0.3 });
  solids.push({ poly: rect(TER.x0 - 0.05, TER.z0, TER.x0 + 0.3, TER.z1), baseY, topY: baseY + TER.h + 0.08, noNav: true });
  const clear = [FP, rect(40, 232, 51, 292), rect(40, 203.8, 47.6, 234.4), rect(182, 262, 191, 286), rect(93.2, 287.5, 182, 291.6), rect(81, 192.5, 99.5, 198.8)];
  if (zone && Array.isArray(zone.areas) && !zone.areas.some((a) => a && a.src === ID)) {
    [rect(41.5, 234.4, 51, 289.6), rect(40, 203.8, 47.6, 234.4), rect(182, 262, 191, 286)].forEach((p, i) => zone.areas.push({ kind: 'plaza', id: `${ID}/pave-${i}`, src: ID, poly: p }));
  }
  const floor = (x, z) => {
    let h;
    if (z >= ST.z0 && z <= ST.z1 && x >= ST.x0 && x <= 51.6) h = x >= ST.x1 - ST.t ? ST.n * ST.h : Math.min(ST.n, Math.floor((x - ST.x0) / ST.t) + 1) * ST.h;
    else if (x >= TER.x0 && x <= TER.x1) {
      const zs0 = TER.z0 - TER.n * TER.t, zs1 = TER.z1 + TER.n * TER.t;
      if (z >= TER.z0 && z <= TER.z1) h = TER.h;
      else if (z >= zs0 && z < TER.z0) h = Math.min(TER.n, Math.floor((z - zs0) / TER.t) + 1) * TER.rh;
      else if (z > TER.z1 && z <= zs1) h = Math.min(TER.n, Math.floor((zs1 - z) / TER.t) + 1) * TER.rh;
    } else if (x >= 182 && x <= ELX + ELN * ELT && z >= ELZ0 && z <= ELZ1) h = x <= ELX ? EL : Math.min(ELN, Math.floor((ELX + ELN * ELT - x) / ELT) + 1) * (EL / ELN);
    return h === undefined ? undefined : baseY + h;
  };

  const stats = { tris: near.userData.tris + always.userData.tris, draws: near.userData.draws + always.userData.draws, trisFar: far.userData.tris + always.userData.tris, drawsFar: far.userData.draws + always.userData.draws, baseY };
  const view = { x: 36, z: 250.6 }; view.yaw = Math.atan2(-(51 - view.x), -(250.6 - view.z));
  return { id: ID, group, solids, clear, replaces: [OSM], footprints: [FP], floor, view, stats, terrainAware: true };
}
