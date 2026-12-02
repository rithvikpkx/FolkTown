// Spanish / mission clay-tile roofs for the academic-core (alt) team: barrel-corrugated hip bands, flat decks,
// gables and round cap rolls, written straight into a Kit's Buf (smooth normals across each barrel).
// Used by hovde.js; meant for Stanley Coulter and the other tile-roofed 1920s-30s buildings too.
//
// Frame: the caller's local frame (x, z plan; y up). A roof face is described by its eave line: start S [x,z],
// unit direction t along the eave, unit inward normal m (horizontal, pointing up-slope), length L, eave height e,
// slope s (rise/run) and vmax(u) = horizontal run of the face at u (hip ends: min(R, u) / min(R, L - u)).
import { hasDOM, cv, ctex } from './g3-southwest-kit.js';

const TAU = Math.PI * 2;

// one sloping face, optionally barrel-corrugated: columns every P along the eave (pan at u = kP, cap at u = (k+.5)P)
export function tileFace(B, { S, t, m, L, e, s, vmax, barrel = null, brk = [], P = 0.3, C = 0.4, texCols = 8, texRows = 8 }) {
  const N0 = [-m[0] * s, 1, -m[1] * s], nl = Math.hypot(...N0), N = N0.map((v) => v / nl);
  const T3 = [t[0], 0, t[1]], slen = Math.hypot(1, s);
  const A = barrel ? barrel.A : 0, Pp = barrel ? barrel.P : P, seg = barrel ? barrel.seg : 1;
  // sample positions: barrel subdivisions (or just ends) + caller breakpoints (hip kinks)
  const us = new Set([0, L, ...brk.filter((u) => u > 0 && u < L)]);
  if (barrel) for (let u = 0; u < L; u += Pp / seg) us.add(+u.toFixed(5));
  const U = [...us].sort((a, b) => a - b);
  const h = (u) => (A * (1 - Math.cos((TAU * u) / Pp))) / 2, dh = (u) => (A * Math.PI * Math.sin((TAU * u) / Pp)) / Pp;
  const pt = (u, v) => { const o = h(u); return [S[0] + t[0] * u + m[0] * v + N[0] * o, e + s * v + N[1] * o, S[1] + t[1] * u + m[1] * v + N[2] * o]; };
  const nr = (u) => { const d = dh(u), n = [N[0] - d * T3[0], N[1] - d * T3[1], N[2] - d * T3[2]], l = Math.hypot(...n); return n.map((x) => x / l); };
  const uvOf = (u, v) => [u / (Pp * texCols), (v * slen) / (C * texRows)];
  const put = (pp, nn, uu) => { B.p.push(pp[0], pp[1], pp[2]); B.n.push(nn[0], nn[1], nn[2]); B.uv.push(uu[0], uu[1]); };
  const tri = (a, b, c) => { // a,b,c = [u, v]; orient so the geometric normal agrees with N
    const pa = pt(...a), pb = pt(...b), pc = pt(...c);
    const x = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]], y = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
    const g = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const ar = Math.hypot(...g); if (ar < 1e-7) return;
    const L3 = g[0] * N[0] + g[1] * N[1] + g[2] * N[2] < 0 ? [a, c, b] : [a, b, c];
    for (const q of L3) put(pt(...q), barrel ? nr(q[0]) : N, uvOf(...q));
    B.tris++;
  };
  for (let i = 0; i + 1 < U.length; i++) {
    const ua = U[i], ub = U[i + 1], va = Math.max(0, vmax(ua)), vb = Math.max(0, vmax(ub));
    if (va <= 1e-6 && vb <= 1e-6) continue;
    tri([ua, 0], [ub, 0], [ub, vb]);
    tri([ua, 0], [ub, vb], [ua, va]);
  }
}

