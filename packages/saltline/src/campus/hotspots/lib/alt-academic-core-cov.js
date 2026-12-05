// academic-core coverage kit (docs/alt/coverage.md, academic-core section): one data-driven builder for the buildings that were
// still generic OSM massing. A building is a list of parts (footprint ring + height); each part gets textured walls with punched
// window rows (reveals, frames, sills, optional arched heads), doors with canopies and steps, glass curtain walls, plinth and belt
// bands, and a flat (parapet), hip, mansard or gable roof. Near/far LOD through lodRoot: the far kit draws the same walls with a
// one-bay window texture; roofs, parapets and cornices sit in the shared "always" group. Lives in lib/ so the hotspot glob skips it.
// World metres, x east, z south, y up, y = 0 at grade (the loader lifts the module onto the terrain).
import { Group, MeshStandardMaterial, DoubleSide, CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { liftMaterial } from './alt-academic-core-leaflift.js';
import { std } from './common.js';
import { Kit, Buf, T, pbr, flat, glassMat, parallaxGlass, bayTexture, lodRoot, wallEdges, edges, offsetRing, archHead } from './g3-southwest-kit.js';

const L1 = (m, gain = 1.6) => liftMaterial(m, { gain, through: 0 });
const rep = (m, sx, sy = sx) => { for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].repeat.set(sx, sy); return m; };

// average daylight colours of the near materials, for the far bay textures
export const FARC = { brick: '#8c5040', brickDk: '#6a3a30', brickBr: '#6e4a40', brickLt: '#a8806a', brickGb: '#7c6656', brickTn: '#9a6a50', lime: '#cfc6b2', limep: '#d2cab8', conc: '#bdb7ac', concAgg: '#d8d0bf', stucco: '#d8d2c4', siding: '#d6d3cb', sidingTan: '#cbbfa4', sidingGy: '#b6bab5', metalWall: '#cdd0ce' };

/** greenhouse glazing: translucent panes with opaque white glazing bars (canvas alpha); uv in metres * s */
function ghMat(rx, ry, pane, bar) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = pane; g.fillRect(0, 0, 64, 64);
  g.fillStyle = bar; g.fillRect(0, 0, 64, 5); g.fillRect(0, 0, 5, 64);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.repeat.set(rx, ry); t.anisotropy = 4;
  return new MeshStandardMaterial({ map: t, transparent: true, side: DoubleSide, roughness: 0.15, metalness: 0.1, depthWrite: false });
}

let PAL = null;
/** shared lazily-built material palette (one instance for every coverage module, so buckets merge per material) */
export function palette() {
  if (PAL) return PAL;
  PAL = {
    brick: L1(rep(pbr('hifi/academic-core/brick', { ns: 0.9, color: 0xc8957e }), 1), 1.7),
    brickDk: L1(pbr('hifi/wetherill/brick', { ns: 0.9, color: 0xb88a7e }), 1.8),
    brickBr: L1(pbr('hifi/hicks/brick', { ns: 0.9, noRough: true, roughness: 0.92 }), 1.7),
    brickLt: L1(pbr('hifi/beering/brick', { ns: 0.8 }), 1.5),
    brickGb: L1(pbr('hifi/brown/brick', { ns: 0.8 }), 1.6),
    brickTn: L1(pbr('hifi/academic-core/brick', { ns: 0.9, color: 0xd8b49a }), 1.6),
    lime: L1(pbr('hifi/academic-core/lime', { ns: 0.6, noRough: true, roughness: 0.88, color: 0xf6efe0 }), 1.6),
    limep: L1(std({ map: rep(T('hifi/academic-core/limep-col.jpg'), 0.4), roughness: 0.85, color: 0xf3ecde }), 1.6),
    conc: L1(rep(pbr('hifi/brown/conc', { ns: 0.5, color: 0xeee8de }), 0.33), 1.5),
    stucco: L1(flat(0xe2dccf, { roughness: 0.9 }), 1.4),
    siding: L1(flat(0xe4e2dc, { roughness: 0.8 }), 1.4),
    tile: L1(pbr('hifi/academic-core/tile', { ns: 0.9, color: 0xd2a894 }), 1.4),
    slate: L1(pbr('hifi/academic-core/univ-slate', { ns: 0.8, noRough: true, roughness: 0.8 }), 1.3),
    shingle: L1(pbr('hifi/academic-core/univ-slate', { ns: 0.6, noRough: true, roughness: 0.9, color: 0x9a9088 }), 1.3),
    membrane: flat(0xc9cac6, { roughness: 0.92 }),
    membraneDk: flat(0x55585a, { roughness: 0.92 }),
    metalRoof: flat(0x6c4632, { roughness: 0.5, metalness: 0.35 }),
    metalGrey: flat(0x8d9396, { roughness: 0.5, metalness: 0.4 }),
    mech: flat(0xa9adae, { roughness: 0.6, metalness: 0.3 }),
    frameDk: flat(0x2c2f31, { roughness: 0.5, metalness: 0.3 }),
    frameW: flat(0xefede7, { roughness: 0.6 }),
    frameAl: flat(0xbfc3c3, { roughness: 0.45, metalness: 0.45 }),
    frameBr: flat(0x4b3a2b, { roughness: 0.5, metalness: 0.3 }),
    trim: L1(flat(0xf0ede5, { roughness: 0.7 }), 1.3),
    wood: flat(0x7a5233, { roughness: 0.7 }),
    soffit: flat(0xe6e0d2, { roughness: 0.8 }),
    soffitDk: flat(0x5a4636, { roughness: 0.8 }),
    soffitWood: flat(0xa0683c, { roughness: 0.7 }),
    shrub: flat(0x34482c, { roughness: 0.95 }),
    glassBlk: L1(flat(0xa9b8b2, { roughness: 0.35, metalness: 0.1 }), 1.2),
    concAgg: L1(pbr('hifi/brown/conc', { ns: 0.7, color: 0xfff3dc }), 2.0),
    // far-ring kits (garden apartments, houses, sheds): vinyl siding, brown shingles, ribbed metal
    sidingTan: L1(flat(0xd2c6ab, { roughness: 0.8 }), 1.35),
    sidingGy: L1(flat(0xbcc0bb, { roughness: 0.8 }), 1.35),
    shingleGy: L1(pbr('hifi/academic-core/univ-slate', { ns: 0.6, noRough: true, roughness: 0.9, color: 0xf0e8de }), 2.0),
    shingleBr: L1(pbr('hifi/academic-core/univ-slate', { ns: 0.6, noRough: true, roughness: 0.9, color: 0xffd2b4 }), 1.9),
    metalWall: L1(flat(0xd3d6d4, { roughness: 0.6, metalness: 0.2 }), 1.3),
    metalLt: flat(0xc4c9ca, { roughness: 0.5, metalness: 0.35 }),
    metalGreen: flat(0x3d6657, { roughness: 0.5, metalness: 0.3 }),
    bayDoor: flat(0xb8bcbc, { roughness: 0.6, metalness: 0.3 }),
    glass: parallaxGlass({ color: 0x3a4550, room: [3.0, 3.2, 4.0], lit: 0.22, blinds: 0.55, fresnel: 0.6, strength: 0.6, envMapIntensity: 0.8, wall: [0.45, 0.44, 0.42], seed: 301, name: 'cov_glass' }),
    glassCw: parallaxGlass({ color: 0x405060, room: [4.0, 3.6, 6.0], lit: 0.28, blinds: 0.15, fresnel: 0.7, strength: 0.55, envMapIntensity: 1.0, wall: [0.5, 0.5, 0.48], seed: 302, name: 'cov_cw' }),
    glassDoor: glassMat({ color: 0x2c3540, roughness: 0.1, metalness: 0.6 }),
    glassGh: new MeshStandardMaterial({ side: DoubleSide, color: 0xe4ece8, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.38, depthWrite: false }),
    farGlass: flat(0x3e4b56, { roughness: 0.2, metalness: 0.5 }),
    ghWall: ghMat(1 / 0.75, 1 / 1.1, 'rgba(206,222,220,0.26)', 'rgba(232,234,230,1)'), // walls: s = 1
    ghRoof: ghMat(2 / 0.75, 2 / 1.2, 'rgba(236,240,238,0.55)', 'rgba(244,244,240,1)'), // gable roofs: s = 0.5
  };
  return PAL;
}
const FARM = new Map();
function farMat(M, key, o) { // cached one-bay window texture material
  if (!FARM.has(key)) { const t = bayTexture(o); FARM.set(key, t ? new MeshStandardMaterial({ side: DoubleSide, map: t, roughness: 0.9 }) : M.membrane); }
  return FARM.get(key);
}

