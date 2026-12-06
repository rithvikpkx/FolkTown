// High-fidelity campus level ('hifi-campus' zone: ~1.8 x 1.25 km, West Lafayette campus from 3rd & West to the Union,
// Slayter Hill and the Boilermaker statue), for the shooter (default `/`) and ?walk=1 alike.
// Layers, back to front:
//   ground (ground.js mask: paths, roads, plazas, parking at 4096 px) + grass + trees (OSM positions)
//   massing: every OSM building not replaced by a hotspot -> facades.js near geometry (lazy per 64 m chunk, inside FAR m)
//            + hifi/farlayer.js far shells (one tinted box per building, merged per 256 m) + hip roofs + LiDAR roofs
//   hotspots: hifi/hotspots.js (every src/campus/hotspots/*.js module, auto-discovered; a failing one keeps its massing)
//   street: hifi/street.js (OSM furniture, road/crosswalk/pitch markings, water)
// Gameplay: physics prisms for massing + hotspot solids + trees; nav grid from the same; hifi/arena.js picks where bots fight;
// hifi/viewpoints.js gives fast travel (T menu, [ ] cycle, ?at=<id>).
// Terrain: USGS 3DEP bare-earth heightfield (campus/terrain.js, baked by map-tools/src/alt-bake-terrain.py) under everything —
// ground mesh, grass/trees, street layer, massing (base = footprint median, 2 m plinth), hotspots (hifi/hotspots.js lift),
// physics (Kn.terrain heightfield in mats.js: groundHeight, moveCapsule, raycast), spawns, viewpoints and walk mode.
// Sky: env/sky.js daylight on both `/` and ?walk=1; hifi/probes.js reflection probes after level-ready.
// URL: ?massing=0 (hide massing), ?far=<m> (near/far facade distance), ?hide=<m> (hotspot proxy distance), ?hot=, ?stubs=1,
//      ?arena=<id>|free, ?at=<id>, ?prewarm=0 (skip the texture/shader prewarm, hifi/prewarm.js), ?flat=1 (flat terrain),
//      ?probes=0 (no reflection probes), ?tod= (sky preset, incl. night; N toggles day/night live).
//      ?texhold=1|0 (hold texture downloads until the campus is built whatever the line / never; hifi/texture-hold.js).
import { BufferGeometry, Group, Mesh, MeshBasicMaterial, Sphere, Vector3 } from 'three';
import { Kn, Z0 } from '../../game/common.js';
import { loadTerrain } from '../terrain.js';
import { buildGround } from '../ground.js';
import { areaFixes, fixProps } from './fixes.js';
import { gradeRoads } from './grade.js';
import { buildGrass, buildTrees, vegMode } from '../vegetation.js';
import { buildNav } from '../../modes/nav.js';
import { buildFacades, loadFacadePhotos } from '../facades.js';
import { loadCampus, addCollision, outlinesWithParts } from '../index.js';
import { massingOpts, addHips } from '../region.js';
import { addRoofs } from '../env/roofs.js';
import { buildFarLayer } from './farlayer.js';
import { fixWorld, fixNavFootprints, loadFixes } from './collision-fixes.js';
import { loadAllHotspots, installHotspots, navFootprints, hotspotCovers, hotspotNoGrass, bbox2, carveNav, makeWalkFloor, makeWalkBoxes } from './hotspots.js';
import { buildStreet } from './street.js';
import { buildRoads } from './roads.js';
import { installViewpoints } from './viewpoints.js';
import { createArenas } from './arena.js';
import { installPrewarm } from './prewarm.js';
import { lampLitTree, lampStats } from './night.js';
import { nightGlassTree, ngStats } from '../hotspots/lib/glass.js';
import { installProbes, assignProbes } from './probes.js';
import { holdTexturesWhileSlow } from './texture-hold.js';
import { installLazyShadow, MAX_AGE } from './shadow-lazy.js';
import { NEVER } from './freeze.js';

