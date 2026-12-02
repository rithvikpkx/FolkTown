// alt/airport site kit: shared materials (brick, white membrane roof, concrete, paint, picket fence, glass), draped
// ground (lots, walks, curbs, stall lines), parked cars, bollards, lot lights, wall helpers for axis-aligned blocks and the
// build-time yield. Used by airport-terminal / airport-tower / airport-niswonger / airport-hangars. Lives in lib/ so the
// hotspot glob skips it.
import { DoubleSide, MeshStandardMaterial } from 'three';
import { rng, tex } from './common.js';
import { GB, col, cTex } from './alt-airport-kit.js';
import { frame, qn, wallHoles, wbox } from './alt-airport-arch.js';
import { parallaxGlassMaterial } from './glass.js';

/** per-build yield: await y() every few geometry chunks; sleeps a macrotask when 8 ms have passed */
export function yielder() {
  let t = performance.now();
  return async () => { if (performance.now() - t > 8) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); } };
}

/** outward wall frames of an axis-aligned block x0..x1, z0..z1 (z grows south). S/N run east->west / west->east, E/W north->south / south->north */
export const sides = (x0, z0, x1, z1) => ({ S: frame([x1, z1], [x0, z1]), N: frame([x0, z0], [x1, z0]), E: frame([x1, z0], [x1, z1]), W: frame([x0, z1], [x0, z0]) });

// ---------- materials (one set per module build; cheap) ----------
const noise = (cx, w, h, n, a, r, seed, cols) => { const R = rng(seed); for (let i = 0; i < n; i++) { cx.globalAlpha = a * R(); cx.fillStyle = cols[(R() * cols.length) | 0]; const s = 1 + R() * r; cx.fillRect(R() * w, R() * h, s, s); } cx.globalAlpha = 1; };

/** concrete paving: 512 px = 4.5 m slab with joints */
export function concreteTex() {
  return cTex(512, 512, (cx, w, h) => {
    cx.fillStyle = '#bdbab2'; cx.fillRect(0, 0, w, h);
    const R = rng(11);
    for (let i = 0; i < 26; i++) { const g = cx.createRadialGradient(R() * w, R() * h, 0, R() * w, R() * h, 40 + R() * 120); g.addColorStop(0, `rgba(${R() < 0.5 ? '120,116,108' : '214,210,200'},${0.06 + R() * 0.08})`); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g; cx.fillRect(0, 0, w, h); }
    noise(cx, w, h, 9000, 0.35, 1.6, 5, ['#8d8a83', '#d6d3cb', '#a5a29a']);
    cx.fillStyle = 'rgba(70,68,64,0.75)'; cx.fillRect(0, 0, w, 3); cx.fillRect(0, 0, 3, h);
    cx.fillStyle = 'rgba(70,68,64,0.25)'; cx.fillRect(0, h / 2 - 1, w, 1.5); // saw-cut halfway
  }, { repeat: true });
}
/** white membrane / standing-seam roofing: 512 px = 8 m; seams along u every 0.5 m */
export function roofTex() {
  return cTex(512, 512, (cx, w, h) => {
    cx.fillStyle = '#e4e5e1'; cx.fillRect(0, 0, w, h);
    const R = rng(23);
    for (let i = 0; i < 30; i++) { const x = R() * w, y = R() * h, g = cx.createRadialGradient(x, y, 0, x, y, 30 + R() * 90); g.addColorStop(0, `rgba(110,108,100,${0.05 + R() * 0.07})`); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g; cx.fillRect(0, 0, w, h); }
    noise(cx, w, h, 5000, 0.25, 1.5, 9, ['#b8b8b2', '#f4f4f0']);
    for (let y = 0; y < h; y += 32) { cx.fillStyle = 'rgba(150,150,145,0.55)'; cx.fillRect(0, y, w, 2); cx.fillStyle = 'rgba(255,255,255,0.5)'; cx.fillRect(0, y + 2, w, 1); }
  }, { repeat: true });
}
/** black ornamental picket fence panel (2.4 m x 1.8 m), alpha */
export function picketTex() {
  return cTex(512, 384, (cx, w, h) => {
    cx.clearRect(0, 0, w, h); cx.fillStyle = '#121314';
    cx.fillRect(0, 34, w, 12); cx.fillRect(0, 330, w, 12); cx.fillRect(0, 300, w, 6);
    for (let x = 6; x < w; x += 26) { cx.fillRect(x, 16, 7, h - 22); cx.beginPath(); cx.moveTo(x - 3, 18); cx.lineTo(x + 3.5, 2); cx.lineTo(x + 10, 18); cx.fill(); }
  }, { repeat: true });
}
/** a material set: brick (tint per vertex), plain vertex colour, metal, roof, ground, paint, fence, glass */
export function materials({ glass = {} } = {}) {
  const M = {};
  M.brick = new MeshStandardMaterial({ map: tex('hifi/airport-common/brick-c.jpg'), normalMap: tex('hifi/airport-common/brick-n.jpg', { srgb: false }), vertexColors: true, roughness: 0.93 });
  M.brick.name = 'airport_brick';
  M.vc = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  M.met = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 });
  M.roof = new MeshStandardMaterial({ map: roofTex(), vertexColors: true, roughness: 0.75 });
  M.ground = new MeshStandardMaterial({ map: concreteTex(), vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  M.paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  M.fence = new MeshStandardMaterial({ map: picketTex(), alphaTest: 0.5, side: DoubleSide, roughness: 0.5, metalness: 0.4 });
  M.glass = parallaxGlassMaterial({ color: 0x55636b, room: [4.2, 3.4, 6.5], lit: 0.4, seed: 3, ...glass });
  return M;
}

export const BRICK_U = 1 / 1.9, BRICK_V = 1 / 0.95; // brick-c.jpg covers 1.9 m x 0.95 m (14 courses)

/** brick wall with holes on F (absolute y); returns holes for sashes */
export function brickWall(gb, F, u0, u1, y0, y1, holes, tint, o = {}) {
  wallHoles(gb, F, u0, u1, y0, y1, holes, { color: tint, su: BRICK_U, sv: BRICK_V, reveal: o.reveal ?? 0.22, d: o.d ?? 0, uOff: o.uOff ?? 0 });
}
/** closed brick block (4 walls) with an optional cap colour on vc; ring of holes per side: { S:[], N:[], E:[], W:[] } */
export function brickBlock(B, V, x0, z0, x1, z1, y0, y1, tint, o = {}) {
  const F = sides(x0, z0, x1, z1), H = o.holes || {};
  for (const k of ['S', 'N', 'E', 'W']) if (!(o.skip || '').includes(k)) brickWall(B, F[k], 0, F[k].L, y0, y1, H[k] || [], tint, { reveal: o.reveal });
  if (o.cap !== false) for (const k of ['S', 'N', 'E', 'W']) wbox(V, F[k], -0.06, F[k].L + 0.06, y1, y1 + (o.capH ?? 0.18), -0.25, o.capD ?? 0.05, o.cap || col(0xc9c4b8), { sides: true });
  if (o.top) { const y = y1 + (o.capH ?? 0.18) - 0.02; V.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], o.top); }
  return F;
}

