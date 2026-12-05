// Lilly life-science greenhouse ranges (OSM way/587549840) and the older one-storey range building west of them
// (way/159752239). Coverage build (academic-core).
// Sources: no freely downloadable ground photo was found, so this follows the Esri ortho (.scratch/aer/gh.jpg, reference only)
// and the lidar heights (7.2 m ranges / headhouse, 3.9 m west building). What the ortho shows and what this builds:
//  - a flat-roofed buff-brick headhouse across the north end, with one glass range east of it;
//  - a glazed north-south spine corridor, and off it five east-west glass ranges each side (~34 x 11 m, gable glass roofs,
//    the south slopes whitewashed), low brick kneewalls;
//  - a big ridge-and-furrow glasshouse across the south end (seven north-south ridges, glazed gables to the north);
//  - west of the ranges, a long low brick service building with a dark flat roof, linked to the third range.
import { covModule, rect } from './lib/alt-academic-core-cov.js';

const FP = [[-398.6, 467.4], [-398.6, 472.1], [-432.1, 471.8], [-432.1, 468.2], [-448.3, 468.0], [-450.2, 468], [-450.2, 471.7], [-450.8, 471.7], [-450.9, 487.3], [-399, 487.9], [-399.0, 488.8], [-432.7, 488.4], [-432.9, 499.6], [-399.1, 500], [-399.2, 504.2], [-432.9, 503.8], [-433.0, 515.0], [-398.9, 515.4], [-398.9, 520.0], [-443.7, 519.4], [-443.8, 521.4], [-440.1, 521.4], [-440.2, 530.7], [-435.9, 530.8], [-435.8, 521.5], [-433.2, 521.6], [-433.4, 530.5], [-399.1, 530.9], [-399.2, 535.3], [-433.5, 534.8], [-433.6, 545.9], [-399.6, 546.3], [-399.6, 550.4], [-433.6, 549.9], [-433.8, 561.2], [-400.2, 561.6], [-400.3, 570.3], [-437.9, 569.8], [-438.2, 594.2], [-377.1, 595.0], [-376.8, 570.7], [-395.8, 570.5], [-395.7, 561.7], [-361.8, 562.2], [-361.7, 550.8], [-395.7, 550.3], [-395.6, 546.6], [-361.7, 547.0], [-361.5, 535.6], [-395.5, 535.2], [-395.4, 531.0], [-361.3, 531.5], [-361.2, 520.3], [-395.2, 519.9], [-395.2, 515.5], [-361.7, 515.9], [-361.6, 505.0], [-395, 504.5], [-394.9, 500.0], [-361.5, 500.4], [-361.4, 489.6], [-394.8, 489.1], [-394.7, 487.8], [-393.7, 487.8], [-393.6, 484.7], [-361.1, 485.1], [-361.0, 474.2], [-393.6, 473.8], [-393.6, 472.5], [-394.6, 472.4], [-394.5, 467.4]];

const EAVE = 3.0, KNEE = { mat: 'brickLt', h: 0.75, out: 0.05 };
const glassRoof = (ridge, o = {}) => ({ type: 'gable', mat: 'ghRoof', gableMat: 'ghWall', ridge, oh: 0.15, ohEnd: 0.05, fascia: 'frameW', ...o });
const range = (r) => ({ ring: rect(...r), h: EAVE, mat: 'ghWall', simplify: false, plinth: KNEE, win: { none: true }, roof: glassRoof(6.2) });
const WEST = [[-432.9, 488.6, -399.4, 499.8], [-433, 503.9, -399.4, 515.2], [-433.3, 520, -399.4, 530.7], [-433.5, 534.9, -399.4, 546.1], [-433.7, 550, -399.4, 561.4]];
const EAST = [[-394.8, 474, -361, 485], [-395.2, 489.4, -361.4, 500.4], [-395.2, 504.7, -361.6, 515.9], [-395.2, 520.1, -361.2, 531.5], [-395.2, 535.4, -361.6, 547], [-395.2, 550.5, -361.7, 562.2]];
const SB = [-438.1, 570.3, -377, 594.6], NR = 7, RW = (SB[2] - SB[0]) / NR;

