// Hotspot `walc` (g1-core): Thomas S. and Harvey D. Wilmeth Active Learning Center + its west plaza.
// Building: hotspots/lib/g1-core-walc.js (g1-core copy of src/campus/walc.js, the measured v7 hi-fi model: Google mesh plan,
// Apple Maps rectified facades, 2018 Purdue photo north face). This module adds
//   - the west plaza, laid out from the Google colour top-down (data/google/topdown c_1_1 / c_1_2, 0.087 m/px) and the Apple
//     Maps west frames: rose concrete pavers x 22.8..44, light concrete bands on every colonnade pier line (pitch 5.086 m,
//     z -28.1..7.5) and every 11.05 m beyond, two wide cross walks, a planting strip along the bike path (x 19.7..22.8),
//     two curved planting beds in front of the colonnade, tree beds with honey locusts on x ~31, limestone bench blocks
//     on the band ends, Purdue black lamp posts, bike racks; north side: grass beds along the wall, limestone planters
//     (2018 photo);
//   - a 3-level LOD driven by the camera distance to the plan centre (71, -11.5):
//       < 140 m full detail; 140..250 m roofs + the module's textured far boxes + plaza paving; > 250 m (or ?far=1) a
//       < 1k-tri massing (walls, hips, gable, flat roofs, monitor).
// Coordinates: campus frame (x east, z south, y up), y 0 = plaza grade.
import {
  BoxGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Quaternion, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildWalc, WALC_SOLIDS, WALC_OUTER_RING, buildWalcInterior, rc } from './lib/g1-core-walc.js';
import { Buf, tex, std, rng } from './lib/common.js';
import { MATS, PROTO, buildUnderstory } from '../env/furniture.js';
import { buildWalkTrees } from '../env/trees.js';

const C = [71.0, -11.5], NEAR = 140, FAR = 250;
const PITCH = (7.5 + 28.1) / 7, PIERS = [...Array(8)].map((_, k) => -28.1 + k * PITCH); // colonnade pier lines
const BANDS_N = [-61.25, -50.2, -39.15], BANDS_S = [18.55, 29.6], WIDE = [[-28.9, -26.9], [1.9, 3.9]];
const PX0 = 22.8, PX1 = 44.0, PZ0 = -63.0, PZ1 = 36.0, YP = 0.015, YB = 0.022;

