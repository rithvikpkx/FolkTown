// MSEE (Materials Science and Electrical Engineering): walk-in Max W. Brown Atrium, plan-based (team alt/academic-eng).
// Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): mseeInterior() runs plan() once on a DRY
// interior kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on a MESH-ONLY
// kit with the real materials the first time the camera comes near. plan() is deterministic.
// Frame: kit origin = msee.js frame O (80.8, -246.5), yaw so that local x = a (metres NE, into the building) and local z = b
// (metres SE along the SW face). baseY 0 for both kits: msee.js solids are module-relative, and the loader parents the mesh
// group and the (parentless) lights under msee.js's group.
// Layout from the Purdue FMS floor plans (internal reference, never shipped; geometry only) for floors B, 1, 2 and 3, plus
// the three Purdue ECE 2019 photos (reference/alt/msee/interior/sources.txt). reference/hifi-v2/interiors/msee/layout-spec.md
// tags every element photo / plan / inferred. In short: a TWO-storey atrium (floor 3 has no void) across the full building
// depth on the facade axis, b 30.75..44.75, a 0.45..34.65. Floor 1 at 0.6 (= stoop landing); floor 2 at 5.8 is a ring of
// slab round an OPEN TO BELOW void (a 4.5..20.5, b 32.9..42.6) behind limestone parapets; black ceiling with downlights over
// the void at 10.0 (photo), white soffits with LED slots elsewhere (photo). Both long faces enter through glass vestibules
// either side of the central arch (the arch doors are fixed glazing on the plan). Ground floor: the blue name wall with
// bronze "Max W. Brown Atrium" letters and a limestone wainscot on the SE side, a charcoal pier to its right and a glass
// storefront onto the wood-lined cafe to its left (photo); lounge (1D02) and study tables (1D01); the grand stair 1S04 goes
// DOWN to the basement from a limestone-parapeted well with a stainless rail (photo); the SE hall (1H02) with the enclosed
// stair and elevator; the cafe (104, unbranded). Hero: three tilted white LED rings hung on cables (photo). Floor 2 is seen,
// not reached (its only stair is the enclosed fire stair 1S02, kept shut). INFERRED: heights, finishes away from the photos,
// the basement landing at the stair foot, furniture, and the floor-2 void widened to the arch width at the SW end.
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

// heights (module y): floor 1, floor 2, slab thickness + soffit, atrium ceiling (floor-3 soffit), roof collider top, basement
const FL = 0.6,
  L2 = 5.8,
  ST = 0.35,
  SL2 = L2 - ST,
  CEIL = 10.0,
  ROOF = 20.6,
  BY = FL - 3.6;
// plan (local x = a, z = b): building depth, SW inner face, NE inner face, NW / SE atrium walls, facade axis
const A1 = 35.1,
  X0 = 0.45,
  X1 = 34.65,
  Z0 = 30.75,
  Z1 = 44.75,
  CB = 37.75;
// floor-2 void (OPEN TO BELOW) + its SW extension to the arch width; floor-2 office wall
const VX0 = 4.5,
  VX1 = 20.5,
  VZ0 = 32.9,
  VZ1 = 42.6,
  EZ0 = 34.05,
  EZ1 = 41.45,
  OX = 25.7;
// vestibule inner walls (SW, NE); SE hall (1H02) and cafe (104): far wall, hall sides, ceilings
const VSW = 4.0,
  VNE = 31.3,
  HZ = 53.1,
  HX0 = 20.4,
  HX1 = 25.7,
  HC = 4.85,
  SC = 3.9;
// facade openings (msee.js entrance(): arch r 3.7 springing 4.9; doors and stair windows, z ranges)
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
const SWIN = [4.75, 9.25];
const VDOORS = [
    [31.3, 33.1],
    [42.4, 44.2],
  ],
  VTOP = FL + 2.6; // vestibule inner doors
// grand stair 1S04 (down): well + NE semicircle, parapet thickness, basement landing
const WX0 = 14.3,
  WX1 = 21.3,
  WZ0 = 36.6,
  WZ1 = 38.9,
  WR = 1.15,
  PT = 0.25,
  LX0 = 21.7,
  LX1 = 24.8,
  LZ0 = 36.1,
  LZ1 = 39.4,
  YM = -1.56;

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
/** horizontal polygon (outer [x,z] ring + hole rings) at height y facing n (+-1), triangulated; uv = metres */
function shapeY(B, outer, holes, y, n) {
  const sh = new Shape(outer.map(([x, z]) => new Vector2(x, z)));
  for (const h of holes) sh.holes.push(new Path(h.map(([x, z]) => new Vector2(x, z))));
  const g = new ShapeGeometry(sh),
    p = g.attributes.position,
    ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(ix[i + k]), y, p.getY(ix[i + k])]);
    tn(B, v[0], v[1], v[2], [0, n, 0], [v[0][0], v[0][2]], [v[1][0], v[1][2]], [v[2][0], v[2][2]]);
  }
  g.dispose();
}
/** NE semicircle of the stair well: points from angle t0 to t1 (radians, 0 = +x) at radius r */
const arcPts = (r, t0, t1, n = 12) =>
  Array.from({ length: n + 1 }, (_, k) => {
    const t = t0 + ((t1 - t0) * k) / n;
    return [WX1 + r * Math.cos(t), CB + r * Math.sin(t)];
  });

