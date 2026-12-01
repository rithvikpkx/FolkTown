// Builds the FolkTown view-model guns (M4A1 tactical carbine, 9mm service pistol) as multi-part GLBs plus 2K WebP
// albedo / normal / ORM maps. CPU only: node + @gltf-transform/core + sharp. Run: nice -n 15 node tools/build-tactical-weapons.mjs
//
// Every model is authored directly in Saltline's rig gun space (metres, -z forward, +y up, bore on the z axis), so the
// locators (loc_*) land exactly where hands.js expects the grip, magwell, charging handle, sight line and muzzle to be.
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, '../packages/saltline/public/models/weapons');
const TEX = 2048;
const UV_SCALE = 4; // 1 uv unit = 0.25 m of surface

// ---------------------------------------------------------------- geometry kit
const geo = () => ({ p: [], n: [], i: [] });
const v3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  norm: (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
};

/** Flat quad/tri with its winding oriented so its face normal agrees with `hint`. */
function poly(g, pts, hint) {
  let nrm = v3.norm(v3.cross(v3.sub(pts[1], pts[0]), v3.sub(pts[2], pts[0])));
  if (pts.length === 4 && Math.hypot(...v3.cross(v3.sub(pts[1], pts[0]), v3.sub(pts[2], pts[0]))) < 1e-12)
    nrm = v3.norm(v3.cross(v3.sub(pts[2], pts[0]), v3.sub(pts[3], pts[0])));
  let ps = pts;
  if (hint && v3.dot(nrm, hint) < 0) {
    ps = [...pts].reverse();
    nrm = [-nrm[0], -nrm[1], -nrm[2]];
  }
  const b = g.p.length / 3;
  for (const q of ps) {
    g.p.push(...q);
    g.n.push(...nrm);
  }
  for (let k = 1; k < ps.length - 1; k++) g.i.push(b, b + k, b + k + 1);
}

/** Smooth-shaded quad: per-vertex normals supplied. */
function squad(g, pts, nrms, hint) {
  const f = v3.cross(v3.sub(pts[1], pts[0]), v3.sub(pts[2], pts[0]));
  const flip = hint && v3.dot(f, hint) < 0;
  const b = g.p.length / 3;
  for (let k = 0; k < 4; k++) {
    g.p.push(...pts[k]);
    g.n.push(...nrms[k]);
  }
  if (flip) g.i.push(b, b + 2, b + 1, b, b + 3, b + 2);
  else g.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
}

