// Hotspot `msee` (academic-eng): Materials Science and Electrical Engineering Building (MSEE, 501 Northwestern Ave; Walter Scholer
// Corp., 1988; OSM way/158307858, LiDAR 19.4 m) on the NE edge of the Purdue Mall, on axis with the Engineering Fountain, plus the
// two elevated skywalks it owns: MSEE-Physics (way/1033674918) and MSEE-BHEE (way/1033674919), both 2 levels from 5 m (LiDAR 15.6/16).
// build(G, zone) -> { id, group, solids, clear, view, update, stats }.
// Plan: a 35.1 x 75.5 m slab in the diagonal mall grid (frame O = west corner (80.8, -246.5); a = metres NE, b = metres SE). The
// long SW face looks down the mall axis to the fountain (local a -104.7, b 37.7); the NE face is the second (plaza) entrance.
// Roof (Esri ortho, tools/alt-academic-eng/ortho.py, parallax corrected): a red clay tile hipped ring ~7.3 m deep (eave 15.6, ridge
// 19.4 = LiDAR) round a lower flat membrane well (17.4) with two brick penthouses, a hexagonal skylight lantern and vents.
// Facade (Commons 2007 photo by Jainrajat11 + Purdue ECE photos, reference/alt/msee/): orange-red running-bond brick; three storeys
// of ~5 m: ground storey with wide dark 2-light windows under a cast-stone band, square windows on floors 2 and 3 standing on thin
// cast-stone sill bands, with small cast-stone blocks over the head corners; brick attic to a shallow eave. 18 window bays at 3.745 m
// (first 5.93 m from the corner). Centre of both long faces: a 7.4 m semicircular fan-light arch over three glazed doors, flanked by
// tall stair windows over side doors; stone landing, four steps, cheek pedestals with acorn finials, brick planter walls (NE).
// Site: the SW axial paver walk lined with acorn-finial limestone pedestals and low walls, seat walls and beds at its mall end, lawns
// with rows of ornamental pears either side, forecourt, Purdue lamps, benches, bike racks.
// LOD: near (< FAR m from the plan centre) full detail; far a < 5k-tri massing with a baked one-bay facade texture (?far=1 forces it).
// Interior: the Max W. Brown Atrium (plan-based) is walk-in from both long faces through the side-door vestibules
// (lib/alt-academic-eng-int-msee.js, lazy: colliders eager, meshes built near). The slab collider is split round the atrium
// (a 0..35.1, b 30.75..44.75) and the SE hall + cafe (a 20.4..35.1, b 44.75..53.1); both stoops have step solids. The door
// leaves of both entrances, the SW fan light and stair windows and the two cafe windows on the NE face are a veil (msee-veil)
// hidden while the interior is shown (the interior draws its own glazing there). afterLift digs a hidden terrain sink (with a
// ground hole) under the grand stair so its flights down to the basement landing are walkable.
import { Color, Group, Vector2 } from 'three';
import { MATS, PROTO } from '../env/furniture.js';
import { buildWalkTrees } from '../env/trees.js';
import {
  addBufs,
  Buf,
  blob,
  brickTex,
  canvasTex,
  drawCount,
  fBox,
  fillPoly,
  fq,
  fRevS,
  frame,
  hipPoly,
  holey,
  inst,
  makeFace,
  rng,
  std,
  steelWindow,
  stoneTex,
  tileTex,
  triCount,
  tube,
  U,
  V,
  vCyl,
  xBox,
} from './lib/alt-academic-eng-bhee-kit.js';
import { mseeInterior } from './lib/alt-academic-eng-int-msee.js';
import { tex } from './lib/common.js';
import { lodPump } from './lib/g7-extras-kit.js';
import { parallaxGlassMaterial } from './lib/glass.js';

const ID = 'msee';
const fr = frame([80.8, -246.5]);
const A1 = 35.1,
  B1 = 75.5; // slab extent (OSM ring is this rectangle to within 0.15 m)
const RING = fr.rect(0, A1, 0, B1);
const SK1 = fr.rect(23.28, 26.4, -16.8, 0),
  SK2 = fr.rect(25.84, 29.08, B1, 91.63); // skywalks to Physics (NW) and BHEE (SE)
const C = fr.P(A1 / 2, B1 / 2),
  FAR = 240;
const KB = 1 / 1.22,
  KS = 1 / 1.5,
  BAY = 3.745,
  FIRST = 5.93;
// heights (m above grade)
const H = {
  base: 0.45,
  gw: [0.8, 2.9],
  gb: [3.1, 3.8],
  sb2: [7.0, 7.4],
  w2: [7.4, 9.25],
  sb3: [11.6, 11.95],
  w3: [11.95, 13.6],
  eave: 15.6,
  top: 20.6,
  well: 17.4,
  skyB: 5.0,
  skyT: 15.6,
};

