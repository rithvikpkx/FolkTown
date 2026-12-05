// alt/dorms-north Greek row (west of campus). Batch 1: Triangle Fraternity (way/159752228) on University St: a three-storey
// flat-roofed brick block (white roof in the aerial, reference/alt/greek/triangle-aerial-esri.jpg) with a two-storey hipped
// wing to the north-west and a two-storey link to the east, flat columned porch towards University St.
import { coverModule, FRAT, FRAT_BLOCK } from './lib/alt-dorms-north-cover.js';

export const ID = 'dn-cover-greek-west';

const specs = [
  { ...FRAT_BLOCK, id: 'way/159752228', name: 'Triangle Fraternity',
    parts: [
      { rect: [-262.2, 192.3, -232.5, 206.9] },
      { ...FRAT, rect: [-268.0, 206.9, -248.6, 223.4], floors: 2, rise: 2.8, entries: [] },
      { rect: [-248.6, 206.9, -236.6, 214.5], floors: 2, entries: [], top: 7.6 },
    ] },
];

const M = coverModule({ ID, view: { x: -215, z: 200, yaw: 0 }, specs, clusterR: 170 });
export const lod = M.lod;
export const build = M.build;
