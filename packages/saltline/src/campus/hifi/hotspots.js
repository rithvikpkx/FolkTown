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
// Downloads (both matter on a slow line; neither changes what is built):
//  - a module whose `build` waits for a file exports `ahead()`, which asks for it with fetchAhead(url) (hifi/ahead.js); the
//    build takes the bytes with takeAhead(url). The loader calls ahead() when the builds start, so the file comes down while
//    the builds before that module's are worked through, not after them;
//  - textures loaded with TextureLoader wait their turn on a slow line until the builds are done (hifi/texture-hold.js), so
//    never wait for one without giving the load an error callback. A load nobody waits for that has an error callback (a
//    colour to fall back to) wraps it: load(url, onLoad, undefined, canWait(() => ...)); without the wrapper it is not held.
// Old special modules: when hotspots/belltower.js (or walc.js) is absent or fails, the caller falls back to landmarks.js / walc.js.
// `floor(x, z)` (optional extension, walk mode): walkable height of raised decks/terraces, undefined elsewhere (G1's walc.js).
//
// Terrain + enterable-interior contract (Wave 1D; all optional, old modules are unchanged):
//  - `terrainAware: true` — the module already placed its geometry on G.terrain (world y). Otherwise the loader lifts the module
//    onto the terrain: compact modules (bbox diagonal <= 160 m) get one baseY = terrain.footprintBaseY(solids hull, else bbox)
//    added to group.position.y; sprawling modules (vehicles, scattered props) get one baseY per direct child. The terrain is
//    flattened under every lifted footprint (blended over 5 m) so its ground meets the module flush. A sprawling module's
//    child with `userData.liftWith = sibling` takes that sibling's lift instead (no flatten of its own), and so do the module's
//    colliders inside its bbox (unless inside an own-lift child's): e.g. a site layer spanning more than 160 m that must stay
//    level with the building it surrounds (krach, which then drapes the outer site on the terrain in afterLift).
//  - `afterLift({ terrain, baseY, baseAt })`: called once right after the loader's lift (and its terrain flattening), before
//    the colliders are placed; for a module that drapes part of its geometry on the final terrain itself (krach's site layer).
//  - `solids`: legacy [[x,z]...][] or { poly: [[x,z]...], baseY?, topY?, surface? } (y relative to the module's base unless
//    terrainAware). Legacy prisms span [baseY - 2, baseY + top] (2 m plinth skirt below the slope).
//    Optional per-solid `noProxy: true` keeps a solid out of the far proxy; `proxyFrom: y` (same frame as baseY) puts an
//    elevated solid (baseY > 0.3, e.g. an upper storey over an open ground-floor lobby) into the far proxy anyway, extruded
//    from y instead of its collider base, so the far silhouette stays closed while the collider leaves the lobby open.
//  - `boxes`: [{ min: [x,y,z], max: [x,y,z], surface?, noNav? }] -> G.physics.addBox (slabs, mezzanines, lintels, stair steps
//    <= 0.24 m, counters). Ground-level boxes 0.9 m+ tall without noNav also block the nav grid.
//  - `interiorBoxes`: [{ min, max }] -> hifi/index.js puts the one containing the camera into level.interiorBoxes[0].
//  - `interiorFog` (number, optional; or per box `fog`): the air density inside the module's interiorBoxes relative to outdoors
//    for render.js' volumetric haze while that box is level.interiorBoxes[0] (camera inside, or the nearest box). 0 = clear
//  - `hazeBoxes` (optional, up to 4): [{ c: [x, y, z], h: [hx, hy, hz], yaw, fog? }] yawed boxes (yaw as Object3D.rotation.y,
//    y in the interiorBoxes' frame) the haze fills instead of the axis-aligned interiorBoxes, for rotated halls cut into many
//    camera boxes (Elliott). While the camera's box is one of the module's, render.js fills these plus the module's nearest boxes
//    that none of them covers (hifi/index.js level.hazeBoxes, 4 slots). Without them: the camera's box + its module's nearest ones.
//    air, 1 = the outdoor air, unset = the default dusty-interior air (1 + tune.volInteriorDust = 7x, the Saltline shed),
//    which veils a 30 m hall by day. Opt-in; one uniform per frame either way, so it costs nothing outside.
//  - `lights`: PointLight[] (added to the group when parentless). They describe the lights and are never shown themselves:
//    hifi/lights.js keeps a fixed pool of real lights and gives them the values of the nearest ones within 55 m.
//  - `navOpen`: [[x, z, r] | [x0, z0, x1, z1, width]] -> carved walkable on the nav grid (doorways, lobbies).
//  - walk mode floor: `floor(x, z)` (+ baseY) and every box top within a step of the feet, else terrain.heightAt(x, z).
// URL: ?hot=a,b (only these), ?hot=0 (none), ?stubs=1 (also load the integrator's test stubs from src/campus/hifi/stubs/).
//  - `covers`: [[x,z]...][] polygons that stand in for the solids in hotspotCovers (street/road furniture and carriageways stay
//    off them, padded 0.8 m). For a module that splits one footprint solid into many (an enterable lobby): pass the old
//    footprint so the roads.js lamp sequence and street furniture do not ripple (krach, round 9d).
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
//
// Lazy interiors (interior infrastructure, world team; decided 5 Dec 2026: COLLIDERS EAGER, MESHES LAZY). A module's build
// result may carry
//   interior: { anchor: [x, z], radius = 120, show = 40, build: () => ({ group, floors?: [{ y0, y1, group, always? }] }) }
//  - Everything physical stays in the normal (eager) result: solids, boxes, interiorBoxes, navOpen and the `lights`
//    descriptors. They go to physics, nav, walk floor and lights.js at load exactly as before, so the collision bake (which
//    never builds interior meshes: ?bake=1) and the audit see the same colliders whether or not the meshes exist.
//  - build() (sync or async; it may also return the group itself) runs ONCE, the first time the camera comes within `radius`
//    m of `anchor` (x/z in the same frame as the module's interiorBoxes), one interior at a time, on the late path: lamp /
//    night-glass patching (night.js lampLitTree), env-probe assignment, then a parallel compile (prewarm.js) while the group
//    is still hidden, then it is added under the module's group (so it inherits the module's terrain lift and culling).
//    Build the group in the module's own frame, like the rest of the module. Sprawling modules (bbox diagonal > 160 m, lifted
//    per direct child, so a late child is not lifted) get group.position.y += the module lift at `anchor` (the same
//    lift.baseAt the solids get); set `interior.lift: false` to position the group yourself. Keep build() cheap (~50-100 ms) or yield
//    (await new Promise(requestAnimationFrame)) between chunks.
//  - Visibility is the loader's from then on (do not toggle the returned group yourself): it is shown while the camera is
//    inside one of the module's interiorBoxes, or within `show` m of their footprint (of `anchor` when there are none), and
//    hidden otherwise. With `floors` (y0..y1 in the interiorBoxes' frame), a camera inside the building sees only the floor
//    its eye is on (plus floors flagged `always: true`, e.g. an atrium); from outside every floor is shown.
//  - Optional `entrances: [[x, z] | [x, z, y], ...]` (doors, glass fronts; y in the interiorBoxes' frame, default the
//    lowest interiorBox floor + 1.5 m) and `see` (m, default 90): beyond `show`, the interior is also shown while the
//    camera is within `see` m of an entrance and that entrance (a 4 m sphere) is in the view frustum, so a lobby seen
//    through its doors from across the street is not empty. Hidden again as soon as no entrance is in view.
//  - `interior: { group, anchor, show }` with an already-built group (no build) only hands its visibility to the loader.
//  - Eager interiors (no `interior` field, e.g. stewart.js): the interior-kit content groups (userData.kitContents, not
//    K.shell) of a module with interiorBoxes are wrapped in one '<name>-kit-interiors' group (same parent, identity, so no
//    transform changes) and adopted as above, with no entrances: shown inside an interiorBox, within 40 m of their
//    footprint, or while the interiorBoxes' bounds are in the frustum within `interiorSee` (default 90) m; hidden beyond.
//    `interiorAuto: false` in the build result opts out. Colliders, lights and bake are unaffected.
//  - Build hitches: a lazy interior's textures are uploaded (initTexture, ~4 ms a frame) after its compile, while hidden;
//    a late (lod.defer) module is installed hidden (l.warming) and shown once compiled and uploaded, one step per frame.
//  - The loader sets `interior.owned = true` on the module's object synchronously when it takes the field (postProcess;
//    not in bake mode or with ?interiors=0, where it leaves interiors alone), so a module's own interior pump can step
//    aside: walc.js keeps `if (!interior.owned) int.group.visible = ...` in its LOD pump.
//  - Shot tools: ?interiors=eager builds every interior during the load (and ?cam= within an interior's radius builds it
//    first thing after __ready); ?interiors=0 never builds them (A/B perf); bake mode never builds them.
//  - Dispose (V-INT-025, perf 7 Dec 2026): a built interior (lazy or handed over) that is hidden and more than 400 m (and
//    radius + 150 m, so it cannot thrash) from its anchor is taken out of the scene and its GPU side freed, one a frame:
//    the geometries, materials and textures nothing left in the scene uses are disposed (freeInteriorGpu; shared kit
//    materials / atlases stay while anything else draws them). The JS objects are kept, and build() is NOT run again:
//    back within `radius`, the same group is put back hidden under its old parent, compiled and uploaded in slices as on
//    its first build (three re-creates disposed buffers, programs and GL textures), onInterior runs again, then the usual
//    show rules apply. So a module must not empty a canvas / close a bitmap after upload (canReupload skips those), and
//    colliders are never touched. ?idispose=<m> sets the distance, ?idispose=0 turns it off (also off with
//    ?interiors=eager and in bake mode).
//  Status: window.__hifi.hot.interiors = { pending, built, shown, freed, frees, restores, ms, freeMs };
//  hot.buildInterior(name) forces one (a Promise; restores a freed one).
//  Walk mode (?walk=1, walk.js / alt/fly.js): hotspot solids keep their world y-range (hifi/index.js ySolid), so the player
//  walks under a solid based 1.9 m or more above the feet (lintels, upper slabs) and over one topped within 0.45 m (steps,
//  slabs), whose top makeWalkFloor then uses as the floor; the shooter's capsule physics already worked this way.
import { Box3, BufferAttribute, BufferGeometry, DynamicDrawUsage, ExtrudeGeometry, Frustum, Group, Matrix4, Mesh, MeshStandardMaterial, Shape, Sphere, Vector2, Vector3 } from 'three';
import { createLightPool, describeOnly } from './lights.js';
import { compileForWorld, compileShadowDepth, shadowCams } from './prewarm.js';
import { fixModule } from './collision-fixes.js';
import { dropAhead } from './ahead.js';
import { lampLitTree } from './night.js';
import { nightGlassTree } from '../hotspots/lib/glass.js';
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
// Tree impostor / ground-shade chunks (env/trees.js impostorChunkGeometry, built into a module by buildWalkTrees) carry a
// hand-set culling box 12 / 40 m wider than their trees: here they count with their real extent (the trunk points in x/z,
// the culling box's heights), so a module with built-in trees does not get an over-wide terrain flatten. Opt-in per module
// (`treeBounds: 'real'` in its result) or for the whole map with ?gbox=new: switching every module at once moves 56 modules'
// flattens and bases (up to 1.1 m, through neighbours' terrain), which needs a wide re-bake (alt/world.md round 9i).
const LOOSE = new Set(['tree_shades', 'tree_impostors']), ALL_REAL = param('gbox') === 'new';
function meshBox(o, b, real = false) {
  if (o.isInstancedMesh) return b.makeEmpty().expandByObject(o);
  const g = o.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  b.copy(g.boundingBox);
  if (real && LOOSE.has(o.name)) {
    const p = g.attributes.position, n = p.count;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i++) { const x = p.getX(i), z = p.getZ(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if (n) { b.min.x = x0; b.min.z = z0; b.max.x = x1; b.max.z = z1; }
  }
  return b.applyMatrix4(o.matrixWorld);
}
function groupBox(group, real = ALL_REAL) {
  const box = new Box3(), b = new Box3(), s = new Vector3();
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!o.geometry?.attributes?.position) return;
    if (o.isInstancedMesh && !o.count) return;
    meshBox(o, b, real);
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
function liftModule(T, h, box, solidPolys, real = false) {
  const none = { baseY: 0, baseAt: () => 0, parts: [] };
  if (!T || T.flat || !isFinite(box.min.x)) return none;
  const diag = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z);
  const clears = (h.clear || []).filter((p) => Array.isArray(p) && p.length > 2);
  if (diag <= SPRAWL) {
    const pts = solidPolys.flat().concat(clears.flat());
    const ring = pts.length >= 3 ? hull(pts) : rectPoly([box.min.x, box.min.z, box.max.x, box.max.z]);
    const baseY = T.footprintBaseY(ring);
    h.group.position.y += baseY;
    const flat = rectPoly(bbox2(ring.concat(rectPoly([box.min.x, box.min.z, box.max.x, box.max.z], -Math.min(4, diag * 0.1)))), 0.5);
    if (T.flattenPoly) T.flattenPoly(flat, baseY, FLAT_BLEND);
    return { baseY, baseAt: () => baseY, parts: [], flat: [bbox2(flat)] }; // (the group itself is lifted: children added later ride along)
  }
  // sprawling: one lift per direct child (scattered vehicles/props), the module median for children spanning everything
  const parts = [], b = new Box3(), all = [];
  h.group.updateMatrixWorld(true);
  for (const ch of h.group.children) {
    b.makeEmpty();
    ch.traverse((o) => { if (o.geometry?.attributes?.position && !(o.isInstancedMesh && !o.count)) { const bb = meshBox(o, new Box3(), real); if (!bb.isEmpty() && bb.getSize(new Vector3()).length() > 0.05) b.union(bb); } });
    if (b.isEmpty()) continue;
    const r = [b.min.x, b.min.z, b.max.x, b.max.z];
    all.push({ ch, r, d: Math.hypot(r[2] - r[0], r[3] - r[1]) });
  }
  const med = T.footprintBaseY(rectPoly([box.min.x, box.min.z, box.max.x, box.max.z]));
  const ys = new Map(), follow = [];
  for (const a of all) {
    if (a.ch.userData.liftWith?.isObject3D && a.ch.userData.liftWith.parent === h.group) { follow.push(a); continue; }
    const y = a.d <= SPRAWL ? T.footprintBaseY(rectPoly(a.r)) : med;
    a.ch.position.y += y; ys.set(a.ch, y);
    if (a.d <= SPRAWL) { parts.push({ bb: a.r, y }); if (T.flattenPoly) T.flattenPoly(rectPoly(a.r, 0.5), y, FLAT_BLEND); }
  }
  for (const a of follow) { const y = ys.get(a.ch.userData.liftWith) ?? med; a.ch.position.y += y; parts.push({ bb: a.r, y }); } // same lift as the named sibling, no flatten; its colliders follow it (after the own-lift parts)
  const baseAt = (x, z) => { for (const q of parts) if (x >= q.bb[0] - 0.5 && x <= q.bb[2] + 0.5 && z >= q.bb[1] - 0.5 && z <= q.bb[3] + 0.5) return q.y; return med; };
  return { baseY: med, baseAt, parts, sprawl: true, flat: parts.filter((q, i) => i < parts.length - follow.length).map((q) => [q.bb[0] - 0.5, q.bb[1] - 0.5, q.bb[2] + 0.5, q.bb[3] + 0.5]) }; // (per child: a child added later is not lifted)
}

