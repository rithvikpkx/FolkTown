// Shared helpers for the south side of the Agricultural Mall (team dorms-w, group south): horticulture.js, nelson.js, hort-greenhouse.js.
// Lives in lib/ so the hotspot glob skips it. Built on the g5 kit (K = kit(id, mats)); every texture is drawn on a canvas.
import { DoubleSide } from 'three';
import { std, distPath, inPoly } from './common.js';
import { offLine } from './g5-farwest-kit.js';
import { leafMat, ferns } from './alt-dorms-w-fh.js';
import { canvasTex, tube } from './g7-extras-kit.js';

// attic louvre vent (HORT frieze): white stone frame around dark horizontal slats; one texture per vent
export function ventTex() {
  return canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = '#d9d4c6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#26231f'; g.fillRect(14, 12, w - 28, h - 24);
    for (let y = 16; y < h - 14; y += 9) { g.fillStyle = '#4a443d'; g.fillRect(16, y, w - 32, 4); }
  }, { repeat: false });
}

// brushed aluminium letters on brick (Nelson Hall): transparent field, letters with a light top edge and a dark shadow
export function lettersTex(text, { w = 2048, h = 128, px = 84, sp = 10, fg = '#c9ccce', font = 'Helvetica, Arial, sans-serif', weight = '600' } = {}) {
  return canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${weight} ${px}px ${font}`; if ('letterSpacing' in g) g.letterSpacing = sp + 'px';
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(text, w / 2 + 4, h / 2 + 5);
    g.fillStyle = fg; g.fillText(text, w / 2, h / 2);
    g.globalCompositeOperation = 'source-atop'; const gr = g.createLinearGradient(0, h * 0.2, 0, h * 0.8); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { repeat: false });
}
export function lettersMat(text, o) { return std({ map: lettersTex(text, o), transparent: true, alphaTest: 0.3, roughness: 0.35, metalness: 0.7, side: DoubleSide }); }

// herringbone red brick pavers (Nelson entrance walk), one texture tile = 2 m
export function herringTex({ base = [150, 70, 54] } = {}) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#8c8279'; g.fillRect(0, 0, w, h);
    const u = w / 20; // brick 0.2 x 0.1 m at 256 px/m -> u = 0.1 m
    for (let i = -24; i < 24; i++) for (let j = -24; j < 24; j++) {
      const x0 = (i + j) * u * 2, y0 = (j - i) * u * 2, k = Math.random(), c = `rgb(${base[0] + k * 34 | 0},${base[1] + k * 18 | 0},${base[2] + k * 14 | 0})`;
      g.fillStyle = c; g.fillRect(x0 + 1, y0 + 1, u * 2 - 2, u - 2);
      const k2 = Math.random(); g.fillStyle = `rgb(${base[0] + k2 * 34 | 0},${base[1] + k2 * 18 | 0},${base[2] + k2 * 14 | 0})`; g.fillRect(x0 + u * 2 + 1, y0 - u + 1, u - 2, u * 2 - 2);
    }
  });
}

// grey concrete pavers with a darker brick ring (HORT entrance circle, courtyard), one tile = 2 m
export function setTex({ bg = [168, 164, 156] } = {}) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#76726c'; g.fillRect(0, 0, w, h);
    const bw = w / 8, bh = h / 16;
    for (let r = 0; r < 16; r++) for (let k = -1; k < 9; k++) { const x = k * bw + (r % 2 ? bw / 2 : 0), q = (Math.random() - 0.5) * 18; g.fillStyle = `rgb(${bg[0] + q | 0},${bg[1] + q | 0},${bg[2] + q | 0})`; g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4); }
  });
}

// 1938 sash window (HORT): black frame, 1-over-1 with a meeting rail, optional pair, limestone sill; `ac` hangs a window unit in the lower sash
export function sash(K, f, s0, y0, s1, y1, { pair = false, sill = true, dep = 0.16, reveal, ac = false, tint = [0.16, 0.19, 0.21], blinds = 0.45 } = {}) {
  const { B } = K, ym = y0 + (y1 - y0) * 0.5;
  K.win(f, s0, y0, s1, y1, { dep, reveal: reveal ?? B.brick, frame: B.sash, fw: 0.07, fd: 0.04, cols: pair ? 2 : 1, rows: [ym], tint, blinds, flatFrame: true, sill: sill ? { buf: B.stone, h: 0.1, o: 0.07, ext: 0.07 } : undefined });
  if (pair) { const m = (s0 + s1) / 2; K.quad(B.sash, f, m - 0.07, y0, m + 0.07, y1, -dep + 0.065); }
  K.quad(B.sash, f, s0 + 0.07, ym - 0.05, s1 - 0.07, ym + 0.05, -dep + 0.07); // meeting rail (upper sash proud of the lower)
  if (ac) { const c = pair ? s0 + (s1 - s0) * 0.25 : (s0 + s1) / 2; K.blk(B.acunit, f, c - 0.3, y0 + 0.04, c + 0.3, y0 + 0.42, -dep + 0.05, 0.12); }
}

// cap roll along a hip or ridge line (two points [x,y,z])
export function capLine(K, buf, a, b, r = 0.09) { tube(buf, a, b, r, 4); }

// hip caps for hipRoof(): one roll per convex corner from the eave to the flat top, and around the flat top's edge
export function hipCaps(K, ring, hr, buf, { r = 0.09, edge = true } = {}) {
  const n = ring.length, sg = K.area(ring) > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const p = ring[(i - 1 + n) % n], c = ring[i], q = ring[(i + 1) % n], cr = (c[0] - p[0]) * (q[1] - c[1]) - (c[1] - p[1]) * (q[0] - c[0]);
    if (cr * sg > 0) capLine(K, buf, [hr.out[i][0], hr.yo + 0.04, hr.out[i][1]], [hr.inner[i][0], hr.yi + 0.04, hr.inner[i][1]], r);
    if (edge) { const a = hr.inner[i], b = hr.inner[(i + 1) % n]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.3) capLine(K, buf, [a[0], hr.yi + 0.03, a[1]], [b[0], hr.yi + 0.03, b[1]], r * 0.9); }
  }
}

// copper-patina gutter run along the fascia (ogee box gutter) of hipRoof() on face ring edge i
export function gutters(K, ring, hr, buf, { h = 0.22, d = 0.18 } = {}) {
  const n = ring.length, o = hr.out, y1 = hr.yo + 0.06, y0 = y1 - h;
  for (let i = 0; i < n; i++) {
    const a = o[i], b = o[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) continue;
    const e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], c = ring[i], nn = [e[1], -e[0]], s = ((a[0] - c[0]) * nn[0] + (a[1] - c[1]) * nn[1]) > 0 ? 1 : -1, N = [nn[0] * s, nn[1] * s];
    const P = (t, y, k) => [a[0] + e[0] * t + N[0] * k, y, a[1] + e[1] * t + N[1] * k];
    const q = (A, Bq, C, D) => { buf.q(A, Bq, C, D, 1, 1); };
    // outer face (normal N), bottom (down), top lip; winding chosen so faces point out
    const quadOut = (k, ya, yb) => { const A = P(0, ya, k), Bq = P(L, ya, k), C = P(L, yb, k), D = P(0, yb, k); const cr = (Bq[0] - A[0]) * N[1] - (Bq[2] - A[2]) * N[0]; if (cr > 0) q(A, Bq, C, D); else q(Bq, A, D, C); };
    quadOut(d, y0 + 0.05, y1); quadOut(d * 0.7, y0, y0 + 0.05);
    const A = P(0, y0, 0), Bq = P(L, y0, 0), C = P(L, y0, d * 0.7), D = P(0, y0, d * 0.7); const cr = (Bq[0] - A[0]) * (C[2] - A[2]) - (Bq[2] - A[2]) * (C[0] - A[0]); if (cr > 0) q(A, Bq, C, D); else q(Bq, A, D, C);
  }
}

// banded red brick (Nelson Hall, nelson-north-entry): running bond, one darker course every 10; tile = 8 bricks x 20 courses = 1.63 x 1.333 m
export const NB_SU = 1 / 1.63, NB_SV = 1 / 1.333;
export function bandBrickTex(seed = 80, base = [150, 66, 50], dark = [96, 44, 36], mortar = '#a39a90') {
  let s = seed >>> 0; const R = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return canvasTex(1024, 840, (g, w, h) => {
    g.fillStyle = mortar; g.fillRect(0, 0, w, h);
    const bw = w / 8, bh = h / 20;
    for (let r = 0; r < 20; r++) for (let k = -1; k < 9; k++) {
      const x = k * bw + (r % 2 ? bw / 2 : 0), q = R(), f = R(), b = r % 10 === 4 ? dark : base;
      const dk = f < 0.1 ? 0.8 : f > 0.92 ? 1.1 : 1, hue = (R() - 0.5) * 16;
      g.fillStyle = `rgb(${(b[0] + q * 22 + hue) * dk | 0},${(b[1] + q * 14) * dk | 0},${(b[2] + q * 12) * dk | 0})`;
      g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
      g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x + 2, r * bh + bh - 5, bw - 4, 3);
      for (let t = 0; t < 4; t++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,220,200'},.07)`; g.fillRect(x + 4 + R() * (bw - 12), r * bh + 4 + R() * (bh - 9), 3 + R() * 6, 2); }
    }
  });
}
// red standing-seam metal roof: seams every 0.5 m along u; tile 2 m
export function seamTex({ base = '#8e2f26' } = {}) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { const x = (i * w) / 4; g.fillStyle = 'rgba(255,200,190,.22)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 3, 0, 4, h); }
    for (let i = 0; i < 300; i++) { g.fillStyle = 'rgba(0,0,0,.04)'; g.fillRect(Math.random() * w, Math.random() * h, 6, 2); }
  });
}
// louvred metal panel (Nelson mechanical boxes): horizontal blades, tile 1 m
export function louvreTex({ base = '#a8a69e' } = {}) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + 9, w, 6); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, y, w, 2); }
  });
}

