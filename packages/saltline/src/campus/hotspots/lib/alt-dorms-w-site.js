// Shared site furniture for the Windsor Halls modules (team dorms-w): OSM paths, foundation planting, Purdue lamps, bike racks,
// benches, courtyard gardens and the walk-tree list. Lives in lib/ so the hotspot glob does not register it.
import { CanvasTexture, DoubleSide, SRGBColorSpace } from 'three';
import { std } from './common.js';
import data from '../data/alt-dorms-w.json';

const LOOP = 'way/1038256420'; // Windsor Circle loop drive
const GROUP = { windsor: [-575, 45], wood: [-612, 109], shealy: [-563, 140], duhme: [-563, 189] }; // Windsor-group module centres (path + tree ownership)
const own = (x, z) => { let b = null, bd = 1e9; for (const [k, c] of Object.entries(GROUP)) { const d = Math.hypot(x - c[0], z - c[1]); if (d < bd) { bd = d; b = k; } } return b; };
// o.keepSeg(a, b) (optional, team world): drop path segments it rejects. Ribbons are drawn flat at the module's lift, so a module whose
// owned walks run off its graded pad (windsor: 3rd St lies 0.7-1.4 m lower) keeps only the on-pad ones; roads.js draws every OSM walk
// on the terrain anyway. Without it (wood, shealy, duhme) the output is unchanged.
export function windsorSite(K, T, o) {
  const { B } = K, C = o.centre, r = o.r ?? 60;
  { // paths partitioned among the Windsor modules by nearest module centre, so no walk is drawn twice; the circle loop is drawn by windsorCircle
    const runs = [];
    for (const p of data.paths) {
      if (p.id === LOOP || o.skipPath?.(p)) continue;
      let cur = null;
      for (let i = 0; i + 1 < p.points.length; i++) {
        const a = p.points[i], b = p.points[i + 1], mine = (!o.id || own((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) === o.id) && (!o.keepSeg || o.keepSeg(a, b));
        if (mine) { if (!cur) { cur = { ...p, points: [a] }; runs.push(cur); } cur.points.push(b); } else cur = null;
      }
    }
    K.paths({ paths: runs }, C, r);
  }
  for (const [x, z] of o.lamps || []) K.lamp(x, z);
  for (const [x, z, a, n] of o.racks || []) for (let i = 0; i < (n ?? 4); i++) { const d = (i - ((n ?? 4) - 1) / 2) * 0.9; K.rack(x + Math.cos(a) * d, z + Math.sin(a) * d, a + Math.PI / 2); }
  for (const [x, z, a, l] of o.benches || []) K.bench(x, z, a, l ?? 1.8);
  // foundation planting along the long walls (photos: clipped yews / boxwood in mulch beds), skipping doors
  const shrubPts = [];
  for (const h of o.halls || []) for (const q of h.faces) {
    if (!['face', 'cross', 'end'].includes(q.k) || q.f.L < 3) continue;
    const n = Math.floor((q.f.L - 1) / 1.5);
    for (let i = 0; i < n; i++) { const p = q.f.P(0.9 + i * 1.5 + 0.2 * (K.R() - 0.5), 0, 0.9); if ((o.noShrub || []).some(([x, z, rr]) => Math.hypot(p[0] - x, p[2] - z) < rr)) continue; shrubPts.push([p[0], p[2]]); }
    const a = q.f.P(0, 0, 0.1), b = q.f.P(q.f.L, 0, 0.1), c2 = q.f.P(q.f.L, 0, 1.8), d = q.f.P(0, 0, 1.8);
    if (!(o.noShrub || []).some(([x, z, rr]) => Math.hypot((a[0] + b[0]) / 2 - x, (a[2] + b[2]) / 2 - z) < rr + q.f.L / 2 - 1)) K.fillPoly(B.mulch, [[a[0], a[2]], [b[0], b[2]], [c2[0], c2[2]], [d[0], d[2]]], 0.03, 0.5);
  }
  K.shrubs(shrubPts, 0.55, 0.85);
  if (o.garden) { // courtyard garden: lawn panels, a cross of paths, raised stone planters with low shrubs, benches (duhme-courtyard-garden-planters.jpg)
    const [gx, gz] = o.garden;
    for (const [dx, dz] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) { const x = gx + dx, z = gz + dz; K.box(B.stone, x - 1.6, 0, z - 1.0, x + 1.6, 0.5, z + 1.0); K.fillPoly(B.mulch, [[x - 1.45, z - 0.85], [x + 1.45, z - 0.85], [x + 1.45, z + 0.85], [x - 1.45, z + 0.85]], 0.52, 0.5); K.shrubs([[x - 0.8, z], [x, z], [x + 0.8, z]], 0.4, 0.55); }
    K.fillPoly(B.conc, [[gx - 9, gz - 0.9], [gx + 9, gz - 0.9], [gx + 9, gz + 0.9], [gx - 9, gz + 0.9]], 0.05, 0.3);
    K.fillPoly(B.conc, [[gx - 0.9, gz - 7], [gx + 0.9, gz - 7], [gx + 0.9, gz + 7], [gx - 0.9, gz + 7]], 0.05, 0.3);
  }
  const rings = o.avoid || [o.ring];
  const trees = data.trees.filter(([x, z]) => Math.hypot(x - C[0], z - C[1]) < r && (!o.id || own(x, z) === o.id) && !rings.some((rg) => K.inPoly(x, z, rg) || ringDist(x, z, rg) < 3.5) && !(o.noTree || []).some(([a, b, rr]) => Math.hypot(x - a, z - b) < rr));
  return { trees };
}
const ringDist = (x, z, rg) => { let m = 1e9; for (let i = 0; i < rg.length; i++) { const a = rg[i], b = rg[(i + 1) % rg.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };

// ---------------------------------------------------------------- Windsor Circle and the "Tired Boy" bronze
function petuniaTex() { // petunia mass seen from above: overlapping 5-lobed magenta/pink trumpets over dark leaves, tiles ~1 m
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = c.getContext('2d');
  let s = 21; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#2f4a22'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { g.fillStyle = ['#3d5e2a', '#2a4320', '#4a6b31'][i % 3]; g.beginPath(); g.ellipse(R() * 256, R() * 256, 5 + R() * 5, 3 + R() * 3, R() * 3, 0, 6.283); g.fill(); }
  const bloom = (x, y, r, col) => { for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { g.fillStyle = col; g.beginPath(); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; g.ellipse(x + dx + Math.cos(a) * r * 0.45, y + dy + Math.sin(a) * r * 0.45, r * 0.55, r * 0.5, a, 0, 6.283); } g.fill(); g.fillStyle = 'rgba(80,0,40,.55)'; g.beginPath(); g.arc(x + dx, y + dy, r * 0.22, 0, 6.283); g.fill(); } };
  for (let i = 0; i < 150; i++) bloom(R() * 256, R() * 256, 8 + R() * 6, ['#d4247c', '#e23a8e', '#c41a6c', '#ee5aa2', '#b8186a'][i % 5]);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = 1000; return t;
}
function sprigTex() { // a petunia sprig: a few blooms on leafy stems, transparent
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 64 }), g = c.getContext('2d');
  let s = 5; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) { g.fillStyle = ['#3d5e2a', '#2f4a22', '#4a6b31'][i % 3]; g.beginPath(); g.ellipse(10 + R() * 108, 30 + R() * 34, 6, 4, R() * 3, 0, 6.283); g.fill(); }
  for (let i = 0; i < 16; i++) { const x = 10 + R() * 108, y = 8 + R() * 40, r = 6 + R() * 3; g.fillStyle = ['#d4247c', '#e23a8e', '#c41a6c', '#ee5aa2'][i % 4]; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); g.fillStyle = 'rgba(80,0,40,.5)'; g.beginPath(); g.arc(x, y, r * 0.25, 0, 6.283); g.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
