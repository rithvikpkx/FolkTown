// Marvin L. Bittinger Stadium (Purdue softball, opened 2013), hero module for alt/fields-corec (NW athletic complex).
// Layout from OSM (pitch way/823935272, bleachers way/1072159884, training building way/1072159892) + ESRI aerial (8 px/m);
// elevations/materials from venue photos (reference/alt/bittinger/, CDFL / Stadium Journey).
// Red-brick grandstand behind home on the diagonal: central press-box block (concession arcade at the +4.6 concourse, press
// glazing, cream "BITTINGER STADIUM" letters) under a white canopy tilted up toward the field with up-turned ends; lower
// side wings with suite balconies under flat white canopies; black chairbacks behind home, aluminium benches over the dugouts;
// BOILERMAKERS dugout roofs, backstop netting; NW entrance with two brick towers (white pyramid roofs, glass slots, P clock)
// and the "MARVIN L. BITTINGER STADIUM" sign; black padded outfield wall 210/220; LF videoboard on four legs; light poles;
// bullpens; brick indoor-training building (two hipped masses).
import { std } from './lib/common.js';
import { kit, pbr } from './lib/g5-farwest-kit.js';
import * as SP from './lib/alt-fields-corec-sports.js';

const ID = 'bittinger';
const D2R = Math.PI / 180;
const HOME = [-2231.8, -1011.0], U1 = [0, 1], U3 = [1, 0]; // 1B line runs south, 3B line runs east
const DIR = [Math.SQRT1_2, Math.SQRT1_2]; // home -> CF
const FC = [HOME[0] + DIR[0] * 30, HOME[1] + DIR[1] * 30]; // light aim
const SITE = [[-2280, -1052], [-2148, -1052], [-2148, -938], [-2280, -938]];
const PITCH = [[-2240.4, -946.1], [-2231.6, -944.4], [-2218.2, -945.2], [-2208.6, -947.2], [-2200.4, -950.5], [-2190.6, -956.7], [-2183.4, -963.8], [-2176.9, -972.4], [-2172.4, -981.9], [-2169.9, -990.9], [-2169.1, -1000.5], [-2169.4, -1008.8], [-2170.2, -1012.7], [-2170.9, -1015.7], [-2235.4, -1016.0], [-2239.7, -1011.9]];
const WALL = PITCH.slice(0, 14).reverse(); // LF corner (east) -> RF corner (south); field on the left
const BSU = 1 / 1.9, BSV = 1 / 0.95;
// press-box frame: origin on the block's front corner line, u along the façade (NE), v toward home
const PF = SP.frame([-2243.7, -1020.1], [0.736, -0.677]);
const WWING = [[-2252.1, -1016.7], [-2252.1, -1000], [-2261, -1000], [-2261, -1022], [-2258.9, -1024.1]];
const NWING = [[-2239.6, -1028.2], [-2224, -1028.2], [-2224, -1036.5], [-2246.4, -1035.6]];
const ENTR = [[-2258.9, -1024.1], [-2257, -1032], [-2254.8, -1034.5], [-2241.35, -1039.8], [-2238, -1039.5], [-2238, -1036.2], [-2246.4, -1035.6]];
const T1 = [-2257, -1032], T2 = [-2238, -1039.5], TD = [0.931, -0.368]; // entrance towers + their façade direction
const nrm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const circle = (c, r, n = 16) => SP.arc(c, r, 0, 2 * Math.PI * (1 - 1 / n), n - 1);

