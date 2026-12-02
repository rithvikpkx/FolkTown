// Forney Hall of Chemical Engineering, Purdue (OSM way/117146497), generated in code. Team alt/academic-eng.
// build(G, zone) -> { id, group, solids, clear, update, stats, view }.
// Frame: st (s along U = NW, t along V = NE; see lib/alt-academic-eng-phys-kit.js), the same frame as phys.js.
// Two parts:
// - the 1939 Chemical and Metallurgical Engineering building (Walter Scholer): an L of 4 storeys, the SW wing on the Stadium Mall
//   (16 bays plus a 13.4 m centre section with the limestone round-arch entrance, the ChE seal medallion and limestone-framed
//   windows) and the SE wing (17 bays, limestone doorway with glass-block stair windows over it). Same system as PHYS: red-brown
//   brick, limestone water table (3.2-3.55), recessed window strips between piers (F1 4.1-6.9, basket spandrel, F2 8.4-11.2),
//   pier-cap band, small square medallions, sill band, short top windows with AC units, brick corbel, copper cornice and red clay
//   tile hips (eave 16.2) round flat membrane tops; brick penthouse on the SE wing.
// - the 2004 Forney addition (Schmidt Associates) filling the L: blocks A 23 m, B 19 m, C 18 m in a darker blend brick with
//   limestone bands, piers between window rows a/b, dark bronze windows; the blue glass stair tower; dark louvred penthouses; the
//   one-storey entrance block and the curved rough-ashlar limestone base along the NE walk; NW bump.
// References: reference/alt/frny/ (BoilerMap + Schmidt Associates photos, needs-clearance; Commons April 2021 CC BY-SA 4.0),
// massing from OSM + DSM; see docs/alt/academic-eng/frny.md.
import { Group } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, std, tex, rng } from './lib/common.js';
import { fq, fRevS, fRevY, fBox, tube, vCyl, lodPump, sumTris } from './lib/g7-extras-kit.js';
import {
  W, WR, stFace, stBox, stFill, holey, reveals, atlasQ, texQ, sweep, modillions, hipRoof, hipCaps,
  winAtlas, glassBlockTex, doorTex, namePanelTex, copperTex, spandrelTex, farTex, mulchTex, membraneTex,
  lantern, bench, bin, bikeRack, shrubs,
} from './lib/alt-academic-eng-phys-kit.js';
import { sealTex, ashlarTex, louvreTex, cwTex, modWinAtlas, coneTex, ringQ, voussoirs, arcFill, archSoffit, disc, lathe } from './lib/alt-academic-eng-frny-kit.js';

const ID = 'frny', FAR = 250;
const rr = (s0, s1, t0, t1) => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
// 1939 L (walls 0..15.2)
const OLD = [[155.4, 133.8], [223.65, 133.8], [223.65, 151.8], [205.5, 151.8], [205.5, 148.6], [172.9, 148.6], [172.9, 191.7], [155.4, 191.7]];
// 2004 addition
const INF = rr(172.9, 205.5, 148.6, 151.8), A = rr(172.9, 185.5, 151.8, 187.2), BB = rr(185.5, 197, 151.8, 187.2), CC = rr(197, 218.3, 151.8, 187.2);
const ENT = rr(173.1, 186, 187.2, 189.6), BUMP = rr(218.3, 225.2, 177.9, 184.9);
const T_A = 23, T_B = 19, T_C = 18, Y_INF = 13;
const catmull = (P, n) => {
  const out = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); }
  }
  out.push(P[P.length - 1]); return out;
};
const CRV = catmull([[186.3, 190.0], [191.2, 191.5], [199.2, 192.6], [206.1, 192.2], [213.1, 190.2]], 4);
const BASE = [[186, 187.2], [186, 189.6], ...CRV, [213.1, 187.2]]; // curved ashlar base, 4.5 m
const C = W(190, 162);
// old heights
const WT0 = 3.2, WT1 = 3.55, PC0 = 11.45, PC1 = 11.8, SB0 = 12.75, SB1 = 13.0, TOPW = 14.7, BR = 15.2, EAVE = 16.2;
const F1 = [4.1, 6.9], F2 = [8.4, 11.2], F3 = [13.0, TOPW];

