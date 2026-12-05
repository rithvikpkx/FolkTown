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
// `floor(x, z)` (optional extension, walk mode): walkable height of raised decks/terraces, undefined elsewhere (G1's walc.js).
//
// Terrain + enterable-interior contract (Wave 1D; all optional, old modules are unchanged):
//  - `terrainAware: true` — the module already placed its geometry on G.terrain (world y). Otherwise the loader lifts the module
//    onto the terrain: compact modules (bbox diagonal <= 160 m) get one baseY = terrain.footprintBaseY(solids hull, else bbox)
//    added to group.position.y; sprawling modules (vehicles, scattered props) get one baseY per direct child. The terrain is
//    flattened under every lifted footprint (blended over 5 m) so its ground meets the module flush.
//  - `solids`: legacy [[x,z]...][] or { poly: [[x,z]...], baseY?, topY?, surface? } (y relative to the module's base unless
//    terrainAware). Legacy prisms span [baseY - 2, baseY + top] (2 m plinth skirt below the slope).
//  - `boxes`: [{ min: [x,y,z], max: [x,y,z], surface?, noNav? }] -> G.physics.addBox (slabs, mezzanines, lintels, stair steps
//    <= 0.24 m, counters). Ground-level boxes 0.9 m+ tall without noNav also block the nav grid.
//  - `interiorBoxes`: [{ min, max }] -> hifi/index.js puts the one containing the camera into level.interiorBoxes[0].
//  - `lights`: PointLight[] (added to the group when parentless). They describe the lights and are never shown themselves:
//    hifi/lights.js keeps a fixed pool of real lights and gives them the values of the nearest ones within 55 m.
//  - `navOpen`: [[x, z, r] | [x0, z0, x1, z1, width]] -> carved walkable on the nav grid (doorways, lobbies).
//  - walk mode floor: `floor(x, z)` (+ baseY) and every box top within a step of the feet, else terrain.heightAt(x, z).
// URL: ?hot=a,b (only these), ?hot=0 (none), ?stubs=1 (also load the integrator's test stubs from src/campus/hifi/stubs/).
//  - `noGrass`: [[x,z]...][] world polygons where the module draws paving/decks over the terrain: the near-camera grass tufts
//    stay off them (they also stay off every solid). Or flatten a plaza pad with G.terrain.flattenPoly(poly, y, blend,
//    { paved: true }), which levels it and records it the same way.
//
// LOD / streaming contract (world team, perf lead; all optional). A module may export a static, cheap-to-evaluate
//   export const lod = { defer, centre: [x, z], radius, buildAt, hide, clear, replaces }
//  - `defer: true` — not built during the load: the loader builds it after window.__ready, one module at a time, the first
//    time the camera comes within `buildAt` m (default 1100) of the circle (`centre`, `radius`). Use it for anything far from
//    the campus core or slow to build (the airport, big GLBs off the main walks). Built up front anyway with ?eager=1, when
//    the module is named in ?hot=, or when the page opens with ?cam= inside its build distance (shot tools).
//    Late modules get the normal postProcess, physics prisms/boxes, far proxy, culling, nav blocking and walk solids, and
//    their materials are compiled in parallel; but the massing is merged by then, so list the zone collider ids it replaces
//    in `replaces`, and put the polygons where it draws its own ground (no trees/grass/street markings) in `clear` (same
//    shape as the build result's `clear`). Prefer `terrainAware: true` for deferred modules (no late terrain flattening).
//    Late builds run on the main thread during play: keep build() under ~100 ms or yield between chunks
//    (`await new Promise(requestAnimationFrame)`), or the player sees a hitch.
//  - `hide` — metres beyond which the group is hidden and its far proxy drawn (default 650). Small props can use 250–350.
//  - In-module LOD stays the module's job: THREE.LOD or a `pump` (hotspots/lib/alt-airport-kit.js) that swaps near/far
//    meshes by camera distance; keep far meshes merged (one draw per material) and textures ≤ 1K beyond 150 m.
//  Status at runtime: window.__hifi.hot.late = { pending, built, ms }; hot.buildDeferred(name) forces one.
import { Box3, BufferAttribute, BufferGeometry, DynamicDrawUsage, ExtrudeGeometry, Frustum, Matrix4, Mesh, MeshStandardMaterial, Shape, Sphere, Vector2, Vector3 } from 'three';
import { createLightPool, describeOnly } from './lights.js';
import { compileForWorld } from './prewarm.js';
import { fixModule } from './collision-fixes.js';
import { lampLitTree } from './night.js';
import { createPumpDriver, findPumps, packFarGroups } from './far-pack.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const modules = import.meta.glob('../hotspots/*.js');
const stubs = import.meta.glob('./stubs/*.js');
const TIMEOUT = 90000, HIDE = 650, CELL = 2;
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
// group bounds for culling / viewpoints: like Box3.setFromObject, but skips degenerate helper meshes (the kits' 1 cm
// 'lod-pump' boxes and empty LOD placeholders sit at the world origin and would stretch the box to (0,0))
function groupBox(group) {
  const box = new Box3(), b = new Box3(), s = new Vector3();
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!o.geometry?.attributes?.position) return;
    if (o.isInstancedMesh) { if (!o.count) return; b.makeEmpty().expandByObject(o); }
    else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); }
    if (b.isEmpty() || b.getSize(s).length() < 0.05) return;
    box.union(b);
  });
  return box.isEmpty() ? new Box3().setFromObject(group) : box;
}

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

const SPRAWL = 160, PLINTH = 2, FLAT_BLEND = 5;
const polyOf = (p) => (Array.isArray(p) ? p : p && Array.isArray(p.poly) ? p.poly : null);
const v3 = (a) => (Array.isArray(a) ? new Vector3(+a[0], +a[1], +a[2]) : new Vector3(+a.x, +a.y, +a.z));
const rectPoly = (b, pad = 0) => [[b[0] - pad, b[1] - pad], [b[2] + pad, b[1] - pad], [b[2] + pad, b[3] + pad], [b[0] - pad, b[3] + pad]];
function hull(pts) { // monotone chain, [[x,z]...]
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/**
 * Lift a non-terrainAware module onto the terrain. Returns { baseY, baseAt(x, z) } where baseAt gives the lift applied at
 * a point (per-child for sprawling modules). Flattens the terrain under the lifted footprints.
 */
