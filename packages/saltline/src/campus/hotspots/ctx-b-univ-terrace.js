// University Terrace, 105 E State St at Salisbury St (Evergreen Campus Rentals): a four-storey brick apartment block with covered
// balconies, its State St front stepped in short runs to follow the street.
// OSM way/301931864 (collider replaced). No usable photograph was found; the exterior follows the listing (studios to 3-bed flats,
// covered balconies or patios) and the 1960s-70s walk-up style of the block: tan brick, white precast balcony slabs and coping,
// punched aluminium windows, a glazed lobby on State St. LiDAR top 14.8 m = 4 x 3.2 m + parapet. Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[717.9, 539.3], [707.8, 563.1], [729.9, 572.9], [728.9, 575.3], [735, 577.9], [736.1, 575.6], [740.3, 577.4], [747.6, 560.5], [749.2, 561.2], [750.4, 558.3], [751.1, 558.6], [753.2, 553.7], [750.8, 552.7], [751.2, 551.9], [742.6, 548.2], [738.7, 546.5], [739.2, 545.3], [734.9, 543.5], [735.2, 542.8], [729.4, 540.3], [729.8, 539.5], [723.3, 536.7]];

export async function build(G) {
  useTerrain(G);
  return building('ctx-univ-terrace', {
    mats: { brick: brick([170, 132, 96], { seed: 41, mortar: '#b3a796' }) },
    far: { wall: '#a8825f', win: '#2f3a44', frame: '#e6e2d8', bay: 3.2, storey: 3.2, ww: 1.4, wh: 1.6, sill: 0.85 },
    masses: [{
      ring: RING, top: 14.8, fh: 3.2, bay: 3.2, mat: 'brick', cap: 'precast',
      win: { w: 1.4, h: 1.6, sill: 0.85, frame: 'white' },
      roof: { ph: 1.0, mech: [[733, 560, 4, 3, 1.8, 0.4]] },
      style: (c) => {
        if (c.L < 3) return { win: false };
        // covered balconies: stacked slabs in alternate bays of the long faces (the slab above covers the one below)
        if (c.L >= 6 && c.n >= 2 && c.i % 2 === 0) return { balc: { d: 1.3, slab: 'precast', rail: 'iron' } };
        return {};
      },
    }],
    entrances: [{ at: [732.3, 541.55], w: 2.6, sign: 'UNIVERSITY TERRACE', signW: 6.5, signOpt: { bg: '#31302e', fg: '#efe9dc', font: 'bold 96px Helvetica, Arial, sans-serif' }, canopyMat: 'precast', depth: 1.6, walk: 3 }],
    site: {
      apron: 1.6,
      trees: [...edgePts(RING, 21, { step: 9, off: 6, t0: 3, t1: 3, sp: 'linden' }), ...edgePts(RING, 0, { step: 10, off: 5, t0: 5, t1: 5, sp: 'maple' })],
      lamps: [[726, 532]],
    },
    replaces: ['way/301931864'],
  });
}
