// Herbert C. Brown Laboratory of Chemistry (BRWN, OSM way/117146480), 1958 (Walter Scholer & Associates). Alt academic-core.
// Five storeys, ~82 x 33 m slab in orange-tan face brick: narrow vertical window strips (vision glass over dark spandrel
// panels, 5 per 13 m bay, blank brick at the corners), five light board-formed concrete stair towers on the south face and
// four on the north, each split by a vertical reveal and rising above the precast coping band; a ground arcade with a
// concrete fascia beam on thin concrete mullion-columns and twin piers under each tower; the centre tower is the main
// entrance (four piers, a door bay and two recessed brick vestibules, wall lights). East end stepped, a low one-storey block on
// the north, and the 1960s Wetherill link on the west: white precast fin wall over glass on an open ground passage.
// Roof: membrane deck with a central mechanical penthouse, eight grey air handlers with rows of lab exhaust fans.
// Frame: x east, z south, y up; y = 0 is the (flat) grade. The site south of z 99 belongs to heavilon-site.js.
// Measurements: docs/alt/academic-core/brown.md.
import { packPlain } from './lib/alt-academic-core-pack.js';
import { Group, Mesh, BoxGeometry, MeshBasicMaterial, InstancedMesh, Matrix4, Quaternion, Euler, Vector3, Color, Float32BufferAttribute } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit, pbr, flat, parallaxGlass, offsetRing, lodRoot, cv, ctex, hasDOM, shrubCluster } from './lib/g3-southwest-kit.js';
import { MATS, PROTO } from '../env/furniture.js';
import { leafMat, hedge, bushRow } from './lib/alt-academic-core-brown-plants.js';

import { trackPaving } from './lib/alt-academic-core-nograss.js';
import { BI, BROWN_ROOMS, BROWN_HOLES, brownPlan, brownInteriorMats, brownSeats, brownWarm } from './lib/alt-academic-core-brown-interior.js';
import { createInterior, runPlan } from './lib/interior-kit.js';
let PAVED = []; // this module's thin paving footprints (world), set in site(): loader `noGrass`
const ID = 'brown', FAR = 250;
const C = [180, 78];
// rectified footprint (OSM way/117146480 squared up; ~0.5 deg skew removed)
const XW = 143.4, XE = 225.3, ZN = 62.0, ZS = 95.1, XL = 139.0;
const FP = [[XW, ZN], [XE, ZN], [XE, 68.8], [232.7, 68.8], [232.7, 75.85], [236.0, 75.85], [236.0, 80.1], [232.7, 80.1], [232.7, 87.15], [XE, 87.15], [XE, ZS], [XW, ZS], [XW, 88.3], [XL, 88.3], [XL, 69.35], [XW, 69.35]];
// towers: south (3.8 m wide, 1.05 m proud), north (3.6 m, 1.2 m proud); centre south tower = main entrance
const TS = [158.5, 171.6, 184.5, 197.4, 210.4], TSH = 1.9, TSD = 1.05, TC = 184.5;
const TN = [158.1, 171.0, 197.15, 210.0], TNH = 1.8, TND = 1.2;
// low north block, Wetherill link
const LB = [172.7, 58.3, 195.4, ZN], LBH = 4.6;
const LX0 = 120.36, LX1 = XL, LZ0 = 70.4, LZ1 = 87.5, LXP = 125.6, LH = 14.6, LTOP = 15.0, LG = 4.2, LF = 5.5;
// verticals: storey lines, coping band, tower tops, roof deck
const FL = [0, 4.3, 8.2, 12.1, 16.0], BR1 = 19.9, COP = 21.2, TT = 22.6, DECK = 20.3, FAS0 = 3.0;
const SW2 = 0.28, SP = 1.75; // strip half width, strip pitch

let seed = 11;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

// ------------------------------------------------------------------------------------------------ canvases
function walkTex() {
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#c4c0b6'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '90,86,80' : '255,255,250'},0.05)`; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  g.strokeStyle = '#9a958b'; g.lineWidth = 2; for (let p = 0; p <= 256; p += 128) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); }
  return ctex(c);
}
function membTex() {
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#8f8e89'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '60,60,58' : '200,200,196'},${0.04 + rnd() * 0.05})`; g.fillRect(rnd() * 256, rnd() * 256, 3, 3); }
  g.fillStyle = 'rgba(70,70,66,0.35)'; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 2, 256); // roll laps
  return ctex(c);
}
// far facade cell: one 1.75 m strip column over the full 21.2 m height (u: one pitch, v: y / COP)
const FAR_COL = { brick: '#625049', conc: '#9c9b94', glass: '#2b3540', spand: '#34312f', roof: '#8a8984' };
function farStripTex() {
  const H = 512, W = 32, c = cv(W, H), g = c.getContext('2d'), Y = (y) => H * (1 - y / COP);
  g.fillStyle = FAR_COL.brick; g.fillRect(0, 0, W, H);
  const x0 = W * (0.5 - SW2 / SP), x1 = W * (0.5 + SW2 / SP);
  for (const [v0, v1, col] of stripRows(0)) { g.fillStyle = col === 'glass' ? FAR_COL.glass : FAR_COL.spand; g.fillRect(x0, Y(v1), x1 - x0, Y(v0) - Y(v1)); }
  g.fillStyle = FAR_COL.conc; g.fillRect(0, 0, W, Y(BR1));
  return ctex(c);
}

