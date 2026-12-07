// Frederick L. Hovde Hall of Administration (1937, Walter Scholer), the head of the Purdue Mall / Engineering Fountain axis.
// build(G, zone) -> { id, group, solids, clear, footprints, replaces, floor, view, stats }. Hero exterior, academic-core (alt) team.
//
// Measurements (docs/alt/academic-core.md; OSM way/75498146 footprint, LiDAR ridge 18.3 m, 4 levels; Commons photos
// reference/alt/hovde 01-07, 21, 22 + campus 18, 24, 30):
//   local frame: x along the facade (east-ish), -z = front (toward the fountain), y up; centre (-31.77, -105.32), yaw -0.8831.
//   wings |x| 7.5..22.35 (front z -10.2, rear 9.6), end pavilions |x| 22.35..35.5 projecting 1.1 / 0.9 m (z -11.3..10.5),
//   rear bump |x| < 7.5 to z 10.45 with the 2-storey bridge to Elliott Hall over the walk. Red brick, limestone trim:
//   base course, water table 2.2-2.55, stringcourse 9.95-10.75 + sill course, entablature 12.95-14.0 with dentils,
//   Roofs (Esri ortho): each side block a hipped barrel (Spanish) tile band 4.8 m deep (eave 14.0, pitch 0.47) round a
//   flat membrane deck at 16.26 with rooftop units; centre a tile gable from the pediment (ridge 18.75) to a parapet
//   gable at the rear; valleys at the pavilion steps. Bays 2.97 m (wings), 3.29 m (pavilion fronts),
//   6 pilastered bays on the end faces. Hexastyle Corinthian portico (smooth shafts, D 1.1, 2.56 m c/c) on a porch at
//   2.75 m reached by a 17-riser flight, pediment apex 18.75 with an anthemion acroterion; side flights along the facade.
//   Forecourt: paver walk, limestone dwarf walls + hedges, four piers with lattice domes, begonia strips, crabapples.

import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import {
  column,
  dentilsX,
  dentilsZ,
  domePier,
  handrail,
  lathe,
  pediment,
  railing,
} from './lib/alt-academic-core-classical.js';
import { walkTreeSolids } from './lib/alt-academic-core-conifer.js';
import { HVI, hovdeInteriorMats, hovdePlan } from './lib/alt-academic-core-hovde-interior.js';
import { packPlain } from './lib/alt-academic-core-pack.js';
import {
  capRoll,
  spanishTileTexture,
  tileBandRect,
  tileGable,
} from './lib/alt-academic-core-tile.js';
import { fillPoly, std, tex } from './lib/common.js';
import {
  ctex,
  cv,
  faceZ,
  flat,
  glassMat,
  hasDOM,
  Kit,
  lodRoot,
  parallaxGlass,
  pbr,
  slantBar,
  strokeText3D,
  T,
  wallEdges,
} from './lib/g3-southwest-kit.js';
import { createInterior, runPlan } from './lib/interior-kit.js';

const ID = 'hovde';
const OSM = 'way/75498146';
const C0 = -31.77,
  C1 = -105.32,
  TH = -0.8831,
  CO = Math.cos(TH),
  SI = Math.sin(TH);
const W = (x, z) => [C0 + x * CO + z * SI, C1 - x * SI + z * CO]; // local -> world (matches Group rotation.y = TH)
const L = (X, Z) => {
  const dx = X - C0,
    dz = Z - C1;
  return [dx * CO - dz * SI, dx * SI + dz * CO];
}; // world -> local
const FAR = 250;

// ---- plan (local) ----
const XP = 35.5,
  XC = 22.35,
  XS = 7.5,
  ZF = -10.2,
  ZB = 9.6,
  ZFP = -11.3,
  ZBP = 10.5,
  ZBB = 10.45;
const RING = [
  [-XP, ZFP],
  [-XC, ZFP],
  [-XC, ZF],
  [-XS, ZF],
  [XS, ZF],
  [XC, ZF],
  [XC, ZFP],
  [XP, ZFP],
  [XP, ZBP],
  [XC, ZBP],
  [XC, ZB],
  [XS, ZB],
  [XS, ZBB],
  [-XS, ZBB],
  [-XS, ZB],
  [-XC, ZB],
  [-XC, ZBP],
  [-XP, ZBP],
];
const RO = [...RING.slice(4), ...RING.slice(0, 4)]; // open ring: every face except the portico back wall
// ---- elevations ----
const RS = 0.47; // clay-tile hip pitch (rise/run, ~25 deg; photo 04 shows a tall red band above the cornice)
const EAVE = 14.0,
  BRICK_TOP = 12.95,
  PORCH = 2.75,
  CEIL = 13.25;
const NR = 17,
  RISE = PORCH / NR,
  TREAD = 0.456,
  STAIR_Z0 = -22.3,
  STAIR_Z1 = STAIR_Z0 + NR * TREAD; // -14.55
const SHW = 6.6,
  CHEEK = 7.3,
  PODW = 8.4,
  SIDE_X1 = 13.5,
  SIDE_Z0 = -12.5,
  SIDE_T = 0.3;
const COLX = [-6.4, -3.84, -1.28, 1.28, 3.84, 6.4],
  COLZ = -13.55,
  COLD = 1.1;
const PED_YB = 15.45,
  PED_HW = 7.55,
  PED_APEX = 18.75;
// ---- roofs: hipped barrel-tile bands (run RR) round flat decks on the side blocks, tile gable over the centre ----
const RR = 4.8,
  OH = 0.6,
  IN = 5.4,
  DECK_Y = EAVE + RS * RR; // deck 16.26; IN: band ends under the centre gable
const BAR = { P: 0.3, A: 0.085, seg: 6 };
function roofs(K, mat, barrel) {
  const B = K.b(mat),
    deckB = K.b('roofF'),
    rolls = [];
  for (const sg of [-1, 1]) {
    const X = (a, b) => (sg < 0 ? [-b, -a] : [a, b]);
    // wing band (open at both ends: inside the centre gable and inside the pavilion band) + full pavilion band;
    // drawn overlapping, the visible upper envelope is the hipped band of the stepped plan (valleys at the 1.1 m steps)
    const [wx0, wx1] = X(IN, XP + OH - RR - 0.01);
    tileBandRect(B, {
      x0: wx0,
      z0: ZF - OH,
      x1: wx1,
      z1: ZB + OH,
      e: EAVE,
      s: RS,
      R: RR,
      sloped: { nx: false, px: false },
      barrel,
    });
    const [px0, px1] = X(XC - OH, XP + OH);
    const pav = tileBandRect(B, {
      x0: px0,
      z0: ZFP - OH,
      x1: px1,
      z1: ZBP + OH,
      e: EAVE,
      s: RS,
      R: RR,
      barrel,
    });
    rolls.push(...pav.hips);
    const za = ZF - OH + RR,
      zb = ZB + OH - RR,
      xd = XC - OH + RR,
      xo = XP + OH - RR,
      zpa = ZFP - OH + RR,
      zpb = ZBP + OH - RR;
    const ring = [
      [IN, za],
      [xd, za],
      [xd, zpa],
      [xo, zpa],
      [xo, zpb],
      [xd, zpb],
      [xd, zb],
      [IN, zb],
    ].map(([x, z]) => [sg * x, z]);
    fillPoly(deckB, ring, DECK_Y + 0.02, 0.5);
    for (let i = 0; i + 1 < ring.length; i++)
      rolls.push([
        [ring[i][0], DECK_Y, ring[i][1]],
        [ring[i + 1][0], DECK_Y, ring[i + 1][1]],
      ]);
  }
  const g = tileGable(B, {
    x0: -PED_HW,
    z0: -14.55,
    x1: PED_HW,
    z1: ZBB - 0.2,
    e: PED_YB + 0.03,
    s: (PED_APEX - PED_YB) / PED_HW,
    axis: 'z',
    barrel,
  });
  rolls.push(g.ridge);
  if (barrel) for (const [a, b] of rolls) capRoll(B, a, b, 0.13);
}

