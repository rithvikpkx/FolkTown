// Room-kit "auto" integration: a generated interior for a module drawn with any kit (common.js, ctx, g3/g5/g7 kits...),
// with no facade hooks. finish(h, { auto: true }) (index.js) uses these:
//   exitsFromLayout   the plan's exterior doors become the entrances (instead of RK.door calls)
//   dropCovered       the module's footprint solids / boxes inside the shell go (the interior's colliders replace them)
//   cutApertures      door openings cut into every mesh of the module's group at those entrances (triangles clipped
//                     against an oriented box, attributes interpolated; instances whose centre is inside are hidden)
// Pure functions of their inputs; deterministic.
import {
  BufferAttribute,
  BufferGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { inRing } from './geom.js';

/** layout exits (local centre, width, axis) -> rec.doors entries (world [x,z] ends; sill/head in module y) */
export function exitsFromLayout(L, toW, FY, CY, minW = 1.0) {
  return (L.ground.exits || []).map((e) => {
    const h = Math.max(minW, e.w) / 2,
      a = e.axis === 'x' ? [e.c[0] - h, e.c[1]] : [e.c[0], e.c[1] - h],
      b = e.axis === 'x' ? [e.c[0] + h, e.c[1]] : [e.c[0], e.c[1] + h];
    return {
      a: toW(...a),
      b: toW(...b),
      y0: FY,
      y1: Math.min(CY - 0.1, FY + 2.3),
      o: 0,
      ...(e.g != null ? { g: e.g } : {}),
      ...(e.cut != null ? { cut: e.cut } : {}),
      ...(e.stoop != null ? { stoop: e.stoop } : {}),
      ...(e.approach
        ? { approach: e.approach.map((q) => [...toW(q[0], q[1]), ...q.slice(2)]) }
        : {}),
    };
  });
}

const polyOf = (s) => (Array.isArray(s) ? s : s?.poly);
const bb = (p) => {
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (const [x, z] of p) {
    x0 = Math.min(x0, x);
    z0 = Math.min(z0, z);
    x1 = Math.max(x1, x);
    z1 = Math.max(z1, z);
  }
  return [x0, z0, x1, z1];
};
/** share of poly's area (10x10 samples of its bbox that fall inside it) inside the union of rings */
export function coveredShare(poly, rings) {
  const [x0, z0, x1, z1] = bb(poly);
  let n = 0,
    k = 0;
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 10; i++) {
      const x = x0 + ((i + 0.5) / 10) * (x1 - x0),
        z = z0 + ((j + 0.5) / 10) * (z1 - z0);
      if (!inRing(x, z, poly)) continue;
      n++;
      if (rings.some((r) => inRing(x, z, r))) k++;
    }
  return n ? k / n : 0;
}

/**
 * Drop the module's ground-standing solids and boxes that lie >= `share` inside the shell rings (world).
 * yTop / yTopBox: base y (solids: relative to the module base; boxes: module y) above which a piece counts as
 * elevated and stays (upper storeys, canopies).
 * @returns { dropped: polys (for covers/footprints), solids, boxes }
 */
export function dropCovered(h, rings, { share = 0.7, yTop = 0.6, yTopBox = yTop } = {}) {
  const dropped = [];
  const solids = (h.solids || []).filter((s) => {
    const p = polyOf(s);
    if (!p || p.length < 3) return true;
    const base = Array.isArray(s) ? 0 : (s.baseY ?? 0);
    if (base > yTop || coveredShare(p, rings) < share) return true;
    dropped.push(p);
    return false;
  });
  const v = (q) => (Array.isArray(q) ? { x: q[0], y: q[1], z: q[2] } : q); // boxes take [x,y,z] or {x,y,z}
  const boxes = (h.boxes || []).filter((b) => {
    if (!b?.min || !b?.max) return true;
    const mn = v(b.min),
      mx = v(b.max);
    if (mn.y > yTopBox) return true;
    const p = [
      [mn.x, mn.z],
      [mx.x, mn.z],
      [mx.x, mx.z],
      [mn.x, mx.z],
    ];
    if (coveredShare(p, rings) < share) return true;
    dropped.push(p);
    return false;
  });
  return { dropped, solids, boxes };
}

