// Room-kit geometry helpers: axis-aligned rects [x0, z0, x1, z1] in the layout's local frame (metres), rings [[x, z]..].

/** a overlaps b (open intervals) */
export const rhit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
export const rarea = (r) => (r[2] - r[0]) * (r[3] - r[1]);
export const rgrow = (r, d) => [r[0] - d, r[1] - d, r[2] + d, r[3] + d];
export const rpoly = (r) => [
  [r[0], r[1]],
  [r[2], r[1]],
  [r[2], r[3]],
  [r[0], r[3]],
];
export const rinside = (x, z, r) => x > r[0] && x < r[2] && z > r[1] && z < r[3];

/** r minus c: up to four rects (slivers under `min` dropped) */
export function rsub(r, c, min = 0.04) {
  if (!rhit(r, c)) return [r];
  const out = [];
  if (c[1] > r[1]) out.push([r[0], r[1], r[2], c[1]]);
  if (c[3] < r[3]) out.push([r[0], c[3], r[2], r[3]]);
  const z0 = Math.max(r[1], c[1]),
    z1 = Math.min(r[3], c[3]);
  if (c[0] > r[0]) out.push([r[0], z0, c[0], z1]);
  if (c[2] < r[2]) out.push([c[2], z0, r[2], z1]);
  return out.filter((q) => q[2] - q[0] > min && q[3] - q[1] > min);
}
/** every rect in `rs` minus every rect in `cs` */
export function rsubAll(rs, cs, min) {
  let cur = rs;
  for (const c of cs) cur = cur.flatMap((r) => rsub(r, c, min));
  return cur;
}

/** merge rects that share a full edge (raster decompositions -> fewer colliders); deterministic */
export function rmerge(rs, eps = 0.02) {
  let cur = rs.map((r) => r.slice());
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (const ax of [0, 1]) {
      // ax 0: merge along x (same z0, z1), ax 1: along z
      const o = 1 - ax,
        key = (r) => `${Math.round(r[o] / eps)}:${Math.round(r[o + 2] / eps)}`;
      const groups = new Map();
      for (const r of cur) {
        const k = key(r);
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(r);
      }
      const next = [];
      for (const g of groups.values()) {
        g.sort((p, q) => p[ax] - q[ax]);
        let a = g[0];
        for (let i = 1; i < g.length; i++) {
          const b = g[i];
          if (b[ax] <= a[ax + 2] + eps) {
            if (b[ax + 2] > a[ax + 2]) a[ax + 2] = b[ax + 2];
            changed = true;
          } else {
            next.push(a);
            a = b;
          }
        }
        next.push(a);
      }
      cur = next;
    }
    if (!changed) break;
  }
  return cur.sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2] || p[3] - q[3]);
}

/** parameter intervals [t0, t1] (0..1) of segment a -> b outside every rect (Liang-Barsky per rect, then subtract) */
export function segOutside(a, b, rs) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  let keep = [[0, 1]];
  for (const r of rs) {
    let t0 = 0,
      t1 = 1,
      hit = true;
    for (const [p, q] of [
      [-dx, a[0] - r[0]],
      [dx, r[2] - a[0]],
      [-dz, a[1] - r[1]],
      [dz, r[3] - a[1]],
    ]) {
      if (Math.abs(p) < 1e-12) {
        if (q <= 0) hit = false;
      } else {
        const t = q / p;
        if (p < 0) t0 = Math.max(t0, t);
        else t1 = Math.min(t1, t);
      }
    }
    if (!hit || t1 - t0 <= 1e-9) continue;
    keep = keep.flatMap(([u0, u1]) =>
      [
        [u0, Math.min(u1, t0)],
        [Math.max(u0, t1), u1],
      ].filter(([v0, v1]) => v1 - v0 > 1e-9),
    );
    if (!keep.length) break;
  }
  return keep;
}

/** clip a ring (any shape) to an axis-aligned rect (Sutherland-Hodgman, the rect is the convex clip window) */
export function clipRing(ring, r) {
  let pts = ring;
  const edges = [
    [0, r[0], 1],
    [0, r[2], -1],
    [1, r[1], 1],
    [1, r[3], -1],
  ];
  for (const [ax, v, sg] of edges) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i],
        q = pts[(i + 1) % pts.length],
        ip = (p[ax] - v) * sg >= 0,
        iq = (q[ax] - v) * sg >= 0;
      if (ip) out.push(p);
      if (ip !== iq) {
        const t = (v - p[ax]) / (q[ax] - p[ax]);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    pts = out;
    if (pts.length < 3) return [];
  }
  return pts;
}

export const ringArea = (r) => {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return a / 2;
};
export const inRing = (x, z, p) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (
      p[i][1] > z !== p[j][1] > z &&
      x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]
    )
      c = !c;
  return c;
};