// ---------------------------------------------------------------- materials (build only: no textures load before)
function nameTex() {
  // bronze letters on transparent (2048 x 256 = 7.2 x 0.9 m)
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
      gr.addColorStop(0, '#c9b590');
      gr.addColorStop(0.45, '#97805d');
      gr.addColorStop(1, '#625139'); // muted bronze-grey (photo)
      g.fillStyle = gr;
      g.fillText('Max W. Brown Atrium', w / 2, h / 2 + 8, w - 40);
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
    if (!m.name) m.name = `msee_int_${k}`;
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
  const zc = SDOORS.map(([a, b]) => (a + b) / 2);
  const interior = {
    anchor: D.toW(17, CB),
    radius: 120,
    show: 40,
    entrances: [e(-1.5, zc[0]), e(-1.5, zc[1]), e(A1 + 1.5, zc[0]), e(A1 + 1.5, zc[1])],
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
  const WR_ = (k, axis, c, u0, u1, v0, v1, holes, n) => {
    if (!dry) wallRect(B(k), axis, c, u0, u1, v0, v1, holes, n);
  };
  const fl = { noNav: true, surface: 'concrete' },
    met = { surface: 'concrete' };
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

  // ---------------------------------------------------------------- floors, ceilings, floor + roof colliders
  const well = [[WX0, WZ0], ...arcPts(WR, -Math.PI / 2, Math.PI / 2), [WX0, WZ1]];
  if (!dry) shapeY(B('floor'), rect(X0, Z0, X1, Z1), [well], FL, 1);
  yield; // the first slice also pays for the kit's buffers; keep it under ~4 ms
  for (const [z0, z1] of [...SDOORS, ...CDOORS]) {
    Q('floor', 'y', FL, -0.01, X0, z0, z1, 1);
    Q('floor', 'y', FL, X1, A1 + 0.01, z0, z1, 1);
  } // thresholds (side doors and the glazed arch doors, which the veiled exterior leaves used to hide)
  for (const [z0, z1] of VDOORS)
    for (const x of [0.6, X1 - 3.0]) Q('dark', 'y', FL + 0.006, x, x + 2.4, z0, z1, 1); // walk-off mats
  Q('floor', 'y', FL, HX0, HX1, Z1, HZ, 1);
  Q('wood', 'y', FL, HX1, X1, Z1, HZ, 1); // SE hall, cafe
  Q('ceilB', 'y', CEIL, VX0, VX1, VZ0, VZ1, -1);
  Q('ceilB', 'y', CEIL, X0, VX0, EZ0, EZ1, -1); // black over the void (photo)
  for (const [x0, z0, x1, z1] of [
    [X0, Z0, OX, VZ0],
    [X0, VZ1, OX, Z1],
    [X0, VZ0, VX0, EZ0],
    [X0, EZ1, VX0, VZ1],
    [VX1, VZ0, OX, VZ1],
  ])
    Q('soffit', 'y', CEIL, x0, x1, z0, z1, -1);
  Q('ceilB', 'y', HC, HX0, HX1, Z1, HZ, -1);
  Q('roomCeil', 'y', SC, HX1, X1, Z1, HZ, -1);
  // floor colliders 0.15..FL round the stair well (the basement landing below has 3.15 m headroom), thresholds included
  col(-0.02, Z0, WX0, Z1, 0.15, FL, fl);
  col(22.7, Z0, A1 + 0.02, Z1, 0.15, FL, fl);
  col(WX0, Z0, 22.7, WZ0, 0.15, FL, fl);
  col(WX0, WZ1, 22.7, Z1, 0.15, FL, fl);
  col(HX0, Z1, A1 + 0.02, HZ, -0.5, FL, fl);
  col(-0.02, Z0, A1 + 0.02, Z1, CEIL, ROOF, fl); // atrium roof (floors 3-4)
  col(HX0, Z1, A1 + 0.02, HZ, HC, ROOF, fl);
  col(HX1, Z1, A1 + 0.02, HZ, SC, HC, fl);
  col(OX, Z0, A1 + 0.02, Z1, L2, CEIL, fl); // floor-2 offices beyond the office wall

  yield;
  // ---------------------------------------------------------------- SW wall: plaster inner face with the arch, doors, stair windows
  const holesSW = [
    ...CDOORS.map(([a, b]) => [a, FL, b, CTOP]),
    ...SDOORS.map(([a, b]) => [a, FL, b, STOP]),
    ...SDOORS.map(([a, b]) => [a, SWIN[0], b, SWIN[1]]),
  ];
  const arc = (t, r = AR) => [CB + r * Math.cos(t), AYS + r * Math.sin(t)];
  const NA = 24;
  // revealed opening: jambs + head from the glass/door plane xg to the inner face xi (sx = +1 SW, -1 NE), stone sill if raised
  const rev = (z0, z1, y0, y1, xg, xi, sx) => {
    const P = B('paint'),
      Sn = B('stone');
    qn(P, [xg, y0, z0], [xi, y0, z0], [xi, y1, z0], [xg, y1, z0], [0, 0, 1]);
    qn(P, [xg, y0, z1], [xi, y0, z1], [xi, y1, z1], [xg, y1, z1], [0, 0, -1]);
    qn(P, [xg, y1, z0], [xi, y1, z0], [xi, y1, z1], [xg, y1, z1], [0, -1, 0]);
    if (y0 > FL + 0.01)
      qn(
        Sn,
        [xg, y0, z0],
        [xi + sx * 0.04, y0, z0],
        [xi + sx * 0.04, y0, z1],
        [xg, y0, z1],
        [0, 1, 0],
      );
  };
  // fixed glazing in a door opening (the plan shows the arch doors as glazing): clear glass, dark stiles and rails
  const fixG = (x, z0, z1, y0, y1, n) => {
    Q('glass', 'x', x, z0, z1, y0, y1, n);
    for (const z of [z0, (z0 + z1) / 2, z1])
      fx(x - 0.03, y0, z - 0.05, x + 0.03, y1, z + 0.05, 'dark');
    for (const y of [y0, y0 + 0.2, y1 - 0.06]) fx(x - 0.03, y, z0, x + 0.03, y + 0.06, z1, 'dark');
  };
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
    for (const [a, b] of CDOORS) rev(a, b, FL, CTOP, CDEP, X0, 1);
    for (const [a, b] of SDOORS) {
      rev(a, b, FL, STOP, SDEP, X0, 1);
      rev(a, b, SWIN[0], SWIN[1], 0.21, X0, 1);
    }
    const xg = 0.31,
      P = B('paint'),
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
      B('stone'),
      [xg, AYS, CB - AR],
      [X0 + 0.04, AYS, CB - AR],
      [X0 + 0.04, AYS, CB + AR],
      [xg, AYS, CB + AR],
      [0, 1, 0],
    );
    for (const [a, b] of SDOORS) aq(Gl, 'x', 0.21, a, b, SWIN[0], SWIN[1], 1);
  }
  for (const [a, b] of CDOORS) fixG(CDEP, a, b, FL, CTOP, 1);
  for (const [a, b] of SDOORS)
    K.doubleGlassDoors([SDEP + 0.02, a], [SDEP + 0.02, b], {
      y0: FL,
      y1: STOP,
      thick: 0.1,
      frameMat: 'dark',
    });
  // colliders: solid wall (the arch glazing is fixed) with the two side doorways, lintels over them
  for (const [a, b] of [
    [Z0, SDOORS[0][0]],
    [SDOORS[0][1], SDOORS[1][0]],
    [SDOORS[1][1], Z1],
  ])
    col(-0.02, a, X0, b, 0, CEIL + 0.1, met);
  for (const [a, b] of SDOORS) col(-0.02, a, X0, b, STOP, CEIL + 0.1, { ...met, noNav: true });

  yield;
  // ---------------------------------------------------------------- NE wall (floor 1): the same openings, mirrored
  {
    const holesNE = [
      ...CDOORS.map(([a, b]) => [a, FL, b, CTOP]),
      ...SDOORS.map(([a, b]) => [a, FL, b, STOP]),
    ];
    WR_('paint', 'x', X1, Z0, Z1, FL, SL2, holesNE, -1);
    if (!dry) {
      for (const [a, b] of CDOORS) rev(a, b, FL, CTOP, A1 - CDEP, X1, -1);
      for (const [a, b] of SDOORS) rev(a, b, FL, STOP, A1 - SDEP, X1, -1);
    }
    for (const [a, b] of CDOORS) fixG(A1 - CDEP, a, b, FL, CTOP, -1);
    for (const [a, b] of SDOORS)
      K.doubleGlassDoors([A1 - SDEP - 0.02, b], [A1 - SDEP - 0.02, a], {
        y0: FL,
        y1: STOP,
        thick: 0.1,
        frameMat: 'dark',
      });
    for (const [a, b] of [
      [Z0, SDOORS[0][0]],
      [SDOORS[0][1], SDOORS[1][0]],
      [SDOORS[1][1], Z1],
    ])
      col(X1, a, A1 + 0.02, b, 0, CEIL + 0.1, met);
    for (const [a, b] of SDOORS)
      col(X1, a, A1 + 0.02, b, STOP, CEIL + 0.1, { ...met, noNav: true });
  }
  // glass wall in plane axis=c over u0..u1 (glazed FL..y1, solid paint band y1..cap) with open double doors; dir: leaf swing
  const gwall = (axis, c, u0, u1, doors, dir, y1 = VTOP, cap = SL2) => {
    const P2 = (u) => (axis === 'x' ? [c, u] : [u, c]);
    const box = (a, b, y0, y2, t) =>
      axis === 'x'
        ? fx(c - t, y0, a, c + t, y2, b, 'charcoal')
        : fx(a, y0, c - t, b, y2, c + t, 'charcoal');
    const cut = [u0, ...doors.flat(), u1];
    for (let i = 0; i + 1 < cut.length; i += 2) {
      const a = cut[i],
        b = cut[i + 1];
      if (b - a < 0.05) continue;
      Q('glass', axis, c, a, b, FL, y1, 1);
      const n = Math.max(1, Math.ceil((b - a) / 1.5));
      for (let k = 0; k <= n; k++) {
        const u = a + ((b - a) * k) / n;
        box(u - 0.04, u + 0.04, FL, y1, 0.05);
      }
      box(a, b, FL, FL + 0.1, 0.05);
      const p = P2(a),
        q = P2(b);
      col(
        Math.min(p[0], q[0]) - (axis === 'x' ? 0.06 : 0),
        Math.min(p[1], q[1]) - (axis === 'z' ? 0.06 : 0),
        Math.max(p[0], q[0]) + (axis === 'x' ? 0.06 : 0),
        Math.max(p[1], q[1]) + (axis === 'z' ? 0.06 : 0),
        FL,
        cap,
        met,
      );
    }
    for (const [a, b] of doors) {
      K.doubleGlassDoors(dir > 0 ? P2(a) : P2(b), dir > 0 ? P2(b) : P2(a), {
        y0: FL,
        y1,
        thick: 0.1,
        frameMat: 'charcoal',
      });
      const p = P2(a),
        q = P2(b);
      col(
        Math.min(p[0], q[0]) - (axis === 'x' ? 0.06 : 0),
        Math.min(p[1], q[1]) - (axis === 'z' ? 0.06 : 0),
        Math.max(p[0], q[0]) + (axis === 'x' ? 0.06 : 0),
        Math.max(p[1], q[1]) + (axis === 'z' ? 0.06 : 0),
        y1,
        cap,
        { ...met, noNav: true },
      );
    }
    if (axis === 'x') fx(c - 0.06, y1, u0, c + 0.06, cap, u1, 'paint');
    else fx(u0, y1, c - 0.06, u1, cap, c + 0.06, 'paint');
  };
  // vestibules (1H04/1H05 SW, 1H06/1H07 NE): glass inner walls with open doors, glass partitions to the centre bay
  for (const [z0, z1, i] of [
    [Z0, EZ0, 0],
    [EZ1, Z1, 1],
  ]) {
    gwall('x', VSW, z0, z1, [VDOORS[i]], 1);
    gwall('x', VNE, z0, z1, [VDOORS[i]], -1);
  }
  for (const z of [EZ0, EZ1]) {
    gwall('z', z, X0, VSW - 0.06, [], 1);
    gwall('z', z, VNE + 0.06, X1, [], 1);
  }

  yield;
  // ---------------------------------------------------------------- floor-1 walls: NW (z=Z0), SE (z=Z1) with the name wall
  Q('paintG', 'z', Z0, X0, X1, FL, SL2, 1);
  Q('paint', 'z', Z0, X0, OX, L2, CEIL, 1);
  Q('paint', 'z', Z1, X0, OX, L2, CEIL, -1); // floor 2
  Q('paint', 'x', OX, Z0, Z1, L2, CEIL, -1); // floor-2 office wall
  // NW: lab sidelights (frosted, lit) over a laptop bar between suite 150 and lab 190
  Q('lit', 'z', Z0 + 0.015, 13, 21, FL + 0.9, FL + 2.7, 1);
  for (let x = 13; x <= 21.01; x += 1.6)
    fx(x - 0.04, FL + 0.85, Z0, x + 0.04, FL + 2.75, Z0 + 0.06, 'charcoal');
  for (const y of [FL + 0.85, FL + 2.7]) fx(13, y, Z0, 21, y + 0.05, Z0 + 0.06, 'charcoal');
  // SE: wall, charcoal pier, blue name wall (photo), hall opening with a bulkhead, cafe storefront, charcoal end
  Q('paintG', 'z', Z1, X0, 11.6, FL, SL2, -1);
  fx(11.6, FL, Z1 - 0.12, 12.4, SL2, Z1, 'charcoal');
  Q('blue', 'z', Z1, 12.4, HX0, FL, SL2, -1);
  Q('paintG', 'z', Z1, HX0, HX1, HC, SL2, -1);
  Q('charcoal', 'z', Z1, HX1, 30, 3.6, SL2, -1);
  Q('charcoal', 'z', Z1, 30, X1, FL, SL2, -1);
  // name wall: limestone wainscot + cap, bronze letters with a soft shadow (photo)
  fx(12.4, FL, Z1 - 0.06, HX0, 1.55, Z1, 'stone');
  fx(12.4, 1.55, Z1 - 0.1, HX0, 1.62, Z1, 'stone');
  {
    const w = 7.2,
      h = 0.9,
      y0 = 4.05,
      xc = (12.4 + HX0) / 2,
      uv = [
        [1, 0],
        [0, 0],
        [0, 1],
        [1, 1],
      ];
    Q('name', 'z', Z1 - 0.03, xc - w / 2, xc + w / 2, y0, y0 + h, -1, uv);
    Q(
      'nameSh',
      'z',
      Z1 - 0.005,
      xc - w / 2 - 0.02,
      xc + w / 2 - 0.02,
      y0 - 0.035,
      y0 + h - 0.035,
      -1,
      uv,
    );
  }
  // closed doors: maple leaves in charcoal frames (+ a dark sidelight)
  const doorZ = (x, z, n, y, w = 1.0, h = 2.25, side = false) => {
    // door in plane z (facing n), centre x
    const d = z + n * 0.02,
      x0 = x - w / 2,
      x1 = x + w / 2,
      za = Math.min(z, z + n * 0.05),
      zb = Math.max(z, z + n * 0.05);
    Q('wood', 'z', d, x0, x1, y, y + h, n);
    fx(x0 - 0.07, y, za, x0, y + h + 0.07, zb, 'charcoal');
    fx(x1, y, za, x1 + 0.07, y + h + 0.07, zb, 'charcoal');
    fx(x0, y + h, za, x1, y + h + 0.07, zb, 'charcoal');
    fx(
      x1 - 0.2,
      y + 1.0,
      Math.min(d, d + n * 0.07),
      x1 - 0.08,
      y + 1.04,
      Math.max(d, d + n * 0.07),
      'steel',
    );
    if (w > 1.4)
      fx(
        x - 0.12,
        y + 1.0,
        Math.min(d, d + n * 0.07),
        x - 0.02,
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
      z1 = z + w / 2,
      xa = Math.min(x, x + n * 0.05),
      xb = Math.max(x, x + n * 0.05);
    Q('wood', 'x', d, z0, z1, y, y + h, n);
    fx(xa, y, z0 - 0.07, xb, y + h + 0.07, z0, 'charcoal');
    fx(xa, y, z1, xb, y + h + 0.07, z1 + 0.07, 'charcoal');
    fx(xa, y + h, z0, xb, y + h + 0.07, z1, 'charcoal');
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
  doorZ(10.6, Z0, 1, FL, 1.8, 2.4);
  doorZ(25, Z0, 1, FL, 1.8, 2.4);
  doorZ(10.9, Z1, -1, FL, 1.0, 2.4, false); // 150, 190, 140
  doorZ(9, Z0, 1, L2, 1.0, 2.25, true);
  doorZ(17, Z0, 1, L2, 1.0, 2.25, false); // floor 2: 289C
  doorZ(13, Z1, -1, L2, 1.0, 2.25, true);
  doorZ(21, Z1, -1, L2, 1.0, 2.25, false); // 239, stair 2S02
  for (const [z, s] of [
    [31.8, true],
    [34.6, false],
    [37.75, true],
    [40.9, false],
    [43.7, true],
  ])
    doorX(OX, z, -1, L2, 1.0, 2.25, s); // offices

  yield;
  // ---------------------------------------------------------------- SE hall (1H02): stair door, elevator, double door at the end
  Q('paint', 'x', HX0, Z1, HZ, FL, HC, 1);
  Q('paint', 'z', HZ, HX0, HX1, FL, HC, -1);
  doorX(HX0, 46.3, 1, FL, 1.0, 2.25, true); // enclosed stair 1S02 (shut)
  doorZ((HX0 + HX1) / 2, HZ, -1, FL, 1.8, 2.4);
  fx(HX0, FL, 50.3, 23.3, HC, 52.4, 'paint');
  col(HX0, 50.3, 23.3, 52.4, FL, HC, met); // elevator 1E02
  fx(23.3, FL, 50.6, 23.36, FL + 2.6, 52.1, 'steel');
  Q('dark', 'x', 23.37, 50.7, 52.0, FL, FL + 2.3, 1);
  Q('steel', 'x', 23.38, 50.72, 51.34, FL, FL + 2.28, 1);
  Q('steel', 'x', 23.38, 51.36, 51.98, FL, FL + 2.28, 1);
  fx(23.3, FL + 1.0, 50.32, 23.36, FL + 1.25, 50.44, 'steel');
  for (const z of [46.5, 48.9]) dl((HX0 + HX1) / 2, z, HC - 0.006, 0.16);
  dl(24.5, 51.4, HC - 0.006, 0.16);
  // ---------------------------------------------------------------- cafe (104): glass fronts, wood-lined walls, counter (unbranded)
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
    ]) {
      if (axis === 'z') fx(u0, a, c - 0.06, u1, b, c + 0.06, 'charcoal');
      else fx(c - 0.06, a, u0, c + 0.06, b, u1, 'charcoal');
    }
  };
  storefront('z', Z1, HX1, 30, FL, 3.6);
  col(HX1, Z1 - 0.06, X1, Z1 + 0.06, FL, SL2, met);
  storefront('x', HX1, Z1, 50.6, FL, 3.6);
  storefront('x', HX1, 52.2, HZ, FL, 3.6);
  Q('glass', 'x', HX1, 50.6, 52.2, FL + 2.5, 3.6, 1);
  fx(HX1 - 0.06, FL + 2.45, 50.6, HX1 + 0.06, FL + 2.55, 52.2, 'charcoal');
  K.doubleGlassDoors([HX1, 50.6], [HX1, 52.2], {
    y0: FL,
    y1: FL + 2.45,
    thick: 0.1,
    frameMat: 'charcoal',
  });
  col(HX1 - 0.06, Z1, HX1 + 0.06, 50.6, FL, HC, met);
  col(HX1 - 0.06, 52.2, HX1 + 0.06, HZ, FL, HC, met);
  col(HX1 - 0.06, 50.6, HX1 + 0.06, 52.2, FL + 2.45, HC, { ...met, noNav: true });
  Q('charcoal', 'x', HX1, Z1, HZ, 3.6, HC, -1);
  Q('charcoal', 'x', HX1, Z1, HZ, 3.6, SC, 1);
  Q('charcoal', 'z', Z1, HX1, 30, 3.6, SC, 1);
  Q('paint', 'z', Z1, 30, X1, FL, SC, 1);
  Q('woodLit', 'z', HZ, HX1, X1, FL, SC, -1);
  // NE wall with the two ground-floor windows (msee.js facade bays b 47.1 and 50.85, glass 0.16 in from the face)
  const NEW = [
    [45.9, 48.3],
    [49.65, 52.05],
  ];
  WR_(
    'woodLit',
    'x',
    X1,
    Z1,
    HZ,
    FL,
    SC,
    NEW.map(([a, b]) => [a, 0.8, b, 2.9]),
    -1,
  );
  if (!dry)
    for (const [a, b] of NEW) {
      rev(a, b, 0.8, 2.9, A1 - 0.16, X1, -1);
      aq(B('glass'), 'x', A1 - 0.17, a, b, 0.8, 2.9, -1);
    }
  col(X1, Z1, A1 + 0.02, HZ, 0, ROOF, met);
  // counter (front to the seating), lit display case, back bar, menu boards (lit panels, no branding)
  K.counter([31.0, HZ], [31.0, Z1], {
    h: FL + 1.0,
    depth: 0.7,
    mat: 'wood',
    topMat: 'white',
    kickMat: 'dark',
  });
  fx(31.05, FL + 1.0, 46.0, 31.6, FL + 1.45, 48.6, 'lit');
  Q('glass', 'x', 31.02, 46.0, 48.6, FL + 1.0, FL + 1.45, -1);
  fx(32.6, FL, 45.4, 33.3, FL + 0.95, 52.6, 'wood');
  fx(32.55, FL + 0.95, 45.35, 33.35, FL + 0.99, 52.65, 'white');
  for (const z of [44.95, 48.45, 52.15])
    Q('lit', 'x', X1 - 0.02, z, z + (z > 52 ? 0.85 : 1.4), 3.0, 3.65, -1);
  for (const [x, z] of [
    [27.4, 46.2],
    [29.6, 46.2],
    [27.4, 48.4],
    [29.6, 48.4],
    [29.6, 50.6],
  ]) {
    K.table(x, z, { r: 0.38, h: FL + 0.74, chairs: 0, mat: 'white', legMat: 'steel' });
  }
  for (const x of [27.3, 29.1]) for (const z of [46.6, 48.9, 51.0]) dl(x, z, SC - 0.006);
  dl(32.1, 47, SC - 0.006);
  dl(32.1, 51, SC - 0.006);

  yield;
  // ---------------------------------------------------------------- floor 2: slab round the void, limestone parapets, rails
  for (const a of [
    { x0: X0, z0: Z0, x1: VX0, z1: EZ0 },
    { x0: X0, z0: EZ1, x1: VX0, z1: Z1 },
    { x0: VX0, z0: Z0, x1: X1, z1: VZ0 },
    { x0: VX0, z0: VZ1, x1: X1, z1: Z1 },
    { x0: VX1, z0: VZ0, x1: X1, z1: VZ1 },
  ]) {
    K.slab(a, L2, { thick: ST, mat: 'carpet', soffit: 'soffit', edge: 'stone' });
  }
  const par = (x0, z0, x1, z1) => {
    fx(x0, L2, z0, x1, L2 + 1.0, z1, 'stone');
    fx(x0 - 0.03, L2 + 1.0, z0 - 0.03, x1 + 0.03, L2 + 1.06, z1 + 0.03, 'stone');
    const alongX = x1 - x0 > z1 - z0,
      a = alongX ? x0 : z0,
      b = alongX ? x1 : z1,
      c = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
    const P3 = (s, y) => (alongX ? [s, y, c] : [c, y, s]);
    beam('steel', P3(a + 0.05, L2 + 1.17), P3(b - 0.05, L2 + 1.17), 0.05);
    const n = Math.max(1, Math.round((b - a) / 1.5));
    for (let i = 0; i <= n; i++) {
      const s = a + 0.08 + ((b - a - 0.16) * i) / n;
      beam('steel', P3(s, L2 + 1.06), P3(s, L2 + 1.15), 0.025);
    }
  };
  par(VX0, VZ0 - 0.2, VX1, VZ0);
  par(VX0, VZ1, VX1, VZ1 + 0.2);
  par(VX1, VZ0 - 0.2, VX1 + 0.2, VZ1 + 0.2);
  par(VX0 - 0.2, VZ0 - 0.2, VX0, EZ0 - 0.2);
  par(VX0 - 0.2, EZ1 + 0.2, VX0, VZ1 + 0.2); // alcove ends
  par(X0, EZ0 - 0.2, VX0, EZ0);
  par(X0, EZ1, VX0, EZ1 + 0.2);
  // floor-1 soffit LED slots (photo)
  for (const z of [31.3, 32.4])
    K.fixtureStrip([VX0 + 0.4, z], [X1 - 0.4, z], SL2, { housing: false });
  for (const z of [43.1, 44.2])
    K.fixtureStrip([VX0 + 0.4, z], [HX0 - 0.4, z], SL2, { housing: false });
  for (const x of [22.1, 27.1, 30.1])
    K.fixtureStrip([x, VZ0 + 0.4], [x, VZ1 - 0.4], SL2, { housing: false });
  for (const z of [31.6, 43.9])
    K.fixtureStrip([X0 + 0.6, z], [VSW - 0.3, z], SL2, { housing: false });
  for (const z of [31.6, 43.9])
    K.fixtureStrip([VNE + 0.3, z], [X1 - 0.6, z], SL2, { housing: false });
  // floor-2 soffit downlights (white ceiling beyond the void)
  for (let x = 2; x < OX; x += 3) for (const z of [31.8, 43.7]) dl(x, z, CEIL - 0.006, 0.15);
  for (const z of [34.5, 37.75, 41]) dl(23.1, z, CEIL - 0.006, 0.15);

  yield;
  // ---------------------------------------------------------------- grand stair 1S04: two flights DOWN to a basement landing
  K.stairs({
    x: LX0,
    z: CB,
    dir: [-1, 0],
    width: WZ1 - WZ0 - 0.02,
    y0: BY,
    rise: YM - BY,
    tread: 0.3,
    maxStep: 0.18,
    rails: false,
    mat: 'floor',
    riserMat: 'stone',
    stringerMat: 'stone',
    surface: 'concrete',
  });
  K.stairs({
    x: 17.9,
    z: CB,
    dir: [-1, 0],
    width: WZ1 - WZ0 - 0.02,
    y0: YM,
    rise: FL - YM,
    tread: 0.3,
    maxStep: 0.18,
    rails: false,
    mat: 'floor',
    riserMat: 'stone',
    stringerMat: 'stone',
    surface: 'concrete',
  });
  Q('floor', 'y', YM, 17.9, 19.3, WZ0, WZ1, 1);
  col(17.9, WZ0, 19.3, WZ1, BY, YM, fl);
  Q('floor', 'y', BY, LX0, LX1, LZ0, LZ1, 1);
  col(WX0, LZ0, LX1, LZ1, BY - 0.5, BY, fl);
  // shaft walls (stone below the parapets), the landing's walls, ceiling notch under the semicircle, closed glass doors
  for (const [z, n] of [
    [WZ0, 1],
    [WZ1, -1],
  ]) {
    Q('stone', 'z', z, WX0, WX1, BY, FL, n);
    Q('stone', 'z', z, WX1, LX0, BY, 0.15, n);
  }
  for (const [z, n] of [
    [LZ0, 1],
    [LZ1, -1],
  ])
    Q('paint', 'z', z, LX0, LX1, BY, 0.15, n);
  Q('paint', 'x', LX0, LZ0, WZ0, BY, 0.15, 1);
  Q('paint', 'x', LX0, WZ1, LZ1, BY, 0.15, 1);
  Q('paint', 'x', LX1, LZ0, LZ1, BY, 0.15, -1);
  if (!dry)
    shapeY(
      B('soffit'),
      [
        [WX1, WZ0],
        [LX0, WZ0],
        [LX0, LZ0],
        [LX1, LZ0],
        [LX1, LZ1],
        [LX0, LZ1],
        [LX0, WZ1],
        [WX1, WZ1],
        ...arcPts(WR, Math.PI / 2, -Math.PI / 2).slice(1, -1),
      ],
      [],
      0.15,
      -1,
    );
  Q('dark', 'x', LX1 - 0.02, CB - 0.95, CB + 0.95, BY, BY + 2.4, -1);
  Q('glass', 'x', LX1 - 0.04, CB - 0.95, CB + 0.95, BY, BY + 2.4, -1);
  for (const z of [CB - 0.95, CB, CB + 0.95])
    fx(LX1 - 0.08, BY, z - 0.04, LX1, BY + 2.45, z + 0.04, 'charcoal');
  fx(LX1 - 0.08, BY + 2.4, CB - 0.95, LX1, BY + 2.48, CB + 0.95, 'charcoal');
  dl(23.2, CB, 0.144, 0.16);
  for (const [x0, z0, x1, z1] of [
    [WX0, WZ0 - 0.2, LX0, WZ0],
    [WX0, WZ1, LX0, WZ1 + 0.2],
    [LX0, LZ0 - 0.2, LX1, LZ0],
    [LX0, LZ1, LX1, LZ1 + 0.2],
    [LX1, LZ0, LX1 + 0.2, LZ1],
  ])
    col(x0, z0, x1, z1, BY, 0.15, met);
  // stainless handrails on the shaft walls
  for (const z of [WZ0 + 0.06, WZ1 - 0.06]) {
    beam('steel', [WX0 + 0.1, FL + 0.9, z], [17.9, YM + 0.9, z], 0.045);
    beam('steel', [17.9, YM + 0.9, z], [19.3, YM + 0.9, z], 0.045);
    beam('steel', [19.3, YM + 0.9, z], [LX0, BY + 0.9, z], 0.045);
  }
  // limestone parapet round the well (1.0 high, stainless rail; photo), open at the SW end (the stair head)
  for (const [z0, z1] of [
    [WZ0 - PT, WZ0],
    [WZ1, WZ1 + PT],
  ]) {
    fx(WX0, FL, z0, WX1, FL + 1.0, z1, 'stone');
    fx(WX0 - 0.03, FL + 1.0, z0 - 0.03, WX1, FL + 1.06, z1 + 0.03, 'stone');
    col(WX0, z0, WX1, z1, FL, FL + 1.1, met);
    beam('steel', [WX0 + 0.05, FL + 1.17, (z0 + z1) / 2], [WX1, FL + 1.17, (z0 + z1) / 2], 0.05);
    for (let x = WX0 + 0.08; x < WX1; x += 1.4)
      beam('steel', [x, FL + 1.06, (z0 + z1) / 2], [x, FL + 1.15, (z0 + z1) / 2], 0.025);
  }
  col(WX1, WZ0 - PT, 22.7, WZ1 + PT, FL, FL + 1.1, met);
  if (!dry) {
    const S = B('stone'),
      N = 12,
      ri = arcPts(WR, -Math.PI / 2, Math.PI / 2, N),
      ro = arcPts(WR + PT, -Math.PI / 2, Math.PI / 2, N);
    const rc = arcPts(WR - 0.03, -Math.PI / 2, Math.PI / 2, N),
      rk = arcPts(WR + PT + 0.03, -Math.PI / 2, Math.PI / 2, N),
      rm = arcPts(WR + PT / 2, -Math.PI / 2, Math.PI / 2, N);
    for (let k = 0; k < N; k++) {
      const tm = -Math.PI / 2 + (Math.PI * (k + 0.5)) / N,
        c = Math.cos(tm),
        s = Math.sin(tm);
      const [a, b] = [ri[k], ri[k + 1]],
        [p, q] = [ro[k], ro[k + 1]],
        [u, v] = [rc[k], rc[k + 1]],
        [g, h] = [rk[k], rk[k + 1]];
      qn(
        S,
        [a[0], 0.15, a[1]],
        [b[0], 0.15, b[1]],
        [b[0], FL + 1.0, b[1]],
        [a[0], FL + 1.0, a[1]],
        [-c, 0, -s],
      );
      qn(
        S,
        [p[0], FL, p[1]],
        [q[0], FL, q[1]],
        [q[0], FL + 1.0, q[1]],
        [p[0], FL + 1.0, p[1]],
        [c, 0, s],
      );
      qn(
        S,
        [u[0], FL + 1.06, u[1]],
        [v[0], FL + 1.06, v[1]],
        [h[0], FL + 1.06, h[1]],
        [g[0], FL + 1.06, g[1]],
        [0, 1, 0],
      );
      qn(
        S,
        [u[0], FL + 1.0, u[1]],
        [v[0], FL + 1.0, v[1]],
        [v[0], FL + 1.06, v[1]],
        [u[0], FL + 1.06, u[1]],
        [-c, 0, -s],
      );
      qn(
        S,
        [g[0], FL + 1.0, g[1]],
        [h[0], FL + 1.0, h[1]],
        [h[0], FL + 1.06, h[1]],
        [g[0], FL + 1.06, g[1]],
        [c, 0, s],
      );
      K.beam(
        B('steel'),
        [rm[k][0], FL + 1.17, rm[k][1]],
        [rm[k + 1][0], FL + 1.17, rm[k + 1][1]],
        0.05,
      );
      if (k % 3 === 0)
        K.beam(B('steel'), [rm[k][0], FL + 1.06, rm[k][1]], [rm[k][0], FL + 1.15, rm[k][1]], 0.025);
    }
  }

  yield;
  // ---------------------------------------------------------------- columns (round, limestone) + the hero: three tilted LED rings
  for (const [x, z, y1] of [
    [12.3, 34.0, CEIL],
    [12.3, 41.5, CEIL],
    [23.6, 34.0, CEIL],
    [23.6, 41.5, CEIL],
    [23.6, 45.5, HC],
  ])
    K.column(x, z, { r: 0.45, seg: 16, y0: FL, y1, mat: 'stone', surface: 'concrete' });
  if (!dry) {
    const Rb = B('ring'),
      Ri = B('ringIn'),
      Rt = B('dark'),
      Sc = B('steel');
    for (const [cx, cz, r, y, tx, tz] of [
      [8.0, 36.7, 2.2, 8.6, 0.1, -0.06],
      [10.6, 37.0, 1.8, 8.9, -0.08, 0.09],
      [9.2, 39.0, 2.5, 8.3, 0.05, 0.07],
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
  // ---------------------------------------------------------------- furniture (inferred): lounge 1D02, study 1D01, laptop bar, floor 2
  const ch = (x, z, yaw, k = 'fabric', y = FL, sh = 0.45) => {
    // chair standing on y (back towards local +v; sitter faces -v)
    if (dry) return;
    const S = B(k),
      Lg = B('steel'),
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      P = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    let p = P(0, 0);
    K.box(S, p[0], y + sh, p[1], 0.46, 0.06, 0.44, yaw);
    p = P(0, 0.2);
    K.box(S, p[0], y + sh + 0.3, p[1], 0.46, 0.5, 0.05, yaw);
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      p = P(u * 0.2, v * 0.19);
      K.box(Lg, p[0], y + sh / 2 - 0.02, p[1], 0.025, sh - 0.04, 0.025, yaw);
    }
  };
  const desk = (x, z, w, d, y = FL, k = 'white') => {
    // table w (along x) x d; colliders on floor 1 only
    fx(x - w / 2, y + 0.72, z - d / 2, x + w / 2, y + 0.76, z + d / 2, k);
    for (const s of [-1, 1])
      fx(
        x + s * (w / 2 - 0.05) - 0.025,
        y,
        z - d / 2 + 0.05,
        x + s * (w / 2 - 0.05) + 0.025,
        y + 0.72,
        z + d / 2 - 0.05,
        'steel',
      );
    if (y === FL)
      col(x - w / 2, z - d / 2, x + w / 2, z + d / 2, FL, FL + 0.76, { surface: 'wood' });
  };
  const sofa = (x, z, len, alongX, back, k = 'seatBlue') => {
    // back = side (+-1) of the backrest
    const [sx, sz] = alongX ? [len, 0.85] : [0.85, len];
    fx(x - sx / 2, FL, z - sz / 2, x + sx / 2, FL + 0.44, z + sz / 2, k);
    if (alongX)
      fx(
        x - sx / 2,
        FL + 0.44,
        z + back * 0.34 - 0.09,
        x + sx / 2,
        FL + 0.9,
        z + back * 0.34 + 0.09,
        k,
      );
    else
      fx(
        x + back * 0.34 - 0.09,
        FL + 0.44,
        z - sz / 2,
        x + back * 0.34 + 0.09,
        FL + 0.9,
        z + sz / 2,
        k,
      );
    col(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, FL, FL + 0.85, { surface: 'wood' });
  };
  // 1D02 lounge round a low table, round cafe tables (the centre line to the stair head stays clear)
  sofa(7.3, 33.9, 2.4, true, -1);
  sofa(5.4, 35.4, 1.8, false, -1, 'fabric');
  sofa(9.2, 35.4, 1.8, false, 1, 'fabric');
  fx(6.7, FL, 34.9, 7.9, FL + 0.42, 35.9, 'wood');
  for (const [x, z] of [
    [6.0, 40.4],
    [9.0, 40.4],
    [6.6, 42.5],
  ]) {
    K.table(x, z, { r: 0.45, h: FL + 0.74, chairs: 0, mat: 'white', legMat: 'steel' });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + x * 0.7;
      ch(x + Math.sin(a) * 0.8, z + Math.cos(a) * 0.8, a);
    }
  }
  // 1D01 study tables
  for (const x of [25.6, 28.8])
    for (const z of [33.3, 35.9, 39.6, 42.2]) {
      desk(x, z, 1.8, 0.8);
      for (const u of [-0.45, 0.45]) {
        ch(x + u, z - 0.72, 0, 'seatBlue');
        ch(x + u, z + 0.72, Math.PI, 'seatBlue');
      }
    }
  // laptop bar under the lab sidelights
  K.counter([20.6, 31.35], [13.4, 31.35], {
    h: FL + 1.05,
    depth: 0.55,
    mat: 'wood',
    topMat: 'white',
    kickMat: 'dark',
  });
  for (let x = 14; x < 20.4; x += 0.9) ch(x, 31.85, 0, 'dark', FL, 0.75);
  // floor 2 (seen from below): 2D02 tables, alcove chairs
  for (const z of [34.4, 37.75, 41.1]) {
    desk(23.1, z, 1.6, 0.8, L2);
    ch(22.5, z - 0.7, 0, 'fabric', L2);
    ch(23.7, z + 0.7, Math.PI, 'fabric', L2);
  }
  for (const z of [31.6, 43.9]) {
    desk(2.4, z, 1.4, 0.7, L2);
    ch(1.9, z + (z < CB ? 0.65 : -0.65), z < CB ? Math.PI : 0, 'seatBlue', L2);
  }

  yield;
  // ---------------------------------------------------------------- downlights (black ceiling), lights (8), pools
  for (let x = VX0 + 1.2; x < VX1; x += 2.4)
    for (let z = VZ0 + 1.0; z < VZ1; z += 2.4) dl(x, z, CEIL - 0.006, 0.16);
  for (const z of [35.2, 38.2, 40.6]) dl(2.4, z, CEIL - 0.006, 0.16);
  const lt = (x, y, z, i, d) =>
    K.light(x, y, z, { intensity: i, distance: d, color: 0xfff2e2, decay: 1.6 });
  lt(9.3, 7.4, CB, 26, 18); // the rings
  lt(16.5, 7, CB, 14, 14); // void
  lt(16.4, 4.0, 43.0, 12, 9); // name wall
  lt(27, 4.6, CB, 12, 11); // 1D01, NE vestibules
  lt(29, 3.2, 49, 10, 9); // cafe
  lt(3, 4, CB, 10, 10); // SW vestibules + centre bay
  lt(20.5, -1.0, CB, 8, 8); // stair well + basement landing
  lt(23, 9, CB, 10, 10); // floor 2 (2D02)
  for (const [x, z, r, i] of [
    [9.3, CB, 4.5, 0.2],
    [2.4, CB, 2.6, 0.16],
    [16.4, 43.4, 3, 0.18],
    [27.2, CB, 4, 0.16],
    [28.5, 48.6, 3.2, 0.2],
    [23.0, 48.5, 2.2, 0.16],
    [17, 31.6, 3, 0.16],
    [32.9, CB, 2.2, 0.14],
  ])
    K.lightPool(x, z, r, { y: FL + 0.012, intensity: i });
  K.lightPool(23.2, CB, 1.6, { y: BY + 0.012, intensity: 0.2 });
  K.lightPool(23.1, CB, 2.6, { y: L2 + 0.012, intensity: 0.14 });

  yield;
  // ---------------------------------------------------------------- camera containment, nav
  const XS = [0.2, 4.1, 9.2, 14.3, 20.5, 25.7, 31.3, X1],
    ZS = [Z0, VZ0, EZ0, CB, EZ1, VZ1, Z1];
  for (let i = 0; i + 1 < XS.length; i++)
    for (let j = 0; j + 1 < ZS.length; j++)
      K.interior({ x0: XS[i], z0: ZS[j], x1: XS[i + 1], z1: ZS[j + 1] }, 0, CEIL);
  K.interior({ x0: HX0, z0: Z1, x1: HX1, z1: HZ }, 0, HC);
  K.interior({ x0: HX1, z0: Z1, x1: X1, z1: HZ }, 0, SC);
  K.interior({ x0: WX0, z0: LZ0, x1: LX1, z1: LZ1 }, BY, FL);
  if (dry) {
    const nav = (ax, az, bx, bz, w) => {
      const a = K.toW(ax, az),
        b = K.toW(bx, bz);
      K.navOpen.push([a[0], a[1], b[0], b[1], w]);
    };
    for (const [a, b] of SDOORS) {
      const z = (a + b) / 2;
      nav(-2.5, z, 6, z, 2);
      nav(A1 + 2.5, z, 28, z, 2);
    }
    nav(4.5, CB, 13.5, CB, 3);
    nav(12, 32.2, 12, 43.4, 2);
    nav(13, 43.6, 30, 43.6, 2);
    nav(13, 32.2, 30, 32.2, 2);
    nav(22, 32.5, 22, 43.5, 2);
    nav(24.5, 43.5, 24.5, 52.6, 1.8);
    nav(24.5, 51.4, 28.5, 51.4, 1.4);
    nav(28.4, 45.6, 28.4, 51.4, 2);
    nav(13.6, CB, 24.2, CB, 1.8); // down the stair to the landing
  }
}
