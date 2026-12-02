// Jules Janick Horticulture Garden (team context): the half-acre teaching and display garden on the south and east sides of
// the Horticulture Building. Layout from OSM (garden way/547145358, footways, E.C. Stevenson Pavilion way/942297382);
// plantings after the garden's own description (purdue.edu/hla/sites/hortgarden): annual display beds along the walks, perennial
// borders, a rock garden with dwarf conifers, a prairie garden, a shade garden of hostas and ferns under the old American beech,
// the open timber pavilion with built-in seats, benches and the limestone entry sign on the Marsteller St side.
// Deferred (lod) and terrain-aware; plants instanced per kind, structures merged per material.
import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { Buf, fillPoly, ribbon, inPoly, distPath, tex } from './lib/common.js';
import { buildWalkTrees } from '../env/trees.js';
import { GEO, Kit, bench, drape, faceYaw, groundOf, hash2, hipRoof, instanced, mat, monumentSign, plantMat, scatter, yawTo } from './lib/ctx-kit.js';

const ID = 'horticulture-garden';
const GARDEN = [[16, 673], [17, 617], [1, 617], [1, 629], [-15, 629], [-16, 644], [-19, 647], [-38, 647], [-42, 649], [-58, 651], [-58, 660], [-47, 661], [-41, 661], [-41, 653], [-30, 653], [-30, 665], [-27, 665], [-9, 665], [-9, 679], [-25, 679], [-25, 682], [-5, 682], [-5, 685], [8, 685], [8, 680], [12, 675]];
const PAV = { x: -1, z: 662, w: 6, d: 8 }; // E.C. Stevenson Pavilion (OSM footprint x -4..2, z 658..666), long axis north-south
// garden walks (OSM footways, 2 m) plus the mown prairie path and the corridor walk
const PATHS = [
  [[18, 616], [9, 616], [4, 616], [1, 615]],
  [[9, 616], [9, 632], [9, 636], [8, 638], [8, 640], [6, 643], [6, 645], [4, 647], [3, 649], [-1, 654], [-5, 656], [-9, 657], [-12, 658], [-27, 658]],
  [[-1, 654], [3, 656], [5, 658], [6, 660], [7, 662], [9, 665], [10, 667], [11, 668], [13, 669], [17, 669]],
  [[-26, 643], [-27, 658], [-27, 664]],
  [[-21, 637], [-12, 637], [-9, 638], [-6, 639], [-5, 640], [-4, 641], [-2, 644], [-1, 646], [-1, 650], [-1, 654], [-1, 658]],
  [[-5, 640], [-3, 638], [-1, 637], [1, 637], [4, 637], [8, 638]],
  [[6, 645], [7, 647], [9, 649], [9, 651], [9, 653], [9, 656], [8, 658], [6, 660]],
  [[-27, 658], [-33, 651], [-42, 655], [-55, 656]],
];
const MOWN = [[11, 668.5], [7, 673], [2, 677], [-4, 681.5]]; // grass path through the prairie
const BENCHES = [[-16, 655.6, -16, 658], [-21, 660.6, -21, 658], [12.2, 643.6, 8, 641], [-37.5, 649.8, -36, 653], [4.5, 673.5, 8, 670]];
const TREES = [
  [9.5, 626, 'linden', 1.0], // the 70-year American beech (linden slot re-shaped below)
  [-51, 655.5, 'pear', 0.75], [-35.5, 650.2, 'pear', 0.65], [-13.5, 662.5, 'mapleA', 0.42], [14, 638, 'pear', 0.7],
  [14.2, 651, 'spruce', 0.32], [13.6, 659.5, 'spruce', 0.28], [-6.5, 676, 'pear', 0.6], [3, 627.5, 'maple', 0.45],
];
export const lod = { defer: true, centre: [-18, 652], radius: 55, buildAt: 650, hide: 400, replaces: ['way/942297382'], clear: [GARDEN] };

const C = (h) => new Color(h);
const ANNUAL = ['#c8202a', '#f08a1c', '#f2c81e', '#e8508a', '#7a3aa8', '#f4f1e6', '#c0306f', '#6a1f2e', '#a8c83a', '#b8bcb0', '#e86a3a', '#9a4fc0'];
const PEREN = ['#7f3f8f', '#e0b422', '#d0789a', '#f2efe2', '#5a6fc0', '#c25a2a'];

