// Shared helpers for Fowler Memorial House (fowler.js) and Hanley Hall (hanley.js), team dorms-w. Lives in lib/ so the hotspot glob skips it.
// Built on the g5 kit (K = kit(id, mats)): hip roofs over any footprint (eave ring, sloped planes, flat top, boxed soffit and fascia), clay
// tile material (Poly Haven clay_roof_tiles_02, CC0, loaded read-only from hifi/academic-core/), carved-stone lettering, metal panel and
// picket-fence textures, pipe railings, wall lanterns, arched dormers, playground and patio props.
import { DoubleSide } from 'three';
import { std, tex } from './common.js';
import { canvasTex, tube } from './g7-extras-kit.js';
import { upN, norm } from './g5-farwest-kit.js';

const TX = new Map();
const T = (u, srgb = true) => { const k = u + srgb; if (!TX.has(k)) TX.set(k, tex(u, { srgb })); return TX.get(k); };

// clay barrel tile (columns run down the slope: roof v = up-slope). One texture tile covers about 5 m (26 tiles across).
export function clayTile(color = 0xffffff, { rough = 0.85, ns = 0.9 } = {}) {
  const m = std({ map: T('hifi/academic-core/tile-col.jpg'), normalMap: T('hifi/academic-core/tile-nrm.jpg', false), roughnessMap: T('hifi/academic-core/tile-rgh.jpg', false), color, roughness: rough });
  m.normalScale.set(ns, -ns); return m;
}

