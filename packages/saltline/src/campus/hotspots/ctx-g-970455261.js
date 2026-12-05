// two/three-storey apartment block on Harrison St (building=apartments).
// OSM way/970455261 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (8.5 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[391.1,808.3],[436,809.9],[436.4,798.4],[380,796.3],[379.3,815.3],[390.8,815.7]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-970455261', 'way/970455261', RING, {top: 8.5, roof: 'flat', wall: 'tan', balc: true, door: [408,797], seed: 257});
}
