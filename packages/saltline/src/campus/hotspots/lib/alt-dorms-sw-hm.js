// Harrison Hall (1966) and its mirror twin McCutcheon Hall (1963), First Street, West Lafayette. alt/dorms-sw.
// H plan: two 8-storey red-brick slab wings (E-W, ~67 x 12.5 m) joined by one-storey links round two glazed light courts and a
// one-storey commons. The commons front (Harrison east, McCutcheon west) is the signature: nine buff precast breeze-block
// screen panels between brick piers under a deep white fascia, a clipped hedge and massed bikes in front (photos 01, 02).
// Wings: smooth buff limestone base storey with a projecting band at 3 m, then brick (#8C4A3C with flashed headers) with paired
// full-height window strips (white-framed lights over sky-blue spandrels, photos 05, 08, 09); blank end walls with one strip
// near the outer corner and aluminium capitals on the east (Harrison) / west (McCutcheon) end (photo 05). Corrugated grey
// penthouses, one with an open steel frame (photo 03). Raised entrances in limestone link bays with broad steps, rails and
// planters; the south one has a flat white canopy (photo 05). Rear: service court with dock, dumpsters and stalls.
// Geometry is authored in the Harrison frame (OSM way/508846928) and mirrored for McCutcheon: x' = -2260.5 - x, z' = z + 0.6
// (OSM way/508846929 matches to ~0.5 m; its wings are 3-4 m shorter at the court end, cfg.wingW).
import { makeFace, fq, fBox, fRevS, rBox, vCyl, tube, blob, fillPoly, ribbon, inPoly } from './alt-dorms-sw-kit.js';
import { stairs, glazed, siteKit } from './alt-dorms-sw-es.js';

export const SHARED_HM = [[-1233, 194], [-1028, 194], [-1028, 302], [-1233, 302]];
export const HM = { GF: 3.0, FL: 2.45, TOP: 20.4, LINK: 5.4, COMM: 6.1, COMMW: 5.0, BOX: 10.0, SPLIT: -1130.5 };
const sOn = (f, p) => (p[0] - f.A[0]) * f.u[0] + (p[1] - f.A[1]) * f.u[1];
const dOut = (f, p) => (p[0] - f.A[0]) * f.n[0] + (p[1] - f.A[1]) * f.n[1];
const area = (r) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const orient = (r) => (area(r) > 0 ? r.slice().reverse() : r);
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const WINV = [1, 2, 3, 4, 5, 6, 7, 1, 3, 5, 7, 2, 0];

// ---------------------------------------------------------------- plan, Harrison frame (OSM way/508846928 + ortho)
const PLAN = {
  WN: [[-1107.7, 205.2], [-1041, 204.6], [-1040.9, 217.2], [-1107.7, 217.7]],
  WS: [[-1107.3, 279.1], [-1040.8, 278.6], [-1040.7, 291.1], [-1107.2, 291.6]],
  LINKS: [
    [[-1085.9, 217.5], [-1081.6, 217.6], [-1081.4, 228.8], [-1085.8, 228.7]],
    [[-1062.7, 217.5], [-1053.8, 217.3], [-1053.8, 228.6], [-1062.5, 228.6]],
    [[-1085.7, 267.5], [-1081, 267.6], [-1081, 278.9], [-1085.7, 279]],
    [[-1062.3, 267.5], [-1053.6, 267.4], [-1053.5, 278.7], [-1062.2, 278.8]],
  ],
  CE: [[-1095, 228.7], [-1048.3, 228.6], [-1048, 267.4], [-1095, 267.5]],
  CW: [[-1102.3, 228.8], [-1095, 228.7], [-1095, 267.5], [-1109.5, 267.7], [-1109.6, 254.5], [-1106.9, 254.4], [-1107, 244.9], [-1102.2, 244.8]],
  BOX: rect(-1086.5, -1070, 240, 257),
  COURTS: [rect(-1081.6, -1062.6, 217.6, 228.7), rect(-1081.0, -1062.4, 267.6, 278.9)],
  // penthouses: box x0..x1, open steel frame fx0..fx1 with a small low box at its far end
  PENTS: [
    { x0: -1066, x1: -1057, z0: 207.5, z1: 216, top: 25.5, frame: [-1057, -1051] },
    { x0: -1084.5, x1: -1078, z0: 210.5, z1: 216.5, top: 26 },
    { x0: -1065, x1: -1056, z0: 279.5, z1: 286, top: 25.5, frame: [-1056, -1049] },
    { x0: -1085, x1: -1074, z0: 279.5, z1: 286, top: 26 },
  ],
  MAIN: [[-1053.8, 222.9, false], [-1053.5, 273.1, true]], // [x, z, canopy]
  WDOORS: [[-1050.9, 217.3], [-1050.7, 278.6]],
  NDOORS: [[-1098.3, 217.6], [-1097.9, 279.1]],
  DOCK: [[-1106.9, 254.4], [-1107, 244.9]],
  SCREEN: [[-1048.3, 228.6], [-1048, 267.4]],
};

