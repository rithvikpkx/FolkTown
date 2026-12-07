// Plan -> room-kit layout extractor (see README.md). node tools/plans/extract.mjs [id ...] [--debug]
//
// Reads the internal FMS floor plans (reference/floorplans, never committed), registers the ground-floor plan to the
// building's world footprint (rotation / mirror / translation search, scale check), rasterises it at 0.1 m in the plan's
// own axis frame and writes packages/saltline/src/campus/roomkit/layouts/<id>.json: wall rectangles, doorways, coarse
// room types with their rectangles, stair rooms and plan exits, all in metres. No names, numbers, labels or areas leave
// this script. --debug writes a PNG per building to $FT_PLAN_DEBUG (default /tmp/ft-roomkit) for checking.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bbox,
  cellRect,
  centroid,
  components,
  coverRects,
  distanceTo,
  Grid,
  greedyRects,
  inPoly,
  maxRect,
  polyArea,
  r2,
  round,
  wallOutlines,
} from './lib/geom.mjs';
import { readPlan, roomType } from './lib/plan.mjs';
import { writePng } from './lib/png.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const OUT = path.join(ROOT, 'packages/saltline/src/campus/roomkit/layouts');
const DEBUG = process.env.FT_PLAN_DEBUG || '/tmp/ft-roomkit';
const RES = 0.1; // raster cell (m)
const SKIN = 0.3; // exterior wall band kept clear of interior walls (the runtime's inner skin sits here)
const MIN_DOOR = 0.9; // clear width doorways are widened to (the 0.6 m capsule needs slack; real doors are ~0.9 m)
const WALL = -1,
  OUT_ = -2,
  EXT = -3,
  DOOR = -4,
  VOID = -5;

const args = process.argv.slice(2),
  debug = args.includes('--debug'),
  only = args.filter((a) => !a.startsWith('--'));
// one file per building (tools/plans/buildings/<id>.json), so batches add buildings without touching each other
const BDIR = path.join(HERE, 'buildings');
const BUILDINGS = readdirSync(BDIR)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => JSON.parse(readFileSync(path.join(BDIR, f), 'utf8')));

// ------------------------------------------------------------------ registration
/** sample points (0.5 m lattice) inside the plan's room outlines, plan metres */
function samplePlan(plan, step) {
  const all = plan.rooms.flatMap((r) => r.poly),
    b = bbox(all),
    G = new Grid(b.x0 - 1, b.y0 - 1, b.x1 + 1, b.y1 + 1, step, Uint8Array);
  for (const r of plan.rooms) G.scan(r.poly, (i, j) => G.set(i, j, 1));
  const pts = [];
  for (let j = 0; j < G.ny; j++)
    for (let i = 0; i < G.nx; i++) if (G.get(i, j)) pts.push([G.cx(i), G.cy(j)]);
  return pts;
}

/** world footprint occupancy grid (include rings minus exclude rings) */
function footGrid(rings, excl, step) {
  const b = bbox(rings.flat()),
    G = new Grid(b.x0 - 6, b.y0 - 6, b.x1 + 6, b.y1 + 6, step, Uint8Array);
  for (const r of rings) G.scan(r, (i, j) => G.set(i, j, 1));
  for (const r of excl) G.scan(r, (i, j) => G.set(i, j, 0));
  let n = 0;
  for (const v of G.a) n += v;
  return { G, n };
}

/**
 * best similarity (rotation th, mirror mx, translation) taking plan points onto the footprint: world = Rot(th) * (M(p) - c) + t
 * with M(x, y) = (mx ? -x : x, y) and c the sample centroid. Maximises IoU of the sampled cells.
 */
function register(pts, rings, excl, mirrors) {
  const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
  const fc = centroid(rings.reduce((a, r) => (polyArea(r) > polyArea(a) ? r : a), rings[0]));
  const allC = (() => {
    let A = 0,
      x = 0,
      y = 0;
    for (const r of rings) {
      const a = polyArea(r),
        q = centroid(r);
      A += a;
      x += q[0] * a;
      y += q[1] * a;
    }
    return [x / A, y / A];
  })();
  const score = (F, P, th, mx, tx, ty) => {
    const cs = Math.cos(th),
      sn = Math.sin(th);
    let hit = 0;
    for (const [px, py] of P) {
      const x = mx ? -(px - c[0]) : px - c[0],
        y = py - c[1];
      if (F.G.at(cs * x - sn * y + tx, sn * x + cs * y + ty)) hit++;
    }
    return hit / (P.length + F.n - hit);
  };
  // coarse: 1 m samples, 2 deg, translation round the footprint centroid +-4 m
  const P1 = pts.filter((_, i) => i % 4 === 0),
    F1 = footGrid(rings, excl, 1.0);
  F1.n = Math.round(F1.n * (P1.length / pts.length) * 4); // same density as the samples (0.5 m lattice / 4)
  let best = { s: -1 };
  for (let d = 0; d < 360; d += 2)
    for (const mx of mirrors)
      for (let ox = -4; ox <= 4; ox += 1)
        for (let oy = -4; oy <= 4; oy += 1) {
          const th = (d * Math.PI) / 180,
            s = score(F1, P1, th, mx, allC[0] + ox, allC[1] + oy);
          if (s > best.s) best = { s, th, mx, tx: allC[0] + ox, ty: allC[1] + oy };
        }
  // refine: 0.5 m samples on a 0.25 m footprint grid, 0.1 deg / 0.1 m
  const F2 = footGrid(rings, excl, 0.25);
  F2.n = Math.round(F2.n / 4);
  const fine = (b, dth, nth, dt, nt) => {
    let o = b;
    for (let k = -nth; k <= nth; k++)
      for (let i = -nt; i <= nt; i++)
        for (let j = -nt; j <= nt; j++) {
          const th = b.th + k * dth,
            s = score(F2, pts, th, b.mx, b.tx + i * dt, b.ty + j * dt);
          if (s > o.s) o = { s, th, mx: b.mx, tx: b.tx + i * dt, ty: b.ty + j * dt };
        }
    return o;
  };
  best.s = score(F2, pts, best.th, best.mx, best.tx, best.ty);
  best = fine(best, Math.PI / 180 / 2, 4, 0.5, 2);
  best = fine(best, Math.PI / 180 / 10, 5, 0.1, 5);
  return { ...best, c, fc };
}

