// Krannert Building (KRAN, OSM way/117396623; Krannert School of Management + Parrish Library), the skybridge to Rawls Hall
// (way/942369305) and the shared Krannert/Rawls courtyard plaza on Grant Street. Hero module (alt/academic-core).
// 1967 eight-storey slab: mauve granite ground floor, buff Indiana limestone panels with 1.3 m vertical window strips at a 3.65 m
// pitch (white vent pairs at every floor), corrugated-metal mechanical penthouse with three dark louvres, blank clock tower on the
// east end with the 2000s glass skybridge to Rawls on a single white column. World metres, x east, z south, y up, y=0 local grade.
// Walk-in ground floor (the Krannert Drawing Room behind the State Street entrance) by alt/academic-eng: a lazy interior in
// lib/alt-academic-eng-int-krannert.js, laid out from the Purdue FMS floor plan KRAN (floor 1). The north- and south-facade
// glass in front of it and the entrance doors are 'veil_' buckets that hide once the interior is built, and the slab collider
// is split round the ground floor (see solids() / slabSolids()).
import { packPlain } from './lib/alt-academic-core-pack.js';
import { Color, DoubleSide, MeshStandardMaterial } from 'three';
import { Group } from 'three';
import { Kit, pbr, flat, parallaxGlass, offsetRing, cv, ctex, hasDOM, shrubCluster, inPoly } from './lib/g3-southwest-kit.js';
import { lodPump } from './lib/g7-extras-kit.js';
import { buildWalkTrees } from '../env/trees.js';
import { walkTreeSolids } from './lib/alt-academic-core-conifer.js';
import { krannertInterior } from './lib/alt-academic-eng-int-krannert.js';

import { trackPaving } from './lib/alt-academic-core-nograss.js';
let PAVED = []; // this module's thin paving footprints (world), set in site(): loader `noGrass`
const ID = 'krannert', C = [272, 402], FAR = 250, TX = 'hifi/krannert/';
// main slab (bar along State St + leg running south on the west side)
const XW = 237.8, XE = 297.9, ZN = 383.4, ZS = 405.1, XL = 261.5, ZL = 424.0;
const YG = 4.9, YS0 = 6.3, YS1 = 26.9, YR = 27.9, YP = 28.6, PITCH = 3.65, SW = 1.3, FL = 3.77;
const TX0 = 297.9, TX1 = 301.7, TZ0 = 385.6, TZ1 = 402.7, YT = 30.0, YTR = 29.3; // clock tower
const BX0 = TX1, BX1 = 323.3, BZ0 = 397.1, BZ1 = 401.6; // skybridge
const PR = [[XW, ZN], [XE, ZN], [XE, ZS], [XL, ZS], [XL, ZL], [XW, ZL]];
const FP = [[XW, ZN], [XE, ZN], [XE, TZ0], [TX1, TZ0], [TX1, TZ1], [XE, TZ1], [XE, ZS], [XL, ZS], [XL, ZL], [XW, ZL]];
const ANNEX = [[227, 409], [XW, 409], [XW, 421.5], [227, 421.5]];
// north entrance canopy (flattened hexagon on a T-neck) and its four granite piers
const CAN = [[264.8, 383.4], [264.8, 382.7], [259.2, 381.9], [259.3, 377.8], [268.2, 376.4], [276.8, 377.6], [276.9, 381.6], [271.4, 382.7], [271.4, 383.4]];
const CPIERS = [[260.6, 379.0], [266.0, 377.9], [270.4, 377.9], [275.6, 379.0]];
const WPIERS = [[268.3, 414.6], [268.3, 418.4], [268.3, 421.9]];
// courtyard (Krannert / Rawls plaza)
const CY = [[268.6, ZS], [XE, ZS], [XE, TZ1], [TX1, TZ1], [TX1, 397.6], [305.4, 397.6], [305.4, 426.3], [264.4, 426.3], [264.4, 422.3], [268.9, 422.3]];
const OVAL = [[275.6, 420.8], [274.9, 417.2], [274.7, 414.0], [275.4, 412.4], [276.9, 411.2], [279.2, 410.6], [281.8, 411.0], [284.0, 412.4], [287.3, 415.0], [289.4, 417.5], [291.0, 420.8]];
const GRANT = [[299, 410.8], [305.8, 408], [305.8, 420.6], [298.5, 420.6]];
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const circ = (cx, cz, r, n = 16) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cz + Math.sin((i / n) * Math.PI * 2) * r]);
const BEDS = [OVAL, circ(293.8, 415.0, 1.9), GRANT, rect(269.5, 405.6, 275.5, 408.6), rect(287.5, 405.6, 291.5, 408.4)];
const BENCHES = [[279.0, 424.6, 'x'], [285.0, 424.6, 'x'], [296.6, 411.5, 'x'], [271.0, 416.0, 'z']];

// strip centres (world) per facade
const range = (n, f) => Array.from({ length: n }, (_, k) => f(k));
const S_NORTH = range(16, (k) => [240.8 + PITCH * k, ZN]);
const S_SOUTH = range(10, (k) => [240.8 + PITCH * (k + 6), ZS]);
const S_WEST = range(6, (k) => [XW, 386.4 + PITCH * k]);
const S_LEG = range(5, (k) => [XL, 406.1 + 3.4 * k]);

// ---------------------------------------------------------------------------------------------------------------------------
function canvasMat(w, h, draw, { repeat = null, alpha = false, rough = 0.75, metal = 0, fallback = 0x777777, emissive = null } = {}) {
  if (!hasDOM) return flat(fallback, { roughness: rough, metalness: metal });
  const c = cv(w, h), g = c.getContext('2d'); draw(g, w, h);
  const t = ctex(c); if (repeat) t.repeat.set(repeat[0], repeat[1]);
  const m = new MeshStandardMaterial({ side: DoubleSide, map: t, alphaTest: alpha ? 0.5 : 0, transparent: false, roughness: rough, metalness: metal });
  if (emissive) { m.emissive = new Color(emissive); m.emissiveMap = t; m.emissiveIntensity = 0.35; }
  return m;
}