export const siteMats = () => ({
  petunia: std({ map: petuniaTex(), roughness: 0.8 }),
  sprig: std({ map: sprigTex(), alphaTest: 0.5, side: DoubleSide, roughness: 0.8 }),
  bronze: std({ color: 0x5a4632, roughness: 0.5, metalness: 0.65 }), // dark brown statuary bronze (statue photos)
});
export const CIRCLE = [-585.9, 109.4]; // OSM loop way/1038256420 (Windsor Circle)
// Island bed of pink wave petunias round a two-tier cast-stone drum carrying the bronze "Tired Boy" (a girl seated on a slab, a sleeping child in her lap,
// her head on her hand) on a round limestone plinth with a bronze plaque, four Purdue lanterns around the drive (windsor-circle-*.jpg).
export function windsorCircle(K, T) {
  const { B } = K, [cx, cz] = CIRCLE, RI = 5.0, RO = 12.6, NC = 40, ang = (i) => (i / NC) * Math.PI * 2, at = (r, a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  // the loop drive as a true annulus (the OSM loop ribbon folds on itself), yellow-painted curbs on the island and the outer edge
  for (let i = 0; i < NC; i++) {
    const a0 = ang(i), a1 = ang(i + 1), A = at(RI, a0, 0.04), Bp = at(RO, a0, 0.04), Cp = at(RO, a1, 0.04), D = at(RI, a1, 0.04), uv = (p) => [p[0] * 0.3, p[2] * 0.3];
    const up = (Cp[0] - A[0]) * (Bp[2] - A[2]) - (Cp[2] - A[2]) * (Bp[0] - A[0]), q4 = up < 0 ? [D, Cp, Bp, A] : [A, Bp, Cp, D]; B.asph.q(...q4, 1, 1, q4.map(uv));
  }
  for (const [r, sd] of [[RI, 1], [RO, -1]]) for (let i = 0; i < NC; i++) { // curb: vertical face toward the drive + 0.15 m top
    const a0 = ang(i), a1 = ang(i + 1), r1 = r - sd * 0.15;
    T.qUp(B.yel, at(r, a0, 0.15), at(r1, a0, 0.15), at(r1, a1, 0.15), at(r, a1, 0.15));
    const f = [at(r, a0, 0.0), at(r, a1, 0.0), at(r, a1, 0.15), at(r, a0, 0.15)]; if (sd < 0) B.yel.q(...f, 1, 1); else B.yel.q(f[1], f[0], f[3], f[2], 1, 1);
  }
  K.fillPoly(B.mulch, Array.from({ length: NC }, (_, i) => [cx + Math.cos(ang(i)) * (RI - 0.15), cz + Math.sin(ang(i)) * (RI - 0.15)]), 0.12, 0.5);
  // plinth: two-tier cast-stone drum (lower ~1.3 m radius x 0.6 m, upper ~0.9 x 0.3) with a bronze plaque on the east face (wood-circle-tired-boy-statue-hdr)
  const disc = (r, y, n) => K.fillPoly(B.stone, Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * 6.283) * r, cz + Math.sin((i / n) * 6.283) * r]), y, 0.5);
  K.cyl(B.stone, cx, cz, 1.32, 0.0, 0.56, 28); K.cyl(B.stone, cx, cz, 1.32, 0.56, 0.62, 28, 1.26); disc(1.26, 0.62, 28);
  K.cyl(B.stone, cx, cz, 0.9, 0.62, 0.9, 24); K.cyl(B.stone, cx, cz, 0.9, 0.9, 0.94, 24, 0.86); disc(0.86, 0.94, 24);
  { // the figure faces east, out along the drive to the street; local u = east, v = south, h = up from the slab top (windsor-circle-tired-boy-statue-close):
    // a girl sits on the slab, right leg stretched forward, left knee drawn up (north side) with her elbow on it and her cheek on her left hand;
    // a sleeping boy lies across her lap, head on her chest, his legs curled toward her raised knee. Smooth-shaded tapered capsules + ellipsoids.
    const Y = 1.04, P = (u, h, v) => [cx + u, Y + h, cz + v], bz = B.bronze;
    K.obox(bz, cx - 0.02, cz, 0, 0.55, 0.34, 0.94, Y); // bronze slab
    const L = (a, b, r0, r1, n) => limb(bz, P(...a), P(...b), r0, r1, n), E = (c, r, n) => blob(bz, P(...c), r, n);
    // girl
    E([-0.03, 0.13, 0], [0.3, 0.12, 0.24], 14); L([-0.1, 0.12, -0.1], [0.11, 0.3, -0.2], 0.11, 0.085); // dress over the lap
    L([-0.2, 0.12, 0], [-0.16, 0.46, -0.03], 0.155, 0.13); // torso, leaning a little to the north
    E([-0.15, 0.47, -0.03], [0.09, 0.07, 0.17]); // shoulders
    L([-0.14, 0.52, -0.05], [-0.12, 0.6, -0.07], 0.045, 0.04, 8); // neck
    E([-0.08, 0.71, -0.1], [0.105, 0.12, 0.095], 12); E([-0.115, 0.745, -0.1], [0.1, 0.1, 0.098]); // head tipped onto her hand, hair cap
    L([-0.12, 0.08, 0.1], [0.16, 0.12, 0.13], 0.08, 0.06); L([0.16, 0.12, 0.13], [0.39, 0.03, 0.17], 0.058, 0.045); E([0.44, 0.03, 0.18], [0.07, 0.03, 0.04], 8); // right leg out, foot over the edge
    L([-0.12, 0.08, -0.11], [0.12, 0.32, -0.22], 0.08, 0.06); L([0.12, 0.32, -0.22], [0.22, 0.03, -0.27], 0.058, 0.045); E([0.28, 0.03, -0.27], [0.07, 0.03, 0.04], 8); // left knee drawn up
    L([-0.15, 0.47, -0.18], [0.07, 0.36, -0.22], 0.05, 0.042); L([0.07, 0.36, -0.22], [-0.03, 0.64, -0.15], 0.04, 0.035); E([-0.02, 0.66, -0.14], [0.05, 0.06, 0.035], 8); // left arm: elbow on the knee, hand at the cheek
    L([-0.15, 0.47, 0.16], [-0.08, 0.26, 0.21], 0.05, 0.042); L([-0.08, 0.26, 0.21], [0.14, 0.18, 0.08], 0.04, 0.035); // right arm round the boy
    // boy
    E([0.02, 0.42, 0.02], [0.085, 0.09, 0.08], 12); // head on her chest
    L([0.06, 0.32, -0.02], [0.13, 0.2, -0.17], 0.1, 0.085); // body across her lap
    L([0.13, 0.19, -0.18], [0.24, 0.24, -0.3], 0.06, 0.05); L([0.24, 0.24, -0.3], [0.2, 0.06, -0.4], 0.045, 0.035); // curled legs
    L([0.07, 0.34, 0.04], [0.15, 0.28, -0.08], 0.035, 0.03, 8); // arm over her
    K.obox(bz, cx + 1.33, cz, 0, 0.02, 0.32, 0.2, 0.42); // plaque
  }
  // bedding ring: a dense mass of pink/magenta wave petunias filling the island round the plinth (wood-circle-tired-boy-statue-hdr, summer 2022;
  // wood-concave-facade-circle-wide2 shows red with a purple rim). A domed annulus carries the flower texture, crossed sprigs break the silhouette.
  let s = 3; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  { const r0 = 1.42, r1 = RI - 0.2, NR = 4, ht = (t) => 0.14 + Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.24 + (1 - t) * 0.06;
    for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) {
      const ra = r0 + (r1 - r0) * j / NR, rb = r0 + (r1 - r0) * (j + 1) / NR, ya = ht(j / NR), yb = ht((j + 1) / NR), a0 = ang(i), a1 = ang(i + 1);
      const P = [at(ra, a0, ya), at(rb, a0, yb), at(rb, a1, yb), at(ra, a1, ya)]; T.qUp(B.petunia, ...P);
    } }
  const tuft = (buf, x, z, h, w, y0) => { const y1 = R() * 3.14; for (const yy of [y1, y1 + 1.57]) { const dx = Math.cos(yy) * w / 2, dz = Math.sin(yy) * w / 2; buf.q([x - dx, y0, z - dz], [x + dx, y0, z + dz], [x + dx, y0 + h, z + dz], [x - dx, y0 + h, z - dz], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); } };
  for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283 + R() * 0.12, r = 1.7 + R() * 2.9, h = 0.25 + R() * 0.15; tuft(B.sprig, cx + Math.cos(a) * r, cz + Math.sin(a) * r, h, h * 1.8, 0.2); }
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; K.lamp(cx + Math.cos(a) * (RO + 1.4), cz + Math.sin(a) * (RO + 1.4)); }
}

