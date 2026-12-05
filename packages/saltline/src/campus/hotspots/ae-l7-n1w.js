// Hotspot: Lafayette east of the Wabash, north band (x 1141..1246, z 1658..1928), list-7 coverage pass (alt/academic-eng). Cheap massing per the
// owner (nothing east of the river needs detail): three white flat-roofed industrial / commercial boxes with roll doors. Heights from OSM defaults, roofs and wall colours from the ESRI aerial.
import { dpModule, dpLod, gardenApt, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l7-n1w';
const SPECS = [
  smallCom('way/1204495668', 0, { wall: 'wpanel', top: 7.0, store: false, roll: true }),
  smallCom('way/1204495692', 1, { wall: 'wpanel', top: 5.5, roll: true }),
  smallCom('way/1210842226', 2, { wall: 'silver', top: 5.5, roll: true }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1200, z: 1790, yaw: 0 }, lod });
}
