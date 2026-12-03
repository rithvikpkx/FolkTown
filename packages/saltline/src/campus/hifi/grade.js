// Road grading (world team): the 2 m heightfield is bare-earth LiDAR, so a street draped on it carries every ditch, curb,
// parked-car hole and DEM ripple, and tilts with the hillside across its width. Real streets are graded: a level cross
// section and a smooth long profile (vertical curves), with the ground cut or filled to meet them at a shoulder.
// gradeRoads() does that to the terrain itself, before the ground, roads, trees and massing are built, so everything that
// samples terrain.heightAt (road ribbons, curbs, walks, furniture, the player and bots) agrees with the graded street.
//  - profile per OSM road: mean height across the carriageway every 2 m, smoothed along the road (Gaussian, sigma ~ 7-12 m)
//  - stamp: carriageway + 0.6 m at full weight, faded to zero over a 3.5 m shoulder; roads meeting at a junction average
//  - the change is soft-clamped to +-1.2 m and skipped on hotspot pads (`covers`), so modules already placed on the
//    terrain beside a street keep their ground
// Bridges (deck interpolated by roads.js), tunnels and covered ways are left alone. ?grade=0 turns it off.
const ROADS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'service', 'living_street', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const SHOULDER = 3.5, CORE = 0.6, CLAMP = 1.2;

function densify(pts, step) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / step));
    for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  const l = pts[pts.length - 1]; out.push([l[0], l[1]]);
  return out;
}

/** box blur (3 passes ~ Gaussian) of a 1D profile with clamped ends; r in samples */
function blur(a, r) {
  const n = a.length; if (n < 3 || r < 1) return a;
  let src = a.slice(), dst = new Float64Array(n);
  for (let p = 0; p < 3; p++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += src[Math.min(n - 1, Math.max(0, k))];
    for (let i = 0; i < n; i++) { dst[i] = acc / (2 * r + 1); acc += src[Math.min(n - 1, i + r + 1)] - src[Math.max(0, i - r)]; }
    [src, dst] = [dst, src];
  }
  return src;
}

export function gradeRoads(terrain, zone, covers = () => false) {
  if (!terrain || terrain.flat || !terrain.grids?.length) return null;
  try { if (new URLSearchParams(location.search).get('grade') === '0') return null; } catch { /* node */ }
  const t0 = performance.now();
  const { meta, H } = terrain.grids[0], { x0, z0, dx, dz, nx, nz } = meta;
  const x1 = x0 + (nx - 1) * dx, z1 = z0 + (nz - 1) * dz;
  const acc = new Float32Array(nx * nz), ws = new Float32Array(nx * nz), wm = new Uint8Array(nx * nz);
  const hy = (x, z) => terrain.heightAt(x, z);
  let nRoads = 0, nCells = 0;
  for (const p of zone.paths || []) {
    if (p.kind !== 'road' || !ROADS.has(p.hw) || p.bridge || p.tunnel || p.covered || p.area || !p.points || p.points.length < 2) continue;
    const W = Math.max(2.5, (p.width || 6) / 2);
    const D = densify(p.points, 2), n = D.length;
    let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
    for (const [x, z] of D) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (z < bz0) bz0 = z; if (z > bz1) bz1 = z; }
    if (bx1 < x0 || bx0 > x1 || bz1 < z0 || bz0 > z1) continue;
    // level cross-section: mean of five samples across the carriageway
    const prof = new Float64Array(n), nrm = [];
    for (let i = 0; i < n; i++) {
      const a = D[Math.max(0, i - 1)], b = D[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      nrm.push([-tz, tx]);
      const [x, z] = D[i]; let s = 0;
      for (const o of [-1, -0.5, 0, 0.5, 1]) s += hy(x - tz * o * W, z + tx * o * W);
      prof[i] = s / 5;
    }
    const sig = Math.min(12, Math.max(7, W * 1.6)), r = Math.max(1, Math.round(Math.sqrt((sig / 2) ** 2 + 0.25) - 0.5)); // 3 box passes of radius r on 2 m samples: sigma = 2 sqrt(r (r + 1))
    const sm = blur(prof, r);
    // stamp every segment's corridor
    const R = W + CORE + SHOULDER;
    for (let i = 0; i + 1 < n; i++) {
      const [ax, az] = D[i], [bx, bz] = D[i + 1], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R - x0) / dx)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + R - x0) / dx));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - R - z0) / dz)), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + R - z0) / dz));
      for (let j = j0; j <= j1; j++) {
        const pz = z0 + j * dz;
        for (let k = i0; k <= i1; k++) {
          const px = x0 + k * dx;
          const t = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / L2));
          const d = Math.hypot(ax + ex * t - px, az + ez * t - pz);
          if (d >= R) continue;
          const u = d <= W + CORE ? 1 : 1 - (d - W - CORE) / SHOULDER, w = u * u * (3 - 2 * u);
          if (w <= 0.004) continue;
          const c = j * nx + k;
          if (!ws[c] && covers(px, pz)) { wm[c] = 0; ws[c] = -1e-9; continue; } // hotspot pad: keep (negative marks "checked")
          if (ws[c] < 0) continue;
          const h = sm[i] + (sm[i + 1] - sm[i]) * t;
          acc[c] += w * h; ws[c] += w; const q = Math.round(w * 255); if (q > wm[c]) wm[c] = q;
        }
      }
    }
    nRoads++;
  }
  for (let c = 0; c < H.length; c++) {
    if (!(ws[c] > 0) || !wm[c]) continue;
    const target = acc[c] / ws[c], w = wm[c] / 255;
    const dlt = target - H[c], soft = CLAMP * Math.tanh(dlt / CLAMP);
    H[c] += soft * w; nCells++;
  }
  terrain.invalidate?.();
  const ms = Math.round(performance.now() - t0);
  return { roads: nRoads, cells: nCells, ms };
}
