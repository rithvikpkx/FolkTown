// academic-core house kit: the small unnamed houses (< 500 m2, building=house/detached/residential/yes, garages, sheds)
// that no hotspot replaces, so they stop reading as flat-topped massing. Cheap by design (~150-250 tris a house):
//  - footprint-fitted walls (simplified OSM ring) on a concrete foundation band that skirts down to the lowest corner;
//  - 1-2 storeys solved from the lidar top: a gable along the long axis of each wing (rectCover), a hip on square-ish wings
//    (and on ~30 % of the rest), slope fitted so the ridge lands on the lidar height; a flat-roofed brick variant for the tall
//    apartment houses; low gable garages and sheds with a garage door on the side facing a road;
//  - punched windows (trim quad + glass) per storey, a door and a porch (or stoop) on the edge facing the nearest street,
//    shutters and a chimney on some;
//  - one vertex-coloured body material whose surface pattern (lap siding, brick courses, shingles, garage-door grooves) is
//    drawn in the shader from a per-vertex pattern id and metre uvs (no textures), plus one kit-glass material lit at night
//    by team world's nightPaneGlass. Everything is merged per 256 m block: 2 draws per block.
// Colliders: one prism per building (footprint ring, from below the lowest corner to the eave), and the porch deck + step as
// walkable boxes when the porch is axis-aligned (within 4 degrees) so the box matches what is drawn; nothing else.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Shape, ShapeGeometry } from 'three';
import { rng } from './common.js';
import { nightPaneGlass } from './glass.js';
import { liftMaterial } from './alt-academic-core-leaflift.js';
import { rectCover, ringArea, simplify } from './alt-academic-core-cov.js';

const PAT = { plain: 0, siding: 1, brick: 2, shingle: 3, garage: 4 };
const lin = (hex) => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const PAL = {
  siding: ['#ebe7dc', '#e9e0c6', '#e6dba6', '#cdcfca', '#a3afb8', '#aab199', '#cbb898', '#bcab90', '#8693a0', '#dcd6ca', '#c4c9cc', '#9fa48f'].map(lin),
  brick: ['#8e4c3c', '#7c4336', '#9c5c46', '#a3735c', '#70402f'].map(lin),
  paint: ['#e4e0d4', '#d8cfbd', '#c9c3b5'].map(lin),
  roof: ['#57595c', '#3e4043', '#5c4d42', '#6c6e6f', '#4b5159', '#6f5f50', '#474747'].map(lin),
  trim: ['#efeee8', '#efeee8', '#efeee8', '#e6e1d2', '#3b3c39'].map(lin),
  door: ['#f1f0ea', '#7c2b25', '#23292f', '#2f4b64', '#6b4b31', '#3f5b41', '#4a2c2a'].map(lin),
  shutter: ['#23292f', '#2f4b3b', '#5b2b27', '#3b4b5f', '#2a2a2a'].map(lin),
  found: lin('#9b968d'), deck: [lin('#8f8b83'), lin('#7c7368'), lin('#8a8c88')], coping: lin('#a7a59f'), membrane: lin('#77797a'),
  garage: lin('#eceae2'), post: lin('#efeee8'),
};
const pick = (R, a) => a[Math.floor(R() * a.length) % a.length];
const vary = (R, c, v = 0.06) => { const k = 1 + (R() - 0.5) * v; return [c[0] * k, c[1] * k, c[2] * k]; };
const hashId = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

