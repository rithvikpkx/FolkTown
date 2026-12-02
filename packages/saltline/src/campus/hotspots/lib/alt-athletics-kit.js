// alt/athletics shared kit (ross-ade, mackey, brees, kozuch, lambert, athletics site). Lives in lib/ so the hotspot glob skips it.
// Geometry is written into common.js Bufs. Most modules build in a rotated LOCAL frame (x along the building's main axis,
// z perpendicular, y up = world y) inside a Group with rotation.y = yaw and position = C; frame() converts local <-> world.
import { ShapeGeometry, Shape } from 'three';
import { rng } from './common.js';
import { canvasTex } from './g7-extras-kit.js';

/** local frame: world = C + R_y(yaw) * local  (three.js rotation about +y) */
export function frame(C, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return {
    C, yaw, c, s,
    w: (x, z) => [C[0] + x * c + z * s, C[1] - x * s + z * c],
    l: (X, Z) => { const dx = X - C[0], dz = Z - C[1]; return [dx * c - dz * s, dx * s + dz * c]; },
  };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];

/** quad a,b,c,d (in order round the edge) whose normal is flipped to face `want` ([x,y,z]); uvs optional 4 pairs */
export function qn(buf, a, b, c, d, want, uvs, col) {
  const n = cross(sub(b, a), sub(c, a));
  if (dot(n, want) >= 0) buf.q(a, b, c, d, 1, 1, uvs || mUV(a, b, d), col);
  else buf.q(a, d, c, b, 1, 1, uvs ? [uvs[0], uvs[3], uvs[2], uvs[1]] : mUV(a, d, b), col);
}
/** triangle facing `want` */
export function tn(buf, a, b, c, want, col, uvs) {
  const n = cross(sub(b, a), sub(c, a)), z = uvs || [[a[0] * 0.5, a[2] * 0.5], [b[0] * 0.5, b[2] * 0.5], [c[0] * 0.5, c[2] * 0.5]];
  if (dot(n, want) >= 0) buf.tri(a, b, c, z[0], z[1], z[2], col); else buf.tri(a, c, b, z[0], z[2], z[1], col);
}
// metre uvs: u along a->b, v along a->d (scaled 0.5 = 2 m texture tile)
function mUV(a, b, d) { const w = Math.hypot(...sub(b, a)) * 0.5, h = Math.hypot(...sub(d, a)) * 0.5; return [[0, 0], [w, 0], [w, h], [0, h]]; }

