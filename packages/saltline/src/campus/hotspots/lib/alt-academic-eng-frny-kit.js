// academic-eng helper kit for Forney Hall (frny) and Hampton (hamp): canvas textures (ChE seal medallion, rough ashlar, dark
// louvres, blue reflective curtain wall, 2004 dark-bronze window atlas, pine-cone diamond lattice) and face-plane arch helpers
// (annulus sectors, the wall between a semicircle and its bounding rectangle, arch soffit, disc). Lives in lib/ so the hotspot
// glob skips it.
import { canvasTex } from './g7-extras-kit.js';
import { rng } from './common.js';

const noise = (g, w, h, R, n, col, a = 0.2, s0 = 1, s1 = 3) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${col(R())},${a})`; const s = s0 + R() * (s1 - s0); g.fillRect(R() * w, R() * h, s, s); } };

// ChE seal: limestone disc, ring legend, flask + gear relief; transparent outside the disc (alphaTest)
export function sealTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(31), c = w / 2; g.clearRect(0, 0, w, h);
    g.fillStyle = '#e6decb'; g.beginPath(); g.arc(c, c, c - 2, 0, 6.283); g.fill();
    noise(g, w, h, R, 4000, (v) => `${180 + v * 50 | 0},${172 + v * 46 | 0},${150 + v * 40 | 0}`, 0.25, 1, 3);
    g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.arc(c, c, c - 2, 0, 6.283); g.fill(); g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(95,85,68,.8)'; for (const [r, lw] of [[c - 8, 8], [c - 70, 5], [c - 80, 3]]) { g.lineWidth = lw; g.beginPath(); g.arc(c, c, r, 0, 6.283); g.stroke(); }
    const txt = 'SCHOOL OF CHEMICAL ENGINEERING \u2022 PURDUE UNIVERSITY \u2022 ', n = txt.length;
    g.font = 'bold 34px "Times New Roman", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2; g.save(); g.translate(c + Math.cos(a) * (c - 40), c + Math.sin(a) * (c - 40)); g.rotate(a + Math.PI / 2);
      g.fillStyle = 'rgba(60,52,40,.7)'; g.fillText(txt[i], 2, 2); g.fillStyle = '#9d907a'; g.fillText(txt[i], 0, 0); g.restore();
    }
    // gear ring
    g.fillStyle = 'rgba(110,98,80,.55)'; for (let k = 0; k < 20; k++) { const a = (k / 20) * 6.283; g.save(); g.translate(c + Math.cos(a) * 128, c + Math.sin(a) * 128); g.rotate(a); g.fillRect(-10, -12, 20, 24); g.restore(); }
    g.strokeStyle = 'rgba(110,98,80,.7)'; g.lineWidth = 10; g.beginPath(); g.arc(c, c, 116, 0, 6.283); g.stroke();
    // flask
    g.lineWidth = 9; g.strokeStyle = 'rgba(80,70,55,.8)'; g.beginPath(); g.moveTo(c - 18, c - 80); g.lineTo(c - 18, c - 20); g.lineTo(c - 62, c + 62); g.lineTo(c + 62, c + 62); g.lineTo(c + 18, c - 20); g.lineTo(c + 18, c - 80); g.stroke();
    g.fillStyle = 'rgba(150,138,115,.6)'; g.beginPath(); g.moveTo(c - 40, c + 22); g.lineTo(c - 58, c + 56); g.lineTo(c + 58, c + 56); g.lineTo(c + 40, c + 22); g.fill();
  }, { repeat: false });
}
// rough-faced (rock-faced) limestone ashlar: 0.6 m courses, block lengths 0.8-1.8 m; tile 4 m x 2.4 m
export function ashlarTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(17), cw = w / 4, sx = w / 4, ch = h / 4; g.fillStyle = '#9f9684'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) {
      let x = -R() * sx; const y = r * ch;
      while (x < w) {
        const L = (0.8 + R() * 1.0) * sx, v = R();
        const draw = (ox) => {
          const x0 = x + ox + 2, x1 = x + ox + L - 2;
          const gr = g.createLinearGradient(0, y, 0, y + ch); gr.addColorStop(0, `rgb(${222 + v * 18 | 0},${212 + v * 18 | 0},${190 + v * 14 | 0})`); gr.addColorStop(1, `rgb(${196 + v * 18 | 0},${186 + v * 16 | 0},${164 + v * 14 | 0})`);
          g.fillStyle = gr; g.fillRect(x0, y + 2, x1 - x0, ch - 4);
          for (let k = 0; k < 70; k++) { g.fillStyle = R() < 0.5 ? 'rgba(90,82,66,.16)' : 'rgba(255,250,236,.16)'; const bx = x0 + R() * (x1 - x0), by = y + 4 + R() * (ch - 8); g.beginPath(); g.ellipse(bx, by, 3 + R() * 9, 2 + R() * 5, R() * 3, 0, 6.283); g.fill(); }
          g.fillStyle = 'rgba(70,64,52,.25)'; g.fillRect(x0, y + ch - 7, x1 - x0, 5); g.fillStyle = 'rgba(255,250,236,.22)'; g.fillRect(x0, y + 2, x1 - x0, 4);
        };
        draw(0); if (x + L > w) draw(-w);
        x += L;
      }
    }
    void cw;
  });
}
// dark grey horizontal louvres (penthouse screens), tile 1 m
export function louvreTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#1d1f22'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { const gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#5b6066'); gr.addColorStop(0.6, '#33373b'); gr.addColorStop(1, '#141517'); g.fillStyle = gr; g.fillRect(0, y, w, 13); }
    g.fillStyle = '#121314'; g.fillRect(0, 0, 4, h);
  });
}
// blue reflective curtain wall cell 1.5 x 1.4 m (one tile), black pressure caps
export function cwTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#5a78a8'); gr.addColorStop(0.5, '#2a3d62'); gr.addColorStop(1, '#16223a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(190,210,240,.10)'; g.beginPath(); g.moveTo(0, h * 0.7); g.lineTo(w * 0.6, 0); g.lineTo(w, 0); g.lineTo(0, h); g.fill();
    g.fillStyle = '#0d0f12'; g.fillRect(0, 0, w, 10); g.fillRect(0, 0, 12, h);
  });
}
// 2004 addition windows: dark bronze frames, centre mullion, transom ~1/3 down; 4 cells (3 glass variants + louvre panel)
export function modWinAtlas(fr = '#231d18') {
  return canvasTex(1024, 256, (g) => {
    const R = rng(23);
    for (let c = 0; c < 4; c++) {
      const x = c * 256, W0 = 256, H0 = 256;
      if (c === 3) { g.fillStyle = '#1b1c1e'; g.fillRect(x, 0, W0, H0); for (let y = 10; y < H0 - 10; y += 12) { g.fillStyle = '#44484c'; g.fillRect(x + 10, y, W0 - 20, 7); } }
      else {
        const gr = g.createLinearGradient(0, 0, 0, H0); gr.addColorStop(0, '#6f8090'); gr.addColorStop(0.4, '#34404b'); gr.addColorStop(1, '#161b20'); g.fillStyle = gr; g.fillRect(x, 0, W0, H0);
        if (c === 1) { g.fillStyle = 'rgba(214,206,186,.55)'; g.fillRect(x + 12, 12, W0 - 24, 40 + R() * 40); }
        if (c === 2) { g.fillStyle = 'rgba(255,226,170,.16)'; g.fillRect(x + 20, 120, W0 - 40, 120); }
        g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x, 200); g.lineTo(x + 150, 0); g.lineTo(x + 190, 0); g.lineTo(x, 250); g.fill();
      }
      g.fillStyle = fr; g.fillRect(x, 0, W0, 10); g.fillRect(x, H0 - 10, W0, 10); g.fillRect(x, 0, 10, H0); g.fillRect(x + W0 - 10, 0, 10, H0);
      if (c !== 3) { g.fillRect(x + W0 / 2 - 5, 0, 10, H0); g.fillRect(x, 80, W0, 9); }
    }
  }, { repeat: false });
}
// pine-cone dome: diamond lattice in limestone, tile one diamond column (u) x one row (v)
export function coneTex() {
  return canvasTex(128, 128, (g, w, h) => {
    const R = rng(41); g.fillStyle = '#d6cdb9'; g.fillRect(0, 0, w, h);
    noise(g, w, h, R, 500, (v) => `${170 + v * 50 | 0},${162 + v * 46 | 0},${140 + v * 40 | 0}`, 0.3, 1, 3);
    g.strokeStyle = 'rgba(90,82,66,.75)'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w / 2, 0); g.lineTo(w, h / 2); g.lineTo(w / 2, h); g.closePath(); g.stroke();
    g.fillStyle = 'rgba(255,250,235,.25)'; g.beginPath(); g.moveTo(w / 2, 8); g.lineTo(w - 12, h / 2); g.lineTo(w / 2, h / 2); g.fill();
  });
}

// ------------------------------------------------------------------ face-plane arch helpers (f = makeFace-style face)
const pt = (c, ys, r, a) => [c + Math.cos(a) * r, ys + Math.sin(a) * r];
const uvq = (buf, f, P, o, k) => buf.q(f.P(P[0][0], P[0][1], o), f.P(P[1][0], P[1][1], o), f.P(P[2][0], P[2][1], o), f.P(P[3][0], P[3][1], o), 1, 1, P.map(([s, y]) => [s * k, y * k]));
// annulus sector r0..r1, angles a0..a1 (0 = +s, PI/2 = up), in the plane at offset o
export function ringQ(buf, f, c, ys, r0, r1, a0, a1, o = 0, k = 1) { uvq(buf, f, [pt(c, ys, r0, a0), pt(c, ys, r1, a0), pt(c, ys, r1, a1), pt(c, ys, r0, a1)], o, k); }
// voussoir ring of n blocks (n odd = keystone on top); stone blocks alternate with brick and stand proud by d
export function voussoirs(stone, brick, f, c, ys, r0, r1, n, o, d, k = 1, kb = k, ext = 0) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI, isS = i % 2 === 0, buf = isS ? stone : brick, oo = isS ? o + d : o, R1 = isS ? r1 + ext : r1;
    ringQ(buf, f, c, ys, r0, R1, a0, a1, oo, isS ? k : kb);
    if (isS && d > 0) { // block sides
      for (const a of [a0, a1]) { const p = pt(c, ys, r0, a), q = pt(c, ys, R1, a); buf.q(f.P(p[0], p[1], o), f.P(q[0], q[1], o), f.P(q[0], q[1], oo), f.P(p[0], p[1], oo), k, k); }
      const p = pt(c, ys, R1, a0), q = pt(c, ys, R1, a1); buf.q(f.P(p[0], p[1], o), f.P(q[0], q[1], o), f.P(q[0], q[1], oo), f.P(p[0], p[1], oo), k, k);
    }
  }
}
// wall in rect [c-hw, c+hw] x [ys, top] outside the circle radius r centred (c, ys); n segments per quarter side
export function arcFill(buf, f, c, ys, r, hw, top, o = 0, k = 1, n = 4) {
  const ac = Math.atan2(top - ys, hw), cuts = [0, ac, Math.PI - ac, Math.PI], A = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) A.push([cuts[j] + ((cuts[j + 1] - cuts[j]) * i) / n, cuts[j] + ((cuts[j + 1] - cuts[j]) * (i + 1)) / n]);
  const bnd = (a) => { const ca = Math.cos(a), sa = Math.sin(a); const tx = Math.abs(ca) > 1e-6 ? hw / Math.abs(ca) : 1e9, ty = sa > 1e-6 ? (top - ys) / sa : 1e9, t = Math.min(tx, ty); return [c + ca * t, ys + sa * t]; };
  for (const [a0, a1] of A) uvq(buf, f, [pt(c, ys, r, a0), bnd(a0), bnd(a1), pt(c, ys, r, a1)], o, k);
}
// arch soffit (intrados) radius r from o0 to o1
export function archSoffit(buf, f, c, ys, r, o0, o1, seg = 12, k = 1) {
  for (let i = 0; i < seg; i++) { const p = pt(c, ys, r, (i / seg) * Math.PI), q = pt(c, ys, r, ((i + 1) / seg) * Math.PI); buf.q(f.P(p[0], p[1], o0), f.P(q[0], q[1], o0), f.P(q[0], q[1], o1), f.P(p[0], p[1], o1), k, k); }
}
// half (a1 = PI) or full (a1 = 2PI) disc in the face plane with 0..1 uv over its bounding square
export function disc(buf, f, c, y, r, o, a1 = Math.PI * 2, seg = 24, flip = false) {
  const N = Math.max(3, Math.round((seg * a1) / (Math.PI * 2))), U = (s) => (flip ? 1 - (s - c + r) / (2 * r) : (s - c + r) / (2 * r));
  for (let i = 0; i < N; i++) {
    const p = pt(c, y, r, (i / N) * a1), q = pt(c, y, r, ((i + 1) / N) * a1);
    buf.tri(f.P(c, y, o), f.P(p[0], p[1], o), f.P(q[0], q[1], o), [U(c), 0.5], [U(p[0]), (p[1] - y + r) / (2 * r)], [U(q[0]), (q[1] - y + r) / (2 * r)]);
  }
}
// lathe (surface of revolution) about a vertical axis at (x, z): prof [[r, y]...], seg around; uv u = seg/8 tiles, v = profile length
export function lathe(buf, x, z, prof, seg = 16, ku = 8, kv = 1) {
  let vacc = 0;
  for (let j = 0; j + 1 < prof.length; j++) {
    const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], dv = Math.hypot(r1 - r0, y1 - y0);
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, P = (r, y, a) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
      buf.q(P(r0, y0, a0), P(r0, y0, a1), P(r1, y1, a1), P(r1, y1, a0), 1, 1, [[(i / seg) * ku, vacc * kv], [((i + 1) / seg) * ku, vacc * kv], [((i + 1) / seg) * ku, (vacc + dv) * kv], [(i / seg) * ku, (vacc + dv) * kv]]);
    }
    vacc += dv;
  }
}