function mats() {
  const lime = pbr(TX + 'limestone', { ns: 0.55 });
  for (const t of [lime.map, lime.normalMap, lime.roughnessMap]) if (t) t.offset.y = 1 / 3; // horizontal joints at 6.3 + k*1.89
  const M = {
    lime,
    granite: pbr(TX + 'granite', { noRough: true, roughness: 0.48, ns: 0.35 }),
    metal: pbr(TX + 'metal', { metalness: 0.35, ns: 0.9 }),
    paving: pbr(TX + 'paving', { noNormal: true, noRough: true, roughness: 0.9 }),
    walk: pbr(TX + 'walk', { noNormal: true, noRough: true, roughness: 0.92 }),
    glass: parallaxGlass({ color: 0xb8c9d8, room: [SW, FL, 5], lit: 0.05, blinds: 0.3, strength: 0.3, fresnel: 1.7, envMapIntensity: 2.4, seed: 11, name: 'kran_glass', metalness: 0.5 }),
    gglass: parallaxGlass({ color: 0x8e9ca6, room: [1.5, 3.4, 6], lit: 0.35, blinds: 0.15, strength: 0.8, seed: 5, name: 'kran_gglass' }),
    dglass: flat(0x1b2227, { roughness: 0.08, metalness: 0.7 }),
    bglass: new MeshStandardMaterial({ side: DoubleSide, color: 0x7f97a6, roughness: 0.06, metalness: 0.55, transparent: true, opacity: 0.42, depthWrite: false, envMapIntensity: 1.6 }),
    truss: flat(0x8d9499, { roughness: 0.45, metalness: 0.6 }),
    pwhite: flat(0xe4e5e2, { roughness: 0.5, metalness: 0.2 }),
    frame: flat(0xc4c8c9, { roughness: 0.35, metalness: 0.55 }),
    wframe: flat(0xe8e8e3, { roughness: 0.45, metalness: 0.15 }),
    roof: flat(0x9f9e99, { roughness: 0.95 }),
    cop: flat(0xcbc5b8, { roughness: 0.7 }),
    soffit: flat(0xdedcd5, { roughness: 0.85 }),
    white: flat(0xeceae4, { roughness: 0.55 }),
    bpanel: flat(0xb8bec1, { roughness: 0.4, metalness: 0.45 }),
    steel: flat(0xa5a9ad, { roughness: 0.35, metalness: 0.8 }),
    pole: flat(0x1c1d1f, { roughness: 0.55, metalness: 0.5 }),
    light: flat(0xfff6e2, { roughness: 0.4, extra: { emissive: new Color(0xfff0cc), emissiveIntensity: 0.7 } }),
    soil: flat(0x3e2b20, { roughness: 1 }),
    shrub: flat(0x3f5d2d, { roughness: 0.9 }),
    shrubD: flat(0x2c4527, { roughness: 0.9 }),
    shrubR: flat(0x6e2c26, { roughness: 0.9 }),
    shrubY: flat(0x6f7d32, { roughness: 0.9 }),
    shrubB: flat(0x3b5648, { roughness: 0.9 }),
    grille: canvasMat(64, 64, (g, w) => {
      g.fillStyle = '#c3bdb0'; g.fillRect(0, 0, w, w);
      g.fillStyle = '#26221f'; g.beginPath(); g.arc(32, 32, 27, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#8a8378'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 15, 0, Math.PI * 2); g.stroke();
    }, { repeat: [5, 8], fallback: 0x5a5550, metal: 0.3 }),
    louvre: canvasMat(32, 64, (g, w, h) => {
      g.fillStyle = '#34383b'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) { g.fillStyle = '#5d6266'; g.fillRect(0, i * 4, w, 1.5); }
      g.fillStyle = '#9a9ea0'; g.fillRect(0, 0, w, 2); g.fillRect(0, h - 2, w, 2); g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h);
    }, { fallback: 0x3a3e41, metal: 0.4 }),
    clock: canvasMat(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256); g.fillStyle = '#16171a'; g.strokeStyle = '#16171a'; g.lineCap = 'butt';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, r0 = i % 3 ? 104 : 92, r1 = 124;
        g.lineWidth = i % 3 ? 7 : 12; g.beginPath(); g.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); g.lineTo(128 + Math.sin(a) * r1, 128 - Math.cos(a) * r1); g.stroke();
      }
      const hand = (a, len, wdt) => { g.lineWidth = wdt; g.lineCap = 'round'; g.beginPath(); g.moveTo(128 - Math.sin(a) * 14, 128 + Math.cos(a) * 14); g.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len); g.stroke(); };
      hand((4.58 / 12) * Math.PI * 2, 66, 10); hand((35 / 60) * Math.PI * 2, 100, 7);
      g.beginPath(); g.arc(128, 128, 8, 0, Math.PI * 2); g.fill();
    }, { alpha: true, fallback: 0x16171a }),
    sign: canvasMat(512, 256, (g) => {
      g.clearRect(0, 0, 512, 256); g.fillStyle = '#7a5a36'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 64px Georgia, "Times New Roman", serif'; g.fillText('KRANNERT', 256, 56);
      g.font = '600 46px Georgia, "Times New Roman", serif'; g.fillText('GRADUATE SCHOOL', 256, 140); g.fillText('OF MANAGEMENT', 256, 208);
    }, { alpha: true, metal: 0.6, rough: 0.4, fallback: 0x7a5a36 }),
    // vertical "DANIELS" banner on the tower's east face (2024 renaming: Mitchell E. Daniels, Jr. School of Business)
    vbanner: canvasMat(96, 1024, (g, w, h) => {
      g.fillStyle = '#1b2230'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff'; g.fillRect(6, 6, w - 12, 3); g.fillRect(6, 6, 3, 60); g.fillRect(w - 9, 6, 3, 30);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 74px Helvetica, Arial, sans-serif';
      [...'DANIELS'].forEach((c, i) => g.fillText(c, w / 2, 130 + i * 108));
      g.font = 'bold 13px Helvetica, Arial, sans-serif'; g.fillText('SCHOOL OF', w / 2, 905); g.fillText('BUSINESS', w / 2, 922);
      g.fillStyle = '#cfb991'; g.font = 'bold 18px Georgia, serif'; g.fillText('PURDUE', w / 2, 985);
    }, { fallback: 0x1b2230 }),
    // poster beside it (portrait poster; the photo is approximated by a soft figure on a light panel)
    poster: canvasMat(256, 1024, (g, w, h) => {
      g.fillStyle = '#1b2230'; g.fillRect(0, 0, w, h);
      const gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, '#e9e6df'); gr.addColorStop(1, '#c9c4ba');
      g.fillStyle = gr; g.fillRect(10, 40, w - 20, 600);
      g.fillStyle = '#2a2420'; g.beginPath(); g.ellipse(132, 230, 56, 72, 0, 0, Math.PI * 2); g.fill(); // hair
      g.fillStyle = '#b07a5c'; g.beginPath(); g.ellipse(130, 245, 40, 52, 0, 0, Math.PI * 2); g.fill(); // face
      g.fillStyle = '#5c7896'; g.beginPath(); g.moveTo(40, 640); g.quadraticCurveTo(60, 330, 130, 320); g.quadraticCurveTo(205, 330, 222, 640); g.fill(); // denim jacket
      g.fillStyle = '#d9d2c4'; g.fillRect(100, 330, 60, 110);
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#1b2230' : '#d7d2c8'; g.fillRect(10 + (i % 3) * 22, 40 + Math.floor(i / 3) * 22, 22, 22); }
      g.fillStyle = '#ffffff'; g.fillRect(40, 600, 176, 90); g.fillStyle = '#1b2230'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 20px Helvetica, Arial, sans-serif'; g.fillText('BUILDING', 128, 622); g.fillText('THE FUTURE', 128, 645); g.fillText('OF BUSINESS', 128, 668);
      g.fillStyle = '#ffffff'; g.font = 'bold 52px Helvetica, Arial, sans-serif'; g.textAlign = 'left';
      g.fillText('DANIELS', 22, 760); g.fillText('SCHOOL', 22, 820); g.font = 'bold 40px Helvetica, Arial, sans-serif'; g.fillText('OF BUSINESS', 22, 875);
      g.fillStyle = '#cfb991'; g.font = 'bold 22px Georgia, serif'; g.fillText('PURDUE', 22, 980);
    }, { fallback: 0x30384a }),
  };
  // veil buckets: north-facade glass/doors in front of the walk-in ground floor, hidden while the interior is shown
  M.veil_gglass = M.gglass; M.veil_dglass = M.dglass; M.veil_grille = M.grille; M.veil_dframe = M.wframe;
  return M;
}

