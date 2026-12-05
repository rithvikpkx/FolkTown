// Hotspot: Lafayette east of the Wabash, north band (x 1330..1756, z 1629..2134), list-7 coverage pass (alt/academic-eng). Cheap massing per the
// owner (nothing east of the river needs detail): Saint Ann Church and its neighbours, Hope Chapel, Surplus and Salvage, the school way/868184581 and small flat-roofed boxes. Heights from OSM defaults, roofs and wall colours from the ESRI aerial.
import { dpModule, dpLod, gardenApt, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l7-n1e';
const SPECS = [
  smallCom('way/998008191', 0, { wall: 'brick', hip: 'shingle', store: false, top: 6.0, sign: 'SAINT ANN CHURCH' }),
  smallCom('way/1204495099', 1, { wall: 'brick', store: false }),
  smallCom('way/1204495097', 2, { wall: 'brickD', store: false }),
  smallCom('way/1204495657', 3, { wall: 'brick', hip: 'shingleG', store: false }),
  smallCom('way/1204495660', 4, { wall: 'buff', store: false }),
  smallCom('way/333376495', 5, { wall: 'dpanel', top: 6.0, roll: true, sign: 'SURPLUS AND SALVAGE' }),
  smallCom('way/1204057061', 6, { wall: 'wpanel', roll: true }),
  smallCom('way/1204492406', 7, { wall: 'brickD', store: false }),
  smallCom('way/868184581', 8, { wall: 'brick', top: 8.0, store: false }),
  smallCom('way/1204056885', 9, { wall: 'buff', top: 7.5, hip: 'shingle', store: false, sign: 'HOPE CHAPEL' }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1500, z: 1850, yaw: 0 }, lod });
}
