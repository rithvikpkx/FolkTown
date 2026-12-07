// alt/fields-corec shared sports-venue helpers (Alexander Field, Bittinger, Folk Field, Schwartz Tennis, intramural fields;
// importable by Rankin Track / Hull Field). Lives in lib/ so the hotspot glob does not register it.
//
// Everything is in world metres (x east, z south, y up) RELATIVE TO THE MODULE BASE: put the module group at y = site().baseY.
// Use together with the G5 kit:
//   import { kit } from './g5-farwest-kit.js';
//   import * as SP from './alt-fields-corec-sports.js';
//   const K = kit('my-venue', { ...SP.sportsMats(), myExtra: ... }, { FAR: 260 });
//   const { baseY, low } = SP.site(G, ring, 8);         // terrain base (median over ring) + flatten; low = depth (<= 0) of the lowest original ground
//   SP.stripes(K.B.grassA, K.B.grassB, ring, [1, 0], 5); // mowing stripes (two materials), any polygon, stripes across direction [dx, dz]
//   SP.line(K.B.line, pts, 0.1)                           // painted line ribbon (polyline), SP.arc(c, r, a0, a1, n) -> points
//   SP.soccer(K, c, ax, L, W) / SP.goal(K, c, ax) / SP.tennis(K, c, ax) / SP.diamond(K, home, u1, u3, opt)
//   SP.chainLink(K, pts, h, opt) / SP.net(K, pts, h, opt) / SP.padWall(K, pts, h, opt)
//   SP.tiers(K, pts, back, rows, opt)  -> stepped seating deck along a front polyline (rows step away to the `back` side)
//   SP.benches(K, pts, back, rows, opt) -> aluminium plank seats on a tiers() deck ; SP.chairs(K, list, opt) -> instanced chairbacks
//   SP.lightTower(K, x, z, h, aimX, aimZ, opt) / SP.scoreboard(K, x, z, yaw, w, h, y0, mat, opt)
//   SP.windscreen(K, pts, h, opt) (tennis), SP.cage(K, ring, h) (batting cage tunnel)
// Materials added by sportsMats(): grassA/grassB (natural turf stripes), turfA/turfB (synthetic), clay (infield), track (warning
// track), line (white paint), chain (chain-link, transparent), net (black netting), alu (aluminium planks), galv (galvanised
// steel), pad (outfield padding, dark green), corr (corrugated/ribbed metal panel, tint per use), lamp (emissive lamp face),
// seatRed/... are NOT defined: chairs() makes its own instanced material.
// Polygon offsets: ground layers are drawn at y 0.02 (fields) / 0.04 (lines) with polygonOffset so they never fight the terrain.
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';
import { fillPoly, ribbon, std, tex } from './common.js';

const DIR = 'hifi/alt-fields-corec-sports/';
const TX = new Map();
const t = (f, srgb = true) => { const k = f + srgb; if (!TX.has(k)) TX.set(k, tex(DIR + f, { srgb })); return TX.get(k); };
const POFF = (n = 2) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
export const PI = Math.PI;

/** material set for the sports kit (pass into kit(id, {...sportsMats(), ...})) */
export function sportsMats() {
  const nm = (m, s = 0.8) => { m.normalScale.set(s, -s); return m; };
  return {
    grassA: nm(std({ map: t('grass-c.jpg'), normalMap: t('grass-n.jpg', false), color: 0xcbdcaa, roughness: 0.95, ...POFF(1) }), 0.6),
    grassB: nm(std({ map: t('grass-c.jpg'), normalMap: t('grass-n.jpg', false), color: 0xb3c695, roughness: 0.95, ...POFF(1) }), 0.6),
    turfA: nm(std({ map: t('grass-c.jpg'), normalMap: t('grass-n.jpg', false), color: 0x8fb07a, roughness: 0.8, ...POFF(1) }), 0.4),
    turfB: nm(std({ map: t('grass-c.jpg'), normalMap: t('grass-n.jpg', false), color: 0x76966a, roughness: 0.8, ...POFF(1) }), 0.4),
    grassTop: nm(std({ map: t('grass-c.jpg'), normalMap: t('grass-n.jpg', false), color: 0xc6d8a5, roughness: 0.95, ...POFF(3) }), 0.6), // infield grass over the skin
    grassTopB: nm(std({ map: t('grass-c.jpg'), normalMap: t('grass-n.jpg', false), color: 0xadc290, roughness: 0.95, ...POFF(3) }), 0.6),
    clay: nm(std({ map: t('clay-c.jpg'), normalMap: t('clay-n.jpg', false), color: 0xd9a37e, roughness: 0.97, ...POFF(2) }), 0.5),
    track: nm(std({ map: t('gravel-c.jpg'), normalMap: t('gravel-n.jpg', false), color: 0xc98f6c, roughness: 0.97, ...POFF(2) }), 0.5),
    line: std({ color: 0xf2f2ee, roughness: 0.8, ...POFF(4) }),
    mark: std({ map: markTex(), color: 0xffffff, roughness: 0.8, transparent: true, depthWrite: false, ...POFF(4) }), // soft-edged painted lines, see mark()
    chain: std({ map: t('chain.png'), color: 0x9a9fa3, metalness: 0.5, roughness: 0.5, transparent: true, alphaTest: 0.08, depthWrite: false }),
    chainBlk: std({ map: t('chain.png'), color: 0x2a2c2e, metalness: 0.3, roughness: 0.6, transparent: true, alphaTest: 0.08, depthWrite: false }),
    net: std({ map: t('chain.png'), color: 0x151617, roughness: 0.9, transparent: true, opacity: 0.75, alphaTest: 0.05, depthWrite: false }),
    alu: std({ color: 0xd2d6da, roughness: 0.45, metalness: 0.35 }), // bleacher aluminium: metalness 0.75 mirrored the sky and read navy (Rankin round 3)
    galv: std({ color: 0xa3a8ab, roughness: 0.45, metalness: 0.7 }),
    pad: std({ color: 0x23352a, roughness: 0.85 }),
    corr: nm(std({ map: t('corr-c.jpg'), normalMap: t('corr-n.jpg', false), color: 0xffffff, roughness: 0.5, metalness: 0.35 }), 1),
    lamp: std({ color: 0xf6f4ea, emissive: 0x8a8678, roughness: 0.25 }),
    wind: std({ color: 0x1d2a22, roughness: 0.95 }), // windscreen fabric (dark green)
  };
}

