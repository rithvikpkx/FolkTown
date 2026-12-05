// Hotspot: north of campus, east group (x 281..570, z 992..1367), list-5 coverage pass (alt/academic-eng), from the ESRI
// aerial. Seven dark-roofed two-storey townhouse / apartment rows (way/938230635..643) from the shared garden-apartment kit,
// a grey flat-roofed one-storey commercial box (way/1203330956), a white-panel industrial shed with roll doors
// (way/1203330963) and a white building under a green standing-seam gable (way/1203330962). Materials are guesses.
import { dpModule, dpLod, gardenApt, smallCom, gableRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-l5-north-e';
const ROLL = (at, w = 4.5) => ({ at, w, h: 4.2, cmat: 'corr', cd: 0.5, shrubs: false });
const SPECS = [
  gardenApt('way/938230635', 0, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/938230637', 1, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/938230638', 2, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/938230640', 3, { levels: 2, roof: 'shingle' }),
  gardenApt('way/938230641', 4, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/938230642', 5, { levels: 2, roof: 'shingleG' }),
  gardenApt('way/938230643', 6, { levels: 2, roof: 'shingle' }),
  smallCom('way/1203330956', 2, { front: [546.8, 1052], wall: 'dpanel', roll: true }),
  { // white-panel industrial building, office door on the north, roll doors on the south
    id: 'way/1203330963', top: 7.0, ph: 0.6, storey: 7.0, ground: 7.0, wall: 'wpanel', tint: [0.12, 0.15, 0.18], seed: 201,
    win: { t: 'none' }, faces: (e) => (e.n[1] < -0.7 ? { win: { t: 'ribbon', h: 1.4, sill: 1.0, m: 2.0, mull: 3.0 } } : null),
    doors: [{ at: [320, 1334.2], w: 2.2, h: 2.7, cmat: 'silver', cd: 2.2, cw: 5.5, walk: [[320, 1325]] }, ROLL([312, 1357.5]), ROLL([326, 1357.5]), ROLL([288.4, 1356.3])],
    plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: 'silver', h: 0.35, o: 0.06 }, rtu: 2,
  },
  { // white walls, green metal gable (ridge east-west)
    id: 'way/1203330962', top: 4.8, ph: 0, storey: 4.8, ground: 4.8, wall: 'wpanel', roof: { t: 'none' }, tint: [0.12, 0.16, 0.2], seed: 202,
    win: { t: 'punched', bay: 4.5, w: 1.6, h: 1.3, sill: 1.1, reveal: 'white' },
    doors: [{ at: [373.9, 1290], w: 2.0, h: 2.5, cmat: 'white', cd: 2.0, cw: 5, posts: true, pmat: 'white', walk: [[374, 1298]] }, ROLL([396, 1286.4], 4)],
    plinth: { mat: 'precast', h: 0.3 },
    extra: (c) => gableRoof(c, c.top, 3.0, { mat: 'metalG', gmat: 'wpanel', ov: 0.5 }),
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 420, z: 1100, yaw: 0 }, lod });
}
