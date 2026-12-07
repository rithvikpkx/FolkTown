// Knoy Hall of Technology (KNOY, 1985), centre (252, -58). academic-core team.
// Footprint: OSM way/117146487 (campus.json); roof plan from the Esri ortho; elevations from photos (reference/alt/knoy, notes.md):
//  - dark purple-brown mottled brick, narrow continuous dark-bronze ribbon windows in deep reveals (no sills), brick parapets,
//    white membrane roofs, thin grey copings only on the sloped planes;
//  - south block (5 levels G+4, ~20.4 m; LiDAR max 20.1 + parapet) on the 3rd St side with a windowless stair tower proud of its SE corner
//    (tower-ribbon-windows-autumn is the east face seen from the court: spruces, lamp, planters, the stepped top ribbon);
//  - north: four stepped bars on a 45 deg grid (long axis NE-SW), each with a vertical NW face, a flat roof and a big sloped brick
//    plane dropping to the SE (the "sawtooth" seen from Northwestern Ave), the SE-most bar sloping down onto the entrance court;
//  - a windowless brick tower with a wedge top between the south block and the bars;
//  - main entrance on the EAST: single-storey pavilion with a projecting brick band carrying "KNOY HALL OF TECHNOLOGY" in raised
//    metal letters over a recessed dark storefront; court with a concrete walk between raised ivy planters (brick walls, concrete caps,
//    black rails), Japanese maples, dogwoods, a big pine.
import { packPlain } from './lib/alt-academic-core-pack.js';
import { Group, Mesh, BoxGeometry, MeshBasicMaterial, DoubleSide, PlaneGeometry } from 'three';
import {
  Kit, pbr, flat, parallaxGlass, lodRoot, cv, ctex, hasDOM, shrubCluster, bayTexture, inPoly, offsetRing,
} from './lib/g3-southwest-kit.js';
import { buildWalkTrees } from '../env/trees.js';
import { liftLeaves, liftMaterial } from './lib/alt-academic-core-leaflift.js';
import { coniferSolids, conifers, walkTreeSolids } from './lib/alt-academic-core-conifer.js';
import { knoyCut, knoyInterior, knoyStorefrontGlass } from './lib/knoy-interior.js'; // interior: the entrance sequence (lib/knoy-interior.js)

const ID = 'knoy', C = [252, -58], FAR = 250;
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const FP = [[265.9, -35.5], [258.6, -43.6], [258.8, -49.8], [258.9, -55.1], [271.5, -68.2], [264.8, -74.7], [267.4, -77.4], [261.5, -83.2],
  [263.8, -85.6], [257.8, -91.4], [262.4, -96.2], [254.6, -103.7], [239.2, -87.8], [236.7, -90.3], [235.6, -89.2], [234.2, -87.7], [236.7, -85.2],
  [232.4, -80.8], [233.3, -12.1], [250.6, -12.1], [266.4, -12]];

// ---- 45 deg grid of the north bars: u = (x+z)/sqrt2 (towards SE), v = (x-z)/sqrt2 (towards NE) ----
const S2 = Math.SQRT1_2;
const P2 = (u, v) => [(u + v) * S2, (u - v) * S2];
const NU = [S2, S2], NV = [S2, -S2];
const BARS = [
  { u0: 107.1, u1: 117.6, v0: 227.6, v1: 253.5, H: 13.0, hs: 8.8, s: 3.2 },
  { u0: 117.6, u1: 126.0, v0: 216.1, v1: 247.0, H: 14.6, hs: 9.4, s: 3.2 },
  { u0: 126.0, u1: 134.4, v0: 207.7, v1: 243.8, H: 17.2, hs: 12.0, s: 3.2 },
  { u0: 134.4, u1: 144.0, v0: 212.0, v1: 240.2, H: 12.6, hs: 4.2, s: 6.6, seVis: 222.0 },
];
// ---- other volumes ----
const SB = [[232.8, -12.1], [266.4, -12.0], [265.9, -35.5], [258.6, -43.6], [250.5, -43.6], [250.5, -58], [232.8, -58]];
const SBH = 20.4;
const EP = [[250.5, -43.6], [258.6, -43.6], [258.8, -49.8], [258.9, -55.1], [250.5, -55.1]];
const EPH = 7.6, BX0 = 257.0, BX1 = 258.9, BY0 = 3.3, DZ = -49.35;   // band front/back, band bottom, door axis
const SP = [[232.8, -58], [246, -58], [246, -80], [239.2, -87.8], [236.7, -90.3], [235.6, -89.2], [234.2, -87.7], [236.7, -85.2], [232.6, -81.0]];
const SPH = 16.0;
const M = { x0: 236, x1: 252, z0: -66, z1: -58, yN: 19.2, yS: 23.4 };
const T2 = { x0: 263.4, x1: 269.0, z0: -19.6, z1: -11.8, H: 22.2 };   // SE stair tower, 2.6 m proud of the east face
// ribbons: floor pitch 3.95, narrow glass strip 1.75..2.65 above each floor (photo: ~0.9 m strips, wide brick between); ground 1.0..2.2
const FL = 3.95, RIB = [1.75, 2.65], GRIB = [1.0, 2.2], DEPTH = 0.4;

// ---------------------------------------------------------------------------------------------------------------------------------
function flagTex() {
  if (!hasDOM) return null;
  const c = cv(256, 136), g = c.getContext('2d');
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f4f1ea' : '#b4243a'; g.fillRect(0, (i * 136) / 13, 256, 136 / 13 + 1); }
  g.fillStyle = '#2c3a6b'; g.fillRect(0, 0, 104, (7 * 136) / 13);
  g.fillStyle = '#f4f1ea';
  for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) g.fillRect(6 + k * 17 + (r % 2 ? 8 : 0), 4 + r * 7.6, 3, 3);
  return ctex(c);
}
function signTex() {
  if (!hasDOM) return null;
  const c = cv(512, 256), g = c.getContext('2d');
  g.fillStyle = '#d8d0bc'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(110,98,80,${0.04 + (i % 5) * 0.01})`; g.fillRect((i * 389) % 512, (i * 131) % 256, 2, 2); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2f2a24';
  g.font = '700 84px Georgia, "Times New Roman", serif'; g.fillText('PURDUE', 256, 92);
  g.font = '600 46px Georgia, "Times New Roman", serif'; g.fillText('UNIVERSITY', 256, 160);
  g.font = '500 26px Georgia, serif'; g.fillText('FOUNDED 1869', 256, 214);
  return ctex(c);
}
function concTex(base = '#c9c5bc', joint = '#a9a59c', seed = 3, cell = 128) {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  let s = seed; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 2600; i++) { const k = r(); g.fillStyle = `rgba(${k < 0.5 ? '70,66,60' : '250,248,240'},${0.03 + r() * 0.05})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 3); }
  g.strokeStyle = joint; g.lineWidth = 2;
  for (let p = 0; p <= 256; p += cell) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); }
  return ctex(c);
}
// R9: plain broom-finished concrete walk (entrance-court-spring): warm, faint broom streaks across the walk, one tooled control
// joint per tile (the walk caps map 2 m per tile), no square paver grid
function broomTex(base = '#cfc6b6', seed = 5) {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  let s = seed; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,110,96' : '240,234,222'},${0.03 + r() * 0.04})`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 30 + r() * 60, 20 + r() * 50, r() * 3, 0, 6.28); g.fill(); }
  for (let i = 0; i < 900; i++) { const k = r(); g.fillStyle = `rgba(${k < 0.5 ? '90,82,72' : '250,246,236'},${0.05 + r() * 0.08})`; g.fillRect(r() * 256, r() * 256, 1, 4 + r() * 22); } // broom streaks (along v)
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '80,74,66' : '250,248,240'},${0.04 + r() * 0.05})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
  g.fillStyle = 'rgba(96,88,78,0.55)'; g.fillRect(0, 0, 2, 256); // control joint across the walk
  g.fillStyle = 'rgba(236,230,218,0.35)'; g.fillRect(2, 0, 3, 256); g.fillRect(251, 0, 5, 256); // tooled margins
  return ctex(c);
}
function ivyTex() {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#26401d'; g.fillRect(0, 0, 256, 256);
  let s = 11; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = ['#3d6a2c', '#2f5524', '#4c7a34', '#1d3317', '#5a8a3e'][(r() * 5) | 0];
    const x = r() * 256, y = r() * 256, w = 3 + r() * 5;
    g.beginPath(); g.ellipse(x, y, w, w * 0.8, r() * 6.28, 0, 6.28); g.fill();
  }
  return ctex(c);
}

