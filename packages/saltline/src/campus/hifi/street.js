// Street layer for the high-fidelity map: OSM street furniture (zone.street: lamps, benches, bins, bike racks, signals,
// stop signs, picnic tables, bus shelters, blue-light phones, hydrants, flagpoles, drinking fountains) as instanced code
// geometry, plus ground markings (road centre/edge lines, crosswalk bars at OSM crossing nodes, sports pitch surfaces and
// lines from zone.fields) and water surfaces from zone.areas. Anything inside a hotspot (hotspotCovers) is left to the module.
// Positions are real OSM nodes; orientation is derived from the nearest path/road segment.
// opts.terrain (campus/terrain.js): furniture stands on terrain.heightAt; markings are subdivided (<= 3 m pieces, pitch fills
// < 4 m edges) and draped 0.025 m above the terrain with terrain normals; water sits flat at its footprint's terrain base.
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Points, Quaternion, ShapeUtils, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PROTO, MATS } from '../env/furniture.js';
import { addLampLights, haloGeometry, haloMaterial, lampLit, lampMaterial } from './night.js';

const WALKS = new Set(['footway', 'pedestrian', 'path', 'cycleway']);
const HALF = { service: 2.4, residential: 3.6, unclassified: 3.2, tertiary: 4, secondary: 4.5, primary: 5, primary_link: 3, secondary_link: 3, tertiary_link: 3 };
const CENTRE = new Set(['residential', 'unclassified', 'tertiary', 'secondary', 'primary']);
const G16 = 16;
// frame-rate (same pixels, fewer draws): water and the merged street furniture are drawn in bigger tiles, so a view holds
// fewer of them. Both are opaque, one material each, so the tile size only changes how many draws cover the same triangles.
// ?watertile=512 / ?furntile=512 and ?bake=1 keep the old tiles
const QS = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
const BAKE = QS ? QS.get('bake') === '1' : false;
const WATER_TOL = 0.05; // big draped water: max height error of a triangle (m)
const WATER_TILE = BAKE || QS?.get('watertile') === '512' ? 512 : 2048; // water culling tile size (m; was 256, then 512)
const POND_TOL = 0.35; // a pond whose terrain spans more than this (m) is draped instead of drawn level

// terrain height range under a ring: its corners plus a grid of interior points (about 60 samples)
function pondSpread(TR, ring) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, lo = Infinity, hi = -Infinity;
  const add = (x, z) => { const y = TR.heightAt(x, z); if (y < lo) lo = y; if (y > hi) hi = y; };
  for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); add(x, z); }
  const st = Math.max(2, Math.sqrt(((x1 - x0) * (z1 - z0)) / 60));
  for (let x = x0 + st / 2; x < x1; x += st) for (let z = z0 + st / 2; z < z1; z += st) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, zi] = ring[i], [xj, zj] = ring[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    if (inside) add(x, z);
  }
  return hi - lo;
}
const FURN_TILE = 512; // street furniture instancing cell (m): lamp halos and lamp lights
const FURN_MESH = BAKE || QS?.get('furntile') === '512' ? FURN_TILE : 1024; // the merged furniture meshes' cell (m)
const T = (g, x, y, z) => g.translate(x, y, z);