function liftModule(T, h, box, solidPolys) {
  const none = { baseY: 0, baseAt: () => 0, parts: [] };
  if (!T || T.flat || !isFinite(box.min.x)) return none;
  const diag = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z);
  const clears = (h.clear || []).filter((p) => Array.isArray(p) && p.length > 2);
  if (diag <= SPRAWL) {
    const pts = solidPolys.flat().concat(clears.flat());
    const ring = pts.length >= 3 ? hull(pts) : rectPoly([box.min.x, box.min.z, box.max.x, box.max.z]);
    const baseY = T.footprintBaseY(ring);
    h.group.position.y += baseY;
    if (T.flattenPoly) T.flattenPoly(rectPoly(bbox2(ring.concat(rectPoly([box.min.x, box.min.z, box.max.x, box.max.z], -Math.min(4, diag * 0.1)))), 0.5), baseY, FLAT_BLEND);
    return { baseY, baseAt: () => baseY, parts: [] };
  }
  // sprawling: one lift per direct child (scattered vehicles/props), the module median for children spanning everything
  const parts = [], b = new Box3(), all = [];
  h.group.updateMatrixWorld(true);
  for (const ch of h.group.children) {
    b.makeEmpty();
    ch.traverse((o) => { if (o.geometry?.attributes?.position && !(o.isInstancedMesh && !o.count)) { const bb = new Box3().setFromObject(o); if (!bb.isEmpty() && bb.getSize(new Vector3()).length() > 0.05) b.union(bb); } });
    if (b.isEmpty()) continue;
    const r = [b.min.x, b.min.z, b.max.x, b.max.z];
    all.push({ ch, r, d: Math.hypot(r[2] - r[0], r[3] - r[1]) });
  }
  const med = T.footprintBaseY(rectPoly([box.min.x, box.min.z, box.max.x, box.max.z]));
  for (const a of all) {
    const y = a.d <= SPRAWL ? T.footprintBaseY(rectPoly(a.r)) : med;
    a.ch.position.y += y;
    if (a.d <= SPRAWL) { parts.push({ bb: a.r, y }); if (T.flattenPoly) T.flattenPoly(rectPoly(a.r, 0.5), y, FLAT_BLEND); }
  }
  const baseAt = (x, z) => { for (const q of parts) if (x >= q.bb[0] - 0.5 && x <= q.bb[2] + 0.5 && z >= q.bb[1] - 0.5 && z <= q.bb[3] + 0.5) return q.y; return med; };
  return { baseY: med, baseAt, parts };
}

