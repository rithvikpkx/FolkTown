// Birck Nanotechnology Center (BRK), 2005 (HDR): Discovery Park's nanotech lab. Silver aluminium rainscreen with strong panel joints and
// rounded pilasters, ribbon windows, two-storey office wings either side of a curved two-storey glass entrance hall with a tall rusted
// weathering-steel panel in the middle, three-storey lab blocks behind with glazed stair towers at each end, the blank 18 m cleanroom box
// with rooftop air handlers, shafts, a fenced plant yard with two lattice exhaust stacks on the east, docks and a white gas silo on the
// south, and the glass skybridge east to Bindley (OSM way/941664819). Purdue GIS buildingidlong 125. OSM way/159752221.
// build() -> contract object. Helpers: lib/alt-dorms-w-disco.js. Reference in reference/alt/birck/ (sources.txt):
//  - cm-BRK-Wiki2 (front from the north): curved curtain wall, rust panel tower, two glass vestibules under flat silver canopies, low
//    shrubs in a mulch bed, curved walks, pole lamps.  cb125-4: rust panel close up, curtain grid, east vestibule, the sign wall.
//  - cb125-0/1 (north-east): glazed east stair tower, lattice stacks, wings with rounded pilasters and ribbon windows, tall blank blocks.
//  - cb125-3 (north-west at dusk), cb125-2 (glass prow at the wing notch), cb125-5 (front at night), fl-11262571094 (south, silo).
// Measured from the OSM ring, the 0.15 m ortho and USGS 3DEP LiDAR (data/raw/alt-dorms-w/lidar-disco.npz): wings 11 m, entrance hall 13 m,
// lab blocks 16-17.5 m, stair towers 19 m, cleanroom 18 m, shafts 19.5-20.5 m, south strip 7 m, stacks ~22 m. Bays, joints and window
// sizes from the photos (1.5 x 0.75 m panels, 4.2 m ribbon groups at 6.5 m).
// Interior (ojas/birck): the entrance atrium behind the curved glass hall and the lounge spine running back from it to the
// curved back wall (laid out from the floor plans) live in lib/birck-interior.js (lazy meshes, eager colliders; layout in
// reference/hifi-v2/interiors/birck/layout-spec.md). Edits here are the hook: the hall glass is drawn here (piece C is 'none'
// in skin) with the two inner door openings cut (BIRCK_DOORS), clear glass while the atrium shows; the vestibules' outer doors
// stand open, a dark void fills each inner opening while the interior is hidden; the hall prism C is no longer a solid and the
// lab-block solids TM / NOTCH / CO are carved round the spine (TMW*, TME*, NOTCH*, CO*: the interior's thin walls / roofs
// replace them there); the terrain sinks under the floors (int.noGrass / int.sink).
import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three';
import { kit } from './lib/g5-farwest-kit.js';
import { birckInterior, BIRCK_DOORS } from './lib/birck-interior.js';
import { Buf, std } from './lib/common.js';
import { clearArchGlassMaterial, nightPaneGlass } from './lib/glass.js';
import { tube } from './lib/g7-extras-kit.js';
import { agwMats } from './lib/alt-dorms-w-ag-west.js';
import { NOTREES, discoMats, skin, glassWall, poleLamp, fence, latticeStack, signWall, letterMat, walkIn, replantD } from './lib/alt-dorms-w-disco.js';

// curved entrance hall: arc centre (-894.2, 512.3), R 47.4 m, from (-911.7, 468.2) to (-876.7, 468.3) (OSM)
const AC = [-894.2, 512.3], AR = 47.4, A0 = Math.atan2(468.2 - 512.3, -911.7 + 894.2), A1 = Math.atan2(468.3 - 512.3, -876.7 + 894.2);
const ARC = Array.from({ length: 25 }, (_, i) => { const a = A0 + ((A1 - A0) * i) / 24; return [AC[0] + Math.cos(a) * AR, AC[1] + Math.sin(a) * AR]; });
const arcZ = (x) => AC[1] - Math.sqrt(AR * AR - (x - AC[0]) ** 2);
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

