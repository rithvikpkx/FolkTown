// Meredith Hall South (2020), 1225 First St. OSM way/859157050. build(G, zone) -> contract object. Kit: lib/alt-dorms-w-modern.js (team dorms-w).
// Read from reference/alt/meredith-south/ (ms-01 SE corner, ms-03/ms-04 west end + south face, ms-06/07 SE glass bay and colonnade, ms-08/09
// brick and window detail, ms-10/11/25 monument signs, ms-12 breezeway, ms-16..19 north faces under construction, ms-20/21 roof screen; notes.md)
// and the 2023 IndianaMap ortho (roof screens, penthouses):
//  - A 148 m bar along First St in three height blocks: the west block (x -844..-798) is ground + 7 = 8 storeys (~27 m); the middle block
//    (x -785..-751) ground + 6; the east block (x -751..-696) ground + 5, its north face angling to follow the old Meredith site.
//    Ground floor 4.8 m, upper floors 3.05 m, parapet 0.9 m.
//  - Running-bond dark red/brown brick; single tall two-pane punched windows (1.15 x 1.75 m) on ~3.1 m centres with precast sills and
//    darker soldier-course heads; a precast band under the top floor and a precast cap band over the ground floor; the ground floor
//    in the same brick with recessed horizontal banding and large green-tinted storefront windows (ms-04, ms-09, ms-17).
//  - Stacked glass lounge bays with white frames: the SW bay on the west end, the bay at the east block's SW corner (rising a storey above
//    it), the SE bay on the east end over the Panera/Qdoba colonnade, and the precast-framed glass stair/lounge tower beside the breezeway;
//    the 7 m breezeway is open at grade under a seven-storey glass bridge (ms-12).
//  - SE corner: ground floor recessed behind round white columns, storefront behind, cafe plaza with tables, planters and lamps (ms-01, ms-06).
//  - Flat white roofs with light precast coping; ribbed light-grey mechanical screens on each block (ms-20, ortho); brick penthouses.
//  - Two monument signs: black panel, cream serif lettering, cast-stone cap, brick plinth (ms-10, ms-25).
// Gaps: the north face is known only from construction photos (finished doors and landscaping assumed); the east end above the colonnade
// and the middle block's exact storey count are estimated.
// interior: the ground-floor community kitchen and study lounge (walkable, through the north courtyard storefront), the lobby
// behind the study's glass wall and the six glass-bay lounges (see-only) come from lib/meredith-south-interior.js (ms-13..15);
// the storefront, two First Street windows and the east glass bay are clear glass with stand-in rooms behind them.
import { DoubleSide } from 'three';
import { std } from './lib/common.js';
import { canvasTex } from './lib/g7-extras-kit.js';
import { kit } from './lib/g5-farwest-kit.js';
import { brickTex } from './lib/alt-dorms-w-tudor.js';
import { modernMats, facade, westSite, SU, SV } from './lib/alt-dorms-w-modern.js';
import { leafyShrubs } from './lib/alt-dorms-w-fh.js';
import { meredithSouthInterior } from './lib/meredith-south-interior.js'; // interior:

const CEN = [-773, 190];
const G0 = 4.8, ST = 3.05, PAR = 0.9;
const ups = (n) => Array.from({ length: n }, (_, i) => G0 + i * ST); // upper floor levels
const roofY = (n) => G0 + n * ST, topY = (n) => roofY(n) + PAR;
const NW = 7, NM = 6, NE = 5; // upper storeys per block
// footprints (OSM way/859157050, split into blocks at the breezeway and the glass bays)
const W = [[-842.34, 178.7], [-797.7, 178.65], [-797.7, 199.44], [-836.5, 199.44], [-836.5, 192.5], [-843.94, 192.39], [-844.01, 185.62], [-842.26, 185.6]];
const GBW = [[-842.3, 192.5], [-836.5, 192.5], [-836.5, 199.75], [-842.3, 199.75]]; // SW glass bay
const BR = [[-797.7, 182.6], [-790.7, 182.6], [-790.7, 192.7], [-797.7, 192.7]]; // glass bridge over the breezeway
const TWR = [[-790.7, 174.0], [-785.2, 174.0], [-785.2, 194.75], [-790.7, 194.75]]; // precast-framed glass stair/lounge tower
const M = [[-785.2, 174.0], [-751.3, 174.0], [-751.3, 194.85], [-785.2, 194.85]];
const GBE = [[-751.3, 194.85], [-745.5, 194.85], [-745.5, 202.0], [-751.3, 202.0]]; // glass bay at the east block's SW corner
const E = [[-751.3, 174.0], [-750.21, 174.0], [-750.21, 175.79], [-745.78, 175.75], [-745.72, 179.16], [-724.26, 183.81], [-712.34, 186.5], [-701.6, 189.03],
  [-696.24, 190.32], [-696.85, 194.59], [-698.7, 194.15], [-700.15, 200.28], [-702.67, 200.2], [-702.72, 202.0], [-745.5, 202.0], [-745.5, 194.85], [-751.3, 194.85]];
const COL = { x0: -727.2, x1: -702.72, z: 200.2 }; // SE colonnade: ground floor recessed to z 200.2 behind round columns
const RECT = [-846.2, 170, -694.5, 210.5]; // module extent (keeps the bbox diagonal under the loader's 160 m)

