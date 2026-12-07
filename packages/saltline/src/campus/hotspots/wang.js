// Seng-Liang Wang Hall, 516 Northwestern Avenue, Purdue (OSM way/301932787; CSO Architects, 2014), generated in code.
// Team alt/academic-eng. build(G, zone) -> { id, group, solids, clear, update, stats, view }.
// Frame: st (s along U = NW, t along V = NE; lib/alt-academic-eng-phys-kit.js); the footprint is axis-aligned in st:
// s 139.2 (SE end) .. 242.8 (NW end), t 307.6 (Northwestern Ave face) .. 338.6 (parking-lot face).
// - 4 storeys of mixed red-brown brick with light precast trim: a limestone colonnade on the ground floor (piers, deep
//   recessed dark storefronts with light fascia panels, "PURDUE FEDERAL" signs), floors 2-3 in tall two-storey window pairs
//   under a precast head band, floor-4 window pairs under precast lintels, a deep precast cornice band;
// - the mid-block entrance tower (bump to t 305.2): brick with a three-bay curtain wall over floors 2-4, a standing-seam
//   barrel roof, a glazed slot beside it and the long dark canopy signed "Seng-Liang Wang Hall";
// - the silver metal-panel tower at the SE end (to 23.4 m) with its glazed stair slot and the white radome on top;
// - grey screened roof plant (fans, air handlers), a white lift penthouse, a second barrel bay on the NE face;
// - site: sidewalk, planted beds with young locusts and lavender, plaza walk, the SE plaza with the curved walk,
//   bike racks and the "516" monument sign.
// References: reference/alt/wang/ (CSO Architects project photos, Purdue news dedication photo: needs-clearance), massing
// from OSM + DSM (23.9 m max) + ortho; see docs/alt/academic-eng/wang.md.
// Walk-in interior (lib/alt-academic-eng-int-wang.js, lazy, plan-based: the ground floor behind the tower's bay-2 (west)
// door, the stair and lift core, floor 2): SOLID is cut by its keyhole behind that door, and a veil (wang-veil: the tower
// storefront's dark glass in bays 1-2 and the bay-2 door leaves) hides while the interior is shown.
import { Group } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, std, tex, rng, ribbon } from './lib/common.js';
import { fq, fRevY, fBox, tube, vCyl, rBox, lodPump, sumTris } from './lib/g7-extras-kit.js';
import { W, WR, stFace, stBox, stFill, holey, reveals, atlasQ, texQ, sweep, doorTex, farTex, mulchTex, membraneTex, lightConcTex, lantern, bench, bin, bikeRack, shrubs } from './lib/alt-academic-eng-phys-kit.js';
import { textQuad } from './lib/alt-academic-eng-bhee-kit.js';
import { letterTex } from './lib/alt-academic-eng-hamp-kit.js';
import { wangInterior, wangNotch } from './lib/alt-academic-eng-int-wang.js';
import { winAtlasW, cwTex, buffBrickTex, panelTex, seamTex, screenTex, signTex, numTex, barrel, sphere } from './lib/alt-academic-eng-wang-kit.js';

const ID = 'wang', FAR = 250;
const rr = (s0, s1, t0, t1) => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
const S0 = 139.2, S1 = 242.8, T0 = 307.6, T1 = 338.6;
// brick body (incl. the NE barrel bay), the SW entrance tower, the glazed slot, the silver SE tower
const BR = [[S0, T0], [S1, T0], [S1, T1], [199.6, T1], [199.6, 341.1], [182.6, 341.1], [182.6, T1], [151, T1], [151, 321.2], [S0, 321.2]];
const TWR = rr(178, 199.5, 305.2, 317), SLOT = rr(199.5, 204.5, 306.2, T0), STW = rr(136, 151, 321.2, 339.9);
const SOLID = [[S0, T0], [178, T0], [178, 305.2], [199.5, 305.2], [199.5, 306.2], [204.5, 306.2], [204.5, T0], [S1, T0], [S1, T1], [199.6, T1], [199.6, 341.1], [182.6, 341.1], [182.6, T1], [151, T1], [151, 321.2], [S0, 321.2]];
// SOLID with the interior's keyhole spliced in between [178, 305.2] and [199.5, 305.2] (the tower's storefront face)
const CUT = [...SOLID.slice(0, 3), ...wangNotch(), ...SOLID.slice(3)];
// storey heights (m above grade), from the CSO photos scaled to the 18.3 m parapet
const Y = { b0: 3.95, b1: 4.55, gs: 5.55, g0: 5.75, g1: 11.4, gh: 12.25, f0: 13.2, f1: 16.0, fl: 16.6, c0: 17.3, top: 18.3 };
const HT = 23.4, TT = 19.6; // silver tower, entrance tower coping
const C = W(190, 323);
// clear zone (st): street lawn strip to the NE service walk; Northwestern Ave (t < 298.3) and the parking lot stay world's
const CLEAR = rr(124, 246, 298.6, 343.3);

