// Hotspot: Purdue University Daniel Turf Center (alt/academic-eng, coverage list 4), from the ESRI aerial: a one-storey tan
// metal building under a white gabled roof (ridge east-west), door on the south. No exterior photos used; coverage bar only.
import { dpModule, dpLod, gableRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-turf';
const SPECS = [
  {
    id: 'way/383449897', top: 3.6, ph: 0, storey: 3.6, ground: 3.6, wall: 'buff', roof: { t: 'none' }, tint: [0.12, 0.16, 0.2], seed: 161,
    win: { t: 'punched', bay: 4.0, w: 1.4, h: 1.2, sill: 1.0, reveal: 'white' },
    doors: [{ at: [-1353.2, -1625.7], w: 2.0, h: 2.5, cmat: 'white', cd: 2.4, cw: 5, posts: true, pmat: 'white', walk: [[-1353, -1618]] }, { at: [-1375.3, -1633.3], w: 3.6, h: 3.2, cmat: 'corr', cd: 0.5, shrubs: false }],
    plinth: { mat: 'precast', h: 0.3 },
    extra: (c) => gableRoof(c, c.top, 2.4, { mat: 'wpanel', gmat: 'buff', ov: 0.5 }),
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -1353, z: -1605, yaw: 0 }, lod });
}
