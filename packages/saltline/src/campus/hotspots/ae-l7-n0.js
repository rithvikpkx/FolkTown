// Hotspot: Lafayette east of the Wabash, x 1556..1773, z 1389..1608, list-7 coverage pass (alt/academic-eng). Cheap massing
// per the owner, from the ESRI aerial: the Lafayette Sanitation Department's silver-roofed garage with roll doors, the
// Cartesian Corporation works (a large brick and panel industrial block), Buckles Feed Depot (red metal hip) and the Bauer
// Community Center (dark flat roof).
import { dpModule, dpLod, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l7-n0';
const SPECS = [
  smallCom('way/955895146', 0, { wall: 'silver', top: 6.0, store: false, roll: true, sign: 'LAFAYETTE SANITATION' }),
  smallCom('way/1204056895', 1, { wall: 'brickD', top: 8.0, store: false, roll: true, sign: 'CARTESIAN' }),
  smallCom('way/955895162', 2, { wall: 'wpanel', top: 5.0, hip: 'red', sign: 'BUCKLES FEED DEPOT' }),
  smallCom('way/476470905', 3, { wall: 'brick', top: 6.0, store: false, sign: 'BAUER COMMUNITY CENTER' }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1660, z: 1500, yaw: 0 }, lod });
}
