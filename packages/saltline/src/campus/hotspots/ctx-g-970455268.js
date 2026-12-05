// two-storey L-shaped block on the Chauncey parking lot, doors on the Chauncey footpaths.
// OSM way/970455268 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (8.1 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[465.5,749.9],[439.4,749.3],[440.1,728],[429.8,727.5],[428.7,755.3],[432.4,759.5],[469.5,760.5],[474.3,756.9],[477.9,746.3],[482.4,733.4],[488.8,714.8],[478.5,711.2]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-970455268', 'way/970455268', RING, {top: 8.1, roof: 'flat', wall: 'brown', door: [[483,733],[478,746]], seed: 264});
}