// ---- merged buffer: position / normal / colour / pattern, planar metre uvs computed from each face's own normal ----
class HBuf {
  constructor(pat = true) { this.p = []; this.n = []; this.uv = []; this.c = []; this.k = pat ? [] : null; this.tris = 0; this.o = [0, 0, 0]; this.col = [1, 1, 1]; this.pat = 0; }
  pen(col, pat = 0) { this.col = col; this.pat = pat; return this; }
  tri(a, b, c) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    if (ny < -0.02) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; } // every non-vertical face looks up (roof uv runs up-slope)
    // U horizontal in the face plane, V = N x U (up the wall / up the slope); flat faces: x, z
    let Ux, Uz, Vx, Vy, Vz;
    if (Math.abs(ny) > 0.985) { Ux = 1; Uz = 0; Vx = 0; Vy = 0; Vz = 1; }
    else { const h = Math.hypot(nz, nx); Ux = nz / h; Uz = -nx / h; Vx = ny * Uz; Vy = nz * Ux - nx * Uz; Vz = -ny * Ux; }
    const o = this.o;
    for (const v of [a, b, c]) {
      this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.c.push(this.col[0], this.col[1], this.col[2]);
      const x = v[0] - o[0], y = v[1] - o[1], z = v[2] - o[2];
      this.uv.push(x * Ux + z * Uz, x * Vx + y * Vy + z * Vz);
      if (this.k) this.k.push(this.pat);
    }
    this.tris++;
  }
  q(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  poly(ring, y) { // flat polygon at height y (triangulated by three's earcut via ShapeGeometry)
    const g = new ShapeGeometry(new Shape(ring.map(([x, z]) => ({ x, y: -z })))), p = g.attributes.position, ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) this.tri(...[0, 1, 2].map((k) => [p.getX(ix[i + k]), y, -p.getY(ix[i + k])]));
    g.dispose();
  }
  mesh(mat) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new Float32BufferAttribute(this.c, 3));
    if (this.k) g.setAttribute('hkPat', new Float32BufferAttribute(this.k, 1));
    g.computeBoundingSphere();
    const m = new Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
}

// ---- body material: vertex colour x procedural surface pattern (box-faded with fwidth so distant walls settle to the mean) ----
const HK_VERT_HEAD = 'attribute float hkPat;\nvarying float vHkPat;\nvarying vec2 vHkUv;\n';
const HK_FRAG_HEAD = 'varying float vHkPat;\nvarying vec2 vHkUv;\nfloat hkHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n';
const HK_FRAG = /* glsl */ `
#include <color_fragment>
{
  float hkP = floor(vHkPat + 0.5);
  vec2 hkU = vHkUv;
  if (hkP > 0.5 && hkP < 1.5) { // lap siding, 0.2 m boards: shadow line under each lap
    float t = hkU.y / 0.2, w = fwidth(t), f = fract(t);
    float s = mix(0.74, 1.04, smoothstep(0.0, 0.22, f)) - 0.05 * smoothstep(0.75, 1.0, f);
    diffuseColor.rgb *= mix(s, 0.95, clamp(w * 2.2 - 0.4, 0.0, 1.0));
  } else if (hkP > 1.5 && hkP < 2.5) { // brick: 0.077 m courses, 0.205 m stretchers, running bond, light mortar
    float r = hkU.y / 0.077, row = floor(r), c = hkU.x / 0.205 + 0.5 * mod(row, 2.0), col = floor(c);
    vec2 w = fwidth(vec2(c, r));
    float mx = min(fract(c), 1.0 - fract(c)) * 0.205, my = min(fract(r), 1.0 - fract(r)) * 0.077;
    float m = 1.0 - smoothstep(0.004, 0.009, min(mx, my));
    float h = hkHash(vec2(col, row));
    vec3 b = diffuseColor.rgb * (0.84 + 0.3 * h), mo = vec3(0.50, 0.48, 0.44);
    vec3 nearC = mix(b, mo, m), farC = mix(diffuseColor.rgb, mo, 0.16);
    diffuseColor.rgb = mix(nearC, farC, clamp(max(w.x, w.y) * 2.5 - 0.5, 0.0, 1.0));
  } else if (hkP > 2.5 && hkP < 3.5) { // asphalt shingles: 0.142 m courses of 0.33 m tabs, a shade per tab, dark butt line
    float r = hkU.y / 0.142, row = floor(r), c = hkU.x / 0.33 + 0.5 * mod(row, 2.0), col = floor(c);
    vec2 w = fwidth(vec2(c, r));
    float h = hkHash(vec2(col, row) + 3.1);
    float s = (0.8 + 0.34 * h) * mix(0.62, 1.0, smoothstep(0.0, 0.16, fract(r)));
    float gap = smoothstep(0.0, 0.03, min(fract(c), 1.0 - fract(c)));
    s *= mix(0.7, 1.0, gap);
    diffuseColor.rgb *= mix(s, 0.9, clamp(max(w.x, w.y) * 2.0 - 0.4, 0.0, 1.0));
  } else if (hkP > 3.5 && hkP < 4.5) { // sectional garage door: a groove every 0.53 m
    float t = hkU.y / 0.53, w = fwidth(t), f = fract(t);
    float s = 1.0 - 0.38 * (1.0 - smoothstep(0.0, 0.05, min(f, 1.0 - f)));
    diffuseColor.rgb *= mix(s, 0.95, clamp(w * 2.0 - 0.4, 0.0, 1.0));
  }
}`;
let BODY = null, GLASS = new Map();
function bodyMat() {
  if (BODY) return BODY;
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, side: DoubleSide, name: 'ac-houses-body' });
  m.onBeforeCompile = (s) => {
    s.vertexShader = HK_VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHkPat = hkPat;\nvHkUv = uv;');
    s.fragmentShader = HK_FRAG_HEAD + s.fragmentShader.replace('#include <color_fragment>', HK_FRAG);
  };
  m.customProgramCacheKey = () => 'ac_houses_body_v1';
  BODY = liftMaterial(m, { gain: 1.35, through: 0.02 });
  return BODY;
}
function glassMat(id) {
  if (!GLASS.has(id)) GLASS.set(id, nightPaneGlass(new MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.65, envMapIntensity: 1.0, side: DoubleSide, name: 'ac-houses-glass' }), id));
  return GLASS.get(id);
}

