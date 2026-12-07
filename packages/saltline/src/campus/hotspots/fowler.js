// Fowler Memorial House (FWLR): 1924 Poultry Husbandry Building (Nicol, Scholer & Hoffman), 1927-28 rear addition, 1956 Student Union
// "Building B" expansion (Kettelhut), later north wing; since 2011 joined to Hanley Hall (hanley.js builds the link). OSM way/283275001 and
// the outbuilding way/1095783106; Purdue GIS footprint gis.fwlr. build(G, zone) -> contract object. Helpers: lib/alt-dorms-w-fh.js.
// Read from reference/alt/fowler/ (arch128 entrance today; earch1056/1057 the 1924 front and east end; earch1619 roof, dormers and chimney;
// earch1055 the 1950s wing) and USGS 3DEP LiDAR (data/raw/alt-dorms-w/lidar-fowler.npz, ground 191.34 m):
//  - the 1924 block is 2 storeys over a raised basement (not 3): 13 bays on State Street with the door in the middle bay (OSM steps at
//    x -694.2), 5 bays on the ends; wall line 10.5 m, ridge 13.0 m (22-deg clay-tile hip), boxed eave at 10.0-10.3 m, three arched dormers
//    on each long slope, two brick chimneys on the north wall to 14.3 m; limestone water table, belt course at the 2nd-floor sills, raised
//    brick spandrel panels; dark bronze replacement windows (fixed over operable), basement lights behind black mesh grilles.
//  - entrance: limestone surround with rope-moulded jambs and the "FOWLER HOUSE" frieze under the belt course, bronze double doors and
//    transom, two black lanterns, nine concrete steps with black picket rails (arch128).
//  - end projections: west stair block (7.0 m) and east entrance block (9.1 m) with a door to the east walk (GIS, LiDAR).
//  - north parts (no current photos; massing from GIS + LiDAR, facades designed): 1-storey 1927 flanks (roof 3.9 m), the 2-storey 1956 hall
//    in the middle (roof 7.8, parapet 8.3 m) with gridded steel windows like earch1055, a stair/lift penthouse (10.5 m), the 1-storey north
//    wing (roof 4.2, parapet 4.9 m; finned window groups from the GIS jogs) and the service strip with the loading door (4.0 m).
import { kit, farTex } from './lib/g5-farwest-kit.js';
import { std } from './lib/common.js';
import { brickTex } from './lib/alt-dorms-w-tudor.js';
import { westSite, SU, SV } from './lib/alt-dorms-w-modern.js';
import { clayTile, carvedTex, hipRoof, railing, sconce, archDormer, chimney, leafMat, leafyShrubs } from './lib/alt-dorms-w-fh.js';
import data from './data/alt-dorms-w.json';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/fowler.json';

const NOTREES = typeof location !== 'undefined' && /[?&]notrees=1/.test(location.search); // comparison shots against tree-less archive photos

const MAIN = [[-712.55, 296.9], [-676.77, 297.57], [-676.53, 284.76], [-712.31, 284.09]]; // 1924 block (GIS corners): SW SE NE NW
const WPROJ = [[-712.4, 289.01], [-714.93, 288.96], [-714.99, 291.92], [-712.45, 291.97]], EPROJ = [[-676.56, 286.36], [-673.92, 286.41], [-674.04, 292.68], [-676.68, 292.64]];
const WF = [[-710.09, 261.12], [-704.0, 261.22], [-704.0, 284.25], [-708.08, 284.27], [-708.01, 281.01], [-710.46, 280.96], [-710.4, 277.92]];
const MID = [[-704.0, 261.22], [-686.0, 261.55], [-686.05, 278.53], [-686.17, 284.68], [-704.0, 284.25]];
const EF = [[-686.0, 261.55], [-677.88, 261.73], [-677.98, 266.92], [-678.2, 278.68], [-686.05, 278.53]];
const WING = [[-705.19, 261.21], [-704.78, 239.68], [-682.98, 239.69], [-682.38, 239.7], [-682.77, 261.64]];
const STRIP = [[-707.52, 239.63], [-707.47, 236.53], [-691.24, 236.84], [-691.19, 233.84], [-682.87, 234.0], [-682.98, 239.69], [-704.78, 239.68]];
const PENT = [[-706, 278], [-702, 278], [-702, 282], [-706, 282]];
const LINK = [[-723.3, 277.92], [-710.4, 277.92], [-710.45, 281.44], [-723.3, 281.44]]; // hanley.js
const FX = data.osm['fowler-x'].ring;
const WALL = 10.5, K22 = 0.39; // 1924 wall line and roof slope (LiDAR ridge 13.0 over a 12.8 m span)
const Y = { bw0: 0.4, bw1: 1.36, wt0: 1.42, wt1: 1.76, ffl: 1.72, s1: 2.72, h1: 5.0, belt0: 6.1, belt1: 6.4, s2: 6.42, h2: 8.85 }; // arch128 (about 60 px/m at the wall)

