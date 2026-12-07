// Room-kit prep: everything the interior plan needs, derived once (deterministically) from the layout JSON plus what the
// facade module recorded while drawing (ground-floor glass, entrance doors, recesses). Pure data, local metres; runs at
// module build time, so keep it cheap (a few ms for a large building).
import { backedBy, dressDoors, dressRooms, rectIndex, trimDress } from './dress.js';
import { furnish } from './furniture.js';
import {
  clipConvex,
  clipRing,
  hash,
  maxRectUnion,
  rarea,
  rgrow,
  rhit,
  rinside,
  rmerge,
  rng,
  rsubAll,
  segOutside,
  stripQuads,
  unionEdges,
} from './geom.js';

/** room types that open up past the ground ceiling into the roof (a church nave): see the hall block in prep() */
export const HALL = new Set(['worship']);
/** rooms a hall's roof carries on over where they adjoin it (a chancel), as far as the roof stands high enough */
export const HALL_ANNEX = new Set(['chancel']);
/** a hall's ceiling springs from at most this far over its floor (and 2 m under the roof) */
export const HALL_H = 8.5;

/** whole-interior triangle target for the dress trim (V-INT allows 30k; the rest is margin) */
export const DRESS_CAP = 28500;

/** the shell, paint, troffers and core: about SHELL_BASE + 17 a wall rect drawn as a box + 4 a face of the outline
 * (measured over the committed layouts) + the room floors and ceiling exactly (`flat`, prep's count); door sets and
 * furniture get what is left under DRESS_CAP */
export const SHELL_BASE = 1500;
export const shellTris = (boxes, faces, flat = 0) => SHELL_BASE + 17 * boxes + 4 * faces + flat;

/**
 * Room floor finishes and the ground ceiling as plan.js draws them: raster strip runs merged into quads (stripQuads),
 * the ceiling = the plan mass clipped to the shell rings, the core shaft and the halls (rm.hall.rects) left open.
 * Sets rm.flat on each room; returns { ceil: rings, tris } (tris includes each hall's bands, roof, beams, pendants).
 */
export function flats(L, rooms, core) {
  let tris = 0;
  const hole = [];
  for (const rm of rooms) {
    rm.flat = stripQuads(rm.rects);
    tris += 2 * (rm.flat.quads.length + rm.flat.rest.length);
    if (rm.hall) {
      hole.push(...rm.hall.rects);
      tris += 8 * rm.hall.rects.length + 8 * rm.hall.edges.length + 400 + 64 * rm.hall.wins.length;
    }
  }
  const all = L.mass.map((m) => m.slice(0, 4)),
    mass = hole.length ? rsubAll(all, hole, 0.005) : all,
    shaft = core ? core.rect : null,
    cut = shaft ? mass.filter((r) => rhit(r, shaft)) : [],
    M = stripQuads(mass.filter((r) => !cut.includes(r))),
    rects = [...M.rest, ...(shaft ? rsubAll(cut, [shaft]) : [])];
  const ceil = [];
  for (const ring of L.shell) {
    for (const r of rects) {
      const c = clipRing(ring, r);
      if (c.length >= 3) ceil.push(c);
    }
    for (const q of M.quads) {
      const c = clipConvex(ring, q);
      if (c.length >= 3) ceil.push(c);
    }
  }
  for (const c of ceil) tris += c.length - 2;
  return { ceil, tris };
}

/**
 * How the plan walls are drawn. Layouts with ground.outline (the extractor's simplified wall/space boundary, wall on
 * the left of travel) draw those polylines as single faces - a 45-degree wall is one face, not a staircase of raster
 * boxes. Walls prep cut (entrance passages, recesses, the core) keep their boxes, which carry the new end faces, and
 * the outline is clipped clear of them (and of the cuts: passages, recesses, the shaft and its dropped walls).
 * Colliders always come from the rects.
 * @returns {{ boxWalls: number[][], wallFaces: { a: number[], u: number[], n: number[], len: number }[] }}
 */
