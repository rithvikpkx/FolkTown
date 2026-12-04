// Corrections from the audited squares (audit.mjs writes them, page.js says what the records mean).
//
//   node tools/collision-audit/fixes.mjs <audit dir> [--out <collision-fixes.json>] [--list]
//
// For every collider the audit found standing where nothing is drawn:
//   drop    nothing is drawn above it either
//   raise   something is drawn above head height (a canopy, the underside of a grandstand): its base goes up to there
//   and, for the part of it that still has drawn geometry behind it, shapes take its place ("kept"), as high as what
//   is drawn: a bench under a 4.5 m block becomes a bench-high one. What is low is as high as the firm things there (a
//   kerb, a seat wall, a hedge): a bed of grasses is as high as its kerb, so it can be stepped on and jumped over
// For every drawn wall cell that no collider blocks: shapes fitted to runs of cells ("wall").
// A shape is a box, or a prism over a traced outline: a diagonal fence is one collider and not a staircase of them.
//
// The file this writes is read by packages/saltline/src/campus/hifi/collision-fixes.js. Lengths are in centimetres.
// review.json (next to this file) names colliders that stay as they are whatever the audit says.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const CELL = 0.25;
const HEIGHT = 1.8;
const FIRM_NONE = -100000; // page.js: nothing firm is drawn at a kept cell
const OVER = 0.5; // page.js: a collider this far over the low firm thing it stands on is too high for it
const SPAN = 1048576; // cells: the map is well inside +-524 288 cells of the origin
export const key = (x, z) => (x + SPAN / 2) * SPAN + (z + SPAN / 2);
export const unkey = (k) => [Math.floor(k / SPAN) - SPAN / 2, (k % SPAN) - SPAN / 2];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** greedy rectangles over cells: [[x0, z0, x1, z1]] in cells, x1 and z1 exclusive */
export function rects(cells) {
  const left = new Set(cells.map((c) => key(c.x, c.z)));
  const out = [];
  for (const c of cells.slice().sort((a, b) => a.z - b.z || a.x - b.x)) {
    if (!left.has(key(c.x, c.z))) continue;
    let x1 = c.x;
    while (left.has(key(x1 + 1, c.z))) x1++;
    let z1 = c.z;
    for (;;) {
      let ok = true;
      for (let x = c.x; x <= x1; x++) if (!left.has(key(x, z1 + 1))) { ok = false; break; }
      if (!ok) break;
      z1++;
    }
    for (let z = c.z; z <= z1; z++) for (let x = c.x; x <= x1; x++) left.delete(key(x, z));
    out.push([c.x, c.z, x1 + 1, z1 + 1]);
  }
  return out;
}

/** groups of cells that touch, corners included (or along a side only): Map(key -> cell) -> [[cell]] */
export function components(cells, sidesOnly = false) {
  const seen = new Set(), out = [];
  for (const [k0, c0] of cells) {
    if (seen.has(k0)) continue;
    seen.add(k0);
    const comp = [c0];
    for (let h = 0; h < comp.length; h++) {
      const c = comp[h];
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dz) || (sidesOnly && dx && dz)) continue;
        const k = key(c.x + dx, c.z + dz);
        if (seen.has(k)) continue;
        const n = cells.get(k);
        if (n) { seen.add(k); comp.push(n); }
      }
    }
    out.push(comp);
  }
  return out;
}

/** the cells a group encloses (a parked car is a ring of wall cells: its middle has to be solid too); [] past the limits */
export function holes(comp, maxSide = 64, maxCells = 640) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const c of comp) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); z0 = Math.min(z0, c.z); z1 = Math.max(z1, c.z); }
  const w = x1 - x0 + 3, h = z1 - z0 + 3;
  if (w - 2 > maxSide || h - 2 > maxSide || comp.length < 8) return [];
  const g = new Uint8Array(w * h); // 1 wall, 2 reached from outside
  for (const c of comp) g[(c.z - z0 + 1) * w + (c.x - x0 + 1)] = 1;
  const q = [0];
  g[0] = 2;
  for (let i = 0; i < q.length; i++) {
    const p = q[i], px = p % w, pz = (p - px) / w;
    for (const [dx, dz] of SIDES) {
      const nx = px + dx, nz = pz + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const n = nz * w + nx;
      if (!g[n]) { g[n] = 2; q.push(n); }
    }
  }
  const out = [];
  for (let i = 0; i < g.length; i++) if (!g[i]) out.push({ x: (i % w) + x0 - 1, z: Math.floor(i / w) + z0 - 1 });
  return out.length <= maxCells ? out : [];
}