/** one built module -> loader record (solids with world base/top, boxes, interiors, lights, nav carve, floor) */
function postProcess(G, name, h) {
  const T = G.terrain || null;
  const aware = !!h.terrainAware;
  const H = heightField(h.group), box = groupBox(h.group);
  const gTop0 = isFinite(box.max.y) ? box.max.y : 10;
  const raw = (h.solids || []).map((p) => ({ src: p, poly: polyOf(p) })).filter((q) => q.poly && q.poly.length > 2);
  raw.forEach((q) => { q.poly = q.poly.map((r) => [+r[0], +r[1]]); });
  const lift = aware ? { baseY: 0, baseAt: () => 0, parts: [] } : liftModule(T, h, box, raw.map((q) => q.poly));
  const solids = raw.map(({ src, poly }) => {
    const area = Math.abs(poly.reduce((a, q, i) => { const n = poly[(i + 1) % poly.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
    const bb = bbox2(poly), cx = (bb[0] + bb[2]) / 2, cz = (bb[1] + bb[3]) / 2;
    const o = Array.isArray(src) ? {} : src;
    const shift = lift.baseAt(cx, cz);
    // heightField is in the module's own frame (measured before the lift)
    let top = o.topY !== undefined ? +o.topY : solidTop(H, poly, area > 150 ? gTop0 : 3);
    let base;
    if (o.baseY !== undefined) base = +o.baseY + shift;
    else base = (aware ? (T ? T.footprintBaseY(poly) : 0) : shift) - PLINTH;
    if (aware && o.topY === undefined && T) top = Math.max(top, T.footprintBaseY(poly) + 1.2); // world tops already
    const elevated = o.baseY !== undefined && (aware ? +o.baseY - (T ? T.footprintBaseY(poly) : 0) : +o.baseY) > 0.3;
    return { poly, bb, base, top: top + (aware ? 0 : shift), relTop: aware ? top - base - PLINTH : top, surface: o.surface || 'concrete', elevated, noNav: !!o.noNav, noProxy: !!o.noProxy };
  });
  const boxes = (h.boxes || []).filter((q) => q && q.min && q.max).map((q) => {
    const min = v3(q.min), max = v3(q.max), cx = (min.x + max.x) / 2, cz = (min.z + max.z) / 2, sh = lift.baseAt(cx, cz);
    min.y += sh; max.y += sh;
    return { min, max, surface: q.surface || 'concrete', noNav: !!q.noNav, ground: sh };
  });
  const interiorBoxes = (h.interiorBoxes || []).filter((q) => q && q.min && q.max).map((q) => {
    const min = v3(q.min), max = v3(q.max), sh = lift.baseAt((min.x + max.x) / 2, (min.z + max.z) / 2);
    min.y += sh; max.y += sh;
    return { min, max };
  });
  const lights = (h.lights || []).filter((q) => q && q.isLight);
  for (const lt of lights) if (!lt.parent) h.group.add(lt);
  describeOnly(lights);
  const navOpen = (h.navOpen || []).filter((q) => Array.isArray(q) && (q.length === 3 || q.length === 5));
  const floor0 = typeof h.floor === 'function' ? h.floor : null;
  const floor = floor0 && !aware ? (x, z) => { const y = floor0(x, z); return y === undefined || y === null ? y : y + lift.baseAt(x, z); } : floor0;
  const c = isFinite(box.min.x) ? box.getCenter(new Vector3()) : new Vector3();
  const radius = isFinite(box.min.x) ? Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2 : 50;
  const record = {
    name, id: h.id || name, replaces: Array.isArray(h.replaces) ? h.replaces : [],
    footprints: (h.footprints || []).filter((p) => Array.isArray(p) && p.length > 2).map((p) => ({ poly: p, bb: bbox2(p) })),
    group: h.group, solids, clear: (h.clear || []).map((p) => ({ poly: p, bb: bbox2(p) })), view: h.view,
    noGrass: (h.noGrass || []).filter((p) => Array.isArray(p) && p.length > 2),
    floor, centre: { x: c.x, z: c.z }, radius, top: gTop0 + lift.baseY, base: lift.baseY, stats: h.stats, update: h.update, farPack: h.farPack,
    terrainAware: aware, boxes, interiorBoxes, lights, navOpen,
  };
  // what the physics and the bots' map get: the lists above with the audit's corrections (collision-fixes.js).
  // ?colfix=0 leaves them out, which is how the audit sees the module as it was written
  const phys = param('colfix') === '0' ? null : fixModule(name, record);
  if (phys) {
    record.phys = phys;
    if (phys.stale) console.warn('[hotspots]', name, 'changed since the collision audit:', phys.stale, 'corrections skipped (tools/collision-audit)');
  }
  return record;
}

/** Carve hotspot navOpen corridors/discs into a buildNav() grid (needs nav._grid()). */
export function carveNav(nav, hot) {
  const g = nav && nav._grid ? nav._grid() : null;
  if (!g) return 0;
  const { blocked, w, h, minX, minZ, cell } = g;
  let n = 0;
  const open = (x0, z0, x1, z1, test) => {
    for (let cz = Math.max(1, Math.floor((z0 - minZ) / cell)); cz <= Math.min(h - 2, Math.floor((z1 - minZ) / cell)); cz++)
      for (let cx = Math.max(1, Math.floor((x0 - minX) / cell)); cx <= Math.min(w - 2, Math.floor((x1 - minX) / cell)); cx++) {
        const px = minX + (cx + 0.5) * cell, pz = minZ + (cz + 0.5) * cell;
        if (test(px, pz) && blocked[cz * w + cx]) { blocked[cz * w + cx] = 0; n++; }
      }
  };
  for (const l of hot.list) for (const q of l.navOpen || []) {
    if (q.length === 3) { const [x, z, r] = q; open(x - r, z - r, x + r, z + r, (px, pz) => (px - x) ** 2 + (pz - z) ** 2 <= r * r); }
    else {
      const [ax, az, bx, bz, wd] = q, r = wd / 2;
      open(Math.min(ax, bx) - r, Math.min(az, bz) - r, Math.max(ax, bx) + r, Math.max(az, bz) + r, (px, pz) => {
        const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0;
        return (ax + dx * t - px) ** 2 + (az + dz * t - pz) ** 2 <= r * r;
      });
    }
  }
  return n;
}

/**
 * Walk-mode floor: hotspot floor(x, z) hooks, then any hotspot box / elevated-solid top within a step (0.45 m) of the feet
 * (slabs, stair treads, mezzanines from hotspots/lib/interior-kit.js), else the terrain.
 */
export function makeWalkFloor(hot, terrain) {
  const ground = (x, z) => (terrain ? terrain.heightAt(x, z) : 0);
  const mods = hot.list.map((l) => {
    const polys = (l.solids || []).filter((s) => s.elevated);
    if (!(l.boxes && l.boxes.length) && !polys.length) return null;
    const bb = [Infinity, Infinity, -Infinity, -Infinity];
    for (const b of l.boxes || []) { bb[0] = Math.min(bb[0], b.min.x); bb[1] = Math.min(bb[1], b.min.z); bb[2] = Math.max(bb[2], b.max.x); bb[3] = Math.max(bb[3], b.max.z); }
    for (const s of polys) { bb[0] = Math.min(bb[0], s.bb[0]); bb[1] = Math.min(bb[1], s.bb[1]); bb[2] = Math.max(bb[2], s.bb[2]); bb[3] = Math.max(bb[3], s.bb[3]); }
    return { bb, boxes: l.boxes || [], polys };
  }).filter(Boolean);
  const hooks = hot.list.map((l) => l.floor).filter(Boolean);
  return (x, z, feetY = Infinity) => {
    for (const f of hooks) { let y; try { y = f(x, z); } catch { y = undefined; } if (y !== undefined && y !== null) return y; }
    let best = -Infinity;
    const lim = feetY + 0.45;
    for (const m of mods) {
      if (x < m.bb[0] || x > m.bb[2] || z < m.bb[1] || z > m.bb[3]) continue;
      for (const b of m.boxes) if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && b.max.y <= lim && b.max.y > best) best = b.max.y;
      for (const p of m.polys) if (p.top <= lim && p.top > best && x >= p.bb[0] && x <= p.bb[2] && z >= p.bb[1] && z <= p.bb[3] && inPoly(x, z, p.poly)) best = p.top;
    }
    return Math.max(best, ground(x, z));
  };
}

const withTimeout = (p, ms, name) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(`${name}: build timed out after ${ms / 1000}s`)), ms))]);
// net: deterministic build order (collision bake). Hotspots whose flatten pads other hotspots sample, or
// whose blend rings overlap, build first, in the order the shipped bake was made with: stewart's PMU
// courtyard stair reads union's pad, and mackey's SW plaza pad shares a blend corner with cary-quad's
// pad. The rest then build in module-id order.
const BUILD_FIRST = ['union', 'mackey'];

