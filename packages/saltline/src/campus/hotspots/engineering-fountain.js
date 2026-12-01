// Engineering Fountain — "Class of 1939 Water Sculpture" (Robert Youngman, 1989, 38 ft), Purdue Mall, generated in code.
// build(G, zone) -> { id, group, solids, update, stats }. Self-contained (no G.mats); near LOD + a < 5k-tri far LOD swapped at FAR m.
//
// Measurements (docs/hifi/g1-core-engineering-fountain.md; Google 3D-tiles mesh height/colour rasters + 11 Commons photos):
//   centre (23.83, -150.88); four arms in an X at 50.8 / 139.3 / 230.8 / 319.3 deg (atan2(dz, dx)).
//   arm profile (height vs radius): inner vertical face r 1.7, top 11.6 m (real; mesh 11.1) to r ~2.6, concave sweep
//   7.4 @ 3.2, 5.5 @ 4.0, 3.2 @ 5.2, 2.6 @ 6.4, 2.0 @ 7.6, 1.7 @ 8.4, 1.35 @ 10, outer vertical end r 11.4 (h 1.3).
//   each tall blade = two slabs side by side, the second one lower and stepped outward (photos); arm ~1.1 m wide.
//   bench ring: straight precast benches centred r 9.15, top 0.77 m, on two legs, square relief tiles on the faces,
//   gaps at the walk axes 12 / 90 / 192 / 270 deg. Floor inside the ring flush with the plaza; stainless grating
//   r < 3.6 around a stainless cylinder (dia 0.9, 2.4 m) with the main jet (~9 m).
//   plaza r 15.8, 8 walks 5.6 m wide at 12, 51, 90, 141, 192, 231, 270, 321 deg; lawn sectors r 15.8 -> 27.5 with
//   rounded inner corners; yellow-green hedge r 27.5; mulch bed with begonias + small trees r 27.8 -> 31.2;
//   ring walk to r 32.8; stone plinths with bronze lattice domes at the walk mouths.
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NormalBlending, Object3D,
  Points, RepeatWrapping, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Buf, fillPoly, ribbon, rng, std, tex } from './lib/common.js';

const ID = 'engineering-fountain';
const C = [23.83, -150.88];
const FAR = 250;
const D2R = Math.PI / 180;
const ARMS = [50.8, 139.3, 230.8, 319.3];
const WALKS = [12, 51, 90, 141, 192, 231, 270, 321];
const GAPS = [12, 90, 192, 270];
const R_PLAZA = 15.8, R_LAWN = 27.5, R_BED0 = 27.8, R_BED1 = 31.2, R_RING = 32.8, WALK_HW = 2.8;
const AW = 0.55; // half-width of an arm (two slabs of 0.55 m)
const R_IN = 1.7, R_IN_B = 2.2, R_OPEN0 = 5.2, R_OPEN1 = 10.6, R_OUT = 11.4, Y_BASE = 0.4;

// ---------------- arm profile: monotone cubic through the measured points ----------------
// Slender blade (polish round, photos): sharp point at the inner edge, top cut at an angle down to r 2.25, then a steep
// concave flank that only flares out below ~4 m into the long low sweep.
const R_CUT = 2.25, H_TOP = 11.6, H_CUT = 10.4;
const PROF = [[R_CUT, H_CUT], [2.4, 9.5], [2.6, 8.2], [2.85, 6.95], [3.15, 5.8], [3.5, 4.8], [3.9, 4.0], [4.4, 3.38], [5.0, 2.98], [5.6, 2.72],
  [6.4, 2.5], [7.0, 2.32], [7.6, 2.1], [8.4, 1.8], [9.2, 1.58], [10.0, 1.43], [10.7, 1.34], [11.4, 1.3]];
