// Lawson Computer Science Building: enterable ground floor (entry, cafe, lobby, CS Commons) + the second-floor lobby and
// west gallery (team alt/academic-eng). Laid out on Purdue's FMS floor plans LWSN floors 1-2 (docs/alt/academic-eng/interiors.md).
// Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy). lawsonInterior(ctx) runs plan() once on a
// DRY interior kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on a
// MESH-ONLY kit with the real materials the first time the camera comes near. plan() is deterministic (seeded rng).
// Frame: kit origin [0, 0], yaw 0 (local x/z = world x/z), baseY 0.95 = the raised ground floor (Y.pl in lawson.js).
// Plan -> world: floor 1 X = -226.46 - py, Z = -13.79 - px; floor 2 X = -229.64 - py (plan metres, FMS SF-fitted scale).
// Spaces (plan room numbers; reference/hifi-v2/interiors/lawson/lobby-notes.md, reference/alt/lawson/interior/):
//  - entry behind the silver storefront (two pairs of glass doors on the chamfer; the real 1H04 glass vestibule is the gap);
//  - 1114 cafe behind its quarter-round wall (glass at the N end, door from the entry), counter, cooler, menu boards;
//  - 1H01 lobby under the 2nd floor: the 1122/1124 restroom block behind the curved maple wall (closed doors), office 1123's
//    glass front, the maple U stair 1S02/2S02 with its half-round landing rising to 2H01;
//  - 1130 the CS Commons: double height (8.35 m), brushed stainless columns on the gallery line, wavy dropped soffit with a
//    blue backlit cove, pebble carpet set in terrazzo, blue tub chairs, orange cafe chairs along the curtain wall;
//  - floor 2: lobby 2H01 over the lobby and the west gallery (maple fascia, glass guard) in front of 2133's lab glass.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, Shape, ShapeGeometry, Vector2 } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';

const BY = 0.95, F1 = 4.1, SOF = 3.75, L2C = 7.1, CEIL = 8.35, DROP = 7.85, GRD = -BY; // local heights (GRD = module ground 0)
// exterior heights in this frame (lawson.js: pavilion roof 5.6, S parapet 16.1, curtain-wall head 16.8)
const PAV = 5.6 - BY, TS = 16.1 - BY, TCW = 16.8 - BY;
// plan lines (world x / z): W wall, E wall, commons N wall, lobby S edge, 2H01 S wall, stair S edge, restroom block W / N,
// gallery edge (column line), 2nd-floor lab glass
const XW = -251.0, XE = -233.8, ZN = -56.4, ZL = -25.6, Z2 = -25.9, ZST = -34.7, XR = -242.4, ZR = -38.3, XG = -247.3, XL = -250.3;
const CAFE_C = [-249.75, -19.0], CAFE_R = 5.6, CAFE_X = -244.15; // 1114: quarter-round NE corner, straight E wall
const RR_C = [-236.7, -31.27], RR_R = 5.67; // 1122/1124 block: quarter-round SW corner
// S-curve of the dropped cove soffit over the commons (the soffit is on its N side)
const CX0 = XG, CX1 = XE;
const curveZ = (x) => -45.6 + 2.6 * Math.sin((2 * Math.PI * (x - CX0)) / 13.5);
const CARPET = [[-244.6, -41.4], [-236.6, -41.4], [-236.6, -50.2], [-241.2, -50.2], [-241.2, -55.4], [-246.6, -55.4], [-246.6, -44.0], [-244.6, -44.0]];

