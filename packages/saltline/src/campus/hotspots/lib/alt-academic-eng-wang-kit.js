// academic-eng helper kit for Seng-Liang Wang Hall (wang): canvas textures and a few shape helpers.
// - winAtlasW: grey aluminium windows on deep blue reflective glass, 4 x 2 cells (row 0 = floor-4 window, 2 x 3 lights;
//   row 1 = the two-storey window of floors 2-3, 2 x 5 lights with the floor-3 slab behind the 4th light)
// - cwTex: curtain-wall glass (2 m x 4.4 m module: deep blue, grey mullion lines, the spandrel at the slab)
// - panelTex: silver metal panel cladding of the radar/stair tower (horizontal joints 1.2 m, vertical joints 3 m)
// - seamTex: light grey standing-seam metal of the barrel roofs, screenTex: ribbed grey screen panels round the roof plant
// - signTex: "PURDUE FEDERAL" credit-union fascia signs, numTex: the "516" monument sign
// - barrel(): a segmental barrel roof (axis along a face-frame direction), sphere(): lat-long sphere (radome)
// Lives in lib/ so the hotspot glob skips it.
import { canvasTex } from './g7-extras-kit.js';
import { rng } from './common.js';

const noise = (g, w, h, R, n, col, a = 0.2, s0 = 1, s1 = 3) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${col(R())},${a})`; const s = s0 + R() * (s1 - s0); g.fillRect(R() * w, R() * h, s, s); } };

function glassGrad(g, x, y, w, h, R) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#6a8c90'); gr.addColorStop(0.35, '#2f5258'); gr.addColorStop(0.75, '#1a3236'); gr.addColorStop(1, '#2c4549'); // teal-tinted (cso-02)
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(190,215,240,.10)'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w, y + h * 0.25); g.lineTo(x + w, y + h * 0.45); g.lineTo(x + w * 0.25, y + h); g.fill();
  noise(g, w, h, R, 0, () => '0,0,0', 0);
}

export function winAtlasW(fr = '#7f8589', seed = 71) {
  return canvasTex(1024, 1024, (g) => {
    const R = rng(seed);
    for (let v = 0; v < 8; v++) {
      const x = (v & 3) * 256, y = (v >> 2) * 512, tall = v >> 2, rows = tall ? 5 : 3, c = v & 3;
      glassGrad(g, x, y, 256, 512, R);
      // blinds / interiors seen through the glass (few: the photos read as dark blue glass)
      const blind = [0.18, 0, 0.42, 0.08, 0.1, 0, 0.3, 0][v];
      if (blind) { g.fillStyle = 'rgba(200,204,206,.55)'; g.fillRect(x + 4, y, 120, 512 * blind); g.fillStyle = 'rgba(0,0,0,.12)'; for (let k = 0; k < 512 * blind; k += 6) g.fillRect(x + 4, y + k, 120, 2); }
      if (c === 2) { g.fillStyle = 'rgba(235,240,245,.16)'; for (let k = 0; k < 4; k++) g.fillRect(x + 30 + k * 50, y + (tall ? 30 : 20), 30, 6); }
      if (tall) { g.fillStyle = 'rgba(14,20,30,.55)'; g.fillRect(x, y + (512 * 1) / 5, 256, 512 / 5); } // floor-3 slab behind the 2nd light from the top
      g.fillStyle = fr; const F = 13, m = 12, mt = 7;
      g.fillRect(x, y, 256, F); g.fillRect(x, y + 512 - F, 256, F); g.fillRect(x, y, F, 512); g.fillRect(x + 256 - F, y, F, 512);
      g.fillRect(x + 128 - m / 2, y, m, 512);
      for (let k = 1; k < rows; k++) g.fillRect(x, y + (512 * k) / rows - mt / 2, 256, mt);
      g.fillStyle = 'rgba(255,255,255,.18)'; for (let k = 1; k < rows; k++) g.fillRect(x, y + (512 * k) / rows - mt / 2, 256, 2);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + F, y + F, 256 - 2 * F, 3); g.fillRect(x + F, y + F, 3, 512 - 2 * F);
    }
  }, { repeat: false });
}

// curtain wall: one module 2 m wide x 4.4 m (one floor) per tile; uv in metres / [2, 4.4]
export function cwTex(fr = '#8a9094') {
  return canvasTex(256, 512, (g, w, h) => {
    const R = rng(73); glassGrad(g, 0, 0, w, h, R);
    g.fillStyle = 'rgba(12,18,28,.75)'; g.fillRect(0, h - 70, w, 70); // spandrel at the slab
    g.fillStyle = fr; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h); g.fillRect(0, h - 74, w, 8); g.fillRect(0, h - 8, w, 8); g.fillRect(0, 150, w, 6);
    g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(8, 0, 2, h);
  });
}

// mixed buff / grey-brown modular brick in running bond (cso-01, cso-02: light tan-grey with darker brown units), light
// grey mortar. Tile = 2.4384 m (KB): 36 courses x 12 bricks.
export function buffBrickTex(seed = 77) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const R = rng(seed), C = 36, N = 12, ch = h / C, bw = w / N, mj = 3;
    g.fillStyle = '#bdb6ac'; g.fillRect(0, 0, w, h);
    const pal = [[176, 156, 140], [160, 138, 122], [188, 172, 158], [146, 124, 108], [170, 152, 140], [154, 140, 130], [128, 106, 92], [196, 182, 168]];
    for (let r = 0; r < C; r++) for (let i = -1; i < N; i++) {
      const x = (i + (r % 2) * 0.5) * bw, y = r * ch, c = pal[R() < 0.08 ? 6 : Math.floor(R() * pal.length)], j = (R() - 0.5) * 14;
      g.fillStyle = `rgb(${c[0] + j | 0},${c[1] + j | 0},${c[2] + j | 0})`; g.fillRect(x + mj / 2, y + mj / 2, bw - mj, ch - mj);
      for (let k = 0; k < 6; k++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(40,30,20,.07)'; g.fillRect(x + mj / 2 + R() * (bw - 8), y + mj / 2 + R() * (ch - 6), 3 + R() * 6, 2); }
      g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x + mj / 2, y + ch - mj / 2 - 2, bw - mj, 2);
    }
  });
}

export function panelTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(75), gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#b4b8bc'); gr.addColorStop(0.5, '#c2c6ca'); gr.addColorStop(1, '#b0b4b8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(60,64,70,.05)'; g.fillRect(R() * w, 0, 2 + R() * 10, h); }
    noise(g, w, h, R, 1500, (v) => `${150 + v * 70 | 0},${154 + v * 70 | 0},${158 + v * 70 | 0}`, 0.12, 1, 2);
    // tile = 6 m x 6 m: joints every 1.2 m horizontally, 3 m vertically (staggered)
    for (let r = 0; r < 5; r++) {
      const y = (r * h) / 5; g.fillStyle = 'rgba(70,74,80,.55)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, y + 3, w, 1);
      for (let k = 0; k < 2; k++) { const x = ((k + (r % 2) * 0.5) * w) / 2; g.fillStyle = 'rgba(70,74,80,.45)'; g.fillRect(x, y, 2, h / 5); }
    }
  });
}

export function seamTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const R = rng(77); g.fillStyle = '#b9bdbf'; g.fillRect(0, 0, w, h);
    noise(g, w, h, R, 600, (v) => `${160 + v * 60 | 0},${165 + v * 60 | 0},${168 + v * 60 | 0}`, 0.15, 1, 2);
    for (let k = 0; k < 4; k++) { const x = (k * w) / 4; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(70,74,78,.4)'; g.fillRect(x + 3, 0, 3, h); }
  }); // tile 1.8 m (4 seams)
}

export function screenTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const R = rng(79); g.fillStyle = '#8e9396'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < w; k += 16) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(k, 0, 4, h); g.fillStyle = 'rgba(40,44,48,.25)'; g.fillRect(k + 9, 0, 3, h); }
    noise(g, w, h, R, 500, (v) => `${110 + v * 60 | 0},${114 + v * 60 | 0},${118 + v * 60 | 0}`, 0.15, 1, 2);
  }); // tile 2 m
}

// fascia sign: white panel, "PURDUE FEDERAL" in dark caps with the gold swoosh, "CREDIT UNION" below; 2.6 x 0.55 m
export function signTex() {
  return canvasTex(1024, 216, (g, w, h) => {
    g.fillStyle = '#eceae4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c9a43c'; g.beginPath(); g.moveTo(40, 150); g.quadraticCurveTo(110, 40, 200, 70); g.quadraticCurveTo(120, 80, 70, 150); g.fill();
    g.fillStyle = '#1e1f22'; g.font = 'bold 104px Helvetica, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('PURDUE FEDERAL', 220, 88);
    g.font = '600 46px Helvetica, Arial, sans-serif'; g.fillText('CREDIT UNION', 600, 170);
  }, { repeat: false });
}

// limestone monument: big "516" above "NORTHWESTERN AVENUE"; 1.0 x 1.2 m panel
export function numTex() {
  return canvasTex(512, 614, (g, w, h) => {
    const R = rng(81); g.fillStyle = '#ddd4c2'; g.fillRect(0, 0, w, h);
    noise(g, w, h, R, 4000, (v) => `${190 + v * 50 | 0},${182 + v * 48 | 0},${164 + v * 40 | 0}`, 0.3, 1, 3);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,250,240,.8)'; g.font = 'bold 200px Helvetica, Arial, sans-serif'; g.fillText('516', w / 2 + 3, 230 + 3);
    g.fillStyle = '#4a4540'; g.fillText('516', w / 2, 230);
    g.font = '600 40px Helvetica, Arial, sans-serif'; g.fillText('NORTHWESTERN AVENUE', w / 2, 400);
    g.font = '500 34px Helvetica, Arial, sans-serif'; g.fillText('SENG-LIANG WANG HALL', w / 2, 460);
  }, { repeat: false });
}

/** segmental barrel roof over face-frame f: s0..s1 along f, o0..o1 outward (the span), springing y0, rise r; N arcs.
 *  roof = surface buf (uv metres * ku along s, arc length * ku), ends = the two arched end panels (null = none). */
export function barrel(roof, ends, f, s0, s1, o0, o1, y0, r, { N = 10, ku = 1 / 1.8 } = {}) {
  const hw = Math.abs(o1 - o0) / 2, oc = (o0 + o1) / 2, R0 = (hw * hw + r * r) / (2 * r), yc = y0 + r - R0, th = Math.asin(hw / R0);
  const pt = (i) => { const a = -th + (2 * th * i) / N; return [oc + R0 * Math.sin(a), yc + R0 * Math.cos(a)]; };
  let acc = 0;
  for (let i = 0; i < N; i++) {
    const [oa, ya] = pt(i), [ob, yb] = pt(i + 1), L = Math.hypot(ob - oa, yb - ya);
    roof.q(f.P(s0, ya, oa), f.P(s0, yb, ob), f.P(s1, yb, ob), f.P(s1, ya, oa), 1, 1, [[0, acc * ku], [0, (acc + L) * ku], [(s1 - s0) * ku, (acc + L) * ku], [(s1 - s0) * ku, acc * ku]]);
    if (ends) for (const s of [s0, s1]) ends.tri(f.P(s, y0, oc), f.P(s, ya, oa), f.P(s, yb, ob), [0, 0], [0, 1], [1, 1]);
    acc += L;
  }
}

/** lat-long sphere / ellipsoid (radome): centre c [x,y,z], radii rx, ry; nl latitude bands, nm meridians */
export function sphere(buf, c, rx, ry, nl = 8, nm = 16) {
  const P = (i, j) => { const la = -Math.PI / 2 + (Math.PI * i) / nl, lo = (2 * Math.PI * j) / nm; return [c[0] + rx * Math.cos(la) * Math.cos(lo), c[1] + ry * Math.sin(la), c[2] + rx * Math.cos(la) * Math.sin(lo)]; };
  for (let i = 0; i < nl; i++) for (let j = 0; j < nm; j++) buf.q(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), 1, 1, [[j / nm, i / nl], [j / nm, (i + 1) / nl], [(j + 1) / nm, (i + 1) / nl], [(j + 1) / nm, i / nl]]);
}