/** ribbed metal panel material with its own tint (roofs, soffits, cladding); rough/metal overridable */
export const corrMat = (color, { rough = 0.5, metal = 0.35, ns = 1, ...o } = {}) => { const m = std({ map: t('corr-c.jpg'), normalMap: t('corr-n.jpg', false), color, roughness: rough, metalness: metal, ...o }); m.normalScale.set(ns, -ns); return m; };
/** turf/grass material with its own tint (offset level n: 1 field, 3 over the infield skin) */
export const grassMat = (color, n = 1, { rough = 0.95, ns = 0.6 } = {}) => { const m = std({ map: t('grass-c.jpg'), normalMap: t('grass-n.jpg', false), color, roughness: rough, ...POFF(n) }); m.normalScale.set(ns, -ns); return m; };

/**
 * Terrain base for a venue: median ground over `ring`, then flatten the ring to it (smoothstep blend metres outside).
 * Returns { baseY, low } where low (<= 0) is the lowest original ground under the ring relative to baseY (for plinths/footings).
 * G may be {} (demo page) or the terrain may not cover the area yet: falls back to 0.
 */
export function site(G, ring, blend = 6, { flatten = true } = {}) {
  const T = G && G.terrain;
  if (!T || T.flat || typeof T.footprintBaseY !== 'function') return { baseY: 0, low: 0 };
  let baseY = 0, low = 0;
  try {
    baseY = T.footprintBaseY(ring);
    if (!isFinite(baseY)) return { baseY: 0, low: 0 };
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    let m = Infinity;
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) m = Math.min(m, T.heightAt(x0 + ((x1 - x0) * i) / 12, z0 + ((z1 - z0) * j) / 12));
    low = Math.min(0, m - baseY);
    if (flatten && typeof T.flattenPoly === 'function') T.flattenPoly(ring, baseY, blend);
  } catch { return { baseY: 0, low: 0 }; }
  return { baseY, low };
}

// ---------- 2D helpers ----------
export const arc = (c, r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; });
export const add = (p, u, s) => [p[0] + u[0] * s, p[1] + u[1] * s];
/** local frame at origin o with unit axis u ([x,z]); v = u rotated +90 deg (x->z). L(a, b) -> world [x,z] */
export const frame = (o, u) => { const l = Math.hypot(u[0], u[1]); const U = [u[0] / l, u[1] / l], V = [-U[1], U[0]]; return { o, u: U, v: V, L: (a, b) => [o[0] + U[0] * a + V[0] * b, o[1] + U[1] * a + V[1] * b] }; };
export const rectRing = (fr, a0, b0, a1, b1) => [fr.L(a0, b0), fr.L(a1, b0), fr.L(a1, b1), fr.L(a0, b1)];
const offPts = (pts, d) => pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  if (i > 0 && i < pts.length - 1) { // mitred
    const t0 = nrm([p[0] - a[0], p[1] - a[1]]), t1 = nrm([b[0] - p[0], b[1] - p[1]]), n0 = [-t0[1], t0[0]], n1 = [-t1[1], t1[0]], m = nrm([n0[0] + n1[0], n0[1] + n1[1]]), k = 1 / Math.max(0.4, m[0] * n0[0] + m[1] * n0[1]);
    return [p[0] + m[0] * d * k, p[1] + m[1] * d * k];
  }
  const tt = nrm([b[0] - a[0], b[1] - a[1]]); return [p[0] - tt[1] * d, p[1] + tt[0] * d];
});
export { offPts as offset };
const nrm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
export const plen = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
/** point + unit tangent at arc length s along a polyline */
export function at(pts, s) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + l >= s - 1e-6 || i === pts.length - 1) { const f = l ? Math.min(1, Math.max(0, (s - acc) / l)) : 0; return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], t: nrm([b[0] - a[0], b[1] - a[1]]) }; } acc += l; }
  return { p: pts[0], t: [1, 0] };
}
/** resample a polyline every ~`step` metres (keeps the end points) -> [{p:[x,z], t:[tx,tz]}] */
export function along(pts, step, { start = 0, ends = true } = {}) {
  const out = [], L = plen(pts); if (L < 1e-6) return out;
  const n = Math.max(1, Math.round((L - start) / step));
  for (let i = ends ? 0 : 1; i <= (ends ? n : n - 1); i++) out.push(at(pts, start + ((L - start) * i) / n));
  return out;
}

