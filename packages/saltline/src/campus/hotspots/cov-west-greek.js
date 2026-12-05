// West-campus Greek houses and churches (frat kit). Coverage build (academic-core, docs/alt/coverage.md).
// Zeta Tau Alpha, FarmHouse, Chi Omega, Alpha Kappa Lambda, six unnamed chapter houses on the west rows, Hillel and the
// Latter-day Saints chapel. Sources: the Esri ortho of each lot (.scratch/aer/*.jpg, reference only: grey shingle hip roofs,
// red-brick walls, entries on the south street side, flat white roofs on the Hillel house and the AKL / FarmHouse annexes),
// lidar heights (top of roof), and a West Lafayette chapter-house photo for the kit look (reference/alt/cov-greek/).
// Kit: brick walls on the OSM ring (small jogs simplified away), white sash windows by storey, a limestone base, a grey
// shingle cross-hip roof (one hip per wing rectangle) whose eave height is solved from the lidar top, and a columned porch at the entry.
import { covGroup, maxInset, porch, simplify } from './lib/alt-academic-core-cov.js';

const SLOPE = 0.62, RUNCAP = 7, MINW = 3.0;
const WIN = { bay: 3.0, minEnd: 1.2, w: 1.1, frame: 'frameW', sill: 'limep', head: 'limep', mull: [0.5], tran: [0.5], depth: 0.16, minL: 3.5 };

/** cover a (near-)rectilinear ring with overlapping rectangles, largest first (each wing gets its own hip, cross-hip look) */
function rectCover(ring) {
  let best = 0, th = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; th = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
  const c = Math.cos(th), s = Math.sin(th), loc = ring.map(([x, z]) => [x * c + z * s, -x * s + z * c]);
  const uniq = (v) => { v.sort((p, q) => p - q); const o = [v[0]]; for (const t of v) if (t - o[o.length - 1] > 0.5) o.push(t); return o; };
  const xs = uniq(loc.map((p) => p[0])), zs = uniq(loc.map((p) => p[1])), nx = xs.length - 1, nz = zs.length - 1;
  const inside = (x, z) => { let k = false; for (let i = 0, j = loc.length - 1; i < loc.length; j = i++) { const [xi, zi] = loc[i], [xj, zj] = loc[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) k = !k; } return k; };
  const IN = [...Array(nx)].map((_, i) => [...Array(nz)].map((_, j) => inside((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)));
  const cov = IN.map((r) => r.map(() => false)), out = [];
  for (let it = 0; it < 8; it++) {
    let bs = 0, br = null;
    for (let i0 = 0; i0 < nx; i0++) for (let i1 = i0; i1 < nx; i1++) for (let j0 = 0; j0 < nz; j0++) for (let j1 = j0; j1 < nz; j1++) {
      const w = xs[i1 + 1] - xs[i0], d = zs[j1 + 1] - zs[j0]; if (Math.min(w, d) < MINW) continue;
      let ok = true, gain = 0;
      for (let i = i0; i <= i1 && ok; i++) for (let j = j0; j <= j1; j++) { if (!IN[i][j]) { ok = false; break; } if (!cov[i][j]) gain += (xs[i + 1] - xs[i]) * (zs[j + 1] - zs[j]); }
      if (ok && gain > bs) { bs = gain; br = [i0, i1, j0, j1]; }
    }
    if (!br || bs < 8) break;
    const [i0, i1, j0, j1] = br; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) cov[i][j] = true;
    out.push([xs[i0], zs[j0], xs[i1 + 1], zs[j1 + 1]]);
  }
  const back = ([u, v]) => [u * c - v * s, u * s + v * c];
  return out.map(([u0, v0, u1, v1]) => ({ ring: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(back), half: Math.min(u1 - u0, v1 - v0) / 2 }));
}

