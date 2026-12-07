// Chaney-Hale Hall of Science (OSM way/866802210), 2021, Ennead Architects. Coverage build (academic-core).
// Sources: Ennead project photos (reference/alt/cov-chas/, Brad Feinknopf, needs-clearance) and the Esri ortho
// (.scratch/aer/chas.jpg, reference only). What they show and what this builds:
//  - a 4-storey red-brick V of two arms, tight vertical window rhythm (narrow punched windows) above a glazed ground floor;
//  - the arm ends are full-height glass curtain walls;
//  - a thin roof slab overhanging ~2 m with a warm wood soffit; the entrance sits in the inner corner of the V under a canopy.
import { covModule } from './lib/alt-academic-core-cov.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/cov-chas.json';

const FP = [[-164.9, -140.8], [-152.9, -127.3], [-148.4, -121.7], [-141.7, -113.4], [-122.3, -129.2], [-116.7, -133.7], [-99.9, -113.2], [-96.9, -114.9], [-81.6, -127.5], [-89.7, -137.4], [-123.9, -176.9], [-146.8, -157.6], [-146.2, -156.3]];
const EAVE = 18.8; // photo: glazed ground floor + 4 brick floors (the 13.1 m lidar predates completion in 2021)

export async function build() {
  const r = await covModule({
    id: 'cov-chas', osm: ['way/866802210'], c: [-123, -140], footprint: FP,
    parts: [{
      ring: FP, simplify: 0.6, h: EAVE, mat: 'brick', plinth: { mat: 'limep', h: 0.4, out: 0.03 },
      win: { bay: 3.0, minEnd: 1.2, w: 1.7, h: 2.7, mull: [0.5], frame: 'frameDk', sill: null, depth: 0.24, rows: [{ v: 0.3, h: 3.9, w: 2.85, frame: 'frameAl', mull: [0.33, 0.66], tran: [0.8] }, { v: 5.2 }, { v: 8.8 }, { v: 12.4 }, { v: 16.0, h: 2.4 }] },
      bands: [{ mat: 'limep', y: 4.35, h: 0.45, out: 0.05 }],
      cw: [
        { at: [-153.3, -127.1], full: true, inset: 0.5, v0: 0.3, v1: 18.5, bay: 1.5, fh: 3.6 },
        { at: [-89.25, -121.2], full: true, inset: 0.5, v0: 0.3, v1: 18.5, bay: 1.5, fh: 3.6 },
      ],
      // the FMS plan's corner vestibule: 3 m from the inner corner
      doors: [{ at: [-119.03, -131.81], w: 2.6, h: 2.9, glass: 'glassDoor', frame: 'frameAl', canopy: { out: 2.4, ext: 1.6, t: 0.12, mat: 'frameAl', gap: 0.5 } }],
      // thin roof slab, edge turned up and out over a warm wood soffit (negative rise = the eave edge sits higher)
      roof: { type: 'mansard', mat: 'metalGrey', run: 3.5, rise: -0.45, oh: 2.2, fascia: 'trim', fh: 0.3, soffit: 'soffitWood', capMat: 'membrane', parapet: 0 },
    }],
    pads: [{ mat: 'brickDk', ring: [[-124, -127.5], [-116.5, -133.4], [-111, -127.5], [-119, -121]] }],
    view: { x: -110, z: -88, tx: -112, tz: -130 },
  });
  // ground floor from the FMS plan (room kit, auto mode): the inner-corner door opens into the corner vestibule
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(r, { auto: true, stoops: false });
}
