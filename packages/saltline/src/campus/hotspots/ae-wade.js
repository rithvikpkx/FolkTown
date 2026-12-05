// Hotspot: Wade Utility Plant and Brunner Farm Animal Hospital, north-east service edge (alt/academic-eng, coverage list 4),
// from the ESRI aerial and OSM: Walter W. Wade Utility Plant (a tall brick boiler hall with tall strip windows along the north
// of a lower brick and metal plant block, the round chimney base on the south side carrying a tall concrete stack, the long
// shadow of which shows on the aerial) and the David and Bonnie Brunner Farm Animal Hospital (one-storey brick, red metal
// mansard ring round a flat white roof; the lidar 2.5 m predates it). No exterior photos used; coverage bar only.
import { dpModule, dpLod, hipRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-wade';
const NONE = { t: 'none' };
const WADE = 'way/301832477';
const ROLL = (at, w = 4.5) => ({ at, w, h: 4.6, cmat: 'corr', cd: 0.5, shrubs: false });
const STACK = { x: 146.2, z: 1155.7, r: 3.4, top: 72 };

const SPECS = [
  { // plant block over the whole footprint
    id: WADE, top: 9.0, ph: 0.6, storey: 4.5, ground: 4.5, wall: 'brickD', tint: [0.12, 0.15, 0.18], seed: 91,
    win: { t: 'punched', bay: 5.0, w: 1.6, h: 2.2, sill: 1.4, reveal: 'precast' },
    doors: [ROLL([203, 1096.5], 5), ROLL([184.6, 1122]), { at: [93.7, 1099.0], w: 1.2, h: 2.4, cmat: 'dpanel', cd: 1.4, shrubs: false }],
    plinth: { mat: 'precast', h: 0.5 }, cornice: { mat: 'precast', h: 0.4, o: 0.06 }, rtu: 5,
    extra: (c) => { // round concrete chimney on the south base, with a solid
      const { K, B, F, base, yb, solids } = c, n = 12, poly = [];
      for (const buf of [B.precast, F.precast]) K.cyl(buf, STACK.x, STACK.z, STACK.r, yb, STACK.top, buf === B.precast ? 16 : 8);
      K.cyl(B.dpanel, STACK.x, STACK.z, STACK.r + 0.15, STACK.top - 1.2, STACK.top, 16);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; poly.push([STACK.x + Math.cos(a) * STACK.r, STACK.z - Math.sin(a) * STACK.r]); }
      solids.push({ poly, baseY: base + yb, topY: base + STACK.top, surface: 'metal' });
    },
  },
  { // tall boiler hall along the north
    id: WADE, ring: [[105, 1088], [188, 1088.5], [188, 1118], [105, 1118]], top: 25.0, ph: 0.8, storey: 25, ground: 25, wall: 'brickD', tint: [0.12, 0.15, 0.18], seed: 92,
    win: { t: 'punched', bay: 6.0, w: 2.2, h: 15.0, sill: 6.0, reveal: 'precast' },
    plinth: { mat: 'precast', h: 0.6 }, cornice: { mat: 'precast', h: 0.8, o: 0.08 }, rtu: 3,
    signs: [{ text: 'WADE UTILITY PLANT', at: [146, 1088], y: 3.0, h: 0.8, o: 0.05 }],
  },
  { // Brunner Farm Animal Hospital
    id: 'way/1106726514', top: 5.4, ph: 0, storey: 5.4, ground: 5.4, wall: 'brick', roof: NONE, tint: [0.12, 0.16, 0.2], seed: 93,
    win: { t: 'punched', bay: 3.6, w: 1.8, h: 1.8, sill: 0.9, reveal: 'precast' },
    doors: [{ at: [249.8, 1046.7], w: 3.0, h: 3.0, cmat: 'silver', cd: 3.2, cw: 7, posts: true, pmat: 'white', walk: [[250, 1058]] }, ROLL([221.1, 1020], 5), ROLL([221.1, 1032], 5)],
    plinth: { mat: 'precast', h: 0.4 }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    signs: [{ text: 'BRUNNER FARM ANIMAL HOSPITAL', at: [262, 1047.2], y: 3.3, h: 0.45, o: 0.05 }],
    extra: (c) => hipRoof(c, c.top, 2.4, 4.0, { mat: 'red', ov: 0.6, cap: 'membrane' }),
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 160, z: 1060, yaw: 0 }, lod });
}
