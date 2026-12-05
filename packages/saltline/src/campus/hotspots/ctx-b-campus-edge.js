// Campus Edge on Pierce, Pierce St at the State St alley (Trinitas): 2021-22, ten storeys round a courtyard deck.
// OSM way/886359911 (collider replaced). No usable photograph was found (the leasing site's gallery is interiors only; Openverse has
// nothing), so the exterior follows its listing description and the house style of the block's neighbours:
//  - a 4.8 m charcoal-brick ground storey of storefronts and the lobby on Pierce St; nine residential floors above;
//  - red brick with beige fibre-cement panel corners and proud dark-grey bays every fifth bay; flat roof, thin coping;
//  - the courtyard amenity deck sits on the podium; street trees in the Pierce St tree lawn.
// LiDAR predates the building: heights from the storey count. Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, panel, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[422.9, 550.9], [423, 567.2], [461, 566.9], [460.1, 493.2], [421.9, 477.4]]; // 4-0 Pierce St (west), 1-2 south, 3-4 the alley

export async function build(G) {
  useTerrain(G);
  return building('ctx-campus-edge', {
    mats: {
      red: brick([150, 74, 54], { seed: 21, mortar: '#a69c90' }), char: brick([68, 66, 64], { seed: 23, mortar: '#57534f' }),
      beige: panel('#cdbfa6', { n: 2, pw: 1.6, ph: 1.65 }), dkg: panel('#45484c', { n: 2, pw: 1.2, ph: 1.65 }),
    },
    far: { wall: '#8a4636', win: '#313c46', frame: '#cdbfa6', bay: 3.3, storey: 3.3, ww: 1.4, wh: 1.8, sill: 0.8 },
    farP: { wall: '#43413f', win: '#2c3740', frame: '#2b2c2e', bay: 5, storey: 4.8, ww: 4.0, wh: 3.4, sill: 0.3 },
    masses: [{
      ring: RING, top: 35.8, fh: 3.3, bay: 3.3, mat: 'red', courtyard: 13,
      pod: { h: 4.8, mat: 'char', bay: 5, pier: 0.4, band: 'dark', bandO: 0.12 },
      win: { w: 1.4, h: 1.8, sill: 0.8, frame: 'dark' },
      roof: { ph: 1.1, mech: [[441, 560, 6, 4, 2.4, 0], [454, 520, 4, 7, 2.4, 0]] },
      style: (c) => {
        if (c.L < 3) return { win: false };
        if (c.inner) return c.i % 4 === 2 ? { mat: 'dkg' } : { mat: 'beige' };
        if (c.i === 0 || c.i === c.n - 1) return { mat: 'beige', win: { n: 1, w: 1.8 } };
        if (c.i % 5 === 2) return { mat: 'dkg', o: 0.35, win: { n: 2, w: 1.0, gap: 0.3 } };
        return {};
      },
    }],
    entrances: [{ at: [422.4, 514], w: 3.6, sign: 'CAMPUS EDGE', signW: 7, signOpt: { bg: '#2a2c2e', fg: '#f2efe6', font: 'bold 130px Helvetica, Arial, sans-serif' }, canopyMat: 'dark', depth: 2.2, walk: 2 }],
    site: {
      apron: 1.5,
      trees: edgePts(RING, 4, { step: 10, off: 4.8, t0: 6, t1: 6, sp: 'maple' }).filter(([, z]) => Math.abs(z - 514) > 5),
      lamps: [[417.5, 495], [417.5, 535]],
    },
    replaces: ['way/886359911'],
  });
}