// ------------------------------------------------------------------ door clusters
/** group A-DOOR polylines into door symbols (union of polylines whose boxes touch) -> local boxes */
function doorBoxes(lines) {
  const bs = lines.filter((l) => l.length > 1).map((l) => bbox(l));
  const par = bs.map((_, i) => i),
    find = (i) => {
      if (par[i] !== i) par[i] = find(par[i]);
      return par[i];
    };
  const e = 0.04;
  for (let i = 0; i < bs.length; i++)
    for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i],
        b = bs[j];
      if (a.x0 - e <= b.x1 && b.x0 - e <= a.x1 && a.y0 - e <= b.y1 && b.y0 - e <= a.y1)
        par[find(i)] = find(j);
    }
  const groups = new Map();
  bs.forEach((b, i) => {
    const k = find(i),
      g = groups.get(k);
    groups.set(
      k,
      g
        ? {
            x0: Math.min(g.x0, b.x0),
            y0: Math.min(g.y0, b.y0),
            x1: Math.max(g.x1, b.x1),
            y1: Math.max(g.y1, b.y1),
          }
        : { ...b },
    );
  });
  return [...groups.values()].filter((b) => {
    const w = b.x1 - b.x0,
      h = b.y1 - b.y0,
      M = Math.max(w, h),
      m = Math.min(w, h);
    return M > 0.55 && M < 2.6 && m > 0.3;
  });
}

// ------------------------------------------------------------------ skin + stair core
/**
 * outer boundary of the (closed) footprint as wall segments [ax, az, bx, bz, top], oriented so the inside is on the left
 * normal (-dz, dx). Candidates are the footprint and exclude ring edges; a stretch counts where exactly one side (0.2 m
 * off the edge) is inside. Ends at reflex corners are extended 0.3 m so the inner skin closes there.
 */
function skinSegments(G, rings, TOP) {
  const inside = (x, y) => {
    const v = G.at(x, y);
    return v !== undefined && v !== OUT_;
  };
  const out = [];
  for (const ring of rings)
    for (let k = 0; k < ring.length; k++) {
      const a = ring[k],
        b = ring[(k + 1) % ring.length],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.3) continue;
      const ux = (b[0] - a[0]) / L,
        uy = (b[1] - a[1]) / L,
        nx = -uy,
        ny = ux;
      let run = null;
      const flush = () => {
        if (run && run.s1 - run.s0 >= 0.25) out.push(run);
        run = null;
      };
      for (let s = 0.05; s < L; s += 0.1) {
        const px = a[0] + ux * s,
          py = a[1] + uy * s,
          l = inside(px + nx * 0.2, py + ny * 0.2),
          r = inside(px - nx * 0.2, py - ny * 0.2);
        const side = l && !r ? 1 : r && !l ? -1 : 0;
        if (run && side === run.side) {
          run.s1 = Math.min(L, s + 0.05);
          continue;
        }
        flush();
        if (side)
          run = { side, s0: Math.max(0, s - 0.05), s1: Math.min(L, s + 0.05), a, ux, uy, nx, ny };
      }
      flush();
    }
  // oriented segments (inside on the left), then merge collinear neighbours (rings carry extra vertices on straight walls)
  let segs = out.map(({ side, s0, s1, a, ux, uy }) => {
    const P = (s) => [a[0] + ux * s, a[1] + uy * s];
    return side > 0 ? [P(s0), P(s1)] : [P(s1), P(s0)];
  });
  const dir = (s) => {
    const L = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]);
    return [(s[1][0] - s[0][0]) / L, (s[1][1] - s[0][1]) / L];
  };
  const near = (p, q, e = 0.2) => Math.hypot(p[0] - q[0], p[1] - q[1]) < e;
  for (let merged = true; merged; ) {
    merged = false;
    for (let i = 0; i < segs.length && !merged; i++)
      for (let j = 0; j < segs.length && !merged; j++) {
        if (i === j || !near(segs[i][1], segs[j][0])) continue;
        const d0 = dir(segs[i]),
          d1 = dir(segs[j]);
        if (d0[0] * d1[0] + d0[1] * d1[1] < Math.cos((4 * Math.PI) / 180)) continue;
        segs[i] = [segs[i][0], segs[j][1]];
        segs.splice(j, 1);
        merged = true;
      }
  }
  // reflex corners (a right turn with the inside on the left): extend both ends 0.3 m so the inner skin closes
  const ends = segs.map((s) => [s[0], s[1]]);
  segs = segs.map((s, i) => {
    const d = dir(s),
      A = [...s[0]],
      Bp = [...s[1]];
    const nb = (p, k) => segs.findIndex((t, j) => j !== i && near(t[k], p));
    const jn = nb(ends[i][1], 0),
      jp = nb(ends[i][0], 1);
    const reflex = (d0, d1) => d0[0] * d1[1] - d0[1] * d1[0] < -0.2;
    if (jn >= 0 && reflex(d, dir(segs[jn]))) {
      Bp[0] += d[0] * 0.3;
      Bp[1] += d[1] * 0.3;
    }
    if (jp >= 0 && reflex(dir(segs[jp]), d)) {
      A[0] -= d[0] * 0.3;
      A[1] -= d[1] * 0.3;
    }
    return [A, Bp];
  });
  return segs.map(([A, Bp]) => {
    const d = dir([A, Bp]),
      m = [(A[0] + Bp[0]) / 2 - d[1] * 0.2, (A[1] + Bp[1]) / 2 + d[0] * 0.2],
      top = TOP[G.iy(m[1]) * G.nx + G.ix(m[0])] || 0;
    return [r2(A[0]), r2(A[1]), r2(Bp[0]), r2(Bp[1]), r2(top)];
  });
}

