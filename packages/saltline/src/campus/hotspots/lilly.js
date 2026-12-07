// Lilly Hall of Life Sciences (LILY, OSM way/117396614; 1950s, Walter Scholer). Hero module (alt/academic-core).
// A red-brick laboratory complex on West State Street: a tall five-bay entrance pavilion faces north with a projecting
// Indiana-limestone frame (five recessed bays between fluted pilasters: doors, then three window tiers over pale fluted
// spandrel panels), a brick parapet and a broad limestone stair; long three-storey wings run west, east and south with
// continuous aluminium ribbon windows on limestone sill and head bands. The north-west wing has a dark roof with four
// rooftop housings; the other roofs are pale membrane with exhaust stacks. World metres, x east, z south, y up, y=0 grade.
// Lazy interior (lib/alt-academic-core-lilly-interior.js) behind the centre bay's open doors, laid out from the first-floor
// plan: the vestibule and lobby, the west corridor, the east corridor and LILY 1105 (12 curved table tiers) in the east block.
// Colliders, lights and nav come from a dry pass at load; the geometry is built sliced near the stair. The wing solids are
// cut round the rooms (interiorSolids).

import { Color, DoubleSide, Group, MeshStandardMaterial } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { coniferSolids, conifers, walkTreeSolids } from './lib/alt-academic-core-conifer.js';
import {
  LL_ROOMS,
  LLI,
  lillyInteriorMats,
  lillyPlan,
  lillySeats,
} from './lib/alt-academic-core-lilly-interior.js';
import { trackPaving, walkNoGrass } from './lib/alt-academic-core-nograss.js';
import { packPlain } from './lib/alt-academic-core-pack.js';
import {
  ctex,
  cv,
  flat,
  hasDOM,
  inPoly,
  Kit,
  parallaxGlass,
  pbr,
  shrubCluster,
} from './lib/g3-southwest-kit.js';
import { lodPump } from './lib/g7-extras-kit.js';
import { createInterior, runPlan } from './lib/interior-kit.js';

let PAVED = []; // this module's thin paving footprints (world), set in site(): loader `noGrass`
const ID = 'lilly',
  C = [-355, 445],
  FAR = 250,
  TX = 'hifi/lilly/';
const YW = 13.0,
  YD = 12.4,
  YP = 18.6,
  YPD = 18.0; // wing parapet top / deck, pavilion parapet top / deck
const PX0 = -339.0,
  PX1 = -311.2,
  PZ = 397.1,
  PZ1 = 419.0; // entrance pavilion
const FX0 = -335.75,
  FX1 = -314.45,
  FT = 16.5,
  FO = 0.35,
  ZF = PZ - FO; // limestone frame: x extent, top, projection
const BC = [0, 1, 2, 3, 4].map((k) => -325.1 + (k - 2) * 4.04),
  BW = 1.1; // bay centres, half bay width
const YS = 1.4,
  SX0 = -337.0,
  SX1 = -313.2,
  ZL = 393.6,
  TR = 0.45; // stair: landing height, x extent, landing front z, tread
const SILLS = [2.1, 5.6, 9.1],
  WH = 1.9,
  GP = 5.95,
  GW = 5.4; // ribbon windows: sills, height, group pitch, group width

const rect = (x0, z0, x1, z1) => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
// OSM ring (world)
const FP = [
  [-418.9, 398.9],
  [-418.9, 400.6],
  [-419.4, 433.4],
  [-419.4, 435.6],
  [-414.1, 435.7],
  [-397.9, 435.9],
  [-394.3, 435.9],
  [-394.3, 437.0],
  [-358.7, 437.5],
  [-358.7, 440.1],
  [-343.0, 440.3],
  [-343.6, 492.9],
  [-341.5, 492.9],
  [-335.6, 493.0],
  [-335.7, 497.4],
  [-317.2, 497.6],
  [-317.3, 506.5],
  [-314.7, 506.5],
  [-314.5, 493.1],
  [-309.3, 493.2],
  [-307.7, 493.2],
  [-307.0, 437.8],
  [-289.5, 438.1],
  [-289.2, 409.3],
  [-289.1, 407.2],
  [-306.0, 407.0],
  [-305.9, 400.1],
  [-311.3, 400.0],
  [-311.2, 397.3],
  [-325.8, 397.1],
  [-339.0, 396.9],
  [-339.0, 399.9],
];
// wall ring: FP with collinear points merged and the one-storey south link split off
const WR = [
  [-418.9, 398.9],
  [-419.4, 435.6],
  [-394.3, 435.9],
  [-394.3, 437.0],
  [-358.7, 437.5],
  [-358.7, 440.1],
  [-343.0, 440.3],
  [-343.6, 492.9],
  [-335.6, 493.0],
  [-335.7, 497.4],
  [-317.2, 497.6],
  [-314.6, 497.6],
  [-314.6, 493.1],
  [-307.7, 493.2],
  [-307.0, 437.8],
  [-289.5, 438.1],
  [-289.1, 407.2],
  [-306.0, 407.0],
  [-305.9, 400.1],
  [-311.3, 400.0],
  [-311.2, 397.3],
  [-339.0, 396.9],
  [-339.0, 399.9],
];
const LINK = rect(-317.25, 497.6, -314.6, 506.5),
  YLK = 4.0;
// dark north-west roof (ortho) and the pale rest
const ROOFD = [
  [-418.9, 398.9],
  [-419.4, 435.6],
  [-394.3, 435.9],
  [-360.0, 436.15],
  [-360.0, 399.2],
];
const ROOFL = [
  [-360.0, 399.2],
  [-339.0, 399.9],
  [-339.0, 396.9],
  [-311.2, 397.3],
  [-311.3, 400.0],
  [-305.9, 400.1],
  [-306.0, 407.0],
  [-289.1, 407.2],
  [-289.5, 438.1],
  [-307.0, 437.8],
  [-307.7, 493.2],
  [-314.6, 493.1],
  [-314.6, 497.6],
  [-317.2, 497.6],
  [-335.7, 497.4],
  [-335.6, 493.0],
  [-343.6, 492.9],
  [-343.0, 440.3],
  [-358.7, 440.1],
  [-358.7, 437.5],
  [-394.3, 437.0],
  [-394.3, 435.9],
  [-360.0, 436.15],
];
const PAV = rect(PX0, PZ, PX1, PZ1);
const SPECIAL = new Set([19, 20, 21]); // pavilion east return, north front, west return (built separately)

// ---------------------------------------------------------------------------------------------------------------------------
function canvasMat(w, h, draw, { rough = 0.75, metal = 0, fallback = 0x777777 } = {}) {
  if (!hasDOM) return flat(fallback, { roughness: rough, metalness: metal });
  const c = cv(w, h),
    g = c.getContext('2d');
  draw(g, w, h);
  return new MeshStandardMaterial({
    side: DoubleSide,
    map: ctex(c),
    roughness: rough,
    metalness: metal,
  });
}