const WING = [0, 1, 2, 3, 4].flatMap((k) => [8.985 + k * 2.97, -(8.985 + k * 2.97)]);
const PAV = [0, 1, 2, 3].flatMap((k) => [23.99 + k * 3.29, -(23.99 + k * 3.29)]);
const ENDZ = [0, 1, 2, 3, 4, 5].map((k) => ZFP + ((ZBP - ZFP) * (k + 0.5)) / 6);
const BUMP = [-6, -3, 0, 3, 6];
const FLOORS = {
  b: { v0: 0.45, v1: 1.85, w: 1.3, mull: [0.5], tran: [] },
  f1: { v0: 3.35, v1: 5.75, w: 1.35, mull: [0.5], tran: [0.7], head: true },
  f2: { v0: 7.0, v1: 9.5, w: 1.35, mull: [0.5], tran: [0.78], key: true },
  f3: { v0: 11.1, v1: 12.45, w: 1.2, mull: [0.5], noSill: true },
};

// ---- canvas textures ----
function begoniaTexture() {
  if (!hasDOM) return null;
  const c = cv(256, 256),
    g = c.getContext('2d');
  g.fillStyle = '#35502a';
  g.fillRect(0, 0, 256, 256);
  let s = 7;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `hsl(${95 + r() * 30},${35 + r() * 20}%,${18 + r() * 14}%)`;
    g.beginPath();
    g.arc(r() * 256, r() * 256, 3 + r() * 5, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 2100; i++) {
    g.fillStyle = `hsl(${346 + r() * 18},${62 + r() * 22}%,${36 + r() * 22}%)`;
    g.beginPath();
    g.arc(r() * 256, r() * 256, 1.6 + r() * 2.4, 0, 7);
    g.fill();
  }
  return ctex(c);
}
function latticeTexture() {
  if (!hasDOM) return null;
  const c = cv(128, 128),
    g = c.getContext('2d');
  g.fillStyle = '#c9c2b4';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#8d8578';
  g.lineWidth = 5;
  for (let i = -128; i <= 256; i += 32) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 128, 128);
    g.stroke();
    g.beginPath();
    g.moveTo(i, 128);
    g.lineTo(i + 128, 0);
    g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 128; i += 32)
    for (let j = 0; j < 128; j += 32) g.fillRect(i + 12, j + 4, 8, 6);
  const t = ctex(c);
  t.repeat.set(3, 1.5);
  return t;
}
// far LOD facade: one bay (2.97 m) per u tile, whole brick height per v tile: basement, 3 storeys, stringcourse, sill course
function farFacadeTexture() {
  if (!hasDOM) return null;
  const H = 12.95,
    px = 64,
    py = 288,
    c = cv(px, py),
    g = c.getContext('2d'),
    Y = (y) => py * (1 - y / H);
  g.fillStyle = '#8a4636';
  g.fillRect(0, 0, px, py);
  g.fillStyle = '#d9d1c1';
  g.fillRect(0, Y(10.9), px, Y(9.95) - Y(10.9));
  g.fillRect(0, Y(2.55), px, Y(2.2) - Y(2.55));
  g.fillRect(0, Y(0.3), px, py - Y(0.3));
  for (const f of Object.values(FLOORS)) {
    const w = (f.w / 2.97) * px,
      x0 = (px - w) / 2;
    g.fillStyle = '#e9e4d8';
    g.fillRect(x0 - 2, Y(f.v1) - 2, w + 4, Y(f.v0) - Y(f.v1) + 4);
    g.fillStyle = '#334049';
    g.fillRect(x0, Y(f.v1), w, Y(f.v0) - Y(f.v1));
    g.fillStyle = '#e9e4d8';
    g.fillRect(px / 2 - 1, Y(f.v1), 2, Y(f.v0) - Y(f.v1));
  }
  return ctex(c);
}

const rep = (m, sx, sy = sx) => {
  for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].repeat.set(sx, sy);
  return m;
};