const monotone = (P) => {
  const n = P.length, dx = [], m = [], t = new Array(n);
  for (let i = 0; i < n - 1; i++) { dx[i] = P[i + 1][0] - P[i][0]; m[i] = (P[i + 1][1] - P[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  return (x) => {
    if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1];
    let i = 0; while (x > P[i + 1][0]) i++;
    const h = dx[i], s = (x - P[i][0]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * P[i][1] + (s3 - 2 * s2 + s) * h * t[i] + (-2 * s3 + 3 * s2) * P[i + 1][1] + (s3 - s2) * h * t[i + 1];
  };
};
const MONO = monotone(PROF);
const BASE = (r) => (r <= R_CUT ? H_TOP - ((Math.max(r, R_IN) - R_IN) / (R_CUT - R_IN)) * (H_TOP - H_CUT) : MONO(r));
// per-arm variation (photos: the four blades differ in height; the two opposite arms at 50.8 / 230.8 deg end in a tower
// cut off vertically plus a detached low concave wing: left in the tour photo, right in the Herzog photo).
// k scales the blade above 3 m, d = how much lower the second (outer-stepped) slab's point sits.
const ARM_CFG = { 50.8: { k: 0.86, d: 1.45, detached: true }, 139.3: { k: 0.8, d: 1.15 }, 230.8: { k: 0.93, d: 1.7, detached: true }, 319.3: { k: 1, d: 1.3 } };
const R_TCUT = 4.6, R_W0 = 5.7, R_WOPEN = 6.3, H_W0 = 3.7; // detached arm: tower ends at R_TCUT, wing from R_W0
function armProfiles({ k, d, detached }) {
  const PA = (r) => { const b = BASE(r); return b > 3 ? 3 + (b - 3) * k : b; };
  // second slab: same shape stepped 0.5 m outward and d lower at the point, merging into slab A below ~4.6 m
  const PB = (r) => Math.max(PA(r - 0.5) - d, PA(r) - d * Math.max(0, Math.min(1, (4.6 - r) / 2.0)));
  // detached wing: concave, rising from the outer end to a vertical cut H_W0 at R_W0
  const PW = (r) => PA(r) + (H_W0 - PA(R_W0)) * Math.pow(Math.max(0, (R_OUT - r) / (R_OUT - R_W0)), 2.2);
  const HS = detached ? PW : PA; // sweep height
  // underside of the solid sweep band over the openwork (wavy edge, photos)
  const YO = (r) => Math.max(Y_BASE + 0.25, Math.min(HS(r) - 0.48 - 0.1 * Math.sin((r - R_OPEN0) * 2.3), 2.0));
  return { PA, PB, HS, YO, rTower: detached ? R_TCUT : R_OPEN0, rW0: detached ? R_W0 : R_OPEN0, rO0: detached ? R_WOPEN : R_OPEN0 };
}
// r samples: dense over the shoulder
const samples = (r0, r1) => { const out = []; for (let r = r0; r < r1 - 1e-6;) { out.push(r); r += r < 4.6 ? 0.1 : 0.25; } out.push(r1); return out; };

// ---------------- frames + quads ----------------
const frame = (deg) => { const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return { c, s, P: (r, sv, y) => [C[0] + r * c - sv * s, y, C[1] + r * s + sv * c], R: [c, 0, s], S: [-s, 0, c] }; };
const neg = (v) => v.map((x) => -x);
function Q(b, a, bb, c, d, uvs, want) {
  if (want) {
    const e1 = [bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0) { [bb, d] = [d, bb]; if (uvs) uvs = [uvs[0], uvs[3], uvs[2], uvs[1]]; }
  }
  b.q(a, bb, c, d, 1, 1, uvs);
}
// oriented box: centre (x, z), unit axis (ux, uz) for length L, depth D across, y0..y1; uv = metres
function obox(b, x, z, ux, uz, L, D, y0, y1, { bottom = false, top = true } = {}) {
  const vx = -uz, vz = ux, hl = L / 2, hd = D / 2;
  const p = (l, d, y) => [x + ux * l + vx * d, y, z + uz * l + vz * d];
  const sides = [[[-hl, -hd], [hl, -hd], [0, 0, -1]], [[hl, -hd], [hl, hd], [1, 0, 0]], [[hl, hd], [-hl, hd], [0, 0, 1]], [[-hl, hd], [-hl, -hd], [-1, 0, 0]]];
  for (const [[l0, d0], [l1, d1], [nl, , nd]] of sides) {
    const w = Math.hypot(l1 - l0, d1 - d0), want = [ux * nl + vx * nd, 0, uz * nl + vz * nd];
    Q(b, p(l0, d0, y0), p(l1, d1, y0), p(l1, d1, y1), p(l0, d0, y1), [[0, y0], [w, y0], [w, y1], [0, y1]], want);
  }
  const uvt = (l, d) => [l, d];
  if (top) Q(b, p(-hl, -hd, y1), p(hl, -hd, y1), p(hl, hd, y1), p(-hl, hd, y1), [uvt(-hl, -hd), uvt(hl, -hd), uvt(hl, hd), uvt(-hl, hd)], [0, 1, 0]);
  if (bottom) Q(b, p(-hl, -hd, y0), p(hl, -hd, y0), p(hl, hd, y0), p(-hl, hd, y0), null, [0, -1, 0]);
}
const circle = (r, n = 64, cx = C[0], cz = C[1]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
const polar = (r, deg) => [C[0] + r * Math.cos(deg * D2R), C[1] + r * Math.sin(deg * D2R)];

// ---------------- canvas textures (drawn in code: no photo source exists for these motifs) ----------------
const hasDoc = typeof document !== 'undefined';
function canvas(w, h, draw, { srgb = true, rep = true } = {}) {
  if (!hasDoc) return null;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new CanvasTexture(cv); if (srgb) t.colorSpace = SRGBColorSpace; if (rep) t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t;
}
// incised lattice relief of the lower blade faces (white = proud, dark = groove); used as aoMap + bumpMap. 1024 px = 3 m.
function reliefTexture() {
  return canvas(1024, 1024, (g, S) => {
    const R = rng(1939); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
    const px = S / 3; // px per metre
    g.lineCap = 'square';
    // diagonal lattice (two directions), 0.3 m pitch, grooves 2 cm
    g.strokeStyle = '#5a5a5a'; g.lineWidth = 0.022 * px;
    for (let k = -12; k <= 24; k++) {
      const o = k * 0.3 * px;
      g.beginPath(); g.moveTo(o, 0); g.lineTo(o + S, S); g.stroke();
      g.beginPath(); g.moveTo(o, S); g.lineTo(o + S, 0); g.stroke();
    }
    // raised square bosses at some lattice nodes (outlined)
    for (let i = 0; i < 70; i++) {
      const cx = Math.round(R() * 20) * 0.15 * px, cy = Math.round(R() * 20) * 0.15 * px, h = (0.05 + R() * 0.07) * px;
      g.fillStyle = '#fff'; g.fillRect(cx - h, cy - h, 2 * h, 2 * h); g.strokeStyle = '#444'; g.lineWidth = 0.015 * px; g.strokeRect(cx - h, cy - h, 2 * h, 2 * h);
      g.fillStyle = '#9a9a9a'; g.fillRect(cx - h * 0.35, cy - h * 0.35, h * 0.7, h * 0.7);
    }
    // vertical "ladder" bands (engineering motifs: bars with rungs)
    for (const x0 of [0.35, 1.55, 2.4]) {
      const x = x0 * px, w = 0.16 * px; g.fillStyle = '#fff'; g.fillRect(x, 0, w, S);
      g.strokeStyle = '#3e3e3e'; g.lineWidth = 0.02 * px; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.moveTo(x + w, 0); g.lineTo(x + w, S); g.stroke();
      for (let y = 0; y < S; y += 0.22 * px) { g.fillStyle = '#6a6a6a'; g.fillRect(x + w * 0.2, y, w * 0.6, 0.05 * px); }
    }
    // a few meandering circuit lines
    g.strokeStyle = '#505050'; g.lineWidth = 0.018 * px;
    for (let i = 0; i < 5; i++) { let x = R() * S, y = R() * S; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 8; j++) { if (j % 2) x += (R() - 0.5) * 0.8 * px; else y += (R() - 0.3) * 0.6 * px; g.lineTo(x, y); } g.stroke(); }
  }, { srgb: false });
}
// bench tiles atlas: 4 square relief tiles (0.13 m) side by side
function tileTexture() {
  return canvas(512, 128, (g) => {
    for (let k = 0; k < 4; k++) {
      const x = k * 128; g.fillStyle = '#8f877b'; g.fillRect(x, 0, 128, 128); g.fillStyle = '#c9c1b3'; g.fillRect(x + 10, 10, 108, 108);
      g.fillStyle = '#7a7266'; g.strokeStyle = '#6c6458'; g.lineWidth = 8;
      if (k === 0) { g.fillRect(x + 28, 28, 72, 72); g.fillStyle = '#c9c1b3'; g.fillRect(x + 46, 46, 36, 36); }
      if (k === 1) { for (const [a, b] of [[30, 30], [70, 30], [30, 70], [70, 70]]) g.fillRect(x + a, b, 28, 28); }
      if (k === 2) { g.beginPath(); g.moveTo(x + 24, 104); g.lineTo(x + 104, 24); g.moveTo(x + 24, 64); g.lineTo(x + 64, 24); g.moveTo(x + 64, 104); g.lineTo(x + 104, 64); g.stroke(); }
      if (k === 3) { g.fillRect(x + 56, 20, 16, 88); g.fillRect(x + 20, 56, 88, 16); }
    }
  });
}
function gratingTexture() {
  return canvas(256, 256, (g, S) => { g.fillStyle = '#4a4c4c'; g.fillRect(0, 0, S, S); g.fillStyle = '#c4c7c7'; for (let i = 0; i < 16; i++) g.fillRect(i * 16, 0, 9, S); g.fillStyle = '#a9adad'; for (let j = 0; j < 4; j++) g.fillRect(0, j * 64, S, 8); });
}
// falling/rising water streaks (alpha in all channels)
function streakTexture(seed) {
  return canvas(256, 512, (g, W, H) => {
    const R = rng(seed); g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) {
      const x = R() * W, y = R() * H, w = 1 + R() * 5, h = 20 + R() * 160, a = 0.25 + R() * 0.75;
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(x, y, w, h); if (y + h > H) g.fillRect(x, y - H, w, h);
    }
  }, { srgb: false });
}
function begoniaTexture() {
  return canvas(256, 256, (g, S) => {
    const R = rng(7); g.fillStyle = '#2c4420'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) { g.fillStyle = ['#3d5a2a', '#4a6b30', '#26391b'][i % 3]; g.beginPath(); g.arc(R() * S, R() * S, 3 + R() * 5, 0, 7); g.fill(); }
    for (let i = 0; i < 1400; i++) { g.fillStyle = ['#e0457a', '#f2689a', '#c8285c', '#ff86b0'][i % 4]; g.beginPath(); g.arc(R() * S, R() * S, 1.6 + R() * 2.6, 0, 7); g.fill(); }
  });
}
function leafTexture() {
  return canvas(256, 256, (g, S) => { const R = rng(5); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, S, S); for (let i = 0; i < 2600; i++) { const v = 90 + R() * 165 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(R() * S, R() * S, 2 + R() * 4, 0, 7); g.fill(); } });
}
function latticeTexture() {
  return canvas(256, 128, (g, W, H) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 7; for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, H); g.stroke(); } for (let j = 0; j <= 8; j++) { g.beginPath(); g.moveTo(0, j * 16); g.lineTo(W, j * 16); g.stroke(); } }, { srgb: false });
}

