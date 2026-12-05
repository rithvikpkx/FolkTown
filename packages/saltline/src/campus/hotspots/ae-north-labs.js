// Hotspot: Bowen Laboratory and Page Pavilion, north campus (alt/academic-eng, coverage list 4), from the ESRI aerial and
// OSM names: Bowen Laboratory for Large-Scale Civil Engineering Research (tall windowless precast high bay on the west, a
// two-storey office and shop range on the east, flat white roofs) and the Thomas A. Page Pavilion (long gabled grey metal
// barn, big door at the south-east end onto a concrete apron). No exterior photos used; coverage bar only.
import { dpModule, dpLod, gableRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-north-labs';
const NONE = { t: 'none' };
const BOWEN = 'way/864885019';

const SPECS = [
  { // Bowen high bay (west 62%)
    id: BOWEN, ring: [[-314.4, 1856.9], [-276.27, 1862.67], [-288.53, 1943.27], [-326.6, 1937.5]], top: 17.0, ph: 0.6, storey: 17, ground: 17,
    wall: 'precast', tint: [0.12, 0.15, 0.18], seed: 81, win: NONE,
    faces: () => ({ strata: [{ y1: 1.0, wall: 'precast', win: NONE }, { y1: 13.4, wall: 'wpanel', win: NONE }, { y1: 15.4, wall: 'wpanel', win: { t: 'ribbon', h: 1.2, sill: 0.4, m: 1.5, mull: 3.0 } }, { wall: 'wpanel', win: NONE }] }),
    doors: [{ at: [-320.5, 1897.2], w: 6.0, h: 7.0, cmat: 'corr', cd: 0.5, shrubs: false }],
    plinth: { mat: 'precast', h: 0.4 }, cornice: { mat: 'silver', h: 0.6, o: 0.08 }, rtu: 3,
  },
  { // Bowen office / shop range (east 38%)
    id: BOWEN, ring: [[-276.27, 1862.67], [-252.9, 1866.2], [-265.2, 1946.8], [-288.53, 1943.27]], top: 8.4, ph: 0.6, storey: 4.2, ground: 4.2,
    wall: 'precast', tint: [0.12, 0.15, 0.18], seed: 82,
    win: { t: 'punched', bay: 3.6, w: 2.2, h: 1.6, sill: 0.9, reveal: 'precast' },
    doors: [{ at: [-259.1, 1906.5], w: 3.0, h: 3.0, cmat: 'silver', cd: 3.0, cw: 7, posts: true, pmat: 'white', walk: [[-247, 1908]] }],
    plinth: { mat: 'precast', h: 0.4 }, cornice: { mat: 'silver', h: 0.4, o: 0.08 }, rtu: 3,
    signs: [{ text: 'BOWEN LABORATORY', at: [-258.5, 1893], y: 4.8, h: 0.55, o: 0.05 }],
  },
  { // Thomas A. Page Pavilion: gabled metal barn
    id: 'way/864885024', top: 5.0, ph: 0, storey: 5.0, ground: 5.0, wall: 'silver', roof: NONE, tint: [0.12, 0.15, 0.18], seed: 83,
    win: { t: 'ribbon', h: 0.9, sill: 3.6, m: 2.0, mull: 3.0 },
    doors: [{ at: [-136.8, 1829.7], w: 5.0, h: 4.4, cmat: 'corr', cd: 0.6, shrubs: false }, { at: [-144.4, 1807.4], w: 1.1, h: 2.3, cmat: 'dpanel', cd: 1.2, shrubs: false }],
    plinth: { mat: 'precast', h: 0.3 },
    aprons: [[[-130.3, 1823.8], [-122, 1832.4], [-135.7, 1844.7], [-143.4, 1836.1]]],
    extra: (c) => gableRoof(c, c.top, 3.2, { mat: 'dpanel', gmat: 'silver', ov: 0.5 }),
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -230, z: 1880, yaw: 0 }, lod });
}