const rep = (m, sx, sy = sx) => { for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].repeat.set(sx, sy); return m; };
function mats() {
  // shared academic-core brick, tinted to Knoy's red-brown mottled brick. R5 (coordinator: near-black at noon, the photo is a warm
  // mid red-brown): albedo lifted ~35% and warmed (was 0x857a8a), and the shaded faces' indirect light raised so the east
  // entrance block (in shade at noon) reads as the same brick as the rest rather than a dark slab
  // R9: the shared brick texture itself is a saturated orange (mean 147,86,69), so the tint now leans green/blue to pull it back to
  // Knoy's darker brown-red with visible grey mortar (photo samples ~100,85,79); gain raised to hold the R8 lightness
  const brick = liftMaterial(rep(pbr('hifi/academic-core/brick', { color: 0xffbd8d, ns: 0.9 }), 1 / 1.4), { gain: 2.25, through: 0 });
  const Std = brick.constructor;
  const tx = (map, o = {}) => new Std({ map, roughness: o.r ?? 0.92, side: DoubleSide, ...(o.extra || {}) });
  return {
    brick,
    coping: flat(0x877c74, { roughness: 0.85 }),
    cap: flat(0x7e6660, { roughness: 0.9 }),            // brick-coloured parapet caps (photo: no light edge on the flat roofs)
    roof: flat(0xd6d5ce, { roughness: 0.9 }),
    glass: parallaxGlass({ color: 0x6f8296, room: [3.0, 3.2, 6.0], lit: 0.08, blinds: 0.5, fresnel: 2.2, seed: 71, name: 'kn_glass' }),
    gglass: parallaxGlass({ color: 0x2c3540, room: [3.0, 3.4, 8.0], lit: 0.55, strength: 1.1, blinds: 0.0, fresnel: 1.3, seed: 72, name: 'kn_door' }),
    cglass: knoyStorefrontGlass(), // interior: the storefront's real glass (tinted from outside, cleared while the lobby is drawn)
    frame: flat(0x3b3026, { roughness: 0.45, metalness: 0.4 }),
    letters: flat(0xd6d8da, { roughness: 0.3, metalness: 0.7 }),
    soffit: flat(0xd9d4c8, { roughness: 0.85 }),
    conc: hasDOM ? tx(concTex('#c8c3b8', '#aaa598', 5, 256)) : flat(0xc8c3b8),
    walk: hasDOM ? tx(broomTex('#f5c896', 7)) : flat(0xcfc6b6),
    ivy: hasDOM ? tx(ivyTex(), { r: 0.95, extra: { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 } }) : flat(0x2e4a24),
    ivyM: flat(0x233a20, { roughness: 0.96 }),
    shrub: flat(0x243c20, { roughness: 0.96 }),          // R6: dark yew/boxwood green (were lime-leaning at noon)
    shrub2: flat(0x1f331c, { roughness: 0.96 }),
    jmaple: flat(0x8a2026, { roughness: 0.9 }),
    flowers: flat(0xb4475a, { roughness: 0.9 }),
    bark: flat(0x6a5a4c, { roughness: 0.95 }),
    iron: flat(0x1b1c1e, { roughness: 0.5, metalness: 0.6 }),
    solar: flat(0x1d2836, { roughness: 0.3, metalness: 0.5 }),
    mech: flat(0xb9b8b2, { roughness: 0.6, metalness: 0.3 }),
    light: flat(0xfff5dc, { extra: { emissive: 0xffecc4, emissiveIntensity: 1.6 } }),
    pole: flat(0xd0d2d4, { roughness: 0.35, metalness: 0.7 }),
    sign: hasDOM ? tx(signTex(), { r: 0.85 }) : flat(0xd8d0bc),
    farB: hasDOM ? tx(bayTexture({ wall: '#7c625a', win: '#2a3440', frame: '#3b3026', wx: [0, 1], wy: [0.37, 0.68] }), { r: 0.9 }) : flat(0x76402f),
    farP: hasDOM ? tx(bayTexture({ wall: '#7c625a', win: null }), { r: 0.9 }) : flat(0x9a5a48),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// helpers
// ribbon-window openings for a wall of length L between y0..y1; m0/m1 = blank brick kept at the u=0 / u=L ends
function ribOps(L, y0, y1, { m0 = 1.8, m1 = 1.8, ground = false, noGround = false, floors = null, pitch = 1.25 } = {}) {
  const ops = [], u0 = m0, u1 = L - m1; if (u1 - u0 < 1.4) return ops;
  const n = Math.max(1, Math.round((u1 - u0) / pitch)), mull = []; for (let k = 1; k < n; k++) mull.push(k / n);
  for (let i = 0; i < 5; i++) {
    if (floors && !floors.includes(i)) continue;
    let [a, b] = [i * FL + RIB[0], i * FL + RIB[1]];
    if (i === 0) { if (ground) [a, b] = GRIB; else if (noGround) continue; }
    if (a < y0 + 0.3 || b > y1 - 0.3) continue;
    ops.push({ u0, u1, v0: a, v1: b, depth: DEPTH, glass: 'glass', frame: 'frame', fw: 0.07, mull, recessMat: 'brick' });
  }
  return ops;
}
const ribbon = (u0, u1, v0, v1) => { const n = Math.max(1, Math.round((u1 - u0) / 1.25)), mull = []; for (let k = 1; k < n; k++) mull.push(k / n); return { u0, u1, v0, v1, depth: DEPTH, glass: 'glass', frame: 'frame', fw: 0.07, mull, recessMat: 'brick' }; };
// brick wall a->b with outward normal n, ribbons placed with margins m0 at `a` and m1 at `b` (K.wall may swap a/b: compensate)
function wallR(K, a, b, n, y0, y1, o = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return null;
  const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, swap = (-tz * n[0] + tx * n[1]) < 0;
  const m0 = o.m0 ?? 1.8, m1 = o.m1 ?? 1.8;
  const ops = o.rib === false ? [] : ribOps(L, y0, y1, { ...o, m0: swap ? m1 : m0, m1: swap ? m0 : m1 });
  return K.wall(a, b, { y0, y1, ops: [...ops, ...(o.ops || [])], mat: o.mat || 'brick', su: 1, sv: 1, normal: n });
}
// beam of horizontal width w and height h along the 3D segment p->q (bottom on the segment); used for copings and rakes
function beam(K, mat, p, q, w = 0.42, h = 0.14, drop = 0.03) {
  const dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * w / 2, nz = (dx / L) * w / 2;
  const c = (P, sx, sy) => [P[0] + nx * sx, P[1] + sy - drop, P[2] + nz * sx];
  const A = [c(p, -1, 0), c(p, 1, 0), c(p, 1, h), c(p, -1, h)], Bq = [c(q, -1, 0), c(q, 1, 0), c(q, 1, h), c(q, -1, h)];
  const B = K.b(mat);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.q(A[i], Bq[i], Bq[j], A[j], 2, 2); }
  B.q(A[0], A[1], A[2], A[3]); B.q(Bq[3], Bq[2], Bq[1], Bq[0]);
}
const at = (p2, y) => [p2[0], y, p2[1]];
// subtract interval [c0,c1] from [a0,a1] -> list of intervals
const minus = (a0, a1, c0, c1) => { const r = []; if (c0 > a0) r.push([a0, Math.min(a1, c0)]); if (c1 < a1) r.push([Math.max(a0, c1), a1]); return r.filter(([p, q]) => q - p > 0.05); };

// one north bar: NW face, flat roof, SE brick slope, SE low face, NE (and SW) pentagon ends, copings
function bar(K, i) {
  const b = BARS[i], prev = BARS[i - 1], next = BARS[i + 1];
  const { u0, u1, v0, v1, H, hs, s } = b, uk = u1 - s;
  // NW face: full height except where the previous (lower) bar abuts it
  if (!prev) wallR(K, P2(u0, v0), P2(u0, v1), [-NU[0], -NU[1]], 0, H, { m0: 1.4, m1: 1.8 });
  else {
    const ov0 = Math.max(v0, prev.v0), ov1 = Math.min(v1, prev.v1);
    // interior: bars 1 and 2's NW faces past the lower bar sit inside the massing over the lobby (lib/knoy-interior.js): skipped
    if (i > 2) for (const [a, c] of minus(v0, v1, ov0, ov1)) wallR(K, P2(u0, a), P2(u0, c), [-NU[0], -NU[1]], 0, H, { m0: a === v0 ? 1.4 : 1.0, m1: c === v1 ? 1.8 : 1.0 });
    if (ov1 > ov0) wallR(K, P2(u0, ov0), P2(u0, ov1), [-NU[0], -NU[1]], prev.hs, H, { m0: 1.4, m1: 1.4 });
  }
  // SE low face (0..hs) where no next bar covers it
  const seA = b.seVis ?? v0;
  const segs = next ? minus(seA, v1, next.v0, next.v1) : [[seA, v1]];
  for (const [a, c] of segs) if (!(i === 2 && Math.abs(a - 207.7) < 0.05)) wallR(K, P2(u1, a), P2(u1, c), NU, 0, hs, { m0: 1.2, m1: c === v1 ? 1.8 : 1.0, ground: !next });
  // ends (pentagon): low rectangle u0..u1 x 0..hs, upper rectangle u0..uk x hs..H, triangle uk..u1
  for (const [v, n] of [[v1, NV], [v0, [-NV[0], -NV[1]]]]) {
    if (v === v0 && i >= 1) continue; // interior: bars 1-3's SW ends are buried in the south block's massing (never seen)
    const far = v === v1;
    wallR(K, P2(u0, v), P2(u1, v), n, 0, hs, { rib: far, m0: 1.6, m1: 1.6 });
    wallR(K, P2(u0, v), P2(uk, v), n, hs, H, { rib: far, m0: 1.6, m1: 1.2 });
    const Bk = K.b('brick'), A = at(P2(uk, v), hs), Bp = at(P2(u1, v), hs), Cp = at(P2(uk, v), H);
    Bk.tri(A, Bp, Cp, [uk, hs], [u1, hs], [uk, H]);
    beam(K, 'cap', at(P2(u0, v), H), at(P2(uk, v), H));
    beam(K, 'coping', at(P2(uk, v), H), at(P2(u1, v), hs));
  }
  // flat roof + slope
  K.cap('roof', [P2(u0, v0), P2(uk, v0), P2(uk, v1), P2(u0, v1)], H - 0.02, 0.5);
  const sl = Math.hypot(s, H - hs);
  K.b('brick').q(at(P2(u1, v0), hs), at(P2(u1, v1), hs), at(P2(uk, v1), H), at(P2(uk, v0), H), 1, 1, [[0, 0], [v1 - v0, 0], [v1 - v0, sl], [0, sl]]);
  // copings: NW parapet edge, crease, slope foot; the long low slope of the court bar gets two more coping lines (photo)
  beam(K, 'cap', at(P2(u0, v0), H), at(P2(u0, v1), H));
  beam(K, 'coping', at(P2(u1, seA), hs), at(P2(u1, v1), hs), 0.36, 0.12);
  beam(K, 'coping', at(P2(uk, v0), H), at(P2(uk, v1), H), 0.2, 0.06, 0.0);
  if (i === 3) for (const t of [1 / 3, 2 / 3]) { const u = u1 - s * t, y = hs + (H - hs) * t; beam(K, 'coping', at(P2(u, seA), y), at(P2(u, v1), y), 0.32, 0.1); }
}

function walls(K) {
  // ---- south block ----
  {                                                                                                                 // south (3rd St side)
    wallR(K, [232.8, -12.1], [T2.x0, -12.0], [0, 1], 0, SBH, { m0: 1.4, m1: 1.2 });
  }
  {                                                                                                                 // east (court side)
    // top-floor ribbon steps: the north part is taller, rising toward the parapet (photo tower-ribbon-windows-autumn)
    const a = [266.25, T2.z0], b = [265.9, -35.5], L = Math.hypot(b[0] - a[0], b[1] - a[1]), uj = L * 0.5, y4 = 4 * FL;
    wallR(K, a, b, [1, 0], 0, SBH, { ground: true, m0: 1.2, m1: 1.6, floors: [0, 1, 2, 3],
      ops: [ribbon(1.2, uj, y4 + RIB[0], y4 + RIB[1]), ribbon(uj + 0.6, L - 1.6, y4 + RIB[0], y4 + 3.3)] });
  }
  wallR(K, [265.9, -35.5], [258.6, -43.6], [S2, -S2], 0, SBH, { ground: true, m0: 1.4, m1: 1.4 });                  // chamfer to the court
  wallR(K, [258.6, -43.6], [250.5, -43.6], [0, -1], EPH, SBH, { m0: 1.4, m1: 1.2 });                                 // north, above the pavilion
  wallR(K, [250.5, -43.6], [250.5, -58], [1, 0], EPH, SBH, { m0: 1.2, m1: 1.2 });                                    // east, above the pavilion
  wallR(K, [232.8, -58], [236, -58], [0, -1], SPH - 0.3, SBH, { rib: false });                                       // north sliver above the spine
  wallR(K, [232.8, -58], [232.8, -12.1], [-1, 0], 0, SBH, { m0: 1.4, m1: 1.4 });                                    // west (Lambertus side)
  K.cap('roof', SB, SBH - 0.02, 0.5); K.band('cap', SB, SBH - 0.05, SBH + 0.08, 0.1);
  // ---- entrance pavilion: brick band with the lettering over a recessed storefront ----
  K.box('brick', BX0, BY0, EP[4][1], BX1, EPH, EP[0][1], { skip: ['bottom', 'nx'] });
  K.cap('soffit', rect(BX0, EP[4][1] + 1.7, BX1, EP[0][1] - 1.7), BY0 - 0.005, 1);
  for (const [z0, z1] of [[EP[4][1], EP[4][1] + 1.7], [EP[0][1] - 1.7, EP[0][1]]]) K.box('brick', BX0, 0, z0, BX1, BY0, z1, { skip: ['bottom', 'top', 'nx'] });
  {
    // interior: real glass (cglass) over the lobby, and the centre door pair standing open outward (lib/knoy-interior.js has the
    // colliders); the panes stay on the 8-bay pitch, the pair fills bays 4-5 (symmetric about the door axis, so K.wall's u flip is moot)
    const za = EP[4][1] + 1.7, zb = EP[0][1] - 1.7, L = zb - za, P = L / 8, dh = 0.72 * BY0;
    const side = (u0, u1) => ({ u0, u1, v0: 0, v1: BY0, depth: 0.04, glass: 'cglass', frame: 'frame', fw: 0.09, mull: [1 / 3, 2 / 3], tran: [0.72] });
    K.wall([BX0, za], [BX0, zb], { y0: 0, y1: BY0, mat: 'frame', normal: [1, 0], ops: [
      side(0, 3 * P), side(5 * P, L),
      { u0: 3 * P, u1: 5 * P, v0: 0, v1: dh, depth: 0.04, glass: null, frame: 'frame', fw: 0.09 },
      { u0: 3 * P, u1: 5 * P, v0: dh, v1: BY0, depth: 0.04, glass: 'cglass', frame: 'frame', fw: 0.09 },
    ] });
    // door pulls on the fixed doors either side
    for (const k of [2, 6]) { const z = za + (L * k) / 8; K.box('pole', BX0 + 0.02, 0.9, z - 0.18, BX0 + 0.08, 1.1, z + 0.18); }
    // the open pair: each leaf hinged at the storefront, swung 90 deg out (east), glass between bronze stiles and rails
    for (const [z0, z1] of [[DZ - P, DZ - P + 0.06], [DZ + P - 0.06, DZ + P]]) {
      const x0 = BX0 + 0.05, x1 = BX0 + 1.05, zm = (z0 + z1) / 2, h = dh - 0.004;
      K.box('frame', x0, 0, z0, x0 + 0.09, h, z1); K.box('frame', x1 - 0.09, 0, z0, x1, h, z1);
      K.box('frame', x0 + 0.09, 0, z0, x1 - 0.09, 0.25, z1); K.box('frame', x0 + 0.09, h - 0.09, z0, x1 - 0.09, h, z1);
      K.b('cglass').q([x0 + 0.09, 0.25, zm], [x1 - 0.09, 0.25, zm], [x1 - 0.09, h - 0.09, zm], [x0 + 0.09, h - 0.09, zm]);
      K.box('pole', x1 - 0.2, 0.85, z0 - 0.05, x1 - 0.16, 1.15, z1 + 0.05);
    }
  }
  K.cap('roof', EP, EPH - 0.02, 0.5);
  beam(K, 'coping', [BX1 - 0.1, EPH, EP[4][1]], [BX1 - 0.1, EPH, EP[0][1]], 0.5, 0.14);
  letters(K, 'KNOY HALL OF TECHNOLOGY', (s) => ({ p: [BX1 + 0.01, 4.35, DZ - s], t: [0, -1], n: [1, 0] }), { h: 0.4, w: 0.3, gap: 0.085, space: 0.32, thick: 0.065, depth: 0.05 });
  // ---- spine (west side towards Lambertus, NW stair bump) ----
  wallR(K, [232.6, -81.0], [232.8, -58], [-1, 0], 0, SPH, { m0: 1.2, m1: 1.4 });
  wallR(K, [236.7, -85.2], [232.6, -81.0], [-S2, -S2], 0, SPH, { m0: 1.0, m1: 1.0 });
  wallR(K, [234.2, -87.7], [236.7, -85.2], [-S2, S2], 0, SPH, { rib: false });
  wallR(K, [235.6, -89.2], [234.2, -87.7], [-S2, -S2], 0, SPH, { rib: false });
  wallR(K, [236.7, -90.3], [235.6, -89.2], [-S2, -S2], 0, SPH, { rib: false });
  wallR(K, [239.2, -87.8], [236.7, -90.3], [-S2, -S2], 0, SPH, { rib: false });
  wallR(K, [246, -80], [239.2, -87.8], [S2, -S2], 8.0, SPH, { rib: false });
  K.cap('roof', SP, SPH - 0.02, 0.5); K.band('cap', SP, SPH - 0.05, SPH + 0.08, 0.1);
  // ---- windowless wedge tower between the south block and the bars ----
  {
    const { x0, x1, z0, z1, yN, yS } = M, Bk = K.b('brick');
    wallR(K, [x0, z0], [x1, z0], [0, -1], 12.2, yN, { rib: false }); // interior: below 12.2 it is hidden behind bars 1-2 (and over the lobby)
    wallR(K, [x0, z1], [x1, z1], [0, 1], SBH - 0.3, yS, { rib: false });
    for (const x of [x0, x1]) {
      wallR(K, [x, z0], [x, z1], [x === x0 ? -1 : 1, 0], x === x1 ? 12.2 : 0, yN, { rib: false }); // interior: the east face's foot is inside bar 1
      Bk.tri([x, yN, z0], [x, yN, z1], [x, yS, z1], [z0, yN], [z1, yN], [z1, yS]);
      beam(K, 'coping', [x, yN, z0], [x, yS, z1]);
    }
    const sl = Math.hypot(z1 - z0, yS - yN);
    K.b('roof').q([x0, yN, z0], [x1, yN, z0], [x1, yS, z1], [x0, yS, z1], 1, 1, [[0, 0], [x1 - x0, 0], [x1 - x0, sl], [0, sl]]);
    beam(K, 'coping', [x0, yN, z0], [x1, yN, z0]); beam(K, 'coping', [x0, yS, z1], [x1, yS, z1]);
  }
  // ---- SE stair tower (windowless, proud of the east face) ----
  {
    const { x0, x1, z0, z1, H } = T2, ring = rect(x0, z0, x1, z1);
    wallR(K, [x0, z1], [x1, z1], [0, 1], 0, H, { rib: false }); wallR(K, [x0, z0], [x0, z1], [-1, 0], SBH - 0.3, H, { rib: false });
    wallR(K, [x1, z0], [x1, z1], [1, 0], 0, H, { rib: false });
    wallR(K, [x0, z0], [266.2, z0], [0, -1], SBH - 0.3, H, { rib: false }); wallR(K, [266.2, z0], [x1, z0], [0, -1], 0, H, { rib: false });
    K.cap('roof', ring, H - 0.02, 0.5); K.band('cap', ring, H - 0.05, H + 0.08, 0.1);
  }
  for (let i = 0; i < BARS.length; i++) bar(K, i);
}

// local stroke font (the kit's has no K/Y)
const GL = {
  A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.22, 0.36, 0.78, 0.36]],
  C: [[1, 0.84, 0.72, 1], [0.72, 1, 0.28, 1], [0.28, 1, 0, 0.76], [0, 0.76, 0, 0.24], [0, 0.24, 0.28, 0], [0.28, 0, 0.72, 0], [0.72, 0, 1, 0.16]],
  E: [[0, 0, 0, 1], [0, 1, 0.92, 1], [0, 0.52, 0.78, 0.52], [0, 0, 0.95, 0]],
  F: [[0, 0, 0, 1], [0, 1, 0.92, 1], [0, 0.52, 0.75, 0.52]],
  G: [[1, 0.84, 0.72, 1], [0.72, 1, 0.28, 1], [0.28, 1, 0, 0.76], [0, 0.76, 0, 0.24], [0, 0.24, 0.28, 0], [0.28, 0, 0.76, 0], [0.76, 0, 1, 0.2], [1, 0.2, 1, 0.48], [1, 0.48, 0.55, 0.48]],
  H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.52, 1, 0.52]],
  K: [[0, 0, 0, 1], [0, 0.42, 0.95, 1], [0.32, 0.62, 1, 0]],
  L: [[0, 1, 0, 0], [0, 0, 0.92, 0]],
  N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]],
  O: [[0.28, 1, 0.72, 1], [0.72, 1, 1, 0.76], [1, 0.76, 1, 0.24], [1, 0.24, 0.72, 0], [0.72, 0, 0.28, 0], [0.28, 0, 0, 0.24], [0, 0.24, 0, 0.76], [0, 0.76, 0.28, 1]],
  T: [[0, 1, 1, 1], [0.5, 0, 0.5, 1]],
  Y: [[0, 1, 0.5, 0.48], [1, 1, 0.5, 0.48], [0.5, 0.48, 0.5, 0]],
};
function letters(K, text, place, { h, w, gap, space, thick, depth }) {
  const B = K.b('letters'), chars = [...text];
  const widths = chars.map((ch) => (ch === ' ' ? space : w));
  let cur = -(widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2;
  chars.forEach((ch, i) => {
    const cw = widths[i], segs = GL[ch];
    if (segs) {
      const { p, t, n } = place(cur + cw / 2);
      const P3 = (lu, lv, ld) => [p[0] + t[0] * lu + n[0] * ld, p[1] + lv, p[2] + t[1] * lu + n[1] * ld];
      for (const [x0, y0, x1, y1] of segs) {
        const u0 = (x0 - 0.5) * cw, v0 = (y0 - 0.5) * h, u1 = (x1 - 0.5) * cw, v1 = (y1 - 0.5) * h;
        const du = u1 - u0, dv = v1 - v0, L = Math.hypot(du, dv); if (L < 1e-4) continue;
        const eu = (du / L) * thick * 0.45, ev = (dv / L) * thick * 0.45, pu = (-dv / L) * thick / 2, pv = (du / L) * thick / 2;
        const a0 = u0 - eu, b0 = v0 - ev, a1 = u1 + eu, b1 = v1 + ev;
        const f = [P3(a0 + pu, b0 + pv, depth), P3(a1 + pu, b1 + pv, depth), P3(a1 - pu, b1 - pv, depth), P3(a0 - pu, b0 - pv, depth)];
        const k = [P3(a0 + pu, b0 + pv, 0), P3(a1 + pu, b1 + pv, 0), P3(a1 - pu, b1 - pv, 0), P3(a0 - pu, b0 - pv, 0)];
        B.q(f[0], f[1], f[2], f[3]);
        for (let j = 0; j < 4; j++) B.q(k[j], k[(j + 1) % 4], f[(j + 1) % 4], f[j]);
      }
    }
    cur += cw + gap;
  });
}

function roofs(K) {
  // solar array on the south block (ortho): tilted panels in rows facing south
  for (let z = -14.5; z > -25; z -= 2.6) for (const [x0, x1] of [[245.5, 253.5], [254.5, 262.0]]) {
    const B = K.b('solar'), y = SBH + 0.35;
    B.q([x0, y, z], [x1, y, z], [x1, y + 0.75, z - 1.5], [x0, y + 0.75, z - 1.5]);
    K.box('mech', x0 + 0.3, SBH, z - 1.5, x0 + 0.4, y + 0.75, z - 1.4); K.box('mech', x1 - 0.4, SBH, z - 1.5, x1 - 0.3, y + 0.75, z - 1.4);
  }
  // mechanical boxes / hatches
  for (const [x0, z0, x1, z1, h] of [[236, -30, 242, -25, 1.6], [236, -42, 240, -36, 2.4], [262, -30, 264.5, -27, 1.2]]) K.box('mech', x0, SBH, z0, x1, SBH + h, z1, { skip: ['bottom'] });
  K.box('mech', 238, SPH, -76, 242, SPH + 1.4, -70, { skip: ['bottom'] });
  // penthouse + flagpole on bar 2
  const b = BARS[1], pr = [P2(119.0, 236), P2(123.0, 236), P2(123.0, 240), P2(119.0, 240)], top = b.H + 3.0;
  for (let i = 0; i < 4; i++) wallR(K, pr[i], pr[(i + 1) % 4], [[-NV[0], -NV[1]], NU, NV, [-NU[0], -NU[1]]][i], b.H - 0.1, top, { rib: false });
  K.cap('roof', pr, top - 0.02, 0.5); K.band('cap', pr, top - 0.05, top + 0.08, 0.1);
  const fp = P2(121.0, 242.5);
  K.cyl('pole', fp[0], fp[1], 0.07, b.H, b.H + 11.5, 8, { r1: 0.045 });
  K.cyl('pole', fp[0], fp[1], 0.12, b.H + 11.5, b.H + 11.7, 8);
  return { flagAt: [fp[0], b.H + 11.3, fp[1]] };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// site: entrance court
function lamp(K, x, z) {
  K.cyl('iron', x, z, 0.21, 0, 0.62, 8, { r1: 0.17 });
  K.cyl('iron', x, z, 0.075, 0.62, 3.7, 8, { caps: false, r1: 0.06 });
  K.cyl('iron', x, z, 0.12, 3.7, 3.86, 8, { r1: 0.2 });
  K.cyl('light', x, z, 0.19, 3.86, 4.44, 8, { caps: false, r1: 0.23 });
  K.cyl('iron', x, z, 0.28, 4.44, 4.66, 8, { r1: 0.06 });
}
// R7: ramped planter (entrance-court-spring): the brick cheek walls, concrete caps, ivy and rail slope down from hA at x0 to hB at x1
function rampPlanter(K, x0, z0, x1, z1, hA, hB, railZ = null) {
  const t = 0.3, h = (x) => hA + ((hB - hA) * (x - x0)) / (x1 - x0), Bk = K.b('brick'), C = K.b('conc');
  const side = (B, z, xa, xb, ya0, yb0, ya1, yb1) => B.q([xa, ya0, z], [xb, yb0, z], [xb, yb1, z], [xa, ya1, z], 1, 1, [[xa, ya0], [xb, yb0], [xb, yb1], [xa, ya1]]);
  side(Bk, z0, x0, x1, 0, 0, hA, hB); side(Bk, z1, x0, x1, 0, 0, hA, hB);
  K.box('brick', x0, 0, z0, x0 + 0.01, hA, z1, { skip: ['bottom', 'top', 'px'] }); K.box('brick', x1 - 0.01, 0, z0, x1, hB, z1, { skip: ['bottom', 'top', 'nx'] });
  // ivy surface just under the caps
  K.b('ivy').q([x0 + t, hA - 0.08, z1 - t], [x1 - t, h(x1 - t) - 0.08, z1 - t], [x1 - t, h(x1 - t) - 0.08, z0 + t], [x0 + t, hA - 0.08, z0 + t], 0.6, 0.6, [[x0 * 0.6, 0], [x1 * 0.6, 0], [x1 * 0.6, (z1 - z0) * 0.6], [x0 * 0.6, (z1 - z0) * 0.6]]);
  // sloped caps on the long walls (top + both faces), flat caps on the ends
  for (const [za, zb] of [[z0 - 0.03, z0 + t + 0.03], [z1 - t - 0.03, z1 + 0.03]]) {
    const xa = x0 - 0.03, xb = x1 + 0.03, ya = h(xa), yb = h(xb);
    C.q([xa, ya + 0.1, zb], [xb, yb + 0.1, zb], [xb, yb + 0.1, za], [xa, ya + 0.1, za], 1, 1);
    side(C, za, xa, xb, ya, yb, ya + 0.1, yb + 0.1); side(C, zb, xa, xb, ya, yb, ya + 0.1, yb + 0.1);
  }
  K.box('conc', x0 - 0.03, hA, z0 - 0.03, x0 + t, hA + 0.1, z1 + 0.03, { skip: ['bottom'] }); K.box('conc', x1 - t, hB, z0 - 0.03, x1 + 0.03, hB + 0.1, z1 + 0.03, { skip: ['bottom'] });
  if (railZ !== null) { // black pipe handrail: posts every 1.6 m, a sloped top rail
    const I = K.b('iron'), xa = x0 + 0.37, xb = x1 - 0.2, ya = h(xa) + 0.95, yb = h(xb) + 0.95, r = 0.03;
    for (let x = x0 + 0.4; x <= x1 - 0.2; x += 1.6) K.box('iron', x - r, h(x) + 0.1, railZ - r, x + r, h(x) + 0.95, railZ + r);
    for (const [dy0, dz0, dy1, dz1] of [[r, -r, r, r], [-r, r, -r, -r], [r, r, -r, r], [-r, -r, r, -r]]) I.q([xa, ya + dy0, railZ + dz0], [xb, yb + dy0, railZ + dz0], [xb, yb + dy1, railZ + dz1], [xa, ya + dy1, railZ + dz1], 1, 1);
  }
  for (let x = x0 + 0.9, k = 0; x < x1 - 0.5; x += 1.3, k++) shrubCluster(K, 'ivyM', x, (z0 + z1) / 2 + ((k % 3) - 1) * 0.8, h(x) - 0.1, 0.7, 0.15, x + z0); // R9: flat ivy mats, not round shrubs
}
// R8: low curved court wall (entrance-court-spring, right of the walk): brick, concrete cap, black pipe rail on top; it leaves the
// south planter's door end and bends away along the lawn. Quadratic curve sampled into straight runs (also the collider runs).
const CW_H = 0.55, CW_T = 0.15;
function courtWallPts() {
  const A = [263.25, -54.7], C = [262.9, -60.5], B = [266.0, -63.6], out = [];
  for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * C[0] + t * t * B[0], u * u * A[1] + 2 * u * t * C[1] + t * t * B[1]]); }
  return out;
}
function segQuad(a, b, t, ext = 0) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz * t, nz = ux * t;
  const a2 = [a[0] - ux * ext, a[1] - uz * ext], b2 = [b[0] + ux * ext, b[1] + uz * ext];
  return [[a2[0] + nx, a2[1] + nz], [b2[0] + nx, b2[1] + nz], [b2[0] - nx, b2[1] - nz], [a2[0] - nx, a2[1] - nz]];
}
function courtWall(K) {
  const P = courtWallPts(), Bk = K.b('brick'), C = K.b('conc'), I = K.b('iron'), ht = CW_H, ct = 0.1, r = 0.03;
  const face = (B, p, q, y0, y1, s0) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); B.q([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], 1, 1, [[s0, y0], [s0 + L, y0], [s0 + L, y1], [s0, y1]]); };
  let s = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const w = segQuad(P[i], P[i + 1], CW_T, 0.08), c = segQuad(P[i], P[i + 1], CW_T + 0.04, 0.1), L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
    face(Bk, w[0], w[1], 0, ht, s); face(Bk, w[2], w[3], 0, ht, s);
    C.q([c[0][0], ht + ct, c[0][1]], [c[1][0], ht + ct, c[1][1]], [c[2][0], ht + ct, c[2][1]], [c[3][0], ht + ct, c[3][1]], 1, 1);
    face(C, c[0], c[1], ht, ht + ct, s); face(C, c[2], c[3], ht, ht + ct, s);
    // rail: posts at the run starts, a square top tube along each run
    const a = P[i], b = P[i + 1], y = ht + ct + 0.85;
    K.box('iron', a[0] - r, ht + ct, a[1] - r, a[0] + r, y, a[1] + r);
    for (const [dy0, dn0, dy1, dn1] of [[r, -r, r, r], [-r, r, -r, -r], [r, r, -r, r], [-r, -r, r, -r]]) {
      const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
      I.q([a[0] + n[0] * dn0, y + dy0, a[1] + n[1] * dn0], [b[0] + n[0] * dn0, y + dy0, b[1] + n[1] * dn0], [b[0] + n[0] * dn1, y + dy1, b[1] + n[1] * dn1], [a[0] + n[0] * dn1, y + dy1, a[1] + n[1] * dn1], 1, 1);
    }
    s += L;
  }
  const e = P[P.length - 1]; K.box('iron', e[0] - r, ht + ct, e[1] - r, e[0] + r, ht + ct + 0.85, e[1] + r);
  // end faces
  for (const [p, q] of [[P[0], P[1]], [P[P.length - 1], P[P.length - 2]]]) { const w = segQuad(p, q, CW_T, 0.08); face(Bk, w[3], w[0], 0, ht, 0); }
}
function courtWallSolids() {
  const P = courtWallPts(), out = [];
  for (let i = 0; i < P.length - 1; i++) out.push({ poly: segQuad(P[i], P[i + 1], CW_T + 0.04, 0.08), baseY: 0, topY: CW_H + 0.1, surface: 'concrete' });
  return out;
}
function jmaple(K, x, z, r = 1.3, hh = 2.1, seed = 1) {
  // low, wide, layered dome on a short forked trunk (entrance-stepped-facade), not a cone
  K.cyl('bark', x, z, 0.08, 0, 0.9, 6, { caps: false, r1: 0.05 });
  for (let k = 0; k < 5; k++) {
    const a = seed * 1.7 + k * 1.2566, d = k === 0 ? 0 : r * 0.55;
    shrubCluster(K, 'jmaple', x + Math.cos(a) * d, z + Math.sin(a) * d, k === 0 ? 0.9 : 0.55 + (k % 2) * 0.25, r * (k === 0 ? 0.8 : 0.6), hh * (k === 0 ? 0.6 : 0.42), seed + k);
  }
}
function site(K) {
  const B0 = 0.03;
  // court paving under the band + forecourt, the long walk to the east
  K.cap('walk', rect(BX0 + 0.02, EP[4][1], 263.0, EP[0][1]), B0, 0.5);
  K.cap('walk', rect(263.0, -51.2, 280.0, -47.6), B0, 0.5);
  // R9: dense ivy groundcover both sides of the walk out to the lamps (photo: ivy beds, no lawn)
  K.cap('ivy', rect(263.0, -60.0, 278.6, -51.2), 0.02, 0.6);
  K.cap('ivy', rect(263.0, -47.6, 278.6, -41.0), 0.02, 0.6);
  // raised planters lining the walk (photo entrance-court-spring): R7 one ramped planter per side, highest at the door, sloping down
  // eastwards with the walk (were stepped boxes); collider footprints and heights unchanged
  rampPlanter(K, 263.2, -54.6, 274.2, -51.25, 0.95, 0.5, -51.45);
  rampPlanter(K, 264.6, -47.55, 274.2, -44.4, 0.95, 0.45, -47.35);
  courtWall(K);
  // concrete block benches + round flower planters at the storefront
  K.box('conc', 261.0, 0, -54.2, 262.6, 0.48, -53.0, { skip: ['bottom'] }); K.box('conc', 261.0, 0, -45.7, 262.6, 0.48, -44.5, { skip: ['bottom'] });
  for (const z of [-52.3, -46.4]) { K.cyl('conc', 260.4, z, 0.55, 0, 0.55, 12, { r1: 0.62 }); shrubCluster(K, 'flowers', 260.4, z, 0.5, 0.42, 0.3, z); }
  // Japanese maples, foundation shrubs along the storefront ends
  jmaple(K, 262.0, -55.6, 1.3, 2.1, 3); jmaple(K, 261.6, -43.2, 1.25, 2.0, 5); jmaple(K, 272.4, -56.4, 1.1, 1.8, 7); jmaple(K, 265.6, -43.0, 1.0, 1.6, 9);
  for (const [x, z, r] of [[259.6, -56.6, 0.7], [259.6, -42.4, 0.7]]) shrubCluster(K, 'shrub', x, z, 0.02, r, r * 1.2, x + z); // R9: round shrubs in the court beds dropped (ivy)
  // ivy foundation beds along the chamfer/east face, and the south face
  K.cap('ivy', rect(266.3, -35.3, 270.4, T2.z0 - 0.2), 0.02, 0.6);
  K.cap('ivy', [[265.9, -35.5], [258.6, -43.6], [259.7, -44.7], [267.0, -36.6]], 0.021, 0.6);
  K.cap('ivy', rect(233.0, -12.0, T2.x0, -10.4), 0.02, 0.6);
  for (const [x, z] of [[265.2, -58.4], [269.0, -62.6], [262.0, -66.0], [256.0, -70.5]]) shrubCluster(K, 'shrub2', x, z, 0.02, 0.9, 1.1, x * 0.7 + z);
  for (const [x, z] of [[277.4, -52.8], [277.4, -45.8], [266.8, -40.0], [271.2, -9.6]]) lamp(K, x, z);
  // walk round the SE stair tower (tower-ribbon-windows-autumn): round flower planters and a block bench by the tower foot
  for (const [x, z] of [[269.6, -10.4], [272.8, -8.6], [275.6, -8.2]]) { K.cyl('conc', x, z, 0.5, 0, 0.5, 12, { r1: 0.58 }); shrubCluster(K, 'flowers', x, z, 0.46, 0.4, 0.3, x); }
  K.box('conc', 277.6, 0, -9.2, 279.4, 0.46, -8.4, { skip: ['bottom'] });
  // Grant St / Northwestern Ave corner: Purdue monument sign (brick pier + limestone panel), photo distant-street-monument
  {
    const x = 304.8, z = -63.0;
    K.box('brick', x - 0.45, 0, z - 2.6, x + 0.45, 1.9, z + 2.6, { skip: ['bottom'] });
    K.box('coping', x - 0.55, 1.9, z - 2.7, x + 0.55, 2.05, z + 2.7, { skip: ['bottom'] });
    K.box('sign', x + 0.45, 0.45, z - 1.6, x + 0.5, 1.7, z + 1.6, { skip: ['bottom', 'top', 'nx'] });
    shrubCluster(K, 'shrub', x - 1.2, z - 2.0, 0.02, 0.8, 0.9, 4); shrubCluster(K, 'shrub2', x - 1.2, z + 2.0, 0.02, 0.8, 0.9, 5);
  }
  // low black iron fence along the Grant St lawn edge (photos distant-street-flag, distant-snow-lawn), gap at the sign and the walk
  for (const [za, zb] of [[-104.0, -66.5], [-59.5, -53.0], [-45.5, -16.0]]) {
    const xf = 302.6, n = Math.max(1, Math.round((zb - za) / 2.4)), dz = (zb - za) / n;
    for (let k = 0; k <= n; k++) { const z = za + k * dz; K.box('iron', xf - 0.04, 0, z - 0.04, xf + 0.04, 1.1, z + 0.04, { skip: ['bottom'] }); }
    for (const y of [0.25, 0.62, 0.98]) K.box('iron', xf - 0.02, y, za, xf + 0.02, y + 0.05, zb, { skip: ['bottom'] }); // R7: three rails
  }
}

