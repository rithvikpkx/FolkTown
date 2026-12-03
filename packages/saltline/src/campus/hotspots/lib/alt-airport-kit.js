// alt/airport shared helpers (airport-field, airport-terminal, airport-tower, airport-niswonger, airport-hangars,
// airport-aircraft). Lives in lib/ so the hotspot glob skips it.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh,
  LinearMipmapLinearFilter, Matrix4, Mesh, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3,
} from 'three';
import { getMask } from '../../ground.js';

// field raster (public/campus/hifi/airport-field/field.png): 1 m/px, origin (X0, Z0) world metres
export const FIELD = { X0: -3240, Z0: 1130, W: 2240, H: 1024 };
// pavement surface sits this far above the terrain (the field mesh is a 6 m drape of a 3 m terrain grid)
export const PAVE_LIFT = 0.18;

/** terrain access: { T, h(x,z) }; flat 0 without a terrain (demo page) */
export function terrainOf(G) {
  const T = G && G.terrain && !G.terrain.flat ? G.terrain : null;
  return { T, h: T ? (x, z) => T.heightAt(x, z) : () => 0 };
}

/** smooth surface: terrain sampled on a regular grid, bilinear in between (so decals and the pavement agree exactly) */
export class Surf {
  constructor(h, x0, z0, w, d, step = 6) {
    this.x0 = x0; this.z0 = z0; this.s = step; this.nx = Math.ceil(w / step) + 1; this.nz = Math.ceil(d / step) + 1; this.h = h;
    this.y = new Float32Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.y[j * this.nx + i] = h(x0 + i * step, z0 + j * step);
  }
  at(x, z) {
    const fx = (x - this.x0) / this.s, fz = (z - this.z0) / this.s;
    if (fx < 0 || fz < 0 || fx >= this.nx - 1 || fz >= this.nz - 1) return this.h(x, z);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, n = this.nx, Y = this.y, k = j * n + i;
    // same diagonal split as the pavement mesh (a-b-c / a-c-d with a=(i,j), c=(i+1,j+1))
    return u >= v ? Y[k] + (Y[k + 1] - Y[k]) * u + (Y[k + n + 1] - Y[k + 1]) * v : Y[k] + (Y[k + n + 1] - Y[k + n]) * u + (Y[k + n] - Y[k]) * v;
  }
}

