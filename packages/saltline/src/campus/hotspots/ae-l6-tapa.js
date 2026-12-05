// Hotspot: west-bank apartment rows along the river road south of the levee (x 1208..1404, z -586..-299), list-6 coverage
// pass (alt/academic-eng). Three-storey dark-roofed garden apartment rows (OSM building:levels 3) from the shared kit; the
// ESRI aerial shows the rows in trees with parking on the river side. Materials are guesses at the coverage bar.
import { dpModule, dpLod, gardenApt, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l6-tapa';
const SPECS = ['way/283273627', 'way/283273628', 'way/283273629', 'way/283273630', 'way/283273631', 'way/283273632']
  .map((id, k) => gardenApt(id, k, { roof: k % 2 ? 'shingleG' : 'shingle' }));

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1290, z: -440, yaw: 0 }, lod });
}