/**
 * An aperture: oriented box in the group's frame. c: [x, y0, z] on the wall line at sill height; u: unit [x, z] along
 * the wall; n: unit [x, z] inward; hu: half width; n0..n1: depth range along n; h: height above y0.
 */
const boxMatrix = (A) => {
  const [ux, uz] = A.u,
    [nx, nz] = A.n; // box-local x = along u, y = up, z = along n
  const m = new Matrix4().set(ux, 0, uz, 0, 0, 1, 0, 0, nx, 0, nz, 0, 0, 0, 0, 1);
  const t = new Vector3(-A.c[0], -A.c[1], -A.c[2]).applyMatrix4(m);
  m.setPosition(t);
  return m;
};

/** clip convex polygon (verts: {p:[3], a:Float32Array}) to p[k] <= lim (below) or >= lim */
function clip(poly, k, lim, below) {
  const out = [],
    n = poly.length;
  const ins = (v) => (below ? v.p[k] <= lim : v.p[k] >= lim);
  for (let i = 0; i < n; i++) {
    const A = poly[i],
      B = poly[(i + 1) % n],
      ia = ins(A),
      ib = ins(B);
    if (ia) out.push(A);
    if (ia !== ib) {
      const t = (lim - A.p[k]) / (B.p[k] - A.p[k]),
        a = new Float32Array(A.a.length);
      for (let j = 0; j < a.length; j++) a[j] = A.a[j] + (B.a[j] - A.a[j]) * t;
      const p = [
        A.p[0] + (B.p[0] - A.p[0]) * t,
        A.p[1] + (B.p[1] - A.p[1]) * t,
        A.p[2] + (B.p[2] - A.p[2]) * t,
      ];
      p[k] = lim;
      out.push({ p, a });
    }
  }
  return out;
}

/** a triangle minus the box [-hu,hu] x [0,h] x [n0,n1] (box-local): convex pieces outside it */
export function subtractBox(tri, B) {
  const planes = [
    [0, -B.hu, false],
    [0, B.hu, true],
    [1, 0, false],
    [1, B.h, true],
    [2, B.n0, false],
    [2, B.n1, true],
  ];
  const pieces = [];
  let rest = tri;
  for (const [k, lim, below] of planes) {
    const out = clip(rest, k, lim, !below);
    if (out.length >= 3) pieces.push(out);
    rest = clip(rest, k, lim, below);
    if (rest.length < 3) break;
  }
  return pieces;
}

const EPS = 1e-4;
const triBox = (P, B) => {
  // P: 3 box-local points; true if its AABB overlaps the box
  for (let k = 0; k < 3; k++) {
    const lo = k === 0 ? -B.hu : k === 1 ? 0 : B.n0,
      hi = k === 0 ? B.hu : k === 1 ? B.h : B.n1;
    if (
      Math.max(P[0][k], P[1][k], P[2][k]) <= lo + EPS ||
      Math.min(P[0][k], P[1][k], P[2][k]) >= hi - EPS
    )
      return false;
  }
  return true;
};

