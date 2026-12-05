// Heavilon Hall site (HEAV), x 130..239, z 99..137, south of Brown Laboratory. academic-core team (helper h1).
// Heavilon Hall (1959, ArcGIS footprint x 142.3..227.8, z 105.8..125.1) was razed in autumn 2024 (ArcGIS RazeYear 2024, Purdue
// Exponent 2024-10). By September 2025 the lot was a finished green (ECN webcam cam91 on the Union roof, frames 2025-05 / 2025-09):
// lawn panels cut by an X of concrete walks, two short N-S walks on Brown's entrance axis (x ~185) with perennial beds between
// them, young street trees in the lawns and Purdue black post lanterns along the new walk on Brown's south face.
// Layout = the OSM survey of the new green (paths way/1426753167..1426753175, lawns/gardens way/1426753176..1426753185).
// Seam with Brown Lab (helper ed8c7c22): this module draws everything south of z 99.0, including the walk along Brown's south face.
import { packPlain } from './lib/alt-academic-core-pack.js';
import { Group, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';
import { Kit, pbr, flat, lodRoot, inPoly, cv, ctex, hasDOM } from './lib/g3-southwest-kit.js';
import { leafMat, hedge } from './lib/alt-academic-core-brown-plants.js';
import { buildWalkTrees } from '../env/trees.js';
import { walkTreeSolids } from './lib/alt-academic-core-conifer.js';

import { trackPaving } from './lib/alt-academic-core-nograss.js';
let PAVED = []; // this module's thin paving footprints (world), set in site(): loader `noGrass`
const ID = 'heavilon-site', C = [185, 117], FAR = 230;
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const strip = (p, q, w, ext = 0) => {
  const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz * w / 2, nz = ux * w / 2;
  const a = [p[0] - ux * ext, p[1] - uz * ext], b = [q[0] + ux * ext, q[1] + uz * ext];
  return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
};
const disc = (cx, cz, r, n = 20) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });

// ---- OSM survey of the new green ----
const BROWN_Z = 99.0; // seam: Brown helper draws north of this line
const WALK_S = 102.2; // south edge of the Brown walk (OSM centreline z ~100.4)
const DIAG = [ // [polyline, width]
  [[[134.0, 100.4], [169.4, 113.0], [171.6, 113.7], [180.3, 116.4]], 2.8],                       // way/1426753174 west half
  [[[180.3, 116.4], [190.1, 119.4]], 2.0],                                                        // link between the beds
  [[[190.1, 119.4], [205.3, 124.2], [239.1, 134.7]], 2.8],                                        // way/1426753174 east half
  [[[136.4, 136.0], [169.4, 113.0], [180.3, 105.4]], 2.8],                                        // way/1426753175
  [[[190.3, 135.0], [205.3, 124.2], [233.5, 103.7]], 2.8],                                        // way/1426753173
];
const LAWNS = [ // way/1426753178, 181..185 (lawn panels between the walks)
  [[194.1, 104.9], [190.8, 104.9], [190.9, 118.6], [205.1, 123.2], [231.0, 103.4], [194.2, 103.3]],
  [[231.6, 133.6], [205.3, 125.5], [194.4, 133.7]],
  [[235.4, 132.2], [235.4, 106.1], [232.7, 106.1], [207.7, 123.6]],
  [[178.5, 132.6], [178.8, 117.3], [169.6, 114.4], [143.6, 133.2]],
  [[137.0, 104.1], [137.4, 132.2], [166.7, 113.6]],
  [[146.0, 103.4], [169.2, 111.8], [179.4, 104.9], [179.3, 103.4]],
];
const BEDS = [ // way/1426753176, 177, 179, 180 (leisure=garden: perennial beds on the entrance axis)
  [[178.9, 107.6], [171.3, 112.7], [179.5, 115.1], [179.6, 107.9]],
  [[181.3, 115.8], [189.2, 118.4], [189.0, 107.1], [181.2, 107.1]],
  [[181.3, 117.9], [181.5, 133.0], [183.0, 132.2], [184.5, 131.8], [185.9, 131.7], [187.3, 132.2], [188.4, 132.6], [189.4, 133.3], [189.2, 120.3]],
  [[191.0, 120.9], [191.1, 133.2], [202.8, 124.5]],
];
const LAMPS = [
  [140.0, 102.9], [152.0, 102.9], [164.0, 102.9], [176.6, 102.9], [193.4, 102.9], [206.0, 102.9], [218.0, 102.9], [230.0, 102.9],
  [178.2, 124.5], [191.9, 112.0], [151.9, 108.9], [152.4, 127.2], [219.8, 116.1], [221.0, 131.2],
];
const BENCHES = [[146.0, 'n'], [158.0, 'n'], [200.0, 'n'], [212.0, 'n'], [224.0, 'n']]; // along the Brown walk's south edge, facing the building
const TREES = [
  [141.0, 108.5, 'maple', 0.55], [141.5, 124.0, 'linden', 0.55], [150.5, 117.0, 'oak', 0.5], [158.0, 105.8, 'maple', 0.5], [171.0, 106.2, 'linden', 0.5],
  [165.0, 127.0, 'oak', 0.55], [172.5, 121.5, 'maple', 0.5], [157.0, 130.6, 'linden', 0.5], [198.0, 109.0, 'maple', 0.55], [210.0, 107.0, 'oak', 0.5],
  [222.0, 106.2, 'linden', 0.5], [199.5, 116.8, 'linden', 0.5], [212.0, 131.4, 'maple', 0.55], [215.5, 131.6, 'oak', 0.5], [230.5, 118.0, 'maple', 0.5],
  [232.2, 126.5, 'linden', 0.55], [177.6, 111.6, 'pear', 0.5], [185.2, 111.4, 'pear', 0.55], [185.3, 126.0, 'pear', 0.6], [194.6, 126.6, 'pear', 0.55],
];

