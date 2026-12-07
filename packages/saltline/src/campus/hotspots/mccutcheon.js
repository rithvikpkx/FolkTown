// McCutcheon Hall (1963), First Street, West Lafayette. alt/dorms-sw.
// Harrison's mirror twin (lib/alt-dorms-sw-hm.js, mirrored about x = -1130.25 with z + 0.6): the screen-wall commons front
// and the raised entrances face the west lawn; the wings are 3-4 m shorter at the shared service court. Footprint: OSM
// way/508846929 (outline, relation/12652930) + way/1088309801, light courts way/937482891 + /892. Look from
// reference/alt/mccutcheon (01-19): same brick, strips, penthouse frame and buff hooked screen blocks; McCUTCHEON HALL
// capitals on the west end walls (photos 01, 03, 08).
import { makeKit } from './lib/alt-dorms-sw-kit.js';
import { buildHM, hmSite, SHARED_HM, HM } from './lib/alt-dorms-sw-hm.js';
import SITE from './lib/alt-dorms-sw-site-hm.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/mccutcheon.json';

const ID = 'mccutcheon';
const C = [-1185, 249];
const PAD = [[-1233, 194], [HM.SPLIT, 194], [HM.SPLIT, 302], [-1233, 302]]; // west part of the shared block

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(1963);
  K.M.brick.color.setRGB(0.65, 0.41, 0.38);
  K.M.spandrel.color.set('#7ea6cf');
  const baseY = K.base(G, SHARED_HM);
  const RK = roomkit(K, LAYOUT, { baseY }); // room-kit ground floor from the plan (veiled ground-storey glass, wing side doors open)
  const b = buildHM(K, { id: ID, mirror: true, wingW: [-1103.8, -1104.5], ndoors: [[-1094.3, 217.2], [-1094.8, 278.8]], sign: 'McCUTCHEON HALL', farBrick: '#8a4a3c', RK });
  const { trees, lamps } = hmSite(K, SITE, b, {
    PAD, outline: SITE.misc.find((m) => m.id === 'way/508846929').pts,
    stalls: [[[-1152.5, 228.9], [-1137, 228.9], 5.4, 0.7], [[-1134, 265.6], [-1149.4, 265.6], 5.4, 0.75], [[-1140.9, 217.8], [-1140.9, 196], 5.4, 0.75]],
    poles: [[-1142, 247, 0, 2], [-1134.5, 206, Math.PI / 2, 1]],
    dumpsters: [-1157.4, -1151.4, 235.8, 244.8, 'e'],
    pavers: [[[-1211.3, 219], [-1219.9, 219], [-1219.9, 228.2], [-1211.3, 228.2]], [[-1211.5, 269.2], [-1219.9, 269.2], [-1219.9, 278.2], [-1211.5, 278.2]]],
    bollards: [[-1220.3, 221.2], [-1220.3, 225.8], [-1220.3, 271.2], [-1220.3, 276]],
    bikes: [[[-1217.1, 257.1], [-1217.1, 266.1], 0.7]],
    benches: [[-1226.6, 240, Math.PI / 2], [-1226.6, 258, Math.PI / 2]], bins: [[-1226.6, 249]],
    lampExtra: [[-1216.5, 231.1], [-1216.5, 266.4]],
    courtTrees: [[-1196.2, 224.5, 'maple', 0.5], [-1183.4, 274.3, 'maple', 0.5]],
  });
  const view = { x: -1250, z: 249, yaw: -Math.PI / 2 };
  const h = K.finish({
    id: ID, G, baseY, pad: PAD, C, FAR: 300, trees, solids: b.solids, clear: [PAD], view,
    replaces: ['relation/12652930', 'way/508846929', 'way/1088309801'],
    extra: { lamps: lamps.length },
  });
  // the raised box sits on the commons roof: a lifted solid over the room-kit's interior
  h.solids.push({ poly: b.BOX, baseY: baseY + HM.COMM, topY: baseY + HM.BOX, surface: 'concrete' });
  return RK.finish(h, { covers: b.covers });
}