function nearKit(Mt) { const K = new Kit(Mt); walls(K); const r = roofs(K); site(K); return { K, flagAt: r.flagAt }; }

function farKit(Mt) {
  const K = new Kit(Mt);
  const fw = (a, b, n, y0, y1, mat = 'farB') => K.wall(a, b, { y0, y1, mat, su: 1 / 4, sv: 1 / FL, normal: n });
  // south block + pavilion + spine as prisms
  const ringFar = (ring, y1, y0f = () => 0, mat = 'farB') => { for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; fw(a, b, [a[1] - b[1], b[0] - a[0]], y0f(i), y1, mat); } K.cap('roof', ring, y1, 0.25); };
  ringFar(SB, SBH, (i) => (i === 3 || i === 4 ? EPH : 0));
  ringFar(EP, EPH, () => 0, 'farP');
  ringFar(SP, SPH);
  {
    const { x0, x1, z0, z1, yN, yS } = M, Bk = K.b('farP');
    K.ringWalls('farP', [[x1, z0], [x0, z0], [x0, z1], [x1, z1]], 0, yN, 0.25);
    for (const x of [x0, x1]) Bk.tri([x, yN, z0], [x, yN, z1], [x, yS, z1], [0, 0], [0, 0], [0, 0]);
    Bk.q([x0, yN, z1], [x1, yN, z1], [x1, yS, z1], [x0, yS, z1]);
    K.b('roof').q([x0, yN, z0], [x1, yN, z0], [x1, yS, z1], [x0, yS, z1]);
  }
  K.prism('farP', rect(T2.x0, T2.z0, T2.x1, T2.z1), 0, T2.H, { top: 'roof', s: 0.25 });
  for (const b of BARS) {
    const { u0, u1, v0, v1, H, hs, s } = b, uk = u1 - s;
    fw(P2(u0, v0), P2(u0, v1), [-NU[0], -NU[1]], 0, H); fw(P2(u1, v0), P2(u1, v1), NU, 0, hs);
    for (const [v, n] of [[v1, NV], [v0, [-NV[0], -NV[1]]]]) {
      fw(P2(u0, v), P2(u1, v), n, 0, hs); fw(P2(u0, v), P2(uk, v), n, hs, H, 'farP');
      K.b('farP').tri(at(P2(uk, v), hs), at(P2(u1, v), hs), at(P2(uk, v), H), [0, 0], [0, 0], [0, 0]);
    }
    K.cap('roof', [P2(u0, v0), P2(uk, v0), P2(uk, v1), P2(u0, v1)], H, 0.25);
    K.b('farP').q(at(P2(u1, v0), hs), at(P2(u1, v1), hs), at(P2(uk, v1), H), at(P2(uk, v0), H), 0.25, 0.25);
  }
  return K;
}

