// Small 2D geometry + raster helpers for the plan extractor (node only, no deps).

/** unsigned shoelace area of a ring [[x,y]..] */
export function polyArea(p) {
  let a = 0;
  for (let i = 0, n = p.length; i < n; i++) {
    const q = p[i],
      r = p[(i + 1) % n];
    a += q[0] * r[1] - r[0] * q[1];
  }
  return Math.abs(a) / 2;
}

/** even-odd point in ring */
export function inPoly(x, y, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i],
      [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function bbox(pts) {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1 };
}

export function centroid(ring) {
  let a = 0,
    cx = 0,
    cy = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const [x0, y0] = ring[i],
      [x1, y1] = ring[(i + 1) % n],
      c = x0 * y1 - x1 * y0;
    a += c;
    cx += (x0 + x1) * c;
    cy += (y0 + y1) * c;
  }
  if (Math.abs(a) < 1e-9) {
    const b = bbox(ring);
    return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
  }
  return [cx / (3 * a), cy / (3 * a)];
}

/** distance from point to segment */
export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay,
    l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** distance from point to a ring's boundary */
export function ringDist(x, y, ring) {
  let d = Infinity;
  for (let i = 0, n = ring.length; i < n; i++) {
    const a = ring[i],
      b = ring[(i + 1) % n];
    d = Math.min(d, segDist(x, y, a[0], a[1], b[0], b[1]));
  }
  return d;
}

/** a cell raster over [x0, x0 + nx*res) x [y0, y0 + ny*res); cell (i, j) centre = (x0 + (i+.5) res, y0 + (j+.5) res) */
export class Grid {
  constructor(x0, y0, x1, y1, res, Arr = Int32Array) {
    this.res = res;
    this.x0 = x0;
    this.y0 = y0;
    this.nx = Math.max(1, Math.ceil((x1 - x0) / res));
    this.ny = Math.max(1, Math.ceil((y1 - y0) / res));
    this.a = new Arr(this.nx * this.ny);
  }
  cx(i) {
    return this.x0 + (i + 0.5) * this.res;
  }
  cy(j) {
    return this.y0 + (j + 0.5) * this.res;
  }
  ix(x) {
    return Math.floor((x - this.x0) / this.res);
  }
  iy(y) {
    return Math.floor((y - this.y0) / this.res);
  }
  ok(i, j) {
    return i >= 0 && j >= 0 && i < this.nx && j < this.ny;
  }
  get(i, j) {
    return this.ok(i, j) ? this.a[j * this.nx + i] : undefined;
  }
  set(i, j, v) {
    if (this.ok(i, j)) this.a[j * this.nx + i] = v;
  }
  at(x, y) {
    return this.get(this.ix(x), this.iy(y));
  }
  fill(v) {
    this.a.fill(v);
    return this;
  }
  /** scanline-fill ring: f(i, j) for every cell whose centre is inside */
  scan(ring, f) {
    const b = bbox(ring),
      j0 = Math.max(0, this.iy(b.y0)),
      j1 = Math.min(this.ny - 1, this.iy(b.y1));
    for (let j = j0; j <= j1; j++) {
      const y = this.cy(j),
        xs = [];
      for (let k = 0, n = ring.length; k < n; k++) {
        const [ax, ay] = ring[k],
          [bx, by] = ring[(k + 1) % n];
        if (ay > y !== by > y) xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil((xs[k] - this.x0) / this.res - 0.5)),
          i1 = Math.min(this.nx - 1, Math.floor((xs[k + 1] - this.x0) / this.res - 0.5));
        for (let i = i0; i <= i1; i++) f(i, j);
      }
    }
  }
  /** cells along a segment (supersampled at res/3) */
  line(ax, ay, bx, by, f) {
    const n = Math.max(1, Math.ceil((Math.hypot(bx - ax, by - ay) / this.res) * 3)),
      seen = new Set();
    for (let k = 0; k <= n; k++) {
      const t = k / n,
        i = this.ix(ax + (bx - ax) * t),
        j = this.iy(ay + (by - ay) * t),
        key = j * this.nx + i;
      if (!this.ok(i, j) || seen.has(key)) continue;
      seen.add(key);
      f(i, j);
    }
  }
}

