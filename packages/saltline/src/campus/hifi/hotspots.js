// Hotspot loader for the high-fidelity map (shooter and ?walk=1 alike).
// Every src/campus/hotspots/*.js module is imported (lazy chunks, fetched in parallel) and built with the contract
//   export async function build(G, zone) -> { id, group, solids: [[x,z]...][], update?(t), stats?, clear?: [[x,z]...][], view?: {x,z,yaw} }
// What the loader does with a result:
//  - massing replacement: a zone footprint is dropped from the massing when its id equals `id` or a returned solid covers >30% of it;
//  - collision: each solid becomes a physics prism (height = tallest geometry of the group above the solid, from a 2 m
//    height field of the group's vertices) and a nav footprint, so bots path around it; walk mode pushes out of the polygons;
//  - `clear` (optional extension): polygons where the module draws its own ground cover — region trees and furniture there are removed;
//  - `update(t)` is called every frame; the group is hidden beyond HIDE metres (the camera far plane is 900 m);
//  - a module that throws, times out or returns no group is reported in `failed` and its footprints keep their massing.
// Old special modules: when hotspots/belltower.js (or walc.js) is absent or fails, the caller falls back to landmarks.js / walc.js.
// URL: ?hot=a,b (only these), ?hot=0 (none), ?stubs=1 (also load the integrator's test stubs from src/campus/hifi/stubs/).
import { Box3, Matrix4, Vector3 } from 'three';

const modules = import.meta.glob('../hotspots/*.js');
const stubs = import.meta.glob('./stubs/*.js');
const TIMEOUT = 90000, HIDE = 1100, CELL = 2;
const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
export const bbox2 = (poly) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return [x0, z0, x1, z1]; };
const overlaps = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
const param = (k) => (typeof location !== 'undefined' ? new URLSearchParams(location.search).get(k) : null);

/** fraction of `poly` (sampled 10x10) inside any of the solids (each {poly, bb}) */
function coverage(poly, solids) {
  const bb = bbox2(poly), cand = solids.filter((s) => overlaps(bb, s.bb));
  if (!cand.length) return 0;
  let n = 0, hit = 0;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
    const x = bb[0] + ((i + 0.5) / 10) * (bb[2] - bb[0]), z = bb[1] + ((j + 0.5) / 10) * (bb[3] - bb[1]);
    if (!inPoly(x, z, poly)) continue;
    n++; if (cand.some((s) => inPoly(x, z, s.poly))) hit++;
  }
  return n ? hit / n : 0;
}

// max world-space y of the group's geometry per 2 m cell (vertices; instanced meshes by instance bounding box)
function heightField(group) {
  const H = new Map(), v = new Vector3(), b = new Box3();
  const put = (x, y, z) => { const k = Math.floor(x / CELL) * 100003 + Math.floor(z / CELL); const o = H.get(k); if (o === undefined || y > o) H.set(k, y); };
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const pos = o.geometry.attributes.position;
    if (o.isInstancedMesh) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m4); b.copy(o.geometry.boundingBox).applyMatrix4(m4).applyMatrix4(o.matrixWorld);
        for (let x = b.min.x; x <= b.max.x + CELL; x += CELL) for (let z = b.min.z; z <= b.max.z + CELL; z += CELL) put(Math.min(x, b.max.x), b.max.y, Math.min(z, b.max.z));
      }
      return;
    }
    const step = Math.max(1, Math.floor(pos.count / 400000)); // huge meshes: sample
    for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); put(v.x, v.y, v.z); }
  });
  return H;
}
const m4 = new Matrix4();

function solidTop(H, poly, fallback) {
  const [x0, z0, x1, z1] = bbox2(poly);
  let top = -Infinity, near = -Infinity;
  for (let x = Math.floor((x0 - 1) / CELL); x <= Math.floor((x1 + 1) / CELL); x++) for (let z = Math.floor((z0 - 1) / CELL); z <= Math.floor((z1 + 1) / CELL); z++) {
    const y = H.get(x * 100003 + z);
    if (y === undefined) continue;
    near = Math.max(near, y);
    if (inPoly((x + 0.5) * CELL, (z + 0.5) * CELL, poly)) top = Math.max(top, y);
  }
  const t = top > -Infinity ? Math.max(top, near * 0.999) : near > -Infinity ? near : fallback; // cells inside, else the border cells (roof corners)
  return Math.min(90, Math.max(1.2, t));
}

const withTimeout = (p, ms, name) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(`${name}: build timed out after ${ms / 1000}s`)), ms))]);

/**
 * Build every present hotspot module in parallel.
 * @returns {Promise<{ list: Array<{name,id,group,solids:Array<{poly,bb,top}>,clear,view,centre,radius,stats}>, replaced: Set<string>, names: string[], failed: string[], solids: number[][][] }>}
 */
