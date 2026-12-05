// three-storey apartment block east of S Chauncey Ave, long side on the parking court.
// OSM way/970455224 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (11.8 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[488.3,887.9],[536.7,904.1],[541.2,890.5],[492.9,874.3]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-970455224', 'way/970455224', RING, {top: 11.8, roof: 'hip', wall: 'tan', siding: '#d8d2c2', balc: true, door: [512,900], seed: 208});
}