function msSignTex() { // ms-10/ms-25: black panel, small "PURDUE UNIVERSITY" header, cream serif name, thin border
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#17191c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d8c99e'; g.lineWidth = 6; g.strokeRect(20, 20, w - 40, h - 40);
    g.fillStyle = '#d8c99e'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 54px Georgia, "Times New Roman", serif'; g.fillText('PURDUE UNIVERSITY', w / 2, 84);
    g.fillRect(w * 0.2, 124, w * 0.6, 3);
    g.fillStyle = '#efe6c8'; g.font = 'bold 92px Georgia, "Times New Roman", serif'; g.fillText('MEREDITH', w / 2, 210);
    g.font = 'bold 62px Georgia, "Times New Roman", serif'; g.fillText('RESIDENCE HALL', w / 2, 304);
    g.font = 'bold 80px Georgia, "Times New Roman", serif'; g.fillText('SOUTH', w / 2, 404);
  }, { repeat: false });
}
function ribTex() { // horizontally ribbed light-grey metal screen panel (ms-20)
  return canvasTex(64, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 32) { const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, '#f0f0ec'); gr.addColorStop(0.55, '#d9dad6'); gr.addColorStop(0.8, '#b9bab6'); gr.addColorStop(1, '#ecece8'); g.fillStyle = gr; g.fillRect(0, y, w, 32); }
  });
}