// LOD / streaming contract (see the header). Loader-side defaults for modules that have not adopted `export const lod` yet:
// none — a module opts in itself, so its team owns the decision.
const LOD_DEFAULTS = {};
const BUILD_AT = 1100; // deferred modules are built when the camera is within this many metres of their bounds
const lodOf = (name, mod) => { const l = mod.lod || LOD_DEFAULTS[name]; return l && typeof l === 'object' ? l : null; };
// (agl: metres above the ground; high cameras see further, so the build distance grows with height)
const nearLod = (l, x, z, agl = 0) => !l.centre || Math.hypot(x - l.centre[0], z - l.centre[1]) - (l.radius || 0) < (l.buildAt ?? BUILD_AT) + Math.max(0, agl);
// the eye the page opens at, when the URL says (?cam=x,y,z,...): deferred modules near it are built up front so shot tools see them
function startEye() {
  const c = param('cam');
  if (!c) return null;
  const v = c.split(',').map(Number);
  return v.length >= 3 && isFinite(v[0]) && isFinite(v[2]) ? { x: v[0], z: v[2] } : null;
}

/**
 * Build every present hotspot module in parallel.
 * @returns {Promise<{ list: Array<{name,id,group,solids:Array<{poly,bb,top}>,clear,view,centre,radius,stats}>, replaced: Set<string>, names: string[], failed: string[], solids: number[][][] }>}
 */
