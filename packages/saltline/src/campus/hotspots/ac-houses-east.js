// Small unnamed houses, garages and sheds in Chauncey, New Chauncey and the village (x > 0, -640 < z < 256), academic-core house kit (lib/alt-academic-core-houses.js).
// Ids: data/ac-houses.json (.scratch/houses.py: building=house/detached/residential/yes/garage/shed, < 500 m2, unnamed,
// not replaced by any other hotspot, nothing east of the Wabash). Reference: Esri World Imagery ortho (reference only).
import data from './data/ac-houses.json';
import { buildHouses } from './lib/alt-academic-core-houses.js';

export const ID = 'ac-houses-east';
export function build(G, zone) { return buildHouses(G, zone, data.east, ID, { x: 600, z: -380, tx: 640, tz: -420 }); }