function mats() {
  return {
    brick: pbr(TX + 'brick', { ns: 0.8 }),
    stone: pbr(TX + 'stone', { noRough: true, roughness: 0.8, ns: 0.5 }),
    walk: pbr('hifi/krannert/walk', { noNormal: true, noRough: true, roughness: 0.92 }),
    cop: flat(0xd9d0be, { roughness: 0.75 }),
    stair: flat(0xc4beb2, { roughness: 0.85 }),
    glass: parallaxGlass({
      color: 0xc8d4da,
      room: [1.1, 3.5, 5],
      lit: 0.35,
      blinds: 0.15,
      strength: 0.32,
      fresnel: 1.4,
      envMapIntensity: 3.0,
      seed: 31,
      name: 'lilly_glass',
      metalness: 0.08,
      roughness: 0.06,
      wall: [0.86, 0.85, 0.82],
    }),
    dglass: parallaxGlass({
      color: 0x8a9ca4,
      room: [1.87, 2.9, 6],
      lit: 0.55,
      blinds: 0.0,
      strength: 0.8,
      seed: 32,
      name: 'lilly_dglass',
    }),
    bglass: flat(0x2a3136, { roughness: 0.2, metalness: 0.5 }),
    alu: flat(0xe4e4df, { roughness: 0.5, metalness: 0.12 }),
    wframe: flat(0xf3f2ec, { roughness: 0.45 }),
    asph: flat(0x55585a, { roughness: 0.92 }),
    line: flat(0xd8b23c, { roughness: 0.8 }),
    edge: flat(0x4b3b2b, { roughness: 1 }),
    mulch: flat(0x553a26, { roughness: 1 }),
    pglass: flat(0xaab9c1, { roughness: 0.18, metalness: 0.25 }),
    vent: flat(0x2e2d2b, { roughness: 0.8 }),
    groove: flat(0xa99e88, { roughness: 0.9 }),
    dframe: flat(0x3b3f41, { roughness: 0.5, metalness: 0.5 }),
    roofD: flat(0x4c4f53, { roughness: 0.95 }),
    roofL: flat(0xc6c6c1, { roughness: 0.95 }),
    mech: flat(0xb5b8b8, { roughness: 0.5, metalness: 0.4 }),
    mechD: flat(0x8a8e8f, { roughness: 0.6, metalness: 0.4 }),
    pole: flat(0x1c1d1f, { roughness: 0.55, metalness: 0.5 }),
    rail: flat(0x9a9ea2, { roughness: 0.35, metalness: 0.8 }),
    light: flat(0xfff6e2, {
      roughness: 0.4,
      extra: { emissive: new Color(0xfff0cc), emissiveIntensity: 0.7 },
    }),
    soil: flat(0x3e2b20, { roughness: 1 }),
    hedge: flat(0x2f4a26, { roughness: 0.95 }),
    shrub: flat(0x3f5d2d, { roughness: 0.9 }),
    shrubD: flat(0x2c4527, { roughness: 0.9 }),
    shrubY: flat(0x6b7f34, { roughness: 0.9 }),
    // pale fluted spandrel panels (u: 0.6 m per tile, 4 flutes)
    flute: canvasMat(
      64,
      16,
      (g, w, h) => {
        g.fillStyle = '#f1f0ec';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 4; i++) {
          g.fillStyle = '#cfccc5';
          g.fillRect(i * 16, 0, 3, h);
          g.fillStyle = '#fbfaf7';
          g.fillRect(i * 16 + 3, 0, 3, h);
        }
      },
      { fallback: 0xeeede9 },
    ),
  };
}

// far LOD
function farMats() {
  const wing = canvasMat(
    64,
    256,
    (g, w, h) => {
      const Y = (y) => h * (1 - y / YW),
        X = (u) => w * (u / GP);
      g.fillStyle = '#8c5c4a';
      g.fillRect(0, 0, w, h);
      for (const s of SILLS) {
        g.fillStyle = '#d6cdbb';
        g.fillRect(0, Y(s + WH + 0.18), w, Y(s - 0.22) - Y(s + WH + 0.18)); // sill, head and piers
        g.fillStyle = '#eeede7';
        g.fillRect(X(0.28), Y(s + WH), X(GW) - X(0), Y(s) - Y(s + WH)); // white frames
        g.fillStyle = '#4a5860';
        for (let i = 0; i < 5; i++)
          for (const [a, b] of [
            [0.08, 0.48],
            [0.53, 0.93],
          ])
            g.fillRect(
              X(0.28 + (i * GW) / 5) + 1,
              Y(s + WH * b),
              X(GW / 5) - X(0) - 2,
              Y(s + WH * a) - Y(s + WH * b),
            );
      }
      g.fillStyle = '#d6cdbb';
      g.fillRect(0, Y(0.45), w, h - Y(0.45));
    },
    { fallback: 0x8c5c4a },
  );
  const pav = canvasMat(
    256,
    256,
    (g, w, h) => {
      const X = (x) => w * ((x - PX0) / (PX1 - PX0)),
        Y = (y) => h * (1 - y / YP);
      g.fillStyle = '#8c5c4a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#d3c9b4';
      g.fillRect(X(FX0), Y(FT), X(FX1) - X(FX0), h - Y(FT));
      for (const c of BC) {
        g.fillStyle = '#ddd8ce';
        g.fillRect(X(c - BW), Y(14.9), X(c + BW) - X(c - BW), Y(1.4) - Y(14.9));
        g.fillStyle = '#46545c';
        for (const [a, b] of [
          [6.0, 7.8],
          [9.5, 11.3],
          [13.0, 14.9],
          [1.4, 4.3],
        ])
          g.fillRect(X(c - BW), Y(b), X(c + BW) - X(c - BW), Y(a) - Y(b));
      }
      g.fillStyle = '#d9d0be';
      g.fillRect(0, 0, w, Y(YP - 0.15));
    },
    { fallback: 0x9a6a58 },
  );
  return {
    fwing: wing,
    fpav: pav,
    fbrick: flat(0x8c5c4a),
    froofD: flat(0x4c4f53),
    froofL: flat(0xc6c6c1),
    fstone: flat(0xd3c9b4),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
function orient(p, q, n) {
  const t = [n[1], -n[0]];
  let a = p,
    b = q;
  if ((q[0] - p[0]) * t[0] + (q[1] - p[1]) * t[1] < 0) {
    a = q;
    b = p;
  }
  return {
    a,
    b,
    n,
    t,
    L: Math.hypot(q[0] - p[0], q[1] - p[1]),
    u: (x, z) => (x - a[0]) * t[0] + (z - a[1]) * t[1],
  };
}
const at = (F, w) => (Math.abs(F.n[0]) < 0.5 ? F.u(w, F.a[1]) : F.u(F.a[0], w));
const ptU = (F, u) => [F.a[0] + F.t[0] * u, F.a[1] + F.t[1] * u];
function outN(ring, a, b) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    L = Math.hypot(dx, dz);
  let n = [-dz / L, dx / L];
  if (inPoly((a[0] + b[0]) / 2 + n[0] * 0.3, (a[1] + b[1]) / 2 + n[1] * 0.3, ring))
    n = [-n[0], -n[1]];
  return n;
}
function edgeParapet(K, a, b, n, yDeck, yTop, mat) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.2) return;
  const F = orient(a, b, n);
  K.obox('cop', F.a, F.b, 0.42, yTop, yTop + 0.12, { off: -0.16 });
  const P = (u, y, d) => [F.a[0] + F.t[0] * u - F.n[0] * d, y, F.a[1] + F.t[1] * u - F.n[1] * d];
  K.b(mat).q(P(L, yDeck, 0.3), P(0, yDeck, 0.3), P(0, yTop, 0.3), P(L, yTop, 0.3));
}
const UNIT = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