// cfg: { id, mirror, wingW: [xN, xS] (Harrison frame), ndoors, sign, farBrick, RK }
// cfg.RK (room-kit, roomkit/index.js): the ground-storey glass is veiled into openings of the generated interior (the
// see-through glassT is drawn as glass, no fake lobbies), the wing side doors open, and solids keep only the raised box
// (`covers`: the rings the room-kit's skin, floor and upper-storey colliders stand in for).
export function buildHM(K, cfg) {
  const { B, R } = K, { GF, FL, TOP, LINK, COMM, COMMW } = HM, RK = cfg.RK || null;
  const veil = (fn) => {
    if (!RK) return fn();
    return RK.veil(() => { const g = B.glassT; B.glassT = B.glass; try { return fn(); } finally { B.glassT = g; } });
  };
  const LOBBY = RK ? null : B.lobby;
  const X = cfg.mirror ? (p) => [-2260.5 - p[0], p[1] + 0.6] : (p) => [p[0], p[1]];
  const Xi = cfg.mirror ? (p) => [-2260.5 - p[0], p[1] - 0.6] : (p) => [p[0], p[1]];
  const RG = (r) => orient(r.map(X));
  const CZ = 248.2 + (cfg.mirror ? 0.6 : 0);
  const tint = (buf, col, fn) => { const o = buf.col; buf.col = col; fn(); buf.col = o; };
  const pick = () => WINV[(R() * WINV.length) | 0];
  const SPAN = '#7fa8d0', FAR_BR = cfg.farBrick || '#8a4a3c', key = (k) => `hm-${cfg.id}-${k}`;

  const wn = PLAN.WN.map((p, i) => (i === 0 || i === 3 ? [cfg.wingW?.[0] ?? p[0], p[1]] : p));
  const ws = PLAN.WS.map((p, i) => (i === 0 || i === 3 ? [cfg.wingW?.[1] ?? p[0], p[1]] : p));
  const W = [RG(wn), RG(ws)], LK = PLAN.LINKS.map(RG), CE = RG(PLAN.CE), CW = RG(PLAN.CW), BOX = RG(PLAN.BOX), COURTS = PLAN.COURTS.map(RG);
  const others = [...W.map((r) => ({ ring: r, top: TOP })), ...LK.map((r) => ({ ring: r, top: LINK })), { ring: CE, top: COMM }, { ring: CW, top: COMMW }];
  const inCourt = (p) => COURTS.some((c) => inPoly(p[0], p[2] ?? p[1], c));
  const probeCourt = (f, r) => inCourt(f.P((r.s0 + r.s1) / 2, 0, 1.0));
  const onFace = (f, p, tol = 0.9) => { const s = sOn(f, p), d = Math.abs(dOut(f, p)); return s > -0.3 && s < f.L + 0.3 && d < tol ? s : null; };
  const MAIN = PLAN.MAIN.map(([x, z, c]) => [...X([x, z]), c]), WD = PLAN.WDOORS.map(X), ND = (cfg.ndoors || PLAN.NDOORS).map(X);
  const extraTrees = [];

  // ------------------------------------------------------------ wing window strip (white-framed lights over blue spandrels)
  const strip = (f, c, w, yS, yT) => {
    const a = c - w / 2, b = c + w / 2, dep = 0.1, o = -dep;
    K.reveals(B.brick, f, a, yS, b, yT, dep);
    let yPrev = yS;
    for (let k = 1; k <= 7; k++) {
      const yb = GF + (k - 1) * FL, w0 = yb + 0.95, w1 = yb + 2.3;
      if (w0 < yS + 0.05 || w1 > yT + 0.01) continue;
      fq(B.spandrel, f, a, yPrev, b, w0, o, 1, 1);
      K.glassQ(f, a + 0.04, w0, b - 0.04, w1, o - 0.03, pick());
      for (const y of [w0, w1]) fq(B.wfr, f, a, y - 0.045, b, y + 0.045, o + 0.012);
      for (const t of [0.36, 0.68]) { const y = w0 + (w1 - w0) * t; fq(B.wfr, f, a, y - 0.025, b, y + 0.025, o + 0.012); }
      yPrev = w1;
    }
    fq(B.spandrel, f, a, yPrev, b, yT, o);
    fBox(B.wfr, f, a, a + 0.06, o, 0.012, yS, yT, 1); fBox(B.wfr, f, b - 0.06, b, o, 0.012, yS, yT, 1);
  };
  // glass door pair in a limestone base (wing side doors), with an aluminium hood
  const sideDoor = (f, s, yb = 0.02) => {
    const a = s - 0.95, b = s + 0.95, y1 = yb + 2.35;
    K.reveals(B.lime, f, a, yb, b, y1, 0.22);
    const leaves = () => { fq(B.glassT, f, a, yb + 0.1, b, y1, -0.22); fq(B.alum, f, a, yb, b, yb + 0.1, -0.2); fBox(B.alum, f, s - 0.05, s + 0.05, -0.24, -0.16, yb, y1, 1); };
    for (const q of [a, b]) fBox(B.alum, f, q - 0.05, q + 0.05, -0.24, -0.16, yb, y1, 1);
    fBox(B.alum, f, a, b, -0.24, -0.16, y1 - 0.08, y1, 1);
    if (RK) { // the pair opens into the generated interior: leaves only while it is hidden
      RK.hide(leaves, ['glass', 'glassT', 'alum']);
      RK.door(f, a + 0.05, b - 0.05, { y0: yb, y1: y1 - 0.08, o: 0.22 });
    } else {
      leaves();
      B.ifloor.q(f.P(a, yb, -0.22), f.P(b, yb, -0.22), f.P(b, yb, -3), f.P(a, yb, -3), 0.5, 0.5);
      fq(B.lobby, f, a, yb, b, yb + 2.7, -3, 1 / 12, 1 / 4.2, yb);
    }
    fBox(B.alum, f, s - 1.4, s + 1.4, 0, 1.1, y1 + 0.25, y1 + 0.4, 1);
    fBox(B.lamp, f, s - 0.2, s + 0.2, 0.4, 0.7, y1 + 0.23, y1 + 0.25, 1);
  };
  const wallLamp = (f, s, y) => { fBox(B.dark, f, s - 0.14, s + 0.14, 0, 0.16, y, y + 0.24, 1); fBox(B.lamp, f, s - 0.11, s + 0.11, 0.16, 0.17, y + 0.03, y + 0.21, 1); };
  // court glazing (light courts): dark-framed storefront with a lobby behind, limestone or brick surround
  const courtGlaze = (f, r, y0, y1, buf = B.lime) => {
    const a = r.s0 + 0.35, b = r.s1 - 0.35;
    K.wall(buf, f, r.s0, r.s1, y0, y1, b - a > 1 ? [[a, 0, b, 3.0]] : []);
    if (b - a > 1) K.store(f, a, b, 3.0, { dep: 0.25, dI: 5, inter: LOBBY, fr: B.frame, mw: 1.6, tr: 2.4, soffit: B.dark, jamb: B.dark });
    K.farFace(key('court'), { wall: '#cfc6b5', wins: [[0.05, 0.9, 0.0, 0.55, '#38414a']] }, f, r.s0, r.s1, y0, y1, 4, y1 - y0, 0.02);
  };

  // ------------------------------------------------------------ wings
  const wingFace = (f, r) => {
    const end = f.L < 20, y0 = r.h > 0 ? r.h - 0.2 : 0, w = end ? 1.4 : 1.15; // the end-wall stair strip is wider (photo 05)
    let cs;
    if (end) { const outerA = Math.abs(f.A[1] - CZ) > Math.abs(f.B[1] - CZ); cs = [outerA ? 4.4 : f.L - 4.4]; } // a third of the way in from the outer corner (Harrison 05, 08; McCutcheon 02)
    else { const n = Math.round(f.L / 4.6), bw = f.L / n; cs = Array.from({ length: n }, (_, i) => bw * (i + 0.5)); } // evenly spaced single strips (McCutcheon 02)
    cs = cs.filter((c) => c - w / 2 > r.s0 + 0.2 && c + w / 2 < r.s1 - 0.2);
    const yS = Math.max(y0, GF), yT = TOP - 0.35;
    K.wall(B.brick, f, r.s0, r.s1, yS, TOP, cs.map((c) => [c - w / 2, yS, c + w / 2, yT]));
    for (const c of cs) strip(f, c, w, yS, yT);
    if (end) {
      K.farFace(key('end'), { wall: FAR_BR, wins: [] }, f, r.s0, r.s1, yS, TOP, 4, FL, 0);
      if (cs.length) K.farFace(key('endstrip'), { wall: SPAN, wins: [[0, 1, 0.39, 0.94, '#3d4752']] }, f, cs[0] - w / 2, cs[0] + w / 2, yS, yT, w, FL, 0.02);
      // aluminium capitals on the street end wall, centred ~4 m from the inner (commons-side) corner (photo 05)
      if (cfg.sign && Math.abs(f.u[1]) > 0.9 && Math.sign(f.n[0]) === (cfg.mirror ? -1 : 1)) {
        const sIn = Math.abs(f.A[1] - CZ) < Math.abs(f.B[1] - CZ) ? 3.7 : f.L - 3.7;
        K.sign(f, sIn, 8.6, cfg.sign, 0.46, { o: 0.05, color: '#c9cac8', font: 'Optima, "Gill Sans", Futura, sans-serif', weight: '600', spacing: 0.2 });
        wallLamp(f, f.L - sIn, 4.2);
      }
    } else {
      const bw = f.L / Math.round(f.L / 4.6), ww = 1.15 / bw, x0 = 0.5 - ww / 2;
      K.farFace(key('long'), { wall: FAR_BR, wins: [[x0, ww, 0, 1, SPAN], [x0 + 0.01, ww - 0.02, 0.39, 0.94, '#3d4752']] }, f, r.s0, r.s1, yS, TOP, bw, FL, 0);
    }
    if (y0 < GF) { // exposed ground storey
      if (probeCourt(f, r)) { courtGlaze(f, r, y0, GF); }
      else {
        const doors = [...WD, ...ND].map((d) => onFace(f, d)).filter((s) => s !== null && s > r.s0 + 1 && s < r.s1 - 1);
        const gw = cs.filter((c) => !doors.some((s) => Math.abs(s - c) < 1.9)).map((c) => [c - 0.8, 0.9, c + 0.8, 2.45]);
        K.wall(B.lime, f, r.s0, r.s1, y0, GF, [...gw, ...doors.map((s) => [s - 0.95, 0.02, s + 0.95, 2.37])], { bands: [[0, 0.35, [0.88, 0.86, 0.82]]] });
        for (const q of gw) K.window(f, q[0], q[1], q[2], q[3], { dep: 0.12, rev: B.lime, fr: B.wfr, nm: 1, sill: B.lime, v: pick() });
        for (const s of doors) sideDoor(f, s);
        K.farFace(key('gf'), { wall: '#cfc6b5', wins: [] }, f, r.s0, r.s1, y0, GF, 4, GF, 0);
      }
      fBox(B.lime, f, r.s0 - 0.12, r.s1 + 0.12, -0.02, 0.14, GF - 0.22, GF + 0.04, 1 / 2.5); // projecting band course
    }
  };
  for (const ring of W) {
    veil(() => { for (const { f, runs } of K.edgeRuns(ring, others)) for (const r of runs) if (r.h < TOP) wingFace(f, r); });
    K.roof(ring, TOP - 0.4, { ph: 0.4, pw: 0.25, cope: B.alum, wallBuf: B.brick });
    K.farRoof(ring, TOP);
  }

  // ------------------------------------------------------------ penthouses (corrugated grey metal, one with an open steel frame)
  const abox = (buf, x0, x1, z0, z1, y0, y1, k = 1) => { const a = X([x0, z0]), b = X([x1, z1]); rBox(buf, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, y0, y1, k); };
  for (const p of PLAN.PENTS) {
    const ring = RG(rect(p.x0, p.x1, p.z0, p.z1));
    for (let i = 0; i < 4; i++) { const f = makeFace(ring[i], ring[(i + 1) % 4], ring); fq(B.metal, f, 0, TOP - 0.4, f.L, p.top - 0.2, 0, 1 / 0.9, 1 / 2); fBox(B.alum, f, -0.05, f.L + 0.05, -0.02, 0.08, p.top - 0.25, p.top, 1); }
    fillPoly(B.roof, ring, p.top - 0.05, 0.3);
    K.farPrism(key('pent'), { wall: '#b3b6b6', wins: [] }, ring, TOP, p.top, 4, 5);
    const c = X([(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2]);
    K.rtu(c[0], c[1], 1.6, 2.2, 0.9, p.top - 0.05);
    if (p.frame) {
      const [fx0, fx1] = p.frame, z0 = p.z0 + 0.2, z1 = p.z1 - 0.2, yt = p.top + 0.4;
      // low louvred panel round the frame base, small box at the far end, posts, ring beams and cross beams
      const pr = RG(rect(fx0, fx1, z0, z1));
      for (let i = 0; i < 4; i++) { const f = makeFace(pr[i], pr[(i + 1) % 4], pr); fq(B.metal, f, 0, TOP - 0.4, f.L, TOP + 1.3, 0, 1 / 0.9, 1 / 2); fBox(B.alum, f, 0, f.L, -0.02, 0.06, TOP + 1.25, TOP + 1.35, 1); }
      fillPoly(B.gravel, pr, TOP - 0.36, 0.3);
      abox(B.metal, fx1 - 2.4, fx1, z0 + 1.2, z1 - 1.2, TOP - 0.4, TOP + 2.8, 1 / 0.9); abox(B.alum, fx1 - 2.45, fx1 + 0.05, z0 + 1.15, z1 - 1.15, TOP + 2.8, TOP + 2.95);
      const nx = Math.max(2, Math.round((fx1 - fx0) / 2.2)), nz = 3;
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
        if (i > 0 && i < nx && j > 0 && j < nz) continue;
        const x = fx0 + ((fx1 - fx0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz; abox(B.steel, x - 0.1, x + 0.1, z - 0.1, z + 0.1, TOP - 0.4, yt);
      }
      abox(B.steel, fx0, fx1, z0 - 0.12, z0 + 0.12, yt - 0.35, yt); abox(B.steel, fx0, fx1, z1 - 0.12, z1 + 0.12, yt - 0.35, yt);
      for (let i = 0; i <= nx * 2; i++) { const x = fx0 + ((fx1 - fx0) * i) / (nx * 2); abox(B.steel, x - 0.07, x + 0.07, z0, z1, yt - 0.3, yt - 0.05); }
      abox(B.steel, fx0, fx1, (z0 + z1) / 2 - 0.08, (z0 + z1) / 2 + 0.08, yt - 1.6, yt - 1.4);
      K.farPrism(key('frame'), { wall: '#8d9092', wins: [[0, 1, 0.25, 0.85, '#6e7880']] }, pr, TOP, yt, 2.2, yt - TOP);
    }
  }

  // ------------------------------------------------------------ links: limestone bays, raised main entrances, glazed courts
  const limeT = [1.02, 0.99, 0.94];
  const entrance = (f, r, sd, canopy) => {
    const a = Math.max(r.s0 + 0.6, sd - 3.6), b = Math.min(r.s1 - 0.6, sd + 3.6), nR = 6, rise = 0.135, yb = nR * rise;
    // McCutcheon (photo M05): taupe limestone panels, grey metal fascia, no canopy; Harrison: pale limestone, white canopy
    const eT = cfg.mirror ? [0.9, 0.83, 0.74] : limeT, fasT = cfg.mirror ? [0.62, 0.63, 0.65] : [1, 1, 1];
    if (cfg.mirror) canopy = false;
    tint(B.lime, eT, () => K.wall(B.lime, f, r.s0, r.s1, 0, LINK, [[a, 0, b, 3.9]], { bands: [[0, 0.3, [0.9, 0.88, 0.84]]] }));
    // room-kit: the raised entrance (yb above the generated floor) stays shut, its glass a veiled opening, no lobby box
    if (RK) RK.hide(() => glazed(K, f, a, b, yb, 3.9, { doors: [sd], dep: 0.3, dI: 6, inter: B.lobby, mw: 1.3 }), ['ifloor', 'ceil', 'lobby']);
    else glazed(K, f, a, b, yb, 3.9, { doors: [sd], dep: 0.3, dI: 6, inter: B.lobby, mw: 1.3 });
    fBox(B.lime, f, a, b, -0.32, 0.02, 0, yb, 1 / 2.5);
    stairs(K, f, a, b, 2.6, nR, { rise, run: 0.45, rails: [a + 0.35, sd - 1.3, sd + 1.3, b - 0.35] });
    // raised limestone planters either side of the stair, each with a young tree (photo 05)
    for (const [p0, p1] of [[r.s0 + 0.15, a - 0.15], [b + 0.15, r.s1 - 0.15]]) {
      if (p1 - p0 < 0.9) continue;
      const P2 = (s, o) => { const q = f.P(s, 0, o); return [q[0], q[2]]; };
      K.lowWall([P2(p0, 0.1), P2(p0, 3.4), P2(p1, 3.4), P2(p1, 0.1)], 0.8, 0.3, B.lime, B.lime);
      fillPoly(B.mulch, [P2(p0 + 0.2, 0.2), P2(p1 - 0.2, 0.2), P2(p1 - 0.2, 3.25), P2(p0 + 0.2, 3.25)], 0.72, 0.3);
      for (let s = p0 + 0.5; s < p1 - 0.3; s += 0.8) for (let o = 0.6; o < 3.1; o += 0.9) { const q = P2(s + (R() - 0.5) * 0.2, o); blob(R() < 0.6 ? B.shrub : B.shrub2, [q[0], 1.0, q[1]], 0.38, 0.32, 0.38, R); }
      const t = P2((p0 + p1) / 2, 1.8); extraTrees.push([t[0], t[1], 'pear', 0.42]);
    }
    if (canopy) { // flat white canopy with soffit lights on one slim post (photo 05)
      K.canopy(f, a - 0.8, b + 0.8, 3.95, 3.4, { th: 0.32, mat: B.wfr, lights: true });
      const p = f.P(a - 0.5, 0, 3.1); vCyl(B.wfr, p[0], p[2], 0.1, yb, 3.95, 8);
    }
    for (const s of [r.s0 + 0.35, r.s1 - 0.35]) wallLamp(f, s, 3.3);
    tint(B.wfr, fasT, () => fBox(B.wfr, f, r.s0 - 0.05, r.s1 + 0.05, -0.02, 0.16, LINK - 0.55, LINK, 1));
    K.farFace(key('ent'), { wall: '#d6cdbd', wins: [[(a - r.s0) / (r.s1 - r.s0), (b - a) / (r.s1 - r.s0), 0.12, 0.72, '#38414a']] }, f, r.s0, r.s1, 0, LINK, r.s1 - r.s0, LINK, 0.02);
  };
  const genFace = (f, r, top, { buf = B.brick, win = true, fascia = false } = {}) => {
    const y0 = r.h > 0 ? r.h - 0.2 : 0, wins = [];
    if (win && y0 < 0.5) for (const c of K.bays(r.s0, r.s1, 3.6, 0.8)) wins.push([c - 0.9, 1.0, c + 0.9, 2.6]);
    K.wall(buf, f, r.s0, r.s1, y0, top, wins, { bands: y0 < 0.1 && buf === B.brick ? [[0, 0.55, B.lime]] : [] });
    for (const q of wins) K.window(f, q[0], q[1], q[2], q[3], { dep: 0.14, rev: buf, fr: B.frame, nm: 1, sill: B.lime, v: pick() });
    if (fascia) fBox(B.wfr, f, r.s0 - 0.05, r.s1 + 0.05, -0.02, 0.16, top - 0.55, top, 1);
    K.farFace(key(buf === B.brick ? 'brick' : 'limew'), { wall: buf === B.brick ? FAR_BR : '#d6cdbd', wins: wins.length ? [[0.25, 0.5, 0.2, 0.52, '#38414a']] : [] }, f, r.s0, r.s1, y0, top, 3.6, top - y0, 0.02);
  };
  for (const ring of LK) {
    veil(() => { for (const { f, runs } of K.edgeRuns(ring, others)) for (const r of runs) {
      if (r.h >= LINK) continue;
      const m = MAIN.find((d) => onFace(f, d, 1.2) !== null);
      if (m && r.h === 0) entrance(f, r, onFace(f, m, 1.2), m[2]);
      else if (probeCourt(f, r)) courtGlaze(f, r, r.h > 0 ? r.h - 0.2 : 0, LINK);
      else tint(B.lime, limeT, () => genFace(f, r, LINK, { buf: B.lime, win: true, fascia: true }));
    } });
    K.roof(ring, LINK - 0.3, { ph: 0.3, pw: 0.2, cope: B.wfr, wallBuf: B.lime });
    K.farRoof(ring, LINK);
  }

  // ------------------------------------------------------------ commons: breeze-block screen front, beige corners, service side
  // Harrison: buff-grey panels between brick piers under a thin white fascia (photo 02). McCutcheon: the panels are split by
  // narrow recessed strips of dark glazing, not brick, under a deeper grey metal fascia (McCutcheon 01, 04).
  const SCR = cfg.mirror ? [0.98, 0.92, 0.82] : [0.94, 0.91, 0.85]; // sandy buff (#C9B9A0) / greyer buff, on the precast texture
  const GSTRIP = !!cfg.mirror, FAS = cfg.mirror ? [0.66, 0.67, 0.69] : [1, 1, 1];
  const screen = (f, r) => {
    const L = r.s1 - r.s0, np = 9, pw = GSTRIP ? 0.9 : 1.0, cw = (L - (np + 1) * pw) / np, y0 = GSTRIP ? 0.4 : 0.15, y1 = GSTRIP ? 5.3 : 5.55; // Harrison: full height, base to fascia (photo 02)
    for (let i = 0; i <= np; i++) {
      const s = r.s0 + i * (pw + cw);
      if (GSTRIP) { // recessed dark glazing strip with slim precast returns
        fq(B.dark, f, s, 0, s + pw, 5.55, -0.9);
        fq(B.glassT, f, s + 0.06, 0.1, s + pw - 0.06, 5.45, -0.35);
        fBox(B.frame, f, s + pw / 2 - 0.03, s + pw / 2 + 0.03, -0.38, -0.3, 0.1, 5.45, 1);
        for (const y of [2.7, 5.45]) fBox(B.frame, f, s, s + pw, -0.38, -0.3, y - 0.04, y + 0.04, 1);
        tint(B.pre, SCR, () => { K.reveals(B.pre, f, s, 0, s + pw, 5.55, 0.65, 0.3); });
      } else fBox(B.brick, f, s, s + pw, -0.1, 0.3, 0, 5.55, 1 / 1.02);
      if (i === np) break;
      const a = s + pw, b = a + cw;
      K.store(f, a, b, y1, { dep: 0.8, dI: 5, inter: LOBBY, fr: B.frame, mw: 1.0, tr: 2.7, soffit: B.dark, jamb: GSTRIP ? B.dark : B.brick });
      fBox(B.pre, f, a, b, -0.1, 0.28, 0, y0, 1 / 3);
      if (GSTRIP) tint(B.pre, SCR, () => fBox(B.pre, f, a, b, -0.1, 0.3, y1, 5.55, 1 / 3)); else if (y1 < 5.5) K.wall(B.brick, f, a, b, y1, 5.55, [], { o: -0.05 });
      tint(B.pre, SCR, () => {
        // deep square grid (4 x 7 cells), each cell holding a hooked key unit: a C-hook round a projecting block (McCutcheon 17-19)
        const nc = 4, nr = 7, ccw = cw / nc, ch = (y1 - y0) / nr, t = 0.065;
        for (let j = 0; j <= nc; j++) { const q = a + j * ccw, tt = j === 0 || j === nc ? 0.09 : t; fBox(B.pre, f, q - tt, q + tt, 0, 0.32, y0, y1, 1 / 3); }
        for (let k = 0; k <= nr; k++) { const y = y0 + k * ch; fBox(B.pre, f, a, b, 0, 0.32, y - t, y + t, 1 / 3); }
        for (let j = 0; j < nc; j++) for (let k = 0; k < nr; k++) {
          const s0 = a + j * ccw + t, s1 = a + (j + 1) * ccw - t, c0 = y0 + k * ch + t, c1 = y0 + (k + 1) * ch - t, iw = s1 - s0, ih = c1 - c0, bw = 0.075;
          const fl = (j + k) % 2 === 1; // alternate the hook hand like the interlocking units
          const L0 = fl ? s1 - bw : s0, L1 = fl ? s1 : s0 + bw;
          fBox(B.pre, f, L0, L1, 0.05, 0.27, c0 + ih * 0.22, c1, 1 / 3); // hook stem
          fBox(B.pre, f, fl ? s0 + iw * 0.3 : s0, fl ? s1 : s1 - iw * 0.3, 0.05, 0.27, c1 - bw, c1, 1 / 3); // hook top
          const m0 = fl ? s0 + iw * 0.12 : s0 + iw * 0.5, m1 = m0 + iw * 0.38; // projecting block at the hook's end
          fBox(B.pre, f, m0, m1, 0.05, 0.4, c0 + ih * 0.18, c0 + ih * 0.56, 1 / 3);
        }
      });
    }
    tint(B.wfr, FAS, () => {
      fBox(B.wfr, f, r.s0 - 0.3, r.s1 + 0.3, -0.05, GSTRIP ? 0.65 : 0.5, 5.55, COMM + 0.05, 1);
      fRevS(B.wfr, f, r.s0 - 0.3, 5.55, COMM + 0.05, 0, GSTRIP ? 0.65 : 0.5); fRevS(B.wfr, f, r.s1 + 0.3, 5.55, COMM + 0.05, 0, GSTRIP ? 0.65 : 0.5);
    });
    if (GSTRIP) fBox(B.dark, f, r.s0 - 0.3, r.s1 + 0.3, 0.6, 0.68, 5.5, 5.62, 1); // shadow line under the metal fascia
    K.farFace(key('screen'), { wall: GSTRIP ? '#2f3438' : '#9a5040', wins: [[pw / (pw + cw), cw / (pw + cw), 0.08, 0.95, GSTRIP ? '#a89c88' : '#b8b0a2']] }, f, r.s0, r.s1, 0, 5.55, pw + cw, 5.55, 0.32);
    K.farFace(key('fascia'), { wall: GSTRIP ? '#9a9c9e' : '#d9dad6', wins: [] }, f, r.s0 - 0.3, r.s1 + 0.3, 5.55, COMM + 0.05, 4, 0.6, 0.5);
    // clipped hedge in front of the screens (photos 01, 02)
    const p0 = f.P(r.s0 + 0.8, 0, 1.45), p1 = f.P(r.s1 - 0.8, 0, 1.45);
    K.bed([[p0[0], p0[2]], [p1[0], p1[2]]], 2.0, 0.05); K.hedge([[p0[0], p0[2]], [p1[0], p1[2]]], 1.1, 1.15);
  };
  const beige = (f, r, top) => { // NE / SE corners: beige panel walls with wall lamps (photo 03)
    tint(B.cream, [1.0, 0.95, 0.86], () => K.wall(B.cream, f, r.s0, r.s1, 0, top - 0.6, [], { k: [1 / 3, 1 / 1.5] }));
    for (let s = r.s0 + 1.2; s < r.s1 - 0.8; s += 2.4) { fBox(B.dark, f, s - 0.01, s + 0.01, 0, 0.02, 0, top - 0.6, 1); wallLamp(f, s + 1.2, 3.0); }
    fBox(B.wfr, f, r.s0 - 0.05, r.s1 + 0.3, -0.05, 0.5, top - 0.6, top + 0.05, 1);
    K.farFace(key('beige'), { wall: '#d4c6ae', wins: [] }, f, r.s0, r.s1, 0, top, 4, top, 0.02);
  };
  const dockFace = (f, r, top) => { // service dock: two doors, concrete overhang, white man door, yellow edges (photo 12)
    const L = r.s1 - r.s0, a = r.s0 + Math.max(0.6, (L - (2 * 3.0 + 1.2) - 2.2) / 2);
    K.wall(B.brick, f, r.s0, r.s1, 0, top, [[a, 1.2, a + 7.2, 4.2], [a + 7.8, 1.2, a + 8.8, 3.4]], { bands: [[0, 0.55, B.lime]] });
    K.dock(f, a, 2, { dw: 3.0, gap: 1.2, deck: 1.2 });
    fq(B.wfr, f, a + 7.8, 1.2, a + 8.8, 3.4, -0.1); K.reveals(B.dark, f, a + 7.8, 1.2, a + 8.8, 3.4, 0.1);
    fBox(B.pre, f, a - 1.2, a + 9.4, 0, 2.6, 4.45, 4.75, 1 / 3);
    fBox(B.wfr, f, a - 1.2, a + 9.4, 2.55, 2.65, 4.45, 4.75, 1);
    fBox(B.yellow, f, a + 7.2, a + 9.4, 0, 1.0, 1.15, 1.25, 1);
    const P2 = (s, o) => { const q = f.P(s, 0, o); return [q[0], q[2]]; };
    fillPoly(B.conc, [P2(a - 1.5, 0), P2(a + 9.6, 0), P2(a + 9.6, 9), P2(a - 1.5, 9)], 0.05, 0.33);
    for (let s = a - 1.2; s < a + 9.3; s += 0.9) ribbon(B.yellow, [P2(s, 1.2), P2(s + 0.6, 4.5)], 0.12, 0.06, 1);
    K.farFace(key('dock'), { wall: FAR_BR, wins: [[0.12, 0.6, 0.25, 0.85, '#8c8f90']] }, f, r.s0, r.s1, 0, top, L, top, 0.02);
  };
  const isScreen = (f) => { const A = X(PLAN.SCREEN[0]), Bp = X(PLAN.SCREEN[1]); return Math.hypot(f.A[0] - A[0], f.A[1] - A[1]) + Math.hypot(f.B[0] - Bp[0], f.B[1] - Bp[1]) < 1.2 || Math.hypot(f.A[0] - Bp[0], f.A[1] - Bp[1]) + Math.hypot(f.B[0] - A[0], f.B[1] - A[1]) < 1.2; };
  const isDock = (f) => { const A = X(PLAN.DOCK[0]), Bp = X(PLAN.DOCK[1]); return Math.hypot(f.A[0] - A[0], f.A[1] - A[1]) + Math.hypot(f.B[0] - Bp[0], f.B[1] - Bp[1]) < 1.2 || Math.hypot(f.A[0] - Bp[0], f.A[1] - Bp[1]) + Math.hypot(f.B[0] - A[0], f.B[1] - A[1]) < 1.2; };
  for (const [ring, top] of [[CE, COMM], [CW, COMMW]]) {
    veil(() => { for (const { f, runs } of K.edgeRuns(ring, others)) for (const r of runs) {
      if (r.h >= top) continue;
      const mid = Xi(((p) => [p[0], p[2]])(f.P((r.s0 + r.s1) / 2, 0, 0)));
      if (ring === CE && isScreen(f)) screen(f, r);
      else if (probeCourt(f, r)) courtGlaze(f, r, r.h > 0 ? r.h - 0.2 : 0, top, B.brick);
      else if (ring === CE && mid[0] > -1054.5 && r.h === 0) beige(f, r, top);
      else if (ring === CW && isDock(f)) dockFace(f, r, top);
      else genFace(f, r, top, { win: mid[0] > -1104 || Math.abs(mid[1] - 236) < 9 });
    } });
    tint(B.roof, ring === CE ? [0.55, 0.55, 0.57] : [0.62, 0.62, 0.63], () => K.roof(ring, top - 0.3, { ph: 0.3, pw: 0.25, cope: B.wfr, wallBuf: B.brick }));
    K.farRoof(ring, top);
  }
  // raised box over the commons (light grey metal upper, railing) seen over the fascia (photo 02)
  {
    const yb = COMM, yt = HM.BOX;
    for (let i = 0; i < 4; i++) {
      const f = makeFace(BOX[i], BOX[(i + 1) % 4], BOX);
      tint(B.metal, [1.04, 1.04, 1.04], () => fq(B.metal, f, 0, yb - 0.3, f.L, yt - 0.25, 0, 1 / 0.9, 1 / 2));
      fBox(B.alum, f, -0.05, f.L + 0.05, -0.02, 0.1, yt - 0.3, yt, 1);
      for (let s = 3; s < f.L - 2; s += 6) { fq(B.glass, f, s, yb + 0.9, s + 2.4, yb + 2.4, 0.01, 0.02, 0.5); }
      K.farFace(key('box'), { wall: '#c4c7c8', wins: [] }, f, 0, f.L, yb, yt, 4, yt - yb, 0);
    }
    tint(B.roof, [0.7, 0.7, 0.7], () => fillPoly(B.roof, BOX, yt - 0.05, 0.3));
    K.farRoof(BOX, yt);
    const inR = BOX.map((p, i) => { const c = BOX.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]); return [p[0] + Math.sign(c[0] - p[0]) * 0.3, p[1] + Math.sign(c[1] - p[1]) * 0.3]; });
    for (let i = 0; i < 4; i++) {
      const p = inR[i], q = inR[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (const y of [1.05, 0.55]) tube(B.steel, [p[0], yt + y, p[1]], [q[0], yt + y, q[1]], y > 1 ? 0.03 : 0.02, 5);
      for (let t = 0; t < L; t += 2.2) { const x = p[0] + ((q[0] - p[0]) * t) / L, z = p[1] + ((q[1] - p[1]) * t) / L; tube(B.steel, [x, yt, z], [x, yt + 1.05, z], 0.025, 5); }
    }
    const c = BOX.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]);
    K.rtu(c[0] - 3, c[1], 2.2, 3.4, 1.2, yt); K.rtu(c[0] + 3.5, c[1] + 3, 1.8, 2.4, 1.0, yt);
  }
  // rooftop units on the commons and wing roofs
  for (const [x, z] of [[-1060, 236], [-1060, 259], [-1092, 248], [-1102, 262]]) { const p = X([x, z]); K.rtu(p[0], p[1], 2.2, 3.2, 1.2, (x < -1095 ? COMMW : COMM) - 0.3); }
  for (const [x, z] of [[-1095, 211], [-1048, 211], [-1095, 285], [-1047, 285]]) { const p = X([x, z]); vCyl(B.metal, p[0], p[1], 0.35, TOP - 0.4, TOP + 1.0, 8); vCyl(B.dark, p[0], p[1], 0.45, TOP + 1.0, TOP + 1.1, 8); }

  // ------------------------------------------------------------ courts: pavers, beds, benches (trees added by the module)
  for (const c of COURTS) {
    const xs = c.map((p) => p[0]), zs = c.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    fillPoly(B.pav, rect(x0, x1, z0, z1), 0.04, 1 / 2.4);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    fillPoly(B.mulch, rect(cx - 3.2, cx + 3.2, cz - 1.8, cz + 1.8), 0.08, 0.3);
    K.lowWall([[cx - 3.2, cz - 1.8], [cx + 3.2, cz - 1.8], [cx + 3.2, cz + 1.8], [cx - 3.2, cz + 1.8], [cx - 3.2, cz - 1.8]], 0.45, 0.3, B.pre, B.pre);
    for (let i = 0; i < 9; i++) blob(R() < 0.5 ? B.shrub : B.shrub2, [cx - 2.6 + R() * 5.2, 0.45, cz - 1.3 + R() * 2.6], 0.45, 0.4, 0.45, R);
    K.bench(cx - 6, cz, Math.PI / 2); K.bench(cx + 6, cz, Math.PI / 2);
  }

  const parts = [...W, ...LK, CE, CW];
  // with RK the footprint rings are the room-kit's (covers) and the raised box, which sits on the commons roof, is a
  // lifted solid the module adds after K.finish ({ poly: BOX, baseY: baseY + COMM, topY: baseY + HM.BOX })
  const solids = RK ? [] : [
    ...W.map((r) => ({ poly: r, top: TOP })), ...LK.map((r) => ({ poly: r, top: LINK })),
    { poly: CE, top: COMM }, { poly: CW, top: COMMW }, { poly: BOX, top: HM.BOX },
  ];
  return { parts, solids, covers: RK ? parts : [], BOX, extraTrees, X, COURTS, MAIN, onFace };
}

