// two-storey apartment block off S River Rd (building=apartments).
// OSM way/968223044 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (7.9 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[629.6,815.5],[667.5,839.1],[677.4,823.2],[639.6,799.5]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-968223044', 'way/968223044', RING, {top: 7.9, roof: 'gable', wall: 'red', balc: true, door: [645,832], seed: 278});
}
