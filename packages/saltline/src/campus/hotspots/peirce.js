// Peirce Hall (PRCE; OSM "Pierce Hall"): the 1935 north addition of the 1905 Physics Building, all that stands since CL50
// took the old south part in 1989-90; Psychological Sciences is joined to its north side. alt/dorms-sw helper central-c.
// Footprint: OSM way/309492284, split into the three-storey main block (x -103..-64), the south projection that steps down
// to the CL50 rear wall, and the walled equipment yard in the south-west corner. Heights from USGS 3DEP LiDAR: main block
// flat roof 10.5 with the parapet coping at 11.3, projection 10.5, equipment yard screen 3.3.
// Look (reference/alt/peirce): 01, the west front from the plaza: orange-red running-bond brick on a 0.4 m concrete base,
// nine bays in three groups of three, white six-over-six sashes at grade and under the coping, tall blind (bricked-in)
// laboratory windows on the middle floor with limestone sills (the south group's sills 0.85 m higher), faint soldier
// courses, a plain parapet with a light coping, no cornice; the grey louvre screen of the yard at the right; bike hoops,
// juniper beds, lawn, a post-top lantern and a yellow hydrant on the plaza. 02, the east courtyard between the main block
// and the CL50 east wing: the projection's end wall with three tall windows (fixed light over a tall sash), two smaller
// windows and a bricked-in opening above, a downpipe; the main block's south wall of tall narrow windows between piers.
// The east and north walls have no photo: they reuse the courtyard's pier-and-strip vocabulary (honest gap).

import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/peirce.json';
import { downspout, stack, vent } from './lib/alt-dorms-sw-central-a.js';
import SITE from './lib/alt-dorms-sw-central-a-site-pc.js';
import { doorSet, farBays, sconce } from './lib/alt-dorms-sw-central-b.js';
import {
  blindPanel,
  hoopRow,
  hydrant,
  juniper,
  louvreScreen,
  paneWin,
  piers,
  rect,
  tallWin,
  trunkSolids,
  utilityBox,
  ventPanel,
} from './lib/alt-dorms-sw-central-c.js';
import { siteKit } from './lib/alt-dorms-sw-es.js';
import { fBox, fillPoly, fq, makeFace, makeKit, rBox } from './lib/alt-dorms-sw-kit.js';
import { std } from './lib/common.js';