const tightBox = (cells) => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, tight = true;
  for (const c of cells) {
    if (!c.ext) { tight = false; break; }
    x0 = Math.min(x0, c.ext[0]); x1 = Math.max(x1, c.ext[1]); z0 = Math.min(z0, c.ext[2]); z1 = Math.max(z1, c.ext[3]);
  }
  if (!tight) {
    x0 = z0 = Infinity; x1 = z1 = -Infinity;
    for (const c of cells) { x0 = Math.min(x0, c.x * CELL); x1 = Math.max(x1, (c.x + 1) * CELL); z0 = Math.min(z0, c.z * CELL); z1 = Math.max(z1, (c.z + 1) * CELL); }
  }
  if (x1 - x0 < 0.2) { const m = (x0 + x1) / 2; x0 = m - 0.1; x1 = m + 0.1; }
  if (z1 - z0 < 0.2) { const m = (z0 + z1) / 2; z0 = m - 0.1; z1 = m + 0.1; }
  return [x0, z0, x1, z1];
};
const boxes = (cells) => rects(cells).map(([a, b, c, d]) => tightBox(cells.filter((q) => q.x >= a && q.x < c && q.z >= b && q.z < d)));

/**
 * The outline of a group of cells that touch along their sides and enclose nothing: the corners where it turns, in
 * cells, going round once ([[x, z]]). Where two of its cells touch at a corner only, the outline passes there twice.
 */
export function outline(cells) {
  const S = new Set(cells.map((c) => key(c.x, c.z)));
  // the sides with nothing beyond them, each from its start to its end going clockwise (on screen: x right, z down)
  const from = new Map();
  const edge = (ax, az, bx, bz) => { const k = key(ax, az); let a = from.get(k); if (!a) from.set(k, (a = [])); a.push([bx, bz]); };
  let start = null;
  for (const { x, z } of cells) {
    if (!S.has(key(x, z - 1))) { edge(x, z, x + 1, z); if (!start || z < start[1] || (z === start[1] && x < start[0])) start = [x, z]; }
    if (!S.has(key(x + 1, z))) edge(x + 1, z, x + 1, z + 1);
    if (!S.has(key(x, z + 1))) edge(x + 1, z + 1, x, z + 1);
    if (!S.has(key(x - 1, z))) edge(x, z + 1, x, z);
  }
  const out = [];
  let [px, pz] = start, dx = 1, dz = 0;
  for (let guard = 0; guard < 8 * cells.length + 8; guard++) {
    const next = from.get(key(px, pz));
    // at a corner shared by two cells: the turn that stays with the cell this side belongs to (right, then on, then left)
    let pick = -1, rank = 9;
    next.forEach(([bx, bz], i) => {
      const ex = bx - px, ez = bz - pz, r = ex === -dz && ez === dx ? 0 : ex === dx && ez === dz ? 1 : 2;
      if (r < rank) { rank = r; pick = i; }
    });
    const [bx, bz] = next.splice(pick, 1)[0];
    if (bx - px !== dx || bz - pz !== dz || !out.length) out.push([px, pz]);
    dx = bx - px; dz = bz - pz; px = bx; pz = bz;
    if (px === start[0] && pz === start[1]) break;
  }
  return out;
}

/** a closed outline with fewer corners: none further than `tol` from the line that replaces it (Douglas-Peucker) */
export function simplify(poly, tol) {
  const n = poly.length;
  if (n <= 4) return poly;
  // two anchors: the first corner and the one furthest from it
  let far = 0, best = -1;
  for (let i = 1; i < n; i++) { const d = (poly[i][0] - poly[0][0]) ** 2 + (poly[i][1] - poly[0][1]) ** 2; if (d > best) { best = d; far = i; } }
  const keep = new Uint8Array(n);
  keep[0] = keep[far] = 1;
  const stack = [[0, far], [far, n]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, az] = poly[a], [bx, bz] = poly[b % n], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    let worst = -1, at = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((poly[i][0] - ax) * dz - (poly[i][1] - az) * dx) / l; if (d > worst) { worst = d; at = i; } }
    if (worst > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return poly.filter((_, i) => keep[i]);
}

