// academic-eng helper kit (phys, frny, hamp): the Stadium-Mall "st" frame, walls with holes, cornice sweeps, union-of-hip roofs
// with crease-tested tile caps, canvas textures (steel window atlas, glass block, doors, limestone name panels, copper patina,
// far-LOD bay) and site props (Purdue lantern posts, bollards + chain, benches, bins, bike racks, shrubs). Lives in lib/ so the
// hotspot glob skips it.
import { fillPoly, inPoly } from './common.js';
import { canvasTex, sharedTex, makeFace, fq, fRevS, fRevY, fBox, xBox, rBox, tube, vCyl, blob } from './g7-extras-kit.js';
import { rng } from './common.js';

// ------------------------------------------------------------------ frame: s along U (NW), t along V (NE); world = s*U + t*V
export const U = [-0.6363383, -0.7714101], V = [0.7714101, -0.6363383];
export const W = (s, t) => [s * U[0] + t * V[0], s * U[1] + t * V[1]];
export const W3 = (s, y, t) => { const p = W(s, t); return [p[0], y, p[1]]; };
export const ST = (x, z) => [x * U[0] + z * U[1], x * V[0] + z * V[1]];
export const WR = (ring) => ring.map(([s, t]) => W(s, t));
// wall face along st a->b, normal out of the st ring
export const stFace = (a, b, ring) => makeFace(W(a[0], a[1]), W(b[0], b[1]), WR(ring));
// face along st a->b with an explicit outward side: +1 = right of a->b seen from above in st (st is a proper rotation of xz)
export function stFaceN(a, b, side = 1) {
  const A = W(a[0], a[1]), B = W(b[0], b[1]), dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), u = [dx / L, dz / L];
  const n = side > 0 ? [-u[1], u[0]] : [u[1], -u[0]];
  return { A, B, L, u, n, P: (s, y, o = 0) => [A[0] + u[0] * s + n[0] * o, y, A[1] + u[1] * s + n[1] * o] };
}
export const stBox = (buf, s0, s1, t0, t1, y0, y1, k = 1) => xBox(buf, [W(s0, t0), W(s1, t0), W(s1, t1), W(s0, t1)], y0, y1, k);
export const stFill = (buf, ring, y, k = 0.25) => fillPoly(buf, WR(ring), y, k);

// ------------------------------------------------------------------ walls
// wall with rectangular holes [s0,y0,s1,y1] (grid cells, continuous uv); k = [ku, kv, v0]
export function holey(buf, f, s0, s1, y0, y1, holes, k, o = 0) {
  const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > s0 && h[0] < s1);
  const xs = [...new Set([s0, s1, ...hs.flatMap((h) => [Math.max(s0, h[0]), Math.min(s1, h[2])])])].sort((a, b) => a - b);
  const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    if (xs[i + 1] - xs[i] < 1e-4 || ys[j + 1] - ys[j] < 1e-4) continue;
    const cs = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
    if (hs.some((h) => cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3])) continue;
    fq(buf, f, xs[i], ys[j], xs[i + 1], ys[j + 1], o, k[0], k[1], k[2]);
  }
}
export function reveals(buf, f, s0, y0, s1, y1, dep, o = 0, k = 1) { fRevS(buf, f, s0, y0, y1, o, o - dep, k); fRevS(buf, f, s1, y0, y1, o, o - dep, k); fRevY(buf, f, s0, s1, y0, o, o - dep, k); fRevY(buf, f, s0, s1, y1, o, o - dep, k); }
// offset face (same line, o shifted)
export const shift = (f, d) => ({ ...f, P: (s, y, o = 0) => f.P(s, y, o + d) });

// atlas quad: cell (c, r) of a cols x rows atlas (flipY canvas: row 0 = top of the canvas)
export function atlasQ(buf, f, s0, y0, s1, y1, o, c, r, cols, rows) {
  const e = 0.003, u0 = c / cols + e, u1 = (c + 1) / cols - e, v1 = 1 - r / rows - e, v0 = 1 - (r + 1) / rows + e;
  buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}