const area2 = (P) => {
  let a = 0;
  for (let k = 0; k < P.length; k++) {
    const [x0, y0] = P[k];
    const [x1, y1] = P[(k + 1) % P.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
};
const ccw = (P) => (area2(P) < 0 ? [...P].reverse() : P);

function earcut(P) {
  const idx = P.map((_, k) => k);
  const out = [];
  const inside = (a, b, c, p) => {
    const d1 = (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1]);
    const d2 = (p[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (p[1] - c[1]);
    const d3 = (p[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (p[1] - a[1]);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
  let guard = 0;
  while (idx.length > 3 && guard++ < 10000) {
    let cut = false;
    for (let k = 0; k < idx.length; k++) {
      const ia = idx[(k + idx.length - 1) % idx.length];
      const ib = idx[k];
      const ic = idx[(k + 1) % idx.length];
      const a = P[ia];
      const b = P[ib];
      const c = P[ic];
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 1e-14) continue;
      let ok = true;
      for (const j of idx) if (j !== ia && j !== ib && j !== ic && inside(a, b, c, P[j])) ok = false;
      if (!ok) continue;
      out.push([ia, ib, ic]);
      idx.splice(k, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}

// 2D profile (u,v) + axis coordinate w -> 3D
const MAP = {
  x: (u, v, w) => [w, v, u], // side profiles: u = z, v = y
  z: (u, v, w) => [u, v, w], // cross sections: u = x, v = y
  y: (u, v, w) => [u, w, v], // plan shapes: u = x, v = z
};
const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

function inset(P, d) {
  const n = P.length;
  return P.map((p, k) => {
    const a = P[(k + n - 1) % n];
    const c = P[(k + 1) % n];
    const e1 = [p[0] - a[0], p[1] - a[1]];
    const e2 = [c[0] - p[0], c[1] - p[1]];
    const l1 = Math.hypot(...e1) || 1;
    const l2 = Math.hypot(...e2) || 1;
    const n1 = [-e1[1] / l1, e1[0] / l1];
    const n2 = [-e2[1] / l2, e2[0] / l2];
    let m = [n1[0] + n2[0], n1[1] + n2[1]];
    const ml = Math.hypot(...m) || 1;
    m = [m[0] / ml, m[1] / ml];
    const s = Math.min(3, 1 / Math.max(0.2, m[0] * n1[0] + m[1] * n1[1]));
    return [p[0] + m[0] * d * s, p[1] + m[1] * d * s];
  });
}

/**
 * Extruded prism with optional bevel. P: 2D polygon, axis: 'x'|'y'|'z', w0..w1 along the axis.
 * bevel: edge chamfer size; smooth: crease angle (radians) under which side faces share normals.
 */
function prism(P, axis, w0, w1, { bevel = 0, smooth = 0 } = {}) {
  const g = geo();
  P = ccw(P);
  const M = MAP[axis];
  const A = AX[axis];
  const n = P.length;
  const Pi = bevel > 0 ? inset(P, bevel) : P;
  const layers = bevel > 0 ? [[Pi, w0, -1], [P, w0 + bevel, 0], [P, w1 - bevel, 0], [Pi, w1, 1]] : [[P, w0, 0], [P, w1, 0]];
  const en = (Q, k) => {
    const a = Q[k];
    const b = Q[(k + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  };
  for (let L = 0; L < layers.length - 1; L++) {
    const [Q0, wa, sa] = layers[L];
    const [Q1, wb, sb] = layers[L + 1];
    const mid = sa === 0 && sb === 0;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      const o = en(P, k);
      const s = sa + sb;
      const hint3 = v3.add(M(o[0], o[1], 0), A.map((c) => c * s));
      const pts = [M(...Q0[k], wa), M(...Q0[k1], wa), M(...Q1[k1], wb), M(...Q1[k], wb)];
      if (mid && smooth > 0) {
        const vn = (kk, side) => {
          const e0 = en(P, (kk + n - 1) % n);
          const e1 = en(P, kk);
          const ang = Math.acos(Math.max(-1, Math.min(1, e0[0] * e1[0] + e0[1] * e1[1])));
          if (ang < smooth) {
            const m = [e0[0] + e1[0], e0[1] + e1[1]];
            const l = Math.hypot(...m) || 1;
            return v3.norm(M(m[0] / l, m[1] / l, 0));
          }
          const e = side ? e0 : e1;
          return v3.norm(M(e[0], e[1], 0));
        };
        const na = vn(k, 0);
        const nb = vn(k1, 1);
        squad(g, pts, [na, nb, nb, na], hint3);
      } else poly(g, pts, hint3);
    }
  }
  const caps = [
    [layers[0][0], layers[0][1], -1],
    [layers[layers.length - 1][0], layers[layers.length - 1][1], 1],
  ];
  for (const [Q, w, s] of caps) {
    const tris = earcut(Q);
    const hint = A.map((c) => c * s);
    for (const [a, b, c] of tris) poly(g, [M(...Q[a], w), M(...Q[b], w), M(...Q[c], w)], hint);
  }
  return g;
}

/** Axis-aligned box from min/max corners, optional bevel. */
function box(min, max, bevel = 0) {
  const P = [
    [min[0], min[1]],
    [max[0], min[1]],
    [max[0], max[1]],
    [min[0], max[1]],
  ];
  return prism(P, 'z', min[2], max[2], { bevel: Math.min(bevel, (max[0] - min[0]) / 3, (max[1] - min[1]) / 3, (max[2] - min[2]) / 3) });
}

/** Lathe around +z through (0,0): profile [[r, z], ...] (open polyline). smooth around the circumference. */
function lathe(prof, seg = 24, { a0 = 0, a1 = Math.PI * 2, smoothProfile = false } = {}) {
  const g = geo();
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
  const steps = seg;
  for (let k = 0; k < prof.length - 1; k++) {
    const [r0, z0] = prof[k];
    const [r1, z1] = prof[k + 1];
    const dr = r1 - r0;
    const dz = z1 - z0;
    const l = Math.hypot(dr, dz) || 1;
    // outward profile normal in (r,z): rotate tangent by -90 deg -> (dz, -dr)
    let nr0 = dz / l;
    let nz0 = -dr / l;
    let nr1 = nr0;
    let nz1 = nz0;
    if (smoothProfile) {
      const nb = (j) => {
        if (j <= 0 || j >= prof.length - 1) return null;
        const [ra, za] = prof[j - 1];
        const [rb, zb] = prof[j + 1];
        const ll = Math.hypot(rb - ra, zb - za) || 1;
        return [(zb - za) / ll, -(rb - ra) / ll];
      };
      const s0 = nb(k);
      const s1 = nb(k + 1);
      if (s0) [nr0, nz0] = s0;
      if (s1) [nr1, nz1] = s1;
    }
    for (let s = 0; s < steps; s++) {
      const t0 = a0 + ((a1 - a0) * s) / steps;
      const t1 = a0 + ((a1 - a0) * (s + 1)) / steps;
      const c0 = Math.cos(t0);
      const s0 = Math.sin(t0);
      const c1 = Math.cos(t1);
      const s1 = Math.sin(t1);
      const pts = [
        [r0 * c0, r0 * s0, z0],
        [r0 * c1, r0 * s1, z0],
        [r1 * c1, r1 * s1, z1],
        [r1 * c0, r1 * s0, z1],
      ];
      const nrm = [
        [nr0 * c0, nr0 * s0, nz0],
        [nr0 * c1, nr0 * s1, nz0],
        [nr1 * c1, nr1 * s1, nz1],
        [nr1 * c0, nr1 * s0, nz1],
      ];
      const tc = (t0 + t1) / 2;
      const hint = [((nr0 + nr1) / 2) * Math.cos(tc), ((nr0 + nr1) / 2) * Math.sin(tc), (nz0 + nz1) / 2];
      if (r0 < 1e-9 || r1 < 1e-9) {
        // fan triangle
        const tri = r0 < 1e-9 ? [pts[0], pts[2], pts[3]] : [pts[0], pts[1], pts[2]];
        poly(g, tri, hint);
        const b = g.n.length - 9;
        // keep flat normal for caps
        void b;
      } else squad(g, pts, nrm, hint);
    }
  }
  void full;
  return g;
}

function xf(g, fn) {
  // fn(p) -> p', normals rotated by the linear part (fn applied to direction with no translation via fnDir)
  const out = geo();
  out.i = g.i.slice();
  for (let k = 0; k < g.p.length; k += 3) {
    const [p, nn] = fn([g.p[k], g.p[k + 1], g.p[k + 2]], [g.n[k], g.n[k + 1], g.n[k + 2]]);
    out.p.push(...p);
    out.n.push(...v3.norm(nn));
  }
  return out;
}
const rotX = (a) => (p, n) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const r = (q) => [q[0], q[1] * c - q[2] * s, q[1] * s + q[2] * c];
  return [r(p), r(n)];
};
const rotY = (a) => (p, n) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const r = (q) => [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c];
  return [r(p), r(n)];
};
const rotZ = (a) => (p, n) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const r = (q) => [q[0] * c - q[1] * s, q[0] * s + q[1] * c, q[2]];
  return [r(p), r(n)];
};
const mv = (t) => (p, n) => [v3.add(p, t), n];
const T = (g, ...fns) => fns.reduce((acc, f) => xf(acc, f), g);

/** Cylinder between z0..z1 around +z, then oriented along axis and moved to c (the axis point at the origin of z). */
function cyl(axis, c, r, a, b, seg = 20, rEnd = r) {
  let g = lathe(
    [
      [0, a],
      [r, a],
      [rEnd, b],
      [0, b],
    ],
    seg,
  );
  if (axis === 'x') g = T(g, rotY(Math.PI / 2));
  if (axis === 'y') g = T(g, rotX(-Math.PI / 2));
  return T(g, mv(c));
}

/** Hollow tube (open ring) around z, oriented & moved like cyl. */
function ring(axis, c, ro, ri, a, b, seg = 28) {
  let g = lathe(
    [
      [ri, a],
      [ro, a],
      [ro, b],
      [ri, b],
      [ri, a],
    ],
    seg,
  );
  if (axis === 'x') g = T(g, rotY(Math.PI / 2));
  if (axis === 'y') g = T(g, rotX(-Math.PI / 2));
  return T(g, mv(c));
}

/** Picatinny rail along z on a face. face: 'top' | 'bottom' | 'left' | 'right'. */
function picatinny(z0, z1, base, face = 'top') {
  const g = geo();
  const parts = [];
  // rail spine (dovetail cross section), local: x across, y up from base
  const spine = [
    [-0.0106, 0],
    [0.0106, 0],
    [0.0106, 0.0025],
    [0.0078, 0.0048],
    [0.0106, 0.0072],
    [-0.0106, 0.0072],
    [-0.0078, 0.0048],
    [-0.0106, 0.0025],
  ];
  parts.push(prism(spine, 'z', z0, z1, { bevel: 0.0004 }));
  // teeth: 10 mm pitch, 5.3 mm slots; the spine top is the slot floor, teeth stand 2.6 mm proud of it... (real rails cut the slots;
  // here the teeth add the raised lands)
  const pitch = 0.01;
  const land = pitch - 0.0053;
  for (let z = z0 + 0.002; z + land <= z1 - 0.001; z += pitch) {
    const tooth = [
      [-0.0106, 0.0072],
      [0.0106, 0.0072],
      [0.0106, 0.0084],
      [0.0096, 0.0094],
      [-0.0096, 0.0094],
      [-0.0106, 0.0084],
    ];
    parts.push(prism(tooth, 'z', z, z + land, { bevel: 0.0003 }));
  }
  let out = merge(parts);
  const rot = { top: 0, right: -Math.PI / 2, bottom: Math.PI, left: Math.PI / 2 }[face];
  out = T(out, rotZ(rot));
  const off = { top: [0, base, 0], bottom: [0, -base, 0], right: [base, 0, 0], left: [-base, 0, 0] }[face];
  void g;
  return T(out, mv(off));
}

function merge(list) {
  const g = geo();
  for (const s of list) {
    const b = g.p.length / 3;
    g.p.push(...s.p);
    g.n.push(...s.n);
    for (const k of s.i) g.i.push(k + b);
  }
  return g;
}

// ---------------------------------------------------------------- document helpers
class Model {
  constructor(name) {
    this.doc = new Document();
    this.buf = this.doc.createBuffer();
    this.scene = this.doc.createScene('Scene');
    this.root = this.doc.createNode(name);
    this.scene.addChild(this.root);
    this.mats = {};
    this.parts = new Map(); // part -> Map(mat -> [geo])
    this.tris = 0;
  }
  mat(name, o) {
    const m = this.doc
      .createMaterial(name)
      .setBaseColorFactor(o.color.length === 4 ? o.color : [...o.color, 1])
      .setMetallicFactor(o.metal ?? 0)
      .setRoughnessFactor(o.rough ?? 0.6);
    if (o.emissive) m.setEmissiveFactor(o.emissive);
    if (o.alpha) m.setAlphaMode('BLEND');
    if (o.double) m.setDoubleSided(true);
    this.mats[name] = m;
    return m;
  }
  add(part, mat, ...gs) {
    if (!this.parts.has(part)) this.parts.set(part, new Map());
    const pm = this.parts.get(part);
    if (!pm.has(mat)) pm.set(mat, []);
    pm.get(mat).push(...gs);
  }
  loc(name, t) {
    this.root.addChild(this.doc.createNode(name).setTranslation(t));
  }
  finish() {
    for (const [part, pm] of this.parts) {
      const mesh = this.doc.createMesh(part);
      for (const [mat, gs] of pm) {
        const g = merge(gs);
        const nv = g.p.length / 3;
        const uv = new Float32Array(nv * 2);
        for (let k = 0; k < nv; k++) {
          const [x, y, z] = [g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2]];
          const [ax, ay, az] = [Math.abs(g.n[k * 3]), Math.abs(g.n[k * 3 + 1]), Math.abs(g.n[k * 3 + 2])];
          let u;
          let v;
          if (ax >= ay && ax >= az) [u, v] = [z, y];
          else if (ay >= az) [u, v] = [x, z];
          else [u, v] = [x, y];
          uv[k * 2] = u * UV_SCALE + 0.5;
          uv[k * 2 + 1] = v * UV_SCALE + 0.5;
        }
        const idx = nv > 65535 ? new Uint32Array(g.i) : new Uint16Array(g.i);
        this.tris += g.i.length / 3;
        const prim = this.doc
          .createPrimitive()
          .setAttribute('POSITION', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.p)).setBuffer(this.buf))
          .setAttribute('NORMAL', this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.n)).setBuffer(this.buf))
          .setAttribute('TEXCOORD_0', this.doc.createAccessor().setType('VEC2').setArray(uv).setBuffer(this.buf))
          .setIndices(this.doc.createAccessor().setType('SCALAR').setArray(idx).setBuffer(this.buf))
          .setMaterial(this.mats[mat]);
        mesh.addPrimitive(prim);
      }
      this.root.addChild(this.doc.createNode(part).setMesh(mesh));
    }
    return this.doc;
  }
}

// ---------------------------------------------------------------- M4A1 tactical carbine
function buildM4() {
  const M = new Model('M4A1_Tactical');
  M.mat('m4_receiver', { color: [0.075, 0.077, 0.08], metal: 0.55, rough: 0.62 });
  M.mat('m4_polymer', { color: [0.05, 0.05, 0.052], metal: 0, rough: 0.88 });
  M.mat('m4_steel', { color: [0.11, 0.11, 0.105], metal: 0.9, rough: 0.52 });
  M.mat('m4_bolt', { color: [0.62, 0.6, 0.56], metal: 1, rough: 0.32 });
  M.mat('m4_mag', { color: [0.46, 0.38, 0.27], metal: 0, rough: 0.82 });
  M.mat('m4_optic', { color: [0.055, 0.058, 0.06], metal: 0.45, rough: 0.5 });
  M.mat('m4_slot', { color: [0.012, 0.012, 0.012], metal: 0, rough: 0.95 });
  M.mat('m4_lens', { color: [0.55, 0.7, 0.62, 0.1], metal: 0, rough: 0.05, alpha: true });
  M.mat('m4_reticle', { color: [1, 0.12, 0.06], metal: 0, rough: 0.4, emissive: [1, 0.08, 0.03] });

  const SIGHT_Y = 0.069;
  const LENS_Z = -0.0285;
  const MAG = [0, -0.02, -0.0665];
  const HANDLE = [-0.026, 0.007, -0.078];
  const RT = 0.028 + 0.0094; // top of the picatinny teeth

  // ---- upper receiver (open ejection port on the right, side-charging slot on the left)
  const upperProf = (z0, z1, y0, y1) => [
    [z0, y0],
    [z1, y0],
    [z1, y1],
    [z0, y1],
  ];
  const UZ0 = -0.125;
  const UZ1 = 0.06;
  const PORT = { z0: -0.075, z1: -0.02, y0: -0.004, y1: 0.014 };
  // left half + core
  M.add(
    'Receiver',
    'm4_receiver',
    prism(
      [
        [UZ0, -0.012],
        [UZ1, -0.012],
        [UZ1, 0.022],
        [UZ1 - 0.008, 0.028],
        [UZ0 + 0.006, 0.028],
        [UZ0, 0.022],
      ],
      'x',
      -0.0125,
      0.004,
      { bevel: 0.0012 },
    ),
  );
  // right wall pieces around the ejection port (x 0.004..0.0125)
  const rw = (z0, z1, y0, y1) => prism(upperProf(z0, z1, y0, y1), 'x', 0.004, 0.0125, { bevel: 0.0008 });
  M.add(
    'Receiver',
    'm4_receiver',
    rw(UZ0, PORT.z0, -0.012, 0.024),
    rw(PORT.z1, UZ1, -0.012, 0.024),
    rw(PORT.z0, PORT.z1, -0.012, PORT.y0),
    rw(PORT.z0, PORT.z1, PORT.y1, 0.024),
  );
  // dark interior behind the port so the bolt reads against shadow
  M.add('Receiver', 'm4_slot', box([0.0035, PORT.y0, PORT.z0 - 0.002], [0.0042, PORT.y1, PORT.z1 + 0.002]));
  // open dust cover hanging under the port
  M.add('Receiver', 'm4_receiver', T(box([0, -0.0012, PORT.z0 + 0.002], [0.0105, 0.0004, PORT.z1 - 0.001]), rotZ(-1.15), mv([0.0128, -0.012, 0])));
  // brass deflector bump + forward assist
  M.add(
    'Receiver',
    'm4_receiver',
    prism(
      [
        [-0.019, -0.002],
        [-0.004, -0.002],
        [-0.004, 0.019],
        [-0.012, 0.019],
      ],
      'x',
      0.0122,
      0.0175,
      { bevel: 0.0008 },
    ),
    cyl('z', [0.0135, 0.014, 0], 0.0058, 0.0, 0.03, 18),
    cyl('z', [0.0135, 0.014, 0], 0.0068, 0.03, 0.042, 18),
  );
  // side charging slot (left wall)
  M.add('Receiver', 'm4_slot', box([-0.0129, 0.0035, -0.104], [-0.0124, 0.0105, -0.012]));
  // classic rear T charging handle (static), latch
  M.add('Receiver', 'm4_receiver', box([-0.006, 0.022, 0.05], [0.006, 0.03, 0.075], 0.001), box([-0.017, 0.023, 0.068], [0.017, 0.029, 0.078], 0.0015));
  // receiver top rail
  M.add('Receiver', 'm4_receiver', picatinny(-0.118, 0.055, 0.028, 'top'));
  // ---- lower receiver
  M.add(
    'Receiver',
    'm4_receiver',
    prism(
      [
        [-0.128, -0.012],
        [0.06, -0.012],
        [0.06, 0.013],
        [0.086, 0.013],
        [0.086, -0.028],
        [0.072, -0.047],
        [-0.0335, -0.047],
        [-0.0335, -0.03],
        [-0.1035, -0.03],
        [-0.128, -0.026],
      ],
      'x',
      -0.0118,
      0.0118,
      { bevel: 0.0012 },
    ),
  );
  // magwell: four walls, hollow, flared lip
  const MW = { x: 0.0118, t: 0.003, z0: -0.1005, z1: -0.0365, y0: -0.076, y1: -0.028 };
  M.add(
    'Receiver',
    'm4_receiver',
    prism(
      [
        [MW.z0 - MW.t, MW.y1],
        [MW.z1 + MW.t, MW.y1],
        [MW.z1 + MW.t, MW.y0 + 0.006],
        [MW.z1 + MW.t + 0.004, MW.y0],
        [MW.z0 - MW.t - 0.009, MW.y0],
        [MW.z0 - MW.t - 0.006, MW.y0 + 0.012],
      ],
      'x',
      MW.x,
      MW.x + MW.t,
      { bevel: 0.0008 },
    ),
    prism(
      [
        [MW.z0 - MW.t, MW.y1],
        [MW.z1 + MW.t, MW.y1],
        [MW.z1 + MW.t, MW.y0 + 0.006],
        [MW.z1 + MW.t + 0.004, MW.y0],
        [MW.z0 - MW.t - 0.009, MW.y0],
        [MW.z0 - MW.t - 0.006, MW.y0 + 0.012],
      ],
      'x',
      -MW.x - MW.t,
      -MW.x,
      { bevel: 0.0008 },
    ),
    box([-MW.x, MW.y0 + 0.004, MW.z0 - MW.t - 0.004], [MW.x, MW.y1, MW.z0], 0.0006),
    box([-MW.x, MW.y0 + 0.004, MW.z1], [MW.x, MW.y1, MW.z1 + MW.t], 0.0006),
  );
  // trigger guard
  M.add(
    'Receiver',
    'm4_receiver',
    box([-0.0042, -0.065, -0.033], [0.0042, -0.0605, 0.055], 0.0012),
    box([-0.0042, -0.065, -0.036], [0.0042, -0.046, -0.03], 0.0012),
  );
  // controls: selector (left), bolt catch (left), mag release (right), pins
  M.add(
    'Receiver',
    'm4_steel',
    cyl('x', [-0.0118, -0.026, 0.047], 0.0045, -0.0022, 0, 16),
    T(box([-0.0016, -0.0018, -0.0012], [0.0016, 0.0018, 0.014], 0.0005), rotX(0.35), mv([-0.0136, -0.026, 0.047])),
    box([-0.0136, -0.03, -0.035], [-0.0118, -0.018, -0.026], 0.0005),
    cyl('x', [0.0118, -0.036, -0.026], 0.0042, 0, 0.0028, 16),
    cyl('x', [0, -0.022, -0.12], 0.0028, -0.0128, 0.0128, 12),
    cyl('x', [0, -0.018, 0.075], 0.0028, -0.0128, 0.0128, 12),
  );
  // trigger blade
  M.add(
    'Trigger',
    'm4_steel',
    prism(
      [
        [0.008, -0.047],
        [0.014, -0.047],
        [0.0135, -0.053],
        [0.0118, -0.0585],
        [0.0145, -0.0605],
        [0.0098, -0.0598],
        [0.0078, -0.054],
      ],
      'x',
      -0.0024,
      0.0024,
      { smooth: 0.9 },
    ),
  );
  // pistol grip (raked, finger bump, beaver)
  M.add(
    'Grip',
    'm4_polymer',
    prism(
      [
        [0.05, -0.046],
        [0.092, -0.046],
        [0.097, -0.058],
        [0.131, -0.152],
        [0.129, -0.161],
        [0.12, -0.166],
        [0.09, -0.166],
        [0.083, -0.158],
        [0.079, -0.138],
        [0.072, -0.124],
        [0.073, -0.11],
        [0.066, -0.094],
        [0.058, -0.074],
        [0.052, -0.06],
      ],
      'x',
      -0.0142,
      0.0142,
      { bevel: 0.004, smooth: 0.7 },
    ),
  );
  // ---- buffer tube, castle nut, stock
  M.add(
    'Stock',
    'm4_receiver',
    T(
      lathe(
        [
          [0, 0.084],
          [0.0172, 0.084],
          [0.0172, 0.094],
          [0.0146, 0.096],
          [0.0146, 0.286],
          [0.012, 0.29],
          [0, 0.29],
        ],
        28,
      ),
      mv([0, 0.002, 0]),
    ),
  );
  M.add(
    'Stock',
    'm4_polymer',
    prism(
      [
        [0.168, 0.024],
        [0.33, 0.028],
        [0.347, 0.035],
        [0.353, 0.031],
        [0.353, -0.074],
        [0.344, -0.08],
        [0.326, -0.067],
        [0.29, -0.05],
        [0.24, -0.032],
        [0.19, -0.024],
        [0.168, -0.018],
      ],
      'x',
      -0.0205,
      0.0205,
      { bevel: 0.0045, smooth: 0.6 },
    ),
    // rubber butt pad
    prism(
      [
        [0.352, 0.034],
        [0.364, 0.034],
        [0.366, 0.027],
        [0.366, -0.076],
        [0.36, -0.083],
        [0.352, -0.08],
      ],
      'x',
      -0.0215,
      0.0215,
      { bevel: 0.003 },
    ),
    // adjustment lever
    box([-0.006, -0.028, 0.19], [0.006, -0.02, 0.228], 0.0015),
  );
  M.add('Stock', 'm4_steel', cyl('x', [0, -0.006, 0.236], 0.0055, -0.024, 0.024, 16));
  // ---- M-LOK handguard (octagon) + top rail + slots
  const HG = { z0: -0.412, z1: -0.124, cy: 0.004, a: 0.024 };
  const oct = [];
  for (let k = 0; k < 8; k++) {
    const t = (k * Math.PI) / 4 + Math.PI / 8;
    const r = HG.a / Math.cos(Math.PI / 8);
    oct.push([r * Math.cos(t), HG.cy + r * Math.sin(t)]);
  }
  M.add('Handguard', 'm4_receiver', prism(oct, 'z', HG.z0, HG.z1, { bevel: 0.0018 }));
  M.add('Handguard', 'm4_receiver', picatinny(HG.z0 + 0.004, HG.z1 - 0.004, HG.cy + HG.a, 'top'));
  // M-LOK slots on the 45 degree faces and bottom
  for (const face of [-3, -1, 1, 3, 4]) {
    const ang = face === 4 ? -Math.PI / 2 : (face * Math.PI) / 4;
    for (let k = 0; k < 4; k++) {
      const z0 = HG.z0 + 0.03 + k * 0.064;
      const slot = box([-0.0036, -0.00025, z0], [0.0036, 0.00025, z0 + 0.032], 0.0003);
      M.add('Handguard', 'm4_slot', T(slot, rotZ(ang - Math.PI / 2), mv([HG.a * 1.0025 * Math.cos(ang), HG.cy + HG.a * 1.0025 * Math.sin(ang), 0])));
    }
  }
  // barrel nut + handguard front cap (dark bore gap)
  M.add('Handguard', 'm4_steel', cyl('z', [0, 0, 0], 0.019, HG.z1, HG.z1 + 0.006, 28));
  M.add('Handguard', 'm4_slot', cyl('z', [0, 0, 0], 0.0175, HG.z0 - 0.0005, HG.z0, 28));
  // ---- barrel + birdcage flash hider
  M.add(
    'Barrel',
    'm4_steel',
    lathe(
      [
        [0, -0.13],
        [0.0098, -0.13],
        [0.0098, -0.42],
        [0.0086, -0.425],
        [0.0086, -0.488],
        [0.0098, -0.489],
        [0.0098, -0.493],
        [0.0112, -0.494],
        [0.0112, -0.5285],
        [0.0102, -0.531],
        [0.0032, -0.531],
        [0.0032, -0.525],
        [0, -0.525],
      ],
      28,
    ),
  );
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + ((k - 2) * Math.PI) / 3.2; // closed bottom (A2 birdcage)
    const slot = box([-0.0016, -0.0003, -0.526], [0.0016, 0.0003, -0.5015], 0.0002);
    M.add('Barrel', 'm4_slot', T(slot, rotZ(a - Math.PI / 2), mv([0.01125 * Math.cos(a), 0.01125 * Math.sin(a), 0])));
  }
  M.add('Barrel', 'm4_slot', cyl('z', [0, 0, 0], 0.0031, -0.5312, -0.5308, 16));
  // folded flip-up BUIS front and rear
  M.add(
    'Receiver',
    'm4_polymer',
    box([-0.0108, RT - 0.0006, -0.398], [0.0108, RT + 0.0065, -0.37], 0.0012),
    box([-0.008, RT + 0.0065, -0.402], [0.008, RT + 0.0105, -0.366], 0.001),
    box([-0.0108, RT - 0.0006, 0.03], [0.0108, RT + 0.0065, 0.054], 0.0012),
    box([-0.008, RT + 0.0065, 0.026], [0.008, RT + 0.0105, 0.058], 0.001),
  );
  // ---- reflex sight (micro tube) on a riser; reticle exactly on the rig's sight line at the lens plane
  const SR = 0.0158;
  M.add(
    'Sight',
    'm4_optic',
    box([-0.0118, RT - 0.0006, -0.056], [0.0118, SIGHT_Y - SR + 0.002, -0.004], 0.0015),
    box([-0.0128, RT - 0.004, -0.05], [0.0128, RT + 0.002, -0.01], 0.001),
    cyl('x', [0, RT + 0.004, -0.03], 0.0048, 0.0118, 0.019, 16),
    T(ring('z', [0, 0, 0], SR, SR - 0.0022, -0.058, -0.002, 36), mv([0, SIGHT_Y, 0])),
    T(ring('z', [0, 0, 0], SR + 0.0012, SR - 0.0022, -0.062, -0.056, 36), mv([0, SIGHT_Y, 0])),
    T(ring('z', [0, 0, 0], SR + 0.0008, SR - 0.0022, -0.004, 0.0015, 36), mv([0, SIGHT_Y, 0])),
    cyl('y', [0, 0, -0.03], 0.0062, SIGHT_Y + SR - 0.002, SIGHT_Y + SR + 0.0055, 20),
    cyl('x', [0, SIGHT_Y, -0.03], 0.0062, SR - 0.002, SR + 0.0055, 20),
  );
  M.add('Sight', 'm4_steel', cyl('y', [0, 0, -0.03], 0.0048, SIGHT_Y + SR + 0.0055, SIGHT_Y + SR + 0.0072, 20));
  M.add('Sight', 'm4_lens', cyl('z', [0, SIGHT_Y, 0], SR - 0.0021, -0.0575, -0.0573, 36));
  M.add('Sight', 'm4_reticle', cyl('z', [0, SIGHT_Y, 0], 0.00028, LENS_Z - 0.0002, LENS_Z, 10));
  // ---- magazine: curved 30 rd polymer (in root space; loc_mag is its pivot at the magwell)
  {
    const L = 0.212;
    const steps = 18;
    const front = [];
    const back = [];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cz = MAG[2] + 0.002 - 0.036 * t ** 1.55;
      const cy = MAG[1] + 0.0075 - L * t;
      const w = 0.0298 - 0.0018 * t;
      const tilt = 0.25 * t;
      front.push([cz - w * Math.cos(tilt), cy - w * Math.sin(tilt)]);
      back.push([cz + w * Math.cos(tilt), cy + w * Math.sin(tilt)]);
    }
    const prof = [...back, ...front.reverse()];
    M.add('Magazine', 'm4_mag', prism(prof, 'x', -0.0112, 0.0112, { bevel: 0.0012, smooth: 0.35 }));
    // floor plate
    const fb = front[0];
    const bb = back[steps];
    const fy = Math.min(fb[1], bb[1]);
    M.add(
      'Magazine',
      'm4_mag',
      T(box([-0.0128, -0.007, -0.0335], [0.0128, 0.0015, 0.031], 0.0025), rotX(-0.25), mv([0, fy + 0.0005, (fb[0] + bb[0]) / 2])),
    );
    // grip ribs on the sides
    for (let k = 0; k < 6; k++) {
      const y = MAG[1] - 0.075 - k * 0.0085;
      for (const sx of [-1, 1])
        M.add('Magazine', 'm4_mag', box([sx > 0 ? 0.0112 : -0.0118, y, MAG[2] - 0.031 - k * 0.0012], [sx > 0 ? 0.0118 : -0.0112, y + 0.003, MAG[2] + 0.02 - k * 0.0012], 0.0003));
    }
    // follower + top round
    M.add('Magazine', 'm4_steel', box([-0.0095, MAG[1] + 0.001, MAG[2] - 0.028], [0.0095, MAG[1] + 0.006, MAG[2] + 0.026], 0.0008));
  }
  // ---- bolt carrier (visible through the port) and side charging handle; both ride the rig's bolt group
  M.add(
    'Bolt',
    'm4_bolt',
    box([0.0042, -0.0035, -0.088], [0.0112, 0.0135, -0.004], 0.0012),
    cyl('z', [0.0062, 0.005, 0], 0.0052, -0.1, -0.088, 18),
  );
  M.add('Bolt', 'm4_slot', box([0.0111, 0.0025, -0.07], [0.0114, 0.0062, -0.03]));
  M.add(
    'ChargingHandle',
    'm4_steel',
    box([-0.0142, 0.0035, -0.088], [-0.0122, 0.0105, -0.068], 0.0006),
    cyl('x', [0, HANDLE[1], HANDLE[2]], 0.0042, -0.0142, -0.029, 16),
    T(lathe([[0, -0.0024], [0.0055, -0.0022], [0.0066, 0], [0.0055, 0.0022], [0, 0.0024]], 20, { smoothProfile: true }), rotY(Math.PI / 2), mv([-0.0315, HANDLE[1], HANDLE[2]])),
  );

  // ---- locators (gun space)
  M.loc('loc_grip', [0, -0.1, 0.073]);
  M.loc('loc_fore', [0, 0, -0.255]);
  M.loc('loc_mag', MAG);
  M.loc('loc_bolt', HANDLE);
  M.loc('loc_sight', [0, SIGHT_Y, LENS_Z]);
  M.loc('loc_muzzle', [0, 0, -0.531]);
  M.loc('loc_eject', [0.023, 0.004, -0.048]);
  return M;
}

