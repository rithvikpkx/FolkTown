// Winifred Parker Hall (OSM way/327303065), N side of 3rd Street east of Krach. Module id stays `tss`: the building opened in 2014 as
// Third Street Suites (Sasaki), was briefly "Griffin Residence Hall South" (2020) and was renamed for Winifred Parker in 2021
// (Frieda Parker Hall, ex Griffin North, is its sister across the lawn: see frieda-parker.js). build(G, zone) -> contract object.
// alt/fields-corec hero upgrade (refs: reference/alt/tss/* Sasaki photos: dusk corner from 3rd St SE, west green day + dusk, storefront;
//   tour-TSS.jpg from the SE; Purdue VPSL 2021 photo; ESRI aerial).
// Form: 6-storey dark red-brown brick residence hall, E-plan: south bar on 3rd St, east bar on the Third Street mall, two west stubs;
//   the courtyards open WEST onto the lawn and their back walls are light-grey metal panel + glass grids (green photo).
//   Ground floor 4 m: glazed storefront bays (lounges, cafe) between brick piers with a slim light canopy blade; precast band at the 2nd
//   floor line; upper floors narrow tall punched lights (single, and pairs on the mall face) with precast heads and sills; thin cornice.
//   SE corner: a tower rising ~2 m above the roof, angled front clad in silver panels with big 2-light windows and a glass strip, and a
//   gold-tinted glass stair on its east return (dusk photo); entrance with canopy at its foot; glass column at the SW end (green photo).
//   On the mall a low brick garden wall closes a canopied patio (OSM bump, aerial). Brick monument sign on 3rd St, bikes, beds, young trees.
// m: measured (OSM ring, photo pixel ratios, aerial); g: guessed.
import { Vector3 } from 'three';
import { std } from './lib/common.js';
import { farTex, pbr } from './lib/g5-farwest-kit.js';
import { glassT, hallKit, panelTex, pgGlass, signTex } from './lib/alt-fields-corec-halls.js';
import data from './data/tss.json';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/tss.json';

