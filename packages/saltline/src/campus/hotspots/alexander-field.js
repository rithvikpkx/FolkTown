// Ross Alexander Field (Purdue baseball, opened 2013), hero module for alt/fields-corec (NW athletic complex).
// Layout from OSM (pitch way/283069985, stadium way/1072159891, LF building way/874229042, cage way/1251768058, skin/infield
// 1292474912/3) + ESRI aerial; elevations/materials from venue photos (reference/alt/alexander-field/).
// Red-brick horseshoe grandstand behind home: cast-stone bands, arcade concourse at +3.9, press-box glazing, cream
// "ALEXANDER FIELD" letters, wing canopy sweeping up toward the tall 3B block, backstop net to the canopy edge; SW clock tower + drum
// stair; dugouts with BOILERMAKERS roofs, aluminium bleachers down both lines on raised decks; navy padded wall with
// yellow distances, foul poles, LF/RF bullpens, LF clubhouse/storage bars, batting cage, 8 light towers, scoreboard.
import { std } from './lib/common.js';
import { kit, pbr } from './lib/g5-farwest-kit.js';
import * as SP from './lib/alt-fields-corec-sports.js';

const ID = 'alexander-field';
const D2R = Math.PI / 180;
const HOME = [-2341.2, -1120.4], U1 = [1, 0], U3 = [0, -1], AIM = [-2300, -1165];
const P = (r, th) => [HOME[0] + r * Math.cos(th * D2R), HOME[1] + r * Math.sin(th * D2R)];
const thOf = (p) => { let a = Math.atan2(p[1] - HOME[1], p[0] - HOME[0]) / D2R; if (a < 0) a += 360; return a; };
const TE = 83.5, TW = 192.6, T1 = 102.6, T3 = 173; // grandstand building: east end, west end, block joints
const RB = (th) => 31 + ((28 - 31) * (th - TE)) / (TW - TE); // building inner (field-side) face radius
const fz1 = (x) => -1102.6 - 12.6 * ((x + 2340.4) / 80.7); // 1B fence z(x)
const fx3 = (z) => -2358.4 + 13.2 * ((-1121.2 - z) / 82.1); // 3B fence x(z)
const SITE = [[-2396, -1246], [-2224, -1246], [-2224, -1068], [-2396, -1068]];
const PITCH = [[-2345.2, -1223.6], [-2345.2, -1203.3], [-2358.4, -1121.2], [-2357.4, -1114.6], [-2354.2, -1109.2], [-2348.8, -1104.1], [-2340.4, -1102.6], [-2259.7, -1115.2], [-2241.0, -1115.8], [-2241.1, -1152.3], [-2238.1, -1163.9], [-2246.2, -1199.9], [-2262.0, -1215.4], [-2298.6, -1223.7]];
const WALL = [[-2345.2, -1203.3], [-2345.2, -1223.6], [-2298.6, -1223.7], [-2262, -1215.4], [-2246.2, -1199.9], [-2238.1, -1163.9], [-2241.1, -1152.3], [-2241, -1115.8], [-2259.7, -1115.2]];
const SKIN = [[-2335.8, -1118.4], [-2336.5, -1117.1], [-2337.4, -1116.1], [-2340.3, -1115.2], [-2342.2, -1115.2], [-2344.3, -1115.9], [-2345.2, -1117.5], [-2346.1, -1118.8], [-2346.0, -1120.3], [-2345.0, -1123.3], [-2343.2, -1124.7], [-2342.2, -1125.2], [-2342.3, -1158.4], [-2339.6, -1159.6], [-2335.1, -1161.1], [-2330.2, -1162.0], [-2325.6, -1162.2], [-2320.5, -1161.8], [-2314.8, -1159.4], [-2311.5, -1157.4], [-2308.3, -1154.5], [-2304.6, -1150.7], [-2301.9, -1145.9], [-2300.0, -1141.0], [-2298.9, -1135.3], [-2298.7, -1130.4], [-2299.3, -1125.8], [-2300.9, -1121.6], [-2302.7, -1118.5]];
const IGRASS = [[-2317.3, -1120.4], [-2317.3, -1123.9], [-2314.1, -1126.3], [-2313.9, -1144.1], [-2316.7, -1147.1], [-2334.5, -1146.7], [-2336.9, -1143.8], [-2340.2, -1143.7], [-2340.2, -1125.5], [-2338.1, -1125.2], [-2336.9, -1124.0], [-2335.7, -1122.3], [-2335.2, -1120.6]];
const OUTER = [[-2378.9, -1127], [-2380.7, -1120.2], [-2379.1, -1107.6], [-2371.7, -1096], [-2362, -1086.6], [-2352, -1082], [-2338.4, -1079.8]]; // street façade, W -> E
const CAGE = [[-2277.5, -1102.9], [-2276.6, -1097.4], [-2254.8, -1101], [-2255.7, -1106.5]];
const BSU = 1 / 1.9, BSV = 1 / 0.95; // brick uv per metre
const nrm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const circle = (c, r, n = 16) => SP.arc(c, r, 0, 2 * Math.PI * (1 - 1 / n), n - 1);
function rayHit(th, poly) { // first hit of the ray HOME -> angle th with an open polyline
  const d = [Math.cos(th * D2R), Math.sin(th * D2R)];
  for (let i = 0; i + 1 < poly.length; i++) {
    const a = poly[i], e = sub(poly[i + 1], a), den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-9) continue;
    const w = sub(a, HOME), t = (w[0] * e[1] - w[1] * e[0]) / den, s = (w[0] * d[1] - w[1] * d[0]) / den;
    if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6) return [a[0] + e[0] * s, a[1] + e[1] * s];
  }
  return P(40, th);
}
const arcPts = (th0, th1, rf, step = 2.5) => { const n = Math.max(1, Math.ceil(Math.abs(th1 - th0) / step)); return Array.from({ length: n + 1 }, (_, i) => { const th = th0 + ((th1 - th0) * i) / n; return P(typeof rf === 'function' ? rf(th) : rf, th); }); };
const outerBetween = (th0, th1) => [th1 >= TW ? OUTER[0] : rayHit(th1, OUTER), ...OUTER.filter((p) => { const t = thOf(p); return t < th1 - 0.05 && t > th0 + 0.05; }), th0 <= TE ? OUTER[OUTER.length - 1] : rayHit(th0, OUTER)];
// canopy (wing sweeping up toward the tall 3B block; aerial shadow + photos 01/02/13): back edge over the roof just behind the façade, front edge r 19.6
const CT0 = T1, CT1 = 194, CRF = 19.6;
const cT = (th) => Math.max(0, (th - CT0) / (CT1 - CT0)); // 0 at the 1B end, 1 at the 3B end (wing sweeps up over the tall 3B block)
const cYb = (th) => 13.8 + 4.6 * cT(th) ** 2, cYf = (th) => 14.1 + 8.2 * cT(th) ** 2.4;
const cRb = (th) => RB(th) + 0.5 - (th > T3 ? 1.5 : 0);

const FDP = 1.5; // canopy fascia depth (photo 02: deep grey metal fascia band)
const PBG = [0.4, 0.47, 0.53]; // press-box glass: pale sky-reflecting blue-grey with light blinds (photos 02/13 read bright, not dark)

