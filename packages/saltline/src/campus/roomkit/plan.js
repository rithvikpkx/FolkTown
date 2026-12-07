// Room-kit plan: one generator (yield per section) that turns a prep() result into an interior-kit build. The same plan runs
// twice: a dry kit (colliders, interiorBoxes, navOpen, light descriptors: the eager pass, so the bake and the audit see the
// colliders) and a meshOnly kit (geometry: the lazy pass). Local metres in the layout frame, y above the module base.
//
// Draws (one merged buffer each): wall, floor (vinyl tile), floor (wood), floor (carpet), ceiling, furniture, light panels,
// clear glass, light pools, chairs, tablet-arm desks and pews (an InstancedMesh each) = 12 per building at most.
// A hall (prep HALL: a church nave) has no ground ceiling: its paint runs up to a pitched timber ceiling in the furniture
// buffer.
// Dress (dress.js): walls painted per room (warm corridors, an accent wall), a dark base band on every wall (the wall map),
// steel corner guards on corridor corners, door sets in the plan doorways (frames, open leaves, blank plaques), shaped
// furniture. Upper floors are not fitted out: they stay solid (opaque facade glass); only the stair core climbs to a
// landing on every floor with a closed door on the core wall.
import { fillPoly } from '../hotspots/lib/common.js';
import {
  ALL,
  aab,
  chairMeshes,
  drawDoor,
  drawPiece,
  FRAME,
  lin,
  NX,
  NY,
  NZ,
  PX,
  PY,
  PZ,
  paintAt,
  rectIndex,
  WALL_DEFAULT,
} from './dress.js';
import { rgrow, rhit, rpoly, rsubAll } from './geom.js';
import { BAND } from './materials.js';

const SKIN = lin(0xe6dfd2),
  CORE = lin(0xddd5c6),
  REVEAL = lin(0xe2dbcd);
const OAKLEAF = lin(0xa47448),
  RAIL = [0.2, 0.21, 0.23],
  CONC = [0.6, 0.6, 0.58],
  LEAF = [0.3, 0.29, 0.28],
  STEEL = [0.75, 0.76, 0.77];
const FLOOR = { stair: lin(0xbdb8ae), shell: lin(0xd8cdb8) };
const FSCALE = { vct: 1 / 1.22, wood: 1 / 1.2, carpet: 1 };
const LIT = new Set(['corridor', 'lobby', 'lounge']);
const NOTROFFER = new Set(['stair', 'lift', 'mechanical', 'worship', 'chancel']);
const TIMBER = lin(0x6b4a32),
  BEAM = lin(0x4a3222),
  WINFRAME = lin(0xe8e2d4),
  SILL = lin(0xd8cfb6);

/**
 * @param K   interior-kit (createInterior)
 * @param P   prep() result
 * @param o   { mats (roomkitMaterials, meshOnly pass), dry (bool) }
 */
