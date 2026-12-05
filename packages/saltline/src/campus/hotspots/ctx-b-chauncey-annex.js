// Chauncey Annex strip, NE corner of W State St and Chauncey Ave: a one-storey retail strip (a row of shopfronts on State St and the
// Chauncey corner, parking behind), now largely vacant and held for redevelopment.
// OSM way/71497499 (building=retail, collider replaced). No photograph was found; the exterior follows the 1970s strip type of the
// block: tan brick piers, aluminium storefront glazing on the two street faces, a dark sign band and a tall brick parapet, plain
// brick back and side walls with service doors, flat roof. LiDAR top 7.1 m (4.8 m shop storey + sign band + parapet).
// Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, flat } from './lib/ctx-apt-kit.js';

const RING = [[611.7, 423.7], [611.8, 436.1], [645.1, 458.5], [651.5, 458.5], [651.8, 423.5]];
// faces: 0 Chauncey Ave (west), 1 State St (diagonal, SW), 2 short south return, 3 east, 4 north (parking)
const street = (f) => f.n[0] < -0.5;

export async function build(G) {
  useTerrain(G);
  return building('ctx-chauncey-annex', {
    mats: { brick: brick([178, 146, 108], { seed: 121, mortar: '#c2b7a5' }), band: flat('#2e3033', { rough: 0.6 }) },
    far: { wall: '#a88c68', win: '#2f3a44', frame: '#3a3d40', bay: 4.5, storey: 4.8, ww: 3.6, wh: 3.0, sill: 0.4, speckle: false },
    masses: [{
      ring: RING, top: 7.1, fh: 2.3, bay: 4.5, mat: 'brick', cap: 'coping',
      pod: { h: 4.8, mat: 'brick', bay: 4.5, pier: 0.5, band: 'band', bandO: 0.18, store: street, fh: 4.8, frame: 'frame' },
      roof: { ph: 1.0, mech: [[635, 436, 3, 2.5, 1.5, 0.59], [622, 430, 2.5, 2, 1.3, 0.59]] },
      style: () => ({ win: false }),
    }],
    signs: [{ text: 'FOR LEASE', at: [628.45, 447.3], y0: 5.0, w: 4.2, h: 0.9, o: 0.2, opt: { bg: '#f1eee6', fg: '#8a1f1a', font: 'bold 150px Helvetica, Arial, sans-serif' } }],
    entrances: [
      { at: [621.79, 442.82], w: 1.8, canopyMat: 'dark', depth: 0.9, walk: 0.5 },
      { at: [635.11, 451.78], w: 1.8, canopyMat: 'dark', depth: 0.9, walk: 0.5 },
      { at: [611.75, 429.9], w: 1.8, canopyMat: 'dark', depth: 0.9, walk: 1 },
    ],
    site: { apron: 0.8, shrubs: false },
    replaces: ['way/71497499'],
  });
}