const BASE = import.meta.env.BASE_URL + 'campus/';
const param = (k) => new URLSearchParams(location.search).get(k);
const flat = (poly) => poly.flatMap((p) => p);
const navFp = (poly, id = 'extra') => { const [minX, minZ, maxX, maxZ] = bbox2(poly); return { id, poly: flat(poly), base: 0, top: 3, minX, minZ, maxX, maxZ }; };
// lobes of the playable area beyond zone.bounds (team world; requested by context: Celery Bog x -2440..-1390, z -3540..-2090,
// and deeper for the Lilly Nature Center (-1868, -2790) and its boardwalk loops; the fine terrain ends at z -1520 and the
// ring's 12 m terrain is edge-clamped north of z -2520)
const PLAY_LOBES = [{ minX: -2600, maxX: -1200, minZ: -2600, maxZ: -1400 }, { minX: -2050, maxX: -1600, minZ: -2900, maxZ: -2500 }];
// rectangles covering PB minus (zone bounds U lobes), for lobes north or south of b: each strip is cut into z bands at the
// lobe edges, and each band is walled where no lobe spans it
function lobeWallPolys(b, PB, lobes) {
  const out = [], E = 5, R = (x0, z0, x1, z1) => { if (x1 - x0 > 0.5 && z1 - z0 > 0.5) out.push([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]); };
  for (const [Z0, Z1] of [[PB.minZ - E, b.minZ], [b.maxZ, PB.maxZ + E]]) {
    if (Z1 - Z0 <= E + 0.5) continue;
    const zs = [...new Set([Z0, Z1, ...lobes.flatMap((l) => [l.minZ, l.maxZ]).filter((z) => z > Z0 && z < Z1)])].sort((p, q) => p - q);
    for (let k = 0; k + 1 < zs.length; k++) {
      const z0 = zs[k], z1 = zs[k + 1];
      const xs = lobes.filter((l) => l.minZ <= z0 && l.maxZ >= z1).map((l) => [l.minX, l.maxX]).sort((p, q) => p[0] - q[0]);
      let x = PB.minX - E;
      for (const [a, c] of xs) { R(x, z0, a, z1); x = Math.max(x, c); }
      R(x, z0, PB.maxX + E, z1);
    }
  }
  return out;
}
const withBB = (poly) => { poly.bb = bbox2(poly); return poly; };
// walk mode: a hotspot solid's world y-range rides on its poly (y0 base, y1 top) so walk.js / alt/fly.js can let the
// player under lintels and slabs and over steps (interior-kit solids of rotated interiors); massing polys stay infinite
const ySolid = (s) => { s.poly.y0 = s.base ?? -Infinity; s.poly.y1 = s.top ?? Infinity; return s.poly; };

// camera tour for ?bench=1 (main mall south -> north, Founders Park, Union)
const TOUR = [
  { pos: [24, 1.7, -112], look: [24, 4, -151] },
  { pos: [-6, 1.7, -60], look: [0, 20, 0] },
  { pos: [12, 1.7, 48], look: [60, 8, 0] },
  { pos: [-18, 1.7, 160], look: [-22, 6, 250] },
  { pos: [-80, 1.7, 230], look: [-150, 4, 252] },
  { pos: [40, 1.7, 300], look: [200, 10, 290] },
  { pos: [150, 1.7, 330], look: [243, 12, 268] },
];

// Sun shadow frustum follows the player (as campus/index.js makeSunFollow) but also in y, so slopes keep their shadows.
// frame-rate (C1, all off by default): texelFix (?frshtexel=1) snaps the box's up axis by its own texel, not the right
// axis' (the box is taller than wide: a step was not a whole number of up texels, so shadow edges crawled as the player
// walked); hyst (?frshhyst=<m>) leaves the box where it is until the player is hyst m or more from where it last moved, on
// x or z (or the sun turned, or the map was resized), so a lazy map (?frshlazy=1, shadow-lazy.js) is not drawn again for
// every 4 cm step; the box edge then lags the player by up to hyst m. off (?frshoff=<dx>,<dz>, for shots only) moves the
// box by that much, to show the lag.
function sunFollow(G, up = 21, { texelFix = false, hyst = 0, off = null } = {}) {
  const sun = G.render && G.render.sun;
  if (!sun) return () => {};
  const d = new Vector3(), right = new Vector3(), upv = new Vector3(), c = new Vector3(), Y = new Vector3(0, 1, 0);
  const at = new Vector3(NaN, 0, NaN), dir = new Vector3();
  let size = 0;
  return () => {
    const cam = sun.shadow.camera, p = G.player && G.player.pos;
    if (!p) return;
    if (hyst > 0) {
      if (dir.equals(Z0.dir) && size === sun.shadow.mapSize.x && Math.abs(p.x - at.x) < hyst && Math.abs(p.z - at.z) < hyst) return;
      at.copy(p); dir.copy(Z0.dir); size = sun.shadow.mapSize.x;
    }
    d.copy(Z0.dir).normalize(); // re-read: env/sky.js may change the sun after the level is built
    right.crossVectors(d.clone().negate(), Y).normalize(); upv.crossVectors(right, d.clone().negate()).normalize();
    const texel = (cam.right - cam.left) / (sun.shadow.mapSize.x || 2048);
    const texelU = texelFix ? (cam.top - cam.bottom) / (sun.shadow.mapSize.y || 2048) : texel;
    const px = off ? p.x + off[0] : p.x, pz = off ? p.z + off[1] : p.z;
    c.set(px, (G.terrain ? G.terrain.heightAt(px, pz) : 0) + up, pz);
    const sr = Math.round(c.dot(right) / texel) * texel - c.dot(right), su = Math.round(c.dot(upv) / texelU) * texelU - c.dot(upv);
    c.addScaledVector(right, sr).addScaledVector(upv, su);
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(d, 200);
    sun.target.updateMatrixWorld(true); sun.updateMatrixWorld(true);
  };
}

