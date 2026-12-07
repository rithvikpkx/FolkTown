// Purdue University Airport (KLAF) parked aircraft (team alt/airport): the Purdue fleet of Piper Archer TX trainers
// (white, Purdue gold / black cheat line, N-numbers), Piper Seminole twins and a Cirrus SR20 tied down on the fleet ramp
// west of the hangars and on the Hangar 4 apron, plus visitors on the FBO and terminal aprons.
// Models: FlightGear fgdata AI/Aircraft (GPL-2.0), converted from AC3D to GLB by tools/alt-airport/ac2glb.py and repainted
// in Purdue livery (tools/alt-airport/paint-livery.py); see reference/alt/airport-models.md and docs/alt/airport.md Assets.
// Convention of every GLB: metres, y up, nose toward -x, wings along z. Each model is loaded once and drawn as one
// InstancedMesh per primitive, so the whole fleet costs a handful of draw calls.
// Tie-down rows read off the IGIO 2023 ortho (rows of parked singles at z ~ 1228 / 1252 / 1277 / 1297) and the photos
// reference/alt/airport-field/apron-fleet-lineup.jpg, apron-taxi-line-archers.jpg, reference/alt/airport-hangars/*.
import { Box3, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { BASE, rng } from './lib/common.js';
import { pump, terrainOf } from './lib/alt-airport-kit.js';

const ID = 'airport-aircraft';
const DIR = 'hifi/airport-aircraft/';
export const lod = { defer: true, centre: [-1700, 1300], radius: 260, hide: 1100 };

// nose heading as a unit xz vector -> three.js yaw for a model whose nose is -x
const yawFor = (dx, dz) => Math.atan2(dz, -dx);
const N = [0, -1], S = [0, 1], E = [1, 0], W = [-1, 0];

// parking list: [model, x, z, nose]. Spots measured on the IGIO 2023 ortho (0.3 m/px), noses as parked there.
function parking() {
  const R = rng(1903), P = [];
  const fleet = ['archer-purdue', 'archer-purdue-n654pu', 'archer-purdue-n850pu'];
  const put = (xs, z, nose, mix = {}) => xs.forEach((x, i) => P.push([mix[i] || fleet[(i + Math.floor(R() * 3)) % 3], x + (R() - 0.5) * 0.4, z + (R() - 0.5) * 0.4, nose]));
  // fleet ramp tie-down rows
  put([-1766.5, -1751.5, -1736.2, -1721.5], 1230.1, N, { 1: 'seminole-purdue' });
  put([-1683.1, -1670.2, -1656.7], 1251.1, N, { 2: 'cirrus-sr20' }); put([-1643.2, -1629.7], 1257, N);
  put([-1687.9, -1674.1, -1661.2, -1647.1], 1280.2, N, { 0: 'seminole-purdue' });
  put([-1692.7, -1678.9, -1665.4], 1308.1, N);
  // pulled out in front of the hangars
  P.push(['archer-purdue-n850pu', -1670.5, 1219.3, N], ['seminole-purdue', -1656.1, 1223.2, N], ['archer-purdue', -1599.1, 1193.2, N]);
  // Hangar 4 apron (not in the ortho; added so the main ramp in the tower views is not empty)
  P.push(['seminole-purdue', -1556, 1348, [0.659, 0.751]], ['archer-purdue-n654pu', -1574, 1363, [0.659, 0.751]], ['archer-purdue', -1592, 1376, [0.659, 0.751]]);
  // FBO apron (west and south of hangar 7, ortho) with visiting King Air and Citation
  put([-1852, -1840.6, -1816.6], 1459, S, { 0: 'cirrus-sr20' });
  put([-1873.6, -1855.6, -1846.6, -1831.6, -1816.6], 1488.5, N, { 2: 'seminole-purdue' });
  P.push(['cirrus-sr20', -1741.6, 1487.2, N], ['kingair-b200', -1790, 1492, N], ['citation-bravo', -1765, 1494, [0.3, -0.95]]);
  // terminal ramp: a United Express CRJ200 on the Earhart stand
  P.push(['crj200-united', -1482, 1275, [0.2, 0.98]]);
  return P;
}

async function loadGlb(url) {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
  const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
  return (await ld.loadAsync(url)).scene;
}

/** GLB scene -> { parts: [{ geo, mat, m }], box }; the node matrix (which carries the KHR_mesh_quantization dequantisation
 *  scale / offset) is kept per part and folded into each instance matrix, never baked into the quantised attributes */
function bake(scene) {
  scene.updateMatrixWorld(true);
  const parts = [], box = new Box3().setFromObject(scene);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.map) m.map.anisotropy = 8; }
    parts.push({ geo: o.geometry, mat: o.material, m: o.matrixWorld.clone() });
  });
  return { parts, box, rects: planRects(parts, box) };
}

