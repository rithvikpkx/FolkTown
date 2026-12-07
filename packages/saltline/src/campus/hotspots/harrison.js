// Harrison Hall (1966), First Street, West Lafayette. alt/dorms-sw.
// Mirror twin of McCutcheon (built by lib/alt-dorms-sw-hm.js in this, the authored frame). Footprint: OSM way/508846928
// (outline of relation/12652929), light courts way/937482889 + /890; heights from USGS 3DEP LiDAR (wings 20.4 m to the
// coping, penthouses 25.5-26, commons 5.0-6.1, raised box 10). Look from reference/alt/harrison (01-16): breeze-block screen
// commons front facing the east lawn, paired blue-spandrel window strips, HARRISON HALL capitals on the east end walls.
import { makeKit } from './lib/alt-dorms-sw-kit.js';
import { buildHM, hmSite, SHARED_HM, HM } from './lib/alt-dorms-sw-hm.js';
import SITE from './lib/alt-dorms-sw-site-hm.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/harrison.json';

const ID = 'harrison';
const C = [-1075, 248];
const PAD = [[HM.SPLIT, 194], [-1028, 194], [-1028, 302], [HM.SPLIT, 302]]; // east part of the shared Harrison/McCutcheon block

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(1966);
  K.M.brick.color.setRGB(0.66, 0.41, 0.38); // mid red (#8C4A3C in sun) on the red brick texture
  K.M.spandrel.color.set('#7fa8d0');
  const baseY = K.base(G, SHARED_HM);
  const RK = roomkit(K, LAYOUT, { baseY }); // room-kit ground floor from the plan (veiled ground-storey glass, wing side doors open)
  const b = buildHM(K, { id: ID, mirror: false, sign: 'HARRISON HALL', farBrick: '#8c4a3c', RK });
  const { trees, lamps } = hmSite(K, SITE, b, {
    PAD, outline: SITE.misc.find((m) => m.id === 'way/508846928').pts,
    stalls: [[[-1124, 228.9], [-1108.5, 228.9], 5.4, 0.75], [[-1115, 265.6], [-1130.3, 265.6], 5.4, 0.7], [[-1123.4, 196], [-1123.4, 217.8], 5.4, 0.8]],
    poles: [[-1119, 247, 0, 2], [-1126.5, 206, Math.PI / 2, 1]],
    dumpsters: [-1109.2, -1103, 235.2, 244.2, 'w'],
    paved: ['way/937482961'],
    pavers: [[[-1049.2, 218.4], [-1040.6, 218.4], [-1040.6, 227.6], [-1049.2, 227.6]], [[-1049, 268.6], [-1040.6, 268.6], [-1040.6, 277.6], [-1049, 277.6]]],
    bollards: [[-1040.2, 220.6], [-1040.2, 225.2], [-1040.2, 270.6], [-1040.2, 275.4], [-1033.6, 221.5], [-1033.6, 224.6], [-1033.6, 271.5], [-1033.6, 274.6]],
    bikes: [[[-1043.4, 256.5], [-1043.4, 265.5], 0.75]],
    benches: [[-1033.9, 238, -Math.PI / 2], [-1033.9, 258, -Math.PI / 2]], bins: [[-1033.9, 248]],
    lampExtra: [[-1044, 230.5], [-1044, 265.8]],
    courtTrees: [[-1064.3, 223.9, 'maple', 0.5], [-1066.5, 274.6, 'maple', 0.5]],
    notchTrees: [[-1100.2, 226.3, 'pear', 0.55], [-1095.2, 226.4, 'pear', 0.55], [-1090.1, 226.6, 'pear', 0.55]],
  });
  const view = { x: -1012, z: 248, yaw: Math.PI / 2 };
  const h = K.finish({
    id: ID, G, baseY, pad: PAD, C, FAR: 300, trees, solids: b.solids, clear: [PAD], view,
    replaces: ['relation/12652929', 'way/508846928'],
    extra: { lamps: lamps.length },
  });
  // the raised box sits on the commons roof: a lifted solid over the room-kit's interior
  h.solids.push({ poly: b.BOX, baseY: baseY + HM.COMM, topY: baseY + HM.BOX, surface: 'concrete' });
  return RK.finish(h, { covers: b.covers });
}