export function wallDraw(L, walls, cuts) {
  const ol = L.ground.outline;
  if (!ol) return { boxWalls: walls, wallFaces: [] };
  const boxWalls = walls.filter((w) => cuts.some((c) => rhit(rgrow(c, 0.05), w)));
  const clip = [...cuts, ...boxWalls].map((r) => rgrow(r, 0.03));
  const wallFaces = [];
  for (const line of ol)
    for (let k = 0; k + 1 < line.length; k++) {
      const a = line[k],
        b = line[k + 1],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        len = Math.hypot(dx, dz);
      if (len < 0.02) continue;
      const u = [dx / len, dz / len],
        n = [u[1], -u[0]]; // the wall is on the left: the face looks right, into the room
      const bb = [
        Math.min(a[0], b[0]) - 1e-6,
        Math.min(a[1], b[1]) - 1e-6,
        Math.max(a[0], b[0]) + 1e-6,
        Math.max(a[1], b[1]) + 1e-6,
      ];
      const near = clip.filter((r) => rhit(r, bb));
      // the clip rects are grown 3 cm (to catch faces lying on a box's side); clipped ends give the 3 cm back, so a face
      // meets the box's end exactly instead of leaving a slit
      const g = 0.03 / len;
      for (let [t0, t1] of segOutside(a, b, near)) {
        if (t0 > 0) t0 = Math.max(0, t0 - g);
        if (t1 < 1) t1 = Math.min(1, t1 + g);
        if ((t1 - t0) * len >= 0.02)
          wallFaces.push({ a: [a[0] + dx * t0, a[1] + dz * t0], u, n, len: (t1 - t0) * len });
      }
    }
  return { boxWalls, wallFaces };
}

const D_MIN = 0.35,
  D_MAX = 0.6;

/** layout frame: world <-> local (three.js Ry convention, as interior-kit toW) */
export function frameOf(L) {
  const [ox, oz] = L.frame.origin,
    yaw = L.frame.yaw,
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  return {
    toW: (x, z) => [ox + x * c + z * s, oz - x * s + z * c],
    toL: (X, Z) => {
      const dX = X - ox,
        dZ = Z - oz;
      return [dX * c - dZ * s, dX * s + dZ * c];
    },
  };
}

const lineX = (p, u, q, w) => {
  // intersection param t on p + t u with q + s w (null if near parallel)
  const d = u[0] * w[1] - u[1] * w[0];
  if (Math.abs(d) < Math.sin((20 * Math.PI) / 180)) return null;
  return ((q[0] - p[0]) * w[1] - (q[1] - p[1]) * w[0]) / d;
};

/**
 * @param L   layout JSON
 * @param rec { wins: [{ q: [[x,y,z] x4] }], doors: [{ a:[x,z], b:[x,z], y0, y1, o }], recesses: [{ a, b, depth, y1 }] }
 *            in WORLD x/z (the facade's coordinates), y above the module base
 */