/** growable typed geometry accumulator: positions, normals, colours (optional), uvs (optional) */
export class GB {
  constructor({ color = true, uv = false } = {}) {
    this.cap = 4096; this.n = 0; this.p = new Float32Array(this.cap * 3); this.nm = new Float32Array(this.cap * 3);
    this.c = color ? new Float32Array(this.cap * 3) : null; this.t = uv ? new Float32Array(this.cap * 2) : null;
  }
  get tris() { return this.n / 3; }
  grow() {
    this.cap *= 2; const g = (a, k) => { if (!a) return a; const b = new Float32Array(this.cap * k); b.set(a); return b; };
    this.p = g(this.p, 3); this.nm = g(this.nm, 3); this.c = g(this.c, 3); this.t = g(this.t, 2);
  }
  v(x, y, z, nx, ny, nz, col, u, w) {
    if (this.n >= this.cap) this.grow();
    const i = this.n * 3; this.p[i] = x; this.p[i + 1] = y; this.p[i + 2] = z; this.nm[i] = nx; this.nm[i + 1] = ny; this.nm[i + 2] = nz;
    if (this.c) { this.c[i] = col[0]; this.c[i + 1] = col[1]; this.c[i + 2] = col[2]; }
    if (this.t) { this.t[this.n * 2] = u || 0; this.t[this.n * 2 + 1] = w || 0; }
    this.n++;
  }
  /** triangle with a flat normal; ta/tb/tc optional uvs */
  tri(a, b, c, col, ta, tb, tc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.v(a[0], a[1], a[2], nx, ny, nz, col, ta && ta[0], ta && ta[1]);
    this.v(b[0], b[1], b[2], nx, ny, nz, col, tb && tb[0], tb && tb[1]);
    this.v(c[0], c[1], c[2], nx, ny, nz, col, tc && tc[0], tc && tc[1]);
  }
  /** quad a,b,c,d counter-clockwise seen from the visible side */
  quad(a, b, c, d, col, ta, tb, tc, td) { this.tri(a, b, c, col, ta, tb, tc); this.tri(a, c, d, col, ta, tc, td); }
  /** axis-free box from a centre, half sizes and yaw (about y); y0..y1 */
  box(cx, cz, hx, hz, yaw, y0, y1, col, { top = true, bottom = false } = {}) {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, w, y) => [cx + u * c - w * s, y, cz + u * s + w * c];
    const k = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
    for (let i = 0; i < 4; i++) { const [u0, w0] = k[i], [u1, w1] = k[(i + 1) % 4]; this.quad(P(u0, w0, y0), P(u0, w0, y1), P(u1, w1, y1), P(u1, w1, y0), col); }
    if (top) this.quad(P(-hx, -hz, y1), P(-hx, hz, y1), P(hx, hz, y1), P(hx, -hz, y1), col);
    if (bottom) this.quad(P(-hx, -hz, y0), P(hx, -hz, y0), P(hx, hz, y0), P(-hx, hz, y0), col);
  }
  /** vertical cylinder (open or capped) */
  cyl(cx, cz, r, y0, y1, seg, col, { top = true, r1 = r } = {}) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p = (a, rr, y) => [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr];
      this.quad(p(a0, r, y0), p(a0, r1, y1), p(a1, r1, y1), p(a1, r, y0), col);
      if (top) this.tri([cx, y1, cz], p(a1, r1, y1), p(a0, r1, y1), col);
    }
  }
  /** cylinder between two 3D points */
  tube(a, b, r, seg, col, caps = false) {
    const A = new Vector3(...a), B = new Vector3(...b), d = B.clone().sub(A).normalize();
    const u = Math.abs(d.y) < 0.9 ? new Vector3(0, 1, 0).cross(d).normalize() : new Vector3(1, 0, 0).cross(d).normalize(), w = d.clone().cross(u);
    const ring = (C, a0) => { const t = new Vector3().copy(C).addScaledVector(u, Math.cos(a0) * r).addScaledVector(w, Math.sin(a0) * r); return [t.x, t.y, t.z]; };
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      this.quad(ring(A, a0), ring(A, a1), ring(B, a1), ring(B, a0), col);
      if (caps) { this.tri([a[0], a[1], a[2]], ring(A, a1), ring(A, a0), col); this.tri([b[0], b[1], b[2]], ring(B, a0), ring(B, a1), col); }
    }
  }
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.p.slice(0, this.n * 3), 3));
    g.setAttribute('normal', new BufferAttribute(this.nm.slice(0, this.n * 3), 3));
    if (this.c) g.setAttribute('color', new BufferAttribute(this.c.slice(0, this.n * 3), 3));
    if (this.t) g.setAttribute('uv', new BufferAttribute(this.t.slice(0, this.n * 2), 2));
    g.computeBoundingSphere(); return g;
  }
  mesh(mat, { cast = true, receive = true } = {}) { const m = new Mesh(this.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; return m; }
}

/** sRGB hex -> linear [r,g,b] for vertex colours */
export const col = (hex) => { const c = new Color(hex); return [c.r, c.g, c.b]; };

/** instanced mesh from a geometry and a list of { p:[x,y,z], yaw?, s?:[sx,sy,sz], c?:hex|[r,g,b] } */
export function instances(geo, mat, list, { colors = false, cast = false, dynamic = false } = {}) {
  const im = new InstancedMesh(geo, mat, Math.max(1, list.length)); im.count = list.length;
  const M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), P = new Vector3(), Y = new Vector3(0, 1, 0), C = new Color();
  list.forEach((o, i) => {
    Q.setFromAxisAngle(Y, o.yaw || 0); if (o.q) Q.copy(o.q);
    S.set(...(o.s || [1, 1, 1])); P.set(...o.p); M.compose(P, Q, S); im.setMatrixAt(i, M);
    if (colors) { if (Array.isArray(o.c)) C.setRGB(o.c[0], o.c[1], o.c[2]); else C.set(o.c ?? 0xffffff); im.setColorAt(i, C); }
  });
  if (dynamic && im.instanceColor) im.instanceColor.setUsage(DynamicDrawUsage);
  im.castShadow = cast; im.receiveShadow = false; im.computeBoundingSphere(); return im;
}

/** canvas texture */
export function cTex(w, h, draw, { repeat = false, srgb = true, aniso = 8 } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h, cv);
  const t = new CanvasTexture(cv);
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.anisotropy = aniso; t.minFilter = LinearMipmapLinearFilter; return t;
}

/** fetch an image -> { w, h, data: Uint8ClampedArray RGBA } (no colour management) */
export async function imageData(url) {
  const blob = await (await fetch(url)).blob();
  const bm = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bm, 0, 0);
  return { w: bm.width, h: bm.height, data: cx.getImageData(0, 0, bm.width, bm.height).data };
}

