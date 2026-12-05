// three-storey apartment block with hip roof and siding.
// OSM way/970455278 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (11 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[564.4,851.8],[571.1,835.8],[534.7,820.6],[528.1,836.7]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-970455278', 'way/970455278', RING, {top: 11, roof: 'hip', wall: 'red', siding: '#e0dccf', balc: true, door: [552,826], seed: 271});
}
