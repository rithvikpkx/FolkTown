// two/three-storey stepped apartment block at the south end of the parking court.
// OSM way/970455242 (unnamed, collider replaced). No photograph was found: a generic exterior from the footprint, the LiDAR top
// (9.7 m) and the house style of the block. Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js.
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[477.7,942.7],[457.6,936],[453,949.8],[460.9,952.4],[459.7,956],[451.8,953.4],[447.6,966.1],[457.6,969.4],[459.4,964],[469.2,967.3],[471.6,959.8],[464,957.3],[465.1,954],[473.1,956.7]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-970455242', 'way/970455242', RING, {top: 9.7, roof: 'flat', wall: 'buff', door: [474,950], seed: 229});
}
