// Frances M. Shealy Residence Hall (1937, Windsor Halls), OSM way/128488695, Purdue GIS footprint (data/alt-dorms-w.json gis.shly).
// build(G, zone) -> contract object. Shared Tudor kit: lib/alt-dorms-w-tudor.js (team dorms-w).
// Read from reference/alt/windsor/shealy-*.jpg (north apex pavilion looking S, dusk oblique, 2024 re-roofing with the circle drive,
// shaded side, door plaque, courtyard walk) and USGS 3DEP LiDAR: "^" crescent of two 45-deg wings + 13.35 m middle, eave 11.3 m /
// ridge 17.1 m above local ground; the apex pavilion faces north onto the circle drive with a coped gable carrying paired casements
// either side of a carved niche, the canted limestone oriel over floors 2-3 and the Tudor door up five steps; grey slate, copper-green
// downpipes; chimneys at both wings and at the pavilion's west shoulder (LiDAR peaks, GIS frame). The courtyard (south) side shares the
// Duhme-Shealy garden (built by duhme.js) and has the lobby door on the axis.
import { kit } from './lib/g5-farwest-kit.js';
import { tudor, tudorMats } from './lib/alt-dorms-w-tudor.js';
import data from './data/alt-dorms-w.json';
import { windsorSite } from './lib/alt-dorms-w-site.js';
import { leafyShrubs } from './lib/alt-dorms-w-fh.js';

export async function build() {
  const K = kit('shealy', tudorMats(), { FAR: 250 }); leafyShrubs(K);
  const T = tudor(K);
  const ring = data.gis.shly.ring;
  const hd = T.hall({
    ring, pts: [[-592.72, 153.11], [-568.66, 128.72], [-557.84, 128.67], [-533.54, 152.81]], w: [13, 13.35, 13],
    eave: 11.3, ridge: 17.1, entry: { side: 'convex', style: 'oriel', gable: 'pair', top: 18.2 },
    chims: [[-585.3, 139.4], [-542.2, 140.0], [-557.2, 124.4, 0, 1.3]], seed: 37, backDoor: true,
    bays: [{ seg: 2, d: 6 }],
  });
  const site = windsorSite(K, T, { id: 'shealy', centre: [-563, 140], r: 55, ring,
    lamps: [[-571.5, 114], [-554.5, 114], [-586, 122], [-540, 122]],
    racks: [[-578, 116.5, 0, 5]], benches: [[-548, 117, 0], [-578, 162, Math.PI]], halls: [hd], noShrub: [[-563, 117, 4.5], [-563, 136, 3]],
  });
  const h = K.finish({ solids: [ring], centre: [-563, 140], trees: site.trees, stats: {} });
  return { ...h, view: { x: -563, z: 100 }, replaces: ['way/128488695'] };
}
