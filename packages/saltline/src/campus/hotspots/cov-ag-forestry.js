// Agriculture / forestry group on the east side of the Horticulture lawn (coverage build, academic-core):
//  - way/117396612 Forestry Building: T-plan red-brick block, three storeys under brown tile hip roofs (a north-south bar and a
//    wider east-west south wing), limestone base and belt, punched windows; lidar top 15.8 m.
//  - way/301958646 horticulture / entomology greenhouse range: a two-storey brick head house with a tile gable roof, a flat-roofed
//    brick block east of it, a three-bay ridge-and-furrow glasshouse to the south-west and a single glass range in the middle.
//  - way/117396588 flat-roofed three-storey brick block (lidar 12.3 m) facing the service road on its east side.
// Sources: Esri ortho (.scratch/aer/ag.jpg, reference only) and the lidar; no freely downloadable ground photos were found.
import { covMerged, rect } from './lib/alt-academic-core-cov.js';
import { roomkit } from '../roomkit/index.js';
import L_EEL from '../roomkit/layouts/cov-eel.json';
import L_FPRD from '../roomkit/layouts/cov-fprd.json';

const glassRoof = (ridge, o = {}) => ({ type: 'gable', mat: 'ghRoof', gableMat: 'ghWall', ridge, oh: 0.12, ohEnd: 0.05, fascia: 'frameW', ...o });
const KNEE = { mat: 'brick', h: 0.75, out: 0.05 };
const W3 = { bay: 3.2, minEnd: 1.4, w: 1.3, frame: 'frameW', sill: 'limep', mull: [0.5], tran: [0.55], depth: 0.2 };
const GB = [-68.6, 483.9, -51.8, 516.2], NB = 3, BW = (GB[2] - GB[0]) / NB;

const FORS = {
  id: 'cov-fors', osm: ['way/117396612'], c: [-7.5, 501],
  footprint: [[-16.2, 474.8], [-17.1, 510.4], [-19, 510.3], [-19.4, 527.3], [3.8, 527.9], [4, 519.4], [4.2, 511.1], [3.0, 511.1], [3.9, 475.3]],
  parts: [
    { ring: rect(-16.7, 474.9, 3.5, 510.9), h: 11, mat: 'brick', plinth: { mat: 'limep', h: 1.0, out: 0.05 }, bands: [{ mat: 'limep', y: 3.9, h: 0.25 }],
      win: { ...W3, rows: [{ v: 1.4, h: 2.0 }, { v: 4.7, h: 2.0 }, { v: 8.0, h: 1.9 }] },
      doors: [{ at: [-16.7, 492], w: 2.0, h: 2.6, v0: 0.5, frame: 'frameW', canopy: { out: 1.6, ext: 0.4, t: 0.25, mat: 'limep' } }],
      roof: { type: 'hip', mat: 'tile', slope: 0.45, oh: 0.7, fascia: 'trim', fh: 0.25, soffit: 'soffit' } },
    { ring: rect(-19.3, 510.6, 3.9, 527.6), h: 11, mat: 'brick', plinth: { mat: 'limep', h: 1.0, out: 0.05 }, bands: [{ mat: 'limep', y: 3.9, h: 0.25 }],
      win: { ...W3, rows: [{ v: 1.4, h: 2.0 }, { v: 4.7, h: 2.0 }, { v: 8.0, h: 1.9 }] },
      doors: [{ at: [-7.7, 527.6], w: 2.4, h: 2.8, v0: 0.6, frame: 'frameW', tran: [0.75], arch: { rise: 0.5, trim: 'limep', key: 0.25 } }],
      roof: { type: 'hip', mat: 'tile', slope: 0.45, oh: 0.7, fascia: 'trim', fh: 0.25, soffit: 'soffit' } },
  ],
  pads: [rect(-9.6, 527.6, -5.8, 534)],
  view: { x: 14, z: 548, tx: -6, tz: 515 },
};