// prototypes not in env/furniture.js
const EXTRA = {
  signal: { dark: [T(new CylinderGeometry(0.09, 0.11, 4.6, 8), 0, 2.3, 0), T(new BoxGeometry(0.36, 1.0, 0.3), 0, 3.9, 0.22), T(new BoxGeometry(0.3, 0.4, 0.25), 0, 2.6, 0.2)], yellow: [T(new BoxGeometry(0.4, 1.06, 0.06), 0, 3.9, 0.06)] },
  stop: { steel: [T(new CylinderGeometry(0.035, 0.035, 2.4, 6), 0, 1.2, 0)], red: [T(new CylinderGeometry(0.38, 0.38, 0.03, 8).rotateX(Math.PI / 2).rotateZ(Math.PI / 8), 0, 2.25, 0.03)] },
  picnic: { wood: [T(new BoxGeometry(1.9, 0.05, 0.8), 0, 0.74, 0), T(new BoxGeometry(1.9, 0.05, 0.28), 0, 0.45, 0.62), T(new BoxGeometry(1.9, 0.05, 0.28), 0, 0.45, -0.62)], dark: [-0.75, 0.75].flatMap((x) => [T(new BoxGeometry(0.06, 0.06, 1.5), x, 0.42, 0), T(new BoxGeometry(0.06, 0.74, 0.06), x, 0.37, 0)]) },
  busstop: { steel: [...[[-1.6, -0.7], [1.6, -0.7], [-1.6, 0.6], [1.6, 0.6]].map(([x, z]) => T(new CylinderGeometry(0.04, 0.04, 2.5, 6), x, 1.25, z)), T(new BoxGeometry(3.4, 0.08, 1.6), 0, 2.52, 0)], glass: [T(new BoxGeometry(3.2, 1.8, 0.03), 0, 1.3, -0.7)], wood: [T(new BoxGeometry(2.4, 0.05, 0.35), 0, 0.46, -0.45)] },
  phone: { dark: [T(new CylinderGeometry(0.11, 0.13, 2.7, 8), 0, 1.35, 0)], yellow: [T(new BoxGeometry(0.28, 0.4, 0.06), 0, 1.4, 0.12)], blue: [T(new CylinderGeometry(0.13, 0.13, 0.28, 10), 0, 2.85, 0)] },
};
const KIND = { lamp: ['lamp'], bench: ['bench'], bin: ['bin'], bikes: ['rack'], hydrant: ['hydrant'], flagpole: ['flagpole'], fountain: ['fountain'], signal: ['signal'], stop: ['stop'], picnic: ['picnic'], busstop: ['busstop'], phone: ['phone'] };

function segGrid(paths) {
  const g = new Map();
  for (const p of paths) for (let i = 0; i + 1 < p.points.length; i++) {
    const a = p.points[i], b = p.points[i + 1], s = { a, b, p };
    const x0 = Math.floor(Math.min(a[0], b[0]) / G16), x1 = Math.floor(Math.max(a[0], b[0]) / G16), z0 = Math.floor(Math.min(a[1], b[1]) / G16), z1 = Math.floor(Math.max(a[1], b[1]) / G16);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * 4096 + z; (g.get(k) || g.set(k, []).get(k)).push(s); }
  }
  return (x, z, pick = () => true, R = 1) => { // nearest segment within R cells: {d, px, pz, dx, dz, p}
    let best = null;
    const cx = Math.floor(x / G16), cz = Math.floor(z / G16);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const s of g.get((cx + i) * 4096 + cz + j) || []) {
      if (!pick(s.p)) continue;
      const [ax, az] = s.a, [bx, bz] = s.b, dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
      const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) { const l = Math.sqrt(L); best = { d, px, pz, dx: dx / l, dz: dz / l, p: s.p }; }
    }
    return best;
  };
}