// Sutherland-Hodgman clip of ring by half-plane n.p >= k
function clipHalf(ring, n, k) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], da = a[0] * n[0] + a[1] * n[1] - k, db = b[0] * n[0] + b[1] * n[1] - k;
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) { const f = da / (da - db); out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
  }
  return out;
}
export const clipBand = (ring, n, k0, k1) => { const a = clipHalf(ring, n, k0); return a.length > 2 ? clipHalf(a, [-n[0], -n[1]], -k1) : []; };
/** mowing stripes: ring filled alternately with bufA/bufB in bands `w` wide across direction dir (stripes run perpendicular to dir) */
export function stripes(bufA, bufB, ring, dir, w, y = 0.02, { phase = 0, s = 0.25 } = {}) {
  const n = nrm(dir), ds = ring.map(([x, z]) => x * n[0] + z * n[1]), lo = Math.min(...ds), hi = Math.max(...ds);
  const k0 = Math.floor((lo - phase) / w) * w + phase;
  for (let k = k0, i = Math.round((k0 - phase) / w); k < hi; k += w, i++) { const r = clipBand(ring, n, k, k + w); if (r.length > 2) fillPoly(i & 1 ? bufB : bufA, r, y, s); }
}
export const fill = (buf, ring, y = 0.02, s = 0.25) => fillPoly(buf, ring, y, s);
/** checkerboard mowing pattern: squares w x w aligned to unit dirs a and b (e.g. the two foul lines), origin o */
export function checker(bufA, bufB, ring, a, b, w, y = 0.02, { o = [0, 0], s = 0.25 } = {}) {
  const na = nrm(a), nb = nrm(b), pa = o[0] * na[0] + o[1] * na[1], pb = o[0] * nb[0] + o[1] * nb[1];
  const da = ring.map(([x, z]) => x * na[0] + z * na[1]), lo = Math.min(...da), hi = Math.max(...da);
  for (let i = Math.floor((lo - pa) / w); pa + i * w < hi; i++) {
    const band = clipBand(ring, na, pa + i * w, pa + (i + 1) * w); if (band.length < 3) continue;
    const db = band.map(([x, z]) => x * nb[0] + z * nb[1]), l2 = Math.min(...db), h2 = Math.max(...db);
    for (let j = Math.floor((l2 - pb) / w); pb + j * w < h2; j++) { const r = clipBand(band, nb, pb + j * w, pb + (j + 1) * w); if (r.length > 2) fillPoly((i + j) & 1 ? bufB : bufA, r, y, s); }
  }
}
/** strip between two polylines of equal length (outer[i] <-> inner[i]) at height y (e.g. a warning track between a ring and its inset) */
export function band(buf, outer, inner, y = 0.02, s = 0.25) {
  for (let i = 0; i + 1 < outer.length; i++) { const a = outer[i], b = outer[i + 1], c = inner[i + 1], d = inner[i]; buf.tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [a[0] * s, a[1] * s], [b[0] * s, b[1] * s], [c[0] * s, c[1] * s]); buf.tri([a[0], y, a[1]], [c[0], y, c[1]], [d[0], y, d[1]], [a[0] * s, a[1] * s], [c[0] * s, c[1] * s], [d[0] * s, d[1] * s]); }
}
/** solid wall of thickness t centred on polyline pts, y0..y1, with an optional cap material; su/sv uv per metre (brick: 1/1.9, 1/0.95) */
export function wallLine(K, buf, pts, y0, y1, { t = 0.3, cap, su = 1, sv = 1, far } = {}) {
  const A = offPts(pts, t / 2), B2 = offPts(pts, -t / 2), cb = cap || buf; let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), uv = [[acc * su, y0 * sv], [(acc + L) * su, y0 * sv], [(acc + L) * su, y1 * sv], [acc * su, y1 * sv]];
    buf.q([A[i][0], y0, A[i][1]], [A[i + 1][0], y0, A[i + 1][1]], [A[i + 1][0], y1, A[i + 1][1]], [A[i][0], y1, A[i][1]], 1, 1, uv);
    buf.q([B2[i + 1][0], y0, B2[i + 1][1]], [B2[i][0], y0, B2[i][1]], [B2[i][0], y1, B2[i][1]], [B2[i + 1][0], y1, B2[i + 1][1]], 1, 1, uv);
    cb.q([A[i][0], y1, A[i][1]], [A[i + 1][0], y1, A[i + 1][1]], [B2[i + 1][0], y1, B2[i + 1][1]], [B2[i][0], y1, B2[i][1]], 1, 1);
    if (far) far.q([pts[i][0], y0, pts[i][1]], [pts[i + 1][0], y0, pts[i + 1][1]], [pts[i + 1][0], y1, pts[i + 1][1]], [pts[i][0], y1, pts[i][1]], 1, 1);
    acc += L;
  }
  for (const e of [0, pts.length - 1]) buf.q([A[e][0], y0, A[e][1]], [B2[e][0], y0, B2[e][1]], [B2[e][0], y1, B2[e][1]], [A[e][0], y1, A[e][1]], 1, 1);
  return { a: A, b: B2 };
}
/** decal along a polyline (u 0..1 over its length from pts[0]), y0..y1, pushed `o` metres along the left normal (offset()) */
export function decal(buf, pts, y0, y1, o = 0.03) {
  const p = o ? offPts(pts, o) : pts, L = plen(p); let acc = 0;
  for (let i = 0; i + 1 < p.length; i++) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); buf.q([p[i][0], y0, p[i][1]], [p[i + 1][0], y0, p[i + 1][1]], [p[i + 1][0], y1, p[i + 1][1]], [p[i][0], y1, p[i][1]], 1, 1, [[acc / L, 0], [(acc + l) / L, 0], [(acc + l) / L, 1], [acc / L, 1]]); acc += l; }
}
/** sub-polyline between arc lengths s0..s1 */
export function slice(pts, s0, s1, step = 1e9) { const out = [at(pts, s0).p]; let acc = 0; for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc > s0 + 1e-6 && acc < s1 - 1e-6) out.push(pts[i]); } out.push(at(pts, s1).p); return step < 1e9 ? along(out, step).map((q) => q.p) : out; }
/** text canvas material: draw lines of text (fill colour, font) centred; transparent background unless bg */
export function textMat(w, h, text, { font = 'bold 96px Arial', color = '#fff', bg = null, stroke = null, lw = 0, emissive = false, ...o } = {}) {
  const draw = (c, W, H) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, H); } c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; const ls = String(text).split('\n'); ls.forEach((l, i) => { const y = (H * (i + 0.5)) / ls.length; if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.strokeText(l, W / 2, y); } c.fillStyle = color; c.fillText(l, W / 2, y); }); };
  return emissive ? emissiveMat(w, h, draw, o) : canvasMat(w, h, draw, { ...o, mat: bg ? { ...o.mat } : { transparent: true, alphaTest: 0.4, ...o.mat } });
}
/** painted line along a polyline (closed: repeat the first point) */
export const line = (buf, pts, w = 0.1, y = 0.04) => ribbon(buf, pts, w, y, 1);
// Painted field lines. A bare w-wide ribbon is sub-pixel beyond ~30 m and aliases into white speckles (Hull/Rankin round 3); mark()
// draws a ribbon MK times wider whose texture holds the line in its centre 1/MK, so the mipmaps fade it to a faint tint instead.
const MK = 5;
let MTX = null;
function markTex() {
  if (MTX) return MTX;
  const c = document.createElement('canvas'); c.width = 4; c.height = 160; const g = c.getContext('2d');
  g.clearRect(0, 0, 4, 160); g.fillStyle = '#f2f2ee'; g.fillRect(0, 64, 4, 32);
  MTX = new CanvasTexture(c); MTX.colorSpace = SRGBColorSpace; MTX.wrapS = RepeatWrapping; MTX.anisotropy = 16; return MTX;
}
export const mark = (K, pts, w = 0.1, y = 0.04) => ribbon(K.B.mark, pts, w * MK, y, 1 / (w * MK));
export const rectLines = (buf, fr, a0, b0, a1, b1, w = 0.1, y = 0.04) => { const r = rectRing(fr, a0, b0, a1, b1); line(buf, [...r, r[0]], w, y); };