const C = [...ARC, [-877.5, 482], [-911, 482]];
const W1 = [[-946.9, 472.2], [-916.7, 468.5], [-916.1, 471.6], [-911, 471.2], [-911, 482], [-946.4, 482]];
const E1 = [[-877.5, 471], [-872.2, 471.6], [-871.8, 468.5], [-841.3, 472.3], [-842.5, 482], [-877.5, 482]];
const TW = rect(-945.4, 481, -928, 505), TE = rect(-862, 481, -843, 505);
const TM = [[-928, 481], [-862, 481], [-862, 505], [-886, 505], [-886, 497], [-904, 497], [-904, 505], [-928, 505]];
const NOTCH = rect(-904, 497, -886, 505);
const GTW = rect(-949.2, 485, -945.4, 504.6), GTE = rect(-843, 485.3, -839.5, 504.9);
const SHW = [[-943, 503], [-934, 503], [-934, 509], [-942.4, 509]], SHE = rect(-856, 503, -847, 508.5);
const CO = rect(-942, 505, -843, 512.5);
// collision pieces of TM, NOTCH and CO carved round the interior's spine (BIRCK_F.SPINE: walls spW / spE, back arc to z 507.4)
const TMW1 = [[-928, 481], [-901.41, 481], [-899.73, 497], [-928, 497]], TMW2 = rect(-928, 497, -904, 505), NOTCHW = [[-904, 497], [-899.73, 497], [-898.89, 505], [-904, 505]];
const TME1 = [[-886.78, 481], [-862, 481], [-862, 497], [-888.61, 497]], TME2 = rect(-886, 497, -862, 505), NOTCHE = [[-888.61, 497], [-886, 497], [-886, 505], [-889.52, 505]];
const COW = [[-942, 505], [-898.89, 505], [-898.64, 507.4], [-898.64, 512.5], [-942, 512.5]], COM = rect(-898.64, 507.4, -889.79, 512.5), COE = [[-889.52, 505], [-843, 505], [-843, 512.5], [-889.79, 512.5], [-889.79, 507.4]];
const CR = rect(-934, 512, -859, 547);
const WB = rect(-942.4, 527.5, -931, 537.5), WBX = rect(-945.7, 530.9, -942.4, 536.6), WL = rect(-942.3, 537.5, -933.4, 547);
const ST1 = rect(-933.4, 545, -919, 553), ST2 = rect(-868, 545, -856, 553);
const SS = rect(-933.4, 547, -848.4, 558.8);
const DC = [[-928.3, 558.8], [-907.2, 558.8], [-907.2, 564.1], [-917.9, 562.8], [-928.3, 561.5]];
const EL = [[-859, 512], [-843.3, 512.5], [-843.3, 536.2], [-848.3, 536.2], [-848.4, 547], [-859, 547]];
const RB = rect(-898.6, 463.1, -889.7, 466); // rust panel tower
const VW = [-905.5, -901.6], VE = [-886.6, -883.3]; // entrance vestibules (x), z 463.5 .. arc
const WV = rect(-951.7, 492.8, -949.2, 497.4), EV = rect(-839.5, 493, -836.8, 497.7); // side door vestibules
const BRIDGE = rect(-843.3, 509.8, -806, 513.9);

const CLEAR = [[-966, 463.6], [-947.8, 461.2], [-905, 456.2], [-878.9, 452.8], [-834.2, 447.4], [-826, 446.3], [-826, 566], [-950, 566], [-950, 548], [-966, 548]];