/** chamfer distance (metres) of every cell to the nearest cell where src(i, j) is true */
export function distanceTo(G, src) {
  const D = new Float32Array(G.nx * G.ny),
    r = G.res,
    r2 = r * Math.SQRT2;
  for (let j = 0; j < G.ny; j++)
    for (let i = 0; i < G.nx; i++) D[j * G.nx + i] = src(i, j) ? 0 : 1e9;
  const nx = G.nx;
  for (let j = 0; j < G.ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      let d = D[k];
      if (i > 0) d = Math.min(d, D[k - 1] + r);
      if (j > 0) {
        d = Math.min(d, D[k - nx] + r);
        if (i > 0) d = Math.min(d, D[k - nx - 1] + r2);
        if (i + 1 < nx) d = Math.min(d, D[k - nx + 1] + r2);
      }
      D[k] = d;
    }
  for (let j = G.ny - 1; j >= 0; j--)
    for (let i = nx - 1; i >= 0; i--) {
      const k = j * nx + i;
      let d = D[k];
      if (i + 1 < nx) d = Math.min(d, D[k + 1] + r);
      if (j + 1 < G.ny) {
        d = Math.min(d, D[k + nx] + r);
        if (i + 1 < nx) d = Math.min(d, D[k + nx + 1] + r2);
        if (i > 0) d = Math.min(d, D[k + nx - 1] + r2);
      }
      D[k] = d;
    }
  return D;
}

/**
 * greedy maximal-rectangle cover of the cells where pred(i, j): scan rows, extend each run down while the whole run stays
 * set. Returns cell rects [{ i0, j0, i1, j1 }] (inclusive).
 */
export function greedyRects(G, pred) {
  const used = new Uint8Array(G.nx * G.ny),
    out = [];
  const on = (i, j) => !used[j * G.nx + i] && pred(i, j);
  for (let j = 0; j < G.ny; j++)
    for (let i = 0; i < G.nx; i++) {
      if (!on(i, j)) continue;
      let i1 = i;
      while (i1 + 1 < G.nx && on(i1 + 1, j)) i1++;
      let j1 = j;
      for (;;) {
        const jn = j1 + 1;
        if (jn >= G.ny) break;
        let all = true;
        for (let k = i; k <= i1; k++)
          if (!on(k, jn)) {
            all = false;
            break;
          }
        if (!all) break;
        j1 = jn;
      }
      for (let jj = j; jj <= j1; jj++) for (let k = i; k <= i1; k++) used[jj * G.nx + k] = 1;
      out.push({ i0: i, j0: j, i1, j1 });
    }
  return out;
}

/**
 * Largest axis-aligned rectangle of cells where pred(i, j) (histogram method), within the optional cell bbox
 * {i0, j0, i1, j1}. Returns {i0, j0, i1, j1} or null.
 */
export function maxRect(G, pred, bb = { i0: 0, j0: 0, i1: G.nx - 1, j1: G.ny - 1 }) {
  const w = bb.i1 - bb.i0 + 1,
    hgt = new Int32Array(w);
  let best = null,
    area = 0;
  for (let j = bb.j0; j <= bb.j1; j++) {
    for (let k = 0; k < w; k++) hgt[k] = pred(bb.i0 + k, j) ? hgt[k] + 1 : 0;
    const st = [];
    for (let k = 0; k <= w; k++) {
      const hk = k < w ? hgt[k] : 0;
      while (st.length && hgt[st[st.length - 1]] >= hk) {
        const top = st.pop(),
          ht = hgt[top],
          left = st.length ? st[st.length - 1] + 1 : 0,
          a = ht * (k - left);
        if (ht && a > area) {
          area = a;
          best = { i0: bb.i0 + left, j0: j - ht + 1, i1: bb.i0 + k - 1, j1: j };
        }
      }
      st.push(k);
    }
  }
  return best;
}

/**
 * Overlapping rectangle COVER of the cells where pred(i, j): every rect starts at a cell no earlier rect covers and grows
 * over any pred cell (covered or not), trying rows-first and columns-first and keeping the larger. Far fewer rects than
 * the exact partition on jagged raster walls (fewer colliders and boxes); overlaps are harmless for both.
 */