// ---------------------------------------------------------------- 9mm service pistol
function buildPistol() {
  const M = new Model('Pistol_Tactical');
  M.mat('p_slide', { color: [0.06, 0.062, 0.066], metal: 0.85, rough: 0.42 });
  M.mat('p_frame', { color: [0.34, 0.285, 0.21], metal: 0, rough: 0.8 });
  M.mat('p_steel', { color: [0.13, 0.13, 0.13], metal: 1, rough: 0.45 });
  M.mat('p_barrel', { color: [0.52, 0.5, 0.46], metal: 1, rough: 0.3 });
  M.mat('p_mag', { color: [0.07, 0.07, 0.072], metal: 0.8, rough: 0.5 });
  M.mat('p_brass', { color: [0.78, 0.6, 0.3], metal: 1, rough: 0.3 });
  M.mat('p_slot', { color: [0.012, 0.012, 0.012], metal: 0, rough: 0.95 });
  M.mat('p_ring', { color: [0.85, 0.85, 0.8], metal: 0, rough: 0.6 });
  M.mat('p_tritium', { color: [0.35, 1, 0.45], metal: 0, rough: 0.4, emissive: [0.25, 1, 0.35] });

  const SY = 0.0165; // G0.sightY: top of the sights
  const TOP = 0.0125; // slide top flat
  const MAGP = [0, -0.013, 0.0387];
  const RAKE = 0.314;
  const PORT = { z0: -0.04, z1: -0.006 };
  const slideXS = [
    [-0.0118, -0.006],
    [0.0118, -0.006],
    [0.0118, 0.0082],
    [0.0086, TOP],
    [-0.0086, TOP],
    [-0.0118, 0.0082],
  ];
  // slide: front, rear, and the port section (left wall + low right wall)
  M.add('Slide', 'p_slide', prism(slideXS, 'z', -0.104, PORT.z0, { bevel: 0.0014 }), prism(slideXS, 'z', PORT.z1, 0.081, { bevel: 0.0012 }));
  M.add(
    'Slide',
    'p_slide',
    prism(
      [
        [-0.0118, -0.006],
        [-0.0028, -0.006],
        [-0.0028, TOP],
        [-0.0086, TOP],
        [-0.0118, 0.0082],
      ],
      'z',
      PORT.z0 - 0.0005,
      PORT.z1 + 0.0005,
    ),
    box([0.006, -0.006, PORT.z0 - 0.0005], [0.0118, -0.0015, PORT.z1 + 0.0005]),
  );
  // serrations (rear and front), both sides
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const z = 0.05 + k * 0.0036;
      M.add('Slide', 'p_slot', box([sx > 0 ? 0.0118 : -0.0121, -0.0045, z], [sx > 0 ? 0.0121 : -0.0118, 0.0072, z + 0.0012]));
    }
    for (let k = 0; k < 5; k++) {
      const z = -0.094 + k * 0.0036;
      M.add('Slide', 'p_slot', box([sx > 0 ? 0.0118 : -0.0121, -0.0045, z], [sx > 0 ? 0.0121 : -0.0118, 0.0072, z + 0.0012]));
    }
  }
  // sights: rear notch blocks, front post, 3 tritium dots (face the eye, +z) with white rings
  M.add(
    'Slide',
    'p_steel',
    box([-0.0076, TOP - 0.0005, 0.064], [-0.0021, SY, 0.077], 0.0004),
    box([0.0021, TOP - 0.0005, 0.064], [0.0076, SY, 0.077], 0.0004),
    box([-0.0076, TOP - 0.0005, 0.064], [0.0076, TOP + 0.0008, 0.077], 0.0003),
    box([-0.0016, TOP - 0.0005, -0.0915], [0.0016, SY, -0.0848], 0.0003),
  );
  for (const [x, z] of [
    [-0.0048, 0.0771],
    [0.0048, 0.0771],
    [0, -0.0847],
  ]) {
    M.add('Slide', 'p_ring', cyl('z', [x, 0.0146, 0], 0.00135, z, z + 0.00015, 14));
    M.add('Slide', 'p_tritium', cyl('z', [x, 0.0146, 0], 0.00085, z + 0.00015, z + 0.0003, 12));
  }
  // barrel (static): crown at the muzzle, hood visible in the port
  M.add(
    'Barrel',
    'p_barrel',
    lathe(
      [
        [0, -0.03],
        [0.0058, -0.03],
        [0.0058, -0.1065],
        [0.0052, -0.1075],
        [0.0045, -0.1075],
        [0.0045, -0.104],
        [0, -0.104],
      ],
      24,
    ),
    box([-0.0056, -0.002, PORT.z0], [0.0056, 0.0108, PORT.z1 + 0.012], 0.0006),
  );
  M.add('Barrel', 'p_slot', cyl('z', [0, 0, 0], 0.0044, -0.1042, -0.1038, 14));
  // frame: dust cover with rail, body, beavertail, trigger guard, grip
  M.add(
    'Frame',
    'p_frame',
    prism(
      [
        [-0.0105, -0.0225],
        [0.0105, -0.0225],
        [0.0105, -0.006],
        [-0.0105, -0.006],
      ],
      'z',
      -0.1,
      -0.018,
      { bevel: 0.0016 },
    ),
    prism(
      [
        [-0.022, -0.006],
        [0.081, -0.006],
        [0.097, -0.014],
        [0.1, -0.022],
        [0.092, -0.028],
        [0.07, -0.026],
        [0.012, -0.026],
        [-0.022, -0.024],
      ],
      'x',
      -0.0114,
      0.0114,
      { bevel: 0.0014, smooth: 0.5 },
    ),
  );
  for (let k = 0; k < 3; k++) M.add('Frame', 'p_slot', box([-0.0085, -0.0228, -0.092 + k * 0.012], [0.0085, -0.0224, -0.0865 + k * 0.012]));
  M.add(
    'Frame',
    'p_frame',
    box([-0.0042, -0.049, -0.034], [0.0042, -0.0455, 0.027], 0.0012),
    prism(
      [
        [-0.036, -0.021],
        [-0.03, -0.021],
        [-0.028, -0.046],
        [-0.034, -0.049],
      ],
      'x',
      -0.0042,
      0.0042,
      { bevel: 0.001 },
    ),
  );
  {
    const tr = Math.tan(RAKE);
    const at = (z, y) => [z + (-0.026 - y) * tr, y];
    const grip = [
      at(0.013, -0.026),
      at(0.072, -0.026),
      at(0.073, -0.06),
      at(0.0735, -0.1),
      at(0.073, -0.124),
      at(0.068, -0.131),
      at(0.017, -0.131),
      at(0.012, -0.124),
      at(0.0105, -0.112),
      at(0.015, -0.1),
      at(0.0105, -0.088),
      at(0.015, -0.075),
      at(0.0105, -0.062),
      at(0.013, -0.048),
    ];
    M.add('Frame', 'p_frame', prism(grip, 'x', -0.0142, 0.0142, { bevel: 0.0035, smooth: 0.7 }));
    // stipple panel hints (raised pads)
    for (const sx of [-1, 1])
      M.add('Frame', 'p_frame', T(box([sx > 0 ? 0.0141 : -0.0149, -0.04, -0.016], [sx > 0 ? 0.0149 : -0.0141, 0.04, 0.016], 0.0025), rotX(-RAKE), mv([0, -0.074, 0.058])));
  }
  // controls: slide stop (left), mag release, takedown
  M.add(
    'Frame',
    'p_steel',
    box([-0.0128, -0.0195, -0.004], [-0.0114, -0.0135, 0.033], 0.0005),
    box([-0.0132, -0.0205, 0.024], [-0.0114, -0.0125, 0.034], 0.0006),
    cyl('x', [0, -0.03, 0.02], 0.0034, -0.0128, -0.0112, 14),
    box([-0.0124, -0.014, -0.022], [-0.0112, -0.0095, -0.01], 0.0004),
  );
  // trigger
  M.add(
    'Trigger',
    'p_steel',
    prism(
      [
        [-0.006, -0.026],
        [-0.0005, -0.026],
        [-0.001, -0.032],
        [-0.0035, -0.0395],
        [-0.0005, -0.042],
        [-0.0062, -0.0415],
        [-0.0078, -0.034],
      ],
      'x',
      -0.0028,
      0.0028,
      { smooth: 0.9 },
    ),
  );
  M.add('Trigger', 'p_slot', box([-0.0008, -0.0395, -0.006], [0.0008, -0.03, -0.004]));
  // magazine: built unraked about its pivot, then raked like G0.magAxis and moved to the magwell
  {
    const body = prism(
      [
        [-0.0168, 0.004],
        [0.0168, 0.004],
        [0.0168, -0.118],
        [-0.0155, -0.118],
        [-0.0172, -0.11],
        [-0.0172, -0.002],
      ],
      'x',
      -0.0102,
      0.0102,
      { bevel: 0.0012 },
    );
    const base = box([-0.0124, -0.1255, -0.0205], [0.0124, -0.1175, 0.0215], 0.002);
    const round = T(cyl('z', [0, 0.0055, 0], 0.0048, -0.016, 0.012, 14), mv([0, 0, 0]));
    const place = (g) => T(g, rotX(-RAKE), mv(MAGP));
    M.add('Magazine', 'p_mag', place(body));
    M.add('Magazine', 'p_frame', place(base));
    M.add('Magazine', 'p_brass', place(round));
  }
  M.loc('loc_grip', [0, -0.07, 0.07]);
  M.loc('loc_fore', [0, -0.075, 0.062]);
  M.loc('loc_mag', MAGP);
  M.loc('loc_slide', [0, TOP, 0.064]);
  M.loc('loc_sight', [0, SY, (0.0705 - 0.0885) / 2]);
  M.loc('loc_muzzle', [0, 0, -0.1075]);
  M.loc('loc_eject', [0.017, 0.007, -0.022]);
  return M;
}

