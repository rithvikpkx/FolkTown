// Hotspot: Purdue Village Administration Building (alt/academic-eng, coverage list 4), from the ESRI aerial: a one-storey
// flat-roofed brown brick block with a lower square annex on the north-west corner, entry and car park on the south-east
// (Nimitz Dr side). No exterior photos used; coverage bar only.
import { dpModule, dpLod } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-village-adm';
const SPECS = [
  {
    id: 'way/283274993', top: 5.6, ph: 0.6, storey: 5.6, ground: 5.6, wall: 'brickD', tint: [0.12, 0.16, 0.2], seed: 101,
    win: { t: 'punched', bay: 3.6, w: 1.8, h: 1.8, sill: 1.0, reveal: 'precast' },
    doors: [{ at: [-826, 797], w: 3.0, h: 2.9, cmat: 'silver', cd: 3.0, cw: 7, posts: true, pmat: 'white', walk: [[-816, 806]] }, { at: [-813.2, 762.4], w: 1.2, h: 2.4, cmat: 'dpanel', cd: 1.4, shrubs: false }],
    plinth: { mat: 'precast', h: 0.4 }, cornice: { mat: 'precast', h: 0.4, o: 0.06 }, rtu: 3,
    signs: [{ text: 'PURDUE VILLAGE ADMINISTRATION', at: [-834, 789], y: 3.4, h: 0.45, o: 0.05 }],
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -810, z: 815, yaw: 0 }, lod });
}