// ---------------------------------------------------------------- geometry helpers
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const ringArea = (r) => { let A = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; A += p[0] * q[1] - q[0] * p[1]; } return A / 2; };
/** drop near-collinear / duplicate vertices (deviation < tol metres) */
export function simplify(ring, tol = 0.25) {
  const pts = ring.slice(); let changed = true;
  while (changed && pts.length > 3) {
    changed = false;
    for (let i = 0; i < pts.length && pts.length > 3; i++) {
      const a = pts[(i - 1 + pts.length) % pts.length], p = pts[i], b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      const dev = L < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / L;
      if (dev < tol) { pts.splice(i, 1); changed = true; i--; }
    }
  }
  return pts;
}
const segX = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
function insetOk(ring, d) {
  const r = offsetRing(ring, -d, true), A0 = ringArea(ring), A1 = ringArea(r), n = ring.length;
  if (Math.sign(A0) !== Math.sign(A1) || Math.abs(A1) < 0.5) return false;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((ring[j][0] - ring[i][0]) * (r[j][0] - r[i][0]) + (ring[j][1] - ring[i][1]) * (r[j][1] - r[i][1]) <= 0) return false; }
  for (let i = 0; i < n; i++) for (let k = i + 2; k < n; k++) { if (i === 0 && k === n - 1) continue; if (segX(r[i], r[(i + 1) % n], r[k], r[(k + 1) % n])) return false; }
  return true;
}
/** largest inward miter offset that keeps the ring simple (hip run limit for non-rectangular rings) */
export function maxInset(ring, hi = 40) { let lo = 0; for (let it = 0; it < 22; it++) { const m = (lo + hi) / 2; if (insetOk(ring, m)) lo = m; else hi = m; } return lo; }
const dirOf = (n) => (Math.abs(n[0]) > Math.abs(n[1]) ? (n[0] > 0 ? 'E' : 'W') : n[1] > 0 ? 'S' : 'N');
const segDist = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
/** frame of one oriented wall edge: P(u, v, d) with u along a->b, d outward */
export function edgeFrame(e) {
  const t = [(e.b[0] - e.a[0]) / e.L, (e.b[1] - e.a[1]) / e.L], n = e.n;
  return { ...e, t, P: (u, v, d = 0) => [e.a[0] + t[0] * u + n[0] * d, v, e.a[1] + t[1] * u + n[1] * d], uOf: (p) => (p[0] - e.a[0]) * t[0] + (p[1] - e.a[1]) * t[1] };
}
export const frames = (ring) => wallEdges(ring).map(edgeFrame);
const nearestEdge = (F, p) => { let best = null, bd = Infinity; for (const f of F) { const d = segDist(p, f.a, f.b); if (d < bd) { bd = d; best = f; } } return best; };
/** proud panel (front face at d, side faces back to the wall) on an edge frame */
export function panel(K, mat, f, u0, u1, v0, v1, d = 0.04, s = 1) {
  const B = K.b(mat), P = f.P, uv = (u, v) => [u * s, v * s];
  B.q(P(u0, v0, d), P(u1, v0, d), P(u1, v1, d), P(u0, v1, d), 1, 1, [uv(u0, v0), uv(u1, v0), uv(u1, v1), uv(u0, v1)]);
  if (d > 0.015) {
    B.q(P(u0, v0, 0), P(u0, v0, d), P(u0, v1, d), P(u0, v1, 0)); B.q(P(u1, v0, d), P(u1, v0, 0), P(u1, v1, 0), P(u1, v1, d));
    B.q(P(u0, v1, d), P(u1, v1, d), P(u1, v1, 0), P(u0, v1, 0)); B.q(P(u0, v0, 0), P(u1, v0, 0), P(u1, v0, d), P(u0, v0, d));
  }
}
/** gable roof over a (near-)rectangular ring, ridge along the long axis (or the short one with along:'short') */
export function gableRoof(K, ring, e, ridge, { mat = 'shingle', gableMat = null, oh = 0.5, ohEnd = 0.4, along = 'long', s = 0.5, fascia = 'trim' } = {}) {
  const E = edges(ring); let lo = E[0]; for (const x of E) if (x.L > lo.L) lo = x;
  let t = [(lo.b[0] - lo.a[0]) / lo.L, (lo.b[1] - lo.a[1]) / lo.L]; if (along === 'short') t = [-t[1], t[0]];
  const nr = [-t[1], t[0]], c = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]);
  let A = 0, Bw = 0; for (const p of ring) { const dx = p[0] - c[0], dz = p[1] - c[1]; A = Math.max(A, Math.abs(dx * t[0] + dz * t[1])); Bw = Math.max(Bw, Math.abs(dx * nr[0] + dz * nr[1])); }
  const P = (a, b, y) => [c[0] + t[0] * a + nr[0] * b, y, c[1] + t[1] * a + nr[1] * b];
  const k = (ridge - e) / Bw, eo = e - k * oh, sl = Math.hypot(Bw + oh, ridge - eo), Lr = 2 * (A + ohEnd), R = K.b(mat);
  for (const sg of [1, -1]) {
    R.q(P(-A - ohEnd, sg * (Bw + oh), eo), P(A + ohEnd, sg * (Bw + oh), eo), P(A + ohEnd, 0, ridge), P(-A - ohEnd, 0, ridge), 1, 1, [[0, 0], [Lr * s, 0], [Lr * s, sl * s], [0, sl * s]]);
    if (fascia) { const Fb = K.b(fascia); Fb.q(P(-A - ohEnd, sg * (Bw + oh), eo - 0.22), P(A + ohEnd, sg * (Bw + oh), eo - 0.22), P(A + ohEnd, sg * (Bw + oh), eo), P(-A - ohEnd, sg * (Bw + oh), eo)); }
  }
  if (gableMat) { const G = K.b(gableMat); for (const a of [-A, A]) G.tri(P(a, -Bw, e), P(a, Bw, e), P(a, 0, ridge), [-Bw, e], [Bw, e], [0, ridge]); }
  if (fascia) { const Fb = K.b(fascia); for (const a of [-A - ohEnd, A + ohEnd]) for (const sg of [1, -1]) { const p0 = P(a, sg * (Bw + oh), eo), p1 = P(a, 0, ridge); Fb.q(p0, p1, [p1[0], p1[1] - 0.22, p1[2]], [p0[0], p0[1] - 0.22, p0[2]]); } }
  return { c, t, nr, A, B: Bw, P };
}