export async function build() {
  const K = kit('birck', {
    ...agwMats(), ...discoMats(),
    signT: letterMat([['MICHAEL AND KATHERINE', 'bold 64px Helvetica, Arial, sans-serif', 0.27], ['BIRCK NANOTECHNOLOGY CENTER', 'bold 82px Helvetica, Arial, sans-serif', 0.68]], { w: 1400, h: 256, color: '#ece6d6' }),
    membrane: std({ color: 0xb4b5b2, roughness: 0.95 }),
    mulch: std({ color: 0x3e2c20, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  }, { FAR: 250 });
  const { B, F } = K;
  const LOW = [[1.0, 3.2], [6.0, 8.2]];
  const isNotch = (f, a, b) => { const m = f.P(f.L / 2, 0, 0); return m[0] > a && m[0] < b && m[2] < 472; };
  const louvreTop = (top) => (f, c0) => (f.L > 3 && c0 < top - 4 ? [{ s0: 1.0, y0: top - 3.2, s1: f.L - 1.0, y1: top - 1.0, t: 'louvre' }] : []);
  const pieces = [
    { ring: C, top: 13, kind: 'none' }, // the hall glass: drawn below with the inner door openings cut (interior hook)
    { ring: W1, top: 11, kind: 'panel', rows: LOW, pil: true, glassFace: (f) => isNotch(f, -917.5, -910.5), band: 0.6 },
    { ring: E1, top: 11, kind: 'panel', rows: LOW, pil: true, glassFace: (f) => isNotch(f, -878, -871), band: 0.6 },
    { ring: TW, top: 17.5, kind: 'panel', rows: [...LOW, [12.2, 13.8, 2]], pil: true },
    { ring: TE, top: 17.5, kind: 'panel', rows: [...LOW, [12.2, 13.8, 2]], pil: true },
    { ring: TM, top: 16, kind: 'panel', rows: [[12.2, 13.8, 2]] },
    { ring: NOTCH, top: 11.5, kind: 'blank', roof: 'sky' },
    { ring: GTW, top: 19, kind: 'glass', grow: 0.85, gbay: 1.3, band: 0.7, tint: [0.25, 0.3, 0.32], blinds: 0 },
    { ring: GTE, top: 19, kind: 'glass', grow: 0.85, gbay: 1.3, band: 0.7, tint: [0.25, 0.3, 0.32], blinds: 0 },
    { ring: SHW, top: 20.5, kind: 'blank', ops: louvreTop(20.5) },
    { ring: SHE, top: 19.5, kind: 'blank', ops: louvreTop(19.5) },
    { ring: CO, top: 12.5, kind: 'panel', rows: LOW },
    { ring: CR, top: 18, kind: 'blank', ops: (f, c0) => (f.n[0] > 0.9 && c0 < 8 ? [{ s0: 3, y0: 12.5, s1: 7, y1: 15, t: 'louvre' }] : []) },
    { ring: WB, top: 18, kind: 'panel', rows: [[1.0, 3.2]], ops: (f) => (f.n[0] < -0.9 ? [{ s0: 0.6, y0: 9.0, s1: f.L - 0.6, y1: 16.8, t: 'curtain', row: 1.3, bay: 1.5 }] : []) },
    { ring: WBX, top: 6, kind: 'panel', rows: [], ops: (f) => (f.n[0] < -0.9 ? [{ s0: f.L / 2 - 0.9, y0: 0, s1: f.L / 2 + 0.9, y1: 2.6, t: 'door', canopy: 1.2 }] : []) },
    { ring: WL, top: 6, kind: 'panel', rows: [[1.0, 3.2]] },
    { ring: ST1, top: 16, kind: 'blank' }, { ring: ST2, top: 16, kind: 'blank' },
    { ring: SS, top: 7, kind: 'blank', ops: (f) => (f.n[1] > 0.9 ? [{ s0: 3.0, y0: 0, s1: 4.1, y1: 2.3, t: 'steel', canopy: true }, { s0: 44, y0: 0, s1: 45.1, y1: 2.3, t: 'steel', canopy: true }, { s0: 50, y0: 0, s1: 54, y1: 4.2, t: 'dock' }, { s0: 60, y0: 3.4, s1: 64, y1: 5.6, t: 'louvre' }, { s0: 72, y0: 0, s1: 73.1, y1: 2.3, t: 'steel' }] : f.n[0] < -0.9 ? [{ s0: f.L / 2 - 0.55, y0: 0, s1: f.L / 2 + 0.55, y1: 2.3, t: 'steel' }] : []) },
    { ring: DC, top: 5, kind: 'blank', ops: (f) => (f.n[1] > 0.5 && f.L > 8 ? [{ s0: 1.4, y0: 0, s1: 4.4, y1: 3.6, t: 'dock' }, { s0: f.L - 4.4, y0: 0, s1: f.L - 1.4, y1: 3.6, t: 'dock' }] : []) },
    { ring: EL, top: 6.5, kind: 'panel', rows: [[1.2, 3.4]], ops: (f) => (f.n[0] > 0.9 && f.L > 20 ? [{ s0: 2.0, y0: 0, s1: 3.1, y1: 2.3, t: 'steel', canopy: true }] : []) },
    { ring: RB, top: 12.6, kind: 'rust', cop: 'cap', noRoof: false },
  ];
  const { coverAt } = skin(K, pieces);
  const int = birckInterior();
  // hall glass: the kit's reflective pane glass from outside (own material instance so the mesh can be found after finish());
  // while the atrium is shown it becomes clear architectural glass, so from inside the campus and daylight show through
  // (the kit's glass is double-sided and opaque: from inside it read as a teal patchwork, verifier #38)
  const hallMat = nightPaneGlass(std({ vertexColors: true, roughness: 0.12, metalness: 0.65, envMapIntensity: 1.0 }), 'birck-hall');
  const hallClear = clearArchGlassMaterial({ tint: 0xb4c8cc, minAlpha: 0.08, maxAlpha: 0.75, name: 'birck_hall_clear_glass' });
  const hallBuf = new Buf(hallMat, true); { const t = hallBuf.tri.bind(hallBuf); hallBuf.tri = (a, b, c, ua, ub, uc, col) => t(a, b, c, ua, ub, uc, col ?? [1, 1, 1]); }
  B.hallGlass = hallBuf; // (on the kit's buffer table: finish() meshes it with the rest)

  // ---------------------------------------------------------------- the curved glass hall (skin's 'glass' piece, plus the two inner
  // door openings 0..3 m at BIRCK_DOORS; the glass panes face out, so from inside the campus shows through the mullion grid)
  {
    const top = 13, band = 0.8, gy = top - band, DH = 3.0, gw = { bay: 1.55, row: 1.1, tint: [0.22, 0.29, 0.3], blinds: 0.12 };
    const g0 = B.glass; B.glass = hallBuf; // the hall panes go in their own buffer (swapped to clear glass while the atrium shows)
    for (const f of K.ringFaces(C, 0.2)) {
      const c0 = Math.min(coverAt(f, f.L * 0.1, C), coverAt(f, f.L / 2, C), coverAt(f, f.L * 0.9, C)); if (c0 >= top - 0.05) continue;
      const yb = c0 > 0 ? Math.max(-0.3, c0 - 0.1) : -0.3;
      const cut = BIRCK_DOORS.map((d) => [f.at(d.xa, arcZ(d.xa)), f.at(d.xb, arcZ(d.xb))].sort((a, b) => a - b)).map(([a, b]) => [Math.max(0, a), Math.min(f.L, b)]).find(([a, b]) => b - a > 0.05 && Math.abs(f.P((a + b) / 2, 0, 0)[2] - arcZ(f.P((a + b) / 2, 0, 0)[0])) < 0.3);
      if (!cut) glassWall(K, f, 0, yb, f.L, gy, gw);
      else {
        const [a, b] = cut;
        if (a > 0.05) glassWall(K, f, 0, yb, a, gy, { ...gw, bay: a });
        if (b < f.L - 0.05) glassWall(K, f, b, yb, f.L, gy, { ...gw, bay: f.L - b });
        glassWall(K, f, a, DH, b, gy, { ...gw, bay: b - a });
        K.blk(B.mull, f, a, DH - 0.12, b, DH + 0.04, -0.06, 0.08); // door head
        for (const s of [a, b]) K.blk(B.mull, f, s - 0.05, -0.3, s + 0.05, DH, -0.06, 0.08); // jambs
      }
      K.wall(B.silver, f, 0, gy, f.L, top, [], 1 / 3, 1 / 3);
      K.quad(F.farG, f, 0, -0.3, f.L, top, 0, 1 / 1.5, 1 / 1.2);
    }
    B.glass = g0;
    K.flatRoof(C, top - 0.7, { ph: 0.7, t: 0.25, cop: 'cap', roof: 'membrane' });
  }
  // a dark void in each inner opening while the atrium is hidden (out.update)
  const voids = [];
  for (const d of BIRCK_DOORS) {
    const za = arcZ(d.xa) + 0.3, zb = arcZ(d.xb) + 0.3, g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([d.xa, 0, za, d.xb, 0, zb, d.xb, 3.0, zb, d.xa, 0, za, d.xb, 3.0, zb, d.xa, 3.0, za], 3)); g.computeVertexNormals();
    const m = new Mesh(g, std({ color: 0x1b2228, roughness: 0.2, metalness: 0.4, side: 2 })); m.name = 'birck-entrance-void'; K.extraNear.add(m); voids.push(m);
  }

  // ---------------------------------------------------------------- entrance vestibules: glass boxes with paired doors under flat canopies
  const vest = (x0, x1, zf = 463.5, h = 3.7) => {
    const zb = arcZ((x0 + x1) / 2) + 0.4, ring = rect(x0, zf, x1, zb);
    for (const f of K.ringFaces(ring, 0.2)) {
      if (f.n[1] > 0.9) continue; // back face is inside the hall
      const vo = { dep: 0, bay: 1.1, rows: [2.5], mbuf: B.mull, mw: 0.09, md: 0.12, tint: [0.36, 0.38, 0.37], blinds: 0 };
      if (f.n[1] < -0.9) { // front: the paired doors stand open (swung out 90 degrees on their outer hinges; colliders in the interior)
        const c = f.L / 2;
        K.curtain(f, 0, 0, c - 0.95, h, { ...vo, xs: [0, c - 0.95] }); K.curtain(f, c + 0.95, 0, f.L, h, { ...vo, xs: [c + 0.95, f.L] });
        K.curtain(f, c - 0.95, 2.5, c + 0.95, h, { ...vo, xs: [c - 0.95, c, c + 0.95], rows: [] });
        K.blk(B.mull, f, c - 1.0, 2.38, c + 1.0, 2.62, -0.02, 0.1);
        for (const sd of [-1, 1]) {
          const x = (x0 + x1) / 2 + sd * 0.96, a = [x, zf - 0.04], b = [x, zf - 0.93];
          for (const n of [[-1, 0], [1, 0]]) { const lf = K.face(a, b, n); K.curtain(lf, 0, 0.02, lf.L, 2.45, { ...vo, xs: [0, lf.L], rows: [], md: 0.03, mw: 0.1 }); K.blk(B.steel, lf, lf.L - 0.17, 0.95, lf.L - 0.13, 1.95, 0.03, 0.08); }
        }
      } else K.curtain(f, 0, 0, f.L, h, vo);
      K.quad(F.farG, f, 0, 0, f.L, h, 0, 1 / 1.5, 1 / 1.2);
    }
    K.box(B.cap, x0 - 0.15, h, zf - 1.5, x1 + 0.15, h + 0.3, zb); // flat canopy, projecting 1.5 m (cm-BRK-Wiki2)
    K.fillPoly(B.floorL, ring, 0.03, 0.5);
    K.box(F.farB, x0, h, zf - 1.5, x1, h + 0.3, zb);
  };
  // the vestibule panes go in the hall's glass buffer too, so they turn clear with it while the atrium shows (verifier #65:
  // they read as opaque green from inside)
  { const g0 = B.glass; B.glass = hallBuf; vest(...VW); vest(...VE); B.glass = g0; }
  // side door vestibules on the stair towers (west and east doors)
  for (const [ring, dir] of [[WV, -1], [EV, 1]]) {
    for (const f of K.ringFaces(ring, 0.2)) {
      if (f.n[0] * dir < -0.9) continue;
      K.curtain(f, 0, 0, f.L, 3.6, { dep: 0, xs: f.n[0] * dir > 0.9 ? [0, f.L / 2 - 0.9, f.L / 2 + 0.9, f.L] : undefined, bay: 1.2, rows: [2.5], mbuf: B.mull, mw: 0.09, md: 0.12, tint: [0.34, 0.36, 0.36], blinds: 0 });
      K.quad(F.farG, f, 0, 0, f.L, 3.6, 0, 1 / 1.5, 1 / 1.2);
    }
    K.flatRoof(ring, 3.6, { ph: 0.4, t: 0.2, cop: 'cap' });
  }

  // ---------------------------------------------------------------- glazed stair towers: landings and a stair flight seen through the glass
  for (const [x0, x1, z0, z1] of [[-949.2, -945.4, 485, 504.6], [-843, -839.5, 485.3, 504.9]]) {
    for (let y = 4.7; y < 18; y += 4.7) { K.box(B.cap, x0 + 0.2, y - 0.25, z0 + 0.2, x1 - 0.2, y, z0 + 3.4); K.box(B.cap, x0 + 0.2, y + 2.1, z1 - 3.4, x1 - 0.2, y + 2.35, z1 - 0.2); }
    for (let y = 0; y < 17; y += 4.7) { const xm = (x0 + x1) / 2; tube(B.cap, [xm, y + 0.1, z0 + 3.4], [xm, y + 2.3, z1 - 3.4], 0.35, 4); tube(B.cap, [xm, y + 2.4, z1 - 3.4], [xm, y + 4.6, z0 + 3.4], 0.35, 4); }
  }

  // ---------------------------------------------------------------- rust panel tower: copper-coloured tiles on all faces, uplights at the foot
  for (const x of [-896.5, -891.8]) K.box(B.lampglass, x - 0.18, 0, 462.5, x + 0.18, 0.2, 462.9);

  // ---------------------------------------------------------------- skybridge to Bindley (OSM way/941664819, level 1 to 11.3 m)
  {
    const [x0, z0] = BRIDGE[0], [x1, , z1] = [BRIDGE[2][0], 0, BRIDGE[2][1]];
    K.box(B.silver, x0, 4.5, z0, x1, 5.4, z1, 1 / 3); K.box(B.silver, x0, 10.4, z0, x1, 11.3, z1, 1 / 3);
    K.fillPoly(B.membrane, rect(x0, z0 + 0.25, x1, z1 - 0.25), 11.32, 0.5);
    for (const f of [K.face([x0, z0], [x1, z0], [0, -1]), K.face([x0, z1], [x1, z1], [0, 1])]) glassWall(K, f, 0, 5.4, f.L, 10.4, { bay: 1.55, row: 1.25, tint: [0.24, 0.3, 0.32], blinds: 0.05 });
    K.prism(F.farG, BRIDGE, 4.5, 11.3, 1 / 1.5, 1 / 1.2, { bottom: true });
  }

  // ---------------------------------------------------------------- rooftop plant: air handlers on the cleanroom, the white box, fans
  const unit = (x0, z0, x1, z1, y1, y0) => { K.box(B.unit, x0, y0, z0, x1, y1 - 0.12, z1); K.box(B.cap, x0 - 0.05, y1 - 0.12, z0 - 0.05, x1 + 0.05, y1, z1 + 0.05); K.box(F.farB, x0, y0, z0, x1, y1, z1); };
  for (const [x, w] of [[-920, 7], [-900, 7], [-880, 7]]) unit(x - w / 2, 519.5, x + w / 2, 525, 20.6, 17.3);
  K.box(B.duct, -905, 17.3, 535, -892, 20.2, 540); K.box(F.farB, -905, 17.3, 535, -892, 20.2, 540);
  for (const [x, z] of [[-925, 532], [-913, 532], [-875, 532], [-868, 540]]) { K.cyl(B.unit, x, z, 0.9, 17.3, 18.6, 10); K.cyl(B.iron, x, z, 0.75, 18.6, 18.7, 10); }
  unit(-940, 516, -935, 520, 14.0, 11.8); // on the corridor
  for (const [x0, z0, x1, z1, y0, y1] of [[-925, 541, -915, 544, 17.3, 19.0], [-870, 515, -862, 518, 17.3, 19.2]]) unit(x0, z0, x1, z1, y1, y0);

  // ---------------------------------------------------------------- yards: west plant yard (gravel, white ducts), east yard with the stacks
  K.fillPoly(B.gravel, rect(-945.3, 515.1, -934, 526.2), 0.04, 0.4);
  fence(K, [[-945.3, 512.6], [-945.3, 518.6]]); fence(K, [[-945.3, 521.2], [-945.3, 526.2]]);
  for (const z of [517.5, 523]) { tube(B.duct, [-934, 7.5, z], [-941.5, 7.5, z], 0.55, 10); tube(B.duct, [-941.5, 7.5, z], [-941.5, 1.8, z], 0.55, 10); K.box(B.unit, -943.6, 0, z - 1.4, -939.4, 1.9, z + 1.4); }
  K.box(F.farB, -943.6, 0, 516, -939.4, 7.8, 524.5);
  K.fillPoly(B.gravel, [[-843.3, 513.4], [-836, 513.4], [-836, 548], [-848.4, 548], [-848.4, 536.2], [-843.3, 536.2]], 0.04, 0.4);
  fence(K, [[-843.3, 513.4], [-836, 513.4], [-836, 548], [-848.4, 548]]);
  latticeStack(K, -842.2, 516.6, { w: 1.4, h: 20.5, hf: 22.6, flues: [[-0.25, 0, 0.3], [0.25, 0, 0.3]] });
  latticeStack(K, -839.2, 516.6, { w: 1.4, h: 19.5, hf: 21.8, flues: [[0, -0.25, 0.3], [0, 0.25, 0.3]] });
  K.box(F.farB, -843, 0, 515.9, -838.5, 22, 517.3);
  for (const [x0, z0, x1, z1, y] of [[-842.6, 521, -837.2, 528, 3.6], [-842.6, 530, -838, 534.5, 2.6], [-847.6, 538.5, -838.5, 546.5, 3.0]]) unit(x0, z0, x1, z1, y, 0);
  tube(B.duct, [-843.3, 5.5, 524.5], [-840, 5.5, 524.5], 0.45, 8); tube(B.duct, [-840, 5.5, 524.5], [-840, 3.6, 524.5], 0.45, 8);
  // white gas silo with a domed top (fl-11262571094)
  K.cyl(B.duct, -941, 555, 1.7, 0, 11.2, 14); K.cyl(B.duct, -941, 555, 1.7, 11.2, 12.0, 14, 1.25); K.cyl(B.duct, -941, 555, 1.25, 12.0, 12.4, 14, 0.3);
  for (const a of [0.4, 2.5, 4.6]) K.box(B.steel, -941 + Math.cos(a) * 1.6 - 0.08, 0, 555 + Math.sin(a) * 1.6 - 0.08, -941 + Math.cos(a) * 1.6 + 0.08, 1.2, 555 + Math.sin(a) * 1.6 + 0.08);
  K.cyl(F.farB, -941, 555, 1.7, 0, 12.2, 6);
  fence(K, [[-944, 551.5], [-938, 551.5], [-938, 558.5], [-944, 558.5], [-944, 551.5]], 2.0);

  // ---------------------------------------------------------------- site: front walks, door walks, side walks, service drives and the dock apron
  const front = [[-827.6, 444.7], [-827.8, 446.1], [-828.3, 447.2], [-833.8, 452.7], [-840.5, 457.7], [-847.3, 461.5], [-852.3, 463.3], [-858.8, 464.9], [-865.0, 465.6], [-869.9, 465.7], [-875.4, 465.0], [-879.4, 464.0], [-884.5, 462.2], [-889.3, 460.0], [-891.7, 458.1], [-893.6, 455.5], [-894.4, 453.2], [-894.8, 451.7], [-894.9, 450.4], [-894.6, 448.3]];
  const paths = [front,
    [[-905.0, 454.4], [-905.3, 457.5], [-905.1, 460.0], [-903.9, 463.5]],
    [[-882.4, 455.2], [-882.1, 455.8], [-881.4, 455.9], [-880.9, 455.5], [-880.6, 454.7], [-880.8, 453.9], [-881.4, 453.3], [-882.3, 453.1], [-883.5, 453.4], [-884.4, 454.2], [-885.1, 455.6], [-885.3, 457.4], [-885.1, 459.1], [-884.5, 462.2], [-884.6, 463.6]],
    [[-882.2, 451.4], [-882.3, 453.1]],
    [[-847.3, 461.5], [-839.8, 463.1], [-833.4, 465.4]],
    [[-833.8, 452.7], [-834.2, 458.6], [-834.0, 461.9], [-833.4, 465.4], [-830.7, 469.1], [-828.7, 471.0], [-827.5, 472.6], [-825.9, 476.4], [-824.0, 481.2]],
    [[-836.8, 496.6], [-832.9, 496.1], [-830.1, 494.6], [-827.1, 492.0], [-824.4, 487.4]],
    [[-946.7, 456.8], [-947.8, 459.4], [-949.1, 461.8], [-952.6, 464.4], [-955.7, 467.4], [-958.0, 470.8], [-960.2, 475.5], [-962.2, 477.5]],
    [[-957.4, 523.1], [-960.4, 495.2], [-962.2, 477.5], [-963.8, 461.8], [-964.1, 459.1]],
    [[-957.4, 523.1], [-955.1, 542.3], [-954.5, 560.8], [-953.2, 561.9], [-945.3, 562.5]],
    [[-960.4, 495.2], [-951.7, 494.9]],
    [[-957.4, 523.1], [-945.3, 522.8]],
    [[-828.7, 471.0], [-829.1, 469.6], [-829.1, 468.3], [-829.0, 467.1], [-828.7, 466.3], [-828.3, 465.7], [-827.6, 465.4], [-827.1, 465.3], [-826.7, 465.6]],
  ];
  for (const p of paths) walkIn(K, p, p === front ? 2.6 : 2.2, CLEAR);
  K.fillPoly(B.conc, [[-906.6, 459.5], [-900.6, 459.5], [-900.6, 463.5], [-906.6, 463.5]], 0.05, 0.3); // door aprons
  K.fillPoly(B.conc, [[-887.6, 460.5], [-882.3, 460.5], [-882.3, 463.5], [-887.6, 463.5]], 0.05, 0.3);
  for (const [pts, w] of [[[[-945.4, 566], [-945.4, 547.4]], 6], [[[-917.9, 566], [-917.9, 562.8]], 6], [[[-900.9, 566], [-900.9, 558.8]], 6]]) K.ribbon(B.asph, pts, w, 0.04, 0.3);
  K.fillPoly(B.asph, [[-948.4, 558.8], [-895, 558.8], [-895, 566], [-948.4, 566]], 0.035, 0.3);
  for (let i = 0; i < 3; i++) K.bollard(-906 + i * 1.3, 565.4);
  // foundation bed along the curved hall: mulch and a row of small round shrubs (cm-BRK-Wiki2)
  {
    const bed = []; const sh = [];
    for (let i = 0; i <= 24; i++) { const a = A0 + ((A1 - A0) * i) / 24; bed.push([AC[0] + Math.cos(a) * (AR + 0.2), AC[1] + Math.sin(a) * (AR + 0.2)]); }
    for (let i = 24; i >= 0; i--) { const a = A0 + ((A1 - A0) * i) / 24; bed.push([AC[0] + Math.cos(a) * (AR + 2.0), AC[1] + Math.sin(a) * (AR + 2.0)]); }
    K.fillPoly(B.mulch, bed, 0.035, 0.5);
    for (let i = 0; i <= 40; i++) { const a = A0 + ((A1 - A0) * i) / 40, x = AC[0] + Math.cos(a) * (AR + 1.1), z = AC[1] + Math.sin(a) * (AR + 1.1); if ((x > VW[0] - 1.6 && x < VW[1] + 1.6) || (x > VE[0] - 1.6 && x < VE[1] + 1.6) || (x > -899.4 && x < -888.9)) continue; sh.push([x, z]); }
    K.shrubs(sh, 0.38, 0.55);
    // wing foundation beds
    K.fillPoly(B.mulch, [[-946.9, 472.2], [-916.7, 468.5], [-916.9, 466.9], [-947.2, 470.6]], 0.03, 0.5);
    K.fillPoly(B.mulch, [[-871.8, 468.5], [-841.3, 472.3], [-841.1, 470.6], [-871.6, 466.9]], 0.03, 0.5);
    const ws = []; for (let t = 0.05; t < 1; t += 0.06) { ws.push([-946.9 + (30.2 * t), 471.4 - 3.7 * t]); ws.push([-871.8 + 30.5 * t, 467.7 + 3.8 * t]); }
    K.shrubs(ws, 0.36, 0.5);
  }
  signWall(K, -871.0, 458.6, Math.PI + 0.1, 6.4, 1.15, 'signT');
  for (const [x, z, a] of [[-829.4, 451.0, 0.8], [-845.0, 459.6, 0.5], [-861.0, 465.8, 0], [-877.6, 465.3, 0], [-891.5, 459.5, 1], [-908.0, 456.2, 0], [-950.6, 463.0, 1], [-960.9, 488.5, 0], [-958.6, 512.0, 0], [-955.9, 535.0, 0], [-832.0, 488.5, 2]]) poleLamp(K, x, z, a);
  for (const [x, z, a] of [[-897.6, 458.8, Math.PI], [-874.0, 461.6, Math.PI + 0.1]]) K.bench(x, z, a);
  for (let i = 0; i < 6; i++) K.rack(-913.5 + i * 0.9, 461.6, Math.PI / 2 - 0.12);
  for (let i = 0; i < 4; i++) K.rack(-831.5 + i * 0.9 * 0.3, 499.5 + i * 0.85, 0.3);

  const solids = [W1, E1, TW, TE, TMW1, TMW2, NOTCHW, TME1, TME2, NOTCHE, GTW, GTE, SHW, SHE, COW, COM, COE, CR, WB, WBX, WL, ST1, ST2, SS, DC, EL, RB, WV, EV]; // C, spine: the interior's colliders
  const extra = [[-912.0, 459.0, 'linden', 0.9], [-869.0, 459.8, 'linden', 0.9], [-938.0, 463.4, 'maple', 0.9], [-852.0, 461.8, 'maple', 0.85]];
  const trees = NOTREES ? [] : replantD(K, CLEAR, [...solids, ...int.noGrass, rect(-945.3, 512.6, -934, 526.2), rect(-843.3, 513.4, -836, 548), rect(-948.4, 551, -895, 566)], { gap: 2.5, extra, paths });
  const h = K.finish({ solids: [...solids, ...int.solids], centre: [-895, 512], trees, stats: {} });
  const hallMeshes = []; h.group.traverse((o) => { if (o.isMesh && o.material === hallMat) { o.castShadow = false; o.renderOrder = 2; hallMeshes.push(o); } });
  let clearOn = false;
  const vx = -860, vz = 440, tx = -894, tz = 468;
  return {
    ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, clear: [CLEAR], replaces: ['way/159752221', 'way/941664819'],
    boxes: int.boxes, interiorBoxes: int.interiorBoxes, lights: int.lights, navOpen: int.navOpen, interior: int.interior, noGrass: int.noGrass,
    update() {
      int.update(); const hid = !int.isShown(); for (const m of voids) m.visible = hid;
      if (clearOn === !hid) return; clearOn = !hid; for (const m of hallMeshes) m.material = clearOn ? hallClear : hallMat;
    },
    // the terrain under the hall and the spine (noGrass[0, 1]) and the vestibules sinks just below their floors (FY 0.04, 0.02),
    // graded out over int.sinkBlend (0.3 m; 3 m round the walled-in spine); the vestibules only just, so the lawn round them
    // barely dips
    afterLift({ terrain: T, baseY }) { if (T.flattenPoly) int.noGrass.forEach((p, i) => { T.flattenPoly(p, baseY - int.sink[i], int.sinkBlend[i]); }); },
  };
}
