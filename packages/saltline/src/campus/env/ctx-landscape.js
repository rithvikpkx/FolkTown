// Landscape context (team context): the small built things that make open ground read as a real place, from
// public/campus/ctx/land.json (tools/alt-context/build-ctx-land.mjs, OSM) plus the zone's sports fields and golf greens:
//   fences (chain-link, metal, post-and-rail), hedges, low walls, golf flags and tee markers, sports-field furniture by sport
//   (soccer goals with nets, football goalposts, baseball/softball backstops, tennis nets and fences, basketball hoops,
//   volleyball nets), the unmarked intramural pitch tiled into marked soccer fields, playground sets, water towers, masts, chimneys.
// Everything is merged per 256 m chunk and per material, so a chunk costs at most five draw calls; chunks hide by distance.
// No collision (decorative), and anything inside a hero hotspot (opts.covers) is skipped.
import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3,
} from 'three';

const CH = 256;
const rng = (seed) => () => ((seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0), ((seed ^ (seed >>> 14)) >>> 0) / 4294967296);

// ------------------------------------------------------------------ materials
function canvasTex(w, h, draw, repeat = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}
// see-through meshes (chain-link, nets, pickets): mip-averaged alpha drives a screen-door dither, so the mesh is crisp up close
// and fades to a grey haze far away instead of vanishing or turning solid
function ditherMesh(m) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `
      { float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        if (diffuseColor.a < ign * 0.9 + 0.05) discard; }`);
  };
  return m;
}
let MATS = null;
function mats() {
  if (MATS) return MATS;
  const chain = canvasTex(64, 64, (c, w) => { // one chain-link diamond per tile (drawn at 2x real size)
    c.clearRect(0, 0, w, w); c.strokeStyle = '#fff'; c.lineWidth = 7;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(w, w); c.moveTo(w, 0); c.lineTo(0, w); c.stroke();
  });
  const picket = canvasTex(64, 64, (c, w) => { c.clearRect(0, 0, w, w); c.fillStyle = '#fff'; c.fillRect(26, 0, 12, w); });
  const net = canvasTex(32, 32, (c, w) => { c.clearRect(0, 0, w, w); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(0, 0, w, w); });
  const leaf = canvasTex(128, 128, (c, w) => {
    c.fillStyle = '#7d8c6a'; c.fillRect(0, 0, w, w); const R = rng(5);
    for (let i = 0; i < 900; i++) { const g = 90 + R() * 120 | 0; c.fillStyle = `rgba(${g * 0.75 | 0},${g},${g * 0.6 | 0},.8)`; c.beginPath(); c.ellipse(R() * w, R() * w, 2 + R() * 4, 1.5 + R() * 2.5, R() * 6.3, 0, 6.3); c.fill(); }
    for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(20,30,10,.5)'; c.fillRect(R() * w, R() * w, 2 + R() * 3, 2 + R() * 3); }
  });
  const sm = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  MATS = {
    solid: sm({ vertexColors: true, roughness: 0.7, metalness: 0.15 }),
    chain: ditherMesh(sm({ map: chain, color: 0xb9bdbd, metalness: 0.55, roughness: 0.45, transparent: false, alphaTest: 0.01 })),
    picket: ditherMesh(sm({ map: picket, color: 0x262626, metalness: 0.4, roughness: 0.5, alphaTest: 0.01 })),
    net: ditherMesh(sm({ map: net, color: 0xf2f2f2, roughness: 0.8, alphaTest: 0.01 })),
    hedge: sm({ map: leaf, vertexColors: true, roughness: 0.95 }),
    paint: sm({ color: 0xf4f4ef, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    dirt: sm({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  for (const [k, m] of Object.entries(MATS)) m.customProgramCacheKey = () => 'ctx_land_' + k;
  MATS.shrub = MATS.hedge; MATS.mulch = MATS.dirt;
  return MATS;
}
// how far each material stays visible (m from the camera to the chunk edge)
const VIS = { solid: 700, chain: 260, picket: 200, net: 220, hedge: 800, paint: 450, dirt: 900, shrub: 260, mulch: 300 };

// ------------------------------------------------------------------ geometry accumulator
class Acc {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  tri(a, b, c, col, ua = [0, 0], ub = [1, 0], uc = [1, 1]) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (ny < -0.2) { nx = -nx; ny = -ny; nz = -nz; } // double-sided: keep the up-facing normal (three flips it on back faces)
    for (const [p, u] of [[a, ua], [b, ub], [c, uc]]) { this.p.push(p[0], p[1], p[2]); this.n.push(nx, ny, nz); this.u.push(u[0], u[1]); this.c.push(col.r, col.g, col.b); }
  }
  triN(a, b, c, na, nb, nc, col, ua, ub, uc) { // explicit (smooth) normals
    for (const [p, n, u] of [[a, na, ua], [b, nb, ub], [c, nc, uc]]) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u[0], u[1]); this.c.push(col.r, col.g, col.b); }
  }
  quad(a, b, c, d, col, uv) { const q = uv || [[0, 0], [1, 0], [1, 1], [0, 1]]; this.tri(a, b, c, col, q[0], q[1], q[2]); this.tri(a, c, d, col, q[0], q[2], q[3]); }
  // box centred (cx, cz), half sizes hx (along angle ang) / hz, from y0 to y1; no bottom face
  box(cx, cz, hx, hz, ang, y0, y1, col) {
    const c0 = Math.cos(ang), s0 = Math.sin(ang), k = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, w]) => [cx + u * c0 - w * s0, cz + u * s0 + w * c0]);
    for (let i = 0; i < 4; i++) { const a = k[i], b = k[(i + 1) % 4]; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], col); }
    this.quad([k[0][0], y1, k[0][1]], [k[1][0], y1, k[1][1]], [k[2][0], y1, k[2][1]], [k[3][0], y1, k[3][1]], col);
  }
  post(x, z, y0, y1, r, col) { this.box(x, z, r, r, 0, y0, y1, col); }
  // square tube of half-width r between two 3D points
  beam(A, B, r, col) {
    const d = new Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize();
    const u = Math.abs(d.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3().crossVectors(d, new Vector3(0, 1, 0)).normalize(), v = new Vector3().crossVectors(u, d);
    const off = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [(u.x * a + v.x * b) * r, (u.y * a + v.y * b) * r, (u.z * a + v.z * b) * r]);
    for (let i = 0; i < 4; i++) {
      const o1 = off[i], o2 = off[(i + 1) % 4];
      this.quad([A[0] + o1[0], A[1] + o1[1], A[2] + o1[2]], [B[0] + o1[0], B[1] + o1[1], B[2] + o1[2]], [B[0] + o2[0], B[1] + o2[1], B[2] + o2[2]], [A[0] + o2[0], A[1] + o2[1], A[2] + o2[2]], col);
    }
  }
  // vertical panel between ground points (x,y,z)A and B, from heights h0 to h1 above them; uv in tiles of size t
  panel(A, B, h0, h1, t, col) {
    const L = Math.hypot(B[0] - A[0], B[2] - A[2]), u = L / t, v0 = h0 / t, v1 = h1 / t;
    this.quad([A[0], A[1] + h0, A[2]], [B[0], B[1] + h0, B[2]], [B[0], B[1] + h1, B[2]], [A[0], A[1] + h1, A[2]], col, [[0, v0], [u, v0], [u, v1], [0, v1]]);
  }
  get empty() { return this.p.length === 0; }
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new Float32BufferAttribute(this.c, 3));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

