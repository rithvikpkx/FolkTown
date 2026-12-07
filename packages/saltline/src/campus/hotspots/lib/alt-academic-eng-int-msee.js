// MSEE (Materials Science and Electrical Engineering): walk-in Max W. Brown Atrium behind the SW fan-light entrance (team
// alt/academic-eng). Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): mseeInterior() runs
// plan() once on a DRY interior kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs
// plan() on a MESH-ONLY kit with the real materials the first time the camera comes near. plan() is deterministic.
// Frame: kit origin = msee.js frame O (80.8, -246.5), yaw so that local x = a (metres NE, into the building) and local z = b
// (metres SE along the SW face). baseY 0 for both kits: msee.js solids are module-relative, and the loader parents the mesh
// group and the (parentless) lights under msee.js's group.
// Space (reference/alt/msee/interior/: Purdue ECE photos of the Brown Atrium name wall, the triple LED-ring pendant and the
// Rice Design Studio, sources.txt). No plan or wide shot was found, so the volume is INFERRED from the facade: the atrium
// fills the 7-bay entrance zone behind the SW arch (b 29.75..45.75, a 0.45..18), three storeys (floor 0.6 = stoop landing,
// galleries 5.8 and 10.4 behind limestone parapets on the NW, SE and NE sides), a black ceiling at 14.9 under the roof
// ring, lit by the arch fan light, the two tall stair windows and the four top-floor windows. Hero: three tilted LED rings
// hung on cables over the centre. Ground floor: blue name wall with bronze "Max W. Brown Atrium" letters under the NE
// gallery, the glass-fronted Rice Design Studio (SE), ECE advising (NW) and a café counter (NE corner); a limestone stair
// climbs NE along the NW gallery to the NE gallery at 5.8. Granite tile floor.
import {
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
  ShapeGeometry,
  Vector2,
} from 'three';
import { U } from './alt-academic-eng-bhee-kit.js';
import { std, tex } from './common.js';
import { canvasTex } from './g7-extras-kit.js';
import { clearArchGlassMaterial } from './glass.js';
import { createInterior, runPlan } from './interior-kit.js';

// heights (module y): floor, gallery floors, slab thickness, ceiling, roof collider top
const FL = 0.6,
  L2 = 5.8,
  L3 = 10.4,
  ST = 0.35,
  CEIL = 14.9,
  ROOF = 20.6;
const SL2 = L2 - ST,
  SL3 = L3 - ST; // gallery soffits
// plan (local x = a, z = b): SW inner face, NE wall, NW wall, SE wall, axis; gallery inner edges
const X0 = 0.45,
  X1 = 18,
  Z0 = 29.75,
  Z1 = 45.75,
  CB = 37.75,
  GX = 3,
  NX = 15,
  ZN = 32.75,
  ZS = 42.75;
// SW openings (msee.js entrance(): arch r 3.7 springing 4.9; doors and windows, z ranges)
const AR = 3.7,
  AYS = 4.9;
const CDOORS = [
    [34.09, 36.26],
    [36.67, 38.83],
    [39.24, 41.41],
  ],
  CTOP = 4.35,
  CDEP = 0.3;
const SDOORS = [
    [31.01, 33.25],
    [42.25, 44.49],
  ],
  STOP = 3.95,
  SDEP = 0.25;
const SWIN = [4.75, 9.25],
  W3Y = [11.95, 13.6],
  W3Z = [32.145, 35.89, 39.635, 43.38].map((c) => [c - 0.8, c + 0.8]);
// stair: K.stairs from (SX, SZ) climbing +x to the NE gallery
const SX = 7.2,
  SZ = 33.75,
  SW2 = 0.8,
  SN = 26,
  SH = (L2 - FL) / SN,
  STR = 0.3;
