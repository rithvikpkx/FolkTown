// Arthur G. Hansen Life Sciences Research Building (HANS), 1983: four storeys of salmon-pink brick, flat roof, with bronze metal-panel
// stair/shaft towers that rise above the parapet at the ends of each side, a recessed east entrance court under a bronze fascia beam, and
// one-storey service blocks on the west. Purdue GIS buildingidlong 69. Not in OSM/campus.json, so nothing is replaced.
// build() -> contract object. Helpers: lib/alt-dorms-w-ag-west.js. Reference in reference/alt/hansen/:
//  - cb69-0 (east entrance court from the south-east): pink brick between two bronze towers with horizontal panel joints, vertical slot
//    windows in the towers' side faces, a louvre low in the south tower's front, strip windows of small square lights (five to a group,
//    the end light dropped below the strip), a bronze fascia at ~4 m over the recessed glass entrances, a planter with a red Japanese maple,
//    curved concrete walks, a precast bench, a black Purdue lamp, bike racks, a big conifer and a honey locust.
// Measured from the GIS ring, the 0.15 m ortho and USGS 3DEP LiDAR (data/raw/alt-dorms-w/lidar-agw.npz): main block 45 x 40 m, roof 18.5 m,
// brick parapet 19.4 m; towers (east x2, west x2, north, south) to 20.8 m with the roof inside at 18.5; penthouse 22.2 m (parapet 23.1);
// east one-storey vestibules 3.7 m either side of an open entrance recess; west service block 4.8 m, south-west block 5.0 m. Paths from
// campus.json: east doors at z 552.1 and 562.4, north door at x -260.5. Only the east court has a photo; the north, south and west facades
// are designed from the same window and panel language, the rooftop plant from the LiDAR spikes and the ortho.
import { kit, farTex } from './lib/g5-farwest-kit.js';
import { std, rng } from './lib/common.js';
import { canvasTex, blob } from './lib/g7-extras-kit.js';
import { brickTex } from './lib/alt-dorms-w-tudor.js';
import { SU, SV, pieceKit, hostas, walk, blockBench, bin, replant, agwMats } from './lib/alt-dorms-w-ag-west.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/hansen.json';

const NOTREES = typeof location !== 'undefined' && /[?&]notrees=1/.test(location.search);

const MAIN = [[-269.33, 535.5], [-224.69, 536.7], [-225.83, 576.84], [-270.64, 575.73]]; // four-storey brick block (GIS)
// bronze towers (each overlaps the main block by ~0.6 m so its inner face is hidden below the brick parapet)
const TNE = [[-225.6, 544.3], [-219.5, 544.4], [-219.6, 551.0], [-225.7, 550.9]];
const TSE = [[-226.1, 564.5], [-220.0, 564.6], [-220.1, 569.5], [-226.2, 569.4]];
const TNW = [[-275.1, 543.0], [-269.0, 543.0], [-269.0, 549.5], [-275.2, 549.5]];
const TSW = [[-275.7, 562.6], [-269.6, 562.6], [-269.6, 568.8], [-275.8, 568.8]];
const TN = [[-252.25, 533.0], [-246.55, 533.1], [-246.55, 536.8], [-252.25, 536.6]];
const TS = [[-248.7, 575.5], [-243.05, 575.6], [-243.1, 579.1], [-248.7, 579.0]];
const TOWERS = [TNE, TSE, TNW, TSW, TN, TS];
const PH = [[-261, 565], [-255, 565], [-255, 575.9], [-261, 575.9]]; // rooftop penthouse
// one-storey pieces
const LE1 = [[-225.2, 551.0], [-219.6, 551.0], [-219.65, 553.75], [-225.25, 553.7]]; // east vestibule, north door
const LE2 = [[-225.35, 559.8], [-220.0, 559.9], [-220.05, 564.55], [-225.5, 564.5]]; // east vestibule, south door
const LW = [[-275.3, 549.5], [-269.4, 549.5], [-269.7, 562.6], [-275.6, 562.6]]; // west service block
const LSW = [[-279.1, 568.8], [-275.8, 568.8], [-270.0, 568.8], [-270.3, 575.7], [-279.2, 575.6]]; // south-west block
const CLEAR = [[-284, 529], [-210, 529], [-210, 588], [-272, 588], [-272, 584.6], [-284, 584.6]];