// ------------------------------------------------------------------------------------------------ materials
function mats() {
  const brick = pbr('hifi/brown/brick', { color: 0xc8c0bc, ns: 0.9 });
  const Std = brick.constructor, conc = pbr('hifi/brown/conc', { color: 0xe2e2de, ns: 0.5 });
  const tex = (fn, o = {}) => (hasDOM ? new Std({ map: fn(), roughness: o.roughness ?? 0.9, metalness: o.metalness ?? 0, side: 2 }) : flat(o.fb ?? 0x888888));
  return {
    brick,
    brickD: (() => { const m = brick.clone(); m.color.set(0x6e645e); return m; })(),
    conc,
    concA: (() => { const m = conc.clone(); m.color.set(0xb4b4ae); return m; })(),
    concD: flat(0x8e8c86, { roughness: 0.95 }),
    fin: flat(0xe4e2dc, { roughness: 0.85 }),
    glass: parallaxGlass({ color: 0x74848f, room: [1.8, 2.6, 4.5], lit: 0.18, blinds: 0.55, fresnel: 1.5, seed: 53, name: 'brwn_glass' }),
    glassG: parallaxGlass({ color: 0x3e4a55, room: [3.0, 3.2, 6.0], lit: 0.3, blinds: 0.2, fresnel: 1.2, seed: 61, name: 'brwn_glassG' }),
    glassL: parallaxGlass({ color: 0x2c353d, room: [2.4, 2.9, 5.0], lit: 0.06, blinds: 0.3, fresnel: 1.4, seed: 67, name: 'brwn_glassL' }),
    spand: flat(0x4a4642, { roughness: 0.4, metalness: 0.4 }),
    frame: flat(0x26292b, { roughness: 0.5, metalness: 0.5 }),
    door: flat(0x2a2522, { roughness: 0.4, metalness: 0.4 }),
    grille: flat(0x3a3b3a, { roughness: 0.6, metalness: 0.5 }),
    roof: tex(membTex, { fb: 0x8f8e89 }),
    roofD: flat(0x5e5d59, { roughness: 0.95 }),
    mech: flat(0xbfc1bd, { roughness: 0.6, metalness: 0.3 }),
    metal: flat(0xa9adb0, { roughness: 0.4, metalness: 0.7 }),
    black: flat(0x18191b, { roughness: 0.45, metalness: 0.6 }),
    light: flat(0xfff4dc, { extra: { emissive: 0xffe9c0, emissiveIntensity: 1.2 } }),
    walk: tex(walkTex, { fb: 0xc4c0b6 }),
    mulch: flat(0x3b2a20, { roughness: 1 }),
    shrub: leafMat(0xffffff, { base: [50, 76, 40], seed: 21 }),
    yew: leafMat(0xffffff, { base: [38, 60, 34], seed: 9, span: 0.9 }),
  };
}
const SOF = { brick: 0.8, brickD: 0.8, conc: 0.5, concA: 0.5 };
const sOf = (m) => SOF[m] ?? 0.5;

// ------------------------------------------------------------------------------------------------ face helpers
// a facade line a->b with outward normal n; u runs so that n = (-tz, tx) (Kit.wall's convention)
function face(a, b, n) {
  let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz); tx /= L; tz /= L;
  if (-tz * n[0] + tx * n[1] < 0) { [a, b] = [b, a]; tx = -tx; tz = -tz; }
  const P2 = (u, d = 0) => [a[0] + tx * u + n[0] * d, a[1] + tz * u + n[1] * d];
  const P = (u, v, d = 0) => [a[0] + tx * u + n[0] * d, v, a[1] + tz * u + n[1] * d];
  // world (x or z) -> u
  const U = (w) => (Math.abs(tx) > 0.5 ? (w - a[0]) / tx : (w - a[1]) / tz);
  return { a, b, L, t: [tx, tz], n, P2, P, U };
}
function sec(K, F, u0, u1, y0, y1, mat, ops = [], d = 0) {
  if (u1 - u0 < 1e-3 || y1 - y0 < 1e-3) return;
  const s = sOf(mat);
  K.wall(F.P2(u0, d), F.P2(u1, d), { y0, y1, mat, normal: F.n, uoff: u0, su: s, sv: s, ops: ops.map((o) => ({ ...o, u0: o.u0 - u0, u1: o.u1 - u0 })) });
}
function slab(K, mat, F, u0, u1, y0, y1, d0, d1, skip = ['bottom']) {
  const p = F.P2(u0, d0), q = F.P2(u1, d1);
  K.box(mat, Math.min(p[0], q[0]), y0, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y1, Math.max(p[1], q[1]), { s: sOf(mat), skip });
}
// strip rows from y0 up: [v0, v1, 'glass'|'spand'] (ground storey only when y0 < 1)
function stripRows(y0) {
  const R = [];
  if (y0 < 1) R.push([1.0, 3.5, 'glass'], [3.5, 4.6, 'spand']);
  for (let k = 1; k < FL.length; k++) {
    const v = FL[k] + 0.3, top = k + 1 < FL.length ? FL[k + 1] + 0.3 : BR1 - 0.3;
    R.push([v, v + 2.55, 'glass'], [v + 2.55, top, 'spand']);
  }
  return R.filter((r) => r[0] >= y0 - 1e-6);
}
function stripOps(uc, y0) {
  return stripRows(y0).map(([v0, v1, k]) => (k === 'glass'
    ? { u0: uc - SW2, u1: uc + SW2, v0, v1, depth: 0.2, glass: 'glass', frame: 'frame', fw: 0.05, tran: [0.72], recessMat: 'brick' }
    : { u0: uc - SW2, u1: uc + SW2, v0, v1, depth: 0.14, glass: 'spand', frame: 'frame', fw: 0.04, recessMat: 'brick' }));
}
// centred strip positions over u0..u1 (min corner margin ~0.9 m)
function centred(u0, u1, n = null) {
  const L = u1 - u0; if (n == null) n = L < 2.5 ? 0 : Math.floor((L - 2.5) / SP) + 1;
  return Array.from({ length: n }, (_, k) => (u0 + u1) / 2 + (k - (n - 1) / 2) * SP);
}
// brick facade span with strips; FARS records spans for the far LOD
let FARS = [];
function brickFace(K, F, u0, u1, y0, y1, centres, { minV = y0, far = true } = {}) {
  const ops = [];
  centres = [...centres].sort((a, b) => a - b);
  for (const uc of centres) ops.push(...stripOps(uc, minV));
  sec(K, F, u0, u1, y0, y1, 'brick', ops);
  if (far) FARS.push({ F, u0, u1, y0, y1, centres });
}
// board-formed concrete tower proud of face F by D, half width H, centre u c, with a 0.3 m vertical reveal; y0..y1
function tower(K, F, c, H, D, y0, y1, { bottom = false } = {}) {
  const sk = bottom ? [] : ['bottom'];
  slab(K, 'conc', F, c - H, c - 0.15, y0, y1, -0.3, D, sk);
  slab(K, 'conc', F, c + 0.15, c + H, y0, y1, -0.3, D, sk);
  slab(K, 'conc', F, c - 0.15, c + 0.15, y0, y1 - 0.3, -0.3, D - 0.25, sk);
}
// prism in face F over u0..u1, d0..d1 whose top slopes from yA (at u0) to yB (at u1); back face (inside the wall) skipped
function wedge(K, mat, F, u0, u1, y0, yA, yB, d0, d1) {
  const B = K.b(mat), s = sOf(mat), P = F.P;
  B.q(P(u0, y0, d1), P(u1, y0, d1), P(u1, yB, d1), P(u0, yA, d1), 1, 1, [[u0 * s, y0 * s], [u1 * s, y0 * s], [u1 * s, yB * s], [u0 * s, yA * s]]);
  B.q(P(u0, y0, d0), P(u0, y0, d1), P(u0, yA, d1), P(u0, yA, d0), 1, 1, [[d0 * s, y0 * s], [d1 * s, y0 * s], [d1 * s, yA * s], [d0 * s, yA * s]]);
  B.q(P(u1, y0, d1), P(u1, y0, d0), P(u1, yB, d0), P(u1, yB, d1), 1, 1, [[d1 * s, y0 * s], [d0 * s, y0 * s], [d0 * s, yB * s], [d1 * s, yB * s]]);
  B.q(P(u0, yA, d1), P(u1, yB, d1), P(u1, yB, d0), P(u0, yA, d0), 1, 1, [[u0 * s, d1 * s], [u1 * s, d1 * s], [u1 * s, d0 * s], [u0 * s, d0 * s]]);
}
// heavy arcade pier (photo fl-64939800): two thick halves split by a deep centre groove, rising above the fascia, each
// half capped by a slanted top falling away from the groove (the pier reads as a notched, shouldered block)
function pier(K, F, u0, u1, d1, light = false) {
  const m = (u0 + u1) / 2, g = 0.09, lo = FL[1] + 0.3, hi = FL[1] + 0.85;
  wedge(K, 'concA', F, u0, m - g, 0, lo, hi, -0.2, d1);
  wedge(K, 'concA', F, m + g, u1, 0, hi, lo, -0.2, d1);
  slab(K, 'concA', F, m - g, m + g, 0, hi - 0.3, -0.2, d1 - 0.18);
  if (light) { slab(K, 'black', F, m - 0.16, m + 0.16, 2.55, 3.05, d1, d1 + 0.04); slab(K, 'light', F, m - 0.13, m + 0.13, 2.58, 3.02, d1 + 0.04, d1 + 0.12); }
}
// thin concrete mullion-columns with recessed glazing between (n bays)
function colonnade(K, F, u0, u1, y1 = FAS0) {
  const n = Math.max(1, Math.round((u1 - u0) / 1.16)), p = (u1 - u0) / n, ops = [];
  for (let i = 0; i < n; i++) ops.push({ u0: u0 + i * p + 0.14, u1: u0 + (i + 1) * p - 0.14, v0: 0.0, v1: y1, depth: 0.45, glass: 'glassG', frame: 'frame', fw: 0.05, tran: [0.78], recessMat: 'concA', noSillFace: true });
  sec(K, F, u0, u1, 0, y1, 'concA', ops);
}

