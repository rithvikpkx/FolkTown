// First Street Towers West (FSTW, 2010, RATIO Architects; 1240 First St). The same five-storey red-brick tower as FST East, mirrored about
// Central's axis (x = -888.7; GIS footprints agree within ~0.3 m): N-S spine with gabled wing heads at both ends, gabled cross-arms, glazed
// stair slots, and a limestone bay on each long side under a taller cross gable; the east bay (facing Central across the courtyard) is the entrance.
// References: reference/alt/fst/ (exponent-delays (west tower under construction), commons-meredith-s-view-fste-east, tower-review, stock4),
// Purdue GIS (gis.fstw), USGS 3DEP LiDAR (eaves ~15 m, ridges ~18.4 m). Plan and site furniture are shared with fst-east.js.
import { kit } from './lib/g5-farwest-kit.js';
import { fstMats, fstKit, mirror } from './lib/alt-dorms-w-fst.js';
import { EAST_SPEC, FLOORS, towerSite } from './fst-east.js';
import { leafyShrubs } from './lib/alt-dorms-w-fh.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/fst-west.json';

const AX = -888.7, mx = (x) => 2 * AX - x;
// GIS footprint (simplified 0.3 m) for physics
const FSTW_SOLID = [[-959.28, 295.11], [-955.65, 295.31], [-955.67, 304.57], [-952.32, 304.58], [-952.32, 304.27], [-945.23, 304.59], [-945.2, 296.47], [-944.15, 296.56], [-944.15, 297.47], [-934.98, 297.49], [-934.97, 294.13], [-935.28, 294.13], [-934.96, 287.01], [-952.14, 286.97], [-952.11, 273.95], [-951.71, 273.96], [-951.7, 271.54], [-950.74, 271.4], [-949.86, 268.13], [-950.39, 267.99], [-950.39, 266.75], [-949.86, 266.61], [-950.01, 266.05], [-950.74, 266.24], [-951.31, 264.08], [-950.58, 263.88], [-951.77, 262.69], [-951.68, 260.78], [-952.09, 260.78], [-952.07, 247.75], [-934.89, 247.78], [-934.88, 244.43], [-935.19, 244.43], [-934.87, 237.31], [-944.04, 237.3], [-944.12, 238.29], [-945.11, 238.2], [-945.1, 230.17], [-955.54, 230.15], [-955.48, 239.61], [-959.18, 239.6], [-959.39, 243.24], [-972.01, 243.22], [-972.02, 246.58], [-971.71, 246.58], [-972.03, 253.7], [-962.68, 253.72], [-962.76, 260.76], [-963.16, 260.76], [-963.17, 263.18], [-964.12, 263.31], [-964.27, 263.86], [-963.36, 264.11], [-963.94, 266.27], [-964.85, 266.03], [-965.0, 266.58], [-964.47, 266.73], [-964.88, 268.55], [-963.89, 271.52], [-963.1, 272.02], [-963.19, 273.93], [-962.78, 273.94], [-962.73, 280.98], [-972.08, 280.97], [-971.79, 288.09], [-972.1, 288.09], [-972.1, 291.45], [-959.27, 291.39]];
export const WEST_SPEC = mirror(EAST_SPEC, 'x', AX);

export async function build() {
  const K = kit('fst-west', fstMats({ seed: 73 }), { FAR: 250 }); leafyShrubs(K);
  const S = fstKit(K, { floors: FLOORS, slope: 0.667, storey: 3.0 });
  S.building(WEST_SPEC);
  const site = towerSite(K, { id: 'fst-west', centre: [-954, 268], rect: [mx(-782), 222, mx(-866), 314], mx, solid: FSTW_SOLID });
  const h = K.finish({ solids: [FSTW_SOLID], centre: [-954, 268], trees: site.trees, stats: {} });
  // ground floor from the FMS plan (room kit, auto mode): the east bay's two glass door faces and the two stair-slot doors
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ ...h, view: { x: mx(-858), z: 268, yaw: Math.PI / 2 }, replaces: ['way/283274997'] }, { auto: true, stoops: false });
}
