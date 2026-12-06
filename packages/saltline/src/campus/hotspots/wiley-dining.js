// Hotspot: Wiley Dining Court (2008, Scholer Corporation; replaced the 1958 Wiley dining hall). alt/dorms-north.
// Footprint: Purdue GIS building 282 (alt-dorms-north.json, geo.ts projection): every pilaster bump in the GIS ring is a brick pier
// between windows, so the window bays below come straight from it. Roof plan from the ESRI aerial (reference/alt/wiley/): a dark
// shingle hip ring around a flat mechanical well, with gabled arms west (over the bowed entrance), north and south, and a flat
// two-height kitchen block to the east. Elevations from the Purdue News, Exponent and Scholer photos (reference/alt/wiley/):
//   * west: a bowed limestone front (5 tall windows between limestone piers, a tall plain frieze, cornice) under a brick parapet
//     gable with stepped shoulders, limestone coping, a finial and a limestone cross panel; brick door sections either side with
//     bronze double doors; low brick pavilions beyond; a circular brick-paver plaza with tan paver walks to Russell Street.
//   * north / south: parapet gables over a 4-light segmental arched window between broad brick piers, tall side windows; brick
//     walls with a limestone base, pier stripes, head band and cornice; dark shingle hips rising behind the cornice.
//   * east: the kitchen block, red brick with limestone-framed blind panels and a frieze, a recessed south door, dock to the lot.
// Units: metres, local y = 0 at the pad grade (the group sits at the terrain base). m: measured (GIS / aerial), g: guessed (photos).
import { BoxGeometry, FrontSide, Mesh, MeshBasicMaterial } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import data from './data/alt-dorms-north.json';
import { std, tex, inPoly, rng } from './lib/common.js';
import { kit, pbr, farTex, simplify } from './lib/g5-farwest-kit.js';
import { siteMats, POFF, bikeRow, car, canvasTex } from './lib/alt-dorms-north-kit.js';
import { clipX, rectRing } from './lib/alt-dorms-north-hall.js';
import { wileyInterior } from './lib/wiley-interior.js';

export const ID = 'wiley-dining';
const VIEW = { x: -637, z: -137.5, yaw: -Math.PI / 2 };
const PAD = rectRing(-634, -167, -501, -109);
const SB = [1 / 1.9, 1 / 0.95];

// ---------- plan (m: GIS 282) ----------
const HX0 = -594.7, HX1 = -555.8, HZ0 = -157.9, HZ1 = -119.3; // main dining hall
const NB = [-586.5, -161.8, -563.7, HZ0], SBY = [-586.6, HZ1, -563.7, -115.3]; // north / south gable bays
const BOW_C = [-571.24, -137.5], BOW_R = 34.6; // bowed west front: circle through the GIS arc
const bowX = (z) => BOW_C[0] - Math.sqrt(BOW_R * BOW_R - (z - BOW_C[1]) ** 2);
const GX = -604.0; // west gable plane (behind the bow)
// ---------- section (g: photos, against doors and brick coursing) ----------
const BASE = 0.65, EAVE = 5.7, RTOP = 11.0, WEAVE = 6.4, WRIDGE = 12.0;
const BANDS = [[2.1, 2.22, 0.04], [3.72, 3.94, 0.06], [4.6, 4.72, 0.04]];

