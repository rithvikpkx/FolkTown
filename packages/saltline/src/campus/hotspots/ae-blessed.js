// Hotspot: Church of the Blessed Sacrament (alt/academic-eng, coverage list 4), from the ESRI aerial: a brick church with a
// broad faceted worship space under brown hip roofs and a lower parish wing to the south, entry on the south. No exterior
// photos used; coverage bar only.
import { dpModule, dpLod, hipRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-blessed';
const SPECS = [
  {
    id: 'way/858277625', top: 5.0, ph: 0, storey: 5.0, ground: 5.0, wall: 'brick', roof: { t: 'none' }, tint: [0.15, 0.17, 0.2], seed: 151,
    win: { t: 'punched', bay: 3.6, w: 1.0, h: 3.0, sill: 0.9, reveal: 'precast' },
    doors: [{ at: [176.1, -2448.5], w: 3.2, h: 3.0, cmat: 'white', cd: 4.0, cw: 8, posts: true, pmat: 'white', walk: [[176, -2436]] }],
    plinth: { mat: 'precast', h: 0.5 }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    extra: (c) => hipRoof(c, c.top, 5.5, 7.0, { mat: 'shingle', ov: 0.7 }),
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 176, z: -2425, yaw: 0 }, lod });
}
