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

/**
 * OSM maps some buildings twice: an outline, and inside it the parts the building is made of (building:part), each
 * with its own height. The zone keeps both, so the outline and its parts would be drawn, and collide, in the same
 * place. Returns the ids of the outlines: buildings at least 70% covered by two or more others that lie inside them.
 * The parts are the better model (their heights are measured), so the outline is the one to leave out.
 */
export function outlinesWithParts(colliders) {
  const B = colliders.filter((c) => c.poly && c.poly.length >= 3).map((c) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, a = 0;
    c.poly.forEach(([x, z], i) => {
      const [nx, nz] = c.poly[(i + 1) % c.poly.length];
      a += x * nz - nx * z;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    });
    return { c, x0, x1, z0, z1, area: Math.abs(a) / 2 };
  });
  const PAD = 0.5; // a part may poke this far out of its outline
  const within = (p, [x, z]) => {
    let inside = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [ax, az] = p[j], [bx, bz] = p[i];
      if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
      const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
      if (Math.hypot(ax + dx * t - x, az + dz * t - z) <= PAD) return true;
    }
    return inside;
  };
  const out = [];
  for (const o of B) {
    if (o.area < 50) continue;
    let covered = 0, parts = 0;
    for (const q of B) {
      if (q === o || q.area >= o.area || q.x0 < o.x0 - PAD || q.x1 > o.x1 + PAD || q.z0 < o.z0 - PAD || q.z1 > o.z1 + PAD) continue;
      if (!q.c.poly.every((v) => within(o.c.poly, v))) continue;
      covered += q.area; parts++;
    }
    if (parts >= 2 && covered >= 0.7 * o.area) out.push(o.c.id);
  }
  return out;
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