// round cap roll (ridge / hip / deck-edge flashing) from a to b ([x,y,z]); half-round of radius r sitting on the line
export function capRoll(B, a, b, r = 0.12, n = 5) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], Ld = Math.hypot(...d) || 1, tt = d.map((v) => v / Ld);
  let sx = [tt[2], 0, -tt[0]]; const ls = Math.hypot(...sx) || 1; sx = sx.map((v) => v / ls);
  const up = [tt[1] * sx[2] - tt[2] * sx[1], tt[2] * sx[0] - tt[0] * sx[2], tt[0] * sx[1] - tt[1] * sx[0]];
  if (up[1] < 0) { for (let k = 0; k < 3; k++) { up[k] = -up[k]; sx[k] = -sx[k]; } }
  const dir = (k) => { const ang = (Math.PI * k) / n; return [0, 1, 2].map((j) => Math.cos(ang) * sx[j] + Math.sin(ang) * up[j]); };
  const put = (pp, nn, uu) => { B.p.push(pp[0], pp[1], pp[2]); B.n.push(nn[0], nn[1], nn[2]); B.uv.push(uu[0], uu[1]); };
  for (let k = 0; k < n; k++) {
    const d0 = dir(k), d1 = dir(k + 1);
    const P = (p, dd) => [p[0] + dd[0] * r, p[1] + dd[1] * r - r * 0.25, p[2] + dd[2] * r];
    const a0 = P(a, d0), b0 = P(b, d0), b1 = P(b, d1), a1 = P(a, d1);
    const v0 = k / n * 0.1, v1 = (k + 1) / n * 0.1, uL = Ld / 0.35 / 8;
    put(a0, d0, [0, v0]); put(b0, d0, [uL, v0]); put(b1, d1, [uL, v1]); B.tris++;
    put(a0, d0, [0, v0]); put(b1, d1, [uL, v1]); put(a1, d1, [0, v1]); B.tris++;
  }
}

// axis-aligned rectangle (already including the eave overhang) with a hipped tile band of run R on every
// sloped side ("open" sides: no slope, the deck runs to the edge) around a flat deck at e + s*R.
// slope: { nx, px, nz, pz } booleans (default all). Returns { deck: [x0,z0,x1,z1], y, hips: [[a,b]...], edges: [[a,b]...] }.
export function tileBandRect(B, { x0, z0, x1, z1, e, s, R, sloped = {}, barrel = null, P, C }) {
  const sl = { nx: true, px: true, nz: true, pz: true, ...sloped };
  const W = x1 - x0, D = z1 - z0;
  // edges counter-clockwise seen from above (x right, z down the screen): front (nz) runs +x, inward +z
  const E = [
    { k: 'nz', S: [x0, z0], t: [1, 0], m: [0, 1], L: W, prev: 'nx', next: 'px', opp: 'pz', depth: D },
    { k: 'px', S: [x1, z0], t: [0, 1], m: [-1, 0], L: D, prev: 'nz', next: 'pz', opp: 'nx', depth: W },
    { k: 'pz', S: [x1, z1], t: [-1, 0], m: [0, -1], L: W, prev: 'px', next: 'nx', opp: 'nz', depth: D },
    { k: 'nx', S: [x0, z1], t: [0, -1], m: [1, 0], L: D, prev: 'pz', next: 'nz', opp: 'px', depth: W },
  ];
  const hips = [], edges = [];
  for (const f of E) {
    if (!sl[f.k]) continue;
    const r = Math.min(R, sl[f.opp] ? f.depth / 2 : f.depth);
    const hs = sl[f.prev], he = sl[f.next];
    const vmax = (u) => Math.min(r, hs ? u : Infinity, he ? f.L - u : Infinity);
    tileFace(B, { S: f.S, t: f.t, m: f.m, L: f.L, e, s, vmax, barrel, brk: [r, f.L - r], P, C });
    const at = (u, v) => [f.S[0] + f.t[0] * u + f.m[0] * v, e + s * v, f.S[1] + f.t[1] * u + f.m[1] * v];
    if (hs) hips.push([at(0, 0), at(r, r)]);
    edges.push([at(hs ? r : 0, r), at(he ? f.L - r : f.L, r)]);
  }
  const rr = (k) => (sl[k] ? R : 0);
  return { deck: [x0 + rr('nx'), z0 + rr('nz'), x1 - rr('px'), z1 - rr('pz')], y: e + s * R, hips, edges };
}

