// Rawls Hall (RAWL, OSM way/117396593; Krannert School of Management, 2003, Goody Clancy). Hero module (alt/academic-core).
// Five storeys: a buff limestone block along State Street (storefront ground floor in stone frames, paired punched windows,
// one projecting sea-green glass bay, the "RAWLS HALL" entrance on the west end), a glass tower with horizontal sun fins on the
// Grant Street corner, tan brick with paired dark brick bands behind, and the signature curved "wave" roof: a silver standing-
// seam barrel that rises from a low north eave to a high south crest and curls into a cantilevered tip over a glass clerestory.
// The Krannert skybridge lands on the west brick wall (owned by krannert.js). World metres, x east, z south, y up, y=0 grade.
// Walk-in atrium (alt/academic-eng): the lobby behind the Grant Street door and the five-storey atrium under the wave roof are
// lib/alt-academic-eng-int-rawls.js (lazy interior). The two lobby storefronts and the door glass are 'veil_' buckets that hide
// once the interior is shown; the main roof cap and the shell solids leave the atrium open (slabSolids).
// The State Street strip storefronts (PN k=0..5, west of RAWLS_INT.LX1) are veiled too: the plan-based interior carves the
// ground-floor strip behind them (FMS floor plan RAWL).
import { packPlain } from './lib/alt-academic-core-pack.js';
import { rawlsInterior, RAWLS_INT } from './lib/alt-academic-eng-int-rawls.js';
import { Color, DoubleSide, MeshStandardMaterial, Group } from 'three';
import { Kit, pbr, flat, parallaxGlass, cv, ctex, hasDOM, shrubCluster, inPoly } from './lib/g3-southwest-kit.js';
import { lodPump } from './lib/g7-extras-kit.js';
import { buildWalkTrees } from '../env/trees.js';
import { walkTreeSolids } from './lib/alt-academic-core-conifer.js';

import { trackPaving } from './lib/alt-academic-core-nograss.js';
let PAVED = []; // this module's thin paving footprints (world), set in site(): loader `noGrass`
const ID = 'rawls', C = [362, 398], FAR = 250, TX = 'hifi/rawls/';
const YG = 4.9, FL = 3.92, YR = 20.6, YP = 21.3; // ground storey top, floor pitch, main roof deck, parapet top
const ZN = 378.4, XW = 331.7, XE = 387.0, ZNE = 379.65, XEE = 400.4; // State Street block
const GX = 323.2, GZ0 = 385.6, GZ1 = 393.4; // glass tower (Grant St corner)
const BX1 = 378.0, BZ1 = 404.1, YB = 23.6, GXW = 323.6, GXE = 377.6; // barrel hall walls; gable glass planes
const SX0 = 334.1, SX1 = 349.9, SZ1 = 421.7, YS = 17.8; // south-west four-storey block
const ZE = 385.0, RS = 21.4, RX0 = 322.0, RX1 = 379.4, RT = 0.6; // wave roof: north eave z, depth, x extent, thickness
const BAY = [333.0, 336.6]; // projecting green bay on the north face
const ER = [380.0, 384.0]; // entrance recess on the west end (z)
const PN0 = 342.6, PNP = 5.75; // State St window pairs: first centre, pitch
const GO = 0.5, GXO = GX - GO, GZO = GZ0 - GO, GXR = 326.6; // glass corner stands 0.5 m proud of the limestone; north glass return x
const FIN = 0.45, FROW = (YB - YG) / 19; // sunshade fin depth, fin / transom pitch
const KD = 423.1; // north curb of the Krannert Drive service road (OSM way/1103237492, centre z 426.2)
const KPL = [[324.4, 405.8, 329.4, 409.6, 0], [324.2, 416.2, 329.0, 420.4, 3]]; // raised tree planters in the court (ortho)

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const range = (n, f) => Array.from({ length: n }, (_, k) => f(k));
// OSM ring (world)
const FP = [[334.3, 421.7], [349.4, 421.6], [349.9, 411.0], [352.1, 410.1], [354.2, 414.0], [358.3, 413.2], [396.2, 401.4], [394.4, 395.1], [400.4, 394.8], [400.6, 387.9], [400.4, 379.7], [387.0, 379.6], [386.9, 378.1], [331.7, 378.7], [331.7, 382.4], [331.7, 385.1], [323.6, 385.6], [323.2, 397.2], [323.2, 398.9], [323.3, 401.3], [323.7, 404.1], [334.1, 404.0]];
// five-storey flat-roofed mass (State St block + east block + south-east wing; includes the area under the barrel)
const FR = [[XW, ZN], [XE, ZN], [XE, ZNE], [XEE, ZNE], [XEE, 394.8], [394.4, 395.1], [396.2, 401.4], [358.3, 413.2], [354.2, 414.0], [352.1, 410.1], [SX1, 411.0], [SX1, BZ1], [XW, BZ1]];
const SWB = rect(SX0, BZ1, SX1, SZ1);

// wave roof section: y of the top skin at s metres south of the north eave
const prof = (s) => (s <= 15.0 ? 24.6 + 3.9 * Math.sin((Math.PI / 2) * (s / 15.0)) : ((t) => 28.5 - 0.6 * t * t - 0.9 * t ** 4)((s - 15.0) / 6.4));
const yTop = (z) => prof(Math.max(0, Math.min(RS, z - ZE)));
const yUnder = (z) => yTop(z) - RT;
const RSEC = [0, 1.2, 2.6, 4.2, 6, 8, 10, 12, 13.6, 15, 16.6, 18, 19.2, 20.2, 20.9, 21.4];

// ---------------------------------------------------------------------------------------------------------------------------
function canvasMat(w, h, draw, { repeat = null, alpha = false, rough = 0.75, metal = 0, fallback = 0x777777, blend = false } = {}) {
  if (!hasDOM) return flat(fallback, { roughness: rough, metalness: metal });
  const c = cv(w, h), g = c.getContext('2d'); draw(g, w, h);
  const t = ctex(c); if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return new MeshStandardMaterial({ side: DoubleSide, map: t, alphaTest: alpha && !blend ? 0.5 : 0, transparent: blend, depthWrite: !blend, roughness: rough, metalness: metal });
}

