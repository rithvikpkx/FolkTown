// Small unnamed houses, garages and sheds south and west of the core, academic-core house kit (lib/alt-academic-core-houses.js).
// Ids: data/ac-houses.json (.scratch/houses.py: building=house/detached/residential/yes/garage/shed, < 500 m2, unnamed,
// not replaced by any other hotspot, nothing east of the Wabash). Reference: Esri World Imagery ortho (reference only).
import data from './data/ac-houses.json';
import { buildHouses } from './lib/alt-academic-core-houses.js';

export const ID = 'ac-houses-sw';
export function build(G, zone) { return buildHouses(G, zone, data.sw, ID, { x: 410, z: 630, tx: 440, tz: 660 }); }