export async function build(G = {}) {
  const { baseY, low } = SP.site(G, SITE, 10);
  const FL = Math.min(-0.3, low - 0.2);
  const SM = SP.sportsMats();
  SM.clay.color.setRGB(1.0, 0.56, 0.34); // photos 01/09: light tan-orange skin (the shared clay read dark red-brown here)
  SM.track.color.setRGB(0.5, 0.22, 0.13); // warning track darker brick-red than the skin
  SM.net.color.set(0x0c0c0c); SM.net.opacity = 0.3; SM.net.metalness = 0; SM.net.envMapIntensity = 0; // backstop net read as a pale grey wall from CF
  SM.picket = SP.canvasMat(64, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#16171a'; c.fillRect(24, 0, 16, h); }, { repeat: true, mat: { transparent: true, alphaTest: 0.05, depthWrite: false, side: SP.DoubleSide, roughness: 0.6 } });
  const K = kit(ID, {
    ...SM,
    standT: pbr('concrete034', { color: 0xa9a8a3, rough: 0.9, ns: 0.4 }), // main-stand treads (grey, under black chairs)
    standR: std({ color: 0x5e6062, roughness: 0.85 }), // risers / stand ends (darker; the precast read as a pale wedge from CF)
    brick: pbr('bricks085', { color: 0xe0a58f, ns: 0.9 }),
    pad: std({ color: 0x17191d, roughness: 0.85 }),
    roofT: SP.corrMat(0xb4bcc4),
    canopy: std({ color: 0xeeeeea, metalness: 0.2, roughness: 0.5 }),
    under: SP.corrMat(0xe4e5e3, { rough: 0.6, metal: 0.15 }),
    pyr: SP.corrMat(0xeeefeb, { rough: 0.45, metal: 0.15 }),
    pole: std({ color: 0xe8c22a, roughness: 0.6 }),
    dugTxt: SP.textMat(1024, 300, 'BOILERMAKERS', { bg: '#1d2027', color: '#f4f4f0', font: 'bold 128px Arial' }),
    letters: SP.textMat(2048, 200, 'BITTINGER STADIUM', { color: '#fff9ea', stroke: '#6b5a3a', lw: 3, font: 'bold 150px Arial' }),
    sign: SP.textMat(512, 300, 'MARVIN L.\nBITTINGER\nSTADIUM', { color: '#e9e4d6', stroke: '#2a2a2a', lw: 2, font: 'bold 74px Arial' }),
    script: SP.textMat(1024, 300, 'Purdue', { color: '#141416', stroke: '#c9a54c', lw: 10, font: 'italic bold 230px "Brush Script MT", "Snell Roundhand", Georgia, cursive', mat: { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 } }),
    nums: SP.canvasMat(1024, 256, drawNums, { mat: { transparent: true, alphaTest: 0.4 } }),
    board: SP.emissiveMat(1024, 640, drawBoard, { glow: 0.6 }),
    clock: SP.canvasMat(256, 256, drawClock, { mat: { transparent: true, alphaTest: 0.4 } }), // P medallion (photo 07)
  }, { FAR: 300 });
  const B = K.B, F = K.F, solids = [], S = (poly, y0, y1, o = {}) => solids.push({ poly, baseY: baseY + y0, topY: baseY + y1, ...o });
  const P3 = (p, y) => [p[0], y, p[1]];
  const stripRing = (pts, t) => { const a = SP.offset(pts, t / 2), b = SP.offset(pts, -t / 2); return [...a, ...b.reverse()]; };
  let chairTris = 0;
  const noGrass = [PITCH, WWING, NWING, ENTR]; // camera-local grass tufts stay off the field, paving and stands

  // ================= ground: turf, track, dirt infield, markings =================
  const INNER = K.offsetRing(PITCH, 3.0);
  SP.band(B.track, [...PITCH, PITCH[0]], [...INNER, INNER[0]], 0.02);
  SP.stripes(B.grassA, B.grassB, INNER, DIR, 4.6, 0.02, { phase: HOME[0] * DIR[0] + HOME[1] * DIR[1] + 2.3 });
  const D = SP.diamond(K, HOME, U1, U3, { base: 18.29, mound: 13.11, f1: 64.5, f3: 61.2, softball: true });
  const MC = D.mound, a0 = Math.atan2(HOME[1] - 3 - MC[1], HOME[0] + 22.84 - MC[0]), a1 = Math.atan2(HOME[1] + 22.84 - MC[1], HOME[0] - 3 - MC[0]);
  const SKIN = [...SP.arc(MC, 18.29, a0, a1 < a0 ? a1 + 2 * Math.PI : a1, 28), [HOME[0] - 3, HOME[1] + 3], [HOME[0] + 3, HOME[1] - 3]];
  SP.fill(B.clay, SKIN, 0.03);
  SP.fill(B.clay, circle(HOME, 3.4, 24), 0.032, 0.5);
  SP.fill(B.clay, circle(MC, 2.44, 18), 0.033, 0.5); // pitching circle
  SP.mark(K, [...circle(MC, 2.44, 24), circle(MC, 2.44, 24)[0]], 0.08, 0.045);
  for (const p of [D.H(-4, -9), D.H(-4, 9)]) SP.fill(B.clay, circle(p, 1.1, 14), 0.032, 0.5); // on-deck circles
  // black "Purdue" script in the grass behind home (photo 08)
  { const rt = [-DIR[1], DIR[0]], c = [HOME[0] - DIR[0] * 5.0, HOME[1] - DIR[1] * 5.0], hw = 3.1, hh = 0.85, y = 0.05;
    const at = (a, b) => [c[0] + rt[0] * a + DIR[0] * b, y, c[1] + rt[1] * a + DIR[1] * b];
    B.script.q(at(-hw, -hh), at(hw, -hh), at(hw, hh), at(-hw, hh), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  SP.fill(F.grassA, PITCH, 0.02); SP.fill(F.clay, SKIN, 0.03);

  // ================= outfield wall, distances, foul poles =================
  SP.padWall(K, WALL, 2.4, { side: 1, buf: B.pad, capBuf: B.coping });
  for (let i = 0; i + 1 < WALL.length; i++) { const a = WALL[i], b = WALL[i + 1], t = nrm(sub(b, a)), o = [t[1] * 0.35, -t[0] * 0.35]; S([a, b, [b[0] + o[0], b[1] + o[1]], [a[0] + o[0], a[1] + o[1]]], 0, 2.4); }
  const wallMark = (deg, slot, hw = 1.1) => {
    const bb = deg * D2R, d = [U3[0] * Math.cos(bb) + U1[0] * Math.sin(bb), U3[1] * Math.cos(bb) + U1[1] * Math.sin(bb)];
    const hit = rayHitLine(HOME, d, WALL); if (!hit) return;
    const r = [-d[1], d[0]], p = [hit[0] - d[0] * 0.04, hit[1] - d[1] * 0.04];
    B.nums.q(P3([p[0] - r[0] * hw, p[1] - r[1] * hw], 0.95), P3([p[0] + r[0] * hw, p[1] + r[1] * hw], 0.95), P3([p[0] + r[0] * hw, p[1] + r[1] * hw], 1.95), P3([p[0] - r[0] * hw, p[1] - r[1] * hw], 1.95), 1, 1, [[slot / 4, 0], [(slot + 1) / 4, 0], [(slot + 1) / 4, 1], [slot / 4, 1]]);
  };
  wallMark(3, 0); wallMark(45, 1); wallMark(87, 0); wallMark(22.5, 2, 0.6); wallMark(67.5, 2, 0.6); [12, 33.75, 56.25, 78].forEach((g) => wallMark(g, 3, 0.9));
  for (const [x, z, sx, sz] of [[-2231.8, -944.9, 1, 0], [-2170.7, -1011.0, 0, 1]]) {
    K.cyl(B.precast, x, z, 0.45, FL, 0.3, 8); K.cyl(B.pole, x, z, 0.16, 0.3, 13, 8, 0.12);
    const q = [x + sx * 0.6, z + sz * 0.6]; B.pole.q([x, 2.5, z], [q[0], 2.5, q[1]], [q[0], 11.5, q[1]], [x, 11.5, z], 1, 1);
    F.dark.q([x - 0.15, 0, z], [x + 0.15, 0, z], [x + 0.1, 13, z], [x - 0.1, 13, z], 1, 1);
    S(circle([x, z], 0.25, 6), 0, 13, { noProxy: true });
  }

  // ================= seating =================
  const awaySign = (pts) => { const a = pts[0], b = pts[pts.length - 1], t = nrm(sub(b, a)), n = [-t[1], t[0]], m = lerp2(a, b, 0.5); return (n[0] * (m[0] - HOME[0]) + n[1] * (m[1] - HOME[1])) > 0 ? 1 : -1; };
  const S2F = [[-2241, -999.8], [-2241, -1012], [-2235.6, -1017], [-2224, -1017]];
  const S1F = [[-2244.6, -983.6], [-2244.6, -999.6]], S3F = [[-2224, -1020.2], [-2206.2, -1020.3]];
  const bk2 = awaySign(S2F), TS2 = SP.tiers(K, S2F, bk2, 10, { d: 0.82, rise: 0.36, y0: 1.0, ground: 0, buf: B.standT, riserBuf: B.standR, farBuf: 'dark' });
  const bk1 = awaySign(S1F), T1s = SP.tiers(K, S1F, bk1, 5, { d: 0.82, rise: 0.36, y0: 2.8, ground: 0, buf: B.alu, riserBuf: B.galv });
  const bk3 = awaySign(S3F), T3s = SP.tiers(K, S3F, bk3, 5, { d: 0.82, rise: 0.36, y0: 2.8, ground: 0, buf: B.alu, riserBuf: B.galv });
  SP.wallLine(K, B.pad, SP.offset(S2F, -bk2 * 0.15), 0, 1.05, { t: 0.3, cap: B.coping }); // low black front wall (photo 01)
  // black chairbacks across the main stand, aluminium benches over the dugouts (photos 02, 12, 13)
  chairTris += SP.chairs(K, TS2.rowLines.map((r) => ({ pts: r.pts, y: r.y, toward: HOME, gaps: [[11.6, 12.8], [19.0, 20.2]] })), { w: 0.5, color: 0x1c1d21 }).tris;
  SP.benches(K, T1s, { buf: B.alu }); SP.benches(K, T3s, { buf: B.alu });
  for (const [T, pts, bk, n, y0] of [[TS2, S2F, bk2, 10, 1.0], [T1s, S1F, bk1, 5, 2.8], [T3s, S3F, bk3, 5, 2.8]]) {
    const dd = n * 0.82;
    [[0, dd / 2, y0 + 0.36 * (n / 2) - 0.2], [dd / 2, dd, y0 + 0.36 * (n - 1)]].forEach(([d0, d1, y]) => S([...SP.offset(pts, bk * d0), ...SP.offset(pts, bk * d1).reverse()], 0, y));
    T.solidDone = true;
  }
  // concourse deck (+4.6) between the stands and the buildings
  const CON = [[-2252.1, -983.6], [-2252.1, -1016.7], [-2239.6, -1028.2], [-2206.2, -1028.2], ...[...T1s.backPts, ...TS2.backPts, ...T3s.backPts].reverse()];
  SP.fill(B.conc, CON, 4.6, 0.3); S(CON, 0, 4.6); noGrass.push(CON);
  for (const [pts, bk] of [[S2F, bk2], [S1F, bk1], [S3F, bk3]]) noGrass.push([...SP.offset(pts, -bk * 1.5), ...SP.offset(pts, bk * 9.5).reverse()]);
  const conEdge = [[[-2248.6, -983.6], [-2252.1, -983.6], [-2252.1, -1000]], [[-2224, -1028.2], [-2206.2, -1028.2], T3s.backPts[T3s.backPts.length - 1]]];
  for (const e of conEdge) {
    SP.wallLine(K, B.brick, e, FL, 4.6, { t: 0.3, cap: B.stone, su: BSU, sv: BSV, far: F.brick });
    for (let i = 0; i + 1 < e.length; i++) SP.bar3(B.iron, P3(e[i], 5.65), P3(e[i + 1], 5.65), 0.035);
    for (const { p } of SP.along(e, 2.0)) K.cyl(B.iron, p[0], p[1], 0.03, 4.6, 5.65, 4);
  }
  // rails along the back of the stands
  for (const T of [T1s, TS2, T3s]) { const r = T.backPts; for (let i = 0; i + 1 < r.length; i++) SP.bar3(B.iron, P3(r[i], 5.6), P3(r[i + 1], 5.6), 0.03); }
  // walkway down from the west strip at the north end (stair)
  for (let k = 0; k < 14; k++) { const z0 = -983.6 + 0.3 * k; K.prism(B.precast, [[-2252.0, z0], [-2248.7, z0], [-2248.7, z0 + 0.3], [-2252.0, z0 + 0.3]], 0, 4.6 - 0.33 * k, 1, 1); }

  // ================= dugouts =================
  const dugout = (a, b, depth) => {
    const fr = SP.frame(a, sub(b, a)), Ld = Math.hypot(b[0] - a[0], b[1] - a[1]), Lp = (s, d) => fr.L(s, d);
    SP.fill(B.conc, SP.rectRing(fr, 0, 0, Ld, depth), 0.03, 0.3);
    SP.wallLine(K, B.brick, [Lp(-0.15, depth + 0.15), Lp(Ld + 0.15, depth + 0.15)], FL, 2.45, { t: 0.3, su: BSU, sv: BSV });
    for (const s of [-0.15, Ld + 0.15]) SP.wallLine(K, B.brick, [Lp(s, 0), Lp(s, depth + 0.15)], FL, 2.45, { t: 0.3, su: BSU, sv: BSV });
    const roof = SP.rectRing(fr, -0.35, -0.4, Ld + 0.35, depth + 0.3);
    K.prism(B.pad, roof, 2.45, 2.8, 1, 1, { top: false, bottom: true });
    const [r0, r1, r2, r3] = roof;
    B.dugTxt.q(P3(r3, 2.8), P3(r2, 2.8), P3(r1, 2.8), P3(r0, 2.8), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    K.prism(F.dark, roof, 0, 2.8, 1, 1);
    for (let s = 0.3; s < Ld; s += Math.max(3, Ld / Math.round(Ld / 4))) { const p = Lp(s, 0.05); K.cyl(B.iron, p[0], p[1], 0.06, 0, 2.45, 6); }
    SP.bar3(B.iron, P3(Lp(0, 0.2), 1.0), P3(Lp(Ld, 0.2), 1.0), 0.03);
    K.prism(B.alu, SP.rectRing(fr, 0.4, depth - 0.75, Ld - 0.4, depth - 0.3), 0.4, 0.46, 1, 1, { bottom: true });
    S(SP.rectRing(fr, -0.3, 0, Ld + 0.3, depth + 0.3), 0, 2.8);
  };
  dugout([-2241, -999.5], [-2241, -983.6], 3.6); // 1B (visitors), faces east
  dugout([-2206.2, -1017], [-2224, -1017], 3.2); // 3B (home), faces south

  // ================= backstop + foul fences =================
  SP.net(K, [[-2240.7, -984.5], [-2240.7, -1012.1], [-2235.5, -1016.75], [-2207, -1016.75]], 10.5, { y0: 1.0, post: 9.5, poleR: 0.085 });
  for (const fw of [[[-2240.6, -983.6], [-2240.4, -946.1]], [[-2206.2, -1016.5], [-2170.9, -1015.7]]]) {
    SP.wallLine(K, B.dark, fw, FL, 1.1, { t: 0.25, cap: B.coping, far: F.dark });
    SP.chainLink(K, fw, 1.3, { y0: 1.1, black: true, post: 3 });
    S(stripRing(fw, 0.3), 0, 2.4);
  }

  // ================= press-box block + canopy =================
  const blockRing = SP.rectRing(PF, -8.5, -13.2, 8.5, -3.2), BH = 13.2;
  for (const f of K.ringFaces(blockRing)) {
    const dv = f.n[0] * PF.v[0] + f.n[1] * PF.v[1], Lf = f.L;
    if (dv > 0.9) { // field façade
      const gl0 = 8.45, gl1 = 10.75;
      K.wall(B.brick, f, 0, 0, Lf, BH + 0.6, [[0.9, 4.6, Lf - 0.9, 7.9], [0.5, gl0, Lf - 0.5, gl1]], BSU, BSV);
      K.quad(B.dark, f, 0.9, 4.6, Lf - 0.9, 7.9, -1.3);
      for (const s of [0.9, Lf - 0.9]) B.brick.q(f.P(s, 4.6, s < 1 ? 0 : -1.3), f.P(s, 4.6, s < 1 ? -1.3 : 0), f.P(s, 7.9, s < 1 ? -1.3 : 0), f.P(s, 7.9, s < 1 ? 0 : -1.3), BSU, BSV);
      // concession counters + roll-up shutters (white) in 3 bays
      const nb = 3, bw = (Lf - 1.8) / nb;
      for (let i = 0; i < nb; i++) { const s0 = 0.9 + bw * i + 0.5, s1 = s0 + bw - 1.0; K.blk(B.white, f, s0, 4.6, s1, 5.7, -1.3, -0.9); K.quad(B.white, f, s0, 7.0, s1, 7.6, -1.25); }
      for (let i = 1; i < nb; i++) K.blk(B.brick, f, 0.9 + bw * i - 0.35, 4.6, 0.9 + bw * i + 0.35, 7.9, -1.3, 0, BSU, BSV);
      K.blk(B.stone, f, 0, 7.9, Lf, 8.45, 0, 0.1);
      K.curtain(f, 0.5, gl0, Lf - 0.5, gl1, { bay: (Lf - 1) / 9, dep: 0.15, mbuf: B.white, tint: [0.16, 0.2, 0.24] });
      K.blk(B.stone, f, 0, gl1, Lf, gl1 + 0.2, 0, 0.12);
      B.letters.q(f.P(1.2, 11.15, 0.05), f.P(Lf - 1.2, 11.15, 0.05), f.P(Lf - 1.2, 12.45, 0.05), f.P(1.2, 12.45, 0.05), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      K.blk(B.stone, f, 0, BH + 0.35, Lf, BH + 0.6, 0, 0.06);
    } else if (dv < -0.9) { // rear (above the entrance block)
      const holes = []; for (let i = 0; i < 5; i++) { const c = (Lf * (i + 0.5)) / 5; holes.push([c - 0.8, 10.4, c + 0.8, 12.2]); }
      K.wall(B.brick, f, 0, 9.5, Lf, BH + 0.6, holes, BSU, BSV);
      for (const h of holes) K.win(f, h[0], h[1], h[2], h[3], { dep: 0.2, reveal: B.brick, frame: B.white, fw: 0.05, flatFrame: true, sill: { buf: B.stone } });
      K.blk(B.stone, f, 0, BH + 0.35, Lf, BH + 0.6, 0, 0.06);
    } else { K.wall(B.brick, f, 0, 10.8, Lf, BH + 0.6, [], BSU, BSV); K.blk(B.stone, f, 0, BH + 0.35, Lf, BH + 0.6, 0, 0.06); }
  }
  K.flatRoof(blockRing, BH, { ph: 0.6 });
  K.prism(F.brick, blockRing, 0, BH + 0.6, 1, 1, { top: false });
  S(blockRing, 0, BH + 0.6);
  // canopy (photos 01, 04, 06): one folded roof over the whole field façade, flat over the press block, the two end panels over
  // the 45-degree wings rising straight to the tips; deep white fascia, ribbed pale soffit, white V-arms from the parapet.
  {
    const FAC = [[-2252.1, -1003.4], [-2252.1, -1016.7], [-2239.6, -1028.2], [-2226.7, -1028.2]]; // field façade (wings + block)
    const FR = SP.offset(FAC, 2.6), BK = SP.offset(FAC, -8.0), NS = 8, NB = 4, RISE = 2.7;
    const yF0 = 16.1, yB0 = 14.75; // front (fascia top) / back edge heights over the flat centre
    const hAt = (k, t) => (k === 0 ? RISE * (1 - t) : k === 2 ? RISE * t : 0);
    const pt = (k, i, j) => { const t = i / NS, f = j / NB, fp = lerp2(FR[k], FR[k + 1], t), bp = lerp2(BK[k], BK[k + 1], t), p = lerp2(bp, fp, f), h = hAt(k, t); return [p[0], yB0 + h * 0.75 + (yF0 - yB0 + h * 0.25) * f, p[1]]; };
    const dn = (p, d = 0.35) => [p[0], p[1] - d, p[2]];
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < NS; i++) for (let j = 0; j < NB; j++) { const a = pt(k, i, j), b = pt(k, i + 1, j), c = pt(k, i + 1, j + 1), d = pt(k, i, j + 1); B.canopy.q(a, d, c, b, 1, 1); B.under.q(dn(a), dn(b), dn(c), dn(d), 0.35, 0.35); }
      F.canopy.q(pt(k, 0, 0), pt(k, 0, NB), pt(k, NS, NB), pt(k, NS, 0), 1, 1);
      for (let i = 0; i < NS; i++) { const a = pt(k, i, NB), b = pt(k, i + 1, NB); B.canopy.q(dn(a, 1.0), dn(b, 1.0), b, a, 1, 1); B.canopy.q(dn(b, 1.0), dn(a, 1.0), dn(a, 0.35), dn(b, 0.35), 1, 1); const c = pt(k, i, 0), d = pt(k, i + 1, 0); B.canopy.q(c, d, dn(d, 0.5), dn(c, 0.5), 1, 1); }
      // ribs on the soffit (every ~1.7 m), front-to-back
      for (let i = 0; i <= NS; i++) if (k === 1 || i < NS) SP.bar3(B.white, dn(pt(k, i, 0), 0.45), dn(pt(k, i, NB), 0.9), 0.07);
    }
    for (const [k, i] of [[0, 0], [2, NS]]) for (let j = 0; j < NB; j++) { const a = pt(k, i, j), b = pt(k, i, j + 1); B.canopy.q(dn(a, 0.5), dn(b, 1.0), b, a, 1, 1); B.canopy.q(a, b, dn(b, 1.0), dn(a, 0.5), 1, 1); }
    // white V-arms: from the parapet line up to the fascia, two per panel (the angled members in photo 01)
    const top = BH + 0.6;
    for (let k = 0; k < 3; k++) for (const t of [0.22, 0.78]) {
      const base = lerp2(FAC[k], FAC[k + 1], t), hi = pt(k, t * NS, NB - 0.1), sp = nrm(sub(FAC[k + 1], FAC[k]));
      for (const sgn of [-1, 1]) { const q = [hi[0] + sp[0] * sgn * 1.1, hi[1] - 0.95, hi[2] + sp[1] * sgn * 1.1]; SP.bar3(B.white, P3(base, top), q, 0.1, 6); }
    }
    // round posts from the roofs to the soffit along the back third (all roofs now at the same parapet height)
    for (let k = 0; k < 3; k++) for (const t of k === 1 ? [0.0, 0.5, 1.0] : [0.15, 0.6]) {
      const j = NB * 0.25, p = pt(k, t * NS, j), q = [p[0], p[2]];
      K.cyl(B.white, q[0], q[1], 0.13, BH, p[1] - 0.4, 8); S(circle(q, 0.2, 6), BH, p[1] - 0.4, { noProxy: true });
    }
  }

  // ================= side wings (suites) =================
  const wing = (ring, fieldN, suite, skipN) => {
    for (const f of K.ringFaces(ring)) {
      const dn = f.n[0] * fieldN[0] + f.n[1] * fieldN[1], sk = f.n[0] * skipN[0] + f.n[1] * skipN[1];
      if (sk > 0.98) continue; // shared with the press-box block
      const Lf = f.L, top = BH + 0.6; // level with the press block (photos 01, 05: one parapet line)
      if (dn > 0.95) { // concourse façade: openings at +4.6, suite glazing + balcony above
        const s0 = Math.min(f.at(...suite[0]), f.at(...suite[1])), s1 = Math.max(f.at(...suite[0]), f.at(...suite[1]));
        const holes = [[s0, 7.9, s1, 10.1]], n = Math.max(1, Math.floor(Lf / 5));
        for (let i = 0; i < n; i++) { const c = (Lf * (i + 0.5)) / n; holes.push([c - 1.1, 4.6, c + 1.1, 7.0]); }
        K.wall(B.brick, f, 0, 0, Lf, top, holes, BSU, BSV);
        for (const h of holes.slice(1)) { K.quad(B.dark, f, h[0], h[1], h[2], h[3], -0.6); K.blk(B.white, f, h[0], 6.4, h[2], 7.0, -0.6, -0.4); B.brick.q(f.P(h[0], h[1], 0), f.P(h[0], h[1], -0.6), f.P(h[0], h[3], -0.6), f.P(h[0], h[3], 0), BSU, BSV); B.brick.q(f.P(h[2], h[1], -0.6), f.P(h[2], h[1], 0), f.P(h[2], h[3], 0), f.P(h[2], h[3], -0.6), BSU, BSV); K.blk(B.stone, f, h[0] - 0.1, h[3], h[2] + 0.1, h[3] + 0.2, 0, 0.05); }
        K.curtain(f, s0, 7.9, s1, 10.1, { bay: (s1 - s0) / Math.round((s1 - s0) / 1.5), dep: 0.12, mbuf: B.white, tint: [0.16, 0.2, 0.24] });
        K.blk(B.precast, f, s0 - 0.4, 7.55, s1 + 0.4, 7.9, 0, 2.1); // balcony slab
        K.blk(B.stone, f, s0 - 0.4, 7.9, s1 + 0.4, 9.15, 1.85, 2.1); // solid cream balcony front (photo 01)
        for (const s of [s0 - 0.4, s1 + 0.15]) K.blk(B.stone, f, s, 7.9, s + 0.25, 9.15, 0, 1.85);
        SP.bar3(B.iron, f.P(s0 - 0.3, 9.25, 2.0), f.P(s1 + 0.3, 9.25, 2.0), 0.025);
        K.blk(B.stone, f, 0, 7.0, Lf, 7.25, 0, 0.06);
        K.win(f, Lf - 2.3 > s1 + 0.6 ? Lf - 2.3 : 0.5, 10.9, (Lf - 2.3 > s1 + 0.6 ? Lf - 2.3 : 0.5) + 1.4, 12.6, { dep: 0.2, reveal: B.brick, frame: B.white, fw: 0.05, flatFrame: true, sill: { buf: B.stone }, tint: [0.18, 0.21, 0.25] });
        K.blk(B.stone, f, 0, BH + 0.35, Lf, BH + 0.6, 0, 0.06);
      } else {
        const holes = [], n = Math.max(1, Math.floor(Lf / 4.2));
        for (let i = 0; i < n; i++) { const c = (Lf * (i + 0.5)) / n; holes.push([c - 0.7, 1.4, c + 0.7, 3.4], [c - 0.7, 6.0, c + 0.7, 8.6]); }
        K.wall(B.brick, f, 0, 1, Lf, top, holes, BSU, BSV); K.blk(B.stone, f, 0, FL, Lf, 1, 0, 0.08);
        for (const y of [4.5, 10.9, BH + 0.35]) K.blk(B.stone, f, 0, y, Lf, y + 0.25, 0, 0.06);
        for (const h of holes) K.win(f, h[0], h[1], h[2], h[3], { dep: 0.2, reveal: B.brick, frame: B.white, fw: 0.05, flatFrame: true, sill: { buf: B.stone }, tint: [0.18, 0.21, 0.25] });
      }
    }
    K.flatRoof(ring, BH, { ph: 0.6 }); K.prism(F.brick, ring, 0, BH + 0.6, 1, 1, { top: false }); S(ring, 0, BH + 0.6);
  };
  wing(WWING, [1, 0], [[-2252.1, -1012], [-2252.1, -1004]], [0.677, -0.736]);
  wing(NWING, [0, 1], [[-2236, -1028.2], [-2228, -1028.2]], [-0.677, 0.736]);

  // ================= NW entrance: link block, two towers, sign =================
  {
    for (const f of K.ringFaces(ENTR)) {
      const Lf = f.L, main = f.L > 12; // the entrance façade between the towers
      const holes = main ? [[Lf / 2 - 2.6, 0, Lf / 2 + 2.6, 3.2], [Lf / 2 - 3.2, 5.2, Lf / 2 + 3.2, 8.4]] : [];
      K.wall(B.brick, f, 0, 0.9, Lf, 9.6, holes, BSU, BSV); K.blk(B.stone, f, 0, FL, Lf, 0.9, 0, 0.08); K.blk(B.stone, f, 0, 9.3, Lf, 9.6, 0, 0.06);
      if (main) {
        K.curtain(f, Lf / 2 - 2.6, 0, Lf / 2 + 2.6, 3.2, { bay: 1.3, dep: 0.25, mbuf: B.frame, rows: [2.4], tint: [0.14, 0.17, 0.2] });
        K.blk(B.stone, f, Lf / 2 - 3.0, 3.2, Lf / 2 + 3.0, 3.5, 0, 0.3);
        B.sign.q(f.P(Lf / 2 - 2.2, 3.7, 0.05), f.P(Lf / 2 + 2.2, 3.7, 0.05), f.P(Lf / 2 + 2.2, 4.95, 0.05), f.P(Lf / 2 - 2.2, 4.95, 0.05), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
        K.curtain(f, Lf / 2 - 3.2, 5.2, Lf / 2 + 3.2, 8.4, { bay: 1.6, dep: 0.15, mbuf: B.white, tint: [0.16, 0.2, 0.24] });
      }
    }
    K.flatRoof(ENTR, 9.0, { ph: 0.6 }); K.prism(F.brick, ENTR, 0, 9.6, 1, 1, { top: false }); S(ENTR, 0, 9.6);
    const TF = (c) => SP.frame(c, TD);
    for (const c of [T1, T2]) {
      const fr = TF(c), ring = SP.rectRing(fr, -3, -3, 3, 3), TH = 14.2;
      for (const f of K.ringFaces(ring)) {
        // photo 07: brick shaft with one tall glazed slot, cream cast-stone top storey carrying a P medallion
        const Lf = f.L, CS = TH - 3.0, slot = [[Lf / 2 - 0.6, 1.8, Lf / 2 + 0.6, CS - 1.2]];
        K.wall(B.brick, f, 0, 0.9, Lf, CS, slot, BSU, BSV); K.blk(B.stone, f, 0, FL, Lf, 0.9, 0, 0.08);
        K.wall(B.stone, f, 0, CS, Lf, TH, [], 0.5, 0.5);
        K.blk(B.stone, f, -0.1, CS - 0.25, Lf + 0.1, CS, 0, 0.12); K.blk(B.stone, f, -0.15, TH - 0.35, Lf + 0.15, TH, 0, 0.18);
        K.curtain(f, Lf / 2 - 0.6, 1.8, Lf / 2 + 0.6, CS - 1.2, { bay: 1.2, dep: 0.2, rows: Array.from({ length: 4 }, (_, i) => 1.8 + (CS - 3.0) * (i + 1) / 5), mbuf: B.frame, tint: [0.12, 0.15, 0.19] }); // dark glass, thin dark mullions (white rows read as a ladder)
        K.blk(B.stone, f, Lf / 2 - 0.75, 1.65, Lf / 2 + 0.75, 1.8, 0, 0.08);
        B.clock.q(f.P(Lf / 2 - 0.8, TH - 2.35, 0.04), f.P(Lf / 2 + 0.8, TH - 2.35, 0.04), f.P(Lf / 2 + 0.8, TH - 0.75, 0.04), f.P(Lf / 2 - 0.8, TH - 0.75, 0.04), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
      const er = SP.rectRing(fr, -3.45, -3.45, 3.45, 3.45);
      K.prism(B.white, er, TH, TH + 0.35, 1, 1, { bottom: true, top: false });
      const ap = [c[0], TH + 4.6, c[1]];
      for (let i = 0; i < 4; i++) { const a = er[i], b = er[(i + 1) % 4]; B.pyr.tri([a[0], TH + 0.35, a[1]], [b[0], TH + 0.35, b[1]], ap, [0, 0], [4, 0], [2, 3]); F.canopy.tri([a[0], TH + 0.35, a[1]], [b[0], TH + 0.35, b[1]], ap, [0, 0], [1, 0], [0.5, 1]); }
      K.cyl(B.iron, c[0], c[1], 0.06, TH + 4.5, TH + 6.2, 6, 0.02);
      K.prism(F.brick, ring, 0, TH, 1, 1, { top: false });
      S(ring, 0, TH + 4.6);
    }
    // forecourt: brick retaining wall + black picket fence (photo 07), plaza
    const tf = TF(T1), wl = [tf.L(-7, -9), tf.L(28, -9)];
    SP.wallLine(K, B.brick, wl, FL, 1.5, { t: 0.35, cap: B.stone, su: BSU, sv: BSV, far: F.brick });
    { const L = SP.plen(wl), a = wl[0], b = wl[1]; // pickets as one textured panel (0.15 m pitch); per-picket rods shimmered into dots
      B.picket.q([a[0], 1.55, a[1]], [b[0], 1.55, b[1]], [b[0], 2.85, b[1]], [a[0], 2.85, a[1]], 1, 1, [[0, 0], [L / 0.15, 0], [L / 0.15, 1], [0, 1]]); }
    for (const { p } of SP.along(wl, 2.4)) K.cyl(B.iron, p[0], p[1], 0.04, 1.5, 2.95, 6);
    for (const y of [1.65, 2.75]) SP.bar3(B.iron, P3(wl[0], y), P3(wl[1], y), 0.025);
    S(stripRing(wl, 0.4), 0, 2.9);
    // black chain-and-post rope along the lawn edge below the wall (photo 07)
    { const rl = [tf.L(-6, -11.6), tf.L(27, -11.6)], ps = SP.along(rl, 3.3).map((q) => q.p);
      for (const p of ps) K.cyl(B.iron, p[0], p[1], 0.035, 0, 1.0, 6);
      S(stripRing(rl, 0.12), 0, 1.0, { noProxy: true });
      for (let i = 0; i + 1 < ps.length; i++) { const a = ps[i], b = ps[i + 1], m = lerp2(a, b, 0.5); SP.bar3(B.iron, P3(a, 0.9), P3(lerp2(a, m, 0.5), 0.72), 0.012, 3); SP.bar3(B.iron, P3(lerp2(a, m, 0.5), 0.72), P3(lerp2(m, b, 0.5), 0.72), 0.012, 3); SP.bar3(B.iron, P3(lerp2(m, b, 0.5), 0.72), P3(b, 0.9), 0.012, 3); } }
    noGrass.push([[-2278, -998], [-2261, -998], [-2261, -1022], [-2258.9, -1024.1], [-2257, -1032], [-2254.8, -1034.5], [-2241.35, -1039.8], [-2238, -1039.5], [-2236, -1047], [-2278, -1047]], [[-2278, -998], [-2264, -998], [-2264, -945], [-2278, -945]], [...SP.offset(wl, 0.4), ...SP.offset(wl, 8).reverse()]);
    SP.fill(B.conc, [[-2278, -998], [-2261, -998], [-2261, -1022], [-2258.9, -1024.1], [-2257, -1032], [-2254.8, -1034.5], [-2241.35, -1039.8], [-2238, -1039.5], [-2236, -1047], [-2278, -1047]], 0.035, 0.3);
    SP.fill(B.conc, [[-2278, -998], [-2264, -998], [-2264, -945], [-2278, -945]], 0.035, 0.3);
  }

  // ================= indoor training building (way/1072159892) =================
  const tBar = (pts, w, eave, ridge) => {
    K.bar(pts, w, eave, ridge, {
      ends: ['hip', 'hip'], roof: 'roofT', farWall: 'brick', su: BSU, sv: BSV, ov: 0.5, soffit: 'white', rsu: 0.6, rsv: 0.6,
      wallFn: (f, y0, y1, info) => {
        const holes = [], n = Math.max(1, Math.floor(f.L / 6));
        if (info.side !== undefined) for (let i = 0; i < n; i++) { const c = (f.L * (i + 0.5)) / n; holes.push([c - 1.0, 3.6, c + 1.0, 5.4]); }
        K.wall(B.brick, f, 0, 0.8, f.L, y1, holes, BSU, BSV); K.blk(B.stone, f, 0, FL, f.L, 0.8, 0, 0.06);
        for (const h of holes) K.win(f, h[0], h[1], h[2], h[3], { dep: 0.15, reveal: B.brick, frame: B.white, fw: 0.05, flatFrame: true, sill: { buf: B.stone } });
      },
    });
    const t = nrm(sub(pts[1], pts[0])), n = [-t[1] * w / 2, t[0] * w / 2];
    S([[pts[0][0] + n[0], pts[0][1] + n[1]], [pts[1][0] + n[0], pts[1][1] + n[1]], [pts[1][0] - n[0], pts[1][1] - n[1]], [pts[0][0] - n[0], pts[0][1] - n[1]]], 0, (eave + ridge) / 2);
  };
  tBar([[-2218.6, -1036], [-2183.7, -1036]], 12, 6.5, 10);
  tBar([[-2178.2, -1037.8], [-2154, -1037.8]], 16.2, 7.0, 11.5);
  { const ring = [[-2183.9, -1040.1], [-2178.0, -1040.1], [-2178.0, -1032.8], [-2183.9, -1032.8]];
    for (const f of K.ringFaces(ring)) { K.wall(B.brick, f, 0, 0, f.L, 6.0, f.L > 6.5 ? [] : [[f.L / 2 - 1.2, 0, f.L / 2 + 1.2, 2.6]], BSU, BSV); if (f.L < 6.5) K.curtain(f, f.L / 2 - 1.2, 0, f.L / 2 + 1.2, 2.6, { bay: 1.2, dep: 0.15, mbuf: B.frame }); }
    K.flatRoof(ring, 5.6, { ph: 0.4 }); S(ring, 0, 6.0); }

  // ================= bullpens =================
  const pen = (ring, lanes, fence) => {
    SP.fill(B.turfA, ring, 0.025, 0.25); noGrass.push(ring);
    for (const [m, h] of lanes) {
      SP.fill(B.clay, circle(m, 1.3, 14), 0.03, 0.5); K.obox(B.white, m[0], m[1], Math.atan2(h[1] - m[1], h[0] - m[0]) + Math.PI / 2, 0.305, 0.075, 0, 0.06);
      SP.fill(B.clay, circle(h, 1.3, 12), 0.03, 0.5); SP.fill(B.white, [[h[0] - 0.2, h[1] - 0.2], [h[0] + 0.2, h[1] - 0.2], [h[0] + 0.2, h[1] + 0.2], [h[0] - 0.2, h[1] + 0.2]], 0.04, 1);
    }
    SP.chainLink(K, fence, 2.4, { black: true, post: 3 });
  };
  pen([[-2256, -953], [-2242, -953], [-2242, -975], [-2256, -975]], [[[-2252, -957], [-2252, -970.1]], [[-2246.5, -957], [-2246.5, -970.1]]], [[-2242, -953], [-2256, -953], [-2256, -975], [-2242, -975]]);
  pen([[-2197, -1027], [-2172, -1027], [-2172, -1017.6], [-2197, -1017.6]], [[[-2176.5, -1024.5], [-2189.6, -1024.5]], [[-2176.5, -1020.2], [-2189.6, -1020.2]]], [[-2172, -1017.4], [-2172, -1027], [-2197, -1027], [-2197, -1017.4]]);
  SP.net(K, [[-2196.5, -1026.6], [-2192.5, -1026.6]], 4, { post: 4, poleR: 0.05 });

  // ================= videoboard (LF), light poles, flag =================
  const sbYaw = Math.atan2(HOME[1] - -1004, HOME[0] - -2159);
  SP.scoreboard(K, -2159, -1004, sbYaw, 9.2, 5.4, 4.4, 'board', { depth: 0.9, cols: 4, colR: 0.22 });
  S(circle([-2159, -1004], 1.2, 8), 0, 10.0);
  for (const [x, z] of [[-2221, -1033.5], [-2263, -990], [-2160, -982], [-2206, -940.5], [-2240, -941], [-2198, -1029.5]]) {
    SP.lightTower(K, x, z, 27, FC[0], FC[1], { rows: 3, cols: 4, r0: 0.4, r1: 0.2 });
    S(circle([x, z], 0.65, 8), 0, 1.2, { noProxy: true });
  }
  K.cyl(B.precast, -2165.5, -1024, 0.45, FL, 0.3, 8); K.cyl(B.white, -2165.5, -1024, 0.12, 0.3, 15, 8, 0.05);
  S(circle([-2165.5, -1024], 0.2, 6), 0, 15, { noProxy: true });
  // service path round the outfield + walk to the entrance
  SP.line(B.conc, [[-2264, -944], [-2240, -940.5], [-2205, -938.8], [-2170, -950], [-2156, -975], [-2154, -1000], [-2156, -1022]], 2.6, 0.035);

  const res = K.finish({ solids, centre: [-2205, -992], trees: [], stats: { chairs: chairTris } });
  res.stats.tris += chairTris;
  res.group.position.y = baseY;
  const view = { x: -2185.5, z: -957.5 }; // (-2186,-961) was a blocked nav cell
  view.yaw = Math.atan2(-(-2240 - view.x), -(-1020 - view.z));
  return { ...res, terrainAware: true, replaces: ['way/823935272', 'way/1072159884', 'way/1072159892'], clear: [SITE], noGrass, view };
}

function rayHitLine(o, d, poly) {
  let best = null, bt = 1e9;
  for (let i = 0; i + 1 < poly.length; i++) {
    const a = poly[i], e = sub(poly[i + 1], a), den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-9) continue;
    const w = sub(a, o), t = (w[0] * e[1] - w[1] * e[0]) / den, s = (w[0] * d[1] - w[1] * d[0]) / den;
    if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6 && t < bt) { bt = t; best = [a[0] + e[0] * s, a[1] + e[1] * s]; }
  }
  return best;
}
function drawNums(c, W, H) { // atlas: 210 | 220 | P | B1G
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#f1f1ee'; c.font = 'bold 170px Arial Black, Arial'; c.fillText('210', 128, 136, 236); c.fillText('220', 384, 136, 236);
  c.fillStyle = '#c9a54c'; c.font = 'bold 220px Georgia'; c.fillText('P', 640, 140);
  c.fillStyle = '#f1f1ee'; c.font = 'bold 150px Arial Black, Arial'; c.fillText('B1G', 896, 136, 236);
}
function drawBoard(c, W, H) { // PURDUE SOFTBALL header, graphic panel, line score, BITTINGER STADIUM + B1G footer
  c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#1a1a1e'; c.fillRect(0, 0, W, 86); c.fillStyle = '#c9a54c'; c.fillRect(0, 82, W, 6);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e9e6dc'; c.font = 'italic bold 60px Arial Black, Arial'; c.fillText('PURDUE SOFTBALL', W / 2, 45);
  const g = c.createLinearGradient(0, 100, W, 380); g.addColorStop(0, '#3a2a5a'); g.addColorStop(1, '#141018'); c.fillStyle = g; c.fillRect(16, 98, W - 32, 290);
  c.fillStyle = '#efe9da'; c.font = 'bold 74px Arial Black, Arial'; c.fillText('BOILER UP!', W / 2, 200);
  c.fillStyle = '#c9a54c'; c.font = 'bold 40px Arial'; c.fillText('#7  KELLY  .344  AVG  9 HR', W / 2, 300);
  c.fillStyle = '#121216'; c.fillRect(16, 400, W - 32, 150); c.font = 'bold 30px Arial'; c.fillStyle = '#c9a54c';
  const x0 = 330, cw = 56; for (let i = 0; i < 7; i++) c.fillText(String(i + 1), x0 + cw * i, 426); ['R', 'H', 'E'].forEach((t, i) => c.fillText(t, x0 + cw * 7.6 + cw * 1.2 * i, 426));
  c.fillStyle = '#e9e6dc'; c.textAlign = 'left'; c.fillText('VISITORS', 40, 470); c.fillText('PURDUE', 40, 520); c.textAlign = 'center';
  [[0, 0, 1, 0, 0], [2, 0, 0, 1, 3]].forEach((row, r) => { row.forEach((v, i) => c.fillText(String(v), x0 + cw * i, 470 + 50 * r)); [[1, 4, 0], [6, 8, 1]][r].forEach((v, i) => c.fillText(String(v), x0 + cw * 7.6 + cw * 1.2 * i, 470 + 50 * r)); });
  c.fillStyle = '#c9a54c'; c.fillRect(0, 560, W, 4); c.fillStyle = '#e9e6dc'; c.font = 'bold 46px Arial'; c.fillText('BITTINGER STADIUM', W / 2 - 80, 604); c.font = 'bold 44px Arial Black, Arial'; c.fillText('B1G', W - 110, 604);
}
function drawClock(c, W, H) { // P medallion: dark ring, silver band, white disc, black motion P (photo 07)
  const r = W / 2 - 6, cx = W / 2, cy = H / 2;
  c.fillStyle = '#1f2023'; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
  c.fillStyle = '#b9bcbf'; c.beginPath(); c.arc(cx, cy, r - 14, 0, 7); c.fill();
  c.fillStyle = '#f4f3ef'; c.beginPath(); c.arc(cx, cy, r - 26, 0, 7); c.fill();
  c.font = 'italic bold 150px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#17181a'; c.fillText('P', cx + 4, cy + 8);
}
