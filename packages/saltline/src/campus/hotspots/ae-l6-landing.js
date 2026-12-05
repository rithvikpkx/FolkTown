// Hotspot: west bank between the levee and the river, State St to the north (x 980..1321, z 285..697), list-6 coverage pass
// (alt/academic-eng), from the ESRI aerial: four three-storey apartment bars (way/283273606..609), the long diagonal bar and its
// neighbour (way/283273602, 603), the flat-roofed shopping plaza (way/283273599, 230052563, 283273598) with storefronts on the
// parking side, a small commercial box (way/283273593) and the four-storey flat-roofed apartment block way/860684567.
import { dpModule, dpLod, gardenApt, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l6-landing';
const SPECS = [
  ...['way/283273606', 'way/283273607', 'way/283273608', 'way/283273609'].map((id, k) => gardenApt(id, k, { roof: 'shingleG' })),
  gardenApt('way/283273602', 4, { roof: 'shingleG', wall: 'brickD' }),
  gardenApt('way/283273603', 5, { roof: 'shingle' }),
  smallCom('way/283273599', 0, { front: [1227, 451], wall: 'buff', top: 6.5, roll: true }),
  smallCom('way/230052563', 1, { front: [1151, 449], wall: 'brick', top: 6.0 }),
  smallCom('way/283273598', 2, { front: [1112, 449], wall: 'dpanel', top: 5.5 }),
  smallCom('way/283273593', 3, { wall: 'brickD' }),
  gardenApt('way/860684567', 6, { flat: true, levels: 4, wall: 'brickD', up: 'buff' }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1150, z: 470, yaw: 0 }, lod });
}