const nextFrame = () => new Promise((ok) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => ok()) : setTimeout(ok, 0)));
const texReady = (t) => t.version > 0 && !t.isRenderTargetTexture && (t.isCompressedTexture || t.isDataTexture || t.isCanvasTexture || (t.image && (t.image.width || t.image.videoWidth || t.image.length)));
/** upload a (hidden) group's loaded, not yet uploaded textures, ~4 ms of uploads per frame (at least one), so its first
 * sight does not upload them all in one frame (prewarm.js' queue only re-scans every 300 frames; late images stay its job) */
async function uploadTextures(gl, group, budget = 4) {
  if (!gl || typeof gl.initTexture !== 'function' || !gl.properties) return 0;
  const todo = new Set();
  group.traverse((o) => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      for (const k in m) { const v = m[k]; if (v && v.isTexture) todo.add(v); }
      if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) todo.add(v); }
    }
  });
  let n = 0, t0 = performance.now();
  const isUp = (t) => { try { return !!gl.properties.get(t).__webglInit; } catch { return true; } };
  // An <img> texture decodes again inside texImage2D (WebGL wants it un-premultiplied / unconverted, so the browser's decoded
  // cache is no use): a 2048² map was a 45-50 ms upload. As prewarm.js does at load: decode the file to an ImageBitmap on
  // Chrome's worker threads (fetched Blob, HTTP cache), swap it into the Source just for the upload, then swap the <img> back.
  const bySrc = new Map();
  if (typeof createImageBitmap === 'function' && typeof HTMLImageElement !== 'undefined' && param('bitmap') !== '0') {
    for (const t of todo) {
      const sr = t.source, img = sr && sr.data;
      if (!(img instanceof HTMLImageElement) || !img.complete || !img.naturalWidth || img.naturalWidth * img.naturalHeight < 512 * 512 || !/^https?:/.test(img.currentSrc || img.src) || !texReady(t) || isUp(t)) continue;
      let ts = bySrc.get(sr); if (!ts) bySrc.set(sr, (ts = [])); ts.push(t);
    }
  }
  const bmps = new Map();
  await Promise.all([...bySrc].map(([sr, ts]) => {
    const raw = (t) => !t.colorSpace || t.colorSpace === 'NoColorSpace', f = ts[0];
    if (ts.some((t) => t.flipY !== f.flipY || t.premultiplyAlpha !== f.premultiplyAlpha || raw(t) !== raw(f))) return null;
    const img = sr.data, opts = { imageOrientation: f.flipY ? 'flipY' : 'from-image', premultiplyAlpha: f.premultiplyAlpha ? 'premultiply' : 'none', colorSpaceConversion: raw(f) ? 'none' : 'default' };
    return fetch(img.currentSrc || img.src, { cache: 'force-cache' }).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(r.status))))
      .then((b) => createImageBitmap(b, opts)).then((bm) => { bmps.set(sr, { bm, img, ts }); }, () => {});
  }));
  for (const [sr, { bm, img, ts }] of bmps) {
    if (n && performance.now() - t0 > budget) { await nextFrame(); t0 = performance.now(); }
    if (sr.data !== img || ts.every(isUp)) { bm.close(); continue; }
    const keep = ts.map((t) => [t.flipY, t.premultiplyAlpha]);
    sr.data = bm;
    for (const t of ts) { t.flipY = false; t.premultiplyAlpha = false; } // applied in the bitmap (ignored for bitmaps anyway)
    try { for (const t of ts) if (!isUp(t)) { gl.initTexture(t); n++; } } catch { /* not fatal */ }
    ts.forEach((t, i) => { t.flipY = keep[i][0]; t.premultiplyAlpha = keep[i][1]; });
    sr.data = img; bm.close(); // a later needsUpdate re-uploads from the <img>
  }
  for (const t of todo) {
    if (!texReady(t) || isUp(t)) continue;
    if (n && performance.now() - t0 > budget) { await nextFrame(); t0 = performance.now(); }
    try { gl.initTexture(t); n++; } catch { /* not fatal */ }
  }
  return n;
}