function mats() {
  return {
    stone: pbr(TX + 'stone', { noRough: true, roughness: 0.82, ns: 0.6 }),
    brick: pbr(TX + 'brick', { ns: 0.8 }),
    walk: pbr('hifi/krannert/walk', { noNormal: true, noRough: true, roughness: 0.92 }),
    paving: pbr('hifi/krannert/paving', { noNormal: true, noRough: true, roughness: 0.9 }),
    dbrick: flat(0x6a5849, { roughness: 0.9 }),
    plinth: flat(0x5d5a56, { roughness: 0.55 }),
    glass: parallaxGlass({ color: 0xa6b8c0, room: [2.4, FL, 5], lit: 0.18, blinds: 0.45, strength: 0.4, fresnel: 1.6, envMapIntensity: 2.6, seed: 21, name: 'rawls_glass', metalness: 0.2 }),
    sglass: parallaxGlass({ color: 0x7f949c, room: [3.0, YG, 7], lit: 0.45, blinds: 0.1, strength: 0.8, seed: 22, name: 'rawls_sglass' }),
    cwglass: flat(0x8ea4ae, { roughness: 0.2, metalness: 0.3 }),
    dglass: flat(0x1d2529, { roughness: 0.08, metalness: 0.7 }),
    green: flat(0x6c8582, { roughness: 0.45, metalness: 0.35 }),
    gframe: flat(0x4f625f, { roughness: 0.45, metalness: 0.4 }),
    cwframe: flat(0xbfc7c9, { roughness: 0.35, metalness: 0.6 }),
    fin: flat(0xeef1f1, { roughness: 0.4, metalness: 0.15, extra: { emissive: new Color(0x2a2d2e) } }),
    rfascia: flat(0xeef0ef, { roughness: 0.3, metalness: 0.4 }),
    soffit: flat(0xd5d7d4, { roughness: 0.7 }),
    roofm: flat(0xc8c6c0, { roughness: 0.95 }),
    cop: flat(0xd6cdbb, { roughness: 0.7 }),
    mech: flat(0xb2b6b6, { roughness: 0.5, metalness: 0.4 }),
    steel: flat(0xa5a9ad, { roughness: 0.35, metalness: 0.8 }),
    pole: flat(0x1c1d1f, { roughness: 0.55, metalness: 0.5 }),
    light: flat(0xfff6e2, { roughness: 0.4, extra: { emissive: new Color(0xfff0cc), emissiveIntensity: 0.7 } }),
    soil: flat(0x3e2b20, { roughness: 1 }),
    shrub: flat(0x3f5d2d, { roughness: 0.9 }),
    shrubD: flat(0x2c4527, { roughness: 0.9 }),
    shrubR: flat(0x9a2f3a, { roughness: 0.9 }),
    shrubG: flat(0x6f7f45, { roughness: 0.95 }),
    bench: flat(0x6b4f36, { roughness: 0.8 }),
    // standing seams run down the curve (u = x / 0.6 m)
    rmetal: canvasMat(64, 16, (g, w, h) => {
      g.fillStyle = '#d3d7d8'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#a3a9ac'; g.fillRect(0, 0, 3, h); g.fillStyle = '#eceeef'; g.fillRect(3, 0, 2, h);
    }, { rough: 0.32, metal: 0.55, fallback: 0xd3d7d8 }),
    louvre: canvasMat(32, 64, (g, w, h) => {
      g.fillStyle = '#4a4f50'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) { g.fillStyle = '#9ea4a4'; g.fillRect(0, i * 4, w, 2); }
    }, { fallback: 0x6a6f70, metal: 0.4 }),
    sign: canvasMat(1024, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.fillStyle = '#5e574d'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 96px Georgia, "Times New Roman", serif';
      const txt = 'RAWLS  HALL', sp = 74; [...txt].forEach((c, i) => g.fillText(c, w / 2 + (i - (txt.length - 1) / 2) * sp, h / 2 + 4));
    }, { alpha: true, blend: true, fallback: 0x5e574d }),
  };
}

