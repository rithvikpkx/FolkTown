// Hotspot: Covenant Presbyterian Church (alt/academic-eng, coverage list 4), from the ESRI aerial: an L-plan one-storey brick
// church, dark shingle mansard ring round a flat centre, entry on the south car park. No exterior photos used; coverage bar.
import { dpModule, dpLod, hipRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-covenant';
const SPECS = [
  {
    id: 'way/473799724', top: 4.8, ph: 0, storey: 4.8, ground: 4.8, wall: 'brick', roof: { t: 'none' }, tint: [0.15, 0.17, 0.2], seed: 131,
    win: { t: 'punched', bay: 3.4, w: 1.2, h: 2.4, sill: 0.9, reveal: 'precast' },
    doors: [{ at: [1023.5, -2353.3], w: 2.8, h: 2.8, cmat: 'white', cd: 3.2, cw: 7, posts: true, pmat: 'white', walk: [[1023, -2342]] }],
    plinth: { mat: 'precast', h: 0.5 }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    signs: [{ text: 'COVENANT PRESBYTERIAN CHURCH', at: [1032, -2353.6], y: 3.2, h: 0.4, o: 0.05 }],
    extra: (c) => hipRoof(c, c.top, 3.0, 5.0, { mat: 'shingleG', ov: 0.6, cap: 'membrane' }),
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 1023, z: -2330, yaw: 0 }, lod });
}
