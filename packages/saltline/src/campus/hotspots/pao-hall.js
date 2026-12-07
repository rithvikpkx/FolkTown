// Yue-Kong Pao Hall of Visual and Performing Arts (2005), Grant St / Marsteller St. alt/dorms-sw helper central-c.
// Footprint: OSM way/117396586, split into twelve pieces from USGS 3DEP LiDAR (reference/alt/pao-hall/notes.md): the
// north strip (one-storey 5.0 between the NW and NE two-storey blocks at 11.0, a glass vestibule on the NE block), the
// middle band at 15.4 carrying the raised studio box (20.8) and the fly tower (23.2), the glass stair box on the east
// (14.4), the gently curved south band (10.6 west of x 103, 13.6 east of it) with two glazed entrance towers (12.3).
// Look (c01 2016 from the SE, c02, x01-x05 the plaza): buff tan brick with thin limestone bands and copings, dark-framed
// glazing; the plaza face carries tall glazed strips under the YUE-KONG PAO HALL lettering, the east face three tall
// limestone-framed recessed panels; the fly tower and studio box are clad in white / silver horizontal corrugated metal
// over a cream base. South plaza: red herringbone pavers with tan bands on a 3 m diamond grid, limestone seat walls, a
// round limestone planter with a green utility box, reed grass beds, the two terracotta Brickheads on limestone plinths, a
// tall black sculpture, the driftwood horse among boulders east of the plaza, black post lamps.
// Honest gaps: the north, east and west faces are not photographed (window rhythm invented from the two-storey blocks);
// the glass stair box cladding split, the studio cladding and the plaza layout (OSM paths vs photos) are approximate; the
// sculptures are simplified; the service yard has at-grade overhead doors only (no raised dock).
import { makeKit, makeFace, fq, fBox, rBox, vCyl, fillPoly, inPoly } from './lib/alt-dorms-sw-kit.js';
import { siteKit } from './lib/alt-dorms-sw-es.js';
import { std } from './lib/common.js';
import { vent } from './lib/alt-dorms-sw-central-a.js';
import { addMat, curtainTex, curtainWall, doorSet, sconce } from './lib/alt-dorms-sw-central-b.js';
import SITE from './lib/alt-dorms-sw-central-b-site-pa.js';
import { addBuff, addCorrH, addPaoPave, seatWall, roundPlanter, reedGrass, reedBed, brickhead, rock, driftHorse, trunkSolids, rect } from './lib/alt-dorms-sw-central-c.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/pao-hall.json';

