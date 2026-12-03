// The campus level. The map is one zone, data/zones/hifi-campus.json, built by hifi/index.js; this file loads it and
// holds the footprint prep and collision helpers that builder shares.
export async function fetchZone() {
  return (await import('../../../../data/zones/hifi-campus.json')).default;
}

// Pure data prep (no THREE objects): flat polygons, AABBs, a drop of degenerate rings.
export function loadCampus(zone) {
  const b = zone.bounds;
  const footprints = [];
  for (const c of zone.colliders) {
    if (!c.poly || c.poly.length < 3) continue;
    if (zone.landmarks && zone.landmarks.bellTower && c.id === zone.landmarks.bellTower.id) continue; // drawn and collided by belltower.js
    const poly = new Array(c.poly.length * 2);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    c.poly.forEach(([x, z], i) => {
      poly[i * 2] = x;
      poly[i * 2 + 1] = z;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    });
    const [fx, fz] = c.poly[0], [lx, lz] = c.poly[c.poly.length - 1];
    if (fx === lx && fz === lz) poly.length -= 2; // tolerate closed rings
    footprints.push({ id: c.id, poly, base: c.baseY, top: Math.max(c.topY, c.baseY + 0.5), minX, maxX, minZ, maxZ });
  }
  return {
    zone,
    bounds: b,
    size: { x: b.maxX - b.minX, z: b.maxZ - b.minZ },
    center: { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 },
    footprints,
    trees: zone.props,
    spawns: zone.spawns,
  };
}

export function addCollision(physics, data) {
  for (const f of data.footprints) physics.addPrism(f.poly, f.base, f.top, { surface: 'concrete', noNav: true });
  for (const t of data.trees) {
    const r = t.radius;
    physics.addBox([t.x - r, t.baseY, t.z - r], [t.x + r, t.topY, t.z + r], { surface: 'wood', noNav: true });
  }
}

export async function buildCampus(G) {
  return (await import('./hifi/index.js')).buildHifi(G, await fetchZone(), {});
}
