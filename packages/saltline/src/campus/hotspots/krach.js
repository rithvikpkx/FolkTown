// Krach Leadership Center (KRCH, OSM way/327303064; Sasaki + Scholer 2014-16), NE corner of 3rd Street and N. Martin Jischke Drive.
// build(G, zone) -> { id, group, solids, view, update, stats }. alt/fields-corec hero upgrade (refs: reference/alt/krach/*, tour-Krach.jpg).
// Form (Sasaki photos: 3rd St corner, stair hall at dusk, view from Windsor (SE); tour photo; Street View 2019/2026):
//   4-storey red-brick block, light cast-stone cornice. West face (two planes, kink at z -27.8): three pairs of tall narrow lights and the
//   signature 3-storey precast-framed window 1.2 m from the SW corner over a glazed lobby that wraps the corner under a thin white canopy
//   lettered KRACH LEADERSHIP CENTER. South face on 3rd St: SW block (three pairs over the lobby storefront); the full-height recessed
//   curtain-wall stair hall (5 bays between light precast fins, white zig-zag stairs inside); the east block, three storeys of brick (2-storey
//   4-light window, pairs) with the 4th floor set back 0.9 m behind a continuous white-framed window band. White louvred penthouse (LiDAR 23.7 m).
// m: measured (OSM ring, photo pixel ratios at known widths, Street View); g: guessed.
import { std } from './lib/common.js';
import { farTex, pbr } from './lib/g5-farwest-kit.js';
import { hallKit, pgGlass, signTex } from './lib/alt-fields-corec-halls.js';
import data from './data/krach.json';

const FL = [0, 5.0, 9.3, 13.6], ROOF = 17.9, TOP = 19.2; // m: floor lines (ground 5 m, then 4.3 m); m: parapet 1.3 m (stair photo brick header)
const RING = [[-642.4, -18.5], [-623.4, -18.5], [-623.4, -20.3], [-607.1, -21.2], [-574.4, -21.2], [-574.4, -31.2], [-572.2, -31.2], [-572.2, -40.7], [-613.7, -40.7], [-613.7, -48.6],
  [-632.0, -48.6], [-632.0, -44.4], [-638.1, -44.4], [-638.1, -40.6], [-642.9, -27.8]]; // m: OSM ring simplified (jogs < 1 m dropped)
const SET = 0.9; // m: 4th-floor setback of the east block (stair photo, Windsor photo, aerial)
const RROOF = [...RING.slice(0, 4), [-607.1, -21.2 - SET], [-575.3, -21.2 - SET], [-575.3, -21.2], ...RING.slice(4)]; // roof/parapet ring follows the setback
const SB = [1 / 1.9, 1 / 0.95]; // bricks085 tile = 1.9 x 0.95 m (14 courses)
const C = [-607, -30];

