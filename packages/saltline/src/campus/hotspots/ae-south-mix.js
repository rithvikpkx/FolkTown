// Hotspot: south-side civic and commercial footprints, coverage pass (alt/academic-eng, south list), from the ESRI aerial:
// Unitarian Universalist Church of Tippecanoe County (flat-roofed brick wings around a tall dark-shingled sanctuary block, a grey
// metal-roofed east wing set on the diagonal), the McDonald's on the corner lot (flat-roofed box, dark brick and grey panel,
// storefront glass, yellow arch band), the green standing-seam multi-hip building at (48, -476), and the long flat-roofed
// two-storey commercial block on the diagonal at (283, -142). No exterior photos found; coverage bar only.
import { dpModule, dpLod, hipRoof } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-south-mix';
const UU = 'way/860918857', MCD = 'way/256640455', GRN = 'way/301606214', COM = 'way/301932783';
const NONE = { t: 'none' };

const SPECS = [
  { // UU church: low flat-roofed wings over the whole footprint (fellowship hall, classrooms, offices)
    id: UU, top: 4.4, ph: 0.6, storey: 4.4, ground: 4.4, wall: 'brickD', tint: [0.15, 0.17, 0.2], seed: 5,
    win: { t: 'punched', bay: 3.4, w: 1.6, h: 1.8, sill: 0.9, reveal: 'precast' },
    doors: [{ at: [398.4, -724.3], w: 2.4, h: 2.6, cmat: 'white', cd: 3.0, cw: 6, posts: true, pmat: 'white', walk: [[398.4, -714]] }],
    plinth: { mat: 'precast', h: 0.4 }, cornice: { mat: 'white', h: 0.35, o: 0.1 }, rtu: 2,
    signs: [{ text: 'UNITARIAN UNIVERSALIST CHURCH', at: [390.6, -737], y: 2.9, h: 0.32, o: 0.05 }],
  },
  { // sanctuary: tall brick block under a dark shingle hip, tall narrow windows
    id: UU, ring: [[393.3, -769.8], [425.8, -769.4], [425.7, -756.6], [393.2, -757.0]], top: 6.0, ph: 0, storey: 6.0, ground: 6.0, wall: 'brickD',
    win: { t: 'punched', bay: 3.6, w: 1.0, h: 3.8, sill: 1.0, reveal: 'precast', rows: 2 }, roof: { t: 'none' }, cornice: { mat: 'white', h: 0.3, o: 0.1 }, seed: 6,
    extra: (c) => hipRoof(c, c.top, 3.2, 4.2, { mat: 'shingleG', ov: 0.6 }),
  },
  { // east wing on the diagonal: grey standing-seam hip roof
    id: UU, ring: [[425.7, -759.4], [436.3, -768.9], [448.6, -755.1], [426.8, -735.7], [420.8, -742.4], [425.7, -746.8]], top: 4.8, ph: 0, storey: 4.8, ground: 4.8, wall: 'brickD',
    win: { t: 'punched', bay: 3.2, w: 1.4, h: 2.4, sill: 0.8, reveal: 'precast' }, roof: { t: 'none' }, cornice: { mat: 'white', h: 0.3, o: 0.1 }, seed: 7,
    extra: (c) => hipRoof(c, c.top, 2.6, 4.0, { mat: 'silver', ov: 0.6 }),
  },
  { // McDonald's: dark brick base, grey panel upper, storefront glass on the long faces, yellow band, drive-thru window
    id: MCD, top: 5.4, ph: 0.9, storey: 5.4, ground: 5.4, wall: 'dpanel', tint: [0.1, 0.12, 0.14], seed: 3,
    win: NONE,
    faces: (e) => (e.i === 13 || e.i === 3 ? { strata: [{ y1: 0.6, wall: 'brickD', win: NONE }, { y1: 3.2, wall: 'brickD', win: { t: 'ribbon', h: 2.2, sill: 0.6, m: 1.2, mull: 1.8 } }, { wall: 'dpanel', win: NONE }] } : { strata: [{ y1: 3.2, wall: 'brickD', win: NONE }, { wall: 'dpanel', win: NONE }] }),
    doors: [{ at: [68.2, -414.4], w: 1.9, h: 2.4, cmat: 'dpanel', cd: 1.6 }, { at: [86.8, -423.5], w: 1.9, h: 2.4, cmat: 'dpanel', cd: 1.6 }],
    cornice: { mat: 'gold', h: 0.35, o: 0.05 },
    signs: [{ text: "McDonald's", at: [65.0, -428.6], y: 3.6, h: 0.7, o: 0.06, color: '#f2b415' }],
    extra: ({ K, B, face, top }) => { const f = face(13); K.blk(B.gold, f, f.L * 0.15, top - 1.3, f.L * 0.85, top - 1.0, 0, 0.05); },
  },
  { // green standing-seam multi-hip building: brick walls, big windows, porch on State St (south)
    id: GRN, top: 4.6, ph: 0, storey: 4.6, ground: 4.6, wall: 'brick', tint: [0.15, 0.17, 0.2], seed: 9,
    win: { t: 'punched', bay: 3.4, w: 1.8, h: 2.4, sill: 0.8, reveal: 'white', frame: 'white', cols: 2 },
    doors: [{ at: [49.5, -465.8], w: 2.2, h: 2.6, cmat: 'white', cd: 2.6, cw: 6, posts: true, pmat: 'white', walk: [[49.5, -458]] }],
    plinth: { mat: 'precast', h: 0.5 }, roof: { t: 'none' }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    extra: (c) => hipRoof(c, c.top, 3.4, 6.5, { mat: 'metalG', ov: 0.7 }),
  },
  { // long two-storey commercial block on the diagonal: buff brick, storefront glass facing the street (east), flat roof
    id: COM, top: 7.2, ph: 0.6, storey: 3.4, ground: 3.8, wall: 'buff', tint: [0.14, 0.17, 0.2], seed: 4,
    win: { t: 'punched', bay: 3.4, w: 1.8, h: 1.5, sill: 0.9, reveal: 'precast' },
    faces: (e) => (e.i === 4 ? { gwin: { t: 'ribbon', h: 2.4, sill: 0.4, m: 1.0, mull: 2.0 } } : null),
    doors: [{ at: [282.9, -153.3], w: 2.0, h: 2.5, cmat: 'dpanel', cd: 1.8 }, { at: [289.0, -141.0], w: 2.0, h: 2.5, cmat: 'dpanel', cd: 1.8 }],
    plinth: { mat: 'precast', h: 0.4 }, cornice: { mat: 'precast', h: 0.4, o: 0.06 }, rtu: 3,
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: 300, z: -600, yaw: 0 }, lod });
}