/** @returns Group with .counts, .tris */
export function buildStreet(G, zone, covers = () => false, opts = {}) {
  const TR = opts.terrain || null, hy = TR ? (x, z) => TR.heightAt(x, z) : () => 0;
  const out = new Group(); out.name = 'hifi_street';
  const near = segGrid(zone.paths || []);
  const isWalk = (p) => WALKS.has(p.hw), isRoad = (p) => p.hw in HALF;
  const mats = {}, matOf = (k) => (mats[k] = mats[k] || lampLit(MATS[k] ? MATS[k]() : new MeshStandardMaterial({ color: 0x777777 })));
  mats.blue = new MeshStandardMaterial({ color: 0x3a6cff, emissive: 0x2a5cff, emissiveIntensity: 1.2, roughness: 0.4 });
  mats.glass = new MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.35 }); // bus shelter glass; lamp globes use night.js lampMaterial
  const place = {}, on = (name, x, z, yaw = 0) => (place[name] = place[name] || []).push({ x, z, yaw });
  const counts = {};
  for (const s of zone.street || []) {
    if (s.k === 'crossing' || !KIND[s.k] || covers(s.x, s.z)) continue;
    if (opts.noRoads && (s.k === 'signal' || s.k === 'stop')) continue; // roads.js places mast arms / stop signs at the curb (OSM nodes sit on the centreline)
    counts[s.k] = (counts[s.k] || 0) + 1;
    const w = near(s.x, s.z, isWalk), r = near(s.x, s.z, isRoad);
    const ref = s.k === 'signal' || s.k === 'stop' || s.k === 'hydrant' || s.k === 'busstop' ? r || w : w || r;
    let yaw = 0;
    if (ref && ref.d > 0.05) yaw = Math.atan2(ref.px - s.x, ref.pz - s.z); // local +z faces the path/road
    else if (ref) yaw = Math.atan2(ref.dz, -ref.dx);
    if (s.k === 'bikes') { // a short row of racks along the walk
      const ax = ref ? ref.dx : 1, az = ref ? ref.dz : 0;
      for (let i = -2; i <= 2; i++) on('rack', s.x + ax * i * 0.9, s.z + az * i * 0.9, yaw);
    } else on(KIND[s.k][0], s.x, s.z, yaw);
  }
  // context perf: furniture is merged per FURN_MESH cell into static meshes: one with a packed material for the shadow
  // casters, one for the hydrants (no shadow) and one for the lamp globes (night.js lampMaterial), so a cell costs 1-3 draws
  // instead of one InstancedMesh per prototype, material and cell (~130 draws on the river walk). The cells still let the
  // camera and the shadow cascades cull what is out of view.
  const M = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S1 = new Vector3(1, 1, 1), up = new Vector3(0, 1, 0);
  let tris = 0;
  const bins = new Map(), bin = (cell, kind) => { const k = cell + '|' + kind; let b = bins.get(k); if (!b) bins.set(k, (b = [])); return b; };
  for (const [name, all] of Object.entries(place)) {
    const proto = PROTO[name] || EXTRA[name];
    if (!proto) continue;
    const cells = new Map(), mcells = FURN_MESH === FURN_TILE ? cells : new Map();
    for (const it of all) {
      const k = Math.floor(it.x / FURN_TILE) * 4096 + Math.floor(it.z / FURN_TILE); let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(it);
      if (mcells === cells) continue;
      const j = Math.floor(it.x / FURN_MESH) * 4096 + Math.floor(it.z / FURN_MESH); let d = mcells.get(j); if (!d) { d = []; mcells.set(j, d); } d.push(it);
    }
    for (const [mk, geos] of Object.entries(proto)) {
      const ix = geos.every((q) => q.index), globe = name === 'lamp' && mk === 'glass';
      const g = mergeGeometries(geos.map((q) => { const c = ix || !q.index ? q.clone() : q.toNonIndexed(); for (const a of Object.keys(c.attributes)) if (!['position', 'normal'].includes(a)) c.deleteAttribute(a); return c; }));
      if (!g) continue;
      const pg = packGeometry(g, globe ? null : matOf(mk), mk === 'flag');
      for (const [ck, list] of mcells) {
        const b = bin(ck, globe ? 'globe' : name === 'hydrant' ? 'noshadow' : 'cast');
        for (const it of list) b.push(pg.clone().applyMatrix4(M.compose(P.set(it.x, hy(it.x, it.z), it.z), Q.setFromAxisAngle(up, it.yaw), S1)));
        tris += (pg.index.count / 3) * list.length;
      }
    }
    if (name === 'lamp') for (const list of cells.values()) { // night halos (drawn only while the lamps are on) + lamp heads for the lampLit surface light
      const hg = haloGeometry(list.map((it) => ({ x: it.x, y: hy(it.x, it.z) + 4.75, z: it.z, k: 0.8 })));
      if (hg) { const m = new Points(hg, haloMaterial()); m.name = 'street_lamp_halo'; m.renderOrder = 4; out.add(m); }
      addLampLights(list.map((it) => ({ x: it.x, y: hy(it.x, it.z) + 4.75, z: it.z, h: 4.75 })));
    }
  }
  for (const [k, geos] of bins) {
    const kind = k.split('|')[1], g = mergeGeometries(geos); geos.forEach((q) => q.dispose());
    if (!g) continue;
    g.computeBoundingSphere();
    const m = new Mesh(g, kind === 'globe' ? lampMaterial(false) : furnPackMaterial());
    m.castShadow = kind !== 'noshadow'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = kind === 'globe' ? 'street_lamp_globes' : 'street_furniture';
    out.add(m);
  }
  const mk = buildMarkings(zone, near, covers, TR, opts.noRoads);
  out.add(mk); tris += mk.tris;
  out.counts = { ...counts, markings: mk.counts };
  out.tris = Math.round(tris);
  return out;
}

