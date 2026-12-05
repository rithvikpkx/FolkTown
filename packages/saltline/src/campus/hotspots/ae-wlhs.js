// Hotspot: West Lafayette Junior-Senior High School (1105 N Grant St), coverage pass (alt/academic-eng, south list). From the
// ESRI aerial: a sprawling flat-roofed brick school, low white-roofed classroom wings (two storeys) wrapping five taller
// black-roofed blocks (gyms, auditorium, natatorium, a three-storey classroom block), main entrance under a curved canopy on
// the Grant St car park side (south, +z). Each tall block is its own spec on a rect inside the footprint, with its own solid.
// No usable exterior photo was found; coverage bar only.
import { dpModule, dpLod } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-wlhs';
const SCH = 'way/283537867', NONE = { t: 'none' };
const rect = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const CLASS = { t: 'punched', bay: 3.6, w: 2.4, h: 1.7, sill: 0.9, reveal: 'precast', sillBuf: 'precast' };
const tall = (r, o = {}) => ({
  id: SCH, ring: rect(r), top: 11.6, ph: 0.6, storey: o.win ? 3.7 : 11.0, ground: o.win ? 4.2 : 11.0, wall: o.wall ?? 'brickD', tint: [0.15, 0.18, 0.2],
  win: o.win ?? NONE, plinth: { mat: 'precast', h: 0.6 }, cornice: { mat: 'precast', h: 0.5, o: 0.06 }, rtu: o.rtu ?? 3, seed: Math.round(r[0]),
  ...(o.win ? {} : { faces: () => ({ strata: [{ y1: 1.2, wall: 'precast', win: NONE }, { y1: 9.6, wall: o.wall ?? 'brickD', win: NONE }, { y1: 10.2, wall: 'precast', win: NONE }, { wall: o.wall ?? 'brickD', win: NONE }] }) }),
});

const SPECS = [
  { // low classroom wings over the whole footprint
    id: SCH, top: 7.4, ph: 0.7, storey: 3.7, ground: 3.7, wall: 'brick', tint: [0.15, 0.18, 0.2], seed: 11,
    win: CLASS, plinth: { mat: 'precast', h: 0.6 }, cornice: { mat: 'precast', h: 0.45, o: 0.06 }, rtu: 8,
    doors: [
      { at: [190.0, -913.7], w: 3.2, h: 2.8, cmat: 'white', cd: 6.5, cw: 13, posts: true, pr: 0.25, pmat: 'white', pd: 9, walk: [[189, -902]] },
      { at: [114.3, -934.0], w: 2.4, h: 2.6, cmat: 'silver', cd: 2.2 },
      { at: [252.2, -951.5], w: 2.4, h: 2.6, cmat: 'silver', cd: 2.2 },
    ],
    signs: [{ text: 'WEST LAFAYETTE JR.-SR. HIGH SCHOOL', at: [165, -915.6], y: 4.4, h: 0.55, o: 0.06 }],
  },
  tall([164, -1020, 252, -982], { win: { ...CLASS, bay: 3.4 }, wall: 'brick', rtu: 6 }), // three-storey classroom block
  tall([209, -1028, 252, -1020], { win: { ...CLASS, bay: 3.4 }, wall: 'brick', rtu: 1 }),
  tall([126, -989, 179, -953]), // main gym
  tall([181, -986, 212, -950]), // auditorium
  tall([150, -950, 179, -917], { rtu: 2 }), // aux gym
  tall([226, -959, 252, -916], { rtu: 2 }), // natatorium
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 189, z: -890, yaw: 0 }, lod });
}
