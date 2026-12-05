// Hotspot: south edge of West Lafayette along Grant St and Sylvia St (alt/academic-eng, coverage list 4), from the ESRI aerial
// and OSM: West Lafayette Intermediate School (sprawling flat-roofed brick wings, entry on the south car park), Redeemer
// Lutheran Church (brick, steep dark shingle roof) and Joyful Journeys (house-scale brick with a hip roof facing Grant St).
// No exterior photos used; coverage bar only.
import { dpModule, dpLod, dpHouse, hipRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-wl-south';
const CLASS = { t: 'punched', bay: 3.6, w: 2.4, h: 1.6, sill: 0.9, reveal: 'precast', sillBuf: 'precast' };

const SPECS = [
  { // West Lafayette Intermediate School
    id: 'way/772742586', top: 7.2, ph: 0.6, storey: 3.6, ground: 3.6, wall: 'brick', tint: [0.15, 0.18, 0.2], seed: 111,
    win: CLASS, plinth: { mat: 'precast', h: 0.6 }, cornice: { mat: 'precast', h: 0.45, o: 0.06 }, rtu: 8,
    doors: [
      { at: [97.4, -1932.3], w: 3.2, h: 2.8, cmat: 'silver', cd: 5.5, cw: 11, posts: true, pr: 0.25, pmat: 'white', pd: 8, walk: [[97, -1918]] },
      { at: [139.9, -1924.5], w: 2.4, h: 2.6, cmat: 'silver', cd: 2.2 },
      { at: [210.1, -1972.1], w: 2.4, h: 2.6, cmat: 'silver', cd: 2.2 },
    ],
    signs: [{ text: 'WEST LAFAYETTE INTERMEDIATE SCHOOL', at: [118, -1928.6], y: 4.3, h: 0.5, o: 0.06 }],
  },
  { // Redeemer Lutheran Church: low brick walls, steep dark hip roof
    id: 'way/473799725', top: 4.4, ph: 0, storey: 4.4, ground: 4.4, wall: 'brick', roof: { t: 'none' }, tint: [0.15, 0.17, 0.2], seed: 112,
    win: { t: 'punched', bay: 3.2, w: 1.0, h: 2.6, sill: 0.9, reveal: 'precast' },
    doors: [{ at: [24.3, -2083.9], w: 2.6, h: 2.8, cmat: 'white', cd: 3.0, cw: 6, posts: true, pmat: 'white', walk: [[24, -2072]] }],
    plinth: { mat: 'precast', h: 0.5 }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    extra: (c) => hipRoof(c, c.top, 6.5, 6.0, { mat: 'shingleG', ov: 0.6 }),
  },
  dpHouse('way/869182111', 2, { roof: 'shingleG', wall: 'brick', front: [-36.6, -2087.7], porch: false }), // Joyful Journeys
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 60, z: -1900, yaw: 0 }, lod });
}