// ------------------------------------------------------------------------------------------------ facades
function faces() {
  return {
    S: face([XW, ZS], [XE, ZS], [0, 1]), N: face([XE, ZN], [XW, ZN], [0, -1]),
    E1: face([XE, 87.15], [XE, ZS], [1, 0]), E2: face([232.7, 80.1], [232.7, 87.15], [1, 0]), E3: face([236.0, 75.85], [236.0, 80.1], [1, 0]),
    E4: face([232.7, 68.8], [232.7, 75.85], [1, 0]), E5: face([XE, ZN], [XE, 68.8], [1, 0]),
    R1: face([XE, 87.15], [232.7, 87.15], [0, 1]), R2: face([232.7, 80.1], [236.0, 80.1], [0, 1]), R3: face([232.7, 75.85], [236.0, 75.85], [0, -1]), R4: face([XE, 68.8], [232.7, 68.8], [0, -1]),
    W1: face([XW, ZN], [XW, 69.35], [-1, 0]), W2: face([XL, 69.35], [XW, 69.35], [0, -1]), W3: face([XL, 69.35], [XL, 88.3], [-1, 0]),
    W4: face([XL, 88.3], [XW, 88.3], [0, 1]), W5: face([XW, 88.3], [XW, ZS], [-1, 0]),
  };
}

function south(K, F) {
  const U = F.U;
  // strip centres (x): 4 by the west corner, 5 per inner bay, 5 by the east corner (aerial count)
  const xs = [155.5, 153.75, 152.0, 150.25];
  for (let i = 0; i + 1 < TS.length; i++) xs.push(...centred(TS[i] + TSH, TS[i + 1] - TSH, 5));
  for (let k = 0; k < 5; k++) xs.push(213.4 + k * SP);
  // brick above the fascia, cut by the towers
  const cuts = [0, ...TS.flatMap((c) => [U(c - TSH), U(c + TSH)]), F.L];
  for (let i = 0; i < cuts.length; i += 2) {
    const u0 = cuts[i], u1 = cuts[i + 1];
    brickFace(K, F, u0, u1, FL[1], BR1, xs.map(U).filter((u) => u > u0 && u < u1), { minV: FL[1] });
  }
  for (const c of TS) tower(K, F, U(c), TSH, TSD, FL[1], TT, { bottom: true });
  // ground arcade: piers (twin under every tower, plus outer pair at the entrance), fascia beam, glazing
  const piers = [];
  for (const c of TS) { piers.push([c - TSH - 0.8, c - TSH + 0.8, c === TC ? 'ei' : 'i', c]); piers.push([c + TSH - 0.8, c + TSH + 0.8, c === TC ? 'ei' : 'i', c]); }
  piers.push([TC - 6.5, TC - 4.9, 'eo', TC], [TC + 4.9, TC + 6.5, 'eo', TC]);
  piers.sort((a, b) => a[0] - b[0]);
  for (const [x0, x1, k] of piers) pier(K, F, U(x0), U(x1), k === 'ei' ? 1.6 : TSD + 0.2, k[0] === 'e');
  let x = XW;
  for (let i = 0; i <= piers.length; i++) {
    const nx = i < piers.length ? piers[i][0] : XE, u0 = U(x), u1 = U(nx);
    const prev = piers[i - 1], next = piers[i];
    if (prev && next && prev[3] === next[3] && prev[2] === next[2] && prev[2] !== 'eo') {
      if (prev[3] === TC) { // main doors under the entrance tower
        // glass: null, no frame: the interior draws the two glass door pairs, transom and mullion in this plane
        sec(K, F, u0, u1, 0, FL[1], 'concA', [{ u0, u1, v0: 0, v1: FAS0, depth: 1.4, glass: null, recessMat: 'concA', noSillFace: true }]);
        slab(K, 'metal', F, u0 + 0.1, u1 - 0.1, 2.55, 2.62, -1.38, -1.3);
      } else colonnade(K, F, u0, u1);
    } else if (prev && next && (prev[2] === 'eo' || next[2] === 'eo')) { // recessed brick vestibules either side of the doors
      sec(K, F, u0, u1, 0, FL[1], 'concA', [{ u0, u1, v0: 0, v1: FAS0, depth: 2.8, glass: null, recessMat: 'brickD', noSillFace: true }]);
      const um = (u0 + u1) / 2;
      sec(K, F, u0, u1, 0, FAS0, 'brickD', [{ u0: um - 0.55, u1: um + 0.55, v0: 0, v1: 2.4, depth: 0.1, glass: 'door', frame: 'metal', fw: 0.05, tran: [0.85], recessMat: 'concD', noSillFace: true }], -2.8);
      slab(K, 'light', F, um - 0.25, um + 0.25, FAS0 - 0.04, FAS0, -2.6, -2.1, []);
    } else if (u1 - u0 > 0.3) colonnade(K, F, u0, u1);
    if (i < piers.length) x = piers[i][1];
  }
  // fascia beam along the arcade (tower soffits above the door / glass bays)
  for (let i = 0; i + 1 < cuts.length; i += 2) slab(K, 'concA', F, cuts[i], cuts[i + 1], FAS0, FL[1], 0, 0.55, []);
  for (let i = 0; i + 1 < cuts.length; i += 2) slab(K, 'concD', F, cuts[i], cuts[i + 1], FAS0 - 0.08, FAS0, 0, 0.5, []); // shadow line under the beam
  for (const c of TS) slab(K, 'concA', F, U(c - TSH), U(c + TSH), FAS0, FL[1], 0, TSD, []);
}