/** cut one geometry (mesh-local) against apertures given as { B, M (mesh-local -> box-local) }; null if untouched */
function cutGeometry(g, cuts) {
  const pos = g.attributes.position;
  if (!pos || g.morphAttributes?.position) return null;
  const idx = g.index,
    nTri = (idx ? idx.count : pos.count) / 3,
    vi = (t, j) => (idx ? idx.getX(t * 3 + j) : t * 3 + j);
  const v = new Vector3();
  // quick reject: any triangle overlapping any box?
  const local = (i, M) => {
    v.fromBufferAttribute(pos, i).applyMatrix4(M);
    return [v.x, v.y, v.z];
  };
  const hit = new Uint8Array(nTri);
  let any = false;
  for (let t = 0; t < nTri; t++)
    for (const c of cuts) {
      const P = [local(vi(t, 0), c.M), local(vi(t, 1), c.M), local(vi(t, 2), c.M)];
      if (triBox(P, c.B)) {
        hit[t] = 1;
        any = true;
        break;
      }
    }
  if (!any) return null;
  const names = Object.keys(g.attributes),
    attrs = names.map((k) => g.attributes[k]),
    sizes = attrs.map((a) => a.itemSize),
    stride = sizes.reduce((s, x) => s + x, 0);
  const read = (i) => {
    const a = new Float32Array(stride);
    let o = 0;
    for (let q = 0; q < attrs.length; q++) {
      const A = attrs[q];
      a[o] = A.getX(i);
      if (sizes[q] > 1) a[o + 1] = A.getY(i);
      if (sizes[q] > 2) a[o + 2] = A.getZ(i);
      if (sizes[q] > 3) a[o + 3] = A.getW(i);
      o += sizes[q];
    }
    return a;
  };
  const pi = names.indexOf('position');
  let po = 0;
  for (let q = 0; q < pi; q++) po += sizes[q];
  const out = []; // flat vertex records (Float32Array stride)
  const groups = g.groups.length
    ? g.groups
    : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
  const newGroups = [];
  for (const gr of groups) {
    const start = out.length;
    for (let t = gr.start / 3; t < (gr.start + gr.count) / 3; t++) {
      const recs = [read(vi(t, 0)), read(vi(t, 1)), read(vi(t, 2))];
      if (!hit[t]) {
        out.push(...recs);
        continue;
      }
      let pieces = [recs];
      for (const c of cuts) {
        const next = [];
        for (const poly of pieces) {
          const verts = poly.map((a) => {
            v.set(a[po], a[po + 1], a[po + 2]).applyMatrix4(c.M);
            return { p: [v.x, v.y, v.z], a };
          });
          for (const p of subtractBox(verts, c.B)) next.push(p.map((x) => x.a));
        }
        pieces = next;
      }
      for (const poly of pieces)
        for (let k = 1; k + 1 < poly.length; k++) out.push(poly[0], poly[k], poly[k + 1]);
    }
    newGroups.push({ start, count: out.length - start, materialIndex: gr.materialIndex });
  }
  const ng = new BufferGeometry();
  let o = 0;
  for (let q = 0; q < attrs.length; q++) {
    const s = sizes[q],
      arr = new Float32Array(out.length * s);
    for (let i = 0; i < out.length; i++) for (let j = 0; j < s; j++) arr[i * s + j] = out[i][o + j];
    if (names[q] === 'normal')
      for (let i = 0; i < out.length; i++) {
        const l = Math.hypot(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]) || 1;
        arr[i * 3] /= l;
        arr[i * 3 + 1] /= l;
        arr[i * 3 + 2] /= l;
      }
    ng.setAttribute(names[q], new BufferAttribute(arr, s, attrs[q].normalized));
    o += s;
  }
  if (g.groups.length)
    for (const gr of newGroups) ng.addGroup(gr.start, gr.count, gr.materialIndex);
  ng.name = g.name;
  ng.userData = { ...g.userData };
  ng.computeBoundingBox();
  ng.computeBoundingSphere();
  return ng;
}

/**
 * Cut the apertures into every mesh under `group` (its own frame). Meshes' geometries are replaced, never edited
 * (they may be shared); instanced meshes hide the instances whose centre falls inside an aperture.
 * @returns { meshes, instances, tris } what changed
 */
