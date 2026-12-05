// three-storey apartment block with gable roof and siding.
// OSM way/970455244 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (12.5 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[552.6,871],[559.9,853.9],[523.9,838.7],[516.6,855.8]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-970455244', 'way/970455244', RING, {top: 12.5, roof: 'gable', wall: 'brown', siding: '#c9cfd2', balc: true, door: [538,866], seed: 236});
}
