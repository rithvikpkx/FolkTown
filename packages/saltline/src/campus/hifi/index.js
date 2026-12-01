// High-fidelity campus level ('hifi-campus' zone: ~1.8 x 1.25 km, West Lafayette campus from 3rd & West to the Union,
// Slayter Hill and the Boilermaker statue), for the shooter (default `/`) and ?walk=1 alike.
// Layers, back to front:
//   ground (ground.js mask: paths, roads, plazas, parking at 4096 px) + grass + trees (OSM positions)
//   massing: every OSM building not replaced by a hotspot -> facades.js near geometry (lazy per 64 m chunk, inside FAR m)
//            + hifi/farlayer.js far shells (one tinted box per building, merged per 256 m) + hip roofs + LiDAR roofs
//   built-ins: the old code models (landmarks.js Bell Tower + Engineering Fountain, walc.js WALC, env/plaza.js) are used
//            only while no hotspot module with that id exists (hotspots/belltower.js, engineering-fountain.js, walc.js)
//   hotspots: hifi/hotspots.js (every src/campus/hotspots/*.js module, auto-discovered; a failing one keeps its massing)
//   street: hifi/street.js (OSM furniture, road/crosswalk/pitch markings, water)
// Gameplay: physics prisms for massing + hotspot solids + trees; nav grid from the same; hifi/arena.js picks where bots fight;
// hifi/viewpoints.js gives fast travel (T menu, [ ] cycle, ?at=<id>).
// URL: ?massing=0 (hide massing), ?far=<m> (near/far facade distance), ?hide=<m> (hotspot proxy distance), ?hot=, ?stubs=1,
//      ?arena=<id>|free, ?at=<id>, ?prewarm=0 (skip the texture/shader prewarm, hifi/prewarm.js).
import { Group, TextureLoader, SRGBColorSpace, Vector3 } from 'three';
import { Kn } from '../../game/common.js';
import { buildGround } from '../ground.js';
import { buildGrass, buildTrees, vegMode } from '../vegetation.js';
import { buildNav } from '../../modes/nav.js';
import { buildFacades, loadFacadePhotos } from '../facades.js';
import { loadCampus, addCollision, makeSunFollow } from '../index.js';
import { massingOpts, addHips } from '../region.js';
import { addRoofs } from '../env/roofs.js';
import { build as buildLandmarks } from '../landmarks.js';
import { BELLTOWER_HALF } from '../belltower.js';
import { buildFarLayer } from './farlayer.js';
import { loadAllHotspots, installHotspots, navFootprints, hotspotCovers, bbox2 } from './hotspots.js';
import { buildStreet } from './street.js';
import { installViewpoints } from './viewpoints.js';
import { createArenas } from './arena.js';
import { installPrewarm } from './prewarm.js';

const BASE = import.meta.env.BASE_URL + 'campus/';
const param = (k) => new URLSearchParams(location.search).get(k);
const flat = (poly) => poly.flatMap((p) => p);
const navFp = (poly, id = 'extra') => { const [minX, minZ, maxX, maxZ] = bbox2(poly); return { id, poly: flat(poly), base: 0, top: 3, minX, minZ, maxX, maxZ }; };
const circle = (x, z, r, n = 16) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.2832) * r, z + Math.sin((i / n) * 6.2832) * r]);
const withBB = (poly) => { poly.bb = bbox2(poly); return poly; };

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