/** one chapter house: walls + cross-hip shingle roof (one hip per wing rectangle) solved from the lidar top h; porch on the entry face */
function house({ id, osm, ring, h, mat = 'brick', porch: P, door, slope = SLOPE, flat = false, view }) {
  const wall = simplify(ring, 0.6), rr = simplify(ring, 2.0);
  const wings = flat ? [] : rectCover(rr), run0 = Math.min(Math.max(0, ...wings.map((w) => w.half)), RUNCAP);
  const E = flat ? h : Math.max(3.2, h - run0 * slope);
  const nf = Math.max(1, Math.floor((E - 0.5) / 3.1));
  const rows = [...Array(nf)].map((_, i) => ({ v: 1.0 + i * 3.1, h: i === nf - 1 && nf > 1 ? 1.5 : 1.7 }));
  const roof = flat ? { type: 'flat', parapet: 0.5, coping: 'limep' } : { type: 'none' };
  const doors = [];
  if (P) doors.push({ at: P.at, w: 1.8, h: 2.5, v0: P.floor ?? 0.6, glass: 'glassDoor', frame: 'frameW', tran: [0.78], steps: 0 });
  if (door) doors.push({ at: door, w: 2.0, h: 2.5, frame: 'frameW', canopy: { out: 1.8, ext: 0.5, t: 0.22, mat: 'trim' } });
  const c = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]);
  const roofs = ({ GK, out }) => {
    if (flat) return;
    GK.cap('shingle', wall, E + 0.05, 0.5); // under-deck so jogs the wing hips miss stay closed
    for (const w of wings) { const run = Math.min(w.half - 0.03, RUNCAP); const r = GK.hipRing('shingle', w.ring, E, run, run * slope, { oh: 0.45, s: 0.5, capMat: 'shingle', fascia: 'trim', fh: 0.22, soffit: 'soffit' }); out.roofTops.push(r.top); }
  };
  return {
    id, osm, c, footprint: ring, simplify: false,
    parts: [{ ring: wall, h: E, mat, simplify: false, plinth: { mat: 'limep', h: 0.7, out: 0.04 }, win: { ...WIN, rows }, doors, roof }],
    extra: (a) => { roofs(a); if (P) porchOf(a.K, a.GK, wall, P, a.solids); },
    view: view ?? { x: c[0] + 6, z: c[1] + 34, tx: c[0], tz: c[1] },
  };
}
const porchOf = (K, GK, ring, P, solids) => porch(K, GK, ring, { w: 6, d: 2.6, h: 5.2, cols: 4, roof: 'gable', floor: 0.6, ...P }, solids);