const areaOf = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x, z] = p[i], [nx, nz] = p[(i + 1) % p.length]; a += x * nz - nx * z; } return Math.abs(a) / 2; };
const crosses = (p) => {
  const n = p.length, side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const a = p[i], b = p[(i + 1) % n], c = p[j], d = p[(j + 1) % n];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  }
  return false;
};

/**
 * Cells -> shapes that cover them, in metres: [x0, z0, x1, z1] boxes and prisms [x0, z0, x1, z1, x2, z2, ...] of three
 * corners or more.
 *   A run that is nearly a rectangle, along the axes or along its own long axis (a diagonal fence), is one box or one
 *   four-cornered prism.
 *   Anything else is traced: its outline, with the staircase of the cells smoothed away, is one prism. A ring is cut
 *   in two first (a prism has no hole), unless what it encloses is small (a parked car) or `loose` is set.
 * `loose` is for what is left of a collider that was solid there anyway: a small box may be 60% full, and whatever a
 * ring encloses is filled.
 */
export function fit(cells, loose = false, depth = 0) {
  const n = cells.length;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, sx = 0, sz = 0;
  for (const c of cells) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); z0 = Math.min(z0, c.z); z1 = Math.max(z1, c.z); sx += c.x; sz += c.z; }
  const w = x1 - x0 + 1, h = z1 - z0 + 1;
  // nearly a rectangle: what the box covers beyond the cells is small beside them and small in itself (half a square
  // metre, three times that when loose), so a notch the audit opened in a building is not closed again
  const nearly = (boxCells) => n >= (loose ? 0.6 : 0.88) * boxCells && boxCells - n <= (loose ? 24 : 8);
  if (n <= 2 || nearly(w * h)) return [tightBox(cells)];
  const mx = sx / n, mz = sz / n;
  let cxx = 0, czz = 0, cxz = 0;
  for (const c of cells) { const dx = c.x - mx, dz = c.z - mz; cxx += dx * dx; czz += dz * dz; cxz += dx * dz; }
  const th = 0.5 * Math.atan2(2 * cxz, cxx - czz), ux = Math.cos(th), uz = Math.sin(th);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const c of cells) { const dx = c.x - mx, dz = c.z - mz, u = dx * ux + dz * uz, v = dz * ux - dx * uz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const thin = v1 - v0 <= 2; // half a metre across: a wall or a fence
  // along an axis: one box, as long as the box is no fatter than the run (a fence 100 m long and a degree off the
  // axis drifts 2 m sideways, and its bounding box would be a wall 2 m thick)
  if (thin && Math.min(w, h) <= 3) return [tightBox(cells)];
  if (thin || nearly((u1 - u0 + 1) * (v1 - v0 + 1))) {
    // centres of the cells; the drawn surface is somewhere inside each, so a thin run gets 0.1 m to either side
    const pv = thin && !loose ? 0.4 : 0.5, a0 = u0 - 0.5, a1 = u1 + 0.5, b0 = v0 - pv, b1 = v1 + pv;
    const at = (u, v) => [(mx + 0.5 + u * ux - v * uz) * CELL, (mz + 0.5 + u * uz + v * ux) * CELL];
    return [[...at(a0, b0), ...at(a1, b0), ...at(a1, b1), ...at(a0, b1)]];
  }
  // in two across the long axis, each half fitted again
  const halves = () => {
    const lo = [], hi = [];
    for (const c of cells) ((c.x - mx) * ux + (c.z - mz) * uz < 0 ? lo : hi).push(c);
    return !lo.length || !hi.length || depth >= 12 ? boxes(cells) : [...fit(lo, loose, depth + 1), ...fit(hi, loose, depth + 1)];
  };
  const parts = components(new Map(cells.map((c) => [key(c.x, c.z), c])), true);
  const out = [];
  for (const part of parts) {
    if (part.length <= 6) { out.push(...boxes(part)); continue; }
    if (parts.length > 1) { out.push(...fit(part, loose, depth + 1)); continue; }
    const inner = loose ? holes(part, Infinity, Infinity) : holes(part);
    if (!inner.length && !loose && holes(part, Infinity, Infinity).length) return halves(); // a ring too big to fill
    const whole = inner.length ? [...part, ...inner] : part;
    const poly = simplify(outline(whole), 0.6);
    const a = areaOf(poly);
    if (poly.length < 3 || poly.length > 64 || a < 0.7 * whole.length || a > 1.3 * whole.length + 8 || crosses(poly)) return halves();
    out.push(poly.flatMap(([x, z]) => [x * CELL, z * CELL]));
  }
  return out;
}

