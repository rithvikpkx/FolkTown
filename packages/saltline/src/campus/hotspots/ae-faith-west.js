// Hotspot: Faith West Community Center (alt/academic-eng, coverage list 4), from the ESRI aerial: a large one- and two-storey
// brick complex under grey shingle hip roofs, a flat white-roofed hall on the north-west, entry from the west car park.
// No exterior photos used; coverage bar only.
import { dpModule, dpLod, hipRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-faith-west';
const SPECS = [
  {
    id: 'way/743763888', top: 6.0, ph: 0, storey: 3.0, ground: 3.0, wall: 'brick', roof: { t: 'none' }, tint: [0.15, 0.17, 0.2], seed: 141,
    win: { t: 'punched', bay: 3.2, w: 1.4, h: 1.5, sill: 0.9, reveal: 'white', frame: 'white' },
    doors: [{ at: [-654.8, -2211.4], w: 3.0, h: 2.8, cmat: 'white', cd: 4.0, cw: 8, posts: true, pmat: 'white', walk: [[-668, -2211]] }, { at: [-612.1, -2156.1], w: 2.2, h: 2.5, cmat: 'white', cd: 2.0 }],
    plinth: { mat: 'precast', h: 0.5 }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    signs: [{ text: 'FAITH WEST', at: [-654.8, -2218], y: 3.4, h: 0.5, o: 0.05 }],
    extra: (c) => hipRoof(c, c.top, 3.6, 6.0, { mat: 'shingleG', ov: 0.6 }),
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -690, z: -2200, yaw: 0 }, lod });
}
