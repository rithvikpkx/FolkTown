// Hotspot: Fred and Mary Ford Dining Court (2004, Scholer Corporation). alt/dorms-north.
// Footprint: Purdue GIS building 40 (alt-dorms-north.json): a long gabled dining hall (multicolour blend tile, gablet vents,
// a limestone-trimmed parapet gable to Stadium Avenue) between a flat kitchen block to the north and a low glazed servery
// wing to the south-west whose west side is a tall curved brick "sail" rising to a prow at the south tip.
// Elevations from the Scholer, woody86, Student Life and Exponent photos (reference/alt/ford/):
//   * south: the hall's brick gable (stone T vent, 2x2 centre window, two side windows, stone rake coping and kneelers) above the
//     low glass wing; the wing's SE face is a full-height champagne-framed curtain wall under a stone drip and a brick band with
//     a stone coping; the prow is a limestone-based brick pier whose top climbs to the sail's point.
//   * sail: curved brick wall, limestone base, a limestone band that follows its rising top, a cap; at the south end it is
//     hollowed into a canopy over a recessed glass entrance.
//   * east (Beering Drive): tall brick wall with a limestone base and cornice band, slot windows in the GIS pilaster bays; the
//     "FRED AND MARY FORD DINING COURT" letters on the brick wall at the SE corner.
//   * north: flat-roofed kitchen block, glazed entrance in the V notch, loading dock to the service drive.
// Site from the ESRI aerial + OSM: brick-paver plaza at the SE face crossed by concrete bands, the wide walk and the walk that
// hugs the sail on the west, juniper beds and young trees toward Stadium Avenue, Purdue lamps.
// Interior (lib/ford-interior.js, lazy): the SE glass lobby, the dining room under the hall and the Thyme Square servery. The
// glass the interior is seen through (SE curtain wall, east return, east slots, south gable windows) is its own mesh, swapped
// for clear glass while the interior is shown (update()).
// Units: metres, local y = 0 at the pad grade (the group sits at the terrain base).
import { BoxGeometry, Mesh, MeshBasicMaterial } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import data from './data/alt-dorms-north.json';
import { std, inPoly, Buf } from './lib/common.js';
import { nightPaneGlass, clearArchGlassMaterial } from './lib/glass.js';
import { fordInterior, FLOOR_Y } from './lib/ford-interior.js';
import { kit, pbr, farTex, upN, norm, offLine } from './lib/g5-farwest-kit.js';
import { siteMats, POFF, brickTex, textTex, signQuad, mixTileMat, campusLamp, trashCan, dumpster } from './lib/alt-dorms-north-kit.js';
import { rectRing } from './lib/alt-dorms-north-hall.js';

export const ID = 'ford-dining';
const VIEW = { x: -468, z: -456.5, yaw: 0 };
const PAD = rectRing(-512, -600, -439, -472);
const SB = [1 / 2.4, 1 / 1.62]; // brickTex tile 2.4 x 1.62 m
const FB = [1 / 3, 1 / 3]; // far brick tile

// ---------- plan (m: GIS 40 / aerial) ----------
const HX0 = -472.2, HX1 = -458.6, HXC = -465.4, HZN = -555.68, HZS = -501; // gabled hall (ridge along z)
const EAVE = 10, RIDGE = 16, K_H = (RIDGE - EAVE) / 6.8;
const NBLK = [[-488.6, -581.9], [-479.84, -581.89], [-474.97, -573.39], [-462.36, -580.66], [-462.35, -585.3], [-452.26, -585.3], [-452.3, -562.76], [-472.2, -562.76], [-472.2, -551], [-488.6, -551]];
const NB_ROOF = 8.5, NB_TOP = 9.0;
const TIP = [-471, -488.56], SE_E = [-456.26, -497.88], TIPY = 12.8; // prow and the SE glass face
const WR = 7.25, WT = 7.6; // glass wing roof / coping top
const DH_W = 8.8 + 0.15; // dining room ceiling (ford-interior.js DH + FLOOR_Y)
const ARC = [[-492.65, -550.68], [-492.1, -541.3], [-491.5, -535.2], [-490.5, -529.3], [-489.3, -523.4], [-487.7, -517.5], [-485.8, -511.7], [-483.6, -506.1], [-481.2, -500.6], [-478.4, -495.9], [-475.0, -491.9], TIP];