function north(K, F) {
  const U = F.U, xs = [155.2, 153.45, 151.7, 149.95];
  xs.push(...centred(TN[0] + TNH, TN[1] - TNH, 5), ...centred(TN[1] + TNH, TN[2] - TNH, 12), ...centred(TN[2] + TNH, TN[3] - TNH, 5));
  for (let k = 0; k < 5; k++) xs.push(212.9 + k * SP);
  const cuts = [0, ...[...TN].reverse().flatMap((c) => [U(c + TNH), U(c - TNH)]), F.L]; // u runs west on the north face
  for (let i = 0; i < cuts.length; i += 2) {
    const u0 = cuts[i], u1 = cuts[i + 1], low = i === 4; // the span between the 2nd and 3rd towers sits on the low block
    brickFace(K, F, u0, u1, low ? LBH : 0, BR1, xs.map(U).filter((u) => u > u0 && u < u1), { minV: low ? LBH : 0 });
  }
  for (const c of TN) tower(K, F, U(c), TNH, TND, 0, TT);
  // doors at the foot of the end towers' east sides (service), small canopy
  for (const c of [TN[0], TN[3]]) {
    const u = U(c) - TNH - 1.2;
    sec(K, F, u - 0.9, u + 0.9, 0, 2.7, 'door', [], 0.01);
    slab(K, 'conc', F, u - 1.2, u + 1.2, 2.7, 2.9, 0, 1.2, []);
  }
  // low block (one storey, brick, glazed bays, precast coping)
  const [x0, z0, x1, z1] = LB, G = face([x1, z0], [x0, z0], [0, -1]), Gw = face([x0, z0], [x0, z1 - TND], [-1, 0]), Ge = face([x1, z1 - TND], [x1, z0], [1, 0]);
  const wins = centred(0, G.L, 7);
  sec(K, G, 0, G.L, 0, LBH, 'brick', wins.map((u, i) => (i === 3
    ? { u0: u - 1.0, u1: u + 1.0, v0: 0, v1: 2.8, depth: 0.25, glass: 'door', frame: 'metal', fw: 0.06, mull: [0.5], tran: [0.85], recessMat: 'conc', noSillFace: true }
    : { u0: u - 0.9, u1: u + 0.9, v0: 0.9, v1: 3.3, depth: 0.2, glass: 'glass', frame: 'frame', fw: 0.05, mull: [0.5], recessMat: 'brick' })));
  FARS.push({ F: G, u0: 0, u1: G.L, y0: 0, y1: LBH, centres: [] });
  for (const S of [Gw, Ge]) { sec(K, S, 0, S.L, 0, LBH, 'brick'); FARS.push({ F: S, u0: 0, u1: S.L, y0: 0, y1: LBH, centres: [] }); }
  const R = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  K.parapet('conc', offsetRing(R, 0.05), LBH - 0.45, LBH + 0.15, 0.3);
  K.cap('roof', R, LBH - 0.1, 0.25);
}

function ends(K, F) {
  // east end: strips on the long faces, blank brick on the short returns; west: strips except where the link abuts
  for (const k of ['E1', 'E2', 'E4', 'E5', 'R1', 'R4', 'W1', 'W5']) brickFace(K, F[k], 0, F[k].L, 0, BR1, centred(0, F[k].L));
  for (const k of ['R2', 'R3', 'W2', 'W4']) brickFace(K, F[k], 0, F[k].L, 0, BR1, []);
  // E3: the narrow east bump is a stair: one strip, a service door at grade
  brickFace(K, F.E3, 0, F.E3.L, 0, BR1, [F.E3.L / 2], { minV: FL[1] });
  sec(K, F.E3, F.E3.L / 2 - 0.9, F.E3.L / 2 + 0.9, 0, 2.7, 'door', [], 0.01);
  slab(K, 'conc', F.E3, F.E3.L / 2 - 1.2, F.E3.L / 2 + 1.2, 2.7, 2.9, 0, 1.0, []);
  // W3 (x = 139): doors into the link's open passage at grade, strips only above the link roof
  const W3 = F.W3, uz = (z) => W3.U(z), dz = [75.2, 82.6].map(uz);
  const ops = dz.map((u) => ({ u0: u - 1.0, u1: u + 1.0, v0: 0, v1: 2.8, depth: 0.25, glass: 'door', frame: 'metal', fw: 0.06, mull: [0.5], tran: [0.85], recessMat: 'conc', noSillFace: true }));
  for (const uc of centred(0, W3.L)) ops.push(...stripOps(uc, 16.0));
  sec(K, W3, 0, W3.L, 0, BR1, 'brick', ops);
  FARS.push({ F: W3, u0: 0, u1: W3.L, y0: LTOP, y1: BR1, centres: [] });
}