export function* plan(K, P, o = {}) {
  const { FY, CY, TOPC, segs, walls, doorRects, rooms, lights, core, exits } = P;
  const dry = !!o.dry,
    M = o.mats || {};
  const W = K.buf(M.wall || 'wall', true),
    FL = K.buf(M.floor || 'floor', true),
    FW = K.buf(M.floorWood || 'floor', true),
    FC = K.buf(M.floorCarpet || 'floor', true),
    CE = K.buf(M.ceiling || 'ceiling');
  const FB = { vct: FL, wood: FW, carpet: FC };
  const FU = K.buf(M.furn || 'wood', true),
    LI = K.buf(M.light || 'light'),
    GL = K.buf(M.glass || 'glass');
  const NOP = { noProxy: true },
    NN = { noProxy: true, noNav: true };
  const bot = Math.min(0, FY) - 0.3;
  const at = P.roomAt || (() => null),
    doorsI = rectIndex(doorRects.map((r) => rgrow(r, 0.03))),
    wallsI = rectIndex(walls);

  // ------------------------------------------------------------------ helpers (local 3D [x, y, z])
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const qn = (B, a, b, c, d, n, col, uvs) => {
    // quad facing n; every wall quad samples the base band by height (v = metres above the floor / BAND)
    if (B === W && !dry) uvs = [a, b, c, d].map((p) => [0, (p[1] - FY) / BAND]);
    const e = sub(b, a),
      f = sub(c, a),
      x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    if (x[0] * n[0] + x[1] * n[1] + x[2] * n[2] >= 0) B.q(a, b, c, d, 1, 1, uvs, col);
    else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col);
  };
  /** triangle facing n */
  const tn = (B, a, b, c, n, col) => {
    const e = sub(b, a),
      f = sub(c, a),
      x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    if (x[0] * n[0] + x[1] * n[1] + x[2] * n[2] >= 0) B.tri(a, b, c, [0, 0], [0, 0], [0, 0], col);
    else B.tri(a, c, b, [0, 0], [0, 0], [0, 0], col);
  };
  const P3 = (s, t, o, y) => [
    s.a[0] + s.u[0] * t + s.n[0] * o,
    y,
    s.a[1] + s.u[1] * t + s.n[1] * o,
  ];
  const segPoly = (s, t0, t1, o0, o1) =>
    [P.P(s, t0, o0), P.P(s, t1, o0), P.P(s, t1, o1), P.P(s, t0, o1)].map(([x, z]) => [x, z]);
  /** vertical face on segment s at inward offset o over t0..t1, y0..y1, facing dir (+1 inward, -1 outward) */
  const face = (B, s, t0, t1, o, y0, y1, col, dir = 1) => {
    if (t1 - t0 < 1e-3 || y1 - y0 < 1e-3) return;
    qn(
      B,
      P3(s, t0, o, y0),
      P3(s, t1, o, y0),
      P3(s, t1, o, y1),
      P3(s, t0, o, y1),
      [s.n[0] * dir, 0, s.n[1] * dir],
      col,
      [
        [t0, y0],
        [t1, y0],
        [t1, y1],
        [t0, y1],
      ],
    );
  };
  /** reveal face across the wall thickness: at t, from o0 to o1, y0..y1, facing +u (dir 1) or -u */
  const jamb = (B, s, t, o0, o1, y0, y1, col, dir) => {
    if (o1 - o0 < 1e-3 || y1 - y0 < 1e-3) return;
    qn(
      B,
      P3(s, t, o0, y0),
      P3(s, t, o1, y0),
      P3(s, t, o1, y1),
      P3(s, t, o0, y1),
      [s.u[0] * dir, 0, s.u[1] * dir],
      col,
    );
  };
  /** horizontal reveal (sill facing up dir 1, head facing down dir -1) */
  const flat = (B, s, t0, t1, o0, o1, y, col, dir) => {
    if (t1 - t0 < 1e-3 || o1 - o0 < 1e-3) return;
    qn(B, P3(s, t0, o0, y), P3(s, t1, o0, y), P3(s, t1, o1, y), P3(s, t0, o1, y), [0, dir, 0], col);
  };
  const rbox = (B, r, y0, y1, col) => {
    if (y1 - y0 > 1e-3 && r[2] - r[0] > 1e-3 && r[3] - r[1] > 1e-3)
      K.box(
        B,
        (r[0] + r[2]) / 2,
        (y0 + y1) / 2,
        (r[1] + r[3]) / 2,
        r[2] - r[0],
        y1 - y0,
        r[3] - r[1],
        0,
        col,
      );
  };
  const colRect = (r, y0, y1, opts) => K.collide(rpoly(r), y0, y1, opts);
  /** paint runs along a face (segment frame s: a, u, n) at offset o over t0..t1: [[t0, t1, colour]], by the room 0.3 m
   * in front of it (accent walls included), fb where no room is */
  const runs = (s, t0, t1, o, fb) => {
    const n = Math.max(1, Math.ceil((t1 - t0) / 0.5 - 1e-6)),
      out = [],
      ax = Math.abs(s.n[0]) > Math.abs(s.n[1]);
    for (let i = 0; i < n; i++) {
      const ta = t0 + ((t1 - t0) * i) / n,
        tb = t0 + ((t1 - t0) * (i + 1)) / n,
        tm = (ta + tb) / 2,
        x = s.a[0] + s.u[0] * tm + s.n[0] * o,
        z = s.a[1] + s.u[1] * tm + s.n[1] * o;
      const col = paintAt(at, x + s.n[0] * 0.3, z + s.n[1] * 0.3, s.n[0], s.n[1], ax ? x : z) || fb;
      const last = out[out.length - 1];
      if (last && last[2] === col) last[1] = tb;
      else out.push([ta, tb, col]);
    }
    return out;
  };
  /** painted vertical face (no top / bottom): runs of room colour; a short end face at a doorway is the frame's lining */
  const pface = (s, t0, t1, o, y0, y1, fb) => {
    if (t1 - t0 <= 0.4) {
      const tm = (t0 + t1) / 2,
        x = s.a[0] + s.u[0] * tm + s.n[0] * (o + 0.05),
        z = s.a[1] + s.u[1] * tm + s.n[1] * (o + 0.05);
      if (doorsI.has(x, z)) return face(W, s, t0, t1, o, y0, y1, FRAME);
    }
    for (const [a, b, col] of runs(s, t0, t1, o, fb)) face(W, s, a, b, o, y0, y1, col);
  };
  /** the four sides of an axis-aligned wall rect as segment frames (n outward), t along, length */
  const sides4 = (r) => [
    { a: [r[2], r[1]], u: [0, 1], n: [1, 0], len: r[3] - r[1] },
    { a: [r[0], r[3]], u: [0, -1], n: [-1, 0], len: r[3] - r[1] },
    { a: [r[2], r[3]], u: [-1, 0], n: [0, 1], len: r[2] - r[0] },
    { a: [r[0], r[1]], u: [1, 0], n: [0, -1], len: r[2] - r[0] },
  ];
  /** a plan wall: painted sides, no top or bottom (hidden by the ceiling and floor) */
  const wallBox = (r, y0, y1, fb = WALL_DEFAULT) => {
    for (const s of sides4(r)) pface(s, 0, s.len, 0, y0, y1, fb);
  };
  /** steel corner guards on a wall rect's convex corners that face a corridor or lobby (not at doorways) */
  const guards = (r) => {
    if (Math.min(r[2] - r[0], r[3] - r[1]) < 0.08) return;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const cx = sx > 0 ? r[2] : r[0],
          cz = sz > 0 ? r[3] : r[1],
          e = 0.06;
        if (
          wallsI.has(cx + sx * e, cz) ||
          wallsI.has(cx, cz + sz * e) ||
          wallsI.has(cx + sx * e, cz + sz * e)
        )
          continue;
        if (doorsI.any([cx - 0.5, cz - 0.5, cx + 0.5, cz + 0.5])) continue;
        const rm = at(cx + sx * 0.3, cz + sz * 0.3);
        if (!rm || (rm.t !== 'corridor' && rm.t !== 'lobby')) continue;
        const g = 0.05,
          y0 = FY + 0.11,
          y1 = FY + 1.3;
        qn(
          FU,
          [cx + sx * 0.004, y0, cz],
          [cx + sx * 0.004, y0, cz - sz * g],
          [cx + sx * 0.004, y1, cz - sz * g],
          [cx + sx * 0.004, y1, cz],
          [sx, 0, 0],
          STEEL,
        );
        qn(
          FU,
          [cx, y0, cz + sz * 0.004],
          [cx - sx * g, y0, cz + sz * 0.004],
          [cx - sx * g, y1, cz + sz * 0.004],
          [cx, y1, cz + sz * 0.004],
          [0, 0, sz],
          STEEL,
        );
      }
  };
  const quadUp = (B, r, y, col, s = 0.5, dir = 1, swap = false) =>
    qn(
      B,
      [r[0], y, r[1]],
      [r[2], y, r[1]],
      [r[2], y, r[3]],
      [r[0], y, r[3]],
      [0, dir, 0],
      col,
      [
        [r[0] * s, r[1] * s],
        [r[2] * s, r[1] * s],
        [r[2] * s, r[3] * s],
        [r[0] * s, r[3] * s],
      ].map((p) => (swap ? [p[1], p[0]] : p)),
    );
  const fill = (B, ring, y, s, col, down = false) =>
    fillPoly(
      {
        tri: (a, b, c, ua, ub, uc) =>
          down ? B.tri(a, c, b, ua, uc, ub, col) : B.tri(a, b, c, ua, ub, uc, col),
      },
      ring,
      y,
      s,
    );

  // core extent on each segment (the inner skin face climbs to TOPC there, without openings)
  const coreSpan = (s) => {
    if (!core) return null;
    const r = core.rect,
      pts = [
        [r[0], r[1]],
        [r[2], r[1]],
        [r[2], r[3]],
        [r[0], r[3]],
      ];
    const ts = [],
      os = [];
    for (const p of pts) {
      const dx = p[0] - s.a[0],
        dz = p[1] - s.a[1];
      ts.push(dx * s.u[0] + dz * s.u[1]);
      os.push(dx * s.n[0] + dz * s.n[1]);
    }
    if (Math.min(...os) > s.din + 0.6 || Math.max(...os) < 0) return null;
    const t0 = Math.max(s.e0, Math.min(...ts) - 0.3),
      t1 = Math.min(s.e1, Math.max(...ts) + 0.3);
    return t1 > t0 ? [t0, t1] : null;
  };

  // ------------------------------------------------------------------ skin: inner faces, reveals, glass, colliders
  for (const s of segs) {
    const cs = coreSpan(s);
    for (let pi = 0; pi < s.pcs.length; pi++) {
      const pc = s.pcs[pi],
        first = pi === 0,
        last = pi === s.pcs.length - 1,
        inner = pc.off + pc.din;
      const ta = first ? Math.min(pc.u0, s.e0) : pc.u0 - (pc.rec ? 0.3 : 0),
        tb = last ? Math.max(pc.u1, s.e1) : pc.u1 + (pc.rec ? 0.3 : 0);
      const ds = s.doors.filter((d) => (d.u0 + d.u1) / 2 >= pc.u0 && (d.u0 + d.u1) / 2 <= pc.u1);
      const ws = pc.rec ? [] : s.wins.filter((w) => w.u1 > pc.u0 && w.u0 < pc.u1);
      // colliders: full height between doors, lintel above, sill below. A corner end stops 7 mm short (still inside the
      // neighbour's skin): on the corner itself its end face would lie in the footprint edge's plane (the plinth and upper
      // mass faces), and at a re-entrant corner in the neighbour's inner face (a ray hitting either would tie)
      // The outer face stands 57 mm proud of the shell line, not 50: the facade modules' upper-storey solids end 50 mm out
      const SKO = 0.057,
        ca = first ? Math.min(0, s.e0) + 0.007 : pc.u0,
        cb = last ? Math.max(s.len, s.e1) - 0.007 : pc.u1;
      let t = ca;
      for (const d of [...ds].sort((p, q) => p.u0 - q.u0)) {
        K.collide(segPoly(s, t, d.u0, pc.off - SKO, inner), bot, s.top);
        K.collide(segPoly(s, d.u0, d.u1, pc.off - SKO, inner), d.y1, s.top, NN);
        if (d.y0 > bot + 0.02)
          K.collide(segPoly(s, d.u0, d.u1, pc.off - SKO, inner), bot, d.y0, NOP);
        t = d.u1;
      }
      K.collide(segPoly(s, t, cb, pc.off - SKO, inner), bot, s.top);
      if (pc.rec) {
        // return walls at the recess ends: 7 mm into the recess, 20 mm out past the shell line and 7 mm short of the recessed
        // piece's inner face, so no face of theirs lies in a neighbour's end plane, the footprint edge's or a notch wall's
        K.collide(segPoly(s, pc.u0 - 0.3, pc.u0 + 0.007, -0.02, inner - 0.007), bot, s.top);
        K.collide(segPoly(s, pc.u1 - 0.007, pc.u1 + 0.3, -0.02, inner - 0.007), bot, s.top);
      }
      if (dry) continue;
      // inner face with openings: vertical strips between hole edges
      const holes = [
        ...ws.map((w) => ({ u0: w.u0, u1: w.u1, y0: w.y0, y1: w.y1 })),
        ...ds.map((d) => ({ u0: d.u0, u1: d.u1, y0: FY - 0.05, y1: d.y1 })),
      ];
      const cut = [ta, tb, ...holes.flatMap((h) => [h.u0, h.u1])]
        .filter((v) => v >= ta && v <= tb)
        .sort((p, q) => p - q);
      for (let i = 0; i + 1 < cut.length; i++) {
        const t0 = cut[i],
          t1 = cut[i + 1];
        if (t1 - t0 < 1e-3) continue;
        const mid = (t0 + t1) / 2,
          hs = holes.filter((h) => mid > h.u0 && mid < h.u1).sort((p, q) => p.y0 - q.y0);
        const rs = runs(s, t0, t1, inner, SKIN);
        let y = FY;
        for (const h of hs) {
          for (const [a, b, col] of rs) face(W, s, a, b, inner, y, Math.max(y, h.y0), col);
          y = Math.max(y, h.y1);
        }
        for (const [a, b, col] of rs) face(W, s, a, b, inner, y, CY, col);
      }
      if (cs && cs[1] > ta && cs[0] < tb)
        face(W, s, Math.max(ta, cs[0]), Math.min(tb, cs[1]), inner, CY, TOPC, CORE);
      for (const w of ws) {
        // window reveals from the glass plane to the inner face, the clear pane is the facade's
        const o0 = Math.min(inner - 0.02, Math.max(pc.off, w.o));
        jamb(W, s, w.u0, o0, inner, w.y0, w.y1, REVEAL, 1);
        jamb(W, s, w.u1, o0, inner, w.y0, w.y1, REVEAL, -1);
        flat(W, s, w.u0, w.u1, o0, inner, w.y0, REVEAL, 1);
        flat(W, s, w.u0, w.u1, o0, inner, w.y1, REVEAL, -1);
      }
      for (const d of ds) {
        const o0 = Math.min(inner - 0.02, Math.max(pc.off, d.o));
        jamb(W, s, d.u0, o0, inner, FY, d.y1, REVEAL, 1);
        jamb(W, s, d.u1, o0, inner, FY, d.y1, REVEAL, -1);
        flat(W, s, d.u0, d.u1, o0, inner, d.y1, REVEAL, -1);
        if (d.y0 > FY + 0.01) {
          flat(FL, s, d.u0, d.u1, o0, inner, d.y0, CONC, 1);
          face(FL, s, d.u0, d.u1, inner, FY, d.y0, CONC);
        }
        if (d.y0 < FY - 0.01) face(FL, s, d.u0, d.u1, pc.off, d.y0, FY, CONC, -1); // threshold riser up from the outside sill
      }
      if (pc.rec) {
        // interior faces of the return walls
        jamb(W, s, pc.u0 - 0.3, pc.din, inner, FY, CY, SKIN, -1);
        jamb(W, s, pc.u1 + 0.3, pc.din, inner, FY, CY, SKIN, 1);
      }
    }
    if (!dry)
      for (const q of s.glass) qn(GL, q[0], q[1], q[2], q[3], [s.n[0], 0, s.n[1]], undefined); // clear ground-floor panes (both sides render)
    yield;
  }

  // inner steps where an entrance sill stands well above the floor (more than one 0.22 m step)
  for (const d of exits) {
    const h = d.y0 - FY;
    if (h <= 0.22) continue;
    const s = d.s,
      pc = s.pcs.find((p) => (d.u0 + d.u1) / 2 >= p.u0 && (d.u0 + d.u1) / 2 <= p.u1) || s.pcs[0],
      inner = pc.off + pc.din;
    const n = Math.ceil(h / 0.2 - 1e-9),
      r = h / n;
    for (let i = 1; i < n; i++) {
      const top = d.y0 - i * r,
        o0 = inner + (i - 1) * 0.3,
        o1 = inner + i * 0.3;
      K.collide(segPoly(s, d.u0, d.u1, o0, o1), bot, top, NOP);
      if (!dry) {
        flat(FL, s, d.u0, d.u1, o0, o1, top, CONC, 1);
        face(FL, s, d.u0, d.u1, o1, FY, top, CONC);
        jamb(FL, s, d.u0, o0, o1, FY, top, CONC, -1);
        jamb(FL, s, d.u1, o0, o1, FY, top, CONC, 1);
      }
    }
  }
  // the entrance leaves stand open (V-INT-005): swung outward (exterior doors open out, for egress) against the reveals,
  // one leaf per 1.3 m of width, so they never stand in the plan's rooms or the stair core
  for (const d of exits) {
    const s = d.s,
      n = d.u1 - d.u0 > 1.3 ? 2 : 1,
      lw = Math.min(1.2, (d.u1 - d.u0) / n),
      o1 = Math.max(0.02, d.o),
      o0 = o1 - lw,
      y0 = d.y0,
      y1 = Math.min(d.y1, y0 + 2.25);
    for (let i = 0; i < n; i++) {
      const t = i ? d.u1 - 0.07 : d.u0 + 0.02;
      K.collide(segPoly(s, t, t + 0.05, o0, o1), y0, y1, NN);
      if (dry) continue;
      jamb(FU, s, t, o0, o1, y0, y1, LEAF, -1);
      jamb(FU, s, t + 0.05, o0, o1, y0, y1, LEAF, 1);
      face(FU, s, t, t + 0.05, o0, y0, y1, LEAF, -1);
      jamb(FU, s, t + 0.052, o1 - 0.2, o1 - 0.15, y0 + 0.95, y0 + 1.1, STEEL, 1);
      jamb(FU, s, t - 0.002, o1 - 0.2, o1 - 0.15, y0 + 0.95, y0 + 1.1, STEEL, -1); // pulls
    }
  }
  yield;

  // ------------------------------------------------------------------ floor + ceiling
  for (const ring of P.L.shell) {
    K.collide(ring, bot, FY, NN);
    if (!dry) fill(FL, ring, FY - 0.006, FSCALE.vct, FLOOR.shell);
  }
  // the ceiling pieces come from prep (flats: the plan mass clipped to the shell, the shaft and the halls open)
  if (!dry)
    for (let i = 0; i < P.ceil.length; i++) {
      fill(CE, P.ceil[i], CY, 1 / 1.2, undefined, true);
      if (i % 24 === 23) yield;
    }
  yield;

  // ------------------------------------------------------------------ halls (prep rm.hall): open to a pitched ceiling
  // the room's paint runs up from CY on the union's edges (bands; over an open arch they are the wall above it) to a
  // timber ceiling HY at the sides rising to a ridge down the long middle; tie beams across with a king post to the
  // ridge, and pendants hung between them over a pool of light each
  const halls = rooms.filter((rm) => rm.hall);
  if (!dry)
    for (const rm of halls) {
      const { rects, edges, HY, ax, vr, half, rise } = rm.hall,
        lo = 1 - ax,
        yAt = (v) => HY + rise * Math.max(0, 1 - Math.abs(v - vr) / half),
        brk = [vr - half, vr, vr + half],
        f = rm.fit,
        R2 = (a0, a1, b0, b1) => (ax === 0 ? [a0, b0, a1, b1] : [b0, a0, b1, a1]),
        pt = (v, l, y) => (ax === 0 ? [v, y, l] : [l, y, v]),
        eAx = (e) => (e.u[0] ? 0 : 1); // the axis an edge runs along
      // split [a, b] (along axis ax) at the ridge breakpoints
      const spans = (a, b) => {
        const vs = [a, ...brk.filter((v) => v > a + 1e-3 && v < b - 1e-3), b];
        return vs.slice(1).map((v, i) => [vs[i], v]);
      };
      for (const e of edges) {
        const a0 = e.a[eAx(e)],
          b0 = a0 + e.len,
          n = [e.n[0], 0, e.n[1]];
        if (eAx(e) === ax)
          for (const [a, b] of spans(a0, b0)) {
            const l = e.a[lo];
            qn(W, pt(a, l, CY), pt(b, l, CY), pt(b, l, yAt(b)), pt(a, l, yAt(a)), n, rm.paint);
          }
        else {
          const v = e.a[ax],
            y = yAt(v);
          qn(W, pt(v, a0, CY), pt(v, b0, CY), pt(v, b0, y), pt(v, a0, y), n, rm.paint);
        }
      }
      for (const r of rects)
        for (const [a, b] of spans(r[ax], r[ax + 2])) {
          const l0 = r[lo],
            l1 = r[lo + 2];
          qn(
            FU,
            pt(a, l0, yAt(a)),
            pt(b, l0, yAt(b)),
            pt(b, l1, yAt(b)),
            pt(a, l1, yAt(a)),
            [0, -1, 0],
            TIMBER,
          );
        }
      // tie beams: nb across the long run of the fit rect, each spanning the hall rects at its line (none where an edge
      // crosses the hall nearby, so no beam face lies in a band's plane), a king post up to the ridge
      const L0 = f[lo],
        L1 = f[lo + 2],
        nb = Math.max(1, Math.round((L1 - L0) / 3.6)),
        sp = (L1 - L0) / nb,
        longF = ax === 0 ? PZ | NZ : PX | NX,
        endF = ax === 0 ? PX | NX : PZ | NZ,
        beams = [];
      for (let i = 0; i < nb; i++) {
        const l = L0 + (i + 0.5) * sp;
        if (edges.some((e) => eAx(e) === ax && Math.abs(e.a[lo] - l) < 0.2)) continue;
        const on = rects.filter(
          (r) =>
            r[lo] < l - 0.12 && r[lo + 2] > l + 0.12 && r[ax + 2] > vr - half && r[ax] < vr + half,
        );
        if (!on.length) continue;
        const v0 = Math.min(...on.map((r) => r[ax])),
          v1 = Math.max(...on.map((r) => r[ax + 2]));
        aab(FU, R2(v0, v1, l - 0.12, l + 0.12), HY - 0.4, HY, BEAM, longF | NY);
        if (rise > 0.3)
          aab(FU, R2(vr - 0.09, vr + 0.09, l - 0.09, l + 0.09), HY, HY + rise, BEAM, longF | endF);
        beams.push(l);
      }
      // pendants: two rows between the beams, a glowing drum at 4 m on a rod up to the ceiling
      for (let i = 0; i + 1 < beams.length; i++) {
        const l = (beams[i] + beams[i + 1]) / 2;
        for (const v of [vr - half / 2, vr + half / 2]) {
          aab(
            LI,
            R2(v - 0.22, v + 0.22, l - 0.22, l + 0.22),
            FY + 4.0,
            FY + 4.5,
            undefined,
            ALL & ~PY,
          );
          aab(
            FU,
            R2(v - 0.015, v + 0.015, l - 0.015, l + 0.015),
            FY + 4.5,
            yAt(v),
            RAIL,
            longF | endF,
          );
          const [x, , z] = pt(v, l, 0);
          K.lightPool(x, z, 2.2, { y: FY + 0.012, intensity: 0.2, seg: 8, color: 0xffe2bc });
        }
      }
      // tall side windows (prep hall.wins, the facade's): a glowing pane (a round head: a fan of 8) just off the wall, a
      // cream frame strip round it, a mullion between columns, transoms at the rows, a stone sill
      for (const w of rm.hall.wins) {
        const n = ax === 0 ? [-w.sg, 0, 0] : [0, 0, -w.sg],
          v0 = w.v - w.sg * 0.03,
          v1 = w.v - w.sg * 0.045,
          r = w.arch ? w.w / 2 : 0,
          ys = w.y1 - r,
          l0 = w.l - w.w / 2,
          l1 = w.l + w.w / 2,
          fw = 0.09,
          arc = (vv, rr, a) => pt(vv, w.l + rr * Math.cos(a), ys + rr * Math.sin(a)),
          head = (dl) => (r ? ys + Math.sqrt(Math.max(0, r * r - dl * dl)) : w.y1),
          bar = (a0, a1, y0, y1) =>
            qn(FU, pt(v1, a0, y0), pt(v1, a1, y0), pt(v1, a1, y1), pt(v1, a0, y1), n, WINFRAME);
        qn(LI, pt(v0, l0, w.y0), pt(v0, l1, w.y0), pt(v0, l1, ys), pt(v0, l0, ys), n);
        bar(l0 - fw, l0, w.y0, ys);
        bar(l1, l1 + fw, w.y0, ys);
        if (r)
          for (let k = 0; k < 8; k++) {
            const a0 = (Math.PI * k) / 8,
              a1 = (Math.PI * (k + 1)) / 8;
            tn(LI, pt(v0, w.l, ys), arc(v0, r, a0), arc(v0, r, a1), n);
            qn(
              FU,
              arc(v1, r, a0),
              arc(v1, r, a1),
              arc(v1, r + fw, a1),
              arc(v1, r + fw, a0),
              n,
              WINFRAME,
            );
          }
        else bar(l0 - fw, l1 + fw, w.y1, w.y1 + fw);
        for (let k = 1; k < w.cols; k++) {
          const lm = l0 + (w.w * k) / w.cols;
          bar(lm - 0.03, lm + 0.03, w.y0, head(lm - w.l));
        }
        for (const t of w.rows) {
          const y = w.y0 + (w.y1 - w.y0) * t;
          if (y > ys) continue;
          bar(l0, l1, y - 0.03, y + 0.03);
        }
        aab(
          FU,
          R2(...(w.sg > 0 ? [w.v - 0.16, w.v] : [w.v, w.v + 0.16]), l0 - fw, l1 + fw),
          w.y0 - 0.1,
          w.y0,
          SILL,
          ALL,
        );
      }
      yield;
    }

  // ------------------------------------------------------------------ interior walls (plan), lintels over doorways
  // pilaster bumps and corner specks (under 0.45 m both ways) are drawn but get no collider: no gap they leave admits a
  // 0.6 m capsule, and they were a third of the colliders. Faces: the layout's simplified outline (prep wallFaces), with
  // boxes only for the rects prep cut (their new end faces); layouts without an outline draw every rect as a box
  // Wall rects may overlap (a pilaster bump over a thin wall run): each collides only where no earlier rect does, so no
  // two colliders share a face in one plane (a ray hitting it would tie, and the collision bake's live/port check flips)
  const boxSet = new Set(P.boxWalls || walls),
    wcol = [];
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    if (Math.max(w[2] - w[0], w[3] - w[1]) >= 0.45) {
      const over = wcol.filter((c) => rhit(w, c));
      for (const q of over.length ? rsubAll([w], over, 0.005) : [w]) colRect(q, FY, CY, NOP);
      wcol.push(w);
    }
    if (!dry) {
      if (boxSet.has(w)) wallBox(w, FY, CY);
      guards(w);
      // a plan wall runs floor to ceiling, so it has no top face, except in the core shaft (no ground ceiling over it)
      if (core && rhit(w, core.rect)) aab(W, w, FY, CY, WALL_DEFAULT, PY);
    }
    if (i % 25 === 24) yield;
  }
  if (!dry) {
    const faces = P.wallFaces || [];
    for (let i = 0; i < faces.length; i++) {
      pface(faces[i], 0, faces[i].len, 0, FY, CY, WALL_DEFAULT);
      if (i % 60 === 59) yield;
    }
  }
  if (CY - FY > 2.25)
    for (let i = 0; i < doorRects.length; i++) {
      const d = doorRects[i];
      colRect(d, FY + 2.1, CY, NN);
      if (!dry) {
        // lintel: the long faces painted like the walls, the soffit in the frame colour, ends hidden by the jambs
        const ax = d[2] - d[0] >= d[3] - d[1];
        for (const s of sides4(d))
          if ((s.n[0] === 0) === ax) pface(s, 0, s.len, 0, FY + 2.1, CY, WALL_DEFAULT);
        aab(W, d, FY + 2.1, CY, FRAME, NY);
      }
      if (i % 40 === 39) yield;
    }
  yield;

  // ------------------------------------------------------------------ door sets: frames, open leaves (colliders), plaques
  const doorSets = P.dress?.doors || [];
  for (let i = 0; i < doorSets.length; i++) {
    const d = doorSets[i];
    for (const lf of d.leaves) colRect(lf.r, FY + 0.01, FY + 2.08, NN);
    if (!dry) drawDoor(FU, d, FY, CY);
    if (i % 12 === 11) yield;
  }
  yield;

  // ------------------------------------------------------------------ rooms: floor finish, troffers, pools, furniture
  let pools = 0,
    troffers = 0;
  const chairs = [];
  for (const rm of rooms) {
    if (!dry) {
      const fl = rm.floor || { m: 'vct', col: FLOOR.shell },
        FB1 = FB[fl.m] || FL;
      // planks run along the room's long side; strip runs (prep flats) are drawn as one quad each
      const swap = fl.m === 'wood' && rm.big[3] - rm.big[1] > rm.big[2] - rm.big[0],
        fs = FSCALE[fl.m] || 1,
        flat = rm.flat || { quads: [], rest: rm.rects };
      for (const r of flat.rest) quadUp(FB1, r, FY + 0.004, fl.col, fs, 1, swap);
      for (const c of flat.quads)
        qn(
          FB1,
          ...c.map((p) => [p[0], FY + 0.004, p[1]]),
          [0, 1, 0],
          fl.col,
          c.map((p) => (swap ? [p[1] * fs, p[0] * fs] : [p[0] * fs, p[1] * fs])),
        );
      const b = rm.big,
        w = b[2] - b[0],
        d = b[3] - b[1];
      if (!NOTROFFER.has(rm.t) && w > 1.6 && d > 1.6 && troffers < 400) {
        const nx = Math.max(1, Math.round(w / 2.4)),
          nz = Math.max(1, Math.round(d / 2.4)),
          along = w >= d;
        for (let i = 0; i < nx; i++)
          for (let j = 0; j < nz; j++) {
            const cx = b[0] + ((i + 0.5) * w) / nx,
              cz = b[1] + ((j + 0.5) * d) / nz,
              hx = along ? 0.6 : 0.3,
              hz = along ? 0.3 : 0.6;
            quadUp(LI, [cx - hx, cz - hz, cx + hx, cz + hz], CY - 0.012, undefined, 1, -1);
            troffers++;
          }
      }
      // a chancel: four downlights over its platform and a pool of light on it (no troffer grid in a sanctuary); where a
      // hall's open roof runs on over it (prep underHall) a pendant drum on a rod to the timber ceiling instead
      const dais = rm.t === 'chancel' && rm.furn?.find((p) => p.y0 === 0 && p.y1 === 0.18);
      if (dais) {
        const q = dais.b,
          cx = (q[0] + q[2]) / 2,
          cz = (q[1] + q[3]) / 2,
          hx = (q[2] - q[0]) / 4,
          hz = (q[3] - q[1]) / 4,
          H = rm.underHall?.hall;
        for (const [x0, z0] of [
          [cx - hx, cz - hz],
          [cx + hx, cz - hz],
          [cx - hx, cz + hz],
          [cx + hx, cz + hz],
        ]) {
          // under the open roof or within 0.3 m of it (then moved 0.3 m in, clear of the band over the apse arch)
          const hr = H?.rects.find(
            (r) =>
              r[2] - r[0] > 0.8 &&
              r[3] - r[1] > 0.8 &&
              x0 > r[0] - 0.3 &&
              x0 < r[2] + 0.3 &&
              z0 > r[1] - 0.3 &&
              z0 < r[3] + 0.3,
          );
          if (hr) {
            const x = Math.max(hr[0] + 0.3, Math.min(hr[2] - 0.3, x0)),
              z = Math.max(hr[1] + 0.3, Math.min(hr[3] - 0.3, z0)),
              v = H.ax === 0 ? x : z,
              top = H.HY + H.rise * Math.max(0, 1 - Math.abs(v - H.vr) / H.half);
            aab(
              LI,
              [x - 0.2, z - 0.2, x + 0.2, z + 0.2],
              FY + 4.2,
              FY + 4.65,
              undefined,
              ALL & ~PY,
            );
            aab(
              FU,
              [x - 0.015, z - 0.015, x + 0.015, z + 0.015],
              FY + 4.65,
              top,
              RAIL,
              PX | NX | PZ | NZ,
            );
          } else
            quadUp(LI, [x0 - 0.15, z0 - 0.15, x0 + 0.15, z0 + 0.15], CY - 0.012, undefined, 1, -1);
        }
        K.lightPool(cx, cz, Math.min(3, Math.max(hx, hz) * 1.6), {
          y: FY + 0.192,
          intensity: 0.22,
          seg: 12,
          color: 0xffe2bc,
        });
      }
      if (LIT.has(rm.t) && pools < 40) {
        const long = Math.max(w, d),
          n = Math.min(6, Math.max(1, Math.round(long / 4)));
        for (let i = 0; i < n; i++) {
          const f = (i + 0.5) / n,
            x = w >= d ? b[0] + w * f : (b[0] + b[2]) / 2,
            z = w >= d ? (b[1] + b[3]) / 2 : b[1] + d * f;
          K.lightPool(x, z, Math.min(2.2, Math.max(1.2, Math.min(w, d) * 0.7)), {
            y: FY + 0.012,
            intensity: 0.18,
            seg: 8,
            color: 0xffe2bc,
          });
          pools++;
        }
      }
    }
    for (const p of rm.furn) {
      if (p.c) colRect(p.b, FY + p.y0, FY + p.y1, NN);
      if (!dry) drawPiece(FU, p, FY, chairs);
    }
    yield;
  }
  // the two real lights (descriptors; lights.js pools the real ones)
  for (const [x, z] of lights)
    K.light(x, CY - 0.3, z, { intensity: 9, distance: 14, color: 0xffe6c4 });

  // ------------------------------------------------------------------ stair core
  if (core) yield* coreStairs();

  // ------------------------------------------------------------------ eager-only data: upper storeys, camera boxes, nav
  if (dry) {
    const BY = K.baseY;
    // over a hall the storey above starts at its ceiling (the highest point of it over each piece), not at CY
    const holes = halls.flatMap((rm) =>
      rm.hall.rects
        .filter((r) => Math.min(r[2] - r[0], r[3] - r[1]) >= 0.5)
        .map((r) => {
          const { HY, ax, vr, half, rise } = rm.hall,
            v = Math.max(r[ax], Math.min(r[ax + 2], vr));
          return { r, y: HY + rise * Math.max(0, 1 - Math.abs(v - vr) / half) };
        }),
    );
    const solid = (r, y0, top) => {
      if (r[2] - r[0] < 0.005 || r[3] - r[1] < 0.005 || !(top > y0 + 0.05)) return;
      K.solids.push({
        poly: rpoly(r).map(([x, z]) => K.toW(x, z)),
        baseY: BY + y0,
        topY: BY + top,
        surface: 'concrete',
        noNav: true,
        proxyFrom: BY,
      });
    };
    for (const [x0, z0, x1, z1, top] of P.L.upper) {
      if (!(top > CY + 0.05)) continue;
      const r = [x0, z0, x1, z1],
        hit = holes.filter((h) => rhit(r, h.r));
      if (!hit.length) {
        solid(r, CY, top);
        continue;
      }
      for (const q of rsubAll(
        [r],
        hit.map((h) => h.r),
        0.005,
      ))
        solid(q, CY, top);
      for (const h of hit) {
        const q = [
          Math.max(r[0], h.r[0]),
          Math.max(r[1], h.r[1]),
          Math.min(r[2], h.r[2]),
          Math.min(r[3], h.r[3]),
        ];
        if ((q[2] - q[0]) * (q[3] - q[1]) >= 0.5) solid(q, h.y, top);
      }
    }
    if (core) {
      const ctop = Math.max(
        TOPC + 0.3,
        ...P.L.mass
          .filter(
            (m) =>
              m[0] < core.rect[2] &&
              m[2] > core.rect[0] &&
              m[1] < core.rect[3] &&
              m[3] > core.rect[1],
          )
          .map((m) => m[4]),
      );
      if (ctop > TOPC + 0.01)
        K.solids.push({
          poly: rpoly(core.rect).map(([x, z]) => K.toW(x, z)),
          baseY: BY + TOPC,
          topY: BY + ctop,
          surface: 'concrete',
          noNav: true,
          proxyFrom: BY,
        });
      K.interior(
        { x0: core.rect[0], z0: core.rect[1], x1: core.rect[2], z1: core.rect[3] },
        FY,
        TOPC,
      );
    }
    for (const m of P.L.mass) K.interior({ x0: m[0], z0: m[1], x1: m[2], z1: m[3] }, FY - 0.2, CY);
    for (const rm of halls)
      for (const f of rm.hall.boxes)
        K.interior({ x0: f[0], z0: f[1], x1: f[2], z1: f[3] }, CY, rm.hall.HY + rm.hall.rise);
    for (const d of exits) {
      const s = d.s,
        c = (d.u0 + d.u1) / 2,
        a = K.toW(...P.P(s, c, -1.5)),
        b = K.toW(...P.P(s, c, d.reach + 1));
      K.navOpen.push([a[0], a[1], b[0], b[1], d.u1 - d.u0 + 0.4]);
    }
    for (const r of doorRects) K.navDisc((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 1.0);
  } else {
    // merge the buffers into meshes a frame each (the build's tail, K.finish, then only collects them): one big merge in
    // finish() was the longest frame of a large building's build
    for (const B of [W, FL, FW, FC, CE, FU, LI, GL]) {
      if (!B.p.length || B.mesh.merged) continue;
      const m = B.mesh();
      B.mesh = Object.assign(() => m, { merged: true });
      yield;
    }
    // every chair of the building: one instanced draw (tablet-arm desks: one more)
    for (const cm of chairMeshes(M.furn || FU.mat, chairs)) K.group.add(cm);
  }

  /** closed leaf in a frame, r: the 5 cm deep door zone on the core wall (inside the core), at landing height y */
  function landingDoor(r, y) {
    const thin = r[2] - r[0] < r[3] - r[1] ? 0 : 1, // 0: the door zone is thin in x
      g = (a0, a1, b0, b1) => (thin === 0 ? [b0, a0, b1, a1] : [a0, b0, a1, b1]),
      A = thin === 0 ? [r[1], r[3]] : [r[0], r[2]],
      T = thin === 0 ? [r[0], r[2]] : [r[1], r[3]];
    // the frame fills the zone's depth; the leaf stands 1 cm proud of it on both faces (its back is in the wall)
    aab(FU, g(A[0] - 0.06, A[1] + 0.06, T[0], T[1]), y, y + 2.16, FRAME, ALL & ~NY);
    aab(
      FU,
      g(A[0] + 0.01, A[1] - 0.01, T[0] - 0.01, T[1] + 0.01),
      y + 0.01,
      y + 2.1,
      OAKLEAF,
      ALL & ~NY & ~PY,
    );
  }

  // ------------------------------------------------------------------ switchback stairs in the core
  function* coreStairs() {
    const { tLen, W: CW, Ln, lw, flights, floors, toXZ, sides, nearExt } = core;
    const R = (t0, t1, w0, w1) => {
      const a = toXZ(t0, w0),
        b = toXZ(t1, w1);
      return [
        Math.min(a[0], b[0]),
        Math.min(a[1], b[1]),
        Math.max(a[0], b[0]),
        Math.max(a[1], b[1]),
      ];
    };
    const laneA = [0, Math.min(lw, CW / 2 - 0.05)],
      laneB = [Math.max(CW - lw, CW / 2 + 0.05), CW];
    const step = (r, top, k, solid) => {
      // tread: k = 0 solid from the floor, else a 0.35 m slab
      const y0 = solid ? FY : top - 0.35;
      colRect(r, y0, top, k === 0 ? NOP : NN);
      if (!dry) rbox(FL, r, y0, top, FLOOR.stair);
    };
    let tMax = Ln;
    for (const f of flights) {
      const yk = f.y,
        tf = Ln + f.nA * f.tr;
      tMax = Math.max(tMax, tf);
      for (let i = 0; i < f.nA; i++)
        step(
          R(Ln + i * f.tr, Ln + (i + 1) * f.tr, laneA[0], laneA[1]),
          yk + (i + 1) * f.h,
          f.k,
          f.k === 0,
        );
      step(R(tf, tLen, 0, CW), yk + f.nA * f.h, f.k, f.k === 0); // far landing
      for (let j = 0; j < f.nB; j++)
        step(
          R(tf - (j + 1) * f.tr, tf - j * f.tr, laneB[0], laneB[1]),
          yk + (f.nA + j + 1) * f.h,
          f.k,
          f.k === 0,
        );
      // the next floor's near landing (+ lane B up to the last tread)
      const yn = floors[f.k + 1].y,
        ext = Ln + (f.nA - f.nB) * f.tr;
      const land = [R(0, Ln, 0, CW), ...(ext > Ln + 0.01 ? [R(Ln, ext, laneB[0], laneB[1])] : [])];
      for (const r of land) {
        colRect(r, yn - 0.25, yn, NN);
        if (!dry) rbox(FL, r, yn - 0.25, yn, FLOOR.stair);
      }
      if (!dry) {
        const c = toXZ(Ln / 2, CW / 2);
        quadUp(LI, [c[0] - 0.3, c[1] - 0.3, c[0] + 0.3, c[1] + 0.3], yn - 0.26, undefined, 1, -1);
        K.lightPool(c[0], c[1], 1.3, { y: yn + 0.012, intensity: 0.16, seg: 8, color: 0xffe2bc });
        // a closed door set on a core wall at the landing (the floor beyond is not fitted out)
        const side = sides.find((sd) => !sd.ext);
        if (side && Ln >= 1.3) {
          const w0 = side.w === 0 ? 0 : CW,
            n = side.w === 0 ? 1 : -1;
          landingDoor(R(Ln / 2 - 0.5, Ln / 2 + 0.5, w0, w0 + n * 0.05), yn);
        } else if (!nearExt) landingDoor(R(0, 0.05, CW / 2 - 0.5, CW / 2 + 0.5), yn);
      }
      yield;
    }
    // spine between the lanes over the flights
    const sp = laneB[0] - laneA[1] >= 0.1 ? [laneA[1], laneB[0]] : [CW / 2 - 0.05, CW / 2 + 0.05];
    const spine = R(Ln, tMax, sp[0], sp[1]);
    colRect(spine, FY, TOPC, NOP);
    if (!dry) wallBox(spine, FY, TOPC, CORE);
    // rail across lane A at the top landing (the well drops to the flight below)
    const yt = floors[floors.length - 1].y,
      rail = R(Ln - 0.05, Ln, laneA[0], laneA[1]);
    colRect(rail, yt, yt + 1.1, NN);
    if (!dry) rbox(FU, rail, yt, yt + 1.0, RAIL);
    // core walls above the ground ceiling (render only: the upper storeys' solids bound the shaft) + top light
    if (!dry) {
      const r = core.rect,
        e = [
          [r[0], r[1], r[2], r[1], [0, 0, 1]],
          [r[2], r[1], r[2], r[3], [-1, 0, 0]],
          [r[2], r[3], r[0], r[3], [0, 0, -1]],
          [r[0], r[3], r[0], r[1], [1, 0, 0]],
        ];
      for (const [x0, z0, x1, z1, n] of e)
        qn(W, [x0, CY, z0], [x1, CY, z1], [x1, TOPC, z1], [x0, TOPC, z0], n, CORE);
      quadUp(CE, r, TOPC, undefined, 1 / 1.2, -1);
      const c = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
      quadUp(LI, [c[0] - 0.6, c[1] - 0.3, c[0] + 0.6, c[1] + 0.3], TOPC - 0.01, undefined, 1, -1);
    }
  }
}