/** the GPU-backed objects under `root`: geometries, materials, textures (material slots + uniforms), instanced meshes */
const gpuSets = () => ({ geo: new Set(), mat: new Set(), tex: new Set(), inst: new Set() });
function gpuAdd(o, s) {
  if (o.geometry && o.geometry.isBufferGeometry) s.geo.add(o.geometry);
  if (o.isInstancedMesh) s.inst.add(o);
  const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
  for (const m of ms) {
    if (!m || s.mat.has(m)) continue;
    s.mat.add(m);
    for (const k in m) { const v = m[k]; if (v && v.isTexture) s.tex.add(v); }
    if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) s.tex.add(v); }
  }
}
function gpuOf(root, s = gpuSets()) {
  root.traverse((o) => gpuAdd(o, s));
  return s;
}
// a disposed texture is uploaded again the next time it is drawn, from its image: only when that image is still there
// (not a render target / video, not a canvas or bitmap someone emptied after the upload, compressed mips kept)
const canReupload = (t) => !t.isRenderTargetTexture && !t.isVideoTexture && !t.isFramebufferTexture && !t.isDepthTexture &&
  (t.isCompressedTexture ? !!(t.mipmaps && t.mipmaps.length && t.mipmaps[0] && t.mipmaps[0].data)
    : t.isDataTexture || t.isData3DTexture || t.isDataArrayTexture ? !!(t.image && t.image.data)
      : !!(t.image && (t.image.width || t.image.videoWidth || t.image.length)));
