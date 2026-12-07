// Neil Armstrong Hall: the walk-in ground floor beyond the atrium (team alt/academic-eng): the lounge south of the atrium, the
// corridor down the west wing, the large lecture hall in the wing's south end. Run by lib/alt-academic-eng-int-arms.js's plan()
// on the same kit (yaw 0, world x/z; y above the module ground). The plan geometry is lib/alt-academic-eng-int-arms-geo.js;
// reference/hifi-v2/interiors/arms/layout-spec.md says which parts are plan-based, photo-based or inferred.
import { inPoly } from './alt-academic-eng-int-arms-geo.js';

// floor, lounge ceiling, corridor ceiling, hall ceiling (inferred), wing top, bar roof collider top, stair landing, well ceiling
const FL = 0.15, LC = 4.4, CC = 3.2, HCE = 5.4, WT = 15.0, ROOF = 18.3, LAND = 4.8, WELL = 8.0;
// hall tiers: the k-th tier's top (k = 0..7), the back cross-aisle, the aisle width along each side wall, chair pitch
const TY = (k) => FL + (k + 1) * 0.17, XA = FL + 9 * 0.17, AW = 1.25, PITCH = 0.66;

const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** unit normal of a->b ([x, z]) pointing to the side of `inside` */
function nrm(a, b, inside) {
  const L = dist(a, b), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], m = lerp(a, b, 0.5);
  return n[0] * (inside[0] - m[0]) + n[1] * (inside[1] - m[1]) >= 0 ? n : [-n[0], -n[1]];
}

/**
 * @param K the interior kit (dry: colliders + data; else meshes), dry, c: armsInterior ctx (geo = armsGeo(...)),
 *   h: { fillShape, wq, atlas } from the atrium module (atlas: uv rects in the screen canvas, see ATLAS there)
 */
