// Ophelia Duhme Residence Hall (1934, the first Windsor hall), OSM way/936763597, Purdue GIS footprint (data/alt-dorms-w.json gis.duhm).
// build(G, zone) -> contract object. Shared Tudor kit: lib/alt-dorms-w-tudor.js (team dorms-w).
// Read from reference/alt/windsor/duhme-*.jpg (south apex pavilion looking N, dusk, door, courtyard garden) and USGS 3DEP LiDAR:
//  crescent of two 45-deg wings + 13 m middle, eave 11.1 m / ridge 17.0 m above local ground (LiDAR cross-sections), apex pavilion faces
//  south with a coped gable (one timber louvre), canted limestone oriel over floors 2-3, Tudor-arch door up five steps, lantern, plaque;
//  chimneys at the SE wing, by the pavilion's east shoulder and at the west wing (LiDAR peaks, GIS frame).
import { kit } from './lib/g5-farwest-kit.js';
import { tudor, tudorMats } from './lib/alt-dorms-w-tudor.js';
import data from './data/alt-dorms-w.json';
import { windsorSite } from './lib/alt-dorms-w-site.js';
import { leafyShrubs } from './lib/alt-dorms-w-fh.js';

export async function build() {
  const K = kit('duhme', tudorMats(), { FAR: 250 }); leafyShrubs(K);
  const T = tudor(K);
  const ring = data.gis.duhm.ring;
  const hd = T.hall({
    ring, pts: [[-592.63, 176.09], [-568.26, 200.18], [-557.49, 200.13], [-533.43, 175.73]], w: [13.01, 13.35, 12.99],
    eave: 11.1, ridge: 17.0, entry: { side: 'convex', style: 'oriel', gable: 'louvre', top: 17.7 },
    chims: [[-542.2, 187.3], [-557.0, 203.4, 0, 1.3], [-584.5, 187.8]], seed: 34, backDoor: true,
    bays: [{ seg: 0, d: 6 }], oriels: [{ seg: 2, d: 8 }],
  });
  const site = windsorSite(K, T, { id: 'duhme', centre: [-563, 189], r: 55, ring,
    lamps: [[-571.5, 213], [-554.5, 213], [-585, 205], [-541, 205]],
    racks: [[-548, 210.5, 0, 5]], benches: [[-563, 172, Math.PI]], garden: [-563, 178], halls: [hd], noShrub: [[-563, 203, 4.5], [-563, 193, 3]],
  });
  const h = K.finish({ solids: [ring], centre: [-563, 189], trees: site.trees, stats: {} });
  return { ...h, view: { x: -563, z: 232 }, replaces: ['way/936763597'] };
}
