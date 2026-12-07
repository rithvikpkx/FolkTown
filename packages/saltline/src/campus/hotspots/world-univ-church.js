// University Church (University Church at Purdue, 1930s Georgian revival), North St at N Grant St. OSM way/300547969
// (collider replaced). Photo and aerial in reference/alt/univ-church (sources.txt; Commons, Bohao Zhao, CC BY 3.0, taken
// from the south-east on North St). A red-brick nave under a dark slate gable, limestone base and cornice, three tall
// round-arched windows down each side; a limestone Ionic-ish portico of four columns on a stepped podium, entablature and
// a pediment with an oculus, three white doors under transoms and three upper windows behind it; a square brick bell tower
// at the north-east corner with a grid of louvred openings, a limestone belfry stage with urns, a green copper octagon and
// spire, ball and cross; a low stone-arched cross wing and a one-storey brick wing to the east under slate hip roofs.
// Heights: OSM/LiDAR 15 m (the nave ridge). Kit: lib/ctx-apt-kit.js (masses, far LOD, solids = the mass rings) plus
// lib/world-extras.js (portico, belfry, spire). The portico floor, steps and columns are solids matching the drawn boxes.
import { building, brick, flat, shingles } from './lib/ctx-apt-kit.js';
import { withExtras } from './lib/world-extras.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/world-univ-church.json';

