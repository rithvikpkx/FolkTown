// State Street Towers, 111 S River Rd at W State St (Granite Student Living): a six-storey mixed-use block, 39 flats over a row of
// restaurants (The Pint, Taste of India, Bao Dumpling ... OSM shop nodes along the River Rd face).
// OSM way/116427251 (collider replaced). No usable photograph was found (the manager's site and Commons have none), so the exterior
// follows the listing: storefront ground floor on River Rd and the State St corner, five residential floors above with private
// balconies, punched windows. Wall: red-brown brick with precast floor bands, darker brick base; flat roof with a thin coping.
// LiDAR top 22.3 m = 4.5 m retail storey + 5 x 3.2 m + parapet. Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, panel, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[796.9, 590.2], [776.6, 580.7], [746.4, 645.5], [765.7, 654.5], [766.7, 655], [771.7, 644.2], [769.8, 643.4], [777.4, 627.1], [779.1, 627.9], [784.2, 617], [782.5, 616.2], [784.1, 612.6], [789.9, 600.2], [791.8, 601.1]];
// faces: 0 State St (north), 1 the car park (west), 2 south, 4..13 River Rd (east, stepped)
const east = (f) => f.n[0] > 0.55, north = (f) => f.n[1] < -0.6;

export async function build(G) {
  useTerrain(G);
  return building('ctx-state-st-towers', {
    mats: {
      brick: brick([128, 66, 50], { seed: 31, mortar: '#a39a8f' }), base: brick([82, 54, 46], { seed: 33, mortar: '#6f6660' }),
      dkp: panel('#3c3f42', { n: 2, pw: 1.2, ph: 1.6 }),
    },
    far: { wall: '#7e4434', win: '#2f3a44', frame: '#e3dfd4', bay: 3.4, storey: 3.2, ww: 1.5, wh: 1.7, sill: 0.8 },
    farP: { wall: '#3d3a38', win: '#2c3740', frame: '#2b2c2e', bay: 5, storey: 4.5, ww: 4.0, wh: 3.2, sill: 0.3 },
    masses: [{
      ring: RING, top: 22.3, fh: 3.2, bay: 3.4, mat: 'brick',
      pod: { h: 4.5, mat: 'base', bay: 4.6, pier: 0.45, band: 'precast', bandO: 0.14, store: (f) => east(f) || north(f), fh: 4.5 },
      win: { w: 1.5, h: 1.75, sill: 0.8, frame: 'white', sillBuf: 'precast' },
      bands: [[7.55, 7.75, 0.05, 'precast'], [13.95, 14.15, 0.05, 'precast'], [20.35, 20.55, 0.05, 'precast']],
      roof: { ph: 1.1, mech: [[772, 612, 5, 4, 2.2, 1.13], [764, 632, 3, 3, 1.8, 1.13]] },
      style: (c) => {
        if (c.L < 3) return { win: false };
        if (east(c.f) || north(c.f)) return c.n > 2 && c.i % 4 === 1 ? { mat: 'dkp', o: 0.3, win: { n: 2, w: 1.0, gap: 0.3 } } : {};
        return c.i % 2 ? { balc: { d: 1.4, slab: 'precast', rail: 'iron' } } : {}; // west and south: stacked private balconies
      },
    }],
    entrances: [
      { at: [786.75, 585.45], w: 3.2, sign: 'STATE STREET TOWERS', signW: 8, signOpt: { bg: '#2a2c2e', fg: '#efe9dc', font: 'bold 92px Helvetica, Arial, sans-serif' }, canopyMat: 'dark', depth: 1.8, walk: 2 },
      { at: [794.2, 595.6], w: 2.0, canopyMat: 'dark', depth: 1.2, walk: 1 },
      { at: [783.3, 614.4], w: 2.0, canopyMat: 'dark', depth: 1.2, walk: 1 },
    ],
    site: {
      apron: 2.0, shrubKeep: (x, z, f) => !east(f) && !north(f),
      trees: [...edgePts(RING, 1, { step: 12, off: 7, t0: 8, t1: 8, sp: 'maple' })],
      lamps: [[800.5, 600], [784, 636]],
    },
    replaces: ['way/116427251'],
  });
}