// ---------------------------------------------------------------- textures
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function valueNoise(N, cells, seed) {
  const r = rng(seed);
  const lat = new Float32Array(cells * cells).map(() => r());
  const out = new Float32Array(N * N);
  const f = cells / N;
  for (let y = 0; y < N; y++) {
    const gy = y * f;
    const y0 = Math.floor(gy);
    const ty = gy - y0;
    const sy = ty * ty * (3 - 2 * ty);
    const r0 = (y0 % cells) * cells;
    const r1 = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < N; x++) {
      const gx = x * f;
      const x0 = Math.floor(gx);
      const tx = gx - x0;
      const sx = tx * tx * (3 - 2 * tx);
      const c0 = x0 % cells;
      const c1 = (x0 + 1) % cells;
      const a = lat[r0 + c0] + (lat[r0 + c1] - lat[r0 + c0]) * sx;
      const b = lat[r1 + c0] + (lat[r1 + c1] - lat[r1 + c0]) * sx;
      out[y * N + x] = a + (b - a) * sy;
    }
  }
  return out;
}
function fbm(N, base, oct, seed) {
  const out = new Float32Array(N * N);
  let amp = 1;
  let tot = 0;
  for (let o = 0; o < oct; o++) {
    const n = valueNoise(N, base << o, seed + o * 101);
    for (let k = 0; k < out.length; k++) out[k] += n[k] * amp;
    tot += amp;
    amp *= 0.5;
  }
  for (let k = 0; k < out.length; k++) out[k] /= tot;
  return out;
}
function scratches(N, count, seed) {
  const r = rng(seed);
  const out = new Float32Array(N * N);
  const dirs = [r() * Math.PI, r() * Math.PI, r() * Math.PI];
  for (let c = 0; c < count; c++) {
    const a = dirs[c % 3] + (r() - 0.5) * 0.5;
    const len = 20 + r() ** 2 * 320;
    const depth = 0.25 + r() * 0.75;
    let x = r() * N;
    let y = r() * N;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    for (let s = 0; s < len; s++) {
      const fade = Math.sin((Math.PI * s) / len);
      const ix = ((Math.floor(x) % N) + N) % N;
      const iy = ((Math.floor(y) % N) + N) % N;
      const k = iy * N + ix;
      out[k] = Math.max(out[k], depth * fade);
      x += dx;
      y += dy;
    }
  }
  return out;
}
async function writeMaps(prefix, seed, { stipple = 0 } = {}) {
  const N = TEX;
  const low = fbm(N, 4, 4, seed);
  const fine = fbm(N, 64, 3, seed + 7);
  const micro = valueNoise(N, 512, seed + 13);
  const sc = scratches(N, 2600, seed + 29);
  const stip = stipple ? valueNoise(N, 256, seed + 41) : null;
  const H = new Float32Array(N * N);
  for (let k = 0; k < H.length; k++) {
    let h = 0.35 * fine[k] + 0.18 * micro[k] - 0.55 * sc[k];
    if (stip) h += stipple * (stip[k] > 0.62 ? 1 : 0) * 0.6;
    H[k] = h;
  }
  const alb = Buffer.alloc(N * N * 3);
  const nor = Buffer.alloc(N * N * 3);
  const orm = Buffer.alloc(N * N * 3);
  const str = 3.2;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = y * N + x;
      const hx = H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)];
      const hy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x];
      let nx = -hx * str;
      let ny = -hy * str;
      const nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l;
      ny /= l;
      nor[k * 3] = Math.round((nx * 0.5 + 0.5) * 255);
      nor[k * 3 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nor[k * 3 + 2] = Math.round((nz / l) * 0.5 * 255 + 127.5);
      const g = 0.86 + 0.1 * (low[k] - 0.5) + 0.05 * (fine[k] - 0.5) + 0.28 * sc[k];
      const v = Math.max(0, Math.min(255, Math.round(g * 235)));
      alb[k * 3] = v;
      alb[k * 3 + 1] = Math.max(0, v - 1);
      alb[k * 3 + 2] = Math.max(0, v - 3);
      orm[k * 3] = Math.round(255 * (0.9 + 0.1 * low[k]));
      orm[k * 3 + 1] = Math.round(255 * Math.max(0.2, Math.min(1, 0.78 + 0.18 * (fine[k] - 0.5) - 0.38 * sc[k])));
      orm[k * 3 + 2] = 255;
    }
  }
  const raw = { raw: { width: N, height: N, channels: 3 } };
  await sharp(alb, raw).webp({ quality: 82 }).toFile(`${OUT}/${prefix}_albedo.webp`);
  await sharp(nor, raw).webp({ quality: 80 }).toFile(`${OUT}/${prefix}_normal.webp`);
  await sharp(orm, raw).webp({ quality: 82 }).toFile(`${OUT}/${prefix}_orm.webp`);
}

// ---------------------------------------------------------------- main
mkdirSync(OUT, { recursive: true });
const io = new NodeIO();
for (const [file, build] of [
  ['m4a1_tactical.glb', buildM4],
  ['pistol_tactical.glb', buildPistol],
]) {
  const M = build();
  const doc = M.finish();
  writeFileSync(`${OUT}/${file}`, await io.writeBinary(doc));
  console.log(`${file}: ${Math.round(M.tris)} tris, parts: ${[...M.parts.keys()].join(', ')}`);
}
await writeMaps('m4a1_tactical', 1337);
await writeMaps('pistol_tactical', 4242, { stipple: 0.25 });
console.log('maps written to', OUT);
