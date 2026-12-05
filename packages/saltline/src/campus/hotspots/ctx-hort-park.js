// Purdue Horticulture Park (team context): the 25-acre arboretum west of McCormick Rd, between the Cattail Trail crossing and the
// First United Methodist woods. Layout from OSM (park way/584496863, Todd's Creek ways 1101856220 + culvert 1191944278 + 1191944277,
// cycleway 882181969, unpaved footway 1088309783, track 1088309784, gravel service roads 5329462/5329463/5329465, wood 1208103811,
// baseball pitch 301832674, parking 1088309782 and the lot aisles 911995357/8). The restoration after Purdue Landscape Architecture's
// description: Todd's Creek moved into the south of the park as a meandering natural stream inside a 70 ft (~21 m) riparian corridor,
// sedge and rush shelves along the water, a native meadow beyond them, boardwalk overlooks, bird and bat houses, signage.
// The zone draws the lawn, the paths and the mapped arboretum trees; this module adds the creek (water ribbon, mud banks, riprap,
// culvert headwalls under the gravel road), the riparian planting, two overlook decks with interpretive panels, genus groves of young
// collection trees on the open lawn (no colliders until the audit re-runs), benches, bird/bat houses and the McCormick Rd sign.
// Deferred and terrain-aware; plants instanced per kind and streamed from 96 m cells, structures merged per material.
import { BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inPoly, distSeg, tex } from './lib/common.js';
import { auxCamera, buildWalkTrees } from '../env/trees.js';
import { Cells, GEO, Kit, bench, faceYaw, groundOf, hash2, mat, monumentSign, plantMat, yawTo } from './lib/ctx-kit.js';

const ID = 'horticulture-park';
export const lod = { defer: true, centre: [-1640, 110], radius: 270, buildAt: 420, hide: 460, replaces: [], clear: [] };

