// alt/dorms-sw (mall-bcc helper): drape a flat-built hotspot onto the world terrain. Memorial Mall is built on y = 0 and spans
// 180 x 280 m, so the loader's single median lift for "sprawling" modules buried the beds, curbs and the grave where the
// terrain rises ~0.5 m above the median, and floated them where it falls. This moves every vertex / instance up by
// T.heightAt(x, z) (geometry is in world x/z with the group at the origin), after splitting long ground triangles so the
// draped slabs follow the terrain between their corners. The module then returns terrainAware: true.
import { BufferGeometry, Float32BufferAttribute, Matrix4 } from 'three';

/** split every triangle of a non-indexed geometry until no edge (in x/z) is longer than L; all attributes interpolated */
export function subdivide(geo, L) {
  const names = Object.keys(geo.attributes), A = names.map((n) => geo.attributes[n]), out = names.map(() => []);
  const pos = geo.attributes.position, n = pos.count, L2 = L * L;
  const vert = (i) => A.map((a) => { const v = []; for (let k = 0; k < a.itemSize; k++) v.push(a.array[i * a.itemSize + k]); return v; });
  const mid = (p, q) => p.map((a, j) => a.map((v, k) => (v + q[j][k]) / 2));
  const d2 = (p, q) => (p[0][0] - q[0][0]) ** 2 + (p[0][2] - q[0][2]) ** 2;
  const emit = (a, b, c, depth) => {
    const ab = d2(a, b), bc = d2(b, c), ca = d2(c, a), m = Math.max(ab, bc, ca);
    if (m <= L2 || depth > 14) { for (const v of [a, b, c]) v.forEach((x, j) => out[j].push(...x)); return; }
    if (m === ab) { const p = mid(a, b); emit(a, p, c, depth + 1); emit(p, b, c, depth + 1); }
    else if (m === bc) { const p = mid(b, c); emit(a, b, p, depth + 1); emit(a, p, c, depth + 1); }
    else { const p = mid(c, a); emit(a, b, p, depth + 1); emit(p, b, c, depth + 1); }
  };
  for (let i = 0; i + 2 < n; i += 3) emit(vert(i), vert(i + 1), vert(i + 2), 0);
  const g = new BufferGeometry();
  names.forEach((nm, j) => g.setAttribute(nm, new Float32BufferAttribute(out[j], A[j].itemSize)));
  return g;
}

/**
 * Drape every mesh under `root` onto the terrain. hAt(x, z) -> world ground height. Flat meshes (y span < flatSpan) are first
 * subdivided to edges <= L. Instanced meshes move per instance.
 */
export function drape(root, hAt, { L = 2.5, flatSpan = 0.6 } = {}) {
  const M = new Matrix4();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const e = M.elements; e[13] += hAt(e[12], e[14]); o.setMatrixAt(i, M); }
      o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere?.(); o.computeBoundingBox?.();
      return;
    }
    let g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    if (!g.index && g.boundingBox.max.y - g.boundingBox.min.y < flatSpan) { const s = subdivide(g, L); g.dispose(); g = s; o.geometry = g; }
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + hAt(p.getX(i), p.getZ(i)));
    p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
  });
}