// ---- geometry helpers ----
const cen = (r) => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
function edgesOf(ring) {
  const s = Math.sign(ringArea(ring)) || 1, out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.05) continue;
    const t = [dx / L, dz / L], n = s > 0 ? [t[1], -t[0]] : [-t[1], t[0]];
    out.push({ i, a, b, L, t, n, P: (u, y, d = 0) => [a[0] + t[0] * u + n[0] * d, y, a[1] + t[1] * u + n[1] * d] });
  }
  return out;
}
const inRing = (x, z, poly) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[j], [c, d] = poly[i]; if ((b > z) !== (d > z) && x < ((c - a) * (z - b)) / (d - b) + a) r = !r; } return r; };
// closed box along an edge frame: u0..u1 along, d0..d1 out, y0..y1 (sides only unless top)
function fbox(B, f, u0, u1, d0, d1, y0, y1, top = true) {
  const P = f.P, a = P(u0, y0, d0), b = P(u1, y0, d0), c = P(u1, y0, d1), d = P(u0, y0, d1), A = P(u0, y1, d0), Bq = P(u1, y1, d0), C = P(u1, y1, d1), D = P(u0, y1, d1);
  B.q(a, b, Bq, A); B.q(b, c, C, Bq); B.q(c, d, D, C); B.q(d, a, A, D); if (top) B.q(A, Bq, C, D);
}
// oriented wing from a rectCover rect ring (or any 4-point rectangle): centre, unit long axis u, short axis v, half sizes A >= B
function wingOf(r) {
  const e0 = [r[1][0] - r[0][0], r[1][1] - r[0][1]], e1 = [r[3][0] - r[0][0], r[3][1] - r[0][1]], L0 = Math.hypot(...e0), L1 = Math.hypot(...e1);
  const c = cen(r), [eu, Lu, Lv] = L0 >= L1 ? [e0, L0, L1] : [e1, L1, L0], u = [eu[0] / Lu, eu[1] / Lu];
  return { c, u, v: [-u[1], u[0]], A: Lu / 2, B: Lv / 2 };
}
// minimum-area oriented rectangle over the ring's edge directions (fallback wing)
function obb(ring) {
  let best = null;
  for (const e of edgesOf(ring)) {
    const u = e.t, v = [-u[1], u[0]]; let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9;
    for (const p of ring) { const s = p[0] * u[0] + p[1] * u[1], t = p[0] * v[0] + p[1] * v[1]; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    const A = (s1 - s0) * (t1 - t0); if (!best || A < best.area) best = { area: A, u, v, s0, s1, t0, t1 };
  }
  const { u, v, s0, s1, t0, t1 } = best, P = (s, t) => [u[0] * s + v[0] * t, u[1] * s + v[1] * t];
  return [P(s0, t0), P(s1, t0), P(s1, t1), P(s0, t1)];
}

// ---- roads (front-door side): a 64 m grid of street segments ----
function roadIndex(zone, service) {
  const cell = 64, grid = new Map();
  for (const p of zone.paths || []) {
    if (p.kind !== 'road' || !p.points || p.points.length < 2) continue;
    if (!service && (p.hw === 'service' || p.hw === 'track')) continue;
    for (let i = 0; i + 1 < p.points.length; i++) {
      const a = p.points[i], b = p.points[i + 1];
      const x0 = Math.floor(Math.min(a[0], b[0]) / cell), x1 = Math.floor(Math.max(a[0], b[0]) / cell), z0 = Math.floor(Math.min(a[1], b[1]) / cell), z1 = Math.floor(Math.max(a[1], b[1]) / cell);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x + ',' + z; if (!grid.has(k)) grid.set(k, []); grid.get(k).push([a, b]); }
    }
  }
  return (x, z, R = 70) => { // nearest point on a street within R m, or null
    let best = null, bd = R;
    const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) for (const [a, b] of grid.get(i + ',' + j) || []) {
      const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz); if (d < bd) { bd = d; best = [px, pz]; }
    }
    return best;
  };
}
// edge whose outward normal faces the street best (length-weighted), or the longest edge
function frontEdge(E, c, road) {
  let best = null, bs = -1e9;
  for (const e of E) {
    if (e.L < 2.5) continue;
    let s = e.L * 0.05;
    if (road) { const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2, dx = road[0] - mx, dz = road[1] - mz, d = Math.hypot(dx, dz) || 1; s = (e.n[0] * dx + e.n[1] * dz) / d * 4 + Math.min(e.L, 10) * 0.08 - d * 0.01; }
    if (s > bs) { bs = s; best = e; }
  }
  return best || E.reduce((m, e) => (e.L > m.L ? e : m), E[0]);
}