/** string hash -> 32-bit seed */
export const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** mulberry32 */
export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/**
 * Diagonal edges come out of the extractor's raster as runs of thin parallel strips (a 45-degree room is hundreds of
 * 0.1 m columns): merge each run whose ends move linearly into one convex quad, so a floor or ceiling over it is two
 * triangles, not two a strip. Strips narrower than `thin` (and at least twice as long), touching end to end, overlapping
 * along their length, with both long ends within `tol` of the line through the run's first and last strip centres.
 * The quad follows those lines (half a step in or out of the stair-steps, under the walls).
 * @returns {{ quads: number[][][], rest: number[][] }} quads as 4 [x, z] corners wound like [x0,z0] [x1,z0] [x1,z1] [x0,z1]
 */
export function stripQuads(rects, thin = 0.35, tol = 0.06) {
  const used = new Set(),
    quads = [];
  for (const ax of [0, 1]) {
    // thin-axis [a0, a1], long-axis [b0, b1]
    const A = (r) => (ax === 0 ? [r[0], r[2]] : [r[1], r[3]]),
      B = (r) => (ax === 0 ? [r[1], r[3]] : [r[0], r[2]]);
    const cand = rects.filter((r) => {
      if (used.has(r)) return false;
      const [a0, a1] = A(r),
        [b0, b1] = B(r);
      return a1 - a0 <= thin && b1 - b0 >= 2 * (a1 - a0);
    });
    const byStart = new Map(),
      key = (v) => Math.round(v * 50);
    for (const r of cand) {
      const k = key(A(r)[0]);
      if (!byStart.has(k)) byStart.set(k, []);
      byStart.get(k).push(r);
    }
    cand.sort((p, q) => A(p)[0] - A(q)[0] || B(p)[0] - B(q)[0]);
    const mid = (r) => (A(r)[0] + A(r)[1]) / 2;
    const linear = (run) => {
      const f = run[0],
        l = run[run.length - 1],
        cf = mid(f),
        span = mid(l) - cf;
      for (const e of [0, 1]) {
        const k = (B(l)[e] - B(f)[e]) / span;
        // no steeper than 1.5 (a steeper edge is a jump, not a diagonal)
        if (Math.abs(k) > 1.5) return false;
        for (const r of run)
          if (Math.abs(B(f)[e] + k * (mid(r) - cf) - B(r)[e]) > tol) return false;
      }
      return true;
    };
    for (const s of cand) {
      if (used.has(s)) continue;
      const run = [s];
      used.add(s);
      for (;;) {
        const cur = run[run.length - 1],
          [c0, c1] = B(cur),
          end = A(cur)[1];
        let best = null,
          bo = 0;
        for (const k of [key(end) - 1, key(end), key(end) + 1])
          for (const n of byStart.get(k) || []) {
            if (used.has(n) || Math.abs(A(n)[0] - end) > 0.01) continue;
            const [n0, n1] = B(n),
              o = Math.min(c1, n1) - Math.max(c0, n0);
            if (o > 0.5 * Math.min(c1 - c0, n1 - n0) && o > bo) {
              best = n;
              bo = o;
            }
          }
        if (!best) break;
        run.push(best);
        if (!linear(run)) {
          run.pop();
          break;
        }
        used.add(best);
      }
      if (run.length < 2) {
        used.delete(s);
        continue;
      }
      const f = run[0],
        l = run[run.length - 1],
        cf = mid(f),
        span = mid(l) - cf,
        a0 = A(f)[0],
        a1 = A(l)[1];
      const at = (e, a) => B(f)[e] + ((B(l)[e] - B(f)[e]) / span) * (a - cf);
      const c = [
        [a0, at(0, a0)],
        [a1, at(0, a1)],
        [a1, at(1, a1)],
        [a0, at(1, a0)],
      ];
      // and the quad covers the strips (within 8 %): no long thin wedge out past them
      const sum = run.reduce((t, r) => t + (A(r)[1] - A(r)[0]) * (B(r)[1] - B(r)[0]), 0);
      if (
        c[3][1] - c[0][1] < 0.05 ||
        c[2][1] - c[1][1] < 0.05 ||
        Math.abs(Math.abs(ringArea(c)) - sum) > 0.08 * sum + 0.01
      ) {
        for (const r of run) used.delete(r);
        continue;
      }
      // [thin, long] -> [x, z]; rows (ax 1) flip the winding back
      quads.push(ax === 0 ? c : c.map(([a, b]) => [b, a]).reverse());
    }
  }
  return { quads, rest: rects.filter((r) => !used.has(r)) };
}