// polygon clipped to an axis-aligned rect (Sutherland-Hodgman, four half-planes)
function clipRect(poly, x0, z0, x1, z1) {
  let P = poly;
  for (const [k, lim, sg] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) {
    const out = [], ins = (p) => (p[k] - lim) * sg >= 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], ia = ins(a), ib = ins(b);
      if (ia) out.push(a);
      if (ia !== ib) { const t = (lim - a[k]) / (b[k] - a[k]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    P = out; if (P.length < 3) return P;
  }
  return P;
}

// Catmull-Rom densify, then resample at ~1.2 m with exact breakpoints
function arcSamples(ctrl, breaks, step = 1.2) {
  const dense = [];
  for (let i = 0; i + 1 < ctrl.length; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let k = 0; k < 20; k++) {
      const t = k / 20, t2 = t * t, t3 = t2 * t;
      dense.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  dense.push(ctrl[ctrl.length - 1]);
  const dl = [0]; for (let i = 1; i < dense.length; i++) dl.push(dl[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const Ltot = dl[dl.length - 1];
  const at = (L) => { let i = 1; while (i < dl.length - 1 && dl[i] < L) i++; const t = (L - dl[i - 1]) / (dl[i] - dl[i - 1] || 1); return [dense[i - 1][0] + (dense[i][0] - dense[i - 1][0]) * t, dense[i - 1][1] + (dense[i][1] - dense[i - 1][1]) * t]; };
  const bs = [0, ...breaks(Ltot), Ltot], Ls = [];
  for (let k = 0; k + 1 < bs.length; k++) { const n = Math.max(1, Math.round((bs[k + 1] - bs[k]) / step)); for (let i = 0; i < n; i++) Ls.push(bs[k] + ((bs[k + 1] - bs[k]) * i) / n); }
  Ls.push(Ltot);
  return { pts: Ls.map(at), Lc: Ls, Ltot };
}

export async function build(G = {}) {
  const T = G?.terrain && typeof G.terrain.heightAt === 'function' && !G.terrain.flat ? G.terrain : null;
  const baseY = T ? T.liftBase('alt-dn-ford', PAD) : 0;
  if (T) T.flattenPoly(PAD, baseY, 4);
  const yAt = (x, z) => (T ? T.heightAt(x, z) - baseY : 0);
  const site = siteMats(); delete site.shrub;
  const silver = (lines, w = 1024, h = 256) => std({ map: textTex(w, h, lines), transparent: true, alphaTest: 0.35, metalness: 0.25, roughness: 0.45, color: 0xffffff, ...POFF });
  const K = kit(ID, {
    ...site,
    brick: std({ map: brickTex({ seed: 40, base: [98, 40, 34], jit: 28, dark: 0.38, light: 0.05, mortar: "#9a9389" }), roughness: 0.85 }),
    stone: pbr('concrete034', { color: 0xece4d2, rough: 0.8, ns: 0.45 }),
    roof: mixTileMat({ pal: 'ford' }),
    champ: std({ color: 0x463e33, roughness: 0.42, metalness: 0.5 }), // dark bronze anodised mullions (photos)
    ohd: std({ color: 0xc9c4b8, roughness: 0.6, metalness: 0.3 }),
    ridge: std({ color: 0x5a3a30, roughness: 0.8 }),
    navy: std({ color: 0x1b2846, roughness: 0.5, metalness: 0.2 }),
    palm: std({ color: 0x4f7a2e, roughness: 0.85, side: 2 }),
    juniper: std({ color: 0x5e7f36, roughness: 0.95 }),
    juniper2: std({ color: 0x4a6a2c, roughness: 0.95 }),
    letters: silver([{ t: 'FRED AND MARY FORD', size: 96, y: 74, color: '#ffffff', font: 'Georgia, "Times New Roman", serif' }, { t: 'DINING COURT', size: 96, y: 184, color: '#ffffff', font: 'Georgia, "Times New Roman", serif' }]),
    sign: std({ map: textTex(256, 320, [{ t: 'EMERGENCY', size: 44, y: 70, color: '#c0201c' }, { t: 'VEHICLES', size: 44, y: 130, color: '#c0201c' }, { t: 'ONLY', size: 52, y: 200, color: '#c0201c' }], '#f4f4f0'), roughness: 0.6 }),
    farBrick: std({ map: farTex({ wall: '#7a3a2c', ww: 0, bay: 3, storey: 3 }), roughness: 0.9 }),
    farSlot: std({ map: farTex({ wall: '#7a3a2c', win: '#2a333b', frame: '#7a3a2c', bay: 4, storey: 10, ww: 0.9, wh: 6.8, sill: 2.0 }), roughness: 0.9 }),
    farGlass: std({ color: 0x3a434b, roughness: 0.3, metalness: 0.3 }),
    farStone: std({ color: 0xd8cfbb, roughness: 0.9 }),
  }, { FAR: 250 });
  const { B, F, R } = K;
  const boxes = [];
  // hero glass: the panes the interior is seen through, routed into their own buffer (K's panes always write B.glass)
  const heroMat = nightPaneGlass(std({ vertexColors: true, roughness: 0.12, metalness: 0.65, envMapIntensity: 1.0 }), ID);
  const heroClear = clearArchGlassMaterial({ name: 'ford_hero_clear_glass', minAlpha: 0.06, maxAlpha: 0.7 });
  const heroBuf = new Buf(heroMat, true); { const t = heroBuf.tri.bind(heroBuf); heroBuf.tri = (a, b, c, ua, ub, uc, col) => t(a, b, c, ua, ub, uc, col ?? [1, 1, 1]); }
  const hero = (fn) => { const keep = B.glass; B.glass = heroBuf; try { fn(); } finally { B.glass = keep; } };

  // ---------- helpers ----------
  const brick = (f, s0, y0, s1, y1, holes = []) => { if (y1 > y0 && s1 > s0) K.wall(B.brick, f, s0, y0, s1, y1, holes, SB[0], SB[1]); };
  const stone = (f, s0, y0, s1, y1, holes = []) => { if (y1 > y0 && s1 > s0) K.wall(B.stone, f, s0, y0, s1, y1, holes, 0.5, 0.5); };
  const far = (f, s0, y0, s1, y1, buf = F.farBrick) => K.quad(buf, f, s0, y0, s1, y1, 0, FB[0], FB[1]);
  // coping block with its roof-side face (blk omits the back face when o0 <= 0)
  const cope = (f, s0, s1, y0, y1, o0 = -0.32, o1 = 0.06) => { K.blk(B.stone, f, s0, y0, s1, y1, o0, o1); K.quad(B.stone, f, s1, y0, s0, y1, o0); };
  // sloped quad / block on a face: s0 < s1, bottoms a0/b0, tops a1/b1
  const fsq = (buf, f, s0, a0, a1, s1, b0, b1, o = 0, su = 1, sv = 1, u0 = s0, u1 = s1) => {
    if (a1 - a0 < 1e-3 && b1 - b0 < 1e-3) return;
    buf.q(f.P(s0, a0, o), f.P(s1, b0, o), f.P(s1, b1, o), f.P(s0, a1, o), 1, 1, [[u0 * su, a0 * sv], [u1 * su, b0 * sv], [u1 * su, b1 * sv], [u0 * su, a1 * sv]]);
  };
  const fsblk = (buf, f, s0, a0, a1, s1, b0, b1, o0, o1) => {
    const P = f.P; fsq(buf, f, s0, a0, a1, s1, b0, b1, o1, 0.5, 0.5);
    buf.q(P(s0, a1, o1), P(s1, b1, o1), P(s1, b1, o0), P(s0, a1, o0), 1, 1); buf.q(P(s0, a0, o0), P(s1, b0, o0), P(s1, b0, o1), P(s0, a0, o1), 1, 1);
  };
  // the same between two world points a, b on a face of outward normal n (sorts the ends)
  const segQ = (buf, a, b, n, ya0, ya1, yb0, yb1, o, su, sv, ua, ub) => {
    const f = K.face(a, b, n), sa = f.at(a[0], a[1]), sb = f.at(b[0], b[1]);
    if (sa < sb) fsq(buf, f, sa, ya0, ya1, sb, yb0, yb1, o, su, sv, ua, ub); else fsq(buf, f, sb, yb0, yb1, sa, ya0, ya1, o, su, sv, ub, ua);
  };
  const segBlk = (buf, a, b, n, ya0, ya1, yb0, yb1, o0, o1) => {
    const f = K.face(a, b, n), sa = f.at(a[0], a[1]), sb = f.at(b[0], b[1]);
    if (sa < sb) fsblk(buf, f, sa, ya0, ya1, sb, yb0, yb1, o0, o1); else fsblk(buf, f, sb, yb0, yb1, sa, ya0, ya1, o0, o1);
  };
  // horizontal-ish quad facing up (or down), any vertex order
  const hq = (buf, p, down = false, uv) => { const up = upN(p[0], p[1], p[2]) >= 0; const q = up !== down ? p : [p[1], p[0], p[3], p[2]]; buf.q(...q, 1, 1, uv && (up !== down ? uv : [uv[1], uv[0], uv[3], uv[2]])); };
  const ht = (buf, p, uv) => { const q = upN(p[0], p[1], p[2]) >= 0 ? p : [p[1], p[0], p[2]]; const u = uv && (q === p ? uv : [uv[1], uv[0], uv[2]]); buf.tri(...q, ...(u || [[0, 0], [1, 0], [0.5, 1]])); };
  // punched slot / tall window with a stone sill
  const winO = { cols: 1, dep: 0.22, reveal: B.stone, frame: B.champ, fw: 0.06, tint: [0.15, 0.18, 0.2], blinds: 0.2 };

  // ================= north block (kitchen, flat) =================
  {
    const fN = K.face(NBLK[0], NBLK[1], [0, -1]), fD = K.face(NBLK[1], NBLK[2], [0.867, -0.497]), fV = K.face(NBLK[2], NBLK[3], [-0.5, -0.866]);
    const fS = K.face(NBLK[3], NBLK[4], [-1, 0]), fK = K.face(NBLK[4], NBLK[5], [0, -1]), fU = K.face(NBLK[8], NBLK[9], [0, 1]), fW = K.face(NBLK[9], NBLK[0], [-1, 0]);
    const nbFace = (f, { wins = [], doors = [], ohd = [], glaz = null } = {}) => {
      const holes = [...wins.map((w) => [w[0], w[1], w[2], w[3]]), ...doors.map((d) => [d[0], 0, d[1], d[2]]), ...ohd.map((d) => [d[0], 0, d[1], d[2]]), ...(glaz ? [[glaz[0], 0, glaz[1], glaz[2]]] : [])];
      stone(f, 0, 0, f.L, 0.9, holes); brick(f, 0, 0.9, f.L, NB_TOP - 0.4, holes);
      stone(f, 0, NB_TOP - 0.4, f.L, NB_TOP); K.blk(B.stone, f, -0.05, NB_TOP - 0.12, f.L + 0.05, NB_TOP, 0, 0.08);
      K.blk(B.stone, f, -0.03, 0.84, f.L + 0.03, 0.9, 0, 0.04); // water table
      K.blk(B.stone, f, -0.03, 4.4, f.L + 0.03, 4.62, 0, 0.05); // belt course at the wing drip line
      for (const [s0, y0, s1, y1] of wins) K.win(f, s0, y0, s1, y1, { ...winO, rows: [y0 + (y1 - y0) * 0.62], sill: { buf: B.stone, h: 0.12, o: 0.08, ext: 0.06 }, lintel: { buf: B.stone, h: 0.25, o: 0.05, ext: 0.08 } });
      for (const [s0, s1, y1] of doors) { K.win(f, s0, 0.02, s1, y1, { cols: 2, dep: 0.15, reveal: B.stone, frame: B.champ, tint: [0.42, 0.42, 0.4], blinds: 0, fw: 0.05 }); K.blk(B.stone, f, s0 - 0.2, y1, s1 + 0.2, y1 + 0.3, 0, 0.06); }
      for (const [s0, s1, y1] of ohd) { K.win(f, s0, 0.02, s1, y1, { cols: 1, rows: [0.6, 1.2, 1.8, 2.4, 3.0], dep: 0.12, frame: B.ohd, reveal: B.stone, tint: [0.62, 0.6, 0.56], blinds: 0 }); for (const d of [-0.35, 0.35]) K.blk(B.dark, f, (d < 0 ? s0 : s1) + d - 0.12, 0.6, (d < 0 ? s0 : s1) + d + 0.12, 1.2, 0, 0.16); }
      if (glaz) { // glazed entrance: champagne curtain, two door pairs, stone drip
        const [g0, g1, gy] = glaz, c = (g0 + g1) / 2;
        K.curtain(f, g0, 0.02, g1, gy, { dep: 0.3, bay: 1.5, rows: [2.5], mbuf: B.champ, mw: 0.08, md: 0.12, reveal: B.stone, blinds: 0, tint: [0.18, 0.22, 0.24] });
        for (const d of [-1.6, -0.8, 0.8, 1.6]) K.blk(B.steel, f, c + d - 0.02, 0.95, c + d + 0.02, 1.1, -0.3, -0.16);
        K.blk(B.stone, f, g0 - 0.2, gy, g1 + 0.2, gy + 0.25, 0, 0.35);
      }
      far(f, 0, 0, f.L, NB_TOP);
    };
    nbFace(fN, { wins: [[1.4, 1.6, 2.8, 6.6], [5.9, 1.6, 7.3, 6.6]], doors: [[3.6, 4.8, 2.4]] });
    nbFace(fD, { wins: [[2.0, 1.6, 3.4, 6.6], [6.2, 1.6, 7.6, 6.6]] });
    nbFace(fV, { glaz: [1.6, fV.L - 1.6, 3.9] });
    nbFace(fS, { doors: [[1.6, 2.7, 2.4]] });
    nbFace(fK, { ohd: [[1.4, 4.6, 3.6], [5.6, 8.8, 3.6]] });
    { // west: tall windows in pairs (aerial: light wells), the rest plain
      const wins = []; for (const c of [4.5, 9.5, 17, 22, 27]) wins.push([c - 0.8, 1.6, c + 0.8, 7.2]);
      nbFace(fW, { wins });
    }
    // south strip above the glass wing roof
    brick(fU, 0, 7.0, fU.L, NB_TOP - 0.4); stone(fU, 0, NB_TOP - 0.4, fU.L, NB_TOP); K.blk(B.stone, fU, -0.05, NB_TOP - 0.12, fU.L + 0.05, NB_TOP, 0, 0.08); far(fU, 0, WT, fU.L, NB_TOP);
    K.flatRoof(NBLK, NB_ROOF, { ph: NB_TOP - NB_ROOF, t: 0.3 });
    for (const [x, z, w, d, h] of [[-485, -578, 3.2, 2.2, 1.5], [-480, -560, 4.2, 2.6, 1.7], [-470, -569, 2.4, 2.4, 1.3], [-462, -574, 3.0, 2.4, 1.5], [-458, -582, 2.2, 2.2, 1.2], [-478, -569, 2.0, 2.0, 1.0]]) {
      K.box(B.steel, x, NB_ROOF, z, x + w, NB_ROOF + h, z + d); K.box(F.farStone, x, NB_ROOF, z, x + w, NB_ROOF + h, z + d);
    }
    for (const [x, z] of [[-466, -566], [-456, -576], [-484, -566]]) K.cyl(B.steel, x, z, 0.4, NB_ROOF, NB_ROOF + 2.2, 8);
    { const a = fK.P(0.6, 0, 0), b = fK.P(fK.L - 0.6, 0, 4.0); K.fillPoly(B.conc, rectRing(Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])), 0.062, 0.3); }
  }

  // ================= the gabled dining hall =================
  const hallBand = (f, s0, s1, y0) => { brick(f, s0, y0, s1, EAVE - 0.3); stone(f, s0, EAVE - 0.3, s1, EAVE); K.blk(B.stone, f, s0, EAVE - 0.3, s1, EAVE - 0.18, 0, 0.06); far(f, s0, y0, s1, EAVE); };
  K.bar([[HXC, HZN], [HXC, HZS]], HX1 - HX0, EAVE, RIDGE, {
    ends: ['none', 'none'], roof: 'roof', ov: 0.35,
    // (the east side stands inside the dining room below the east strip's roof: only its top shows)
    wallFn: (f, y0, y1, info) => { if (info.side === undefined) return; const x = f.a[0], s = [f.at(x, -548.6), f.at(x, HZS)].sort((p, q) => p - q); hallBand(f, s[0], s[1], f.n[0] > 0 ? 9.3 : 7.0); },
  });
  // south parapet gable (woody86 / Scholer): brick, 2x2 centre window, two side windows, stone T vent, rake coping, kneelers
  {
    const f = K.face([HX0, HZS], [HX1, HZS], [0, 1]), L = f.L, c = L / 2;
    const cw = [c - 1.5, 7.9, c + 1.5, 9.9], sw = [[1.72, 8.0, 3.72, 9.3], [L - 3.72, 8.0, L - 1.72, 9.3]];
    const holes = [cw, ...sw];
    brick(f, 0, 7.2, L, EAVE, holes); far(f, 0, WT, L, EAVE);
    const l = f.P(0, EAVE), r = f.P(L, EAVE), t = f.P(c, RIDGE);
    B.brick.tri(l, r, t, [0, EAVE * SB[1]], [L * SB[0], EAVE * SB[1]], [c * SB[0], RIDGE * SB[1]]); F.farBrick.tri(l, r, t, [0, 0], [L * FB[0], 0], [c * FB[0], 6 * FB[1]]);
    hero(() => K.win(f, ...cw, { cols: 2, rows: [8.9], dep: 0.22, reveal: B.stone, frame: B.white, fw: 0.07, tint: [0.18, 0.21, 0.24], blinds: 0.3, sill: { buf: B.stone, h: 0.14, o: 0.08, ext: 0.1 } }));
    for (const [s0, s1, y0, y1] of [[cw[0] - 0.22, cw[0], cw[1], cw[3]], [cw[2], cw[2] + 0.22, cw[1], cw[3]], [cw[0] - 0.22, cw[2] + 0.22, cw[3], cw[3] + 0.22]]) K.blk(B.stone, f, s0, y0, s1, y1, 0, 0.06);
    for (const w of sw) hero(() => K.win(f, ...w, { cols: 2, rows: [], dep: 0.2, reveal: B.stone, frame: B.white, fw: 0.07, tint: [0.18, 0.21, 0.24], blinds: 0.3, sill: { buf: B.stone, h: 0.12, o: 0.08, ext: 0.06 } }));
    // stone T vent: head bar, jambs, sill, dark louvre
    K.blk(B.stone, f, c - 0.75, 13.6, c + 0.75, 13.9, 0, 0.08);
    K.blk(B.stone, f, c - 0.35, 11.0, c - 0.2, 13.6, 0, 0.06); K.blk(B.stone, f, c + 0.2, 11.0, c + 0.35, 13.6, 0, 0.06); K.blk(B.stone, f, c - 0.35, 10.85, c + 0.35, 11.0, 0, 0.07);
    K.quad(B.dark, f, c - 0.2, 11.0, c + 0.2, 13.6, 0.01); for (let y = 11.15; y < 13.5; y += 0.16) K.blk(B.dark, f, c - 0.2, y, c + 0.2, y + 0.04, 0, 0.04);
    // rake coping on the roof line, kneelers at the shoulders
    const slope = (sa, ya, sb, yb) => { const P = f.P, tt = 0.35, o0 = -0.6, o1 = 0.1;
      B.stone.q(P(sa, ya, o1), P(sb, yb, o1), P(sb, yb + tt, o1), P(sa, ya + tt, o1), 1, 1); B.stone.q(P(sa, ya + tt, o1), P(sb, yb + tt, o1), P(sb, yb + tt, o0), P(sa, ya + tt, o0), 1, 1);
      B.stone.q(P(sa, ya, o0), P(sb, yb, o0), P(sb, yb, o1), P(sa, ya, o1), 1, 1); B.stone.q(P(sb, yb, o0), P(sa, ya, o0), P(sa, ya + tt, o0), P(sb, yb + tt, o0), 1, 1);
      F.farStone.q(P(sa, ya + tt, o1), P(sb, yb + tt, o1), P(sb, yb + tt, o0), P(sa, ya + tt, o0), 1, 1); };
    slope(-0.12, EAVE - 0.1, c, RIDGE); slope(c, RIDGE, L + 0.12, EAVE - 0.1);
    for (const [a, b] of [[-0.2, 0.7], [L - 0.7, L + 0.2]]) K.blk(B.stone, f, a, EAVE - 0.55, b, EAVE + 0.35, -0.6, 0.14);
    K.blk(B.stone, f, c - 0.3, RIDGE + 0.2, c + 0.3, RIDGE + 0.45, -0.6, 0.12);
    K.cyl(B.dark, HX1 - 0.3, HZS + 0.2, 0.07, WT, EAVE - 0.25, 6); // downspout to the wing roof
  }
  // gablet vents (aerial: four a side), ridge cap
  for (const zc of [-545.2, -537.3, -529.4, -521.4]) for (const sd of [-1, 1]) {
    const fx = HXC + sd * 2.2, bx = HXC + sd * 0.95, yE = RIDGE - 2.2 * K_H, yA = 15.16;
    for (const dz of [-0.8, 0.8]) { const p = [[fx + sd * 0.15, yE - 0.13, zc + dz * 1.12], [fx + sd * 0.15, yA + 0.05, zc], [bx, yA + 0.05, zc]]; ht(B.roof, p, [[0, 0], [0.4, 0.5], [0.8, 0.5]]); ht(F.roof, p); }
    const f = K.face([fx, zc - 0.8], [fx, zc + 0.8], [sd, 0]);
    B.stone.tri(f.P(0, yE), f.P(1.6, yE), f.P(0.8, yA), [0, 0], [0.8, 0], [0.4, 0.5]);
    B.dark.tri(f.P(0.25, yE + 0.05, 0.02), f.P(1.35, yE + 0.05, 0.02), f.P(0.8, yA - 0.22, 0.02), [0, 0], [1, 0], [0.5, 1]);
  }
  K.box(B.ridge, HXC - 0.16, RIDGE - 0.04, HZN, HXC + 0.16, RIDGE + 0.12, HZS);

  // north crossing: hipped both ways (aerial), its north wall above the kitchen block
  K.bar([[HX0, HZN], [-451.5, HZN]], 14.16, EAVE, RIDGE, {
    ends: ['hip', 'hip'], roof: 'roof', ov: 0.35,
    wallFn: (f, y0, y1, info) => { if (info.side === -1) hallBand(f, 0, f.L, NB_TOP); else if (info.end === 0) hallBand(f, 0, f.L, 7.0); },
  });
  K.box(B.ridge, HX0 + 7.08, RIDGE - 0.04, HZN - 0.16, -451.5 - 7.08, RIDGE + 0.12, HZN + 0.16);
  // east flat strip between the crossings
  K.flatRoof(rectRing(HX1, -548.6, -451.55, -508), 9.4, { ph: 0.6, t: 0.3 });
  // south crossing: a hip roof over the letter wall, its valley meeting the hall's east slope
  {
    const yo = 9.65, yr = 13.5, xv = HX1 - (yr - EAVE) / K_H, xe = -451.25, xr = -451.6 - 3.5, zS = -500.65, zN = -508.35, zc = -504.5, xa = HX1 + (EAVE - yo) / K_H;
    const sl = Math.hypot(3.85, yr - yo) * 0.5, U = (x) => (x - xv) * 0.5;
    for (const bf of [B.roof, F.roof]) {
      hq(bf, [[xa, yo, zS], [xe, yo, zS], [xr, yr, zc], [xv, yr, zc]], false, [[U(xa), 0], [U(xe), 0], [U(xr), sl], [U(xv), sl]]);
      hq(bf, [[xa, yo, zN], [xe, yo, zN], [xr, yr, zc], [xv, yr, zc]], false, [[U(xa), 0], [U(xe), 0], [U(xr), sl], [U(xv), sl]]);
      ht(bf, [[xe, yo, zS], [xe, yo, zN], [xr, yr, zc]], [[0, 0], [3.85, 0], [1.9, sl]]);
    }
    hq(B.dark, [[HX1, EAVE, HZS], [-451.6, EAVE, HZS], [xe, yo, zS], [xa, yo, zS]], true); // soffit
    K.box(B.ridge, xv, yr - 0.04, zc - 0.14, xr, yr + 0.1, zc + 0.14);
    // its south wall west of the letters: above the wing roof
    const f = K.face([HX1, HZS], [-456.25, HZS], [0, 1]); hallBand(f, 0, f.L, WR);
  }

  // ================= east façade (GIS pilaster bays), the letter wall =================
  const GIS = data.gis['40'], eastSlots = [];
  for (const f of K.ringFaces(GIS)) {
    if (!(f.a[0] > -453 && f.b[0] > -453)) continue;
    const mz = (f.a[1] + f.b[1]) / 2, top = mz < -562.7 ? NB_TOP : EAVE, L = f.L;
    const slots = [];
    if (L > 3 && Math.abs(f.n[0]) > 0.9) {
      const recessed = L > 6 && L < 6.6 && f.a[0] < -452.3, wTop = top === NB_TOP ? 7.4 : 8.8;
      const nS = Math.max(1, Math.round(L / 4.2)), cs = recessed ? [L * 0.3, L * 0.7] : Array.from({ length: nS }, (_, i) => (L * (i + 0.5)) / nS);
      for (const c of cs) slots.push([c - 0.45, 2.0, c + 0.45, wTop]);
    }
    stone(f, 0, 0, L, 1.5, slots); brick(f, 0, 1.5, L, top - 0.4, slots); stone(f, 0, top - 0.4, L, top);
    K.blk(B.stone, f, -0.04, top - 0.18, L + 0.04, top, 0, 0.08); K.blk(B.stone, f, -0.03, 1.44, L + 0.03, 1.5, 0, 0.05);
    const inHall = mz > -548.6 && mz < HZS; // slots into the dining room: hero glass, recorded for its linings
    for (const [s0, y0, s1, y1] of slots) {
      const w = () => K.win(f, s0, y0, s1, y1, { ...winO, rows: [y0 + (y1 - y0) * 0.5], sill: { buf: B.stone, h: 0.12, o: 0.08, ext: 0.06 } });
      if (!inHall) { w(); continue; }
      hero(w); const p = f.P(s0, 0), q = f.P(s1, 0); eastSlots.push({ x: p[0], z0: p[2], z1: q[2] });
    }
    far(f, 0, 0, L, top, slots.length && !( L > 6 && L < 6.6) ? F.farSlot : F.farBrick);
  }
  { // letter wall (Student Life photo): limestone base, brick, stone cornice; silver serif letters
    const f = K.face([-456.25, -501.01], [-451.61, -501.01], [0, 1]);
    stone(f, 0, 0, f.L, 1.5); brick(f, 0, 1.5, f.L, EAVE - 0.4); stone(f, 0, EAVE - 0.4, f.L, EAVE);
    K.blk(B.stone, f, -0.04, EAVE - 0.18, f.L + 0.04, EAVE, 0, 0.08); K.blk(B.stone, f, -0.03, 1.44, f.L + 0.03, 1.5, 0, 0.05);
    signQuad(B.letters, f, 0.62, 5.15, 4.02, 6.0, 0.03); far(f, 0, 0, f.L, EAVE);
  }

  // ================= glass wing: SE curtain wall, prow, east return, monitor =================
  const T1 = 5.0, topSE = (t) => (t < T1 ? TIPY - ((TIPY - WT) * t) / T1 : WT);
  const bandLo = (t) => (t < T1 ? TIPY - 2.05 + ((WR - (TIPY - 2.05)) * t) / T1 : WR), bandHi = (t) => (t < T1 ? TIPY - 1.6 + ((WT - (TIPY - 1.6)) * t) / T1 : WT);
  const curtO = { dep: 0.35, rows: [2.9], mbuf: B.champ, mw: 0.08, md: 0.12, reveal: B.champ, blinds: 0, tint: [0.13, 0.16, 0.18] };
  const SE = K.face(TIP, SE_E, [0.534, 0.845]), PW = 2.2, xs = [];
  {
    const f = SE, L = f.L;
    // prow pier: limestone block, brick above
    K.blk(B.stone, f, -0.1, 0, PW, 2.4, -0.2, 0.1); brick(f, 0, 2.4, PW, 4.4);
    // curtain wall with two door pairs near the east end (the door bays: transom glass only, the leaves are the interior's)
    { const d0 = L - 4.6, n = Math.max(1, Math.round((d0 - PW) / 1.5)); for (let i = 0; i <= n; i++) xs.push(PW + ((d0 - PW) * i) / n); for (const d of [-3.7, -2.8, -1.9, -1.0, 0]) xs.push(L + d); }
    hero(() => {
      K.curtain(f, PW, 0.15, L - 4.6, 4.4, { ...curtO, xs: xs.filter((s) => s <= L - 4.6 + 1e-6) });
      K.curtain(f, L - 4.6, 2.44, L - 1.0, 4.4, { ...curtO, reveal: false, xs: [L - 4.6, L - 3.7, L - 2.8, L - 1.9, L - 1.0] });
      K.curtain(f, L - 1.0, 0.15, L, 4.4, { ...curtO, xs: [L - 1.0, L] });
    });
    for (const s of [L - 4.6, L - 2.8, L - 1.0]) K.blk(B.champ, f, s - 0.04, 0.15, s + 0.04, 2.44, -0.35, -0.23);
    K.blk(B.champ, f, PW, 0, L, 0.15, -0.35, -0.2);
    for (const s of [L - 4.15, L - 3.25, L - 2.35, L - 1.45]) K.blk(B.steel, f, s - 0.02, 0.9, s + 0.02, 1.15, -0.35, -0.24);
    K.blk(B.champ, f, L - 4.6, 2.36, L - 1.0, 2.44, -0.35, -0.25);
    // stone drip, brick band, coping; the rising part toward the prow
    K.blk(B.stone, f, PW, 4.4, L + 0.4, 4.65, 0, 0.4);
    brick(f, T1, 4.65, L, WR); cope(f, T1, L + 0.06, WR, WT);
    for (const [t0, t1, y0] of [[0, PW, 4.4], [PW, T1, 4.65]]) {
      fsq(B.brick, f, t0, y0, bandLo(t0), t1, y0, bandLo(t1), 0, SB[0], SB[1]);
      fsblk(B.stone, f, t0, bandLo(t0), bandHi(t0), t1, bandLo(t1), bandHi(t1), -0.01, 0.06);
      fsq(B.brick, f, t0, bandHi(t0), topSE(t0), t1, bandHi(t1), topSE(t1), 0, SB[0], SB[1]);
      // back of the fin (toward the wing roof) and its cap
      fsq(B.brick, f, t1, WR, topSE(t1), t0, WR, topSE(t0), -0.45, SB[0], SB[1]);
      const P = f.P; B.stone.q(P(t0, topSE(t0), 0.03), P(t1, topSE(t1), 0.03), P(t1, topSE(t1), -0.45), P(t0, topSE(t0), -0.45), 1, 1);
    }
    fsq(F.farBrick, f, 0, 0, topSE(0), T1, 0, topSE(T1), 0, FB[0], FB[1]); far(f, 0, 4.4, L, WT); far(f, PW, 0, L, 4.4, F.farGlass);
    // navy planters with palms beside the doors (Student Life photo)
    for (const s of [L - 5.1, L - 0.5]) { const p = f.P(s, 0, 0.75); K.cyl(B.navy, p[0], p[2], 0.3, 0, 0.62, 10, 0.36); for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283 + R(), dx = Math.cos(a) * 0.55, dz = Math.sin(a) * 0.55; B.palm.tri([p[0], 0.6, p[2]], [p[0] + dx - dz * 0.12, 1.25 + R() * 0.3, p[2] + dz + dx * 0.12], [p[0] + dx + dz * 0.12, 1.25 + R() * 0.3, p[2] + dz - dx * 0.12], [0, 0], [1, 0], [0.5, 1]); } }
  }
  { // east return (3.1 m): glazed the same way
    const f = K.face(SE_E, [-456.25, -501.01], [1, 0]);
    hero(() => K.curtain(f, 0, 0.15, f.L, 4.4, { ...curtO, bay: 1.55 })); K.blk(B.champ, f, 0, 0, f.L, 0.15, -0.35, -0.2);
    K.blk(B.stone, f, -0.4, 4.4, f.L, 4.65, 0, 0.4); brick(f, 0, 4.65, f.L, WR); cope(f, -0.06, f.L, WR, WT);
    far(f, 0, 4.4, f.L, WT); far(f, 0, 0, f.L, 4.4, F.farGlass);
  }
  { // monitor: clerestory over the servery
    const r = rectRing(-481.7, -541.8, HX0, -519);
    for (const f of [K.face(r[0], r[3], [-1, 0]), K.face(r[0], r[1], [0, -1]), K.face(r[3], r[2], [0, 1])]) {
      brick(f, 0, WR, f.L, 8.0); K.curtain(f, 0.3, 8.0, f.L - 0.3, 9.4, { dep: 0.12, bay: 1.5, mbuf: B.champ, mw: 0.07, md: 0.1, reveal: B.stone, blinds: 0.25, tint: [0.2, 0.24, 0.27] });
      brick(f, 0, 8.0, 0.3, 9.4); brick(f, f.L - 0.3, 8.0, f.L, 9.4); brick(f, 0, 9.4, f.L, 9.7); stone(f, 0, 9.7, f.L, EAVE); K.blk(B.stone, f, -0.04, 9.88, f.L + 0.04, EAVE, 0, 0.06);
      far(f, 0, WT, f.L, 8.0); far(f, 0, 8.0, f.L, 9.4, F.farGlass); far(f, 0, 9.4, f.L, EAVE);
    }
    K.flatRoof(r, 9.7, { ph: 0.3, t: 0.25 });
  }

  // ================= the sail =================
  const REC = (Lt) => [Lt - 11, Lt - 1.6];
  const S = arcSamples(ARC, REC), A = S.pts, Lc = S.Lc, Ltot = S.Ltot, NA = A.length;
  const [R0, R1] = REC(Ltot);
  const topU = (L) => WT + (TIPY - WT) * Math.pow(Math.max(0, (L / Ltot - 0.25) / 0.75), 1.6);
  const tan = A.map((p, i) => norm([A[Math.min(NA - 1, i + 1)][0] - A[Math.max(0, i - 1)][0], A[Math.min(NA - 1, i + 1)][1] - A[Math.max(0, i - 1)][1]]));
  const inw = tan.map((d) => [d[1], -d[0]]); // inward (east, into the wing)
  const offA = (i, d) => [A[i][0] + inw[i][0] * d, A[i][1] + inw[i][1] * d];
  const iR0 = Lc.findIndex((L) => Math.abs(L - R0) < 1e-6), iR1 = Lc.findIndex((L) => Math.abs(L - R1) < 1e-6);
  const recSeg = (i) => i >= iR0 && i < iR1;
  const WTH = 0.8, RD = 3.5;
  for (let i = 0; i + 1 < NA; i++) {
    const a = A[i], b = A[i + 1], d = norm([b[0] - a[0], b[1] - a[1]]), nO = [-d[1], d[0]], nI = [d[1], -d[0]];
    const ya = topU(Lc[i]), yb = topU(Lc[i + 1]), ua = Lc[i], ub = Lc[i + 1], rec = recSeg(i), y0 = rec ? 4.4 : 0.9;
    if (!rec) segQ(B.stone, a, b, nO, 0, 0.9, 0, 0.9, 0, 0.5, 0.5, ua, ub);
    else segBlk(B.stone, a, b, nO, 4.4, 4.62, 4.4, 4.62, 0, 0.05); // canopy edge
    segQ(B.brick, a, b, nO, y0, ya - 2.05, y0, yb - 2.05, 0, SB[0], SB[1], ua, ub);
    segBlk(B.stone, a, b, nO, ya - 2.05, ya - 1.6, yb - 2.05, yb - 1.6, -0.01, 0.06);
    segQ(B.brick, a, b, nO, ya - 1.6, ya, yb - 1.6, yb, 0, SB[0], SB[1], ua, ub);
    if (!rec) segBlk(B.stone, a, b, nO, 0.84, 0.9, 0.84, 0.9, 0, 0.04);
    const ai = offA(i, WTH), bi = offA(i + 1, WTH);
    segQ(B.brick, ai, bi, nI, WR, ya, WR, yb, 0, SB[0], SB[1], ua, ub);
    const cap = [[a[0], ya, a[1]], [b[0], yb, b[1]], [bi[0], yb, bi[1]], [ai[0], ya, ai[1]]];
    hq(B.stone, cap); hq(F.farStone, cap);
    segQ(F.farBrick, a, b, nO, 0, ya, 0, yb, 0, FB[0], FB[1], ua, ub); segQ(F.farBrick, ai, bi, nI, WR, ya, WR, yb, 0, FB[0], FB[1], ua, ub);
    if (rec) { // canopy soffit with downlights, storefront on the 3.5 m offset
      const ao = offA(i, RD), bo = offA(i + 1, RD);
      hq(B.stone, [[a[0], 4.4, a[1]], [b[0], 4.4, b[1]], [bo[0], 4.4, bo[1]], [ao[0], 4.4, ao[1]]], true);
      const fo = K.face(ao, bo, nO); K.curtain(fo, 0, 0, fo.L, 4.4, { dep: 0.06, reveal: false, xs: [0, fo.L], rows: [2.6], mbuf: B.champ, mw: 0.08, md: 0.12, blinds: 0, tint: [0.18, 0.22, 0.24] });
      const door = i === iR0 + Math.floor((iR1 - iR0) / 2) || i === iR0 + Math.floor((iR1 - iR0) / 2) - 1;
      if (door) for (const s of [fo.L * 0.45, fo.L * 0.55]) K.blk(B.steel, fo, s - 0.02, 0.9, s + 0.02, 1.15, -0.06, 0.04);
      const m = offA(i, RD / 2), mn = offA(i + 1, RD / 2), cx = (m[0] + mn[0]) / 2, cz = (m[1] + mn[1]) / 2;
      K.box(B.lampglass, cx - 0.13, 4.36, cz - 0.13, cx + 0.13, 4.4, cz + 0.13);
    }
  }
  for (const [i, sd] of [[iR0, 1], [iR1, -1]]) { // returns closing the recess
    const f = K.face(A[i], offA(i, RD), [tan[i][0] * sd, tan[i][1] * sd]);
    stone(f, 0, 0, f.L, 0.9); brick(f, 0, 0.9, f.L, 4.4);
  }
  { // wing north face west of the kitchen block, and the wing roof
    const f = K.face([-488.6, -551], A[0], [0, -1]);
    stone(f, 0, 0, f.L, 0.9); brick(f, 0, 0.9, f.L, WR); cope(f, -0.04, f.L + 0.04, WR, WT); far(f, 0, 0, f.L, WT);
  }
  const GW = [[-488.6, -551], ...A, SE_E, [-456.25, -501.01], [HX0, -501.01], [HX0, -551]];
  K.fillPoly(B.membrane, GW, WR, 0.5); K.fillPoly(F.membrane, GW, WT, 0.5);
  for (const [x, z, w, d, h] of [[-486, -546, 2.4, 2.0, 1.2], [-479, -514, 3, 2.2, 1.3], [-466, -496.5, 2.2, 2.0, 1.1]]) K.box(B.steel, x, WR, z, x + w, WR + h, z + d);

  // ================= site =================
  const P = (s, o) => { const p = SE.P(s, 0, o); return [p[0], p[2]]; };
  const PLAZA = [P(-0.9, 0.05), P(SE.L, 0.05), [-456.2, -500.95], [-449.5, -500.95], [-446.5, -497.5], [-446.5, -486], [-451, -481.5], [-466, -481.5], [-473.8, -485.6]];
  const WALKS = [
    [[-476, -474], [-485, -487], [-493, -506], [-497, -518], [-499, -527], [-501, -536], [-502, -553], [-501, -567], [-499, -580], [-494, -595]], // wide walk (OSM cycleway)
    [[-501, -536], [-494, -537], [-492, -528], [-490, -520], [-489, -513], [-486.2, -508], [-483, -499], [-478, -491], [-473.5, -485.5]], // walk hugging the sail
    [[-512, -474], [-476, -474], [-468, -474], [-459, -475], [-454, -476], [-449, -478], [-447, -479], [-441, -475]], // Stadium Ave walk
    [[-461, -494], [-449, -478]], // SE diagonal
    [[-440.5, -598], [-440.5, -471]], // Beering Drive walk
    [[-446.5, -491], [-440.5, -491]],
  ];
  const WW = [8, 2.4, 2.4, 2.4, 2, 2.4];
  // beds first (lowest), plaza, walks, bands
  const bedS = [[-481, -476.2], [-452, -476.6], [-449.5, -480], [-466, -481.6], [-474, -486.5], [-482.5, -480]];
  const bedSail = []; { const pts = A.filter((p, i) => Lc[i] > 12 && Lc[i] < Ltot - 9); const o1 = offLine(pts, 3.0), o2 = offLine(pts, 5.4); bedSail.push(...o1, ...o2.reverse()); }
  const bedN = rectRing(-491.6, -580.5, -489.4, -553.5);
  for (const b of [bedS, bedSail, bedN]) K.fillPoly(B.mulch, b, 0.04, 0.35);
  K.fillPoly(B.pav, PLAZA, 0.05, 0.45);
  WALKS.forEach((w, i) => K.ribbon(B.conc, w, WW[i], 0.06, 0.3));
  for (const [s0, o0, s1, o1] of [[-0.5, 3.2, SE.L + 6, 3.2], [SE.L - 2.8, 0.2, SE.L - 2.8, 15], [1.0, 0.2, 1.0, 6.5], [7.5, 0.2, 7.5, 9]]) K.ribbon(B.conc, [P(s0, o0), P(s1, o1)], 0.6, 0.066, 0.3);
  // dock drive and the service lot edge
  K.fillPoly(B.asph, rectRing(-466, -598.5, -446, -589.3), 0.045, 0.3);
  // junipers: low spreading mounds in the beds, kept off the walks
  const nearWalk = (x, z, m = 0.5) => WALKS.some((w, i) => K.distPath(x, z, w) < WW[i] / 2 + m) || inPoly(x, z, PLAZA);
  const juniper = (x, z) => { const r = 0.45 + R() * 0.3, h = 0.25 + R() * 0.15, m = R() < 0.5 ? B.juniper : B.juniper2, top = Array.from({ length: 9 }, (_, i) => [x + Math.cos((i / 9) * 6.283) * r * 0.38, z + Math.sin((i / 9) * 6.283) * r * 0.38]); K.cyl(m, x, z, r, 0.03, h * 0.55, 9, r * 0.86); K.cyl(m, x, z, r * 0.86, h * 0.55, h, 9, r * 0.38); K.fillPoly(m, top, h, 1); };
  for (const bed of [bedS, bedSail, bedN]) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of bed) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    for (let x = x0 + 0.6; x < x1; x += 1.5) for (let z = z0 + 0.6; z < z1; z += 1.5) { const px = x + (R() - 0.5) * 0.8, pz = z + (R() - 0.5) * 0.8; if (inPoly(px, pz, bed) && !nearWalk(px, pz, 0.4)) juniper(px, pz); } }
  // Purdue lamps, benches, cans, racks, the emergency sign
  for (const [x, z] of [[-479.5, -472.6], [-462, -472.6], [-451.5, -479.6], [-484.5, -492], [-494.5, -514], [-497.8, -533], [-498.6, -560], [-496.4, -583], [-442.3, -500], [-442.3, -530], [-442.3, -560], [-469.5, -484.4]]) campusLamp(B, x, yAt(x, z), z);
  for (const [s, o] of [[5.5, 6.2], [9.5, 6.2]]) { const p = P(s, o); K.bench(p[0], p[1], Math.atan2(SE.n[1], SE.n[0]) + Math.PI / 2, 1.8); }
  for (const [x, z] of [[-455.6, -496.6], [-472.6, -486.5], [-447.5, -481]]) trashCan(B, x, 0, z);
  for (let z = -487; z > -495; z -= 0.9) K.rack(-447.6, z, Math.PI / 2);
  { const x = -473.6, z = -476.4; K.box(B.steel, x - 0.03, 0, z - 0.03, x + 0.03, 2.3, z + 0.03); const f = K.face([x - 0.25, z + 0.04], [x + 0.25, z + 0.04], [0, 1]); signQuad(B.sign, f, 0, 1.55, 0.5, 2.2, 0); }
  { const x0 = -494, z0 = -592, x1 = -488, z1 = -586; K.fillPoly(B.conc, rectRing(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 3), 0.05, 0.3);
    for (const r of [[x0, z0, x1, z0 + 0.3], [x0, z0, x0 + 0.3, z1], [x1 - 0.3, z0, x1, z1]]) K.box(B.brick, r[0], 0, r[1], r[2], 2.0, r[3], 0.4);
    dumpster(B, -492.2, 0, -590.6, 0, B.bikeG); dumpster(B, -489.8, 0, -590.6, 0, B.bikeB); }

  // ---------- trees: campus trees inside the pad that are not under the building, young trees on the Stadium lawn ----------
  const solidsRings = [NBLK, rectRing(HX0, -562.76, -451.5, -501), GW];
  const inBld = (x, z) => solidsRings.some((r) => inPoly(x, z, r)) || K.distPath(x, z, A) < 3;
  const trees = data.trees.filter(([x, z]) => x > PAD[0][0] && x < PAD[1][0] && z > PAD[0][1] && z < PAD[2][1] && !inBld(x, z) && !inPoly(x, z, PLAZA) && !nearWalk(x, z, 0.8) && Math.hypot(x + 458.2, z + 478.9) > 1); // drop the plaza-corner conifer (reads as a dark blob beside the bench)
  for (const [x, z, sp, s] of [[-466, -477.6, 'locust', 0.45], [-444.5, -540, 'oak', 0.6]]) if (!inBld(x, z) && !nearWalk(x, z, 0.3)) trees.push([x, z, sp, s]);

  // ---------- interior (lazy meshes, eager colliders) ----------
  const int = fordInterior({ baseY, brick: K.M.brick, se: { P, L: SE.L, xs, PW }, east: { line: GIS.slice(7, 20), slots: eastSlots } });

  // ---------- assemble ----------
  B.heroGlass = heroBuf; // (set on the kit's buffer table: finish() meshes it with the rest)
  const res = K.finish({ solids: [], centre: [-468, -535], trees: [], stats: {} });
  const group = res.group; group.position.y = baseY;
  const heroMeshes = (group.getObjectByName(ID + '-near')?.children || []).filter((m) => m.isMesh && m.material === heroMat);
  for (const m of heroMeshes) { m.castShadow = false; m.renderOrder = 2; }
  if (trees.length) {
    const tg = buildWalkTrees({ trees: trees.map(([x, z, sp, scale]) => ({ x, z, y: yAt(x, z), ...(sp ? { sp } : {}), ...(scale ? { scale } : {}) })) });
    tg.name = 'props'; group.add(tg);
    const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
    pump.onBeforeRender = (r, sc, camera) => tg.update(camera); group.add(pump);
  }
  const Sd = (poly, top, surface = 'brick') => ({ poly, baseY: baseY - 1.5, topY: baseY + top, surface });
  const wingSolid = [[-488.6, -551], ...A.slice(0, iR0 + 1), ...A.slice(iR0, iR1 + 1).map((p, k) => offA(iR0 + k, RD)), ...A.slice(iR1), SE_E, [-456.25, -501.01], [HX0, -501.01], [HX0, -551]];
  // the hall and the glass wing are hollow now: the wing prism is cut around the servery and the lobby, the rooms' walls are the
  // interior's colliders, and their roofs / the building above the ceilings stay solid (collision + far proxy massing)
  const F0 = FLOOR_Y, Sy = (poly, y0, y1, o = {}) => ({ poly, baseY: baseY + y0, topY: baseY + y1, surface: 'brick', noNav: y0 > 0.3, ...o });
  const cut = (p, x0, z0, x1, z1) => clipRect(p, x0, z0, x1, z1);
  const wing = [cut(wingSolid, -1e4, -1e4, -481.7, 1e4), cut(wingSolid, -481.7, -1e4, -472.1, -541.8), cut(wingSolid, -481.7, -519, -472.1, -501.45), cut(wingSolid, -481.7, -501.45, -469.8, 1e4)];
  const sePoly = (s0, s1) => [P(s0, 0.05), P(s1, 0.05), P(s1, -0.36), P(s0, -0.36)];
  const solids = [Sd(NBLK, NB_TOP), Sd(rectRing(HX0, -562.76, -451.5, -548.6), RIDGE),
    ...wing.filter((p) => p.length > 2).map((p) => Sd(p, WT)),
    Sy(rectRing(-472.1, -548.6, HX1, HZS), DH_W, RIDGE), Sy(rectRing(HX1, -548.6, -451.55, -508), DH_W, EAVE), Sy(rectRing(HX1, -508, -451.6, HZS), DH_W, 13.5), // over the dining room
    Sy(rectRing(-472.1, -501.45, -451.6, -501.0), 7.0, DH_W, { noNav: true }), // the upper south wall (gable windows)
    Sy(rectRing(-481.7, -541.8, -472.1, -519), 4.0 + F0, EAVE), // over the servery (monitor)
    Sy(cut(wingSolid, -469.8, -501.45, 1e4, 1e4), 4.25 + F0, WT), // over the lobby
    Sy(sePoly(0, SE.L - 4.6), -1.5, 4.65), Sy(sePoly(SE.L - 1.0, SE.L + 0.05), -1.5, 4.65), Sy(sePoly(SE.L - 4.6, SE.L - 1.0), 2.36 + F0, 4.65, { noNav: true }), // SE curtain wall, door head
    Sy(rectRing(-456.62, -501.01, -456.2, -497.88), -1.5, 4.65), // east return glass
    ...int.solids];
  let clearOn = false;
  return {
    id: ID, group, solids, boxes: [...boxes, ...int.boxes], interiorBoxes: int.interiorBoxes, lights: int.lights, navOpen: int.navOpen, interior: int.interior,
    terrainAware: true, view: VIEW, clear: [PLAZA, bedS, bedSail],
    update() { // hero glass: clear while the interior is shown (the loader owns its visibility)
      const on = !!(int.group && int.group.visible && int.group.parent);
      if (on === clearOn) return;
      clearOn = on;
      for (const m of heroMeshes) m.material = on ? heroClear : heroMat;
    },
    stats: { ...res.stats, trees: trees.length, baseY: +baseY.toFixed(2), interiorLights: int.lights.length },
  };
}
