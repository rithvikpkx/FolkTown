// Lyles-Porter Hall (OSM way/886348186), 2012. Coverage build (academic-core).
// Sources: no freely downloadable ground photo was found (the architect's site sits behind an anti-bot challenge), so this is
// built from the Esri ortho (.scratch/aer/lyle.jpg, reference only) and the lidar height. What the ortho shows:
//  - red-brick wings around two light courts, every wing under a red-tile hip roof (eave ~13.6 m, ridge ~17 m from lidar);
//  - a long west wing, a north-south spine and a square east block, punched windows in regular bays, limestone base;
//  - a low tiled south porch block, and a glazed one-storey bump on the west face.
import { covModule, rect } from './lib/alt-academic-core-cov.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/cov-lyle.json';

const EAVE = 13.6;
const FP = [[-264, 671.3], [-264.2, 681.9], [-271.8, 681.7], [-272.1, 695.4], [-270.1, 695.5], [-266.3, 695.5], [-266.4, 698.5], [-264.3, 698.6], [-264.4, 705.4], [-260.3, 705.5], [-260.4, 709], [-259, 709.1], [-259.1, 712.7], [-257.8, 712.7], [-257.9, 716.7], [-241.1, 717], [-241, 713], [-239.9, 713], [-239.9, 710.4], [-238.4, 710.4], [-238.3, 706.3], [-229, 706.5], [-228.9, 704.4], [-222.4, 704.5], [-222.6, 715.4], [-218, 715.5], [-214.8, 715.5], [-215.2, 735], [-208.2, 735.2], [-208.2, 737.8], [-208.3, 741.1], [-185.1, 741.6], [-184, 694.6], [-183.7, 682.3], [-206.4, 681.8], [-206.5, 684.8], [-212.6, 684.7], [-212.5, 681.5], [-215, 681.4], [-214.8, 673.1], [-216.7, 673], [-219.5, 673], [-219.7, 681.3], [-220.1, 681.2], [-220, 675.7], [-228.3, 675.5], [-228.2, 672.1]];
const MAIN = [[-264, 671.3], [-264.2, 681.9], [-264.3, 698.6], [-264.4, 706], [-238.3, 706.3], [-229, 706.5], [-228.9, 704.4], [-222.4, 704.5], [-222.6, 715.4], [-214.8, 715.5], [-215.2, 735], [-208.2, 735.2], [-208.3, 741.1], [-185.1, 741.6], [-184, 694.6], [-183.7, 682.3], [-206.4, 681.8], [-206.5, 684.8], [-212.6, 684.7], [-212.5, 681.5], [-215, 681.4], [-214.8, 673.1], [-219.5, 673], [-219.7, 681.3], [-220.1, 681.2], [-220, 675.7], [-228.3, 675.5], [-228.2, 672.1]];
const SOUTH = [[-260.3, 706], [-238.3, 706.3], [-238.4, 710.4], [-239.9, 710.4], [-239.9, 713], [-241, 713], [-241.1, 717], [-257.9, 716.7], [-257.8, 712.7], [-259.1, 712.7], [-259, 709.1], [-260.4, 709]];
const HIPS = [[-264.2, 671.3, -228.3, 678.5], [-264.2, 671.3, -257, 706], [-264.2, 697.5, -229, 706.4], [-236, 671.3, -228.3, 685], [-222.5, 673, -214.8, 715.4], [-207.5, 682, -184, 693], [-193, 682, -184, 741.5], [-207.5, 730, -184, 741.5], [-207.5, 707, -200.5, 735]];
const hip = (r) => ({ ring: rect(...r), h: EAVE, walls: false, solid: false, simplify: false, roof: { type: 'hip', mat: 'tile', slope: 0.8, oh: 0.6, fascia: 'trim', fh: 0.25, soffit: 'soffit' } });

export async function build() {
  const r = await covModule({
    id: 'cov-lyle', osm: ['way/886348186'], c: [-224, 706], footprint: FP,
    parts: [
      {
        ring: MAIN, h: EAVE, mat: 'brick', plinth: { mat: 'limep', h: 0.9, out: 0.05 }, bands: [{ mat: 'limep', y: 3.75, h: 0.3, out: 0.04 }],
        win: { bay: 3.4, minEnd: 1.2, w: 1.6, frame: 'frameW', sill: 'limep', mull: [0.5], minL: 4, rows: [{ v: 1.0, h: 2.4, tran: [0.7] }, { v: 4.6, h: 2.2 }, { v: 7.8, h: 2.2 }, { v: 10.9, h: 2.0 }] },
        doors: [{ at: [-196, 741.5], w: 3.0, h: 2.8, canopy: { out: 2.4, ext: 0.8, t: 0.3, mat: 'limep' } }],
        roof: { type: 'flat', parapet: 0.3, coping: 'trim' },
      },
      { ring: SOUTH, h: 5.2, mat: 'brick', plinth: { mat: 'limep', h: 0.9, out: 0.05 }, win: { bay: 3.4, w: 1.6, frame: 'frameW', sill: 'limep', mull: [0.5], minL: 4, rows: [{ v: 1.0, h: 2.6, tran: [0.7] }] }, roof: { type: 'hip', mat: 'tile', slope: 0.6, oh: 0.6, fascia: 'trim', fh: 0.25, soffit: 'soffit' } },
      { ring: rect(-272, 681.8, -264.2, 695.5), h: 6, mat: 'brick', plinth: { mat: 'limep', h: 0.9, out: 0.05 }, win: { none: true }, cw: [{ at: [-272, 688.6], full: true, inset: 0.6, v0: 0.3, v1: 5.0, bay: 1.5, fh: 2.4 }], doors: [{ at: [-268, 695.5], w: 2.0, h: 2.5, canopy: { out: 1.5, ext: 0.5, t: 0.25, mat: 'limep' } }], roof: { type: 'flat', parapet: 0.6 } },
      ...HIPS.map(hip),
    ],
    pads: [rect(-200, 741.5, -192, 748)],
    view: { x: -176, z: 770, tx: -205, tz: 725 },
  });
  // ground floor from the FMS plan (room kit, auto mode): the east block's south door and the west bump's door
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(r, { auto: true, stoops: false });
}
