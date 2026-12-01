// G5 far-west building kit (krach, windsor, wiley, tss, cordova). Lives in lib/ so the hotspot glob does not register it.
// World coordinates (x east, z south, y up, metres). Everything is merged per material into Bufs (near) and far Bufs, swapped by a camera-distance pump.
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { buildWalkTrees } from '../../env/trees.js';
import { Buf, distPath, fillPoly, inPoly, rng, ribbon, std, tex } from './common.js';
import { clearArchGlassMaterial, parallaxGlassMaterial } from './glass.js';

export { clearArchGlassMaterial, parallaxGlassMaterial };
export const FORCE_FAR = typeof location !== 'undefined' && new URLSearchParams(location.search).get('far') === '1';
const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
const TEX = new Map();
const ktex = (file, srgb = true) => { const k = file + srgb; if (!TEX.has(k)) TEX.set(k, tex('hifi/g5-farwest/' + file, { srgb })); return TEX.get(k); };
// ambientCG material from public/campus/hifi/g5-farwest/<name>-{c,n}.jpg; colour multiplies the map (tint)
export function pbr(name, { color = 0xffffff, rough = 0.9, ns = 0.8, metal = 0, ...o } = {}) {
  const m = std({ map: ktex(name + '-c.jpg'), normalMap: ktex(name + '-n.jpg', false), color, roughness: rough, metalness: metal, ...o });
  m.normalScale.set(ns, -ns); return m;
}
export const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const ctex = (c, srgb = true) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = SRGBColorSpace; return t; };
// far-LOD façade: one bay x one storey of wall with a window; uv on far prisms = (s / bay, y / storey)
export function farTex({ wall = '#8a4334', win = '#3a4652', frame = '#d8d4c8', bay = 3, storey = 3.5, ww = 1.4, wh = 2, sill = 0.9, seed = 1, speckle = true } = {}) {
  const R = rng(seed), s = 64 / Math.max(bay, storey), w = Math.round(bay * s), h = Math.round(storey * s), c = cv(w * 2, h * 2), g = c.getContext('2d');
  g.scale(2, 2); g.fillStyle = wall; g.fillRect(0, 0, w, h);
  if (speckle) for (let i = 0; i < 80; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)'; g.fillRect(R() * w, R() * h, 3, 1); }
  if (ww > 0) { const x = (bay - ww) / 2 * s, y = h - (sill + wh) * s; g.fillStyle = frame; g.fillRect(x - 1, y - 1, ww * s + 2, wh * s + 2); g.fillStyle = win; g.fillRect(x, y, ww * s, wh * s); }
  return ctex(c);
}

// Register a paved plaza / forecourt polygon on zone.areas so ground.js / vegetation.js mask out 3D grass tufts there
export function markPlaza(zone, tag, poly, kind = 'plaza') {
  if (Array.isArray(zone?.areas) && Array.isArray(poly) && poly.length > 2 && !zone.areas.some((a) => a.id === tag)) {
    zone.areas.push({ id: tag, kind, poly });
  }
}

