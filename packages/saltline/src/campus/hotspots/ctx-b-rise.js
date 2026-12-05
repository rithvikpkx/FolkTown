// Rise on Chauncey, 201 S Chauncey Ave at W State St: 2018-19 (Core Spaces), a 16-storey tower block in three wings round a podium deck.
// OSM way/604071163 (collider replaced). Read from Brinkmann Constructors' photos (Rise-on-Chauncey.jpg, -1.jpg, the State St corner) and
// the MKSK aerial (deck landscape):
//  - two-storey light precast podium with storefronts (retail on Chauncey and State);
//  - dark charcoal-grey brick wings with paired punched windows; the wing corners are full-height glass with white mullions, flanked
//    by white panel bays; yellow panel accents at the inner corner over the deck;
//  - the notch between the north and north-east wings is a green podium deck (amenity terrace) at 8 m; the lobby faces State St.
// LiDAR predates the tower: heights from the storey count (2 podium + 13-14 floors). Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, panel, flat, edgePts } from './lib/ctx-apt-kit.js';

const P = [[599.2, 504.6], [597.9, 508.5], [596.5, 508.1], [590.6, 516], [631.4, 549.6], [643.6, 533], [636, 526.2], [656, 503], [649.8, 497.4], [652.5, 492.5], [645.6, 487.7], [625.8, 513.5], [630.9, 517.6], [628.7, 520.2], [622.3, 515.2], [617.3, 510.9], [618.9, 506.1], [628.1, 478.1], [622.4, 476], [621.8, 478], [617.2, 476.7], [616.9, 477.5], [609, 475], [608.1, 478.1], [606.3, 477.5], [604.2, 484.1], [605.8, 484.6], [605, 487], [603.5, 486.5], [597.9, 504.2]];
const R = (...ix) => ix.map((i) => P[i]);
const N = R(1, 0, 29, 28, 27, 26, 25, 24, 23, 22, 21, 20, 19, 18, 17, 16, 15), SE = R(2, 3, 4, 5, 6, 13, 14, 15, 1), NE = R(6, 7, 8, 9, 10, 11, 12, 13);
const DECK = R(10, 11, 12, 13, 14, 15, 16, 17);
const APEX = [626, 516.5];
const POD = { h: 8, mat: 'podc', bay: 4.2, pier: 0.45, head: 1.1, band: 'white', bandO: 0.1, tint: [0.24, 0.29, 0.33] };

const style = (c) => {
  if (c.L < 3) return { win: false };
  if (Math.hypot(c.mid[0] - APEX[0], c.mid[1] - APEX[1]) < 9) return { mat: 'yellow', win: { n: 1, w: 1.5 } };
  if ((c.i === 0 || c.i === c.n - 1) && c.L >= 8) return { mat: 'whitep', curtain: { bay: 1.3, mull: 'white', tint: [0.24, 0.31, 0.36] } };
  if ((c.i === 1 || c.i === c.n - 2) && c.L >= 20) return { mat: 'whitep', win: { n: 1, w: 1.6 } };
  return {};
};
const tower = (ring, top, mech) => ({ ring, top, fh: 3.1, bay: 3.3, mat: 'brick', pod: POD, win: { n: 2, w: 0.95, h: 1.8, sill: 0.7, gap: 0.4, frame: 'dark' }, style, roof: { ph: 1.2, mech } });

export async function build(G) {
  useTerrain(G);
  return building('ctx-rise', {
    mats: {
      brick: brick([104, 102, 104], { seed: 9, mortar: '#8a8886' }), whitep: panel('#e8e8e4', { n: 2, pw: 1.6, ph: 1.55 }),
      yellow: panel('#d4a62a', { n: 2, pw: 1.6, ph: 1.55 }), podc: panel('#cfc9bd', { n: 1, pw: 4.2, ph: 2.0, rough: 0.85, metal: 0 }), gb: flat('#3a3d40'),
    },
    far: { wall: '#686668', win: '#2f3a44', frame: '#e8e8e4', bay: 3.3, storey: 3.1, ww: 2.3, wh: 1.8, sill: 0.7 },
    farP: { wall: '#cfc9bd', win: '#2c3740', frame: '#3a3d40', bay: 4.2, storey: 4, ww: 3.2, wh: 2.8, sill: 0.3 },
    masses: [
      tower(N, 52, [[612, 492, 8, 6, 3, 1.88]]),
      tower(SE, 52, [[618, 525, 9, 6, 3, 0.69]]),
      tower(NE, 49, [[640, 505, 7, 5, 3, 2.22]]),
      { ring: DECK, top: 8, mat: 'podc', pod: POD, roof: { ph: 0.9, deck: 'green' } },
    ],
    entrances: [{ at: [636.85, 482.9], w: 4, sign: 'RISE', signW: 5, signOpt: { bg: '#2a2c2e', fg: '#f2f0ea', font: 'bold 170px Helvetica, Arial, sans-serif' }, canopyMat: 'gb', depth: 2.6 }],
    site: {
      apron: 2.5,
      trees: [[608, 470, 'linden'], [617, 471.5, 'linden'], [626, 473, 'linden'], [640, 478, 'linden'], [650, 484, 'linden'], ...edgePts(P, 28, { step: 8, off: 6, t0: 4, t1: 4, sp: 'linden' })],
      lamps: [[612, 471], [633, 476], [594, 495]],
    },
    replaces: ['way/604071163'],
  });
}