/** the stair room that holds the switchback core: { rect, axis ('x' | 'z' long side), near (-1 | 1: arrival end), floors } */
function pickCore(G, rooms, floors, TOP, R, exits = [], loose = false) {
  let best = null;
  rooms.forEach((room, ri) => {
    if (room.t !== 'stair') return;
    const cells = greedyRects(G, (i, j) => G.get(i, j) === ri);
    if (!cells.length) return;
    cells.sort(
      (p, q) => (q.i1 - q.i0 + 1) * (q.j1 - q.j0 + 1) - (p.i1 - p.i0 + 1) * (p.j1 - p.j0 + 1),
    );
    let c = cells[0];
    const dims = (q) => {
      const r = R(q),
        a = r[2] - r[0],
        b = r[3] - r[1];
      return [r, a, b, Math.min(a, b), Math.max(a, b)];
    };
    let [rect, w, h, W, L] = dims(c);
    if (W < 2.0 || L < 4.6) {
      // greedy strips can split a nearly rectangular room at a notch: when no stair room passes, retry with each room's
      // largest inscribed rect (second pass only, so layouts whose core passed on the greedy rects keep it)
      if (!loose) return;
      const bb = cells.reduce(
        (o, q) => ({
          i0: Math.min(o.i0, q.i0),
          j0: Math.min(o.j0, q.j0),
          i1: Math.max(o.i1, q.i1),
          j1: Math.max(o.j1, q.j1),
        }),
        { i0: Infinity, j0: Infinity, i1: -Infinity, j1: -Infinity },
      );
      const m = maxRect(G, (i, j) => G.get(i, j) === ri, bb);
      if (!m) return;
      c = m;
      [rect, w, h, W, L] = dims(c);
      if (W < 2.0 || L < 4.6) return;
    }
    let top = Infinity;
    for (let j = c.j0; j <= c.j1; j++)
      for (let i = c.i0; i <= c.i1; i++) top = Math.min(top, TOP[j * G.nx + i] || 0);
    let n = 0;
    while (n < floors.length && floors[n].y + floors[n].ceil <= top - 0.2) n++;
    if (n < 2) return;
    // arrival end: the end of the long side nearest the doors into the room
    const axis = w >= h ? 'x' : 'z';
    let sum = 0,
      cnt = 0;
    for (let j = c.j0 - 3; j <= c.j1 + 3; j++)
      for (let i = c.i0 - 3; i <= c.i1 + 3; i++) {
        if (G.get(i, j) !== DOOR) continue;
        sum += axis === 'x' ? G.cx(i) : G.cy(j);
        cnt++;
      }
    const mid = axis === 'x' ? (rect[0] + rect[2]) / 2 : (rect[1] + rect[3]) / 2,
      near = cnt && sum / cnt > mid ? 1 : -1;
    // openings (doors, or another room's floor) in the 0.5 m strip beyond each end of the long side
    const openEnd = (sgn) => {
      let n = 0;
      for (let k = 1; k <= 5; k++)
        for (let t = axis === 'x' ? c.j0 : c.i0; t <= (axis === 'x' ? c.j1 : c.i1); t++) {
          const e = axis === 'x' ? (sgn < 0 ? c.i0 - k : c.i1 + k) : sgn < 0 ? c.j0 - k : c.j1 + k,
            v = axis === 'x' ? G.get(e, t) : G.get(t, e);
          if (v === DOOR || (v >= 0 && v !== ri)) n++;
        }
      if (n >= 5) return true;
      // or an entrance within 3 m beyond that end (vestibules sit between the facade and the hall)
      return exits.some((e) => {
        const [a, b] = axis === 'x' ? [e.c[0], e.c[1]] : [e.c[1], e.c[0]],
          [p0, p1, q0, q1] =
            axis === 'x'
              ? [rect[0], rect[2], rect[1], rect[3]]
              : [rect[1], rect[3], rect[0], rect[2]];
        return (
          b > q0 - 1 &&
          b < q1 + 1 &&
          (sgn < 0 ? a > p0 - 3 && a < p0 + 1 : a < p1 + 3 && a > p1 - 1)
        );
      });
    };
    const lo = openEnd(-1),
      hi = openEnd(1);
    // a through room (doors at both ends of the long side, e.g. an entrance stair hall between the front door and the
    // corridor): the switchback's mid-landing would block the far end, so any other stair room wins
    const score = W * L * (W >= 2.4 ? 1.2 : 1) * (lo && hi ? 0.05 : 1);
    if (!best || score > best.score) best = { score, core: { rect, axis, near, floors: n } };
  });
  if (!best && !loose) return pickCore(G, rooms, floors, TOP, R, exits, true);
  return best ? best.core : null;
}

// ------------------------------------------------------------------ connectivity fallback
const CIRC = new Set(['corridor', 'lobby']);
const NOENTRY = new Set(['lift', 'void']);
const DIRS4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
/**
 * Door symbols are not always found (merged with neighbours, drawn as plain lines), so the raster can leave whole
 * wings sealed. Two generic repairs, both only through thin walls (<= 0.5 m):
 *  1. circulation joins: where two corridor / lobby outlines meet across a thin wall, open it (capped at 3 m wide,
 *     centred, for long shared walls) - corridor segments are split by drafting, not by walls, or by fire doors;
 *  2. sealed rooms: flood from the largest circulation room; every room still unreached gets one 0.9 m door to a
 *     reached neighbour (circulation preferred) at the middle of their longest shared thin wall; repeat.
 * Returns { joins, doors } counts.
 */