/** visibility pump: calls fn(camera) once per frame before the group renders */
export function pump(fn, at = [0, 0, 0]) {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  const m = new Mesh(g); m.material.colorWrite = false; m.material.depthWrite = false; m.frustumCulled = false; m.position.set(...at);
  m.onBeforeRender = (r, sc, camera) => fn(camera); return m;
}

/** min / base heights under a polygon: { min, base } (base = terrain.footprintBaseY when available) */
export function footing(T, h, poly) {
  let min = Infinity; for (const [x, z] of poly) min = Math.min(min, h(x, z));
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  min = Math.min(min, h(cx, cz)); const base = T && T.footprintBaseY ? T.footprintBaseY(poly) : h(cx, cz);
  return { min, base: isFinite(base) ? base : 0 };
}

/** grass-blade mask: paint paved areas into the shared ground mask (ground.getMask, blue = no blades) once the page is ready.
 *  Deferred modules build after the mask exists, so pushing to zone.areas would be too late; painting the canvas works for both.
 *  paint(ctx) draws in world metres (x, z) with fillStyle blue already set. */
export function maskGrass(zone, paint) {
  if (!zone || !zone.bounds || typeof document === 'undefined' || typeof window === 'undefined') return;
  const run = () => {
    try {
      const m = getMask(zone), cv = m.canvas, c = cv.getContext('2d'), sx = cv.width / m.size.x, sy = cv.height / m.size.y;
      c.save(); c.globalCompositeOperation = 'lighter'; c.setTransform(sx, 0, 0, sy, -m.origin.x * sx, -m.origin.y * sy);
      c.fillStyle = '#00f'; paint(c); c.restore();
      m.texture.needsUpdate = true;
    } catch (e) { console.warn('[airport] grass mask', e); }
  };
  let n = 0;
  const wait = () => (window.__ready ? run() : ++n < 2400 && setTimeout(wait, 250));
  wait();
}

/** maskGrass for polygons [[x,z]...] and rects {x0,z0,x1,z1} / [x0,z0,x1,z1] (inset metres keeps the mask inside the drape edge) */
export function maskPaved(zone, shapes, inset = 0.4) {
  const polys = shapes.map((s) => {
    if (Array.isArray(s) && typeof s[0] === 'number') s = { x0: s[0], z0: s[1], x1: s[2], z1: s[3] };
    if (!Array.isArray(s)) { const x0 = Math.min(s.x0, s.x1) + inset, x1 = Math.max(s.x0, s.x1) - inset, z0 = Math.min(s.z0, s.z1) + inset, z1 = Math.max(s.z0, s.z1) - inset; return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; }
    return s;
  });
  maskGrass(zone, (c) => { for (const p of polys) { c.beginPath(); p.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); c.closePath(); c.fill(); } });
}

/**
 * Purdue Motion P as on Hangar 4 and the Earhart sign wall (photos): a wide slab-serif italic P about 2.4 : 1 overall, with a top-left serif, a
 * big rounded bowl, a horizontal slot counter and a foot serif under the stem. Black fill, thin light keyline, black rim.
 * Drawn in a 232 x 100 unit box (200 wide before the 0.32 italic skew), centred on (cx, cy), H = glyph height in px.
 */
export function motionPWide(g, cx, cy, H, { fill = '#121314', key = '#e9e9e6', rim = '#121314', rw = 10, kw = 3.5 } = {}) {
  const k = H / 100, sk = 0.32;
  const path = () => {
    g.beginPath();
    g.moveTo(6, 0); g.lineTo(158, 0); g.quadraticCurveTo(200, 0, 200, 31); g.quadraticCurveTo(200, 62, 158, 62);
    g.lineTo(90, 62); g.lineTo(90, 83); g.lineTo(104, 83); g.lineTo(104, 100); g.lineTo(18, 100); g.lineTo(18, 83);
    g.lineTo(34, 83); g.lineTo(34, 19); g.lineTo(6, 19); g.closePath();
    g.moveTo(90, 20); g.lineTo(148, 20); g.quadraticCurveTo(163, 20, 163, 31); g.quadraticCurveTo(163, 42, 148, 42); g.lineTo(90, 42); g.closePath();
  };
  g.save(); g.translate(cx, cy); g.scale(k, k); g.transform(1, 0, -sk, 1, 0, 0); g.translate(-100 + sk * 50, -50); g.lineJoin = 'miter';
  path(); g.lineWidth = rw / k; g.strokeStyle = rim; g.stroke();
  path(); g.lineWidth = kw / k; g.strokeStyle = key; g.stroke();
  path(); g.fillStyle = fill; g.fill('evenodd');
  g.restore();
}
