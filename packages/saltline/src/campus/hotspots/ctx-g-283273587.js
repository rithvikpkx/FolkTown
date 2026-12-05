// Hilton Garden Inn at Wabash Landing, E State St (building=yes), west bank of the Wabash.
// OSM way/283273587, collider replaced. No LiDAR here: six floors (21 m with parapet), flat roof, buff brick, entrance on the
// south face toward the roundabout. No signage.
// Kit: lib/ctx-generic.js on lib/ctx-apt-kit.js. Collider: one solid per drawn mass (replaces the generic ring).
import { useTerrain } from './lib/ctx-apt-kit.js';
import { generic } from './lib/ctx-generic.js';

const RING = [[1201.5,715.8],[1200.2,718.6],[1198.4,717.8],[1196.8,721.1],[1196,720.7],[1192.2,728.7],[1192.9,729.1],[1189.2,736.7],[1188.6,736.3],[1184.8,744],[1185.5,744.3],[1184.1,747.1],[1183.5,746.8],[1183,747.7],[1180.7,752.4],[1179.2,755.6],[1177,760],[1180.5,761.7],[1180.1,762.3],[1191.5,767.8],[1191.8,767.2],[1195.4,768.9],[1197.6,764.5],[1201.8,755.9],[1201,755.5],[1202.5,752.5],[1203.1,752.8],[1206.7,745.4],[1206.1,745.1],[1209.9,737.2],[1210.6,737.5],[1214.2,729.9],[1213.6,729.6],[1215.4,726],[1211.5,724.2],[1212.8,721.3]];

export async function build(G) {
  useTerrain(G);
  return generic('ctx-g-283273587', 'way/283273587', RING, { top: 21, roof: 'flat', wall: 'buff', door: [1186, 765], frame: 'dark', ww: 1.4, doorW: 3.0, seed: 587 });
}