export function cutApertures(group, aps) {
  const st = { meshes: 0, instances: 0, tris: 0 };
  if (!aps.length) return st;
  group.updateMatrixWorld(true);
  const gInv = new Matrix4().copy(group.matrixWorld).invert();
  const boxes = aps.map((A) => ({
    A,
    Bm: boxMatrix(A),
    B: { hu: A.hu, h: A.h, n0: A.n0, n1: A.n1 },
  }));
  const rel = new Matrix4(),
    M = new Matrix4(),
    zero = new Matrix4().makeScale(0, 0, 0),
    im = new Matrix4(),
    v = new Vector3();
  const meshes = [];
  group.traverse((m) => {
    if (m.isMesh && m.geometry?.attributes?.position) meshes.push(m);
  });
  for (const m of meshes) {
    rel.multiplyMatrices(gInv, m.matrixWorld);
    if (m.isInstancedMesh) {
      const g = m.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      let changed = false;
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, im);
        v.copy(g.boundingSphere.center).applyMatrix4(im).applyMatrix4(rel);
        for (const b of boxes) {
          const p = v.clone().applyMatrix4(b.Bm);
          if (Math.abs(p.x) < b.B.hu && p.y > 0 && p.y < b.B.h && p.z > b.B.n0 && p.z < b.B.n1) {
            m.setMatrixAt(i, zero);
            changed = true;
            st.instances++;
            break;
          }
        }
      }
      if (changed) {
        m.instanceMatrix.needsUpdate = true;
        m.computeBoundingSphere?.();
      }
      continue;
    }
    const g = m.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const cuts = [];
    for (const b of boxes) {
      M.multiplyMatrices(b.Bm, rel);
      // reject on the geometry's box corners in box-local space
      const bx = g.boundingBox,
        lo = [Infinity, Infinity, Infinity],
        hi = [-Infinity, -Infinity, -Infinity];
      for (let c = 0; c < 8; c++) {
        v.set(
          c & 1 ? bx.max.x : bx.min.x,
          c & 2 ? bx.max.y : bx.min.y,
          c & 4 ? bx.max.z : bx.min.z,
        ).applyMatrix4(M);
        lo[0] = Math.min(lo[0], v.x);
        lo[1] = Math.min(lo[1], v.y);
        lo[2] = Math.min(lo[2], v.z);
        hi[0] = Math.max(hi[0], v.x);
        hi[1] = Math.max(hi[1], v.y);
        hi[2] = Math.max(hi[2], v.z);
      }
      if (
        hi[0] <= -b.B.hu ||
        lo[0] >= b.B.hu ||
        hi[1] <= 0 ||
        lo[1] >= b.B.h ||
        hi[2] <= b.B.n0 ||
        lo[2] >= b.B.n1
      )
        continue;
      cuts.push({ B: b.B, M: M.clone() });
    }
    if (!cuts.length) continue;
    const ng = cutGeometry(g, cuts);
    if (!ng) continue;
    st.meshes++;
    st.tris +=
      ng.attributes.position.count / 3 -
      (g.index ? g.index.count : g.attributes.position.count) / 3;
    m.geometry = ng;
  }
  return st;
}

let stoopMat = null;
/**
 * Outside steps up to a raised ground floor at each exit (auto mode: the module drew none where the plan's doors are):
 * a 1.2 m landing at the floor, then risers <= 0.18 m down to the grade, door width + 0.8 m wide.
 * exits: prep exits; P: prep (P.P local frame); toW: local -> world; FY: floor (module y above the base); baseY: the
 * module's base y; grade: ground at the exits above the base (an exit's own g wins). An exit's own stoop
 * { land, run, rise, pad, mesh } matches steps the module already draws (mesh: false = colliders only; pad = half-width
 * beyond the door; false = none). Returns { solids, mesh|null }.
 */