const median = (a) => a.slice().sort((p, q) => p - q)[Math.floor(a.length / 2)];
const cm = (v) => Math.round(v * 100);

/**
 * cols: [[org, x0, z0, x1, z1, y0, y1, poly | null]] (page.js colsOut), tiles: the squares, modules: the module names,
 * never: colliders (by where they came from, as in cols) that stay as they are.
 * Returns { fixes, stats, detail }: the file for the game, counts, and one line per changed collider for review.
 */
export function buildFixes(cols, tiles, modules, never = []) {
  const mods = new Set(modules), stay = new Set(never);
  const carve = new Map(), keep = new Map(), sky = new Map(), walls = new Map();
  const cellsOf = (m, k) => { let a = m.get(k); if (!a) m.set(k, (a = new Map())); return a; };
  let squares = 0;
  for (const t of tiles) {
    squares++;
    const ox = Math.round(t.x0 / CELL), oz = Math.round(t.z0 / CELL);
    for (let i = 0; i < t.carve.length; i += 4) cellsOf(carve, t.carve[i + 2]).set(key(ox + t.carve[i], oz + t.carve[i + 1]), t.carve[i + 3] === -32768 ? NaN : t.carve[i + 3] / 100);
    for (let i = 0; i < t.sky.length; i += 3) cellsOf(sky, t.sky[i + 2]).set(key(ox + t.sky[i], oz + t.sky[i + 1]), NaN);
    // keep: the top of what is drawn, the ground and, from keepN 6 on, the top of what is firm there (FIRM_NONE: nothing)
    const kn = t.keepN || 5;
    for (let i = 0; i < t.keep.length; i += kn) cellsOf(keep, t.keep[i + 2]).set(key(ox + t.keep[i], oz + t.keep[i + 1]), [t.keep[i + 3] / 100, t.keep[i + 4] / 100, kn < 6 ? undefined : t.keep[i + 5] === FIRM_NONE ? null : t.keep[i + 5] / 100]);
    for (const [c, r, f, top, ext, who, ks, ground] of t.wall) {
      const k = key(ox + c, oz + r);
      let a = walls.get(k);
      if (!a) walls.set(k, (a = []));
      a.push({ x: ox + c, z: oz + r, f: f / 100, top: top / 100, ext: ext && ext.map((v) => v / 100), who: (t.who && t.who[who]) || {}, ks, ground });
    }
  }
  const fixes = { version: 1, modules: {}, massing: { drop: [], raise: [] }, trees: { drop: [], add: [] }, world: { add: [] } };
  const stats = { squares, colliders: 0, dropped: 0, raised: 0, trimmed: 0, lowered: 0, untouched: 0, keptShapes: 0, keptPosts: 0, wallCells: 0, wallShapes: 0, trunks: 0, skippedPosts: 0 };
  const detail = [];
  const modOf = (name) => (fixes.modules[name] ||= { drop: [], raise: [], add: [] });
  // a shape with its heights and flags; flags: 1 metal, 4 wood (else concrete), 2 the bots' map takes it in
  const put = (owner, shapes, y0, y1, flags) => { for (const s of shapes) (mods.has(owner) ? modOf(owner).add : fixes.world.add).push([...s.map(cm), cm(y0), cm(y1), flags]); };

  // ---- colliders that stand where nothing is drawn
  const changed = new Map(); // k -> { base: number | null (raised to), kept: Set(key) }
  for (const k of new Set([...carve.keys(), ...keep.keys()])) {
    const c = cols[k];
    if (!c) continue;
    stats.colliders++;
    const [org, x0, z0, x1, z1, y0, y1] = c;
    const kind = org[0]; // m module, o massing, t tree
    if ((kind !== 'm' && kind !== 'o' && org !== 'tree') || stay.has(org)) { stats.untouched++; continue; }
    const reached = carve.get(k) || new Map(), kept = keep.get(k) || new Map(), open = sky.get(k) || new Map();
    const all = reached.size + kept.size + open.size, part = reached.size / Math.max(1, all);
    // it changes when the player gets somewhere new (more than a couple of cells at a corner), or when what is drawn
    // along it is low and it stands far over that (a bed behind a knee-high wall, a bench under a block twice its
    // height: you could not jump on it, or shoot over). Far: 1.5 m over what is drawn, or, where the square says what
    // is firm, half a metre over that
    const takes = reached.size >= 4 || (reached.size > 0 && part >= 0.5);
    let low = 0, drawn = 0;
    for (const [t, ground, firm] of kept.values()) if (t > 0) { drawn++; if (t <= ground + 2 && (firm === undefined ? y1 - t >= 1.5 : y1 - (firm ?? ground) >= OVER)) low++; }
    const lowers = !/:b\d+$/.test(org) && drawn >= 8 && low >= 0.5 * drawn; // not the boxes modules place by hand (steps, slabs)
    if (!takes && !(lowers && org !== 'tree')) { stats.untouched++; continue; }
    const cells = new Map([...open, ...reached]);
    if (!takes) stats.lowered++;
    if (org === 'tree') {
      if (part < 0.5) { stats.untouched++; continue; }
      fixes.trees.drop.push([cm((x0 + x1) / 2), cm((z0 + z1) / 2)]);
      changed.set(k, { base: null, kept: new Set() });
      stats.dropped++;
      detail.push({ what: 'drop', org, bb: [x0, z0, x1, z1], y: [y0, y1], carved: cells.size, kept: 0 });
      continue;
    }
    // what is drawn above the carved cells: when most of them have something, the collider keeps that part
    const us = [...reached.values()].filter((u) => !Number.isNaN(u));
    const over = us.length && us.length >= 0.6 * reached.size ? Math.min(median(us), y1 - 0.3) : null;
    const base = over !== null && over > y0 + 0.5 ? +over.toFixed(2) : null;
    // what stays near the ground: its cells that were not carved. Cells that touch are taken together and cut by
    // height: what is drawn low (2 m at most: a seat wall, a bench, a hedge) in bands of half a metre, each as high as
    // its highest cell, so a wall you can jump on or shoot over stays one; everything else keeps the collider's height.
    // What is low is as high as the firm things drawn there. Grasses, flowers and shrubs do not hold a body up or
    // back: a bed of them is as high as its kerb and its soil, and where nothing firm is drawn nothing stays (with
    // the grass's height the beds in front of WALC were blocks 1.5 m high that could not be jumped on)
    const keptCells = new Map();
    for (const [kk, [t, ground, firm]] of kept) {
      const [x, z] = unkey(kk), low = t !== 0 && t - ground <= 2 && (firm === undefined ? t < y1 - 1 : (firm ?? ground) < y1 - OVER);
      if (low && firm !== undefined && (firm === null || firm < ground + 0.05)) continue;
      const h = low && firm !== undefined ? Math.min(t, firm) : t;
      keptCells.set(kk, { x, z, t: h, band: low ? `low${Math.floor((h - ground) / 0.5)}` : 'full' });
    }
    const keptKeys = new Set();
    let shapes = 0;
    const owner = kind === 'm' ? org.split(':')[1] : 'world';
    for (const comp of components(keptCells)) {
      if (comp.length < 3) continue; // a cell or two left over at the rim
      // a sliver with nothing drawn in it (a line of cells along the collider's edge that the flood stopped short of,
      // nowhere three cells thick) would be an invisible wall of its own
      if (comp.every((q) => q.t === 0)) {
        const set = new Set(comp.map((q) => key(q.x, q.z)));
        if (!comp.some((q) => set.has(key(q.x + 1, q.z)) && set.has(key(q.x - 1, q.z)) && set.has(key(q.x, q.z + 1)) && set.has(key(q.x, q.z - 1)))) continue;
      }
      const bands = new Map();
      for (const q of comp) {
        let a = bands.get(q.band);
        if (!a) bands.set(q.band, (a = []));
        a.push(q);
      }
      for (const [band, all] of bands) {
        // a post that stands at its rim (a lamp beside a bed: a few cells that reach far up) would stay as a sliver as
        // high as the old block: a kept cell has the top of what is drawn in it and in the cells around it, so the
        // post shows inside the collider though it stands outside. Slivers under 0.3 m are not kept, and the drawn
        // walls below decide about their cells as they do anywhere else (a lamp stays walk-through, the trunk of a
        // tree gets a box of its own). What stands well inside (a trunk in a bed, a column) keeps its block
        let list = all;
        if (band === 'full' && all.some((q) => q.t !== 0)) {
          list = [];
          for (const part of components(new Map(all.map((q) => [key(q.x, q.z), q])))) {
            let px0 = Infinity, px1 = -Infinity, pz0 = Infinity, pz1 = -Infinity;
            for (const q of part) { px0 = Math.min(px0, q.x); px1 = Math.max(px1, q.x); pz0 = Math.min(pz0, q.z); pz1 = Math.max(pz1, q.z); }
            const thin = Math.min(Math.min((px1 + 1) * CELL, x1) - Math.max(px0 * CELL, x0), Math.min((pz1 + 1) * CELL, z1) - Math.max(pz0 * CELL, z0));
            if (px1 - px0 < 4 && pz1 - pz0 < 4 && thin < 0.3 && part.every((q) => q.t !== 0)) { stats.keptPosts += part.length; continue; }
            list.push(...part);
          }
          if (!list.length) continue;
        }
        for (const q of list) keptKeys.add(key(q.x, q.z));
        let top = y1;
        if (band !== 'full') { top = -Infinity; for (const q of list) top = Math.max(top, q.t); top = Math.min(y1, Math.ceil(top * 20) / 20); }
        const sh = fit(list, true).map((q) => (q.length === 4 ? [Math.max(q[0], x0), Math.max(q[1], z0), Math.min(q[2], x1), Math.min(q[3], z1)] : q)).filter((q) => q.length !== 4 || (q[2] - q[0] > 0.02 && q[3] - q[1] > 0.02));
        put(owner, sh, y0, base !== null ? Math.min(top, base) : top, 2);
        shapes += sh.length;
      }
    }
    stats.keptShapes += shapes;
    if (shapes) stats.trimmed++;
    const sig = [cm(x0), cm(z0), cm(x1), cm(z1), cm(y1)];
    if (kind === 'm') {
      const [, name, id] = org.split(':');
      const ref = [id[0], +id.slice(1), ...sig];
      if (base !== null) modOf(name).raise.push([...ref, cm(base)]);
      else modOf(name).drop.push(ref);
    } else if (base !== null) fixes.massing.raise.push([org.slice(2), ...sig, cm(base)]);
    else fixes.massing.drop.push([org.slice(2), ...sig]);
    if (base !== null) stats.raised++;
    else stats.dropped++;
    changed.set(k, { base, kept: keptKeys });
    detail.push({ what: base !== null ? 'raise' : 'drop', org, bb: [x0, z0, x1, z1], y: [y0, y1], to: base, carved: cells.size, kept: kept.size, shapes });
  }

  // ---- drawn walls: a collider unless one that stays is already there
  const need = new Map();
  for (const [kk, list] of walls) {
    for (const w of list) {
      let blocked = false;
      for (const k of w.ks) {
        const ch = changed.get(k);
        if (!ch || ch.kept.has(kk) || (ch.base !== null && ch.base < w.f + HEIGHT)) { blocked = true; break; }
      }
      if (blocked) continue;
      const prev = need.get(kk);
      if (!prev) need.set(kk, w);
      else if (Math.abs(prev.f - w.f) < 3) need.set(kk, { ...prev, f: Math.min(prev.f, w.f), top: Math.max(prev.top, w.top) });
    }
  }
  stats.wallCells = need.size;
  const byOwner = new Map();
  for (const [kk, w] of need) {
    const owner = mods.has(w.who.mod) ? w.who.mod : 'world';
    cellsOf(byOwner, owner).set(kk, w);
  }
  for (const [owner, set] of byOwner) {
    for (const comp of components(set)) {
      let base = Infinity, top = -Infinity, low = Infinity, metal = 0, wood = 0, ground = 0;
      let cx0 = Infinity, cz0 = Infinity, cx1 = -Infinity, cz1 = -Infinity;
      for (const w of comp) {
        base = Math.min(base, w.f); top = Math.max(top, w.top); low = Math.min(low, w.top);
        cx0 = Math.min(cx0, w.x); cx1 = Math.max(cx1, w.x); cz0 = Math.min(cz0, w.z); cz1 = Math.max(cz1, w.z);
        if (w.who.metal) metal++;
        else if (w.who.path === 'campus_trees') wood++; // the trunk of a tree that has no collider of its own
        if (w.ground) ground++;
      }
      // thin posts (a sign, a street lamp, a porch column: what fits in two cells by two, so under half a metre across
      // wherever it stands on the grid) stay walk-through: they would only snag the player. A tree's trunk blocks
      // however thin it is, as the trees with a collider of their own do
      if (cx1 - cx0 < 2 && cz1 - cz0 < 2 && wood * 2 <= comp.length) { stats.skippedPosts += comp.length; continue; }
      const trunk = wood * 2 > comp.length;
      if (trunk && owner === 'world') {
        // a trunk is one box, from under the roots to the top of its limbs, in a list of its own (there are tens of
        // thousands in the woods): the box of its cells in quarter metres, its base and height in tenths of a metre
        const y0 = Math.floor((base - 0.6) * 10);
        fixes.trees.add.push(cx0, cz0, cx1 - cx0 + 1, cz1 - cz0 + 1, y0, Math.ceil(top * 10) - y0);
        stats.trunks++;
        continue;
      }
      const fill = holes(comp).map((q) => ({ ...q, top, f: base }));
      // one height for the lot, unless it is a tall wall with a low one attached (a post or a column is too small for that)
      const groups = new Map();
      if (top - low <= 1.5 || comp.length <= 16) groups.set(top, [...comp, ...fill]);
      else {
        for (const w of [...comp, ...fill]) { const t = Math.min(top, Math.ceil(w.top)); let a = groups.get(t); if (!a) groups.set(t, (a = [])); a.push(w); }
      }
      for (const [t, list] of groups) {
        const sh = fit(list);
        let long = 0; // the longest side of a box, the longest reach of a prism
        for (const s of sh) {
          if (s.length === 4) long = Math.max(long, s[2] - s[0], s[3] - s[1]);
          else for (let i = 2; i < s.length; i += 2) long = Math.max(long, Math.hypot(s[i] - s[0], s[i + 1] - s[1]));
        }
        // the bots' map takes in what stands on the ground and is 2 m long; a bot that meets anything smaller is turned
        // aside by its own unsticking
        const flags = (metal * 2 > comp.length ? 1 : trunk ? 4 : 0) | (ground * 2 > comp.length && long >= 2 ? 2 : 0);
        put(owner, sh, +(base - 0.6).toFixed(2), Math.ceil(t * 4) / 4, flags);
        stats.wallShapes += sh.length;
      }
    }
  }
  return { fixes, stats, detail };
}

