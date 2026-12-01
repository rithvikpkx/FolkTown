// G6-north shared kit (cary-quad, mackey, stadium-mall, slayter): canvas textures, wall-with-openings, gable roofs, LOD switch.
// Lives in lib/ so import.meta.glob('hotspots/*.js') does not pick it up.
import { BoxGeometry, BufferGeometry, CanvasTexture, Float32BufferAttribute, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial } from 'three';
import { rng } from './common.js';

export const ct = (c, srgb = true) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = 1000; t.anisotropy = 8; if (srgb) t.colorSpace = 'srgb'; return t; };
export const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// glass for one window opening (uv 0..1): dark sky-reflecting panes, cream frames; n casements across, transom at tr (0..1 from bottom, 0 = none),
// mullion: stone mullion width (fraction) between casements; lead: small leaded-light grid
export function glassTex({ n = 2, tr = 0.72, mullion = 0.07, lead = false, frame = '#d9d3c3', seed = 3, w = 128, h = 192, arch = false } = {}) {
  const R = rng(seed), [c, g] = cnv(w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5d6d78'); gr.addColorStop(0.45, '#2b3740'); gr.addColorStop(1, '#161d23');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3; i++) { g.fillStyle = `rgba(255,248,230,${0.03 + R() * 0.05})`; g.fillRect(R() * w, 0, 6 + R() * 20, h); } // reflections
  g.fillStyle = `rgba(230,220,200,${0.18 + R() * 0.2})`; g.fillRect(2, 2, w - 4, h * (0.08 + R() * 0.25)); // drawn blinds / curtains
  const mw = mullion * w, cw = (w - mw * (n - 1)) / n;
  g.strokeStyle = frame; g.lineWidth = 5; g.strokeRect(2.5, 2.5, w - 5, h - 5);
  g.fillStyle = '#c9c0ac';
  for (let i = 1; i < n; i++) g.fillRect(i * cw + (i - 1) * mw, 0, mw, h);
  g.lineWidth = 3; g.strokeStyle = frame;
  for (let i = 0; i < n; i++) { const x = i * (cw + mw); g.strokeRect(x + 4, 4, cw - 8, h - 8); if (tr) { g.beginPath(); g.moveTo(x, h * (1 - tr)); g.lineTo(x + cw, h * (1 - tr)); g.stroke(); } }
  if (lead) { g.strokeStyle = 'rgba(30,30,30,.55)'; g.lineWidth = 1; for (let y = 10; y < h; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let x = 8; x < w; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } }
  if (arch) { g.fillStyle = 'rgba(0,0,0,0)'; }
  return ct(c);
}

// far-LOD wall: repeat = one bay (u) x one storey (v); brick colour with a window and stone surround
export function farWallTex({ brick = '#8e4a36', win = '#2a3138', stone = '#cfc6b2', wx = 0.3, wy = 0.28, ww = 0.4, wh = 0.5 } = {}) {
  const [c, g] = cnv(128, 128); g.fillStyle = brick; g.fillRect(0, 0, 128, 128);
  const R = rng(9); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '40,10,5' : '220,170,140'},.08)`; g.fillRect(R() * 128, R() * 128, 6, 2); }
  g.fillStyle = stone; g.fillRect(wx * 128 - 4, (1 - wy - wh) * 128 - 4, ww * 128 + 8, wh * 128 + 8);
  g.fillStyle = win; g.fillRect(wx * 128, (1 - wy - wh) * 128, ww * 128, wh * 128);
  g.fillStyle = stone; g.fillRect(wx * 128 + ww * 64 - 2, (1 - wy - wh) * 128, 4, wh * 128);
  return ct(c);
}

// standing-seam / ribbed metal: tan-copper with darker seams every 1/ribs
export function seamTex({ base = '#b88a5a', seam = '#7d5a3a', ribs = 8, seed = 4 } = {}) {
  const R = rng(seed), [c, g] = cnv(256, 256); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '60,40,20' : '255,230,190'},${0.03 + R() * 0.05})`; g.fillRect(R() * 256, R() * 256, 30 + R() * 90, 20 + R() * 120); }
  for (let i = 0; i < ribs; i++) { const x = (i * 256) / ribs; g.fillStyle = seam; g.fillRect(x, 0, 3, 256); g.fillStyle = 'rgba(255,240,210,.35)'; g.fillRect(x + 3, 0, 2, 256); }
  return ct(c);
}

