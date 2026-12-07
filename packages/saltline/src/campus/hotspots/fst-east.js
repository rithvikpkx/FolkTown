// First Street Towers East (FSTE, 2009, RATIO Architects; 1230 First St): five-storey red-brick residence tower, a long N-S spine with gabled
// wing heads at both ends, gabled cross-arms stepping out east and west, glazed stair slots at the inner corners, and a full-height limestone
// bay on each long side at mid-length under a taller cross gable (the west bay, facing Central across the courtyard, carries the entrance).
// FST West (fst-west.js) is this building mirrored about Central's axis, so the plan lives in EAST_SPEC below and is shared.
// Read from reference/alt/fst/ (notes.md; commons-meredith-s-view-fste-east, flickr-studentlife-48712066906-from-meredith-s,
// yt-kA_Kg6XFMW8-tower-review, exponent-stock4 (bay/gable detail), exponent-paley2..4), the Purdue GIS footprint (gis.fste) and USGS 3DEP
// LiDAR (data/raw/alt-dorms-w/lidar-fst.npz): eaves 15.0 m, ridges 18.5 m (slope ~34 deg), cross gable 16.3 / 21.5 m, stair roofs ~14 m.
// build() -> contract object; shared kit lib/alt-dorms-w-fst.js (building/roof/gable/bay engine), site lib/alt-dorms-w-modern.js westSite.
import { kit } from './lib/g5-farwest-kit.js';
import { fstMats, fstKit, mirror } from './lib/alt-dorms-w-fst.js';
import { westSite } from './lib/alt-dorms-w-modern.js';
import data from './data/alt-dorms-w.json';
import { leafyShrubs } from './lib/alt-dorms-w-fh.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/fst-east.json';

const ZC = 267.6; // the tower is symmetric about this line (bays, cross gable)
const T = 15.0, ST = { top: 14.6 }, NB = { top: 16.3 };
// plan (GIS, simplified 0.3 m), tag of vertex i = edge i -> i+1 (see lib header)
const RING = [
  [-805.39, 291.75, 'a'], [-805.37, 281.26, 'w'], [-814.72, 281.25, 'w'], [-814.64, 274.2, 'p'], [-814.23, 274.2, 'w'], [-814.23, 271.85, 'bay', { bayTop: 16.4 }],
  [-814.23, 263.35, 'w'], [-814.21, 261.03, 'p'], [-814.62, 261.03, 'w'], [-814.67, 253.98, 'w'], [-805.33, 254.0, 'a'], [-805.31, 243.52, 'w'],
  [-818.13, 243.57, 's', ST], [-818.13, 239.86, 's', { ...ST, door: true }], [-821.76, 239.65, 'w'], [-821.74, 230.39, 'h'], [-832.18, 230.37, 'w'],
  [-832.21, 238.45, 'p'], [-833.26, 238.45, 'p'], [-833.26, 237.48, 'w'], [-842.43, 237.48, 'a'], [-842.45, 247.95, 'w'], [-825.26, 247.99, 'w'],
  [-825.28, 261.01, 'p'], [-825.69, 261.01, 'w'], [-825.69, 263.35, 'bay', { bayTop: 16.4 }], [-825.69, 271.85, 'w'], [-825.71, 274.18, 'p'],
  [-825.31, 274.18, 'w'], [-825.33, 287.2, 'w'], [-842.52, 287.17, 'a'], [-842.54, 297.65, 'w'], [-833.36, 297.67, 'p'], [-833.34, 296.72, 'p'],
  [-832.3, 296.72, 'w'], [-832.31, 304.79, 'h'], [-821.87, 304.81, 'w'], [-821.93, 295.35, 's', { ...ST, door: true }], [-818.23, 295.36, 's', ST],
  [-818.22, 291.65, 'w'],
];
const NORTH = { // roof blocks of the north half (mirrored for the south)
  blocks: [
    { r: [-832.2, 230.37, -821.75, 248.0], ax: 'z', top: T, ends: { N: 'g', S: 'h' }, clip: { S: [-827, -1e4, 1e4, 1e4] } }, // north wing head; hip runs into the NW arm
    { r: [-842.45, 237.48, -827.0, 247.97], ax: 'x', top: T, ends: { W: 'g' } }, // NW cross-arm, west gable
    { r: [-820.0, 243.52, -805.3, 254.0], ax: 'x', top: T, ends: { E: 'g' }, clip: { N: [-814.35, -1e4, 1e4, 1e4] } }, // NE cross-arm (north slope = spine hip plane)
  ],
  flats: [{ r: [-821.75, 239.7, -818.13, 243.55], y: 14.05, ph: 0.55 }], // stair connector
  vents: [[-838.5, 240.2], [-829.5, 236.0], [-811.0, 251.5], [-817.0, 256.0]],
};
const SOUTH = mirror(NORTH, 'z', ZC);
export const EAST_SPEC = {
  top: T, ring: RING,
  blocks: [
    ...NORTH.blocks, ...SOUTH.blocks,
    { r: [-825.3, 243.55, -814.65, 291.65], ax: 'z', top: T, ends: { N: 'h', S: 'h' } }, // spine, hipped both ends
    { r: [-825.69, 261.02, -814.21, 274.19], ax: 'x', top: 16.3, ridge: 21.5, ends: { W: 'g', E: 'g' }, gwin: { W: { w: 1.0, h: 1.45, y: 0.5 }, E: { w: 1.0, h: 1.45, y: 0.5 } } }, // mid cross gable over the bays
  ],
  flats: [...NORTH.flats, ...SOUTH.flats],
  bays: [{ c: [-825.69, ZC], n: [-1, 0], hw: 4.25, top: 16.4, door: true }, { c: [-814.21, ZC], n: [1, 0], hw: 4.25, top: 16.4 }],
  walls: [{ a: [-825.3, 261.02], b: [-814.65, 261.02], n: [0, -1], y0: 14.2, top: 16.3 }, { a: [-825.3, 274.19], b: [-814.65, 274.19], n: [0, 1], y0: 14.2, top: 16.3 }],
  pipes: [[-825.82, 262.2, 16.3], [-825.82, 273.0, 16.3], [-814.08, 262.2, 16.3], [-814.08, 273.0, 16.3], [-832.33, 231.0, T], [-821.6, 231.0, T], [-832.44, 304.2, T], [-821.72, 304.2, T]],
  vents: [...NORTH.vents, ...SOUTH.vents],
};
export const FLOORS = [0, 3, 6, 9, 12];
export const FSTE_SOLID = [[-805.39, 291.75], [-805.37, 281.26], [-814.72, 281.25], [-814.64, 274.2], [-814.23, 274.2], [-814.23, 271.79], [-813.28, 271.65], [-812.4, 268.38], [-812.93, 268.24], [-812.93, 267.0], [-812.4, 266.86], [-813.46, 266.54], [-814.03, 264.38], [-813.12, 264.14], [-814.29, 262.9], [-814.21, 261.03], [-814.62, 261.03], [-814.67, 253.98], [-805.33, 254.0], [-805.31, 243.52], [-818.13, 243.57], [-818.13, 239.86], [-821.76, 239.65], [-821.74, 230.39], [-832.18, 230.37], [-832.21, 238.49], [-833.26, 238.4], [-833.26, 237.49], [-842.43, 237.48], [-842.45, 247.95], [-825.26, 247.99], [-825.28, 261.01], [-825.69, 261.01], [-825.69, 263.42], [-826.65, 263.56], [-826.8, 264.11], [-826.07, 264.32], [-826.65, 266.47], [-827.38, 266.27], [-827.53, 266.83], [-827.0, 266.97], [-827.01, 268.21], [-827.54, 268.35], [-826.42, 271.77], [-825.63, 272.27], [-825.71, 274.18], [-825.31, 274.18], [-825.33, 287.2], [-842.52, 287.17], [-842.54, 297.65], [-833.36, 297.67], [-833.34, 296.67], [-832.3, 296.76], [-832.31, 304.79], [-821.87, 304.81], [-821.93, 295.35], [-818.23, 295.36], [-818.22, 291.65]];