const EEL = {
  id: 'cov-eel', osm: ['way/301958646'], c: [-50, 494],
  footprint: [[-68.2, 473.2], [-68.6, 483.7], [-67.6, 483.7], [-68.8, 515.9], [-52.7, 516.5], [-51.6, 486.4], [-46.9, 486.6], [-47.5, 505.1], [-38.7, 505.4], [-38.0, 486.9], [-29.2, 487.3], [-28.8, 475.7], [-50.7, 474.9], [-50.6, 473.8]],
  parts: [
    { ring: rect(-68.4, 473.3, -50.6, 483.9), h: 6.6, mat: 'brick', plinth: { mat: 'limep', h: 0.6, out: 0.04 },
      win: { bay: 3.0, w: 1.2, frame: 'frameW', sill: 'limep', mull: [0.5], rows: [{ v: 1.0, h: 1.8 }, { v: 4.1, h: 1.6 }] },
      doors: [{ at: [-59.5, 473.3], w: 1.8, h: 2.4, frame: 'frameW', canopy: { out: 1.4, ext: 0.4, t: 0.2, mat: 'trim' } }],
      roof: { type: 'gable', mat: 'tile', ridge: 10.2, oh: 0.5, ohEnd: 0.4 } },
    { ring: rect(-50.6, 474.8, -29.0, 486.9), h: 6.4, mat: 'brick', plinth: { mat: 'limep', h: 0.6, out: 0.04 },
      win: { bay: 3.0, w: 1.2, frame: 'frameW', sill: 'limep', mull: [0.5], rows: [{ v: 1.0, h: 1.8 }, { v: 4.0, h: 1.5 }] },
      doors: [{ at: [-29.0, 481], w: 1.8, h: 2.4, frame: 'frameW' }],
      roof: { type: 'flat', parapet: 0.5, coping: 'limep', units: [[-44, 478, -40, 482, 1.2]] } },
    { ring: rect(...GB), h: 3.0, mat: 'ghWall', simplify: false, plinth: KNEE, win: { none: true }, roof: { type: 'none' } },
    ...[...Array(NB)].map((_, i) => ({ ring: rect(GB[0] + i * BW, GB[1], GB[0] + (i + 1) * BW, GB[3]), h: 3.0, walls: false, solid: false, simplify: false, roof: glassRoof(5.2, { oh: 0 }) })),
    { ring: rect(-47.3, 486.9, -38.3, 505.2), h: 2.8, mat: 'ghWall', simplify: false, plinth: KNEE, win: { none: true }, roof: glassRoof(4.8) },
  ],
  extra: ({ K }) => {
    for (let i = 0; i < NB; i++) K.prism('shrub', rect(GB[0] + i * BW + 0.9, GB[1] + 1.2, GB[0] + (i + 1) * BW - 0.9, GB[3] - 1.2), 0, 0.95);
    K.prism('shrub', rect(-46.3, 488.2, -39.3, 503.9), 0, 0.95);
  },
  view: { x: -40, z: 528, tx: -55, tz: 500 },
};

const FPRD = {
  id: 'cov-fprd', osm: ['way/117396588'], c: [-89.5, 466],
  footprint: [[-81.3, 486.5], [-80.8, 459.4], [-78.2, 459.4], [-78, 446.2], [-89.8, 446.1], [-100, 445.9], [-100.2, 458.9], [-99.1, 458.9], [-99.5, 486.2]],
  parts: [{
    ring: [[-81.3, 486.5], [-80.8, 459.4], [-78.2, 459.4], [-78, 446.2], [-100, 445.9], [-100.2, 458.9], [-99.1, 458.9], [-99.5, 486.2]],
    h: 12.3, mat: 'brick', plinth: { mat: 'limep', h: 0.9, out: 0.05 }, bands: [{ mat: 'limep', y: 4.35, h: 0.25 }],
    win: { bay: 3.0, minEnd: 1.2, w: 1.4, frame: 'frameW', sill: 'limep', head: 'limep', mull: [0.5], rows: [{ v: 1.3, h: 2.1 }, { v: 5.0, h: 2.0 }, { v: 8.5, h: 1.9 }] },
    doors: [{ at: [-80.9, 472], w: 2.0, h: 2.6, v0: 0.45, frame: 'frameW', canopy: { out: 1.8, ext: 0.5, t: 0.25, mat: 'limep' } }],
    roof: { type: 'flat', parapet: 0.9, coping: 'limep', units: [[-94, 462, -88, 468, 1.6]] },
  }],
  view: { x: -66, z: 492, tx: -86, tz: 468 },
};

export async function build() {
  const r = covMerged('cov-ag-forestry', [[FORS, EEL, FPRD]], {}, { x: -40, z: 528, tx: -55, tz: 500 }, { loaderLift: true });
  // plan-driven room-kit interiors (tools/plans/buildings/cov-eel.json, cov-fprd.json); Forestry's plan registers below IoU .75
  for (const L of [L_EEL, L_FPRD]) roomkit(null, L, { baseY: 0 }).finish(r, { auto: true, stoops: false });
  return r;
}