/** wall quad from p0 to p1 ([x,z]) between y0 and y1, facing direction n ([x,z]); uv in metres * k (u along, v up, absolute y) */
export function wall(buf, p0, p1, y0, y1, n, k = 0.5, col, u0 = 0) {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  qn(buf, [p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [n[0], 0, n[1]],
    [[u0 * k, y0 * k], [(u0 + L) * k, y0 * k], [(u0 + L) * k, y1 * k], [u0 * k, y1 * k]], col);
}
/** horizontal quad over 4 [x,z] corners at y facing up (or down when dn) */
export function flat4(buf, c, y, col, dn = false, k = 0.5) {
  const P = c.map((p) => [p[0], y, p[1]]);
  qn(buf, P[0], P[1], P[2], P[3], [0, dn ? -1 : 1, 0], c.map((p) => [p[0] * k, p[1] * k]), col);
}
/** closed axis-aligned box in the current (local) frame */
export function boxL(buf, x0, x1, y0, y1, z0, z1, col, k = 0.5, { top = true, bottom = false, sides = 'nsew' } = {}) {
  if (sides.includes('n')) wall(buf, [x0, z0], [x1, z0], y0, y1, [0, -1], k, col);
  if (sides.includes('s')) wall(buf, [x0, z1], [x1, z1], y0, y1, [0, 1], k, col);
  if (sides.includes('w')) wall(buf, [x0, z0], [x0, z1], y0, y1, [-1, 0], k, col);
  if (sides.includes('e')) wall(buf, [x1, z0], [x1, z1], y0, y1, [1, 0], k, col);
  if (top) flat4(buf, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y1, col, false, k);
  if (bottom) flat4(buf, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, col, true, k);
}
/** closed prism over a 4-corner (or any convex/concave) ring of [x,z], walls facing out of the ring */
export function prismL(buf, ring, y0, y1, col, k = 0.5, { top = true, bottom = false, walls = true } = {}) {
  const cw = ringArea(ring) < 0; // area sign in x-z
  if (walls) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1];
    // outward normal: for CCW (area>0, x right z down -> appears CW from above) the right-hand normal (dz,-dx) points out
    const n = cw ? [-dz, dx] : [dz, -dx];
    wall(buf, a, b, y0, y1, n, k, col);
  }
  if (top) fillRing(buf, ring, y1, col, false, k);
  if (bottom) fillRing(buf, ring, y0, col, true, k);
}
export const ringArea = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
/** triangulated flat polygon at y facing up (or down), uv = metres * k, or uvFn(x,z) -> [u,v] */
export function fillRing(buf, ring, y, col, dn = false, k = 0.5, uvFn) {
  const sh = new Shape(ring.map(([x, z]) => ({ x, y: -z })));
  const g = new ShapeGeometry(sh), p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((q) => [p.getX(ix[i + q]), y, -p.getY(ix[i + q])]);
    const uv = v.map((q) => (uvFn ? uvFn(q[0], q[2]) : [q[0] * k, q[2] * k]));
    tn(buf, v[0], v[1], v[2], [0, dn ? -1 : 1, 0], col, uv);
  }
  g.dispose();
}
/** box along a segment a->b (3D points) of width w and height h (cross-section centred on the segment, rectangular) */
export function beam(buf, a, b, w, h, col) {
  const d = sub(b, a), L = Math.hypot(...d); if (L < 1e-6) return;
  const f = d.map((v) => v / L), up = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  let r = cross(f, up); const lr = Math.hypot(...r); r = r.map((v) => v / lr);
  const u = cross(r, f);
  const P = (p, sr, su) => [p[0] + r[0] * sr * w / 2 + u[0] * su * h / 2, p[1] + r[1] * sr * w / 2 + u[1] * su * h / 2, p[2] + r[2] * sr * w / 2 + u[2] * su * h / 2];
  const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) {
    const [s0, t0] = cs[i], [s1, t1] = cs[(i + 1) % 4], nn = [r[0] * (s0 + s1) + u[0] * (t0 + t1), r[1] * (s0 + s1) + u[1] * (t0 + t1), r[2] * (s0 + s1) + u[2] * (t0 + t1)];
    qn(buf, P(a, s0, t0), P(b, s0, t0), P(b, s1, t1), P(a, s1, t1), nn, undefined, col);
  }
}

// ------------------------------------------------------------------ textures
export const hex = (h) => { const v = parseInt(h.slice(1), 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255].map((c) => Math.pow(c, 2.2)); };
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const shade = (c, k) => c.map((v) => Math.min(1, v * k));

