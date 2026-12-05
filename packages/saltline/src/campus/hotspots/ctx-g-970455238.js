// two-storey L-shaped apartment block on the parking court.
// OSM way/970455238 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (8.6 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[511.6,941.3],[522.5,945],[533.1,913.9],[528,905.2],[496.3,894.4],[492.9,904.6],[521,914.1]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-970455238', 'way/970455238', RING, {top: 8.6, roof: 'flat', wall: 'red', door: [514,928], seed: 222});
}
