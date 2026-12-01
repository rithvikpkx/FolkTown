// G7 extras: shared procedural vehicle kit (props-police, props-citybus). Lives in lib/ so import.meta.glob('hotspots/*.js') does not pick it up.
// A vehicle = one lofted body (side-profile tables -> cross-section rings, wheel arches cut by raising the floor line over each axle) + lathe tyres +
// dished wheel faces + small detail parts, ALL in one draw call: every part samples one painted atlas (CanvasTexture) whose regions are
// side-right / side-left / top (plan) / front / rear / wheel face / solid swatches; a parallel half-res ORM canvas (G = roughness, B = metalness)
// and a quarter-res emissive canvas share the same UVs, so glass, chrome, rubber, paint and lamps differ per texel, not per material.
// Local vehicle frame: x forward (0 = rear bumper, L = front), y up, z to the vehicle's right. A pose maps it to world (x east, z south).
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoColorSpace, SRGBColorSpace } from 'three';
import { Buf } from './common.js';

const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const lerp = (a, b, t) => a + (b - a) * t;
// piecewise-linear table [[x, v], ...] -> f(x)
export const pl = (tab) => (x) => {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const [x0, v0] = tab[i - 1], [x1, v1] = tab[i]; return lerp(v0, v1, (x - x0) / (x1 - x0 || 1)); }
  return tab[tab.length - 1][1];
};