// ---------- field markings ----------
/** soccer pitch markings + goals. c centre, ax unit along the length, L length (goal line to goal line), W width */
export function soccer(K, c, ax, L = 109.7, W = 68.6, { y = 0.04, w = 0.12, goals = true, buf } = {}) {
  const b = buf || K.B.line, F = frame(c, ax), hl = L / 2, hw = W / 2;
  const line = buf ? (bf, pts, ww, yy) => ribbon(bf, pts, ww, yy, 1) : (_bf, pts, ww, yy) => mark(K, pts, ww, yy);
  const rectLines = (bf, fr, a0, b0, a1, b1, ww, yy) => { const r = rectRing(fr, a0, b0, a1, b1); line(bf, [...r, r[0]], ww, yy); };
  rectLines(b, F, -hl, -hw, hl, hw, w, y);
  line(b, [F.L(0, -hw), F.L(0, hw)], w, y);
  line(b, closed(arc(c, 9.15, 0, 2 * PI, 48)), w, y);
  for (const sd of [-1, 1]) {
    const g = hl * sd;
    line(b, [F.L(g, -20.16), F.L(g - sd * 16.5, -20.16), F.L(g - sd * 16.5, 20.16), F.L(g, 20.16)], w, y);
    line(b, [F.L(g, -9.16), F.L(g - sd * 5.5, -9.16), F.L(g - sd * 5.5, 9.16), F.L(g, 9.16)], w, y);
    const ps = F.L(g - sd * 11, 0); fillPoly(b, arc(ps, 0.15, 0, 2 * PI, 8), y, 1);
    // penalty arc outside the box (r 9.15 around the spot)
    const a = Math.acos(5.5 / 9.15), base = Math.atan2(-sd * F.u[1], -sd * F.u[0]);
    line(b, arc(ps, 9.15, base - a, base + a, 16), w, y);
    for (const sw of [-1, 1]) { const cc = F.L(g, sw * hw), a0 = Math.atan2(-sd * F.u[1], -sd * F.u[0]), a1 = Math.atan2(-sw * F.v[1], -sw * F.v[0]); let d = a1 - a0; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; line(b, arc(cc, 1, a0, a0 + d, 6), w, y); }
    if (goals) goal(K, F.L(g, 0), [sd * F.u[0], sd * F.u[1]]);
  }
}
const closed = (p) => [...p, p[0]];
/** soccer goal on the goal line at c, `out` = unit vector pointing away from the field (behind the goal). White posts, black net */
export function goal(K, c, out, { w = 7.32, h = 2.44, depth = 2.0, r = 0.06 } = {}) {
  const F = frame(c, out), P = (a, b) => F.L(a, b);
  for (const s of [-w / 2, w / 2]) { const p = P(0, s); K.cyl(K.B.white, p[0], p[1], r, 0, h, 8); }
  const tb = P(0, -w / 2), te = P(0, w / 2); bar3(K.B.white, [tb[0], h, tb[1]], [te[0], h, te[1]], r);
  // net: back + sides + roof (sloped), on thin dark frame
  const q = (a, b, c2, d) => K.B.net.q(a, b, c2, d, 1.6, 1.6);
  const p3 = (a, b, y) => { const p = P(a, b); return [p[0], y, p[1]]; };
  q(p3(depth, -w / 2, 0), p3(depth, w / 2, 0), p3(depth * 0.55, w / 2, h), p3(depth * 0.55, -w / 2, h));
  q(p3(0, -w / 2, h), p3(0, w / 2, h), p3(depth * 0.55, w / 2, h), p3(depth * 0.55, -w / 2, h));
  for (const s of [-w / 2, w / 2]) { K.B.net.q(p3(0, s, 0), p3(depth, s, 0), p3(depth * 0.55, s, h), p3(0, s, h), 1.6, 1.6); }
  for (const s of [-w / 2, w / 2]) { bar3(K.B.iron, p3(0, s, 0), p3(depth, s, 0), 0.025); bar3(K.B.iron, p3(depth, s, 0), p3(depth * 0.55, s, h), 0.025); }
  bar3(K.B.iron, p3(depth, -w / 2, 0), p3(depth, w / 2, 0), 0.025);
}
/** tennis court markings (doubles 23.77 x 10.97) + net. c centre, ax unit along the length */
export function tennis(K, c, ax, { y = 0.04, w = 0.05, net = true, buf } = {}) {
  const b = buf || K.B.line, F = frame(c, ax), hl = 11.885, hd = 5.485, hs = 4.115;
  const line = buf ? (bf, pts, ww, yy) => ribbon(bf, pts, ww, yy, 1) : (_bf, pts, ww, yy) => mark(K, pts, ww, yy);
  const rectLines = (bf, fr, a0, b0, a1, b1, ww, yy) => { const r = rectRing(fr, a0, b0, a1, b1); line(bf, [...r, r[0]], ww, yy); };
  rectLines(b, F, -hl, -hd, hl, hd, w, y);
  for (const s of [-hs, hs]) line(b, [F.L(-hl, s), F.L(hl, s)], w, y);
  for (const s of [-6.4, 6.4]) line(b, [F.L(s, -hs), F.L(s, hs)], w, y);
  line(b, [F.L(-6.4, 0), F.L(6.4, 0)], w, y);
  for (const s of [-hl, hl]) line(b, [F.L(s, 0), F.L(s - Math.sign(s) * 0.1, 0)], w, y);
  if (!net) return;
  const pa = F.L(0, -hd - 0.914), pb = F.L(0, hd + 0.914);
  for (const p of [pa, pb]) K.cyl(K.B.iron, p[0], p[1], 0.04, 0, 1.07, 8);
  const p3 = (a, bb, yy) => { const p = F.L(a, bb); return [p[0], yy, p[1]]; };
  K.B.net.q(p3(0, -hd - 0.914, 0.02), p3(0, hd + 0.914, 0.02), p3(0, hd + 0.914, 1.0), p3(0, -hd - 0.914, 0.914), 2.4, 2.4);
  K.B.white.q(p3(0, -hd - 0.914, 1.0), p3(0, 0, 0.914), p3(0, 0, 0.98), p3(0, -hd - 0.914, 1.07), 1, 1);
  K.B.white.q(p3(0, 0, 0.914), p3(0, hd + 0.914, 1.0), p3(0, hd + 0.914, 1.07), p3(0, 0, 0.98), 1, 1);
  K.B.white.q(p3(0, -0.025, 0.02), p3(0, 0.025, 0.02), p3(0, 0.025, 0.914), p3(0, -0.025, 0.914), 1, 1);
}
/**
 * baseball/softball diamond markings + bases + plate + rubber + bullpen-free mound top. home [x,z]; u1/u3 unit vectors of the
 * first- and third-base foul lines; opt.base 27.43 (baseball) / 18.29 (softball); f1/f3 foul line lengths to the wall.
 * Returns { b1, b2, b3, mound } world points.
 */