export function kit(id, mats = {}, { FAR = 170, glassOpts = {} } = {}) {
  const seedBase = id.split('').reduce((s, ch) => s * 31 + ch.charCodeAt(0), 7) & 0x7fff;
  const glass = parallaxGlassMaterial({
    name: id + '_parallax_glass',
    color: glassOpts.color ?? 0x869dad,
    room: glassOpts.room ?? [3.4, 3.6, 5.4],
    lit: glassOpts.lit ?? 0.58,
    blinds: glassOpts.blinds ?? 0.72,
    fresnel: glassOpts.fresnel ?? 1.18,
    strength: glassOpts.strength ?? 1.05,
    seed: glassOpts.seed ?? (seedBase % 97),
    params: { side: 2 },
  });
  const atriumGlass = parallaxGlassMaterial({
    name: id + '_atrium_glass',
    color: 0x92aebc,
    room: [4.6, 4.3, 7.6],
    lit: 0.78,
    blinds: 0.14,
    fresnel: 1.25,
    strength: 1.2,
    seed: (seedBase + 29) % 97,
    params: { side: 2 },
  });
  const clearGlass = clearArchGlassMaterial({
    name: id + '_clear_glass',
    tint: 0xcbe0da,
    minAlpha: 0.12,
    maxAlpha: 0.80,
  });
  const M = {
    glass,
    atriumGlass,
    clearGlass,
    frame: std({ color: 0x303438, roughness: 0.42, metalness: 0.62 }), // dark anodised aluminium
    silver: std({ color: 0xbec3c8, roughness: 0.34, metalness: 0.68 }), // brushed silver aluminium
    white: std({ color: 0xe3e2dc, roughness: 0.46, metalness: 0.25 }), // white/cream painted mullions & canopies
    buff: std({ color: 0xdfddd4, roughness: 0.62, metalness: 0.12 }), // warm pale-buff architectural frame
    precast: pbr('concrete034', { color: 0xe9e2cf, rough: 0.84, ns: 0.4 }),
    stone: pbr('concrete034', { color: 0xdfd5c2, rough: 0.83, ns: 0.5 }), // warm Indiana limestone
    membrane: std({ color: 0xc9c9c4, roughness: 0.95 }),
    coping: std({ color: 0x94989d, roughness: 0.44, metalness: 0.58 }),
    dark: std({ color: 0x242629, roughness: 0.78 }),
    iron: std({ color: 0x18191b, roughness: 0.48, metalness: 0.62 }),
    steel: std({ color: 0xa8adb2, roughness: 0.36, metalness: 0.82 }),
    wood: std({ color: 0x8a6442, roughness: 0.78 }),
    orange: std({ color: 0xd95f28, roughness: 0.48, metalness: 0.2 }), // bistro accents
    hydrant: std({ color: 0xb8221e, roughness: 0.42, metalness: 0.35 }),
    conc: std({ map: tex('walk/concrete-albedo.jpg'), roughness: 0.94, ...POFF }),
    pavers: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xd8a68e, roughness: 0.9, ...POFF }),
    asph: std({ map: tex('walk/asphalt-albedo.jpg'), roughness: 0.95, ...POFF }),
    yel: std({ color: 0xd9b432, roughness: 0.85, ...POFF }),
    mark: std({ color: 0xe8e6dc, roughness: 0.9, ...POFF }),
    mulch: std({ color: 0x3b291d, roughness: 1, ...POFF }),
    shrub: std({ color: 0x3f5a2a, roughness: 0.94, vertexColors: true }),
    lampglass: std({ color: 0xfff5dc, emissive: 0x7c6942, roughness: 0.28 }),
    ...mats,
  };
  const colored = new Set(['shrub']);
  const mk = (k) => { const b = new Buf(M[k], colored.has(k)); if (b.c) { const t = b.tri.bind(b); b.tri = (a, bb, c, ua, ub, uc, col) => t(a, bb, c, ua, ub, uc, col ?? b.col ?? [1, 1, 1]); } return b; };
  const Ball = {}; const B = new Proxy(Ball, { get: (o, k) => (o[k] ??= mk(k)) });
  const Fb = {}; const F = new Proxy(Fb, { get: (o, k) => (o[k] ??= mk(k)) });
  const extraNear = new Group(), extraFar = new Group();
  const R = rng(id.length * 7919 + 13);

  // ---------- frames ----------
  const face = (a, b, nIn) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-4, d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    let n = [d[1], -d[0]]; if (n[0] * nIn[0] + n[1] * nIn[1] < 0) n = [-n[0], -n[1]];
    const e = [n[1], -n[0]]; let A = a; if (e[0] * d[0] + e[1] * d[1] < 0) A = b;
    const P = (s, y, o = 0) => [A[0] + e[0] * s + n[0] * o, y, A[1] + e[1] * s + n[1] * o];
    return { L, P, n, e, a: A, b: A === a ? b : a, at: (x, z) => (x - A[0]) * e[0] + (z - A[1]) * e[1] };
  };
  const area = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const [x0, z0] = r[i], [x1, z1] = r[(i + 1) % r.length]; s += x0 * z1 - x1 * z0; } return s / 2; };
  const ringFaces = (ring, minLen = 0) => { const sg = area(ring) > 0 ? 1 : -1, out = []; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L <= Math.max(minLen, 1e-3)) continue; const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; out.push(face(a, b, [d[1] * sg, -d[0] * sg])); } return out; };
  const quad = (buf, f, s0, y0, s1, y1, o = 0, su = 1, sv = 1, col) => buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, [[s0 * su, y0 * sv], [s1 * su, y0 * sv], [s1 * su, y1 * sv], [s0 * su, y1 * sv]], col);
  const wall = (buf, f, s0, y0, s1, y1, holes = [], su = 1, sv = 1, o = 0) => {
    const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > s0 && h[0] < s1);
    const xs = [...new Set([s0, s1, ...hs.flatMap((h) => [Math.max(s0, h[0]), Math.min(s1, h[2])])])].sort((a, b) => a - b), ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((a, b) => a - b);
    for (let j = 0; j + 1 < ys.length; j++) {
      let run = null;
      for (let i = 0; i + 1 < xs.length; i++) {
        const cs = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2, solid = !hs.some((h) => cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3]);
        if (solid) run = run ?? xs[i]; if ((!solid || i + 2 === xs.length) && run !== null) { quad(buf, f, run, ys[j], solid ? xs[i + 1] : xs[i], ys[j + 1], o, su, sv); run = null; }
      }
    }
  };
  const blk = (buf, f, s0, y0, s1, y1, o0, o1, su = 1, sv = 1) => {
    const P = f.P, k = 1;
    quad(buf, f, s0, y0, s1, y1, o1, su, sv);
    buf.q(P(s0, y1, o1), P(s1, y1, o1), P(s1, y1, o0), P(s0, y1, o0), k, k); buf.q(P(s0, y0, o0), P(s1, y0, o0), P(s1, y0, o1), P(s0, y0, o1), k, k);
    buf.q(P(s0, y0, o0), P(s0, y0, o1), P(s0, y1, o1), P(s0, y1, o0), k, k); buf.q(P(s1, y0, o1), P(s1, y0, o0), P(s1, y1, o0), P(s1, y1, o1), k, k);
    if (o0 > 0) quad(buf, f, s1, y0, s0, y1, o0);
  };
  const gcol = (base = [0.2, 0.25, 0.3], v = 0.06) => { const q = (R() - 0.5) * v; return [base[0] + q, base[1] + q, base[2] + q * 1.2]; };
  // parallaxGlassMaterial renders 3D interior rooms + blinds + Fresnel probe reflections per pane in world coords
  const pane = (f, s0, y0, s1, y1, o, opt = {}) => {
    quad(opt.gbuf ?? B.glass, f, s0, y0, s1, y1, o, 1, 1);
  };
  const win = (f, s0, y0, s1, y1, o = {}) => {
    const dep = o.dep ?? 0.2, rv = o.reveal ?? B.precast, fr = o.frame ?? B.frame, fw = o.fw ?? 0.06, P = f.P;
    if (dep > 0 && o.reveal !== false) {
      rv.q(P(s0, y0, 0), P(s0, y0, -dep), P(s0, y1, -dep), P(s0, y1, 0), 1, 1); rv.q(P(s1, y0, -dep), P(s1, y0, 0), P(s1, y1, 0), P(s1, y1, -dep), 1, 1);
      rv.q(P(s0, y1, 0), P(s0, y1, -dep), P(s1, y1, -dep), P(s1, y1, 0), 1, 1); rv.q(P(s0, y0, -dep), P(s0, y0, 0), P(s1, y0, 0), P(s1, y0, -dep), 1, 1);
    }
    const cols = o.cols ?? 1, rows = o.rows ?? [], gz = -dep + 0.02;
    const xs = Array.from({ length: cols + 1 }, (_, i) => s0 + ((s1 - s0) * i) / cols), ys = [y0, ...rows, y1];
    for (let i = 0; i < cols; i++) for (let j = 0; j + 1 < ys.length; j++) pane(f, xs[i], ys[j], xs[i + 1], ys[j + 1], -dep, o);
    if (fw > 0) {
      const fd = o.fd ?? 0.05, fb = o.flatFrame ? (bf, ff, a0, b0, a1, b1) => quad(bf, ff, a0, b0, a1, b1, gz + fd) : (bf, ff, a0, b0, a1, b1) => blk(bf, ff, a0, b0, a1, b1, gz - 0.02, gz + fd);
      fb(fr, f, s0, y0, s1, y0 + fw); fb(fr, f, s0, y1 - fw, s1, y1);
      fb(fr, f, s0, y0, s0 + fw, y1); fb(fr, f, s1 - fw, y0, s1, y1);
      if (o.frameMullions !== false) for (let i = 1; i < cols; i++) fb(fr, f, xs[i] - fw / 2, y0, xs[i] + fw / 2, y1);
      for (const y of rows) fb(fr, f, s0, y - fw / 2, s1, y + fw / 2);
    }
    if (o.sill) { const s = o.sill; blk(s.buf ?? B.precast, f, s0 - (s.ext ?? 0.05), y0 - (s.h ?? 0.1), s1 + (s.ext ?? 0.05), y0, -0.02, s.o ?? 0.05); }
    if (o.lintel) { const s = o.lintel; blk(s.buf ?? B.precast, f, s0 - (s.ext ?? 0.08), y1, s1 + (s.ext ?? 0.08), y1 + (s.h ?? 0.22), -0.01, s.o ?? 0.03); }
  };
  const curtain = (f, s0, y0, s1, y1, o = {}) => {
    const dep = o.dep ?? 0.1, mw = o.mw ?? 0.08, md = o.md ?? 0.18, mb = o.mbuf ?? B.white, tb = o.tbuf ?? mb, P = f.P;
    const xs = o.xs ?? (() => { const n = Math.max(1, Math.round((s1 - s0) / (o.bay ?? 1.5))); return Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n); })();
    const ys = [y0, ...(o.rows ?? []), y1];
    if (dep > 0 && o.reveal !== false) { const rv = o.reveal ?? mb; rv.q(P(s0, y0, 0), P(s0, y0, -dep), P(s0, y1, -dep), P(s0, y1, 0), 1, 1); rv.q(P(s1, y0, -dep), P(s1, y0, 0), P(s1, y1, 0), P(s1, y1, -dep), 1, 1); rv.q(P(s0, y1, 0), P(s0, y1, -dep), P(s1, y1, -dep), P(s1, y1, 0), 1, 1); rv.q(P(s0, y0, -dep), P(s0, y0, 0), P(s1, y0, 0), P(s1, y0, -dep), 1, 1); }
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
      if (o.spandrel?.includes(j)) quad(o.sbuf ?? B.frame, f, xs[i], ys[j], xs[i + 1], ys[j + 1], -dep);
      else pane(f, xs[i], ys[j], xs[i + 1], ys[j + 1], -dep, o);
    }
    for (const x of xs) blk(mb, f, x - mw / 2, y0, x + mw / 2, y1, -dep, -dep + md);
    for (const y of ys) blk(tb, f, s0, y - (o.tw ?? mw) / 2, s1, y + (o.tw ?? mw) / 2, -dep, -dep + (o.td ?? md * 0.6));
  };

  // ---------- volumes ----------
  const wallQ = (buf, a, b, y0, y1, su = 1, sv = 1, s0 = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); buf.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[s0 * su, y0 * sv], [(s0 + L) * su, y0 * sv], [(s0 + L) * su, y1 * sv], [s0 * su, y1 * sv]]); return L; };
  const prism = (buf, ring, y0, y1, su = 1, sv = 1, { top = true, bottom = false, topBuf } = {}) => {
    const r = area(ring) > 0 ? [...ring].reverse() : ring; let acc = 0;
    for (let i = 0; i < r.length; i++) acc += wallQ(buf, r[i], r[(i + 1) % r.length], y0, y1, su, sv, acc);
    if (top) fillPoly(topBuf ?? buf, ring, y1, su); if (bottom) fillPoly(buf, ring, y0, su);
  };
  const box = (buf, x0, y0, z0, x1, y1, z1, s = 1) => prism(buf, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, s, s, { bottom: y0 > 0.01 });
  const cyl = (buf, x, z, r, y0, y1, n = 8, r1 = r) => { for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2; buf.q([x + Math.cos(a1) * r, y0, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y0, z + Math.sin(a0) * r], [x + Math.cos(a0) * r1, y1, z + Math.sin(a0) * r1], [x + Math.cos(a1) * r1, y1, z + Math.sin(a1) * r1], 1, 1); } };
  const offsetRing = (ring, d) => {
    const sg = area(ring) > 0 ? 1 : -1, n = ring.length, out = [];
    for (let i = 0; i < n; i++) {
      const p = ring[(i - 1 + n) % n], c = ring[i], q = ring[(i + 1) % n];
      const d0 = norm([c[0] - p[0], c[1] - p[1]]), d1 = norm([q[0] - c[0], q[1] - c[1]]);
      const n0 = [-d0[1] * sg, d0[0] * sg], n1 = [-d1[1] * sg, d1[0] * sg];
      const m = norm([n0[0] + n1[0], n0[1] + n1[1]]), k = Math.min(4, 1 / Math.max(0.25, m[0] * n0[0] + m[1] * n0[1]));
      out.push([c[0] + m[0] * d * k, c[1] + m[1] * d * k]);
    }
    return out;
  };
  const flatRoof = (ring, y, { ph = 1, t = 0.3, roof = 'membrane', cop = 'coping', far = true, copO = 0.06 } = {}) => {
    const ccw = area(ring) > 0 ? ring : [...ring].reverse(), inn = offsetRing(ccw, t), ro = offsetRing(ccw, -copO), n = ccw.length, yt = y + ph;
    fillPoly(B[roof], inn, y + 0.02, 0.5);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = ccw[i], b = ccw[j], c = inn[j], d = inn[i];
      wallQ(B[roof], d, c, y, yt, 0.5, 0.5);
      B[cop].q([d[0], yt, d[1]], [c[0], yt, c[1]], [b[0], yt, b[1]], [a[0], yt, a[1]], 1, 1);
      if (copO > 0) { const p = ro[i], q = ro[j]; B[cop].q([q[0], yt - 0.15, q[1]], [p[0], yt - 0.15, p[1]], [p[0], yt + 0.02, p[1]], [q[0], yt + 0.02, q[1]], 1, 1); B[cop].q([a[0], yt + 0.02, a[1]], [b[0], yt + 0.02, b[1]], [q[0], yt + 0.02, q[1]], [p[0], yt + 0.02, p[1]], 1, 1); }
    }
    if (far) fillPoly(F[roof], ring, yt, 0.5);
  };
  const bar = (pts, w, eave, ridge, o = {}) => {
    const hw = w / 2, ov = o.ov ?? 0.4, ends = o.ends ?? ['gable', 'gable'], roofB = B[o.roof ?? 'roof'], roofF = F[o.roof ?? 'roof'], wb = o.wall, su = o.su ?? 1, sv = o.sv ?? 1, n = pts.length;
    const dir = (i) => norm([pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]]);
    const off = (i, sd, d) => {
      const p = pts[i];
      if (i === 0 || i === n - 1) { const t = dir(i === 0 ? 0 : n - 2); return [p[0] - t[1] * sd * d, p[1] + t[0] * sd * d]; }
      const t0 = dir(i - 1), t1 = dir(i), n0 = [-t0[1] * sd, t0[0] * sd], n1 = [-t1[1] * sd, t1[0] * sd], m = norm([n0[0] + n1[0], n0[1] + n1[1]]), k = 1 / Math.max(0.3, m[0] * n0[0] + m[1] * n0[1]);
      return [p[0] + m[0] * d * k, p[1] + m[1] * d * k];
    };
    const ext = (i, sd, d, e) => { const q = off(i, sd, d); if (i !== 0 && i !== n - 1) return q; const t = dir(i === 0 ? 0 : n - 2), s = i === 0 ? -e : e; return [q[0] + t[0] * s, q[1] + t[1] * s]; };
    const res = { faces: [], ends: [] }, slope = (ridge - eave) / hw, yo = eave - ov * slope;
    for (const sd of [1, -1]) for (let i = 0; i + 1 < n; i++) {
      const a = off(i, sd, hw), b = off(i + 1, sd, hw), t = dir(i), f = face(a, b, [-t[1] * sd, t[0] * sd]);
      if (o.wallFn) o.wallFn(f, 0, eave, { side: sd, seg: i }); else wall(wb, f, 0, 0, f.L, eave, [], su, sv);
      res.faces.push({ f, side: sd, seg: i });
      if (o.farWall) quad(F[o.farWall], f, 0, 0, f.L, eave, 0, o.fsu ?? su, o.fsv ?? sv);
    }
    const hipIn = (i) => (i === 0 && ends[0] === 'hip') || (i === n - 1 && ends[1] === 'hip') ? hw : 0;
    const gOv = (i) => (i === 0 && ends[0] === 'gable') || (i === n - 1 && ends[1] === 'gable') ? (o.gov ?? 0.3) : 0;
    const rp = (i) => { const p = pts[i], h = hipIn(i); if (!h) return off(i, 1, 0); const t = dir(i === 0 ? 0 : n - 2), s = i === 0 ? h : -h; return [p[0] + t[0] * s, p[1] + t[1] * s]; };
    const eo = (i, sd) => hipIn(i) ? ext(i, sd, hw + ov, ov) : ext(i, sd, hw + ov, gOv(i));
    const rpe = (i) => { if (hipIn(i)) return rp(i); const e = gOv(i), p = off(i, 1, 0); if (!e) return p; const t = dir(i === 0 ? 0 : n - 2), s = i === 0 ? -e : e; return [p[0] + t[0] * s, p[1] + t[1] * s]; };
    for (const sd of [1, -1]) for (let i = 0; i + 1 < n; i++) {
      const A = eo(i, sd), Bq = eo(i + 1, sd), C = rpe(i + 1), D = rpe(i);
      const P4 = [[A[0], yo, A[1]], [Bq[0], yo, Bq[1]], [C[0], ridge, C[1]], [D[0], ridge, D[1]]];
      const q4 = sd === 1 ? P4 : [P4[1], P4[0], P4[3], P4[2]];
      const sl = Math.hypot(hw + ov, ridge - yo), L = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]);
      const uv = sd === 1 ? [[0, 0], [L, 0], [L, sl], [0, sl]] : [[L, 0], [0, 0], [0, sl], [L, sl]];
      roofB.q(...q4, 1, 1, uv.map(([u, v]) => [u * (o.rsu ?? 0.5), v * (o.rsv ?? 0.5)])); roofF.q(...q4, 1, 1, uv.map(([u, v]) => [u * 0.5, v * 0.5]));
      const w0 = off(i, sd, hw), w1 = off(i + 1, sd, hw), sb = B[o.soffit ?? 'dark'];
      sb.q([w0[0], eave, w0[1]], [w1[0], eave, w1[1]], [Bq[0], yo, Bq[1]], [A[0], yo, A[1]], 1, 1);
    }
    for (const [k, i] of [[0, 0], [1, n - 1]]) {
      const t = dir(k ? n - 2 : 0), nn = k ? t : [-t[0], -t[1]], a = off(i, 1, hw), b = off(i, -1, hw), f = face(a, b, nn);
      if (ends[k] === 'hip') {
        if (o.wallFn) o.wallFn(f, 0, eave, { end: k }); else wall(wb, f, 0, 0, f.L, eave, [], su, sv);
        const A = eo(i, 1), Bq = eo(i, -1), C = rp(i); let tri = [[A[0], yo, A[1]], [Bq[0], yo, Bq[1]], [C[0], ridge, C[1]]]; if (upN(...tri) < 0) tri = [tri[1], tri[0], tri[2]];
        roofB.tri(...tri, [0, 0], [w * 0.5, 0], [w * 0.25, 2]); roofF.tri(...tri, [0, 0], [w * 0.5, 0], [w * 0.25, 2]);
        res.ends.push({ f, k, type: 'hip' });
      } else if (ends[k] === 'gable') {
        if (o.wallFn) o.wallFn(f, 0, eave, { end: k }); else wall(wb, f, 0, 0, f.L, eave, [], su, sv);
        const gb = o.gableBuf ? B[o.gableBuf] : wb, top = f.P(f.L / 2, ridge), l = f.P(0, eave), r2 = f.P(f.L, eave);
        gb.tri(l, r2, top, [0, eave * sv], [f.L * su, eave * sv], [(f.L / 2) * su, ridge * sv]);
        if (o.farWall) F[o.farWall].tri(l, r2, top, [0, eave * sv], [f.L * su, eave * sv], [(f.L / 2) * su, ridge * sv]);
        if (o.farWall) quad(F[o.farWall], f, 0, 0, f.L, eave, 0, o.fsu ?? su, o.fsv ?? sv);
        res.ends.push({ f, k, type: 'gable', ridge, eave });
      } else res.ends.push({ f, k, type: 'none' });
    }
    res.slope = slope; res.yo = yo; res.off = off;
    return res;
  };

  // ---------- site ----------
  const roadW = (p) => p.hw === 'service' ? 6 : p.hw === 'residential' || p.hw === 'tertiary' || p.hw === 'secondary' ? 9.5 : p.hw === 'pedestrian' ? 7.5 : p.hw === 'cycleway' ? 2.8 : p.hw === 'path' ? 2 : 2.2;
  // OSM path/road ribbons within r of centre (skip steps); pedestrian promenades (3rd St Student Success Corridor) get concrete/cycleway, NOT highway double-yellow!
  const paths = (data, c, r, { yellow = ['residential', 'tertiary', 'secondary'], skip = () => false } = {}) => {
    for (const p of data.paths) {
      if (p.hw === 'steps' || skip(p) || !p.points.some(([x, z]) => Math.hypot(x - c[0], z - c[1]) < r)) continue;
      const pts = p.points.filter((q, i, a) => a.slice(Math.max(0, i - 1), i + 2).some(([x, z]) => Math.hypot(x - c[0], z - c[1]) < r + 40));
      const isPed = p.hw === 'pedestrian' || p.hw === 'footway' || p.hw === 'path';
      const isCyc = p.hw === 'cycleway';
      const street = /Street|Drive/.test(p.name || '');
      const road = !isPed && !isCyc && (p.kind === 'road' || street);
      const w = roadW(p);
      if (p.hw === 'pedestrian' && /3rd|Third/i.test(p.name || '')) {
        // 3rd St Student Success Corridor: broad concrete promenade + dedicated dark asphalt bike track with dashed white centre stripe
        ribbon(B.conc, pts, 8.8, 0.042, 0.3);
        ribbon(B.asph, offLine(pts, 1.8), 2.8, 0.048, 0.35);
        for (const sd of [-1.32, 1.32]) ribbon(B.mark, offLine(pts, 1.8 + sd), 0.09, 0.052, 1);
      } else if (isCyc) {
        ribbon(B.asph, pts, w, 0.046, 0.35);
        ribbon(B.mark, pts, 0.08, 0.051, 1);
      } else {
        ribbon(road ? B.asph : B.conc, pts, w, road ? 0.04 : 0.05, 0.3);
        if (road && yellow.includes(p.hw)) for (const sd of [-0.12, 0.12]) ribbon(B.yel, offLine(pts, sd), 0.1, 0.055, 1);
      }
    }
  };
  const lamp = (x, z, h = 4.2) => {
    cyl(B.iron, x, z, 0.13, 0, 0.5, 8, 0.1); cyl(B.iron, x, z, 0.065, 0.5, h - 0.7, 8, 0.05); cyl(B.iron, x, z, 0.12, h - 0.75, h - 0.6, 8);
    cyl(B.lampglass, x, z, 0.16, h - 0.6, h - 0.05, 6, 0.22); cyl(B.iron, x, z, 0.25, h - 0.05, h + 0.12, 6, 0.04);
  };
  const shrubs = (pts, r = 0.6, h = 0.8) => { for (const [x, z] of pts) { const g = 0.75 + R() * 0.3, c = [0.22 * g, 0.36 * g, 0.16 * g]; for (const [y0, y1, rr] of [[0, h * 0.55, r], [h * 0.55, h, r * 0.7]]) { for (let i = 0; i < 6; i++) { const a0 = (i / 6) * 6.283, a1 = ((i + 1) / 6) * 6.283, k0 = y0 ? r : r * 0.8; B.shrub.q([x + Math.cos(a1) * k0, y0, z + Math.sin(a1) * k0], [x + Math.cos(a0) * k0, y0, z + Math.sin(a0) * k0], [x + Math.cos(a0) * rr, y1, z + Math.sin(a0) * rr], [x + Math.cos(a1) * rr, y1, z + Math.sin(a1) * rr], 1, 1, undefined, c); } } B.shrub.col = c; fillPoly(B.shrub, Array.from({ length: 6 }, (_, i) => [x + Math.cos((i / 6) * 6.283) * r * 0.7, z + Math.sin((i / 6) * 6.283) * r * 0.7]), h, 1); B.shrub.col = null; } };

  // ---------- assemble ----------
  const finish = ({ solids, centre, trees = [], stats = {}, FARD = FAR, species, clear, view, replaces }) => {
    const near = new Group(), far = new Group();
    for (const b of Object.values(B_all())) if (b.p.length) near.add(b.mesh());
    for (const b of Object.values(Fb)) if (b.p.length) { const m = b.mesh(); m.castShadow = true; far.add(m); }
    near.add(extraNear); far.add(extraFar);
    const group = new Group(); group.name = id; group.add(near, far); near.name = id + '-near'; far.name = id + '-far';
    far.visible = FORCE_FAR; near.visible = !FORCE_FAR;
    const tg = trees.length ? buildWalkTrees({ species, trees: trees.map(([x, z, sp, scale]) => ({ x, z, ...(sp ? { sp } : {}), ...(scale ? { scale } : {}) })) }) : null; if (tg) { tg.name = 'props'; group.add(tg); }
    const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false; pump.name = 'lod-pump';
    pump.onBeforeRender = (r, sc, camera) => {
      if (!FORCE_FAR) { const d = Math.hypot(camera.position.x - centre[0], camera.position.z - centre[1]), f = d > FARD + (far.visible ? -12 : 0); far.visible = f; near.visible = !f; }
      tg?.update(camera);
    };
    group.add(pump);
    const tris = Object.values(B_all()).reduce((s, b) => s + b.tris, 0), trisFar = Object.values(Fb).reduce((s, b) => s + b.tris, 0);
    const draws = near.children.length, drawsFar = far.children.length;
    return { id, group, solids, ...(clear ? { clear } : {}), ...(view ? { view } : {}), ...(replaces ? { replaces } : {}), stats: { tris, trisFar, draws, drawsFar, trees: trees.length, ...stats }, update() {} };
  };
  const obox = (buf, x, z, a, hw, hd, y0, y1) => { const c = Math.cos(a), s = Math.sin(a), p = (u, v) => [x + c * u - s * v, z + s * u + c * v]; prism(buf, [p(-hw, -hd), p(hw, -hd), p(hw, hd), p(-hw, hd)], y0, y1, 1, 1, { bottom: y0 > 0.01 }); };
  const bench = (x, z, a, len = 1.8) => {
    const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, z + s * u + c * v];
    for (const u of [-len / 2 + 0.15, len / 2 - 0.15]) { const p = at(u, 0); obox(B.iron, p[0], p[1], a, 0.04, 0.28, 0, 0.45); const q = at(u, -0.25); obox(B.iron, q[0], q[1], a, 0.04, 0.04, 0.45, 0.85); }
    for (let i = 0; i < 4; i++) { const p = at(0, -0.2 + i * 0.13); obox(B.wood, p[0], p[1], a, len / 2, 0.05, 0.43, 0.47); }
    for (let i = 0; i < 2; i++) { const p = at(0, -0.27); obox(B.wood, p[0], p[1], a, len / 2, 0.025, 0.58 + i * 0.15, 0.68 + i * 0.15); }
  };
  // modern black perforated-metal backless plaza bench (Krach 3rd St promenade)
  const perfBench = (x, z, a, len = 1.8) => {
    const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, z + s * u + c * v];
    for (const u of [-len / 2 + 0.18, len / 2 - 0.18]) { const p = at(u, 0); obox(B.iron, p[0], p[1], a, 0.035, 0.24, 0, 0.44); }
    obox(B.iron, x, z, a, len / 2, 0.26, 0.43, 0.47);
  };
  // outdoor café bistro table + 3 orange/silver chairs (TSS 3rd St Market patio)
  const bistro = (x, z) => {
    cyl(B.silver, x, z, 0.035, 0, 0.73, 6); cyl(B.silver, x, z, 0.42, 0.73, 0.76, 10); cyl(B.silver, x, z, 0.24, 0, 0.025, 8);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094 + 0.4, cx = x + Math.cos(a) * 0.68, cz = z + Math.sin(a) * 0.68;
      obox(B.orange, cx, cz, -a + Math.PI / 2, 0.2, 0.2, 0.44, 0.47);
      const bx = cx + Math.cos(a) * 0.18, bz = cz + Math.sin(a) * 0.18;
      obox(B.orange, bx, bz, -a + Math.PI / 2, 0.2, 0.02, 0.47, 0.80);
      for (const [du, dv] of [[-0.16, -0.16], [0.16, -0.16], [0.16, 0.16], [-0.16, 0.16]]) cyl(B.silver, cx + du, cz + dv, 0.012, 0, 0.44, 4);
    }
  };
  // inverted-U black steel bike staple, yaw a
  const rack = (x, z, a, buf = B.iron) => { const c = Math.cos(a), s = Math.sin(a); for (const u of [-0.36, 0.36]) cyl(buf, x + c * u, z + s * u, 0.024, 0, 0.82, 6); obox(buf, x, z, a, 0.38, 0.024, 0.8, 0.85); };
  const bollard = (x, z, h = 0.95) => { cyl(B.iron, x, z, 0.095, 0, h, 8); cyl(B.iron, x, z, 0.095, h, h + 0.05, 8, 0.045); };
  const hydrant = (x, z) => { cyl(B.hydrant, x, z, 0.11, 0, 0.62, 8); cyl(B.hydrant, x, z, 0.13, 0.62, 0.74, 8, 0.06); obox(B.hydrant, x, z, 0, 0.18, 0.055, 0.42, 0.52); };
  const B_all = () => Ball;
  return { M, B, F, R, face, ringFaces, area, quad, wall, blk, win, curtain, pane, gcol, prism, box, cyl, wallQ, offsetRing, flatRoof, bar, paths, lamp, shrubs, obox, bench, perfBench, bistro, rack, bollard, hydrant, markPlaza: (tag, poly, kind) => markPlaza(mats._zone, tag, poly, kind), finish, extraNear, extraFar, fillPoly, ribbon, inPoly, distPath, FORCE_FAR };
}
export const upN = (a, b, c) => (c[0] - a[0]) * (b[2] - a[2]) - (c[2] - a[2]) * (b[0] - a[0]);
export const norm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
export const offLine = (pts, d) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = norm([b[0] - a[0], b[1] - a[1]]); return [p[0] - t[1] * d, p[1] + t[0] * d]; });
export const simplify = (ring, tol = 0.6) => { let r = ring.slice(); let ch = true; while (ch && r.length > 3) { ch = false; for (let i = 0; i < r.length; i++) { const p = r[(i - 1 + r.length) % r.length], c = r[i], q = r[(i + 1) % r.length]; if (distPath(c[0], c[1], [p, q]) < tol) { r.splice(i, 1); ch = true; break; } } } return r; };