/** V-INT-025: free the GPU side of a detached interior group: dispose its geometries, materials and textures that nothing
 * in `scene` still uses (three re-creates a disposed object's buffers / programs / GL texture the next time it is drawn,
 * so nothing breaks either way; the check only keeps shared kit materials and atlases from being re-uploaded at once).
 * The JS objects stay: the group can be put back and drawn again. Returns { geo, mat, tex } counts disposed. */
export function freeInteriorGpu(group, scene) {
  return disposeUnused(gpuOf(group), scene ? gpuOf(scene) : gpuSets());
}
function disposeUnused(mine, used) {
  const n = { geo: 0, mat: 0, tex: 0 };
  for (const o of mine.inst) o.dispatchEvent({ type: 'dispose' }); // instanceMatrix / instanceColor buffers (not o.dispose(): it drops morphTexture)
  for (const g of mine.geo) if (!used.geo.has(g)) { g.dispose(); n.geo++; }
  for (const m of mine.mat) if (!used.mat.has(m)) { m.dispose(); n.mat++; }
  for (const t of mine.tex) if (!used.tex.has(t) && canReupload(t)) { t.dispose(); n.tex++; }
  return n;
}
/** freeInteriorGpu spread over frames: the scene scan (the slow part, a whole-world traverse) yields every `budget` ms;
 * the group must already be out of the scene. Resolves to the counts plus `slice`, the longest synchronous step (ms). */
export async function freeInteriorGpuSliced(group, scene, budget = 2) {
  let t = performance.now(), slice = 0;
  const mine = gpuOf(group), used = gpuSets();
  if (scene) {
    const st = [scene];
    let k = 0;
    while (st.length) {
      const o = st.pop();
      gpuAdd(o, used);
      for (let i = 0; i < o.children.length; i++) st.push(o.children[i]);
      if ((++k & 127) === 0 && performance.now() - t > budget) { slice = Math.max(slice, performance.now() - t); await nextFrame(); t = performance.now(); }
    }
  }
  const n = disposeUnused(mine, used);
  n.slice = Math.round(Math.max(slice, performance.now() - t) * 10) / 10;
  return n;
}

/** normalise a build result's `interior` (see the header); sh = the lift at the anchor (interiorBoxes / floors frame) */
function interiorOf(h, lift, interiorBoxes, centre) {
  const i = h.interior;
  if (!i || typeof i !== 'object' || (typeof i.build !== 'function' && !(i.group && i.group.isObject3D))) return null;
  let anchor = Array.isArray(i.anchor) && isFinite(i.anchor[0]) && isFinite(i.anchor[1]) ? [+i.anchor[0], +i.anchor[1]] : null;
  let rect = null; // footprint of the interiorBoxes (world x/z), for the `show` distance
  for (const b of interiorBoxes) rect = rect ? [Math.min(rect[0], b.min.x), Math.min(rect[1], b.min.z), Math.max(rect[2], b.max.x), Math.max(rect[3], b.max.z)] : [b.min.x, b.min.z, b.max.x, b.max.z];
  if (!anchor) anchor = rect ? [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2] : [centre.x, centre.z];
  const sh = lift.baseAt(anchor[0], anchor[1]);
  let y0 = Infinity; for (const b of interiorBoxes) y0 = Math.min(y0, b.min.y);
  if (!isFinite(y0)) y0 = sh;
  const entrances = (Array.isArray(i.entrances) ? i.entrances : []).filter((e) => Array.isArray(e) && isFinite(e[0]) && isFinite(e[1]))
    .map((e) => new Sphere(new Vector3(+e[0], isFinite(e[2]) ? +e[2] + sh : y0 + 1.5, +e[1]), 4));
  return {
    entrances, see: i.see > 0 ? +i.see : 90,
    anchor, rect: rect || [anchor[0], anchor[1], anchor[0], anchor[1]], radius: i.radius > 0 ? +i.radius : 120, show: i.show > 0 ? +i.show : 40,
    build: typeof i.build === 'function' ? i.build : null, group: i.group && i.group.isObject3D ? i.group : null,
    sh, lift: i.lift === false ? 0 : lift.sprawl ? sh : 0, state: 'pending', floors: [], shown: null,
    // auto (eager kit contents, no entrances known): beyond `show`, shown while the interiorBoxes are in view within `see`
    auto: i.auto ? interiorBoxes.reduce((bx, b) => bx.expandByPoint(b.min).expandByPoint(b.max), new Box3()) : null,
    warm: warmList(i.warm),
  };
}
// interior.warm: work the build would do in one frame that can run ahead in slices while the interior is pending and the camera
// comes within radius + WARM_PAD (tickInteriors, ~4 ms a frame): a function, an object of lazy getters (lazyMats: each property
// read makes one material and its canvas textures), or an array of either
const WARM_PAD = 80, WARM_MS = 4;
function warmList(w) {
  const out = [];
  for (const x of Array.isArray(w) ? w : w ? [w] : []) {
    if (typeof x === 'function') out.push(x);
    else if (x && typeof x === 'object') for (const k of Object.getOwnPropertyNames(x)) out.push(() => x[k]);
  }
  return out;
}