// ---------------------------------------------------------------- OSM (projected: x = (lon + 86.91406754) * 84666.5, z = -(lat - 40.42728706) * 111195.1)
const PARK = [[-1866, 305], [-1869, -108], [-1824, -107], [-1823, -68], [-1738, -68], [-1704, -81], [-1426, -97], [-1413, -14], [-1409, 39], [-1409, 126], [-1560, 127], [-1561, 213], [-1596, 213], [-1595, 186], [-1681, 186], [-1682, 322], [-1859, 323]];
const CREEK_A = [[-1445, -100], [-1452, -72], [-1452, -59], [-1446, -40], [-1449, -15], [-1446, 8], [-1444, 39], [-1445, 44], [-1449, 49], [-1455, 52], [-1460, 57], [-1470, 68], [-1474, 73], [-1480, 77], [-1486, 79], [-1493, 78], [-1503, 76], [-1510, 75], [-1517, 75], [-1537, 81], [-1547, 84], [-1554, 84], [-1559, 84], [-1567, 82], [-1573, 81], [-1578, 82], [-1586, 86], [-1600, 95], [-1607, 99], [-1610, 105], [-1610, 112], [-1613, 121], [-1620, 127], [-1628, 128], [-1636, 125], [-1645, 123], [-1653, 123], [-1660, 125], [-1669, 126], [-1675, 125]];
const CREEK_B = [[-1688, 121], [-1695, 120], [-1703, 120], [-1709, 124], [-1712, 127], [-1713, 132], [-1713, 137], [-1711, 141], [-1702, 148], [-1697, 152], [-1694, 156], [-1694, 160], [-1697, 166], [-1707, 182], [-1716, 195], [-1726, 204], [-1733, 209], [-1735, 218], [-1734, 229], [-1734, 242], [-1737, 255], [-1740, 261], [-1744, 263], [-1752, 260], [-1756, 254], [-1762, 251], [-1770, 253], [-1778, 261], [-1782, 270], [-1783, 276], [-1780, 285], [-1780, 292], [-1782, 295], [-1797, 306], [-1821, 317], [-1836, 319], [-1863, 317]];
const CYCLE = [[-1412, -22], [-1425, -20], [-1429, -18], [-1431, -14], [-1432, -7], [-1434, 4], [-1436, 8], [-1441, 13], [-1451, 17], [-1453, 19], [-1453, 23], [-1453, 33], [-1454, 37], [-1457, 41], [-1464, 46], [-1469, 51], [-1479, 63], [-1484, 66], [-1489, 67], [-1501, 66], [-1509, 65], [-1517, 65], [-1525, 67], [-1543, 73], [-1548, 74], [-1553, 74], [-1566, 72], [-1572, 71], [-1577, 72], [-1594, 79], [-1609, 87], [-1613, 91], [-1616, 95], [-1620, 103], [-1622, 109], [-1625, 112], [-1631, 114], [-1638, 114], [-1657, 112], [-1661, 112], [-1674, 113], [-1677, 113], [-1681, 112], [-1685, 111], [-1692, 110], [-1699, 110], [-1711, 111], [-1719, 113], [-1723, 116], [-1726, 121], [-1727, 126], [-1727, 132], [-1722, 151], [-1719, 165], [-1718, 170], [-1719, 176], [-1724, 183], [-1747, 201], [-1749, 204], [-1777, 235], [-1781, 241], [-1794, 268], [-1800, 276], [-1807, 283], [-1837, 302], [-1848, 307], [-1858, 310], [-1868, 310]];
const WAYS = [ // [pts, half width incl. a margin]: everything the planting keeps off
  [CYCLE, 1.0],
  [[[-1453, 23], [-1477, 9], [-1492, -27], [-1479, -63], [-1464, -84], [-1485, -96], [-1501, -104], [-1512, -107], [-1536, -99], [-1558, -83], [-1589, -71], [-1598, -62], [-1600, -45]], 0.9],
  [[[-1675, -18], [-1666, -23], [-1656, -26], [-1645, -27], [-1621, -25], [-1615, -27], [-1608, -29], [-1603, -36], [-1601, -41], [-1600, -45]], 1.6],
  [[[-1673, -71], [-1675, -18], [-1678, 6], [-1679, 94], [-1681, 105], [-1681, 112], [-1678, 193], [-1677, 230], [-1678, 301], [-1678, 328]], 2.6],
  [[[-1717, -10], [-1713, -14], [-1707, -14], [-1700, -12], [-1678, 6]], 2.4],
  [[[-1681, 105], [-1692, 104], [-1700, 104], [-1719, 105], [-1736, 106], [-1774, 103], [-1789, 101], [-1798, 100], [-1805, 101], [-1814, 104], [-1825, 107], [-1845, 118], [-1850, 122], [-1857, 135], [-1861, 144], [-1863, 161], [-1863, 202], [-1857, 215], [-1851, 220], [-1844, 222], [-1807, 222]], 2.2],
  [[[-1400, 45], [-1414, 46], [-1419, 43], [-1429, 28], [-1432, -7], [-1435, -36], [-1437, -68], [-1432, -79], [-1415, -82]], 2.6],
  [[[-1644, 227], [-1643, 287], [-1645, 292], [-1649, 297], [-1656, 300], [-1670, 301], [-1678, 301]], 3.5],
  [[[-1678, 193], [-1661, 188], [-1653, 189], [-1646, 195], [-1644, 205], [-1644, 227]], 3],
  [[[-1677, 230], [-1644, 227]], 3],
];
const WOOD = [[-1580, 311], [-1550, 306], [-1526, 254], [-1507, 207], [-1521, 201], [-1565, 193], [-1561, 99], [-1600, 103], [-1601, 122], [-1642, 147], [-1672, 146], [-1669, 178], [-1621, 178], [-1608, 220], [-1594, 238], [-1588, 301]];
const PITCH = [[-1428, 206], [-1420, 212], [-1419, 275], [-1435, 276], [-1451, 273], [-1467, 265], [-1477, 254], [-1484, 242], [-1488, 227], [-1490, 214]];
const LOTS = [[[-1424, 10], [-1429, 10], [-1435, -46], [-1429, -46]], [[-1682, 186], [-1640, 186], [-1640, 305], [-1682, 305]], [[-1735, -28], [-1700, -28], [-1700, 8], [-1735, 8]]];
// mapped (named) arboretum trees: the zone already plants them; groves keep their distance
const MAPPED = [[-1767, 195], [-1408, 204], [-1446, 196], [-1699, 91], [-1821, 97], [-1751, 75], [-1831, 73], [-1823, 88], [-1756, 153], [-1766, 143], [-1708, 86], [-1766, 148], [-1727, 86], [-1700, 87], [-1699, 65], [-1734, 57], [-1705, 70], [-1705, 81], [-1692, 82], [-1736, 72], [-1764, 17], [-1763, 88], [-1761, 97], [-1748, 93], [-1769, 25], [-1833, 109], [-1761, 34], [-1755, 27], [-1752, 33], [-1579, 27], [-1569, 2], [-1453, 69], [-1451, 103], [-1450, 122], [-1456, 150]];
const VIEW = [-1523, 66.6, -1573, 80]; // on the cycleway, looking west along the creek to the west overlook

