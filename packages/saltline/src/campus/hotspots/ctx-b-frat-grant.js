// Fraternity house on S Grant St (east side, between the Harrison St corner and the alley): a large three-storey brick chapter house
// with a hipped shingle roof, the front door on Grant St.
// OSM way/970455222 (amenity=fraternity, collider replaced). The chapter is not named in OSM and no photograph was found; the
// exterior follows the Purdue chapter-house type on Grant and State: red brick, white-framed sash windows in a regular rhythm,
// limestone sills, a white entrance portico, dark asphalt-shingle hip roof. LiDAR top 17.8 m = eave 11.2 m (3 x 3.6 m + plinth)
// + hip rise 5.6 m (+ chimneys). Kit: lib/ctx-apt-kit.js (pitched roof).
import { building, useTerrain, brick, shingles, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[346.6, 758.3], [346.6, 725.8], [329.5, 725.8], [329.5, 758.3]]; // 2-3 Grant St (west front)

export async function build(G) {
  useTerrain(G);
  return building('ctx-frat-grant', {
    mats: { brick: brick([146, 70, 54], { seed: 91, mortar: '#b1a89c' }), shingle: shingles([58, 56, 56], { seed: 93 }) },
    far: { wall: '#8a4636', win: '#2f3a44', frame: '#ecebe4', bay: 2.7, storey: 3.6, ww: 1.05, wh: 1.7, sill: 0.9 },
    masses: [{
      ring: RING, top: 11.2, fh: 3.6, bay: 2.7, mat: 'brick', cap: 'white',
      win: { w: 1.05, h: 1.7, sill: 0.9, frame: 'white', sillBuf: 'stone' },
      roof: { pitch: 5.6, mat: 'shingle', gable: false, over: 0.5, mechMat: 'brick', mech: [[338, 736.5, 0.9, 1.6, 6.8], [338, 747.5, 0.9, 1.6, 6.8]] }, // two ridge chimneys
      style: (c) => (c.L < 2.5 ? { win: false } : {}),
    }],
    entrances: [{ at: [329.5, 742.05], w: 1.8, h: 2.5, canopyMat: 'white', depth: 2.4, walk: 9 }],
    site: {
      apron: 1.0, shrubStep: 2.0,
      trees: [[325.5, 730], [325.5, 754], [352, 728]].map(([x, z]) => [x, z, 'maple']),
      lamps: [[326.5, 737]],
    },
    replaces: ['way/970455222'],
  });
}
