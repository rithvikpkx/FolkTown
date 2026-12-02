// Far layer (team context): low-detail West Lafayette east bank, downtown and east Lafayette beyond the ring, out to x 6.5 km.
// Baked by tools/alt-context/build-ctx-far.py from OSM (ODbL) into public/campus/ctx/:
//   far-ground.jpg  5 m/px colour map (landuse, yards with canopy, parks, water, roads, rail, parking) on the horizon-apron cells
//   far-bld.bin     ~15.5k footprints: houses as gable/hip boxes on their minimum rectangle, the rest extruded flat-roofed blocks
//   far-veg.bin     ~38k trees (woods, street, yard, park), handed to the walk tree set as 2-triangle GPU impostors in 2 km chunks
// Everything sits on the apron surface exactly: heights repeat ground.js horizonGeometry (640 m cells around the ring chunk grid,
// edge height fading to the regional mean, gentle swells) with its triangle split, and inside the chunk grid terrain.heightAt.
// Static, one-off build (merged per 2 km chunk, a few dozen draws), no per-frame work. ?far=0 turns it off.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, ShapeUtils, TextureLoader, Vector2 } from 'three';

const X0 = 768, X1 = 6528, Z0 = -3840, Z1 = 4480; // baked extent (aligned to the apron cells)
const CH = 256, S = 640, FAR = 26000; // ground.js chunkedTerrainGround / horizonGeometry constants
const WALL = ['#d9d6cc', '#d6c9a4', '#b9bab4', '#8d9aa3', '#b59f7f', '#8a4a3a', '#6e3d32', '#9aa58a', '#d8c58a', '#a7a39a', '#c9c3b6', '#7d5446'].map((h) => new Color(h));
const ROOF = ['#3f4144', '#2f3033', '#5a4636', '#6b6760', '#8e8e8a', '#4c4c4c', '#6a3b2e'].map((h) => new Color(h));
const frame = () => new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 0)));
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

/** the apron / terrain surface height used by everything in this layer */
export function farGround(terrain, ring) {
  const gx0 = Math.floor(ring.minX / CH) * CH, gz0 = Math.floor(ring.minZ / CH) * CH, gx1 = Math.ceil(ring.maxX / CH) * CH, gz1 = Math.ceil(ring.maxZ / CH) * CH;
  const ax = gx0 - Math.ceil(FAR / S) * S, az = gz0 - Math.ceil(FAR / S) * S;
  const cx = Math.max(gx0, Math.min(gx1, 0)), cz = Math.max(gz0, Math.min(gz1, 0)), yC = terrain.heightAt(cx, cz) - 4;
  const cache = new Map();
  const vY = (i, j) => {
    const k = i * 100003 + j; let y = cache.get(k);
    if (y !== undefined) return y;
    const x = ax + i * S, z = az + j * S, qx = Math.max(gx0, Math.min(gx1, x)), qz = Math.max(gz0, Math.min(gz1, z));
    const out = Math.hypot(x - qx, z - qz), yE = terrain.heightAt(qx, qz), w = Math.min(1, out / 4000);
    y = yE * (1 - w) + yC * w + Math.sin(x * 0.0011 + 1.3) * Math.sin(z * 0.0009) * 6 * w - (out > 0 ? 1.5 : 0);
    cache.set(k, y); return y;
  };
  const hole = (i, j) => { const mx = ax + (i + 0.5) * S, mz = az + (j + 0.5) * S; return mx > gx0 && mx < gx1 && mz > gz0 && mz < gz1; };
  const apron = (x, z) => {
    const fi = (x - ax) / S, fj = (z - az) / S, i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    const a = vY(i, j), c = vY(i + 1, j), d = vY(i, j + 1), e = vY(i + 1, j + 1);
    return u + v <= 1 ? a + u * (c - a) + v * (d - a) : e + (1 - u) * (d - e) + (1 - v) * (c - e); // triangles a,d,c / c,d,e
  };
  const inGrid = (x, z) => x > gx0 && x < gx1 && z > gz0 && z < gz1 && hole(Math.floor((x - ax) / S), Math.floor((z - az) / S));
  const at = (x, z) => (inGrid(x, z) ? terrain.heightAt(x, z) : apron(x, z));
  return { at, apron, vY, hole, ax, az, gx0, gx1, gz0, gz1 };
}