// three-storey wing face: groups of five ribbon lights on continuous limestone sill + head bands, basement lights, base
function ribbonFace(K, p, q, n, { y1 = YW, m = 1.2, keep = null, extra = [] } = {}) {
  const F = orient(p, q, n),
    L = F.L,
    ops = [...extra],
    runs = [],
    piers = [];
  const ng = Math.max(0, Math.floor((L - 2 * m + (GP - GW)) / GP));
  if (ng > 0) {
    const w = ng * GP - (GP - GW),
      s0 = (L - w) / 2;
    let r0 = null,
      r1 = null;
    let pu = null; // previous kept group's right edge (limestone piers fill the gaps between lights)
    for (let k = 0; k < ng; k++) {
      const u0 = s0 + k * GP,
        u1 = u0 + GW;
      if (keep && !keep(ptU(F, u0), ptU(F, u1))) {
        if (r0 != null) runs.push([r0, r1]);
        r0 = null;
        pu = null;
        continue;
      }
      // five white double-hung lights per group (1324ee2f): white frame + mullions, meeting rail at mid-height
      for (const y of SILLS)
        ops.push({
          u0,
          u1,
          v0: y,
          v1: y + WH,
          depth: 0.16,
          glass: 'glass',
          frame: 'wframe',
          fw: 0.085,
          mull: [0.2, 0.4, 0.6, 0.8],
          tran: [0.5],
        });
      ops.push({
        u0: u0 + 0.7,
        u1: u1 - 0.7,
        v0: 0.5,
        v1: 0.95,
        depth: 0.1,
        glass: 'bglass',
        frame: 'wframe',
        fw: 0.04,
        mull: [1 / 3, 2 / 3],
      });
      for (let r = 0; r < 2; r++) {
        const vm = (SILLS[r] + WH + 0.2 + SILLS[r + 1] - 0.24) / 2;
        for (let j = 0; j < 4; j++) {
          const uc = u0 + 0.75 + j * 1.3;
          ops.push({
            u0: uc - 0.24,
            u1: uc + 0.24,
            v0: vm - 0.14,
            v1: vm + 0.14,
            depth: 0.05,
            glass: 'vent',
          });
        }
      }
      if (pu != null) piers.push([pu, u0]);
      if (r0 == null) r0 = u0;
      r1 = u1;
      pu = u1;
    }
    if (r0 != null) runs.push([r0, r1]);
  }
  K.wall(F.a, F.b, { y0: 0, y1, mat: 'brick', su: 1 / 1.4, sv: 1 / 1.4, normal: F.n, ops });
  for (const [a, b] of runs)
    for (const y of SILLS) {
      K.obox('cop', ptU(F, a - 0.12), ptU(F, b + 0.12), 0.14, y - 0.24, y, { off: 0.05 });
      K.obox('cop', ptU(F, a - 0.12), ptU(F, b + 0.12), 0.06, y + WH, y + WH + 0.2, { off: 0.025 });
      for (const [c, d] of [
        [a - 0.12, a],
        [b, b + 0.12],
      ])
        K.obox('cop', ptU(F, c), ptU(F, d), 0.06, y, y + WH, { off: 0.025 });
    }
  for (const [a, b] of piers)
    for (const y of SILLS) K.obox('cop', ptU(F, a), ptU(F, b), 0.06, y, y + WH, { off: 0.025 }); // limestone piers
  K.obox('cop', F.a, F.b, 0.1, 0, 0.42, { off: 0.03 });
  return F;
}
function plainFace(K, p, q, n, y0, y1, base = true) {
  const F = orient(p, q, n);
  K.wall(F.a, F.b, { y0, y1, mat: 'brick', su: 1 / 1.4, sv: 1 / 1.4, normal: F.n });
  if (base && y0 === 0) K.obox('cop', F.a, F.b, 0.1, 0, 0.42, { off: 0.03 });
  return F;
}
// tall stair-hall window beside the pavilion
const tallWin = (F, x0, x1) => {
  const a = at(F, x0),
    b = at(F, x1);
  return {
    u0: Math.min(a, b),
    u1: Math.max(a, b),
    v0: 2.1,
    v1: 11.0,
    depth: 0.25,
    glass: 'glass',
    frame: 'alu',
    fw: 0.06,
    mull: [0.5],
    tran: [0.21, 0.4, 0.6, 0.8],
  };
};

