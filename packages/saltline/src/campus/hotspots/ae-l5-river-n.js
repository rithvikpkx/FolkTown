// Hotspot: River Rd / levee strip, north half (x 795..1007, z 6..280), list-5 coverage pass (alt/academic-eng). Garden
// apartment bars from the shared kit: brick ground floor, siding above, shingle hips; the white flat-roofed block at 925,190
// and the low one-storey bar at 942,52 (lidar top 5 m) follow the aerial. Materials are guesses at the coverage bar.
import { dpModule, dpLod, gardenApt } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l5-river-n';
const SPECS = [
  gardenApt('way/581700404', 0, { roof: 'shingle' }),
  gardenApt('way/581739534', 1, { roof: 'shingleG' }),
  gardenApt('way/581739532', 2, { roof: 'shingle' }),
  gardenApt('way/970743979', 3, { levels: 1, roof: 'shingleG' }),
  gardenApt('way/955677975', 4, { roof: 'shingle', wall: 'brick', up: 'buff' }),
  gardenApt('way/955677973', 5, { flat: true, up: 'wpanel', wall: 'brickD' }),
  gardenApt('way/955677971', 6, { roof: 'shingle', wall: 'brickO', up: 'buff' }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 920, z: 150, yaw: 0 }, lod });
}
