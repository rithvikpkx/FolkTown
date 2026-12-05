// Grant Street Station, 320 S Grant St at Harrison St: a six-storey student apartment block (an L on the SE corner of the
// crossing), lobby and amenity floor on the Grant St corner.
// OSM way/970455221 (collider replaced). No usable photograph was found; the listing describes red-to-brown brick facades with
// large grid windows. Exterior: red-brown brick with a darker brick base, charcoal panel bays proud of the wall, big punched
// windows, a glazed ground floor on Grant St and the chamfered corner (the lobby, with the sign), flat roof.
// LiDAR top 23.4 m = 4.4 m ground floor + 5 x 3.4 m + parapet. Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, panel, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[366.3, 906.4], [365.8, 839.4], [349.6, 839.6], [349, 792.9], [334.6, 793.1], [329.8, 797.7], [331.8, 907]];
// faces: 5 Grant St (west), 4 the chamfered corner (lobby), 3 Harrison St (north), 0/2 the alley side (east), 6 south
const street = (f) => f.n[0] < -0.6 || (f.n[0] < -0.3 && f.n[1] < -0.3);

export async function build(G) {
  useTerrain(G);
  return building('ctx-grant-st-station', {
    mats: {
      brick: brick([124, 64, 48], { seed: 81, mortar: '#a0978c' }), base: brick([86, 56, 46], { seed: 83, mortar: '#6f6660' }),
      char: panel('#3a3d40', { n: 2, pw: 1.2, ph: 1.7 }),
    },
    far: { wall: '#7b4535', win: '#2f3a44', frame: '#2f3134', bay: 3.6, storey: 3.4, ww: 1.9, wh: 1.9, sill: 0.7 },
    farP: { wall: '#4a3a34', win: '#2c3740', frame: '#2b2c2e', bay: 4.6, storey: 4.4, ww: 3.8, wh: 3.0, sill: 0.4 },
    masses: [{
      ring: RING, top: 23.4, fh: 3.4, bay: 3.6, mat: 'brick',
      pod: { h: 4.4, mat: 'base', bay: 4.6, pier: 0.5, band: 'precast', bandO: 0.14, store: street, fh: 4.4, frame: 'frame' },
      win: { w: 1.9, h: 1.95, sill: 0.7, frame: 'frame', sillBuf: 'precast' },
      roof: { ph: 1.4, mech: [[350, 870, 5, 4, 2.2, 1.4], [340, 815, 3, 3, 1.8, 1.4]] },
      style: (c) => {
        if (c.L < 3) return { win: false };
        if (c.n > 3 && c.i % 5 === 2) return { mat: 'char', o: 0.35, win: { n: 2, w: 1.1, gap: 0.3 } };
        return {};
      },
    }],
    entrances: [
      { at: [332.2, 795.4], w: 3.2, sign: 'GRANT STREET STATION', signW: 6.2, signOpt: { bg: '#262829', fg: '#efe9dc', font: 'bold 88px Helvetica, Arial, sans-serif' }, canopyMat: 'dark', depth: 1.8, walk: 3 },
      { at: [331.1, 872], w: 2.0, canopyMat: 'dark', depth: 1.2, walk: 2 },
    ],
    site: {
      apron: 2.0, shrubKeep: (x, z, f) => !street(f),
      trees: edgePts(RING, 5, { step: 11, off: 6, t0: 10, t1: 6, sp: 'linden' }).filter(([x, z]) => Math.abs(z - 872) > 5),
      lamps: [[324.5, 830], [324.5, 885]],
    },
    replaces: ['way/970455221'],
  });
}