// ---------------------------------------------------------------------------------------------------------------------------
function buildNear(M) {
  const K = new Kit(M);
  const N = (i) => outN(WR, WR[i], WR[(i + 1) % WR.length]);

  // ---- wings ----
  for (let i = 0; i < WR.length; i++) {
    if (SPECIAL.has(i)) continue;
    const a = WR[i],
      b = WR[(i + 1) % WR.length],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (i === 22) {
      // north face of the west wing: stair window beside the pavilion, ribbons beyond
      const F = orient(a, b, N(i));
      ribbonFace(K, a, b, N(i), {
        keep: (p, q) => Math.max(p[0], q[0]) < -344.6,
        extra: [tallWin(F, -342.7, -340.9)],
      });
    } else if (i === 18) {
      // short return east of the pavilion with the second stair window
      const F = orient(a, b, N(i));
      K.wall(F.a, F.b, {
        y0: 0,
        y1: YW,
        mat: 'brick',
        su: 1 / 1.4,
        sv: 1 / 1.4,
        normal: F.n,
        ops: [tallWin(F, -309.6, -307.8)],
      });
      K.obox('cop', F.a, F.b, 0.1, 0, 0.42, { off: 0.03 });
    } else if (i === 10)
      plainFace(K, a, b, N(i), YLK, YW); // above the south link
    else if (L > 7) ribbonFace(K, a, b, N(i));
    else plainFace(K, a, b, N(i), 0, YW);
    edgeParapet(K, a, b, N(i), YD, YW, 'brick');
  }
  K.cap('roofD', ROOFD, YD, 0.25);
  K.cap('roofL', ROOFL, YD, 0.25);

  // ---- entrance pavilion ----
  plainFace(K, [PX0, PZ], [PX0, 399.9], [-1, 0], 0, YP); // west return in front of the wing
  plainFace(K, [PX1, PZ], [PX1, 400.0], [1, 0], 0, YP); // east return
  plainFace(K, [PX0, 399.9], [PX0, PZ1], [-1, 0], YD, YP, false);
  plainFace(K, [PX0, PZ1], [PX1, PZ1], [0, 1], YD, YP, false);
  plainFace(K, [PX1, 400.0], [PX1, PZ1], [1, 0], YD, YP, false);
  for (const [a, b, n] of [
    [
      [PX0, PZ],
      [PX0, PZ1],
      [-1, 0],
    ],
    [
      [PX0, PZ1],
      [PX1, PZ1],
      [0, 1],
    ],
    [
      [PX1, PZ],
      [PX1, PZ1],
      [1, 0],
    ],
    [
      [PX0, PZ],
      [PX1, PZ],
      [0, -1],
    ],
  ])
    edgeParapet(K, a, b, n, YPD, YP, 'brick');
  K.cap('roofL', PAV, YPD, 0.25);
  {
    // brick front with the frame cut out
    const Fb = orient([PX0, PZ], [PX1, PZ], [0, -1]),
      fa = at(Fb, FX0),
      fb = at(Fb, FX1);
    K.wall(Fb.a, Fb.b, {
      y0: 0,
      y1: YP,
      mat: 'brick',
      su: 1 / 1.4,
      sv: 1 / 1.4,
      normal: Fb.n,
      ops: [{ u0: Math.min(fa, fb), u1: Math.max(fa, fb), v0: 0, v1: FT, depth: 0, glass: null }],
    });
    K.obox('cop', Fb.a, ptU(Fb, Math.min(fa, fb)), 0.1, 0, 0.42, { off: 0.03 });
    K.obox('cop', ptU(Fb, Math.max(fa, fb)), Fb.b, 0.1, 0, 0.42, { off: 0.03 });
    // limestone frame: five recessed bays
    const F = orient([FX0, ZF], [FX1, ZF], [0, -1]),
      D = 0.45;
    const ops = BC.map((c) => {
      const a = at(F, c - BW),
        b = at(F, c + BW);
      return { u0: Math.min(a, b), u1: Math.max(a, b), v0: YS, v1: 14.9, depth: D, glass: null };
    });
    const W = K.wall(F.a, F.b, {
      y0: 0,
      y1: FT,
      mat: 'stone',
      su: 1 / 2.4,
      sv: 1 / 2.4,
      normal: F.n,
      ops,
    });
    const P = W.P,
      fr = K.b('alu'),
      df = K.b('dframe');
    const q = (B, ua, va, ub, vb, d, uv) =>
      B.q(P(ua, va, d), P(ub, va, d), P(ub, vb, d), P(ua, vb, d), 1, 1, uv);
    ops.forEach((o, bi) => {
      const { u0, u1 } = o,
        um = (u0 + u1) / 2,
        bw = u1 - u0,
        open = bi === 2; // the centre bay's doors stand open (interior)
      // doors + transom
      if (open)
        q(K.b('dglass'), u0, 3.72, u1, 4.3, -D, [
          [0, 0.8],
          [1, 0.8],
          [1, 1],
          [0, 1],
        ]);
      else q(K.b('dglass'), u0, YS, u1, 4.3, -D, UNIT);
      for (const u of [u0, um, u1])
        q(
          df,
          Math.max(u0, u - 0.06),
          open && u === um ? 3.72 : YS,
          Math.min(u1, u + 0.06),
          4.3,
          -D + 0.04,
        );
      q(df, u0, 3.72, u1, 3.84, -D + 0.04);
      q(df, u0, 4.22, u1, 4.3, -D + 0.04);
      // fluted spandrels and three window tiers
      for (const [a, b] of [
        [4.3, 6.0],
        [7.8, 9.5],
        [11.3, 13.0],
      ])
        q(K.b('flute'), u0, a, u1, b, -D + 0.03, [
          [0, 0],
          [bw / 0.6, 0],
          [bw / 0.6, 1],
          [0, 1],
        ]);
      for (const [a, b] of [
        [6.0, 7.8],
        [9.5, 11.3],
        [13.0, 14.9],
      ]) {
        q(K.b('pglass'), u0, a, u1, b, -D, UNIT);
        q(fr, u0, a, u1, a + 0.07, -D + 0.04);
        q(fr, u0, b - 0.07, u1, b, -D + 0.04);
        q(fr, um - 0.04, a, um + 0.04, b, -D + 0.04);
        q(fr, u0, a + (b - a) * 0.68 - 0.03, u1, a + (b - a) * 0.68 + 0.03, -D + 0.04);
      }
    });
    // frame returns, frieze and coping
    K.box('stone', FX0, 0, ZF, FX1, FT, PZ, { s: 1 / 2.4, skip: ['pz', 'nz', 'top', 'bottom'] });
    K.box('cop', FX0 - 0.06, FT - 1.2, ZF - 0.08, FX1 + 0.06, FT - 1.1, PZ, { skip: ['pz'] });
    K.box('cop', FX0 - 0.1, FT, ZF - 0.12, FX1 + 0.1, FT + 0.16, PZ, { skip: ['pz', 'bottom'] });
    // pilasters (stepped): four between bays, two at the frame edges; sconces on the inner four
    for (let k = 0; k < 4; k++) {
      const c = (BC[k] + BC[k + 1]) / 2;
      K.box('stone', c - 0.62, YS, ZF - 0.28, c + 0.62, FT - 1.2, ZF, {
        s: 1 / 2.4,
        skip: ['pz', 'bottom'],
      });
      K.box('stone', c - 0.4, YS, ZF - 0.48, c + 0.4, FT - 1.2, ZF - 0.28, {
        s: 1 / 2.4,
        skip: ['pz', 'bottom'],
      });
      for (const g of [-0.2, 0, 0.2])
        K.b('groove').q(
          [c + g - 0.025, YS + 0.3, ZF - 0.485],
          [c + g + 0.025, YS + 0.3, ZF - 0.485],
          [c + g + 0.025, FT - 1.5, ZF - 0.485],
          [c + g - 0.025, FT - 1.5, ZF - 0.485],
        );
      K.box('light', c - 0.1, 4.75, ZF - 0.66, c + 0.1, 5.25, ZF - 0.48, { skip: ['pz'] });
    }
    for (const [x0, x1] of [
      [FX0, FX0 + 1.05],
      [FX1 - 1.05, FX1],
    ])
      K.box('stone', x0, YS, ZF - 0.24, x1, FT - 1.2, ZF, { s: 1 / 2.4, skip: ['pz', 'bottom'] });
  }

  // ---- entrance stair: landing, six steps, limestone cheek blocks, four handrails ----
  K.box('stair', SX0, 0, ZL, SX1, YS, ZF, { skip: ['bottom', 'pz'] });
  for (let i = 1; i <= 6; i++)
    K.box('stair', SX0, 0, ZL - TR * i, SX1, YS - 0.2 * i, ZL - TR * (i - 1), {
      skip: ['bottom', 'pz'],
    });
  const ZB = ZL - TR * 6; // stair foot
  for (const [x0, x1] of [
    [SX0 - 2.9, SX0],
    [SX1, SX1 + 2.9],
  ]) {
    K.box('stone', x0, 0, ZB - 0.3, x1, 1.65, PZ, { s: 1 / 2.4, skip: ['bottom'] });
    K.box('cop', x0 - 0.06, 1.65, ZB - 0.36, x1 + 0.06, 1.8, PZ, { skip: ['bottom'] });
  }
  for (const x of [-331.16, -327.12, -323.08, -319.04]) {
    const R = K.b('rail'),
      y0 = 0.95,
      y1 = YS + 0.95,
      z0 = ZB + 0.15,
      z1 = ZL - 0.05,
      w = 0.03;
    R.q([x - w, y0, z0], [x - w, y1, z1], [x + w, y1, z1], [x + w, y0, z0]);
    R.q(
      [x - w, y0 - 0.05, z0],
      [x + w, y0 - 0.05, z0],
      [x + w, y1 - 0.05, z1],
      [x - w, y1 - 0.05, z1],
    );
    K.cyl('rail', x, z0 + 0.05, 0.025, 0, y0, 6, { caps: false });
    K.cyl('rail', x, z1 - 0.05, 0.025, YS, y1, 6, { caps: false });
  }

  // ---- one-storey link to the south ----
  for (let i = 0; i < 4; i++) {
    const a = LINK[i],
      b = LINK[(i + 1) % 4];
    if (i === 0) continue;
    plainFace(K, a, b, outN(LINK, a, b), 0, YLK);
    edgeParapet(K, a, b, outN(LINK, a, b), YLK - 0.5, YLK, 'brick');
  }
  K.cap('roofL', LINK, YLK - 0.5, 0.25);

  // ---- rooftop plant ----
  for (const x of [-413.0, -392.5, -367.5, -351.0]) {
    K.box('mech', x - 1.3, YD, 408.0, x + 1.3, YD + 2.9, 415.0, { skip: ['bottom'] });
    K.box('mechD', x - 1.45, YD + 2.9, 407.85, x + 1.45, YD + 3.1, 415.15, { skip: ['bottom'] });
  }
  for (const [x, z] of [
    [-306.5, 409.5],
    [-303.5, 409.5],
    [-300.5, 409.5],
  ]) {
    K.cyl('mech', x, z, 0.55, YD, YD + 2.2, 10, { caps: false });
    K.cyl('mechD', x, z, 0.62, YD + 2.2, YD + 3.0, 10, { r1: 0.45 });
  }
  for (const [x0, z0, x1, z1, h] of [
    [-300, 418, -294, 426, 1.8],
    [-330, 448, -322, 455, 2.0],
    [-325, 470, -318, 476, 1.6],
    [-338, 480, -333, 486, 1.4],
    [-378, 424, -372, 430, 1.4],
    [-404, 424, -399, 430, 1.4],
    [-334, 425, -326, 432, 1.6],
  ])
    K.box('mech', x0, YD, z0, x1, YD + h, z1, { skip: ['bottom'] });
  K.box('mechD', -330.0, YPD, 405.0, -326.0, YPD + 1.4, 409.0, { skip: ['bottom'] });

  backdrop(K);
  site(K, ZB);
  packPlain(K);
  return K.group(ID + ':near');
}