export async function loadAllHotspots(G, zone, { protect = [], filter = param('hot') } = {}) {
  const out = { list: [], replaced: new Set(), names: [], failed: [], solids: [], ms: {}, deferred: [], preClear: [], zone };
  if (filter === '0') return out;
  const want = filter ? new Set(filter.split(',')) : null;
  const entries = Object.entries(modules).concat(param('stubs') === '1' ? Object.entries(stubs) : []);
  const t0 = performance.now();
  // net: deterministic build order (collision bake)
  // Every chunk is fetched at once, but the builds start one by one in a fixed order (BUILD_FIRST, then
  // module-id order), not in arrival order: several builds flatten and read G.terrain before their first
  // await, so the order they start in decides the heightfield, and the server's collision bake has to
  // reproduce it. Results stay in module-id order (postProcess, lists, physics), as before.
  // Deferred modules (lod.defer, see the LOD / streaming contract at the top) are skipped here, except under ?bake=1:
  // the collision bake builds every module (in the same fixed order) so online players collide with the deferred
  // buildings too, and bake-export.js refuses a page that still has deferred modules.
  const eye = startEye();
  const preIds = [];
  const fail = (name, e) => {
    console.warn('[hotspots]', name, 'failed, keeping massing:', (e && e.message) || e);
    out.failed.push(name);
    return null;
  };
  const run = async (name, mod) => {
    try {
      const ts = performance.now();
      const p = Promise.resolve(mod.build(G, zone));
      const tSync = performance.now();
      const h = await withTimeout(p, TIMEOUT, name);
      if (!h || !h.group || !h.group.isObject3D) throw new Error('build returned no group');
      out.ms[name] = Math.round(performance.now() - ts);
      (out.span = out.span || {})[name] = [Math.round(ts - t0), Math.round(tSync - ts), Math.round(performance.now() - t0)]; // [start, sync ms, end] since stage start
      return { name, h };
    } catch (e) {
      return fail(name, e);
    }
  };
  const loads = entries.map(([path, load], i) => {
    const name = path.replace(/^.*\/|\.js$/g, '');
    if (want && !want.has(name)) return null;
    const p = Promise.resolve().then(load);
    p.catch(() => {}); // reported below, in order
    return { name, p, i };
  });
  const rank = (l) => { const k = BUILD_FIRST.indexOf(l.name); return k < 0 ? BUILD_FIRST.length : k; };
  const jobs = loads.map(() => null); // indexed like entries, so results stay in module-id order
  for (const l of loads.filter(Boolean).sort((a, b) => rank(a) - rank(b))) { // stable: module-id order after BUILD_FIRST
    try {
      const mod = await l.p; // a failed load is reported and skipped; later builds still start
      if (typeof mod.build !== 'function') continue; // a shared helper file at the top level, not a hotspot
      const lod = lodOf(l.name, mod);
      // deferred: built after __ready once the camera comes near (see the LOD / streaming contract at the top)
      if (lod && lod.defer && !(want && want.has(l.name)) && param('eager') !== '1' && param('bake') !== '1' && !(eye && nearLod(lod, eye.x, eye.z))) {
        out.deferred.push({ name: l.name, mod, lod });
        for (const p of lod.clear || []) if (Array.isArray(p) && p.length > 2) out.preClear.push({ poly: p, bb: bbox2(p) });
        preIds.push(...(lod.replaces || []));
        continue;
      }
      jobs[l.i] = run(l.name, mod);
    } catch (e) {
      fail(l.name, e);
    }
  }
  const built = await Promise.all(jobs);
  for (const r of built) {
    if (!r) continue;
    const { name, h } = r;
    try {
      out.list.push(postProcess(G, name, h));
      out.names.push(name);
      out.solids.push(...out.list[out.list.length - 1].solids.map((s) => s.poly));
    } catch (e) { console.warn('[hotspots]', name, 'post-processing failed, keeping massing:', e); out.failed.push(name); }
  }
  // massing replacement (solids + enterable interiorBoxes + explicit footprints/replaces so hollow enterable shells still drop OSM massing)
  const ibPolys = out.list.flatMap((l) => (l.interiorBoxes || []).map((b) => { const poly = rectPoly([b.min.x, b.min.z, b.max.x, b.max.z]); return { poly, bb: [b.min.x, b.min.z, b.max.x, b.max.z] }; }));
  const all = out.list.flatMap((l) => [...l.solids, ...(l.footprints || [])]).concat(ibPolys);
  const ids = new Set(out.list.flatMap((l) => [l.id, ...(l.replaces || [])]).concat(preIds));
  for (const c of zone.colliders) {
    if (protect.includes(c.id) || !c.poly || c.poly.length < 3) continue;
    if (ids.has(c.id) || coverage(c.poly, all) > 0.3) out.replaced.add(c.id);
  }
  out.totalMs = Math.round(performance.now() - t0);
  return out;
}

/**
 * Add hotspot groups to the scene, solids to physics, ticks + culling to G.campusTick.
 * Culling (every frame, cheap: one sphere test per hotspot): a group is hidden when its bounding sphere (padded 60 m so
 * shadows of tall towers behind the camera survive) is outside the camera frustum, or when it is farther than `hide`
 * metres — then a far proxy (its solids extruded to their measured tops, one merged mesh) is drawn instead.
 */