export function diamond(K, home, u1, u3, { base = 27.43, f1 = 100, f3 = 100, mound = 18.44, y = 0.045, w = 0.1, softball = false } = {}) {
  const b = K.B.line, P = (s1, s3) => [home[0] + u1[0] * s1 + u3[0] * s3, home[1] + u1[1] * s1 + u3[1] * s3];
  const line = (_bf, pts, ww, yy) => mark(K, pts, ww, yy);
  line(b, [P(0.3, 0), P(f1, 0)], w, y); line(b, [P(0, 0.3), P(0, f3)], w, y);
  const d = [(u1[0] + u3[0]) / Math.SQRT2, (u1[1] + u3[1]) / Math.SQRT2], c = [-d[1], d[0]];
  const H = (a, bb) => [home[0] + d[0] * a + c[0] * bb, home[1] + d[1] * a + c[1] * bb]; // a toward the mound, b across
  // batter's boxes (1.22 x 1.83, 0.15 from plate) and catcher's box
  for (const s of [-1, 1]) { const bx = s * (0.22 + 0.15 + 0.61); line(b, closed([H(-0.9, bx - 0.61), H(-0.9, bx + 0.61), H(0.93, bx + 0.61), H(0.93, bx - 0.61)]), 0.07, y); }
  line(b, [H(-0.9, -0.55), H(-3.0, -0.55), H(-3.0, 0.55), H(-0.9, 0.55)], 0.07, y);
  // coaches' boxes
  for (const [u, uo] of [[u1, u3], [u3, u1]]) {
    const o = (s, t2) => [home[0] + u[0] * s - uo[0] * t2, home[1] + u[1] * s - uo[1] * t2];
    line(b, [o(base * 0.66, 4.6), o(base * 0.66 + 6.1, 4.6), o(base * 0.66 + 6.1, 4.6 + 3.05)], 0.07, y);
  }
  // home plate (pentagon 0.43 wide), bases (0.38 square), pitcher's rubber
  const hp = [H(0, 0), H(0.215, -0.215), H(0.43, -0.215), H(0.43, 0.215), H(0.215, 0.215)];
  fillPoly(K.B.white, hp, y + 0.01, 1);
  const b1 = P(base, 0), b3 = P(0, base), b2 = P(base, base), m = H(mound, 0);
  for (const q of [b1, b2, b3]) K.obox(K.B.white, q[0], q[1], Math.atan2(d[1], d[0]) + PI / 4, 0.19, 0.19, 0.0, 0.1);
  K.obox(K.B.white, m[0], m[1], Math.atan2(c[1], c[0]), 0.305, 0.075, softball ? 0.0 : 0.25, softball ? 0.06 : 0.3);
  return { b1, b2, b3, mound: m, H, P };
}