const ROOF = 18.5, PAR = 19.4, TTOP = 20.8;
const STRIP = [2.15, 6.8, 11.45, 16.05]; // strip-window sill per floor (cb69-0: three rows above the fascia, high in each storey)
const PW = 1.0, PN = 5, SH = 0.52, DROP = 0.5, GP = 6.6; // light width, lights per group, strip height, dropped light, group pitch

// bronze metal panels: horizontal joints every 0.6 m (cb69-0 shows them plainly), a faint vertical joint every 1.5 m (one tile = 3 x 3 m)
function panelTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#625449'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 5; r++) { const y = (r * h) / 5; g.fillStyle = `rgba(${r % 2 ? '255,240,225,.035' : '0,0,0,.03'})`; g.fillRect(0, y, w, h / 5); }
    for (let i = 0; i < 90; i++) { const x = Math.random() * w; g.fillStyle = 'rgba(0,0,0,.025)'; g.fillRect(x, 0, 2 + Math.random() * 6, h); }
    for (let r = 0; r < 5; r++) { const y = (r * h) / 5; g.fillStyle = 'rgba(30,22,16,.8)'; g.fillRect(0, y, w, 6); g.fillStyle = 'rgba(255,238,215,.22)'; g.fillRect(0, y + 6, w, 3); for (const x of [0, w / 2]) { g.fillStyle = 'rgba(30,22,16,.25)'; g.fillRect(x, y, 2, h / 5); } }
  });
}

