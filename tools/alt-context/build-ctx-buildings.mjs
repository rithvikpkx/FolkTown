// Side table of OSM building tags for the context tier: packages/saltline/src/campus/env/ctx-buildings.json
// id ("way/123" | "relation/456") -> { b: building, n?: name, a?: amenity, s?: shop, l?: levels, r?: roof:shape, rl?: roof:levels,
//                                      c?: building:colour, rc?: roof:colour, m?: building:material, h?: height }
// Only used for colliders whose zone entry carries no `tags` (the extended zone bake copies the tags itself).
// Input: data/raw/alt-context/osm-extent.json (Overpass `out geom`, same query as team world's alt-fetch-osm.py).
// Usage: node tools/alt-context/build-ctx-buildings.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const src = JSON.parse(readFileSync('data/raw/alt-context/osm-extent.json', 'utf8'));
const out = {};
const pick = { name: 'n', amenity: 'a', shop: 's', 'building:levels': 'l', 'roof:shape': 'r', 'roof:levels': 'rl', 'building:colour': 'c', 'roof:colour': 'rc', 'building:material': 'm', height: 'h', religion: 'rg', leisure: 'le', 'building:use': 'u' };
for (const e of src.elements) {
  const t = e.tags;
  if (!t || !t.building || t.building === 'no') continue;
  const o = { b: t.building };
  for (const [k, v] of Object.entries(pick)) if (t[k] != null) o[v] = t[k];
  out[`${e.type}/${e.id}`] = o;
}
writeFileSync('packages/saltline/src/campus/env/ctx-buildings.json', JSON.stringify(out));
console.log(Object.keys(out).length, 'buildings');