// ------------------------------------------------------------------------------------------------ Wetherill link
function link(K) {
  // open ground passage x LXP..LX1 (columns), enclosed west bay with glass; fin walls above on both long faces
  const N = face([LX1, LZ0], [LX0, LZ0], [0, -1]), S = face([LX0, LZ1], [LX1, LZ1], [0, 1]);
  for (const F of [N, S]) {
    const up = F.U(LXP); // u of the bay / passage split
    const west = F === N ? [up, F.L] : [0, up], pass = F === N ? [0, up] : [up, F.L];
    // west bay: projects 0.8 m, deep frames; ground glazing + doors
    const D = 0.8;
    sec(K, F, west[0], west[1], 0, LG, 'conc', [{ u0: west[0] + 0.4, u1: west[1] - 0.4, v0: 0, v1: LG - 0.4, depth: 1.2, glass: 'glassG', frame: 'frame', fw: 0.06, mull: [0.2, 0.4, 0.6, 0.8], tran: [0.7], recessMat: 'conc', noSillFace: true }]);
    finWall(K, F, west[0], west[1], LF, LH, D, 1.5, 0.36, 1.0);
    slab(K, 'fin', F, west[0], west[1], LG, LF, 0, D, []);
    slab(K, 'fin', F, west[0], west[1], LH, LTOP + 0.4, -0.3, D + 0.05, []);
    // passage bays: fascia beam on the open passage, fins above
    finWall(K, F, pass[0], pass[1], LF, LH, 0, 0.95, 0.24, 0.8);
    slab(K, 'fin', F, pass[0], pass[1], LG, LF, -0.3, 0.3, []);
    slab(K, 'fin', F, pass[0], pass[1], LH, LTOP + 0.4, -0.3, 0.35, []);
    // returns of the projecting bay
    slab(K, 'fin', F, F === N ? up : up - 0.3, F === N ? up + 0.3 : up, LG, LTOP + 0.4, 0, D, []);
  }
  // passage: soffit, square columns, ceiling lights; enclosed bay east wall in the passage
  K.box('concD', LXP, LG - 0.02, LZ0 - 0.3, LX1, LG, LZ1 + 0.3, { s: 0.5, skip: ['top'] });
  for (const x of [129.4, 134.2]) for (const z of [LZ0 + 0.6, (LZ0 + LZ1) / 2, LZ1 - 0.6]) K.box('conc', x - 0.35, 0, z - 0.35, x + 0.35, LG, z + 0.35, { s: 0.5, skip: ['bottom', 'top'] });
  for (const x of [127.5, 131.8, 136.5]) for (const z of [74.5, 79.0, 83.5]) K.box('light', x - 0.3, LG - 0.06, z - 0.3, x + 0.3, LG - 0.02, z + 0.3, { skip: ['top'] });
  const E = face([LXP, LZ0], [LXP, LZ1], [1, 0]);
  sec(K, E, 0, E.L, 0, LG, 'conc', [
    { u0: 1.5, u1: 7.5, v0: 0, v1: 3.2, depth: 0.15, glass: 'glassG', frame: 'frame', fw: 0.06, mull: [0.25, 0.5, 0.75], tran: [0.75], recessMat: 'conc', noSillFace: true },
    { u0: 8.6, u1: 10.6, v0: 0, v1: 2.8, depth: 0.15, glass: 'door', frame: 'metal', fw: 0.06, mull: [0.5], recessMat: 'conc', noSillFace: true },
    { u0: 11.7, u1: 15.6, v0: 0, v1: 3.2, depth: 0.15, glass: 'glassG', frame: 'frame', fw: 0.06, mull: [0.33, 0.66], tran: [0.75], recessMat: 'conc', noSillFace: true }]);
  // roof: deck, parapet, the dark rectangular curb seen on the aerial
  const R = [[LX0, LZ0], [LX1, LZ0], [LX1, LZ1], [LX0, LZ1]];
  K.cap('roof', R, LTOP - 0.1, 0.25);
  for (const [x0, z0, x1, z1] of [[124.4, 75.0, 136.0, 75.4], [124.4, 82.6, 136.0, 83.0], [124.4, 75.0, 124.8, 83.0], [135.6, 75.0, 136.0, 79.0]]) K.box('roofD', x0, LTOP - 0.1, z0, x1, LTOP + 0.15, z1, { skip: ['bottom'] });
  K.box('mech', 130.0, LTOP - 0.1, 77.0, 132.4, LTOP + 1.1, 79.2, { skip: ['bottom'] });
}
// vertical precast fins (width fw, depth fd) at pitch p over glass + dark spandrels, from y0 to y1, front plane at D
function finWall(K, F, u0, u1, y0, y1, D, p, fw, fd) {
  const n = Math.max(1, Math.round((u1 - u0) / p)), q = (u1 - u0) / n, ops = [];
  const fl = [y0, y0 + 2.9, y0 + 5.8, y1];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const a = u0 + i * q + fw / 2, b = u0 + (i + 1) * q - fw / 2;
    ops.push({ u0: a, u1: b, v0: fl[k] + 0.35, v1: fl[k + 1], depth: 0.05, glass: 'glassL', frame: 'black', fw: 0.04, recessMat: 'spand' });
  }
  sec(K, F, u0, u1, y0, y1, 'spand', ops, D - fd);
  for (let i = 0; i <= n; i++) {
    const u = u0 + i * q;
    slab(K, 'fin', F, Math.max(u0, u - fw / 2), Math.min(u1, u + fw / 2), y0, y1, D - fd - 0.05, D, []);
  }
}