/**
 * Colliders that follow what is drawn. The model's triangles are rasterised into a 0.5 m plan grid (model frame: x along
 * the fuselage, z along the span); each cell keeps the lowest and highest drawn point above the wheels. Cells whose
 * underside is below 1.3 m (fuselage, low wings, nacelles, gear) stand on the ground; higher ones (a CRJ's wings, rear
 * engines and T-tail) become raised slabs the player can walk under. Cells with the same rounded span merge into
 * rectangles: [x0, z0, x1, z1, lo, hi] in model metres, lo/hi above the wheel bottoms.
 */
function planRects(parts, box) {
  const C = 0.5, Q = 0.25, TOL = 2, GROUND = 1.3;
  const nx = Math.ceil((box.max.x - box.min.x) / C) + 1, nz = Math.ceil((box.max.z - box.min.z) / C) + 1;
  const lo = new Float32Array(nx * nz).fill(Infinity), hi = new Float32Array(nx * nz).fill(-Infinity);
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const put = (x, y, z) => {
    const i = Math.floor((x - box.min.x) / C), k = Math.floor((z - box.min.z) / C);
    if (i < 0 || k < 0 || i >= nx || k >= nz) return;
    const j = i * nz + k, h = y - box.min.y;
    if (h < lo[j]) lo[j] = h;
    if (h > hi[j]) hi[j] = h;
  };
  for (const { geo, m } of parts) {
    const pos = geo.attributes.position, idx = geo.index, n = idx ? idx.count : pos.count;
    for (let t = 0; t < n; t += 3) {
      const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(m); b.fromBufferAttribute(pos, i1).applyMatrix4(m); c.fromBufferAttribute(pos, i2).applyMatrix4(m);
      const e = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), s = Math.max(1, Math.ceil(e / (C * 0.5)));
      for (let u = 0; u <= s; u++) for (let v = 0; v <= s - u; v++) {
        const wu = u / s, wv = v / s, ww = 1 - wu - wv;
        put(a.x * ww + b.x * wu + c.x * wv, a.y * ww + b.y * wu + c.y * wv, a.z * ww + b.z * wu + c.z * wv);
      }
    }
  }
  // rounded span per cell (in Q steps); empty cells L = -1
  const L = new Int32Array(nx * nz).fill(-1), U = new Int32Array(nx * nz);
  for (let j = 0; j < L.length; j++) {
    if (!(hi[j] > -Infinity)) continue;
    L[j] = lo[j] < GROUND ? 0 : Math.floor(lo[j] / Q); U[j] = Math.max(L[j] + 1, Math.ceil(hi[j] / Q));
  }
  // greedy rectangles: a seed cell grows over cells with the same underside and a top at most TOL steps lower (the
  // rectangle takes the seed's top: about 0.1 m too tall on average), so a 34-aircraft fleet needs ~1k prisms, not ~1.8k
  const used = new Uint8Array(nx * nz), rects = [];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const j0 = i * nz + k;
    if (L[j0] < 0 || used[j0]) continue;
    const l0 = L[j0], u0 = U[j0], ok = (j) => L[j] === l0 && !used[j] && U[j] <= u0 && U[j] >= u0 - TOL;
    let k1 = k; while (k1 + 1 < nz && ok(i * nz + k1 + 1)) k1++;
    let i1 = i;
    for (;;) {
      const ii = i1 + 1; if (ii >= nx) break;
      let g = true; for (let q = k; q <= k1; q++) if (!ok(ii * nz + q)) { g = false; break; }
      if (!g) break; i1 = ii;
    }
    for (let p = i; p <= i1; p++) for (let q = k; q <= k1; q++) used[p * nz + q] = 1;
    rects.push([box.min.x + i * C, box.min.z + k * C, box.min.x + (i1 + 1) * C, box.min.z + (k1 + 1) * C, l0 * Q, u0 * Q]);
  }
  return rects;
}

