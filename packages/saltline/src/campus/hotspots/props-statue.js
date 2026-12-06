// "The Boilermaker" (Jon Hair, 2005): 18 ft bronze blacksmith in a hard hat hammering a plate on an anvil, on a black polished
// granite pedestal at John R. Wooden Dr, between Ross-Ade Stadium and Mollenkopf / the Football Performance Complex.
// build(G, zone) -> { id, group, solids, update, stats }. Campus frame: x east, z south, y up (site kept flat at y = 0).
// Figure: MakeHuman (CC0) base mesh + clothes, posed in Blender (tools/g7-statue-build.py), packed by tools/g7-statue-pack.mjs
// into public/campus/hifi/props-statue/statue.glb (near, ~64k tris) and statue-far.glb (2.6k tris), meshopt-compressed.
// Site: pedestal, gravel pad, crescent mulch bed with round shrubs, sidewalks, railings, twin-head street light, plaque - in code.
// Sources and measurements: docs/hifi/g7-extras-statue.md. Near/far swap at 200 m (?far=1 forces far).
import { BoxGeometry, Box3, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { BASE, Buf, std, fillPoly, ribbon } from './lib/common.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTex, tube, vCyl, blob, rBox } from './lib/g7-extras-kit.js';
import { fetchAhead, takeAhead } from '../hifi/ahead.js';

const ID = 'props-statue';
const C = [-256.8, -818.0];                        // pedestal centre (OSM/aerial/Mapillary, docs)
const F = [0.914, 0.406];                          // facing ESE (bearing ~114 deg), toward the lower plaza
const Lf = [F[1], -F[0]];                          // the figure's left (NNE)
const YAW = Math.atan2(F[0], F[1]);                // three.js yaw that turns local +z into F
const FAR = 200;
const W = (u, v) => [C[0] + F[0] * u + Lf[0] * v, C[1] + F[1] * u + Lf[1] * v];   // pedestal frame -> world xz

// pedestal profile (m): [y, half-length along F, half-width, corner chamfer]; flared truncated pyramid + vertical band + cap slab
const PS = 1.12;   // plan scale: the pedestal top has to carry the heroic (7.1 m) figure and the big anvil with room to stand around it
const ps = (rows) => rows.map(([y, u, v, c]) => [y, u * PS, v * PS, c * PS]);
const PLINTH = ps([[0, 2.35, 1.95, 0.4], [0.16, 2.35, 1.95, 0.4]]);
const BODY = ps([[0.16, 2.12, 1.72, 0.36], [1.42, 1.84, 1.44, 0.3], [1.86, 1.84, 1.44, 0.3]]);
const CAP = ps([[1.86, 1.94, 1.54, 0.32], [2.0, 1.94, 1.54, 0.32]]);
const TOP = 2.0;

const oct = (hu, hv, ch) => [[hu, -hv + ch], [hu, hv - ch], [hu - ch, hv], [-hu + ch, hv], [-hu, hv - ch], [-hu, -hv + ch], [-hu + ch, -hv], [hu - ch, -hv]].map(([u, v]) => W(u, v));
// quad with its normal forced away from the pedestal axis
function oq(buf, a, b, c, d, col) {
  const n = [(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), 0, (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])];
  const m = [(a[0] + c[0]) / 2 - C[0], (a[2] + c[2]) / 2 - C[1]];
  if (n[0] * m[0] + n[2] * m[1] < 0) buf.q(b, a, d, c, 1, 1, undefined, col); else buf.q(a, b, c, d, 1, 1, undefined, col);
}
// loft a stack of chamfered rectangles; top cap at the last level
function loft(buf, levels, cap = true) {
  for (let k = 0; k + 1 < levels.length; k++) {
    const [y0, ...s0] = levels[k], [y1, ...s1] = levels[k + 1], r0 = oct(...s0), r1 = oct(...s1);
    if (y1 - y0 < 1e-4) continue;
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; oq(buf, [r0[i][0], y0, r0[i][1]], [r0[j][0], y0, r0[j][1]], [r1[j][0], y1, r1[j][1]], [r1[i][0], y1, r1[i][1]]); }
  }
  if (cap) { const [y, ...s] = levels[levels.length - 1]; fillPoly(buf, oct(...s), y, 0.5); }
}
// horizontal ledge ring between two octagons at height y (cap overhang underside / plinth top)
function ledge(buf, sIn, sOut, y) {
  const a = oct(...sIn), b = oct(...sOut);
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; buf.q([a[i][0], y, a[i][1]], [b[i][0], y, b[i][1]], [b[j][0], y, b[j][1]], [a[j][0], y, a[j][1]]); }
}