// ---------------------------------------------------------------- atlas + layered painter
// material keys: { c: css colour (albedo), r: roughness 0..1, m: metalness 0..1, e: css emissive colour (optional) }
export class Atlas {
  constructor(W, H, mats) {
    this.W = W; this.H = H; this.mats = mats;
    this.L = [{ c: cv(W, H), k: 1, kind: 'map' }, { c: cv(W / 4, H / 4), k: 0.25, kind: 'orm' }, { c: cv(W / 8, H / 8), k: 0.125, kind: 'em' }]; // em 1/8: lamps + LED glow only, albedo carries the detail
    for (const l of this.L) { l.g = l.c.getContext('2d'); }
    this.sw = {}; this.swNext = null;
  }
  style(layer, key) {
    const m = typeof key === 'string' ? (this.mats[key] ?? { c: key, r: 0.5, m: 0 }) : key;
    if (layer.kind === 'map') return m.c;
    if (layer.kind === 'orm') return `rgb(0,${Math.round((m.r ?? 0.5) * 255)},${Math.round((m.m ?? 0) * 255)})`;
    return m.e ?? '#000';
  }
  // run fn(g, style, layer) on every layer with the full-res pixel transform applied
  each(fn) { for (const l of this.L) { const g = l.g; g.save(); g.setTransform(l.k, 0, 0, l.k, 0, 0); fn(g, (key) => this.style(l, key), l); g.restore(); } }
  fill(key, path) { this.each((g, st) => { g.beginPath(); path(g); g.fillStyle = st(key); g.fill(); }); }
  stroke(key, w, path, cap = 'round') { this.each((g, st) => { g.beginPath(); path(g); g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.strokeStyle = st(key); g.stroke(); }); }
  rect(key, x, y, w, h) { this.fill(key, (g) => g.rect(x, y, w, h)); }
  // text centred on (X, Y = cap centre) in px; capPx = cap height; opts: font family/weight, w (fit width px), ls (letter spacing px), italic, stroke {key, w}
  text(key, str, X, Y, capPx, o = {}) {
    const fam = o.font ?? '"Arial Black", "Helvetica Neue", Arial, sans-serif', wt = o.weight ?? 900, it = o.italic ? 'italic ' : '';
    const size = capPx / (o.cap ?? 0.72);
    this.each((g, st) => {
      g.font = `${it}${wt} ${size}px ${fam}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      if ('letterSpacing' in g) g.letterSpacing = (o.ls ?? 0) + 'px';
      const mw = g.measureText(str).width || 1, sx = o.w ? o.w / mw : (o.sx ?? 1);
      g.translate(X, Y + capPx / 2); g.scale(sx, 1);
      if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.stroke.w / sx * 2; g.strokeStyle = st(o.stroke.key); g.strokeText(str, 0, 0); }
      g.fillStyle = st(key); g.fillText(str, 0, 0);
    });
  }
  // solid swatch cell (cx, cy, size) registered under key -> uv of its centre
  swatches(keys, x0, y0, cell) {
    let i = 0; const per = Math.floor((this.W - x0) / cell);
    for (const k of keys) { const x = x0 + (i % per) * cell, y = y0 + Math.floor(i / per) * cell; this.rect(k, x, y, cell, cell); this.sw[k] = [(x + cell / 2) / this.W, 1 - (y + cell / 2) / this.H]; i++; }
  }
  // region helper: rect in full-res px; uv(a, b) with a = 0..1 left->right, b = 0..1 bottom->top as seen in the image
  region(x, y, w, h) { const A = this; return { x, y, w, h, uv: (a, b) => [(x + a * w) / A.W, 1 - (y + (1 - b) * h) / A.H] }; }
  textures(aniso = 8) {
    // after the one GPU upload the source canvas is shrunk to 0x0 so its (possibly GPU-backed) backing store is freed; needsUpdate is never set again
    const mk = (c, srgb) => { const t = new CanvasTexture(c); t.anisotropy = aniso; t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.onUpdate = () => { c.width = 0; c.height = 0; t.onUpdate = null; }; return t; };
    return { map: mk(this.L[0].c, true), orm: mk(this.L[1].c, false), em: mk(this.L[2].c, true) };
  }
  material(extra = {}) {
    const t = this.textures();
    const m = new MeshStandardMaterial({ map: t.map, roughnessMap: t.orm, metalnessMap: t.orm, roughness: 1, metalness: 1, emissiveMap: t.em, emissive: 0xffffff, emissiveIntensity: 1, envMapIntensity: 1.4, ...extra });
    m.userData.campusProbe = true;
    return m;
  }
}

// side painter: draw in vehicle metres onto a side region (x from rear 0..L, y 0..H); flip = left side (front appears on the left), text stays readable
export function sidePainter(A, R, L, H, flip) {
  const sx = R.w / L, sy = R.h / H;
  const P = (x, y) => [R.x + (flip ? L - x : x) * sx, R.y + (H - y) * sy];
  const poly = (pts) => (g) => { pts.forEach((p, i) => { const [X, Y] = P(p[0], p[1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); };
  return {
    P, sx, sy, flip,
    poly: (key, pts) => A.fill(key, poly(pts)),
    line: (key, w, pts) => A.stroke(key, w * sy, (g) => pts.forEach((p, i) => { const [X, Y] = P(p[0], p[1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); })),
    rect: (key, x0, y0, x1, y1) => A.fill(key, poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])),
    rrect: (key, x0, y0, x1, y1, r) => { const [a, b] = P(Math.min(x0, x1), y1), [c, d] = P(Math.max(x0, x1), y0); A.fill(key, (g) => g.roundRect(Math.min(a, c), b, Math.abs(c - a), d - b, r * sy)); },
    circle: (key, x, y, r) => { const [X, Y] = P(x, y); A.fill(key, (g) => g.arc(X, Y, r * sy, 0, Math.PI * 2)); },
    text: (key, str, x, y, cap, o = {}) => { const [X, Y] = P(x, y); A.text(key, str, X, Y, cap * sy, { ...o, w: o.w ? o.w * sx : undefined, sx: o.w ? undefined : sx / sy, ls: (o.ls ?? 0) * sx, stroke: o.stroke ? { key: o.stroke.key, w: o.stroke.w * sy } : undefined }); },
    clipDraw: (pts, fn) => { for (const l of A.L) { l.g.save(); l.g.setTransform(l.k, 0, 0, l.k, 0, 0); l.g.beginPath(); poly(pts)(l.g); l.g.clip(); } fn(); for (const l of A.L) l.g.restore(); },
  };
}
// planar painter for front / rear / top regions: a = horizontal metres (span a0..a1 left->right in the image), b = vertical metres (b0..b1 bottom->top)
export function planePainter(A, R, a0, a1, b0, b1) {
  const sx = R.w / (a1 - a0), sy = R.h / (b1 - b0);
  const P = (a, b) => [R.x + (a - a0) * sx, R.y + (b1 - b) * sy];
  const poly = (pts) => (g) => { pts.forEach((p, i) => { const [X, Y] = P(p[0], p[1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); };
  return {
    P, sx, sy,
    poly: (key, pts) => A.fill(key, poly(pts)),
    line: (key, w, pts) => A.stroke(key, w * sy, (g) => pts.forEach((p, i) => { const [X, Y] = P(p[0], p[1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); })),
    rect: (key, x0, y0, x1, y1) => A.fill(key, poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])),
    rrect: (key, x0, y0, x1, y1, r) => { const [a, b] = P(x0, y1), [c, d] = P(x1, y0); A.fill(key, (g) => g.roundRect(a, b, c - a, d - b, r * sy)); },
    circle: (key, x, y, r) => { const [X, Y] = P(x, y); A.fill(key, (g) => g.arc(X, Y, r * sy, 0, Math.PI * 2)); },
    text: (key, str, x, y, cap, o = {}) => { const [X, Y] = P(x, y); A.text(key, str, X, Y, cap * sy, { ...o, w: o.w ? o.w * sx : undefined, sx: o.w ? undefined : sx / sy, ls: (o.ls ?? 0) * sx, stroke: o.stroke ? { key: o.stroke.key, w: o.stroke.w * sy } : undefined }); },
    clipDraw: (pts, fn) => { for (const l of A.L) { l.g.save(); l.g.setTransform(l.k, 0, 0, l.k, 0, 0); l.g.beginPath(); poly(pts)(l.g); l.g.clip(); } fn(); for (const l of A.L) l.g.restore(); },
  };
}

// ---------------------------------------------------------------- pose: local (x from rear, y, z right) -> world
export function pose(cx, cz, fx, fz, L) {
  const n = Math.hypot(fx, fz); fx /= n; fz /= n; const rx = -fz, rz = fx; // right = forward x up
  const T = (p) => { const x = p[0] - L / 2; return [cx + fx * x + rx * p[2], p[1], cz + fz * x + rz * p[2]]; };
  const foot = (x0, x1, hw) => [[x0, -hw], [x1, -hw], [x1, hw], [x0, hw]].map(([x, z]) => { const w = T([x, 0, z]); return [w[0], w[2]]; });
  return { T, foot, fx, fz, cx, cz, heading: Math.atan2(fx, -fz) };
}
// emitter: local-space triangles -> world Buf
export const emitter = (buf, T) => ({ tri: (a, b, c, ua, ub, uc) => buf.tri(T(a), T(b), T(c), ua, ub, uc), get tris() { return buf.tris; } });
const nrm = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; return n.map((v) => v / l); };

// ---------------------------------------------------------------- lofted body
// spec: { L, prof(x) -> {yb, yt, yr, w, wg, wr, rb, rs, rr, crown}, xs: station list, Rf, Rr: plan-view corner radii (front, rear),
//         uv: { side(x, y, right) , top(x, z), front(z, y), rear(z, y) }, topNy: |ny| threshold for top projection, arc: points per rounded corner }
export function loft(E, spec) {
  const { L, prof, xs, Rf = 0.3, Rr = 0.3, uv, arc = 3, topNy = 0.55 } = spec;
  const ring = (x) => {
    const s = prof(x); let { yb, yt, yr, w, wg, wr } = s;
    const d = Math.min(x, L - x), R = x > L / 2 ? Rf : Rr;
    if (d < R) { const sh = R - Math.sqrt(Math.max(0, R * R - (R - d) * (R - d))); w -= sh; wg -= sh; wr -= sh * (s.wrEnd ?? 1); }
    w = Math.max(w, 0.04); wg = Math.max(Math.min(wg, w - 0.005), 0.03); wr = Math.max(Math.min(wr, wg), 0.02);
    const rb = Math.max(0.005, Math.min(s.rb ?? 0.06, (yt - yb) * 0.3, w * 0.4)), rs = Math.max(0.005, Math.min(s.rs ?? 0.05, (yt - yb) * 0.3));
    const yrr = Math.max(yr, yt + 0.012), rr = Math.max(0.006, Math.min(s.rr ?? 0.08, (yrr - yt) * 0.6, wr * 0.6)), cr = s.crown ?? 0.03;
    const P = [[0, yb], [(w - rb) * 0.5, yb], [w - rb, yb]];
    for (let i = 1; i < arc; i++) { const a = -Math.PI / 2 + (i / arc) * (Math.PI / 2); P.push([w - rb + Math.cos(a) * rb, yb + rb + Math.sin(a) * rb]); }
    P.push([w, yb + rb]); const ys = yt - rs; P.push([w, lerp(yb + rb, ys, 0.5)]); P.push([w - 0.004, ys]);
    for (let i = 1; i < arc; i++) { const a = (i / arc) * (Math.PI / 2); P.push([wg + (w - 0.004 - wg) * Math.cos(a), ys + rs * Math.sin(a)]); }
    P.push([wg, yt]); P.push([lerp(wg, wr, 0.5), lerp(yt, yrr - rr, 0.5)]); P.push([wr, yrr - rr]);
    for (let i = 1; i < arc; i++) { const a = (i / arc) * (Math.PI / 2); P.push([wr - rr + rr * Math.cos(a), yrr - rr + rr * Math.sin(a)]); }
    P.push([wr - rr, yrr]); P.push([(wr - rr) * 0.5, yrr + cr * 0.75]); P.push([0, yrr + cr]);
    // full ring: right half bottom->top, then left half top->bottom (z mirrored)
    const full = P.map(([z, y]) => [x, y, z]);
    for (let i = P.length - 2; i >= 1; i--) full.push([x, P[i][1], -P[i][0]]);
    return full;
  };
  const uvOf = (p, n) => {
    if (n[1] > topNy) return uv.top(p[0], p[2]);
    if (Math.abs(n[2]) >= Math.abs(n[0])) return uv.side(p[0], p[1], n[2] > 0);
    return n[0] > 0 ? uv.front(p[2], p[1]) : uv.rear(p[2], p[1]);
  };
  const T3 = (a, b, c) => { const n = nrm(a, b, c); if (!isFinite(n[0]) || (n[0] === 0 && n[1] === 0 && n[2] === 0)) return; E.tri(a, b, c, uvOf(a, n), uvOf(b, n), uvOf(c, n)); };
  const rings = xs.map(ring), K = rings[0].length;
  for (let i = 0; i + 1 < rings.length; i++) {
    const A = rings[i], B = rings[i + 1];
    for (let j = 0; j < K; j++) {
      const j1 = (j + 1) % K, a = A[j], b = B[j], c = B[j1], d = A[j1];
      // ring order runs up the right side: a->b (+x), a->d (up) => outward normal on the right
      T3(a, b, c); T3(a, c, d);
    }
  }
  // end caps (fan from the section centre), wound so the normal points out of the body (-x at the rear, +x at the front)
  for (const [R, sgn] of [[rings[0], -1], [rings[rings.length - 1], 1]]) {
    let cy = 0; R.forEach((p) => (cy += p[1])); cy /= R.length; const C = [R[0][0], cy, 0];
    for (let j = 0; j < K; j++) {
      const a = R[j], b = R[(j + 1) % K], n = nrm(C, a, b); if (!isFinite(n[0]) || Math.abs(n[0]) < 1e-6) continue;
      const nn = [sgn, 0, 0];
      n[0] * sgn > 0 ? E.tri(C, a, b, uvOf(C, nn), uvOf(a, nn), uvOf(b, nn)) : E.tri(C, b, a, uvOf(C, nn), uvOf(b, nn), uvOf(a, nn));
    }
  }
}
// station list: uniform step + dense near the ends + listed breakpoints
export function stations(L, step, extra = [], endDense = [0.01, 0.03, 0.06, 0.1, 0.15, 0.22]) {
  const s = new Set([0, L]);
  for (let x = step; x < L; x += step) s.add(+x.toFixed(4));
  for (const d of endDense) { s.add(d); s.add(+(L - d).toFixed(4)); }
  for (const e of extra) if (e > 0 && e < L) s.add(+e.toFixed(4));
  return [...s].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1] > 0.004);
}
// floor line raised over the wheel arches: base(x) elsewhere
export const archLine = (base, arches) => (x) => { let y = base(x); for (const { x: ax, y: ay, r } of arches) { const d = x - ax; if (Math.abs(d) < r) y = Math.max(y, ay + Math.sqrt(r * r - d * d)); } return y; };
export const archStations = (arches, n = 14) => arches.flatMap(({ x, r }) => Array.from({ length: n + 1 }, (_, i) => x - r + (2 * r * i) / n).concat([x - r - 0.004, x + r + 0.004]));

// ---------------------------------------------------------------- parts
// closed box in local frame; uv = single swatch uv or function(face, a, b)
export function box(E, x0, y0, z0, x1, y1, z1, uv) {
  const U = typeof uv === 'function' ? uv : () => uv;
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const f = [[4, 5, 6, 7, 'r'], [1, 0, 3, 2, 'l'], [5, 1, 2, 6, 'f'], [0, 4, 7, 3, 'b'], [7, 6, 2, 3, 't'], [0, 1, 5, 4, 'u']];
  for (const [a, b, c, d, k] of f) { const u = U(k); E.tri(v[a], v[b], v[c], u, u, u); E.tri(v[a], v[c], v[d], u, u, u); }
}
// tube (n-gon prism) between local points a and b
export function tube(E, a, b, r, uv, n = 8, caps = true) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, t = d.map((v) => v / L);
  const up = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let u = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const ul = Math.hypot(...u); u = u.map((v) => v / ul);
  const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
  const P = (o, k) => { const an = (k / n) * Math.PI * 2, c = Math.cos(an) * r, s = Math.sin(an) * r; return [o[0] + u[0] * c + w[0] * s, o[1] + u[1] * c + w[1] * s, o[2] + u[2] * c + w[2] * s]; };
  for (let k = 0; k < n; k++) { const p0 = P(a, k), p1 = P(a, k + 1), q0 = P(b, k), q1 = P(b, k + 1); E.tri(p0, p1, q1, uv, uv, uv); E.tri(p0, q1, q0, uv, uv, uv); if (caps) { E.tri(a, p1, p0, uv, uv, uv); E.tri(b, q0, q1, uv, uv, uv); } }
}
// lathe ring surface around an axis parallel to z through (cx, cy): profile [[r, dz], ...]; side = +1 (outer face towards +z) or -1
export function lathe(E, cx, cy, cz, side, prof, seg, uvf) {
  for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, z0] = prof[i], [r1, z1] = prof[i + 1];
      const p = (r, z, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz + z * side];
      const A = p(r0, z0, a0), B = p(r0, z0, a1), C = p(r1, z1, a1), D = p(r1, z1, a0);
      const ua = uvf(r0, a0, z0), ub = uvf(r0, a1, z0), uc = uvf(r1, a1, z1), ud = uvf(r1, a0, z1);
      if (side > 0) { E.tri(A, B, C, ua, ub, uc); E.tri(A, C, D, ua, uc, ud); } else { E.tri(A, C, B, ua, uc, ub); E.tri(A, D, C, ua, ud, uc); }
    }
  }
}
// wheel: tyre (rubber swatch) + dished face sampling the wheel-face region (a disc drawn in the atlas, radius = Rf of the region)
// cz = outer face plane of the tyre (local z), side = +1 right / -1 left; o: { R, rim, width, seg, face: region, Rface (m covered by face region), rubber uv, dark uv, dual }
export function wheel(E, x, y, cz, side, o) {
  const { R, rim, width, seg = 28, face, Rface = rim, rubber, dark } = o;
  const s = R - rim; // sidewall height
  const prof = [[rim, 0.012], [rim + s * 0.25, 0], [rim + s * 0.7, 0.004], [R - 0.025, 0.02], [R, 0.05], [R, width - 0.05], [R - 0.025, width - 0.02], [rim + s * 0.7, width - 0.004], [rim + s * 0.25, width], [rim, width - 0.012]];
  lathe(E, x, y, cz, -side, prof.map(([r, z]) => [r, z]), seg, () => rubber);
  // face: dish rings (radius, inset) sampled planar from the face region
  const fuv = (r, a) => face.uv(0.5 + (Math.cos(a) * r) / (2 * Rface) * side, 0.5 + (Math.sin(a) * r) / (2 * Rface));
  const dish = o.dish ?? [[rim, 0.012], [rim * 0.93, 0.03], [rim * 0.55, 0.05], [rim * 0.3, 0.035], [rim * 0.18, 0.012], [0.0001, 0.008]];
  lathe(E, x, y, cz, side, dish.map(([r, z]) => [r, -z]), seg, (r, a) => fuv(r, a));
  // inner closing disc
  lathe(E, x, y, cz - side * width, -side, [[rim, 0], [0.0001, 0]], Math.max(8, seg / 2), () => dark);
}
// far-LOD wheel: 8-gon prism
export function wheelFar(E, x, y, cz, side, R, width, uvFace, uvTyre) {
  const n = 8, P = (k, z) => [x + Math.cos((k / n) * Math.PI * 2) * R, y + Math.sin((k / n) * Math.PI * 2) * R, z];
  const z0 = cz, z1 = cz - side * width, C = [x, y, z0];
  for (let k = 0; k < n; k++) { // outward winding on both sides: tread radial-out, face towards +side z
    const a = P(k, z0), b = P(k + 1, z0), c = P(k + 1, z1), d = P(k, z1);
    if (side > 0) { E.tri(a, c, b, uvTyre, uvTyre, uvTyre); E.tri(a, d, c, uvTyre, uvTyre, uvTyre); E.tri(C, a, b, uvFace, uvFace, uvFace); }
    else { E.tri(a, b, c, uvTyre, uvTyre, uvTyre); E.tri(a, c, d, uvTyre, uvTyre, uvTyre); E.tri(C, b, a, uvFace, uvFace, uvFace); }
  }
}

// Subtle grounded underbody + tire contact AO shadow patches at y = 0.012 m so parked vehicles sit planted on asphalt
export function contactShadows(E, L, W, axles, track, tyreW, uvDark) {
  const y = 0.012;
  const q = (x0, z0, x1, z1) => {
    const a = [x0, y, z0], b = [x1, y, z0], c = [x1, y, z1], d = [x0, y, z1];
    E.tri(a, c, b, uvDark, uvDark, uvDark);
    E.tri(a, d, c, uvDark, uvDark, uvDark);
  };
  q(0.28, -(W * 0.78), L - 0.28, W * 0.78);
  for (const ax of axles) {
    for (const s of [-1, 1]) {
      const zOut = s * track, zIn = s * (track - tyreW - 0.06);
      q(ax - 0.28, Math.min(zOut, zIn), ax + 0.28, Math.max(zOut, zIn));
    }
  }
}

// ---------------------------------------------------------------- near/far switch driven by the render camera (as elliott.js)
export function lodSwitch(group, items, far = 200) {
  // items: [{ near: Object3D, far: Object3D, x, z }]
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.name = 'lod-pump';
  const force = typeof location !== 'undefined' && /[?&]far=1/.test(location.search);
  pump.onBeforeRender = (r, sc, camera) => {
    for (const it of items) { const d = Math.hypot(camera.position.x - it.x, camera.position.z - it.z), f = force || d > far + (it.far.visible ? -10 : 0); it.far.visible = f; it.near.visible = !f; }
  };
  group.add(pump);
  return pump;
}
export const groupOf = (...m) => { const g = new Group(); m.forEach((x) => x && g.add(x)); return g; };
