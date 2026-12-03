// Celery Bog Nature Area (team context): the West Lafayette city wetland north of Lindberg Rd, from the Cattail Trail trailhead
// to the Lilly Nature Center. Layout from OSM (bog water way/71075400 and its ponds, woods 301917335/301917338, prairie 585539542,
// scrub 862401594, trails, boardwalks 673732458/62/74/76, parking, the Lilly Nature Center way/301917339 and amphitheatre),
// baked by tools/alt-context/bake-bog.mjs into data/ctx-celery-bog.json. Look after the Commons photos in reference/alt/celery-bog:
// open water with cattail and bulrush margins, duckweed and snags along the wooded west shore, lily pads, a timber boardwalk.
// The zone only reaches z = ring.minZ (-2460): north of it this module also draws the ground, water, trails and parking itself.
// Context trees stop at zone.bounds, so the woods, scrub and shore trees here are planted by the module (only outside the bounds).
// Deferred and terrain-aware. Marsh and prairie plants are instanced per kind and streamed from 128 m cells around the camera.
import {
  BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, InstancedBufferAttribute,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SRGBColorSpace, ShapeUtils, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Buf, fillPoly, ribbon, inPoly, distSeg, tex } from './lib/common.js';
import { auxCamera, buildWalkTrees } from '../env/trees.js';
import { GEO, Kit, bench, drape, faceYaw, groundOf, hash2, hipRoof, mat, plantMat, yawTo } from './lib/ctx-kit.js';
import D from './data/ctx-celery-bog.json';

const ID = 'celery-bog';
export const lod = { defer: true, centre: [-1760, -2560], radius: 620, buildAt: 520, hide: 520, replaces: [], clear: [] };
const FILL = [-2450, -3350, -1150]; // ground fill beyond the ring: x0, z0, x1 (z1 = ring.minZ)
const VIEW = [-1683, -2131, -1640, -2160]; // trailhead, looking north-east along the boardwalk over the bog
const frame = () => new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : r()));
let _tick = 0; // time-sliced yield: hand the frame back after ~8 ms of work
const slice = async () => { const t = performance.now(); if (t - _tick > 8) { await frame(); _tick = performance.now(); } };
const C = (h) => new Color(h);
const bboxOf = (p) => { let a = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of p) { if (x < a[0]) a[0] = x; if (z < a[1]) a[1] = z; if (x > a[2]) a[2] = x; if (z > a[3]) a[3] = z; } return a; };
const inBB = (b, x, z, m = 0) => x >= b[0] - m && x <= b[2] + m && z >= b[1] - m && z <= b[3] + m;
const areaOf = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] - p[i][0]) * (p[j][1] + p[i][1]); return Math.abs(a) / 2; };
// smooth value noise (bilinear on a hashed lattice), 0..1
function noise(x, z, s) { const X = x / s, Z = z / s, i = Math.floor(X), j = Math.floor(Z), fx = X - i, fz = Z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
/** Sutherland-Hodgman: keep the part of a ring with z <= c */
function clipZ(poly, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const A = poly[i], B = poly[(i + 1) % poly.length], ai = A[1] <= c, bi = B[1] <= c;
    if (ai) out.push(A);
    if (ai !== bi) { const t = (c - A[1]) / (B[1] - A[1]); out.push([A[0] + (B[0] - A[0]) * t, c]); }
  }
  return out;
}
const densify = (pts, d) => { const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / d)); for (let k = 1; k <= n; k++) o.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } return o; };
/** runs of a polyline with z < c (crossings interpolated, `over` m of overlap past the cut) */
function runsBeyond(pts, c, over = 1.5) {
  const runs = []; let cur = null; const cc = c + over;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], inside = p[1] <= cc;
    if (inside) { if (!cur) { cur = []; if (i > 0) { const q = pts[i - 1], t = (cc - q[1]) / (p[1] - q[1]); cur.push([q[0] + (p[0] - q[0]) * t, cc]); } } cur.push(p); }
    else if (cur) { const q = pts[i - 1], t = (cc - q[1]) / (p[1] - q[1]); cur.push([q[0] + (p[0] - q[0]) * t, cc]); runs.push(cur); cur = null; }
  }
  if (cur && cur.length > 1) runs.push(cur);
  return runs.filter((r) => r.length > 1);
}