export async function build(G, zone) {
  const R = rng(2014);
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const M = {
    brick: std({ map: buffBrickTex(), color: 0xae9a90, roughness: 0.92 }),
    lime: std({ map: tex('walk/walc/limestone-hifi.jpg'), color: 0xdcd8d0, roughness: 0.85 }),
    memb: std({ map: membraneTex(), color: 0xe6e6e2, roughness: 0.95 }),
    win: std({ map: winAtlasW(), roughness: 0.06, metalness: 0.35, envMapIntensity: 1.4 }),
    cw: std({ map: cwTex(), roughness: 0.06, metalness: 0.4, envMapIntensity: 1.4 }),
    frame: std({ color: 0xa9aeb1, roughness: 0.4, metalness: 0.4 }),
    store: std({ color: 0x323b44, roughness: 0.08, metalness: 0.55, envMapIntensity: 1.3 }),
    soff: std({ color: 0xd9d6cf, roughness: 0.9 }),
    soffD: std({ color: 0x86837d, roughness: 0.95 }),
    door: std({ map: doorTex('#a9aeb1'), roughness: 0.15, metalness: 0.45 }),
    panel: std({ map: panelTex(), color: 0xa9adb2, roughness: 0.45, metalness: 0.45, envMapIntensity: 1.0 }),
    seam: std({ map: seamTex(), roughness: 0.35, metalness: 0.5 }),
    screen: std({ map: screenTex(), roughness: 0.5, metalness: 0.4 }),
    phw: std({ color: 0xd8dadb, roughness: 0.5, metalness: 0.2 }),
    white: std({ color: 0xf4f4f0, roughness: 0.45 }),
    metal: std({ color: 0x9a9ea2, roughness: 0.45, metalness: 0.5 }),
    mpan: std({ color: 0x8b9093, roughness: 0.55, metalness: 0.4 }),
    canopy: std({ color: 0x9a9fa3, roughness: 0.4, metalness: 0.5 }),
    dark: std({ color: 0x1c1d1f, roughness: 0.5, metalness: 0.45 }),
    lampG: std({ color: 0xfff6e0, emissive: 0xfff0c8, emissiveIntensity: 0.5, roughness: 0.2 }),
    cSign: std({ map: letterTex(['Seng-Liang Wang Hall'], 5.2, 0.36, { weight: '500' }), alphaTest: 0.5, roughness: 0.4, ...POFF }),
    pfSign: std({ map: signTex(), roughness: 0.5, ...POFF }),
    num: std({ map: numTex(), roughness: 0.8, ...POFF }),
    conc: std({ map: lightConcTex(), roughness: 0.92, ...POFF }),
    lawn: std({ map: tex('walk/grass-albedo.jpg'), color: 0xb8cc98, roughness: 1 }),
    mulch: std({ map: mulchTex(), roughness: 1, ...POFF }),
    shrub: std({ color: 0x3f5a2a, roughness: 0.9 }),
    shrub2: std({ color: 0x5d7032, roughness: 0.9 }),
    lav: std({ color: 0x7a6c9c, roughness: 0.9 }),
    red: std({ color: 0x8a2a22, roughness: 0.5, metalness: 0.3 }),
    blue: std({ color: 0x2a3e66, roughness: 0.5, metalness: 0.3 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const VB = { store: new Buf(M.store), door: new Buf(M.door) }; // the veil (hidden while the walk-in interior shows)
  const KB = [1 / 2.4384, 1 / 2.4384, 0], KL = 1 / 1.6, KP = [1 / 6, 1 / 6, 0];
  const box = (buf, f, a, b, o0, o1, y0, y1, k = KL) => fBox(buf, f, Math.min(a, b), Math.max(a, b), o0, o1, y0, y1, k);
  const F = (a, b, ring) => stFace(a, b, ring);

  // ---------------------------------------------------------------- facade system
  const DEP = 0.18, RD = 2.3, WW = 2.35, WP = 0.32, WS = 2.6;
  const win = (f, x0, x1, y0, y1, row, rev = true) => {
    if (rev) reveals(B.brick, f, x0, y0, x1, y1, DEP, 0, KB[0]);
    atlasQ(B.win, f, x0, y0, x1, y1, -DEP, R() * 4 | 0, row, 4, 2);
    const m = (x0 + x1) / 2; box(B.frame, f, m - 0.05, m + 0.05, -DEP, -DEP + 0.08, y0, y1, 1);
    box(B.frame, f, x0, x1, -DEP, -DEP + 0.06, y0, y0 + 0.07, 1); box(B.frame, f, x0, x1, -DEP, -DEP + 0.06, y1 - 0.07, y1, 1);
  };
  // storefront bay recessed RD behind the piers: light fascia panel, dark glass, mullions, optional door / sign
  const store = (f, x0, x1, { door = false, sign = false } = {}) => {
    fRevY(B.soffD, f, x0, x1, Y.b0, -0.35, -RD);
    box(B.lime, f, x0, x1, -0.62, -0.5, 3.45, Y.b0);
    fq(B.store, f, x0, 0, x1, 3.25, -RD); fq(B.soffD, f, x0, 3.25, x1, Y.b0, -RD);
    const m = Math.max(2, Math.round((x1 - x0) / 1.6));
    for (let k = 0; k <= m; k++) { const x = x0 + ((x1 - x0) * k) / m; box(B.frame, f, x - 0.045, x + 0.045, -RD, -RD + 0.08, 0, 3.25, 1); }
    box(B.frame, f, x0, x1, -RD, -RD + 0.08, 2.55, 2.63, 1);
    if (door) { const c = (x0 + x1) / 2; texQ(B.door, f, c - 1.0, 0, c + 1.0, 2.55, -RD + 0.03); }
    if (sign) textQuad(B.pfSign, f, (x0 + x1) / 2, 2.6, 3.33, 3.88, -0.49);
  };
  // f face, a..b along it, n bays; kind 'pair' | 'single'; gf 'col' (limestone colonnade) | 'brick' (punched) | 'none'
  const sysFace = (f, a, b, n, kind, gf, { endA = false, endB = false, sign = [], doors = [] } = {}) => {
    const bw = (b - a) / n, cs = Array.from({ length: n }, (_, i) => a + (i + 0.5) * bw);
    const groups = cs.map((c) => (kind === 'pair' ? [[c - WP / 2 - WW, c - WP / 2], [c + WP / 2, c + WP / 2 + WW]] : [[c - WS / 2, c + WS / 2]]));
    const holes = [];
    for (const g of groups) { const g0 = g[0][0], g1 = g[g.length - 1][1]; holes.push([g0, Y.g0, g1, Y.g1], [g0, Y.f0, g1, Y.f1]); }
    holey(B.brick, f, a, b, Y.b1, Y.c0, holes, KB);
    for (const g of groups) {
      const g0 = g[0][0], g1 = g[g.length - 1][1];
      for (const [y0, y1, row] of [[Y.g0, Y.g1, 1], [Y.f0, Y.f1, 0]]) {
        reveals(B.brick, f, g0, y0, g1, y1, DEP, 0, KB[0]);
        for (const [x0, x1] of g) win(f, x0, x1, y0, y1, row, false);
        if (g.length > 1) box(B.frame, f, g[0][1], g[1][0], -DEP, -DEP + 0.12, y0, y1, 1);
      }
      box(B.lime, f, g0 - 0.1, g1 + 0.1, -0.02, 0.08, Y.gs, Y.g0);
      box(B.lime, f, g0 - 0.15, g1 + 0.15, -0.05, 0.06, Y.g1, Y.gh);
      box(B.lime, f, g0 - 0.06, g1 + 0.06, -0.02, 0.06, Y.f0 - 0.12, Y.f0);
      box(B.lime, f, g0 - 0.15, g1 + 0.15, -0.05, 0.06, Y.f1, Y.fl);
    }
    const ea = endA ? 0.12 : 0, eb = endB ? 0.12 : 0;
    box(B.lime, f, a - ea, b + eb, -0.35, 0.12, Y.b0, Y.b1);
    if (gf === 'col') {
      const piers = [];
      for (let i = 0; i <= n; i++) {
        const x = a + i * bw;
        if (i === 0) piers.push([a - (endA ? 0.08 : 0), a + (endA ? 1.5 : 0.65)]);
        else if (i === n) piers.push([b - (endB ? 1.5 : 0.65), b + (endB ? 0.08 : 0)]);
        else piers.push([x - 0.65, x + 0.65]);
      }
      for (const [p0, p1] of piers) { box(B.lime, f, p0, p1, -RD, 0.08, 0, 2.95); box(B.brick, f, p0, p1, -RD, 0.0, 2.95, Y.b0, KB[0]); box(B.lime, f, p0 - 0.03, p1 + 0.03, -RD, 0.11, 2.85, 2.95); }
      for (let i = 0; i < n; i++) store(f, piers[i][1], piers[i + 1][0], { door: doors.includes(i), sign: sign.includes(i) });
    } else if (gf === 'brick') {
      const gh = [];
      groups.forEach((g, i) => { if (doors.includes(i)) { const c = cs[i]; gh.push([c - 1.0, 0, c + 1.0, 2.6, 1]); } else for (const [x0, x1] of g) gh.push([x0, 1.0, x1, 3.4, 0]); });
      holey(B.brick, f, a, b, 0, Y.b0, gh, KB);
      for (const [x0, y0, x1, y1, d] of gh) {
        if (d) { reveals(B.brick, f, x0, y0, x1, y1, 0.2, 0, KB[0]); texQ(B.door, f, x0, y0, x1, y1, -0.2); box(B.lime, f, x0 - 0.2, x1 + 0.2, -0.05, 0.08, y1, y1 + 0.3); }
        else { win(f, x0, x1, y0, y1, 0); box(B.lime, f, x0 - 0.06, x1 + 0.06, -0.02, 0.06, y0 - 0.12, y0); }
      }
    }
  };

  // ---------------------------------------------------------------- brick body
  const fSWse = F([S0, T0], [178, T0], BR), fSWnw = F([204.5, T0], [S1, T0], BR), fNW = F([S1, T0], [S1, T1], BR);
  const fNEa = F([S1, T1], [199.6, T1], BR), fNEb = F([182.6, T1], [151, T1], BR), fSE = F([S0, 321.2], [S0, T0], BR);
  sysFace(fSWse, 0, fSWse.L, 6, 'pair', 'col', { endA: true, doors: [1, 4] });
  sysFace(fSWnw, 0, fSWnw.L, 6, 'pair', 'col', { endB: true, sign: [4], doors: [1, 4] });
  sysFace(fNW, 0, fNW.L, 5, 'single', 'col', { endA: true, endB: true, sign: [0], doors: [2] });
  sysFace(fNEa, 0, fNEa.L, 7, 'pair', 'brick', { endA: true, doors: [3] });
  sysFace(fNEb, 0, fNEb.L, 5, 'pair', 'brick', { doors: [1] });
  sysFace(fSE, 0, fSE.L, 2, 'single', 'col', { endB: true, doors: [0] });
  { // NE barrel bay: brick, curtain wall over floors 2-4, door below; returns
    const f = F([199.6, 341.1], [182.6, 341.1], BR), L = f.L, c0 = 4.0, c1 = 13.0;
    holey(B.brick, f, 0, L, 0, Y.c0, [[c0 - 0.3, 4.55, c1 + 0.3, 17.0], [6.9, 0, 10.1, 3.2]], KB);
    box(B.lime, f, -0.12, L + 0.12, -0.35, 0.12, Y.b0, Y.b1);
    box(B.lime, f, c0 - 0.3, c0, -0.15, 0.08, 4.55, 17.0); box(B.lime, f, c1, c1 + 0.3, -0.15, 0.08, 4.55, 17.0); box(B.lime, f, c0 - 0.3, c1 + 0.3, -0.15, 0.08, 4.55, 5.0);
    fq(B.cw, f, c0, 5.0, c1, 17.0, -0.12, 1 / 2.25, 1 / 4.0, 5.0);
    for (const x of [c0, c0 + 3, c0 + 6, c1]) box(B.frame, f, x - 0.07, x + 0.07, -0.12, 0.02, 5.0, 17.0, 1);
    for (const y of [9.0, 13.0]) box(B.frame, f, c0, c1, -0.12, 0.02, y - 0.07, y + 0.07, 1);
    reveals(B.lime, f, 6.9, 0, 10.1, 3.2, 0.3, 0, KL); texQ(B.door, f, 6.9, 0, 8.5, 2.6, -0.3); texQ(B.door, f, 8.5, 0, 10.1, 2.6, -0.3); fq(B.store, f, 6.9, 2.6, 10.1, 3.2, -0.3);
    box(B.lime, f, 6.5, 10.5, -0.05, 0.1, 3.2, 3.5);
    for (const g of [F([199.6, T1], [199.6, 341.1], BR), F([182.6, 341.1], [182.6, T1], BR)]) { holey(B.brick, g, 0, g.L, 0, Y.c0, [], KB); box(B.lime, g, -0.12, g.L + 0.12, -0.35, 0.12, Y.b0, Y.b1); }
    barrel(B.seam, B.phw, f, 0.15, L - 0.15, 0.1, -6.0, Y.top, 1.5);
  }
  // cornice band + parapet coping round the brick body (not along the silver tower), roof membrane, plinth
  sweep(B.lime, WR(BR), [[0, Y.c0], [0.1, Y.c0], [0.1, 18.1], [0.18, 18.12], [0.18, Y.top], [-0.3, Y.top], [-0.3, 17.9]], KL, KL, (i) => i === 7 || i === 8);
  stFill(B.memb, BR, 17.9, 0.3);
  for (const ring of [BR, TWR, STW]) sweep(B.brick, WR(ring), [[0, -1], [0, 0]], KB[0], KB[0]);

  // ---------------------------------------------------------------- entrance tower, glazed slot, canopy
  {
    const f = F([178, 305.2], [199.5, 305.2], TWR), L = f.L, c0 = 5.4, c1 = 16.1;
    holey(B.brick, f, 0, L, Y.b1, 19.0, [[c0 - 0.3, Y.b1, c1 + 0.3, 17.6]], KB);
    box(B.lime, f, c0 - 0.3, c0, -0.15, 0.08, Y.b1, 17.0); box(B.lime, f, c1, c1 + 0.3, -0.15, 0.08, Y.b1, 17.0);
    box(B.lime, f, c0 - 0.3, c1 + 0.3, -0.15, 0.1, 17.0, 17.6); box(B.lime, f, c0 - 0.3, c1 + 0.3, -0.15, 0.06, Y.b1, 5.0);
    fq(B.cw, f, c0, 5.0, c1, 17.0, -0.12, 1 / 1.783, 1 / 4.0, 5.0);
    const cm = [c0, c0 + (c1 - c0) / 3, c0 + (2 * (c1 - c0)) / 3, c1];
    for (const x of cm) box(B.frame, f, x - 0.08, x + 0.08, -0.12, 0.04, 5.0, 17.0, 1);
    for (const y of [5.0, 9.0, 13.0, 17.0]) box(B.frame, f, c0, c1, -0.12, 0.04, y - 0.08, y + 0.08, 1);
    box(B.lime, f, -0.12, L + 0.12, -0.35, 0.12, Y.b0, Y.b1);
    // ground floor: limestone piers under the mullions, recessed glazed lobby with doors
    const piers = [[-0.08, 1.6], [cm[1] - 0.5, cm[1] + 0.5], [cm[2] - 0.5, cm[2] + 0.5], [L - 1.6, L + 0.08]];
    for (const [p0, p1] of piers) box(B.lime, f, p0, p1, -1.4, 0.08, 0, Y.b0);
    for (let i = 0; i < 3; i++) {
      const x0 = piers[i][1], x1 = piers[i + 1][0];
      // the interior draws its own storefront glass (bays 1-2) and swung door leaves (bay 2) from inside: veiled
      fRevY(B.soff, f, x0, x1, Y.b0, -0.35, -1.4); fq(i === 0 ? B.store : VB.store, f, x0, 0, x1, Y.b0, -1.4);
      const m = Math.max(2, Math.round((x1 - x0) / 1.7)), c = (x0 + x1) / 2;
      for (let k = 0; k <= m; k++) { const x = x0 + ((x1 - x0) * k) / m; if (i === 2 && Math.abs(x - c) < 1.06) continue; box(B.frame, f, x - 0.05, x + 0.05, -1.4, -1.32, 0, Y.b0, 1); }
      box(B.frame, f, x0, x1, -1.4, -1.32, 2.7, 2.8, 1);
      if (i !== 1) texQ(i === 2 ? VB.door : B.door, f, c - 1.0, 0, c + 1.0, 2.7, -1.37);
    }
    // sides: full height where the tower stands proud of the main face, parapet height above the roof behind
    const fA = F([178, 305.2], [178, 317], TWR), fB = F([199.5, 305.2], [199.5, 317], TWR), fBk = F([178, 317], [199.5, 317], TWR);
    holey(B.brick, fA, 0, 2.4, Y.b1, 19.0, [], KB); holey(B.brick, fA, 2.4, fA.L, Y.top - 0.4, 19.0, [], KB);
    box(B.lime, fA, -0.08, 2.4, -0.3, 0.08, 0, Y.b0); box(B.lime, fA, -0.12, 2.4, -0.35, 0.12, Y.b0, Y.b1);
    holey(B.brick, fB, 0, 1.0, Y.b1, 19.0, [], KB); holey(B.brick, fB, 1.0, fB.L, Y.top - 0.4, 19.0, [], KB);
    box(B.lime, fB, -0.08, 1.0, -0.3, 0.08, 0, Y.b1);
    holey(B.brick, fBk, 0, fBk.L, Y.top - 0.4, 19.0, [], KB);
    sweep(B.lime, WR(TWR), [[0, 19.0], [0.14, 19.0], [0.14, TT], [-0.3, TT], [-0.3, 19.3]], KL, KL);
    stFill(B.memb, TWR, 19.3, 0.3);
    barrel(B.seam, B.phw, f, 0.15, L - 0.15, -0.25, -11.6, TT, 2.1, { N: 12 });
  }
  { // glazed slot between the tower and the NW wing
    const f = F([199.5, 306.2], [204.5, 306.2], SLOT), L = f.L;
    fq(B.cw, f, 0, 0, L, 18.9, -0.05, 1 / 2.5, 1 / 4.4, 0.0);
    for (const x of [0, L / 2, L]) box(B.frame, f, x - 0.07, x + 0.07, -0.05, 0.06, 0, 18.9, 1);
    for (const y of [0.05, 2.7, Y.b1, 9.0, 13.0, 17.3, 18.9]) box(B.frame, f, 0, L, -0.05, 0.06, y - 0.07, y + 0.07, 1);
    const g = F([204.5, 306.2], [204.5, T0], SLOT); box(B.lime, g, -0.1, g.L, -0.25, 0.1, 0, 19.1);
    box(B.lime, f, -0.1, L + 0.1, -1.4, 0.12, 18.9, 19.15);
  }
  { // canopy: dark metal slab with a light soffit, "Seng-Liang Wang Hall" on its fascia
    const CR = rr(171.5, 204.8, 302.2, 307.5);
    stBox(B.canopy, 171.5, 204.8, 302.2, 307.5, 4.62, 5.15, 0.5); stFill(B.soff, CR, 4.6, 0.5);
    const f = F([171.5, 302.2], [204.8, 302.2], CR);
    textQuad(B.cSign, f, 184.2 - 171.5, 5.2, 4.71, 5.07, 0.015);
    for (const s of [173, 203.3]) { tube(B.dark, [...((p) => [p[0], 5.15, p[1]])(W(s, 302.6))], [...((p) => [p[0], 8.4, p[1]])(W(s, T0))], 0.03, 5); }
  }

  // ---------------------------------------------------------------- silver tower (SE end) + radome
  {
    const fSEt = F([136, 321.2], [136, 339.9], STW), fNEt = F([136, 339.9], [151, 339.9], STW), fNWt = F([151, 339.9], [151, 321.2], STW), fSWt = F([151, 321.2], [136, 321.2], STW);
    // SE face: stair slot (glass, 0..23), thin slot, limestone base with the door + canopy
    holey(B.panel, fSEt, 3.2, fSEt.L, 3.9, HT, [[16.2, 5.0, 17.1, 22.4]], KP);
    fq(B.cw, fSEt, 0, 0, 3.2, 23.0, -0.08, 1 / 1.6, 1 / 4.4, 0); box(B.panel, fSEt, 0, 3.2, -0.1, 0.02, 23.0, HT, KP[0]);
    for (const y of [0.05, 4.4, 8.8, 13.2, 17.6, 22.0]) box(B.frame, fSEt, 0, 3.2, -0.08, 0.03, y - 0.06, y + 0.06, 1);
    for (const x of [0.05, 1.6, 3.15]) box(B.frame, fSEt, x - 0.05, x + 0.05, -0.08, 0.03, 0, 23.0, 1);
    fq(B.cw, fSEt, 16.2, 5.0, 17.1, 22.4, -0.1, 1 / 0.9, 1 / 4.4, 0); reveals(B.panel, fSEt, 16.2, 5.0, 17.1, 22.4, 0.1, 0, KP[0]);
    holey(B.lime, fSEt, 3.2, fSEt.L, 0, 3.9, [[9.0, 0, 13.0, 3.0]], [KL, KL, 0]);
    reveals(B.lime, fSEt, 9.0, 0, 13.0, 3.0, 0.3, 0, KL); texQ(B.door, fSEt, 9.0, 0, 11.0, 2.5, -0.3); texQ(B.door, fSEt, 11.0, 0, 13.0, 2.5, -0.3); fq(B.store, fSEt, 9.0, 2.5, 13.0, 3.0, -0.3);
    box(B.canopy, fSEt, 8.2, 13.8, 0, 2.4, 3.35, 3.6, 0.5);
    // NE face: metal over a limestone base, service door, louvres
    holey(B.panel, fNEt, 0, fNEt.L, 3.9, HT, [], KP);
    holey(B.lime, fNEt, 0, fNEt.L, 0, 3.9, [[5.5, 0, 7.3, 2.6]], [KL, KL, 0]); reveals(B.lime, fNEt, 5.5, 0, 7.3, 2.6, 0.2, 0, KL); texQ(B.door, fNEt, 5.5, 0, 7.3, 2.6, -0.2);
    for (const [a, b] of [[2, 4.4], [9.5, 12.5]]) fq(B.screen, fNEt, a, 19.5, b, 21.5, 0.03, 1 / 2, 1 / 2, 0);
    // NW face: the strip proud of the brick NE face, metal above the brick roof
    holey(B.panel, fNWt, 0, 1.3, 3.9, HT, [], KP); holey(B.lime, fNWt, 0, 1.3, 0, 3.9, [], [KL, KL, 0]); holey(B.panel, fNWt, 1.3, fNWt.L, Y.top - 0.4, HT, [], KP);
    // SW face: metal above the brick roof, the stair slot wraps the corner
    holey(B.panel, fSWt, 0, 11.8, Y.top - 0.4, HT, [], KP);
    fq(B.cw, fSWt, 11.8, 0, 15.0, 23.0, -0.08, 1 / 1.6, 1 / 4.4, 0); box(B.panel, fSWt, 11.8, 15.0, -0.1, 0.02, 23.0, HT, KP[0]);
    for (const y of [0.05, 4.4, 8.8, 13.2, 17.6, 22.0]) box(B.frame, fSWt, 11.8, 15.0, -0.08, 0.03, y - 0.06, y + 0.06, 1);
    box(B.frame, fSWt, 11.8, 11.9, -0.08, 0.03, 0, 23.0, 1);
    sweep(B.metal, WR(STW), [[0, HT - 0.25], [0.08, HT - 0.25], [0.08, HT + 0.1], [-0.25, HT + 0.1], [-0.25, HT - 0.2]], 1, 1);
    stFill(B.memb, STW, HT - 0.2, 0.3);
    const rp = W(142.6, 327.4);
    vCyl(B.metal, rp[0], rp[1], 1.5, HT - 0.2, HT + 0.7, 14); vCyl(B.dark, rp[0], rp[1], 1.9, HT + 0.7, HT + 0.85, 14);
    sphere(B.white, [rp[0], HT + 3.25, rp[1]], 2.45, 2.65, 10, 20);
    for (const [s, t] of [[147.5, 336], [147.5, 324.5]]) { const p = W(s, t); vCyl(B.metal, p[0], p[1], 0.25, HT - 0.2, HT + 2.6, 8); }
    stBox(B.mpan, 144.5, 149.5, 333.2, 337.8, HT - 0.2, HT + 1.6, 0.5);
  }

  // ---------------------------------------------------------------- roof plant: screened wells, fans, air handlers, lift penthouse
  for (const [s0, s1] of [[160, 188], [197, 228]]) {
    const ring = rr(s0, s1, 316.5, 328);
    ring.forEach((a, i) => { const f = F(a, ring[(i + 1) % 4], ring); fq(B.screen, f, 0, 17.9, f.L, 21.4, 0, 1 / 2, 1 / 2, 0); box(B.metal, f, 0, f.L, -0.12, 0.05, 21.4, 21.55, 1); });
  }
  for (const s of [205.4, 212.8]) { const p = W(s, 323.2); vCyl(B.dark, p[0], p[1], 2.2, 17.9, 20.4, 18); vCyl(B.metal, p[0], p[1], 1.95, 20.4, 20.55, 18); vCyl(B.dark, p[0], p[1], 0.35, 20.55, 20.8, 8); }
  for (const [s0, s1, t0, t1, h] of [[219, 226.5, 318, 326.5, 20.2], [163, 172, 318.5, 325.5, 20.6], [175, 186, 318, 323.5, 20.2], [175, 186, 324.5, 327, 19.6]]) stBox(B.mpan, s0, s1, t0, t1, 17.9, h, 0.5);
  stBox(B.phw, 188, 197, 320, 328, 17.9, 20.8, 0.5); stFill(B.memb, rr(188, 197, 320, 328), 20.81, 0.3);
  for (const [s, t] of [[150.5, 312], [232, 333], [236, 312], [168, 334], [214, 334]]) { const p = W(s, t); vCyl(B.metal, p[0], p[1], 0.18, 17.9, 18.9, 8); vCyl(B.dark, p[0], p[1], 0.26, 18.9, 19.05, 8); }

  // ---------------------------------------------------------------- site (st)
  const Yg = 0.03;
  stFill(B.lawn, CLEAR, 0.008, 0.25);
  stFill(B.conc, rr(124, 246, 300.2, 302.7), Yg, 0.25); // Northwestern Ave sidewalk
  stFill(B.conc, rr(S0, S1, 305.0, T1), Yg - 0.002, 0.25); // plaza walk along the colonnade (and the floor under it)
  stFill(B.conc, rr(171, 205, 302.7, 305.0), Yg, 0.25); // entrance plaza under the canopy
  stFill(B.conc, rr(136, 246, T1, 343.3), Yg - 0.002, 0.25); // NE service walk
  stFill(B.conc, rr(S1, 246, 300.2, 343.3), Yg - 0.002, 0.25); // NW walk
  const cross = [145, 158.5, 213.5, 230];
  for (const s of cross) stFill(B.conc, rr(s - 1.2, s + 1.2, 302.7, 305.0), Yg, 0.25);
  const beds = [[139.6, 143.8], [146.2, 157.3], [159.7, 171], [205, 212.3], [214.7, 228.8], [231.2, 242.4]];
  for (const [a, b] of beds) {
    stFill(B.mulch, rr(a, b, 302.75, 304.95), Yg - 0.006, 0.3);
    shrubs([B.lav, B.lav, B.shrub, B.shrub2], R, [W(a + 0.4, 303.85), W(b - 0.4, 303.85)], 2.0, 0.85, 0.22, 0.42);
  }
  // SE plaza: curved walk from the street to the tower door, door pad, bike racks, foundation beds
  ribbon(B.conc, [[133.1, 300.2], [133.1, 315.5], [133.6, 321.5], [134.8, 326.8], [135.4, 330.2]].map(([s, t]) => W(s, t)), 2.6, Yg, 0.25);
  stFill(B.conc, rr(128.5, 136, 329.5, 342.5), Yg, 0.25);
  stFill(B.mulch, rr(137.3, S0, 309.0, 320.8), Yg - 0.006, 0.3); shrubs([B.shrub, B.shrub2, B.lav], R, [W(138.25, 309.5), W(138.25, 320.3)], 1.6, 0.9, 0.3, 0.5);
  stFill(B.mulch, rr(134.7, 136, 322.2, 329.2), Yg - 0.006, 0.3); shrubs([B.shrub, B.shrub2], R, [W(135.35, 322.6), W(135.35, 328.8)], 1.2, 0.9, 0.3, 0.5);
  bikeRack(B.metal, B.dark, [B.dark, B.red, B.blue, B.metal], R, W(130.2, 335.5), W(130.2, 341.5), 7, 0.55);
  { // "516" monument (limestone slab) at the SE corner, facing the street
    const MR = rr(136.6, 138.0, 303.1, 303.7); stBox(B.lime, 136.6, 138.0, 303.1, 303.7, 0, 2.05, KL); stBox(B.lime, 136.5, 138.1, 303.0, 303.8, 2.05, 2.15, KL);
    const f = F([136.6, 303.1], [138.0, 303.1], MR); textQuad(B.num, f, 0.7, 1.0, 0.65, 1.85, 0.01);
  }
  // lights: tall street lights at the curb, Purdue lanterns on the walk
  const streetLight = (s) => { const p = W(s, 299.0), q = W(s, 297.2); vCyl(B.dark, p[0], p[1], 0.2, 0, 0.5, 10); vCyl(B.dark, p[0], p[1], 0.11, 0.5, 9.4, 10, undefined, 0.08); tube(B.dark, [p[0], 9.2, p[1]], [q[0], 9.5, q[1]], 0.05, 6); rBox(B.dark, q[0], q[1], 0.32, 0.18, Math.atan2(0.7714101, -0.6363383), 9.4, 9.6, 1); rBox(B.lampG, q[0], q[1], 0.26, 0.13, Math.atan2(0.7714101, -0.6363383), 9.36, 9.4, 1); };
  for (const s of [150, 192, 236]) streetLight(s);
  for (const s of [152, 166, 210, 222, 238]) { const p = W(s, 302.5); lantern(B.dark, B.lampG, p[0], p[1], 4.2); }
  const face = Math.atan2(-0.6363383 * -1, -0.7714101); // sitter faces the street (-V)
  for (const s of [163, 218.5, 235]) { const p = W(s, 305.7); bench(B.dark, p[0], p[1], face); }
  for (const s of [160.5, 216.2]) { const p = W(s, 305.5); bin(B.dark, p[0], p[1]); }
  bikeRack(B.metal, B.dark, [B.dark, B.red, B.blue, B.metal], R, W(173.5, 303.2), W(171.5, 303.2), 3, 0.6);
  // trees: OSM street trees + young honey locusts in the beds
  const T = [
    [139.5, 299.4, 'locust', 0.5], [146.1, 299.4, 'locust', 0.5], [134.3, 316.0, 'linden', 0.55], [126.1, 336.2, 'maple', 0.6], [132.3, 341.3, 'linden', 0.55],
    [152, 303.85, 'locust', 0.42], [165, 303.85, 'locust', 0.42], [209.5, 303.85, 'locust', 0.4], [221.8, 303.85, 'locust', 0.42], [237, 303.85, 'locust', 0.42],
    [129.5, 324, 'pear', 0.42],
  ];
  // CSO photo: a continuous row of young street trees in iron grates along the whole Northwestern Ave curb
  for (let s = 153.5; s < 245; s += 7.4) {
    if ([150, 192, 236].some((l) => Math.abs(l - s) < 2.4)) continue;
    T.push([s, 299.4, s % 2 < 1 ? 'linden' : 'locust', 0.5]);
  }
  for (const [s, t] of T.filter(([, t]) => t === 299.4)) {
    stFill(B.dark, rr(s - 0.62, s + 0.62, t - 0.62, t + 0.62), Yg + 0.004, 0.3);
    stFill(B.mulch, rr(s - 0.28, s + 0.28, t - 0.28, t + 0.28), Yg + 0.006, 0.3);
  }
  const trees = buildWalkTrees({ trees: T.map(([s, t, sp, sc]) => { const p = W(s, t); return { x: p[0], z: p[1], sp, scale: sc + R() * 0.06 }; }) });
  trees.name = 'wang_trees';

  // ---------------------------------------------------------------- far LOD
  const L0 = '#d8cfbd', G0 = '#24344a', D0 = '#202428';
  const farA = farTex(6.4, Y.top, '#a8968a', [[0, Y.b1, L0], [Y.gs, Y.g0, L0], [Y.g1, Y.gh, L0], [Y.f1, Y.fl, L0], [Y.c0, Y.top, L0]],
    [[0.65, 5.75, 0, 3.6, D0], [0.65, 2.9, Y.g0, Y.g1, G0], [3.5, 5.75, Y.g0, Y.g1, G0], [0.65, 2.9, Y.f0, Y.f1, G0], [3.5, 5.75, Y.f0, Y.f1, G0]]);
  const FM = {
    farA: std({ map: farA, roughness: 0.9 }), farB: std({ color: 0x84503f, roughness: 0.9 }), farL: std({ color: 0xd8cfbd, roughness: 0.9 }),
    farG: std({ color: 0x2a3d55, roughness: 0.15, metalness: 0.5 }), farM: std({ color: 0xbcc0c4, roughness: 0.35, metalness: 0.5 }),
    farT: std({ color: 0xd9d9d5, roughness: 0.95 }), farS: std({ color: 0x8e9396, roughness: 0.6, metalness: 0.3 }), farW: std({ color: 0xf4f4f0, roughness: 0.5 }),
  };
  const Fb = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  BR.forEach((a, i) => { if (i === 7 || i === 8) return; const f = F(a, BR[(i + 1) % BR.length], BR); fq(Fb.farA, f, 0, 0, f.L, Y.top, 0, 1 / 6.4, 1 / Y.top, 0); });
  stFill(Fb.farT, BR, Y.top, 0.3);
  TWR.forEach((a, i) => { const f = F(a, TWR[(i + 1) % 4], TWR); fq(Fb.farB, f, 0, 0, f.L, TT, 0); });
  { const f = F([178, 305.2], [199.5, 305.2], TWR); fq(Fb.farG, f, 5.4, 5.0, 16.1, 17.0, 0.05); fq(Fb.farL, f, 0, 3.95, f.L, 4.55, 0.05); barrel(Fb.farM, Fb.farM, f, 0.15, f.L - 0.15, -0.25, -11.6, TT, 2.1, { N: 4 }); }
  { const f = F([199.5, 306.2], [204.5, 306.2], SLOT); fq(Fb.farG, f, 0, 0, f.L, 18.9, 0); }
  STW.forEach((a, i) => { const f = F(a, STW[(i + 1) % 4], STW); fq(Fb.farM, f, 0, 0, f.L, HT, 0); });
  { const f = F([136, 321.2], [136, 339.9], STW); fq(Fb.farG, f, 0, 0, 3.2, 23.0, 0.05); }
  stFill(Fb.farT, STW, HT, 0.3);
  { const rp = W(142.6, 327.4); sphere(Fb.farW, [rp[0], HT + 3.25, rp[1]], 2.45, 2.65, 4, 8); }
  for (const [s0, s1] of [[160, 188], [197, 228]]) stBox(Fb.farS, s0, s1, 316.5, 328, 17.9, 21.4, 0.5);
  stBox(Fb.farW, 188, 197, 320, 328, 17.9, 20.8, 0.5);
  stBox(Fb.farB, 182.6, 199.6, T1, 341.1, 0, Y.top, 0.5);

  // ---------------------------------------------------------------- assemble
  const near = new Group(), far = new Group();
  for (const b of Object.values(B)) if (b.p.length) near.add(b.mesh());
  const veil = new Group(); veil.name = 'wang-veil';
  for (const b of Object.values(VB)) if (b.p.length) veil.add(b.mesh());
  near.add(veil);
  const INT = wangInterior();
  for (const b of Object.values(Fb)) if (b.p.length) far.add(b.mesh());
  far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => { trees.update?.(camera); });
  group.add(near, far, pump, trees);
  const tris = sumTris(B) + sumTris(VB), trisFar = sumTris(Fb);
  const solids = [...[CUT, STW].map(WR), ...INT.solids];
  const clear = [WR(CLEAR)];
  const vp = W(222, 301.4), tg = W(189, 307);
  return {
    id: ID, group, solids, clear,
    boxes: INT.boxes, interiorBoxes: INT.interiorBoxes, lights: INT.lights, navOpen: INT.navOpen, interior: INT.interior,
    update() { veil.visible = !INT.interior.built?.visible; INT.interior.tod(); },
    stats: { tris, trisFar, draws: near.children.length - 1 + veil.children.length, drawsFar: far.children.length, trees: T.length },
    view: { x: vp[0], z: vp[1], yaw: Math.atan2(-(tg[0] - vp[0]), -(tg[1] - vp[1])) },
  };
}