const HOUSES = [
  { id: 'zta', osm: ['way/301921255'], h: 11.5, mat: 'brick', porch: { at: [-283.3, 198.1], w: 5.2, d: 2.4, h: 4.6 },
    ring: [[-301.6, 167.4], [-303.7, 167.4], [-303.6, 177.5], [-301.6, 177.5], [-301.5, 185.1], [-289.6, 185.0], [-289.5, 196.8], [-285.6, 196.8], [-285.6, 198.1], [-281.0, 198.0], [-281.0, 196.8], [-278.6, 196.8], [-278.9, 170.7], [-276.4, 170.4], [-276.1, 159.7], [-301.7, 159.8]] },
  { id: 'farmhouse', osm: ['way/301923755'], h: 18.8, mat: 'brickDk', porch: { at: [-455.7, 326.7], w: 7, d: 2.8, h: 3.6, roof: 'flat', cols: 4 },
    ring: [[-474.4, 312.4], [-474.3, 325.3], [-467.9, 325.2], [-467.9, 325.7], [-460.3, 325.6], [-460.3, 326.8], [-451.1, 326.7], [-448.9, 324.5], [-446.8, 322.4], [-446.9, 312.9], [-448.3, 312.9], [-448.6, 291.2], [-458.2, 291.3], [-458.2, 287.8], [-464.2, 287.9], [-464.1, 310.1], [-473.8, 310.5], [-473.9, 312.4]] },
  { id: 'chi-omega', osm: ['way/301841245'], h: 13.1, mat: 'brick', porch: { at: [-292, -125.95], w: 8, d: 2.8, h: 5.6 },
    ring: [[-304.4, -149.1], [-304.4, -143.6], [-305.2, -143.6], [-305.3, -131.6], [-304.6, -131.6], [-304.6, -126.0], [-279.4, -125.9], [-279.3, -154.2], [-291.1, -154.3], [-291.1, -156.7], [-300.4, -156.8], [-300.5, -149.0]] },
  { id: 'hillel', osm: ['way/301838026'], h: 5.4, mat: 'brickLt', flat: true, door: [-291, 330.5],
    ring: [[-308.4, 310.0], [-308.6, 330.3], [-286.2, 330.5], [-274.3, 330.6], [-274.1, 310.4]] },
  { id: 'lds', osm: ['way/301838025'], h: 4.7, mat: 'brickTn', slope: 0.18, door: [-296.3, 295.25],
    ring: [[-305.6, 262.1], [-304.9, 295.4], [-287.7, 295.1], [-288.3, 261.7]] },
  { id: 'akl', osm: ['way/301841244'], h: 10.2, mat: 'brick', porch: { at: [-358.5, -144.4], w: 5.5, d: 2.4, h: 4.6 },
    ring: [[-365.0, -157.3], [-351.9, -157.3], [-352.0, -153.6], [-348.2, -153.4], [-348.3, -148.2], [-350.2, -148.2], [-350.2, -145.9], [-352.0, -145.9], [-352.0, -144.2], [-365.0, -144.6]] },
  { id: 'akl-n', osm: [], h: 7.6, mat: 'brick', flat: true,
    ring: [[-369.6, -183.4], [-360.6, -183.1], [-361.1, -165.8], [-353.8, -165.6], [-354.0, -157.3], [-365.0, -157.3], [-364.7, -155.3], [-372.2, -155.5], [-371.7, -173.2], [-369.9, -173.1]] },
  { id: 'row-83', osm: ['way/301836574'], h: 10.4, mat: 'brickBr', porch: { at: [-359.5, 103.6], w: 6, d: 2.6, h: 4.6 },
    ring: [[-370.7, 79], [-370.5, 103.7], [-353.0, 103.5], [-353.0, 95.6], [-350.7, 95.6], [-350.8, 91], [-350.8, 86.2], [-353.1, 86.2], [-353.2, 75.7], [-343.9, 75.7], [-344, 62.8], [-370.9, 63.0], [-370.8, 75.5], [-365.9, 75.5], [-365.9, 79.0]] },
  { id: 'row-m195', osm: ['way/301840869'], h: 11.5, mat: 'brick', porch: { at: [-459.1, -175.2], w: 4.4, d: 2.2, h: 4.4, cols: 2, roof: 'flat' },
    ring: [[-477.5, -212.1], [-477.5, -204.8], [-478.5, -204.8], [-478.5, -202.6], [-477.5, -202.6], [-477.5, -194.7], [-472.9, -194.7], [-472.9, -188.2], [-465.6, -188.2], [-465.6, -185.2], [-465.6, -175.9], [-461.0, -175.9], [-461.0, -175.2], [-457.3, -175.2], [-457.3, -176.1], [-452.6, -176.1], [-452.6, -189.2], [-450.5, -189.2], [-450.6, -198.9], [-452.9, -198.9], [-452.9, -212.1], [-460.8, -212.1], [-460.8, -215.0], [-469.7, -214.9], [-469.7, -212.1]] },
  { id: 'row-m75', osm: ['way/301840871'], h: 15.6, mat: 'brick', porch: { at: [-361, -55.65], w: 7, d: 2.8, h: 6.2 },
    ring: [[-371.7, -96.0], [-371.4, -55.6], [-350.7, -55.7], [-350.7, -66.5], [-359.7, -66.5], [-359.8, -81.6], [-346.9, -81.7], [-347, -96.2]] },
  { id: 'row-297', osm: ['way/301838781'], h: 10.9, mat: 'brick', porch: { at: [-399.7, 318.4], w: 5, d: 2.4, h: 4.6 },
    ring: [[-408.5, 286.3], [-408.4, 299.2], [-409.9, 299.2], [-409.8, 311.8], [-408.4, 311.8], [-408.3, 318.5], [-391.1, 318.3], [-391.2, 311.1], [-394.1, 311.1], [-394.2, 299.4], [-381.9, 299.3], [-382.0, 288.2], [-382.1, 283.4], [-389.2, 283.4], [-389.1, 286.1], [-395.2, 286.2], [-396.2, 283.9], [-401.1, 283.9], [-402.0, 286.2]] },
  { id: 'row-m81', osm: ['way/301840870'], h: 13.1, mat: 'brickDk', porch: { at: [-394.9, -58.5], w: 5, d: 2.4, h: 4.6 },
    ring: [[-403.7, -95.1], [-403.8, -81.2], [-404.8, -81.2], [-404.8, -76.1], [-401.5, -76.1], [-401.5, -58.5], [-388.3, -58.5], [-388.2, -96.5], [-394.8, -96.5], [-394.8, -95.1]] },
  { id: 'row-151', osm: ['way/301836568'], h: 12.4, mat: 'brickTn', porch: { at: [-391.3, 164.1], w: 4.4, d: 2.2, h: 4.4, cols: 2 },
    ring: [[-407.4, 134.3], [-407.5, 167.6], [-398.7, 167.6], [-398.7, 161.2], [-394.6, 161.2], [-394.6, 164.1], [-388.0, 164.1], [-387.9, 146.5], [-388.4, 146.5], [-388.4, 141.4], [-394, 141.4], [-394, 144.1], [-395.1, 144.1], [-395.1, 146.5], [-396.3, 146.5], [-396.3, 134.3]] },
];

export async function build() {
  return covGroup('cov-west-greek', HOUSES.map((o) => ({ ...house(o), id: 'cov-greek-' + o.id })), { x: -285, z: -108, tx: -292, tz: -128 });
}