export async function build() {
  return covModule({
    id: 'cov-lsr', osm: ['way/587549840', 'way/159752239'], c: [-405, 530], footprint: FP,
    parts: [
      { // headhouse
        ring: rect(-450.9, 467.6, -394.6, 487.8), h: 7.2, mat: 'brickLt', plinth: { mat: 'limep', h: 0.6, out: 0.04 },
        win: { bay: 3.4, w: 1.6, frame: 'frameDk', sill: 'limep', dirs: ['N', 'W'], rows: [{ v: 1.0, h: 1.7 }, { v: 4.2, h: 1.6 }] },
        doors: [{ at: [-424, 467.6], w: 2.2, h: 2.5, canopy: { out: 1.8, ext: 0.5, t: 0.25, mat: 'conc' } }],
        roof: { type: 'flat', parapet: 0.5, coping: 'limep', units: [[-440, 474, -434, 480, 1.4], [-412, 472, -405, 478, 1.8]] },
      },
      // spine corridor, the ten ranges either side, and the range by the headhouse
      { ring: rect(-399.4, 487.8, -395.2, 570.3), h: EAVE, mat: 'ghWall', simplify: false, plinth: KNEE, win: { none: true }, roof: glassRoof(4.6, { along: 'long' }) },
      ...WEST.map(range), ...EAST.map(range),
      // south ridge-and-furrow house: glazed walls, then seven roof-only north-south gables
      { ring: rect(...SB), h: 4.2, mat: 'ghWall', simplify: false, plinth: KNEE, win: { none: true }, roof: { type: 'none' } },
      ...[...Array(NR)].map((_, i) => ({ ring: rect(SB[0] + i * RW, SB[1], SB[0] + (i + 1) * RW, SB[3]), h: 4.2, walls: false, solid: false, simplify: false, roof: glassRoof(7.2, { oh: 0, ohEnd: 0.05 }) })),
      // older west building and its link into the third range
      {
        ring: rect(-455.3, 501.3, -443.6, 560.3), h: 3.9, mat: 'brickLt', plinth: { mat: 'conc', h: 0.4, out: 0.03 },
        win: { bay: 3.6, w: 1.4, frame: 'frameDk', sill: 'conc', dirs: ['W'], rows: [{ v: 1.1, h: 1.4 }] },
        doors: [{ at: [-455.3, 530], w: 1.8, h: 2.3 }, { at: [-449.5, 501.3], w: 3.0, h: 3.0, glass: 'frameDk' }],
        roof: { type: 'flat', mat: 'membraneDk', parapet: 0.4, coping: 'conc' },
      },
      { ring: rect(-443.6, 519.4, -433.3, 521.5), h: 3.0, mat: 'brickLt', win: { none: true }, roof: { type: 'flat', parapet: 0.3, coping: 'conc' } },
      { ring: rect(-440.2, 521.5, -435.9, 530.8), h: 3.0, mat: 'brickLt', win: { none: true }, roof: { type: 'flat', parapet: 0.3, coping: 'conc' } },
    ],
    // potting benches inside every range (green under the glass from outside)
    extra: ({ K }) => {
      for (const r of [...WEST, ...EAST]) { const zc = (r[1] + r[3]) / 2; K.prism('shrub', rect(r[0] + 1, r[1] + 1.2, r[2] - 1, zc - 0.6), 0, 0.95); K.prism('shrub', rect(r[0] + 1, zc + 0.6, r[2] - 1, r[3] - 1.2), 0, 0.95); }
      for (let i = 0; i < NR; i++) K.prism('shrub', rect(SB[0] + i * RW + 1.2, SB[1] + 1.5, SB[0] + (i + 1) * RW - 1.2, SB[3] - 1.5), 0, 1.1);
    },
    view: { x: -342, z: 600, tx: -380, tz: 560 },
  });
}