// ---------------------------------------------------------------- site (shared world data, each module takes its half)
// cfg: { PAD, outline, stalls: [[a, b, dep, fill]], courtTrees, notchTrees, bikes (extra racks [a, b]), lampExtra }
export function hmSite(K, SITE, b, cfg) {
  const { B, R } = K;
  const rings = [cfg.outline, ...b.COURTS];
  const S = siteKit(K, { PAD: cfg.PAD, SITE, rings });
  const xs = cfg.PAD.map((p) => p[0]), zs = cfg.PAD.map((p) => p[1]), X0 = Math.min(...xs), X1 = Math.max(...xs), Z0 = Math.min(...zs), Z1 = Math.max(...zs);
  const clipR = (r) => clipPoly(r, X0, Z0, X1, Z1);
  // asphalt: service court and north lot halves, drives, curbs, stalls, poles
  for (const lot of SITE.parking) { const r = clipR(lot); if (r.length >= 3) fillPoly(B.asph, r, 0.04, 0.25); }
  for (const s of SITE.service) { const pts = S.clip(s.pts); if (pts.length >= 2) ribbon(B.asph, pts, 6.4, 0.045, 0.25); }
  for (const [a, bb, dep, fill] of cfg.stalls) K.stalls(a, bb, dep, fill);
  for (const [x, z, yaw, n] of cfg.poles || []) K.pole(x, z, 9, yaw, n);
  // paved areas from OSM (unlabelled areas round the halls: entry plaza, notch patio)
  for (const id of cfg.paved || []) { const m = SITE.misc.find((q) => q.id === id); if (m) { const r = clipR(m.pts); if (r.length >= 3) fillPoly(B.conc, r, 0.035, 0.33); } }
  // walks, with concrete bollards along the wide ones near the entrances (photo 14)
  S.walks();
  for (const [x, z] of cfg.bollards || []) K.bollard(x, z, 0.75);
  // brick-paver entry landings at the foot of the main stairs
  for (const r of cfg.pavers || []) fillPoly(B.pav, r, 0.05, 1 / 2.4);
  // bike racks: OSM bicycle parking areas in the pad (rows along their long axis), plus extra racks
  for (const bp of SITE.bikes) {
    const r = clipR(bp); if (r.length < 3) continue;
    const bx = r.map((p) => p[0]), bz = r.map((p) => p[1]), x0 = Math.min(...bx), x1 = Math.max(...bx), z0 = Math.min(...bz), z1 = Math.max(...bz);
    if (x1 - x0 > z1 - z0) K.bikeRack([x0 + 0.6, (z0 + z1) / 2], [x1 - 0.6, (z0 + z1) / 2], 0.7); else K.bikeRack([(x0 + x1) / 2, z0 + 0.6], [(x0 + x1) / 2, z1 - 0.6], 0.7);
  }
  for (const [a, bb, fill] of cfg.bikes || []) K.bikeRack(a, bb, fill ?? 0.7);
  // dumpster enclosure (brick walls, steel gates) by the dock
  if (cfg.dumpsters) { const [x0, x1, z0, z1, open] = cfg.dumpsters; const r = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const pts = open === 'e' ? [r[1], r[0], r[3], r[2]] : [r[0], r[1], r[2], r[3]];
    K.lowWall(pts, 1.9, 0.3, B.brick, B.pre); fillPoly(B.conc, r, 0.05, 0.33);
    const yaw = 0; K.dumpster((x0 + x1) / 2, z0 + 1.6, yaw); K.dumpster((x0 + x1) / 2, (z0 + z1) / 2 + 0.6, yaw, [0.25, 0.3, 0.45]); K.dumpster((x0 + x1) / 2, z1 - 1.8, yaw); }
  // benches and bins on the front lawn walks, saucer-head pole lamps (photo 14)
  for (const [x, z, yaw] of cfg.benches || []) slatBench(K, x, z, yaw);
  for (const [x, z] of cfg.bins || []) K.trash(x, z);
  const lampFn = K.lamp; K.lamp = (x, z) => saucerLamp(K, x, z); const lamps = S.lamps(cfg.lampExtra || []); K.lamp = lampFn;
  // trees: OSM trees (minus those against the walls) + court and notch trees + the entrance planter trees, one builder call
  const tl = SITE.trees.filter(([x, z]) => S.inPad(x, z) && !S.inBldg(x, z, 3)).map(([x, z]) => [x, z]);
  const trees = K.trees([...tl, ...(cfg.courtTrees || []), ...(cfg.notchTrees || []), ...b.extraTrees]);
  S.lawns();
  void B; void R;
  return { trees, lamps, S };
}

