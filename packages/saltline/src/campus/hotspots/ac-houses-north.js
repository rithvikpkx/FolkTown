// Small unnamed houses, garages and sheds north of Stadium Ave (z < -640), academic-core house kit (lib/alt-academic-core-houses.js).
// Ids: data/ac-houses.json (.scratch/houses.py: building=house/detached/residential/yes/garage/shed, < 500 m2, unnamed,
// not replaced by any other hotspot, nothing east of the Wabash). Reference: Esri World Imagery ortho (reference only).
import data from './data/ac-houses.json';
import { buildHouses } from './lib/alt-academic-core-houses.js';

export const ID = 'ac-houses-north';
export function build(G, zone) { return buildHouses(G, zone, data.north, ID, { x: 430, z: -770, tx: 430, tz: -820 }); }