// ---------- fences, nets, walls ----------
function bar3(buf, a, b, r, n = 4) { // thin prism between 3D points a, b (square-ish section)
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d); if (L < 1e-4) return;
  const t = d.map((v) => v / L), up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let s = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const sl = Math.hypot(...s); s = s.map((v) => v / sl);
  const w = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
  const ring = Array.from({ length: n }, (_, i) => { const an = (i / n) * 2 * PI + PI / n; return [Math.cos(an) * r, Math.sin(an) * r]; });
  for (let i = 0; i < n; i++) {
    const [c0, s0] = ring[i], [c1, s1] = ring[(i + 1) % n];
    const o0 = [s[0] * c0 + w[0] * s0, s[1] * c0 + w[1] * s0, s[2] * c0 + w[2] * s0], o1 = [s[0] * c1 + w[0] * s1, s[1] * c1 + w[1] * s1, s[2] * c1 + w[2] * s1];
    buf.q([a[0] + o0[0], a[1] + o0[1], a[2] + o0[2]], [a[0] + o1[0], a[1] + o1[1], a[2] + o1[2]], [b[0] + o1[0], b[1] + o1[1], b[2] + o1[2]], [b[0] + o0[0], b[1] + o0[1], b[2] + o0[2]], 1, 1);
  }
}
export { bar3 };
/** chain-link fence along pts: mesh panel (y0..y0+h), posts every `post` m, top rail. opt.black for black vinyl-coated */
export function chainLink(K, pts, h, { y0 = 0, post = 3, black = false, rail = true, mid = false, postBuf, far = false } = {}) {
  const mesh = black ? K.B.chainBlk : K.B.chain, pb = postBuf || (black ? K.B.iron : K.B.galv), s = 1 / 0.6;
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-3) continue;
    mesh.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y0 + h, b[1]], [a[0], y0 + h, a[1]], 1, 1, [[acc * s, 0], [(acc + L) * s, 0], [(acc + L) * s, h * s], [acc * s, h * s]]);
    acc += L;
    if (rail) bar3(pb, [a[0], y0 + h, a[1]], [b[0], y0 + h, b[1]], 0.025);
    if (mid) bar3(pb, [a[0], y0 + h * 0.5, a[1]], [b[0], y0 + h * 0.5, b[1]], 0.02);
    if (far) K.F[black ? 'iron' : 'galv'].q([a[0], y0 + h - 0.06, a[1]], [b[0], y0 + h - 0.06, b[1]], [b[0], y0 + h, b[1]], [a[0], y0 + h, a[1]], 1, 1);
  }
  for (const { p } of along(pts, post)) K.cyl(pb, p[0], p[1], 0.04, y0, y0 + h + 0.05, 6);
}
/** black netting (backstops, barrier nets) on tall poles every `post` m */
export function net(K, pts, h, { y0 = 0, post = 9, poleR = 0.16, poleBuf, cable = true, far = false } = {}) {
  const pb = poleBuf || K.B.iron, s = 1 / 0.35; let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-3) continue;
    K.B.net.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y0 + h, b[1]], [a[0], y0 + h, a[1]], 1, 1, [[acc * s, 0], [(acc + L) * s, 0], [(acc + L) * s, h * s], [acc * s, h * s]]);
    if (cable) bar3(pb, [a[0], y0 + h, a[1]], [b[0], y0 + h, b[1]], 0.02, 3);
    acc += L;
  }
  for (const { p } of along(pts, post)) { K.cyl(pb, p[0], p[1], poleR, y0, y0 + h + 0.3, 8, poleR * 0.7); if (far) K.F.iron.q([p[0] - 0.15, 0, p[1]], [p[0] + 0.15, 0, p[1]], [p[0] + 0.15, h, p[1]], [p[0] - 0.15, h, p[1]], 1, 1); }
}
/** padded outfield wall: front pad (field side = left of the polyline direction unless side=-1), thickness t, cap */
export function padWall(K, pts, h, { t = 0.35, side = 1, buf, capBuf, far = true } = {}) {
  const pad = buf || K.B.pad, cap = capBuf || K.B.dark, back = offPts(pts, -side * t);
  const P3 = (p, y) => [p[0], y, p[1]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], c = back[i + 1], d = back[i];
    pad.q(P3(a, 0), P3(b, 0), P3(b, h), P3(a, h), 1, 1);
    K.B.dark.q(P3(c, 0), P3(d, 0), P3(d, h), P3(c, h), 1, 1);
    cap.q(P3(a, h), P3(b, h), P3(c, h), P3(d, h), 1, 1);
    if (far) K.F.pad.q(P3(a, 0), P3(b, 0), P3(b, h), P3(a, h), 1, 1);
  }
  return back;
}
/** tennis windscreen (dark green/black mesh fabric) on a chain-link line: opaque-ish band y0..y0+h */
export function windscreen(K, pts, h, { y0 = 0.1, buf } = {}) {
  const b = buf || K.B.wind;
  for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], c = pts[i + 1]; b.q([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y0 + h, c[1]], [a[0], y0 + h, a[1]], 1, 1); }
}
/** batting cage tunnel: netting over a pole frame around a rectangle ring (4 corners), height h */
export function cage(K, ring, h, { post = 4 } = {}) {
  const [a, b, c, d] = ring, P3 = (p, y) => [p[0], y, p[1]];
  net(K, [a, b, c, d, a], h, { post, poleR: 0.05, cable: true });
  K.B.net.q(P3(a, h), P3(b, h), P3(c, h), P3(d, h), 2, 2);
}

// ---------- seating ----------
/**
 * stepped seating deck along a front polyline `pts` (field side). `back` = +1/-1: which side of the polyline (left-normal of the
 * direction) the rows climb toward. rows: number of rows; opt.d tread depth, opt.rise per row, opt.y0 front lip height above ground,
 * opt.buf deck material (default precast concrete), opt.under ('wall' closes the back/front down to opt.ground, 'open' leaves
 * the underside for an aluminium frame drawn with legs), opt.ends close the two ends. Returns { rowLines: [{pts, y}], backPts, top }
 */