function mulchTex() {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#4a3324'; g.fillRect(0, 0, 256, 256);
  let s = 7; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 2600; i++) {
    const v = 40 + r() * 70; g.fillStyle = `rgba(${v + 30},${v * 0.75},${v * 0.5},${0.35 + r() * 0.4})`;
    g.save(); g.translate(r() * 256, r() * 256); g.rotate(r() * 6.28); g.fillRect(-3 - r() * 4, -0.8, 6 + r() * 8, 1.6); g.restore();
  }
  return ctex(c);
}

// 2x2 alpha atlas of young perennials (cells: 0 black-eyed susan, 1 fountain grass, 2 salvia, 3 low shrub / groundcover)
function plantAtlas() {
  if (!hasDOM) return null;
  const c = cv(512, 512), g = c.getContext('2d');
  let s = 23; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const blade = (x, y, len, ang, w, col) => {
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y);
    const ex = x + Math.sin(ang) * len, ey = y - Math.cos(ang) * len;
    g.quadraticCurveTo(x + Math.sin(ang) * len * 0.4, y - len * 0.75, ex, ey); g.stroke();
  };
  const greens = ['#3f6a2a', '#4f7a31', '#5d8a3a', '#355a24', '#6b9440'];
  // 0: black-eyed susan (rudbeckia): leafy base, golden daisies with dark cones
  for (let i = 0; i < 70; i++) blade(128 + (r() - 0.5) * 60, 252, 60 + r() * 90, (r() - 0.5) * 1.6, 3 + r() * 4, greens[(r() * 5) | 0]);
  for (let i = 0; i < 26; i++) {
    const x = 40 + r() * 176, y = 30 + r() * 120;
    blade(x, y + 70 * (0.5 + r()), 70, (r() - 0.5) * 0.3, 1.6, '#456f2c');
    g.fillStyle = r() < 0.5 ? '#f2b51c' : '#e9a414';
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * 8, y + Math.sin(a) * 5, 6, 2.6, a, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#3a2412'; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
  }
  // 1: fountain grass (pennisetum): arching fine blades, buff plumes
  for (let i = 0; i < 160; i++) blade(384 + (r() - 0.5) * 30, 254, 120 + r() * 110, (r() - 0.5) * 2.2, 1.5 + r() * 1.5, ['#5f7d3a', '#6f8a42', '#557236', '#86924f'][(r() * 4) | 0]);
  for (let i = 0; i < 12; i++) { const a = (r() - 0.5) * 2.0, L = 150 + r() * 70; g.strokeStyle = 'rgba(196,186,140,0.9)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(384 + Math.sin(a) * L * 0.75, 254 - Math.cos(a) * L * 0.75); g.lineTo(384 + Math.sin(a) * L, 254 - Math.cos(a) * L); g.stroke(); }
  // 2: salvia: leafy base, violet spikes
  for (let i = 0; i < 50; i++) blade(128 + (r() - 0.5) * 70, 510, 40 + r() * 60, (r() - 0.5) * 1.8, 4 + r() * 4, greens[(r() * 5) | 0]);
  for (let i = 0; i < 30; i++) {
    const x = 60 + r() * 136, y0 = 470 - r() * 40, h = 90 + r() * 80;
    blade(x, y0 + 30, h * 0.5, 0, 2, '#3f6029');
    for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? '#6a3f9a' : '#7f52b0'; g.beginPath(); g.ellipse(x + (r() - 0.5) * 4, y0 - h * 0.35 - k * h * 0.045, 4.5, 3, 0, 0, Math.PI * 2); g.fill(); }
  }
  // 3: low shrub (dense leaf mass, rounded silhouette)
  for (let i = 0; i < 900; i++) {
    const a = r() * Math.PI, rad = Math.sqrt(r()) * 118, x = 384 + Math.cos(a) * rad * (r() < 0.5 ? -1 : 1), y = 508 - Math.sin(a) * rad * 0.8;
    g.fillStyle = greens[(r() * 5) | 0]; g.beginPath(); g.ellipse(x, y, 7, 4, r() * 3, 0, Math.PI * 2); g.fill();
  }
  const t = ctex(c); t.wrapS = t.wrapT = 1001; return t; // ClampToEdge
}

