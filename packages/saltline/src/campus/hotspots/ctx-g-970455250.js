// three-storey brick block on Pierce St.
// OSM way/970455250 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (10.5 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[406,700.9],[377.9,700],[377.3,720.3],[390.9,720.7],[390.9,722.2],[405.4,722.6]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-970455250', 'way/970455250', RING, {top: 10.5, roof: 'flat', wall: 'red', door: [407,711], seed: 250});
}
