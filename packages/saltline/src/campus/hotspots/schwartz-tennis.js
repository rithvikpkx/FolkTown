// Dennis J. and Mary Lou Schwartz Tennis Center (Purdue tennis, opened Dec 2006; 60,000 sq ft, 6 indoor + 12 outdoor Plexipave
// courts), module for alt/fields-corec (NW athletic complex, 1324 McCormick Rd). Layout from OSM (building way/283069991, 12 court
// ways 917105374-84 + way/283069988, sports_centre way/283069989) and the ESRI aerial (reference/alt/schwartz-tennis/aerial-esri.jpg,
// 4 px/m); elevation language from the 2005 architect's rendering (reference/alt/schwartz-tennis/01-*.jpg), the only image found.
//   * indoor hall: 95.6 x 41.7 m, low-pitch gable roof (ridge E-W, light grey standing seam, aerial), light grey vertical-ribbed
//     metal panels down to a low concrete curb, slim pilasters and wall-pack lights (purduesports photo 02), exit doors to the
//     courts; dark flat-roofed service annex on the west end (aerial: dark band x -2089..-2083);
//   * entrance block at the SE corner (OSM jog z -1021.7..-1018, footway to it): two-storey red brick with cast-stone bands, glass
//     storefront + canopy, "PURDUE TENNIS" letters and a gold P (rendering); gold P panel and name letters on the east gable;
//   * outdoor: two banks of six courts (z -1018..-984 and -966..-931), each split 3 + 3 by the central N-S walk (x -2058.5),
//     charcoal courts in a light grey surround, black chain link with black windscreens printed with white P logos and
//     BOILERMAKERS, nets, benches, a scoreboard per court, twin-head light poles (photo 02, facts.md); beige concrete terrace along
//     the hall's south side with two aluminium bleacher sets (photo 02; aerial white rectangles at z -1022..-1018).
// m: measured (OSM, aerial); g: guessed (heights, entrance signage: only photo 02 of the built centre was found).
import { std } from './lib/common.js';
import { kit, pbr } from './lib/g5-farwest-kit.js';
import * as SP from './lib/alt-fields-corec-sports.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/schwartz-tennis.json';

const ID = 'schwartz-tennis';
const SITE = [[-2112, -1090], [-1985, -1090], [-1985, -926], [-2112, -926]];
const HX0 = -2083.0, HX1 = -1987.4, HZ0 = -1063.75, HZ1 = -1022.1, ZR = (HZ0 + HZ1) / 2; // m: hall (OSM ring, annex split from the aerial)
const AX0 = -2089.4; // m: west annex
const EAVE = 8.4, RIDGE = 12.6; // g: indoor tennis clear height ~10.5 m at the net
const LB = [[-2006.0, -1026.0], [-1986.6, -1026.0], [-1986.6, -1017.9], [-2006.0, -1017.9]]; // m/g: entrance block (OSM jog + rendering)
const LBH = 7.2;
const WALK_X = -2058.5; // m: central walk (aerial px 320-340)
const BANKS = [{ z0: -1018.5, z1: -983.5, zc: -1000.6 }, { z0: -966.0, z1: -931.0, zc: -948.2 }]; // m: aerial + OSM court centres
const CX = [-2096.2, -2081.6, -2067.0, -2046.4, -2031.6, -2016.6]; // m: OSM court centres (x)
const BSU = 1 / 1.9, BSV = 1 / 0.95;
const POFF = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const BLEACH = [[-2098.5, -2078.5], [-2050.5, -2032.5]]; // m/g: bleacher sets (aerial white rectangles)
const TREE_SP = ['oak', 'maple', 'linden', 'oak', 'linden', 'maple']; // explicit species: summer green

