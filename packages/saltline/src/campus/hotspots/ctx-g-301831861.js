// Purdue building (building=university, unnamed) on the parking aisle east of Sheetz St.
// OSM way/301831861 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (11.4 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[172.8,649.9],[172.6,671.5],[188.9,671.6],[189,659.5],[218.8,659.7],[218.9,650.3]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-301831861', 'way/301831861', RING, {top: 11.4, roof: 'flat', wall: 'purdue', frame: 'frame', ww: 1.4, door: [196,647], seed: 313});
}