// ---------------------------------------------------------------- raised brick terrace (Wood SW, GIS appendix / LiDAR 1.55 m slab)
// ring: terrace polygon whose last edge (ring[n-1] -> ring[0]) lies on the hall wall. Brick retaining walls with a limestone coping,
// paved top, iron railing, and a straight flight of stone steps on the longest outer edge.
export function raisedTerrace(K, T, ring, h) {
  const { B } = K, n = ring.length, hw = [ring[n - 1], ring[0]];
  const faces = K.ringFaces(ring, 0.05).filter((f) => { const m = f.P(f.L / 2, 0, 0); return ringDist(m[0], m[2], hw) > 0.3; });
  const fs = faces.reduce((a, f) => (f.L > a.L ? f : a), faces[0]), sw = 2.6, nst = Math.round(h / 0.17);
  for (const f of faces) {
    K.wall(B.brick, f, 0, -0.3, f.L, h, [], T.SU, T.SV);
    K.blk(B.stone, f, -0.05, h, f.L + 0.05, h + 0.12, -0.35, 0.05);
    K.blk(B.stone, f, 0, -0.3, f.L, 0.25, 0, 0.06); // water table
    const segs = f === fs ? [[0.15, f.L / 2 - sw / 2 - 0.1], [f.L / 2 + sw / 2 + 0.1, f.L - 0.15]] : [[0.15, f.L - 0.15]];
    for (const [a, b] of segs) if (b - a > 0.5) T.handrail([f.P(a, h + 0.12, -0.18), f.P(b, h + 0.12, -0.18)], 0.95);
    // brick piers with stone caps at the corners
    for (const s of [0.2, f.L - 0.2]) { const p = f.P(s, 0, -0.2); K.box(B.brick, p[0] - 0.25, h, p[2] - 0.25, p[0] + 0.25, h + 0.9, p[2] + 0.25, 0.5); K.box(B.stone, p[0] - 0.3, h + 0.9, p[2] - 0.3, p[0] + 0.3, h + 1.02, p[2] + 0.3); }
  }
  K.fillPoly(B.conc, ring, h + 0.02, 0.3);
  T.steps(fs, fs.L / 2, h, sw, nst, 0.3);
  for (const s of [fs.L / 2 - sw / 2 - 0.15, fs.L / 2 + sw / 2 + 0.15]) { const p = fs.P(s, 0, 0), q = fs.P(s, 0, 0.3 * nst); T.handrail([[p[0], h, p[2]], [q[0], 0, q[2]]], 0.9); }
}

