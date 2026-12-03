// Wood Residence Hall (1939, Windsor Halls) and Windsor Circle with the "Tired Boy" bronze. Purdue GIS footprint (data/alt-dorms-w.json gis.wood),
// part of OSM way/128488698 (Windsor Halls; windsor.js replaces that massing and carries this hall's solid only through this module).
// Read from reference/alt/windsor/wood-*.jpg and windsor-circle-*.jpg (concave east front on the circle, the 1940s postcard of the stone bay) and
// USGS 3DEP LiDAR: crescent of two 45-deg wings + a 13.9 m middle, eave 11.6 m / ridge 17.5 m above local ground; the main front faces the circle
// (east, concave): a full-height canted limestone bay with the door, behind a balustraded terrace, under a coped gable with a statue niche;
// the convex west side has a second pavilion (LiDAR cross ridge) with a door on the west walk. The flat 1.55 m slab at the SW (GIS appendix,
// LiDAR) is a raised brick terrace.
import { kit } from './lib/g5-farwest-kit.js';
import { tudor, tudorMats } from './lib/alt-dorms-w-tudor.js';
import data from './data/alt-dorms-w.json';
import { windsorSite, windsorCircle, raisedTerrace, siteMats } from './lib/alt-dorms-w-site.js';
import { leafyShrubs } from './lib/alt-dorms-w-fh.js';

export async function build() {
  const K = kit('wood', tudorMats(siteMats(), { brick: [126, 58, 42] }), { FAR: 250 }); leafyShrubs(K);
  const T = tudor(K);
  const full = data.gis.wood.ring;
  // the hall ring without the SW terrace (GIS vertices 15..21), and the terrace ring itself
  const ring = [...full.slice(0, 15), ...full.slice(22)];
  const terrace = full.slice(15, 23);
  const hd = T.hall({
    ring, pts: [[-610.01, 74.46], [-634.31, 99.11], [-634.22, 117.99], [-609.62, 142.43]], w: [13.01, 13.93, 13.01],
    eave: 11.6, ridge: 17.5,
    entry: [{ side: 'concave', style: 'bay', top: 18.6 }, { side: 'convex', style: 'oriel', gable: 'pair', top: 18.4 }],
    chims: [[-615.1, 81.1], [-620.1, 126.1], [-629.2, 101.1, 0, 1.3]], seed: 39,
    bays: [{ seg: 0, d: 7, side: 'concave', flat: true }, { seg: 2, d: 7, side: 'concave', flat: true }],
  });
  raisedTerrace(K, T, terrace, 1.55);
  windsorCircle(K, T);
  const site = windsorSite(K, T, { id: 'wood', centre: [-612, 109], r: 52, ring: full, halls: [hd], noShrub: [[-622.5, 108.6, 6], [-643, 108.6, 3]],
    lamps: [[-603, 101], [-603, 116], [-612, 88], [-612, 130]], racks: [[-640, 128, Math.PI / 4, 6]], benches: [[-603.5, 95, Math.PI / 2], [-603.5, 122, Math.PI / 2]],
    noTree: [[-586, 109.4, 14], [-612, 108.6, 9]],
  });
  const h = K.finish({ solids: [ring, terrace], centre: [-612, 109], trees: site.trees, stats: {} });
  return { ...h, view: { x: -578, z: 109 } };
}