const yN = (x) => Math.min(L2, FL + SH * Math.max(1, Math.ceil((x - SX) / STR - 1e-6))); // nosing height over x

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** quad with an outward normal (flips the winding when needed) */
const qn = (B, a, b, c, d, n, uvs) => {
  if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) B.q(a, b, c, d, 1, 1, uvs);
  else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
};
/** triangle with an outward normal */
const tn = (B, a, b, c, n, ua = [0, 0], ub = [0, 0], uc = [0, 0]) => {
  if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) B.tri(a, b, c, ua, ub, uc);
  else B.tri(a, c, b, ua, uc, ub);
};
/** axis-plane quad: axis 'x' (plane x=c, u=z), 'z' (plane z=c, u=x), 'y' (plane y=c, u=x, v=z); n = +-1 along the axis */
function aq(B, axis, c, u0, u1, v0, v1, n, uvs) {
  const P =
    axis === 'x' ? (u, v) => [c, v, u] : axis === 'z' ? (u, v) => [u, v, c] : (u, v) => [u, c, v];
  const N = axis === 'x' ? [n, 0, 0] : axis === 'z' ? [0, 0, n] : [0, n, 0];
  qn(
    B,
    P(u0, v0),
    P(u1, v0),
    P(u1, v1),
    P(u0, v1),
    N,
    uvs || [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ],
  );
}
/** axis-plane wall u0..u1 x v0..v1 split round rectangular holes [hu0, hv0, hu1, hv1] */
function wallRect(B, axis, c, u0, u1, v0, v1, holes, n) {
  const us = [
    ...new Set([u0, u1, ...holes.flatMap((h) => [h[0], h[2]]).filter((v) => v > u0 && v < u1)]),
  ].sort((a, b) => a - b);
  const vs = [
    ...new Set([v0, v1, ...holes.flatMap((h) => [h[1], h[3]]).filter((v) => v > v0 && v < v1)]),
  ].sort((a, b) => a - b);
  const open = (u, v) => holes.some((h) => u > h[0] && u < h[2] && v > h[1] && v < h[3]);
  for (let j = 0; j + 1 < vs.length; j++) {
    let i = 0;
    while (i + 1 < us.length) {
      const vc = (vs[j] + vs[j + 1]) / 2;
      if (open((us[i] + us[i + 1]) / 2, vc)) {
        i++;
        continue;
      }
      let k = i + 1;
      while (k + 1 < us.length && !open((us[k] + us[k + 1]) / 2, vc)) k++;
      aq(B, axis, c, us[i], us[k], vs[j], vs[j + 1], n);
      i = k;
    }
  }
}
/** prism of a convex (x, y) polygon extruded over z0..z1 (ends + sides, no bottom) */
function prismZ(B, pts, z0, z1) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length,
    cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  for (let i = 1; i + 1 < pts.length; i++)
    for (const [z, n] of [
      [z0, -1],
      [z1, 1],
    ]) {
      const a = pts[0],
        b = pts[i],
        c = pts[i + 1];
      tn(
        B,
        [a[0], a[1], z],
        [b[0], b[1], z],
        [c[0], c[1], z],
        [0, 0, n],
        [a[0], a[1]],
        [b[0], b[1]],
        [c[0], c[1]],
      );
    }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      b = pts[(i + 1) % pts.length],
      ex = b[0] - a[0],
      ey = b[1] - a[1];
    let nx = ey,
      ny = -ex;
    if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    if (ny < -0.9) continue; // bottom
    const L = Math.hypot(ex, ey);
    qn(
      B,
      [a[0], a[1], z0],
      [b[0], b[1], z0],
      [b[0], b[1], z1],
      [a[0], a[1], z1],
      [nx, ny, 0],
      [
        [0, z0],
        [L, z0],
        [L, z1],
        [0, z1],
      ],
    );
  }
}

