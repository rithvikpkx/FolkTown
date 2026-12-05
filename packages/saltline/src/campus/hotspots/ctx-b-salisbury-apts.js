// Apartment block on the east side of S Salisbury St, just south of University Terrace (between E State St and E Wood St): a
// four-storey walk-up with a stepped back (east) face.
// OSM way/301931866 (building=yes, unnamed, collider replaced). No photograph was found; the exterior follows the 1960s-70s walk-ups
// of the Salisbury and River Rd blocks: cream-buff brick, dark bronze window frames, stacked balconies with iron rails on the
// stepped back, a lobby door with a flat canopy on Salisbury, flat roof with a precast coping.
// LiDAR top 14.8 m = 4 x 3.2 m + parapet. Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick } from './lib/ctx-apt-kit.js';

const RING = [[706.4, 565.5], [691.1, 601.9], [709.9, 609.8], [710.9, 607.6], [711.7, 605.7], [712.3, 604.2], [713.1, 604.5], [716.4, 596.8], [715.6, 596.5], [717.9, 591.1], [718.5, 589.7], [719.7, 586.9], [720.4, 587.2], [723.6, 579.5], [722.9, 579.1], [725.3, 573.5]];
// faces: 0 Salisbury St (west), 15 north (University Terrace side), 1 south, 2..14 the stepped back (east)

export async function build(G) {
  useTerrain(G);
  return building('ctx-salisbury-apts', {
    mats: { brick: brick([196, 170, 128], { seed: 101, mortar: '#cfc6b4' }) },
    far: { wall: '#bca07a', win: '#2f3a44', frame: '#4a3a2c', bay: 3.2, storey: 3.2, ww: 1.4, wh: 1.5, sill: 0.9 },
    masses: [{
      ring: RING, top: 14.8, fh: 3.2, bay: 3.2, mat: 'brick', cap: 'precast',
      win: { w: 1.4, h: 1.5, sill: 0.9, frame: 'frame' },
      roof: { ph: 0.9, mech: [[708, 586, 3, 3, 1.6, 0.4]] },
      style: (c) => {
        if (c.L < 3) return { win: false };
        if (c.f.n[0] > 0.6 && c.L >= 5 && c.i % 2 === 0) return { balc: { d: 1.2, slab: 'precast', rail: 'iron' } }; // stepped back
        return {};
      },
    }],
    entrances: [{ at: [698.75, 583.7], w: 2.4, canopyMat: 'dark', depth: 1.2, walk: 1 }],
    site: {
      apron: 1.0, shrubKeep: (x, z, f) => f.n[0] > -0.5, // the Salisbury face sits right on the sidewalk
    },
    replaces: ['way/301931866'],
  });
}