export const UV01 = [[0, 0], [1, 0], [1, 1], [0, 1]];
// flip: mirror u so text reads the right way round on a face whose s runs right-to-left seen from outside
const UV10 = [[1, 0], [0, 0], [0, 1], [1, 1]];
export function texQ(buf, f, s0, y0, s1, y1, o, flip = false) { buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, flip ? UV10 : UV01); }

// half-disc fan ornament in a face plane (limestone shell): centre (s, y), radius r, depth d proud of o
export function fan(buf, f, s, y, r, o, d, seg = 8) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI, a1 = ((i + 1) / seg) * Math.PI, p0 = [s + Math.cos(a0) * r, y + Math.sin(a0) * r], p1 = [s + Math.cos(a1) * r, y + Math.sin(a1) * r];
    const c = f.P(s, y, o + d), q0 = f.P(p0[0], p0[1], o + d * 0.35), q1 = f.P(p1[0], p1[1], o + d * 0.35);
    buf.tri(c, q0, q1, [0.5, 0], [0, 1], [1, 1]);
    buf.q(f.P(p0[0], p0[1], o), f.P(p1[0], p1[1], o), q1, q0, 1, 1);
  }
  buf.q(f.P(s - r, y, o), f.P(s + r, y, o), f.P(s + r, y, o + d * 0.35), f.P(s - r, y, o + d * 0.35), 1, 1);
}

// ------------------------------------------------------------------ rings
// offset a closed [x,z] ring inward by d (negative = outward), mitred
export function inset(ring, d) {
  const n = ring.length, F = ring.map((a, i) => makeFace(a, ring[(i + 1) % n], ring));
  return ring.map((_, i) => {
    const f0 = F[(i - 1 + n) % n], f1 = F[i];
    const p0 = [f0.A[0] - f0.n[0] * d, f0.A[1] - f0.n[1] * d], p1 = [f1.A[0] - f1.n[0] * d, f1.A[1] - f1.n[1] * d];
    const den = f0.u[0] * f1.u[1] - f0.u[1] * f1.u[0]; if (Math.abs(den) < 1e-6) return p1;
    const t = ((p1[0] - p0[0]) * f1.u[1] - (p1[1] - p0[1]) * f1.u[0]) / den;
    return [p0[0] + f0.u[0] * t, p0[1] + f0.u[1] * t];
  });
}
const area = (r) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// convex vertex test for a closed [x,z] ring
export function convexAt(ring, i) {
  const n = ring.length, a = ring[(i - 1 + n) % n], b = ring[i], c = ring[(i + 1) % n];
  const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
  return cr * area(ring) > 0;
}
// sweep a profile [[o, y]...] (o outward of the wall line) round a closed [x,z] ring; skip(i) drops edge i
export function sweep(buf, ring, prof, ku = 1, kv = 1, skip) {
  const rings = prof.map(([o]) => inset(ring, -o)), n = ring.length, vacc = [0];
  for (let j = 1; j < prof.length; j++) vacc.push(vacc[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]));
  let uacc = 0;
  for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n, L = Math.hypot(ring[i1][0] - ring[i][0], ring[i1][1] - ring[i][1]);
    if (!skip || !skip(i)) for (let j = 0; j + 1 < prof.length; j++) {
      const A = rings[j][i], B = rings[j][i1], C = rings[j + 1][i1], D = rings[j + 1][i], y0 = prof[j][1], y1 = prof[j + 1][1];
      buf.q([A[0], y0, A[1]], [B[0], y0, B[1]], [C[0], y1, C[1]], [D[0], y1, D[1]], 1, 1, [[uacc * ku, vacc[j] * kv], [(uacc + L) * ku, vacc[j] * kv], [(uacc + L) * ku, vacc[j + 1] * kv], [uacc * ku, vacc[j + 1] * kv]]);
    }
    uacc += L;
  }
}
// modillions (brackets) under a cornice soffit round a ring: every `step` m, box w x h x (o0..o1) at y0..y1, clear of corners
export function modillions(buf, ring, step, w, o0, o1, y0, y1, skip) {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    if (skip && skip(i)) continue;
    const f = makeFace(ring[i], ring[(i + 1) % n], ring), m0 = convexAt(ring, i) ? 0.35 : o1 + 0.1, m1 = convexAt(ring, (i + 1) % n) ? 0.35 : o1 + 0.1;
    const usable = f.L - m0 - m1; if (usable < step) continue;
    const k = Math.floor(usable / step), pad = (usable - k * step) / 2 + step / 2;
    for (let j = 0; j < k; j++) { const s = m0 + pad + j * step; fBox(buf, f, s - w / 2, s + w / 2, o0, o1, y0, y1, 1); }
  }
}