// lawn sector polygon between two walk axes (deg), with rounded inner corners
function lawnSector(w0, w1) {
  const u0 = [Math.cos(w0 * D2R), Math.sin(w0 * D2R)], n0 = [-u0[1], u0[0]];
  const u1 = [Math.cos(w1 * D2R), Math.sin(w1 * D2R)], n1 = [u1[1], -u1[0]];
  const onLine = (u, n, R) => { const t = Math.sqrt(R * R - WALK_HW * WALK_HW); return [u[0] * t + n[0] * WALK_HW, u[1] * t + n[1] * WALK_HW]; };
  const ang = (p) => Math.atan2(p[1], p[0]);
  const arc = (R, a0, a1, n) => { while (a1 < a0) a1 += Math.PI * 2; return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [Math.cos(a) * R, Math.sin(a) * R]; }); };
  const A0 = onLine(u0, n0, R_PLAZA), A1 = onLine(u0, n0, R_LAWN), B1 = onLine(u1, n1, R_LAWN), B0 = onLine(u1, n1, R_PLAZA);
  const fillet = (corner, pIn, pOut, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; return [a * pIn[0] + b * corner[0] + c * pOut[0], a * pIn[1] + b * corner[1] + c * pOut[1]]; });
  const towards = (p, q, d) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) * d) / L, p[1] + ((q[1] - p[1]) * d) / L]; };
  let span = ang(B0) - ang(A0); while (span < 0) span += Math.PI * 2;
  const RC = Math.min(3.4, span * R_PLAZA * 0.3), rot = (p, da) => { const a = ang(p) + da, R = Math.hypot(...p); return [Math.cos(a) * R, Math.sin(a) * R]; };
  const pts = [];
  // corner A0: from inner arc (coming from B0 side, approaching A0) to the line going out
  pts.push(...fillet(A0, rot(A0, RC / R_PLAZA), towards(A0, A1, RC)));
  pts.push(towards(A1, A0, 0.6));
  pts.push(...arc(R_LAWN, ang(A1) + 0.02, ang(B1) - 0.02, 24));
  pts.push(towards(B1, B0, 0.6));
  pts.push(...fillet(B0, towards(B0, B1, RC), rot(B0, -RC / R_PLAZA)));
  const inner = arc(R_PLAZA, ang(A0) + RC / R_PLAZA, ang(B0) - RC / R_PLAZA, 10).reverse();
  pts.push(...inner.slice(1, -1));
  return pts.map(([x, z]) => [C[0] + x, C[1] + z]);
}
// annulus segment between two walks (edges parallel to the walk axes), radii R0..R1
function bedSector(w0, w1, R0, R1, n = 24) {
  const u0 = [Math.cos(w0 * D2R), Math.sin(w0 * D2R)], n0 = [-u0[1], u0[0]];
  const u1 = [Math.cos(w1 * D2R), Math.sin(w1 * D2R)], n1 = [u1[1], -u1[0]];
  const onLine = (u, nn, R) => { const t = Math.sqrt(R * R - WALK_HW * WALK_HW); return Math.atan2(u[1] * t + nn[1] * WALK_HW, u[0] * t + nn[0] * WALK_HW); };
  const arcA = (R, a0, a1) => { while (a1 < a0) a1 += Math.PI * 2; return Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n).map((a) => [C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R]); };
  const outer = arcA(R1, onLine(u0, n0, R1), onLine(u1, n1, R1)), innerA = arcA(R0, onLine(u0, n0, R0), onLine(u1, n1, R0));
  return { outer, inner: innerA, poly: [...outer, ...innerA.reverse()] };
}