const C = (h) => new Color(h);
const frame = () => new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : r()));
let _tick = 0;
const slice = async () => { const t = performance.now(); if (t - _tick > 8) { await frame(); _tick = performance.now(); } };
function noise(x, z, s) { const X = x / s, Z = z / s, i = Math.floor(X), j = Math.floor(Z), fx = X - i, fz = Z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const chaikin = (p, n) => { for (let k = 0; k < n; k++) { const o = [p[0]]; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1]; o.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); } o.push(p[p.length - 1]); p = o; } return p; };
const densify = (pts, d) => { const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / d)); for (let k = 1; k <= n; k++) o.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } return o; };
/** segment hash for fast distance-to-polyline queries */
class SegHash {
  constructor(S = 16) { this.S = S; this.m = new Map(); }
  add(a, b, hw, tag) { const S = this.S, r = hw + 14; for (let fx = Math.floor((Math.min(a[0], b[0]) - r) / S); fx <= Math.floor((Math.max(a[0], b[0]) + r) / S); fx++) for (let fz = Math.floor((Math.min(a[1], b[1]) - r) / S); fz <= Math.floor((Math.max(a[1], b[1]) + r) / S); fz++) { const k = fx * 100003 + fz; let l = this.m.get(k); if (!l) this.m.set(k, (l = [])); l.push([a, b, hw, tag]); } }
  dist(x, z) { const l = this.m.get(Math.floor(x / this.S) * 100003 + Math.floor(z / this.S)); if (!l) return 99; let m = 99; for (const [a, b, hw] of l) m = Math.min(m, distSeg(x, z, a, b) - hw); return m; }
}
const nonIdx = (g) => (g.index ? g.toNonIndexed() : g);
const strip = (g) => { g = nonIdx(g); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; };
const paint = (g, f) => { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(...f(p.getX(i), p.getY(i), p.getZ(i))); g.setAttribute('color', new Float32BufferAttribute(c, 3)); return g; };
function cattailClump() {
  const parts = [strip(GEO.tuft(8, 0.18, 0.75))];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.4, x = Math.cos(a) * 0.08, z = Math.sin(a) * 0.08, h = 1.0 + 0.12 * i;
    parts.push(paint(strip(new CylinderGeometry(0.008, 0.012, h, 3, 1, true).translate(x, h / 2, z)), () => [0.8, 0.85, 0.6]));
    parts.push(paint(strip(new CylinderGeometry(0.03, 0.03, 0.2, 5).translate(x, h - 0.2, z)), () => [0.62, 0.36, 0.3]));
  }
  const g = mergeGeometries(parts); g.computeBoundingSphere(); return g;
}
function canvasTex(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; }
/** indexed strip from cross-sections [[ [x, z, r, g, b] x K ] ...], draped on H + lift, normals up */
function sectionStrip(secs, H, lift, uvS = 0.33) {
  const K = secs[0].length, pos = [], col = [], uv = [], idx = [];
  for (const s of secs) for (const [x, z, r, g, b] of s) { pos.push(x, H(x, z) + lift, z); col.push(r, g, b); uv.push(x * uvS, z * uvS); }
  for (let i = 0; i + 1 < secs.length; i++) for (let k = 0; k + 1 < K; k++) { const a = i * K + k, b = a + 1, c = a + K + 1, d = a + K; idx.push(a, d, c, a, c, b); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; let up = 0; for (let i = 0; i < n.count; i++) up += n.getY(i);
  if (up < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  g.computeBoundingSphere(); return g;
}

export async function build(G = {}) {
  const t0 = performance.now(), ms = {};
  const H = groundOf(G);
  const group = new Group(); group.name = ID;

  // ---------------------------------------------------------------- creek centreline (smoothed, 1.5 m), width along it, distance hashes
  const runs = [chaikin(CREEK_A, 2), chaikin(CREEK_B, 2)].map((r) => densify(r, 1.5).filter(([x, z]) => x > -1866 && z > -100));
  const RUN = runs.map((pts) => {
    let s = 0; const o = [];
    for (let i = 0; i < pts.length; i++) {
      if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
      const w = 1.9 + 1.4 * noise(s, 3.7, 17); // 1.9..3.3 m of water
      o.push({ x: pts[i][0], z: pts[i][1], s, tx, tz, nx: -tz, nz: tx, w, bw: 0.9 + 0.9 * noise(s + 40, 9.1, 11) });
    }
    // curvature (signed, per 6 m): riprap and wider shelves go on the outside of the bends
    for (let i = 0; i < o.length; i++) { const a = o[Math.max(0, i - 2)], b = o[Math.min(o.length - 1, i + 2)]; o[i].k = a.tx * b.tz - a.tz * b.tx; }
    return o;
  });
  const CH = new SegHash(16), WH = new SegHash(16);
  for (const r of RUN) for (let i = 1; i < r.length; i++) CH.add([r[i - 1].x, r[i - 1].z], [r[i].x, r[i].z], 0);
  for (const [pts, hw] of WAYS) for (let i = 1; i < pts.length; i++) WH.add(pts[i - 1], pts[i], hw);
  const dCreek = (x, z) => CH.dist(x, z), dWay = (x, z) => WH.dist(x, z);
  ms.prep = performance.now() - t0;
  await frame();

  // ---------------------------------------------------------------- overlook decks (planned first: plants keep off them, floor() reads them)
  const DECKS = [];
  for (const [cx0, cz0] of [[-1573, 81], [-1450, 49]]) {
    let best = null; for (const r of RUN) for (const p of r) { const d = Math.hypot(p.x - cx0, p.z - cz0); if (!best || d < best.d) best = { d, p }; }
    const p = best.p; let wb = null; for (let i = 1; i < CYCLE.length; i++) { const a = CYCLE[i - 1], b = CYCLE[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz))), q = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(p.x - q[0], p.z - q[1]); if (!wb || d < wb.d) wb = { d, q }; }
    const ux = (p.x - wb.q[0]) / wb.d, uz = (p.z - wb.q[1]) / wb.d, yaw = Math.atan2(ux, uz), w = 5.2, dd = 3.6;
    const far = wb.d - (p.w / 2 - 0.45), cxp = wb.q[0] + ux * (far - dd / 2), czp = wb.q[1] + uz * (far - dd / 2);
    const a = [wb.q[0] + ux * 1.05, wb.q[1] + uz * 1.05], b = [cxp - ux * (dd / 2 - 0.05), czp - uz * (dd / 2 - 0.05)];
    const y = Math.max(H(cxp, czp), H(...a), H(...b), H(p.x, p.z)) + 0.32;
    DECKS.push({ x: cxp, z: czp, yaw, w, d: dd, y, walk: Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.4 ? { a, b, hw: 0.9 } : null, ux, uz });
  }
  const dDeck = (x, z) => { let m = 99; for (const k of DECKS) { m = Math.min(m, Math.hypot(x - k.x, z - k.z) - 3.4); if (k.walk) m = Math.min(m, distSeg(x, z, k.walk.a, k.walk.b) - k.walk.hw); } return m; };

  // ---------------------------------------------------------------- water, mud banks
  const grassT = tex('grass-albedo.jpg');
  const waterM = new MeshStandardMaterial({ color: 0x24302a, roughness: 0.32, metalness: 0.12, envMapIntensity: 0.55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: 2 });
  const bankM = new MeshStandardMaterial({ map: grassT, vertexColors: true, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: 2 });
  // the DEM has the real channel, so the far bank faces the camera: keep the mud dark and grey-olive (it read orange in sun)
  const WET = C('#28281f'), MUD = C('#3a3a2a'), EDGE = C('#526238'), SLOPE = C('#4a6a2a'), TOP = C('#5f7a36');
  // the DEM channel wall past the mud: grass blades thin out on it and the lawn shader stretches, so it read as a pale grey
  // kerb. Find where each side flattens (< ~12 degrees) and drape a dark sedge-green skirt up to there.
  const slopeEnd = (p, sg, o) => { let e = o; for (let d = o; d < o + 8; d += 0.5) { const x = p.x + sg * p.nx * d, z = p.z + sg * p.nz * d; if (Math.abs(H(x + sg * p.nx * 0.5, z + sg * p.nz * 0.5) - H(x, z)) > 0.11) e = d + 0.5; } return e; };
  let creekTris = 0;
  for (const r of RUN) {
    const water = r.map((p) => [[p.x + p.nx * p.w / 2, p.z + p.nz * p.w / 2, 1, 1, 1], [p.x - p.nx * p.w / 2, p.z - p.nz * p.w / 2, 1, 1, 1]]);
    const side = (sg) => r.map((p) => {
      const o = p.w / 2, out = o + p.bw * (1 + 0.6 * Math.max(0, -sg * p.k * 4));
      const se = Math.max(out + 0.4, slopeEnd(p, sg, o)); p['se' + sg] = se;
      // 4 rings across the wall so the skirt follows the bank's curve instead of cutting under its shoulder
      const wall = [0.25, 0.5, 0.75].map((f) => [out + (se - out) * f, EDGE.clone().lerp(SLOPE, f)]);
      return [[o - 0.2, WET], [o + 0.35, MUD], [out, EDGE], ...wall, [se, SLOPE], [se + 0.9, TOP]].map(([d, c]) => [p.x + sg * p.nx * d, p.z + sg * p.nz * d, c.r, c.g, c.b]);
    });
    const gw = sectionStrip(water, H, 0.12), gl = sectionStrip(side(1), H, 0.1), gr = sectionStrip(side(-1), H, 0.1);
    const mw = new Mesh(gw, waterM); mw.name = 'hp_water'; mw.receiveShadow = true; group.add(mw);
    for (const g of [gl, gr]) { const m = new Mesh(g, bankM); m.name = 'hp_bank'; m.receiveShadow = true; group.add(m); }
    creekTris += (gw.index.count + gl.index.count + gr.index.count) / 3;
  }
  ms.creek = performance.now() - t0;
  await frame();

  // ---------------------------------------------------------------- riparian planting: rush/sedge shelves, cattail stands, buttonbush, meadow, riprap
  const pm = plantMat(), tm = plantMat({ roughness: 0.92 });
  const K = {
    cattail: new Cells('cattail', cattailClump(), pm, { cell: 96, range: 200, prefix: 'hp_' }),
    rush: new Cells('rush', strip(GEO.tuft(9, 0.12, 0.45)), tm, { cell: 96, range: 170, prefix: 'hp_' }),
    sedge: new Cells('sedge', strip(GEO.tuft(12, 0.38, 0.7)), tm, { cell: 96, range: 160, prefix: 'hp_' }),
    shrub: new Cells('shrub', strip(GEO.mound()), pm, { cell: 96, range: 280, shadow: true, prefix: 'hp_' }),
    meadow: new Cells('meadow', strip(GEO.tuft(16, 0.42, 1.2)), tm, { cell: 96, range: 170, prefix: 'hp_' }),
    head: new Cells('head', strip(GEO.head()), pm, { cell: 96, range: 130, prefix: 'hp_' }),
    rock: new Cells('rock', strip(GEO.rock()), mat('#ffffff', { vertexColors: true, roughness: 0.95 }), { cell: 96, range: 220, shadow: true, prefix: 'hp_' }),
  };
  const CAT = ['#6f8a3e', '#7c9446', '#667f38', '#86984c'], SEDGE = ['#7d9050', '#6a8444', '#8c9a58', '#5f7a3c'], STONE = ['#8a8478', '#9a9286', '#7a746a', '#a49a8a'];
  const keepOff = (x, z, m = 1.3) => dWay(x, z) < m || dDeck(x, z) < 0.8 || !inPoly(x, z, PARK);
  for (const r of RUN) {
    for (let i = 0; i < r.length; i++) {
      const p = r[i];
      for (const sg of [1, -1]) {
        const outer = -sg * p.k > 0.04, o = p.w / 2;
        // cattail stands at the water's edge (gappy), rush in the shallows
        if (noise(p.s + sg * 50, 2.2, 13) > 0.42) for (const d of [o - 0.35, o + 0.25]) {
          const q = [p.x + sg * p.nx * d + (hash2(p.s, sg + d) - 0.5) * 0.8, p.z + sg * p.nz * d + (hash2(sg + d, p.s) - 0.5) * 0.8]; if (keepOff(...q)) continue;
          const h = hash2(q[0] * 3, q[1]), y = H(...q) + 0.02;
          if (h < 0.7) K.cattail.add(q[0], y, q[1], 0.9 + 0.4 * hash2(q[1], q[0]), 1.3 + 0.6 * hash2(q[0], q[1] * 2), 0.9, h * 40, CAT[Math.floor(hash2(q[1] * 2, q[0]) * 4)]);
          else K.rush.add(q[0], y, q[1], 0.8, 1.0 + 0.5 * hash2(q[1], q[0]), 0.8, h * 40, '#4f6a32');
        }
        // sedge / rush shelf over the mud bank and just past it
        const shelf = [o + 0.5, o + 1.3, o + 2.1, o + 2.9]; for (let d = o + 3.7; d < (p['se' + sg] || 0) + 0.6; d += 0.8) shelf.push(d);
        for (const d of shelf) {
          if (hash2(p.s * 1.7 + d, sg) < 0.22) continue;
          const q = [p.x + sg * p.nx * d + (hash2(p.s + d, sg) - 0.5) * 0.9, p.z + sg * p.nz * d + (hash2(sg, p.s + d) - 0.5) * 0.9]; if (keepOff(...q) || dCreek(...q) < o) continue;
          const h = hash2(q[0], q[1] * 1.3);
          if (d > o + 2 && h < 0.07) K.shrub.add(q[0], H(...q), q[1], 0.9 + 0.7 * hash2(q[0], q[1]), 0.9 + 0.5 * hash2(q[1], q[0]), 1.0, h * 90, hash2(q[0] * 5, q[1]) < 0.5 ? '#3f6030' : '#4d6a34');
          else K.sedge.add(q[0], H(...q), q[1], 0.55, 0.65 + 0.5 * hash2(q[1], q[0]), 0.55, h * 40, SEDGE[Math.floor(hash2(q[1], q[0] * 3) * 4)]);
        }
        // riprap: limestone on the outside of the bends, a few loose stones elsewhere
        if ((outer && hash2(p.s, sg * 7) < 0.75) || hash2(p.s * 3, sg) < 0.05) {
          const d = o + 0.1 + 0.6 * hash2(sg, p.s), q = [p.x + sg * p.nx * d, p.z + sg * p.nz * d]; if (!keepOff(...q)) { const s = 0.28 + 0.3 * hash2(q[0], q[1]); K.rock.add(q[0], H(...q) - 0.05, q[1], s, s, s * 1.1, hash2(q[1], q[0]) * 6.3, STONE[Math.floor(hash2(q[0] * 2, q[1]) * 4)]); }
        }
      }
    }
    await slice();
  }
  // riprap aprons at the culvert under the gravel road
  const CULV = [{ p: RUN[0][RUN[0].length - 1], dir: 1 }, { p: RUN[1][0], dir: -1 }];
  for (const { p, dir } of CULV) for (let i = 0; i < 22; i++) { const a = hash2(i, p.x) * 6.28, d = 1 + 2.5 * hash2(p.z, i), x = p.x - dir * p.tx * d * 0.8 + Math.cos(a) * 1.4, z = p.z - dir * p.tz * d * 0.8 + Math.sin(a) * 1.4; if (dWay(x, z) < 0.5) continue; const s = 0.3 + 0.3 * hash2(x, z); K.rock.add(x, H(x, z) - 0.05, z, s, s, s * 1.1, hash2(z, x) * 6.3, STONE[i % 4]); }
  // native meadow out to the edge of the 21 m corridor (big bluestem, switchgrass; coneflower, black-eyed Susan, blazing star, goldenrod)
  const FLOW = ['#9a4a8a', '#e3aa1e', '#8452a8', '#d8b020', '#c05a9a'];
  let bb = [1e9, 1e9, -1e9, -1e9]; for (const r of RUN) for (const p of r) { bb = [Math.min(bb[0], p.x), Math.min(bb[1], p.z), Math.max(bb[2], p.x), Math.max(bb[3], p.z)]; }
  for (let z = bb[1] - 12; z < bb[3] + 12; z += 1.75) {
    for (let x = bb[0] - 12; x < bb[2] + 12; x += 1.75) {
      const qx = x + (hash2(x, z) - 0.5) * 1.6, qz = z + (hash2(z, x) - 0.5) * 1.6, dc = dCreek(qx, qz);
      if (dc < 4.4 || dc > 7.5 + 3 * noise(qx, qz, 23) || keepOff(qx, qz, 1.6) || inPoly(qx, qz, WOOD)) continue;
      const h = hash2(qx * 2, qz), ht = 0.55 + 0.5 * hash2(qz, qx) * (0.5 + 0.7 * noise(qx, qz, 19)), edge = Math.min(1, (dc - 4.4) / 2);
      K.meadow.add(qx, H(qx, qz), qz, 0.9 + 0.5 * h, ht * (0.6 + 0.4 * edge), 0.9 + 0.5 * h, h * 40, h < 0.45 ? '#8e9a58' : h < 0.75 ? '#a29c60' : h < 0.9 ? '#7a8c4a' : '#b0a46a');
      if (hash2(qx * 5, qz) < 0.12 + 0.2 * noise(qx + 40, qz, 23)) { const f = FLOW[Math.floor(hash2(Math.floor(qx / 9), Math.floor(qz / 9)) * FLOW.length)]; for (let i = 0; i < 3; i++) K.head.add(qx + (hash2(i, qx) - 0.5), H(qx, qz) + ht * (0.7 + 0.15 * hash2(qz, i)), qz + (hash2(qz, i) - 0.5), 0.07, 0.05, 0.07, 0, f); }
    }
    await slice();
  }
  let plantTris = 0; for (const c of Object.values(K)) plantTris += c.finish(group);
  ms.plants = performance.now() - t0;
  await frame();

  // ---------------------------------------------------------------- structures: decks, panels, culvert headwalls, benches, bird/bat houses, sign
  const deckT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#8a7a62'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(${100 + (i * 23) % 40},${88 + (i * 13) % 30},70,0.6)`; c.fillRect(0, i * 16, w, 15); c.fillStyle = 'rgba(40,32,24,0.8)'; c.fillRect(0, i * 16 + 15, w, 1); } });
  const KS = new Kit({
    deck: new MeshStandardMaterial({ map: deckT, roughness: 0.9 }), post: mat('#6a5a46', { roughness: 0.9 }), rail: mat('#7e6c54', { roughness: 0.85 }),
    wood: mat('#7a5a3a', { roughness: 0.8 }), iron: mat('#26282a', { roughness: 0.5, metalness: 0.6 }), stone: mat('#a49a88', { roughness: 0.95 }),
    conc: mat('#9c9a92', { roughness: 0.95 }), dark: mat('#141412', { roughness: 1 }), box: mat('#5a4a38', { roughness: 0.9 }),
  });
  const floors = [], navOpen = [];
  for (const k of DECKS) {
    KS.box('deck', k.w, 0.12, k.d, 0, -0.12, 0, k.x, k.y, k.z, k.yaw);
    for (const [lx, lz, w, d] of [[0, k.d / 2, k.w, 0.09], [-k.w / 2, 0, 0.09, k.d], [k.w / 2, 0, 0.09, k.d]]) { KS.box('rail', w, 0.09, d, lx, 0.95, lz, k.x, k.y, k.z, k.yaw); KS.box('rail', w, 0.06, d, lx, 0.5, lz, k.x, k.y, k.z, k.yaw); }
    for (const lx of [-k.w / 2, 0, k.w / 2]) KS.box('post', 0.14, 2.2, 0.14, lx, -1.2, k.d / 2, k.x, k.y, k.z, k.yaw);
    for (const s of [-1, 1]) for (const lz of [-k.d / 2, 0]) KS.box('post', 0.14, 2.2, 0.14, s * k.w / 2, -1.2, lz, k.x, k.y, k.z, k.yaw);
    floors.push({ pad: k, y: k.y }); navOpen.push([k.x, k.z, Math.max(k.w, k.d) / 2]);
    if (k.walk) {
      const { a, b, hw } = k.walk, L = Math.hypot(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, yw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      KS.box('deck', L + 0.1, 0.1, hw * 2, 0, -0.1, 0, mx, k.y, mz, yw);
      for (const s of [-1, 1]) { KS.box('rail', L, 0.08, 0.08, 0, 0.95, s * (hw - 0.05), mx, k.y, mz, yw); KS.box('post', 0.12, 1.4, 0.12, L / 2 - 0.1, -0.45, s * (hw - 0.05), mx, k.y, mz, yw); KS.box('post', 0.12, 1.4, 0.12, -L / 2 + 0.1, -0.45, s * (hw - 0.05), mx, k.y, mz, yw); }
      floors.push({ a, b, hw, y: k.y }); navOpen.push([a[0], a[1], b[0], b[1], hw * 2]);
    }
    bench(KS, k.x - k.ux * (k.d / 2 - 0.9) + k.uz * (k.w / 2 - 0.95), k.y, k.z - k.uz * (k.d / 2 - 0.9) - k.ux * (k.w / 2 - 0.95), k.yaw, 1.4);
  }
  // interpretive panel (tilted lectern) on each deck
  const PANEL = canvasTex(512, 384, (c, w, h) => {
    c.fillStyle = '#ece4cc'; c.fillRect(0, 0, w, h); c.fillStyle = '#2d4a2a'; c.fillRect(0, 0, w, 58);
    c.fillStyle = '#f1e8cf'; c.textAlign = 'center'; c.font = 'bold 30px Georgia, serif'; c.fillText("TODD'S CREEK", w / 2, 32); c.font = '17px Georgia, serif'; c.fillText('Stream restoration · Purdue Horticulture Park', w / 2, 52);
    const X = (x) => 24 + ((x + 1875) / 475) * 290, Z = (z) => 74 + ((z + 112) / 445) * 290;
    const poly = (P, f) => { c.beginPath(); P.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.closePath(); c.fillStyle = f; c.fill(); };
    const line = (P, s, lw, dash = []) => { c.beginPath(); P.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.strokeStyle = s; c.lineWidth = lw; c.setLineDash(dash); c.stroke(); c.setLineDash([]); };
    poly(PARK, '#cfdcae'); poly(WOOD, '#8fae78'); poly(PITCH, '#d8c8a0');
    line(CREEK_A, '#4f86b0', 4); line(CREEK_B, '#4f86b0', 4); line(CYCLE, '#6a6a66', 2.5); line(WAYS[1][0], '#7a4a22', 2, [5, 3]);
    for (const k of DECKS) { c.fillStyle = '#c0281e'; c.beginPath(); c.arc(X(k.x), Z(k.z), 6, 0, 7); c.fill(); }
    c.fillStyle = '#2a2a26'; c.textAlign = 'left'; c.font = '15px Georgia, serif';
    ['The creek once ran in a straight', 'ditch. It now meanders through a', '70 ft riparian corridor:', '· sedge and rush shelves slow', '  floods and filter runoff', '· native meadow feeds bees,', '  butterflies and birds', '· bird and bat houses', '', '● overlook'].forEach((t, i) => c.fillText(t, 328, 92 + i * 26));
  });
  const panelM = new MeshStandardMaterial({ map: PANEL, roughness: 0.6 });
  for (const k of DECKS) {
    const lx = -k.w / 2 + 0.7, lz = k.d / 2 - 0.55, c = Math.cos(k.yaw), s = Math.sin(k.yaw), x = k.x + lx * c + lz * s, z = k.z - lx * s + lz * c;
    KS.box('post', 0.1, 0.95, 0.1, 0, 0, 0, x, k.y, z, k.yaw);
    const m = new Mesh(new BoxGeometry(0.9, 0.68, 0.03), panelM); m.position.set(x, k.y + 1.1, z); m.rotation.set(0, k.yaw + Math.PI, 0); m.rotateX(-0.6); group.add(m);
  }
  // culvert headwalls with the pipe mouths, either side of the gravel road
  for (const { p, dir } of CULV) {
    const yaw = Math.atan2(p.tx * dir, p.tz * dir), y = H(p.x, p.z) - 0.6;
    KS.box('conc', 4.2, 1.5, 0.35, 0, 0, 0, p.x + p.tx * dir * 0.4, y, p.z + p.tz * dir * 0.4, yaw);
    KS.add('dark', new CylinderGeometry(0.62, 0.62, 0.05, 14).rotateX(Math.PI / 2).translate(0, 0.62, -0.2), p.x + p.tx * dir * 0.4, y, p.z + p.tz * dir * 0.4, yaw);
  }
  // benches along the cycleway, on the far side from the creek, facing it
  for (const [bx, bz] of [[-1500, 66], [-1556, 74], [-1600, 82], [-1700, 110], [-1740, 195]]) {
    let best = null; for (let i = 1; i < CYCLE.length; i++) { const a = CYCLE[i - 1], b = CYCLE[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((bx - a[0]) * dx + (bz - a[1]) * dz) / (dx * dx + dz * dz))), q = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(bx - q[0], bz - q[1]); if (!best || d < best.d) best = { d, q, dx, dz }; }
    const L = Math.hypot(best.dx, best.dz), nx = -best.dz / L, nz = best.dx / L; let sg = 1; if (dCreek(best.q[0] + nx * 3, best.q[1] + nz * 3) < dCreek(best.q[0] - nx * 3, best.q[1] - nz * 3)) sg = -1;
    const x = best.q[0] - sg * nx * 2.1, z = best.q[1] - sg * nz * 2.1; bench(KS, x, H(x, z), z, faceYaw(x, z, best.q[0] + sg * nx * 10, best.q[1] + sg * nz * 10));
  }
  // bird houses (bluebird boxes on 1.6 m posts) and two bat houses (4.5 m posts) at the corridor's edge
  let houses = 0;
  for (const r of RUN) for (let i = 18; i < r.length; i += 26) {
    const p = r[i], sg = i % 52 < 26 ? 1 : -1, d = 9 + 2 * hash2(p.s, 1), x = p.x + sg * p.nx * d, z = p.z + sg * p.nz * d; if (keepOff(x, z, 2) || inPoly(x, z, WOOD)) continue;
    const bat = houses % 4 === 2, y = H(x, z), yaw = faceYaw(x, z, p.x, p.z), ph = bat ? 4.5 : 1.6;
    KS.box('post', bat ? 0.16 : 0.09, ph, bat ? 0.16 : 0.09, 0, 0, 0, x, y, z, yaw);
    if (bat) { KS.box('box', 0.62, 0.8, 0.16, 0, ph - 0.5, 0.12, x, y, z, yaw); KS.box('box', 0.7, 0.05, 0.24, 0, ph + 0.3, 0.12, x, y, z, yaw); }
    else { KS.box('box', 0.16, 0.28, 0.16, 0, ph, 0, x, y, z, yaw); KS.box('box', 0.22, 0.03, 0.24, 0, ph + 0.28, 0, x, y, z, yaw); KS.box('dark', 0.04, 0.04, 0.01, 0, ph + 0.18, 0.081, x, y, z, yaw); }
    houses++;
  }
  // limestone entry sign on the McCormick Rd side, by the Cattail Trail crossing
  monumentSign(group, KS, -1419, H(-1419, -36), -36, faceYaw(-1419, -36, -1400, -36), [['PURDUE UNIVERSITY', 34], ['HORTICULTURE PARK', 66, true]], { w: 3.2, h: 1.0 });
  const structTris = KS.meshes(group);
  ms.struct = performance.now() - t0;
  await frame();

  // ---------------------------------------------------------------- arboretum groves: genus clusters of young collection trees on the open lawn
  const GEN = ['oak', 'maple', 'linden', 'spruce', 'pear', 'locust', 'oak', 'maple', 'spruce'];
  const TL = [];
  const okTree = (x, z) => inPoly(x, z, PARK) && dWay(x, z) > 3.5 && dCreek(x, z) > 11.5 && dDeck(x, z) > 6 && !inPoly(x, z, WOOD) && !LOTS.some((l) => inPoly(x, z, l))
    && !(inPoly(x, z, PITCH) || PITCH.some(([px, pz]) => Math.hypot(x - px, z - pz) < 8)) && !(x < -1688 && z > 8 && z < 202) && MAPPED.every(([mx, mz]) => Math.hypot(x - mx, z - mz) > 8)
    && TL.every((t) => Math.hypot(x - t.x, z - t.z) > 5.5) && Math.hypot(x - VIEW[0], z - VIEW[1]) > 10;
  for (let gz = -110; gz < 330; gz += 32) for (let gx = -1870; gx < -1405; gx += 32) {
    const cx = gx + 16 + (hash2(gx, gz) - 0.5) * 20, cz = gz + 16 + (hash2(gz, gx) - 0.5) * 20; if (hash2(cx * 0.3, cz * 0.7) > 0.62) continue;
    const kind = GEN[Math.floor(hash2(cx, cz * 1.7) * GEN.length)], n = 3 + Math.floor(hash2(cz, cx) * 4), R = 4 + 5 * hash2(cx + 3, cz);
    for (let i = 0; i < n; i++) { const a = i * 2.39996 + hash2(cx, i) * 0.8, r = R * Math.sqrt((i + 0.5) / n), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (okTree(x, z)) TL.push({ x, z, y: H(x, z), kind, scale: kind === 'pear' ? 0.7 + 0.2 * hash2(x, z) : 0.55 + 0.3 * hash2(x, z) }); }
  }
  const trees = buildWalkTrees({ trees: TL });
  group.add(trees);
  ms.trees = performance.now() - t0;

  // ---------------------------------------------------------------- pump: tree LOD + streamed planting
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.position.set(lod.centre[0], H(lod.centre[0], lod.centre[1]), lod.centre[1]);
  pump.onBeforeRender = (r, sc, camera) => { if (auxCamera(camera)) return; trees.update?.(camera); for (const c of Object.values(K)) c.update(camera.position.x, camera.position.z); };
  group.add(pump);

  const floor = (x, z) => {
    let best;
    for (const f of floors) {
      if (f.pad) { const p = f.pad, c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = x - p.x, dz = z - p.z, u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(u) <= p.w / 2 && Math.abs(v) <= p.d / 2) best = Math.max(best ?? -1e9, f.y); }
      else if (distSeg(x, z, f.a, f.b) <= f.hw) best = Math.max(best ?? -1e9, f.y);
    }
    return best;
  };
  // keep the campus grass tufts out of the water and off the decks
  const seg = (a, b, hw) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * hw, nz = (dx / L) * hw; return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]; };
  const noGrass = [];
  for (const r of RUN) for (let i = 2; i < r.length; i += 2) noGrass.push(seg([r[i - 2].x, r[i - 2].z], [r[i].x, r[i].z], Math.max(r[i - 2].w, r[i].w) / 2 + 0.5));
  for (const k of DECKS) { const c = Math.cos(k.yaw), s = Math.sin(k.yaw), P = (u, v) => [k.x + u * c + v * s, k.z - u * s + v * c]; noGrass.push([P(-k.w / 2, -k.d / 2), P(k.w / 2, -k.d / 2), P(k.w / 2, k.d / 2), P(-k.w / 2, k.d / 2)]); if (k.walk) noGrass.push(seg(k.walk.a, k.walk.b, k.walk.hw + 0.2)); }
  const stats = { tris: Math.round(creekTris + plantTris + structTris), trees: TL.length, houses, ms: Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, Math.round(v)])), cells: Object.fromEntries(Object.entries(K).map(([k, c]) => [k, c.n])) };
  group.userData.stats = stats;
  if (typeof window !== 'undefined') { (window.__ctx ||= {}).hortPark = stats; window.__ctx.hortParkTrees = TL.map((t) => [Math.round(t.x * 10) / 10, Math.round(t.z * 10) / 10, t.kind]); window.__ctx.hortParkDecks = DECKS.map((k) => ({ x: k.x, z: k.z, y: k.y, yaw: k.yaw })); }
  return {
    id: ID, group, solids: [], terrainAware: true, replaces: lod.replaces, clear: [], stats, navOpen, floor, noGrass,
    view: { x: VIEW[0], z: VIEW[1], yaw: yawTo(VIEW[0], VIEW[1], VIEW[2], VIEW[3]), label: 'Purdue Horticulture Park', category: 'Landmarks' },
    update() {},
  };
}