// ---------------------------------------------------------------- Janick garden (HORT east garden, greenhouse garden)
// polygon of a path ribbon of width w (for clear lists and bed exclusion)
export const pathPoly = (pts, w) => [...offLine(pts, w / 2), ...offLine(pts, -w / 2).reverse()];
// flower colours for the annual beds (hgrh-headhouse, fl-hgard): marigold, yellow, red salvia, magenta petunia, purple, white, pink
export const FLOWERS = { fOr: [214, 118, 30], fYe: [222, 190, 44], fRe: [184, 30, 36], fMa: [176, 40, 128], fPu: [104, 70, 168], fWh: [226, 224, 214], fPi: [222, 128, 150] };
export function flowerMats() { const o = {}; let k = 40; for (const [n, c] of Object.entries(FLOWERS)) o[n] = leafMat({ base: c, seed: k++ }); return o; }
// fill a garden polygon with mulch beds of flower clumps and shrubs, keeping clear of paths ([pts, w]) and keep-out polygons
export function flowerBeds(K, poly, paths, { step = 1.15, out = [], y = 0, gap = 0.7, shrubP = 0.18, seed = 3, mulch = true, green = ['leaf', 'fern', 'grass'], greenP = 0.45, names = Object.keys(FLOWERS), fl = [0.45, 0.55, 6, 0.32], gr = [0.6, 0.8, 8, 0.38], shs = [0.7, 1.1] } = {}) {
  const R = K.R, xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), groups = {}, sh = [];
  if (mulch) K.fillPoly(K.B.mulch, poly, y + 0.03, 0.5);
  const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); };
  for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step) {
    const px = x + (R() - 0.5) * step * 0.6, pz = z + (R() - 0.5) * step * 0.6;
    if (!inPoly(px, pz, poly) || out.some((q) => inPoly(px, pz, q))) continue;
    if (paths.some(([pts, w]) => distPath(px, pz, pts) < w / 2 + gap)) continue;
    const ci = Math.floor(px / 3.4), cj = Math.floor(pz / 2.6), gn = green.filter((n) => K.B[n]);
    const c = gn.length && hash(cj + 17, ci - 5) < greenP ? gn[Math.floor(hash(ci + 3, cj + 9) * gn.length)] : names[Math.floor(hash(ci, cj) * names.length)];
    if (R() < shrubP) sh.push([px, pz]); else (groups[c] ??= []).push([px, pz]);
  }
  for (const [c, pts] of Object.entries(groups)) { const g = !FLOWERS[c]; const [r, h, n, w] = g ? gr : fl; ferns(K.B[c], pts, { r, h, n, w, y: y + 0.02 }); }
  if (sh.length) K.shrubs(sh, shs[0], shs[1]);
  return { shrubs: sh.length };
}
// garden gate pier (hort-garden-gate): limestone base, brick shaft with two herringbone panels per face, stone cap and dome, plaque
export function gatePier(K, x, z, a = 0, { w = 0.78, h = 1.95, plaque = true } = {}) {
  const { B } = K, c = Math.cos(a), s = Math.sin(a), hw = w / 2;
  K.obox(B.stone, x, z, a, hw + 0.06, hw + 0.06, 0, 0.32);
  K.obox(B.brick, x, z, a, hw, hw, 0.32, h);
  for (let k = 0; k < 4; k++) { // herringbone panels, slightly sunk look (proud by 1 cm)
    const ang = a + (k * Math.PI) / 2, nx = Math.sin(ang), nz = -Math.cos(ang), ex = Math.cos(ang), ez = Math.sin(ang), o = hw + 0.012;
    for (const [y0, y1] of [[0.52, 1.12], [1.24, 1.66]]) {
      if (plaque && k === 0 && y0 > 1) continue;
      const P = (u, yy) => [x + nx * o + ex * u, yy, z + nz * o + ez * u], q = hw - 0.11;
      B.hpanel.q(P(q, y0), P(-q, y0), P(-q, y1), P(q, y1), 1, 1, [[0, 0], [0.55, 0], [0.55, (y1 - y0) * 0.9], [0, (y1 - y0) * 0.9]]);
    }
    if (plaque && k === 0) { const P = (u, yy) => [x + nx * (o + 0.02) + ex * u, yy, z + nz * (o + 0.02) + ez * u]; B.plaque.q(P(0.25, 1.26), P(-0.25, 1.26), P(-0.25, 1.62), P(0.25, 1.62), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  }
  K.obox(B.stone, x, z, a, hw + 0.09, hw + 0.09, h, h + 0.13);
  K.obox(B.stone, x, z, a, hw - 0.04, hw - 0.04, h + 0.13, h + 0.22);
  const n = 10, yb = h + 0.22; for (let i = 0; i < 4; i++) { const t0 = i / 4, t1 = (i + 1) / 4; K.cyl(B.stone, x, z, (hw - 0.08) * Math.cos(t0 * 1.45), yb + 0.3 * Math.sin(t0 * 1.45), yb + 0.3 * Math.sin(t1 * 1.45), n, Math.max(0.02, (hw - 0.08) * Math.cos(t1 * 1.45))); }
}
// timber lattice screen between a and b (hort-garden-pavilions): square posts every <=2.4 m, slatted lower panel, open lattice band, top rail
export function lattice(K, a, b, { h = 2.3, buf = 'timber', post = 0.13, sl = 0.045, gap = 0.11 } = {}) {
  const B = K.B[buf], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = Math.max(1, Math.ceil(L / 2.4));
  const at = (t) => [a[0] + d[0] * t, a[1] + d[1] * t], ang = Math.atan2(d[1], d[0]);
  for (let i = 0; i <= n; i++) { const [x, z] = at((i * L) / n); K.obox(B, x, z, ang, post / 2, post / 2, 0, h + 0.08); }
  for (const [y, t] of [[h - 0.08, 0.08], [h * 0.68, 0.06], [0.12, 0.06]]) { const [x, z] = at(L / 2); K.obox(B, x, z, ang, L / 2, 0.03, y, y + t); }
  for (let t = post; t < L - post; t += sl + gap) { const [x, z] = at(t + sl / 2); K.obox(B, x, z, ang, sl / 2, 0.012, 0.18, h * 0.68); }
  for (let t = post; t < L - post; t += 0.3) { const [x, z] = at(t + 0.02); K.obox(B, x, z, ang, 0.02, 0.012, h * 0.68, h - 0.08); }
  for (let y = h * 0.68 + 0.3; y < h - 0.12; y += 0.3) { const [x, z] = at(L / 2); K.obox(B, x, z, ang, L / 2, 0.012, y, y + 0.035); }
}

// dense clipped foliage (spirea, barberry, yew): a canvas of overlapping small leaves, opaque, for shrub domes
export function foliageTex({ base = [70, 100, 44], seed = 5 } = {}) {
  return canvasTex(256, 256, (g, w, h) => {
    let z = seed * 7919 + 1; const R = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    const sh = (k) => `rgb(${base.map((c) => Math.max(0, Math.min(255, Math.round(c * k)))).join(',')})`;
    g.fillStyle = sh(0.45); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const x = R() * w, y = R() * h, r = 2 + R() * 4.5, a = R() * Math.PI, k = 0.55 + R() * 0.75;
      g.fillStyle = sh(k); g.beginPath(); g.ellipse(x, y, r, r * 0.5, a, 0, 6.283); g.fill();
      if (x < 8 || y < 8) { g.beginPath(); g.ellipse(x + w, y + h, r, r * 0.5, a, 0, 6.283); g.fill(); }
    }
  });
}
export function foliageMat(o) { return std({ map: foliageTex(o), roughness: 0.9 }); }
// shrubs as lumpy leaf domes (opaque crust in `crust`) with spray tips round the rim (`tips`, a leafMat) to break the outline
export function bushes(crust, tips, pts, r = 0.7, h = 1.0, { y = 0 } = {}) {
  const NL = 8, NA = 4;
  for (const [x, z] of pts) {
    const s = Math.abs(Math.sin(x * 12.9898 + z * 78.233)), rr = r * (0.85 + s * 0.3), hh = h * (0.85 + (1 - s) * 0.3);
    const P = (i, j) => { const a = (i / NL) * 6.283 + s, t = (j / NA) * 1.5708, k = 1 + 0.13 * Math.sin(i * 2.7 + j * 1.9 + s * 9);
      return [x + Math.cos(a) * Math.cos(t) * rr * k, y + 0.02 + Math.sin(t) * hh * k, z + Math.sin(a) * Math.cos(t) * rr * k]; };
    for (let i = 0; i < NL; i++) for (let j = 0; j < NA; j++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
      crust.q(a, b, c, d, 1, 1, [[i / NL * 2, j / NA], [(i + 1) / NL * 2, j / NA], [(i + 1) / NL * 2, (j + 1) / NA], [i / NL * 2, (j + 1) / NA]]);
    }
    if (tips) ferns(tips, [[x, z]], { r: rr * 1.12, h: hh * 0.95, n: 9, w: 0.75, y });
  }
}
// replace K.shrubs with leaf domes of the given material names
export function domeShrubs(K, crust = 'bush', tips = 'leaf') { K.shrubs = (pts, r = 0.6, h = 0.8) => bushes(K.B[crust], K.B[tips], pts, r, h); }
