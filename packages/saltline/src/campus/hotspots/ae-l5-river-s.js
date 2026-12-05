// Hotspot: River Rd / levee strip, south half (x 796..999, z 363..756), list-5 coverage pass (alt/academic-eng). River Market
// Apartments (four-storey white flat-roofed L-bar), a dark-roofed apartment block, and the commercial strip on River Rd:
// La Hacienda (tile hip), Village Bottle Shoppe, Campus Inn and Bruno's Pizza as one-storey storefront boxes. Coverage bar.
import { dpModule, dpLod, gardenApt, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l5-river-s';
const SPECS = [
  gardenApt('way/116427242', 0, { flat: true, levels: 4, up: 'wpanel', wall: 'brickD', sign: 'RIVER MARKET' }),
  gardenApt('way/955677968', 1, { roof: 'shingleG' }),
  smallCom('way/283273595', 0, { front: [955, 439], wall: 'buff', hip: 'tile', sign: 'LA HACIENDA', signColor: '#c8322a' }),
  smallCom('way/283273601', 1, { front: [966, 397], wall: 'brick', sign: 'VILLAGE BOTTLE SHOPPE' }),
  smallCom('way/116427245', 2, { front: [912, 536], wall: 'brickD', sign: 'CAMPUS INN' }),
  smallCom('way/116427235', 3, { front: [961.7, 557.5], wall: 'brick', sign: "BRUNO'S PIZZA", signColor: '#e8d27a' }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 900, z: 560, yaw: 0 }, lod });
}
