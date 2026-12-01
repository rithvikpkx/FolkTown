// Hicks Undergraduate Library (OSM way/158307900), Purdue, 1982: a two-storey library buried under the lawn south of Stewart.
// Contract: export async function build(G, zone) -> { id: 'hicks', group, footprints, replaces, solids, boxes, interiorBoxes, lights,
//   navOpen, clear, terrainAware: true, stats }. Metres, x east / z south, at its true Bell-Tower-local position.
// Facts: OSM footprint, LiDAR (pavilion ~4.9 m), Google top-down (white membrane roof, corner skylight "hips", sunken light well band
//   x 73..143 / z 326.6..330, round court), Street View (south entrance: dark brown-red brick pavilion, thin metal coping, recessed
//   storefront under a brick lintel, sloped brick ramps wrapping each corner with a dark clerestory slot above; east and west faces:
//   bronze ribbon windows beside double glass doors), Street View from State St (light well: low brick parapets, 3-rail brown pipe
//   railings, glazed north wall of the lower floor). Layout: reference/hifi-v2/interiors/stewart-hicks/layout-spec.md.
// Walk-in: pavilion doors (local y 0) -> mezzanine landing round a stair well -> twin grand stairs (20 cm risers) -> Reading Court
//   G950 at y -4.2 (stacks, study tables, carrels, oak-finned columns) lit by the 70 m south light well. The terrain is lowered under
//   the whole library (G.terrain.flattenPoly before buildGround), the lawn on the roof is a collider deck at the module base.
import { Group, MeshStandardMaterial } from 'three';
import { Kit, assemble, frame, mats, orient, P } from './lib/g2-southeast-sh-kit.js';
import { fillPoly, ribbon } from './lib/common.js';
import { clearArchGlassMaterial } from './lib/glass.js';
import { createInterior } from './lib/interior-kit.js';

