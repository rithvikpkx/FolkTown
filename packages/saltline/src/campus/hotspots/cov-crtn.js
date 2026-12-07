// Creighton Hall of Animal Sciences (OSM way/886346925), 2021, BSA LifeStructures. Coverage build (academic-core).
// Sources: BSA project photo (reference/alt/cov-crtn/, needs-clearance) and the Esri ortho (.scratch/aer/crtn.jpg, reference
// only). What they show and what this builds:
//  - a 4-storey red-brick north bar (85 x 27 m) with paired punched windows and a limestone base, flat roof with plant;
//  - in front of it a 2-storey limestone entrance frame with a tall glass-block lantern and recessed full-height glass bays,
//    the door under a flat canopy;
//  - behind, a 2-storey brick lab wing to the south, a lower link and a brick pavilion with a hipped metal roof and a
//    skylight ridge; small limestone vestibule on the west end.
import { covModule, rect } from './lib/alt-academic-core-cov.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/cov-crtn.json';

const FP = [[-448.1, 657.1], [-453.1, 657], [-453.1, 658.7], [-453.1, 660.3], [-453.6, 660.2], [-453.8, 670.2], [-448.9, 670.3], [-449, 675.8], [-407.5, 676.6], [-408.2, 712.7], [-412.1, 712.6], [-412.3, 727.2], [-426.1, 726.9], [-426.2, 731], [-412.5, 731.2], [-412.5, 732.6], [-376.3, 733.3], [-376, 718.5], [-372, 718.5], [-372.1, 720.3], [-360.8, 720.6], [-360.7, 716.6], [-360.4, 703.4], [-361.9, 703.4], [-361.9, 702.2], [-363.2, 702.2], [-362.7, 677.6], [-360.9, 677.6], [-360.8, 672.4], [-359.4, 672.4], [-359.2, 660.8], [-359.1, 658.9], [-363.7, 658.8], [-363.5, 650.1], [-395.3, 649.6], [-395.3, 643.2], [-408.6, 642.7], [-412.3, 642.6], [-415.3, 642.6], [-435.8, 642.2], [-435.9, 648.8], [-448, 648.6]];
const PAIR = { bay: 4.2, minEnd: 1.4, w: 2.2, h: 2.3, mull: [0.5], frame: 'frameDk', sill: 'limep', depth: 0.22 };

export async function build() {
  const r = await covModule({
    id: 'cov-crtn', osm: ['way/886346925'], c: [-400, 688], footprint: FP,
    parts: [
      { // north bar
        ring: rect(-449, 648.7, -363.6, 676.2), h: 15.3, mat: 'brickBr', plinth: { mat: 'limep', h: 0.9, out: 0.05 },
        win: { ...PAIR, rows: [{ v: 0.9, h: 3.0, tran: [0.72] }, { v: 5.4 }, { v: 9.0 }, { v: 12.6 }] },
        roof: { type: 'flat', parapet: 0.9, units: [[-414, 652, -392, 666, 2.5], [-440, 660, -432, 668, 1.4]] },
      },
      { ring: rect(-363.6, 658.9, -359.2, 672.4), h: 15.8, mat: 'brickBr', win: { none: true }, roof: { type: 'flat', parapet: 0.6 } },
      { // limestone entrance frame
        ring: rect(-436, 642.4, -395.4, 648.7), h: 9.5, mat: 'limep',
        win: { bay: 4.4, minEnd: 1.2, w: 3.0, dirs: ['N'], frame: 'frameDk', depth: 0.45, sill: null, rows: [{ v: 0.3, h: 8.0, mull: [0.5], tran: [0.45] }] },
        cw: [{ at: [-403, 642.4], w: 14, v0: 0.1, v1: 8.9, bay: 1.75, fh: 2.25, frame: 'frameAl', glass: 'glassCw', depth: 0.15 }],
        doors: [{ at: [-412, 642.4], w: 2.4, h: 2.7, canopy: { out: 2.4, ext: 1.0, t: 0.3, mat: 'limep' } }],
        roof: { type: 'flat', parapet: 0.7 },
      },
      { ring: rect(-453.7, 657, -449, 670.3), h: 5, mat: 'limep', win: { none: true }, cw: [{ at: [-453.7, 663.6], full: true, inset: 0.4, v0: 0, v1: 4.3, bay: 1.6, fh: 2.2 }], roof: { type: 'flat', parapet: 0.6 } },
      { // south lab wing
        ring: rect(-408.2, 676.2, -362.9, 712.7), h: 9.6, mat: 'brickBr', plinth: { mat: 'limep', h: 0.9, out: 0.05 },
        win: { ...PAIR, rows: [{ v: 0.9, h: 2.6 }, { v: 5.4, h: 2.6 }] },
        roof: { type: 'flat', parapet: 0.9, units: [[-398, 684, -380, 700, 2.0]] },
      },
      { ring: rect(-376.3, 712.7, -360.6, 720.5), h: 7.5, mat: 'brickBr', plinth: { mat: 'limep', h: 0.9, out: 0.05 }, win: { ...PAIR, rows: [{ v: 0.9, h: 2.0 }, { v: 4.4, h: 2.0 }] }, roof: { type: 'flat', parapet: 0.7 } },
      { // pavilion with hipped metal roof and skylight ridge
        ring: rect(-412.4, 712.7, -376.3, 733.1), h: 6, mat: 'brickBr', plinth: { mat: 'limep', h: 0.9, out: 0.05 },
        win: { bay: 5, minEnd: 1.5, w: 3.0, frame: 'frameDk', sill: 'limep', mull: [0.5], rows: [{ v: 0.6, h: 3.6, tran: [0.75] }] },
        doors: [{ at: [-394, 733.1], w: 2.4, h: 2.6, canopy: { out: 1.8, ext: 0.6, t: 0.25, mat: 'limep' } }],
        roof: { type: 'hip', mat: 'metalRoof', run: 7, slope: 0.5, capMat: 'farGlass', oh: 0.8, fascia: 'frameDk', fh: 0.25, soffit: 'soffit' },
      },
      { ring: rect(-426.1, 726.9, -412.4, 731.1), h: 4, mat: 'brickBr', plinth: { mat: 'limep', h: 0.9, out: 0.05 }, win: { none: true }, doors: [{ at: [-426.1, 729], w: 1.8, h: 2.3 }], roof: { type: 'flat', parapet: 0.5 } },
    ],
    pads: [rect(-421, 632, -393, 642.4)],
    extra({ GK }) {
      // projecting cantilevered canopy roof over the glass lantern (photo)
      GK.prism('limep', rect(-411, 640.4, -394.6, 642.4), 9.0, 9.45, { bottom: true });
    },
    view: { x: -390, z: 615, tx: -412, tz: 648 },
  });
  // ground floor from the FMS plan (room kit, auto mode): the north bar only (the plan stops at the bar), entered through the
  // limestone frame's door into the plan's north vestibule
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(r, { auto: true, stoops: false });
}