// ---------------------------------------------------------------- one part
// part: { ring, h, y0=-1.5, mat='brick', s=1, simplify=0.25,
//   win: { bay, minEnd=1.0, w, h, depth=0.2, frame='frameDk', glass='glass', mull, tran, sill:'limep'|null, head:null, dirs:['N',..], noWinAt:[[x,z]], rows:[{v, h?, w?, arch:{rise, trim, key}, ...}] },
//   edgeWin: [{ at:[x,z], ...overrides }], doors: [{ at, w=1.8, h=2.4, v0=0, steps:n, canopy:{out, mat, t}, glass, frame, mull, tran, depth }],
//   cw: [{ at, w | full:true, v0=0, v1=h, bay=1.5, fh=3.6, frame='frameAl', depth=0.12 }], plinth:{mat,h,out}, bands:[{mat,y,h,out}],
//   roof: { type:'flat'|'hip'|'mansard'|'gable'|'none', mat, ring?, parapet=0.9, coping='limep', run, slope, rise, oh, capMat, fascia, soffit, ridge, gableMat, cornice:{mat,h,out} } }
function buildPart(K, F, GK, M, p, out) {
  const ring = p.simplify === false ? p.ring : simplify(p.ring, p.simplify ?? 0.25);
  const y0 = p.y0 ?? -1.5, mat = p.mat ?? 'brick', s = p.s ?? 1, roof = p.roof || { type: 'flat' };
  const flatTop = roof.type === 'flat' || roof.type === 'none';
  const top = p.h, deck = flatTop && roof.type !== 'none' ? top - (roof.parapet ?? 0.9) : top;
  const FR = frames(ring), info = [];
  const byEdge = (list) => { const m = new Map(); for (const d of list || []) { const f = d.edge !== undefined ? FR[d.edge] : nearestEdge(FR, d.at); if (!f) continue; if (!m.has(f)) m.set(f, []); m.get(f).push(d); } return m; };
  const D = byEdge(p.doors), C = byEdge(p.cw), EW = byEdge(p.edgeWin), NW = byEdge((p.win?.noWinAt || []).map((at) => ({ at })));
  for (const f of p.walls === false ? [] : FR) {
    const ops = [], blocked = [], L = f.L;
    // curtain walls
    for (const c of C.get(f) || []) {
      const w = c.full ? L - 2 * (c.inset ?? 0.25) : c.w, uc = c.full ? L / 2 : f.uOf(c.at), u0 = Math.max(0.1, uc - w / 2), u1 = Math.min(L - 0.1, uc + w / 2);
      const v0 = c.v0 ?? 0, v1 = c.v1 ?? top - 0.6, bay = c.bay ?? 1.5, fh = c.fh ?? 3.6, nb = Math.max(1, Math.round((u1 - u0) / bay)), nf = Math.max(1, Math.round((v1 - v0) / fh));
      ops.push({ u0, u1, v0, v1, depth: c.depth ?? 0.12, glass: c.glass ?? 'glassCw', frame: c.frame ?? 'frameAl', fw: c.fw ?? 0.07, mull: [...Array(nb - 1)].map((_, i) => (i + 1) / nb), tran: [...Array(nf - 1)].map((_, i) => (i + 1) / nf) });
      blocked.push([u0 - 0.4, u1 + 0.4, v0 - 0.5, v1 + 0.5]);
    }
    // doors
    const doorList = [];
    for (const d of D.get(f) || []) {
      const w = d.w ?? 1.8, h = d.h ?? 2.4, v0 = d.v0 ?? 0, uc = f.uOf(d.at), u0 = uc - w / 2, u1 = uc + w / 2;
      const op = { u0, u1, v0, v1: v0 + h, depth: d.depth ?? 0.3, glass: d.glass ?? 'glassDoor', frame: d.frame ?? 'frameDk', fw: 0.07, mull: d.mull ?? (w > 1.4 ? [0.5] : []), tran: d.tran ?? [], recessMat: d.recessMat };
      if (d.arch) op.v1 = v0 + h + d.arch.rise;
      ops.push(op); doorList.push({ d, op, uc, w });
      blocked.push([u0 - 0.5, u1 + 0.5, -9, op.v1 + 0.6]);
    }
    // window rows
    const W0 = p.win, ew = (EW.get(f) || [])[0], W = W0 && (ew ? { ...W0, ...ew } : W0);
    const skip = !W || W.none || NW.has(f) || (W.dirs && !W.dirs.includes(dirOf(f.n))) || L < (W.minL ?? 3);
    const centres = [];
    if (!skip) {
      const bay = W.bay ?? 3, minEnd = W.minEnd ?? 1.0, w = W.w ?? 1.4, avail = L - 2 * minEnd;
      const n = avail >= w ? Math.floor((avail - w) / bay + 1e-6) + 1 : 0;
      for (let k = 0; k < n; k++) centres.push(L / 2 + (k - (n - 1) / 2) * bay);
      for (const uc of centres) for (const r0 of W.rows || []) {
        const r = { ...W, ...r0 }, ww = r.w ?? w, hh = r.h ?? 1.8, u0 = uc - ww / 2, u1 = uc + ww / 2, v0 = r.v, v1 = r.v + hh;
        if (v1 > top - 0.3) continue;
        if (blocked.some((b) => u1 > b[0] && u0 < b[1] && v1 > b[2] && v0 < b[3])) continue;
        const op = { u0, u1, v0, v1, depth: r.depth ?? 0.2, glass: r.glass ?? 'glass', frame: r.frame ?? 'frameDk', fw: r.fw ?? 0.06, mull: r.mull ?? [], tran: r.tran ?? [], recessMat: r.recessMat };
        if (r.sill !== null && r.sill !== undefined) op.sill = { mat: r.sill, h: 0.1, out: 0.05, ext: 0.06 };
        if (r.head) op.head = { mat: r.head, h: r.headH ?? 0.25, out: 0.03, ext: 0.08 };
        ops.push(op);
        if (r.arch) op._arch = r.arch;
      }
    }
    const Wr = K.wall(f.a, f.b, { y0, y1: top, ops, mat, s, normal: f.n });
    for (const op of ops) if (op._arch) archHead(K, Wr, { u0: op.u0, u1: op.u1, vs: op.v1 - op._arch.rise, rise: op._arch.rise, mat, trim: op._arch.trim ?? null, key: op._arch.key ?? 0, depth: op.depth, su: s, sv: s });
    for (const { d, op, uc, w } of doorList) {
      if (d.arch) archHead(K, Wr, { u0: op.u0, u1: op.u1, vs: op.v1 - d.arch.rise, rise: d.arch.rise, mat, trim: d.arch.trim ?? null, key: d.arch.key ?? 0, depth: op.depth, su: s, sv: s });
      if (d.canopy) { const c = d.canopy, o = c.out ?? 1.6, ex = c.ext ?? 0.6, yb = op.v1 + (c.gap ?? 0.15), P = f.P; K.prism(c.mat ?? 'conc', [P(uc - w / 2 - ex, 0, 0), P(uc + w / 2 + ex, 0, 0), P(uc + w / 2 + ex, 0, o), P(uc - w / 2 - ex, 0, o)].map((q) => [q[0], q[2]]), yb, yb + (c.t ?? 0.3), { bottom: true }); }
      const v0 = op.v0;
      if (d.steps || v0 > 0.1) {
        const n = d.steps ?? Math.round(v0 / 0.16), riser = v0 / n, tread = d.tread ?? 0.32, land = d.landing ?? 1.4, sw = d.stepW ?? w + 1.2, P = f.P;
        K.prism(d.stepMat ?? 'conc', [P(uc - sw / 2, 0, 0), P(uc + sw / 2, 0, 0), P(uc + sw / 2, 0, land), P(uc - sw / 2, 0, land)].map((q) => [q[0], q[2]]), -0.3, v0, { bottom: false });
        const c0 = P(uc, 0, land + n * tread); K.steps(d.stepMat ?? 'conc', [c0[0], c0[2]], [-f.n[0], -f.n[1]], sw, n, riser, tread);
        out.steps.push({ f, uc, sw, land, n, tread, v0 });
      }
    }
    // far wall: plain below/above the rows, a one-bay window texture across them
    const rows = !skip && W && W.rows ? W.rows.filter((r) => r.v + (r.h ?? W.h ?? 1.8) <= top - 0.3) : [];
    const farCol = p.farColor ?? FARC[mat] ?? '#8c5040';
    if (rows.length && centres.length) {
      const hh = rows[0].h ?? W.h ?? 1.8, fh = W.fh ?? (rows.length > 1 ? rows[1].v - rows[0].v : hh + 1.4), pad = Math.max(0.05, (fh - hh) / 2);
      const rv0 = rows[0].v - pad, rv1 = rv0 + rows.length * fh, bay = W.bay ?? 3, ww = W.w ?? 1.4;
      const key = `${farCol}|${(ww / bay).toFixed(2)}|${(hh / fh).toFixed(2)}`;
      const fm = 'far:' + key; if (!M[fm]) M[fm] = farMat(M, key, { wall: farCol, frame: W.frame === 'frameW' ? '#e8e6df' : '#3a3c3e', wx: [0.5 - ww / bay / 2, 0.5 + ww / bay / 2], wy: [pad / fh, (pad + hh) / fh] });
      const B = F.b(fm), u0f = centres[0] - bay / 2, P = f.P, vq = (y) => (y - rv0) / fh, uq = (u) => (u - u0f) / bay;
      const ya = Math.max(y0, rv0), yb = Math.min(top, rv1);
      B.q(P(0, ya), P(L, ya), P(L, yb), P(0, yb), 1, 1, [[uq(0), vq(ya)], [uq(L), vq(ya)], [uq(L), vq(yb)], [uq(0), vq(yb)]]);
      const Bp = F.b(mat), pq = (a, b) => b - a > 0.01 && Bp.q(P(0, a), P(L, a), P(L, b), P(0, b), 1, 1, [[0, a * s], [L * s, a * s], [L * s, b * s], [0, b * s]]);
      pq(y0, ya); pq(yb, top);
    } else { const Bp = F.b(mat), P = f.P; Bp.q(P(0, y0), P(L, y0), P(L, top), P(0, top), 1, 1, [[0, y0 * s], [L * s, y0 * s], [L * s, top * s], [0, top * s]]); }
    for (const o of ops) if (o.glass === 'glassCw' || (o.glass === 'glassDoor' && o.u1 - o.u0 > 2.5)) { const P = f.P; F.b('farGlass').q(P(o.u0, o.v0, 0.03), P(o.u1, o.v0, 0.03), P(o.u1, o.v1, 0.03), P(o.u0, o.v1, 0.03)); }
    info.push({ f, centres, ops });
  }
  // plinth and belts (near), cornice (always)
  if (p.plinth) K.band(p.plinth.mat ?? 'limep', ring, y0, p.plinth.h ?? 0.6, p.plinth.out ?? 0.04);
  for (const b of p.bands || []) K.band(b.mat ?? 'limep', ring, b.y, b.y + (b.h ?? 0.3), b.out ?? 0.04);
  const rr = roof.ring ? roof.ring : ring;
  if (roof.cornice) { const c = roof.cornice; GK.band(c.mat ?? 'limep', rr, (c.y ?? top) - (c.h ?? 0.4), c.y ?? top, c.out ?? 0.12); }
  // roof
  if (roof.type === 'flat') {
    const pt = roof.pt ?? 0.3, inner = offsetRing(rr, -pt, true);
    GK.ringWalls(mat, inner, deck, top, s); GK.cap(roof.mat ?? 'membrane', rr, deck, 0.25);
    GK.band(roof.coping ?? 'limep', rr, top, top + 0.1, 0.05);
    for (const u of roof.units || []) GK.prism('mech', rect(u[0], u[1], u[2], u[3]), deck, deck + (u[4] ?? 1.6));
  } else if (roof.type === 'hip' || roof.type === 'mansard') {
    const lim = maxInset(rr, 60) * 0.985;
    const run = Math.min(roof.run ?? 99, lim), rise = roof.rise ?? run * (roof.slope ?? 0.4);
    const capMat = roof.capMat ?? (roof.type === 'mansard' ? 'membrane' : roof.mat ?? 'tile');
    const r = GK.hipRing(roof.mat ?? 'tile', rr, top, run, rise, { oh: roof.oh ?? 0.5, s: 0.5, capMat, fascia: roof.fascia ?? null, fh: roof.fh ?? 0.2, soffit: roof.soffit ?? null });
    if (roof.type === 'mansard' && roof.parapet !== 0) { GK.band(roof.mat ?? 'tile', r.inner, top + rise, top + rise + (roof.lip ?? 0.4), 0, { top: true, bottom: false }); }
    out.roofTops.push(top + rise);
    for (const u of roof.units || []) GK.prism('mech', rect(u[0], u[1], u[2], u[3]), top + rise, top + rise + (u[4] ?? 1.6));
  } else if (roof.type === 'gable') {
    gableRoof(GK, rr, top, roof.ridge ?? top + 3, { mat: roof.mat ?? 'shingle', gableMat: roof.gableMat ?? mat, oh: roof.oh ?? 0.5, ohEnd: roof.ohEnd ?? 0.4, along: roof.along ?? 'long', fascia: roof.fascia === undefined ? 'trim' : roof.fascia });
  }
  out.parts.push({ ring, info, top, deck });
  return ring;
}