export async function build(G, zone) {
  // ================= materials =================
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const limePT = T('hifi/academic-core/limep-col.jpg');
  limePT.repeat.set(1 / 2.5, 1 / 2.5);
  const stepT = T('hifi/academic-core/limep-col.jpg');
  stepT.repeat.set(1 / 2.5, 1 / 2.5);
  const pavT = tex('hifi/engineering-fountain/pavers.jpg'),
    pavN = tex('hifi/engineering-fountain/pavers-n.jpg', { srgb: false });
  pavT.repeat.set(1 / 1.1, 1 / 1.1);
  pavN.repeat.set(1 / 1.1, 1 / 1.1);
  const hedgeT = tex('walk/grass-albedo.jpg');
  hedgeT.repeat.set(1.1, 1.1);
  const begT = begoniaTexture();
  if (begT) begT.repeat.set(0.7, 0.7);
  const latT = latticeTexture(),
    farT = farFacadeTexture();
  if (farT) farT.repeat.set(1 / 2.97, 1 / BRICK_TOP);
  const M = {
    brick: rep(pbr('hifi/academic-core/brick', { ns: 0.9, color: 0xc4ada3 }), 1 / 1.4),
    lime: rep(pbr('hifi/academic-core/lime', { noRough: true, roughness: 0.82, ns: 0.6 }), 1 / 3),
    limeP: std({ map: limePT, roughness: 0.85, color: 0xf4f0e8 }),
    col: std({ map: limePT, roughness: 0.8, color: 0xf7f3ea }),
    step: std({ map: stepT, roughness: 0.9, color: 0xe4dfd4 }),
    tileB: std({ map: spanishTileTexture({ seed: 37 }), roughness: 0.72 }),
    tileF: flat(0xa8532f, { roughness: 0.85 }),
    metal: flat(0x8d9091, { roughness: 0.55, metalness: 0.3 }),
    glass: parallaxGlass({
      color: 0x7f909c,
      room: [3.0, 3.6, 5.0],
      lit: 0.5,
      blinds: 0.8,
      fresnel: 1.2,
      seed: 37,
      name: 'hovd_glass',
    }),
    glassD: glassMat({ color: 0x1b2026, roughness: 0.1, metalness: 0.6 }),
    frame: flat(0xebe7dc, { roughness: 0.6 }),
    bronze: flat(0x3d3128, { roughness: 0.45, metalness: 0.5 }),
    granite: flat(0x4a2b27, { roughness: 0.4 }),
    rail: flat(0xf2f1ec, { roughness: 0.5 }),
    roofF: flat(0x56524c, { roughness: 0.95 }),
    dome: std({ map: latT, color: 0xd8d0c0, roughness: 0.75 }),
    lamp: flat(0x2a2a28, { roughness: 0.5, metalness: 0.4 }),
    lampG: std({ color: 0xfff1d0, emissive: new Color(0x6a5a3a), roughness: 0.3 }),
    hedge: std({ map: hedgeT, color: 0x9fb060, roughness: 1 }),
    begonia: std({ map: begT, roughness: 0.95 }),
    mulch: std({ color: 0x3f2c20, roughness: 1, ...POFF }),
    pavers: std({ map: pavT, normalMap: pavN, roughness: 0.92, ...POFF }),
    // warm grey-brown brick pavers of the front walk (photo 04)
    pavW: std({ map: pavT, normalMap: pavN, roughness: 0.92, color: 0xd2b896, ...POFF }), // warm grey-tan brick pavers (photo 04)
    pavB: std({ map: pavT, normalMap: pavN, roughness: 0.92, color: 0x8e6c58, ...POFF }), // darker soldier-course border
    // porch back wall sits in the colonnade's shade (photos read it a tone darker than the shafts)
    limeS: rep(
      pbr('hifi/academic-core/lime', { noRough: true, roughness: 0.9, ns: 0.6, color: 0xbdb6aa }),
      1 / 3,
    ),
    farBrick: std({ map: farT, roughness: 0.95 }),
  };
  const K = new Kit(M),
    F = new Kit(M),
    GK = new Kit(M);
  const solids = [];

  // ================= brick facades =================
  const op = (u, f, o = {}) => ({
    u0: u - f.w / 2,
    u1: u + f.w / 2,
    v0: f.v0,
    v1: f.v1,
    depth: 0.36,
    glass: 'glass',
    frame: 'frame',
    fw: 0.07,
    mull: f.mull,
    tran: f.tran,
    sill: f.noSill ? undefined : { mat: 'limeP', h: 0.1, out: 0.07, ext: 0.08 },
    head: f.head ? { mat: 'limeP', h: 0.32, out: 0.05, ext: 0.14 } : undefined,
    ...o,
  });
  // face-local box: along a0..a1 (x for z-faces, z for x-faces), out d0..d1 from the plane
  const faceBox = (fc, mat, a0, a1, y0, y1, d0, d1) => {
    const p0 = fc.plane + fc.n * d0,
      p1 = fc.plane + fc.n * d1,
      lo = Math.min(p0, p1),
      hi = Math.max(p0, p1);
    if (fc.fz) K.box(mat, Math.min(a0, a1), y0, lo, Math.max(a0, a1), y1, hi);
    else K.box(mat, lo, y0, Math.min(a0, a1), hi, y1, Math.max(a0, a1));
  };
  const faces = [];
  for (const e of wallEdges(RING)) {
    const fz = Math.abs(e.n[1]) > 0.5,
      ax = fz ? 0 : 1,
      plane = fz ? e.a[1] : e.a[0],
      n = Math.sign(fz ? e.n[1] : e.n[0]);
    const t = (e.b[ax] - e.a[ax]) / e.L,
      uOf = (c) => (c - e.a[ax]) * t,
      lo = Math.min(e.a[ax], e.b[ax]),
      hi = Math.max(e.a[ax], e.b[ax]);
    const fc = { e, fz, ax, plane, n, uOf, lo, hi };
    faces.push(fc);
    const porch = fz && n < 0 && Math.abs(plane - ZF) < 0.01 && hi <= XS + 0.01 && lo >= -XS - 0.01;
    if (porch) {
      fc.porch = true;
      continue;
    }
    let cands = [];
    if (fz) cands = [...WING, ...PAV, ...(Math.abs(plane - ZBB) < 0.01 ? BUMP : [])];
    else if (Math.abs(Math.abs(plane) - XP) < 0.01) cands = ENDZ;
    const bays = cands.filter((c) => c > lo + 0.7 && c < hi - 0.7);
    const ops = [];
    for (const c of bays) {
      for (const [k, f] of Object.entries(FLOORS)) {
        if (fz && n < 0 && k === 'b' && Math.abs(c) < SIDE_X1 + 0.2) continue; // behind the side flights
        if (fz && n > 0 && Math.abs(plane - ZBB) < 0.01 && k !== 'b' && Math.abs(c) < 4) continue; // bridge to Elliott
        ops.push(op(fc.uOf(c), f));
        if (f.key) faceBox(fc, 'limeP', c - 0.19, c + 0.19, f.v1, 9.95, 0, 0.07);
      }
    }
    fc.bays = bays;
    K.wall(e.a, e.b, { y0: -0.3, y1: BRICK_TOP, ops, mat: 'brick', su: 1, sv: 1, normal: e.n });
    // end faces: limestone pilasters between the six bays, on a plinth above the water table
    if (!fz && Math.abs(Math.abs(plane) - XP) < 0.01) {
      for (let k = 0; k <= 6; k++) {
        const zc = ZFP + ((ZBP - ZFP) * k) / 6,
          a0 = Math.max(lo, zc - 0.32),
          a1 = Math.min(hi, zc + 0.32);
        faceBox(fc, 'lime', a0, a1, 2.55, 12.6, 0, 0.12);
        faceBox(fc, 'limeP', a0 - 0.03, a1 + 0.03, 12.6, BRICK_TOP, 0, 0.16);
      }
    }
  }
  // pedimented surrounds on the first-floor windows flanking the portico (front, x +-8.985)
  for (const c of [-8.985, 8.985]) {
    const f = FLOORS.f1,
      hw = f.w / 2;
    for (const s of [-1, 1])
      K.box(
        'limeP',
        c + s * (hw + 0.08) - 0.12,
        f.v0 - 0.1,
        ZF - 0.12,
        c + s * (hw + 0.08) + 0.12,
        f.v1 + 0.05,
        ZF,
      );
    K.box('limeP', c - hw - 0.32, f.v1 + 0.05, ZF - 0.16, c + hw + 0.32, f.v1 + 0.42, ZF);
    pediment(K, {
      tymp: 'lime',
      rake: 'limeP',
      zf: ZF - 0.06,
      nz: -1,
      x0: c,
      yb: f.v1 + 0.42,
      hw: hw + 0.42,
      rise: 0.55,
      th: 0.16,
      proj: 0.16,
      back: ZF,
    });
  }

  // ================= limestone bands + main entablature (every face but the porch wall) =================
  const bandsOpen = (mat, y0, y1, out) => K.band(mat, RO, y0, y1, out, { closed: false, s: 1 });
  bandsOpen('limeP', -0.3, 0.3, 0.06);
  bandsOpen('lime', 2.2, 2.55, 0.08);
  bandsOpen('lime', 9.95, 10.75, 0.08);
  bandsOpen('limeP', 10.75, 10.9, 0.14);
  bandsOpen('limeP', BRICK_TOP, 13.2, 0.05);
  bandsOpen('lime', 13.2, 13.5, 0.02);
  bandsOpen('limeP', 13.5, 13.6, 0.14);
  bandsOpen('limeP', 13.6, 13.75, 0.1);
  bandsOpen('limeP', 13.75, 13.95, 0.6);
  bandsOpen('limeP', 13.95, EAVE, 0.66);
  for (const fc of faces) {
    // dentils under the corona
    if (fc.porch) continue;
    const a0 = fc.lo + 0.05,
      a1 = fc.hi - 0.05;
    if (a1 - a0 < 0.3) continue;
    if (fc.fz)
      dentilsX(K, 'limeP', a0, a1, fc.plane + fc.n * 0.1, fc.n, 13.6, 13.75, {
        w: 0.1,
        gap: 0.1,
        depth: 0.12,
      });
    else
      dentilsZ(K, 'limeP', a0, a1, fc.plane + fc.n * 0.1, fc.n, 13.6, 13.75, {
        w: 0.1,
        gap: 0.1,
        depth: 0.12,
      });
  }
  // close the wing cornice where it meets the portico
  for (const s of [-1, 1])
    K.box('limeP', s < 0 ? -XS : 6.9, BRICK_TOP, ZF - 0.66, s < 0 ? -6.9 : XS, EAVE, ZF);

  // ================= roofs =================
  // Esri ortho (docs/alt/academic-core.md): each side block is a hipped barrel-tile band ~4.8 m deep around a flat
  // membrane deck; the centre (|x| < 7.5) is a tile gable running from the pediment to the rear wall.
  roofs(K, 'tileB', BAR);
  // antefixes along the eaves (small upright palmette tiles)
  {
    const eaveRing = [
        [-28.6, ZF - 0.6],
        [28.6, ZF - 0.6],
      ],
      fx = [];
    for (let x = -21.6; x <= 21.6; x += 1.5) if (Math.abs(x) > 7.9) fx.push([x, ZF - 0.62, -1]);
    for (let x = -21.6; x <= 21.6; x += 1.5) if (Math.abs(x) > 7.9) fx.push([x, ZB + 0.62, 1]);
    for (const s of [-1, 1])
      for (let x = 22.9; x <= 35.0; x += 1.5) {
        fx.push([s * x, ZFP - 0.62, -1]);
        fx.push([s * x, ZBP + 0.62, 1]);
      }
    for (const [x, z, n] of fx)
      K.box(
        'limeP',
        x - 0.08,
        EAVE - 0.02,
        z - 0.025 * n - 0.02,
        x + 0.08,
        EAVE + 0.2,
        z - 0.025 * n + 0.02,
      );
    for (const s of [-1, 1])
      for (let z = ZFP + 0.4; z <= ZBP - 0.3; z += 1.5)
        K.box(
          'limeP',
          s * (XP + 0.62) - 0.02,
          EAVE - 0.02,
          z - 0.08,
          s * (XP + 0.62) + 0.02,
          EAVE + 0.2,
          z + 0.08,
        );
    void eaveRing;
  }
  // rooftop units on the decks (grey boxes seen in the ortho)
  for (const [x, z, w, d, hgt] of [
    [-14.5, -1.5, 2.4, 1.6, 0.7],
    [16.0, 1.8, 1.8, 1.8, 0.6],
    [-29.0, -2.5, 1.4, 1.2, 0.6],
    [28.8, 2.0, 2.0, 1.4, 0.7],
  ])
    K.box('metal', x - w / 2, DECK_Y, z - d / 2, x + w / 2, DECK_Y + hgt, z + d / 2, {
      skip: ['bottom'],
    });
  // centre attic (closes the gable eaves between the portico entablature and the rear wall) + rear parapet gable
  // (ortho: pale coping round the rear end, no tile overhang there)
  K.box('limeP', -XS, EAVE - 0.05, -7.0, XS, PED_YB, ZBB, { skip: ['bottom'] });
  for (const zz of [ZBB + 0.02, ZBB - 0.35])
    K.b('limeP').tri(
      [-PED_HW, PED_YB, zz],
      [PED_HW, PED_YB, zz],
      [0, PED_APEX + 0.3, zz],
      [0, 0],
      [6, 0],
      [3, 1.3],
    );
  for (const s of [-1, 1]) {
    K.b('limeP').q(
      [s * PED_HW, PED_YB, ZBB - 0.35],
      [s * PED_HW, PED_YB, ZBB + 0.02],
      [0, PED_APEX + 0.3, ZBB + 0.02],
      [0, PED_APEX + 0.3, ZBB - 0.35],
    );
    capRoll(
      K.b('limeP'),
      [s * (PED_HW + 0.12), PED_YB + 0.12, ZBB - 0.16],
      [0, PED_APEX + 0.42, ZBB - 0.16],
      0.22,
      3,
    );
  }
  K.box('limeP', -XS - 0.12, PED_YB - 0.25, ZBB, XS + 0.12, PED_YB, ZBB + 0.18);

  // ================= portico =================
  // podium / porch
  K.box('step', -PODW, -0.3, STAIR_Z1, PODW, PORCH, ZF);
  // porch back wall: limestone ashlar with three bronze doors + transoms, flanking windows, two upper storeys
  {
    const fc = faces.find((f) => f.porch),
      ops = [];
    for (const x of [-2.56, 0, 2.56]) {
      // the centre door stands open into the lobby (lazy interior): no leaf glass, a granite threshold through the reveal
      if (x === 0)
        ops.push({
          u0: fc.uOf(x) - 0.74,
          u1: fc.uOf(x) + 0.74,
          v0: PORCH,
          v1: 5.15,
          depth: 0.5,
          glass: null,
          recessMat: 'limeP',
          noSillFace: true,
        });
      else
        ops.push({
          u0: fc.uOf(x) - 0.74,
          u1: fc.uOf(x) + 0.74,
          v0: PORCH,
          v1: 5.15,
          depth: 0.5,
          glass: 'glassD',
          frame: 'frame',
          fw: 0.1,
          mull: [0.5],
          recessMat: 'limeP',
          noSillFace: true,
        });
      ops.push({
        u0: fc.uOf(x) - 0.74,
        u1: fc.uOf(x) + 0.74,
        v0: 5.27,
        v1: 5.85,
        depth: 0.45,
        glass: 'glassD',
        frame: 'bronze',
        fw: 0.06,
        mull: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6],
        tran: [0.5],
        recessMat: 'limeP',
      });
      if (x === 0)
        K.box('granite', -0.74, PORCH - 0.03, ZF - 0.06, 0.74, PORCH + 0.005, -9.5); // threshold
      else K.box('granite', x - 0.8, PORCH, ZF - 0.04, x + 0.8, PORCH + 0.22, ZF + 0.02); // dark granite kick strip
    }
    for (const x of [-5.12, 5.12])
      ops.push({
        u0: fc.uOf(x) - 0.65,
        u1: fc.uOf(x) + 0.65,
        v0: 3.3,
        v1: 6.1,
        depth: 0.42,
        glass: 'glass',
        frame: 'frame',
        fw: 0.07,
        mull: [0.5],
        tran: [0.75],
        recessMat: 'limeP',
        sill: { mat: 'limeP', h: 0.1, out: 0.06 },
      });
    for (const x of [-5.12, -2.56, 0, 2.56, 5.12]) {
      ops.push({
        u0: fc.uOf(x) - 0.8,
        u1: fc.uOf(x) + 0.8,
        v0: 6.95,
        v1: 9.3,
        depth: 0.42,
        glass: 'glass',
        frame: 'frame',
        fw: 0.07,
        mull: [0.5],
        tran: [0.36, 0.7],
        recessMat: 'limeP',
        sill: { mat: 'limeP', h: 0.1, out: 0.06 },
      });
      ops.push({
        u0: fc.uOf(x) - 0.8,
        u1: fc.uOf(x) + 0.8,
        v0: 10.7,
        v1: 12.1,
        depth: 0.42,
        glass: 'glass',
        frame: 'frame',
        fw: 0.07,
        mull: [0.5],
        tran: [0.5],
        recessMat: 'limeP',
        sill: { mat: 'limeP', h: 0.1, out: 0.06 },
      });
    }
    K.wall(fc.e.a, fc.e.b, {
      y0: PORCH,
      y1: CEIL + 0.02,
      ops,
      mat: 'limeS',
      su: 1,
      sv: 1,
      normal: fc.e.n,
    });
    // door architraves + cornice hoods; small pediment over the centre door
    for (const x of [-2.56, 0, 2.56]) {
      for (const s of [-1, 1])
        K.box('limeP', x + s * 0.86 - 0.12, PORCH, ZF - 0.1, x + s * 0.86 + 0.12, 6.42, ZF);
      K.box('lime', x - 0.74, 5.9, ZF - 0.05, x + 0.74, 6.42, ZF); // carved frieze panel over the grille
      K.box('limeP', x - 1.15, 6.42, ZF - 0.2, x + 1.15, 6.58, ZF);
    }
    pediment(K, {
      tymp: 'lime',
      rake: 'limeP',
      zf: ZF - 0.1,
      nz: -1,
      x0: 0,
      yb: 6.58,
      hw: 1.2,
      rise: 0.5,
      th: 0.15,
      proj: 0.12,
      back: ZF,
    });
    // antae at the wall ends
    for (const s of [-1, 1]) {
      K.box('lime', s * 6.95 - 0.45, PORCH, ZF - 0.32, s * 6.95 + 0.45, 12.65, ZF);
      K.box('limeP', s * 6.95 - 0.55, PORCH, ZF - 0.42, s * 6.95 + 0.55, PORCH + 0.35, ZF);
      K.box('limeP', s * 6.95 - 0.55, 12.65, ZF - 0.42, s * 6.95 + 0.55, CEIL, ZF);
    }
  }
  // columns
  for (const x of COLX)
    column(K, 'col', x, COLZ, PORCH, CEIL, {
      D: COLD,
      plinth: 0.3,
      order: 'corinthian',
      n: 18,
      plinthMat: 'limeP',
    });
  // entablature (runs back over the main cornice into the roof)
  {
    const ZE = -7.0;
    K.box('limeP', -6.87, CEIL, -13.92, 6.87, 13.47, ZE);
    K.box('limeP', -6.92, 13.47, -13.97, 6.92, 13.7, ZE);
    K.box('limeP', -6.97, 13.7, -14.02, 6.97, 13.95, ZE);
    K.box('lime', -6.95, 13.95, -14.0, 6.95, 14.7, ZE);
    K.box('limeP', -7.07, 14.7, -14.12, 7.07, 14.8, ZE);
    dentilsX(K, 'limeP', -6.95, 6.95, -14.12, -1, 14.8, 14.98, { w: 0.1, gap: 0.1, depth: 0.1 });
    for (const s of [-1, 1])
      dentilsZ(K, 'limeP', -14.1, -10.4, s * 7.07, s, 14.8, 14.98, {
        w: 0.1,
        gap: 0.1,
        depth: 0.1,
      });
    K.box('limeP', -7.12, 14.8, -14.17, 7.12, 14.98, ZE);
    K.box('limeP', -7.45, 14.98, -14.5, 7.45, 15.35, ZE);
    K.box('limeP', -7.52, 15.35, -14.57, 7.52, PED_YB, ZE);
    // coffered porch ceiling beams over the column line
    for (const x of COLX) K.box('limeP', x - 0.3, CEIL - 0.25, -13.9, x + 0.3, CEIL, ZF);
  }
  // pediment + acroterion + portico roof
  pediment(K, {
    tymp: 'lime',
    rake: 'limeP',
    zf: -14.0,
    nz: -1,
    x0: 0,
    yb: PED_YB,
    hw: PED_HW,
    rise: PED_APEX - PED_YB,
    th: 0.76,
    proj: 0.57,
    back: -13.2,
    dent: { w: 0.1, gap: 0.1, depth: 0.1, h: 0.16 },
  });
  {
    const zA = -14.35;
    K.box('limeP', -0.42, PED_APEX - 0.2, zA - 0.3, 0.42, PED_APEX + 0.22, zA + 0.3);
    const prof = (y) => {
      const t = (y - (PED_APEX + 0.22)) / 0.95;
      return t < 0.15
        ? 0.36
        : t < 0.55
          ? 0.36 + (t - 0.15) * 0.5
          : Math.max(0.02, 0.56 - (t - 0.55) * 1.2);
    };
    const ys = [];
    for (let i = 0; i <= 10; i++) ys.push(PED_APEX + 0.22 + (0.95 * i) / 10);
    for (const zz of [zA - 0.06, zA + 0.06])
      faceZ(
        K,
        'limeP',
        zz,
        zz < zA ? -1 : 1,
        ys,
        (y) => -prof(y),
        (y) => prof(y),
        () => null,
        1,
        1,
      );
  }

  // ================= stairs, cheek walls, railings, side flights =================
  K.steps('step', [0, STAIR_Z0], [0, 1], SHW * 2, NR, RISE, TREAD);
  const slopeBox = (mat, x0, x1, z0, z1, yA, yB) => {
    // top slopes from yA at z0 to yB at z1, bottom at -0.3
    const B = K.b(mat),
      y0 = -0.3;
    B.q([x0, y0, z0], [x1, y0, z0], [x1, yA, z0], [x0, yA, z0]);
    B.q([x1, y0, z1], [x0, y0, z1], [x0, yB, z1], [x1, yB, z1]);
    B.q([x0, y0, z1], [x0, y0, z0], [x0, yA, z0], [x0, yB, z1]);
    B.q([x1, y0, z0], [x1, y0, z1], [x1, yB, z1], [x1, yA, z0]);
    B.q([x0, yA, z0], [x1, yA, z0], [x1, yB, z1], [x0, yB, z1]);
  };
  for (const s of [-1, 1]) {
    const xa = s < 0 ? -CHEEK : SHW,
      xb = s < 0 ? -SHW : CHEEK;
    slopeBox('limeP', xa, xb, STAIR_Z0, STAIR_Z1, RISE + 0.25, PORCH + 0.25);
    solids.push({
      poly: [
        [xa, STAIR_Z0],
        [xb, STAIR_Z0],
        [xb, STAIR_Z1],
        [xa, STAIR_Z1],
      ].map(([x, z]) => W(x, z)),
      topY: PORCH + 1.2,
    });
    const xr = (s * (SHW + CHEEK)) / 2;
    railing(K, 'rail', [xr, STAIR_Z0 + 0.1], [xr, STAIR_Z1], RISE + 0.25, {
      h: 1.0,
      dy: PORCH - RISE,
      sp: 0.14,
    });
    railing(K, 'rail', [xr, STAIR_Z1], [s * PODW, STAIR_Z1], PORCH + 0.25, { h: 1.0, sp: 0.14 });
    railing(K, 'rail', [s * PODW, STAIR_Z1], [s * PODW, SIDE_Z0], PORCH, { h: 1.0, sp: 0.14 });
    handrail(
      K,
      'rail',
      [s * 1.55, STAIR_Z0 + 0.15],
      [s * 1.55, STAIR_Z1 - 0.1],
      RISE,
      PORCH - RISE,
      { h: 0.9, th: 0.05, posts: 4 },
    );
    // side flight descending outward along the facade
    K.steps('step', [s * SIDE_X1, (SIDE_Z0 + ZF) / 2], [-s, 0], ZF - SIDE_Z0, NR, RISE, SIDE_T);
    K.box(
      'limeP',
      s < 0 ? -SIDE_X1 - 0.05 : PODW,
      -0.3,
      SIDE_Z0 - 0.3,
      s < 0 ? -PODW : SIDE_X1 + 0.05,
      0.35,
      SIDE_Z0,
    );
    railing(K, 'rail', [s * PODW, SIDE_Z0 - 0.12], [s * (SIDE_X1 - 0.1), SIDE_Z0 - 0.12], PORCH, {
      h: 1.0,
      dy: RISE - PORCH,
      sp: 0.14,
    });
    solids.push({
      poly: [
        [s * PODW, SIDE_Z0 - 0.3],
        [s * SIDE_X1, SIDE_Z0 - 0.3],
        [s * SIDE_X1, SIDE_Z0],
        [s * PODW, SIDE_Z0],
      ].map(([x, z]) => W(x, z)),
      topY: 1.2,
    });
    solids.push({
      poly: [
        [s * CHEEK, STAIR_Z1 - 0.05],
        [s * PODW, STAIR_Z1 - 0.05],
        [s * PODW, SIDE_Z0],
        [s * (PODW - 0.15), SIDE_Z0],
        [s * (PODW - 0.15), STAIR_Z1 + 0.1],
        [s * CHEEK, STAIR_Z1 + 0.1],
      ].map(([x, z]) => W(x, z)),
      topY: PORCH + 1.0,
    });
  }

  // ================= bridge to Elliott Hall (2 storeys over the walk) =================
  {
    const x0 = -3.6,
      x1 = 3.8,
      z0 = ZBB,
      z1 = 19.3,
      y0 = 3.4,
      y1 = 12.3;
    for (const [a, b, nx] of [
      [[x0, z1], [x0, z0], -1],
      [[x1, z0], [x1, z1], 1],
    ]) {
      const ops = [];
      for (const zc of [12.6, 15.0, 17.4])
        for (const [v0, v1] of [
          [4.5, 6.7],
          [8.1, 10.3],
        ]) {
          const u = (zc - a[1]) * Math.sign(b[1] - a[1]);
          ops.push({
            u0: u - 0.6,
            u1: u + 0.6,
            v0,
            v1,
            depth: 0.2,
            glass: 'glass',
            frame: 'frame',
            fw: 0.07,
            mull: [0.5],
            sill: { mat: 'limeP', h: 0.1, out: 0.06 },
          });
        }
      K.wall(a, b, { y0, y1, ops, mat: 'brick', su: 1, sv: 1, normal: [nx, 0] });
    }
    K.box('limeP', x0 - 0.05, y0 - 0.25, z0, x1 + 0.05, y0, z1, { skip: ['pz', 'nz'] });
    K.box('roofF', x0, y1 - 0.02, z0, x1, y1, z1, { skip: ['bottom', 'pz', 'nz', 'px', 'nx'] });
    K.parapet(
      'brick',
      [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ],
      y1,
      12.85,
      0.3,
      { coping: 'limeP', copOut: 0.05, copH: 0.1 },
    );
    solids.push({
      poly: [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ].map(([x, z]) => W(x, z)),
      baseY: y0,
      topY: 12.6,
      noNav: true,
    });
  }

  // ================= forecourt (local; ground pieces always drawn) =================
  const rect = (x0, z0, x1, z1) => [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
  // photos 04/06: one long warm grey-brown paver walk from the fountain ring to the stair (no cross walk), limestone
  // curbs. The low limestone wall + hedge, the two pairs of lattice-dome piers and the begonia beds sit at the FOUNTAIN
  // end of the walk (photo 04: beds in front of the wall on the Oval side, crabapples behind it; photo 06: piers in
  // the foreground, a deep paved run to the stair). The beds curve because they follow the fountain ring.
  const [FCX, FCZ] = L(23.83, -150.88),
    R_RING = 32.8,
    zRing = (x) => FCZ + Math.sqrt(Math.max(0, R_RING * R_RING - (x - FCX) * (x - FCX)));
  const WZ = -37.0; // wall face (Oval side)
  const WALK = rect(-4.0, -38.6, 4.0, STAIR_Z0 + 0.02),
    FORE = rect(-7.3, -26.0, 7.3, STAIR_Z0 + 0.02);
  for (const p of [WALK, FORE]) fillPoly(GK.b('pavW'), p, 0.035, 1);
  // darker paver border: 0.45 m bands inside the curbs and round the stair-foot apron
  for (const s of [-1, 1]) {
    fillPoly(GK.b('pavB'), rect(s < 0 ? -4.0 : 3.55, -38.6, s < 0 ? -3.55 : 4.0, -26.0), 0.037, 1);
    fillPoly(
      GK.b('pavB'),
      rect(s < 0 ? -7.3 : 6.85, -26.0, s < 0 ? -6.85 : 7.3, STAIR_Z0 + 0.02),
      0.037,
      1,
    );
    fillPoly(GK.b('pavB'), rect(s < 0 ? -7.3 : 4.0, -26.0, s < 0 ? -4.0 : 7.3, -25.55), 0.037, 1);
  }
  fillPoly(GK.b('pavB'), rect(-3.55, -38.6, 3.55, -38.15), 0.037, 1);
  fillPoly(GK.b('pavW'), rect(-PODW - 0.6, STAIR_Z0 - 0.4, PODW + 0.6, STAIR_Z0 + 0.02), 0.036, 1);
  for (const s of [-1, 1])
    fillPoly(
      GK.b('pavers'),
      rect(s < 0 ? -SIDE_X1 - 2.2 : PODW, ZF - 2.6, s < 0 ? -PODW : SIDE_X1 + 2.2, ZF),
      0.036,
      1,
    );
  for (const s of [-1, 1])
    GK.box('limeP', s < 0 ? -4.25 : 4.0, -0.1, WZ + 0.6, s < 0 ? -4.0 : 4.25, 0.11, -26.0, {
      skip: ['bottom'],
    }); // walk curbs
  const WALL_X = 20.0,
    B0 = 6.4,
    B1 = 19.0,
    bedClear = [];
  for (const s of [-1, 1]) {
    const xa = s < 0 ? -WALL_X : 4.6,
      xb = s < 0 ? -4.6 : WALL_X;
    K.box('limeP', xa, -0.2, WZ, xb, 0.62, WZ + 0.55, { skip: ['bottom'] });
    K.box('limeP', xa - 0.05, 0.62, WZ - 0.06, xb + 0.05, 0.74, WZ + 0.61, { skip: ['bottom'] });
    K.box(
      'limeP',
      s < 0 ? xa - 0.05 : xb - 0.55,
      -0.2,
      WZ - 0.06,
      s < 0 ? xa + 0.55 : xb + 0.05,
      0.86,
      WZ + 0.61,
      { skip: ['bottom'] },
    ); // end block
    const ha = s < 0 ? -WALL_X + 0.1 : 4.7,
      hb = s < 0 ? -4.7 : WALL_X - 0.1;
    K.box('hedge', ha, 0, WZ + 0.61, hb, 1.2, WZ + 1.9, { skip: ['bottom'] });
    solids.push({ poly: rect(xa, WZ - 0.06, xb, WZ + 1.9).map(([x, z]) => W(x, z)), topY: 1.25 });
    // begonia band following the ring, 0.5 m off its edge, 1.4 m deep; mounded crown, mulch apron
    const N = 12,
      ax = (a0, a1, i) => a0 + ((a1 - a0) * i) / N;
    const band = (d) => {
      const p = [];
      for (let i = 0; i <= N; i++) {
        const x = s * ax(B0 + d, B1 - d, i);
        p.push([x, zRing(x) + 0.5 + d]);
      }
      for (let i = N; i >= 0; i--) {
        const x = s * ax(B0 + d, B1 - d, i);
        p.push([x, Math.min(WZ - 0.4, zRing(x) + 1.9) - d]);
      }
      return p;
    };
    const outer = band(0),
      lo = band(0.12),
      hi = band(0.32);
    bedClear.push(outer);
    let area = 0;
    for (let i = 0; i < lo.length; i++) {
      const u = lo[i],
        v = lo[(i + 1) % lo.length];
      area += u[0] * v[1] - v[0] * u[1];
    }
    fillPoly(GK.b('mulch'), outer, 0.04, 1);
    const B = K.b('begonia'),
      yT = 0.32;
    fillPoly(B, hi, yT, 0.7);
    for (let i = 0; i < lo.length; i++) {
      // skirt normals face out
      let j = (i + 1) % lo.length,
        a = i;
      if (area > 0) [a, j] = [j, a];
      B.q(
        [lo[a][0], 0.04, lo[a][1]],
        [lo[j][0], 0.04, lo[j][1]],
        [hi[j][0], yT, hi[j][1]],
        [hi[a][0], yT, hi[a][1]],
        0.7,
        0.7,
      );
    }
    // dome piers at the walk mouth: one at the wall end, one a step forward toward the fountain (photos 04/06)
    for (const [px, pz] of [
      [s * 4.75, WZ + 0.3],
      [s * 5.55, WZ - 1.2],
    ]) {
      domePier(K, 'limeP', 'dome', px, pz, -0.2, { s: 0.92, h: 0.95, dome: 0.4 });
      solids.push({
        poly: rect(px - 0.55, pz - 0.55, px + 0.55, pz + 0.55).map(([x, z]) => W(x, z)),
        topY: 1.6,
      });
    }
  }
  // lamps on tall limestone pedestals either side of the stair foot (photo 06 shows the right one; mirrored)
  for (const px of [-9.4, 9.4]) {
    const pz = -21.6;
    K.box('limeP', px - 0.45, -0.2, pz - 0.45, px + 0.45, 0.3, pz + 0.45, { skip: ['bottom'] });
    K.box('limeP', px - 0.36, 0.3, pz - 0.36, px + 0.36, 2.1, pz + 0.36, { skip: ['bottom'] });
    K.box('limeP', px - 0.44, 2.1, pz - 0.44, px + 0.44, 2.26, pz + 0.44, { skip: ['bottom'] });
    lathe(
      K.b('lamp'),
      px,
      pz,
      [
        [0.12, 2.26],
        [0.1, 2.5],
        [0.22, 2.6],
        [0.24, 2.62],
      ],
      10,
      { crease: 0.5 },
    );
    lathe(
      K.b('lampG'),
      px,
      pz,
      [
        [0.2, 2.62],
        [0.26, 2.95],
        [0.24, 3.05],
      ],
      10,
      { crease: 0.5 },
    );
    lathe(
      K.b('lamp'),
      px,
      pz,
      [
        [0.25, 3.05],
        [0.2, 3.18],
        [0.04, 3.3],
        [0.001, 3.32],
      ],
      10,
      { crease: 0.5 },
    );
    solids.push({
      poly: rect(px - 0.5, pz - 0.5, px + 0.5, pz + 0.5).map(([x, z]) => W(x, z)),
      topY: 3.3,
    });
  }
  // name stone on the lawn left of the walk (position assumed; Purdue standard cut-limestone sign)
  {
    const sx = -8.6,
      sz = -31.8;
    K.box('limeP', sx - 1.45, -0.2, sz - 0.2, sx + 1.45, 0.14, sz + 0.2, { skip: ['bottom'] });
    K.box('lime', sx - 1.35, 0.14, sz - 0.14, sx + 1.35, 0.78, sz + 0.14, { skip: ['bottom'] });
    strokeText3D(
      K,
      'bronze',
      'HOVDE HALL',
      (u) => ({ p: [sx - u, 0.5, sz - 0.14], t: [-1, 0], n: [0, -1] }),
      { h: 0.26, w: 0.18, gap: 0.06, space: 0.2, thick: 0.035, depth: 0.03 },
    );
    solids.push({
      poly: rect(sx - 1.45, sz - 0.2, sx + 1.45, sz + 0.2).map(([x, z]) => W(x, z)),
      topY: 0.8,
    });
  }

  // ================= far LOD =================
  F.ringWalls('farBrick', RING.slice().reverse(), -0.3, BRICK_TOP, 1);
  F.band('limeP', RING, BRICK_TOP, EAVE, 0.5, { s: 1 });
  roofs(F, 'tileF', null);
  F.box('limeP', -XS, EAVE - 0.05, -7.0, XS, PED_YB, ZBB, { skip: ['bottom'] });
  F.b('limeP').tri(
    [-PED_HW, PED_YB, ZBB + 0.01],
    [PED_HW, PED_YB, ZBB + 0.01],
    [0, PED_APEX + 0.3, ZBB + 0.01],
    [0, 0],
    [6, 0],
    [3, 1.3],
  );
  F.box('limeP', -PODW, -0.3, STAIR_Z1, PODW, PORCH, ZF);
  {
    const B = F.b('limeP');
    B.q([-SHW, 0, STAIR_Z0], [SHW, 0, STAIR_Z0], [SHW, PORCH, STAIR_Z1], [-SHW, PORCH, STAIR_Z1]);
  }
  for (const x of COLX) F.cyl('limeP', x, COLZ, (COLD / 2) * 0.92, PORCH, CEIL, 8, { caps: false });
  F.box('limeP', -7.5, CEIL, -14.55, 7.5, PED_YB, ZF);
  faceZ(
    F,
    'limeP',
    -14.3,
    -1,
    [PED_YB, PED_APEX],
    (y) => -PED_HW * (1 - (y - PED_YB) / (PED_APEX - PED_YB)),
    (y) => PED_HW * (1 - (y - PED_YB) / (PED_APEX - PED_YB)),
  );
  F.box('farBrick', -3.6, 3.4, ZBB, 3.8, 12.85, 19.3, { skip: ['pz', 'nz'] });
  F.box('limeP', -PODW, 0, ZF - 0.01, PODW, CEIL, ZF, {
    skip: ['pz', 'top', 'bottom', 'px', 'nx'],
  });

  // ================= assemble =================
  packPlain(K, F, GK);
  const near = K.group(ID + ':near'),
    far = F.group(ID + ':far'),
    always = GK.group(ID + ':ground');
  for (const m of always.children) m.castShadow = false;
  const inner = new Group();
  inner.name = ID + ':local';
  inner.position.set(C0, 0, C1);
  inner.rotation.y = TH;
  const { root } = lodRoot(ID, near, far, [0, 0], FAR, always);
  // lodRoot measures camera distance in its own (world) frame: wrap the local-frame groups and drive the swap from world C
  const pump = root.children.find((c) => c.name === ID + ':lod');
  root.remove(pump);
  inner.add(root);
  const group = new Group();
  group.name = ID;
  group.add(inner);
  const pump2 = new Mesh(
    new BoxGeometry(0.01, 0.01, 0.01),
    new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  );
  pump2.frustumCulled = false;
  pump2.name = ID + ':lod';
  pump2.position.set(C0, 0, C1);
  const forceFar = typeof location !== 'undefined' && /[?&]far=1/.test(location.search || '');
  near.visible = !forceFar;
  far.visible = forceFar;
  // trees: the crabapples on the front lawn (OSM natural=tree), planted in world coords
  const TREES = [
    [-19.34, -38.13],
    [-12.48, -34.66],
    [11.2, -34.92],
    [17.71, -39.14],
    [-32.58, -15.52],
    [-21.92, -20.98],
    [-9.86, -20.08],
    [11.81, -19.35],
    [22.03, -20.24],
    [29.06, -30.19],
    [35.27, -30.6],
  ];
  const walkPts = TREES.map(([x, z], i) => {
    const [X, Z] = W(x, z);
    return { x: X, z: Z, sp: 'pear', scale: 0.85 + (i % 3) * 0.08 };
  });
  const trees = buildWalkTrees({
    trees: walkPts,
    // purple-leaf crabapples (photo 04): broader crowns, dark wine/bronze-green foliage
    species: {
      pear: {
        crown: [3.3, 3.5, 3.3],
        cy: 4.6,
        pal: {
          autumn: ['#5c2a2e', '#74363a', '#4e3a2a', '#6a4a32'],
          summer: ['#5a2e34', '#4a4430', '#3e4a2c'],
          spring: ['#c88aa0', '#e0b8c4'],
          winter: ['#5a4a42'],
        },
      },
    },
  });
  trees.name = 'trees';
  pump2.onBeforeRender = (r, sc, camera) => {
    if (camera.isPerspectiveCamera && !forceFar) {
      const d = Math.hypot(camera.position.x - C0, camera.position.z - C1),
        isFar = d > FAR + (far.visible ? -15 : 0);
      near.visible = !isFar;
      far.visible = isFar;
    }
    trees.update(camera);
  };
  group.add(pump2, trees);

  // ================= solids / clear / masks / floor =================
  const ringW = RING.map(([x, z]) => W(x, z));
  const Wp = (p) => p.map(([a, b]) => W(a, b));
  // the shell split round the lazy first-floor interior (HVI.ROOMS: vestibule + main hall, cross corridor, the two stair
  // wells, rear hall, room 119) on a coordinate-compressed grid over the ring blocks: cells outside the rooms are solid to
  // the roof; the rooms (and the centre door) get the basement under the floor, and the upper floors over their ceilings
  // become projectile proxies from the ground (the wells open to WC). Runs merge along z, then equal columns along x.
  {
    const RINGR = [
      [-XP, ZFP, -XC, ZBP],
      [XC, ZFP, XP, ZBP],
      [-XC, ZF, XC, ZB],
      [-XS, ZB, XS, ZBB],
    ];
    const DOORR = [-HVI.DOOR_HW, ZF, HVI.DOOR_HW, HVI.VZ];
    const all = [...RINGR, ...HVI.ROOMS, DOORR];
    const inR = (x, z, r) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
    const xs = [...new Set(all.flatMap((r) => [r[0], r[2]]).concat([-XS, XS]))].sort(
      (a, b) => a - b,
    );
    const zs = [...new Set(all.flatMap((r) => [r[1], r[3]]))].sort((a, b) => a - b);
    const kind = (x, z) => {
      if (!RINGR.some((r) => inR(x, z, r))) return '';
      const top = Math.abs(x) < XS ? 15.5 : 16.5;
      if (inR(x, z, DOORR)) return 'D';
      if (!HVI.ROOMS.some((r) => inR(x, z, r))) return `S${top}`;
      return `${HVI.WELLS.some((r) => inR(x, z, r)) ? 'W' : 'R'}${top}`;
    };
    const cols = [];
    for (let i = 0; i + 1 < xs.length; i++) {
      const xm = (xs[i] + xs[i + 1]) / 2,
        runs = [];
      for (let j = 0; j + 1 < zs.length; j++) {
        const k = kind(xm, (zs[j] + zs[j + 1]) / 2),
          last = runs[runs.length - 1];
        if (last && last[2] === k && last[1] === zs[j]) last[1] = zs[j + 1];
        else runs.push([zs[j], zs[j + 1], k]);
      }
      const sig = JSON.stringify(runs),
        prev = cols[cols.length - 1];
      if (prev && prev.sig === sig && prev.x1 === xs[i]) prev.x1 = xs[i + 1];
      else cols.push({ x0: xs[i], x1: xs[i + 1], runs, sig });
    }
    for (const { x0, x1, runs } of cols)
      for (const [z0, z1, k] of runs) {
        if (!k) continue;
        const poly = Wp(rect(x0, z0, x1, z1)),
          top = +k.slice(1);
        if (k[0] === 'S') {
          solids.push({ poly, topY: top });
          continue;
        }
        solids.push({ poly, baseY: 0, topY: PORCH });
        if (k === 'D') solids.push({ poly, baseY: PORCH + HVI.DOOR_TOP, topY: 15.5, noNav: true });
        else
          solids.push({
            poly,
            baseY: PORCH + (k[0] === 'W' ? HVI.WC : HVI.CH),
            topY: top,
            proxyFrom: 0,
            noNav: true,
          });
      }
  }
  // the front flight, the porch and the two side flights as stepped solids (walk mode reads `floor`; the shooter's capsule
  // and the bots need colliders to climb to the door): step i covers i*TREAD..(i+1)*TREAD from the foot at (i+1)*RISE
  for (let i = 0; i < NR; i++)
    solids.push({
      poly: Wp(rect(-SHW, STAIR_Z0 + i * TREAD, SHW, STAIR_Z0 + (i + 1) * TREAD)),
      topY: (i + 1) * RISE,
      surface: 'stone',
    });
  solids.push({ poly: Wp(rect(-PODW, STAIR_Z1, PODW, ZF)), topY: PORCH, surface: 'stone' });
  for (const s of [-1, 1])
    for (let i = 0; i < NR; i++) {
      const a = SIDE_X1 - (i + 1) * SIDE_T,
        b = SIDE_X1 - i * SIDE_T;
      solids.push({
        poly: Wp(rect(s < 0 ? -b : a, SIDE_Z0, s < 0 ? -a : b, ZF)),
        topY: (i + 1) * RISE,
        surface: 'stone',
      });
    }
  // interior colliders, lights and nav from a dry pass of the plan; the geometry is built lazily near the door
  const DK = createInterior({
    origin: [C0, C1],
    yaw: TH,
    baseY: PORCH,
    dry: true,
    name: 'hovde-interior',
  });
  runPlan(hovdePlan(DK, true));
  const dk = DK.finish();
  solids.push(...dk.solids);
  const IM = hovdeInteriorMats();
  let building = null;
  const buildInterior = () =>
    (building ??= (async () => {
      const IK = createInterior({
        origin: [C0, C1],
        yaw: TH,
        baseY: PORCH,
        meshOnly: true,
        materials: IM,
        name: 'hovde-interior',
      });
      await runPlan(hovdePlan(IK, false), 3);
      const { tris } = IK.finish();
      IK.group.userData.tris = tris;
      IK.group.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = false;
        }
      }); // no sun shadow inside (the shells cast none)
      return { group: IK.group };
    })());
  const interior = {
    anchor: W(0, 0),
    radius: 120,
    show: 25,
    see: 60,
    entrances: [[...W(0, -9.0), PORCH + 1.2]],
    warm: IM,
    build: buildInterior,
  };
  // camera-containment boxes: world-aligned 1 m rows of runs inside the rooms (to the room ceiling), the wells to theirs
  const interiorBoxes = [];
  const scan = (rects, y1) => {
    const inA = (X, Z) => {
      const [x, z] = L(X, Z);
      return rects.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
    };
    const P = rects.flatMap((r) => Wp(rect(...r))),
      xs = P.map((p) => p[0]),
      zs = P.map((p) => p[1]);
    const x0 = Math.min(...xs),
      x1 = Math.max(...xs);
    for (let z0 = Math.min(...zs); z0 < Math.max(...zs); z0 += 1.0) {
      const z1 = z0 + 1.0;
      let run = null;
      const close = (xe) => {
        if (run !== null && xe - run >= 0.75)
          interiorBoxes.push({ min: [run, PORCH - 0.3, z0], max: [xe, y1, z1] });
        run = null;
      };
      for (let x = x0; x <= x1 + 1e-6; x += 0.25) {
        const ok = inA(x, z0) && inA(x, z0 + 0.5) && inA(x, z1);
        if (ok && run === null) run = x;
        else if (!ok && run !== null) close(x - 0.25);
      }
      close(x1);
    }
  };
  scan(HVI.ROOMS, PORCH + HVI.CH + 0.05);
  scan(HVI.WELLS, PORCH + HVI.WC);
  interiorBoxes.push(...dk.interiorBoxes);
  const hazeBoxes = HVI.ROOMS.map(([x0, z0, x1, z1]) => {
    const h = HVI.WELLS.some((w) => w[0] === x0 && w[1] === z0) ? HVI.WC : HVI.CH,
      [cx, cz] = W((x0 + x1) / 2, (z0 + z1) / 2);
    return { c: [cx, PORCH + h / 2, cz], h: [(x1 - x0) / 2, h / 2, (z1 - z0) / 2], yaw: TH };
  });
  const navOpen = [...dk.navOpen, [...W(0, -12.5), ...W(0, -8.0), 1.4]];
  for (const x of COLX)
    solids.push({
      poly: rect(x - 0.62, COLZ - 0.62, x + 0.62, COLZ + 0.62).map(([a, b]) => W(a, b)),
      baseY: 0,
      topY: CEIL,
      noNav: true,
    });
  for (const s of [-1, 1])
    solids.push({
      poly: rect(s * 6.95 - 0.5, ZF - 0.4, s * 6.95 + 0.5, ZF).map(([a, b]) => W(a, b)),
      topY: CEIL,
    });
  const site = rect(-37, -38.6, 37, ZFP);
  const clear = [
    site.map(([x, z]) => W(x, z)),
    ringW,
    rect(-3.6, ZBB, 3.8, 19.3).map(([x, z]) => W(x, z)),
    ...bedClear.map((p) => p.map(([x, z]) => W(x, z))),
  ];
  if (zone && Array.isArray(zone.areas) && !zone.areas.some((a) => a && a.src === ID)) {
    [WALK, FORE, rect(-PODW - 0.6, STAIR_Z0 - 0.4, PODW + 0.6, ZF)].forEach((p, i) => {
      zone.areas.push({
        kind: 'plaza',
        id: `${ID}/pave-${i}`,
        src: ID,
        poly: p.map(([x, z]) => W(x, z)),
      });
    });
  }
  const floor = (X, Z) => {
    const [x, z] = L(X, Z),
      ax = Math.abs(x);
    if (z < STAIR_Z0 - 0.01 || z > ZF + 0.01 || ax > SIDE_X1) return undefined;
    if (z <= STAIR_Z1 && ax <= SHW)
      return Math.min(NR, Math.floor((z - STAIR_Z0) / TREAD) + 1) * RISE;
    if (z > STAIR_Z1 && ax <= PODW) return PORCH;
    if (z >= SIDE_Z0 && ax > PODW)
      return Math.min(NR, Math.floor((SIDE_X1 - ax) / SIDE_T) + 1) * RISE;
    return undefined;
  };

  const stats = {
    tris: near.userData.tris + always.userData.tris,
    draws: near.userData.draws + always.userData.draws,
    trisFar: far.userData.tris + always.userData.tris,
    drawsFar: far.userData.draws + always.userData.draws,
  };
  void G;
  solids.push(...walkTreeSolids(walkPts)); // trunk colliders appended
  return {
    id: ID,
    group,
    solids,
    clear,
    replaces: [OSM],
    footprints: [ringW],
    floor,
    boxes: dk.boxes,
    interiorBoxes,
    hazeBoxes,
    lights: dk.lights,
    navOpen,
    interior,
    interiorFog: 0.1,
    covers: [ringW],
    view: { x: W(0, -34)[0], z: W(0, -34)[1] },
    stats,
    noGrass: [WALK, FORE].map((p) => p.map(([x, z]) => W(x, z))), // paving: no grass tufts
  };
}

void slantBar;