export async function buildHifi(G, zone, { walk = false } = {}) {
  const T0 = performance.now(), ms = {};
  const lap = (k, t) => (ms[k] = Math.round(performance.now() - t));
  zone.maskPx = zone.maskPx || 4096; // one zone object for ground + grass (getMask is cached per object)
  const b = zone.bounds, L = zone.landmarks || {};
  const root = new Group(); root.name = 'level';
  G.scene.add(root);

  // physics world: flat ground, zone-sized bounds (as buildCampus)
  Object.assign(Kn, { groundY: 0, seaY: -300, quayX: 1e9 });
  Kn.min.set(b.minX, 0, b.minZ); Kn.max.set(b.maxX, 120, b.maxZ);
  G.physics.bounds.min.copy(Kn.min); G.physics.bounds.max.copy(Kn.max);
  G.physics.resetGrid();

  vegMode.walk = walk;
  if (walk) G.bellShaftTexture = await new Promise((r) => new TextureLoader().load(BASE + 'walk/tex/bell-shaft.jpg', (t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; r(t); }, undefined, () => r(null)));

  // hotspots (parallel lazy chunks)
  let t = performance.now();
  const hot = await loadAllHotspots(G, zone);
  lap('hotspots', t);
  const has = (n) => hot.list.some((l) => l.name === n || l.id === n);
  const old = { tower: !has('belltower') && !!L.bellTower, fountain: !has('engineering-fountain') && !!L.fountain, walc: !has('walc'), plaza: !has('walc') && !has('belltower') };
  const WALC_ID = (L.walc && L.walc.id) || 'way/508846031';
  const covers = hotspotCovers(hot);

  // old built-ins first (WALC failure falls back to massing)
  let walcMod = null, plaza = null;
  if (old.walc) {
    try { walcMod = await import('../walc.js'); root.add(await walcMod.buildWalc(G)); } catch (e) { console.warn('[hifi] old WALC failed, massing', e); walcMod = null; }
  }
  if (old.plaza && walcMod) {
    try { const P = await import('../env/plaza.js'); plaza = { mod: P, group: P.buildPlaza(G, zone) }; root.add(plaza.group); } catch (e) { console.warn('[hifi] plaza failed', e); plaza = null; }
  }
  const skip = [...hot.replaced, ...(walcMod || has('walc') ? [WALC_ID] : [])];
  const skipSet = new Set(skip);

  // ground, grass, trees
  t = performance.now();
  root.add(buildGround(zone, G.mats, { dir: 'walk/', aniso: walk ? 16 : 8, paveName: 'concrete', paveTile: 2.4 }));
  const trees = zone.props.filter((p) => !covers(p.x, p.z) && !(plaza && plaza.mod.inPlaza(p.x, p.z, 1))).concat(plaza ? plaza.mod.plazaTrees() : []);
  const grass = buildGrass(zone, walk ? { step: 0.17, far: 14 } : undefined), treeG = buildTrees({ ...zone, props: trees });
  root.add(grass, treeG);
  (G.campusTick = G.campusTick || []).push((tt) => { grass.update(G.camera, tt); treeG.update(G.camera); });
  lap('ground', t);

  // massing
  t = performance.now();
  const massing = param('massing') !== '0';
  const FAR = +param('far') || (walk ? 140 : 110);
  const mz = { ...zone, colliders: zone.colliders.filter((c) => !skipSet.has(c.id)) };
  const data = loadCampus(mz); // skips the Bell Tower footprint (zone.landmarks.bellTower) — drawn by landmarks.js or the hotspot
  const massRoot = new Group(); massRoot.name = 'hifi_massing'; massRoot.visible = massing;
  root.add(massRoot);
  let stats = { chunks: 0, tris: 0 }, farL = null;
  if (massing) {
    const photos = walk && param('facades') !== '0' ? await loadFacadePhotos(BASE + 'facades/').catch(() => ({})) : undefined;
    stats = buildFacades(G, data, massRoot, { ...massingOpts(zone, skip, FAR), lazy: true, noFar: true, photos });
    farL = buildFarLayer(stats.lod, FAR); massRoot.add(farL);
    const hipIds = zone.colliders.filter((c) => c.hip).map((c) => c.id);
    stats.hipTris = addHips(zone, massRoot, skip);
    try { addRoofs(zone, massRoot, [...skip, ...hipIds]); } catch (e) { console.warn('[hifi] roofs', e); }
  }
  lap('massing', t);

  // collision: massing prisms + trees; old landmarks; hotspot solids
  addCollision(G.physics, { footprints: massing ? data.footprints : [], trees });
  buildLandmarks(G, { landmarks: { bellTower: old.tower ? L.bellTower : undefined, fountain: old.fountain ? L.fountain : undefined } }, root);
  if (walcMod) for (const s of walcMod.WALC_SOLIDS) G.physics.addPrism(flat(s), 0, 12, { surface: 'concrete', noNav: true });
  if (plaza) for (const s of plaza.group.solids) G.physics.addPrism(flat(s), 0, 0.8, { surface: 'concrete', noNav: true });
  const HIDE = +param('hide') || 650;
  installHotspots(G, root, hot, { hide: HIDE });

  // nav: everything solid + water
  t = performance.now();
  const water = (zone.areas || []).filter((a) => a.kind === 'water' && a.poly?.length > 2).map((a) => a.poly);
  const towerSq = (h) => [[L.bellTower.x - h, L.bellTower.z - h], [L.bellTower.x + h, L.bellTower.z - h], [L.bellTower.x + h, L.bellTower.z + h], [L.bellTower.x - h, L.bellTower.z + h]];
  const extra = [...(walcMod ? walcMod.WALC_SOLIDS : []), ...(old.tower ? [towerSq(BELLTOWER_HALF)] : []), ...(plaza ? plaza.group.solids : []), ...(old.fountain ? [circle(L.fountain.x, L.fountain.z, 7.5)] : []), ...water];
  const nav = buildNav({ bounds: b, footprints: [...(massing ? data.footprints : []), ...navFootprints(hot), ...extra.map((p) => navFp(p))], trees });
  G.physics.nav = nav;
  lap('nav', t);
  const spawnPos = (p) => ({ pos: new Vector3(p.x, 0, p.z), type: 'ground' });
  const enemySpawns = [...zone.spawns.filter((s) => nav.isWalkable(s.x, s.z)).map(spawnPos), ...nav.lattice(40).map(spawnPos)];

  // street layer
  t = performance.now();
  let street = null;
  try { street = buildStreet(G, zone, (x, z) => covers(x, z) || (plaza && plaza.mod.inPlaza(x, z, 2)) || (walcMod && walcMod.walcFloor(x, z) !== undefined)); root.add(street); } catch (e) { console.error('[hifi] street failed', e); }
  lap('street', t);

  // walk-mode extras
  if (walk) {
    try { await import('../env/sky.js').then((m) => m.installSky(G)); } catch (e) { console.error('[hifi] sky failed', e); }
    G.walkSolids = [
      ...(massing ? mz.colliders.filter((c) => c.poly.length > 2 && !(L.bellTower && c.id === L.bellTower.id)).map((c) => c.poly) : []),
      ...hot.solids, ...extra,
    ].map(withBB);
    G.walkTrees = trees;
    // raised floors: hotspot floor(x, z) hooks (e.g. G1's walc.js terraces), then the old WALC / plaza floors
    const floors = [...hot.list.map((l) => l.floor).filter(Boolean), walcMod && walcMod.walcFloor, plaza && plaza.mod.plazaFloor].filter(Boolean);
    G.walkFloor = floors.length ? (x, z) => { for (const f of floors) { let y; try { y = f(x, z); } catch { y = undefined; } if (y !== undefined && y !== null) return y; } return 0; } : null;
    G.plazaExclude = plaza ? (x, z) => plaza.mod.inPlaza(x, z, 1.5) : null;
    G.walkRegion = { minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ };
  }

  // arenas (shooter) + viewpoints
  const arena = walk ? null : createArenas(G, nav);
  const vp = installViewpoints(G, hot, nav, { walk, onTravel: (x, z) => arena && arena.moveTo(x, z) });
  const s0 = zone.spawns[0] || { x: 8, z: 0, yaw: -Math.PI / 2 };
  const start = vp.start ? { x: vp.start.x, z: vp.start.z, yaw: vp.start.yaw } : { x: s0.x, z: s0.z, yaw: s0.yaw || 0 };
  if (vp.start && arena) arena.moveTo(start.x, start.z);
  G.walkStart = start;

  // prewarm: upload textures + compile materials of the whole level (hidden LODs and culled hotspots too) behind the loading screen
  const warm = param('prewarm') === '0' ? null : installPrewarm(G, root);
  const follow = makeSunFollow(G, 21);
  const level = {
    root, campus: data, hifi: { hot, old, nav, arena, viewpoints: vp, street, far: farL, massing: massRoot, ms, warm },
    playerStart: { pos: new Vector3(start.x, 0, start.z), yaw: start.yaw },
    spawns: zone.spawns, objectives: [], extraction: null, enemySpawns, zones: [], interiorBoxes: [],
    cinematicPath: TOUR, coverPoints: [], skylights: [], shedLights: [], placed: [], explosives: [],
    stats: { ...stats, buildings: data.footprints.length, props: trees.length, hotspots: hot.names.length, failed: hot.failed.length, farTris: farL ? farL.tris : 0, street: street ? street.tris : 0 },
    groundSurfaceAt: () => 'concrete',
    botSpawn: arena ? (p) => arena.botSpawn(p) : null,
    playerRespawn: arena ? (team, bots) => arena.playerRespawn(bots) : null,
    botLeash: arena ? arena.botLeash : Infinity,
    update() {
      follow();
      if (G.campusTick) { const tt = performance.now() / 1000; for (const f of G.campusTick) f(tt); }
    },
  };
  ms.total = Math.round(performance.now() - T0);
  console.log('[hifi] built', JSON.stringify({ walk, ms, hotspots: hot.names, failed: hot.failed, replaced: hot.replaced.size, old, massing: { ...level.stats }, street: street && street.counts, arena: arena && arena.current.id, start }));
  if (typeof window !== 'undefined') window.__hifi = level.hifi;
  return level;
}
