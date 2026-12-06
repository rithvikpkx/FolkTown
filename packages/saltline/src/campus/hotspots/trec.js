// Turf Recreation Exercise Center, TREC (OSM way/283275002, 2012, Moody Nolan with the CoRec renovation), west of the Aquatic Center.
// build(G, zone) -> { id, group, solids, clear, view, replaces, update, stats }.
// References (raw, data/raw/alt-fields-corec/web, see docs/alt/fields-corec.md): Purdue Bands drone photo of Hull Field
// (hull/001.jpg: TREC south end + west wall from the air), ESRI ortho (white roof, ridge N-S, ribs E-W), 19 interior photos
// (flickr-purdue-turf-recreation-exercise-center: rigid-frame steel bays, beige liner walls, a row of small windows under the eaves,
// a bright roll-up door in an end wall), CoRec site plan, LiDAR (eave 10.5, ridge 14.3).
//   * a pre-engineered metal building: low-pitch white standing-seam gable roof, cream/beige ribbed wall panels over a red brick
//     wainscot with a cast-stone cap (m: about a third of the eave height on the drone photo), white downspouts at the frame lines;
//   * small high windows: three in the south gable wall and no door there (m: drone photo), a row along the long sides (interior photos);
//   * a glazed vestibule at the NE corner facing the CoRec (OSM jog), roll-up door + man doors in the north end (g);
//   * south end (m: drone photo): the band building against its east half; a gravel strip at the wall base with a row of
//     bikes, a black dumpster and an orange scissor lift at the west corner; a tall lot light at the band building corner;
//   * site (ESRI ortho): walks down both long sides, a gravel strip along the west wall, trees between the hall and the courts;
//   * the two sand volleyball courts east of it (OSM way/1034030171, /172).
// m: measured (OSM ring, LiDAR, drone photo ratios); g: guessed (east elevation and north end: no close photos).
// World axes: +x east, +z south (the OSM ring runs N -> S in PTS).
import { pbr } from './lib/g5-farwest-kit.js';
import { hallKit } from './lib/alt-fields-corec-halls.js';
import { Buf, std } from './lib/common.js';
import { MeshBasicMaterial } from 'three';
import { trecInterior, TREC_F as TF } from './lib/trec-interior.js'; // world: the turf hall interior (round 9o)
import { ribMat } from './lib/alt-fields-corec-metal.js';
import * as SP from './lib/alt-fields-corec-sports.js';
import data from './data/corec-west.json';

const SB = [1 / 1.9, 1 / 0.95]; // bricks085 tile (same brick as the CoRec / Aquatic Center)
const PS = [1 / 1.2, 1 / 1.2]; // rib panel: 4 ribs per 1.2 m tile
const EAVE = 10.5, RIDGE = 14.3, W = 43.0, WAIN = 3.4;
const PTS = [[-864.0, -172.75], [-865.35, -98.7]]; // m: centre line from the OSM ring (N -> S)
const PO = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };

export async function build() {
  const K = hallKit('trec', {
    gravel: std({ color: 0x8d8a85, roughness: 1, ...PO }),
    orange: std({ color: 0xe0701e, roughness: 0.6, metalness: 0.2 }),
    ...SP.sportsMats(),
    brick: pbr('bricks085', { color: 0xd9a898, ns: 0.9 }),
    panel: ribMat(0xe2d8c0, { rough: 0.55, metal: 0.25 }), // m: cream/beige wall panels (drone photo, interior liner)
    roofw: ribMat(0xf0f0ec, { rough: 0.45, metal: 0.3, ribs: 4, minor: 0 }), // white standing seam
    trim: std({ color: 0xf2f1ec, roughness: 0.5, metalness: 0.3 }),
    mdoor: std({ color: 0xcfc8b4, roughness: 0.55, metalness: 0.3 }),
    sand: std({ color: 0xd8c39a, roughness: 1 }),
    tape: std({ color: 0x2d5db8, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  });
  const { B, F } = K;
  const gt = [0.22, 0.28, 0.33];
  const int = trecInterior(); let vdoor = null; // world: lazy interior (colliders now, meshes on approach); the hall door in the east wall
  const rr = (f, s0, s1, o0, o1) => [f.P(s0, 0, o0), f.P(s1, 0, o0), f.P(s1, 0, o1), f.P(s0, 0, o1)].map((p) => [p[0], p[2]]);

  const wallFn = (f, y0, y1, info) => {
    const L = f.L, side = info.side !== undefined, south = info.end === 1, north = info.end === 0, east = side && f.n[0] > 0.5;
    const hb = [], hp = []; // holes in the brick wainscot / in the panel field
    const doors = [], rolls = [], wins = [];
    if (side) {
      const n = Math.max(1, Math.round(L / 7.6)), bay = L / n; // m: rigid-frame bays (interior photos)
      for (let i = 0; i < n; i++) { const c = bay * (i + 0.5); wins.push([c - 1.1, 8.0, c + 1.1, 8.9]); }
      if (east) { doors.push(L * 0.5 - 0.95); doors.push(L * 0.83 - 0.95);
        const sd = f.at(...TF.toW(TF.HW, TF.zD)); hb.push([sd - 1.0, 0, sd + 1.0, 2.4]); vdoor = { f, sd }; } // world: 2 x 2.4 m hall door inside the vestibule
      else { doors.push(L * 0.25 - 0.95); doors.push(L * 0.72 - 0.95); }
      for (let i = 0; i <= n; i += 2) { const s = Math.min(L - 0.3, Math.max(0.3, i * bay)); K.blk(B.trim, f, s - 0.08, 0.1, s + 0.08, y1 - 0.12, 0.05, 0.19); }
    } else if (south) { // m: drone photo: three small windows high in the end wall, plain brick below (no door)
      for (const c of [L * 0.22, L * 0.5, L * 0.78]) wins.push([c - 1.2, 8.1, c + 1.2, 8.9]);
    } else if (north) { // g: roll-up door (interior photo: bright opening in an end wall) + man doors
      rolls.push([L * 0.5 - 2.5, L * 0.5 + 2.5, 4.9]); doors.push(L * 0.5 - 5.2, L * 0.5 + 3.3);
      for (const c of [L * 0.22, L * 0.78]) wins.push([c - 1.2, 8.1, c + 1.2, 8.9]);
    }
    for (const s of doors) hb.push([s, 0, s + 1.9, 2.2]);
    for (const [a, b, h] of rolls) { hb.push([a, 0, b, WAIN]); hp.push([a, WAIN + 0.2, b, h]); }
    for (const w of wins) hp.push(w);
    K.wall(B.brick, f, 0, 0, L, WAIN, hb, SB[0], SB[1]);
    K.blk(B.precast, f, 0, WAIN, L, WAIN + 0.2, 0, 0.07, 0.5, 0.5); // cast-stone cap
    if (east && vdoor) { const d = vdoor.sd; // world: door frame through the wall (jambs, head)
      for (const [a, b] of [[d - 1.1, d - 1.0], [d + 1.0, d + 1.1]]) K.prism(B.trim, rr(f, a, b, -0.35, 0.03), 0, 2.5, 1, 1);
      K.prism(B.trim, rr(f, d - 1.1, d + 1.1, -0.35, 0.03), 2.4, 2.5, 1, 1, { bottom: true }); }
    K.wall(B.panel, f, 0, WAIN + 0.2, L, y1, hp, PS[0], PS[1], 0.04);
    for (const s of doors) { K.blk(B.mdoor, f, s, 0, s + 1.9, 2.2, -0.12, -0.08); K.blk(B.trim, f, s - 0.08, 0, s + 1.98, 2.3, -0.1, 0.03); K.quad(B.glass, f, s + 0.25, 1.2, s + 0.75, 2.0, -0.07); K.quad(B.glass, f, s + 1.15, 1.2, s + 1.65, 2.0, -0.07); K.blk(B.trim, f, s - 0.4, 2.55, s + 2.3, 2.65, 0, 0.9); K.cyl(B.lampglass, ...xz(f, s + 0.95, 0.12), 0.1, 2.9, 3.05, 6); }
    for (const [a, b, h] of rolls) { K.quad(B.mdoor, f, a, 0, b, h, -0.15); for (let y = 0.3; y < h; y += 0.3) K.blk(B.trim, f, a, y, b, y + 0.03, -0.15, -0.13); K.blk(B.trim, f, a - 0.12, 0, a, h + 0.12, 0, 0.06); K.blk(B.trim, f, b, 0, b + 0.12, h + 0.12, 0, 0.06); K.blk(B.trim, f, a - 0.12, h, b + 0.12, h + 0.12, 0, 0.06); for (const s of [a - 0.45, b + 0.3]) K.cyl(B.yel, ...xz(f, s + 0.075, 0.45), 0.11, 0, 1.1, 8); }
    for (const [a, yy0, b, yy1] of wins) K.win(f, a, yy0, b, yy1, { cols: 2, dep: 0.12, frame: B.trim, reveal: B.trim, tint: gt, blinds: 0.1, sill: { buf: B.trim, h: 0.06, o: 0.06 } });
    // far: beige walls + the brick band
    K.quad(F.panel, f, 0, WAIN, L, y1, 0, PS[0], PS[1]); K.quad(F.brick, f, 0, 0, L, WAIN, 0, SB[0], SB[1]);
  };
  // world xz at s m along face f, o m out
  const xz = (f, s, o) => { const p = f.P(s, 0, o); return [p[0], p[2]]; };
  // (box() wants x0,y0,z0,x1,y1,z1: the helpers above pass xz pairs; reorder)
  const res = K.bar(PTS, W, EAVE, RIDGE, { wallFn, roof: 'roofw', soffit: 'trim', gableBuf: 'panel', su: PS[0], sv: PS[1], ov: 0.35, gov: 0.3, rsu: 1 / 2.4, rsv: 0.5 });
  // gable: louvre high in the south end (drone photo: small light rectangle under the ridge)
  for (const e of res.ends) { const f = e.f; K.blk(B.trim, f, f.L / 2 - 1.4, 11.3, f.L / 2 + 1.4, 12.3, 0, 0.06); for (let y = 11.4; y < 12.25; y += 0.14) K.blk(B.dark, f, f.L / 2 - 1.3, y, f.L / 2 + 1.3, y + 0.05, 0.02, 0.08); }
  // far LOD: gable triangles (both windings), the bar's far shell leaves the gables open
  for (const e of res.ends) { const f = e.f, p = f.P(0, EAVE, 0), q = f.P(f.L, EAVE, 0), r = f.P(f.L / 2, RIDGE, 0); F.panel.tri(p, q, r, [0, 0], [1, 0], [0.5, 1]); F.panel.tri(q, p, r, [1, 0], [0, 0], [0.5, 1]); }
  // eave gutters + ridge cap
  { const hw = W / 2 + 0.35, yo = res.yo;
    for (const sd of [1, -1]) { const a = res.off(0, sd, hw), b = res.off(1, sd, hw), t = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...t), u = [t[0] / l, t[1] / l];
      const A = [a[0] - u[0] * 0.3, a[1] - u[1] * 0.3], Bq = [b[0] + u[0] * 0.3, b[1] + u[1] * 0.3], n = [-u[1] * sd * 0.18, u[0] * sd * 0.18];
      K.prism(B.trim, [A, Bq, [Bq[0] + n[0], Bq[1] + n[1]], [A[0] + n[0], A[1] + n[1]]], yo - 0.22, yo + 0.02, 1, 1, { bottom: true }); }
    const a = PTS[0], b = PTS[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-u[1] * 0.35, u[0] * 0.35];
    const A = [a[0] - u[0] * 0.3, a[1] - u[1] * 0.3], Bq = [b[0] + u[0] * 0.3, b[1] + u[1] * 0.3];
    K.prism(B.trim, [[A[0] + n[0], A[1] + n[1]], [Bq[0] + n[0], Bq[1] + n[1]], [Bq[0] - n[0], Bq[1] - n[1]], [A[0] - n[0], A[1] - n[1]]], RIDGE - 0.05, RIDGE + 0.12, 1, 1); }
  // rooftop: exhaust fans along the ridge (ortho: small dark dots)
  for (let i = 1; i <= 4; i++) { const t = i / 5, x = PTS[0][0] + (PTS[1][0] - PTS[0][0]) * t, z = PTS[0][1] + (PTS[1][1] - PTS[0][1]) * t;
    for (const dx of [-6, 6]) { const y = RIDGE - (Math.abs(dx) * (RIDGE - EAVE)) / (W / 2); K.cyl(B.steel, x + dx, z, 0.55, y - 0.3, y + 0.6, 10); K.cyl(B.dark, x + dx, z, 0.62, y + 0.6, y + 0.75, 10); } }

  // ---- NE vestibule (OSM jog x -845.8..-840.8, z -173.1..-167.2): glazed entry facing the CoRec plaza walk (g: no close photo) ----
  const VR = [[-845.8, -173.1], [-840.8, -172.9], [-840.9, -166.6], [-845.8, -166.6]], VH = 4.6;
  const CW = { dep: 0.1, bay: 1.4, rows: [2.4], mbuf: B.frame, mw: 0.07, md: 0.12, reveal: B.frame, blinds: 0, tint: [0.25, 0.32, 0.38] };
  for (const f of K.ringFaces(VR, 0.5)) {
    const L = f.L, e = f.n[0] > 0.5, s = f.n[1] > 0.5;
    if (f.n[0] < -0.5) continue; // inside the hall
    if (s) { // world: the south face stops at the hall's east wall (the interior's vestibule room is the part outside the hall)
      const sH = f.at(...TF.toW(TF.HW, TF.zS)), lo = f.at(...VR[3]) < sH, a = lo ? sH : 0.6, b = lo ? L - 0.6 : sH; // lo: the west (hall) end is at s = 0
      if (lo) K.wall(B.brick, f, L - 0.6, 0, L, VH, [], SB[0], SB[1]); else K.wall(B.brick, f, 0, 0, 0.6, VH, [], SB[0], SB[1]);
      K.curtain(f, a, 0, b, 3.6, CW); K.wall(B.panel, f, a, 3.6, b, VH, [], PS[0], PS[1]); K.blk(B.trim, f, lo ? sH : 0, VH - 0.25, lo ? L : sH, VH, 0, 0.08);
      K.quad(F.glass, f, 0, 0, L, VH); continue;
    }
    K.wall(B.brick, f, 0, 0, 0.6, VH, [], SB[0], SB[1]); K.wall(B.brick, f, L - 0.6, 0, L, VH, [], SB[0], SB[1]);
    if (e) { // world: the entry door: an open pair of glazed leaves swung out against the facade, the bays either side, a transom over it
      const c = L / 2;
      K.curtain(f, 0.6, 0, c - 1.0, 3.6, CW); K.curtain(f, c + 1.0, 0, L - 0.6, 3.6, CW); K.curtain(f, c - 1.0, 2.48, c + 1.0, 3.6, { ...CW, rows: [] });
      for (const [a, b] of [[c - 1.08, c - 1.0], [c + 1.0, c + 1.08]]) K.prism(B.frame, rr(f, a, b, -0.12, 0.04), 0, 2.48, 1, 1);
      K.prism(B.frame, rr(f, c - 1.08, c + 1.08, -0.12, 0.04), 2.4, 2.48, 1, 1, { bottom: true });
      for (const sh of [c - 0.97, c + 0.97]) { // leaf: a plane normal to the facade at s = sh, from o 0.06 to 1.0
        const st = (o0, o1, y0, y1) => K.prism(B.frame, rr(f, sh - 0.025, sh + 0.025, o0, o1), y0, y1, 1, 1, { bottom: y0 > 0.01 });
        st(0.06, 0.16, 0.03, 2.35); st(0.9, 1.0, 0.03, 2.35); st(0.16, 0.9, 0.03, 0.25); st(0.16, 0.9, 2.25, 2.35);
        const p0 = f.P(sh, 0, 0.16), p1 = f.P(sh, 0, 0.9);
        for (const nn of [f.e, [-f.e[0], -f.e[1]]]) { const lf = K.face([p0[0], p0[2]], [p1[0], p1[2]], nn); K.pane(lf, 0, 0.25, lf.L, 2.25, 0, { tint: [0.25, 0.32, 0.38], blinds: 0 }); }
      }
      K.blk(B.trim, f, c - 2.2, 3.7, c + 2.2, 3.95, 0, 1.6);
    } else K.curtain(f, 0.6, 0, L - 0.6, 3.6, CW);
    K.wall(B.panel, f, 0.6, 3.6, L - 0.6, VH, [], PS[0], PS[1]); K.blk(B.trim, f, 0, VH - 0.25, L, VH, 0, 0.08);
    K.quad(F.glass, f, 0, 0, L, VH);
  }
  { const sf = K.face(VR[0], TF.toW(TF.xW0, 0), [-1, 0]); K.wall(B.brick, sf, 0, 0, sf.L, VH, [], SB[0], SB[1]); K.blk(B.trim, sf, 0, VH - 0.25, sf.L, VH, 0, 0.08); } // world: west stub north of the hall
  const VRo = [VR[0], VR[1], VR[2], TF.toW(TF.HW, TF.zS), TF.toW(TF.HW, 0), TF.toW(TF.xW0, 0)]; // world: the parapet stops at the hall wall
  K.flatRoof(VRo, VH - 0.6, { ph: 0.6, t: 0.25, roof: 'membrane' }); K.fillPoly(F.membrane, VR, VH, 0.5);

  // ---- site: concrete apron at the north roll-up door, sand volleyball courts (OSM way/1034030171, /172) ----
  { const f = res.ends.find((e) => e.k === 0).f, a = f.P(f.L / 2 - 4, 0), b = f.P(f.L / 2 + 4, 0), c = f.P(f.L / 2 + 4, 0, 8), d = f.P(f.L / 2 - 4, 0, 8);
    SP.fill(B.conc, [[a[0], a[2]], [b[0], b[2]], [c[0], c[2]], [d[0], d[2]]], 0.03); }
  // gravel strips at the wall base (drone photo: grey stone along the west wall and the south end, either side of the band building)
  for (const r of [[[-885.5, -173.1], [-886.85, -99.1], [-888.05, -99.12], [-886.7, -173.12]],
    [[-888.05, -99.12], [-868.1, -98.75], [-868.1, -97.6], [-888.05, -97.6]],
    [[-853.5, -98.5], [-846.2, -98.4], [-846.2, -97.3], [-853.5, -97.3]]]) SP.fill(B.gravel, r, 0.04, 0.5);
  // walks (ESRI ortho): west walk behind a grass strip, east walk from the vestibule door down to the band building corner
  SP.line(B.conc, [[-892.6, -173.6], [-893.95, -99.4], [-894.0, -95]], 2.0, 0.035);
  SP.line(B.conc, [[-840.6, -169.9], [-837.6, -169.9], [-837.6, -97.4]], 2.0, 0.035);
  SP.fill(B.conc, [[-846.2, -97.3], [-836.6, -97.3], [-836.6, -95.2], [-846.2, -95.2]], 0.035);
  // south end, west of the band building (m: drone photo): row of ~14 bikes at the wall, black dumpster, orange scissor lift
  K.bikeRow(-882.3, -97.1, -875.2, -97.1, 0.92, 0.5);
  { const x = -884.5, z = -97.0; K.obox(B.dark, x, z, 0, 0.95, 0.62, 0.12, 1.25); K.obox(B.iron, x, z, 0, 1.0, 0.68, 1.25, 1.33); K.obox(B.iron, x, z - 0.45, 0, 0.98, 0.04, 0.95, 1.05);
    for (const dx of [-0.75, 0.75]) for (const dz of [-0.45, 0.45]) K.vCyl(B.tire, x + dx, z + dz, 0.07, 0, 0.12, 6); }
  { const x = -887.6, z = -96.7, hw = 1.2, hd = 0.58; K.obox(B.orange, x, z, 0, hw, hd, 0.22, 0.95); K.obox(B.dark, x, z, 0, hw - 0.05, hd - 0.05, 0.95, 1.05);
    for (const dx of [-0.85, 0.85]) for (const dz of [-0.5, 0.5]) K.vCyl(B.tire, x + dx, z + dz, 0.2, 0.02, 0.2, 8);
    for (let i = 0; i < 3; i++) for (const dz of [-0.4, 0.4]) { const y0 = 1.05 + i * 0.22; K.tube(B.dark, [x - 0.9, y0, z + dz], [x + 0.9, y0 + 0.22, z + dz], 0.035, 4); K.tube(B.dark, [x + 0.9, y0, z + dz], [x - 0.9, y0 + 0.22, z + dz], 0.035, 4); }
    K.obox(B.orange, x, z, 0, hw, hd, 1.71, 1.8);
    for (const [px, pz] of [[-1.15, -0.53], [1.15, -0.53], [1.15, 0.53], [-1.15, 0.53], [0, -0.53], [0, 0.53]]) K.vCyl(B.orange, x + px, z + pz, 0.025, 1.8, 2.85, 4);
    for (const y of [2.3, 2.85]) { K.obox(B.orange, x, z - 0.53, 0, hw, 0.025, y - 0.04, y); K.obox(B.orange, x, z + 0.53, 0, hw, 0.025, y - 0.04, y); K.obox(B.orange, x - 1.15, z, 0, 0.025, hd, y - 0.04, y); K.obox(B.orange, x + 1.15, z, 0, 0.025, hd, y - 0.04, y); } }
  // tall lot light at the band building's NW corner (drone photo), a shorter one at the east walk
  for (const [x, z, h] of [[-868.9, -97.3, 9.0], [-836.2, -132, 6.5]]) { K.vCyl(B.steel, x, z, 0.12, 0, h, 8); K.vCyl(B.steel, x, z, 0.2, 0, 0.6, 8);
    K.obox(B.steel, x, z + 0.45, 0, 0.04, 0.5, h - 0.1, h - 0.02); K.obox(B.dark, x, z + 0.95, 0, 0.28, 0.4, h - 0.22, h - 0.04); K.obox(B.lampglass, x, z + 0.95, 0, 0.24, 0.34, h - 0.24, h - 0.22); }
  for (const id of ['way/1034030171', 'way/1034030172']) {
    const r = data.osm[id].ring.slice(0, -1), xs = r.map((p) => p[0]), zs = r.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    K.prism(B.wood, [[x0 - 0.15, z0 - 0.15], [x1 + 0.15, z0 - 0.15], [x1 + 0.15, z1 + 0.15], [x0 - 0.15, z1 + 0.15]], 0, 0.12, 1, 1, { top: false }); // timber edging
    SP.fill(B.sand, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.1);
    // 8 x 16 m court: blue boundary tapes, net across the middle (E-W), posts
    const hx = 4, hz = 8; for (const [p, q] of [[[cx - hx, cz - hz], [cx + hx, cz - hz]], [[cx + hx, cz - hz], [cx + hx, cz + hz]], [[cx + hx, cz + hz], [cx - hx, cz + hz]], [[cx - hx, cz + hz], [cx - hx, cz - hz]]]) SP.line(B.tape, [p, q], 0.05, 0.13);
    for (const x of [cx - hx - 0.9, cx + hx + 0.9]) K.cyl(B.iron, x, cz, 0.05, 0, 2.55, 8);
    B.net.q([cx - hx - 0.9, 1.55, cz], [cx + hx + 0.9, 1.55, cz], [cx + hx + 0.9, 2.43, cz], [cx - hx - 0.9, 2.43, cz], 3, 3);
    K.box(B.white, cx - hx - 0.9, 2.38, cz - 0.02, cx + hx + 0.9, 2.43, cz + 0.02, 0.5);
  }

  const ring = [res.off(0, 1, W / 2), res.off(1, 1, W / 2), res.off(1, -1, W / 2), res.off(0, -1, W / 2)];
  const solids = int.solids; // world: the hall shell, roof bands, vestibule walls and the interior's colliders (was ring + VR blocks)
  // world: dark void over the hall door while the interior is not shown (the loader owns its visibility)
  const VB = new Buf(new MeshBasicMaterial({ color: 0x050505 })), vf = vdoor.f, d0 = vdoor.sd;
  VB.q(vf.P(d0 - 1.0, 0, -0.2), vf.P(d0 + 1.0, 0, -0.2), vf.P(d0 + 1.0, 2.4, -0.2), vf.P(d0 - 1.0, 2.4, -0.2));
  const voidMesh = VB.mesh(); voidMesh.castShadow = false; K.extraNear.add(voidMesh);
  // trees between the east walk and the volleyball courts (ESRI ortho: three crowns), mixed summer species
  const trees = [[-831.6, -105.5, 'linden', 0.9], [-831.2, -113.5, 'maple', 1.0], [-831.8, -121.5, 'oak', 0.85]];
  const out = K.finish({ solids, centre: [-864, -136], trees, stats: {} });
  // aquatic: the tree impostor / shade chunks carry a 12 / 40 m bounding-box margin (env/trees.js), which stretched the
  // loader's bbox flatten east over the Aquatic Center's pool basin; the loader measures the real tree extent instead
  out.treeBounds = 'real';
  Object.assign(out, { boxes: int.boxes, interiorBoxes: int.interiorBoxes, lights: int.lights, navOpen: int.navOpen, interior: int.interior, noGrass: int.noGrass }); // world
  out.covers = [ring, VR];
  out.update = () => { int.update(); voidMesh.visible = !int.isShown(); };
  out.replaces = ['way/283275002'];
  out.view = { x: -905, z: -188, yaw: Math.atan2(-(-864 + 905), -(-136 + 188)) }; // (-905,-200) sat in a blocked nav cell
  return out;
}