function section(x, z) {
  if (z >= 666 && !(x > PAV.x - 4 && x < PAV.x + 4 && z < PAV.z + 5.5)) return 'prairie';
  if (x > 1 && z < 635) return 'shade';
  if (x > 9.6 && z >= 644 && z < 665) return 'rock';
  if (x > -9) return 'annual';
  return 'peren';
}

export async function build(G = {}) {
  const H = groundOf(G);
  const group = new Group(); group.name = ID;
  const dPath = (x, z) => { let m = 1e9; for (const p of PATHS) m = Math.min(m, distPath(x, z, p)); return m; };
  const dMown = (x, z) => distPath(x, z, MOWN);
  const inPav = (x, z, m = 0) => Math.abs(x - PAV.x) < PAV.w / 2 + m && Math.abs(z - PAV.z) < PAV.d / 2 + m;
  const nearBench = (x, z) => BENCHES.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 1.5);
  // distance to the garden edge (border beds against the walls)
  const dEdge = (x, z) => distPath(x, z, [...GARDEN, GARDEN[0]]);
  const isBed = (x, z) => {
    if (!inPoly(x, z, GARDEN) || inPav(x, z, 0.6) || nearBench(x, z)) return false;
    const d = dPath(x, z); if (d < 1.15) return false;
    const s = section(x, z);
    if (s === 'prairie') return dMown(x, z) > 0.9;
    if (s === 'shade' || s === 'rock') return true;
    if (s === 'annual') return d < 3.1 || dEdge(x, z) < 1.8;
    return d < 2.7 || dEdge(x, z) < 2.4;
  };

  // ---------------------------------------------------------------- ground: lawn, beds, walks
  const grassT = tex('grass-albedo.jpg'), paverT = tex('pavers-albedo.jpg');
  const lawnM = new MeshStandardMaterial({ map: grassT, color: C('#9fbf6a'), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const bedM = new MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const walkM = new MeshStandardMaterial({ map: paverT, color: C('#c9a18a'), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const lawn = new Buf(lawnM); fillPoly(lawn, GARDEN, 0.03, 0.25);
  const mown = new Buf(lawnM); ribbon(mown, MOWN, 1.5, 0.05, 0.25);
  const walk = new Buf(walkM);
  for (const p of PATHS) {
    ribbon(walk, p, 2.0, 0.07, 0.5);
    for (const [x, z] of p) { const n = 10, r = 1.0; for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2; walk.tri([x, 0.07, z], [x + Math.cos(a1) * r, 0.07, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, 0.07, z + Math.sin(a0) * r], [x * 0.5, z * 0.5], [(x + Math.cos(a1)) * 0.5, (z + Math.sin(a1)) * 0.5], [(x + Math.cos(a0)) * 0.5, (z + Math.sin(a0)) * 0.5]); } }
  }
  for (const [bx, bz, tx, tz] of BENCHES) { // paved bench pads
    const yw = faceYaw(bx, bz, tx, tz), c = Math.cos(yw), s = Math.sin(yw), P = (lx, lz) => [bx + lx * c + lz * s, 0.07, bz - lx * s + lz * c];
    const a = P(-1.2, -0.7), b = P(1.2, -0.7), cc = P(1.2, 0.9), d = P(-1.2, 0.9);
    walk.tri(a, cc, b, [a[0] / 2, a[2] / 2], [cc[0] / 2, cc[2] / 2], [b[0] / 2, b[2] / 2]); walk.tri(a, d, cc, [a[0] / 2, a[2] / 2], [d[0] / 2, d[2] / 2], [cc[0] / 2, cc[2] / 2]);
  }
  // bed cells: mulch (dark shredded bark), gravel scree in the rock garden, straw-tan duff in the prairie
  const beds = new Buf(bedM, true), CELL = 0.6;
  const MULCH = { annual: [0.16, 0.1, 0.07], peren: [0.17, 0.11, 0.075], shade: [0.13, 0.09, 0.06], rock: [0.42, 0.4, 0.36], prairie: [0.3, 0.27, 0.17] };
  for (let z = 616; z < 686; z += CELL) for (let x = -59; x < 18; x += CELL) {
    const cx = x + CELL / 2, cz = z + CELL / 2; if (!isBed(cx, cz)) continue;
    const m = MULCH[section(cx, cz)], k = 0.85 + 0.3 * hash2(cx, cz), col = [m[0] * k, m[1] * k, m[2] * k];
    const y = 0.05, a = [x, y, z], b = [x + CELL, y, z], c2 = [x + CELL, y, z + CELL], d = [x, y, z + CELL];
    beds.tri(a, d, c2, [0, 0], [0, 1], [1, 1], col); beds.tri(a, c2, b, [0, 0], [1, 1], [1, 0], col);
  }
  for (const b of [lawn, mown, walk, beds]) { const m = b.mesh(); drape(m.geometry, H); m.castShadow = false; group.add(m); }

  // ---------------------------------------------------------------- plants (instanced per kind)
  const I = { mound: [], blob: [], tuft: [], head: [], cone: [], rock: [] };
  const put = (k, x, z, sx, sy, c, yawSeed = 0, dy = 0) => I[k].push({ x, y: H(x, z) + dy, z, sx, sy, sz: sx * (0.85 + 0.3 * hash2(z, x)), yaw: hash2(x + yawSeed, z) * 6.28, c });
  const BB = [-59, 616, 18, 686];
  // annual display beds: blocks of one cultivar (2.4 m cells), dense low mounds; foliage shows between the flowers
  for (const [x, z] of scatter(BB, 0.42, (x, z) => isBed(x, z) && section(x, z) === 'annual', 11)) {
    const blk = Math.floor(hash2(Math.floor(x / 2.4), Math.floor(z / 2.4)) * ANNUAL.length), h = hash2(x * 7, z * 3);
    const c = h < 0.3 ? C(h < 0.15 ? '#4a7a30' : '#5d8a3a') : C(ANNUAL[blk]).lerp(C('#4a7a30'), 0.12 + 0.18 * hash2(z, x));
    put('blob', x, z, 0.2 + 0.08 * hash2(x, z), 0.2 + 0.12 * hash2(z, x), c);
  }
  // perennial borders: green foliage clumps (several greens), a share in flower carrying small heads, some spires
  for (const [x, z] of scatter(BB, 0.8, (x, z) => isBed(x, z) && section(x, z) === 'peren', 23)) {
    const h = hash2(x * 3, z), fl = h < 0.5, w = 0.3 + 0.18 * hash2(x, z), ht = 0.32 + 0.3 * hash2(z, x);
    put('mound', x, z, w, ht, C(['#4f7a34', '#3d6a2c', '#6a8a42', '#557f48', '#7d9a4a'][Math.floor(hash2(z * 3, x) * 5)]));
    if (fl) {
      const col = C(PEREN[Math.floor(hash2(Math.floor(x / 3), Math.floor(z / 3)) * PEREN.length)]);
      for (let i = 0; i < 5; i++) { const a = hash2(x + i, z) * 6.28, r = w * 0.55 * hash2(z + i, x); put('head', x + Math.cos(a) * r, z + Math.sin(a) * r, 0.055, 0.045, col, 0, ht * (0.72 + 0.12 * hash2(i, x))); }
    }
    if (hash2(z, x * 2) < 0.2) put('tuft', x + 0.2, z - 0.2, 0.4, 0.7 + 0.4 * hash2(x, z), C('#8a9a58'), 5);
  }
  // shade garden: hostas (blue-green, gold, variegated) and ferns
  for (const [x, z] of scatter(BB, 0.8, (x, z) => isBed(x, z) && section(x, z) === 'shade', 37)) {
    const h = hash2(x, z * 2);
    if (h < 0.35) put('tuft', x, z, 0.45, 0.55, C('#4f7f36'), 3); // fern
    else put('mound', x, z, 0.32 + 0.18 * hash2(z, x), 0.28 + 0.12 * h, C(h < 0.6 ? '#6f8f6a' : h < 0.8 ? '#a8b850' : '#8fae66'));
  }
  // rock garden: limestone boulders, low mats, dwarf conifers, small grasses
  for (const [x, z] of scatter(BB, 1.6, (x, z) => isBed(x, z) && section(x, z) === 'rock', 41)) put('rock', x, z, 0.35 + 0.45 * hash2(x, z), 0.45 + 0.5 * hash2(z, x), C('#8c8474').multiplyScalar(0.8 + 0.25 * hash2(x, z)), 0, -0.08);
  for (const [x, z] of scatter(BB, 0.7, (x, z) => isBed(x, z) && section(x, z) === 'rock', 43)) {
    const h = hash2(x * 2, z);
    if (h < 0.18) put('cone', x, z, 0.3 + 0.15 * h, 0.6 + 1.2 * hash2(z, x), C(h < 0.09 ? '#4a6a5a' : '#6a8a6a'));
    else if (h < 0.55) put('blob', x, z, 0.3, 0.14, C(['#c8a03a', '#d07090', '#8a9a5a', '#a0a8a0'][Math.floor(hash2(z, x) * 4)]));
    else if (h < 0.7) put('tuft', x, z, 0.3, 0.45, C('#9aa86a'), 9);
  }
  // prairie garden: big bluestem / switchgrass tufts with coneflower, black-eyed Susan and blazing star heads
  for (const [x, z] of scatter(BB, 0.55, (x, z) => isBed(x, z) && section(x, z) === 'prairie', 53)) {
    const h = hash2(x, z * 3), ht = 0.6 + 0.6 * hash2(z, x);
    put('tuft', x, z, 0.4 + 0.2 * h, ht, C(h < 0.5 ? '#8a9a5a' : h < 0.8 ? '#a09a62' : '#6f8a4a'), 7);
    if (hash2(x * 5, z) < 0.42) { const f = hash2(z * 7, x); put('head', x + 0.1, z, 0.07, 0.05, C(f < 0.4 ? '#b04f8f' : f < 0.75 ? '#e8b020' : '#8a50b0'), 0, ht * 0.85); }
  }
  // boxwood mounds framing the pavilion and the sign
  for (const [x, z] of [[PAV.x - 3.9, PAV.z - 4.8], [PAV.x + 3.9, PAV.z - 4.8], [PAV.x - 4.3, PAV.z + 2], [PAV.x + 4.3, PAV.z + 2], [15.5, 619.5], [15.5, 626]]) put('mound', x, z, 0.6, 0.75, C('#2f5326'));
  const pm = plantMat(), tm = plantMat({ roughness: 0.9 });
  const geos = { mound: GEO.mound(), blob: GEO.blob(), tuft: GEO.tuft(12, 0.28, 0.55), head: GEO.head(), cone: GEO.cone(), rock: GEO.rock() };
  let plantTris = 0, plants = 0;
  for (const [k, items] of Object.entries(I)) {
    if (!items.length) continue;
    const m = instanced(geos[k], k === 'tuft' ? tm : pm, items, { shadow: k === 'mound' || k === 'cone' || k === 'rock' });
    m.name = 'hort_' + k; group.add(m);
    plantTris += (geos[k].attributes.position.count / 3) * items.length; plants += items.length;
  }
  await new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(r) : r()));

  // ---------------------------------------------------------------- pavilion, benches, sign
  const K = new Kit({
    timber: mat('#e8e2d2', { roughness: 0.7 }), roof: mat('#5a4636', { roughness: 0.92, side: 2 }), slab: mat('#b9b3a6', { roughness: 0.95 }),
    wood: mat('#8a6440', { roughness: 0.8 }), iron: mat('#26282a', { roughness: 0.5, metalness: 0.6 }), stone: mat('#d6ccb4', { roughness: 0.9 }),
  });
  const py = H(PAV.x, PAV.z), PH = 2.9, yaw = Math.PI / 2; // local x along the long (north-south) axis
  K.box('slab', PAV.d + 0.6, 0.18, PAV.w + 0.6, 0, -0.06, 0, PAV.x, py, PAV.z, yaw);
  for (const lx of [-PAV.d / 2 + 0.3, 0, PAV.d / 2 - 0.3]) for (const lz of [-PAV.w / 2 + 0.3, PAV.w / 2 - 0.3]) {
    K.box('timber', 0.26, PH, 0.26, lx, 0.12, lz, PAV.x, py, PAV.z, yaw);
    K.box('timber', 0.42, 0.25, 0.42, lx, 0.12, lz, PAV.x, py, PAV.z, yaw); // post base
  }
  for (const lz of [-PAV.w / 2 + 0.3, PAV.w / 2 - 0.3]) K.box('timber', PAV.d - 0.2, 0.36, 0.22, 0, PH - 0.24, lz, PAV.x, py, PAV.z, yaw);
  for (const lx of [-PAV.d / 2 + 0.3, PAV.d / 2 - 0.3]) K.box('timber', 0.22, 0.36, PAV.w - 0.2, lx, PH - 0.24, 0, PAV.x, py, PAV.z, yaw);
  for (let i = 0; i < 7; i++) K.box('timber', 0.1, 0.2, PAV.w + 0.4, -PAV.d / 2 + 0.6 + i * ((PAV.d - 1.2) / 6), PH + 0.1, 0, PAV.x, py, PAV.z, yaw); // rafters ties
  K.add('roof', hipRoof(PAV.d, PAV.w, 0, 2.1, 0.75), PAV.x, py + PH + 0.28, PAV.z, yaw);
  K.box('timber', PAV.d + 1.5, 0.22, 0.05, 0, PH + 0.08, PAV.w / 2 + 0.75, PAV.x, py, PAV.z, yaw); // fascia
  K.box('timber', PAV.d + 1.5, 0.22, 0.05, 0, PH + 0.08, -PAV.w / 2 - 0.75, PAV.x, py, PAV.z, yaw);
  K.box('timber', 0.05, 0.22, PAV.w + 1.5, PAV.d / 2 + 0.75, PH + 0.08, 0, PAV.x, py, PAV.z, yaw);
  K.box('timber', 0.05, 0.22, PAV.w + 1.5, -PAV.d / 2 - 0.75, PH + 0.08, 0, PAV.x, py, PAV.z, yaw);
  for (const s of [-1, 1]) { K.box('wood', PAV.d - 1.4, 0.06, 0.45, 0.4, 0.45, s * (PAV.w / 2 - 0.65), PAV.x, py, PAV.z, yaw); K.box('wood', PAV.d - 1.4, 0.4, 0.06, 0.4, 0.06, s * (PAV.w / 2 - 0.5), PAV.x, py, PAV.z, yaw); }
  for (const [bx, bz, tx, tz] of BENCHES) bench(K, bx, H(bx, bz) + 0.07, bz, faceYaw(bx, bz, tx, tz));
  const sx = 14.6, sz = 622.5;
  monumentSign(group, K, sx, H(sx, sz), sz, Math.PI / 2, [['PURDUE UNIVERSITY', 30], ['Jules Janick', 64, true], ['Horticulture Garden', 54, true], ['Department of Horticulture and Landscape Architecture', 22]]);
  const structTris = K.meshes(group);

  // ---------------------------------------------------------------- trees (shared walk-tree system; the beech re-shapes the linden slot)
  const trees = buildWalkTrees({
    trees: TREES.map(([x, z, sp, scale]) => ({ x, z, y: H(x, z), sp, scale })),
    species: { linden: { trunkH: 2.6, trunkR: 0.55, forks: 6, crown: [7.6, 5.4, 7.6], cy: 8.2, clusters: 64, cr: 2.1, bark: '#8e8a80', pal: { late: ['#2f5424', '#3a6128', '#2a4a20'], summer: ['#2f5424', '#3a6128'], autumn: ['#b0782a', '#c08a38'], spring: ['#7fa040'], winter: ['#8a6a48'] } } },
  });
  group.add(trees);
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.position.set(lod.centre[0], H(lod.centre[0], lod.centre[1]), lod.centre[1]);
  pump.onBeforeRender = (r, sc, camera) => { if (camera.isPerspectiveCamera) trees.update?.(camera); };
  group.add(pump);

  const stats = { tris: Math.round(plantTris + structTris), plants, trees: TREES.length };
  group.userData.stats = stats;
  const vx = 13, vz = 670.6;
  return {
    id: ID, group, solids: [], terrainAware: true, replaces: lod.replaces, clear: [GARDEN], stats,
    view: { x: vx, z: vz, yaw: yawTo(vx, vz, -8, 653), label: 'Jules Janick Horticulture Garden', category: 'Landmarks' },
    update() {},
  };
}
