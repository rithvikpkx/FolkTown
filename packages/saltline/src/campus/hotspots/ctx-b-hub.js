// hub West Lafayette, 308 W State St (Core Spaces): 2020-21, a red- and buff-brick student tower over a three-storey podium.
// OSM way/843163261 (collider replaced; footprint simplified to drop jogs under 3 m). No usable photograph was found (huboncampus.com,
// the architect's page and Openverse all failed), so the exterior follows Core Spaces' hub house style seen in their other towers:
//  - a 12 m charcoal-brick podium of storefronts and garage screens; 8 residential floors above round a courtyard amenity deck;
//  - red brick with buff-brick returns on alternate faces, proud dark-grey panel bays every fifth bay, punched windows;
//  - open steel trellis frames on the corners of the roof; lobby with the lower-case "hub" sign on State St.
// LiDAR predates the tower: heights from the storey count. Kit: lib/ctx-apt-kit.js.
import { building, useTerrain, brick, panel, edgePts } from './lib/ctx-apt-kit.js';

const RING = [[662.5, 501.5], [656.5, 502.6], [636.4, 554.9], [647.6, 560.7], [663.3, 571], [661.1, 575.5], [678.1, 589.4], [683.2, 587.3], [708.3, 529], [690.5, 527.3], [673, 519.6], [677.8, 508]];

// courtyard ring (hand-fitted ~11 m inside the outer faces; the north notch keeps the court south of it)
const COURT = [[659.4, 525.7], [688, 538.3], [692.6, 538.5], [676.9, 574.2], [668.5, 567.2], [667.5, 560.8], [650.2, 549.6]];

export async function build(G) {
  useTerrain(G);
  return building('ctx-hub', {
    mats: {
      red: brick([140, 62, 46], { seed: 13, mortar: '#a49a8e' }), buff: panel('#c9b590', { n: 4, pw: 1.2, ph: 0.6, joint: '#b3a07c' }),
      char: brick([66, 64, 63], { seed: 19, mortar: '#57534f' }), dkg: panel('#3d4044', { n: 2, pw: 1.2, ph: 1.5 }),
    },
    far: { wall: '#7e3a2c', win: '#313c46', frame: '#d8d0c0', bay: 3.4, storey: 3.05, ww: 1.5, wh: 1.7, sill: 0.8 },
    farP: { wall: '#43413f', win: '#2c3740', frame: '#2b2c2e', bay: 5, storey: 4, ww: 4.0, wh: 2.8, sill: 0.3 },
    masses: [{
      ring: RING, top: 37.6, fh: 3.05, bay: 3.4, mat: 'red', courtyard: COURT,
      pod: { h: 12, fh: 4, store: false, mat: 'char', bay: 5, pier: 0.45, band: 'dark', bandO: 0.15 },
      win: { w: 1.5, h: 1.7, sill: 0.8, frame: 'dark', sillBuf: 'precast' },
      roof: { ph: 1.2, frames: [[704.5, 531, 5, 3], [664, 505, 5, 3]], mech: [[690, 560, 6, 4, 2.5, -1.165], [650, 535, 6, 4, 2.5, 1.94]] },
      style: (c) => {
        if (c.L < 3) return { win: false };
        if (c.i % 5 === 2 && c.n >= 5) return { mat: 'dkg', o: c.inner ? 0 : 0.3, win: { n: 2, w: 1.1, gap: 0.3, sillBuf: null } };
        return c.inner ? { mat: 'buff' } : c.fi % 2 ? { mat: 'buff' } : {};
      },
    }],
    entrances: [{ at: [670.6, 503.7], w: 3.6, sign: 'hub', signW: 4.5, signOpt: { bg: null, fg: '#f4f1ea', font: 'bold 200px Helvetica, Arial, sans-serif' }, canopyMat: 'dark', depth: 2.4 }],
    site: {
      apron: 2.5,
      trees: [...edgePts(RING, 11, { step: 9, off: 6, t0: 5, t1: 3, sp: 'linden' }), ...edgePts(RING, 9, { step: 9, off: 5, t0: 4, t1: 4, sp: 'linden' })], // no trees on the Salisbury St face (edge 7): the street runs right along it
      lamps: [[676, 497], [697, 518]],
    },
    replaces: ['way/843163261'],
  });
}