function solids() {
  const out = [
    { poly: SB, baseY: 0, topY: SBH + 0.12, surface: 'concrete' },
    { poly: EP, baseY: 0, topY: EPH, surface: 'concrete' },
    { poly: SP, baseY: 0, topY: SPH + 0.12, surface: 'concrete' },
    { poly: rect(M.x0, M.z0, M.x1, M.z1), baseY: 0, topY: M.yS, surface: 'concrete' },
    { poly: rect(T2.x0, T2.z0, T2.x1, T2.z1), baseY: 0, topY: T2.H + 0.12, surface: 'concrete' },
    { poly: rect(263.2, -54.6, 274.2, -51.25), baseY: 0, topY: 0.95, surface: 'concrete' },
    { poly: rect(264.6, -47.55, 274.2, -44.4), baseY: 0, topY: 0.95, surface: 'concrete' },
    { poly: rect(304.35, -65.6, 305.25, -60.4), baseY: 0, topY: 2.05, surface: 'concrete' },
  ];
  for (const b of BARS) {
    const uk = b.u1 - b.s;
    out.push({ poly: [P2(b.u0, b.v0), P2(uk, b.v0), P2(uk, b.v1), P2(b.u0, b.v1)], baseY: 0, topY: b.H + 0.12, surface: 'concrete' });
    out.push({ poly: [P2(uk, b.v0), P2(b.u1, b.v0), P2(b.u1, b.v1), P2(uk, b.v1)], baseY: 0, topY: (b.H + b.hs) / 2, surface: 'concrete' });
  }
  return out;
}

