// Dump OSM features near a building in a rotated local frame.
// usage: node tools/alt-core-local.mjs <cx> <cz> <thetaRad> <radius> [idFilter]
// local x = (p - c) . (cos t, -sin t) ... matches three.js group rotation.y = theta at position c:
//   world = c + (x cos t + z sin t, -x sin t + z cos t)  =>  x = dx cos t - dz sin t, z = dx sin t + dz cos t
import { readFileSync } from 'node:fs';
const [cx, cz, t, R] = process.argv.slice(2, 6).map(Number);
const filt = process.argv[7] ? new RegExp(process.argv[7]) : null;
const J = JSON.parse(readFileSync(new URL('../data/campus.json', import.meta.url)));
const c = Math.cos(t), s = Math.sin(t);
const L = ([x, z]) => { const dx = x - cx, dz = z - cz; return [+(dx * c - dz * s).toFixed(2), +(dx * s + dz * c).toFixed(2)]; };
for (const [k, arr] of Object.entries(J)) {
  if (!Array.isArray(arr)) continue;
  for (const f of arr) {
    const pts = f.outer || f.points || f.pts || (f.x !== undefined ? [[f.x, f.z]] : null);
    if (!pts || !pts.length) continue;
    if (!pts.some(([x, z]) => Math.hypot(x - cx, z - cz) < R)) continue;
    if (filt && !filt.test(JSON.stringify(f.tags || {}) + f.id + k)) continue;
    const tg = f.tags ? Object.entries(f.tags).filter(([a]) => /building|highway|name|level|height|amenity|leisure|landuse|natural|man_made|barrier|layer|surface|footway/.test(a)).map(([a, b]) => a + '=' + b).join(' ') : '';
    console.log(k, f.id, f.heightLidar ?? '', tg);
    console.log('   ', pts.map(L).map((p) => p.join(',')).join('  '));
  }
}
