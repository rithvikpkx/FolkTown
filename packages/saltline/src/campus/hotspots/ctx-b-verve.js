// Verve West Lafayette, 101 W Wood St at S Chauncey Ave: 2024-25, seven storeys around a courtyard pool deck (WDG Architecture).
// OSM way/1424680532 (collider replaced). Read from the WDG project cover image (wdgarch.com 11215-13, the Chauncey/Wood corner):
//  - a dark charcoal brick ground storey with tall storefronts; six residential floors above;
//  - the Wood Street face and the corner are orange-red brick with flush dark-grey panel strips; the Chauncey and back faces are
//    light-grey fibre-cement panels with proud dark-grey bays; flat roof, thin coping;
//  - lower-case "verve" in stacked serif letters up the corner bay; corner entrance under a canopy; residents' lobby on Wood Street.
// LiDAR predates the building: height from the storey count (7 x ~3.1 m + parapet = 24.8 m). Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, panel, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[574.9, 577.3], [654.8, 645.9], [676.1, 600], [591.2, 528.3]]; // 0 = Chauncey/Wood corner, 0-1 Wood St, 3-0 Chauncey
const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
// on the Wood St face (0-1): distance from the line through RING[0] and RING[1]
const onWood = ([x, z]) => { const [a, b] = RING, L = d(a, b); return Math.abs(((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / L) < 1; };

export async function build(G) {
  useTerrain(G);
  return building('ctx-verve', {
    mats: {
      orange: brick([176, 102, 66], { seed: 3, mortar: '#a8a096' }), char: brick([70, 68, 66], { seed: 5, mortar: '#5e5b58' }),
      grey: panel('#c4c6c6', { n: 2, pw: 2.4, ph: 1.2 }), dkg: panel('#4a4d50', { n: 2, pw: 1.2, ph: 1.5 }),
    },
    far: { wall: '#b4b2ae', win: '#33404a', frame: '#4a4d50', bay: 3.2, storey: 3.05, ww: 1.3, wh: 1.75, sill: 0.75 },
    farP: { wall: '#46443f', win: '#2c3740', frame: '#2b2c2e', bay: 5, storey: 5.4, ww: 4.2, wh: 3.8, sill: 0.3 },
    masses: [{
      ring: RING, top: 24.8, fh: 3.05, bay: 3.2, mat: 'grey', courtyard: 17,
      pod: { h: 5.4, mat: 'char', bay: 5, pier: 0.4, band: 'dark', bandO: 0.12 },
      win: { w: 1.3, h: 1.75, sill: 0.75, frame: 'dark' },
      roof: { ph: 1.1, mech: [[626.3, 609.6, 5, 3, 2.2, 0.71], [616, 561, 5, 3, 2.2, 0.71]] },
      style: (c) => {
        if (c.inner) return c.i % 4 === 2 ? { mat: 'dkg' } : {};
        const corner = onWood(c.mid) || d(c.mid, RING[0]) < 10 || d(c.mid, RING[1]) < 14; // Wood St face + corners: orange brick
        if (corner) return c.i % 3 === 1 ? { mat: 'dkg' } : { mat: 'orange' };
        return c.i % 4 === 2 ? { mat: 'dkg', o: 0.45, win: { n: 2, w: 1.1, gap: 0.3 } } : {};
      },
    }],
    entrances: [
      { at: [577.4, 569.7], w: 3.4, canopyMat: 'dark', depth: 2.2 },
      { at: [614.8, 611.6], w: 3.2, canopyMat: 'dark' },
    ],
    signs: [{ text: 'verve', at: [576.2, 573.5], y0: 8.2, w: 2.6, h: 11.5, opt: { vertical: true, bg: null, fg: '#f4f1ea', font: '170px Georgia, \'Times New Roman\', serif' } }],
    site: {
      apron: 2.5,
      trees: [...edgePts(RING, 0, { step: 10, off: 6, t0: 14, t1: 6, sp: 'linden' }), ...edgePts(RING, 3, { step: 10, off: 6, t0: 6, t1: 14, sp: 'linden' })],
      lamps: edgePts(RING, 0, { step: 22, off: 4.5, t0: 20, t1: 8 }).map(([x, z]) => [x, z]),
    },
    replaces: ['way/1424680532'],
  });
}