function connectRooms(G, rooms, seeds = new Set()) {
  const MAXW = 5; // cells of wall crossed (0.5 m)
  const cross = (i, j, a, b) => {
    // from room cell (i, j) step (a, b) through WALL cells to the next labelled cell
    const run = [];
    for (let k = 1; k <= MAXW + 1; k++) {
      const v = G.get(i + a * k, j + b * k);
      if (v === undefined) return null;
      if (v === WALL || v === DOOR) {
        run.push([i + a * k, j + b * k]);
        continue;
      }
      if (v >= 0 && run.length && run.length <= MAXW) return { lab: v, run };
      return null;
    }
    return null;
  };
  const cells = rooms.map(() => []);
  for (let j = 0; j < G.ny; j++)
    for (let i = 0; i < G.nx; i++) {
      const v = G.get(i, j);
      if (v >= 0) cells[v].push([i, j]);
    }
  // candidates from room r across thin walls: grouped by (neighbour, direction), each with its along-wall coordinate
  const candidates = (r, ok) => {
    const groups = new Map();
    for (const [i, j] of cells[r])
      for (const [a, b] of DIRS4) {
        if (G.get(i + a, j + b) !== WALL) continue;
        const c = cross(i, j, a, b);
        if (!c || c.lab === r || !ok(c.lab)) continue;
        const key = `${c.lab}:${a}:${b}`;
        if (!groups.has(key)) groups.set(key, { lab: c.lab, a, b, list: [] });
        groups.get(key).list.push({ t: a ? j : i, run: c.run });
      }
    return [...groups.values()];
  };
  const carve = (g, maxLen) => {
    // contiguous stretches along the wall, longest one, centred window of maxLen cells
    const ts = [...new Set(g.list.map((c) => c.t))].sort((p, q) => p - q);
    let best = [ts[0], ts[0]],
      s = ts[0];
    for (let k = 1; k <= ts.length; k++)
      if (k === ts.length || ts[k] !== ts[k - 1] + 1) {
        if (ts[k - 1] - s > best[1] - best[0]) best = [s, ts[k - 1]];
        s = ts[k];
      }
    const mid = (best[0] + best[1]) / 2,
      lo = Math.max(best[0], Math.round(mid - maxLen / 2)),
      hi = Math.min(best[1], Math.round(mid + maxLen / 2));
    if (hi - lo + 1 < 8) return false; // narrower than 0.8 m: not a usable opening
    for (const c of g.list)
      if (c.t >= lo && c.t <= hi) for (const [i, j] of c.run) G.set(i, j, DOOR);
    return true;
  };
  let joins = 0,
    doors = 0;
  // 1. circulation joins
  const done = new Set();
  rooms.forEach((room, r) => {
    if (!CIRC.has(room.t)) return;
    for (const g of candidates(r, (l) => CIRC.has(rooms[l].t))) {
      const key = [Math.min(r, g.lab), Math.max(r, g.lab)].join(':');
      if (done.has(key)) continue;
      if (carve(g, 30)) {
        done.add(key);
        joins++;
      }
    }
  });
  // 2. sealed rooms
  const main = rooms
    .map((room, r) => ({ r, n: cells[r].length, c: CIRC.has(room.t) }))
    .filter((x) => x.c)
    .sort((p, q) => q.n - p.n)[0];
  if (!main) return { joins, doors };
  for (let pass = 0; pass < 12; pass++) {
    const seen = new Uint8Array(G.a.length),
      reached = new Set(),
      stack = [];
    for (const r of new Set([main.r, ...seeds]))
      for (const [i, j] of cells[r]) {
        seen[j * G.nx + i] = 1;
        stack.push(i, j);
      }
    while (stack.length) {
      const j = stack.pop(),
        i = stack.pop(),
        v = G.get(i, j);
      if (v >= 0) reached.add(v);
      for (const [a, b] of DIRS4) {
        const x = i + a,
          y = j + b,
          w = G.get(x, y);
        if (w === undefined || seen[y * G.nx + x]) continue;
        if (!(w >= 0 || w === DOOR) || (w >= 0 && NOENTRY.has(rooms[w].t))) continue;
        seen[y * G.nx + x] = 1;
        stack.push(x, y);
      }
    }
    let added = 0;
    rooms.forEach((room, r) => {
      if (reached.has(r) || NOENTRY.has(room.t) || cells[r].length < 150) return; // < 1.5 m2: closets stay shut
      const gs = candidates(r, (l) => reached.has(l) && !NOENTRY.has(rooms[l].t));
      if (!gs.length) return;
      gs.sort(
        (p, q) =>
          CIRC.has(rooms[q.lab].t) - CIRC.has(rooms[p.lab].t) || q.list.length - p.list.length,
      );
      for (const g of gs)
        if (carve(g, 9)) {
          doors++;
          added++;
          break;
        }
    });
    if (!added) break;
  }
  return { joins, doors };
}

/** what lies beyond the wall along the normal from (px, py): a room label, 'out', or null (void / wall deeper than 0.6) */
function across(G, px, py, nx, ny) {
  for (let o = 0; o <= 0.6; o += RES / 2) {
    const v = G.at(px + nx * o, py + ny * o);
    if (v === undefined) return null;
    if (v >= 0) return v;
    if (v === OUT_) return 'out';
    if (v !== WALL && v !== DOOR && v !== EXT) return null;
  }
  return null;
}

/** widen a door edge { ax, ay, bx, by, L, nx, ny } in place to MIN_DOOR: centred, else slid toward b, else toward a.
 * Every added point must cross the same wall between the same two spaces as the door's middle (so the opening neither
 * runs into a T junction nor breaks into a neighbouring room); otherwise the door keeps its drawn width. */
function widenDoor(G, d) {
  const ux = (d.bx - d.ax) / d.L,
    uy = (d.by - d.ay) / d.L,
    mx = (d.ax + d.bx) / 2,
    my = (d.ay + d.by) / 2,
    refA = across(G, mx, my, d.nx, d.ny),
    refB = across(G, mx, my, -d.nx, -d.ny);
  if (refA === null || refB === null || refA === refB) return;
  const need = MIN_DOOR - d.L;
  const ok = (t) => {
    const px = d.ax + ux * t,
      py = d.ay + uy * t;
    return across(G, px, py, d.nx, d.ny) === refA && across(G, px, py, -d.nx, -d.ny) === refB;
  };
  for (const [t0, t1] of [
    [-need / 2, d.L + need / 2],
    [0, d.L + need],
    [-need, d.L],
  ]) {
    let good = true;
    for (let t = t0; t < 0 && good; t += RES / 2) good = ok(t);
    for (let t = t1; t > d.L && good; t -= RES / 2) good = ok(t);
    if (!good) continue;
    const ax = d.ax + ux * t0,
      ay = d.ay + uy * t0;
    d.bx = d.ax + ux * t1;
    d.by = d.ay + uy * t1;
    d.ax = ax;
    d.ay = ay;
    d.L = t1 - t0;
    return;
  }
}