export async function build(G, zone) {
  const R = rng(1939);
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const brickMap = tex('walk/walc/brick-hifi.jpg'), brickN = tex('walk/walc/brick-n.jpg', { srgb: false });
  const tileMap = tex('walk/walc/roof-tile.jpg'), tileN = tex('walk/walc/roof-tile-n.jpg', { srgb: false });
  const M = {
    brick: std({ map: brickMap, normalMap: brickN, color: 0xb8826e, roughness: 0.92 }),
    brick2: std({ map: brickMap, normalMap: brickN, color: 0x9e6c64, roughness: 0.92 }),
    lime: std({ map: tex('walk/walc/limestone-hifi.jpg'), color: 0xdcd3be, roughness: 0.85 }),
    copper: std({ map: copperTex('#557c6c'), roughness: 0.6, metalness: 0.3 }),
    tile: std({ map: tileMap, normalMap: tileN, normalScale: { x: 1.3, y: 1.3 }, color: 0xf2b49a, roughness: 0.8 }),
    cap: std({ map: tileMap, color: 0xd09a80, roughness: 0.8 }),
    memb: std({ map: membraneTex(), roughness: 0.95 }),
    win: std({ map: winAtlas('#1f1d1b'), roughness: 0.08, metalness: 0.25, envMapIntensity: 1.4 }),
    mwin: std({ map: modWinAtlas(), roughness: 0.08, metalness: 0.3, envMapIntensity: 1.4 }),
    cw: std({ map: cwTex(), color: 0x5c636c, roughness: 0.06, metalness: 0.55, envMapIntensity: 1.3 }),
    louv: std({ map: louvreTex(), roughness: 0.5, metalness: 0.4 }),
    ash: std({ map: ashlarTex(), roughness: 0.9 }),
    seal: std({ map: sealTex(), alphaTest: 0.5, roughness: 0.85, ...POFF }),
    gblock: std({ map: glassBlockTex(), roughness: 0.14, metalness: 0.35, envMapIntensity: 1.3 }),
    door: std({ map: doorTex('#2c2620'), roughness: 0.2, metalness: 0.4 }),
    span: std({ map: spandrelTex(1.75, 1.4), roughness: 0.9, ...POFF }),
    span2: std({ map: spandrelTex(1.9, 1.4, 9), color: 0xcfb8b0, roughness: 0.9, ...POFF }),
    name: std({ map: namePanelTex('CHEMICAL ENGINEERING', 2.6, 0.6, { med: false, size: 0.165 }), roughness: 0.85, ...POFF }),
    cone: std({ map: coneTex(), color: 0xf2e4c8, roughness: 0.85 }),
    metal: std({ color: 0xa3a6a8, roughness: 0.5, metalness: 0.5 }),
    mpan: std({ color: 0x6d7074, roughness: 0.55, metalness: 0.4 }),
    dark: std({ color: 0x1c1d1f, roughness: 0.5, metalness: 0.45 }),
    plaq: std({ color: 0x5a4a36, roughness: 0.45, metalness: 0.6 }),
    lampG: std({ color: 0xfff6e0, emissive: 0xfff0c8, emissiveIntensity: 0.5, roughness: 0.2 }),
    glassD: std({ color: 0x1e262d, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.4 }),
    conc: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xf2efe8, roughness: 0.95, ...POFF }),
    pav: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xd8b8a8, roughness: 0.95, ...POFF }),
    limeW: std({ map: tex('walk/walc/limestone-hifi.jpg'), color: 0xeedfc4, roughness: 0.88 }),
    limeG: std({ map: tex('walk/walc/limestone-hifi.jpg'), color: 0xc9bfae, roughness: 0.92 }),
    lawn: std({ map: tex('walk/grass-albedo.jpg'), color: 0xb8cc98, roughness: 1 }),
    mulch: std({ map: mulchTex(), roughness: 1, ...POFF }),
    shrub: std({ color: 0x3f5a2a, roughness: 0.9 }),
    shrub2: std({ color: 0x5d7032, roughness: 0.9 }),
    yew: std({ color: 0x2c4022, roughness: 0.9 }),
    barb: std({ color: 0x6e2c26, roughness: 0.9 }),
    red: std({ color: 0x8a2a22, roughness: 0.5, metalness: 0.3 }),
    blue: std({ color: 0x2a3e66, roughness: 0.5, metalness: 0.3 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const KB = [1 / 2.4384, 1 / 2.4384, 0], KL = 1 / 1.6;
  const OLDw = WR(OLD);
  const box = (buf, f, a, b, o0, o1, y0, y1, k = KL) => fBox(buf, f, Math.min(a, b), Math.max(a, b), o0, o1, y0, y1, k);
  const faces = (ring) => ring.map((a, i) => stFace(a, ring[(i + 1) % ring.length], ring));

  // ---------------------------------------------------------------- facade parts (1939)
  const win = (f, s0, y0, s1, y1, o, row, { dep = 0.14, sill = true, ac = 0, rev = B.brick } = {}) => {
    reveals(rev, f, s0, y0, s1, y1, dep, o, rev === B.brick ? KB[0] : KL);
    atlasQ(B.win, f, s0, y0, s1, y1, o - dep, R() * 4 | 0, row, 4, 2);
    if (sill) fBox(B.lime, f, s0 - 0.07, s1 + 0.07, o - dep * 0.5, o + 0.07, y0 - 0.1, y0 + 0.005, KL);
    if (R() < ac) { const c = (s0 + s1) / 2; fBox(B.metal, f, c - 0.33, c + 0.33, o - dep, o + 0.38, y0 + 0.02, y0 + 0.44, 1); fBox(B.dark, f, c - 0.3, c + 0.3, o + 0.38, o + 0.39, y0 + 0.06, y0 + 0.4, 1); }
  };
  const band = (buf, f, a, b, o0, o1, y0, y1, cuts = [], k = KL) => {
    let x = a; for (const [c0, c1] of [...cuts].sort((p, q) => p[0] - q[0])) { if (c0 > x) fBox(buf, f, x, c0, o0, o1, y0, y1, k); x = Math.max(x, c1); }
    if (b > x) fBox(buf, f, x, b, o0, o1, y0, y1, k);
  };
  // glass-block stair window with steel mullions
  const gbWin = (f, [s0, y0, s1, y1], o = 0) => {
    reveals(B.brick, f, s0, y0, s1, y1, 0.12, o, KB[0]);
    fq(B.gblock, f, s0, y0, s1, y1, o - 0.12, 1, 1, y0);
    for (const k of [0, 1 / 3, 2 / 3, 1]) { const s = s0 + (s1 - s0) * k; fBox(B.dark, f, s - 0.035, s + 0.035, o - 0.12, o - 0.04, y0, y1, 1); }
    const n = Math.max(1, Math.round((y1 - y0) / 1.4)); for (let k = 0; k <= n; k++) { const y = y0 + (k * (y1 - y0)) / n; fBox(B.dark, f, s0, s1, o - 0.12, o - 0.05, y - 0.03, y + 0.03, 1); }
    fBox(B.lime, f, s0 - 0.07, s1 + 0.07, o - 0.06, o + 0.08, y0 - 0.1, y0 + 0.005, KL);
  };
  // SE limestone doorway (sill 0.8, doors 1.8 x 2.9, pilasters, entablature with a carved panel, cornice)
  const doorwaySE = (f, c) => {
    const y0 = 0.8, y1 = 3.7;
    box(B.lime, f, c - 1.3, c + 1.3, -0.2, 0.05, 0, y0);
    texQ(B.door, f, c - 0.9, y0, c + 0.9, y1, -0.35);
    reveals(B.lime, f, c - 0.9, y0, c + 0.9, y1, 0.35, 0, KL);
    for (const sg of [-1, 1]) box(B.lime, f, c + sg * 0.9, c + sg * 1.3, -0.2, 0.12, y0, y1);
    box(B.lime, f, c - 1.4, c + 1.4, -0.2, 0.26, y1, 4.4);
    box(B.lime, f, c - 1.52, c + 1.52, -0.2, 0.36, 4.4, 4.58);
    box(B.lime, f, c - 0.7, c + 0.7, 0.26, 0.29, 3.82, 4.28);
    box(B.lime, f, c - 1.0, c + 1.0, -0.35, 0.3, y0 - 0.06, y0 + 0.02);
  };
  // bay range with piers and recessed window strips (base, water table, F1/F2 + spandrel); door = bay index of the SE doorway
  const pierRange = (f, a, b, nb, { door = -1 } = {}) => {
    const bw = (b - a) / nb, cs = Array.from({ length: nb }, (_, i) => a + (i + 0.5) * bw);
    const hB = [], cuts = [];
    cs.forEach((c, i) => { if (i === door) { hB.push([c - 1.3, 0, c + 1.3, WT0]); cuts.push([c - 1.3, c + 1.3]); } else hB.push([c - 0.875, 0.6, c + 0.875, 2.3]); });
    holey(B.brick, f, a, b, 0, WT0, hB, KB);
    cs.forEach((c, i) => { if (i !== door) win(f, c - 0.875, 0.6, c + 0.875, 2.3, 0, 1, { sill: false, ac: 0.1 }); });
    band(B.lime, f, a - (a < 0.01 ? 0.07 : 0), b + (b > f.L - 0.01 ? 0.07 : 0), -0.2, 0.06, WT0, WT1, cuts);
    let prev = a;
    cs.forEach((c, i) => {
      const hw = i === door ? 1.3 : 1.1, o = -0.15;
      if (c - hw > prev) fq(B.brick, f, prev, WT1, c - hw, PC0, 0, KB[0], KB[1], KB[2]);
      prev = c + hw;
      const holes = i === door ? [[c - 1.3, WT1, c + 1.3, 4.58], [c - 0.875, 5.4, c + 0.875, F2[1]]] : [[c - 0.875, F1[0], c + 0.875, F1[1]], [c - 0.875, F2[0], c + 0.875, F2[1]]];
      holey(B.brick, f, c - hw, c + hw, WT1, PC0, holes, KB, o);
      fRevS(B.brick, f, c - hw, WT1, PC0, 0, o, KB[0]); fRevS(B.brick, f, c + hw, WT1, PC0, 0, o, KB[0]);
      if (i === door) { doorwaySE(f, c); gbWin(f, holes[1], o); }
      else {
        win(f, c - 0.875, F1[0], c + 0.875, F1[1], o, 0, { ac: 0.05 });
        win(f, c - 0.875, F2[0], c + 0.875, F2[1], o, 0, { ac: 0.08 });
        texQ(B.span, f, c - 0.875, F1[1], c + 0.875, F2[0] - 0.1, o + 0.01);
      }
    });
    if (b > prev) fq(B.brick, f, prev, WT1, b, PC0, 0, KB[0], KB[1], KB[2]);
    return cs;
  };
  const meds = (a, b, nb, L) => Array.from({ length: nb + 1 }, (_, i) => Math.min(L - 0.35, Math.max(0.35, a + (i * (b - a)) / nb)));
  // top storey across a whole face: pier-cap band, medallions, sill band, short windows (glass block where gb), up to the corbel
  const upper = (f, cs, md, gb = []) => {
    const L = f.L, ext = 0.08;
    fBox(B.lime, f, -ext, L + ext, -0.2, 0.08, PC0, PC1, KL);
    fq(B.brick, f, 0, PC1, L, SB0, 0, KB[0], KB[1], KB[2]);
    for (const s of md) fBox(B.lime, f, s - 0.2, s + 0.2, 0, 0.05, 12.1, 12.5, KL);
    fBox(B.lime, f, -ext, L + ext, 0, 0.07, SB0, SB1, KL);
    const holes = cs.map((c) => [c - 0.8, F3[0], c + 0.8, F3[1]]);
    holey(B.brick, f, 0, L, SB1, BR, holes, KB);
    holes.forEach((h, i) => (gb.includes(i) ? gbWin(f, h, 0) : win(f, h[0], h[1], h[2], h[3], 0, 1, { sill: false, ac: 0.25 })));
  };
  const spouts = (f, ss) => { for (const s of ss) { tube(B.copper, f.P(s, 0.25, 0.14), f.P(s, 14.6, 0.14), 0.065, 6); fBox(B.copper, f, s - 0.18, s + 0.18, 0.04, 0.34, 14.5, 15.0, 1); fBox(B.copper, f, s - 0.1, s + 0.1, 0.04, 0.3, 0, 0.3, 1); } };
  // plain wall with punched windows over lower roofs; segs [[a, b, y0]]
  const courtOld = (f, segs) => {
    const L = f.L, nb = Math.max(1, Math.round(L / 3.42)), bw = L / nb, cs = Array.from({ length: nb }, (_, b) => (b + 0.5) * bw);
    for (const [a, b, y0] of segs) {
      const holes = [];
      for (const c of cs) if (c - 0.8 > a && c + 0.8 < b) for (const [r0, r1, row] of [[0.6, 2.3, 1], [F1[0], F1[1], 0], [F2[0], F2[1], 0], [F3[0], F3[1], 1]]) if (r0 >= y0 + 0.4) holes.push([c - 0.8, r0, c + 0.8, r1, row]);
      holey(B.brick, f, a, b, y0, BR, holes, KB);
      for (const h of holes) win(f, h[0], h[1], h[2], h[3], 0, h[4], { sill: h[4] === 0, ac: 0.08 });
      for (const [y0b, y1b] of [[WT0, WT1], [PC0, PC1], [SB0, SB1]]) if (y0 < y0b - 0.1) fBox(B.lime, f, a - 0.06, b + 0.06, 0, 0.06, y0b, y1b, KL);
    }
  };

  // ---------------------------------------------------------------- 1939 walls
  const OF = faces(OLD);
  { // SW front on the Stadium Mall: 8 bays, the centre section with the arch, 8 bays
    const f = OF[0], cc = 34.1, a = 27.4, b = 40.8, ws = [cc - 4, cc + 4];
    const c1 = pierRange(f, 0, a, 8), c2 = pierRange(f, b, f.L, 8);
    // centre section base: basement grilles, arch cut
    holey(B.brick, f, a, b, 0, WT0, [...ws.map((c) => [c - 0.875, 0.6, c + 0.875, 2.3]), [cc - 2.3, 0, cc + 2.3, WT0]], KB);
    for (const c of ws) {
      win(f, c - 0.875, 0.6, c + 0.875, 2.3, 0, 1, { sill: false });
      for (let k = 1; k < 8; k++) { const s = c - 0.875 + k * 0.219; fBox(B.dark, f, s - 0.015, s + 0.015, -0.1, -0.04, 0.6, 2.3, 1); }
      for (const y of [1.15, 1.75]) fBox(B.dark, f, c - 0.875, c + 0.875, -0.1, -0.04, y - 0.015, y + 0.015, 1);
    }
    band(B.lime, f, a, b, -0.2, 0.06, WT0, WT1, [[cc - 2.3, cc + 2.3]]);
    // flat brick wall with limestone-framed windows
    const fr = []; for (const c of ws) for (const [y0, y1] of [F1, F2]) fr.push([c - 0.875, y0, c + 0.875, y1]);
    holey(B.brick, f, a, b, WT1, PC0, [...fr, [cc - 2.75, WT1, cc + 2.75, 8.35]], KB);
    for (const h of fr) {
      win(f, h[0], h[1], h[2], h[3], 0, 0, { sill: false, rev: B.lime, dep: 0.16 });
      fBox(B.lime, f, h[0] - 0.2, h[0], 0, 0.08, h[1] - 0.05, h[3] + 0.2, KL); fBox(B.lime, f, h[2], h[2] + 0.2, 0, 0.08, h[1] - 0.05, h[3] + 0.2, KL);
      fBox(B.lime, f, h[0] - 0.24, h[2] + 0.24, 0, 0.11, h[3], h[3] + 0.24, KL); fBox(B.lime, f, h[0] - 0.3, h[2] + 0.3, 0, 0.12, h[1] - 0.18, h[1], KL);
    }
    // arched entrance: pilasters + capitals, recessed bronze doors, name panel, fanlight, moulding, Gibbs voussoirs
    for (const sg of [-1, 1]) {
      box(B.lime, f, cc + sg * 1.3, cc + sg * 2.3, -0.05, 0.12, 0.9, 5.4);
      box(B.lime, f, cc + sg * 1.2, cc + sg * 2.42, -0.05, 0.18, 5.4, 5.8);
      const r0 = Math.min(cc + sg * 2.3, cc + sg * 2.75), r1 = Math.max(cc + sg * 2.3, cc + sg * 2.75);
      fq(B.brick, f, r0, WT1, r1, 5.6, 0, KB[0], KB[1], KB[2]);
    }
    fq(B.lime, f, cc - 2.3, 0, cc + 2.3, 0.9, 0, KL, KL);
    fRevS(B.lime, f, cc - 1.3, 0.9, 5.6, 0, -0.5, KL); fRevS(B.lime, f, cc + 1.3, 0.9, 5.6, 0, -0.5, KL);
    texQ(B.door, f, cc - 1.3, 0.9, cc + 1.3, 5.0, -0.5);
    texQ(B.name, f, cc - 1.3, 5.0, cc + 1.3, 5.6, -0.49, true);
    archSoffit(B.lime, f, cc, 5.6, 1.3, 0, -0.5, 12, KL);
    disc(B.glassD, f, cc, 5.6, 1.3, -0.5, Math.PI, 16);
    for (let k = 1; k < 6; k++) { const q = (k / 6) * Math.PI; tube(B.dark, f.P(cc, 5.6, -0.48), f.P(cc + Math.cos(q) * 1.3, 5.6 + Math.sin(q) * 1.3, -0.48), 0.02, 4); }
    fBox(B.dark, f, cc - 1.3, cc + 1.3, -0.5, -0.44, 5.55, 5.63, 1);
    for (let i = 0; i < 12; i++) ringQ(B.lime, f, cc, 5.6, 1.3, 1.75, (i / 12) * Math.PI, ((i + 1) / 12) * Math.PI, 0.06, KL);
    archSoffit(B.lime, f, cc, 5.6, 1.3, 0.06, 0, 12, KL);
    voussoirs(B.lime, B.brick, f, cc, 5.6, 1.75, 2.55, 17, 0, 0.06, KL, KB[0], 0.16);
    arcFill(B.brick, f, cc, 5.6, 2.55, 2.75, 8.35, 0, KB[0]);
    // ChE seal medallion with a limestone rim
    disc(B.seal, f, cc, 10.2, 1.05, 0.07, Math.PI * 2, 32, true);
    for (let i = 0; i < 24; i++) { const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2; ringQ(B.lime, f, cc, 10.2, 1.04, 1.16, a0, a1, 0.08, KL); }
    for (let i = 0; i < 24; i++) { const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2, p = [cc + Math.cos(a0) * 1.16, 10.2 + Math.sin(a0) * 1.16], q = [cc + Math.cos(a1) * 1.16, 10.2 + Math.sin(a1) * 1.16]; B.lime.q(f.P(p[0], p[1], 0), f.P(q[0], q[1], 0), f.P(q[0], q[1], 0.08), f.P(p[0], p[1], 0.08), KL, KL); }
    upper(f, [...c1, cc - 4, cc, cc + 4, ...c2], [...meds(0, a, 8, f.L), ...meds(b, f.L, 8, f.L), cc - 4, cc, cc + 4]);
    spouts(f, [a, b]);
    // landing (0.9) + 5 risers to the mall walk, cheek walls, rails, lanterns on the landing
    box(B.lime, f, cc - 4.7, cc + 4.7, 0, 1.9, 0, 0.9, KL);
    for (let k = 1; k <= 4; k++) box(B.lime, f, cc - 4.7, cc + 4.7, 1.9, 1.9 + (5 - k) * 0.44, 0, 0.18 * k, KL);
    for (const sg of [-1, 1]) {
      box(B.lime, f, cc + sg * 4.7, cc + sg * 5.15, 0, 3.7, 0, 1.15);
      box(B.lime, f, cc + sg * 4.65, cc + sg * 5.2, -0.05, 3.75, 1.15, 1.25);
      for (const s of [cc + sg * 0.6, cc + sg * 4.4]) {
        tube(B.dark, f.P(s, 1.8, 1.9), f.P(s, 1.08, 3.66), 0.025, 6);
        for (const [o, y] of [[1.95, 0.9], [3.6, 0.18]]) tube(B.dark, f.P(s, y, o), f.P(s, y + 0.9, o), 0.02, 4);
      }
      const p = f.P(cc + sg * 4.0, 0, 1.3); lantern(B.dark, B.lampG, p[0], p[2], 4.5);
    }
  }
  { const f = OF[1]; upper(f, pierRange(f, 0, f.L, 5), meds(0, f.L, 5, f.L)); }
  courtOld(OF[2], [[0, 5.35, 0]]);
  courtOld(OF[3], [[0, OF[3].L, Y_INF]]);
  courtOld(OF[4], [[0, OF[4].L, Y_INF]]);
  courtOld(OF[5], [[0, 3.2, Y_INF], [38.6, 41.0, 5], [41.0, OF[5].L, 0]]);
  { const f = OF[6]; upper(f, pierRange(f, 0, f.L, 5), meds(0, f.L, 5, f.L)); }
  { // SE front: 17 bays, doorway in bay 8 (t 162.75) with glass-block stair windows
    const f = OF[7], cs = pierRange(f, 0, f.L, 17, { door: 8 });
    upper(f, cs, meds(0, f.L, 17, f.L), [8]);
    spouts(f, [3 * f.L / 17, 14 * f.L / 17]);
    const c = cs[8];
    box(B.lime, f, c - 1.8, c + 1.8, 0, 2.0, 0, 0.8, KL);
    for (let k = 1; k <= 3; k++) box(B.lime, f, c - 1.8, c + 1.8, 2.0, 2.0 + (4 - k) * 0.6, 0, 0.2 * k, KL);
    for (const sg of [-1, 1]) {
      box(B.lime, f, c + sg * 1.8, c + sg * 2.2, 0, 4.4, 0, 0.95);
      tube(B.dark, f.P(c + sg * 1.6, 1.7, 0.3), f.P(c + sg * 1.6, 1.7, 2.0), 0.025, 6); tube(B.dark, f.P(c + sg * 1.6, 1.7, 2.0), f.P(c + sg * 1.6, 0.95, 4.1), 0.025, 6);
      for (const [o, y] of [[0.3, 0.8], [2.0, 0.8], [4.1, 0.05]]) tube(B.dark, f.P(c + sg * 1.6, y, o), f.P(c + sg * 1.6, y + 0.9, o), 0.02, 4);
      fBox(B.dark, f, c + sg * 1.55 - 0.12, c + sg * 1.55 + 0.12, 0, 0.18, 2.6, 3.1, 1); vCyl(B.lampG, ...((p) => [p[0], p[2]])(f.P(c + sg * 1.55, 0, 0.12)), 0.09, 2.65, 3.0, 8);
    }
  }

  // ---------------------------------------------------------------- 1939 cornice + roofs
  sweep(B.brick, OLDw, [[0, 14.7], [0.07, 14.7], [0.07, 14.95], [0.13, 14.95], [0.13, BR]], KB[0], KB[0]);
  sweep(B.copper, OLDw, [[0.13, BR], [0.2, 15.3], [0.2, 15.45], [0.85, 15.75], [0.85, 16.0], [0.97, 16.05], [0.97, EAVE], [0.9, EAVE]], 0.5, 0.5);
  modillions(B.copper, OLDw, 0.7, 0.12, 0.2, 0.8, 15.45, 15.72);
  const RO = [
    { s0: 155.4, s1: 223.65, t0: 133.8, t1: 148.6 },
    { s0: 205.5, s1: 223.65, t0: 133.8, t1: 151.8 },
    { s0: 155.4, s1: 172.9, t0: 133.8, t1: 191.7 },
  ].map((r) => ({ eave: EAVE, ov: 0.9, pitch: 26, topY: 18.8, ...r }));
  const roofs = RO.map((r) => hipRoof(B.tile, B.memb, r));
  hipCaps(B.cap, roofs, 0.13);
  // brick penthouse on the SE wing
  stBox(B.brick, 162.5, 167, 171.5, 179, 16, 23, KB[0]); stBox(B.lime, 162.35, 167.15, 171.35, 179.15, 23, 23.25, KL); stFill(B.memb, rr(162.5, 167, 171.5, 179), 23.26, 0.3);
  { const f = stFace([167, 171.5], [167, 179], rr(162.5, 167, 171.5, 179)); fBox(B.dark, f, 3.0, 4.0, 0, 0.04, 18.9, 21.0, 1); fBox(B.louv, f, 1.0, 2.2, 0, 0.04, 20.0, 21.2, 1); }

  // ---------------------------------------------------------------- 2004 addition walls
  const KB2 = KB;
  // segs [[a, b, y0]] exposed ranges; bays 3.9 m: ground row, band 4.6-4.9, piers 4.9-12.0 with rows a/b and the basket panel,
  // wide band 12.0-12.45, rows c/d (and e on A) in flat brick, thin band 15.7-15.9, band 21.5 on A, limestone coping
  const addFace = (f, top, segs, { louvre = 0.12, skip = [] } = {}) => {
    const L = f.L, nb = Math.max(1, Math.round(L / 3.9)), bw = L / nb, cs = Array.from({ length: nb }, (_, i) => (i + 0.5) * bw);
    const rows = [[1.0, 3.8], [5.3, 7.4], [9.3, 11.4], [13.2, 15.0]]; if (top >= 17.9) rows.push([16.0, 17.6]); if (top >= 22) rows.push([18.8, 20.6]);
    for (const [a, b, y0] of segs) {
      const holes = [], inSeg = (c) => c - 0.95 > a - 0.01 && c + 0.95 < b + 0.01 && !skip.some(([s0, s1]) => c > s0 && c < s1);
      for (const c of cs) if (inSeg(c)) for (const [r0, r1] of rows) if (r0 >= y0 + 0.3 && r1 <= top - 0.5) holes.push([c - 0.95, r0, c + 0.95, r1]);
      holey(B.brick2, f, a, b, y0, top, holes, KB2);
      for (const h of holes) {
        reveals(B.brick2, f, h[0], h[1], h[2], h[3], 0.15, 0, KB2[0]);
        atlasQ(B.mwin, f, h[0], h[1], h[2], h[3], -0.15, R() < louvre ? 3 : R() * 3 | 0, 0, 4, 1);
        if (h[1] > 1) fBox(B.lime, f, h[0] - 0.08, h[2] + 0.08, -0.05, 0.08, h[1] - 0.12, h[1] + 0.005, KL);
      }
      const ea = a < 0.01 ? 0.06 : 0, eb = b > L - 0.01 ? 0.06 : 0;
      for (const [y0b, y1b, o1] of [[4.6, 4.9, 0.08], [12.0, 12.45, 0.18], [15.7, 15.9, 0.06], ...(top >= 22 ? [[21.5, 21.75, 0.06]] : [])]) if (y0b >= y0 - 0.01 && y1b <= top - 0.4) fBox(B.lime, f, a - ea, b + eb, -0.1, o1, y0b, y1b, KL);
      for (const c of cs) if (inSeg(c) && 7.6 >= y0) texQ(B.span2, f, c - 0.95, 7.6, c + 0.95, 9.0, 0.01);
      for (let i = 1; i < nb; i++) { const s = i * bw, p0 = Math.max(4.9, y0); if (s > a + 0.3 && s < b - 0.3 && p0 < 12) fBox(B.brick2, f, s - 0.3, s + 0.3, -0.02, 0.12, p0, 12.0, KB2[0]); }
      fBox(B.lime, f, a - ea - 0.04, b + eb + 0.04, -0.1, 0.1, top - 0.35, top + 0.08, KL);
    }
  };
  const FA = faces(A), FB = faces(BB), FC = faces(CC);
  addFace(FA[0], T_A, [[0, FA[0].L, Y_INF]]);
  addFace(FA[1], T_A, [[0, FA[1].L, T_B]]);
  addFace(FA[2], T_A, [[0, FA[2].L, 5]], { skip: [[6.3, 12.7]] });
  addFace(FA[3], T_A, [[4.2, FA[3].L, 16.6]]);
  addFace(FB[0], T_B, [[0, FB[0].L, Y_INF]]);
  addFace(FB[1], T_B, [[0, FB[1].L, T_C]]);
  addFace(FB[2], T_B, [[0, FB[2].L, 4.5]]);
  addFace(FC[0], T_C, [[0, 8.5, Y_INF], [8.5, FC[0].L, 16.6]]);
  addFace(FC[1], T_C, [[0, 26.1, 0], [26.1, 33.1, 5], [33.1, FC[1].L, 0]]);
  addFace(FC[2], T_C, [[0, 5.2, 0], [5.2, FC[2].L, 4.5]]);
  stFill(B.memb, INF, Y_INF, 0.3);
  stFill(B.memb, A, T_A - 0.4, 0.3); stFill(B.memb, BB, T_B - 0.4, 0.3); stFill(B.memb, CC, T_C - 0.4, 0.3);
  { // blue glass stair tower at A's east corner (NE face p 6.5-12.5, SE return over the old roof)
    const f = FA[2], g = FA[3];
    fq(B.cw, f, 6.5, 5.0, 12.6, 23.6, 0.25, 1 / 1.5, 1 / 1.4, 5.0);
    fRevS(B.cw, f, 6.5, 5.0, 23.6, 0, 0.25, 1 / 1.4);
    fq(B.cw, g, -0.25, 16.6, 4.2, 23.6, 0.03, 1 / 1.5, 1 / 1.4, 5.0);
    stBox(B.cw, 172.87, 179, 183, 187.45, 22.6, 23.6, 1 / 1.4);
    stBox(B.dark, 172.8, 179.1, 182.9, 187.55, 23.6, 23.8, 1); stFill(B.memb, rr(172.8, 179.1, 182.9, 187.55), 23.81, 0.3);
    fBox(B.dark, f, 6.4, 12.6, 0, 0.32, 4.9, 5.05, 1);
  }
  { // one-storey entrance block: recessed storefront under a limestone canopy band
    const fe = faces(ENT), f = fe[2];
    holey(B.brick2, f, 0, f.L, 0, 4.75, [[5, 0, 12.4, 3.6], [1.4, 1.0, 3.6, 3.2]], KB2);
    fRevS(B.lime, f, 5, 0, 3.6, 0, -1.2, KL); fRevS(B.lime, f, 12.4, 0, 3.6, 0, -1.2, KL); fRevY(B.lime, f, 5, 12.4, 3.6, 0, -1.2, KL);
    for (let i = 0; i < 4; i++) { const s0 = 5 + i * 1.85, s1 = s0 + 1.85; if (i === 1 || i === 2) { atlasQ(B.mwin, f, s0, 2.6, s1, 3.6, -1.2, 0, 0, 4, 1); texQ(B.door, f, s0, 0, s1, 2.6, -1.2); } else atlasQ(B.mwin, f, s0, 0, s1, 3.6, -1.2, i === 0 ? 2 : 0, 0, 4, 1); }
    reveals(B.brick2, f, 1.4, 1.0, 3.6, 3.2, 0.15, 0, KB2[0]); atlasQ(B.mwin, f, 1.4, 1.0, 3.6, 3.2, -0.15, 1, 0, 4, 1);
    fBox(B.lime, f, -0.08, f.L + 0.08, -0.1, 0.22, 3.6, 4.5, KL);
    fBox(B.lime, f, -0.08, f.L + 0.08, -0.1, 0.1, 4.75, 5.05, KL);
    fq(B.brick2, fe[3], 0, 0, fe[3].L, 4.75, 0, KB2[0], KB2[1], 0);
    stFill(B.memb, ENT, 4.75, 0.3);
    stFill(B.conc, rr(174.6, 181.4, 188.4, 189.6), 0.035, 0.4);
  }
  { // curved rough-ashlar limestone base (4.5 m) with coping, a smooth band and a grille door at its NW end
    let u = 0; const n = CRV.length;
    for (let i = 1; i <= n; i++) {
      const f = stFace(BASE[i], BASE[i + 1], BASE);
      B.ash.q(f.P(0, 0, 0), f.P(f.L, 0, 0), f.P(f.L, 4.1, 0), f.P(0, 4.1, 0), 1, 1, [[u / 4, 0], [(u + f.L) / 4, 0], [(u + f.L) / 4, 4.1 / 2.4], [u / 4, 4.1 / 2.4]]);
      u += f.L;
      fBox(B.lime, f, -0.03, f.L + 0.03, -0.05, 0.16, 4.1, 4.5, KL);
      fBox(B.lime, f, -0.02, f.L + 0.02, -0.02, 0.06, 0.45, 0.75, KL);
      if (i === n) { reveals(B.lime, f, 0.6, 0, 2.4, 2.7, 0.2, 0, KL); atlasQ(B.mwin, f, 0.6, 0, 2.4, 2.7, -0.2, 3, 0, 4, 1); }
    }
    stFill(B.memb, BASE, 4.3, 0.3);
  }
  { // NW bump (5 m)
    const fb = faces(BUMP);
    for (const i of [0, 1, 2]) {
      const f = fb[i], nb = Math.max(1, Math.round(f.L / 3.5)), bw = f.L / nb, holes = Array.from({ length: nb }, (_, k) => [(k + 0.5) * bw - 0.95, 1.0, (k + 0.5) * bw + 0.95, 3.6]);
      holey(B.brick2, f, 0, f.L, 0, 4.75, holes, KB2);
      for (const h of holes) { reveals(B.brick2, f, h[0], h[1], h[2], h[3], 0.15, 0, KB2[0]); atlasQ(B.mwin, f, h[0], h[1], h[2], h[3], -0.15, R() * 3 | 0, 0, 4, 1); }
      fBox(B.lime, f, -0.06, f.L + 0.06, -0.1, 0.1, 4.75, 5.05, KL);
      fBox(B.lime, f, -0.06, f.L + 0.06, -0.05, 0.06, 0, 0.6, KL);
    }
    stFill(B.memb, BUMP, 4.75, 0.3);
  }
  // penthouses (dark louvres / metal panel), mechanical box, lab exhaust stacks
  for (const [s0, s1, t0, t1, y0, y1, mat] of [[176, 184, 152, 160, T_A - 0.4, 26, 'louv'], [176, 184, 170, 182, T_A - 0.4, 24.5, 'mpan'], [186, 194, 152, 166, T_B - 0.4, 22.6, 'louv'], [205, 209, 160, 165, T_C - 0.4, 21.5, 'mpan']]) {
    stBox(B[mat], s0, s1, t0, t1, y0, y1, mat === 'louv' ? 1 : 0.5); stBox(B.dark, s0 - 0.08, s1 + 0.08, t0 - 0.08, t1 + 0.08, y1, y1 + 0.15, 1); stFill(B.memb, rr(s0, s1, t0, t1), y1 + 0.16, 0.3);
  }
  for (const [s, t, y] of [[210, 170, T_C], [212.5, 175, T_C], [201, 181, T_C], [190, 176, T_B], [192.5, 176, T_B]]) { const p = W(s, t); vCyl(B.metal, p[0], p[1], 0.3, y - 0.4, y + 3.2, 10); vCyl(B.dark, p[0], p[1], 0.33, y + 3.2, y + 3.35, 10); }

  // plinth below grade so sloped ground never opens a gap under the walls
  for (const ring of [OLD, ENT, BUMP, A, BB, CC]) sweep(B.brick, WR(ring), [[0, -1], [0, 0]], KB[0], KB[0]);
  sweep(B.lime, WR(BASE), [[0, -1], [0, 0]], KL, KL);

  // ---------------------------------------------------------------- site (st)
  const Y = 0.03;
  stFill(B.lawn, rr(147.9, 226, 127.8, 197.2), 0.008, 0.25);
  stFill(B.conc, rr(147.9, 226, 128.0, 130.15), Y, 0.4); // walk along the SW front, at the foot of the steps
  stFill(B.conc, rr(147.9, 151.6, 160.95, 164.55), Y + 0.004, 0.4); // SE door walk
  stFill(B.conc, rr(172.9, 226, 187.2, 196.9), Y, 0.4); // NE apron + footway
  stFill(B.conc, rr(147.9, 172.9, 193.9, 196.9), Y, 0.4);
  stFill(B.conc, rr(166, 172.9, 191.7, 193.9), Y, 0.4);
  stBox(B.conc, 147.9, 226, 196.9, 197.1, 0, 0.14, 0.4); // curb
  { // planting bed along the ashlar base
    const out = CRV.map((p, i) => { const a = CRV[Math.max(0, i - 1)], b = CRV[Math.min(CRV.length - 1, i + 1)], ds = b[0] - a[0], dt = b[1] - a[1], l = Math.hypot(ds, dt); return [p[0] - (dt / l) * 1.6, p[1] + (ds / l) * 1.6]; });
    stFill(B.mulch, [...CRV, ...out.reverse()], Y + 0.004, 0.3);
    const mid = CRV.map((p, i) => { const a = CRV[Math.max(0, i - 1)], b = CRV[Math.min(CRV.length - 1, i + 1)], ds = b[0] - a[0], dt = b[1] - a[1], l = Math.hypot(ds, dt); return W(p[0] - (dt / l) * 0.9, p[1] + (ds / l) * 0.9); });
    shrubs([B.shrub2, B.shrub], R, mid, 1.0, 0.9, 0.22, 0.4);
    // benches along the walk in front of the base, facing out (NE)
    for (const s of [188.2, 190.4, 192.6]) { const t = 191.0 + (s - 186.3) * 0.2 + 1.9, p = W(s, t); bench(B.dark, p[0], p[1], Math.atan2(0.7714101 * 0 - 0.6363383, 0.7714101)); }
  }
  // foundation hedges: SW (yews + red barberry, clear of the steps), SE (clear of the door), NE end
  shrubs([B.yew, B.yew, B.barb, B.shrub], R, [W(156.2, 132.7), W(184.2, 132.7)], 1.4, 1.0, 0.45, 0.7);
  shrubs([B.yew, B.yew, B.barb, B.shrub], R, [W(194.8, 132.7), W(223, 132.7)], 1.4, 1.0, 0.45, 0.7);
  shrubs([B.yew, B.shrub], R, [W(154.3, 134.8), W(154.3, 160.3)], 1.4, 1.0, 0.45, 0.7);
  shrubs([B.yew, B.shrub], R, [W(154.3, 165.2), W(154.3, 190.8)], 1.4, 1.0, 0.45, 0.7);
  shrubs([B.yew, B.shrub], R, [W(156.5, 192.7), W(165.5, 192.7)], 1.2, 1.0, 0.4, 0.6);
  // lamps: NE walk, SE walk
  for (const [s, t] of [[177, 193.4], [190.5, 194.6], [203, 194.9], [215, 193.6], [150.4, 160.3], [150.4, 165.2]]) { const p = W(s, t); lantern(B.dark, B.lampG, p[0], p[1], 4.4); }
  for (const [s, t] of [[196.2, 129.4], [183.2, 129.4], [170.5, 192.6]]) { const p = W(s, t); bin(B.dark, p[0], p[1]); }
  bikeRack(B.metal, B.dark, [B.dark, B.red, B.blue, B.metal], R, W(166.5, 193.2), W(172.2, 193.2), 6, 0.6);
  // trees (OSM positions, pulled off the walls), flowering pears by the SE walk
  const T = [
    [153.2, 131.2, 'pear', 0.5], [151.2, 170.9, 'pear', 0.5], [151.2, 178.9, 'pear', 0.5], [151.0, 189.6, 'linden', 0.6], [219.9, 127.2, 'maple', 0.65],
    [150.2, 146.0, 'oak', 0.75], [150.0, 156.5, 'pear', 0.48],
  ];
  const trees = buildWalkTrees({ trees: T.map(([s, t, sp, sc]) => { const p = W(s, t); return { x: p[0], z: p[1], sp, scale: sc + R() * 0.08 }; }) });
  trees.name = 'frny_trees';
  void coneTex;
  // walk from the Engineering Mall to the SE door; limestone pedestals with lattice-carved domes at its mouth and low walls (Commons photo)
  // (photo scale: wall knee-to-thigh ~0.6 m with its cap, pedestals ~1.15 m to the cone tip, warm limestone; light concrete
  // walk with a soldier-course brick edge and a brick-paver apron on the mall; flowering crabapples either side)
  const MW = [100.5, 147.9];
  stFill(B.conc, rr(MW[0] + 1.6, MW[1], 161.25, 164.25), Y + 0.004, 0.4);
  for (const [t0, t1] of [[160.95, 161.25], [164.25, 164.55]]) stFill(B.pav, rr(MW[0] + 1.6, MW[1], t0, t1), Y + 0.004, 1.1); // soldier course
  stFill(B.pav, rr(MW[0] - 0.5, MW[0] + 1.6, 159.4, 166.1), Y + 0.006, 1.1); // brick apron at the mouth
  const pedestal = (s, t) => {
    stBox(B.limeW, s - 0.4, s + 0.4, t - 0.4, t + 0.4, -0.3, 0.1, KL); stBox(B.limeW, s - 0.34, s + 0.34, t - 0.34, t + 0.34, 0.1, 0.6, KL);
    stBox(B.plaq, s - 0.08, s + 0.08, t - 0.345, t + 0.345, 0.36, 0.43, 1); stBox(B.plaq, s - 0.345, s + 0.345, t - 0.08, t + 0.08, 0.36, 0.43, 1);
    stBox(B.limeW, s - 0.39, s + 0.39, t - 0.39, t + 0.39, 0.6, 0.68, KL);
    const p = W(s, t); lathe(B.cone, p[0], p[1], [[0.3, 0.68], [0.3, 0.73], [0.285, 0.83], [0.245, 0.94], [0.17, 1.04], [0.08, 1.1], [0, 1.12]], 16, 8, 5);
  };
  for (const s of [MW[0] + 0.5, MW[0] + 6.5]) for (const t of [160.6, 164.9]) pedestal(s, t);
  for (const t of [160.6, 164.9]) { stBox(B.limeG, MW[0] + 0.9, MW[0] + 6.1, t - 0.17, t + 0.17, -0.3, 0.5, KL); stBox(B.limeW, MW[0] + 0.9, MW[0] + 6.1, t - 0.21, t + 0.21, 0.5, 0.58, KL); } // walls between the pairs
  for (const [t0, t1] of [[153.5, 160.2], [165.3, 172]]) { stBox(B.limeG, MW[0] + 0.33, MW[0] + 0.67, t0, t1, -0.3, 0.5, KL); stBox(B.limeW, MW[0] + 0.29, MW[0] + 0.71, t0, t1, 0.5, 0.58, KL); } // along the mall edge
  // flowering crabapples / pears along the mall walk (white and pink blossom variant of the shared pear)
  const BL = [[110.5, 156.8, 0.55], [123.5, 157.2, 0.5], [136.5, 157.0, 0.52], [112.5, 168.6, 0.56], [127.0, 168.9, 0.5]];
  const bloom = ['#f4f1ec', '#efe7e6', '#ead2d8', '#f7f5f1', '#e4c4cf'];
  const blossom = buildWalkTrees({
    trees: BL.map(([s, t, sc]) => { const p = W(s, t); return { x: p[0], z: p[1], sp: 'pear', scale: sc + R() * 0.06 }; }),
    species: { pear: { crown: [3.0, 3.4, 3.0], pal: { late: bloom, summer: bloom, spring: bloom, autumn: ['#8a2a26', '#a63a2a', '#6a2a30'], winter: ['#6a5a50'] } } },
  });
  blossom.name = 'frny_blossom';

  // ---------------------------------------------------------------- far LOD
  const L0 = '#cfc4ad';
  const farOld = farTex(3.42, BR, '#8c4c3c', [[WT0, WT1, L0], [PC0, PC1, L0], [SB0, SB1, L0], [14.7, BR, '#7a4033']],
    [[0.8, 2.62, 0.6, 2.3], [0.61, 2.81, WT1, PC0, '#74402f'], [0.835, 2.585, F1[0], F1[1]], [0.835, 2.585, F2[0], F2[1]], [0.91, 2.51, F3[0], F3[1]]]);
  const farNew = farTex(3.9, T_A, '#7c4f48', [[4.6, 4.9, L0], [12.0, 12.45, L0], [15.7, 15.9, L0], [21.5, 21.75, L0], [22.65, T_A, L0]],
    [[1, 2.9, 1, 3.8], [1, 2.9, 5.3, 7.4], [1, 2.9, 9.3, 11.4], [1, 2.9, 13.2, 15], [1, 2.9, 16, 17.6], [1, 2.9, 18.8, 20.6]]);
  const FM = {
    farO: std({ map: farOld, roughness: 0.9 }), farN: std({ map: farNew, roughness: 0.9 }), farR: std({ color: 0xa35a44, roughness: 0.85 }),
    farT: std({ color: 0x9b9994, roughness: 0.95 }), farC: std({ color: 0x4a6b5e, roughness: 0.7 }), farL: std({ color: 0xcfc6b0, roughness: 0.9 }),
    farG: std({ color: 0x24344f, roughness: 0.2, metalness: 0.5 }), farD: std({ color: 0x2a2c2f, roughness: 0.6 }),
  };
  const F = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  for (const [i, a, b] of [[0, 0, OF[0].L], [1, 0, OF[1].L], [2, 0, 5.35], [5, 38.6, OF[5].L], [6, 0, OF[6].L], [7, 0, OF[7].L]]) fq(F.farO, OF[i], a, 0, b, BR, 0, 1 / 3.42, 1 / BR, 0);
  sweep(F.farC, OLDw, [[0, BR], [0.9, 15.75], [0.97, EAVE]]);
  RO.forEach((r) => hipRoof(F.farR, F.farT, r));
  const farBox = (buf, ring, y0, y1, ku, kv) => { for (const f of faces(ring)) fq(buf, f, 0, y0, f.L, y1, 0, ku, kv, 0); stFill(F.farT, ring, y1, 0.3); };
  farBox(F.farN, A, 0, T_A, 1 / 3.9, 1 / T_A); farBox(F.farN, BB, 0, T_B, 1 / 3.9, 1 / T_A); farBox(F.farN, CC, 0, T_C, 1 / 3.9, 1 / T_A);
  stFill(F.farT, INF, Y_INF, 0.3);
  farBox(F.farL, BASE, 0, 4.5, 1, 1); farBox(F.farN, ENT, 0, 5, 1 / 3.9, 1 / T_A); farBox(F.farN, BUMP, 0, 5, 1 / 3.9, 1 / T_A);
  farBox(F.farG, rr(172.87, 179, 183, 187.45), 5, 23.6, 1, 1);
  for (const [s0, s1, t0, t1, y0, y1] of [[176, 184, 152, 160, 22.6, 26], [176, 184, 170, 182, 22.6, 24.5], [186, 194, 152, 166, 18.6, 22.6], [205, 209, 160, 165, 17.6, 21.5]]) farBox(F.farD, rr(s0, s1, t0, t1), y0, y1, 1, 1);
  stBox(F.farO, 162.5, 167, 171.5, 179, 16, 23, 0.05);

  // ---------------------------------------------------------------- assemble
  const near = new Group(), far = new Group();
  for (const b of Object.values(B)) if (b.p.length) near.add(b.mesh());
  for (const b of Object.values(F)) if (b.p.length) far.add(b.mesh());
  far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => { trees.update?.(camera); blossom.update?.(camera); });
  group.add(near, far, pump, trees, blossom);
  const tris = sumTris(B), trisFar = sumTris(F);
  const solids = [OLD, INF, A, BB, CC, ENT, BASE, BUMP].map(WR);
  const clear = [WR(rr(147.9, 226, 127.8, 197.2)), WR(rr(MW[0] - 0.5, MW[1], 152.5, 173))];
  const vp = W(200, 122), tg = W(189.5, 133.8);
  return {
    id: ID, group, solids, clear, update() {},
    stats: { tris, trisFar, draws: near.children.length, drawsFar: far.children.length, trees: T.length + BL.length },
    view: { x: vp[0], z: vp[1], yaw: Math.atan2(-(tg[0] - vp[0]), -(tg[1] - vp[1])) },
  };
}