// ------------------------------------------------------------------------------------------------ roof
const AHU = [[144.4, 148.2], [171.5, 175.0], [197.4, 201.0], [221.0, 224.7]], AHZ = [[64.2, 72.7], [83.5, 92.6]];
function roof(K) {
  K.parapet('conc', offsetRing(FP, 0.06), BR1, COP, 0.45);
  K.cap('roof', FP, DECK, 0.12);
  // membrane laps / seams (aerial grid)
  for (const x of [152.2, 161.3, 170.0, 179.0, 188.0, 197.0, 206.0, 215.2]) K.box('roofD', x - 0.12, DECK, ZN + 0.6, x + 0.12, DECK + 0.03, ZS - 0.6, { skip: ['bottom'] });
  K.box('roofD', XW + 0.6, DECK, 77.9, XE - 0.6, DECK + 0.03, 78.2, { skip: ['bottom'] });
  // penthouse: concrete walls with louvre bands, membrane top
  const PH = [175.0, 75.6, 198.0, 87.5], PT = DECK + 4.4;
  const [px0, pz0, px1, pz1] = PH;
  for (const F of [face([px0, pz1], [px1, pz1], [0, 1]), face([px1, pz0], [px0, pz0], [0, -1]), face([px1, pz1], [px1, pz0], [1, 0]), face([px0, pz0], [px0, pz1], [-1, 0])]) {
    const ops = centred(0, F.L, Math.max(1, Math.floor(F.L / 5.5))).map((u) => ({ u0: u - 1.6, u1: u + 1.6, v0: DECK + 1.0, v1: PT - 0.8, depth: 0.08, glass: 'grille', frame: 'frame', fw: 0.05, tran: [0.2, 0.4, 0.6, 0.8], recessMat: 'conc' }));
    sec(K, F, 0, F.L, DECK, PT, 'conc', ops);
  }
  K.band('conc', [[px0, pz0], [px1, pz0], [px1, pz1], [px0, pz1]], PT - 0.3, PT + 0.15, 0.08);
  K.cap('mech', [[px0, pz0], [px1, pz0], [px1, pz1], [px0, pz1]], PT, 0.25);
  K.box('mech', 184.0, PT, 80.0, 186.4, PT + 1.0, 82.0, { skip: ['bottom'] });
  // air handlers (light grey boxes) with rows of lab exhaust fans beside them
  AHU.forEach(([x0, x1], i) => {
    for (const [z0, z1] of AHZ) {
      K.box('mech', x0, DECK, z0, x1, DECK + 2.2, z1, { skip: ['bottom'] });
      K.box('metal', x0 + 0.3, DECK + 2.2, z0 + 0.6, x1 - 0.3, DECK + 2.45, z0 + 2.2, { skip: ['bottom'] });
      const sides = i === 0 ? [1] : i === 3 ? [-1] : [-1, 1];
      for (const sd of sides) {
        const xc = sd > 0 ? x1 + 1.25 : x0 - 1.25;
        for (const dx of [-0.55, 0.55]) for (let z = z0 + 0.6; z < z1 - 0.3; z += 1.15) fan(K, xc + dx, z);
      }
    }
  });
  // north tower tops: louvred hoods (aerial white bumps)
  for (const c of TN) K.box('mech', c - 1.1, COP - 0.2, ZN - 0.9, c + 1.1, TT + 0.6, ZN + 0.9, { skip: ['bottom'] });
  // vent stacks
  for (const [x, z] of [[150, 78], [163, 70], [163, 86], [206, 70], [206, 86], [217, 78], [191.5, 72], [191.5, 91]]) K.cyl('mech', x, z, 0.22, DECK, DECK + 2.4, 8);
}
function fan(K, x, z) {
  K.box('mech', x - 0.36, DECK, z - 0.36, x + 0.36, DECK + 0.5, z + 0.36, { skip: ['bottom'] });
  K.cyl('metal', x, z, 0.24, DECK + 0.5, DECK + 1.5, 8, { caps: false });
  K.cyl('metal', x, z, 0.3, DECK + 1.5, DECK + 1.7, 8, { r1: 0.12 });
}

// ------------------------------------------------------------------------------------------------ site (north of z 99 only)
function site(K) {
  PAVED = trackPaving(K, ['walk']); // grass tufts stay off the paving
  // entrance forecourt and the link passage (concrete walks), hedged mulch beds along the arcade
  K.box('walk', TC - 7.2, 0, ZS, TC + 7.2, 0.045, 99.0, { s: 0.25, skip: ['bottom'] });
  K.box('walk', TC - 1.12, 0, ZS - 1.42, TC + 1.12, 0.045, ZS, { s: 0.25, skip: ['bottom'] }); // main door recess floor
  K.box('walk', LX0, 0, LZ1, LX1 + 0.01, 0.045, 99.0, { s: 0.25, skip: ['bottom'] });
  K.box('walk', LXP, 0, LZ0, LX1, 0.045, LZ1, { s: 0.25, skip: ['bottom'] });
  K.box('walk', LX0 + 0.6, 0, 57.5, XW - 0.3, 0.045, LZ0, { s: 0.25, skip: ['bottom'] });
  K.box('walk', XL, 0, 88.3, XW, 0.045, ZS, { s: 0.25, skip: ['bottom'] });
  const beds = [[XW, 156.0], [161.0, 169.1], [174.1, TC - 7.2], [TC + 7.2, 194.9], [199.9, 207.9], [212.9, XE]];
  for (const [x0, x1] of beds) {
    K.box('mulch', x0, 0, ZS, x1, 0.06, 98.8, { skip: ['bottom'] });
    // low clipped yew hedge in front of the arcade glazing (photos fl-64939800 / 64939399)
    hedge(K, 'yew', x0 + 0.35, 96.95, x1 - 0.35, 98.45, 0.05, 0.95, 0.16);
  }
  // north face: low foundation planting either side of the low block
  for (const [x0, x1] of [[XW + 1, 156.0], [212.0, XE - 1]]) bushRow(K, 'shrub', x0, x1, ZN - 0.9, 0, { pitch: 1.35, rx: 0.68, h: 0.8, seed: x0 });
}

// ------------------------------------------------------------------------------------------------ near / far kits
function nearKit(M) {
  const K = new Kit(M), F = faces();
  south(K, F.S); north(K, F.N); ends(K, F);
  roof(K); link(K); site(K);
  return K;
}
function farKit(M) {
  const K = new Kit(M);
  for (const { F, u0, u1, y0, y1, centres } of FARS) {
    // strip runs get the strip texture (aligned to the strip centres), blank brick between
    const runs = [];
    if (centres.length) runs.push([centres[0] - SP / 2, centres[centres.length - 1] + SP / 2]);
    let u = u0;
    const quad = (B, a, b, ya, yb, uv) => B.q(F.P(a, ya), F.P(b, ya), F.P(b, yb), F.P(a, yb), 1, 1, uv);
    for (const [a, b] of runs) {
      if (a > u + 1e-3) quad(K.b('farB'), u, a, y0, y1);
      const ua = (a - centres[0]) / SP + 0.5, ub = (b - centres[0]) / SP + 0.5;
      quad(K.b('farS'), a, b, y0, y1, [[ua, y0 / COP], [ub, y0 / COP], [ub, y1 / COP], [ua, y1 / COP]]);
      u = b;
    }
    if (u < u1 - 1e-3) quad(K.b('farB'), u, u1, y0, y1);
  }
  const S = faces().S;
  K.b('farG').q(S.P(0, 0, 0.02), S.P(S.L, 0, 0.02), S.P(S.L, FAS0, 0.02), S.P(0, FAS0, 0.02));
  K.box('farC', XW, FAS0, ZS, XE, FL[1], ZS + 0.3, { skip: ['bottom'] });
  for (const c of TS) K.box('farC', c - TSH, 0, ZS - 0.3, c + TSH, TT, ZS + TSD, { skip: ['bottom'] });
  for (const c of TN) K.box('farC', c - TNH, 0, ZN - TND, c + TNH, TT, ZN + 0.3, { skip: ['bottom'] });
  K.band('farC', FP, BR1, COP, 0.06, { bottom: false });
  K.cap('farR', FP, COP - 0.4, 0.1);
  K.box('farR', LB[0], 0, LB[1], LB[2], LBH, LB[3], { skip: ['bottom'] });
  K.box('farC', LX0, 0, LZ0, LX1, LTOP + 0.4, LZ1, { skip: ['bottom'] });
  K.box('farC', 175.0, DECK, 75.6, 198.0, DECK + 4.4, 87.5, { skip: ['bottom'] });
  for (const [x0, x1] of AHU) for (const [z0, z1] of AHZ) K.box('farC', x0, DECK, z0, x1, DECK + 2.2, z1, { skip: ['bottom'] });
  return K;
}
function farMats(M) {
  const Std = M.brick.constructor;
  return {
    ...M,
    farS: hasDOM ? new Std({ map: farStripTex(), roughness: 0.9, side: 2 }) : flat(0x8a6150),
    farB: flat(FAR_COL.brick, { roughness: 0.95 }),
    farC: flat(FAR_COL.conc, { roughness: 0.9 }),
    farG: flat(FAR_COL.glass, { roughness: 0.3, metalness: 0.4 }),
    farR: flat(FAR_COL.roof, { roughness: 0.95 }),
  };
}