// a face of a wall from 2D a to b; outward normal points away from `inside`. P(s, y, o) = world point s m along, y up, o m outward.
export function face(a, b, inside) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L;
  let n = [-dv, du]; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
  if ((inside[0] - mx) * n[0] + (inside[1] - mz) * n[1] > 0) n = [dv, -du];
  return { L, a, b, du, dv, n, P: (s, y, o = 0) => [a[0] + du * s + n[0] * o, y, a[1] + dv * s + n[1] * o] };
}
// quad on a face; metre uv * k (continuous across pieces); uvs override
export function fq(buf, F, s0, s1, y0, y1, o = 0, k = 1, uvs) {
  buf.q(F.P(s0, y0, o), F.P(s1, y0, o), F.P(s1, y1, o), F.P(s0, y1, o), 1, 1, uvs || [[s0 * k, y0 * k], [s1 * k, y0 * k], [s1 * k, y1 * k], [s0 * k, y1 * k]]);
}
// horizontal strip (ledge top) on a face from o0 to o1 at height y
export function fledge(buf, F, s0, s1, y, o0, o1, k = 1) { buf.q(F.P(s0, y, o0), F.P(s1, y, o0), F.P(s1, y, o1), F.P(s0, y, o1), k, k); }
// projecting band (string course / sill): front + top + bottom
export function fband(buf, F, s0, s1, y0, y1, o0, o1, k = 1) {
  fq(buf, F, s0, s1, y0, y1, o1, k); fledge(buf, F, s0, s1, y1, o0, o1, k); fledge(buf, F, s0, s1, y0, o0, o1, k);
  buf.q(F.P(s0, y0, o0), F.P(s0, y0, o1), F.P(s0, y1, o1), F.P(s0, y1, o0), k, k); buf.q(F.P(s1, y0, o1), F.P(s1, y0, o0), F.P(s1, y1, o0), F.P(s1, y1, o1), k, k);
}

// pointed/round arch curve points (s, y) left->apex->right; rise = h1 - spring
export function archPts(s0, s1, hs, rise, n = 6) {
  const hw = (s1 - s0) / 2, sm = s0 + hw, r = (hw * hw + rise * rise) / (2 * hw), cl = s0 + r, cr = s1 - r;
  const ta = Math.atan2(rise, sm - cl), L = [], Rr = [];
  for (let i = 0; i <= n; i++) { const t = Math.PI + (ta - Math.PI) * (i / n); L.push([cl + r * Math.cos(t), hs + r * Math.sin(t)]); }
  for (let i = n; i >= 0; i--) { const t = Math.PI + (ta - Math.PI) * (i / n); Rr.push([cr - r * Math.cos(t), hs + r * Math.sin(t)]); }
  return { L, R: Rr };
}

// vaulted pointed/round arch tunnel along a face F from offset o0 to o1 (open walkable sally-port)
export function archVault(buf, F, s0, s1, y0, spring, rise, o0, o1, { n = 6, k = 1 / 2.7, walls = true } = {}) {
  const { L, R } = archPts(s0, s1, spring, rise, n), pts = [...L, ...R.slice(1)];
  if (walls) {
    buf.q(F.P(s0, y0, o0), F.P(s0, y0, o1), F.P(s0, spring, o1), F.P(s0, spring, o0), k, k);
    buf.q(F.P(s1, y0, o1), F.P(s1, y0, o0), F.P(s1, spring, o0), F.P(s1, spring, o1), k, k);
  }
  for (let j = 0; j + 1 < pts.length; j++) {
    buf.q(F.P(pts[j][0], pts[j][1], o0), F.P(pts[j + 1][0], pts[j + 1][1], o0), F.P(pts[j + 1][0], pts[j + 1][1], o1), F.P(pts[j][0], pts[j][1], o1), k, k);
  }
}