// ---------------------------------------------------------------- materials (build only: no textures load before)
function pebbleTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(1950);
    g.fillStyle = '#676b62'; g.fillRect(0, 0, w, h);
    const cols = ['#7a7e73', '#5a5e57', '#83877c', '#4f534d', '#6f7468', '#8b8f86'];
    for (let i = 0; i < 520; i++) {
      const x = R() * w, y = R() * h, rx = 6 + R() * 16, ry = rx * (0.55 + R() * 0.4), a = R() * Math.PI;
      g.fillStyle = cols[(R() * cols.length) | 0];
      for (const [dx, dy] of [[0, 0], [-w, 0], [w, 0], [0, -h], [0, h]]) { g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, a, 0, Math.PI * 2); g.fill(); }
    }
    g.globalAlpha = 0.08; for (let y = 0; y < h; y += 3) { g.fillStyle = y % 6 ? '#000' : '#fff'; g.fillRect(0, y, w, 1); } g.globalAlpha = 1;
  });
}
function materials() {
  const rep = (t, k) => { t.repeat.set(k, k); return t; };
  // 2' x 2' lay-in acoustic tile ceiling (the commons photo): 2 x 2 tiles per canvas, uv in metres
  const tiles = canvasTex(256, 256, (g, w, h) => {
    const R = rng(61);
    g.fillStyle = '#f2f1ec'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.25)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
    g.fillStyle = '#dad9d4'; for (const p of [0, w / 2]) { g.fillRect(p, 0, 2, h); g.fillRect(0, p, w, 2); }
  });
  // small emissive floor on the big white planes stands in for bounce light (the room has 8 real lights only)
  const ceil = std({ map: rep(tiles, 1 / 1.22), color: 0xffffff, roughness: 0.95, emissive: 0x75746f }); // bright white lay-in tile (the photo)
  const stainless = std({ color: 0xd2d6da, roughness: 0.3, metalness: 0.85, envMapIntensity: 1.3 });
  const maple = std({ map: rep(tex('hotspots/academic-eng/maple.jpg'), 1.15), color: 0xf6e8d2, roughness: 0.45 }); // ~0.87 m per tile: fine grain at panel scale
  return {
    floor: std({ map: rep(tex('hotspots/academic-eng/terrazzo.jpg'), 0.4), color: 0xdcd8d0, roughness: 0.3, envMapIntensity: 0.8 }),
    carpet: std({ map: rep(pebbleTex(), 0.33), roughness: 0.97 }),
    galc: std({ map: rep(tex('hotspots/academic-eng/carpet-blue.jpg'), 0.5), color: 0xc4ccd6, roughness: 0.95, emissive: 0x15181c }),
    wall: std({ color: 0xecebe6, roughness: 0.9, emissive: 0x2a2926 }),
    ceiling: ceil,
    plaster: std({ color: 0xf3f2ee, roughness: 0.95, emissive: 0x3a3936 }),
    trim: std({ color: 0xdcdad4, roughness: 0.7 }),
    white: std({ color: 0xf4f4f1, roughness: 0.55 }),
    wood: maple, steel: stainless, metal: stainless,
    dark: std({ color: 0x2c2e33, roughness: 0.65 }),
    fabric: std({ color: 0x4d6c93, roughness: 0.95 }),
    orange: std({ color: 0xe2762a, roughness: 0.55 }),
    cork: std({ color: 0xb08d60, roughness: 0.95 }),
    paper: std({ color: 0xe9e6dc, roughness: 0.9 }),
    labg: std({ color: 0x2a3640, roughness: 0.08, metalness: 0.45, emissive: 0x1a232c, envMapIntensity: 1.2 }),
    light: new MeshStandardMaterial({ name: 'lawson_downlight', color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 3.2, roughness: 0.4 }),
    cove: new MeshStandardMaterial({ name: 'lawson_cove', color: 0x6ab8ff, emissive: 0x3d9bff, emissiveIntensity: 4.5, roughness: 0.5, side: DoubleSide }),
    gguard: clearArchGlassMaterial({ name: 'lawson_guard_glass', tint: 0x9cb6b4, minAlpha: 0.22, maxAlpha: 0.7 }),
    glass: clearArchGlassMaterial({ name: 'lawson_clear_glass' }),
    cwglass: clearArchGlassMaterial({ name: 'lawson_cw_glass', tint: 0x5f6c74, minAlpha: 0.2, maxAlpha: 0.85 }),
  };
}
let WASH = null; // additive blue cove wash (vertex colours, unlit)
const washMaterial = () => {
  if (!WASH) WASH = new MeshBasicMaterial({ name: 'lawson_cove_wash', vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return WASH;
};

// ---------------------------------------------------------------- geometry helpers
/** flat polygon (with holes) at local y into bucket B, facing up (or down), uv = metres */
function fillShape(B, ring, holes, y, down = false) {
  const sh = new Shape(ring.map(([x, z]) => new Vector2(x, -z)));
  for (const h of holes || []) sh.holes.push(new Path(h.map(([x, z]) => new Vector2(x, -z))));
  const g = new ShapeGeometry(sh), p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(ix[i + k]), y, -p.getY(ix[i + k])]);
    const e1 = [v[1][0] - v[0][0], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][2] - v[0][2]], up = e1[1] * e2[0] - e1[0] * e2[1] > 0;
    const [a, b, c] = up !== down ? v : [v[0], v[2], v[1]];
    B.tri(a, b, c, [a[0], a[2]], [b[0], b[2]], [c[0], c[2]]);
  }
  g.dispose();
}
/** vertical quad a->b ([x,z]) from y0 to y1, uv metres */
const vq = (B, a, b, y0, y1) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[0, y0], [L, y0], [L, y1], [0, y1]]); };
/** vertical strip along a polyline */
const vstrip = (B, pts, y0, y1) => { let s = 0; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[s, y0], [s + L, y0], [s + L, y1], [s, y1]]); s += L; } };
/** low-poly vertical cylinder (sides + optional top cap) */
function cyl(B, x, z, r, y0, y1, seg = 12, cap = true) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const p0 = [x + Math.sin(a0) * r, z + Math.cos(a0) * r], p1 = [x + Math.sin(a1) * r, z + Math.cos(a1) * r];
    B.q([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], 1, 1, [[a0 * r, y0], [a1 * r, y0], [a1 * r, y1], [a0 * r, y1]]);
    if (cap) B.tri([x, y1, z], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [x, z], [p1[0], p1[1]], [p0[0], p0[1]]);
  }
}
/** arc wall (tub chair back): centre x,z, radii r0..r1, angles a0..a1 (0 = +z), y0..y1 */
function arcWall(B, x, z, r0, r1, a0, a1, y0, y1, seg = 8) {
  const P = (r, a) => [x + Math.sin(a) * r, z + Math.cos(a) * r];
  for (let i = 0; i < seg; i++) {
    const t0 = a0 + ((a1 - a0) * i) / seg, t1 = a0 + ((a1 - a0) * (i + 1)) / seg;
    const o0 = P(r1, t0), o1 = P(r1, t1), i0 = P(r0, t0), i1 = P(r0, t1);
    vq(B, o0, o1, y0, y1); vq(B, i1, i0, y0, y1);
    B.q([o0[0], y1, o0[1]], [o1[0], y1, o1[1]], [i1[0], y1, i1[1]], [i0[0], y1, i0[1]]);
  }
}
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const arc = (c, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; });
/** offset point p by d along the outward normal of circle c */
const radial = (c, p, d) => { const dx = p[0] - c[0], dz = p[1] - c[1], l = Math.hypot(dx, dz); return [p[0] + (dx / l) * d, p[1] + (dz / l) * d]; };

/**
 * @param ctx { Lp(t, d): chamfer frame point, L: chamfer length, s0, s1: storefront ends, xs: storefront mullions (s), CW: {c, r, a} }
 * @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior }
 */
export function lawsonInterior(ctx) {
  const o = { baseY: BY, origin: [0, 0], yaw: 0, name: 'lawson_interior', surface: 'concrete' };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, true, ctx)); // world: unsliced (colliders now)
  const res = D.finish();
  let M = null, building = null;
  const interior = {
    anchor: [-242, -38], radius: 120, show: 40,
    entrances: [[...ctx.Lp(-1.35, -0.6), BY + 1.2], [...ctx.Lp(1.35, -0.6), BY + 1.2], [-232.2, -47.2, BY + 4]],
    // world: materials paint in a warm slice while the camera approaches (hotspots.js warmList), the plan runs in ~4 ms
    // slices (kit runPlan); a second build() call shares the first
    warm: [() => { M ??= materials(); }],
    build: () => (building ??= (async () => {
      M ??= materials();
      const K = createInterior({ ...o, meshOnly: true, materials: M });
      await runPlan(plan(K, false, ctx), 4);
      const { tris } = K.finish();
      K.group.userData.tris = tris;
      K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // no sun shadow inside (collider-only shell) // the shell shades it; interior meshes in the sun cascades only cost draws outside
      interior.built = K.group;
      return { group: K.group };
    })()),
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior };
}