export async function loadAllHotspots(G, zone, { protect = [], filter = param('hot') } = {}) {
  const out = { list: [], replaced: new Set(), names: [], failed: [], solids: [], ms: {} };
  if (filter === '0') return out;
  const want = filter ? new Set(filter.split(',')) : null;
  const entries = Object.entries(modules).concat(param('stubs') === '1' ? Object.entries(stubs) : []);
  const t0 = performance.now();
  const built = await Promise.all(entries.map(async ([path, load]) => {
    const name = path.replace(/^.*\/|\.js$/g, '');
    if (want && !want.has(name)) return null;
    try {
      const mod = await load();
      if (typeof mod.build !== 'function') throw new Error('no build() export');
      const ts = performance.now();
      const h = await withTimeout(Promise.resolve(mod.build(G, zone)), TIMEOUT, name);
      if (!h || !h.group || !h.group.isObject3D) throw new Error('build returned no group');
      out.ms[name] = Math.round(performance.now() - ts);
      return { name, h };
    } catch (e) {
      console.warn('[hotspots]', name, 'failed, keeping massing:', (e && e.message) || e);
      out.failed.push(name);
      return null;
    }
  }));
  for (const r of built) {
    if (!r) continue;
    const { name, h } = r;
    try {
      const H = heightField(h.group), box = new Box3().setFromObject(h.group);
      const gTop = isFinite(box.max.y) ? box.max.y : 10;
      const solids = (h.solids || []).filter((p) => Array.isArray(p) && p.length > 2).map((p) => {
        const poly = p.map((q) => [+q[0], +q[1]]);
        const area = Math.abs(poly.reduce((a, q, i) => { const n = poly[(i + 1) % poly.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
        return { poly, bb: bbox2(poly), top: solidTop(H, poly, area > 150 ? gTop : 3) };
      });
      const c = isFinite(box.min.x) ? box.getCenter(new Vector3()) : new Vector3();
      const radius = isFinite(box.min.x) ? Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2 : 50;
      out.list.push({ name, id: h.id || name, group: h.group, solids, clear: (h.clear || []).map((p) => ({ poly: p, bb: bbox2(p) })), view: h.view, centre: { x: c.x, z: c.z }, radius, top: gTop, stats: h.stats, update: h.update });
      out.names.push(name);
      out.solids.push(...solids.map((s) => s.poly));
    } catch (e) { console.warn('[hotspots]', name, 'post-processing failed, keeping massing:', e); out.failed.push(name); }
  }
  // massing replacement
  const all = out.list.flatMap((l) => l.solids);
  const ids = new Set(out.list.map((l) => l.id));
  for (const c of zone.colliders) {
    if (protect.includes(c.id) || !c.poly || c.poly.length < 3) continue;
    if (ids.has(c.id) || coverage(c.poly, all) > 0.3) out.replaced.add(c.id);
  }
  out.totalMs = Math.round(performance.now() - t0);
  return out;
}

/** add hotspot groups to the scene, solids to physics, ticks + distance culling to G.campusTick */
export function installHotspots(G, root, hot, { physics = true } = {}) {
  for (const l of hot.list) {
    root.add(l.group);
    if (physics && G.physics) for (const s of l.solids) {
      const flat = s.poly.flatMap((p) => p);
      try { G.physics.addPrism(flat, 0, s.top, { surface: 'concrete', noNav: true }); } catch (e) { console.warn('[hotspots] bad solid in', l.name, e); }
    }
  }
  let acc = 1;
  (G.campusTick = G.campusTick || []).push((t) => {
    for (const l of hot.list) if (l.update && l.group.visible) { try { l.update(t); } catch (e) { if (!l.err) { l.err = 1; console.warn('[hotspots]', l.name, 'update threw', e); } } }
    if ((acc += 1) < 20 || !G.camera) return; // every ~20 frames
    acc = 0;
    const p = G.camera.position;
    for (const l of hot.list) l.group.visible = Math.hypot(p.x - l.centre.x, p.z - l.centre.z) - l.radius < HIDE;
  });
}

/** nav-grid footprints for the solids (loadCampus-shaped) */
export const navFootprints = (hot) => hot.list.flatMap((l) => l.solids.map((s) => ({ id: l.id, poly: s.poly.flatMap((p) => p), base: 0, top: s.top, minX: s.bb[0], minZ: s.bb[1], maxX: s.bb[2], maxZ: s.bb[3] })));

/** true when (x,z) is inside a hotspot `clear` polygon or within `pad` m of a hotspot solid's box */
export function hotspotCovers(hot, pad = 0.8) {
  const boxes = hot.list.flatMap((l) => l.solids.map((s) => s.bb)), clears = hot.list.flatMap((l) => l.clear);
  return (x, z) => boxes.some((b) => x > b[0] - pad && x < b[2] + pad && z > b[1] - pad && z < b[3] + pad) || clears.some((c) => x > c.bb[0] && x < c.bb[2] && z > c.bb[1] && z < c.bb[3] && inPoly(x, z, c.poly));
}