// a plain box just behind the lobby's surfaces, so the open door shows a lit room while the lazy interior
// is not built (beyond its see distance); hidden behind the interior's own walls once it is
function backdrop(K) {
  const qd = (m, a, b, c, d, n) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const f =
      (u[1] * v[2] - u[2] * v[1]) * n[0] +
      (u[2] * v[0] - u[0] * v[2]) * n[1] +
      (u[0] * v[1] - u[1] * v[0]) * n[2];
    if (f >= 0) K.b(m).q(a, b, c, d);
    else K.b(m).q(a, d, c, b);
  };
  const vz = (m, z, x0, x1, y0, y1, nz) =>
    qd(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, nz]);
  const vx = (m, x, z0, z1, y0, y1, nx) =>
    qd(m, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [nx, 0, 0]);
  const hz = (m, y, x0, z0, x1, z1, ny) =>
    qd(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, ny, 0]);
  vz('cop', 411.97, -339.0, -311.9, 1.4, 5.0, -1); // behind the walnut wall
  hz('stair', 1.37, -338.9, 397.2, -312.0, 411.8, 1);
  hz('cop', 5.03, -338.9, 397.2, -312.0, 411.8, -1);
  vx('cop', -339.05, 397.2, 411.97, 1.4, 5.0, 1);
  // east face split around the east passage (z 407.25..410.5) so nothing is drawn (or audited) across it
  vx('cop', -311.95, 397.2, 407.0, 1.4, 5.0, -1);
  vx('cop', -311.95, 410.75, 411.97, 1.4, 5.0, -1);
}

// ---------------------------------------------------------------------------------------------------------------------------
function site(K, ZB) {
  PAVED = trackPaving(K, ['walk']); // grass tufts stay off the paving
  // forecourt between the front walk and the stair, central planting bed (8ade1217), side walks
  K.box('walk', -342.5, 0, 384.6, -308.0, 0.03, ZB, { s: 1 / 3, skip: ['bottom'] });
  K.box('walk', SX0 - 2.9, 0, ZB, SX1 + 2.9, 0.03, ZB + 0.2, { s: 1 / 3, skip: ['bottom'] });
  K.box('soil', -333.2, 0, 387.3, -317.0, 0.12, ZB - 0.9, { skip: ['bottom'] });
  K.box('cop', -333.4, 0, 387.1, -316.8, 0.18, 387.3, { skip: ['bottom'] });
  // bed planting: a clipped yew mass in the middle with looser mixed shrubs of varied size and species at the ends
  K.box('hedge', -328.6, 0.12, 387.9, -321.6, 0.82, 389.0, { skip: ['bottom'] });
  for (const [x, z, m, r, h] of [
    [-332.3, 388.2, 'shrubY', 0.55, 0.55],
    [-331.0, 388.7, 'shrub', 0.9, 0.95],
    [-329.6, 388.1, 'shrubD', 0.6, 0.7],
    [-327.4, 388.9, 'shrub', 0.5, 0.95],
    [-323.0, 388.0, 'shrub', 0.45, 0.9],
    [-320.6, 388.6, 'shrubD', 0.8, 0.85],
    [-319.0, 388.1, 'shrubY', 0.45, 0.5],
    [-317.8, 388.8, 'shrub', 0.65, 0.75],
  ])
    shrubCluster(K, m, x, z, 0.12, r, h, x * 1.7);
  // clipped foundation hedges along the wings (1324ee2f)
  K.box('hedge', -418.0, 0, 397.4, -346.0, 0.85, 398.6, { skip: ['bottom'] });
  K.box('hedge', -305.0, 0, 405.6, -291.0, 0.8, 406.6, { skip: ['bottom'] });
  for (const [x, z] of [
    [-340.7, 394.7],
    [-344.6, 396.4],
    [-309.6, 395.2],
    [-307.4, 398.8],
  ])
    shrubCluster(K, 'shrubD', x, z, 0, 0.8, 1.0, x);
  // light standard on the front walk, centred on the stair (8ade1217)
  const acorn = (x, z) => {
    K.cyl('pole', x, z, 0.15, 0, 0.55, 8, { r1: 0.09, caps: false });
    K.cyl('pole', x, z, 0.065, 0.55, 3.95, 8, { caps: false });
    K.cyl('pole', x, z, 0.08, 3.95, 4.05, 8, { r1: 0.16 });
    K.cyl('light', x, z, 0.14, 4.05, 4.45, 10, { r1: 0.25, caps: false });
    K.cyl('light', x, z, 0.25, 4.45, 4.62, 10, { r1: 0.16, caps: false });
    K.cyl('pole', x, z, 0.17, 4.62, 4.82, 8, { r1: 0.02 });
  };
  acorn(-325.1, 385.6);
  acorn(-352.0, 385.6);
  acorn(-298.0, 385.6);
  // bins beside the cheek blocks
  for (const x of [SX0 - 3.4, SX1 + 3.4])
    K.box('pole', x - 0.3, 0, ZB + 0.3, x + 0.3, 0.95, ZB + 0.9, { skip: ['bottom'] });
}