/** doorways through diagonal walls carve as stair-stepped cell runs whose clear gap no 0.4 m flood cell (or the 0.6 m
 * capsule, comfortably) fits: a door component that fills under 55 % of its bounding box grows by 0.2 m into wall */
function widenDiagonalDoors(G) {
  const comp = components(G, (i, j) => G.get(i, j) === DOOR),
    bb = Array.from({ length: comp.n }, () => [1e9, 1e9, -1e9, -1e9, 0]);
  for (let k = 0; k < comp.L.length; k++) {
    const l = comp.L[k];
    if (l < 0) continue;
    const i = k % G.nx,
      j = (k / G.nx) | 0,
      b = bb[l];
    b[0] = Math.min(b[0], i);
    b[1] = Math.min(b[1], j);
    b[2] = Math.max(b[2], i);
    b[3] = Math.max(b[3], j);
    b[4]++;
  }
  const diag = bb.map(
    (b) =>
      b[2] - b[0] >= 4 && b[3] - b[1] >= 4 && b[4] / ((b[2] - b[0] + 1) * (b[3] - b[1] + 1)) < 0.55,
  );
  if (!diag.some(Boolean)) return;
  let front = [];
  for (let k = 0; k < comp.L.length; k++) if (comp.L[k] >= 0 && diag[comp.L[k]]) front.push(k);
  for (let pass = 0; pass < 2; pass++) {
    const next = [];
    for (const k of front) {
      const i = k % G.nx,
        j = (k / G.nx) | 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++)
          if (G.get(i + a, j + b) === WALL) {
            G.set(i + a, j + b, DOOR);
            next.push((j + b) * G.nx + i + a);
          }
    }
    front = next;
  }
}

/** walk both ways along the normal from every point of a door opening through wall (<= maxO m) until a room */
function carveDoor(G, ax, ay, bx, by, nx, ny, maxO) {
  const L = Math.hypot(bx - ax, by - ay),
    touched = new Set(),
    carved = [];
  let ext = false;
  for (let s = 0.04; s <= L - 0.04; s += 0.05) {
    const px = ax + ((bx - ax) * s) / L,
      py = ay + ((by - ay) * s) / L;
    for (const sg of [1, -1]) {
      const run = [];
      for (let o = 0; o <= maxO; o += RES / 2) {
        const x = px + nx * sg * o,
          y = py + ny * sg * o,
          i = G.ix(x),
          j = G.iy(y),
          v = G.get(i, j);
        if (v === undefined) break;
        if (v >= 0) {
          touched.add(v);
          break;
        }
        if (v === OUT_) {
          ext = true;
          break;
        }
        if (v === EXT) {
          ext = true;
          continue;
        } // exterior doors keep the skin band: the runtime cuts it
        if (v === WALL || v === DOOR) run.push([i, j]);
        else break; // VOID
      }
      carved.push(...run);
    }
  }
  return { touched, carved, ext };
}