export async function build() {
  const K = kit('fowler', {
    leaf: leafMat({ base: [54, 84, 40], seed: 8 }),
    brick: std({ map: brickTex(73, [100, 50, 46], '#57504b'), roughness: 0.93 }), // dark brown-purple, dark mortar (arch128; coordinator review)
    brickP: std({ map: brickTex(74, [80, 38, 36], '#4d4743'), roughness: 0.94 }), // header-rich spandrel panels
    brickN: std({ map: brickTex(75, [118, 66, 54], '#6a625b'), roughness: 0.92 }), // later additions: lighter, browner
    farW: std({ map: farTex({ wall: '#7f4232', win: '#2c3136', frame: '#cfc6b0', bay: 2.7, storey: 4.3, ww: 1.3, wh: 2.4, sill: 0.7 }), roughness: 0.9 }),
    farN: std({ map: farTex({ wall: '#8a5038', win: '#30373d', frame: '#9a9890', bay: 3.0, storey: 4.2, ww: 1.8, wh: 1.6, sill: 0.9 }), roughness: 0.9 }),
    roof: clayTile(0xa0a8ae), // weathered clay barrel tile, reads brown from the air (ortho)
    soffit: std({ color: 0x4a3a2e, roughness: 0.7 }), fascia: std({ color: 0x3e3127, roughness: 0.6 }),
    bronze: std({ color: 0x3a3029, roughness: 0.45, metalness: 0.55 }),
    grille: std({ color: 0x1b1c1e, roughness: 0.6, metalness: 0.5, transparent: true, opacity: 0.88 }),
    dsash: std({ color: 0xe6e1d4, roughness: 0.6 }), dfront: std({ color: 0x5a4636, roughness: 0.7 }),
    frieze: std({ map: carvedTex('FOWLER HOUSE'), roughness: 0.85 }),
    membrane: std({ color: 0xdcdcd6, roughness: 0.9 }), coping: std({ color: 0xb7bbbe, roughness: 0.45, metalness: 0.55 }),
    pot: std({ color: 0x8a4a34, roughness: 0.85 }),
  }, { FAR: 250 }); leafyShrubs(K);
  const { B, F } = K;
  const pieces = [ // cover test: anything built against a face hides its windows below `top`
    { ring: MAIN, top: 10.3 }, { ring: WPROJ, top: 7.0 }, { ring: EPROJ, top: 9.1 }, { ring: WF, top: 4.4 }, { ring: MID, top: 8.3 }, { ring: EF, top: 4.4 },
    { ring: WING, top: 4.9 }, { ring: STRIP, top: 4.5 }, { ring: PENT, top: 10.5 }, { ring: LINK, top: 9.6 },
  ];
  const coverAt = (f, s, self) => { let h = 0; const p = f.P(s, 0, 0.45); for (const pc of pieces) if (pc.ring !== self && K.inPoly(p[0], p[2], pc.ring)) h = Math.max(h, pc.top); return h; };

  // ---------------------------------------------------------------- 1924 block: roof first (soffit height = wall top)
  const hr = hipRoof(K, MAIN, { wall: WALL, slope: K22, ov: 0.9, inset: 6.399, fh: 0.24, rsu: 0.2 });
  const TOP = hr.ys + 0.02;
  const fr = K.face(MAIN[0], MAIN[1], [0, 1]), bk = K.face(MAIN[3], MAIN[2], [0, -1]), we = K.face(MAIN[0], MAIN[3], [-1, 0]), ea = K.face(MAIN[1], MAIN[2], [1, 0]);
  const bayC = (L, n, bay) => Array.from({ length: n }, (_, i) => L / 2 + (i - (n - 1) / 2) * bay);

  // one 1924 elevation: basement grilles, two storeys of bronze windows, stone bands, raised spandrel panels, corbelled cornice
  const georgian = (f, cs, o = {}) => {
    const holes = [], L = f.L, dS = o.door;
    const cov = (s) => coverAt(f, s, MAIN);
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i], h = cov(c);
      if (c === dS) { if (h < Y.s2) for (const [a, b] of [[-1.45, -0.95], [-0.55, 0.55], [0.95, 1.45]]) holes.push([c + a, Y.s2, c + b, Y.h2, 'u']); continue; } // centre window between two narrow lights (arch128)
      if (h < Y.bw0) holes.push([c - 0.55, Y.bw0, c + 0.55, Y.bw1, 'b']);
      if (h < Y.s1) holes.push([c - 0.65, Y.s1, c + 0.65, Y.h1, 'l']);
      if (h < Y.s2) holes.push([c - 0.65, Y.s2, c + 0.65, Y.h2, 'u']);
    }
    if (dS !== undefined) holes.push([dS - 1.1, Y.ffl, dS + 1.1, 4.72, 'd']);
    K.wall(B.brick, f, 0, -0.5, L, TOP, holes.map((h) => h.slice(0, 4)), SU, SV);
    K.quad(F.farW, f, 0, -0.5, L, TOP, 0, 1 / 2.7, 1 / 4.3);
    for (const [s0, y0, s1, y1, t] of holes) {
      if (t === 'b') { K.win(f, s0, y0, s1, y1, { dep: 0.22, reveal: B.brick, frame: B.bronze, fw: 0.05, cols: 2, tint: [0.08, 0.08, 0.09], blinds: 0 }); K.quad(B.grille, f, s0, y0, s1, y1, -0.05); K.blk(B.stone, f, s0 - 0.04, y0 - 0.07, s1 + 0.04, y0, -0.02, 0.04); }
      if (t === 'l' || t === 'u') {
        K.win(f, s0, y0, s1, y1, { dep: 0.2, reveal: B.brick, frame: B.bronze, fw: 0.07, fd: 0.05, cols: 1, rows: [y0 + (y1 - y0) * 0.6], tint: [0.19, 0.23, 0.26], blinds: 0.4, flatFrame: true });
        if (t === 'l') K.blk(B.stone, f, s0 - 0.08, y0 - 0.1, s1 + 0.08, y0, -0.02, 0.07); // limestone sill (the upper windows sit on the belt)
        K.blk(B.brickP, f, s0 - 0.1, y1, s1 + 0.1, y1 + 0.22, -0.01, 0.018, SU, SV); // soldier course head
      }
    }
    // stone bands (broken by the door surround), spandrel panels between the storeys, cornice
    const runs = dS === undefined ? [[0, L]] : [[0, dS - 1.7], [dS + 1.7, L]];
    for (const [a, b] of runs) { K.blk(B.stone, f, a - (a ? 0 : 0.02), Y.wt0, b + (b < L ? 0 : 0.02), Y.wt1, 0, 0.07); K.blk(B.stone, f, a - (a ? 0 : 0.02), Y.wt1 - 0.08, b + (b < L ? 0 : 0.02), Y.wt1, 0.07, 0.1); }
    K.blk(B.stone, f, -0.02, Y.belt0, L + 0.02, Y.belt1, 0, 0.07);
    for (const c of cs) {
      if (coverAt(f, c, MAIN) > 4.7) continue;
      for (const [ya, yb] of [[1.94, 2.46], [5.34, 5.9], [9.13, 9.66]]) { if (c === dS && ya < 7) continue; if (ya < 3 && cov(c) > 0.2) continue;
        const a = c - 0.85, b = c + 0.85; K.quad(B.brickP, f, a, ya, b, yb, 0.006, SU, SV);
        for (const q of [[a - 0.09, ya - 0.09, b + 0.09, ya], [a - 0.09, yb, b + 0.09, yb + 0.09], [a - 0.09, ya, a, yb], [b, ya, b + 0.09, yb]]) K.blk(B.brick, f, q[0], q[1], q[2], q[3], -0.005, 0.025, SU, SV);
      }
    }
    K.blk(B.brick, f, -0.04, TOP - 0.42, L + 0.04, TOP - 0.3, -0.01, 0.05, SU, SV); K.blk(B.brick, f, -0.08, TOP - 0.3, L + 0.08, TOP - 0.18, -0.01, 0.1, SU, SV);
    for (let s = 0.2; s < L - 0.1; s += 0.34) K.blk(B.brick, f, s, TOP - 0.18, s + 0.17, TOP, -0.01, 0.14, SU, SV); // dentils (earch1619)
  };
  const csF = bayC(fr.L, 13, 2.7), DOOR = csF[6];
  georgian(fr, csF, { door: DOOR });
  georgian(bk, bayC(bk.L, 13, 2.7));
  georgian(we, bayC(we.L, 5, 2.35)); georgian(ea, bayC(ea.L, 5, 2.35));

  // entrance: limestone surround with rope jambs, lintel, frieze, bronze doors and transom, lanterns, nine steps with picket rails (arch128)
  {
    const f = fr, c = DOOR, y0 = Y.ffl, hw0 = 1.1, yh = 4.72, o1 = 1.65; // door opening 2.2 x 3.0 m, surround 3.3 m wide
    K.win(f, c - hw0, y0, c + hw0, yh, { dep: 0.42, reveal: B.stone, frame: B.bronze, fw: 0.09, cols: 2, rows: [y0 + 2.18], tint: [0.12, 0.13, 0.13], blinds: 0 });
    for (const sd of [-1, 1]) { // door leaves: bronze stiles, solid lower panel and top rail around a glazed upper panel
      const a = c + sd * (hw0 - 0.06), b = c + sd * 0.04, lo = Math.min(a, b), hi = Math.max(a, b);
      K.quad(B.bronze, f, lo, y0, hi, y0 + 1.05, -0.36); K.quad(B.bronze, f, lo, y0 + 1.95, hi, y0 + 2.18, -0.36);
      K.quad(B.bronze, f, lo, y0 + 1.05, lo + 0.14, y0 + 1.95, -0.36); K.quad(B.bronze, f, hi - 0.14, y0 + 1.05, hi, y0 + 1.95, -0.36);
      K.blk(B.steel, f, c + sd * 0.14 - 0.015, y0 + 0.85, c + sd * 0.14 + 0.015, y0 + 1.25, -0.36, -0.3);
    }
    K.blk(B.stone, f, c - o1, y0 - 0.02, c - hw0, 5.45, 0, 0.12); K.blk(B.stone, f, c + hw0, y0 - 0.02, c + o1, 5.45, 0, 0.12); // jambs
    K.blk(B.stone, f, c - o1, yh, c + o1, 5.45, 0, 0.12); // lintel
    for (let y = y0 + 0.05; y < yh + 0.25; y += 0.14) for (const s of [c - hw0 - 0.14, c + hw0 + 0.14]) { const t = Math.round((y - y0) / 0.14) % 2; K.blk(B.stone, f, s - 0.06 + t * 0.02, y, s + 0.06 + t * 0.02, y + 0.12, 0.1, 0.17); } // rope moulding
    for (let s = c - hw0 - 0.1; s < c + hw0 + 0.1; s += 0.14) { const t = Math.round((s - c) / 0.14) % 2; K.blk(B.stone, f, s, yh + 0.26 + t * 0.02, s + 0.12, yh + 0.36 + t * 0.02, 0.1, 0.17); }
    K.blk(B.stone, f, c - o1, 5.45, c + o1, 6.1, 0, 0.1);
    B.frieze.q(f.P(c - 1.45, 5.5, 0.101), f.P(c + 1.45, 5.5, 0.101), f.P(c + 1.45, 6.04, 0.101), f.P(c - 1.45, 6.04, 0.101), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); // one texture across the panel
    K.blk(B.stone, f, c - 1.8, Y.belt0, c + 1.8, Y.belt1 + 0.05, 0, 0.22); // cornice where the belt course crowns the frieze
    sconce(K, f, c - 2.35, 4.25); sconce(K, f, c + 2.35, 4.25);
    const n = 9, rise = y0 / n, tr = 0.3, land = 0.5, hw = 2.2;
    K.blk(B.conc, f, c - hw, -0.5, c + hw, y0, 0, land);
    for (let i = 0; i < n - 1; i++) { const y = y0 - (i + 1) * rise; K.blk(B.conc, f, c - hw, -0.5, c + hw, y, land + i * tr, land + (i + 1) * tr); K.blk(B.conc, f, c - hw, y - 0.03, c + hw, y, land + (i + 1) * tr, land + (i + 1) * tr + 0.025); }
    for (const sd of [-1, 1]) { const s = c + sd * 2.05; railing(K, [f.P(s, y0, 0.02), f.P(s, y0, land - 0.05), f.P(s, rise, land + (n - 2) * tr), f.P(s, 0, land + (n - 1) * tr + 0.3)], { h: 0.95, gap: 0.11 }); }
  }

  // dormers (three per long slope, symmetric about the door) and chimneys on the north wall
  for (const dx of [-9.0, 0, 9.0]) { archDormer(K, fr, DOOR + dx, 1.45, WALL, K22, { w: 2.3, hs: 1.05, ar: 0.42 }); archDormer(K, bk, bk.at(MAIN[0][0] + DOOR + dx, 284.5), 1.45, WALL, K22, { w: 2.3, hs: 1.05, ar: 0.42 }); }
  for (const x of [-706, -683]) { const z = 284.1 + (x + 712.31) * 0.0187 + 0.55; chimney(K, x, z, 0.0187, 8.5, 14.3, { wd: 1.25, dp: 0.75 }); K.obox(F.farW, x, z, 0.0187, 0.62, 0.38, 9.5, 14.3); }
  // downpipes at the four corners of the front and the back, copper-brown, with gutter boots
  for (const [f, s] of [[fr, 0.35], [fr, fr.L - 0.35], [bk, 0.35], [bk, bk.L - 0.35]]) { const p = f.P(s, 0, 0.12); K.cyl(B.fascia, p[0], p[2], 0.055, 0, TOP + 0.1, 6); K.cyl(B.fascia, p[0], p[2], 0.08, 0, 0.35, 6); }

  // ---------------------------------------------------------------- end projections (flat roofs below the eaves)
  const plain = (ring, top, roofY, spec = {}) => { // brick walls of a flat-roofed piece + openings from spec(face, idx) -> [{s0,y0,s1,y1,type}]
    for (const [i, f] of K.ringFaces(ring, 0.5).entries()) {
      const c0 = coverAt(f, f.L / 2, ring); if (c0 >= top - 0.05) continue;
      const ops = (spec.ops?.(f, i, c0) ?? []).filter((o) => o.y0 >= c0 - 0.01);
      K.wall(B[spec.brick ?? 'brickN'], f, 0, c0 > 0 ? c0 - 0.1 : -0.5, f.L, top, ops.map((o) => [o.s0, o.y0, o.s1, o.y1]), SU, SV);
      K.quad(F.farN, f, 0, -0.5, f.L, top, 0, 1 / 3, 1 / 4.2);
      for (const o of ops) {
        if (o.t === 'door') { K.win(f, o.s0, o.y0, o.s1, o.y1, { dep: 0.15, reveal: B.coping, frame: B.bronze, fw: 0.08, cols: o.s1 - o.s0 > 1.4 ? 2 : 1, rows: [o.y1 - 0.5], tint: [0.12, 0.14, 0.15], blinds: 0 }); if (o.canopy) K.blk(B.coping, f, o.s0 - 0.6, o.y1 + 0.25, o.s1 + 0.6, o.y1 + 0.5, 0, 1.6); }
        else if (o.t === 'grid') K.win(f, o.s0, o.y0, o.s1, o.y1, { dep: 0.12, reveal: B.brickN, frame: B.bronze, fw: 0.05, cols: Math.max(1, Math.round((o.s1 - o.s0) / 0.9)), rows: o.rows ?? [], tint: [0.2, 0.24, 0.27], blinds: 0.25, flatFrame: true, sill: { buf: B.stone, h: 0.08, o: 0.05 } });
        else if (o.t === 'dock') { K.win(f, o.s0, o.y0, o.s1, o.y1, { dep: 0.15, reveal: B.conc, fw: 0, blinds: 0, tint: [0.3, 0.3, 0.3] }); for (let y = o.y0; y < o.y1 - 0.05; y += 0.3) K.quad(B.dsash, f, o.s0, y, o.s1, y + 0.27, -0.12); K.blk(B.dark, f, o.s0 + 0.2, 1.0, o.s0 + 0.5, 1.4, 0, 0.12); K.blk(B.dark, f, o.s1 - 0.5, 1.0, o.s1 - 0.2, 1.4, 0, 0.12); }
        else K.win(f, o.s0, o.y0, o.s1, o.y1, { dep: 0.16, reveal: B.brickN, frame: B.bronze, fw: 0.06, cols: o.s1 - o.s0 > 1.4 ? 2 : 1, rows: [], tint: [0.2, 0.24, 0.27], blinds: 0.4, flatFrame: true, sill: { buf: B.stone, h: 0.08, o: 0.05 } });
      }
      if (spec.band) K.blk(B.stone, f, -0.01, -0.5, f.L + 0.01, 0.3, 0, 0.04);
    }
    K.flatRoof(ring, roofY, { ph: top - roofY, t: 0.3, cop: spec.cop ?? 'coping' });
  };
  const grid = (L, w, gap, y0, y1, t = 'win', margin = 0.9, extra = {}) => { const n = Math.max(0, Math.floor((L - 2 * margin + gap) / (w + gap))), st = L / 2 - (n * w + (n - 1) * gap) / 2, r = []; for (let i = 0; i < n; i++) r.push({ s0: st + i * (w + gap), y0, s1: st + i * (w + gap) + w, y1, t, ...extra }); return r; };
  plain(WPROJ, 7.0, 6.6, { brick: 'brick', cop: 'stone', ops: (f) => (Math.abs(f.n[0]) > 0.9 ? [{ s0: f.L / 2 - 0.55, y0: 0, s1: f.L / 2 + 0.55, y1: 2.3, t: 'door', canopy: true }, { s0: f.L / 2 - 0.5, y0: 3.4, s1: f.L / 2 + 0.5, y1: 5.2 }] : []) });
  plain(EPROJ, 9.1, 8.7, { brick: 'brick', cop: 'stone', ops: (f) => f.n[1] < -0.9 ? [{ s0: f.L / 2 - 0.85, y0: 0, s1: f.L / 2 + 0.85, y1: 2.5, t: 'door', canopy: true }] : f.n[0] > 0.9 ? [...grid(f.L, 1.2, 1.3, Y.s1, Y.h1), ...grid(f.L, 1.2, 1.3, Y.s2, Y.h2)] : [] });
  for (const f of K.ringFaces(EPROJ, 0.5)) if (f.n[0] > 0.9) { K.blk(B.stone, f, -0.02, Y.wt0, f.L + 0.02, Y.wt1, 0, 0.07); K.blk(B.stone, f, -0.02, Y.belt0, f.L + 0.02, Y.belt1, 0, 0.07); }

  // ---------------------------------------------------------------- north parts
  plain(WF, 4.4, 3.9, { cop: 'stone', ops: (f, i, c0) => {
    if (c0 > 0) return [];
    if (f.n[0] < -0.9 && f.L > 10) { const zz = (s) => f.P(s, 0, 0)[2], ds = f.at(-710.3, 268.2); return [...grid(f.L, 1.8, 1.4, 0.9, 2.6).filter((o) => Math.abs((o.s0 + o.s1) / 2 - ds) > 2.2 && zz(o.s1) > 261.5), { s0: ds - 0.9, y0: 0, s1: ds + 0.9, y1: 2.4, t: 'door', canopy: true }]; }
    return grid(f.L, 1.8, 1.4, 0.9, 2.6);
  } });
  plain(EF, 4.4, 3.9, { cop: 'stone', ops: (f, i, c0) => {
    if (c0 > 0) return [];
    if (f.n[0] > 0.9 && f.L > 10) { const ds = f.at(-677.9, 264.0); return [...grid(f.L, 1.8, 1.4, 0.9, 2.6).filter((o) => Math.abs((o.s0 + o.s1) / 2 - ds) > 2.2), { s0: ds - 0.9, y0: 0, s1: ds + 0.9, y1: 2.4, t: 'door', canopy: true }]; }
    return grid(f.L, 1.8, 1.4, 0.9, 2.6);
  } });
  plain(MID, 8.3, 7.8, { ops: (f, i, c0) => { // 1956 hall: tall gridded steel windows above the 1-storey parts (earch1055)
    if (f.L < 6) return [];
    const top = c0 > 0 ? [{ s0: 1.6, y0: Math.max(c0 + 0.5, 4.9), s1: f.L - 1.6, y1: 7.5, t: 'grid', rows: [6.2] }] : [{ s0: 1.0, y0: 4.9, s1: f.L - 1.0, y1: 7.5, t: 'grid', rows: [6.2] }, ...grid(f.L, 1.8, 0.8, 0.9, 3.2, 'grid', 1.0, { rows: [2.4] })];
    return top.filter((o) => o.s1 - o.s0 > 1);
  } });
  { // penthouse with louvres, rooftop units and vents
    plain(PENT, 10.5, 10.2, { ops: (f) => [{ s0: 0.8, y0: 8.9, s1: f.L - 0.8, y1: 9.8, t: 'grid' }] });
    for (const [x0, z0, x1, z1, y0, y1] of [[-708.6, 266, -706.4, 269.2, 3.9, 5.3], [-708.6, 271.5, -706.4, 275.5, 3.9, 5.3], [-700, 266, -697, 268.4, 7.8, 9.1], [-693, 272, -690.5, 274.2, 7.8, 8.9], [-683.5, 266, -681, 270, 3.9, 5.0], [-699, 246, -696, 249, 4.2, 5.4], [-691, 252, -688, 255, 4.2, 5.4]]) {
      K.box(B.white, x0, y0, z0, x1, y1 - 0.12, z1); K.box(B.coping, x0 - 0.04, y1 - 0.12, z0 - 0.04, x1 + 0.04, y1, z1 + 0.04);
      K.cyl(B.dark, (x0 + x1) / 2, (z0 + z1) / 2, 0.35, y1, y1 + 0.08, 8);
    }
    for (const [x, z, y] of [[-695, 278, 7.8], [-689, 265, 7.8], [-702, 255, 4.2], [-686, 245, 4.2], [-709, 263, 3.9]]) { K.cyl(B.coping, x, z, 0.18, y, y + 0.7, 8); K.cyl(B.coping, x, z, 0.26, y + 0.7, y + 0.82, 8, 0.05); }
  }
  plain(WING, 4.9, 4.2, { ops: (f, i, c0) => { // north wing: finned window groups at the GIS jogs (west face), mirrored on the east
    if (c0 > 0 || f.L < 15) return [];
    const r = [];
    for (const z0 of [242.3, 249.45, 256.6]) { const a = f.at(f.P(0, 0, 0)[0], z0), b = f.at(f.P(0, 0, 0)[0], z0 + 3.1); r.push({ s0: Math.min(a, b), y0: 0.6, s1: Math.max(a, b), y1: 3.6, t: 'grid', rows: [2.7] }); }
    return r;
  } });
  for (const f of K.ringFaces(WING, 15)) for (const z0 of [242.3, 249.45, 256.6]) for (let k = 0; k < 3; k++) { const s = f.at(f.P(0, 0, 0)[0], z0 + 0.1 + k * 1.27 + 0.12); K.blk(B.brickN, f, s - 0.125, -0.3, s + 0.125, 4.55, 0, 0.12, SU, SV); }
  plain(STRIP, 4.5, 4.0, { ops: (f, i, c0) => {
    if (c0 > 0) return [];
    if (f.n[1] < -0.9 && f.L > 7) return [{ s0: 1.2, y0: 0, s1: 4.2, y1: 3.0, t: 'dock' }, { s0: 5.2, y0: 0, s1: 6.2, y1: 2.2, t: 'door' }];
    if (f.n[1] < -0.9 && f.L > 5) return grid(f.L, 1.2, 1.6, 1.4, 2.6);
    return [];
  } });
  K.fillPoly(B.conc, [[-691.2, 233.8], [-682.9, 234.0], [-682.9, 229.5], [-691.2, 229.5]], 0.06, 0.3); // dock apron
  // outbuilding (way/1095783106): brick service shed with a steel door
  plain(FX, 3.1, 2.8, { ops: (f) => (f.n[1] < -0.9 ? [{ s0: f.L / 2 - 0.5, y0: 0, s1: f.L / 2 + 0.5, y1: 2.2, t: 'door' }] : []) });

  // ---------------------------------------------------------------- site: front beds, walks, lamps, racks, benches, bin
  for (const [x0, x1] of [[-711.8, DOOR + MAIN[0][0] - 2.6], [DOOR + MAIN[0][0] + 2.6, -677.4]]) {
    const z0 = 297.3 + (x0 + 712.55) * 0.0187, z1 = 297.3 + (x1 + 712.55) * 0.0187;
    K.fillPoly(B.mulch, [[x0, z0], [x1, z1], [x1, z1 + 2.6], [x0, z0 + 2.6]], 0.045, 0.5);
    const pts = []; for (let x = x0 + 0.8; x < x1 - 0.5; x += 1.6) pts.push([x, 297.3 + (x + 712.55) * 0.0187 + 1.0]); K.shrubs(pts, 0.45, 0.65);
  }
  { const x = MAIN[0][0] + DOOR; K.fillPoly(B.conc, [[x - 2.3, 300.0], [x + 2.3, 300.0], [x + 1.6, 304.5], [x - 1.6, 304.5]], 0.05, 0.3);
    K.cyl(B.dark, x - 3.0, 300.5, 0.34, 0, 0.95, 10, 0.3); K.cyl(B.dark, x - 3.0, 300.5, 0.36, 0.95, 1.05, 10, 0.2); } // waste bin (arch128)
  const site = westSite(K, { id: 'fowler', centre: [-694, 266], r: 62, avoid: [data.gis.fwlr.ring, FX, LINK],
    lamps: [[-707, 304], [-682, 304], [-667, 283], [-668, 258], [-716, 262]],
    racks: [[-668.5, 290, Math.PI / 2, 5], [-716.5, 271.5, Math.PI / 2, 4]], benches: [[-700, 302.5, Math.PI, 1.8], [-689, 302.5, Math.PI, 1.8], [-670, 278, -Math.PI / 2, 1.8]],
    treeGap: 2.5 });

  const h = K.finish({ solids: [MAIN, WPROJ, EPROJ, WF, MID, EF, WING, STRIP, FX] /* the pieces, not gis.fwlr: the 1924 block's go to the room-kit interior */, centre: [-694, 266], trees: NOTREES ? [] : site.trees, stats: {} });
  const vx = -694, vz = 322, tx = -694, tz = 284;
  // room-kit interior from the FMS plan in the 1924 block (auto mode: collider-only stoop under the nine drawn steps)
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, replaces: ['way/283275001', 'way/1095783106'] }, { auto: true });
}
