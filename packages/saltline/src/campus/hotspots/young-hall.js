// Young Hall (YONG): the 1960s ten-storey office slab on South Grant Street (Graduate School, administration), re-clad in
// the 2020s in a full glass curtain wall. alt/dorms-sw helper central-c.
// Footprint: OSM way/117396581 (the long N-S slab with its plan jogs at z 459, 488-497 and 526, the north and south stair
// towers), split into the tower, the east porte cochere and three one-storey west pieces from USGS 3DEP LiDAR (the
// northern one, x 274.5-278.2 z 437-458.5, is not in OSM). Heights from LiDAR: main roof 28.2 with the parapet coping at
// 28.9, a raised strip along the west edge 30.4, corrugated penthouse 31.9, elevator overrun 34.9, west pieces 3.85 / 4.6
// / 4.5, porte cochere 3.77. Levels (notes.md): ground floor 0-4.0, nine office floors of 2.62 m from 4.0 to 27.6.
// Look (reference/alt/young-hall): x01 (2025, from Grant St): the long east and west faces are a pale green-blue
// reflective curtain wall on 1.25 m modules with a transom at every floor and scattered darker vision panes, stepping at
// the plan jogs; the ground floor below a projecting limestone fascia; the white scalloped porte cochere on thin round
// posts over the curved drive; a spruce and planting beds. x02: the ground floor is limestone panel cladding with tall
// glazing, a red-brown brick panel carrying white YOUNG HALL letters under a ribbon window, junipers in front. x03 and
// ea-1417 / ea-1423 (1960s): solid limestone end walls with one vertical window strip, a corrugated-metal penthouse.
// Honest gaps: the 2025 west face, the roof plant and the ground-floor bay rhythm away from the sign are not photographed
// (the west face repeats the east curtain wall, the ground floor repeats the x02 vocabulary); the end-wall strips follow
// the 1960s photos.
import { makeKit, makeFace, fq, fBox, rBox, vCyl, fillPoly, inPoly } from './lib/alt-dorms-sw-kit.js';
import { siteKit } from './lib/alt-dorms-sw-es.js';
import { std } from './lib/common.js';
import { vent } from './lib/alt-dorms-sw-central-a.js';
import { addMat, curtainTex, curtainWall, curtainFarTex, waveFascia, doorSet, sconce, shrubRow } from './lib/alt-dorms-sw-central-b.js';
import SITE from './lib/alt-dorms-sw-central-b-site-yg.js';
import { limeWall, addLimeP, addCorr, juniper, spruce, hydrant, trunkSolids, rect } from './lib/alt-dorms-sw-central-c.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/young-hall.json';

