// Lambertus Hall (LMBS), the north half of the Engineering & Polytechnic Gateway (Ennead Architects with BSA LifeStructures,
// opened 2023). OSM way/1383852532 (collider replaced). Photos and aerial in reference/alt/lambertus (sources.txt).
// A long five-storey brick bar running north from Dudley Hall: dark red Glen-Gery blend brick, big four-light grid windows in
// every bay with narrow brick piers, a glazed ground storey, a two-storey window over the first floor and single-storey ones
// above (photo 010); the east face steps back twice (the three brick volumes of the massing render) and the joints are glass.
// The south 5 m of the OSM ring belongs to Dudley's main bar (dn-cover-gateway draws it), so the ring stops at z -1.5.
// Height: topY 23.4 (hsrc fix; the 2017 LiDAR predates the building). Kit: lib/ctx-apt-kit.js.
import { building, brick, panel, flat, edgePts } from './lib/ctx-apt-kit.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/world-lambertus.json';

const RING = [[194.2, -68.5], [192.4, -68.6], [192.1, -1.5], [217.6, -1.5], [217.5, -21.2], [214.8, -21.2], [214.8, -25.2], [218.1, -25.5],
  [217.8, -45.2], [215.2, -45.2], [215.2, -49.5], [217.3, -49.5], [217.1, -68.8], [205.0, -68.7], [204.9, -70.7], [194.3, -70.7]];
// faces: 1 west (the lawn walk), 2 south (party wall with Dudley), 3..14 east (service court with Knoy), 15 north
const POD = 5.0, FH = 4.3;
const GRID = (w) => [ // per bay: a two-storey window over the first floor, then one per storey (photo 010)
  { y0: POD + 0.7, y1: POD + 2 * FH - 0.8, w, cols: 4, rows: [0.52] },
  { y0: POD + 2 * FH + 0.8, y1: POD + 3 * FH - 0.6, w, cols: 4 },
  { y0: POD + 3 * FH + 0.8, y1: POD + 4 * FH - 0.6, w, cols: 4 },
];

export async function build() {
  const r = await building('world-lambertus', {
    mats: {
      brick: brick([118, 56, 43], { seed: 41, mortar: '#8d857b' }),
      silver: panel('#b9bcbd', { n: 2, pw: 1.2, ph: 0.6, rough: 0.45, metal: 0.4 }),
      membrane: flat('#4a4a48', { rough: 0.95 }),
    },
    far: { wall: '#76382b', win: '#27303a', frame: '#2a2c2e', bay: 4.4, storey: FH, ww: 3.3, wh: 2.9, sill: 0.8 },
    farP: { wall: '#3a3d40', win: '#2c3740', frame: '#2b2c2e', bay: 4.4, storey: POD, ww: 3.6, wh: 3.8, sill: 0.3 },
    masses: [{
      ring: RING, top: 23.4, fh: FH, bay: 4.4, mat: 'brick',
      pod: { h: POD, mat: 'brick', bay: 4.4, pier: 0.55, head: 0.7, band: false, tint: [0.2, 0.25, 0.29], store: (f) => f.L > 2.5 && !(f.n[1] > 0.9 && f.a[1] > -3) },
      win: { w: 3.3, h: 2.9, sill: 0.8, frame: 'frame' },
      roof: { ph: 1.1, mech: [[205, -8, 10, 7, 3.6], [203, -60, 6, 4, 2.4]], mechMat: 'silver' },
      style: (c) => {
        if (c.f.n[1] > 0.9 && c.mid[1] > -3) return { win: false }; // the Dudley party wall
        if (c.L < 2.5) return { win: false };
        if (c.L < 5) return { curtain: { bay: 1.1, mull: 'frame', tint: [0.2, 0.26, 0.3] } }; // the recessed glass joints
        return { wins: GRID(Math.min(3.3, c.s1 - c.s0 - 1.1)) };
      },
    }],
    entrances: [
      { at: [192.15, -12], w: 3.2, canopy: false, walk: 4 },
      { at: [199.6, -70.7], w: 3.2, canopyMat: 'silver', depth: 1.6, walk: 3 },
      { at: [217.55, -12], w: 2.4, canopy: false, walk: 1 },
    ],
    signs: [{ text: 'LAMBERTUS HALL', at: [192.1, -5], y0: 2.6, w: 4.4, h: 0.5, o: 0.05, opt: { bg: null, fg: '#d6d0c4', font: 'bold 120px Helvetica, Arial, sans-serif' } }],
    site: {
      apron: 2.0, shrubKeep: (x) => x < 205,
      trees: [...edgePts(RING, 1, { step: 13, off: 7, t0: 10, t1: 12, sp: 'maple' })],
      lamps: [[186, -20], [186, -45], [199, -77]],
    },
    view: { label: 'Lambertus Hall', category: 'Academic' },
    replaces: ['way/1383852532'],
  });
  // ground floor from the FMS plan (room kit, auto mode): the west, north and east grade doors open
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(r, { auto: true, stoops: false });
}
