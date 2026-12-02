// Agricultural Mall: the strip between University Street and Marsteller Street, south of AGAD / Whistler and north of
// Nelson Hall / Horticulture. Owned by alt/dorms-w (the Ag Mall cluster buildings are their own modules: agad, whistler,
// pfendler, smith, biochem, hansen, horticulture, nelson).
// What it draws (measured from the Indiana 2023 ortho at 0.15 m/px and Esri imagery, OSM ways for the walks):
//  - the two Agricultural Mall Drives (west block University St -> Hort Dr, east block Hort Dr -> Marsteller): pale jointed
//    concrete with black crack-sealant squiggles, 0.15 m curbs with yellow returns at the Hort Dr junction, parallel parking
//    on both curbs (T ticks), cars at ~80% occupancy; Hort Drive across the strip;
//  - the lawn islands between the drives, grass strips with the OSM trees, 2 m sidewalks on both sides, University St and
//    Marsteller St sidewalks with continental crossings over the drive mouths, the Hort Dr sidewalk, the loop walks to
//    the Nelson and Horticulture entrances, the AGAD service drive;
//  - the low white modular building on the west island (with its ramp);
//  - "Transformation" (Faustino Aizkorbe, 2002) at the east end of the east island: weathered dark patina slab, slot, pier,
//    stack of offset blocks with a scroll, on a light plinth inside a tan split-face block planter (open west end with
//    boulders, river-stone strip, mulch, prairie grasses, sedum, uplights, a stone tablet, Purdue lanterns on white bases);
//  - the black-and-gold street sign "AGRICULTURAL MALL DR / MARSTELLER" and the stop sign at the north-east corner.
// Everything is built at y = 0 and then draped vertex by vertex on G.terrain (ground geometry on 2 m cells aligned with the
// terrain grid); the drape is redone once on the first frame, after the neighbours have flattened their pads.
// References: reference/alt/agmall/ (Transformation photos, sources.txt), docs/alt/dorms-w.md.
import { ShapeUtils, Vector2 } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { std } from './lib/common.js';
import { makeKit, CBuf, clipRect, vnoise, rBox, xBox, vCyl, tube, blob, canvasTex } from './lib/alt-dorms-sw-kit.js';

const NOTREES = typeof location !== 'undefined' && /[?&]notrees=1/.test(location.search);
const TREE_SP = {
  oak: { trunkH: 4.6, trunkR: 0.27, forks: 6, crown: [6.2, 4.4, 6.2], cy: 8.8, clusters: 52, bark: '#3d3b38' },
  maple: { trunkH: 3.8, trunkR: 0.25, forks: 6, crown: [5.4, 4.8, 5.4], cy: 7.8, clusters: 54, bark: '#4b4845' },
  locust: { trunkH: 4.8, trunkR: 0.21, forks: 6, crown: [5.8, 3.3, 5.8], cy: 8.8, clusters: 42, bark: '#35322f' },
  linden: { trunkR: 0.24, forks: 4, bark: '#46433f' },
};

// ---------------------------------------------------------------- layout (world metres, x east, z south)
const XW = -156.5, XE = 19.8, ZS = 598;
const zN = (x) => (x < -88 ? 530.6 : 532.0 + ((x + 88) / 107.8) * 3.4); // north edge of the module
const CLEAR = [[XW, 530.6], [-88, 530.6], [-88, 532.0], [XE, zN(XE)], [XE, ZS], [XW, ZS]];
const WN = [536.8, 547.8], WS = [570.5, 582.0]; // west block drives: curb lines
const HX = [-87.0, -75.4]; // Hort Dr roadway
const en = (x) => 539.6 + ((x + 71) / 87) * 1.2, ENW = 10.3; // east block north drive: north curb, width
const es = (x) => 575.0 + ((x + 71) / 87) * 0.8, ESW = 10.2; // east block south drive
const UX = -154.9, MX = 18.1, HSX = -72.0; // University St / Marsteller / Hort Dr sidewalk centre lines
// drives as [x0, x1, zlo(x), zhi(x)]
const DRIVES = [
  [-157.2, HX[0], () => WN[0], () => WN[1]],
  [-157.2, HX[0], () => WS[0], () => WS[1]],
  [HX[1], 20.4, en, (x) => en(x) + ENW],
  [HX[1], 20.4, es, (x) => es(x) + ESW],
];
// OSM walks (ways 942297381, 301958649, 942297358, 301958656 and the loop walks south to Nelson / Horticulture)
const WALKS = [
  [2.0, [[-156.4, 532.1], [-154.8, 532.1], [-147.7, 532.3], [-129.4, 532.8], [-106.5, 533.5], [-87.0, 534.17]]],
  [2.0, [[-75.4, 534.6], [-71.2, 534.6], [-27.3, 536.1], [18.2, 537.6]]],
  [2.0, [[-87.0, 589.2], [-105.5, 588.4], [-134.5, 587.4], [-156.4, 586.7]]],
  [2.0, [[18.1, 592.6], [1.0, 592.0], [-16.3, 591.4], [-42.5, 590.6], [-59.8, 590.0], [-72.3, 589.5], [-75.4, 589.4]]],
  [1.8, [[-134.5, 587.4], [-123.8, 599.1]]],
  [1.8, [[-116.2, 599.4], [-105.5, 588.4]]],
  [1.8, [[-16.3, 591.4], [-24.2, 598.9]]],
  [1.8, [[-35.1, 598.5], [-42.5, 590.6]]],
  [1.8, [[1.0, 592.0], [1.0, 595.2], [1.2, 596.1], [2.3, 597.3], [3.5, 598.7]]],
  [1.8, [[-59.8, 590.0], [-60.0, 592.3], [-60.5, 593.3], [-63.2, 596.1], [-64.2, 597.6], [-64.6, 599.5]]],
];
// OSM trees inside the module (agmall-osm.txt), pushed off the drives
const TREES = [[11.4, 541.5], [-5.1, 589.2], [-0.9, 541.4], [-13.5, 539.9], [-22.2, 571.7], [-30.7, 569.9], [-38.5, 570.9], [-66.6, 570.9], [-51.0, 587.2], [-93.7, 585.5], [-100.7, 585.4], [-103.5, 571.3], [-114.6, 570.1], [-127.2, 570.2], [-136.6, 551.1], [-125.8, 550.8], [-117.0, 550.6], [-102.9, 550.8], [-92.4, 551.6], [-130.5, 584.4], [-124.6, 584.6], [-114.5, 585.6], [-107.7, 585.8], [-137.8, 584.1], [-145.2, 584.1], [-150.9, 569.6], [-148.8, 550.2], [-138.2, 536.4], [-127.0, 536.5], [-115.3, 537.0], [-103.2, 536.2], [-66.2, 539.9], [-55.3, 540.3], [-46.0, 540.3], [-33.2, 540.6], [-149.2, 535.2]];
const WHITE = [[-150, 560.5], [-135, 560.5], [-135, 565.3], [-150, 565.3]]; // low white modular building
// Transformation planter wall: north and south runs + the curved east end (OSM park edge)
const PW = (() => {
  const p = [[1.0, 552.4], [12.5, 552.4]];
  for (let k = 1; k < 16; k++) { const a = -Math.PI / 2 + (k / 16) * Math.PI; p.push([12.5 + 3.3 * Math.cos(a), 563.45 + 11.05 * Math.sin(a)]); }
  p.push([12.5, 574.5], [1.0, 574.5]);
  return p;
})();

