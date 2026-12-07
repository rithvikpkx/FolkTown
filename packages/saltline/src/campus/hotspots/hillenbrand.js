// Hillenbrand Hall + Hillenbrand Dining Court (1993; dining renovated 2024), 1301 Third Street, West Lafayette.
// alt/dorms-sw hero module. Footprints: OSM way/128487952 (outline) and its 16 building:parts (wings 8 levels, end towers 9,
// four octagonal lounges with lanterns, the 1-level dining/lobby base and the dining clerestory). Heights from USGS 3DEP LiDAR
// (ground 188.2-189.4 m): wings 25.1 m roof + 0.6 m parapet, towers 28.8 m, octagon lanterns ~9.5 m, base mansards 5.5 m.
// Look from Purdue Housing / Flickr / news photos (reference/alt/hillenbrand): orange-red brick with dark soldier bands at sill
// and head, paired bronze windows, striped brick base with leaded diamond-lattice glazing, green standing-seam mansards.
import { makeKit, makeFace, fq, fBox, fRevY, rBox, vCyl, tube, blob, fillPoly, ribbon, inPoly, inset, SHARED_HILL } from './lib/alt-dorms-sw-kit.js';
import SITE from './lib/alt-dorms-sw-site-hill.js';
import { hillenbrandInterior, cut413, cutWell } from './lib/hillenbrand-interior.js'; // interior: the dining court (lib/hillenbrand-interior.js)

const ID = 'hillenbrand';
const C = [-1066, 66];
// pad = everything north of South Hall's site (South Hall module owns the rest of the shared rectangle)
const PAD = [[-1142, -4.5], [-999, -4.5], [-999, 127], [-1041, 127], [-1060, 127.5], [-1061, 104], [-1084, 121.5], [-1090, 128], [-1142, 128]];
const OUTLINE = [[-1082.1, 46.8], [-1082.0, 9.8], [-1086.5, 9.9], [-1086.5, 7.0], [-1097.4, 6.9], [-1097.5, 36.4], [-1099.0, 38.2], [-1125.3, 38.1], [-1125.3, 42.2], [-1128.1, 42.2], [-1128.1, 53.3], [-1088.7, 53.4], [-1088.8, 59.0], [-1126.7, 97.1], [-1118.3, 105.4], [-1119.1, 106.3], [-1109.6, 115.8], [-1102.9, 109.1], [-1094.6, 117.4], [-1093.5, 116.3], [-1091.4, 118.5], [-1085.0, 118.7], [-1080.1, 114.2], [-1080.3, 107.2], [-1082.3, 105.1], [-1062.2, 85.5], [-1056.7, 85.4], [-1056.5, 124.8], [-1045.8, 124.8], [-1045.8, 122.3], [-1041.9, 122.3], [-1042.0, 95.9], [-1040.2, 94.1], [-1010.6, 94.1], [-1010.6, 83.0], [-1014.0, 83.0], [-1014.0, 78.8], [-1050.5, 78.9], [-1050.5, 73.2], [-1056.9, 66.9], [-1055.9, 65.9], [-1042.8, 65.8], [-1042.2, 66.5], [-1035.5, 66.2], [-1030.8, 61.7], [-1030.9, 54.8], [-1033.4, 52.4], [-1033.3, 41.2], [-1030.7, 38.5], [-1030.7, 31.9], [-1035.5, 27.3], [-1042.0, 27.2], [-1044.4, 29.6], [-1056.1, 29.6], [-1058.7, 27.2], [-1065.1, 27.1], [-1069.8, 32.1], [-1069.9, 38.6], [-1069.3, 39.2], [-1069.2, 52.4], [-1070.2, 53.4], [-1076.8, 46.9]];
const WING = 25.1, TOWER = 28.8, PH = 0.6, LOW = 4.3, MANS = 5.5;
const PARTS = [
  { id: 424, t: 'wing', ring: [[-1123.5, 53.3], [-1123.5, 42.2], [-1125.3, 42.2], [-1125.3, 38.1], [-1099.0, 38.2], [-1097.5, 36.4], [-1097.4, 12.1], [-1086.5, 12.1], [-1086.5, 9.9], [-1082.0, 9.8], [-1082.0, 43.9], [-1088.7, 44.0], [-1088.7, 53.4]] },
  { id: 418, t: 'wing', ring: [[-1047.3, 78.9], [-1024.4, 78.8], [-1024.5, 94.1], [-1040.2, 94.1], [-1042.0, 95.9], [-1041.9, 114.1], [-1056.6, 114.1], [-1056.7, 85.4], [-1047.3, 85.4]] },
  { id: 420, t: 'wing', ring: [[-1015.9, 94.1], [-1015.8, 83.1], [-1014.0, 83.0], [-1014.0, 78.8], [-1024.4, 78.8], [-1024.5, 94.1]] },
  { id: 421, t: 'wing', ring: [[-1056.6, 114.1], [-1041.9, 114.1], [-1041.9, 122.3], [-1045.8, 122.3], [-1045.8, 120.3], [-1056.6, 120.2]] },
  { id: 412, t: 'tower', ring: [[-1082.0, 43.9], [-1088.7, 44.0], [-1088.8, 59.0], [-1082.3, 58.9]] },
  { id: 423, t: 'tower', ring: [[-1128.1, 42.2], [-1128.1, 53.3], [-1123.5, 53.3], [-1123.5, 42.2]] },
  { id: 425, t: 'tower', ring: [[-1086.5, 12.1], [-1086.5, 7.0], [-1097.4, 6.9], [-1097.4, 12.1]] },
  { id: 417, t: 'tower', ring: [[-1047.3, 85.4], [-1047.3, 78.9], [-1062.1, 79.0], [-1062.2, 85.5]] },
  { id: 419, t: 'tower', ring: [[-1010.6, 83.0], [-1010.6, 94.1], [-1015.9, 94.1], [-1015.8, 83.1]] },
  { id: 422, t: 'tower', ring: [[-1045.8, 120.3], [-1056.6, 120.2], [-1056.5, 124.8], [-1045.8, 124.8]] },
  { id: 410, t: 'oct', ring: [[-1069.8, 32.1], [-1065.1, 27.1], [-1058.7, 27.2], [-1054.0, 31.8], [-1054.0, 38.3], [-1058.5, 43.2], [-1065.2, 43.2], [-1069.9, 38.6]] },
  { id: 411, t: 'oct', ring: [[-1046.6, 38.4], [-1046.6, 31.7], [-1042.0, 27.2], [-1035.5, 27.3], [-1030.7, 31.9], [-1030.7, 38.5], [-1035.4, 43.1], [-1042.0, 43.2]] },
  { id: 416, t: 'oct', ring: [[-1046.8, 61.5], [-1046.8, 55.0], [-1042.0, 50.5], [-1035.6, 50.4], [-1030.9, 54.8], [-1030.8, 61.7], [-1035.5, 66.2], [-1042.2, 66.5]] },
  { id: 415, t: 'oct', ring: [[-1080.1, 114.2], [-1080.3, 107.2], [-1088.1, 99.2], [-1094.8, 99.0], [-1099.4, 104.0], [-1099.6, 110.4], [-1091.4, 118.5], [-1085.0, 118.7]] },
  { id: 414, t: 'low', ring: [[-1076.2, 63.2], [-1072.3, 66.8], [-1112.9, 105.8], [-1109.9, 108.5], [-1106.5, 105.1], [-1102.9, 109.1], [-1109.6, 115.8], [-1119.1, 106.3]] },
  { id: 413, t: 'low', ring: [[-1054.0, 31.8], [-1056.1, 29.6], [-1044.4, 29.6], [-1046.6, 31.7], [-1046.6, 38.4], [-1042.0, 43.2], [-1035.4, 43.1], [-1033.3, 41.2], [-1033.4, 52.4], [-1035.6, 50.4], [-1042.0, 50.5], [-1046.8, 55.0], [-1046.8, 61.5], [-1042.8, 65.8], [-1055.9, 65.9], [-1056.9, 66.9], [-1050.5, 73.2], [-1050.5, 78.9], [-1062.1, 79.0], [-1062.2, 85.5], [-1082.3, 105.1], [-1088.1, 99.2], [-1094.8, 99.0], [-1099.4, 104.0], [-1099.6, 110.4], [-1093.5, 116.3], [-1094.6, 117.4], [-1106.5, 105.1], [-1109.9, 108.5], [-1112.9, 105.8], [-1072.3, 66.8], [-1076.2, 63.2], [-1118.3, 105.4], [-1126.7, 97.1], [-1088.8, 59.0], [-1082.3, 58.9], [-1082.1, 46.8], [-1076.8, 46.9], [-1070.2, 53.4], [-1069.2, 52.4], [-1069.3, 39.2], [-1065.2, 43.2], [-1058.5, 43.2], [-1054.0, 38.3]] },
];
// dining clerestory (seam fascia + ribbon windows) riding the dining roof along the diagonal
const CA = [-1076.2, 63.2], CB = [-1072.3, 66.8], CCc = [-1112.9, 105.8], CD = [CCc[0] + CA[0] - CB[0], CCc[1] + CA[1] - CB[1]];
const CLER = [CA, CB, CCc, CD], CLER_TOP = 7.4;
const EXPO = { wing: WING + PH, tower: TOWER + PH, oct: MANS, low: MANS };
// entrances: main (north, between the octagons) and east; side doors at OSM entrance nodes
const ENTR = [
  { a: [-1056.1, 29.6], b: [-1044.4, 29.6], text: 'HILLENBRAND HALL', flat: true },
  { a: [-1033.3, 41.2], b: [-1033.4, 52.4], text: null },
];
const DOORS = [[-1126.7, 42.2], [-1088.8, 55.1], [-1012.5, 83.0], [-1045.8, 123.5], [-1086.5, 8.5]];
// dining frontage: the SE diagonal face beside the dining octagon (2024 photo: sign right of the octagon, paver plaza in front)
const DINING_FACE = [[-1062.2, 85.5], [-1082.3, 105.1]];
const GV = [0, 0, 3, 3, 3, 7];
const PLAZA = [[-1063.2, 87.4], [-1080.9, 106.1], [-1080.1, 114.2], [-1083.4, 117.4], [-1061.3, 104.4], [-1057.4, 104.2], [-1057.4, 88.6]];
const DOCK_FACE = [[-1119.1, 106.3], [-1109.6, 115.8]];