export function installHotspots(G, root, hot, { physics = true, hide = HIDE, onLate = null, seen = null } = {}) {
  const proxyMat = new MeshStandardMaterial({ color: 0xa08672, roughness: 0.9, metalness: 0 });
  // draw-call savings (far-pack.js): LOD pumps driven from the scene instead of drawn (?pumps=0 off), far groups packed into
  // vertex-colour meshes (?farpack=0 off, or farPack: false in a module's build result or lod), far proxies merged per
  // 256 m block (?proxyblock=0 off). None of it in the collision bake.
  const bake = param('bake') === '1';
  const driver = G.scene && !bake && param('pumps') !== '0' ? createPumpDriver(G.scene) : null;
  const farOn = !!G.renderer && !bake && param('farpack') !== '0';
  const fp = hot.farPack = { modules: 0, meshesIn: 0, meshesOut: 0, pumps: 0, reverted: [], blocks: 0 };
  const packOne = (l) => {
    const pumps = findPumps(l.group);
    if (!pumps.length) return;
    if (farOn && l.farPack !== false && !(l.lod && l.lod.farPack === false)) {
      try {
        const r = packFarGroups(l, pumps, G, { hide });
        if (r) { l.farPacked = r; fp.modules++; fp.meshesIn += r.meshesIn; fp.meshesOut += r.meshesOut; }
      } catch (e) { console.warn('[hotspots] far pack', l.name, e); }
    }
    if (driver) { driver.add(pumps); fp.pumps = driver.count; }
  };
  // far proxies of all modules whose centre is in one 256 m block share one mesh; the tick writes the index buffer with the
  // ranges of the modules whose proxy is shown (only when that set changes), so per-module hiding works as before
  const BLOCK = 256, blocks = new Map(), useBlocks = param('proxyblock') !== '0';
  const rebuildBlock = (b) => {
    let n = 0; for (const l of b.mods) n += l.proxyGeo.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
    for (const l of b.mods) { const a = l.proxyGeo.attributes, c = a.position.count; P.set(a.position.array.subarray(0, c * 3), o * 3); N.set(a.normal.array.subarray(0, c * 3), o * 3); l.proxyRange = [o, c]; o += c; }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3));
    const idx = new BufferAttribute(n > 65535 ? new Uint32Array(n) : new Uint16Array(n), 1); idx.setUsage(DynamicDrawUsage); g.setIndex(idx); g.setDrawRange(0, 0); g.computeBoundingSphere();
    const m = new Mesh(g, proxyMat); m.name = 'hotspot_proxy_block_' + b.k; m.castShadow = false; m.visible = false;
    if (b.mesh) { root.remove(b.mesh); b.mesh.geometry.dispose(); }
    b.mesh = m; root.add(m); b.dirty = true; fp.blocks = blocks.size;
  };
  const refreshBlock = (b) => {
    const idx = b.mesh.geometry.index, a = idx.array; let n = 0;
    for (const l of b.mods) if (l.proxy.visible) { const [s, c] = l.proxyRange; for (let i = 0; i < c; i++) a[n++] = s + i; }
    idx.clearUpdateRanges(); if (n) idx.addUpdateRange(0, n); idx.needsUpdate = true;
    b.mesh.geometry.setDrawRange(0, n); b.mesh.visible = n > 0; b.dirty = false;
  };
  const addProxy = (l, g) => {
    if (!useBlocks || !g.attributes.normal) { l.proxy = new Mesh(g, proxyMat); l.proxy.name = 'hotspot_proxy_' + l.name; l.proxy.visible = false; l.proxy.castShadow = false; root.add(l.proxy); return; }
    const k = Math.floor(l.centre.x / BLOCK) + '_' + Math.floor(l.centre.z / BLOCK);
    let b = blocks.get(k); if (!b) { b = { k, mods: [], mesh: null, dirty: true }; blocks.set(k, b); }
    l.proxyGeo = g; l.proxy = { name: 'hotspot_proxy_' + l.name, visible: false, block: b }; b.mods.push(l);
    rebuildBlock(b);
  };
  const installOne = (l) => {
    root.add(l.group);
    const hd0 = l.lod && l.lod.hide;
    l.hide = hd0 > 0 ? hd0 : hide;
    packOne(l);
    if (physics && G.physics) {
      const P = l.phys || l; // with the collision audit's corrections
      for (const s of P.solids) {
        const flat = s.poly.flatMap((p) => p);
        try { G.physics.addPrism(flat, s.base ?? 0, s.top, { surface: s.surface || 'concrete', noNav: true, tag: s.tag }); } catch (e) { console.warn('[hotspots] bad solid in', l.name, e); }
      }
      for (const b of P.boxes || []) {
        try { G.physics.addBox([b.min.x, b.min.y, b.min.z], [b.max.x, b.max.y, b.max.z], { surface: b.surface, noNav: true, tag: b.tag }); } catch (e) { console.warn('[hotspots] bad box in', l.name, e); }
      }
    }
    try { // far proxy: only solids taller than 2.5 m (piers, walls, buildings), not benches
      const geos = l.solids.filter((s) => !s.elevated && !s.noProxy && (s.relTop ?? s.top) > 2.5).map((s) => { const b0 = s.base ?? 0; const sh = new Shape(s.poly.map(([x, z]) => new Vector2(x, -z))); return new ExtrudeGeometry(sh, { depth: Math.max(0.5, s.top - b0), bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, b0, 0); });
      if (geos.length) { const g = mergeGeometries(geos.map((q) => q.toNonIndexed())); addProxy(l, g); geos.forEach((q) => q.dispose()); }
    } catch (e) { console.warn('[hotspots] proxy failed for', l.name, e); }
  };
  for (const l of hot.list) { l.lod = l.lod || null; installOne(l); }

  // deferred modules (lod.defer): one at a time, after __ready, when the camera comes within lod.buildAt of lod.centre/radius
  const pend = (hot.deferred || []).slice();
  hot.late = { pending: pend.map((d) => d.name), built: [], ms: {} };
  let busy = false, frame = 0;
  const lateBuild = async (d, p) => {
    const ts = performance.now();
    hot.late.pending = pend.map((q) => q.name);
    const st = (s) => { hot.late.stage = d.name + ':' + s + '@' + Math.round(performance.now() - ts); };
    try {
      st('build');
      const h = await withTimeout(Promise.resolve(d.mod.build(G, hot.zone)), TIMEOUT, d.name);
      if (!h || !h.group || !h.group.isObject3D) throw new Error('build returned no group');
      st('install');
      const l = postProcess(G, d.name, h);
      l.lod = d.lod; l.late = true;
      hot.list.push(l); hot.names.push(d.name); hot.solids.push(...l.solids.map((s) => s.poly));
      installOne(l);
      // massing is merged by now: say so when the module would have replaced buildings it did not name in lod.replaces
      if (hot.zone && hot.zone.colliders) {
        const named = new Set([l.id, ...(d.lod.replaces || [])]), all = [...l.solids, ...(l.footprints || [])];
        const miss = hot.zone.colliders.filter((c) => c.poly && c.poly.length > 2 && !named.has(c.id) && coverage(c.poly, all) > 0.3).map((c) => c.id);
        if (miss.length) console.warn('[hotspots] deferred', d.name, 'covers massing it cannot replace late; add to lod.replaces:', miss.slice(0, 12).join(','));
      }
      st('onLate');
      try { if (onLate) onLate(l); } catch (e) { console.warn('[hotspots] onLate', d.name, e); }
      // street-lamp light term (night.js): hifi/index.js patches the level once at load, so a late module is patched here,
      // before its compile (the materials it shares with loaded modules are patched already and are skipped)
      if (param('lamplight') !== '0') try { lampLitTree(l.group); } catch (e) { console.warn('[hotspots] lamp light', d.name, e); }
      st('compile');
      // compile its materials in parallel instead of on first sight (textures: prewarm.js re-scans the level root)
      const gl = G.renderer;
      if (gl && gl.compileAsync && G.camera && G.scene) { try { await compileForWorld(gl, l.group, G.camera, G.scene); } catch { /* not fatal */ } }
      st('done');
      hot.late.built.push(d.name);
      hot.late.ms[d.name] = Math.round(performance.now() - ts);
      console.log('[hotspots] late build', d.name, hot.late.ms[d.name] + ' ms', 'at camera', Math.round(p.x), Math.round(p.z));
    } catch (e) {
      st('failed');
      console.warn('[hotspots]', d.name, 'late build failed:', (e && e.message) || e);
      hot.failed.push(d.name);
    }
    hot.late.pending = pend.map((q) => q.name);
  };
  hot.buildDeferred = (name) => { const i = pend.findIndex((q) => q.name === name); if (i < 0) return null; const d = pend.splice(i, 1)[0]; return lateBuild(d, G.camera ? G.camera.position : { x: 0, z: 0 }); };

  const fr = new Frustum(), pm = new Matrix4(), sph = new Sphere(), cv = new Vector3();
  const lightPool = G.scene ? createLightPool(G.scene) : null, lit = [];
  (G.campusTick = G.campusTick || []).push((t) => {
    const cam = G.camera;
    if (cam) {
      // `seen`: the camera as last rendered (shot / fly overrides move G.camera after level.update), else G.camera now
      let p;
      if (seen && seen.pv) { fr.setFromProjectionMatrix(seen.pv); p = cv.copy(seen.position); }
      else { cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); p = cam.getWorldPosition(cv); }
      lit.length = 0;
      for (const l of hot.list) {
        const d = Math.hypot(p.x - l.centre.x, p.z - l.centre.z) - l.radius;
        const hb = (l.base || 0), ht = Math.max(1, l.top - hb);
        sph.center.set(l.centre.x, hb + ht / 2, l.centre.z); sph.radius = Math.hypot(l.radius, ht / 2) + 60;
        const inView = fr.intersectsSphere(sph);
        const hd = l.hide || hide;
        l.group.visible = inView && d < hd;
        if (l.proxy) { const pv = inView && d >= hd; if (pv !== l.proxy.visible) { l.proxy.visible = pv; if (l.proxy.block) l.proxy.block.dirty = true; } }
        if (l.group.visible && l.lights && l.lights.length) lit.push(l.lights);
      }
      for (const b of blocks.values()) if (b.dirty) refreshBlock(b);
      if (lightPool) lightPool.update(p, lit);
      if (pend.length && !busy && ++frame % 15 === 0 && (typeof window === 'undefined' || window.__ready)) {
        const agl = G.terrain && G.terrain.heightAt ? p.y - G.terrain.heightAt(p.x, p.z) : 0;
        const i = pend.findIndex((q) => nearLod(q.lod, p.x, p.z, agl));
        if (i >= 0) { const d = pend.splice(i, 1)[0]; busy = true; lateBuild(d, p.clone()).finally(() => { busy = false; }); }
      }
    }
    for (const l of hot.list) if (l.update && l.group.visible) { try { l.update(t); } catch (e) { if (!l.err) { l.err = 1; console.warn('[hotspots]', l.name, 'update threw', e); } } }
    // packed far groups: a kit that moved, re-draped or recoloured a packed source gets its far group back as it was (first
    // frames a module is shown, then twice a second while it is)
    for (const l of hot.list) {
      if (!l.farPacked || !l.group.visible) continue;
      l.fpN = (l.fpN || 0) + 1;
      if (l.fpN > 3 && l.fpN % 30) continue;
      if (l.farPacked.check()) {
        fp.reverted.push(l.name); console.info('[hotspots] far pack reverted for', l.name, '(a packed mesh changed at run time)');
        if (param('lamplight') !== '0') try { lampLitTree(l.group); } catch { /* not fatal */ }
      }
    }
  });
}