// ------------------------------------------------------------------ helpers
const C = (h) => new Color(h);
const COL = {
  galv: C('#9fa3a3'), dark: C('#2a2a2a'), white: C('#ecebe6'), yellow: C('#e3c21c'), wood: C('#7b5d42'), woodL: C('#a68a68'),
  lime: C('#cfc5ab'), conc: C('#b3afa6'), orange: C('#d9631e'), red: C('#b8261e'), blue: C('#2c56a8'), green: C('#2f7a3a'),
  brick: C('#8a4a36'), dirt: C('#9a6a48'), dirtL: C('#a8785a'), mulch: C('#4a3426'), yew: C('#7d9c66'), box: C('#a3bf78'), shrubA: C('#94b46c'), shrubB: C('#86a85f'), tank: C('#d9dfe2'), steel: C('#8d9396'), hedge: C('#86a464'), hedgeD: C('#6f8d56'),
};
const area = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return a / 2; };
const centroid = (p) => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; };
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// minimum-area oriented rectangle: centre, unit long axis (ax), half length/width
function obb(poly) {
  const h = hull(poly); let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-3) continue;
    const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const q of h) { const u = q[0] * ux + q[1] * uz, v = -q[0] * uz + q[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const ar = (u1 - u0) * (v1 - v0);
    if (!best || ar < best.ar) {
      const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, c = [cu * ux - cv * uz, cu * uz + cv * ux];
      best = (u1 - u0) >= (v1 - v0) ? { ar, c, ax: [ux, uz], hl: (u1 - u0) / 2, hw: (v1 - v0) / 2 } : { ar, c, ax: [-uz, ux], hl: (v1 - v0) / 2, hw: (u1 - u0) / 2 };
    }
  }
  return best;
}