// ------------------------------------------------------------------------------------------------ props, solids
function inst(proto, items) {
  const out = [], Q = new Quaternion(), E = new Euler(), Mx = new Matrix4(), P = new Vector3(), S = new Vector3();
  if (!items.length) return out;
  for (const [key, geos] of Object.entries(proto)) {
    const geo = mergeGeometries(geos.map((g) => { const c = g.index ? g.toNonIndexed() : g.clone(); for (const a of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(a)) c.deleteAttribute(a); if (!c.attributes.uv) c.setAttribute('uv', new Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2)); return c; }));
    const m = new InstancedMesh(geo, MATS[key](), items.length); m.castShadow = m.receiveShadow = true; m.name = ID + ':' + key;
    items.forEach((it, i) => { E.set(0, it.yaw || 0, 0); Q.setFromEuler(E); Mx.compose(P.set(it.x, it.y ?? 0, it.z), Q, S.setScalar(it.s || 1)); m.setMatrixAt(i, Mx); if (key === 'tint') m.setColorAt(i, it.color || new Color(0x884422)); });
    m.instanceMatrix.needsUpdate = true; out.push(m);
  }
  return out;
}
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

// ---- walk-in interior (lib/alt-academic-core-brown-interior.js): main entrance, corridors 1H02 / 1H01 / 1H03, BRWN 1154 ----
// The interior frame is the world frame (origin [0, 0], yaw 0, baseY 0). Collider changes for the bake: the FP solid is clipped
// to x <= 172 and x >= 201; the zone between (IZ) is cut on a grid of the rooms' and openings' edges (cutZone), the rooms'
// floors, walls, tiers and furniture come from the dry pass; the centre south tower's solid is split into its two piers and
// a lintel over the door bay (from FAS0), so the recess is open to the doors.
const IZ = [172.0, ZN, 201.0, ZS];
// Sutherland-Hodgman: the part of ring P with s * (p[ax] - c) >= 0
function clipHalf(P, ax, c, s) {
  const out = [], ins = (p) => s * (p[ax] - c) >= -1e-9;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], ia = ins(a), ib = ins(b);
    if (ia) out.push(a);
    if (ia !== ib) { const t = (c - a[ax]) / (b[ax] - a[ax]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
// zone Z (x0, z0, x1, z1) cut on a grid: solid where no room is, a projectile proxy (proxyFrom 0, noNav) over each room's
// ceiling up to the coping; over each opening a floor (0 .. FY) and a proxy from its head
function cutZone(Z) {
  const [X0, Z0, X1, Z1] = Z, hit = (r) => r[0] < X1 - 1e-6 && r[2] > X0 + 1e-6 && r[1] < Z1 - 1e-6 && r[3] > Z0 + 1e-6;
  const rooms = BROWN_ROOMS.filter(hit), holes = BROWN_HOLES.filter(hit), all = [...rooms, ...holes];
  const uniq = (v, a, b) => [...new Set(v.map((x) => Math.round(Math.min(b, Math.max(a, x)) * 1000) / 1000))].sort((p, q) => p - q);
  const xs = uniq([X0, X1, ...all.flatMap((r) => [r[0], r[2]])], X0, X1), zs = uniq([Z0, Z1, ...all.flatMap((r) => [r[1], r[3]])], Z0, Z1);
  const inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
  const key = (x, z) => {
    const h = holes.find((r) => inR(r, x, z));
    if (h) return `D${h[4]}`;
    const r = rooms.find((q) => inR(q, x, z));
    return r ? `O${r[4]}` : 'S';
  };
  // runs along x per row, merged down the rows while the run and its key repeat
  let open = new Map();
  const runs = [];
  for (let j = 0; j + 1 < zs.length; j++) {
    const zc = (zs[j] + zs[j + 1]) / 2, row = [];
    for (let i = 0; i + 1 < xs.length; i++) {
      const k = key((xs[i] + xs[i + 1]) / 2, zc), last = row[row.length - 1];
      if (last && last.k === k && last.x1 === xs[i]) last.x1 = xs[i + 1];
      else row.push({ k, x0: xs[i], x1: xs[i + 1] });
    }
    const next = new Map();
    for (const r of row) {
      const id = `${r.k}|${r.x0}|${r.x1}`, prev = open.get(id);
      if (prev) { prev.z1 = zs[j + 1]; next.set(id, prev); } else { const n = { ...r, z0: zs[j], z1: zs[j + 1] }; runs.push(n); next.set(id, n); }
    }
    open = next;
  }
  const P = { proxyFrom: 0, noNav: true }, out = [];
  for (const { k, x0, x1, z0, z1 } of runs) {
    const poly = rect(x0, z0, x1, z1);
    if (k === 'S') out.push({ poly, baseY: 0, topY: COP, surface: 'concrete' });
    else if (k[0] === 'D') out.push({ poly, baseY: 0, topY: BI.FY }, { poly, baseY: Number(k.slice(1)), topY: COP, ...P });
    else out.push({ poly, baseY: Number(k.slice(1)) + 0.1, topY: COP, ...P });
  }
  return out;
}
// colliders, lights and nav from a dry pass of the plan at load; the geometry (and the instanced seats) is built lazily
function interiorParts() {
  const frame = { origin: [0, 0], yaw: 0, baseY: 0, name: 'brown-interior' };
  const DK = createInterior({ ...frame, dry: true });
  runPlan(brownPlan(DK, true));
  const dk = DK.finish();
  const IM = brownInteriorMats();
  let building = null;
  const build = () =>
    (building ??= (async () => {
      const IK = createInterior({ ...frame, meshOnly: true, materials: IM });
      const res = await runPlan(brownPlan(IK, false), 4);
      IK.finish();
      // openings whose glass / frames / reveals the shell draws use the invisible 'none' material: drop those meshes
      for (const o of [...IK.group.children]) if (o.isMesh && o.material?.visible === false) { IK.group.remove(o); o.geometry.dispose(); }
      for (const s of brownSeats(res.seats, IM.chairV)) IK.group.add(s);
      let tris = 0;
      IK.group.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = false; // no sun shadow inside (the shell casts none)
        o.receiveShadow = false;
        const g = o.geometry;
        tris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
      });
      IK.group.userData.tris = Math.round(tris);
      return { group: IK.group };
    })());
  // the loader shows the built interior when the entrance is in view within `see`: the door hole would show the void behind
  // it otherwise, so see = radius (documented in layout-spec.md)
  const interior = {
    anchor: [186.0, 80.0],
    radius: 120,
    show: 25,
    see: 120,
    entrances: [[TC, ZS, 1.2]],
    warm: [...brownWarm(), IM],
    build,
  };
  const hazeBoxes = dk.interiorBoxes.map(({ min, max }) => ({
    c: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
    h: [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2],
    yaw: 0,
  }));
  return {
    solids: dk.solids,
    boxes: dk.boxes,
    lights: dk.lights,
    interiorBoxes: dk.interiorBoxes,
    hazeBoxes,
    navOpen: [...dk.navOpen, [TC, 98.5, TC, 92.0, 1.8]],
    interior,
  };
}