export async function build(G, zone) {
  const R = rng(4242);
  const walc = await buildWalc(G || {});
  const oldNear = walc.getObjectByName('near'), oldFar = walc.getObjectByName('far'), oldProps = walc.getObjectByName('props');
  const roofMeshes = walc.children.filter((c) => c.isMesh);
  oldProps.visible = false; // its 4 terrace lamps are re-instanced below with the plaza lamps
  oldFar.visible = false;

  // ================= materials =================
  const M = {
    pave: std({ map: tex('hifi/walc/pavers.jpg'), normalMap: tex('hifi/walc/pavers-n.jpg', { srgb: false }), normalScale: new Vector2(0.6, 0.6), roughness: 0.92 }),
    conc: std({ map: tex('hifi/walc/concrete.jpg'), roughness: 0.9 }),
    mulch: std({ map: tex('hifi/walc/mulch.jpg'), roughness: 1 }),
    lime: std({ map: tex('walk/walc/limestone-hifi.jpg'), color: 0xf4ecdc, roughness: 0.85 }),
  };
  const B = { pave: new Buf(M.pave), conc: new Buf(M.conc), mulch: new Buf(M.mulch), lime: new Buf(M.lime) };
  // horizontal quad / axis box helpers (Buf.q: CCW from the visible side)
  const hq = (b, x0, z0, x1, z1, y, s = 1) => b.q([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 1, 1, [[x0 * s, -z1 * s], [x1 * s, -z1 * s], [x1 * s, -z0 * s], [x0 * s, -z0 * s]]);
  const abox = (b, x0, y0, z0, x1, y1, z1, s = 1) => {
    hq(b, x0, z0, x1, z1, y1, s);
    b.q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], s, s); b.q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], s, s);
    b.q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], s, s); b.q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], s, s);
  };
  const site = [], siteSolids = [];

  // ================= plaza ground (kept to 250 m) =================
  hq(B.pave, PX0, PZ0, PX1, PZ1, YP, 1 / 2.4);
  const bands = [...BANDS_N.map((z) => [z - 0.3, z + 0.3]), ...PIERS.filter((z, k) => k > 0 && k < 7 && Math.abs(z - 2.9) > 1.2).map((z) => [z - 0.3, z + 0.3]), ...WIDE, ...BANDS_S.map((z) => [z - 0.3, z + 0.3]), [7.2, 7.8]];
  for (const [z0, z1] of bands) hq(B.conc, PX0 - 6.0, z0, PX1, z1, YB, 1 / 3); // bands run on across the planting strip line to the bike path (x ~17)
  // ================= west planting strip x 19.7..22.8 (curb 0.15, mulch, shrubs + grasses), broken at the bands =================
  const strip = [], gaps = [...BANDS_N.map((z) => [z - 0.6, z + 0.6]), [-28.9, -26.9], [1.9, 3.9], ...BANDS_S.map((z) => [z - 0.6, z + 0.6])].sort((a, b) => a[0] - b[0]);
  let za = PZ0;
  for (const [g0, g1] of [...gaps, [PZ1, PZ1]]) { if (g0 - za > 1) strip.push([za, g0]); za = g1; }
  const SX0 = 19.7, SX1 = 22.8;
  const beds = []; // understory planter segments
  for (const [z0, z1] of strip) {
    abox(B.conc, SX0, 0, z0, SX0 + 0.15, 0.15, z1, 1 / 3); abox(B.conc, SX1 - 0.15, 0, z0, SX1, 0.15, z1, 1 / 3);
    abox(B.conc, SX0 + 0.15, 0, z0, SX1 - 0.15, 0.15, z0 + 0.15, 1 / 3); abox(B.conc, SX0 + 0.15, 0, z1 - 0.15, SX1 - 0.15, 0.15, z1, 1 / 3);
    hq(B.mulch, SX0 + 0.15, z0 + 0.15, SX1 - 0.15, z1 - 0.15, 0.1, 1 / 2);
    const n = Math.max(1, Math.round((z1 - z0) / 9.0)); // grass clumps are ~2k tris per planter: keep the count down
    for (let i = 0; i < n; i++) beds.push({ x: (SX0 + SX1) / 2, z: z0 + ((i + 0.5) * (z1 - z0)) / n, yaw: Math.PI / 2, y: -0.47 });
    siteSolids.push([[SX0, z0], [SX1, z0], [SX1, z1], [SX0, z1]]);
  }
  // ================= curved beds in front of the colonnade (limestone seat wall 0.45, bulging west) =================
  const curved = [[-22.6, -13.4], [-7.4, 1.5]], XB1 = 43.8;
  for (const [z0, z1] of curved) {
    const N = 14, pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N, z = z0 + (z1 - z0) * t; pts.push([40.6 - 1.6 * Math.sin(Math.PI * t), z]); }
    const H = 0.45, T = 0.3;
    for (let i = 0; i < N; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      B.lime.q([ax, 0, az], [bx, 0, bz], [bx, H, bz], [ax, H, az], 0.6, 0.6);
      B.lime.q([bx + T, H, bz], [ax + T, H, az], [ax, H, az], [bx, H, bz], 0.6, 0.6); // top
      B.mulch.q([ax + T, 0.32, az], [XB1, 0.32, az], [XB1, 0.32, bz], [bx + T, 0.32, bz], 0.5, 0.5);
    }
    // north / south return walls
    for (const [z, d] of [[z0, 1], [z1, -1]]) { const x0 = 40.6; abox(B.lime, x0, 0, d > 0 ? z : z - T, XB1, H, d > 0 ? z + T : z, 0.6); }
    for (let z = z0 + 2.0; z < z1 - 1.0; z += 4.6) beds.push({ x: 41.9, z, yaw: Math.PI / 2, y: -0.22 });
    siteSolids.push([[39.0, z0], [XB1, z0], [XB1, z1], [39.0, z1]]);
  }
  // ================= tree beds (x ~31) and the two long beds south of the colonnade =================
  const TREES = [[31.3, -57.0, 0.82], [31.5, -46.6, 0.8], [31.2, -34.9, 0.82], [31.0, -11.2, 0.55], [31.1, 9.9, 0.58], [31.3, 33.4, 0.8]]; // round 2: Apple aerials show full ~8 m crowns
  const rectBed = (x0, z0, x1, z1, h = 0.4, plants = true, step = 5.0) => {
    abox(B.lime, x0, 0, z0, x0 + 0.25, h, z1, 0.6); abox(B.lime, x1 - 0.25, 0, z0, x1, h, z1, 0.6);
    abox(B.lime, x0 + 0.25, 0, z0, x1 - 0.25, h, z0 + 0.25, 0.6); abox(B.lime, x0 + 0.25, 0, z1 - 0.25, x1 - 0.25, h, z1, 0.6);
    hq(B.mulch, x0 + 0.25, z0 + 0.25, x1 - 0.25, z1 - 0.25, h - 0.08, 0.5);
    if (plants) { const along = x1 - x0 > z1 - z0, L = along ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / step)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; beds.push(along ? { x: x0 + t * (x1 - x0), z: (z0 + z1) / 2, yaw: 0, y: h - 0.6 } : { x: (x0 + x1) / 2, z: z0 + t * (z1 - z0), yaw: Math.PI / 2, y: h - 0.6 }); } }
    siteSolids.push([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  };
  for (const [x, z] of TREES) rectBed(x - 1.4, z - 1.4, x + 1.4, z + 1.4, 0.35, false);
  rectBed(30.4, 12.6, 33.2, 16.6); rectBed(30.4, 19.4, 33.2, 28.4);
  // north side (2018 photo): grass bed along the north wall + limestone block planters at the NW corner
  rectBed(46.0, -60.4, 98.0, -58.2, 0.3, true, 13.0);
  for (const [x, z] of [[27.5, -66.5], [34.5, -66.0], [41.0, -65.0]]) rectBed(x - 0.8, z - 0.8, x + 0.8, z + 0.8, 0.75, x !== 34.5);
  // ================= limestone bench blocks on the band ends =================
  const benchZ = [...BANDS_N, ...PIERS.slice(1, 6), ...BANDS_S];
  // rock-faced (split-face) Indiana limestone block 1.9 x 0.42 x 0.38 m: each long / end face is a jittered grid (borders kept
  // straight so the faces close), with a honed 2.0 x 0.5 m cap slab 0.38..0.45 on top (Apple Maps / campus photos)
  const rockFace = (b, P, nu, nv) => { // P(u, v, out) -> point on a face, u/v in 0..1, out = outward offset
    const g = [];
    for (let j = 0; j <= nv; j++) { g.push([]); for (let i = 0; i <= nu; i++) { const edge = i === 0 || j === 0 || i === nu || j === nv; g[j].push(P(i / nu, j / nv, edge ? 0 : 0.012 + R() * 0.03)); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) b.q(g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i], 0.6, 0.6);
  };
  const bench = (cx, cz) => {
    const x0 = cx - 0.95, x1 = cx + 0.95, z0 = cz - 0.21, z1 = cz + 0.21, H0 = 0.38;
    rockFace(B.lime, (u, v, o) => [x0 + (x1 - x0) * u, H0 * v, z1 + o], 6, 2);
    rockFace(B.lime, (u, v, o) => [x1 - (x1 - x0) * u, H0 * v, z0 - o], 6, 2);
    rockFace(B.lime, (u, v, o) => [x1 + o, H0 * v, z1 - (z1 - z0) * u], 2, 2);
    rockFace(B.lime, (u, v, o) => [x0 - o, H0 * v, z0 + (z1 - z0) * u], 2, 2);
    abox(B.lime, cx - 1.0, H0, cz - 0.25, cx + 1.0, 0.45, cz + 0.25, 0.6);
    siteSolids.push([[cx - 1, cz - 0.25], [cx + 1, cz - 0.25], [cx + 1, cz + 0.25], [cx - 1, cz + 0.25]]);
  };
  for (const z of benchZ) for (const x of [24.4, 37.6]) bench(x, z);
  for (const z of PIERS.slice(1, 6)) if (Math.abs(z + 11.2) > 2.5) bench(32.2, z);

  const ground = new Group(); ground.name = 'walc_site_ground';
  for (const k of ['pave', 'conc']) { const m = B[k].mesh(); m.castShadow = false; ground.add(m); }
  const props = new Group(); props.name = 'walc_site_props';
  for (const k of ['mulch', 'lime']) props.add(B[k].mesh());

  // ================= instanced furniture: lamps, racks, bikes =================
  const inst = (proto, items) => {
    const out = [], Q = new Quaternion(), E = new Euler(), Mx = new Matrix4(), P = new Vector3(), S = new Vector3();
    for (const [key, geos] of Object.entries(proto)) {
      const geo = mergeGeometries(geos.map((g) => { const c = g.index ? g.toNonIndexed() : g.clone(); for (const a of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(a)) c.deleteAttribute(a); if (!c.attributes.uv) c.setAttribute('uv', new Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2)); return c; }));
      const m = new InstancedMesh(geo, MATS[key](), items.length); m.castShadow = m.receiveShadow = true;
      items.forEach((it, i) => { E.set(0, it.yaw || 0, 0); Q.setFromEuler(E); Mx.compose(P.set(it.x, it.y ?? 0, it.z), Q, S.setScalar(it.s || 1)); m.setMatrixAt(i, Mx); if (key === 'tint') m.setColorAt(i, it.color || new Color(0x884422)); });
      m.instanceMatrix.needsUpdate = true; out.push(m);
    }
    return out;
  };
  const lamps = [];
  for (const z of [-61.25, -50.2, -39.15, -28.1, 7.5, 18.55, 29.6]) lamps.push({ x: 23.3, z: z + 0.9 }, { x: 38.6, z: z + 0.9 });
  for (const z of [-25.5, -15.4, -5.2, 5.0]) lamps.push({ x: 44.6, z, y: 0.24 }); // terrace lamps (module positions)
  const racks = [], bikes = [];
  for (const [x, za, zb] of [[40.0, -47.2, -41.2], [40.2, 26.2, 31.0]]) for (let z = za; z <= zb; z += 0.9) { racks.push({ x, z, yaw: Math.PI / 2 }); if (R() < 0.5) bikes.push({ x: x + 0.05, z, yaw: Math.PI / 2, color: new Color().setHSL(R(), 0.45, 0.32) }); }
  props.add(...inst(PROTO.lamp, lamps), ...inst(PROTO.rack, racks), ...inst(PROTO.bike, bikes));
  // ornamental grasses + shrubs (season-aware, shared understory builder)
  const under = new Group(); under.name = 'walc_understory';
  for (const yLevel of [...new Set(beds.map((b) => b.y))]) { const u = buildUnderstory(G || {}, zone || {}, beds.filter((b) => b.y === yLevel)); u.position.y = yLevel; under.add(u); }
  props.add(under);
  // trees (honey locusts, shared walk-tree builder; its own 3 LODs)
  const trees = buildWalkTrees({ props: TREES.map(([x, z, s]) => ({ x, z, y: 0.3, sp: 'locust', scale: s })) });
  props.add(trees);
  for (const [x, z] of TREES) siteSolids.push([[x - 0.3, z - 0.3], [x + 0.3, z - 0.3], [x + 0.3, z + 0.3], [x - 0.3, z + 0.3]]);

  // ================= far LOD (> 250 m): closed massing, < 1k tris =================
  const FM = {
    wall: oldFar.children[0]?.material || std({ color: 0x8c6657, roughness: 0.9 }),
    roof: std({ color: 0xb4644c, roughness: 0.85 }), flat: std({ color: 0x585b5e, roughness: 0.9 }), stone: std({ color: 0xd8cfbb, roughness: 0.9 }),
  };
  const F = { wall: new Buf(FM.wall), roof: new Buf(FM.roof), flat: new Buf(FM.flat), stone: new Buf(FM.stone) };
  const RING = [[43.4, -54.5], [98.9, -54.5], [98.9, -36.4], [99.9, -36.4], [99.9, -21.75], [95.9, -21.75], [95.9, 0.9], [99.9, 0.9], [99.9, 16.25], [98.9, 16.25], [98.9, 28.6],
    [63.4, 28.6], [59.0, 33.3], [48.9, 33.3], [44.5, 28.6], [43.5, 28.6], [43.5, 7.5], [48.4, 7.5], [48.4, -28.1], [46.0, -28.1], [46.0, -35.0], [43.4, -35.0]];
  const TOP = 16.55, YE = 17.0, SL = 0.42, YF = 16.2;
  for (let i = 0; i < RING.length; i++) { // ring is clockwise seen from above in x-east/z-south -> outward normal = (dz, -dx) flipped; let Buf decide via order
    const [ax, az] = RING[i], [bx, bz] = RING[(i + 1) % RING.length], L = Math.hypot(bx - ax, bz - az), low = ax > 95 && bx > 95 && az > -21.8 && bz < 1;
    const top = low ? 7.2 : TOP;
    F.wall.q([bx, 0, bz], [ax, 0, az], [ax, top, az], [bx, top, bz], 1, 1, [[0, 0], [L / PITCH, 0], [L / PITCH, top / 5.2], [0, top / 5.2]]);
  }
  const hip = (X0, X1, Z0, Z1) => { // eave rectangle -> hipped roof (ridge along x)
    const hd = (Z1 - Z0) / 2, zc = (Z0 + Z1) / 2, ry = YE + SL * hd, a = [X0, YE, Z0], b = [X1, YE, Z0], c = [X1, YE, Z1], d = [X0, YE, Z1], r0 = [X0 + hd, ry, zc], r1 = [X1 - hd, ry, zc];
    F.roof.q(b, a, r0, r1, 0.1, 0.1); F.roof.q(d, c, r1, r0, 0.1, 0.1); F.roof.tri(a, d, r0, [0, 0], [1, 0], [0.5, 1]); F.roof.tri(c, b, r1, [0, 0], [1, 0], [0.5, 1]);
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) F.stone.q([p[0], TOP, p[2]], [q[0], TOP, q[2]], [q[0], YE, q[2]], [p[0], YE, p[2]]); // fascia / soffit edge, both windings cheap enough
    F.roof.q(a, b, c, d, 0.1, 0.1); // underside (soffit) so it is closed from below
  };
  hip(41.4, 101.0, -56.05, -33.0); hip(41.5, 101.0, 5.45, 30.55);
  { // west bar gable over the colonnade: eave x 45.2 @ 16.0, ridge x 54.4, east edge x 60.3
    const yr = 16.0 + 0.41 * (54.4 - 45.2), ye = yr - 0.41 * (60.3 - 54.4), zn = -44.5, zs = 18.0;
    F.roof.q([45.2, 16.0, zn], [45.2, 16.0, zs], [54.4, yr, zs], [54.4, yr, zn], 0.1, 0.1); F.roof.q([60.3, ye, zs], [60.3, ye, zn], [54.4, yr, zn], [54.4, yr, zs], 0.1, 0.1);
  }
  hq(F.flat, 60.3, -33.0, 89.5, 5.45, YF); hq(F.flat, 89.5, -33.0, 99.9, -27.6, YF); hq(F.flat, 89.5, -27.6, 99.9, 7.5, 7.2); hq(F.flat, 89.5, 7.5, 99.9, 16.25, YF);
  F.flat.q([44.5, 16.05, 28.6], [48.9, 16.05, 33.3], [59.0, 16.05, 33.3], [63.4, 16.05, 28.6]); F.flat.q([44.5, 16.05, 28.6], [63.4, 16.05, 28.6], [63.4, 16.05, 30.0], [44.5, 16.05, 30.0]);
  abox(F.flat, 64.3, YF, -24.2, 75.9, 19.4, 3.6, 0.1); // glazed monitor (dark)
  hq(F.stone, PX0, PZ0, PX1, PZ1, 0.01, 0.1); // plaza (one light quad)
  const farG = new Group(); farG.name = 'walc_far';
  for (const b of Object.values(F)) { if (!b.p.length) continue; const m = b.mesh(); m.castShadow = true; farG.add(m); }
  for (const m of farG.children) m.material.side = 2; // DoubleSide: the massing is viewed only from outside but the winding above is not audited

  // ================= assemble + LOD pump =================
  const int = buildWalcInterior(); // walk-in interior (terrazzo concourse, cafe, Room 1055, atrium stairs, Reading Room 2001)
  // already built: hand only its visibility to the loader (shown inside the interiorBoxes or within `show` m of them)
  const interior = { group: int.group, show: 45 }; // 60 -> 45 (world perf)
  const group = new Group(); group.name = 'walc';
  group.add(walc, ground, props, farG, int.group); farG.visible = false;
  const forceFar = typeof location !== 'undefined' && new URLSearchParams(location.search).get('far') === '1';
  let level = -1;
  const setLevel = (l) => {
    if (l === level) return; level = l;
    walc.visible = l < 2; oldNear.visible = l === 0; oldFar.visible = l === 1; props.visible = l === 0; ground.visible = l < 2; farG.visible = l === 2;
    if (!interior.owned) int.group.visible = l === 0; // (hifi/hotspots.js lazy-interior visibility owns it when it takes `interior`)
    for (const m of roofMeshes) m.visible = l < 2;
  };
  setLevel(forceFar ? 2 : 0);
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.position.set(C[0], -5, C[1]);
  pump.onBeforeRender = (r, sc, camera) => {
    const d = Math.hypot(camera.position.x - C[0], camera.position.z - C[1]), h = 10;
    let l = forceFar ? 2 : d > FAR + (level === 2 ? -h : h) ? 2 : d > NEAR + (level >= 1 ? -h : h) ? 1 : 0;
    setLevel(l);
    if (l === 0 && trees.update) trees.update(camera);
  };
  group.add(pump);

  // ================= stats =================
  const triCount = (o) => { let t = 0; o.traverse((m) => { if (!m.isMesh || !m.geometry) return; const g = m.geometry, n = g.index ? g.index.count / 3 : g.attributes.position.count / 3; t += m.isInstancedMesh ? n * m.count : n; }); return t; };
  const draws = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh && m !== pump && !(m.isInstancedMesh && m.count === 0)) n++; }); return n; }; // empty instanced meshes are skipped by three
  const stats = {
    tris: Math.round(triCount(walc) - triCount(oldFar) - triCount(oldProps) + triCount(ground) + triCount(props) + triCount(int.group)),
    trisMid: Math.round(roofMeshes.reduce((s, m) => s + triCount(m), 0) + triCount(oldFar) + triCount(ground)),
    trisFar: Math.round(triCount(farG)),
    drawsNear: roofMeshes.length + draws(oldNear) + draws(ground) + draws(props) + draws(int.group), drawsFar: farG.children.length,
    split: { building: Math.round(triCount(oldNear) + roofMeshes.reduce((s, m) => s + triCount(m), 0)), ground: Math.round(triCount(ground)), trees: Math.round(triCount(trees)), under: Math.round(triCount(under)), interior: Math.round(triCount(int.group)) },
  };
  // hollow enterable shell: footprints keeps the OSM massing (way/508846031) replaced; clear pads keep campus grass out of the
  // plaza (from the bike-path planting strip east) and the building footprint. No floor hook: the deck / slabs are boxes.
  return {
    id: 'walc', group, footprints: [WALC_OUTER_RING],
    solids: [...WALC_SOLIDS, ...siteSolids, ...int.solids], boxes: int.boxes, interiorBoxes: int.interiorBoxes, lights: int.lights, navOpen: int.navOpen,
    clear: [rc(19.7, -67, 45.5, 37), rc(40.5, -58, 102.9, 36.3)], update: undefined, stats, interior,
  };
}