// symmetric gable along x or z over a rectangle (overhang included), ridge at e + s*half; ends left open
export function tileGable(B, { x0, z0, x1, z1, e, s, axis = 'z', barrel = null, P, C }) {
  if (axis === 'z') { // ridge runs along z
    const hw = (x1 - x0) / 2, L = z1 - z0;
    tileFace(B, { S: [x0, z1], t: [0, -1], m: [1, 0], L, e, s, vmax: () => hw, barrel, P, C });
    tileFace(B, { S: [x1, z0], t: [0, 1], m: [-1, 0], L, e, s, vmax: () => hw, barrel, P, C });
    return { ridge: [[x0 + hw, e + s * hw, z0], [x0 + hw, e + s * hw, z1]] };
  }
  const hd = (z1 - z0) / 2, L = x1 - x0;
  tileFace(B, { S: [x0, z0], t: [1, 0], m: [0, 1], L, e, s, vmax: () => hd, barrel, P, C });
  tileFace(B, { S: [x1, z1], t: [-1, 0], m: [0, -1], L, e, s, vmax: () => hd, barrel, P, C });
  return { ridge: [[x0, e + s * hd, z0 + hd], [x1, e + s * hd, z0 + hd]] };
}

// canvas albedo for barrel tile: texCols columns (pan | cap | pan per column, cap centred) x texRows courses,
// per-tile orange-red mottling, course-overlap shadows, a little dark weathering. u: along the eave, v: up-slope.
export function spanishTileTexture({ cols = 8, rows = 8, px = 64, seed = 11, hue = [8, 20], sat = [52, 70], lit = [36, 50] } = {}) {
  if (!hasDOM) return null;
  const Wd = cols * px, Ht = rows * px, c = cv(Wd, Ht), g = c.getContext('2d');
  let sd = seed; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#9a4a2c'; g.fillRect(0, 0, Wd, Ht);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * px, y = (rows - 1 - j) * px; // canvas y is flipped vs v
    // pan (whole column) and cap (middle half) get separate tiles, as on the roof
    const hp = hue[0] + r() * (hue[1] - hue[0]), sp = sat[0] + r() * (sat[1] - sat[0]), lp = lit[0] + r() * (lit[1] - lit[0]);
    g.fillStyle = `hsl(${hp},${sp}%,${lp - 4}%)`; g.fillRect(x, y, px, px);
    const hc = hue[0] + r() * (hue[1] - hue[0]), sc = sat[0] + r() * (sat[1] - sat[0]), lc = lit[0] + 3 + r() * (lit[1] - lit[0]);
    const grd = g.createLinearGradient(x + px * 0.2, 0, x + px * 0.8, 0);
    grd.addColorStop(0, `hsl(${hc},${sc}%,${lc - 6}%)`); grd.addColorStop(0.45, `hsl(${hc},${sc}%,${lc + 4}%)`); grd.addColorStop(1, `hsl(${hc},${sc}%,${lc - 8}%)`);
    g.fillStyle = grd; g.fillRect(x + px * 0.2, y, px * 0.6, px);
    // tapered tile: the lower end of each tile is a touch wider/darker; overlap shadow at the course line
    const sh = g.createLinearGradient(0, y + px, 0, y + px * 0.78);
    sh.addColorStop(0, 'rgba(30,10,4,0.55)'); sh.addColorStop(1, 'rgba(30,10,4,0)');
    g.fillStyle = sh; g.fillRect(x, y + px * 0.78, px, px * 0.22);
    g.fillStyle = 'rgba(255,220,190,0.10)'; g.fillRect(x + px * 0.2, y + px * 0.02, px * 0.6, px * 0.05);
    // mottling
    for (let k = 0; k < 14; k++) { g.fillStyle = r() < 0.5 ? `rgba(60,25,10,${0.05 + r() * 0.1})` : `rgba(230,150,100,${0.04 + r() * 0.08})`; g.beginPath(); g.arc(x + r() * px, y + r() * px, 2 + r() * 6, 0, 7); g.fill(); }
  }
  // occasional darker weathered tiles
  for (let k = 0; k < cols * rows * 0.12; k++) { g.fillStyle = `rgba(40,20,10,${0.12 + r() * 0.15})`; g.fillRect(Math.floor(r() * cols) * px, Math.floor(r() * rows) * px, px, px); }
  return ctex(c);
}
