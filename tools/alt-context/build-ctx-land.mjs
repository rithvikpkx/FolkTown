// Context landscape lines and points for the whole extent: packages/saltline/public/campus/ctx/land.json
// Source: data/raw/alt-context/osm-extent.json (Overpass `out geom`). Projection = geo.ts. Coordinates rounded to 0.1 m.
//   fence    [{ t: chain|wood|metal|rail, p: [[x,z]...] }]   barrier=fence (fence_type), railing
//   hedge    [[x,z]...][]                                    barrier=hedge (ways; closed ways are hedge rows round a plot)
//   wall     [{ t: wall|retain, p }]                         barrier=wall / retaining_wall
//   cartpath [[x,z]...][]                                    golf=cartpath / golf=path without a highway tag (world draws highway=*)
//   holes    [{ tee: [x,z], pin: [x,z], ref, par }]          golf=hole lines (first point tee, last point pin)
//   play     [[x,z]...][]                                    leisure=playground polygons
//   towers   [{ x, z, kind }]                                man_made=water_tower / tower / mast / chimney (centroid)
// Usage: node tools/alt-context/build-ctx-land.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const OX = -86.91406754, OZ = 40.42728706;
const r1 = (v) => Math.round(v * 10) / 10;
const P = (g) => g.map((p) => [r1((p.lon - OX) * 84666.5), r1(-(p.lat - OZ) * 111195.1)]);
const src = JSON.parse(readFileSync('data/raw/alt-context/osm-extent.json', 'utf8'));
const out = { fence: [], hedge: [], wall: [], cartpath: [], holes: [], play: [], towers: [] };
const cen = (pts) => [r1(pts.reduce((a, p) => a + p[0], 0) / pts.length), r1(pts.reduce((a, p) => a + p[1], 0) / pts.length)];
for (const e of src.elements) {
  const t = e.tags || {};
  const pts = e.type === 'way' && e.geometry ? P(e.geometry) : e.type === 'node' ? P([e]) : null;
  if (!pts || !pts.length) continue;
  if (e.type === 'way' && pts.length >= 2) {
    if (t.barrier === 'fence') {
      const ft = t.fence_type || '';
      out.fence.push({ t: ft === 'railing' ? 'rail' : ft === 'chain_link' ? 'chain' : ft === 'wood' || ft === 'split_rail' || ft === 'picket' ? 'wood' : ft === 'metal' ? 'metal' : 'chain', p: pts });
    } else if (t.barrier === 'hedge') out.hedge.push(pts);
    else if (t.barrier === 'wall' || t.barrier === 'retaining_wall') out.wall.push({ t: t.barrier === 'wall' ? 'wall' : 'retain', p: pts });
    else if ((t.golf === 'cartpath' || t.golf === 'path') && !t.highway) out.cartpath.push(pts);
    else if (t.golf === 'hole') out.holes.push({ tee: pts[0], pin: pts[pts.length - 1], ref: t.ref || '', par: +t.par || 0 });
    else if (t.leisure === 'playground' && pts.length > 3) out.play.push(pts);
  }
  if (e.type === 'node' && t.leisure === 'playground') out.play.push([[pts[0][0] - 9, pts[0][1] - 7], [pts[0][0] + 9, pts[0][1] - 7], [pts[0][0] + 9, pts[0][1] + 7], [pts[0][0] - 9, pts[0][1] + 7]]);
  if (['water_tower', 'tower', 'mast', 'chimney'].includes(t.man_made) && !t.building) out.towers.push({ x: cen(pts)[0], z: cen(pts)[1], kind: t.man_made, h: +t.height || 0 });
}
writeFileSync('packages/saltline/public/campus/ctx/land.json', JSON.stringify(out));
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));