const ID = 'pao-hall';
const C = [91, 527];
const PAD = [[34, 495], [148, 495], [148, 582], [34, 582]];
// pieces: k, ring, top (coping), base (raised volumes), m = brick | glass | corr
const PIECES = [
  { k: 'N1', ring: [[45.6, 497], [55.4, 497.4], [55.3, 499.2], [55.0, 509], [45.14, 509]], top: 11.0, m: 'brick' },
  { k: 'N2', ring: [[55.3, 499.2], [100, 500.86], [100, 509], [55, 509]], top: 5.0, m: 'brick' },
  { k: 'N3', ring: [[100, 500.86], [114.5, 501.4], [114.55, 497.25], [121.5, 497.3], [139.1, 497.9], [138.7, 509], [100, 509]], top: 11.0, m: 'brick' },
  { k: 'V', ring: [[114.55, 497.25], [114.7, 495.8], [121.6, 496.0], [121.5, 497.3]], top: 4.2, m: 'glass' },
  { k: 'M', ring: [[45.14, 509], [138.7, 509], [138.1, 523.7], [133, 523.7], [133, 536], [48.72, 536], [48.3, 533.2], [49.4, 533.2], [49.5, 530], [44.4, 529.8], [44.7, 520.3]], top: 15.4, m: 'brick' },
  { k: 'GB', ring: [[133, 523.7], [138.1, 523.7], [137.8, 532.7], [134.8, 534.4], [134.44, 536], [133, 536]], top: 14.4, m: 'glass' },
  { k: 'ST', ring: [[63, 518], [80, 518], [80, 524.5], [104, 524.5], [104, 536], [63, 536]], base: 15.4, top: 20.8, m: 'corr' },
  { k: 'FT', ring: rect(105, 524, 131, 538.5), base: 13.3, top: 23.2, m: 'corr' },
  { k: 'SW', ring: [[48.72, 536], [103, 536], [103, 554.8], [101.6, 554.7], [90.3, 554], [79.2, 554], [76.3, 554.1], [65, 554.4], [51.7, 555.7]], top: 10.6, m: 'brick' },
  { k: 'SE', ring: [[103, 536], [134.44, 536], [129.4, 558.3], [116.2, 556.4], [104.6, 555.2], [103, 555.0]], top: 13.6, m: 'brick' },
  { k: 'VW', ring: [[76.3, 554.1], [79.2, 554.0], [79.0, 556.0], [76.1, 556.1]], top: 12.3, m: 'glass' },
  { k: 'VE', ring: [[101.6, 554.7], [104.6, 555.2], [104.4, 557.0], [101.5, 556.9]], top: 12.3, m: 'glass' },
];
const PK = Object.fromEntries(PIECES.map((p) => [p.k, p]));
const PH = 0.7; // brick parapet: membrane at top - PH - 0.08, limestone coping on top

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(2005), { B, M, R } = K;
  M.wfr.color.setRGB(0.92, 0.92, 0.9);
  const baseY = K.base(G, PAD);
  // room-kit ground floor from the plan (tools/plans): ground glass veiled, the entrances open; doors are recorded in
  // priority order (the plaza towers first) once the facade loop is done
  const RK = roomkit(K, LAYOUT, { baseY }), RKD = [];
  const rkDoor = (pri, f, s0, s1, d) => RKD.push([pri, f, s0, s1, d]);
  const BUFF = addBuff(K), CORR = addCorrH(K), PAVE = addPaoPave(K);
  // Pao's stair-box glass reads darker and bluer than Young's (c01): same atlas, a cooler tint, less glow
  const GL = addMat(K, 'curtain', std({ map: curtainTex(), roughness: 0.4, metalness: 0.1, emissive: 0xffffff, emissiveMap: curtainTex(), emissiveIntensity: 0.35 }));
  M.curtain.color.setRGB(0.78, 0.86, 0.95);
  // curtainTex is a flipY canvas: swap the v halves so `dark` picks the dark-pane row (see young-hall.js)
  const GLW = { q: (a, b, c, d, ku, kv, uv, col) => GL.q(a, b, c, d, ku, kv, uv.map(([u, v]) => [u, v < 0.5 ? v + 0.5 : v - 0.5]), col) };
  const faceOf = (ring, i) => makeFace(ring[i], ring[(i + 1) % ring.length], ring);
  const sAt = (f, x) => (x - f.A[0]) / f.u[0]; // s of world x on a near E-W face

  // ---------------------------------------------------------------- wall vocabulary
  const BANDS = [[0, 0.45, B.lime], [3.86, 3.98, B.lime], [7.76, 7.88, B.lime], [11.66, 11.78, B.lime]];
  const brick = (f, s0, s1, y0, y1, holes = []) => K.wall(BUFF, f, s0, s1, y0, y1, holes, { bands: BANDS });
  const win = (f, h, o = {}) => K.window(f, h[0], h[1], h[2], h[3], { dep: 0.16, rev: BUFF, fr: B.dark, nm: 1, sill: B.lime, ...o });
  // two-storey punched windows (assumed rhythm, unphotographed faces)
  const ROWS2 = [[1.0, 3.2], [5.2, 7.5]], ROWS3 = [[1.0, 3.2], [5.2, 7.5], [9.3, 11.3]];
  const punched = (f, s0, s1, y0, y1, rows, { per = 3.6, w = 1.5, m = 1.0 } = {}) => {
    const holes = [];
    for (const c of K.bays(s0, s1, per, m)) for (const [a, b] of rows) if (a >= y0 + 0.3 && b <= y1 - 0.5) holes.push([c - w / 2, a, c + w / 2, b]);
    brick(f, s0, s1, y0, y1, holes);
    for (const h of holes) win(f, h);
  };
  // ribbon windows broken by brick piers
  const ribbon = (f, s0, s1, y0, y1, a, b, { seg = 6.0, pier = 0.9 } = {}) => {
    const n = Math.max(1, Math.round((s1 - s0 - pier) / seg)), w = (s1 - s0 - pier) / n, holes = [];
    for (let i = 0; i < n; i++) holes.push([s0 + pier + i * w, a, s0 + (i + 1) * w, b]);
    brick(f, s0, s1, y0, y1, holes);
    for (const h of holes) win(f, h, { nm: Math.max(1, Math.round((h[2] - h[0]) / 1.5) - 1) });
  };
  // tall glazed strip in a limestone surround (plaza face, c01)
  const strip = (f, s, y0, y1, w = 1.4) => {
    const a = s - w / 2, b = s + w / 2;
    K.window(f, a, y0, b, y1, { dep: 0.22, rev: B.lime, fr: B.dark, tr: 3.9, sill: null, v: (R() * 8) | 0 });
    fq(B.dark, f, a, 6.98, b, 7.05, -0.185);
    fBox(B.lime, f, a - 0.14, b + 0.14, -0.01, 0.05, y1, y1 + 0.24, 1 / 2.5);
    fBox(B.lime, f, a - 0.14, a, -0.01, 0.05, y0, y1, 1 / 2.5); fBox(B.lime, f, b, b + 0.14, -0.01, 0.05, y0, y1, 1 / 2.5);
  };
  // tall recessed limestone-framed panel (SE east face, c01): limestone frame, brick infill set back, louvre head
  const panel = (f, s, y0, y1, w = 1.8) => {
    const a = s - w / 2, b = s + w / 2, fr = 0.24;
    fBox(B.lime, f, a - fr, b + fr, -0.01, 0.07, y1, y1 + fr, 1 / 2.5); fBox(B.lime, f, a - fr, b + fr, -0.01, 0.07, y0 - fr, y0, 1 / 2.5);
    fBox(B.lime, f, a - fr, a, -0.01, 0.07, y0, y1, 1 / 2.5); fBox(B.lime, f, b, b + fr, -0.01, 0.07, y0, y1, 1 / 2.5);
    K.reveals(B.lime, f, a, y0, b, y1, 0.18);
    fq(BUFF, f, a, y0, b, y1 - 0.55, -0.18, ...K.kOf(BUFF), 0, [0.9, 0.88, 0.86]);
    fq(B.dark, f, a, y1 - 0.55, b, y1, -0.18);
    for (let y = y1 - 0.5; y < y1 - 0.05; y += 0.1) fBox(B.alum, f, a, b, -0.17, -0.12, y, y + 0.03, 1);
  };
  const glassWall = (f, s0, s1, y0, y1, { door = null, pri = 9 } = {}) => {
    const yf = y1 - 0.55, ys = [y0 + 0.12]; for (let y = 3.9; y < yf - 1.2; y += 3.9) if (y > y0 + 1) ys.push(y); ys.push(yf);
    if (door) {
      const [d0, d1] = door;
      if (d0 - s0 > 0.6) curtainWall(K, GLW, f, s0, d0, ys, { mull: B.alum, dark: 0.25, mw: 0.07, mod: 1.5 });
      if (s1 - d1 > 0.6) curtainWall(K, GLW, f, d1, s1, ys, { mull: B.alum, dark: 0.25, mw: 0.07, mod: 1.5 });
      curtainWall(K, GLW, f, d0, d1, [3.1, ...ys.filter((y) => y > 3.4)], { mull: B.alum, dark: 0.2, mw: 0.07, mod: 1.5 });
      // leaves, lites and pulls show only while the interior is hidden (the reveals keep the real aluminium)
      const AL = B.alum;
      RK.hide(() => doorSet(K, f, d0 + 0.1, d1 - 0.1, 3.0, { n: 2, transom: 0.55, door: B.alum, rev: AL, lite: 5, dep: 0.2 }), ['alum', 'glass', 'steel']);
      rkDoor(pri, f, d0 + 0.1, d1 - 0.1, { y0: 0.02, y1: 2.45, o: 0.2 });
      fBox(B.alum, f, d0, d0 + 0.1, 0, 0.09, 0, 3.1, 1); fBox(B.alum, f, d1 - 0.1, d1, 0, 0.09, 0, 3.1, 1);
      sconce(K, f, d1 + 0.35, 2.6);
    } else curtainWall(K, GLW, f, s0, s1, ys, { mull: B.alum, dark: 0.25, mw: 0.07, mod: 1.5 });
    fBox(B.alum, f, s0, s1, -0.02, 0.12, yf, y1, 1);
  };
  const corrWall = (p, f, s0, s1, y0, y1) => {
    const yc = p.k === 'FT' ? 16.2 : y0; // the fly tower stands on a cream base course (c01)
    if (yc > y0) { fq(B.lime, f, s0, y0, s1, yc, 0, 1 / 2.5, 1 / 2.5, 0, [1.08, 1.05, 0.98]); fBox(B.alum, f, s0, s1, -0.01, 0.06, yc - 0.06, yc + 0.04, 1); }
    K.wall(CORR, f, s0, s1, Math.max(y0, yc), y1);
  };

  // ---------------------------------------------------------------- facades, per piece and edge
  const facade = (p, i, f, s0, s1, y0, y1) => {
    const key = p.k + i;
    if (p.m === 'corr') return corrWall(p, f, s0, s1, y0, y1);
    if (p.m === 'glass') {
      if (y0 > 0.5) return fq(B.alum, f, s0, y0, s1, y1, 0); // strip above a lower roof
      if (p.k === 'V') {
        if (i === 1) {
          const c = (s0 + s1) / 2, gT = B.glassT; B.glassT = B.glass;
          K.store(f, s0 + 0.15, s1 - 0.15, 3.2, { doors: [c], open: [c], dep: 0.25, inter: null, fr: B.dark, mw: 1.4 });
          B.glassT = gT; rkDoor(4, f, c - 1.0, c + 1.0, { y0: 0.02, y1: 2.25, o: 0.25 });
          fBox(B.alum, f, s0, s1, -0.02, 0.1, 3.2, y1, 1); return;
        }
        K.window(f, s0 + 0.1, 0.15, s1 - 0.1, 3.15, { dep: 0.05, rev: B.dark, fr: B.dark, sill: null }); fBox(B.alum, f, s0, s1, -0.02, 0.1, 3.15, y1, 1); return;
      }
      const door = (p.k === 'VW' || p.k === 'VE') && i === 2 ? [s0 + 0.35, s1 - 0.35] : key === 'GB1' ? [s0 + 0.5, s0 + 3.5] : null;
      return glassWall(f, s0, s1, y0, y1, { door, pri: p.k === 'VE' ? 1 : p.k === 'VW' ? 2 : 3 });
    }
    switch (key) {
      case 'N10': case 'N14': case 'N30': case 'N34': case 'M10': return punched(f, s0, s1, y0, y1, ROWS2, { per: 3.4 });
      case 'N31': return punched(f, s0, s1, y0, y1, ROWS2, { per: 3.0, w: 1.2, m: 0.6 });
      case 'M1': return punched(f, s0, s1, y0, y1, ROWS3, { per: 3.6 });
      case 'N20': return ribbon(f, s0, s1, y0, y1, 1.0, 3.4);
      case 'SW8': return punched(f, s0, s1, y0, y1, ROWS2, { per: 4.0, w: 1.2 });
      case 'SW6': case 'SW7': { // tall narrow windows west of the entrance tower
        const holes = K.bays(s0, s1, 4.4, 1.2).map((c) => [c - 0.45, 1.0, c + 0.45, 8.4]);
        brick(f, s0, s1, y0, y1, holes);
        for (const h of holes) { win(f, h, { nm: 0, tr: 3.9 }); fq(B.dark, f, h[0], 6.98, h[2], 7.05, -0.125); }
        return;
      }
      case 'SW3': case 'SW4': { // plaza face: glazed strips + lettering
        const cs = [82.5, 85.9, 89.3, 92.7, 96.1, 99.5].map((x) => sAt(f, x)).filter((s) => s > s0 + 0.9 && s < s1 - 0.9);
        brick(f, s0, s1, y0, y1, cs.map((s) => [s - 0.7, 0.5, s + 0.7, 8.6]));
        for (const s of cs) strip(f, s, 0.5, 8.6);
        if (key === 'SW4') K.sign(f, (s0 + s1) / 2, 9.45, 'YUE-KONG PAO HALL OF VISUAL AND PERFORMING ARTS', 0.22, { font: 'Helvetica, Arial, sans-serif', weight: '600', color: '#efe9dc', spacing: 0.06, o: 0.02 });
        return;
      }
      case 'SE1': { // east face: three tall recessed limestone-framed panels
        brick(f, s0, s1, y0, y1);
        for (const t of [0.3, 0.52, 0.74]) panel(f, s0 + (s1 - s0) * t, 4.9, 9.9);
        return;
      }
      case 'N33': { // service yard: two at-grade overhead doors and a steel man door
        const doors = [[124.0, 128.2], [130.0, 134.2]].map(([a, b]) => [sAt(f, a), 0, sAt(f, b), 4.3]), md = [sAt(f, 136.0), 0, sAt(f, 137.0), 2.2];
        brick(f, s0, s1, y0, y1, [...doors, md]);
        for (const [a, , b, t] of doors) {
          K.reveals(B.dark, f, a, 0, b, t, 0.2);
          fq(CORR, f, a, 0.02, b, t, -0.18, 1 / 2.4, 1 / 0.6);
          fBox(B.dark, f, a - 0.1, b + 0.1, -0.01, 0.06, t, t + 0.12, 1);
          for (const s of [a - 0.08, b + 0.08]) { const q = f.P(s, 0, 0.35); vCyl(B.yellow, q[0], q[2], 0.1, 0, 1.1, 8); }
        }
        K.reveals(B.dark, f, md[0], 0, md[2], md[3], 0.1); fq(B.steel, f, md[0], 0.02, md[2], md[3], -0.09, 1, 1, 0, [0.8, 0.8, 0.78]);
        sconce(K, f, md[2] + 0.3, 2.5);
        return;
      }
      case 'M9': { // west entrance (footway from Marsteller St)
        const a = s1 - 6.0, b = s1 - 0.6, c = s1 - 3.0, gT = B.glassT;
        B.glassT = B.glass;
        K.store(f, a, b, 3.4, { doors: [c], open: [c], dep: 0.4, inter: null, fr: B.dark, mw: 1.35, tr: 2.5 });
        B.glassT = gT; rkDoor(5, f, c - 1.0, c + 1.0, { y0: 0.02, y1: 2.25, o: 0.4 });
        brick(f, s0, s1, y0, y1, [[a, 0, b, 3.4]]);
        fBox(B.lime, f, a - 0.2, b + 0.2, -0.01, 0.35, 3.4, 3.8, 1 / 2.5);
        return;
      }
      default: return brick(f, s0, s1, y0, y1);
    }
  };

  const others = PIECES.map((p) => ({ ring: p.ring, top: p.top }));
  RK.veil(() => {
    for (const p of PIECES) {
      for (const { f, i, runs } of K.edgeRuns(p.ring, others)) {
        for (const r of runs) {
          const y0 = Math.max(r.h, p.base || 0);
          if (y0 >= p.top - 0.05) continue;
          facade(p, i, f, r.s0, r.s1, y0, p.top);
        }
      }
    }
  });
  for (const [, f, s0, s1, d] of RKD.sort((a, b) => a[0] - b[0])) RK.door(f, s0, s1, d);
  // roofs: brick pieces get a limestone coping, glass and metal ones aluminium
  const memb = {};
  for (const p of PIECES) {
    if (p.m === 'brick') { memb[p.k] = p.top - PH - 0.08; K.roof(p.ring, memb[p.k], { ph: PH, pw: 0.3, cope: B.lime, wallBuf: BUFF }); }
    else if (p.m === 'corr') { memb[p.k] = p.top - 0.38; K.roof(p.ring, memb[p.k], { ph: 0.3, pw: 0.2, cope: B.alum, wallBuf: CORR }); }
    else { memb[p.k] = p.top - 0.33; K.roof(p.ring, memb[p.k], { ph: 0.25, pw: 0.15, cope: B.alum, wallBuf: B.alum }); }
  }
  // roof plant
  for (const [x, z, w, d, h, k] of [[70, 513, 3.2, 2.2, 1.4, 'M'], [86, 513.5, 2.6, 2.0, 1.2, 'M'], [117, 516, 3.4, 2.4, 1.5, 'M'], [127, 519.5, 2.4, 1.8, 1.1, 'M'], [55, 525, 3.0, 2.0, 1.3, 'M'], [121, 503.5, 2.6, 2.0, 1.2, 'N3'], [132, 504, 2.4, 1.8, 1.1, 'N3'], [117, 547, 2.6, 2.0, 1.2, 'SE'], [61, 545, 2.4, 1.8, 1.1, 'SW'], [90, 544, 3.0, 2.2, 1.3, 'SW']]) K.rtu(x, z, w, d, h, memb[k]);
  for (const [x, z, k] of [[60, 512, 'M'], [98, 515, 'M'], [110, 520, 'M'], [50, 503, 'N1'], [108, 505, 'N3'], [125, 545, 'SE'], [72, 548, 'SW'], [96, 549, 'SW'], [118, 528, 'FT'], [84, 530, 'ST']]) vent(K, x, z, memb[k]);
  // the fly tower's top: a grid / smoke-hatch pair on the membrane
  for (const x of [112, 122]) rBox(B.metal, x, 531, 1.6, 1.2, 0, memb.FT, memb.FT + 0.6, 0.5);

  // ---------------------------------------------------------------- far LOD
  const fMat = { brick: K.farMat('pabuff', std({ color: 0xc69a6e, roughness: 0.9 })), corr: K.farMat('pacorr', std({ color: 0xe4e6e6, roughness: 0.6 })), glass: K.farMat('paglass', std({ color: 0x6f8794, roughness: 0.3, metalness: 0.3 })) };
  const fWin = K.farMat('pawin', std({ color: 0x3a4148, roughness: 0.4 }));
  for (const p of PIECES) {
    p.ring.forEach((_, i) => { const f = faceOf(p.ring, i); fq(fMat[p.m], f, 0, p.base || 0, f.L, p.top, 0.03); });
    K.farRoof(p.ring, p.top);
  }
  { const f = faceOf(PK.SW.ring, 4); for (const x of [82.5, 85.9, 89.3]) { const s = sAt(f, x); fq(fWin, f, s - 0.7, 0.5, s + 0.7, 8.6, 0.06); } }
  { const f = faceOf(PK.SW.ring, 3); for (const x of [92.7, 96.1, 99.5]) { const s = sAt(f, x); fq(fWin, f, s - 0.7, 0.5, s + 0.7, 8.6, 0.06); } }

  // ---------------------------------------------------------------- site
  const S = siteKit(K, { PAD, SITE, rings: PIECES.filter((p) => !p.base).map((p) => p.ring) });
  S.walks((w) => w.id === 'way/302407895');
  // the curved lawn path only west of the x 77.5 walk (x01: lawn east of it)
  K.walk(SITE.paths.find((w) => w.id === 'way/302407895').pts.filter(([x]) => x <= 77.5), 2.0, B.conc, 0.07);
  K.pave(rect(122.5, 495.1, 136.6, 497.7), B.asph, 0.05); // service apron at the overhead doors
  K.pave(rect(114.2, 495.1, 122.0, 495.9), B.conc, 0.06); // north vestibule apron
  // south plaza (x01, x05): herringbone court from the glazed strips to the south seat-wall row
  const PLAZA = [[79.2, 553.6], [104.6, 553.6], [104.6, 566.6], [83.6, 566.6], [83.6, 557.4], [79.2, 557.4]];
  K.pave(PLAZA, PAVE, 0.085, 1 / (3 * Math.SQRT2));
  const solids = [];
  const box = (poly, top, surface = 'concrete') => solids.push({ poly, top, surface });
  // Brickhead A in the west reed bed facing east, Brickhead B at the south row facing north (x02-x04)
  const HA = [81.5, 561.6], HB = [97.6, 568.3];
  for (const s of brickhead(K, HA[0], HA[1], 0)) box(s.poly, s.top, 'stone');
  for (const s of brickhead(K, HB[0], HB[1], Math.PI / 2)) box(s.poly, s.top, 'stone');
  const nearHead = (x, z) => Math.hypot(x - HA[0], z - HA[1]) < 1.45 || Math.hypot(x - HB[0], z - HB[1]) < 1.45;
  reedBed(K, rect(79.6, 557.7, 82.9, 565.4), { skip: nearHead });
  reedBed(K, rect(95.9, 567.4, 99.3, 569.9), { skip: nearHead });
  box(seatWall(K, [83.35, 558.4], [83.35, 565.0]), 0.46);
  box(seatWall(K, [84.4, 566.9], [95.6, 566.9]), 0.46);
  box(seatWall(K, [99.5, 566.9], [104.4, 566.9]), 0.46);
  // round limestone planter with a reed clump and the pale green utility cabinet beside it (x05)
  box(roundPlanter(K, 81.6, 567.9, 1.75, 0.45, 0.25), 0.45);
  for (const [dx, dz] of [[0, 0], [0.6, 0.4], [-0.5, 0.5], [0.3, -0.6], [-0.6, -0.3]]) reedGrass(K, 81.6 + dx, 567.9 + dz, 0.5, 1.3);
  { const CAB = addMat(K, 'cab', std({ color: 0x9fb39a, roughness: 0.6, metalness: 0.2 })); rBox(B.conc, 84.5, 568.7, 0.45, 0.32, 0, 0, 0.1, 1 / 3); rBox(CAB, 84.5, 568.7, 0.38, 0.25, 0, 0.1, 1.25, 1); rBox(CAB, 84.5, 568.7, 0.41, 0.28, 0, 1.25, 1.3, 1); box(rect(84.05, 568.38, 84.95, 569.02), 1.3, 'metal'); }
  // reed grass along the SE south wall behind a low curved limestone wall
  const SEBED = [[104.7, 555.4], [116.2, 556.6], [129.0, 558.5], [127.5, 559.7], [116.5, 559.8], [106.5, 559.0], [104.7, 558.0]];
  reedBed(K, SEBED, { sp: 0.8, h: 1.5 });
  const SEW = [[104.7, 558.0], [106.5, 559.0], [116.5, 559.8], [127.5, 559.7], [129.0, 558.5]];
  K.lowWall(SEW, 0.42, 0.3, B.lime, B.lime);
  const seg = (a, b, hw) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = (-dz / L) * hw, nz = (dx / L) * hw; return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]; };
  for (let i = 0; i + 1 < SEW.length; i++) box(seg(SEW[i], SEW[i + 1], 0.2), 0.52);
  // tall black sculpture west of the plaza (c01)
  {
    const [x, z] = [74.5, 565.5];
    rBox(B.conc, x, z, 0.7, 0.7, 0.2, 0, 0.35, 1 / 3);
    rBox(B.black, x, z, 0.32, 0.24, 0.3, 0.35, 2.5, 1); rBox(B.black, x + 0.12, z - 0.05, 0.5, 0.2, 0.9, 2.5, 3.3, 1); rBox(B.black, x - 0.08, z + 0.04, 0.26, 0.3, -0.4, 3.3, 4.2, 1);
    box(rect(x - 0.72, z - 0.72, x + 0.72, z + 0.72), 0.35); box(rect(x - 0.45, z - 0.45, x + 0.45, z + 0.45), 4.2, 'metal');
  }
  // driftwood horse grazing among boulders east of the plaza (c01)
  box(driftHorse(K, 121.2, 569.4, Math.PI / 2 - 0.3), 1.7, 'wood');
  for (const [x, z, r, sd] of [[119.2, 571.6, 0.55, 3], [123.4, 571.9, 0.62, 5], [125.0, 569.3, 0.38, 7], [118.0, 568.0, 0.32, 9], [126.8, 571.4, 0.45, 11], [116.5, 570.6, 0.3, 13], [128.6, 569.6, 0.33, 15]]) {
    rock(K, x, z, r, { seed: sd });
    if (r >= 0.4) box(rect(x - r * 0.75, z - r * 0.75, x + r * 0.75, z + r * 0.75), r * 0.95, 'stone');
  }
  // clipped hedges: south of the two lawn walks, and along the west part of the south band (c01)
  const HEDGES = [[[104.5, 577.6], [147.5, 578.5]], [[34.5, 574.4], [76.5, 575.9]], [[75.6, 556.3], [65.0, 556.6], [52.6, 557.7]]];
  for (const h of HEDGES) { K.bed(h, 1.4, 0.05); K.hedge(h, 0.9, 0.95); for (let i = 0; i + 1 < h.length; i++) box(seg(h[i], h[i + 1], 0.45), 0.95, 'wood'); }
  // lawns
  for (const l of [rect(34, 553, 148, 582), rect(34, 495, 52.6, 553), rect(133, 495, 148, 553), rect(52.6, 495, 133, 501.6)]) K.lawnPoly(l);
  // trees (OSM) clear of the walls, the plaza and the beds
  const inPlaza = (x, z) => inPoly(x, z, PLAZA) || (x > 79 && x < 105 && z > 556 && z < 570.5);
  const keepT = SITE.trees.filter(([x, z]) => S.inPad(x, z) && !S.inBldg(x, z, 1.6) && !inPlaza(x, z));
  const trees = K.trees(keepT);
  // post lamps along the walks (siteKit spacing), kept off the plaza furniture and beds
  const lamps = [];
  for (const w of SITE.paths) {
    const pts = S.clip(w.pts); if (pts.length < 2) continue;
    let acc = 10;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.01) continue;
      for (let t = 0; t < L; t += 1) {
        acc += 1; if (acc < 20) continue;
        const x = x0 + ((x1 - x0) * t) / L - ((z1 - z0) / L) * 1.7, z = z0 + ((z1 - z0) * t) / L + ((x1 - x0) / L) * 1.7;
        if (!S.inPad(x, z) || S.inBldg(x, z, 3) || inPlaza(x, z) || inPoly(x, z, SEBED) || keepT.some(([a, b]) => Math.hypot(a - x, b - z) < 2) || lamps.some(([a, b]) => Math.hypot(a - x, b - z) < 15)) continue;
        lamps.push([x, z]); acc = 0;
      }
    }
  }
  for (const [x, z] of [[85.5, 565.6], [102.8, 565.6]]) lamps.push([x, z]); // plaza lamps at the seat-wall row (x01)
  for (const [x, z] of lamps) { K.lamp(x, z); box(rect(x - 0.15, z - 0.15, x + 0.15, z + 0.15), 4.6, 'metal'); }

  // the ground pieces' footprint solids give way to the room-kit interior (they are its covers)
  solids.push(...trunkSolids(keepT));
  const view = { x: 128, z: 580, yaw: Math.atan2(128 - 95, 580 - 550) };
  const out = K.finish({ id: ID, G, baseY, pad: PAD, C, FAR: 330, trees, solids, clear: [PAD], view, replaces: ['way/117396586'], extra: { lamps: lamps.length } });
  // paving and planting beds the world's grass tufts stay off
  out.noGrass = [PLAZA, SEBED, rect(79.4, 557.5, 83.1, 565.6), rect(95.7, 567.2, 99.5, 570.1), rect(122.5, 495.1, 136.6, 497.7), ...HEDGES.flatMap((h) => h.slice(1).map((p, i) => seg(h[i], p, 0.7)))];
  // raised volumes on the middle band: studio box and fly tower
  for (const p of PIECES.filter((q) => q.base)) out.solids.push({ poly: p.ring, baseY: baseY + p.base, topY: baseY + p.top, surface: 'metal' });
  void fillPoly; void fBox;
  return RK.finish(out, { covers: PIECES.filter((p) => !p.base).map((p) => p.ring) });
}