// ---------------------------------------------------------------- streamed instancing: one InstancedMesh per kind, cells near the camera
const _M = new Matrix4(), _Q = new Quaternion(), _V = new Vector3(), _S = new Vector3(), _UP = new Vector3(0, 1, 0), _C = new Color(), _T = new Quaternion();
class Cells {
  constructor(name, geo, mat, { cell = 128, range = 220, shadow = false } = {}) { Object.assign(this, { name, geo, mat, cell, range, shadow }); this.map = new Map(); this.n = 0; this.lx = 1e9; this.lz = 1e9; }
  add(x, y, z, sx, sy, sz, yaw, c, tilt) {
    const fx = Math.floor(x / this.cell), fz = Math.floor(z / this.cell), k = (fx + 4096) * 8192 + (fz + 4096);
    let b = this.map.get(k); if (!b) this.map.set(k, (b = { cx: (fx + 0.5) * this.cell, cz: (fz + 0.5) * this.cell, m: [], c: [] }));
    _Q.setFromAxisAngle(_UP, yaw); if (tilt) { _T.setFromAxisAngle(_V.set(Math.cos(tilt[1]), 0, Math.sin(tilt[1])), tilt[0]); _Q.premultiply(_T); }
    _M.compose(_V.set(x, y, z), _Q, _S.set(sx, sy, sz)); for (let i = 0; i < 16; i++) b.m.push(_M.elements[i]);
    _C.set(c); b.c.push(_C.r, _C.g, _C.b); this.n++;
  }
  finish(group) {
    if (!this.n) return 0;
    // shuffle each cell's instances (deterministic) so a prefix of any length is an even thinning of the cell
    let sd = 7 + this.n;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (const b of this.map.values()) {
      const n = b.c.length / 3, m = new Float32Array(b.m), c = new Float32Array(b.c), tm = new Float32Array(16), tc = new Float32Array(3);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1)); if (j === i) continue;
        tm.set(m.subarray(i * 16, i * 16 + 16)); m.copyWithin(i * 16, j * 16, j * 16 + 16); m.set(tm, j * 16);
        tc.set(c.subarray(i * 3, i * 3 + 3)); c.copyWithin(i * 3, j * 3, j * 3 + 3); c.set(tc, j * 3);
      }
      b.m = m; b.c = c;
    }
    const m = (this.mesh = new InstancedMesh(this.geo, this.mat, this.n));
    m.instanceColor = new InstancedBufferAttribute(new Float32Array(this.n * 3), 3);
    m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = true; m.name = 'bog_' + this.name;
    group.add(m);
    return this.n * (this.geo.attributes.position.count / 3);
  }
  update(cx, cz) {
    const m = this.mesh; if (!m || Math.abs(cx - this.lx) + Math.abs(cz - this.lz) < 6) return;
    this.lx = cx; this.lz = cz;
    // perf: full density out to 40% of the range, then thinned to 30% at the edge (the clumps far off are a few pixels each)
    const R = this.range + this.cell * 0.71, R0 = this.range * 0.4, A = m.instanceMatrix.array, CA = m.instanceColor.array; let n = 0;
    for (const b of this.map.values()) {
      const d = Math.hypot(b.cx - cx, b.cz - cz); if (d > R) continue;
      const all = b.c.length / 3, k = d <= R0 ? all : Math.max(1, Math.round(all * (1 - 0.7 * Math.min(1, (d - R0) / (R - R0)))));
      A.set(b.m.subarray(0, k * 16), n * 16); CA.set(b.c.subarray(0, k * 3), n * 3); n += k;
    }
    m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- unit geometries
const strip = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; };
const paint = (g, f) => { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(...f(p.getX(i), p.getY(i), p.getZ(i))); g.setAttribute('color', new Float32BufferAttribute(c, 3)); return g; };
function cattailClump() { // 10 strap leaves + 3 stalks with brown heads (vertex colour multiplies the instance green; heads stay dark brown)
  const parts = [strip(GEO.tuft(10, 0.2, 0.75))];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.4, r = 0.09, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 1.05 + 0.12 * i;
    const s = strip(new CylinderGeometry(0.008, 0.012, h, 3, 1, true).translate(x, h / 2, z)); paint(s, () => [0.8, 0.85, 0.6]);
    const hd = strip(new CylinderGeometry(0.03, 0.03, 0.2, 5).translate(x, h - 0.2, z)); paint(hd, () => [0.62, 0.36, 0.3]);
    parts.push(s, hd);
  }
  const g = mergeGeometries(parts); g.computeBoundingSphere(); return g;
}
function snagGeo() { // dead standing tree: tapered trunk, two broken limbs
  const t = strip(new CylinderGeometry(0.35, 1, 1, 6, 1, true).translate(0, 0.5, 0));
  const l1 = strip(new CylinderGeometry(0.08, 0.16, 0.32, 4, 1, true).rotateZ(0.9).translate(0.16, 0.62, 0));
  const l2 = strip(new CylinderGeometry(0.06, 0.12, 0.24, 4, 1, true).rotateZ(-1.0).translate(-0.12, 0.78, 0.02));
  const g = mergeGeometries([t, l1, l2]); paint(g, (x, y) => [0.75 + 0.25 * y, 0.75 + 0.25 * y, 0.75 + 0.25 * y]); return g;
}
const logGeo = () => paint(strip(new CylinderGeometry(1, 1, 1, 6, 1).rotateZ(Math.PI / 2).translate(0, 1, 0)), () => [1, 1, 1]);
const padGeo = () => { const g = strip(new CircleGeometry(1, 7, 0.35, Math.PI * 2 - 0.35).rotateX(-Math.PI / 2)); return paint(g, () => [1, 1, 1]); };

function canvasTex(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; }