// ---- one building ----
function house(Bd, Gl, col, R, T, road, roadAny) {
  const { ring, H0, out, tagB } = col;
  const area = Math.abs(ringArea(ring)), c = cen(ring);
  const hy = (x, z) => (T ? T.heightAt(x, z) : 0);
  const y0 = T ? T.footprintBaseY(ring) : 0;
  let yLow = y0; for (const p of ring) yLow = Math.min(yLow, hy(p[0], p[1]));
  for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; yLow = Math.min(yLow, hy((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)); }
  yLow -= 0.3;
  Bd.o = Gl.o = [c[0], 0, c[1]];
  const E = edgesOf(ring); if (E.length < 3) return null;
  // the lidar top is the highest return over the footprint, so street trees over a small house read as 13-20 m (a third of
  // the 40-120 m2 houses top 13.6 m+): cap it by footprint size; only big footprints with a tall top become flat apartments
  const H1 = H0 > 1 ? H0 : 7.5, H = Math.min(H1, area < 70 ? 7.6 : area < 120 ? 9.2 : 10.6);
  const flat = !out && ((H1 >= 12 && area >= 230) || (area > 250 && H1 < 4.6) || tagB === 'apartments');
  const brickP = flat ? 0.85 : 0.24;
  const isBrick = R() < brickP, painted = !isBrick && R() < 0.12;
  const wallC = vary(R, isBrick ? pick(R, PAL.brick) : painted ? pick(R, PAL.paint) : pick(R, PAL.siding));
  const wallP = isBrick ? PAT.brick : painted ? PAT.plain : PAT.siding;
  const trimC = isBrick ? PAL.trim[0] : pick(R, PAL.trim), roofC = vary(R, pick(R, PAL.roof), 0.1);
  const fl = out ? 0.12 : 0.45, yF = y0 + fl;
  // storeys / eave
  let nst, Hst, Eav, wings = [], rise = 0;
  const S1 = simplify(ring, 1.2);
  let rc = S1.length >= 4 ? rectCover(S1, 3) : [];
  const covA = rc.reduce((a, r) => a + Math.abs(ringArea(r.ring)), 0);
  if (!rc.length || covA < area * 0.72) rc = [{ ring: obb(ring) }];
  wings = rc.map((r) => wingOf(r.ring));
  const W0 = wings[0];
  if (out) { nst = 1; Hst = 2.5; Eav = yF + 2.5; }
  else if (flat) { Hst = 3.05; nst = H1 < 4.6 ? 1 : Math.max(2, Math.min(3, Math.round((H - 0.9) / Hst))); Eav = yF + nst * Hst; }
  else {
    const slope0 = 0.62 + R() * 0.16, r0 = slope0 * W0.B, Hh = H, ec = Hh - r0 - fl;
    nst = ec >= 4.3 ? 2 : 1; Hst = nst === 2 ? 2.75 : 2.8; Eav = yF + nst * Hst;
    rise = Math.max(0.35 * W0.B, Math.min(1.0 * W0.B, y0 + Hh - Eav));
  }
  const wallTop = flat ? Eav + 0.75 : Eav;
  // walls + foundation band
  const yB = out ? y0 + 0.12 : y0 + 0.35;
  for (const e of E) {
    Bd.pen(PAL.found, PAT.plain).q(e.P(0, yLow), e.P(e.L, yLow), e.P(e.L, yB), e.P(0, yB));
    Bd.pen(wallC, wallP).q(e.P(0, yB), e.P(e.L, yB), e.P(e.L, wallTop), e.P(0, wallTop));
    if (flat) Bd.pen(PAL.coping, PAT.plain).q(e.P(0, wallTop), e.P(e.L, wallTop), e.P(e.L, wallTop + 0.1), e.P(0, wallTop + 0.1));
  }
  // front edge, door, porch
  const fe = frontEdge(E, c, (out ? roadAny : road)(c[0], c[1], out ? 40 : 70));
  const solids = [{ poly: ring, baseY: yLow - 0.2, topY: flat ? wallTop : Eav }], boxes = [], noGrass = [];
  let doorU = null;
  if (out) {
    if (fe.L >= 2.8 && area >= 15) { // garage door
      const w = fe.L >= 6.2 ? Math.min(4.9, fe.L - 1.0) : Math.min(2.6, fe.L - 0.5), u0 = (fe.L - w) / 2;
      Bd.pen(trimC, PAT.plain).q(fe.P(u0 - 0.1, yF - 0.1, 0.01), fe.P(u0 + w + 0.1, yF - 0.1, 0.01), fe.P(u0 + w + 0.1, yF + 2.2, 0.01), fe.P(u0 - 0.1, yF + 2.2, 0.01));
      Bd.pen(PAL.garage, PAT.garage).q(fe.P(u0, yF - 0.1, 0.03), fe.P(u0 + w, yF - 0.1, 0.03), fe.P(u0 + w, yF + 2.1, 0.03), fe.P(u0, yF + 2.1, 0.03));
    }
  } else {
    doorU = fe.L < 5 ? fe.L / 2 : fe.L * (R() < 0.5 ? 0.3 : 0.5) + (R() - 0.5) * 0.6;
    doorU = Math.max(0.9, Math.min(fe.L - 0.9, doorU));
    const dw = flat ? 1.8 : 0.95, dh = flat ? 2.4 : 2.1;
    Bd.pen(trimC, PAT.plain).q(fe.P(doorU - dw / 2 - 0.12, yF, 0.015), fe.P(doorU + dw / 2 + 0.12, yF, 0.015), fe.P(doorU + dw / 2 + 0.12, yF + dh + 0.14, 0.015), fe.P(doorU - dw / 2 - 0.12, yF + dh + 0.14, 0.015));
    Bd.pen(flat ? [0.12, 0.13, 0.14] : pick(R, PAL.door), PAT.plain).q(fe.P(doorU - dw / 2, yF, 0.03), fe.P(doorU + dw / 2, yF, 0.03), fe.P(doorU + dw / 2, yF + dh, 0.03), fe.P(doorU - dw / 2, yF + dh, 0.03));
    const axis = Math.abs(fe.n[0]) > 0.9976 || Math.abs(fe.n[1]) > 0.9976; // within ~4 degrees of a world axis -> exact walkable boxes
    const deckC = pick(R, PAL.deck);
    const bboxOf = (pts) => { const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[2]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; };
    const slab = (u0, u1, d0, d1, top) => {
      const lo = Math.min(...[[u0, d0], [u1, d0], [u1, d1], [u0, d1]].map(([u, d]) => { const p = fe.P(u, 0, d); return hy(p[0], p[2]); })) - 0.25;
      Bd.pen(deckC, PAT.plain); fbox(Bd, fe, u0, u1, d0, d1, lo, top);
      const pts = [fe.P(u0, 0, d0), fe.P(u1, 0, d0), fe.P(u1, 0, d1), fe.P(u0, 0, d1)];
      noGrass.push(pts.map((p) => [p[0], p[2]]));
      if (axis) { const b = bboxOf(pts); boxes.push({ min: [b[0], lo, b[1]], max: [b[2], top, b[3]], surface: 'concrete' }); }
    };
    const front = fe.P(doorU, 0, 2.6), gFront = hy(front[0], front[2]);
    if (!flat && fe.L >= 5.5 && R() < 0.68) { // porch: deck, step, posts, shed roof
      const W = Math.min(fe.L - 0.6, Math.max(3.2, fe.L * (0.45 + R() * 0.55))), u0 = Math.max(0.3, Math.min(fe.L - 0.3 - W, doorU - W / 2)), u1 = u0 + W, D = 1.9 + R() * 0.5;
      slab(u0, u1, 0, D, yF);
      if (yF - gFront > 0.28) slab(doorU - 0.75, doorU + 0.75, D, D + 0.32, yF - (yF - gFront) / 2);
      const yR = Math.min(yF + 2.5, Eav - 0.4), yR2 = Math.min(yR + 0.35, Eav - 0.05), n = W > 6 ? 3 : 2;
      Bd.pen(PAL.post, PAT.plain);
      for (let i = 0; i < n; i++) { const u = u0 + 0.18 + (W - 0.36) * (i / (n - 1)); fbox(Bd, fe, u - 0.07, u + 0.07, D - 0.25, D - 0.11, yF, yR, false); }
      Bd.pen(roofC, PAT.shingle).q(fe.P(u0 - 0.15, yR2, 0), fe.P(u1 + 0.15, yR2, 0), fe.P(u1 + 0.15, yR, D + 0.2), fe.P(u0 - 0.15, yR, D + 0.2));
      Bd.pen(trimC, PAT.plain).q(fe.P(u0 - 0.15, yR - 0.2, D + 0.2), fe.P(u1 + 0.15, yR - 0.2, D + 0.2), fe.P(u1 + 0.15, yR, D + 0.2), fe.P(u0 - 0.15, yR, D + 0.2));
    } else { // stoop (flat roofs: a wider entrance slab and a canopy)
      const w = flat ? 3.0 : 1.7, D = flat ? 1.6 : 1.2;
      slab(doorU - w / 2, doorU + w / 2, 0, D, yF - 0.02);
      if (yF - gFront > 0.3) slab(doorU - w / 2 + 0.2, doorU + w / 2 - 0.2, D, D + 0.32, yF - (yF - gFront) / 2);
      if (flat) { Bd.pen(PAL.coping, PAT.plain); fbox(Bd, fe, doorU - w / 2, doorU + w / 2, 0, D, yF + 2.75, yF + 2.95); }
    }
  }
  // windows: trim quad + glass (blind band on some), shutters on some houses
  const shut = !out && !flat && R() < 0.3 ? pick(R, PAL.shutter) : null;
  const ww = flat ? 1.25 : 0.9, wh = flat ? 1.55 : 1.4, sill = flat ? 0.9 : 0.85;
  const gTint = [0.17 + R() * 0.05, 0.21 + R() * 0.05, 0.26 + R() * 0.05];
  const pane = (e, u, y) => {
    Bd.pen(isBrick ? PAL.trim[0] : trimC, PAT.plain).q(e.P(u - ww / 2 - 0.1, y - 0.1, 0.015), e.P(u + ww / 2 + 0.1, y - 0.1, 0.015), e.P(u + ww / 2 + 0.1, y + wh + 0.1, 0.015), e.P(u - ww / 2 - 0.1, y + wh + 0.1, 0.015));
    const q = (R() - 0.5) * 0.06, gc = [gTint[0] + q, gTint[1] + q, gTint[2] + q * 1.2];
    if (R() < 0.3) {
      const yb = y + wh - wh * (0.2 + R() * 0.5), b = 0.55 + R() * 0.2;
      Gl.pen([b, b * 0.97, b * 0.92]).q(e.P(u - ww / 2, yb, 0.03), e.P(u + ww / 2, yb, 0.03), e.P(u + ww / 2, y + wh, 0.03), e.P(u - ww / 2, y + wh, 0.03));
      Gl.pen(gc).q(e.P(u - ww / 2, y, 0.03), e.P(u + ww / 2, y, 0.03), e.P(u + ww / 2, yb, 0.03), e.P(u - ww / 2, yb, 0.03));
    } else Gl.pen(gc).q(e.P(u - ww / 2, y, 0.03), e.P(u + ww / 2, y, 0.03), e.P(u + ww / 2, y + wh, 0.03), e.P(u - ww / 2, y + wh, 0.03));
    if (shut) { Bd.pen(shut, PAT.plain); for (const s of [-1, 1]) { const a = u + s * (ww / 2 + 0.12), b = a + s * 0.42; Bd.q(e.P(Math.min(a, b), y - 0.05, 0.03), e.P(Math.max(a, b), y - 0.05, 0.03), e.P(Math.max(a, b), y + wh + 0.05, 0.03), e.P(Math.min(a, b), y + wh + 0.05, 0.03)); } }
  };
  if (!out) for (const e of E) {
    if (e.L < 2.2) continue;
    const bay = flat ? 3.0 : 2.7 + R() * 0.4, n = Math.max(1, Math.floor((e.L - 0.8) / bay)), sp = e.L / n;
    for (let s = 0; s < nst; s++) for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * sp, y = yF + s * Hst + sill;
      if (e === fe && s === 0 && Math.abs(u - doorU) < (flat ? 1.8 : 1.25)) continue;
      if (!flat && R() < 0.1) continue; // the odd blank bay
      pane(e, u, y);
    }
  } else if (area > 20 && R() < 0.6) { const e = E.filter((q) => q !== fe && q.L > 2.5)[0]; if (e) pane(e, e.L / 2, yF + 0.9); }
  // roofs
  if (flat) {
    Bd.pen(PAL.membrane, PAT.plain).poly(ring, Eav + 0.02);
  } else {
    const hipAll = !out && R() < 0.3, oh = out ? 0.2 : 0.35 + R() * 0.15, rk = out ? 0.15 : 0.28;
    const k = Math.max(0.35, Math.min(1.0, rise / W0.B)) || (out ? 0.42 : 0.65);
    const slopeK = out ? 0.42 : k;
    if (wings.length > 1 || covA < area * 0.97) Bd.pen(roofC, PAT.plain).poly(ring, Eav - 0.02); // under-cap: no see-through gaps between wings from the air
    wings.forEach((w, wi) => {
      const top = Eav + slopeK * w.B, yE = Eav - slopeK * oh;
      const P = (s, t, y) => [w.c[0] + w.u[0] * s + w.v[0] * t, y, w.c[1] + w.u[1] * s + w.v[1] * t];
      const hip = !out && (w.A - w.B < 0.9 || hipAll);
      Bd.pen(roofC, PAT.shingle);
      if (hip) {
        const r = Math.max(0, w.A - w.B), A = w.A + oh, B = w.B + oh;
        Bd.q(P(-A, B, yE), P(A, B, yE), P(r, 0, top), P(-r, 0, top)); Bd.q(P(A, -B, yE), P(-A, -B, yE), P(-r, 0, top), P(r, 0, top));
        Bd.tri(P(A, B, yE), P(A, -B, yE), P(r, 0, top)); Bd.tri(P(-A, -B, yE), P(-A, B, yE), P(-r, 0, top));
        Bd.pen(trimC, PAT.plain);
        const c4 = [P(-A, B, yE), P(A, B, yE), P(A, -B, yE), P(-A, -B, yE)];
        for (let i = 0; i < 4; i++) { const a = c4[i], b = c4[(i + 1) % 4]; Bd.q([a[0], yE - 0.18, a[2]], [b[0], yE - 0.18, b[2]], b, a); }
      } else {
        const A = w.A + rk, B = w.B + oh;
        Bd.q(P(-A, B, yE), P(A, B, yE), P(A, 0, top), P(-A, 0, top)); Bd.q(P(A, -B, yE), P(-A, -B, yE), P(-A, 0, top), P(A, 0, top));
        // gable ends in the wall finish, only where the end is on the outside of the footprint
        for (const sg of [-1, 1]) {
          const m = P(sg * (w.A + 0.4), 0, 0);
          if (inRing(m[0], m[2], ring)) continue;
          Bd.pen(wallC, wallP).tri(P(sg * w.A, -w.B, Eav), P(sg * w.A, w.B, Eav), P(sg * w.A, 0, top));
          if (!out && nst >= 1 && w.B >= 3.2 && R() < 0.55) { // attic window in the gable
            const g = { P: (u, y, d) => P(sg * (w.A + d), u - w.B, y) }, yA = Eav + 0.35, hA = Math.min(1.1, (top - Eav) * 0.55);
            if (hA > 0.6) { Gl.pen([gTint[0], gTint[1], gTint[2]]).q(g.P(w.B - 0.35, yA, 0.03), g.P(w.B + 0.35, yA, 0.03), g.P(w.B + 0.35, yA + hA, 0.03), g.P(w.B - 0.35, yA + hA, 0.03)); }
          }
          Bd.pen(trimC, PAT.plain);
          for (const st of [-1, 1]) { const a = P(sg * A, st * B, yE), b = P(sg * A, 0, top); Bd.q([a[0], a[1] - 0.18, a[2]], [b[0], b[1] - 0.18, b[2]], b, a); }
          Bd.pen(roofC, PAT.shingle);
        }
        Bd.pen(trimC, PAT.plain);
        for (const st of [-1, 1]) { const a = P(-A, st * B, yE), b = P(A, st * B, yE); Bd.q([a[0], yE - 0.18, a[2]], [b[0], yE - 0.18, b[2]], b, a); }
      }
      if (wi === 0 && !out && R() < 0.35 && w.A > 3.5) { // brick chimney through the roof near one end
        const s = (R() < 0.5 ? -1 : 1) * (w.A - 0.7), t = (R() < 0.5 ? 0 : 0.45) * w.B * (R() < 0.5 ? -1 : 1);
        const yr = top - slopeK * (hip ? Math.max(Math.abs(t), Math.abs(s) - Math.max(0, w.A - w.B)) : Math.abs(t)); // roof surface at the stack
        const f = { P: (u, y, d) => P(s + u, t + d, y) };
        Bd.pen(vary(R, pick(R, PAL.brick)), PAT.brick); fbox(Bd, f, -0.45, 0.45, -0.3, 0.3, yr - 1.2, yr + 1.0);
      }
    });
  }
  return { solids, boxes, noGrass, tris: 0 };
}

