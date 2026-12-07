// Delon and Elizabeth Hampton Hall of Civil Engineering, Purdue (OSM way/117146495), generated in code. Team alt/academic-eng.
// build(G, zone) -> { id, group, solids, clear, update, stats, view }.
// Frame: st (s along U = NW, t along V = NE; see lib/alt-academic-eng-phys-kit.js), the same frame as phys.js and frny.js.
// The 1951-52 building and its 1964/1988/1990 additions:
// - an L of 4 storeys (SW bar on the Stadium Mall, SE wing) in red-brown brick with limestone trim: pairs of light aluminium
//   windows in limestone surrounds on a ~5.9 m module, floors 1 and 2 in one tall surround with a recessed ribbed-brick spandrel,
//   limestone water table, sill band, top band and cornice, red clay tile hips round a flat top;
// - the main entrance on the SW face: a 12 m limestone frame of five tall glazed bays (two pairs of doors), ribbed aluminium
//   panels with scalloped civil-works relief plaques and top windows, sconces on the piers, wide steps with cheek blocks, rails
//   and post lamps; "DELON AND ELIZABETH HAMPTON HALL" letters beside it;
// - 2-bay glazed entrances in limestone frames at s 252 / 325 (SW) and on the NE side;
// - the taller flat-roofed lab block behind (21 m, punched windows, penthouses), the hip-roofed NW end block, the one-storey
//   lab/shop block round the open courtyard.
// References: reference/alt/hamp/ (Flickr: artistmac CC BY-SA 2.0; BoilerMap, bellanox, John Feister, janedsh all rights
// reserved = needs-clearance), massing from OSM + DSM; see docs/alt/academic-eng/hamp.md.
import { Group } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, std, tex, rng } from './lib/common.js';
import { fq, fBox, tube, vCyl, lodPump, sumTris } from './lib/g7-extras-kit.js';
import {
  W, WR, stFace, stBox, stFill, holey, atlasQ, texQ, sweep, hipRoof, hipCaps, doorTex, farTex, mulchTex, membraneTex,
  lantern, bench, bin, bikeRack, shrubs, lightConcTex,
} from './lib/alt-academic-eng-phys-kit.js';
import { alWinAtlas, ribPanelTex, ribPanelNormal, letterTex, ribBrickTex, glassReflTex } from './lib/alt-academic-eng-hamp-kit.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/hamp.json';

const ID = 'hamp', FAR = 250;
const rr = (s0, s1, t0, t1) => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
// 4-storey L (SW bar + SE wing) with the main entrance bump
const LW = [[242, 134.2], [278.5, 134.2], [278.5, 133.25], [297.9, 133.25], [297.9, 134.2], [334.4, 134.2], [334.4, 157.1], [261.6, 157.1], [261.6, 190.9], [242, 190.9]];
// 21 m lab block, NW end block, one-storey block
const NWB = [[297.3, 157.1], [334.4, 157.1], [334.4, 184.3], [333.8, 184.3], [333.8, 190.6], [315, 190.6], [315, 184.3], [297.3, 184.3]];
const NWE = rr(334.4, 353.1, 146.7, 175.3);
const LOW = [[275.9, 157.1], [297.3, 157.1], [297.3, 185.6], [294.6, 185.6], [294.6, 196.2], [279, 196.1], [279, 185.5], [272.9, 185.4], [272.9, 164.4], [274.9, 161.6], [275.9, 159.1]];
const EV = 16.2, EV_NWE = 15.6, T_NWB = 21, T_LOW = 7.2;
const C = W(298, 162);
// clear zone: lawn and walks are drawn here; kept south of z = -388 (ARMS owns the cycleway strip to the NW)
const CLEAR = [[234, 126.0], [356.5, 126.0], [356.5, 173.5], [340.5, 191.5], [296, 197.6], [234, 197.6]];