// ---------------------------------------------------------------- materials (build only: no textures load before)
function nameTex() {
  // bronze letters on transparent (2048 x 256 = 8.4 x 1.05 m)
  return canvasTex(
    1024,
    128,
    (g) => {
      // world: half-res canvas, drawn at 2048 x 256 through scale(0.5) (2.8 -> 0.7 MB)
      const w = 2048,
        h = 256;
      g.scale(0.5, 0.5);
      g.clearRect(0, 0, w, h);
      g.font = '600 168px Optima, Candara, "Gill Sans", "Gill Sans MT", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const gr = g.createLinearGradient(0, 50, 0, 210);
      gr.addColorStop(0, '#e6c487');
      gr.addColorStop(0.45, '#b98a46');
      gr.addColorStop(1, '#7c5526');
      g.fillStyle = gr;
      g.fillText('Max W. Brown Atrium', w / 2, h / 2 + 8, w - 40);
    },
    { repeat: false },
  );
}
function bandTex() {
  // plum band with white lettering (2048 x 186 = 11 x 1.0 m)
  return canvasTex(
    1024,
    93,
    (g) => {
      // world: half-res canvas, drawn at 2048 x 186 through scale(0.5) (texture budget: <= 1024 px)
      const w = 2048,
        h = 186;
      g.scale(0.5, 0.5);
      g.fillStyle = '#7a2456';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(0, 0, w, 6);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(0, h - 6, w, 6);
      g.font = '500 92px "Helvetica Neue", Helvetica, Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#f4f1ee';
      g.fillText('Bill and Shirley Rice Design Studio', w / 2, h / 2 + 4, w - 120);
    },
    { repeat: false },
  );
}
function materials() {
  const rep = (t, x, y = x) => {
    t.repeat.set(x, y);
    return t;
  };
  const maple = () => rep(tex('hotspots/academic-eng/maple.jpg'), 0.8);
  const nt = nameTex(),
    wl = maple();
  const M = {
    floor: std({
      map: rep(tex('hotspots/academic-eng/granite-tile.jpg'), 1 / 1.8),
      roughness: 0.3,
      metalness: 0.05,
      envMapIntensity: 0.7,
    }),
    stone: std({
      map: rep(tex('hotspots/union/limestone-buff.jpg'), 1 / 2.4),
      color: 0xf4ead8,
      roughness: 0.85,
      emissive: 0x1c1a16,
    }),
    paint: std({ color: 0xe9e6df, roughness: 0.92, emissive: 0x161514 }),
    paintG: std({ color: 0xd9d6d0, roughness: 0.92 }),
    blue: std({ color: 0x9ba7b5, roughness: 0.85, emissive: 0x0e1014 }),
    charcoal: std({ color: 0x3a3c40, roughness: 0.6, metalness: 0.15 }),
    ceilB: std({ color: 0x101113, roughness: 0.95 }),
    soffit: std({ color: 0xf2f1ee, roughness: 0.9, emissive: 0x2c2b29 }),
    light: new MeshStandardMaterial({
      name: 'msee_int_downlight',
      color: 0xffffff,
      emissive: 0xfff3e0,
      emissiveIntensity: 2.0,
      roughness: 0.4,
    }),
    ring: new MeshStandardMaterial({
      name: 'msee_int_ring',
      color: 0xffffff,
      emissive: 0xfff4e6,
      emissiveIntensity: 1.6,
      roughness: 0.4,
    }),
    ringIn: std({ color: 0xa4a6a8, emissive: 0x6a665f, roughness: 0.45, metalness: 0.3 }),
    dark: std({ color: 0x2a2c30, roughness: 0.5, metalness: 0.4 }),
    steel: std({ color: 0xc9cccf, metalness: 0.6, roughness: 0.3 }),
    glass: clearArchGlassMaterial({ name: 'msee_int_glass' }),
    wood: std({ map: maple(), color: 0xd9b48a, roughness: 0.5 }),
    woodLit: std({
      map: wl,
      emissiveMap: wl,
      color: 0xd9b48a,
      roughness: 0.6,
      emissive: 0x8a6a48,
      emissiveIntensity: 0.8,
    }),
    carpet: std({ color: 0x6b6d70, roughness: 1 }),
    studioWall: std({ color: 0x55575a, roughness: 0.9, emissive: 0x141414 }),
    plum: (() => {
      const t = bandTex();
      return std({
        map: t,
        emissiveMap: t,
        emissive: 0xffffff,
        emissiveIntensity: 0.25,
        roughness: 0.8,
      });
    })(),
    name: std({
      map: nt,
      emissiveMap: nt,
      emissive: 0x8a6230,
      emissiveIntensity: 0.8,
      alphaTest: 0.5,
      metalness: 0.55,
      roughness: 0.35,
    }),
    nameSh: new MeshBasicMaterial({
      name: 'msee_int_name_shadow',
      color: 0x000000,
      map: nt,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
    white: std({ color: 0xf2f2ef, roughness: 0.5 }),
    fabric: std({ color: 0xb9bcbf, roughness: 0.9 }),
    seatBlue: std({ color: 0x3f63a8, roughness: 0.85 }),
    lit: new MeshStandardMaterial({
      name: 'msee_int_lit',
      color: 0xd8d4cc,
      emissive: 0x8a8780,
      emissiveIntensity: 1.0,
      roughness: 0.8,
    }),
    roomCeil: new MeshStandardMaterial({
      name: 'msee_int_room_ceiling',
      color: 0xe8e8e4,
      emissive: 0x9a9890,
      emissiveIntensity: 1.0,
      roughness: 0.9,
    }),
  };
  for (const [k, m] of Object.entries(M)) {
    if (!m.name) m.name = 'msee_int_' + k;
    if (k !== 'glass' && k !== 'light') m.userData.interior = true;
  }
  return M;
}

/**
 * @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior }
 */
export function mseeInterior() {
  const o = {
    origin: [80.8, -246.5],
    yaw: Math.PI / 2 - Math.atan2(U[1], U[0]),
    name: 'msee_interior',
    surface: 'concrete',
    baseY: 0,
  };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, true)); // world: unsliced (colliders now)
  const res = D.finish();
  const e = (x, z) => [...D.toW(x, z), FL + 1.2];
  let M = null,
    building = null;
  const interior = {
    anchor: D.toW(9, CB),
    radius: 120,
    show: 40,
    entrances: [e(-1.5, CB), e(-1.5, 32.13), e(-1.5, 43.37)],
    // world: materials paint in a warm slice while the camera approaches (hotspots.js warmList), the plan runs in ~4 ms
    // slices (kit runPlan); a second build() call shares the first
    warm: [
      () => {
        M ??= materials();
      },
    ],
    build: () =>
      (building ??= (async () => {
        M ??= materials();
        const K = createInterior({ ...o, meshOnly: true, materials: M });
        await runPlan(plan(K, false), 4);
        const { tris } = K.finish();
        K.group.userData.tris = tris;
        K.group.traverse((m) => {
          if (m.isMesh) m.castShadow = false;
        });
        interior.built = K.group;
        return { group: K.group };
      })()),
  };
  return {
    solids: res.solids,
    boxes: res.boxes,
    interiorBoxes: res.interiorBoxes,
    lights: res.lights,
    navOpen: res.navOpen,
    interior,
  };
}