// Sutherland-Hodgman clip of a ring to a rectangle (concave-safe enough for lots)
function clipPoly(ring, x0, z0, x1, z1) {
  let out = ring.slice(0, ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? -1 : undefined);
  for (const [ax, lim, keepLess] of [[0, x0, false], [0, x1, true], [1, z0, false], [1, z1, true]]) {
    const src = out; out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i], b = src[(i + 1) % src.length], ia = keepLess ? a[ax] <= lim : a[ax] >= lim, ib = keepLess ? b[ax] <= lim : b[ax] >= lim;
      if (ia) out.push(a);
      if (ia !== ib) { const t = (lim - a[ax]) / (b[ax] - a[ax]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    if (out.length < 3) return [];
  }
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
}

// pole lamp with a flat saucer head (photo 14): black pole, shallow disc shade, lit lens underneath
function saucerLamp(K, x, z, h = 4.4) {
  const { B } = K;
  vCyl(B.black, x, z, 0.12, 0, 0.45, 10, undefined, 0.08); vCyl(B.black, x, z, 0.06, 0.45, h, 8);
  vCyl(B.black, x, z, 0.08, h, h + 0.12, 8, undefined, 0.5); vCyl(B.black, x, z, 0.5, h + 0.12, h + 0.2, 14, undefined, 0.18);
  vCyl(B.lamp, x, z, 0.42, h + 0.08, h + 0.12, 14);
}
// black steel slatted bench (photo 14)
function slatBench(K, x, z, yaw, L = 1.9) {
  const { B } = K, c = Math.cos(yaw), s = Math.sin(yaw);
  for (let k = 0; k < 4; k++) { const d = -0.2 + k * 0.13; rBox(B.black, x + s * d, z + c * d, L / 2, 0.045, yaw, 0.44, 0.47, 1); }
  for (let k = 0; k < 3; k++) { const y = 0.55 + k * 0.12; rBox(B.black, x + s * 0.28, z + c * 0.28, L / 2, 0.02, yaw, y, y + 0.07, 1); }
  for (const kk of [-0.42, 0.42]) { rBox(B.black, x + c * kk * L, z - s * kk * L, 0.03, 0.28, yaw, 0, 0.47, 1); rBox(B.black, x + c * kk * L + s * 0.28, z - s * kk * L + c * 0.28, 0.03, 0.03, yaw, 0.44, 0.92, 1); }
}