/** porch with columns on the nearest wall edge to `at` (frat kit): floor slab + steps, round columns, entablature, flat or gable roof */
export function porch(K, GK, ring, o, solids) {
  const f = nearestEdge(frames(simplify(ring)), o.at), uc = f.uOf(o.at), w = o.w ?? 8, d = o.d ?? 2.6, ch = o.h ?? 5.5, fl = o.floor ?? 0.6, n = o.cols ?? 4, P = f.P;
  const pr = (u0, u1, d0, d1) => [P(u0, 0, d0), P(u1, 0, d0), P(u1, 0, d1), P(u0, 0, d1)].map((q) => [q[0], q[2]]);
  K.prism(o.floorMat ?? 'conc', pr(uc - w / 2, uc + w / 2, 0, d), -0.4, fl);
  const ns = Math.max(1, Math.round(fl / 0.17)), c0 = P(uc, 0, d + ns * 0.3); K.steps(o.floorMat ?? 'conc', [c0[0], c0[2]], [-f.n[0], -f.n[1]], Math.min(w - 1, 3.2), ns, fl / ns, 0.3);
  const r = o.r ?? 0.2;
  for (let i = 0; i < n; i++) { const u = uc - w / 2 + r + 0.15 + (i * (w - 2 * r - 0.3)) / Math.max(1, n - 1), q = P(u, 0, d - r - 0.15); K.cyl(o.colMat ?? 'trim', q[0], q[2], r, fl, fl + ch, 10, { caps: false, r1: r * 0.88 }); K.prism(o.colMat ?? 'trim', rect(q[0] - r * 1.25, q[2] - r * 1.25, q[0] + r * 1.25, q[2] + r * 1.25), fl, fl + 0.25); solids.push({ poly: rect(q[0] - r, q[2] - r, q[0] + r, q[2] + r), baseY: 0, topY: fl + ch, noNav: true }); }
  const ey = fl + ch; GK.prism(o.entMat ?? 'trim', pr(uc - w / 2 - 0.15, uc + w / 2 + 0.15, 0, d + 0.15), ey, ey + 0.55, { bottom: true });
  if (o.roof === 'gable') {
    const A = w / 2 + 0.3, rise = o.rise ?? w * 0.22, mat = o.roofMat ?? 'shingle', R = GK.b(mat), G = GK.b(o.pedMat ?? 'trim'), y = ey + 0.55;
    const Q = (a, dd, yy) => P(uc + a, yy, dd);
    R.q(Q(-A, -0.1, y), Q(-A, d + 0.5, y), Q(0, d + 0.5, y + rise), Q(0, -0.1, y + rise)); R.q(Q(A, d + 0.5, y), Q(A, -0.1, y), Q(0, -0.1, y + rise), Q(0, d + 0.5, y + rise));
    G.tri(Q(-A + 0.3, d + 0.3, y), Q(A - 0.3, d + 0.3, y), Q(0, d + 0.3, y + rise - 0.2), [0, 0], [1, 0], [0.5, 1]);
  } else GK.prism(o.roofMat ?? 'membraneDk', pr(uc - w / 2 - 0.2, uc + w / 2 + 0.2, 0, d + 0.2), ey + 0.55, ey + 0.7);
  if (o.rail !== false) { const ry = ey + 0.7; for (const [a0, a1, d0, d1] of [[uc - w / 2 - 0.15, uc + w / 2 + 0.15, d + 0.05, d + 0.15], [uc - w / 2 - 0.15, uc - w / 2 - 0.05, 0, d + 0.15], [uc + w / 2 + 0.05, uc + w / 2 + 0.15, 0, d + 0.15]]) GK.prism('trim', pr(a0, a1, d0, d1), ry, ry + 0.9); }
  return { f, uc };
}