const FAR = 250, C = [119, 312];
const FP = [[103.8, 296.8], [103.8, 300.9], [106.6, 300.9], [106.6, 305.4], [106.6, 306.7], [106.6, 308.1], [103.9, 308.1], [104.0, 315.5], [114.1, 315.5], [115.7, 315.4], [115.7, 312.8], [117.4, 312.8], [121.1, 312.8], [122.9, 312.8], [122.9, 315.4], [124.6, 315.4], [135.0, 315.4], [135.0, 307.6], [132.2, 307.6], [132.2, 306.3], [132.2, 305.2], [132.2, 300.7], [134.8, 300.7], [134.8, 296.6], [128.0, 296.6], [128.0, 299.4], [110.8, 299.5], [110.8, 296.7]];
const X0 = 106.6, X1 = 132.2, Z0 = 299.5, Z1 = 312.8, H = 4.65, RD = 2.8, RYH = 1.75, RYL = 0.12; // pavilion box, ramp depth / top / toe
const PAV = orient([[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]]);
const WELL = { x0: 73, x1: 143, z0: 326.6, z1: 330, y: -4.2 };
const HALL = { x0: 73, z0: 298.5, x1: 143, z1: 326.6 }; // Reading Court G950, floor at -4.2
const HOLE = { x0: 111.7, z0: 303.9, x1: 127.1, z1: 307.1 }; // stair well in the pavilion floor
const COURT = { x: 115.3, z: 341.4, r: 4.3 };
const PAD = [[58, 294], [171, 294], [171, 334], [58, 334]]; // ground flattened to the module base
const PIT = [[72.5, 297.5], [145.5, 297.5], [145.5, 331.5], [72.5, 331.5]]; // terrain lowered under the library and light well
const LAWN = [[70, 295, 148, 299.5], [70, 299.5, X0, Z1], [X1, 299.5, 148, Z1], [70, Z1, 148, 326.25], [70, 326.25, 72.65, 330.35], [143.35, 326.25, 148, 330.35], [70, 330.35, 148, 334]];
const GARDEN = [[115.5, 318.3], [115.1, 319.3], [115.6, 320.1], [116.4, 320.5], [122.3, 320.3], [123.1, 319.8], [123.3, 318.9], [122.9, 318], [122, 317.7], [116.3, 317.9]];
const WALKS = [ // [width, points] from OSM footways
  [3.0, [[145.5, 296.4], [145.3, 306.4], [145.3, 317], [144.3, 319.4], [142.4, 321.6], [127, 321.6], [112.1, 321.7], [98.1, 321.9], [93.6, 320.5], [89.7, 317.8], [62, 297.1]]],
  [2.4, [[132.2, 306.3], [145.3, 306.4], [155.8, 306.3], [156.5, 306.1], [158, 304.9], [170, 305]]],
  [2.4, [[93.6, 320.5], [93.7, 306.6], [86.1, 295.3]]], [2.0, [[93.7, 306.6], [106.6, 306.7]]],
  [2.0, [[127, 321.6], [123.1, 316.7], [115.5, 316.7], [112.1, 321.7]]],
];
const RING = [[110.5, 345.6], [110.7, 341.4], [111.8, 339.6], [113.3, 338.5], [115.6, 338], [117.4, 338.6], [119, 339.7], [120, 341.6], [119.9, 345.8]];
const std = (color, rough = 0.85, metal = 0) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const rectXZ = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export async function build(G = {}, zone = {}) {
  void zone;
  const T = G.terrain || null;
  const BY = T?.footprintBaseY ? T.footprintBaseY(FP) : 0;
  const hc = T?.heightAt ? T.heightAt(COURT.x, COURT.z) : BY;
  if (T?.flattenPoly) { // loadAllHotspots runs before buildGround: this lowers the ground mesh and the walk floor together
    T.flattenPoly(PAD, BY, 3);
    T.flattenPoly(Array.from({ length: 20 }, (_, i) => [COURT.x + 5 * Math.cos((i / 20) * Math.PI * 2), COURT.z + 5 * Math.sin((i / 20) * Math.PI * 2)]), hc, 2);
    T.flattenPoly(PIT, BY - 4.9, 1.2); // 0.7 m below the hall floor so ground grass never pokes through it
  }
  const dyC = hc - BY, hAt = (x, z) => (T?.heightAt ? T.heightAt(x, z) - BY : 0);

  const M = mats('hicks', {
    brick: { map: 'brick.jpg', fb: 0x5e3a2e, rough: 0.92 },
    coping: { color: 0x3a2e28, rough: 0.5, metal: 0.4 },
    white: { color: 0xdcdcd6, rough: 0.85 },
    glass: { color: 0x6f8494, rough: 0.1, metal: 0.15, emissive: 0x2a2620, ei: 0.6 },
    frame: { color: 0x2a2522, rough: 0.5, metal: 0.4 },
    bronze: { color: 0x4a3626, rough: 0.45, metal: 0.6 },
    conc: { map: 'conc.jpg', fb: 0xa8a49c, rough: 0.95 },
    pavers: { map: 'pavers.jpg', fb: 0x8c8882, rough: 0.95 },
    grass: { map: 'grass.jpg', fb: 0x55702f, rough: 1 },
    mulch: { color: 0x3d2b20, rough: 1 },
    shrub: { color: 0x4d6a2e, rough: 1 },
    rail: { color: 0x5b3b29, rough: 0.6, metal: 0.4 },
    iron: { color: 0x151515, rough: 0.5, metal: 0.5 },
    lampglass: { color: 0xfff4dc, emissive: 0xffe6b0, ei: 0.6, rough: 0.3 },
    dark: { color: 0x2a2724, rough: 1 },
    oak: { color: 0xb89c74, rough: 0.6 },
    bark: { color: 0x4a3a2c, rough: 1 },
    leaf: { color: 0x4f7330, rough: 1 },
    pine: { color: 0x2f4a2a, rough: 1 },
  });
  M.sglass = clearArchGlassMaterial(); // storefront sidelights
  const S = { brick: 0.35, conc: 0.25, pavers: 0.45, grass: 0.2, white: 0.1 };
  const N = new Kit(M, S), F = new Kit(M, S), R = new Kit(M, S);
  const boxes = [], solids = [];
  const wbox = (x0, y0, z0, x1, y1, z1, surface = 'concrete') => boxes.push({ min: [Math.min(x0, x1), y0, Math.min(z0, z1)], max: [Math.max(x0, x1), y1, Math.max(z0, z1)], surface });

  // interiors: Ku = pavilion (floor = module base), Kd = Reading Court (4.2 m down)
  const Ku = createInterior({ baseY: BY, name: 'hicks-pavilion', materials: { floor: std(0x7d746b, 0.6), wall: std(0xd9d2c5, 0.9), trim: std(0x5a4636, 0.7) } });
  const Kd = createInterior({ baseY: BY - 4.2, name: 'hicks-reading-court', materials: { carpet: std(0x4a443f, 0.98), wall: std(0xe8e2d6, 0.9), wood: M.oak, trim: std(0xcfc8bb, 0.8), fabric: std(0x6b3a2e, 0.95) } });

  // ---------- pavilion walls: brick shell (N) + interior lining with real openings (Ku) ----------
  const slot = (u0, u1) => ({ u0: u0 + 0.3, u1: u1 - 0.3, y0: 1.95, y1: 2.35, dep: 0.06, glass: false });
  const faces = PAV.map((p, i) => frame(p, PAV[(i + 1) % 4]));
  const spec = faces.map((W) => {
    if (W.nx < -0.9) return { arms: [[0, 1.4, 1, 0], [8.6, W.L, 0, 1]], door: [6.2, 8.2], rib: [1.6, 5.9] }; // west (u = z - 299.5)
    if (W.nz > 0.9) return { arms: [[0, 9.1, 1, 0], [16.3, W.L, 0, 1]], entrance: true }; // south (u = x - 106.6)
    if (W.nx > 0.9) return { arms: [[0, 5.2, 1, 0], [12.1, W.L, 0, 1]], door: [5.5, 7.5], rib: [7.7, 11.9] }; // east (u = 312.8 - z)
    return { arms: [[0, 4.2, 1, 0], [21.4, W.L, 0, 1]] }; // north (u = 132.2 - x)
  });
  faces.forEach((W, i) => {
    const sp = spec[i], slots = sp.arms.map(([a, b]) => slot(a, b)), holes = [...slots];
    if (sp.door) holes.push({ u0: sp.door[0], u1: sp.door[1], y0: 0, y1: 2.4, dep: 0.06, glass: false });
    if (sp.rib) holes.push({ u0: sp.rib[0], u1: sp.rib[1], y0: 0.8, y1: 2.7, dep: 0.06, glass: false, mull: [5, 1], mk: 'bronze', mt: 0.04, frame: true, fk: 'bronze', fw: 0.07, fp: 0.04 });
    if (sp.entrance) holes.push({ u0: 9.1, u1: 16.3, y0: 0, y1: 3.0, dep: 0.6, glass: false });
    N.fac('brick', W, 0, H, holes);
    for (const h of holes) if (h.y0 > 1) N.wbox('brick', W, h.u0 - 0.1, h.u1 + 0.1, h.y1, h.y1 + 0.25, 0, 0.03, 'in'); // soldier-course lintel over each slot
    if (sp.door) { const [d0, d1] = sp.door; N.wbox('bronze', W, d0 - 0.08, d1 + 0.08, 2.4, 2.5, -0.06, 0.03, 'in'); N.wbox('brick', W, d0 - 0.2, d1 + 0.2, 2.5, 2.8, 0, 0.04, 'in'); }
    F.wq('brick', W, 0, W.L, 0, H, 0); for (const h of holes) F.wq(h.y0 > 0.5 ? 'glass' : 'dark', W, h.u0, h.u1, h.y0, h.y1, 0.03);
    // interior lining 0.06..0.50 m inside the brick face: doors (glass leaves swing in), ribbon windows and clerestory slots in clear glass
    const lining = (fu0, fu1) => {
      const a = P(W, fu0, 0, -0.28), b = P(W, fu1, 0, -0.28), inside = (q) => q.u0 >= fu0 && q.u1 <= fu1;
      Ku.wallWithOpenings([a[0], a[2]], [b[0], b[2]], {
        y0: 0, y1: 4.2, thick: 0.44,
        doors: sp.door && inside({ u0: sp.door[0], u1: sp.door[1] }) ? [{ u0: sp.door[0] - fu0, u1: sp.door[1] - fu0, y1: 2.4, glass: true }] : [],
        windows: [...slots.filter(inside), ...(sp.rib ? [{ u0: sp.rib[0], u1: sp.rib[1], y0: 0.8, y1: 2.7 }] : [])].filter(inside).map((q) => ({ u0: q.u0 - fu0, u1: q.u1 - fu0, y0: q.y0, y1: q.y1 })),
      });
    };
    if (sp.entrance) { lining(0.06, 9.1); lining(16.3, W.L - 0.06); } else lining(0.06, W.L - 0.06);
    // ramps: sloped brick planes from the wall (y RYH) to the toe RD out (y RYL); hips at the corners, brick cheeks at free ends
    for (const [u0, u1, c0, c1] of sp.arms) {
      const a = c0 ? u0 - RD : u0, b = c1 ? u1 + RD : u1, sl = Math.hypot(RD, RYH - RYL), s = S.brick;
      R.b('brick').q(P(W, u0, RYH, 0), P(W, a, RYL, RD), P(W, b, RYL, RD), P(W, u1, RYH, 0), 1, 1, [[u0 * s, sl * s], [a * s, 0], [b * s, 0], [u1 * s, sl * s]]);
      R.quad('conc', P(W, a, 0, RD), P(W, b, 0, RD), P(W, b, RYL, RD), P(W, a, RYL, RD));
      if (!c0) R.quad('brick', P(W, u0, 0, 0), P(W, u0, 0, RD), P(W, u0, RYL, RD), P(W, u0, RYH, 0));
      if (!c1) R.quad('brick', P(W, u1, 0, RD), P(W, u1, 0, 0), P(W, u1, RYH, 0), P(W, u1, RYL, RD));
      for (let j = 0; j < 6; j++) { // stepped collider bands (27 cm apart: walkable like the real ramps)
        const w0 = (j * RD) / 6, w1 = ((j + 1) * RD) / 6, top = RYL + (RYH - RYL) * (1 - (w0 + w1) / 2 / RD);
        const p = P(W, c0 ? u0 - w1 : u0, 0, w0), q = P(W, c1 ? u1 + w1 : u1, 0, w1);
        wbox(p[0], BY, p[2], q[0], BY + top, q[2], 'brick');
      }
    }
    if (sp.entrance) { // recessed storefront: clear sidelights + open double glass doors, brick lintel band
      const W2 = { ...W, ax: W.ax - W.nx * 0.6, az: W.az - W.nz * 0.6 };
      N.fac('brick', W2, 0, 3.0, [
        { u0: 9.35, u1: 11.0, y0: 0, y1: 2.6, dep: 0.05, mull: [2, 1], mt: 0.04, gk: 'sglass' },
        { u0: 11.0, u1: 14.4, y0: 0, y1: 2.6, dep: 0.05, glass: false },
        { u0: 14.4, u1: 16.05, y0: 0, y1: 2.6, dep: 0.05, mull: [2, 1], mt: 0.04, gk: 'sglass' },
      ], { u0: 9.1, u1: 16.3 });
      N.wbox('frame', W2, 9.35, 16.05, 2.58, 2.66, -0.1, -0.02, 'in');
      Ku.doubleGlassDoors([X0 + 11.0, Z1 - 0.6], [X0 + 14.4, Z1 - 0.6], { y1: 2.6 });
      for (const [x0, x1] of [[115.7, 117.6], [121.0, 122.9]]) Ku.collide(rectXZ(x0, 312.1, x1, 312.25), 0, 3.0);
      Ku.collide(rectXZ(117.6, 312.1, 121.0, 312.25), 2.6, 3.0);
      N.wbox('brick', W, 8.9, 16.5, 3.0, 3.38, 0, 0.04, 'in');
      F.wq('dark', W, 9.1, 16.3, 0, 3.0, 0.03);
      fillPoly(N.b('conc'), [[115.7, 312.2], [122.9, 312.2], [122.9, 312.81], [115.7, 312.81]], 0.02, 0.25);
    }
  });
  N.band('coping', PAV, H, H + 0.25, 0.08); F.band('coping', PAV, H, H + 0.25, 0.08, false, false);
  fillPoly(R.b('white'), PAV, H + 0.2, 0.1);
  for (const [x, z, w, d, h] of [[114, 303, 3.2, 2.4, 1.3], [125, 304.5, 2.4, 2.4, 1.0], [119, 309, 1.2, 1.2, 0.8]]) R.box('white', x, H + 0.15, z, x + w, H + 0.15 + h, z + d);
  R.box('coping', 109, H + 0.15, 302, 110.5, H + 0.75, 303.5);

  // ---------- pavilion interior: mezzanine landing round the stair well ----------
  Ku.slab({ x0: X0, z0: Z0, x1: X1, z1: Z1 }, 0, { thick: 0.6, holes: [HOLE] });
  for (const z of [HOLE.z0 - 0.075, HOLE.z1 + 0.075]) { // glass balustrades along the long sides of the well
    Ku.collide(rectXZ(HOLE.x0, z - 0.075, HOLE.x1, z + 0.075), 0, 1.1, { surface: 'glass' });
    Ku.box(Ku.buf('glass'), (HOLE.x0 + HOLE.x1) / 2, 0.55, z, HOLE.x1 - HOLE.x0, 1.0, 0.03);
    Ku.box(Ku.buf('steel'), (HOLE.x0 + HOLE.x1) / 2, 1.08, z, HOLE.x1 - HOLE.x0, 0.05, 0.07);
    for (let x = HOLE.x0 + 0.05; x <= HOLE.x1; x += 1.54) Ku.box(Ku.buf('steel'), x, 0.53, z, 0.04, 1.06, 0.05);
  }
  Ku.ceilingGrid({ x0: X0 + 0.5, z0: Z0 + 0.5, x1: X1 - 0.5, z1: Z1 - 0.5 }, 4.2, { maxLights: 3 });
  Ku.box(Ku.buf('wood'), 125.5, 0.55, 310.6, 3.2, 1.1, 0.8); Ku.collide(rectXZ(123.9, 310.2, 127.1, 311.0), 0, 1.1, { surface: 'wood' }); // welcome / security desk
  Ku.interior({ x0: X0, z0: Z0, x1: X1, z1: Z1 }, -0.1, H);

  // ---------- twin grand stairs down to the Reading Court ----------
  for (const [x, d] of [[118.0, -1], [120.8, 1]]) Kd.stairs({ x, z: (HOLE.z0 + HOLE.z1) / 2, dir: [d, 0], width: 2.8, y0: 0, rise: 4.2, maxStep: 0.2, riserMat: 'dark' });

  // ---------- Reading Court G950 (local y 0 = world BY - 4.2) ----------
  Kd.slab(HALL, 0, { thick: 0.3, mat: 'carpet' });
  Kd.wallWithOpenings([72.85, 298.2], [72.85, 326.6], { y1: 4.2, thick: 0.3 });
  Kd.wallWithOpenings([72.7, 298.35], [143.3, 298.35], { y1: 4.2, thick: 0.3 });
  Kd.wallWithOpenings([143.15, 298.2], [143.15, 326.6], { y1: 4.2, thick: 0.3 });
  Kd.wallWithOpenings([73, 326.42], [143, 326.42], { y1: 4.2, thick: 0.3, frameMat: 'steel', doors: [{ u0: 34.4, u1: 36.4, y1: 2.6, glass: true }], windows: [{ u0: 1.5, u1: 34.2, y0: 0.6, y1: 3.4 }, { u0: 36.6, u1: 68.5, y0: 0.6, y1: 3.4 }] });
  for (const [u0, u1] of [[1.5, 34.2], [36.6, 68.5]]) { const n = Math.round((u1 - u0) / 2.2); for (let k = 1; k < n; k++) Kd.box(Kd.buf('steel'), 73 + u0 + ((u1 - u0) * k) / n, 2.0, 326.42, 0.06, 2.8, 0.12); }
  Kd.ceilingGrid({ x0: 73, z0: 298.5, x1: 143, z1: HOLE.z0 }, 3.5, { maxLights: 2 });
  Kd.ceilingGrid({ x0: 73, z0: HOLE.z1, x1: 143, z1: 326.27 }, 3.5, { maxLights: 4 });
  Kd.ceilingGrid({ x0: 73, z0: HOLE.z0, x1: HOLE.x0, z1: HOLE.z1 }, 3.5, { lights: false });
  Kd.ceilingGrid({ x0: HOLE.x1, z0: HOLE.z0, x1: 143, z1: HOLE.z1 }, 3.5, { lights: false });
  for (const [cx, cz, sx, sz] of [[(HOLE.x0 + HOLE.x1) / 2, HOLE.z0, HOLE.x1 - HOLE.x0, 0.04], [(HOLE.x0 + HOLE.x1) / 2, HOLE.z1, HOLE.x1 - HOLE.x0, 0.04], [HOLE.x0, (HOLE.z0 + HOLE.z1) / 2, 0.04, HOLE.z1 - HOLE.z0], [HOLE.x1, (HOLE.z0 + HOLE.z1) / 2, 0.04, HOLE.z1 - HOLE.z0]]) Kd.box(Kd.buf('trim'), cx, 3.55, cz, sx, 0.12, sz); // well fascia
  // columns with pairs of leaning oak fins (N kit, local y - 4.2)
  const fin = (x, z, sx) => { const xb = x + sx * 0.31, xt = x + sx * 0.74, y0 = -4.2, y1 = -0.7, t = sx * 0.08; N.hexa('oak', [[xb, y0, z - 0.175], [xb + t, y0, z - 0.175], [xb + t, y0, z + 0.175], [xb, y0, z + 0.175], [xt, y1, z - 0.175], [xt + t, y1, z - 0.175], [xt + t, y1, z + 0.175], [xt, y1, z + 0.175]]); };
  for (const x of [80, 87.6, 95.2, 102.8, 110.4, 118, 125.6, 133.2, 140.8]) for (const z of [310.5, 318.1, 325.6]) {
    Kd.column(x, z, { r: 0.3, y0: 0, y1: 3.5 }); Kd.collide(rectXZ(x - 0.55, z - 0.55, x + 0.55, z + 0.55), 0, 3.5);
    fin(x, z, 1); fin(x, z, -1);
  }
  // stacks: double-faced runs in the west bay, wall runs on the east
  for (const z of [301.0, 305.0, 314.3, 321.8]) { Kd.bookshelves([74.2, z], [79.0, z]); Kd.bookshelves([79.0, z], [74.2, z]); }
  Kd.bookshelves([142.8, 299.0], [142.8, 303.0]); Kd.bookshelves([142.8, 308.5], [142.8, 316.0]);
  Kd.studyTables({ x0: 99, z0: 311.6, x1: 116.6, z1: 317 }); Kd.studyTables({ x0: 122.2, z0: 311.6, x1: 134.5, z1: 317 });
  Kd.studyTables({ x0: 84, z0: 319.4, x1: 98.5, z1: 323.8 }); Kd.studyTables({ x0: 122, z0: 319.4, x1: 136, z1: 323.8 });
  // carrels along the light-well glass, between the south column line (none in front of the well door at x 107.4..109.4)
  const cols = [80, 87.6, 95.2, 102.8, 110.4, 118, 125.6, 133.2, 140.8];
  for (let i = 0; i + 1 < cols.length; i++) {
    if (cols[i] === 102.8) continue;
    const x0 = cols[i] + 0.75, x1 = cols[i + 1] - 0.75, n = Math.round((x1 - x0) / 1.5);
    Kd.box(Kd.buf('wood'), (x0 + x1) / 2, 0.74, 325.0, x1 - x0, 0.04, 0.7);
    for (let k = 0; k <= n; k++) Kd.box(Kd.buf('wood'), x0 + ((x1 - x0) * k) / n, 0.7, 325.0, 0.03, 1.4, 0.7);
    for (let k = 0; k < n; k++) { const cx = x0 + ((x1 - x0) * (k + 0.5)) / n; Kd.box(Kd.buf('fabric'), cx, 0.45, 324.35, 0.44, 0.06, 0.42); Kd.box(Kd.buf('fabric'), cx, 0.75, 324.12, 0.44, 0.55, 0.05); }
    Kd.collide(rectXZ(x0, 324.65, x1, 325.35), 0, 0.76, { surface: 'wood' });
  }
  Kd.loungeSeating(90, 304.5); Kd.loungeSeating(134, 303.2, { yaw: Math.PI });
  Kd.box(Kd.buf('wood'), 114, 0.55, 300.75, 4.0, 1.1, 1.2); Kd.box(Kd.buf('dark'), 114, 1.12, 300.75, 4.1, 0.04, 1.3); Kd.collide(rectXZ(112, 300.15, 116, 301.35), 0, 1.1, { surface: 'wood' }); // service desk
  for (const x of [82, 96, 110, 124, 138]) Kd.light(x, 2.7, 325.0, { color: 0xdcebff, intensity: 14, distance: 16 }); // daylight from the well
  Kd.interior(HALL, 0, 4.2);

  // ---------- sunken light well (State St side): brick walls to y -4.2, glazed north wall, parapets with 3-rail pipe railings ----------
  {
    const { x0, x1, z0, z1, y } = WELL, t = 0.35, PY = 0.45;
    const inner = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    for (let i = 0; i < 4; i++) {
      const a = inner[i], b = inner[(i + 1) % 4], W = frame(a, b), north = i === 0; // walls facing into the well
      const holes = north ? [{ u0: 1.5, u1: 34.2, y0: y + 0.6, y1: -0.8, dep: 0.03, glass: false }, { u0: 34.4, u1: 36.4, y0: y, y1: y + 2.6, dep: 0.03, glass: false }, { u0: 36.6, u1: 68.5, y0: y + 0.6, y1: -0.8, dep: 0.03, glass: false }] : [];
      N.fac('brick', W, y, 0, holes);
      N.wbox('brick', W, -t, W.L + t, 0, PY, -t, 0, 'b'); N.wbox('conc', W, -t, W.L + t, PY, PY + 0.08, -t - 0.03, 0.03, 'b');
      F.wbox('brick', W, -t, W.L + t, 0, PY, -t, 0, 'b');
    }
    fillPoly(N.b('conc'), inner, y, S.conc);
    for (const z of [z0 - t / 2, z1 + t / 2]) N.railing('rail', [[x0 - t / 2, z], [x1 + t / 2, z]], PY + 0.08, 1.0, 3, 0.025);
    for (const x of [x0 - t / 2, x1 + t / 2]) N.railing('rail', [[x, z0 - t / 2], [x, z1 + t / 2]], PY + 0.08, 1.0, 3, 0.025);
    for (let x = x0 + 4; x < x1 - 2; x += 9) { N.box('dark', x, y, z0 + 0.6, x + 1.4, y + 0.8, z0 + 1.4); wbox(x, BY + y, z0 + 0.6, x + 1.4, BY + y + 0.8, z0 + 1.4); } // planters on the well floor
    wbox(x0, BY + y - 0.3, 326.57, x1, BY + y, z1); // well floor
    wbox(x0 - t, BY + y - 0.3, z0 - t, x0, BY + PY + 1.1, z1 + t); wbox(x1, BY + y - 0.3, z0 - t, x1 + t, BY + PY + 1.1, z1 + t);
    wbox(x0 - t, BY + y - 0.3, z1, x1 + t, BY + PY + 1.1, z1 + t); wbox(x0 - t, BY, z0 - t, x1 + t, BY + PY + 1.1, z0);
  }
  // ---------- lawn deck over the library (the real roof is lawn): visual + collider at the module base ----------
  for (const [x0, z0, x1, z1] of LAWN) { fillPoly(R.b('grass'), rectXZ(x0, z0, x1, z1), 0.02, S.grass); wbox(x0, BY - 0.6, z0, x1, BY, z1, 'grass'); }
  for (const [w, pts] of WALKS) ribbon(R.b('conc'), pts, w, 0.06, S.conc);
  fillPoly(R.b('conc'), [[115.7, 312.8], [122.9, 312.8], [122.9, 315.4], [124.6, 315.4], [124.7, 316.4], [125.7, 317.7], [113.2, 317.6], [114.1, 316.2], [114.1, 315.5], [115.7, 315.4]], 0.055, S.conc);
  fillPoly(R.b('conc'), [[132.2, 300.7], [134.8, 300.7], [134.8, 298.4], [139.5, 297.6], [142.6, 298.6], [143.8, 301], [143.8, 305.6], [132.2, 305.6]], 0.05, S.conc); // east patio (top-down)
  // garden oval and mulch beds: ornamental trees and shrubs instead of grass tufts
  const shrub = (x, z, r, y) => { N.cyl('shrub', x, z, r * 0.6, r, y, y + r * 0.5, 7); N.cyl('shrub', x, z, r, 0.03, y + r * 0.5, y + r * 1.1, 7); };
  {
    const g = GARDEN; for (let i = 0; i < g.length; i++) { const W = frame(g[(i + 1) % g.length], g[i]); N.wbox('conc', W, -0.05, W.L + 0.05, 0, 0.28, -0.18, 0.0); }
    fillPoly(N.b('mulch'), g, 0.24, 0.3);
    N.tree('bark', 'leaf', 119.3, 319.1, 0.55, 'd', 0.24); wbox(119.15, BY, 318.95, 119.45, BY + 3, 319.25, 'wood');
    for (const [x, z] of [[116.6, 318.9], [121.9, 319.3]]) shrub(x, z, 0.45, 0.24);
  }
  for (const [cx, cz, rx, rz] of [[109.4, 318.0, 2.4, 1.5], [129.4, 318.3, 2.6, 1.6]]) {
    const ring = Array.from({ length: 14 }, (_, i) => [cx + rx * Math.cos((i / 14) * Math.PI * 2), cz + rz * Math.sin((i / 14) * Math.PI * 2)]);
    fillPoly(N.b('mulch'), ring, 0.08, 0.3);
    N.tree('bark', 'leaf', cx, cz, 0.7, 'd', 0.08); wbox(cx - 0.18, BY, cz - 0.18, cx + 0.18, BY + 3, cz + 0.18, 'wood');
    for (let k = 0; k < 3; k++) shrub(cx + rx * 0.6 * Math.cos(k * 2.1 + 0.4), cz + rz * 0.55 * Math.sin(k * 2.1 + 0.4), 0.5, 0.08);
  }
  // lawn canopy trees: deciduous shade trees and a few evergreens
  for (const [x, z, s, k] of [[100, 314, 1.25, 'd'], [138.5, 313.5, 1.2, 'd'], [99, 300.5, 1.15, 'd'], [140.5, 296.8, 1.0, 'd'], [84, 302, 1.0, 'e'], [79.5, 311, 1.1, 'd'], [150.5, 314, 1.0, 'e'], [88, 332.2, 1.2, 'd'], [150, 324.5, 1.15, 'd'], [66, 306, 1.0, 'e']]) {
    const y0 = x < 70 || x > 148 ? hAt(x, z) : 0;
    N.tree('bark', k === 'e' ? 'pine' : 'leaf', x, z, s, k, y0);
    F.cyl(k === 'e' ? 'pine' : 'leaf', x, z, 2.2 * s, 0.3, y0 + 2.5 * s, y0 + 7 * s, 6);
    wbox(x - 0.16, BY + y0 - 0.6, z - 0.16, x + 0.16, BY + y0 + 3, z + 0.16, 'wood');
  }
  // ---------- round court on State St: paved disc, curved brick seat wall, ring path (flattened to its own level) ----------
  {
    const { x, z, r } = COURT, n = 14, disc = Array.from({ length: 20 }, (_, i) => [x + r * Math.cos((i / 20) * Math.PI * 2), z + r * Math.sin((i / 20) * Math.PI * 2)]);
    fillPoly(R.b('conc'), disc, dyC + 0.07, S.conc);
    ribbon(R.b('conc'), RING, 1.8, dyC + 0.06, S.conc);
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI * (1.08 + (0.84 * i) / n), a1 = Math.PI * (1.08 + (0.84 * (i + 1)) / n), rr = r + 0.25;
      const W = frame([x + rr * Math.cos(a0), z + rr * Math.sin(a0)], [x + rr * Math.cos(a1), z + rr * Math.sin(a1)]);
      N.wbox('brick', W, 0, W.L, dyC, dyC + 0.48, -0.2, 0.2, 'b'); N.wbox('conc', W, -0.02, W.L + 0.02, dyC + 0.48, dyC + 0.55, -0.24, 0.24, 'b');
      solids.push({ poly: [P(W, 0, 0, -0.2), P(W, W.L, 0, -0.2), P(W, W.L, 0, 0.2), P(W, 0, 0, 0.2)].map((p) => [p[0], p[2]]), baseY: hc - 0.3, topY: hc + 0.55, surface: 'brick' });
    }
  }
  // ---------- lamps ----------
  for (const [x, z] of [[96, 323.6], [128, 323.6], [146.8, 300], [70, 342.6], [100, 343.4], [130, 344.2]]) {
    const y0 = z > 335 ? hAt(x, z) : 0; N.lamp(x, z, 'iron', 'lampglass', 3.9, y0); wbox(x - 0.18, BY + y0 - 0.6, z - 0.18, x + 0.18, BY + y0 + 3.5, z + 0.18, 'metal');
  }

  const ext = assemble('hicks-ext', R, N, F, C, FAR), U = Ku.finish(), D = Kd.finish();
  ext.group.position.y = BY;
  const group = new Group(); group.name = 'hicks'; group.add(ext.group, Ku.group, Kd.group);
  const stats = { ...ext.stats, tris: ext.stats.tris + U.tris + D.tris, trisInterior: U.tris + D.tris, lights: U.lights.length + D.lights.length };
  group.userData.stats = stats;
  return {
    id: 'hicks', group, footprints: [FP], replaces: ['way/158307900'], terrainAware: true,
    clear: [FP, PIT.map((p) => p.slice()), rectXZ(70, 295, 148, 334), rectXZ(COURT.x - 6, COURT.z - 6, COURT.x + 6, COURT.z + 6)],
    solids: [...solids, ...U.solids, ...D.solids], boxes: [...boxes, ...U.boxes, ...D.boxes],
    interiorBoxes: [...U.interiorBoxes, ...D.interiorBoxes], lights: [...U.lights, ...D.lights], navOpen: [...U.navOpen, ...D.navOpen], stats,
  };
}