// ---------- draped ground ----------
/** draped rectangle (axis aligned), y = S.at + lift; tint per vertex; uv world metres / 4.5 */
export function drapeRect(gb, S, x0, z0, x1, z1, lift, tint, step = 3) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / step)), nz = Math.max(1, Math.ceil((z1 - z0) / step));
  const P = (i, j) => { const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz; return [x, S.at(x, z) + lift, z]; };
  const U = (p) => [p[0] / 4.5, -p[2] / 4.5];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j); gb.quad(a, b, c, d, tint, U(a), U(b), U(c), U(d)); }
}
/** draped stripe from A to B ([x,z]) of width w */
export function stripe(gb, S, A, B, w, lift, c) {
  const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz) || 1, n = [(-dz / L) * w / 2, (dx / L) * w / 2], k = Math.max(1, Math.ceil(L / 3));
  for (let i = 0; i < k; i++) {
    const t0 = i / k, t1 = (i + 1) / k, p0 = [A[0] + dx * t0, A[1] + dz * t0], p1 = [A[0] + dx * t1, A[1] + dz * t1];
    const q = (p, s) => [p[0] + n[0] * s, S.at(p[0] + n[0] * s, p[1] + n[1] * s) + lift, p[1] + n[1] * s];
    const a = q(p0, -1), b = q(p0, 1), cc = q(p1, 1), d = q(p1, -1);
    // up-facing whatever the direction
    const nyy = (b[2] - a[2]) * (cc[0] - a[0]) - (b[0] - a[0]) * (cc[2] - a[2]);
    if (nyy >= 0) gb.quad(a, b, cc, d, c); else gb.quad(a, d, cc, b, c);
  }
}
/** vertical curb face along A->B from lo to hi above the drape; faces (-dz, dx) (west->east run faces south) */
export function curb(gb, S, A, B, lo, hi, c) {
  const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz) || 1, k = Math.max(1, Math.ceil(L / 3));
  for (let i = 0; i < k; i++) {
    const p0 = [A[0] + (dx * i) / k, A[1] + (dz * i) / k], p1 = [A[0] + (dx * (i + 1)) / k, A[1] + (dz * (i + 1)) / k];
    const y0 = S.at(p0[0], p0[1]), y1 = S.at(p1[0], p1[1]);
    gb.quad([p0[0], y0 + lo, p0[1]], [p1[0], y1 + lo, p1[1]], [p1[0], y1 + hi, p1[1]], [p0[0], y0 + hi, p0[1]], c);
  }
}
/**
 * stall row: n stalls along A->B (x or z axis-aligned), stall width w, depth dep on the `toward` side (+1/-1 across);
 * paints the separators (and the end lines); returns stall centres + yaw (car nose pointing into the stall)
 */
