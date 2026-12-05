// Purdue building (building=university, unnamed) west of the Sheetz St sidewalk.
// OSM way/301831858 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (12.2 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[125.6,700.2],[126.3,755.1],[142.4,754.9],[142.3,741.7],[141.9,713.5],[141.7,700]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-301831858', 'way/301831858', RING, {top: 12.2, roof: 'flat', wall: 'purdue', frame: 'frame', ww: 1.4, door: [145,714], seed: 299});
}