/**
 * Build one coverage building. spec: { id, osm:[way ids], c:[x,z], far=220, parts:[...], extra({K,F,GK,M,out,solids}), view:{x,z,tx,tz},
 * pads:[ring] (concrete ground), footprint, solids:[extra solid objects] }. Returns the loader result for that building.
 */
function buildInto(spec, K, F, GK, M) {
  const out = { parts: [], steps: [], roofTops: [] }, solids = [];
  for (const p of spec.parts) { const ring = buildPart(K, F, GK, M, p, out); if (p.solid !== false) solids.push(p.solidTop !== undefined ? { poly: ring, topY: p.solidTop } : { poly: ring }); }
  for (const pd of spec.pads || []) GK.cap(pd.mat ?? 'conc', pd.ring ?? pd, pd.y ?? 0.03, 0.33);
  if (spec.extra) spec.extra({ K, F, GK, M, out, solids });
  solids.push(...(spec.solids || []).map((o) => (Array.isArray(o) ? { poly: o } : { ...o })));
  return { out, solids };
}
// ---------------------------------------------------------------- draw-call packing (perf pass)
// 1) the "always" kit (roofs, parapets, cornices) is folded into both the near and the far kit, so a material used by both
//    is one draw instead of two (the always tris are stored twice, drawn once). 2) Plain untextured materials (frames, metal,
//    membranes, soffits; no map, no lift shader, not glass) are packed into three vertex-coloured materials by finish, so a
//    building draws one mesh for all its frame and trim colours. Glass, textured and lifted materials are untouched.
const VC = {
  matteHi: { r: 0.9, m: 0, keys: ['membrane', 'membraneDk', 'shrub', 'soffit', 'soffitDk'] },
  matte: { r: 0.66, m: 0, keys: ['frameW', 'wood', 'soffitWood'] },
  metal: { r: 0.52, m: 0.35, keys: ['metalRoof', 'metalGrey', 'mech', 'frameDk', 'frameAl', 'frameBr', 'metalLt', 'metalGreen', 'bayDoor'] },
};
const VCM = new Map();
function vcMat(k) {
  if (!VCM.has(k)) VCM.set(k, new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, roughness: VC[k].r, metalness: VC[k].m, name: 'cov_vc_' + k }));
  return VCM.get(k);
}
function appendBuf(dst, src, col) {
  for (let i = 0; i < src.p.length; i++) dst.p.push(src.p[i]);
  for (let i = 0; i < src.n.length; i++) dst.n.push(src.n[i]);
  for (let i = 0; i < src.uv.length; i++) dst.uv.push(src.uv[i]);
  if (dst.c) { const nv = src.p.length / 3; for (let i = 0; i < nv; i++) dst.c.push(col[0], col[1], col[2]); }
  dst.tris += src.tris;
}
function packKit(kit) {
  for (const k of Object.keys(VC)) {
    let dst = null;
    for (const name of VC[k].keys) {
      const b = kit.B[name]; if (!b || !b.tris) continue;
      if (!dst) dst = kit.B['vc:' + k] = new Buf(vcMat(k), true);
      const c = b.mat.color; appendBuf(dst, b, [c.r, c.g, c.b]); delete kit.B[name];
    }
  }
}
/** near + far groups with the always kit folded in and plain materials packed; returns { near, far } */
export function packedGroups(name, K, F, GK) {
  for (const [n, b] of Object.entries(GK.B)) if (b.tris) for (const k of [K, F]) appendBuf(k.b(n), b);
  packKit(K); packKit(F);
  return { near: K.group(name + ':near'), far: F.group(name + ':far') };
}

