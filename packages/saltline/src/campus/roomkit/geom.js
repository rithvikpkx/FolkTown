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