export async function build(G, zone) {
  const K = hallKit('krach', {
    brick: pbr('bricks085', { color: 0xe8a492, ns: 0.9 }), // coordinator review: a shade lighter and redder; alt halls: a touch browner (photo side-by-sides)
    glass: pgGlass({ room: [3.05, 4.3, 5.5], base: FL[1], lit: 0.55, seed: 7, blinds: 0.6 }), // office floors, room grid on the floor lines
    farW: std({ map: farTex({ wall: '#7f4636', win: '#33404c', frame: '#c9c9c4', bay: 3.05, storey: 4.3, ww: 1.4, wh: 2.8, sill: 0.75 }), roughness: 0.9 }),
    sign: std({ map: signTex('KRACH LEADERSHIP CENTER', { w: 1024, h: 64, fg: '#555b62', bg: '#e8e8e3', weight: '500' }), roughness: 0.6 }),
    red: std({ color: 0x9e1b1b, roughness: 0.45, metalness: 0.3 }),
    lime: std({ color: 0xe9e3d3, roughness: 0.75 }), // thin limestone cornice (corner photo)
    panel: std({ color: 0xe2e2dd, roughness: 0.5, metalness: 0.25 }), fin: std({ color: 0xd9d7d0, roughness: 0.6 }), // light precast fins (stair photo)
  });
  const { B, F } = K;
  const faces = K.ringFaces(RING);
  const near = (f, x, z) => Math.hypot(f.P(f.L / 2, 0)[0] - x, f.P(f.L / 2, 0)[2] - z) < 2.5;
  const fid = (x, z) => faces.find((f) => near(f, x, z));
  const F_SW = fid(-632.9, -18.5), F_JOG = fid(-623.4, -19.4), F_CW = fid(-615.25, -20.75), F_SE = fid(-590.75, -21.2), F_W = faces.find((f) => Math.abs(f.P(f.L / 2, 0)[0] + 642.65) < 0.5 && f.L > 8),
    F_NW = fid(-640.5, -34.2), F_E1 = fid(-574.4, -26.2), F_E2 = fid(-572.2, -35.95), F_N = fid(-592.95, -40.7);
  const win = { reveal: B.precast, frame: B.white, fw: 0.07, fd: 0.06, dep: 0.24, sill: { h: 0.14, o: 0.08, ext: 0.1 }, lintel: { h: 0.3, o: 0.03, ext: 0.12 }, blinds: 0.35, rows: [] };
  const upper = (fl) => [FL[fl] + 0.6, FL[fl] + 3.7]; // m: tall narrow lights ~3.1 m, precast sill + head
  // thin light limestone cornice (corner photo): a 0.28 m slab projecting 0.5 m with a soffit, over a flush 0.4 m frieze band
  const cornice = (f, s0, s1) => { K.blk(B.lime, f, s0 - 0.5, TOP - 0.28, s1 + 0.5, TOP, 0, 0.5); K.blk(B.lime, f, s0, TOP - 0.72, s1, TOP - 0.32, 0, 0.06); K.blk(B.lime, f, s0, TOP - 0.32, s1, TOP - 0.28, 0, 0.2); };
  const storeO = { dep: 0.35, bay: 1.5, rows: [3.2], mw: 0.07, md: 0.1, frame: B.white, kick: 0.25, ceil: 4.25 };

  for (const f of faces) {
    const items = []; // {s0,y0,s1,y1, draw()}
    const W = (s0, s1, y0, y1, o = {}) => items.push({ s0, s1, y0, y1, draw: () => K.win(f, s0, y0, s1, y1, { ...win, rows: [y0 + 0.75], ...o }) }); // m: low awning light in each window
    const pairs = (s0, s1, pitch = 6.1, w = 1.35, gap = 0.45, floors = [1, 2, 3]) => {
      const n = Math.max(1, Math.floor((s1 - s0) / pitch + 0.25)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2;
      for (let i = 0; i < n; i++) { const c = st + i * pitch; for (const fl of floors) { const [a, b] = upper(fl); W(c - gap / 2 - w, c - gap / 2, a, b); W(c + gap / 2, c + gap / 2 + w, a, b); } }
    };
    const singles = (s0, s1, pitch, w, floors = [1, 2, 3]) => { const n = Math.max(1, Math.floor((s1 - s0) / pitch)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2; for (let i = 0; i < n; i++) for (const fl of floors) { const [a, b] = upper(fl); W(st + i * pitch - w / 2, st + i * pitch + w / 2, a, b); } };
    const ground = (s0, s1, pitch, w, y0 = 0.6, y1 = 4.2) => { const n = Math.max(1, Math.floor((s1 - s0) / pitch)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2; for (let i = 0; i < n; i++) W(st + i * pitch - w / 2, st + i * pitch + w / 2, y0, y1, { cols: 2, rows: [y1 - 0.9], blinds: 0.15 }); };
    const store = (s0, s1, o) => items.push({ s0, s1, y0: 0.15, y1: 4.25, draw: () => K.store(f, s0, s1, 0.15, 4.25, { ...storeO, ...o }) });
    let topY = TOP, beltS = null;
    if (f === F_W) { // m: tour/corner photos: the signature 3-storey precast-framed window (wide + narrow light, heavy floor transoms) over the lobby
      items.push({ s0: 3.6, s1: 8.1, y0: 4.85, y1: ROOF - 0.25, draw: () => {
        const s0 = 3.6, s1 = 8.1, y0 = 4.85, y1 = ROOF - 0.25, sm = s0 + 0.62 * (s1 - s0);
        K.win(f, s0, y0, s1, y1, { ...win, cols: 1, rows: [], fw: 0, dep: 0.32, sill: null, lintel: null, blinds: 0.1 });
        const fr = (a, b, c, d, o0, o1) => K.blk(B.precast, f, a, b, c, d, o0, o1, 0.5, 0.5);
        fr(s0 - 0.32, y0 - 0.05, s0, y1 + 0.32, -0.32, 0.14); fr(s1, y0 - 0.05, s1 + 0.32, y1 + 0.32, -0.32, 0.14); fr(s0 - 0.32, y1, s1 + 0.32, y1 + 0.32, -0.32, 0.14); // proud precast surround
        fr(sm - 0.26, y0, sm + 0.26, y1, -0.32, 0.14); // precast pier: the stack reads as two tall slots, wide + narrow (corner photo)
         for (const y of [FL[2], FL[3]]) fr(s0, y - 0.3, s1, y + 0.05, -0.3, 0.02); // mullion + floor transoms (m: photo, at the floor lines)
        for (const [a, b] of [[s0, sm - 0.26], [sm + 0.26, s1]]) for (const y of [FL[2] + 2.7, FL[3] + 2.7, FL[1] + 3.1]) K.blk(B.white, f, a, y - 0.035, b, y + 0.035, -0.3, -0.25); // thin transoms
      } });
      store(3.6, f.L, { dI: 5.0, ends: [true, false], doors: [6.0], tex: 'lounge', back: true });
    } else if (f === F_SW) { // m: corner photo: three window pairs over the lobby storefront under the canopy
      pairs(2.0, 17.6, 5.2, 1.1, 0.42);
      store(0, 18.6, { dI: 6.0, ends: [false, true], doors: [9.3, 14.7], tex: 'lobby' });
    } else if (f === F_SE) { // m: stair photo + SV 2019: 2-storey 4-light window; pairs; ground windows; 4th floor set back (drawn below)
      W(2.2, 6.6, FL[1] + 0.6, FL[3] - 0.5, { cols: 4, rows: [FL[2] - 0.15, FL[2] + 0.15, FL[1] + 3.2], fw: 0.1, fd: 0.1, dep: 0.3, blinds: 0.15, lintel: { h: 0.35, o: 0.04, ext: 0.15 } });
      for (const c of [11.4, 17.5, 23.6]) for (const fl of [1, 2]) { const [a, b] = upper(fl); W(c - 1.58, c - 0.23, a, b); W(c + 0.23, c + 1.58, a, b); }
      W(28.4, 30.6, FL[1] + 0.4, FL[3] + 0.1, { cols: 2, rows: [FL[2]], fw: 0.08, dep: 0.25, lintel: null }); // east-end vertical glazing strip
      // coordinator review (corner photo): the low glass storefront base runs the whole 3rd St frontage, east block included
      store(0.8, f.L - 0.8, { dI: 4.5, ends: [true, true], doors: [10.5, 24.0], tex: 'lounge' }); topY = FL[3] + 0.6;
    } else if (f === F_NW) { // m: corner photo: three pairs of narrow lights on all four floors, blank brick at the north end
      pairs(3.2, 12.8, 3.2, 0.92, 0.42); ground(3.2, 12.8, 3.2, 2.4, 0.5, 4.1);
    } else if (f === F_E1 || f === F_E2) { // m: Windsor photo: single lights on each floor, glazed entrance under a white canopy (F_E1)
      singles(1.2, f.L - 1.2, 3.2, 1.25);
      if (f === F_E1) store(3.0, 8.0, { dI: 4.5, doors: [5.5], tex: 'lobby', ends: [true, true] }); else ground(1.5, f.L - 1.5, 3.2, 2.2, 0.8, 4.0);
    } else if (f === F_N) { // g (no photo of the north side): pairs at 6.1 m, a glazed north entrance at the stair core, ground windows
      pairs(1, 27, 6.1, 1.2, 0.45); singles(30, f.L - 1, 2.9, 1.25); ground(1.5, 27, 6.1, 2.6, 0.9, 3.9); store(28.5, 34.5, { dI: 4.5, doors: [31.5], tex: 'lobby' });
    } else if (f === F_CW || f === F_JOG) { /* stair hall / 1.8 m return: below */ } else if (f.L > 5) {
      pairs(1, f.L - 1, 6.1, 1.2, 0.45, [1, 2, 3]); ground(1.5, f.L - 1.5, 6.1, 2.6, 0.9, 3.9);
    }
    if (f === F_CW) continue;
    const holes = items.map((i) => [i.s0, i.y0, i.s1, i.y1]);
    K.wall(B.precast, f, 0, 0, f.L, 0.6, holes, 0.5, 0.5); // precast water table
    K.wall(B.brick, f, 0, 0.6, f.L, topY, holes, SB[0], SB[1]);
    K.blk(B.precast, f, 0, 0.45, f.L, 0.6, 0, 0.04);
    if (beltS) K.blk(B.precast, f, 0, beltS[0], f.L, beltS[1], 0, 0.12, 0.5, 0.5);
    if (topY === TOP) cornice(f, 0, f.L); // thin limestone cornice
    for (const it of items) it.draw();
    K.quad(F.farW, f, 0, 0, f.L, TOP, 0, 1 / 3.05, 1 / 4.3);
  }

  // ---- east block 4th floor, set back 0.9 m (m: stair photo: brick header over a band of white-framed wide + narrow lights; coping on the 3-storey block)
  { const f = F_SE, g = K.offF(f, -SET), y0 = FL[3] + 0.6, e = f.L - 0.9, holes = [];
    for (let c = 1.65; c + 1.6 < e; c += 3.27) { holes.push([c - 1.2, FL[3] + 1.0, c + 0.55, ROOF - 0.55]); holes.push([c + 0.65, FL[3] + 1.0, c + 1.3, ROOF - 0.55]); }
    K.wall(B.brick, g, 0, y0, e, TOP, holes, SB[0], SB[1]);
    for (const h of holes) K.win(g, h[0], h[1], h[2], h[3], { ...win, rows: [], fw: 0.08, sill: null, lintel: null, dep: 0.18, blinds: 0.5 });
    K.blk(B.precast, f, -0.05, y0 - 0.3, e, y0, -SET, 0.12, 0.5, 0.5); // coping slab over the projecting 3-storey block
    K.wall(B.brick, f, e, y0, f.L, TOP, [], SB[0], SB[1]); B.brick.q(f.P(e, y0, -SET), f.P(e, y0, 0), f.P(e, TOP, 0), f.P(e, TOP, -SET), 1, 1); // brick end pier (Windsor photo)
    cornice(g, -0.1, e); cornice(f, e - 0.1, f.L);
    K.blk(B.white, g, 0, ROOF - 0.5, e, ROOF - 0.42, 0, 0.05); // white head line over the band
  }

  // ---- stair hall (F_CW): 5 bays between light precast fins, each a wide + narrow light; precast floor bands; see-through to white zig-zag stairs
  { const f = F_CW, L = f.L, dep = 0.9, s0 = 0.6, s1 = L - 0.6, gy0 = 0.15, gy1 = ROOF - 0.2, nb = 5, bw = (s1 - s0) / nb;
    K.wall(B.brick, f, 0, 0, s0, TOP, [], SB[0], SB[1]); K.wall(B.brick, f, s1, 0, L, TOP, [], SB[0], SB[1]);
    K.blk(B.brick, f, s0, gy1, s1, TOP, -dep, 0, SB[0], SB[1]); cornice(f, 0, L);
    for (const s of [s0, s1]) B.white.q(f.P(s, gy0, 0), f.P(s, gy0, -dep), f.P(s, gy1, -dep), f.P(s, gy1, 0), 1, 1);
    K.stairHall(f, s0, s1, gy0, gy1, [FL[1], FL[2], FL[3]], { dep, dI: 7.5, single: true, dS: 0.9, wS: 1.6, sa: s0 + bw * 1.05, sb: s1 - bw * 1.05,
      slabs: [[s0, s0 + bw, -dep - 0.05], [s1 - bw, s1, -dep - 0.05], [s0 + bw, s1 - bw, -dep - 2.7]] });
    const xs = []; for (let i = 0; i < nb; i++) { const a = s0 + i * bw; xs.push(a + 0.2, a + 0.2 + (bw - 0.4) * 0.64); }
    for (const x of xs.slice(1).filter((_, i) => i % 2 === 0)) K.blk(B.white, f, x - 0.04, gy0, x + 0.04, gy1, -dep, -dep + 0.12); // mullion between wide + narrow light
    for (let i = 0; i <= nb; i++) { const s = s0 + i * bw; K.blk(B.fin, f, s - 0.2, gy0, s + 0.2, gy1, -dep - 0.05, 0.25); } // m: aerial + photo: fins proud of the brick
    for (const y of [FL[1], FL[2], FL[3]]) K.blk(B.fin, f, s0, y - 0.35, s1, y + 0.05, -dep, -dep + 0.35); // floor bands
    for (const y of [FL[1] + 0.9, FL[2] + 0.9, FL[3] + 0.9, 2.9]) K.blk(B.white, f, s0, y - 0.035, s1, y + 0.035, -dep, -dep + 0.1); // thin transoms
    for (const s of [s0 + bw * 2.5]) K.store(f, s - 1.1, s + 1.1, gy0, 2.6, { dep: dep - 0.02, dI: 1, doors: [s], floor: false, ceilQ: false, back: false, ends: [false, false], furn: false, reveal: false, frame: B.white }); // entrance pair (stair photo bay 3)
    K.quad(F.farW, f, 0, 0, L, TOP, 0, 1 / 3.05, 1 / 4.3);
  }

  // ---- canopy wrapping the SW corner over the lobby (m: photos; thin white slab ~1.9 m deep, lettered fascia on 3rd St, hanger rods)
  { const y = 4.45;
    K.blk(B.white, F_SW, -1.9, y, 18.8, y + 0.42, 0, 1.9); K.sign(B.sign, F_SW, 9.5, y + 0.06, 17.5, y + 0.36, 1.91);
    K.blk(B.white, F_W, 3.4, y, F_W.L, y + 0.42, 0, 1.9);
    K.blk(B.frame, F_SW, -1.9, y - 0.03, 18.8, y, 0.1, 1.85); K.blk(B.frame, F_W, 3.4, y - 0.03, F_W.L - 0.1, y, 0.1, 1.85); // soffit
    for (let s = 1.5; s < 18; s += 3.0) { const p = F_SW.P(s, y - 0.04, 1.2); K.vCyl(B.lampglass, p[0], p[2], 0.09, y - 0.05, y - 0.03, 8); } // soffit downlights
    for (const [f, s] of [[F_SW, 3], [F_SW, 9], [F_SW, 15], [F_W, 5.5]]) K.tube(B.iron, f.P(s, y + 0.42, 1.6), f.P(s, 7.2, 0), 0.03, 4);
    // east entrance canopy (Windsor photo) and north entrance canopy (g)
    K.blk(B.white, F_E1, 2.6, 4.3, 8.4, 4.65, 0, 2.2); K.blk(B.white, F_N, 28, 4.3, 35, 4.65, 0, 2.2);
    // low steps + handrails from the 3rd St sidewalk to the SW doors (m: corner photo)
    for (const [s, k] of [[9.3, 0], [14.7, 1]]) { for (let i = 0; i < 2; i++) K.blk(B.precast, F_SW, s - 2.2, 0, s + 2.2, 0.15 * (2 - i), 0, 1.9 + 0.35 * (1 - i) + 0.4); for (const d of [-2.0, 2.0]) { K.tube(B.steel, F_SW.P(s + d, 0.95, 3.0), F_SW.P(s + d, 1.25, 1.0), 0.025, 6); K.tube(B.steel, F_SW.P(s + d, 0, 3.0), F_SW.P(s + d, 0.95, 3.0), 0.025, 6); } }
  }

  // ---- roof: membrane + parapet; louvred white penthouse (m: LiDAR 23.7, Windsor photo), RTUs, roof hatch, drains
  K.flatRoof(RROOF, ROOF, { ph: TOP - ROOF, t: 0.3 });
  { const pr = [[-612, -39], [-594, -39], [-594, -29], [-612, -29]]; K.prism(B.panel, pr, ROOF, 23.4, 0.5, 0.5); K.prism(F.panel, pr, ROOF, 23.4, 0.5, 0.5);
    for (const z of [-39.05, -28.95]) for (let x = -611.5; x < -594.5; x += 0.5) K.box(B.white, x, ROOF + 2.2, z - 0.03, x + 0.06, 23.0, z + 0.03); // louvre ribs (N + S faces)
    K.box(B.coping, -612.15, 23.3, -39.15, -593.85, 23.5, -28.85);
    K.rtu(-630, -32, 3.2, 2.0, 1.7); K.rtu(-624, -37, 2.4, 1.8, 1.5); K.rtu(-586, -31, 3.6, 2.2, 1.8); K.rtu(-580, -36, 2.4, 1.8, 1.5); K.rtu(-622, -45, 2.0, 1.5, 1.3);
    K.box(B.coping, -617, ROOF, -44.5, -615, ROOF + 1.1, -42); K.box(B.duct, -600, ROOF, -26.5, -598.6, ROOF + 0.9, -25.1);
    for (const [x, z] of [[-635, -30], [-618, -36], [-602, -42.5], [-585, -26]]) K.vCyl(B.dark, x, z, 0.18, ROOF, ROOF + 0.12, 8);
  }
  // sculpture by the SW corner (m: tour photo, red abstract piece at the plaza)
  { const x = -646, z = -12; for (let i = 0; i < 6; i++) { const a = i * 0.9, r = 0.5; K.box(B.red, x + Math.cos(a) * r - 0.12, i * 0.42, z + Math.sin(a) * r - 0.12, x + Math.cos(a) * r + 0.12, i * 0.42 + 0.5, z + Math.sin(a) * r + 0.12); } K.box(B.precast, x - 0.9, 0, z - 0.9, x + 0.9, 0.35, z + 0.9); }

  // ---------- site (m: photos + SV: wide concrete forecourt with boxwood beds, young trees and lamps along 3rd St; plaza at the SW corner) ----------
  K.paths(data, C, 110);
  K.fillPoly(B.conc, [[-662, -6], [-642.4, -6], [-642.4, -18.4], [-645, -32], [-660, -32]], 0.055, 0.3); // SW plaza
  K.fillPoly(B.conc, [[-642.4, -18.4], [-572, -21.1], [-572, -12.5], [-642.4, -9.5]], 0.05, 0.3); // forecourt to the 3rd St sidewalk
  K.fillPoly(B.conc, [[-572.2, -21], [-562, -21], [-562, -44], [-572.2, -44]], 0.05, 0.3); // east entrance walk
  K.fillPoly(B.conc, [[-605, -40.7], [-597, -40.7], [-597, -60], [-605, -60]], 0.05, 0.3); // north entrance walk
  for (const [s0, s1] of [[3, 13], [19, 27], [37, 46], [52, 62]]) { const a = [-642.4 + s0, -16.6], b = [-642.4 + s1, -16.6]; K.fillPoly(B.mulch, [[a[0], a[1] - 1.3], [b[0], b[1] - 1.3 - 0.03 * (s1 - s0)], [b[0], b[1] + 1.1], [a[0], a[1] + 1.1]], 0.07, 0.5);
    const pts = []; for (let x = a[0] + 0.6; x < b[0] - 0.4; x += 1.05) pts.push([x, -16.6 + (K.R() - 0.5) * 0.9 - (x + 642.4) * 0.03 + 0.4]); K.shrubs(pts, 0.5, 0.75); }
  for (const x of [-652, -634, -620, -606, -588, -575]) K.lamp(x, x < -640 ? -7.5 : -11.2);
  for (let x = -660; x <= -644; x += 2.6) K.bollard(x, -6.6);
  for (const [x, z] of [[-655.5, -8.2], [-647.5, -8.2]]) K.planter(x, z, 1.5, 1.5, 0.7);
  K.bikeRow(-605.5, -14.6, -599.5, -14.8, 0.75); K.bikeRow(-566, -24, -566, -30, 0.5); // m: stair photo: bikes at the staples beside the stair hall
  for (const [x, z, a] of [[-657, -16, -Math.PI / 2], [-657, -22, -Math.PI / 2], [-596, -13.2, 0], [-584, -13.4, 0]]) K.bench(x, z, a);
  for (const [x, z] of [[-640, -9.0], [-607.5, -13.0], [-578, -13.0], [-566, -33]]) K.trash(x, z);
  K.box(B.red, -614.2, 0, -14.1, -614.0, 0.9, -13.9); // red standpipe (stair photo)
  const trees = [[-628, -9.8, 'linden', 0.8], [-598, -10.5, 'linden', 0.75], [-582, -11, 'oak', 0.8], [-568, -11.5, 'linden', 0.8], [-665, -20, 'oak', 0.9], [-664, -35, 'oak', 0.9], [-617.5, -16.4, 'linden', 0.42], [-612.2, -16.6, 'linden', 0.38], [-608.6, -16.7, 'linden', 0.42], [-560, -50, 'oak'], [-590, -55, 'oak'], [-625, -58, 'linden']]; // m: stair photo: three young street trees in front of the stair hall
  const out = K.finishH({ solids: [RING], centre: C, trees, stats: {} });
  out.view = { x: -662, z: 4, yaw: Math.atan2(-(C[0] + 662), -(C[1] - 4)) };
  return out;
}
