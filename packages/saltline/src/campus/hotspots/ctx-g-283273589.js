// one-storey shops at Wabash Landing, next to the Hilton Garden Inn (building=commercial, levels 1), west bank.
// OSM way/283273589 (unnamed), collider replaced. 4.4 m, flat roof, brown brick, storefront glazing on the west (parking) face.
// Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js. Collider: one solid per drawn mass (replaces the generic ring).
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[1169.8,696.5],[1171.2,700.9],[1169.3,702.9],[1170,703.7],[1169.3,714.4],[1167,727],[1166,726.5],[1161.8,735.2],[1169.2,738.9],[1169.8,738],[1172.3,741],[1173.9,744],[1175.4,744.8],[1175.8,744],[1183,747.7],[1183.5,746.8],[1184.1,747.1],[1185.5,744.3],[1184.8,744],[1188.6,736.3],[1189.2,736.7],[1192.9,729.1],[1192.2,728.7],[1196,720.7],[1196.8,721.1],[1198.4,717.8],[1195.1,716.2],[1191.4,723.4],[1187.1,721.3],[1190.4,713.9],[1183.3,710.3],[1183.7,696.6]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-283273589', 'way/283273589', RING, { top: 4.4, roof: 'flat', wall: 'brown', store: true, door: [1167, 727], mech: false, apron: 0.6, seed: 589 });
}