// ------------------------------------------------------------------ build
/** opts: { terrain, covers(x,z), y0 }. Resolves to a Group with update(camera) and stats. */
export async function buildLandscape(zone, opts = {}) {
  const r = await fetch(import.meta.env.BASE_URL + 'campus/ctx/land.json');
  if (!r.ok) throw new Error('land.json ' + r.status);
  const land = await r.json();
  const TR = opts.terrain, Y0 = opts.y0 ?? 0, covers = opts.covers || (() => false), M = mats();
  const B = zone.bounds || { minX: -1e9, maxX: 1e9, minZ: -1e9, maxZ: 1e9 };
  const inB = (x, z) => x >= B.minX && x <= B.maxX && z >= B.minZ && z <= B.maxZ;
  const gy = (x, z) => (TR ? TR.heightAt(x, z) : 0) + Y0;
  const chunks = new Map();
  const acc = (x, z, mat) => {
    const k = Math.floor(x / CH) * 4096 + Math.floor(z / CH); let c = chunks.get(k);
    if (!c) chunks.set(k, (c = { i: Math.floor(x / CH), j: Math.floor(z / CH), m: {} }));
    return c.m[mat] || (c.m[mat] = new Acc());
  };
  const ok = (x, z) => inB(x, z) && !covers(x, z);
  const stats = { fences: 0, hedges: 0, walls: 0, flags: 0, fields: 0, imFields: 0, play: 0, towers: 0 };
  // walk a polyline in pieces of at most `step` m, calling fn(A, B) with ground points
  const pieces = (p, step, fn) => {
    for (let i = 0; i + 1 < p.length; i++) {
      const a = p[i], b = p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / step));
      for (let k = 0; k < n; k++) {
        const x0 = a[0] + (b[0] - a[0]) * k / n, z0 = a[1] + (b[1] - a[1]) * k / n, x1 = a[0] + (b[0] - a[0]) * (k + 1) / n, z1 = a[1] + (b[1] - a[1]) * (k + 1) / n;
        if (!ok((x0 + x1) / 2, (z0 + z1) / 2)) continue;
        fn([x0, gy(x0, z0), z0], [x1, gy(x1, z1), z1], k === 0);
      }
    }
  };

  // ---- fences
  const chainFence = (p, h, post = 3) => {
    pieces(p, post, (A, Bp) => {
      const S = acc(A[0], A[2], 'solid');
      S.post(A[0], A[2], A[1] - 0.2, A[1] + h + 0.05, 0.035, COL.galv);
      S.beam([A[0], A[1] + h, A[2]], [Bp[0], Bp[1] + h, Bp[2]], 0.022, COL.galv);
      acc(A[0], A[2], 'chain').panel(A, Bp, 0.03, h, 0.1, COL.white);
    });
    const e = p[p.length - 1]; if (ok(e[0], e[1])) acc(e[0], e[1], 'solid').post(e[0], e[1], gy(e[0], e[1]) - 0.2, gy(e[0], e[1]) + h + 0.05, 0.035, COL.galv);
  };
  for (const f of land.fence || []) {
    stats.fences++;
    if (f.t === 'chain') chainFence(f.p, 1.9);
    else if (f.t === 'metal') pieces(f.p, 2.4, (A, Bp) => { // black ornamental: posts, two rails, pickets
      const S = acc(A[0], A[2], 'solid');
      S.post(A[0], A[2], A[1] - 0.1, A[1] + 1.55, 0.05, COL.dark);
      for (const h of [0.12, 1.4]) S.beam([A[0], A[1] + h, A[2]], [Bp[0], Bp[1] + h, Bp[2]], 0.02, COL.dark);
      acc(A[0], A[2], 'picket').panel(A, Bp, 0.05, 1.5, 0.12, COL.white);
    });
    else pieces(f.p, 2.5, (A, Bp) => { // post and rail
      const S = acc(A[0], A[2], 'solid');
      S.post(A[0], A[2], A[1] - 0.1, A[1] + 1.15, 0.06, COL.wood);
      for (const h of [0.45, 0.95]) S.beam([A[0], A[1] + h, A[2]], [Bp[0], Bp[1] + h, Bp[2]], 0.04, COL.woodL);
    });
  }
  // ---- hedges: open lines are swept boxes; small closed rings are clipped hedge blocks
  const hedgeLine = (p, w, h) => pieces(p, 4, (A, Bp) => {
    const L = Math.hypot(Bp[0] - A[0], Bp[2] - A[2]), cx = (A[0] + Bp[0]) / 2, cz = (A[2] + Bp[2]) / 2, y = Math.min(A[1], Bp[1]);
    const S = acc(cx, cz, 'hedge'), j = rng(Math.round(cx * 7 + cz * 13))();
    S.box(cx, cz, L / 2 + w * 0.3, w / 2, Math.atan2(Bp[2] - A[2], Bp[0] - A[0]), y - 0.1, y + h * (0.92 + 0.16 * j), j < 0.5 ? COL.hedge : COL.hedgeD);
  });
  for (const p of land.hedge || []) {
    stats.hedges++;
    const closed = p.length > 3 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 0.5;
    if (closed && p.length >= 4) {
      const o = obb(p);
      if (o && o.hw < 3) { hedgeLine([[o.c[0] - o.ax[0] * o.hl, o.c[1] - o.ax[1] * o.hl], [o.c[0] + o.ax[0] * o.hl, o.c[1] + o.ax[1] * o.hl]], Math.max(0.8, o.hw * 2), 1.3); continue; }
    }
    hedgeLine(p, 0.9, 1.25);
  }
  // ---- walls
  for (const w of land.wall || []) {
    stats.walls++;
    const h = w.t === 'retain' ? 0.75 : 1.0, th = w.t === 'retain' ? 0.4 : 0.35, col = w.t === 'retain' ? COL.conc : COL.lime;
    pieces(w.p, 3, (A, Bp) => {
      const L = Math.hypot(Bp[0] - A[0], Bp[2] - A[2]), cx = (A[0] + Bp[0]) / 2, cz = (A[2] + Bp[2]) / 2, y = Math.min(A[1], Bp[1]);
      acc(cx, cz, 'solid').box(cx, cz, L / 2 + th / 2, th / 2, Math.atan2(Bp[2] - A[2], Bp[0] - A[0]), y - 0.2, Math.max(A[1], Bp[1]) + h, col);
    });
  }

  // ---- golf: flag on every green (OSM pin, else the green's centroid), tee markers aimed at the pin
  const pins = (land.holes || []).filter((h) => h.pin).map((h) => h.pin);
  for (const a of zone.areas || []) if (a.kind === 'golf_green' && a.poly?.length > 2) {
    const c = centroid(a.poly);
    if (!pins.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 25)) pins.push(c);
  }
  for (const [x, z] of pins) {
    if (!ok(x, z)) continue;
    const y = gy(x, z), S = acc(x, z, 'solid'), R = rng(Math.round(x * 13 + z * 7)), fc = R() < 0.6 ? COL.yellow : COL.red;
    S.post(x, z, y - 0.1, y + 2.35, 0.012, COL.white);
    S.quad([x, y + 1.95, z], [x + 0.5, y + 2.0, z + 0.06], [x + 0.5, y + 2.3, z + 0.06], [x, y + 2.35, z], fc);
    S.box(x, z, 0.06, 0.06, 0, y - 0.05, y + 0.01, COL.white); // cup liner rim
    stats.flags++;
  }
  for (const hl of land.holes || []) {
    if (!hl.tee || !hl.pin) continue;
    const [x, z] = hl.tee; if (!ok(x, z)) continue;
    const dx = hl.pin[0] - x, dz = hl.pin[1] - z, l = Math.hypot(dx, dz) || 1, px = -dz / l * 2.2, pz = dx / l * 2.2;
    const S = acc(x, z, 'solid');
    for (const [k, col] of [[-1, COL.blue], [1, COL.blue]]) { const mx = x + px * k, mz = z + pz * k, y = gy(mx, mz); S.box(mx, mz, 0.09, 0.09, 0, y, y + 0.16, col); }
    const bx = x - dx / l * 4 + px * 1.6, bz = z - dz / l * 4 + pz * 1.6, by = gy(bx, bz); // ball washer + hole sign
    S.post(bx, bz, by, by + 0.95, 0.04, COL.dark); S.box(bx, bz, 0.12, 0.09, 0, by + 0.95, by + 1.2, COL.green);
    S.post(bx + px * 0.6, bz + pz * 0.6, by, by + 0.9, 0.04, COL.wood); S.box(bx + px * 0.6, bz + pz * 0.6, 0.35, 0.04, Math.atan2(dz, dx) + Math.PI / 2, by + 0.6, by + 1.05, COL.woodL);
  }

  // ---- sports fields by sport
  const W = (o, u, v) => [o.c[0] + o.ax[0] * u - o.ax[1] * v, o.c[1] + o.ax[1] * u + o.ax[0] * v]; // field frame (u along, v across) -> world
  const G3 = (p, h = 0) => [p[0], gy(p[0], p[1]) + h, p[1]];
  const goalSoccer = (o, u, dir, w = 7.32, h = 2.44) => { // goal mouth on the line at u, net behind it (dir: +1 net toward +u)
    const p0 = W(o, u, -w / 2), p1 = W(o, u, w / 2), q0 = W(o, u + dir * 2, -w / 2), q1 = W(o, u + dir * 2, w / 2);
    if (!ok(...W(o, u, 0))) return;
    const S = acc(p0[0], p0[1], 'solid'), N = acc(p0[0], p0[1], 'net'), a = G3(p0), b = G3(p1), c = G3(q0), d = G3(q1);
    S.beam(a, [a[0], a[1] + h, a[2]], 0.06, COL.white); S.beam(b, [b[0], b[1] + h, b[2]], 0.06, COL.white);
    S.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.06, COL.white);
    N.quad([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], [d[0], d[1] + 0.3, d[2]], [c[0], c[1] + 0.3, c[2]], COL.white, [[0, 0], [w / 0.12, 0], [w / 0.12, 22], [0, 22]]);
    N.quad([c[0], c[1], c[2]], [d[0], d[1], d[2]], [d[0], d[1] + 0.3, d[2]], [c[0], c[1] + 0.3, c[2]], COL.white, [[0, 0], [w / 0.12, 0], [w / 0.12, 2.5], [0, 2.5]]);
    for (const [s, t] of [[a, c], [b, d]]) N.tri([s[0], s[1], s[2]], [t[0], t[1], t[2]], [s[0], s[1] + h, s[2]], COL.white, [0, 0], [17, 0], [0, 20]);
  };
  const goalFootball = (o, u) => {
    const m = W(o, u, 0); if (!ok(...m)) return;
    const S = acc(m[0], m[1], 'solid'), g = G3(m), l = G3(W(o, u, -2.82)), rr = G3(W(o, u, 2.82)), cb = g[1] + 3.05;
    S.beam(g, [g[0], cb, g[2]], 0.1, COL.yellow);
    S.beam([l[0], cb, l[2]], [rr[0], cb, rr[2]], 0.07, COL.yellow);
    S.beam([l[0], cb, l[2]], [l[0], cb + 6, l[2]], 0.05, COL.yellow); S.beam([rr[0], cb, rr[2]], [rr[0], cb + 6, rr[2]], 0.05, COL.yellow);
  };
  const hoop = (o, u, v, dir) => { // basketball pole behind the baseline at u, backboard facing -dir
    const p = W(o, u + dir * 0.6, v), bb = W(o, u - dir * 0.3, v); if (!ok(...p)) return;
    const S = acc(p[0], p[1], 'solid'), y = gy(p[0], p[1]), ang = Math.atan2(o.ax[1], o.ax[0]) + Math.PI / 2;
    S.post(p[0], p[1], y - 0.1, y + 3.3, 0.07, COL.dark);
    S.beam([p[0], y + 3.25, p[1]], [bb[0], y + 3.25, bb[1]], 0.05, COL.dark);
    S.box(bb[0], bb[1], 0.9, 0.025, ang, y + 2.9, y + 3.95, COL.white);
    const rc = W(o, u - dir * 0.55, v); S.box(rc[0], rc[1], 0.23, 0.23, ang, y + 3.03, y + 3.06, COL.orange);
  };
  const netAcross = (o, u, half, h0, h1, tile = 0.1) => { // net spanning the field width at u
    const a = G3(W(o, u, -half)), b = G3(W(o, u, half)); if (!ok((a[0] + b[0]) / 2, (a[2] + b[2]) / 2)) return;
    const S = acc(a[0], a[2], 'solid');
    S.post(a[0], a[2], a[1] - 0.1, a[1] + h1 + 0.05, 0.04, COL.dark); S.post(b[0], b[2], b[1] - 0.1, b[1] + h1 + 0.05, 0.04, COL.dark);
    acc(a[0], a[2], 'net').panel(a, b, h0, h1 - 0.06, tile, COL.white);
    S.beam([a[0], a[1] + h1 - 0.03, a[2]], [b[0], b[1] + h1 - 0.03, b[2]], 0.03, COL.white);
  };
  const ringFence = (o, h, pad = 0) => {
    const L = o.hl + pad, Wd = o.hw + pad, k = [W(o, -L, -Wd), W(o, L, -Wd), W(o, L, Wd), W(o, -L, Wd)];
    chainFence([...k, k[0]], h);
  };
  // the court grid inside a tennis/basketball polygon: m courts along the long axis, n across, either orientation
  const grid = (o, cl, cw) => {
    const fit = (L, Wd) => { const m = Math.max(1, Math.round(L / cl)), n = Math.max(1, Math.round(Wd / cw)); return { m, n, e: Math.abs(L - m * cl) / L + Math.abs(Wd - n * cw) / Wd }; };
    const A = fit(o.hl * 2, o.hw * 2), Bf = fit(o.hw * 2, o.hl * 2), out = [];
    if (A.e <= Bf.e) for (let i = 0; i < A.m; i++) for (let j = 0; j < A.n; j++) out.push({ c: W(o, -o.hl + (i + 0.5) * o.hl * 2 / A.m, -o.hw + (j + 0.5) * o.hw * 2 / A.n), ax: o.ax, hl: o.hl / A.m, hw: o.hw / A.n });
    else for (let i = 0; i < Bf.n; i++) for (let j = 0; j < Bf.m; j++) out.push({ c: W(o, -o.hl + (i + 0.5) * o.hl * 2 / Bf.n, -o.hw + (j + 0.5) * o.hw * 2 / Bf.m), ax: [-o.ax[1], o.ax[0]], hl: o.hw / Bf.m, hw: o.hl / Bf.n });
    return out;
  };
  const paintLine = (o, u0, v0, u1, v1, w = 0.12) => {
    const a = W(o, u0, v0), b = W(o, u1, v1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 8)), nx = -(b[1] - a[1]) / L * w / 2, nz = (b[0] - a[0]) / L * w / 2;
    for (let k = 0; k < n; k++) {
      const x0 = a[0] + (b[0] - a[0]) * k / n, z0 = a[1] + (b[1] - a[1]) * k / n, x1 = a[0] + (b[0] - a[0]) * (k + 1) / n, z1 = a[1] + (b[1] - a[1]) * (k + 1) / n;
      const y0 = gy(x0, z0) + 0.04, y1 = gy(x1, z1) + 0.04;
      acc(x0, z0, 'paint').quad([x0 - nx, y0, z0 - nz], [x1 - nx, y1, z1 - nz], [x1 + nx, y1, z1 + nz], [x0 + nx, y0, z0 + nz], COL.white);
    }
  };
  const paintRect = (o, u0, v0, u1, v1) => { paintLine(o, u0, v0, u1, v0); paintLine(o, u1, v0, u1, v1); paintLine(o, u1, v1, u0, v1); paintLine(o, u0, v1, u0, v0); };
  const soccerField = (o, marks) => { // full-size pitch in frame o (hl, hw = half length/width)
    const L = o.hl, Wd = o.hw;
    goalSoccer(o, -L, -1); goalSoccer(o, L, 1);
    if (!marks) return;
    paintRect(o, -L, -Wd, L, Wd); paintLine(o, 0, -Wd, 0, Wd);
    for (let i = 0; i < 24; i++) { const a0 = i / 24 * 6.2832, a1 = (i + 1) / 24 * 6.2832; paintLine(o, Math.cos(a0) * 9.15, Math.sin(a0) * 9.15, Math.cos(a1) * 9.15, Math.sin(a1) * 9.15); }
    for (const s of [-1, 1]) { paintRect(o, s * L, -20.15, s * (L - 16.5), 20.15); paintRect(o, s * L, -9.16, s * (L - 5.5), 9.16); }
  };
  for (const f of zone.fields || []) {
    if (!f.poly || f.poly.length < 3) continue;
    const o = obb(f.poly); if (!o || o.hl < 4) continue;
    const ar = Math.abs(area(f.poly)), sp = f.sport || '';
    if (!(sp === '' && ar > 20000) && !ok(o.c[0], o.c[1])) continue;
    stats.fields++;
    if (sp === 'soccer' || (sp === '' && ar > 20000)) {
      if (o.hl * 2 > 150 || o.hw * 2 > 100) { // the big intramural grounds: tile marked 100 x 64 pitches with 12 m run-offs
        const nl = Math.max(1, Math.floor((o.hl * 2 + 12) / 112)), nw = Math.max(1, Math.floor((o.hw * 2 + 12) / 76));
        for (let i = 0; i < nl; i++) for (let j = 0; j < nw; j++) {
          const u = -((nl - 1) * 112) / 2 + i * 112, v = -((nw - 1) * 76) / 2 + j * 76, c = W(o, u, v);
          if (!ok(c[0], c[1])) continue;
          soccerField({ c, ax: o.ax, hl: 50, hw: 32 }, true); stats.imFields++;
        }
      } else if (o.hl > 25) soccerField({ ...o, hl: Math.min(o.hl, 55), hw: Math.min(o.hw, 36) }, false);
    } else if (sp === 'american_football') {
      if (o.hl > 40) { const e = Math.min(o.hl, 60); goalFootball(o, -e); goalFootball(o, e); }
    } else if (sp === 'baseball' || sp === 'softball') {
      // home plate: the hull corner nearest a right angle with long sides (the foul lines); backstop arc behind it
      const h = hull(f.poly); let best = null;
      for (let i = 0; i < h.length; i++) {
        const p = h[(i + h.length - 1) % h.length], q = h[i], n = h[(i + 1) % h.length];
        const a1 = [p[0] - q[0], p[1] - q[1]], a2 = [n[0] - q[0], n[1] - q[1]], l1 = Math.hypot(...a1), l2 = Math.hypot(...a2);
        const cos = (a1[0] * a2[0] + a1[1] * a2[1]) / (l1 * l2 || 1), sc = Math.abs(cos) - Math.min(l1, l2) / 200;
        if (!best || sc < best.sc) best = { sc, q, a1, a2, l1, l2, bis: [a1[0] / l1 + a2[0] / l2, a1[1] / l1 + a2[1] / l2] };
      }
      if (!best) continue;
      const bl = Math.hypot(...best.bis) || 1, bx = best.bis[0] / bl, bz = best.bis[1] / bl; // bisector points into the field
      const Rb = sp === 'baseball' ? 14 : 9, Hb = sp === 'baseball' ? 6 : 4.5, cx = best.q[0] + bx * Rb * 0.45, cz = best.q[1] + bz * Rb * 0.45, a0 = Math.atan2(-bz, -bx);
      const arc = []; for (let i = 0; i <= 10; i++) { const a = a0 - 1.15 + i * 0.23; arc.push([cx + Math.cos(a) * Rb, cz + Math.sin(a) * Rb]); }
      chainFence(arc, Hb, 2.5);
      for (const s of [-1, 1]) { // dugout benches with a roof along each foul line
        const ux = Math.cos(a0 + s * 1.9), uz = Math.sin(a0 + s * 1.9), dx = cx + ux * Rb * 1.05, dz = cz + uz * Rb * 1.05;
        if (!ok(dx, dz)) continue;
        const y = gy(dx, dz), S = acc(dx, dz, 'solid'), ang = Math.atan2(uz, ux) + Math.PI / 2;
        S.box(dx, dz, 4, 0.9, ang, y, y + 0.45, COL.conc); S.box(dx, dz, 4.2, 1.2, ang, y + 2.2, y + 2.3, COL.green);
      }
      // infield skin: dirt fan from home out to the infield arc, minus the grass square (baseball); softball is all dirt
      const hx = best.q[0], hz = best.q[1], ba = Math.atan2(bz, bx), sq = sp === 'baseball' ? 27.43 : 18.29;
      const mound = sp === 'baseball' ? 18.44 : 13.1, arcR = sp === 'baseball' ? 28.96 : 18.3, grassIn = sp === 'baseball' ? sq - 1.3 : 0;
      const P = (r, phi, h = 0.03) => { const x = hx + Math.cos(ba + phi) * r, z = hz + Math.sin(ba + phi) * r; return [x, gy(x, z) + h, z]; };
      const rayCircle = (phi) => { const c = Math.cos(phi); return mound * c + Math.sqrt(Math.max(0, arcR * arcR - mound * mound * (1 - c * c))); }; // ray from home to the arc around the mound
      const rIn = (phi) => grassIn ? grassIn * Math.SQRT2 / (Math.cos(phi) + Math.abs(Math.sin(phi))) : 0;
      if (ok(hx, hz)) {
        const D = acc(hx, hz, 'dirt'), N = 28, dc = COL.dirt, dl = COL.dirtL;
        const ph0 = -Math.PI / 4 - 0.06, ph1 = Math.PI / 4 + 0.06;
        for (let i = 0; i < N; i++) {
          const a = ph0 + (ph1 - ph0) * i / N, b = ph0 + (ph1 - ph0) * (i + 1) / N;
          const ia = Math.max(rIn(Math.max(-Math.PI / 4, Math.min(Math.PI / 4, a))), 0), ib = Math.max(rIn(Math.max(-Math.PI / 4, Math.min(Math.PI / 4, b))), 0);
          D.quad(P(ia, a), P(ib, b), P(rayCircle(b), b), P(rayCircle(a), a), dc);
        }
        if (grassIn) {
          for (const s of [-1, 1]) { // base paths along the foul lines and the home-plate circle
            const ph = s * Math.PI / 4, ux = Math.cos(ba + ph), uz = Math.sin(ba + ph), nx = -uz * 0.95, nz = ux * 0.95;
            for (let k = 0; k < 4; k++) {
              const r0 = sq * k / 4, r1 = sq * (k + 1) / 4, a = [hx + ux * r0, hz + uz * r0], b = [hx + ux * r1, hz + uz * r1];
              D.quad([a[0] - nx, gy(a[0], a[1]) + 0.03, a[1] - nz], [b[0] - nx, gy(b[0], b[1]) + 0.03, b[1] - nz], [b[0] + nx, gy(b[0], b[1]) + 0.03, b[1] + nz], [a[0] + nx, gy(a[0], a[1]) + 0.03, a[1] + nz], dc);
            }
          }
          const disc = (cx2, cz2, r, col) => { const y = gy(cx2, cz2) + 0.035; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, b = (i + 1) / 14 * 6.2832; D.tri([cx2, y, cz2], [cx2 + Math.cos(b) * r, y, cz2 + Math.sin(b) * r], [cx2 + Math.cos(a) * r, y, cz2 + Math.sin(a) * r], col); } };
          disc(hx + bx * 0.6, hz + bz * 0.6, 4.0, dl);
          disc(hx + bx * mound, hz + bz * mound, 2.75, dl);
          const ms = acc(hx, hz, 'solid'), mx = hx + bx * mound, mz = hz + bz * mound, my = gy(mx, mz);
          ms.box(mx, mz, 1.6, 1.6, ba + Math.PI / 4, my, my + 0.18, COL.dirtL); ms.box(mx, mz, 0.3, 0.08, ba + Math.PI / 2, my + 0.18, my + 0.21, COL.white);
        }
        const S2 = acc(hx, hz, 'solid'); // bases + plate
        for (const [r, ph] of [[sq, -Math.PI / 4], [sq * Math.SQRT2, 0], [sq, Math.PI / 4]]) { const p = P(r, ph, 0); S2.box(p[0], p[2], 0.19, 0.19, ba + Math.PI / 4, p[1], p[1] + 0.08, COL.white); }
        { const p = P(0.3, 0, 0); S2.box(p[0], p[2], 0.21, 0.21, ba + Math.PI / 4, p[1], p[1] + 0.04, COL.white); }
        for (const s of [-1, 1]) { // chalk foul lines out to the field edge
          const ph = s * Math.PI / 4, dx2 = Math.cos(ba + ph), dz2 = Math.sin(ba + ph), d1 = (best.a1[0] * dx2 + best.a1[1] * dz2) / best.l1, d2 = (best.a2[0] * dx2 + best.a2[1] * dz2) / best.l2;
          const L = Math.min(sp === 'baseball' ? 100 : 65, (d1 > d2 ? best.l1 : best.l2) - 1);
          paintLine({ c: [hx, hz], ax: [Math.cos(ba + ph), Math.sin(ba + ph)] }, 0, 0, L, 0, 0.1);
        }
      }
    } else if (sp === 'tennis') {
      for (const ct of grid(o, 36.6, 18.3)) netAcross(ct, 0, 6.4, 0.06, 0.95, 0.06);
      if (ar < 9000) ringFence(o, 3.0);
    } else if (sp === 'basketball') {
      for (const ct of grid(o, 28.6, 15.2)) { hoop(ct, -ct.hl + 0.2, 0, -1); hoop(ct, ct.hl - 0.2, 0, 1); }
    } else if (sp === 'volleyball' || sp === 'beachvolleyball') {
      for (const ct of grid(o, 18, 9)) netAcross(ct, 0, 5.0, 1.43, 2.43);
    }
  }

  // ---- playgrounds: a deck tower with a roof and slide, plus a swing set when there is room
  for (const p of land.play || []) {
    const c = centroid(p); if (!ok(c[0], c[1])) continue;
    const o = obb(p) || { c, ax: [1, 0], hl: 6, hw: 6 }, R = rng(Math.round(c[0] * 3 + c[1] * 5)), y = gy(c[0], c[1]), S = acc(c[0], c[1], 'solid');
    const ang = Math.atan2(o.ax[1], o.ax[0]), cols = [COL.red, COL.blue, COL.yellow, COL.green], cA = cols[(R() * 4) | 0], cB = cols[(R() * 4) | 0];
    const t = W(o, -Math.min(o.hl * 0.4, 4), 0);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = W({ c: t, ax: o.ax }, u * 1.3, v * 1.3); S.post(q[0], q[1], y - 0.1, y + 3.0, 0.06, cA); }
    S.box(t[0], t[1], 1.45, 1.45, ang, y + 1.4, y + 1.5, COL.dark);
    const top = y + 3.0, apex = top + 1.3, k = [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]].map(([u, v]) => { const q = W({ c: t, ax: o.ax }, u, v); return [q[0], top, q[1]]; });
    for (let i = 0; i < 4; i++) S.tri(k[i], k[(i + 1) % 4], [t[0], apex, t[1]], cB);
    const s0 = W({ c: t, ax: o.ax }, 0, 1.45), s1 = W({ c: t, ax: o.ax }, 0, 4.6), ys1 = gy(s1[0], s1[1]);
    const sw = [-o.ax[0] * 0.4, -o.ax[1] * 0.4];
    S.quad([s0[0] + sw[0], y + 1.5, s0[1] + sw[1]], [s0[0] - sw[0], y + 1.5, s0[1] - sw[1]], [s1[0] - sw[0], ys1 + 0.3, s1[1] - sw[1]], [s1[0] + sw[0], ys1 + 0.3, s1[1] + sw[1]], COL.yellow);
    if (o.hl > 6) { // swings: A-frames and a top bar
      const sc = W(o, Math.min(o.hl * 0.45, 7), 0), sy = gy(sc[0], sc[1]);
      for (const s of [-1, 1]) {
        const e = W({ c: sc, ax: o.ax }, 0, s * 2.2), a = W({ c: sc, ax: o.ax }, -1.1, s * 2.2), b = W({ c: sc, ax: o.ax }, 1.1, s * 2.2);
        S.beam([a[0], sy, a[1]], [e[0], sy + 2.5, e[1]], 0.05, COL.dark); S.beam([b[0], sy, b[1]], [e[0], sy + 2.5, e[1]], 0.05, COL.dark);
      }
      const e0 = W({ c: sc, ax: o.ax }, 0, -2.2), e1 = W({ c: sc, ax: o.ax }, 0, 2.2);
      S.beam([e0[0], sy + 2.5, e0[1]], [e1[0], sy + 2.5, e1[1]], 0.05, COL.dark);
      for (const v of [-1, 0.9]) { const q = W({ c: sc, ax: o.ax }, 0, v); S.box(q[0], q[1], 0.12, 0.25, ang + Math.PI / 2, sy + 0.45, sy + 0.5, COL.dark); S.beam([q[0], sy + 0.5, q[1]], [q[0], sy + 2.5, q[1]], 0.008, COL.galv); }
    }
    stats.play++;
  }

  // ---- towers: water towers (pedestal + tank), lattice masts, power-plant chimneys
  for (const t of land.towers || []) {
    if (!ok(t.x, t.z)) continue;
    const y = gy(t.x, t.z), S = acc(t.x, t.z, 'solid');
    if (t.kind === 'water_tower') {
      const h = t.h || 42, n = 12, rp = 2.2, rt = 9, tb = h - 11;
      S.beam([t.x, y - 0.5, t.z], [t.x, tb + 2, t.z], rp, COL.tank);
      for (let i = 0; i < n; i++) { // tank: cone underside, cylinder band, low cone roof
        const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832, p = (a, r, yy) => [t.x + Math.cos(a) * r, yy, t.z + Math.sin(a) * r];
        S.quad(p(a0, rp, tb), p(a1, rp, tb), p(a1, rt, tb + 5), p(a0, rt, tb + 5), COL.tank);
        S.quad(p(a0, rt, tb + 5), p(a1, rt, tb + 5), p(a1, rt, tb + 9), p(a0, rt, tb + 9), COL.tank);
        S.tri(p(a0, rt, tb + 9), p(a1, rt, tb + 9), [t.x, tb + 11, t.z], COL.tank);
      }
    } else if (t.kind === 'mast') {
      const h = t.h || 45;
      for (let k = 0; k < 3; k++) { const a = k * 2.094, p = [t.x + Math.cos(a) * 0.7, y, t.z + Math.sin(a) * 0.7]; S.beam([p[0], y - 0.3, p[2]], [p[0], y + h, p[2]], 0.06, k ? COL.steel : COL.red); }
      for (let yy = 3; yy < h; yy += 3) for (let k = 0; k < 3; k++) {
        const a = k * 2.094, b = a + 2.094; S.beam([t.x + Math.cos(a) * 0.7, y + yy, t.z + Math.sin(a) * 0.7], [t.x + Math.cos(b) * 0.7, y + yy - 3, t.z + Math.sin(b) * 0.7], 0.025, COL.steel);
      }
    } else if (t.kind === 'chimney') {
      const h = t.h || 55, n = 10;
      for (let i = 0; i < n; i++) {
        const a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832, p = (a, r, yy) => [t.x + Math.cos(a) * r, yy, t.z + Math.sin(a) * r];
        S.quad(p(a0, 2.6, y - 0.5), p(a1, 2.6, y - 0.5), p(a1, 1.7, y + h), p(a0, 1.7, y + h), COL.brick);
        S.quad(p(a0, 1.75, y + h - 2.2), p(a1, 1.75, y + h - 2.2), p(a1, 1.75, y + h), p(a0, 1.75, y + h), COL.dark);
      }
    }
    stats.towers++;
  }

  // ---- foundation planting: mulch beds with clipped shrubs along building walls (houses, halls, churches), off paths and paving
  {
    const PB = { house: 0.75, detached: 0.75, semidetached_house: 0.7, residential: 0.6, terrace: 0.6, parsonage: 0.8, apartments: 0.55, dormitory: 0.55,
      university: 0.5, school: 0.5, church: 0.7, civic: 0.5, public: 0.5, office: 0.45, hotel: 0.5, fire_station: 0.3, yes: 0.3, commercial: 0.12, retail: 0.1 };
    // blockers: building footprints, paved/sport areas, fields; path segments with half widths
    const polys = [];
    for (const c of zone.colliders || []) if (c.poly?.length > 2) polys.push(c.poly);
    const HARD = new Set(['parking', 'plaza', 'road', 'water', 'pool', 'golf_fairway', 'golf_green', 'golf_tee', 'bunker', 'sand', 'pitch', 'track', 'apron', 'runway', 'taxiway']);
    for (const a of zone.areas || []) if (a.poly?.length > 2 && HARD.has(a.kind)) polys.push(a.poly);
    for (const f of zone.fields || []) if (f.poly?.length > 2) polys.push(f.poly);
    const PC = 48, pk = (i, j) => i * 65536 + j, pidx = new Map(), sidx = new Map();
    const put = (m, x0, x1, z0, z1, e) => { for (let i = Math.floor(x0 / PC); i <= Math.floor(x1 / PC); i++) for (let j = Math.floor(z0 / PC); j <= Math.floor(z1 / PC); j++) { const k = pk(i, j); let l = m.get(k); if (!l) m.set(k, (l = [])); l.push(e); } };
    for (const p of polys) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      put(pidx, x0, x1, z0, z1, { p, x0, x1, z0, z1 });
    }
    const HW = { motorway: 8, trunk: 8, primary: 7.5, secondary: 6.5, tertiary: 5.5, residential: 4.5, unclassified: 4.5, service: 3, living_street: 3.5 };
    for (const pa of zone.paths || []) {
      const pts = pa.points; if (!pts || pts.length < 2) continue;
      const hw = (pa.width ? pa.width / 2 : pa.kind === 'road' ? HW[pa.hw] ?? 4 : 1.3) + 0.5;
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1];
        put(sidx, Math.min(a[0], b[0]) - hw, Math.max(a[0], b[0]) + hw, Math.min(a[1], b[1]) - hw, Math.max(a[1], b[1]) + hw, { a, b, hw });
      }
    }
    const pip = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const blocked = (x, z, r) => {
      const k = pk(Math.floor(x / PC), Math.floor(z / PC));
      for (const e of pidx.get(k) || []) if (x > e.x0 - 0.1 && x < e.x1 + 0.1 && z > e.z0 - 0.1 && z < e.z1 + 0.1 && pip(x, z, e.p)) return true;
      for (const s of sidx.get(k) || []) {
        const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / l2));
        if (Math.hypot(x - s.a[0] - dx * t, z - s.a[1] - dz * t) < s.hw + r) return true;
      }
      return false;
    };
    const SH = [COL.shrubA, COL.shrubB, COL.yew, COL.box, COL.shrubA, COL.yew];
    const shrub = (A, x, z, r, h, col) => { // 6-sided domed blob with smooth radial normals
      const y = gy(x, z), n = 6, a0 = (x * 1.7 + z) % 6.2832, cy = y + h * 0.4;
      const lv = [[0.78, -0.05], [1, 0.42], [0.72, 0.82]].map(([rr, f]) => Array.from({ length: n }, (_, i) => { const a = a0 + (i + (f > 0.5 ? 0.5 : 0)) / n * 6.2832, w = 1 + 0.12 * Math.sin(a * 3 + x); return [x + Math.cos(a) * r * rr * w, y + h * f, z + Math.sin(a) * r * rr * w]; }));
      const top = [x, y + h, z];
      const nrm = (p) => { const dx = (p[0] - x) / r, dy = (p[1] - cy) / h * 1.4, dz = (p[2] - z) / r, l = Math.hypot(dx, dy, dz) || 1; return [dx / l, dy / l, dz / l]; };
      const uv = (p) => [p[0] * 0.6 + p[1] * 0.3, p[2] * 0.6 + p[1] * 0.3];
      const T = (a, b, c) => A.triN(a, b, c, nrm(a), nrm(b), nrm(c), col, uv(a), uv(b), uv(c));
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, [L0, L1, L2] = lv;
        T(L0[i], L0[j], L1[j]); T(L0[i], L1[j], L1[i]);
        T(L1[i], L1[j], L2[i]); T(L1[j], L2[j], L2[i]);
        T(L2[i], L2[j], top);
      }
    };
    let nShrub = 0, nBed = 0;
    for (const c of zone.colliders || []) {
      const p = c.poly; if (!p || p.length < 3) continue;
      const kind = c.tags?.building || 'yes', pb = PB[kind]; if (!pb) continue;
      if ((c.topY ?? 6) - (c.baseY ?? 0) < 2.6) continue;
      const ar = area(p); if (Math.abs(ar) > 15000 || Math.abs(ar) < 30) continue;
      const cc = centroid(p); if (!ok(cc[0], cc[1])) continue;
      const R = rng(Math.round(cc[0] * 31 + cc[1] * 17)), col0 = SH[(R() * SH.length) | 0];
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 3.5 || R() > pb) continue;
        const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, fl = pip((a[0] + b[0]) / 2 + uz * 0.3, (a[1] + b[1]) / 2 - ux * 0.3, p) ? -1 : 1, nx = uz * fl, nz = -ux * fl; // outward normal
        const door = L > 7 && R() < 0.6 ? L * (0.35 + R() * 0.3) : -99, col = R() < 0.7 ? col0 : SH[(R() * SH.length) | 0];
        const t0 = 0.9, t1 = L - 0.9, bedW = 1.5 + R() * 0.6;
        // bed segments between door gaps; each bed is one dark mulch strip with shrubs on it
        const runs = door > 0 ? [[t0, door - 1.4], [door + 1.4, t1]] : [[t0, t1]];
        for (const [r0, r1] of runs) {
          if (r1 - r0 < 1.5) continue;
          // test the bed's outer edge every 1.5 m; trim the run to the clear stretch
          let s0 = null, s1 = null;
          for (let t = r0; t <= r1 + 0.01; t += 1.5) {
            const tt = Math.min(t, r1), x = a[0] + ux * tt + nx * (bedW + 0.1), z = a[1] + uz * tt + nz * (bedW + 0.1), xi = a[0] + ux * tt + nx * 0.25, zi = a[1] + uz * tt + nz * 0.25;
            const clear = !blocked(x, z, 0.1) && !blocked(xi, zi, 0.1) && ok(x, z);
            if (clear) { if (s0 === null) s0 = tt; s1 = tt; } else if (s0 !== null) break;
          }
          if (s0 === null || s1 - s0 < 1.5) continue;
          const D = acc(a[0] + ux * s0, a[1] + uz * s0, 'mulch'), off = 0.08;
          for (let t = s0; t < s1 - 0.01; t += 3) { // mulch strip in 3 m pieces following the ground
            const e = Math.min(t + 3, s1), P0 = [a[0] + ux * t + nx * off, a[1] + uz * t + nz * off], P1 = [a[0] + ux * e + nx * off, a[1] + uz * e + nz * off];
            const Q0 = [P0[0] + nx * bedW, P0[1] + nz * bedW], Q1 = [P1[0] + nx * bedW, P1[1] + nz * bedW];
            D.quad([P0[0], gy(...P0) + 0.04, P0[1]], [P1[0], gy(...P1) + 0.04, P1[1]], [Q1[0], gy(...Q1) + 0.04, Q1[1]], [Q0[0], gy(...Q0) + 0.04, Q0[1]], COL.mulch);
          }
          nBed++;
          const S = acc(a[0] + ux * s0, a[1] + uz * s0, 'shrub'), big = kind === 'university' || kind === 'school' || kind === 'dormitory' || kind === 'church' ? 1.2 : 1;
          for (let t = s0 + 0.5; t <= s1 - 0.4; t += 1.25 + R() * 0.5) {
            const rr = (0.5 + R() * 0.3) * big, d = 0.45 + bedW * 0.35 + (R() - 0.5) * 0.3;
            shrub(S, a[0] + ux * t + nx * d, a[1] + uz * t + nz * d, rr, (0.7 + R() * 0.55) * big, col); nShrub++;
          }
        }
      }
    }
    stats.shrubs = nShrub; stats.beds = nBed;
  }

  // ---- meshes
  const g = new Group(); g.name = 'ctx_landscape';
  const items = [];
  let tris = 0;
  for (const c of chunks.values()) for (const [k, A] of Object.entries(c.m)) {
    if (A.empty) continue;
    const m = new Mesh(A.geometry(), M[k]); m.name = 'ctx_land_' + k; m.matrixAutoUpdate = false;
    m.castShadow = k === 'solid' || k === 'hedge' || k === 'shrub'; m.receiveShadow = true;
    tris += A.p.length / 9; g.add(m);
    items.push({ m, x: (c.i + 0.5) * CH, z: (c.j + 0.5) * CH, d: VIS[k] + CH * 0.71 });
  }
  stats.tris = Math.round(tris); stats.meshes = items.length;
  g.stats = stats;
  let lx = 1e9, lz = 1e9;
  g.update = (camera) => {
    const x = camera.position.x, z = camera.position.z;
    if (Math.abs(x - lx) + Math.abs(z - lz) < 4) return;
    lx = x; lz = z;
    for (const it of items) it.m.visible = Math.hypot(it.x - x, it.z - z) < it.d;
  };
  return g;
}
