// Hotspot: West Lafayette wastewater treatment plant (x 686..892, z 1034..1170), list-5 coverage pass (alt/academic-eng),
// from the ESRI aerial: the open aeration basins as a low concrete box (way/1203330946), the twin covered clarifiers as a low
// precast block (way/1203330948), and the white-roofed control / blower building (way/1203330947). Coverage bar only.
import { dpModule, dpLod, smallCom } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l5-wwtp';
const SPECS = [
  { // aeration basins: concrete walls 2.2 m above grade, handrail-height cornice
    id: 'way/1203330946', top: 2.2, ph: 0, storey: 2.2, ground: 2.2, wall: 'precast', tint: [0.12, 0.15, 0.18], seed: 221,
    win: { t: 'none' }, doors: [], plinth: { mat: 'precast', h: 0.2 }, cornice: { mat: 'silver', h: 0.15, o: 0.05 },
  },
  { // covered clarifiers
    id: 'way/1203330948', top: 3.5, ph: 0.3, storey: 3.5, ground: 3.5, wall: 'precast', tint: [0.12, 0.15, 0.18], seed: 222,
    win: { t: 'none' }, doors: [{ at: [698, 1168.4], w: 1.1, h: 2.3, cmat: 'dpanel', cd: 1.2, shrubs: false }],
    plinth: { mat: 'precast', h: 0.2 }, cornice: { mat: 'silver', h: 0.2, o: 0.05 },
  },
  smallCom('way/1203330947', 4, { front: [798.3, 1128.4], wall: 'brickD', store: false, roll: true, sign: 'WASTEWATER TREATMENT' }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 790, z: 1100, yaw: 0 }, lod });
}
