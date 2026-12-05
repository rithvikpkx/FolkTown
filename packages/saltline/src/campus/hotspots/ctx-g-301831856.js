// Purdue building (building=university, unnamed) on the service road east of Marsteller St.
// OSM way/301831856 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (11.2 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[41.1,612.9],[41,652.3],[59,652.8],[59.2,640.6],[63.7,640.4],[64.1,632.4],[52.1,632.2],[52.3,629],[64.1,629.1],[63.9,613.8]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-301831856', 'way/301831856', RING, {top: 11.2, roof: 'flat', wall: 'purdue', frame: 'frame', ww: 1.4, door: [52,610], seed: 292});
}