/** one built module -> loader record (solids with world base/top, boxes, interiors, lights, nav carve, floor) */
function postProcess(G, name, h) {
  const T = G.terrain || null;
  const aware = !!h.terrainAware;
  const realTrees = ALL_REAL || h.treeBounds === 'real', H = heightField(h.group), box = groupBox(h.group, realTrees);
  const gTop0 = isFinite(box.max.y) ? box.max.y : 10;
  const raw = (h.solids || []).map((p) => ({ src: p, poly: polyOf(p) })).filter((q) => q.poly && q.poly.length > 2);
  raw.forEach((q) => { q.poly = q.poly.map((r) => [+r[0], +r[1]]); });
  const lift = aware ? { baseY: 0, baseAt: () => 0, parts: [] } : liftModule(T, h, box, raw.map((q) => q.poly), realTrees);
  if (typeof h.afterLift === 'function' && T && !T.flat) { try { h.afterLift({ terrain: T, baseY: lift.baseY, baseAt: lift.baseAt }); } catch (e) { console.warn('[hotspots] afterLift failed', name, e); } }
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
    const proxyBase = o.proxyFrom != null && isFinite(+o.proxyFrom) ? +o.proxyFrom + (aware ? 0 : shift) : undefined;
    return { poly, bb, base, top: top + (aware ? 0 : shift), relTop: aware ? top - base - PLINTH : top, surface: o.surface || 'concrete', elevated, noNav: !!o.noNav, noProxy: !!o.noProxy, proxyBase };
  });
  const boxes = (h.boxes || []).filter((q) => q && q.min && q.max).map((q) => {
    const min = v3(q.min), max = v3(q.max), cx = (min.x + max.x) / 2, cz = (min.z + max.z) / 2, sh = lift.baseAt(cx, cz);
    min.y += sh; max.y += sh;
    return { min, max, surface: q.surface || 'concrete', noNav: !!q.noNav, ground: sh };
  });
  const interiorBoxes = (h.interiorBoxes || []).filter((q) => q && q.min && q.max).map((q) => {
    const min = v3(q.min), max = v3(q.max), sh = lift.baseAt((min.x + max.x) / 2, (min.z + max.z) / 2);
    min.y += sh; max.y += sh;
    const fog = q.fog != null ? +q.fog : h.interiorFog != null ? +h.interiorFog : null; // render.js volumetric air in the box (header)
    return { min, max, key: name, ...(fog != null && isFinite(fog) ? { fog: Math.max(0, fog) } : {}) }; // key: the module (hifi/index.js re-captures the interior env probe when it changes)
  });
  // yawed air boxes for render.js' interior haze (header: `hazeBoxes`): lifted like the interiorBoxes; each interior box
  // shares the module's list, and is `covered` when its centre is inside one of them (index.js then skips it)
  const hazeBoxes = (h.hazeBoxes || []).filter((q) => q && q.c && q.h).slice(0, 4).map((q) => {
    const fog = q.fog != null ? +q.fog : h.interiorFog != null ? +h.interiorFog : null;
    return { c: [+q.c[0], +q.c[1] + lift.baseAt(+q.c[0], +q.c[2]), +q.c[2]], h: [+q.h[0], +q.h[1], +q.h[2]], yaw: +q.yaw || 0, key: name, ...(fog != null && isFinite(fog) ? { fog: Math.max(0, fog) } : {}) };
  });
  if (hazeBoxes.length) {
    const inHz = (x, y, z) => hazeBoxes.some((o) => { const dx = x - o.c[0], dz = z - o.c[2], c = Math.cos(o.yaw), s = Math.sin(o.yaw); return Math.abs(dx * c - dz * s) <= o.h[0] && Math.abs(y - o.c[1]) <= o.h[1] && Math.abs(dx * s + dz * c) <= o.h[2]; });
    for (const b of interiorBoxes) { b.haze = hazeBoxes; b.covered = inHz((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2); }
  }
  const lights = (h.lights || []).filter((q) => q && q.isLight);
  for (const lt of lights) if (!lt.parent) { if (lift.sprawl) lt.position.y += lift.baseAt(lt.position.x, lt.position.z); h.group.add(lt); } // (sprawling: added after the per-child lift)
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
    covers: Array.isArray(h.covers) ? h.covers.filter((p) => Array.isArray(p) && p.length > 2).map((p) => ({ poly: p, bb: bbox2(p) })) : null,
    floor, centre: { x: c.x, z: c.z }, radius, top: gTop0 + lift.baseY, base: lift.baseY, stats: h.stats, update: h.update, farPack: h.farPack,
    terrainAware: aware, boxes, interiorBoxes, lights, navOpen, flat: lift.flat || [], // flat: the terrain rects the lift flattened

  };
  // eager interiors (header): an `interior`-less module's interior-kit contents get the loader's distance cull
  if (!h.interior && h.interiorAuto !== false && interiorBoxes.length && h.group && param('bake') !== '1' && param('interiors') !== '0') {
    const kits = []; h.group.traverse((o) => { if (o !== h.group && o.userData && o.userData.kitContents && o.parent) kits.push(o); });
    const par = kits.length ? kits[0].parent : null;
    if (par && kits.every((k) => k.parent === par)) {
      const wrap = new Group(); wrap.name = name + '-kit-interiors'; // identity under the kits' parent: their transforms are unchanged
      par.add(wrap); for (const k of kits) wrap.add(k);
      h.interior = { group: wrap, auto: true, see: h.interiorSee > 0 ? +h.interiorSee : 90 };
    }
  }
  record.interior = interiorOf(h, lift, interiorBoxes, record.centre);
  // (sync: a module's own interior pump checks `owned` and steps aside; not in bake / ?interiors=0, where the loader leaves
  // interiors alone and modules keep their old behaviour)
  if (record.interior && param('bake') !== '1' && param('interiors') !== '0') h.interior.owned = true;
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
    // every solid top is a floor once the feet are within a step of it (elevated slabs, and the steps / plinths of y-ranged
    // interiors, which walk mode now lets the player step over: walk.js / alt/fly.js y-range rule)
    const polys = l.solids || [];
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

