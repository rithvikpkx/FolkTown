// Psychological Sciences Building (PSYC), 1983, joined to the north side of Peirce Hall. OSM way/117147173 (collider replaced).
// Photos in reference/alt/psych-sci (sources.txt) and reference/alt/peirce (01 shows it beside Peirce's west face); heights from
// the 2017 3DEP LiDAR (tools/alt-dorms-sw/lidar-dsm.py grid): the main block is four storeys (13 m) of beige precast panels with
// deep-set ribbon windows between vertical fins over a brick ground storey; a plain 17 m upper block (mechanical, set back) sits
// on its middle; two brick stair towers (NE corner 16 m, south 17 m); a one-storey brick west wing (4.5 m); and a 12.5 m link
// south to Peirce. The link stops at z 60.2, short of Peirce's north wall (peirce.js is not touched). Kit: lib/ctx-apt-kit.js.
import { building, brick, panel, flat, edgePts } from './lib/ctx-apt-kit.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/world-psych-sci.json';

const WEST = [[-88.2, 15.5], [-110.8, 15.8], [-110.8, 19.8], [-110.6, 35.3], [-114.4, 35.3], [-114.3, 40.1], [-109.1, 40], [-107.4, 40],
  [-107.4, 43.1], [-94.2, 43], [-90.5, 42.9], [-88.3, 42.9]];
const MAIN = [[-88.2, 15.5], [-88.2, 14.6], [-87.3, 14.6], [-87.4, 11.7], [-43.7, 11.1], [-43.6, 14.3], [-43.6, 18.9], [-40.2, 18.9],
  [-39.9, 38.7], [-75.6, 39.2], [-79.2, 39.3], [-88.3, 39.3]];
const UPPER = [[-86.5, 17], [-48, 17], [-48, 35.5], [-86.5, 35.5]];
const TOWER_S = [[-88.3, 39.3], [-79.2, 39.3], [-79.1, 42.9], [-88.3, 42.9]];
const TOWER_NE = [[-43.6, 14.3], [-36.6, 14.2], [-36.6, 18.8], [-40.2, 18.9], [-43.6, 18.9]];
const LINK = [[-79.1, 42.9], [-79, 50.5], [-76, 50.5], [-75.9, 56.5], [-78.6, 56.6], [-78.6, 60.2], [-88.1, 60.2], [-88.2, 56.6], [-91, 56.6],
  [-91.1, 50.7], [-88.2, 50.6], [-88.3, 42.9]];

const POD = 3.4, FH = 3.1;
const pc = { fh: FH, bay: 1.7, mat: 'pc', // precast storeys: deep-set windows between fins, tall spandrels (photo 04)
  pod: { h: POD, mat: 'brick', bay: 3.4, pier: 0.6, store: false, band: 'pcb', bandO: 0.06, frame: 'frame', tint: [0.18, 0.22, 0.26] },
  win: { w: 1.2, h: 1.35, sill: 1.15, dep: 0.42, frame: 'frame', cols: 1, rows: [], blinds: 0.45, tint: [0.16, 0.2, 0.24] },
  roof: { ph: 0.7 }, cap: 'pcb' };
const towerStyle = (c) => (c.L > 3.5 && c.i === Math.floor(c.n / 2) ? { wins: [{ y0: 7.4, y1: 8.6, w: 1.0, cols: 1 }] } : { win: false });

export async function build() {
  const r = await building('world-psych-sci', {
    mats: {
      brick: brick([156, 76, 57], { seed: 23, mortar: '#a69d92' }),
      pc: panel('#cbc3b0', { joint: '#a9a191', n: 2, pw: 1.7, ph: 1.55, rough: 0.9, metal: 0 }),
      pcb: flat('#c4bca9', { rough: 0.9 }),
      membrane: flat('#b9b8b2', { rough: 0.95 }),
    },
    far: { wall: '#c4bca9', win: '#2a323a', frame: '#a39b8a', bay: 1.7, storey: FH, ww: 1.2, wh: 1.35, sill: 1.15 },
    farP: { wall: '#94503c', win: '#2c3740', frame: '#2b2c2e', bay: 3.4, storey: POD, ww: 1.4, wh: 2.0, sill: 0.9 },
    masses: [
      { ring: MAIN, top: 13.2, ...pc, style: (c) => (c.L < 2 ? { win: false } : {}) },
      { ring: UPPER, top: 17.0, fh: 4, mat: 'pc', roof: { ph: 0.6, mech: [[-80.5, 33, 3, 5, 3]], mechMat: 'pcb' }, cap: 'pcb', style: () => ({ win: false }) },
      { ring: TOWER_S, top: 17.0, fh: FH, mat: 'brick', roof: { ph: 0.6 }, cap: 'pcb', style: towerStyle },
      { ring: TOWER_NE, top: 16.0, fh: FH, mat: 'brick', roof: { ph: 0.6 }, cap: 'pcb', style: towerStyle },
      { ring: LINK, top: 12.5, ...pc, roof: { ph: 0.7 }, style: (c) => (c.L < 2 ? { win: false } : {}) },
      { ring: WEST, top: 4.6, fh: 4.0, bay: 3.4, mat: 'brick', roof: { ph: 0.6 }, cap: 'pcb',
        win: { w: 1.4, h: 1.9, sill: 0.9, frame: 'frame', cols: 1, rows: [], tint: [0.18, 0.22, 0.26] },
        style: (c) => (c.L < 3 || c.i % 3 === 2 ? { win: false } : {}) },
    ],
    entrances: [
      { at: [-40.1, 14.25], mass: 3, w: 2.0, h: 2.6, canopy: false, walk: 2 },
      { at: [-65, 11.4], mass: 0, w: 3.0, canopyMat: 'pcb', depth: 1.4, walk: 3 },
      { at: [-110.75, 27], mass: 5, w: 2.4, h: 2.7, canopy: false, walk: 3 },
      { at: [-39.95, 30], mass: 0, w: 2.2, canopy: false, walk: 2 },
    ],
    site: {
      apron: 1.8,
      trees: [...edgePts(MAIN, 3, { step: 14, off: 8, t0: 8, t1: 8, sp: 'maple' })],
      lamps: [],
    },
    view: { label: 'Psychological Sciences Building', category: 'Academic' },
    replaces: ['way/117147173'],
  });
  // ground floor from the FMS plan (room kit, auto mode): three grade doors open (the NE stair tower is not on the plan; its door stays shut)
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(r, { auto: true, stoops: false });
}