function speckle(base, dots, n = 2600, sz = 2.2) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) { g.fillStyle = dots[(R() * dots.length) | 0]; const r = sz * (0.5 + R()); g.fillRect(R() * w, R() * h, r, r * (0.6 + R() * 0.8)); }
  });
}

// round clipped shrub: octahedron subdivided twice, radius jitter is a smooth function of direction (so welded normals are smooth)
const OCT_V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], OCT_F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
function bush(buf, p, r, ry, col, ph) {
  const nrm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, mid = (a, b) => nrm([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  let tris = OCT_F.map((f) => f.map((i) => OCT_V[i]));
  for (let k = 0; k < 2; k++) tris = tris.flatMap(([a, b, c]) => { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]; });
  const out = (v) => { const j = 1 + 0.09 * Math.sin(v[0] * 5.1 + ph) * Math.sin(v[2] * 4.3 + ph * 1.7) + 0.05 * Math.sin(v[1] * 7 + ph); return [p[0] + v[0] * r * j, p[1] + Math.max(v[1], -0.55) * ry * j, p[2] + v[2] * r * j]; };
  const z = [0, 0];
  for (const [a, b, c] of tris) buf.tri(out(a), out(b), out(c), z, z, z, col);
}

function bronzeMat() { return new MeshStandardMaterial({ color: 0x1d1510, metalness: 0.5, roughness: 0.4, envMapIntensity: 0.75 }); }

async function loadGlb(url) {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
  const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
  const bytes = takeAhead(url); // asked for when the builds started (hifi/ahead.js), not only now
  if (bytes) { try { return (await ld.parseAsync(await bytes, url.slice(0, url.lastIndexOf('/') + 1))).scene; } catch { /* the ordinary load */ } }
  return (await ld.loadAsync(url)).scene;
}

const GLB = BASE + 'hifi/props-statue/';
/** The two models `build` waits for, asked for when the builds start (hifi/ahead.js) rather than when this one's turn comes. */
export function ahead() { fetchAhead(GLB + 'statue.glb'); fetchAhead(GLB + 'statue-far.glb'); }

// procedural stand-in (figure frame: +z forward, +x his left, y up from the pedestal top) used if the GLB fails to load
function standIn(mat) {
  const b = new Buf(mat), P = (x, y, z) => [x, y, z];
  tube(b, P(0.72, 0.3, 0.93), P(0.35, 2.5, 0.2), 0.26, 8, true); tube(b, P(-0.72, 0.3, -0.93), P(-0.35, 2.5, -0.1), 0.26, 8, true);
  tube(b, P(0, 2.5, 0), P(0, 4.0, 0.55), 0.55, 10, true); blob(b, P(0, 4.5, 0.85), 0.32, 0.36, 0.32);
  vCyl(b, 0, 0.85, 0.5, 4.72, 4.76, 14); blob(b, P(0, 4.78, 0.85), 0.36, 0.22, 0.38);
  tube(b, P(-0.45, 4.0, 0.45), P(-0.2, 4.7, 1.2), 0.15, 8, true); tube(b, P(-0.2, 4.7, 1.2), P(0, 5.25, 1.48), 0.13, 8, true);
  rBox(b, 0.1, 1.55, 0.1, 0.32, 0, 5.15, 5.45); tube(b, P(0.5, 4.0, 0.45), P(0.72, 2.4, 1.5), 0.14, 8, true);
  rBox(b, 0.3, 1.45, 0.42, 0.38, 0, 0, 1.7); rBox(b, 0.3, 1.45, 0.8, 0.22, 0, 1.7, 2.3);
  return b.mesh();
}

function lodPump(near, far) {
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.name = 'statue-lod-pump'; pump.position.set(C[0], 0.5, C[1]);
  const force = typeof location !== 'undefined' && /[?&]far=1/.test(location.search);
  pump.onBeforeRender = (r, sc, cam) => { const d = Math.hypot(cam.position.x - C[0], cam.position.z - C[1]), f = force || d > FAR + (far.visible ? -10 : 0); far.visible = f; near.visible = !f; };
  return pump;
}

// team world: terrain-aware placement. The site sits on the upper terrace (~11.5 m) above the Mollenkopf/FPC forecourt (~6.6 m);
// the loader's generic lift flattened the module's whole 30 m bbox to the pedestal height, burying the west half of the FPC
// pavilion front. Now only a disc under the pad/bed/shrubs is flattened; walks and railings drape on the terrain.
const dense = (pts, step = 2) => { const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };
function drape(obj, T) { // add the terrain height to every vertex (world xz: the group sits at the origin)
  obj.traverse((o) => { const p = o.isMesh && o.geometry?.attributes?.position; if (!p) return; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + T.heightAt(p.getX(i), p.getZ(i))); p.needsUpdate = true; o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere(); });
}