export async function build(G = {}, zone) {
  void G; void zone;
  const Mt = mats();
  const I = knoyInterior({ glass: Mt.cglass }), cut = knoyCut(solids()); // interior: the entrance sequence; massing hollowed round it
  const { K: nearK, flagAt } = nearKit(Mt), farK = farKit(Mt);
  packPlain(nearK, farK, /walk|ivy|conc/);
  const near = nearK.group(ID + '-near'), far = farK.group(ID + '-far');
  for (const m of near.children) { m.castShadow = !/walk|ivy|conc/.test(m.name); m.receiveShadow = true; }
  for (const m of far.children) m.receiveShadow = true;
  // US flag on the bar-2 penthouse pole (distant-street-flag, entrance-court-flag)
  if (hasDOM) {
    const fl = new Mesh(new PlaneGeometry(2.6, 1.4, 4, 1), flat(0xffffff, { roughness: 0.8 }));
    fl.material.map = flagTex(); fl.material.side = DoubleSide;
    const p = fl.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 1.3) * 2.2) * 0.12 * (p.getX(i) + 1.3) / 2.6);
    fl.geometry.computeVertexNormals();
    fl.position.set(flagAt[0] + 1.32 * NV[0], flagAt[1] - 0.7, flagAt[2] + 1.32 * NV[1]); fl.rotation.y = Math.atan2(-NV[1], NV[0]);
    fl.name = ID + ':flag'; near.add(fl);
  }
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const treePts = [
    [267.2, -40.4, 'spruce', 1.05],                                                     // big pine south of the walk (entrance-court-spring)
    [266.6, -54.2, 'pear', 0.55], [271.0, -53.4, 'pear', 0.5], [276.6, -55.6, 'pear', 0.55], // dogwoods / redbuds north of the walk
    [272.0, -44.0, 'pear', 0.5],
    [288.0, -35.0, 'maple', 0.8], [283.0, -60.0, 'linden', 0.8], [283.0, -17.0, 'oak', 0.95], [281.0, -3.0, 'maple', 0.8],
    [269.6, -22.6, 'spruce', 0.95], [270.0, -26.6, 'spruce', 1.15], [269.4, -30.4, 'spruce', 1.0], [270.2, -34.0, 'spruce', 1.1], // spruces
    [268.6, -37.4, 'spruce', 0.9],                                                        // hugging the east face (photo: 4-5 tall spruces)
    [274.0, -73.0, 'linden', 0.75], [266.0, -88.5, 'maple', 0.7],                      // Northwestern Ave side
  ];
  // R5: the spruces are proper stacked-cone conifers (the shared walk-tree spruce read as flat teal sheets against the east face)
  const DG = ['#2a4324', '#30492a', '#263d22'], darkPal = { late: DG, summer: DG, spring: DG, autumn: DG, winter: DG };
  const walkPts = treePts.filter((t) => t[2] !== 'spruce').map(([x, z, sp, scale]) => ({ x, z, y: 0, sp, scale }));
  // R7: ~15 % narrower, uneven heights and a slight lean so the group is not a row of identical cones
  const firSolidPts = treePts.filter((t) => t[2] === 'spruce').map(([x, z, , s]) => ({ x, z, y: 0, h: 13.5 * s, r: 2.7 * s })); // collider sizes as R6
  const firPts = treePts.filter((t) => t[2] === 'spruce').map(([x, z, , s], i) => {
    const j = (k) => { const v = Math.sin((x * 12.9898 + z * 78.233 + k * 37.719) * 0.5) * 43758.5453; return v - Math.floor(v); };
    return { x, z, y: 0, h: 13.5 * s * (0.82 + j(1) * 0.32) * (i === 2 || i === 4 ? 1.12 : 1), r: 2.3 * s * (0.9 + j(2) * 0.2), lean: 0.015 + j(3) * 0.045, seed: i * 5.17 + 3 }; // R9: two reach the 3rd ribbon band
  });
  // R9: a second, staggered row behind / between the east-face spruces so the group reads as a dense overlapping cluster
  // (tower-ribbon-windows-autumn), not an even row; their trunk colliders are appended last
  const firPts2Raw = [[272.6, -24.4, 0.8], [273.2, -28.6, 0.9], [272.8, -32.2, 0.78], [272.0, -36.0, 0.72], [271.4, -20.8, 0.7]];
  const firSolidPts2 = firPts2Raw.map(([x, z, s]) => ({ x, z, y: 0, h: 13.5 * s, r: 2.7 * s }));
  const firPts2 = firPts2Raw.map(([x, z, s], i) => {
    const j = (k) => { const v = Math.sin((x * 12.9898 + z * 78.233 + k * 37.719) * 0.5) * 43758.5453; return v - Math.floor(v); };
    return { x, z, y: 0, h: 13.5 * s * (0.85 + j(1) * 0.3), r: 2.3 * s * (0.9 + j(2) * 0.2), lean: 0.015 + j(3) * 0.045, seed: i * 7.31 + 41 };
  });
  const trees = buildWalkTrees({
    trees: walkPts,
    species: { pear: { pal: darkPal } }, // the small court trees: dark green like the photo, not lime
  });
  // court trees seen against the sun read near-black on their shaded side; trunks lifted from black sticks to grey-brown
  liftLeaves(trees, { gain: 1.6, through: 0.02, wood: { gain: 1.8, tint: 1.6 } });
  group.add(trees);
  const firs = conifers([...firPts, ...firPts2], { dark: 0x1b3226, light: 0x46695a }); // R9: darker blue-green
  group.add(firs); // ~170 tris each, 2 draws, kept at all distances (the far LOD has no trees of its own)
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.position.set(C[0], 0, C[1]);
  pump.onBeforeRender = (r, sc, camera) => { if (camera.isPerspectiveCamera) trees.update?.(camera); };
  group.add(pump);
  const stats = { tris: near.userData.tris + firs.userData.tris, draws: near.userData.draws + 2, trisFar: far.userData.tris + firs.userData.tris, drawsFar: far.userData.draws + 2, trees: treePts.length };
  group.userData.stats = stats;
  const vx = 292.0, vz = -49.4;
  const outer = [...walkTreeSolids(walkPts), ...coniferSolids(firSolidPts), ...courtWallSolids(), ...coniferSolids(firSolidPts2)]; // uncut trunks + court walls
  return {
    id: ID,
    replaces: ['way/117146487'],
    footprints: [FP],
    clear: [offsetRing(FP, 2.0), rect(258.5, -57.5, 280.5, -42.5)],
    noGrass: [rect(BX0 - 0.2, EP[4][1], 263.2, EP[0][1]), rect(262.8, -51.4, 280.4, -47.4), rect(262.8, -60.2, 278.8, -51.2), rect(262.8, -47.6, 278.8, -40.8)], // court walk + R9 ivy beds: keep the grass tufts off
    group,
    solids: [...cut.solids, ...outer, ...cut.extra, ...I.solids], // trunk colliders appended (R6; R7 keeps the R6 trunk sizes); R8 court wall runs appended; R9 second-row fir trunks appended
    view: { x: vx, z: vz, yaw: Math.atan2(-(258.7 - vx), -(DZ - vz)) },
    stats,
    // interior (lib/knoy-interior.js): colliders, nav and lights now, meshes on approach. covers = the uncut solids, so the
    // hollowed lobby still culls grass, trees and massing exactly as before the interior
    boxes: I.boxes, interiorBoxes: I.interiorBoxes, hazeBoxes: I.hazeBoxes, navOpen: I.navOpen, lights: I.lights,
    interior: I.interior, interiorFog: I.interiorFog, covers: [...solids(), ...outer].map((s) => s.poly),
    update() { I.update(); },
  };
}
void inPoly;
