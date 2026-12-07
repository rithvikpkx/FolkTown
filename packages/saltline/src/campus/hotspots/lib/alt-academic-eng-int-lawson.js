// Lawson Computer Science Building: enterable ground-floor lobby + the double-height CS Commons (team alt/academic-eng).
// Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy). lawsonInterior(ctx) runs plan() once on a
// DRY interior kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on a
// MESH-ONLY kit with the real materials the first time the camera comes near. plan() is deterministic (seeded rng).
// Frame: kit origin [0, 0], yaw 0 (local x/z = world x/z), baseY 0.95 = the raised ground floor (Y.pl in lawson.js).
// Spaces (reference/hifi-v2/interiors/lawson/lobby-notes.md, reference/alt/lawson/interior/, docs/alt/academic-eng/interiors.md):
//  - SE lobby behind the silver storefront (two pairs of glass doors on the chamfer), 3.75 m soffit, maple-clad walls;
//  - CS Commons: double height (8.35 m), brushed stainless columns, wavy S-curve dropped soffit with a blue backlit cove,
//    galleries on the S and W sides (maple fascia, glass guards), lab windows behind them, the curved maple open stair with a
//    half-round landing, pebble carpet set in terrazzo, blue tub chairs, orange cafe chairs, cafe counter, bulletin boards;
//  - the study alcove inside the E curtain wall (tables along the glass).
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, Shape, ShapeGeometry, Vector2 } from 'three';
import { createInterior } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';

