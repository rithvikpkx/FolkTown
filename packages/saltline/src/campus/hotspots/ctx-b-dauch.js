// Dauch Alumni Center (Purdue Alumni Association), 403 W Wood St: 2010, three storeys of red brick with a glazed rounded NE corner.
// OSM way/117396626 (collider replaced). Read from the Flickr photo by thoth188 (flickr.com/photos/79578372@N00/3180770877, the north face
// on Wood Street) and USGS 3DEP LiDAR (top 14.8 m):
//  - red brick on a stone plinth, cream stone string course at the 2nd-floor sill and a stone cornice band under the parapet;
//  - ground floor: arched windows; floors 2-3: tall two-storey windows with a transom and stone surrounds, bay ~4.2 m;
//  - the rounded NE corner and the small north bump are glass curtain wall; the main door is in the bump, under a dark canopy.
// South and west faces are not photographed; designed from the same rhythm. Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick } from './lib/ctx-apt-kit.js';

const RING = [[300.1, 627.3], [300.2, 622.2], [299.2, 622.1], [300, 600.8], [299.5, 598.1], [298.5, 595.9], [296.6, 593.9], [294.2, 592.7], [291.2, 592], [283.9, 591.8], [284, 588.2], [278.2, 588], [278.1, 591.6], [241.8, 590.5], [240.7, 625.5], [250.6, 625.8], [250.8, 618.8], [277.1, 619.7], [276.9, 626.8]];
// curved NE corner (faces between pts 3 and 8) and the entrance bump (z < 591.9, 277.5 < x < 284.5) are glass
const glassy = ([x, z]) => (x > 290.5 && z < 600.5) || (z < 591.9 && x > 277.5 && x < 284.5);
// upper-floor curtain wall of fine vertical glass bays over the arched brick ground floor: the west end of the Wood St face and the
// whole west face (photo: the six-bay glass block at the NW corner and the long glazed return)
const glassUp = ([x, z]) => (z < 592.5 && x < 256) || x < 243;
const ARCH = { y0: 1.0, y1: 4.1, w: 1.7, arch: true, cols: 1, rows: [3.1], sillBuf: 'stone' };

export async function build(G) {
  useTerrain(G);
  return building('ctx-dauch', {
    mats: { brick: brick([148, 70, 52], { seed: 11, mortar: '#b3aa9c' }) },
    far: { wall: '#8c4433', win: '#36414b', frame: '#d6ccb4', bay: 4.2, storey: 4.9, ww: 1.8, wh: 3.2, sill: 0.6 },
    masses: [{
      ring: RING, top: 14.8, fh: 4.9, bay: 4.2, mat: 'brick', cap: 'stone',
      roof: { ph: 1.3, mech: [[262, 607, 6, 4, 2.2], [288, 610, 4, 4, 1.8]] },
      bands: [[0, 0.5, 0.08, 'stone'], [4.75, 5.0, 0.07, 'stone'], [13.2, 13.5, 0.09, 'stone']],
      style: (c) => {
        if (glassy(c.mid)) return { curtain: { bay: 1.4, mull: 'frame', tint: [0.2, 0.27, 0.32] } };
        if (c.L < 3) return { wins: [] };
        if (glassUp(c.mid)) return { wins: [ARCH], curtain: { y0: 4.75, bay: 1.05, mull: 'frame', tint: [0.24, 0.34, 0.42] } };
        return { wins: [
          ARCH,
          { y0: 5.3, y1: 12.6, w: 2.0, cols: 2, rows: [8.9], sillBuf: 'stone', lintel: 'stone' },
        ] };
      },
    }],
    entrances: [{ at: [281.1, 588.1], w: 3.2, h: 3.0, sign: 'DAUCH ALUMNI CENTER', signW: 7, signOpt: { bg: '#2a2c2e', fg: '#e9dfc4', font: 'bold 92px Georgia, serif' }, canopyMat: 'dark', depth: 2.4, walk: 4 }],
    site: {
      apron: 1.5, shrubStep: 2.2,
      trees: [[244, 583, 'pear'], [272, 583.5, 'pear'], [304, 606, 'oak'], [304, 618, 'oak'], [236, 600, 'maple'], [236, 614, 'maple']],
      lamps: [[250, 585], [266, 585], [292, 586]],
    },
    replaces: ['way/117396626'],
  });
}
