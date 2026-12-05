// Hotspot: Lafayette, east of the Wabash (x 1682..1818, z 420..699), list-6 coverage pass (alt/academic-eng). Cheap massing,
// per the owner: flat-roofed brick and panel boxes for the downtown-edge blocks (Clear River Church's two buildings, Jane's
// Gourmet Catering, Lafayette Urban Ministry and four unnamed blocks) and a three-storey flat-roofed apartment block.
import { dpModule, dpLod, gardenApt, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l6-laf-n';
const SPECS = [
  smallCom('way/567556192', 0, { wall: 'buff', store: false, sign: 'CLEAR RIVER CHURCH' }),
  smallCom('way/283537204', 1, { wall: 'wpanel', store: false }),
  smallCom('way/567556189', 2, { wall: 'brick' }),
  smallCom('way/675530189', 3, { wall: 'brickD' }),
  smallCom('way/220562774', 4, { wall: 'brick' }),
  smallCom('way/675530236', 5, { wall: 'brickO' }),
  smallCom('way/675530191', 6, { wall: 'brick', top: 7.5, store: false, sign: 'LAFAYETTE URBAN MINISTRY' }),
  smallCom('way/283537203', 7, { wall: 'brickD' }),
  gardenApt('way/887914216', 0, { flat: true, levels: 3, wall: 'brickD', up: 'brick' }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1740, z: 560, yaw: 0 }, lod });
}