function* plan(K, dry) {
  // world: generator (kit runPlan), a step per section
  const B = (k) => K.buf(k);
  const rect = (x0, z0, x1, z1) => [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
  const col = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(rect(x0, z0, x1, z1), y0, y1, op);
  const fx = (x0, y0, z0, x1, y1, z1, k) => {
    if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
  };
  const beam = (k, p, q, w) => {
    if (!dry) K.beam(B(k), p, q, w);
  };
  const Q = (k, axis, c, u0, u1, v0, v1, n, uvs) => {
    if (!dry) aq(B(k), axis, c, u0, u1, v0, v1, n, uvs);
  };
  const fl = { noNav: true, surface: 'concrete' };

  // ---------------------------------------------------------------- floor, ceiling, colliders
  Q('floor', 'y', FL, X0, X1, Z0, Z1, 1);
  for (const [z0, z1] of [...CDOORS, ...SDOORS]) Q('floor', 'y', FL, -0.01, X0, z0, z1, 1); // thresholds in the door openings
  Q('dark', 'y', FL + 0.006, X0, GX, 34.0, 41.5, 1); // walk-off mat
  Q('ceilB', 'y', CEIL, X0, X1, Z0, Z1, -1);
  col(-0.02, Z0, X1, Z1, -0.5, FL, fl);
  col(-0.02, Z0, X1, Z1, CEIL, ROOF, fl);

  yield;
  // ---------------------------------------------------------------- SW wall: plaster inner face with the arch, doors, windows
  const holesSW = [
    ...CDOORS.map(([a, b]) => [a, FL, b, CTOP]),
    ...SDOORS.map(([a, b]) => [a, FL, b, STOP]),
    ...SDOORS.map(([a, b]) => [a, SWIN[0], b, SWIN[1]]),
    ...W3Z.map(([a, b]) => [a, W3Y[0], b, W3Y[1]]),
  ];
  const arc = (t, r = AR) => [CB + r * Math.cos(t), AYS + r * Math.sin(t)];
  const NA = 24;
  if (!dry) {
    const sh = new Shape([
      new Vector2(Z0, 0.3),
      new Vector2(Z1, 0.3),
      new Vector2(Z1, CEIL),
      new Vector2(Z0, CEIL),
    ]);
    const ap = [];
    for (let k = 0; k <= NA; k++) {
      const p = arc(Math.PI - (Math.PI * k) / NA);
      ap.push(new Vector2(p[0], p[1]));
    }
    sh.holes.push(new Path(ap));
    for (const [a, y0, b, y1] of holesSW)
      sh.holes.push(
        new Path([new Vector2(a, y0), new Vector2(b, y0), new Vector2(b, y1), new Vector2(a, y1)]),
      );
    const g = new ShapeGeometry(sh),
      p = g.attributes.position,
      ix = g.index.array,
      W = B('paint');
    for (let i = 0; i < ix.length; i += 3) {
      const v = [0, 1, 2].map((k) => [X0, p.getY(ix[i + k]), p.getX(ix[i + k])]);
      tn(
        W,
        v[0],
        v[1],
        v[2],
        [1, 0, 0],
        [v[0][2], v[0][1]],
        [v[1][2], v[1][1]],
        [v[2][2], v[2][1]],
      );
    }
    g.dispose();
    // reveals from the glass/door plane to the inner face
    const P = B('paint'),
      Sn = B('stone');
    const rev = (z0, z1, y0, y1, xg) => {
      qn(P, [xg, y0, z0], [X0, y0, z0], [X0, y1, z0], [xg, y1, z0], [0, 0, 1]);
      qn(P, [xg, y0, z1], [X0, y0, z1], [X0, y1, z1], [xg, y1, z1], [0, 0, -1]);
      qn(P, [xg, y1, z0], [X0, y1, z0], [X0, y1, z1], [xg, y1, z1], [0, -1, 0]);
      if (y0 > FL + 0.01)
        qn(Sn, [xg, y0, z0], [X0 + 0.04, y0, z0], [X0 + 0.04, y0, z1], [xg, y0, z1], [0, 1, 0]);
    };
    for (const [a, b] of CDOORS) rev(a, b, FL, CTOP, CDEP);
    for (const [a, b] of SDOORS) {
      rev(a, b, FL, STOP, SDEP);
      rev(a, b, SWIN[0], SWIN[1], 0.21);
    }
    for (const [a, b] of W3Z) rev(a, b, W3Y[0], W3Y[1], 0.17);
    const xg = 0.31,
      Gl = B('glass');
    for (let k = 0; k < NA; k++) {
      const t0 = Math.PI - (Math.PI * k) / NA,
        t1 = Math.PI - (Math.PI * (k + 1)) / NA,
        tm = (t0 + t1) / 2,
        a = arc(t0),
        b = arc(t1);
      qn(
        P,
        [xg, a[1], a[0]],
        [X0, a[1], a[0]],
        [X0, b[1], b[0]],
        [xg, b[1], b[0]],
        [0, -Math.sin(tm), -Math.cos(tm)],
      );
      tn(Gl, [xg, AYS, CB], [xg, a[1], a[0]], [xg, b[1], b[0]], [1, 0, 0]);
    }
    qn(
      Sn,
      [xg, AYS, CB - AR],
      [X0 + 0.04, AYS, CB - AR],
      [X0 + 0.04, AYS, CB + AR],
      [xg, AYS, CB + AR],
      [0, 1, 0],
    );
    for (const [a, b] of SDOORS) aq(Gl, 'x', 0.21, a, b, SWIN[0], SWIN[1], 1);
    for (const [a, b] of W3Z) aq(Gl, 'x', 0.17, a, b, W3Y[0], W3Y[1], 1);
  }
  for (const [a, b] of CDOORS)
    K.doubleGlassDoors([CDEP, a], [CDEP, b], { y0: FL, y1: CTOP, thick: 0.1, frameMat: 'dark' });
  for (const [a, b] of SDOORS)
    K.doubleGlassDoors([SDEP + 0.02, a], [SDEP + 0.02, b], {
      y0: FL,
      y1: STOP,
      thick: 0.1,
      frameMat: 'dark',
    });
  // colliders: full-height piers between the doors, lintels over them
  {
    const met = { surface: 'concrete' };
    for (const [a, b] of [
      [Z0, 31.01],
      [33.25, 34.09],
      [36.26, 36.67],
      [38.83, 39.24],
      [41.41, 42.25],
      [44.49, Z1],
    ])
      col(-0.02, a, X0, b, 0, CEIL + 0.1, met);
    for (const [a, b] of CDOORS) col(-0.02, a, X0, b, CTOP, CEIL + 0.1, { ...met, noNav: true });
    for (const [a, b] of SDOORS) col(-0.02, a, X0, b, STOP, CEIL + 0.1, { ...met, noNav: true });
  }

  yield;
  // ---------------------------------------------------------------- perimeter walls (NW z=Z0, SE z=Z1, NE x=X1)
  if (!dry) {
    for (const [z, n, hole] of [
      [Z0, 1, [7, FL, 16, 3.6]],
      [Z1, -1, [4, FL, 15, 3.6]],
    ]) {
      wallRect(B('paint'), 'z', z, X0, GX, FL, CEIL, [], n);
      wallRect(B('paintG'), 'z', z, GX, X1, FL, SL2, [hole], n);
      wallRect(B('paint'), 'z', z, GX, X1, SL2, CEIL, [], n);
    }
    wallRect(B('charcoal'), 'x', X1, Z0, 32.95, FL, SL2, [[29.95, FL, 32.15, 3.6]], -1);
    wallRect(B('blue'), 'x', X1, 32.95, 42.55, FL, SL2, [], -1);
    wallRect(B('charcoal'), 'x', X1, 42.55, Z1, FL, SL2, [], -1);
    wallRect(B('paint'), 'x', X1, Z0, Z1, SL2, CEIL, [], -1);
  }
  // name wall: limestone wainscot + cap, bronze letters with a soft shadow
  fx(17.94, FL, 32.95, X1, 1.55, 42.55, 'stone');
  fx(17.9, 1.55, 32.9, X1, 1.62, 42.6, 'stone');
  {
    const w = 8.4,
      h = 1.05,
      y0 = 4.05,
      z0 = CB - w / 2,
      z1 = CB + w / 2,
      uv = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ];
    Q('name', 'x', X1 - 0.03, z0, z1, y0, y0 + h, -1, uv);
    Q('nameSh', 'x', X1 - 0.005, z0 + 0.02, z1 + 0.02, y0 - 0.035, y0 + h - 0.035, -1, uv);
  }
  // doors: closed maple ground doors, office doors on the galleries, elevators (NE wall, SE end)
  const doorZ = (x, z, n, y, w = 1.0, h = 2.25, side = false) => {
    // door in plane z (facing n), centre x
    const d = z + n * 0.02,
      x0 = x - w / 2,
      x1 = x + w / 2;
    Q('wood', 'z', d, x0, x1, y, y + h, n);
    fx(
      x0 - 0.07,
      y,
      Math.min(z, z + n * 0.05),
      x0,
      y + h + 0.07,
      Math.max(z, z + n * 0.05),
      'charcoal',
    );
    fx(
      x1,
      y,
      Math.min(z, z + n * 0.05),
      x1 + 0.07,
      y + h + 0.07,
      Math.max(z, z + n * 0.05),
      'charcoal',
    );
    fx(
      x0,
      y + h,
      Math.min(z, z + n * 0.05),
      x1,
      y + h + 0.07,
      Math.max(z, z + n * 0.05),
      'charcoal',
    );
    fx(
      x1 - 0.2,
      y + 1.0,
      Math.min(d, d + n * 0.07),
      x1 - 0.08,
      y + 1.04,
      Math.max(d, d + n * 0.07),
      'steel',
    );
    if (side) Q('dark', 'z', d, x1 + 0.07, x1 + 0.52, y + 0.1, y + h, n);
  };
  const doorX = (x, z, n, y, w = 1.0, h = 2.25, side = false) => {
    // door in plane x (facing n), centre z
    const d = x + n * 0.02,
      z0 = z - w / 2,
      z1 = z + w / 2;
    Q('wood', 'x', d, z0, z1, y, y + h, n);
    fx(
      Math.min(x, x + n * 0.05),
      y,
      z0 - 0.07,
      Math.max(x, x + n * 0.05),
      y + h + 0.07,
      z0,
      'charcoal',
    );
    fx(
      Math.min(x, x + n * 0.05),
      y,
      z1,
      Math.max(x, x + n * 0.05),
      y + h + 0.07,
      z1 + 0.07,
      'charcoal',
    );
    fx(
      Math.min(x, x + n * 0.05),
      y + h,
      z0,
      Math.max(x, x + n * 0.05),
      y + h + 0.07,
      z1,
      'charcoal',
    );
    fx(
      Math.min(d, d + n * 0.07),
      y + 1.0,
      z0 + 0.08,
      Math.max(d, d + n * 0.07),
      y + 1.04,
      z0 + 0.2,
      'steel',
    );
    if (side) Q('dark', 'x', d, z1 + 0.07, z1 + 0.52, y + 0.1, y + h, n);
  };
  doorZ(4.5, Z0, 1, FL, 1.8, 2.4);
  doorZ(16.5, Z1, -1, FL, 1.8, 2.4);
  for (const L of [L2, L3]) {
    [5, 9, 13, 16.8].forEach((x, i) => {
      doorZ(x, Z0, 1, L, 1.0, 2.25, i % 2 === 0);
      doorZ(x, Z1, -1, L, 1.0, 2.25, i % 2 === 1);
    });
    doorX(X1, 35.5, -1, L, 1.0, 2.25, true);
    doorX(X1, 40.0, -1, L, 1.0, 2.25, false);
  }
  for (const L of [FL, L2, L3]) {
    // elevator: stainless surround + doors + call button
    fx(17.88, L, 43.6, X1, L + 2.6, 45.3, 'steel');
    Q('dark', 'x', 17.875, 43.75, 45.15, L, L + 2.3, -1);
    Q('steel', 'x', 17.87, 43.77, 44.44, L, L + 2.28, -1);
    Q('steel', 'x', 17.87, 44.46, 45.13, L, L + 2.28, -1);
    fx(17.93, L + 1.0, 43.2, X1, L + 1.25, 43.32, 'steel');
  }

  yield;
  // ---------------------------------------------------------------- storefronts + the rooms behind them
  const storefront = (axis, c, u0, u1, y0, y1) => {
    Q('glass', axis, c, u0, u1, y0, y1, 1);
    const n = Math.max(1, Math.ceil((u1 - u0) / 1.5));
    for (let i = 0; i <= n; i++) {
      const u = u0 + ((u1 - u0) * i) / n;
      if (axis === 'z') fx(u - 0.04, y0, c - 0.06, u + 0.04, y1, c + 0.06, 'charcoal');
      else fx(c - 0.06, y0, u - 0.04, c + 0.06, y1, u + 0.04, 'charcoal');
    }
    for (const [a, b] of [
      [y0, y0 + 0.12],
      [y1 - 0.1, y1],
      [y0 + 2.5, y0 + 2.56],
    ]) {
      if (axis === 'z') fx(u0, a, c - 0.06, u1, b, c + 0.06, 'charcoal');
      else fx(c - 0.06, a, u0, c + 0.06, b, u1, 'charcoal');
    }
  };
  storefront('z', Z0, 7, 16, FL, 3.6);
  storefront('z', Z1, 4, 15, FL, 3.6);
  storefront('x', X1, 29.95, 32.15, FL, 3.6);
  const desk = (x, z, w, d, k = 'white') => {
    fx(x - w / 2, FL + 0.72, z - d / 2, x + w / 2, FL + 0.76, z + d / 2, k);
    for (const s of [-1, 1])
      fx(
        x + s * (w / 2 - 0.05) - 0.025,
        FL,
        z - d / 2 + 0.05,
        x + s * (w / 2 - 0.05) + 0.025,
        FL + 0.72,
        z + d / 2 - 0.05,
        'steel',
      );
  };
  const chair = (x, z, yaw, k = 'dark') => {
    if (!dry) K.chair(x, z, { yaw, mat: k, legMat: 'steel', seatH: FL + 0.45 });
  };
  const dl = (x, z, y, r = 0.13) => {
    if (dry) return;
    const Lt = B('light');
    for (let i = 0; i < 8; i++) {
      const a1 = (i / 8) * Math.PI * 2,
        a0 = ((i + 1) / 8) * Math.PI * 2;
      tn(
        Lt,
        [x, y, z],
        [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r],
        [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r],
        [0, -1, 0],
      );
    }
  };
  // NW: ECE advising (carpet, maple back wall, lit ceiling, desks)
  Q('carpet', 'y', FL, 7, 16, 26.75, Z0, 1);
  Q('roomCeil', 'y', 3.9, 7, 16, 26.75, Z0, -1);
  Q('wood', 'z', 26.75, 7, 16, FL, 3.9, 1);
  Q('paint', 'x', 7, 26.75, Z0, FL, 3.9, 1);
  Q('paint', 'x', 16, 26.75, Z0, FL, 3.9, -1);
  for (const x of [8.8, 11.5, 14.2]) {
    desk(x, 27.9, 1.6, 0.75);
    chair(x, 28.6, 0, 'fabric');
    chair(x, 27.2, Math.PI, 'dark');
  }
  // NE: café (lit maple back wall, counter, lit display case)
  Q('dark', 'y', FL, X1, 21.5, 29.95, 32.15, 1);
  Q('roomCeil', 'y', 3.9, X1, 21.5, 29.95, 32.15, -1);
  Q('woodLit', 'x', 21.5, 29.95, 32.15, FL, 3.9, -1);
  Q('charcoal', 'z', 29.95, X1, 21.5, FL, 3.9, 1);
  Q('charcoal', 'z', 32.15, X1, 21.5, FL, 3.9, -1);
  fx(19.3, FL, 30.2, 20.0, FL + 1.0, 31.9, 'wood');
  fx(19.25, FL + 1.0, 30.15, 20.05, FL + 1.04, 31.95, 'white');
  fx(19.4, FL + 1.04, 31.1, 19.95, FL + 1.5, 31.85, 'lit');
  fx(21.3, 2.2, 30.3, 21.48, 2.9, 31.8, 'lit');
  // SE: Bill and Shirley Rice Design Studio (charcoal walls, plum band with lettering, rows of white tables)
  const ZR = 51.75;
  Q('carpet', 'y', FL, 4, 15, Z1, ZR, 1);
  Q('roomCeil', 'y', 3.9, 4, 15, Z1, ZR, -1);
  Q('studioWall', 'z', ZR, 4, 15, FL, 3.9, -1);
  Q('studioWall', 'x', 4, Z1, ZR, FL, 3.9, 1);
  Q('studioWall', 'x', 15, Z1, ZR, FL, 3.9, -1);
  Q('plum', 'z', ZR - 0.02, 4, 15, 2.9, 3.9, -1, [
    [1, 0],
    [0, 0],
    [0, 1],
    [1, 1],
  ]);
  Q('wood', 'x', 4.02, 48.5, 50.3, FL, FL + 2.3, 1);
  for (const z of [47.2, 48.8, 50.4])
    for (const x of [5.3, 7.4, 9.5, 11.6, 13.7]) {
      desk(x, z, 1.8, 0.6);
      for (const s of [-0.45, 0.45]) chair(x + s, z - 0.5, Math.PI, 'seatBlue');
    }
  for (const x of [6, 9.5, 13]) for (const z of [46.6, 48.5, 50.6]) dl(x, z, 3.894);
  for (const x of [8.5, 11.5, 14.5]) for (const z of [27.6, 28.9]) dl(x, z, 3.894);

  yield;
  // ---------------------------------------------------------------- galleries (5.8, 10.4): slabs, limestone parapets, rails
  for (const L of [L2, L3]) {
    for (const a of [
      { x0: GX, z0: Z0, x1: X1, z1: ZN },
      { x0: GX, z0: ZS, x1: X1, z1: Z1 },
      { x0: NX, z0: ZN, x1: X1, z1: ZS },
    ])
      K.slab(a, L, { thick: ST, mat: 'floor', soffit: 'soffit', edge: 'stone' });
    const par = (x0, z0, x1, z1) => {
      fx(x0, L, z0, x1, L + 1.0, z1, 'stone');
      fx(x0 - 0.03, L + 1.0, z0 - 0.03, x1 + 0.03, L + 1.06, z1 + 0.03, 'stone');
      col(x0, z0, x1, z1, L, L + 1.2, { surface: 'concrete' });
      const alongX = x1 - x0 > z1 - z0,
        a = alongX ? x0 : z0,
        b = alongX ? x1 : z1,
        c = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
      const P3 = (s, y) => (alongX ? [s, y, c] : [c, y, s]);
      beam('steel', P3(a + 0.05, L + 1.17), P3(b - 0.05, L + 1.17), 0.05);
      const n = Math.max(1, Math.round((b - a) / 1.5));
      for (let i = 0; i <= n; i++) {
        const s = a + 0.08 + ((b - a - 0.16) * i) / n;
        beam('steel', P3(s, L + 1.06), P3(s, L + 1.15), 0.025);
      }
    };
    par(GX, ZN - 0.2, NX + 0.2, ZN);
    par(GX, ZS, NX + 0.2, ZS + 0.2);
    par(GX, Z0, GX + 0.2, ZN - 0.2);
    par(GX, ZS + 0.2, GX + 0.2, Z1);
    par(NX, L === L2 ? 34.75 : ZN, NX + 0.2, ZS);
    // soffit LED strips
    const sy = L - ST;
    for (const z of [30.75, 31.9])
      K.fixtureStrip([GX + 0.3, z], [X1 - 0.3, z], sy, { housing: false });
    for (const z of [43.6, 44.75])
      K.fixtureStrip([GX + 0.3, z], [X1 - 0.3, z], sy, { housing: false });
    for (const x of [16.0, 17.1])
      K.fixtureStrip([x, ZN + 0.3], [x, ZS - 0.3], sy, { housing: false });
  }
  for (const z of [32.45, 43.05])
    K.column(NX + 0.3, z, { size: 0.6, y0: FL, y1: CEIL, mat: 'stone', surface: 'concrete' });

  yield;
  // ---------------------------------------------------------------- limestone stair along the NW gallery to the NE gallery
  K.stairs({
    x: SX,
    z: SZ,
    dir: [1, 0],
    width: 2 * SW2,
    y0: FL,
    rise: L2 - FL,
    tread: STR,
    maxStep: 0.2,
    rails: false,
    mat: 'floor',
    riserMat: 'stone',
    stringerMat: 'stone',
    surface: 'concrete',
  });
  const cheek = [
    [SX, FL],
    [SX, FL + SH + 1.0],
    [NX - STR, L2 + 1.0],
    [NX, L2 + 1.0],
    [NX, FL],
  ];
  for (const [z0, z1] of [
    [ZN, ZN + 0.2],
    [SZ + SW2, SZ + SW2 + 0.2],
  ]) {
    if (!dry) prismZ(B('stone'), cheek, z0, z1);
    const zc = (z0 + z1) / 2;
    beam('steel', [SX + 0.05, FL + SH + 1.06, zc], [NX - STR, L2 + 1.06, zc], 0.05);
    beam('steel', [NX - STR, L2 + 1.06, zc], [NX - 0.03, L2 + 1.06, zc], 0.05);
    for (let k = 0; k < 13; k++) {
      const x0 = SX + 0.6 * k,
        x1 = x0 + 0.6;
      col(x0, z0, x1, z1, 0, yN(x1 - 1e-3) + 1.0, { surface: 'concrete' });
    }
  }

  yield;
  // ---------------------------------------------------------------- the hero: three tilted LED rings on cables
  if (!dry) {
    const Rb = B('ring'),
      Ri = B('ringIn'),
      Rt = B('dark'),
      Sc = B('steel');
    for (const [cx, cz, r, y, tx, tz] of [
      [6.5, 36.4, 2.2, 11.0, 0.1, -0.06],
      [9.4, 36.0, 1.9, 11.3, -0.08, 0.09],
      [8.0, 38.6, 2.6, 10.7, 0.05, 0.07],
    ]) {
      const w = 0.24,
        h = 0.16,
        ri = r - w / 2,
        ro = r + w / 2,
        seg = 56;
      const P = (rr, t, dy) => {
        const px = Math.cos(t) * rr,
          pz = Math.sin(t) * rr;
        return [cx + px, y + dy + px * tx + pz * tz, cz + pz];
      };
      for (let i = 0; i < seg; i++) {
        const t0 = (i / seg) * Math.PI * 2,
          t1 = ((i + 1) / seg) * Math.PI * 2,
          tm = (t0 + t1) / 2,
          c = Math.cos(tm),
          s = Math.sin(tm);
        qn(Rb, P(ri, t0, 0), P(ro, t0, 0), P(ro, t1, 0), P(ri, t1, 0), [0, -1, 0]);
        qn(Rt, P(ri, t0, h), P(ro, t0, h), P(ro, t1, h), P(ri, t1, h), [0, 1, 0]);
        qn(Rb, P(ro, t0, 0), P(ro, t1, 0), P(ro, t1, h), P(ro, t0, h), [c, 0, s]);
        qn(Ri, P(ri, t0, 0), P(ri, t1, 0), P(ri, t1, h), P(ri, t0, h), [-c, 0, -s]);
      }
      for (let k = 0; k < 3; k++) {
        const t = 0.4 + (k * Math.PI * 2) / 3,
          p = P(r, t, h);
        K.beam(Sc, p, [p[0], CEIL, p[2]], 0.014);
      }
    }
  }

  yield;
  // ---------------------------------------------------------------- furniture (white tables, grey chairs)
  // (kit chairs sit at y 0.45 from y 0: place them here on the raised floor)
  for (const [x, z] of [
    [4.8, 37.4],
    [7.6, 37.0],
    [6.2, 40.0],
    [9.2, 39.6],
  ]) {
    K.table(x, z, { r: 0.45, h: FL + 0.74, chairs: 0, mat: 'white', legMat: 'steel' });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + x * 0.7;
      chair(x + Math.sin(a) * 0.8, z + Math.cos(a) * 0.8, a, 'fabric');
    }
  }
  for (const z of [36.6, 39.4]) {
    K.table(12.2, z, {
      w: 1.8,
      d: 0.9,
      h: FL + 0.74,
      chairs: 0,
      yaw: Math.PI / 2,
      mat: 'white',
      legMat: 'steel',
    });
    for (const u of [-0.45, 0.45])
      for (const sv of [-1, 1])
        chair(12.2 + sv * 0.81, z - u, Math.PI / 2 + (sv < 0 ? Math.PI : 0), 'fabric');
  }

  yield;
  // ---------------------------------------------------------------- downlights (black ceiling), soffit LEDs, lights (8), pools
  for (let x = 1.2; x < X1; x += 2.4)
    for (let z = 30.75; z < Z1; z += 2.4) dl(x, z, CEIL - 0.006, 0.16);
  const lt = (x, y, z, i, d) =>
    K.light(x, y, z, { intensity: i, distance: d, color: 0xfff2e2, decay: 1.6 });
  lt(7.7, 12.5, CB, 30, 22); // the rings
  lt(5, 7, 35.5, 18, 16);
  lt(11, 7, 40, 18, 16); // atrium fill
  lt(16.2, 4.6, CB, 14, 10); // name wall under the NE gallery
  lt(9, 4.6, 31.2, 10, 10);
  lt(9, 4.6, 44.3, 10, 10); // under the NW / SE galleries
  lt(9.5, 3.2, 48.7, 10, 9); // Rice Design Studio
  lt(16.5, 9.5, CB, 12, 12); // NE gallery (L2)
  for (const [x, z, r, i] of [
    [7.7, CB, 4.5, 0.22],
    [2.2, CB, 3, 0.16],
    [16.6, CB, 3.2, 0.2],
    [9, 31.2, 3, 0.16],
    [9, 44.3, 3, 0.16],
    [9.5, 48.7, 4, 0.2],
    [11.5, 28.2, 3.2, 0.2],
    [19.6, 31, 1.4, 0.2],
  ])
    K.lightPool(x, z, r, { y: FL + 0.012, intensity: i });
  for (const z of [31.2, 44.3]) K.lightPool(10, z, 3, { y: L2 + 0.012, intensity: 0.14 });
  K.lightPool(16.5, CB, 2.5, { y: L2 + 0.012, intensity: 0.14 });

  yield;
  // ---------------------------------------------------------------- camera containment, nav
  const XS = [0.2, 2.2, 5.2, 9.2, 13.2, X1],
    ZSg = [Z0, 32.75, 35.75, 38.75, 41.75, Z1];
  for (let i = 0; i + 1 < XS.length; i++)
    for (let j = 0; j + 1 < ZSg.length; j++)
      K.interior({ x0: XS[i], z0: ZSg[j], x1: XS[i + 1], z1: ZSg[j + 1] }, 0, CEIL);
  if (dry) {
    const nav = (ax, az, bx, bz, w) => {
      const a = K.toW(ax, az),
        b = K.toW(bx, bz);
      K.navOpen.push([a[0], a[1], b[0], b[1], w]);
    };
    for (const [a, b] of [...CDOORS, ...SDOORS]) nav(-2.5, (a + b) / 2, 3.0, (a + b) / 2, b - a);
    nav(1.5, CB, 16.5, CB, 8);
    for (const z of [31.2, 44.3]) nav(3, z, 17, z, 2.5);
  }
}