const ID = 'young-hall';
const C = [285, 493];
const TOWER = [[278.2, 436.2], [280.3, 436.2], [280.2, 432.6], [288.4, 432.5], [288.4, 436.1], [290.8, 436.0], [291.1, 459.0], [292.3, 459.0], [292.6, 488.0], [292.6, 497.3], [292.8, 526.4], [291.7, 526.4], [291.9, 549.8], [291.4, 549.8], [291.4, 553.2], [281.2, 553.2], [281.2, 549.6], [277.8, 549.6], [277.8, 526.3], [277.5, 500.1], [277.4, 486.8], [277.0, 459.3], [278.3, 459.2]];
// one-storey west pieces [ring, top]
const LOW = [
  [[[274.5, 437.0], [278.2, 437.0], [278.3, 458.5], [274.5, 458.5]], 3.85],
  [[[274.1, 486.8], [277.4, 486.8], [277.5, 500.1], [274.1, 500.1]], 4.6],
  [[[274.5, 526.3], [277.8, 526.3], [277.8, 549.6], [274.5, 549.6]], 4.5],
];
const PC = rect(292.6, 487.9, 305.2, 497.2); // porte cochere
const SPINE = rect(278.5, 437.0, 280.8, 549.2), PEN = rect(280.5, 474.0, 290.5, 511.0), ELEV = rect(278.5, 489.0, 284.0, 497.0);
const PAD = [[270.5, 429], [310, 429], [310, 558], [270.5, 558]];
const H = { GF: 4.0, FL: 2.62, ROOF: 28.2, WTOP: 28.82, TOP: 28.9, SPINE: 30.4, PEN: 31.9, ELEV: 34.9, PC0: 3.3, PC1: 3.77 };
const YS = [...Array.from({ length: 10 }, (_, k) => H.GF + k * H.FL), H.WTOP]; // curtain-wall floor lines
// tower faces by ring index: curtain wall above the ground floor on the long faces and the jogs, limestone elsewhere
const CW = new Set([5, 6, 7, 8, 9, 10, 11, 17, 18, 19, 20, 21, 22]);
// ground-floor bay types per long face (s order), x02: glass = tall glazing, band = limestone sill + glazing,
// brick = brick panel under a ribbon window, lime = solid panels
const GFT = { 5: ['lime', 'glass', 'band', 'glass'], 7: ['band', 'glass', 'lime', 'brick', 'glass'], 9: ['glass', 'band', 'glass', 'lime', 'glass'], 11: ['glass', 'lime', 'band', 'glass'] };
const WEST = ['glass', 'lime', 'band', 'glass', 'band', 'lime'];

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(1962), { B, M, R } = K;
  M.wfr.color.setRGB(0.96, 0.96, 0.94);
  M.brickD.color.setRGB(0.86, 0.62, 0.58); // red-brown sign panel
  const baseY = K.base(G, PAD);
  // ground floor interior from the FMS plan (tools/plans): ground-floor glass is veiled, the entrances open
  const RK = roomkit(K, LAYOUT, { baseY });
  const LIME = addLimeP(K), CORR = addCorr(K);
  // pale blue-green reflective glass (x01): little metalness so it does not go dark, a touch of the texture as emission for
  // the sky it reflects
  const GL = addMat(K, 'curtain', std({ map: curtainTex(), roughness: 0.45, metalness: 0.0, emissive: 0xffffff, emissiveMap: curtainTex(), emissiveIntensity: 0.6 }));
  M.curtain.color.setRGB(1.2, 1.2, 1.24);
  const faceOf = (ring, i) => makeFace(ring[i], ring[(i + 1) % ring.length], ring);
  // curtainTex is a flipY canvas, so curtainWall's atlas rows come out swapped (v 0..3 sample the dark-pane row): swap
  // the v half back so `dark` means what it says
  const GLW = { q: (a, b, c, d, ku, kv, uv, col) => GL.q(a, b, c, d, ku, kv, uv.map(([u, v]) => [u, v < 0.5 ? v + 0.5 : v - 0.5]), col) };
  const lowRings = LOW.map((l) => l[0]);

  // stretches of a face hidden behind a neighbouring ring (probe 0.4 m out), and the free spans between them
  const spans = (f, rings) => {
    const cov = []; let cur = null; const N = Math.ceil(f.L / 0.25);
    for (let k = 0; k <= N; k++) {
      const s = Math.min(f.L, k * 0.25), p = f.P(s, 0, 0.4), c = rings.some((r) => inPoly(p[0], p[2], r));
      if (c) { if (!cur) cur = [s, s]; cur[1] = s; } else if (cur) { cov.push(cur); cur = null; }
    }
    if (cur) cov.push(cur);
    const free = []; let a = 0;
    for (const [c0, c1] of cov) { if (c0 - a > 0.05) free.push([a, c0]); a = c1; }
    if (f.L - a > 0.05) free.push([a, f.L]);
    return free;
  };

  // ---------------------------------------------------------------- ground floor (x02): limestone, glazing, brick sign bay
  const gfFace = (f, s0, s1, types, { top = H.GF, fh = 0.6, sign = -1 } = {}) => {
    const n = types.length, w = (s1 - s0) / n, P = 0.62, holes = [], yw = top - fh - 0.2;
    const bay = (i) => [s0 + i * w + P, s0 + (i + 1) * w - P];
    types.forEach((t, i) => {
      const [a, b] = bay(i); if (b - a < 0.8) return;
      if (t === 'glass') holes.push([a, 0.35, b, yw]); else if (t === 'brick') holes.push([a, 0.12, b, yw]); else if (t === 'band') holes.push([a, 1.05, b, yw]);
    });
    limeWall(K, f, s0, s1, 0, top - fh, holes);
    fBox(B.lime, f, s0, s1, -0.02, 0.3, top - fh, top, 1 / 2.5); // projecting fascia under the curtain wall
    fBox(B.alum, f, s0, s1, 0.28, 0.32, top - 0.06, top, 1);
    types.forEach((t, i) => {
      const [a, b] = bay(i); if (b - a < 0.8) return;
      const nm = Math.max(0, Math.round((b - a) / 1.25) - 1);
      if (t === 'glass') K.window(f, a, 0.35, b, yw, { dep: 0.16, rev: LIME, fr: B.alum, nm, sill: null, tr: yw - 0.55, v: [0, 2, 3][i % 3] });
      else if (t === 'band') K.window(f, a, 1.05, b, yw, { dep: 0.12, rev: LIME, fr: B.alum, nm, sill: null, v: [1, 3, 0][i % 3] });
      else if (t === 'brick') {
        K.reveals(LIME, f, a, 0.12, b, yw, 0.06);
        fq(B.brickD, f, a, 0.12, b, 2.4, -0.06, ...K.kOf(B.brickD));
        fBox(B.wfr, f, a - 0.01, b + 0.01, -0.07, 0.0, 2.36, 2.44, 1);
        K.window(f, a, 2.44, b, yw, { dep: 0.12, rev: B.brickD, fr: B.alum, nm: Math.max(0, Math.round((b - a) / 1.15) - 1), sill: null, v: 1 });
        // s runs north to south here, so small s is the right-hand end seen from Grant St (x02: letters near the right end)
        if (i === sign) K.sign(f, a + Math.min(1.45, (b - a) / 2), 1.62, 'YOUNG HALL', 0.26, { font: 'Helvetica, Arial, sans-serif', weight: '600', color: '#f3f3ef', spacing: 0.05, o: -0.035 });
      }
    });
  };

  // ---------------------------------------------------------------- tower
  const tFaces = TOWER.map((_, i) => faceOf(TOWER, i));
  RK.veil(() => {
  tFaces.forEach((f, i) => {
    const free = spans(f, lowRings);
    if (CW.has(i)) {
      curtainWall(K, GLW, f, 0, f.L, YS, { mull: B.alum, dark: 0.3, mw: 0.05 });
      for (const [a, b] of free) {
        if (i === 8) continue; // entrance under the porte cochere
        if (b - a < 4) { limeWall(K, f, a, b, 0, H.GF - 0.6); fBox(B.lime, f, a, b, -0.02, 0.3, H.GF - 0.6, H.GF, 1 / 2.5); continue; }
        const types = GFT[i] || Array.from({ length: Math.max(1, Math.round((b - a) / 6.25)) }, (_, k) => WEST[(k + i) % WEST.length]);
        gfFace(f, a, b, types, { sign: i === 7 ? 3 : -1 });
      }
    } else {
      // limestone end / stair walls; one vertical window strip on the south end (near the east corner) and the north stair
      const strip = i === 14 ? [1.0, 2.4] : i === 2 ? [f.L / 2 - 0.7, f.L / 2 + 0.7] : null;
      const door = strip ? [strip[0] - 0.3, strip[1] + 0.3] : null;
      limeWall(K, f, 0, f.L, 0, H.GF - 0.6, door ? [[door[0], 0, door[1], 2.6]] : []);
      fBox(B.lime, f, 0, f.L, -0.02, 0.3, H.GF - 0.6, H.GF, 1 / 2.5);
      limeWall(K, f, 0, f.L, H.GF, H.WTOP, strip ? [[strip[0], YS[0], strip[1], YS[9]]] : [], { pw: 1.5, ph: 1.31 });
      if (strip) {
        K.reveals(LIME, f, strip[0], YS[0], strip[1], YS[9], 0.18);
        const sf = { ...f, P: (s, y, o) => f.P(s, y, o - 0.18) };
        curtainWall(K, GLW, sf, strip[0], strip[1], YS.slice(0, 10), { mod: 1.4, dark: 0.7, mull: B.dark });
        // the tower doors open into closed stair rooms on the plan: they stay shut (the storefront is the way in)
        doorSet(K, f, door[0], door[1], 2.6, { n: 2, transom: 0.45, door: B.alum, rev: LIME, lite: 5 });
        fBox(B.conc, f, door[0] - 0.4, door[1] + 0.4, -0.02, 1.4, 0, 0.12, 1 / 3);
        sconce(K, f, door[1] + 0.35, 2.4);
      }
    }
  });
  // main entrance behind the porte cochere: storefront with two door pairs (its glass veiled, the pairs open)
  {
    const f = tFaces[8], ds = [f.L * 0.33, f.L * 0.67], gT = B.glassT;
    B.glassT = B.glass;
    K.store(f, 0.7, f.L - 0.7, 3.0, { doors: ds, open: ds, dep: 0.5, inter: null, fr: B.alum, mw: 1.25, tr: 2.4 });
    B.glassT = gT;
    for (const c of ds) RK.door(f, c - 1.0, c + 1.0, { y0: 0.02, y1: 2.25, o: 0.5 });
    limeWall(K, f, 0, f.L, 0, H.GF - 0.6, [[0.7, 0, f.L - 0.7, 3.0]]);
    fBox(B.lime, f, 0, f.L, -0.02, 0.3, H.GF - 0.6, H.GF, 1 / 2.5);
  }
  // roof: parapet + aluminium coping, the raised west strip, penthouse, elevator overrun, plant
  K.roof(TOWER, H.ROOF, { ph: H.WTOP - H.ROOF, pw: 0.3, cope: B.alum, wallBuf: LIME });
  K.prism(LIME, SPINE, H.ROOF, H.SPINE, B.alum);
  K.prism(CORR, PEN, H.ROOF, H.PEN, B.roof);
  for (const f of [0, 1, 2, 3].map((i) => faceOf(PEN, i))) fBox(B.dark, f, -0.05, f.L + 0.05, -0.05, 0.08, H.PEN - 0.18, H.PEN + 0.02, 1);
  K.prism(LIME, ELEV, H.ROOF, H.ELEV, B.roof);
  for (const [x, z, w, d, h] of [[285.5, 447, 3.2, 2.2, 1.4], [286, 461, 2.4, 1.8, 1.1], [286, 530, 3.2, 2.2, 1.4], [285, 541, 2.4, 1.8, 1.1], [286.5, 518, 2.0, 1.6, 1.0]]) K.rtu(x, z, w, d, h, H.ROOF);
  for (const [x, z] of [[283, 452], [288, 470], [283, 520], [288, 545], [289, 440]]) vent(K, x, z, H.ROOF);

  // ---------------------------------------------------------------- one-storey west pieces
  for (const [ring, top] of LOW) {
    ring.forEach((_, i) => {
      const f = faceOf(ring, i), p = f.P(f.L / 2, 0, 0.3);
      if (inPoly(p[0], p[2], TOWER)) return;
      if (f.L < 6) { limeWall(K, f, 0, f.L, 0, top - 0.55); fBox(B.lime, f, 0, f.L, -0.02, 0.25, top - 0.55, top - 0.08, 1 / 2.5); return; }
      const types = Array.from({ length: Math.max(1, Math.round(f.L / 6.25)) }, (_, k) => ['brick', 'band', 'lime'][(k + i) % 3]);
      gfFace(f, 0, f.L, types, { top: top - 0.08, fh: 0.5 });
    });
    K.roof(ring, top - 0.55, { ph: 0.47, pw: 0.25, cope: B.alum, wallBuf: LIME });
  }
  });

  // ---------------------------------------------------------------- porte cochere (x01): white slab, scalloped fascia, posts
  const POSTS = [];
  for (const x of [297.3, 304.7]) for (const z of [488.4, 492.55, 496.7]) POSTS.push([x, z]);
  {
    fillPoly(B.wfr, PC, H.PC0 + 0.32, 0.5); fillPoly(B.wfr, PC, H.PC0 + 0.06, 0.5);
    const edge = [[292.6, 487.9], [305.2, 487.9], [305.2, 497.2], [292.6, 497.2]];
    waveFascia(K, edge, H.PC0 + 0.2, { span: 2.1, a: H.PC1 - H.PC0 - 0.2, th: 0.2, seg: 8 });
    waveFascia(K, edge.map(([x, z]) => [x + (x > 299 ? -0.06 : 0), z + (z < 492 ? 0.06 : -0.06)]), H.PC0 + 0.2, { span: 2.1, a: 0.06, th: 0.2, seg: 1 });
    for (const [x, z] of POSTS) { vCyl(B.wfr, x, z, 0.11, 0, H.PC0 + 0.06, 10); vCyl(B.wfr, x, z, 0.16, 0, 0.12, 10); }
    for (let x = 294.0; x < 304.5; x += 2.4) for (const z of [490.0, 495.1]) rBox(B.lamp, x, z, 0.16, 0.16, 0, H.PC0 + 0.04, H.PC0 + 0.06, 1);
  }

  // ---------------------------------------------------------------- far LOD
  const fCW = K.farMat('ygcw', std({ map: curtainFarTex(), roughness: 0.3, metalness: 0.3 }));
  const fLime = K.farMat('yglime', std({ color: 0xd3cdc0, roughness: 0.9 }));
  const fGF = K.farMat('yggf', std({ color: 0x8f8d86, roughness: 0.8 }));
  const fMet = K.farMat('ygmet', std({ color: 0x8e9294, roughness: 0.6 }));
  const fWh = K.farMat('ygwh', std({ color: 0xf0f0ec, roughness: 0.7 }));
  tFaces.forEach((f, i) => {
    if (CW.has(i)) {
      const U = f.L / 1.25, V = (H.WTOP - H.GF) / H.FL;
      fCW.q(f.P(0, H.GF, 0.03), f.P(f.L, H.GF, 0.03), f.P(f.L, H.WTOP, 0.03), f.P(0, H.WTOP, 0.03), 1, 1, [[0, 0], [U, 0], [U, V], [0, V]]);
      fq(fGF, f, 0, 0, f.L, H.GF, 0.03);
    } else fq(fLime, f, 0, 0, f.L, H.TOP, 0.03);
  });
  const farPrism = (buf, ring, y0, y1) => { ring.forEach((_, i) => { const f = faceOf(ring, i); fq(buf, f, 0, y0, f.L, y1, 0.02); }); fillPoly(buf, ring, y1, 0.3); };
  K.farRoof(TOWER, H.TOP);
  farPrism(fLime, SPINE, H.ROOF, H.SPINE); farPrism(fMet, PEN, H.ROOF, H.PEN); farPrism(fLime, ELEV, H.ROOF, H.ELEV);
  for (const [ring, top] of LOW) { farPrism(fLime, ring, 0, top); }
  fillPoly(fWh, PC, H.PC1 - 0.1, 0.5);

  // ---------------------------------------------------------------- site: curved drive, walks, lawns, beds, trees
  const S = siteKit(K, { PAD, SITE, rings: [TOWER, ...lowRings, PC] });
  // the U-shaped driveway from Grant St under the porte cochere (the road layer is cleared inside the pad)
  const DRIVE = [[311.5, 464.6], [307.7, 468.4], [304.4, 471.8], [302.1, 475.6], [300.7, 479.8], [300.2, 483.5], [300.1, 487.9], [300.2, 497.2], [300.6, 506.2], [301.9, 510.2], [304.5, 514.3], [308.2, 517.1], [311.5, 518.5]];
  K.walk(DRIVE, 5.0, B.asph, 0.05);
  S.walks();
  K.pave(rect(292.6, 487.9, 297.6, 497.2), B.conc, 0.075); // entrance apron under the canopy
  // beds of spreading junipers along the east base (x02) and a planted strip behind a low brick wall on the street (x01)
  const bedAlong = (f, s0, s1, dep = 1.9) => {
    fillPoly(B.mulch, [[f.P(s0, 0, 0)[0], f.P(s0, 0, 0)[2]], [f.P(s1, 0, 0)[0], f.P(s1, 0, 0)[2]], [f.P(s1, 0, dep)[0], f.P(s1, 0, dep)[2]], [f.P(s0, 0, dep)[0], f.P(s0, 0, dep)[2]]], 0.05, 0.3);
    for (let s = s0 + 0.8; s < s1 - 0.6; s += 1.5 + R() * 0.4) { const p = f.P(s, 0, dep * 0.45 + (R() - 0.5) * 0.3); juniper(K, p[0], p[2], 0.85 + R() * 0.35); }
  };
  bedAlong(tFaces[5], 1.0, tFaces[5].L - 0.5); bedAlong(tFaces[7], 0.8, tFaces[7].L - 0.4); bedAlong(tFaces[9], 0.4, tFaces[9].L - 0.8); bedAlong(tFaces[11], 0.6, tFaces[11].L - 0.8);
  K.lowWall([[306.1, 475.5], [306.1, 510.5]], 0.5, 0.3);
  shrubRow(K, [306.0, 476.0], [306.0, 510.0], 2.6, { density: 0.8 });
  hydrant(K, 306.9, 521.8);
  // lawns: north and south of the drive, the island, the west strip along the parking lot, the south end
  const lawns = [
    [[291.3, 433.0], [306.6, 433.0], [306.6, 465.8], [303.3, 469.4], [300.6, 473.8], [299.3, 478.5], [298.7, 483.0], [298.6, 487.8], [292.7, 487.8], [292.4, 459.4], [291.3, 459.4]],
    [[292.9, 497.5], [298.5, 497.5], [298.8, 505.0], [300.2, 510.0], [302.8, 514.4], [306.6, 517.8], [306.6, 557.5], [292.5, 557.5], [292.3, 549.9], [292.1, 526.6], [293.0, 526.6]],
    [[302.6, 480.0], [304.0, 474.5], [306.6, 471.5], [306.6, 514.5], [304.2, 511.5], [302.8, 506.0], [302.4, 497.0]],
    rect(270.5, 429.6, 277.0, 557.5),
    [[277.0, 549.8], [281.1, 549.8], [281.1, 553.3], [291.5, 553.3], [291.5, 549.9], [292.3, 549.9], [292.5, 557.5], [277.0, 557.5]],
  ];
  const lamps = S.lamps();
  const TL = [[302.5, 531.0, 'maple', 0.55], [304.0, 546.0, 'linden', 0.5], [272.4, 470.0, 'locust', 0.5], [272.4, 513.0, 'locust', 0.5], [272.4, 438.0, 'maple', 0.45]];
  const keepT = SITE.trees.filter(([x, z]) => S.inPad(x, z) && !S.inBldg(x, z, 3));
  const trees = K.trees([...keepT, ...TL]);
  const SPR = [[295.8, 504.0, 7.5, 2.0]];
  for (const [x, z, h, r] of SPR) spruce(K, x, z, h, r);
  for (const l of lawns) K.lawnPoly(l);

  // TOWER and LOW: the room-kit's skin, floor and upper-storey colliders
  const solids = [
    ...POSTS.map(([x, z]) => ({ poly: rect(x - 0.14, z - 0.14, x + 0.14, z + 0.14), top: H.PC0 + 0.06, surface: 'metal' })),
    { poly: rect(305.95, 475.5, 306.25, 510.5), top: 0.5 },
    ...trunkSolids([...keepT, ...TL]),
    ...trunkSolids(SPR, 0.25, 2.5),
  ];
  const view = { x: 309, z: 492, yaw: Math.PI / 2 };
  const out = K.finish({ id: ID, G, baseY, pad: PAD, C, FAR: 330, trees, solids, clear: [PAD], view, replaces: ['way/117396581'], extra: { lamps: lamps.length } });
  // raised solids: porte cochere slab, roof strip, penthouse, elevator overrun
  for (const [poly, y0, y1, surface] of [[PC, H.PC0, H.PC1, 'metal'], [SPINE, H.ROOF, H.SPINE, 'concrete'], [PEN, H.ROOF, H.PEN, 'metal'], [ELEV, H.ROOF, H.ELEV, 'concrete']]) out.solids.push({ poly, baseY: baseY + y0, topY: baseY + y1, surface });
  return RK.finish(out, { covers: [TOWER, ...lowRings] });
}
