// Purdue building (building=university, unnamed) west of the Sheetz St sidewalk.
// OSM way/301831860 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (10 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[113.6,649.9],[112.9,666.1],[132.2,665.3],[132.2,653],[141.7,652.6],[141.9,631.3],[125.6,631.8],[125.4,649.9]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-301831860', 'way/301831860', RING, {top: 10, roof: 'flat', wall: 'purdue', frame: 'frame', ww: 1.4, door: [145,645], seed: 306});
}