// smooth-shaded primitives for sculpture (Buf.tri gives flat normals, so push vertices with analytic normals directly)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function stri(buf, a, b, c, na, nb, nc) {
  const f = crs(sub(b, a), sub(c, a)); if (f[0] * (na[0] + nb[0] + nc[0]) + f[1] * (na[1] + nb[1] + nc[1]) + f[2] * (na[2] + nb[2] + nc[2]) < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; }
  for (const [p, n] of [[a, na], [b, nb], [c, nc]]) { buf.p.push(...p); buf.n.push(...n); buf.uv.push(p[0], p[1]); if (buf.c) buf.c.push(1, 1, 1); }
  buf.tris++;
}
function grid(buf, rows) { for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) { const A = rows[i][j], Bq = rows[i][j + 1], C = rows[i + 1][j + 1], D = rows[i + 1][j]; stri(buf, A[0], Bq[0], C[0], A[1], Bq[1], C[1]); stri(buf, A[0], C[0], D[0], A[1], C[1], D[1]); } }
// tapered capsule from a (radius r0) to b (radius r1)
export function limb(buf, a, b, r0, r1, n = 10) {
  const d = nrm(sub(b, a)), t = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], e1 = nrm(crs(d, t)), e2 = crs(d, e1), rows = [];
  for (const [th, c, r] of [[-90, a, r0], [-55, a, r0], [-25, a, r0], [0, a, r0], [0, b, r1], [25, b, r1], [55, b, r1], [90, b, r1]]) {
    const T = (th * Math.PI) / 180, row = [];
    for (let j = 0; j <= n; j++) { const f = (j / n) * Math.PI * 2, nv = [0, 1, 2].map((k) => Math.cos(T) * (Math.cos(f) * e1[k] + Math.sin(f) * e2[k]) + Math.sin(T) * d[k]); row.push([[c[0] + nv[0] * r, c[1] + nv[1] * r, c[2] + nv[2] * r], nv]); }
    rows.push(row);
  }
  grid(buf, rows);
}
// axis-aligned ellipsoid at c with radii r = [rx, ry, rz]
export function blob(buf, c, r, n = 10) {
  const rows = [], m = Math.max(4, Math.round(n / 2));
  for (let i = 0; i <= m; i++) { const T = -Math.PI / 2 + (i / m) * Math.PI, row = []; for (let j = 0; j <= n; j++) { const f = (j / n) * Math.PI * 2, s = [Math.cos(T) * Math.cos(f), Math.sin(T), Math.cos(T) * Math.sin(f)]; row.push([[c[0] + s[0] * r[0], c[1] + s[1] * r[1], c[2] + s[2] * r[2]], nrm([s[0] / r[0], s[1] / r[1], s[2] / r[2]])]); } rows.push(row); }
  grid(buf, rows);
}