export async function build(G = {}) {
  const { baseY, low } = SP.site(G, SITE, 10);
  const FL = Math.min(-0.3, low - 0.2); // footing depth
  const SM = SP.sportsMats();
  // stronger mowing contrast than the shared turf pair (photo 07: broad light/dark bands read from the stands)
  const gA = SM.grassA.clone(), gB = SM.grassB.clone(); gA.color.setHex(0xd2e6a8); gB.color.setHex(0x9fb57f);
  const lawn = SM.turfA.clone(); lawn.color.setHex(0x9db27a); // unmown berm / surround lawn, close to the terrain grass
  const K = kit(ID, {
    ...SM,
    grassA: gA, grassB: gB, lawn,
    fascia: std({ color: 0xa8afb5, metalness: 0.55, roughness: 0.38 }),
    steel: std({ color: 0x80878e, metalness: 0.6, roughness: 0.5 }),
    pLogo: SP.textMat(256, 256, 'P', { color: '#c9a54c', stroke: '#f1eee4', lw: 6, font: 'bold 210px Georgia' }),
    brick: pbr('bricks085', { color: 0xe0a58f, ns: 0.9 }),
    pad: std({ color: 0x1b2029, roughness: 0.85 }),
    roofB: SP.corrMat(0x9ba7b4),
    under: (() => { const m = SP.corrMat(0xe6e8ea, { rough: 0.55, metal: 0.1 }); if (m.emissive) m.emissive.setHex(0x5a5d61); return m; })(), // pale soffit: bounce light keeps it light grey from below (photos 02/13)
    roofTop: std({ color: 0xbfc3c6, metalness: 0.5, roughness: 0.45 }),
    pyr: SP.corrMat(0x3e4449, { rough: 0.45, metal: 0.6 }),
    pole: std({ color: 0xe8c22a, roughness: 0.6 }),
    gold: std({ color: 0xc8a45a, metalness: 0.5, roughness: 0.4 }),
    dugTxt: SP.textMat(1024, 300, 'BOILERMAKERS', { bg: '#1d2027', color: '#f4f4f0', font: 'bold 128px Arial' }),
    letters: SP.textMat(2048, 180, 'ALEXANDER FIELD', { color: '#ffffff', font: 'bold 150px "Helvetica Neue", Arial, sans-serif' }),
    script: SP.textMat(1024, 300, 'Purdue', { color: '#111113', stroke: '#ece6d2', lw: 16, font: 'italic bold 236px "Brush Script MT", "Snell Roundhand", Georgia, cursive', mat: { polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 } }),
    nums: SP.canvasMat(1536, 256, (c) => { c.font = 'bold 190px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f1f1ee'; ['340', '368', '408', '369', '330', 'B1G'].forEach((n, i) => c.fillText(n, 128 + i * 256, 132, 240)); }, { mat: { transparent: true, alphaTest: 0.4 } }),
    board: SP.emissiveMat(1024, 720, drawBoard, { glow: 0.6 }),
    clock: SP.canvasMat(256, 256, drawClock, { mat: { transparent: true, alphaTest: 0.4 } }),
    flag: SP.canvasMat(380, 200, drawFlag),
    banner: SP.canvasMat(256, 512, drawBanner),
    seatNet: std({ color: 0x14161a, roughness: 0.6 }),
  }, { FAR: 300 });
  const B = K.B, F = K.F, solids = [], S = (poly, y0, y1, o = {}) => solids.push({ poly, baseY: baseY + y0, topY: baseY + y1, ...o });
  const P3 = (p, y) => [p[0], y, p[1]];
  let chairTris = 0;

  // ================= ground =================
  const INNER = K.offsetRing(PITCH, 4.2);
  SP.band(B.track, [...PITCH, PITCH[0]], [...INNER, INNER[0]], 0.02);
  SP.stripes(B.grassA, B.grassB, INNER, [U1[0] - U3[0], U1[1] - U3[1]], 5.2, 0.02, { phase: HOME[0] * 0.7071 + HOME[1] * 0.7071 + 2.6 });
  // black "Purdue" script in the grass behind home (reads from the press box)
  { const d = [Math.cos(315 * D2R), Math.sin(315 * D2R)], rt = [-d[1], d[0]], c = P(10.4, 135), hw = 8.6, hh = 2.45, y = 0.05;
    const at = (a, b) => [c[0] + rt[0] * a + d[0] * b, y, c[1] + rt[1] * a + d[1] * b];
    B.script.q(at(-hw, -hh), at(hw, -hh), at(hw, hh), at(-hw, hh), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  SP.fill(B.clay, SKIN, 0.03);
  SP.checker(B.grassTop, B.grassTopB, IGRASS, [1, 1], [1, -1], 3.0, 0.035, { o: HOME });
  const D = SP.diamond(K, HOME, U1, U3, { f1: 100.2, f3: 103.2 });
  // home-plate circle edge + baselines cut-outs are part of the skin polygon; mound
  const mound = (c, r = 2.74, h = 0.25) => { K.cyl(B.clay, c[0], c[1], r, 0.03, h, 18, 0.7); SP.fill(B.clay, circle(c, 0.7, 12), h, 0.5); };
  mound(D.mound);
  K.obox(B.white, D.mound[0], D.mound[1], Math.PI / 4, 0.305, 0.075, 0.25, 0.3);
  // on-deck circles (clay discs) and the turf/dirt home-plate area are in SKIN
  for (const p of [D.H(-6, -12), D.H(-6, 12)]) SP.fill(B.clay, circle(p, 1.3, 14), 0.032, 0.5);
  SP.fill(F.grassA, PITCH, 0.02); SP.fill(F.clay, SKIN, 0.03);

  // ================= outfield wall, distances, foul poles =================
  SP.padWall(K, WALL, 2.45, { side: 1, buf: B.pad, capBuf: B.coping });
  for (let i = 0; i + 1 < WALL.length; i++) { const a = WALL[i], b = WALL[i + 1], t = nrm(sub(b, a)), o = [t[1] * 0.35, -t[0] * 0.35]; S([a, b, [b[0] + o[0], b[1] + o[1]], [a[0] + o[0], a[1] + o[1]]], 0, 2.45); }
  ['340', '368', '408', '369', '330'].forEach((_, i) => {
    const bb = i * 22.5 * D2R, d = [U3[0] * Math.cos(bb) + U1[0] * Math.sin(bb), U3[1] * Math.cos(bb) + U1[1] * Math.sin(bb)];
    const hit = rayHitLine(HOME, d, WALL); if (!hit) return;
    const r = [-d[1], d[0]], p = [hit[0] - d[0] * 0.04, hit[1] - d[1] * 0.04], hw = 1.3;
    const a = [p[0] - r[0] * hw, p[1] - r[1] * hw], b = [p[0] + r[0] * hw, p[1] + r[1] * hw];
    B.nums.q(P3(a, 1.0), P3(b, 1.0), P3(b, 2.05), P3(a, 2.05), 1, 1, [[i / 6, 0], [(i + 1) / 6, 0], [(i + 1) / 6, 1], [i / 6, 1]]);
  });
  // B1G panels at the corners, gold block P logos flanking CF (photo 07: 340 B1G 368 .. P 408 P .. 369 B1G 330)
  [11.25, 33.75, 56.25, 78.75].forEach((deg) => {
    const bb = deg * D2R, d = [U3[0] * Math.cos(bb) + U1[0] * Math.sin(bb), U3[1] * Math.cos(bb) + U1[1] * Math.sin(bb)];
    const hit = rayHitLine(HOME, d, WALL); if (!hit) return;
    const r = [-d[1], d[0]], p = [hit[0] - d[0] * 0.04, hit[1] - d[1] * 0.04], logo = deg > 20 && deg < 70, hw = logo ? 0.95 : 1.25, y0 = logo ? 0.45 : 1.05, y1 = logo ? 2.35 : 2.0;
    const a = [p[0] - r[0] * hw, p[1] - r[1] * hw], b = [p[0] + r[0] * hw, p[1] + r[1] * hw];
    if (logo) B.pLogo.q(P3(a, y0), P3(b, y0), P3(b, y1), P3(a, y1), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    else B.nums.q(P3(a, y0), P3(b, y0), P3(b, y1), P3(a, y1), 1, 1, [[5 / 6, 0], [1, 0], [1, 1], [5 / 6, 1]]);
  });
  for (const [x, z, sx, sz] of [[-2341.2, -1224.0, 1, 0], [-2240.6, -1120.4, 0, -1]]) {
    K.cyl(B.precast, x, z, 0.5, FL, 0.3, 8); K.cyl(B.pole, x, z, 0.2, 0.3, 18, 8, 0.15);
    // screen wing on the fair side
    const q = [x + sx * 0.75, z + sz * 0.75]; B.pole.q([x, 2.6, z], [q[0], 2.6, q[1]], [q[0], 16, q[1]], [x, 16, z], 1, 1);
    F.dark.q([x - 0.2, 0, z], [x + 0.2, 0, z], [x + 0.15, 18, z], [x - 0.15, 18, z], 1, 1);
    S(circle([x, z], 0.3, 6), 0, 18, { noProxy: true });
  }

  // ================= grandstand building =================
  const blocks = [
    { th0: TE, th1: T1, pr: 1.5, h: 12.9 },
    { th0: T1, th1: T3, pr: 0, h: 12.6 },
    { th0: T3, th1: TW, pr: 1.5, h: 17.4 },
  ];
  for (const bl of blocks) {
    const inner = arcPts(bl.th0, bl.th1, (th) => RB(th) - bl.pr, bl.pr ? 2.4 : 5.4), outer = outerBetween(bl.th0, bl.th1), ring = [...inner, ...outer];
    bl.inner = inner; bl.outer = outer; bl.ring = ring;
    for (let i = 0; i + 1 < inner.length; i++) innerFace(inner[i], inner[i + 1], bl);
    for (let i = 0; i + 1 < outer.length; i++) outerFace(outer[i], outer[i + 1], bl.h);
    K.flatRoof(ring, bl.h, { ph: 0.6 });
    K.prism(F.brick, ring, 0, bl.h + 0.6, BSU, BSV, { top: false });
    S(ring, 0, bl.h + 0.6);
  }
  // end walls + joints (radial walls) — brick with stone base
  { const b1 = blocks[0], b3 = blocks[2], tE = [Math.sin(TE * D2R), -Math.cos(TE * D2R)], tW = [-Math.sin(TW * D2R), Math.cos(TW * D2R)];
    const fE = K.face(b1.outer[b1.outer.length - 1], b1.inner[0], tE); K.wall(B.brick, fE, 0, 1, fE.L, 13.5, [], BSU, BSV); K.blk(B.stone, fE, 0, FL, fE.L, 1, 0, 0.08);
    for (const y of [3.75, 9.35]) K.blk(B.stone, fE, 0, y, fE.L, y + 0.3, 0, 0.06);
    const s0 = fE.L * 0.5 - 2.2, s1 = s0 + 4.4, y0 = 4.6, y1 = 12.4;
    B.banner.q(fE.P(s0, y0, 0.07), fE.P(s1, y0, 0.07), fE.P(s1, y1, 0.07), fE.P(s0, y1, 0.07), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const fW = K.face(b3.inner[b3.inner.length - 1], b3.outer[0], tW); K.wall(B.brick, fW, 0, 1, fW.L, 18.0, [[fW.L * 0.5 - 1.5, 1, fW.L * 0.5 + 1.5, 3.4]], BSU, BSV); K.blk(B.stone, fW, 0, FL, fW.L, 1, 0, 0.08);
    for (const y of [3.75, 9.35]) K.blk(B.stone, fW, 0, y, fW.L, y + 0.3, 0, 0.06);
    K.quad(B.dark, fW, fW.L * 0.5 - 1.5, 1, fW.L * 0.5 + 1.5, 3.4, -0.25);
    { const w0 = fW.L * 0.5 - 2.6, w1 = w0 + 5.2; B.banner.q(fW.P(w0, 4.8, 0.07), fW.P(w1, 4.8, 0.07), fW.P(w1, 16.2, 0.07), fW.P(w0, 16.2, 0.07), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    // joints: taller/protruding blocks' side walls facing the main block
    const j1 = K.face(P(RB(T1) - 1.5, T1), rayHit(T1, OUTER), [-Math.sin(T1 * D2R), Math.cos(T1 * D2R)]); K.wall(B.brick, j1, 0, 3.9, j1.L, 13.5, [], BSU, BSV);
    const j3 = K.face(P(RB(T3) - 1.5, T3), rayHit(T3, OUTER), [Math.sin(T3 * D2R), -Math.cos(T3 * D2R)]); K.wall(B.brick, j3, 0, 3.9, 3.0, 18.0, [], BSU, BSV); K.wall(B.brick, j3, 1.5, 12.6, j3.L, 18.0, [], BSU, BSV);
  }
  // "ALEXANDER FIELD": white bold sans capitals on the brick band between the press-box glazing and the canopy (photos 02/13),
  // centred on the main block, ~1.2 m caps; canvas aspect 2048:180 kept over a 1.5 m band -> ~17 m of arc
  { const L = 17.1, rm = RB((T1 + T3) / 2), half = (L / 2 / rm) / D2R, tc = (T1 + T3) / 2;
    SP.decal(B.letters, arcPts(tc - half, tc + half, (th) => RB(th), 1.0), 10.85, 12.35, 0.05); }

  function innerFace(a, b, bl) {
    const f = K.face(a, b, sub(HOME, lerp2(a, b, 0.5))), L = f.L, top = bl.h + 0.6;
    const arc0 = 0.45, arc1 = L - 0.45, arcY = 7.0, gl0 = 7.8, gl1 = 10.4;
    const holes = [[arc0, 3.9, arc1, arcY], [0, gl0, L, gl1]];
    if (bl.h > 15) holes.push([0.5, 11.6, L - 0.5, 14.4]);
    K.wall(B.brick, f, 0, 3.9, L, top, holes, BSU, BSV);
    // arcade: dark recess with brick reveals, stone sill/lintel bands
    K.quad(B.dark, f, arc0, 3.9, arc1, arcY, -1.4);
    for (const s of [arc0, arc1]) B.brick.q(f.P(s, 3.9, 0), f.P(s, 3.9, -1.4), f.P(s, arcY, -1.4), f.P(s, arcY, 0), BSU, BSV);
    B.brick.q(f.P(arc0, arcY, 0), f.P(arc1, arcY, 0), f.P(arc1, arcY, -1.4), f.P(arc0, arcY, -1.4), BSU, BSV);
    K.blk(B.stone, f, 0, 7.35, L, 7.8, 0, 0.1);
    K.blk(B.stone, f, 0, 3.9, L, 4.1, 0, 0.05);
    K.curtain(f, 0, gl0, L, gl1, { bay: L / Math.max(1, Math.round(L / 1.6)), dep: 0.12, mbuf: B.white, rows: [9.6], tint: PBG, blinds: 0.45 });
    K.blk(B.stone, f, 0, gl1, L, gl1 + 0.18, 0, 0.08);
    if (bl.h > 15) K.curtain(f, 0.5, 11.6, L - 0.5, 14.4, { bay: (L - 1) / Math.max(1, Math.round((L - 1) / 1.6)), dep: 0.15, mbuf: B.white, tint: PBG, blinds: 0.45 });
  }
  function outerFace(a, b, h) {
    const f = K.face(a, b, sub(lerp2(a, b, 0.5), HOME)), L = f.L, top = h + 0.6;
    if (L < 0.4) return;
    const holes = [], wins = [], nb = Math.max(1, Math.floor(L / 6.2)), bw = L / nb;
    for (let i = 0; i < nb; i++) { // ribbon windows, 4 lights each (photo 05), plaza-level openings below the concourse
      const c = bw * (i + 0.5), hw = Math.min(2.3, bw / 2 - 0.7);
      holes.push([c - hw, 6.0, c + hw, 7.45]); wins.push([c - hw, 6.0, c + hw, 7.45]);
      if (h > 13) { holes.push([c - hw, 11.4, c + hw, 13.2]); wins.push([c - hw, 11.4, c + hw, 13.2]); }
      if (bw > 4) { holes.push([c - 0.8, 1.6, c + 0.8, 3.2]); wins.push([c - 0.8, 1.6, c + 0.8, 3.2]); }
    }
    K.wall(B.brick, f, 0, 1, L, top, holes, BSU, BSV);
    K.blk(B.stone, f, 0, FL, L, 1, 0, 0.08);
    for (const y of [3.75, 9.35]) K.blk(B.stone, f, 0, y, L, y + 0.3, 0, 0.06);
    K.blk(B.stone, f, 0, top - 0.25, L, top, 0, 0.05);
    for (const [s0, y0, s1, y1] of wins) K.win(f, s0, y0, s1, y1, { dep: 0.2, reveal: B.brick, frame: B.white, fw: 0.05, flatFrame: true, cols: s1 - s0 > 2.5 ? 4 : 1, rows: y1 - y0 < 1.7 && s1 - s0 < 2.5 ? [] : [y0 + (y1 - y0) * 0.7], sill: { buf: B.stone }, tint: [0.18, 0.21, 0.25] });
  }

  // ================= seat bowl =================
  const FRONT = [[-2331, fz1(-2331)], ...arcPts(87.4, 182.6, 17.6, 2.0), [fx3(-1127), -1127]];
  const TB = SP.tiers(K, FRONT, -1, 10, { d: 0.85, rise: 0.3, y0: 0.9, ground: 0, buf: B.precast });
  SP.wallLine(K, B.brick, SP.offset(FRONT, 0.15), 0, 1.05, { t: 0.3, cap: B.stone, su: BSU, sv: BSV });
  const aisles = [105, 125, 145, 165];
  chairTris += SP.chairs(K, TB.rowLines.map((r, k) => ({ pts: r.pts, y: r.y, toward: HOME, gaps: aisles.map((th) => { const s = SP.projS(r.pts, P(17.6 + 0.85 * (k + 0.5), th)); return [s - 0.6, s + 0.6]; }) })), { w: 0.5, color: 0x1f2733 }).tris;
  // aisle steps (half-risers) in the aisles
  for (const th of aisles) for (let k = 0; k < 10; k++) { const p = P(17.6 + 0.85 * (k + 0.25), th); K.obox(B.precast, p[0], p[1], th * D2R, 0.21, 0.55, 0, 0.9 + 0.3 * k + 0.15); }
  // concourse deck (+3.9) between the bowl and the building
  const conRing = [...arcPts(87.4, 182.6, 26.1, 2.0), ...arcPts(182.6, 87.4, (th) => RB(th) - (th < T1 || th > T3 ? 1.5 : 0) + 0.05, 1.0)];
  SP.fill(B.conc, conRing, 3.9, 0.3);
  // solids: bowl in three bands + concourse
  [[0, 2.8, 1.8], [2.8, 5.6, 2.7], [5.6, 8.6, 3.9]].forEach(([d0, d1, y]) => S([...SP.offset(FRONT, -d0), ...SP.offset(FRONT, -d1).reverse()], 0, y));
  S(conRing, 0, 3.9);

  // ================= canopy =================
  // silver deck on tapered steel cantilever girders + purlins, deep grey fascia box with soffit return (photos 01/02/13)
  {
    const ths = []; for (let th = CT0; th <= CT1 + 1e-6; th += 3.05) ths.push(Math.min(th, CT1));
    if (ths[ths.length - 1] < CT1) ths.push(CT1);
    const NR = 3, DK = 0.3, FR = 0.75;
    const pt = (th, f) => { const r = cRb(th) + (CRF - cRb(th)) * f; return P3(P(r, th), cYb(th) + (cYf(th) - cYb(th)) * f); };
    const dn = (p, d) => [p[0], p[1] - d, p[2]];
    const fIn = (th) => 1 - FR / Math.abs(CRF - cRb(th));
    for (let i = 0; i + 1 < ths.length; i++) for (let k = 0; k < NR; k++) {
      const a = pt(ths[i], k / NR), b = pt(ths[i + 1], k / NR), c = pt(ths[i + 1], (k + 1) / NR), d = pt(ths[i], (k + 1) / NR);
      B.roofTop.q(a, d, c, b, 0.5, 0.5);
      B.under.q(dn(a, DK), dn(b, DK), dn(c, DK), dn(d, DK), 0.4, 0.4);
    }
    for (let i = 0; i + 1 < ths.length; i += 3) { const j = Math.min(ths.length - 1, i + 3); F.roofTop.q(pt(ths[i], 0), pt(ths[i], 1), pt(ths[j], 1), pt(ths[j], 0), 1, 1); F.fascia.q(dn(pt(ths[i], 1), FDP), dn(pt(ths[j], 1), FDP), pt(ths[j], 1), pt(ths[i], 1), 1, 1); }
    // fascia box: outer face, soffit return, inner face, top cap; white drip trim at the bottom edge; back skirt down to the roof
    for (let i = 0; i + 1 < ths.length; i++) {
      const t0 = ths[i], t1 = ths[i + 1], a = pt(t0, 1), b = pt(t1, 1), ai = pt(t0, fIn(t0)), bi = pt(t1, fIn(t1));
      const up = (p, y) => [p[0], y, p[2]], A0 = a[1] - FDP, B0 = b[1] - FDP, A1 = a[1] + 0.12, B1 = b[1] + 0.12;
      B.fascia.q(up(a, A0), up(b, B0), up(b, B1), up(a, A1), 1, 1);
      B.fascia.q(up(ai, A0), up(bi, B0), up(b, B0), up(a, A0), 1, 1);
      B.fascia.q(up(bi, B0), up(ai, A0), up(ai, A1), up(bi, B1), 1, 1);
      B.fascia.q(up(a, A1), up(b, B1), up(bi, B1), up(ai, A1), 1, 1);
      const o0 = [Math.cos(t0 * D2R) * 0.03, Math.sin(t0 * D2R) * 0.03], o1 = [Math.cos(t1 * D2R) * 0.03, Math.sin(t1 * D2R) * 0.03];
      const tr = (p, o, y) => [p[0] - o[0], y, p[2] - o[1]];
      B.white.q(tr(a, o0, A0), tr(b, o1, B0), tr(b, o1, B0 + 0.2), tr(a, o0, A0 + 0.2), 1, 1);
      const c = pt(t0, 0), d = pt(t1, 0), hy = (th) => (th > T3 ? 17.4 : 12.6);
      B.roofTop.q([c[0], hy(t0), c[2]], [d[0], hy(t1), d[2]], [d[0], d[1], d[2]], [c[0], c[1], c[2]], 1, 1);
      // purlins under the deck
      for (const f of [0.22, 0.45, 0.68]) SP.bar3(B.steel, dn(pt(t0, f), DK + 0.12), dn(pt(t1, f), DK + 0.12), 0.08, 4);
    }
    // closed ends: full-depth fascia panels
    for (const th of [CT0, CT1]) { const a = pt(th, 0), b = pt(th, 1); B.fascia.q(dn(a, 1.0), dn(b, FDP), [b[0], b[1] + 0.12, b[2]], [a[0], a[1] + 0.12, a[2]], 1, 1); }
    // tapered cantilever girders (deep at the building, shallow at the fascia) + raking struts down to the façade
    for (let th = CT0 + 1.5; th < CT1; th += 6.1) {
      const tg = [-Math.sin(th * D2R) * 0.17, Math.cos(th * D2R) * 0.17], fe = fIn(th);
      const A = dn(pt(th, 0), DK), Bf = dn(pt(th, fe), DK), Ab = dn(A, 1.35), Bb = dn(Bf, 0.5);
      const sd = (p, s) => [p[0] + tg[0] * s, p[1], p[2] + tg[1] * s];
      B.steel.q(sd(A, -1), sd(Bf, -1), sd(Bb, -1), sd(Ab, -1), 1, 1);
      B.steel.q(sd(Bf, 1), sd(A, 1), sd(Ab, 1), sd(Bb, 1), 1, 1);
      B.steel.q(sd(Ab, -1), sd(Bb, -1), sd(Bb, 1), sd(Ab, 1), 1, 1);
      B.steel.q(sd(A, 1), sd(A, -1), sd(Ab, -1), sd(Ab, 1), 1, 1);
      const fm = 0.45, m = dn(pt(th, fm), DK + 1.35 + (0.5 - 1.35) * (fm / fe)), base = P(RB(th) - (th < T1 || th > T3 ? 1.5 : 0), th);
      SP.bar3(B.steel, [base[0], 10.6, base[1]], m, 0.14);
    }
  }

  // ================= backstop + side nets =================
  const netStrip = (bot, top) => { let acc = 0; const s = 1 / 0.35; for (let i = 0; i + 1 < bot.length; i++) { const L = Math.hypot(bot[i + 1][0] - bot[i][0], bot[i + 1][2] - bot[i][2]); B.net.q(bot[i], bot[i + 1], top[i + 1], top[i], 1, 1, [[acc * s, bot[i][1] * s], [(acc + L) * s, bot[i + 1][1] * s], [(acc + L) * s, top[i + 1][1] * s], [acc * s, top[i][1] * s]]); acc += L; } for (let i = 0; i + 1 < top.length; i++) SP.bar3(B.iron, top[i], top[i + 1], 0.02, 3); };
  {
    const ths = arcPts(T1, 182.6, 1, 2.0).map(thOf); // angles
    netStrip(ths.map((th) => P3(P(17.45, th), 1.05)), ths.map((th) => P3(P(CRF - 0.05, th), cYf(th) - FDP)));
    // 1B side: arc 102.6 -> 87.4 then along the fence over the dugout to the pole at x -2311
    const side1 = [...arcPts(T1, 87.4, 17.45, 2.5), [-2331, fz1(-2331) - 0.1], [-2311, fz1(-2311) - 0.1]];
    const L1 = SP.plen(side1); let acc = 0; const top1 = [], bot1 = [];
    side1.forEach((p, i) => { if (i) acc += Math.hypot(p[0] - side1[i - 1][0], p[1] - side1[i - 1][1]); const t = acc / L1; top1.push(P3(p, cYf(T1) - FDP + (11 - cYf(T1) + FDP) * t)); bot1.push(P3(p, i >= side1.length - 2 ? 2.8 : 1.05)); });
    netStrip(bot1, top1);
    const side3 = [P(17.45, 182.6), [fx3(-1127) + 0.1, -1127], [fx3(-1127.6) + 0.1, -1127.6], [fx3(-1151) + 0.1, -1151]];
    const L3 = SP.plen(side3); acc = 0; const top3 = [], bot3 = [];
    side3.forEach((p, i) => { if (i) acc += Math.hypot(p[0] - side3[i - 1][0], p[1] - side3[i - 1][1]); const t = acc / L3; top3.push(P3(p, cYf(182.6) - FDP + (11 - cYf(182.6) + FDP) * t)); bot3.push(P3(p, i >= 2 ? 2.8 : 1.05)); });
    netStrip(bot3, top3);
    for (const p of [side1[side1.length - 1], side1[side1.length - 2], side3[side3.length - 1], side3[2], P(17.45, 87.4)]) { K.cyl(B.iron, p[0], p[1], 0.18, FL, 11.4, 8, 0.12); F.dark.q([p[0] - 0.15, 0, p[1]], [p[0] + 0.15, 0, p[1]], [p[0] + 0.1, 11, p[1]], [p[0] - 0.1, 11, p[1]], 1, 1); S(circle(p, 0.25, 6), 0, 11, { noProxy: true }); }
  }

  // ================= dugouts =================
  const dugout = (a, b, depth) => {
    const fr = SP.frame(a, sub(b, a)), Ld = Math.hypot(b[0] - a[0], b[1] - a[1]), Lp = (s, d) => fr.L(s, d);
    SP.fill(B.conc, SP.rectRing(fr, 0, 0, Ld, depth), 0.03, 0.3);
    SP.wallLine(K, B.brick, [Lp(-0.15, depth + 0.15), Lp(Ld + 0.15, depth + 0.15)], FL, 2.45, { t: 0.3, su: BSU, sv: BSV });
    for (const s of [-0.15, Ld + 0.15]) SP.wallLine(K, B.brick, [Lp(s, 0), Lp(s, depth + 0.15)], FL, 2.45, { t: 0.3, su: BSU, sv: BSV });
    const roof = SP.rectRing(fr, -0.35, -0.5, Ld + 0.35, depth + 0.35);
    K.prism(B.pad, roof, 2.45, 2.8, 1, 1, { top: false, bottom: true });
    const [r0, r1, r2, r3] = roof; // r0 (s-,d-) r1 (s+,d-) r2 (s+,d+) r3 (s-,d+): text bottoms toward the stands (d+)
    B.dugTxt.q(P3(r3, 2.8), P3(r2, 2.8), P3(r1, 2.8), P3(r0, 2.8), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    K.prism(F.dark, roof, 0, 2.8, 1, 1);
    for (let s = 0.3; s < Ld; s += Math.max(3, Ld / Math.round(Ld / 4.5))) { const p = Lp(s, 0.05); K.cyl(B.iron, p[0], p[1], 0.07, 0, 2.45, 6); }
    SP.bar3(B.iron, P3(Lp(0, 0.2), 1.0), P3(Lp(Ld, 0.2), 1.0), 0.03); SP.bar3(B.iron, P3(Lp(0, 0.2), 0.5), P3(Lp(Ld, 0.2), 0.5), 0.025);
    // bench + helmet shelf
    const bnch = SP.rectRing(fr, 0.4, depth - 0.75, Ld - 0.4, depth - 0.3); K.prism(B.alu, bnch, 0.4, 0.46, 1, 1, { bottom: true });
    K.prism(B.dark, SP.rectRing(fr, 0.4, depth - 0.2, Ld - 0.4, depth), 1.3, 1.36, 1, 1, { bottom: true });
    S(SP.rectRing(fr, -0.3, 0, Ld + 0.3, depth + 0.3), 0, 2.8);
  };
  dugout([-2331, fz1(-2331)], [-2311.7, fz1(-2311.7)], 5.0);
  dugout([fx3(-1151), -1151], [fx3(-1126.7), -1126.7], 5.7);

  // ================= bleachers down the lines =================
  const awaySign = (pts) => { const a = pts[0], b = pts[pts.length - 1], t = nrm(sub(b, a)), n = [-t[1], t[0]], m = lerp2(a, b, 0.5); return (n[0] * (m[0] - AIM[0]) + n[1] * (m[1] - AIM[1])) > 0 ? 1 : -1; };
  const bleacher = (pts, rows, d, y0, solidBands = 2) => {
    const bk = awaySign(pts), T = SP.tiers(K, pts, bk, rows, { d, rise: 0.3, y0, ground: 0, buf: B.alu, riserBuf: B.galv, farBuf: 'precast' });
    SP.benches(K, T, { buf: B.gold });
    for (let k = 0; k < solidBands; k++) { const d0 = (rows * d * k) / solidBands, d1 = (rows * d * (k + 1)) / solidBands; S([...SP.offset(pts, bk * d0), ...SP.offset(pts, bk * d1).reverse()], 0, y0 + 0.3 * rows * ((k + 1) / solidBands) - 0.1); }
    return T;
  };
  const sh = (pts, d) => SP.offset(pts, d * awaySign(pts));
  const B1e = bleacher(sh([[-2311.7, fz1(-2311.7)], [-2294, fz1(-2294)]], 0.4), 10, 0.75, 0.9);
  const B1d = bleacher(sh([[-2331, fz1(-2331)], [-2311.7, fz1(-2311.7)]], 5.3), 3, 0.75, 3.0, 1);
  const B3n = bleacher(sh([[fx3(-1151), -1151], [fx3(-1170), -1170]], 0.4), 11, 0.8, 0.6);
  const B3d = bleacher(sh([[fx3(-1151), -1151], [fx3(-1126.7), -1126.7]], 6.1), 4, 0.8, 2.7, 1);
  // raised decks (+3.9) behind the bleachers up to the stand's outer line, brick retaining wall + black rail
  const deck = (ring, edge) => {
    SP.fill(B.conc, ring, 3.9, 0.3); S(ring, 0, 3.9);
    SP.wallLine(K, B.brick, edge, FL, 4.0, { t: 0.35, cap: B.stone, su: BSU, sv: BSV, far: F.brick });
    const rl = SP.offset(edge, 0.0); for (let i = 0; i + 1 < rl.length; i++) SP.bar3(B.iron, P3(rl[i], 5.0), P3(rl[i + 1], 5.0), 0.035);
    for (const { p } of SP.along(edge, 2.2)) K.cyl(B.iron, p[0], p[1], 0.03, 4.0, 5.0, 4);
  };
  const E1 = [[-2337.2, -1092.0], [-2292.1, -1101.3], [-2293.6, -1109]];
  deck([...E1, ...[...B1e.backPts].reverse(), ...[...B1d.backPts].reverse(), P(26.1, 87.4)], E1);
  const E3 = [[-2360.7, -1169.6], [-2367.6, -1126.2]];
  deck([E3[1], E3[0], ...[...B3n.backPts].reverse(), ...B3d.backPts, TB.backPts[TB.backPts.length - 1]], [E3[1], E3[0], B3n.backPts[1]]);

  // ================= low foul walls (brick + black chain link) =================
  // 3B side: brick + rail only along the bleachers; along the LF berm (photo 13) a knee-high pale concrete wall, no fence
  const f3a = [fx3(-1151), -1151], f3b = [-2345.2, -1203.3], f3m = [f3a[0] + (f3b[0] - f3a[0]) * ((-1173 - f3a[1]) / (f3b[1] - f3a[1])), -1173];
  const foul3 = [f3a, f3m], berm3 = [f3m, f3b], foul1 = [[-2311.7, fz1(-2311.7)], [-2259.7, -1115.2]];
  const wsolid = (fw, h) => { const t = nrm(sub(fw[1], fw[0])), o = [-t[1] * 0.15, t[0] * 0.15]; S([[fw[0][0] + o[0], fw[0][1] + o[1]], [fw[1][0] + o[0], fw[1][1] + o[1]], [fw[1][0] - o[0], fw[1][1] - o[1]], [fw[0][0] - o[0], fw[0][1] - o[1]]], 0, h); };
  for (const fw of [foul3, foul1]) {
    SP.wallLine(K, B.brick, fw, FL, 1.0, { t: 0.3, cap: B.stone, su: BSU, sv: BSV, far: F.brick });
    SP.chainLink(K, fw, 1.25, { y0: 1.0, black: true, post: 3 });
    wsolid(fw, 2.25);
  }
  SP.wallLine(K, B.precast, berm3, FL, 0.78, { t: 0.32, cap: B.coping, far: F.precast });
  wsolid(berm3, 0.95);
  // camera well / gaps between dugout and bowl are closed by the bowl wall; fence gate posts at the dugout ends
  // ================= bullpens =================
  const pen = (ring, homes, side) => {
    SP.fill(B.turfA, ring, 0.025, 0.25);
    for (const [m, h] of homes) {
      mound(m, 2.6, 0.25); K.obox(B.white, m[0], m[1], Math.atan2(h[1] - m[1], h[0] - m[0]) + Math.PI / 2, 0.305, 0.075, 0.25, 0.3);
      SP.fill(B.clay, circle(h, 1.4, 12), 0.03, 0.5); SP.fill(B.white, [[h[0] - 0.2, h[1] - 0.2], [h[0] + 0.2, h[1] - 0.2], [h[0] + 0.2, h[1] + 0.2], [h[0] - 0.2, h[1] + 0.2]], 0.04, 1);
      SP.line(B.clay, [m, h], 1.0, 0.03);
    }
    SP.chainLink(K, side, 2.4, { black: true, post: 3 });
  };
  pen([[-2337, -1234], [-2312.5, -1234], [-2312.5, -1226.6], [-2337, -1226.6]], [[[-2333.5, -1229.1], [-2315.06, -1229.1]], [[-2333.5, -1231.8], [-2315.06, -1231.8]]], [[-2337, -1224.2], [-2337, -1234], [-2312.5, -1234], [-2312.5, -1224.2]]);
  pen([[-2239.6, -1148], [-2231, -1148], [-2231, -1123], [-2239.6, -1123]], [[[-2236.9, -1144.5], [-2236.9, -1126.06]], [[-2233.6, -1144.5], [-2233.6, -1126.06]]], [[-2240.6, -1148], [-2231, -1148], [-2231, -1123], [-2240.6, -1123]]);

  // ================= LF clubhouse / storage bars (way/874229042) =================
  const lfBar = (pts, w, ridge) => {
    const eave = 5.0;
    K.bar(pts, w, eave, ridge, {
      ends: ['hip', 'hip'], roof: 'roofB', farWall: 'brick', su: BSU, sv: BSV, ov: 0.5, soffit: 'white', rsu: 0.6, rsv: 0.6,
      wallFn: (f, y0, y1, info) => {
        const east = f.n[0] > 0.5 && info.side !== undefined, holes = [];
        if (east) { const n = Math.max(1, Math.floor(f.L / 7)); for (let i = 0; i < n; i++) { const c = (f.L * (i + 0.5)) / n; holes.push([c - 1.6, 0, c + 1.6, 3.4]); if (f.L / n > 6) holes.push([c + 2.1, 1.0, c + 2.9, 2.2]); } }
        else if (info.side !== undefined) { const n = Math.max(1, Math.floor(f.L / 5)); for (let i = 0; i < n; i++) { const c = (f.L * (i + 0.5)) / n; holes.push([c - 0.5, 1.6, c + 0.5, 3.0]); } }
        K.wall(B.brick, f, 0, 0.6, f.L, y1, holes, BSU, BSV); K.blk(B.stone, f, 0, FL, f.L, 0.6, 0, 0.05);
        for (const hh of holes) { if (hh[1] === 0) { K.quad(B.white, f, hh[0], 0, hh[2], hh[3], -0.12); for (let y = 0.5; y < hh[3]; y += 0.55) K.blk(B.white, f, hh[0], y, hh[2], y + 0.04, -0.12, -0.08); B.brick.q(f.P(hh[0], 0, 0), f.P(hh[0], 0, -0.12), f.P(hh[0], hh[3], -0.12), f.P(hh[0], hh[3], 0), BSU, BSV); B.brick.q(f.P(hh[2], 0, -0.12), f.P(hh[2], 0, 0), f.P(hh[2], hh[3], 0), f.P(hh[2], hh[3], -0.12), BSU, BSV); B.stone.q(f.P(hh[0], hh[3], 0), f.P(hh[2], hh[3], 0), f.P(hh[2], hh[3], -0.12), f.P(hh[0], hh[3], -0.12), 1, 1); } else K.win(f, hh[0], hh[1], hh[2], hh[3], { dep: 0.15, reveal: B.brick, frame: B.white, fw: 0.05, flatFrame: true, sill: { buf: B.stone } }); }
      },
    });
    const t = nrm(sub(pts[1], pts[0])), n = [-t[1] * w / 2, t[0] * w / 2];
    S([[pts[0][0] + n[0], pts[0][1] + n[1]], [pts[1][0] + n[0], pts[1][1] + n[1]], [pts[1][0] - n[0], pts[1][1] - n[1]], [pts[0][0] - n[0], pts[0][1] - n[1]]], 0, (eave + ridge) / 2);
  };
  lfBar([[-2362, -1232.15], [-2366.65, -1203.6]], 16.2, 7.7);
  lfBar([[-2365.25, -1201.15], [-2371.05, -1166.9]], 12, 7.0);

  // ================= batting cage (way/1251768058) =================
  {
    const apron = [[-2279, -1104.5], [-2253.5, -1108.7], [-2253.5, fz1(-2253.5) + 0.3], [-2279, fz1(-2279) + 0.3]];
    SP.fill(B.turfB, apron, 0.025, 0.25);
    SP.fill(B.turfA, CAGE, 0.03, 0.25);
    SP.cage(K, CAGE, 4.2, { post: 4.5 });
    const m0 = lerp2(CAGE[0], CAGE[1], 0.5), m1 = lerp2(CAGE[3], CAGE[2], 0.5);
    SP.net(K, [m0, m1], 4.2, { post: 22, poleR: 0.05 });
    S(CAGE, 0, 4.2, { noProxy: true });
  }

  // ================= light towers =================
  for (const [x, z, h] of [[-2326.7, -1076.7, 36], [-2300, -1080, 36], [-2385.8, -1135, 36], [-2385, -1162, 36], [-2308, -1228.5, 44], [-2272.5, -1224.5, 44], [-2239.5, -1185, 44], [-2234, -1153, 44]]) {
    SP.lightTower(K, x, z, h, AIM[0], AIM[1], { rows: 4, cols: 4, r0: 0.5, r1: 0.24 });
    S(circle([x, z], 0.65, 8), 0, 1.2, { noProxy: true });
  }
  // ================= scoreboard + flag =================
  // Daktronics videoboard 44.4 x 31.2 ft behind the LCF wall on a black frame
  SP.scoreboard(K, -2286, -1230.5, 117 * D2R, 13.5, 9.5, 4.2, 'board', { depth: 1.2, colR: 0.4 });
  S(circle([-2286, -1230.5], 1.6, 8), 0, 13.8);
  K.cyl(B.precast, -2250.5, -1215.5, 0.45, FL, 0.3, 8); K.cyl(B.white, -2250.5, -1215.5, 0.13, 0.3, 18, 8, 0.06); K.cyl(B.white, -2250.5, -1215.5, 0.12, 18, 18.25, 6, 0.02);
  B.flag.q([-2250.4, 15.6, -1215.5], [-2247.7, 15.6, -1215.0], [-2247.7, 17.6, -1215.0], [-2250.4, 17.6, -1215.5], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  F.dark.q([-2250.6, 0, -1215.5], [-2250.4, 0, -1215.5], [-2250.4, 18, -1215.5], [-2250.6, 18, -1215.5], 1, 1);
  S(circle([-2250.5, -1215.5], 0.2, 6), 0, 18, { noProxy: true });
  // batter's eye: black screen ~28 x 10 m on steel posts behind CF (aerial: dark slab with long braces at z -1223; photo 07)
  {
    const x0 = -2261, x1 = -2233, zf = -1223.0, zb = -1223.45, eye = [[x0, zf], [x1, zf], [x1, zb], [x0, zb]];
    K.prism(B.pad, eye, 0.7, 10.6, 1, 1, { top: true, bottom: true });
    K.prism(B.coping, [[x0 - 0.1, zf + 0.1], [x1 + 0.1, zf + 0.1], [x1 + 0.1, zb - 0.1], [x0 - 0.1, zb - 0.1]], 10.6, 10.75, 1, 1, { bottom: true });
    K.prism(B.precast, [[x0, zf + 0.15], [x1, zf + 0.15], [x1, zb - 0.15], [x0, zb - 0.15]], FL, 0.7, 1, 1);
    for (let x = x0 + 0.6; x <= x1 - 0.5; x += (x1 - x0 - 1.2) / 6) {
      K.cyl(B.steel, x, zb - 0.25, 0.17, FL, 10.5, 8);
      SP.bar3(B.steel, [x, 8.6, zb - 0.3], [x, 0.05, zb - 5.6], 0.11, 6);
      SP.bar3(B.steel, [x, 4.3, zb - 0.3], [x, 2.2, zb - 3.5], 0.08, 6);
      K.cyl(B.precast, x, zb - 5.6, 0.35, FL, 0.25, 8);
    }
    K.prism(F.dark, eye, 0, 10.6, 1, 1);
    S([[x0, zf + 0.15], [x1, zf + 0.15], [x1, zb - 0.6], [x0, zb - 0.6]], 0, 10.6);
  }

  // ================= SW clock tower + drum stair (main entrance) =================
  {
    const mid = [-2366.85, -1091.3], n = [-0.696, 0.718], u = [0.718, 0.696];
    const L = (a, o) => [mid[0] + u[0] * a + n[0] * o, mid[1] + u[1] * a + n[1] * o];
    const sq = (hw, o0, o1) => [L(-hw, o0), L(hw, o0), L(hw, o1), L(-hw, o1)];
    const shaft = sq(2.4, -3.3, 1.5), stage = sq(2.6, -3.5, 1.7), eaveR = sq(2.85, -3.75, 1.95);
    // shaft: brick with stone base/bands and a glazed slot on the front
    for (const f of K.ringFaces(shaft)) {
      const front = f.n[0] * n[0] + f.n[1] * n[1] > 0.9, holes = front ? [[f.L / 2 - 0.55, 4.15, f.L / 2 + 0.55, 17.6]] : [];
      K.wall(B.brick, f, 0, 1, f.L, 19, holes, BSU, BSV);
      K.blk(B.stone, f, 0, FL, f.L, 1, 0, 0.08);
      for (const y of [3.75, 9.35, 18.6]) K.blk(B.stone, f, 0, y, f.L, y + 0.3, 0, 0.07);
      if (front) K.curtain(f, f.L / 2 - 0.55, 4.15, f.L / 2 + 0.55, 17.6, { bay: 1.1, dep: 0.15, rows: [6.6, 8.0, 9.7, 11.4, 13.1, 14.8, 16.5], mbuf: B.white });
    }
    K.prism(B.stone, stage, 19, 22.5, 0.5, 0.5, { top: true, bottom: true });
    for (const f of K.ringFaces(stage)) { const s0 = f.L / 2 - 1.25, s1 = s0 + 2.5; B.clock.q(f.P(s0, 19.5, 0.04), f.P(s1, 19.5, 0.04), f.P(s1, 22.0, 0.04), f.P(s0, 22.0, 0.04), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    K.prism(B.stone, sq(2.85, -3.75, 1.95), 22.4, 22.65, 1, 1, { bottom: true });
    const apex = [...L(0, -0.9)]; const ring = eaveR;
    for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4], sl = Math.hypot(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2, 5); B.pyr.tri([a[0], 22.65, a[1]], [b[0], 22.65, b[1]], [apex[0], 27.6, apex[1]], [0, 0], [5.7 * 0.6, 0], [2.85 * 0.6, sl * 0.6]); F.dark.tri([a[0], 22.65, a[1]], [b[0], 22.65, b[1]], [apex[0], 27.6, apex[1]], [0, 0], [1, 0], [0.5, 1]); }
    K.cyl(B.iron, apex[0], apex[1], 0.1, 27.5, 29.2, 6, 0.02); K.cyl(B.coping, apex[0], apex[1], 0.16, 27.4, 27.75, 6, 0.12);
    K.prism(F.brick, shaft, 0, 19, 1, 1, { top: false }); K.prism(F.membrane, stage, 19, 22.5, 1, 1);
    S(shaft, 0, 27.5);
    // landing + drum + twin wide stairs flanking the drum (photos 04/05)
    const land = sq(3.9, 1.5, 7.6); K.prism(B.brick, land, FL, 3.9, BSU, BSV, { top: false }); SP.fill(B.conc, land, 3.9, 0.3);
    const dc = L(0, 7.4);
    K.cyl(B.brick, dc[0], dc[1], 3.6, FL, 3.9, 28); K.cyl(B.stone, dc[0], dc[1], 3.72, 3.9, 4.15, 28); K.cyl(B.stone, dc[0], dc[1], 3.68, FL, 0.45, 28);
    SP.fill(B.conc, circle(dc, 3.72, 28), 4.15, 0.3); SP.fill(B.stone, circle(dc, 3.72, 28), 4.15, 0.3);
    const rr = circle(dc, 3.55, 24); for (let i = 0; i < rr.length; i++) { const a = rr[i], b = rr[(i + 1) % rr.length]; SP.bar3(B.iron, P3(a, 5.15), P3(b, 5.15), 0.03); if (i % 2 === 0) K.cyl(B.iron, a[0], a[1], 0.025, 4.15, 5.15, 4); }
    K.cyl(F.brick, dc[0], dc[1], 3.6, 0, 4.15, 10);
    S(circle(dc, 3.7, 12), 0, 4.15); S(land, 0, 3.9);
    const SA = 3.9, SO0 = 1.6, SO1 = 7.6, TR = 0.32;
    for (const sd of [-1, 1]) for (let k = 0; k < 12; k++) {
      const a0 = sd * (SA + TR * k), a1 = sd * (SA + TR * (k + 1)), top = 3.9 - 0.3 * (k + 1);
      K.prism(B.precast, [L(a0, SO0), L(a1, SO0), L(a1, SO1), L(a0, SO1)], 0, top + 0.001, 1, 1);
    }
    for (const sd of [-1, 1]) {
      const aE = sd * (SA + TR * 12);
      K.prism(B.brick, sd < 0 ? [L(aE, SO1), L(sd * SA, SO1), L(sd * SA, SO1 + 0.3), L(aE, SO1 + 0.3)] : [L(sd * SA, SO1), L(aE, SO1), L(aE, SO1 + 0.3), L(sd * SA, SO1 + 0.3)], FL, 1.1, BSU, BSV);
      for (const o of [SO1 - 0.1, (SO0 + SO1) / 2, SO0 + 0.2]) {
        SP.bar3(B.iron, P3(L(sd * SA, o), 4.85), P3(L(aE, o), 1.25), 0.03);
        for (const t of [0, 0.5, 1]) { const a = sd * SA + (aE - sd * SA) * t, y = 3.9 - 3.6 * t; K.cyl(B.iron, L(a, o)[0], L(a, o)[1], 0.025, y, y + 0.95, 4); }
      }
    }
    // entrance plaza
    SP.fill(B.conc, [...SP.offset(OUTER, 0.05), ...SP.offset(OUTER, 9).reverse()], 0.035, 0.3);
  }

  // ================= LF berm (photo 13): lawn slope between the LF foul wall and the clubhouse walk =================
  // inner edge 0.8 m off the foul wall / LF corner wall, outer edge 2.5 m off the clubhouse east faces; walk-mode floor below
  // round 5: people sit at the foot of the wall with ~0.5 m of its back still showing (photo 13), then the lawn climbs steeply
  // to ~1.9 m at the crest, so berm sitters look down over the wall onto the field; short steep back slope to the clubhouse walk
  const BZ0 = -1223.4, BZ1 = -1173, BS = [0, 0.1, 0.55, 0.72, 1], BH = [0.25, 0.4, 1.7, 1.9, 0.08];
  const bermIn = (z) => (z <= -1203.3 ? -2345.25 : -2345.25 - 0.1608 * (z + 1203.3));
  const bermOut = (z) => (z <= -1201.2 ? -2354.0 - 0.1630 * (z + 1230.85) : -2359.33 - 0.1693 * (z + 1200.15)) + 2.5;
  const bermH = (s) => { for (let i = 0; i + 1 < BS.length; i++) if (s <= BS[i + 1]) { const t = (s - BS[i]) / (BS[i + 1] - BS[i]); return BH[i] + (BH[i + 1] - BH[i]) * t; } return BH[BH.length - 1]; };
  {
    const nz = Math.ceil((BZ1 - BZ0) / 2), pt = (z, k) => { const xi = bermIn(z), xo = bermOut(z), x = xi + (xo - xi) * BS[k]; return [x, BH[k], z]; };
    const uv = (p) => [p[0] * 0.3, p[2] * 0.3];
    for (let j = 0; j < nz; j++) {
      const za = BZ0 + ((BZ1 - BZ0) * j) / nz, zb = BZ0 + ((BZ1 - BZ0) * (j + 1)) / nz;
      for (let k = 0; k + 1 < BS.length; k++) { const a = pt(za, k), b = pt(za, k + 1), c = pt(zb, k + 1), d = pt(zb, k); B.lawn.q(a, b, c, d, 1, 1, [uv(a), uv(b), uv(c), uv(d)]); }
    }
    // end caps (north + south) down to the ground
    for (const z of [BZ0, BZ1]) for (let k = 0; k + 1 < BS.length; k++) { const a = pt(z, k), b = pt(z, k + 1); B.lawn.q([a[0], 0, z], [b[0], 0, z], b, a, 1, 1, [[a[0] * 0.3, 0], [b[0] * 0.3, 0], [b[0] * 0.3, b[1] * 0.3], [a[0] * 0.3, a[1] * 0.3]]); }
    SP.line(B.conc, [[bermOut(BZ0) - 1.2, BZ0 - 1.5], [bermOut(-1202) - 1.2, -1202], [bermOut(BZ1) - 1.2, BZ1 + 1]], 2.0, 0.035); // clubhouse walk
  }
  const bermFloor = (x, z) => { if (z < BZ0 || z > BZ1) return undefined; const xi = bermIn(z), xo = bermOut(z), s = (xi - x) / (xi - xo); return s >= 0 && s <= 1 ? baseY + bermH(s) : undefined; };

  // ================= service apron behind CF/RF (aerial: light concrete from the scoreboard to the RF concourse) =================
  SP.fill(B.conc, [[-2282, -1246], [-2226, -1246], [-2226, -1104], [-2240.4, -1108], [-2240.4, -1122.5], [-2230.5, -1122.5], [-2230.5, -1148.5], [-2240.5, -1148.5], [-2240.5, -1152.3], [-2237.5, -1163.9], [-2245.6, -1200.3], [-2261.8, -1216.0], [-2282, -1220.6]], 0.03, 0.3);
  // LF bullpen bench shelter tucked behind the LF corner (aerial: dark roof at the west end of the pen)
  {
    const r = [[-2345.0, -1224.4], [-2338.2, -1224.4], [-2338.2, -1227.4], [-2345.0, -1227.4]];
    K.prism(B.pad, [[-2345.3, -1224.2], [-2337.9, -1224.2], [-2337.9, -1227.7], [-2345.3, -1227.7]], 2.6, 2.78, 1, 1, { bottom: true });
    K.prism(B.brick, [[-2345.0, -1227.15], [-2338.2, -1227.15], [-2338.2, -1227.4], [-2345.0, -1227.4]], FL, 2.6, BSU, BSV);
    K.prism(B.brick, [[-2345.0, -1224.4], [-2344.75, -1224.4], [-2344.75, -1227.15], [-2345.0, -1227.15]], FL, 2.6, BSU, BSV);
    for (const x of [-2341.6, -2338.4]) K.cyl(B.iron, x, -1224.6, 0.06, 0, 2.6, 6);
    K.prism(B.alu, [[-2344.6, -1226.3], [-2338.6, -1226.3], [-2338.6, -1226.9], [-2344.6, -1226.9]], 0.42, 0.47, 1, 1, { bottom: true });
    SP.fill(B.conc, r, 0.04, 0.3);
    K.prism(F.dark, r, 0, 2.78, 1, 1);
    S(r, 0, 2.78, { noProxy: true });
  }

  // ================= paths around the venue (concourse walks, service drive) =================
  SP.line(B.conc, [[-2338, -1076], [-2300, -1084], [-2262, -1094], [-2236, -1100], [-2226, -1102.5]], 4.0, 0.035);
  SP.line(B.conc, [[-2383, -1129], [-2378, -1170], [-2378, -1238]], 3.0, 0.035);

  // tree belt north of the road beyond the outfield (aerial: z -1312..-1284), deterministic jitter
  const trees = []; { let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    // mixed woodland edge: irregular spacing, spruce clumps, big oaks over small pears/lindens, scales 0.6..1.55 (no lollipop rows);
    // round 5: five staggered rows 3.5..8 m apart so the belt reads as a solid wood behind the outfield
    for (const [k, z0] of [-1284, -1290.5, -1297, -1303.5, -1310].entries()) for (let x = -2420 + k * 1.7; x < -2203; x += 3.6 + rnd() * 4.2) {
      if (rnd() < 0.05) continue; const r = rnd(), clump = Math.sin(x * 0.045 + k * 0.4) > 0.55;
      const sp = clump && r < 0.7 ? 'spruce' : r < 0.3 ? 'oak' : r < 0.5 ? 'maple' : r < 0.66 ? 'linden' : r < 0.8 ? 'locust' : r < 0.9 ? 'pear' : 'spruce';
      const sc = sp === 'pear' ? 0.6 + rnd() * 0.3 : sp === 'oak' ? 0.95 + rnd() * 0.6 : 0.7 + rnd() * 0.65;
      trees.push([x + (rnd() - 0.5) * 3.5, z0 + (rnd() - 0.5) * 4.5, sp, sc]);
    }
    // beyond the LF/LCF wall (clear of the bullpen, light tower and videoboard) and along the SE walk (photo 07, aerial)
    const NEAR_SP = ['oak', 'maple', 'linden', 'spruce', 'locust', 'oak', 'pear', 'maple', 'spruce'];
    for (const [x, z] of [[-2353, -1240.5], [-2344, -1242.5], [-2334.5, -1241], [-2325.5, -1243], [-2317, -1241], [-2298.5, -1242.5], [-2391, -1241], [-2382, -1243.5], [-2372.5, -1240.5], [-2250, -1090], [-2242, -1093], [-2234, -1095.5], [-2227, -1098]]) {
      const sp = NEAR_SP[Math.floor(rnd() * NEAR_SP.length)];
      trees.push([x + (rnd() - 0.5) * 1.5, z + (rnd() - 0.5) * 1.5, sp, sp === 'pear' ? 0.65 + rnd() * 0.25 : 0.7 + rnd() * 0.6]);
    } }
  const res = K.finish({ solids, centre: [-2308, -1155], trees, stats: { chairs: chairTris } });
  res.stats.tris += chairTris;
  res.group.position.y = baseY;
  // travel view: on the SW entrance plaza in front of the clock tower + drum stair (old pose sat inside the grandstand solid)
  const view = { x: -2366.85 + 0.718 * 7 - 0.696 * 12.5, z: -1091.3 + 0.696 * 7 + 0.718 * 12.5 };
  view.yaw = Math.atan2(-(-2366.85 - view.x), -(-1091.3 - view.z));
  return { ...res, terrainAware: true, replaces: ['way/283069985', 'relation/17718226', 'way/1072159891', 'way/874229042', 'way/1251768058'], clear: [SITE], view, floor: bermFloor };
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
function drawBoard(c, W, H) { // videoboard: PURDUE BASEBALL header, player panel + stats, line score, ALEXANDER FIELD footer
  c.fillStyle = '#060607'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#16161a'; c.fillRect(0, 0, W, 92); c.fillStyle = '#c9a54c'; c.fillRect(0, 88, W, 6);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e9e6dc'; c.font = 'bold 64px Arial Black, Arial'; c.fillText('PURDUE BASEBALL', W / 2, 48);
  const g = c.createLinearGradient(0, 100, 0, 470); g.addColorStop(0, '#2b2b31'); g.addColorStop(1, '#0d0d10'); c.fillStyle = g; c.fillRect(20, 104, 460, 366);
  c.fillStyle = '#efe9da'; c.beginPath(); c.arc(250, 205, 58, 0, 7); c.fill(); c.fillRect(170, 262, 160, 208); c.fillStyle = '#1c1c20'; c.fillRect(190, 300, 120, 18); c.font = 'bold 70px Arial'; c.fillStyle = '#1c1c20'; c.fillText('10', 250, 380);
  c.fillStyle = '#c9a54c'; c.font = 'bold 52px Arial'; c.textAlign = 'left'; c.fillText('VALDEZ', 510, 150);
  c.fillStyle = '#e9e6dc'; c.font = 'bold 34px Arial'; ['TODAY  2-3, 2B', 'AVG  .318', 'HR  9   RBI  41', 'OBP  .402'].forEach((t, i) => c.fillText(t, 510, 220 + i * 58));
  c.fillStyle = '#121216'; c.fillRect(20, 486, W - 40, 130); c.font = 'bold 32px Arial'; c.fillStyle = '#c9a54c'; c.textAlign = 'center';
  const x0 = 290, cw = 52; for (let i = 0; i < 9; i++) c.fillText(String(i + 1), x0 + cw * i, 512); ['R', 'H', 'E'].forEach((t, i) => c.fillText(t, x0 + cw * 9.6 + cw * 1.2 * i, 512));
  c.fillStyle = '#e9e6dc'; c.textAlign = 'left'; c.fillText('VISITORS', 40, 552); c.fillText('PURDUE', 40, 596); c.textAlign = 'center';
  [[0, 1, 0, 0, 2, 0], [1, 0, 0, 3, 0, 1]].forEach((row, r) => { row.forEach((v, i) => c.fillText(String(v), x0 + cw * i, 552 + 44 * r)); [[3, 7, 1], [5, 9, 0]][r].forEach((v, i) => c.fillText(String(v), x0 + cw * 9.6 + cw * 1.2 * i, 552 + 44 * r)); });
  c.fillStyle = '#c9a54c'; c.fillRect(0, 630, W, 4); c.fillStyle = '#e9e6dc'; c.font = 'bold 50px Georgia'; c.fillText('ALEXANDER FIELD', W / 2, 678);
}
function drawClock(c, W, H) {
  const r = W / 2 - 6, cx = W / 2, cy = H / 2;
  c.fillStyle = '#f5f1e4'; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); c.lineWidth = 10; c.strokeStyle = '#1b1c1e'; c.stroke();
  c.fillStyle = '#1b1c1e'; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c.save(); c.translate(cx + Math.sin(a) * (r - 22), cy - Math.cos(a) * (r - 22)); c.rotate(a); c.fillRect(-4, -12, 8, 24); c.restore(); }
  c.font = 'bold 64px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#b08d3c'; c.fillText('P', cx, cy + 40);
  c.strokeStyle = '#1b1c1e'; c.lineCap = 'round'; c.lineWidth = 9; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + 46, cy - 44); c.stroke(); c.lineWidth = 6; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx - 10, cy - 92); c.stroke();
}
function drawFlag(c, W, H) {
  for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#f4f4f4' : '#b22234'; c.fillRect(0, (i * H) / 13, W, H / 13 + 1); }
  c.fillStyle = '#3c3b6e'; c.fillRect(0, 0, W * 0.4, (H * 7) / 13); c.fillStyle = '#fff';
  for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) { c.beginPath(); c.arc(10 + k * 25 + (r % 2 ? 12 : 0), 9 + r * 11.5, 3, 0, 7); c.fill(); }
}
function drawBanner(c, W, H) {
  c.fillStyle = '#0d0d0f'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c5a44f'; c.lineWidth = 14; c.strokeRect(10, 10, W - 20, H - 20);
  c.fillStyle = '#c9a54c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 150px Georgia'; c.fillText('P', W / 2, H * 0.36);
  c.font = 'bold 38px Arial'; c.fillText('PURDUE', W / 2, H * 0.66); c.fillText('BASEBALL', W / 2, H * 0.75);
}