/**
 * Walk-mode box walls: the hotspot `boxes` (counters, posts, partitions, furniture: everything the shooter's capsule hits)
 * on an 8 m grid, so walk.js pushes its circle out of only the few boxes around the player. Same y rule as the walk solids:
 * a box topped within a step of the feet is a floor (makeWalkFloor), one based at or above head height is walked under.
 * @returns {{ push(pos: {x:number,z:number}, feet: number, r: number): void, count: number }}
 */
export function makeWalkBoxes(hot) {
  const C = 8, PAD = 0.5, cells = new Map();
  let count = 0;
  for (const l of hot.list) for (const b of l.boxes || []) {
    if (!(b.max.x > b.min.x && b.max.z > b.min.z && b.max.y > b.min.y)) continue;
    count++;
    const i0 = Math.floor((b.min.x - PAD) / C), i1 = Math.floor((b.max.x + PAD) / C), j0 = Math.floor((b.min.z - PAD) / C), j1 = Math.floor((b.max.z + PAD) / C);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i * 65536 + j; let a = cells.get(k); if (!a) cells.set(k, (a = [])); a.push(b); }
  }
  return {
    count,
    push(pos, feet, r) {
      const a = cells.get(Math.floor(pos.x / C) * 65536 + Math.floor(pos.z / C));
      if (!a) return;
      for (const b of a) {
        if (b.max.y <= feet + 0.45 || b.min.y >= feet + 1.9) continue;
        const qx = Math.max(b.min.x, Math.min(b.max.x, pos.x)), qz = Math.max(b.min.z, Math.min(b.max.z, pos.z));
        const dx = pos.x - qx, dz = pos.z - qz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-12) { const d = Math.sqrt(d2); pos.x = qx + (dx / d) * r; pos.z = qz + (dz / d) * r; continue; }
        // centre inside the box: out through the nearest face
        const e = [pos.x - b.min.x, b.max.x - pos.x, pos.z - b.min.z, b.max.z - pos.z], m = Math.min(...e);
        if (m === e[0]) pos.x = b.min.x - r; else if (m === e[1]) pos.x = b.max.x + r; else if (m === e[2]) pos.z = b.min.z - r; else pos.z = b.max.z + r;
      }
    },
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
  // the module's lod when it is one that is built later, once the camera comes near (see the LOD / streaming contract at the top)
  const deferredLod = (name, mod) => {
    const lod = lodOf(name, mod);
    return lod && lod.defer && !(want && want.has(name)) && param('eager') !== '1' && param('bake') !== '1' && !(eye && nearLod(lod, eye.x, eye.z)) ? lod : null;
  };
  // ahead: a module whose build waits for a file exports ahead() to ask for it (hifi/ahead.js). It is called when the first
  // build starts, or when the module arrives if that is later. The builds only start once BUILD_FIRST's code is in, which on
  // a slow line is when nearly all of it is; from then on the processor works through the builds for seconds and the line
  // is idle, where it used to be asked for these files only as their own builds came up at the end.
  out.ahead = [];
  let building = false;
  const arrived = [];
  const callAhead = (l, mod) => {
    if (!mod || typeof mod.build !== 'function' || typeof mod.ahead !== 'function' || deferredLod(l.name, mod)) return;
    try { mod.ahead(); out.ahead.push(l.name); } catch (e) { console.warn('[hotspots]', l.name, 'ahead failed:', (e && e.message) || e); }
  };
  for (const l of loads) if (l) l.p.then((mod) => { if (building) callAhead(l, mod); else arrived.push([l, mod]); }, () => {});
  const startAhead = () => {
    if (building) return;
    building = true;
    out.aheadAt = Math.round(performance.now() - t0); // since the stage started, like out.span
    for (const [l, mod] of arrived.splice(0)) callAhead(l, mod);
  };
  const jobs = loads.map(() => null); // indexed like entries, so results stay in module-id order
  for (const l of loads.filter(Boolean).sort((a, b) => rank(a) - rank(b))) { // stable: module-id order after BUILD_FIRST
    try {
      const mod = await l.p; // a failed load is reported and skipped; later builds still start
      if (typeof mod.build !== 'function') continue; // a shared helper file at the top level, not a hotspot
      const lod = deferredLod(l.name, mod);
      // deferred: built after __ready once the camera comes near (see the LOD / streaming contract at the top)
      if (lod) {
        out.deferred.push({ name: l.name, mod, lod });
        for (const p of lod.clear || []) if (Array.isArray(p) && p.length > 2) out.preClear.push({ poly: p, bb: bbox2(p) });
        preIds.push(...(lod.replaces || []));
        continue;
      }
      startAhead();
      jobs[l.i] = run(l.name, mod);
    } catch (e) {
      fail(l.name, e);
    }
  }
  const built = await Promise.all(jobs);
  { const unused = dropAhead(); if (unused.length) console.warn('[hotspots] asked for ahead and never used (an ahead() and its build name different addresses?):', unused.join(', ')); }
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
export function installHotspots(G, root, hot, { physics = true, hide = HIDE, onLate = null, onInterior = null, seen = null } = {}) {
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
      const geos = l.solids.filter((s) => (!s.elevated || s.proxyBase !== undefined) && !s.noProxy && (s.relTop ?? s.top) > 2.5).map((s) => { const b0 = s.proxyBase ?? s.base ?? 0; const sh = new Shape(s.poly.map(([x, z]) => new Vector2(x, -z))); return new ExtrudeGeometry(sh, { depth: Math.max(0.5, s.top - b0), bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, b0, 0); });
      if (geos.length) { const g = mergeGeometries(geos.map((q) => q.toNonIndexed())); addProxy(l, g); geos.forEach((q) => q.dispose()); }
    } catch (e) { console.warn('[hotspots] proxy failed for', l.name, e); }
  };
  for (const l of hot.list) { l.lod = l.lod || null; installOne(l); }

  // lazy interiors (see the header): meshes built on first approach, one at a time; visibility owned here
  const intOff = bake || param('interiors') === '0', eye0 = startEye();
  const IN = hot.interiors = { pending: [], built: [], shown: [], ms: {}, sync: {}, trace: {}, failed: [] }, ITRACE = param('itrace') === '1';
  let ibusy = false, iN = -1, iL = [];
  const intList = () => hot.list.filter((l) => l.interior);
  const intStatus = () => { const L = intList(); IN.pending = L.filter((l) => l.interior.state === 'pending').map((l) => l.name); IN.shown = L.filter((l) => l.interior.shown).map((l) => l.name); IN.freed = L.filter((l) => l.interior.state === 'freed').map((l) => l.name); };
  // compile + upload a hidden group under its parent (l.group unless given), so its first sight does not hitch
  const warmGroup = async (l, group, parent = l.group) => {
    const gl = G.renderer;
    if (!(gl && gl.compileAsync && G.camera && G.scene)) return;
    group.visible = false; if (group.parent !== parent) parent.add(group);
    try { group.updateMatrixWorld(true); await Promise.all([compileForWorld(gl, group, G.camera, G.scene), compileShadowDepth(gl, group, shadowCams(G), G.scene)]); } catch { /* not fatal */ }
    try { await uploadTextures(gl, group); } catch { /* not fatal */ } // (spread over frames, while hidden)
  };
  // V-INT-025 dispose (see the header): free a built interior's GPU side beyond DISP_M, put it back within its radius
  const IDISP = param('idispose'), dispOff = intOff || IDISP === '0' || param('interiors') === 'eager';
  const DISP_M = +IDISP > 0 ? +IDISP : 400;
  IN.freed = []; IN.frees = 0; IN.restores = 0; IN.freeMs = {};
  const freeInterior = async (l) => {
    const it = l.interior, g = it.group, t0 = performance.now();
    it.state = 'freeing'; it.shown = false; g.visible = false;
    it.parent = g.parent || l.group;
    if (g.parent) g.parent.remove(g);
    let n = null;
    try { n = await freeInteriorGpuSliced(g, G.scene); } catch (e) { console.warn('[hotspots] interior free', l.name, e); }
    it.state = 'freed'; IN.frees++;
    IN.freeMs[l.name] = Math.max(IN.freeMs[l.name] || 0, n ? n.slice : 0); // (worst synchronous step of a free, ms)
    if (ITRACE) console.log('[hotspots] interior freed', l.name, Math.round(performance.now() - t0) + ' ms', n);
    intStatus();
  };
  const restoreInterior = async (l) => {
    const it = l.interior, g = it.group, ts = performance.now();
    it.state = 'building';
    try {
      await warmGroup(l, g, it.parent || l.group);
      if (!g.parent) (it.parent || l.group).add(g);
      try { if (onInterior) onInterior(l, g); } catch (e) { console.warn('[hotspots] onInterior', l.name, e); }
      g.visible = false; it.shown = false;
    } catch (e) { console.warn('[hotspots]', l.name, 'interior restore failed:', (e && e.message) || e); }
    it.state = 'built'; IN.restores++;
    IN.ms[l.name + ':restore'] = Math.round(performance.now() - ts);
    intStatus();
    return g;
  };
  const adoptInterior = (l, group, floors) => {
    const it = l.interior;
    it.group = group; group.visible = false; it.shown = false;
    it.floors = (Array.isArray(floors) ? floors : []).filter((f) => f && f.group && f.group.isObject3D && isFinite(f.y0) && isFinite(f.y1)).map((f) => ({ y0: +f.y0 + it.sh, y1: +f.y1 + it.sh, group: f.group, always: !!f.always }));
    if (!group.parent) l.group.add(group);
  };
  const buildInterior = async (l) => {
    const it = l.interior;
    if (it && it.state === 'freed') return restoreInterior(l);
    if (!it || it.state !== 'pending') return it ? it.group : null;
    if (!it.build) { it.state = 'built'; adoptInterior(l, it.group, []); intStatus(); return it.group; }
    it.state = 'building';
    const ts = performance.now();
    try {
      globalThis.__ftPlanSlice = 0; globalThis.__ftPlanEnd = 0; // (interior-kit runPlan diagnostics; builds are one at a time)
      if (ITRACE) globalThis.__ftPlanTrace = IN.trace[l.name] = []; // ?itrace=1: every plan step's ms (interior-kit runPlan)
      const tb = performance.now(), pr = it.build(), syncMs = performance.now() - tb; // (the synchronous part: one frame's hitch)
      const r = await withTimeout(Promise.resolve(pr), TIMEOUT, l.name + ' interior');
      const group = r && r.isObject3D ? r : r && r.group;
      if (!group || !group.isObject3D) throw new Error('interior.build returned no group');
      const tp = performance.now(), tail = globalThis.__ftPlanEnd ? tp - globalThis.__ftPlanEnd : 0; // (the build's work after its plan)
      group.position.y += it.lift; // sprawling modules lift per child: this child too
      const lamp = param('lamplight') !== '0';
      try { if (lamp) lampLitTree(group); else nightGlassTree(group); } catch (e) { console.warn('[hotspots] interior lamp light', l.name, e); }
      try { if (onInterior) onInterior(l, group); } catch (e) { console.warn('[hotspots] onInterior', l.name, e); }
      IN.sync[l.name] = [Math.round(syncMs * 10) / 10, Math.round((performance.now() - tp) * 10) / 10, Math.round((globalThis.__ftPlanSlice || 0) * 10) / 10, Math.round(tail * 10) / 10]; // [build() sync ms, lamp + onInterior ms, longest later slice ms, tail ms]
      // compile while hidden (prewarm compiles invisible objects too), so the first sight does not hitch
      await warmGroup(l, group);
      adoptInterior(l, group, r.floors);
      it.state = 'built';
      IN.built.push(l.name); IN.ms[l.name] = Math.round(performance.now() - ts);
      console.log('[hotspots] interior built', l.name, IN.ms[l.name] + ' ms');
    } catch (e) {
      it.state = 'failed'; IN.failed.push(l.name);
      console.warn('[hotspots]', l.name, 'interior build failed:', (e && e.message) || e);
    }
    intStatus();
    return it.group;
  };
  hot.buildInterior = (name) => { const l = hot.list.find((q) => q.name === name && q.interior); return l ? buildInterior(l) : Promise.resolve(null); };
  // already-built interiors (interior.group, no build) are adopted at once; ?interiors=eager builds the rest up front
  for (const l of intList()) if (!l.interior.build && !intOff) buildInterior(l);
  if (!intOff && param('interiors') === 'eager') { (async () => { for (const l of intList()) await buildInterior(l); })(); }
  intStatus();
  const ibox = (p, b, pad) => p.x >= b.min.x - pad && p.x <= b.max.x + pad && p.z >= b.min.z - pad && p.z <= b.max.z + pad && p.y >= b.min.y - pad && p.y <= b.max.y + pad;
  const tickInteriors = (p, fr) => {
    let changed = false, warmed = false;
    if (hot.list.length !== iN) { iN = hot.list.length; iL = intList(); } // (late modules may bring interiors)
    for (const l of iL) {
      const it = l.interior;
      if (it.state === 'freed') { // back within the radius: put it back (one build / restore at a time)
        if (!ibusy && Math.hypot(p.x - it.anchor[0], p.z - it.anchor[1]) < it.radius) { ibusy = true; restoreInterior(l).finally(() => { ibusy = false; }); }
        continue;
      }
      if (it.state === 'pending') {
        if (intOff) continue;
        const ready = typeof window === 'undefined' || window.__ready;
        const d = Math.hypot(p.x - it.anchor[0], p.z - it.anchor[1]), near = d < it.radius;
        // world: warm also runs while another interior builds (sliced builds take several frames), and inside the radius
        // the rest of the warm list drains (a few ms a frame) before the build, so build() never paints canvases itself
        if (ready && it.warm.length && d < it.radius + WARM_PAD) { // (see warmList; one interior's warm a frame, the rest wait)
          if (warmed) continue;
          warmed = true;
          const t0 = performance.now();
          while (it.warm.length && performance.now() - t0 < WARM_MS) { const f = it.warm.shift(); try { f(); } catch { /* the build will say */ } }
          continue;
        }
        if (ibusy) continue;
        // before __ready only for a page opened (?cam=) within the radius: shot tools see the interior
        if (near && (ready || (eye0 && Math.hypot(eye0.x - it.anchor[0], eye0.z - it.anchor[1]) < it.radius))) { ibusy = true; buildInterior(l).finally(() => { ibusy = false; }); }
        continue;
      }
      if (it.state !== 'built' || !it.group) continue;
      // beyond DISP_M (and radius + 150 m, so restoring at `radius` cannot thrash) and hidden: free it (one build / restore /
      // free at a time; the free's world scan is sliced over frames)
      if (!dispOff && !ibusy && !it.shown && (typeof window === 'undefined' || window.__ready) && Math.hypot(p.x - it.anchor[0], p.z - it.anchor[1]) > Math.max(DISP_M, it.radius + 150)) {
        ibusy = true; freeInterior(l).finally(() => { ibusy = false; }); changed = true; continue;
      }
      let inside = false;
      for (const b of l.interiorBoxes) if (ibox(p, b, 0.5)) { inside = true; break; }
      const r = it.rect, dx = Math.max(r[0] - p.x, 0, p.x - r[2]), dz = Math.max(r[1] - p.z, 0, p.z - r[3]);
      let show = inside || Math.hypot(dx, dz) < it.show;
      if (!show && fr) for (const e of it.entrances) if (Math.hypot(p.x - e.center.x, p.z - e.center.z) < it.see && fr.intersectsSphere(e)) { show = true; break; }
      if (!show && fr && it.auto && !it.auto.isEmpty() && Math.hypot(dx, dz) < it.see && fr.intersectsBox(it.auto)) show = true;
      if (show !== it.shown) { it.shown = show; it.group.visible = show; changed = true; }
      if (show && it.floors.length) for (const f of it.floors) { const v = !inside || f.always || (p.y >= f.y0 && p.y < f.y1); if (f.group.visible !== v) f.group.visible = v; }
    }
    if (changed) intStatus();
  };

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
      // each heavy step on its own frame (build / install / onLate's nav + walk floor / compile + uploads), and the module
      // stays hidden (l.warming) until its programs are linked and its textures are up, so nothing compiles on first sight
      await nextFrame();
      st('install');
      const l = postProcess(G, d.name, h);
      l.lod = d.lod; l.late = true; l.warming = true; l.group.visible = false;
      hot.list.push(l); hot.names.push(d.name); hot.solids.push(...l.solids.map((s) => s.poly));
      installOne(l);
      // massing is merged by now: say so when the module would have replaced buildings it did not name in lod.replaces
      if (hot.zone && hot.zone.colliders) {
        const named = new Set([l.id, ...(d.lod.replaces || [])]), all = [...l.solids, ...(l.footprints || [])];
        const miss = hot.zone.colliders.filter((c) => c.poly && c.poly.length > 2 && !named.has(c.id) && coverage(c.poly, all) > 0.3).map((c) => c.id);
        if (miss.length) console.warn('[hotspots] deferred', d.name, 'covers massing it cannot replace late; add to lod.replaces:', miss.slice(0, 12).join(','));
      }
      st('onLate');
      await nextFrame();
      try { if (onLate) onLate(l); } catch (e) { console.warn('[hotspots] onLate', d.name, e); }
      await nextFrame();
      // street-lamp light term (night.js): hifi/index.js patches the level once at load, so a late module is patched here,
      // before its compile (the materials it shares with loaded modules are patched already and are skipped)
      if (param('lamplight') !== '0') try { lampLitTree(l.group); } catch (e) { console.warn('[hotspots] lamp light', d.name, e); }
      st('compile');
      // compile its materials in parallel instead of on first sight (textures: prewarm.js re-scans the level root)
      const gl = G.renderer;
      if (gl && gl.compileAsync && G.camera && G.scene) { try { await Promise.all([compileForWorld(gl, l.group, G.camera, G.scene), compileShadowDepth(gl, l.group, shadowCams(G), G.scene)]); } catch { /* not fatal */ } }
      st('textures');
      try { await uploadTextures(gl, l.group); } catch { /* not fatal */ }
      l.warming = false;
      st('done');
      hot.late.built.push(d.name);
      hot.late.ms[d.name] = Math.round(performance.now() - ts);
      console.log('[hotspots] late build', d.name, hot.late.ms[d.name] + ' ms', 'at camera', Math.round(p.x), Math.round(p.z));
    } catch (e) {
      st('failed');
      if (hot.list.length && hot.list[hot.list.length - 1].name === d.name) hot.list[hot.list.length - 1].warming = false;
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
        l.group.visible = !l.warming && inView && d < hd;
        if (l.proxy) { const pv = inView && d >= hd; if (pv !== l.proxy.visible) { l.proxy.visible = pv; if (l.proxy.block) l.proxy.block.dirty = true; } }
        if (l.group.visible && l.lights && l.lights.length) lit.push(l.lights);
      }
      for (const b of blocks.values()) if (b.dirty) refreshBlock(b);
      tickInteriors(p, fr);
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
    for (const s of l.covers || l.solids) add(s.bb[0] - pad, s.bb[1] - pad, s.bb[2] + pad, s.bb[3] + pad, { b: s.bb, p: tight ? s.poly : null });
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