export function stallRow(paint, S, A, dir, n, w, dep, toward, lift, c = col(0xf2f2ea)) {
  const across = [-dir[1] * toward, dir[0] * toward], out = [];
  for (let i = 0; i <= n; i++) {
    const p = [A[0] + dir[0] * w * i, A[1] + dir[1] * w * i];
    stripe(paint, S, p, [p[0] + across[0] * dep, p[1] + across[1] * dep], 0.1, lift, c);
    if (i < n) out.push({ x: p[0] + dir[0] * w / 2 + across[0] * dep / 2, z: p[1] + dir[1] * w / 2 + across[1] * dep / 2, yaw: Math.atan2(-across[1], across[0]) });
  }
  return out;
}

// ---------- props ----------
/** low-poly sedan / SUV geometry (nose +x, ~4.6 m), vertex colours: body white (tinted per instance), glass dark, tyres black */
export function carGeometry(suv = false) {
  const g = new GB(), W = col(0xffffff), Gl = col(0x15191c), K = col(0x0c0c0c), Lt = col(0xfff6e0), Rd = col(0x8a1010);
  const L = suv ? 2.4 : 2.32, hw = 0.92, y0 = 0.3, y1 = suv ? 1.1 : 0.92, y2 = suv ? 1.75 : 1.44;
  g.box(0, 0, L, hw, 0, y0, y1, W);
  // cabin: frustum (glass sides, roof painted)
  const c0 = suv ? -2.15 : -1.65, c1 = suv ? 1.05 : 1.1, t0 = suv ? -2.05 : -1.05, t1 = suv ? 0.55 : 0.35, bw = 0.86, tw = 0.72;
  const p = (x, y, z) => [x, y, z];
  qn(g, p(c1, y1, -bw), p(c1, y1, bw), p(t1, y2, tw), p(t1, y2, -tw), [1, 1, 0], Gl); // windscreen
  qn(g, p(c0, y1, bw), p(c0, y1, -bw), p(t0, y2, -tw), p(t0, y2, tw), [-1, 1, 0], Gl); // rear
  qn(g, p(c0, y1, bw), p(t0, y2, tw), p(t1, y2, tw), p(c1, y1, bw), [0, 0.3, 1], Gl); // right
  qn(g, p(c1, y1, -bw), p(t1, y2, -tw), p(t0, y2, -tw), p(c0, y1, -bw), [0, 0.3, -1], Gl); // left
  qn(g, p(t0, y2, -tw), p(t1, y2, -tw), p(t1, y2, tw), p(t0, y2, tw), [0, 1, 0], W); // roof
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * (L - 0.75), sz * (hw - 0.08), 0.34, 0.12, 0, 0, 0.66, K);
  g.box(L + 0.005, 0.62, 0.005, 0.18, 0, y1 - 0.2, y1 - 0.08, Lt); g.box(L + 0.005, -0.62, 0.005, 0.18, 0, y1 - 0.2, y1 - 0.08, Lt);
  g.box(-L - 0.005, 0.62, 0.005, 0.18, 0, y1 - 0.2, y1 - 0.08, Rd); g.box(-L - 0.005, -0.62, 0.005, 0.18, 0, y1 - 0.2, y1 - 0.08, Rd);
  return g.geometry();
}
export const CAR_COLOURS = [0xf2f2f2, 0xe8e8e8, 0x1a1a1c, 0x222428, 0x8c9096, 0x9fa3a8, 0x5d6166, 0x7a1418, 0x23324f, 0xb5b0a6, 0x3d4a3a, 0xc9c9c9, 0x101012, 0x6b6f75];

