// Mary L. Matthews Hall (1922-23, the Home Economics Building; renamed 1976), west end of Memorial Mall. alt/dorms-sw
// helper central-a. Footprint: OSM way/117147172 (main block + north annex), heights from USGS 3DEP LiDAR (eave lip 14.0 m,
// flat roof centre 17.7 m about 6 m in from the walls, annex 10.1 m, penthouse 13.2 m). Look from reference/alt/matthews:
// dark red-brown brick, limestone water table, carved frieze belt over the ground floor, sill course under the top floor,
// paired casements with taupe frames, flat brick arches over the second floor, deep coffered eave under a red clay-tile hip
// roof, limestone portico in antis (four columns, three lattice door pairs) on the State Street end, a second portico with a
// tall round-headed stair window on the east side.

import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/matthews.json';
import {
  addMat,
  archWindow,
  clipLine,
  cofferTex,
  downspout,
  farBays,
  farHip,
  friezeTex,
  hipBand,
  ironFence,
  lantern,
  latticeDoorTex,
  sashes,
  vent,
} from './lib/alt-dorms-sw-central-a.js';
import SITE from './lib/alt-dorms-sw-central-a-site-mt.js';
import { stairs } from './lib/alt-dorms-sw-es.js';
import {
  fBox,
  fillPoly,
  fq,
  fRevS,
  fRevY,
  inPoly,
  makeFace,
  makeKit,
  rBox,
  vCyl,
} from './lib/alt-dorms-sw-kit.js';
import { std } from './lib/common.js';