// ---------- furniture packing ----------
// context perf: one material for all merged furniture, with the colour, roughness, metalness and emissive of each part's
// MATS material carried per vertex, so the look matches the per-material InstancedMeshes it replaces
let packMat = null;
function furnPackMaterial() {
  if (packMat) return packMat;
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aRM;\nattribute vec3 aEm;\nvarying vec2 vRM;\nvarying vec3 vEm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = aRM; vEm = aEm;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;\nvarying vec3 vEm;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;')
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vEm;');
  };
  m.customProgramCacheKey = () => 'ctx_street_furn_pack';
  return (packMat = lampLit(m)); // night.js: lamp light on the furniture, as the per-material ones had (matOf)
}
/** indexed copy of a prototype part; mat: its material (colour, roughness, metalness, emissive per vertex), or null (the
 *  lamp globes keep their own material); double: add back faces (the flag material is DoubleSide) */
function packGeometry(g, mat, double) {
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  if (double) {
    const b = g.clone(), ia = b.index.array, na = b.attributes.normal.array;
    for (let i = 0; i < ia.length; i += 3) { const t = ia[i + 1]; ia[i + 1] = ia[i + 2]; ia[i + 2] = t; }
    for (let i = 0; i < na.length; i++) na[i] = -na[i];
    g = mergeGeometries([g, b]);
  }
  if (!mat) return g;
  const n = g.attributes.position.count, c = new Float32Array(n * 3), rm = new Float32Array(n * 2), em = new Float32Array(n * 3);
  const e = mat.emissive ? mat.emissive.clone().multiplyScalar(mat.emissiveIntensity ?? 1) : new Color(0, 0, 0);
  for (let i = 0; i < n; i++) { c.set([mat.color.r, mat.color.g, mat.color.b], i * 3); rm.set([mat.roughness, mat.metalness], i * 2); em.set([e.r, e.g, e.b], i * 3); }
  g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.setAttribute('aRM', new Float32BufferAttribute(rm, 2)); g.setAttribute('aEm', new Float32BufferAttribute(em, 3));
  return g;
}