export function coverRects(G, pred) {
  const cov = new Uint8Array(G.nx * G.ny),
    out = [];
  const grow = (i, j, rowsFirst) => {
    let i1 = i,
      j1 = j;
    if (rowsFirst) {
      while (i1 + 1 < G.nx && pred(i1 + 1, j)) i1++;
      for (;;) {
        const jn = j1 + 1;
        if (jn >= G.ny) break;
        let ok = true;
        for (let k = i; k <= i1; k++)
          if (!pred(k, jn)) {
            ok = false;
            break;
          }
        if (!ok) break;
        j1 = jn;
      }
    } else {
      while (j1 + 1 < G.ny && pred(i, j1 + 1)) j1++;
      for (;;) {
        const im = i1 + 1;
        if (im >= G.nx) break;
        let ok = true;
        for (let k = j; k <= j1; k++)
          if (!pred(im, k)) {
            ok = false;
            break;
          }
        if (!ok) break;
        i1 = im;
      }
    }
    // grow back up / left too (the start cell is the first uncovered one in scan order, not a corner)
    let i0 = i,
      j0 = j;
    for (;;) {
      if (j0 - 1 < 0) break;
      let ok = true;
      for (let k = i0; k <= i1; k++)
        if (!pred(k, j0 - 1)) {
          ok = false;
          break;
        }
      if (!ok) break;
      j0--;
    }
    for (;;) {
      if (i0 - 1 < 0) break;
      let ok = true;
      for (let k = j0; k <= j1; k++)
        if (!pred(i0 - 1, k)) {
          ok = false;
          break;
        }
      if (!ok) break;
      i0--;
    }
    return { i0, j0, i1, j1, a: (i1 - i0 + 1) * (j1 - j0 + 1) };
  };
  for (let j = 0; j < G.ny; j++)
    for (let i = 0; i < G.nx; i++) {
      if (cov[j * G.nx + i] || !pred(i, j)) continue;
      const a = grow(i, j, true),
        b = grow(i, j, false),
        r = b.a > a.a ? b : a;
      for (let jj = r.j0; jj <= r.j1; jj++)
        for (let k = r.i0; k <= r.i1; k++) cov[jj * G.nx + k] = 1;
      out.push({ i0: r.i0, j0: r.j0, i1: r.i1, j1: r.j1 });
    }
  return out;
}

/** cell rect -> metric rect { x0, z0, x1, z1 } */
export const cellRect = (G, r) => ({
  x0: G.x0 + r.i0 * G.res,
  z0: G.y0 + r.j0 * G.res,
  x1: G.x0 + (r.i1 + 1) * G.res,
  z1: G.y0 + (r.j1 + 1) * G.res,
});

/** 4-connected components of cells where pred(i, j); returns Int32Array labels (-1 = off) and the count */
export function components(G, pred) {
  const L = new Int32Array(G.nx * G.ny).fill(-1);
  let n = 0;
  for (let j = 0; j < G.ny; j++)
    for (let i = 0; i < G.nx; i++) {
      if (L[j * G.nx + i] >= 0 || !pred(i, j)) continue;
      const st = [[i, j]];
      L[j * G.nx + i] = n;
      while (st.length) {
        const [a, b] = st.pop();
        for (const [c, d] of [
          [a + 1, b],
          [a - 1, b],
          [a, b + 1],
          [a, b - 1],
        ]) {
          if (!G.ok(c, d) || L[d * G.nx + c] >= 0 || !pred(c, d)) continue;
          L[d * G.nx + c] = n;
          st.push([c, d]);
        }
      }
      n++;
    }
  return { L, n };
}

export const round = (v, q = 0.05) => Math.round(Math.round(v / q) * q * 1000) / 1000;
export const r2 = (v) => Math.round(v * 100) / 100;

/** Douglas-Peucker on an open polyline (endpoints kept) */
export function simplify(pts, eps) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    let best = -1,
      dm = eps;
    for (let k = a + 1; k < b; k++) {
      const d = segDist(pts[k][0], pts[k][1], pts[a][0], pts[a][1], pts[b][0], pts[b][1]);
      if (d > dm) {
        dm = d;
        best = k;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      st.push([a, best], [best, b]);
    }
  }
  return pts.filter((_, k) => keep[k]);
}

/**
 * Visible outline of the wall cells: the cell sides between a wall cell and a space cell, chained into polylines with
 * the wall on the LEFT of travel (local [x, z]: left of direction u is [-u[1], u[0]], the face normal into the space is
 * [u[1], -u[0]]) and simplified (Douglas-Peucker, eps m). Raster stair-steps on diagonal walls collapse into one
 * straight face. Closed loops repeat their first point at the end; open chains end where a wall meets a non-space cell
 * (the exterior skin band). Metres, rounded to 0.01.
 */
