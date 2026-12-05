// Hotspot: north of campus, west group (x -39..147, z 1251..1453), list-5 coverage pass (alt/academic-eng), from the ESRI
// aerial: the long cooling-tower strip by the Wade plant (corrugated cells, seven fan shrouds on top), a white flat-roofed
// service building (way/1203330970) and a white barn under a red metal gable (way/301832279). Coverage bar only.
import { dpModule, dpLod, smallCom, gableRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l5-north-w';
const SPECS = [
  { // cooling tower: 100 m x 15.6 m corrugated cells, fan stacks along the ridge, no windows
    id: 'way/1203330968', top: 8.0, ph: 0.8, storey: 8.0, ground: 8.0, wall: 'corr', tint: [0.12, 0.15, 0.18], seed: 211,
    win: { t: 'none' }, doors: [{ at: [131.6, 1301.1], w: 1.1, h: 2.3, cmat: 'dpanel', cd: 1.2, shrubs: false }],
    plinth: { mat: 'precast', h: 0.6 }, cornice: { mat: 'silver', h: 0.3, o: 0.06 },
    stacks: [0, 1, 2, 3, 4, 5, 6].map((i) => [139.4, 1258 + i * 14.5, 5.5, 2.5]),
  },
  smallCom('way/1203330970', 4, { front: [-10.4, 1345.8], wall: 'wpanel', store: false, roll: true }),
  { // white barn, red metal gable (ridge east-west), sliding door on the east gable end
    id: 'way/301832279', top: 5.0, ph: 0, storey: 5.0, ground: 5.0, wall: 'wpanel', roof: { t: 'none' }, tint: [0.12, 0.16, 0.2], seed: 212,
    win: { t: 'punched', bay: 5.0, w: 1.4, h: 1.0, sill: 1.6, reveal: 'white' },
    doors: [{ at: [1.4, 1434.8], w: 4.5, h: 4.0, cmat: 'corr', cd: 0.5, shrubs: false }, { at: [-15.4, 1447.6], w: 1.1, h: 2.3, cmat: 'white', cd: 1.4, walk: [[-15.4, 1455]] }],
    plinth: { mat: 'precast', h: 0.3 },
    extra: (c) => gableRoof(c, c.top, 4.0, { mat: 'red', gmat: 'wpanel', ov: 0.5 }),
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 60, z: 1340, yaw: 0 }, lod });
}