// Purdue Motion-P vector canvas texture (gold fill, bold black outline, italic slant) on custom background
export function motionPTex({ bg = '#8a9298', louvers = true, gold = '#cfb991', stroke = '#111214', w = 512, h = 256 } = {}) {
  const [c, g] = cnv(w, h);
  if (bg === 'transparent') g.clearRect(0, 0, w, h);
  else { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  if (louvers) {
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = '#c4cacf'; g.fillRect(0, y, w, 6);
      g.fillStyle = '#363c42'; g.fillRect(0, y + 6, w, 5);
      g.fillStyle = '#687078'; g.fillRect(0, y + 11, w, 5);
    }
  }
  g.save();
  g.translate(w * 0.5, h * 0.52);
  const sc = Math.min(w / 320, h / 220);
  g.scale(sc, sc);
  g.transform(1, 0, -0.26, 1, 0, 0); // Motion-P italic lean
  const drawP = () => {
    g.beginPath();
    // outer Motion-P silhouette
    g.moveTo(-98, 76); g.lineTo(-10, 76); g.lineTo(-10, 44); g.lineTo(-32, 44);
    g.lineTo(-32, 18); g.lineTo(34, 18); g.quadraticCurveTo(96, 18, 96, -34);
    g.quadraticCurveTo(96, -84, 34, -84); g.lineTo(-82, -84); g.lineTo(-82, -52);
    g.lineTo(-62, -52); g.lineTo(-62, 44); g.lineTo(-98, 44); g.closePath();
    // counter hole
    g.moveTo(-26, -50); g.lineTo(24, -50); g.quadraticCurveTo(52, -50, 52, -32);
    g.quadraticCurveTo(52, -14, 24, -14); g.lineTo(-26, -14); g.closePath();
  };
  drawP();
  g.fillStyle = stroke; g.lineWidth = 24; g.lineJoin = 'miter'; g.stroke();
  g.fillStyle = '#ffffff'; g.lineWidth = 10; g.stroke();
  g.fillStyle = gold; g.fill('evenodd');
  g.restore();
  return ct(c);
}

