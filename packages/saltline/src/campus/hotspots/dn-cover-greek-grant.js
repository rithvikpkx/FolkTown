// alt/dorms-north Greek row, batch 2: the large two- and three-storey houses along N Grant St between Stadium Ave and
// Northwestern Ave (west side by the Northwestern Ave garage, east side along Sylvia St). OSM has no names for them; the
// coordinator treats them as chapter houses / large residential, so they use the FRAT variants. Massing and roofs from the
// aerial (reference/alt/greek/grant-aerial-esri.jpg, Esri; the white flat roof of way/301932785 shows), heights from the lidar.
// The aerial is newer than the OSM / lidar data by the garage; footprints and heights follow the collider data.
import { coverModule, FRAT, FRAT_BLOCK, FRAT_COLONIAL, FRAT_TUDOR } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-greek-grant';

const specs = [
  // west of Grant St
  { ...FRAT_BLOCK, id: 'way/301932789', wall: 'brickBrown' },
  { ...FRAT, id: 'way/301932790' },
  { ...FRAT_COLONIAL, id: 'way/301932786', parts: [{ rect: [274.2, -212.2, 297.0, -197.0] }] },
  { ...FRAT_BLOCK, id: 'way/301932785', floors: 2, wall: 'brickTan', belts: [],
    parts: [
      { rect: [282.5, -191.9, 296.8, -182.8] },
      { rect: [287.5, -182.8, 295.9, -161.6], entries: [] },
    ] },
  // east of Grant St, along Sylvia St
  { ...FRAT_TUDOR, id: 'way/301932792', rise: 3.8 },
  { ...FRAT_COLONIAL, id: 'way/301932791' },
  { ...FRAT, id: 'way/301932793', wall: 'brickBrown' },
  { ...FRAT_BLOCK, id: 'way/301932794', wall: 'brickRed' },
];

const M = coverModule({ ID, view: { x: 330, z: -260, yaw: 0 }, specs, clusterR: 170 });
export const lod = M.lod;
export const build = M.build;
