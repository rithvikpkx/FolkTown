// Winthrop E. Stone Hall (1954, built for Home Economics; Mrs. Stone's hall of the Purdue women's campus), east of Loeb
// Fountain on the west end of Memorial Mall. alt/dorms-sw helper central-a. Footprint: OSM way/117147178, an L of two
// three-storey wings (east wing along the mall, south wing on the State Street side) round a one-storey service block.
// Heights from USGS 3DEP LiDAR: wing eaves 12.5 m rising over about 4 m to a flat roof at 14.4 m; the service block 5.0 m with
// a penthouse to 7.4 m. Look from reference/alt/stone-hall (Purdue archive front, Flickr south front): orange-red brick,
// limestone water table, two-storey window strips in limestone surrounds with brick spandrels, a double limestone belt, small
// third-floor windows in limestone frames, a limestone cornice under a red clay-tile hip with a small overhang, and the
// entrance: a tall three-bay limestone frame with ribbed aluminium spandrels, double glass doors, six steps with rails and
// planters to a concrete forecourt with a red brick border. 1950s clear-aluminium windows with hopper lights.
// Stone sits mostly inside the memorial-mall module's drawn area, so this module has no `clear`: it draws the building, its
// steps, landings, the entrance forecourt and the foundation hedges only, and leaves walks, lawns and trees to the region and
// to memorial-mall.
import { makeKit, makeFace, fq, fBox, rBox, vCyl, fillPoly } from './lib/alt-dorms-sw-kit.js';
import { std } from './lib/common.js';
import { stairs } from './lib/alt-dorms-sw-es.js';
import { addMat, hipBand, alumWin, flutedTex, farBays, farHip, vent, downspout } from './lib/alt-dorms-sw-central-a.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/stone-hall.json';