// wall piece [S0,S1] x [y0,y1] on face F at offset o with openings. B = { wall, reveal, glass, stone, void } Bufs, k = wall uv scale.
// hole: { s0, s1, h0, h1, d = 0.22, arch = 0 (rise), frame = 0.14 (0 = none), sill = true, glass = true, open = false, uv = [u0, v0, u1, v1] }
export function wallHoles(B, F, S0, S1, y0, y1, holes, { o = 0, k = 1 / 1.4, frameO = 0.035 } = {}) {
  const hs = holes.filter((h) => h.s1 > S0 && h.s0 < S1 && h.h1 > y0 && h.h0 < y1);
  const xs = [...new Set([S0, S1, ...hs.flatMap((h) => [Math.max(S0, h.s0), Math.min(S1, h.s1)])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1]; if (b - a < 1e-4) continue; const m = (a + b) / 2;
    const cov = hs.filter((h) => h.s0 <= m && h.s1 >= m).sort((p, q) => p.h0 - q.h0);
    let y = y0;
    for (const h of cov) { if (h.h0 > y + 1e-4) fq(B.wall, F, a, b, y, h.h0, o, k); y = Math.max(y, h.h1); }
    if (y1 > y + 1e-4) fq(B.wall, F, a, b, y, y1, o, k);
  }
  for (const h of hs) {
    const d = h.d ?? 0.22, rv = B.reveal, fw = h.frame ?? 0.14, gb = h.glass === false ? B.void : B.glass;
    const spring = h.arch ? h.h1 - h.arch : h.h1;
    // reveals
    rv.q(F.P(h.s0, h.h0, o), F.P(h.s0, h.h0, o - d), F.P(h.s0, spring, o - d), F.P(h.s0, spring, o), 4, 4);
    rv.q(F.P(h.s1, h.h0, o - d), F.P(h.s1, h.h0, o), F.P(h.s1, spring, o), F.P(h.s1, spring, o - d), 4, 4);
    if (!h.open) rv.q(F.P(h.s0, h.h0, o), F.P(h.s1, h.h0, o), F.P(h.s1, h.h0, o - d), F.P(h.s0, h.h0, o - d), 4, 4);
    if (h.arch) {
      const { L, R } = archPts(h.s0, h.s1, spring, h.arch), pts = [...L, ...R.slice(1)];
      for (let j = 0; j + 1 < pts.length; j++) rv.q(F.P(pts[j][0], pts[j][1], o), F.P(pts[j + 1][0], pts[j + 1][1], o), F.P(pts[j + 1][0], pts[j + 1][1], o - d), F.P(pts[j][0], pts[j][1], o - d), 4, 4);
      const sb = B.stone; // spandrels (limestone) filling the rectangle corners above the arch
      for (let j = 0; j + 1 < L.length; j++) sb.tri(F.P(h.s0, h.h1, o + 0.002), F.P(L[j][0], L[j][1], o + 0.002), F.P(L[j + 1][0], L[j + 1][1], o + 0.002), [0, 0], [0, 1], [1, 1]);
      for (let j = 0; j + 1 < R.length; j++) sb.tri(F.P(h.s1, h.h1, o + 0.002), F.P(R[j][0], R[j][1], o + 0.002), F.P(R[j + 1][0], R[j + 1][1], o + 0.002), [0, 0], [0, 1], [1, 1]);
    } else rv.q(F.P(h.s1, h.h1, o), F.P(h.s0, h.h1, o), F.P(h.s0, h.h1, o - d), F.P(h.s1, h.h1, o - d), 4, 4);
    if (!h.open) {
      const u = h.uv || [0, 0, 1, 1];
      gb.q(F.P(h.s0, h.h0, o - d), F.P(h.s1, h.h0, o - d), F.P(h.s1, h.h1, o - d), F.P(h.s0, h.h1, o - d), 1, 1, [[u[0], u[1]], [u[2], u[1]], [u[2], u[3]], [u[0], u[3]]]);
    }
    if (fw > 0) {
      const S = B.stone, ks = 1 / 2.7, fo = o + frameO;
      fq(S, F, h.s0 - fw, h.s0, h.h0, h.h1 + fw, fo, ks); fq(S, F, h.s1, h.s1 + fw, h.h0, h.h1 + fw, fo, ks); fq(S, F, h.s0, h.s1, h.h1, h.h1 + fw, fo, ks);
      S.q(F.P(h.s0 - fw, h.h0, o), F.P(h.s0 - fw, h.h0, fo), F.P(h.s0 - fw, h.h1 + fw, fo), F.P(h.s0 - fw, h.h1 + fw, o), 4, 4);
      S.q(F.P(h.s1 + fw, h.h0, fo), F.P(h.s1 + fw, h.h0, o), F.P(h.s1 + fw, h.h1 + fw, o), F.P(h.s1 + fw, h.h1 + fw, fo), 4, 4);
      fledge(S, F, h.s0 - fw, h.s1 + fw, h.h1 + fw, o, fo, ks);
      if (h.sill !== false) fband(S, F, h.s0 - fw - 0.05, h.s1 + fw + 0.05, h.h0 - 0.13, h.h0, o, o + 0.1, ks);
    }
  }
}

// bar frame: origin corner O (2D), unit u along the length L, unit v across depth D (v = perpendicular, pointing into the bar)
export function bar(O, ang, L, D) {
  const u = [Math.cos(ang), Math.sin(ang)], v = [-Math.sin(ang), Math.cos(ang)];
  const W = (a, b) => [O[0] + u[0] * a + v[0] * b, O[1] + u[1] * a + v[1] * b];
  const P = (a, b, y) => { const w = W(a, b); return [w[0], y, w[1]]; };
  return { O, u, v, L, D, W, P, ang, poly: [W(0, 0), W(L, 0), W(L, D), W(0, D)], C: W(L / 2, D / 2) };
}
// bar from 4 corner points in order (front-left, front-right, back-right, back-left): uses the front edge direction and mean depth
export function barFrom(p0, p1, p3) {
  const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const vx = -Math.sin(ang), vz = Math.cos(ang), D = (p3[0] - p0[0]) * vx + (p3[1] - p0[1]) * vz;
  if (D < 0) { const b = bar(p0, ang, L, 1); return { ...bar([p0[0] + vx * D, p0[1] + vz * D], ang, L, -D) }; }
  return bar(p0, ang, L, D);
}

// gable roof over a bar (ridge along u). opts: eave E, tan t, ov (eave overhang), endOv, parapet (gable-end coping), ends [bool,bool] build gable walls
export function gableRoof(R, Wb, S, b, { E, t, ov = 0.45, endOv = 0, parapet = 0.4, ends = [true, true], k = 1 / 3, kw = 1 / 1.4, u0 = 0, u1 = b.L } = {}) {
  const D = b.D, Rh = E + (D / 2) * t, P = b.P, slope = Math.hypot(D / 2 + ov, (D / 2 + ov) * t);
  const a0 = u0 - endOv, a1 = u1 + endOv;
  R.q(P(a0, -ov, E - ov * t), P(a1, -ov, E - ov * t), P(a1, D / 2, Rh), P(a0, D / 2, Rh), 1, 1, [[a0 * k, 0], [a1 * k, 0], [a1 * k, slope * k], [a0 * k, slope * k]]);
  R.q(P(a1, D + ov, E - ov * t), P(a0, D + ov, E - ov * t), P(a0, D / 2, Rh), P(a1, D / 2, Rh), 1, 1, [[a1 * k, 0], [a0 * k, 0], [a0 * k, slope * k], [a1 * k, slope * k]]);
  // fascia / soffit board along both eaves
  S.q(P(a0, -ov, E - ov * t - 0.25), P(a1, -ov, E - ov * t - 0.25), P(a1, -ov, E - ov * t), P(a0, -ov, E - ov * t), 1, 1);
  S.q(P(a1, D + ov, E - ov * t - 0.25), P(a0, D + ov, E - ov * t - 0.25), P(a0, D + ov, E - ov * t), P(a1, D + ov, E - ov * t), 1, 1);
  [u0, u1].forEach((uu, i) => {
    if (!ends[i]) return;
    const pp = parapet, e0 = -0.2, e1 = D + 0.2;
    Wb.tri(P(uu, e0, E), P(uu, e1, E), P(uu, D / 2, Rh + pp), [e0 * kw, E * kw], [e1 * kw, E * kw], [(D / 2) * kw, (Rh + pp) * kw]);
    if (pp > 0) { // coping: stone strip along both rakes, 0.5 deep, standing proud of the slates
      const dd = i ? -0.5 : 0.5, xo = i ? 0.08 : -0.08;
      for (const [va, vb] of [[e0, D / 2], [e1, D / 2]]) {
        const ya = E + (Math.abs(va - (va < D / 2 ? e0 : e1)) * t) + pp, yb = Rh + pp;
        S.q(P(uu + xo, va, ya), P(uu + xo, D / 2, yb), P(uu + dd, D / 2, yb), P(uu + dd, va, ya), 1, 1);
        S.q(P(uu + xo, va, ya - 0.3), P(uu + xo, D / 2, yb - 0.3), P(uu + xo, D / 2, yb), P(uu + xo, va, ya), 1, 1);
      }
      // kneelers
      for (const vv of [e0 - 0.1, e1 - 0.5]) { const q = (a, bb, y) => P(uu + (i ? -a : a), bb, y); S.q(q(-0.1, vv, E + 0.6), q(-0.1, vv + 0.6, E + 0.6), q(0.5, vv + 0.6, E + 0.6), q(0.5, vv, E + 0.6), 1, 1); S.q(q(-0.1, vv, E - 0.2), q(-0.1, vv + 0.6, E - 0.2), q(-0.1, vv + 0.6, E + 0.6), q(-0.1, vv, E + 0.6), 1, 1); }
    }
  });
  return Rh;
}

// cross-gable bay on a bar side (side 0 = v<0 face, 1 = v>D face): projecting bay of width w, projection p; returns the bay front face info
export function crossGable(R, Wb, S, b, c, w, side, { E, t, p = 0.4, parapet = 0.35, kw = 1 / 1.4, k = 1 / 3 } = {}) {
  const D = b.D, sg = side ? 1 : -1, vf = side ? D + p : -p, vb = side ? D - w / 2 : w / 2, v0 = side ? D : 0;
  const Ra = E + (w / 2) * t, P = (a, vv, y) => b.P(a, vv, y);
  // roof planes (valleys run from the wall line eave corners to the main roof)
  R.q(P(c - w / 2 - 0.3, vf + sg * 0.3, E - 0.3 * t), P(c, vf + sg * 0.3, Ra), P(c, vb, Ra), P(c - w / 2, v0, E), 1, 1, [[0, 0], [(w / 2) * k * 1.4, 0], [(w / 2) * k * 1.4, (w / 2 + p) * k * 1.4], [0, (w / 2) * k]]);
  R.q(P(c + w / 2 + 0.3, vf + sg * 0.3, E - 0.3 * t), P(c, vf + sg * 0.3, Ra), P(c, vb, Ra), P(c + w / 2, v0, E), 1, 1, [[0, 0], [(w / 2) * k * 1.4, 0], [(w / 2) * k * 1.4, (w / 2 + p) * k * 1.4], [0, (w / 2) * k]]);
  // gable wall triangle with parapet + coping
  const g0 = c - w / 2, g1 = c + w / 2, pp = parapet;
  Wb.tri(P(g0, vf, E), P(g1, vf, E), P(c, vf, Ra + pp), [g0 * kw, E * kw], [g1 * kw, E * kw], [c * kw, (Ra + pp) * kw]);
  for (const ga of [g0 - 0.15, g1 + 0.15]) {
    const ya = E + pp - 0.1, yb = Ra + pp, dd = -sg * 0.5, xo = sg * 0.08;
    S.q(P(ga, vf + xo, ya), P(c, vf + xo, yb), P(c, vf + dd, yb), P(ga, vf + dd, ya), 1, 1);
    S.q(P(ga, vf + xo, ya - 0.3), P(c, vf + xo, yb - 0.3), P(c, vf + xo, yb), P(ga, vf + xo, ya), 1, 1);
  }
  // finial block at the apex
  const ap = b.W(c, vf); S.q([ap[0] - 0.2, Ra + pp + 0.6, ap[1]], [ap[0] + 0.2, Ra + pp + 0.6, ap[1]], [ap[0] + 0.2, Ra + pp - 0.1, ap[1]], [ap[0] - 0.2, Ra + pp - 0.1, ap[1]], 1, 1);
  return Ra;
}

// small gabled roof dormer on a bar side at u=c; front set dv in from the wall line; returns nothing
export function dormer(R, Wb, G, S, b, c, side, { E, t, dv = 0.7, w = 1.5, h = 1.6 } = {}) {
  const D = b.D, f = side ? D - dv : dv, base = E + dv * t, top = base + h, Rr = top + (w / 2) * t;
  const vcb = (top - E) / t, vrb = (Rr - E) / t, V = (x) => (side ? D - x : x), P = b.P;
  // front: brick sides around a glass panel, stone sill
  Wb.q(P(c - w / 2, f, base), P(c + w / 2, f, base), P(c + w / 2, f, top), P(c - w / 2, f, top), 1, 1);
  G.q(P(c - w / 2 + 0.2, f + (side ? 0.03 : -0.03), base + 0.2), P(c + w / 2 - 0.2, f + (side ? 0.03 : -0.03), base + 0.2), P(c + w / 2 - 0.2, f + (side ? 0.03 : -0.03), top - 0.15), P(c - w / 2 + 0.2, f + (side ? 0.03 : -0.03), top - 0.15), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  Wb.tri(P(c - w / 2, f, top), P(c + w / 2, f, top), P(c, f, Rr), [0, 0], [1, 0], [0.5, 0.5]);
  // cheeks
  R.tri(P(c - w / 2, f, base), P(c - w / 2, V(vcb), top), P(c - w / 2, f, top), [0, 0], [1, 1], [0, 1]);
  R.tri(P(c + w / 2, f, base), P(c + w / 2, V(vcb), top), P(c + w / 2, f, top), [0, 0], [1, 1], [0, 1]);
  // roof
  const fo = side ? f + 0.2 : f - 0.2;
  R.q(P(c - w / 2 - 0.15, fo, top - 0.1), P(c, fo, Rr), P(c, V(vrb), Rr), P(c - w / 2 - 0.15, V(vcb), top - 0.1), 1, 1);
  R.q(P(c + w / 2 + 0.15, fo, top - 0.1), P(c, fo, Rr), P(c, V(vrb), Rr), P(c + w / 2 + 0.15, V(vcb), top - 0.1), 1, 1);
}

// closed axis-free box from 4 corner points (2D) between y0 and y1
export function prism(buf, ring, y0, y1, k = 1, top = true, bottom = false) {
  const n = ring.length;
  for (let i = 0; i < n; i++) { const a = ring[i], c = ring[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); buf.q([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], 1, 1, [[0, y0 * k], [L * k, y0 * k], [L * k, y1 * k], [0, y1 * k]]); }
  const cap = (y) => { for (let i = 1; i + 1 < n; i++) buf.tri([ring[0][0], y, ring[0][1]], [ring[i][0], y, ring[i][1]], [ring[i + 1][0], y, ring[i + 1][1]], [ring[0][0] * k, ring[0][1] * k], [ring[i][0] * k, ring[i][1] * k], [ring[i + 1][0] * k, ring[i + 1][1] * k]); };
  if (top) cap(y1); if (bottom) cap(y0);
}
export const ngon = (cx, cz, r, n, rot = 0) => Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * Math.PI * 2; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });
export const boxRing = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

