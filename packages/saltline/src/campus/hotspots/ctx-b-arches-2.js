// The Arches II, 201 S Salisbury St at the W Wood St corner (Arches Apartments): a three-storey red-brick apartment block on
// Salisbury, the arched top-floor windows giving the pair its name.
// OSM way/886359914 (collider replaced). No usable photograph was found; the exterior follows the name and the brick walk-ups of the
// block: red brick on a darker brick base, limestone bands at each floor line, square windows below and round-arched windows on the
// top floor, flat roof with a stone coping, the entrance on Salisbury. LiDAR top 12 m = 3 x 3.3 m + parapet. Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[630.9, 665.2], [612.4, 708.8], [618, 711.2], [617.3, 712.9], [624.8, 716.1], [643.2, 672.7], [637.9, 670.5], [638.7, 668.5]];

export async function build(G) {
  useTerrain(G);
  return building('ctx-arches-2', {
    mats: { brick: brick([150, 70, 52], { seed: 63, mortar: '#aaa194' }), base: brick([98, 52, 42], { seed: 65, mortar: '#7b716a' }) },
    far: { wall: '#8c4736', win: '#2f3a44', frame: '#e6e2d8', bay: 3.1, storey: 3.3, ww: 1.2, wh: 1.7, sill: 0.8 },
    masses: [{
      ring: RING, top: 12, fh: 3.3, bay: 3.1, mat: 'brick', cap: 'stone',
      bands: [[0.7, 0.9, 0.06, 'stone'], [3.2, 3.4, 0.05, 'stone'], [6.5, 6.7, 0.05, 'stone']],
      roof: { ph: 1.1, mech: [[628, 692, 3, 3, 1.6, 1.17]] },
      style: (c) => {
        if (c.L < 3) return { win: false };
        return { wins: [{ y0: 1.05, y1: 2.75, w: 1.2, sillBuf: 'stone' }, { y0: 4.15, y1: 5.95, w: 1.2, sillBuf: 'stone' }, { y0: 7.45, y1: 9.75, w: 1.2, arch: true, sillBuf: 'stone' }] };
      },
    }],
    entrances: [{ at: [634, 694.4], w: 1.8, h: 2.6, sign: 'THE ARCHES II', signW: 3.8, signOpt: { bg: '#2c2a28', fg: '#efe7d6', font: 'bold 120px Georgia, Times New Roman, serif' }, canopyMat: 'stone', depth: 1.2, walk: 3 }],
    site: { apron: 1.4, trees: edgePts(RING, 4, { step: 12, off: 4.5, t0: 6, t1: 6, sp: 'linden' }).filter(([x, z]) => Math.hypot(x - 636, z - 696) > 5) },
    replaces: ['way/886359914'],
  });
}
