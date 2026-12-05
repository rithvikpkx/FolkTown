// Hotspot: south golf and north greenhouse, coverage batch D/E (alt/academic-eng, far-west list), from the ESRI aerial:
// The Pete Dye Clubhouse (stone walls, tall glazing, dark standing-seam hips, entry from the north car park), the brown
// hip-roofed brick building at (-1125, -1331), the flat-roofed tan maintenance building at (-1106, -1413), and the university
// greenhouse range at (-492, 1349) (low glazed walls under a white translucent ridge roof). No exterior photos used.
import { dpModule, dpLod, dpHouse, hipRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-west-d';
const SPECS = [
  { // The Pete Dye Clubhouse
    id: 'way/1319175917', top: 5.2, ph: 0, storey: 5.2, ground: 5.2, wall: 'stone', tint: [0.12, 0.17, 0.2], seed: 61,
    win: { t: 'punched', bay: 3.0, w: 2.2, h: 3.2, sill: 0.6, reveal: 'dpanel', frame: 'frame' },
    doors: [{ at: [-1004, -1281.5], w: 3.0, h: 3.0, cmat: 'dpanel', cd: 4.0, cw: 8, posts: true, pmat: 'stone', walk: [[-1009, -1290]] }],
    plinth: { mat: 'stone', h: 0.5 }, roof: { t: 'none' }, cornice: { mat: 'dpanel', h: 0.3, o: 0.1 },
    signs: [{ text: 'THE PETE DYE CLUBHOUSE', at: [-1013, -1286], y: 3.8, h: 0.4, o: 0.05 }],
    extra: (c) => hipRoof(c, c.top, 3.4, 6.0, { mat: 'dpanel', ov: 0.9 }),
  },
  dpHouse('way/278460783', 1, { roof: 'shingle', wall: 'brickD', front: [-1100, -1320] }),
  { // maintenance building: tan metal, flat roof, roll-up doors to the car park (east)
    id: 'way/278460782', top: 5.5, ph: 0.5, storey: 5.5, ground: 5.5, wall: 'buff', tint: [0.12, 0.15, 0.18], seed: 63,
    win: { t: 'punched', bay: 5.0, w: 1.4, h: 1.3, sill: 1.2, reveal: 'precast' },
    doors: [{ at: [-1094, -1405], w: 4.2, h: 4.0, cmat: 'corr', cd: 0.5 }, { at: [-1094, -1420], w: 4.2, h: 4.0, cmat: 'corr', cd: 0.5 }, { at: [-1094, -1395], w: 1.1, h: 2.3, cmat: 'dpanel', cd: 1.2 }],
    plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: 'white', h: 0.3, o: 0.06 }, rtu: 2,
  },
  { // greenhouse range: low glazed walls, white translucent ridge roof
    id: 'way/945408782', top: 3.0, ph: 0, storey: 3.0, ground: 3.0, wall: 'white', tint: [0.3, 0.36, 0.36], seed: 64,
    win: { t: 'curtain', bay: 1.2 },
    doors: [{ at: [-490, 1328], w: 2.0, h: 2.4, cmat: 'white', cd: 1.0 }],
    plinth: { mat: 'precast', h: 0.5 }, roof: { t: 'none' },
    extra: (c) => hipRoof(c, c.top, 2.6, 4.5, { mat: 'wpanel', ov: 0.2 }),
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -1060, z: -1330, yaw: 0 }, lod });
}