export async function build(G = {}) {
  const T = G?.terrain && typeof G.terrain.heightAt === 'function' && !G.terrain.flat ? G.terrain : null;
  const baseY = T ? T.liftBase('alt-dn-wdc', PAD) : 0;
  if (T) T.flattenPoly(PAD, baseY, 4);
  const WI = wileyInterior(baseY); // the ground-floor interior (colliders now, meshes lazily)
  const yAt = (x, z) => (T ? T.heightAt(x, z) - baseY : 0);
  const site = siteMats(); delete site.shrub;
  const pv = tex('walk/pavers-albedo.jpg');
  const K = kit(ID, {
    ...site,
    brick: pbr('bricks085', { color: 0xd8907e, ns: 0.9 }),
    stone: pbr('concrete034', { color: 0xf4ecda, rough: 0.8, ns: 0.45 }),
    roof: (() => { const m = std({ map: tex('hifi/cary-quad/roof.jpg'), normalMap: tex('hifi/cary-quad/roof_n.jpg', { srgb: false }), color: 0x6a6b6e, roughness: 0.92, side: FrontSide }); m.normalScale.set(0.6, -0.6); return m; })(), // dark grey shingle (photo); single-sided so the gabled arms' undersides don't show inside the dining hall
    bronze: std({ color: 0x2f2c25, roughness: 0.45, metalness: 0.55 }),
    pavR: std({ map: pv, color: 0xd29684, roughness: 0.9, ...POFF }),
    pavT: std({ map: pv, color: 0xf2dcc0, roughness: 0.9, ...POFF }),
    bed: std({ map: canvasTex(256, 256, (g) => { const R = rng(9); g.fillStyle = '#8a7a68'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2200; i++) { const v = R(); g.fillStyle = `rgb(${100 + v * 70 | 0},${88 + v * 62 | 0},${72 + v * 52 | 0})`; g.fillRect(R() * 256, R() * 256, 2 + R() * 7, 1 + R() * 2); } }), roughness: 1, ...POFF }), // weathered shredded-bark mulch (photo: grey-tan)
    perennial: std({ color: 0x5c7a3a, roughness: 0.9 }),
    bloom: std({ color: 0xc08a90, roughness: 0.85 }), // sedum heads
    carGlass: std({ color: 0x1f262c, roughness: 0.15, metalness: 0.4 }),
    carR: std({ color: 0x7a1c1c, roughness: 0.35, metalness: 0.5 }), carW: std({ color: 0xd8d8d4, roughness: 0.35, metalness: 0.4 }), carK: std({ color: 0x2a2c30, roughness: 0.35, metalness: 0.5 }), carS: std({ color: 0x8d9094, roughness: 0.35, metalness: 0.6 }),
    pole: std({ color: 0x2a2b2c, roughness: 0.5, metalness: 0.5 }),
    ohd: std({ color: 0xc9c4b8, roughness: 0.6, metalness: 0.3 }),
    farHall: std({ map: farTex({ wall: '#8e4a3c', win: '#2e3a44', frame: '#d6cdb8', bay: 3.64, storey: EAVE, ww: 2.63, wh: 2.85, sill: 0.75 }), roughness: 0.9 }),
    farBrick: std({ map: farTex({ wall: '#8e4a3c', ww: 0, bay: 3, storey: 3 }), roughness: 0.9 }),
    farBow: std({ map: farTex({ wall: '#dcd3bf', win: '#2e3a44', frame: '#dcd3bf', bay: 3.03, storey: 5.85, ww: 2.28, wh: 3.05, sill: 0.6, speckle: false }), roughness: 0.9 }),
    farStone: std({ color: 0xdcd3bf, roughness: 0.9 }),
  }, { FAR: 250 });
  const { B, F, R } = K;
  const boxes = [];
  const winO = { cols: 2, dep: 0.24, reveal: B.stone, frame: B.bronze, fw: 0.07, tint: [0.16, 0.19, 0.21], blinds: 0.15 };

  // ---------- generic brick face: limestone base, brick, stone bands (pier stripes), frieze + cornice, windows, doors ----------
  // wins: [s0, s1, y0, y1, opts]; doors: [s0, s1, y1]; panels: [s0, s1, y0, y1] limestone-framed blind panels
  const brickFace = (f, top, { wins = [], doors = [], panels = [], bands = BANDS, frieze = 0.45, far = F.farHall, y0 = 0, holes: extra = [] } = {}) => {
    const holes = [...extra, ...wins.map((w) => [w[0], w[2], w[1], w[3]]), ...doors.map((d) => [d[0], 0.02, d[1], d[2]])];
    if (y0 < BASE) K.wall(B.stone, f, 0, y0, f.L, BASE, holes, 0.5, 0.5);
    K.wall(B.brick, f, 0, Math.max(y0, BASE), f.L, top - frieze, holes, SB[0], SB[1]);
    K.wall(B.stone, f, 0, top - frieze, f.L, top, holes, 0.5, 0.5);
    K.blk(B.stone, f, -0.1, top - 0.3, f.L + 0.1, top, 0, 0.16); // cornice
    K.blk(B.stone, f, 0, top - frieze - 0.08, f.L, top - frieze, 0, 0.05);
    { let s = -0.04; for (const [d0, d1] of [...doors.map((d) => [d[0], d[1]]).sort((a, b) => a[0] - b[0]), [f.L + 0.04, f.L + 0.04]]) { if (d0 - s > 0.05) K.blk(B.stone, f, s, BASE - 0.06, d0, BASE, 0, 0.05); s = Math.max(s, d1); } } // water table (stops at the doors)
    for (const [b0, b1, o] of bands) {
      if (b1 < y0 || b0 > top - frieze) continue;
      const cut = holes.filter((h) => h[1] < b1 && h[3] > b0).map((h) => [h[0], h[2]]).sort((a, b) => a[0] - b[0]);
      let s = 0;
      for (const [h0, h1] of [...cut, [f.L, f.L]]) { if (h0 - s > 0.05) K.blk(B.stone, f, s, b0, h0, b1, 0, o); s = Math.max(s, h1); }
    }
    for (const [s0, s1, wy0, wy1, o] of wins) K.win(f, s0, wy0, s1, wy1, { ...winO, rows: [wy1 - 0.62], sill: { buf: B.stone, h: 0.12, o: 0.08, ext: 0.06 }, ...(o || {}) });
    for (const [s0, s1, y1, open] of doors) door(f, s0, s1, y1, open);
    for (const [s0, s1, p0, p1] of panels) { // limestone frame proud of the brick, brick field inside (photo: east block)
      const t = 0.22; K.blk(B.stone, f, s0, p0, s1, p0 + t, 0, 0.07); K.blk(B.stone, f, s0, p1 - t, s1, p1, 0, 0.07);
      K.blk(B.stone, f, s0, p0 + t, s0 + t, p1 - t, 0, 0.07); K.blk(B.stone, f, s1 - t, p0 + t, s1, p1 - t, 0, 0.07);
    }
    K.quad(far, f, 0, y0, f.L, top, 0, 1 / 3.64, 1 / EAVE);
  };
  // bronze double doors with sidelights and a transom in a stone surround (photo: west door sections)
  // open: the two leaves stand swung 90 degrees out against the reveals (the interior, lib/wiley-interior.js, is behind them)
  const leafSolids = [];
  const door = (f, s0, s1, y1, open = false) => {
    const w = s1 - s0, c = (s0 + s1) / 2, yt = y1 - 0.7;
    if (!open) {
      K.curtain(f, s0, 0.02, s1, y1, { dep: 0.3, xs: w > 2.6 ? [s0, c - 0.95, c, c + 0.95, s1] : [s0, c, s1], rows: [yt], mbuf: B.bronze, mw: 0.09, md: 0.1, reveal: B.stone, blinds: 0, tint: [0.14, 0.17, 0.18] });
      for (const sd of [-0.48, 0.48]) K.blk(B.steel, f, c + sd - 0.02, 0.95, c + sd + 0.02, 1.05, -0.3, -0.16);
    } else {
      const P = f.P, dep = 0.3;
      K.curtain(f, s0, yt, s1, y1, { dep, xs: [s0, c, s1], rows: [], mbuf: B.bronze, mw: 0.09, md: 0.1, reveal: B.stone, blinds: 0, tint: [0.14, 0.17, 0.18] });
      B.stone.q(P(s0, 0.02, 0), P(s0, 0.02, -dep), P(s0, yt, -dep), P(s0, yt, 0), 1, 1); B.stone.q(P(s1, 0.02, -dep), P(s1, 0.02, 0), P(s1, yt, 0), P(s1, yt, -dep), 1, 1);
      K.blk(B.stone, f, s0, 0, s1, 0.1, -dep, 0.05); // threshold up to the lobby floor
      for (const [a, b] of [[s0 + 0.05, s0 + 0.1], [s1 - 0.1, s1 - 0.05]]) { // bronze leaf: stiles, rails, glass in the plane s = const
        const o0 = -0.25, o1 = 0.95, sm = (a + b) / 2, col = K.gcol([0.14, 0.17, 0.18]);
        K.blk(B.bronze, f, a, 0.02, b, yt, o0, o0 + 0.1); K.blk(B.bronze, f, a, 0.02, b, yt, o1 - 0.1, o1);
        K.blk(B.bronze, f, a, 0.02, b, 0.3, o0 + 0.1, o1 - 0.1); K.blk(B.bronze, f, a, yt - 0.12, b, yt, o0 + 0.1, o1 - 0.1);
        K.blk(B.steel, f, a - 0.04, 0.95, b + 0.04, 1.05, o1 - 0.2, o1 - 0.16);
        B.glass.q(P(sm, 0.3, o0 + 0.1), P(sm, 0.3, o1 - 0.1), P(sm, yt - 0.12, o1 - 0.1), P(sm, yt - 0.12, o0 + 0.1), 1, 1, undefined, col);
        B.glass.q(P(sm, 0.3, o1 - 0.1), P(sm, 0.3, o0 + 0.1), P(sm, yt - 0.12, o0 + 0.1), P(sm, yt - 0.12, o1 - 0.1), 1, 1, undefined, col);
        const q = [P(a - 0.02, 0, o0), P(b + 0.02, 0, o0), P(b + 0.02, 0, o1), P(a - 0.02, 0, o1)].map((p) => [p[0], p[2]]);
        leafSolids.push({ poly: q, baseY: baseY, topY: baseY + yt, surface: 'metal', noNav: true });
      }
    }
    K.blk(B.stone, f, s0 - 0.25, y1, s1 + 0.25, y1 + 0.3, 0, 0.08);
    for (const s of [s0 - 0.25, s1]) K.blk(B.stone, f, s, 0, s + 0.25, y1, 0, 0.06);
    const a = f.P(s0 - 0.6, 0, 0), b = f.P(s1 + 0.6, 0, 1.6); // landing slab
    K.fillPoly(B.conc, rectRing(Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])), 0.06, 0.3);
  };
  const faceAt = (a, b, n) => K.face(a, b, n);
  // windows between the GIS piers: each [x0, x1] or [z0, z1] world span -> s range on the face
  const spans = (f, list, y0 = 0.75, y1 = 3.6, o) => list.map(([p, q]) => { const ap = f.at(...(Math.abs(f.n[1]) > 0.5 ? [p, f.a[1]] : [f.a[0], p])), aq = f.at(...(Math.abs(f.n[1]) > 0.5 ? [q, f.a[1]] : [f.a[0], q])); return [Math.min(ap, aq), Math.max(ap, aq), y0, y1, o]; });

  // ---------- sloped coping strip on a face (parapet gables): front at o1, top, back down to o0 ----------
  const slope = (buf, f, sa, ya, sb, yb, t, o0, o1) => {
    const P = f.P;
    buf.q(P(sa, ya, o1), P(sb, yb, o1), P(sb, yb + t, o1), P(sa, ya + t, o1), 1, 1);
    buf.q(P(sa, ya + t, o1), P(sb, yb + t, o1), P(sb, yb + t, o0), P(sa, ya + t, o0), 1, 1);
    buf.q(P(sb, yb, o0), P(sa, ya, o0), P(sa, ya + t, o0), P(sb, yb + t, o0), 1, 1);
    buf.q(P(sa, ya, o0), P(sb, yb, o0), P(sb, yb, o1), P(sa, ya, o1), 1, 1);
  };
  // parapet gable above a face's wall top: stepped shoulders, brick field, limestone coping, finial
  const gable = (f, ys, ya, { sh = 1.0, s0 = 0, s1 = f.L, ornament = false, bands = [], slot = false } = {}) => {
    const c = (s0 + s1) / 2, l = f.P(s0 + sh, ys), r = f.P(s1 - sh, ys), top = f.P(c, ya);
    const uv = (s, y) => [s * SB[0], y * SB[1]];
    B.brick.tri(l, r, top, uv(s0 + sh, ys), uv(s1 - sh, ys), uv(c, ya));
    F.farBrick.tri(l, r, top, [0, 0], [1, 0], [0.5, 1]);
    for (const [a, b] of [[s0, s0 + sh], [s1 - sh, s1]]) { // shoulders: brick pier, two stone steps
      K.blk(B.brick, f, a, ys - 0.3, b, ys + 0.55, -0.4, 0.06, SB[0], SB[1]);
      K.blk(B.stone, f, a - 0.06, ys + 0.55, b + 0.06, ys + 0.8, -0.46, 0.14);
      K.quad(F.farBrick, f, a, ys, b, ys + 0.8, 0.06);
    }
    slope(B.stone, f, s0 + sh - 0.15, ys + 0.05, c, ya, 0.34, -0.7, 0.14);
    slope(B.stone, f, c, ya, s1 - sh + 0.15, ys + 0.05, 0.34, -0.7, 0.14);
    // finial (photo: stepped limestone pinnacle with a rounded cap)
    K.blk(B.stone, f, c - 0.42, ya - 0.3, c + 0.42, ya + 0.55, -0.6, 0.18);
    K.blk(B.stone, f, c - 0.3, ya + 0.55, c + 0.3, ya + 1.05, -0.5, 0.1);
    { const p = f.P(c, 0, -0.2); K.cyl(B.stone, p[0], p[2], 0.3, ya + 1.05, ya + 1.35, 8, 0.12); }
    // limestone bands across the brick triangle (photo: north / south gables), stopping short of the coping
    const half = (y) => ((s1 - s0) / 2 - sh) * (1 - (y - ys) / (ya - ys)) - 0.25;
    for (const t of bands) { const y = ys + (ya - ys) * t, w = half(y + 0.2); if (w > 0.4) K.blk(B.stone, f, c - w, y, c + w, y + 0.2, 0, 0.06); }
    if (slot) { // tall narrow stone panel with a recessed vent slot under the finial
      const yc = ys + (ya - ys) * 0.6; K.blk(B.stone, f, c - 0.42, yc - 1.1, c + 0.42, yc + 1.1, 0, 0.08);
      K.blk(B.bronze, f, c - 0.13, yc - 0.75, c + 0.13, yc + 0.75, 0, 0.1);
    }
    if (ornament) { // limestone cross panel: a tall frame with three square recesses, two framed arms (photo: west gable)
      const yc = ys + (ya - ys) * 0.42;
      K.blk(B.stone, f, c - 0.62, yc - 1.5, c + 0.62, yc + 1.5, 0, 0.1);
      for (let i = 0; i < 3; i++) K.blk(B.brick, f, c - 0.24, yc - 1.05 + i * 0.75, c + 0.24, yc - 0.6 + i * 0.75, 0, 0.13, SB[0], SB[1]);
      for (const sd of [-1, 1]) { const a = c + sd * 0.62, b = c + sd * 1.9; K.blk(B.stone, f, Math.min(a, b), yc - 0.25, Math.max(a, b), yc + 1.05, 0, 0.08); K.blk(B.brick, f, Math.min(a, b) + 0.18, yc - 0.07, Math.max(a, b) - 0.18, yc + 0.87, 0, 0.1, SB[0], SB[1]); }
      K.blk(B.stone, f, c - 2.4, ys + (ya - ys) * 0.82 - 0.1, c + 2.4 - 0, ys + (ya - ys) * 0.82 + 0.1, 0, 0.06);
    }
  };
  // segmental arched window between springing piers (photo: north / south gables): lights under an elliptical arch, stone arch band
  const arch = (f, a0, a1, lights, sill, spring, rise, cap = spring + rise + 0.6) => {
    const cx = (a0 + a1) / 2, hw = (a1 - a0) / 2, yA = (s) => spring + rise * Math.sqrt(Math.max(0, 1 - ((s - cx) / hw) ** 2)), top = spring + rise;
    const N = 12, ss = Array.from({ length: N + 1 }, (_, i) => a0 + ((a1 - a0) * i) / N), P = f.P, d = 0.3;
    // brick spandrels above the arch up to the top band, reveals under the arch
    for (let i = 0; i < N; i++) {
      const s = ss[i], t = ss[i + 1], ys = yA(s), yt = yA(t);
      B.brick.q(P(s, ys, 0), P(t, yt, 0), P(t, cap, 0), P(s, cap, 0), 1, 1, [[s * SB[0], ys * SB[1]], [t * SB[0], yt * SB[1]], [t * SB[0], cap * SB[1]], [s * SB[0], cap * SB[1]]]);
      B.stone.q(P(t, yt, 0), P(s, ys, 0), P(s, ys, -d), P(t, yt, -d), 1, 1);
      // stone arch band: a ring 0.45 wide following the intrados, proud 0.08
      const n0 = [s - cx, (ys - spring) * (hw / rise) ** 2], n1 = [t - cx, (yt - spring) * (hw / rise) ** 2];
      const nn = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }, m0 = nn(n0), m1 = nn(n1), w = 0.45;
      const A = [s, ys], Bq = [t, yt], C = [t + m1[0] * w, yt + m1[1] * w], D = [s + m0[0] * w, ys + m0[1] * w];
      B.stone.q(P(A[0], A[1], 0.08), P(Bq[0], Bq[1], 0.08), P(C[0], C[1], 0.08), P(D[0], D[1], 0.08), 1, 1);
      B.stone.q(P(D[0], D[1], 0.08), P(C[0], C[1], 0.08), P(C[0], C[1], 0), P(D[0], D[1], 0), 1, 1);
    }
    K.blk(B.stone, f, cx - 0.35, top - 0.1, cx + 0.35, Math.min(top + 0.75, cap + 0.15), 0, 0.12); // keystone
    // lights and the brick piers between them (pier tops follow the arch)
    let prev = a0;
    for (const [l0, l1] of [...lights, [a1, a1]]) {
      if (l0 - prev > 0.02) { // pier
        const m = Math.max(4, Math.round((l0 - prev) / 0.3)), st = Array.from({ length: m + 1 }, (_, i) => prev + ((l0 - prev) * i) / m);
        for (let i = 0; i < m; i++) { const s = st[i], t = st[i + 1]; B.brick.q(P(s, sill, 0), P(t, sill, 0), P(t, yA(t), 0), P(s, yA(s), 0), 1, 1, [[s * SB[0], sill * SB[1]], [t * SB[0], sill * SB[1]], [t * SB[0], yA(t) * SB[1]], [s * SB[0], yA(s) * SB[1]]]); }
        if (prev > a0 + 0.01) B.stone.q(P(prev, sill, -d), P(prev, sill, 0), P(prev, yA(prev), 0), P(prev, yA(prev), -d), 1, 1);
        if (l0 < a1 - 0.01) B.stone.q(P(l0, sill, 0), P(l0, sill, -d), P(l0, yA(l0), -d), P(l0, yA(l0), 0), 1, 1);
        for (const [b0, b1] of [[2.1, 2.22], [spring - 0.1, spring + 0.08]]) K.blk(B.stone, f, prev, b0, l0, b1, 0, 0.05);
      }
      if (l1 > l0) { // light: glass under the arch, bronze frame, transoms
        const ys = (s) => yA(s), m = 4, st = Array.from({ length: m + 1 }, (_, i) => l0 + ((l1 - l0) * i) / m), c = K.gcol([0.16, 0.19, 0.21]);
        for (let i = 0; i < m; i++) { const s = st[i], t = st[i + 1]; B.glass.q(P(s, sill, -d + 0.02), P(t, sill, -d + 0.02), P(t, ys(t), -d + 0.02), P(s, ys(s), -d + 0.02), 1, 1, undefined, c); }
        for (const y of [2.15, spring]) K.blk(B.bronze, f, l0, y - 0.04, l1, y + 0.04, -d, -d + 0.06);
        K.blk(B.bronze, f, (l0 + l1) / 2 - 0.035, sill, (l0 + l1) / 2 + 0.035, ys((l0 + l1) / 2), -d, -d + 0.06);
      }
      prev = l1;
    }
    K.blk(B.stone, f, a0 - 0.08, sill - 0.14, a1 + 0.08, sill, 0, 0.09); // sill
    B.stone.q(P(a0, sill, 0), P(a1, sill, 0), P(a1, sill, -d), P(a0, sill, -d), 1, 1);
    return { hole: [a0, sill, a1, cap] };
  };

  // ================= the building =================
  // main hall walls (north / south / short west and east returns), windows at the GIS pier gaps
  { const f = faceAt([HX0, HZ0], [NB[0], HZ0], [0, -1]); brickFace(f, EAVE, { wins: spans(f, [[-592.84, -590.2], [-589.19, -586.55]]) }); }
  { const f = faceAt([NB[2], HZ0], [HX1, HZ0], [0, -1]); brickFace(f, EAVE, { wins: spans(f, [[-563.65, -561.02], [-560.0, -557.37]]) }); }
  { const f = faceAt([HX0, HZ1], [SBY[0], HZ1], [0, 1]); brickFace(f, EAVE, { wins: spans(f, [[-592.91, -590.27], [-589.26, -586.63]]) }); }
  { const f = faceAt([SBY[2], HZ1], [HX1, HZ1], [0, 1]); brickFace(f, EAVE, { wins: spans(f, [[-563.72, -561.09], [-560.08, -557.44]]) }); }
  { const f = faceAt([HX0, HZ0], [HX0, -155.7], [-1, 0]); brickFace(f, EAVE); }
  { const f = faceAt([HX0, -120.9], [HX0, HZ1], [-1, 0]); brickFace(f, EAVE); }
  { const f = faceAt([HX1, HZ0], [HX1, -155.5], [1, 0]); brickFace(f, EAVE); }

  // north and south gable bays: arched window, tall side windows, parapet gable
  for (const [r, sd] of [[NB, -1], [SBY, 1]]) {
    const [x0, z0, x1, z1] = r, zf = sd < 0 ? z0 : z1;
    const f = faceAt([x0, zf], [x1, zf], [0, sd]);
    const xs = (x) => f.at(x, zf);
    const lights = [[-581.08, -579.25], [-578.24, -575.6], [-574.59, -571.96], [-570.94, -569.12]].map(([p, q]) => [Math.min(xs(p), xs(q)), Math.max(xs(p), xs(q))]).sort((a, b) => a[0] - b[0]);
    const a0 = Math.min(xs(-581.08), xs(-569.12)), a1 = Math.max(xs(-581.08), xs(-569.12));
    const side = spans(f, [[-585.53, -582.9], [-567.29, -564.66]], 0.75, 3.6);
    // the arch stays below the frieze so the cornice runs unbroken (spandrels close up to the frieze)
    const { hole } = arch(f, a0, a1, lights, 0.75, 3.5, 1.25, EAVE - 0.45);
    brickFace(f, EAVE, { wins: side, holes: [hole], bands: BANDS });
    gable(f, EAVE + 0.4, 11.9, { sh: 1.0, bands: [0.18, 0.36], slot: true });
    for (const [a, b] of [[0, 1.0], [f.L - 1.0, f.L]]) K.blk(B.stone, f, a, 0, b, EAVE, 0, 0.12); // corner quoin piers, proud (GIS bumps)
    for (const xe of [x0, x1]) { // bay returns
      const g = faceAt([xe, z0], [xe, z1], [xe === x0 ? -1 : 1, 0]); brickFace(g, EAVE);
    }
  }

  // west front: pavilions, door sections, bow, gable
  for (const [zA, zB, sd] of [[-155.7, -150.1, -1], [-124.9, -120.9, 1]]) { // low pavilions (photo: blind brick, bands, cornice)
    const zo = sd < 0 ? zA : zB;
    brickFace(faceAt([-598.9, zA], [-598.9, zB], [-1, 0]), 5.0, { bands: [[2.1, 2.22, 0.04], [3.3, 3.5, 0.06]] });
    const g = faceAt([-598.9, zo], [HX0, zo], [0, sd]); brickFace(g, 5.0, { wins: [[g.L / 2 - 1.0, g.L / 2 + 1.0, 0.75, 3.2]], bands: [[2.1, 2.22, 0.04], [3.3, 3.5, 0.06]] });
    K.flatRoof(rectRing(-598.9, zA, HX0, zB), 4.6, { ph: 0.4, t: 0.3 });
  }
  for (const [zA, zB, sd] of [[-150.1, -146.36, -1], [-128.66, -124.9, 1]]) { // door sections
    const zo = sd < 0 ? zA : zB, f = faceAt([-602.7, zA], [-602.7, zB], [-1, 0]);
    brickFace(f, 6.1, { doors: [[f.L / 2 - 1.25, f.L / 2 + 1.25, 3.25, true]], bands: [[3.55, 3.8, 0.07], [4.6, 4.72, 0.04]], frieze: 0.55 });
    const g = faceAt([-602.7, zo], [-598.9, zo], [0, sd]); brickFace(g, 6.1, { bands: [[3.55, 3.8, 0.07], [4.6, 4.72, 0.04]], frieze: 0.55 });
    K.flatRoof(rectRing(-602.7, zA, HX0, zB), 5.7, { ph: 0.4, t: 0.3 });
    // quoin bump at the outer corner (GIS): a brick pier with a stone cap
    const zq = sd < 0 ? -150.83 : -124.18; K.box(B.brick, -603.4, 0, Math.min(zq, sd < 0 ? -149.81 : -125.2), -602.4, 6.4, Math.max(zq, sd < 0 ? -149.81 : -125.2), 0.5); K.box(B.stone, -603.5, 6.4, Math.min(zq, sd < 0 ? -149.81 : -125.2) - 0.1, -602.3, 6.65, Math.max(zq, sd < 0 ? -149.81 : -125.2) + 0.1);
  }
  // bow: brick shoulder piers at the ends, limestone piers and 5 tall windows, plain frieze, cornice
  {
    const run = [['brick', 0.95], ['pier', 0.7]]; for (let i = 0; i < 5; i++) { run.push(['win', 2.27]); run.push(['pier', i < 4 ? 0.75 : 0.7]); } run.push(['brick', 0.95]);
    const total = run.reduce((a, r) => a + r[1], 0), z0 = -146.36, z1 = -128.66, k = (z1 - z0) / total;
    let z = z0; const arcPts = [];
    for (const [kind, w] of run) {
      const za = z, zb = z + w * k; z = zb;
      const a = [bowX(za), za], b = [bowX(zb), zb], f = faceAt(a, b, [-1, 0]); arcPts.push(a);
      if (kind === 'brick') { // gable shoulder pier, rising past the bow
        K.wall(B.stone, f, 0, 0, f.L, BASE, [], 0.5, 0.5); K.wall(B.brick, f, 0, BASE, f.L, 6.95, [], SB[0], SB[1]);
        K.blk(B.stone, f, -0.05, 6.95, f.L + 0.05, 7.25, -1.0, 0.14); K.blk(B.stone, f, 0, 5.45, f.L, 5.85, 0, 0.16);
        K.quad(F.farBrick, f, 0, 0, f.L, 7.25);
        const ret = faceAt([b[0], b[1]], [GX, b[1]], [0, za < -137 ? 1 : -1]); // pier's return to the gable plane (above the bow)
        if (ret.L > 0.05) K.wall(B.brick, ret, 0, 5.85, ret.L, 6.95, [], SB[0], SB[1]);
        const ret2 = faceAt([a[0], a[1]], [GX + 1.3, a[1]], [0, za < -137 ? -1 : 1]); K.wall(B.brick, ret2, 0, 5.85, ret2.L, 6.95, [], SB[0], SB[1]);
      } else if (kind === 'pier') {
        K.wall(B.stone, f, 0, 0, f.L, 5.85, [], 0.5, 0.5); K.blk(B.stone, f, 0, 0.6, f.L, 3.7, 0, 0.1);
        K.quad(F.farBow, f, 0, 0, f.L, 5.85, 0, 0.1, 1 / 5.85);
      } else {
        const h = [0.06, 0.6, f.L - 0.06, 3.65];
        K.wall(B.stone, f, 0, 0, f.L, 5.85, [h], 0.5, 0.5);
        K.win(f, h[0], h[1], h[2], h[3], { ...winO, rows: [3.0], dep: 0.32 });
        K.quad(F.farBow, f, 0, 0, f.L, 5.85, 0, 1 / f.L, 1 / 5.85);
      }
      if (kind !== 'brick') { K.blk(B.stone, f, -0.02, 5.45, f.L + 0.02, 5.85, 0, 0.2); K.blk(B.stone, f, -0.02, 3.7, f.L + 0.02, 3.86, 0, 0.12); }
    }
    arcPts.push([bowX(z1), z1]);
    // short returns at the ends back to the door sections (GIS)
    for (const [zr, sd] of [[z0, -1], [z1, 1]]) { const f = faceAt([bowX(zr), zr], [-602.7, zr], [0, sd]); K.wall(B.brick, f, 0, BASE, f.L, 6.95, [], SB[0], SB[1]); K.wall(B.stone, f, 0, 0, f.L, BASE, [], 0.5, 0.5); }
    const bowRoof = [...arcPts, [-602.7, z1], [-602.7, z0]];
    K.fillPoly(B.membrane, bowRoof, 5.8, 0.5); K.fillPoly(F.membrane, bowRoof, 5.85, 0.5);
  }
  // the west parapet gable over the bow
  {
    const f = faceAt([GX, -146.36], [GX, -128.66], [-1, 0]);
    K.wall(B.brick, f, 0.95, 5.8, f.L - 0.95, 7.0, [], SB[0], SB[1]); K.quad(F.farBrick, f, 0, 5.8, f.L, 7.0);
    gable(f, 7.0, 12.75, { sh: 0.95, ornament: true });
  }

  // east kitchen block: west part at the hall's cornice height with the south door recess, east part taller with blind panels
  const GIS = data.gis['282'];
  const E1 = simplify(clipX(GIS, HX1, -539.5), 0.25), E2 = simplify(clipX(GIS, -539.5, -500), 0.25);
  const E1T = 5.9, E2T = 7.0;
  for (const f of K.ringFaces(E1, 0.3)) {
    if (Math.abs(f.n[0]) > 0.9 && Math.abs(f.a[0] - HX1) < 0.3 && Math.abs(f.b[0] - HX1) < 0.3) continue; // against the hall
    if (Math.abs(f.n[0]) > 0.9 && Math.abs(f.a[0] + 539.5) < 0.05) continue; // against the east part
    const southDoor = f.n[1] > 0.9 && f.a[1] < -120; // the recess at z -121.7
    const wins = f.L > 5 && Math.abs(f.n[1]) > 0.9 ? Array.from({ length: Math.floor((f.L - 1) / 3.64) }, (_, i) => { const c = (f.L - Math.floor((f.L - 1) / 3.64) * 3.64) / 2 + 1.82 + i * 3.64; return [c - 1.3, c + 1.3, 0.75, 3.6]; }) : [];
    brickFace(f, E1T, { wins: southDoor ? [] : wins, doors: southDoor ? [[0.35, f.L - 0.35, 3.0]] : [], frieze: 0.5 });
  }
  K.flatRoof(E1, E1T - 0.45, { ph: 0.45, t: 0.3 });
  for (const f of K.ringFaces(E2, 0.3)) {
    const west = Math.abs(f.n[0]) > 0.9 && f.n[0] < 0 && Math.abs(f.a[0] + 539.5) < 0.05;
    if (west) { // above the west part, and full height where the east part steps south of it
      const zs = [f.a[1], f.b[1]].sort((a, b) => a - b);
      K.wall(B.brick, f, 0, E1T - 0.3, f.L, E2T - 0.5, [], SB[0], SB[1]); K.wall(B.stone, f, 0, E2T - 0.5, f.L, E2T, [], 0.5, 0.5); K.quad(F.farBrick, f, 0, E1T, f.L, E2T);
      if (zs[1] > -117.6) { const g = faceAt([-539.5, -117.88], [-539.5, zs[1]], [-1, 0]); brickFace(g, E2T, { frieze: 0.5, far: F.farBrick }); }
      continue;
    }
    const L = f.L, panels = [], dock = f.n[0] > 0.9 && L > 15;
    if (!dock && L > 4) { const n = Math.max(1, Math.floor((L - 1.2) / 3.4)), st = (L - n * 3.4) / 2; for (let i = 0; i < n; i++) panels.push([st + i * 3.4 + 0.9, st + i * 3.4 + 2.5, 1.1, 4.1]); }
    const ohd = dock ? [[L * 0.3 - 1.6, L * 0.3 + 1.6, 3.4], [L * 0.62 - 1.6, L * 0.62 + 1.6, 3.4]] : [];
    brickFace(f, E2T, { panels, frieze: 0.5, bands: [[4.55, 4.75, 0.06]], far: F.farBrick, wins: ohd.map(([a, b, y]) => [a, b, 0.9, y, { cols: 1, rows: [], frame: B.ohd, dep: 0.12, tint: [0.62, 0.6, 0.56], blinds: 0, sill: null }]) });
    if (dock) { // dock apron and bumpers
      const a = f.P(L * 0.15, 0, 0), b = f.P(L * 0.8, 0, 4.5); K.fillPoly(B.conc, rectRing(Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])), 0.05, 0.3);
      for (const s of [L * 0.3, L * 0.62]) for (const d of [-1.75, 1.75]) K.blk(B.dark, f, s + d - 0.15, 0.6, s + d + 0.15, 1.2, 0, 0.18);
    }
  }
  K.flatRoof(E2, E2T - 0.5, { ph: 0.5, t: 0.3 });
  for (const [x, z, w, d, h] of [[-551, -148, 3, 2.2, 1.4], [-545, -140, 4, 2.6, 1.6], [-534, -150, 2.4, 2.4, 1.2], [-532, -130, 3.2, 2.2, 1.5], [-548, -126, 2, 2, 1.1]]) {
    const yb = x < -539.5 ? E1T - 0.45 : E2T - 0.5; K.box(B.steel, x, yb, z, x + w, yb + h, z + d); K.box(F.farStone, x, yb, z, x + w, yb + h, z + d);
  }

  // roofs: hip ring around the flat mechanical well; gabled arms north, south and west (aerial)
  {
    const hull = rectRing(HX0 + 0.25, HZ0 + 0.25, HX1 - 0.05, HZ1 - 0.25), inner = K.offsetRing(hull, 7.0), ov = 0.25, outer = K.offsetRing(hull, -ov);
    const yo = EAVE - ov * ((RTOP - EAVE) / 7);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, a = outer[i], b = outer[j], c = inner[j], d = inner[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), sl = Math.hypot(7 + ov, RTOP - yo);
      for (const bf of [B.roof, F.roof]) bf.q([a[0], yo, a[1]], [d[0], RTOP, d[1]], [c[0], RTOP, c[1]], [b[0], yo, b[1]], 1, 1, [[0, 0], [3.5, sl * 0.5], [L * 0.5 - 3.5, sl * 0.5], [L * 0.5, 0]]); // wound to face up (the roof is single-sided)
    }
    K.fillPoly(B.membrane, inner, RTOP - 0.02, 0.5); K.fillPoly(F.membrane, inner, RTOP - 0.02, 0.5);
    // well: low parapet, mechanical units, exhaust stacks (aerial)
    for (const [x, z, w, d, h] of [[-582, -147, 4, 2.4, 1.5], [-576, -147, 3, 2.4, 1.5], [-570, -147, 3, 2.4, 1.5], [-584, -140, 2.2, 2.2, 1.2], [-578, -137, 2.2, 2.2, 1.2], [-572, -137, 2.2, 2.2, 1.2], [-566, -134, 2.2, 2.2, 1.2]]) K.box(B.steel, x, RTOP, z, x + w, RTOP + h, z + d);
    for (const [x, z] of [[-585, -131], [-566, -146], [-575, -131]]) K.cyl(B.steel, x, z, 0.35, RTOP, RTOP + 1.6, 8);
    const zc = (HZ0 + HZ1) / 2, xc = (NB[0] + NB[2]) / 2, noWall = () => {};
    K.bar([[xc, inner[0][1] + 0.5], [xc, NB[1] + 0.25]], NB[2] - NB[0], EAVE, RTOP, { roof: 'roof', ends: ['none', 'none'], wallFn: noWall, ov: 0.25, rsu: 0.5, rsv: 0.5 });
    K.bar([[xc, inner[2][1] - 0.5], [xc, SBY[3] - 0.25]], SBY[2] - SBY[0], EAVE, RTOP, { roof: 'roof', ends: ['none', 'none'], wallFn: noWall, ov: 0.25, rsu: 0.5, rsv: 0.5 });
    K.bar([[GX + 0.25, zc], [-583.5, zc]], 18.4, WEAVE, WRIDGE, { roof: 'roof', ends: ['none', 'hip'], wallFn: noWall, ov: 0.25, rsu: 0.5, rsv: 0.5 });
  }

  // ================= site =================
  const P0 = [-615.6, -137.5], PR = 8.6; // plaza: brick-paver circle, tan border (m: aerial)
  const circ = (c, r, n = 40) => Array.from({ length: n }, (_, i) => [c[0] + Math.cos((i / n) * 6.2832) * r, c[1] + Math.sin((i / n) * 6.2832) * r]);
  K.fillPoly(B.pavT, circ(P0, PR + 0.55), 0.05, 0.45);
  K.fillPoly(B.pavR, circ(P0, PR), 0.058, 0.55);
  // apron to the doors (tan), and the planting strip along the bow
  K.fillPoly(B.pavT, [[-609, -152.5], [-603.0, -152.5], [-603.0, -146.0], [-606.4, -146.0], [-607.4, -144.5], [-609.8, -146.5]], 0.05, 0.45);
  K.fillPoly(B.pavT, [[-609.8, -128.5], [-607.4, -130.5], [-606.4, -129.0], [-603.0, -129.0], [-603.0, -122.5], [-609, -122.5]], 0.05, 0.45);
  { const bed = []; for (let z = -145.6; z <= -129.4; z += 0.8) bed.push([bowX(z) - 1.5, z]); for (let z = -129.4; z >= -145.6; z -= 0.8) bed.push([bowX(z) - 0.05, z]); K.fillPoly(B.bed, bed, 0.06, 0.3);
    for (let z = -145; z <= -130; z += 1.1) K.shrubs([[bowX(z) - 0.75, z]], 0.38, 0.5); }
  // tan paver walks: west pair to the Russell Street crosswalks, curving walks north toward Wiley Hall and south (aerial)
  K.ribbon(B.pavT, [[-621.5, -143.5], [-628, -149], [-634, -151.5]], 5.0, 0.052, 0.45);
  K.ribbon(B.pavT, [[-621.5, -131.5], [-628, -126], [-634, -123.5]], 5.0, 0.052, 0.45);
  K.ribbon(B.pavT, [[-612, -145.5], [-614.5, -152], [-616, -158], [-616, -166.5]], 3.2, 0.052, 0.45);
  K.ribbon(B.pavT, [[-612, -129.5], [-614.5, -123], [-616, -117], [-616, -109.5]], 3.2, 0.052, 0.45);
  K.ribbon(B.conc, [[-616, -164], [-596, -164.5], [-560, -164.5], [-528, -163.5], [-503, -163.5]], 2.6, 0.05, 0.3); // north walk
  K.ribbon(B.conc, [[-616, -111.5], [-590, -111.5], [-556, -111.5], [-503, -111.5]], 2.6, 0.05, 0.3); // south walk
  K.ribbon(B.conc, [[-575.1, -115.3], [-575.1, -111.5]], 3.0, 0.051, 0.3); K.ribbon(B.conc, [[-575.1, -161.8], [-575.1, -164.5]], 3.0, 0.051, 0.3);
  K.ribbon(B.conc, [[-547.9, -121.7], [-547.9, -111.5]], 3.0, 0.051, 0.3); // south door walk
  K.ribbon(B.conc, [[-596.6, -119.3], [-596.6, -111.5]], 2.0, 0.051, 0.3); K.ribbon(B.conc, [[-596.6, -157.9], [-596.6, -164.5]], 2.0, 0.051, 0.3);
  // the planting bed between the west walks (photo foreground), perennial beds along the walks
  const bedW = [[-622.4, -140.6], [-626.5, -143.9], [-633.5, -147.4], [-633.5, -127.6], [-626.5, -131.1], [-622.4, -134.4]];
  K.fillPoly(B.bed, bedW, 0.055, 0.3);
  const plant = (x, z) => { // low perennial mound; a third are sedum with pink heads (photo foreground)
    const r = 0.22 + R() * 0.2, h = 0.22 + R() * 0.25, y = yAt(x, z), top = Array.from({ length: 6 }, (_, i) => [x + Math.cos((i / 6) * 6.283) * r * 0.55, z + Math.sin((i / 6) * 6.283) * r * 0.55]);
    K.cyl(B.perennial, x, z, r, y, y + h, 6, r * 0.55); K.fillPoly(B.perennial, top, y + h, 1);
    if (R() < 0.35) { K.cyl(B.bloom, x, z, r * 0.6, y + h, y + h + 0.07, 6, r * 0.45); K.fillPoly(B.bloom, top.map(([a, b]) => [x + (a - x) * 0.8, z + (b - z) * 0.8]), y + h + 0.07, 1); }
  };
  for (let i = 0; i < 110; i++) { const x = -633 + R() * 10.5, z = -147 + R() * 19; if (inPoly(x, z, bedW)) plant(x, z); }
  K.shrubs([[-631, -139], [-631, -136], [-628.5, -141.5], [-628.5, -133.5], [-625.5, -137.5]], 0.6, 0.8);
  for (const [bx0, bz0, bx1, bz1] of [[-611, -160, -600.5, -153.5], [-611, -121.5, -600.5, -115], [-562.5, -117.6, -556.5, -113.2], [-586.4, -117.6, -577.4, -113.2], [-572.8, -117.6, -563.9, -113.2], [-546.2, -117.5, -540, -113.2], [-586.3, -163.0, -577.4, -162.2]]) {
    K.fillPoly(B.bed, rectRing(bx0, bz0, bx1, bz1), 0.055, 0.3);
    for (let x = bx0 + 0.6; x < bx1 - 0.4; x += 1.2) plant(x, bz0 + 0.4 + R() * Math.max(0.1, bz1 - bz0 - 0.8));
  }
  // tall dark shoebox pole lights (photo), trash cans and a call box
  const poleLight = (x, z, a, h = 7.2) => { const y = yAt(x, z); K.box(B.pole, x - 0.08, y, z - 0.08, x + 0.08, y + h, z + 0.08); const c = Math.cos(a), s = Math.sin(a); K.obox(B.pole, x + c * 0.5, z + s * 0.5, a, 0.6, 0.06, y + h - 0.1, y + h - 0.02); K.obox(B.pole, x + c * 1.0, z + s * 1.0, a, 0.42, 0.2, y + h - 0.2, y + h + 0.04); K.obox(B.lampglass, x + c * 1.0, z + s * 1.0, a, 0.38, 0.17, y + h - 0.22, y + h - 0.2); };
  for (const [x, z, a] of [[-624.2, -146.6, 0.6], [-624.2, -128.4, -0.6], [-609.6, -150.5, 0], [-609.6, -124.5, 0], [-617.5, -160, 0], [-617.5, -115, 0], [-590, -166, Math.PI / 2], [-560, -166, Math.PI / 2], [-590, -110, -Math.PI / 2], [-540, -110, -Math.PI / 2]]) poleLight(x, z, a);
  const trash = (x, z) => { K.box(B.black, x - 0.32, 0, z - 0.32, x + 0.32, 1.0, z + 0.32); K.box(B.black, x - 0.36, 1.0, z - 0.36, x + 0.36, 1.12, z + 0.36); };
  for (const [x, z] of [[-606.3, -151.8], [-606.3, -123.2], [-549.9, -117.0], [-577.9, -112.6]]) trash(x, z);
  { const x = -618.5, z = -162.4; K.box(B.yel, x - 0.17, 0, z - 0.17, x + 0.17, 2.5, z + 0.17); K.box(B.lampglass, x - 0.12, 2.5, z - 0.12, x + 0.12, 2.75, z + 0.12); }
  for (const [x, z, a] of [[-608.2, -141.6, Math.PI / 2], [-608.2, -133.4, Math.PI / 2]]) K.bench(x, z, a, 1.8);
  bikeRow(B, -541, -110.0, -529, -110.0, yAt, R, 0.6, [B.black, B.bikeR, B.bikeB, B.metal, B.bikeG]);
  // east service lot (aerial: cars nose-in along both sides)
  const LOT = rectRing(-523.6, -159.5, -503.5, -129.0);
  K.fillPoly(B.asph, LOT, 0.04, 0.3);
  for (let z = -158.5; z < -130; z += 2.7) { K.ribbon(B.paint, [[-523.4, z], [-518.2, z]], 0.1, 0.052, 1); K.ribbon(B.paint, [[-508.8, z], [-503.7, z]], 0.1, 0.052, 1); }
  K.fillPoly(B.asph, rectRing(-528.2, -129.0, -503.5, -124.0), 0.04, 0.3); // drive out to the south
    { const cols = [B.carR, B.carW, B.carK, B.carS, B.bikeB, B.carW, B.carS];
    for (const [x, z, a] of [[-521.0, -157.1, 0], [-521.0, -151.7, 0], [-521.0, -146.3, Math.PI], [-521.0, -138.2, 0], [-506.1, -154.4, Math.PI], [-506.1, -149.0, Math.PI], [-506.1, -140.9, 0], [-506.1, -132.8, Math.PI]]) car(B, x, yAt(x, z), z, a, cols[(R() * cols.length) | 0], B.carGlass); }

  // ---------- trees: the campus trees the loader hides around the court, plus the photo's big lawn trees ----------
  const solidsRings = [rectRing(HX0, HZ0, HX1, HZ1), rectRing(...NB), rectRing(...SBY), rectRing(-602.7, -155.7, HX0, -120.9), rectRing(-606, -146.4, -602.7, -128.6), E1, E2];
  const inBld = (x, z, m = 1.5) => solidsRings.some((r) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [a, b] of r) { x0 = Math.min(x0, a); z0 = Math.min(z0, b); x1 = Math.max(x1, a); z1 = Math.max(z1, b); } return x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m; });
  const trees = data.trees.filter(([x, z]) => x > PAD[0][0] && x < PAD[1][0] && z > PAD[0][1] && z < PAD[2][1] && !inBld(x, z) && Math.hypot(x - P0[0], z - P0[1]) > PR + 2 && !inPoly(x, z, LOT) && !inPoly(x, z, bedW));
  for (const [x, z, sp, s] of [[-627, -158, 'oak', 1.1], [-629, -116, 'maple', 1.0], [-612.5, -162, 'locust', 0.7], [-612.5, -113, 'locust', 0.7], [-603, -163.5, 'maple', 0.75], [-540, -108.5, 'locust', 0.7]]) if (!inBld(x, z)) trees.push([x, z, sp, s]);

  // ---------- assemble (the kit's far pump at 250 m; trees on the terrain; terrain-aware solids) ----------
  const res = K.finish({ solids: [], centre: [-565, -138.5], trees: [], stats: {} });
  const group = res.group; group.position.y = baseY;
  if (trees.length) {
    const tg = buildWalkTrees({ trees: trees.map(([x, z, sp, scale]) => ({ x, z, y: yAt(x, z), ...(sp ? { sp } : {}), ...(scale ? { scale } : {}) })) });
    tg.name = 'props'; group.add(tg);
    const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
    pump.onBeforeRender = (r, sc, camera) => tg.update(camera); group.add(pump);
  }
  const S = (poly, top, surface = 'brick') => ({ poly, baseY: baseY - 1.5, topY: baseY + top, surface });
  const S2 = (poly, y0, top, surface = 'brick') => ({ poly, baseY: baseY + y0, topY: baseY + top, surface }); // above the interior (its own walls below)
  const solids = [S2(rectRing(HX0, HZ0, HX1, HZ1), 5.3, RTOP), S(rectRing(...NB), 11.9), S(rectRing(...SBY), 11.9), S(rectRing(-598.9, -155.7, HX0, -150.1), 5.0), S(rectRing(-598.9, -124.9, HX0, -120.9), 5.0),
    S2(rectRing(-602.7, -150.1, HX0, -124.9), 4.4, WRIDGE), S2([[bowX(-146.36), -146.36], [-605.84, -137.5], [bowX(-128.66), -128.66], [-602.7, -128.66], [-602.7, -146.36]], 4.4, 5.85, 'concrete'), S(E1, E1T), S(E2, E2T),
    ...leafSolids, ...WI.solids];
  boxes.push(...WI.boxes);
  return { id: ID, group, solids, boxes, terrainAware: true, view: VIEW, clear: [circ(P0, PR + 0.6, 16), bedW, LOT], navOpen: WI.navOpen, interiorBoxes: WI.interiorBoxes, lights: WI.lights, interior: WI.interior, update() { WI.update(); }, stats: { ...res.stats, trees: trees.length, baseY: +baseY.toFixed(2) } };
}