export async function build(G, zone) {
  const R = rng(1988);
  // ---------------------------------------------------------------- materials
  const bt = brickTex({
    seed: 21,
    flemish: false,
    units: 6,
    base: [122, 60, 50],
    vary: 34,
    mortar: '#aaa196',
  });
  const M = {
    brick: std({
      map: bt.col,
      normalMap: bt.nrm,
      normalScale: new Vector2(0.6, 0.6),
      roughness: 0.9,
    }),
    stone: std({
      map: stoneTex({ seed: 23, base: [222, 214, 196], blockW: 1.5, blockH: 0.75 }),
      roughness: 0.8,
    }),
    tile: std({ map: tileTex({ seed: 25, base: [170, 66, 44] }), roughness: 0.7 }),
    membrane: std({ color: 0xc4c6c4, roughness: 0.92 }),
    well: std({ color: 0x6d6f70, roughness: 0.9 }),
    soffit: std({ color: 0x3a2c25, roughness: 0.8 }),
    fascia: std({ color: 0x4a3328, roughness: 0.6, metalness: 0.2 }),
    frame: std({ color: 0x2c2723, roughness: 0.5, metalness: 0.45 }),
    glass: parallaxGlassMaterial({
      room: [3.745, 5, 6],
      lit: 0.1,
      seed: 7,
      strength: 0.3,
      color: 0x6a8292,
      envMapIntensity: 1.5,
    }),
    glassA: std({
      color: 0xb2c6d4,
      roughness: 0.04,
      metalness: 0.5,
      envMapIntensity: 1.6,
      emissive: 0x18222a,
      emissiveIntensity: 0.5,
    }),
    glassD: std({ color: 0x20262c, roughness: 0.1, metalness: 0.6 }),
    metal: std({ color: 0x9a9d9e, roughness: 0.6, metalness: 0.4 }),
    black: std({ color: 0x151617, roughness: 0.45, metalness: 0.5 }),
    pavers: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xe8c8b8, roughness: 0.9 }),
    paversG: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xd4d0cc, roughness: 0.9 }),
    conc: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xe2ded6, roughness: 0.92 }),
    mulch: std({ color: 0x3b2a1e, roughness: 1 }),
    shrub: std({ color: 0x35512a, roughness: 0.9 }),
    shrub2: std({ color: 0x4f6c34, roughness: 0.9 }),
    red: std({ color: 0x7a2a22, roughness: 0.9 }),
  };
  M.pavers.map.repeat.set(1, 1);
  const B = {};
  for (const k of Object.keys(M)) B[k] = new Buf(M[k]);
  const WIN = { rev: B.brick, glass: B.glass, frame: B.frame, sill: B.stone };
  // veil: SW entrance panes, closed door leaves and the atrium window glass (hidden while the walk-in interior is shown)
  const VB = {
    glassA: new Buf(M.glassA),
    glassD: new Buf(M.glassD),
    frame: new Buf(M.frame),
    metal: new Buf(M.metal),
    glass: new Buf(M.glass),
  };
  const WINV = { rev: B.brick, glass: VB.glass, frame: B.frame, sill: B.stone };
  const face = (a0, b0, a1, b1, mass = RING) => makeFace(fr.P(a0, b0), fr.P(a1, b1), mass);
  const W3 = (p, y) => [p[0], y, p[1]];
  // square footprint aligned with the mall grid, centred at world x,z
  const sq = (x, z, h) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]) => [x + (i * V[0] + j * U[0]) * h, z + (i * V[1] + j * U[1]) * h]);

  // ---------------------------------------------------------------- pieces
  // segmented band (cast stone) skipping [s0,s1] gaps
  const band = (f, segs, y0, y1, dep = 0.07, buf = B.stone) => {
    for (const [a, b] of segs) fBox(buf, f, a, b, 0, dep, y0, y1, KS);
  };
  // small cast-stone blocks over the head corners of an upper window
  const heads = (f, s0, s1, y) => {
    for (const s of [s0, s1]) fBox(B.stone, f, s - 0.2, s + 0.2, 0, 0.06, y + 0.02, y + 0.32, KS);
  };
  // glazed door set in [s0,y0,s1,y1] recessed dep: dark glass, frame stiles/rails, push bars
  function doors(f, s0, y0, s1, y1, dep, leaves = 2, vb = null) {
    const G = vb || B;
    fq(G.glassD, f, s0, y0, s1, y1, -dep);
    const o = -dep + 0.02;
    for (let k = 0; k <= leaves; k++) {
      const s = s0 + ((s1 - s0) * k) / leaves;
      fBox(G.frame, f, s - 0.05, s + 0.05, o, o + 0.06, y0, y1);
    }
    for (const y of [y0, y0 + 0.2, y1 - 0.06]) fBox(G.frame, f, s0, s1, o, o + 0.06, y, y + 0.06);
    for (let k = 0; k < leaves; k++) {
      const a = s0 + ((s1 - s0) * k) / leaves,
        b = s0 + ((s1 - s0) * (k + 1)) / leaves;
      fBox(G.metal, f, a + 0.15, b - 0.15, o + 0.06, o + 0.1, y0 + 1.0, y0 + 1.05);
    }
    fRevS(B.brick, f, s0, y0, y1, 0, -dep, KB);
    fRevS(B.brick, f, s1, y0, y1, 0, -dep, KB);
  }
  // thin bar between two face points (s,y) at offset o
  function bar(buf, f, s0, y0, s1, y1, w, o) {
    const dx = s1 - s0,
      dy = y1 - y0,
      L = Math.hypot(dx, dy),
      nx = ((-dy / L) * w) / 2,
      ny = ((dx / L) * w) / 2;
    buf.q(
      f.P(s0 + nx, y0 + ny, o),
      f.P(s1 + nx, y1 + ny, o),
      f.P(s1 - nx, y1 - ny, o),
      f.P(s0 - nx, y0 - ny, o),
    );
  }
  // limestone pedestal with an acorn finial at world x,z (w = shaft width)
  function pedestal(x, z, h = 0.95, w = 0.8) {
    xBox(B.stone, sq(x, z, w / 2 + 0.08), 0, 0.16, KS);
    xBox(B.stone, sq(x, z, w / 2), 0.16, h - 0.14, KS);
    xBox(B.stone, sq(x, z, w / 2 + 0.07), h - 0.14, h, KS);
    vCyl(B.stone, x, z, w * 0.36, h, h + 0.1, 8);
    vCyl(B.stone, x, z, w * 0.42, h + 0.1, h + 0.32, 10, undefined, w * 0.4); // cup
    blob(B.stone, [x, h + 0.42, z], w * 0.37, w * 0.36, w * 0.37);
    vCyl(B.stone, x, z, 0.05, h + 0.6, h + 0.72, 6, undefined, 0.02);
  }
  // stone landing (top 0.6) + three steps down in front of face f centred at s=c
  function stoop(f, c, { half = 7.0, sh = 3.9, land = 3.0, run = 0.36, rails = true } = {}) {
    fBox(B.stone, f, c - half, c + half, 0, land, -0.4, 0.6, KS);
    for (let j = 1; j <= 3; j++)
      fBox(B.stone, f, c - sh, c + sh, land, land + run * j, -0.4, 0.6 - 0.15 * j, KS);
    if (rails) {
      const o0 = land + run * 3 + 0.2,
        o1 = land - 0.3;
      for (const s of [c - 1.3, c + 1.3]) {
        tube(B.black, f.P(s, 0, o0), f.P(s, 0.95, o0), 0.025, 5);
        tube(B.black, f.P(s, 0.6, o1), f.P(s, 1.55, o1), 0.025, 5);
        tube(B.black, f.P(s, 0.95, o0), f.P(s, 1.55, o1), 0.025, 5);
      }
    }
    for (const s of [c - sh - 0.5, c + sh + 0.5]) {
      const p = f.P(s, 0, land + 0.5);
      pedestal(p[0], p[2], 1.25, 0.95);
    } // P is [x, y, z]
    // brick balustrade walls on the landing edge beside the steps
    for (const [a, b] of [
      [c - half, c - sh - 1.0],
      [c + sh + 1.0, c + half],
    ]) {
      fBox(B.brick, f, a, b, land - 0.35, land, 0.6, 1.3, KB);
      fBox(B.stone, f, a - 0.04, b + 0.04, land - 0.39, land + 0.04, 1.3, 1.42, KS);
    }
  }
  // the central entrance (fan-light arch over three glazed doors, tall stair windows over side doors); returns wall holes
  // vb: veil buffers for the door leaves; full: also veil the fan light and stair windows (the interior shows them only on the SW)
  function entrance(f, c, vb = null, full = false) {
    const r = 3.7,
      ys = 4.9,
      ap = ys + r,
      y0 = 0.6,
      dep = 0.32,
      N = 16,
      holes = [[c - r, y0, c + r, ap]];
    const arc = (t, rr = r) => [c + rr * Math.cos(t), ys + rr * Math.sin(t)];
    for (let k = 0; k < N; k++) {
      const t0 = (Math.PI * k) / N,
        t1 = (Math.PI * (k + 1)) / N,
        p0 = arc(t0),
        p1 = arc(t1),
        cs = t1 <= Math.PI / 2 + 1e-6 ? c + r : c - r;
      B.brick.tri(
        f.P(cs, ap, 0),
        f.P(p1[0], p1[1], 0),
        f.P(p0[0], p0[1], 0),
        [cs * KB, ap * KB],
        [p1[0] * KB, p1[1] * KB],
        [p0[0] * KB, p0[1] * KB],
      ); // spandrel (CCW from outside, like the wall, so it shades the same)
      B.brick.q(
        f.P(p0[0], p0[1], 0),
        f.P(p1[0], p1[1], 0),
        f.P(p1[0], p1[1], -dep),
        f.P(p0[0], p0[1], -dep),
        KB,
        KB,
      ); // soffit
      (full && vb ? vb : B).glassA.tri(
        f.P(c, ys, -dep),
        f.P(p0[0], p0[1], -dep),
        f.P(p1[0], p1[1], -dep),
        [0, 0],
        [1, 0],
        [1, 1],
      );
      const q0 = arc(t0, r + 0.34),
        q1 = arc(t1, r + 0.34); // proud brick rowlock ring round the arch
      B.brick.q(
        f.P(p0[0], p0[1], 0.035),
        f.P(p1[0], p1[1], 0.035),
        f.P(q1[0], q1[1], 0.035),
        f.P(q0[0], q0[1], 0.035),
        KB,
        KB,
      );
      bar(B.frame, f, p0[0], p0[1], p1[0], p1[1], 0.1, -dep + 0.03); // frame along the arc
      for (const rr of [1.35, 2.55]) {
        const i0 = arc(t0, rr),
          i1 = arc(t1, rr);
        bar(B.frame, f, i0[0], i0[1], i1[0], i1[1], 0.06, -dep + 0.03);
      } // inner rings
    }
    for (let k = 1; k < 6; k++) {
      const t = (Math.PI * k) / 6,
        a = arc(t, 1.35),
        b = arc(t, r);
      bar(B.frame, f, a[0], a[1], b[0], b[1], 0.06, -dep + 0.03);
    }
    {
      const a = arc(Math.PI / 2, 0),
        b = arc(Math.PI / 2, 1.35);
      bar(B.frame, f, a[0], a[1], b[0], b[1], 0.06, -dep + 0.03);
    }
    fRevS(B.brick, f, c - r, y0, ys, 0, -dep, KB);
    fRevS(B.brick, f, c + r, y0, ys, 0, -dep, KB);
    fBox(B.frame, f, c - r, c + r, -dep, -dep + 0.1, ys - 0.08, ys + 0.06); // springing transom
    fq(B.frame, f, c - r, 4.35, c + r, ys - 0.08, -dep);
    for (const s of [c - r, c + r])
      fBox(B.stone, f, s - 0.32, s + 0.32, 0, 0.07, ys - 0.42, ys, KS); // springer blocks
    // three door openings between brick piers
    for (const [a, b] of [
      [c - 1.45, c - 1.12],
      [c + 1.12, c + 1.45],
    ])
      fBox(B.brick, f, a, b, -dep, 0, y0, 4.35, KB);
    for (const [a, b] of [
      [c - r, c - 1.45],
      [c - 1.12, c + 1.12],
      [c + 1.45, c + r],
    ])
      doors(f, a + 0.04, y0, b - 0.04, 4.35, dep - 0.02, 2, vb);
    // tall stair windows over side doors
    for (const s of [c - 5.62, c + 5.62]) {
      const w = [s - 1.12, 4.75, s + 1.12, H.w2[1]];
      holes.push(w);
      steelWindow(full && vb ? WINV : WIN, f, w[0], w[2], w[1], w[3], {
        cols: 1,
        rows: 3,
        dep: 0.22,
        sill: 0,
        revK: KB,
      });
      const d = [s - 1.12, y0, s + 1.12, 3.95];
      holes.push(d);
      doors(f, d[0], d[1], d[2], d[3], 0.25, 2, vb);
      fBox(B.stone, f, s - 1.3, s + 1.3, 0, 0.07, 3.95, 4.3, KS);
    }
    return holes;
  }
  // a long or end facade: n bays from s = first; entr = centre entrance; blank = rects with no windows (skywalks);
  // vb = veil buffers for the entrance, veilAll = veil its fan + stair windows too, vgw = bays whose ground window is veiled
  function facade(f, { n, first, entr = false, blank = [], vb = null, veilAll = false, vgw = [] }) {
    const c = f.L / 2,
      holes = [],
      EZ = 6.9;
    const hit = (s0, s1, y0, y1) =>
      blank.some((k) => s0 < k[2] && s1 > k[0] && y0 < k[3] && y1 > k[1]);
    for (let i = 0; i < n; i++) {
      const s = first + BAY * i;
      if (entr && Math.abs(s - c) < EZ) {
        // over the arch the top-floor windows continue
        const r = [s - 0.8, H.w3[0], s + 0.8, H.w3[1]];
        holes.push(r);
        steelWindow(WIN, f, r[0], r[2], r[1], r[3], {
          cols: 1,
          rows: 1,
          dep: 0.18,
          sill: 0,
          revK: KB,
        });
        heads(f, r[0], r[2], r[3]);
        continue;
      }
      const g = [s - 1.2, H.gw[0], s + 1.2, H.gw[1]];
      if (!hit(g[0], g[2], g[1], g[3])) {
        holes.push(g);
        steelWindow(vb && vgw.includes(i) ? WINV : WIN, f, g[0], g[2], g[1], g[3], {
          cols: 2,
          rows: 1,
          dep: 0.16,
          sill: 0,
          revK: KB,
        });
      }
      for (const [y0, y1] of [H.w2, H.w3]) {
        const r = [s - 0.8, y0, s + 0.8, y1];
        if (hit(r[0] - 0.3, r[2] + 0.3, y0, y1 + 0.35)) continue;
        holes.push(r);
        steelWindow(WIN, f, r[0], r[2], y0, y1, { cols: 1, rows: 1, dep: 0.18, sill: 0, revK: KB });
        heads(f, r[0], r[2], y1);
      }
    }
    if (entr) holes.push(...entrance(f, c, vb, veilAll));
    holey(B.brick, f, 0, f.L, -0.6, H.eave, holes, [KB, KB]);
    const full = [[-0.08, f.L + 0.08]],
      cut = entr
        ? [
            [-0.08, c - EZ],
            [c + EZ, f.L + 0.08],
          ]
        : full;
    band(f, full, -0.6, H.base, 0.06);
    band(f, cut, H.gb[0], H.gb[1], 0.08);
    band(f, cut, H.sb2[0], H.sb2[1], 0.08);
    band(f, full, H.sb3[0], H.sb3[1], 0.08);
  }

  // ---------------------------------------------------------------- slab
  const fSW = face(0, 0, 0, B1),
    fNE = face(A1, B1, A1, 0),
    fNW = face(A1, 0, 0, 0),
    fSE = face(0, B1, A1, B1);
  facade(fSW, { n: 18, first: FIRST, entr: true, vb: VB, veilAll: true });
  facade(fNE, { n: 18, first: FIRST, entr: true, vb: VB, vgw: [5, 6] }); // bays 5, 6 = the cafe windows (b 50.85, 47.1)
  // ends: 7 bays; the skywalks block the upper windows (NW: s 8.68..11.82; SE: s 25.84..29.08)
  facade(fNW, { n: 7, first: 6.27, blank: [[A1 - 26.4, H.skyB, A1 - 23.28, H.skyT]] });
  facade(fSE, { n: 7, first: 6.27, blank: [[25.84, H.skyB, 29.08, H.skyT]] });
  stoop(fSW, B1 / 2);
  stoop(fNE, B1 / 2);
  // roof: tile ring (outer hips) over the eave ring; inner well with a flat membrane at 17.4
  const OV = 1.0,
    ER = [
      [-OV, -OV],
      [A1 + OV, -OV],
      [A1 + OV, B1 + OV],
      [-OV, B1 + OV],
    ];
  const roof = hipPoly(B.tile, null, fr, ER, H.eave, H.top, { pitch: 0.6, soffit: B.soffit });
  const ins = roof.ins.map(([a, b]) => fr.P(a, b));
  for (let i = 0; i < 4; i++) {
    const f = makeFace(ins[i], ins[(i + 1) % 4], ins);
    fq(B.well, f, 0, H.well, f.L, roof.top, 0, 0.5, 0.5);
  }
  fillPoly(B.membrane, ins, H.well, 0.25);
  {
    const er = ER.map(([a, b]) => fr.P(a, b));
    for (let i = 0; i < 4; i++) {
      const f = makeFace(er[i], er[(i + 1) % 4], er);
      fq(B.fascia, f, 0, H.eave - 0.28, f.L, H.eave + 0.02, 0.01);
    }
  }
  // penthouses (brick, light roofs), hexagonal skylight lantern, vents
  for (const [a0, a1, b0, b1, h] of [
    [16.5, 26.5, 43, 53, 2.6],
    [19.4, 27.4, 58.6, 66.6, 2.3],
  ]) {
    const pr = fr.rect(a0, a1, b0, b1);
    for (let i = 0; i < 4; i++) {
      const f = makeFace(pr[i], pr[(i + 1) % 4], pr);
      fq(B.brick, f, 0, H.well, f.L, H.well + h, 0, KB, KB);
      fBox(B.stone, f, -0.05, f.L + 0.05, -0.3, 0.05, H.well + h, H.well + h + 0.2, KS);
    }
    fillPoly(B.membrane, pr, H.well + h + 0.2, 0.25);
    const d = makeFace(pr[0], pr[1], pr);
    fq(B.frame, d, d.L / 2 - 0.5, H.well, d.L / 2 + 0.5, H.well + 2.1, 0.02);
  }
  {
    const p = fr.P(24.8, 15.8);
    vCyl(B.metal, p[0], p[1], 1.9, H.well, H.well + 0.5, 6);
    vCyl(B.glassA, p[0], p[1], 1.8, H.well + 0.5, H.well + 1.3, 6);
    vCyl(B.metal, p[0], p[1], 1.85, H.well + 1.3, H.well + 2.1, 6, undefined, 0.2);
  }
  for (const [a, b, w, h] of [
    [14, 22, 1.4, 1.0],
    [12, 32, 1.0, 0.8],
    [20, 30, 1.0, 0.8],
    [13, 40, 2.2, 1.3],
    [12, 56, 1.0, 0.8],
    [17, 61, 1.2, 1.1],
    [22, 36, 0.8, 0.7],
    [14, 50, 0.8, 0.7],
    [24, 24, 0.8, 0.7],
  ])
    xBox(B.metal, fr.rect(a - w / 2, a + w / 2, b - w / 2, b + w / 2), H.well, H.well + h, 0.5);
  for (const [a, b] of [
    [11, 26],
    [11, 36],
    [11, 46],
    [11, 60],
    [26, 30],
    [26, 40],
  ]) {
    const p = fr.P(a, b);
    vCyl(B.metal, p[0], p[1], 0.12, H.well, H.well + 1.6, 6);
  }

  // ---------------------------------------------------------------- skywalks (two storeys on 5 m, brick, windows in the MSEE rhythm)
  function skywalk(ring, ends) {
    const [p0, p1, p2, p3] = ring; // ends = indices of the two long sides
    for (const [i, j] of ends) {
      const f = makeFace(ring[i], ring[j], ring),
        n = Math.max(1, Math.round(f.L / BAY)),
        bw = f.L / n,
        holes = [];
      for (let k = 0; k < n; k++)
        for (const [y0, y1] of [H.w2, H.w3]) {
          const s = bw * (k + 0.5),
            r = [s - 0.8, y0, s + 0.8, y1];
          holes.push(r);
          steelWindow(WIN, f, r[0], r[2], y0, y1, {
            cols: 2,
            rows: 2,
            dep: 0.12,
            sill: 0,
            revK: KB,
          });
          heads(f, r[0], r[2], y1);
        }
      holey(B.brick, f, 0, f.L, H.skyB, H.skyT, holes, [KB, KB]);
      for (const [y0, y1] of [
        [H.skyB, H.skyB + 0.45],
        [H.sb2[0], H.sb2[1]],
        [H.sb3[0], H.sb3[1]],
      ])
        fBox(B.stone, f, 0, f.L, 0, 0.07, y0, y1, KS);
      fBox(B.stone, f, 0, f.L, -0.3, 0.08, H.skyT - 0.3, H.skyT, KS);
    }
    fillPoly(B.stone, ring, H.skyB, 0.5);
    fillPoly(B.membrane, ring, H.skyT - 0.05, 0.25);
    void p0;
    void p1;
    void p2;
    void p3;
  }
  skywalk(SK1, [
    [0, 3],
    [1, 2],
  ]);
  skywalk(SK2, [
    [0, 3],
    [1, 2],
  ]);

  // ---------------------------------------------------------------- site
  const pad = (buf, a0, a1, b0, b1, y = 0.03) =>
    fillPoly(buf, fr.rect(a0, a1, b0, b1), y, buf === B.pavers || buf === B.paversG ? 0.5 : 0.25);
  const clear = [RING, SK1, SK2];
  const site = (a0, a1, b0, b1) => clear.push(fr.rect(a0, a1, b0, b1));
  const shrubs = [],
    cb = B1 / 2;
  const bed = (a0, a1, b0, b1, kinds = [B.shrub, B.shrub2], dens = 1.2, curb = true) => {
    pad(B.mulch, a0, a1, b0, b1, 0.06);
    if (curb) xBox(B.stone, fr.rect(a0, a1, b0, b1), -0.1, 0.06, 1);
    site(a0, a1, b0, b1);
    const long = b1 - b0 > a1 - a0;
    for (let t = (long ? b0 : a0) + 0.7; t < (long ? b1 : a1) - 0.4; t += dens * (0.8 + R() * 0.4))
      shrubs.push(
        long
          ? [(a0 + a1) / 2 + (R() - 0.5) * (a1 - a0 - 1), t, kinds[(R() * kinds.length) | 0]]
          : [t, (b0 + b1) / 2 + (R() - 0.5) * (b1 - b0 - 1), kinds[(R() * kinds.length) | 0]],
      );
  };
  // SW: forecourt + steps landing, foundation beds, axial paver walk to the mall with pedestals, seat walls and beds at its end
  pad(B.paversG, -16, 0, cb - 4.6, cb + 4.6);
  site(-16, 0, cb - 4.6, cb + 4.6);
  pad(B.paversG, -38, -16, cb - 3, cb + 3);
  site(-38, -16, cb - 3, cb + 3);
  for (const [b0, b1] of [
    [0.5, cb - 7.2],
    [cb + 7.2, B1 - 0.5],
  ])
    bed(-1.8, 0, b0, b1);
  const pedL = [],
    walk = (a, b) => fr.P(a, b);
  for (let k = 0; k < 6; k++) {
    const a = -20.5 - k * 2.7;
    for (const b of [cb - 3.45, cb + 3.45]) {
      const p = walk(a, b);
      pedestal(p[0], p[1]);
      pedL.push(p);
    }
  }
  for (const b of [cb - 3.45, cb + 3.45])
    for (let k = 0; k < 5; k++) {
      const a0 = -20.5 - k * 2.7 - 0.5,
        a1 = a0 - 1.7;
      xBox(B.stone, fr.rect(a1, a0, b - 0.25, b + 0.25), 0, 0.5, KS);
    }
  for (const [b0, b1] of [
    [cb - 16, cb - 3.95],
    [cb + 3.95, cb + 16],
  ]) {
    xBox(B.stone, fr.rect(-34.6, -34.0, b0, b1), 0, 0.5, KS);
    xBox(B.stone, fr.rect(-34.68, -33.92, b0 - 0.04, b1 + 0.04), 0.5, 0.58, KS);
    bed(-33.9, -31.6, b0, b1, [B.red, B.red, B.shrub], 1.0, false);
  }
  // NE: pink paver plaza, brick planter walls with beds either side of the entrance, foundation beds
  pad(B.pavers, A1, A1 + 16, cb - 14, cb + 14);
  site(A1, A1 + 16, cb - 14, cb + 14);
  for (const [b0, b1] of [
    [cb - 15, cb - 7.1],
    [cb + 7.1, cb + 15],
  ]) {
    const pr = fr.rect(A1, A1 + 3.0, b0, b1);
    for (let i = 1; i < 4; i++) {
      const f = makeFace(pr[i], pr[(i + 1) % 4], pr);
      fBox(B.brick, f, 0, f.L, -0.35, 0, 0, 0.75, KB);
      fBox(B.stone, f, -0.04, f.L + 0.04, -0.39, 0.04, 0.75, 0.86, KS);
    }
    fillPoly(B.mulch, fr.rect(A1, A1 + 2.65, b0 + 0.35, b1 - 0.35), 0.55, 0.25);
    for (let b = b0 + 0.9; b < b1 - 0.5; b += 1.1)
      shrubs.push([A1 + 1.4 + (R() - 0.5) * 0.6, b, R() < 0.5 ? B.shrub : B.shrub2, 0.55]);
  }
  for (const [b0, b1] of [
    [0.5, cb - 15.2],
    [cb + 15.2, B1 - 0.5],
  ])
    bed(A1, A1 + 1.8, b0, b1);
  // ends: concrete aprons + beds
  pad(B.conc, -2, A1 + 2, -4.5, 0);
  site(-2, A1 + 2, -4.5, 0);
  pad(B.conc, -2, A1 + 2, B1, B1 + 4.5);
  site(-2, A1 + 2, B1, B1 + 4.5);
  for (const [b, y = 0] of shrubs.map((s) => [s, s[3]])) {
    const p = fr.P(b[0], b[1]),
      r = 0.4 + R() * 0.25;
    blob(b[2], [p[0], y + r * 0.75, p[1]], r, r * 0.8, r, R);
  }
  // furniture (instanced)
  const L = (a, b, extra = {}) => {
    const p = fr.P(a, b);
    return { x: p[0], z: p[1], ...extra };
  };
  const yawB = Math.atan2(-(fr.P(0, 1)[1] - fr.P(0, 0)[1]), fr.P(0, 1)[0] - fr.P(0, 0)[0]);
  const lamps = [
    L(-15, cb - 9),
    L(-15, cb + 9),
    L(-8, 2),
    L(-8, B1 - 2),
    L(A1 + 15, cb - 15),
    L(A1 + 15, cb + 15),
    L(A1 + 4.5, 2),
    L(A1 + 4.5, B1 - 2),
    L(20, -6),
    L(20, B1 + 6),
  ];
  const benches = [
    L(-12, cb - 6.2, { yaw: yawB + Math.PI / 2 }),
    L(-12, cb + 6.2, { yaw: yawB + Math.PI / 2 }),
    L(-6, cb - 6.2, { yaw: yawB + Math.PI / 2 }),
    L(-6, cb + 6.2, { yaw: yawB + Math.PI / 2 }),
    L(A1 + 10, cb - 12, { yaw: yawB }),
    L(A1 + 10, cb + 12, { yaw: yawB }),
  ];
  const racks = [],
    bikes = [];
  for (let b = cb + 16.5; b < cb + 24; b += 0.9) {
    racks.push(L(A1 + 6, b, { yaw: yawB + Math.PI / 2 }));
    if (R() < 0.6) bikes.push(L(A1 + 6, b + 0.05, { yaw: yawB + Math.PI / 2 }));
  }
  for (let b = cb - 24; b < cb - 16.5; b += 0.9) {
    racks.push(L(A1 + 6, b, { yaw: yawB + Math.PI / 2 }));
    if (R() < 0.5) bikes.push(L(A1 + 6, b + 0.05, { yaw: yawB + Math.PI / 2 }));
  }
  pad(B.conc, A1 + 4.8, A1 + 7.2, cb + 16, cb + 24.4, 0.035);
  pad(B.conc, A1 + 4.8, A1 + 7.2, cb - 24.4, cb - 16, 0.035);
  const near = new Group();
  near.name = 'msee_near';
  addBufs(near, B);
  const veil = new Group();
  veil.name = 'msee-veil';
  addBufs(veil, VB);
  near.add(veil);
  for (const m of near.children)
    if (
      m.material === M.pavers ||
      m.material === M.conc ||
      m.material === M.mulch ||
      m.material === M.membrane
    )
      m.castShadow = false;
  const props = new Group();
  props.name = 'msee_props';
  props.add(
    ...inst(PROTO, MATS, PROTO.lamp, lamps),
    ...inst(PROTO, MATS, PROTO.bench, benches),
    ...inst(PROTO, MATS, PROTO.rack, racks),
    ...inst(
      PROTO,
      MATS,
      PROTO.bike,
      bikes.map((b) => ({ ...b, color: new Color().setHSL(R(), 0.45, 0.3) })),
    ),
  );
  const TREES = [];
  for (const [b0, b1] of [
    [3, cb - 8],
    [cb + 8, B1 - 3],
  ])
    for (let b = b0; b <= b1; b += 6.2)
      for (const a of [-5.5, -11]) TREES.push([a, b + (a < -8 ? 3.1 : 0), 'pear']);
  TREES.push(
    [A1 + 13, cb - 9, 'pear'],
    [A1 + 13, cb + 9, 'pear'],
    [A1 + 1.5, cb - 11, 'pear'],
    [A1 + 1.5, cb + 11, 'pear'],
    [-40, cb - 12, 'locust'],
    [-40, cb + 12, 'locust'],
  );
  const trees = buildWalkTrees({
    props: TREES.map(([a, b, sp]) => {
      const p = fr.P(a, b);
      return { x: p[0], z: p[1], y: 0, sp, scale: 0.72 };
    }),
  });
  props.add(trees);
  near.add(props);
  const siteSolids = [
    ...lamps,
    ...TREES.map(([a, b]) => L(a, b)),
    ...pedL.map(([x, z]) => ({ x, z })),
  ].map(({ x, z }) => [
    [x - 0.3, z - 0.3],
    [x + 0.3, z - 0.3],
    [x + 0.3, z + 0.3],
    [x - 0.3, z + 0.3],
  ]);

  // ---------------------------------------------------------------- far LOD (< 5k tris): prisms with a baked one-bay facade + roof
  const farWall = canvasTex(Math.round(BAY * 24), 16 * 24, (g, w, h) => {
    const s = 24,
      Y = (y) => h - y * s,
      Rf = rng(5);
    g.fillStyle = '#9b4634';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) {
      g.fillStyle = Rf() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.05)';
      g.fillRect(Rf() * w, Rf() * h, 3, 1);
    }
    g.fillStyle = '#d8cfbc';
    for (const [a, b] of [[0, H.base], H.gb, H.sb2, H.sb3]) g.fillRect(0, Y(b), w, (b - a) * s);
    g.fillStyle = '#29313a';
    for (const [hw, [a, b]] of [
      [1.2, H.gw],
      [0.8, H.w2],
      [0.8, H.w3],
    ])
      g.fillRect(w / 2 - hw * s, Y(b), 2 * hw * s, (b - a) * s);
    g.fillStyle = '#d8cfbc';
    for (const y of [H.w2[1], H.w3[1]])
      for (const x of [w / 2 - 0.8 * s, w / 2 + 0.8 * s])
        g.fillRect(x - 0.2 * s, Y(y + 0.32), 0.4 * s, 0.3 * s);
  });
  const FM = {
    wall: std({ map: farWall, roughness: 0.9 }),
    tile: std({ color: 0xa04a34, roughness: 0.8 }),
    flat: std({ color: 0xb0b2b0, roughness: 0.9 }),
    stone: std({ color: 0xd8cfbc, roughness: 0.9 }),
    dark: std({ color: 0x2a2f36, roughness: 0.4 }),
  };
  const F = {};
  for (const k of Object.keys(FM)) F[k] = new Buf(FM[k]);
  const prismU = (buf, ring, y0, y1, first) =>
    ring.forEach((A, i) => {
      const f = makeFace(A, ring[(i + 1) % ring.length], ring),
        u0 = (BAY / 2 - (first ?? BAY / 2)) / BAY,
        u1 = u0 + f.L / BAY;
      buf.q(f.P(0, y0), f.P(f.L, y0), f.P(f.L, y1), f.P(0, y1), 1, 1, [
        [u0, y0 / 16],
        [u1, y0 / 16],
        [u1, y1 / 16],
        [u0, y1 / 16],
      ]);
    });
  prismU(F.wall, RING, -0.6, H.eave, FIRST);
  for (const sk of [SK1, SK2]) {
    prismU(F.wall, sk, H.skyB, H.skyT);
    fillPoly(F.stone, sk, H.skyB, 0.5);
    fillPoly(F.flat, sk, H.skyT, 0.25);
  }
  hipPoly(F.tile, F.flat, fr, ER, H.eave, H.top, { pitch: 0.48 });
  for (const f of [fSW, fNE]) {
    fq(F.dark, f, B1 / 2 - 3.7, 0.6, B1 / 2 + 3.7, 8.6, 0.05);
    fq(F.dark, f, B1 / 2 - 6.74, 0.6, B1 / 2 - 4.5, 9.25, 0.05);
    fq(F.dark, f, B1 / 2 + 4.5, 0.6, B1 / 2 + 6.74, 9.25, 0.05);
  }
  const far = new Group();
  far.name = 'msee_far';
  addBufs(far, F);

  // ---------------------------------------------------------------- assemble
  const group = new Group();
  group.name = ID;
  group.add(near, far);
  // the module (site + skywalks + trees) spans > 160 m, so the loader lifts each child on its own: near (whose box takes in
  // the low mall end) came out 0.41 m under far, the interior, the colliders and the flattened ground; it rides far's lift
  near.userData.liftWith = far;
  const forceFar =
    typeof location !== 'undefined' && new URLSearchParams(location.search).get('far') === '1';
  far.visible = forceFar;
  near.visible = !forceFar;
  if (!forceFar)
    group.add(
      lodPump(near, far, C, FAR, (cam, isFar) => {
        if (!isFar && trees.update) trees.update(cam);
      }),
    );
  const stats = {
    tris: triCount(near),
    trisFar: triCount(far),
    draws: drawCount(near),
    drawsFar: drawCount(far),
    split: { trees: triCount(trees), props: triCount(props) },
  };
  const view = (() => {
    const p = fr.P(-44, cb);
    return { x: p[0], z: p[1] };
  })();
  const skySolids = [SK1, SK2].map((poly) => ({ poly, baseY: H.skyB, topY: H.skyT }));
  // walk-in atrium + SE hall + cafe: the slab collider is split round them (the interior owns their walls, floors and roofs)
  const INT = mseeInterior();
  const ringSolids = [
    fr.rect(0, A1, 0, 30.75),
    fr.rect(0, A1, 53.1, B1),
    fr.rect(0, 20.4, 44.75, 53.1),
  ];
  // SW stoop: landing (top 0.6 = atrium floor), three steps, brick balustrades, pedestals
  const stoopSolids = [{ poly: fr.rect(-3, 0, cb - 7, cb + 7), baseY: -0.4, topY: 0.6 }];
  for (let j = 1; j <= 3; j++)
    stoopSolids.push({
      poly: fr.rect(-(3 + 0.36 * j), -(3 + 0.36 * (j - 1)), cb - 3.9, cb + 3.9),
      baseY: -0.4,
      topY: 0.6 - 0.15 * j,
    });
  for (const [b0, b1] of [
    [30.75, 32.85],
    [42.65, 44.75],
  ])
    stoopSolids.push({ poly: fr.rect(-3, -2.65, b0, b1), baseY: 0.6, topY: 1.42 });
  for (const b of [33.35, 42.15])
    stoopSolids.push({
      poly: fr.rect(-3.5 - 0.56, -3.5 + 0.56, b - 0.56, b + 0.56),
      baseY: 0,
      topY: 1.6,
    });
  // NE stoop (drawn by stoop(fNE) as on the SW): brick balustrades and cheek pedestals
  const neSolids = [];
  for (const [b0, b1] of [
    [30.75, 32.85],
    [42.65, 44.75],
  ])
    neSolids.push({ poly: fr.rect(A1 + 2.65, A1 + 3, b0, b1), baseY: 0.6, topY: 1.42 });
  for (const b of [33.35, 42.15])
    neSolids.push({
      poly: fr.rect(A1 + 3.5 - 0.56, A1 + 3.5 + 0.56, b - 0.56, b + 0.56),
      baseY: 0,
      topY: 1.6,
    });
  // NE landing (top 0.6 = atrium floor) + its three steps, as on the SW
  neSolids.push({ poly: fr.rect(A1, A1 + 3, cb - 7, cb + 7), baseY: -0.4, topY: 0.6 });
  for (let j = 1; j <= 3; j++)
    neSolids.push({
      poly: fr.rect(A1 + 3 + 0.36 * (j - 1), A1 + 3 + 0.36 * j, cb - 3.9, cb + 3.9),
      baseY: -0.4,
      topY: 0.6 - 0.15 * j,
    });
  void G;
  void zone;
  void W3;
  return {
    id: ID,
    group,
    solids: [
      ringSolids[0],
      ...siteSolids,
      ...skySolids,
      ringSolids[1],
      ringSolids[2],
      ...stoopSolids,
      ...INT.solids,
      ...neSolids,
    ],
    clear,
    view,
    stats,
    boxes: INT.boxes,
    interiorBoxes: INT.interiorBoxes,
    lights: INT.lights,
    navOpen: INT.navOpen,
    interior: INT.interior,
    update() {
      const ib = INT.interior.built;
      veil.visible = !ib?.visible;
    },
    // hidden sink (terrain.js flattenPoly opts.hidden) under the grand stair: physics heightAt drops below the basement
    // landing (module y -3.0) so the two flights down are walkable, while the rendered ground keeps its height; the
    // ground is cut away (opts.holes, world AABB) over the well and the landing, which the atrium floor covers above.
    // The sink rect is the stair + 2 m so the 2 m grid's interpolation slope stays outside the shaft walls.
    afterLift({ terrain: T, baseY, baseAt }) {
      if (!T?.flattenPoly || !T.renderHeightAt) return;
      const hole = fr.rect(14.3, 24.8, 36.1, 39.4),
        mid = fr.P(19.5, 37.75),
        y0 = baseAt ? baseAt(mid[0], mid[1]) : baseY; // the interior's lift (the module's baseY is the sprawl median)
      const xs = hole.map((p) => p[0]),
        zs = hole.map((p) => p[1]);
      T.flattenPoly(fr.rect(12.3, 26.8, 34.1, 41.4), y0 - 3.6, 0.05, {
        hidden: true,
        holes: [[Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]],
      });
    },
  };
}