const BY = 0.95, F1 = 4.1, SOF = 3.75, CEIL = 8.35, DROP = 7.85, GRD = -BY; // local heights (GRD = module ground 0)
// exterior heights in this frame (lawson.js: pavilion roof 5.6, S parapet 16.1, E parapet 16.3, curtain-wall head 16.8)
const PAV = 5.6 - BY, TS = 16.1 - BY, TE = 16.3 - BY, TCW = 16.8 - BY;
// S-curve of the dropped cove soffit (the soffit is on its N side)
const curveZ = (x) => -33 + 3 * Math.sin((2 * Math.PI * (x + 247.5)) / 13.5);
const CX0 = -247.5, CX1 = -233.8;
const CARPET = [[-242.2, -27.2], [-237.4, -27.2], [-237.4, -43.3], [-247.6, -43.3], [-247.6, -34.2], [-242.2, -34.2]];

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
const washMaterial = () => WASH || (WASH = new MeshBasicMaterial({ name: 'lawson_cove_wash', vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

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

/**
 * @param ctx { Lp(t, d): chamfer frame point, L: chamfer length, s0, s1: storefront ends, xs: storefront mullions (s), CW: {c, r, a} }
 * @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior }
 */
export function lawsonInterior(ctx) {
  const o = { baseY: BY, origin: [0, 0], yaw: 0, name: 'lawson_interior', surface: 'concrete' };
  const D = createInterior({ ...o, dry: true });
  plan(D, true, ctx);
  const res = D.finish();
  const interior = {
    anchor: [-241, -34], radius: 120, show: 40,
    entrances: [[...ctx.Lp(-1.35, -0.6), BY + 1.2], [...ctx.Lp(1.35, -0.6), BY + 1.2], [-232.2, -47.2, BY + 4]],
    build: () => {
      const K = createInterior({ ...o, meshOnly: true, materials: materials() });
      plan(K, false, ctx);
      const { tris } = K.finish();
      K.group.userData.tris = tris;
      K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // no sun shadow inside (collider-only shell) // the shell shades it; interior meshes in the sun cascades only cost draws outside
      interior.built = K.group;
      return { group: K.group };
    },
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior };
}

function plan(K, dry, ctx) {
  const { Lp, L, s0, s1, xs, CW } = ctx;
  const B = (k) => K.buf(k);
  const R = rng(224);
  const Lc = (s, d) => Lp(s - L / 2, d); // storefront frame: s along the chamfer, d outward
  const sAtZ = (z, d) => { const a = Lc(0, d), b = Lc(1, d); return (z - a[1]) / (b[1] - a[1]); };
  const sAtX = (x, d) => { const a = Lc(0, d), b = Lc(1, d); return (x - a[0]) / (b[0] - a[0]); };
  const box = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, op);
  const DI = -0.8, DG = -0.57; // chamfer inner wall face, storefront glass plane
  const sQ1 = sAtZ(-14.35, DI), sQ2 = sAtX(-232.75, DI), Q1 = Lc(sQ1, DI), Q2 = Lc(sQ2, DI);
  const Q1f = Lc(sAtZ(-14.35, -0.62), -0.62), Q2f = Lc(sAtX(-232.75, -0.62), -0.62);
  const cwIn = arc(CW.c, CW.r - 0.1, CW.a, -CW.a, 18).filter(([, z]) => z >= -56.45);
  const cwA = arc(CW.c, CW.r - 0.1, CW.a, Math.asin((-56.4 - CW.c[1]) / (CW.r - 0.1)), 16); // to the alcove's N wall

  // ---------------------------------------------------------------- floors (terrazzo + pebble carpet), colliders
  const FLOOR = [[-248, -15.4], [-244.4, -15.4], [-244.4, -14.35], Q1f, Q2f, [-232.75, -25.55], [-233.8, -25.55], [-233.8, -37.7], ...cwA.slice(1), [-238.5, -56.4], [-238.5, -44], [-248, -44]];
  if (!dry) { fillShape(B('floor'), FLOOR, [CARPET], 0); fillShape(B('carpet'), CARPET, [], 0.004); }
  const fl = { noNav: true, surface: 'concrete' };
  box(-248, -26, -244.4, -15.4, GRD, 0, fl);
  K.collide([[-244.4, -26], [-244.4, -14.35], Lc(sAtZ(-14.35, -0.62), -0.62), Lc(sAtX(-232.55, -0.62), -0.62), [-232.55, -26]], GRD, 0, fl);
  box(-248, -44, -233.8, -26, GRD, 0, fl);
  K.collide([[-238.5, -56.4], [-238.5, -37.7], ...cwA], GRD, 0, fl);

  // ---------------------------------------------------------------- perimeter walls (faces + colliders, ground to ceiling)
  const W = { surface: 'concrete', noProxy: true };
  const WP = { surface: 'concrete' }; // perimeter walls: up to the exterior heights, in the far proxy
  // lobby S + W: maple cladding; notch; pavilion S
  if (!dry) {
    vq(B('wood'), [-248, -15.4], [-244.4, -15.4], 0, SOF); vq(B('wood'), [-244.4, -15.4], [-244.4, -14.35], 0, SOF);
    vq(B('wood'), [-244.4, -14.35], Q1, 0, SOF);
  }
  box(-248.3, -15.4, -244.4, -15.0, GRD, TS, WP); box(-244.8, -15.4, -244.4, -13.9, GRD, PAV, WP); box(-244.8, -14.35, -239.1, -13.9, GRD, PAV, WP);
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
  // E side of the lobby (pavilion E face + its N return), E pier (commons E wall; full height, and the S gallery's E end)
  if (!dry) {
    const Wl = B('wall');
    vq(Wl, Q2, [-232.75, -25.55], 0, SOF); vq(Wl, [-232.75, -25.55], [-233.8, -25.55], 0, SOF);
    vq(Wl, [-233.8, -25.55], [-233.8, -37.7], 0, CEIL); vq(Wl, [-233.8, -22], [-233.8, -25.55], SOF, CEIL);
  }
  box(-232.75, -26.0, -232.3, -22.3, GRD, PAV, WP); box(-233.8, -26.0, -232.3, -25.55, GRD, PAV, WP);
  box(-233.8, -37.7, -233.6, -25.55, GRD, TE, WP); box(-233.8, -25.55, -233.6, -22, SOF, CEIL, W);
  // W ground wall (lobby + commons, under the W gallery): maple in the lobby, white with boards along the commons
  if (!dry) { vq(B('wood'), [-248, -15.4], [-248, -26], 0, SOF); vq(B('wall'), [-248, -26], [-248, -44], 0, SOF); }
  box(-248.3, -44, -248, -15.4, GRD, SOF, W);
  // N wall of the commons + W gallery end, alcove W + N walls (lawson.js's block solid P1 collides there)
  if (!dry) {
    vq(B('wall'), [-251, -44], [-238.5, -44], 0, CEIL); vq(B('wall'), [-238.5, -44], [-238.5, -56.4], 0, CEIL);
    vq(B('wall'), [-238.5, -56.4], cwA[cwA.length - 1], 0, CEIL);
  }
  // curtain wall: tinted clear glass inside the exterior one (whose dark skin lawson.js masks while the camera is inside)
  if (!dry) vstrip(B('cwglass'), cwIn, 0, CEIL);
  { const a = arc(CW.c, CW.r - 0.35, CW.a, -CW.a, 10), b = arc(CW.c, CW.r + 0.05, CW.a, -CW.a, 10);
    for (let i = 0; i < 10; i++) K.collide([a[i], a[i + 1], b[i + 1], b[i]], GRD, TCW, WP); }

  // ---------------------------------------------------------------- lobby soffit, gallery slabs, commons ceiling + cove
  const LOBBY_SOF = [[-248, -15.4], [-244.4, -15.4], [-244.4, -14.35], Q1, Q2, [-232.75, -25.55], [-233.8, -25.55], [-233.8, -22], [-248, -22]];
  if (!dry) fillShape(B('ceiling'), LOBBY_SOF, [], SOF, true);
  const slabO = { thick: F1 - SOF, mat: 'galc', soffit: 'ceiling', edge: 'wood', surface: 'concrete' };
  K.slab({ x0: -251, z0: -26, x1: -233.8, z1: -22 }, F1, slabO);
  K.slab({ x0: -251, z0: -44, x1: -247.85, z1: -26 }, F1, slabO);
  K.slab({ x0: -247.85, z0: -26.4, x1: -246.35, z1: -26 }, F1, slabO);
  const CEILP = [[-251, -22], [-233.8, -22], [-233.8, -37.7], ...arc(CW.c, CW.r - 0.06, CW.a, Math.asin((-56.4 - CW.c[1]) / (CW.r - 0.06)), 16).slice(1), [-238.5, -56.4], [-238.5, -44], [-251, -44]];
  const curve = []; for (let i = 0; i <= 24; i++) { const x = CX0 + ((-234 - CX0) * i) / 24; curve.push([x, curveZ(x)]); } curve.push([CX1, curveZ(-234)]);
  const DROPP = [...curve, [CX1, -43.95], [CX0, -43.95]];
  if (!dry) {
    fillShape(B('ceiling'), CEILP, [], CEIL, true);
    fillShape(B('ceiling'), DROPP, [], DROP, true);
    vstrip(B('white'), curve, DROP + 0.1, CEIL); vstrip(B('cove'), curve, DROP, DROP + 0.1);
    vq(B('white'), [CX0, curveZ(CX0)], [CX0, -43.95], DROP, CEIL);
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
    // recessed downlights (emissive discs) on the ceilings and the lobby soffit
    const Lt = B('light'), disc = (x, z, y, r = 0.13) => { for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; Lt.tri([x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, 0], [0, 0], [0, 0]); } };
    for (let x = -249.9; x < -234.3; x += 1.7) for (let z = -23.0; z > -43.6; z -= 1.7) { // dense recessed cans (the photo)
      const north = x > CX0 && x < CX1 && z < curveZ(Math.min(x, -234)) - 0.4, south = z > curveZ(Math.min(Math.max(x, CX0), -234)) + 0.6 || x < CX0;
      if (north) disc(x, z, DROP - 0.006, 0.15); else if (south) disc(x, z, CEIL - 0.006, 0.15);
    }
    for (let x = -237.2; x < -234.5; x += 1.7) for (let z = -45.6; z > -56; z -= 1.7) disc(x, z, CEIL - 0.006, 0.15);
    for (let x = -246.9; x < -233.5; x += 2.4) for (let z = -16.6; z > -21.6; z -= 2.4) if (inPoly(x, z, LOBBY_SOF) && inPoly(x + 0.4, z - 0.4, LOBBY_SOF) && inPoly(x - 0.4, z + 0.4, LOBBY_SOF)) disc(x, z, SOF - 0.006, 0.11);
    for (let x = -246.9; x < -234; x += 2.4) disc(x, -24, SOF - 0.006, 0.11);
  }

  // ---------------------------------------------------------------- gallery edges: maple fascia, glass guards, stainless rails
  const guard = (a, b, y, coll = true) => {
    if (!dry) {
      vq(B('wood'), a, b, y - (F1 - SOF), y + 0.3);
      vq(B('glass'), a, b, y + 0.3, y + 1.06);
      K.beam(B('wood'), [a[0], y + 1.08, a[1]], [b[0], y + 1.08, b[1]], 0.06);
    }
    if (coll) { const x0 = Math.min(a[0], b[0]) - 0.05, x1 = Math.max(a[0], b[0]) + 0.05, z0 = Math.min(a[1], b[1]) - 0.05, z1 = Math.max(a[1], b[1]) + 0.05; box(x0, z0, x1, z1, y, y + 1.1, { surface: 'metal', noNav: true, noProxy: true }); }
  };
  guard([-246.35, -26.03], [-233.8, -26.03], F1);
  guard([-246.35, -26.4], [-246.35, -26.03], F1);
  guard([-247.88, -26.4], [-247.88, -44], F1);

  // ---------------------------------------------------------------- curved maple open stair: two runs + half-round landing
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
  openRun(-244.1, -26.4, Math.PI, 0, 2.05);
  openRun(-247.1, -30.6, 0, 2.05, 2.05);
  const LC = [-245.6, -31], LR = 2.25, LY = 2.05, LT = 0.3;
  const half = arc(LC, LR, Math.PI, 2 * Math.PI, 16); // x -247.85 -> -243.35 via z -33.25 (angles measured from +x toward +z)
  const LAND = [[-247.85, -30.6], [-243.35, -30.6], [-243.35, -31], ...half.slice().reverse().slice(1, -1), [-247.85, -31]];
  if (!dry) {
    fillShape(B('galc'), LAND, [], LY); fillShape(B('plaster'), LAND, [], LY - LT, true);
    vstrip(B('wood'), [[-247.85, -30.6], [-247.85, -31], ...half.slice(1, -1), [-243.35, -31], [-243.35, -30.6]], LY - LT, LY + 0.25);
    // glass guard round the landing + the well edge between the runs; stainless handrail
    const G = B('gguard'), S = B('steel'), ring = [[-247.85, -31], ...half.slice(1, -1), [-243.35, -31]];
    vstrip(G, ring, LY + 0.25, LY + 1.04);
    for (let i = 0; i + 1 < ring.length; i++) K.beam(S, [ring[i][0], LY + 1.06, ring[i][1]], [ring[i + 1][0], LY + 1.06, ring[i + 1][1]], 0.05);
    for (let i = 0; i < ring.length; i += 2) K.beam(S, [ring[i][0], LY + 0.25, ring[i][1]], [ring[i][0], LY + 1.06, ring[i][1]], 0.025); // standoff posts
    vq(G, [-246.35, -30.62], [-244.85, -30.62], LY, LY + 1.04); K.beam(S, [-246.35, LY + 1.06, -30.62], [-244.85, LY + 1.06, -30.62], 0.05);
    // side guards along both runs (glass parallelograms on the stringer line) + handrails
    const runG = (x, zA, yA, zB, yB) => { G.q([x, yA + 0.12, zA], [x, yB + 0.12, zB], [x, yB + 1.0, zB], [x, yA + 1.0, zA]); K.beam(S, [x, yA + 1.02, zA], [x, yB + 1.02, zB], 0.05); };
    for (const x of [-244.86, -243.34]) runG(x, -26.4, 0, -30.6, 2.05);
    for (const x of [-247.86, -246.34]) runG(x, -30.6, 2.05, -26.4, 4.1);
  }
  // landing colliders (AABB rows inside the half disc), guard colliders on the open sides
  box(-247.85, -31, -243.35, -30.6, LY - LT, LY, fl);
  for (const [za, zb] of [[-31, -31.75], [-31.75, -32.5], [-32.5, -33.1]]) { const hw = Math.sqrt(Math.max(0, LR * LR - (zb - LC[1]) ** 2)); box(LC[0] - hw, zb, LC[0] + hw, za, LY - LT, LY, fl); }
  { const ring = [[-247.85, -31], ...half.slice(1, -1), [-243.35, -31]];
    for (let i = 0; i + 1 < ring.length; i++) { const a = ring[i], b = ring[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = (-dz / l) * 0.05, nz = (dx / l) * 0.05; K.collide([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], LY, LY + 1.1, { surface: 'metal', noNav: true, noProxy: true }); } }
  box(-246.35, -30.68, -244.85, -30.56, LY, LY + 1.1, { surface: 'metal', noNav: true });
  box(-244.95, -30.6, -244.85, -26.4, 0, 3.15, { surface: 'metal', noNav: true }); box(-243.35, -30.6, -243.25, -26.4, 0.9, 3.15, { surface: 'metal', noNav: true });
  box(-246.35, -30.6, -246.25, -26.4, LY, F1 + 1.1, { surface: 'metal', noNav: true });

  // ---------------------------------------------------------------- brushed stainless columns (dark collars)
  for (const [x, z, y1] of [[-247.4, -36.5, CEIL], [-247.4, -43, DROP], [-240.5, -26.45, CEIL], [-236, -26.45, CEIL], [-240, -36.4, DROP], [-245.6, -32, LY - LT]]) {
    K.column(x, z, { r: 0.3, seg: 20, y0: 0, y1, mat: 'steel', surface: 'metal' });
    if (!dry && y1 > 3) cyl(B('dark'), x, z, 0.33, 0, 0.9, 20, true);
  }

  // ---------------------------------------------------------------- galleries: lab windows, closed maple doors
  const win = (n, L0, L1) => Array.from({ length: n }, (_, i) => ({ u: L0 + ((L1 - L0) * (i + 0.5)) / n, width: 2.2, y0: F1 + 0.95, y1: F1 + 2.55, glass: 'labg' }));
  K.wallWithOpenings([-251, -22.15], [-233.8, -22.15], { y0: F1, y1: CEIL, thick: 0.3, mat: 'wall', revealMat: 'white', frameMat: 'dark', windows: win(4, 3.2, 17.2), caps: false });
  K.wallWithOpenings([-251.15, -44], [-251.15, -22], { y0: F1, y1: CEIL, thick: 0.3, mat: 'wall', revealMat: 'white', frameMat: 'dark', windows: win(5, 1.0, 19.5), caps: false });
  if (!dry) {
    const Wd = B('wood'), Dk = B('dark');
    for (const x of [-249.6, -235.6]) { vq(Wd, [x - 0.5, -22.0], [x + 0.5, -22.0], F1, F1 + 2.3); vq(Dk, [x - 0.58, -21.99], [x + 0.58, -21.99], F1 + 2.3, F1 + 2.38); }
    // upper band: charcoal strip with blue dots along the gallery walls (the CS "bit" frieze)
    vq(Dk, [-251, -22.0], [-233.8, -22.0], CEIL - 0.7, CEIL - 0.4); vq(Dk, [-251.0, -44], [-251.0, -22], CEIL - 0.7, CEIL - 0.4);
  }

  // ---------------------------------------------------------------- W ground wall: bulletin boards, maple doors, charcoal band + blue dots
  if (!dry) {
    const x = -247.985, Ck = B('cork'), Dk = B('dark'), Wd = B('wood'), Pp = B('paper'), Cv = B('cove');
    for (const [za, zb] of [[-27.4, -30.2], [-35.4, -38.4], [-40.0, -42.6]]) {
      vq(Dk, [x, za + 0.05], [x, zb - 0.05], 0.95, 2.25); vq(Ck, [x + 0.01, za], [x + 0.01, zb], 1.0, 2.2);
      for (let k = 0; k < 7; k++) { const z = za - 0.2 - R() * (za - zb - 0.6), y = 1.1 + R() * 0.8, w = 0.21 + R() * 0.12, h = 0.28 + R() * 0.1; vq(Pp, [x + 0.02, z], [x + 0.02, z - w], y, y + h); }
    }
    for (const z of [-32.6, -39.2]) { vq(Wd, [x, z + 0.55], [x, z - 0.55], 0, 2.3); vq(Dk, [x + 0.005, z + 0.6], [x + 0.005, z - 0.6], 2.3, 2.38); }
    // the black / white band with round blue dots under the gallery (the photo), round the corner onto the N wall
    const Wh = B('white'), zN = -43.985;
    vq(Dk, [x, -26], [x, -44], 3.12, 3.4); vq(Wh, [x + 0.004, -26], [x + 0.004, -44], 2.72, 3.12); vq(Wd, [x - 0.005, -15.4], [x - 0.005, -26], 3.0, 3.4);
    vq(Dk, [-248, zN], [-238.5, zN], 3.12, 3.4); vq(Wh, [-248, zN + 0.004], [-238.5, zN + 0.004], 2.72, 3.12);
    const dot = (p, q, r = 0.075, yc = 2.92) => { for (let i = 0; i < 10; i++) { const a0 = (i / 10) * Math.PI * 2, a1 = ((i + 1) / 10) * Math.PI * 2;
      Cv.tri([p[0], yc, p[1]], [p[0] + q[0] * Math.cos(a0) * r, yc + Math.sin(a0) * r, p[1] + q[1] * Math.cos(a0) * r], [p[0] + q[0] * Math.cos(a1) * r, yc + Math.sin(a1) * r, p[1] + q[1] * Math.cos(a1) * r], [0, 0], [0, 0], [0, 0]); } };
    for (let z = -27.0; z > -43.6; z -= 2.2) dot([x + 0.01, z], [0, 1]);
    for (let xx = -246.9; xx < -238.8; xx += 2.2) dot([xx, zN + 0.01], [1, 0]);
  }

  // ---------------------------------------------------------------- furniture: tub chairs + ottomans on the carpet, cafe, alcove
  if (!dry) {
    const Fb = B('fabric'), St = B('steel');
    const tub = (x, z, yaw) => { cyl(Fb, x, z, 0.4, 0.05, 0.43, 12); cyl(St, x, z, 0.2, 0, 0.05, 8); arcWall(Fb, x, z, 0.28, 0.4, yaw - 1.75, yaw + 1.75, 0.43, 0.76, 8); };
    const lounge = (cx, cz, n = 4, rr = 1.05) => { cyl(Fb, cx, cz, 0.32, 0, 0.4, 12); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.4; tub(cx + Math.sin(a) * rr, cz + Math.cos(a) * rr, a); } };
    lounge(-239.8, -30.2); lounge(-244.6, -37.6); lounge(-240.6, -40.8, 5, 1.15); lounge(-239.6, -34.2, 3, 0.95);
  }
  for (const [cx, cz] of [[-239.8, -30.2], [-244.6, -37.6], [-240.6, -40.8], [-239.6, -34.2]]) box(cx - 1.3, cz - 1.3, cx + 1.3, cz + 1.3, 0, 0.45, { surface: 'wood', noNav: true });
  for (const z of [-28.4, -31.7, -35.0, -38.3, -41.6]) K.table(-235.7, z, { r: 0.45, h: 0.74, chairs: 3, mat: 'white', chairMat: 'orange', legMat: 'steel', seg: 14, yaw: 0.5 });
  K.counter([-247.4, -43.95], [-242.2, -43.95], { h: 1.05, depth: 0.7, mat: 'wood', topMat: 'white', kickMat: 'dark' });
  for (const [x, z] of [[-245.8, -41.6], [-243.6, -41.6]]) K.table(x, z, { r: 0.35, h: 1.05, chairs: 0, mat: 'white', legMat: 'steel' });
  K.tableGrid({ x0: -237.9, z0: -55.6, x1: -234.6, z1: -45.2 }, { w: 1.5, d: 0.8, chairs: 2, mat: 'wood', chairMat: 'orange', legMat: 'steel', gapX: 1.2, gapZ: 1.5 });
  // lobby: two benches along the maple S wall, a planter
  K.table(-246.2, -16.3, { w: 3.0, d: 0.5, h: 0.45, chairs: 0, mat: 'wood', legMat: 'steel' });
  K.table(-246.8, -20.2, { w: 0.5, d: 2.4, h: 0.45, chairs: 0, mat: 'wood', legMat: 'steel' });

  // ---------------------------------------------------------------- lights (8; the hifi/lights.js pool shows the nearest)
  const lt = (x, y, z, i, d) => K.light(x, y, z, { intensity: i, distance: d, color: 0xfff2e2, decay: 1.6 });
  lt(-240.2, SOF - 0.35, -19.4, 14, 15); lt(-245.6, SOF - 0.35, -23.2, 12, 13);
  lt(-244.2, CEIL - 0.9, -30.6, 22, 22); lt(-237.8, CEIL - 0.9, -30.4, 22, 22);
  lt(-244.2, DROP - 0.8, -39.6, 20, 20); lt(-238.4, DROP - 0.8, -39.6, 20, 20);
  lt(-235.6, CEIL - 0.9, -50.2, 18, 18); lt(-249.5, CEIL - 0.9, -33, 14, 16);

  // ---------------------------------------------------------------- camera containment boxes
  K.interior({ x0: -248, z0: -26, x1: -240, z1: -15.4 }, 0, SOF);
  K.interior({ x0: -240, z0: -26, x1: -237, z1: -17.9 }, 0, SOF);
  K.interior({ x0: -237, z0: -26, x1: -233.8, z1: -21.8 }, 0, SOF);
  K.interior({ x0: -251, z0: -44, x1: -233.8, z1: -26 }, 0, CEIL);
  K.interior({ x0: -251, z0: -26, x1: -233.8, z1: -22 }, SOF, CEIL);
  K.interior({ x0: -238.5, z0: -56.4, x1: -233.8, z1: -44 }, 0, CEIL);
  K.interior({ x0: -233.8, z0: -56.4, x1: -231.75, z1: -37.7 }, 0, CEIL); // the curtain-wall wedge
  if (dry) K.navDisc(-240.5, -34, 7);
}