export async function build(G = {}, zone = {}) {
  const t0 = performance.now(), ms = {};
  const H = groundOf(G), TR = G.terrain;
  const group = new Group(); group.name = ID;
  const RZ = zone.ring?.minZ ?? -2460, ZB = zone.bounds ?? { minX: -3350, maxX: 800, minZ: -1460, maxZ: 2450 };
  const outsideBounds = (x, z) => x < ZB.minX || x > ZB.maxX || z < ZB.minZ || z > ZB.maxZ;
  const zoneArea = new Map(); for (const a of zone.areas || []) if (a.id && a.poly) zoneArea.set(a.id, a);
  const cutFor = (id) => { const a = zoneArea.get(id); if (!a) return Infinity; let m = 1e9; for (const p of a.poly) m = Math.min(m, p[1]); return m; };

  // ---------------------------------------------------------------- land classification
  const prep = (list) => list.map((o) => ({ ...o, bb: bboxOf(o.poly) }));
  const WATER = prep(D.water).map((w) => ({ ...w, big: areaOf(w.poly) > 40000 }));
  for (const w of WATER) w.level = w.big ? null : (TR?.footprintBaseY ? TR.footprintBaseY(w.poly) : H(...w.poly[0])) + 0.06;
  const WOOD = prep(D.wood), SCRUB = prep(D.scrub), PRAIRIE = prep(D.prairie), PARK = prep(D.parking), BLDG = prep(D.buildings), GRASS = prep(D.grass);
  const hit = (L, x, z, m = 0) => L.find((o) => inBB(o.bb, x, z, m) && inPoly(x, z, o.poly));
  const waterAt = (x, z) => hit(WATER, x, z);
  const waterY = (w, x, z) => (w.big ? H(x, z) + 0.12 : w.level);
  const land = (x, z) => (waterAt(x, z) ? 'water' : hit(PARK, x, z) || hit(BLDG, x, z) ? 'paved' : hit(PRAIRIE, x, z) ? 'prairie' : hit(WOOD, x, z) ? 'wood' : hit(SCRUB, x, z) ? 'scrub' : hit(GRASS, x, z) ? 'lawn' : 'field');
  // trails: segment hash for distance queries
  const SEG = new Map(), SC = 24;
  for (const w of D.ways) for (let i = 1; i < w.pts.length; i++) {
    const a = w.pts[i - 1], b = w.pts[i], hw = w.w / 2;
    for (let fx = Math.floor((Math.min(a[0], b[0]) - 8) / SC); fx <= Math.floor((Math.max(a[0], b[0]) + 8) / SC); fx++)
      for (let fz = Math.floor((Math.min(a[1], b[1]) - 8) / SC); fz <= Math.floor((Math.max(a[1], b[1]) + 8) / SC); fz++) { const k = fx * 100003 + fz; let l = SEG.get(k); if (!l) SEG.set(k, (l = [])); l.push([a, b, hw]); }
  }
  const dTrail = (x, z) => { const l = SEG.get(Math.floor(x / SC) * 100003 + Math.floor(z / SC)); if (!l) return 99; let m = 99; for (const [a, b, hw] of l) m = Math.min(m, distSeg(x, z, a, b) - hw); return m; };

  // boardwalks (computed first: plants keep off them, floor() reads them)
  const BW = []; // { pts: [[x,z]...], hw }
  const PADS = []; // { x, z, yaw, w, d }
  BW.push({ pts: [[-1674.6, -2140.2], [-1666, -2142.2], [-1652, -2145.6]], hw: 1.1 });
  PADS.push({ x: -1647.4, z: -2146.6, yaw: Math.atan2(-(-2145.6 + 2142.2), -1652 + 1666), w: 7, d: 5 });
  for (const w of D.ways) if (w.k === 'wood') BW.push({ pts: w.pts, hw: w.w / 2 });
  { // Lilly Nature Center observation boardwalk: from the end of trail 673732477 east into the bog
    const s = [-1701, -2787.9], main = WATER[0];
    let ex = null; for (let d = 2; d < 110; d += 1) if (inPoly(s[0] + d, s[1], main.poly)) { ex = s[0] + d; break; }
    if (ex !== null) { BW.push({ pts: [s, [ex + 10, s[1] + 1.5]], hw: 1.1 }); PADS.push({ x: ex + 14, z: s[1] + 2.1, yaw: Math.atan2(-1.5, ex + 10 - s[0]), w: 6, d: 5 }); }
  }
  const dBoard = (x, z) => { let m = 99; for (const b of BW) for (let i = 1; i < b.pts.length; i++) m = Math.min(m, distSeg(x, z, b.pts[i - 1], b.pts[i]) - b.hw); for (const p of PADS) m = Math.min(m, Math.hypot(x - p.x, z - p.z) - Math.max(p.w, p.d) / 2); return m; };
  ms.prep = performance.now() - t0;
  await frame();

  // ---------------------------------------------------------------- ground fill beyond the ring (z < ring.minZ)
  const grassT = tex('grass-albedo.jpg'), asphT = tex('asphalt-albedo.jpg');
  const LCOL = { field: '#93ac5c', lawn: '#9cbc64', prairie: '#b2a868', wood: '#5e6236', scrub: '#7f8c4c', paved: '#6a6a66', water: '#3e4030' };
  const gM = new MeshStandardMaterial({ map: grassT, vertexColors: true, roughness: 0.97, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  {
    const S = 8, [x0, z0, x1] = FILL, z1 = RZ, nx = Math.ceil((x1 - x0) / S), nz = Math.ceil((z1 - z0) / S);
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2), idx = [];
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const x = x0 + i * S, z = Math.min(z1, z0 + j * S), k = j * (nx + 1) + i, L = land(x, z), c = C(LCOL[L]).multiplyScalar(0.86 + 0.26 * noise(x, z, 37) + 0.06 * hash2(x, z));
        pos[k * 3] = x; pos[k * 3 + 1] = H(x, z) + (L === 'water' ? -0.45 : 0.1); pos[k * 3 + 2] = z;
        col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; uv[k * 2] = x / 9; uv[k * 2 + 1] = z / 9;
        if (i < nx && j < nz) idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
      }
      await slice();
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new Mesh(g, gM); m.name = 'bog_ground'; m.receiveShadow = true; group.add(m);
  }
  ms.ground = performance.now() - t0;
  await frame();

  // ---------------------------------------------------------------- water beyond the zone's cut, duckweed
  const waterM = new MeshStandardMaterial({ color: 0x2c4350, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, side: 2 });
  {
    const wp = [];
    for (const w of WATER) {
      const cut = Math.min(cutFor(w.id), w.bb[3] + 1); if (w.bb[1] >= cut) continue;
      const ring = cut === Infinity || cut > w.bb[3] ? w.poly : clipZ(w.poly, cut); if (ring.length < 3) continue;
      const tri = ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), []);
      const put = (p) => wp.push(p[0], waterY(w, p[0], p[1]), p[1]);
      const sub = (p, q, r, d = 0) => {
        const e = Math.max(Math.hypot(q[0] - p[0], q[1] - p[1]), Math.hypot(r[0] - q[0], r[1] - q[1]), Math.hypot(p[0] - r[0], p[1] - r[1]));
        if (!w.big || e < 16 || d > 8) { put(p); put(q); put(r); return; }
        const m = (s, t) => [(s[0] + t[0]) / 2, (s[1] + t[1]) / 2], pq = m(p, q), qr = m(q, r), rp = m(r, p);
        sub(p, pq, rp, d + 1); sub(pq, q, qr, d + 1); sub(rp, qr, r, d + 1); sub(pq, qr, rp, d + 1);
      };
      for (const t of tri) sub(ring[t[0]], ring[t[1]], ring[t[2]]);
    }
    if (wp.length) {
      const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(wp, 3)); g.computeVertexNormals();
      const n = g.attributes.normal.array; for (let i = 1; i < n.length; i += 3) n[i] = Math.abs(n[i]);
      const m = new Mesh(g, waterM); m.name = 'bog_water'; m.receiveShadow = true; group.add(m);
    }
  }
  ms.water = performance.now() - t0;
  await frame();

  // ---------------------------------------------------------------- shoreline walk: marsh band, sedges, shrubs, duckweed, snags, lily pads
  const pm = plantMat(), tm = plantMat({ roughness: 0.92 }), padM = plantMat({ roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const K = {
    cattail: new Cells('cattail', cattailClump(), pm, { range: 230 }),
    bulrush: new Cells('bulrush', strip(GEO.tuft(9, 0.12, 0.45)), tm, { range: 200 }),
    sedge: new Cells('sedge', strip(GEO.tuft(12, 0.38, 0.7)), tm, { range: 170 }),
    shrub: new Cells('shrub', strip(GEO.mound()), pm, { range: 300, shadow: true }),
    snag: new Cells('snag', snagGeo(), mat('#ffffff', { vertexColors: true, roughness: 0.95 }), { range: 420, shadow: true }),
    log: new Cells('log', logGeo(), mat('#ffffff', { vertexColors: true, roughness: 0.95 }), { range: 200, shadow: true }),
    pad: new Cells('pad', padGeo(), padM, { range: 160 }),
    head: new Cells('head', strip(GEO.head()), pm, { range: 150 }),
    prairie: new Cells('prairie', strip(GEO.tuft(18, 0.42, 1.25)), tm, { cell: 96, range: 160 }),
  };
  const CAT = ['#6f8a3e', '#7c9446', '#667f38', '#86984c'], SEDGE = ['#7d9050', '#6a8444', '#8c9a58', '#5f7a3c'];
  const duck = new Buf(new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), true);
  const keepOff = (x, z) => dTrail(x, z) < 1.4 || dBoard(x, z) < 1.2 || Math.hypot(x - VIEW[0], z - VIEW[1]) < 3;
  const inFill = (x, z) => x > FILL[0] && x < FILL[2] && z > FILL[1];
  let shoreN = 0;
  for (const w of WATER) {
    const P = w.poly;
    for (let e = 0; e < P.length; e++) {
      const a = P[e], b = P[(e + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) continue;
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; let nx = -dz, nz = dx;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (!inPoly(mx + nx * 1.5, mz + nz * 1.5, P)) { nx = -nx; nz = -nz; }
      for (let s = 0; s < L; s += 1.5) {
        const x = a[0] + dx * s, z = a[1] + dz * s; if (!inFill(x, z)) continue; shoreN++;
        const open = noise(x, z, 23), band = 3 + 9 * noise(x + 500, z, 41), outLand = land(x - nx * 4, z - nz * 4);
        // emergent marsh in the water: cattail stands with bulrush, broken by open-water gaps
        if (open > 0.24) for (let d = 0.6 + hash2(x, z) * 1.2; d < band; d += 1.6) {
          const qx = x + nx * d + (hash2(z, x + d) - 0.5) * 1.4, qz = z + nz * d + (hash2(x + d, z) - 0.5) * 1.4;
          if (!inPoly(qx, qz, P) || keepOff(qx, qz)) continue;
          const h = hash2(qx * 3, qz), y = H(qx, qz) - 0.15;
          if (h < 0.72) K.cattail.add(qx, y, qz, 0.9 + 0.5 * hash2(qz, qx), 1.5 + 0.7 * hash2(qx, qz * 2), 0.9, h * 40, CAT[Math.floor(hash2(qz * 2, qx) * 4)]);
          else K.bulrush.add(qx, y, qz, 0.8, 1.0 + 0.6 * hash2(qz, qx), 0.8, h * 40, '#4f6a32');
        }
        // lily pads further out
        if (w.big && noise(x - 300, z + 200, 17) > 0.66) for (let d = 7; d < 22; d += 2.8) {
          const qx = x + nx * d + (hash2(z + d, x) - 0.5) * 2, qz = z + nz * d + (hash2(x, z + d) - 0.5) * 2; if (!inPoly(qx, qz, P) || keepOff(qx, qz)) continue;
          for (let i = 0; i < 3; i++) { const px = qx + (hash2(qx + i, qz) - 0.5) * 2.2, pz = qz + (hash2(qz, qx + i) - 0.5) * 2.2, r = 0.22 + 0.2 * hash2(px, pz); K.pad.add(px, waterY(w, px, pz) + 0.025, pz, r, 1, r, hash2(pz, px) * 6.28, hash2(px * 2, pz) < 0.5 ? '#3f6a2a' : '#4c7a30'); }
          if (hash2(qx, qz * 3) < 0.25) K.head.add(qx + 0.4, waterY(w, qx, qz) + 0.07, qz, 0.07, 0.05, 0.07, 0, '#f4f0e4');
        }
        // the shore itself: sedge and reed canary grass, a few shrubs (buttonbush, dogwood), none on lawns/pavement
        if (outLand !== 'paved' && outLand !== 'lawn') for (const d of [-0.7, -1.9, -3.2]) {
          const qx = x + nx * d + (hash2(x + d, z) - 0.5), qz = z + nz * d + (hash2(z, x + d) - 0.5); if (waterAt(qx, qz) || keepOff(qx, qz) || hash2(qx, qz) < 0.25) continue;
          if (d < -3 && hash2(qz, qx) < 0.18) K.shrub.add(qx, H(qx, qz), qz, 1.0 + 0.8 * hash2(qx, qz), 1.0 + 0.6 * hash2(qz, qx), 1.1, hash2(qx, qz) * 6, hash2(qx * 5, qz) < 0.5 ? '#3f6030' : '#4d6a34');
          else K.sedge.add(qx, H(qx, qz), qz, 0.55, 0.7 + 0.5 * hash2(qz, qx), 0.55, hash2(qx, qz) * 40, SEDGE[Math.floor(hash2(qz, qx * 3) * 4)]);
        }
        // wooded shore: duckweed mats, dead snags in the shallows, fallen logs
        if (outLand === 'wood' || outLand === 'scrub') {
          if (hash2(x * 0.37, z * 0.29) < 0.05) {
            const cx = x + nx * (4 + 5 * hash2(x, z)), cz = z + nz * (4 + 5 * hash2(z, x)), R = 4 + 8 * hash2(cx, cz), N = 12, y = waterY(w, cx, cz) + 0.02;
            const rr = Array.from({ length: N }, (_, i) => R * (0.6 + 0.5 * hash2(cx + i, cz)));
            for (let i = 0; i < N; i++) {
              const a0 = (i / N) * 6.283, a1 = ((i + 1) / N) * 6.283, p0 = [cx + Math.cos(a0) * rr[i], cz + Math.sin(a0) * rr[i]], p1 = [cx + Math.cos(a1) * rr[(i + 1) % N], cz + Math.sin(a1) * rr[(i + 1) % N]];
              if (!inPoly(p0[0], p0[1], P) || !inPoly(p1[0], p1[1], P)) continue;
              const cc = C('#7a9a2a').multiplyScalar(0.85 + 0.2 * hash2(cx, i));
              duck.tri([cx, y, cz], [p1[0], waterY(w, ...p1) + 0.02, p1[1]], [p0[0], waterY(w, ...p0) + 0.02, p0[1]], [0, 0], [0, 0], [0, 0], [cc.r, cc.g, cc.b]);
            }
          }
          if (hash2(x * 1.7, z * 0.3) < 0.035) { const d = 2 + 6 * hash2(z, x), qx = x + nx * d, qz = z + nz * d; if (inPoly(qx, qz, P)) { const h = 4 + 7 * hash2(qx, qz), r = 0.16 + 0.14 * hash2(qz, qx); K.snag.add(qx, H(qx, qz) - 0.3, qz, r, h, r, hash2(qx, qz) * 6, C('#8a8478').multiplyScalar(0.8 + 0.3 * hash2(qx, qz))); } }
          if (hash2(x * 0.9, z * 1.3) < 0.03) { const d = -2 - 5 * hash2(z, x), qx = x + nx * d, qz = z + nz * d, r = 0.15 + 0.15 * hash2(qx, qz); if (!keepOff(qx, qz)) K.log.add(qx, H(qx, qz) - r * 0.6, qz, 3 + 5 * hash2(qz, qx), r, r, Math.atan2(dz, dx) + (hash2(qx, qz) - 0.5), '#6a5e50'); }
        }
      }
      await slice();
    }
    await frame();
  }
  // emergent islands inside the big bog (cattail stands out in the open water)
  for (const w of WATER) if (w.big) {
    for (let z = w.bb[1]; z < w.bb[3]; z += 3.2) {
      for (let x = w.bb[0]; x < w.bb[2]; x += 3.2) {
        if (noise(x + 77, z - 31, 29) < 0.74 || !inFill(x, z)) continue;
        const qx = x + (hash2(x, z) - 0.5) * 2.4, qz = z + (hash2(z, x) - 0.5) * 2.4; if (!inPoly(qx, qz, w.poly) || keepOff(qx, qz)) continue;
        K.cattail.add(qx, H(qx, qz) - 0.15, qz, 0.9 + 0.5 * hash2(qz, qx), 1.4 + 0.7 * hash2(qx, qz), 0.9, hash2(qx, qz) * 40, CAT[Math.floor(hash2(qz, qx * 2) * 4)]);
      }
      await slice();
    }
    await frame();
  }
  ms.marsh = performance.now() - t0;

  // ---------------------------------------------------------------- restored prairie (big bluestem, switchgrass, coneflower, black-eyed Susan, blazing star)
  const FLOW = ['#9a4a8a', '#e3aa1e', '#8452a8', '#c05a9a', '#f0c030'];
  for (const p of PRAIRIE) {
    const [x0, z0, x1, z1] = p.bb;
    for (let z = z0; z < z1; z += 1.6) {
      for (let x = x0; x < x1; x += 1.6) {
        const qx = x + (hash2(x, z) - 0.5) * 1.5, qz = z + (hash2(z, x) - 0.5) * 1.5;
        if (!inPoly(qx, qz, p.poly) || dTrail(qx, qz) < 1.1 || hit(PARK, qx, qz) || hit(BLDG, qx, qz, 2) || waterAt(qx, qz)) continue;
        const h = hash2(qx * 2, qz), ht = 0.55 + 0.55 * hash2(qz, qx) * (0.5 + 0.7 * noise(qx, qz, 19));
        K.prairie.add(qx, H(qx, qz), qz, 0.9 + 0.5 * h, ht, 0.9 + 0.5 * h, h * 40, h < 0.45 ? '#8e9a58' : h < 0.75 ? '#a29c60' : h < 0.9 ? '#7a8c4a' : '#b0a46a');
        if (hash2(qx * 5, qz) < 0.14 + 0.2 * noise(qx + 40, qz, 23)) { const f = FLOW[Math.floor(hash2(Math.floor(qx / 9), Math.floor(qz / 9)) * FLOW.length)]; for (let i = 0; i < 3; i++) K.head.add(qx + (hash2(i, qx) - 0.5), H(qx, qz) + ht * (0.7 + 0.15 * hash2(qz, i)), qz + (hash2(qz, i) - 0.5), 0.07, 0.05, 0.07, 0, f); }
      }
      await slice();
    }
  }
  ms.prairie = performance.now() - t0;
  let plantTris = 0; for (const c of Object.values(K)) plantTris += c.finish(group);
  if (duck.tris) { const m = duck.mesh(); m.castShadow = false; m.name = 'bog_duckweed'; group.add(m); }
  await frame();

  // ---------------------------------------------------------------- trails, parking (beyond the ring; the zone draws the rest)
  const PM = (o, f) => new MeshStandardMaterial({ roughness: 0.95, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f, ...o });
  const pathBuf = {
    asph: new Buf(PM({ map: asphT, color: C('#9a9a96') }, -3)), chip: new Buf(PM({ color: C('#6e5238') }, -3)),
    dirt: new Buf(PM({ color: C('#7d6c52') }, -3)), grass: new Buf(PM({ map: grassT, color: C('#a8c070') }, -3)), lot: new Buf(PM({ map: asphT, color: C('#8a8a86') }, -4)),
  };
  const KIND = { service: 'asph', paved: 'asph', road: 'asph', chip: 'chip', dirt: 'dirt', grass: 'grass' };
  for (const w of D.ways) {
    const b = KIND[w.k]; if (!b) continue;
    for (const run of runsBeyond(w.pts, RZ)) ribbon(pathBuf[b], densify(run, 6), w.w, 0.17, 0.25);
  }
  for (const p of PARK) {
    const cut = Math.min(cutFor(p.id), RZ + 1); if (p.bb[1] >= cut) continue;
    const ring = cut > p.bb[3] ? p.poly : clipZ(p.poly, cut); if (ring.length >= 3) fillPoly(pathBuf.lot, ring, 0.19, 0.2);
  }
  for (const b of Object.values(pathBuf)) if (b.tris) { const m = b.mesh(); drape(m.geometry, H); m.castShadow = false; group.add(m); }
  await frame();

  // ---------------------------------------------------------------- structures: boardwalks, trailhead, Lilly Nature Center, amphitheatre
  const sidingT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#6e4a30'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { c.fillStyle = `rgba(${90 + (i * 37) % 30},${60 + (i * 17) % 20},${38},0.5)`; c.fillRect(i * 16, 0, 16, h); c.fillStyle = 'rgba(30,18,10,0.7)'; c.fillRect(i * 16, 0, 2, h); } });
  const deckT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#8a7a62'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(${100 + (i * 23) % 40},${88 + (i * 13) % 30},70,0.6)`; c.fillRect(0, i * 16, w, 15); c.fillStyle = 'rgba(40,32,24,0.8)'; c.fillRect(0, i * 16 + 15, w, 1); } });
  const KS = new Kit({
    deck: new MeshStandardMaterial({ map: deckT, roughness: 0.9 }), post: mat('#6a5a46', { roughness: 0.9 }), rail: mat('#7e6c54', { roughness: 0.85 }),
    wood: mat('#7a5a3a', { roughness: 0.8 }), iron: mat('#26282a', { roughness: 0.5, metalness: 0.6 }), shingle: mat('#4a3a2e', { roughness: 0.95, side: 2 }),
    stone: mat('#8e8478', { roughness: 0.95 }), siding: new MeshStandardMaterial({ map: sidingT, roughness: 0.85 }), roof: mat('#3d4a3a', { roughness: 0.55, metalness: 0.35, side: 2 }),
    glass: mat('#2a3640', { roughness: 0.08, metalness: 0.7 }), trim: mat('#d8d0c0', { roughness: 0.7 }), conc: mat('#a8a49c', { roughness: 0.95 }), bronze: mat('#6a4a2a', { roughness: 0.4, metalness: 0.7 }),
  });
  const floors = []; // { a, b, hw, y } segments and { pad } rectangles
  const navOpen = [];
  const deckH = (x, z) => { const w = waterAt(x, z); return Math.max(H(x, z), w ? waterY(w, x, z) : -1e9) + 0.42; };
  for (const bw of BW) {
    const pts = densify(bw.pts, 3);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue;
      const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, y = Math.max(deckH(a[0], a[1]), deckH(b[0], b[1]));
      KS.box('deck', L + 0.05, 0.1, bw.hw * 2, 0, -0.1, 0, mx, y, mz, yaw);
      for (const s of [-1, 1]) {
        KS.box('rail', L + 0.05, 0.09, 0.09, 0, 0.95, s * (bw.hw - 0.05), mx, y, mz, yaw);
        KS.box('rail', L + 0.05, 0.06, 0.05, 0, 0.5, s * (bw.hw - 0.05), mx, y, mz, yaw);
        KS.box('post', 0.12, 1.0 + 1.0, 0.12, -L / 2, -1.0, s * (bw.hw - 0.05), mx, y, mz, yaw);
      }
      floors.push({ a, b, hw: bw.hw, y }); navOpen.push([a[0], a[1], b[0], b[1], bw.hw * 2]);
    }
  }
  for (const p of PADS) {
    const y = deckH(p.x, p.z);
    KS.box('deck', p.w, 0.12, p.d, 0, -0.12, 0, p.x, y, p.z, p.yaw);
    for (const [lx, lz, w, d] of [[0, -p.d / 2, p.w, 0.09], [0, p.d / 2, p.w, 0.09], [p.w / 2, 0, 0.09, p.d]]) { KS.box('rail', w, 0.09, d, lx, 0.95, lz, p.x, y, p.z, p.yaw); KS.box('rail', w, 0.06, d, lx, 0.5, lz, p.x, y, p.z, p.yaw); }
    for (const lx of [-p.w / 2, 0, p.w / 2]) for (const lz of [-p.d / 2, p.d / 2]) KS.box('post', 0.14, 2.0, 0.14, lx, -1.0, lz, p.x, y, p.z, p.yaw);
    KS.box('post', 0.14, 2.0, 0.14, p.w / 2, -1.0, 0, p.x, y, p.z, p.yaw);
    bench(KS, p.x + Math.cos(p.yaw) * (p.w / 2 - 1.2), y, p.z - Math.sin(p.yaw) * (p.w / 2 - 1.2), p.yaw - Math.PI / 2, 1.6);
    floors.push({ pad: p, y }); navOpen.push([p.x, p.z, Math.max(p.w, p.d) / 2]);
  }
  // interpretive panel on the south deck (tilted lectern)
  const BOGMAP = canvasTex(512, 384, (c, w, h) => {
    c.fillStyle = '#e9e1c9'; c.fillRect(0, 0, w, h); c.fillStyle = '#2d4a2a'; c.fillRect(0, 0, w, 54);
    c.fillStyle = '#f1e8cf'; c.font = 'bold 30px Georgia, serif'; c.textAlign = 'center'; c.fillText('CELERY BOG NATURE AREA', w / 2, 38);
    const X = (x) => 40 + ((x + 2450) / 1300) * (w - 80), Z = (z) => 70 + ((z + 3350) / 1300) * (h - 90);
    c.fillStyle = '#c9d4a0'; for (const p of PRAIRIE) { c.beginPath(); p.poly.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.fill(); }
    c.fillStyle = '#8fae78'; for (const p of WOOD) { c.beginPath(); p.poly.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.fill(); }
    c.fillStyle = '#6f9fc0'; for (const p of WATER) { c.beginPath(); p.poly.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.fill(); }
    c.strokeStyle = '#7a4a22'; c.lineWidth = 2; c.setLineDash([5, 3]); for (const wy of D.ways) if (wy.k === 'chip' || wy.k === 'paved') { c.beginPath(); wy.pts.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.stroke(); }
    c.setLineDash([]); c.fillStyle = '#c0281e'; c.beginPath(); c.arc(X(-1676), Z(-2120), 7, 0, 7); c.fill(); c.fillStyle = '#222'; c.font = 'bold 15px sans-serif'; c.textAlign = 'left'; c.fillText('You are here', X(-1676) + 10, Z(-2120) + 5);
    c.fillText('Lilly Nature Center', X(-1868) - 140, Z(-2790) + 5);
  });
  const panel = (x, z, yaw, scale = 1) => {
    const y = H(x, z); KS.box('post', 0.12, 0.9, 0.12, -0.5 * scale, 0, 0, x, y, z, yaw); KS.box('post', 0.12, 0.9, 0.12, 0.5 * scale, 0, 0, x, y, z, yaw);
    const m = new Mesh(new BoxGeometry(1.3 * scale, 0.95 * scale, 0.03), new MeshStandardMaterial({ map: BOGMAP, roughness: 0.6 }));
    m.position.set(x, y + 0.9 + 0.35 * scale, z); m.rotation.set(0, yaw, 0); m.rotateX(-0.6); group.add(m);
  };
  // trailhead kiosk (timber posts, shingled hip roof, the trail map) at the info node
  const KX = -1675.8, KZ = -2117.8, ky = H(KX, KZ), kyaw = faceYaw(KX, KZ, KX - 6, KZ + 6);
  for (const lx of [-1.3, 1.3]) for (const lz of [-0.7, 0.7]) KS.box('post', 0.18, 2.5, 0.18, lx, 0, lz, KX, ky, KZ, kyaw);
  KS.add('shingle', hipRoof(3.2, 2.0, 0, 0.9, 0.35), KX, ky + 2.5, KZ, kyaw);
  KS.box('wood', 2.6, 1.3, 0.08, 0, 0.9, -0.62, KX, ky, KZ, kyaw);
  { const m = new Mesh(new BoxGeometry(2.3, 1.1, 0.02), new MeshStandardMaterial({ map: BOGMAP, roughness: 0.5 })); const c = Math.cos(kyaw), s = Math.sin(kyaw); m.position.set(KX - 0.57 * s, ky + 1.55, KZ - 0.57 * c); m.rotation.y = kyaw; group.add(m); }
  bench(KS, -1679.8, H(-1679.8, -2149.7), -2149.7, faceYaw(-1679.8, -2149.7, -1660, -2160));
  { const p = PADS[0]; panel(p.x - Math.cos(p.yaw) * 2.6 + 1.4 * Math.sin(p.yaw), p.z + Math.sin(p.yaw) * 2.6 + 1.4 * Math.cos(p.yaw), p.yaw + Math.PI / 2, 0.8); }
  // routed wood entrance sign by Lindberg Rd (yellow letters on brown, two posts)
  {
    const sx = -1737, sz = -2099, sy = H(sx, sz), syaw = 0; // faces south to the road
    for (const lx of [-1.7, 1.7]) KS.box('post', 0.22, 2.2, 0.22, lx, 0, 0, sx, sy, sz, syaw);
    const t = canvasTex(1024, 320, (c, w, h) => { c.fillStyle = '#4a3020'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(20,10,4,0.6)'; c.fillRect(0, i * 80 + 78, w, 3); } c.fillStyle = '#e8c45a'; c.textAlign = 'center'; c.font = 'bold 92px Georgia, serif'; c.fillText('CELERY BOG', w / 2, 112); c.font = 'bold 64px Georgia, serif'; c.fillText('NATURE AREA', w / 2, 196); c.font = '38px Georgia, serif'; c.fillText('West Lafayette Parks & Recreation', w / 2, 278); });
    const m = new Mesh(new BoxGeometry(3.3, 1.05, 0.1), [mat('#4a3020'), mat('#4a3020'), mat('#4a3020'), mat('#4a3020'), new MeshStandardMaterial({ map: t, roughness: 0.8 }), new MeshStandardMaterial({ map: t, roughness: 0.8 })]);
    m.position.set(sx, sy + 1.45, sz); m.castShadow = true; group.add(m);
    KS.box('wood', 3.6, 0.1, 0.24, 0, 2.0, 0, sx, sy, sz, syaw);
  }
  // Lilly Nature Center: stone base, cedar siding, glass to the bog, green standing-seam gable roof, deck
  const solids = [];
  {
    const B = BLDG.find((b) => b.id === 'way/301917339'), P = B.poly, base = Math.min(...P.map(([x, z]) => H(x, z))), top = base + 4.3;
    let best = null; // min-area oriented box over the edge directions
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(ang), s = Math.sin(ang);
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, z] of P) { const u = x * c + z * s, v = -x * s + z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, ang, c, s, u0, u1, v0, v1 };
    }
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      KS.box('stone', L + 0.3, 0.9, 0.3, 0, 0, 0, mx, base - 0.3, mz, yaw);
      KS.box('siding', L + 0.24, top - base - 0.6, 0.24, 0, 0.6, 0, mx, base, mz, yaw);
      // outward normal: windows on walls facing the bog (east) and the deck
      let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; if (inPoly(mx + nx, mz + nz, P)) { nx = -nx; nz = -nz; }
      if (nx > 0.35 && L > 3) { const n = Math.floor(L / 2.2); for (let k = 0; k < n; k++) { const lx = -L / 2 + (k + 0.5) * (L / n); KS.box('glass', L / n - 0.35, 2.1, 0.06, lx, 1.1, 0, mx + nx * 0.13, base, mz + nz * 0.13, yaw); KS.box('trim', L / n - 0.2, 0.12, 0.1, lx, 3.22, 0, mx + nx * 0.13, base, mz + nz * 0.13, yaw); } }
      else if (L > 4) { const n = Math.floor(L / 4.5); for (let k = 0; k < n; k++) KS.box('glass', 1.1, 1.2, 0.06, -L / 2 + (k + 0.5) * (L / n), 1.7, 0, mx + nx * 0.13, base, mz + nz * 0.13, yaw); }
    }
    // gable roof over the oriented box (ridge along the long side), 0.9 m overhang
    const { c, s, u0, u1, v0, v1 } = best, longU = u1 - u0 >= v1 - v0, o = 0.9, rise = 2.4;
    const W = (p, q, y) => [p * c - q * s, y, p * s + q * c]; // (u, v) -> world
    const roofB = new Buf(KS.mats.roof), gab = new Buf(KS.mats.siding);
    if (longU) {
      const um = [u0 - o, u1 + o], vm = (v0 + v1) / 2, ya = top, yr = top + rise;
      roofB.q(W(um[0], v0 - o, ya), W(um[1], v0 - o, ya), W(um[1], vm, yr), W(um[0], vm, yr)); roofB.q(W(um[1], v1 + o, ya), W(um[0], v1 + o, ya), W(um[0], vm, yr), W(um[1], vm, yr));
      for (const u of [u0, u1]) gab.tri(W(u, v0, ya), W(u, v1, ya), W(u, vm, yr - 0.1), [0, 0], [v1 - v0, 0], [(v1 - v0) / 2, rise]);
    } else {
      const vm = [v0 - o, v1 + o], um = (u0 + u1) / 2, ya = top, yr = top + rise;
      roofB.q(W(u0 - o, vm[1], ya), W(u0 - o, vm[0], ya), W(um, vm[0], yr), W(um, vm[1], yr)); roofB.q(W(u1 + o, vm[0], ya), W(u1 + o, vm[1], ya), W(um, vm[1], yr), W(um, vm[0], yr));
      for (const v of [v0, v1]) gab.tri(W(u0, v, ya), W(u1, v, ya), W(um, v, yr - 0.1), [0, 0], [u1 - u0, 0], [(u1 - u0) / 2, rise]);
    }
    for (const b of [roofB, gab]) { const m = b.mesh(); m.name = 'bog_lnc'; group.add(m); }
    // ceiling slab so the roof reads closed from below the overhang
    { const g = new Buf(KS.mats.trim); fillPoly(g, P, top - 0.02, 0.25); const m = g.mesh(); group.add(m); }
    // bog-side deck (east), 2 steps down
    const cx = P.reduce((a, p) => a + p[0], 0) / P.length, cz = P.reduce((a, p) => a + p[1], 0) / P.length;
    const dir = Math.abs(c) > Math.abs(s) ? [Math.sign(c), Math.sign(s)] : [-Math.sign(s), Math.sign(c)];
    const ex = Math.max(...P.map(([x]) => x)), dX = ex + 3, dZ = cz, dyaw = 0; void dir;
    KS.box('deck', 6, 0.12, 9, 0, 0.35, 0, dX, base, dZ, dyaw);
    for (const lz of [-4.5, 4.5]) KS.box('rail', 6, 0.08, 0.08, 0, 1.3, lz, dX, base, dZ, dyaw);
    KS.box('rail', 0.08, 0.08, 9, 3, 1.3, 0, dX, base, dZ, dyaw);
    for (const [lx, lz] of [[-3, -4.5], [3, -4.5], [3, 0], [3, 4.5], [-3, 4.5]]) KS.box('post', 0.12, 1.4, 0.12, lx, 0, lz, dX, base, dZ, dyaw);
    floors.push({ pad: { x: dX, z: dZ, yaw: 0, w: 6, d: 9 }, y: base + 0.47 });
    solids.push({ poly: P, baseY: base - 0.3, topY: top + rise });
    // sign over the entry
    const t = canvasTex(1024, 192, (c2, w, h) => { c2.fillStyle = '#3a2a1c'; c2.fillRect(0, 0, w, h); c2.fillStyle = '#efe4c4'; c2.textAlign = 'center'; c2.font = 'bold 84px Georgia, serif'; c2.fillText('LILLY NATURE CENTER', w / 2, 120); });
    const sm = new Mesh(new BoxGeometry(5.2, 0.95, 0.06), new MeshStandardMaterial({ map: t, roughness: 0.8 }));
    const sxz = [cx + 0, cz + 0]; let far = P[0]; for (const p of P) if (p[1] > far[1]) far = p; // south-most corner side (parking side)
    sm.position.set((far[0] + sxz[0]) / 2, base + 3.4, far[1] - 0.3 + (sxz[1] - far[1]) * 0.1); sm.rotation.y = 0; group.add(sm);
  }
  // amphitheatre: stone seat tiers in a half ring facing a small stage
  {
    const A = BLDG.find((b) => b.id === 'way/1087264730'); if (A) {
      const ax = A.poly.reduce((a, p) => a + p[0], 0) / A.poly.length, az = A.poly.reduce((a, p) => a + p[1], 0) / A.poly.length, ay = H(ax, az);
      for (let t = 0; t < 4; t++) for (let i = 0; i < 9; i++) { const ang = -Math.PI / 2 + (i / 8) * Math.PI - Math.PI / 2, r = 3.2 + t * 1.1, x = ax + Math.cos(ang) * r, z = az + Math.sin(ang) * r; KS.box('stone', 1.25 + t * 0.4, 0.42 + t * 0.2, 0.55, 0, 0, 0, x, ay - 0.1, z, -ang + Math.PI / 2); }
      KS.box('conc', 5, 0.3, 3, 0, 0, 0, ax, ay - 0.1, az + 1.2, 0);
    }
  }
  // "Lilies" sculpture, benches, bike racks at the OSM nodes north of the ring
  for (const n of D.nodes) {
    const y = H(n.x, n.z);
    if (n.k === 'bench' && n.z < -2200) bench(KS, n.x, y, n.z, faceYaw(n.x, n.z, n.x + 5, n.z));
    if (n.k === 'bikes') for (let i = 0; i < 4; i++) { KS.box('iron', 0.05, 0.75, 0.05, -0.35, 0, i * 0.8, n.x, y, n.z, 0); KS.box('iron', 0.05, 0.75, 0.05, 0.35, 0, i * 0.8, n.x, y, n.z, 0); KS.box('iron', 0.75, 0.05, 0.05, 0, 0.72, i * 0.8, n.x, y, n.z, 0); }
    if (n.k === 'artwork') {
      KS.box('conc', 1.6, 0.4, 1.6, 0, 0, 0, n.x, y, n.z, 0);
      for (let i = 0; i < 3; i++) { const a = i * 2.1, h = 2.2 + i * 0.5, bx = n.x + Math.cos(a) * 0.3, bz = n.z + Math.sin(a) * 0.3; KS.add('bronze', new CylinderGeometry(0.035, 0.05, h, 5).translate(0, h / 2, 0), bx, y + 0.4, bz); for (let p = 0; p < 5; p++) KS.add('bronze', new CylinderGeometry(0.02, 0.18, 0.75, 4).translate(0, 0.37, 0).rotateZ(0.7).rotateY((p / 5) * 6.28 + a), bx, y + 0.4 + h, bz); }
    }
  }
  const structTris = KS.meshes(group);
  ms.struct = performance.now() - t0;
  await frame();

  // ---------------------------------------------------------------- trees: woods, scrub, shore trees (outside zone.bounds only: context trees end there)
  const TL = [];
  const okTree = (x, z, m = 2.5) => outsideBounds(x, z) && !waterAt(x, z) && dTrail(x, z) > m && dBoard(x, z) > m && !hit(PARK, x, z, 1) && !hit(BLDG, x, z, 4) && Math.hypot(x - VIEW[0], z - VIEW[1]) > 9;
  const WSP = ['maple', 'maple', 'oak', 'maple', 'locust', 'linden', 'oak', 'maple'];
  for (const w of WOOD) for (let z = w.bb[1]; z < w.bb[3]; z += 7.5) { for (let x = w.bb[0]; x < w.bb[2]; x += 7.5) { const qx = x + (hash2(x, z) - 0.5) * 6.5, qz = z + (hash2(z, x) - 0.5) * 6.5; if (inPoly(qx, qz, w.poly) && okTree(qx, qz)) TL.push({ x: qx, z: qz, y: H(qx, qz), kind: WSP[Math.floor(hash2(qz, qx) * WSP.length)], scale: 0.8 + 0.55 * hash2(qx * 3, qz), wood: true }); } await slice(); }
  for (const w of SCRUB) for (let z = w.bb[1]; z < w.bb[3]; z += 13) for (let x = w.bb[0]; x < w.bb[2]; x += 13) { const qx = x + (hash2(x, z) - 0.5) * 11, qz = z + (hash2(z, x) - 0.5) * 11; if (inPoly(qx, qz, w.poly) && okTree(qx, qz) && noise(qx, qz, 40) > 0.35) TL.push({ x: qx, z: qz, y: H(qx, qz), kind: hash2(qx, qz) < 0.5 ? 'pear' : 'locust', scale: 0.55 + 0.35 * hash2(qz, qx), wood: true }); }
  // a few scattered trees and shrub groups in the prairie, and shore trees (silver maple, cottonwood) where the shore is open
  for (const p of PRAIRIE) for (let z = p.bb[1]; z < p.bb[3]; z += 30) for (let x = p.bb[0]; x < p.bb[2]; x += 30) { const qx = x + (hash2(x, z) - 0.5) * 26, qz = z + (hash2(z, x) - 0.5) * 26; if (inPoly(qx, qz, p.poly) && okTree(qx, qz, 4) && hash2(qx, qz) < 0.3) TL.push({ x: qx, z: qz, y: H(qx, qz), kind: hash2(qz, qx) < 0.6 ? 'oak' : 'locust', scale: 0.8 + 0.5 * hash2(qx, qz) }); }
  for (const w of WATER) { const P = w.poly; let acc = 0; for (let e = 0; e < P.length; e++) { const a = P[e], b = P[(e + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); acc += L; while (acc > 22) { acc -= 22; const t = 1 - acc / Math.max(L, 0.01), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; let nx = -(b[1] - a[1]) / (L || 1), nz = (b[0] - a[0]) / (L || 1); if (inPoly(x + nx * 2, z + nz * 2, P)) { nx = -nx; nz = -nz; } const d = 4 + 5 * hash2(x, z), qx = x + nx * d, qz = z + nz * d; const lnd = land(qx, qz); if ((lnd === 'field' || lnd === 'scrub' || lnd === 'prairie') && okTree(qx, qz, 3) && hash2(qz, qx) < 0.55 && inFill(qx, qz)) TL.push({ x: qx, z: qz, y: H(qx, qz), kind: hash2(qx, qz * 2) < 0.7 ? 'maple' : 'linden', scale: 1.0 + 0.4 * hash2(qx, qz) }); } } }
  const trees = buildWalkTrees({ trees: TL });
  group.add(trees);
  ms.trees = performance.now() - t0;

  // ---------------------------------------------------------------- pump: tree LOD + streamed marsh/prairie cells
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.position.set(lod.centre[0], H(lod.centre[0], lod.centre[1]), lod.centre[1]);
  pump.onBeforeRender = (r, sc, camera) => { if (auxCamera(camera)) return; trees.update?.(camera); for (const c of Object.values(K)) c.update(camera.position.x, camera.position.z); };
  group.add(pump);

  const floor = (x, z) => {
    let best;
    for (const f of floors) {
      if (f.pad) { const p = f.pad, c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = x - p.x, dz = z - p.z, u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) <= p.w / 2 && Math.abs(v) <= p.d / 2) best = Math.max(best ?? -1e9, f.y); }
      else if (distSeg(x, z, f.a, f.b) <= f.hw) best = Math.max(best ?? -1e9, f.y);
    }
    return best;
  };
  const stats = { tris: Math.round(plantTris + structTris), trees: TL.length, shore: shoreN, ms: Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, Math.round(v)])), cells: Object.fromEntries(Object.entries(K).map(([k, c]) => [k, c.n])) };
  group.userData.stats = stats;
  if (typeof window !== 'undefined') (window.__ctx ||= {}).bog = stats;
  // the campus grass tufts run past the zone mask here (lobes): keep them off water, parking, buildings, trails and boardwalks
  const seg = (a, b, hw) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * hw, nz = (dx / L) * hw; return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]; };
  const noGrass = [...WATER, ...PARK, ...BLDG].map((o) => o.poly);
  for (const w of D.ways) for (let i = 1; i < w.pts.length; i++) noGrass.push(seg(w.pts[i - 1], w.pts[i], w.w / 2 + 0.3));
  for (const b of BW) for (let i = 1; i < b.pts.length; i++) noGrass.push(seg(b.pts[i - 1], b.pts[i], b.hw + 0.3));
  return {
    id: ID, group, solids, terrainAware: true, replaces: lod.replaces, clear: [], stats, navOpen, floor, noGrass,
    view: { x: VIEW[0], z: VIEW[1], yaw: yawTo(VIEW[0], VIEW[1], VIEW[2], VIEW[3]), label: 'Celery Bog Nature Area', category: 'Landmarks' },
    update() {},
  };
}