export function covBuild(spec) {
  const M = palette(), K = new Kit(M), F = new Kit(M), GK = new Kit(M);
  const { solids } = buildInto(spec, K, F, GK, M);
  const { near, far } = packedGroups(spec.id, K, F, GK), always = { userData: { tris: 0, draws: 0 } };
  const { root } = lodRoot(spec.id, near, far, spec.c, spec.far ?? 220);
  const v = spec.view || { x: spec.c[0] + 40, z: spec.c[1] + 40, tx: spec.c[0], tz: spec.c[1] };
  const stats = { tris: near.userData.tris + always.userData.tris, draws: near.userData.draws + always.userData.draws, trisFar: far.userData.tris + always.userData.tris, drawsFar: far.userData.draws + always.userData.draws };
  root.userData.stats = stats;
  return { id: spec.id, root, solids, footprints: [spec.footprint || spec.parts[0].ring], replaces: spec.osm, view: { x: v.x, z: v.z, yaw: Math.atan2(-(v.tx - v.x), -(v.tz - v.z)) }, stats, noGrass: (spec.pads || []).map((pd) => pd.ring ?? pd) };
}

/** module result for one building (root as the only child) */
export function covModule(spec) {
  const b = covBuild(spec), group = new Group(); group.name = spec.id; group.add(b.root); group.userData.stats = b.stats;
  return { id: spec.id, group, solids: b.solids, footprints: b.footprints, replaces: b.replaces, view: b.view, stats: b.stats, noGrass: b.noGrass };
}

/** module result for a group of separate buildings (one root per building, so the loader lifts each onto its own terrain) */
export function covGroup(id, specs, view) {
  const group = new Group(); group.name = id; const r = { id, group, solids: [], footprints: [], replaces: [], noGrass: [], stats: { tris: 0, draws: 0, trisFar: 0, drawsFar: 0 } };
  for (const s of specs) { const b = covBuild(s); group.add(b.root); r.solids.push(...b.solids); r.footprints.push(...b.footprints); r.replaces.push(...b.replaces); r.noGrass.push(...b.noGrass); for (const k in r.stats) r.stats[k] += b.stats[k]; if (!r.view) r.view = b.view; }
  if (view) r.view = { x: view.x, z: view.z, yaw: Math.atan2(-(view.tx - view.x), -(view.tz - view.z)) };
  group.userData.stats = r.stats; return r;
}

/**
 * Many small buildings merged by material, one LOD root per cluster (cuts draw calls: one mesh per material per cluster instead
 * of per building). terrainAware: each building is set on its own terrain base (median round its footprint bbox, the same
 * rule the loader uses for a sprawling module's children) and the ground is flattened under it, then its vertices and solids
 * are shifted to that base before the cluster buffers are closed. clusters: [[spec, ...], ...].
 */
