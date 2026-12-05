// Hotspot: two two-storey terrace rows on the west bank (way/860840032, 860840033; x 1267..1337, z -1124..-1089), list-6
// coverage pass (alt/academic-eng): brick ground floor, siding above, dark shingle hips, from the ESRI aerial.
import { dpModule, dpLod, gardenApt, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l6-terr';
const SPECS = [
  gardenApt('way/860840032', 0, { levels: 2, roof: 'shingleG', wall: 'brickO' }),
  gardenApt('way/860840033', 1, { levels: 2, roof: 'shingleG', wall: 'brickO' }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1300, z: -1070, yaw: 0 }, lod });
}