function groundMesh(F, base) {
  const pos = [], uv = [];
  const i0 = Math.round((X0 - F.ax) / S), i1 = Math.round((X1 - F.ax) / S), j0 = Math.round((Z0 - F.az) / S), j1 = Math.round((Z1 - F.az) / S);
  const P = (i, j) => { const x = F.ax + i * S, z = F.az + j * S; pos.push(x, F.vY(i, j) + 0.05, z); uv.push((x - X0) / (X1 - X0), 1 - (z - Z0) / (Z1 - Z0)); };
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    if (F.hole(i, j)) continue;
    P(i, j); P(i, j + 1); P(i + 1, j); P(i + 1, j); P(i, j + 1); P(i + 1, j + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  const tex = new TextureLoader().load(base + 'far-ground.jpg');
  tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8;
  const m = new Mesh(g, new MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.name = 'ctx_far_ground'; m.matrixAutoUpdate = false; m.receiveShadow = false;
  return m;
}

// buildings: per 2 km chunk, non-indexed, flat shaded, vertex colours (walls darken toward the ground)
async function buildingMeshes(buf, F, mat) {
  const dv = new DataView(buf), n = dv.getUint32(0, true), chunks = new Map();
  const get = (x, z) => { const k = Math.floor(x / 2048) * 4096 + Math.floor(z / 2048); let c = chunks.get(k); if (!c) chunks.set(k, (c = { p: [], n: [], c: [] })); return c; };
  const T = new Color();
  let o = 4, tris = 0, t0 = performance.now();
  for (let b = 0; b < n; b++) {
    const cnt = dv.getUint8(o), roof = dv.getUint8(o + 1), wall = WALL[dv.getUint8(o + 2)], rc = ROOF[dv.getUint8(o + 3)], eave = dv.getUint16(o + 4, true) / 10, rise = dv.getUint16(o + 6, true) / 10;
    o += 8;
    const ring = [];
    for (let i = 0; i < cnt; i++, o += 4) ring.push([dv.getInt16(o, true) / 4, dv.getInt16(o + 2, true) / 4]);
    let cx = 0, cz = 0; for (const [x, z] of ring) { cx += x; cz += z; } cx /= cnt; cz /= cnt;
    let y0 = F.at(cx, cz); for (const [x, z] of ring) y0 = Math.min(y0, F.at(x, z));
    const yb = y0 - 0.6, yt = y0 + eave, C = get(cx, cz), h = hash(cx, cz);
    const wc = T.copy(wall).multiplyScalar(0.9 + h * 0.2).clone(), wd = wc.clone().multiplyScalar(0.62), rcc = rc.clone().multiplyScalar(0.9 + hash(cz, cx) * 0.2);
    const tri = (a, b_, c, ca, cb, cc) => {
      const ux = b_[0] - a[0], uy = b_[1] - a[1], uz = b_[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      C.p.push(...a, ...b_, ...c); C.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); C.c.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b); tris++;
    };
    // walls (the material is double-sided, so the footprint winding does not matter)
    for (let i = 0; i < cnt; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % cnt];
      const A = [ax, yb, az], B = [bx, yb, bz], Ct = [bx, yt, bz], D = [ax, yt, az];
      tri(A, Ct, B, wd, wc, wd); tri(A, D, Ct, wd, wc, wc);
    }
    if (roof && cnt === 4) {
      const [p0, p1, p2, p3] = ring, m = (a, b_) => [(a[0] + b_[0]) / 2, (a[1] + b_[1]) / 2];
      let r0 = m(p3, p0), r1 = m(p1, p2);
      const v = (q, y) => [q[0], y, q[1]], yr = yt + rise;
      if (roof === 2) { const L = Math.hypot(r1[0] - r0[0], r1[1] - r0[1]), k = Math.min(0.45, (Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2) / (L || 1)); const d0 = [(r1[0] - r0[0]) * k, (r1[1] - r0[1]) * k]; r0 = [r0[0] + d0[0], r0[1] + d0[1]]; r1 = [r1[0] - d0[0], r1[1] - d0[1]]; }
      // two slopes (p0 p1 r1 r0) and (p2 p3 r0 r1), then the gable ends (wall colour) or hip ends (roof colour)
      tri(v(p0, yt), v(r1, yr), v(p1, yt), rcc, rcc, rcc); tri(v(p0, yt), v(r0, yr), v(r1, yr), rcc, rcc, rcc);
      tri(v(p2, yt), v(r0, yr), v(p3, yt), rcc, rcc, rcc); tri(v(p2, yt), v(r1, yr), v(r0, yr), rcc, rcc, rcc);
      const ec = roof === 1 ? wc : rcc;
      tri(v(p1, yt), v(r1, yr), v(p2, yt), ec, ec, ec); tri(v(p3, yt), v(r0, yr), v(p0, yt), ec, ec, ec);
    } else {
      const contour = ring.map(([x, z]) => new Vector2(x, z)), fs = ShapeUtils.triangulateShape(contour, []);
      for (const [a, b_, c] of fs) tri([ring[a][0], yt, ring[a][1]], [ring[c][0], yt, ring[c][1]], [ring[b_][0], yt, ring[b_][1]], rcc, rcc, rcc);
    }
    if (performance.now() - t0 > 8) { await frame(); t0 = performance.now(); }
  }
  const out = [];
  for (const c of chunks.values()) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(c.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(c.n, 3)); g.setAttribute('color', new Float32BufferAttribute(c.c, 3));
    g.computeBoundingBox(); g.computeBoundingSphere();
    const m = new Mesh(g, mat); m.name = 'ctx_far_blocks'; m.matrixAutoUpdate = false; m.castShadow = false; m.receiveShadow = false;
    out.push(m);
  }
  return { meshes: out, tris, n };
}