export async function build() {
  const K = kit('hansen', {
    ...agwMats(),
    brick: std({ map: brickTex(69, [136, 92, 84], '#a09088'), roughness: 0.92 }), // salmon-pink, mortar to match (cb69-0)
    panel: std({ map: panelTex(), roughness: 0.7, metalness: 0.15 }), // bronze metal panel
    capB: std({ color: 0x4a3c31, roughness: 0.5, metalness: 0.5 }), // bronze coping
    farH: std({ map: farTex({ wall: '#a07466', win: '#2a2c2e', frame: '#a07466', bay: GP, storey: 4.65, ww: PW * PN, wh: SH, sill: 2.15 }), roughness: 0.9 }),
    farT: std({ color: 0x6e5d51, roughness: 0.7 }),
    membrane: std({ color: 0xa3a5a6, roughness: 0.95 }), // pale grey roof (ortho)
    membraneD: std({ color: 0x7a7d80, roughness: 0.95 }), // darker roof patches over the tower wings (ortho)
    dark: std({ color: 0x55585a, roughness: 0.7 }), // grey campus bin
    maple: std({ color: 0x5c2228, roughness: 0.85 }), // red Japanese maple in the entrance planter (cb69-0)
    mulch: std({ color: 0x4a3626, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  }, { FAR: 250 });
  const { B, F } = K;
  const pieces = [{ ring: MAIN, top: PAR }, ...TOWERS.map((ring) => ({ ring, top: TTOP })), { ring: LE1, top: 3.95 }, { ring: LE2, top: 3.95 }, { ring: LW, top: 4.8 }, { ring: LSW, top: 5.05 }];
  const { coverAt, plain, opening } = pieceKit(K, pieces);
  const free = (f, o, self) => coverAt(f, (o.s0 + o.s1) / 2, self) < o.y0 - 0.05 && coverAt(f, o.s0 + 0.05, self) < o.y0 - 0.05 && coverAt(f, o.s1 - 0.05, self) < o.y0 - 0.05;

  // strip-window groups along a face between s0 and s1: five small lights in a strip, the inner end light dropped below it (cb69-0)
  const groups = (L, a = 1.4, b = L - 1.4) => { const n = Math.max(0, Math.floor((b - a - PW * PN + GP) / GP)), st = (a + b) / 2 - ((n - 1) * GP + PW * PN) / 2, r = []; for (let i = 0; i < n; i++) r.push([st + i * GP, i % 2 ? 'L' : 'R']); return r; };
  const stripOps = (L, floors, a, b) => { const r = []; for (const [s, end] of groups(L, a, b)) for (const y of floors) { r.push({ s0: s, y0: y, s1: s + PW * PN, y1: y + SH, t: 'win', cols: PN, sill: false, dep: 0.14 }); const e0 = end === 'R' ? s + PW * (PN - 1) : s; r.push({ s0: e0, y0: y - DROP, s1: e0 + PW, y1: y - 0.001, t: 'win', cols: 1, sill: false, dep: 0.14 }); } return r; };

  // ---------------------------------------------------------------- main brick block
  const fN = K.face(MAIN[0], MAIN[1], [0, -1]), fS = K.face(MAIN[2], MAIN[3], [0, 1]);
  const doorN = fN.at(-260.5, 535.8), doorS = fS.at(-233.5, 576.6);
  const fEm = K.face(MAIN[1], MAIN[2], [1, 0]), r0 = fEm.at(-225.25, 553.75), r1 = fEm.at(-225.35, 559.8); // east entrance recess
  // walls run full height on every face (parts behind towers and low blocks are hidden); openings are kept only where nothing covers them
  for (const f of K.ringFaces(MAIN, 0.3)) {
    // strip groups are laid out per free run of wall (between towers), so each bay gets its own mirrored pair
    const runs = []; let r0s = null;
    for (let s = 0; s <= f.L + 0.01; s += 0.25) { const ok = s < f.L && coverAt(f, s, MAIN) < 6.5; if (ok && r0s === null) r0s = s; if (!ok && r0s !== null) { runs.push([r0s, s]); r0s = null; } }
    let ops = runs.flatMap(([a, b]) => stripOps(f.L, STRIP, a + 0.7, b - 0.7)).filter((o) => free(f, o, MAIN));
    if (f.n[1] < -0.9) ops = [...ops.filter((o) => o.y0 > 3 || o.s1 < doorN - 1.8 || o.s0 > doorN + 1.8), { s0: doorN - 1.0, y0: 0, s1: doorN + 1.0, y1: 2.7, t: 'door', canopy: 1.4 }];
    if (f.n[1] > 0.9) ops = [...ops.filter((o) => o.y0 > 3 || o.s1 < doorS - 1.4 || o.s0 > doorS + 1.4), { s0: doorS - 0.55, y0: 0, s1: doorS + 0.55, y1: 2.3, t: 'steel', canopy: true }];
    if (f.n[0] > 0.9) ops = [...ops.filter((o) => o.y0 > 3 || o.s1 < Math.min(r0, r1) || o.s0 > Math.max(r0, r1)), { s0: Math.min(r0, r1) + 0.15, y0: 0, s1: Math.max(r0, r1) - 0.15, y1: 3.0, t: 'store' }];
    K.wall(B.brick, f, 0, -0.5, f.L, PAR, ops.map((o) => [o.s0, o.y0, o.s1, o.y1]), SU, SV);
    K.quad(F.farH, f, 0, -0.5, f.L, PAR, 0, 1 / GP, 1 / 4.65);
    for (const o of ops) if (o.t !== 'store') opening(f, o, B.brick);
  }
  K.flatRoof(MAIN, ROOF, { ph: PAR - ROOF, t: 0.3, cop: 'capB' });
  // entrance recess: dark storefront glazing behind the planter, bronze-lined soffit band
  {
    const a = Math.min(r0, r1) + 0.15, b = Math.max(r0, r1) - 0.15;
    K.curtain(fEm, a, 0, b, 3.0, { dep: 0.25, reveal: B.bronze, bay: 1.5, rows: [2.35], mbuf: B.bronze, mw: 0.07, md: 0.08, tint: [0.1, 0.11, 0.12], blinds: 0 });
  }
  for (const [x0, z0, x1, z1] of [[-233, 542.5, -225.5, 550], [-233, 565, -226, 569.5], [-269.5, 543.5, -263, 549], [-269.5, 563, -263, 568.5]]) K.fillPoly(B.membraneD, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], ROOF + 0.05, 0.5);

  // ---------------------------------------------------------------- bronze towers: panel walls, slot windows in the side faces, parapet to 20.8
  const slotY = [[5.5, 8.0], [10.2, 12.7], [14.85, 17.35]];
  for (const ring of TOWERS) {
    const ew = ring === TN || ring === TS; // north/south towers: slots in the east and west faces
    for (const f of K.ringFaces(ring, 0.3)) {
      const c0 = coverAt(f, f.L / 2, ring); if (c0 >= TTOP - 0.05) continue;
      const side = ew ? Math.abs(f.n[0]) > 0.9 : Math.abs(f.n[1]) > 0.9;
      const holes = [];
      if (side && c0 < 5.4) for (const [y0, y1] of slotY) holes.push([f.L / 2 - 0.28, y0, f.L / 2 + 0.28, y1]);
      const lv = !side && c0 < 1 && (ring === TNE || ring === TSE) && f.n[0] > 0.9; // louvre low in the east fronts (cb69-0)
      if (lv) holes.push([f.L / 2 - 1.1, 3.2, f.L / 2 + 1.1, 3.95]);
      K.wall(B.panel, f, 0, c0 > 0 ? c0 - 0.1 : -0.3, f.L, TTOP, holes, 1 / 3, 1 / 3);
      K.quad(F.farT, f, 0, -0.3, f.L, TTOP, 0);
      for (const [s0, y0, s1, y1] of holes) {
        if (y1 - y0 > 1) K.win(f, s0, y0, s1, y1, { dep: 0.2, reveal: B.capB, frame: B.capB, fw: 0.04, tint: [0.12, 0.13, 0.14], blinds: 0.2 });
        else opening(f, { s0, y0, s1, y1, t: 'louvre' });
      }
    }
    K.flatRoof(ring, ROOF + 0.06, { ph: TTOP - ROOF - 0.06, t: 0.28, cop: 'capB', roof: 'membraneD' });
  }

  // ---------------------------------------------------------------- penthouse and rooftop plant (LiDAR spikes 19.5-22 m, ortho)
  for (const f of K.ringFaces(PH, 0.3)) {
    const holes = Math.abs(f.n[0]) > 0.9 ? [[1.2, 19.4, f.L / 2 - 0.6, 21.4], [f.L / 2 + 0.6, 19.4, f.L - 1.2, 21.4]] : [];
    K.wall(B.panel, f, 0, ROOF, f.L, 23.1, holes, 1 / 3, 1 / 3); K.quad(F.farT, f, 0, ROOF, f.L, 23.1, 0);
    for (const [s0, y0, s1, y1] of holes) opening(f, { s0, y0, s1, y1, t: 'louvre' });
  }
  K.flatRoof(PH, 22.2, { ph: 0.9, t: 0.25, cop: 'capB' });
  const unit = (x0, z0, x1, z1, y1, y0 = ROOF) => { K.box(B.unit, x0, y0, z0, x1, y1 - 0.12, z1); K.box(B.coping, x0 - 0.05, y1 - 0.12, z0 - 0.05, x1 + 0.05, y1, z1 + 0.05); };
  for (const u of [[-253.2, 537.8, -249.6, 543.8, 21.6], [-248.4, 538.6, -245.0, 547.8, 21.2], [-241.6, 540.0, -238.8, 548.0, 21.4], [-244.6, 553.6, -241.8, 560.4, 20.8],
    [-266.6, 543.6, -263.2, 552.4, 21.2], [-268.4, 562.2, -263.4, 569.2, 20.6], [-249.6, 571.2, -247.0, 574.8, 20.7], [-244.8, 571.4, -242.6, 573.2, 21.7],
    [-233.0, 566.2, -230.6, 568.4, 20.5], [-238.6, 566.6, -236.8, 568.0, 19.8], [-257.0, 539.8, -255.4, 541.4, 20.8], [-241.6, 561.4, -239.4, 563.0, 20.9]]) unit(...u);
  // duct runs between the units and the shafts
  for (const [x0, z0, x1, z1, y] of [[-250.0, 562.0, -240.2, 563.2, 19.9], [-247.8, 548.0, -246.6, 562.0, 19.7], [-263.2, 547.2, -253.2, 548.4, 19.8], [-241.0, 548.0, -239.8, 561.4, 19.6], [-236.8, 567.0, -233.0, 567.8, 19.4]]) K.box(B.unit, x0, ROOF, z0, x1, y, z1);
  for (const [x, z] of [[-237.5, 545], [-232.5, 556], [-258.5, 552], [-252.5, 557.5], [-233.5, 539.5], [-262.5, 572]]) { K.cyl(B.coping, x, z, 0.22, ROOF, 19.7, 8); K.cyl(B.coping, x, z, 0.32, 19.7, 19.85, 8, 0.1); }

  // ---------------------------------------------------------------- east entrance court: two bronze vestibules, fascia beam, glass doors into lit lobbies
  const lobbyDoor = (f, c, w = 1.9, h = 2.6, dep = 0.25, D = 2.6) => {
    K.win(f, c - w / 2, 0, c + w / 2, h, { dep, reveal: B.bronze, frame: B.bronze, fw: 0.08, cols: 2, rows: [h - 0.5], tint: [0.42, 0.42, 0.39], blinds: 0 });
    K.quad(B.bronze, f, c - w / 2 + 0.08, 0, c + w / 2 - 0.08, 0.22, -dep + 0.09);
    const W = w / 2 + 0.6, bx = (s, o) => { const p = f.P(s, 0, o); return [p[0], p[2]]; };
    K.quad(B.infill, f, c - W, 0, c + W, 2.95, -dep - D); // lobby back wall
    for (const s of [c - W, c + W]) { const p = f.P(s, 0, -dep), q = f.P(s, 0, -dep - D); B.infill.q([p[0], 0, p[2]], [q[0], 0, q[2]], [q[0], 2.95, q[2]], [p[0], 2.95, p[2]], 1, 1); }
    K.fillPoly(B.membraneD, [bx(c - W, -dep), bx(c + W, -dep), bx(c + W, -dep - D), bx(c - W, -dep - D)], 0.02, 0.5); // terrazzo-grey floor
    K.fillPoly(B.infill, [bx(c - W, -dep), bx(c + W, -dep), bx(c + W, -dep - D), bx(c - W, -dep - D)], 2.95, 0.5);
    K.quad(B.lampglass, f, c - 0.5, 2.93, c + 0.5, 2.94, -dep - D / 2);
  };
  for (const [ring, dz] of [[LE1, 552.3], [LE2, 562.4]]) {
    for (const f of K.ringFaces(ring, 0.3)) {
      const c0 = coverAt(f, f.L / 2, ring); if (c0 >= 3.9) continue;
      const front = f.n[0] > 0.9, c = front ? f.at(f.a[0], dz) : 0;
      const holes = front ? [[c - 0.95, 0, c + 0.95, 2.6]] : [];
      K.wall(B.panel, f, 0, -0.3, f.L, 3.95, holes, 1 / 3, 1 / 3); K.quad(F.farT, f, 0, -0.3, f.L, 3.95, 0);
      if (front) lobbyDoor(f, c);
    }
    K.flatRoof(ring, 3.7, { ph: 0.25, t: 0.2, cop: 'capB' });
  }
  const fb = K.face([-219.6, 551.0], [-220.05, 564.6], [1, 0]);
  K.blk(B.panel, fb, -0.02, 3.05, fb.L + 0.02, 4.15, -0.7, 0.04, 1 / 3, 1 / 3); // fascia beam across the recess
  // planter with shrubs and a red maple-ish clump in front of the recess glazing (cb69-0)
  {
    const pr = [[-224.6, 554.4], [-220.9, 554.5], [-221.0, 559.2], [-224.7, 559.1]];
    for (const f of K.ringFaces(pr, 0.05)) K.blk(B.precastB, f, 0, -0.2, f.L, 0.42, -0.2, 0);
    K.fillPoly(B.mulch, pr, 0.36, 0.5);
    K.shrubs([[-223.6, 555.4], [-222.0, 555.6], [-223.6, 558.1], [-221.9, 558.0]], 0.7, 1.1);
    hostas(K, pr, { n: 8, y: 0.36, seed: 7 });
    { const R = rng(69); K.cyl(B.wood, -222.8, 556.8, 0.07, 0.36, 1.5, 6); for (let i = 0; i < 9; i++) { const a = R() * 6.283, d = R() * 0.75, r = 0.45 + R() * 0.3; blob(B.maple, [-222.8 + Math.cos(a) * d, 1.2 + R() * 1.0, 556.8 + Math.sin(a) * d], r, r * 0.7, r, R); } }
  }

  // ---------------------------------------------------------------- west service block and south-west block
  plain(LW, 4.8, 4.4, { brick: 'brick', far: 'farH', fu: GP, fv: 4.65, cop: 'capB', ops: (f, i, c0) => (c0 > 0 ? [] : f.n[0] < -0.9 ? [{ s0: 2.0, y0: 0, s1: 3.1, y1: 2.3, t: 'steel', canopy: true }, { s0: 5.0, y0: 0, s1: 8.0, y1: 3.0, t: 'dock' }, { s0: f.L - 3.2, y0: 0, s1: f.L - 2.1, y1: 2.3, t: 'steel' }] : []) });
  plain(LSW, 5.05, 4.65, { brick: 'brick', far: 'farH', fu: GP, fv: 4.65, cop: 'capB', ops: (f, i, c0) => (c0 > 0 ? [] : f.n[0] < -0.9 ? [{ s0: f.L / 2 - 0.55, y0: 0, s1: f.L / 2 + 0.55, y1: 2.3, t: 'steel', canopy: true }] : stripOps(f.L, [STRIP[0]], 1.2, f.L - 1.2)) });
  for (const [x0, z0, x1, z1, y1, y0] of [[-274.2, 552.0, -271.4, 555.6, 6.0, 4.4], [-277.6, 570.4, -275.2, 572.6, 6.1, 4.65]]) unit(x0, z0, x1, z1, y1, y0);

  // ---------------------------------------------------------------- site: east plaza and curved walks, north and south walks, racks, bench, lamp
  K.fillPoly(B.conc, [[-219.3, 543.6], [-210.2, 543.6], [-210.2, 568.8], [-220.0, 568.8], [-220.05, 564.6], [-219.6, 551.0]], 0.045, 0.35);
  walk(K, [[-213.7, 568.4], [-215.6, 571.0], [-219.5, 575.0], [-224.6, 579.4], [-231.6, 584.2]], 2.6); // the curved walk (cb69-0)
  walk(K, [[-210.2, 585.7], [-231.6, 584.2], [-271.8, 583.2]], 2.4);
  walk(K, [[-213.3, 529.6], [-213.9, 543.8]], 2.4);
  walk(K, [[-229.6, 529.8], [-217.6, 541.5], [-214.6, 543.8]], 2.0);
  walk(K, [[-260.5, 529.4], [-229.6, 529.9], [-213.3, 530.3], [-210.2, 530.4]], 2.2);
  walk(K, [[-260.5, 529.4], [-260.5, 535.0]], 2.6);
  walk(K, [[-280.6, 538.1], [-263.4, 529.9], [-260.5, 529.4]], 2.0);
  walk(K, [[-280.7, 529.2], [-280.6, 538.1], [-281.0, 564.2], [-281.2, 583.2]], 2.0);
  walk(K, [[-232.0, 576.6], [-232.0, 584.0]], 1.8); // south service door
  blockBench(K, -211.4, 560.6, Math.PI / 2, 2.4);
  K.lamp(-210.9, 557.0); K.lamp(-213.0, 532.2); K.lamp(-226.5, 582.3);
  for (let i = 0; i < 5; i++) K.rack(-216.2, 545.0 + i * 0.9, 0);
  for (let i = 0; i < 4; i++) K.rack(-221.6, 571.4 + i * 0.9, 0);
  bin(K, -212.0, 563.6);
  // foundation shrubs and mulch beds on the east, north and south fronts
  const sh = [];
  for (let z = 537.6; z < 543.8; z += 1.4) sh.push([-224.0, z]);
  for (let z = 570.4; z < 576.4; z += 1.4) sh.push([-224.6, z]);
  for (let x = -244.5; x < -227; x += 1.5) sh.push([x, 535.5]);
  for (let x = -268; x < -263; x += 1.5) sh.push([x, 534.5]);
  K.shrubs(sh, 0.65, 1.0);
  for (const r of [[[-224.9, 537.0], [-222.9, 537.0], [-223.0, 544.2], [-225.0, 544.2]], [[-225.6, 569.8], [-223.6, 569.8], [-223.7, 576.8], [-225.8, 576.8]], [[-245.5, 534.6], [-226.0, 535.2], [-226.0, 536.6], [-245.5, 536.1]]]) K.fillPoly(B.mulch, r, 0.03, 0.5);

  const solids = [MAIN, ...TOWERS, LE1, LE2, LW, LSW];
  const extra = [[-214.2, 575.2, 'spruce', 1.1], [-212.8, 540.4, 'locust', 0.85], [-231.2, 532.4, 'linden', 0.9], [-236.4, 532.6, 'linden', 0.85], [-277.6, 531.0, 'oak', 1.0],
    [-278.4, 545.2, 'maple', 0.9], [-282.6, 553.0, 'oak', 1.0], [-278.6, 560.6, 'maple', 0.85], [-266.0, 580.6, 'linden', 0.9], [-252.0, 581.4, 'maple', 0.85]];
  const trees = NOTREES ? [] : replant(K, CLEAR, solids, { gap: 2.0, extra });
  const h = K.finish({ solids, centre: [-249, 556], trees, stats: {} });
  const vx = -204, vz = 572, tx = -224, tz = 557;
  // room-kit interior from the FMS plan (auto mode: the two east vestibule doors, cut through the drawn lobbies, and the north door)
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, clear: [CLEAR] }, { auto: true });
}
