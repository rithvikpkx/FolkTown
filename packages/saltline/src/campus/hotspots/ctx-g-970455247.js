// three-storey brick apartment block facing S Chauncey Ave.
// OSM way/970455247 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (10.5 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[511.7,776],[496.4,821.9],[512.1,827.1],[527.4,781.3]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-970455247', 'way/970455247', RING, {top: 10.5, roof: 'hip', wall: 'brown', balc: true, door: [502,803], seed: 243});
}