export async function build() {
  const K = kit('meredith-south', modernMats({ seed: 64, brick: [124, 62, 54], far: { wall: '#7a3f37', bay: 3.1, storey: 3.05, ww: 1.15, wh: 1.75, sill: 0.75 } }, {
    brickD: std({ map: brickTex(65, [92, 46, 40]), roughness: 0.92 }), // darker soldier courses / recessed bands
    precast: std({ color: 0xdedcd5, roughness: 0.72 }), // light grey-white cast stone (ms-01, ms-12)
    groove: std({ color: 0x3a1f18, roughness: 1 }),
    sign: std({ map: msSignTex(), roughness: 0.55 }),
    rib: std({ map: ribTex(), roughness: 0.55, metalness: 0.3, side: DoubleSide }),
    soffit: std({ color: 0xeceae4, roughness: 0.7 }),
    rtu: std({ color: 0xbfc1bf, roughness: 0.6, metalness: 0.35 }),
    glassF: std({ color: 0x5d717c, roughness: 0.25, metalness: 0.5 }),
    tinted: std({ color: 0x2f3c3a, roughness: 0.15, metalness: 0.6 }),
    clearG: std({ color: 0xcfe3dc, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }), // interior: clear glass
  }), { FAR: 250 }); leafyShrubs(K);
  K.M.clearG.userData.clearGlass = true; K.M.clearG.name = 'meredith-south_clear_glass'; // interior:
  const { B, F } = K;
  const seg = (a, b, n) => K.face(a, b, n);
  const WIN = { w: 1.15, h: 1.75, sill: 0.75, cols: 2, rows: [], tint: [0.22, 0.27, 0.3], blinds: 0.45 }; // paired casements (ms-08, ms-17)
  const grid = (L, bay, mg, w = WIN.w) => { const n = Math.max(0, Math.floor((L - 2 * mg + bay - w) / bay)); return { n, bay, st: L / 2 - ((n - 1) * bay) / 2 }; };
  const SF = { dep: 0.18, reveal: B.precast, frame: B.frame, fw: 0.07, fd: 0.04, flatFrame: true, tint: [0.2, 0.3, 0.28], blinds: 0.15 }; // green-tinted storefront

  // ---------------------------------------------------------------- brick faces
  // nUp upper storeys; ground: 'shop' (storefront every other bay), 'win' (one window per two bays), 'none'; ext: extra holes + drawers
  function brickFace(f, nUp, o = {}) {
    const top = topY(nUp), L = f.L, mg = o.margin ?? 1.1, g = grid(L, 3.1, mg), holes = [...(o.holes ?? [])], gw = [], strips = o.strips ?? []; // strips: [[s, w]] (ms-12)
    const near = (c, pad) => strips.some(([sc, sw]) => Math.abs(c - sc) < sw / 2 + pad);
    const skip = (i, j, n) => o.skip?.(i, j, n) || near(g.st + i * g.bay, 0.9);
    for (const [sc, sw] of strips) holes.push([sc - sw / 2, G0 + 0.45, sc + sw / 2, roofY(nUp) - 0.35]);
    if (o.ground !== 'none') for (let i = 0; i < g.n; i++) {
      const c = g.st + i * g.bay; if (o.gskip?.(i, c)) continue;
      if (o.ground === 'shop' ? i % 2 === (o.par ?? 0) : o.ground === 'win' ? i % 3 === 1 : false) { const hw = o.ground === 'shop' ? 1.25 : 0.75; gw.push([c - hw, 0.55, c + hw, 3.85]); }
    }
    holes.push(...gw);
    const fr = facade(K, f, { floors: o.up === false ? [] : ups(nUp), top, win: WIN, bay: 3.1, margin: mg, holes, skip,
      bands: [[G0 - 0.42, G0 - 0.02, 0.07]], coping: { h: 0.32, o: 0.06, buf: 'coping' }, fbay: 3.1, fstorey: ST });
    gw.forEach(([s0, y0, s1, y1]) => { // interior: burnAt / clearAt keep the kit RNG in step (same draws as K.win's panes)
      const c = (s0 + s1) / 2, cols = s1 - s0 > 2 ? 2 : 1;
      if (o.burnAt?.(c) || o.clearAt?.(c)) { burn(cols * 2, SF.blinds); if (o.clearAt?.(c)) clearWin(f, s0, y0, s1, y1, cols, 3.05); return; }
      K.win(f, s0, y0, s1, y1, { ...SF, cols, rows: [3.05] });
    });
    for (const [sc, sw] of strips) strip(f, sc, nUp, sw);
    // corbelled darker brick heads over the upper windows (ms-08, ms-17)
    if (o.up !== false) for (let j = 0; j < nUp; j++) for (let i = 0; i < fr.n; i++) {
      if (skip(i, j, fr.n)) continue; const c = fr.st + i * fr.bay, y1 = ups(nUp)[j] + WIN.sill + WIN.h;
      K.quad(B.brickD, f, c - WIN.w / 2 - 0.12, y1, c + WIN.w / 2 + 0.12, y1 + 0.42, 0.014, SU, SV);
      K.quad(B.groove, f, c - WIN.w / 2 - 0.12, y1 + 0.2, c + WIN.w / 2 + 0.12, y1 + 0.23, 0.018);
    }
    // recessed horizontal banding on the ground floor (ms-09)
    for (const y of [0.42, 1.08, 1.74, 2.4, 3.06, 3.72]) K.wall(B.groove, f, 0, y, L, y + 0.05, holes, 1, 1, 0.006);
    return { ...fr, holes };
  }
  // interior: burn n kit panes' RNG draws (gcol, then the blind test and its two draws)
  const burn = (n, bl) => { for (let i = 0; i < n; i++) { K.R(); if (K.R() < bl) { K.R(); K.R(); } } };
  const rev = (f, s0, y0, s1, y1, dep, sill = true) => { const P = f.P, rv = B.precast; // K.win's reveals
    rv.q(P(s0, y0, 0), P(s0, y0, -dep), P(s0, y1, -dep), P(s0, y1, 0), 1, 1); rv.q(P(s1, y0, -dep), P(s1, y0, 0), P(s1, y1, 0), P(s1, y1, -dep), 1, 1);
    rv.q(P(s0, y1, 0), P(s0, y1, -dep), P(s1, y1, -dep), P(s1, y1, 0), 1, 1); if (sill) rv.q(P(s0, y0, -dep), P(s0, y0, 0), P(s1, y0, 0), P(s1, y0, -dep), 1, 1); };
  const fr2 = (s0, y0, s1, y1, f, oa, ob) => { K.quad(B.frame, f, s0, y0, s1, y1, oa); K.quad(B.frame, f, s1, y0, s0, y1, ob); }; // frame seen from both sides
  // interior: a clear storefront window (room behind): deep reveals, clear glass, a slim dark frame from both sides
  function clearWin(f, s0, y0, s1, y1, cols, ty) {
    const fw = 0.07, fb = (a0, b0, a1, b1) => fr2(a0, b0, a1, b1, f, -0.14, -0.22);
    rev(f, s0, y0, s1, y1, 0.35); K.quad(B.clearG, f, s0, y0, s1, y1, -0.18);
    fb(s0, y0, s1, y0 + fw); fb(s0, y1 - fw, s1, y1); fb(s0, y0, s0 + fw, y1); fb(s1 - fw, y0, s1, y1); fb(s0, ty - fw / 2, s1, ty + fw / 2);
    if (cols === 2) fb((s0 + s1) / 2 - fw / 2, y0, (s0 + s1) / 2 + fw / 2, y1);
  }
  // interior: the courtyard storefront into the community kitchen (north face, s 16.8..29.0: eight 1.525 m bays, the door in the
  // third, its leaves swung in by the interior lib), clear glass to a transom at 3.0, a shaded band above
  const DHN = 2.45; // storefront door head (interior lib DH)
  function storefrontN(f, s0, s1, ds0, ds1) {
    const H = 3.85, n = 8, bw = (s1 - s0) / n, mb = (a0, b0, a1, b1) => { K.blk(B.frame, f, a0, b0, a1, b1, -0.26, -0.14); K.quad(B.frame, f, a1, b0, a0, b1, -0.26); };
    rev(f, s0, 0, s1, H, 0.35, false);
    K.quad(B.clearG, f, s0, 0.02, ds0, 3.0, -0.2); K.quad(B.clearG, f, ds1, 0.02, s1, 3.0, -0.2); K.quad(B.clearG, f, ds0, DHN, ds1, 3.0, -0.2); K.quad(B.clearG, f, s0, 3.0, s1, H, -0.2);
    K.quad(B.soffit, f, s0, 3.0, s1, H, -0.22);
    for (let k = 0; k <= n; k++) { const s = s0 + k * bw; mb(k === 0 ? s : s - 0.035, 0, k === n ? s : s + 0.035, H); }
    mb(s0, 2.965, s1, 3.035); mb(ds0, DHN, ds1, DHN + 0.07); mb(s0, H - 0.07, s1, H);
    mb(s0, 0, ds0, 0.08); mb(ds1, 0, s1, 0.08);
  }
  // vertical strip window (west end, W block east end: ms-03, ms-12): stacked two-pane units in a white frame, floors 2..top
  const strip = (f, c, nUp, w = 1.4) => {
    const y0 = G0 + 0.45, y1 = roofY(nUp) - 0.35;
    K.curtain(f, c - w / 2, y0, c + w / 2, y1, { dep: 0.16, bay: w / 2, rows: ups(nUp).slice(1).flatMap((y) => [y - 0.25, y + 0.45]), mbuf: B.sash, mw: 0.08, md: 0.06, tw: 0.1, reveal: B.precast, tint: [0.24, 0.32, 0.3], blinds: 0.2, spandrel: ups(nUp).slice(1).map((_, k) => 1 + k * 2), sbuf: B.sash });
    K.blk(B.precast, f, c - w / 2 - 0.12, y0 - 0.12, c + w / 2 + 0.12, y0, -0.02, 0.06);
    return [c - w / 2, y0, c + w / 2, y1];
  };
  // glass skin on a face (free-standing at o +0.03 on a backing): white floor bands, thin sill transoms, white mullions
  function glass(f, s0, y0, s1, y1, floors, o = {}) {
    const rows = floors.filter((y) => y > y0 + 0.5 && y < y1 - 0.5).map((y) => y + 0.95);
    if (o.clear) { // interior: clear glass on the lounges (same mullions and transoms as K.curtain, its pane draws burnt), dark above the top ceiling
      const n = Math.max(1, Math.round((s1 - s0) / (o.bay ?? 1.85))), xs = Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n), ys = [y0, ...rows, y1];
      burn(n * (ys.length - 1), 0.08);
      K.quad(B.dark, f, s0, o.clear, s1, y1, -0.05); K.quad(B.clearG, f, s0, y0, s1, y1, 0.03);
      for (const x of xs) K.blk(B.sash, f, x - 0.035, y0, x + 0.035, y1, 0.03, 0.13);
      for (const y of ys) K.blk(B.sash, f, s0, y - 0.035, s1, y + 0.035, 0.03, 0.09);
    } else {
    K.quad(o.back ?? B.dark, f, s0, y0, s1, y1, -0.05);
    K.curtain(f, s0, y0, s1, y1, { dep: -0.03, bay: o.bay ?? 1.85, rows, mbuf: B.sash, mw: 0.07, md: 0.1, reveal: false, tint: o.tint ?? [0.26, 0.34, 0.34], blinds: 0.08 });
    }
    for (const y of floors) if (y >= y0 - 0.01 && y <= y1 + 0.01) K.blk(B.sash, f, s0, y - 0.17, s1, y + 0.17, -0.03, 0.12);
    K.blk(B.sash, f, s0, y0, s1, y0 + 0.3, -0.03, 0.14); K.blk(B.sash, f, s0 - 0.12, y1 - 0.5, s1 + 0.12, y1 + 0.02, -0.03, 0.16);
    K.blk(B.sash, f, s0 - 0.1, y0, s0 + 0.12, y1, -0.03, 0.16); K.blk(B.sash, f, s1 - 0.12, y0, s1 + 0.1, y1, -0.03, 0.16);
    K.quad(F.glassF, f, s0, y0, s1, y1, 0.05);
  }
  const shopfront = (f, s0, s1, o = {}) => { K.quad(B.dark, f, s0, 0, s1, G0 - 0.4, -0.25); K.curtain(f, s0, 0.02, s1, G0 - 0.42, { dep: -0.2, bay: o.bay ?? 1.6, rows: [3.0], mbuf: B.frame, mw: 0.08, md: 0.08, reveal: false, tint: [0.2, 0.3, 0.28], blinds: 0.1 }); K.blk(B.precast, f, s0, G0 - 0.42, s1, G0 - 0.05, -0.25, 0.06); K.quad(F.glassF, f, s0, 0, s1, G0, 0.05); };

  // ---------------------------------------------------------------- west block (8 storeys)
  { const tW = topY(NW);
    { const f = seg(W[2], W[3], [0, 1]); brickFace(f, NW, { ground: 'shop', par: 1, strips: [[f.at(-801.6, 199.44), 2.6]] }); } // south, First St; wide strip window by the breezeway (ms-12)
    brickFace(seg(W[0], W[1], [0, -1]), NW, { ground: 'win' }); // north
    { const f = seg(W[5], W[6], [-1, 0]), c = f.L / 2, h = [[c - 0.7, G0 + 0.45, c + 0.7, roofY(NW) - 0.35], [c - 0.75, 0.55, c + 0.75, 3.85]]; // west end projection with the strip window
      brickFace(f, NW, { ground: 'none', up: false, holes: h }); strip(f, c, NW); K.win(f, h[1][0], h[1][1], h[1][2], h[1][3], { ...SF, cols: 1, rows: [3.05] }); }
    for (const [a, b, n] of [[W[7], W[0], [-1, 0]], [W[6], W[7], [0, -1]], [W[4], W[5], [0, 1]]]) brickFace(seg(a, b, n), NW, { ground: 'none', up: false });
    { const f = seg(W[1], W[2], [1, 0]), s = (z) => f.at(-797.7, z), pa = s(183.4), pb = s(191.9), ba = Math.min(s(182.6), s(192.7)) - 1.0, bb = Math.max(s(182.6), s(192.7)) + 1.0; // east end: windows clear of the bridge, lobby storefront in the passage
      const sh = [Math.min(pa, pb), 0, Math.max(pa, pb), G0 - 0.42];
      brickFace(f, NW, { ground: 'none', holes: [sh], skip: (i, j, n) => { const c = grid(f.L, 3.1, 1.1).st + i * 3.1; return c > ba && c < bb; } }); shopfront(f, sh[0], sh[2]); }
    K.flatRoof(W, roofY(NW), { ph: PAR, t: 0.3, cop: 'precast', copO: 0 });
    // SW glass bay: west and south faces glazed from the 2nd floor, storefront below
    K.prism(B.dark, GBW, 0, tW, 1, 1, { top: false });
    for (const [a, b, n] of [[GBW[3], GBW[0], [-1, 0]], [GBW[2], GBW[3], [0, 1]]]) { const f = seg(a, b, n); glass(f, 0, G0, f.L, roofY(NW) + 0.4, ups(NW)); shopfront(f, 0.15, f.L - 0.15); K.blk(B.precast, f, -0.05, roofY(NW) + 0.4, f.L + 0.05, tW, -0.02, 0.1); }
    K.flatRoof(GBW, roofY(NW), { ph: PAR, t: 0.25, cop: 'precast', copO: 0 });
    K.box(B.brick, -833.5, roofY(NW), 188.5, -828, roofY(NW) + 3.0, 192.5, SU); K.box(B.precast, -833.7, roofY(NW) + 3.0, 188.3, -827.8, roofY(NW) + 3.25, 192.7); // penthouse
  }

  // ---------------------------------------------------------------- breezeway bridge (glass, 7 storeys over a 4.3 m clear passage) and the glass tower
  { const yb = 4.3, tB = topY(NW);
    for (const [a, b, n] of [[BR[3], BR[2], [0, 1]], [BR[0], BR[1], [0, -1]]]) { const f = seg(a, b, n); glass(f, 0.05, G0, f.L - 0.05, roofY(NW) + 0.3, ups(NW), { bay: 1.0 }); K.blk(B.precast, f, -0.02, yb, f.L + 0.02, G0 + 0.02, -0.02, 0.18); K.blk(B.precast, f, -0.02, roofY(NW) + 0.3, f.L + 0.02, tB, -0.02, 0.12); }
    B.soffit.q([-797.7, yb, 182.6], [-790.7, yb, 182.6], [-790.7, yb, 192.7], [-797.7, yb, 192.7], 1, 1);
    for (const z of [184.6, 187.6, 190.6]) for (const x of [-795.4, -793]) K.box(B.lampglass, x - 0.3, yb - 0.04, z - 0.3, x + 0.3, yb, z + 0.3);
    K.flatRoof(BR, roofY(NW), { ph: PAR - 0.1, t: 0.2, cop: 'precast', copO: 0 });
    // tower: precast frame, glass both long faces, precast sides, 8 storeys + a taller head
    const tT = tB + 0.5;
    K.prism(B.precast, TWR, 0, tT, 0.5, 0.5, { top: false });
    for (const [a, b, n] of [[TWR[3], TWR[2], [0, 1]], [TWR[0], TWR[1], [0, -1]]]) { const f = seg(a, b, n); glass(f, 0.9, G0, f.L - 0.35, roofY(NW) + 0.2, ups(NW), { back: B.precast, bay: 1.4 }); shopfront(f, 0.9, f.L - 0.35, { bay: 1.4 }); K.blk(B.precast, f, 0, roofY(NW) + 0.2, f.L, tT, 0, 0.14); K.quad(F.farW, f, 0, 0, f.L, tT, 0.04, 1 / 3.1, 1 / ST); }
    { const f = seg(TWR[0], TWR[3], [-1, 0]), s = (z) => f.at(-790.7, z); shopfront(f, Math.min(s(183.4), s(191.9)), Math.max(s(183.4), s(191.9))); }
    K.flatRoof(TWR, tT - 0.6, { ph: 0.6, t: 0.25, cop: 'precast', copO: 0.05 });
  }

  // ---------------------------------------------------------------- middle block (7 storeys)
  { { const f = seg(M[3], M[2], [0, 1]); brickFace(f, NM, { ground: 'shop', strips: [[f.at(-782.2, 194.85), 2.6]], clearAt: (c) => Math.abs(c - 9.2) < 0.15 || Math.abs(c - 15.4) < 0.15 }); } // interior: the study's windows
    { const f = seg(M[0], M[1], [0, -1]), sA = f.at(-768.1, 174), sB = f.at(-780.3, 174), dA = f.at(-771.15, 174), dB = f.at(-772.675, 174); // interior: storefront
      brickFace(f, NM, { ground: 'win', holes: [[sA, 0, sB, 3.85]], burnAt: (c) => c > sA && c < sB }); storefrontN(f, sA, sB, dA, dB); }
    brickFace(seg(M[1], M[2], [1, 0]), NM, { ground: 'none', up: false }); // above the east block, otherwise hidden
    K.flatRoof(M, roofY(NM), { ph: PAR, t: 0.3, cop: 'precast', copO: 0 });
  }

  // ---------------------------------------------------------------- east block (6 storeys) + its glass bays and the SE colonnade
  { const tE = topY(NE), tG = topY(NM);
    // south face, First St: colonnade at the east end
    { const f = seg(E[13], E[14], [0, 1]), sA = f.at(COL.x0, 202), sB = f.at(COL.x1, 202), s0 = Math.min(sA, sB), s1 = Math.max(sA, sB), dep = 202 - COL.z;
      brickFace(f, NE, { ground: 'shop', holes: [[s0, -0.5, s1 + 0.01, G0 - 0.4]], gskip: (i, c) => c > s0 - 1.4 && c < s1 + 1.4 });
      B.brick.q(f.P(s0, 0, 0), f.P(s0, 0, -dep), f.P(s0, G0 - 0.4, -dep), f.P(s0, G0 - 0.4, 0), 1, 1); // recess return
      K.quad(B.dark, f, s0, 0, s1, G0 - 0.42, -dep - 0.05);
      K.curtain(f, s0, 0.02, s1, G0 - 0.45, { dep: dep - 0.03, bay: 1.7, rows: [3.0], mbuf: B.frame, mw: 0.08, md: 0.08, reveal: false, tint: [0.2, 0.28, 0.27], blinds: 0.1 });
      const sp = f.P(s1, G0 - 0.4, 0); B.soffit.q(f.P(s0, G0 - 0.4, 0), f.P(s0, G0 - 0.4, -dep), f.P(s1, G0 - 0.4, -dep), sp, 1, 1);
      for (let k = 0; k <= 5; k++) { const p = f.P(s0 + 1.2 + ((s1 - s0 - 1.5) * k) / 5, 0, -0.75); K.cyl(B.sash, p[0], p[2], 0.3, 0, G0 - 0.4, 14); K.cyl(B.sash, p[0], p[2], 0.36, G0 - 0.62, G0 - 0.4, 14); }
      for (let k = 0; k < 5; k++) { const p = f.P(s0 + 3 + k * 4.6, G0 - 0.4, -0.95); K.box(B.lampglass, p[0] - 0.25, G0 - 0.44, p[2] - 0.25, p[0] + 0.25, G0 - 0.4, p[2] + 0.25); }
    }
    // SE glass bay over the colonnade (ms-01, ms-06, ms-07), the brick pier and the short return
    for (const [a, b, n] of [[E[10], E[11], [1, 0]], [E[11], E[12], [0, 1]]]) { const f = seg(a, b, n); glass(f, 0, G0, f.L, roofY(NE) + 0.3, ups(NE)); shopfront(f, 0.1, f.L - 0.1); K.blk(B.precast, f, -0.05, roofY(NE) + 0.3, f.L + 0.05, tE, -0.02, 0.1); }
    { const f = seg(E[12], E[13], [1, 0]); brickFace(f, NE, { ground: 'none', up: false, holes: [[-0.1, -0.5, f.L + 0.1, G0 - 0.4]] }); }
    { const p = [-702.45, 201.7]; K.cyl(B.sash, p[0], p[1], 0.3, 0, G0 - 0.4, 14); }
    for (const [a, b, n] of [[E[8], E[9], [1, 0]], [E[9], E[10], [0, 1]]]) brickFace(seg(a, b, n), NE, { ground: 'none', up: false });
    // north faces (angled) and the NE corner face
    for (let i = 3; i <= 7; i++) { const f = seg(E[i], E[i + 1], [0.2, -1]); if (f.L > 4) brickFace(f, NE, { ground: 'win', margin: 0.9 }); else brickFace(f, NE, { ground: 'none', up: false }); }
    for (let i = 0; i < 3; i++) brickFace(seg(E[i], E[i + 1], i === 1 ? [1, 0] : [0, -1]), NE, { ground: 'none', up: false });
    K.flatRoof(E, roofY(NE), { ph: PAR, t: 0.3, cop: 'precast', copO: 0 });
    // glass bay at the SW corner of the east block, one storey above it (ms-01, ms-03, ms-04)
    // interior: the precast prism opened behind the clear glass (solid below G0 and at the corners)
    for (const [a, b, n] of [[GBE[0], GBE[1], [0, -1]], [GBE[1], GBE[2], [1, 0]]]) { const f = seg(a, b, n); K.quad(B.precast, f, 0, 0, f.L, tG, 0, 0.5, 0.5); }
    for (const [a, b, n] of [[GBE[3], GBE[0], [-1, 0]], [GBE[2], GBE[3], [0, 1]]]) { const f = seg(a, b, n); K.quad(B.precast, f, 0, 0, f.L, G0, 0, 0.5, 0.5); K.quad(B.precast, f, 0, G0, 0.25, tG, 0, 0.5, 0.5); K.quad(B.precast, f, f.L - 0.25, G0, f.L, tG, 0, 0.5, 0.5); }
    for (const [a, b, n] of [[GBE[3], GBE[0], [-1, 0]], [GBE[2], GBE[3], [0, 1]]]) { const f = seg(a, b, n); glass(f, 0.25, G0, f.L - 0.25, roofY(NM) + 0.3, ups(NM), { clear: ups(NM)[NM - 1] + 2.86 }); shopfront(f, 0.25, f.L - 0.25); K.blk(B.precast, f, -0.05, roofY(NM) + 0.3, f.L + 0.05, tG, -0.02, 0.1); }
    K.flatRoof(GBE, roofY(NM), { ph: PAR, t: 0.25, cop: 'precast', copO: 0 });
  }

  // ---------------------------------------------------------------- roofscape: ribbed mechanical screens with units inside, penthouses, vents
  const screen = (x0, z0, x1, z1, y) => {
    const h = 2.6, r = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    for (let i = 0; i < 4; i++) { const a = r[i], b = r[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]); B.rib.q([a[0], y + 0.35, a[1]], [b[0], y + 0.35, b[1]], [b[0], y + 0.35 + h, b[1]], [a[0], y + 0.35 + h, a[1]], 1, 1, [[0, 0], [L / 1.2, 0], [L / 1.2, h / 2.4], [0, h / 2.4]]); }
    for (const [x, z] of r) K.box(B.steel, x - 0.08, y, z - 0.08, x + 0.08, y + 0.4 + h, z + 0.08);
    const nx = Math.max(1, Math.floor((x1 - x0) / 4.5)); for (let k = 0; k < nx; k++) { const cx = x0 + ((k + 0.5) * (x1 - x0)) / nx; K.obox(B.rtu, cx, (z0 + z1) / 2, 0, 1.6, (z1 - z0) * 0.3, y, y + 1.8); K.cyl(B.dark, cx + 0.6, (z0 + z1) / 2, 0.45, y + 1.8, y + 1.9, 10); }
    K.box(F.rib, x0, y, z0, x1, y + 0.35 + h, z1);
  };
  screen(-820.5, 183.5, -805, 193.5, roofY(NW));
  screen(-768.2, 178.5, -754, 189.5, roofY(NM));
  screen(-743.5, 186, -729, 197, roofY(NE));
  K.box(B.brick, -716, roofY(NE), 190, -711.5, roofY(NE) + 2.9, 194, SU); K.box(B.precast, -716.2, roofY(NE) + 2.9, 189.8, -711.3, roofY(NE) + 3.15, 194.2);
  K.box(B.brick, -778, roofY(NM), 178, -773.5, roofY(NM) + 2.9, 182, SU); K.box(B.precast, -778.2, roofY(NM) + 2.9, 177.8, -773.3, roofY(NM) + 3.15, 182.2);
  { const R = K.R; for (let i = 0; i < 30; i++) { const b = i % 3, x = b === 0 ? -840 + R() * 40 : b === 1 ? -783 + R() * 30 : -742 + R() * 38, z = b === 2 ? 186 + R() * 13 : 181 + R() * 15, y = b === 0 ? roofY(NW) : b === 1 ? roofY(NM) : roofY(NE); K.cyl(B.steel, x, z, 0.1 + R() * 0.08, y, y + 0.4 + R() * 0.4, 8); } }

  // ---------------------------------------------------------------- grounds
  // SE cafe plaza: paving, black tables and chairs, planters, benches (ms-01, ms-06)
  K.fillPoly(B.conc, [[-728, 202], [-702.72, 202], [-702.6, 200.2], [-700.15, 200.28], [-698.7, 194.15], [-696.0, 194.2], [-695.2, 209.5], [-728, 209.5]], 0.045, 0.3);
  K.fillPoly(B.conc, [[-728, 200.2], [-702.72, 200.2], [-702.72, 202], [-728, 202]], 0.046, 0.3);
  for (const [x, z] of [[-724, 204.6], [-719.5, 206.8], [-715, 204.6], [-710.5, 206.8], [-706, 204.6], [-699, 203.5], [-699, 198.5]]) {
    K.cyl(B.iron, x, z, 0.04, 0, 0.72, 6); K.cyl(B.iron, x, z, 0.38, 0.72, 0.75, 12); K.cyl(B.iron, x, z, 0.25, 0, 0.03, 8);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + x, cx = x + Math.cos(a) * 0.68, cz = z + Math.sin(a) * 0.68; K.obox(B.iron, cx, cz, a, 0.2, 0.2, 0.44, 0.47); K.obox(B.iron, cx + Math.cos(a) * 0.2, cz + Math.sin(a) * 0.2, a, 0.02, 0.2, 0.47, 0.88); for (const [u, v] of [[-0.17, -0.17], [0.17, 0.17], [-0.17, 0.17], [0.17, -0.17]]) K.cyl(B.iron, cx + u, cz + v, 0.015, 0, 0.44, 4); }
  }
  for (const [x, z] of [[-727, 208.2], [-721, 208.8], [-713, 208.8], [-704, 208.4]]) { K.box(B.precast, x - 0.6, 0, z - 0.6, x + 0.6, 0.55, z + 0.6); K.shrubs([[x, z]], 0.5, 1.1); }
  // monument signs: SE corner of the plaza and mid-block on First St near the breezeway (ms-10, ms-11, ms-25)
  for (const [x, z, a] of [[-700.5, 207.2, -0.45], [-803.5, 203.2, 0]]) {
    const c = Math.cos(a), s = Math.sin(a), P = (u, y, v) => [x + c * u - s * v, y, z + s * u + c * v];
    K.obox(B.brick, x, z, a, 1.45, 0.32, 0, 0.55); K.obox(B.signboard, x, z, a, 1.3, 0.2, 0.55, 1.75); K.obox(B.precast, x, z, a, 1.45, 0.32, 1.75, 1.87);
    B.sign.q(P(-1.25, 0.6, 0.205), P(1.25, 0.6, 0.205), P(1.25, 1.7, 0.205), P(-1.25, 1.7, 0.205), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    B.sign.q(P(1.25, 0.6, -0.205), P(-1.25, 0.6, -0.205), P(-1.25, 1.7, -0.205), P(1.25, 1.7, -0.205), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    K.fillPoly(B.mulch, [P(-2.2, 0, -1.1), P(2.2, 0, -1.1), P(2.2, 0, 1.3), P(-2.2, 0, 1.3)].map((q) => [q[0], q[2]]), 0.035, 0.5);
    K.shrubs([P(-1.8, 0, 0.6), P(1.8, 0, 0.6)].map((q) => [q[0], q[2]]), 0.45, 0.7);
  }
  // breezeway paving and bike hoops along both sides of the passage (ms-12)
  K.fillPoly(B.conc, [[-797.6, 180.6], [-790.8, 180.6], [-790.8, 199.6], [-797.6, 199.6]], 0.048, 0.3);
  // shrub beds along the base of the south faces
  const bed = (x0, x1, z0, z1, skip = () => false) => { K.fillPoly(B.mulch, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.035, 0.5); const pts = []; for (let x = x0 + 0.8; x < x1 - 0.5; x += 1.25) if (!skip(x)) pts.push([x, (z0 + z1) / 2]); K.shrubs(pts, 0.5, 0.75); };
  bed(-834.5, -809.8, 199.6, 201.0); bed(-783.5, -770.8, 195.0, 197.0); bed(-769.2, -752.5, 195.0, 197.0); bed(-744.5, -728.5, 202.15, 203.2);
  const site = westSite(K, { id: 'meredith-south', centre: CEN, r: 95, rect: RECT, avoid: [W, GBW, TWR, M, GBE, E, BR],
    lamps: [[-840, 207.2], [-822, 207.2], [-786.5, 206.5], [-768, 206.5], [-750, 206.5], [-733, 207.5], [-696.5, 199], [-830, 172], [-800, 172], [-770, 172], [-745, 173.5], [-722, 180], [-703, 186]],
    racks: [[-843.8, 202.4, 0, 7], [-843.8, 204.6, 0, 7], [-843.8, 206.8, 0, 7], [-797.0, 187.6, Math.PI / 2, 8], [-791.4, 187.6, Math.PI / 2, 8], [-776, 200.5, 0, 6], [-737, 205.8, 0, 5]],
    benches: [[-722, 201.2, 0], [-712, 201.2, 0], [-760, 171.5, Math.PI]],
    noTree: [[-794, 190, 6], [-712, 205, 9], [-803.5, 203.2, 3], [-700.5, 207.2, 3]], treeGap: 3.5,
  });

  // solids: the colonnade recess and the breezeway stay walkable (the bridge is not a solid)
  const Es = E.map(([x, z]) => [x, z]); Es.splice(13, 2, [-702.72, COL.z], [COL.x0, COL.z], [COL.x0, 202.0], [-745.5, 202.0]);
  // interior: stand-in rooms behind the clear glass (seen past the interior's show distance, before its meshes are built), set
  // back of the interior's own surfaces, facing into the rooms; openings left open
  { const S = B.soffit, R4 = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const wl = (a, b, n, y0, y1, holes = []) => { const f = seg(a, b, n), hs = holes.map(([x0, h0, x1, h1]) => { const p = f.at(x0, a[1]), q = f.at(x1, a[1]); return [Math.min(p, q), h0, Math.max(p, q), h1]; }); K.wall(S, f, 0, y0, f.L, y1, hs); };
    const ceil = (x0, z0, x1, z1, y) => S.q([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], 1, 1);
    K.fillPoly(B.conc, R4(-780.85, 174.35, -765.15, 194.5), -0.02, 0.3); ceil(-780.85, 174.35, -765.15, 194.5, 3.93);
    wl([-780.85, 174.35], [-780.85, 184.0], [1, 0], 0, 3.93); wl([-767.45, 174.35], [-767.45, 184.0], [-1, 0], 0, 3.93);
    wl([-765.15, 184.2], [-765.15, 194.5], [-1, 0], 0, 3.93); wl([-785.05, 184.2], [-785.05, 194.5], [1, 0], 0, 3.93);
    wl([-780.85, 174.32], [-767.45, 174.32], [0, 1], 0, 3.93, [[-780.3, 0, -768.1, 3.0]]); // behind the storefront wall
    for (const [z, n] of [[184.03, [0, -1]], [184.17, [0, 1]]]) wl([-780.85, z], [-765.15, z], n, 0, 3.93, [[-780.25, 0, -779.15, 2.2], [-777.0, 1.05, -768.2, 2.55]]); // partition
    wl([-785.05, 194.53], [-765.15, 194.53], [0, -1], 0, 3.93, [[-777.25, 0.55, -774.75, 3.85], [-771.05, 0.55, -768.55, 3.85]]); // First Street wall
    wl([-751.3, 194.88], [-745.53, 194.88], [0, 1], G0, roofY(NM)); wl([-745.53, 194.88], [-745.53, 202.0], [-1, 0], G0, roofY(NM)); // glass bay
    for (const yf of ups(NM)) { K.fillPoly(B.conc, R4(-751.3, 194.88, -745.53, 202.0), yf - 0.01, 0.3); ceil(-751.3, 194.88, -745.53, 202.0, yf + 2.9); }
  }
  // interior: the middle block's footprint solid is replaced by the interior's shell and furniture colliders
  const I = meredithSouthInterior(0);
  const h = K.finish({ solids: [W, GBW, TWR, GBE, Es, ...I.solids], centre: CEN, trees: site.trees, stats: {} });
  h.boxes = I.boxes; h.interiorBoxes = I.interiorBoxes; h.navOpen = I.navOpen; h.lights = I.lights; h.interior = I.interior;
  h.covers = [W, GBW, TWR, M, GBE, Es]; // hotspot covers: full footprints
  return { ...h, view: { x: -773, z: 236 }, replaces: ['way/859157050'] };
}
