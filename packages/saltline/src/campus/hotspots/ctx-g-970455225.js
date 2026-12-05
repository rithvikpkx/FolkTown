// one-storey service / garage block on the parking aisle west of Chauncey.
// OSM way/970455225 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (5.4 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[425.8,868.5],[382.4,867.7],[382.2,879.9],[425.7,880.8]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-970455225', 'way/970455225', RING, {top: 5.4, roof: 'flat', wall: 'brown', door: [[393,884],[404,884],[415,884]], mech: false, seed: 215});
}
