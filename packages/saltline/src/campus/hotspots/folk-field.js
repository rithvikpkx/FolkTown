// Loren and Donna Folk Field (Purdue soccer; team building / press box / grandstand by CDFL 2012), hero module for
// alt/fields-corec (NW athletic complex). Layout from OSM (pitch way/283069984, practice pitch way/283069983, building
// way/383449914) + rectified ESRI aerial (10 px/m); elevations/materials from the CDFL photos (reference/alt/folk-field/).
// West of the game pitch: one-storey red-brick team building with cast-stone base/bands and grey standing-seam hip roofs
// (north + south masses), a two-storey press-box block in the middle under a white monopitch canopy that rises toward the
// field, "FOLK P FIELD" letters above the press glazing; two square brick towers with cream cast-stone tops, P medallions
// and grey pyramid roofs on the rear (west, entrance) side with a balcony between them. Aluminium bleachers in front of
// the building, black sideboards with gold lettering, team shelters, four light towers, small bleachers on the east side
// and behind both goals, black windscreen fencing, south entry gate booth, practice pitch to the west.
import { std } from './lib/common.js';
import { kit, pbr } from './lib/g5-farwest-kit.js';
import * as SP from './lib/alt-fields-corec-sports.js';

const ID = 'folk-field';
const SITE = [[-2226, -1240], [-2030, -1240], [-2030, -1100], [-2226, -1100]];
const C = [-2077.85, -1170.0]; // game pitch centre (OSM rect x -2114.9..-2040.7, z -1227.1..-1112.8)
const PC = [-2186.0, -1167.0]; // practice pitch markings centre (aerial)
const XW = -2137.6, XE = -2125.4, XM = (XW + XE) / 2; // team building wall lines (N/S masses)
const ZN0 = -1205.2, ZN1 = -1179.0, ZS0 = -1159.6, ZS1 = -1138.4; // north / south masses
const PR = [[-2137.6, -1179.0], [-2129.5, -1179.0], [-2129.5, -1159.6], [-2137.6, -1159.6]]; // press block, rear (low) part
const PB = [[-2129.5, -1178.4], [-2121.8, -1178.4], [-2121.8, -1160.2], [-2129.5, -1160.2]]; // press box (2 storeys)
const TW = [[-2142.0, -1178.8, -1172.6], [-2142.0, -1166.2, -1160.0]]; // towers: x0, z0, z1 (east face at x -2136.4)
const BSU = 1 / 1.9, BSV = 1 / 0.95;
const circle = (c, r, n = 16) => SP.arc(c, r, 0, 2 * Math.PI * (1 - 1 / n), n - 1);
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export async function build(G = {}) {
  const { baseY, low } = SP.site(G, SITE, 10);
  const FL = Math.min(-0.3, low - 0.2);
  const K = kit(ID, {
    ...SP.sportsMats(),
    brick: pbr('bricks085', { color: 0xd99a84, ns: 0.9 }),
    roofG: SP.corrMat(0xa4a8aa, { rough: 0.5, metal: 0.3 }), // mid-grey standing seam (metal 0.55 mirrored the sky and read blue)
    stone: pbr('concrete034', { color: 0xf0e2c0, rough: 0.85, ns: 0.5 }), // cream cast stone (tower tops read grey-green in shade)
    canopy: std({ color: 0xefefeb, metalness: 0.2, roughness: 0.5 }),
    under: SP.corrMat(0xe8e8e4, { rough: 0.6, metal: 0.15 }),
    door: std({ color: 0x8c8676, roughness: 0.6, metalness: 0.3 }),
    board: SP.canvasMat(2048, 128, drawBoards, { repeat: true }),
    letters: SP.textMat(2048, 256, 'FOLK  \u00a0  FIELD', { color: '#fbf7ee', stroke: '#3a2c20', lw: 4, font: 'bold 190px Georgia, serif' }),
    pLogo: SP.canvasMat(256, 256, drawP, { mat: { transparent: true, alphaTest: 0.4 } }),
    small: SP.textMat(1024, 128, 'PURDUE SOCCER', { color: '#f3efe2', font: 'bold 92px Arial' }),
    conc2: SP.textMat(1024, 128, 'CONCESSIONS', { color: '#f3efe2', font: 'bold 96px Arial' }),
    medal: SP.canvasMat(256, 256, drawMedal, { mat: { transparent: true, alphaTest: 0.4 } }),
    sboard: SP.emissiveMat(1024, 512, drawScore, { glow: 0.55 }),
    plexi: std({ color: 0x6d7880, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.35, depthWrite: false }),
  }, { FAR: 320 });
  const B = K.B, F = K.F, solids = [], S = (poly, y0, y1, o = {}) => solids.push({ poly, baseY: baseY + y0, topY: baseY + y1, ...o });
  const P3 = (p, y) => [p[0], y, p[1]];
  const stripRing = (pts, t) => { const a = SP.offset(pts, t / 2), b = SP.offset(pts, -t / 2); return [...a, ...b.reverse()]; };

  // ================= ground: turf, markings, goals =================
  const GAME = rect(-2117.3, -1236.0, -2037.2, -1110.2), PRAC = rect(-2221.0, -1236.0, -2145.0, -1110.2);
  SP.stripes(B.grassA, B.grassB, GAME, [0, 1], 5.5, 0.02, { phase: C[1] + 2.75 });
  SP.stripes(B.grassA, B.grassB, PRAC, [1, 1], 7, 0.02);
  SP.soccer(K, C, [0, 1], 109.7, 68.6);
  SP.soccer(K, PC, [0, 1], 110, 68);
  for (const r of [GAME, PRAC]) SP.fill(F.grassA, r, 0.02);

  // ================= team building: north + south hipped masses =================
  const wallFn = (end) => (f, y0, y1, info) => {
    const east = f.n[0] > 0.7, west = f.n[0] < -0.7, holes = [];
    if (west) { const n = Math.max(1, Math.round(f.L / 4.6)); for (let i = 0; i < n; i++) { const c = (f.L * (i + 0.5)) / n; holes.push(i % 2 ? [c - 0.55, 2.6, c + 0.55, 3.5] : [c - 0.6, 0.6, c + 0.6, 2.8]); } }
    if (!east && !west && end === f.n[1] > 0) holes.push([f.L / 2 - 2.2, 0.6, f.L / 2 + 2.2, 3.0]); // service / concession opening on the outer end
    K.wall(B.brick, f, 0, 0.6, f.L, y1, holes, BSU, BSV);
    K.blk(B.stone, f, 0, FL, f.L, 0.6, 0, 0.06);
    K.blk(B.stone, f, 0, y1 - 0.35, f.L, y1, 0, 0.08);
    K.blk(B.stone, f, 0, 2.9, f.L, 3.05, 0, 0.04);
    for (const h of holes) {
      if (h[1] < 1) { K.quad(B.door, f, h[0], h[1], h[2], h[3], -0.15); K.blk(B.stone, f, h[0] - 0.15, h[3], h[2] + 0.15, h[3] + 0.12, 0, 0.05); for (const s of [h[0], h[2]]) B.brick.q(f.P(s, h[1], s === h[0] ? 0 : -0.15), f.P(s, h[1], s === h[0] ? -0.15 : 0), f.P(s, h[3], s === h[0] ? -0.15 : 0), f.P(s, h[3], s === h[0] ? 0 : -0.15), BSU, BSV); }
      else K.win(f, h[0], h[1], h[2], h[3], { dep: 0.15, reveal: B.brick, frame: B.white, fw: 0.05, flatFrame: true, sill: { buf: B.stone } });
    }
    if (!east && !west && end === f.n[1] > 0) { K.blk(B.stone, f, f.L / 2 - 2.6, 3.0, f.L / 2 + 2.6, 3.25, 0, 0.9); B.conc2.q(f.P(f.L / 2 - 1.6, 3.35, 0.05), f.P(f.L / 2 + 1.6, 3.35, 0.05), f.P(f.L / 2 + 1.6, 3.75, 0.05), f.P(f.L / 2 - 1.6, 3.75, 0.05), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  };
  const mass = (z0, z1, end) => {
    K.bar([[XM, z0], [XM, z1]], XE - XW, 4.4, 7.0, { ends: ['hip', 'hip'], roof: 'roofG', farWall: 'brick', su: BSU, sv: BSV, ov: 0.45, soffit: 'white', rsu: 0.55, rsv: 0.55, wallFn: wallFn(end) });
    S(rect(XW, z0, XE, z1), 0, 5.7);
  };
  mass(ZN0, ZN1, false); // north mass: outer end faces north (n.z < 0)
  mass(ZS0, ZS1, true); // south mass: concessions opening on the south end (photo 03)
  // ridge vents
  for (const z of [-1196, -1189, -1151, -1146]) K.cyl(B.white, XM, z, 0.28, 6.6, 7.6, 8);

  // ================= press block (rear low part + two-storey press box) =================
  for (const f of K.ringFaces(PR)) {
    K.wall(B.brick, f, 0, 0.6, f.L, 5.6, [], BSU, BSV); K.blk(B.stone, f, 0, FL, f.L, 0.6, 0, 0.06); K.blk(B.stone, f, 0, 5.3, f.L, 5.6, 0, 0.08);
  }
  K.flatRoof(PR, 5.3, { ph: 0.3 }); K.prism(F.brick, PR, 0, 5.6, 1, 1, { top: false }); S(PR, 0, 5.6);
  // rooftop units (aerial)
  for (const [x, z, w, d] of [[-2134.6, -1176.2, 2.4, 1.6], [-2132.4, -1176.6, 1.4, 1.4], [-2134.0, -1163.0, 2.2, 1.8], [-2131.8, -1162.6, 1.2, 1.2]]) K.prism(B.white, rect(x - w / 2, z - d / 2, x + w / 2, z + d / 2), 5.3, 6.4, 1, 1, { bottom: false });
  for (const f of K.ringFaces(PB)) {
    const Lf = f.L;
    if (f.n[0] > 0.7) { // field façade (photo 01)
      const dh = [[Lf / 2 - 1.6, 0, Lf / 2 + 1.6, 2.5]], gl0 = 3.35, gl1 = 5.35;
      K.wall(B.brick, f, 0, 0.6, Lf, 8.6, [...dh, [0.7, gl0, Lf - 0.7, gl1]], BSU, BSV);
      K.blk(B.stone, f, 0, FL, Lf, 0.6, 0, 0.06);
      K.curtain(f, Lf / 2 - 1.6, 0, Lf / 2 + 1.6, 2.5, { bay: 1.1, dep: 0.25, mbuf: B.frame, tint: [0.14, 0.16, 0.19] });
      B.small.q(f.P(Lf / 2 - 1.5, 2.62, 0.05), f.P(Lf / 2 + 1.5, 2.62, 0.05), f.P(Lf / 2 + 1.5, 2.98, 0.05), f.P(Lf / 2 - 1.5, 2.98, 0.05), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      for (const s of [Lf / 2 - 3.6, Lf / 2 + 2.6]) B.medal.q(f.P(s, 1.0, 0.05), f.P(s + 1.0, 1.0, 0.05), f.P(s + 1.0, 2.2, 0.05), f.P(s, 2.2, 0.05), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      K.blk(B.stone, f, 0, gl0 - 0.25, Lf, gl0, 0, 0.12);
      K.curtain(f, 0.7, gl0, Lf - 0.7, gl1, { bay: (Lf - 1.4) / 8, dep: 0.15, mbuf: B.white, tint: [0.15, 0.18, 0.21] });
      K.blk(B.stone, f, 0, gl1, Lf, gl1 + 0.3, 0, 0.1);
      B.letters.q(f.P(1.6, 5.95, 0.05), f.P(Lf - 1.6, 5.95, 0.05), f.P(Lf - 1.6, 7.55, 0.05), f.P(1.6, 7.55, 0.05), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      B.pLogo.q(f.P(Lf / 2 - 0.85, 5.9, 0.07), f.P(Lf / 2 + 0.85, 5.9, 0.07), f.P(Lf / 2 + 0.85, 7.6, 0.07), f.P(Lf / 2 - 0.85, 7.6, 0.07), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      K.blk(B.stone, f, 0, 8.25, Lf, 8.6, 0, 0.08);
    } else if (Math.abs(f.n[1]) > 0.7) { // side faces: one press window at the field end (photo 03)
      const s0 = f.n[1] > 0 ? Lf - 2.6 : 0.6, holes = [[s0, gl(3.35), s0 + 2.0, 5.35]];
      K.wall(B.brick, f, 0, 0.6, Lf, 8.6, holes, BSU, BSV); K.blk(B.stone, f, 0, FL, Lf, 0.6, 0, 0.06);
      K.curtain(f, s0, 3.35, s0 + 2.0, 5.35, { bay: 1.0, dep: 0.15, mbuf: B.white, tint: [0.15, 0.18, 0.21] });
      K.blk(B.stone, f, 0, 5.35, Lf, 5.65, 0, 0.1); K.blk(B.stone, f, 0, 8.25, Lf, 8.6, 0, 0.08);
    } else { K.wall(B.brick, f, 0, 5.0, Lf, 8.6, [], BSU, BSV); K.blk(B.stone, f, 0, 8.25, Lf, 8.6, 0, 0.08); }
  }
  K.flatRoof(PB, 8.3, { ph: 0.3 }); K.prism(F.brick, PB, 0, 8.6, 1, 1, { top: false }); S(PB, 0, 8.6);
  // white monopitch canopy rising toward the field (photos 01, 03): back x -2130 @ 9.6, front x -2120.4 @ 11.1
  {
    const xb = -2130.1, xf = -2120.4, za = -1179.4, zb = -1159.2, yb = 9.6, yf = 11.1, th = 0.35, yAt = (x) => yb + ((x - xb) / (xf - xb)) * (yf - yb);
    const t = (x, z, d = 0) => [x, yAt(x) - d, z];
    B.canopy.q(t(xb, zb), t(xf, zb), t(xf, za), t(xb, za), 1, 1);
    B.under.q(t(xb, za, th), t(xf, za, th), t(xf, zb, th), t(xb, zb, th), 0.4, 0.4);
    for (const [a, b] of [[[xf, za], [xf, zb]], [[xb, zb], [xb, za]], [[xb, za], [xf, za]], [[xf, zb], [xb, zb]]]) B.canopy.q(t(a[0], a[1], th), t(b[0], b[1], th), t(b[0], b[1]), t(a[0], a[1]), 1, 1);
    F.canopy.q(t(xb, zb), t(xf, zb), t(xf, za), t(xb, za), 1, 1);
    // tapered steel ribs + raking struts from the press-box roof
    for (let z = za + 0.4; z <= zb - 0.39; z += (zb - za - 0.8) / 5) {
      SP.bar3(B.white, t(xb + 0.2, z, th + 0.15), t(xf - 0.2, z, th + 0.1), 0.1);
      SP.bar3(B.white, [-2127.6, 8.6, z], t(-2123.0, z, th + 0.12), 0.09);
      K.cyl(B.white, -2129.2, z, 0.1, 8.6, yAt(-2129.2) - th - 0.1, 6);
      S(circle([-2129.2, z], 0.15, 6), 8.6, yAt(-2129.2), { noProxy: true });
    }
  }

  // ================= rear towers + balcony link (photo 04) =================
  for (const [x0, z0, z1] of TW) {
    const ring = rect(x0, z0, -2136.4, z1), TH = 10.4;
    for (const f of K.ringFaces(ring)) {
      const Lf = f.L, west = f.n[0] < -0.7, slot = west ? [[Lf / 2 - 0.65, 0.9, Lf / 2 + 0.65, 7.7]] : [];
      K.wall(B.brick, f, 0, 0.6, Lf, 8.0, slot, BSU, BSV); K.blk(B.stone, f, 0, FL, Lf, 0.6, 0, 0.06);
      K.blk(B.stone, f, -0.12, 8.0, Lf + 0.12, TH, 0, 0.12);
      K.blk(B.stone, f, -0.25, TH, Lf + 0.25, TH + 0.3, 0, 0.25);
      if (west) { K.curtain(f, Lf / 2 - 0.65, 0.9, Lf / 2 + 0.65, 7.7, { bay: 1.3, dep: 0.2, rows: [1.75, 2.6, 3.45, 4.3, 5.15, 6.0, 6.85], mbuf: B.white, tint: [0.12, 0.14, 0.17] }); K.blk(B.stone, f, Lf / 2 - 0.8, 7.7, Lf / 2 + 0.8, 7.9, 0, 0.08); } // tall glazed slot, white mullions (photo 04)
      if (!(f.n[0] > 0.7)) B.medal.q(f.P(Lf / 2 - 0.6, 8.6, 0.14), f.P(Lf / 2 + 0.6, 8.6, 0.14), f.P(Lf / 2 + 0.6, 9.8, 0.14), f.P(Lf / 2 - 0.6, 9.8, 0.14), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    const er = rect(x0 - 0.3, z0 - 0.3, -2136.1, z1 + 0.3), cx = (x0 - 2136.4) / 2, cz = (z0 + z1) / 2, ap = [cx, TH + 3.9, cz];
    for (let i = 0; i < 4; i++) { const a = er[i], b = er[(i + 1) % 4]; B.roofG.tri([a[0], TH + 0.3, a[1]], [b[0], TH + 0.3, b[1]], ap, [0, 0], [3, 0], [1.5, 2.5]); F.roofG.tri([a[0], TH + 0.3, a[1]], [b[0], TH + 0.3, b[1]], ap, [0, 0], [1, 0], [0.5, 1]); }
    K.cyl(B.iron, cx, cz, 0.05, TH + 3.8, TH + 4.9, 6, 0.015);
    K.prism(F.brick, ring, 0, TH, 1, 1, { top: false });
    S(ring, 0, TH + 3.9);
  }
  {
    const ring = rect(-2141.0, -1172.6, -2137.6, -1166.2);
    for (const f of K.ringFaces(ring)) {
      const Lf = f.L, west = f.n[0] < -0.7;
      K.wall(B.brick, f, 0, 0.6, Lf, 6.4, west ? [[0.6, 0.0, Lf - 0.6, 2.9], [1.4, 4.3, Lf - 1.4, 6.0]] : [], BSU, BSV);
      K.blk(B.stone, f, 0, FL, Lf, 0.6, 0, 0.06); K.blk(B.stone, f, 0, 6.1, Lf, 6.4, 0, 0.08);
      if (west) {
        K.curtain(f, 0.6, 0, Lf - 0.6, 2.9, { bay: 1.3, dep: 0.25, mbuf: B.frame, tint: [0.13, 0.15, 0.18] });
        K.curtain(f, 1.4, 4.3, Lf - 1.4, 6.0, { bay: 1.2, dep: 0.15, mbuf: B.white, tint: [0.15, 0.18, 0.21] });
        K.blk(B.stone, f, 0.3, 3.75, Lf - 0.3, 4.3, 0, 1.1); // balcony slab
        SP.bar3(B.iron, f.P(0.4, 5.35, 1.05), f.P(Lf - 0.4, 5.35, 1.05), 0.03);
        for (let s = 0.4; s <= Lf - 0.39; s += (Lf - 0.8) / 8) { const p = f.P(s, 0, 1.05); K.cyl(B.iron, p[0], p[2], 0.015, 4.3, 5.35, 3); }
      }
    }
    K.flatRoof(ring, 6.1, { ph: 0.3 }); S(ring, 0, 6.4);
  }

  // ================= grandstands (aluminium bleachers in front of the building) =================
  const stands = [];
  for (const [z0, z1] of [[ZN0 - 0.2, -1179.0], [-1159.6, ZS1 + 0.2]]) {
    const pts = [[-2118.5, z0], [-2118.5, z1]];
    const T = SP.tiers(K, pts, 1, 7, { d: 0.8, rise: 0.36, y0: 0.5, ground: 0, buf: B.alu, riserBuf: B.galv });
    SP.benches(K, T, { buf: B.alu });
    stands.push(T);
    const yTop = T.top + 0.36;
    SP.fill(B.conc, rect(XE, z0, -2124.1, z1), yTop, 0.3);
    for (const [d0, d1, y] of [[0, 2.8, 1.4], [2.8, 5.6, yTop]]) S(rect(-2118.5 - d1, z0, -2118.5 - d0, z1), 0, y);
    S(rect(XE, z0, -2124.1, z1), 0, yTop);
    // rails: front, ends, aisles
    SP.bar3(B.galv, [-2118.4, 1.5, z0], [-2118.4, 1.5, z1], 0.03);
    for (const z of [z0, z1]) { SP.bar3(B.galv, [-2118.4, 1.5, z], [-2124.1, yTop + 1.0, z], 0.03); K.cyl(B.galv, -2118.4, z, 0.03, 0.5, 1.5, 4); K.cyl(B.galv, -2124.1, z, 0.03, yTop, yTop + 1.0, 4); }
    for (const zf of [0.33, 0.67]) { const z = z0 + (z1 - z0) * zf; SP.bar3(B.galv, [-2118.6, 1.4, z], [-2124.0, yTop + 0.9, z], 0.025); }
  }
  // stair ramps at the outer ends of the stands up to the top walkway
  for (const [z, s] of [[ZN0 - 0.2, -1], [ZS1 + 0.2, 1]]) {
    for (let k = 0; k < 9; k++) K.prism(B.precast, rect(-2125.3, z + s * 0.3 * k, -2123.0, z + s * 0.3 * (k + 1)), 0, 2.97 - 0.33 * k, 1, 1);
    S(rect(-2125.3, Math.min(z, z + s * 2.7), -2123.0, Math.max(z, z + s * 2.7)), 0, 1.5);
  }

  // ================= sideboards, team shelters =================
  const boards = [[[-2116.9, -1224], [-2116.9, -1194]], [[-2116.9, -1181], [-2116.9, -1169]], [[-2116.9, -1155], [-2116.9, -1116]]];
  for (const b of boards) {
    const [a, c] = b, L = Math.abs(c[1] - a[1]);
    B.board.q([a[0] + 0.05, 0, c[1]], [a[0] + 0.05, 0, a[1]], [a[0] + 0.05, 0.95, a[1]], [a[0] + 0.05, 0.95, c[1]], 1, 1, [[0, 0], [L / 14, 0], [L / 14, 1], [0, 1]]);
    K.prism(B.dark, rect(a[0] - 0.04, a[1], a[0] + 0.04, c[1]), 0, 0.97, 1, 1, { bottom: false });
    F.dark.q([a[0], 0, c[1]], [a[0], 0, a[1]], [a[0], 0.95, a[1]], [a[0], 0.95, c[1]], 1, 1);
    for (let z = Math.min(a[1], c[1]); z <= Math.max(a[1], c[1]); z += 2.5) K.cyl(B.iron, a[0] - 0.1, z, 0.03, 0, 0.95, 4);
    S(rect(a[0] - 0.08, Math.min(a[1], c[1]), a[0] + 0.08, Math.max(a[1], c[1])), 0, 0.97, { noProxy: true });
  }
  const shelter = (z0, z1) => {
    const x0 = -2117.2, x1 = -2115.3;
    K.prism(B.dark, rect(x0 - 0.1, z0, x1 + 0.2, z1), 2.25, 2.35, 1, 1, { bottom: true });
    B.plexi.q([x0, 0, z0], [x0, 0, z1], [x0, 2.25, z1], [x0, 2.25, z0], 1, 1);
    for (const z of [z0, z1]) B.plexi.q([x0, 0, z], [x1, 0, z], [x1, 2.25, z], [x0, 2.25, z], 1, 1);
    for (const z of [z0, z1]) for (const x of [x0, x1]) K.cyl(B.alu, x, z, 0.04, 0, 2.25, 6);
    K.prism(B.alu, rect(x0 + 0.15, z0 + 0.2, x0 + 0.55, z1 - 0.2), 0.42, 0.47, 1, 1, { bottom: true });
    F.dark.q([x1, 0, z1], [x1, 0, z0], [x1, 2.3, z0], [x1, 2.3, z1], 1, 1);
    S(rect(x0 - 0.1, z0, x0 + 0.1, z1), 0, 2.35, { noProxy: true });
  };
  shelter(-1193, -1182); shelter(-1168, -1156);

  // ================= small bleachers (east side, behind both goals) =================
  const bleach = (pts, back, rows, opt = {}) => {
    const T = SP.tiers(K, pts, back, rows, { d: 0.75, rise: 0.3, y0: 0.4, ground: 0, buf: B.alu, riserBuf: B.galv, under: 'open', legs: 2.5, ...opt });
    SP.benches(K, T, { buf: B.alu, seatH: 0.4 });
    S([...pts, ...T.backPts.slice().reverse()], 0, T.top * 0.6 + 0.3);
    const a = T.backPts[0], b = T.backPts[T.backPts.length - 1], yR = T.top + 1.05;
    SP.bar3(B.galv, P3(a, yR), P3(b, yR), 0.03);
    for (const p of [a, b]) K.cyl(B.galv, p[0], p[1], 0.03, 0, yR, 4);
    return T;
  };
  bleach([[-2039.6, -1159.2], [-2039.6, -1181.0]], 1, 8); // main east bleacher
  for (const [z0, z1] of [[-1204.0, -1210.0], [-1188.0, -1194.0], [-1145.0, -1150.0], [-1136.0, -1141.0]]) bleach([[-2039.6, z0], [-2039.6, z1]], 1, 3);
  for (const [x0, x1] of [[-2108.5, -2102.6], [-2102.0, -2096.1], [-2095.5, -2089.6], [-2073.5, -2067.6], [-2067.0, -2061.1], [-2060.5, -2054.6]]) {
    bleach([[x0, -1232.4], [x1, -1232.4]], -1, 3); bleach([[x0, -1112.6], [x1, -1112.6]], 1, 3);
  }

  // ================= light towers, scoreboard =================
  for (const [x, z] of [[-2121.2, -1212.0], [-2121.2, -1127.5], [-2037.4, -1212.5], [-2037.4, -1127.5]]) {
    SP.lightTower(K, x, z, 30, C[0] + (x < C[0] ? 8 : -8), z < C[1] ? C[1] - 22 : C[1] + 22, { rows: 4, cols: 5, r0: 0.45, r1: 0.22 });
    S(circle([x, z], 0.7, 8), 0, 1.2, { noProxy: true });
  }
  { const p = [-2037.6, -1234.6], yaw = Math.atan2(-1170 - p[1], -2120 - p[0]);
    SP.scoreboard(K, p[0], p[1], yaw, 7.6, 3.6, 3.2, 'sboard', { depth: 0.7, cols: 2, colR: 0.22 });
    S(circle(p, 2.4, 8), 0, 6.8); }

  // ================= fences, gate booth =================
  const encl = [[-2141.4, -1109.6], [-2144.6, -1109.6], [-2144.6, -1236.6], [-2036.2, -1236.6], [-2036.2, -1109.6], [-2124.4, -1109.6]];
  SP.chainLink(K, encl, 2.0, { black: true, post: 3, far: true });
  SP.windscreen(K, encl, 1.8, { y0: 0.1 });
  SP.chainLink(K, [[-2144.6, -1236.6], [-2221.6, -1236.6], [-2221.6, -1109.6], [-2144.6, -1109.6]], 2.0, { black: true, post: 3, far: true });
  for (let i = 0; i + 1 < encl.length; i++) S(stripRing([encl[i], encl[i + 1]], 0.2), 0, 2.0, { noProxy: true });
  for (const seg of [[[-2144.6, -1236.6], [-2221.6, -1236.6]], [[-2221.6, -1236.6], [-2221.6, -1109.6]], [[-2221.6, -1109.6], [-2144.6, -1109.6]]]) S(stripRing(seg, 0.2), 0, 2.0, { noProxy: true });
  // south entry: hip-roofed brick ticket booth between two iron gates
  K.bar([[-2135.8, -1111.2], [-2132.2, -1111.2]], 3.0, 2.7, 4.0, { ends: ['hip', 'hip'], roof: 'roofG', farWall: 'brick', su: BSU, sv: BSV, ov: 0.4, soffit: 'white',
    wallFn: (f, y0, y1) => { const w = f.n[1] < -0.7 || f.n[1] > 0.7 ? [[f.L / 2 - 0.9, 1.0, f.L / 2 + 0.9, 2.1]] : []; K.wall(B.brick, f, 0, 0.5, f.L, y1, w, BSU, BSV); K.blk(B.stone, f, 0, FL, f.L, 0.5, 0, 0.05); for (const h of w) K.win(f, h[0], h[1], h[2], h[3], { dep: 0.12, reveal: B.brick, frame: B.white, fw: 0.05, flatFrame: true, sill: { buf: B.stone } }); } });
  S(rect(-2135.8, -1112.7, -2132.2, -1109.7), 0, 3.4);
  for (const [xa, xb] of [[-2141.4, -2136.0], [-2132.0, -2124.4]]) {
    for (const x of [xa, xb]) K.cyl(B.iron, x, -1109.6, 0.08, 0, 2.3, 6);
    for (const y of [0.25, 1.95]) SP.bar3(B.iron, [xa, y, -1109.6], [xb, y, -1109.6], 0.03);
    for (let x = xa + 0.15; x < xb; x += 0.15) K.cyl(B.iron, x, -1109.6, 0.012, 0.25, 1.95, 3);
  }

  // ================= paving, walks, trees =================
  SP.fill(B.conc, [[-2143.6, -1207.5], [-2120.0, -1207.5], [-2120.0, -1205.6], [XE, -1205.6], [XE, ZS1], [-2120.0, ZS1], [-2120.0, -1110.0], [-2143.6, -1110.0]], 0.035, 0.3);
  SP.fill(B.conc, rect(-2122.4, -1234.0, -2119.6, -1207.5), 0.035, 0.3);
  SP.fill(B.conc, rect(-2124.0, -1109.4, -2141.6, -1100.5).reverse(), 0.035, 0.3);
  SP.line(B.conc, [[-2035.0, -1236.0], [-2035.0, -1104.0], [-2124.0, -1104.0]], 2.4, 0.035);
  SP.line(B.conc, [[-2141.6, -1104.0], [-2222.0, -1104.0]], 2.4, 0.035);
  const noGrass = [GAME, PRAC, rect(XW, ZN0, XE, ZS1), rect(-2142.2, -1179, -2136.4, -1160), rect(-2125.3, ZN0 - 3, -2117.3, ZS1 + 3), // pitches, building, stands
    [[-2143.6, -1207.5], [-2120.0, -1207.5], [-2120.0, -1205.6], [XE, -1205.6], [XE, ZS1], [-2120.0, ZS1], [-2120.0, -1110.0], [-2143.6, -1110.0]], rect(-2122.4, -1234.0, -2119.6, -1207.5), rect(-2141.6, -1109.4, -2124.0, -1100.5)];
  const trees = [];
  for (const [x, z] of [[-2140.5, -1133.5], [-2134.5, -1132.5], [-2128.0, -1133.0], [-2140.0, -1125.5], [-2134.0, -1124.0], [-2127.5, -1125.0], [-2140.5, -1117.0], [-2128.0, -1116.5]]) trees.push([x, z, undefined, 0.55]);

  const res = K.finish({ solids, centre: [-2120, -1170], trees });
  res.group.position.y = baseY;
  const view = { x: -2062, z: -1118 };
  view.yaw = Math.atan2(-(-2125 - view.x), -(-1170 - view.z));
  return { ...res, terrainAware: true, replaces: ['way/283069984', 'way/283069983', 'way/383449914'], clear: [SITE], noGrass, view };
}

function gl(y) { return y; }
function drawBoards(c, W, H) { // 14 m repeat: PURDUE SOCCER | P | B1G | PURDUE SOCCER (gold on black)
  c.fillStyle = '#101112'; c.fillRect(0, 0, W, H);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#c9a54c'; c.font = 'bold 74px Arial Black, Arial'; c.fillText('PURDUE SOCCER', W * 0.22, H / 2 + 4, W * 0.4);
  c.font = 'bold 96px Georgia'; c.fillText('P', W * 0.5, H / 2 + 6);
  c.fillStyle = '#e8e6df'; c.font = 'bold 70px Arial Black, Arial'; c.fillText('B1G', W * 0.62, H / 2 + 4);
  c.fillStyle = '#c9a54c'; c.font = 'bold 74px Arial Black, Arial'; c.fillText('BOILER UP', W * 0.84, H / 2 + 4, W * 0.3);
}
function drawP(c, W, H) { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 230px Georgia'; c.lineWidth = 8; c.strokeStyle = '#2a2016'; c.strokeText('P', W / 2, H / 2 + 10); c.fillStyle = '#c9a54c'; c.fillText('P', W / 2, H / 2 + 10); }
function drawMedal(c, W, H) {
  const r = W / 2 - 6; c.fillStyle = '#f4f0e4'; c.beginPath(); c.arc(W / 2, H / 2, r, 0, 7); c.fill(); c.lineWidth = 10; c.strokeStyle = '#2a2a2a'; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 150px Georgia'; c.fillStyle = '#b08d3c'; c.fillText('P', W / 2, H / 2 + 8);
}
function drawScore(c, W, H) {
  c.fillStyle = '#070708'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#1b1b1f'; c.fillRect(0, 0, W, 96); c.fillStyle = '#c9a54c'; c.fillRect(0, 92, W, 6);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ece8dc'; c.font = 'italic bold 64px Arial Black, Arial'; c.fillText('PURDUE SOCCER', W / 2, 50);
  c.font = 'bold 44px Arial'; c.fillStyle = '#c9a54c'; c.fillText('PURDUE', W * 0.2, 150); c.fillText('GUEST', W * 0.8, 150);
  c.fillStyle = '#ff4a2a'; c.font = 'bold 150px Courier New, monospace'; c.fillText('2', W * 0.2, 280); c.fillText('1', W * 0.8, 280); c.fillStyle = '#ffd23a'; c.font = 'bold 120px Courier New, monospace'; c.fillText('63:41', W / 2, 270);
  c.fillStyle = '#ece8dc'; c.font = 'bold 40px Arial'; c.fillText('HALF 2', W / 2, 380); c.fillStyle = '#c9a54c'; c.fillRect(0, 430, W, 4); c.fillStyle = '#ece8dc'; c.font = 'bold 50px Arial'; c.fillText('FOLK FIELD', W / 2, 474);
}