export async function build(G, zone) {
  const concT = tex('hifi/engineering-fountain/concrete.jpg'), concN = tex('hifi/engineering-fountain/concrete-n.jpg', { srgb: false });
  concT.repeat.set(1 / 2.4, 1 / 1.2); concN.repeat.set(1 / 2.4, 1 / 1.2);
  const pavT = tex('hifi/engineering-fountain/pavers.jpg'), pavN = tex('hifi/engineering-fountain/pavers-n.jpg', { srgb: false });
  pavT.repeat.set(1 / 1.1, 1 / 1.1); pavN.repeat.set(1 / 1.1, 1 / 1.1);
  const grassT = tex('walk/grass-albedo.jpg'); grassT.repeat.set(0.22, 0.22);
  const hedgeT = tex('walk/grass-albedo.jpg'); hedgeT.repeat.set(1.1, 1.1);
  const relT = reliefTexture(); if (relT) relT.repeat.set(1 / 3, 1 / 3);
  const tileT = tileTexture(), grT = gratingTexture(); if (grT) grT.repeat.set(0.45, 0.45);
  const begT = begoniaTexture(); if (begT) begT.repeat.set(0.8, 1.4);
  const latT = latticeTexture();
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const CONC = 0xf2eadc;
  const M = {
    conc: std({ map: concT, normalMap: concN, normalScale: new Vector2(0.6, 0.6), color: CONC, roughness: 0.88 }),
    relief: std({ map: concT, normalMap: concN, color: CONC, roughness: 0.9, ...(relT ? { aoMap: relT, aoMapIntensity: 0.55, bumpMap: relT, bumpScale: 1.6 } : {}) }),
    steel: std({ color: 0xc9ced3, roughness: 0.22, metalness: 1.0 }),
    tile: std({ map: tileT, color: 0xf4ecdf, roughness: 0.9, ...POFF }),
    grate: std({ map: grT, color: 0xe2e4e4, roughness: 0.4, metalness: 0.35, ...POFF }),
    pavers: std({ map: pavT, normalMap: pavN, roughness: 0.92 }),
    curb: std({ color: 0xcfc9bc, roughness: 0.9, ...POFF }),
    lawn: std({ map: grassT, color: 0xd6e8a0, roughness: 1, ...POFF }),
    mulch: std({ color: 0x4a3426, roughness: 1, ...POFF }),
    hedge: std({ map: hedgeT, color: 0xe6f070, roughness: 1 }),
    begonia: std({ map: begT, roughness: 0.95 }),
    leaf: new MeshStandardMaterial({ map: leafTexture(), roughness: 0.95 }),
    dome: std({ color: 0x4a3e2c, roughness: 0.45, metalness: 0.7, ...(latT ? { alphaMap: latT, alphaTest: 0.5 } : {}) }),
  };
  const nb = (k) => new Buf(M[k]);
  const B = { conc: nb('conc'), relief: nb('relief'), steel: nb('steel'), tile: nb('tile'), grate: nb('grate'), curb: nb('curb'), hedge: nb('hedge'), begonia: nb('begonia') };
  const GND = { pavers: nb('pavers'), lawn: nb('lawn'), mulch: nb('mulch') }; // shared by both LODs
  const F = { conc: nb('conc'), steel: nb('steel') };
  const solids = [];

  // ================= the four arms =================
  for (const deg of ARMS) {
    const f = frame(deg), P = f.P;
    const cfg = ARM_CFG[deg], { PA, PB, HS, YO, rTower, rW0, rO0 } = armProfiles(cfg);
    const uvS = (r, y) => [r, y];
    // side face piece of a slab at sv between r0..r1 and y-bottoms/tops (per end); material by zone
    const side = (b, sv, ra, rb, ya0, yb0, ya1, yb1, sign) => {
      if (ya1 - ya0 < 1e-3 && yb1 - yb0 < 1e-3) return;
      Q(b, P(ra, sv, ya0), P(rb, sv, yb0), P(rb, sv, yb1), P(ra, sv, ya1), [uvS(ra, ya0), uvS(rb, yb0), uvS(rb, yb1), uvS(ra, ya1)], sign > 0 ? f.S : neg(f.S));
    };
    const top = (b, s0, s1, ra, rb, ha, hb) => Q(b, P(ra, s0, ha), P(rb, s0, hb), P(rb, s1, hb), P(ra, s1, ha), [[ra, s0], [rb, s0], [rb, s1], [ra, s1]], [0, 1, 0]);
    // ---- tall part: slabs A (s -AW..0) and B (s 0..AW) ----
    const yRel = (h) => Math.max(0, Math.min(h - 0.7, 3.9));
    for (const [prof, s0, s1, rIn, other] of [[PA, -AW, 0, R_IN, PB], [PB, 0, AW, R_IN_B, PA]]) {
      const rs = samples(rIn, rTower);
      for (let i = 0; i + 1 < rs.length; i++) {
        const ra = rs[i], rb = rs[i + 1], ha = prof(ra), hb = prof(rb);
        top(B.conc, s0, s1, ra, rb, ha, hb);
        // outer side (the slab's own exposed side)
        const so = s0 < 0 ? s0 : s1, sg = s0 < 0 ? -1 : 1;
        side(B.relief, so, ra, rb, 0, 0, yRel(ha), yRel(hb), sg); side(B.conc, so, ra, rb, yRel(ha), yRel(hb), ha, hb, sg);
        // shared side at s=0: only where this slab stands above the other one (or the other is absent)
        const absent = (ra + rb) / 2 < (s0 < 0 ? R_IN_B : R_IN), oa = absent ? 0 : other(ra), ob = absent ? 0 : other(rb);
        if (ha > oa + 1e-3 || hb > ob + 1e-3) {
          const la = Math.min(oa, ha), lb = Math.min(ob, hb);
          if (la < yRel(ha)) side(B.relief, 0, ra, rb, la, lb, Math.max(la, yRel(ha)), Math.max(lb, yRel(hb)), -sg);
          side(B.conc, 0, ra, rb, Math.max(la, yRel(ha)), Math.max(lb, yRel(hb)), ha, hb, -sg);
        }
      }
      // inner vertical face + stainless channel + notched edge
      const hIn = prof(rIn);
      Q(B.conc, P(rIn, s0, 0), P(rIn, s1, 0), P(rIn, s1, hIn), P(rIn, s0, hIn), [[s0, 0], [s1, 0], [s1, hIn], [s0, hIn]], neg(f.R));
      const sc = (s0 + s1) / 2, [cx, , cz] = P(rIn - 0.015, sc, 0);
      obox(B.steel, cx, cz, f.S[0], f.S[2], 0.13, 0.03, 0.7, hIn - 0.9);
      const [lx, , lz] = P(rIn - 0.004, sc, 0); obox(B.steel, lx, lz, f.S[0], f.S[2], 0.05, 0.012, 0.75, hIn - 0.95); // light slot
      if (s0 < 0) for (let y = 1.0; y < 7.2; y += 0.34) { const [tx, , tz] = P(rIn - 0.04, s0 + 0.08, 0); obox(B.conc, tx, tz, f.S[0], f.S[2], 0.16, 0.08, y, y + 0.17, { bottom: true }); }
    }
    if (cfg.detached) // tower cut off vertically above the gap to the wing
      for (const [prof, s0, s1] of [[PA, -AW, 0], [PB, 0, AW]]) { const h = prof(rTower); Q(B.relief, P(rTower, s0, 0), P(rTower, s1, 0), P(rTower, s1, h), P(rTower, s0, h), [[s0, 0], [s1, 0], [s1, h], [s0, h]], f.R); }
    // ---- sweep part: one slab across the full width, openwork between the base and the band ----
    const rs = rO0 > rW0 ? [...samples(rW0, rO0).slice(0, -1), ...samples(rO0, R_OUT)] : samples(rW0, R_OUT);
    for (let i = 0; i + 1 < rs.length; i++) {
      const ra = rs[i], rb = rs[i + 1], ha = HS(ra), hb = HS(rb);
      top(B.conc, -AW, AW, ra, rb, ha, hb);
      const open = ra >= rO0 - 1e-6 && rb <= R_OPEN1 + 1e-6;
      for (const [sv, sg] of [[-AW, -1], [AW, 1]]) {
        if (open) {
          side(B.conc, sv, ra, rb, 0, 0, Y_BASE, Y_BASE, sg);
          side(B.conc, sv, ra, rb, YO(ra), YO(rb), ha, hb, sg);
        } else side(rb <= rO0 + 1e-6 ? B.relief : B.conc, sv, ra, rb, 0, 0, ha, hb, sg);
      }
      if (open) {
        Q(B.conc, P(ra, -AW, Y_BASE), P(rb, -AW, Y_BASE), P(rb, AW, Y_BASE), P(ra, AW, Y_BASE), [[ra, -AW], [rb, -AW], [rb, AW], [ra, AW]], [0, 1, 0]);
        Q(B.conc, P(ra, -AW, YO(ra)), P(rb, -AW, YO(rb)), P(rb, AW, YO(rb)), P(ra, AW, YO(ra)), [[ra, -AW], [rb, -AW], [rb, AW], [ra, AW]], [0, -1, 0]);
      }
    }
    // wing inner end (detached arm), opening end faces + outer end face
    if (cfg.detached) Q(B.conc, P(rW0, -AW, 0), P(rW0, AW, 0), P(rW0, AW, HS(rW0)), P(rW0, -AW, HS(rW0)), [[-AW, 0], [AW, 0], [AW, HS(rW0)], [-AW, HS(rW0)]], neg(f.R));
    Q(B.conc, P(rO0, -AW, Y_BASE), P(rO0, AW, Y_BASE), P(rO0, AW, YO(rO0)), P(rO0, -AW, YO(rO0)), null, f.R);
    Q(B.conc, P(R_OPEN1, -AW, Y_BASE), P(R_OPEN1, AW, Y_BASE), P(R_OPEN1, AW, YO(R_OPEN1)), P(R_OPEN1, -AW, YO(R_OPEN1)), null, neg(f.R));
    Q(B.conc, P(R_OUT, -AW, 0), P(R_OUT, AW, 0), P(R_OUT, AW, HS(R_OUT)), P(R_OUT, -AW, HS(R_OUT)), [[-AW, 0], [AW, 0], [AW, 1.3], [-AW, 1.3]], f.R);
    // openwork: vertical bars with alternating cross pieces
    let k = 0;
    for (let r = rO0 + 0.22; r < R_OPEN1 - 0.12; r += 0.3, k++) {
      const y1 = Math.min(YO(r - 0.06), YO(r + 0.06)), [bx, , bz] = P(r, 0, 0);
      obox(B.conc, bx, bz, f.R[0], f.R[2], 0.1, 0.34, Y_BASE, y1, { top: false });
      const yc = Y_BASE + (y1 - Y_BASE) * (k % 3 === 0 ? 0.3 : k % 3 === 1 ? 0.62 : 0.45);
      if (y1 - Y_BASE > 0.45) obox(B.conc, bx, bz, f.R[0], f.R[2], 0.26, 0.3, yc, yc + 0.09, { bottom: true });
    }
    // far LOD: closed prisms with the max profile (same split as the near arm)
    const prism = (fr, fh) => {
      for (let i = 0; i + 1 < fr.length; i++) {
        const ra = fr[i], rb = fr[i + 1];
        Q(F.conc, P(ra, -AW, fh(ra)), P(rb, -AW, fh(rb)), P(rb, AW, fh(rb)), P(ra, AW, fh(ra)), null, [0, 1, 0]);
        for (const [sv, sg] of [[-AW, -1], [AW, 1]]) Q(F.conc, P(ra, sv, 0), P(rb, sv, 0), P(rb, sv, fh(rb)), P(ra, sv, fh(ra)), [[ra, 0], [rb, 0], [rb, fh(rb)], [ra, fh(ra)]], sg > 0 ? f.S : neg(f.S));
      }
      const r0 = fr[0], r1 = fr[fr.length - 1];
      Q(F.conc, P(r0, -AW, 0), P(r0, AW, 0), P(r0, AW, fh(r0)), P(r0, -AW, fh(r0)), null, neg(f.R));
      Q(F.conc, P(r1, -AW, 0), P(r1, AW, 0), P(r1, AW, fh(r1)), P(r1, -AW, fh(r1)), null, f.R);
    };
    const fhT = (r) => Math.max(PA(r), r >= R_IN_B ? PB(r) : 0);
    const towerR = [R_IN, R_CUT, 2.45, 2.75, 3.15, 3.6, 4.1, rTower];
    if (cfg.detached) { prism(towerR, fhT); prism([rW0, 6.6, 7.6, 8.8, 10.0, R_OUT], HS); }
    else prism([...towerR, 5.8, 7.0, 8.4, 10.0, R_OUT], (r) => (r <= rTower ? fhT(r) : PA(r)));
    // collision footprint(s)
    const foot = (r0, r1) => solids.push([[r0, -AW], [r1, -AW], [r1, AW], [r0, AW]].map(([r, s]) => { const p = P(r, s, 0); return [p[0], p[2]]; }));
    if (cfg.detached) { foot(R_IN, rTower); foot(rW0, R_OUT); } else foot(R_IN, R_OUT);
  }

  // ================= bench ring =================
  {
    const RB = 9.15, DEP = 0.6, Y1 = 0.77, YL = 0.13, armClear = 5.6, gapClear = 6.6;
    const spans = [];
    const marks = [...ARMS.map((a) => [a, 'arm']), ...GAPS.map((a) => [a, 'gap'])].sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < marks.length; i++) {
      const [a0, t0] = marks[i], [a1r, t1] = marks[(i + 1) % marks.length], a1 = a1r < a0 ? a1r + 360 : a1r;
      const s0 = a0 + (t0 === 'arm' ? armClear : gapClear), s1 = a1 - (t1 === 'arm' ? armClear : gapClear);
      const n = s1 - s0 > 30 ? 2 : 1;
      for (let j = 0; j < n; j++) spans.push([s0 + ((s1 - s0) * j) / n + (j ? 0.5 : 0), s0 + ((s1 - s0) * (j + 1)) / n - (j + 1 < n ? 0.5 : 0)]);
    }
    let ti = 0;
    for (const [s0, s1] of spans) {
      const p0 = polar(RB, s0), p1 = polar(RB, s1), mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2, L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const ux = (p1[0] - p0[0]) / L, uz = (p1[1] - p0[1]) / L, vx = -uz, vz = ux; // v points ... check outward
      const out = (mx - C[0]) * vx + (mz - C[1]) * vz > 0 ? 1 : -1;
      obox(B.conc, mx, mz, ux, uz, L, DEP, YL, Y1, { bottom: true });
      F.conc && obox(F.conc, mx, mz, ux, uz, L, DEP, 0, Y1);
      for (const l of [-L / 2 + 0.75, L / 2 - 0.75]) obox(B.conc, mx + ux * l, mz + uz * l, ux, uz, 0.32, DEP * 0.6, 0, YL, { top: false });
      // square relief tiles on both long faces
      const nT = Math.max(3, Math.round((L - 0.6) / 0.42)), step = (L - 0.6) / (nT - 1), hs = 0.065, yc = 0.47;
      for (const side of [1, -1]) for (let t = 0; t < nT; t++, ti++) {
        const l = -L / 2 + 0.3 + t * step, d = (DEP / 2 + 0.003) * side, cx = mx + ux * l + vx * d, cz = mz + uz * l + vz * d, k4 = (ti * 7 + (ti >> 2)) % 4;
        const a = [cx - ux * hs, yc - hs, cz - uz * hs], b = [cx + ux * hs, yc - hs, cz + uz * hs], c = [cx + ux * hs, yc + hs, cz + uz * hs], dd = [cx - ux * hs, yc + hs, cz - uz * hs];
        Q(B.tile, a, b, c, dd, [[k4 / 4, 0], [(k4 + 1) / 4, 0], [(k4 + 1) / 4, 1], [k4 / 4, 1]], [vx * side, 0, vz * side]);
      }
      void out;
      solids.push([[-L / 2, -DEP / 2], [L / 2, -DEP / 2], [L / 2, DEP / 2], [-L / 2, DEP / 2]].map(([l, d]) => [mx + ux * l + vx * d, mz + uz * l + vz * d]));
    }
  }

  // ================= centre: grating, stainless rim + cylinder =================
  {
    const n = 64;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, p = (a, r, y) => [C[0] + Math.cos(a) * r, y, C[1] + Math.sin(a) * r];
      Q(B.grate, p(a0, 0.45, 0.04), p(a1, 0.45, 0.04), p(a1, 3.6, 0.04), p(a0, 3.6, 0.04), [[Math.cos(a0) * 0.45, Math.sin(a0) * 0.45], [Math.cos(a1) * 0.45, Math.sin(a1) * 0.45], [Math.cos(a1) * 3.6, Math.sin(a1) * 3.6], [Math.cos(a0) * 3.6, Math.sin(a0) * 3.6]].map(([x, z]) => [x, z]), [0, 1, 0]);
      Q(B.steel, p(a0, 3.6, 0.046), p(a1, 3.6, 0.046), p(a1, 3.75, 0.046), p(a0, 3.75, 0.046), null, [0, 1, 0]);
    }
  }
  const cylG = new CylinderGeometry(0.45, 0.45, 2.4, 40, 1, false); cylG.translate(C[0], 1.2, C[1]);
  const cylMesh = new Mesh(cylG, M.steel); cylMesh.castShadow = true;
  const cylF = new Mesh(new CylinderGeometry(0.45, 0.45, 2.4, 10).translate(C[0], 1.2, C[1]), M.steel);
  solids.push(circle(1.15, 12));

  // ================= ground: pavers, lawns, curbs, hedge, bed, begonias =================
  fillPoly(GND.pavers, circle(R_RING, 96), 0.03, 1);
  for (let i = 0; i < WALKS.length; i++) {
    const w0 = WALKS[i], w1 = i + 1 < WALKS.length ? WALKS[i + 1] : WALKS[0] + 360;
    const lawn = lawnSector(w0, w1);
    fillPoly(GND.lawn, lawn, 0.05, 1);
    ribbon(B.curb, [...lawn, lawn[0]], 0.16, 0.055, 1);
    const bed = bedSector(w0, w1, R_BED0 - 0.25, R_BED1, 24);
    fillPoly(GND.mulch, bed.poly, 0.05, 1);
    ribbon(B.curb, [...bed.outer], 0.16, 0.055, 1);
    // hedge (yellow-green, ~0.5 m) along the lawn edge
    const hedge = bedSector(w0 + 0.4, w1 - 0.4, R_LAWN - 0.05, R_LAWN + 0.5, 30);
    const hi = hedge.inner.slice().reverse(), ho = hedge.outer, HY = 0.55;
    for (let j = 0; j + 1 < ho.length; j++) {
      const [a, b] = [ho[j], ho[j + 1]], [c, d] = [hi[j], hi[j + 1]];
      Q(B.hedge, [a[0], HY, a[1]], [b[0], HY, b[1]], [d[0], HY, d[1]], [c[0], HY, c[1]], null, [0, 1, 0]);
      Q(B.hedge, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], HY, b[1]], [a[0], HY, a[1]], null, [a[0] - C[0], 0, a[1] - C[1]]);
      Q(B.hedge, [c[0], 0, c[1]], [d[0], 0, d[1]], [d[0], HY, d[1]], [c[0], HY, c[1]], null, [C[0] - c[0], 0, C[1] - c[1]]);
    }
    for (const j of [0, ho.length - 1]) Q(B.hedge, [ho[j][0], 0, ho[j][1]], [hi[j][0], 0, hi[j][1]], [hi[j][0], HY, hi[j][1]], [ho[j][0], HY, ho[j][1]], null, null);
    // begonia mound just outside the hedge
    const bg = bedSector(w0 + 0.6, w1 - 0.6, R_LAWN + 0.6, R_LAWN + 1.4, 30), bi = bg.inner.slice().reverse(), bo = bg.outer, BY = 0.28;
    for (let j = 0; j + 1 < bo.length; j++) {
      const [a, b] = [bo[j], bo[j + 1]], [c, d] = [bi[j], bi[j + 1]], u0 = j * 0.6, u1 = (j + 1) * 0.6;
      Q(B.begonia, [a[0], BY * 0.55, a[1]], [b[0], BY * 0.55, b[1]], [d[0], BY, d[1]], [c[0], BY, c[1]], [[u0, 0], [u1, 0], [u1, 0.8], [u0, 0.8]], [0, 1, 0]);
      Q(B.begonia, [a[0], 0.04, a[1]], [b[0], 0.04, b[1]], [b[0], BY * 0.55, b[1]], [a[0], BY * 0.55, a[1]], [[u0, 0], [u1, 0], [u1, 0.2], [u0, 0.2]], [a[0] - C[0], 0, a[1] - C[1]]);
      Q(B.begonia, [c[0], 0.04, c[1]], [d[0], 0.04, d[1]], [d[0], BY, d[1]], [c[0], BY, c[1]], [[u0, 0], [u1, 0], [u1, 0.25], [u0, 0.25]], [C[0] - c[0], 0, C[1] - c[1]]);
    }
  }

  // ================= small trees / shrubs in the bed, plinths with lattice domes =================
  const R = rng(1989), leafM4 = [], leafCol = [];
  for (let i = 0; i < WALKS.length; i++) {
    const w0 = WALKS[i], w1 = i + 1 < WALKS.length ? WALKS[i + 1] : WALKS[0] + 360, RT = 30.0;
    const e = (Math.asin((WALK_HW + 1.6) / RT) / D2R), a0 = w0 + e, a1 = w1 - e, n = Math.max(2, Math.round(((a1 - a0) * D2R * RT) / 2.6));
    for (let j = 0; j < n; j++) {
      const a = a0 + ((a1 - a0) * (j + 0.5)) / n + (R() - 0.5) * 1.5, [x, z] = polar(RT + (R() - 0.5) * 0.6, a), cr = 0.7 + R() * 0.25;
      const purple = R() < 0.5, col = purple ? new Color(0x8a4650).offsetHSL((R() - 0.5) * 0.03, 0, (R() - 0.5) * 0.06) : new Color(0x4f7a34).offsetHSL((R() - 0.5) * 0.04, 0, (R() - 0.5) * 0.06);
      for (let b = 0; b < 5; b++) {
        const ox = (R() - 0.5) * cr * 0.9, oz = (R() - 0.5) * cr * 0.9, oy = cr * (0.45 + R() * 0.35), s = cr * (0.5 + R() * 0.25);
        leafM4.push(new Matrix4().compose(new Vector3(x + ox, oy, z + oz), new Object3D().quaternion.setFromAxisAngle(new Vector3(0, 1, 0), R() * 6), new Vector3(s, s * 0.85, s)));
        leafCol.push(col);
      }
    }
  }
  const leafGeo = new IcosahedronGeometry(1, 1);
  const leafMesh = new InstancedMesh(leafGeo, M.leaf, leafM4.length); leafM4.forEach((m, i) => { leafMesh.setMatrixAt(i, m); leafMesh.setColorAt(i, leafCol[i]); });
  leafMesh.castShadow = true; leafMesh.receiveShadow = true; leafMesh.computeBoundingSphere();
  const domeG = [];
  for (const w of GAPS) for (const sd of [-1, 1]) {
    const u = [Math.cos(w * D2R), Math.sin(w * D2R)], nv = [-u[1], u[0]], t = 31.0, x = C[0] + u[0] * t + nv[0] * (WALK_HW + 0.75) * sd, z = C[1] + u[1] * t + nv[1] * (WALK_HW + 0.75) * sd;
    obox(B.conc, x, z, u[0], u[1], 0.85, 0.85, 0, 0.62); obox(B.conc, x, z, u[0], u[1], 0.95, 0.95, 0.62, 0.7, { bottom: true });
    const dg = new SphereGeometry(0.4, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2); dg.translate(x, 0.7, z); domeG.push(dg);
    solids.push([[-0.48, -0.48], [0.48, -0.48], [0.48, 0.48], [-0.48, 0.48]].map(([l, d]) => [x + u[0] * l + nv[0] * d, z + u[1] * l + nv[1] * d]));
  }
  const domeMesh = new Mesh(mergeGeometries(domeG), M.dome); domeMesh.castShadow = true;

  // ================= water =================
  const t0 = performance.now() / 1000;
  const sA = streakTexture(11), sB = streakTexture(23);
  if (sA) { sA.repeat.set(4, 1.4); sB.repeat.set(5, 1.1); }
  const water = (alphaMap, opacity, col) => { const m = new MeshBasicMaterial({ color: new Color(col), transparent: true, depthWrite: false, side: DoubleSide, opacity }); if (alphaMap) m.alphaMap = alphaMap; return m; };
  const lathe = (pts, seg = 32) => { const g = new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), seg); g.translate(C[0], 0, C[1]); return g; };
  const coreM = water(sA, 0.95, 0xffffff), sheathM = water(sB, 0.5, 0xf2f6ff);
  const core = new Mesh(lathe([[0.4, 2.4], [0.44, 3.6], [0.43, 5.4], [0.36, 7.0], [0.24, 8.2], [0.1, 8.9], [0.0, 9.2]]), coreM);
  const sheath = new Mesh(lathe([[0.02, 9.25], [0.28, 8.85], [0.52, 7.9], [0.66, 6.4], [0.74, 4.8], [0.8, 3.2], [0.86, 2.0], [0.95, 0.9], [1.05, 0.06]]), sheathM);
  core.renderOrder = 2; sheath.renderOrder = 3;
  // GPU spray: ballistic droplets from the nozzle + splashes on the grating
  const NS = 6000, seed = new Float32Array(NS * 4), Rw = rng(42);
  for (let i = 0; i < NS; i++) { seed[i * 4] = Rw(); seed[i * 4 + 1] = Rw() * Math.PI * 2; seed[i * 4 + 2] = Rw(); seed[i * 4 + 3] = Rw(); }
  const sprayG = new BufferGeometry(); sprayG.setAttribute('position', new Float32BufferAttribute(new Float32Array(NS * 3), 3)); sprayG.setAttribute('seed', new Float32BufferAttribute(seed, 4));
  const sprayM = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: NormalBlending,
    uniforms: { uTime: { value: 0 }, uC: { value: new Vector3(C[0], 0, C[1]) }, uScale: { value: 800 } },
    vertexShader: /* glsl */ `
      attribute vec4 seed; uniform float uTime; uniform vec3 uC; uniform float uScale; varying float vA;
      void main() {
        bool splash = seed.z > 0.84;
        float T = splash ? 0.7 : 2.55;
        float life = fract(uTime / T * (0.92 + 0.16 * seed.w) + seed.x), t = life * T;
        float v0 = splash ? 1.2 + 2.2 * seed.w : 11.75 * (0.84 + 0.16 * seed.z / 0.84);
        float vh = splash ? 0.4 + 1.1 * seed.w : 0.08 + 0.5 * seed.w * seed.w;
        float r0 = splash ? 0.55 + 0.6 * fract(seed.x * 7.13) : 0.36 * fract(seed.x * 3.7);
        float y0 = splash ? 0.06 : 2.4;
        vec2 d = vec2(cos(seed.y), sin(seed.y));
        vec3 p = vec3(d.x * (r0 + vh * t), y0 + v0 * t - 4.905 * t * t, d.y * (r0 + vh * t));
        vA = smoothstep(0.0, 0.06, life) * step(0.04, p.y) * (splash ? 0.45 : 0.22 + 0.3 * seed.w);
        vec4 mv = modelViewMatrix * vec4(p + uC, 1.0);
        gl_PointSize = (splash ? 0.035 : 0.025 + 0.06 * seed.w) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5 || vA < 0.01) discard; gl_FragColor = vec4(0.95, 0.97, 1.0, vA * (1.0 - 1.6 * d * d * 4.0 * 0.25)); }`,
  });
  const spray = new Points(sprayG, sprayM); spray.frustumCulled = false; spray.renderOrder = 4;
  // wet sheen on the grating where the water lands
  const wetM = new MeshStandardMaterial({ color: 0x9fb4c4, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false, ...POFF });
  const wet = new Mesh(lathe([[0.45, 0.047], [1.9, 0.047]], 40), wetM); wet.renderOrder = 1;
  const farJet = new Mesh(lathe([[0.4, 2.4], [0.5, 5.0], [0.32, 7.6], [0.0, 9.2]], 10), water(null, 0.7, 0xeef4ff));
  const tick = (sec) => {
    const t = sec - t0;
    if (sA) { sA.offset.y = -t * 1.25; sB.offset.y = t * 0.9; sB.offset.x = Math.sin(t * 0.7) * 0.02; }
    sprayM.uniforms.uTime.value = t;
  };

  // ================= assemble =================
  const near3 = new Group(), far3 = new Group(), both = new Group();
  for (const b of Object.values(B)) if (b.p.length) near3.add(b.mesh());
  for (const b of Object.values(F)) if (b.p.length) far3.add(b.mesh());
  for (const b of Object.values(GND)) if (b.p.length) { const m = b.mesh(); m.castShadow = false; both.add(m); }
  near3.add(cylMesh, leafMesh, domeMesh, wet, core, sheath, spray);
  far3.add(cylF, farJet);
  const group = new Group(); group.name = ID; group.add(both, near3, far3); far3.visible = false;
  const forceFar = typeof location !== 'undefined' && new URLSearchParams(location.search).get('far') === '1';
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  const v2 = new Vector2();
  pump.onBeforeRender = (r, sc, camera) => {
    const d = Math.hypot(camera.position.x - C[0], camera.position.z - C[1]), f = forceFar || d > FAR + (far3.visible ? -15 : 0);
    far3.visible = f; near3.visible = !f;
    if (!f) { tick(performance.now() / 1000); r.getDrawingBufferSize(v2); sprayM.uniforms.uScale.value = (v2.y * (camera.projectionMatrix?.elements[5] ?? 1.7)) / 2; }
  };
  group.add(pump);
  // stats
  const triCount = (o) => { let n = 0; o.traverse((m) => { if (!m.geometry || m === pump || m.isPoints) return; const g = m.geometry, c = g.index ? g.index.count / 3 : g.attributes.position.count / 3; n += c * (m.isInstancedMesh ? m.count : 1); }); return n; };
  const groundTris = triCount(both);
  const stats = { tris: Math.round(triCount(near3) + groundTris), trisFar: Math.round(triCount(far3) + groundTris), drawsNear: near3.children.length + both.children.length, drawsFar: far3.children.length + both.children.length, sprayPoints: NS };
  void G; void zone; void AdditiveBlending;
  return { id: ID, group, solids, stats, update(t) { tick(performance.now() / 1000); void t; } };
}