function mats() {
  const conc = pbr('hifi/heavilon-site/conc', { color: 0xe4ddd0, ns: 0.5 });
  const Std = conc.constructor;
  return {
    conc,
    concB: pbr('hifi/heavilon-site/conc', { color: 0xd6cfc1, ns: 0.5 }),
    mulch: hasDOM ? new Std({ map: mulchTex(), roughness: 1, side: 2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }) : flat(0x4a3324),
    iron: flat(0x1b1c1e, { roughness: 0.5, metalness: 0.6 }),
    light: flat(0xfff5dc, { extra: { emissive: 0xffecc4, emissiveIntensity: 1.6 } }),
    slat: flat(0x202224, { roughness: 0.55, metalness: 0.5 }),
    shrub: flat(0x3b5a2c, { roughness: 0.96 }),
    shrub2: flat(0x4a6a34, { roughness: 0.96 }),
    plants: hasDOM ? new Std({ map: plantAtlas(), alphaTest: 0.45, side: 2, roughness: 0.92 }) : flat(0x4f7a31),
    farConc: flat(0xd8d1c4, { roughness: 0.95 }),
    yew: leafMat(0xffffff, { base: [38, 60, 34], seed: 9, span: 0.9 }),
  };
}

// Purdue black post lantern (~4.8 m), same family as the Memorial Mall / Beering posts
function lamp(K, x, z) {
  K.cyl('iron', x, z, 0.21, 0, 0.62, 8, { r1: 0.17 });
  K.cyl('iron', x, z, 0.075, 0.62, 3.7, 8, { caps: false, r1: 0.06 });
  K.cyl('iron', x, z, 0.12, 3.7, 3.86, 8, { r1: 0.2 });
  K.cyl('light', x, z, 0.19, 3.86, 4.44, 8, { caps: false, r1: 0.23 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; K.box('iron', x + Math.cos(a) * 0.2 - 0.015, 3.86, z + Math.sin(a) * 0.2 - 0.015, x + Math.cos(a) * 0.2 + 0.015, 4.44, z + Math.sin(a) * 0.2 + 0.015); }
  K.cyl('iron', x, z, 0.28, 4.44, 4.66, 8, { r1: 0.06 });
  K.cyl('iron', x, z, 0.03, 4.66, 4.8, 6);
}
// black steel park bench (1.8 m), seat facing -z ('n') i.e. towards Brown
function bench(K, x, z) {
  const x0 = x - 0.9, x1 = x + 0.9;
  for (const lx of [x0 + 0.08, x1 - 0.14]) { K.box('iron', lx, 0, z - 0.25, lx + 0.06, 0.44, z - 0.19); K.box('iron', lx, 0, z + 0.19, lx + 0.06, 0.82, z + 0.25); K.box('iron', lx, 0.4, z - 0.25, lx + 0.06, 0.44, z + 0.25); }
  for (let i = 0; i < 4; i++) { const zz = z - 0.24 + i * 0.12; K.box('slat', x0, 0.44, zz, x1, 0.47, zz + 0.08, { skip: ['bottom'] }); }
  for (let i = 0; i < 3; i++) { const y = 0.56 + i * 0.1; K.box('slat', x0, y, z + 0.2, x1, y + 0.07, z + 0.24); }
}
// young perennial: three crossed alpha cards (6 tris) using atlas cell `cell`
function plant(K, cell, x, z, w, h, rot) {
  const u0 = (cell % 2) * 0.5 + 0.004, u1 = u0 + 0.492, v0 = cell < 2 ? 0.504 : 0.004, v1 = v0 + 0.492;
  const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], B = K.b('plants');
  for (let k = 0; k < 3; k++) {
    const a = rot + (k * Math.PI) / 3, dx = (Math.cos(a) * w) / 2, dz = (Math.sin(a) * w) / 2;
    B.q([x - dx, 0.03, z - dz], [x + dx, 0.03, z + dz], [x + dx, 0.03 + h, z + dz], [x - dx, 0.03 + h, z - dz], 1, 1, uvs);
  }
}