// ---------------------------------------------------------------- small geometry helpers
const resample = (pts, step) => {
  const out = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]);
  }
  return out;
};
// split a polyline into the pieces with z <= zmax
const clipZ = (pts, zmax) => {
  const out = []; let cur = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], pin = p[1] <= zmax;
    if (i > 0) { const q = pts[i - 1]; if (pin !== q[1] <= zmax) { const t = (zmax - q[1]) / (p[1] - q[1]); cur.push([q[0] + (p[0] - q[0]) * t, zmax]); if (!pin) { out.push(cur); cur = []; } } }
    if (pin) cur.push(p);
  }
  if (cur.length > 1) out.push(cur);
  return out.filter((l) => l.length > 1);
};
// upward-facing triangle with planar world uvs (normal forced up)
const triUp = (buf, A, B, C, y, s, col) => {
  if ((B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) <= 0) [B, C] = [C, B];
  for (const [x, z] of [A, B, C]) { buf.p.push(x, y, z); buf.n.push(0, 1, 0); buf.uv.push(x * s, z * s); buf.c.push(...(typeof col === 'function' ? col(x, z) : col || buf.col)); }
  buf.tris++;
};
const quadUp = (buf, a, b, c, d, y, s, col) => { triUp(buf, a, b, c, y, s, col); triUp(buf, a, c, d, y, s, col); };
// polygon fill clipped to cells aligned with the 2 m terrain grid, so the drape follows the ground
const gridFill = (buf, ring, y, { cell = 2, col = null, s = 0.25 } = {}) => {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs) / cell) * cell, z0 = Math.floor(Math.min(...zs) / cell) * cell, x1 = Math.max(...xs), z1 = Math.max(...zs);
  for (let cx = x0; cx < x1; cx += cell) for (let cz = z0; cz < z1; cz += cell) {
    const poly = clipRect(ring, cx, cz, cx + cell, cz + cell); if (poly.length < 3) continue;
    const ix = ShapeUtils.triangulateShape(poly.map(([x, z]) => new Vector2(x, z)), []);
    for (const [i, j, k] of ix) triUp(buf, poly[i], poly[j], poly[k], y, s, col);
  }
};
// flat ribbon along a polyline (resampled, averaged normals), planar world uvs so overlapping walks match exactly
const strip = (buf, pts, w, y, { s = 0.33, col = null, step = 2 } = {}) => {
  const P = resample(pts, step), n = P.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    L.push([P[i][0] - dz * w / 2, P[i][1] + dx * w / 2]); R.push([P[i][0] + dz * w / 2, P[i][1] - dx * w / 2]);
  }
  for (let i = 0; i + 1 < n; i++) quadUp(buf, L[i], R[i], R[i + 1], L[i + 1], y, s, col);
};
// quad with an outward hint (any winding in), planar uvs for the patina
const oq = (buf, a, b, c, d, out, k = 0.18) => {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const P = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? [a, d, c, b] : [a, b, c, d];
  const up = Math.abs(out[1]) > 0.7;
  buf.q(P[0], P[1], P[2], P[3], 1, 1, P.map((p) => (up ? [p[0] * k, p[2] * k] : [(p[0] + p[2]) * k, p[1] * k])));
};
// lofted rectangular section stack [{x, z, hx, hz, y}] with a top cap
const loft = (buf, secs, cap = true) => {
  const ring = (s) => [[s.x - s.hx, s.z - s.hz], [s.x + s.hx, s.z - s.hz], [s.x + s.hx, s.z + s.hz], [s.x - s.hx, s.z + s.hz]];
  for (let i = 0; i + 1 < secs.length; i++) {
    const a = secs[i], b = secs[i + 1], ra = ring(a), rb = ring(b);
    for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; oq(buf, [ra[k][0], a.y, ra[k][1]], [ra[k2][0], a.y, ra[k2][1]], [rb[k2][0], b.y, rb[k2][1]], [rb[k][0], b.y, rb[k][1]], [(ra[k][0] + ra[k2][0]) / 2 - a.x, 0, (ra[k][1] + ra[k2][1]) / 2 - a.z]); }
  }
  if (cap) { const t = secs[secs.length - 1], r = ring(t); oq(buf, [r[0][0], t.y, r[0][1]], [r[1][0], t.y, r[1][1]], [r[2][0], t.y, r[2][1]], [r[3][0], t.y, r[3][1]], [0, 1, 0]); }
};
const tapered = (x, z, hx0, hz0, hx1, hz1, y0, y1, bulge = 0, n = 8, dx = 0, dz = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, b = 1 + bulge * Math.sin(Math.PI * t); return { x: x + dx * t, z: z + dz * t, hx: (hx0 + (hx1 - hx0) * t) * b, hz: (hz0 + (hz1 - hz0) * t) * b, y: y0 + (y1 - y0) * t }; });
// road fillet: pavement in the corner square (sx, sz point into the island) minus the curb quarter circle
const arcPts = (cx, cz, sx, sz, r, n = 8) => { const ox = cx + sx * r, oz = cz + sz * r, a0 = Math.atan2(-sz, 0), a1 = Math.atan2(0, -sx); let d = a1 - a0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return Array.from({ length: n + 1 }, (_, k) => [ox + r * Math.cos(a0 + (d * k) / n), oz + r * Math.sin(a0 + (d * k) / n)]); };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- canvas textures
const patinaTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#4e5249'; g.fillRect(0, 0, w, h);
  let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(${40 + R() * 12 | 0},${44 + R() * 12 | 0},${40 + R() * 10 | 0},${0.25 + R() * 0.3})`; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 70, 12 + R() * 40, R() * 3, 0, 6.283); g.fill(); }
  for (let i = 0; i < 110; i++) { const x = R() * w, y = R() * h, r = 6 + R() * 30; g.fillStyle = `rgba(${135 + R() * 30 | 0},${142 + R() * 28 | 0},${126 + R() * 20 | 0},${0.12 + R() * 0.22})`; g.beginPath(); for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283, rr = r * (0.55 + R() * 0.6); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7); } g.closePath(); g.fill(); }
  for (let i = 0; i < 50; i++) { const x = R() * w; g.strokeStyle = `rgba(150,152,138,${0.06 + R() * 0.1})`; g.lineWidth = 2 + R() * 5; g.beginPath(); g.moveTo(x, R() * h); g.lineTo(x + (R() - 0.5) * 8, R() * h); g.stroke(); } // rain streaks
});
// weathered light-grey asphalt, 4 m tile (the photos show an old, sun-bleached surface, not fresh black)
const asphTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#a19f99'; g.fillRect(0, 0, w, h);
  let s = 11; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 60; i++) { const v = R(); g.fillStyle = `rgba(${v < 0.5 ? '120,118,113' : '185,183,177'},${0.05 + R() * 0.08})`; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 90, 10 + R() * 50, R() * 3, 0, 6.283); g.fill(); }
  for (let i = 0; i < 26000; i++) { const v = 95 + R() * 110 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 5},${0.35 + R() * 0.5})`; g.fillRect(R() * w, R() * h, 1 + R() * 1.6, 1 + R() * 1.6); }
});
// split-face segmental retaining-wall block, 2 m tile: 0.2 m courses of 0.4 m units in running bond, tan with per-unit shade
const blockTex = () => canvasTex(512, 512, (g, w, h) => {
  let s = 23; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#6f6350'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 10; r++) for (let c = -1; c < 5; c++) {
    const x = c * 102.4 + (r % 2) * 51.2, y = r * 51.2, v = 0.88 + R() * 0.2;
    g.fillStyle = `rgb(${196 * v | 0},${178 * v | 0},${146 * v | 0})`; g.fillRect(x + 2, y + 2, 98.4, 47.2);
    for (let i = 0; i < 90; i++) { const u = R(); g.fillStyle = `rgba(${u < 0.5 ? '120,105,85' : '230,215,185'},${0.15 + R() * 0.25})`; g.fillRect(x + 2 + R() * 96, y + 2 + R() * 45, 2 + R() * 6, 1 + R() * 3); }
    g.fillStyle = 'rgba(255,245,225,.25)'; g.fillRect(x + 2, y + 2, 98.4, 3);
  }
});
// sign atlas 512 x 320: three 512 x 64 blades (black, gold border, white caps) + the stop sign in (0, 192)-(128, 320)
const SIGN_ROWS = ['AGRICULTURAL MALL DR', 'MARSTELLER ST', 'UNIVERSITY ST'];
const signTex = () => canvasTex(512, 320, (g) => {
  g.clearRect(0, 0, 512, 320);
  SIGN_ROWS.forEach((t, r) => {
    const y = r * 64; g.fillStyle = '#121212'; g.fillRect(0, y, 512, 64); g.strokeStyle = '#c9a54a'; g.lineWidth = 4; g.strokeRect(6, y + 6, 500, 52);
    g.fillStyle = '#f4f4f0'; g.font = 'bold 36px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, y + 34, 470);
  });
  const oct = (r, c) => { g.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + (k / 4) * Math.PI; g.lineTo(64 + Math.cos(a) * r, 256 + Math.sin(a) * r); } g.closePath(); g.fillStyle = c; g.fill(); };
  oct(63, '#f2f2f2'); oct(57, '#b8141c');
  g.fillStyle = '#f6f6f6'; g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 64, 258);
}, { repeat: false });

