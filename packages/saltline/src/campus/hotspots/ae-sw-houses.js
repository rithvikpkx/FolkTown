// Hotspot: south and southwest house-scale footprints, coverage pass (alt/academic-eng, south list): the hip-roofed brick houses
// south of State Street (relation/7091598, the four school-tagged lots at x -400..-240) and the two east-side houses on the
// road at x ~ 303. Roof colours from the ESRI aerial (grey shingle, one red clay tile with a copper bay); porch on the street
// side. No exterior photos found; parametric house (lib dpHouse), coverage bar only.
import { dpModule, dpLod, dpHouse } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-sw-houses';
const SPECS = [
  dpHouse('relation/7091598', 0, { front: [-440, -358], roof: 'shingleG' }),
  dpHouse('way/301837282', 1, { roof: 'shingleG' }),
  dpHouse('way/301837281', 2, { roof: 'shingleG' }),
  dpHouse('way/301841250', 3, { front: [-275, -410], roof: 'tile' }),
  dpHouse('way/301841252', 4, { front: [-270, -416], roof: 'shingleG' }),
  dpHouse('way/301932788', 5, { front: [298, -405], roof: 'shingle' }),
  dpHouse('way/684692081', 6, { front: [300, -208] }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -100, z: -400, yaw: 0 }, lod });
}
