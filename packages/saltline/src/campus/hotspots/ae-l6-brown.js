// Hotspot: west-bank apartment complex south of Brown St (x 992..1373, z -138..49), list-6 coverage pass (alt/academic-eng):
// eleven three-storey dark-roofed garden apartment bars around shared parking courts, the apartment bar at (1009, 21) and the
// hip-roofed building at (1030, -88), from the ESRI aerial. Materials are guesses at the coverage bar.
import { dpModule, dpLod, gardenApt, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l6-brown';
const APTS = ['way/283273634', 'way/283273635', 'way/283273636', 'way/283273637', 'way/283273638', 'way/283273639', 'way/283273640',
  'way/283273641', 'way/283273642', 'way/283273643', 'way/283273644', 'way/581739533'];
const SPECS = [
  ...APTS.map((id, k) => gardenApt(id, k, { roof: k % 3 === 2 ? 'shingle' : 'shingleG' })),
  smallCom('way/970743900', 1, { wall: 'brick', hip: 'shingle', store: false }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1250, z: -60, yaw: 0 }, lod });
}
