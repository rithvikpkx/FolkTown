// Shared site furniture for the Windsor Halls modules (team dorms-w): OSM paths, foundation planting, Purdue lamps, bike racks,
// benches, courtyard gardens and the walk-tree list. Lives in lib/ so the hotspot glob does not register it.
import { CanvasTexture, DoubleSide, SRGBColorSpace } from 'three';
import { std } from './common.js';
import data from '../data/alt-dorms-w.json';

const LOOP = 'way/1038256420'; // Windsor Circle loop drive
const GROUP = { windsor: [-575, 45], wood: [-612, 109], shealy: [-563, 140], duhme: [-563, 189] }; // Windsor-group module centres (path + tree ownership)
const own = (x, z) => { let b = null, bd = 1e9; for (const [k, c] of Object.entries(GROUP)) { const d = Math.hypot(x - c[0], z - c[1]); if (d < bd) { bd = d; b = k; } } return b; };
export function windsorSite(K, T, o) {
  const { B } = K, C = o.centre, r = o.r ?? 60;
  { // paths partitioned among the Windsor modules by nearest module centre, so no walk is drawn twice; the circle loop is drawn by windsorCircle
    const runs = [];
    for (const p of data.paths) {
      if (p.id === LOOP || o.skipPath?.(p)) continue;
      let cur = null;
      for (let i = 0; i + 1 < p.points.length; i++) {
        const a = p.points[i], b = p.points[i + 1], mine = !o.id || own((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) === o.id;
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
function cannaTex() { // canna clump: broad green leaves + orange/yellow flower heads on a transparent canvas
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 256 }), g = c.getContext('2d');
  let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 1.1 + (R() - 0.5) * 0.2, len = 120 + R() * 70;
    g.save(); g.translate(64, 256); g.rotate(a);
    g.fillStyle = ['#4a5e34', '#56683a', '#40542e'][i % 3]; g.beginPath(); g.ellipse(0, -len / 2, 9 + R() * 4, len / 2, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(170,190,130,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len); g.stroke(); g.restore();
  }
  for (let i = 0; i < 2; i++) {
    const x = 34 + R() * 60, y = 14 + R() * 40;
    g.strokeStyle = '#4c7d31'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(64 + (x - 64) * 0.3, 200); g.stroke();
    for (let j = 0; j < 3; j++) { g.fillStyle = ['#d98a2a', '#e0a83e', '#c8702a'][j % 3]; g.beginPath(); g.ellipse(x + (R() - 0.5) * 10, y + (R() - 0.5) * 10, 4.5, 6.5, R() * 3, 0, Math.PI * 2); g.fill(); }
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
function grassTex() { // ornamental grass tuft
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d');
  let s = 11; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) { const x0 = 50 + R() * 28, a = (R() - 0.5) * 1.3; g.strokeStyle = ['#7d8a52', '#9aa266', '#6b7a45', '#b4ad78'][i % 4]; g.lineWidth = 1.5 + R(); g.beginPath(); g.moveTo(x0, 128); g.quadraticCurveTo(x0 + a * 30, 70, x0 + a * 70, 8 + R() * 30); g.stroke(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
export const siteMats = () => ({
  canna: std({ map: cannaTex(), alphaTest: 0.5, side: DoubleSide, roughness: 0.85 }),
  grass: std({ map: grassTex(), alphaTest: 0.45, side: DoubleSide, roughness: 0.9 }),
  bronze: std({ color: 0x4d3b27, roughness: 0.45, metalness: 0.8 }),
});
export const CIRCLE = [-585.9, 109.4]; // OSM loop way/1038256420 (Windsor Circle)
// Raised round limestone-capped planter of cannas and grasses, the bronze "Tired Boy" (a girl seated on a slab, a sleeping child in her lap,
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
  // plinth: low round limestone base and drum with a moulded cap, bronze plaque on the east face (wood-concave-facade-circle-statue)
  K.cyl(B.stone, cx, cz, 1.45, 0.0, 0.22, 24); K.fillPoly(B.stone, Array.from({ length: 24 }, (_, i) => [cx + Math.cos((i / 24) * 6.283) * 1.45, cz + Math.sin((i / 24) * 6.283) * 1.45]), 0.22, 0.5);
  K.cyl(B.stone, cx, cz, 1.05, 0.22, 0.62, 20); K.cyl(B.stone, cx, cz, 1.05, 0.62, 0.7, 20, 1.13); K.fillPoly(B.stone, Array.from({ length: 20 }, (_, i) => [cx + Math.cos((i / 20) * 6.283) * 1.13, cz + Math.sin((i / 20) * 6.283) * 1.13]), 0.7, 0.5);
  K.obox(B.bronze, cx + 1.06, cz, 0, 0.03, 0.26, 0.3, 0.52);
  { // the figure faces east, out along the drive to the street; local u = east, v = south
    const y = -0.1, ob = (u, v, a, hw, hd, y0, y1) => K.obox(B.bronze, cx + u, cz + v, a, hw, hd, y0 + y, y1 + y), cy = (u, v, r, y0, y1, n, r1) => K.cyl(B.bronze, cx + u, cz + v, r, y0 + y, y1 + y, n, r1);
    ob(0, 0, 0, 0.6, 0.42, 0.8, 0.88); // bronze slab
    ob(-0.25, 0, 0, 0.3, 0.32, 0.88, 1.18); // seat block (draped slab)
    ob(0.08, -0.13, 0.05, 0.3, 0.1, 1.08, 1.24); ob(0.08, 0.13, -0.05, 0.3, 0.1, 1.08, 1.24); // thighs
    ob(0.4, -0.15, 0, 0.08, 0.09, 0.88, 1.2); ob(0.4, 0.15, 0, 0.08, 0.09, 0.88, 1.2); ob(0.46, -0.15, 0, 0.13, 0.07, 0.88, 0.93); ob(0.46, 0.15, 0, 0.13, 0.07, 0.88, 0.93); // shins, feet
    ob(0.15, 0, 0, 0.36, 0.3, 0.95, 1.12); // skirt over the knees
    cy(-0.22, 0, 0.21, 1.18, 1.62, 10, 0.16); cy(-0.17, 0, 0.17, 1.55, 1.72, 10, 0.2); cy(-0.08, -0.06, 0.06, 1.72, 1.78, 6); // torso, shoulders, neck
    { const hx = cx - 0.02, hz = cz - 0.1; K.cyl(B.bronze, hx, hz, 0.1, 1.76 + y, 1.86 + y, 8, 0.12); K.cyl(B.bronze, hx, hz, 0.12, 1.86 + y, 1.95 + y, 8, 0.1); K.cyl(B.bronze, hx, hz, 0.1, 1.95 + y, 2.0 + y, 8, 0.03); } // head on her hand
    ob(0.08, -0.2, 0.9, 0.05, 0.05, 1.3, 1.84); ob(0.12, 0.17, -0.5, 0.24, 0.05, 1.28, 1.36); // arms
    ob(0.16, 0.02, 0.7, 0.28, 0.1, 1.24, 1.38); cy(0.3, 0.2, 0.09, 1.26, 1.44, 8, 0.08); ob(0.02, -0.2, 0.7, 0.05, 0.05, 1.0, 1.28); // the sleeping child
  }
  // sparse planting in the mulch: a ring of cannas and low grasses (seasonal; photos range from bare mulch to a canna ring)
  let s = 3; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const tuft = (buf, x, z, h, w, y0) => { const y1 = R() * 3.14; for (const yy of [y1, y1 + 1.57]) { const dx = Math.cos(yy) * w / 2, dz = Math.sin(yy) * w / 2; buf.q([x - dx, y0, z - dz], [x + dx, y0, z + dz], [x + dx, y0 + h, z + dz], [x - dx, y0 + h, z - dz], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); } };
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + R() * 0.15, r = 2.6 + R() * 0.6, h = 0.8 + R() * 0.4; tuft(B.canna, cx + Math.cos(a) * r, cz + Math.sin(a) * r, h, h * 0.45, 0.12); }
  for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283 + R() * 0.1, r = 4.1 + R() * 0.3, h = 0.35 + R() * 0.2; tuft(B.grass, cx + Math.cos(a) * r, cz + Math.sin(a) * r, h, h * 1.2, 0.12); }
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