export async function build(G, zone) {
  void zone;
  const { h } = terrainOf(G);
  const group = new Group(); group.name = ID;
  const list = parking();
  const names = [...new Set(list.map((p) => p[0]))];
  const models = {};
  await Promise.all(names.map(async (n) => {
    try { models[n] = bake(await loadGlb(BASE + DIR + n + '.glb')); } catch (e) { console.warn(`[${ID}] ${n}.glb unavailable:`, e?.message || e); }
  }));

  const solids = []; let tris = 0, draws = 0, placed = 0;
  const M4 = new Matrix4(), Q = new Quaternion(), P = new Vector3(), Sc = new Vector3(1, 1, 1), Y = new Vector3(0, 1, 0);
  for (const n of names) {
    const md = models[n]; if (!md) continue;
    const here = list.filter((p) => p[0] === n);
    const mats = here.map(([, x, z, nose]) => {
      const yaw = yawFor(nose[0], nose[1]);
      // sit the lowest point (wheels) on the ground: sample the terrain under the nose, mains and tail, take the max
      const L = (md.box.max.x - md.box.min.x) / 2, cx = (md.box.max.x + md.box.min.x) / 2, cz = (md.box.max.z + md.box.min.z) / 2;
      const fx = Math.cos(yaw), fz = -Math.sin(yaw);
      const gy = Math.max(h(x, z), h(x + fx * L * 0.8, z + fz * L * 0.8), h(x - fx * L * 0.8, z - fz * L * 0.8));
      Q.setFromAxisAngle(Y, yaw);
      // place the model's plan centre (not its pivot) at (x, z)
      const off = new Vector3(cx, 0, cz).applyQuaternion(Q);
      P.set(x - off.x, gy - md.box.min.y + 0.02, z - off.z); M4.compose(P, Q, Sc);
      // solids: the model's plan rectangles (planRects), turned and moved like the model; world heights (terrainAware)
      const V = new Vector3(), y0 = gy + 0.02;
      for (const [x0, z0, x1, z1, lo, hi] of md.rects) {
        const poly = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([px, pz]) => { V.set(px, 0, pz).applyQuaternion(Q); return [P.x + V.x, P.z + V.z]; });
        const s = { poly, topY: y0 + hi, surface: 'metal', noProxy: true };
        if (lo > 0) s.baseY = y0 + lo;
        solids.push(s);
      }
      return M4.clone();
    });
    for (const { geo, mat, m: pm } of md.parts) {
      const im = new InstancedMesh(geo, mat, mats.length), T = new Matrix4();
      mats.forEach((m, i) => im.setMatrixAt(i, T.multiplyMatrices(m, pm)));
      im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere();
      group.add(im); draws++;
      tris += ((geo.index ? geo.index.count : geo.attributes.position.count) / 3) * mats.length;
    }
    placed += here.length;
  }
  // hide the whole fleet beyond 700 m from the ramp centre (a few pixels by then; the far campus never needs them)
  const C = lod.centre;
  group.add(pump((cam) => { const v = Math.hypot(cam.position.x - C[0], cam.position.z - C[1]) < 700; for (const c of group.children) if (c.isInstancedMesh) c.visible = v; }));
  return { id: ID, group, solids, stats: { tris: Math.round(tris), trisFar: 0, draws, placed, solids: solids.length, models: Object.keys(models) }, terrainAware: true };
}
