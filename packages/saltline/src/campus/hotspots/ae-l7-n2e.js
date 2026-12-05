// Hotspot: Lafayette east of the Wabash, north band (x 1427..1741, z 2885..3482), list-7 coverage pass (alt/academic-eng). Cheap massing per the
// owner (nothing east of the river needs detail): two-storey apartment buildings (way/1204495730..732), a hip-roofed hall, a red-roofed barn-like building and white flat-roofed commercial boxes. Heights from OSM defaults, roofs and wall colours from the ESRI aerial.
import { dpModule, dpLod, gardenApt, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l7-n2e';
const SPECS = [
  gardenApt('way/1204495730', 0, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/1204495731', 1, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/1204495732', 2, { levels: 2, roof: 'shingle' }),
  smallCom('way/1204495733', 3, { wall: 'brick', hip: 'shingleG', store: false }),
  gardenApt('way/1204495739', 4, { levels: 2, roof: 'shingleG' }),
  smallCom('way/1211923602', 5, { wall: 'wpanel', hip: 'red', store: false, roll: true }),
  smallCom('way/1211899745', 0, { wall: 'brick' }),
  smallCom('way/1211899735', 1, { wall: 'dpanel' }),
  smallCom('way/1211899739', 4, { wall: 'wpanel', top: 6.5, roll: true }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1600, z: 3150, yaw: 0 }, lod });
}
