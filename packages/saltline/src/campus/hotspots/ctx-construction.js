// Construction site on the old Chauncey Hill Mall lot (between the Pierce St blocks and S Chauncey Ave, south of W State St):
// a new apartment block going up on the mall's L-shaped footprint (OSM way/344865995: building=apartments, construction=building;
// the alley beside it is closed 12 Jun 2025 to 15 Apr 2027).
// No current photograph was found (the aerial still shows the one-storey mall), so it is shown mid-build, kept simple: a concrete
// parking podium, timber-framed floors above sheathed in white house wrap with the window openings cut and some windows in, a
// dark green screened construction fence round the lot, a dirt and gravel yard, a site sign. Height is a guess (podium 4.4 m +
// 4 x 3.3 m framed floors); the LiDAR (6.1 m) is the old mall. Kit: lib/ctx-apt-kit.js (extra hook for the fence and yard).
import { DoubleSide } from 'three';
import { building, useTerrain, panel, flat, signMat } from './lib/ctx-apt-kit.js';
import { std } from './lib/common.js';

const RING = [[487, 385.8], [474.1, 490.6], [504.1, 502.7], [559.2, 524.4], [568.1, 499.1], [509.5, 472.7], [520.8, 400.1]];
// fence: 3-4 m outside the walls, taking in the court in the crook of the L (laydown yard)
const FENCE = [[484.4, 382.2], [470.8, 492.8], [503, 506.3], [561, 528.4], [571.9, 497.6], [548, 468], [532, 440], [524.6, 398.5]];
const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

export async function build(G) {
  useTerrain(G);
  return building('ctx-construction', {
    mats: {
      wrap: panel('#e3e6e8', { n: 1, pw: 2.74, ph: 1.37, joint: '#c3cad0', rough: 0.75, metal: 0 }),
      conc: panel('#b9b6ae', { n: 2, pw: 3, ph: 2.2, joint: '#a19e96', rough: 0.95, metal: 0 }),
      dirt: { m: std({ color: 0x8a7458, roughness: 1, ...POFF }), su: 1, sv: 1 },
      gravel: { m: std({ color: 0x9a968e, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), su: 1, sv: 1 },
      screen: { m: std({ color: 0x24342b, roughness: 0.95, side: DoubleSide }), su: 1, sv: 1 },
      csign: { m: signMat('CONSTRUCTION AREA  -  HARD HAT REQUIRED', { w: 1024, h: 128, bg: '#f2f0e8', fg: '#1d1f22', font: 'bold 60px Helvetica, Arial, sans-serif' }), su: 1, sv: 1 },
      tyvek: flat('#e9ecee', { rough: 0.8 }),
    },
    far: { wall: '#dfe2e4', win: '#3a3f44', frame: '#c9ced2', bay: 3.0, storey: 3.3, ww: 1.4, wh: 1.6, sill: 0.8, speckle: false },
    farP: { wall: '#b4b1a9', win: '#2a2c2e', frame: '#8f8c85', bay: 6, storey: 4.4, ww: 4.6, wh: 2.4, sill: 0.9, speckle: false },
    masses: [{
      ring: RING, top: 18.0, fh: 3.3, bay: 3.0, mat: 'wrap',
      pod: { h: 4.4, mat: 'conc', bay: 6, pier: 0.6, band: 'precast', bandO: 0.1, store: false, fh: 4.4, frame: 'dark' },
      win: { w: 1.4, h: 1.6, sill: 0.8, frame: 'white' },
      roof: { ph: 0.8 },
      // about half the windows are in (glazed); the rest are open, dark rough openings
      style: (c) => (c.L < 3 ? { win: false } : (c.i * 7 + c.fi * 3) % 5 < 2 ? { win: { frame: 'dark', tint: [0.05, 0.05, 0.05], blinds: 0 } } : {}),
    }],
    entrances: [],
    site: { apron: 0, shrubs: false },
    extra: (K, { B }) => {
      K.fillPoly(B.dirt, FENCE, 0.05, 0.25);
      K.fillPoly(B.gravel, [[530, 448], [546, 470], [534, 476], [520, 462]], 0.07, 0.25); // laydown pad in the crook of the L
      // screened fence: 1.9 m fabric between posts every 3 m, top rail; a gate gap on Chauncey
      for (let i = 0; i < FENCE.length; i++) {
        const a = FENCE[i], b = FENCE[(i + 1) % FENCE.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const gate = i === 4 ? [L / 2 - 4, L / 2 + 4] : null;
        const runs = gate ? [[0, gate[0]], [gate[1], L]] : [[0, L]];
        for (const [s0, s1] of runs) {
          const p = (s) => [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L], A = p(s0), C = p(s1);
          B.screen.q([A[0], 0.1, A[1]], [C[0], 0.1, C[1]], [C[0], 2.0, C[1]], [A[0], 2.0, A[1]], 1, 1);
          K.wallQ(B.steel, A, C, 2.05, 2.12, 1, 1);
          for (let s = s0; s <= s1 + 1e-6; s += Math.max(1, (s1 - s0) / Math.max(1, Math.round((s1 - s0) / 3)))) { const q = p(s); K.cyl(B.steel, q[0], q[1], 0.03, 0, 2.15, 5); }
        }
      }
      // site sign on the Chauncey fence by the gate
      const a = FENCE[4], b = FENCE[5], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [d[1], -d[0]];
      const at = (s, o) => [a[0] + d[0] * s + n[0] * o, a[1] + d[1] * s + n[1] * o], s0 = L / 2 + 5, s1 = s0 + 6, o = 0.05;
      const P0 = at(s0, o), P1 = at(s1, o), Q0 = at(s0, -o), Q1 = at(s1, -o);
      B.csign.q([P0[0], 0.9, P0[1]], [P1[0], 0.9, P1[1]], [P1[0], 1.65, P1[1]], [P0[0], 1.65, P0[1]], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      B.csign.q([Q1[0], 0.9, Q1[1]], [Q0[0], 0.9, Q0[1]], [Q0[0], 1.65, Q0[1]], [Q1[0], 1.65, Q1[1]], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      // stacked lumber and a site office trailer in the laydown yard
      K.obox(B.wood, 532, 460, 0.95, 3, 0.7, 0, 1.0); K.obox(B.wood, 536, 466, 0.95, 3, 0.7, 0, 0.8);
      K.obox(B.tyvek, 552, 488, 0.42, 6, 1.3, 0.4, 3.0); K.obox(B.dark, 552, 488, 0.42, 6.1, 1.4, 3.0, 3.15);
    },
    pad: [FENCE], // the dirt yard is one flat fill: level the whole fenced lot to the base
    replaces: ['way/344865995'],
  });
}
