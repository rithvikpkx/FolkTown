// Bake the Celery Bog Nature Area (team context) from OSM into a compact JSON for hotspots/ctx-celery-bog.js.
// Input: data/raw/alt-context/osm-celery.json (Overpass, bbox 40.443,-86.945,40.465,-86.926; ODbL).
// Output: packages/saltline/src/campus/hotspots/data/ctx-celery-bog.json, world metres from the Bell Tower (x east, z south).
import { readFileSync, writeFileSync } from 'node:fs';

const X = (lon) => (lon + 86.91406754) * 84666.5, Z = (lat) => -(lat - 40.42728706) * 111195.1;
const BB = [-2200, -3000, -1300, -1900]; // x0 z0 x1 z1 kept
const d = JSON.parse(readFileSync('data/raw/alt-context/osm-celery.json', 'utf8'));
const r1 = (v) => Math.round(v * 10) / 10;
function dp(pts, eps) { // Douglas-Peucker
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]]; let im = 0, dm = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, dd = Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / L;
    if (dd > dm) { dm = dd; im = i; }
  }
  return dm > eps ? [...dp(pts.slice(0, im + 1), eps).slice(0, -1), ...dp(pts.slice(im), eps)] : [a, b];
}
const geom = (e) => (e.geometry || []).filter(Boolean).map((p) => [X(p.lon), Z(p.lat)]);
const bbOf = (pts) => pts.reduce((a, [x, z]) => [Math.min(a[0], x), Math.min(a[1], z), Math.max(a[2], x), Math.max(a[3], z)], [1e9, 1e9, -1e9, -1e9]);
const hits = (b) => b[2] >= BB[0] && b[0] <= BB[2] && b[3] >= BB[1] && b[1] <= BB[3];
const out = { source: 'OpenStreetMap contributors (ODbL), Overpass 2026-12-02', water: [], wood: [], scrub: [], prairie: [], grass: [], parking: [], buildings: [], ways: [], nodes: [] };
const ringDp = (pts, eps) => { const m = Math.floor(pts.length / 2); return pts.length < 6 ? pts : [...dp(pts.slice(0, m + 1), eps).slice(0, -1), ...dp(pts.slice(m), eps)]; };
const poly = (pts) => { const p = ringDp(pts, 0.6).map((q) => q.map(r1)); if (p.length > 2 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop(); return p; };
for (const e of d.elements) {
  const t = e.tags || {};
  if (e.type === 'node') {
    const x = X(e.lon), z = Z(e.lat); if (!hits([x, z, x, z])) continue;
    const k = t.amenity === 'bench' ? 'bench' : t.tourism === 'information' ? 'info' : t.tourism === 'artwork' ? 'artwork' : t.amenity === 'bicycle_parking' ? 'bikes' : t.amenity === 'waste_basket' ? 'bin' : t.leisure === 'picnic_table' || t.amenity === 'picnic_table' ? 'picnic' : null;
    if (k) out.nodes.push({ k, x: r1(x), z: r1(z), name: t.name });
    continue;
  }
  if (e.type === 'relation') {
    if (t.natural === 'water' || t.natural === 'wetland') for (const m of e.members || []) if (m.role === 'outer' && m.geometry) { const g = m.geometry.filter(Boolean).map((p) => [X(p.lon), Z(p.lat)]); if (hits(bbOf(g))) out.water.push(poly(g)); }
    continue;
  }
  const g = geom(e); if (g.length < 2) continue;
  const b = bbOf(g); if (!hits(b)) continue;
  const id = `way/${e.id}`;
  if (t.natural === 'water' || t.natural === 'wetland') out.water.push({ id, name: t.name, poly: poly(g) });
  else if (t.natural === 'wood' || t.landuse === 'forest') out.wood.push({ id, poly: poly(g) });
  else if (t.natural === 'scrub') out.scrub.push({ id, poly: poly(g) });
  else if (t.natural === 'grassland' || t.landuse === 'meadow') out.prairie.push({ id, poly: poly(g) });
  else if (t.landuse === 'grass') out.grass.push({ id, poly: poly(g) });
  else if (t.amenity === 'parking') out.parking.push({ id, poly: poly(g) });
  else if (t.building && (/Nature Center/.test(t.name || '')))
    out.buildings.push({ id, name: t.name, kind: t.building, poly: poly(g) });
  else if (t.amenity === 'theatre' || t.leisure === 'nature_reserve') out[t.amenity === 'theatre' ? 'buildings' : 'reserve'] = t.amenity === 'theatre' ? [...out.buildings, { id, name: 'amphitheatre', kind: 'amphitheatre', poly: poly(g) }] : { id, poly: poly(g) };
  else if (t.highway && !/^(residential|secondary|tertiary|primary|trunk|unclassified)$/.test(t.highway)) {
    const s = t.surface || '', bridge = t.bridge === 'yes';
    const k = t.highway === 'service' ? 'service' : s === 'wood' || (bridge && t.highway === 'footway') ? 'wood' : /woodchips/.test(s) ? 'chip' : /grass/.test(s) ? 'grass' : /unpaved|ground|dirt|gravel/.test(s) ? 'dirt' : t.highway === 'cycleway' || /asphalt|paved|concrete/.test(s) ? 'paved' : 'chip';
    const w = k === 'service' ? (t.service === 'parking_aisle' ? 6 : 5.5) : k === 'paved' ? 3.2 : k === 'wood' ? 2.2 : 1.6;
    out.ways.push({ id, k, w, name: t.name, bridge, pts: dp(g, 0.4).map((q) => q.map(r1)) });
  } else if (t.highway === 'secondary' && /Lindberg/.test(t.name || '')) out.ways.push({ id, k: 'road', w: 9, name: t.name, pts: dp(g, 0.4).map((q) => q.map(r1)) });
}
const f = 'packages/saltline/src/campus/hotspots/data/ctx-celery-bog.json';
writeFileSync(f, JSON.stringify(out));
console.log(f, (JSON.stringify(out).length / 1024).toFixed(0) + ' KB', Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Array.isArray(v) ? v.length : typeof v])));
for (const w of out.water) console.log('water', w.id, w.name || '', bbOf(w.poly).map(Math.round).join(','));
for (const b of out.buildings) console.log('bldg', b.id, b.name || '', b.kind, bbOf(b.poly).map(Math.round).join(','));
console.log('ways by kind', out.ways.reduce((a, w) => ((a[w.k] = (a[w.k] || 0) + 1), a), {}));