function* plan(K, dry, ctx) { // world: generator (kit runPlan), a step per section
  const { Lp, L, s0, s1, xs, CW } = ctx;
  const B = (k) => K.buf(k);
  const R = rng(224);
  const Lc = (s, d) => Lp(s - L / 2, d); // storefront frame: s along the chamfer, d outward
  const sAtZ = (z, d) => { const a = Lc(0, d), b = Lc(1, d); return (z - a[1]) / (b[1] - a[1]); };
  const sAtX = (x, d) => { const a = Lc(0, d), b = Lc(1, d); return (x - a[0]) / (b[0] - a[0]); };
  const box = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, op);
  /** thin collider along a polyline (half-width hw) */
  const lineColl = (pts, y0, y1, hw = 0.08, op = {}) => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = (-dz / l) * hw, nz = (dx / l) * hw; K.collide([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y0, y1, op); } };
  const DI = -0.8, DG = -0.57; // chamfer inner wall face, storefront glass plane
  const sQ1 = sAtZ(-14.35, DI), sQ2 = sAtX(-232.75, DI), Q1 = Lc(sQ1, DI), Q2 = Lc(sQ2, DI);
  const Q1f = Lc(sAtZ(-14.35, -0.62), -0.62), Q2f = Lc(sAtX(-232.75, -0.62), -0.62);
  const cwIn = arc(CW.c, CW.r - 0.1, CW.a, -CW.a, 18).filter(([, z]) => z >= ZN - 0.05);
  const cwA = arc(CW.c, CW.r - 0.1, CW.a, Math.asin((ZN - CW.c[1]) / (CW.r - 0.1)), 16); // to the commons N wall
  // curved walls: cafe (N end -> E end) and restroom block (W end -> S end)
  const cafeArc = arc(CAFE_C, CAFE_R, -Math.PI / 2, 0, 10); // (-249.75, -24.6) -> (-244.15, -19.0)
  // arc() runs from +x toward +z; the restroom corner is the quarter facing -x / +z (W and S): angles PI -> PI/2
  const rr = arc(RR_C, RR_R, Math.PI, Math.PI / 2, 10); // (-242.37, -31.27) -> (-236.7, -25.6)
  const RB = [[XR, ZR], ...rr.map(([x, z]) => [Math.max(x, XR), z]), [-233.6, ZL], [-233.6, ZR]]; // block outline (closed rooms)

  // ---------------------------------------------------------------- ground floor (terrazzo + pebble carpet), colliders
  const FLOOR = [[XW, -15.4], [-244.4, -15.4], [-244.4, -14.35], Q1f, Q2f, [-232.75, -25.55], [XE, -25.55], [XE, -37.7], ...cwA.slice(1), [XW, ZN]];
  if (!dry) { fillShape(B('floor'), FLOOR, [CARPET], 0); fillShape(B('carpet'), CARPET, [], 0.004); }
  const fl = { noNav: true, surface: 'concrete' };
  box(XW, -26, -244.4, -15.4, GRD, 0, fl);
  K.collide([[-244.4, -26], [-244.4, -14.35], Lc(sAtZ(-14.35, -0.62), -0.62), Lc(sAtX(-232.55, -0.62), -0.62), [-232.55, -26]], GRD, 0, fl);
  box(XW, ZN, XE, -26, GRD, 0, fl);
  K.collide([[XE, ZN], [XE, -37.7], ...cwA], GRD, 0, fl);

  yield;
  // ---------------------------------------------------------------- perimeter walls (faces + colliders)
  const W = { surface: 'concrete', noProxy: true };
  const WP = { surface: 'concrete' }; // perimeter walls: up to the exterior heights, in the far proxy
  // S wall (cafe + entry: maple), notch, pavilion S
  if (!dry) {
    vq(B('wood'), [XW, -15.4], [-244.4, -15.4], 0, SOF); vq(B('wood'), [-244.4, -15.4], [-244.4, -14.35], 0, SOF);
    vq(B('wood'), [-244.4, -14.35], Q1, 0, SOF);
  }
  box(-251.3, -15.4, -244.4, -15.0, GRD, TS, WP); box(-244.8, -15.4, -244.4, -13.9, GRD, PAV, WP); box(-244.8, -14.35, -239.1, -13.9, GRD, PAV, WP);
  // chamfer: inner face with the storefront opening, jambs, head; piers + fixed glass colliders (door spans open)
  if (!dry) {
    const Wl = B('wall');
    vstrip(Wl, [Q1, Lc(s0, DI)], 0, SOF); vstrip(Wl, [Lc(s1, DI), Q2], 0, SOF); vstrip(Wl, [Lc(s0, DI), Lc(s1, DI)], 2.95, SOF);
    for (const s of [s0, s1]) vq(Wl, Lc(s, DI), Lc(s, -0.6), 0, 2.95);
    const h0 = Lc(s0, DI), h1 = Lc(s1, DI), h2 = Lc(s1, -0.6), h3 = Lc(s0, -0.6);
    Wl.q([h0[0], 2.95, h0[1]], [h1[0], 2.95, h1[1]], [h2[0], 2.95, h2[1]], [h3[0], 2.95, h3[1]]);
    // storefront glass (clear), transoms over the doors, the two pairs of glass doors standing open
    const G = B('glass');
    for (const [a, b] of [[s0, xs[1]], [xs[2], xs[3]], [xs[4], s1]]) vq(G, Lc(a, DG), Lc(b, DG), 0, 2.95);
    for (const [a, b] of [[xs[1], xs[2]], [xs[3], xs[4]]]) vq(G, Lc(a, DG), Lc(b, DG), 2.3, 2.95);
  }
  for (const [a, b] of [[xs[1], xs[2]], [xs[3], xs[4]]]) {
    K.doubleGlassDoors(Lc(a + 0.03, DG), Lc(b - 0.03, DG), { y0: 0, y1: 2.3, thick: 0.1, frameMat: 'steel' });
    const c = (a + b) / 2; if (dry) K.navOpen.push([...Lc(c, 3.2), ...Lc(c, -3.5), 1.6]);
  }
  K.collide([Lc(sQ1 - 0.15, DI), Lc(s0, DI), Lc(s0, 0.1), Lc(sQ1 - 0.15, 0.1)], GRD, PAV, WP);
  K.collide([Lc(s1, DI), Lc(sQ2 + 0.15, DI), Lc(sQ2 + 0.15, 0.1), Lc(s1, 0.1)], GRD, PAV, WP);
  for (const [a, b] of [[s0, xs[1]], [xs[2], xs[3]], [xs[4], s1]]) K.collide([Lc(a, -0.66), Lc(b, -0.66), Lc(b, -0.5), Lc(a, -0.5)], GRD, 2.95, W);
  for (const [a, b] of [[xs[1], xs[2]], [xs[3], xs[4]]]) K.collide([Lc(a, -0.66), Lc(b, -0.66), Lc(b, -0.5), Lc(a, -0.5)], 2.3, 2.95, W); // transoms
  // E side of the entry: pavilion E face + its N return (the restroom block's S face carries on W)
  if (!dry) { const Wl = B('wall'); vq(Wl, Q2, [-232.75, -25.55], 0, SOF); vq(Wl, [-232.75, -25.55], [XE, -25.55], 0, SOF); }
  box(-232.75, -26.0, -232.3, -22.3, GRD, PAV, WP); box(XE, -26.0, -232.3, -25.55, GRD, PAV, WP);
  // W wall (cafe, lobby, under the gallery), ground to the 2nd-floor slab; the lab glass wall stands on the slab above
  if (!dry) { vq(B('wall'), [XW, -15.4], [XW, ZN], 0, SOF); }
  box(-251.3, ZN, XW, -15.4, GRD, SOF, W);
  // commons N wall (meeting room 1142 behind), full height; P1 in lawson.js is solid N of it
  if (!dry) vq(B('wall'), [XW, ZN], cwA[cwA.length - 1], 0, CEIL);
  // curtain wall: tinted clear glass inside the exterior one (whose dark skin lawson.js masks while the camera is inside)
  if (!dry) vstrip(B('cwglass'), cwIn, 0, CEIL);
  { const a = arc(CW.c, CW.r - 0.35, CW.a, -CW.a, 10), b = arc(CW.c, CW.r + 0.05, CW.a, -CW.a, 10);
    for (let i = 0; i < 10; i++) K.collide([a[i], a[i + 1], b[i + 1], b[i]], GRD, TCW, WP); }

  yield;
  // ---------------------------------------------------------------- 1114 cafe: quarter-round wall (glass N end), E wall + door
  const cafeGlass = cafeArc.slice(0, 4), cafeWall = cafeArc.slice(3);
  if (!dry) {
    vq(B('wood'), [XW, -24.6], cafeArc[0], 0, SOF);
    vstrip(B('glass'), cafeGlass, 0, 2.7); vstrip(B('wood'), cafeGlass, 2.7, SOF);
    for (const p of cafeGlass) K.beam(B('steel'), [p[0], 0, p[1]], [p[0], 2.7, p[1]], 0.05);
    vstrip(B('wood'), cafeWall, 0, SOF); vstrip(B('wood'), cafeWall.map((p) => radial(CAFE_C, p, -0.15)), 0, SOF);
    vq(B('wood'), [CAFE_X, -19.0], [CAFE_X, -18.25], 0, SOF); vq(B('wood'), [CAFE_X, -16.6], [CAFE_X, -15.4], 0, SOF);
    vq(B('wood'), [CAFE_X, -18.25], [CAFE_X, -16.6], 2.3, SOF); vq(B('dark'), [CAFE_X + 0.01, -18.3], [CAFE_X + 0.01, -16.55], 2.3, 2.38);
  }
  box(XW, -24.7, cafeArc[0][0], -24.5, 0, SOF, W);
  lineColl(cafeArc, 0, SOF, 0.08, W);
  box(CAFE_X - 0.15, -19.0, CAFE_X + 0.05, -18.25, 0, SOF, W); box(CAFE_X - 0.15, -16.6, CAFE_X + 0.05, -15.4, 0, SOF, W);
  box(CAFE_X - 0.15, -18.25, CAFE_X + 0.05, -16.6, 2.3, SOF, { ...W, noNav: true });
  if (dry) K.navOpen.push([CAFE_X - 1.4, -17.4, CAFE_X + 1.4, -17.4, 1.4]);
  K.counter([-249.6, -23.4], [-249.6, -16.4], { h: 1.05, depth: 0.7, mat: 'wood', topMat: 'white', kickMat: 'dark' });
  if (!dry) {
    const x = XW + 0.015, Dk = B('dark'), Lg = B('labg'), Pp = B('paper');
    for (const [za, zb] of [[-16.2, -18.4], [-18.8, -21.0], [-21.4, -23.6]]) { vq(Dk, [x, za], [x, zb], 1.9, 2.9); vq(Pp, [x + 0.01, za - 0.15], [x + 0.01, zb + 0.15], 2.55, 2.75); }
    K.box(Lg, -250.55, 1.0, -24.0, 0.8, 2.0, 0.9); // drinks cooler
  }
  box(-250.95, -24.45, -250.15, -23.55, 0, 2.0, { surface: 'metal', noNav: true });
  for (const [x, z] of [[-246.9, -21.9], [-246.6, -17.6]]) K.table(x, z, { r: 0.4, h: 0.74, chairs: 2, mat: 'white', chairMat: 'orange', legMat: 'steel', seg: 14, yaw: 1.2 });

  yield;
  // ---------------------------------------------------------------- 1122/1124 restroom block (closed): curved maple wall + doors
  if (!dry) {
    const Wd = B('wood'), Wl = B('wall'), Dk = B('dark'), Fb = B('fabric');
    vq(Wl, [XE, ZL], rr[rr.length - 1], 0, SOF); // S face (1118)
    vstrip(Wd, rr.slice().reverse(), 0, SOF);
    vq(Wl, [XR, rr[0][1]], [XR, ZST], 0, SOF); vq(Wl, [XR, ZST], [XR, ZR], 0, CEIL); // W face: lobby, then the stair void
    vq(Wl, [XR, ZR], [-233.45, ZR], 0, CEIL); // N face onto the commons (full height), to the curtain wall
    // closed doors: maple leaves in dark frames, restroom signs (blue plates)
    const door = (a, b) => { vq(Dk, a, b, 0, 2.3); const ax = a[0] + (b[0] - a[0]) * 0.04, az = a[1] + (b[1] - a[1]) * 0.04, bx = b[0] - (b[0] - a[0]) * 0.04, bz = b[1] - (b[1] - a[1]) * 0.04; vq(Wd, [ax, az], [bx, bz], 0, 2.22); };
    const xo = XR - 0.02;
    door([xo, -32.5], [xo, -33.5]); door([xo, -36.3], [xo, -37.3]);
    for (const z of [-33.95, -35.85]) vq(Fb, [xo - 0.005, z + 0.15], [xo - 0.005, z - 0.15], 1.45, 1.75);
    door(radial(RR_C, rr[4], 0.03), radial(RR_C, rr[6], 0.03)); // 1120
    door([-235.05, ZL + 0.02], [-235.95, ZL + 0.02]); // 1118
  }
  K.collide(RB, GRD, SOF, { surface: 'concrete', noProxy: true });

  yield;
  // ---------------------------------------------------------------- ceilings: entry + cafe soffit, 2nd-floor slab, commons
  const LOBBY_SOF = [[XW, -15.4], [-244.4, -15.4], [-244.4, -14.35], Q1, Q2, [-232.75, -25.55], [rr[rr.length - 1][0], -25.55], ...rr.slice().reverse().slice(1), [XR, ZL], [XW, ZL]];
  if (!dry) fillShape(B('ceiling'), LOBBY_SOF, [], SOF, true);
  const slabO = { thick: F1 - SOF, mat: 'galc', soffit: 'ceiling', edge: 'wood', surface: 'concrete' };
  K.slab({ x0: XW, z0: ZST, x1: XR, z1: ZL }, F1, slabO); // 2H01 over the lobby
  K.slab({ x0: XW, z0: ZN, x1: XG, z1: ZST }, F1, slabO); // the W gallery over the commons' W aisle
  const CEILP = [[XL, ZST], [XR, ZST], [XR, ZR], ...arc(CW.c, CW.r - 0.06, Math.asin((ZR - CW.c[1]) / (CW.r - 0.06)), Math.asin((ZN - CW.c[1]) / (CW.r - 0.06)), 16), [XL, ZN]];
  const curve = []; for (let i = 0; i <= 24; i++) { const x = CX0 + ((-234 - CX0) * i) / 24; curve.push([x, curveZ(x)]); } curve.push([CX1, curveZ(-234)]);
  const DROPP = [...curve, [CX1, ZN + 0.05], [CX0, ZN + 0.05]];
  if (!dry) {
    fillShape(B('ceiling'), CEILP, [], CEIL, true);
    fillShape(B('ceiling'), DROPP, [], DROP, true);
    vstrip(B('white'), curve, DROP + 0.1, CEIL); vstrip(B('cove'), curve, DROP, DROP + 0.1);
    vq(B('white'), [CX0, curveZ(CX0)], [CX0, ZN + 0.05], DROP, CEIL);
    // 2H01 ceiling and the white fascia from it up to the commons ceiling along the stair void
    fillShape(B('ceiling'), [[XL, Z2], [XR, Z2], [XR, ZST], [XL, ZST]], [], L2C, true);
    vq(B('white'), [XL, ZST], [XR, ZST], L2C, CEIL);
    // blue wash on the upper ceiling S of the curve: additive vertex-colour gradient, one draw
    const P = [], C = [], blue = [0.3, 0.62, 1.0];
    for (let i = 0; i + 1 < curve.length; i++) {
      const a = curve[i], b = curve[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), n = [-dz / l, dx / l]; // +z side
      const sgn = n[1] > 0 ? 1 : -1, nx = n[0] * sgn, nz = n[1] * sgn, w = 2.2, y = CEIL - 0.01, yf = DROP + 0.1;
      // straight +z offset: the sine's radius of curvature (~1.5 m) is below w, so normal offsets would cross into fans
      const a2 = [a[0], a[1] + w], b2 = [b[0], b[1] + w];
      P.push(a[0], y, a[1], b[0], y, b[1], b2[0], y, b2[1], a[0], y, a[1], b2[0], y, b2[1], a2[0], y, a2[1]);
      C.push(...blue, ...blue, 0, 0, 0, ...blue, 0, 0, 0, 0, 0, 0);
      // fascia face glow fading downwards (just proud of the fascia, S side)
      const ao = [a[0] + nx * 0.01, a[1] + nz * 0.01], bo = [b[0] + nx * 0.01, b[1] + nz * 0.01];
      P.push(ao[0], CEIL, ao[1], bo[0], CEIL, bo[1], bo[0], yf, bo[1], ao[0], CEIL, ao[1], bo[0], yf, bo[1], ao[0], yf, ao[1]);
      const hb = blue.map((v) => v * 0.8);
      C.push(...hb, ...hb, 0, 0, 0, ...hb, 0, 0, 0, 0, 0, 0);
      // the glowing lip: emissive strip on the soffit underside along the edge (N side of the curve)
      const as = [a[0] - nx * 0.16, a[1] - nz * 0.16], bs = [b[0] - nx * 0.16, b[1] - nz * 0.16], yl = DROP - 0.004;
      B('cove').q([a[0], yl, a[1]], [b[0], yl, b[1]], [bs[0], yl, bs[1]], [as[0], yl, as[1]]);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.computeBoundingSphere();
    const m = new Mesh(g, washMaterial()); m.name = 'lawson_cove_wash'; m.renderOrder = 1; m.castShadow = m.receiveShadow = false; K.group.add(m);
    // recessed downlights (emissive discs) on the ceilings and soffits
    const Lt = B('light'), disc = (x, z, y, r = 0.13) => { for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; Lt.tri([x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, 0], [0, 0], [0, 0]); } };
    for (let x = -246.6; x < -234.3; x += 1.7) for (let z = -35.4; z > -56; z -= 1.7) { // dense recessed cans (the photo)
      if (x > XR && z > ZR) continue;
      const cz = curveZ(Math.min(Math.max(x, CX0), -234)), north = z < cz - 0.4, south = z > cz + 0.6;
      if (north) disc(x, z, DROP - 0.006, 0.15); else if (south) disc(x, z, CEIL - 0.006, 0.15);
    }
    for (let z = -36.2; z > -56; z -= 2.4) disc(-248.8, z, CEIL - 0.006, 0.13); // over the gallery
    for (let x = -250.0; x < XR; x += 2.4) for (let z = -27.0; z > ZST; z -= 2.4) { disc(x, z, SOF - 0.006, 0.11); disc(x, z, L2C - 0.006, 0.11); }
    for (let z = -36.0; z > ZN; z -= 2.4) disc(-249.2, z, SOF - 0.006, 0.11); // under the gallery
    for (let x = -250.0; x < -233.5; x += 2.4) for (let z = -16.6; z > -25.2; z -= 2.4) if (inPoly(x, z, LOBBY_SOF) && inPoly(x + 0.4, z - 0.4, LOBBY_SOF) && inPoly(x - 0.4, z + 0.4, LOBBY_SOF)) disc(x, z, SOF - 0.006, 0.11);
  }

  yield;
  // ---------------------------------------------------------------- 2nd-floor edges: maple fascia, glass guards, stainless rails
  const guard = (a, b, y, coll = true) => {
    if (!dry) {
      vq(B('wood'), a, b, y - (F1 - SOF), y + 0.3);
      vq(B('glass'), a, b, y + 0.3, y + 1.06);
      K.beam(B('wood'), [a[0], y + 1.08, a[1]], [b[0], y + 1.08, b[1]], 0.06);
    }
    if (coll) { const x0 = Math.min(a[0], b[0]) - 0.05, x1 = Math.max(a[0], b[0]) + 0.05, z0 = Math.min(a[1], b[1]) - 0.05, z1 = Math.max(a[1], b[1]) + 0.05; box(x0, z0, x1, z1, y, y + 1.1, { surface: 'metal', noNav: true, noProxy: true }); }
  };
  const R1 = [-247.15, -245.45], R2 = [-244.75, -243.05]; // stair runs (x ranges): up N on the W, back S on the E
  guard([XG - 0.03, ZST], [XG - 0.03, ZN], F1); // gallery edge
  guard([XG, ZST - 0.03], [R2[0], ZST - 0.03], F1); // stair void S edge (over run 1)
  guard([R2[1], ZST - 0.03], [XR, ZST - 0.03], F1);

  yield;
  // ---------------------------------------------------------------- maple U stair 1S02 -> 2S02: two open runs + half-round landing
  // open run (axis-aligned: dir 0 or PI): thin maple treads, open risers, a continuous sloped maple stringer each side;
  // one collider per step exactly as kit stairs() (step 0.205 m, tread 0.42)
  const openRun = (x, z, dir, y0, rise, width = 1.5, tread = 0.42) => {
    const n = Math.ceil(rise / 0.21 - 1e-9), h = rise / n, f = [Math.sin(dir), Math.cos(dir)], r = [f[1], -f[0]], hw = width / 2;
    const Lq = (u, sd) => [x + f[0] * u + r[0] * sd, z + f[1] * u + r[1] * sd];
    for (let i = 0; i < n; i++) {
      const u0 = i * tread, u1 = (i + 1) * tread, top = y0 + (i + 1) * h;
      K.collide([Lq(u0, -hw), Lq(u1, -hw), Lq(u1, hw), Lq(u0, hw)], top - Math.min(0.3, h + 0.1), top, { surface: 'wood', noNav: true });
      if (!dry) { const c = Lq((u0 + u1) / 2 - 0.015, 0); K.box(B('wood'), c[0], top - 0.025, c[1], width - 0.1, 0.05, tread + 0.03, dir); }
    }
    if (!dry) {
      const len = n * tread, sl = h / tread, yT = (u) => Math.min(y0 + rise, y0 + h + u * sl) + 0.06, uf = Math.max(0, (0.32 - h - 0.06) / sl);
      for (const sd of [-hw + 0.025, hw - 0.025]) {
        const P = (u, y) => { const q = Lq(u, sd); return [q[0], y, q[1]]; }, Wd = B('wood');
        const pts = [P(0, y0), P(0, yT(0)), P(len, yT(len)), P(len, yT(len) - 0.32), P(uf, y0)];
        for (let k = 1; k + 1 < pts.length; k++) { Wd.tri(pts[0], pts[k], pts[k + 1], [0, 0], [1, 0], [1, 1]); Wd.tri(pts[0], pts[k + 1], pts[k], [0, 0], [1, 1], [1, 0]); }
      }
    }
  };
  const ZT = ZST - 10 * 0.42; // -38.9: top of run 1 / foot of run 2 (10 steps of 0.205 each)
  openRun((R1[0] + R1[1]) / 2, ZST, Math.PI, 0, 2.05, R1[1] - R1[0]);
  openRun((R2[0] + R2[1]) / 2, ZT, 0, 2.05, 2.05, R2[1] - R2[0]);
  const LC = [-245.1, ZT], LR = 2.2, LY = 2.05, LT = 0.3;
  const half = arc(LC, LR, Math.PI, 2 * Math.PI, 16); // x -247.3 -> -242.9 via z -41.1 (angles measured from +x toward +z)
  if (!dry) {
    fillShape(B('galc'), half, [], LY); fillShape(B('plaster'), half, [], LY - LT, true);
    vstrip(B('wood'), half, LY - LT, LY + 0.25);
    // glass guard round the landing + the well edge between the runs; stainless handrail
    const G = B('gguard'), S = B('steel');
    vstrip(G, half, LY + 0.25, LY + 1.04);
    for (let i = 0; i + 1 < half.length; i++) K.beam(S, [half[i][0], LY + 1.06, half[i][1]], [half[i + 1][0], LY + 1.06, half[i + 1][1]], 0.05);
    for (let i = 0; i < half.length; i += 2) K.beam(S, [half[i][0], LY + 0.25, half[i][1]], [half[i][0], LY + 1.06, half[i][1]], 0.025); // standoff posts
    vq(G, [R1[1], ZT + 0.02], [R2[0], ZT + 0.02], LY, LY + 1.04); K.beam(S, [R1[1], LY + 1.06, ZT + 0.02], [R2[0], LY + 1.06, ZT + 0.02], 0.05);
    // side guards along both runs (glass parallelograms on the stringer line) + handrails
    const runG = (x, zA, yA, zB, yB) => { G.q([x, yA + 0.12, zA], [x, yB + 0.12, zB], [x, yB + 1.0, zB], [x, yA + 1.0, zA]); K.beam(S, [x, yA + 1.02, zA], [x, yB + 1.02, zB], 0.05); };
    for (const x of [R1[0] + 0.01, R1[1] - 0.01]) runG(x, ZST, 0, ZT, LY);
    for (const x of [R2[0] + 0.01, R2[1] - 0.01]) runG(x, ZT, LY, ZST, F1);
  }
  // landing colliders (AABB rows inside the half disc), guard colliders on the open sides
  for (const [za, zb] of [[ZT, ZT - 0.75], [ZT - 0.75, ZT - 1.5], [ZT - 1.5, ZT - 2.1]]) { const hw = Math.sqrt(Math.max(0, LR * LR - (zb - LC[1]) ** 2)); box(LC[0] - hw, zb, LC[0] + hw, za, LY - LT, LY, fl); }
  lineColl(half, LY, LY + 1.1, 0.05, { surface: 'metal', noNav: true, noProxy: true });
  box(R1[1], ZT - 0.04, R2[0], ZT + 0.08, LY, LY + 1.1, { surface: 'metal', noNav: true });
  box(R1[1], ZT, R1[1] + 0.1, ZST, 0, 3.15, { surface: 'metal', noNav: true }); box(R1[0] - 0.1, ZT, R1[0], ZST, 0.9, 3.15, { surface: 'metal', noNav: true });
  box(R2[0] - 0.1, ZT, R2[0], ZST, LY, F1 + 1.1, { surface: 'metal', noNav: true }); box(R2[1], ZT, R2[1] + 0.1, ZST, LY, F1 + 1.1, { surface: 'metal', noNav: true });

  yield;
  // ---------------------------------------------------------------- brushed stainless columns (dark collars) on the gallery line
  for (const [x, z, y1] of [[-247.6, -34.5, CEIL], [-247.6, -42.8, CEIL], [-247.6, -52.0, CEIL], [-245.1, -40.4, LY - LT]]) {
    K.column(x, z, { r: 0.3, seg: 20, y0: 0, y1, mat: 'steel', surface: 'metal' });
    if (!dry && y1 > 3) cyl(B('dark'), x, z, 0.33, 0, 0.9, 20, true);
  }

  yield;
  // ---------------------------------------------------------------- 2nd floor: 2133 lab glass behind the gallery, 2H01 walls + doors
  const win = (n, L0, L1) => Array.from({ length: n }, (_, i) => ({ u: L0 + ((L1 - L0) * (i + 0.5)) / n, width: 2.2, y0: F1 + 0.95, y1: F1 + 2.55, glass: 'labg' }));
  K.wallWithOpenings([XL - 0.15, ZN], [XL - 0.15, ZST], { y0: F1, y1: CEIL, thick: 0.3, mat: 'wall', revealMat: 'white', frameMat: 'dark', windows: win(5, 1.0, 20.0), caps: false });
  if (!dry) {
    const Wl = B('wall'), Wd = B('wood'), Dk = B('dark');
    vq(Wl, [XL, Z2], [XL, ZST], F1, L2C); vq(Wl, [XL, Z2], [XR, Z2], F1, L2C); vq(Wl, [XR, Z2], [XR, ZST], F1, L2C);
    const door = (a, b) => { vq(Dk, a, b, F1, F1 + 2.38); vq(Wd, [a[0] + Math.sign(b[0] - a[0]) * 0.05, a[1] + Math.sign(b[1] - a[1]) * 0.05], [b[0] - Math.sign(b[0] - a[0]) * 0.05, b[1] - Math.sign(b[1] - a[1]) * 0.05], F1, F1 + 2.3); };
    door([XL + 0.02, -30.2], [XL + 0.02, -31.2]); // 2121
    door([-248.6, Z2 - 0.02], [-247.6, Z2 - 0.02]); door([-245.0, Z2 - 0.02], [-244.0, Z2 - 0.02]); // 2116 suite
    door([XR - 0.02, -28.0], [XR - 0.02, -29.0]); door([XR - 0.02, -32.6], [XR - 0.02, -33.6]); // 2122 / 2123
    door([-249.4, ZN + 0.02], [-248.2, ZN + 0.02]); // gallery N end
    // 2H01 notice boards between the doors (S wall, W wall)
    const Ck = B('cork'), Pp = B('paper');
    const board = (a, b, n, ox, oz) => { vq(Dk, a, b, F1 + 0.95, F1 + 2.25); vq(Ck, [a[0] + ox, a[1] + oz], [b[0] + ox, b[1] + oz], F1 + 1.0, F1 + 2.2);
      for (let k = 0; k < n; k++) { const t = 0.08 + (R() * 0.84), y = F1 + 1.1 + R() * 0.75, w = 0.21 + R() * 0.1, h = 0.28 + R() * 0.08, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), p0 = [a[0] + dx * t + ox * 2, a[1] + dz * t + oz * 2];
        vq(Pp, p0, [p0[0] + (dx / l) * w, p0[1] + (dz / l) * w], y, y + h); } };
    board([-247.25, Z2 - 0.015], [-245.35, Z2 - 0.015], 6, 0, -0.01);
    board([XL + 0.015, -31.7], [XL + 0.015, -34.1], 7, 0.01, 0);
    // upper band: charcoal strip with blue dots (the CS "bit" frieze) on the lab glass wall and the 2H01 fascia
    vq(Dk, [XL + 0.005, ZN], [XL + 0.005, ZST], CEIL - 0.7, CEIL - 0.4); vq(Dk, [XL, ZST + 0.005], [XR, ZST + 0.005], CEIL - 0.7, CEIL - 0.4);
  }

  yield;
  // ---------------------------------------------------------------- ground W wall: bulletin boards, maple doors, 1123 glass, band + dots
  if (!dry) {
    const x = XW + 0.015, Ck = B('cork'), Dk = B('dark'), Wd = B('wood'), Pp = B('paper'), Cv = B('cove'), Lg = B('labg');
    for (const [za, zb] of [[-26.4, -28.2], [-39.0, -41.8], [-43.6, -46.6], [-48.0, -50.6]]) {
      vq(Dk, [x, za + 0.05], [x, zb - 0.05], 0.95, 2.25); vq(Ck, [x + 0.01, za], [x + 0.01, zb], 1.0, 2.2);
      for (let k = 0; k < 7; k++) { const z = za - 0.2 - R() * (za - zb - 0.6), y = 1.1 + R() * 0.8, w = 0.21 + R() * 0.12, h = 0.28 + R() * 0.1; vq(Pp, [x + 0.02, z], [x + 0.02, z - w], y, y + h); }
    }
    for (const z of [-29.4, -53.4]) { vq(Wd, [x, z + 0.55], [x, z - 0.55], 0, 2.3); vq(Dk, [x + 0.005, z + 0.6], [x + 0.005, z - 0.6], 2.3, 2.38); }
    // office 1123's glass front (the real one bows out; flat here) with mullions
    vq(Lg, [x + 0.01, -32.3], [x + 0.01, -37.2], 0.1, 2.7);
    for (let z = -32.3; z >= -37.25; z -= 1.225) K.box(Dk, x + 0.03, 1.4, z, 0.05, 2.6, 0.06);
    // the black / white band with round blue dots under the 2nd floor (the photo), round the corner onto the N wall
    const Wh = B('white'), zN = ZN + 0.015;
    vq(Dk, [x, ZL], [x, ZN], 3.12, 3.4); vq(Wh, [x + 0.004, ZL], [x + 0.004, ZN], 2.72, 3.12); vq(Wd, [x - 0.005, -15.4], [x - 0.005, -24.6], 3.0, 3.4);
    vq(Dk, [XW, zN], [XE, zN], 3.12, 3.4); vq(Wh, [XW, zN + 0.004], [XE, zN + 0.004], 2.72, 3.12);
    const dot = (p, q, r = 0.075, yc = 2.92) => { for (let i = 0; i < 10; i++) { const a0 = (i / 10) * Math.PI * 2, a1 = ((i + 1) / 10) * Math.PI * 2;
      Cv.tri([p[0], yc, p[1]], [p[0] + q[0] * Math.cos(a0) * r, yc + Math.sin(a0) * r, p[1] + q[1] * Math.cos(a0) * r], [p[0] + q[0] * Math.cos(a1) * r, yc + Math.sin(a1) * r, p[1] + q[1] * Math.cos(a1) * r], [0, 0], [0, 0], [0, 0]); } };
    for (let z = -26.6; z > ZN + 0.4; z -= 2.2) dot([x + 0.01, z], [0, 1]);
    for (let xx = -249.9; xx < XE - 0.4; xx += 2.2) dot([xx, zN + 0.01], [1, 0]);
    // 1142 meeting room doors in the commons N wall (closed), glass sidelight
    for (const xc of [-243.6, -238.2]) { vq(Dk, [xc - 0.98, zN + 0.008], [xc + 0.98, zN + 0.008], 0, 2.42); vq(Wd, [xc - 0.92, zN + 0.012], [xc + 0.92, zN + 0.012], 0, 2.36); }
    vq(Lg, [-241.9, zN + 0.01], [-240.0, zN + 0.01], 0.1, 2.4);
  }

  yield;
  // ---------------------------------------------------------------- furniture: tub chairs + ottomans on the carpet, cafe tables
  const LOUNGES = [[-239.6, -43.8, 4, 1.05], [-244.2, -47.8, 4, 1.05], [-239.2, -48.9, 3, 0.95], [-244.0, -53.4, 5, 1.15]];
  if (!dry) {
    const Fb = B('fabric'), St = B('steel');
    const tub = (x, z, yaw) => { cyl(Fb, x, z, 0.4, 0.05, 0.43, 12); cyl(St, x, z, 0.2, 0, 0.05, 8); arcWall(Fb, x, z, 0.28, 0.4, yaw - 1.75, yaw + 1.75, 0.43, 0.76, 8); };
    const lounge = (cx, cz, n = 4, rr0 = 1.05) => { cyl(Fb, cx, cz, 0.32, 0, 0.4, 12); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.4; tub(cx + Math.sin(a) * rr0, cz + Math.cos(a) * rr0, a); } };
    for (const [cx, cz, n, r0] of LOUNGES) lounge(cx, cz, n, r0);
  }
  for (const [cx, cz, , r0] of LOUNGES) { const e = r0 + 0.3; box(cx - e, cz - e, cx + e, cz + e, 0, 0.45, { surface: 'wood', noNav: true }); }
  for (const z of [-40.6, -43.8, -47.0, -50.2, -53.4]) K.table(-235.5, z, { r: 0.45, h: 0.74, chairs: 3, mat: 'white', chairMat: 'orange', legMat: 'steel', seg: 14, yaw: 0.5 });
  // lobby: a maple bench under the W wall's bulletin board
  K.table(-250.5, -27.3, { w: 0.5, d: 2.0, h: 0.45, chairs: 0, mat: 'wood', legMat: 'steel' });

  yield;
  // ---------------------------------------------------------------- lights (8; the hifi/lights.js pool shows the nearest)
  const lt = (x, y, z, i, d) => K.light(x, y, z, { intensity: i, distance: d, color: 0xfff2e2, decay: 1.6 });
  lt(-239.4, SOF - 0.35, -19.6, 14, 15); lt(-247.6, SOF - 0.35, -20.2, 10, 10); lt(-246.5, SOF - 0.35, -30.2, 12, 13);
  lt(-245.0, CEIL - 0.9, -37.5, 20, 20); lt(-239.6, CEIL - 0.9, -41.5, 22, 22);
  lt(-243.8, DROP - 0.8, -51.0, 20, 20); lt(-237.2, DROP - 0.8, -51.5, 20, 20); lt(-246.3, L2C - 0.3, -30.2, 10, 12);

  yield;
  // ---------------------------------------------------------------- camera containment boxes
  K.interior({ x0: XW, z0: -26, x1: -240, z1: -15.4 }, 0, SOF);
  K.interior({ x0: -240, z0: -26, x1: -237, z1: -17.9 }, 0, SOF);
  K.interior({ x0: -237, z0: -26, x1: XE, z1: -21.8 }, 0, SOF);
  K.interior({ x0: XW, z0: ZR, x1: XR, z1: ZL }, 0, SOF);
  K.interior({ x0: XG, z0: ZR, x1: XR, z1: ZST }, 0, CEIL);
  K.interior({ x0: XW, z0: ZN, x1: XE, z1: ZR }, 0, CEIL);
  K.interior({ x0: XE, z0: ZN, x1: -231.75, z1: -37.7 }, 0, CEIL); // the curtain-wall wedge
  K.interior({ x0: XL, z0: ZST, x1: XR, z1: Z2 }, SOF, L2C);
  K.interior({ x0: XW, z0: ZN, x1: XG, z1: ZST }, SOF, CEIL);
  if (dry) { K.navDisc(-241, -47, 7); K.navDisc(-246.5, -30, 4.5); K.navDisc(-239, -21, 4); }
}