export function tiers(K, pts, back, rows, { d = 0.85, rise = 0.4, y0 = 0.5, buf, riserBuf, under = 'wall', ground = -1.2, ends = true, legs = 3, far = true, farBuf = 'precast' } = {}) {
  const tb = buf || K.B.precast, rb = riserBuf || tb, P3 = (p, y) => [p[0], y, p[1]], rowLines = [];
  const line0 = (k) => offPts(pts, back * d * k);
  let prev = line0(0);
  // front wall from ground to y0
  for (let i = 0; i + 1 < pts.length; i++) rb.q(P3(prev[i + 1], ground), P3(prev[i], ground), P3(prev[i], y0), P3(prev[i + 1], y0), 1, 1);
  for (let r = 0; r < rows; r++) {
    const yA = y0 + rise * r, yB = yA + rise, cur = line0(r + 1);
    for (let i = 0; i + 1 < pts.length; i++) {
      if (r > 0) rb.q(P3(prev[i + 1], yA - rise), P3(prev[i], yA - rise), P3(prev[i], yA), P3(prev[i + 1], yA), 1, 1);
      tb.q(P3(prev[i], yA), P3(prev[i + 1], yA), P3(cur[i + 1], yA), P3(cur[i], yA), 1, 1);
    }
    rowLines.push({ pts: offPts(pts, back * d * (r + 0.5)), y: yA, front: prev, rear: cur });
    prev = cur;
  }
  const top = y0 + rise * (rows - 1);
  // last riser up to the top tread + back wall
  for (let i = 0; i + 1 < pts.length; i++) rb.q(P3(prev[i], ground), P3(prev[i + 1], ground), P3(prev[i + 1], top + 0.3), P3(prev[i], top + 0.3), 1, 1);
  if (under === 'open') for (const k of [0, rows]) for (const { p } of along(line0(k), legs)) K.cyl(K.B.galv, p[0], p[1], 0.05, ground, y0 + rise * Math.max(0, k - 1), 4);
  if (ends) for (const e of [0, pts.length - 1]) {
    for (let r = 0; r < rows; r++) {
      const a = offPts(pts, back * d * r)[e], b = offPts(pts, back * d * (r + 1))[e], yT = y0 + rise * r;
      rb.q(P3(a, ground), P3(b, ground), P3(b, yT), P3(a, yT), 1, 1);
    }
  }
  if (far) {
    const fb = K.F[farBuf], last = line0(rows);
    for (let i = 0; i + 1 < pts.length; i++) {
      fb.q(P3(pts[i], y0), P3(pts[i + 1], y0), P3(last[i + 1], top), P3(last[i], top), 1, 1);
      fb.q(P3(last[i], 0), P3(last[i + 1], 0), P3(last[i + 1], top + 0.3), P3(last[i], top + 0.3), 1, 1);
    }
  }
  return { rowLines, backPts: prev, top, frontPts: pts };
}
/** aluminium plank bench seats on tiers() rows (two 0.25 m planks per row + footboard). rowsFrom/rowsTo select rows */
export function benches(K, T, { seatH = 0.43, buf, from = 0, to = 1e9, foot = true, back = 0 } = {}) {
  const b = buf || K.B.alu, P3 = (p, y) => [p[0], y, p[1]];
  T.rowLines.forEach((r, k) => {
    if (k < from || k > to) return;
    const s0 = r.rear.map((p, i) => [p[0] * 0.62 + r.front[i][0] * 0.38, p[1] * 0.62 + r.front[i][1] * 0.38]), s1 = r.rear.map((p, i) => [p[0] * 0.92 + r.front[i][0] * 0.08, p[1] * 0.92 + r.front[i][1] * 0.08]);
    for (let i = 0; i + 1 < s0.length; i++) {
      const y = r.y + seatH;
      b.q(P3(s0[i], y), P3(s0[i + 1], y), P3(s1[i + 1], y), P3(s1[i], y), 1, 1);
      b.q(P3(s0[i + 1], y - 0.05), P3(s0[i], y - 0.05), P3(s0[i], y), P3(s0[i + 1], y), 1, 1);
      if (foot) { const f0 = r.front.map((p, j) => [p[0] * 0.85 + r.rear[j][0] * 0.15, p[1] * 0.85 + r.rear[j][1] * 0.15]), f1 = r.front.map((p, j) => [p[0] * 0.6 + r.rear[j][0] * 0.4, p[1] * 0.6 + r.rear[j][1] * 0.4]); b.q(P3(f0[i], r.y + 0.02), P3(f0[i + 1], r.y + 0.02), P3(f1[i + 1], r.y + 0.02), P3(f1[i], r.y + 0.02), 1, 1); }
    }
  });
}
/** chairback seat geometry (seat pan + back + standard), ~14 tris, origin at the floor, facing +x */
function chairGeo(w = 0.46) {
  const p = [], q = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d), hw = w / 2 - 0.02;
  q([0.05, 0.42, -hw], [0.05, 0.42, hw], [-0.38, 0.45, hw], [-0.38, 0.45, -hw]); // seat
  q([0.05, 0.36, -hw], [0.05, 0.36, hw], [0.05, 0.42, hw], [0.05, 0.42, -hw]); // seat lip
  q([-0.38, 0.45, -hw], [-0.38, 0.45, hw], [-0.46, 0.86, hw], [-0.46, 0.86, -hw]); // back front
  q([-0.42, 0.45, hw], [-0.42, 0.45, -hw], [-0.5, 0.86, -hw], [-0.5, 0.86, hw]); // back rear
  q([-0.46, 0.86, -hw], [-0.46, 0.86, hw], [-0.5, 0.86, hw], [-0.5, 0.86, -hw]); // back top
  q([-0.2, 0, -0.03], [-0.2, 0, 0.03], [-0.2, 0.42, 0.03], [-0.2, 0.42, -0.03]); // standard
  q([-0.2, 0, 0.03], [-0.2, 0, -0.03], [-0.2, 0.42, -0.03], [-0.2, 0.42, 0.03]);
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
/**
 * instanced chairback seats. list: [{ pts: polyline, y, toward?: [x,z] | face?: [nx,nz] }] (one entry per row; e.g. tiers().rowLines
 * mapped with a facing point). opt.w seat width, opt.color (or opt.colors: fn(i,row) -> hex), opt.gaps: [[s0,s1]...] aisles along each row.
 */
export function chairs(K, list, { w = 0.5, color = 0x1b1c1e, colorFn, gaps = [], inset = 0.3 } = {}) {
  const m4 = new Matrix4(), q = new Quaternion(), Y = new Vector3(0, 1, 0), items = [];
  list.forEach((r, ri) => {
    const L = plen(r.pts), n = Math.floor((L - inset * 2) / w), s0 = (L - n * w) / 2;
    for (let k = 0; k < n; k++) items.push({ p: at(r.pts, s0 + w * (k + 0.5)).p, r, ri });
  });
  const real = items.filter(({ p, r }) => { const g = r.gaps || gaps; if (!g.length) return true; const s = projS(r.pts, p); return !g.some(([a, b]) => s > a && s < b); });
  const im = new InstancedMesh(chairGeo(w), std({ color: 0xffffff, roughness: 0.55 }), Math.max(1, real.length));
  const cc = new Color();
  real.forEach(({ p, r, ri }, i) => {
    let fx, fz; if (r.toward) { fx = r.toward[0] - p[0]; fz = r.toward[1] - p[1]; } else { fx = r.face[0]; fz = r.face[1]; }
    q.setFromAxisAngle(Y, Math.atan2(-fz, fx));
    m4.compose(new Vector3(p[0], r.y, p[1]), q, new Vector3(1, 1, 1)); im.setMatrixAt(i, m4);
    im.setColorAt(i, cc.set(colorFn ? colorFn(i, ri, p) : color));
  });
  im.count = real.length; im.castShadow = true; im.receiveShadow = true;
  K.extraNear.add(im);
  return { mesh: im, count: real.length, tris: real.length * 14 };
}
export const projS = (pts, p) => { let best = 1e9, sb = 0, acc = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, t2 = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (L * L))), d = Math.hypot(a[0] + dx * t2 - p[0], a[1] + dz * t2 - p[1]); if (d < best) { best = d; sb = acc + t2 * L; } acc += L; } return sb; };

