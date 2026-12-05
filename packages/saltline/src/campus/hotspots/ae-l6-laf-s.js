// Hotspot: Lafayette, east of the Wabash (x 1702..1895, z -299..37), list-6 coverage pass (alt/academic-eng). The owner wants
// only cheap massing east of the river: CityBus's dark flat-roofed garage and offices with roll doors, and three flat-roofed
// commercial boxes, heights and wall colours from OSM and the ESRI aerial.
import { dpModule, dpLod, gardenApt, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l6-laf-s';
const SPECS = [
  smallCom('way/268945366', 0, { wall: 'dpanel', top: 8.0, store: false, roll: true, sign: 'CITYBUS' }),
  smallCom('way/970486586', 1, { wall: 'wpanel' }),
  smallCom('way/970486617', 2, { wall: 'brick' }),
  smallCom('way/970486537', 3, { wall: 'silver', roll: true }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1790, z: -130, yaw: 0 }, lod });
}