// ------------------------------------------------------------------ one building
function extract(B) {
  const plan = readPlan(B.code, B.ground);
  if (!plan) throw new Error(`${B.id}: no plan ${B.code}/${B.ground}`);
  const rings = B.footprint,
    excl = B.exclude || [];
  const pts = samplePlan(plan, 0.5);
  // real buildings are not drawn mirrored (peirce and stone register unmirrored with the plan's y-down axis), and a
  // footprint that is symmetric about its long axis cannot tell the mirror image apart, so the search is unmirrored
  // unless buildings/<id>.json says "mirror": "any"
  // "register": extra world rings used only for registration (low wings whose roofs sit under the ceiling: they help the
  // fit but stay out of the mask, mass and skin)
  const reg = register(
    pts,
    B.register ? [...rings, ...B.register] : rings,
    excl,
    B.mirror === 'any' ? [0, 1] : [B.mirror ? 1 : 0],
  );
  const { th, mx, c } = reg;
  // local frame = plan axes (mirrored if needed), origin at the plan sample centroid; world = toW(local) with yaw = -th
  // (interior-kit: toW(x, z) = [ox + x cos(yaw) + z sin(yaw), oz - x sin(yaw) + z cos(yaw)])
  const yaw = Math.atan2(Math.sin(-th), Math.cos(-th)),
    cs = Math.cos(th),
    sn = Math.sin(th),
    ox = reg.tx,
    oz = reg.ty;
  const P2L = ([x, y]) => [mx ? -(x - c[0]) : x - c[0], y - c[1]];
  const W2L = ([x, z]) => {
    const dx = x - ox,
      dz = z - oz;
    return [cs * dx + sn * dz, -sn * dx + cs * dz];
  };
  const footL = rings.map((r) => r.map(W2L)),
    exclL = excl.map((r) => r.map(W2L));
  const rooms = plan.rooms.map((r) => ({ t: roomType(r), poly: r.poly.map(P2L), area: r.area }));
  // FMS sheets type some circulation as storage / service (a ring corridor booked to a department): a big room whose
  // mean width (2 area / perimeter) is corridor-like is a corridor, so it gets no shelf runs across its junctions
  for (const r of rooms) {
    if (r.t !== 'storage' && r.t !== 'service') continue;
    const A = Math.abs(polyArea(r.poly)),
      per = r.poly.reduce(
        (s, p, i, a) => s + Math.hypot(...p.map((v, k) => v - a[(i + 1) % a.length][k])),
        0,
      );
    if (A >= 30 && (2 * A) / per <= 2.2) r.t = 'corridor';
  }
  // "retype": [{ "at": [x, z], "t": type }]: the smallest room whose outline holds the world point takes the type (a
  // church nave that FMS books as a classroom is 'worship'); one room in one building, the type map stays general
  for (const { at, t } of B.retype || []) {
    const [px, pz] = W2L(at),
      hit = rooms.filter((r) => inPoly(px, pz, r.poly)).sort((a, b) => a.area - b.area)[0];
    if (!hit) throw new Error(`${B.id}: retype ${t}: no room at ${at}`);
    hit.t = t;
  }
  // raster
  const fb = bbox(footL.flat()),
    G = new Grid(round(fb.x0 - 1, RES), round(fb.y0 - 1, RES), fb.x1 + 1, fb.y1 + 1, RES);
  G.fill(OUT_);
  // footprint mask, morphologically closed by 0.3 m (adjacent module rings rarely share edges exactly), roof top per cell
  const TOP = new Float32Array(G.a.length);
  footL.forEach((r, k) => {
    G.scan(r, (i, j) => {
      const q = j * G.nx + i;
      TOP[q] = Math.max(TOP[q], B.tops[k] ?? B.tops[0]);
    });
  });
  const dIn = distanceTo(G, (i, j) => TOP[j * G.nx + i] > 0);
  const dOut = distanceTo(G, (i, j) => dIn[j * G.nx + i] > 0.3);
  for (let k = 0; k < G.a.length; k++) if (TOP[k] > 0 || dOut[k] > 0.3) G.a[k] = WALL;
  for (const r of exclL) G.scan(r, (i, j) => G.set(i, j, OUT_));
  for (let pass = 0, miss = 1; miss && pass < 8; pass++) {
    miss = 0;
    for (let j = 0; j < G.ny; j++)
      for (let i = 0; i < G.nx; i++) {
        const q = j * G.nx + i;
        if (G.a[q] === OUT_) {
          TOP[q] = 0;
          continue;
        }
        if (TOP[q] > 0) continue;
        const t = Math.max(
          TOP[q - 1] || 0,
          TOP[q + 1] || 0,
          TOP[q - G.nx] || 0,
          TOP[q + G.nx] || 0,
        );
        if (t > 0) TOP[q] = t;
        else miss = 1;
      }
  }
  const dEdge = distanceTo(G, (i, j) => G.get(i, j) === OUT_);
  for (let k = 0; k < G.a.length; k++) if (G.a[k] === WALL && dEdge[k] < SKIN) G.a[k] = EXT;
  const order = rooms.map((_, i) => i).sort((a, b) => rooms[b].area - rooms[a].area); // big first: the smallest outline wins
  for (const ri of order)
    G.scan(rooms[ri].poly, (i, j) => {
      const v = G.get(i, j);
      if (v !== OUT_ && v !== EXT) G.set(i, j, rooms[ri].t === 'void' ? VOID : ri);
    });
  // grow rooms over plan wall thickness that has no other room within 0.3 m (closes the gap to the inner skin)
  for (let pass = 0; pass < 40; pass++) {
    const add = [];
    for (let j = 0; j < G.ny; j++)
      for (let i = 0; i < G.nx; i++) {
        if (G.get(i, j) !== WALL) continue;
        let lab = -1,
          many = false;
        for (let b = -1; b <= 1 && !many; b++)
          for (let a = -1; a <= 1; a++) {
            const v = G.get(i + a, j + b);
            if (v >= 0) {
              if (lab < 0) lab = v;
              else if (v !== lab) {
                many = true;
                break;
              }
            }
          }
        if (lab < 0 || many) continue;
        for (let b = -3; b <= 3 && !many; b++)
          for (let a = -3; a <= 3; a++) {
            const v = G.get(i + a, j + b);
            if (v >= 0 && v !== lab) {
              many = true;
              break;
            }
          }
        if (!many) add.push([i, j, lab]);
      }
    if (!add.length) break;
    for (const [i, j, l] of add) G.set(i, j, l);
  }
  // "fill": [world ring]: room cells inside turn to plan wall (a sliver of a room that the registration pushes through
  // the module's wall into a neighbouring wing, where the module's own roof would show inside it)
  for (const r of B.fill || [])
    G.scan(r.map(W2L), (i, j) => {
      if (G.get(i, j) >= 0) G.set(i, j, WALL);
    });
  // doors: pick the door symbol's box edge that lies along a wall, carve through the wall from room to room
  const doors = [],
    exits = [],
    exitRooms = new Set();
  for (const d0 of doorBoxes(plan.layers.door)) {
    const q = [P2L([d0.x0, d0.y0]), P2L([d0.x1, d0.y1])],
      d = {
        x0: Math.min(q[0][0], q[1][0]),
        x1: Math.max(q[0][0], q[1][0]),
        y0: Math.min(q[0][1], q[1][1]),
        y1: Math.max(q[0][1], q[1][1]),
      };
    const edges = [
      [d.x0, d.y0, d.x1, d.y0],
      [d.x0, d.y1, d.x1, d.y1],
      [d.x0, d.y0, d.x0, d.y1],
      [d.x1, d.y0, d.x1, d.y1],
    ];
    let best = null;
    for (const [ax, ay, bx, by] of edges) {
      const L = Math.hypot(bx - ax, by - ay);
      if (L < 0.55) continue;
      const nx = -(by - ay) / L,
        ny = (bx - ax) / L;
      let n = 0,
        w = 0;
      for (let s = 0.1; s < L - 0.1; s += 0.05) {
        n++;
        const px = ax + ((bx - ax) * s) / L,
          py = ay + ((by - ay) * s) / L;
        for (const o of [-0.12, -0.06, 0, 0.06, 0.12]) {
          const v = G.at(px + nx * o, py + ny * o);
          if (v === WALL || v === EXT || v === VOID) {
            w++;
            break;
          }
        }
      }
      const sc = n ? w / n : 0;
      if (!best || sc > best.sc) best = { sc, ax, ay, bx, by, L, nx, ny };
    }
    if (!best || best.sc < 0.6) continue;
    // narrow leaves (dorm rooms draw 0.7-0.8 m) widen to MIN_DOOR clear, centred, else slid toward either end, where
    // the wall run allows: every added point must cross the same wall between the same two spaces as the middle
    if (best.L < MIN_DOOR) widenDoor(G, best);
    // carve: from every point along the opening walk both ways along the normal through wall until a room (<= 0.9 m)
    const { ax, ay, bx, by, L, nx, ny } = best,
      { touched, carved, ext } = carveDoor(G, ax, ay, bx, by, nx, ny, 0.9);
    if (touched.size + (ext ? 1 : 0) < 2 && !(ext && touched.size)) continue; // must join two spaces
    for (const [i, j] of carved) G.set(i, j, DOOR);
    const mid = [(ax + bx) / 2, (ay + by) / 2],
      axis = Math.abs(bx - ax) > Math.abs(by - ay) ? 'x' : 'z';
    doors.push({ c: mid, w: L, axis, ext });
    if (ext) {
      exits.push({ c: mid, w: L, axis });
      for (const t of touched) exitRooms.add(t);
    }
  }
  // exits listed in buildings/<id>.json (world door endpoints a, b; optional g = grade there above the module base;
  // optional approach = world [x, z (, feet y)] or a list of them: check.mjs walks from there (e.g. the foot of a porch flight along
  // the face) through the list to the door instead of straight in from 4 m out):
  // FMS sheets often draw entrance leaves the detector misses. A list replaces the detected exits (their carving stays).
  if (B.exits) {
    exits.length = 0;
    exitRooms.clear();
  }
  for (const e of B.exits || []) {
    const [ax, ay] = W2L(e.a),
      [bx, by] = W2L(e.b),
      L = Math.hypot(bx - ax, by - ay),
      nx = -(by - ay) / L,
      ny = (bx - ax) / L;
    const { carved, touched } = carveDoor(G, ax, ay, bx, by, nx, ny, 1.5);
    for (const t of touched) exitRooms.add(t);
    for (const [i, j] of carved) G.set(i, j, DOOR);
    const mid = [(ax + bx) / 2, (ay + by) / 2],
      axis = Math.abs(bx - ax) > Math.abs(by - ay) ? 'x' : 'z';
    doors.push({ c: mid, w: L, axis, ext: true });
    exits.push({
      c: mid,
      w: L,
      axis,
      ...(e.g != null ? { g: e.g } : {}),
      ...(e.cut != null ? { cut: e.cut } : {}),
      ...(e.stoop != null ? { stoop: e.stoop } : {}),
      ...(e.approach
        ? {
            approach: (typeof e.approach[0] === 'number' ? [e.approach] : e.approach).map((q) => [
              ...W2L(q),
              ...q.slice(2),
            ]),
          }
        : {}),
    });
  }
  // "doors": [{ a, b }] (world ends on a plan wall): interior doors the sheet's symbols don't give (or give only as a
  // diagonal leaf the capsule can't pass), carved room to room like the detected ones
  for (const e of B.doors || []) {
    const [ax, ay] = W2L(e.a),
      [bx, by] = W2L(e.b),
      L = Math.hypot(bx - ax, by - ay);
    const { carved } = carveDoor(G, ax, ay, bx, by, -(by - ay) / L, (bx - ax) / L, 1.0);
    for (const [i, j] of carved) G.set(i, j, DOOR);
    doors.push({
      c: [(ax + bx) / 2, (ay + by) / 2],
      w: L,
      axis: Math.abs(bx - ax) > Math.abs(by - ay) ? 'x' : 'z',
    });
  }
  widenDiagonalDoors(G);
  // "exitSeeds": true in buildings/<id>.json also floods from the rooms the exits open into, not just the largest
  // circulation room: for blocks split by an outdoor breezeway, which the main flood can't reach. Off by default so
  // existing layouts don't move.
  const fallback = connectRooms(G, rooms, B.exitSeeds ? exitRooms : new Set());
  // classify: walls = WALL | VOID (EXT is the runtime's skin), drop specks < 0.04 m2
  const wallish = (i, j) => {
    const v = G.get(i, j);
    return v === WALL || v === VOID;
  };
  const comp = components(G, wallish),
    size = new Int32Array(comp.n);
  for (const l of comp.L) if (l >= 0) size[l]++;
  for (let k = 0; k < G.a.length; k++) {
    const l = comp.L[k];
    if (l >= 0 && size[l] < 4) {
      const i = k % G.nx,
        j = (k / G.nx) | 0;
      let nb = -1;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const v = G.get(i + a, j + b);
        if (v >= 0) nb = v;
      }
      G.a[k] = nb >= 0 ? nb : DOOR;
    }
  }
  // smooth the raster walls (room outlines are not quite rectilinear): fill 1-cell notches in walls, drop 1-cell spurs
  for (let pass = 0; pass < 2; pass++) {
    const set = [];
    for (let j = 1; j < G.ny - 1; j++)
      for (let i = 1; i < G.nx - 1; i++) {
        const v = G.get(i, j),
          nb = [G.get(i + 1, j), G.get(i - 1, j), G.get(i, j + 1), G.get(i, j - 1)],
          nw = nb.filter((x) => x === WALL || x === VOID).length;
        if (v >= 0 && nw >= 3) set.push([i, j, WALL]);
        else if (v === WALL && nw <= 1) {
          const r = nb.filter((x) => x >= 0);
          if (r.length >= 3 && r.every((x) => x === r[0])) set.push([i, j, r[0]]);
        }
      }
    for (const [i, j, v] of set) G.set(i, j, v);
  }
  const R = (r) => {
    const m = cellRect(G, r);
    return [round(m.x0, 0.05), round(m.z0, 0.05), round(m.x1, 0.05), round(m.z1, 0.05)];
  };
  const walls = coverRects(G, wallish).map(R);
  // what the runtime draws of them: the wall/space boundary as simplified polylines (diagonal stair-steps -> one face)
  const outline = wallOutlines(G, wallish, (i, j) => {
    const v = G.get(i, j);
    return v >= 0 || v === DOOR;
  }).lines;
  const doorRects = greedyRects(G, (i, j) => G.get(i, j) === DOOR).map(R);
  // mass (whole footprint) rectangles with their roof tops; skin = the outer boundary as wall segments
  const tops = [...new Set(TOP.filter((t) => t > 0))].sort((a, b) => a - b);
  const byTop = (pred) =>
    tops.flatMap((t) =>
      greedyRects(G, (i, j) => TOP[j * G.nx + i] === t && pred(i, j)).map((r) => [
        ...R(r),
        Math.round(t * 100) / 100,
      ]),
    );
  const mass = byTop((i, j) => G.get(i, j) !== OUT_);
  const skin = skinSegments(G, [...footL, ...exclL], TOP);
  // stair core: the roomiest stair room that fits a switchback (>= 2.0 x 4.6 m) under the roof, flights to every floor
  const core = pickCore(G, rooms, B.floors, TOP, R, exits);
  const inCore = core
    ? (i, j) => {
        const x = G.cx(i),
          y = G.cy(j);
        return x > core.rect[0] && x < core.rect[2] && y > core.rect[1] && y < core.rect[3];
      }
    : () => false;
  const upper = byTop((i, j) => G.get(i, j) !== OUT_ && !inCore(i, j));
  // rooms: rectangles per room, grouped; drop rooms under 1.5 m2 into their type's floor only
  const roomOut = [];
  const used = [...new Set(G.a.filter((v) => v >= 0))].sort((a, b) => a - b);
  for (const ri of used) {
    const rects = greedyRects(G, (i, j) => G.get(i, j) === ri)
      .map(R)
      .filter((r) => (r[2] - r[0]) * (r[3] - r[1]) > 0.05);
    if (!rects.length) continue;
    rects.sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]));
    roomOut.push({ t: rooms[ri].t, rects });
  }
  // shell: footprint rings in local metres (the runtime's inner skin + colliders)
  const L2 = (p) => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
  // scale check: plan room-union extent vs footprint (+ register rings, which the plan also draws) extent, local axes
  const pl = bbox(rooms.flatMap((r) => r.poly)),
    fl = bbox([...footL.flat(), ...(B.register || []).flat().map(W2L)]);
  const scale = [(pl.x1 - pl.x0) / (fl.x1 - fl.x0), (pl.y1 - pl.y0) / (fl.y1 - fl.y0)].map(
    (v) => Math.round(v * 1000) / 1000,
  );
  const layout = {
    v: 1,
    id: B.id,
    src: {
      plans: 'Purdue FMS floor plans (internal, not redistributed); geometry only',
      theta: Math.round(((th * 180) / Math.PI) * 100) / 100,
      mirror: !!mx,
      iou: Math.round(reg.s * 1000) / 1000,
      scale,
    },
    frame: {
      origin: [Math.round(ox * 1000) / 1000, Math.round(oz * 1000) / 1000],
      yaw: Math.round(yaw * 1e6) / 1e6,
    },
    shell: footL.map((r) => r.map(L2)),
    skinWidth: SKIN,
    skin,
    mass,
    upper,
    core,
    floors: B.floors,
    ground: {
      walls,
      outline,
      doors: doorRects,
      rooms: roomOut,
      exits: exits.map((e) => ({
        c: L2(e.c),
        w: Math.round(e.w * 100) / 100,
        axis: e.axis,
        ...(e.g != null ? { g: e.g } : {}),
        ...(e.cut != null ? { cut: e.cut } : {}),
        ...(e.stoop != null ? { stoop: e.stoop } : {}),
        ...(e.approach ? { approach: e.approach.map((q) => [...L2(q), ...q.slice(2)]) } : {}),
      })),
    },
  };
  const stats = {
    id: B.id,
    theta: layout.src.theta,
    mirror: layout.src.mirror,
    iou: layout.src.iou,
    scale,
    skin: skin.length,
    mass: mass.length,
    upper: upper.length,
    core,
    walls: walls.length,
    outline: outline.reduce((a, l) => a + l.length - 1, 0),
    doors: doors.length,
    fallback,
    doorRects: doorRects.length,
    exits: exits.length,
    rooms: roomOut.length,
    types: roomOut.reduce((a, r) => {
      a[r.t] = (a[r.t] || 0) + 1;
      return a;
    }, {}),
  };
  if (debug) plot(B.id, G, rooms);
  return { layout, stats };
}