export function wallOutlines(G, isWall, isSpace, eps = 0.09) {
  const key = (i, j) => j * (G.nx + 1) + i;
  const out = new Map(); // start vertex -> [end vertex ...]
  const indeg = new Map();
  const add = (a, b) => {
    const ka = key(...a);
    if (!out.has(ka)) out.set(ka, []);
    out.get(ka).push(b);
    const kb = key(...b);
    indeg.set(kb, (indeg.get(kb) || 0) + 1);
  };
  let n = 0;
  for (let j = 0; j < G.ny; j++)
    for (let i = 0; i < G.nx; i++) {
      if (!isWall(i, j)) continue;
      if (G.ok(i + 1, j) && isSpace(i + 1, j)) {
        add([i + 1, j], [i + 1, j + 1]);
        n++;
      }
      if (G.ok(i - 1, j) && isSpace(i - 1, j)) {
        add([i, j + 1], [i, j]);
        n++;
      }
      if (G.ok(i, j + 1) && isSpace(i, j + 1)) {
        add([i + 1, j + 1], [i, j + 1]);
        n++;
      }
      if (G.ok(i, j - 1) && isSpace(i, j - 1)) {
        add([i, j], [i + 1, j]);
        n++;
      }
    }
  const take = (k) => {
    const l = out.get(k);
    if (!l?.length) return null;
    return l.pop();
  };
  const P = (v) => [
    Math.round((G.x0 + v[0] * G.res) * 100) / 100,
    Math.round((G.y0 + v[1] * G.res) * 100) / 100,
  ];
  const walk = (start) => {
    const chain = [start];
    let v = start;
    for (;;) {
      const w = take(key(...v));
      if (!w) break;
      chain.push(w);
      v = w;
      if (w[0] === start[0] && w[1] === start[1] && !out.get(key(...w))?.length) break;
    }
    return chain;
  };
  const lines = [];
  // open chains first (start where more sides leave a vertex than arrive), then the closed loops
  for (const [k, l] of out) {
    const d = l.length - (indeg.get(k) || 0);
    for (let c = 0; c < d; c++) {
      const i = k % (G.nx + 1),
        j = (k / (G.nx + 1)) | 0;
      const ch = walk([i, j]);
      if (ch.length > 1) lines.push(ch);
    }
  }
  for (const [k, l] of out)
    while (l.length) {
      const i = k % (G.nx + 1),
        j = (k / (G.nx + 1)) | 0;
      const ch = walk([i, j]);
      if (ch.length > 1) lines.push(ch);
    }
  // corners only (direction changes); a corner next to a straight run of LONG+ cells is an anchor: Douglas-Peucker works
  // between anchors, so real walls keep their exact corners and only the short raster steps of slanted walls collapse
  const corners = (ch) => {
    const c = [ch[0]];
    for (let k = 1; k + 1 < ch.length; k++) {
      const d0 = [ch[k][0] - ch[k - 1][0], ch[k][1] - ch[k - 1][1]],
        d1 = [ch[k + 1][0] - ch[k][0], ch[k + 1][1] - ch[k][1]];
      if (d0[0] !== d1[0] || d0[1] !== d1[1]) c.push(ch[k]);
    }
    c.push(ch[ch.length - 1]);
    return c;
  };
  const LONG = 6;
  const run = (a, b) => Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
  const res = [];
  for (const raw of lines) {
    const closed =
      raw.length > 2 &&
      raw[0][0] === raw[raw.length - 1][0] &&
      raw[0][1] === raw[raw.length - 1][1];
    let ch = corners(raw);
    const n = ch.length;
    const anchor = ch.map(
      (v, k) =>
        (!closed && (k === 0 || k === n - 1)) ||
        (k > 0 && run(ch[k - 1], v) >= LONG) ||
        (k + 1 < n && run(v, ch[k + 1]) >= LONG) ||
        (closed &&
          (k === 0 || k === n - 1) &&
          (run(ch[0], ch[1]) >= LONG || run(ch[n - 2], ch[n - 1]) >= LONG)),
    );
    if (closed && anchor.some(Boolean) && !anchor[0]) {
      // rotate the loop to start on an anchor
      const f = anchor.indexOf(true);
      ch = [...ch.slice(f, n - 1), ...ch.slice(0, f + 1)];
      anchor.splice(0, n, ...ch.map((_, k) => k === 0 || k === n - 1 || anchor[(k + f) % (n - 1)]));
    }
    const pts = ch.map(P);
    let s;
    if (anchor.some(Boolean) && (anchor[0] || !closed)) {
      s = [pts[0]];
      let a = 0;
      for (let k = 1; k < n; k++)
        if (anchor[k] || k === n - 1) {
          s.push(...simplify(pts.slice(a, k + 1), eps).slice(1));
          a = k;
        }
      if (closed && s.length < 4) continue;
    } else if (closed) {
      // split at the vertex farthest from the first, simplify both halves
      let f = 0,
        dm = -1;
      for (let k = 1; k < pts.length - 1; k++) {
        const d = (pts[k][0] - pts[0][0]) ** 2 + (pts[k][1] - pts[0][1]) ** 2;
        if (d > dm) {
          dm = d;
          f = k;
        }
      }
      s = [...simplify(pts.slice(0, f + 1), eps).slice(0, -1), ...simplify(pts.slice(f), eps)];
      if (s.length < 4) continue; // a speck: three points or fewer around a loop
    } else s = simplify(pts, eps);
    res.push(s);
  }
  return { lines: res, sides: n };
}