const ID = 'matthews';
const C = [-196, 283];
const PAD = [
  [-213.4, 238.2],
  [-178.7, 238.2],
  [-178.7, 337.6],
  [-213.4, 337.6],
];
const MAIN = [
  [-208.8, 262.4],
  [-182.9, 262.1],
  [-182.6, 320.7],
  [-208.4, 320.8],
];
const ANNEX = [
  [-204.1, 244.4],
  [-187.8, 244.3],
  [-187.7, 262.2],
  [-204.0, 262.4],
];
// heights above the pad (m)
const H = {
  BASE: 1.0,
  G0: 1.35,
  G1: 3.65,
  BELT0: 4.25,
  BELT1: 4.85,
  F20: 5.5,
  F21: 8.55,
  SILL0: 9.55,
  SILL1: 9.8,
  F31: 12.4,
  COR0: 12.95,
  COR1: 13.5,
  TOPW: 13.76,
  EAVE: 14.45,
  TOP: 17.7,
  RUN: 6,
  OV: 1.3,
  ANNEX: 10.1,
};
const WW = 1.62; // paired casement width

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(1923),
    { B, M } = K;
  M.brick.color.setRGB(0.6, 0.36, 0.32); // dark red-brown (#7a3b30 in sun)
  M.brickD.color.setRGB(0.56, 0.32, 0.27);
  M.lime.color.setRGB(0.95, 0.92, 0.84);
  addMat(K, 'taupe', std({ color: 0x8a8373, roughness: 0.55, metalness: 0.15 }));
  addMat(K, 'copper', std({ color: 0x5e8c78, roughness: 0.5, metalness: 0.35 })); // patinated ventilators
  addMat(K, 'leader', std({ color: 0x4a3a2e, roughness: 0.5, metalness: 0.45 })); // dark bronze gutters + downspouts (photo 01)
  addMat(K, 'rafter', std({ color: 0x4a3326, roughness: 0.75 })); // dark-stained rafter tails
  addMat(K, 'coffer', std({ map: cofferTex(), roughness: 0.8 }));
  addMat(K, 'latdoor', std({ map: latticeDoorTex(), roughness: 0.4, metalness: 0.4 }));
  addMat(K, 'frieze', std({ map: friezeTex(), roughness: 0.85 }));
  const baseY = K.base(G, PAD);
  // ground floor interior from the FMS plan (tools/plans): ground-floor glass is veiled, the doors open
  const RK = roomkit(K, LAYOUT, { baseY });

  const faceOf = (ring, i) => makeFace(ring[i], ring[(i + 1) % ring.length], ring);
  const fN = faceOf(MAIN, 0),
    fE = faceOf(MAIN, 1),
    fS = faceOf(MAIN, 2),
    fW = faceOf(MAIN, 3);
  const aN = faceOf(ANNEX, 0),
    aE = faceOf(ANNEX, 1),
    aW = faceOf(ANNEX, 3);
  const BANDS = [
    [0, H.BASE, B.lime],
    [H.BELT0, H.BELT1, B.lime],
    [H.SILL0, H.SILL1, B.lime],
    [H.COR0, H.TOPW + 0.01, B.lime],
  ];
  const ROWS = { g: [H.G0, H.G1], 2: [H.F20, H.F21], 3: [H.SILL1, H.F31] };

  // one paired casement with its muntins, sill and (second floor) flat brick arch
  const win = (f, c, r) => {
    const [y0, y1] = ROWS[r],
      a = c - WW / 2,
      b = c + WW / 2;
    K.window(f, a, y0, b, y1, {
      dep: 0.2,
      rev: B.brick,
      fr: B.taupe,
      nm: 1,
      tr: y0 + (y1 - y0) * 0.7,
      sill: r === '3' ? null : B.lime,
    });
    sashes(K, f, a, y0, b, y1, {
      dep: 0.2,
      nx: 4,
      ny: r === 'g' ? 3 : 4,
      buf: B.taupe,
      meet: false,
    });
    if (r === '2') fBox(B.brickD, f, a - 0.22, b + 0.22, -0.005, 0.025, y1, y1 + 0.4, 1 / 1.02);
  };
  // belts proud of the wall over s0..s1 (with gaps)
  const belts = (f, s0, s1, { gaps = [], top = true, lower = true } = {}) => {
    const spans = (y0, y1, fn) => {
      let s = s0;
      for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
        if (g0 > s) fn(s, Math.min(g0, s1), y0, y1);
        s = Math.max(s, g1);
      }
      if (s < s1) fn(s, s1, y0, y1);
    };
    if (lower) {
      spans(H.BASE - 0.12, H.BASE + 0.02, (a, b, y0, y1) =>
        fBox(B.lime, f, a, b, -0.02, 0.07, y0, y1, 1 / 2.5),
      ); // water table cap
      spans(H.BELT0, H.BELT1, (a, b, y0, y1) => {
        fBox(B.lime, f, a, b, -0.02, 0.1, y0, y1, 1 / 2.5);
        fq(B.frieze, f, a, y0 + 0.12, b, y1 - 0.1, 0.101, 1 / 4.8, 1 / (y1 - y0 - 0.22), y0 + 0.12);
        fBox(B.lime, f, a, b, -0.02, 0.16, y1 - 0.08, y1, 1 / 2.5);
      });
    }
    spans(H.SILL0, H.SILL1, (a, b, y0, y1) => fBox(B.lime, f, a, b, -0.02, 0.09, y0, y1, 1 / 2.5));
    if (top) {
      fBox(B.lime, f, s0, s1, -0.02, 0.1, H.COR0, H.COR0 + 0.28, 1 / 2.5);
      fBox(B.lime, f, s0, s1, -0.02, 0.2, H.COR0 + 0.28, H.COR1, 1 / 2.5);
      fq(
        B.frieze,
        f,
        s0,
        H.COR0 + 0.04,
        s1,
        H.COR0 + 0.26,
        0.101,
        1 / 4.8,
        1 / 0.22,
        H.COR0 + 0.04,
      );
    }
  };

  // limestone portico in antis: piers, round columns between door bays, entablature with a frieze, recessed lattice doors
  const portico = (f, c, { half, open, cols, h = 3.55, rec = 1.3, proj = 0.45, sign = null }) => {
    const ent = H.BELT0 - h;
    fBox(B.lime, f, c - half, c - open, -0.02, proj, 0, h, 1 / 2.5);
    fBox(B.lime, f, c + open, c + half, -0.02, proj, 0, h, 1 / 2.5);
    for (const s of [c - open - 0.32, c + open + 0.32]) {
      // engaged column faces on the piers
      const p = f.P(s, 0, proj + 0.05);
      vCyl(B.lime, p[0], p[2], 0.26, 0.35, h - 0.35, 12);
      rBox(B.lime, p[0], p[2], 0.34, 0.34, 0, h - 0.35, h, 1);
      rBox(B.lime, p[0], p[2], 0.34, 0.34, 0, 0, 0.35, 1);
    }
    const cw = 0.52,
      dw = (2 * open - cols * cw) / (cols + 1),
      doorsC = [];
    for (let i = 0; i <= cols; i++) doorsC.push(c - open + dw * (i + 0.5) + cw * i);
    for (let i = 0; i < cols; i++) {
      const s = c - open + dw * (i + 1) + cw * (i + 0.5),
        p = f.P(s, 0, proj * 0.45);
      vCyl(B.lime, p[0], p[2], 0.25, 0.35, h - 0.38, 14, undefined, 0.22);
      rBox(B.lime, p[0], p[2], 0.33, 0.33, 0, 0, 0.35, 1);
      vCyl(B.lime, p[0], p[2], 0.3, h - 0.38, h - 0.14, 12, undefined, 0.24);
      rBox(B.lime, p[0], p[2], 0.36, 0.36, 0, h - 0.14, h, 1);
    }
    fBox(B.lime, f, c - half - 0.08, c + half + 0.08, -0.02, proj + 0.06, h, h + ent, 1 / 2.5);
    fq(
      B.frieze,
      f,
      c - half + 0.2,
      h + 0.18,
      c + half - 0.2,
      h + ent - 0.22,
      proj + 0.061,
      1 / 4.8,
      1 / (ent - 0.4),
      h + 0.18,
    );
    // recess: floor, coffered stone ceiling, side reveals, back wall with doors + transoms
    B.conc.q(
      f.P(c - open, 0.03, proj),
      f.P(c + open, 0.03, proj),
      f.P(c + open, 0.03, -rec),
      f.P(c - open, 0.03, -rec),
      0.33,
      0.33,
    );
    fRevY(B.lime, f, c - open, c + open, h, proj, -rec, 1 / 2.5);
    fRevS(B.lime, f, c - open, 0, h, 0, -rec, 1 / 2.5);
    fRevS(B.lime, f, c + open, 0, h, 0, -rec, 1 / 2.5);
    const dh = 3.05,
      holes = doorsC.map((d) => [d - dw / 2 + 0.12, 0, d + dw / 2 - 0.12, dh]);
    K.wall(B.lime, f, c - open, c + open, 0, h, holes, { o: -rec });
    RK.recess(f, c - open, c + open, rec);
    for (const [a, , b] of holes) {
      const m = (a + b) / 2;
      RK.hide(() => {
        for (const [p, q] of [
          [a, m - 0.02],
          [m + 0.02, b],
        ])
          B.latdoor.q(
            f.P(p, 0.02, -rec - 0.08),
            f.P(q, 0.02, -rec - 0.08),
            f.P(q, dh - 0.02, -rec - 0.08),
            f.P(p, dh - 0.02, -rec - 0.08),
            1,
            1,
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ],
          );
        fBox(B.steel, f, m - 0.2, m - 0.06, -rec - 0.08, -rec - 0.02, 1.0, 1.4, 1);
        fBox(B.steel, f, m + 0.06, m + 0.2, -rec - 0.08, -rec - 0.02, 1.0, 1.4, 1);
      }, ['latdoor', 'steel']);
      RK.door(f, a, b, { y0: 0.02, y1: dh - 0.02, o: rec + 0.08 });
      K.reveals(B.lime, f, a, 0.02, b, dh, 0.08, -rec);
    }
    lantern(K, f, c - open - 0.75, 2.7, proj);
    lantern(K, f, c + open + 0.75, 2.7, proj);
    if (sign)
      K.sign(f, doorsC[Math.floor(doorsC.length / 2)], 2.62, sign, 0.12, {
        o: -rec - 0.07,
        color: '#d8c890',
        font: 'Helvetica, Arial, sans-serif',
        spacing: 0.06,
      });
    return [c - open, 0, c + open, h];
  };
  // simple limestone-framed side door (single leaf pair, transom)
  const sideDoor = (f, c, y0 = 0, w = 1.9) => {
    const a = c - w / 2,
      b = c + w / 2,
      top = y0 + 2.9;
    fBox(B.lime, f, a - 0.3, a, -0.02, 0.12, y0, top + 0.35, 1 / 2.5);
    fBox(B.lime, f, b, b + 0.3, -0.02, 0.12, y0, top + 0.35, 1 / 2.5);
    fBox(B.lime, f, a - 0.4, b + 0.4, -0.02, 0.18, top + 0.35, top + 0.7, 1 / 2.5);
    K.reveals(B.lime, f, a, y0, b, top + 0.35, 0.3);
    RK.hide(() => {
      for (const [p, q] of [
        [a, c - 0.02],
        [c + 0.02, b],
      ])
        B.latdoor.q(
          f.P(p, y0 + 0.02, -0.3),
          f.P(q, y0 + 0.02, -0.3),
          f.P(q, top - 0.4, -0.3),
          f.P(p, top - 0.4, -0.3),
          1,
          1,
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
        );
    }, ['latdoor']);
    RK.door(f, a, b, { y0: y0 + 0.02, y1: top - 0.4, o: 0.3 });
    K.glassQ(f, a, top - 0.35, b, top + 0.33, -0.3, 2);
    fq(B.taupe, f, a, top - 0.4, b, top - 0.33, -0.28);
    return [a - 0.3, y0, b + 0.3, top + 0.7];
  };

  // ---------------- main block walls
  RK.veil(() => {
    const bayC = (c0, step, ks) => ks.map((k) => c0 + k * step);
    // south (State Street) end: five bays, portico over the middle three at the ground floor
    {
      const f = fS,
        cs = bayC(f.L / 2, 4.75, [-2, -1, 0, 1, 2]),
        holes = [];
      const por = portico(f, f.L / 2, { half: 4.85, open: 3.55, cols: 2, sign: 'Matthews Hall' });
      holes.push(por);
      cs.forEach((c, i) => {
        for (const r of ['g', '2', '3']) {
          if (r === 'g' && i > 0 && i < 4) continue;
          holes.push([c - WW / 2, ...[ROWS[r][0]], c + WW / 2, ROWS[r][1]]);
          win(f, c, r);
        }
      });
      K.wall(B.brick, f, 0, f.L, 0, H.TOPW, holes, { bands: BANDS });
      belts(f, 0, f.L, { gaps: [[f.L / 2 - 4.93, f.L / 2 + 4.93]] });
      fBox(
        B.lime,
        f,
        f.L / 2 - 4.93,
        f.L / 2 + 4.93,
        -0.02,
        0.16,
        H.BELT1 - 0.08,
        H.BELT1,
        1 / 2.5,
      );
      for (const s of [cs[0] + 2.4, cs[4] - 2.4]) downspout(K, f, s, H.COR1, 0.12, B.leader);
    }
    // east side: twelve bays round the entrance (OSM entrance node z 293.4), portico + round-headed stair window
    {
      const f = fE,
        ce = 293.4 - 262.1,
        cs = bayC(ce, 4.5, [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]),
        holes = [];
      holes.push(portico(f, ce, { half: 3.7, open: 2.75, cols: 2 }));
      const AW = 2.7,
        AS = 11.0;
      holes.push([ce - AW / 2, H.F20, ce + AW / 2, AS + AW / 2]);
      archWindow(K, f, ce - AW / 2, ce + AW / 2, H.F20, AS, { dep: 0.22, fr: B.taupe });
      holes.push(sideDoor(f, cs[1]));
      cs.forEach((c, i) => {
        for (const r of ['g', '2', '3']) {
          if (i === 6) continue;
          if (i === 1 && r === 'g') continue;
          holes.push([c - WW / 2, ROWS[r][0], c + WW / 2, ROWS[r][1]]);
          win(f, c, r);
        }
      });
      K.wall(B.brick, f, 0, f.L, 0, H.TOPW, holes, {
        bands: BANDS.filter((b) => b[0] !== H.SILL0),
      });
      // sill course broken by the arch window (drawn as part of the wall elsewhere)
      K.wall(B.lime, f, 0, f.L, H.SILL0, H.SILL1, [[ce - AW / 2, H.SILL0, ce + AW / 2, H.SILL1]], {
        o: 0.001,
      });
      belts(f, 0, f.L, {
        gaps: [
          [ce - 3.78, ce + 3.78],
          [cs[1] - 1.35, cs[1] + 1.35],
        ],
      });
      fBox(B.lime, f, ce - 3.78, ce + 3.78, -0.02, 0.16, H.BELT1 - 0.08, H.BELT1, 1 / 2.5);
      for (const s of [cs[3] + 2.25, cs[8] + 2.25]) downspout(K, f, s, H.COR1, 0.12, B.leader);
    }
    // west side (University Street): twelve plain bays, a side door in bay 6 (the FMS plan's west exit, z 294.7)
    {
      const f = fW,
        cs = bayC(f.L / 2, 4.5, [-5.5, -4.5, -3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5, 4.5, 5.5]),
        holes = [];
      holes.push(sideDoor(f, cs[5]));
      cs.forEach((c, i) => {
        for (const r of ['g', '2', '3']) {
          if (i === 5 && r === 'g') continue;
          holes.push([c - WW / 2, ROWS[r][0], c + WW / 2, ROWS[r][1]]);
          win(f, c, r);
        }
      });
      K.wall(B.brick, f, 0, f.L, 0, H.TOPW, holes, { bands: BANDS });
      belts(f, 0, f.L, { gaps: [[cs[5] - 1.35, cs[5] + 1.35]] });
      for (const s of [cs[2] + 2.25, cs[8] + 2.25]) downspout(K, f, s, H.COR1, 0.12, B.leader);
    }
    // north end: the annex covers x -204..-187.7 up to its parapet
    {
      const f = fN,
        cs = bayC(f.L / 2, 4.75, [-2, -1, 0, 1, 2]),
        a0 = 4.75,
        a1 = 21.15,
        holes = [];
      for (const i of [0, 4])
        for (const r of ['g', '2', '3']) {
          holes.push([cs[i] - WW / 2, ROWS[r][0], cs[i] + WW / 2, ROWS[r][1]]);
          win(f, cs[i], r);
        }
      K.wall(B.brick, f, 0, a0, 0, H.TOPW, holes, { bands: BANDS });
      K.wall(B.brick, f, a1, f.L, 0, H.TOPW, holes, { bands: BANDS });
      K.wall(B.brick, f, a0, a1, H.ANNEX - 0.1, H.TOPW, [], { bands: BANDS });
      belts(f, 0, a0);
      belts(f, a1, f.L);
      belts(f, a0, a1, { lower: false, top: false });
      belts(f, a0, a1, {
        lower: false,
        top: true,
        gaps: [
          [0, a0],
          [a1, f.L],
        ],
      });
    }
    // roof: clay tile hip with the deep coffered eave, flat membrane centre, copper ventilators, skylight
    const inner = hipBand(K, MAIN, H.EAVE, H.TOP, H.RUN, {
      ov: H.OV,
      soffit: B.coffer,
      sk: 0.9,
      fascia: B.lime,
      gut: B.leader,
    });
    // rafter tails under the soffit, one per coffer bay (soffit u = s / 0.9 from each ring corner, rafter at u 0..0.16)
    for (let i = 0; i < 4; i++) {
      const f = faceOf(MAIN, i),
        yS = H.EAVE - (H.OV * (H.TOP - H.EAVE)) / H.RUN - 0.18;
      for (let s = 0.07; s < f.L; s += 0.9)
        fBox(B.rafter, f, s - 0.06, s + 0.06, 0, H.OV - 0.12, yS - 0.24, yS, 1);
    }
    void inner;
    for (const [x, z] of [
      [-195.8, 274.5],
      [-195.6, 307.5],
    ]) {
      vCyl(B.copper, x, z, 0.7, H.TOP, H.TOP + 0.9, 12);
      vCyl(B.copper, x, z, 0.95, H.TOP + 0.9, H.TOP + 1.25, 12, undefined, 0.2);
      vCyl(B.copper, x, z, 0.2, H.TOP + 1.25, H.TOP + 1.55, 8);
    }
    rBox(B.metal, -195.7, 291.3, 1.6, 2.6, 0, H.TOP, H.TOP + 0.45, 1);
    rBox(B.glass, -195.7, 291.3, 1.45, 2.45, 0, H.TOP + 0.45, H.TOP + 0.9, 1);
    for (const [x, z] of [
      [-199.5, 283],
      [-192, 299],
      [-199, 312],
      [-192.5, 270],
    ])
      vent(K, x, z, H.TOP);

    // ---------------- north annex (brick, flat roof behind a limestone-capped parapet, rooftop penthouse)
    {
      const AB = BANDS.filter((b) => b[0] < 9).concat([[H.ANNEX - 0.35, H.ANNEX, B.lime]]);
      const door = 244.4 - 244.4 + 2.5; // OSM entrance x -201.6 -> s 2.5 on the north face
      // sd: a narrow side door between bays (the FMS plan's annex east exit, z 251.4 -> s 7.1)
      for (const [f, cs, dS, sd] of [
        [aN, bayC(aN.L / 2, 4.5, [-1, 0, 1]), door, null],
        [aE, bayC(aE.L / 2, 4.5, [-1, 0, 1]), null, 7.1],
        [aW, bayC(aW.L / 2, 4.5, [-1, 0, 1]), null, null],
      ]) {
        const holes = [];
        if (sd != null) holes.push(sideDoor(f, sd, 0, 1.0));
        if (dS != null) {
          stairs(K, f, dS - 1.5, dS + 1.5, 1.4, 3, { rails: [dS - 1.3, dS + 1.3] });
          RK.steps(f, dS - 1.5, dS + 1.5, 1.4, 3, 0.16, 0.32);
          holes.push(sideDoor(f, dS + 0.3, 0.48, 1.7));
        }
        cs.forEach((c, i) => {
          for (const r of ['g', '2']) {
            if (dS != null && i === 0 && r === 'g') continue;
            holes.push([c - WW / 2, ROWS[r][0], c + WW / 2, ROWS[r][1]]);
            win(f, c, r);
          }
        });
        K.wall(B.brick, f, 0, f.L, 0, H.ANNEX, holes, { bands: AB });
        belts(f, 0, f.L, {
          top: false,
          gaps: [...(dS != null ? [[dS - 1.4, dS + 2.0]] : []), ...(sd != null ? [[sd - 0.9, sd + 0.9]] : [])],
        });
        fBox(B.lime, f, -0.05, f.L + 0.05, -0.02, 0.1, H.ANNEX - 0.05, H.ANNEX + 0.08, 1 / 2.5);
      }
      K.roof(ANNEX, H.ANNEX - 0.5, { ph: 0.5, cope: B.lime, wallBuf: B.brick });
      rBox(B.brick, -196, 259.6, 7.0, 2.0, 0, H.ANNEX - 0.5, 13.2, 1 / 1.02);
      rBox(B.lime, -196, 259.6, 7.1, 2.1, 0, 13.2, 13.4, 1 / 2.5);
      K.rtu(-199.5, 251, 2.4, 1.6, 1.2, H.ANNEX - 0.5);
      K.rtu(-192.5, 250, 2.0, 1.6, 1.1, H.ANNEX - 0.5);
    }
  });

  // ---------------- site (pad: Matthews' yard between University Street, the State Street walk and the east drive)
  const [X0, Z0, X1, Z1] = [-213.4, 238.2, -178.7, 337.6];
  const inB = (x, z, m = 0) =>
    [MAIN, ANNEX].some(
      (r) =>
        inPoly(x, z, r) ||
        (m &&
          [
            [m, 0],
            [-m, 0],
            [0, m],
            [0, -m],
          ].some(([dx, dz]) => inPoly(x + dx, z + dz, r))),
    );
  for (const p of SITE.paths) {
    if (p.id === 'way/301838024') continue; // entrance walk drawn below
    const w = p.kind === 'sidewalk' ? 1.9 : p.kind === 'crossing' ? 3 : 2.0;
    for (const run of clipLine(p.pts, X0, Z0, X1, Z1)) K.walk(run, w, B.conc, 0.06);
  }
  // State Street end: concrete forecourt with a brick-paver border, entrance walk to the sidewalk, iron fences, benches
  {
    const cx = -195.55,
      z0 = 320.85,
      z1 = 327.2,
      hw = 5.6;
    fillPoly(
      B.conc,
      [
        [cx - hw, z0],
        [cx + hw, z0],
        [cx + hw, z1],
        [cx - hw, z1],
      ],
      0.05,
      0.33,
    );
    const bw = 0.42,
      bx0 = cx - hw + 0.6,
      bx1 = cx + hw - 0.6,
      bz0 = z0 + 1.2,
      bz1 = z1 - 0.3;
    for (const r of [
      [
        [bx0, bz0],
        [bx1, bz0],
        [bx1, bz0 + bw],
        [bx0, bz0 + bw],
      ],
      [
        [bx0, bz1 - bw],
        [bx1, bz1 - bw],
        [bx1, bz1],
        [bx0, bz1],
      ],
      [
        [bx0, bz0],
        [bx0 + bw, bz0],
        [bx0 + bw, bz1],
        [bx0, bz1],
      ],
      [
        [bx1 - bw, bz0],
        [bx1, bz0],
        [bx1, bz1],
        [bx1 - bw, bz1],
      ],
    ])
      fillPoly(B.pav, r, 0.06, 1 / 2.4);
    K.walk(
      [
        [cx, z1 - 0.2],
        [cx - 0.1, Z1],
      ],
      4.4,
      B.conc,
      0.05,
    );
    ironFence(K, [
      [cx - 2.45, z1 + 0.3],
      [cx - 2.5, Z1 - 0.4],
    ]);
    ironFence(K, [
      [cx + 2.45, z1 + 0.3],
      [cx + 2.5, Z1 - 0.4],
    ]);
    ironFence(K, [
      [cx + 2.45, z1 + 0.3],
      [cx + hw + 0.2, z1 + 0.3],
      [-183, z1 + 0.3],
    ]);
    K.bench(cx - 5.0, z0 + 0.7, Math.PI, 1.8);
    K.bench(cx + 5.0, z0 + 0.7, Math.PI, 1.8);
    K.trash(cx + 6.4, z0 + 0.7);
    // foundation beds either side of the forecourt (yews / spireas in the photos)
    for (const [a, b] of [
      [
        [-208.2, 321.9],
        [cx - hw - 0.3, 321.9],
      ],
      [
        [cx + hw + 0.3, 321.9],
        [-182.9, 321.9],
      ],
    ]) {
      K.bed([a, b], 1.6, 0.05);
      K.shrubRow([a, b], 1.2, 0.6, 0.5);
    }
  }
  // east entrance apron and its lamp
  fillPoly(
    B.conc,
    [
      [-182.6, 288.6],
      [-178.9, 288.6],
      [-178.9, 298.2],
      [-182.6, 298.2],
    ],
    0.055,
    0.33,
  );
  K.lamp(-179.6, 287.4);
  K.lamp(-179.6, 299.4);
  for (const [x, z] of [
    [-180.0, 252],
    [-180.0, 266],
    [-179.3, 314],
    [-211.9, 262],
    [-211.9, 300],
    [-210.5, 336],
    [-194, 240.6],
  ])
    K.lamp(x, z);
  // foundation beds: west side and the east side between the doors
  K.bed(
    [
      [-209.7, 263.5],
      [-209.7, 319.6],
    ],
    1.4,
    0.05,
  );
  K.shrubRow(
    [
      [-209.8, 264],
      [-209.8, 319],
    ],
    1.0,
    0.5,
    0.45,
  );
  K.bed(
    [
      [-181.7, 299.6],
      [-181.7, 319.5],
    ],
    1.4,
    0.05,
  );
  K.shrubRow(
    [
      [-181.7, 300.2],
      [-181.7, 319],
    ],
    1.0,
    0.55,
    0.5,
  );
  K.bed(
    [
      [-181.7, 272.5],
      [-181.7, 287.4],
    ],
    1.4,
    0.05,
  );
  K.shrubRow(
    [
      [-181.7, 273],
      [-181.7, 287],
    ],
    1.0,
    0.55,
    0.5,
  );
  const trees = K.trees(
    SITE.trees
      .filter(([x, z]) => x > X0 && x < X1 && z > Z0 && z < Z1 && !inB(x, z, 2.5))
      .map(([x, z]) => [x, z])
      .concat([[-202.6, 330.5, 'pear', 0.42]]),
  );

  // ---------------- far LOD
  const RW = [
      [H.G0, H.G1],
      [H.F20, H.F21],
      [H.SILL1, H.F31],
    ],
    LB = '#d4ccba';
  const spec = (bay) => ({
    wall: '#7b3f33',
    bay,
    H: H.TOPW,
    ww: WW,
    rows: RW,
    bands: [
      [0, H.BASE, LB],
      [H.BELT0, H.BELT1, LB],
      [H.SILL0, H.SILL1, LB],
      [H.COR0, H.TOPW, LB],
    ],
  });
  farBays(K, 'mt-end', spec(4.75), fS, 0, fS.L, fS.L / 2);
  farBays(K, 'mt-end', spec(4.75), fN, 0, fN.L, fN.L / 2);
  farBays(K, 'mt-side', spec(4.5), fE, 0, fE.L, 293.4 - 262.1);
  farBays(K, 'mt-side', spec(4.5), fW, 0, fW.L, fW.L / 2 + 2.25);
  const aspec = {
    wall: '#7b3f33',
    bay: 4.5,
    H: H.ANNEX,
    ww: WW,
    rows: RW.slice(0, 2),
    bands: [
      [0, H.BASE, LB],
      [H.BELT0, H.BELT1, LB],
      [H.ANNEX - 0.35, H.ANNEX, LB],
    ],
  };
  for (const f of [aN, aE, aW]) farBays(K, 'mt-ann', aspec, f, 0, f.L, f.L / 2);
  farHip(K, MAIN, H.EAVE, H.TOP, H.RUN, H.OV, '#7d4535');
  fillPoly(K.farMat('roof', M.roof), ANNEX, H.ANNEX, 0.3);
  const fpent = K.farMat('fpent', std({ color: 0xc8cac8, roughness: 0.6 }));
  {
    const r = [
      [-203, 257.6],
      [-189, 257.6],
      [-189, 261.6],
      [-203, 261.6],
    ];
    for (let i = 0; i < 4; i++) {
      const f = makeFace(r[i], r[(i + 1) % 4], r);
      fq(fpent, f, 0, H.ANNEX, f.L, 13.2, 0);
    }
    fillPoly(fpent, r, 13.2, 0.3);
  }

  const view = { x: -170, z: 345, yaw: 0.52 };
  // MAIN and ANNEX: the room-kit's skin, floor and upper-storey colliders
  return RK.finish(
    K.finish({
      id: ID,
      G,
      baseY,
      pad: PAD,
      C,
      FAR: 280,
      trees,
      solids: [],
      clear: [PAD],
      view,
      replaces: ['way/117147172'],
    }),
    { covers: [MAIN, ANNEX] },
  );
}