const NAVE = [[327, 109.4], [344, 109.4], [344, 146.2], [327, 146.2]];
const APSE = [[329.4, 106.8], [341, 106.7], [341, 109.4], [329.4, 109.4]];
const TOWER = [[344, 106.4], [349.6, 106.4], [349.6, 112], [344, 112]];
// the cross wing's west end stops 0.45 m inside the nave's east wall so its 0.5 m eave ends in the wall, not in the nave
// interior (the footprint ring in tools/plans/buildings keeps the surveyed 343.8)
const CROSS = [[344.45, 112.4], [363, 112.3], [363.1, 125.3], [344.45, 125.3]];
const EAST = [[363.1, 118.2], [377.7, 118.2], [377.8, 144.4], [363.8, 144.5]];
const TOP = 10, TT = 16.5; // nave eave, tower shaft top
const PX0 = 329.6, PX1 = 341.9, PZ0 = 146.2, PZ1 = 150.2, CX = (PX0 + PX1) / 2; // portico floor
const COLS = [330.6, 334.2, 337.8, 341.4], CZ = 149.4, CR = 0.5;
const STEPS = [0, 1, 2, 3].map((i) => ({ x0: 328.5, x1: 343, z0: PZ1, z1: PZ1 + 0.6 * (i + 1), top: 0.8 - 0.2 * i }));
const ARCHED = { y0: 2.6, y1: 8.4, w: 1.5, arch: true, cols: 2, rows: [0.33, 0.66] };
const sq = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export async function build() {
  const M = {
    brick: brick([150, 60, 46], { seed: 31, mortar: '#8f857c' }),
    stone: flat('#d8cfb6', { rough: 0.85 }),
    slate: shingles([70, 71, 75], { seed: 11 }),
    frame: flat('#ece8de', { rough: 0.6 }),
    copper: flat('#5f9a86', { rough: 0.6, metal: 0.3 }),
    dark: flat('#1d2024', { rough: 0.9 }),
  };
  const side = (c) => Math.abs(c.f.n[0]) > 0.9, front = (c) => c.f.n[1] > 0.9;
  const arched = { ...ARCHED, sillBuf: 'stone', blinds: 0, tint: [0.32, 0.34, 0.36] };
  const h = building('world-univ-church', {
    mats: M,
    far: { wall: '#86392b', win: '#2a2f35', frame: '#d9d0bb', bay: 4.2, storey: 5, ww: 1.4, wh: 4.2, sill: 2.6 },
    masses: [
      { // the nave: blank brick front half, three tall arched windows each side toward the tower (photo), doors in the portico
        ring: NAVE, top: TOP, fh: 5, bay: 4.2, mat: 'brick', win: false,
        roof: { pitch: 5, gable: true, mat: 'slate', over: 0.35, ph: 0.3 },
        bands: [[0, 0.9, 0.08, 'stone'], [9.2, TOP, 0.18, 'stone']],
        style: (c) => {
          if (side(c)) { const z = c.mid[1]; return z > 126 && z < 137.5 || (c.f.n[0] < 0 && z > 113 && z < 137.5) ? { wins: [arched] } : { win: false }; }
          if (front(c)) return { wins: [
            { y0: 1.0, y1: 3.5, w: 1.5, cols: 2, blinds: 0, tint: [0.86, 0.86, 0.84], lintel: 'stone', dep: 0.1 }, // white doors
            { y0: 3.6, y1: 4.3, w: 1.5, cols: 3, blinds: 0, tint: [0.18, 0.2, 0.24] }, // transom
            { y0: 5.6, y1: 7.3, w: 1.4, cols: 3, rows: [0.5], blinds: 0.2, sillBuf: 'stone' },
          ] };
          return { win: false };
        },
      },
      { ring: APSE, top: 7, fh: 3.5, bay: 4, mat: 'brick', win: false, roof: { ph: 0.4 }, cap: 'stone', bands: [[0, 0.9, 0.06, 'stone']] },
      { // the bell tower: plain brick shaft, a tall grid of louvred openings near the top of each face
        ring: TOWER, top: TT, fh: 5, bay: 5.6, mat: 'brick', win: false, roof: { ph: 0.2 },
        bands: [[0, 0.9, 0.08, 'stone'], [TT - 0.5, TT, 0.2, 'stone']],
        style: () => ({ wins: [{ y0: 9.4, y1: 15.4, w: 2.2, cols: 4, rows: [0.17, 0.33, 0.5, 0.67, 0.83], blinds: 0, tint: [0.12, 0.13, 0.15], sillBuf: 'stone' }] }),
      },
      { // the low cross wing: a stone arcade (dark open arches) facing North St, slate hip roof
        ring: CROSS, top: 4.2, fh: 4.2, bay: 3.2, mat: 'stone', win: false, roof: { pitch: 2.6, mat: 'slate', over: 0.5 },
        style: (c) => (c.f.n[1] > 0.9 ? { wins: [{ y0: 0.2, y1: 3.4, w: 2.0, arch: true, cols: 1, rows: [], blinds: 0, tint: [0.1, 0.09, 0.08], dep: 0.6 }] } : { win: { w: 1.2, h: 1.6, sill: 1.2, frame: 'frame' } }),
      },
      { // the one-storey east wing (classrooms, bookstore): brick, slate hip roof
        ring: EAST, top: 5, fh: 5, bay: 3.4, mat: 'brick', win: { w: 1.3, h: 1.9, sill: 1.1, frame: 'frame', cols: 2 },
        roof: { pitch: 3, mat: 'slate', over: 0.5 }, bands: [[0, 0.8, 0.06, 'stone'], [4.6, 5, 0.1, 'stone']],
      },
    ],
    site: {
      apron: 1.5,
      trees: [[322.5, 156, 'maple'], [322, 128, 'maple']],
    },
    view: { x: 354, z: 161, label: 'University Church', category: 'Landmarks' },
    replaces: ['way/300547969'],
  });

  // solids that match the drawn portico (y relative to the module base): floor slab, four steps, four columns
  const solids = [
    { poly: sq(PX0, PZ0, PX1, PZ1), topY: 1.0 },
    ...STEPS.map((s) => ({ poly: sq(s.x0, s.z1 - 0.6, s.x1, s.z1), topY: s.top })),
    ...COLS.map((x) => ({ poly: sq(x - CR, CZ - CR, x + CR, CZ + CR), topY: 9 })),
  ];
  const r = await withExtras(h, 'world-univ-church', M, (K) => {
    const { B } = K;
    // portico: floor slab and the steps wrapping its front
    K.box(B.stone, PX0, 0, PZ0, PX1, 1.0, PZ1);
    for (const s of STEPS) K.box(B.stone, s.x0, 0, s.z0, s.x1, s.top, s.z1);
    // columns: plinth, slightly tapering shaft, capital
    for (const x of COLS) {
      K.box(B.stone, x - 0.62, 1.0, CZ - 0.62, x + 0.62, 1.4, CZ + 0.62);
      K.cyl(B.stone, x, CZ, CR, 1.4, 8.5, 14, CR * 0.84);
      K.cyl(B.stone, x, CZ, CR * 0.84, 8.5, 8.7, 14, CR * 1.05);
      K.box(B.stone, x - 0.6, 8.7, CZ - 0.6, x + 0.6, 9.0, CZ + 0.6);
    }
    // entablature (architrave, frieze, cornice) on the columns, back into the nave front
    K.box(B.stone, PX0, 9.0, PZ0 - 0.2, PX1, 10.0, PZ1 - 0.2);
    K.box(B.stone, PX0 - 0.3, 10.0, PZ0 - 0.2, PX1 + 0.3, 10.25, PZ1 + 0.1);
    // pediment: limestone tympanum, slate slopes, raking cornice, oculus
    const y0 = 10.25, yA = 13.3, ZT = PZ1 - 0.2, ZR = PZ1 + 0.25;
    B.stone.tri([PX0, y0, ZT], [PX1, y0, ZT], [CX, yA, ZT], [0, 0], [1, 0], [0.5, 0.3]);
    const ex0 = PX0 - 0.35, ex1 = PX1 + 0.35, ye = y0 - 0.08, yr = yA + 0.22;
    B.slate.q([ex0, ye, PZ0], [ex0, ye, ZR], [CX, yr, ZR], [CX, yr, PZ0], 0.5, 0.5);
    B.slate.q([CX, yr, PZ0], [CX, yr, ZR], [ex1, ye, ZR], [ex1, ye, PZ0], 0.5, 0.5);
    for (const [xa, xb] of [[ex0, CX], [CX, ex1]]) { // raking cornice: a stone fascia under each slope's front edge
      const ya = xa === CX ? yr : ye, yb = xb === CX ? yr : ye;
      B.stone.q([xa, ya - 0.3, ZR], [xb, yb - 0.3, ZR], [xb, yb, ZR], [xa, ya, ZR], 1, 1);
    }
    const oc = 12; for (let i = 0; i < oc; i++) { // dark round grille in the tympanum, a stone ring round it
      const a0 = (i / oc) * Math.PI * 2, a1 = ((i + 1) / oc) * Math.PI * 2, oy = 11.6;
      const p = (r, a, z) => [CX + Math.cos(a) * r, oy + Math.sin(a) * r, z];
      B.dark.tri([CX, oy, ZT + 0.03], p(0.42, a0, ZT + 0.03), p(0.42, a1, ZT + 0.03), [0, 0], [1, 0], [1, 1]);
      B.stone.q(p(0.42, a0, ZT + 0.06), p(0.58, a0, ZT + 0.06), p(0.58, a1, ZT + 0.06), p(0.42, a1, ZT + 0.06), 1, 1);
    }
    // nave gable front: a stone coping along the two rakes above the portico roof
    const ridge = TOP + 5;
    B.stone.q([326.8, TOP, 146.45], [CX, ridge + 0.1, 146.45], [CX, ridge + 0.4, 146.45], [326.8, TOP + 0.3, 146.45], 1, 1);
    B.stone.q([CX, ridge + 0.1, 146.45], [344.2, TOP, 146.45], [344.2, TOP + 0.3, 146.45], [CX, ridge + 0.4, 146.45], 1, 1);

    // tower top: limestone belfry stage with urns at the corners, copper octagon, spire, ball and cross
    const tx = 346.8, tz = 109.2, bh = 2.3;
    K.box(B.stone, tx - bh, TT, tz - bh, tx + bh, TT + 3.1, tz + bh);
    K.box(B.stone, tx - bh - 0.2, TT + 3.1, tz - bh - 0.2, tx + bh + 0.2, TT + 3.4, tz + bh + 0.2);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const ux = tx + sx * 2.55, uz = tz + sz * 2.55;
      K.cyl(B.stone, ux, uz, 0.12, TT, TT + 0.25, 8, 0.2); K.cyl(B.stone, ux, uz, 0.2, TT + 0.25, TT + 0.6, 8, 0.14); K.cyl(B.stone, ux, uz, 0.14, TT + 0.6, TT + 0.8, 8, 0.03);
    }
    const yd = TT + 3.4;
    K.cyl(B.copper, tx, tz, 1.9, yd, yd + 2.7, 8);
    K.cyl(B.copper, tx, tz, 2.05, yd + 2.7, yd + 2.95, 8, 1.75);
    K.cyl(B.copper, tx, tz, 1.7, yd + 2.95, yd + 11.6, 8, 0.08);
    K.cyl(B.copper, tx, tz, 0.08, yd + 11.6, yd + 11.75, 6, 0.18); K.cyl(B.copper, tx, tz, 0.18, yd + 11.75, yd + 11.95, 6, 0.05);
    K.box(B.dark, tx - 0.04, yd + 11.95, tz - 0.04, tx + 0.04, yd + 13.6, tz + 0.04);
    K.box(B.dark, tx - 0.45, yd + 12.9, tz - 0.04, tx + 0.45, yd + 12.98, tz + 0.04);
  }, { solids });
  // room-kit ground floor from the FMS plan (auto mode): the middle-bay (bay 2) portico door opens onto the nave floor (y 1.0)
  // the nave's arched windows (the style above: 9 bays down each side) go on the interior's hall walls too
  const nb = Math.round((NAVE[2][1] - NAVE[0][1]) / 4.2), bw = (NAVE[2][1] - NAVE[0][1]) / nb, hallWins = [];
  for (let i = 0; i < nb; i++) {
    const z = NAVE[0][1] + (i + 0.5) * bw;
    if (z > 126 && z < 137.5) hallWins.push({ c: [NAVE[1][0], z], ...ARCHED });
    if (z > 113 && z < 137.5) hallWins.push({ c: [NAVE[0][0], z], ...ARCHED });
  }
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(r, { auto: true, stoops: false, hallWins });
}