export function covMerged(id, clusters, G = {}, view, opts = {}) {
  const Tr = !opts.loaderLift && G && G.terrain && !G.terrain.flat ? G.terrain : null, M = palette(); // loaderLift: compact group, the loader lifts it as one (no own terrain work)
  const group = new Group(); group.name = id;
  const r = { id, group, terrainAware: !opts.loaderLift, solids: [], footprints: [], replaces: [], noGrass: [], stats: { tris: 0, draws: 0, trisFar: 0, drawsFar: 0 } };
  clusters.forEach((specs, ci) => {
    const K = new Kit(M), F = new Kit(M), GK = new Kit(M), kits = [K, F, GK], cs = [];
    for (const s of specs) {
      const fp = s.footprint || s.parts[0].ring, xs = fp.map((q) => q[0]), zs = fp.map((q) => q[1]);
      const bb = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
      const y = Tr ? Tr.footprintBaseY(rect(bb[0] - 0.5, bb[1] - 0.5, bb[2] + 0.5, bb[3] + 0.5)) : 0;
      if (Tr && Tr.flattenPoly) Tr.flattenPoly(rect(bb[0] - 3.5, bb[1] - 3.5, bb[2] + 3.5, bb[3] + 3.5), y, 5);
      const mark = kits.map((k) => Object.fromEntries(Object.entries(k.B).map(([n, b]) => [n, b.p.length])));
      const { solids } = buildInto(s, K, F, GK, M);
      if (y) kits.forEach((k, i) => { for (const [n, b] of Object.entries(k.B)) for (let j = (mark[i][n] ?? 0) + 1; j < b.p.length; j += 3) b.p[j] += y; });
      for (const o of solids) { if (o.baseY !== undefined) o.baseY += y; if (o.topY !== undefined) o.topY += y; }
      r.solids.push(...solids); r.footprints.push(fp); r.replaces.push(...(s.osm || [])); r.noGrass.push(...(s.pads || []).map((pd) => pd.ring ?? pd));
      cs.push(s.c || [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2]);
    }
    const c = [cs.reduce((a, q) => a + q[0], 0) / cs.length, cs.reduce((a, q) => a + q[1], 0) / cs.length];
    const rad = Math.max(...cs.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1])));
    const { near, far } = packedGroups(`${id}:c${ci}`, K, F, GK), always = { userData: { tris: 0, draws: 0 } };
    const fd = Array.isArray(opts.farDist) ? opts.farDist[ci] : opts.farDist; // farDist: switch distance per cluster (spread-out low-tri clusters stay near)
    const { root } = lodRoot(`${id}:c${ci}`, near, far, c, fd ?? 220 + rad * 0.5);
    group.add(root);
    const st = { tris: near.userData.tris + always.userData.tris, draws: near.userData.draws + always.userData.draws, trisFar: far.userData.tris + always.userData.tris, drawsFar: far.userData.draws + always.userData.draws };
    for (const k in r.stats) r.stats[k] += st[k];
  });
  if (view) r.view = { x: view.x, z: view.z, yaw: Math.atan2(-(view.tx - view.x), -(view.tz - view.z)) };
  group.userData.stats = r.stats; return r;
}

// ---- frat kit (chapter houses) -------------------------------------------------------------------------------------
const SLOPE = 0.62, RUNCAP = 7, MINW = 3.0; // frat kit (west Greek row, Stadium Ave houses)
const GWIN = { bay: 3.0, minEnd: 1.2, w: 1.1, frame: 'frameW', sill: 'limep', head: 'limep', mull: [0.5], tran: [0.5], depth: 0.16, minL: 3.5 };

/** cover a (near-)rectilinear ring with overlapping rectangles, largest first (each wing gets its own hip, cross-hip look) */
export function rectCover(ring, maxIt = 8) {
  let best = 0, th = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; th = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
  const c = Math.cos(th), s = Math.sin(th), loc = ring.map(([x, z]) => [x * c + z * s, -x * s + z * c]);
  const uniq = (v) => { v.sort((p, q) => p - q); const o = [v[0]]; for (const t of v) if (t - o[o.length - 1] > 0.5) o.push(t); return o; };
  const xs = uniq(loc.map((p) => p[0])), zs = uniq(loc.map((p) => p[1])), nx = xs.length - 1, nz = zs.length - 1;
  const inside = (x, z) => { let k = false; for (let i = 0, j = loc.length - 1; i < loc.length; j = i++) { const [xi, zi] = loc[i], [xj, zj] = loc[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) k = !k; } return k; };
  const IN = [...Array(nx)].map((_, i) => [...Array(nz)].map((_, j) => inside((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)));
  const cov = IN.map((r) => r.map(() => false)), out = [];
  for (let it = 0; it < maxIt; it++) {
    let bs = 0, br = null;
    for (let i0 = 0; i0 < nx; i0++) for (let i1 = i0; i1 < nx; i1++) for (let j0 = 0; j0 < nz; j0++) for (let j1 = j0; j1 < nz; j1++) {
      const w = xs[i1 + 1] - xs[i0], d = zs[j1 + 1] - zs[j0]; if (Math.min(w, d) < MINW) continue;
      let ok = true, gain = 0;
      for (let i = i0; i <= i1 && ok; i++) for (let j = j0; j <= j1; j++) { if (!IN[i][j]) { ok = false; break; } if (!cov[i][j]) gain += (xs[i + 1] - xs[i]) * (zs[j + 1] - zs[j]); }
      if (ok && gain > bs) { bs = gain; br = [i0, i1, j0, j1]; }
    }
    if (!br || bs < 8) break;
    const [i0, i1, j0, j1] = br; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) cov[i][j] = true;
    out.push([xs[i0], zs[j0], xs[i1 + 1], zs[j1 + 1]]);
  }
  const back = ([u, v]) => [u * c - v * s, u * s + v * c];
  return out.map(([u0, v0, u1, v1]) => ({ ring: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(back), half: Math.min(u1 - u0, v1 - v0) / 2 }));
}