/** nav-grid footprints for the solids (loadCampus-shaped) */
export const navFootprints = (hot) => hot.list.map((l) => l.phys || l).flatMap((l) => [
  ...l.solids.filter((s) => !s.elevated && !s.noNav).map((s) => ({ id: l.id, poly: s.poly.flatMap((p) => p), base: s.base ?? 0, top: s.top, minX: s.bb[0], minZ: s.bb[1], maxX: s.bb[2], maxZ: s.bb[3] })),
  ...(l.boxes || []).filter((b) => !b.noNav && b.min.y <= b.ground + 0.3 && b.max.y >= b.ground + 0.9).map((b) => ({ id: l.id, poly: [b.min.x, b.min.z, b.max.x, b.min.z, b.max.x, b.max.z, b.min.x, b.max.z], base: b.min.y, top: b.max.y, minX: b.min.x, minZ: b.min.z, maxX: b.max.x, maxZ: b.max.z })),
]);

/** true when (x,z) is inside a hotspot `clear` polygon or within `pad` m of a hotspot solid's box */
/**
 * Polygons the grass tufts stay off (buildGrass opts.noGrass): every module's `noGrass`, its solids, and the terrain pads
 * flattened with `{ paved: true }`. Returns a cheap getter; the list is rebuilt only when modules or pads are added.
 */
