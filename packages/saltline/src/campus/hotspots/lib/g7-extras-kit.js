// G7 extras shared helpers (third-west, props-drum, props-diversity-tree). Lives in lib/ so the hotspot glob skips it.
import { BoxGeometry, CanvasTexture, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { inPoly } from './common.js';
// team world: probe CubeCamera faces (local position 0,0,0) must not move LOD choices
const auxCamera = (camera) => !camera || !camera.isPerspectiveCamera || (camera.parent && camera.parent.type === 'CubeCamera');


// canvas texture: draw(ctx, w, h) paints it
export function canvasTex(w, h, draw, { repeat = true, srgb = true, aniso = 8 } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new CanvasTexture(cv);
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.anisotropy = aniso; t.minFilter = LinearMipmapLinearFilter;
  return t;
}
// world: content-keyed canvas cache. key = painter id + every param that changes its pixels (the painter must use only its own seeded rng).
// The first texture stays pristine (never handed out); each caller gets a clone sharing its Source: one canvas and one GPU upload per
// sampler state, with its own repeat/offset/wrap. Texture.copy() bumps source.version, so it is put back to avoid a re-upload of a
// source that is already on the GPU. Never use it for a texture that is later repainted or flagged needsUpdate.
const SHARED = new Map();
export function sharedTex(key, make) {
  let t = SHARED.get(key);
  if (!t) SHARED.set(key, (t = make()));
  const v = t.source.version, c = t.clone(); c.source.version = v;
  return c;
}

// a wall face along A->B ([x,z]) with its outward normal chosen so it points out of `ring` (any winding).
// P(s, y, o) = world point s m along, y up, o m outward.
export function makeFace(A, B, ring) {
  const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), u = [dx / L, dz / L];
  let n = [u[1], -u[0]];
  const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
  if (ring && inPoly(mx + n[0] * 0.3, mz + n[1] * 0.3, ring)) n = [-n[0], -n[1]];
  return { A, B, L, u, n, P: (s, y, o = 0) => [A[0] + u[0] * s + n[0] * o, y, A[1] + u[1] * s + n[1] * o] };
}

// quad in a face's plane (offset o), counter-clockwise seen from outside; uv = (s*ku, (y-v0)*kv)
export function fq(buf, f, s0, y0, s1, y1, o = 0, ku = 1, kv = 1, v0 = 0, col) {
  const a = f.P(s0, y0, o), b = f.P(s1, y0, o), c = f.P(s1, y1, o), d = f.P(s0, y1, o);
  buf.q(a, b, c, d, 1, 1, [[s0 * ku, (y0 - v0) * kv], [s1 * ku, (y0 - v0) * kv], [s1 * ku, (y1 - v0) * kv], [s0 * ku, (y1 - v0) * kv]], col);
}
// reveal strip perpendicular to the face at s (or horizontal at y), from depth o0 to o1
export function fRevS(buf, f, s, y0, y1, o0, o1, k = 1) { buf.q(f.P(s, y0, o0), f.P(s, y0, o1), f.P(s, y1, o1), f.P(s, y1, o0), k, k); }
export function fRevY(buf, f, s0, s1, y, o0, o1, k = 1) { buf.q(f.P(s0, y, o0), f.P(s1, y, o0), f.P(s1, y, o1), f.P(s0, y, o1), k, k); }

// closed box in a face frame: s0..s1 along, o0..o1 outward, y0..y1
export function fBox(buf, f, s0, s1, o0, o1, y0, y1, k = 1, col) {
  const c = [f.P(s0, 0, o1), f.P(s1, 0, o1), f.P(s1, 0, o0), f.P(s0, 0, o0)].map((p) => [p[0], p[2]]);
  xBox(buf, c, y0, y1, k, col);
}
// closed prism over a 4-corner footprint c ([x,z] CCW or CW), y0..y1
export function xBox(buf, c, y0, y1, k = 1, col) {
  for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]); buf.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[0, y0 * k], [L * k, y0 * k], [L * k, y1 * k], [0, y1 * k]], col); }
  for (const y of [y0, y1]) buf.q([c[0][0], y, c[0][1]], [c[1][0], y, c[1][1]], [c[2][0], y, c[2][1]], [c[3][0], y, c[3][1]], k, k, [[c[0][0] * k, c[0][1] * k], [c[1][0] * k, c[1][1] * k], [c[2][0] * k, c[2][1] * k], [c[3][0] * k, c[3][1] * k]], col);
}
// axis-aligned closed box
export function aBox(buf, x0, y0, z0, x1, y1, z1, k = 1, col) { xBox(buf, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, k, col); }
// rotated box: centre (cx,cz), half sizes hx,hz, yaw (rad, about +y), y0..y1
export function rBox(buf, cx, cz, hx, hz, yaw, y0, y1, k = 1, col) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, z) => [cx + x * c + z * s, cz - x * s + z * c];
  xBox(buf, [P(-hx, -hz), P(hx, -hz), P(hx, hz), P(-hx, hz)], y0, y1, k, col);
}