// shared tower site furniture: lamps, racks, benches along the courtyard walk (x mirrored for the west tower)
export function towerSite(K, { id, centre, rect, mx = (x) => x, solid }) {
  const L = (p) => [mx(p[0]), p[1]];
  const ang = (a) => (mx(1) < 0 ? Math.PI - a : a);
  const site = westSite(K, {
    id, centre, r: 60, rect: rect, avoid: [solid],
    lamps: [[-846.5, 247], [-846.5, 286], [-835.5, 262.5], [-830, 226.5], [-812, 226.5], [-801, 258], [-801, 279], [-830, 309]].map(L),
    racks: [[-831.5, 275.5, Math.PI / 2, 6], [-816, 300.5, 0, 4]].map(([x, z, a, n]) => [...L([x, z]), ang(a), n]),
    benches: [[-840.2, 258.5, Math.PI / 2], [-840.2, 276.7, Math.PI / 2], [-835.5, 252.2, 0]].map(([x, z, a]) => [...L([x, z]), mx(1) < 0 ? -a : a]),
  });
  // hedges and mulch beds along the long faces, either side of the bay entrance
  for (const [x0, z0, x1, z1] of [[-827.3, 249.5, -826.1, 259.5], [-827.3, 275.8, -826.1, 285.6], [-813.8, 255.5, -812.6, 259.5], [-813.8, 275.8, -812.6, 279.8]]) {
    const a = mx(x0), b = mx(x1), xa = Math.min(a, b), xb = Math.max(a, b);
    K.fillPoly(K.B.mulch, [[xa, z0], [xb, z0], [xb, z1], [xa, z1]], 0.04, 0.5);
    const pts = []; for (let z = z0 + 0.6; z < z1; z += 1.25) pts.push([(xa + xb) / 2, z]); K.shrubs(pts, 0.5, 0.85);
  }
  for (const z of [264.6, 270.6]) K.bollard(mx(-831.0), z);
  return site;
}

export async function build() {
  const K = kit('fst-east', fstMats(), { FAR: 250 }); leafyShrubs(K);
  const S = fstKit(K, { floors: FLOORS, slope: 0.667, storey: 3.0 });
  S.building(EAST_SPEC);
  const site = towerSite(K, { id: 'fst-east', centre: [-824, 268], rect: [-866, 222, -782, 314], solid: FSTE_SOLID });
  const h = K.finish({ solids: [FSTE_SOLID], centre: [-824, 268], trees: site.trees, stats: {} });
  // ground floor from the FMS plan (room kit, auto mode): the west bay's two glass door faces and the two stair-slot doors
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ ...h, view: { x: -858, z: 268, yaw: -Math.PI / 2 }, replaces: ['way/283274999'] }, { auto: true, stoops: false });
}