const ID = 'peirce';
const C = [-84, 73];
const MAIN = [
  [-103.2, 60.8],
  [-88.2, 60.5],
  [-78.6, 60.3],
  [-64.2, 60.1],
  [-63.9, 80.8],
  [-80.0, 80.9],
  [-94.0, 81.1],
  [-103.0, 81.2],
];
const PROJ = [
  [-94.0, 81.1],
  [-80.0, 80.9],
  [-80.0, 85.9],
  [-94.0, 86.05],
];
const YARD = [
  [-103.0, 81.2],
  [-94.0, 81.1],
  [-94.0, 86.05],
  [-102.9, 86.3],
];
const PAD = [
  [-121, 51],
  [-57, 51],
  [-57, 86.3],
  [-121, 86.3],
];
// heights above the pad (m)
const H = {
  BASE: 0.42,
  G0: 0.42,
  G1: 1.92,
  SC1: 2.15,
  SC2: 6.95,
  P0: 3.7,
  P0S: 4.55,
  P1: 6.9,
  P1S: 6.85,
  T0: 8.4,
  T1: 10.0,
  ROOF: 10.5,
  WTOP: 11.22,
  TOP: 11.3,
  PROJ: 10.5,
  YARD: 3.3,
};
// pier-and-strip faces (courtyard, east, north-east): window rows and widths
const SROWS = [
    [0.85, 2.25],
    [3.3, 6.0],
    [7.55, 10.0],
  ],
  SW = 0.85,
  SP = 1.95;

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(1935),
    { B, M, R } = K;
  M.brick.color.setRGB(1.0, 0.63, 0.53); // orange-red, #a04a38 in sun
  M.lime.color.setRGB(0.95, 0.92, 0.85); // light coping / sills #d9d2c2
  M.wfr.color.setRGB(0.97, 0.97, 0.95);
  const baseY = K.base(G, PAD);
  // ground-floor interior generated from the FMS plan (src/campus/roomkit, tools/plans): the ground-floor glass is veiled,
  // the east door opens into the plan's cross corridor; upper floors stay solid with a stair landing on each
  const RK = roomkit(K, LAYOUT, { baseY });
  const SOLDIER = [0.88, 0.84, 0.82];
  const BANDS = [
    [0, H.BASE, B.lime],
    [H.SC1, H.SC1 + 0.15, SOLDIER],
    [H.SC2, H.SC2 + 0.15, SOLDIER],
    [H.WTOP - 0.3, H.WTOP + 0.01, B.lime],
  ];
  const faceOf = (ring, i) => makeFace(ring[i], ring[(i + 1) % ring.length], ring);

  // ---------------------------------------------------------------- west front (photo 01): 3 x 3 bays, s from the north end
  const westFace = (f, cs, { y0 = 0, south = [] } = {}) => {
    const holes = [];
    cs.forEach((c, i) => {
      const hi = south.includes(i),
        wG = 1.1,
        wP = 1.25,
        wT = 1.15;
      if (y0 < H.G1) holes.push([c - wG / 2, H.G0, c + wG / 2, H.G1]);
      holes.push([c - wP / 2, hi ? H.P0S : H.P0, c + wP / 2, hi ? H.P1S : H.P1]);
      holes.push([c - wT / 2, H.T0, c + wT / 2, H.T1]);
    });
    K.wall(B.brick, f, 0, f.L, y0, H.WTOP, holes, { bands: BANDS });
    cs.forEach((c, i) => {
      const hi = south.includes(i);
      if (y0 < H.G1) {
        if (f.vent === i) ventPanel(K, f, c - 0.55, H.G0, c + 0.55, H.G1, { sill: null });
        else paneWin(K, f, c - 0.55, H.G0, c + 0.55, H.G1, { sill: null });
      }
      blindPanel(K, f, c - 0.625, hi ? H.P0S : H.P0, c + 0.625, hi ? H.P1S : H.P1);
      paneWin(K, f, c - 0.575, H.T0, c + 0.575, H.T1, { sillH: 0.07 });
    });
    if (y0 < H.BASE) fBox(B.lime, f, -0.02, f.L + 0.02, -0.02, 0.04, 0, H.BASE, 1 / 2.5); // concrete base course, a touch proud
  };
  const veiled = RK.veil(() => {
    // (closes after the south projection)
    const fW = makeFace(MAIN[0], MAIN[7], MAIN),
      kW = fW.L / 20.5;
    fW.vent = 2; // third bay from the north: white louvre panel
    westFace(
      fW,
      [2.95, 4.56, 6.15, 8.8, 10.33, 11.95, 14.56, 16.15, 17.77].map((s) => s * kW),
      { south: [6, 7, 8] },
    );
    for (const s of [0.25, fW.L - 0.25]) downspout(K, fW, s, H.WTOP - 0.3, 0.1, B.dark);
    // north wall of the west part, over the grass strip to Psychological Sciences: two groups of three
    const fNW = faceOf(MAIN, 0);
    westFace(fNW, [3.0, 4.6, 6.2, 8.9, 10.5, 12.1]);
    // south wall of the west part above the equipment yard
    const fSY = faceOf(MAIN, 6);
    westFace(
      fSY,
      [3.0, 4.6, 6.2].map((s) => (s * fSY.L) / 9.0),
      { y0: H.YARD },
    );
    // parapet strip over the projection roof
    const fSP = faceOf(MAIN, 5);
    K.wall(B.brick, fSP, 0, fSP.L, H.PROJ - 0.08, H.WTOP, [], { bands: BANDS });

    // ---------------------------------------------------------------- pier-and-strip walls (photo 02, right): tall narrow windows
    const stripFace = (f, { door = null, y0 = 0, margin = 1.1 } = {}) => {
      const cs = K.bays(0, f.L, SP, margin, Math.round),
        holes = [];
      cs.forEach((c) => {
        for (const [a, b] of SROWS)
          if (b > y0 + 0.3) {
            if (door != null && Math.abs(c - door) < 0.1 && a < 3) continue;
            holes.push([c - SW / 2, Math.max(a, y0), c + SW / 2, b]);
          }
      });
      if (door != null) holes.push([door - 0.55, 0.02, door + 0.55, 2.35]);
      K.wall(B.brick, f, 0, f.L, y0, H.WTOP, holes, { bands: BANDS });
      piers(
        K,
        f,
        [-SP + cs[0], ...cs, cs[cs.length - 1] + SP],
        0.62,
        Math.max(y0, H.BASE),
        H.WTOP - 0.17,
        { pr: 0.12 },
      );
      cs.forEach((c) => {
        for (const [a, b] of SROWS) {
          if (b <= y0 + 0.3) continue;
          if (door != null && Math.abs(c - door) < 0.1 && a < 3) continue;
          if (b - a > 2) tallWin(K, f, c - SW / 2, a, c + SW / 2, b, { tr: 0.6 });
          else paneWin(K, f, c - SW / 2, a, c + SW / 2, b, { nx: 2, ny: 2, sillH: 0.07 });
        }
      });
      if (door != null) {
        // the leaf, its lite and the transom show only while the interior is hidden; the interior draws the leaf open
        RK.hide(
          () =>
            doorSet(K, f, door - 0.55, door + 0.55, 2.35, {
              n: 1,
              transom: 0.4,
              door: B.dark,
              rev: B.brick,
              lite: 2,
            }),
          ['dark', 'steel', 'glass'],
        );
        RK.door(f, door - 0.55, door + 0.55, { y0: 0.02, y1: 2.35, o: 0.35 });
        fBox(B.conc, f, door - 1.0, door + 1.0, -0.02, 1.3, 0, 0.12, 1 / 3);
        sconce(K, f, door + 0.9, 2.5);
      }
      if (y0 < H.BASE) fBox(B.lime, f, -0.02, f.L + 0.02, -0.02, 0.04, 0, H.BASE, 1 / 2.5);
      return cs;
    };
    const fE = makeFace(MAIN[4], MAIN[3], MAIN); // east wall, s from the south (reads left -> right from the cycleway)
    stripFace(fE, { door: K.bays(0, fE.L, SP, 1.1, Math.round)[7] }); // the bay at the plan's east-west cross corridor
    downspout(K, fE, 0.3, H.WTOP - 0.3, 0.1, B.dark);
    downspout(K, fE, fE.L - 0.3, H.WTOP - 0.3, 0.1, B.dark);
    stripFace(faceOf(MAIN, 2));
    const fC = faceOf(MAIN, 4); // courtyard wall of the main block, running east -> west
    stripFace(fC, { margin: 0.9 });

    // ---------------------------------------------------------------- south projection (photo 02, centre)
    {
      const fPE = makeFace(PROJ[2], PROJ[1], PROJ),
        L = fPE.L; // end wall on the courtyard, s from the south
      const PB = [
        [0, H.BASE, B.lime],
        [H.PROJ - 0.25, H.PROJ + 0.01, B.lime],
      ];
      const tw = 1.0,
        gap = 0.42,
        c0 = L / 2 + 0.2,
        holes = [];
      const tws = [c0 - tw - gap, c0, c0 + tw + gap];
      for (const c of tws) holes.push([c - tw / 2, 3.0, c + tw / 2, 6.05]);
      const up = [
        [c0 - 1.25, 7.7, c0 - 0.35, 9.35],
        [c0 + 0.3, 7.7, c0 + 1.4, 9.35],
      ];
      holes.push(...up);
      K.wall(B.brick, fPE, 0, L, 0, H.PROJ - 0.08, holes, { bands: PB });
      fBox(B.brick, fPE, 0, 0.62, -0.02, 0.1, H.BASE, H.PROJ - 0.08, 1 / 1.02); // corner pier strip
      for (const c of tws) tallWin(K, fPE, c - tw / 2, 3.0, c + tw / 2, 6.05, { tr: 0.55 });
      for (const [a, y0, b, y1] of up) tallWin(K, fPE, a, y0, b, y1, { tr: 0.5, mull: true });
      blindPanel(K, fPE, c0 - 2.55, 7.85, c0 - 1.75, 9.05, { sill: null, dep: 0.04, shade: 0.08 });
      fBox(B.lime, fPE, -0.02, L + 0.02, -0.02, 0.04, 0, H.BASE, 1 / 2.5);
      downspout(K, fPE, L - 0.2, H.PROJ - 0.3, 0.1, B.alum);
      sconce(K, fPE, c0, 6.15);
      // west wall over the equipment yard: two top-floor windows
      const fPW = faceOf(PROJ, 3),
        hw = [];
      for (const c of [fPW.L * 0.3, fPW.L * 0.7]) hw.push([c - 0.575, H.T0, c + 0.575, H.T1]);
      K.wall(B.brick, fPW, 0, fPW.L, H.YARD, H.PROJ - 0.08, hw, { bands: PB });
      for (const w of hw) paneWin(K, fPW, w[0], w[1], w[2], w[3], { sillH: 0.07 });
      K.roof(PROJ, H.PROJ - 0.7, { ph: 0.62, pw: 0.3, cope: B.lime, wallBuf: B.brick });
      K.rtu(-87.0, 83.4, 2.4, 1.7, 1.1, H.PROJ - 0.7);
    }
    return { fW, fNW, fSY, fSP, fE, fC };
  });
  const { fW, fNW, fSY, fSP, fE, fC } = veiled;

  // ---------------------------------------------------------------- roof: parapet, membrane, vent stacks, units
  K.roof(MAIN, H.ROOF, { ph: H.WTOP - H.ROOF, pw: 0.3, cope: B.lime, wallBuf: B.brick });
  for (const [x, z] of [
    [-96.3, 62.6],
    [-95.8, 67.2],
    [-96.5, 71.8],
  ])
    stack(K, x, z, 0.45, 0.45, H.ROOF, H.ROOF + 1.5);
  K.rtu(-72.0, 69.5, 3.0, 2.0, 1.3, H.ROOF);
  K.rtu(-84.5, 74.5, 2.2, 1.6, 1.0, H.ROOF);
  for (const [x, z] of [
    [-90, 64],
    [-78, 66],
    [-70, 76],
    [-99, 77],
  ])
    vent(K, x, z, H.ROOF);
  rBox(B.metal, -67.6, 63.6, 1.2, 0.9, 0, H.ROOF, H.ROOF + 1.6, 0.5); // stair / roof-hatch housing
  rBox(B.dark, -67.6, 63.6, 1.3, 1.0, 0, H.ROOF + 1.6, H.ROOF + 1.7, 1);

  // ---------------------------------------------------------------- equipment yard: louvre screen, condensers, areaway rail
  {
    const f = makeFace(YARD[0], YARD[3], YARD);
    louvreScreen(K, f, 0, f.L, 0.15, H.YARD, { post: 1.7 });
    fBox(B.conc, f, 0, f.L, -0.25, 0.05, 0, 0.15, 1 / 3);
    fillPoly(B.conc, YARD, 0.05, 0.33);
    K.rtu(-99.8, 83.8, 2.0, 1.6, 1.4, 0.05);
    K.rtu(-96.6, 83.8, 2.0, 1.6, 1.4, 0.05);
    // black rail of the stair down to the basement areaway in front of the screen
    const p = (z) => [-104.4, z];
    for (const z of [81.8, 83.4, 85.0]) {
      const [x] = p(z);
      rBox(B.black, x, z, 0.025, 0.025, 0, 0, 1.05, 1);
    }
    rBox(B.black, -104.4, 83.4, 0.03, 1.6, 0, 1.0, 1.06, 1);
    rBox(B.black, -104.4, 83.4, 0.02, 1.6, 0, 0.55, 0.58, 1);
  }
  utilityBox(K, -74.0, 58.2, 1.7, 1.0, 2.6);

  // ---------------------------------------------------------------- far LOD
  const BR = '#9c4a3a',
    LB = '#d6cfbf';
  const fbW = {
    wall: BR,
    win: '#3b444c',
    frame: '#ecebe6',
    bay: fW.L / 9,
    H: H.TOP,
    ww: 1.15,
    rows: [
      [H.G0, H.G1],
      [H.P0, H.P1, 1.25],
      [H.T0, H.T1],
    ],
    bands: [
      [0, H.BASE, LB],
      [H.WTOP - 0.17, H.TOP, LB],
    ],
  };
  // blind panels read as brick from afar: draw them in a darker brick colour instead of glass
  const fbW2 = {
    ...fbW,
    rows: [
      [H.G0, H.G1],
      [H.T0, H.T1],
    ],
    bands: [...fbW.bands, [H.P0, H.P1, '#8a4234']],
  };
  farBays(K, 'pcw', fbW2, fW, 0, fW.L, fW.L / 2);
  farBays(K, 'pcw', fbW2, fNW, 0, fNW.L, fNW.L / 2);
  farBays(K, 'pcw', fbW2, fSY, 0, fSY.L, fSY.L / 2, 0.02, H.YARD);
  const fbS = {
    wall: BR,
    win: '#3b444c',
    frame: '#ecebe6',
    bay: SP,
    H: H.TOP,
    ww: SW,
    rows: SROWS,
    bands: [
      [0, H.BASE, LB],
      [H.WTOP - 0.17, H.TOP, LB],
    ],
  };
  for (const f of [fE, faceOf(MAIN, 2), fC]) farBays(K, 'pcs', fbS, f, 0, f.L, f.L / 2);
  const flat = K.farMat('pcflat', std({ color: 0x9c4a3a, roughness: 0.9 }));
  fq(flat, fSP, 0, H.PROJ, fSP.L, H.TOP, 0.02);
  for (const i of [1, 3]) {
    const f = faceOf(PROJ, i);
    fq(flat, f, 0, i === 3 ? H.YARD : 0, f.L, H.PROJ, 0.02);
  }
  const fgrey = K.farMat('pcgrey', std({ color: 0x9a9d9c, roughness: 0.6 }));
  fq(
    fgrey,
    makeFace(YARD[0], YARD[3], YARD),
    0,
    0,
    makeFace(YARD[0], YARD[3], YARD).L,
    H.YARD,
    0.02,
  );
  K.farRoof(MAIN, H.TOP);
  K.farRoof(PROJ, H.PROJ);
  fillPoly(fgrey, YARD, H.YARD, 0.3);

  // ---------------------------------------------------------------- site: west plaza (photo 01), courtyard, east lawn
  const S = siteKit(K, { PAD, SITE, rings: [MAIN, PROJ, YARD] });
  S.walks();
  // the plaza walk widens to the building line; bike parking north of it (three rows of hoops) and a row along its south edge
  K.walk(
    [
      [-119.5, 69.65],
      [-106.1, 69.75],
    ],
    3.0,
    B.conc,
    0.075,
  );
  K.pave(rect(-117.6, 63.9, -108.4, 68.2), B.conc, 0.06);
  for (const x of [-116.4, -114.0, -111.6, -109.4])
    hoopRow(K, [x, 64.6], [x, 67.6], 0, { sp: 1.0, bikes: 0.3 });
  K.pave(rect(-118.0, 71.15, -107.2, 72.4), B.conc, 0.06);
  hoopRow(K, [-117.3, 71.8], [-107.8, 71.8], 0, { sp: 0.95, bikes: 0.45 });
  // juniper beds at the walk corners and along the base of the west front
  const bed = (ring, n) => {
    fillPoly(B.mulch, ring, 0.05, 0.3);
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1]);
    for (let i = 0; i < n; i++)
      juniper(
        K,
        Math.min(...xs) + 0.7 + R() * (Math.max(...xs) - Math.min(...xs) - 1.4),
        Math.min(...zs) + 0.7 + R() * (Math.max(...zs) - Math.min(...zs) - 1.4),
        0.7 + R() * 0.4,
      );
  };
  bed(rect(-120.8, 63.6, -117.9, 68.2), 4);
  bed(rect(-120.8, 72.6, -110.5, 75.0), 7);
  bed(rect(-108.0, 63.6, -107.0, 68.2), 2);
  fillPoly(B.mulch, rect(-104.6, 61.3, -103.15, 80.7), 0.05, 0.3);
  for (let z = 62.2; z < 80.3; z += 1.5 + R() * 0.6) juniper(K, -103.9, z, 0.55 + R() * 0.2);
  // courtyard (photo 02): walk along the CL50 wing, shrub bed with a big oakleaf hydrangea against Peirce
  K.pave(rect(-80.0, 84.1, -63.6, 85.7), B.conc, 0.06);
  fillPoly(B.mulch, rect(-80.0, 80.95, -63.6, 84.1), 0.05, 0.3);
  for (const [x, z, r] of [
    [-66.5, 82.6, 1.3],
    [-69.5, 82.4, 1.1],
    [-73.5, 82.6, 1.0],
    [-77.5, 82.5, 0.9],
  ])
    juniper(K, x, z, r);
  K.pave(rect(-63.6, 82.9, -59.6, 85.0), B.conc, 0.06); // link from the courtyard walk to the cycleway
  // east lawn strip and north lawn strip of the east part (no OSM grass there)
  K.lawnPoly([
    [-63.85, 60.1],
    [-59.65, 60.1],
    [-59.65, 82.9],
    [-63.6, 82.9],
  ]);
  K.lawnPoly(rect(-78.6, 57.7, -59.65, 60.1));
  for (let z = 61.2; z < 80; z += 1.4 + R() * 0.5) juniper(K, -63.1, z, 0.5 + R() * 0.2);
  hydrant(K, -120.3, 71.0);
  const lamps = S.lamps([
    [-120.2, 76.0],
    [-108.0, 61.5],
  ]);
  const TL = [
    [-119.4, 66.0, 'pear', 0.42],
    [-107.0, 78.6, 'maple', 0.45],
    [-112.0, 76.2, 'pear', 0.4],
    [-105.5, 66.8, 'pear', 0.3],
  ];
  const keepT = SITE.trees.filter(([x, z]) => S.inPad(x, z) && !S.inBldg(x, z, 3));
  const trees = K.trees([...keepT, ...TL]);
  S.lawns();

  const solids = [
    { poly: YARD, top: H.YARD + 0.1 }, // MAIN and PROJ: the room-kit's skin, floor and upper-storey colliders
    { poly: rect(-75.7, 57.2, -72.3, 59.2), top: 2.66 },
    ...trunkSolids([...keepT, ...TL]),
  ];
  const view = { x: -118, z: 70.2, yaw: -Math.PI / 2 };
  return RK.finish(
    K.finish({
      id: ID,
      G,
      baseY,
      pad: PAD,
      C,
      FAR: 280,
      trees,
      solids,
      clear: [PAD],
      view,
      replaces: ['way/309492284'],
      extra: { lamps: lamps.length },
    }),
    { covers: [MAIN, PROJ] },
  );
}