// ------------------------------------------------------------------ hip roofs (st rectangles; union by depth; caps on creases only)
// r = { s0, s1, t0, t1, eave, ov, pitch (deg), topY }; tile uv: u along the eave (ku per m), v up the slope (kv per m)
export function hipRoof(tile, top, r, ku = 1 / 4, kv = 1 / 5.92) {
  const { s0, s1, t0, t1, eave, ov = 0, pitch = 22, topY } = r, k = Math.tan((pitch * Math.PI) / 180), cs = Math.cos((pitch * Math.PI) / 180);
  const S0 = s0 - ov, S1 = s1 + ov, T0 = t0 - ov, T1 = t1 + ov, dm = Math.min(S1 - S0, T1 - T0) / 2;
  const d = Math.min((topY - eave) / k, dm), Y = eave + d * k, a = [S0 + d, S1 - d, T0 + d, T1 - d];
  const sides = [ // outer edge, inner edge, outward normal (world xz)
    [[S0, T0], [S1, T0], [a[0], a[2]], [a[1], a[2]], [-V[0], -V[1]]],
    [[S1, T0], [S1, T1], [a[1], a[2]], [a[1], a[3]], U],
    [[S1, T1], [S0, T1], [a[1], a[3]], [a[0], a[3]], V],
    [[S0, T1], [S0, T0], [a[0], a[3]], [a[0], a[2]], [-U[0], -U[1]]],
  ];
  for (const [o0, o1, i0, i1, n] of sides) {
    const rt = [n[1], -n[0]], uu = (p) => { const w = W(p[0], p[1]); return (w[0] * rt[0] + w[1] * rt[1]) * ku; };
    const vv = (d / cs) * kv;
    if (tile) tile.q(W3(o0[0], eave, o0[1]), W3(o1[0], eave, o1[1]), W3(i1[0], Y, i1[1]), W3(i0[0], Y, i0[1]), 1, 1, [[uu(o0), 0], [uu(o1), 0], [uu(i1), vv], [uu(i0), vv]]);
  }
  if (top && a[1] - a[0] > 0.01 && a[3] - a[2] > 0.01) stFill(top, [[a[0], a[2]], [a[1], a[2]], [a[1], a[3]], [a[0], a[3]]], Y, 0.3);
  const L = [[[S0, eave, T0], [a[0], Y, a[2]]], [[S1, eave, T0], [a[1], Y, a[2]]], [[S1, eave, T1], [a[1], Y, a[3]]], [[S0, eave, T1], [a[0], Y, a[3]]]];
  if (a[1] - a[0] > 0.01) { L.push([[a[0], Y, a[2]], [a[1], Y, a[2]]]); if (a[3] - a[2] > 0.01) L.push([[a[0], Y, a[3]], [a[1], Y, a[3]]]); }
  if (a[3] - a[2] > 0.01) { L.push([[a[1], Y, a[2]], [a[1], Y, a[3]]]); if (a[1] - a[0] > 0.01) L.push([[a[0], Y, a[2]], [a[0], Y, a[3]]]); }
  const h = (s, t) => (s < S0 || s > S1 || t < T0 || t > T1 ? -1e9 : Math.min(eave + Math.min(s - S0, S1 - s, t - T0, T1 - t) * k, Y));
  return { h, lines: L, Y, S0, S1, T0, T1 };
}
// tile caps along every hip/ridge line that is a real crease of the union of roofs (segments ~1.5 m)
export function hipCaps(buf, roofs, r = 0.12, extraH) {
  const H = (s, t) => Math.max(...roofs.map((o) => o.h(s, t)), extraH ? extraH(s, t) : -1e9), e = 0.3, seen = new Set();
  for (const R of roofs) for (const [a, b] of R.lines) {
    const key = [...a, ...b].map((v) => v.toFixed(1)).join(','), key2 = [...b, ...a].map((v) => v.toFixed(1)).join(',');
    if (seen.has(key) || seen.has(key2)) continue; seen.add(key);
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]), N = Math.max(1, Math.round(len / 1.5));
    let run = null;
    const flush = () => { if (run) { tube(buf, W3(run[0][0], run[0][1] + r * 0.35, run[0][2]), W3(run[1][0], run[1][1] + r * 0.35, run[1][2]), r, 6); run = null; } };
    for (let i = 0; i < N; i++) {
      const p = a.map((v, j) => v + ((b[j] - v) * i) / N), q = a.map((v, j) => v + ((b[j] - v) * (i + 1)) / N), m = a.map((v, j) => v + ((b[j] - v) * (i + 0.5)) / N);
      const Hm = H(m[0], m[2]);
      const crease = Hm <= m[1] + 0.03 && [[1, 0], [0, 1]].some(([ds, dt]) => H(m[0] + ds * e, m[2] + dt * e) + H(m[0] - ds * e, m[2] - dt * e) < 2 * Hm - 0.02);
      if (crease) { if (run) run[1] = q; else run = [p, q]; } else flush();
    }
    flush();
  }
}