// ---------- markings (one vertex-coloured mesh) + pitch surfaces + water ----------
function buildMarkings(zone, near, covers, TR = null, noRoads = false) {
  const pos = [], col = [], nrm = [], Y = TR ? 0.025 : 0.03, N = new Vector3();
  const hy = TR ? (x, z) => TR.heightAt(x, z) : () => 0;
  const vtx = (x, z, y, cl) => {
    pos.push(x, hy(x, z) + y, z); col.push(cl.r, cl.g, cl.b);
    if (TR) { TR.normalAt(x, z, N); nrm.push(N.x, N.y, N.z); } else nrm.push(0, 1, 0);
  };
  const quad = (a, b, c, d, cl, y = Y) => { for (const p of [a, b, c, a, c, d]) vtx(p[0], p[1], y, cl); };
  // long strips are cut into <= 3 m pieces so they follow the terrain instead of bridging it
  const strip = (ax, az, bx, bz, w, cl, y) => {
    const L = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / L) * w / 2, nz = ((bx - ax) / L) * w / 2, n = TR ? Math.max(1, Math.ceil(L / 3)) : 1;
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, px = ax + (bx - ax) * t0, pz = az + (bz - az) * t0, qx = ax + (bx - ax) * t1, qz = az + (bz - az) * t1;
      quad([px + nx, pz + nz], [qx + nx, qz + nz], [qx - nx, qz - nz], [px - nx, pz - nz], cl, y);
    }
  };
  // filled triangle, split at edge midpoints until every edge is < 4 m (terrain only), winding preserved
  const tri = (a, b, c, cl, y, depth = 0) => {
    const e = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]), Math.hypot(a[0] - c[0], a[1] - c[1]));
    if (!TR || e < 4 || depth > 7) { for (const p of [a, b, c]) vtx(p[0], p[1], y, cl); return; }
    const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ab = m(a, b), bc = m(b, c), ca = m(c, a);
    tri(a, ab, ca, cl, y, depth + 1); tri(ab, b, bc, cl, y, depth + 1); tri(ca, bc, c, cl, y, depth + 1); tri(ab, bc, ca, cl, y, depth + 1);
  };
  const white = new Color(0.86, 0.86, 0.82), yellow = new Color(0.86, 0.66, 0.16);
  const counts = { centre: 0, edge: 0, crosswalks: 0, fields: 0, water: 0 };
  // road lines
  for (const p of noRoads ? [] : zone.paths || []) {
    if (!(p.hw in HALF)) continue;
    const H = HALF[p.hw], centre = CENTRE.has(p.hw), edge = H >= 4;
    let acc = 0;
    for (let i = 0; i + 1 < p.points.length; i++) {
      const [ax, az] = p.points[i], [bx, bz] = p.points[i + 1], L = Math.hypot(bx - ax, bz - az);
      if (L < 0.5 || covers((ax + bx) / 2, (az + bz) / 2)) { acc += L; continue; }
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux;
      if (centre) {
        if (p.hw === 'primary' || p.hw === 'secondary') { for (const o of [-0.12, 0.12]) strip(ax + nx * o, az + nz * o, bx + nx * o, bz + nz * o, 0.1, yellow); counts.centre++; }
        else for (let s = (3 - (acc % 12) + 12) % 12; s < L; s += 12) { const e = Math.min(L, s + 3); strip(ax + ux * s, az + uz * s, ax + ux * e, az + uz * e, 0.12, yellow); counts.centre++; } // 3 m dash, 9 m gap
      }
      if (edge) for (const sd of [-1, 1]) { const o = sd * (H - 0.35); strip(ax + nx * o, az + nz * o, bx + nx * o, bz + nz * o, 0.12, white); counts.edge++; }
      acc += L;
    }
  }
  // crosswalks: continental bars across the nearest road at each OSM crossing node
  for (const s of noRoads ? [] : zone.street || []) {
    if (s.k !== 'crossing' || covers(s.x, s.z)) continue;
    const r = near(s.x, s.z, (p) => p.hw in HALF && p.hw !== 'service');
    if (!r || r.d > 5) continue;
    const H = HALF[r.p.hw], ux = r.dx, uz = r.dz, nx = -uz, nz = ux;
    for (let o = -H + 0.4; o <= H - 0.3; o += 1.1) { const cx = r.px + nx * o, cz = r.pz + nz * o; strip(cx - ux * 1.5, cz - uz * 1.5, cx + ux * 1.5, cz + uz * 1.5, 0.5, white); }
    counts.crosswalks++;
  }
  // sports pitches: surface fill + outline (+ yard lines on football fields)
  const SURF = { tennis: new Color(0.24, 0.42, 0.33), basketball: new Color(0.42, 0.36, 0.3), beachvolleyball: new Color(0.78, 0.7, 0.52), volleyball: new Color(0.42, 0.36, 0.3) };
  const triFill = tri;
  for (const f of zone.fields || []) {
    const poly = f.poly; if (!poly || poly.length < 3) continue;
    const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cz = poly.reduce((a, p) => a + p[1], 0) / poly.length;
    if (covers(cx, cz)) continue;
    if (SURF[f.sport]) {
      try { const pts = poly.map(([x, z]) => new Vector2(x, z)), tri = ShapeUtils.triangulateShape(pts, []); for (const [a, b, c] of tri) triFill(poly[a], poly[b], poly[c], SURF[f.sport], Y - 0.008); } catch { /* bad ring */ }
    }
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; strip(a[0], a[1], b[0], b[1], 0.1, white); }
    if (f.sport === 'american_football' || f.sport === 'tennis' || f.sport === 'basketball') { // lines across the long axis
      let L = 0, ea = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > L) { L = l; ea = i; } }
      const a = poly[ea], b = poly[(ea + 1) % poly.length], ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      const proj = poly.map((p) => (p[0] - a[0]) * -uz + (p[1] - a[1]) * ux), w0 = Math.min(...proj), w1 = Math.max(...proj);
      const n = f.sport === 'american_football' ? 12 : 2;
      for (let k = 1; k < n; k++) { const s = (k / n) * L, px = a[0] + ux * s, pz = a[1] + uz * s; strip(px - uz * w0, pz + ux * w0, px - uz * w1, pz + ux * w1, 0.1, white); }
    }
    counts.fields++;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const mesh = new Mesh(g, m); mesh.receiveShadow = true; mesh.name = 'hifi_markings';
  const grp = new Group(); grp.add(mesh);
  // water
  const wm = new MeshStandardMaterial({ color: 0x2c4350, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  let wtris = 0;
  // context perf: one mesh per WATER_TILE tile for all water (rivers and ponds), instead of a tile set per river polygon
  // (the Wabash polygons overlapped each other's tiles) and a mesh per pond; every water surface is flat or nearly so,
  // so all of it takes straight-up normals
  const bins = new Map(), wbin = (x, z) => { const k = Math.floor(x / WATER_TILE) * 4096 + Math.floor(z / WATER_TILE); let b = bins.get(k); if (!b) bins.set(k, (b = [])); return b; };
  for (const a of zone.areas || []) {
    if (a.kind !== 'water' || !a.poly || a.poly.length < 3) continue;
    try {
      const holes = (a.holes || []).filter((h) => h.length > 2), all = [a.poly, ...holes].flat();
      const tri = ShapeUtils.triangulateShape(a.poly.map(([x, z]) => new Vector2(x, z)), holes.map((h) => h.map(([x, z]) => new Vector2(x, z)))), wp = [];
      let ar = 0; for (let i = 0, j = a.poly.length - 1; i < a.poly.length; j = i++) ar += (a.poly[j][0] - a.poly[i][0]) * (a.poly[j][1] + a.poly[i][1]);
      // a small pond is drawn level unless the terrain under it is not (the 3DEP bare earth is hydro-flattened only for big
      // water; way/283273622 at (1263, 53) floated 2.7 m over its low end at the median height): those get draped too
      if (TR && (Math.abs(ar) / 2 > 40000 || pondSpread(TR, a.poly) > POND_TOL)) {
        // rivers / big lakes: the 3DEP bare earth is hydro-flattened, so the surface follows the terrain. Edges are split
        // only where the terrain bends away from them (more than WATER_TOL at the midpoint or a quarter point), down to the
        // 12 m floor that used to be applied everywhere, and never left longer than 64 m. The open river is nearly planar, so
        // it keeps big triangles and the banks keep the fine ones (the Wabash went from 1.31 M triangles to a few tens of
        // thousands). The split is decided per edge, from the edge alone, so both triangles on an edge agree and the mesh has
        // no T-junction cracks (deciding per triangle left hairline gaps that showed the ground through the water as thin
        // green lines). Triangles are then binned into WATER_TILE tiles so the frustum culls the parts out of view.
        const big = Math.abs(ar) / 2 > 40000;
        const h = (p) => (p[2] ??= TR.heightAt(p[0], p[1]));
        const put = (p, q, r) => {
          const b = wbin((p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3);
          for (const s of [p, q, r]) b.push(s[0], h(s) + 0.12, s[1]);
        };
        const m = (s, t) => [(s[0] + t[0]) / 2, (s[1] + t[1]) / 2]; // symmetric in s, t: both sides get the same midpoint
        const at = (s, t, f) => [s[0] + (t[0] - s[0]) * f, s[1] + (t[1] - s[1]) * f];
        const cut = (s, t) => { // depends only on the edge (either direction)
          const L = Math.hypot(t[0] - s[0], t[1] - s[1]);
          if (L >= (big ? 64 : 6)) return true; // ponds: short edges everywhere, so the interior follows the terrain too
          if (L < (big ? 12 : 2)) return false;
          const hs = h(s), ht = h(t), dev = (f) => Math.abs(TR.heightAt(...at(s, t, f)) - (hs + (ht - hs) * f));
          return dev(0.5) > WATER_TOL || dev(0.25) > WATER_TOL || dev(0.75) > WATER_TOL;
        };
        const sub = (p, q, r, d = 0) => {
          const a = d < 40 && cut(p, q), b = d < 40 && cut(q, r), c = d < 40 && cut(r, p), n = a + b + c, e = d + 1;
          if (!n) { put(p, q, r); return; }
          if (n === 3) { const pq = m(p, q), qr = m(q, r), rp = m(r, p); sub(p, pq, rp, e); sub(pq, q, qr, e); sub(rp, qr, r, e); sub(pq, qr, rp, e); return; }
          if (n === 1) { // bisect the one cut edge
            if (a) { const x = m(p, q); sub(p, x, r, e); sub(x, q, r, e); } else if (b) { const x = m(q, r); sub(q, x, p, e); sub(x, r, p, e); } else { const x = m(r, p); sub(r, x, q, e); sub(x, p, q, e); }
            return;
          }
          // two cut edges: rotate so they are p-q and q-r, then a corner triangle at q and the rest as two triangles
          const [P, Q, R] = !c ? [p, q, r] : !a ? [q, r, p] : [r, p, q];
          const x = m(P, Q), y = m(Q, R);
          sub(x, Q, y, e); sub(P, x, y, e); sub(P, y, R, e);
        };
        const pts = all.map((p) => [p[0], p[1]]); // shared corners: sampled once
        for (const t of tri) sub(pts[t[0]], pts[t[1]], pts[t[2]]);
        counts.water++; if (!big) counts.pondsDraped = (counts.pondsDraped || 0) + 1;
        continue;
      } else {
        const wy = (TR ? TR.footprintBaseY(a.poly) : 0) + 0.06; // ponds are level: one surface height per pond
        for (const t of tri) { const b = wbin((all[t[0]][0] + all[t[1]][0] + all[t[2]][0]) / 3, (all[t[0]][1] + all[t[1]][1] + all[t[2]][1]) / 3); for (const k of t) b.push(all[k][0], wy, all[k][1]); }
      }
      counts.water++;
    } catch { /* bad ring */ }
  }
  for (const b of bins.values()) {
    // normals straight up: the river falls a few metres over kilometres, and per-facet normals (each draped triangle
    // tilted a little differently) mirrored the sky as stripes across the water
    const wg = new BufferGeometry(); wg.setAttribute('position', new Float32BufferAttribute(b, 3));
    const n = new Float32Array(b.length); for (let i = 1; i < n.length; i += 3) n[i] = 1;
    wg.setAttribute('normal', new Float32BufferAttribute(n, 3));
    wg.computeBoundingSphere();
    const wmesh = new Mesh(wg, wm); wmesh.material.side = 2; wmesh.name = 'hifi_water'; wmesh.receiveShadow = true; grp.add(wmesh);
    wtris += b.length / 9;
  }
  grp.tris = pos.length / 9 + wtris; grp.counts = counts;
  return grp;
}