export function hotspotNoGrass(hot, T) {
  let key = '', out = [];
  return () => {
    const k = hot.list.length + ':' + (T?.flats?.length || 0);
    if (k !== key) { key = k; out = (T?.flats || []).concat(...hot.list.map((l) => l.noGrass || []), ...hot.list.map((l) => l.solids.map((s) => s.poly))); }
    return out;
  };
}

export function hotspotCovers(hot, pad = 0.8, { tight = false } = {}) {
  // 32 m cell grid over the padded solid boxes and clear-polygon boxes (called per vertex by the street/road layers).
  // tight: a solid covers only within `pad` of its polygon, not its whole box (a rotated footprint's box can take in
  // a street the module leaves to the world: wang's box spans Northwestern Ave); used for the road carriageways.
  const near = (x, z, p) => { if (inPoly(x, z, p)) return true; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const ax = p[j][0], az = p[j][1], dx = p[i][0] - ax, dz = p[i][1] - az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < pad) return true; } return false; };
  const CS = 32, grid = new Map();
  const add = (x0, z0, x1, z1, e) => { for (let i = Math.floor(x0 / CS); i <= Math.floor(x1 / CS); i++) for (let j = Math.floor(z0 / CS); j <= Math.floor(z1 / CS); j++) { const k = i * 8192 + j; (grid.get(k) || grid.set(k, []).get(k)).push(e); } };
  for (const l of hot.list) {
    for (const s of l.solids) add(s.bb[0] - pad, s.bb[1] - pad, s.bb[2] + pad, s.bb[3] + pad, { b: s.bb, p: tight ? s.poly : null });
    for (const c of l.clear) add(c.bb[0], c.bb[1], c.bb[2], c.bb[3], { c });
  }
  for (const c of hot.preClear || []) add(c.bb[0], c.bb[1], c.bb[2], c.bb[3], { c }); // deferred modules' static lod.clear
  return (x, z) => {
    const list = grid.get(Math.floor(x / CS) * 8192 + Math.floor(z / CS));
    if (!list) return false;
    for (const e of list) {
      if (e.b) { const b = e.b; if (x > b[0] - pad && x < b[2] + pad && z > b[1] - pad && z < b[3] + pad && (!e.p || near(x, z, e.p))) return true; }
      else { const c = e.c; if (x > c.bb[0] && x < c.bb[2] && z > c.bb[1] && z < c.bb[3] && inPoly(x, z, c.poly)) return true; }
    }
    return false;
  };
}
