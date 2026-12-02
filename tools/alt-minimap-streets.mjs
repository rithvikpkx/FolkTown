// Street names for the HUD minimap: named OSM roads from data/campus.json -> packages/saltline/src/campus/alt/streets.json
// ({ roads: [{ n: name, hw: highway, p: [[x,z]...] }] }, polylines simplified to ~1.5 m). The minimap draws the labels for
// the major ones in view. Re-run after data/campus.json grows: node tools/alt-minimap-streets.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const src = JSON.parse(readFileSync(new URL('../data/campus.json', import.meta.url), 'utf8'));
const KEEP = new Set(['motorway', 'trunk', 'primary', 'primary_link', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'pedestrian']);
const RANK = { motorway: 0, trunk: 0, primary: 1, primary_link: 3, secondary: 1, tertiary: 2, residential: 3, unclassified: 3, living_street: 4, pedestrian: 4 };

function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    const [ax, az] = pts[a], [bx, bz] = pts[b], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
    let m = -1, md = eps;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / L; if (d > md) { md = d; m = i; } }
    if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const roads = [];
for (const p of src.paths) {
  const hw = p.tags && p.tags.highway;
  if (!p.name || !KEEP.has(hw) || !p.points || p.points.length < 2) continue;
  roads.push({ n: p.name, hw, r: RANK[hw] ?? 4, p: simplify(p.points, 1.5).map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]) });
}
writeFileSync(new URL('../packages/saltline/src/campus/alt/streets.json', import.meta.url), JSON.stringify({ src: 'data/campus.json (OSM)', roads }));
console.log(roads.length, 'named road segments');