function site(K) {
  PAVED = trackPaving(K, ['conc', 'concB']); // grass tufts stay off the paving
  // lawns: the base Academy Park / OSM grass polygons already cover the panels; concrete walks on stacked heights so crossings do not z-fight
  const pave = (ring, y, m = 'conc') => K.cap(m, ring, y, 1 / 3);
  pave(rect(130.8, BROWN_Z, 235.0, WALK_S), 0.05);                               // walk along Brown's south face (way/1426753172, 1426753171)
  pave(rect(232.4, BROWN_Z, 234.6, 104.8), 0.052, 'concB');                       // way/1442909971 jog to the east walk
  pave(rect(232.4, 102.6, 239.6, 104.8), 0.052, 'concB');
  pave(rect(178.0, WALK_S - 0.2, 192.0, 107.1), 0.054, 'concB');                   // entrance plaza on Brown's door axis
  pave(rect(179.0, 107.0, 181.2, 133.4), 0.056);                                  // way/1426753168 (x 180.3)
  pave(rect(189.1, 107.0, 191.2, 133.4), 0.056);                                  // way/1426753167 (x 190.1)
  for (const [pl, w] of DIAG) {
    for (let i = 0; i + 1 < pl.length; i++) pave(strip(pl[i], pl[i + 1], w, 0.6), 0.058 + i * 0.002);
  }
  pave(disc(185.4, 136.4, 4.5), 0.062, 'concB');                                   // round landing where the axis meets the Academy Park walk
  // perennial beds: mulch + clumps of shrubs, yellow coneflower / black-eyed susan, purple salvia, ornamental grass
  // the two beds nearest Brown's door (entrance axis, BEDS[0..1]) get a low clipped-yew edge on their walk sides, as in the
  // Brown photos, and sparser, lower perennials inside so the foreground reads as clipped yew rather than spiky grass
  const YEW = [
    [181.45, 107.3, 189.0, 107.95], [181.45, 107.95, 182.1, 115.6], [188.35, 107.95, 189.0, 118.0], // BEDS[1]: north, west, east
    [178.3, 108.4, 178.95, 114.7],                                                                     // BEDS[0]: east (walk x 180.3)
  ];
  for (const [x0, z0, x1, z1] of YEW) hedge(K, 'yew', x0, z0, x1, z1, 0.03, 0.72, 0.14);
  let s = 11; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  BEDS.forEach((bed, bi) => {
    const near = bi < 2, m = near ? 0.95 : 0.35;
    K.cap('mulch', bed, 0.04, 0.5);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of bed) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let z = z0 + 0.5; z < z1 - 0.3; z += 0.95) for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.95) {
      const jx = x + (r() - 0.5) * 0.5, jz = z + (r() - 0.5) * 0.5;
      if (!inPoly(jx, jz, bed)) continue;
      // keep clear of the bed edge (and of the yew edge on the near beds); young 2025 planting: ~20% of spots still bare mulch
      if (!inPoly(jx + m, jz, bed) || !inPoly(jx - m, jz, bed) || !inPoly(jx, jz + m, bed) || !inPoly(jx, jz - m, bed)) continue;
      if (r() < (near ? 0.55 : 0.3)) continue;
      const k = r(), rot = r() * Math.PI;
      if (near) { // no fountain grass here: low shrub / groundcover with a few rudbeckia and salvia
        if (k < 0.2) plant(K, 0, jx, jz, 0.5 + r() * 0.15, 0.4 + r() * 0.15, rot);
        else if (k < 0.3) plant(K, 2, jx, jz, 0.45 + r() * 0.1, 0.4 + r() * 0.1, rot);
        else plant(K, 3, jx, jz, 0.7 + r() * 0.3, 0.4 + r() * 0.15, rot);
        continue;
      }
      if (k < 0.22) plant(K, 0, jx, jz, 0.55 + r() * 0.2, 0.45 + r() * 0.2, rot);
      else if (k < 0.32) plant(K, 2, jx, jz, 0.45 + r() * 0.15, 0.45 + r() * 0.15, rot);
      else if (k < 0.65) plant(K, 1, jx, jz, 0.65 + r() * 0.3, 0.55 + r() * 0.3, rot);
      else plant(K, 3, jx, jz, 0.7 + r() * 0.3, 0.45 + r() * 0.2, rot);
    }
  });
  for (const [x, z] of LAMPS) lamp(K, x, z);
  for (const [x] of BENCHES) bench(K, x, 103.35);
  // black steel litter receptacles beside two benches
  for (const x of [160.0, 202.0]) { K.cyl('slat', x, 103.35, 0.3, 0, 0.95, 10); K.cyl('iron', x, 103.35, 0.33, 0.95, 1.02, 10); }
}