const fy = (k) => (k === 0 ? 0 : 4 + 3 * (k - 1));
const onSeg = (p, a, b, tol = 0.6) => { const f = makeFace(a, b), s = (p[0] - a[0]) * f.u[0] + (p[1] - a[1]) * f.u[1], d = Math.abs((p[0] - a[0]) * f.n[0] + (p[1] - a[1]) * f.n[1]); return s > -tol && s < f.L + tol && d < tol ? s : null; };
const sameEdge = (f, a, b) => Math.hypot(f.A[0] - a[0], f.A[1] - a[1]) + Math.hypot(f.B[0] - b[0], f.B[1] - b[1]) < 1 || Math.hypot(f.A[0] - b[0], f.A[1] - b[1]) + Math.hypot(f.B[0] - a[0], f.B[1] - a[1]) < 1;
const sOn = (f, p) => (p[0] - f.A[0]) * f.u[0] + (p[1] - f.A[1]) * f.u[1];
const distOut = (f, p) => (p[0] - f.A[0]) * f.n[0] + (p[1] - f.A[1]) * f.n[1];

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(1301), { B, R } = K;
  K.M.brick.color.setRGB(0.55, 0.385, 0.33); K.M.brickD.color.setRGB(0.42, 0.32, 0.29); // darker red-brown brick of the photos (texture reads pink raw)
  const baseY = K.base(G, SHARED_HILL);
  const others = PARTS.map((p) => ({ ring: p.ring, top: EXPO[p.t] }));
  // interior: what the dining face and the dining octagon open, handed to lib/hillenbrand-interior.js (s along DINING_FACE)
  const dining = { wins: [], store: null, doors: [] }, octWins = [];
  const BAND = B.brickD, BANDC = [0.66, 0.6, 0.58]; // dark striped courses (base blocks) and faint soldier courses (slabs)
  const stripes = (y0, y1, step = 0.62, th = 0.16) => { const b = []; for (let y = y0 + step - th; y + th < y1; y += step) b.push([y, y + th, BAND]); return b; };

  // ---- leaded lattice window (base blocks): recessed, lites ~1.2 m, bronze frame, precast sill
  const latWin = (f, a, y0, b, y1, dep = 0.3) => {
    const n = Math.max(1, Math.round((b - a) / 1.2)), o = -dep, t = 0.07;
    K.reveals(B.brick, f, a, y0, b, y1, dep);
    B.lattice.q(f.P(a, y0, o), f.P(b, y0, o), f.P(b, y1, o), f.P(a, y1, o), 1, 1, [[0, 0], [n, 0], [n, (y1 - y0) / 2.4], [0, (y1 - y0) / 2.4]]);
    const oo = o + 0.03;
    fq(B.frame, f, a, y0, b, y0 + t, oo); fq(B.frame, f, a, y1 - t, b, y1, oo); fq(B.frame, f, a, y0, a + t, y1, oo); fq(B.frame, f, b - t, y0, b, y1, oo);
    for (let i = 1; i < n; i++) { const s = a + ((b - a) * i) / n; fBox(B.frame, f, s - 0.045, s + 0.045, oo - 0.02, oo + 0.04, y0, y1, 1); }
    fBox(B.pre, f, a - 0.06, b + 0.06, o, 0.07, y0 - 0.14, y0, 1 / 2);
  };
  // ---- side door with a small dark metal canopy
  const CHO = -0.14; // window-channel recess depth
  // punched slab window at wall offset o0 (0 = face, CHO = inside a recessed channel): reveals, glass, bronze frame, transom
  const winO = (f, s0, y0, s1, y1, o0, { nm = 0, tr = 0, v } = {}) => {
    const dep = 0.16, o = o0 - dep, t = 0.05;
    K.reveals(B.brick, f, s0, y0, s1, y1, dep, o0);
    K.glassQ(f, s0, y0, s1, y1, o, v);
    fq(B.frame, f, s0, y0, s1, y0 + t, o + 0.03); fq(B.frame, f, s0, y1 - t, s1, y1, o + 0.03); fq(B.frame, f, s0, y0, s0 + t, y1, o + 0.03); fq(B.frame, f, s1 - t, y0, s1, y1, o + 0.03);
    for (let i = 1; i <= nm; i++) { const s = s0 + ((s1 - s0) * i) / (nm + 1); fq(B.frame, f, s - 0.025, y0, s + 0.025, y1, o + 0.035); }
    if (tr) fq(B.frame, f, s0, tr - 0.025, s1, tr + 0.025, o + 0.035);
  };
  // continuous dark storefront glazing (octagon lounges, photo hl-1): tinted glass over a dark interior, thin bronze mullions
  const darkStore = (f, a, y0, b, y1) => {
    const dep = 0.7, o = -0.14, n = Math.max(1, Math.round((b - a) / 1.5));
    K.reveals(B.brick, f, a, y0, b, y1, dep);
    fq(B.dark, f, a, y0, b, y1, -dep, 1, 1, 0, [0.32, 0.31, 0.3]);
    B.ifloor.q(f.P(a, y0 + 0.01, o), f.P(b, y0 + 0.01, o), f.P(b, y0 + 0.01, -dep), f.P(a, y0 + 0.01, -dep), 0.5, 0.5);
    fq(B.glassT, f, a, y0, b, y1, o);
    const oo = o + 0.03;
    fBox(B.frame, f, a, b, oo - 0.03, oo + 0.04, y0, y0 + 0.08, 1); fBox(B.frame, f, a, b, oo - 0.03, oo + 0.04, y1 - 0.08, y1, 1);
    for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n; fBox(B.frame, f, s - 0.035, s + 0.035, oo - 0.03, oo + 0.04, y0, y1, 1); }
    fBox(B.pre, f, a - 0.04, b + 0.04, -0.15, 0.06, y0 - 0.1, y0, 1 / 2);
  };
  // interior: the same glazing, clear, into the dining octagon (lib/hillenbrand-interior.js builds the room behind it)
  const clearStore = (f, a, y0, b, y1) => {
    const dep = 0.3, o = -0.14, n = Math.max(1, Math.round((b - a) / 1.5));
    K.reveals(B.brick, f, a, y0, b, y1, dep);
    fq(B.glassT, f, a, y0, b, y1, o);
    const oo = o + 0.03;
    fBox(B.frame, f, a, b, oo - 0.03, oo + 0.04, y0, y0 + 0.08, 1); fBox(B.frame, f, a, b, oo - 0.03, oo + 0.04, y1 - 0.08, y1, 1);
    for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n; fBox(B.frame, f, s - 0.035, s + 0.035, oo - 0.03, oo + 0.04, y0, y1, 1); }
    fBox(B.pre, f, a - 0.04, b + 0.04, -0.15, 0.06, y0 - 0.1, y0, 1 / 2);
  };
  const sideDoor = (f, sc) => {
    const a = sc - 0.95, b = sc + 0.95, y1 = 2.35;
    K.reveals(B.brick, f, a, 0, b, y1, 0.25);
    fq(B.glassT, f, a, 0.02, b, y1, -0.25); fq(B.dark, f, a, 0.02, b, 0.15, -0.23);
    for (const s of [a, sc, b]) fBox(B.frame, f, s - 0.05, s + 0.05, -0.27, -0.19, 0, y1, 1);
    fBox(B.frame, f, a, b, -0.27, -0.19, y1 - 0.1, y1, 1); fBox(B.frame, f, a, b, -0.27, -0.19, 0.95, 1.05, 1);
    B.ifloor.q(f.P(a, 0.02, -0.25), f.P(b, 0.02, -0.25), f.P(b, 0.02, -3), f.P(a, 0.02, -3), 0.5, 0.5);
    fq(B.lobby, f, a, 0.02, b, 2.6, -3, 1 / 12, 1 / 4.2, 0.02);
    K.canopy(f, sc - 1.5, sc + 1.5, 2.75, 1.6, { th: 0.22, mat: B.dark, lights: true });
    fBox(B.pre, f, sc - 1.6, sc + 1.6, 0, 1.9, -0.1, 0.06, 1 / 2); // stoop
    K.lamp; // (wall packs are part of the canopy lights)
  };

  // =========================================================== slabs (wings + end towers)
  const slab = (p) => {
    const top = p.t === 'wing' ? WING : TOWER, nf = p.t === 'wing' ? 8 : 9;
    for (const { f, runs } of K.edgeRuns(p.ring, others)) {
      const doorsHere = DOORS.map((d) => [d, onSeg(d, f.A, f.B)]).filter(([, s]) => s !== null);
      for (const r of runs) {
        if (r.h >= top) continue;
        const y0 = r.h > 0 ? r.h - 0.2 : 0, L = r.s1 - r.s0, wins = [], bands = [];
        // photos: wings carry suite windows in pairs (one per room, either side of the party wall) every ~8.3 m;
        // end towers one central two-pane window per floor on each face
        let cs = [];
        if (p.t === 'wing') cs = K.bays(r.s0, r.s1, 8.3, 0.8, Math.round);
        else cs = L > 18 ? K.bays(r.s0, r.s1, 7.5, 1.5, Math.round) : L > 3 ? [(r.s0 + r.s1) / 2] : [];
        const pair = p.t === 'wing' && cs.length > 0 && L > 6;
        if (!cs.length && L >= 2.4) cs = [(r.s0 + r.s1) / 2];
        const doorS = doorsHere.map(([, s]) => s).filter((s) => s > r.s0 && s < r.s1);
        for (let k = 0; k < nf; k++) {
          const yb = fy(k), sill = yb + (k === 0 ? 0.9 : 0.7), head = yb + (k === 0 ? 2.7 : 2.45);
          if (sill < y0 + 0.3 || head > top - 0.3) continue;
          bands.push([sill - 0.1, sill, BANDC], [head + 0.25, head + 0.35, BANDC]);
          for (const c of cs) {
            if (k === 0 && doorS.some((s) => Math.abs(s - c) < 2.4)) continue;
            const v = GV[(R() * GV.length) | 0]; // photos: uniform grey-blue glass, mostly blinds half down
            if (pair) { wins.push([c - 1.65, sill, c - 0.6, head, { v, k }], [c + 0.6, sill, c + 1.65, head, { v: GV[(R() * GV.length) | 0], k }]); }
            else if (p.t === 'tower' && L > 3) wins.push([c - 0.85, sill, c + 0.85, head, { v, nm: 1, k }]);
            else wins.push([c - 0.45, sill, c + 0.45, head, { v, k }]);
          }
        }
        // photos (hl-6): each window column sits in a recessed vertical brick channel from the 2nd floor to under the parapet
        const CH = pair ? 1.95 : p.t === 'tower' && L > 3 ? 1.15 : 0, chans = [];
        if (CH) for (const c of cs) {
          const col = wins.filter((w) => w[4].k >= 1 && w[0] >= c - CH && w[2] <= c + CH);
          if (col.length >= 2) chans.push([c - CH, Math.min(...col.map((w) => w[1])) - 0.4, c + CH, Math.max(...col.map((w) => w[3])) + 0.45]);
        }
        const inCh = (w) => chans.find((h) => w[0] >= h[0] && w[2] <= h[2] && w[1] >= h[1] && w[3] <= h[3]);
        for (const s of doorS) wins.push([s - 0.95, 0, s + 0.95, 2.35, { skip: true }]);
        const real = wins.filter((w) => !w[4]?.skip);
        K.wall(B.brick, f, r.s0, r.s1, y0, top + PH, [...wins.filter((w) => !inCh(w)), ...chans], { bands });
        for (const h of chans) {
          K.reveals(B.brick, f, h[0], h[1], h[2], h[3], -CHO);
          K.wall(B.brick, f, h[0], h[2], h[1], h[3], real.filter((w) => inCh(w) === h), { o: CHO, bands });
          fBox(B.pre, f, h[0], h[2], CHO, CHO + 0.05, h[1], h[1] + 0.06, 1 / 2);
        }
        for (const w of real) winO(f, w[0], w[1], w[2], w[3], inCh(w) ? CHO : 0, { tr: w[1] + (w[3] - w[1]) * 0.42, nm: w[4].nm || 0, v: w[4].v });
        // stepped parapet corners (photo hl-6): brick piers rising above the coping at the slab's outer corners
        if (r.h === 0 && L > 5) for (const [e0, e1, atEnd] of [[r.s0, r.s0 + 2.1, r.s0 < 0.05], [r.s1 - 2.1, r.s1, r.s1 > f.L - 0.05]]) {
          if (!atEnd) continue;
          fBox(B.brick, f, e0, e1, -0.32, 0, top + PH, top + PH + 0.8, 1);
          fBox(B.pre, f, e0 - 0.03, e1 + 0.03, -0.35, 0.04, top + PH + 0.8, top + PH + 0.9, 1 / 2);
        }
        for (const s of doorS) sideDoor(f, s);
        // shallow recessed panel joints between the suite pairs (thin vertical breaks in the photos)
        if (pair && cs.length > 1) for (let i = 0; i + 1 < cs.length; i++) { const s = (cs[i] + cs[i + 1]) / 2; fq(B.brick, f, s - 0.04, y0, s + 0.04, top + PH - 0.3, 0.005, ...K.KB.brick, 0, [0.55, 0.5, 0.48]); }
        // far skin (towers: blank brick with one 2.4 m window column per central window)
        const FW = { wall: '#8a4f40', win: '#2a2f35' };
        if (pair || cs.length !== 1 || p.t !== 'tower') K.farFace('hb-slab', { ...FW, wins: [[0.307, 0.108, 0.27, 0.78], [0.584, 0.108, 0.27, 0.78]] }, f, r.s0, r.s1, Math.max(0, y0), top + PH, 8.3, 3);
        else { const c = cs[0], yy = Math.max(0, y0); K.farFace('hb-wall', { ...FW, wins: [] }, f, r.s0, c - 1.2, yy, top + PH, 4, 3); K.farFace('hb-twin', { ...FW, wins: [[0.167, 0.667, 0.27, 0.78]] }, f, c - 1.2, c + 1.2, yy, top + PH, 2.4, 3); K.farFace('hb-wall', { ...FW, wins: [] }, f, c + 1.2, r.s1, yy, top + PH, 4, 3); }
      }
    }
    K.roof(p.ring, top, { ph: PH, cope: B.pre, wallBuf: B.brick });
    K.farRoof(p.ring, top + PH);
  };

  // =========================================================== base blocks (lobby + dining) and clerestory
  const low = (p) => {
    for (const { f, runs } of K.edgeRuns(p.ring, others)) {
      for (const r of runs) {
        if (r.h > 0) continue;
        const L = r.s1 - r.s0; if (L < 0.3) continue;
        const ent = ENTR.find((e) => sameEdge(f, e.a, e.b));
        const isDock = sameEdge(f, DOCK_FACE[0], DOCK_FACE[1]);
        const isDining = sameEdge(f, DINING_FACE[0], DINING_FACE[1]);
        const holes = [];
        if (ent) {
          const a = r.s0 + 0.5, b = r.s1 - 0.5;
          holes.push([a, 0, b, 2.95]);
          K.wall(B.brick, f, r.s0, r.s1, 0, LOW, holes, { bands: [[2.95, 3.08, BAND], [4.12, 4.3, BAND]] });
          K.store(f, a, b, 2.95, { doors: [(a + b) / 2], dep: 2.2, dI: 7, inter: B.lobby, fr: B.frame, soffit: B.pre, jamb: B.brick, mw: 1.6 });
          if (ent.text) K.sign(f, (r.s0 + r.s1) / 2, ent.flat ? 3.6 : 3.36, ent.text, 0.42, { color: '#f1efe9', font: 'Georgia, "Times New Roman", serif', spacing: 0.22 });
          fBox(B.pre, f, a - 0.1, b + 0.1, -0.05, 0.25, -0.05, 0.12, 1 / 2); // threshold
        } else if (isDock) {
          K.wall(B.brick, f, r.s0, r.s1, 0, LOW, [[1.2, 1.2, 1.2 + 2 * 3.0 + 1.2, 4.2 + 0.1], [L - 2.2, 0, L - 1.2, 2.3]], { bands: stripes(0, LOW) });
          K.dock(f, 1.2, 2, { dw: 3.0, gap: 1.2, deck: 1.2 });
          sideDoor(f, L - 1.7);
        } else {
          // lattice windows in brick bays; the dining face gets a wide storefront bay under its sign
          let ws = [];
          if (isDining) {
            const sc = r.s1 - 7.2;
            holes.push([sc - 6.5, 0.0, sc + 6.5, 2.95]);
            const rest = [...K.bays(r.s0, sc - 7.5, 5.0, 0.6), ...K.bays(sc + 7.5, r.s1, 5.0, 0.6)];
            ws = rest.map((c) => [c - 1.8, 0.6, c + 1.8, 2.95]);
            K.wall(B.brick, f, r.s0, r.s1, 0, LOW, [...holes, ...ws], { bands: [...stripes(0, 2.95), [2.95, 3.08, BAND], [4.12, 4.3, BAND]] });
            // interior: a real storefront: two door pairs standing open, no painted room (the dining court is built behind it)
            const dd = [sc - 4.0, sc + 2.5];
            K.store(f, sc - 6.5, sc + 6.5, 2.95, { doors: dd, open: dd, dep: 0.35, dI: 9, inter: null, fr: B.frame, mw: 1.2, tr: 2.3 });
            const s0 = sOn(f, DINING_FACE[0]);
            Object.assign(dining, { wins: ws.map((w) => [w[0] - s0, w[2] - s0, w[1], w[3]]), store: [sc - 6.5 - s0, sc + 6.5 - s0], doors: dd.map((c) => c - s0) });
            K.sign(f, sc, 3.42, 'HILLENBRAND DINING COURT', 0.34, { color: '#f4f2ec', font: 'Helvetica, Arial, sans-serif', weight: 'bold', spacing: 0.12 });
          } else {
            const c = K.bays(r.s0, r.s1, 4.9, 0.7);
            ws = c.map((s) => [s - 1.8, 0.6, s + 1.8, 2.95]);
            if (!ws.length && L > 2.6) ws = [[r.s0 + 0.7, 0.6, r.s1 - 0.7, 2.95]];
            K.wall(B.brick, f, r.s0, r.s1, 0, LOW, ws, { bands: [...stripes(0, 2.95), [2.95, 3.08, BAND], [4.12, 4.3, BAND]] });
          }
          for (const w of ws) latWin(f, w[0], w[1], w[2], w[3]);
        }
        if (ent?.flat) {
          // north entrance connector (photo): flat brick fascia with green coping, connector roof set back behind it
          const FT = 4.65;
          K.wall(B.brick, f, r.s0, r.s1, LOW, FT, [], { bands: [[LOW, FT - 0.12, BAND]] });
          fBox(B.seam, f, r.s0 - 0.05, r.s1 + 0.05, -0.3, 0.08, FT, FT + 0.12, 1);
          fillPoly(B.roof, [f.P(r.s0, 0, -0.3), f.P(r.s1, 0, -0.3), f.P(r.s1, 0, -1.6), f.P(r.s0, 0, -1.6)].map((q) => [q[0], q[2]]), FT + 0.05, 0.3);
          fq(B.seam, f, r.s0, FT, r.s1, MANS - 0.1, -1.6, 1 / 0.9, 1 / 2);
          K.farFace('hb-low', { wall: '#8a4a3c', win: '#23282d', wins: [[0.12, 0.76, 0.14, 0.68]], band: '#6a3a30' }, f, r.s0, r.s1, 0, FT, 4.9, LOW);
          continue;
        }
        // green standing-seam mansard, flashing, gutter line
        K.mansard(f, r.s0, r.s1, LOW, MANS, 0.06, -0.32);
        fBox(B.seam, f, r.s0, r.s1, -0.02, 0.1, LOW - 0.06, LOW + 0.04, 1);
        fRevY(B.seam, f, r.s0, r.s1, MANS, -0.32, -0.62);
        K.farFace('hb-low', { wall: '#8a4a3c', win: '#23282d', wins: [[0.12, 0.76, 0.14, 0.68]], band: '#6a3a30' }, f, r.s0, r.s1, 0, LOW, 4.9, LOW);
        K.farFace('hb-seam', { wall: '#6f9886' }, f, r.s0, r.s1, LOW, MANS, 4, 1.2, -0.15);
      }
    }
    if (p.id === 414) for (const P of cutWell(p.ring)) fillPoly(B.roof, P, MANS - 0.1, 0.3); // interior: open over the servery's light well
    else fillPoly(B.roof, p.ring, MANS - 0.1, 0.3);
    K.farRoof(p.ring, MANS - 0.1);
  };

  const clerestory = () => {
    const ring = CLER;
    for (let i = 0; i < 4; i++) {
      const f = makeFace(ring[i], ring[(i + 1) % 4], ring), L = f.L;
      fq(B.seam, f, 0, MANS - 0.15, L, 5.75, 0, 1 / 0.9, 1 / 2);
      if (L > 10) {
        const n = Math.round(L / 1.6);
        fq(B.glass, f, 0.3, 5.75, L - 0.3, 6.6, -0.12, 0.02, 0.5);
        for (let k = 0; k <= n; k++) { const s = 0.3 + ((L - 0.6) * k) / n; fBox(B.frame, f, s - 0.05, s + 0.05, -0.12, 0.02, 5.75, 6.6, 1); }
        fRevY(B.seam, f, 0, L, 5.75, 0, -0.12); fRevY(B.dark, f, 0, L, 6.6, 0, -0.12);
      } else fq(B.seam, f, 0, 5.75, L, 6.6, 0, 1 / 0.9, 1 / 2);
      fq(B.seam, f, 0, 6.6, L, CLER_TOP, 0.06, 1 / 0.9, 1 / 2);
      fBox(B.seam, f, 0, L, 0, 0.12, CLER_TOP - 0.1, CLER_TOP + 0.05, 1);
      K.farFace('hb-cler', { wall: '#6f9886', wins: [[0, 1, 0.2, 0.55, '#2a3036']] }, f, 0, L, MANS - 0.1, CLER_TOP, 3, 1.9);
    }
    fillPoly(B.seam, inset(ring, 0.05), CLER_TOP - 0.05, 1 / 0.9);
    K.farRoof(ring, CLER_TOP);
    // dining-roof skylights and units south-east of the clerestory (ortho)
    const yaw = -Math.atan2(CCc[1] - CB[1], CCc[0] - CB[0]);
    for (const [x, z] of [[-1080.3, 80], [-1084, 83.8], [-1087.8, 87.5], [-1092.3, 91.3]]) {
      rBox(B.alum, x, z, 1.6, 2.2, yaw, MANS - 0.1, MANS + 0.35, 1);
      rBox(B.glass, x, z, 1.45, 2.05, yaw, MANS + 0.35, MANS + 0.75, 1, [0.6, 0.65, 0.7]);
    }
    K.rtu(-1094.2, 94.2, 2.4, 3.2, 1.3, MANS - 0.1, yaw);
    K.rtu(-1068.6, 76.2, 2.0, 2.6, 1.1, MANS - 0.1, yaw);
  };

  // =========================================================== octagonal lounges (and the dining octagon)
  const octagon = (p) => {
    const ring = p.ring;
    for (const { f, runs } of K.edgeRuns(ring, others)) {
      for (const r of runs) {
        if (r.h > 0) continue;
        const L = r.s1 - r.s0; if (L < 0.4) continue;
        const ws = L > 2.2 ? [[r.s0 + 0.4, 0.4, r.s1 - 0.4, 2.95]] : [];
        K.wall(B.brick, f, r.s0, r.s1, 0, LOW, ws, { bands: [...stripes(0, 2.95), [2.95, 3.08, BAND], [4.12, 4.3, BAND]] });
        for (const w of ws) {
          if (p.id !== 415) { darkStore(f, w[0], w[1], w[2], w[3]); continue; }
          clearStore(f, w[0], w[1], w[2], w[3]); // interior: the dining octagon is part of the dining court
          const a = f.P(w[0], 0, 0), b = f.P(w[2], 0, 0); octWins.push([a[0], a[2], b[0], b[2], w[1], w[3]]);
        }
        K.mansard(f, r.s0, r.s1, LOW, MANS, 0.06, -0.32);
        fBox(B.seam, f, r.s0, r.s1, -0.02, 0.1, LOW - 0.06, LOW + 0.04, 1);
        K.farFace('hb-low', { wall: '#8a4a3c', win: '#23282d', wins: [[0.12, 0.76, 0.14, 0.68]], band: '#6a3a30' }, f, r.s0, r.s1, 0, LOW, 4.9, LOW);
        K.farFace('hb-seam', { wall: '#6f9886' }, f, r.s0, r.s1, LOW, MANS, 4, 1.2, -0.15);
      }
    }
    // hipped seam roof up to the glazed lantern, lantern drum, cap
    const r0 = inset(ring, 0.3);
    const lant = K.hip(B.seam, r0, MANS, 7.55, 0.4);
    const n = lant.length;
    for (let i = 0; i < n; i++) { const a = r0[i], b = lant[i]; tube(B.alum, [a[0], MANS + 0.04, a[1]], [b[0], 7.6, b[1]], 0.06, 4); }
    for (let i = 0; i < n; i++) {
      const f = makeFace(lant[i], lant[(i + 1) % n], lant), L = f.L;
      fq(B.seam, f, 0, 7.5, L, 7.75, 0.02, 1 / 0.9, 1 / 2);
      fq(B.glass, f, 0.12, 7.75, L - 0.12, 8.45, -0.06, 0.1, 0.25);
      fBox(B.frame, f, -0.06, 0.12, -0.08, 0.02, 7.75, 8.45, 1);
      fq(B.seam, f, 0, 8.45, L, 8.75, 0.04, 1 / 0.9, 1 / 2);
      K.farFace('hb-lant', { wall: '#6f9886', wins: [[0, 1, 0.25, 0.75, '#2a3036']] }, f, 0, L, 7.5, 8.75, 3, 1.25);
    }
    const capR = inset(lant, -0.12);
    K.hip(B.seam, capR, 8.75, 9.45, 0.12, { flat: B.seam });
    const c = ring.reduce((a, q) => [a[0] + q[0] / ring.length, a[1] + q[1] / ring.length], [0, 0]);
    vCyl(B.alum, c[0], c[1], 0.12, 9.4, 9.75, 8);
    // far: drum + roof
    const fr = K.farMat('hb-oct-roof', B.seam.mat);
    K.hip(fr, r0, MANS, 7.55, 0.4); K.hip(fr, capR, 8.75, 9.45, 0.12, { flat: fr });
  };

  for (const p of PARTS) (p.t === 'wing' || p.t === 'tower' ? slab : p.t === 'oct' ? octagon : low)(p);
  clerestory();

  // ---- rooftop plant: penthouse on the north tower (ortho), vents and units on the wings
  rBox(B.metal, -1092, 9.5, 3.6, 1.8, 0, TOWER, TOWER + 2.4, 1 / 0.9);
  rBox(B.dark, -1092, 9.5, 3.7, 1.9, 0, TOWER + 2.4, TOWER + 2.55, 1);
  for (const [x, z] of [[-1089.5, 25], [-1112, 46], [-1052, 100], [-1033, 86]]) K.rtu(x, z, 2.2, 2.8, 1.2, WING);
  for (const [x, z] of [[-1092, 18], [-1104, 45], [-1118, 46.5], [-1049, 108], [-1020, 88], [-1050, 82]]) { vCyl(B.metal, x, z, 0.35, WING, WING + 1.1, 8); vCyl(B.dark, x, z, 0.45, WING + 1.1, WING + 1.25, 8); }

  // =========================================================== site
  const inPad = (x, z) => inPoly(x, z, PAD);
  const inBldg = (x, z, m = 0) => inPoly(x, z, OUTLINE) || (m > 0 && OUTLINE.some((q, i) => { const b = OUTLINE[(i + 1) % OUTLINE.length], f = makeFace(q, b), s = sOn(f, [x, z]); return s > -m && s < f.L + m && Math.abs(distOut(f, [x, z])) < m; }));
  // ground: lawn everywhere (ortho), concrete entrance plazas round the brick planters, asphalt service yard, OSM walks
  // no own lawn plane: the shared terrain grass shows through so the site blends into the campus (coordinator, 2 Dec)
  const disc = (x, z, r, n = 28) => K.arc(x, z, r, 0, Math.PI * 2, n).slice(0, n);
  for (const ring of [
    disc(-1050.2, 21.0, 7.2), [[-1057.5, 21], [-1042.9, 21], [-1043.6, 29.8], [-1056.8, 29.8]], // main (north) entrance
    disc(-1024.4, 46.8, 6.8), [[-1024.4, 40.6], [-1033.6, 41.0], [-1033.6, 52.6], [-1024.4, 53.0]], // east entrance
  ]) fillPoly(B.cpav, ring, 0.06, 1.25);
  // photos 01/07: the plazas are laid in concentric rings of light concrete pavers round the brick planters
  K.ringPlaza(-1050.2, 21.0, 2.9, 7.2, 0.068); K.ringPlaza(-1024.4, 46.8, 2.9, 6.8, 0.068);
  // photo 04: two square limestone bollards flank the main doors
  for (const x of [-1054.4, -1046.1]) { rBox(B.lime, x, 28.0, 0.24, 0.24, 0, 0, 1.05, 1); rBox(B.lime, x, 28.0, 0.28, 0.28, 0, 1.05, 1.15, 1); }
  // service yard + dock apron (asphalt), service drives
  const YARD = [[-1141.5, 96], [-1136, 98], [-1124, 104.5], [-1119.5, 106.6], [-1110.5, 116.5], [-1104, 122], [-1098, 128], [-1141.5, 128]];
  fillPoly(B.asph, YARD, 0.04, 0.25);
  for (const s of SITE.service) {
    const pts = s.pts.filter(([x, z]) => inPad(x, z)); if (pts.length < 2) continue;
    ribbon(s.surface === 'paving_stones' ? B.pav : B.asph, pts, s.surface === 'paving_stones' ? 4.2 : 6.2, 0.045, s.surface === 'paving_stones' ? 1 / 2.4 : 0.25);
  }
  // concrete walks across lawns (OSM footways inside the pad)
  for (const w of SITE.paths) {
    const pts = w.pts.filter(([x, z]) => inPad(x, z)); if (pts.length < 2) continue;
    K.walk(pts, w.kind === 'sidewalk' ? 1.8 : 2.4, B.conc, 0.07);
  }
  // raised curved planters hugging the octagons + the two round planters on the entrance plazas
  for (const g of SITE.gardens) {
    if (!g.some(([x, z]) => inPad(x, z))) continue;
    const segs = []; let cur = [];
    for (let i = 0; i <= g.length; i++) { const p = g[i % g.length]; const along = inBldg(p[0], p[1], 0.45); if (along) { if (cur.length > 1) segs.push(cur); cur = []; } else cur.push(p); }
    if (cur.length > 1) segs.push(cur);
    for (const s of segs) K.lowWall(s, 0.55, 0.32);
    fillPoly(B.mulch, g, 0.5, 0.3);
    const bb = [Math.min(...g.map((q) => q[0])), Math.min(...g.map((q) => q[1])), Math.max(...g.map((q) => q[0])), Math.max(...g.map((q) => q[1]))];
    for (let i = 0; i < 26; i++) { const x = bb[0] + R() * (bb[2] - bb[0]), z = bb[1] + R() * (bb[3] - bb[1]); if (!inPoly(x, z, g) || inBldg(x, z, 0.5)) continue; const r = 0.35 + R() * 0.4; blob(R() < 0.5 ? B.shrub : B.shrub2, [x, 0.5 + r * 0.55, z], r, r * 0.8, r, R); }
  }
  for (const g of SITE.misc) {
    if (!g.pts.some(([x, z]) => inPad(x, z))) continue;
    fillPoly(B.mulch, g.pts, 0.06, 0.3);
    const bb = [Math.min(...g.pts.map((q) => q[0])), Math.min(...g.pts.map((q) => q[1])), Math.max(...g.pts.map((q) => q[0])), Math.max(...g.pts.map((q) => q[1]))];
    for (let i = 0; i < 40; i++) { const x = bb[0] + R() * (bb[2] - bb[0]), z = bb[1] + R() * (bb[3] - bb[1]); if (!inPoly(x, z, g.pts) || inBldg(x, z, 0.4)) continue; const r = 0.45 + R() * 0.5; blob(R() < 0.6 ? B.shrub : B.shrub2, [x, r * 0.6, z], r, r * 0.75, r, R); }
  }
  // foundation shrub beds along the base blocks' lawn faces (photos: grasses + boxwood under the lattice windows)
  for (const p of PARTS.filter((q) => q.t === 'low' || q.t === 'oct')) {
    for (const { f, runs } of K.edgeRuns(p.ring, others)) for (const r of runs) {
      if (r.h > 0 || r.s1 - r.s0 < 3) continue;
      if (ENTR.some((e) => sameEdge(f, e.a, e.b)) || sameEdge(f, DOCK_FACE[0], DOCK_FACE[1]) || sameEdge(f, DINING_FACE[0], DINING_FACE[1])) continue;
      const mid = f.P((r.s0 + r.s1) / 2, 0, 2.2); if (!SITE.grass.some((g) => inPoly(mid[0], mid[2], g))) continue;
      const a = f.P(r.s0 + 0.4, 0, 1.0), b = f.P(r.s1 - 0.4, 0, 1.0);
      K.bed([[a[0], a[2]], [b[0], b[2]]], 1.6, 0.075);
      K.shrubRow([[a[0], a[2]], [b[0], b[2]]], 1.4, 0.55, 0.35);
    }
  }
  // bike parking (OSM amenity=bicycle_parking west of the north wing)
  K.bikeRack([-1114.6, 20.2], [-1114.6, 30.2], 0.7);
  K.bikeRack([-1111.4, 20.2], [-1111.4, 30.2], 0.55, false);
  // dock: dumpsters + compactor, cars on the yard, pole lights
  K.dumpster(-1124.6, 112.5, -Math.PI / 4); K.dumpster(-1127.1, 115.1, -Math.PI / 4, [0.25, 0.3, 0.45]);
  rBox(B.car, -1104.8, 121.9, 1.3, 2.8, Math.PI / 4, 0.1, 2.2, 1, [0.55, 0.6, 0.55]);
  K.car(-1131, 124.5, 0.1, [0.85, 0.85, 0.86]); K.car(-1136.5, 117, Math.PI / 2, [0.12, 0.12, 0.13]); K.car(-1119.5, 122.8, -0.8, [0.9, 0.9, 0.88]);
  K.pole(-1139.5, 101, 9, 0); K.pole(-1128, 127, 9, Math.PI / 2);
  K.bollard(-1133.8, 64.9); K.bollard(-1132.4, 64.9); K.bollard(-1135.2, 64.9);
  // dining plaza (photos): paver plaza in front of the storefront, round raised planter, concrete picnic tables, bollards
  fillPoly(B.cpav, PLAZA, 0.065, 1 / 1.0); // photo 10: grey concrete pavers
  K.lowWall(K.arc(-1068.2, 100.2, 2.6, 0, Math.PI * 2, 18), 0.5, 0.32); fillPoly(B.mulch, K.arc(-1068.2, 100.2, 2.45, 0, Math.PI * 2, 18), 0.48, 0.3);
  for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.6 + (i % 3) * 0.5; blob(i % 2 ? B.shrub : B.shrub2, [-1068.2 + Math.cos(a) * r, 0.8, 100.2 + Math.sin(a) * r], 0.55, 0.45, 0.55, R); }
  const picnic = (x, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); rBox(B.pre, x, z, 1.0, 0.45, yaw, 0.72, 0.78, 1); rBox(B.pre, x, z, 0.15, 0.3, yaw, 0, 0.72, 1); for (const d of [-0.75, 0.75]) rBox(B.pre, x + s * d, z + c * d, 1.0, 0.15, yaw, 0.42, 0.47, 1); };
  for (const [x, z, yaw] of [[-1073.5, 104.5, 0.8], [-1063.5, 95.5, 0.8], [-1073, 110.5, 0.2], [-1061.5, 100.5, -0.4]]) picnic(x, z, yaw);
  for (let i = 0; i < 5; i++) K.bollard(-1058.2, 90.5 + i * 2.6, 0.75);
  // round planters on the entrance plazas
  for (const [x, z] of [[-1050.2, 21.0], [-1024.4, 46.8]]) { K.lowWall(K.arc(x, z, 3.0, 0, Math.PI * 2, 20), 0.6, 0.35); }
  // entrance plaza furniture
  for (const [x, z, yaw] of [[-1058, 22.5, 0.6], [-1042.5, 22.5, -0.6], [-1028, 40, 1.6], [-1028, 54, 1.4]]) K.bench(x, z, yaw);
  for (const [x, z] of [[-1057.3, 26.4], [-1043.2, 26.4], [-1030.5, 44], [-1066.5, 106.5]]) K.trash(x, z);
  // Purdue post lamps along the walks
  const lamps = [];
  for (const w of SITE.paths) {
    const pts = w.pts.filter(([x, z]) => inPad(x, z)); if (pts.length < 2) continue;
    let acc = 9;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.01) continue;
      for (let t = 0; t < L; t += 1) { acc += 1; if (acc < 22) continue;
        const x = x0 + ((x1 - x0) * t) / L - ((z1 - z0) / L) * 1.9, z = z0 + ((z1 - z0) * t) / L + ((x1 - x0) / L) * 1.9;
        if (!inPad(x, z) || inBldg(x, z, 3) || lamps.some(([a, b]) => Math.hypot(a - x, b - z) < 14)) continue;
        lamps.push([x, z]); acc = 0; }
    }
  }
  for (const [x, z] of lamps) K.lamp(x, z);
  // trees (OSM natural=tree), keeping clear of the building
  const trees = K.trees(SITE.trees.filter(([x, z]) => inPad(x, z) && !inBldg(x, z, 2.5)).map(([x, z]) => [x, z]));

  // =========================================================== far LOD for the low ground

  // interior: the dining octagon (415) is no longer a solid prism and the base block (413) is cut back round the dining court;
  // the interior's shell colliders (storefront wall, octagon walls, roofs, floors) replace them
  const solids = [
    ...PARTS.filter((p) => p.id !== 415).map((p) => ({ poly: p.id === 413 ? cut413(p.ring) : p.ring, top: p.t === 'wing' ? WING + PH : p.t === 'tower' ? TOWER + PH : p.t === 'oct' ? 9.5 : MANS })),
    { poly: CLER, top: CLER_TOP },
  ];
  const view = { x: -1050.3, z: 4, yaw: Math.PI };
  const h = K.finish({
    id: ID, G, baseY, pad: PAD, C, FAR: 280, trees, solids, clear: [PAD], view,
    replaces: ['way/128487952', ...PARTS.map((p) => 'way/10877704' + p.id)],
    extra: { lamps: lamps.length, trees: SITE.trees.length },
  });
  // interior: the dining court (colliders, nav, lights now; meshes on approach via interior.warm + a sliced build)
  const I = hillenbrandInterior(baseY, { face: dining.store ? dining : undefined, octWins });
  h.solids.push(...I.solids);
  h.boxes = I.boxes; h.interiorBoxes = I.interiorBoxes; h.hazeBoxes = I.hazeBoxes; h.navOpen = I.navOpen; h.lights = I.lights;
  h.interior = I.interior; h.interiorFog = I.interiorFog; h.update = I.update;
  h.covers = [...PARTS.map((p) => p.ring), CLER]; // hotspot covers: the full footprint (the cut solids would leave holes)
  return h;
}