// ---------------------------------------------------------------- build
export async function build(G) {
  const T = G?.terrain || null, hAt = (x, z) => (T ? T.heightAt(x, z) : 0);
  const K = makeKit(4507), B = K.B, R = K.R;
  B.patina = new CBuf(std({ map: patinaTex(), roughness: 0.8, metalness: 0.05, vertexColors: true }));
  B.road = new CBuf(std({ map: asphTex(), roughness: 0.95, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  B.block = new CBuf(std({ map: blockTex(), roughness: 0.95, vertexColors: true }));
  B.sign = new CBuf(std({ map: signTex(), roughness: 0.45, metalness: 0.1, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const solids = [];
  const wroad = (x, z) => { const p = hash(Math.floor(x / 4.6), Math.floor(z / 3.7)), v = (0.9 + 0.12 * vnoise(x / 6, z / 6)) * (0.95 + 0.08 * p); return [v, v, 0.99 * v]; };
  const wwalk = (x, z) => { const v = 0.95 + 0.08 * vnoise(x / 3, z / 3 + 7); return [1.0 * v, 0.99 * v, 0.96 * v]; };
  const inRoad = (x, z, m = 0) => DRIVES.some(([x0, x1, lo, hi]) => x >= x0 && x <= x1 && z > lo(x) - m && z < hi(x) + m) || (x > HX[0] - m && x < HX[1] + m);

  // ---------------------------------------------------------------- trees (first: the lawn shades under their crowns)
  const tl = [];
  for (let [x, z] of TREES) {
    for (const [x0, x1, lo, hi] of DRIVES) if (x >= x0 && x <= x1 && z > lo(x) - 1.2 && z < hi(x) + 1.2) z = z - lo(x) < hi(x) - z ? lo(x) - 1.2 : hi(x) + 1.2;
    const h = hash(x, z), sp = h < 0.4 ? 'locust' : h < 0.7 ? 'maple' : h < 0.9 ? 'oak' : 'linden', sc = 0.66 + hash(z, x) * 0.24;
    tl.push({ x, z, y: hAt(x, z), sp, scale: sc }); K._treePts.push([x, z, 6.2 * sc]);
    const o = Array.from({ length: 8 }, (_, k) => [x + Math.cos((k / 8) * 6.283) * 0.4, z + Math.sin((k / 8) * 6.283) * 0.4]);
    solids.push({ poly: o, top: hAt(x, z) + 4, surface: 'wood' });
  }

  // ---------------------------------------------------------------- ground: lawn, drives, fillets, walks
  K.lawnPoly(CLEAR, { y: 0.03, cell: 2 });
  for (const [x0, x1, lo, hi] of DRIVES) gridFill(B.road, [[x0, lo(x0)], [x1, lo(x1)], [x1, hi(x1)], [x0, hi(x0)]], 0.06, { col: wroad, s: 0.25 });
  gridFill(B.road, [[HX[0], 531.4], [HX[1], 531.4], [HX[1], 598.3], [-85.0, 598.3], [-85.0, 592.6], [HX[0], 590.8]], 0.06, { col: wroad, s: 0.25 }); // Hort Dr: narrows to -85.0..-75.4 south of the mall's south walk crossing (tree lawn x -90..-85), matching nelson.js
  gridFill(B.road, [[-30.3, zN(-30.3) - 0.3], [-24.3, zN(-24.3) - 0.3], [-24.3, en(-24.3)], [-30.3, en(-30.3)]], 0.06, { col: wroad, s: 0.25 }); // AGAD service drive
  const FIL = [[HX[0], WN[0], -1, -1, 3], [HX[0], WN[1], -1, 1, 4.5], [HX[0], WS[0], -1, -1, 4.5], [HX[0], WS[1], -1, 1, 3],
    [HX[1], en(HX[1]), 1, -1, 3], [HX[1], en(HX[1]) + ENW, 1, 1, 3], [HX[1], es(HX[1]), 1, -1, 3], [HX[1], es(HX[1]) + ESW, 1, 1, 3],
    [-153.2, WN[1], 1, 1, 2.5], [-153.2, WS[0], 1, -1, 2.5]];
  for (const [cx, cz, sx, sz, r] of FIL) gridFill(B.road, [[cx, cz], ...arcPts(cx, cz, sx, sz, r)], 0.06, { col: wroad, s: 0.25 });
  // walks
  for (const [w, pts] of WALKS) for (const l of clipZ(pts, ZS + 0.3)) strip(B.conc, l, w, 0.085, { col: wwalk });
  const side = (x, w, spans) => { for (const [z0, z1] of spans) gridFill(B.conc, [[x - w / 2, z0], [x + w / 2, z0], [x + w / 2, z1], [x - w / 2, z1]], 0.085, { col: wwalk, s: 0.33 }); };
  side(UX, 3.0, [[530.3, WN[0]], [WN[1], WS[0]], [WS[1], ZS + 0.3]]);
  side(MX, 2.4, [[zN(MX) - 0.3, en(MX)], [en(MX) + ENW, es(MX)], [es(MX) + ESW, ZS + 0.3]]);
  side(HSX, 2.4, [[531.6, en(HSX)], [en(HSX) + ENW, es(HSX)], [es(HSX) + ESW, ZS + 0.3]]);

  // ---------------------------------------------------------------- paint: crack sealant, continental crossings, parking ticks
  const DK = [0.09, 0.09, 0.09], WH = [1, 1, 1];
  const seal = (a, b, amp = 0.07) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.ceil(L / 0.5)), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, pts = [];
    for (let k = 0; k <= n; k++) { const t = k / n, w = (vnoise(a[0] * 0.7 + t * L * 0.9, a[1] * 0.7) - 0.5) * 2 * amp; pts.push([a[0] + (b[0] - a[0]) * t + nx * w, a[1] + (b[1] - a[1]) * t + nz * w]); }
    strip(B.paint, pts, 0.05, 0.072, { col: DK, step: 0.6 });
  };
  for (const [x0, x1, lo, hi] of DRIVES) {
    const xa = Math.max(x0, XW), xb = Math.min(x1, XE);
    for (let x = xa + 2.3; x < xb; x += 4.6) if (R() < 0.35) { const z0 = lo(x), z1 = hi(x); const m = R() < 0.5 ? (z0 + z1) / 2 : z1; seal([x + (R() - 0.5) * 1.5, z0 + 0.1], [x + (R() - 0.5) * 1.5, m - 0.05], 0.3); if (R() < 0.6) seal([x, m], [x + (R() - 0.5) * 2, z1 - 0.1], 0.3); }
    for (const f of [0.5, 0.25, 0.75]) for (let x = xa; x < xb - 4.6; x += 4.6) if (R() < (f === 0.5 ? 0.8 : 0.4)) { const z = (q) => lo(q) + (hi(q) - lo(q)) * f; seal([x, z(x)], [x + 4.6, z(x + 4.6)], 0.22); }
    for (let k = 0; k < 6; k++) { const x = xa + R() * (xb - xa - 6), z = lo(x) + 1 + R() * (hi(x) - lo(x) - 2); seal([x, z], [x + 2 + R() * 4, z + (R() - 0.5) * 3], 0.2); }
  }
  for (let z = 532.5; z < ZS - 1; z += 4.6) if (R() < 0.35) { const z2 = z + (R() - 0.5) * 2; seal([(z > 590.5 ? -85.0 : HX[0]) + 0.1, z], [HX[1] - 0.1, z2], 0.3); }
  seal([(HX[0] + HX[1]) / 2, 532], [(HX[0] + HX[1]) / 2, 597.5]);
  const zebra = (x, z0, z1) => { for (let z = z0 + 0.45; z + 0.5 < z1 - 0.2; z += 1.1) quadUp(B.paint, [x - 1.5, z], [x + 1.5, z], [x + 1.5, z + 0.5], [x - 1.5, z + 0.5], 0.075, 1, WH); };
  zebra(UX, WN[0], WN[1]); zebra(UX, WS[0], WS[1]); zebra(MX, en(MX), en(MX) + ENW); zebra(MX - 0.4, es(MX - 0.4), es(MX - 0.4) + ESW);

  // ---------------------------------------------------------------- curbs (yellow returns at Hort Dr)
  const curb = (pts, buf = B.pre, h = 0.17) => { const P = resample(pts, 3); for (let i = 0; i + 1 < P.length; i++) { const [x0, z0] = P[i], [x1, z1] = P[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-3) continue; rBox(buf, (x0 + x1) / 2, (z0 + z1) / 2, L / 2 + 0.03, 0.08, -Math.atan2(z1 - z0, x1 - x0), 0, h, 1, buf === B.pre ? [1.02, 1.01, 0.98] : undefined); } };
  const fil = (i) => arcPts(...FIL[i]);
  const rev = (a) => a.slice().reverse();
  curb([[-156.3, WN[0]], fil(0)[0]]); curb(fil(0), B.yellow); curb([fil(0).at(-1), [HX[0], 531.6]]);
  curb(rev(fil(8))); curb([fil(8)[0], fil(1)[0]]); curb(fil(1), B.yellow); curb([fil(1).at(-1), fil(2).at(-1)]); curb(rev(fil(2)), B.yellow); curb([fil(2)[0], fil(9)[0]]); curb(fil(9));
  curb([[-156.3, WS[1]], fil(3)[0]]); curb(fil(3), B.yellow); curb([fil(3).at(-1), [HX[0], 590.8], [-85.0, 592.6], [-85.0, ZS + 0.3]]);
  curb([[HX[1], 531.6], fil(4).at(-1)]); curb(rev(fil(4)), B.yellow); curb([fil(4)[0], [-30.6, en(-30.6)]]); curb([[-24.0, en(-24.0)], [20.3, en(20.3)]]);
  curb([[-30.6, en(-30.6)], [-30.6, en(-30.6) - 0.6]]); curb([[-24.0, en(-24.0)], [-24.0, en(-24.0) - 0.6]]);
  curb([[20.3, en(20.3) + ENW], fil(5)[0]]); curb(fil(5), B.yellow); curb([fil(5).at(-1), fil(6).at(-1)]); curb(rev(fil(6)), B.yellow); curb([fil(6)[0], [20.3, es(20.3)]]);
  curb([[20.3, es(20.3) + ESW], fil(7)[0]]); curb(fil(7), B.yellow); curb([fil(7).at(-1), [HX[1], ZS + 0.3]]);

  // ---------------------------------------------------------------- parallel parking: T ticks + cars
  const COLS = [[0.85, 0.85, 0.86], [0.12, 0.12, 0.13], [0.55, 0.57, 0.6], [0.5, 0.06, 0.06], [0.15, 0.2, 0.35], [0.9, 0.9, 0.88], [0.3, 0.32, 0.33], [0.62, 0.6, 0.55], [0.22, 0.3, 0.24]];
  const cars = [];
  const row = (x0, x1, line, dir, skip = []) => { // dir: +1 = parking south of the curb line, -1 = north
    const a = Math.atan((line(x1) - line(x0)) / (x1 - x0)), heading = dir > 0 ? a + Math.PI : a, S = 6.7;
    for (let x = x0; x <= x1 + 0.01; x += S) { const z = line(x); quadUp(B.paint, [x - 0.05, z], [x + 0.05, z], [x + 0.05, z + dir * 2.4], [x - 0.05, z + dir * 2.4], 0.075, 1, WH); quadUp(B.paint, [x - 0.45, z + dir * 2.35], [x + 0.45, z + dir * 2.35], [x + 0.45, z + dir * 2.45], [x - 0.45, z + dir * 2.45], 0.075, 1, WH); }
    for (let x = x0 + S / 2; x < x1; x += S) { if (skip.some(([s0, s1]) => x > s0 && x < s1) || R() > 0.8) continue; const cx = x + (R() - 0.5) * 0.8, cz = line(cx) + dir * (1.15 + R() * 0.15); cars.push([cx, cz, heading + (R() - 0.5) * 0.02, COLS[R() * COLS.length | 0]]); }
  };
  row(-150.5, -96.9, () => WN[0], 1); row(-150.5, -96.9, () => WN[1], -1);
  row(-150.5, -96.9, () => WS[0], 1); row(-150.5, -96.9, () => WS[1], -1);
  row(-66.0, 11.7, en, 1, [[-33, -21]]); row(-66.0, 11.7, (x) => en(x) + ENW, -1);
  row(-66.0, 11.7, es, 1); row(-66.0, 11.7, (x) => es(x) + ESW, -1);
  for (const [x, z, h, col] of cars) {
    K.car(x, z, h, col);
    const c = Math.cos(h), s = Math.sin(h), P = (u, v) => [x + c * u - s * v, z + s * u + c * v];
    solids.push({ poly: [P(-2.3, -0.9), P(2.3, -0.9), P(2.3, 0.9), P(-2.3, 0.9)], top: hAt(x, z) + 1.45, surface: 'metal' });
  }

  // ---------------------------------------------------------------- lamps along the walks (Purdue post lanterns)
  const lampAt = [];
  for (let x = -148; x < -90; x += 28) lampAt.push([x, 535.4], [x + 14, 584.4]);
  for (let x = -62; x < 0; x += 28) lampAt.push([x, en(x) - 1.6], [x + 14, es(x + 14) + ESW + 1.7]);
  for (const [x, z] of lampAt) if (!K._treePts.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 3.2) && !inRoad(x, z, 0.5)) K.lamp(x, z);

  // ---------------------------------------------------------------- white modular building on the west island
  {
    const [x0, z0] = WHITE[0], [x1, z1] = WHITE[2];
    rBox(B.dark, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 - 0.1, (z1 - z0) / 2 - 0.1, 0, 0, 0.62, 1, [0.75, 0.75, 0.75]); // skirting
    rBox(B.metal, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, 0.6, 3.0, 1, [1.12, 1.12, 1.1]);
    rBox(B.roof, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + 0.12, (z1 - z0) / 2 + 0.12, 0, 3.0, 3.16, 1, [1.18, 1.18, 1.16]);
    for (const z of [z0 - 0.03, z1 + 0.03]) for (let x = x0 + 1.6; x < x1 - 1; x += 2.9) { if (z < 562 && Math.abs(x - -140.8) < 1.6) continue; rBox(B.wfr, x, z, 0.62, 0.03, 0, 1.45, 2.45, 1); rBox(B.glass, x, z + (z < 562 ? -0.02 : 0.02), 0.55, 0.02, 0, 1.52, 2.38, 1, [0.6, 0.6, 0.65]); }
    rBox(B.wfr, -140.8, z0 - 0.03, 0.55, 0.04, 0, 0.6, 2.75, 1); rBox(B.dark, -140.8, z0 - 0.06, 0.47, 0.03, 0, 0.62, 2.7, 1, [0.8, 0.8, 0.82]); // door
    // landing + ramp running west along the north wall, railings
    rBox(B.alum, -140.8, 559.5, 1.2, 0.95, 0, 0.5, 0.6, 1); for (const [x, z] of [[-139.7, 558.6], [-141.9, 558.6], [-139.7, 560.4]]) vCyl(B.alum, x, z, 0.05, 0, 0.6, 6);
    const rp = [[-149.5, 558.7], [-142.0, 558.7], [-142.0, 559.9], [-149.5, 559.9]], ry = (x) => 0.04 + ((x + 149.5) / 7.5) * 0.56;
    B.alum.q([rp[0][0], ry(rp[0][0]), rp[0][1]], [rp[1][0], ry(rp[1][0]), rp[1][1]], [rp[2][0], ry(rp[2][0]), rp[2][1]], [rp[3][0], ry(rp[3][0]), rp[3][1]], 0.5, 0.5);
    for (const z of [558.65, 559.95]) { tube(B.alum, [-149.5, 0.95, z], [-142.0, 1.5, z], 0.025, 6); for (let x = -149.5; x <= -141.9; x += 1.5) tube(B.alum, [x, ry(x), z], [x, ry(x) + 0.92, z], 0.02, 5); }
    tube(B.alum, [-142.0, 1.5, 558.65], [-139.6, 1.5, 558.65], 0.025, 6); tube(B.alum, [-139.6, 1.5, 558.65], [-139.6, 1.5, 560.4], 0.025, 6);
    solids.push({ poly: WHITE, top: hAt(-142.5, 562.9) + 3.16 });
  }

  // ---------------------------------------------------------------- Transformation (Aizkorbe, 2002) and its planter
  {
    const P = B.patina;
    // tan split-face block wall with a cap, river-stone strip outside it, mulch inside
    const tan = [1.06, 0.9, 0.7]; B.lime.col = tan;
    const wall = resample(PW, 1.6); K.lowWall(wall, 0.6, 0.35, B.block, B.block); B.lime.col = [1, 1, 1];
    const outer = PW.map(([x, z], i) => { const a = PW[Math.max(0, i - 1)], b = PW[Math.min(PW.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [x + (dz / l) * 0.78, z - (dx / l) * 0.78]; });
    const stone = (x, z) => { const v = 0.72 + 0.35 * vnoise(x * 3.1, z * 3.1) + 0.12 * hash(Math.floor(x * 6), Math.floor(z * 6)); return [v, v * 0.98, v * 0.95]; };
    strip(B.gravel, [[0.4, outer[0][1]], ...outer, [0.4, outer.at(-1)[1]]].reverse(), 1.1, 0.09, { col: stone, step: 1, s: 1 });
    const inner = [[1.0, 552.6], ...PW.slice(1, -1).map(([x, z]) => [x - (x - 8) * 0.03, z - (z - 563.45) * 0.03]), [1.0, 574.3]];
    gridFill(B.mulch, inner, 0.5, { col: (x, z) => { const v = 0.85 + 0.25 * vnoise(x / 2, z / 2); return [v, v, v]; }, s: 0.5 });
    solids.push({ poly: PW, top: hAt(8, 563.45) + 0.7 });
    // boulders at the open west end
    for (let k = 0; k < 9; k++) { const z = 553.6 + k * 2.5 + (R() - 0.5), r = 0.45 + R() * 0.4; blob(B.lime, [1.4 + R() * 1.6, 0.35 + r * 0.4, z], r * 1.2, r * 0.8, r, R, [0.72, 0.7, 0.64]); }
    // plinth
    rBox(B.pre, 10.5, 563.75, 2.5, 2.75, 0, 0.3, 0.92, 0.5, [1.08, 1.07, 1.03]);
    // main slab (south): tapered, convex, notched ears and two cubes projecting west
    loft(P, tapered(11.0, 563.0, 0.7, 1.1, 0.55, 0.75, 0.92, 10.0, 0.07, 10));
    rBox(P, 11.0, 562.45, 0.5, 0.33, 0, 10.0, 10.6, 0.45); rBox(P, 11.0, 563.5, 0.5, 0.25, 0, 10.0, 10.45, 0.45);
    rBox(P, 10.15, 562.7, 0.38, 0.38, 0, 8.6, 9.36, 0.45); rBox(P, 9.95, 563.3, 0.36, 0.36, 0, 9.36, 10.06, 0.45);
    // slot (0.35 m), then the pier (north) with a rounded top
    loft(P, [...tapered(11.0, 565.35, 0.72, 0.9, 0.68, 0.86, 0.92, 5.0, 0.04, 5), { x: 11.0, z: 565.35, hx: 0.6, hz: 0.78, y: 5.18 }, { x: 11.0, z: 565.35, hx: 0.4, hz: 0.55, y: 5.3 }]);
    // stack of offset blocks above the pier, projecting north / east
    loft(P, tapered(11.15, 565.7, 0.7, 0.9, 0.7, 0.9, 5.05, 6.25, 0.02, 2));
    loft(P, tapered(11.4, 566.1, 0.68, 0.88, 0.68, 0.88, 6.25, 7.35, 0.02, 2));
    loft(P, tapered(11.65, 566.6, 0.65, 0.85, 0.65, 0.85, 7.35, 8.35, 0.02, 2));
    // scroll: a curled band (axis along x) overhanging north
    {
      const xa = 11.0, xb = 12.3, zc = 567.45, yc = 8.75, th = 0.3, N = 18;
      const pt = (i, r0) => { const a = -Math.PI / 2 + (i / N) * Math.PI * 1.7, r = (0.85 - 0.3 * (i / N)) - r0; return [zc + r * Math.sin(a), yc + r * Math.cos(a), Math.sin(a), Math.cos(a)]; };
      for (let i = 0; i < N; i++) {
        const o0 = pt(i, 0), o1 = pt(i + 1, 0), i0 = pt(i, th), i1 = pt(i + 1, th);
        oq(P, [xa, o0[1], o0[0]], [xb, o0[1], o0[0]], [xb, o1[1], o1[0]], [xa, o1[1], o1[0]], [0, o0[3], o0[2]]);
        oq(P, [xa, i0[1], i0[0]], [xb, i0[1], i0[0]], [xb, i1[1], i1[0]], [xa, i1[1], i1[0]], [0, -i0[3], -i0[2]]);
        for (const [x, s] of [[xa, -1], [xb, 1]]) oq(P, [x, o0[1], o0[0]], [x, o1[1], o1[0]], [x, i1[1], i1[0]], [x, i0[1], i0[0]], [s, 0, 0]);
      }
      const e = pt(N, 0), f = pt(N, th); oq(P, [xa, e[1], e[0]], [xb, e[1], e[0]], [xb, f[1], f[0]], [xa, f[1], f[0]], [0, -e[2], e[3]]);
    }
    solids.push({ poly: [[10.2, 561.8], [11.9, 561.8], [11.9, 566.3], [10.2, 566.3]], top: hAt(11, 564) + 10.6 });
    // shrub ring round the plinth, prairie grasses, sedum, uplights, the tablet
    for (let k = 0; k < 26; k++) { const a = (k / 26) * 6.283, x = 10.5 + Math.cos(a) * 3.6, z = 563.75 + Math.sin(a) * 3.9, r = 0.35 + R() * 0.25; blob(R() < 0.6 ? B.shrub : B.shrub2, [x, 0.5 + r * 0.55, z], r, r * 0.75, r, R); }
    const blades = (x, z, n, hgt, buf, col) => { for (let k = 0; k < n; k++) { const a = R() * 6.283, l = 0.05 + R() * 0.25, h = hgt * (0.7 + R() * 0.5), tx = x + Math.cos(a) * (l + 0.25), tz = z + Math.sin(a) * (l + 0.25), px = -Math.sin(a) * 0.05, pz = Math.cos(a) * 0.05; buf.tri([x - px, 0.5, z - pz], [x + px, 0.5, z + pz], [tx, 0.5 + h, tz], [0, 0], [1, 0], [0.5, 1], col); } };
    for (let k = 0; k < 110; k++) {
      const x = 2.6 + R() * 12.5, z = 553.2 + R() * 20.6;
      if (Math.abs(x - 10.5) < 3.4 && Math.abs(z - 563.75) < 3.7) continue;
      if (x > 12.5 && ((x - 12.5) / 3.0) ** 2 + ((z - 563.45) / 10.6) ** 2 > 1) continue;
      if (R() < 0.7) blades(x, z, 9, 0.9 + R() * 0.6, R() < 0.55 ? B.straw : B.shrub2, R() < 0.5 ? [1, 1, 1] : [0.85, 0.9, 0.7]);
      else blob(B.shrub2, [x, 0.56, z], 0.45, 0.13, 0.45, R, [1.15, 0.85, 0.8]); // sedum
    }
    for (const [x, z] of [[7.6, 560.6], [13.4, 560.6], [7.6, 566.9], [13.4, 566.9]]) { vCyl(B.black, x, z, 0.12, 0.5, 0.72, 8); vCyl(B.lamp, x, z, 0.09, 0.72, 0.74, 8); }
    rBox(B.lime, 13.9, 563.75, 0.1, 0.48, 0, 0.5, 1.12, 1, [1.12, 1.12, 1.1]);
    // Purdue lanterns on white round bases at the planter corners
    for (const [x, z] of [[0.4, 551.9], [0.4, 575.0], [14.6, 553.2], [14.6, 573.7]]) {
      vCyl(B.pre, x, z, 0.36, 0, 0.55, 14, [1.15, 1.15, 1.13]); vCyl(B.pre, x, z, 0.3, 0.55, 0.62, 14, [1.15, 1.15, 1.13]);
      vCyl(B.black, x, z, 0.07, 0.62, 3.45, 8); vCyl(B.black, x, z, 0.15, 3.45, 3.55, 8); vCyl(B.lamp, x, z, 0.17, 3.55, 4.1, 8, undefined, 0.2); vCyl(B.black, x, z, 0.22, 4.1, 4.2, 8, undefined, 0.06); vCyl(B.black, x, z, 0.03, 4.2, 4.35, 4);
    }
  }

  // ---------------------------------------------------------------- street signs (black blades, gold border) and the stop sign
  const blade = (cx, cz, dx, dz, y, row) => {
    const L = 1.6, H = 0.2, v1 = 1 - (row * 64) / 320, v0 = 1 - (row * 64 + 64) / 320;
    rBox(B.black, cx, cz, L / 2 + 0.01, 0.008, -Math.atan2(dz, dx), y - 0.005, y + H + 0.005, 1);
    for (const sgn of [1, -1]) {
      const nx = -dz * sgn, nz = dx * sgn, rx = nz, rz = -nx, p = (u) => [cx + rx * (u - 0.5) * L + nx * 0.012, cz + rz * (u - 0.5) * L + nz * 0.012];
      const a = p(0), b = p(1); B.sign.q([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + H, b[1]], [a[0], y + H, a[1]], 1, 1, [[0, v0], [1, v0], [1, v1], [0, v1]]);
    }
  };
  const post = (x, z, h) => { vCyl(B.black, x, z, 0.05, 0, h, 8); vCyl(B.black, x, z, 0.065, h, h + 0.05, 8); };
  post(17.6, 539.4, 3.25); blade(17.6, 539.4, 1, 0, 2.78, 0); blade(17.6, 539.4, 0, 1, 3.02, 1);
  post(-153.6, 535.7, 3.25); blade(-153.6, 535.7, 1, 0, 2.78, 0); blade(-153.6, 535.7, 0, 1, 3.02, 2); // by analogy with the Marsteller corner
  {
    const x = 16.6, z = 539.7, y = 2.15, r = 0.38; vCyl(B.steel, x, z, 0.035, 0, 2.6, 6);
    for (let k = 0; k < 8; k++) {
      const a0 = Math.PI / 8 + (k / 4) * Math.PI, a1 = a0 + Math.PI / 4, U = (a) => [Math.cos(a), Math.sin(a)];
      const [c0, s0] = U(a0), [c1, s1] = U(a1), uv = (c, s) => [(64 + c * 63) / 512, 1 - (256 + s * 63) / 320];
      // face west (normal -x): canvas x -> world +z (viewer's right looking east), canvas y -> down
      B.sign.tri([x - 0.075, y, z], [x - 0.075, y - s0 * r, z + c0 * r], [x - 0.075, y - s1 * r, z + c1 * r], uv(0, 0), uv(c0, s0), uv(c1, s1));
      B.steel.tri([x - 0.038, y, z], [x - 0.038, y - s1 * r, z + c1 * r], [x - 0.038, y - s0 * r, z + c0 * r], [0, 0], [0, 0], [0, 0]);
    }
  }

  // ---------------------------------------------------------------- far LOD (beyond 300 m from the centre): coarse ground, cars, sculpture
  {
    const FL = K.farMat('lawn', std({ color: 0x7f9a58, roughness: 1, vertexColors: true }));
    const FR = K.farMat('road', std({ color: 0xbdb9b0, roughness: 0.95, vertexColors: true }));
    const FC = K.farMat('car', std({ color: 0xffffff, roughness: 0.5, metalness: 0.3, vertexColors: true }));
    const FP = K.farMat('patina', B.patina.mat);
    gridFill(FL, CLEAR, 0.15, { cell: 8, col: [1, 1, 1] });
    for (const [x0, x1, lo, hi] of DRIVES) gridFill(FR, [[x0, lo(x0)], [x1, lo(x1)], [x1, hi(x1)], [x0, hi(x0)]], 0.2, { cell: 8, col: [1, 1, 1] });
    gridFill(FR, [[HX[0], 531.4], [HX[1], 531.4], [HX[1], 598.3], [HX[0], 598.3]], 0.2, { cell: 8, col: [1, 1, 1] });
    for (const [w, pts] of WALKS.slice(0, 4)) strip(FR, pts, w, 0.22, { col: [1.08, 1.08, 1.06], step: 8 });
    for (const [x, z, h, col] of cars) { const c = Math.cos(h), s = Math.sin(h), Pp = (u, v) => [x + c * u - s * v, z + s * u + c * v]; xBox(FC, [Pp(-2.2, -0.85), Pp(2.2, -0.85), Pp(2.2, 0.85), Pp(-2.2, 0.85)], 0.25, 1.35, 1, col); }
    xBox(FC, WHITE, 0, 3.16, 1, [1, 1, 1]);
    xBox(FC, [[1, 552.4], [15.4, 552.4], [15.4, 574.5], [1, 574.5]], 0, 0.7, 1, [0.75, 0.65, 0.5]);
    rBox(FP, 11.0, 563.0, 0.65, 1.0, 0, 0, 10.4, 0.45); rBox(FP, 11.0, 565.35, 0.7, 0.9, 0, 0, 5.2, 0.45); rBox(FP, 11.4, 566.3, 0.7, 1.1, 0, 5.2, 9.3, 0.45);
  }

  // ---------------------------------------------------------------- assemble, drape on the terrain
  const trees = NOTREES ? null : buildWalkTrees({ species: TREE_SP, trees: tl });
  const yaw = Math.atan2(-(11 - -30), -(564 - 563));
  const h = K.finish({ id: 'ag-mall', G: {}, baseY: 0, C: [-68, 565], FAR: 300, trees, solids, clear: [CLEAR], view: { x: -30, z: 563, yaw }, extra: { cars: cars.length } });
  const meshes = [];
  h.group.children.slice(0, 2).forEach((g) => g.traverse((m) => { if (m.isMesh) meshes.push(m); }));
  const drape = (first) => {
    for (const m of meshes) {
      const a = m.geometry.attributes.position, p = a.array, hs = (m.userData.hs ??= new Float32Array(a.count)); let moved = false;
      for (let i = 0; i < a.count; i++) { const y = hAt(p[i * 3], p[i * 3 + 2]), d = y - hs[i]; if (first || Math.abs(d) > 0.002) { p[i * 3 + 1] += d; hs[i] = y; moved = true; } }
      if (moved) { a.needsUpdate = true; m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); }
    }
  };
  if (T) drape(true);
  let redone = !T;
  h.update = () => { if (!redone) { redone = true; drape(false); } };
  return h;
}
