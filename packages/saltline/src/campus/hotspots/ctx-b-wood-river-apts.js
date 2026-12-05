// Apartment block on the E Wood St / S River Rd corner (north of Wood St, west of River Rd): a four-storey walk-up on an
// L-shaped plan, its entrance court on Wood St.
// OSM way/301931873 (building=yes, unnamed, collider replaced). No photograph was found; the exterior follows the 1960s-70s brick
// walk-ups of the River Rd blocks: red-brown brick, beige precast lintels and coping, white-framed windows, stacked balconies with
// iron rails on the west face, a glazed lobby with a flat canopy on Wood St, flat roof.
// LiDAR top 14.2 m = 4 x 3.1 m + parapet. Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[727.2, 659.6], [708.9, 698.7], [720.4, 704.7], [719.4, 707], [730.7, 712.2], [731.7, 710], [740.6, 714.1], [747.8, 698.7], [734.7, 692.6], [746, 668.4]];
// faces: 0 west, 1/3/5 Wood St side (south), 6 + 8 River Rd side (east), 7 the notch, 9 north

export async function build(G) {
  useTerrain(G);
  return building('ctx-wood-river-apts', {
    mats: { brick: brick([150, 82, 62], { seed: 111, mortar: '#b0a698' }) },
    far: { wall: '#8e5440', win: '#2f3a44', frame: '#e6e2d8', bay: 3.1, storey: 3.1, ww: 1.3, wh: 1.5, sill: 0.9 },
    masses: [{
      ring: RING, top: 14.2, fh: 3.1, bay: 3.1, mat: 'brick', cap: 'precast',
      win: { w: 1.3, h: 1.5, sill: 0.9, frame: 'white', sillBuf: 'precast' },
      bands: [[3.05, 3.2, 0.04, 'precast']],
      roof: { ph: 0.9, mech: [[730, 690, 3, 3, 1.6, 0.4]] },
      style: (c) => {
        if (c.L < 3) return { win: false };
        if (c.f.n[0] < -0.8 && c.i % 3 === 1) return { balc: { d: 1.3, slab: 'precast', rail: 'iron' } }; // west face
        return {};
      },
    }],
    entrances: [{ at: [725.05, 709.6], w: 2.6, canopyMat: 'precast', depth: 1.6, walk: 6 }],
    site: {
      apron: 1.4,
      trees: [...edgePts(RING, 0, { step: 12, off: 6, t0: 6, t1: 6, sp: 'maple' }), ...edgePts(RING, 8, { step: 10, off: 5, t0: 4, t1: 4, sp: 'linden' })],
      lamps: [[722, 716]],
    },
    replaces: ['way/301931873'],
  });
}