export async function build(G, zone) {
  const R = rng(1952);
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const brickMap = tex('walk/walc/brick-hifi.jpg'), brickN = tex('walk/walc/brick-n.jpg', { srgb: false });
  const tileMap = tex('walk/walc/roof-tile.jpg'), tileN = tex('walk/walc/roof-tile-n.jpg', { srgb: false });
  const M = {
    brick: std({ map: brickMap, normalMap: brickN, color: 0xae6e5e, roughness: 0.92 }),
    brick3: std({ map: brickMap, normalMap: brickN, color: 0xa47264, roughness: 0.92 }),
    lime: (() => { const m = tex('walk/walc/limestone-hifi.jpg'); return std({ map: m, color: 0xfbe8c4, emissive: 0x3a2c16, emissiveMap: m, roughness: 0.85 }); })(), // warm buff lift (photo piers read cream-buff, not olive)
    tile: std({ map: tileMap, normalMap: tileN, normalScale: { x: 1.3, y: 1.3 }, color: 0xf0ae94, roughness: 0.8 }),
    cap: std({ map: tileMap, color: 0xd09a80, roughness: 0.8 }),
    memb: std({ map: membraneTex(), roughness: 0.95 }),
    win: std({ map: alWinAtlas(), roughness: 0.08, metalness: 0.3, envMapIntensity: 1.5 }),
    rib: std({ map: ribBrickTex(), roughness: 0.9 }),
    panel: std({ map: ribPanelTex(), normalMap: ribPanelNormal(), normalScale: { x: 1.4, y: 1.4 }, roughness: 0.5, metalness: 0.15 }),
    letters: std({ map: letterTex(['DELON AND ELIZABETH', 'HAMPTON HALL'], 3.2, 0.62), alphaTest: 0.5, roughness: 0.4, metalness: 0.4, ...POFF }),
    door: std({ map: doorTex('#eef0ec'), roughness: 0.15, metalness: 0.3 }),
    glass: std({ map: glassReflTex(), color: 0x8a949c, roughness: 0.05, metalness: 0.3, envMapIntensity: 1.6 }), // dark storefront glass: low albedo, strong sky reflection (coordinator r6)
    alu: std({ color: 0xffffff, roughness: 0.55, metalness: 0.0 }), // white / clear anodised aluminium
    metal: std({ color: 0xa3a6a8, roughness: 0.5, metalness: 0.5 }),
    mpan: std({ color: 0x8e9194, roughness: 0.55, metalness: 0.4 }),
    dark: std({ color: 0x1c1d1f, roughness: 0.5, metalness: 0.45 }),
    lampG: std({ color: 0xfff6e0, emissive: 0xfff0c8, emissiveIntensity: 0.5, roughness: 0.2 }),
    conc: std({ map: lightConcTex(), roughness: 0.92, ...POFF }),
    pav: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xd8b8a8, roughness: 0.95, ...POFF }),
    lawn: std({ map: tex('walk/grass-albedo.jpg'), color: 0xb8cc98, roughness: 1 }),
    mulch: std({ map: mulchTex(), roughness: 1, ...POFF }),
    shrub: std({ color: 0x3f5a2a, roughness: 0.9 }),
    shrub2: std({ color: 0x5d7032, roughness: 0.9 }),
    yew: std({ color: 0x2c4022, roughness: 0.9 }),
    red: std({ color: 0x8a2a22, roughness: 0.5, metalness: 0.3 }),
    blue: std({ color: 0x2a3e66, roughness: 0.5, metalness: 0.3 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const KB = [1 / 2.4384, 1 / 2.4384, 0], KL = 1 / 1.6;
  const box = (buf, f, a, b, o0, o1, y0, y1, k = KL) => fBox(buf, f, Math.min(a, b), Math.max(a, b), o0, o1, y0, y1, k);
  const faces = (ring) => ring.map((a, i) => stFace(a, ring[(i + 1) % ring.length], ring));
  const band = (buf, f, a, b, o0, o1, y0, y1, cuts = [], k = KL) => {
    let x = a; for (const [c0, c1] of [...cuts].sort((p, q) => p[0] - q[0])) { if (c0 > x) fBox(buf, f, x, c0, o0, o1, y0, y1, k); x = Math.max(x, c1); }
    if (b > x) fBox(buf, f, x, b, o0, o1, y0, y1, k);
  };

  // ---------------------------------------------------------------- facade system (4-storey parts)
  const SR = 0.16, DEP = 0.13;
  const rowsOf = (ev) => [[0.7, 2.5, 1], [3.9, 10.4, -1], [11.4, ev - 2.4, 1]];
  // window in a limestone surround; row -1 = floors 1+2 in one surround with the ribbed brick spandrel
  const winU = (f, x0, x1, y0, y1, row) => {
    box(B.lime, f, x0 - SR, x0, -DEP, 0.05, y0 - SR, y1 + SR);
    box(B.lime, f, x1, x1 + SR, -DEP, 0.05, y0 - SR, y1 + SR);
    box(B.lime, f, x0, x1, -DEP, 0.05, y1, y1 + SR);
    box(B.lime, f, x0 - 0.05, x1 + 0.05, -DEP, 0.1, y0 - SR, y0);
    if (row === -1) {
      atlasQ(B.win, f, x0, 3.9, x1, 6.4, -DEP, R() * 4 | 0, 0, 4, 2);
      texQ(B.rib, f, x0, 6.4, x1, 7.9, -DEP - 0.03);
      for (const y of [6.4, 7.9]) box(B.alu, f, x0, x1, -DEP - 0.03, -DEP + 0.02, y - 0.04, y + 0.04, 1);
      atlasQ(B.win, f, x0, 7.9, x1, 10.4, -DEP, R() * 4 | 0, 0, 4, 2);
    } else atlasQ(B.win, f, x0, y0, x1, y1, -DEP, R() * 4 | 0, row, 4, 2);
  };
  const pairsIn = (a, b) => { const n = Math.max(1, Math.round((b - a) / 5.9)), bw = (b - a) / n; return Array.from({ length: n }, (_, i) => a + (i + 0.5) * bw); };
  const sconce = (f, s, y, o = 0) => { box(B.alu, f, s - 0.13, s + 0.13, o, o + 0.08, y - 0.3, y + 0.3, 1); const p = f.P(s, 0, o + 0.2); vCyl(B.lampG, p[0], p[2], 0.11, y - 0.26, y + 0.26, 10); vCyl(B.alu, p[0], p[2], 0.125, y + 0.26, y + 0.32, 10); vCyl(B.alu, p[0], p[2], 0.125, y - 0.32, y - 0.26, 10); };
  // colliders for the outside landings, treads and cheek blocks (y relative to the module base; the room-kit ground floor is at 0.8)
  const steps = [];
  const col = (f, a, b, o0, o1, y1) => steps.push({ poly: [f.P(a, 0, o0), f.P(b, 0, o0), f.P(b, 0, o1), f.P(a, 0, o1)].map((p) => [p[0], p[2]]), baseY: -0.4, topY: y1, surface: 'concrete', noProxy: true });
  const rail = (f, s, pts) => { for (let i = 0; i + 1 < pts.length; i++) tube(B.alu, f.P(s, pts[i][1] + 0.9, pts[i][0]), f.P(s, pts[i + 1][1] + 0.9, pts[i + 1][0]), 0.025, 6); for (const [o, y] of pts) tube(B.alu, f.P(s, y, o), f.P(s, y + 0.9, o), 0.022, 5); };
  // 2-bay glazed entrance in a limestone frame centred at c (landing 0.8, frame top 11.25), steps out to depth `out`
  const ent2 = (f, c, out = 3.8) => {
    for (const sg of [-1, 1]) box(B.lime, f, c + sg * 1.9, c + sg * 2.3, -0.32, 0.1, 0, 11.25);
    box(B.lime, f, c - 2.3, c + 2.3, -0.32, 0.1, 10.85, 11.25);
    box(B.lime, f, c - 0.18, c + 0.18, -0.32, 0.04, 0.8, 10.85);
    for (const [s0, s1] of [[c - 1.9, c - 0.18], [c + 0.18, c + 1.9]]) {
      texQ(B.door, f, s0, 0.8, s1, 3.4, -0.3);
      fq(B.glass, f, s0, 3.4, s1, 10.85, -0.3, 1 / 8, 1 / 11);
      for (const y of [3.4, 5.4, 7.4, 9.3]) box(B.alu, f, s0, s1, -0.3, -0.25, y - 0.045, y + 0.045, 1);
      const m = (s0 + s1) / 2; box(B.alu, f, m - 0.04, m + 0.04, -0.3, -0.25, 3.4, 10.85, 1);
      for (const s of [s0, s1]) box(B.alu, f, s - 0.05, s + 0.05, -0.3, -0.24, 0.8, 10.85, 1);
    }
    for (const sg of [-1, 1]) sconce(f, c + sg * 2.85, 4.1);
    // landing + 5 risers, cheek walls, rails
    const land = out - 2.4;
    box(B.lime, f, c - 2.05, c + 2.05, -0.32, land, 0, 0.8);
    for (let k = 1; k <= 4; k++) box(B.lime, f, c - 2.05, c + 2.05, land, land + (5 - k) * 0.48, 0, 0.16 * k);
    for (const sg of [-1, 1]) { box(B.lime, f, c + sg * 2.05, c + sg * 2.45, 0, out, 0, 0.95); box(B.lime, f, c + sg * 2.0, c + sg * 2.5, 0, out + 0.05, 0.95, 1.05); }
    for (const s of [c - 1.45, c, c + 1.45]) rail(f, s, [[0.3, 0.8], [land, 0.8], [out - 0.15, 0.05]]);
    col(f, c - 2.05, c + 2.05, -0.32, land, 0.8);
    for (let k = 1; k <= 4; k++) col(f, c - 2.05, c + 2.05, land + (4 - k) * 0.48, land + (5 - k) * 0.48, 0.16 * k);
    for (const sg of [-1, 1]) col(f, c + sg * 2.05, c + sg * 2.45, 0, out, 1.05);
  };
  // segs [[a, b, y0, kind, c?]]: 'p' pairs, 'e' 2-bay entrance (F3 pair above), 'b' plain brick
  const sysFace = (f, segs, ev = EV) => {
    const rows = rowsOf(ev), L = f.L;
    for (const [a, b, y0, kind] of segs) {
      const holes = [], wins = [], cuts = [];
      const cs = kind === 'p' ? pairsIn(a, b) : kind === 'e' ? [(a + b) / 2] : [];
      for (const c of cs) for (const d of [-1.05, 1.05]) {
        const x0 = c + d - 0.75, x1 = c + d + 0.75;
        for (const r of rows) if ((kind === 'p' || r[0] > 11) && r[0] - SR >= y0 + 0.2) { holes.push([x0 - SR, r[0] - SR, x1 + SR, r[1] + SR]); wins.push([x0, x1, r[0], r[1], r[2]]); }
      }
      if (kind === 'e') { const c = cs[0]; holes.push([c - 2.3, y0, c + 2.3, 11.25]); cuts.push([c - 2.3, c + 2.3]); }
      holey(B.brick, f, a, b, y0, ev - 0.6, holes, KB);
      for (const w of wins) winU(f, ...w);
      if (kind === 'e') ent2(f, cs[0]);
      const ea = a < 0.01 ? 0.08 : 0, eb = b > L - 0.01 ? 0.08 : 0;
      for (const [y0b, y1b, o1] of [[3.0, 3.25, 0.1], [11.0, 11.25, 0.1], [ev - 1.6, ev - 1.35, 0.07]]) if (y0b >= y0 - 0.01) band(B.lime, f, a - ea, b + eb, -0.1, o1, y0b, y1b, y0b > 11.1 ? [] : cuts);
    }
  };

  // ---------------------------------------------------------------- 4-storey L
  const LF = faces(LW);
  sysFace(LF[0], [[0, 7.4, 0, 'p'], [7.4, 12.6, 0, 'e'], [12.6, LF[0].L, 0, 'p']]);
  sysFace(LF[1], [[0, LF[1].L, 0, 'b']]);
  sysFace(LF[3], [[0, LF[3].L, 0, 'b']]);
  sysFace(LF[4], [[0, 24.6, 0, 'p'], [24.6, 29.6, 0, 'e'], [29.6, LF[4].L, 0, 'p']]);
  sysFace(LF[5], [[0, 12.5, 0, 'p']]);
  sysFace(LF[6], [[37.1, 58.5, T_LOW, 'p'], [58.5, LF[6].L, 0, 'p']]);
  sysFace(LF[7], [[0, LF[7].L, 0, 'p']]);
  sysFace(LF[8], [[0, 7.3, 0, 'p'], [7.3, 11.9, 0, 'e'], [11.9, LF[8].L, 0, 'p']]);
  sysFace(LF[9], [[0, LF[9].L, 0, 'p']]);
  { // main entrance: 12 m limestone frame of five bays over ground + floors 1-2 (head at the floor-3 sill band, as in the night
    // photo), floor-3 window pairs above it; on the bump front (p = s - 278.5; from outside +p runs to the left)
    const f = LF[2], L = f.L, c = 9.7, F0 = c - 6, F1 = c + 6, top = 11.25, LAND = 0.8, rows = rowsOf(EV);
    const w3 = [c - 2.95, c + 2.95].flatMap((pc) => [-1.05, 1.05].map((d) => [pc + d - 0.75, pc + d + 0.75]));
    holey(B.brick, f, 0, L, 0, EV - 0.6, [[F0, 0, F1, top], ...w3.map(([x0, x1]) => [x0 - SR, rows[2][0] - SR, x1 + SR, rows[2][1] + SR])], KB);
    for (const [x0, x1] of w3) winU(f, x0, x1, rows[2][0], rows[2][1], 1);
    band(B.lime, f, -0.08, L + 0.08, -0.1, 0.1, 3.0, 3.25, [[F0, F1]]);
    band(B.lime, f, -0.08, L + 0.08, -0.1, 0.1, 11.0, 11.25, [[F0, F1]]);
    band(B.lime, f, -0.08, L + 0.08, -0.1, 0.07, EV - 1.6, EV - 1.35);
    // frame: outer stones 0.6, head, four piers 0.45
    box(B.lime, f, F0, F0 + 0.6, -0.35, 0.16, 0, top + 0.1); box(B.lime, f, F1 - 0.6, F1, -0.35, 0.16, 0, top + 0.1);
    box(B.lime, f, F0, F1, -0.35, 0.16, top - 0.5, top + 0.1);
    const bw = (F1 - F0 - 1.2 - 4 * 0.45) / 5, bays = Array.from({ length: 5 }, (_, i) => F0 + 0.6 + i * (bw + 0.45));
    for (let i = 1; i < 5; i++) { const s = bays[i] - 0.45; box(B.lime, f, s, s + 0.45, -0.35, 0.08, LAND, top - 0.5); sconce(f, s + 0.225, 4.55, 0.08); }
    const o = -0.3, H = top - 0.5;
    bays.forEach((s0, i) => {
      const s1 = s0 + bw, m = (s0 + s1) / 2, door = i === 0 || i === 4;
      if (door) texQ(B.door, f, s0, LAND, s1, 3.55, o); else fq(B.glass, f, s0, LAND, s1, 3.55, o, 1 / 8, 1 / 8);
      fq(B.glass, f, s0, 3.55, s1, 6.55, o, 1 / 8, 1 / 8);
      for (const y of [3.55, 4.2, 6.1, 6.55]) box(B.alu, f, s0, s1, o, o + 0.08, y - 0.07, y + 0.07, 1);
      box(B.alu, f, m - 0.06, m + 0.06, o, o + 0.08, door ? 3.55 : LAND, 6.55, 1);
      if (!door) box(B.alu, f, s0, s1, o, o + 0.07, LAND, LAND + 0.12, 1);
      for (const s of [s0, s1]) box(B.alu, f, s - 0.09, s + 0.09, o, o + 0.09, LAND, H, 1);
      // ribbed aluminium panel with its relief plaque (cell i of 5; flipped because +p runs right-to-left from outside)
      B.panel.q(f.P(s0, 6.6, o), f.P(s1, 6.6, o), f.P(s1, 8.6, o), f.P(s0, 8.6, o), 1, 1, [[(5 - i) / 5, 0], [(4 - i) / 5, 0], [(4 - i) / 5, 1], [(5 - i) / 5, 1]]);
      box(B.alu, f, s0, s1, o, o + 0.07, 8.6, 8.75, 1);
      atlasQ(B.win, f, s0, 8.75, s1, H, o, R() * 4 | 0, 0, 4, 2);
    });
    // "DELON AND ELIZABETH / HAMPTON HALL" to the right of the frame (lower p), about 5 m up
    texQ(B.letters, f, 0.3, 5.25, 3.5, 5.87, 0.02, true);
    // landing (0.8, level with the room-kit ground floor), 6 risers to the walk, cheek blocks, rails, post lamps
    const S0 = F0 - 1.5, S1 = F1 + 1.5, LD = 1.85;
    box(B.lime, f, S0, S1, -0.35, LD, 0, LAND);
    for (let k = 1; k <= 5; k++) box(B.lime, f, S0, S1, LD, LD + (6 - k) * 0.47, 0, (LAND * k) / 6);
    col(f, S0, S1, -0.35, LD, LAND);
    for (let k = 1; k <= 5; k++) col(f, S0, S1, LD + (5 - k) * 0.47, LD + (6 - k) * 0.47, (LAND * k) / 6);
    const out = LD + 6 * 0.47 - 0.47;
    // stone cheek walls: full height beside the landing, stepping down with the risers to a low block at the walk, capped;
    // the tall square aluminium bollard lamps stand on the walk just outside them (photo)
    for (const [a, b, sg] of [[S0 - 0.9, S0, -1], [S1, S1 + 0.9, 1]]) {
      box(B.lime, f, a, b, -0.35, LD, 0, LAND + 0.45); box(B.lime, f, a - 0.05, b + 0.05, -0.35, LD + 0.05, LAND + 0.45, LAND + 0.55);
      col(f, a, b, -0.35, LD, LAND + 0.55);
      for (let k = 0; k < 5; k++) {
        const o0 = LD + k * 0.47, o1 = o0 + 0.47, hy = Math.max(0.6, LAND + 0.45 - (k + 1) * 0.17);
        box(B.lime, f, a, b, o0, o1 + (k === 4 ? 0.3 : 0), 0, hy); box(B.lime, f, a - 0.05, b + 0.05, o0, o1 + (k === 4 ? 0.35 : 0.05), hy, hy + 0.1);
        col(f, a, b, o0, o1 + (k === 4 ? 0.3 : 0), hy + 0.1);
      }
      const lp = (sg < 0 ? a : b) + sg * 0.55, oo = out - 0.2, H2 = 2.65;
      box(B.alu, f, lp - 0.13, lp + 0.13, oo - 0.13, oo + 0.13, 0, H2, 1);
      box(B.lampG, f, lp - 0.135, lp + 0.135, oo - 0.135, oo + 0.135, H2 - 0.75, H2 - 0.15, 1);
      box(B.alu, f, lp - 0.16, lp + 0.16, oo - 0.16, oo + 0.16, H2, H2 + 0.07, 1); box(B.alu, f, lp - 0.16, lp + 0.16, oo - 0.16, oo + 0.16, 0, 0.12, 1);
    }
    for (const s of [bays[0] + bw / 2, bays[1] + bw / 2 + 0.6, bays[3] + bw / 2 - 0.6, bays[4] + bw / 2]) rail(f, s, [[0.4, LAND], [LD, LAND], [out, 0.05]]);
  }
  // cornice (limestone), roofs
  const LWw = WR(LW);
  sweep(B.lime, LWw, [[0, EV - 0.6], [0.1, EV - 0.6], [0.1, EV - 0.42], [0.3, EV - 0.3], [0.5, EV - 0.25], [0.5, EV], [0.42, EV]], KL, KL);
  const RO = [
    { s0: 242, s1: 334.4, t0: 134.2, t1: 157.1 },
    { s0: 242, s1: 261.6, t0: 134.2, t1: 190.9 },
  ].map((r) => ({ eave: EV, ov: 0.45, pitch: 24, topY: 19.2, ...r }));
  const RN = { s0: 334.4, s1: 353.1, t0: 146.7, t1: 175.3, eave: EV_NWE, ov: 0.45, pitch: 24, topY: 18.5 };
  const roofs = [...RO, RN].map((r) => hipRoof(B.tile, B.memb, r));
  hipCaps(B.cap, roofs, 0.13);
  stFill(B.tile, rr(278.05, 298.35, 132.8, 133.8), EV - 0.02, 0.25); // over the bump, between cornice and eave

  // ---------------------------------------------------------------- NW end block (4 storeys, lower hip)
  const NF = faces(NWE);
  sysFace(NF[0], [[0, NF[0].L, 0, 'p']], EV_NWE);
  sysFace(NF[1], [[0, NF[1].L, 0, 'p']], EV_NWE);
  sysFace(NF[2], [[0, NF[2].L, 0, 'p']], EV_NWE);
  sweep(B.lime, WR(NWE), [[0, EV_NWE - 0.6], [0.1, EV_NWE - 0.6], [0.1, EV_NWE - 0.42], [0.3, EV_NWE - 0.3], [0.5, EV_NWE - 0.25], [0.5, EV_NWE], [0.42, EV_NWE]], KL, KL, (i) => i === 3);

  // ---------------------------------------------------------------- 21 m lab block + one-storey block (punched windows)
  const punch = (buf, f, segs, top, rows, { col = 3.1, ents = [] } = {}) => {
    for (const [a, b, y0] of segs) {
      const n = Math.max(1, Math.round((b - a) / col)), bw = (b - a) / n, holes = [];
      for (let i = 0; i < n; i++) { const c = a + (i + 0.5) * bw; if (ents.some((e) => Math.abs(c - e) < 3.2)) continue; for (const [r0, r1, row] of rows) if (r0 >= y0 + 0.4 && r1 <= top - 0.6) holes.push([c - 0.75, r0, c + 0.75, r1, row]); }
      const eh = ents.filter((e) => e > a && e < b).map((e) => [e - 2.3, y0, e + 2.3, 11.25]);
      holey(buf, f, a, b, y0, top, [...holes, ...eh], KB);
      for (const [x0, r0, x1, r1, row] of holes) {
        box(B.lime, f, x0 - 0.06, x0, -0.15, 0, r0, r1); box(B.lime, f, x1, x1 + 0.06, -0.15, 0, r0, r1); box(B.lime, f, x0, x1, -0.15, 0, r1 - 0.06, r1);
        atlasQ(B.win, f, x0, r0, x1, r1 - 0.06, -0.15, R() * 4 | 0, row, 4, 2);
        box(B.lime, f, x0 - 0.08, x1 + 0.08, -0.15, 0.08, r0 - 0.1, r0, KL);
      }
      for (const e of ents.filter((v) => v > a && v < b)) ent2(f, e);
      if (y0 < 3.3 && top > 8) band(B.lime, f, a - 0.06, b + 0.06, -0.1, 0.08, 3.4, 3.62, ents.map((e) => [e - 2.3, e + 2.3]));
      fBox(B.lime, f, a - 0.08, b + 0.08, -0.1, 0.12, top - 0.35, top + 0.08, KL);
    }
  };
  const RB = [[1.0, 2.9, 1], [4.9, 7.4, 0], [8.8, 11.3, 0], [12.8, 15.3, 0], [16.7, 19.2, 1]];
  const BF = faces(NWB);
  punch(B.brick3, BF[0], [[0, BF[0].L, EV]], T_NWB, RB);
  punch(B.brick3, BF[1], [[0, 18.2, EV_NWE + 2.6], [18.2, BF[1].L, 0]], T_NWB, RB);
  punch(B.brick3, BF[2], [[0, BF[2].L, 0]], T_NWB, []);
  punch(B.brick3, BF[3], [[0, BF[3].L, 0]], T_NWB, RB, { col: 3.15 });
  punch(B.brick3, BF[4], [[0, BF[4].L, 0]], T_NWB, RB, { ents: [8.8] });
  punch(B.brick3, BF[5], [[0, BF[5].L, 0]], T_NWB, RB, { col: 3.15 });
  punch(B.brick3, BF[6], [[0, BF[6].L, 0]], T_NWB, RB);
  punch(B.brick3, BF[7], [[0, BF[7].L, T_LOW]], T_NWB, RB);
  stFill(B.memb, NWB, T_NWB - 0.3, 0.3);
  const RL = [[1.0, 2.7, 1], [4.0, 6.2, 1]];
  const OW = faces(LOW);
  for (const i of [3, 4, 5, 6, 7, 8, 9, 10]) punch(B.brick3, OW[i], [[0, OW[i].L, 0]], T_LOW, OW[i].L > 3 ? RL : [], { col: 3.3 });
  punch(B.brick3, OW[1], [[27.2, OW[1].L, 0]], T_LOW, []);
  punch(B.brick3, OW[2], [[0, OW[2].L, 0]], T_LOW, []);
  stFill(B.memb, LOW, T_LOW - 0.3, 0.3);
  // penthouses, rooftop units, stacks
  for (const [s0, s1, t0, t1, y0, y1, mat] of [[302, 313, 161, 173, T_NWB - 0.3, 25, 'brick3'], [320, 333, 150, 160, 18.8, 24.6, 'brick3'], [280, 287, 165, 172, T_LOW - 0.3, 9.2, 'mpan'], [288.5, 293, 176, 183, T_LOW - 0.3, 8.8, 'mpan'], [318, 326, 170, 178, T_NWB - 0.3, 23.2, 'mpan']]) {
    stBox(B[mat], s0, s1, t0, t1, y0, y1, mat === 'mpan' ? 0.5 : KB[0]);
    stBox(mat === 'mpan' ? B.dark : B.lime, s0 - 0.1, s1 + 0.1, t0 - 0.1, t1 + 0.1, y1, y1 + 0.18, KL); stFill(B.memb, rr(s0, s1, t0, t1), y1 + 0.19, 0.3);
  }
  for (const [s, t, y] of [[300, 178, T_NWB], [329, 181, T_NWB], [310, 180, T_NWB], [285, 190, T_LOW]]) { const p = W(s, t); vCyl(B.metal, p[0], p[1], 0.3, y - 0.4, y + 2.6, 10); vCyl(B.dark, p[0], p[1], 0.33, y + 2.6, y + 2.75, 10); }

  // plinth below grade so sloped ground never opens a gap under the walls
  for (const ring of [LW, NWB, NWE, LOW]) sweep(B.brick, WR(ring), [[0, -1], [0, 0]], KB[0], KB[0]);

  // ---------------------------------------------------------------- site (st)
  const Y = 0.03;
  stFill(B.lawn, CLEAR, 0.008, 0.25);
  stFill(B.conc, rr(234, 356.5, 126.0, 128.6), Y, 0.25); // Stadium Mall side walk
  stFill(B.pav, rr(278.5, 297.9, 128.6, 129.4), Y, 0.4); // paver apron at the foot of the main steps
  for (const s of [252, 324.7]) stFill(B.conc, rr(s - 1.6, s + 1.6, 128.6, 130.45), Y + 0.004, 0.25);
  stFill(B.conc, rr(234, 259.3, 194.2, 196.6), Y, 0.25); // NE footway
  stFill(B.conc, rr(250.4, 253.6, 190.9, 194.2), Y + 0.004, 0.25);
  stFill(B.conc, rr(323.1, 326.1, 194.4, 197.4), Y + 0.004, 0.25);
  stFill(B.conc, rr(259.3, 279, 194.2, 196.6), Y, 0.25); // along the courtyard mouth to the low block
  stFill(B.conc, rr(265.6, 268.6, 160, 194.2), Y, 0.25); // courtyard walk
  stFill(B.conc, [[261.6, 157.1], [275.9, 157.1], [275.9, 159.1], [274.9, 161.6], [272.9, 164.4], [261.6, 164.4]], Y - 0.004, 0.25); // service court
  // foundation beds + shrubs
  const bed = (s0, s1, t0, t1) => stFill(B.mulch, rr(s0, s1, t0, t1), Y - 0.006, 0.3);
  for (const [a, b] of [[242.6, 249.6], [254.6, 278.3], [298.1, 322.0], [327.6, 334.2]]) { bed(a, b, 132.9, 134.2); shrubs([B.yew, B.shrub, B.shrub2], R, [W(a + 0.5, 133.5), W(b - 0.5, 133.5)], 1.2, 1.0, 0.4, 0.65); }
  for (const [a, b] of [[135, 162], [164, 190.3]]) { stFill(B.mulch, rr(240.7, 242, a, b), Y - 0.006, 0.3); shrubs([B.yew, B.shrub], R, [W(241.3, a + 0.5), W(241.3, b - 0.5)], 1.1, 1.0, 0.4, 0.6); }
  for (const [a, b] of [[242.6, 249.4], [254.6, 261.0]]) { bed(a, b, 190.9, 192.1); shrubs([B.shrub, B.shrub2], R, [W(a + 0.5, 191.5), W(b - 0.5, 191.5)], 1.0, 1.0, 0.35, 0.55); }
  shrubs([B.shrub, B.yew], R, [W(335.5, 145.6), W(352, 145.6)], 1.0, 1.0, 0.35, 0.55);
  // brick seat wall with a limestone cap in front of the NW end block
  stBox(B.brick, 335.2, 352.8, 136.0, 136.4, -0.3, 0.75, KB[0]); stBox(B.lime, 335.1, 352.9, 135.92, 136.48, 0.75, 0.85, KL);
  stBox(B.brick, 352.4, 352.8, 136.4, 146.2, -0.3, 0.75, KB[0]); stBox(B.lime, 352.32, 352.88, 136.4, 146.2, 0.75, 0.85, KL);
  // limestone block benches along the walk, lamps, bins, bike racks
  for (const [s0, s1] of [[259.5, 262.3], [263.0, 265.8], [305.5, 308.3], [309, 311.8]]) stBox(B.lime, s0, s1, 129.2, 129.8, -0.2, 0.45, KL);
  for (const [s, t] of [[245.5, 129.2], [268.5, 129.2], [301.5, 129.2], [318.5, 129.2], [342, 129.2], [255.8, 194.0], [321.5, 193.6], [262.5, 193.6]]) { const p = W(s, t); lantern(B.dark, B.lampG, p[0], p[1], 4.4); }
  for (const [s, t] of [[249.6, 130.2], [327.3, 130.2], [254.4, 193.3]]) { const p = W(s, t); bin(B.dark, p[0], p[1]); }
  bikeRack(B.metal, B.dark, [B.dark, B.red, B.blue, B.metal], R, W(236, 193.4), W(242, 193.4), 6, 0.6);
  bikeRack(B.metal, B.dark, [B.dark, B.red, B.blue, B.metal], R, W(312, 192.6), W(318, 192.6), 5, 0.6);
  { const p = W(282, 196.9); bench(B.dark, p[0], p[1], Math.atan2(0.7714101, -0.6363383)); }
  // trees (OSM positions, pulled off the walls and steps)
  const T = [
    [259, 131.0, 'linden', 0.62], [302.2, 130.8, 'maple', 0.65], [275.3, 131.0, 'linden', 0.6], [237.7, 130.4, 'oak', 0.72], [235.6, 152.9, 'maple', 0.7],
    [236.6, 171.0, 'linden', 0.66], [235.6, 189.6, 'pear', 0.5], [244.5, 193.1, 'pear', 0.45], [270.6, 192.8, 'maple', 0.6], [351.4, 130.7, 'oak', 0.75],
    [340.9, 130.6, 'maple', 0.68], [312.7, 195.6, 'linden', 0.6], [264.2, 176, 'pear', 0.48], [270.2, 182, 'pear', 0.45],
  ];
  const trees = buildWalkTrees({ trees: T.map(([s, t, sp, sc]) => { const p = W(s, t); return { x: p[0], z: p[1], sp, scale: sc + R() * 0.08 }; }) });
  trees.name = 'hamp_trees';

  // ---------------------------------------------------------------- far LOD
  const L0 = '#d2c8b2', S0c = '#c3baa6', G0 = '#4e5f66';
  const farA = farTex(5.9, EV, '#8a4c3e', [[3.0, 3.25, L0], [11.0, 11.25, L0], [EV - 1.6, EV - 1.35, L0], [EV - 0.6, EV, L0]],
    [[0.99, 2.81, 0.54, 2.66, S0c], [3.09, 4.91, 0.54, 2.66, S0c], [0.99, 2.81, 3.74, 10.56, S0c], [3.09, 4.91, 3.74, 10.56, S0c], [0.99, 2.81, 11.24, EV - 2.24, S0c], [3.09, 4.91, 11.24, EV - 2.24, S0c],
      [1.15, 2.65, 0.7, 2.5, G0], [3.25, 4.75, 0.7, 2.5, G0], [1.15, 2.65, 3.9, 6.4, G0], [3.25, 4.75, 3.9, 6.4, G0], [1.15, 2.65, 7.9, 10.4, G0], [3.25, 4.75, 7.9, 10.4, G0], [1.15, 2.65, 11.4, EV - 2.4, G0], [3.25, 4.75, 11.4, EV - 2.4, G0]]);
  const farB = farTex(3.1, T_NWB, '#8f5a4c', [[3.4, 3.62, L0], [T_NWB - 0.35, T_NWB, L0]], RB.map(([a, b]) => [0.8, 2.3, a, b, G0]));
  const FM = {
    farA: std({ map: farA, roughness: 0.9 }), farB: std({ map: farB, roughness: 0.9 }), farR: std({ color: 0xa35a44, roughness: 0.85 }),
    farT: std({ color: 0x9b9994, roughness: 0.95 }), farL: std({ color: 0xd2c8b2, roughness: 0.9 }), farG: std({ color: 0x55666c, roughness: 0.2, metalness: 0.5 }),
  };
  const F = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  const farWalls = (buf, ring, top, ku, kv, skip = []) => faces(ring).forEach((f, i) => { if (!skip.includes(i)) fq(buf, f, 0, 0, f.L, top, 0, ku, kv, 0); });
  farWalls(F.farA, LW, EV, 1 / 5.9, 1 / EV);
  farWalls(F.farA, NWE, EV_NWE, 1 / 5.9, 1 / EV, [3]);
  farWalls(F.farB, NWB, T_NWB, 1 / 3.1, 1 / T_NWB); stFill(F.farT, NWB, T_NWB, 0.3);
  farWalls(F.farB, LOW, T_LOW, 1 / 3.1, 1 / T_NWB); stFill(F.farT, LOW, T_LOW, 0.3);
  [...RO, RN].forEach((r) => hipRoof(F.farR, F.farT, r));
  { const f = LF[2]; fq(F.farL, f, 3.7, 0, 15.7, 11.35, 0.06); fq(F.farG, f, 4.3, 1.1, 15.1, 10.75, 0.08); }
  for (const [s0, s1, t0, t1, y0, y1] of [[302, 313, 161, 173, T_NWB, 25], [320, 333, 150, 160, 18.8, 24.6]]) { farWalls(F.farB, rr(s0, s1, t0, t1), y1, 1 / 3.1, 0.02); stFill(F.farT, rr(s0, s1, t0, t1), y1, 0.3); void y0; }

  // ---------------------------------------------------------------- assemble
  const near = new Group(), far = new Group();
  for (const b of Object.values(B)) if (b.p.length) near.add(b.mesh());
  for (const b of Object.values(F)) if (b.p.length) far.add(b.mesh());
  far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => { trees.update?.(camera); });
  group.add(near, far, pump, trees);
  const tris = sumTris(B), trisFar = sumTris(F);
  const solids = [...[LW, NWB, NWE, LOW].map(WR), ...steps];
  const clear = [WR(CLEAR)];
  const vp = W(288, 110), tg = W(288.2, 134);
  // room-kit ground floor from the plan (auto mode): the main entrance's two door bays and both leaves of the four 2-bay
  // entrances open onto their landings (colliders above)
  const h = {
    id: ID, group, solids, clear, update() {},
    stats: { tris, trisFar, draws: near.children.length, drawsFar: far.children.length, trees: T.length },
    view: { x: vp[0], z: vp[1], yaw: Math.atan2(-(tg[0] - vp[0]), -(tg[1] - vp[1])) },
  };
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(h, { auto: true, stoops: false });
}