export async function buildHifi(G, zone, opts = {}) {
  // on a slow line the textures wait until the buildings are built, so the files the start waits for get the whole line
  // (texture-hold.js; ?texhold=1 / ?texhold=0 force it). Opened again in the finally: nothing can leave them held.
  const hold = holdTexturesWhileSlow({ flag: param('texhold') });
  try {
    const level = await buildCampusLevel(G, zone, opts, hold);
    level.hifi.texHold = hold.info;
    return level;
  } finally {
    hold.open('built');
  }
}

async function buildCampusLevel(G, zone, { walk = false } = {}, texHold = null) {
  const T0 = performance.now(), ms = {};
  const lap = (k, t) => (ms[k] = Math.round(performance.now() - t));
  zone.maskPx = zone.maskPx || 4096; // one zone object for ground + grass (getMask is cached per object)
  const b = zone.bounds, L = zone.landmarks || {};
  const root = new Group(); root.name = 'level';
  G.scene.add(root);

  // terrain first: hotspots (terrainAware ones read G.terrain), physics and every layer below sample it
  let t = performance.now();
  // started now, awaited later (they only wait on the network / decoders, which were serial after the hotspot stage):
  // facade photos for the massing stage, and the GLTF loader + meshopt WASM the statue GLBs (arms, props-statue) chain on
  const photosP = walk && param('massing') !== '0' && param('facades') !== '0' ? loadFacadePhotos(BASE + 'facades/').catch(() => ({})) : null;
  if (param('glbwarm') !== '0') Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js').then((m) => m.MeshoptDecoder.ready)]).catch(() => {});
  const fixesP = param('colfix') === '0' ? null : loadFixes(); // the collision corrections: every module needs them as it is put together
  const terrain = await loadTerrain(BASE + 'hifi/');
  G.terrain = terrain;
  lap('terrain', t);
  // sky + sun for both the shooter and walk mode (loads its HDRI in parallel with the hotspots)
  const skyP = import('../env/sky.js').then((m) => m.installSky(G)).catch((e) => console.error('[hifi] sky failed', e));

  // physics world: terrain heightfield (flat 0 with ?flat=1), zone-sized bounds (as buildCampus)
  Object.assign(Kn, { groundY: 0, seaY: -300, quayX: 1e9, terrain: terrain.flat ? null : (x, z) => terrain.heightAt(x, z), terrainMinY: terrain.minY, terrainMaxY: terrain.maxY });
  // play bounds: zone.bounds plus north lobes (PLAY_LOBES, e.g. Celery Bog). Physics, nav and the walk region use the
  // enclosing rectangle PB; the parts of PB outside zone.bounds and every lobe are walled off (lobeWalls: nav + walk solids
  // + player-only physics prisms), so only the lobes open up. zone.bounds itself (ground mask, grass) is unchanged.
  const PB = { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ };
  for (const l of PLAY_LOBES) { PB.minX = Math.min(PB.minX, l.minX); PB.maxX = Math.max(PB.maxX, l.maxX); PB.minZ = Math.min(PB.minZ, l.minZ); PB.maxZ = Math.max(PB.maxZ, l.maxZ); }
  const lobeWalls = lobeWallPolys(b, PB, PLAY_LOBES);
  Kn.min.set(PB.minX, Math.min(0, terrain.minY - 10), PB.minZ); Kn.max.set(PB.maxX, 120 + terrain.maxY, PB.maxZ);
  G.physics.bounds.min.copy(Kn.min); G.physics.bounds.max.copy(Kn.max);
  G.physics.resetGrid();

  // view distance: the extended map (zone.ring) is seen out to the horizon apron; render.js far haze fogs it
  const VIEW = +param('view') || (zone.ring ? 6000 : 0);
  if (VIEW && G.camera) { G.camera.far = VIEW; G.camera.near = Math.max(G.camera.near, 0.1); G.camera.updateProjectionMatrix(); }
  // far haze (render.js analytic continuation beyond 170 m): ~55 % at 2 km on the ground so the skyline and the hill toward
  // Ross-Ade read. The air thins with height (aerosol scale height HZ m above the terrain under the camera), so aerials and fly
  // mode stay clear; everything fogs fully before the far plane and the sky below the horizon is drawn as that fog, in the sky
  // dome's own horizon colour, so the world fades into the sky instead of ending in a line. ?haze=<k> overrides the ground value.
  const tune = G.render && G.render.tune;
  // the camera as last rendered (shot / fly overrides move it after level.update)
  const camSeen = { position: G.camera ? G.camera.position.clone() : new Vector3(), pv: null, frame: 0 };
  {
    const rec = (cam) => {
      camSeen.position.copy(cam.position); camSeen.frame++;
      (camSeen.pv = camSeen.pv || cam.projectionMatrix.clone()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); // hotspot culling
    };
    // frame-rate: recorded from the scene's onBeforeRender in exactly the renders that drew the old probe, an empty mesh in
    // root (the world camera, a camera on layer 0, root and its parents shown up to the scene being drawn), which cost a
    // program switch and an empty draw in each of them. Nothing moves the camera between the two points. ?frprobe=0: the mesh
    if (param('frprobe') !== '0' && G.scene) {
      const prev = G.scene.onBeforeRender;
      G.scene.onBeforeRender = function (r, sc, cam, t) {
        if (prev) prev.call(this, r, sc, cam, t);
        if (cam !== G.camera || (cam.layers.mask & 1) === 0) return;
        let o = root;
        while (o.parent) { if (!o.visible) return; o = o.parent; }
        if (o.visible && o === sc) rec(cam);
      };
    } else {
      const eye = new Mesh(new BufferGeometry(), new MeshBasicMaterial()); eye.frustumCulled = false; eye.name = 'hifi_cam_probe';
      eye.geometry.setDrawRange(0, 0);
      eye.onBeforeRender = (r, sc, cam) => { if (cam === G.camera) rec(cam); };
      root.add(eye);
    }
  }
  let atmo = () => {};
  if (zone.ring && tune && 'volFarHaze' in tune) {
    const H0 = +param('haze') || 0.12, HZ = +param('hazeh') || 380;
    let gy = null;
    const far0 = G.camera ? G.camera.far : 6000, near0 = G.camera ? G.camera.near : 0.1;
    G.viewFarMax = 30000; // fly mode (campus/alt/fly.js) may grow the far plane up to this
    atmo = () => {
      const c = camSeen.position, g = terrain.heightAt(c.x, c.z);
      gy = gy === null ? g : gy + (g - gy) * 0.1; // smoothed: no pumping when walking over curbs and hills
      tune.volGroundY = gy; tune.volHazeH = HZ; tune.volFogFar = 1;
      tune.volFarHaze = H0 * (G.todHaze || 1); // env/sky.js: night is hazier (darker, closer fog)
      // high cameras (shots, aerial tours) see further: the far plane (and so the fog-out distance) grows with height
      const cam = G.camera, P = G.player;
      if (cam && !(P && P.flying)) {
        const agl = Math.max(0, c.y - g), far = Math.min(G.viewFarMax, Math.max(far0, far0 + agl * 12)), near = Math.min(3, Math.max(near0, agl * 0.003));
        if (Math.abs(cam.far - far) > 50 || Math.abs(cam.near - near) > 0.05) { cam.far = far; cam.near = near; cam.updateProjectionMatrix(); }
      }
    };
    atmo();
  }

  vegMode.walk = walk;

  // hotspots (parallel lazy chunks); non-terrainAware ones are lifted onto the terrain and flatten it under their pads
  t = performance.now();
  await fixesP;
  const hot = await loadAllHotspots(G, zone);
  if (texHold) texHold.open('hotspots'); // nothing the start waits for is downloading any more: the rest is the processor's
  lap('hotspots', t);
  const has = (n) => hot.list.some((l) => l.name === n || l.id === n);
  const WALC_ID = (L.walc && L.walc.id) || 'way/508846031';
  const covers = hotspotCovers(hot);
  // a building OSM maps as an outline plus its parts is in the zone as both (the parking garage on McCutcheon Drive):
  // two buildings drawn and collided in one place. The parts carry the measured heights, so the outline is left out
  const skip = [...hot.replaced, ...(has('walc') ? [WALC_ID] : []), ...outlinesWithParts(zone.colliders)];
  const skipSet = new Set(skip);

  // ground, grass, trees
  t = performance.now();
  areaFixes(zone); // hand fixes where the OSM areas miss real pavement (hifi/fixes.js)
  const graded = gradeRoads(terrain, zone, covers); // level, smooth street beds (hifi/grade.js)
  if (graded) lap('grade', performance.now() - graded.ms);
  const ground = buildGround(zone, G.mats, { dir: 'walk/', aniso: walk ? 16 : 8, paveName: 'concrete', paveTile: 2.4, terrain, texSfx: '-1k' });
  root.add(ground);
  root.add(fixProps(terrain));
  if (ground.update) ground.update(G.camera, 1e9);
  const trees = zone.props.filter((p) => !covers(p.x, p.z)).map((p) => ({ ...p, y: terrain.heightAt(p.x, p.z) }));
  const grass = buildGrass(zone, { ...(walk ? { step: 0.17, far: 14 } : {}), terrain, covers, noGrass: hotspotNoGrass(hot, terrain) }), treeG = buildTrees({ ...zone, props: trees }, { terrain, covers });
  root.add(grass, treeG);
  (G.campusTick = G.campusTick || []).push((tt) => { grass.update(G.camera, tt); treeG.update(G.camera); });
  lap('ground', t);

  // massing
  t = performance.now();
  const massing = param('massing') !== '0';
  const FAR = +param('far') || (walk ? 140 : 110);
  const mz = { ...zone, colliders: zone.colliders.filter((c) => !skipSet.has(c.id)) };
  const data = loadCampus(mz); // skips the Bell Tower footprint (zone.landmarks.bellTower): the belltower hotspot draws it
  for (const f of data.footprints) terrain.liftFootprint(f); // base = footprint median terrain, top = base + height, 2 m plinth
  const massRoot = new Group(); massRoot.name = 'hifi_massing'; massRoot.visible = massing;
  root.add(massRoot);
  let stats = { chunks: 0, tris: 0 }, farL = null;
  if (massing) {
    const photos = photosP ? await photosP : undefined;
    stats = buildFacades(G, data, massRoot, { ...massingOpts(zone, skip, FAR), lazy: true, noFar: true, photos });
    farL = buildFarLayer(stats.lod, FAR); massRoot.add(farL);
    const hipIds = zone.colliders.filter((c) => c.hip).map((c) => c.id);
    stats.hipTris = addHips(zone, massRoot, skip, terrain);
    try { addRoofs(zone, massRoot, [...skip, ...hipIds], terrain); } catch (e) { console.warn('[hifi] roofs', e); }
  }
  lap('massing', t);

  // collision: massing prisms + trees; hotspot solids. The collision audit's corrections (collision-fixes.js) take
  // out or raise the massing and tree colliders that stand where nothing is drawn and add the ones that were missing
  const cfix = param('colfix') === '0' ? null : fixWorld(massing ? data.footprints : [], trees);
  if (cfix?.stale) console.warn('[hifi] the map changed since the collision audit:', cfix.stale, 'corrections skipped (tools/collision-audit)');
  const solidFp = cfix ? cfix.footprints : massing ? data.footprints : [], solidTrees = cfix ? cfix.trees : trees;
  addCollision(G.physics, {
    footprints: solidFp.map((f) => ({ ...f, base: f.raised ?? f.base - (f.plinth || 0) })),
    trees: solidTrees.map((p) => ({ ...p, baseY: (p.baseY || 0) + p.y, topY: (p.topY || 0) + p.y })),
  });
  for (const s of cfix?.solids || []) G.physics.addPrism(flat(s.poly), s.base, s.top, { surface: s.surface, noNav: true, tag: s.tag });
  for (const b of cfix?.boxes || []) G.physics.addBox([b.min.x, b.min.y, b.min.z], [b.max.x, b.max.y, b.max.z], { surface: b.surface, noNav: true, tag: b.tag });
  for (const t of cfix?.trunks || []) G.physics.addBox([t.min.x, t.min.y, t.min.z], [t.max.x, t.max.y, t.max.z], { surface: 'wood', noNav: true, tag: 'fix' });
  for (const w of lobeWalls) G.physics.addPrism(flat(w), terrain.minY - 20, terrain.maxY + 200, { surface: 'concrete', noNav: true, playerOnly: true });
  const HIDE = +param('hide') || 650;
  // late (lod.defer) modules: block the nav grid, add walk solids / floors, give glossy materials their reflection probe
  const onLate = (l) => {
    const one = { list: [l] };
    if (nav && nav.block) { nav.block(navFootprints(one)); carveNav(nav, one); if (!walk) nav.label(); } // label: in this frame, which builds a module, not at the bots' next search
    if (walk && G.walkSolids) {
      G.walkSolids.push(...l.solids.map((s) => withBB(ySolid(s))));
      G.walkFloor = makeWalkFloor(hot, terrain);
      G.walkBoxes = makeWalkBoxes(hot);
    }
    if (G.campusProbes) assignProbes([l.group], G.campusProbes.map((p) => p.texture));
  };
  // lazy interiors (hotspots.js header): env probes for the late meshes (lamp/glass patching + compile are the loader's)
  // Materials flagged userData.interior (interior-kit's palette) take render.js' interior env probe instead (before the
  // loader's compile: the 256 px probe has the sky env's program key, so no new programs either way).
  const onInterior = (l, group) => {
    if (G.campusProbes) assignProbes([group], G.campusProbes.map((p) => p.texture));
    const env = G.render && G.render.interiorEnv;
    if (env) group.traverse((o) => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.userData && m.userData.interior === true && 'envMap' in m && m.envMap !== env) { m.envMap = env; m.needsUpdate = true; } });
    // a probe captured in this module before its meshes existed saw an empty shell: forget it, so pickInterior re-captures
    const P = G.render && G.render.interiorProbe;
    if (P && P.key === l.name) P.key = null;
  };
  installHotspots(G, root, hot, { hide: HIDE, onLate, onInterior, seen: camSeen });

  // nav: everything solid + water
  t = performance.now();
  const water = (zone.areas || []).filter((a) => a.kind === 'water' && a.poly?.length > 2).map((a) => a.poly);
  const extra = [...water, ...lobeWalls];
  const nav = buildNav({ bounds: PB, footprints: [...solidFp.filter((f) => f.raised === undefined), ...navFootprints(hot), ...extra.map((p) => navFp(p)), ...(cfix ? fixNavFootprints(cfix) : [])], trees: cfix ? [...solidTrees, ...cfix.trunks] : solidTrees });
  carveNav(nav, hot); // hotspot navOpen doorways / lobbies
  if (!walk) nav.label(); // the parts of the map that have no way between them (modes/nav.js), numbered while loading
  G.physics.nav = nav;
  lap('nav', t);
  const spawnPos = (p) => ({ pos: new Vector3(p.x, terrain.heightAt(p.x, p.z), p.z), type: 'ground' });
  // enemy spawns: the whole-map list (zone spawns + a 40 m nav lattice, ~10k points) is kept aside and level.enemySpawns holds
  // only the points within SPAWN_R of the player (at least the nearest 24), refreshed about once a second: game/loop.js scores
  // every listed point with a line-of-sight ray per spawn, and bots should not appear kilometres away
  const spawnAll = [...zone.spawns.filter((s) => nav.isWalkable(s.x, s.z)).map(spawnPos), ...nav.lattice(40).map(spawnPos)];
  const enemySpawns = [], SPAWN_R = 260;
  const nearSpawns = (x, z) => {
    enemySpawns.length = 0;
    for (const s of spawnAll) if ((s.pos.x - x) ** 2 + (s.pos.z - z) ** 2 < SPAWN_R * SPAWN_R) enemySpawns.push(s);
    if (enemySpawns.length < 24) {
      const near = spawnAll.map((s) => [(s.pos.x - x) ** 2 + (s.pos.z - z) ** 2, s]).sort((a, c) => a[0] - c[0]).slice(0, 24);
      enemySpawns.length = 0; for (const [, s] of near) enemySpawns.push(s);
    }
  };

  // street layer
  t = performance.now();
  let street = null;
  // roads.js (streamed street geometry + markings) replaces street.js road lines and crosswalks; ?roads=0 for the old ones
  let roads = null;
  if (param('roads') !== '0') {
    try { roads = buildRoads(G, zone, { terrain, covers, roadCovers: hotspotCovers(hot, 0.8, { tight: true }), base: BASE + 'hifi/streets/' }); root.add(roads); } catch (e) { console.error('[hifi] roads failed', e); roads = null; }
  }
  lap('roads', t); t = performance.now();
  try { street = buildStreet(G, zone, covers, { terrain, noRoads: !!roads }); root.add(street); } catch (e) { console.error('[hifi] street failed', e); }
  lap('street', t);

  // walk-mode extras
  if (walk) {
    G.walkSolids = [
      ...(massing ? mz.colliders.filter((c) => c.poly.length > 2 && !(L.bellTower && c.id === L.bellTower.id)).map((c) => c.poly) : []),
      ...hot.list.flatMap((l) => l.solids.map(ySolid)), ...extra,
    ].map(withBB);
    G.walkTrees = trees;
    // floors: hotspot floor(x, z) hooks (e.g. G1's walc.js terraces), hotspot boxes (stairs, slabs) within a step of the feet,
    // else the terrain — walkPlayer calls G.walkFloor(x, z, feetY)
    G.walkFloor = makeWalkFloor(hot, terrain);
    G.walkBoxes = makeWalkBoxes(hot); // box walls (counters, posts, partitions), pushed out of in walk.js
    G.walkRegion = { minX: PB.minX, maxX: PB.maxX, minZ: PB.minZ, maxZ: PB.maxZ };
  }

  // arenas (shooter) + viewpoints
  const arena = walk ? null : createArenas(G, nav);
  const vp = installViewpoints(G, hot, nav, { walk, zone, onTravel: (x, z) => arena && arena.moveTo(x, z) });
  const s0 = zone.spawns[0] || { x: 8, z: 0, yaw: -Math.PI / 2 };
  const start = vp.start ? { x: vp.start.x, z: vp.start.z, yaw: vp.start.yaw } : { x: s0.x, z: s0.z, yaw: s0.yaw || 0 };
  if (vp.start && arena) arena.moveTo(start.x, start.z);
  G.walkStart = start;
  if (roads) { t = performance.now(); roads.update({ position: new Vector3(start.x, terrain.heightAt(start.x, start.z) + 1.7, start.z) }, 1e9); lap('roadTiles', t); }
  // the camera as last rendered starts at the spawn (the probe updates it every frame)
  camSeen.position.set(start.x, terrain.heightAt(start.x, start.z) + 1.7, start.z);
  nearSpawns(start.x, start.z);
  let spF = 0;

  // street lamps light every lit surface at night (night.js: a uniform-gated term in the program from load, no toggle compiles);
  // lampLitTree also hooks the plain hotspot glass for night windows (glass.js nightGlassTree)
  try { if (param('lamplight') !== '0') lampLitTree(root); else nightGlassTree(root); } catch (e) { console.warn('[hifi] lamp light', e); }
  // prewarm: upload textures + compile materials of the whole level (hidden LODs and culled hotspots too) behind the loading screen
  const warm = param('prewarm') === '0' ? null : installPrewarm(G, root);
  const probes = installProbes(G, () => hot.list.map((l) => l.group), { terrain });
  await skyP;
  // far fog takes the sky dome's horizon colour (campus/env/sky.js uniforms), and the dome below the horizon matches it
  try {
    const su = G.render && G.render.sky && G.render.sky.material.uniforms;
    if (tune && zone.ring && su && su.tSky && su.tSky.value) {
      tune.volSky = { tex: su.tSky.value, yaw: su.uYaw.value, gain: su.uGain.value, haze: su.uHaze.value };
    }
  } catch (e) { console.warn('[hifi] sky fog', e); }
  // day/night toggle (env/sky.js setTod, uniforms only): N in walk mode and the shooter; window.__tod(name?) for tools/settings
  if (typeof window !== 'undefined' && G.setTod) {
    const sky = await import('../env/sky.js');
    window.__tod = (name) => sky.setTod(G, name || sky.otherTod());
    const typing = (e) => { const tg = e && e.target; return !!(tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)); };
    if (window.__todKey) removeEventListener('keydown', window.__todKey);
    window.__todKey = (e) => { if (e.code !== 'KeyN' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return; window.__tod(); };
    addEventListener('keydown', window.__todKey);
  }
  const shOff = (param('frshoff') || '').split(',').map(Number);
  const follow = sunFollow(G, 21, {
    texelFix: param('frshtexel') === '1',
    hyst: +param('frshhyst') || 0,
    off: shOff.length === 2 && shOff.every(Number.isFinite) ? shOff : null,
  });
  // frame-rate (C1, ?frshlazy=1, off by default): the sun's shadow map is kept, on a frame render.js would draw it again,
  // when nothing it draws can have changed since it was last drawn (shadow-lazy.js, on the scene's onBeforeRender). Under
  // the level root that is said by hot.shadowEpoch (hotspots.js: a module, interior or floor shown or hidden, a far pack
  // reverted), the modules that move on their own (freeze.js NEVER, with the culling's bounding sphere) and
  // ?frshage=<frames>; ?frshcheck=1 also proves each kept map (stats.stale, for tools/perf). Never in the collision bake
  // or in shot mode (render.js draws the map every frame there)
  let shadowLazy = null;
  if (param('frshlazy') === '1' && param('bake') !== '1' && !G.params?.shot && G.render?.sun && G.camera && G.scene) {
    let movers = [], moversN = -1;
    const moversNow = () => {
      if (hot.list.length !== moversN) {
        moversN = hot.list.length;
        movers = hot.list.filter((l) => NEVER.has(l.name)).map((l) => {
          const hb = l.base || 0, ht = Math.max(1, l.top - hb);
          return { group: l.group, sphere: new Sphere(new Vector3(l.centre.x, hb + ht / 2, l.centre.z), Math.hypot(l.radius, ht / 2)) };
        });
      }
      return movers;
    };
    shadowLazy = installLazyShadow({
      scene: G.scene, root, sun: G.render.sun, camera: G.camera, epoch: () => hot.shadowEpoch || 0, movers: moversNow,
      maxAge: +param('frshage') || MAX_AGE, verify: param('frshcheck') === '1',
    });
  }
  // enterable interiors: the box containing the camera (else the nearest) goes first for render.js / rain masks.
  // Many interiors (20+ modules, each with several boxes): the 4 nearest are picked without sorting or allocating, and
  // the list is refreshed when a deferred module brings its own boxes
  let interiors = hot.list.flatMap((l) => l.interiorBoxes || []), intN = hot.list.length;
  const camP = new Vector3(), pickD = [Infinity, Infinity, Infinity, Infinity], pickB = [null, null, null, null];
  const pickInterior = () => {
    if (hot.list.length !== intN) { intN = hot.list.length; interiors = hot.list.flatMap((l) => l.interiorBoxes || []); }
    if (!interiors.length || !G.camera) return;
    // the camera as last rendered (shot / fly overrides move G.camera after level.update), like the hotspot culling
    if (camSeen.frame > 0) camP.copy(camSeen.position); else G.camera.getWorldPosition(camP);
    const inside = (q) => camP.x > q.min.x && camP.x < q.max.x && camP.z > q.min.z && camP.z < q.max.z && camP.y > q.min.y - 0.5 && camP.y < q.max.y;
    const d2 = (q) => (inside(q) ? -1 : Math.max(q.min.x - camP.x, 0, camP.x - q.max.x) ** 2 + Math.max(q.min.z - camP.z, 0, camP.z - q.max.z) ** 2);
    pickD.fill(Infinity); pickB.fill(null);
    for (const q of interiors) {
      const d = d2(q);
      if (d >= pickD[3]) continue;
      let i = 3; while (i > 0 && pickD[i - 1] > d) { pickD[i] = pickD[i - 1]; pickB[i] = pickB[i - 1]; i--; }
      pickD[i] = d; pickB[i] = q;
    }
    const ib = level.interiorBoxes;
    ib.length = 0;
    for (let i = 0; i < 4; i++) if (pickB[i]) ib.push(pickB[i]);
    // render.js' interior haze (4 slots): the module's yawed hazeBoxes (hotspots.js), then the camera's box and its module's
    // nearest boxes that those do not cover; so a hall cut into several boxes hazes as a whole, without seams at the box edges
    const hz = level.hazeBoxes; // (null: render.js' single-box fallback, interiorBoxes[0]; A/B shots)
    if (hz) hz.length = 0;
    if (hz && pickB[0]) {
      const k0 = pickB[0].key, own = pickB[0].haze;
      if (own) for (const o of own) if (hz.length < 4) hz.push(o);
      for (let i = 0; i < 4 && hz.length < 4; i++) { const q = pickB[i]; if (q && q.key === k0 && !q.covered) hz.push(q); }
    }
    // interior env probe (render.js): re-captured, amortised over ~7 frames, when the camera is inside a box of another
    // module than the last capture (render.js interiorProbe.key/at: the load-time capture counts), or of the same module but
    // 20 m or more from it (big buildings); at most every 1.5 s, and never while one is running
    const R = G.render, b0 = pickB[0];
    if (b0 && pickD[0] < 0 && R && R.recaptureInteriorProbe && R.interiorEnv && R.interiorProbe && !R.interiorProbe.busy && performance.now() - probeT > 1500) {
      const P = R.interiorProbe, cx = (b0.min.x + b0.max.x) / 2, cz = (b0.min.z + b0.max.z) / 2;
      if (b0.key !== P.key || !P.at || Math.hypot(cx - P.at[0], cz - P.at[1]) >= 20) {
        probeT = performance.now();
        // a lazy interior still being built would be captured empty (and never again): retry in 0.5 s instead
        const m = hot.list.find((l) => l.name === b0.key), it = m && m.interior;
        if (it && (it.state === 'pending' || it.state === 'building')) probeT -= 1000;
        else R.recaptureInteriorProbe(b0);
      }
    }
  };
  let probeT = 0;
  const probeOnce = typeof location !== 'undefined' && /[?&]probe=once\b/.test(location.search); // A/B: the load-time capture only
  if (probeOnce) probeT = Infinity;
  const level = {
    root, campus: data, terrain, hifi: { hot, nav, arena, viewpoints: vp, street, roads, far: farL, massing: massRoot, ms, warm, probes, terrain, collisionFixes: cfix, night: { lamps: lampStats, glass: ngStats }, shadowLazy },
    playerStart: { pos: new Vector3(start.x, terrain.heightAt(start.x, start.z), start.z), yaw: start.yaw },
    spawns: zone.spawns, objectives: [], extraction: null, enemySpawns, zones: [], interiorBoxes: interiors.slice(0, 4), hazeBoxes: [],
    cinematicPath: TOUR, coverPoints: [], skylights: [], shedLights: [], placed: [], explosives: [],
    stats: { ...stats, buildings: data.footprints.length, props: trees.length, hotspots: hot.names.length, failed: hot.failed.length, farTris: farL ? farL.tris : 0, street: street ? street.tris : 0 },
    groundSurfaceAt: () => 'concrete',
    botSpawn: arena ? (p) => arena.botSpawn(p) : null,
    playerRespawn: arena ? (team, bots) => arena.playerRespawn(bots) : null,
    botLeash: arena ? arena.botLeash : Infinity,
    update() {
      follow();
      pickInterior();
      if (++spF % 60 === 0) { const pp = (G.player && G.player.pos) || camSeen.position; nearSpawns(pp.x, pp.z); }
      if (roads) roads.update(camSeen); // streamed road tiles (not in G.campusTick: other modules reset that list)
      if (ground.update) ground.update(camSeen);
      atmo();
      if (G.campusTick) { const tt = performance.now() / 1000; for (const f of G.campusTick) f(tt); }
    },
  };
  ms.total = Math.round(performance.now() - T0);
  console.log('[hifi] built', JSON.stringify({ walk, ms, hotspots: hot.names, failed: hot.failed, replaced: hot.replaced.size, massing: { ...level.stats }, street: street && street.counts, arena: arena && arena.current.id, start }));
  if (typeof window !== 'undefined') window.__hifi = level.hifi;
  return level;
}