function solids() {
  const S = [];
  for (const [x, z] of LAMPS) S.push({ poly: rect(x - 0.2, z - 0.2, x + 0.2, z + 0.2), baseY: 0, topY: 4.8, surface: 'metal' });
  for (const [x] of BENCHES) S.push({ poly: rect(x - 0.9, 103.1, x + 0.9, 103.6), baseY: 0, topY: 0.82, surface: 'metal' });
  for (const x of [160.0, 202.0]) S.push({ poly: rect(x - 0.33, 103.02, x + 0.33, 103.68), baseY: 0, topY: 1.02, surface: 'metal' });
  return S;
}

export async function build(G = {}, zone) {
  void G; void zone;
  const M = mats();
  const nearK = new Kit(M); site(nearK);
  const farK = new Kit(M);
  farK.cap('farConc', rect(130.8, BROWN_Z, 235.0, WALK_S), 0.05, 1);
  for (const [pl, w] of DIAG) for (let i = 0; i + 1 < pl.length; i++) farK.cap('farConc', strip(pl[i], pl[i + 1], w, 0.6), 0.058, 1);
  farK.cap('farConc', rect(179.0, 107.0, 181.2, 133.4), 0.056, 1); farK.cap('farConc', rect(189.1, 107.0, 191.2, 133.4), 0.056, 1);
  farK.cap('farConc', rect(178.0, WALK_S - 0.2, 192.0, 107.1), 0.054, 1);
  for (const bed of BEDS) farK.cap('mulch', bed, 0.04, 0.5);
  packPlain(nearK, farK, /conc|mulch|plants/);
  const near = nearK.group(ID + '-near'), far = farK.group(ID + '-far');
  for (const m of near.children) { m.receiveShadow = true; m.castShadow = !/conc|mulch|plants/.test(m.name); }
  for (const m of far.children) m.receiveShadow = true;
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  // young trees planted in 2025 (webcam: 4-6 m, slim crowns); pears = ornamental trees in the beds
  const walkPts = TREES.map(([x, z, sp, scale]) => ({ x, z, y: 0, sp, scale }));
  const trees = buildWalkTrees({ trees: walkPts });
  group.add(trees);
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.position.set(C[0], 0, C[1]);
  pump.onBeforeRender = (r, sc, camera) => { if (camera.isPerspectiveCamera) trees.update?.(camera); };
  group.add(pump);
  const stats = { tris: near.userData.tris, draws: near.userData.draws, trisFar: far.userData.tris, drawsFar: far.userData.draws, trees: TREES.length };
  group.userData.stats = stats;
  const vx = 185.4, vz = 134.0;
  return {
    id: ID,
    replaces: [],
    clear: [rect(130.8, BROWN_Z, 239.6, 135.2)],
    group,
    noGrass: PAVED,
    solids: [...solids(), ...walkTreeSolids(walkPts)], // trunk colliders appended
    view: { x: vx, z: vz, yaw: Math.atan2(-(185.0 - vx), -(100.0 - vz)) },
    stats,
    update() {},
  };
}
