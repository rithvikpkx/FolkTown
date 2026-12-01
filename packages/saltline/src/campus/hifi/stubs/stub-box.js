// Integrator test stub (loaded only with ?stubs=1; never shadows a real hotspot id): replaces the massing of the building
// nearest to (-300, -540) (Cary Quad) with a bright orange box over its footprint, with a `view` so fast travel uses it.
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three';

export async function build(G, zone) {
  const cen = (c) => c.poly.reduce((a, p) => [a[0] + p[0] / c.poly.length, a[1] + p[1] / c.poly.length], [0, 0]);
  const c = zone.colliders.filter((k) => k.poly.length > 2).sort((a, b) => { const [ax, az] = cen(a), [bx, bz] = cen(b); return Math.hypot(ax + 300, az + 540) - Math.hypot(bx + 300, bz + 540); })[0];
  const xs = c.poly.map((p) => p[0]), zs = c.poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const h = 18, group = new Group();
  const m = new Mesh(new BoxGeometry(x1 - x0, h, z1 - z0), new MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.6 }));
  m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; group.add(m);
  const solid = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  return { id: c.id, group, solids: [solid], view: { x: (x0 + x1) / 2, z: z1 + 30 }, stats: { tris: 12, replaces: c.id } };
}
