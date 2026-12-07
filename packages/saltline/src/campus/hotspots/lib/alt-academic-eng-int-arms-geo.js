// Neil Armstrong Hall: plan geometry of the walk-in ground floor beyond the atrium (team alt/academic-eng). Pure numbers, no
// three.js: arms.js takes the cut solids from here, lib/alt-academic-eng-int-arms*.js the rooms. See
// reference/hifi-v2/interiors/arms/layout-spec.md for which parts are plan-based and which inferred.
//  - lounge: the bar's ground floor south of the atrium (x O..the diagonal lab glazing), open to the atrium through a wide
//    opening in its south wall, the courtyard curtain wall on its south side east of the wing, the wing's walls west of it
//  - corridor: from the lounge's SW corner (by the wing corner Z) down the west wing to the large lecture hall's side door
//  - hall: the large lecture hall in the wing's south end, tiered seating rising away from the glazed SW front
// Hall frame (s, d): origin the wing corner S, s along S->T (the glazed SW face), d inward (NE). world = S + s u + d n.

/** @param P arms.js plan points (A, B, O, S, T, X, Z), KC: atrium end on K->J, ZS: atrium south line z */
export function armsGeo(P, KC, ZS) {
  const S = P.S, Lt = Math.hypot(P.T[0] - S[0], P.T[1] - S[1]);
  const u = [(P.T[0] - S[0]) / Lt, (P.T[1] - S[1]) / Lt], n = [u[1], -u[0]];
  /** hall frame -> world [x, z] */
  const H = (s, d) => [S[0] + s * u[0] + d * n[0], S[1] + s * u[1] + d * n[1]];
  /** world -> hall frame [s, d] */
  const Hi = (p) => { const dx = p[0] - S[0], dz = p[1] - S[1]; return [dx * u[0] + dz * u[1], dx * n[0] + dz * n[1]]; };
  const XE = KC[0];

  // ---------------------------------------------------------------- hall (inner faces; walls 0.25 thick outward, in the solid)
  const sNW = (d) => (d <= 6.07 ? 11.0 : 9.25 + 0.32 * (d - 0.6)); // west wall: square to the front, then the NW slant
  const sSE = (d) => 30.08 - 0.2397 * (d - 4.71); // SE wall (parallel to the wing's SE face)
  const D0 = 0.6, DB = 17.85; // front (glazing, blinds) and back wall
  const HALL = [[11.0, D0], [25.37, D0], [25.37, 2.59], [30.08, 4.71], [sSE(DB), DB], [sNW(DB), DB], [11.0, 6.07]];
  const DOOR = [2.4, 4.2]; // side door in the west wall (d range), open
  const TIER = [6.65, 8.05, 9.31, 10.57, 11.85, 13.1, 14.35, 15.6, 16.55]; // tier front edges; the last = the cross-aisle front

  // ---------------------------------------------------------------- corridor (centreline, hall frame), 2.4 m wide
  const CL = [[5.0, 17.6], [6.0, 14.4], [6.9, 11.2], [7.4, 8.4], [8.0, 5.3], [8.9, 3.6], [10.75, 3.3]], HW = 1.2, SO = 10.75;
  const segN = CL.slice(0, -1).map((a, i) => { const b = CL[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; });
  const off = (sg) => CL.map((p, i) => {
    if (i === 0) return [p[0] + segN[0][0] * HW * sg, p[1] + segN[0][1] * HW * sg];
    if (i === CL.length - 1) return [p[0] + segN[i - 1][0] * HW * sg, p[1] + segN[i - 1][1] * HW * sg];
    const a = segN[i - 1], b = segN[i], k = (HW * sg) / (1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  });
  const lineX = (p, q, a, b) => { // intersection of line p->q with line a->b
    const r = [q[0] - p[0], q[1] - p[1]], s = [b[0] - a[0], b[1] - a[1]], den = r[0] * s[1] - r[1] * s[0];
    const t = ((a[0] - p[0]) * s[1] - (a[1] - p[1]) * s[0]) / den;
    return [p[0] + r[0] * t, p[1] + r[1] * t];
  };
  const toS = (pts) => pts.map(Hi);
  const [hA, hZ, hO] = toS([P.A, P.Z, P.O]);
  const E = off(1), W = off(-1); // E: the hall side (+ normal), W: the west rooms
  const Eint = lineX(E[1], E[0], hA, hZ), Wint = lineX(W[1], W[0], hZ, hO);
  const Ee = lineX(E[E.length - 2], E[E.length - 1], [SO, 0], [SO, 1]), We = lineX(W[W.length - 2], W[W.length - 1], [SO, 0], [SO, 1]);
  const CE = [Eint, ...E.slice(1, -1), Ee], CW = [Wint, ...W.slice(1, -1), We]; // corridor walls, mouth -> hall
  // the hall cut as seen from the corridor end: door reveal, then the hall's inner faces round from the door's far jamb
  const hallLoop = [[SO, DOOR[1]], [11.0, DOOR[1]], HALL[6], HALL[5], HALL[4], HALL[3], HALL[2], HALL[1], HALL[0], [11.0, DOOR[0]], [SO, DOOR[0]]];
  const notchS = [...CE, ...hallLoop, ...CW.slice().reverse()];
  const corrFloorS = [...CE, [SO, DOOR[1]], [11.0, DOOR[1]], [11.0, DOOR[0]], [SO, DOOR[0]], ...CW.slice().reverse(), hZ];

  // ---------------------------------------------------------------- lounge (world)
  const bL = Math.hypot(P.A[0] - P.B[0], P.A[1] - P.B[1]), bu = [(P.A[0] - P.B[0]) / bL, (P.A[1] - P.B[1]) / bL], bn = [bu[1], -bu[0]]; // B->A, bn: into the bar (north)
  const IN = 0.3, Bi = [P.B[0] + bn[0] * IN, P.B[1] + bn[1] * IN], Ain = [P.A[0] + bn[0] * IN, P.A[1] + bn[1] * IN]; // inner face of the courtyard wall
  const C0 = [XE, ZS], g = [0.791, 0.611], gl = Math.hypot(g[0], g[1]), G = [g[0] / gl, g[1] / gl], m = [-G[1], G[0]]; // the diagonal lab glazing; m: into the lounge
  const C1 = [C0[0] + G[0], C0[1] + G[1]];
  const DGo = lineX(C0, C1, P.B, P.A), DG = lineX(C0, C1, Bi, Ain);
  const Gp = (t, o) => [C0[0] + G[0] * t + m[0] * o, C0[1] + G[1] * t + m[1] * o]; // diagonal frame: t along, o into the lounge
  // feature stair along the diagonal glazing (inferred: rises to the 2nd floor, the drawing's direction is unclear)
  const ST = { t0: 6.0, w0: 0.3, w1: 2.2, rise: 4.65, hole: [9.0, 15.6], land: 13.2, well: 8.0 };
  const LOUNGE = [P.O, C0, DG, Ain, P.A, P.Z];
  const LCEIL = [P.O, C0, Gp(ST.hole[0], 0), Gp(ST.hole[0], ST.w1), Gp(ST.hole[1], ST.w1), Gp(ST.hole[1], 0), DG, Ain, P.A, P.Z];

  return {
    u, n, H, Hi, sNW, sSE, D0, DB, HALL, DOOR, TIER, CL, CE, CW, Eint, Wint, SO, corrFloorS, notchS,
    LOUNGE, LCEIL, DG, DGo, Ain, C0, G, m, Gp, ST, XE, ZS,
    /** world ring for the wing solid: the OSM ring with the corridor + hall notch cut in from the lounge (replaces Z) */
    wingSolid: (WCHAIN) => [...WCHAIN, ...notchS.map(([s, d]) => H(s, d))],
    /** world ring for the bar solid east of the lounge (the atrium and lounge are the interior's) */
    barSolid: (J, I, Hh, Gg, Ee, D, B) => [KC, J, I, Hh, Gg, Ee, D, B, DGo, C0],
  };
}

/** point in polygon ([x, z] ring) */
export function inPoly(p, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