/** bollard (black, two reflective bands) into vc gb */
export function bollard(V, x, y, z, h = 1.1) {
  const K = col(0x111214), Wt = col(0xe8e8e8);
  V.cyl(x, z, 0.11, y, y + h - 0.32, 8, K, { top: false }); V.cyl(x, z, 0.112, y + h - 0.32, y + h - 0.24, 8, Wt, { top: false });
  V.cyl(x, z, 0.11, y + h - 0.24, y + h - 0.16, 8, K, { top: false }); V.cyl(x, z, 0.112, y + h - 0.16, y + h - 0.08, 8, Wt, { top: false });
  V.cyl(x, z, 0.11, y + h - 0.08, y + h, 8, K, { top: true });
}
/** lot light: round tapered pole, 1 or 2 shoebox LED heads (yaw = arm direction) */
export function lotLight(V, x, y, z, h, yaw, two = false) {
  const P = col(0x2a2b2d), Hd = col(0x1e1f21), Lg = col(0xf4f1e6);
  V.cyl(x, z, 0.3, y, y + 0.6, 8, col(0xa8a49a)); // footing
  V.cyl(x, z, 0.11, y + 0.6, y + h, 6, P, { r1: 0.07 });
  for (const s of two ? [1, -1] : [1]) {
    const dx = Math.cos(yaw) * s, dz = Math.sin(yaw) * s;
    V.tube([x, y + h - 0.1, z], [x + dx * 0.9, y + h - 0.1, z + dz * 0.9], 0.04, 4, P);
    V.box(x + dx * 1.25, z + dz * 1.25, 0.45, 0.28, yaw, y + h - 0.22, y + h - 0.05, Hd);
    V.box(x + dx * 1.25, z + dz * 1.25, 0.38, 0.22, yaw, y + h - 0.235, y + h - 0.22, Lg, { top: false, bottom: true });
  }
}
/** fence run with posts every 2.4 m; texture panel on fence gb (uv, no colour), posts on vc */
export function fenceRun(F, V, S, pts, h = 1.8, post = col(0x121314)) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const A = pts[i], B = pts[i + 1], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), k = Math.max(1, Math.round(L / 2.4));
    for (let j = 0; j < k; j++) {
      const a = [A[0] + (dx * j) / k, A[1] + (dz * j) / k], b = [A[0] + (dx * (j + 1)) / k, A[1] + (dz * (j + 1)) / k];
      const ya = S.at(a[0], a[1]), yb = S.at(b[0], b[1]);
      F.quad([a[0], ya + 0.04, a[1]], [b[0], yb + 0.04, b[1]], [b[0], yb + h, b[1]], [a[0], ya + h, a[1]], null, [0, 0], [1, 0], [1, 1], [0, 1]);
      V.box(a[0], a[1], 0.05, 0.05, 0, ya, ya + h + 0.08, post);
    }
    const yb = S.at(B[0], B[1]); V.box(B[0], B[1], 0.05, 0.05, 0, yb, yb + h + 0.08, post);
  }
}
/** a round clipped shrub (boxwood / yew): a lumpy sphere sunk a little into the ground, ~100 tris */
export function shrub(V, x, y, z, r, c, seed = 1, hs = 1) {
  // radius jitter is a smooth function of direction (low-order lobes), so the outline is soft rather than spiky; faces are
  // shaded darker underneath and lighter on top, with a per-face speckle so the flat facets read as foliage clumps
  const R = rng(seed), k = 10, lats = [-0.42, -0.05, 0.38, 0.8, 1.2], ph = [R() * 6.28, R() * 6.28, R() * 6.28], cy = y + r * hs * 0.82;
  const lump = (a, t) => 1 + 0.09 * Math.sin(3 * a + ph[0]) * Math.cos(2 * t) + 0.07 * Math.sin(5 * a + ph[1] + 2 * t) + 0.05 * Math.cos(2 * a + ph[2] - 3 * t);
  const rings = lats.map((t) => { const out = []; for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2 + t * 0.35, rr = r * lump(a, t); out.push([x + Math.cos(a) * Math.cos(t) * rr, cy + Math.sin(t) * rr * hs, z + Math.sin(a) * Math.cos(t) * rr]); } return out; });
  const bot = [x, y - 0.02, z], top = [x, cy + r * hs * lump(0, 1.57), z];
  const shade = (f) => { const s = (0.58 + 0.55 * f) * (0.88 + R() * 0.24); return c.map((v) => Math.min(1, v * s)); };
  for (let i = 0; i < k; i++) {
    const n = (i + 1) % k;
    V.tri(bot, rings[0][i], rings[0][n], shade(0));
    for (let L = 0; L < rings.length - 1; L++) { const a = rings[L], b = rings[L + 1], f = (L + 1) / rings.length; V.tri(a[i], b[n], a[n], shade(f)); V.tri(a[i], b[i], b[n], shade(f)); }
    V.tri(top, rings[rings.length - 1][n], rings[rings.length - 1][i], shade(1));
  }
}
