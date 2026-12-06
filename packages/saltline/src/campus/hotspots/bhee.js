// Hotspot `bhee` (academic-eng): Max W & Maileen Brown Family Hall of Electrical Engineering (the 1924 Electrical Engineering
// Building, renovated 2023-25; OSM way/158307860, LiDAR 18.6 m), on the NE side of the Purdue Mall at 465 Northwestern Ave.
// build(G, zone) -> { id, group, solids, clear, view, update, stats }.
// Plan: the OSM ring in the diagonal mall grid (frame O = west corner (130, -168.3); a = metres NE, b = metres SE). Esri ortho
// (tools/alt-academic-eng/ortho.py, roofs corrected for ~0.28 m/m northward parallax) gives a U of 4-level wings with red clay
// tile hip-on-flat roofs (eave 15.95 m, flat tops at 18.6 m = LiDAR): NW wing on the mall (b 0..16.5), NE wing on Northwestern
// Ave (a 41..57) and a deeper SE wing (b 44..69.4); the U's mouth (SW) is filled by the light-roofed high-voltage lab block
// (17.6 m) with a one-storey service annex and loading doors; a 7 m courtyard infill with a skylight; a 3-storey SE annex
// (b 79.5..98.9, eave 12.55, same detailing) joined by a two-storey link and a glazed entry pavilion facing the ME plaza.
// Facade (Purdue ECE "century" photo 2025, front on Northwestern Ave; reference/alt/bhee/): Flemish-bond red-brown brick with dark
// headers; limestone base, water table 2.72-3.05, brick pilasters between 3.45 m bays capped in limestone at 11.7-12.0; limestone
// frieze 12.0-13.4 (central 26 m panel incised ELECTRICAL ENGINEERING, elsewhere two narrow bands); attic storey; dark green
// copper dentil cornice 15.3-15.95; black steel 3x4-light windows (some with window AC units in the top light), half-basement
// 2x2 windows; three limestone door surrounds with dark doors up three steps, white letters MAX W AND MAILEEN BROWN FAMILY HALL.
// Site: beds with clipped shrubs and conical evergreens, a low black fence, Purdue lamp posts, bike racks, benches, street trees.
// LOD: near (< FAR m from the plan centre) full detail; far a < 5k-tri massing with baked facade texture (?far=1 forces it).
// Walk-in interior (lib/alt-academic-eng-int-bhee.js: entrance hall + stair, undergraduate wing corridor, teaming lounge, HKN
// hub, collaboration platform): the RING solid is cut by its keyhole behind the centre door, and a veil (bhee-veil: the centre
// door's leaves and the parallax glass of the front windows the interior looks out of) hides while the interior is shown.
import { Color, Group, MeshStandardMaterial, Vector2 } from 'three';
import { tex } from './lib/common.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import { lodPump } from './lib/g7-extras-kit.js';
import { MATS, PROTO } from '../env/furniture.js';
import { buildWalkTrees } from '../env/trees.js';
import {
  frame, brickTex, stoneTex, tileTex, copperTex, textTex, farTex, holey, reveals, steelWindow, hipPoly, flatRoof, textQuad, inst,
  triCount, drawCount, addBufs, Buf, std, rng, canvasTex, makeFace, fq, fBox, xBox, tube, vCyl, blob, fillPoly,
} from './lib/alt-academic-eng-bhee-kit.js';
import { bheeInterior, bheeNotch } from './lib/alt-academic-eng-int-bhee.js';

const ID = 'bhee';
const fr = frame([130, -168.3]);
// OSM ring in the local frame (a, b)
const LRING = [[0, 7.5], [0, 18.5], [1.2, 18.6], [1.3, 21.5], [-3.4, 21.5], [-3.5, 39.3], [1.2, 39.4], [1.2, 50.7], [-0.1, 50.7], [-0.1, 61], [-3.8, 60.9],
  [-3.8, 69.7], [-6.2, 72.8], [-3.1, 75.2], [3, 80], [3.4, 79.5], [6.2, 79.5], [6.1, 98.9], [43.4, 98.8], [43.3, 80.1], [28.3, 80.1], [28.3, 69.4], [57, 69.4],
  [57, 0], [40.7, -0.1], [37.5, 0], [0, 0]];
const RING = LRING.map(([a, b]) => fr.P(a, b));
// the solid ring with the interior's keyhole spliced into the NE front (between [57, 69.4] and [57, 0])
const CUT = [...LRING.slice(0, 23), ...bheeNotch(), ...LRING.slice(23)].map(([a, b]) => fr.P(a, b));
const C = fr.P(28, 49), FAR = 260;
const KB = 1 / 1.22, KS = 1 / 1.5; // brick / stone uv scales
// facade specs (heights above the mall grade, m): rows = [y0, y1, cols, rows, width]
const MAIN = { base: 0.3, wt: [2.72, 3.05], pz: 3.05, cap: [11.7, 12.0], fr: [12.0, 13.4], mo: [13.4, 13.56], top: 15.4, cor: 15.88, eave: 16.6,
  rows: [[0.55, 2.35, 2, 2, 1.72], [4.25, 7.0, 3, 4, 1.72], [8.7, 11.4, 3, 4, 1.72], [13.75, 15.2, 3, 2, 1.72]], fullFrieze: false };
const W4S = { base: 0.3, wt: [2.72, 3.05], pz: 3.05, cap: [8.6, 8.9], fr: [8.9, 9.9], mo: [9.9, 10.05], top: 11.9, cor: 12.22, eave: 12.55,
  rows: [[0.55, 2.35, 2, 2, 1.72], [4.2, 7.9, 3, 4, 1.72], [10.3, 11.6, 3, 2, 1.72]], fullFrieze: true };