export function* planWing(K, dry, c, h) {
  const g = c.geo, H = g.H, { fillShape, wq, atlas } = h;
  const B = (k) => K.buf(k);
  const nf = { noNav: true }, fl = { noNav: true, surface: 'concrete' };
  const RY = Math.atan2(-g.u[1], g.u[0]); // a K.box at RY has local x along s and local z along -d
  const Hw = (r) => r.map(([s, d]) => H(s, d));
  const O = g.LOUNGE[0], A = g.LOUNGE[4], Z = g.LOUNGE[5];
  /** quad with an explicit normal [x, y, z] and uvs (the kit's qn) */
  const qd = (Bk, a, b, cc, d, n, uvs) => {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [cc[0] - a[0], cc[1] - a[1], cc[2] - a[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0) Bk.q(a, b, cc, d, 1, 1, uvs);
    else Bk.q(a, d, cc, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
  };
  /** vertical face a->b (world [x, z]) from y0 to y1, facing the side of `inside` */
  const face = (k, a, b, y0, y1, inside, u0 = 0) => { if (!dry) wq(B(k), a, b, y0, y1, nrm(a, b, inside), u0); };
  const hface = (k, a, b, y0, y1, inS) => face(k, H(a[0], a[1]), H(b[0], b[1]), y0, y1, H(inS[0], inS[1]));
  /** box in the hall frame: s0..s1, d0..d1, y0..y1 */
  const hb = (k, s0, s1, d0, d1, y0, y1) => {
    if (dry) return;
    const m = H((s0 + s1) / 2, (d0 + d1) / 2);
    K.box(B(k), m[0], (y0 + y1) / 2, m[1], s1 - s0, y1 - y0, d1 - d0, RY);
  };
  const fill = (k, ring, y, down = false) => { if (!dry) fillShape(B(k), ring, [], y, down); };
  const disc = (x, z, y, r = 0.14) => {
    if (dry) return;
    const Lt = B('light');
    for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; Lt.tri([x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, 0], [0, 0], [0, 0]); }
  };
  /** closed door on a wall face: centre p [x, z] on the face, n the face normal (into the room), width w, sill y0 */
  const shutDoor = (p, n, w, y0, ht = 2.2) => {
    if (dry) return;
    const t = [-n[1], n[0]], ry = Math.atan2(t[0], t[1]) - Math.PI / 2;
    const at = (u, o) => [p[0] + t[0] * u + n[0] * o, p[1] + t[1] * u + n[1] * o];
    let q = at(0, 0.03); K.box(B('wood'), q[0], y0 + ht / 2, q[1], w, ht, 0.05, ry);
    for (const sg of [-1, 1]) { q = at(sg * (w / 2 + 0.05), 0.04); K.box(B('dark'), q[0], y0 + (ht + 0.08) / 2, q[1], 0.1, ht + 0.08, 0.07, ry); }
    q = at(0, 0.04); K.box(B('dark'), q[0], y0 + ht + 0.04, q[1], w + 0.2, 0.08, 0.07, ry);
    q = at(w / 2 - 0.12, 0.08); K.box(B('steel'), q[0], y0 + 1.02, q[1], 0.03, 0.03, 0.14, ry);
  };

  // ================================================================ lounge (plan: the bar's ground floor south of the atrium)
  const PL = [-132, -408]; // a point in the lounge
  const { LOUNGE, LCEIL, DG, DGo, Ain, C0, G, Gp, ST } = g;
  fill('floor', LOUNGE, FL);
  fill('ceiling', LCEIL, LC, true);
  K.collide(LOUNGE, -0.3, FL, fl);
  K.collide(LCEIL, LC, ROOF, nf);
  // courtyard curtain wall, inner face: clear glass between dark mullions (the exterior glass is arms.js's)
  face('glass', DG, Ain, FL, LC, PL);
  if (!dry) {
    const n = Math.round(dist(DG, Ain) / 1.5), ni = nrm(DG, Ain, PL);
    for (let i = 0; i <= n; i++) { const p = lerp(DG, Ain, i / n); K.beam(B('dark'), [p[0] + ni[0] * 0.05, FL, p[1] + ni[1] * 0.05], [p[0] + ni[0] * 0.05, LC, p[1] + ni[1] * 0.05], 0.07); }
    const a = [DG[0] + ni[0] * 0.06, DG[1] + ni[1] * 0.06], b = [Ain[0] + ni[0] * 0.06, Ain[1] + ni[1] * 0.06];
    K.beam(B('dark'), [a[0], FL + 0.05, a[1]], [b[0], FL + 0.05, b[1]], 0.1);
  }
  K.collide([DG, DGo, A, Ain], 0, ROOF, { surface: 'metal' });
  // the diagonal lab glazing (reflective, the bar solid's face is its collider), up the stair well too
  const tDG = dist(C0, DG), WC = Gp((ST.hole[0] + ST.hole[1]) / 2, ST.w1 / 2);
  face('glaze', Gp(0, 0.02), Gp(tDG, 0.02), FL, LC, PL);
  face('glaze', Gp(ST.hole[0], 0.02), Gp(ST.hole[1], 0.02), LC, WELL, WC);
  face('dark', Gp(ST.hole[0], 0.03), Gp(ST.hole[1], 0.03), 4.5, 4.95, WC);
  if (!dry) for (let t = 1.5; t < tDG - 0.3; t += 1.5) { const p = Gp(t, 0.06), top = t > ST.hole[0] && t < ST.hole[1] ? WELL : LC; K.beam(B('dark'), [p[0], FL, p[1]], [p[0], top, p[1]], 0.07); }
  // the wing's walls on the lounge's west and south-west sides, either side of the corridor mouth
  const EW = H(g.Eint[0], g.Eint[1]), WW = H(g.Wint[0], g.Wint[1]);
  face('hwall', A, EW, 0, LC, PL);
  face('hwall', WW, O, 0, LC, PL);
  // columns along the courtyard glazing (plan)
  for (const x of [-127, -121.5, -116, -110.5]) K.column(x, -402.2, { r: 0.22, seg: 12, y0: 0, y1: LC, mat: 'hwall', surface: 'concrete' });
  yield;

  // feature stair along the diagonal glazing, up to a landing in a double-height slot (direction inferred)
  const oc = (ST.w0 + ST.w1) / 2, s0 = Gp(ST.t0, oc);
  K.stairs({ x: s0[0], z: s0[1], dir: G, width: ST.w1 - ST.w0, y0: FL, rise: LAND - FL, tread: 0.3, mat: 'floor', riserMat: 'hwall', stringerMat: 'hwall', railMat: 'steel', surface: 'concrete' });
  const LR = [Gp(ST.land, ST.w0), Gp(ST.hole[1], ST.w0), Gp(ST.hole[1], ST.w1), Gp(ST.land, ST.w1)];
  fill('floor', LR, LAND);
  K.collide(LR, 0, LAND, fl);
  face('hwall', LR[2], LR[3], FL, LAND, Gp(14, 4)); // landing side, to the lounge
  face('hwall', Gp(ST.hole[1], 0), Gp(ST.hole[1], ST.w1), FL, LC, Gp(ST.hole[1] + 2, 1)); // landing end, to the lounge
  face('hwall', Gp(ST.hole[0], ST.w1), Gp(ST.hole[1], ST.w1), LC, WELL, WC); // the well
  face('hwall', Gp(ST.hole[0], 0), Gp(ST.hole[0], ST.w1), LC, WELL, WC);
  face('hwall', Gp(ST.hole[1], 0), Gp(ST.hole[1], ST.w1), LAND, WELL, WC);
  const WR = [Gp(ST.hole[0], 0), Gp(ST.hole[1], 0), Gp(ST.hole[1], ST.w1), Gp(ST.hole[0], ST.w1)];
  fill('ceiling', WR, WELL, true);
  K.collide(WR, WELL, ROOF, nf);
  shutDoor(Gp(ST.hole[1], oc), [-G[0], -G[1]], 1.0, LAND, 2.2);
  if (!dry) { const p = Gp(ST.land + 1.2, oc); disc(p[0], p[1], WELL - 0.006, 0.16); }
  yield;

  // furniture (inferred): two sofa groups, three round tables, the lunar sample case; clear of the atrium -> corridor and
  // atrium -> stair walks
  const sofaSet = (x, z, yaw) => {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
    const sofa = (lx, lz, len, rot) => {
      const p = P(lx, lz), rr = yaw + rot, bk = P(lx - Math.sin(rot) * 0.35, lz - Math.cos(rot) * 0.35);
      if (!dry) { K.box(B('sofa'), p[0], FL + 0.22, p[1], len, 0.44, 0.85, rr); K.box(B('sofa'), bk[0], FL + 0.6, bk[1], len, 0.5, 0.18, rr); }
      const c2 = Math.cos(rr), s2 = Math.sin(rr), hl = len / 2;
      K.collide([[-hl, -0.45], [hl, -0.45], [hl, 0.45], [-hl, 0.45]].map(([u, v]) => [p[0] + u * c2 + v * s2, p[1] - u * s2 + v * c2]), 0, FL + 0.85, { surface: 'wood' });
    };
    sofa(0, -1.3, 2.2, 0); sofa(-1.5, 0, 1.8, Math.PI / 2); sofa(1.5, 0, 1.8, -Math.PI / 2);
    if (!dry) { K.box(B('wood'), x, FL + 0.4, z, 1.2, 0.05, 0.7, yaw); K.box(B('dark'), x, FL + 0.19, z, 1.0, 0.38, 0.5, yaw); }
  };
  sofaSet(-131.0, -411.6, 0);
  sofaSet(-120.5, -404.6, Math.PI);
  const seat = (x, z, yaw) => { // a café chair (seat, back, pedestal), facing yaw (0 = facing -z)
    if (dry) return;
    const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
    let p = P(0, 0); K.box(B('fabric'), p[0], FL + 0.45, p[1], 0.44, 0.06, 0.42, yaw);
    p = P(0, 0.2); K.box(B('fabric'), p[0], FL + 0.74, p[1], 0.44, 0.48, 0.05, yaw);
    p = P(0, 0); K.box(B('steel'), p[0], FL + 0.21, p[1], 0.05, 0.42, 0.05, yaw); K.box(B('steel'), p[0], FL + 0.01, p[1], 0.36, 0.02, 0.36, yaw);
  };
  const roundTable = (x, z, r = 0.55) => {
    if (!dry) {
      const T = B('wood'), ht = FL + 0.74;
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2, e0 = [x + Math.sin(a0) * r, z + Math.cos(a0) * r], e1 = [x + Math.sin(a1) * r, z + Math.cos(a1) * r];
        T.tri([x, ht, z], [e0[0], ht, e0[1]], [e1[0], ht, e1[1]], [x, z], [e0[0], e0[1]], [e1[0], e1[1]]);
        qd(T, [e0[0], ht - 0.04, e0[1]], [e1[0], ht - 0.04, e1[1]], [e1[0], ht, e1[1]], [e0[0], ht, e0[1]], [Math.sin((a0 + a1) / 2), 0, Math.cos((a0 + a1) / 2)]);
      }
      K.box(B('steel'), x, FL + 0.36, z, 0.07, 0.72, 0.07); K.box(B('steel'), x, FL + 0.015, z, 0.5, 0.03, 0.5);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; seat(x + Math.sin(a) * (r + 0.32), z + Math.cos(a) * (r + 0.32), a); }
    }
    K.collide([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], 0, FL + 0.76, { surface: 'wood' });
  };
  roundTable(-131.0, -406.6); roundTable(-126.8, -407.9); roundTable(-132.8, -409.2);
  // lunar sample display (photo: the Apollo 11 sample case in the lobby): plinth, glass hood, the sample, a plaque
  { const x = -131.6, z = -403.2;
    if (!dry) {
      K.box(B('hwall'), x, FL + 0.5, z, 0.8, 1.0, 0.8);
      K.box(B('dark'), x, FL + 1.02, z, 0.82, 0.04, 0.82);
      K.box(B('dark'), x, FL + 1.1, z, 0.14, 0.1, 0.12);
      K.box(B('steel'), x, FL + 1.1, z + 0.25, 0.3, 0.05, 0.12);
      const G2 = B('glass'), y0 = FL + 1.04, y1 = FL + 1.5, e = 0.36;
      for (const [a, b, n] of [[[x - e, z - e], [x + e, z - e], [0, 0, -1]], [[x + e, z - e], [x + e, z + e], [1, 0, 0]], [[x + e, z + e], [x - e, z + e], [0, 0, 1]], [[x - e, z + e], [x - e, z - e], [-1, 0, 0]]]) qd(G2, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n);
      qd(G2, [x - e, y1, z - e], [x + e, y1, z - e], [x + e, y1, z + e], [x - e, y1, z + e], [0, 1, 0]);
    }
    K.collide([[x - 0.41, z - 0.41], [x + 0.41, z - 0.41], [x + 0.41, z + 0.41], [x - 0.41, z + 0.41]], 0, FL + 1.5, { surface: 'metal' });
  }
  // downlights, lights (2), pools
  if (!dry) for (let x = -143; x < -104; x += 3) for (let z = -416; z < -401; z += 3) if (inPoly([x, z], LCEIL) && inPoly([x - 0.5, z - 0.5], LCEIL) && inPoly([x + 0.5, z + 0.5], LCEIL)) disc(x, z, LC - 0.006);
  K.light(-133, LC - 0.4, -410, { intensity: 14, distance: 16, color: 0xfff2e2, decay: 1.6 });
  K.light(-120, LC - 0.4, -405, { intensity: 12, distance: 14, color: 0xfff2e2, decay: 1.6 });
  for (const [x, z, r] of [[-133, -410, 4], [-120, -405, 3.5], [-136, -404, 2.5], [-112, -403, 2.5]]) K.lightPool(x, z, r, { y: FL + 0.012, intensity: 0.16 });
  yield;

  // ================================================================ corridor (plan: down the west wing to the hall's side door)
  /**
   * Corridor dressing, render-only (all of it within 0.18 m of a wall, inside the capsule radius, so no colliders): a dark
   * 0.15 m base and a walnut bumper rail at 0.92 broken at the doors, two notice boards with flyers, a wall display case of
   * model rockets with its label, a restroom plaque, and two ceiling-hung double-sided wayfinding signs (inferred; generic
   * text, no room names). The prints are uv rects of the screen canvas (atlas).
   */
  const corridorDress = (doors) => {
    const segN = (W, i) => nrm(W[i], W[i + 1], lerp(CLw[i], CLw[i + 1], 0.5));
    /** a point on wall segment W[i] -> W[i+1]: t along (0..1), off from the face, and its frame */
    const onW = (W, i, t, off) => { const p = lerp(W[i], W[i + 1], t), n = segN(W, i); return [p[0] + n[0] * off, p[1] + n[1] * off]; };
    const ryOf = (a, b) => Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    /** flat print on a wall: centre at t on W[i], size w x hh at y, uv rect r; reads left-to-right for someone facing the wall */
    const print = (Bk, W, i, t, off, w, y, hh, r) => {
      const n = segN(W, i), rt = [n[1], -n[0]], c0 = onW(W, i, t, off); // right = (-n) x up
      const a = [c0[0] - rt[0] * w / 2, c0[1] - rt[1] * w / 2], b = [c0[0] + rt[0] * w / 2, c0[1] + rt[1] * w / 2];
      qd(Bk, [a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + hh, b[1]], [a[0], y + hh, a[1]], [n[0], 0, n[1]], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]);
    };
    const gaps = (W, i) => doors.filter((d) => d[0] === W && d[1] === i).map((d) => { const L = dist(W[i], W[i + 1]), hw = 0.68 / L; return [d[2] - hw, d[2] + hw]; });
    for (const W of [CEw, CWw]) for (let i = 0; i + 1 < W.length; i++) {
      const n = segN(W, i), L = dist(W[i], W[i + 1]), o = (p, k) => [p[0] + n[0] * k, p[1] + n[1] * k];
      wq(B('dark'), o(W[i], 0.012), o(W[i + 1], 0.012), FL, FL + 0.15, n);
      wq(B('dark'), o(W[i], 0.012), o(W[i + 1], 0.012), FL + 0.15, FL + 0.152, [0, 1, 0]);
      let runs = [[0, 1]];
      for (const [g0, g1] of gaps(W, i)) runs = runs.flatMap(([a, b]) => [[a, Math.min(b, g0)], [Math.max(a, g1), b]]).filter(([a, b]) => (b - a) * L > 0.25);
      for (const [a, b] of runs) { const p = onW(W, i, (a + b) / 2, 0.03); K.box(B('walnut'), p[0], FL + 0.92, p[1], (b - a) * L + (a === 0 && b === 1 ? 0.03 : 0), 0.12, 0.04, ryOf(W[i], W[i + 1])); }
    }
    // notice boards (cork in a dark frame) with flyers pinned at a slight scatter
    const R = (k) => { const x = Math.sin(k * 91.7) * 43758.5; return x - Math.floor(x); };
    for (const [W, i, t, w] of [[CWw, 2, 0.5, 1.8], [CEw, 1, 0.5, 2.0]]) {
      const ry = ryOf(W[i], W[i + 1]), p = onW(W, i, t, 0.025), L = dist(W[i], W[i + 1]);
      K.box(B('dark'), p[0], FL + 1.55, p[1], w + 0.08, 1.08, 0.04, ry);
      const q = onW(W, i, t, 0.035); K.box(B('cork'), q[0], FL + 1.55, q[1], w, 1.0, 0.04, ry);
      const nFly = Math.floor(w / 0.36);
      for (let k = 0; k < nFly; k++) for (const row of [0, 1]) {
        if (R(k * 7 + row * 3 + i) < 0.25) continue;
        const tt = t + ((k + 0.5) / nFly - 0.5) * (w - 0.3) / L;
        print(B('paper'), W, i, tt, 0.057, 0.26, FL + 1.12 + row * 0.47 + R(k + row) * 0.06, 0.32, atlas.flyers[(k * 3 + row * 5 + i) % 8]);
      }
    }
    // wall display case: a pale back in a dark frame, a steel shelf, model rockets behind glass; the label above
    { const W = CEw, i = 3, t = 0.5, ry = ryOf(W[i], W[i + 1]), w = 1.4, n = segN(W, i), L = dist(W[i], W[i + 1]);
      const at = (dt, off) => onW(W, i, t + dt / L, off), ya = FL + 1.15, yb = FL + 2.2;
      let p = at(0, 0.02); K.box(B('dark'), p[0], (ya + yb) / 2, p[1], w + 0.1, yb - ya + 0.1, 0.04, ry);
      p = at(0, 0.041); K.box(B('hwall'), p[0], (ya + yb) / 2, p[1], w, yb - ya, 0.002, ry);
      for (const sg of [-1, 1]) { p = at(sg * (w / 2 + 0.02), 0.1); K.box(B('dark'), p[0], (ya + yb) / 2, p[1], 0.04, yb - ya + 0.1, 0.16, ry); }
      for (const y of [ya, ya + 0.55, yb]) { p = at(0, 0.1); K.box(B(y === ya || y === yb ? 'dark' : 'steel'), p[0], y, p[1], w, 0.03, 0.16, ry); }
      const f0 = at(-w / 2, 0.175), f1 = at(w / 2, 0.175);
      qd(B('glass'), [f0[0], ya, f0[1]], [f1[0], ya, f1[1]], [f1[0], yb, f1[1]], [f0[0], yb, f0[1]], [n[0], 0, n[1]]);
      // rockets: a white body (8-sided), a dark nose cone, four fins
      const rocket = (dt, y0, hgt, r) => {
        const c0 = at(dt, 0.09), S = B('steel'), D = B('dark'), seg = 8;
        for (let k = 0; k < seg; k++) {
          const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2, am = (a0 + a1) / 2;
          const P0 = [c0[0] + Math.sin(a0) * r, c0[1] + Math.cos(a0) * r], P1 = [c0[0] + Math.sin(a1) * r, c0[1] + Math.cos(a1) * r];
          qd(S, [P0[0], y0, P0[1]], [P1[0], y0, P1[1]], [P1[0], y0 + hgt, P1[1]], [P0[0], y0 + hgt, P0[1]], [Math.sin(am), 0, Math.cos(am)]);
          D.tri([P0[0], y0 + hgt, P0[1]], [P1[0], y0 + hgt, P1[1]], [c0[0], y0 + hgt + r * 3.2, c0[1]], [0, 0], [1, 0], [0.5, 1]);
          D.tri([P1[0], y0 + hgt, P1[1]], [P0[0], y0 + hgt, P0[1]], [c0[0], y0 + hgt + r * 3.2, c0[1]], [0, 0], [1, 0], [0.5, 1]);
        }
        for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; K.box(D, c0[0] + Math.sin(a) * r * 1.6, y0 + 0.04, c0[1] + Math.cos(a) * r * 1.6, r * 1.4, 0.08, 0.006, Math.atan2(-Math.cos(a), Math.sin(a))); }
      };
      rocket(-0.45, ya + 0.02, 0.36, 0.03); rocket(-0.1, ya + 0.02, 0.42, 0.035); rocket(0.3, ya + 0.02, 0.3, 0.026);
      rocket(-0.3, ya + 0.57, 0.3, 0.028); rocket(0.15, ya + 0.57, 0.34, 0.032); rocket(0.48, ya + 0.57, 0.26, 0.024);
      print(B('paper'), W, i, t, 0.024, 0.8, yb + 0.1, 0.1, atlas.label);
    }
    // restroom plaque beside its door
    print(B('paper'), CEw, 0, 0.42 + 1.05 / dist(CEw[0], CEw[1]), 0.015, 0.64, FL + 1.45, 0.08, atlas.rest);
    // ceiling-hung signs across the corridor: LECTURE HALL toward the hall, LOUNGE · ATRIUM back toward the lounge
    for (const i of [1, 4]) {
      const m = lerp(CLw[i], CLw[i + 1], 0.5), d = [CLw[i + 1][0] - CLw[i][0], CLw[i + 1][1] - CLw[i][1]], L = Math.hypot(d[0], d[1]);
      const fwd = [d[0] / L, d[1] / L], ya = CC - 0.62, yb = CC - 0.47, w = 1.2;
      K.box(B('dark'), m[0], (ya + yb) / 2, m[1], w + 0.04, yb - ya + 0.03, 0.03, ryOf([0, 0], [-fwd[1], fwd[0]]));
      for (const sg of [-0.45, 0.45]) { const q = [m[0] - fwd[1] * sg, m[1] + fwd[0] * sg]; K.beam(B('steel'), [q[0], yb, q[1]], [q[0], CC, q[1]], 0.012); }
      for (const [nn, r] of [[[-fwd[0], -fwd[1]], atlas.hall], [fwd, atlas.atrium]]) {
        const rt = [nn[1], -nn[0]], c0 = [m[0] + nn[0] * 0.017, m[1] + nn[1] * 0.017];
        const a = [c0[0] - rt[0] * w / 2, c0[1] - rt[1] * w / 2], b = [c0[0] + rt[0] * w / 2, c0[1] + rt[1] * w / 2];
        qd(B('paper'), [a[0], ya, a[1]], [b[0], ya, b[1]], [b[0], yb, b[1]], [a[0], yb, a[1]], [nn[0], 0, nn[1]], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]);
      }
    }
  };
  const CEw = Hw(g.CE), CWw = Hw(g.CW), CLw = Hw(g.CL), SO = g.SO, DR = g.DOOR;
  for (const W of [CEw, CWw]) for (let i = 0; i + 1 < W.length; i++) face('hwall', W[i], W[i + 1], 0, CC, lerp(CLw[i], CLw[i + 1], 0.5));
  const Ee = g.CE[g.CE.length - 1], We = g.CW[g.CW.length - 1], inC = [SO - 1, 3.3];
  hface('hwall', Ee, [SO, DR[1]], 0, CC, inC);
  hface('hwall', [SO, DR[0]], We, 0, CC, inC);
  hface('hwall', [SO, DR[1]], [SO, DR[0]], 2.51, CC, inC);
  const CF = Hw(g.corrFloorS);
  fill('floor', CF, FL);
  fill('ceiling', CF, CC, true);
  K.collide(CF, -0.3, FL, fl);
  K.collide(CF, CC, WT, nf);
  // the mouth: a header from the corridor ceiling up to the lounge's
  face('hwall', EW, Z, CC, LC, PL);
  face('hwall', Z, WW, CC, LC, PL);
  // closed doors to the rooms either side (plan door positions, approximate)
  const wallDoor = (W, i, t, w) => { const p = lerp(W[i], W[i + 1], t); shutDoor(p, nrm(W[i], W[i + 1], lerp(CLw[i], CLw[i + 1], 0.5)), w, FL, 2.2); };
  const DOORS = [[CWw, 1, 0.5], [CWw, 3, 0.5], [CEw, 2, 0.45], [CEw, 0, 0.42], [CWw, 0, 0.5]];
  for (const [W, i, t] of DOORS) wallDoor(W, i, t, 1.0);
  if (!dry) corridorDress(DOORS);
  if (!dry) for (let i = 0; i + 1 < CLw.length; i++) { const p = lerp(CLw[i], CLw[i + 1], 0.5); disc(p[0], p[1], CC - 0.006, 0.12); }
  { const p = H(7.4, 8.4); K.light(p[0], CC - 0.3, p[1], { intensity: 8, distance: 14, color: 0xfff2e2, decay: 1.6 }); }
  if (!dry) for (let i = 1; i < 6; i += 2) K.lightPool(CLw[i][0], CLw[i][1], 1.6, { y: FL + 0.012, intensity: 0.12 });
  yield;

  // ================================================================ the large lecture hall (plan outline + 150 fixed seats on
  // tiers, the registrar's count; the tier count, ceiling height and finishes are inferred)
  const F = g.HALL, sNW = g.sNW, sSE = g.sSE, TI = g.TIER, HC = [20, 9];
  // walls: single faces into the hall (the wing solid's notch is their collider)
  const wall = (a, b, y0 = 0, y1 = HCE, k = 'hwall') => hface(k, a, b, y0, y1, HC);
  wall(F[1], F[2]); wall(F[2], F[3]); wall(F[3], F[4]); wall(F[4], F[5]); wall(F[5], F[6]);
  wall(F[6], [11, DR[1]]); wall([11, DR[1]], [11, DR[0]], 2.51); wall([11, DR[0]], F[0]);
  // the glazed front: canvas blinds drawn between piers, wall below and above
  wall(F[0], F[1], 0, 0.8); wall(F[0], F[1], 3.8, HCE);
  if (!dry) {
    const nB = H(0, 1), o = H(0, 0), n3 = [nB[0] - o[0], 0, nB[1] - o[1]], Bl = B('blinds');
    for (let s = F[0][0]; s < F[1][0] - 0.01; s += 2.4) {
      const s1 = Math.min(F[1][0], s + 2.4), a = H(s, g.D0 + 0.005), b = H(s1, g.D0 + 0.005);
      qd(Bl, [a[0], 0.8, a[1]], [b[0], 0.8, b[1]], [b[0], 3.8, b[1]], [a[0], 3.8, a[1]], n3, [[0, 0], [(s1 - s) / 2.4, 0], [(s1 - s) / 2.4, 1], [0, 1]]);
    }
    for (let s = F[0][0] + 2.4; s < F[1][0] - 0.3; s += 2.4) hb('hwall', s - 0.18, s + 0.18, g.D0, g.D0 + 0.14, 0.8, 3.8);
    hb('hwall', F[0][0], F[1][0], g.D0, g.D0 + 0.2, 0.72, 0.8); // sill
  }
  // walnut acoustic panels on the two long side walls
  if (!dry) for (const [a, b] of [[F[3], F[4]], [F[5], F[6]]]) {
    const A3 = H(a[0], a[1]), B3 = H(b[0], b[1]), n = nrm(A3, B3, H(HC[0], HC[1])), L = dist(A3, B3), np = Math.floor(L / 2.5);
    const o = (p) => [p[0] + n[0] * 0.03, p[1] + n[1] * 0.03];
    for (let i = 0; i < np; i++) { const t0 = (L - np * 2.5) / 2 + i * 2.5 + 0.06, t1 = t0 + 2.38; wq(B('walnut'), o(lerp(A3, B3, t0 / L)), o(lerp(A3, B3, t1 / L)), 2.0, 4.8, n, t0); }
  }
  // the side door: dark frame through the reveal, the leaves standing open against the wall, an exit sign
  hb('dark', SO, 11.05, DR[0] - 0.06, DR[0], 0, 2.45); hb('dark', SO, 11.05, DR[1], DR[1] + 0.06, 0, 2.45);
  hb('dark', SO, 11.05, DR[0] - 0.06, DR[1] + 0.06, 2.45, 2.51);
  hb('wood', 11.0, 11.05, DR[1] + 0.08, DR[1] + 0.96, FL, 2.4); hb('wood', 11.0, 11.05, DR[0] - 0.96, DR[0] - 0.08, FL, 2.4);
  hb('exit', 11.0, 11.05, 3.0, 3.6, 2.62, 2.82);
  K.collide(Hw([[SO, DR[0]], [11.0, DR[0]], [11.0, DR[1]], [SO, DR[1]]]), 2.45, WT, nf);
  // front zone at floor level, its collider
  const FZ = [F[0], F[1], F[2], F[3], [sSE(TI[0]), TI[0]], [sNW(TI[0]), TI[0]], F[6]];
  fill('carpet', Hw(FZ), FL);
  K.collide(Hw(FZ), -0.3, FL, fl);
  yield;

  // tiers: carpet tops, riser fronts, colliders; aisle half steps along both side walls; fixed tables and chairs between
  const trap = (d0, d1, a0 = 0, a1 = 0) => [[sNW(d0) + a0, d0], [sSE(d0) - a1, d0], [sSE(d1) - a1, d1], [sNW(d1) + a0, d1]];
  let seats = 0;
  const step = (d0, d1, y, side) => { // aisle step polygon (side -1: west aisle, 1: east)
    const r = side < 0 ? [[sNW(d0), d0], [sNW(d0) + AW, d0], [sNW(d1) + AW, d1], [sNW(d1), d1]] : [[sSE(d0) - AW, d0], [sSE(d0), d0], [sSE(d1), d1], [sSE(d1) - AW, d1]];
    fill('carpet', Hw(r), y);
    hface('hwall', r[0], r[1], y - 0.085, y, [(r[0][0] + r[1][0]) / 2, d0 - 1]);
    K.collide(Hw(r), 0, y, { noNav: true, surface: 'concrete' });
  };
  step(TI[0] - 0.45, TI[0], FL + 0.085, -1); step(TI[0] - 0.45, TI[0], FL + 0.085, 1);
  for (let k = 0; k < 8; k++) {
    const e0 = TI[k], e1 = TI[k + 1], y = TY(k), yp = k ? TY(k - 1) : FL, R = trap(e0, e1);
    fill('carpet', Hw(R), y);
    hface('hwall', R[0], R[1], yp, y, [20, e0 - 1]);
    K.collide(Hw(R), 0, y, { noNav: k > 1, surface: 'concrete' });
    const dm = (e0 + e1) / 2;
    step(dm, e1, y + 0.085, -1); step(dm, e1, y + 0.085, 1);
    // fixed table (walnut top, dark modesty panel) and chairs behind it
    const sa = sNW(e0 + 0.5) + AW + 0.1, sb = sSE(e0 + 0.5) - AW - 0.1;
    hb('walnut', sa, sb, e0 + 0.05, e0 + 0.5, y + 0.72, y + 0.76);
    hb('dark', sa, sb, e0 + 0.05, e0 + 0.09, y, y + 0.72);
    for (const s of [sa + 0.05, sb - 0.05]) hb('dark', s - 0.03, s + 0.03, e0 + 0.1, e0 + 0.48, y, y + 0.72);
    K.collide(Hw([[sa, e0 + 0.05], [sb, e0 + 0.05], [sb, e0 + 0.5], [sa, e0 + 0.5]]), y, y + 0.76, { surface: 'wood', noNav: true });
    const dc = e0 + Math.min(0.85, e1 - e0 - 0.3), n = Math.floor((sb - sa) / PITCH), s0c = (sa + sb) / 2 - ((n - 1) * PITCH) / 2;
    for (let i = k ? 0 : 2; i < n; i++) { // the front row leaves two places at its door end for wheelchairs (inferred)
      const sc = s0c + i * PITCH;
      hb('fabric', sc - 0.24, sc + 0.24, dc - 0.22, dc + 0.2, y + 0.42, y + 0.5);
      hb('fabric', sc - 0.24, sc + 0.24, dc + 0.2, dc + 0.27, y + 0.5, y + 1.0);
      hb('dark', sc - 0.04, sc + 0.04, dc - 0.04, dc + 0.04, y, y + 0.42);
      seats++;
    }
    if (k % 3 === 2) yield;
  }
  // back cross-aisle
  { const R = [[sNW(TI[8]), TI[8]], [sSE(TI[8]), TI[8]], F[4], F[5]];
    fill('carpet', Hw(R), XA);
    hface('hwall', R[0], R[1], TY(7), XA, [20, TI[8] - 1]);
    K.collide(Hw(R), 0, XA, fl);
  }
  void seats; // 150, the registrar's count
  yield;

  // the presentation wall: curved, concave to the audience, with the projection screen on it; the lectern
  const cp = (t, off = 0) => [17.3 + 6 * t, 3.6 - 0.5 * (1 - (2 * t - 1) ** 2) - off];
  if (!dry) {
    const W = B('hwall'), Sc = B('screen');
    for (let i = 0; i < 8; i++) {
      const a = cp(i / 8), b = cp((i + 1) / 8), a2 = cp(i / 8, 0.25), b2 = cp((i + 1) / 8, 0.25);
      hface('hwall', a, b, FL, 3.75, [(a[0] + b[0]) / 2, a[1] + 2]);
      hface('hwall', a2, b2, FL, 3.75, [(a[0] + b[0]) / 2, a[1] - 2]);
      const [A1, B1, B2, A2] = [a, b, b2, a2].map((p) => H(p[0], p[1]));
      qd(W, [A1[0], 3.75, A1[1]], [B1[0], 3.75, B1[1]], [B2[0], 3.75, B2[1]], [A2[0], 3.75, A2[1]], [0, 1, 0]);
    }
    hface('hwall', cp(0), cp(0, 0.25), FL, 3.75, [16, 3.4]); hface('hwall', cp(1), cp(1, 0.25), FL, 3.75, [24.6, 3.4]);
    // the screen follows the curve; the audience faces -d with +s on its left, so the image's left edge is at the high-s end
    const S0 = 17.6, S1 = 23.0, y0 = 1.05, y1 = 3.55, tOf = (s) => (s - 17.3) / 6;
    for (let i = 0; i < 12; i++) {
      const sa = S0 + ((S1 - S0) * i) / 12, sb = S0 + ((S1 - S0) * (i + 1)) / 12;
      const pa = cp(tOf(sa), -0.012), pb = cp(tOf(sb), -0.012), A1 = H(pa[0], pa[1]), B1 = H(pb[0], pb[1]);
      const n = nrm(A1, B1, H((pa[0] + pb[0]) / 2, pa[1] + 2)), ua = (S1 - sa) / (S1 - S0), ub = (S1 - sb) / (S1 - S0);
      const V0 = atlas.slideV0;
      qd(Sc, [A1[0], y0, A1[1]], [B1[0], y0, B1[1]], [B1[0], y1, B1[1]], [A1[0], y1, A1[1]], [n[0], 0, n[1]], [[ua, V0], [ub, V0], [ub, 1], [ua, 1]]);
    }
  }
  for (let j = 0; j < 4; j++) K.collide(Hw([cp(j / 4), cp((j + 1) / 4), cp((j + 1) / 4, 0.25), cp(j / 4, 0.25)]), 0, 3.75, { surface: 'concrete' });
  hb('wood', 24.2, 24.8, 4.55, 5.05, FL, FL + 1.05); hb('dark', 24.15, 24.85, 4.5, 5.1, FL + 1.05, FL + 1.1);
  K.collide(Hw([[24.15, 4.5], [24.85, 4.5], [24.85, 5.1], [24.15, 5.1]]), 0, FL + 1.1, { surface: 'wood' });
  // ceiling, downlights, lights (2), pools
  fill('ceiling', Hw(F), HCE, true);
  K.collide(Hw(F), HCE, WT, nf);
  if (!dry) for (let s = 12.5; s < 30; s += 2.4) for (let d = 1.8; d < 17.6; d += 2.4) if (inPoly([s, d], F) && inPoly([s - 0.4, d - 0.4], F) && inPoly([s + 0.4, d + 0.4], F)) { const p = H(s, d); disc(p[0], p[1], HCE - 0.006); }
  { const p = H(20.5, 10.5), q = H(20.5, 4.6);
    K.light(p[0], 4.6, p[1], { intensity: 16, distance: 22, color: 0xfff2e2, decay: 1.6 });
    K.light(q[0], 4.4, q[1], { intensity: 12, distance: 14, color: 0xfff2e2, decay: 1.6 });
  }
  for (const [s, d, y, r] of [[20.5, 5.0, FL, 3.6], [20.5, 10.5, TY(3), 4.2], [20.5, 15.5, TY(7), 3.2]]) { const p = H(s, d); K.lightPool(p[0], p[1], r, { y: y + 0.012, intensity: 0.14 }); }
  yield;

  // ================================================================ camera containment (1.5 m cells: lounge, well, corridor,
  // hall), nav
  if (dry) {
    const HALLW = Hw(F), regions = [[LOUNGE, LC], [WR, WELL], [CF, CC], [HALLW, HCE]], all = regions.flatMap(([r]) => r);
    const xs = all.map((p) => p[0]), zs = all.map((p) => p[1]), st = 1.5;
    const X0 = Math.min(...xs), X1 = Math.max(...xs), Z0 = Math.min(...zs), Z1 = Math.max(...zs);
    for (let x = X0; x < X1; x += st) {
      let run = null; // runs of cells along z with the same top merge into one box
      const close = (z) => { if (run) K.interior({ x0: x, z0: run.z0, x1: x + st, z1: z }, 0, run.y1); run = null; };
      let z = Z0;
      for (; z < Z1; z += st) {
        const cx = x + st / 2, cz = z + st / 2, pts = [[cx, cz], [cx - 0.45, cz - 0.45], [cx + 0.45, cz - 0.45], [cx + 0.45, cz + 0.45], [cx - 0.45, cz + 0.45]];
        let y1 = 0;
        for (const [r, yt] of regions) if (pts.some((p) => inPoly(p, r))) y1 = Math.max(y1, yt);
        if (run && run.y1 !== y1) close(z);
        if (y1 > 0 && !run) run = { z0: z, y1 };
      }
      close(z);
    }
    const nav = (a, b, w) => K.navOpen.push([a[0], a[1], b[0], b[1], w]);
    nav([-136.6, -419], [-135.6, -404], 2.2); // atrium opening -> lounge -> the corridor mouth
    nav([-135.6, -404], H(g.CL[0][0], g.CL[0][1]), 2.0);
    for (let i = 0; i + 1 < CLw.length; i++) nav(CLw[i], CLw[i + 1], 2.0);
    nav(H(10.2, 3.3), H(12.5, 3.3), 1.6); // the side door
    nav(H(12, 5.1), H(28, 5.1), 2.5); // in front of the presentation wall
    nav(H(sNW(6) + AW / 2, 6), H(sNW(17.2) + AW / 2, 17.2), 1.1); // the aisles, the back cross-aisle
    nav(H(sSE(6) - AW / 2, 6), H(sSE(17.2) - AW / 2, 17.2), 1.1);
    nav(H(sNW(17.2) + 0.6, 17.2), H(sSE(17.2) - 0.6, 17.2), 1.1);
    nav([-135, -416.5], Gp(ST.t0 - 0.8, oc), 2.0); // the stair, the landing
    nav(Gp(ST.t0, oc), Gp(ST.hole[1] - 0.6, oc), 1.6);
    nav([-130, -411.5], [-121.5, -407.3], 1.6); // across the lounge
  }
}
