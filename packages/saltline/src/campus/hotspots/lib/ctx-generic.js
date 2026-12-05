// Generic exteriors for the unnamed blocks on the context list (team context): one call per footprint on top of
// lib/ctx-apt-kit.js. Lives in lib/ so the hotspot glob does not register it.
//
//   export async function build(G) { useTerrain(G); return generic('ctx-g-970455224', 'way/970455224', RING, {
//     top: 11.8,                 // LiDAR top (m above the base, parapet or ridge included)
//     roof: 'flat' | 'hip' | 'gable',  // pitched forms need a 4-point ring, else flat
//     wall: 'red' | 'brown' | 'tan' | 'buff' | 'purdue' | [r, g, b],   // brick
//     siding: '#d9d4c4',        // optional lap siding above a brick ground floor
//     door: [x, z] | [[x, z], ...],    // a point near the entrance face; projected onto the nearest wall
//     balc: true,               // stacked balconies in alternate bays of the long faces
//     store: true,              // one-storey storefront glazing on the door face
//     frame: 'white' | 'frame' | 'dark', seed,
//     parts: [ring, ...],       // optional: the footprint as overlapping 4-point wings, each with its own hip / gable roof
//   }); }
//
// Storeys come from the height: flat roofs keep 0.9 m of parapet, pitched roofs a rise of min(2.8, top / 4).
import { building, brick, shingles, panel } from './ctx-apt-kit.js';

const BRICKS = {
  red: [[146, 70, 54], '#b1a89c', '#8a4636'], brown: [[118, 74, 58], '#a59a8e', '#6e4838'], tan: [[176, 140, 104], '#b3a796', '#a8825f'],
  buff: [[196, 170, 128], '#cfc6b4', '#bca07a'], purdue: [[150, 88, 62], '#b7aea2', '#8d5640'],
};
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

// nearest wall to a point: { i, at: [x, z] } with `at` on the face, kept 1.5 m off its corners
function onWall(ring, p) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = len(a, b); if (L < 2.5) continue;
    const t = Math.max(1.5 / L, Math.min(1 - 1.5 / L, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (L * L)));
    const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = len(q, p);
    if (!best || d < best.d) best = { d, i, at: q };
  }
  return best;
}

export function generic(id, way, ring0, o) {
  const ring = area(ring0) > 0 ? ring0 : [...ring0].reverse();
  const parts = (o.parts || [ring]).map((r) => (area(r) > 0 ? r : [...r].reverse()));
  const pitched = (o.roof === 'hip' || o.roof === 'gable') && parts.every((r) => r.length === 4);
  const rise = pitched ? Math.min(2.8, o.top / 4) : 0, wallTop = pitched ? o.top - rise : o.top;
  const n = Math.max(1, Math.round((wallTop - (pitched ? 0.3 : 0.9)) / 3.1)), fh = (wallTop - (pitched ? 0.3 : 0.9)) / n;
  const [rgb, mortar, farHex] = Array.isArray(o.wall) ? [o.wall, '#b1a89c', '#8a5a46'] : BRICKS[o.wall || 'red'];
  const mats = { brick: brick(rgb, { seed: o.seed ?? 17, mortar }) };
  if (o.siding) mats.siding = panel(o.siding, { n: 2, pw: 6, ph: 0.24, rough: 0.8, metal: 0 });
  if (pitched) mats.shingle = shingles(o.shingle || [60, 58, 58], { seed: (o.seed ?? 17) + 2 });
  const frame = o.frame || 'white';
  const doors = (Array.isArray(o.door?.[0]) ? o.door : [o.door]).filter(Boolean).map((p) => onWall(ring, p));
  const doorFaces = new Set(doors.map((d) => d.i)), faceIdx = (f) => ring.findIndex((p) => len(p, f.a) < 0.01);
  // the long faces (balconies) are those at least 0.7 x the longest
  const Lmax = Math.max(...ring.map((p, i) => len(p, ring[(i + 1) % ring.length])));
  let cx = 0, cz = 0; for (const p of ring) { cx += p[0] / ring.length; cz += p[1] / ring.length; }
  const massOf = (ring) => ({
    ring, top: wallTop, fh, bay: o.bay ?? 3.0, mat: o.siding ? 'siding' : 'brick', cap: pitched ? 'white' : (o.cap || 'precast'),
    win: { w: o.ww ?? 1.2, h: 1.5, sill: 0.9, frame, ...(o.siding ? {} : { sillBuf: 'stone' }) },
    roof: pitched ? { pitch: rise, mat: 'shingle', gable: o.roof === 'gable', over: 0.45 } : { ph: 0.9, mech: o.mech === false ? [] : [[cx, cz, 2.6, 2.2, 1.4, 0]] },
    ...(o.siding ? { pod: { h: fh + 0.3, mat: 'brick', store: false } } : {}),
    ...(o.store ? { pod: { h: 4.2, mat: 'brick', store: (f) => doorFaces.has(faceIdx(f)) } } : {}),
    style: (c) => {
      if (c.L < 2.4) return { win: false };
      if (o.balc && c.L >= 0.7 * Lmax && c.n >= 3 && c.i % 2 === 1 && !doorFaces.has(faceIdx(c.f))) return { balc: { d: 1.2, slab: 'precast', rail: 'iron' } };
      return {};
    },
  });
  return building(id, {
    mats,
    far: { wall: o.siding || farHex, win: '#2f3a44', frame: frame === 'white' ? '#ecebe4' : '#4a3a2c', bay: o.bay ?? 3.0, storey: fh, ww: o.ww ?? 1.2, wh: 1.5, sill: 0.9 },
    masses: parts.map(massOf),
    entrances: doors.map((d) => ({ at: d.at, w: o.doorW ?? 2.0, canopyMat: frame === 'white' ? 'white' : 'dark', depth: 1.2, walk: o.walk ?? 2.5 })),
    site: { apron: o.apron ?? 1.4, ...(o.trees ? { trees: o.trees } : {}), ...(o.lamps ? { lamps: o.lamps } : {}) },
    replaces: [way],
  });
}
