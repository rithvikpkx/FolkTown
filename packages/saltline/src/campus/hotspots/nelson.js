// Philip E. Nelson Hall of Food Science (NLSN), 1998: three storeys of banded red brick with limestone bands on the south side of the
// Agricultural Mall, a red standing-seam penthouse, and a gabled entrance pavilion with two round brick columns in front of a glazed recess.
// Sources: reference/alt/nelson/ (nelson-north-entry, nelson-letters, nelson-sign), OSM way/117396587 footprint, LiDAR heights
// (main roof 14.8, parapet 15.6; south two-storey wing 10.2; one-storey strips 6.2; penthouse eave 17.0, top 19.2; pavilion gable 18.9).
//  - north face (nelson-north-entry): limestone base, ground windows 0.9-3.3 (2x2 lights), wide stone band 3.9-4.4, second floor 5.5-7.6
//    (3x2 lights) on a thin sill band, stone band 8.7-9.1, third-floor ribbon 9.9-12.0 where wide windows alternate with limestone panels,
//    stone band 12.6-12.9, limestone coping. The brick has a darker course every 0.67 m. West of the pavilion three 5.1 m bays and a narrow
//    window column; east of it eight narrow windows per floor. Aluminium letters on the brick west of the entrance (nelson-letters).
//  - entrance pavilion: projects 1.2 m, brick gable parapet with limestone coping to 18.9; a 2.4 m deep recess through two floors with two
//    round brick columns, clear storefront onto a shallow lit lobby.
//  - west, east and south faces: no photos; same bands with the big-bay rhythm.
//  - site (z > 598 only; the Mall strip is ag-mall.js): red brick pavers from the Mall walk to the doors and a café patio west of it with
//    black mesh tables, shrub beds along the façade.
import { kit, farTex, upN } from './lib/g5-farwest-kit.js';
import { std } from './lib/common.js';
import { hipRoof, cafeSet, leafMat, leafyShrubs, ferns } from './lib/alt-dorms-w-fh.js';
import { offLine } from './lib/g5-farwest-kit.js';
import { pathPoly, bandBrickTex, NB_SU as SU, NB_SV as SV, herringTex, seamTex, louvreTex, lettersMat, foliageMat, bushes, domeShrubs } from './lib/alt-dorms-w-ag-south.js';

const NOTREES = typeof location !== 'undefined' && /[?&]notrees=1/.test(location.search);

// local frame: u along the north face (east), v into the building (south)
const O = [-147.03, 603.91], AN = 0.0272, E = [Math.cos(AN), Math.sin(AN)], N = [-Math.sin(AN), Math.cos(AN)];
const W = (u, v) => [O[0] + u * E[0] + v * N[0], O[1] + u * E[1] + v * N[1]];
const DIR = { N: [-N[0], -N[1]], S: N, W: [-E[0], -E[1]], E };
const OSM = [[-147.03, 603.91], [-147.27, 612.84], [-148.22, 612.8], [-148.35, 618.12], [-148.51, 624.13], [-147.6, 624.16], [-148.4, 653.48], [-148.79, 667.9], [-97.73, 669.29], [-97.49, 660.48], [-97.4, 657.03], [-94.72, 657.09], [-94.59, 651.93], [-93.87, 625.47], [-93.06, 625.49], [-92.91, 619.82], [-92.77, 614.43], [-93.73, 614.4], [-93.5, 605.43], [-113.83, 604.91], [-113.79, 603.61], [-120.35, 603.44], [-126.56, 603.27], [-126.59, 604.44]];
const L = (pts) => pts.map(([u, v]) => W(u, v));
const MAIN = L([[0, 0], [20.45, 0], [20.45, -1.2], [33.21, -1.2], [33.21, 0], [53.55, 0], [53.57, 9.04], [54.53, 9.04], [54.54, 20.1], [53.73, 20.11], [53.73, 48], [49.3, 48], [49.3, 53], [4, 53], [4, 46], [0, 46], [0, 20.26], [-0.93, 20.25], [-0.95, 8.92], [0, 8.93]]);
const SOUTH = L([[4, 53], [48.6, 53], [48.6, 64.01], [4, 64.01]]);
const WSTRIP = L([[0, 46], [4, 46], [4, 64.01], [0, 64.01]]);
const ESTRIP = L([[49.3, 48], [53.73, 48], [53.73, 51.74], [51.06, 51.75], [51.06, 64.02], [48.6, 64.02], [48.6, 53], [49.3, 53]]);
const PENT = L([[5.2, 7.0], [48.2, 7.0], [48.2, 20.5], [5.2, 20.5]]);
const Y = { l1: [0.9, 3.3], l2: [5.5, 7.6], l3: [9.9, 12.0] };
const RECESS = { u0: 22.9, u1: 31.0, d: 2.4, h: 8.7 };

