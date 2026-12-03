// Massing helpers for the campus map: the facades.js options for every footprint that has no hotspot module (wall and
// roof colours from the bake, layered under building-styles.json), and the hip roofs on the brick halls.
import { DoubleSide, Group, MeshStandardMaterial } from 'three';
import STYLES from './building-styles.json';
import { loadCampus } from './index.js';
import { Bucket, cap, offset, ring } from './facades.js';
import { roofOf } from './env/roofs.js';
import { ctxRoofed } from './env/ctx-massing.js';

function hip(f, rise, color) { // eave overhang -> ridge ring, one bucket
  const R = ring(f.poly), mat = new MeshStandardMaterial({ color, roughness: 0.85, side: DoubleSide }), B = new Bucket(mat, false);
  const w = Math.min(f.maxX - f.minX, f.maxZ - f.minZ), ins = Math.min(rise * 1.5, w * 0.35);
  const A = offset(R, 0.8), C = offset(R, -ins), e = f.top, r = f.top + rise;
  for (let i = 0; i < R.length; i++) { const j = (i + 1) % R.length; B.q([A[i][0], e, A[i][1]], [C[i][0], r, C[i][1]], [C[j][0], r, C[j][1]], [A[j][0], e, A[j][1]]); }
  cap(B, C, r);
  return B;
}

/** buildFacades options: per-building styles from the bake (wall/roof colours) layered under building-styles.json, skip list, LOD distance */
export function massingOpts(zone, skip, far = 95) {
  const own = {};
  for (const c of zone.colliders) if (c.style) own[c.id] = c.style;
  const buildings = { ...own, ...STYLES.buildings };
  for (const id of Object.keys(buildings)) { const r = roofOf(id); if (r) buildings[id] = { ...buildings[id], roof: { ...buildings[id].roof, color: r.color } }; } // real roof colour from the Google mosaic
  for (const c of zone.colliders) { const r = roofOf(c.id); if (r && !buildings[c.id]) buildings[c.id] = { roof: { color: r.color } }; }
  return { skip, far, styles: { ...STYLES, buildings } };
}

/** hip roofs of the brick halls (the baked colliders carry `hip`); returns triangle count.
 *  terrain (campus/terrain.js, optional): each footprint is lifted onto its terrain base so the hip sits on the lifted wall top. */
export function addHips(zone, root, skip, terrain = null) {
  const g = new Group(); g.name = 'region_hips';
  const wanted = new Map(zone.colliders.filter((c) => c.hip && !skip.includes(c.id) && !ctxRoofed.has(c.id)).map((c) => [c.id, c.hip]));
  let tris = 0;
  for (const f of loadCampus({ ...zone, colliders: zone.colliders.filter((c) => wanted.has(c.id)), landmarks: {} }).footprints) {
    if (terrain) terrain.liftFootprint(f);
    const h = wanted.get(f.id), B = hip(f, h.rise, parseInt((roofOf(f.id)?.color ?? h.color).slice(1), 16)), m = B.mesh();
    m.castShadow = true; g.add(m); tris += B.p.length / 9;
  }
  root.add(g);
  return tris;
}