export function prep(L, rec) {
  const F = frameOf(L),
    F0 = L.floors[0],
    FY = F0.y,
    CY = FY + F0.ceil;
  const last = L.floors[L.floors.length - 1],
    TOPC = last.y + last.ceil;
  const R = rng(hash(L.id));

  // ---------------------------------------------------------------- skin segments (inside on the left: n = (-uz, ux))
  const segs = L.skin.map(([x0, z0, x1, z1, top], i) => {
    const len = Math.hypot(x1 - x0, z1 - z0),
      u = [(x1 - x0) / len, (z1 - z0) / len];
    return {
      i,
      a: [x0, z0],
      b: [x1, z1],
      len,
      u,
      n: [-u[1], u[0]],
      top,
      wins: [],
      doors: [],
      rec: [],
      glass: [],
    };
  });
  const project = (p) => {
    // local [x,z] -> best { s, t, o }
    let best = null;
    for (const s of segs) {
      const dx = p[0] - s.a[0],
        dz = p[1] - s.a[1],
        t = dx * s.u[0] + dz * s.u[1],
        o = dx * s.n[0] + dz * s.n[1];
      if (t < -0.4 || t > s.len + 0.4 || o < -0.8 || o > 2.5) continue;
      if (!best || Math.abs(o) < Math.abs(best.o)) best = { s, t, o };
    }
    return best;
  };
  // ground-floor glass (veiled facade panes): openings per segment, clusters of overlapping panes
  for (const g of rec.wins) {
    const q = g.q.map((p) => {
      const l = F.toL(p[0], p[2]);
      return [l[0], p[1], l[1]];
    });
    const cx = (q[0][0] + q[2][0]) / 2,
      cz = (q[0][2] + q[2][2]) / 2,
      hit = project([cx, cz]);
    if (!hit) continue;
    const s = hit.s,
      ts = q.map((p) => (p[0] - s.a[0]) * s.u[0] + (p[2] - s.a[1]) * s.u[1]),
      ys = q.map((p) => p[1]);
    s.glass.push(q);
    s.wins.push({
      u0: Math.min(...ts),
      u1: Math.max(...ts),
      y0: Math.min(...ys),
      y1: Math.max(...ys),
      o: hit.o,
    });
  }
  for (const s of segs) {
    s.wins.sort((p, q) => p.u0 - q.u0);
    const m = [];
    for (const w of s.wins) {
      const c = m[m.length - 1];
      if (c && w.u0 <= c.u1 + 0.14 && w.y0 <= c.y1 + 0.3 && w.y1 >= c.y0 - 0.3) {
        c.u1 = Math.max(c.u1, w.u1);
        c.y0 = Math.min(c.y0, w.y0);
        c.y1 = Math.max(c.y1, w.y1);
        c.o = Math.max(c.o, w.o);
      } else m.push({ ...w });
    }
    s.wins = m
      .map((w) => ({
        ...w,
        u0: w.u0 - 0.01,
        u1: w.u1 + 0.01,
        y0: Math.max(FY, w.y0 - 0.01),
        y1: Math.min(CY - 0.05, w.y1 + 0.01),
      }))
      .filter((w) => w.y1 - w.y0 > 0.2);
  }
  // recesses (porticos): the skin over s0..s1 moves `depth` inward
  for (const r of rec.recesses || []) {
    const a = F.toL(r.a[0], r.a[1]),
      b = F.toL(r.b[0], r.b[1]),
      hit = project([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    if (!hit) continue;
    const s = hit.s,
      t = (p) => (p[0] - s.a[0]) * s.u[0] + (p[1] - s.a[1]) * s.u[1];
    s.rec.push({ u0: Math.min(t(a), t(b)), u1: Math.max(t(a), t(b)), depth: r.depth });
  }
  // entrance doors (facade doors that open): u range, sill / head, depth of the door plane
  const exits = [];
  for (const d of rec.doors) {
    const a = F.toL(d.a[0], d.a[1]),
      b = F.toL(d.b[0], d.b[1]),
      hit = project([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    if (!hit) continue;
    const s = hit.s,
      t = (p) => (p[0] - s.a[0]) * s.u[0] + (p[1] - s.a[1]) * s.u[1];
    const door = {
      s,
      u0: Math.min(t(a), t(b)),
      u1: Math.max(t(a), t(b)),
      y0: d.y0,
      y1: d.y1,
      o: d.o || 0,
      ...(d.g != null ? { g: d.g } : {}),
      ...(d.cut != null ? { cut: d.cut } : {}),
      ...(d.stoop != null ? { stoop: d.stoop } : {}),
      ...(d.approach ? { approach: d.approach } : {}),
    };
    s.doors.push(door);
    exits.push(door);
  }
  // pieces: [u0, u1, off] (off = outer line inward offset; recesses split the segment) and the inner depth
  for (const s of segs) {
    const cuts = [...s.rec].sort((p, q) => p.u0 - q.u0),
      pcs = [];
    let u = 0;
    for (const r of cuts) {
      if (r.u0 > u + 0.05) pcs.push({ u0: u, u1: r.u0, off: 0 });
      pcs.push({ u0: Math.max(u, r.u0), u1: r.u1, off: r.depth, rec: r });
      u = r.u1;
    }
    if (s.len > u + 0.05) pcs.push({ u0: u, u1: s.len, off: 0 });
    const dmax = Math.max(0, ...s.wins.map((w) => w.o));
    s.din = Math.min(D_MAX, Math.max(D_MIN, dmax + 0.15));
    for (const p of pcs) p.din = s.din;
    s.pcs = pcs;
  }
  // inner-face corners: trim / extend each segment's inner line to its neighbours' (ends within 0.5 m)
  const inner = (s, din) => [s.a[0] + s.n[0] * din, s.a[1] + s.n[1] * din];
  for (const s of segs) {
    s.e0 = 0;
    s.e1 = s.len;
    for (const t of segs) {
      if (t === s) continue;
      if (Math.hypot(t.a[0] - s.b[0], t.a[1] - s.b[1]) < 0.5) {
        const k = lineX(inner(s, s.din), s.u, inner(t, t.din), t.u);
        if (k != null && Math.abs(k - s.len) < 1.5) s.e1 = k;
      }
      if (Math.hypot(t.b[0] - s.a[0], t.b[1] - s.a[1]) < 0.5) {
        const k = lineX(inner(s, s.din), s.u, inner(t, t.din), t.u);
        if (k != null && Math.abs(k) < 1.5) s.e0 = k;
      }
    }
  }

  // ---------------------------------------------------------------- stair core
  const core = L.core ? coreOf(L, segs, exits) : null;

  // ---------------------------------------------------------------- walls, passages, outside regions
  const P = (s, t, o) => [s.a[0] + s.u[0] * t + s.n[0] * o, s.a[1] + s.u[1] * t + s.n[1] * o];
  const aabb = (pts) => [
    Math.min(...pts.map((p) => p[0])),
    Math.min(...pts.map((p) => p[1])),
    Math.max(...pts.map((p) => p[0])),
    Math.max(...pts.map((p) => p[1])),
  ];
  const outside = []; // recess space + skin bands: no plan walls or floors there
  for (const s of segs)
    for (const p of s.pcs)
      if (p.off > 0)
        outside.push(
          aabb([
            P(s, p.u0, 0),
            P(s, p.u1, 0),
            P(s, p.u0, p.off + p.din),
            P(s, p.u1, p.off + p.din),
          ]),
        );
  // entrance passages: from the door's inner face inward until 1.5 m past the last plan wall (max 10 m), door width + 0.4
  const walls0 = L.ground.walls.map((w) => w.slice());
  const passages = [];
  for (const d of exits) {
    const off =
      d.s.pcs.find((p) => (d.u0 + d.u1) / 2 >= p.u0 && (d.u0 + d.u1) / 2 <= p.u1)?.off || 0;
    const o0 = off + d.s.din,
      u0 = d.u0 - 0.2,
      u1 = d.u1 + 0.2;
    let o = o0,
      clear = 0;
    // an entrance into the stair core: the passage ends on its ground landing
    if (core?.entries.includes(d)) clear = 1.5;
    while (o < o0 + 10 && clear < 1.5) {
      const box = aabb([P(d.s, u0, o), P(d.s, u1, o), P(d.s, u0, o + 0.2), P(d.s, u1, o + 0.2)]);
      if (walls0.some((w) => rhit(w, box))) clear = 0;
      else clear += 0.2;
      o += 0.2;
    }
    if (core?.entries.includes(d)) o = o0 + Math.max(0.6, core.Ln - 0.1);
    passages.push(aabb([P(d.s, u0, off), P(d.s, u1, off), P(d.s, u0, o), P(d.s, u1, o)]));
    d.reach = o;
  }
  const coreIn = core
    ? [core.rect[0] + 0.15, core.rect[1] + 0.15, core.rect[2] - 0.15, core.rect[3] - 0.15]
    : null;
  const inShaft = (w) =>
    !!coreIn &&
    w[0] >= coreIn[0] - 0.2 &&
    w[2] <= coreIn[2] + 0.2 &&
    w[1] >= coreIn[1] - 0.2 &&
    w[3] <= coreIn[3] + 0.2;
  const cuts = [...passages, ...outside, ...(coreIn ? [coreIn] : [])];
  let walls = rsubAll(
    walls0.filter((w) => !inShaft(w)),
    cuts,
  );
  walls = rmerge(walls).filter((w) => w[2] - w[0] > 0.05 && w[3] - w[1] > 0.05);
  const { boxWalls, wallFaces } = wallDraw(L, walls, [...cuts, ...walls0.filter(inShaft)]);
  const doorRects = L.ground.doors.filter((r) => !outside.some((o) => rhit(r, o)));

  // ---------------------------------------------------------------- rooms: floors, lights, furniture
  const keep = [
    ...doorRects.map((r) => rgrow(r, 0.9)),
    ...passages.map((r) => rgrow(r, 0.3)),
    ...(core ? [rgrow(core.rect, 0.3)] : []),
  ];
  const rooms = [];
  for (const rm of L.ground.rooms) {
    const rects = rsubAll(rm.rects, outside).filter((r) => rarea(r) > 0.02);
    if (!rects.length) continue;
    const big = rects.reduce((p, q) => (rarea(q) > rarea(p) ? q : p));
    const inCore = core && rinside((big[0] + big[2]) / 2, (big[1] + big[3]) / 2, core.rect);
    const t = inCore ? 'stair' : rm.t;
    rooms.push({ t, rects, big, furn: [] });
  }
  // dress: a room locator (point -> room), paint / accent / floor finish per room, furniture (wall pieces only where a
  // wall backs them), door sets (leaves swing into enclosed rooms only: never into a passage, corridor or the core)
  const at = rectIndex(rooms, (rm) => rm.rects).find;
  dressRooms(rooms, L.id);
  const backed = backedBy(walls);
  const doors = dressDoors({
    doorRects,
    walls,
    at,
    avoid: [...passages, ...(core ? [rgrow(core.rect, 0.3)] : [])],
    id: L.id,
  });
  // furniture keeps a capsule's width (0.7 m) clear around every open leaf, so a leaf never pinches a way through, and
  // a straight lane in through the opening as deep as the leaf plus a body width
  for (const d of doors)
    for (const lf of d.leaves) {
      keep.push(rgrow(lf.r, 0.7));
      const t0 = Math.min(lf.free, lf.free + lf.sgn * 0.9, d.t0, d.t1),
        t1 = Math.max(lf.free, lf.free + lf.sgn * 0.9, d.t0, d.t1);
      keep.push(d.ax === 0 ? [d.u0, t0, d.u1, t1] : [t0, d.u0, t1, d.u1]);
    }
  // nor in the mouths where a room's own rects meet (a "storage" room drawn as a run of corridor, a lounge alcove):
  // a shelf there can cut a wing off with no doorway anywhere near it. A room other than a corridor is furnished in
  // the largest rect inside all of its rects (a diagonal wing rasterised into strips, a room split at a jog), so only
  // the mouths from that rect into the rest of the room matter; a corridor fits out each long rect, so all of its own.
  // A long mouth keeps a 1 m lane at its middle clear (the whole strip ran down the middle of the room and left it
  // bare: matthews' labs); a nook under 2.5 m2 cut off by a piece costs nothing.
  const thick = (r) => Math.min(r[2] - r[0], r[3] - r[1]) >= 0.8;
  const mouth = (a, b, out) => {
    const x0 = Math.max(a[0], b[0]),
      z0 = Math.max(a[1], b[1]),
      x1 = Math.min(a[2], b[2]),
      z1 = Math.min(a[3], b[3]);
    // both a way through (not a sliver), touching along an edge at least a capsule wide
    if (
      !thick(a) ||
      !thick(b) ||
      Math.min(rarea(a), rarea(b)) < 2.5 ||
      x1 - x0 <= -0.02 ||
      z1 - z0 <= -0.02 ||
      Math.max(x1 - x0, z1 - z0) < 0.6
    )
      return;
    const m = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
    const along = m[2] - m[0] >= m[3] - m[1] ? 0 : 1;
    if (m[along + 2] - m[along] > 1.6) {
      const c = (m[along] + m[along + 2]) / 2;
      m[along] = c - 0.5;
      m[along + 2] = c + 0.5;
      m[1 - along] -= 0.9;
      m[3 - along] += 0.9;
      out.push(m);
    } else out.push(rgrow(m, 0.9));
  };
  for (const rm of rooms) {
    rm.keep = [];
    if (rm.t === 'corridor') {
      for (let i = 0; i < rm.rects.length; i++)
        for (let j = i + 1; j < rm.rects.length; j++) mouth(rm.rects[i], rm.rects[j], rm.keep);
      continue;
    }
    const m = rm.rects.length > 1 ? maxRectUnion(rm.rects) : null;
    rm.fit = m && rarea(m) > rarea(rm.big) + 0.5 ? m : rm.big;
    for (const r of rsubAll(rm.rects, [rm.fit], 0.1)) mouth(rm.fit, r, rm.keep);
  }
  // halls (HALL types, a church nave): no ground ceiling over the room's rects that stand under a roof high enough;
  // plan.js runs the room's paint up from CY (bands on the union's edges: over an open arch they read as its wall) to a
  // pitched timber ceiling, HY at the sides rising `rise` to a ridge down the long middle of the fit rect (v = vr along
  // axis ax, half its width either side), with tie beams and pendants. rm.hall: { rects, edges, HY, ax, vr, half, rise }
  const topAt = (x, z) =>
    Math.max(
      0,
      ...L.mass.filter((m) => x >= m[0] && x <= m[2] && z >= m[1] && z <= m[3]).map((m) => m[4]),
    );
  const mid = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
  for (const rm of rooms) {
    if (!HALL.has(rm.t) || !rm.fit) continue;
    const f = rm.fit,
      T = topAt(...mid(f)),
      HY = Math.min(FY + HALL_H, T - 2);
    if (HY < CY + 1) continue;
    const rects = rm.rects.filter((r) => topAt(...mid(r)) >= HY + 1);
    if (!rects.length) continue;
    const ax = f[3] - f[1] >= f[2] - f[0] ? 0 : 1,
      half = (f[ax + 2] - f[ax]) / 2;
    // annex rooms touching the hall (a chancel): their parts under a roof at HY + 1 or higher join the hall's rects (the
    // timber ceiling runs on over them; the lower apse beyond keeps the ground ceiling behind a band over its arch)
    // (kept 0.5 m off the lower roofs' masses: the module's wall up from them stands on the tall mass's edge)
    const tall = L.mass.filter((m) => m[4] >= HY + 1).map((m) => m.slice(0, 4)),
      low = L.mass.filter((m) => m[4] < HY + 1).map((m) => rgrow(m.slice(0, 4), 0.5)),
      annex = [];
    for (const o of rooms) {
      if (!HALL_ANNEX.has(o.t) || !o.rects.some((r) => rects.some((q) => rhit(rgrow(r, 0.15), q))))
        continue;
      const own = rsubAll(
        o.rects.flatMap((r) => rsubAll([r], rsubAll([r], tall, 0.005), 0.005)),
        low,
        0.005,
      ).filter((r) => r[2] - r[0] > 0.3 && r[3] - r[1] > 0.3);
      if (!own.length) continue;
      annex.push(...own);
      o.underHall = rm;
    }
    const all = [...rects, ...annex];
    rm.hall = {
      rects: all,
      edges: unionEdges(all),
      HY,
      ax,
      vr: (f[ax] + f[ax + 2]) / 2,
      half,
      rise: Math.max(0, Math.min(0.5 * half, T - 0.8 - HY)),
      boxes: [f, ...(annex.length ? [maxRectUnion(annex)] : [])],
      wins: [],
    };
    // tall windows on the side walls (rec.hallWins: the facade's, world centres): each one a wall's whole width of the
    // hall covers, set just in front of the innermost of the wall's steps and the shell's inner face over its width (+-sg: the side along ax)
    const lo = 1 - ax;
    for (const hw of rec.hallWins || []) {
      const c = F.toL(hw.c[0], hw.c[1]),
        sg = Math.sign(c[ax] - rm.hall.vr) || 1,
        l = c[lo],
        h = hw.w / 2 + 0.15;
      let pv = sg > 0 ? Infinity : -Infinity;
      for (let t = l - h; t <= l + h + 1e-6; t += 0.05) {
        const on = all.filter((r) => r[lo] <= t && r[lo + 2] >= t);
        if (!on.length) {
          pv = null;
          break;
        }
        const b =
          sg > 0 ? Math.max(...on.map((r) => r[ax + 2])) : Math.min(...on.map((r) => r[ax]));
        pv = sg > 0 ? Math.min(pv, b) : Math.max(pv, b);
        // and the shell's inner face (below CY it stands proud of the band)
        for (const s of segs) {
          if (s.n[ax] * sg > -0.9) continue;
          const u = (t - s.a[lo]) / s.u[lo];
          if (!(u >= 0 && u <= s.len)) continue;
          const pc = s.pcs.find((q) => u >= q.u0 && u <= q.u1),
            iv = s.a[ax] + s.u[ax] * u + s.n[ax] * ((pc?.off || 0) + s.din);
          if (Math.abs(iv - c[ax]) < 1.5) pv = sg > 0 ? Math.min(pv, iv) : Math.max(pv, iv);
        }
      }
      if (pv == null || Math.abs(pv - c[ax]) > 1.5) continue;
      rm.hall.wins.push({
        v: pv,
        sg,
        l,
        w: hw.w,
        y0: hw.y0,
        y1: hw.y1,
        arch: !!hw.arch,
        cols: hw.cols || 1,
        rows: hw.rows || [],
      });
    }
  }
  // pews face away from the entrance (the nearest one: furniture's ctx.back)
  const backOf = (r) => {
    let best = null;
    for (const d of exits) {
      const p = P(d.s, (d.u0 + d.u1) / 2, 0),
        c = mid(r),
        dd = Math.hypot(p[0] - c[0], p[1] - c[1]);
      if (!best || dd < best[0]) best = [dd, p];
    }
    return best?.[1];
  };
  // each rect only tests the keep-outs that touch it
  const near = (r, own) => [...keep, ...own].filter((k) => rhit(k, rgrow(r, 0.2)));
  for (const rm of rooms)
    if (rm.t === 'corridor')
      // corridors come as many rects: fit out every long one (one drinking fountain a corridor, in the biggest)
      rm.furn = rm.rects
        .filter((r) => Math.max(r[2] - r[0], r[3] - r[1]) >= 3)
        .flatMap((r) =>
          furnish(r, 'corridor', R, near(r, rm.keep), {
            backed,
            fountain: r === rm.big,
            ch: F0.ceil,
          }),
        );
    else if (rm.t !== 'stair' && rm.t !== 'lift')
      rm.furn = furnish(rm.fit, rm.t, R, near(rm.fit, rm.keep), {
        backed,
        ch: F0.ceil,
        ...((rm.t === 'worship' || rm.t === 'chancel') && { back: backOf(rm.fit) }),
      });
  // triangle budget (V-INT 30k, the gate counting every chair instance): the shell, paint, floors, troffers and core
  // run about SHELL_BASE + 17 a wall rect + the floors and ceiling (counted); door sets and furniture get what is left
  // under DRESS_CAP, trimmed least-missed first
  const flat = flats(L, rooms, core);
  const trim = trimDress(
    rooms,
    doors,
    DRESS_CAP - shellTris(boxWalls.length, wallFaces.length, flat.tris),
  );
  // two real lights: the largest lobby / corridor rects (else the largest rooms)
  const lit = rooms
    .filter((r) => r.t === 'lobby' || r.t === 'corridor')
    .sort((p, q) => rarea(q.big) - rarea(p.big));
  const rest = rooms.filter((r) => !lit.includes(r)).sort((p, q) => rarea(q.big) - rarea(p.big));
  const lights = [...lit, ...rest]
    .slice(0, 2)
    .map((r) => [(r.big[0] + r.big[2]) / 2, (r.big[1] + r.big[3]) / 2]);

  return {
    L,
    F,
    FY,
    CY,
    TOPC,
    segs,
    exits,
    walls,
    boxWalls,
    wallFaces,
    doorRects,
    rooms,
    lights,
    core,
    passages,
    outside,
    P,
    roomAt: at,
    ceil: flat.ceil,
    flatTris: flat.tris,
    dress: { doors, tris: trim.tris, trimmed: trim.dropped },
  };
}

/** stair core switchback (see plan.js): lanes, landings, tread; null when it does not fit */
function coreOf(L, segs, exits = []) {
  const [x0, z0, x1, z1] = L.core.rect,
    ax = L.core.axis === 'x' ? 0 : 1;
  let near = L.core.near || -1;
  const tLen = ax ? z1 - z0 : x1 - x0,
    W = ax ? x1 - x0 : z1 - z0;
  if (W < 2.0 || tLen < 3.6) return null;
  // a facade entrance that opens into the core: the flights start at its end (the mid landing would block it), and a
  // door on a long side counts like a plan door below
  const extDoors = [],
    entries = [];
  for (const d of exits) {
    const s = d.s,
      q = (u, o) => [s.a[0] + s.u[0] * u + s.n[0] * o, s.a[1] + s.u[1] * u + s.n[1] * o],
      a = q(d.u0, 0.6),
      b = q(d.u1, 0.6),
      m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (m[0] < x0 - 0.8 || m[0] > x1 + 0.8 || m[1] < z0 - 0.8 || m[1] > z1 + 0.8) continue;
    const v = ax ? m[1] : m[0],
      lo = ax ? z0 : x0;
    if ((v - lo > tLen / 2 ? 1 : -1) !== near) near = -near;
    entries.push(d);
    extDoors.push([
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.max(a[0], b[0]),
      Math.max(a[1], b[1]),
    ]);
  }
  const T = (t) => (near < 0 ? (ax ? z0 : x0) + t : (ax ? z1 : x1) - t);
  const toXZ = (t, w) => (ax ? [x0 + w, T(t)] : [T(t), z0 + w]);
  // doors on the core's long sides: the near landing must reach past them
  const tOf = (v) => (near < 0 ? v - (ax ? z0 : x0) : (ax ? z1 : x1) - v);
  let Ln = 1.3;
  const r = L.core.rect;
  for (const d of [...L.ground.doors, ...extDoors]) {
    const onSide = ax
      ? (Math.abs(d[0] - r[0]) < 0.4 || Math.abs(d[2] - r[2]) < 0.4) && d[1] < r[3] && d[3] > r[1]
      : (Math.abs(d[1] - r[1]) < 0.4 || Math.abs(d[3] - r[3]) < 0.4) && d[0] < r[2] && d[2] > r[0];
    if (!onSide) continue;
    const ta = tOf(ax ? d[1] : d[0]),
      tb = tOf(ax ? d[3] : d[2]);
    Ln = Math.max(Ln, Math.max(ta, tb) + 0.15);
  }
  const floors = L.floors.slice(0, Math.max(1, L.core.floors || L.floors.length));
  if (floors.length < 2) return null;
  const tries = [
    [Ln, 1.2, 0.2],
    [Math.max(1.0, Math.min(Ln, 1.3)), 1.0, 0.2],
    [Math.max(1.0, Math.min(Ln, 1.3)), 1.0, 0.22],
  ];
  for (const [ln, lf, mh] of tries) {
    const flights = [];
    let ok = true;
    for (let k = 0; k + 1 < floors.length; k++) {
      const rise = floors[k + 1].y - floors[k].y,
        N = Math.ceil(rise / mh - 1e-9),
        h = rise / N,
        nA = Math.ceil(N / 2),
        nB = N - nA;
      const tr = Math.min(0.3, (tLen - ln - lf) / nA);
      if (tr < 0.24) {
        ok = false;
        break;
      }
      flights.push({ k, y: floors[k].y, rise, N, h, nA, nB, tr });
    }
    if (!ok) continue;
    const lw = Math.min(1.5, (W - 0.1) / 2),
      wm = W / 2;
    // the long sides (w = 0, w = W) and the near end: which ones are exterior (within 0.9 m of a skin segment)
    const ext = (pa, pb) =>
      segs.some((s) =>
        [pa, pb].every((p) => {
          const dx = p[0] - s.a[0],
            dz = p[1] - s.a[1],
            t = dx * s.u[0] + dz * s.u[1],
            o = dx * s.n[0] + dz * s.n[1];
          return t > -0.5 && t < s.len + 0.5 && Math.abs(o) < 0.9;
        }),
      );
    const sides = [
      { w: 0, ext: ext(toXZ(0, 0), toXZ(ln, 0)) },
      { w: W, ext: ext(toXZ(0, W), toXZ(ln, W)) },
    ];
    return {
      rect: L.core.rect,
      ax,
      near,
      tLen,
      W,
      Ln: ln,
      Lf: lf,
      lw,
      wm,
      flights,
      floors,
      toXZ,
      sides,
      nearExt: ext(toXZ(0, 0), toXZ(0, W)),
      entries,
    };
  }
  return null;
}