export function stoops(exits, P, toW, { FY, baseY = 0, grade = 0, land = 1.2, run = 0.3 } = {}) {
  const solids = [],
    pos = [],
    nor = [];
  const quad = (a, b, c, d, n) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i++) nor.push(...n);
  };
  // entrances on one wall whose stoops would overlap share one (two overlapping slabs would put coplanar faces in the
  // colliders, and a ray hitting them ties)
  const runs = [];
  for (const d of exits) {
    const H = FY - (d.g ?? grade);
    if (H <= 0.2 || d.stoop === false) continue;
    const S = { land, run, rise: 0.18, pad: 0.4, mesh: true, ...d.stoop },
      key = JSON.stringify([d.g ?? grade, d.stoop || null]),
      u0 = d.u0 - S.pad,
      u1 = d.u1 + S.pad,
      o = runs.find((r) => r.d.s === d.s && r.key === key && u0 < r.u1 && u1 > r.u0);
    if (o) {
      o.u0 = Math.min(o.u0, u0);
      o.u1 = Math.max(o.u1, u1);
    } else runs.push({ d, S, H, key, u0, u1 });
  }
  for (const { d, S, H, u0, u1 } of runs) {
    const nR = Math.ceil(H / S.rise - 1e-6),
      rise = H / nR,
      gr = d.g ?? grade;
    const w = (u, o, y) => {
      const p = toW(...P.P(d.s, u, o));
      return [p[0], y, p[1]];
    };
    const nW = (() => {
        const a = toW(...P.P(d.s, 0, 0)),
          b = toW(...P.P(d.s, 0, 1));
        return [b[0] - a[0], b[1] - a[1]];
      })(),
      uW = (() => {
        const a = toW(...P.P(d.s, 0, 0)),
          b = toW(...P.P(d.s, 1, 0));
        return [b[0] - a[0], b[1] - a[1]];
      })();
    // tread k: outward from o0 to o1 (o negative = outside), top y
    const tread = (o0, o1, top) => {
      const y0 = baseY + gr - 0.4,
        y1 = baseY + top;
      solids.push({
        poly: [w(u0, o0, 0), w(u1, o0, 0), w(u1, o1, 0), w(u0, o1, 0)].map((p) => [p[0], p[2]]),
        baseY: y0,
        topY: y1,
        surface: 'concrete',
        noProxy: true,
      });
      if (!S.mesh) return;
      const a = w(u0, o0, y1),
        b = w(u1, o0, y1),
        c = w(u1, o1, y1),
        e = w(u0, o1, y1);
      quad(a, b, c, e, [0, 1, 0]);
      const yb = baseY + gr - 0.05;
      // riser (outer face), and the two ends
      quad(w(u0, o1, yb), w(u1, o1, yb), w(u1, o1, y1), w(u0, o1, y1), [-nW[0], 0, -nW[1]]);
      quad(w(u0, o0, yb), w(u0, o1, yb), w(u0, o1, y1), w(u0, o0, y1), [-uW[0], 0, -uW[1]]);
      quad(w(u1, o1, yb), w(u1, o0, yb), w(u1, o0, y1), w(u1, o1, y1), [uW[0], 0, uW[1]]);
    };
    tread(0.05, -S.land, H + gr);
    for (let i = 1; i < nR; i++)
      tread(-S.land - (i - 1) * S.run, -S.land - i * S.run, H + gr - i * rise);
  }
  if (!pos.length) return { solids, mesh: null };
  // winding: make every face's triangles face its normal
  for (let i = 0; i < pos.length; i += 9) {
    const ax = pos[i + 3] - pos[i],
      ay = pos[i + 4] - pos[i + 1],
      az = pos[i + 5] - pos[i + 2],
      bx = pos[i + 6] - pos[i],
      by = pos[i + 7] - pos[i + 1],
      bz = pos[i + 8] - pos[i + 2];
    const cx = ay * bz - az * by,
      cy = az * bx - ax * bz,
      cz = ax * by - ay * bx;
    if (cx * nor[i] + cy * nor[i + 1] + cz * nor[i + 2] < 0)
      for (let k = 0; k < 3; k++) {
        const t = pos[i + 3 + k];
        pos[i + 3 + k] = pos[i + 6 + k];
        pos[i + 6 + k] = t;
      }
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    nor[i] /= l;
    nor[i + 1] /= l;
    nor[i + 2] /= l;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.computeBoundingSphere();
  stoopMat ||= new MeshStandardMaterial({ color: 0xa7a39a, roughness: 0.92 });
  const mesh = new Mesh(g, stoopMat);
  mesh.name = 'roomkit-stoops';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { solids, mesh };
}