/** zone with .ring; opts.terrain (campus/terrain.js sampler), opts.trees (walk tree group with addTrees). Returns a Group with stats. */
export async function buildFar(zone, opts = {}) {
  const T = opts.terrain, g = new Group(); g.name = 'ctx_far';
  g.stats = { blocks: 0, tris: 0, trees: 0, ms: 0 };
  if (!zone.ring || !T || T.flat) return g;
  const t0 = performance.now(), base = (import.meta.env?.BASE_URL ?? '/') + 'campus/ctx/';
  const F = farGround(T, zone.ring);
  const gm = groundMesh(F, base); g.add(gm);
  const [bb, vb] = await Promise.all([fetch(base + 'far-bld.bin').then((r) => r.arrayBuffer()), fetch(base + 'far-veg.bin').then((r) => r.arrayBuffer())]);
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: DoubleSide });
  const B = await buildingMeshes(bb, F, mat);
  g.add(...B.meshes);
  const dv = new DataView(vb), list = [];
  for (let i = 0; i < dv.byteLength / 8; i++) {
    const x = dv.getInt16(i * 8, true) / 4, z = dv.getInt16(i * 8 + 2, true) / 4, s = dv.getUint8(i * 8 + 5) / 100, cls = dv.getUint8(i * 8 + 6);
    list.push({ x, z, y: F.at(x, z), scale: s, wood: cls === 1, far: true });
  }
  if (opts.trees?.addTrees) opts.trees.addTrees(list);
  g.stats = { blocks: B.n, tris: B.tris + gm.geometry.attributes.position.count / 3, trees: list.length, ms: Math.round(performance.now() - t0) };
  return g;
}