export function concreteTex(seed = 3, base = '#b9b7b0') { // 2 m tile, white-ish (tinted by vertex colour)
  return canvasTex(256, 256, (g, w, h) => {
    const R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const v = 150 + R() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v - 4},.12)`; g.fillRect(R() * w, R() * h, 1 + R() * 4, 1 + R() * 4); }
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(60,60,55,${0.03 + R() * 0.05})`; g.beginPath(); g.arc(R() * w, R() * h, 8 + R() * 30, 0, 7); g.fill(); }
  });
}
export function brickTex(seed = 11, tone = [150, 78, 56]) { // modular brick 0.2 x 0.067 m, tile 2 x 2 m (10 x 30 bricks)
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(seed); g.fillStyle = '#b1aaa0'; g.fillRect(0, 0, w, h);
    const bw = w / 10, bh = h / 30;
    for (let r = 0; r < 30; r++) for (let k = -1; k < 11; k++) {
      const x = k * bw + (r % 2 ? bw / 2 : 0), q = R(), f = R(), dk = f < 0.14 ? 0.74 : f > 0.92 ? 1.14 : 1;
      g.fillStyle = `rgb(${(tone[0] + q * 22) * dk | 0},${(tone[1] + q * 14) * dk | 0},${(tone[2] + q * 10) * dk | 0})`; g.fillRect(x + 1.5, r * bh + 1.5, bw - 3, bh - 3);
    }
  });
}
export function glassTex(bay = 1.5, flr = 4.2, { transom = 0.78, tint = '#2c3846', frame = '#c9ccd0' } = {}) { // one bay x one floor; uv: u = s / bay, v = y / flr
  return canvasTex(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, tint); gr.addColorStop(1, '#46566a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(w * 0.15, 0); g.lineTo(w * 0.55, 0); g.lineTo(w * 0.1, h); g.lineTo(0, h); g.lineTo(0, h * 0.4); g.fill();
    g.fillStyle = frame; g.fillRect(0, 0, 5, h); g.fillRect(w - 3, 0, 3, h); g.fillRect(0, h - 10, w, 10); g.fillRect(0, h * (1 - transom), w, 3);
  });
}
export function panelTex(base = '#e4e4e0', jointEvery = 1.2) { // metal panel, 4 m tile, vertical joints
  return canvasTex(256, 256, (g, w, h) => {
    const R = rng(5); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = 210 + R() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v},.10)`; g.fillRect(R() * w, R() * h, 2, 2); }
    const n = Math.round(4 / jointEvery); g.fillStyle = 'rgba(80,80,80,.35)';
    for (let i = 0; i < n; i++) g.fillRect((i * w) / n, 0, 2, h);
    g.fillRect(0, 0, w, 2); g.fillRect(0, h / 2, w, 1);
  });
}

/** Purdue athletic "Motion P": italic block P, gold with a black keyline and white outline. (cx, cy) = centre, H = height in px */
export function motionP(g, cx, cy, H, { gold = '#cfb991', black = '#111', white = '#fff', outline = true, ow = 14, bw = 7, key = null, kw = 3 } = {}) {
  const k = H / 100, sk = 0.28;
  const path = () => {
    g.beginPath();
    // outer P (units: 100 tall, ~78 wide before skew); bowl on the top 62 units, stem 30 wide
    g.moveTo(0, 100); g.lineTo(0, 0); g.lineTo(52, 0); g.quadraticCurveTo(80, 0, 80, 30); g.quadraticCurveTo(80, 62, 50, 62);
    g.lineTo(32, 62); g.lineTo(32, 100); g.closePath();
    // counter
    g.moveTo(32, 18); g.lineTo(46, 18); g.quadraticCurveTo(50, 18, 50, 30); g.quadraticCurveTo(50, 44, 44, 44); g.lineTo(32, 44); g.closePath();
  };
  g.save(); g.translate(cx, cy); g.scale(k, k); g.transform(1, 0, -sk, 1, 0, 0); g.translate(-40 + sk * 50, -50);
  g.lineJoin = 'miter';
  if (outline) { path(); g.lineWidth = ow; g.strokeStyle = white; g.stroke(); }
  path(); g.lineWidth = bw; g.strokeStyle = black; g.stroke();
  if (key) { path(); g.lineWidth = kw; g.strokeStyle = key; g.stroke(); }
  path(); g.fillStyle = gold; g.fill('evenodd');
  g.restore();
}
/** block text fitted into a w x h box centred at (cx, cy): fill, optional strokes (outer first) */
export function blockText(g, str, cx, cy, w, h, { fill = '#cfb991', strokes = [], font = '900 100px "Arial Black", "Helvetica Neue", Impact, sans-serif', spacing = 0 } = {}) {
  g.save(); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = spacing + 'px';
  const m = g.measureText(str), tw = m.width || 1, th = 100 * 0.74;
  g.translate(cx, cy); g.scale(w / tw, h / th);
  for (const [col, lw] of strokes) { g.lineWidth = lw / Math.min(w / tw, h / th); g.strokeStyle = col; g.lineJoin = 'round'; g.strokeText(str, 0, 4); }
  g.fillStyle = fill; g.fillText(str, 0, 4);
  g.restore();
}

/** terrain-draped quad grid over local rectangle (frame F) -> buf, following T.heightAt + off. step m. uv metres*k */
export function drapeRect(buf, F, T, x0, x1, z0, z1, step, off, col, k = 0.5, keep) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / step)), nz = Math.max(1, Math.ceil((z1 - z0) / step));
  const Y = (x, z) => { const [X, Z] = F.w(x, z); return (T ? T.heightAt(X, Z) : 0) + off; };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const xa = x0 + ((x1 - x0) * i) / nx, xb = x0 + ((x1 - x0) * (i + 1)) / nx, za = z0 + ((z1 - z0) * j) / nz, zb = z0 + ((z1 - z0) * (j + 1)) / nz;
    if (keep && !keep((xa + xb) / 2, (za + zb) / 2)) continue;
    const c = [[xa, za], [xb, za], [xb, zb], [xa, zb]].map(([x, z]) => [x, Y(x, z), z]);
    qn(buf, c[0], c[1], c[2], c[3], [0, 1, 0], c.map((p) => [p[0] * k, p[2] * k]), col);
  }
}