/** build one area module: ids = zone collider ids (way/...) to draw and replace */
export function buildHouses(G, zone, ids, id, view) {
  const T = G && G.terrain && !G.terrain.flat ? G.terrain : null;
  const byId = new Map((zone.colliders || []).map((c) => [c.id, c]));
  const road = roadIndex(zone, false), roadAny = roadIndex(zone, true);
  const group = new Group(); group.name = id;
  const r = { id, group, terrainAware: true, solids: [], boxes: [], footprints: [], replaces: [], noGrass: [], stats: { tris: 0, draws: 0, houses: 0 } };
  const clusters = new Map();
  for (const k of ids) {
    const col = byId.get(k); if (!col || !col.poly || col.poly.length < 3) continue;
    const c = cen(col.poly), key = Math.floor(c[0] / 256) + ',' + Math.floor(c[1] / 256);
    if (!clusters.has(key)) clusters.set(key, []);
    clusters.get(key).push(col);
  }
  const body = bodyMat(), glass = glassMat(id);
  for (const [key, cols] of clusters) {
    const Bd = new HBuf(true), Gl = new HBuf(false);
    for (const col of cols) {
      let ring = simplify(col.poly.map((p) => [+p[0], +p[1]]), 0.35);
      if (ring.length < 3 || Math.abs(ringArea(ring)) < 4) continue;
      const tags = col.tags || {}, b = tags.building || '', area = Math.abs(ringArea(ring));
      const out = b === 'garage' || b === 'garages' || b === 'shed' || area < 40;
      const R = rng(hashId(col.id));
      const res = house(Bd, Gl, { ring, H0: +col.topY || 0, out, tagB: b }, R, T, road, roadAny);
      if (!res) continue;
      r.solids.push(...res.solids); r.boxes.push(...res.boxes); r.noGrass.push(...res.noGrass);
      r.footprints.push(ring); r.replaces.push(col.id); r.stats.houses++;
    }
    for (const [B, m, nm] of [[Bd, body, 'body'], [Gl, glass, 'glass']]) {
      if (!B.tris) continue;
      const mesh = B.mesh(m); mesh.name = `${id}:${key}:${nm}`; group.add(mesh);
      r.stats.tris += B.tris; r.stats.draws++;
    }
  }
  if (view) r.view = { x: view.x, z: view.z, yaw: Math.atan2(-(view.tx - view.x), -(view.tz - view.z)) };
  group.userData.stats = r.stats;
  return r;
}