// carved limestone frieze lettering: stone field, recessed dark letters with a light lower lip (arch128 "FOWLER HOUSE")
export function carvedTex(text, { w = 1024, h = 128, bg = '#d3c8ad', fg = '#5b5243', px = 74, sp = 14 } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.07)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${px}px Georgia, "Times New Roman", serif`; if ('letterSpacing' in g) g.letterSpacing = sp + 'px';
    g.fillStyle = 'rgba(255,255,250,.55)'; g.fillText(text, w / 2 + 2, h / 2 + 4);
    g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 2);
  }, { repeat: false });
}

// square metal wall panels: one panel per texture tile, darker reveal joints, faint per-panel sheen (Hanley link, champagne canopy)
export function panelTex({ bg = '#b4b8ba', joint = '#6f7477', n = 4 } = {}) {
  return canvasTex(256, 256, (g, w, h) => {
    const s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = Math.random() * 14 - 7; g.fillStyle = bg; g.fillRect(i * s, j * s, s, s); g.fillStyle = v > 0 ? `rgba(255,255,255,${v / 90})` : `rgba(0,0,0,${-v / 90})`; g.fillRect(i * s, j * s, s, s); }
    g.fillStyle = joint; for (let i = 0; i <= n; i++) { g.fillRect(i * s - 2, 0, 4, h); g.fillRect(0, i * s - 2, w, 4); }
  });
}

// black steel picket fence (alpha): top/bottom rails, square pickets every 0.125 m, 1.2 m tall; texture spans 1 m x 1.2 m
export function picketMat() {
  const t = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#fff';
    g.fillRect(0, 14, w, 9); g.fillRect(0, h - 30, w, 9);
    for (let i = 0; i < 8; i++) { const x = i * 32 + 13; g.fillRect(x, 4, 6, h - 10); g.beginPath(); g.moveTo(x - 2, 6); g.lineTo(x + 3, 0); g.lineTo(x + 8, 6); g.fill(); }
  });
  return std({ map: t, color: 0x1c1d1f, alphaTest: 0.5, side: DoubleSide, roughness: 0.5, metalness: 0.5 });
}

// vertical quad between plan points a, b ([x,z]) from y0 to y1 whose normal points along nOut ([x,z])
export function vq(buf, a, b, y0, y1, nOut, su = 1, sv = 1) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / (L || 1), (b[1] - a[1]) / (L || 1)];
  const n = [d[1], -d[0]]; let A = a, Bp = b; if (n[0] * nOut[0] + n[1] * nOut[1] < 0) { A = b; Bp = a; }
  buf.q([A[0], y0, A[1]], [Bp[0], y0, Bp[1]], [Bp[0], y1, Bp[1]], [A[0], y1, A[1]], 1, 1, [[0, y0 * sv], [L * su, y0 * sv], [L * su, y1 * sv], [0, y1 * sv]]);
}

// hip roof over any simple footprint `ring`: planes rise at `slope` from the wall line (height `wall`) inward by `inset` to a flat top
// (or a ridge when inset = half the width); eave overhang `ov` with a level boxed soffit and a fascia of height fh. Returns {yo, yi, ys, inner}.
export function hipRoof(K, ring, o) {
  const { B, F } = K, k = o.slope, ov = o.ov ?? 0.6, ins = o.inset, fh = o.fh ?? 0.25, n = ring.length;
  const sg = K.area(ring) > 0 ? 1 : -1, out = K.offsetRing(ring, -ov), inn = K.offsetRing(ring, ins);
  const yo = o.wall - ov * k, yi = o.wall + ins * k, ys = yo - fh, rb = B[o.roof ?? 'roof'], rf = F[o.roof ?? 'roof'], su = o.rsu ?? 0.2, sec = Math.hypot(1, k);
  const sb = B[o.soffit ?? 'soffit'], fb = B[o.fascia ?? 'fascia'];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = out[i], b = out[j], c = inn[j], d = inn[i];
    const e = norm([ring[j][0] - ring[i][0], ring[j][1] - ring[i][1]]), ni = [-e[1] * sg, e[0] * sg];
    const uv = (p) => [((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) * su, ((p[0] - a[0]) * ni[0] + (p[1] - a[1]) * ni[1]) * sec * su];
    let P = [[a[0], yo, a[1]], [b[0], yo, b[1]], [c[0], yi, c[1]], [d[0], yi, d[1]]], U = [a, b, c, d].map(uv);
    if (upN(P[0], P[1], P[2]) < 0) { P = [P[1], P[0], P[3], P[2]]; U = [U[1], U[0], U[3], U[2]]; }
    rb.q(...P, 1, 1, U); if (o.far !== false) rf.q(...P, 1, 1, U);
    if (o.noSoffit?.(i)) continue;
    // level soffit from the wall line out to the fascia (faces down), fascia band (faces out)
    let S = [[ring[i][0], ys, ring[i][1]], [ring[j][0], ys, ring[j][1]], [b[0], ys, b[1]], [a[0], ys, a[1]]];
    if (upN(S[0], S[1], S[2]) > 0) S = [S[1], S[0], S[3], S[2]];
    sb.q(...S, 0.5, 0.5);
    vq(fb, a, b, ys, yo + 0.04, [-ni[0], -ni[1]]);
  }
  if (o.top && ins > 0.05) K.fillPoly(B[o.top], inn, yi, 0.5);
  if (o.top && ins > 0.05 && o.far !== false) K.fillPoly(F[o.top], inn, yi, 0.5);
  return { yo, yi, ys, inner: inn, out };
}

// 3D pipe railing along pts [[x,y,z]...] (y = walking surface); top rail at h, mid rail, pickets every gap (0 = posts only)
export function railing(K, pts, { h = 0.9, gap = 0.12, r = 0.022, buf, mid = true } = {}) {
  const b = buf ?? K.B.iron;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], c = pts[i + 1], L = Math.hypot(c[0] - a[0], c[2] - a[2]);
    tube(b, [a[0], a[1] + h, a[2]], [c[0], c[1] + h, c[2]], r, 6);
    if (mid) tube(b, [a[0], a[1] + 0.12, a[2]], [c[0], c[1] + 0.12, c[2]], r * 0.7, 4);
    const np = Math.max(1, Math.round(L / 1.5));
    for (let k = 0; k <= np; k++) { const t = k / np, x = a[0] + (c[0] - a[0]) * t, z = a[2] + (c[2] - a[2]) * t, y = a[1] + (c[1] - a[1]) * t; K.cyl(b, x, z, r * 1.3, y, y + h, 6); }
    if (gap > 0) { const nq = Math.floor(L / gap); for (let k = 1; k < nq; k++) { const t = k / nq, x = a[0] + (c[0] - a[0]) * t, z = a[2] + (c[2] - a[2]) * t, y = a[1] + (c[1] - a[1]) * t; K.cyl(b, x, z, 0.009, y + 0.12, y + h, 3); } }
  }
}

// black wall lantern on a bracket (arch128 sconces): face f at s, mounted at y
export function sconce(K, f, s, y, { o = 0 } = {}) {
  const { B } = K, p = f.P(s, y, o + 0.22), q = f.P(s, y + 0.05, o + 0.06), ang = Math.atan2(f.e[1], f.e[0]);
  K.obox(B.iron, q[0], q[2], ang, 0.05, 0.08, y - 0.05, y + 0.12);
  K.obox(B.iron, (p[0] + q[0]) / 2, (p[2] + q[2]) / 2, ang, 0.025, 0.1, y + 0.04, y + 0.08);
  K.cyl(B.iron, p[0], p[2], 0.11, y - 0.32, y - 0.27, 4, 0.08); K.cyl(B.lampglass, p[0], p[2], 0.09, y - 0.27, y + 0.05, 4, 0.12);
  K.cyl(B.iron, p[0], p[2], 0.14, y + 0.05, y + 0.18, 4, 0.03);
}

// segmental-arched dormer on a sloped roof plane: face-frame f along the eave (o = inward distance from the wall line), roof height at the
// wall line `wall`, slope k. Front at inward distance d0, width w, cheek height to the springing hs, arch rise ar; 3-light window.
export function archDormer(K, f, s, d0, wall, k, { w = 2.4, hs = 1.15, ar = 0.35, roof = 'roof', side = 'dsash', front = 'dfront', winTint = [0.18, 0.2, 0.22] } = {}) {
  const { B } = K, y0 = wall + d0 * k, ysp = y0 + hs, P = (u, y, d) => f.P(s + u, y, -d), N = 9, hw = w / 2;
  const yArc = (u) => ysp + ar * Math.sqrt(Math.max(0, 1 - (u / hw) ** 2)) * 0.98 + 0.02; // elliptical segment
  const dEnd = (y) => (y - wall) / k + 0.2; // where a level line at y meets the main roof plane
  // front wall: panel under the window, frame posts, window, arched tympanum
  const ww = w - 0.5, wy0 = y0 + 0.25, wy1 = ysp - 0.05;
  B[front].q(P(-hw, y0 - 0.2, d0), P(hw, y0 - 0.2, d0), P(hw, wy0, d0), P(-hw, wy0, d0), 1, 1);
  for (const [u0, u1] of [[-hw, -ww / 2], [ww / 2, hw]]) B[front].q(P(u0, wy0, d0), P(u1, wy0, d0), P(u1, ysp, d0), P(u0, ysp, d0), 1, 1);
  for (let i = 0; i < N; i++) { const u0 = -hw + (w * i) / N, u1 = -hw + (w * (i + 1)) / N; B[front].q(P(u0, ysp, d0), P(u1, ysp, d0), P(u1, yArc(u1), d0), P(u0, yArc(u0), d0), 1, 1); }
  for (let i = 0; i < 3; i++) { const a = -ww / 2 + (ww * i) / 3, b = a + ww / 3; K.quad(B.glass, { P: (ss, y, o) => P(ss, y, d0 + 0.08 - o) }, a + 0.04, wy0 + 0.04, b - 0.04, wy1 - 0.04, 0, 1, 1, winTint); }
  for (let i = 0; i <= 3; i++) { const a = -ww / 2 + (ww * i) / 3; B.dsash.q(P(a - 0.04, wy0, d0 - 0.01), P(a + 0.04, wy0, d0 - 0.01), P(a + 0.04, wy1, d0 - 0.01), P(a - 0.04, wy1, d0 - 0.01), 1, 1); }
  for (const y of [wy0, wy1 - 0.06, (wy0 + wy1) / 2]) B.dsash.q(P(-ww / 2, y, d0 - 0.01), P(ww / 2, y, d0 - 0.01), P(ww / 2, y + 0.06, d0 - 0.01), P(-ww / 2, y + 0.06, d0 - 0.01), 1, 1);
  // cheeks: triangles from the front corner down the roof plane
  for (const sd of [-1, 1]) { const u = sd * hw, d1 = dEnd(ysp); const t = [P(u, y0 - 0.2, d0), P(u, ysp, d0), P(u, ysp, d1)]; B[side].tri(...(sd > 0 ? t : [t[0], t[2], t[1]]), [0, 0], [0, 1], [1, 1]); }
  // barrel roof with a small front overhang, run back until it is buried in the main roof
  const r0 = d0 - 0.25, rr = 0.12;
  for (let i = 0; i < N; i++) {
    const ua = -hw - rr + ((w + 2 * rr) * i) / N, ub = -hw - rr + ((w + 2 * rr) * (i + 1)) / N, ya = yArc(Math.max(-hw, Math.min(hw, ua))) + 0.08, yb = yArc(Math.max(-hw, Math.min(hw, ub))) + 0.08;
    const da = dEnd(ya), db = dEnd(yb), q = [P(ua, ya, r0), P(ub, yb, r0), P(ub, yb, db), P(ua, ya, da)];
    if (upN(q[0], q[1], q[2]) < 0) B[roof].q(q[1], q[0], q[3], q[2], 0.4, 0.4); else B[roof].q(...q, 0.4, 0.4);
  }
  // curved fascia under the roof edge
  for (let i = 0; i < N; i++) { const ua = -hw - rr + ((w + 2 * rr) * i) / N, ub = -hw - rr + ((w + 2 * rr) * (i + 1)) / N, ya = yArc(Math.max(-hw, Math.min(hw, ua))), yb = yArc(Math.max(-hw, Math.min(hw, ub))); B[side].q(P(ua, ya - 0.04, r0), P(ub, yb - 0.04, r0), P(ub, yb + 0.08, r0), P(ua, ya + 0.08, r0), 1, 1); }
}

// square brick chimney with a stone band, cap and two flue pots
export function chimney(K, x, z, a, y0, y1, { wd = 1.2, dp = 0.7, brick = 'brick', cap = 'stone' } = {}) {
  const { B } = K;
  K.obox(B[brick], x, z, a, wd / 2, dp / 2, y0, y1 - 0.35); K.obox(B[cap], x, z, a, wd / 2 + 0.06, dp / 2 + 0.06, y1 - 0.75, y1 - 0.62);
  K.obox(B[brick], x, z, a, wd / 2 + 0.04, dp / 2 + 0.04, y1 - 0.62, y1 - 0.2); K.obox(B[cap], x, z, a, wd / 2 + 0.1, dp / 2 + 0.1, y1 - 0.2, y1);
  const c = Math.cos(a), s = Math.sin(a); for (const u of [-wd / 4, wd / 4]) K.cyl(B.pot ?? B.dark, x + c * u, z + s * u, 0.13, y1, y1 + 0.45, 6, 0.11);
}

// black mesh cafe table with four chairs (arch163 patio)
export function cafeSet(K, x, z, a = 0) {
  const { B } = K;
  K.cyl(B.iron, x, z, 0.38, 0.72, 0.75, 10); K.cyl(B.iron, x, z, 0.03, 0, 0.72, 5); K.cyl(B.iron, x, z, 0.25, 0, 0.03, 6);
  for (let i = 0; i < 4; i++) { const q = a + (i * Math.PI) / 2, cx = x + Math.cos(q) * 0.72, cz = z + Math.sin(q) * 0.72;
    K.obox(B.iron, cx, cz, q, 0.22, 0.22, 0.43, 0.46); const bx = cx + Math.cos(q) * 0.22, bz = cz + Math.sin(q) * 0.22; K.obox(B.iron, bx, bz, q + Math.PI / 2, 0.22, 0.02, 0.46, 0.88);
    for (const [u, v] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) K.cyl(B.iron, cx + Math.cos(q) * u - Math.sin(q) * v, cz + Math.sin(q) * u + Math.cos(q) * v, 0.015, 0, 0.43, 3); }
}

// triangular shade sail on three black posts (commons Meredith South view, playground)
export function shadeSail(K, pts, { h = [3.2, 2.6, 3.0], mat = 'sail' } = {}) {
  const { B } = K, P = pts.map((p, i) => [p[0], h[i], p[1]]);
  B[mat].tri(P[0], P[1], P[2], [0, 0], [1, 0], [0.5, 1]); B[mat].tri(P[0], P[2], P[1], [0, 0], [0.5, 1], [1, 0]);
  for (let i = 0; i < 3; i++) { const c = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][2] + P[1][2] + P[2][2]) / 3], d = norm([P[i][0] - c[0], P[i][2] - c[1]]); K.cyl(B.iron, P[i][0] + d[0] * 0.4, P[i][2] + d[1] * 0.4, 0.06, 0, h[i] + 0.25, 6); }
}

// red clay pavers in running bond (0.2 x 0.1 m) framed by a 0.3 m concrete band on two edges; one texture tile = 4 m (arch163 patio)
// patio pavers, one 4 m texture tile (uv scale 0.25): light buff-pink clay pavers in running bond, a 0.3 m light concrete band on two edges
// (so the field reads as 4 m panels), and a darker red-brown accent field in each panel (arch163: sampled 186,167,154 / 213,189,170 field)
export function paverTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const px = w / 4, bd = Math.round(0.3 * px);
    g.fillStyle = '#cfc9bd'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.07)'; g.fillRect(Math.random() * w, Math.random() * bd, 2, 2); g.fillRect(Math.random() * bd, Math.random() * h, 2, 2); }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(bd - 1, 0, 1, h); g.fillRect(0, bd - 1, w, 1); // saw-cut joints
    const bw = 0.2 * px, bh = 0.1 * px, acc = [0.95 * px, 1.25 * px, 3.7 * px, 3.0 * px]; // accent field x0, y0, x1, y1
    for (let r = 0, y = bd; y < h; r++, y += bh) for (let x = bd - (r % 2) * bw / 2; x < w; x += bw) {
      const k = Math.random(), inA = x + bw / 2 > acc[0] && x + bw / 2 < acc[2] && y + bh / 2 > acc[1] && y + bh / 2 < acc[3];
      const c = inA ? [150 + k * 26, 96 + k * 18, 82 + k * 14] : [178 + k * 26, 150 + k * 20, 134 + k * 18];
      g.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; g.fillRect(Math.max(bd, x) + 1, y + 1, bw - 2 - (x < bd ? bd - x : 0), bh - 2);
    }
    g.fillStyle = 'rgba(70,52,44,.35)'; g.fillRect(acc[0] - 2, acc[1] - 2, acc[2] - acc[0] + 4, 3); g.fillRect(acc[0] - 2, acc[3] - 1, acc[2] - acc[0] + 4, 3); g.fillRect(acc[0] - 2, acc[1], 3, acc[3] - acc[1]); g.fillRect(acc[2] - 1, acc[1], 3, acc[3] - acc[1]); // soldier course
  });
}

// one fern frond (alpha cut-out): midrib up the middle, leaflets tapering to base and tip. v = 0 at the crown, 1 at the tip.
export function fernTex({ base = [62, 98, 44], seed = 3 } = {}) {
  return canvasTex(128, 512, (g, w, h) => {
    let z = seed; const R = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    for (let t = 0.04; t < 0.98; t += 0.026) {
      const y = h * (1 - t), len = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.8) * w * 0.47, k = 0.8 + R() * 0.4;
      g.fillStyle = `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`;
      for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + sg * len * 0.5, y - len * 0.42, w / 2 + sg * len, y - len * 0.3); g.quadraticCurveTo(w / 2 + sg * len * 0.55, y - len * 0.05, w / 2, y + h * 0.012); g.fill(); }
    }
    g.strokeStyle = `rgb(${base[0] * 0.7 | 0},${base[1] * 0.75 | 0},${base[2] * 0.6 | 0})`; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, h * 0.02); g.stroke();
  }, { repeat: false });
}
export function fernMat(o) { return std({ map: fernTex(o), alphaTest: 0.45, side: DoubleSide, roughness: 0.85 }); }

// leafy spray (alpha cut-out) for broadleaf / yew foundation shrubs: a twig with clustered small ovate leaves, widest mid-spray. v = 0 at the crown.
export function sprayTex({ base = [56, 86, 40], seed = 4 } = {}) {
  return canvasTex(128, 512, (g, w, h) => {
    let z = seed; const R = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    g.strokeStyle = 'rgb(58,46,32)'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, h * 0.04); g.stroke();
    for (let i = 0; i < 260; i++) {
      const t = 0.08 + R() * 0.9, spread = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.1)), 0.7) * w * 0.44, x = w / 2 + (R() * 2 - 1) * spread, y = h * (1 - t);
      const k = 0.62 + R() * 0.55 + (t - 0.5) * 0.25, a = (R() - 0.5) * 2.2, rl = 7 + R() * 7;
      g.fillStyle = `rgb(${Math.min(255, base[0] * k) | 0},${Math.min(255, base[1] * k) | 0},${Math.min(255, base[2] * k) | 0})`;
      g.beginPath(); g.ellipse(x, y, rl, rl * 0.48, a, 0, 6.283); g.fill();
    }
  }, { repeat: false });
}
export function leafMat(o) { return std({ map: sprayTex(o), alphaTest: 0.45, side: DoubleSide, roughness: 0.85 }); }
// Replace the kit's hex-frustum shrub blobs with leafy shrubs: a shrunk dark blob as the solid core, wrapped in arching leaf sprays and an upright crown.
// Needs a leafMat buffer (tudorMats/modernMats register `leaf`). Call right after kit(); every later K.shrubs call uses it.
export function leafyShrubs(K, buf = K.B.leaf) {
  const core = K.shrubs;
  K.shrubs = (pts, r = 0.6, h = 0.8) => {
    core(pts, r * 0.62, h * 0.78);
    ferns(buf, pts, { r: r * 1.12, h: h * 1.02, n: 11, w: 0.8 });
    ferns(buf, pts.map(([x, z]) => [x + 0.05, z - 0.04]), { r: r * 0.5, h: h * 1.18, n: 6, w: 0.9 });
  };
}

// fern / perennial rosettes: n arching fronds from a crown (two segments each: rise then droop). buf uses fernMat.
export function ferns(buf, pts, { r = 0.6, h = 0.55, n = 7, w = 0.32, y = 0 } = {}) { // y: base level (planters)
  for (const [x, z] of pts) {
    const a0 = (x * 12.9898 + z * 78.233) % 6.283, rr = r * (0.85 + (Math.abs(Math.sin(x * 3.7 + z)) * 0.3));
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * 6.283, c = Math.cos(a), s = Math.sin(a), px = -s * w * rr * 0.5, pz = c * w * rr * 0.5;
      const P0 = [x, y + 0.06, z], P1 = [x + c * rr * 0.55, y + h * (0.85 + (i % 3) * 0.08), z + s * rr * 0.55], P2 = [x + c * rr, y + h * 0.45, z + s * rr];
      const seg = (A, B, v0, v1, k0, k1) => buf.q([A[0] - px * k0, A[1], A[2] - pz * k0], [A[0] + px * k0, A[1], A[2] + pz * k0], [B[0] + px * k1, B[1], B[2] + pz * k1], [B[0] - px * k1, B[1], B[2] - pz * k1], 1, 1, [[0, v0], [1, v0], [1, v1], [0, v1]]);
      seg(P0, P1, 0, 0.55, 0.35, 1); seg(P1, P2, 0.55, 1, 1, 0.6);
    }
  }
}