export async function build() {
  const K = kit('nelson', {
    leaf: leafMat({ base: [62, 92, 44], seed: 21 }), red: leafMat({ base: [104, 40, 44], seed: 22 }),
    lime: leafMat({ base: [156, 178, 60], seed: 23 }), bush: foliageMat({ base: [160, 182, 66], seed: 24 }), bushR: foliageMat({ base: [104, 38, 46], seed: 25 }),
    wframe: std({ color: 0xf6f5f0, emissive: 0x2a2a28, roughness: 0.45 }), // white-painted sashes: a touch of self-light so they read as white on the shaded north face
    brick: std({ map: bandBrickTex(80, [140, 72, 58], [116, 58, 48], '#a0978e'), roughness: 0.9 }),
    stone: std({ color: 0xdcd5c4, roughness: 0.85 }),
    frame: std({ color: 0x2a2826, roughness: 0.5, metalness: 0.4 }), alu: std({ color: 0xb9bcbc, roughness: 0.35, metalness: 0.7 }),
    seam: std({ map: seamTex({ base: '#93564a' }), roughness: 0.5, metalness: 0.35 }), seamD: std({ color: 0x5e3a32, roughness: 0.5, metalness: 0.4 }),
    louvre: std({ map: louvreTex(), roughness: 0.6, metalness: 0.4 }), membrane: std({ color: 0xcfcfca, roughness: 0.95 }),
    clear: std({ color: 0xa8b4ba, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.4, depthWrite: false }),
    lobbyW: std({ color: 0xd8cbb4, emissive: 0x5e5038, emissiveIntensity: 0.5, roughness: 0.8 }), lobbyC: std({ color: 0xf0ece4, emissive: 0x5a5448, emissiveIntensity: 0.5, roughness: 0.8 }),
    lobbyF: std({ color: 0x8e8478, emissive: 0x241e18, roughness: 0.25, metalness: 0.1 }), lamp: std({ color: 0xfff2d8, emissive: 0xffe2b0, emissiveIntensity: 1.3 }),
    desk: std({ color: 0x5a3e2c, roughness: 0.5 }), art: std({ color: 0x8a6a3a, emissive: 0x2a2010, roughness: 0.6 }),
    letters: lettersMat('PHILIP E. NELSON HALL OF FOOD SCIENCE', { px: 80, sp: 12 }),
    pave: std({ map: herringTex(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    farW: std({ map: farTex({ wall: '#a0584a', win: '#262c31', frame: '#1e1d1c', bay: 2.55, storey: 4.3, ww: 1.9, wh: 2.2, sill: 1.0 }), roughness: 0.9 }),
    farP: std({ map: seamTex({ base: '#93564a' }), roughness: 0.5 }),
  }, { FAR: 250 }); domeShrubs(K, 'bush', 'lime');
  const { B, F } = K;

  const fc = (u0, v0, u1, v1, d) => K.face(W(u0, v0), W(u1, v1), DIR[d]);
  const sAt = (f, u, v) => f.at(...W(u, v));
  const winOpt = (cols, rows, o = {}) => ({ dep: 0.15, reveal: B.brick, frame: B.frame, fw: 0.07, fd: 0.04, cols, rows, tint: [0.19, 0.23, 0.26], blinds: 0.3, flatFrame: true, ...o });
  const band = (f, a, b, y0, y1, o = 0.05) => K.blk(B.stone, f, a - 0.03, y0, b + 0.03, y1, 0, o);

  // ---------------------------------------------------------------- façades
  // spec: u0,v0,u1,v1 (corners in local frame), dir, wall foot y0, top (parapet), storeys, rhythm ('big' | 'narrow' | 'none')
  const facade = (sp) => {
    const f = fc(sp.u0, sp.v0, sp.u1, sp.v1, sp.d), Lf = f.L, top = sp.top, y0 = sp.y0 ?? -0.5, st = sp.st;
    let cols = sp.cols?.map((c) => (c.u !== undefined ? { ...c, s: f.at(...W(c.u, sp.v0)) } : c));
    if (!cols) {
      if (sp.r === 'big') { const n = Math.max(1, Math.floor((Lf - 1.2) / 5.1)), m = (Lf - n * 5.1) / 2; cols = Array.from({ length: n }, (_, i) => ({ s: m + 2.55 + i * 5.1, t: 'big' })); }
      else if (sp.r === 'narrow') { const n = Math.max(1, Math.floor((Lf - 1.0) / 2.45)), m = (Lf - n * 2.45) / 2; cols = Array.from({ length: n }, (_, i) => ({ s: m + 1.225 + i * 2.45, t: 'nar' })); }
      else cols = [];
    }
    const lv = [[1, Y.l1], [2, Y.l2], [3, sp.l3 ?? Y.l3]].filter(([k, [a, b]]) => k <= st && a > y0 + 0.2);
    const holes = [], wins = [];
    for (const c of cols) for (const [k, [a, b]] of lv) {
      if (c.floors && !c.floors.includes(k)) continue;
      const w = c.t === 'big' ? (k === 3 ? 3.4 : 2.6) : c.w ?? 1.0;
      const nc = c.t === 'big' ? (k === 3 ? 3 : 2) : c.nc ?? 1; // nelson-north-entry: both lower floors are 2x2 white-mullioned lights
      holes.push([c.s - w / 2, a, c.s + w / 2, b]); wins.push([c.s - w / 2, a, c.s + w / 2, b, nc, k, c.t]);
    }
    if (sp.hole) holes.push(sp.hole);
    K.wall(B.brick, f, 0, y0, Lf, top, holes, SU, SV);
    K.quad(F.farW, f, 0, Math.max(0, y0), Lf, top, 0, 1 / 2.55, 1 / 4.3);
    for (const [a, y, b, y1, nc, k, t] of wins) K.win(f, a, y, b, y1, winOpt(nc, [(y + y1) / 2 + (k === 3 ? 0.15 : 0)], t === 'big' && k < 3 ? { frame: B.wframe, fw: 0.13, fd: 0.07, flatFrame: false, tint: [0.2, 0.25, 0.29], blinds: 0 } : {}));
    // the big lower windows sit in a dark outer frame with white sashes (2 rows x 2 lights)
    for (const [a, y, b, y1, nc, k, t] of wins) if (t === 'big' && k < 3) for (const [s0, s1, q0, q1] of [[a, a + 0.05, y, y1], [b - 0.05, b, y, y1], [a, b, y, y + 0.05], [a, b, y1 - 0.05, y1]]) K.blk(B.frame, f, s0, q0, s1, q1, -0.1, -0.02);
    // limestone: base, bands (broken by the recess), third-floor ribbon panels, coping
    const gap = sp.hole ? [sp.hole[0], sp.hole[2]] : null, runs = (yy) => (gap && yy < sp.hole[3] ? [[0, gap[0]], [gap[1], Lf]] : [[0, Lf]]);
    const bands = [[-0.5, 0.6, 0.06], [3.9, 4.4, 0.07], [5.32, 5.5, 0.05], [8.7, 9.1, 0.07], [12.6, 12.9, 0.06]];
    for (const [a, b, o] of bands) { if (a < y0 - 0.01 || b > top - 0.5) continue; if (a > 4 && st < 2) continue; for (const [s0, s1] of runs(a)) band(f, s0, s1, Math.max(a, y0), b, o); }
    if (st >= 3 && top > 12.5 && y0 < 9.9) {
      const xs = wins.filter((w) => w[5] === 3).map((w) => [w[0], w[2]]).sort((p, q) => p[0] - q[0]);
      const lo = sp.ribbon?.[0] ?? 0.9, hi = sp.ribbon?.[1] ?? Lf - 0.9; let s = lo;
      for (const [a, b] of xs) { if (a > s + 0.05) K.blk(B.stone, f, s, Y.l3[0], Math.min(a, hi), Y.l3[1], 0, 0.025); s = Math.max(s, b); }
      if (hi > s + 0.05) K.blk(B.stone, f, s, Y.l3[0], hi, Y.l3[1], 0, 0.025);
    }
    band(f, 0, Lf, top - 0.4, top, 0.09);
    return f;
  };
  const T3 = 15.6, T2 = 10.8, T1 = 6.8;
  // north face west of the pavilion (nelson-north-entry): three big bays and a narrow column next to the pavilion
  facade({ u0: 0, v0: 0, u1: 20.45, v1: 0, d: 'N', top: T3, st: 3, cols: [{ u: 3.3, t: 'big' }, { u: 8.4, t: 'big' }, { u: 13.5, t: 'big' }, { u: 17.7, t: 'nar', w: 0.9, floors: [2, 3] }] });
  facade({ u0: 33.21, v0: 0, u1: 53.55, v1: 0, d: 'N', top: T3, st: 3, r: 'narrow' });
  // west side
  facade({ u0: 0, v0: 0, u1: 0, v1: 8.93, d: 'W', top: T3, st: 3, r: 'big' });
  facade({ u0: -0.95, v0: 8.92, u1: -0.93, v1: 20.25, d: 'W', top: T3, st: 3, r: 'narrow' });
  facade({ u0: 0, v0: 20.26, u1: 0, v1: 46, d: 'W', top: T3, st: 3, r: 'big' });
  for (const [u0, v0, u1, v1, d] of [[0, 8.93, -0.95, 8.92, 'N'], [-0.93, 20.25, 0, 20.26, 'S'], [53.57, 9.04, 54.53, 9.04, 'N'], [54.54, 20.1, 53.73, 20.11, 'S']]) facade({ u0, v0, u1, v1, d, top: T3, st: 3, r: 'none' });
  facade({ u0: 0, v0: 46, u1: 4, v1: 46, d: 'N', y0: 6.2, top: T3, st: 3, r: 'none' });
  facade({ u0: 4, v0: 46, u1: 4, v1: 53, d: 'W', y0: 6.2, top: T3, st: 3, r: 'narrow' });
  // east side
  facade({ u0: 53.55, v0: 0, u1: 53.57, v1: 9.04, d: 'E', top: T3, st: 3, r: 'big' });
  facade({ u0: 54.53, v0: 9.04, u1: 54.54, v1: 20.1, d: 'E', top: T3, st: 3, r: 'narrow' });
  facade({ u0: 53.73, v0: 20.11, u1: 53.73, v1: 48, d: 'E', top: T3, st: 3, r: 'big' });
  facade({ u0: 49.3, v0: 48, u1: 53.73, v1: 48, d: 'S', y0: 6.2, top: T3, st: 3, r: 'none' });
  facade({ u0: 49.3, v0: 48, u1: 49.3, v1: 53, d: 'E', y0: 6.2, top: T3, st: 3, r: 'narrow' });
  // south: main block above the two-storey wing, the wing, the one-storey strips
  facade({ u0: 4, v0: 53, u1: 49.3, v1: 53, d: 'S', y0: 10.2, top: T3, st: 3, r: 'big', l3: [10.9, 12.4] });
  facade({ u0: 4, v0: 64.01, u1: 48.6, v1: 64.01, d: 'S', top: T2, st: 2, r: 'big' });
  facade({ u0: 4, v0: 53, u1: 4, v1: 64.01, d: 'W', y0: 6.2, top: T2, st: 2, r: 'narrow' });
  facade({ u0: 48.6, v0: 53, u1: 48.6, v1: 64.01, d: 'E', y0: 6.2, top: T2, st: 2, r: 'narrow' });
  facade({ u0: 0, v0: 46, u1: 0, v1: 64.01, d: 'W', top: T1, st: 1, r: 'big' });
  facade({ u0: 0, v0: 64.01, u1: 4, v1: 64.01, d: 'S', top: T1, st: 1, r: 'none' });
  facade({ u0: 0, v0: 46, u1: 4, v1: 46, d: 'N', top: T1, st: 1, r: 'none' });
  facade({ u0: 49.3, v0: 48, u1: 53.73, v1: 48, d: 'N', top: T1, st: 1, r: 'none' });
  facade({ u0: 53.73, v0: 48, u1: 53.73, v1: 51.74, d: 'E', top: T1, st: 1, r: 'narrow' });
  facade({ u0: 51.06, v0: 51.75, u1: 53.73, v1: 51.74, d: 'S', top: T1, st: 1, r: 'none' });
  facade({ u0: 51.06, v0: 51.75, u1: 51.06, v1: 64.02, d: 'E', top: T1, st: 1, r: 'narrow' });
  facade({ u0: 48.6, v0: 64.02, u1: 51.06, v1: 64.02, d: 'S', top: T1, st: 1, r: 'none' });
  // roofs
  K.flatRoof(MAIN, 14.8, { ph: 0.8, cop: 'stone' }); K.flatRoof(SOUTH, 10.2, { ph: 0.6, cop: 'stone' });
  K.flatRoof(WSTRIP, 6.2, { ph: 0.6, cop: 'stone' }); K.flatRoof(ESTRIP, 6.2, { ph: 0.6, cop: 'stone' });

  // ---------------------------------------------------------------- entrance pavilion (nelson-north-entry)
  {
    const R0 = RECESS, PT = 16.5, PK = 18.9, um = (20.45 + 33.21) / 2, back0 = 3.0;
    const fF = fc(20.45, -1.2, 33.21, -1.2, 'N'), r0 = Math.min(sAt(fF, R0.u0, -1.2), sAt(fF, R0.u1, -1.2)), r1 = Math.max(sAt(fF, R0.u0, -1.2), sAt(fF, R0.u1, -1.2));
    facade({ u0: 20.45, v0: -1.2, u1: 33.21, v1: -1.2, d: 'N', top: PT, st: 3, ribbon: [0.5, 12.26], hole: [r0, -0.5, r1, R0.h],
      cols: [{ u: 21.7, t: 'nar', w: 0.8, floors: [3] }, { u: 25.0, t: 'nar', w: 2.4, nc: 3, floors: [3] }, { u: 28.7, t: 'nar', w: 2.4, nc: 3, floors: [3] }, { u: 32.0, t: 'nar', w: 0.8, floors: [3] }] });
    { const f = fc(20.45, back0, 33.21, back0, 'S'); K.wall(B.brick, f, 0, 14.8, f.L, PT - 0.6, [], SU, SV); }
    // pavilion side returns up to the gable shoulders
    for (const [u, d] of [[20.45, 'W'], [33.21, 'E']]) { const f = fc(u, -1.2, u, 0, d); K.wall(B.brick, f, 0, -0.5, f.L, PT, [], SU, SV); for (const [a, b] of [[-0.5, 0.6], [3.9, 4.4], [8.7, 9.1], [12.6, 12.9]]) band(f, 0, f.L, a, b, 0.06); }
    // gable parapet: brick triangle on the front plane, extruded back 4 m, limestone coping on the rakes, red seam roof behind
    const g0 = W(20.45, -1.2), g1 = W(33.21, -1.2), gm = W(um, -1.2), back = -0.75, gb0 = W(20.45, back), gb1 = W(33.21, back), gbm = W(um, back);
    const tri = (a, m, b, flip) => { const P = [[a[0], PT, a[1]], [m[0], PK, m[1]], [b[0], PT, b[1]]]; const uv = [[0, PT * SV], [6.4 * SU, PK * SV], [12.76 * SU, PT * SV]]; if (flip) B.brick.tri(P[0], P[2], P[1], uv[0], uv[2], uv[1]); else B.brick.tri(...P, ...uv); };
    tri(g0, gm, g1, false); tri(gb0, gbm, gb1, true);
    for (const [p, q, pb, qb] of [[g0, gm, gb0, gbm], [gm, g1, gbm, gb1]]) {
      const yp = p === gm ? PK : PT, yq = q === gm ? PK : PT;
            // coping along the front rake (stone, slightly proud)
      const o = [DIR.N[0] * 0.12, DIR.N[1] * 0.12], Cq = [[p[0] + o[0], yp + 0.18, p[1] + o[1]], [q[0] + o[0], yq + 0.18, q[1] + o[1]], [q[0] - o[0] * 5, yq + 0.18, q[1] - o[1] * 5], [p[0] - o[0] * 5, yp + 0.18, p[1] - o[1] * 5]];
      if ((Cq[2][0] - Cq[0][0]) * (Cq[1][2] - Cq[0][2]) - (Cq[2][2] - Cq[0][2]) * (Cq[1][0] - Cq[0][0]) < 0) B.stone.q(Cq[1], Cq[0], Cq[3], Cq[2], 1, 1); else B.stone.q(...Cq, 1, 1);
      const Fq = [[p[0] + o[0], yp - 0.1, p[1] + o[1]], [q[0] + o[0], yq - 0.1, q[1] + o[1]], [q[0] + o[0], yq + 0.18, q[1] + o[1]], [p[0] + o[0], yp + 0.18, p[1] + o[1]]];
      B.stone.q(Fq[1], Fq[0], Fq[3], Fq[2], 1, 1);
      F.farW.q([p[0], yp, p[1]], [q[0], yq, q[1]], [q[0], PT, q[1]], [p[0], PT, p[1]], 1, 1);
    }
    // gable side walls above the main parapet (between front and back gables)
    for (const [a, b, d] of [[W(20.45, 0), W(20.45, back0), 'W'], [W(33.21, 0), W(33.21, back0), 'E']]) { const f = K.face(a, b, DIR[d]); K.wall(B.brick, f, 0, T3 - 0.4, f.L, PT - 0.6, [], SU, SV); }
    K.flatRoof(L([[20.45, -1.2], [33.21, -1.2], [33.21, back0], [20.45, back0]]), PT - 0.6, { ph: 0.6, cop: 'stone' });
    // a limestone diamond/medallion band under the gable
    { const f = fc(20.45, -1.2, 33.21, -1.2, 'N'), c = f.L / 2; K.blk(B.stone, f, c - 0.55, 16.9, c + 0.55, 17.6, 0, 0.06); }

    // the recess: opening through the pavilion front, side walls, soffit, back wall with a storefront and second-floor glazing
    const vb = -1.2 + R0.d;
    for (const [u, d] of [[R0.u0, 'E'], [R0.u1, 'W']]) { const f = fc(u, -1.2, u, vb, d); K.wall(B.brick, f, 0, 0, f.L, R0.h, [], SU, SV); band(f, 0, f.L, 0, 0.6, 0.04); band(f, 0, f.L, 3.9, 4.4, 0.04); }
    { const P = [W(R0.u0, -1.2), W(R0.u1, -1.2), W(R0.u1, vb), W(R0.u0, vb)].map(([x, z]) => [x, R0.h, z]); if (upN(P[0], P[1], P[2]) > 0) B.stone.q(P[0], P[3], P[2], P[1], 0.5, 0.5); else B.stone.q(...P, 0.5, 0.5); }
    K.fillPoly(B.stone, [W(R0.u0, -1.25), W(R0.u1, -1.25), W(R0.u1, vb), W(R0.u0, vb)], 0.06, 0.5);
    const fB = fc(R0.u0, vb, R0.u1, vb, 'N'), Lb = fB.L, sf = [0.35, 0, Lb - 0.35, 3.75], g2 = [0.35, 5.5, Lb - 0.35, 7.9];
    K.wall(B.brick, fB, 0, 0, Lb, R0.h, [sf, g2], SU, SV); band(fB, 0, Lb, 3.9, 4.4, 0.05); band(fB, 0, Lb, 5.32, 5.5, 0.05);
    K.win(fB, g2[0], g2[1], g2[2], g2[3], winOpt(4, [6.75], { tint: [0.16, 0.2, 0.23] }));
    // clear storefront: aluminium frame, mullions, transom at 2.7, a door pair in the middle
    { const [s0, y0, s1, y1] = sf, dep = 0.15, fw = 0.07, g0w = -dep, g1w = -dep + 0.07, c = Lb / 2;
      K.quad(B.clear, fB, s0, y0, s1, y1, -dep + 0.02);
      for (const q of [[s0, y0, s0 + fw, y1], [s1 - fw, y0, s1, y1], [s0, y1 - fw, s1, y1], [s0, y0, s1, y0 + 0.12], [s0, 2.66, s1, 2.74]]) K.blk(B.alu, fB, q[0], q[1], q[2], q[3], g0w, g1w);
      for (const s of [c - 2.6, c - 1.0, c + 1.0, c + 2.6, c]) K.blk(B.alu, fB, s - 0.04, y0, s + 0.04, y1, g0w, g1w);
      for (const s of [c - 0.5, c + 0.5]) K.blk(B.steel, fB, s - 0.35, 1.0, s + 0.35, 1.05, g1w, g1w + 0.06); // push bars
      for (const q of [[s0 - 0.03, y0, s0, y1], [s1, y0, s1 + 0.03, y1], [s0, y1, s1, y1 + 0.03]]) K.blk(B.alu, fB, q[0], q[1], q[2], q[3], -dep, 0);
      // lobby: polished floor, warm walls, light ceiling, desk, wall art, inner glazed doors
      const a = s0 + 0.1, b = s1 - 0.1, LD = 5.0, P = (s, o) => { const p = fB.P(s, 0, o); return [p[0], p[2]]; };
      K.fillPoly(B.lobbyF, [P(a, -0.2), P(b, -0.2), P(b, -LD), P(a, -LD)], 0.02, 0.4);
      K.blk(B.lobbyW, fB, a, 0, b, 3.6, -LD - 0.1, -LD); for (const s of [a, b]) K.blk(B.lobbyW, fB, s - 0.1, 0, s + 0.1, 3.6, -LD, -0.2);
      K.blk(B.lobbyC, fB, a, 3.5, b, 3.6, -LD, -0.2);
      for (let s = a + 0.9; s < b - 0.5; s += 1.7) for (const o of [-1.3, -3.2]) K.blk(B.lamp, fB, s - 0.3, 3.47, s + 0.3, 3.5, o - 0.3, o + 0.3);
      K.blk(B.desk, fB, c + 1.2, 0, c + 3.0, 1.05, -3.7, -3.0); K.blk(B.lobbyC, fB, c + 1.15, 1.05, c + 3.05, 1.1, -3.75, -2.95);
      K.blk(B.art, fB, c - 3.0, 1.3, c - 1.0, 2.5, -LD, -LD + 0.03);
      K.blk(B.alu, fB, c - 1.4, 0, c + 1.4, 0.08, -LD + 0.05, -LD + 0.12);
    }
    // two round brick columns carrying the third floor (limestone bases and capitals)
    for (const u of [25.55, 28.25]) {
      const [x, z] = W(u, -0.6), r = 0.45, n = 14;
      for (let i = 0; i < n; i++) { const a0 = (i / n) * 6.283, a1 = ((i + 1) / n) * 6.283, p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r], s0 = i * 0.2 * SU, s1 = (i + 1) * 0.2 * SU;
        B.brick.q([p1[0], 0.6, p1[1]], [p0[0], 0.6, p0[1]], [p0[0], 8.4, p0[1]], [p1[0], 8.4, p1[1]], 1, 1, [[s1, 0.6 * SV], [s0, 0.6 * SV], [s0, 8.4 * SV], [s1, 8.4 * SV]]); }
      K.cyl(B.stone, x, z, 0.52, 0, 0.6, n); K.cyl(B.stone, x, z, 0.5, 8.4, 8.7, n); K.cyl(B.stone, x, z, 0.45, 3.9, 4.15, n, 0.45);
      K.obox(F.farW, x, z, AN, 0.4, 0.4, 0, 8.7);
    }
  }

  // ---------------------------------------------------------------- penthouse (red standing seam), mechanical boxes and stacks
  K.prism(B.seam, PENT, 14.8, 17.0, 0.5, 0.5, { top: false });
  hipRoof(K, PENT, { wall: 17.0, slope: 0.5, ov: 0.35, inset: 4.4, fh: 0.2, rsu: 0.5, roof: 'seam', soffit: 'seamD', fascia: 'seamD', top: 'membrane' });
  K.prism(F.farP, PENT, 14.8, 17.0, 0.5, 0.5, { top: false });
  for (const f of K.ringFaces(PENT)) if (f.L > 20) K.quad(B.louvre, f, f.L / 2 - 6, 15.3, f.L / 2 + 6, 16.6, 0.02, 1, 1);
  K.obox(B.louvre, -113, 626.75, AN, 3, 2.75, 14.8, 17.3); K.cyl(B.steel, -118, 629, 0.35, 14.8, 18.9, 10);
  for (const x of [-129.5, -112.5]) { K.obox(B.louvre, x, 639.5, AN, 2.5, 6.5, 14.8, 17.3); K.obox(F.farP, x, 639.5, AN, 2.5, 6.5, 14.8, 17.3); for (const dz of [-2, 2]) K.cyl(B.steel, x, 640 + dz, 0.3, 17.3, 19.0, 10); }
  K.obox(F.farP, -113, 626.75, AN, 3, 2.75, 14.8, 17.3);
  // roof hatches, a few small units on the wing roofs
  for (const [u, v] of [[10, 58], [20, 60], [30, 57], [40, 60]]) { const [x, z] = W(u, v); K.obox(B.alu, x, z, AN, 1.1, 0.8, 10.2, 11.3); }

  // ---------------------------------------------------------------- letters (nelson-letters, nelson-sign): on the brick above the ground-floor band toward the west end of the west wing
  { const f = fc(0, 0, 20.45, 0, 'N'), s1 = sAt(f, 14.6, 0), s0 = sAt(f, 2.4, 0), a = Math.min(s0, s1), b = Math.max(s0, s1);
    B.letters.q(f.P(a, 4.6, 0.03), f.P(b, 4.6, 0.03), f.P(b, 5.04, 0.03), f.P(a, 5.04, 0.03), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }

  // ---------------------------------------------------------------- site: z > 598 only (the Mall walk and the monument sign are ag-mall.js)
  const v598 = (u) => (598.05 - O[1] - u * E[1]) / N[1]; // v where the line at u meets z = 598
  const PATIO = [W(8.5, v598(8.5)), W(36, v598(36)), W(36, 0), W(33.21, 0), W(33.21, -1.2), W(20.45, -1.2), W(20.45, -2.4), W(8.5, -2.4)];
  K.fillPoly(B.pave, PATIO, 0.04, 0.5);
  const BEDS = []; // the patio and beds are drawn over OSM grass: keep the near-camera grass tufts off them (they hid the pavers)
  const bed = (u0, v0, u1, v1, pts, r = 0.8, h = 1.1, buf) => {
    const ring = [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)]; BEDS.push(ring);
    K.fillPoly(B.mulch, ring, 0.05, 0.5);
    if (buf === 'red') bushes(B.bushR, B.red, pts.map(([u, v]) => W(u, v)), r, h, { y: 0.05 }); else K.shrubs(pts.map(([u, v]) => W(u, v)), r, h);
  };
  bed(0, -2.4, 20.45, 0, Array.from({ length: 13 }, (_, i) => [1.0 + i * 1.55, -1.2 + (i % 2) * 0.25]), 0.9, 1.25); // golden spirea mass (nelson-north-entry)
  bed(0, v598(0), 8.5, -2.4, [[2, -4.2], [5.5, -3.6], [3.5, v598(3) + 1]], 0.9, 1.2);
  bed(33.21, -2.2, 53.55, 0, Array.from({ length: 12 }, (_, i) => [34.4 + i * 1.65, -1.1]), 0.75, 0.95);
  bed(36, v598(36), 44, -2.2, Array.from({ length: 6 }, (_, i) => [37 + i * 1.3, -3.6 + (i % 2) * 0.6]), 0.55, 0.6, 'red');
  K.shrubs([[38.5, -4.6], [41.5, -4.2], [43, -3.0]].map(([u, v]) => W(u, v)), 0.6, 0.8);
  for (const [u, v] of [[11.0, -4.0], [14.4, -4.3], [17.6, -3.9]]) { const [x, z] = W(u, v); cafeSet(K, x, z, AN + 0.3); }
  { const [x, z] = W(19.6, -1.9); K.cyl(B.iron, x, z, 0.3, 0, 0.95, 10); K.cyl(B.iron, x, z, 0.33, 0.95, 1.02, 10); }
  for (let i = 0; i < 4; i++) { const [x, z] = W(45 + i * 1.0, -3.2); K.rack(x, z, AN + Math.PI / 2); }

  // Hort Drive south of the Mall (way/5331462) between Nelson and HORT: asphalt with concrete curbs, a centre line, to z 676
  // kerb lines from the 2023 ortho: x -85.0..-75.6, straight from the Mall (where ag-mall's drive narrows at z ~591) to z 676
  const HD = [[-80.3, 598.0], [-80.3, 676.0]], HDW = 9.4;
  K.ribbon(B.asph, HD, HDW, 0.04, 0.3);
  for (const sd of [-1, 1]) K.ribbon(B.conc, offLine(HD, sd * (HDW / 2 + 0.15)), 0.3, 0.12, 1);
  for (let i = 0; i + 1 < HD.length; i++) { const [a, b] = [HD[i], HD[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 1; t + 3 < L; t += 6) { const p = (k) => [a[0] + (b[0] - a[0]) * k / L, a[1] + (b[1] - a[1]) * k / L]; K.ribbon(B.yel, [p(t), p(t + 3)], 0.12, 0.055, 1); } }
  const ROAD = pathPoly(HD, HDW + 0.6);
  const solids = [OSM];
  const trees = NOTREES ? [] : [[-150.5, 600.5, 'maple', 0.9]];
  const h = K.finish({ solids, centre: [-121, 636], trees, stats: {} });
  const vx = -136, vz = 596, tx = -120, tz = 604;
  return { ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, replaces: ['way/117396587'], clear: [PATIO, ROAD], noGrass: [PATIO, ...BEDS, ROAD] };
}
