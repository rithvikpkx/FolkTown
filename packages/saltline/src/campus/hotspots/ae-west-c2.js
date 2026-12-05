// Hotspot: west of US-231, coverage batch C2 (alt/academic-eng, far-west list), from the ESRI aerial and OSM tags:
// Provenance Apartments (seven three-storey walk-up bars: brick ground floor, light siding-coloured panels above, punched
// windows, mid-face entries, a grey shingle hipped ring round a flat membrane top), the flat-roofed service building in the
// woods at (-2388, 372), and the hip-roofed house in the trees at (-1672, -232). No exterior photos used; coverage bar only.
import { dpModule, dpLod, dpHouse, hipRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-west-c2';
const PROV = {
  'way/1261877815': [[-1500, 434.6], [-1500, 455.6], [-1565, 437.5], [-1565, 459.5]],
  'way/1101856208': [[-1573.5, 390], [-1593.5, 390]],
  'way/1101856209': [[-1517, 375], [-1517, 355]],
  'way/1101856210': [[-1449, 375], [-1449, 355]],
  'way/1101856211': [[-1431.5, 420], [-1413, 420]],
  'way/1101856213': [[-1428.5, 582], [-1410, 582]],
  'way/1101856214': [[-1429, 514], [-1411, 514]],
};
const UPPER = ['wpanel', 'silver', 'buff'];
const SPECS = [
  ...Object.entries(PROV).map(([id, at], k) => ({
    id, top: 9.6, ph: 0, storey: 3.2, ground: 3.2, wall: UPPER[k % 3], tint: [0.14, 0.16, 0.19], seed: 41 + k,
    win: { t: 'punched', bay: 3.4, w: 1.3, h: 1.5, sill: 0.9, reveal: 'white', frame: 'white', cols: 2 },
    faces: () => ({ gwall: 'brickD' }),
    doors: at.map((p) => ({ at: p, w: 2.0, h: 2.5, cmat: 'white', cd: 2.0, cw: 4.5, posts: true, pmat: 'white' })),
    plinth: { mat: 'precast', h: 0.35 }, roof: { t: 'none' }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    extra: (c) => hipRoof(c, c.top, 2.6, 4.5, { mat: 'shingleG', ov: 0.6, cap: 'membrane' }),
  })),
  { // service building in the woods: flat white roof, metal walls, roll-up door to the gravel yard (east)
    id: 'way/894018030', top: 5.0, ph: 0.5, storey: 5.0, ground: 5.0, wall: 'corr', tint: [0.12, 0.15, 0.18], seed: 49,
    win: { t: 'punched', bay: 6.0, w: 1.2, h: 1.2, sill: 1.4, reveal: 'precast' },
    doors: [{ at: [-2379, 369], w: 4.2, h: 4.0, cmat: 'corr', cd: 0.6 }, { at: [-2376.5, 381], w: 1.1, h: 2.3, cmat: 'corr', cd: 1.0 }],
    plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: 'white', h: 0.3, o: 0.06 }, rtu: 1,
  },
  dpHouse('way/1203331077', 2, { roof: 'shingle', porch: false }),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -1500, z: 450, yaw: 0 }, lod });
}