function louvreTex() {
  return canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#c9cbc8'; g.fillRect(0, 0, w, h); for (let y = 2; y < h; y += 6) { g.fillStyle = '#7d817f'; g.fillRect(2, y, w - 4, 2); } g.strokeStyle = '#8d908d'; g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2); });
}

export async function build(G, zone) {
  const R = rng(1924);
  // ---------------------------------------------------------------- materials
  const bt = brickTex({ seed: 3, vary: 44, head: [76, 38, 32] }), b2 = brickTex({ seed: 8, flemish: false, base: [150, 74, 54], head: [120, 60, 44], vary: 22 });
  const stoneMap = stoneTex({ seed: 5, base: [214, 207, 190] });
  const signT = textTex('MAX W AND MAILEEN BROWN FAMILY HALL', { font: '700 170px "Helvetica Neue", Arial, sans-serif', spacing: 18, incised: false, color: '#f4f2ee' });
  const incT = textTex('ELECTRICAL ENGINEERING', { font: '400 170px "Times New Roman", Georgia, serif', spacing: 150, incised: true });
  const conc = tex('walk/concrete-albedo.jpg');
  const M = {
    brick: std({ map: bt.col, normalMap: bt.nrm, normalScale: new Vector2(0.7, 0.7), roughness: 0.9 }),
    brick2: std({ map: b2.col, normalMap: b2.nrm, normalScale: new Vector2(0.6, 0.6), roughness: 0.9 }),
    stone: std({ map: stoneMap, roughness: 0.82 }),
    tile: std({ map: tileTex({ seed: 9, base: [156, 70, 50] }), roughness: 0.72 }),
    flat: std({ color: 0x3c3e41, roughness: 0.95 }), light: std({ color: 0xb9bbb9, roughness: 0.9 }), white: std({ color: 0xe9e9e4, roughness: 0.6 }),
    copper: std({ map: copperTex({ seed: 11 }), roughness: 0.6, metalness: 0.3 }), dentil: std({ map: copperTex({ seed: 12, dentil: true }), roughness: 0.6, metalness: 0.3 }),
    frame: std({ color: 0x1f2123, roughness: 0.5, metalness: 0.5 }),
    glass: parallaxGlassMaterial({ room: [3.45, 4.4, 6], lit: 0.12, seed: 19, strength: 0.4, color: 0x34404a, envMapIntensity: 1.25 }),
    glassP: parallaxGlassMaterial({ room: [3.2, 4.6, 9], lit: 0.85, seed: 3, strength: 0.9 }),
    glassD: std({ color: 0x232a30, roughness: 0.1, metalness: 0.6 }),
    louvre: std({ map: louvreTex(), roughness: 0.6 }), door: std({ color: 0x3a3f44, roughness: 0.45, metalness: 0.55 }),
    metal: std({ color: 0x9a9d9e, roughness: 0.6, metalness: 0.4 }), black: std({ color: 0x151617, roughness: 0.45, metalness: 0.5 }),
    conc: std({ map: conc, color: 0xe2ded6, roughness: 0.92 }), mulch: std({ color: 0x3b2a1e, roughness: 1 }),
    shrub: std({ color: 0x35512a, roughness: 0.9 }), shrub2: std({ color: 0x4f6c34, roughness: 0.9 }), ever: std({ color: 0x1f3a22, roughness: 0.9 }), hydr: std({ color: 0xc9d6a4, roughness: 0.9 }),
    sign: new MeshStandardMaterial({ map: signT, emissive: 0xffffff, emissiveMap: signT, emissiveIntensity: 0.35, transparent: true, alphaTest: 0.4, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    inc: new MeshStandardMaterial({ map: incT, transparent: true, alphaTest: 0.25, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  const B = {}; for (const k of Object.keys(M)) B[k] = new Buf(M[k]);
  const VB = { glass: new Buf(M.glass), door: new Buf(M.door), glassD: new Buf(M.glassD), metal: new Buf(M.metal) }; // the veil
  const WIN = { rev: B.brick, glass: B.glass, frame: B.frame, sill: B.stone, louvre: B.louvre };
  const WINV = { ...WIN, glass: VB.glass };
  const WIN2 = { rev: B.brick2, glass: B.glass, frame: B.frame, sill: B.stone, louvre: B.louvre };

  const rectL = (a0, a1, b0, b1) => fr.rect(a0, a1, b0, b1);
  const face = (a0, b0, a1, b1, mass) => makeFace(fr.P(a0, b0), fr.P(a1, b1), mass);
  const W1 = rectL(0, 57, 0, 16.5), W2 = rectL(41, 57, 0, 69.4), W3 = rectL(0, 57, 44, 69.4), W4 = rectL(6.2, 43.4, 79.5, 98.9);
  const HV = rectL(0, 15.5, 17.5, 42.5), AN = rectL(-3.4, 0, 21.5, 39.3), P1 = rectL(-3.8, 0, 61, 69.4), LK = rectL(0, 28.3, 69.4, 79.5);

  // ---------------------------------------------------------------- doorways
  // double door recessed dep into an opening [c-half, c+half] x [y0, yH], transom above yT
  // veil: the leaves (below the transom bar) go to the veil buffers (the interior swings them open)
  function doorway(f, c, { half = 0.95, y0 = 0.45, yT = 3.0, yH = 3.35, dep = 0.3, surround = true, veil = false } = {}) {
    reveals(B.stone, f, c - half, y0, c + half, yH, dep, 0, KS);
    const L = veil ? VB : B;
    if (veil) { fq(VB.door, f, c - half, y0, c + half, yT - 0.04, -dep); fq(B.door, f, c - half, yT - 0.04, c + half, yH, -dep); }
    else fq(B.door, f, c - half, y0, c + half, yH, -dep);
    for (const [a, b] of [[c - half + 0.06, c - 0.03], [c + 0.03, c + half - 0.06]]) {
      fq(L.glassD, f, a + 0.12, y0 + 0.75, b - 0.12, yT - 0.18, -dep + 0.02);
      fBox(L.metal, f, a + 0.1, b - 0.1, -dep + 0.02, -dep + 0.07, y0 + 0.95, y0 + 1.0);
    }
    fBox(B.door, f, c - half, c + half, -dep, -dep + 0.04, yT - 0.04, yT + 0.04);
    fq(B.glassD, f, c - half + 0.08, yT + 0.06, c + half - 0.08, yH - 0.05, -dep + 0.02);
    if (surround) { // limestone surround: jambs, head block, projecting cap
      fBox(B.stone, f, c - half - 0.3, c - half, 0, 0.16, 0.3, yH, KS); fBox(B.stone, f, c + half, c + half + 0.3, 0, 0.16, 0.3, yH, KS);
      fBox(B.stone, f, c - half - 0.3, c + half + 0.3, 0, 0.2, yH, yH + 0.95, KS);
      fBox(B.stone, f, c - half - 0.45, c + half + 0.45, 0, 0.3, yH + 0.95, yH + 1.27, KS);
      fBox(B.stone, f, c - half - 0.38, c + half + 0.38, 0, 0.24, yH + 0.88, yH + 0.95, KS);
    }
    return [c - half, y0, c + half, yH];
  }
  // stair of n steps (0.15 rise) in front of face f over s0..s1, landing depth land
  function steps(f, s0, s1, n = 3, land = 1.5, run = 0.35, rails = []) {
    for (let k = 0; k < n; k++) fBox(B.stone, f, s0, s1, 0, land + run * (n - 1 - k), 0, 0.15 * (k + 1), KS);
    for (const s of rails) {
      const o0 = land + run * n + 0.15, o1 = land - 0.2, h = 0.15 * n;
      tube(B.black, f.P(s, 0, o0), f.P(s, 0.95, o0), 0.025, 5); tube(B.black, f.P(s, h, o1), f.P(s, h + 0.95, o1), 0.025, 5);
      tube(B.black, f.P(s, 0.95, o0), f.P(s, h + 0.95, o1), 0.025, 5);
    }
  }

  // ---------------------------------------------------------------- classical facade
  // f face; sp spec; n bays between corner piers cp; entr = bay indices of the main entrance; door = bay index of a single door;
  // skip = [s0,y0,s1,y1] rects where another mass covers the wall (nothing drawn); blank = rects with wall but no windows;
  // panel = [s0,s1] frieze panel (MAIN); inc = incised text over the panel; ci = face index (tiny y offsets against z-fight)
  // veil = { door: bay index whose leaves are veiled, win: bay indices whose row-1 (and entrance) windows get the veil's glass }
  function classical(f, sp, { s0 = 0, s1 = f.L, n, cp = 2.6, entr = null, door = null, skip = [], blank = [], panel = null, inc = false, sign = false, louvres = 0.3, ci = 0, doorSteps = true, veil = null } = {}) {
    const bw = (s1 - s0 - 2 * cp) / n, cen = (i) => s0 + cp + bw * (i + 0.5), edge = (i) => s0 + cp + bw * i;
    const hit = (L, a, b, y0, y1) => L.some((k) => a < k[2] && b > k[0] && y0 < k[3] && y1 > k[1]);
    const band = (buf, o0, o1, y0, y1, ext, k = KS) => {
      let segs = [[s0 - ext, s1 + ext]];
      for (const q of skip) if (y0 < q[3] && y1 > q[1]) segs = segs.flatMap(([a, b]) => (b <= q[0] || a >= q[2] ? [[a, b]] : [[a, Math.min(b, q[0])], [Math.max(a, q[2]), b]].filter(([x, y]) => y - x > 0.05)));
      for (const [a, b] of segs) fBox(buf, f, a, b, o0, o1, y0, y1, k);
    };
    const holes = [...skip];
    const dy = ci * 0.0021;
    for (let i = 0; i < n; i++) {
      const c = cen(i);
      if (entr && entr.includes(i)) {
        holes.push(doorway(f, c, { veil: veil?.door === i }));
        const r = [c - 0.86, 6.4, c + 0.86, 9.1]; holes.push(r); steelWindow(veil?.win.includes(i) ? WINV : WIN, f, r[0], r[2], r[1], r[3], { cols: 3, rows: 4, dep: 0.22, revK: KB });
        const a = sp.rows[sp.rows.length - 1]; const ra = [c - a[4] / 2, a[0], c + a[4] / 2, a[1]]; holes.push(ra); steelWindow(WIN, f, ra[0], ra[2], ra[1], ra[3], { cols: a[2], rows: a[3], dep: 0.2, revK: KB });
        continue;
      }
      sp.rows.forEach(([y0, y1, cols, rows, w], ri) => {
        if (door === i && ri <= 1) { if (ri === 0) { holes.push(doorway(f, c, { half: 0.8 })); if (doorSteps) steps(f, c - 1.6, c + 1.6, 3, 1.4, 0.35, [c - 1.3, c + 1.3]); } return; }
        const r = [c - w / 2, y0, c + w / 2, y1];
        if (hit(skip, r[0] - 0.1, r[2] + 0.1, y0 - 0.2, y1 + 0.1) || hit(blank, r[0], r[2], y0, y1)) return;
        holes.push(r);
        const vw = ri === 1 && veil?.win.includes(i); // a window the interior looks out of: clear (the veil's glass), no AC unit
        const lv = ri === 1 && R() < louvres ? 2 : 0;
        steelWindow(vw ? WINV : WIN, f, r[0], r[2], y0, y1, { cols, rows, dep: ri === 0 ? 0.18 : 0.22, sill: ri === 0 ? 0 : 0.09, louvre: vw ? 0 : lv, revK: KB });
      });
    }
    holey(B.brick, f, s0, s1, -0.6, sp.top, holes, [KB, KB]);
    band(B.stone, 0, 0.06, -0.6, sp.base, 0.06);
    band(B.stone, 0, 0.09, sp.wt[0], sp.wt[1], 0.09);
    for (let k = 0; k <= n; k++) {
      const p = edge(k);
      if (hit(skip, p - 0.45, p + 0.45, sp.pz, sp.cap[1])) continue;
      fBox(B.brick, f, p - 0.5, p + 0.5, 0, 0.15, sp.pz, sp.cap[0], KB);
      fBox(B.stone, f, p - 0.6, p + 0.6, 0, 0.22, sp.cap[0], sp.cap[1], KS);
    }
    if (sp.fullFrieze) band(B.stone, 0, 0.12, sp.fr[0], sp.fr[1], 0.12);
    else {
      band(B.stone, 0, 0.1, sp.fr[0], sp.fr[0] + 0.3, 0.1); band(B.stone, 0, 0.1, sp.fr[1] - 0.16, sp.fr[1], 0.1);
      if (panel) {
        fBox(B.stone, f, panel[0], panel[1], 0, 0.12, sp.fr[0], sp.fr[1], KS);
        if (inc) textQuad(B.inc, f, (panel[0] + panel[1]) / 2, panel[1] - panel[0] - 1.2, sp.fr[0] + 0.32, sp.fr[1] - 0.3, 0.125);
      }
    }
    band(B.stone, 0, 0.18, sp.mo[0], sp.mo[1], 0.18);
    band(B.dentil, 0, 0.38, sp.top, sp.cor + dy, 0.38, 1);
    band(B.copper, 0, 0.95, sp.cor + dy, sp.eave, 0.95, 1);
    if (entr) {
      const ca = cen(entr[0]), cb = cen(entr[entr.length - 1]);
      steps(f, ca - 1.7, cb + 1.7, 3, 1.5, 0.35, [ca - 1.45, ...entr.slice(1).map((i) => edge(i)), cb + 1.45]);
      if (sign) textQuad(B.sign, f, (ca + cb) / 2, 9.0, 5.04, 5.6, 0.2); // letters stand proud of the pilasters (0.15)
    }
    return { cen, edge, bw };
  }
  // plain secondary wall (courtyard / service faces): running-bond brick, 2x2 windows, optional copper eave band / stone coping
  function secondary(f, s0, s1, y0, y1, { bay = 3.45, rows = [], w = 1.3, eave = 0, cope = 0, skip = [], wall = B.brick2 } = {}) {
    const n = Math.max(1, Math.floor((s1 - s0) / bay)), bw = (s1 - s0) / n, holes = [...skip];
    for (let i = 0; i < n; i++) for (const [ya, yb, cols = 2, rws = 2, ww = w] of rows) {
      const c = s0 + bw * (i + 0.5), r = [c - ww / 2, ya, c + ww / 2, yb];
      if (skip.some((k) => r[0] < k[2] && r[2] > k[0] && ya < k[3] && yb > k[1])) continue;
      holes.push(r); steelWindow(wall === B.brick ? WIN : WIN2, f, r[0], r[2], ya, yb, { cols, rows: rws, dep: 0.18, sill: 0.08, revK: KB });
    }
    holey(wall, f, s0, s1, y0, y1, holes, [KB, KB]);
    if (eave) { fBox(B.dentil, f, s0, s1, 0, 0.38, y1, y1 + 0.32, 1); fBox(B.copper, f, s0, s1, 0, 0.8, y1 + 0.32, eave, 1); }
    if (cope) fBox(B.stone, f, s0 - 0.05, s1 + 0.05, -0.32, 0.06, y1, y1 + cope, KS);
  }

  // ---------------------------------------------------------------- main U (W1 NW wing on the mall, W2 NE wing on Northwestern, W3 SE wing)
  // NE front (Northwestern Ave): 19 bays, entrance bays 8-10, 26 m incised frieze panel, sign letters
  { const f = face(57, 69.4, 57, 0, W2), c = (69.4) / 2; classical(f, MAIN, { n: 19, entr: [8, 9, 10], panel: [c - 13, c + 13], inc: true, sign: true, ci: 0, veil: { door: 9, win: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] } }); }
  // NW face on the mall: 15 bays, side door in bay 1, no windows behind the MSEE skywalk (a 37.5..40.7, y 4.6..14.6)
  classical(face(0, 0, 57, 0, W1), MAIN, { n: 15, door: 2, blank: [[36.9, 4.4, 41.3, 14.8]], ci: 1 });
  // SW end of the NW wing: 3 bays
  classical(face(0, 16.5, 0, 0, W1), MAIN, { n: 3, cp: 2.3, ci: 2 });
  // SE face of the SE wing: 15 bays, the link (8.4 m) and pavilion cover a 0..28.3 below 8.45
  classical(face(57, 69.4, 0, 69.4, W3), MAIN, { n: 15, skip: [[28.7, -1, 57.2, 8.45]], ci: 3 });
  // SW end of the SE wing: 6 bays, P1 projection (12.6 m) covers b 61..69.4
  classical(face(0, 69.4, 0, 44, W3), MAIN, { n: 6, cp: 2.3, skip: [[-0.2, -1, 8.4, 12.65]], ci: 4 });
  // courtyard faces above the 7 m infill (secondary brick, copper eave band)
  const yard = [[8.7, 11.4, 2, 3, 1.3], [12.3, 14.6, 2, 2, 1.3]];
  secondary(face(0, 16.5, 41, 16.5, W1), 0, 41, 7, MAIN.top, { rows: yard, eave: MAIN.eave });
  secondary(face(41, 16.5, 41, 44, W2), 0, 27.5, 7, MAIN.top, { rows: yard, eave: MAIN.eave });
  secondary(face(41, 44, 0, 44, W3), 0, 41, 7, MAIN.top, { rows: yard, eave: MAIN.eave });
  // U roof: one hip-on-flat over the whole U eave polygon (valleys at the inner corners)
  const UE = [[-1, -1], [58, -1], [58, 70.4], [-1, 70.4], [-1, 43], [40, 43], [40, 17.5], [-1, 17.5]];
  const uRoof = hipPoly(B.tile, B.flat, fr, UE, MAIN.eave, 18.6, { pitch: 0.46 });
  // rooftop mechanical (ortho): small boxes and vents on the flat tops
  for (const [a, b, wa, wb, h] of [[33, 7.5, 2.4, 1.8, 1.2], [52, 9, 1.4, 1.4, 0.8], [8, 8.5, 1.2, 1.2, 0.7], [48.5, 30, 2.2, 1.6, 1.1], [49, 52, 1.6, 1.6, 0.9], [20, 57, 2.6, 2, 1.3], [33, 60, 1.2, 1.2, 0.7], [46, 58, 1.2, 1.2, 0.7]])
    xBox(B.metal, rectL(a - wa / 2, a + wa / 2, b - wb / 2, b + wb / 2), uRoof.top, uRoof.top + h, 0.5);
  // courtyard infill roof at 7 m + skylight monitor
  fillPoly(B.flat, rectL(0, 41, 16.5, 44), 7.0, 0.25);
  xBox(B.glassD, rectL(21, 36, 24, 37), 7.0, 8.1, 1); fillPoly(B.light, rectL(21, 36, 24, 37), 8.12, 0.25);
  for (const [a, b] of [[18, 20], [38, 40], [18, 41]]) xBox(B.metal, rectL(a, a + 1.4, b, b + 1.4), 7, 7.9, 0.5);

  // ---------------------------------------------------------------- high-voltage lab block (U mouth), service annex, slots
  { const hv = [[0, 17.5, 0, 42.5], [0, 42.5, 15.5, 42.5], [15.5, 42.5, 15.5, 17.5], [15.5, 17.5, 0, 17.5]];
    hv.forEach(([a0, b0, a1, b1], i) => {
      const f = face(a0, b0, a1, b1, HV), y0 = i === 0 ? -0.6 : 7;
      secondary(f, 0, f.L, y0, 17.6, { wall: B.brick, bay: 4.2, rows: i === 0 ? [[6.2, 9.8, 2, 4, 1.6], [11.2, 15.8, 2, 5, 1.6]] : [[9.4, 12.6, 2, 3, 1.5], [13.4, 16.4, 2, 3, 1.5]], skip: i === 0 ? [[3.8, -1, 21.9, 5.25]] : [], cope: 0.55 });
      if (i === 0) { fBox(B.stone, f, -0.06, f.L + 0.06, 0, 0.09, MAIN.wt[0], MAIN.wt[1], KS); fBox(B.stone, f, -0.06, f.L + 0.06, 0, 0.09, 11.7, 12.0, KS); }
    });
    fillPoly(B.light, HV, 17.6, 0.25);
    for (const [a, b] of [[4, 22], [10, 34], [7, 28]]) xBox(B.metal, rectL(a, a + 1.6, b, b + 1.2), 17.6, 18.5, 0.5);
    for (const [b0, b1] of [[16.5, 17.5], [42.5, 44]]) { const f = face(0, b1, 0, b0, rectL(0, 15.5, b0, b1)); holey(B.brick2, f, 0, f.L, -0.6, 7, [], [KB, KB]); fBox(B.stone, f, -0.05, f.L + 0.05, -0.3, 0.06, 7, 7.35, KS); }
  }
  { // service annex with two roll-up doors on the SW
    const sides = [[-3.4, 39.3, -3.4, 21.5], [-3.4, 21.5, 0, 21.5], [0, 39.3, -3.4, 39.3]];
    sides.forEach(([a0, b0, a1, b1], i) => {
      const f = face(a0, b0, a1, b1, AN), holes = [];
      if (i === 0) for (const c of [5.0, 12.4]) { holes.push([c - 1.7, 0, c + 1.7, 3.6]); fq(B.metal, f, c - 1.7, 0, c + 1.7, 3.6, -0.12, 1, 1); for (let y = 0.15; y < 3.6; y += 0.15) fBox(B.door, f, c - 1.7, c + 1.7, -0.12, -0.1, y, y + 0.025); reveals(B.brick, f, c - 1.7, 0, c + 1.7, 3.6, 0.12, 0, KB); fBox(B.stone, f, c - 1.9, c + 1.9, 0, 0.08, 3.6, 3.9, KS); }
      if (i === 0) { holes.push([8.15, 0.45, 9.25, 2.6]); fq(B.door, f, 8.15, 0.45, 9.25, 2.6, -0.1); fBox(B.stone, f, 7.9, 9.5, 0, 0.6, 0, 0.45, KS); }
      holey(B.brick, f, 0, f.L, -0.6, 5.2, holes, [KB, KB]);
      fBox(B.stone, f, -0.05, f.L + 0.05, -0.3, 0.06, 5.2, 5.5, KS);
    });
    fillPoly(B.light, AN, 5.2, 0.25);
  }
  // ---------------------------------------------------------------- P1 projection (3 storeys, SW of the SE wing)
  { const sides = [[-3.8, 69.4, -3.8, 61], [-3.8, 61, 0, 61], [0, 69.4, -3.8, 69.4]];
    sides.forEach(([a0, b0, a1, b1], i) => {
      const f = face(a0, b0, a1, b1, P1), y0 = i === 2 ? 4.6 : -0.6;
      const rows = i === 0 ? [[0.55, 2.35, 2, 2, 1.5], [4.25, 7.0, 3, 4, 1.72], [8.7, 11.4, 3, 4, 1.72]] : [[8.7, 11.4, 2, 4, 1.2]];
      secondary(f, 0, f.L, y0, 12.6, { wall: B.brick, bay: i === 0 ? 4.2 : 3.8, rows, cope: 0.4 });
      fBox(B.stone, f, -0.09, f.L + 0.09, 0, 0.09, MAIN.wt[0], MAIN.wt[1], KS); fBox(B.stone, f, -0.06, f.L + 0.06, 0, 0.06, -0.6, 0.3, KS);
      fBox(B.stone, f, -0.12, f.L + 0.12, 0, 0.12, 11.7, 12.0, KS);
    });
    fillPoly(B.flat, P1, 12.6, 0.25);
  }
  // ---------------------------------------------------------------- link (2 storeys) + glazed entry pavilion
  { const fSW = face(0, 79.5, 0, 69.4, LK), fNE = face(28.3, 69.4, 28.3, 79.5, LK);
    secondary(fSW, 0, fSW.L, 4.6, 8.4, { wall: B.brick, rows: [], cope: 0.35 });
    secondary(fNE, 0, fNE.L, -0.6, 8.4, { wall: B.brick, rows: [[0.6, 2.4, 2, 2, 1.3], [4.4, 7.2, 2, 3, 1.3]], cope: 0.35 });
    fillPoly(B.flat, LK, 8.4, 0.25);
    // pavilion: glazed walls between dark mullions, white roof slab with a projecting fascia
    const PV = [[-3.8, 69.4], [0, 69.4], [0, 79.5], [6.2, 79.5], [6.2, 80.0], [3, 80], [-3.1, 75.2], [-6.2, 72.8], [-3.8, 69.7]], pv = PV.map(([a, b]) => fr.P(a, b));
    for (let i = 4; i < PV.length; i++) {
      const A = pv[i], Bq = pv[(i + 1) % pv.length], f = makeFace(A, Bq, pv);
      if (f.L < 0.5) { fq(B.door, f, 0, 0, f.L, 4.1, 0); continue; }
      fq(B.glassP, f, 0, 0.0, f.L, 4.1, -0.05);
      const nm = Math.max(1, Math.round(f.L / 1.55));
      for (let k = 0; k <= nm; k++) { const s = (f.L * k) / nm; fBox(B.frame, f, s - 0.04, s + 0.04, -0.05, 0.06, 0, 4.1); }
      for (const y of [0.0, 2.6, 4.05]) fBox(B.frame, f, 0, f.L, -0.05, 0.06, y, y + 0.08);
      fBox(B.white, f, -0.6, f.L + 0.6, 0, 0.9, 4.1, 4.6, 1);
      if (i === 6) { const c = f.L / 2; fq(B.glassD, f, c - 1.0, 0, c + 1.0, 2.5, 0.07); fBox(B.metal, f, c - 0.9, c + 0.9, 0.07, 0.12, 1.0, 1.05); }
    }
    fillPoly(B.white, pv, 4.6, 0.25);
  }
  // ---------------------------------------------------------------- SE annex W4 (3 storeys, same detailing)
  classical(face(43.4, 98.9, 6.2, 98.9, W4), W4S, { n: 9, door: 4, cp: 2.5, ci: 5 });
  classical(face(6.2, 98.9, 6.2, 79.5, W4), W4S, { n: 4, cp: 2.5, ci: 6 });
  classical(face(43.4, 79.5, 43.4, 98.9, W4), W4S, { n: 4, cp: 2.5, ci: 7 });
  classical(face(6.2, 79.5, 43.4, 79.5, W4), W4S, { n: 9, cp: 2.5, skip: [[-0.2, -1, 22.1, 8.45]], ci: 8 });
  const w4Roof = hipPoly(B.tile, B.flat, fr, [[5.2, 78.5], [44.4, 78.5], [44.4, 99.9], [5.2, 99.9]], W4S.eave, 15.0, { pitch: 0.46 });
  for (const [a, b] of [[18, 89], [32, 88]]) xBox(B.metal, rectL(a, a + 1.6, b, b + 1.4), w4Roof.top, w4Roof.top + 0.9, 0.5);

  // ---------------------------------------------------------------- site
  const pad = (buf, poly, y) => fillPoly(buf, poly.map(([a, b]) => fr.P(a, b)), y, 0.25);
  const bedR = (a0, a1, b0, b1) => { pad(B.mulch, [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], 0.06); xBox(B.stone, rectL(a0, a1, b0, b1), -0.1, 0.05, 1); };
  const clear = [RING];
  const site = (a0, a1, b0, b1) => clear.push(rectL(a0, a1, b0, b1));
  // NE front: concrete apron + walk to the street, beds either side, low black fence, lamps, bikes
  pad(B.conc, [[57, 27.2], [66, 27.2], [66, 42.2], [57, 42.2]], 0.03); site(57, 66, 27, 42.5);
  for (const [b0, b1] of [[-1, 27.2], [42.2, 70]]) { bedR(57, 59.8, b0, b1); site(57, 60, b0, b1); }
  const shrubs = [];
  for (const [b0, b1] of [[0, 26.6], [42.8, 69.4]]) for (let b = b0 + 0.8; b < b1; b += 1.15 + R() * 0.4) shrubs.push([58.3 + (R() - 0.5) * 0.6, b, R() < 0.25 ? B.hydr : R() < 0.5 ? B.shrub2 : B.shrub]);
  for (const b of [27.9, 41.5]) { const p = fr.P(58.4, b); vCyl(B.ever, p[0], p[1], 0.75, 0.05, 2.9, 8, undefined, 0.05); vCyl(B.ever, p[0], p[1], 0.55, 1.2, 3.3, 8, undefined, 0.02); }
  // low black fence (square posts with ball finials + two rails) along the front beds
  const fenceLine = (a, b0, b1) => {
    const p0 = fr.P(a, b0), p1 = fr.P(a, b1), L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), n = Math.max(1, Math.round(L / 2.4));
    for (let k = 0; k <= n; k++) { const t = k / n, x = p0[0] + (p1[0] - p0[0]) * t, z = p0[1] + (p1[1] - p0[1]) * t; vCyl(B.black, x, z, 0.05, 0, 0.62, 6); vCyl(B.black, x, z, 0.075, 0.62, 0.72, 6, undefined, 0.02); }
    for (const y of [0.2, 0.52]) tube(B.black, [p0[0], y, p0[1]], [p1[0], y, p1[1]], 0.018, 4);
  };
  fenceLine(59.95, -0.8, 27.0); fenceLine(59.95, 42.4, 69.8);
  // NW (mall) side: beds along the wall, walk from the side door to the mall walk
  for (const [a0, a1] of [[0, 9.4], [13.1, 57]]) { bedR(a0, a1, -2.4, 0); site(a0, a1, -2.5, 0); for (let a = a0 + 0.8; a < a1; a += 1.2 + R() * 0.5) shrubs.push([a, -1.2 + (R() - 0.5) * 0.5, R() < 0.5 ? B.shrub : B.shrub2]); }
  pad(B.conc, [[9.0, 0], [13.4, 0], [13.4, -2.2], [12.4, -9], [10.0, -9], [9.0, -2.2]], 0.03); site(8.9, 13.5, -9, 0);
  // SW: bed along the NW wing end; plaza in front of the glazed entry pavilion
  bedR(-2.2, 0, 0, 16.5); site(-2.3, 0, 0, 16.5); for (let b = 0.8; b < 16; b += 1.2) shrubs.push([-1.1, b, B.shrub]);
  const PLZ = [[-14, 64], [-3.8, 64], [-3.8, 69.7], [-6.2, 72.8], [-3.1, 75.2], [3, 80], [6.2, 80], [6.2, 92], [-14, 92]];
  pad(B.conc, PLZ, 0.03); clear.push(PLZ.map(([a, b]) => fr.P(a, b)));
  // SE: bed along the annex, walk to its door
  for (const [a0, a1] of [[6.2, 22.6], [27.0, 43.4]]) { bedR(a0, a1, 98.9, 101.2); site(a0, a1, 98.9, 101.3); for (let a = a0 + 0.8; a < a1; a += 1.2) shrubs.push([a, 100.05, R() < 0.5 ? B.shrub : B.shrub2]); }
  pad(B.conc, [[22.6, 98.9], [27.0, 98.9], [27.0, 106], [22.6, 106]], 0.03); site(22.6, 27, 98.9, 106);
  for (const [a, b, k] of shrubs) { const p = fr.P(a, b), r = 0.42 + R() * 0.25; blob(k, [p[0], r * 0.75, p[1]], r, r * 0.8, r, R); }
  // furniture (instanced): lamps, benches, bike racks + bikes
  const lamps = [], benches = [], racks = [], bikes = [];
  const yawAlongB = Math.atan2(-(fr.P(0, 1)[1] - fr.P(0, 0)[1]), fr.P(0, 1)[0] - fr.P(0, 0)[0]); // rotation that maps local x to +b
  const L = (a, b, extra = {}) => { const p = fr.P(a, b); return { x: p[0], z: p[1], ...extra }; };
  lamps.push(L(59.9, 26.6), L(59.9, 42.8), L(64.5, 6), L(64.5, 63.5), L(-4.5, 4), L(-4.5, 30), L(8, -4.5), L(30, -4.5), L(50, -4.5), L(-10, 70), L(-10, 86), L(4, 92), L(25, 104));
  for (const [a, b] of [[-12.5, 72], [-12.5, 78], [-12.5, 84]]) benches.push(L(a, b, { yaw: yawAlongB }));
  for (const [a, b] of [[16.5, -4.2], [6, -4.2]]) benches.push(L(a, b, { yaw: yawAlongB + Math.PI / 2 }));
  for (let b = 44.5; b < 51; b += 0.9) { racks.push(L(62.6, b, { yaw: yawAlongB + Math.PI / 2 })); if (R() < 0.6) bikes.push(L(62.6, b + 0.05, { yaw: yawAlongB + Math.PI / 2 })); }
  for (let a = -2; a < 5; a += 0.9) { racks.push(L(a, 90.6, { yaw: yawAlongB })); if (R() < 0.55) bikes.push(L(a + 0.05, 90.6, { yaw: yawAlongB })); }
  pad(B.conc, [[61.4, 43.8], [64, 43.8], [64, 51.4], [61.4, 51.4]], 0.035); site(61.4, 64, 43.8, 51.4);
  const near = new Group(); near.name = 'bhee_near';
  addBufs(near, B);
  const veil = new Group(); veil.name = 'bhee-veil';
  addBufs(veil, VB);
  near.add(veil);
  const INT = bheeInterior();
  for (const m of near.children) if (m.material === M.conc || m.material === M.mulch || m.material === M.sign || m.material === M.inc) m.castShadow = false;
  const props = new Group(); props.name = 'bhee_props';
  props.add(...inst(PROTO, MATS, PROTO.lamp, lamps), ...inst(PROTO, MATS, PROTO.bench, benches), ...inst(PROTO, MATS, PROTO.rack, racks), ...inst(PROTO, MATS, PROTO.bike, bikes.map((b) => ({ ...b, color: new Color().setHSL(R(), 0.45, 0.3) }))));
  const TREES = [[67.5, 4, 'linden'], [67.5, 19, 'linden'], [67.5, 50, 'linden'], [67.5, 64, 'linden'], [-9, 68, 'locust'], [-9, 88, 'locust'], [2, 95, 'locust'], [-6, 8, 'oak'], [20, 106, 'linden'], [36, 106, 'linden']];
  const trees = buildWalkTrees({ props: TREES.map(([a, b, sp]) => { const p = fr.P(a, b); return { x: p[0], z: p[1], y: 0, sp, scale: 0.9 }; }) });
  props.add(trees); near.add(props);
  const siteSolids = [...lamps, ...TREES.map(([a, b]) => L(a, b))].map(({ x, z }) => [[x - 0.25, z - 0.25], [x + 0.25, z - 0.25], [x + 0.25, z + 0.25], [x - 0.25, z + 0.25]]);

  // ---------------------------------------------------------------- far LOD (< 5k tris): prisms with a baked bay texture + roofs
  const FM = {
    wall: std({ map: farTex({ wall: '#86402f', win: '#22272c', band: '#d2cab6', bay: 3.45, storey: 3.99, ww: 1.72, wh: 2.7, sill: 0.9, bandH: 0.33 }), roughness: 0.9 }),
    tile: std({ color: 0x9a4a34, roughness: 0.8 }), flat: std({ color: 0x45474a, roughness: 0.95 }), light: std({ color: 0xb4b6b4, roughness: 0.9 }),
    stone: std({ color: 0xd3cbb7, roughness: 0.9 }), white: std({ color: 0xe6e6e1, roughness: 0.7 }), glass: std({ color: 0x5a6a76, roughness: 0.2, metalness: 0.4 }),
  };
  const F = {}; for (const k of Object.keys(FM)) F[k] = new Buf(FM[k]);
  const prism = (buf, ring, y0, y1, bay = 3.45, st = 3.99) => ring.forEach((A, i) => { const Bq = ring[(i + 1) % ring.length], f = makeFace(A, Bq, ring); fq(buf, f, 0, y0, f.L, y1, 0, 1 / bay, 1 / st); });
  const UO = [[0, 0], [57, 0], [57, 69.4], [0, 69.4], [0, 44], [41, 44], [41, 16.5], [0, 16.5]].map(([a, b]) => fr.P(a, b));
  prism(F.wall, UO, -0.6, MAIN.eave); prism(F.wall, W4, -0.6, W4S.eave); prism(F.wall, HV, -0.6, 17.6, 4.2); prism(F.wall, P1, -0.6, 12.6); prism(F.wall, LK, -0.6, 8.4); prism(F.wall, AN, -0.6, 5.2, 99, 99);
  const bandF = (ring, y0, y1) => ring.forEach((A, i) => { const f = makeFace(A, ring[(i + 1) % ring.length], ring); fq(F.stone, f, 0, y0, f.L, y1, 0.06); });
  bandF(UO, 12.0, 13.56); bandF(W4, 8.9, 10.05);
  hipPoly(F.tile, F.flat, fr, UE, MAIN.eave, 18.6, { pitch: 0.46 });
  hipPoly(F.tile, F.flat, fr, [[5.2, 78.5], [44.4, 78.5], [44.4, 99.9], [5.2, 99.9]], W4S.eave, 15.0, { pitch: 0.46 });
  for (const [poly, y, b] of [[HV, 17.6, F.light], [AN, 5.2, F.light], [P1, 12.6, F.flat], [LK, 8.4, F.flat], [rectL(0, 41, 16.5, 44), 7, F.flat]]) fillPoly(b, poly, y, 0.25);
  { const pv = [[-3.8, 69.4], [0, 69.4], [0, 79.5], [6.2, 79.5], [6.2, 80.0], [3, 80], [-3.1, 75.2], [-6.2, 72.8], [-3.8, 69.7]].map(([a, b]) => fr.P(a, b)); prism(F.glass, pv, -0.6, 4.6, 99, 99); fillPoly(F.white, pv, 4.6, 0.25); }
  const far = new Group(); far.name = 'bhee_far'; addBufs(far, F);

  // ---------------------------------------------------------------- assemble
  const group = new Group(); group.name = ID;
  group.add(near, far);
  const forceFar = typeof location !== 'undefined' && new URLSearchParams(location.search).get('far') === '1';
  far.visible = forceFar; near.visible = !forceFar;
  if (!forceFar) group.add(lodPump(near, far, C, FAR, (cam, isFar) => { if (!isFar && trees.update) trees.update(cam); }));
  const stats = { tris: triCount(near), trisFar: triCount(far), draws: drawCount(near), drawsFar: drawCount(far), split: { trees: triCount(trees), props: triCount(props) } };
  const view = (() => { const p = fr.P(88, 34.7); return { x: p[0], z: p[1] }; })();
  return {
    id: ID, group, solids: [CUT, ...INT.solids, ...siteSolids], clear, view,
    boxes: INT.boxes, interiorBoxes: INT.interiorBoxes, lights: INT.lights, navOpen: INT.navOpen, interior: INT.interior,
    update() { const ib = INT.interior.built; veil.visible = !ib?.visible; },
    stats,
  };
}