/** clip a ring (any shape) to a convex polygon window (Sutherland-Hodgman; either winding) */
export function clipConvex(ring, win) {
  const sg = ringArea(win) > 0 ? 1 : -1;
  let pts = ring;
  for (let i = 0; i < win.length; i++) {
    const a = win[i],
      b = win[(i + 1) % win.length],
      side = (p) => sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const out = [];
    for (let j = 0; j < pts.length; j++) {
      const p = pts[j],
        q = pts[(j + 1) % pts.length],
        sp = side(p),
        sq = side(q);
      if (sp >= 0) out.push(p);
      if (sp >= 0 !== sq >= 0) {
        const t = sp / (sp - sq);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    pts = out;
    if (pts.length < 3) return [];
  }
  return pts;
}

/**
 * Largest axis-aligned rect inside the union of `rs` (a room drawn as many rects: a diagonal wing rasterised into
 * strips, a room split at a jog). Exact over the grid of the rects' own edges: cells are filled by range, then the
 * largest rectangle under each row's histogram (real-valued widths and heights).
 */
export function maxRectUnion(rs) {
  const q = (v) => Math.round(v * 1000) / 1000;
  const xs = [...new Set(rs.flatMap((r) => [q(r[0]), q(r[2])]))].sort((a, b) => a - b),
    zs = [...new Set(rs.flatMap((r) => [q(r[1]), q(r[3])]))].sort((a, b) => a - b);
  const nx = xs.length - 1,
    nz = zs.length - 1;
  if (nx < 1 || nz < 1) return null;
  const ix = new Map(xs.map((v, i) => [v, i])),
    iz = new Map(zs.map((v, i) => [v, i]));
  const fill = new Uint8Array(nx * nz);
  for (const r of rs) {
    const i0 = ix.get(q(r[0])),
      i1 = ix.get(q(r[2])),
      j0 = iz.get(q(r[1])),
      j1 = iz.get(q(r[3]));
    for (let j = j0; j < j1; j++) fill.fill(1, j * nx + i0, j * nx + i1);
  }
  const h = new Float64Array(nx);
  let best = 0,
    out = null;
  for (let j = 0; j < nz; j++) {
    const dz = zs[j + 1] - zs[j];
    for (let i = 0; i < nx; i++) h[i] = fill[j * nx + i] ? h[i] + dz : 0;
    // histogram: stack of [start index, height]
    const st = [];
    for (let i = 0; i <= nx; i++) {
      const hi = i < nx ? h[i] : 0;
      let start = i;
      while (st.length && st[st.length - 1][1] >= hi) {
        const [s0, hs] = st.pop();
        const a = (xs[i] - xs[s0]) * hs;
        if (a > best) {
          best = a;
          out = [xs[s0], zs[j + 1] - hs, xs[i], zs[j + 1]];
        }
        start = s0;
      }
      if (hi > 0) st.push([start, hi]);
    }
  }
  return out;
}

/**
 * Boundary of the union of `rs` as maximal axis-aligned edges, each { a: [x, z], u, n, len } with n pointing into the
 * union (the segment frame plan.js faces use). Exact over the grid of the rects' own edges, as maxRectUnion.
 */
export function unionEdges(rs) {
  const q = (v) => Math.round(v * 1000) / 1000;
  const xs = [...new Set(rs.flatMap((r) => [q(r[0]), q(r[2])]))].sort((a, b) => a - b),
    zs = [...new Set(rs.flatMap((r) => [q(r[1]), q(r[3])]))].sort((a, b) => a - b);
  const nx = xs.length - 1,
    nz = zs.length - 1;
  if (nx < 1 || nz < 1) return [];
  const ix = new Map(xs.map((v, i) => [v, i])),
    iz = new Map(zs.map((v, i) => [v, i]));
  const fill = new Uint8Array(nx * nz);
  for (const r of rs) {
    const i0 = ix.get(q(r[0])),
      i1 = ix.get(q(r[2]));
    for (let j = iz.get(q(r[1])); j < iz.get(q(r[3])); j++) fill.fill(1, j * nx + i0, j * nx + i1);
  }
  const on = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && fill[j * nx + i] === 1;
  const out = [];
  // ax 0: edges along x at z = zs[j] (cells j - 1 / j); ax 1: along z at x = xs[i]
  for (const ax of [0, 1]) {
    const nA = ax ? nz : nx,
      nB = ax ? nx : nz,
      A = ax ? zs : xs,
      Bv = ax ? xs : zs;
    for (let b = 0; b <= nB; b++) {
      let run = null;
      const flush = () => {
        if (!run?.side) return;
        const len = A[run.k1] - A[run.k0];
        out.push(
          ax
            ? { a: [Bv[b], A[run.k0]], u: [0, 1], n: [run.side, 0], len }
            : { a: [A[run.k0], Bv[b]], u: [1, 0], n: [0, run.side], len },
        );
      };
      for (let k = 0; k < nA; k++) {
        const lo = ax ? on(b - 1, k) : on(k, b - 1),
          hi = ax ? on(b, k) : on(k, b),
          side = lo === hi ? 0 : hi ? 1 : -1;
        if (run && run.side === side) run.k1 = k + 1;
        else {
          flush();
          run = { k0: k, k1: k + 1, side };
        }
      }
      flush();
    }
  }
  return out;
}