/** one chapter house: walls + cross-hip shingle roof (one hip per wing rectangle) solved from the lidar top h; porch on the entry face */
export function greekHouse({ id, osm, ring, h, mat = 'brick', porch: P, door, slope = SLOPE, flat = false, view }) {
  const wall = simplify(ring, 0.6), rr = simplify(ring, 2.0);
  const wings = flat ? [] : rectCover(rr), run0 = Math.min(Math.max(0, ...wings.map((w) => w.half)), RUNCAP);
  const E = flat ? h : Math.max(3.2, h - run0 * slope);
  const nf = Math.max(1, Math.floor((E - 0.5) / 3.1));
  const rows = [...Array(nf)].map((_, i) => ({ v: 1.0 + i * 3.1, h: i === nf - 1 && nf > 1 ? 1.5 : 1.7 }));
  const roof = flat ? { type: 'flat', parapet: 0.5, coping: 'limep' } : { type: 'none' };
  const doors = [];
  if (P) doors.push({ at: P.at, w: 1.8, h: 2.5, v0: P.floor ?? 0.6, glass: 'glassDoor', frame: 'frameW', tran: [0.78], steps: 0 });
  if (door) doors.push({ at: door, w: 2.0, h: 2.5, frame: 'frameW', canopy: { out: 1.8, ext: 0.5, t: 0.22, mat: 'trim' } });
  const c = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]);
  const roofs = ({ GK, out }) => {
    if (flat) return;
    GK.cap('shingle', wall, E + 0.05, 0.5); // under-deck so jogs the wing hips miss stay closed
    for (const w of wings) { const run = Math.min(w.half - 0.03, RUNCAP); const r = GK.hipRing('shingle', w.ring, E, run, run * slope, { oh: 0.45, s: 0.5, capMat: 'shingle', fascia: 'trim', fh: 0.22, soffit: 'soffit' }); out.roofTops.push(r.top); }
  };
  return {
    id, osm, c, footprint: ring, simplify: false,
    parts: [{ ring: wall, h: E, mat, simplify: false, plinth: { mat: 'limep', h: 0.7, out: 0.04 }, win: { ...GWIN, rows }, doors, roof }],
    extra: (a) => { roofs(a); if (P) porchOf(a.K, a.GK, wall, P, a.solids); },
    view: view ?? { x: c[0] + 6, z: c[1] + 34, tx: c[0], tz: c[1] },
  };
}
const porchOf = (K, GK, ring, P, solids) => porch(K, GK, ring, { w: 6, d: 2.6, h: 5.2, cols: 4, roof: 'gable', floor: 0.6, ...P }, solids);


// ---- far-ring kits: garden apartments, houses, small churches, sheds (one data-driven block) ------------------------
const KWIN = { bay: 3.2, minEnd: 1.4, w: 1.2, frame: 'frameW', sill: 'trim', mull: [0.5], depth: 0.12, minL: 4 };
/** midpoints of the n longest edges of a ring (door anchors) */
export function edgeMids(ring, n = 2) {
  const E = edges(simplify(ring, 0.6)).slice().sort((a, b) => b.L - a.L);
  return E.slice(0, n).map((e) => [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2]);
}
/**
 * One far-ring building: walls on the (simplified) OSM ring, sash windows by storey, optional brick base storey under
 * siding, doors with small canopies (default: the middle of the longest edges), and a cross-hip roof (one hip per wing
 * rectangle, rectCover), a gable roof over a near-rectangular ring, or a flat roof with a parapet.
 * o: { id, osm, ring, floors=2, fh=2.9, eave, mat='sidingTan', base:{mat,h}, roof:'hip'|'gable'|'flat', roofMat='shingle',
 *      slope=0.4, runcap=14, win:{...}|false, doors:[[x,z]], nDoors=1, door:{...}, cw:[...], units, extra, solids }
 */
export function hipBlock(o) {
  const { id, osm, ring, floors = 2, fh = 2.9, mat = 'sidingTan', base = null, roof = 'hip', roofMat = 'shingleGy', slope = 0.4, runcap = 14 } = o;
  const wall = simplify(ring, o.wallSimp ?? 0.6), rr = simplify(ring, o.roofSimp ?? 2.0);
  const E = o.eave ?? floors * fh + 0.5;
  const W = o.win === false ? null : { ...KWIN, ...(o.win || {}) };
  const rows = W ? W.rows ?? [...Array(floors)].map((_, i) => ({ v: 0.95 + i * fh, h: W.h ?? 1.45 })) : [];
  const winOf = (lo, hi) => (W ? { ...W, rows: rows.filter((r) => r.v >= lo - 0.01 && r.v + (r.h ?? W.h ?? 1.45) <= hi) } : undefined);
  const dl = (o.doors ?? edgeMids(ring, o.nDoors ?? 1)).map((at) => ({ at, w: 1.0, h: 2.2, frame: 'frameW', glass: 'glassDoor', canopy: { out: 1.2, ext: 0.4, t: 0.18, mat: 'trim' }, ...(o.door || {}) }));
  const plinth = o.plinth === false ? undefined : { mat: o.plinth ?? 'conc', h: 0.45, out: 0.03 };
  const rf = roof === 'flat' ? { type: 'flat', parapet: o.parapet ?? 0.6, coping: o.coping ?? 'trim', mat: o.flatMat ?? 'membrane', units: o.units } : { type: 'none' };
  const parts = [];
  const bH = base ? base.h ?? fh : 0;
  if (base) parts.push({ ring: wall, h: bH, mat: base.mat, simplify: false, plinth, win: winOf(-9, bH), doors: dl, cw: o.cw, roof: { type: 'none' } });
  parts.push({ ring: wall, h: E, y0: base ? bH : undefined, mat, simplify: false, solid: !base, plinth: base ? undefined : plinth, win: winOf(bH, 999), doors: base ? [] : dl, cw: base ? undefined : o.cw, roof: rf });
  if (base) parts[0].solidTop = E;
  const c = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]);
  const roofs = ({ GK, out }) => {
    if (roof === 'flat') return;
    if (roof === 'gable') {
      const w = rectCover(rr)[0], half = w ? w.half : 5;
      gableRoof(GK, rr, E, E + half * slope, { mat: roofMat, gableMat: mat, oh: o.oh ?? 0.45, ohEnd: o.oh ?? 0.35, fascia: 'trim' }); out.roofTops.push(E + half * slope); return;
    }
    GK.cap(roofMat, wall, E + 0.05, 0.5); // under-deck so jogs the wing hips miss stay closed
    for (const w of rectCover(rr, o.wingIt ?? 8)) { const run = Math.min(w.half - 0.03, runcap); const r = GK.hipRing(roofMat, w.ring, E, run, run * slope, { oh: o.oh ?? 0.45, s: 0.5, capMat: roofMat, fascia: 'trim', fh: 0.2, soffit: 'soffit' }); out.roofTops.push(r.top); }
  };
  return {
    id, osm, c, footprint: ring, parts, solids: o.solids,
    extra: (a) => { roofs(a); if (o.extra) o.extra(a); },
    view: o.view ?? { x: c[0] + 10, z: c[1] + 40, tx: c[0], tz: c[1] },
  };
}