const ID = 'stone-hall';
const C = [-111, 291];
// tall L (east wing + south wing) and the one-storey service block, from the OSM ring
const TALL = [[-101.8, 264.7], [-84.3, 264.3], [-83.1, 319.8], [-138.9, 320.9], [-139.2, 302.3], [-101.8, 301.6]];
const LOW = [[-114.9, 262.2], [-101.8, 261.9], [-101.8, 301.6], [-116.6, 301.8], [-116.7, 296.1], [-116.0, 296.0], [-116.1, 293.6], [-114.2, 293.5]];
const EWING = [[-101.8, 264.7], [-84.3, 264.3], [-83.1, 319.8], [-101.8, 320.1]];
const SWING = [[-139.2, 302.3], [-101.8, 301.6], [-101.8, 320.1], [-138.9, 320.9]];
const PENT = [[-112.6, 268.4], [-103.4, 268.3], [-103.4, 272.8], [-112.6, 272.9]];
const PAD = [[-140.5, 260.6], [-81.8, 260.6], [-81.8, 322.4], [-140.5, 322.4]];
// heights above the pad (m)
const H = { BASE: 0.95, G0: 1.6, G1: 3.85, SP1: 5.3, F21: 7.55, SUR0: 1.42, SUR1: 7.78, B10: 8.45, B11: 8.65, B20: 8.95, B21: 9.15, F30: 9.55, F31: 10.95, COR0: 11.7, EAVE: 12.5, TOP: 14.4, RUN: 4.0, OV: 0.5, LOW: 5.0, PENT: 7.4 };
const WS = 1.65, PITCH = 3.1, SW = 0.2; // window width, bay pitch, surround width

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(1954), { B, M } = K;
  M.brick.color.setRGB(0.8, 0.52, 0.45); // orange-red common bond (#a65340 in sun)
  M.lime.color.setRGB(0.93, 0.89, 0.8);
  addMat(K, 'fluted', std({ map: flutedTex(), roughness: 0.35, metalness: 0.55 }));
  addMat(K, 'louvre', std({ color: 0x9a9c98, roughness: 0.5, metalness: 0.4 }));
  const baseY = K.base(G, PAD);
  // ground floor interior from the FMS plan (tools/plans): ground-floor glass is veiled, the two entrances open
  const RK = roomkit(K, LAYOUT, { baseY });
  const faceOf = (ring, i) => makeFace(ring[i], ring[(i + 1) % ring.length], ring);
  const T = TALL.map((_, i) => faceOf(TALL, i)); // 0 N(east wing) 1 E 2 S 3 W(south wing) 4 N(south wing) 5 W(east wing)
  const BANDS = [[0, H.BASE, B.lime], [H.B10, H.B11, B.lime], [H.B20, H.B21, B.lime], [H.COR0, H.EAVE + 0.01, B.lime]];

  // two-storey strip: limestone surround, ground + second floor windows, recessed brick spandrel with a louvre
  const strip = (f, c, holes, { low = false } = {}) => {
    const a = c - WS / 2, b = c + WS / 2;
    if (low) { // only the second-floor light (wall above the service roof)
      holes.push([a - SW, H.SP1 - 0.15, b + SW, H.SUR1]);
      fBox(B.lime, f, a - SW, a, -0.02, 0.06, H.SP1 - 0.15, H.SUR1, 1 / 2.5); fBox(B.lime, f, b, b + SW, -0.02, 0.06, H.SP1 - 0.15, H.SUR1, 1 / 2.5);
      fBox(B.lime, f, a - SW, b + SW, -0.02, 0.06, H.F21, H.SUR1, 1 / 2.5); fBox(B.lime, f, a, b, -0.02, 0.08, H.SP1 - 0.15, H.SP1, 1 / 2.5);
      alumWin(K, f, a, H.SP1, b, H.F21, {});
      return;
    }
    holes.push([a - SW, H.SUR0, b + SW, H.SUR1]);
    fBox(B.lime, f, a - SW, a, -0.02, 0.06, H.SUR0, H.SUR1, 1 / 2.5); fBox(B.lime, f, b, b + SW, -0.02, 0.06, H.SUR0, H.SUR1, 1 / 2.5);
    fBox(B.lime, f, a - SW, b + SW, -0.02, 0.06, H.F21, H.SUR1, 1 / 2.5); fBox(B.lime, f, a - SW, b + SW, -0.02, 0.1, H.SUR0, H.G0, 1 / 2.5);
    fq(B.brick, f, a, H.G1, b, H.SP1, -0.05, 1 / 1.02, 1 / 1.02, H.G1); // spandrel, set back
    K.reveals(B.lime, f, a, H.G1, b, H.SP1, 0.05, 0);
    fBox(B.louvre, f, c - 0.3, c + 0.3, -0.06, -0.02, H.G1 + 0.55, H.G1 + 0.72, 1);
    alumWin(K, f, a, H.G0, b, H.G1, {}); alumWin(K, f, a, H.SP1, b, H.F21, {});
  };
  // third-floor window in a limestone frame
  const f3 = (f, c, holes) => {
    const a = c - WS / 2, b = c + WS / 2;
    holes.push([a, H.F30, b, H.F31]);
    for (const [p, q, y0, y1] of [[a - 0.16, a, H.F30 - 0.14, H.F31 + 0.14], [b, b + 0.16, H.F30 - 0.14, H.F31 + 0.14], [a, b, H.F31, H.F31 + 0.14], [a, b, H.F30 - 0.14, H.F30]]) fBox(B.lime, f, p, q, -0.02, 0.05, y0, y1, 1 / 2.5);
    alumWin(K, f, a, H.F30, b, H.F31, { hop: 0.38 });
  };
  // belts + cornice proud of the wall over s0..s1 (lower = from the water table; y0 = wall foot)
  const trim = (f, s0, s1, { y0 = 0 } = {}) => {
    if (y0 < H.BASE) fBox(B.lime, f, s0, s1, -0.02, 0.06, H.BASE - 0.1, H.BASE, 1 / 2.5);
    fBox(B.lime, f, s0 - 0.04, s1 + 0.04, -0.02, 0.05, H.B10, H.B11, 1 / 2.5); fBox(B.lime, f, s0 - 0.04, s1 + 0.04, -0.02, 0.05, H.B20, H.B21, 1 / 2.5);
    fBox(B.lime, f, s0 - 0.1, s1 + 0.1, -0.02, 0.1, H.COR0 + 0.35, H.EAVE - 0.18, 1 / 2.5);
    fBox(B.lime, f, s0 - 0.2, s1 + 0.2, -0.02, 0.22, H.EAVE - 0.18, H.EAVE, 1 / 2.5);
  };
  // a tall face: strips + F3 windows at centres cs, wall from y0 (service roof) or ground, gaps for entrances
  const tallFace = (f, cs, { y0 = 0, lowFrom = null, extra = [], skip = [] } = {}) => {
    const holes = [...extra];
    cs.forEach((c) => { if (skip.some(([p, q]) => c > p && c < q)) return; strip(f, c, holes, { low: y0 > 0 || (lowFrom && c > lowFrom[0] && c < lowFrom[1]) }); f3(f, c, holes); });
    if (y0 > 0) K.wall(B.brick, f, 0, f.L, y0, H.EAVE, holes, { bands: BANDS });
    else if (lowFrom) { K.wall(B.brick, f, 0, lowFrom[0], 0, H.EAVE, holes, { bands: BANDS }); K.wall(B.brick, f, lowFrom[0], lowFrom[1], H.LOW, H.EAVE, holes, { bands: BANDS }); K.wall(B.brick, f, lowFrom[1], f.L, 0, H.EAVE, holes, { bands: BANDS }); }
    else K.wall(B.brick, f, 0, f.L, 0, H.EAVE, holes, { bands: BANDS });
    trim(f, 0, f.L, { y0 });
  };
  const bays = (L, m = 1.6) => K.bays(0, L, PITCH, m, Math.round);

  // ---------------- entrance (south front, OSM walk x -101.5): three-bay limestone frame, aluminium spandrels, glass doors
  const fS = T[2], xe = -101.5, se = -83.1 - xe + 0.0; // face runs east -> west
  const FW = 4.1, ent = [se - FW, 0, se + FW, 8.1];
  RK.veil(() => {
  {
    const f = fS, o = -0.3, pw = 0.45, piw = 0.35, bw = (2 * FW - 2 * pw - 2 * piw) / 3;
    fBox(B.lime, f, se - FW, se - FW + pw, -0.02, 0.14, 0, 8.1, 1 / 2.5); fBox(B.lime, f, se + FW - pw, se + FW, -0.02, 0.14, 0, 8.1, 1 / 2.5);
    fBox(B.lime, f, se - FW, se + FW, -0.02, 0.14, H.SUR1 - 0.05, 8.1, 1 / 2.5);
    fBox(B.lime, f, se - FW - 0.08, se + FW + 0.08, -0.02, 0.2, 8.1, 8.25, 1 / 2.5);
    K.reveals(B.lime, f, se - FW + pw, 1.0, se + FW - pw, H.SUR1 - 0.05, -o, 0);
    fq(B.lime, f, se - FW + pw, 0, se + FW - pw, 1.0, o, 1 / 2.5, 1 / 2.5);
    for (let i = 0; i < 3; i++) {
      const a = se - FW + pw + i * (bw + piw), b = a + bw, m = (a + b) / 2;
      if (i < 2) fBox(B.lime, f, b, b + piw, o, 0.04, 1.0, H.SUR1 - 0.05, 1 / 2.5); // piers between the bays
      alumWin(K, f, a, H.SP1, b, H.SUR1 - 0.05, { dep: -o, rev: B.lime, hop: 0.28 });
      B.fluted.q(f.P(a, H.G1, o), f.P(b, H.G1, o), f.P(b, H.SP1, o), f.P(a, H.SP1, o), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      fq(B.alum, f, a, H.G1 - 0.06, b, H.G1, o + 0.03); fq(B.alum, f, a, H.SP1, b, H.SP1 + 0.06, o + 0.03);
      if (i === 1) { // double glass doors with a transom
        const d0 = m - 0.92, d1 = m + 0.92, dt = 3.25;
        K.glassQ(f, a, 1.0, d0, H.G1 - 0.06, o - 0.01, 2); K.glassQ(f, d1, 1.0, b, H.G1 - 0.06, o - 0.01, 2);
        RK.hide(() => { for (const [p, q] of [[d0, m - 0.01], [m + 0.01, d1]]) { fq(B.alum, f, p, 1.0, q, dt, o + 0.02); K.glassQ(f, p + 0.1, 1.15, q - 0.1, dt - 0.1, o + 0.025, 6); fBox(B.steel, f, (p < m ? q - 0.12 : p + 0.06), (p < m ? q - 0.06 : p + 0.12), o + 0.03, o + 0.1, 1.9, 2.5, 1); } }, ['alum', 'glass', 'steel']);
        RK.door(f, d0, d1, { y0: 1.0, y1: dt, o: -o });
        K.glassQ(f, d0, dt + 0.06, d1, H.G1 - 0.06, o + 0.02, 3); fq(B.alum, f, d0, dt, d1, dt + 0.06, o + 0.03);
        for (const s of [d0, d1]) fq(B.alum, f, s - 0.04, 1.0, s + 0.04, H.G1, o + 0.035);
        B.ifloor.q(f.P(d0, 1.01, 0), f.P(d1, 1.01, 0), f.P(d1, 1.01, o), f.P(d0, 1.01, o), 0.5, 0.5);
      } else { K.glassQ(f, a, 1.0, b, H.G1 - 0.06, o, 5); fq(B.alum, f, a, 1.6, b, 1.66, o + 0.03); }
      fq(B.alum, f, a, 1.0, a + 0.05, H.SUR1 - 0.05, o + 0.03); fq(B.alum, f, b - 0.05, 1.0, b, H.SUR1 - 0.05, o + 0.03);
    }
    // limestone landing the width of the frame, six steps down the middle with four rails, two planters at the foot
    fBox(B.lime, f, se - FW - 0.2, se + FW + 0.2, -0.05, 1.7, -0.3, 1.0, 1 / 2.5);
    stairs(K, f, se - 2.5, se + 2.5, 1.7, 6, { rise: 1.0 / 6, run: 0.33, rails: [se - 2.3, se - 0.75, se + 0.75, se + 2.3] });
    RK.steps(f, se - FW - 0.2, se + FW + 0.2, 1.7, 1, 1.0, 0); RK.steps(f, se - 2.5, se + 2.5, 1.7, 6, 1.0 / 6, 0.33);
    for (const s of [se - 3.3, se + 3.3]) { const p = f.P(s, 0, 2.6); rBox(B.pre, p[0], p[2], 0.55, 0.35, 0, 0, 0.55, 1); rBox(B.mulch, p[0], p[2], 0.48, 0.28, 0, 0.55, 0.57, 1); for (const d of [-0.25, 0, 0.25]) vCyl(B.shrub2, p[0] + d, p[2], 0.16, 0.57, 0.8, 6, undefined, 0.05); }
  }

  // ---------------- tall wing faces
  // south front: bays east of the frame (four) and west of it (ten), 3.1 m apart from the frame edges
  {
    const cs = [], f = fS;
    for (let k = 0, s = se - FW - 1.5; s > 2.0; k++, s -= PITCH) cs.push(s);
    for (let s = se + FW + 1.5; s < f.L - 2.0; s += PITCH) cs.push(s);
    const holes = [ent];
    // third-floor windows over the frame bays
    const pw = 0.45, piw = 0.35, bw = (2 * FW - 2 * pw - 2 * piw) / 3;
    for (let i = 0; i < 3; i++) { const a = se - FW + pw + i * (bw + piw); f3(f, a + bw / 2, holes); }
    tallFace(f, cs, { extra: holes });
    for (const s of [1.0, f.L - 1.0]) downspout(K, f, s, H.EAVE - 0.2, 0.12, B.alum);
  }
  // east side along the mall: bays with a limestone-framed door at the OSM entrance (z 311)
  {
    const f = T[1], sd = 311 - 264.3 + 0.0, holes = [];
    const cs = bays(f.L).filter((c) => Math.abs(c - sd) > 1.9);
    // door: limestone frame, glass pair + transom at the ground-floor level, five steps out to the mall walk
    const a = sd - 1.0, b = sd + 1.0, y0 = 0.85, yt = 3.75;
    holes.push([a - 0.35, 0, b + 0.35, yt + 0.5]);
    fBox(B.lime, f, a - 0.35, a, -0.02, 0.12, 0, yt + 0.5, 1 / 2.5); fBox(B.lime, f, b, b + 0.35, -0.02, 0.12, 0, yt + 0.5, 1 / 2.5); fBox(B.lime, f, a - 0.45, b + 0.45, -0.02, 0.18, yt, yt + 0.5, 1 / 2.5);
    fq(B.lime, f, a, 0, b, y0, -0.25, 1 / 2.5, 1 / 2.5); K.reveals(B.lime, f, a, y0, b, yt, 0.25, 0);
    RK.hide(() => { for (const [p, q] of [[a, sd - 0.01], [sd + 0.01, b]]) { fq(B.alum, f, p, y0, q, yt - 0.7, -0.24); K.glassQ(f, p + 0.1, y0 + 0.15, q - 0.1, yt - 0.8, -0.235, 6); } }, ['alum', 'glass']);
    RK.door(f, a, b, { y0, y1: yt - 0.7, o: 0.25 });
    K.glassQ(f, a, yt - 0.64, b, yt, -0.25, 3); fq(B.alum, f, a, yt - 0.7, b, yt - 0.64, -0.23);
    stairs(K, f, a - 0.4, b + 0.4, 1.4, 5, { rise: 0.17, run: 0.32, rails: [a - 0.25, b + 0.25] });
    RK.steps(f, a - 0.4, b + 0.4, 1.4, 5, 0.17, 0.32);
    tallFace(f, cs, { extra: holes });
    for (const s of [1.0, f.L - 1.0, f.L / 2]) downspout(K, f, s, H.EAVE - 0.2, 0.12, B.alum);
  }
  // north end of the east wing, west end of the south wing (5 + 5 bays)
  tallFace(T[0], bays(T[0].L, 1.4));
  tallFace(T[3], bays(T[3].L, 1.4));
  // courtyard faces over the service block
  {
    const f = T[4], lo = [-116.6 + 139.2, f.L + 0.01];
    tallFace(f, bays(f.L, 1.4), { lowFrom: lo });
    tallFace(T[5], bays(T[5].L, 1.4), { y0: H.LOW });
  }
  // hip roof: red clay tile, small boxed limestone eave, flat membrane centre, exhaust stacks + vents
  hipBand(K, TALL, H.EAVE, H.TOP, H.RUN, { ov: H.OV, soffit: B.lime, sk: 2.5, fascia: B.lime, gut: B.alum });
  vCyl(B.steel, -131.5, 311.3, 0.22, H.TOP, H.TOP + 3.2, 10); vCyl(B.steel, -131.5, 311.3, 0.3, H.TOP + 3.2, H.TOP + 3.35, 10);
  vCyl(B.steel, -125.4, 311.6, 0.16, H.TOP, H.TOP + 1.6, 8); vCyl(B.steel, -92.6, 270.8, 0.18, H.TOP, H.TOP + 1.8, 8);
  for (const [x, z] of [[-92.4, 285], [-92.6, 300], [-110, 311], [-120, 311.2], [-92.8, 312]]) vent(K, x, z, H.TOP);
  K.rtu(-93, 293, 2.4, 1.6, 1.1, H.TOP); K.rtu(-117, 311.4, 2.2, 1.6, 1.0, H.TOP);

  // ---------------- one-storey service block: brick, limestone water table + coping, windows, doors, a brick penthouse
  {
    const LB = [[0, H.BASE, B.lime], [H.LOW - 0.35, H.LOW + 0.01, B.lime]];
    const n = LOW.length;
    for (let i = 0; i < n; i++) {
      const f = faceOf(LOW, i);
      if (i === 2) continue; // hidden under the south wing
      const sMax = i === 1 ? 2.8 : f.L; // east edge: only the 2.8 m stub north of the east wing is exposed
      const holes = [];
      if (i === 7 || i === 0) {
        const cs = K.bays(0, sMax, PITCH, 1.4, Math.round);
        cs.forEach((c, k) => {
          if ((i === 7 && k === 4) || (i === 0 && k === 1)) { // service door, flush steel pair with a limestone head + steps
            holes.push([c - 0.95, 0, c + 0.95, 3.0]); fq(B.alum, f, c - 0.9, 0.5, c + 0.9, 2.95, -0.2); fq(B.dark, f, c - 0.01, 0.5, c + 0.01, 2.95, -0.19);
            K.reveals(B.lime, f, c - 0.95, 0.5, c + 0.95, 3.0, 0.2, 0); fq(B.lime, f, c - 0.95, 0, c + 0.95, 0.5, -0.2, 1 / 2.5, 1 / 2.5);
            fBox(B.lime, f, c - 1.15, c + 1.15, -0.02, 0.12, 3.0, 3.3, 1 / 2.5); stairs(K, f, c - 1.1, c + 1.1, 1.2, 3, { rise: 0.17, run: 0.32 });
            return;
          }
          holes.push([c - WS / 2, H.G0, c + WS / 2, H.G1]); alumWin(K, f, c - WS / 2, H.G0, c + WS / 2, H.G1, { sill: B.lime });
        });
      }
      K.wall(B.brick, f, 0, sMax, 0, H.LOW, holes, { bands: LB });
      fBox(B.lime, f, 0, sMax, -0.02, 0.06, H.BASE - 0.1, H.BASE, 1 / 2.5);
    }
    K.roof(LOW, H.LOW - 0.45, { ph: 0.45, cope: B.lime, wallBuf: B.brick });
    K.prism(B.brick, PENT, H.LOW - 0.45, H.PENT, B.roof);
    for (let i = 0; i < 4; i++) { const f = faceOf(PENT, i); fBox(B.lime, f, 0, f.L, -0.02, 0.08, H.PENT - 0.25, H.PENT + 0.05, 1 / 2.5); if (i === 2) { fq(B.louvre, f, f.L / 2 - 1.2, H.LOW, f.L / 2 + 1.2, H.LOW + 1.3, 0.01); } }
    K.rtu(-108.2, 282, 2.4, 1.8, 1.1, H.LOW - 0.45); K.rtu(-108.4, 292, 2.0, 1.6, 1.0, H.LOW - 0.45);
    for (const [x, z] of [[-111.5, 277], [-105, 287], [-110.5, 297]]) vent(K, x, z, H.LOW - 0.45);
  }
  });

  // ---------------- entrance forecourt (concrete with a red brick border, archive photo) + foundation hedges
  {
    const z0 = 320.1 + 1.7 + 5 * 0.33, z1 = 330.6, x0 = xe - 4.6, x1 = xe + 4.6, bw = 0.55;
    fillPoly(B.conc, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.075, 0.33);
    for (const r of [[[x0 + 0.5, z0 + 0.4], [x1 - 0.5, z0 + 0.4], [x1 - 0.5, z0 + 0.4 + bw], [x0 + 0.5, z0 + 0.4 + bw]], [[x0 + 0.5, z1 - 0.5 - bw], [x1 - 0.5, z1 - 0.5 - bw], [x1 - 0.5, z1 - 0.5], [x0 + 0.5, z1 - 0.5]], [[x0 + 0.5, z0 + 0.4], [x0 + 0.5 + bw, z0 + 0.4], [x0 + 0.5 + bw, z1 - 0.5], [x0 + 0.5, z1 - 0.5]], [[x1 - 0.5 - bw, z0 + 0.4], [x1 - 0.5, z0 + 0.4], [x1 - 0.5, z1 - 0.5], [x1 - 0.5 - bw, z1 - 0.5]]]) fillPoly(B.pav, r, 0.085, 1 / 2.4);
    // big clipped yews and low junipers along the south front (both sides of the entrance) and the mall side
    const yew = (pts, w = 1.6, h = 1.35) => { K.bed(pts, w + 0.6, 0.05); K.shrubRow(pts, w, 0.9, 0.62); void h; };
    yew([[xe - 4.9, 322.0], [-108.5, 322.1]]); yew([[-112.5, 322.2], [-137.5, 322.6]], 1.2);
    yew([[xe + 4.9, 321.8], [-84.6, 321.6]]);
    yew([[-82.0, 266.5], [-81.8, 307.8]], 1.1); yew([[-81.6, 314.3], [-81.5, 318.8]], 1.1);
  }

  // ---------------- far LOD
  const RW = [[H.G0, H.G1], [H.SP1, H.F21], [H.F30, H.F31]], LBC = '#d8cfbb';
  const spec = { wall: '#9a4e3e', bay: PITCH, H: H.EAVE, ww: WS, rows: RW, frame: LBC, bands: [[0, H.BASE, LBC], [H.B10, H.B11, LBC], [H.B20, H.B21, LBC], [H.COR0, H.EAVE, LBC]] };
  for (let i = 0; i < 6; i++) { const f = T[i]; farBays(K, 'st', spec, f, 0, f.L, f.L / 2 + PITCH / 2, 0.02, i === 5 ? H.LOW : 0); }
  farHip(K, TALL, H.EAVE, H.TOP, H.RUN, H.OV, '#8a4636');
  const flow = K.farMat('fstlow', std({ color: 0x9a4e3e, roughness: 0.9 }));
  for (let i = 0; i < LOW.length; i++) { if (i === 2) continue; const f = faceOf(LOW, i); fq(flow, f, 0, 0, i === 1 ? 2.8 : f.L, H.LOW, 0.02); }
  fillPoly(K.farMat('roof', M.roof), LOW, H.LOW, 0.3); K.farPrism('fstpent', { wall: '#9a4e3e', wins: [] }, PENT, H.LOW, H.PENT, 3, H.PENT - H.LOW);

  const view = { x: -96, z: 352, yaw: 0.1 };
  // EWING, SWING and LOW: the room-kit's skin, floor and upper-storey colliders; the penthouse sits on the service roof
  const h = K.finish({ id: ID, G, baseY, pad: PAD, C, FAR: 280, solids: [], view, replaces: ['way/117147178'] });
  h.solids.push({ poly: PENT, baseY: baseY + H.LOW - 0.45, topY: baseY + H.PENT, surface: 'concrete' });
  return RK.finish(h, { covers: [EWING, SWING, LOW] });
}
