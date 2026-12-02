// academic-eng helper kit for Delon and Elizabeth Hampton Hall of Civil Engineering (hamp): canvas textures only.
// - alWinAtlas: light anodised-aluminium windows, 4 x 2 cells (row 0 = 2 x 3 lights, row 1 = 2 x 2 lights), pale reflective glass
// - ribPanelTex / ribPanelNormal: the five vertically ribbed aluminium panels of the main entrance with scalloped relief plaques (civil works:
//   suspension bridge, airliner, dam, crane and building, truss bridge), one cell per bay
// - letterTex: white aluminium letters on transparency (alphaTest)
// - ribBrickTex: the recessed brick spandrel between floors 1 and 2 (vertical raked ribs)
// Lives in lib/ so the hotspot glob skips it.
import { canvasTex } from './g7-extras-kit.js';
import { rng } from './common.js';

const noise = (g, w, h, R, n, col, a = 0.2, s0 = 1, s1 = 3) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${col(R())},${a})`; const s = s0 + R() * (s1 - s0); g.fillRect(R() * w, R() * h, s, s); } };

export function alWinAtlas(fr = '#eceeea', seed = 51) {
  return canvasTex(1024, 1024, (g) => {
    const R = rng(seed);
    for (let v = 0; v < 8; v++) {
      const x = (v & 3) * 256, y = (v >> 2) * 512, rows = v >> 2 ? 2 : 3, c = v & 3;
      const gr = g.createLinearGradient(0, y, 0, y + 512); gr.addColorStop(0, '#c2ced1'); gr.addColorStop(0.4, '#8796a0'); gr.addColorStop(1, '#4c585e');
      g.fillStyle = gr; g.fillRect(x, y, 256, 512);
      const blind = [0.3, 0.05, 0.62, 0, 0.45, 0.12, 0, 0.8][v];
      if (blind) { g.fillStyle = '#d9d7cf'; g.fillRect(x, y, 256, 512 * blind); g.fillStyle = 'rgba(0,0,0,.12)'; for (let k = 0; k < 512 * blind; k += 7) g.fillRect(x, y + k, 256, 2); }
      if (c === 3) { g.fillStyle = 'rgba(255,232,190,.22)'; g.fillRect(x + 20, y + 260, 216, 230); }
      g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(x, y + 512); g.lineTo(x + 256, y + 60); g.lineTo(x + 256, y + 170); g.lineTo(x + 60, y + 512); g.fill();
      noise(g, 256, 512, R, 0, () => '0,0,0', 0);
      g.fillStyle = fr; const F = 14, m = 10;
      g.fillRect(x, y, 256, F); g.fillRect(x, y + 512 - F, 256, F); g.fillRect(x, y, F, 512); g.fillRect(x + 256 - F, y, F, 512);
      g.fillRect(x + 128 - m / 2, y, m, 512);
      for (let k = 1; k < rows; k++) g.fillRect(x, y + (512 * k) / rows - m / 2, 256, m);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + F, y + F, 256 - 2 * F, 3); g.fillRect(x + F, y + F, 3, 512 - 2 * F);
    }
  }, { repeat: false });
}

// 5 cells (256 x 256 each): light ribbed aluminium, a scalloped plaque with a sculpted relief (civil works); `h` draws the
// same layout as a height field (ribs, raised plaque, raised figures) for ribPanelNormal
function panelArt(g, h) {
  const R = rng(61);
  const scallop = (cx, cy, w, hh, r) => {
    g.beginPath();
    const nx = Math.round(w / (2 * r)), ny = Math.round(hh / (2 * r)), sx = w / nx, sy = hh / ny, x0 = cx - w / 2, y0 = cy - hh / 2;
    g.moveTo(x0, y0);
    for (let i = 0; i < nx; i++) g.arc(x0 + (i + 0.5) * sx, y0, sx / 2, Math.PI, 0, true);
    for (let i = 0; i < ny; i++) g.arc(x0 + w, y0 + (i + 0.5) * sy, sy / 2, -Math.PI / 2, Math.PI / 2, true);
    for (let i = nx - 1; i >= 0; i--) g.arc(x0 + (i + 0.5) * sx, y0 + hh, sx / 2, 0, Math.PI, true);
    for (let i = ny - 1; i >= 0; i--) g.arc(x0, y0 + (i + 0.5) * sy, sy / 2, Math.PI / 2, -Math.PI / 2, true);
    g.closePath();
  };
  for (let c = 0; c < 5; c++) {
    const x = c * 256;
    g.fillStyle = h ? '#505050' : '#d5d6db'; g.fillRect(x, 0, 256, 256);
    for (let k = 0; k < 256; k += 7) {
      if (h) { g.fillStyle = '#6a6a6a'; g.fillRect(x + k, 0, 3, 256); g.fillStyle = '#5c5c5c'; g.fillRect(x + k + 3, 0, 1, 256); }
      else { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + k, 0, 2, 256); g.fillStyle = 'rgba(60,66,72,.24)'; g.fillRect(x + k + 3, 0, 2, 256); }
    }
    if (!h) for (let i = 0; i < 200; i++) { const v = R(); g.fillStyle = `rgba(${150 + v * 60 | 0},${155 + v * 60 | 0},${160 + v * 60 | 0},.15)`; const sz = 1 + R(); g.fillRect(x + R() * 256, R() * 256, sz, sz); }
    const cx = x + 128, cy = 128, pw = 162, ph = 172;
    g.save(); if (h) { g.filter = 'blur(1.5px)'; } else { g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 6; g.shadowOffsetY = 3; }
    scallop(cx, cy, pw, ph, 8); g.fillStyle = h ? '#9a9a9a' : '#e6e6e2'; g.fill(); g.restore();
    g.save(); if (h) g.filter = 'blur(1px)';
    g.fillStyle = h ? '#7c7c7c' : '#dcdcd8'; g.fillRect(cx - 54, cy - 62, 108, 124); g.restore();
    const L = (pts) => { g.beginPath(); g.moveTo(pts[0][0] + cx, pts[0][1] + cy); for (const p of pts.slice(1)) g.lineTo(p[0] + cx, p[1] + cy); g.stroke(); };
    const fig = () => {
      if (c === 0) { // suspension bridge
        L([[-30, -45], [-30, 50]]); L([[30, -45], [30, 50]]); L([[-48, 20], [48, 20]]);
        g.beginPath(); g.moveTo(cx - 48, cy - 5); g.quadraticCurveTo(cx - 39, cy + 12, cx - 30, cy - 45); g.quadraticCurveTo(cx, cy + 34, cx + 30, cy - 45); g.quadraticCurveTo(cx + 39, cy + 12, cx + 48, cy - 5); g.stroke();
        for (let k = -20; k <= 20; k += 10) L([[k, 20], [k, 20 - (30 - Math.abs(k) * 0.9)]]);
      } else if (c === 1) { // airliner over a runway
        L([[-44, 0], [40, -18]]); L([[-6, -8], [-22, -34]]); L([[-6, -8], [12, 18]]); L([[-40, -2], [-46, -16]]); L([[-48, 44], [48, 44]]); L([[-20, 52], [20, 52]]);
      } else if (c === 2) { // dam with spillway and water
        g.beginPath(); g.moveTo(cx - 46, cy + 40); g.lineTo(cx - 22, cy - 40); g.lineTo(cx + 22, cy - 40); g.lineTo(cx + 46, cy + 40); g.closePath(); g.fill(); g.stroke();
        for (let k = 0; k < 3; k++) L([[-48, 46 + k * 5], [48, 46 + k * 5]]);
      } else if (c === 3) { // tower crane and building frame
        L([[-30, 50], [-30, -46]]); L([[-48, -40], [40, -40]]); L([[-30, -46], [16, -40]]); L([[30, -40], [30, -10]]);
        for (let yy = 50; yy > -30; yy -= 16) L([[-4, yy], [40, yy]]); L([[-4, 50], [-4, -14]]); L([[18, 50], [18, -14]]); L([[40, 50], [40, -14]]);
      } else { // truss bridge
        L([[-48, 30], [48, 30]]); L([[-40, 30], [-26, 0], [26, 0], [40, 30]]);
        for (let k = -26; k <= 26; k += 13) L([[k, 0], [k, 30]]); for (let k = -26; k < 26; k += 13) L([[k, 30], [k + 13, 0]]);
        L([[-40, 30], [-40, 50]]); L([[40, 30], [40, 50]]);
      }
    };
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (h) { g.save(); g.filter = 'blur(2px)'; g.strokeStyle = g.fillStyle = '#e8e8e8'; g.lineWidth = 7; fig(); g.restore(); }
    else {
      g.save(); g.strokeStyle = g.fillStyle = 'rgba(70,70,72,.55)'; g.lineWidth = 6; g.translate(2, 3); fig(); g.restore(); // cast shadow (sun from the upper left)
      g.strokeStyle = g.fillStyle = '#f1f0ea'; g.lineWidth = 5; fig();
      g.save(); g.strokeStyle = g.fillStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.translate(-1.5, -1.5); fig(); g.restore();
    }
  }
}
// clear storefront glass seen from the walk: a baked reflection (pale sky at the top, a band of dark summer tree crowns,
// a lighter plaza/lobby band at the bottom). Map with fq(..., ku = 1/8, kv = 1/8): 8 m x 8 m tile, y = 0 at the bottom.
export function glassReflTex(seed = 7) {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(seed);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#c9d6dc'); gr.addColorStop(0.18, '#a9bcc6'); gr.addColorStop(0.42, '#7f939c'); gr.addColorStop(0.6, '#4a5a5c');
    gr.addColorStop(0.8, '#55646a'); gr.addColorStop(1, '#6d7a7e');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { // tree crowns reflected across the middle of the glass
      const x = R() * w, y = h * (0.36 + R() * 0.3), r = 14 + R() * 34, v = R();
      g.fillStyle = `rgba(${44 + v * 30 | 0},${62 + v * 34 | 0},${50 + v * 22 | 0},.22)`; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      g.beginPath(); g.arc(x - w, y, r, 0, 6.283); g.fill(); g.beginPath(); g.arc(x + w, y, r, 0, 6.283); g.fill();
    }
    for (let i = 0; i < 18; i++) { const x = R() * w, sw = 20 + R() * 60; g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + sw, 0); g.lineTo(x + sw - 90, h); g.lineTo(x - 90, h); g.fill(); }
  });
}

export function ribPanelTex() { return canvasTex(1280, 256, (g) => panelArt(g, false), { repeat: false }); }
// normal map of the same panels: Sobel over the panelArt height field (raised plaque, ribs, sculpted figures)
export function ribPanelNormal(k = 3.0) {
  return canvasTex(1280, 256, (g, w, hh) => {
    panelArt(g, true);
    const src = g.getImageData(0, 0, w, hh), d = src.data, out = g.createImageData(w, hh), o = out.data;
    const H = (x, y) => d[(Math.min(hh - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4] / 255;
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x - 1, y) - H(x - 1, y + 1)) * k;
      const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x, y - 1) - H(x + 1, y - 1)) * k;
      const n = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      // tangent space: +x right, +y up (canvas y runs down, so dy flips)
      o[i] = (-dx / n * 0.5 + 0.5) * 255; o[i + 1] = (dy / n * 0.5 + 0.5) * 255; o[i + 2] = (1 / n * 0.5 + 0.5) * 255; o[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
  }, { repeat: false, srgb: false });
}

// white sans-serif letters on transparency; lines of text, aspect wm x hm
export function letterTex(lines, wm, hm, { col = '#f2f2ee', weight = 'bold' } = {}) {
  const W0 = 2048, H0 = Math.round((2048 * hm) / wm);
  return canvasTex(W0, H0, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const lh = h / lines.length, fs = Math.round(lh * 0.78);
    g.font = `${weight} ${fs}px Helvetica, Arial, sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'left';
    lines.forEach((t, i) => {
      g.fillStyle = 'rgba(40,30,25,.55)'; g.fillText(t, 6, lh * (i + 0.5) + 5);
      g.fillStyle = col; g.fillText(t, 2, lh * (i + 0.5));
    });
  }, { repeat: false });
}

// recessed brick spandrel: stack-bonded soldier bricks with every other column raked back (vertical ribs); tile 1.5 x 1.5 m
export function ribBrickTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const R = rng(71); g.fillStyle = '#8f8476'; g.fillRect(0, 0, w, h);
    const bw = 256 / 16, bh = 256 / 4;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) {
      const q = R(), back = i % 2 === 1, dk = back ? 0.62 : 1;
      g.fillStyle = `rgb(${(132 + q * 34) * dk | 0},${(58 + q * 16) * dk | 0},${(44 + q * 12) * dk | 0})`;
      g.fillRect(i * bw + 1, j * bh + 1, bw - 2, bh - 2);
      if (!back) { g.fillStyle = 'rgba(255,220,200,.10)'; g.fillRect(i * bw + 1, j * bh + 1, 3, bh - 2); }
    }
  });
}