// crenellated parapet along a ring (merlons as small prisms)
export function crenels(buf, ring, y, { h = 0.7, mw = 0.7, gw = 0.5, th = 0.35, closed = true } = {}) {
  const n = ring.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = ring[i], c = ring[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]), du = (c[0] - a[0]) / L, dv = (c[1] - a[1]) / L;
    const cnt = Math.max(1, Math.round((L + gw) / (mw + gw))), step = L / cnt;
    for (let j = 0; j < cnt; j++) {
      const s0 = j * step + (step - mw) / 2 * (cnt > 1 ? 1 : 0), s1 = cnt > 1 ? s0 + Math.min(mw, step * 0.62) : L;
      const p = (s, o) => [a[0] + du * s - dv * o, a[1] + dv * s + du * o];
      prism(buf, [p(s0, -th / 2), p(s1, -th / 2), p(s1, th / 2), p(s0, th / 2)], y, y + h, 1);
    }
  }
}

// near/far switch driven by the render camera (hysteresis 10 m); ?far=1 forces far
export function lodSwitch(group, near, far, C, FAR, extra) {
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false; pump.name = 'lod-pump';
  const forced = typeof location !== 'undefined' && /[?&]far=1/.test(location.search);
  pump.onBeforeRender = (r, sc, cam) => { const d = Math.hypot(cam.position.x - C[0], cam.position.z - C[1]), f = forced || d > FAR + (far.visible ? -10 : 0); far.visible = f; near.visible = !f; if (extra) extra(cam, f); };
  group.add(pump);
  return pump;
}
export const meshes = (bufs, group) => { let tris = 0; for (const b of Object.values(bufs)) if (b.tris) { group.add(b.mesh()); tris += b.tris; } return tris; };