// ---------------------------------------------------------------------------------------------------------------------------
// Front lawn (ortho + 1324ee2f): the OSM walks redrawn with rounded bends, real widths and cut-soil lawn edging; the
// asphalt cycleway with its yellow dashed centre line; a round mulched bed and a curved boxwood hedge. Built as its own
// child so the loader lifts it (and the lawn trees) onto one flattened lawn.
// walk centrelines [x, z] (OSM 301920917/918/921/922 and cycleway 722177640), half width, top y, material
const LAWN = [
  {
    p: [
      [-415.0, 355.2],
      [-411.0, 357.0],
      [-372.0, 370.0],
      [-338.0, 382.0],
      [-334.0, 385.6],
    ],
    w: 1.4,
    y: 0.065,
    m: 'walk',
  },
  {
    p: [
      [-333.5, 357.4],
      [-333.5, 385.2],
    ],
    w: 2.2,
    y: 0.07,
    m: 'walk',
  },
  {
    p: [
      [-317.4, 357.4],
      [-317.4, 385.2],
    ],
    w: 2.2,
    y: 0.07,
    m: 'walk',
  },
  {
    p: [
      [-317.4, 385.6],
      [-299.0, 373.0],
      [-285.0, 364.0],
      [-283.0, 361.6],
    ],
    w: 1.4,
    y: 0.065,
    m: 'walk',
  },
  {
    p: [
      [-372.0, 370.0],
      [-359.0, 367.0],
      [-351.0, 365.0],
      [-342.0, 364.0],
      [-330.0, 364.0],
      [-317.0, 367.0],
      [-299.0, 373.0],
      [-289.6, 375.1],
    ],
    w: 1.25,
    y: 0.055,
    m: 'asph',
    dash: true,
  },
];
// base-layer walk segments to drop under the redrawn ones (narrow corridors; the State St sidewalk and front walk stay)
const LAWN_CLEAR = [
  [
    [
      [-411.0, 357.0],
      [-372.0, 370.0],
      [-338.0, 382.0],
      [-334.0, 386.0],
    ],
    1.8,
  ],
  [
    [
      [-334.0, 357.0],
      [-334.0, 386.0],
    ],
    2.6,
  ],
  [
    [
      [-317.0, 358.0],
      [-317.0, 386.0],
    ],
    2.6,
  ],
  [
    [
      [-317.0, 386.0],
      [-299.0, 373.0],
      [-285.0, 364.0],
      [-283.0, 362.0],
    ],
    1.8,
  ],
  [
    [
      [-372.0, 370.0],
      [-359.0, 367.0],
      [-351.0, 365.0],
      [-342.0, 364.0],
      [-334.0, 364.0],
      [-330.0, 364.0],
      [-317.0, 367.0],
      [-299.0, 373.0],
      [-290.0, 375.0],
    ],
    1.6,
  ],
];
function corridors() {
  const out = [];
  for (const [pts, hw] of LAWN_CLEAR)
    for (let i = 0; i + 1 < pts.length; i++) {
      let [a, b] = [pts[i], pts[i + 1]];
      // keep the part with 359.5 <= z <= 384 (State St sidewalk and the front walk keep their base geometry) and x <= -290.5
      const clip = (p, q, f, lim, keepBelow) => {
        const fp = f(p),
          fq = f(q);
        if (keepBelow ? fp > lim && fq > lim : fp < lim && fq < lim) return null;
        if (keepBelow ? fp > lim : fp < lim) {
          const t = (lim - fp) / (fq - fp);
          p = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        }
        if (keepBelow ? fq > lim : fq < lim) {
          const t = (lim - fq) / (fp - fq);
          q = [q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t];
        }
        return [p, q];
      };
      let s = clip(a, b, (v) => v[1], 359.5, false);
      if (s) s = clip(s[0], s[1], (v) => v[1], 384.0, true);
      if (s) s = clip(s[0], s[1], (v) => v[0], -290.5, true);
      if (!s) continue;
      [a, b] = s;
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        L = Math.hypot(dx, dz);
      if (L < 0.3) continue;
      const tx = dx / L,
        tz = dz / L,
        nx = -tz * hw,
        nz = tx * hw,
        e = 1.2;
      const A = [a[0] - tx * e, a[1] - tz * e],
        B = [b[0] + tx * e, b[1] + tz * e];
      out.push([
        [A[0] + nx, A[1] + nz],
        [B[0] + nx, B[1] + nz],
        [B[0] - nx, B[1] - nz],
        [A[0] - nx, A[1] - nz],
      ]);
    }
  return out;
}
// polyline with each interior corner replaced by a quadratic fillet of radius <= R, resampled every ~ds metres
function rounded(pts, R = 9, ds = 1.25) {
  const out = [pts[0]],
    d = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const line = (a, b) => {
    const n = Math.max(1, Math.ceil(d(a, b) / ds));
    for (let k = 1; k <= n; k++)
      out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  };
  let cur = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1],
      b = pts[i],
      c = pts[i + 1],
      r = Math.min(R, 0.45 * d(a, b), 0.45 * d(b, c));
    const p = [b[0] + ((a[0] - b[0]) * r) / d(a, b), b[1] + ((a[1] - b[1]) * r) / d(a, b)],
      q = [b[0] + ((c[0] - b[0]) * r) / d(b, c), b[1] + ((c[1] - b[1]) * r) / d(b, c)];
    line(cur, p);
    const n = Math.max(2, Math.ceil((2 * r) / ds));
    for (let k = 1; k <= n; k++) {
      const t = k / n,
        u = 1 - t;
      out.push([
        u * u * p[0] + 2 * u * t * b[0] + t * t * q[0],
        u * u * p[1] + 2 * u * t * b[1] + t * t * q[1],
      ]);
    }
    cur = q;
  }
  line(cur, pts[pts.length - 1]);
  return out.filter((p, i) => i === 0 || d(out[i - 1], p) > 0.05);
}
function lawn(K) {
  for (const W of LAWN) {
    const P = rounded(W.p),
      n = P.length,
      N = [];
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(n - 1, i + 1)],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      N.push([-(b[1] - a[1]) / L, (b[0] - a[0]) / L]);
    }
    const off = (i, w, y) => [P[i][0] + N[i][0] * w, y, P[i][1] + N[i][1] * w];
    const uv = (v) => [v[0] / 3, v[2] / 3];
    const top = K.b(W.m),
      side = K.b(W.m),
      edge = K.b('edge');
    for (let i = 0; i + 1 < n; i++) {
      const a = off(i, -W.w, W.y),
        b = off(i, W.w, W.y),
        c = off(i + 1, W.w, W.y),
        e = off(i + 1, -W.w, W.y);
      top.q(a, b, c, e, 1, 1, [uv(a), uv(b), uv(c), uv(e)]);
      for (const s of [-1, 1]) {
        side.q(
          off(i, s * W.w, -0.05),
          off(i + 1, s * W.w, -0.05),
          off(i + 1, s * W.w, W.y),
          off(i, s * W.w, W.y),
          1,
          1,
          UNIT,
        );
        const w0 = s * W.w,
          w1 = s * (W.w + 0.16); // cut-soil lawn edging
        const q0 =
          s > 0
            ? [off(i, w0, 0.035), off(i, w1, 0.035), off(i + 1, w1, 0.035), off(i + 1, w0, 0.035)]
            : [off(i, w1, 0.035), off(i, w0, 0.035), off(i + 1, w0, 0.035), off(i + 1, w1, 0.035)];
        edge.q(...q0, 1, 1, UNIT);
      }
    }
    if (W.dash) {
      // yellow dashed centre line: 1.5 m dashes every 4 m
      const ln = K.b('line');
      let acc = 0;
      for (let i = 0; i + 1 < n; i++) {
        const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
        if (acc % 4 < 1.5) {
          const a = off(i, -0.05, W.y + 0.004),
            b = off(i, 0.05, W.y + 0.004),
            c = off(i + 1, 0.05, W.y + 0.004),
            e = off(i + 1, -0.05, W.y + 0.004);
          ln.q(a, b, c, e, 1, 1, UNIT);
        }
        acc += L;
      }
    }
  }
  // round mulched bed with mixed shrubs between the cycleway and the diagonal walk (ortho), steel-edged
  const BX = -345.5,
    BZ = 371.0,
    BR = 3.4;
  K.cyl('mulch', BX, BZ, BR, 0, 0.08, 28, {});
  K.cyl('rail', BX, BZ, BR + 0.03, 0, 0.1, 28, { caps: false });
  for (const [dx, dz, m, r, h] of [
    [0, 0, 'shrubD', 1.1, 1.3],
    [1.9, -1.2, 'shrub', 0.7, 0.75],
    [-2.0, -0.9, 'shrubY', 0.55, 0.5],
    [-1.4, 1.9, 'shrub', 0.8, 0.8],
    [1.5, 1.7, 'shrubY', 0.5, 0.55],
    [0.2, -2.4, 'shrub', 0.55, 0.6],
    [-2.5, 0.8, 'shrubD', 0.6, 0.7],
  ])
    shrubCluster(K, m, BX + dx, BZ + dz, 0.08, r, h, dx * 7 + dz);
  // curved boxwood hedge where the diagonal walk meets the forecourt (ortho)
  for (let k = 0; k <= 7; k++) {
    const t = Math.PI * (1.0 + (0.4 * k) / 7);
    shrubCluster(
      K,
      k % 3 === 1 ? 'shrubD' : 'hedge',
      -336.0 + 3.8 * Math.cos(t),
      378.8 + 3.8 * Math.sin(t),
      0.04,
      0.6,
      0.8,
      k * 3.3,
    );
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
function buildFar(M) {
  const K = new Kit(M);
  const fface = (mat, p, q, n, y0, y1, uFn = null) => {
    const F = orient(p, q, n),
      L = F.L,
      P = (u, y) => [F.a[0] + F.t[0] * u, y, F.a[1] + F.t[1] * u];
    const U = uFn || ((u) => u / GP),
      V = (y) => y / YW;
    K.b(mat).q(P(0, y0), P(L, y0), P(L, y1), P(0, y1), 1, 1, [
      [U(0), V(y0)],
      [U(L), V(y0)],
      [U(L), V(y1)],
      [U(0), V(y1)],
    ]);
  };
  const N = (i) => outN(WR, WR[i], WR[(i + 1) % WR.length]);
  for (let i = 0; i < WR.length; i++) {
    if (SPECIAL.has(i)) continue;
    const a = WR[i],
      b = WR[(i + 1) % WR.length],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    fface(L > 7 && i !== 10 && i !== 18 ? 'fwing' : 'fbrick', a, b, N(i), 0, YW);
  }
  K.cap('froofD', ROOFD, YW, 0.1);
  K.cap('froofL', ROOFL, YW, 0.1);
  fface('fbrick', WR[21], WR[22], N(21), 0, YP);
  fface('fbrick', WR[19], WR[20], N(19), 0, YP);
  fface('fbrick', [PX0, 399.9], [PX0, PZ1], [-1, 0], YW, YP);
  fface('fbrick', [PX0, PZ1], [PX1, PZ1], [0, 1], YW, YP);
  fface('fbrick', [PX1, 400.0], [PX1, PZ1], [1, 0], YW, YP);
  {
    // pavilion front: one textured quad (u runs west -> east, so map from the east end)
    const F = orient([PX0, PZ], [PX1, PZ], [0, -1]),
      P = (u, y) => [F.a[0] + F.t[0] * u, y, F.a[1] + F.t[1] * u],
      L = F.L;
    K.b('fpav').q(P(0, 0), P(L, 0), P(L, YP), P(0, YP), 1, 1, [
      [1, 0],
      [0, 0],
      [0, 1],
      [1, 1],
    ]);
  }
  K.cap('froofL', PAV, YP, 0.1);
  K.box('fstone', SX0 - 2.9, 0, ZL - TR * 6, SX1 + 2.9, YS, ZF, { skip: ['bottom', 'pz'] });
  packPlain(K);
  return K.group(ID + ':far');
}

// ---------------------------------------------------------------------------------------------------------------------------
const TREES = [
  [-349.5, 392.6, 'linden', 0.42],
  [-366.0, 392.8, 'locust', 0.42],
  [-383.0, 393.2, 'linden', 0.4],
  [-300.5, 397.5, 'locust', 0.4],
  [-368.0, 377.5, 'oak', 0.78],
  [-299.0, 386.0, 'spruce', 0.62],
  [-341.6, 393.8, 'spruce', 0.32],
];

function solids(ZB) {
  const S = [
    { poly: clip(WR, [0, -385.4, -1]), baseY: 0, topY: YW + 0.12, surface: 'concrete' }, // the wing west of the interior's zone (was the whole ring)
    { poly: rect(PX0, PZ, PX1, PZ1), baseY: YW + 0.12, topY: YP + 0.12, surface: 'concrete' }, // the pavilion above the wings (interiorSolids does below)
    { poly: LINK, baseY: 0, topY: YLK, surface: 'concrete' },
    { poly: rect(SX0, ZL, SX1, ZF), baseY: 0, topY: YS, surface: 'concrete' },
    { poly: rect(SX0 - 2.9, ZB - 0.36, SX0, PZ), baseY: 0, topY: 1.8, surface: 'concrete' },
    { poly: rect(SX1, ZB - 0.36, SX1 + 2.9, PZ), baseY: 0, topY: 1.8, surface: 'concrete' },
  ];
  for (let i = 1; i <= 6; i++)
    S.push({
      poly: rect(SX0, ZL - TR * i, SX1, ZL - TR * (i - 1)),
      baseY: 0,
      topY: YS - 0.2 * i,
      surface: 'concrete',
    });
  return S;
}

// Sutherland-Hodgman: the part of ring P with s * (p[ax] - c) >= 0 (each cut here leaves one piece of WR)
function clipHalf(P, ax, c, s) {
  const out = [],
    ins = (p) => s * (p[ax] - c) >= -1e-9;
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      b = P[(i + 1) % P.length],
      ia = ins(a),
      ib = ins(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (c - a[ax]) / (b[ax] - a[ax]);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}
const clip = (P, ...hs) => hs.reduce((r, [ax, c, s]) => clipHalf(r, ax, c, s), P);

// the wing round the interior (world; the interior floor is at BY), cut on a grid made from the rooms' edges (LL_ROOMS) and
// the ring's vertices: solid where no room is (clipped to WR), the rooms' floors, projectile proxies (proxyFrom 0, noNav)
// over their ceilings, and the open centre bay of the frame (floor, a solid over the doors). The pavilion's upper part is a
// separate solid in solids() (YW..YP over the whole pavilion).
const BY = YS;
const OX = -325.1,
  OZ = 397.2; // the interior frame's origin
const ROOMS = LL_ROOMS.map(([x0, z0, x1, z1, c]) => [x0 + OX, z0 + OZ, x1 + OX, z1 + OZ, c]);
const ZX0 = -385.4,
  ZX1 = -288.0,
  ZZ0 = 396.5,
  ZZ1 = 441.0; // the cut zone
const DOOR = [OX - 1.1, ZZ0, OX + 1.1, OZ + 0.15]; // the open bay: outside the vestibule up to its room
const area = (P) =>
  Math.abs(
    P.reduce((t, p, i) => {
      const q = P[(i + 1) % P.length];
      return t + p[0] * q[1] - q[0] * p[1];
    }, 0),
  ) / 2;
function interiorSolids() {
  const tw = YW + 0.12,
    S = (poly, baseY, topY, o = {}) => ({ poly, baseY, topY, surface: 'concrete', ...o });
  const P = { proxyFrom: 0, noNav: true };
  const uniq = (v) => [...new Set(v.map((x) => Math.round(x * 1000) / 1000))].sort((p, q) => p - q);
  const xs = uniq(
    [
      ZX0,
      ZX1,
      DOOR[0],
      DOOR[2],
      ...ROOMS.flatMap((r) => [r[0], r[2]]),
      ...WR.map((p) => p[0]),
    ].filter((x) => x >= ZX0 && x <= ZX1),
  );
  const zs = uniq(
    [ZZ0, ZZ1, DOOR[3], ...ROOMS.flatMap((r) => [r[1], r[3]]), ...WR.map((p) => p[1])].filter(
      (z) => z >= ZZ0 && z <= ZZ1,
    ),
  );
  const key = (x, z) => {
    if (x > DOOR[0] && x < DOOR[2] && z > DOOR[1] && z < DOOR[3]) return 'D';
    const r = ROOMS.find((q) => x > q[0] && x < q[2] && z > q[1] && z < q[3]);
    return r ? `O${r[4]}` : 'S';
  };
  // runs along x per row, then rows merged where the run and its key repeat
  let open = new Map();
  const runs = [];
  for (let j = 0; j + 1 < zs.length; j++) {
    const zc = (zs[j] + zs[j + 1]) / 2,
      row = [];
    for (let i = 0; i + 1 < xs.length; i++) {
      const k = key((xs[i] + xs[i + 1]) / 2, zc),
        last = row[row.length - 1];
      if (last && last.k === k && last.x1 === xs[i]) last.x1 = xs[i + 1];
      else row.push({ k, x0: xs[i], x1: xs[i + 1] });
    }
    const next = new Map();
    for (const r of row) {
      const id = `${r.k}|${r.x0}|${r.x1}`,
        prev = open.get(id);
      if (prev) {
        prev.z1 = zs[j + 1];
        next.set(id, prev);
      } else {
        const n = { ...r, z0: zs[j], z1: zs[j + 1] };
        runs.push(n);
        next.set(id, n);
      }
    }
    open = next;
  }
  const out = [];
  for (const { k, x0, x1, z0, z1 } of runs) {
    if (k === 'S') {
      const poly = clip(WR, [0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]);
      if (poly.length >= 3 && area(poly) > 0.01) out.push(S(poly, 0, tw));
      continue;
    }
    out.push(S(rect(x0, z0, x1, z1), 0, BY)); // floor
    if (k === 'D') out.push(S(rect(x0, z0, x1, z1), BY + LLI.OTOP, tw, { noNav: true }));
    else out.push(S(rect(x0, z0, x1, z1), BY + Number(k.slice(1)) + 0.1, tw, P));
  }
  out.push(S(clip(WR, [0, ZX0, 1], [1, ZZ1, 1]), 0, tw)); // the south wing beyond the zone
  return out;
}

// interior colliders, lights and nav from a dry pass of the plan; the geometry (and the instanced chairs) is built lazily.
// Frame: origin on the centre bay's glass plane, yaw 0 (local x = world x + 325.1, local z = world z - 397.2).
function interiorParts() {
  const frame = { origin: [OX, OZ], yaw: 0, baseY: BY, name: 'lilly-interior' };
  const DK = createInterior({ ...frame, dry: true });
  runPlan(lillyPlan(DK, true));
  const dk = DK.finish();
  const IM = lillyInteriorMats();
  let building = null;
  const buildInterior = () =>
    (building ??= (async () => {
      const IK = createInterior({ ...frame, meshOnly: true, materials: IM });
      const res = await runPlan(lillyPlan(IK, false), 3);
      const { tris } = IK.finish();
      const seats = lillySeats(res.seats, IM.chairV);
      IK.group.add(seats);
      IK.group.userData.tris = tris + seats.userData.tris;
      IK.group.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = false;
        }
      }); // no sun shadow inside (the shells cast none)
      return { group: IK.group };
    })());
  const W = (x, z) => DK.toW(x, z);
  const interior = {
    anchor: W(-12, 20),
    radius: 120,
    show: 25,
    see: 60,
    entrances: [[...W(0, 1.0), BY + 1.2]],
    warm: IM,
    build: buildInterior,
  };
  // camera containment and haze (world-aligned): every room
  const interiorBoxes = [
    ...ROOMS.map(([x0, z0, x1, z1, h]) => ({
      min: [x0, BY - 0.3, z0],
      max: [x1, BY + h + 0.1, z1],
    })),
    ...dk.interiorBoxes,
  ];
  const hazeBoxes = ROOMS.map(([x0, z0, x1, z1, h]) => ({
    c: [(x0 + x1) / 2, BY + h / 2, (z0 + z1) / 2],
    h: [(x1 - x0) / 2, h / 2, (z1 - z0) / 2],
    yaw: 0,
  }));
  const navOpen = [...dk.navOpen, [OX, 394.5, OX, 400.5, 2.0]];
  return {
    solids: dk.solids,
    boxes: dk.boxes,
    lights: dk.lights,
    interiorBoxes,
    hazeBoxes,
    navOpen,
    interior,
  };
}

