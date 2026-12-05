// Hotspot: Lafayette east of the Wabash, north band (x 1015..1380, z 2650..3184), list-7 coverage pass (alt/academic-eng). Cheap massing per the
// owner (nothing east of the river needs detail): two-storey dark-roofed condominium and apartment buildings in the wooded hills, from the shared garden-apartment kit. Heights from OSM defaults, roofs and wall colours from the ESRI aerial.
import { dpModule, dpLod, gardenApt, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l7-n2w';
const SPECS = [
  gardenApt('way/1211898014', 0, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/1204495769', 1, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/1204495752', 2, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/1204495753', 3, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/1204495761', 4, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/1204495760', 5, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/1204495758', 6, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/1204495757', 7, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/1204495775', 8, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/1204495734', 9, { levels: 2, roof: 'shingleG' }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1250, z: 2920, yaw: 0 }, lod });
}