// debug raster: rooms tinted by type, walls black, doors red, skin grey, outside white
const TINT = {
  corridor: [235, 225, 160],
  lobby: [250, 200, 120],
  stair: [120, 200, 120],
  lift: [60, 140, 60],
  restroom: [140, 200, 230],
  service: [170, 170, 170],
  storage: [200, 180, 150],
  office: [220, 220, 245],
  classroom: [190, 160, 230],
  lecture: [160, 120, 220],
  lab: [230, 170, 170],
  complab: [240, 150, 200],
  meeting: [150, 220, 200],
  lounge: [250, 220, 230],
  kitchen: [210, 240, 170],
  dorm: [200, 230, 250],
  void: [90, 90, 90],
};
function plot(id, G, rooms) {
  mkdirSync(DEBUG, { recursive: true });
  const k = 3;
  writePng(path.join(DEBUG, `${id}.png`), G.nx * k, G.ny * k, (x, y) => {
    const i = (x / k) | 0,
      j = (y / k) | 0,
      v = G.get(i, j);
    if (v === OUT_) return [255, 255, 255];
    if (v === EXT) return [150, 150, 150];
    if (v === WALL || v === VOID) return [20, 20, 20];
    if (v === DOOR) return [230, 30, 30];
    const t = TINT[rooms[v].t] || [255, 0, 255];
    const edge = G.get(i + 1, j) !== v || G.get(i, j + 1) !== v;
    return edge ? t.map((c) => c * 0.85) : t;
  });
}

const sel = BUILDINGS.filter((b) => !only.length || only.includes(b.id));
mkdirSync(OUT, { recursive: true });
for (const B of sel) {
  const t0 = Date.now();
  const { layout, stats } = extract(B);
  writeFileSync(path.join(OUT, `${B.id}.json`), `${JSON.stringify(layout)}\n`);
  console.log(JSON.stringify({ ...stats, ms: Date.now() - t0 }));
}