// ---------- solids of revolution / beams (added in the build phase) ----------
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export { nrm, crs, sub3 };
// push one triangle with explicit per-vertex normals (smooth shading) straight into a Buf
export function triN(buf, a, b, c, na, nb, nc, ua, ub, uc) {
  // auto-orient: winding follows the supplied normals (DoubleSide materials flip normals on back faces)
  const fn = crs(sub3(b, a), sub3(c, a)); if (fn[0] * (na[0] + nb[0] + nc[0]) + fn[1] * (na[1] + nb[1] + nc[1]) + fn[2] * (na[2] + nb[2] + nc[2]) < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; [ub, uc] = [uc, ub]; }
  for (const [v, n, u] of [[a, na, ua], [b, nb, ub], [c, nc, uc]]) { buf.p.push(v[0], v[1], v[2]); buf.n.push(n[0], n[1], n[2]); buf.uv.push(u[0], u[1]); }
  buf.tris++;
}
// axis-aligned box without bottom
export function box(b, x0, y0, z0, x1, y1, z1, k = 1) { prism(b, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, k); }
// oriented box: centre c [x,z], unit direction u [x,z], half sizes hu (along u) and hv (across)
export function obox(b, c, u, hu, hv, y0, y1, k = 1, bottom = false) {
  const v = [-u[1], u[0]], P = (s, t) => [c[0] + u[0] * s + v[0] * t, c[1] + u[1] * s + v[1] * t];
  prism(b, [P(-hu, -hv), P(hu, -hv), P(hu, hv), P(-hu, hv)], y0, y1, k, true, bottom);
}
// rectangular beam p0 -> p1 (3D), width w along the horizontal side vector, height h in the plane containing the beam and up; caps on both ends
export function beam(b, p0, p1, w, h = w, k = 1) {
  const d = nrm(sub3(p1, p0)); let s = crs(d, [0, 1, 0]); if (Math.hypot(...s) < 1e-4) s = [1, 0, 0]; s = nrm(s); const t = nrm(crs(s, d));
  const C = (p, i, j) => [p[0] + s[0] * w / 2 * i + t[0] * h / 2 * j, p[1] + s[1] * w / 2 * i + t[1] * h / 2 * j, p[2] + s[2] * w / 2 * i + t[2] * h / 2 * j];
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [a1, b1] = ring[i], [a2, b2] = ring[(i + 1) % 4]; b.q(C(p0, a1, b1), C(p0, a2, b2), C(p1, a2, b2), C(p1, a1, b1), k, k); }
  b.q(C(p0, -1, -1), C(p0, -1, 1), C(p0, 1, 1), C(p0, 1, -1), k, k); b.q(C(p1, -1, -1), C(p1, 1, -1), C(p1, 1, 1), C(p1, -1, 1), k, k);
}
// smooth solid of revolution at (x,z): prof = [[r, y], ...] bottom -> top; elliptic section sx/sz, rotated by ang (radians about y); uv u = around (0..1)*ku, v = y*kv
export function lathe(b, x, z, prof, seg = 12, { sx = 1, sz = 1, ang = 0, ku = 1, kv = 1, a0 = 0, a1 = Math.PI * 2 } = {}) {
  const ca = Math.cos(ang), sa = Math.sin(ang), full = a1 - a0 > 6.28;
  const P = (r, y, th) => { const lx = Math.cos(th) * r * sx, lz = Math.sin(th) * r * sz; return [x + lx * ca - lz * sa, y, z + lx * sa + lz * ca]; };
  const N = (i, th) => {
    const i0 = Math.max(0, i - 1), i1 = Math.min(prof.length - 1, i + 1), dr = prof[i1][0] - prof[i0][0], dy = prof[i1][1] - prof[i0][1];
    const lx = Math.cos(th) / sx, lz = Math.sin(th) / sz, hl = Math.hypot(lx, lz);
    if (Math.abs(dy) < 1e-4) return [0, dr < 0 ? 1 : -1, 0];
    return nrm([(lx * ca - lz * sa) / hl, -dr / dy, (lx * sa + lz * ca) / hl]);
  };
  for (let j = 0; j < seg; j++) {
    const t0 = a0 + (a1 - a0) * (j / seg), t1 = a0 + (a1 - a0) * ((j + 1) / seg);
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1];
      const A = P(r0, y0, t0), B = P(r0, y0, t1), Cc = P(r1, y1, t1), D = P(r1, y1, t0), nA = N(i, t0), nB = N(i, t1), nC = N(i + 1, t1), nD = N(i + 1, t0);
      const uA = [(j / seg) * ku, y0 * kv], uB = [((j + 1) / seg) * ku, y0 * kv], uC = [((j + 1) / seg) * ku, y1 * kv], uD = [(j / seg) * ku, y1 * kv];
      if (r0 > 1e-5) triN(b, A, D, B, nA, nD, nB, uA, uD, uB);
      if (r1 > 1e-5) triN(b, B, D, Cc, nB, nD, nC, uB, uD, uC);
    }
  }
  void full;
}
// simple closed cylinder (flat shaded sides) with top cap
export function cylY(b, x, z, r, y0, y1, seg = 8, r1 = r, cap = true) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    b.q([x + r * Math.cos(a0), y0, z + r * Math.sin(a0)], [x + r * Math.cos(a1), y0, z + r * Math.sin(a1)], [x + r1 * Math.cos(a1), y1, z + r1 * Math.sin(a1)], [x + r1 * Math.cos(a0), y1, z + r1 * Math.sin(a0)], 1, 1);
    if (cap && r1 > 0) b.tri([x, y1, z], [x + r1 * Math.cos(a1), y1, z + r1 * Math.sin(a1)], [x + r1 * Math.cos(a0), y1, z + r1 * Math.sin(a0)], [0, 0], [1, 0], [0, 1]);
  }
}
// thin line set (cables etc.): pairs of 3D points -> LineSegments
export function lines(pairs, color = 0xc8ccd0, opacity = 1) {
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pairs.flat(2), 3));
  return new LineSegments(g, new LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
}

// hexahedron from 4 bottom + 4 top corners (3D, same order); all 6 faces, wound outward from the centroid
export function box8(b, B, T, k = 1) {
  const c = [0, 1, 2].map((i) => (B.reduce((s, p) => s + p[i], 0) + T.reduce((s, p) => s + p[i], 0)) / 8);
  const quad = (p0, p1, p2, p3) => { const fn = crs(sub3(p1, p0), sub3(p2, p0)), m = [0, 1, 2].map((i) => (p0[i] + p2[i]) / 2); if (fn[0] * (m[0] - c[0]) + fn[1] * (m[1] - c[1]) + fn[2] * (m[2] - c[2]) < 0) b.q(p0, p3, p2, p1, k, k); else b.q(p0, p1, p2, p3, k, k); };
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(B[i], B[j], T[j], T[i]); }
  quad(B[0], B[1], B[2], B[3]); quad(T[0], T[1], T[2], T[3]);
}
// count draw calls (meshes, lines, instanced) in a subtree
export const drawCount = (o) => { let n = 0; o.traverse((c) => { if (c.isMesh || c.isLine || c.isPoints) n++; }); return n; };
