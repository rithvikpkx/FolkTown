// Riverbend Apartments, 202 S River Rd (Crestview): a row of three-storey brick townhouses (4-bed, 2.5-bath) on River Rd with
// garage parking under the south end (OSM parking entrance at 724,872).
// OSM way/283273591 (collider replaced). No usable photograph was found; the exterior follows the listing: one 5.85 m townhouse
// per bay, each with its own door and stoop canopy on River Rd and two windows a floor, brick walls, an asphalt-shingle gable roof
// over the row. LiDAR top 11.1 m = eave 8.6 m (3 x 2.8 m) + 2.5 m roof rise. Kit: lib/ctx-apt-kit.js (pitched roof).
import { building, useTerrain, brick, shingles, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[759.2, 779.2], [721.2, 864.9], [733, 870.1], [771.6, 784.7]]; // 0-1 River Rd (west), 2-3 the back (east)
const N = 16, lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const DOORS = Array.from({ length: N }, (_, k) => lerp(RING[0], RING[1], (k + 0.5) / N));

export async function build(G) {
  useTerrain(G);
  return building('ctx-riverbend', {
    mats: { brick: brick([156, 92, 66], { seed: 71, mortar: '#b2a899' }), shingle: shingles([74, 70, 66], { seed: 73 }) },
    far: { wall: '#93593f', win: '#2f3a44', frame: '#e6e2d8', bay: 2.9, storey: 2.8, ww: 1.1, wh: 1.4, sill: 0.8 },
    masses: [{
      ring: RING, top: 8.6, fh: 2.8, bay: 2.92, mat: 'brick', cap: 'white',
      win: { w: 1.1, h: 1.4, sill: 0.8, frame: 'white', sillBuf: 'precast' },
      roof: { pitch: 2.5, mat: 'shingle', gable: true, over: 0.45 },
      style: (c) => (c.L < 3 ? { win: false } : {}),
    }],
    entrances: DOORS.map((at) => ({ at, w: 1.0, h: 2.2, canopyMat: 'white', depth: 1.0, walk: 1.5 })),
    site: {
      apron: 1.2, shrubStep: 2.2,
      trees: edgePts(RING, 0, { step: 14, off: 6, t0: 7, t1: 7, sp: 'maple' }),
    },
    replaces: ['way/283273591'],
  });
}