// far LOD: one window bay per facade type
function farMats() {
  const bay = (wall, kind, pitch, { hw: shw = 0.42, cc: scc = 0.68, wh = 2.35, sw = 3.0 } = {}) => canvasMat(64, 512, (g, w, h) => {
    const Y = (y) => h * (1 - y / YP), X = (u) => w * (u / pitch + 0.5);
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    if (kind === 'stone') { g.fillStyle = '#2e3a40'; g.fillRect(X(-sw / 2), Y(4.25), X(sw / 2) - X(-sw / 2), Y(0.45) - Y(4.25)); }
    else { g.fillStyle = '#34414a'; for (const c of [-0.72, 0.72]) g.fillRect(X(c - 0.6), Y(3.8), X(0.6) - X(-0.6), Y(1.2) - Y(3.8)); }
    g.fillStyle = '#3b4850';
    for (let f = 1; f <= 4; f++) {
      const y0 = YG + (f - 1) * FL + 0.95, hw = kind === 'stone' ? shw : 0.6, cc = kind === 'stone' ? scc : 0.72, hh = kind === 'stone' ? wh : 2.35;
      for (const c of [-cc, cc]) g.fillRect(X(c - hw), Y(y0 + hh), X(hw) - X(-hw), Y(y0) - Y(y0 + hh));
    }
    g.fillStyle = '#5d5a56'; g.fillRect(0, Y(0.45), w, h - Y(0.45));
  }, { fallback: 0xb9b0a0 });
  return {
    fstone: bay('#cfc5b2', 'stone', 4.6), fstoneN: bay('#cfc5b2', 'stone', PNP, { hw: 0.64, cc: 0.84, wh: 2.6, sw: 3.9 }),
    fbrick: bay('#c3b39c', 'brick', 5.0), fplain: flat(0xcfc5b2), fbplain: flat(0xc3b39c),
    fglass: flat(0x9cb1bc, { roughness: 0.25, metalness: 0.15 }), froof: flat(0xc8c6c0), fmetal: flat(0xd3d7d8, { roughness: 0.35, metalness: 0.5 }), fgreen: flat(0x6c8582),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// facade orientation: returns a,b so that Kit.wall never swaps them (u measured from a along t = (n.z, -n.x))
function orient(p, q, n) {
  const t = [n[1], -n[0]]; let a = p, b = q;
  if ((q[0] - p[0]) * t[0] + (q[1] - p[1]) * t[1] < 0) { a = q; b = p; }
  return { a, b, n, t, L: Math.hypot(q[0] - p[0], q[1] - p[1]), u: (x, z) => (x - a[0]) * t[0] + (z - a[1]) * t[1] };
}
const at = (F, w) => (Math.abs(F.n[0]) < 0.5 ? F.u(w, F.a[1]) : F.u(F.a[0], w));
const span = (F, w0, w1) => { const a = at(F, w0), b = at(F, w1); return { u0: Math.min(a, b), u1: Math.max(a, b) }; };
// outward unit normal of segment a-b of a ring
function outN(ring, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); let n = [-dz / L, dx / L];
  if (inPoly((a[0] + b[0]) / 2 + n[0] * 0.3, (a[1] + b[1]) / 2 + n[1] * 0.3, ring)) n = [-n[0], -n[1]];
  return n;
}
const upY = (f) => YG + (f - 1) * FL + 0.95; // sill of the upper-floor windows (f = 1..4)
// stone facade openings (u-space)
const swin = (u, y0, hw = 0.52, h = 2.4) => ({ u0: u - hw, u1: u + hw, v0: y0, v1: y0 + h, depth: 0.24, glass: 'glass', frame: 'gframe', fw: 0.055, tran: [0.8] });
const store = (u, w = 3.0) => ({ u0: u - w / 2, u1: u + w / 2, v0: 0.45, v1: 4.25, depth: 0.3, glass: 'sglass', frame: 'gframe', fw: 0.08, mull: [0.5], tran: [0.76] });
// brick facade openings (u-space)
const bwin = (u, y0, h = 2.4) => ({ u0: u - 0.6, u1: u + 0.6, v0: y0, v1: y0 + h, depth: 0.2, glass: 'glass', frame: 'gframe', fw: 0.06, tran: [0.78], sill: { mat: 'cop', h: 0.1, out: 0.05 } });
const bdoor = (u, w = 3.0) => ({ u0: u - w / 2, u1: u + w / 2, v0: 0, v1: 3.3, depth: 0.3, glass: 'dglass', frame: 'gframe', fw: 0.08, mull: [0.25, 0.5, 0.75], tran: [0.75] });

// stone facade: plinth, belt course at the ground-floor head, windows at `pairs` (world coords along the face)
function stoneFace(K, p, q, n, { pairs = [], singles = [], stores = null, y1 = YP, hw = 0.52, po = 0.68, wh = 2.4, sw = 3.0 }) {
  const F = orient(p, q, n), ops = [];
  for (const c of pairs) for (let f = 1; f <= 4; f++) ops.push(swin(at(F, c) - po, upY(f), hw, wh), swin(at(F, c) + po, upY(f), hw, wh));
  for (const c of singles) for (let f = 1; f <= 4; f++) ops.push(swin(at(F, c), upY(f), hw, wh));
  for (const c of stores ?? pairs) ops.push(Array.isArray(c) ? { ...store(at(F, c[0]), c[1]), ...(c[2] ? { glass: c[2] } : {}) } : store(at(F, c), sw));
  K.wall(F.a, F.b, { y0: 0, y1, mat: 'stone', su: 1 / 3, sv: 1 / 3, normal: n, ops });
  K.obox('cop', F.a, F.b, 0.16, YG - 0.2, YG + 0.05, { off: 0.04 });
  K.obox('plinth', F.a, F.b, 0.1, 0, 0.45, { off: 0.03 });
  return F;
}
// brick facade: windows in pairs at a 5 m pitch centred on the face, ground windows or a door
function brickFace(K, p, q, n, { y0 = 0, y1 = YP, floors = 4, door = -1, ground = true, plain = false }) {
  const F = orient(p, q, n), L = F.L, ops = [];
  if (!plain) {
    const np = Math.max(0, Math.floor((L - 1.5) / 5.0));
    for (let k = 0; k < np; k++) {
      const u = L / 2 + (k - (np - 1) / 2) * 5.0;
      for (let f = 1; f <= floors; f++) ops.push(bwin(u - 0.72, upY(f)), bwin(u + 0.72, upY(f)));
      if (ground && y0 === 0) { if (k === door) ops.push(bdoor(u)); else ops.push(bwin(u - 0.72, 1.2, 2.6), bwin(u + 0.72, 1.2, 2.6)); }
    }
    if (np === 0 && L > 2.2) for (let f = 1; f <= floors; f++) ops.push(bwin(L / 2, upY(f)));
  }
  K.wall(F.a, F.b, { y0, y1, mat: 'brick', su: 1 / 1.4, sv: 1 / 1.4, normal: n, ops: ops.filter((o) => o.v0 >= y0) });
  // paired dark brick bands at the floor lines + stone plinth
  for (let f = 0; f <= floors; f++) for (const dy of [-0.42, -0.12]) {
    const y = YG + f * FL + dy; if (y < y0 + 0.05 || y + 0.09 > y1) continue;
    K.obox('dbrick', F.a, F.b, 0.02, y, y + 0.09, { off: 0.008 });
  }
  if (y0 === 0) K.obox('plinth', F.a, F.b, 0.1, 0, 0.45, { off: 0.03 });
  return F;
}
// parapet coping + inner parapet face on an exterior edge (outer face is the facade wall itself)
function edgeParapet(K, a, b, n, yDeck, yTop, mat) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) return;
  const F = orient(a, b, n);
  K.obox('cop', F.a, F.b, 0.42, yTop, yTop + 0.12, { off: -0.16 });
  const P = (u, y, d) => [F.a[0] + F.t[0] * u - F.n[0] * d, y, F.a[1] + F.t[1] * u - F.n[1] * d];
  K.b(mat).q(P(L, yDeck, 0.3), P(0, yDeck, 0.3), P(0, yTop, 0.3), P(L, yTop, 0.3));
}
const quadY = (B, x0, z0, x1, z1, y) => B.q([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);

// curtain wall with horizontal sun fins (glass tower, clerestories)
function curtain(K, p, q, n, y0, y1, { cols = 1.5, rows = 1.336, fins = true, finOut = 0.45, topFn = null } = {}) {
  const F = orient(p, q, n), L = F.L, nc = Math.max(1, Math.round(L / cols)), nr = Math.max(1, Math.round((y1 - y0) / rows));
  K.wall(F.a, F.b, { y0, y1, mat: 'cwframe', normal: n, ops: [{ u0: 0.05, u1: L - 0.05, v0: y0 + 0.05, v1: y1 - 0.05, depth: 0.08, glass: 'cwglass', frame: 'cwframe', fw: 0.06, mull: range(nc - 1, (k) => (k + 1) / nc), tran: range(nr - 1, (k) => (k + 1) / nr) }] });
  if (fins) for (let r = 1; r <= nr; r++) { const y = y0 + (r * (y1 - y0)) / nr; K.obox('fin', F.a, F.b, finOut, y - 0.07, y + 0.07, { off: finOut / 2 }); }
  return F;
}

// ---------------------------------------------------------------------------------------------------------------------------
function buildNear(M) {
  // veil buckets: the lobby's storefront glass and the door glass, hidden while the walk-in interior is shown
  M.veil_dglass = M.dglass; M.veil_sglass = M.sglass;
  const K = new Kit(M);
  const N = (i) => outN(FR, FR[i], FR[(i + 1) % FR.length]);

  // ---- State Street block (stone) ----
  const PN = range(8, (k) => PN0 + PNP * k);
  // long State St face: fewer, larger openings (r0a50d2fc): eight window pairs at ~5.9 m over eight big storefronts
  stoneFace(K, [XW, ZN], [XE, ZN], [0, -1], { pairs: PN, singles: [338.5], stores: [[334.8, 2.8, 'veil_sglass'], [338.5, 2.6, 'veil_sglass'], ...PN.map((c) => (c + 1.95 < RAWLS_INT.LX1 ? [c, 3.9, 'veil_sglass'] : c))], hw: 0.64, po: 0.84, wh: 2.6, sw: 3.9 });
  stoneFace(K, [XE, ZN], [XE, ZNE], [1, 0], { stores: [] });
  stoneFace(K, [XE, ZNE], [XEE, ZNE], [0, -1], { pairs: [390.6, 396.0] });
  stoneFace(K, [XEE, ZNE], [XEE, 394.8], [1, 0], { pairs: [383.0, 387.6, 392.2] });
  // ---- courtyard faces (brick) ----
  for (let i = 4; i <= 9; i++) brickFace(K, FR[i], FR[i + 1], N(i), { door: i === 6 ? 3 : -1 });
  brickFace(K, FR[10], FR[11], N(10), { y0: YS, plain: true }); // above the SW block roof
  // parapets on the exterior edges of the main mass
  for (let i = 0; i <= 10; i++) edgeParapet(K, FR[i], FR[i + 1], N(i), YR, YP, i <= 3 ? 'stone' : 'brick');
  edgeParapet(K, [XW, GZ0], [XW, ZN], [-1, 0], YR, YP, 'stone');
  // main roof deck, open over the atrium (its vault rises into the barrel): three caps round the hole XD..AX1 x AZ0..AZ1
  {
    const { XD, AZ0, AX1, AZ1 } = RAWLS_INT;
    K.cap('roofm', [[XW, ZN], [XE, ZN], [XE, ZNE], [XEE, ZNE], [XEE, AZ0], [XW, AZ0]], YR, 0.25);
    K.cap('roofm', rect(XW, AZ0, XD, AZ1), YR, 0.25);
    K.cap('roofm', [[AX1, AZ0], [XEE, AZ0], [XEE, 394.8], [394.4, 395.1], [396.2, 401.4], [358.3, 413.2], [354.2, 414.0], [352.1, 410.1], [SX1, 411.0], [SX1, BZ1], [XW, BZ1], [XW, AZ1], [AX1, AZ1]], YR, 0.25);
  }

  // ---- west end: stone pier face with the entrance, "RAWLS HALL" plaque and a recessed window column ----
  {
    const F = orient([XW, ZN], [XW, GZ0], [-1, 0]), D = 0.5, R = span(F, ER[0], ER[1]);
    const W = K.wall(F.a, F.b, { y0: 0, y1: YP, mat: 'stone', su: 1 / 3, sv: 1 / 3, normal: F.n, ops: [{ ...R, v0: 0, v1: 20.0, depth: D, glass: null }] });
    K.obox('plinth', F.a, [F.a[0] + F.t[0] * R.u0, F.a[1] + F.t[1] * R.u0], 0.1, 0, 0.45, { off: 0.03 });
    K.obox('plinth', [F.a[0] + F.t[0] * R.u1, F.a[1] + F.t[1] * R.u1], F.b, 0.1, 0, 0.45, { off: 0.03 });
    const P = W.P, q = (B, ua, va, ub, vb, d) => B.q(P(ua, va, d), P(ub, va, d), P(ub, vb, d), P(ua, vb, d));
    const { u0, u1 } = R, fr = K.b('gframe'), fw = 0.07;
    // doors + transom
    q(K.b('veil_dglass'), u0, 0, u1, 3.4, -D); // the walk-in interior draws its own sidelights and swung leaves (no centre post)
    for (const f of [0, 0.25, 0.75, 1]) { const u = u0 + (u1 - u0) * f; q(fr, Math.max(u0, u - fw), 0, Math.min(u1, u + fw), 3.4, -D + 0.04); }
    q(fr, u0, 2.62, u1, 2.72, -D + 0.04); q(fr, u0, 3.3, u1, 3.4, -D + 0.04);
    q(K.b('stone'), u0, 3.4, u1, 5.1, -D);
    K.b('sign').q(P(u0 + 0.25, 4.35, -D + 0.02), P(u1 - 0.25, 4.35, -D + 0.02), P(u1 - 0.25, 4.95, -D + 0.02), P(u0 + 0.25, 4.95, -D + 0.02), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    // four storeys of glass over green spandrel panels
    const SP = [[5.1, 6.0], [9.0, 9.9], [12.9, 13.8], [16.8, 17.7]], GL = [[6.0, 9.0], [9.9, 12.9], [13.8, 16.8], [17.7, 20.0]];
    for (const [a, b] of SP) { q(K.b('green'), u0, a, u1, b, -D + 0.12); K.b('green').q(P(u0, b, -D), P(u1, b, -D), P(u1, b, -D + 0.12), P(u0, b, -D + 0.12)); }
    for (const [a, b] of GL) {
      q(K.b('cwglass'), u0, a, u1, b, -D);
      for (const f of [0, 1 / 3, 2 / 3, 1]) { const u = u0 + (u1 - u0) * f; q(fr, Math.max(u0, u - 0.05), a, Math.min(u1, u + 0.05), b, -D + 0.05); }
      q(fr, u0, b - 0.06, u1, b, -D + 0.05); q(fr, u0, a + 0.7, u1, a + 0.76, -D + 0.05);
    }
    // sea-green canopy over the doors, down-lights in its soffit
    const z0 = ER[0] - 0.4, z1 = ER[1] + 0.4, x0 = XW - 1.9;
    K.box('green', x0, 3.3, z0, XW, 4.1, z1, { skip: ['px'] });
    for (let z = z0 + 0.7; z < z1 - 0.3; z += 1.1) quadY(K.b('light'), x0 + 0.6, z - 0.1, x0 + 0.8, z + 0.1, 3.29);
  }

  // ---- projecting green glass bay on the north face ----
  {
    const z = ZN - 0.6, [x0, x1] = BAY, yb = YG, yt = 20.0;
    const floorsOps = (L, m) => range(4, (f) => { const a = YG + f * FL + 0.95, b = Math.min(yt - 0.12, YG + (f + 1) * FL - 0.06); return { u0: m, u1: L - m, v0: a, v1: b, depth: 0.06, glass: 'cwglass', frame: 'gframe', fw: 0.05, mull: L > 2 ? [1 / 3, 2 / 3] : [], tran: [0.7] }; });
    const bw = (p, q2, n) => { const F = orient(p, q2, n); K.wall(F.a, F.b, { y0: yb, y1: yt, mat: 'green', normal: n, ops: floorsOps(F.L, 0.08) }); };
    bw([x0, z], [x1, z], [0, -1]); bw([x0, z], [x0, ZN], [-1, 0]); bw([x1, z], [x1, ZN], [1, 0]);
    K.box('green', x0 - 0.05, yt, z - 0.05, x1 + 0.05, yt + 0.25, ZN, { skip: ['pz'] });
    quadY(K.b('green'), x0, z, x1, ZN, yb - 0.001);
  }

  // ---- glass tower on the Grant Street corner ----
  {
    const yN = yUnder(GZ0);
    const base = (p, q2, n, ops) => { const F = orient(p, q2, n); K.wall(F.a, F.b, { y0: 0, y1: YG, mat: 'stone', su: 1 / 3, sv: 1 / 3, normal: n, ops: ops(F) }); K.obox('plinth', F.a, F.b, 0.1, 0, 0.45, { off: 0.03 }); };
    base([GX, GZ0], [GX, GZ1], [-1, 0], (F) => [{ ...span(F, 389.6, 393.0), v0: 0.6, v1: 4.3, depth: 0.12, glass: 'louvre', frame: 'cwframe', fw: 0.06 }, { ...span(F, 386.3, 388.9), ...{ v0: 0.45, v1: 4.25, depth: 0.3, glass: 'sglass', frame: 'gframe', fw: 0.08, mull: [0.5], tran: [0.76] } }]);
    base([GX, GZ0], [XW, GZ0], [0, -1], (F) => [{ ...span(F, 324.6, 330.4), v0: 0.45, v1: 4.25, depth: 0.3, glass: 'sglass', frame: 'gframe', fw: 0.08, mull: [1 / 3, 2 / 3], tran: [0.76] }]);
    K.obox('cop', [GX, GZ0], [GX, GZ1], 0.3, YG - 0.25, YG, { off: 0.1 });
    K.obox('cop', [XW, GZ0], [GX, GZ0], 0.3, YG - 0.25, YG, { off: 0.1 });
    // the glass corner stands GO proud of the limestone: curtain planes, metal returns and soffit, sunshade fins at every transom
    const yNo = yUnder(GZO);
    curtain(K, [GXO, GZO], [GXO, GZ1], [-1, 0], YG, YB, { cols: 1.43, rows: FROW, fins: false });
    curtain(K, [GXO, GZO], [GXR, GZO], [0, -1], YG, yNo, { cols: 1.13, rows: FROW, fins: false });
    K.box('cwframe', GXO, YG, GZ1 - 0.02, GX, YB, GZ1 + 0.02, { skip: ['bottom', 'top', 'nz'] }); // south return
    K.box('cwframe', GXR - 0.02, YG, GZO, GXR + 0.02, yNo, GZ0, { skip: ['bottom', 'top', 'nx'] }); // east return
    K.box('cwframe', GXO - 0.04, YG - 0.2, GZO - 0.04, GX, YG, GZ1, { skip: ['top', 'px'] }); // soffit band under the glass
    K.box('cwframe', GX, YG - 0.2, GZO - 0.04, GXR + 0.02, YG, GZ0, { skip: ['top', 'pz'] });
    for (let y = YG + FROW; y < yNo - 0.25; y += FROW) {
      const t0 = y - 0.035, t1 = y + 0.035;
      if (y < YB - 0.25) K.box('fin', GXO - FIN, t0, GZO - FIN, GXO, t1, GZ1, {}); // closed boxes: lit undersides
      K.box('fin', GXO, t0, GZO - FIN, GXR, t1, GZO, { skip: ['nx'] });
    }
    { const F = orient([GXR, GZ0], [XW, GZ0], [0, -1]); K.wall(F.a, F.b, { y0: YG, y1: YP, mat: 'stone', su: 1 / 3, sv: 1 / 3, normal: F.n }); }
    curtain(K, [GXR, GZ0], [XW, GZ0], [0, -1], YP, yN, { cols: 1.7, fins: false });
    // north clerestory under the eave, over the State St block roof
    curtain(K, [XW, GZ0], [BX1, GZ0], [0, -1], YR, yN, { cols: 1.55, fins: false });
    K.box('cwframe', GXO - 0.12, YG, GZO - 0.12, GXO + 0.12, YB, GZO + 0.12, { skip: ['bottom'] }); // corner post
    K.box('cop', GXO - 0.05, YB, GZO, GX, YB + 0.12, GZ1, { skip: ['bottom'] }); // cap over the proud west glass
  }

  // ---- barrel hall walls: west brick (skybridge lands here), south brick, east gable, glazed gables ----
  brickFace(K, [GX, GZ1], [GX, BZ1], [-1, 0], { y1: YB, floors: 4, plain: true }); // the Krannert skybridge lands here
  {
    // south wall: exposed from grade west of the SW block, above the lower roofs further east
    brickFace(K, [GX, BZ1], [SX0, BZ1], [0, 1], { y1: YB, floors: 4, plain: true }); // blank brick behind the skybridge (wb6a06a25)
    brickFace(K, [SX0, BZ1], [SX1, BZ1], [0, 1], { y0: YS, y1: YB, plain: true });
    brickFace(K, [SX1, BZ1], [BX1, BZ1], [0, 1], { y0: YR, y1: YB, plain: true });
    brickFace(K, [BX1, GZ0], [BX1, BZ1], [1, 0], { y0: YR, y1: YB, plain: true });
    curtain(K, [GX, BZ1], [BX1, BZ1], [0, 1], YB, yUnder(BZ1), { cols: 1.55, fins: false });
    K.box('cop', GX - 0.05, YB, BZ1 - 0.3, BX1, YB + 0.12, BZ1 + 0.06, { skip: ['bottom'] });
    // ledges where the gable glass steps back
    K.box('cop', GX - 0.05, YB, GZ0, GXW, YB + 0.12, BZ1, { skip: ['bottom'] });
    K.box('cop', GXE, YB, GZ0, BX1 + 0.05, YB + 0.12, BZ1, { skip: ['bottom'] });
  }
  for (const [x, nx] of [[GXW, -1], [GXE, 1]]) {
    const nc = 12, G = K.b('cwglass');
    for (let i = 0; i < nc; i++) {
      const za = GZ0 + ((BZ1 - GZ0) * i) / nc, zb = GZ0 + ((BZ1 - GZ0) * (i + 1)) / nc, ya = yUnder(za), yb = yUnder(zb), y0 = YB + 0.12;
      if (nx < 0) G.q([x, y0, za], [x, y0, zb], [x, yb, zb], [x, ya, za]); else G.q([x, y0, zb], [x, y0, za], [x, ya, za], [x, yb, zb]);
      K.box('cwframe', x - 0.06, y0, za - 0.04, x + 0.06, ya, za + 0.04, { skip: ['bottom', 'top'] });
      for (let y = y0 + 1.336; y < Math.min(ya, yb) - 0.2; y += 1.336) K.box('cwframe', x - 0.05, y - 0.03, za, x + 0.05, y + 0.03, zb, { skip: ['pz', 'nz'] });
    }
  }

  // ---- the wave roof ----
  {
    const T = K.b('rmetal'), S = K.b('soffit'), E = K.b('rfascia'), su = 1 / 0.6;
    let acc = 0;
    for (let i = 0; i + 1 < RSEC.length; i++) {
      const z0 = ZE + RSEC[i], z1 = ZE + RSEC[i + 1], y0 = prof(RSEC[i]), y1 = prof(RSEC[i + 1]), d = Math.hypot(z1 - z0, y1 - y0);
      T.q([RX0, y0, z0], [RX0, y1, z1], [RX1, y1, z1], [RX1, y0, z0], 1, 1, [[RX0 * su, acc / 4], [RX0 * su, (acc + d) / 4], [RX1 * su, (acc + d) / 4], [RX1 * su, acc / 4]]);
      S.q([RX0, y0 - RT, z0], [RX1, y0 - RT, z0], [RX1, y1 - RT, z1], [RX0, y1 - RT, z1]);
      E.q([RX0, y0 - RT, z0], [RX0, y1 - RT, z1], [RX0, y1, z1], [RX0, y0, z0]);
      E.q([RX1, y0 - RT, z0], [RX1, y0, z0], [RX1, y1, z1], [RX1, y1 - RT, z1]);
      acc += d;
    }
    const yn = prof(0), ys = prof(RS), zs = ZE + RS;
    E.q([RX1, yn - RT, ZE], [RX0, yn - RT, ZE], [RX0, yn, ZE], [RX1, yn, ZE]);
    E.q([RX0, ys - RT, zs], [RX1, ys - RT, zs], [RX1, ys, zs], [RX0, ys, zs]);
    // gutter lip along the north eave
    K.box('rfascia', RX0, yn - 0.05, ZE - 0.12, RX1, yn + 0.12, ZE, { skip: ['bottom'] });
  }

  // ---- south-west block (four storeys, brick) ----
  {
    const n = (a, b) => outN(SWB, a, b);
    brickFace(K, [SX0, BZ1], [SX0, SZ1], n([SX0, BZ1], [SX0, SZ1]), { floors: 3, y1: YS });
    brickFace(K, [SX0, SZ1], [SX1, SZ1], n([SX0, SZ1], [SX1, SZ1]), { floors: 3, y1: YS, door: 1 });
    brickFace(K, [SX1, SZ1], [SX1, 411.0], n([SX1, SZ1], [SX1, 411.0]), { floors: 3, y1: YS });
    for (const [a, b] of [[[SX0, BZ1], [SX0, SZ1]], [[SX0, SZ1], [SX1, SZ1]], [[SX1, SZ1], [SX1, 411.0]]]) edgeParapet(K, a, b, n(a, b), YS - 0.7, YS, 'brick');
    K.cap('roofm', SWB, YS - 0.7, 0.25);
    // rooftop stair / light-well box seen in the ortho
    K.box('brick', 339.0, YS - 0.7, 407.5, 345.5, YS + 1.6, 414.0, { s: 1 / 1.4, skip: ['bottom'] });
    K.box('cop', 338.9, YS + 1.6, 407.4, 345.6, YS + 1.72, 414.1, { skip: ['bottom'] });
  }

  // ---- rooftop plant ----
  for (const x of [340.5, 347.5, 354.5, 361.5, 368.5]) { K.box('mech', x - 1.4, YR, 381.0, x + 1.4, YR + 1.5, 383.8, { skip: ['bottom'] }); K.box('pole', x - 0.5, YR + 1.5, 381.9, x + 0.5, YR + 1.62, 382.9, { skip: ['bottom'] }); }
  K.box('mech', 383.0, YR, 386.0, 392.5, YR + 2.2, 393.5, { skip: ['bottom'] });
  K.box('mech', 362.0, YR, 405.6, 372.0, YR + 1.4, 408.6, { skip: ['bottom'] });
  K.box('mech', 381.0, YR, 397.5, 386.0, YR + 1.2, 401.0, { skip: ['bottom'] });

  site(K);
  packPlain(K, /^veil_/);
  const g = K.group(ID + ':near'), veil = new Group(); veil.name = ID + '-veil';
  for (const m of [...g.children]) if (/:veil_/.test(m.name)) veil.add(m);
  g.add(veil); return g;
}

// ---------------------------------------------------------------------------------------------------------------------------
const PLANTERS = [[330.2, 377.0], [339.5, 377.2], [355.0, 377.2]];
function site(K) {
  PAVED = trackPaving(K, ['walk', 'paving']); // grass tufts stay off the paving
  K.box('walk', 318.5, 0, 373.0, 404.5, 0.03, ZN, { s: 1 / 3, skip: ['bottom'] }); // State Street sidewalk
  K.box('walk', 318.5, 0, ZN, GX, 0.03, 424.0, { s: 1 / 3, skip: ['bottom'] }); // Grant Street sidewalk
  K.box('paving', GX, 0, ZN, XW, 0.035, GZ0, { s: 1 / 3.4, skip: ['bottom'] }); // entrance apron
  K.box('walk', 400.4, 0, ZNE, 404.5, 0.03, 396.0, { s: 1 / 3, skip: ['bottom'] }); // east side walk
  // planters with summer flowers along the north face
  for (const [x, z] of PLANTERS) {
    K.cyl('cop', x, z, 0.5, 0, 0.45, 14, { caps: false }); K.cyl('soil', x, z, 0.46, 0.38, 0.4, 14, {});
    shrubCluster(K, 'shrubR', x, z, 0.4, 0.42, 0.42, x);
  }
  // foundation hedge beside the glass tower
  K.box('soil', GX - 1.3, 0, 391.0, GX, 0.09, 396.5, { skip: ['bottom'] });
  for (let z = 391.6; z < 396.2; z += 1.2) shrubCluster(K, 'shrub', GX - 0.65, z, 0.09, 0.7, 0.85, z);
  const acorn = (x, z) => {
    K.cyl('pole', x, z, 0.15, 0, 0.55, 8, { r1: 0.09, caps: false }); K.cyl('pole', x, z, 0.065, 0.55, 3.95, 8, { caps: false });
    K.cyl('pole', x, z, 0.08, 3.95, 4.05, 8, { r1: 0.16 }); K.cyl('light', x, z, 0.14, 4.05, 4.45, 10, { r1: 0.25, caps: false });
    K.cyl('light', x, z, 0.25, 4.45, 4.62, 10, { r1: 0.16, caps: false }); K.cyl('pole', x, z, 0.17, 4.62, 4.82, 8, { r1: 0.02 });
  };
  for (const x of [336.0, 354.0, 372.0, 390.0]) acorn(x, 373.6);
  for (const z of [392.0, 412.0]) acorn(319.2, z);
  // pedestrian signal pole + controller box at the corner (01.jpg)
  K.cyl('steel', 320.0, 377.5, 0.09, 0, 3.4, 8, {}); K.box('steel', 321.0, 0, 376.2, 321.8, 1.3, 376.8, { skip: ['bottom'] });

  // ---- Krannert Drive frontage (ortho): paved court between Grant St and the south-west block with two raised planters
  // under trees, a sidewalk along the drive past the south-west block, benches, bollards and a low shrub bed at the wall ----
  K.box('paving', GX, 0, BZ1, SX0, 0.035, KD, { s: 1 / 3.4, skip: ['bottom'] });
  K.box('walk', SX0, 0, SZ1, 362.0, 0.03, KD, { s: 1 / 3, skip: ['bottom'] });
  K.box('cop', GX, 0, KD - 0.02, 362.0, 0.13, KD + 0.14, { skip: ['bottom'] }); // curb along the drive
  for (const [x0, z0, x1, z1, seed] of KPL) {
    K.box('cop', x0, 0, z0, x1, 0.55, z1, { s: 1 / 3, skip: ['bottom', 'top'] });
    K.box('cop', x0 - 0.06, 0.55, z0 - 0.06, x1 + 0.06, 0.62, z1 + 0.06, { skip: ['bottom'] });
    K.box('soil', x0 + 0.15, 0.4, z0 + 0.15, x1 - 0.15, 0.6, z1 - 0.15, { skip: ['bottom'] });
    // mixed planting: boxwood, dark yew, low red barberry and a grassy clump, varied sizes
    const PL = [['shrub', 0.55, 0.6], ['shrubD', 0.75, 0.85], ['shrubR', 0.4, 0.45], ['shrubG', 0.5, 0.75], ['shrub', 0.45, 0.5], ['shrubD', 0.6, 0.7]];
    let i = 0;
    for (let x = x0 + 0.65; x < x1 - 0.4; x += 1.05) for (const z of [z0 + 0.6, z1 - 0.6]) {
      const [m, r, h] = PL[(i++ + seed) % PL.length]; if (Math.abs(x - (x0 + x1) / 2) < 0.9 && Math.abs(z - (z0 + z1) / 2) < 1.2) continue;
      shrubCluster(K, m, x + ((i * 37) % 7) * 0.04 - 0.12, z, 0.6, r, h, x * 3.1 + z);
    }
  }
  for (const [x, z] of [[331.6, 412.6], [331.6, 415.4]]) { // benches facing the planters
    K.box('steel', x - 0.25, 0, z - 0.85, x + 0.25, 0.42, z - 0.75, { skip: ['bottom'] }); K.box('steel', x - 0.25, 0, z + 0.75, x + 0.25, 0.42, z + 0.85, { skip: ['bottom'] });
    K.box('bench', x - 0.28, 0.42, z - 0.95, x + 0.28, 0.48, z + 0.95, {}); K.box('bench', x + 0.18, 0.48, z - 0.95, x + 0.26, 0.9, z + 0.95, {});
  }
  for (let x = 336.0; x < 349.0; x += 3.2) K.cyl('steel', x, KD - 0.45, 0.11, 0, 0.9, 8, {}); // bollards on the drive edge
  K.box('soil', SX0 - 1.1, 0, BZ1 + 0.4, SX0, 0.1, SZ1 - 0.4, { skip: ['bottom'] }); // shrub bed against the block's west wall
  for (let z = BZ1 + 1.0, i = 0; z < SZ1 - 0.8; z += 1.3, i++) shrubCluster(K, i % 3 === 1 ? 'shrubD' : 'shrub', SX0 - 0.55, z, 0.1, 0.5 + (i % 2) * 0.15, 0.6 + (i % 3) * 0.12, z);
  acorn(323.9, 422.0); acorn(345.0, KD - 0.45);
}

// ---------------------------------------------------------------------------------------------------------------------------
function buildFar(M) {
  const K = new Kit(M);
  const fface = (mat, p, q, n, y0, y1, pitch = 0, uc = null) => {
    const F = orient(p, q, n), L = F.L, o = uc != null ? at(F, uc) : 0;
    const U = (u) => (pitch ? (u - o) / pitch + 0.5 : 0), V = (y) => y / YP;
    const P = (u, y) => [F.a[0] + F.t[0] * u, y, F.a[1] + F.t[1] * u];
    K.b(mat).q(P(0, y0), P(L, y0), P(L, y1), P(0, y1), 1, 1, [[U(0), V(y0)], [U(L), V(y0)], [U(L), V(y1)], [U(0), V(y1)]]);
  };
  const N = (i) => outN(FR, FR[i], FR[(i + 1) % FR.length]);
  fface('fstoneN', [XW, ZN], [XE, ZN], [0, -1], 0, YP, PNP, PN0);
  fface('fplain', [XE, ZN], [XE, ZNE], [1, 0], 0, YP);
  fface('fstone', [XE, ZNE], [XEE, ZNE], [0, -1], 0, YP, 4.6, 390.6);
  fface('fstone', [XEE, ZNE], [XEE, 394.8], [1, 0], 0, YP, 4.6, 383.0);
  for (let i = 4; i <= 9; i++) fface('fbrick', FR[i], FR[i + 1], N(i), 0, YP, 5.0, null);
  fface('fbplain', FR[10], FR[11], N(10), YS, YP);
  fface('fplain', [XW, ZN], [XW, GZ0], [-1, 0], 0, YP);
  K.cap('froof', FR, YP, 0.1);
  K.box('fgreen', BAY[0], YG, ZN - 0.6, BAY[1], 20.0, ZN, { skip: ['bottom', 'pz'] });
  K.box('fgreen', XW - 1.9, 3.3, ER[0] - 0.4, XW, 4.1, ER[1] + 0.4, { skip: ['px'] });
  // glass tower + clerestories + gables
  const yN = yUnder(GZ0), yS = yUnder(BZ1);
  fface('fplain', [GX, GZ0], [GX, GZ1], [-1, 0], 0, YG); fface('fplain', [GX, GZ0], [XW, GZ0], [0, -1], 0, YG);
  fface('fglass', [GXO, GZO], [GXO, GZ1], [-1, 0], YG, YB); fface('fglass', [GXO, GZO], [GXR, GZO], [0, -1], YG, yN);
  fface('fplain', [GXR, GZ0], [XW, GZ0], [0, -1], YG, YP); fface('fglass', [GXR, GZ0], [XW, GZ0], [0, -1], YP, yN);
  fface('fglass', [XW, GZ0], [BX1, GZ0], [0, -1], YP, yN);
  fface('fbplain', [GX, GZ1], [GX, BZ1], [-1, 0], 0, YB);
  fface('fbplain', [GX, BZ1], [SX0, BZ1], [0, 1], 0, YB);
  fface('fbplain', [SX0, BZ1], [BX1, BZ1], [0, 1], YS, YB);
  fface('fbplain', [BX1, GZ0], [BX1, BZ1], [1, 0], YP, YB);
  fface('fglass', [GX, BZ1], [BX1, BZ1], [0, 1], YB, yS);
  const G = K.b('fglass'), R = K.b('fmetal'), FS = [0, 3.6, 7, 10.5, 14.3, 17.6, 19.9, 21.4];
  for (let i = 0; i < 6; i++) {
    const za = GZ0 + ((BZ1 - GZ0) * i) / 6, zb = GZ0 + ((BZ1 - GZ0) * (i + 1)) / 6;
    G.q([GXW, YB, za], [GXW, YB, zb], [GXW, yUnder(zb), zb], [GXW, yUnder(za), za]);
    G.q([GXE, YB, zb], [GXE, YB, za], [GXE, yUnder(za), za], [GXE, yUnder(zb), zb]);
  }
  for (let i = 0; i + 1 < FS.length; i++) {
    const z0 = ZE + FS[i], z1 = ZE + FS[i + 1], y0 = prof(FS[i]), y1 = prof(FS[i + 1]);
    R.q([RX0, y0, z0], [RX0, y1, z1], [RX1, y1, z1], [RX1, y0, z0]);
    R.q([RX0, y0 - RT, z0], [RX1, y0 - RT, z0], [RX1, y1 - RT, z1], [RX0, y1 - RT, z1]);
  }
  R.q([RX0, prof(RS) - RT, ZE + RS], [RX1, prof(RS) - RT, ZE + RS], [RX1, prof(RS), ZE + RS], [RX0, prof(RS), ZE + RS]);
  // SW block
  const n = (a, b) => outN(SWB, a, b);
  for (const [a, b] of [[[SX0, BZ1], [SX0, SZ1]], [[SX0, SZ1], [SX1, SZ1]], [[SX1, SZ1], [SX1, 411.0]]]) fface('fbrick', a, b, n(a, b), 0, YS, 5.0, null);
  K.cap('froof', SWB, YS, 0.1);
  packPlain(K); return K.group(ID + ':far');
}

// ---------------------------------------------------------------------------------------------------------------------------
const TREES = [
  [340.0, 375.4, 'linden', 0.4], [350.5, 375.4, 'pear', 0.4], [362.5, 375.4, 'linden', 0.42], [374.5, 375.4, 'pear', 0.4], [385.0, 375.4, 'linden', 0.42],
  [326.9, 407.7, 'maple', 0.45], [326.6, 418.3, 'linden', 0.45],
];

function solids() {
  const S = [
    // [0], [1]: east of x 378 / west of the State St block (the atrium's shell is slabSolids())
    { poly: [[BX1, ZN], [XE, ZN], [XE, ZNE], [XEE, ZNE], [XEE, 394.8], [394.4, 395.1], [396.2, 401.4], [358.3, 413.2], [354.2, 414.0], [352.1, 410.1], [SX1, 411.0], [SX1, BZ1], [BX1, BZ1]], baseY: 0, topY: YP + 0.12, surface: 'concrete' },
    { poly: rect(GX, GZ0, XW, BZ1), baseY: 0, topY: 28.6, surface: 'concrete' },
    { poly: SWB, baseY: 0, topY: YS + 0.12, surface: 'concrete' },
    { poly: rect(BAY[0], ZN - 0.6, BAY[1], ZN), baseY: YG, topY: 20.25, surface: 'concrete' },
  ];
  for (const [x, z] of PLANTERS) S.push({ poly: rect(x - 0.5, z - 0.5, x + 0.5, z + 0.5), baseY: 0, topY: 0.45, surface: 'concrete' });
  for (const [x0, z0, x1, z1] of KPL) S.push({ poly: rect(x0 - 0.06, z0 - 0.06, x1 + 0.06, z1 + 0.06), baseY: 0, topY: 0.62, surface: 'concrete' });
  // proud glass corner (stands out from the ground-floor wall above the canopy line)
  S.push({ poly: rect(GXO, GZO, GX, GZ1), baseY: YG - 0.2, topY: YB, surface: 'metal' });
  S.push({ poly: rect(GX, GZO, GXR, GZ0), baseY: YG - 0.2, topY: YB, surface: 'metal' });
  return S;
}

// the State St block and the barrel hall west of x 378, carved round the walk-in lobby / door / atrium (RAWLS_INT)
function slabSolids() {
  const { XD, LX1, LZ0, AZ0, AX1, AZ1, LC, DZ0, DZ1, DH } = RAWLS_INT, YT = YP + 0.12, YH = 28.6;
  // elevated slabs: noNav, proxyFrom 0 so the far proxy stays a closed block (elliott.js precedent)
  const s = (poly, baseY, topY, noNav = false) => ({ poly, baseY, topY, surface: 'concrete', ...(noNav ? { noNav: true, proxyFrom: 0 } : {}) });
  return [
    s(rect(XW, ZN, BX1, LZ0), 0, YT), s(rect(XW, LZ0, XD, DZ0), 0, YT), s(rect(XW, DZ1, XD, AZ0), 0, YT),
    s(rect(XW, DZ0, XD, DZ1), DH, YT, true), // door head
    s(rect(XD, LZ0, LX1, AZ0), LC, YT, true), // over the lobby ceiling
    s(rect(LX1, LZ0, BX1, AZ0), 0, YT),
    s(rect(XW, GZ0, XD, BZ1), 0, YH), s(rect(AX1, GZ0, BX1, BZ1), 0, YH), s(rect(XD, AZ1, AX1, BZ1), 0, YH),
    s(rect(XD, AZ0, AX1, AZ1), 24.0, YH, true), // above the vault's springing
    s(rect(XD, GZ0, AX1, AZ0), YT, YH, true),
  ];
}

export async function build() {
  const M = { ...mats(), ...farMats() };
  const near = buildNear(M), far = buildFar(M);
  const INT = rawlsInterior(), veil = near.getObjectByName(ID + '-veil');
  const walkPts = TREES.map(([x, z, sp, scale]) => ({ x, z, sp, scale }));
  const trees = buildWalkTrees({ trees: walkPts });
  trees.name = ID + ':trees';
  const forceFar = typeof location !== 'undefined' && /[?&]far=1/.test(location.search || '');
  near.visible = !forceFar; far.visible = forceFar;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => trees.update?.(camera));
  const group = new Group(); group.name = ID; group.add(near, far, pump, trees);
  const stats = { tris: near.userData.tris, draws: near.userData.draws, trisFar: far.userData.tris, drawsFar: far.userData.draws, trees: TREES.length };
  group.userData.stats = stats;
  const vx = 309, vz = 356, tx = 352, tz = 394;
  return {
    id: ID,
    replaces: ['way/117396593'],
    footprints: [FP],
    clear: [[[318.5, 373], [404.5, 373], [404.5, 397], [398, 403.5], [360, 416], [351, 423.2], [318.5, 423.2]]],
    group,
    noGrass: PAVED,
    solids: [...solids(), ...walkTreeSolids(walkPts), ...slabSolids(), ...INT.solids], // trunk colliders, shell carve, interior appended
    boxes: [{ min: [XW - 1.9, 3.3, ER[0] - 0.4], max: [XW, 4.1, ER[1] + 0.4], surface: 'metal', noNav: true }, ...INT.boxes],
    interiorBoxes: INT.interiorBoxes, lights: INT.lights, navOpen: INT.navOpen, interior: INT.interior,
    view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) },
    stats,
    update() { if (veil) veil.visible = !INT.interior.built?.visible; INT.interior.tod?.(); }, // tod: the vault's daylight follows the time of day
  };
}