export async function build() {
  const IP = interiorParts();
  const M = { ...mats(), ...farMats() };
  const near = buildNear(M),
    far = buildFar(M),
    ZB = ZL - TR * 6;
  // spruces as stacked-cone conifers (the shared walk-tree spruce reads as a flat teal cutout)
  const walkPts = TREES.filter((t) => t[2] !== 'spruce').map(([x, z, sp, scale]) => ({
    x,
    z,
    sp,
    scale,
  }));
  const firPts = TREES.filter((t) => t[2] === 'spruce').map(([x, z, , s]) => ({
    x,
    z,
    y: 0,
    h: 13.5 * s,
    r: 2.7 * s,
  }));
  const trees = buildWalkTrees({ trees: walkPts });
  trees.name = ID + ':trees';
  const firs = conifers(firPts);
  const LK = new Kit(M);
  lawn(LK);
  packPlain(LK);
  const lawnG = LK.group(ID + ':lawn');
  const ground = new Group();
  ground.name = ID + ':ground';
  ground.add(lawnG, trees, firs); // one lift + one flattened lawn
  const forceFar = typeof location !== 'undefined' && /[?&]far=1/.test(location.search || '');
  near.visible = !forceFar;
  far.visible = forceFar;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => trees.update?.(camera));
  const group = new Group();
  group.name = ID;
  group.add(near, far, pump, ground);
  const stats = {
    tris: near.userData.tris,
    draws: near.userData.draws,
    trisFar: far.userData.tris,
    drawsFar: far.userData.draws,
    trisLawn: lawnG.userData.tris + firs.userData.tris,
    drawsLawn: lawnG.userData.draws + 2,
    trees: TREES.length,
  };
  group.userData.stats = stats;
  const vx = -335,
    vz = 362,
    tx = -325,
    tz = 400;
  return {
    id: ID,
    replaces: ['way/117396614'],
    footprints: [FP],
    clear: [
      [
        [-421, 396.5],
        [-342.5, 396.5],
        [-342.5, 384.4],
        [-308, 384.4],
        [-308, 398.5],
        [-287.5, 405.5],
        [-287.5, 440],
        [-305.5, 440],
        [-306, 495],
        [-313, 495],
        [-313, 508],
        [-319, 508],
        [-319, 499],
        [-337.5, 499],
        [-345.5, 494],
        [-345, 442],
        [-421, 438],
      ],
      ...corridors(),
    ],
    group,
    noGrass: [...PAVED, ...walkNoGrass(LAWN.map((l) => [l.w * 2, l.p]))],
    solids: [
      ...solids(ZB),
      ...interiorSolids(),
      ...IP.solids,
      ...walkTreeSolids(walkPts),
      ...coniferSolids(firPts),
    ], // trunk colliders appended
    boxes: IP.boxes,
    interiorBoxes: IP.interiorBoxes,
    hazeBoxes: IP.hazeBoxes,
    lights: IP.lights,
    navOpen: IP.navOpen,
    interior: IP.interior,
    interiorFog: 0.1,
    view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) },
    stats,
    update() {},
  };
}
