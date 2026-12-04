// academic-core: proper conical conifers (spruce / pine) built from stacked, jagged cone layers, merged into two meshes
// (foliage + trunks) per call. Used where the shared walk-tree spruce (rounded cluster crown) read as flat teal sheets
// next to a building (Knoy's east face; coordinator critique of knoy-sbs-tower).
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from 'three';
import { liftMaterial } from './alt-academic-core-leaflift.js';

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** list: [{ x, z, y?, h (total height, m), r (base crown radius), seed? }]. o: { dark, light, trunk } colours.
 *  Returns a Group (castShadow) with userData.tris. ~170 tris per tree. */
export function conifers(list, o = {}) {
  const dark = new Color(o.dark ?? 0x1f3320), light = new Color(o.light ?? 0x3b5634), trunkC = new Color(o.trunk ?? 0x6a5a4c);
  const P = [], N = [], Cc = [], TP = [], TN = [];
  const SEG = 9, tmp = new Color();
  const tri = (A, B, C_, ca, cb, cc) => {
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C_[0] - A[0], vy = C_[1] - A[1], vz = C_[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    P.push(...A, ...B, ...C_); for (const c of [ca, cb, cc]) Cc.push(c.r, c.g, c.b);
    return [nx, ny, nz];
  };
  for (const [ti, t] of list.entries()) {
    const seed = t.seed ?? ti * 7.31 + t.x * 0.13 + t.z * 0.07, y0 = t.y ?? 0, H = t.h, R = t.r;
    const layers = Math.max(5, Math.round(H / 1.9)), crown0 = H * 0.14;
    for (let i = 0; i < layers; i++) {
      const f = i / (layers - 1), yb = y0 + crown0 + (H - crown0) * f * 0.86, rb = R * (1 - f * 0.86) * (0.92 + hash(seed + i) * 0.16);
      const top = yb + (H - crown0) * (i === layers - 1 ? 0.16 : 0.24), apex = [t.x + (hash(seed + i * 3) - 0.5) * 0.15, top, t.z + (hash(seed + i * 5) - 0.5) * 0.15];
      const rot = hash(seed * 2 + i) * 6.283, ring = [];
      for (let k = 0; k < SEG; k++) {
        const a = rot + (k / SEG) * 6.283, jr = rb * (0.82 + hash(seed + i * 11 + k) * 0.3), droop = (hash(seed + i * 13 + k) - 0.3) * 0.35 * rb / R;
        ring.push([t.x + Math.cos(a) * jr, yb - droop, t.z + Math.sin(a) * jr]);
      }
      const cTop = tmp.copy(dark).lerp(light, 0.35 + f * 0.35).clone(), cBot = dark.clone().lerp(light, 0.08 + hash(seed + i) * 0.12);
      for (let k = 0; k < SEG; k++) {
        const A = ring[k], B = ring[(k + 1) % SEG];
        // outer cone face (normal outward and up), then a shallow underside back to the trunk so the layer has a dark belly
        const n = tri(B, A, apex, cBot, cBot, cTop); N.push(...n, ...n, ...n);
        const mid = [t.x, yb + (top - yb) * 0.28, t.z], d = dark.clone().multiplyScalar(0.7);
        const n2 = tri(A, B, mid, cBot, cBot, d); N.push(...n2, ...n2, ...n2);
      }
    }
    // trunk: tapered hexagonal post up into the crown
    const tr = Math.max(0.12, R * 0.09), th = H * 0.45, S6 = 6;
    for (let k = 0; k < S6; k++) {
      const a0 = (k / S6) * 6.283, a1 = ((k + 1) / S6) * 6.283;
      const p = (a, r, y) => [t.x + Math.cos(a) * r, y0 + y, t.z + Math.sin(a) * r];
      const q = [p(a0, tr, -0.2), p(a1, tr, -0.2), p(a1, tr * 0.5, th), p(a0, tr * 0.5, th)];
      for (const [a, b, c] of [[0, 2, 1], [0, 3, 2]]) {
        TP.push(...q[a], ...q[b], ...q[c]);
        const am = (a0 + a1) / 2, nx = Math.cos(am), nz = Math.sin(am); TN.push(nx, 0, nz, nx, 0, nz, nx, 0, nz);
      }
    }
  }
  const g = new Group(); g.name = 'ac_conifers';
  const fg = new BufferGeometry(); fg.setAttribute('position', new Float32BufferAttribute(P, 3)); fg.setAttribute('normal', new Float32BufferAttribute(N, 3)); fg.setAttribute('color', new Float32BufferAttribute(Cc, 3));
  const fm = liftMaterial(new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: DoubleSide }), { gain: 1.7, through: 0.03 });
  const tg = new BufferGeometry(); tg.setAttribute('position', new Float32BufferAttribute(TP, 3)); tg.setAttribute('normal', new Float32BufferAttribute(TN, 3));
  const tm = liftMaterial(new MeshStandardMaterial({ color: trunkC, roughness: 0.95 }), { gain: 1.6, through: 0 });
  for (const [geo, mat, nm] of [[fg, fm, 'ac_conifer_foliage'], [tg, tm, 'ac_conifer_trunks']]) {
    geo.computeBoundingSphere(); const m = new Mesh(geo, mat); m.name = nm; m.castShadow = true; m.receiveShadow = true; g.add(m);
  }
  g.userData.tris = (P.length + TP.length) / 9;
  return g;
}

/** Trunk colliders matching conifers(): one square post per tree (the drawn trunk is a tapered hexagon, radius max(0.12, r*0.09)). */
export function coniferSolids(list) {
  return list.map((t) => {
    const y0 = t.y ?? 0, tr = Math.max(0.12, t.r * 0.09) * 0.9;
    return { poly: [[t.x - tr, t.z - tr], [t.x + tr, t.z - tr], [t.x + tr, t.z + tr], [t.x - tr, t.z + tr]], baseY: y0, topY: y0 + t.h * 0.45, surface: 'wood' };
  });
}

// trunk radius / height of the shared walk-tree species (env/trees.js), used for their colliders
const WALK = { oak: [0.34, 4.2], maple: [0.3, 3.4], locust: [0.24, 4.6], linden: [0.28, 3.0], pear: [0.16, 2.4], spruce: [0.26, 2.0] };
/** Trunk colliders for buildWalkTrees() entries: [{ x, z, y?, sp, scale }]. */
export function walkTreeSolids(list) {
  return list.map((t) => {
    const [r, h] = WALK[t.sp] || WALK.maple, s = t.scale ?? 1, tr = r * s, y0 = t.y ?? 0;
    return { poly: [[t.x - tr, t.z - tr], [t.x + tr, t.z - tr], [t.x + tr, t.z + tr], [t.x - tr, t.z + tr]], baseY: y0, topY: y0 + h * s + 0.6, surface: 'wood' };
  });
}
