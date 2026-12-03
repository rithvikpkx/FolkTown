// academic-eng kit for the Lawson (LWSN) and Class of 1950 (CL50) hotspots: canvas textures (red-brown modular brick,
// silver-frame window atlas, dark curtain-wall glass, honed limestone panels, red/grey plaza pavers, centred silver letters)
// and curved-wall helpers (ellipse / arc polylines in world xz, vertical strips along a polyline, text laid along an arc).
// Lives in lib/ so the hotspot glob skips it.
import { canvasTex } from './g7-extras-kit.js';
import { rng } from './common.js';

const noise = (g, w, h, R, n, rgb, a, s0 = 1, s1 = 3) => { for (let i = 0; i < n; i++) { const v = R(); g.fillStyle = `rgba(${rgb(v)},${a})`; g.fillRect(R() * w, R() * h, s0 + R() * s1, s0 + R() * s1); } };

// ------------------------------------------------------------------ textures
// red-brown modular brick, running bond, light grey mortar; tile 2.4384 m (12 bricks x 36 courses)
export function redBrickTex({ base = [128, 70, 60], spread = 26, mortar = '#b3aea6', seed = 159 } = {}) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const R = rng(seed); g.fillStyle = mortar; g.fillRect(0, 0, w, h);
    noise(g, w, h, R, 6000, (v) => `${150 + v * 40 | 0},${146 + v * 40 | 0},${140 + v * 36 | 0}`, 0.35, 1, 2);
    const cw = w / 12, ch = h / 36, jm = 3.2;
    for (let r = 0; r < 36; r++) for (let c = -1; c < 12; c++) {
      const x = c * cw + (r % 2 ? cw / 2 : 0), y = r * ch, q = R() - 0.5, dk = R() < 0.1 ? 0.78 : R() < 0.08 ? 1.12 : 1;
      const col = base.map((b, i) => Math.max(0, Math.min(255, (b + q * spread * (i === 0 ? 1.2 : 0.8)) * dk)) | 0);
      g.fillStyle = `rgb(${col})`; g.fillRect(x + jm / 2, y + jm / 2, cw - jm, ch - jm);
      // face texture: speckle + a soft top highlight
      for (let k = 0; k < 10; k++) { const v = R(); g.fillStyle = `rgba(${v < 0.5 ? '40,20,16' : '190,130,110'},${0.08 + R() * 0.1})`; g.fillRect(x + jm + R() * (cw - 2 * jm - 4), y + jm + R() * (ch - 2 * jm - 2), 2 + R() * 5, 1 + R() * 2); }
      g.fillStyle = 'rgba(255,230,210,.06)'; g.fillRect(x + jm / 2, y + jm / 2, cw - jm, 2);
    }
  });
}
// silver / white aluminium window atlas, 4 x 2 cells of 256 x 512: row 0 = punched single light with a low transom,
// row 1 = ribbon pane with a high transom; blinds and interior lights vary per column
export function lwWinAtlas(fr = '#d5d8da', seed = 52) {
  return canvasTex(1024, 1024, (g) => {
    const R = rng(seed);
    for (let v = 0; v < 8; v++) {
      const x = (v & 3) * 256, y = (v >> 2) * 512, row = v >> 2, c = v & 3;
      const gr = g.createLinearGradient(0, y, 0, y + 512); gr.addColorStop(0, '#9fb2bf'); gr.addColorStop(0.35, '#5d7181'); gr.addColorStop(1, '#2a343d');
      g.fillStyle = gr; g.fillRect(x, y, 256, 512);
      if (c === 1) { g.fillStyle = 'rgba(255,226,176,.28)'; g.fillRect(x + 20, y + 180, 216, 320); g.fillStyle = 'rgba(255,248,230,.55)'; g.fillRect(x + 60, y + 40, 136, 8); }
      const blind = [0.18, 0, 0.5, 0.08, 0.3, 0.0, 0.12, 0.62][v];
      if (blind) { g.fillStyle = '#d8d6d0'; g.fillRect(x, y, 256, 512 * blind); g.fillStyle = 'rgba(0,0,0,.12)'; for (let k = 0; k < 512 * blind; k += 7) g.fillRect(x, y + k, 256, 2); }
      if (c === 3) { g.fillStyle = 'rgba(70,82,92,.55)'; g.fillRect(x + 30, y + 300, 90, 212); }
      g.fillStyle = 'rgba(255,255,255,.09)'; g.beginPath(); g.moveTo(x, y + 512); g.lineTo(x + 256, y + 70); g.lineTo(x + 256, y + 190); g.lineTo(x + 60, y + 512); g.fill();
      g.fillStyle = fr; const F = 18;
      g.fillRect(x, y, 256, F); g.fillRect(x, y + 512 - F, 256, F); g.fillRect(x, y, F, 512); g.fillRect(x + 256 - F, y, F, 512);
      if (row === 0) g.fillRect(x, y + 512 * 0.7, 256, 12); else g.fillRect(x, y + 512 * 0.2, 256, 12);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + F, y + F, 256 - 2 * F, 3); g.fillRect(x + F, y + F, 3, 512 - 2 * F);
    }
  }, { repeat: false });
}
// very dark tinted curtain-wall glass with soft sky reflection; one tile per module (u, v 0..1)
export function darkGlassTex(seed = 7) {
  return canvasTex(256, 256, (g, w, h) => {
    const R = rng(seed), gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#53626e'); gr.addColorStop(0.5, '#2c3640'); gr.addColorStop(1, '#1b2228');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(160,190,210,.07)'; g.beginPath(); g.moveTo(0, h * 0.8); g.lineTo(w, h * 0.1); g.lineTo(w, h * 0.35); g.lineTo(0, h); g.fill();
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(90,100,110,${0.05 + R() * 0.08})`; g.fillRect(R() * w, h * 0.55 + R() * h * 0.4, 20 + R() * 60, 4 + R() * 30); }
  });
}
// honed Indiana limestone panels, 1.5 x 0.75 m in a stack bond offset per course; tile 3 x 3 m
export function limePanelTex(seed = 31) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const R = rng(seed), pw = w / 2, ph = h / 4;
    for (let r = 0; r < 4; r++) for (let c = -1; c < 2; c++) {
      const x = c * pw + (r % 2 ? pw / 2 : 0), y = r * ph, q = R() * 14 - 7;
      g.fillStyle = `rgb(${208 + q | 0},${204 + q | 0},${194 + q | 0})`; g.fillRect(x, y, pw, ph);
    }
    noise(g, w, h, R, 22000, (v) => `${178 + v * 50 | 0},${175 + v * 48 | 0},${166 + v * 42 | 0}`, 0.22, 1, 2);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(150,140,120,.05)'; g.beginPath(); g.arc(R() * w, R() * h, 20 + R() * 80, 0, 6.283); g.fill(); }
    g.fillStyle = 'rgba(120,112,98,.55)';
    for (let r = 0; r < 4; r++) { g.fillRect(0, r * ph, w, 3); for (let c = 0; c < 3; c++) g.fillRect(c * pw + (r % 2 ? pw / 2 : 0), r * ph, 3, ph); }
  });
}
// plaza: red clay pavers (running bond) with 0.45 m light concrete bands every 4 m both ways; tile 4 m
export function paverTex(seed = 44) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const R = rng(seed), b = w * 0.45 / 4; g.fillStyle = '#7d5048'; g.fillRect(0, 0, w, h);
    const pw = w / 20, ph = w / 40;
    for (let r = 0; r < 40; r++) for (let c = -1; c < 20; c++) {
      const x = c * pw + (r % 2 ? pw / 2 : 0), y = r * ph, q = R() - 0.5;
      g.fillStyle = `rgb(${142 + q * 30 | 0},${74 + q * 18 | 0},${62 + q * 14 | 0})`; g.fillRect(x + 1, y + 1, pw - 2, ph - 2);
    }
    g.fillStyle = '#bdb8ae'; g.fillRect(0, 0, w, b); g.fillRect(0, 0, b, h);
    noise(g, w, h, R, 9000, (v) => `${120 + v * 80 | 0},${100 + v * 60 | 0},${90 + v * 50 | 0}`, 0.12, 1, 2);
    g.fillStyle = 'rgba(80,76,70,.6)'; g.fillRect(0, b, w, 2); g.fillRect(b, 0, 2, h);
  });
}
// centred brushed-silver capitals on transparency (alphaTest), with a dark shadow edge so they read as raised letters
export function signLetters(text, wm, hm, { col = '#e2e5e7', shade = '#55585b', size = 0.78, track = 0.08, font = '"Optima", "Candara", "Trebuchet MS", sans-serif', weight = '600' } = {}) {
  const W0 = 4096, H0 = Math.max(32, Math.round((W0 * hm) / wm));
  return canvasTex(W0, H0, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const fs = Math.round(h * size); g.font = `${weight} ${fs}px ${font}`; g.textBaseline = 'middle';
    const chars = [...text], sp = fs * track, ws = chars.map((c) => g.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
    const k = tot > w * 0.98 ? (w * 0.98) / tot : 1;
    let x = (w - tot * k) / 2;
    g.save(); g.scale(k, 1); x /= k;
    for (let i = 0; i < chars.length; i++) { g.fillStyle = shade; g.fillText(chars[i], x + fs * 0.03, h / 2 + fs * 0.04); g.fillStyle = col; g.fillText(chars[i], x, h / 2); x += ws[i] + sp; }
    g.restore();
  }, { repeat: false });
}

// ------------------------------------------------------------------ curved walls (world xz)
// half ellipse in a local (t, d) frame Lp(t, d) -> [x, z]: centre t = tc, semi-axes a (along t) and b (along d), base line d0;
// points run left -> right (increasing t) as seen from outside
export function ellPts(Lp, tc, a, b, d0, n = 24) {
  const out = [];
  for (let i = 0; i <= n; i++) { const q = Math.PI * (1 - i / n); out.push(Lp(tc + a * Math.cos(q), d0 + b * Math.sin(q))); }
  return out;
}
// circular arc in world xz, centre c, radius r, angle a0 -> a1 (radians, x = cos, z = sin)
export function arcPts(c, r, a0, a1, n = 12) {
  return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; });
}
// per-vertex outward normals of an open polyline ordered left -> right seen from outside: n = (-t.z, t.x)
export function polyNormals(pts) {
  return pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l];
  });
}
export const offPts = (pts, o) => { const N = polyNormals(pts); return pts.map((p, i) => [p[0] + N[i][0] * o, p[1] + N[i][1] * o]); };
const cum = (pts) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return s; };
export const polyLen = (pts) => cum(pts)[pts.length - 1];
// vertical strip along a polyline at offset o, y0..y1; uv = (arc length * ku, (y - v0) * kv)
export function strip(buf, pts, y0, y1, o = 0, ku = 1, kv = 1, v0 = 0) {
  const P = o ? offPts(pts, o) : pts, S = cum(pts);
  for (let i = 0; i + 1 < P.length; i++) {
    const a = P[i], b = P[i + 1];
    buf.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[S[i] * ku, (y0 - v0) * kv], [S[i + 1] * ku, (y0 - v0) * kv], [S[i + 1] * ku, (y1 - v0) * kv], [S[i] * ku, (y1 - v0) * kv]]);
  }
}
// horizontal band along a polyline between offsets o0 and o1 at height y (soffits, copings, ledges)
export function band(buf, pts, y, o0, o1, k = 1) {
  const A = offPts(pts, o0), B = offPts(pts, o1);
  for (let i = 0; i + 1 < pts.length; i++) buf.q([A[i][0], y, A[i][1]], [A[i + 1][0], y, A[i + 1][1]], [B[i + 1][0], y, B[i + 1][1]], [B[i][0], y, B[i][1]], k, k);
}
// a closed profile [[o, y]...] swept along an open polyline (curved fascia, cornice), uv u = arc length * ku
export function sweepOpen(buf, pts, prof, ku = 1, kv = 1) {
  const S = cum(pts), rings = prof.map(([o]) => offPts(pts, o));
  for (let j = 0; j + 1 < prof.length; j++) {
    const y0 = prof[j][1], y1 = prof[j + 1][1], A = rings[j], B = rings[j + 1], v0 = j * kv, v1 = (j + 1) * kv;
    for (let i = 0; i + 1 < pts.length; i++) buf.q([A[i][0], y0, A[i][1]], [A[i + 1][0], y0, A[i + 1][1]], [B[i + 1][0], y1, B[i + 1][1]], [B[i][0], y1, B[i][1]], 1, 1, [[S[i] * ku, v0], [S[i + 1] * ku, v0], [S[i + 1] * ku, v1], [S[i] * ku, v1]]);
  }
}
// texture span along a polyline: arc length sA..sB maps u 0..1 (letters on a curved fascia), at offset o, y0..y1
export function arcText(buf, pts, sA, sB, y0, y1, o = 0.01) {
  const P = offPts(pts, o), S = cum(pts), U = (s) => (s - sA) / (sB - sA);
  const at = (s) => { for (let i = 0; i + 1 < P.length; i++) if (s <= S[i + 1] || i + 2 === P.length) { const t = (s - S[i]) / (S[i + 1] - S[i] || 1); return [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t]; } return P[P.length - 1]; };
  const cuts = [sA, ...S.filter((s) => s > sA && s < sB), sB];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = at(cuts[i]), b = at(cuts[i + 1]), ua = U(cuts[i]), ub = U(cuts[i + 1]);
    buf.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[ua, 0], [ub, 0], [ub, 1], [ua, 1]]);
  }
}
// point at arc length s along a polyline (and the outward normal there)
export function pointAt(pts, s) {
  const S = cum(pts), N = polyNormals(pts);
  for (let i = 0; i + 1 < pts.length; i++) if (s <= S[i + 1] || i + 2 === pts.length) { const t = (s - S[i]) / (S[i + 1] - S[i] || 1); return { p: [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t], n: N[i] }; }
  return { p: pts[pts.length - 1], n: N[N.length - 1] };
}