export async function build(G = {}) {
  const { baseY, low } = SP.site(G, SITE, 10);
  const FL = Math.min(-0.3, low - 0.2);
  const K = kit(ID, {
    ...SP.sportsMats(),
    brick: pbr('bricks085', { color: 0xdca28c, ns: 0.9 }),
    panel: SP.corrMat(0xd9dcdc, { rough: 0.55, metal: 0.3, ns: 0.7 }),
    roofM: SP.corrMat(0xe4e7e9, { rough: 0.45, metal: 0.5 }),
    annex: std({ color: 0x55595d, roughness: 0.7, metalness: 0.3 }),
    darkroof: std({ color: 0x4a4d50, roughness: 0.95 }),
    court: std({ color: 0x434344, roughness: 0.85, ...POFF(2) }),
    surround: std({ color: 0xa2a7aa, roughness: 0.9, ...POFF(1) }),
    wind: std({ color: 0x141517, roughness: 0.95 }), // black windscreen fabric (photo 02)
    pave: std({ color: 0xd8c7a8, roughness: 0.92 }), // beige concrete walks (photo 02)
    wpLogo: SP.canvasMat(256, 256, drawWP),
    boiler: SP.textMat(2048, 192, 'BOILERMAKERS', { color: '#f1f1ee', bg: '#141517', font: 'bold 150px Arial' }),
    flag: SP.canvasMat(256, 136, drawFlag),
    door: std({ color: 0x8b8f93, roughness: 0.5, metalness: 0.4 }),
    dglass: std({ color: 0x1e2429, roughness: 0.08, metalness: 0.7 }), // door glass
    canopy: std({ color: 0xd6d8d8, roughness: 0.45, metalness: 0.4 }),
    letters: SP.textMat(2048, 256, 'PURDUE  TENNIS', { color: '#d4b25a', stroke: '#3a2c16', lw: 4, font: 'bold 170px Arial' }),
    name: SP.textMat(2048, 160, 'SCHWARTZ TENNIS CENTER', { color: '#2a2c2f', font: 'bold 120px Arial' }),
    pLogo: SP.canvasMat(256, 256, drawP),
    sboard: SP.emissiveMat(256, 128, drawScore, { glow: 0.45 }),
  }, { FAR: 300 });
  const B = K.B, F = K.F, solids = [], S = (poly, y0, y1, o = {}) => solids.push({ poly, baseY: baseY + y0, topY: baseY + y1, ...o });
  const P3 = (p, y) => [p[0], y, p[1]];
  const decal = (buf, f, s0, y0, s1, y1, o = 0.04) => buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);

  // two-sided decal on a fence line a->b, centred at arc length sc, width w (text reads correctly from both sides)
  const fenceDecal = (buf, a, b, sc, w, y0, y1, off = 0.035) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-t[1], t[0]], c = [a[0] + t[0] * sc, a[1] + t[1] * sc];
    for (const sg of [1, -1]) { const p0 = [c[0] - (t[0] * w) / 2 + n[0] * off * sg, c[1] - (t[1] * w) / 2 + n[1] * off * sg], p1 = [c[0] + (t[0] * w) / 2 + n[0] * off * sg, c[1] + (t[1] * w) / 2 + n[1] * off * sg], [l, r] = sg > 0 ? [p0, p1] : [p1, p0]; buf.q(P3(l, y0), P3(r, y0), P3(r, y1), P3(l, y1), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  };
  // ================= indoor hall =================
  const exitDoor = (f, c) => { K.quad(B.door, f, c - 0.95, 0, c + 0.95, 2.2, -0.08); K.blk(B.canopy, f, c - 1.3, 2.6, c + 1.3, 2.75, 0, 1.2); for (const s of [c - 0.95, c, c + 0.95]) K.blk(B.frame, f, s - 0.04, 0, s + 0.04, 2.2, -0.08, 0); };
  const hall = K.bar([[HX0, ZR], [HX1, ZR]], HZ1 - HZ0, EAVE, RIDGE, {
    ends: ['gable', 'gable'], roof: 'roofM', farWall: 'panel', gableBuf: 'panel', su: 0.5, sv: 0.5, ov: 0.6, gov: 0.4, soffit: 'panel', rsu: 0.4, rsv: 0.4,
    wallFn: (f, y0, y1, info) => {
      const long = info.side !== undefined, Lf = f.L;
      if (long) { // photo 02: light grey vertical-ribbed panels to a low concrete curb, slim pilasters, wall-pack lights, no clerestory
        const south = f.n[1] > 0.5, X = (c) => f.P(c, 0, 0)[0];
        const doors = [];
        for (let c = 8; c < Lf - 6; c += 15.9) if (!south || !BLEACH.some(([x0, x1]) => X(c) > x0 - 1.5 && X(c) < x1 + 1.5)) doors.push(c);
        K.wall(B.panel, f, 0, 0.4, Lf, y1, doors.map((c) => [c - 1.0, 0.4, c + 1.0, 2.25]), 0.5, 0.5);
        let s0 = 0; for (const c of [...doors, Lf + 1.0]) { K.blk(B.stone, f, s0, FL, Math.min(Lf, c - 1.0), 0.4, 0, 0.06); s0 = c + 1.0; }
        for (const c of doors) exitDoor(f, c);
        const np = Math.round(Lf / 8);
        for (let i = 1; i < np; i++) { const s = (Lf * i) / np; K.blk(B.panel, f, s - 0.2, 0.4, s + 0.2, y1 - 0.35, 0, 0.22); if (i % 2) { K.blk(B.dark, f, s + 0.6, 4.05, s + 1.0, 4.4, 0, 0.18); K.quad(B.lamp, f, s + 0.64, 4.08, s + 0.96, 4.2, 0.185); } }
        K.blk(B.canopy, f, -0.1, y1 - 0.35, Lf + 0.1, y1, 0, 0.12); // eave trim
        for (const s of [0.15, Lf - 0.15]) K.blk(B.canopy, f, s - 0.15, 0.4, s + 0.15, y1, 0, 0.1); // corner trims
      } else {
        const east = f.n[0] > 0.5;
        K.wall(B.panel, f, 0, 0.4, Lf, y1, east ? [] : [[Lf / 2 - 1.6, 0.4, Lf / 2 + 1.6, 3.0]], 0.5, 0.5);
        K.blk(B.stone, f, 0, FL, east ? Lf : Lf / 2 - 1.6, 0.4, 0, 0.06); if (!east) K.blk(B.stone, f, Lf / 2 + 1.6, FL, Lf, 0.4, 0, 0.06);
        if (east) { // gold P panel + name letters under the gable apex (rendering)
          const c = Lf / 2;
          K.blk(B.dark, f, c - 1.9, 7.6, c + 1.9, 11.2, 0, 0.12); decal(B.pLogo, f, c - 1.6, 7.75, c + 1.6, 11.05, 0.13);
          decal(B.name, f, c - 9.5, 4.6, c + 9.5, 6.0, 0.04);
        } else { K.quad(B.door, f, Lf / 2 - 1.6, 0, Lf / 2 + 1.6, 3.0, -0.1); for (let y = 0.3; y < 3; y += 0.3) K.blk(B.frame, f, Lf / 2 - 1.6, y - 0.02, Lf / 2 + 1.6, y + 0.02, -0.1, -0.06); } // overhead service door (west end, above the annex roof line it is hidden)
        for (const s of [0.15, Lf - 0.15]) K.blk(B.canopy, f, s - 0.15, 0.4, s + 0.15, y1, 0, 0.1);
      }
    },
  });
  // gable rake trims
  for (const e of hall.ends) { const f = e.f, top = f.P(f.L / 2, RIDGE + 0.05, 0.12), l = f.P(-0.4, EAVE - 0.08, 0.12), r = f.P(f.L + 0.4, EAVE - 0.08, 0.12); SP.bar3(B.canopy, l, top, 0.14); SP.bar3(B.canopy, top, r, 0.14); }
  // ridge vents + roof hatches (aerial: small light boxes along the ridge)
  for (let x = HX0 + 10; x < HX1 - 6; x += 14) K.prism(B.canopy, rect(x - 1.2, ZR - 0.5, x + 1.2, ZR + 0.5), RIDGE - 0.1, RIDGE + 0.55, 1, 1);
  S(rect(HX0, HZ0, HX1, HZ1), 0, RIDGE);

  // west service annex: dark metal walls, flat dark roof (aerial)
  { const A = rect(AX0, HZ0 + 0.3, HX0, HZ1 - 0.3);
    for (const f of K.ringFaces(A)) { if (f.n[0] > 0.5) continue; K.wall(B.annex, f, 0, 0.4, f.L, 5.4, f.n[0] < -0.5 ? [[f.L * 0.3 - 1, 0.4, f.L * 0.3 + 1, 2.5], [f.L * 0.7 - 2, 0.4, f.L * 0.7 + 2, 4.0]] : [], 0.5, 0.5); K.blk(B.stone, f, 0, FL, f.L, 0.4, 0, 0.05); if (f.n[0] < -0.5) { K.quad(B.door, f, f.L * 0.3 - 1, 0, f.L * 0.3 + 1, 2.5, -0.1); K.quad(B.door, f, f.L * 0.7 - 2, 0, f.L * 0.7 + 2, 4.0, -0.1); for (let y = 0.4; y < 4; y += 0.4) K.blk(B.frame, f, f.L * 0.7 - 2, y - 0.02, f.L * 0.7 + 2, y + 0.02, -0.1, -0.06); } }
    K.flatRoof(A, 5.0, { ph: 0.4, roof: 'darkroof' }); K.prism(F.annex, A, 0, 5.4, 1, 1, { top: false });
    for (const [x, z] of [[-2086.5, -1052], [-2086.5, -1034]]) K.prism(B.canopy, rect(x - 1.1, z - 1.6, x + 1.1, z + 1.6), 5.0, 6.4, 1, 1);
    S(A, 0, 5.4); }

  // ================= entrance block (SE) =================
  for (const f of K.ringFaces(LB)) {
    const south = f.n[1] > 0.5, east = f.n[0] > 0.5, Lf = f.L;
    if (f.n[1] < -0.5 || (f.n[0] < -0.5)) { K.wall(B.brick, f, 0, 0.5, Lf, LBH, [], BSU, BSV); K.blk(B.stone, f, 0, FL, Lf, 0.5, 0, 0.06); K.blk(B.stone, f, 0, LBH - 0.5, Lf, LBH, 0, 0.1); continue; }
    if (south) { // storefront + doors under a flat canopy, letters + P on the parapet band (rendering)
      const g0 = 3.0, g1 = Lf - 3.2;
      K.wall(B.brick, f, 0, 0.5, Lf, LBH, [[g0, 0.5, g1, 3.3], [1.2, 4.2, Lf - 1.2, 5.6]], BSU, BSV); K.blk(B.stone, f, 0, FL, Lf, 0.5, 0, 0.06);
      K.wall(B.brick, f, g0, 0, g1, 0.5, [], BSU, BSV);
      K.curtain(f, g0, 0.0, g1, 3.3, { dep: 0.2, bay: 1.55, rows: [2.4], mbuf: B.frame, mw: 0.07, md: 0.12, reveal: B.stone, blinds: 0, tint: [0.18, 0.22, 0.26] });
      for (const s0 of [Lf / 2 - 2.4, Lf / 2 + 0.2]) { K.blk(B.frame, f, s0, 0, s0 + 2.2, 2.4, -0.2, -0.05); K.quad(B.dglass, f, s0 + 0.08, 0.05, s0 + 2.12, 2.32, -0.04); }
      K.blk(B.canopy, f, g0 - 1.0, 3.4, g1 + 1.0, 3.75, 0, 2.6); for (let s = g0; s < g1; s += 2.2) { const p = f.P(s + 1.1, 3.395, 1.4); B.lamp.q([p[0] - 0.12, p[1], p[2] - 0.12], [p[0] + 0.12, p[1], p[2] - 0.12], [p[0] + 0.12, p[1], p[2] + 0.12], [p[0] - 0.12, p[1], p[2] + 0.12], 1, 1); }
      for (const s of [g0 - 0.6, g1 + 0.6]) { const p = f.P(s, 0, 2.3); K.cyl(B.canopy, p[0], p[2], 0.11, 0, 3.4, 8); }
      K.curtain(f, 1.2, 4.2, Lf - 1.2, 5.6, { dep: 0.18, bay: 1.6, mbuf: B.frame, mw: 0.06, md: 0.1, reveal: B.stone, blinds: 0.3 });
      K.blk(B.stone, f, 0, 3.75, Lf, 3.95, 0, 0.08); K.blk(B.stone, f, 0, 5.75, Lf, 5.95, 0, 0.08);
      K.blk(B.stone, f, -0.1, LBH - 0.25, Lf + 0.1, LBH + 0.9, 0, 0.14); // raised cast-stone sign band
      decal(B.letters, f, 1.0, LBH - 0.1, Lf - 4.0, LBH + 0.75, 0.15);
      K.blk(B.dark, f, Lf - 3.4, LBH - 0.6, Lf - 1.0, LBH + 1.8, 0, 0.16); decal(B.pLogo, f, Lf - 3.25, LBH - 0.45, Lf - 1.15, LBH + 1.65, 0.17);
    } else if (east) {
      K.wall(B.brick, f, 0, 0.5, Lf, LBH, [[1.0, 0.9, Lf - 1.0, 3.0], [1.0, 4.2, Lf - 1.0, 5.6]], BSU, BSV); K.blk(B.stone, f, 0, FL, Lf, 0.5, 0, 0.06);
      for (const [y0, y1] of [[0.9, 3.0], [4.2, 5.6]]) K.curtain(f, 1.0, y0, Lf - 1.0, y1, { dep: 0.18, bay: 1.5, mbuf: B.frame, mw: 0.06, md: 0.1, reveal: B.stone, blinds: 0.35 });
      K.blk(B.stone, f, 0, 3.75, Lf, 3.95, 0, 0.08); K.blk(B.stone, f, 0, 5.75, Lf, 5.95, 0, 0.08); K.blk(B.stone, f, -0.1, LBH - 0.25, Lf + 0.1, LBH + 0.9, 0, 0.14);
    }
  }
  K.flatRoof(LB, LBH - 0.4, { ph: 0.4 }); K.prism(F.brick, LB, 0, LBH, 1, 1, { top: true }); S(LB, 0, LBH);

  // ================= south terrace: beige concrete strip, two sets of aluminium bleachers facing the courts (photo 02, aerial) =================
  SP.fill(B.pave, rect(-2104.0, HZ1 - 0.02, -2006.0, -1018.6), 0.035, 0.3); SP.fill(F.pave, rect(-2104.0, HZ1, -2006.0, -1018.6), 0.035, 0.3);
  for (const [x0, x1] of BLEACH) {
    const zf = -1018.8, rows = 5, d = 0.64, rise = 0.38, y0 = 0.4;
    const T = SP.tiers(K, [[x0, zf], [x1, zf]], -1, rows, { d, rise, y0, ground: 0, buf: B.alu, riserBuf: B.galv, under: 'open', legs: 2.5, far: false, ends: false });
    SP.benches(K, T, { buf: B.alu, seatH: 0.42 });
    F.alu.q([x0, y0, zf], [x1, y0, zf], [x1, T.top + 0.4, zf - rows * d], [x0, T.top + 0.4, zf - rows * d], 1, 1);
    // guard rails: back + both ends (top rail + mid rail + posts)
    const zb = zf - rows * d + 0.05, yt = T.top + 0.3;
    for (const dy of [0.5, 1.05]) SP.bar3(B.galv, [x0, yt + dy, zb], [x1, yt + dy, zb], 0.03);
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.round((x1 - x0) / 2.4)) K.cyl(B.galv, x, zb, 0.03, 0, yt + 1.05, 5);
    for (const x of [x0 + 0.05, x1 - 0.05]) { for (const dy of [0.5, 1.05]) SP.bar3(B.galv, [x, y0 + 0.3 + dy, zf], [x, yt + dy, zb], 0.03); K.cyl(B.galv, x, zf, 0.03, 0, y0 + 1.35, 5); }
    S(rect(x0, zf - rows * d, x1, zf), 0, T.top + 0.3, { noProxy: true });
  }
  // courtside aluminium benches on the walk ends (photo 02)
  for (const [x, z] of [[-2061.2, -1016.2], [-2055.8, -1016.2], [-2061.2, -986.0], [-2055.8, -986.0]]) { K.prism(B.alu, rect(x - 0.25, z - 2.4, x + 0.25, z + 2.4), 0.44, 0.49, 1, 1, { bottom: true }); for (const zz of [z - 2.0, z + 2.0]) K.cyl(B.galv, x, zz, 0.03, 0, 0.44, 4); }

  // ================= outdoor courts =================
  for (const bk of BANKS) {
    for (const [x0, x1] of [[-2105.6, WALK_X - 2.6], [WALK_X + 2.6, -2008.6]]) {
      const R = rect(x0, bk.z0, x1, bk.z1);
      SP.fill(B.surround, R, 0.03, 0.25); SP.fill(F.surround, R, 0.03, 0.25);
      // fence + windscreen round each 3-court block, gates on the walk side
      const xw = x0 < WALK_X ? x1 : x0, xo = x0 < WALK_X ? x0 : x1, zg = bk.zc;
      const enc = [[xw, zg - 1.0], [xw, bk.z0], [xo, bk.z0], [xo, bk.z1], [xw, bk.z1], [xw, zg + 1.0]];
      SP.chainLink(K, enc, 3.05, { black: true, post: 3, far: true });
      SP.windscreen(K, enc.slice(1, -1), 2.6, { y0: 0.15 }); // walk-side fence left open (courts visible from the walk)
      for (let i = 0; i + 1 < enc.length; i++) { const a = enc[i], b = enc[i + 1]; if (i > 0 && i < enc.length - 2) F.wind.q(P3(a, 0.15), P3(b, 0.15), P3(b, 2.75), P3(a, 2.75), 1, 1); S([[Math.min(a[0], b[0]) - 0.1, Math.min(a[1], b[1]) - 0.1], [Math.max(a[0], b[0]) + 0.1, Math.min(a[1], b[1]) - 0.1], [Math.max(a[0], b[0]) + 0.1, Math.max(a[1], b[1]) + 0.1], [Math.min(a[0], b[0]) - 0.1, Math.max(a[1], b[1]) + 0.1]], 0, 3.05, { noProxy: true }); }
      for (const z of [zg - 1.0, zg + 1.0]) K.cyl(B.iron, xw, z, 0.06, 0, 3.2, 6);
      // windscreen graphics: white P logos every ~12 m, "BOILERMAKERS" on the north fence (photo 02)
      for (let i = 1; i < enc.length - 2; i++) {
        const a = enc[i], b = enc[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 12));
        for (let k = 0; k < n; k++) { const sc = (L * (k + 0.5)) / n; if (i === 1 && Math.abs(sc - L / 2) < 6) continue; fenceDecal(B.wpLogo, a, b, sc, 1.5, 0.75, 2.25); }
        if (i === 1) fenceDecal(B.boiler, a, b, L / 2, 9.0, 1.05, 1.9);
      }
    }
    for (const cx of CX) {
      const c = [cx, bk.zc], CR = rect(cx - 5.485, bk.zc - 11.885, cx + 5.485, bk.zc + 11.885);
      SP.fill(B.court, rect(cx - 5.9, bk.zc - 12.3, cx + 5.9, bk.zc + 12.3), 0.035, 0.25); SP.fill(F.court, CR, 0.035, 0.25);
      SP.tennis(K, c, [0, 1]);
      // player benches by the net post, scoreboard on the fence behind the north baseline (one per court, facts.md)
      for (const sx of [-1, 1]) { const x = cx + sx * 7.0; K.prism(B.alu, rect(x - 0.2, bk.zc - 1.6 + sx * 2.0, x + 0.2, bk.zc - 0.2 + sx * 2.0), 0.42, 0.47, 1, 1, { bottom: true }); for (const z of [bk.zc - 1.4 + sx * 2.0, bk.zc - 0.4 + sx * 2.0]) K.cyl(B.galv, x, z, 0.03, 0, 0.42, 4); }
      { const z = bk.z0 + 0.12; K.prism(B.dark, rect(cx - 0.9, z, cx + 0.9, z + 0.14), 2.2, 3.0, 1, 1, { bottom: true }); B.sboard.q([cx - 0.82, 2.25, z + 0.15], [cx + 0.82, 2.25, z + 0.15], [cx + 0.82, 2.95, z + 0.15], [cx - 0.82, 2.95, z + 0.15], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    }
    // net-post padding colour + court numbers skipped (no photos)
  }
  // light poles: tall galvanised poles with twin heads on the outer edges of both banks (photo 02)
  for (const z of [-1009, -992, -957, -940]) for (const x of [-2107.6, -2007.0]) SP.lightTower(K, x, z, 12, x < WALK_X ? -2082 : -2034, z, { rows: 1, cols: 2, r0: 0.17, r1: 0.1, pier: 0.5, far: false, sp: 0.7 });
  // central walk (concrete) from the patio to the north end of bank B, grass between the banks (base map), benches on the walk
  SP.fill(B.pave, rect(WALK_X - 2.4, -1018.6, WALK_X + 2.4, -928.0), 0.035, 0.3); SP.fill(F.pave, rect(WALK_X - 2.4, -1018.6, WALK_X + 2.4, -928.0), 0.035, 0.3);
  for (const z of [-978, -972]) K.bench(WALK_X - 1.7, z, Math.PI / 2, 1.8);
  // east walk + entrance plaza (OSM sidewalk x -1988, footway to the entrance)
  SP.fill(B.conc, [[-2006.0, -1017.9], [-1986.6, -1017.9], [-1986.6, -1026.0], [-1984.2, -1026.0], [-1984.2, -1003.0], [-2006.0, -1003.0]], 0.035, 0.3);
  SP.fill(B.conc, rect(-1986.6, -1066.0, -1984.2, -1026.0), 0.035, 0.3);
  SP.fill(B.pave, rect(-2006.0, -1018.6, WALK_X + 2.4, -1015.4), 0.035, 0.3);
  // flag pole west of the entrance block (photo 02: US flag over the brick block)
  { const fx = -2008.5, fz = -1017.2; K.cyl(B.galv, fx, fz, 0.07, 0, 11.5, 8, 0.045); K.cyl(B.stone, fx, fz, 0.35, -0.2, 0.25, 8); B.flag.q([fx + 0.08, 9.4, fz], [fx + 2.6, 9.4, fz], [fx + 2.6, 10.85, fz], [fx + 0.08, 10.85, fz], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  for (const [x, z] of [[-2003.0, -1011.0], [-1990.0, -1011.0], [-1986.0, -1040.0], [-1986.0, -1056.0]]) K.lamp(x, z, 4.2);
  for (let i = 0; i < 6; i++) K.rack(-2002.5 + i * 0.9, -1006.0, 0);
  // planting beds either side of the entrance
  for (const [x0, x1] of [[-2005.4, -2001.4], [-1991.0, -1987.2]]) { K.prism(B.stone, rect(x0, -1017.6, x1, -1016.2), 0, 0.45, 1, 1); SP.fill(B.mulch, rect(x0 + 0.15, -1017.45, x1 - 0.15, -1016.35), 0.46, 0.5); K.shrubs([[x0 + 0.8, -1016.9], [x0 + 2.0, -1016.9], [x0 + 3.2, -1016.9]], 0.5, 0.6); }
  // service shed north of the hall (aerial: small light roof at x -2012..-1993, z -1073..-1068)
  { const Sh = rect(-2011.5, -1073.0, -1993.5, -1068.2);
    for (const f of K.ringFaces(Sh)) { K.wall(B.panel, f, 0, 0.3, f.L, 3.4, [], 0.5, 0.5); K.blk(B.stone, f, 0, FL, f.L, 0.3, 0, 0.04); if (f.n[1] > 0.5) for (const c of [4, 9, 14]) K.quad(B.door, f, c - 1.4, 0, c + 1.4, 2.8, 0.02); }
    K.flatRoof(Sh, 3.2, { ph: 0.25 }); K.prism(F.panel, Sh, 0, 3.45, 1, 1); S(Sh, 0, 3.45); }

  // trees: the row north of the hall + the clump at the SE (aerial)
  const trees = [];
  for (const [x, z] of [[-2084, -1076], [-2077, -1074], [-2069, -1077], [-2061, -1075], [-2054, -1073.5], [-2047, -1076], [-2039, -1074], [-2032, -1076.5], [-2002.5, -995.5], [-1996.5, -989.5], [-2004, -985], [-1990, -1062], [-1990.5, -1046]]) trees.push([x, z, TREE_SP[trees.length % TREE_SP.length], 0.8]);
  // near tree belt round the outdoor courts (aerial: dense deciduous line west + south of the courts, a looser one east); context owns the far fields
  { let s = 17; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), sc = () => 0.78 + R() * 0.3, j = () => (R() - 0.5) * 2.2;
    for (let z = -1084; z <= -930; z += 6.2) trees.push([-2109.3 + j() * 0.5, z + j(), TREE_SP[trees.length % TREE_SP.length], sc()]);
    for (let x = -2102; x <= -1990; x += 6.8) trees.push([x + j(), -928.6 + j() * 0.4, TREE_SP[trees.length % TREE_SP.length], sc()]);
    for (let z = -976; z <= -936; z += 8) trees.push([-1989.2 + j() * 0.6, z + j(), TREE_SP[trees.length % TREE_SP.length], sc()]); }

  const res = K.finish({ solids, centre: [-2045, -1000], trees });
  res.group.position.y = baseY;
  const view = { x: -1995.0, z: -1006.0, label: 'Schwartz Tennis Center', category: 'Athletics & Rec' };
  view.yaw = Math.atan2(-(-2015 - view.x), -(-1032 - view.z));
  // room-kit ground floor from the FMS plan (auto mode; solids carry world y): the storefront doors, two court-side exit
  // doors off the south corridor and one north exit door onto the courts
  return roomkit(null, LAYOUT, { baseY }).finish({ ...res, terrainAware: true, replaces: ['way/283069991', 'way/283069988', 'way/283069989', ...Array.from({ length: 11 }, (_, i) => 'way/' + (917105374 + i))], clear: [SITE], view }, { auto: true, stoops: false });
}

function drawP(c, W, H) {
  c.fillStyle = '#121214'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#c9a54c'; c.lineWidth = 8; c.strokeRect(10, 10, W - 20, H - 20);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 190px Georgia'; c.lineWidth = 6; c.strokeStyle = '#f2ead6'; c.strokeText('P', W / 2, H / 2 + 10); c.fillStyle = '#c9a54c'; c.fillText('P', W / 2, H / 2 + 10);
}
function drawWP(c, W, H) {
  c.fillStyle = '#141517'; c.fillRect(0, 0, W, H);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 200px Georgia'; c.fillStyle = '#f1f1ee'; c.fillText('P', W / 2, H / 2 + 12);
}
function drawFlag(c, W, H) {
  for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#f4f4f0' : '#b22234'; c.fillRect(0, (H * i) / 13, W, H / 13 + 1); }
  c.fillStyle = '#3c3b6e'; c.fillRect(0, 0, W * 0.4, (H * 7) / 13); c.fillStyle = '#f4f4f0';
  for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) c.fillRect(6 + k * 17 + (r % 2) * 8.5, 5 + r * 7.6, 2.5, 2.5);
}
function drawScore(c, W, H) {
  c.fillStyle = '#080809'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#c9a54c'; c.font = 'bold 22px Arial'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('PURDUE', 10, 34); c.fillStyle = '#e8e4da'; c.fillText('GUEST', 10, 90);
  c.fillStyle = '#ff5a2a'; c.font = 'bold 34px Courier New, monospace'; c.fillText('6 4 2', 120, 34); c.fillText('3 6 1', 120, 90);
}
