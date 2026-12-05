// The Arches (I), off W Wood St behind Crossing at Chauncey Hill (Arches Apartments, 201 S Salisbury St): a two-storey red-brick
// walk-up over a garden level, named for its round-arched ground-floor windows.
// OSM way/886359913 (collider replaced). No usable photograph was found; the exterior follows the name and the brick walk-ups of the
// block: red brick, arched ground windows with stone sills, square windows above, a limestone band and coping, flat roof.
// LiDAR top 8.1 m = 2 x 3.4 m + parapet. Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[566.5, 671.5], [581.1, 676.8], [584.7, 667.1], [586.2, 667.6], [587, 665.3], [585.9, 664.9], [592.8, 645.6], [594.1, 646.1], [595.2, 643.1], [593.7, 642.5], [597.1, 633.2], [582.3, 627.8]];

export async function build(G) {
  useTerrain(G);
  return building('ctx-arches', {
    mats: { brick: brick([142, 64, 48], { seed: 61, mortar: '#aaa194' }) },
    far: { wall: '#874434', win: '#2f3a44', frame: '#e6e2d8', bay: 3.0, storey: 3.4, ww: 1.2, wh: 1.7, sill: 0.8 },
    masses: [{
      ring: RING, top: 8.1, fh: 3.4, bay: 3.0, mat: 'brick', cap: 'stone',
      win: { w: 1.2, h: 1.6, sill: 0.85, frame: 'white' },
      bands: [[3.25, 3.45, 0.06, 'stone']],
      roof: { ph: 1.0 },
      style: (c) => {
        if (c.L < 3) return { win: false };
        return { wins: [{ y0: 0.75, y1: 2.85, w: 1.2, arch: true, sillBuf: 'stone' }, { y0: 4.2, y1: 5.85, w: 1.2, sillBuf: 'stone', lintel: 'stone' }] };
      },
    }],
    entrances: [{ at: [589.7, 630.5], w: 1.8, h: 2.6, sign: 'THE ARCHES', signW: 3.4, signOpt: { bg: '#2c2a28', fg: '#efe7d6', font: 'bold 130px Georgia, Times New Roman, serif' }, canopyMat: 'stone', depth: 1.2, walk: 3 }],
    site: { apron: 1.4, trees: edgePts(RING, 11, { step: 11, off: 4, t0: 6, t1: 6, sp: 'pear' }) },
    replaces: ['way/886359913'],
  });
}
