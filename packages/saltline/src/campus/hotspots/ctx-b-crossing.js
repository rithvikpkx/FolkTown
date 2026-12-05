// Crossing at Chauncey Hill, 202 S Chauncey Ave (Granite Student Living): a new four-storey apartment block on the Chauncey hill
// between W Wood St and the alley behind it; studios to 4-bed flats, balconies, garage parking under the back.
// OSM way/886359912 (collider replaced). No usable photograph was found, so the exterior follows the listing and the house style of
// the new Chauncey blocks: a red-brick ground storey with the lobby on Chauncey, light grey and white fibre-cement panels above with
// a proud charcoal bay rhythm, balconies on the Chauncey front, flat roof. LiDAR predates it (9.1 m was the old house); the height
// is 4 storeys (3.6 m base + 3 x 3.2 m + parapet). Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, panel, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[544.1, 654.3], [547.3, 655.4], [546.9, 656.5], [564.2, 662.2], [577.6, 621.6], [580.1, 622.4], [582.4, 616.2], [569.9, 605.4], [561.3, 602.6]];
// faces: 8 Chauncey Ave (west, 561,603 -> 544,654), 3 the Arches side (east), 2 the alley (south), 6-7 W Wood St corner (north)

export async function build(G) {
  useTerrain(G);
  return building('ctx-crossing', {
    mats: {
      red: brick([138, 66, 50], { seed: 51, mortar: '#a39a8f' }), grey: panel('#b9bcbd', { n: 2, pw: 2.4, ph: 1.6 }),
      white: panel('#e6e6e2', { n: 2, pw: 1.6, ph: 1.6 }), char: panel('#3d4044', { n: 2, pw: 1.2, ph: 1.6 }),
    },
    far: { wall: '#b4b7b8', win: '#2f3a44', frame: '#3a3d40', bay: 3.3, storey: 3.2, ww: 1.5, wh: 1.7, sill: 0.8 },
    farP: { wall: '#7d3e30', win: '#2c3740', frame: '#2b2c2e', bay: 4.4, storey: 3.6, ww: 2.2, wh: 2.0, sill: 0.7 },
    masses: [{
      ring: RING, top: 14.3, fh: 3.2, bay: 3.3, mat: 'grey',
      pod: { h: 3.6, mat: 'red', bay: 4.4, pier: 0.5, band: 'coping', bandO: 0.12, store: false, fh: 3.6, frame: 'frame' },
      win: { w: 1.5, h: 1.7, sill: 0.8, frame: 'frame' },
      roof: { ph: 1.0, mech: [[562, 630, 4, 3, 1.8, 1.25]] },
      style: (c) => {
        if (c.L < 3) return { win: false };
        if (c.i === 0 || c.i === c.n - 1) return { mat: 'white', win: { n: 1, w: 1.2 } };
        if (c.i % 4 === 2) return { mat: 'char', o: 0.35, win: { n: 2, w: 0.9, gap: 0.3 } };
        if (c.f.n[0] < -0.8 && c.i % 4 === 0) return { balc: { d: 1.4, slab: 'white', rail: 'iron' } }; // Chauncey front
        return {};
      },
    }],
    entrances: [{ at: [552.7, 628.45], w: 3.0, sign: 'CROSSING', signW: 5, signOpt: { bg: '#2a2c2e', fg: '#efe9dc', font: 'bold 140px Helvetica, Arial, sans-serif' }, canopyMat: 'dark', depth: 1.8, walk: 3 }],
    site: {
      apron: 1.6,
      trees: edgePts(RING, 8, { step: 10, off: 5.5, t0: 5, t1: 5, sp: 'linden' }).filter(([x, z]) => Math.hypot(x - 548, z - 628) > 6),
      lamps: [[546.5, 612], [541, 645]],
    },
    replaces: ['way/886359912'],
  });
}