// ---------- lights, boards ----------
/**
 * stadium light tower: tapered galvanised pole on a concrete pier, a head frame of rows x cols floodlights aimed at (aimX, aimZ).
 * opt.far adds a thin far-LOD pole + head. Returns the head centre [x, y, z].
 */
export function lightTower(K, x, z, h, aimX, aimZ, { rows = 3, cols = 4, r0 = 0.42, r1 = 0.2, pier = 1.2, far = true, sp = 0.75 } = {}) {
  K.cyl(K.B.precast, x, z, 0.65, -0.6, pier, 10, 0.6);
  K.cyl(K.B.galv, x, z, r0, pier, h - 1, 10, r1);
  const a = Math.atan2(aimZ - z, aimX - x), u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]], hw = (cols * sp) / 2;
  const P = (s, y, o) => [x + v[0] * s + u[0] * o, y, z + v[1] * s + u[1] * o];
  // crossarms
  for (let r = 0; r < rows; r++) { const y = h - 0.6 - r * 0.85; bar3(K.B.galv, P(-hw - 0.2, y, 0.25), P(hw + 0.2, y, 0.25), 0.06); }
  bar3(K.B.galv, P(-hw - 0.2, h - 0.6, 0.25), P(-hw - 0.2, h - 0.6 - (rows - 1) * 0.85, 0.25), 0.05);
  bar3(K.B.galv, P(hw + 0.2, h - 0.6, 0.25), P(hw + 0.2, h - 0.6 - (rows - 1) * 0.85, 0.25), 0.05);
  // fixtures: box tilted ~25 deg down, lamp face toward the aim
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const s = -hw + sp * (c + 0.5), y = h - 0.6 - r * 0.85, o = 0.45, t2 = 0.22, dy = 0.15;
    const f = [P(s - 0.28, y + 0.25 - dy, o + t2), P(s + 0.28, y + 0.25 - dy, o + t2), P(s + 0.28, y - 0.25 + dy, o + t2 + 0.12), P(s - 0.28, y - 0.25 + dy, o + t2 + 0.12)];
    const bk = [P(s - 0.28, y + 0.25, o - 0.1), P(s + 0.28, y + 0.25, o - 0.1), P(s + 0.28, y - 0.25, o), P(s - 0.28, y - 0.25, o)];
    K.B.lamp.q(f[3], f[2], f[1], f[0], 1, 1);
    K.B.dark.q(bk[0], bk[1], bk[2], bk[3], 1, 1); K.B.dark.q(bk[0], bk[1], f[1], f[0], 1, 1); K.B.dark.q(f[3], f[2], bk[2], bk[3], 1, 1);
    K.B.dark.q(bk[0], f[0], f[3], bk[3], 1, 1); K.B.dark.q(f[1], bk[1], bk[2], f[2], 1, 1);
  }
  if (far) {
    const F = K.F.galv; F.q([x - 0.3, 0, z], [x + 0.3, 0, z], [x + 0.2, h, z], [x - 0.2, h, z], 1, 1); F.q([x, 0, z - 0.3], [x, 0, z + 0.3], [x, h, z + 0.2], [x, h, z - 0.3], 1, 1);
    const yb = h - 0.6 - (rows - 1) * 0.85 - 0.3; K.F.dark.q(P(-hw, yb, 0.5), P(hw, yb, 0.5), P(hw, h - 0.3, 0.5), P(-hw, h - 0.3, 0.5), 1, 1);
  }
  return [x + u[0] * 0.5, h - 1, z + u[1] * 0.5];
}
/** scoreboard: face (material key `mat` in K.B, canvas-textured, uv 0..1) w x h at y0, centred at (x,z), facing yaw (radians, direction the face looks toward), on two steel columns; dark cabinet */
export function scoreboard(K, x, z, yaw, w, h, y0, mat, { depth = 0.9, cols = 2, colR = 0.3, frameBuf, far = true } = {}) {
  const u = [Math.cos(yaw), Math.sin(yaw)], v = [-u[1], u[0]], P = (s, y, o) => [x + v[0] * s + u[0] * o, y, z + v[1] * s + u[1] * o], hw = w / 2;
  K.B[mat].q(P(hw, y0, 0.02), P(-hw, y0, 0.02), P(-hw, y0 + h, 0.02), P(hw, y0 + h, 0.02), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const fb = frameBuf || K.B.dark;
  const box = [P(-hw - 0.15, 0, -depth), P(hw + 0.15, 0, -depth), P(hw + 0.15, 0, 0), P(-hw - 0.15, 0, 0)].map((p) => [p[0], p[2]]);
  K.prism(fb, box, y0 - 0.15, y0 + h + 0.15, 1, 1, { bottom: true });
  for (let i = 0; i < cols; i++) { const s = cols === 1 ? 0 : -hw * 0.6 + (1.2 * hw * i) / (cols - 1), p = P(s, 0, -depth / 2); K.cyl(K.B.dark, p[0], p[1], colR, -0.5, y0, 8); }
  if (far) { K.F[mat].q(P(hw, y0, 0.05), P(-hw, y0, 0.05), P(-hw, y0 + h, 0.05), P(hw, y0 + h, 0.05), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); K.prism(K.F.dark, box, y0 - 0.15, y0 + h + 0.15, 1, 1); }
  return { P };
}
/** canvas texture helper: draw(ctx, w, h) */
export function canvasTex(w, h, draw, { repeat = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const tx = new CanvasTexture(c); tx.colorSpace = SRGBColorSpace; tx.anisotropy = 8; if (repeat) tx.wrapS = tx.wrapT = RepeatWrapping; return tx;
}
export const canvasMat = (w, h, draw, o = {}) => std({ map: canvasTex(w, h, draw, o), roughness: 0.6, ...o.mat });
export const emissiveMat = (w, h, draw, o = {}) => { const m = canvasTex(w, h, draw, o); return std({ map: m, emissiveMap: m, emissive: 0xffffff, emissiveIntensity: o.glow ?? 0.55, roughness: 0.5 }); };
export { DoubleSide };