function solids() {
  const S = [
    { poly: clipHalf(FP, 0, IZ[0], -1), baseY: 0, topY: COP, surface: 'concrete' },
    { poly: clipHalf(FP, 0, IZ[2], 1), baseY: 0, topY: COP, surface: 'concrete' },
    ...cutZone(IZ),
  ];
  for (const c of TS) {
    if (c !== TC) { S.push({ poly: rect(c - TSH - 0.8, ZS - 0.1, c + TSH + 0.8, ZS + TSD + 0.2), baseY: 0, topY: TT, surface: 'concrete' }); continue; }
    // the entrance tower: two piers, the door bay open below the fascia
    const [e0, e1] = BI.ED;
    S.push({ poly: rect(c - TSH - 0.8, ZS - 0.1, e0, ZS + 1.6), baseY: 0, topY: TT, surface: 'concrete' });
    S.push({ poly: rect(e1, ZS - 0.1, c + TSH + 0.8, ZS + 1.6), baseY: 0, topY: TT, surface: 'concrete' });
    S.push({ poly: rect(e0, ZS - 0.1, e1, ZS + 1.6), baseY: FAS0, topY: TT, surface: 'concrete', noNav: true });
  }
  S.push({ poly: rect(TC - 6.5, ZS - 0.1, TC - 4.9, ZS + TSD + 0.2), baseY: 0, topY: 5.15, surface: 'concrete' }, { poly: rect(TC + 4.9, ZS - 0.1, TC + 6.5, ZS + TSD + 0.2), baseY: 0, topY: 5.15, surface: 'concrete' });
  for (const c of TN) S.push({ poly: rect(c - TNH, ZN - TND, c + TNH, ZN + 0.1), baseY: 0, topY: TT, surface: 'concrete' });
  S.push({ poly: rect(...LB), baseY: 0, topY: LBH + 0.15, surface: 'concrete' });
  S.push({ poly: rect(LX0, LZ0 - 0.8, LXP, LZ1 + 0.8), baseY: 0, topY: LTOP + 0.4, surface: 'concrete' });
  S.push({ poly: rect(LXP, LZ0 - 0.3, LX1, LZ1 + 0.3), baseY: LG, topY: LTOP + 0.4, surface: 'concrete', noNav: true, noProxy: true });
  for (const x of [129.4, 134.2]) for (const z of [LZ0 + 0.6, (LZ0 + LZ1) / 2, LZ1 - 0.6]) S.push({ poly: rect(x - 0.35, z - 0.35, x + 0.35, z + 0.35), baseY: 0, topY: LG, surface: 'concrete' });
  return S;
}

export async function build(G = {}, zone) {
  void G; void zone; FARS = []; seed = 11;
  const M = mats();
  const nearK = nearKit(M), farK = farKit(farMats(M));
  packPlain(nearK, farK, /mulch|walk|light/);
  const near = nearK.group(ID + '-near'), far = farK.group(ID + '-far');
  for (const m of near.children) { m.receiveShadow = true; m.castShadow = !/mulch|walk|light/.test(m.name); }
  const racks = []; for (let x = 127.0; x <= 137.5; x += 0.9) racks.push({ x, z: 68.6, yaw: 0 });
  for (let x = 127.0; x <= 133.0; x += 0.9) racks.push({ x, z: 89.4, yaw: 0 });
  const bins = [{ x: TC - 0.0, z: 97.4 }, { x: 138.2, z: 69.5 }];
  const lamps = [{ x: 123.0, z: 68.4 }];
  for (const m of [...inst(PROTO.rack, racks), ...inst(PROTO.bin, bins), ...inst(PROTO.lamp, lamps)]) near.add(m);
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.position.set(C[0], 0, C[1]); group.add(pump);
  let instTris = 0, instDraws = 0;
  for (const m of near.children) if (m.isInstancedMesh) { instDraws++; const g = m.geometry; instTris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * m.count; }
  const stats = { tris: near.userData.tris + instTris, draws: near.userData.draws + instDraws, trisFar: far.userData.tris, drawsFar: far.userData.draws };
  group.userData.stats = stats;
  const IP = interiorParts();
  return {
    id: ID,
    replaces: ['way/117146480'],
    footprints: [FP],
    clear: [[[LX0, 57.5], [236.2, 57.5], [236.2, 99.0], [LX0, 99.0]]],
    group,
    noGrass: PAVED,
    solids: [...solids(), ...IP.solids],
    boxes: IP.boxes,
    navOpen: IP.navOpen,
    lights: IP.lights,
    interiorBoxes: IP.interiorBoxes,
    hazeBoxes: IP.hazeBoxes,
    interior: IP.interior,
    interiorFog: 0.1,
    view: { x: TC, z: 128, yaw: 0 },
    stats,
    update() {},
  };
}