// far LOD materials: one repeating facade bay (3.65 m x full height) with a strip, one blank bay
function farMats() {
  const bay = (strip) => canvasMat(64, 512, (g, w, h) => {
    const Y = (y) => h * (1 - y / YP);
    g.fillStyle = '#d2cbbd'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c6bfb1'; for (let y = YS0; y < YP; y += 1.89) g.fillRect(0, Y(y), w, 1);
    g.fillStyle = '#76554f'; g.fillRect(0, Y(YG), w, h - Y(YG));
    if (strip) {
      const x0 = w * (0.5 - SW / PITCH / 2), x1 = w * (0.5 + SW / PITCH / 2);
      g.fillStyle = '#c4c8c9'; g.fillRect(x0 - 1, Y(YS1) - 1, x1 - x0 + 2, Y(YS0) - Y(YS1) + 2);
      g.fillStyle = '#3e4a55'; g.fillRect(x0, Y(YS1), x1 - x0, Y(YS0) - Y(YS1));
      g.fillStyle = '#e2e3e0'; for (let f = 0; f < 6; f++) g.fillRect(x0, Y(YS0 + f * FL + 0.45), x1 - x0, 2);
      g.fillStyle = '#34404a'; g.fillRect(4, Y(3.9), w - 8, Y(1.0) - Y(3.9));
    }
  }, { fallback: strip ? 0xb9b4aa : 0xd2cbbd });
  return {
    fstrip: bay(true), fblank: bay(false),
    froof: flat(0x9f9e99), fmetal: flat(0xc7c9c8, { roughness: 0.5, metalness: 0.3 }), fglass: flat(0x7d8f9c, { roughness: 0.1, metalness: 0.8 }),
    fgran: flat(0x76554f), fwhite: flat(0xeceae4),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// facade orientation: returns a,b so that Kit.wall never swaps them (u measured from a along t = (n.z, -n.x))
function orient(p, q, n) {
  const t = [n[1], -n[0]]; let a = p, b = q;
  if ((q[0] - p[0]) * t[0] + (q[1] - p[1]) * t[1] < 0) { a = q; b = p; }
  return { a, b, n, t, u: (x, z) => (x - a[0]) * t[0] + (z - a[1]) * t[1] };
}
// world coordinate along the facade axis (x for north/south faces, z for east/west faces) -> u
const at = (F, w) => (F.n[0] === 0 ? F.u(w, F.a[1]) : F.u(F.a[0], w));
const span = (F, w0, w1) => { const a = at(F, w0), b = at(F, w1); return { u0: Math.min(a, b), u1: Math.max(a, b) }; };
const win3 = (F, c) => ({ ...span(F, c - 2.25, c + 2.25), v0: 1.0, v1: 3.9, depth: 0.15, glass: 'gglass', frame: 'wframe', fw: 0.08, mull: [1 / 3, 2 / 3] });
const door = (F, w0, w1, h = 3.9) => ({ ...span(F, w0, w1), v0: 0, v1: h, depth: 0.25, glass: 'dglass', frame: 'wframe', fw: 0.08, mull: [0.25, 0.5, 0.75], tran: [2.4 / h] });
const grille = (F, w0, w1) => ({ ...span(F, w0, w1), v0: 0.25, v1: 3.7, depth: 0.12, glass: 'grille', frame: 'wframe', fw: 0.06 });

// one vertical window strip in an opening already cut by Kit.wall (W): glass, outer frame, vent pairs, transoms
function stripFill(K, W, uc) {
  const P = W.P, u0 = uc - SW / 2, u1 = uc + SW / 2, G = K.b('glass'), Fr = K.b('frame'), dg = -0.2, df = -0.17, fw = 0.055;
  const q = (B, ua, va, ub, vb, d) => B.q(P(ua, va, d), P(ub, va, d), P(ub, vb, d), P(ua, vb, d));
  for (let f = 0; f < 6; f++) q(G, u0, YS0 + f * FL, u1, f < 5 ? YS0 + (f + 1) * FL : YS1, dg); // one pane run per floor (parallax rooms)
  q(Fr, u0, YS0, u0 + fw, YS1, df); q(Fr, u1 - fw, YS0, u1, YS1, df);
  q(Fr, u0, YS0, u1, YS0 + 0.07, df); q(Fr, u0, YS1 - fw, u1, YS1, df);
  for (let f = 0; f < 6; f++) {
    const yv = YS0 + f * FL;
    q(Fr, u0, yv + 0.41, u1, yv + 0.49, df); // vent head
    if (f) q(Fr, u0, yv - 0.04, u1, yv + 0.04, df); // vent sill
    q(Fr, uc - 0.035, yv, uc + 0.035, yv + 0.45, df); // vent centre mullion
    if (f < 5) q(Fr, u0, yv + 1.62, u1, yv + 1.68, df); // transom (small pane below, tall pane above)
  }
}

// a full-height facade: granite ground storey with ground ops, limestone above with window strips
function facade(K, p, q, n, { strips = [], ground = () => [], yTop = YP, gTop = YG }) {
  const F = orient(p, q, n);
  K.wall(F.a, F.b, { y0: 0, y1: gTop, mat: 'granite', su: 1 / 3, sv: 1 / 1.5, normal: n, ops: ground(F) });
  const uc = strips.map((s) => F.u(s[0], s[1]));
  const uoff = uc.length ? PITCH * 100 - uc[0] : 0;
  const ops = uc.map((u) => ({ u0: u - SW / 2, u1: u + SW / 2, v0: YS0, v1: YS1, depth: 0.2, glass: null }));
  const W = K.wall(F.a, F.b, { y0: gTop, y1: yTop, mat: 'lime', su: 1 / PITCH, sv: 1 / 3.78, uoff, normal: n, ops });
  for (const u of uc) stripFill(K, W, u);
  return F;
}

// horizontal ring strip between an outer and an inner ring at height y (coping tops, planter rims)
function ringStrip(K, name, o, i, y, s = 1) {
  const B = K.b(name);
  for (let k = 0; k < o.length; k++) { const j = (k + 1) % o.length; B.q([o[k][0], y, o[k][1]], [o[j][0], y, o[j][1]], [i[j][0], y, i[j][1]], [i[k][0], y, i[k][1]], s, s); }
}
const quadY = (B, x0, z0, x1, z1, y) => B.q([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);

// ---------------------------------------------------------------------------------------------------------------------------
function buildNear(M) {
  const K = new Kit(M);
  // ---- main slab facades ----
  facade(K, [XW, ZN], [XE, ZN], [0, -1], {
    strips: S_NORTH,
    // alt/academic-eng (FMS plan KRAN): the walk-in floor is x 261..296.92 now, so the west windows are plain; the entrance is the
    // plan's two door pairs (1H02 outer doors) flanked by room 116 (grille, plain) and room 117 (veiled grille)
    ground: (F) => [
      win3(F, 242.5), ...[247.9, 253.3].map((c) => win3(F, c)),
      ...[280.0, 285.4, 290.8].map((c) => ({ ...win3(F, c), glass: 'veil_gglass' })),
      grille(F, 261.4, 264.7),
      { ...door(F, 265.83, 267.5), mull: [0.5], glass: 'veil_dglass', frame: 'veil_dframe' },
      { ...door(F, 268.62, 270.29), mull: [0.5], glass: 'veil_dglass', frame: 'veil_dframe' },
      { ...grille(F, 271.5, 274.7), glass: 'veil_grille' },
    ],
  });
  facade(K, [XE, ZN], [XE, ZS], [1, 0], {});
  facade(K, [XL, ZS], [XE, ZS], [0, 1], {
    strips: S_SOUTH,
    // alt/academic-eng: the courtyard windows look into the Drawing Room (veiled); the doors stay closed module doors
    ground: (F) => [door(F, 265.4, 267.4, 3.4), ...[272.5, 287.1, 294.4].map((c) => ({ ...win3(F, c), glass: 'veil_gglass' })), door(F, 279.2, 282.0, 3.4)],
  });
  facade(K, [XL, ZS], [XL, ZL], [1, 0], { strips: S_LEG, ground: (F) => [win3(F, 414.6), win3(F, 419.6)] });
  facade(K, [XW, ZL], [XL, ZL], [0, 1], {});
  facade(K, [XW, ZN], [XW, ZL], [-1, 0], { strips: S_WEST, ground: (F) => [388.6, 394.0, 399.4].map((c) => win3(F, c)) });
  // parapet: coping band + inner face, roof membrane
  const PI = offsetRing(PR, -0.35), PO = offsetRing(PR, 0.05), PC = offsetRing(PR, -0.4);
  K.band('cop', PR, YP, YP + 0.12, 0.05, { top: false, bottom: true });
  K.ringWalls('cop', PC, YP, YP + 0.12); ringStrip(K, 'cop', PO, PC, YP + 0.12);
  K.ringWalls('lime', PI, YR, YP, 1 / 3.7); ringStrip(K, 'lime', PR, PI, YP);
  K.cap('roof', PI, YR, 0.25);

  // ---- clock tower ----
  facade(K, [TX0, TZ0], [TX1, TZ0], [0, -1], { yTop: YT });
  facade(K, [TX1, TZ0], [TX1, TZ1], [1, 0], { yTop: YT });
  facade(K, [TX0, TZ1], [TX1, TZ1], [0, 1], { yTop: YT });
  { const F = orient([TX0, TZ0], [TX0, TZ1], [-1, 0]); K.wall(F.a, F.b, { y0: YR, y1: YT, mat: 'lime', su: 1 / PITCH, sv: 1 / 3.78, normal: F.n }); }
  const TR = rect(TX0, TZ0, TX1, TZ1), TI = offsetRing(TR, -0.3);
  K.band('cop', TR, YT, YT + 0.12, 0.05, { top: false, bottom: true });
  K.ringWalls('cop', offsetRing(TR, -0.35), YT, YT + 0.12); ringStrip(K, 'cop', offsetRing(TR, 0.05), offsetRing(TR, -0.35), YT + 0.12);
  K.ringWalls('lime', TI, YTR, YT, 1 / 3.7); K.cap('roof', TI, YTR, 0.25);
  { const x = TX1 + 0.025, zc = 397.4, yc = 23.4, r = 1.45; K.b('clock').q([x, yc - r, zc + r], [x, yc - r, zc - r], [x, yc + r, zc - r], [x, yc + r, zc + r], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  // Daniels School banners on the east face, north of the clock (v4ccce43a, 2024)
  const eastQuad = (mat, z0, z1, y0, y1, dx = 0.03) => { const x = TX1 + dx; K.b(mat).q([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); };
  eastQuad('poster', 390.9, 393.7, 10.6, 21.8, 0.05);
  eastQuad('vbanner', 386.9, 388.0, 10.2, 22.4, 0.05);

  // ---- mechanical penthouse (corrugated metal) ----
  const pent = (x0, z0, x1, z1, y0, y1) => {
    K.box('metal', x0, y0, z0, x1, y1, z1, { s: 1 / 3, skip: ['bottom', 'top'] });
    K.cap('roof', rect(x0, z0, x1, z1), y1, 0.25);
    K.band('cop', rect(x0, z0, x1, z1), y1 - 0.18, y1 + 0.02, 0.04);
  };
  pent(245.6, 390.2, 260.6, 421.5, YR, 31.6);
  pent(260.6, 389.6, 286.2, 403.3, YR, 32.4);
  pent(271.0, 392.0, 284.0, 401.0, 32.4, 32.9);
  // smooth white elevator / stair block at the east end of the penthouse (wb6a06a25, w5edbe7a2)
  K.box('pwhite', 286.2, YR, 389.6, 297.5, 33.0, 403.3, { skip: ['bottom'] });
  K.band('cop', rect(286.2, 389.6, 297.5, 403.3), 32.85, 33.05, 0.04);
  const louvre = (xc, z, y0, y1, nz) => { const L = K.b('louvre'), x0 = xc - 1.5, x1 = xc + 1.5, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; if (nz < 0) L.q([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], 1, 1, uv); else L.q([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], 1, 1, uv); };
  for (const xc of [281.0, 270.5]) louvre(xc, 389.6 - 0.03, 29.9, 32.05, -1);
  louvre(291.5, 389.6 - 0.03, 30.4, 32.55, -1);
  louvre(276.0, 403.3 + 0.03, 29.9, 32.05, 1);
  // small roof vents / hatches
  for (const [x, z] of [[242.0, 400.0], [252.0, 386.5], [290.0, 386.2], [264.0, 410.0]]) K.box('metal', x - 0.6, YR, z - 0.6, x + 0.6, YR + 0.9, z + 0.6, { s: 1 / 3, skip: ['bottom'] });

  // ---- north entrance canopy ----
  K.band('cop', CAN, 4.5, 4.95, 0, { top: false, bottom: false, s: 1 / 3 });
  K.band('wframe', CAN, 4.35, 4.5, 0.005, { top: false, bottom: true });
  K.cap('roof', CAN, 4.95, 0.25); K.cap('soffit', CAN, 4.35, 0.5);
  for (const [x, z] of CPIERS) K.box('wframe', x - 0.14, 0, z - 0.14, x + 0.14, 4.35, z + 0.14, { skip: ['bottom', 'top'] });
  for (let x = 261.0; x < 276; x += 2.4) for (let z = 378.4; z < 383.0; z += 1.8) if (inPoly(x, z, CAN)) quadY(K.b('light'), x - 0.15, z - 0.15, x + 0.15, z + 0.15, 4.34);
  // bronze letters on the granite east of the entrance
  { const z = ZN - 0.02, x0 = 293.3, x1 = 297.5, y0 = 1.7, y1 = 3.8; K.b('sign').q([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }

  // ---- east entrance under the tower: vestibule, flat white canopy, steps ----
  K.box('granite', TX1, 0, 391.3, 303.1, 3.6, 397.1, { s: 1 / 3, skip: ['bottom', 'px', 'top'] });
  { const F = orient([303.1, 391.3], [303.1, 397.1], [1, 0]); K.wall(F.a, F.b, { y0: 0, y1: 3.6, mat: 'granite', su: 1 / 3, sv: 1 / 1.5, normal: F.n, ops: [door(F, 392.0, 396.4, 3.1)] }); }
  K.box('white', TX1, 3.6, 390.8, 304.9, 3.95, 397.6, { skip: [] });
  for (let z = 391.6; z < 397.2; z += 1.6) quadY(K.b('light'), 303.6, z - 0.12, 303.84, z + 0.12, 3.59);
  K.steps('walk', [305.2, 394.2], [-1, 0], 3.4, 3, 0.16, 0.32);
  K.box('walk', 303.1, 0, 392.5, 304.25, 0.48, 395.9, { s: 1 / 3, skip: ['bottom'] });

  // ---- south: glazed canopy walkway to the courtyard + glass vestibule ----
  K.box('white', XL, 4.1, ZS, 268.9, 4.75, 422.3, { skip: ['bottom', 'nx'] });
  K.cap('soffit', rect(XL, ZS, 268.9, 422.3), 4.1, 0.5);
  for (let z = 412.5; z < 422; z += 2.5) quadY(K.b('light'), 264.6, z - 0.15, 264.9, z + 0.15, 4.09);
  for (const [x, z] of WPIERS) K.box('granite', x - 0.3, 0, z - 0.3, x + 0.3, 4.1, z + 0.3, { s: 1 / 3, skip: ['bottom', 'top'] });
  { // glass vestibule x 261.5..268.6, z 405.1..411.0
    const gw = (p, q, n, ops) => { const F = orient(p, q, n); K.wall(F.a, F.b, { y0: 0, y1: 4.1, mat: 'white', normal: n, ops: ops(F) }); };
    gw([268.6, ZS], [268.6, 411.0], [1, 0], (F) => [{ ...span(F, ZS + 0.15, 410.85), v0: 0.1, v1: 3.95, depth: 0.05, glass: 'dglass', frame: 'wframe', fw: 0.07, mull: [0.25, 0.5, 0.75], tran: [0.7] }]);
    gw([XL, 411.0], [268.6, 411.0], [0, 1], (F) => [
      { ...span(F, XL + 0.15, 263.6), v0: 0.1, v1: 3.95, depth: 0.05, glass: 'dglass', frame: 'wframe', fw: 0.07, mull: [0.5], tran: [0.7] },
      { ...span(F, 263.6, 266.6), v0: 0, v1: 3.95, depth: 0.05, glass: 'dglass', frame: 'wframe', fw: 0.08, mull: [0.5], tran: [0.7] },
      { ...span(F, 266.6, 268.45), v0: 0.1, v1: 3.95, depth: 0.05, glass: 'dglass', frame: 'wframe', fw: 0.07, tran: [0.7] },
    ]);
  }

  // ---- south vestibule on the leg + west annex ----
  K.box('granite', 246.4, 0, ZL, 254.0, 4.4, 425.4, { s: 1 / 3, skip: ['pz', 'bottom'] });
  { const F = orient([246.4, 425.4], [254.0, 425.4], [0, 1]); K.wall(F.a, F.b, { y0: 0, y1: 4.4, mat: 'granite', su: 1 / 3, sv: 1 / 1.5, normal: F.n, ops: [door(F, 248.6, 251.8, 3.1)] }); }
  K.band('cop', rect(246.4, ZL, 254.0, 425.4), 4.4, 4.55, 0.04);
  K.box('lime', 227, 0.7, 409, XW, 4.6, 421.5, { s: 1 / 3.7, skip: ['bottom', 'top', 'nz', 'px'] });
  K.box('granite', 226.98, 0, 409.02, XW, 0.7, 421.52, { s: 1 / 3, skip: ['bottom', 'top', 'nz', 'px'] });
  { const F = orient([227, 409], [XW, 409], [0, -1]); K.wall(F.a, F.b, { y0: 0, y1: 4.6, mat: 'lime', su: 1 / PITCH, sv: 1 / 3.78, normal: F.n, ops: [door(F, 231.2, 234.2, 3.0), { ...span(F, 228.2, 230.4), v0: 1.0, v1: 3.2, depth: 0.15, glass: 'gglass', frame: 'wframe', fw: 0.07 }] }); }
  K.band('cop', ANNEX, 4.6, 4.75, 0.04); K.cap('roof', ANNEX, 4.6, 0.25);

  // ---- skybridge to Rawls: metal-panel base and fascia, see-through glass band, steel X-truss behind the glass ----
  K.box('bpanel', BX0, 15.0, BZ0, BX1, 16.3, BZ1, { skip: ['nx', 'px'] });
  K.box('bpanel', BX0, 19.3, BZ0, BX1, 20.5, BZ1, { skip: ['nx', 'px', 'bottom'] });
  K.box('white', BX0, 20.5, BZ0 - 0.12, BX1, 20.75, BZ1 + 0.12, { skip: ['nx', 'px'] });
  K.box('soffit', BX0, 15.0 - 0.01, BZ0, BX1, 15.0, BZ1, { skip: ['nx', 'px', 'top'] });
  { const L = BX1 - BX0, nb = 6, bw = L / nb, nm = 14, mw = L / nm;
    for (const z of [BZ0, BZ1]) {
      const nz = z === BZ0 ? -1 : 1, G = K.b('bglass');
      if (nz < 0) G.q([BX1, 16.3, z], [BX0, 16.3, z], [BX0, 19.3, z], [BX1, 19.3, z]); else G.q([BX0, 16.3, z], [BX1, 16.3, z], [BX1, 19.3, z], [BX0, 19.3, z]);
      // aluminium mullions + sill/head on the glass plane
      for (let i = 0; i <= nm; i++) { const x = BX0 + i * mw; K.box('frame', x - 0.04, 16.3, z - 0.05, x + 0.04, 19.3, z + 0.05, { skip: ['top', 'bottom'] }); }
      K.box('frame', BX0, 16.3, z - 0.07, BX1, 16.42, z + 0.07, { skip: ['nx', 'px'] });
      K.box('frame', BX0, 19.18, z - 0.07, BX1, 19.3, z + 0.07, { skip: ['nx', 'px'] });
      // truss plane 0.25 m inside the glass: chords, posts and X diagonals
      const zt = z - nz * 0.25, th = 0.1, Tr = K.b('truss');
      const diag = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, Ld = Math.hypot(dx, dy), px = (-dy / Ld) * th, py = (dx / Ld) * th; for (const s of [-0.06, 0.06]) Tr.q([x0 + px, y0 + py, zt + s], [x1 + px, y1 + py, zt + s], [x1 - px, y1 - py, zt + s], [x0 - px, y0 - py, zt + s]); };
      for (let i = 0; i < nb; i++) { const x0 = BX0 + i * bw, x1 = x0 + bw; diag(x0, 16.45, x1, 19.15); diag(x0, 19.15, x1, 16.45); }
      for (let i = 0; i <= nb; i++) { const x = BX0 + i * bw; K.box('truss', x - 0.12, 16.3, zt - 0.12, x + 0.12, 19.3, zt + 0.12, { skip: ['top', 'bottom'] }); }
      K.box('truss', BX0, 16.3, zt - 0.12, BX1, 16.52, zt + 0.12, { skip: ['nx', 'px'] });
      K.box('truss', BX0, 19.08, zt - 0.12, BX1, 19.3, zt + 0.12, { skip: ['nx', 'px'] });
    }
  }
  K.cyl('white', 306.3, 399.35, 0.86, 0, 14.4, 20, { caps: false });
  K.cyl('white', 306.3, 399.35, 1.0, 14.4, 15.0, 20, { caps: false });

  site(K);
  packPlain(K, /^veil_/);
  const g = K.group(ID + ':near'), veil = new Group(); veil.name = ID + '-veil';
  for (const m of [...g.children]) if (/:veil_/.test(m.name)) veil.add(m);
  g.add(veil); return g;
}

// ---------------------------------------------------------------------------------------------------------------------------
function site(K) {
  PAVED = trackPaving(K, ['walk', 'paving']); // grass tufts stay off the paving
  // walks
  K.box('walk', 221, 0, 374.4, 307.8, 0.03, 379.3, { s: 1 / 3, skip: ['bottom'] }); // State Street sidewalk
  K.box('walk', TX1, 0, 379.3, 307.8, 0.03, 397.6, { s: 1 / 3, skip: ['bottom'] }); // Grant Street side
  K.box('walk', 305.4, 0, 397.6, 307.8, 0.03, 426.3, { s: 1 / 3, skip: ['bottom'] });
  K.box('walk', XE, 0, ZN, TX1, 0.03, TZ0, { s: 1 / 3, skip: ['bottom'] });
  K.box('paving', 258.6, 0, 379.3, 277.6, 0.035, ZN, { s: 1 / 3.4, skip: ['bottom'] }); // entrance apron
  K.cap('paving', CY, 0.035, 1 / 3.4); // courtyard
  K.box('walk', 241.0, 0, ZL, 259.0, 0.03, 427.5, { s: 1 / 3, skip: ['bottom'] }); // south service walk
  // north foundation beds (hedge) and bike pads either side of the entrance
  const hedge = (x0, x1, z0 = 379.6, z1 = ZN - 0.05) => {
    K.box('soil', x0, 0, z0, x1, 0.09, z1, { skip: ['bottom'] });
    let i = 0; for (let x = x0 + 0.7; x < x1 - 0.4; x += 1.25, i++) shrubCluster(K, i % 5 === 2 ? 'shrubD' : 'shrub', x, (z0 + z1) / 2 + ((i * 37) % 7 - 3) * 0.06, 0.09, 0.85, 0.95, x * 0.37);
  };
  hedge(XW + 0.2, 250.5); hedge(282.8, 296.0);
  for (const [x0, x1] of [[250.5, 258.5], [277.8, 282.8]]) {
    K.box('walk', x0, 0, 379.3, x1, 0.035, ZN, { s: 1 / 3, skip: ['bottom'] });
    for (let x = x0 + 0.6; x < x1 - 0.3; x += 0.95) { // inverted-U racks perpendicular to the facade
      const z0 = 380.3, z1 = 381.2, r = 0.03, h = 0.85;
      K.box('steel', x - r, 0, z0 - r, x + r, h, z0 + r, { skip: ['bottom', 'top'] }); K.box('steel', x - r, 0, z1 - r, x + r, h, z1 + r, { skip: ['bottom', 'top'] });
      K.box('steel', x - r, h - 2 * r, z0 - r, x + r, h, z1 + r, { skip: ['bottom'] });
    }
  }
  // Grant Street foundation beds
  for (const [z0, z1] of [[TZ0, 391.0], [397.4 + 0.2, TZ1]]) { K.box('soil', TX1, 0, z0, 305.0, 0.09, z1, { skip: ['bottom'] }); for (let z = z0 + 0.7; z < z1 - 0.3; z += 1.3) shrubCluster(K, 'shrub', 303.3, z, 0.09, 0.8, 0.9, z); }
  // raised granite planters in the courtyard: loose mounded plantings of mixed species and sizes with mulch gaps, a few big
  // shrub masses, low red/golden edging, and clear rings round the canopy-tree trunks (w5edbe7a2)
  const hsh = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  BEDS.forEach((ring, bi) => {
    const inner = offsetRing(ring, -0.3), in2 = offsetRing(inner, -0.3), core = offsetRing(inner, -1.2);
    K.ringWalls('granite', ring, 0, 0.45, 1 / 3); K.ringWalls('granite', inner, 0.3, 0.45, 1 / 3);
    ringStrip(K, 'granite', ring, inner, 0.45, 1 / 3); K.cap('soil', inner, 0.38, 0.5);
    let xs = Infinity, xb = -Infinity, zs = Infinity, zb = -Infinity; for (const [x, z] of inner) { xs = Math.min(xs, x); xb = Math.max(xb, x); zs = Math.min(zs, z); zb = Math.max(zb, z); }
    for (let x = xs + 0.4; x < xb - 0.2; x += 0.85) for (let z = zs + 0.4; z < zb - 0.2; z += 0.85) {
      const h = hsh(x + bi * 7.3, z), h2 = hsh(z, x + bi), h3 = hsh(x * 1.7, z * 0.3 + bi);
      const px = x + (h - 0.5) * 0.75, pz = z + (h2 - 0.5) * 0.75;
      if (!inPoly(px, pz, in2) || h3 < 0.12) continue;
      if (TREES.some(([tx, tz]) => Math.hypot(tx - px, tz - pz) < 1.1)) continue;
      const edge = !inPoly(px, pz, core), big = !edge && h3 > 0.84;
      const mat = edge ? (h < 0.3 ? 'shrubR' : h < 0.5 ? 'shrubY' : h < 0.8 ? 'shrub' : 'shrubB') : (h2 < 0.28 ? 'shrubD' : h2 < 0.46 ? 'shrubB' : h2 < 0.56 ? 'shrubY' : 'shrub');
      const rx = big ? 0.95 + h * 0.45 : edge ? 0.45 + h2 * 0.35 : 0.6 + h * 0.55;
      const hh = big ? 1.25 + h2 * 0.55 : edge ? 0.35 + h * 0.45 : 0.6 + h2 * 0.8;
      shrubCluster(K, mat, px, pz, 0.38, rx, hh, px * 1.7 + pz);
    }
  });
  // granite benches
  for (const [x, z, ax] of BENCHES) { const hx = ax === 'x' ? 0.9 : 0.25, hz = ax === 'x' ? 0.25 : 0.9; K.box('granite', x - hx, 0, z - hz, x + hx, 0.45, z + hz, { s: 1 / 3, skip: ['bottom'] }); }
  // acorn street lamps (State St) and globe lamps (courtyard)
  const acorn = (x, z) => {
    K.cyl('pole', x, z, 0.15, 0, 0.55, 8, { r1: 0.09, caps: false }); K.cyl('pole', x, z, 0.065, 0.55, 3.95, 8, { caps: false });
    K.cyl('pole', x, z, 0.08, 3.95, 4.05, 8, { r1: 0.16 }); K.cyl('light', x, z, 0.14, 4.05, 4.45, 10, { r1: 0.25, caps: false });
    K.cyl('light', x, z, 0.25, 4.45, 4.62, 10, { r1: 0.16, caps: false }); K.cyl('pole', x, z, 0.17, 4.62, 4.82, 8, { r1: 0.02 });
  };
  for (const x of [228, 246, 264, 282, 300]) acorn(x, 374.9);
  for (const [x, z] of [[300.6, 386.0], [305.0, 404.5]]) acorn(x, z);
  const globe = (x, z) => { K.cyl('pole', x, z, 0.06, 0, 3.4, 8, { caps: false }); K.cyl('light', x, z, 0.12, 3.4, 3.6, 10, { r1: 0.27, caps: false }); K.cyl('light', x, z, 0.27, 3.6, 3.85, 10, { r1: 0.12, caps: false }); K.cyl('light', x, z, 0.12, 3.85, 3.92, 10, { r1: 0.01 }); };
  for (const [x, z] of [[288.5, 424.6], [276.0, 409.2], [299.8, 405.6]]) globe(x, z);
  // trash can + bollard-ish planters by the entrance
  for (const x of [258.2, 278.2]) K.cyl('pole', x, 378.6, 0.3, 0, 0.95, 10, {});
}

// ---------------------------------------------------------------------------------------------------------------------------
function buildFar(M) {
  const K = new Kit(M);
  const fface = (mat, p, q, n, y0, y1, uc = null, pitch = PITCH) => {
    const F = orient(p, q, n), L = Math.hypot(F.b[0] - F.a[0], F.b[1] - F.a[1]), o = uc ? F.u(uc[0], uc[1]) : 0;
    const U = (u) => (u - o) / pitch + 0.5, V = (y) => y / YP;
    const P = (u, y) => [F.a[0] + F.t[0] * u, y, F.a[1] + F.t[1] * u];
    K.b(mat).q(P(0, y0), P(L, y0), P(L, y1), P(0, y1), 1, 1, [[U(0), V(y0)], [U(L), V(y0)], [U(L), V(y1)], [U(0), V(y1)]]);
  };
  fface('fstrip', [XW, ZN], [XE, ZN], [0, -1], 0, YP, S_NORTH[0]);
  fface('fblank', [XE, ZN], [XE, ZS], [1, 0], 0, YP);
  fface('fstrip', [XL, ZS], [XE, ZS], [0, 1], 0, YP, S_SOUTH[0]);
  fface('fstrip', [XL, ZS], [XL, ZL], [1, 0], 0, YP, S_LEG[0], 3.4);
  fface('fblank', [XW, ZL], [XL, ZL], [0, 1], 0, YP);
  fface('fstrip', [XW, ZN], [XW, 406.2], [-1, 0], 0, YP, S_WEST[0]);
  fface('fblank', [XW, 406.2], [XW, ZL], [-1, 0], 0, YP);
  K.cap('froof', PR, YP, 0.1);
  for (const [p, q, n] of [[[TX0, TZ0], [TX1, TZ0], [0, -1]], [[TX1, TZ0], [TX1, TZ1], [1, 0]], [[TX0, TZ1], [TX1, TZ1], [0, 1]]]) fface('fblank', p, q, n, 0, YT);
  fface('fblank', [TX0, TZ0], [TX0, TZ1], [-1, 0], YP, YT);
  K.cap('froof', rect(TX0, TZ0, TX1, TZ1), YT, 0.1);
  K.box('fmetal', 245.6, YP, 390.2, 260.6, 31.6, 421.5, { skip: ['bottom'] });
  K.box('fmetal', 260.6, YP, 389.6, 286.2, 32.4, 403.3, { skip: ['bottom'] });
  K.box('fblank', 286.2, YP, 389.6, 297.5, 33.0, 403.3, { s: 1 / YP, skip: ['bottom'] });
  K.box('fmetal', BX0, 15.0, BZ0, BX1, 16.3, BZ1, { skip: ['nx', 'px'] }); K.box('fmetal', BX0, 19.3, BZ0, BX1, 20.8, BZ1, { skip: ['nx', 'px', 'bottom'] });
  K.box('fglass', BX0, 16.3, BZ0 + 0.1, BX1, 19.3, BZ1 - 0.1, { skip: ['nx', 'px', 'top', 'bottom'] });
  K.box('fwhite', 305.75, 0, 398.8, 306.85, 15.0, 399.9, { skip: ['bottom', 'top'] });
  K.box('fgran', 259.2, 4.35, 376.4, 276.9, 4.95, ZN, { skip: ['pz'] });
  K.box('fblank', 227, 0, 409, XW, 4.6, 421.5, { s: 1 / YP, skip: ['bottom', 'px'] });
  packPlain(K); return K.group(ID + ':far');
}

// ---------------------------------------------------------------------------------------------------------------------------
const TREES = [
  [236.0, 373.4, 'linden', 0.45], [254.5, 373.4, 'locust', 0.42], [274.0, 373.4, 'linden', 0.45], [285.3, 373.4, 'locust', 0.42], [296.5, 373.4, 'linden', 0.45],
  [303.5, 384.4, 'maple', 0.5],
  // mature canopy trees in the courtyard beds (w5edbe7a2: one big maple in the oval bed, linden in the round bed, maple by the vestibule)
  [282.6, 416.8, 'maple', 1.05], [293.8, 415.0, 'linden', 0.9], [272.5, 407.1, 'maple', 0.95],
  [289.5, 407.0, 'linden', 0.45], [302.5, 414.0, 'pear', 0.5],
];

function solids() {
  const S = [
    { poly: rect(XW, ZN, 257.6, ZL), baseY: 0, topY: YT, surface: 'concrete' }, // FP minus the walk-in ground floor: rest in slabSolids()
    { poly: ANNEX, baseY: 0, topY: 4.75, surface: 'concrete' },
    { poly: rect(TX1, 391.3, 303.1, 397.1), baseY: 0, topY: 3.95, surface: 'concrete' },
    { poly: rect(246.4, ZL, 254.0, 425.4), baseY: 0, topY: 4.55, surface: 'concrete' },
    { poly: rect(XL, ZS, 268.6, 411.0), baseY: 0, topY: 4.75, surface: 'concrete' },
    { poly: circ(306.3, 399.35, 0.7, 8), baseY: 0, topY: 15.0, surface: 'concrete' },
  ];
  for (const [x, z] of CPIERS) S.push({ poly: rect(x - 0.35, z - 0.35, x + 0.35, z + 0.35), baseY: 0, topY: 4.35, surface: 'concrete' });
  for (const [x, z] of WPIERS) S.push({ poly: rect(x - 0.3, z - 0.3, x + 0.3, z + 0.3), baseY: 0, topY: 4.1, surface: 'concrete' });
  for (const ring of BEDS) S.push({ poly: ring, baseY: 0, topY: 0.45, surface: 'concrete' });
  for (const [x, z, ax] of BENCHES) { const hx = ax === 'x' ? 0.9 : 0.25, hz = ax === 'x' ? 0.25 : 0.9; S.push({ poly: rect(x - hx, z - hz, x + hx, z + hz), baseY: 0, topY: 0.45, surface: 'concrete' }); }
  return S;
}
// the rest of the slab round the walk-in ground floor (alt/academic-eng, FMS plan KRAN floor 1): x 261..296.92, z 383.75..404.8
// below 3.95 plus the corridor stub x 257.6..261, z 395..398.6 below 3.7; the stair hall (x 261..268.15, z 396.4..404.8) open
// to 8.9 for the helix to the floor-2 landing. The interior walls are the interior's own solids. Appended after the tree trunks
// so earlier solid indices are unchanged
function slabSolids() {
  const s = (poly, baseY = 0, noNav = false) => ({ poly, baseY, topY: YT, surface: 'concrete', ...(noNav ? { noNav: true } : {}) });
  return [
    s(rect(257.6, ZN, 261.0, 395.0)), s(rect(257.6, 398.6, 261.0, ZL)), s(rect(257.6, 395.0, 261.0, 398.6), 3.7, true), // stub
    s(rect(261.0, 404.8, XL, ZL)), s(rect(XL, 404.8, XE, ZS)), s(rect(296.92, ZN, XE, ZS)), s(rect(XE, TZ0, TX1, TZ1)),
    s(rect(261.0, ZN, 265.83, 383.75)), s(rect(267.5, ZN, 268.62, 383.75)), s(rect(270.29, ZN, 296.92, 383.75)), // north wall
    s(rect(265.83, ZN, 267.5, 383.75), 2.4, true), s(rect(268.62, ZN, 270.29, 383.75), 2.4, true), // door lintels
    s(rect(261.0, 383.75, 296.92, 396.4), 3.95, true), s(rect(268.15, 396.4, 296.92, 404.8), 3.95, true),
    s(rect(261.0, 396.4, 268.15, 404.8), 8.9, true), // stair hall
  ];
}

export async function build() {
  const M = { ...mats(), ...farMats() };
  const near = buildNear(M), far = buildFar(M);
  const INT = krannertInterior(), veil = near.getObjectByName(ID + '-veil');
  const walkPts = TREES.map(([x, z, sp, scale]) => ({ x, z, sp, scale }));
  const trees = buildWalkTrees({ trees: walkPts });
  trees.name = ID + ':trees';
  const forceFar = typeof location !== 'undefined' && /[?&]far=1/.test(location.search || '');
  near.visible = !forceFar; far.visible = forceFar;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => trees.update?.(camera));
  const group = new Group(); group.name = ID; group.add(near, far, pump, trees);
  const stats = { tris: near.userData.tris, draws: near.userData.draws, trisFar: far.userData.tris, drawsFar: far.userData.draws, trees: TREES.length };
  group.userData.stats = stats;
  const vx = 302, vz = 347, tx = 268, tz = 398;
  return {
    id: ID,
    replaces: ['way/117396623', 'way/942369305'],
    footprints: [FP, ANNEX],
    clear: [[[220, 370], [307.8, 370], [307.8, 426.3], [220, 426.3]]],
    group,
    noGrass: PAVED,
    solids: [...solids(), ...walkTreeSolids(walkPts), ...slabSolids(), ...INT.solids], // trunk colliders, slab split, interior appended
    boxes: [
      { min: [BX0, 15.0, BZ0], max: [BX1, 20.8, BZ1], surface: 'metal', noNav: true },
      { min: [259.2, 4.35, 376.4], max: [276.9, 4.95, ZN], surface: 'concrete', noNav: true },
      { min: [XL, 4.1, 411.0], max: [268.9, 4.75, 422.3], surface: 'concrete', noNav: true },
      { min: [TX1, 3.6, 390.8], max: [304.9, 3.95, 397.6], surface: 'concrete', noNav: true },
      ...INT.boxes,
    ],
    interiorBoxes: INT.interiorBoxes, lights: INT.lights, navOpen: INT.navOpen, interior: INT.interior,
    view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) },
    stats,
    update() { const ib = INT.interior.built; if (veil) veil.visible = !(ib && ib.visible); },
  };
}