export async function build(G = {}, zone) {
  const T = G.terrain && !G.terrain.flat ? G.terrain : null;   // team world
  const Y0 = T ? T.footprintBaseY(oct(...PLINTH[0].slice(1))) : 0;
  if (T && T.flattenPoly) { const d = []; for (let a = 0; a < 360; a += 15) { const q = (a * Math.PI) / 180; d.push([C[0] + 0.4 + Math.cos(q) * 10.2, C[1] + 0.3 + Math.sin(q) * 10.2]); } T.flattenPoly(d, Y0, 4); }
  const group = new Group(); group.name = ID;
  const near = new Group(), far = new Group(); near.name = 'statue-near'; far.name = 'statue-far'; far.visible = false;
  const ground = new Group(); ground.name = 'statue-ground';
  group.add(ground, near, far);

  const granite = std({ color: 0x0d0d10, roughness: 0.14, metalness: 0.05, envMapIntensity: 1.6 });
  const granitePol = std({ color: 0x141418, roughness: 0.08, metalness: 0.05, envMapIntensity: 2.0 });
  const bronze = bronzeMat();
  const B = {
    granite: new Buf(granite), cap: new Buf(granitePol),
    gravel: new Buf(std({ map: speckle('#8d8a84', ['#6f6c67', '#a9a59e', '#5a5753', '#b9b4aa', '#7d766d'], 5200, 2.6), roughness: 0.95 })),
    mulch: new Buf(std({ map: speckle('#6b4a30', ['#4f3420', '#8a6440', '#3d281a', '#a07a52', '#5e3f27'], 5200, 3.2), roughness: 1 })),
    walk: new Buf(std({ map: speckle('#b9b5ad', ['#aaa69e', '#c6c2ba', '#a19d95'], 1400, 1.6), roughness: 0.9 })),
    shrub: new Buf(std({ vertexColors: true, roughness: 0.92 }), true),
    metal: new Buf(std({ color: 0x1c1d1f, roughness: 0.5, metalness: 0.6 })),
    pole: new Buf(std({ color: 0x5b5e60, roughness: 0.55, metalness: 0.5 })),
    lens: new Buf(std({ color: 0xf2f0e6, emissive: 0x6a6658, roughness: 0.3 })),
    plaque: new Buf(new MeshStandardMaterial({ color: 0x7a5a32, metalness: 0.85, roughness: 0.35 })),
  };

  // --- pedestal (near): plinth, flared body, vertical band, overhanging polished cap; plaque on the front face
  loft(B.granite, PLINTH, false); ledge(B.granite, BODY[0].slice(1), PLINTH[1].slice(1), PLINTH[1][0]);
  loft(B.granite, BODY, false); loft(B.cap, CAP, true); ledge(B.cap, BODY[2].slice(1), CAP[0].slice(1), CAP[0][0]);
  {
    const w = W(BODY[2][1] + 0.012, 0);   // rBox with YAW: local x = his left (Lf), local z = facing (F)
    rBox(B.plaque, w[0], w[1], 0.5, 0.015, YAW, 1.5, 1.8);
  }
  // --- ground (Esri aerial): round gravel pad (~5 m) around the pedestal, crescent mulch band N-E-S lined with shrubs on both edges
  const PAD = [C[0] + 0.4, C[1] + 0.3], RIN = 5.0, A0 = -72, A1 = 116;
  const padRing = []; for (let a = 0; a < 360; a += 12) { const q = (a * Math.PI) / 180; padRing.push([PAD[0] + Math.cos(q) * (RIN + 0.05), PAD[1] + Math.sin(q) * (RIN + 0.05)]); }
  fillPoly(B.gravel, padRing, 0.06, 0.5);
  const rOut = (a) => RIN + 0.9 + 3.7 * Math.sin(Math.PI * Math.min(1, Math.max(0, (a - A0) / (A1 - A0)))) ** 0.7;
  const at = (a, r) => { const q = (a * Math.PI) / 180; return [PAD[0] + Math.cos(q) * r, PAD[1] + Math.sin(q) * r]; };
  const bed = [];
  for (let a = A0; a <= A1; a += 6) bed.push(at(a, rOut(a)));
  for (let a = A1; a >= A0; a -= 6) bed.push(at(a, RIN - 0.1));
  fillPoly(B.mulch, bed, 0.045, 0.5);
  ribbon(B.walk, dense([[-258.9, -800.5], [-259.8, -804.3], [-268.5, -840.0]]), 2.7, 0.035, 0.5);   // John R. Wooden Dr east sidewalk (OSM 1073224742)
  ribbon(B.walk, dense([[-261.0, -804.3], [-240.7, -803.9], [-232.3, -803.8]]), 2.4, 0.034, 0.5);  // footway east to the plaza stairs (OSM 945019084)
  ribbon(B.walk, dense([[-252.0, -827.7], [-245.1, -821.0], [-237.0, -816.2], [-228.8, -812.8]]), 2.0, 0.033, 0.5); // curved path (OSM 945019085)
  // --- round clipped shrubs lining both edges of the crescent (spacing ~1.3 m)
  const R = (() => { let s = 99; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const green = () => { const k = 0.75 + R() * 0.4; return [0.085 * k, 0.16 * k, 0.055 * k]; };
  const shrub = (p, s) => bush(B.shrub, [p[0], s * 0.72, p[1]], s, s * 0.8, green(), R() * 10);
  for (let a = A0 + 6; a <= A1; a += 15) shrub(at(a, RIN + 0.45), 0.42 + R() * 0.12);
  for (let a = A0 + 4; a <= A1 - 2; a += 8.5) shrub(at(a, rOut(a) - 0.5), 0.46 + R() * 0.14);
  // --- black railings along the footway where it meets the stairs down to the plaza
  for (const side of [-1.35, 1.35]) {
    const z = -803.9 + side, x0 = -247, x1 = -236;
    tube(B.metal, [x0, 1.05, z], [x1, 1.05, z], 0.03, 6); tube(B.metal, [x0, 0.55, z], [x1, 0.55, z], 0.018, 6);
    for (let x = x0; x <= x1 + 1e-6; x += 1.375) tube(B.metal, [x, 0.03, z], [x, 1.08, z], 0.025, 6);
  }
  // --- twin shoebox street light WSW of the pedestal, at the sidewalk edge
  const LP = [-260.9, -815.6];
  vCyl(B.pole, LP[0], LP[1], 0.16, 0, 0.5, 10); vCyl(B.pole, LP[0], LP[1], 0.1, 0.5, 8.6, 10, undefined, 0.065);
  for (const s of [-1, 1]) {
    const dx = F[0] * s, dz = F[1] * s;
    tube(B.pole, [LP[0], 8.45, LP[1]], [LP[0] + dx * 0.75, 8.5, LP[1] + dz * 0.75], 0.045, 6);
    rBox(B.pole, LP[0] + dx * 1.05, LP[1] + dz * 1.05, 0.24, 0.34, YAW, 8.38, 8.6);
    rBox(B.lens, LP[0] + dx * 1.05, LP[1] + dz * 1.05, 0.2, 0.3, YAW, 8.35, 8.38);
  }

  const mk = (k, parent) => { const b = B[k]; if (!b.tris) return 0; parent.add(b.mesh()); return b.tris; };
  let trisGround = 0, trisNear = 0, trisFar = 0;
  for (const k of ['gravel', 'mulch', 'walk']) trisGround += mk(k, ground);
  for (const k of ['granite', 'cap', 'metal', 'pole', 'lens', 'plaque']) trisNear += mk(k, near);
  { // shrubs: weld + smooth normals so the low-poly blobs read as clipped round shrubs, not facets
    const m = B.shrub.mesh(), g = m.geometry; g.deleteAttribute('normal'); g.deleteAttribute('uv');
    m.geometry = mergeVertices(g, 1e-4); m.geometry.computeVertexNormals(); g.dispose(); near.add(m); trisNear += B.shrub.tris;
  }

  // --- far pedestal: one octagonal loft
  const fb = new Buf(granite); loft(fb, [PLINTH[0], BODY[0], BODY[1], ps([[2.0, 1.9, 1.5, 0.3]])[0]], true);
  far.add(fb.mesh()); trisFar += fb.tris;
  const fp = new Buf(B.pole.mat); vCyl(fp, LP[0], LP[1], 0.12, 0, 8.6, 6); far.add(fp.mesh()); trisFar += fp.tris;

  // --- the bronze figure (near + far GLB); figure frame -> on the pedestal top, centred, facing F
  const place = (obj, off) => { const g = new Group(); g.position.set(C[0], TOP, C[1]); g.rotation.y = YAW; obj.position.set(-off[0], 0, -off[1]); g.add(obj); return g; };
  const prep = (scene) => { let n = 0; scene.traverse((o) => { if (o.isMesh) { o.material = bronze; o.castShadow = o.receiveShadow = true; const g = o.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return n; };
  let source = 'glb', off = [0, 0];
  try {
    const [sn, sf] = await Promise.all([loadGlb(GLB + 'statue.glb'), loadGlb(GLB + 'statue-far.glb')]);
    const bb = new Box3().setFromObject(sn); off = [(bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2];
    trisNear += prep(sn); trisFar += prep(sf);
    near.add(place(sn, off)); far.add(place(sf, off));
  } catch (e) {
    console.warn('[props-statue] statue GLB unavailable, using the procedural stand-in:', e?.message || e);
    source = 'stand-in'; off = [0.3, 0.3];
    const s0 = standIn(bronze), s1 = s0.clone();
    trisNear += s0.geometry.index ? s0.geometry.index.count / 3 : s0.geometry.attributes.position.count / 3; trisFar += s0.geometry.attributes.position.count / 3;
    near.add(place(s0, off)); far.add(place(s1, off));
  }
  group.add(lodPump(near, far));
  if (T) { // team world: ground pieces and railings drape; pedestal, figure, shrubs and light stand on the flattened pad at Y0
    drape(ground, T);
    for (const ch of near.children) if (ch.isMesh && ch.material === B.metal.mat) drape(ch, T); else ch.position.y += Y0;
    for (const ch of far.children) ch.position.y += Y0;
  }

  const solids = [oct(...PLINTH[0].slice(1)), [[LP[0] - 0.18, LP[1] - 0.18], [LP[0] + 0.18, LP[1] - 0.18], [LP[0] + 0.18, LP[1] + 0.18], [LP[0] - 0.18, LP[1] + 0.18]]];
  const draws = (g) => { let n = 0; g.traverse((o) => { if (o.isMesh && o.name !== 'statue-lod-pump') n++; }); return n; };
  return {
    id: ID, group, solids, terrainAware: !!T,
    update() {},
    stats: { tris: trisGround + trisNear, trisFar: trisGround + trisFar, drawsNear: draws(ground) + draws(near), drawsFar: draws(ground) + draws(far), source, centre: C },
  };
}
