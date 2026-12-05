// three-storey L-shaped block north of State St, door on the east sidewalk.
// OSM way/1093265929 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (11.1 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[699.9,419.8],[700.5,387.7],[669.3,387],[668.9,402.6],[692.1,403.3],[691.9,419.5]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-1093265929', 'way/1093265929', RING, {top: 11.1, roof: 'flat', wall: 'buff', door: [704,404], seed: 285});
}