// tube (open cylinder, optional caps) between two 3D points
export function tube(buf, a, b, r, seg = 8, caps = false, col) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, w = d.map((v) => v / L);
  const t = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let e1 = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]]; const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1);
  const e2 = [w[1] * e1[2] - w[2] * e1[1], w[2] * e1[0] - w[0] * e1[2], w[0] * e1[1] - w[1] * e1[0]];
  const ring = (p, i) => { const q = (i / seg) * Math.PI * 2, c = Math.cos(q) * r, s = Math.sin(q) * r; return [p[0] + e1[0] * c + e2[0] * s, p[1] + e1[1] * c + e2[1] * s, p[2] + e1[2] * c + e2[2] * s]; };
  for (let i = 0; i < seg; i++) {
    const a0 = ring(a, i), a1 = ring(a, i + 1), b0 = ring(b, i), b1 = ring(b, i + 1);
    buf.tri(a0, a1, b1, [i / seg, 0], [(i + 1) / seg, 0], [(i + 1) / seg, L], col); buf.tri(a0, b1, b0, [i / seg, 0], [(i + 1) / seg, L], [i / seg, L], col);
    if (caps) { buf.tri(a, a1, a0, [0.5, 0.5], [0.5, 0.5], [0.5, 0.5], col); buf.tri(b, b0, b1, [0.5, 0.5], [0.5, 0.5], [0.5, 0.5], col); }
  }
}
// vertical cylinder (closed), centre cx,cz
export function vCyl(buf, cx, cz, r, y0, y1, seg = 10, col, r1 = r) {
  for (let i = 0; i < seg; i++) {
    const q0 = (i / seg) * Math.PI * 2, q1 = ((i + 1) / seg) * Math.PI * 2;
    const a = [cx + Math.cos(q0) * r, y0, cz + Math.sin(q0) * r], b = [cx + Math.cos(q1) * r, y0, cz + Math.sin(q1) * r];
    const c = [cx + Math.cos(q1) * r1, y1, cz + Math.sin(q1) * r1], d = [cx + Math.cos(q0) * r1, y1, cz + Math.sin(q0) * r1];
    buf.q(a, d, c, b, 1, 1, [[i / seg, y0], [i / seg, y1], [(i + 1) / seg, y1], [(i + 1) / seg, y0]], col);
    buf.tri([cx, y1, cz], d, c, [0.5, 0.5], [0.5, 0.5], [0.5, 0.5], col); buf.tri([cx, y0, cz], b, a, [0.5, 0.5], [0.5, 0.5], [0.5, 0.5], col);
  }
}
// low-poly blob (icosahedron-ish octa sphere) for shrubs: centre p, radii rx, ry, rz
export function blob(buf, p, rx, ry, rz, R, col) {
  const V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  const mid = (a, b) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], l = Math.hypot(...m); return m.map((v) => v / l); };
  const out = (v) => { const k = 0.82 + (R ? R() : 0.5) * 0.36; return [p[0] + v[0] * rx * k, p[1] + v[1] * ry * k, p[2] + v[2] * rz * k]; };
  for (const [i, j, k] of F) {
    const a = V[i], b = V[j], c = V[k], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    const pa = out(a), pb = out(b), pc = out(c), pab = out(ab), pbc = out(bc), pca = out(ca), z = [0, 0];
    buf.tri(pa, pab, pca, z, z, z, col); buf.tri(pab, pb, pbc, z, z, z, col); buf.tri(pca, pbc, pc, z, z, z, col); buf.tri(pab, pbc, pca, z, z, z, col);
  }
}

// near/far swap driven by the render camera: a tiny invisible mesh whose onBeforeRender flips visibility (hysteresis 10 m)
export function lodPump(near, far, C, FAR, extra) {
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.position.set(C[0], 0.5, C[1]);
  pump.onBeforeRender = (r, sc, camera) => {
    if (auxCamera(camera)) return; // team world: probe cube faces keep the main camera's choice
    const d = Math.hypot(camera.position.x - C[0], camera.position.z - C[1]), f = d > FAR + (far.visible ? -10 : 0);
    far.visible = f; near.visible = !f; if (extra) extra(camera, f);
  };
  return pump;
}
export const sumTris = (bufs) => Object.values(bufs).reduce((s, b) => s + b.tris, 0);