const RING = data.osm['way/327303065'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]);
const FR = RING.filter((_, i) => ![5, 11, 14, 19, 20, 21, 22, 33].includes(i)); // facade ring: collinear points dropped
const G1 = 4.0, ST = 2.8, ROOF = G1 + ST * 5, TOP = ROOF + 0.7; // m: LiDAR 18.4; tall ground floor + 5 upper floors
const FLs = [G1, G1 + ST, G1 + 2 * ST, G1 + 3 * ST, G1 + 4 * ST];
const TT = TOP + 2.0; // m: dusk/tour photos: the SE tower stands about one storey-fraction above the parapet
const SB = [1 / 1.9, 1 / 0.95];
const C = [-525, -50];
const TOWER = [[-517.67, -24.5], [-509.32, -22.3], [-509.33, -27.1], [-517.67, -27.1]];
// team world: the forecourt between the south face and the 3rd St walk is laid at the module lift (-0.136), but the terrain falls
// north to -0.6 at the walk (probed 2026-12-06), so it floated up to 0.45 m. It is laid as a 2 m grid (world UVs, seamless) and
// draped in afterLift, blending from the lift within 0.4 m of the facade to the terrain 2 m out, so the beds and doors stay put.
const clipBox = (ring, x0, z0, x1, z1) => {
  let P = ring;
  for (const [ax, lim, lo] of [[0, x0, true], [0, x1, false], [1, z0, true], [1, z1, false]]) {
    const out = [], ins = (p) => (lo ? p[ax] >= lim : p[ax] <= lim);
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ia = ins(a); if (ia) out.push(a); if (ia !== ins(b)) { const t = (lim - a[ax]) / (b[ax] - a[ax]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
    if ((P = out).length < 3) return null;
  }
  return P;
};
const gridFill = (K, buf, ring, y, s, c) => {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), X0 = Math.min(...xs), X1 = Math.max(...xs), Z0 = Math.min(...zs), Z1 = Math.max(...zs);
  for (let x = X0; x < X1 - 1e-6; x += c) for (let z = Z0; z < Z1 - 1e-6; z += c) { const p = clipBox(ring, x, z, Math.min(x + c, X1), Math.min(z + c, Z1)); if (p) K.fillPoly(buf, p, y, s); }
};
const FORE = [-560.5, -26.5, -494, -8], FORE_T = ([, z]) => z > -21.5; // forecourt drape box; the five forecourt trees

export async function build(G, zone) {
  const K = hallKit('tss', {
    brick: pbr('bricks085', { color: 0xc68f7c, ns: 0.9 }), // m: photos: darker red-brown than Krach
    glass: pgGlass({ room: [3.2, ST, 4.2], base: G1, lit: 0.5, seed: 11, blinds: 0.75 }), // dorm rooms on the 2.8 m floor grid
    farW: std({ map: farTex({ wall: '#6e3a30', win: '#34414c', frame: '#c9c4ba', bay: 3.1, storey: ST, ww: 0.85, wh: 1.9, sill: 0.45 }), roughness: 0.9 }),
    sign: std({ map: signTex([['WINIFRED PARKER', 0.17, 0.3, 'Georgia, serif'], ['HALL', 0.17, 0.55, 'Georgia, serif'], ['PURDUE UNIVERSITY RESIDENCES', 0.075, 0.82]], { w: 512, h: 300, fg: '#f2f2ee', bg: '#1e1f22', bar: '#c9a44a' }), roughness: 0.6 }),
    panelW: std({ map: panelTex({ col: '#d3d2ce', joint: '#9d9a94', pw: 1.5, ph: 0.7 }), roughness: 0.5, metalness: 0.2 }),
    silver: std({ color: 0xc9cccc, roughness: 0.4, metalness: 0.45 }),
    gold: glassT({ color: 0x8c7a3c, opacity: 0.42 }), // m: tour photo: gold-green stair glazing
    bronze: std({ color: 0x3a342b, roughness: 0.5, metalness: 0.5 }),
    mull: std({ color: 0xa8a48e, roughness: 0.45, metalness: 0.5 }), // m: tour photo: pale champagne mullions on the gold stair
    blueG: glassT({ color: 0x3d6c93, opacity: 0.45 }), // m: tour photo: blue tower glazing
    canopy: std({ color: 0xdcdcd8, roughness: 0.5, metalness: 0.3 }),
  });
  const { B, F } = K;
  const faces = K.ringFaces(FR);
  const midP = (f) => f.P(f.L / 2, 0);
  const fid = (x, z) => faces.find((f) => Math.hypot(midP(f)[0] - x, midP(f)[2] - z) < 1.3);
  const F_S = fid(-535.96, -24.5), F_T = fid(-513.5, -23.4), F_TE = fid(-509.33, -24.7), F_SE = fid(-507.63, -27.1), F_E1 = fid(-505.95, -33.23);
  const F_B1 = fid(-504.6, -39.36), F_B2 = fid(-503.3, -47.0), F_B3 = fid(-504.5, -54.63), F_E2 = fid(-505.72, -74.9), F_N = fid(-521.42, -102.01);
  const F_WN = fid(-532.8, -93.9), F_WM = fid(-533.15, -63.24), F_SW = fid(-556.05, -29.0), F_CN = fid(-536.8, -40.88), F_W0 = fid(-557.63, -36.9);
  const COURT = new Set([fid(-515.95, -78.7), fid(-518.48, -52.73), fid(-515.98, -45.7), fid(-517.2, -50.5)]);
  const win = { reveal: B.precast, frame: B.frame, fw: 0.05, fd: 0.05, dep: 0.22, sill: { h: 0.12, o: 0.07, ext: 0.08 }, lintel: { h: 0.32, o: 0.03, ext: 0.1 }, blinds: 0.55, rows: [] };
  const storeO = { dep: 0.4, bay: 1.5, rows: [3.0], mw: 0.07, md: 0.1, frame: B.frame, kick: 0.25, ceil: G1 - 0.3, dI: 5.5 };

  // column layout centred in [s0, s1]: pattern chars S (single light) / P (pair sharing the pier rhythm) / - (blank pier)
  const layout = (s0, s1, pitch, pat = 'S') => { const n = Math.max(1, Math.floor((s1 - s0) / pitch + 0.01)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2; return Array.from({ length: n }, (_, i) => [st + i * pitch, pat[i % pat.length]]); };
  // brick face: cols [[c, type]], ground 'store' | 'win' | 'none', storeTex, segs (store segments)
  const brickFace = (f, cols, o = {}) => {
    const holes = [], items = [];
    const W = (s0, s1, y0, y1, oo = {}) => { holes.push([s0, y0, s1, y1]); items.push(() => K.win(f, s0, y0, s1, y1, { ...win, ...oo })); };
    for (const [c, t] of cols) for (const y of o.floors ?? FLs) {
      const y0 = y + 0.5, y1 = y + 2.35;
      if (t === 'S') W(c - 0.42, c + 0.42, y0, y1);
      else if (t === 'P') { W(c - 0.95, c - 0.15, y0, y1); W(c + 0.15, c + 0.95, y0, y1); }
      else if (t === 'W') W(c - 0.75, c + 0.75, y0, y1, { cols: 2, fw: 0.06 }); // m: dusk photo: wider 2-light window at the tower end of the mall face
      else if (t === 'T') { W(c - 1.6, c - 0.95, y0, y1); W(c - 0.33, c + 0.33, y0, y1); W(c + 0.95, c + 1.6, y0, y1); } // m: green photo: groups of three on the stub ends
    }
    if (o.ground === 'store') for (const [s0, s1, tex, doors] of o.segs ?? [[0.7, f.L - 0.7, o.storeTex ?? 'lounge']]) { holes.push([s0, 0.1, s1, G1 - 0.25]); items.push(() => K.store(f, s0, s1, 0.1, G1 - 0.25, { ...storeO, tex, doors, ends: [true, true] })); }
    else if (o.ground === 'win') for (const [c, t] of cols) { const w = t === 'S' ? 0.55 : t === 'T' ? 2.0 : 1.1; W(c - w, c + w, 0.75, G1 - 0.55, { cols: t === 'S' ? 1 : 2, rows: [G1 - 1.3], blinds: 0.3 }); }
    const y0w = o.y0 ?? 0, y1w = o.y1 ?? TOP;
    K.wall(B.precast, f, 0, y0w, f.L, Math.max(y0w, 0.5), holes, 0.5, 0.5);
    K.wall(B.brick, f, 0, Math.max(y0w, 0.5), f.L, y1w, holes, SB[0], SB[1]);
    if (y0w < G1) K.blk(B.precast, f, 0, G1 - 0.2, f.L, G1 + 0.12, 0, 0.07, 0.5, 0.5); // m: VPSL / dusk photos: light band at the 2nd floor line
    if (cols.length && !o.floors) K.blk(B.precast, f, 0, FLs[4] + 0.36, f.L, FLs[4] + 0.47, 0, 0.05, 0.5, 0.5); // m: tour photo zoom: slim stringcourse at the top-floor sills
    K.blk(B.precast, f, -0.15, TOP - 0.42, f.L + 0.15, TOP - 0.12, 0, 0.16, 0.5, 0.5); // thin cornice under the metal coping
    if (o.ground === 'store' && o.blade !== false) K.blk(B.canopy, f, 0.4, 2.95, f.L - 0.4, 3.08, 0, 0.85); // m: dusk zoom: slim light canopy blade with clerestory above
    for (const it of items) it();
    K.quad(F.farW, f, 0, y0w, f.L, y1w, 0, 1 / 3.1, 1 / ST);
  };
  const PANEL = [1 / 1.5, 1 / 0.7];
  const panelFace = (f) => { // m: green photo: courtyard backs, light-grey panels framing a grid of big 2-light windows; glazed ground floor
    const n = Math.max(1, Math.round((f.L - 0.6) / 2.9)), bw = (f.L - 0.6) / n, holes = [], items = [];
    for (let i = 0; i < n; i++) { const a = 0.3 + i * bw + 0.3, b = 0.3 + (i + 1) * bw - 0.3; for (const y of FLs) { const y0 = y + 0.35, y1 = y + 2.55; holes.push([a, y0, b, y1]); items.push(() => K.win(f, a, y0, b, y1, { ...win, frame: B.white, fw: 0.06, cols: 2, rows: [y + 0.95], sill: null, lintel: null, dep: 0.18, reveal: B.panelW })); } }
    if (f.L > 4) { holes.push([0.4, 0.1, f.L - 0.4, G1 - 0.25]); items.push(() => K.store(f, 0.4, f.L - 0.4, 0.1, G1 - 0.25, { ...storeO, tex: 'study', dI: 4.5, frame: B.white })); }
    K.wall(B.panelW, f, 0, 0, f.L, TOP, holes, PANEL[0], PANEL[1]);
    for (const y of FLs) K.blk(B.silver, f, 0, y - 0.1, f.L, y + 0.05, 0, 0.06);
    K.blk(B.silver, f, -0.1, TOP - 0.35, f.L + 0.1, TOP - 0.1, 0, 0.14);
    for (const it of items) it();
    K.quad(F.panelW, f, 0, 0, f.L, TOP, 0, PANEL[0], PANEL[1]);
  };
  const glassBay = (f, s0, s1, y0, y1, frame, tex, top, dI = 3.2) => { // full-height framed glass column: a lit store box per floor (stair / lounge bays)
    const lv = [y0, ...FLs.filter((y) => y > y0 + 0.5 && y < y1 - 0.5), ...(top ? [top] : [])];
    for (let k = 0; k < lv.length; k++) { const a = lv[k], b = k + 1 < lv.length ? lv[k + 1] : y1; K.store(f, s0, s1, a + 0.02, b - 0.02, { dep: 0.25, dI, frame, xs: [s0, (s0 + s1) / 2, s1], rows: [], kick: k ? 0.05 : 0.2, tex, furn: false, ends: [false, false], reveal: false }); }
    for (const y of lv.slice(1)) K.blk(frame, f, s0, y - 0.09, s1, y + 0.07, -0.3, 0.0);
  };

  for (const f of faces) {
    if (f === F_T || f === F_TE || f === F_B1 || f === F_B2 || f === F_B3) continue; // tower + patio: below
    if (COURT.has(f)) { panelFace(f); continue; }
    if (f === F_S) brickFace(f, layout(1.2, 36.0, 3.25, 'SSP'), { ground: 'store', segs: [[1.0, 7.4, 'lounge'], [8.0, 14.6, 'lounge'], [15.2, 21.8, 'cafe', [18.5]], [22.4, 29.0, 'cafe'], [29.6, 35.9, 'lounge', [32.7]]] }); // m: dusk zoom: storefront bays between brick piers; cafe with round logo
    else if (f === F_SW) { // m: green photo: white-framed glass column at the SW end
      K.wall(B.brick, f, 0, 0, 0.3, TOP, [], SB[0], SB[1]); K.wall(B.brick, f, f.L - 0.3, 0, f.L, TOP, [], SB[0], SB[1]); K.blk(B.brick, f, 0.3, ROOF + 0.1, f.L - 0.3, TOP, -0.25, 0, SB[0], SB[1]);
      glassBay(f, 0.3, f.L - 0.3, 0.05, ROOF + 0.1, B.white, 'lounge');
      K.blk(B.precast, f, -0.15, TOP - 0.42, f.L + 0.15, TOP - 0.12, 0, 0.16, 0.5, 0.5); K.quad(F.white, f, 0, 0, f.L, TOP, 0);
    } else if (f === F_SE) { // entrance at the foot of the tower (dusk photo: doors under a canopy)
      brickFace(f, [], { ground: 'store', segs: [[0.3, f.L - 0.3, 'lobby', [f.L / 2]]], blade: false });
      K.blk(B.canopy, f, -0.6, 3.55, f.L + 0.2, 3.85, 0, 2.2); for (const s of [0.6, f.L - 0.6]) K.tube(B.steel, f.P(s, 3.85, 2.0), f.P(s, 6.2, 0), 0.03, 4);
    } else if (f === F_E1) brickFace(f, [[2.4, 'W'], [5.6, 'S'], [8.0, 'S'], [10.6, 'P']], { ground: 'store', segs: [[0.6, f.L - 0.6, 'lounge', [6.2]]] }); // m: dusk east zoom
    else if (f === F_E2) brickFace(f, layout(0.8, f.L - 0.8, 3.0, 'SPS'), { ground: 'win' });
    else if (f === F_N) brickFace(f, layout(1.0, f.L - 1.0, 3.0, 'SP'), { ground: 'win' });
    else if (f === F_WN || f === F_WM) brickFace(f, [[f.L / 2 - 4.2, 'T'], [f.L / 2 + 4.2, 'T']], { ground: 'win' }); // m: green photo: two groups of three on each stub end
    else if (f === F_CN) brickFace(f, layout(1.0, f.L - 1.0, 3.1, 'SSP'), { ground: 'store', segs: [[1.0, 13.0, 'study'], [13.6, 25.6, 'lounge', [19.6]], [26.2, 40.6, 'study']] }); // m: green photo: glazed ground on the courtyard side
    else if (f === F_W0) brickFace(f, [[f.L / 2, 'P']], { ground: 'win' });
    else if (f.L > 6) brickFace(f, layout(0.8, f.L - 0.8, 3.1, 'SSP'), { ground: 'win' });
    else if (f.L > 2.6) brickFace(f, [[f.L / 2, 'S']], { ground: 'none' });
    else { K.wall(B.brick, f, 0, 0, f.L, TOP, [], SB[0], SB[1]); K.blk(B.precast, f, -0.15, TOP - 0.42, f.L + 0.15, TOP - 0.12, 0, 0.16, 0.5, 0.5); K.quad(F.farW, f, 0, 0, f.L, TOP, 0, 1 / 3.1, 1 / ST); }
  }

  // ---- patio on the mall (OSM bump): low brick garden wall, canopy from the main face, storefront + upper floors on the main face behind
  for (const f of [F_B1, F_B2, F_B3]) { K.wall(B.brick, f, 0, 0, f.L, 1.8, [], SB[0], SB[1]); K.blk(B.precast, f, -0.05, 1.8, f.L + 0.05, 1.92, -0.4, 0.05); K.quad(F.farW, f, 0, 0, f.L, 1.9, 0); }
  { const fm = K.face([-505.96, -39.36], [-505.65, -54.63], [1, 0]);
    brickFace(fm, layout(0.8, fm.L - 0.8, 3.0, 'PS'), { ground: 'store', segs: [[0.5, fm.L - 0.5, 'dining', [fm.L / 2]]], blade: false });
    K.fillPoly(B.canopy, [[-505.95, -39.4], [-503.3, -39.4], [-503.4, -54.6], [-505.65, -54.6]], 4.0, 0.5); K.fillPoly(B.frame, [[-505.65, -54.6], [-503.4, -54.6], [-503.3, -39.4], [-505.95, -39.4]], 3.72, 0.5);
    for (const f of [F_B1, F_B2, F_B3]) K.blk(B.canopy, f, 0, 3.72, f.L, 4.0, -0.1, 0.05);
    for (let z = -41.5; z > -54; z -= 3) K.vCyl(B.lampglass, -504.5, z, 0.09, 3.68, 3.71, 8); // soffit downlights
  }

  // ---- SE tower: angled front in silver panels (glass strip + big 2-light window per floor), gold glass stair on the east return
  // m: tour photo zoom: grey panel frame holding a narrow and a wide glass column (4 lights) per floor, grey spandrels at each floor;
  // the gold-green stair column beside it is a light grid (two transoms per floor), not heavy bands
  { const f = F_T, sP = 6.0, holes = [], items = [], lv = [...FLs, ROOF + 0.2, TT - 0.7];
    const cols = [[0.5, 1.7, [0.5, 1.7]], [2.1, sP - 0.4, [2.1, 2.1 + (sP - 2.5) / 3, 2.1 + (2 * (sP - 2.5)) / 3, sP - 0.4]]];
    for (let k = 0; k + 1 < lv.length; k++) for (const [a, b, xs] of cols) {
      const y0 = lv[k] + 0.3, y1 = lv[k + 1] - 0.3; holes.push([a, y0, b, y1]);
      items.push(() => K.store(f, a, b, y0, y1, { dep: 0.18, dI: 4.2, frame: B.silver, xs, rows: [y0 + 0.75], kick: 0.04, tex: 'lounge', furn: false, reveal: B.silver, mw: 0.06, md: 0.08, ceil: y1 + 0.25 }));
    }
    holes.push([0.5, 0.1, sP - 0.4, G1 - 0.3]); items.push(() => K.store(f, 0.5, sP - 0.4, 0.1, G1 - 0.3, { ...storeO, frame: B.silver, tex: 'lobby', dI: 4 }));
    K.wall(B.silver, f, 0, 0, sP, TT, holes);
    K.blk(B.silver, f, -0.25, 0, 0.5, TT + 0.1, -0.1, 0.2); K.blk(B.silver, f, sP - 0.4, 0, sP + 0.15, TT + 0.1, -0.1, 0.25); // m: tour photo: grey frame piers
    K.blk(B.silver, f, -0.25, TT - 0.5, f.L + 0.1, TT + 0.1, -0.5, 0.25);
    const sv = B.glassT; B.glassT = B.blueG;
    try { for (const it of items) it(); } finally { B.glassT = sv; }
    B.glassT = B.gold;
    try {
      glassBay(f, sP + 0.15, f.L - 0.05, 0.05, TT - 0.5, B.mull, 'atrium', ROOF + 0.4, 1.4);
      // stair behind the east return; its box must stay inside the angled tower (the front is only ~0.6 m behind the return's south end)
      const g = F_TE; K.stairHall(g, 1.3, g.L - 0.2, 0.05, TT - 0.5, [...FLs, ROOF + 0.4], { dep: 0.3, dI: 2.3, single: true, dS: 0.25, wS: 1.2, sa: 1.6, sb: g.L - 0.5, tex: 'atrium', slabs: [[1.3, g.L - 0.2, -1.6]] });
      K.quad(B.gold, g, 0.15, 0.05, 1.3, TT - 0.5, -0.3);
      for (const y of [...FLs, ROOF + 0.4]) for (const yy of [y, y + ST / 2]) K.blk(B.mull, g, 0.15, yy - 0.05, g.L - 0.2, yy + 0.05, -0.33, -0.22);
      for (const s of [0.15, g.L / 2, g.L - 0.2]) K.blk(B.mull, g, s - 0.04, 0.05, s + 0.04, TT - 0.5, -0.33, -0.22);
      K.blk(B.silver, g, -0.1, TT - 0.5, g.L + 0.2, TT + 0.1, -0.5, 0.25); K.blk(B.silver, g, g.L - 0.2, 0, g.L + 0.2, TT, -0.3, 0.2);
    } finally { B.glassT = sv; }
    K.quad(F.silver, f, 0, 0, f.L, TT, 0); K.quad(F.gold, F_TE, 0, 0, F_TE.L, TT, 0);
    // tower walls above the main roof (west + north) and a glass-ribbed lantern roof (aerial: striped skylight)
    for (const [a, b, n] of [[TOWER[3], TOWER[0], [-1, 0]], [TOWER[2], TOWER[3], [0, -1]]]) { const g = K.face(a, b, n); K.wall(B.silver, g, 0, ROOF, g.L, TT + 0.1, [], 1, 1); K.quad(F.silver, g, 0, ROOF, g.L, TT + 0.1, 0); }
    K.fillPoly(B.membrane, TOWER, TT + 0.02, 0.5); K.fillPoly(F.silver, TOWER, TT + 0.1, 0.5);
    for (let i = 1; i < 6; i++) { const t = i / 6, x0 = TOWER[0][0] + (TOWER[1][0] - TOWER[0][0]) * t, z0 = TOWER[0][1] + (TOWER[1][1] - TOWER[0][1]) * t; K.box(B.silver, x0 - 0.05, TT, -27.0, x0 + 0.05, TT + 0.25, z0 - 0.15); }
  }

  // ---- roof: membrane + parapet, overruns, RTUs, hatches (m: aerial)
  K.flatRoof(FR, ROOF, { ph: TOP - ROOF, t: 0.3 });
  K.box(B.coping, -515.5, ROOF, -97.5, -510.8, ROOF + 2.7, -88.5); K.box(B.coping, -514.5, ROOF, -64, -510.2, ROOF + 2.5, -58.5); K.box(B.coping, -541, ROOF, -36.5, -537, ROOF + 2.4, -31);
  K.prism(F.coping, [[-515.5, -97.5], [-510.8, -97.5], [-510.8, -88.5], [-515.5, -88.5]], ROOF, ROOF + 2.7);
  K.rtu(-548, -33, 3.0, 2.0, 1.6); K.rtu(-528, -33, 2.4, 1.8, 1.4); K.rtu(-511.5, -46, 2.4, 1.8, 1.4); K.rtu(-511, -76, 3.0, 2.0, 1.6); K.rtu(-524, -94, 2.4, 1.8, 1.4); K.rtu(-524, -63, 2.2, 1.6, 1.3);
  for (const [x, z] of [[-552, -36], [-534, -29], [-520, -37], [-509, -70], [-527, -98], [-509, -88]]) K.vCyl(B.dark, x, z, 0.18, ROOF, ROOF + 0.12, 8);
  K.box(B.coping, -523, ROOF, -38, -521.6, ROOF + 1.0, -36.6);

  // ---------- site (m: dusk + tour photos, aerial) ----------
  K.paths(data, C, 110);
  gridFill(K, B.conc, [[-558, -24.4], [-509.3, -22.2], [-500, -22], [-500, -12.5], [-560, -13]], 0.05, 0.3, 2); // forecourt to the 3rd St walk (draped in afterLift)
  K.fillPoly(B.conc, [[-505.9, -27.1], [-500, -27.1], [-500, -102], [-505.7, -102]], 0.05, 0.3); // mall walk
  for (const [x0, x1] of [[-555.5, -548.5], [-546, -536.8], [-531, -522.5], [-520, -517.9]]) { // m: dusk photo: low shrub beds along the storefront
    K.fillPoly(B.mulch, [[x0, -23.6], [x1, -23.6], [x1, -21.2], [x0, -21.2]], 0.07, 0.5);
    const pts = []; for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.95) pts.push([x, -22.4 + (K.R() - 0.5) * 0.7]); K.shrubs(pts, 0.45, 0.65);
  }
  { const pts = []; for (let x = -509; x < -500.5; x += 1.0) pts.push([x, -20.8 + (K.R() - 0.5) * 0.5]); K.fillPoly(B.mulch, [[-509.5, -21.8], [-500.5, -21.8], [-500.5, -19.8], [-509.5, -19.8]], 0.07, 0.5); K.shrubs(pts, 0.45, 0.65); }
  { const pts = []; for (let z = -57; z > -95; z -= 1.1) pts.push([-504.6 + (K.R() - 0.5) * 0.4, z]); K.fillPoly(B.mulch, [[-505.6, -56], [-503.6, -56], [-503.6, -96], [-505.6, -96]], 0.07, 0.5); K.shrubs(pts, 0.42, 0.6); }
  // brick monument sign in the bed (m: dusk + tour photos, ~6 bays west of the tower)
  { const sx = -534.2, sz = -20.4; K.box(B.brick, sx - 1.3, 0, sz - 0.35, sx + 1.3, 1.0, sz + 0.35, 0.5); K.box(B.precast, sx - 1.38, 1.0, sz - 0.4, sx + 1.38, 1.08, sz + 0.4); K.box(B.dark, sx - 1.15, 1.08, sz - 0.12, sx + 1.15, 2.3, sz + 0.12);
    for (const [n, zz] of [[[0, 1], sz + 0.125], [[0, -1], sz - 0.125]]) { const f = K.face([sx - 1.1, zz], [sx + 1.1, zz], n); K.sign(B.sign, f, 0, 1.12, 2.2, 2.26, 0.005); } }
  K.bikeRow(-541.5, -20.6, -537, -20.6, 0.75); K.bikeRow(-528.5, -20.6, -526, -20.6, 0.5); K.bikeRow(-500.6, -60, -500.6, -72, 0.55); // m: dusk + tour + VPSL photos
  for (const [x, z] of [[-549, -18.2], [-529.5, -18.4], [-514.5, -19.6], [-501, -34], [-501, -62], [-501, -88]]) K.lamp(x, z);
  for (const [x, z] of [[-506.8, -24.6], [-556.5, -19]]) K.trash(x, z);
  K.bench(-501.3, -46, Math.PI / 2); K.bench(-501.3, -51, Math.PI / 2);
  // west lawn courtyards: grass with a walk to each glazed ground floor
  for (const [z0, z1] of [[-85.6, -71.8], [-54.7, -41.1]]) { K.fillPoly(B.lawnG, [[-533, z0], [-516.3, z0], [-516.3, z1], [-533, z1]], 0.04, 0.25); K.fillPoly(B.conc, [[-533, (z0 + z1) / 2 - 1.2], [-516.3, (z0 + z1) / 2 - 1.2], [-516.3, (z0 + z1) / 2 + 1.2], [-533, (z0 + z1) / 2 + 1.2]], 0.06, 0.3); }
  const trees = [[-552.5, -18.6, 'pear', 0.45], [-543, -18.8, 'linden', 0.5], [-523.5, -18.9, 'pear', 0.45], [-511.5, -19.4, 'linden', 0.45], [-503.5, -20.5, 'pear', 0.42],
    [-499, -42, 'maple', 0.6], [-499, -64, 'linden', 0.6], [-499, -86, 'maple', 0.6], [-528, -80.5, 'linden', 0.5], [-521, -76, 'pear', 0.45], [-528, -48.5, 'linden', 0.5], [-521, -44.2, 'pear', 0.45]]; // m: photos: young narrow trees; birch-like in the courts (g species)
  const out = K.finishH({ solids: [RING], centre: C, trees: trees.filter((t) => !FORE_T(t)), stats: {} }); // forecourt trees: afterLift, on the terrain
  // team world: K.paths(data, C, 110) lays OSM walks flat at the module lift over a 220 m disc, up to ~1 m above the terrain on 3rd St
  // in front of Krach (it buried Krach's bollards and planters). After the lift (so the sprawl lift, and the terrain the loader flattens,
  // stay exactly as they were) drop the walk-ribbon triangles (kit asph / conc / yel) that lie wholly outside TSS's own site;
  // roads.js draws every OSM walk on the terrain. Site work inside the box (forecourt, mall walk, courtyards) is untouched.
  const SITE = [-562, -105, -496, -10], RIB = new Set([K.M.asph, K.M.conc, K.M.yel]);
  out.afterLift = ({ terrain: Tr } = {}) => {
    // all three corners within the site box + 2 m: the 3rd St ribbon is meshed as ~90 m triangles, so a triangle with one corner
    // on the site edge (-561.3, -11.4) still spans the street to x -471 (probe 2026-12-06); any-corner kept it floating 0.5 m.
    const E = 2, v = new Vector3(), inSite = (i, P, M) => { v.fromBufferAttribute(P, i).applyMatrix4(M); return v.x >= SITE[0] - E && v.x <= SITE[2] + E && v.z >= SITE[1] - E && v.z <= SITE[3] + E; };
    out.group.updateMatrixWorld(true);
    out.group.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || !RIB.has(m.material) || !m.geometry?.attributes?.position) return;
      const g = m.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count, keep = [];
      for (let t = 0; t < n; t += 3) { const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2; if (inSite(a, P, m.matrixWorld) && inSite(b, P, m.matrixWorld) && inSite(c, P, m.matrixWorld)) keep.push(a, b, c); }
      if (keep.length === n) return;
      if (!keep.length) { m.visible = false; return; }
      const g2 = g.clone(); g2.setIndex(keep); g2.computeBoundingSphere(); g2.computeBoundingBox(); m.geometry = g2;
    });
    if (Tr) drapeForecourt(out.group, Tr, trees.filter(FORE_T));
  };
  // forecourt drape: every near vertex in the box more than 0.4 m off the building ring moves toward the terrain (full by 2.0 m), so the
  // paving, the lamps, bikes and the monument sign follow the ground; the facade, doors and canopy (inside / on the ring) do not move
  const ringDist = (x, z) => {
    let inside = false, d = Infinity;
    for (let i = 0, j = RING.length - 1; i < RING.length; j = i++) {
      const [ax, az] = RING[i], [bx, bz] = RING[j];
      if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
      const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
      d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
    }
    return inside ? 0 : d;
  };
  const drapeForecourt = (group, Tr, fTrees) => {
    const near = group.children.find((c) => c.name === 'tss-near'), props = group.children.find((c) => c.name === 'props');
    const w = new Vector3(), base = new Vector3();
    if (near) {
      near.updateMatrixWorld(true); near.getWorldPosition(base);
      near.traverse((m) => {
        if (!m.isMesh || m.isInstancedMesh || !m.visible || !m.geometry?.attributes?.position) return;
        const g = m.geometry.clone(), P = g.attributes.position, inv = m.matrixWorld.clone().invert(); let n = 0;
        for (let i = 0; i < P.count; i++) {
          w.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
          if (w.x < FORE[0] || w.x > FORE[2] || w.z < FORE[1] || w.z > FORE[3]) continue;
          const d = ringDist(w.x, w.z); if (d <= 0.4 || (w.y - base.y > 2.5 && d < 2.6)) continue; // facade; canopy blades + entrance canopy (2.2 m deep)
          const k = Math.min(1, (d - 0.4) / 1.6), s = k * k * (3 - 2 * k);
          w.y += (Tr.heightAt(w.x, w.z) - base.y) * s; w.applyMatrix4(inv); P.setXYZ(i, w.x, w.y, w.z); n++;
        }
        if (n) { g.computeBoundingSphere(); g.computeBoundingBox(); m.geometry = g; } else g.dispose();
      });
    }
    if (props?.addTrees && fTrees.length) {
      props.updateMatrixWorld(true); props.getWorldPosition(base);
      props.addTrees(fTrees.map(([x, z, sp, scale]) => ({ x, z, y: Tr.heightAt(x, z) - base.y, ...(sp ? { sp } : {}), ...(scale ? { scale } : {}) })));
    }
  };
  out.view = { x: -482, z: -2, yaw: Math.atan2(-(-522 + 482), -(-32 + 2)) };
  // ground floor from the FMS plan (room kit, auto mode): the tower-foot entrance, the east lounge door, the two mall-face
  // storefront doors and the courtyard door
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(out, { auto: true, stoops: false });
}