// ------------------------------------------------------------------ canvas textures
const noise = (g, w, h, R, n, rgb, a, s0 = 1, s1 = 4) => { for (let i = 0; i < n; i++) { const v = R(); g.fillStyle = `rgba(${rgb(v)},${a})`; g.fillRect(R() * w, R() * h, s0 + R() * s1, s0 + R() * s1); } };
// steel sash window atlas 4 x 2 cells (256 x 512): row 0 = 2 x 4 lights, row 1 = 2 x 3 lights; frame colour fr
// world: winAtlas, glassBlockTex, lightConcTex, mulchTex and membraneTex paint from their own seeded rng only, so identical calls share one canvas (sharedTex)
export function winAtlas(fr = '#2b2622', seed = 11) {
  return sharedTex(`phys-kit:winAtlas:${fr}:${seed}`, () => canvasTex(1024, 1024, (g) => {
    const R = rng(seed);
    for (let v = 0; v < 8; v++) {
      const x = (v & 3) * 256, y = (v >> 2) * 512, rows = v >> 2 ? 3 : 4, c = v & 3;
      const gr = g.createLinearGradient(0, y, 0, y + 512); gr.addColorStop(0, '#6d7d8c'); gr.addColorStop(0.45, '#3a4651'); gr.addColorStop(1, '#1c2228');
      g.fillStyle = gr; g.fillRect(x, y, 256, 512);
      if (c === 2) { g.fillStyle = 'rgba(255,218,160,.32)'; g.fillRect(x + 16, y + 200, 224, 300); g.fillStyle = 'rgba(255,244,220,.5)'; g.fillRect(x + 70, y + 30, 110, 10); }
      const blind = [0.22, 0.55, 0, 0.08, 0.4, 0, 0.7, 0.15][v];
      if (blind) { g.fillStyle = '#9d988e'; g.fillRect(x, y, 256, 512 * blind); g.fillStyle = 'rgba(0,0,0,.15)'; for (let k = 0; k < 512 * blind; k += 8) g.fillRect(x, y + k, 256, 2); }
      if (c === 3) { g.fillStyle = 'rgba(196,188,172,.75)'; g.fillRect(x + 14, y, 50, 512); g.fillRect(x + 192, y, 50, 512); }
      g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x, y + 512); g.lineTo(x + 256, y + 90); g.lineTo(x + 256, y + 200); g.lineTo(x + 70, y + 512); g.fill();
      noise(g, 256, 512, R, 0, () => '0,0,0', 0);
      // frame + muntins
      g.fillStyle = fr; const F = 16, m = 8;
      g.fillRect(x, y, 256, F); g.fillRect(x, y + 512 - F, 256, F); g.fillRect(x, y, F, 512); g.fillRect(x + 256 - F, y, F, 512);
      g.fillRect(x + 128 - m, y, 2 * m, 512);
      for (let k = 1; k < rows; k++) g.fillRect(x, y + (512 * k) / rows - m / 2 - (k === rows - 1 && rows === 4 ? 0 : 0), 256, m);
      if (rows === 4) g.fillRect(x, y + 256 - 6, 256, 12); // meeting rail
      g.fillStyle = 'rgba(255,255,255,.18)'; for (let k = 1; k < rows; k++) g.fillRect(x, y + (512 * k) / rows - m / 2, 256, 2); g.fillRect(x + 128 - m, y, 2, 512);
    }
  }, { repeat: false }));
}
// glass block: 1 m tile, 5 x 5 blocks of 0.2 m
export function glassBlockTex() {
  return sharedTex('phys-kit:glassBlock', () => canvasTex(512, 512, (g) => {
    const R = rng(4); g.fillStyle = '#56605f'; g.fillRect(0, 0, 512, 512); const b = 512 / 5; // dark teal-grey blocks (front photo: the strips read dark against the brick)
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const x = i * b + 4, y = j * b + 4, s = b - 8, gr = g.createRadialGradient(x + s / 2, y + s / 2, 4, x + s / 2, y + s / 2, s * 0.7);
      const k = R() * 14 | 0; gr.addColorStop(0, `rgb(${98 + k},${122 + k},${128 + k})`); gr.addColorStop(0.7, `rgb(${68 + k},${88 + k},${95 + k})`); gr.addColorStop(1, `rgb(${46 + k},${60 + k},${66 + k})`);
      g.fillStyle = gr; g.fillRect(x, y, s, s);
      g.strokeStyle = 'rgba(200,225,230,.14)'; g.lineWidth = 2; for (let q = 1; q < 6; q++) { g.beginPath(); g.moveTo(x + (q * s) / 6, y + 3); g.lineTo(x + (q * s) / 6, y + s - 3); g.stroke(); }
    }
  }));
}
// pair of bronze doors with glass and a transom, clamped 0..1
export function doorTex(fr = '#3b3029') {
  return canvasTex(256, 400, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, '#55606b'); gr.addColorStop(1, '#1e2328'); g.fillStyle = gr; g.fillRect(0, 0, 256, 400);
    g.fillStyle = 'rgba(255,220,170,.18)'; g.fillRect(20, 150, 216, 230);
    g.fillStyle = fr; g.fillRect(0, 0, 256, 12); g.fillRect(0, 0, 12, 400); g.fillRect(244, 0, 12, 400); g.fillRect(0, 388, 256, 12);
    g.fillRect(0, 74, 256, 14); g.fillRect(122, 74, 12, 326); // transom bar + meeting stiles
    g.fillRect(12, 330, 110, 58); g.fillRect(134, 330, 110, 58); // kick panels
    g.fillStyle = '#b8a27a'; g.fillRect(98, 230, 18, 6); g.fillRect(140, 230, 18, 6); // pulls
    g.fillStyle = fr; g.fillRect(84, 12, 8, 62); g.fillRect(164, 12, 8, 62);
  }, { repeat: false });
}
// limestone panel with incised serif caps (spaced) and square medallions at the ends; aspect w:h metres
export function namePanelTex(text, wm, hm, { med = true, size = 0.62, stone = '#e3dac6', seed = 3 } = {}) {
  const W0 = 2048, H0 = Math.round((2048 * hm) / wm);
  return canvasTex(W0, H0, (g, w, h) => {
    const R = rng(seed); g.fillStyle = stone; g.fillRect(0, 0, w, h);
    noise(g, w, h, R, 9000, (v) => `${200 + v * 40 | 0},${192 + v * 38 | 0},${170 + v * 30 | 0}`, 0.25, 1, 3);
    g.strokeStyle = 'rgba(120,108,88,.35)'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16);
    for (let k = 1; k < 7; k++) { g.fillStyle = 'rgba(140,128,104,.25)'; g.fillRect((w * k) / 7, 0, 2, h); }
    const fs = Math.round(h * size); g.font = `${fs}px "Times New Roman", Georgia, serif`; g.textBaseline = 'middle';
    const chars = [...text], sp = fs * 0.55, widths = chars.map((c) => g.measureText(c).width), tot = widths.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
    let x = (w - tot) / 2;
    for (let i = 0; i < chars.length; i++) {
      g.fillStyle = 'rgba(70,60,45,.75)'; g.fillText(chars[i], x + 2, h / 2 + 3);
      g.fillStyle = '#a69a83'; g.fillText(chars[i], x, h / 2); x += widths[i] + sp;
    }
    if (med) for (const cx of [h * 0.7, w - h * 0.7]) { const s = h * 0.42; g.strokeStyle = 'rgba(110,98,80,.7)'; g.lineWidth = 6; g.strokeRect(cx - s / 2, h / 2 - s / 2, s, s); g.strokeRect(cx - s / 4, h / 2 - s / 4, s / 2, s / 2); }
  }, { repeat: false });
}
// weathered copper patina (dark green-grey with streaks), 2 m tile
export function copperTex(base = '#3e5a50', seed = 8) {
  return canvasTex(256, 256, (g, w, h) => {
    const R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = R() * w, l = 30 + R() * 200, v = R(); g.fillStyle = v < 0.5 ? 'rgba(110,150,130,.18)' : 'rgba(20,30,26,.22)'; g.fillRect(x, R() * h, 2 + R() * 5, l); }
    noise(g, w, h, R, 1400, (v) => `${60 + v * 60 | 0},${90 + v * 60 | 0},${80 + v * 50 | 0}`, 0.2, 1, 2);
  });
}
// decorative brick panel (basket weave) with a soldier course frame; wm x hm metres per tile, clamped
export function spandrelTex(wm = 1.55, hm = 1.8, seed = 6) {
  const pw = 256, ph = Math.round((256 * hm) / wm);
  return canvasTex(pw, ph, (g, w, h) => {
    const R = rng(seed); g.fillStyle = '#b9ab98'; g.fillRect(0, 0, w, h);
    const b = 22, brick = (x, y, bw, bh) => { const q = R(), dk = R() < 0.15 ? 0.75 : 1; g.fillStyle = `rgb(${(128 + q * 34) * dk | 0},${(58 + q * 18) * dk | 0},${(42 + q * 12) * dk | 0})`; g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3); };
    for (let x = 0; x < w; x += 12) { brick(x, 0, 12, b); brick(x, h - b, 12, b); }
    for (let y = b; y < h - b; y += 12) { brick(0, y, b, 12); brick(w - b, y, b, 12); }
    for (let i = 0; b + i * 36 < w - b; i++) for (let j = 0; b + j * 36 < h - b; j++) {
      const x = b + i * 36, y = b + j * 36;
      if ((i + j) % 2) for (let k = 0; k < 3; k++) brick(x, y + k * 12, 36, 12); else for (let k = 0; k < 3; k++) brick(x + k * 12, y, 12, 36);
    }
  }, { repeat: false });
}
// far-LOD facade tile: bw x hTot metres; bands [[y0,y1,css]], wins [[x0,x1,y0,y1,css?]]
export function farTex(bw, hTot, base, bands, wins) {
  return canvasTex(128, 512, (g, w, h) => {
    const X = (m) => (m / bw) * w, Y = (m) => h - (m / hTot) * h;
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (const [y0, y1, c] of bands) { g.fillStyle = c; g.fillRect(0, Y(y1), w, Y(y0) - Y(y1)); }
    for (const [x0, x1, y0, y1, c] of wins) { g.fillStyle = c || '#262c33'; g.fillRect(X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1)); }
  });
}
export function mulchTex() { return sharedTex('phys-kit:mulch', () => canvasTex(256, 256, (g) => { const R = rng(5); g.fillStyle = '#4a3326'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1600; i++) { const v = R(); g.fillStyle = `rgb(${60 + v * 50 | 0},${40 + v * 30 | 0},${28 + v * 20 | 0})`; g.fillRect(R() * 256, R() * 256, 2 + R() * 6, 1 + R() * 2); } })); }
// light broom-finished site concrete, 2 m score joints, tile 4 m (fillPoly uv 0.25)
export function lightConcTex() {
  return sharedTex('phys-kit:lightConc', () => canvasTex(512, 512, (g, w, h) => {
    const R = rng(9); g.fillStyle = '#d3d0c8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 170 + R() * 70 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 6},.18)`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(120,115,105,.06)'; g.beginPath(); g.arc(R() * w, R() * h, 10 + R() * 40, 0, 6.283); g.fill(); }
    g.fillStyle = 'rgba(95,92,86,.75)'; for (let k = 0; k < 2; k++) { const p = k * w / 2; g.fillRect(p, 0, 2, h); g.fillRect(0, p, w, 2); }
  }));
}
export function membraneTex() { return sharedTex('phys-kit:membrane', () => canvasTex(256, 256, (g) => { const R = rng(12); g.fillStyle = '#9b9994'; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, R, 2500, (v) => `${130 + v * 50 | 0},${128 + v * 50 | 0},${124 + v * 50 | 0}`, 0.3, 1, 3); g.fillStyle = 'rgba(60,60,60,.25)'; for (let k = 0; k < 256; k += 64) g.fillRect(0, k, 256, 2); })); }