/** the squares of an audit directory */
export function* readTiles(dir) {
  for (const fn of readdirSync(dir)) if (/^t_-?\d+_-?\d+\.json$/.test(fn)) yield JSON.parse(readFileSync(`${dir}/${fn}`, 'utf8'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), dir = args.find((a) => !a.startsWith('--'));
  const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : null;
  if (!dir) { console.error('usage: node tools/collision-audit/fixes.mjs <audit dir> [--out file] [--list]'); process.exit(2); }
  const cols = JSON.parse(readFileSync(`${dir}/cols.json`, 'utf8')), init = JSON.parse(readFileSync(`${dir}/init.json`, 'utf8'));
  const review = JSON.parse(readFileSync(new URL('./review.json', import.meta.url), 'utf8'));
  const { fixes, stats, detail } = buildFixes(cols, readTiles(dir), init.modules.map((m) => m.name), review.never);
  console.log(JSON.stringify(stats));
  const per = Object.entries(fixes.modules).map(([n, m]) => [n, m.drop.length, m.raise.length, m.add.length]).sort((a, b) => b[3] + b[1] + b[2] - a[3] - a[1] - a[2]);
  console.log('by module (dropped, raised, added):', per.map((p) => `${p[0]} ${p[1]}/${p[2]}/${p[3]}`).join(', '));
  console.log('world added', fixes.world.add.length, 'massing dropped', fixes.massing.drop.length, 'raised', fixes.massing.raise.length, 'trees dropped', fixes.trees.drop.length, 'trunks added', fixes.trees.add.length / 6);
  if (args.includes('--list')) for (const d of detail.sort((a, b) => b.carved - a.carved)) console.log(d.what, d.org, 'box', d.bb.map((v) => v.toFixed(1)).join(','), 'y', d.y.map((v) => v.toFixed(1)).join('..'), d.to != null ? `to ${d.to}` : '', 'carved', d.carved, 'kept', d.kept, 'shapes', d.shapes ?? 0);
  if (out) { writeFileSync(out, JSON.stringify(fixes) + '\n'); console.log('wrote', out, Math.round(JSON.stringify(fixes).length / 1024) + ' kB'); }
}