// ------------------------------------------------------------------ props (world x, z)
// Purdue black lantern post (~3.9 m): fluted base, slim pole, clear lantern, dark cap with finial
export function lantern(dark, glass, x, z, h = 3.6) {
  vCyl(dark, x, z, 0.17, 0, 0.12, 10); vCyl(dark, x, z, 0.13, 0.12, 0.75, 10, undefined, 0.09);
  vCyl(dark, x, z, 0.055, 0.75, h - 0.55, 8); vCyl(dark, x, z, 0.13, h - 0.55, h - 0.47, 10, undefined, 0.1);
  vCyl(glass, x, z, 0.13, h - 0.47, h - 0.05, 8, undefined, 0.19);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; tube(dark, [x + Math.cos(a) * 0.13, h - 0.47, z + Math.sin(a) * 0.13], [x + Math.cos(a) * 0.19, h - 0.05, z + Math.sin(a) * 0.19], 0.012, 3); }
  vCyl(dark, x, z, 0.25, h - 0.05, h + 0.05, 10, undefined, 0.22); vCyl(dark, x, z, 0.22, h + 0.05, h + 0.3, 10, undefined, 0.03);
  vCyl(dark, x, z, 0.025, h + 0.3, h + 0.42, 6);
}
export function bollard(dark, x, z, h = 0.95) { vCyl(dark, x, z, 0.085, 0, h, 8); vCyl(dark, x, z, 0.11, 0.06, 0.16, 8); vCyl(dark, x, z, 0.1, h - 0.14, h - 0.06, 8); blob(dark, [x, h + 0.06, z], 0.085, 0.085, 0.085); }
export function chain(dark, a, b, y, sag = 0.18, r = 0.014) {
  const N = 5; let p = [a[0], y, a[1]];
  for (let i = 1; i <= N; i++) { const t = i / N, q = [a[0] + (b[0] - a[0]) * t, y - sag * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t]; tube(dark, p, q, r, 4); p = q; }
}
// black metal campus bench (seat slats, back, cast ends), yaw = direction the sitter faces (radians, about +y)
export function bench(dark, x, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, w) => [x + c * u - s * w, z + s * u + c * w];
  for (let k = 0; k < 4; k++) { const [cx, cz] = P(0.1 - k * 0.11, 0); rBox(dark, cx, cz, 0.045, 0.9, -yaw, 0.42, 0.46, 1); }
  for (let k = 0; k < 3; k++) { const [cx, cz] = P(-0.3 - k * 0.025, 0); rBox(dark, cx, cz, 0.015, 0.9, -yaw, 0.55 + k * 0.12, 0.62 + k * 0.12, 1); }
  for (const w of [-0.85, 0.85]) { const [cx, cz] = P(-0.05, w); rBox(dark, cx, cz, 0.28, 0.03, -yaw, 0, 0.44, 1); const [bx, bz] = P(-0.33, w); rBox(dark, bx, bz, 0.03, 0.03, -yaw, 0.44, 0.9, 1); }
}
export function bin(dark, x, z) { vCyl(dark, x, z, 0.27, 0, 0.92, 10); vCyl(dark, x, z, 0.3, 0.92, 1.0, 10, undefined, 0.2); }
// bicycle (world x,z; yaw along the bike), frame buffer col
export function bike(dark, col, x, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, y) => [x + c * u, y, z + s * u];
  for (const u of [-0.52, 0.52]) for (let k = 0; k < 10; k++) { const a0 = (k / 10) * Math.PI * 2, a1 = ((k + 1) / 10) * Math.PI * 2, r = 0.34; tube(dark, P(u + Math.cos(a0) * r, 0.34 + Math.sin(a0) * r), P(u + Math.cos(a1) * r, 0.34 + Math.sin(a1) * r), 0.022, 3); }
  for (const [a, b] of [[[-0.52, 0.34], [-0.05, 0.36]], [[-0.05, 0.36], [0.4, 0.78]], [[-0.05, 0.36], [-0.18, 0.84]], [[-0.18, 0.84], [0.4, 0.78]], [[0.4, 0.78], [0.52, 0.34]], [[-0.52, 0.34], [-0.18, 0.84]]]) tube(col, P(a[0], a[1]), P(b[0], b[1]), 0.022, 4);
  tube(dark, P(0.4, 0.78), P(0.38, 0.98), 0.02, 4); const hx = [x + c * 0.38, z + s * 0.38]; tube(dark, [hx[0] - s * 0.28, 0.98, hx[1] + c * 0.28], [hx[0] + s * 0.28, 0.98, hx[1] - c * 0.28], 0.018, 4);
  rBox(dark, x - c * 0.2, z - s * 0.2, 0.13, 0.05, -yaw, 0.86, 0.92, 1);
}
// wave/hoop rack of n hoops along a (world) -> b, bikes parked perpendicular with probability p
export function bikeRack(metal, dark, cols, R, a, b, n, p = 0.6) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, yaw = Math.atan2(ux, -uz); // bikes perpendicular to the rack line
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? (i / (n - 1)) * L : 0, x = a[0] + ux * t, z = a[1] + uz * t, q0 = [x - uz * 0.35, z + ux * 0.35], q1 = [x + uz * 0.35, z - ux * 0.35];
    tube(metal, [q0[0], 0, q0[1]], [q0[0], 0.8, q0[1]], 0.025, 5); tube(metal, [q1[0], 0, q1[1]], [q1[0], 0.8, q1[1]], 0.025, 5); tube(metal, [q0[0], 0.8, q0[1]], [q1[0], 0.8, q1[1]], 0.025, 5);
    if (R() < p) bike(dark, cols[R() * cols.length | 0], x + ux * 0.18, z + uz * 0.18, yaw + (R() < 0.5 ? Math.PI : 0) + (R() - 0.5) * 0.1);
  }
  return yaw;
}
// shrubs along a world polyline in a bed w wide; mats = [buf...] chosen at random
export function shrubs(mats, R, pts, w, step, rMin = 0.35, rMax = 0.6, avoid) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
    for (let t = step * 0.5; t < L; t += step * (0.75 + R() * 0.5)) {
      const off = (R() - 0.5) * Math.max(0, w - 2 * rMin), x = x0 + ((x1 - x0) * t) / L + nx * off, z = z0 + ((z1 - z0) * t) / L + nz * off, r = rMin + R() * (rMax - rMin);
      if (avoid && avoid(x, z, r)) continue;
      blob(mats[R() * mats.length | 0], [x, r * 0.7, z], r, r * 0.85, r, R);
    }
  }
}
export { inPoly };
