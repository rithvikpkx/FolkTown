// Amelia Earhart Terminal interior, Purdue University Airport (alt/context, interiors phase). Enter through the cream
//   portal on the landside (north) face: its middle two glazing bays are sliding doors, parked open behind the side
//   lites. The LOBBY has polished grey concrete with the gold motion-P inlay, and a long dark mural on the east wall
//   (sepia Earhart portrait, "WELCOME TO / AMELIA EARHART TERMINAL / PURDUE UNIVERSITY AIRPORT", a ghosted Electra)
//   behind a belt-stanchion line. United check-in counters, kiosks and the baggage sign stand on the west side, and a
//   white partition at the south end with the TSA checkpoint (X-ray and walk-through arch, open exit lane), the
//   Baggage Claim doors and the hanging "TSA" / "Baggage Claim" signs. The GATE LOUNGE has black beam seating in
//   back-to-back rows facing the apron windows, a TV, the gate desk and sign, the FIDS, and restrooms. Both rooms
//   share a white wall with a black band, a black open ceiling (deck, open-web joists, girders), round black ducts
//   with drops to round diffusers, a grey sprinkler run with pendant heads, and white flat LED panels.
//   References: reference/alt/airport-terminal/earhart-terminal-interior-lobby.jpg (mural, P, stanchions, TSA sign),
//   earhart-terminal-interior-blockp.jpg (counters, kiosks, United sign, Baggage Claim), earhart-terminal-gate-lounge.jpg.
//   Portrait: Wikimedia Commons "Amelia Earhart, 1928.jpg" (Wide World Photos, public domain), sepia-toned
//   (public/campus/hotspots/airport/earhart-portrait.jpg, docs/assets.md). Everything else is canvas.
//
// Lazy (hifi/hotspots.js "Lazy interiors") and SLICED (perf, V-INT-022): plan() is a generator with a yield between
// sections. It runs whole on a dry kit at load (colliders, lights, interiorBoxes, navOpen) and in ~3 ms slices on a
// meshOnly kit on first approach; interior.warm paints the canvases and makes the materials ahead of it, and build()
// returns one memoised promise. Deterministic. Frame: world x/z, y above the
// terminal floor datum `ab` (airport-terminal.js is terrainAware, so the kit carries baseY = ab and every collider is
// in world y).
import { CanvasTexture, DoubleSide, LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { composer, flushCanvas, premesh, trackBufs } from './niswonger-interior.js';
import { clearArchGlassMaterial } from './glass.js';
import { motionPWide } from './alt-airport-kit.js';
import { BASE, rng } from './common.js';

const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
function lazyMats(defs) {
  const o = {}, c = {};
  for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k].call(o)) }); // `this` = the lazy set (screen shares atlas)
  return o;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map((v) => v ** 2.2);

// ---------------------------------------------------------------- geometry (world x/z, y above ab)
// shell: AE = x -1494.5..-1471.5, z 1214.8 (landside face) .. 1248.6 (airside face); inner faces 0.3 m in (0.6 on the
// north, where the portal glazing sits 0.5 m inside the face)
const WX = -1494.2, EX = -1471.8, NZ = 1215.4, SZ = 1248.3;
const FY = 0.04, DK = 5.6, WH = 4.1; // floor, underside of the black deck, top of the white wall (black band above)
const BW = -1491.5, BE = -1473.0; // lobby: counter back wall (bag room behind), mural wall (service corridor behind)
const PZ0 = 1230.0, PZ1 = 1230.3; // lobby / gate lounge partition
const PX0 = -1481.9, PX1 = -1477.9, PTH = 3.7, DX0 = -1480.9, DX1 = -1478.9, DH = 2.5; // portal glazing, door bays
const TX0 = -1484.5, TX1 = -1479.5, TH = 3.0; // TSA opening in the partition
const SWIN = [[-1482.1, -1475.0, 0.25, 3.4, 5], [-1491.0, -1484.7, 0.25, 3.4, 4]]; // airside windows (x0, x1, y0, y1, bays)
const SDOOR = [-1484.3, -1482.5, 2.6]; // airside glass door (closed)
const WWIN = [1232.1, 1234.6, 1.0, 2.6]; // west lounge window
const GZ = 1248.45, GWX = -1494.35, GNZ = 1215.3; // exterior glass planes (airport-terminal.js sash depths)
const BANDS = [1235.0, 1239.4, 1243.8], GROUPS = [[-1492.8, -1485.0], [-1481.3, -1473.4]]; // gate seating

export const AIRPORT_TERMINAL_INT = { WX, EX, NZ, SZ, FY, DK, PZ0, PZ1, PX0, PX1, PTH, DX0, DX1, DH, TX0, TX1, BW, BE };

// ---------------------------------------------------------------- canvas textures (warm / mesh pass only)
// A is source pixels on the 2048 x 1024 sign canvas; perf (V-INT-023: no interior texture over 1024 px): each item is
// copied, scaled, into one 1024 x 1024 atlas (PACK, below) and UV() maps a source rect through it
const AW = 2048, AH = 1024, PS = 1024;
const UVr = (r, W, H) => { const u0 = r[0] / W, u1 = r[2] / W, v0 = 1 - r[1] / H, v1 = 1 - r[3] / H; return [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]; };
const A = {
  P: [0, 0, 1024, 512], tsa: [1024, 0, 1536, 112], bag: [1536, 0, 2048, 112], tan: [1030, 120, 1040, 124],
  uaSign: [1024, 128, 1280, 512], uaLogo: [1280, 128, 2048, 256], fids: [1280, 256, 2048, 512],
  tv: [0, 512, 512, 800], kiosk: [512, 512, 640, 704], gate: [640, 512, 1152, 640], exit: [640, 640, 768, 704],
  men: [768, 640, 896, 768], women: [896, 640, 1024, 768], tsaWall: [1152, 512, 2048, 640], rules: [1152, 640, 1408, 960],
  tsaR: [1408, 640, 1920, 752], ada: [1920, 640, 2048, 768],
};
// [source rect, atlas x, y, scale]: 2 px between items (filled with one pixel of the item's own source neighbourhood)
const PACK = [
  [A.P, 0, 768, 0.5], [A.tsa, 564, 0, 0.875], [A.bag, 114, 228, 0.875], [[1028, 116, 1044, 128], 564, 100, 1] /* tan */,
  [A.uaSign, 792, 382, 0.875], [A.uaLogo, 0, 654, 0.875], [A.fids, 0, 428, 0.875], [A.tv, 514, 768, 0.875],
  [A.kiosk, 564, 228, 0.875], [A.gate, 114, 0, 0.875], [A.exit, 0, 342, 0.875], [A.men, 0, 0, 0.875], [A.women, 0, 228, 0.875],
  [A.tsaWall, 0, 114, 0.875], [A.rules, 786, 100, 0.875], [A.tsaR, 114, 328, 0.875], [A.ada, 678, 382, 0.875],
];
/** atlas uvs (BL, BR, TR, TL) of a source rect: through the PACK item that holds it */
const UV = (r) => {
  const [s, x, y, k] = PACK.find(([q]) => r[0] >= q[0] && r[1] >= q[1] && r[2] <= q[2] && r[3] <= q[3]);
  return UVr([x + (r[0] - s[0]) * k, y + (r[1] - s[1]) * k, x + (r[2] - s[0]) * k, y + (r[3] - s[1]) * k], PS, PS);
};
// the mural (2048 x 564 source px over 13.2 m) as two halves, 0.9 scale, one over the other in a 1024 x 1024 texture
const MW = 2048, MH = 564, MK = 0.9, MUV = (i) => UVr([0, i * 512, 1024 * MK, i * 512 + MH * MK], PS, PS);
const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** a canvas painted by a generator, a part per warm step (step()); canvas() finishes it (perf: flushed, so each part is rasterised in its own step) */
function stepped(w, h, paint) {
  let c = null, it = null, done = false;
  const step = () => { if (done) return; if (!c) { c = cnv(w, h); it = paint(c.getContext('2d'), w, h); } if (it.next().done) done = true; flushCanvas(c); };
  return { step, canvas: () => { while (!done) step(); return c; } };
}
const FONT = (w, s) => `${w} ${s}px "Avenir Next Condensed", "Helvetica Neue", Arial, sans-serif`;
function txt(g, s, x, y, font, fill, align = 'center') { g.font = font; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = fill; g.fillText(s, x, y); }
function* atlasPaint(g) { // perf: a generator, a section a step (warm)
  {
    g.clearRect(0, 0, AW, AH);
    const GOLD = '#d8bf86', TAN = '#d9c48f', UA = '#1c3f94';
    // floor P inlay: tan fill, white keyline, wide black rim (2:1)
    motionPWide(g, 512, 256, 400, { fill: '#cdb47c', key: '#efede6', rim: '#18191a', rw: 64, kw: 22 });
    yield;
    // hanging signs: tan with black type
    // (tsaR: the lobby ref's arrow sign over the mural, arrow turned to point at this layout's checkpoint)
    for (const [r, s] of [[A.tsa, '\u2191  TSA'], [A.bag, '\u2190  Baggage Claim'], [A.tsaR, 'TSA  \u2192']]) {
      g.fillStyle = TAN; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); g.strokeStyle = '#8a7650'; g.lineWidth = 4; g.strokeRect(r[0] + 2, r[1] + 2, r[2] - r[0] - 4, r[3] - r[1] - 4);
      txt(g, s, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + 2, FONT('600', 64), '#1a1a1a');
    }
    g.fillStyle = TAN; g.fillRect(1028, 116, 16, 12);
    yield;
    // United sign stand (blue)
    { const [x, y] = A.uaSign; g.fillStyle = UA; g.fillRect(x, y, 256, 384); g.fillStyle = '#ffffff';
      txt(g, 'UNITED', x + 128, y + 34, FONT('700', 34), '#ffffff'); g.fillRect(x + 20, y + 60, 216, 2);
      const L = ['Baggage must be', 'checked in at least:', '', '\u2022 45 minutes before', '  departure for', '  domestic flights', '', '\u2022 60 minutes before', '  departure for', '  international flights'];
      L.forEach((s, i) => txt(g, s, x + 22, y + 92 + i * 27, FONT(i < 2 ? '700' : '500', i < 2 ? 25 : 22), '#ffffff', 'left')); }
    // United logo panel
    { const [x, y] = A.uaLogo; g.fillStyle = '#f4f5f6'; g.fillRect(x, y, 768, 128); g.fillStyle = UA; g.beginPath(); g.arc(x + 80, y + 64, 44, 0, 7); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 5; for (let k = -2; k <= 2; k++) { g.beginPath(); g.ellipse(x + 80, y + 64, 44, 14 + Math.abs(k) * 6, 0, 0, 7); if (k === 0) g.stroke(); } g.beginPath(); g.moveTo(x + 36, y + 64); g.lineTo(x + 124, y + 64); g.stroke();
      txt(g, 'UNITED', x + 160, y + 66, FONT('700', 80), UA, 'left'); }
    yield;
    // FIDS departures board
    { const [x, y] = A.fids; g.fillStyle = '#0b1a3a'; g.fillRect(x, y, 768, 256); g.fillStyle = '#16326e'; g.fillRect(x, y, 768, 44);
      txt(g, 'DEPARTURES', x + 20, y + 23, FONT('700', 30), '#ffffff', 'left'); txt(g, 'PURDUE UNIVERSITY AIRPORT  LAF', x + 748, y + 23, FONT('500', 20), '#cfd8ea', 'right');
      const R = [['5:55A', 'UA 5210', 'CHICAGO ORD', 'ON TIME'], ['10:40A', 'UA 5466', 'CHICAGO ORD', 'ON TIME'], ['2:15P', 'UA 5212', 'CHICAGO ORD', 'BOARDING'], ['6:30P', 'UA 5470', 'CHICAGO ORD', 'ON TIME']];
      R.forEach((r, i) => { const yy = y + 76 + i * 46; if (i % 2) { g.fillStyle = '#0f2249'; g.fillRect(x, yy - 22, 768, 44); }
        txt(g, r[0], x + 20, yy, FONT('600', 28), '#ffffff', 'left'); txt(g, r[1], x + 140, yy, FONT('600', 28), '#ffd27a', 'left'); txt(g, r[2], x + 300, yy, FONT('600', 28), '#ffffff', 'left');
        txt(g, r[3], x + 748, yy, FONT('700', 26), r[3] === 'BOARDING' ? '#7dff9a' : '#9fd0ff', 'right'); }); }
    yield;
    // TV: welcome slide (dark, gold)
    { const [x, y] = A.tv; const gr = g.createLinearGradient(x, y, x + 512, y + 288); gr.addColorStop(0, '#151a22'); gr.addColorStop(1, '#2a2f38'); g.fillStyle = gr; g.fillRect(x, y, 512, 288);
      motionPWide(g, x + 110, y + 120, 70, { fill: GOLD, key: '#111', rim: '#111', rw: 6, kw: 2 });
      txt(g, 'WELCOME TO', x + 330, y + 96, FONT('600', 30), '#ffffff'); txt(g, 'PURDUE UNIVERSITY', x + 330, y + 136, FONT('700', 34), GOLD); txt(g, 'AIRPORT', x + 330, y + 174, FONT('700', 34), GOLD);
      g.fillStyle = '#c8a94f'; g.fillRect(x, y + 250, 512, 38); txt(g, 'BOILER UP!  \u2022  KLAF  \u2022  UNITED EXPRESS TO CHICAGO', x + 256, y + 270, FONT('600', 20), '#111'); }
    // kiosk screen
    { const [x, y] = A.kiosk; g.fillStyle = '#e9eef6'; g.fillRect(x, y, 128, 192); g.fillStyle = UA; g.fillRect(x, y, 128, 36); txt(g, 'UNITED', x + 64, y + 19, FONT('700', 20), '#fff');
      txt(g, 'Check in', x + 64, y + 70, FONT('600', 20), '#1c2a4a'); g.fillStyle = UA; g.fillRect(x + 18, y + 100, 92, 30); g.fillRect(x + 18, y + 142, 92, 30); txt(g, 'START', x + 64, y + 116, FONT('700', 16), '#fff'); txt(g, 'BAGS', x + 64, y + 158, FONT('700', 16), '#fff'); }
    yield;
    // gate sign
    { const [x, y] = A.gate; g.fillStyle = '#0d1b3c'; g.fillRect(x, y, 512, 128); g.fillStyle = GOLD; g.fillRect(x, y, 112, 128);
      txt(g, '1', x + 56, y + 66, FONT('700', 96), '#111'); txt(g, 'UA 5212  CHICAGO', x + 130, y + 42, FONT('700', 34), '#ffffff', 'left'); txt(g, 'BOARDING  2:15P', x + 130, y + 92, FONT('600', 30), '#7dff9a', 'left'); }
    // exit sign
    { const [x, y] = A.exit; g.fillStyle = '#0c2a12'; g.fillRect(x, y, 128, 64); txt(g, 'EXIT', x + 64, y + 34, FONT('700', 40), '#3dff6a'); }
    // restroom pictograms (white on grey-blue)
    for (const [r, w] of [[A.men, false], [A.women, true]]) {
      const [x, y] = r; g.fillStyle = '#3c4654'; g.fillRect(x, y, 128, 128); g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x + 64, y + 26, 11, 0, 7); g.fill();
      if (w) { g.beginPath(); g.moveTo(x + 64, y + 40); g.lineTo(x + 86, y + 92); g.lineTo(x + 42, y + 92); g.closePath(); g.fill(); g.fillRect(x + 52, y + 92, 8, 26); g.fillRect(x + 68, y + 92, 8, 26); }
      else { g.fillRect(x + 50, y + 40, 28, 46); g.fillRect(x + 51, y + 86, 11, 32); g.fillRect(x + 66, y + 86, 11, 32); }
    }
    // accessible-seat marker (white wheelchair on the black seat back)
    { const [x, y] = A.ada; g.fillStyle = '#151617'; g.fillRect(x, y, 128, 128); g.strokeStyle = '#f2f2f0'; g.fillStyle = '#f2f2f0'; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.arc(x + 56, y + 22, 10, 0, 7); g.fill();
      g.beginPath(); g.moveTo(x + 54, y + 38); g.lineTo(x + 54, y + 72); g.lineTo(x + 82, y + 72); g.lineTo(x + 94, y + 102); g.stroke();
      g.beginPath(); g.moveTo(x + 54, y + 52); g.lineTo(x + 78, y + 52); g.stroke();
      g.beginPath(); g.arc(x + 54, y + 86, 26, -0.6, 3.6); g.stroke(); }
    yield;
    // TSA checkpoint panel
    { const [x, y] = A.tsaWall; g.fillStyle = '#17181a'; g.fillRect(x, y, 896, 128); g.fillStyle = GOLD; g.fillRect(x, y + 118, 896, 10);
      txt(g, 'TSA SECURITY CHECKPOINT', x + 448, y + 52, FONT('700', 58), '#ffffff'); txt(g, 'GATE 1  \u2192', x + 448, y + 98, FONT('600', 26), GOLD); }
    // rules frame (white)
    { const [x, y] = A.rules; g.fillStyle = '#f2f2f0'; g.fillRect(x, y, 256, 320); g.strokeStyle = '#222'; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, 248, 312);
      txt(g, 'WELCOME', x + 128, y + 44, FONT('700', 30), '#1a1a1a'); for (let i = 0; i < 9; i++) { g.fillStyle = '#9a9a9a'; g.fillRect(x + 30, y + 86 + i * 24, 196 - (i % 3) * 30, 8); } }
  }
}
const ATLAS = stepped(AW, AH, atlasPaint);
// the 1024² atlas: the PACK items copied scaled (1 px gutters) from the painted canvas, 4 a warm step (niswonger composer)
const ATLAS_C = composer(PS, PS, PACK, () => ATLAS.canvas(), 4);
const atlasTex = () => ATLAS_C.tex();
/** the east-wall mural: dark charcoal, the sepia portrait at the north end, the welcome panel, a ghosted Electra
 *  (perf: painted at its old 2048 x 564 on a scratch canvas, over warm steps, then copied as two halves (MUV) into the
 *  1024 x 1024 texture; the portrait arrives async and is painted on the scratch canvas, then copied again) */
const GOLD_M = '#d8bf86', LP = '#3a332d', LPa = (a) => `rgba(58,51,45,${a})`;
// "A LEGEND. / A BOILERMAKER." set large over the portrait's shoulder
const muralLeft = (g) => { txt(g, 'A LEGEND.', 30, 74, FONT('700', 84), '#f6f3ec', 'left'); txt(g, 'A BOILERMAKER.', 30, 160, FONT('700', 84), '#f6f3ec', 'left'); };
function* muralPaint(g) {
  const W = MW, H = MH, GOLD = GOLD_M;
  const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#2b2724'); gr.addColorStop(0.35, '#272727'); gr.addColorStop(1, '#2d2d2f'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // left panel (the portrait's, warm sepia charcoal) meets the cooler welcome panel on a slanted seam, as in the ref
  g.fillStyle = LP; g.beginPath(); g.moveTo(0, 0); g.lineTo(760, 0); g.lineTo(700, H); g.lineTo(0, H); g.closePath(); g.fill();
  g.strokeStyle = '#1b1b1c'; g.lineWidth = 6; g.beginPath(); g.moveTo(760, 0); g.lineTo(700, H); g.stroke();
  yield;
  // the welcome panel
  txt(g, 'WELCOME TO', 1130, 138, FONT('700', 70), '#f4f2ec');
  g.fillStyle = GOLD; g.fillRect(820, 182, 620, 76); txt(g, 'AMELIA EARHART TERMINAL', 1130, 222, FONT('700', 56), '#141414');
  txt(g, 'PURDUE UNIVERSITY AIRPORT', 1130, 300, FONT('600', 44), GOLD);
  const para = ['Amelia Earhart joined Purdue as an advisor in aeronautical engineering and a counselor', 'for women from 1935, and the university helped fund the Lockheed Electra she called', 'her "Flying Laboratory". This terminal, opened in 2025, carries her name and her spirit.'];
  para.forEach((s, i) => txt(g, s, 1130, 352 + i * 24, FONT('500', 19), '#b9b6ae'));
  yield;
  // ghosted Electra (twin engines, twin fins) and figures, far end
  g.save(); g.globalAlpha = 0.16; g.fillStyle = '#e6e2d8'; g.translate(1740, 300);
  g.beginPath(); g.ellipse(0, 0, 230, 34, 0, 0, 7); g.fill(); // fuselage
  g.beginPath(); g.moveTo(-40, 6); g.lineTo(60, 6); g.lineTo(150, 120); g.lineTo(90, 128); g.closePath(); g.fill(); // near wing
  for (const x of [-100, 150]) { g.beginPath(); g.ellipse(x * 0.4 + 40, 40, 46, 20, 0, 0, 7); g.fill(); }
  g.fillRect(200, -80, 16, 90); g.fillRect(232, -70, 16, 80); g.fillRect(170, -12, 100, 14); // tail
  for (let k = 0; k < 4; k++) { const x = -200 + k * 50; g.beginPath(); g.arc(x, 120, 14, 0, 7); g.fill(); g.fillRect(x - 14, 134, 28, 110); }
  g.restore();
  muralLeft(g);
}
const MURAL = stepped(MW, MH, muralPaint);
const MPACK = [[[0, 0, 1024, MH], 0, 0, MK], [[1024, 0, 2048, MH], 0, 512, MK]];
const MURAL_C = composer(PS, PS, MPACK, () => MURAL.canvas(), 1);
function muralTex() {
  const src = MURAL.canvas(), t = MURAL_C.tex(), H = MH;
  // the portrait arrives async: paint it in, fade its right edge and foot into the charcoal, re-letter, copy, re-upload
  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      const g = src.getContext('2d');
      g.drawImage(img, 100, -50, 560, 700);
      const fr = g.createLinearGradient(520, 0, 690, 0); fr.addColorStop(0, LPa(0)); fr.addColorStop(1, LPa(1)); g.fillStyle = fr; g.fillRect(520, 0, 170, H);
      g.fillStyle = LP; g.beginPath(); g.moveTo(690, 0); g.lineTo(760, 0); g.lineTo(700, H); g.lineTo(690, H); g.closePath(); g.fill();
      g.strokeStyle = '#1b1b1c'; g.lineWidth = 6; g.beginPath(); g.moveTo(760, 0); g.lineTo(700, H); g.stroke();
      const fl = g.createLinearGradient(0, 0, 160, 0); fl.addColorStop(0, LPa(0.9)); fl.addColorStop(1, LPa(0)); g.fillStyle = fl; g.fillRect(100, 0, 160, H);
      const fb = g.createLinearGradient(0, 430, 0, H); fb.addColorStop(0, LPa(0)); fb.addColorStop(1, LPa(0.85)); g.fillStyle = fb; g.fillRect(100, 430, 600, H - 430);
      muralLeft(g); MURAL_C.redo(); t.needsUpdate = true;
    };
    img.src = BASE + 'hotspots/airport/earhart-portrait.jpg';
  }
  return t;
}
// polished terrazzo-like concrete: a light, even field with fine aggregate (repeated 1.6x per 2 m); perf: the aggregate
// over three warm steps (the same sequence)
const SPECKLE = stepped(512, 512, function* (g) {
  const R = rng(91); g.fillStyle = '#dad8d3'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '200,198,192' : '236,234,230'},0.07)`; g.beginPath(); g.ellipse(R() * 512, R() * 512, 8 + R() * 14, 6 + R() * 10, R() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 22000; i++) {
    if (i === 7000 || i === 14500) yield;
    const d = R() < 0.42, v = d ? 105 + R() * 60 : 232 + R() * 20, s = d ? 0.8 + R() * 1.0 : 0.8 + R() * 1.0; g.fillStyle = `rgb(${v | 0},${(v - 2) | 0},${(v - 5) | 0})`; g.fillRect(R() * 512, R() * 512, s, s);
  }
});
function speckleTex() {
  const t = new CanvasTexture(SPECKLE.canvas());
  t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter;
  t.repeat.set(1.6, 1.6);
  return t;
}
// warm: one canvas part per step, then the textures (through the materials)
const TEXW = [...Array.from({ length: 7 }, () => ATLAS.step), ...Array.from({ length: 3 }, () => MURAL.step), ...Array.from({ length: 3 }, () => SPECKLE.step),
  ...Array.from({ length: ATLAS_C.steps }, () => ATLAS_C.step), ...Array.from({ length: MURAL_C.steps }, () => MURAL_C.step)];

function mats() {
  return lazyMats({
    // roughness 0.34 (was 0.22): the point lights spread to a soft sheen instead of two hot glare spots
    floor: () => S({ map: speckleTex(), color: 0xdcdad6, roughness: 0.34, metalness: 0.0, envMapIntensity: 1.0 }),
    wall: () => S({ color: 0xdedcd7, roughness: 0.92 }),
    dark: () => S({ color: 0x1e1f21, roughness: 0.85 }),
    light: () => S({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: 3.0, roughness: 1 }),
    paint: () => S({ vertexColors: true, roughness: 0.6 }),
    metal: () => S({ vertexColors: true, roughness: 0.32, metalness: 0.8 }),
    seat: () => S({ color: 0x151617, roughness: 0.42 }),
    atlas: () => S({ map: atlasTex(), alphaTest: 0.5, roughness: 0.35 }),
    screen: function () { const a = this.atlas.map; return S({ map: a, emissiveMap: a, emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.3 }); },
    mural: () => S({ map: muralTex(), roughness: 0.78 }),
    glass: () => clearArchGlassMaterial(),
  });
}

// ---------------------------------------------------------------- the plan (dry kit at load, meshOnly kit in build)
function* plan(K, live, M) { // perf: a generator (yields between sections and in the long loops; runPlan slices it)
  const PI = Math.PI;
  const B = (k, c = false) => K.buf(k, c);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const tn = (Bk, a, b, c, n, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.tri(a, b, c, [0, 0], [1, 0], [1, 1], col); else Bk.tri(a, c, b, [0, 0], [1, 1], [1, 0], col); };
  const C = {
    char: lin(0x3a3b3e), white: lin(0xe9e9e6), chrome: lin(0xc4c7cb), black: lin(0x161718), blue: lin(0x1f3f92), grey: lin(0xb8bbbe),
    lgrey: lin(0xd9dadc), door: lin(0x5b4130), dgrey: lin(0x2c3034), steel: lin(0x9ea3a8), belt: lin(0x1a1a1c), tan: lin(0xd9c48f), bin: lin(0x2a2c2f),
    seam: lin(0x3c3f43), pipe: lin(0x6e7276),
  };
  const box = (k, x0, y0, z0, x1, y1, z1, col) => K.box(B(k, !!col), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const solid = (x0, z0, x1, z1, y0, y1, surface = 'concrete', noNav = false) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, { surface, noNav });
  const sbox = (k, x0, y0, z0, x1, y1, z1, surface, col) => { box(k, x0, y0, z0, x1, y1, z1, col); solid(x0, z0, x1, z1, y0, y1, surface); };
  const P3 = (ax, u, y, c) => (ax === 'x' ? [u, y, c] : [c, y, u]);
  const N3 = (ax, s) => (ax === 'x' ? [0, 0, s] : [s, 0, 0]);
  /** vertical quad on z = c (ax 'x', spans x) or x = c (ax 'z', spans z), facing s; uv = metres * us */
  const vq = (k, ax, c, s, u0, u1, y0, y1, us = 0.5, col) => qn(B(k, !!col), P3(ax, u0, y0, c), P3(ax, u1, y0, c), P3(ax, u1, y1, c), P3(ax, u0, y1, c), N3(ax, s), [[u0 * us, y0 * us], [u1 * us, y0 * us], [u1 * us, y1 * us], [u0 * us, y1 * us]], col);
  const hq = (k, x0, z0, x1, z1, y, down, us = 0.5, col) => qn(B(k, !!col), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0 * us, z0 * us], [x1 * us, z0 * us], [x1 * us, z1 * us], [x0 * us, z1 * us]], col);
  /** image quad (uvs BL, BR, TR, TL) read from the s side */
  const img = (k, ax, c, s, u0, u1, y0, y1, uvs) => { const [l, r] = (ax === 'x') === (s > 0) ? [u0, u1] : [u1, u0]; qn(B(k), P3(ax, l, y0, c), P3(ax, r, y0, c), P3(ax, r, y1, c), P3(ax, l, y1, c), N3(ax, s), uvs); };
  const panel = (ax, c, s, u0, u1, y0, y1, r, k = 'atlas') => img(k, ax, c, s, u0, u1, y0, y1, UV(r));
  const decal = (cx, cz, w, h, U, r, y) => {
    const R = [-U[1], U[0]], pt = (a, b) => [cx + R[0] * a + U[0] * b, y, cz + R[1] * a + U[1] * b];
    qn(B('atlas'), pt(-w / 2, -h / 2), pt(w / 2, -h / 2), pt(w / 2, h / 2), pt(-w / 2, h / 2), [0, 1, 0], UV(r));
  };
  const cylY = (k, x, z, y0, y1, r, n, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI, am = (a0 + a1) / 2, p = (a, y) => [x + r * Math.cos(a), y, z + r * Math.sin(a)]; qn(Bk, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [Math.cos(am), 0, Math.sin(am)], null, col); } };
  const cylZ = (k, x, y, z0, z1, r, n, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI, am = (a0 + a1) / 2, p = (a, z) => [x + r * Math.cos(a), y + r * Math.sin(a), z]; qn(Bk, p(a0, z0), p(a1, z0), p(a1, z1), p(a0, z1), [Math.cos(am), Math.sin(am), 0], null, col); } };
  const disc = (k, x, z, y, r, n, col) => { const Bk = B(k, !!col); for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * PI, a1 = ((i + 1) / n) * 2 * PI; tn(Bk, [x, y, z], [x + r * Math.cos(a0), y, z + r * Math.sin(a0)], [x + r * Math.cos(a1), y, z + r * Math.sin(a1)], [0, -1, 0], col); } };
  /** wall z = c / x = c from u0 to u1, floor to deck, white below WH and black above, cut by holes [{u0,u1,y0,y1}] */
  const band = (ax, c, s, a, b, y0, y1) => { if (y0 < WH) vq('wall', ax, c, s, a, b, y0, Math.min(y1, WH)); if (y1 > WH) vq('dark', ax, c, s, a, b, Math.max(y0, WH), y1); };
  const wallRun = (ax, c, s, u0, u1, holes = [], base = true) => {
    const us = [...new Set([u0, u1, ...holes.flatMap((h) => [h.u0, h.u1])])].filter((v) => v >= u0 && v <= u1).sort((p, q) => p - q);
    for (let i = 0; i + 1 < us.length; i++) {
      const a = us[i], b = us[i + 1], m = (a + b) / 2, h = holes.find((o) => m > o.u0 && m < o.u1);
      for (const [y0, y1] of h ? [[0, h.y0], [h.y1, DK]] : [[0, DK]]) if (y1 - y0 > 0.005) band(ax, c, s, a, b, y0, y1);
      if (base && (!h || h.y0 > 0.05)) vq('dark', ax, c + s * 0.012, s, a, b, FY, FY + 0.16, 0.5); // dark rubber base
    }
  };
  /** reveal of a hole through a wall at c, depth dep outward (against s), white */
  const reveal = (ax, c, s, h, dep) => {
    const c2 = c - s * dep, lo = Math.min(c, c2), hi = Math.max(c, c2), o = ax === 'x' ? 'z' : 'x';
    vq('wall', o, h.u0, 1, lo, hi, h.y0, h.y1); vq('wall', o, h.u1, -1, lo, hi, h.y0, h.y1);
    if (ax === 'x') { hq('wall', h.u0, lo, h.u1, hi, h.y1, true); if (h.y0 > 0.05) hq('wall', h.u0, lo, h.u1, hi, h.y0, false); }
    else { hq('wall', lo, h.u0, hi, h.u1, h.y1, true); if (h.y0 > 0.05) hq('wall', lo, h.u0, hi, h.u1, h.y0, false); }
  };
  /** black mullions on the room side of an exterior glazing (ax 'x': z = c, spans x) */
  const mullions = (ax, c, s, u0, u1, y0, y1, n, tr = []) => {
    const d0 = c - s * 0.02, d1 = c - s * 0.08, lo = Math.min(d0, d1), hi = Math.max(d0, d1);
    const bx = (a, b, ya, yb) => (ax === 'x' ? box('paint', a, ya, lo, b, yb, hi, C.black) : box('paint', lo, ya, a, hi, yb, b, C.black));
    for (let k = 0; k <= n; k++) { const u = u0 + ((u1 - u0) * k) / n; bx(u - 0.035, u + 0.035, y0, y1); }
    for (const y of [y0, y1, ...tr]) bx(u0, u1, y - 0.035, y + 0.035);
  };
  /** closed door drawn on a wall face (leaf, frame, lever) */
  const door = (ax, c, s, u0, u1, h = 2.2, col = C.door) => {
    const o = c + s * 0.015; vq('paint', ax, o, s, u0, u1, 0, h, 0.5, col);
    const fr = (a, b, ya, yb) => (ax === 'x' ? box('paint', a, ya, Math.min(c, c + s * 0.05), b, yb, Math.max(c, c + s * 0.05), C.grey) : box('paint', Math.min(c, c + s * 0.05), ya, a, Math.max(c, c + s * 0.05), yb, b, C.grey));
    fr(u0 - 0.06, u0, 0, h + 0.06); fr(u1, u1 + 0.06, 0, h + 0.06); fr(u0 - 0.06, u1 + 0.06, h, h + 0.06);
    const lu = u1 - 0.12; if (ax === 'x') box('metal', lu - 0.1, 1.0, Math.min(o, o + s * 0.06), lu, 1.04, Math.max(o, o + s * 0.06), C.chrome); else box('metal', Math.min(o, o + s * 0.06), 1.0, lu - 0.1, Math.max(o, o + s * 0.06), 1.04, lu, C.chrome);
  };

  yield;
  // ================================================================ floor, deck, structure
  hq('floor', WX, NZ, EX, SZ, FY, false, 0.5);
  hq('floor', PX0, 1214.8, PX1, NZ, FY, false, 0.5); // through the portal reveal
  solid(-1494.5, 1214.8, -1471.5, 1248.6, -0.5, FY);
  decal(-1481.2, 1223.0, 7.2, 3.6, [0, 1], A.P, FY + 0.004);
  hq('dark', WX, NZ, EX, SZ, DK, true);
  { // open-web joists along x every 1.6 m, two girders along z
    const Bd = B('dark'), yt = DK - 0.06, yb = DK - 0.52;
    for (let z = NZ + 0.8; z < SZ - 0.3; z += 1.6) {
      K.beam(Bd, [WX, yt, z], [EX, yt, z], 0.07); K.beam(Bd, [WX, yb, z], [EX, yb, z], 0.07);
      const n = 28; for (let i = 0; i < n; i++) { const xa = WX + ((EX - WX) * i) / n, xb = WX + ((EX - WX) * (i + 1)) / n; K.beam(Bd, [xa, i % 2 ? yb : yt, z], [xb, i % 2 ? yt : yb, z], 0.035); }
      yield;
    }
    for (const x of [-1486.6, -1479.4]) box('dark', x - 0.15, DK - 0.75, NZ, x + 0.15, DK, SZ);
  }
  // round black spiral ducts (lighter seam bands every 1.2 m) with long drops to large round diffusers, as in the
  // lobby ref; white LED flat panels on a suspended line
  for (const x of [-1488.6, -1476.6]) {
    cylZ('dark', x, 4.85, NZ + 0.8, SZ - 0.8, 0.32, 10);
    for (let z = NZ + 1.4; z < SZ - 1.0; z += 1.2) cylZ('paint', x, 4.85, z, z + 0.035, 0.335, 10, C.seam);
    for (let z = NZ + 2.6; z < SZ - 1.5; z += 4.2) {
      if (Math.abs(z - PZ0) < 1.0) continue;
      cylY('dark', x, z, 4.02, 4.6, 0.26, 10);
      for (const y of [4.2, 4.4]) cylY('paint', x, z, y, y + 0.03, 0.272, 10, C.seam);
      cylY('paint', x, z, 3.9, 4.02, 0.44, 12, C.lgrey); disc('paint', x, z, 3.9, 0.44, 12, C.lgrey); // diffuser ring
      disc('paint', x, z, 3.895, 0.3, 12, C.grey); disc('paint', x, z, 3.89, 0.16, 8, C.dgrey);
    }
    yield;
  }
  { // sprinkler: a grey main along z, branch lines along x every 3.2 m with pendant heads, and a conduit bundle
    const Bm = 'paint', yb = DK - 0.62;
    cylZ(Bm, -1482.9, yb + 0.08, NZ + 0.4, SZ - 0.4, 0.05, 6, C.pipe);
    for (let z = NZ + 1.0; z < SZ - 0.5; z += 3.2) {
      if (Math.abs(z - PZ0) < 0.4) continue;
      K.beam(B(Bm, true), [WX + 0.3, yb, z], [EX - 0.3, yb, z], 0.028, C.pipe);
      for (let x = WX + 1.6; x < EX - 1.0; x += 3.0) { box(Bm, x - 0.012, yb - 0.32, z - 0.012, x + 0.012, yb, z + 0.012, C.pipe); box('metal', x - 0.035, yb - 0.36, z - 0.035, x + 0.035, yb - 0.32, z + 0.035, C.chrome); }
    }
    for (let k = 0; k < 4; k++) cylZ(Bm, -1474.4 + k * 0.09, DK - 0.36, NZ + 0.3, SZ - 0.3, 0.025, 5, C.grey);
  }
  for (const x of [-1491.4, -1484.9, -1482.2, -1479.5, -1473.4]) for (let z = NZ + 1.9; z < SZ - 1; z += 3.2) {
    if (Math.abs(z - PZ0) < 1.2) continue;
    box('wall', x - 0.33, 4.2, z - 0.63, x + 0.33, 4.25, z + 0.63);
    hq('light', x - 0.3, z - 0.6, x + 0.3, z + 0.6, 4.195, true);
    K.lightPool(x, z, 1.9, { y: FY + 0.008, intensity: 0.16, color: 0xf4f6ff, sz: 1.3 });
  }
  yield;

  yield;
  // ================================================================ perimeter walls
  // north (landside): the portal with the door bays, reveals and the sliding leaves parked behind the side lites
  wallRun('x', NZ, 1, BW, BE, [{ u0: PX0, u1: PX1, y0: 0, y1: PTH }]);
  reveal('x', NZ, 1, { u0: PX0, u1: PX1, y0: 0, y1: PTH }, NZ - 1214.98);
  { // portal frame (room side): jambs and door-bay posts full height, the meeting post only above the door header,
    // no sill bar across the open door bays
    const bx = (a, b, ya, yb) => box('paint', a, ya, GNZ - 0.06, b, yb, GNZ, C.black), xm = (DX0 + DX1) / 2;
    for (const u of [PX0, DX0, DX1, PX1]) bx(u - 0.035, u + 0.035, 0, PTH);
    bx(xm - 0.035, xm + 0.035, DH, PTH);
    for (const [a, b] of [[PX0, DX0], [DX1, PX1]]) bx(a, b, 0, 0.07);
    for (const y of [DH, PTH]) bx(PX0, PX1, y - 0.035, y + 0.035);
  }
  { const Bg = B('glass');
    for (const [a, b] of [[PX0 + 0.05, DX0 + 0.05], [DX1 - 0.05, PX1 - 0.05]]) { // leaves parked open over the side lites
      qn(Bg, [a, 0.08, NZ - 0.05], [b, 0.08, NZ - 0.05], [b, DH - 0.12, NZ - 0.05], [a, DH - 0.12, NZ - 0.05], [0, 0, 1]);
      box('metal', a, 0, NZ - 0.07, a + 0.05, DH - 0.06, NZ - 0.03, C.steel); box('metal', b - 0.05, 0, NZ - 0.07, b, DH - 0.06, NZ - 0.03, C.steel);
      box('metal', a, 0, NZ - 0.07, b, 0.08, NZ - 0.03, C.steel); box('metal', a, DH - 0.12, NZ - 0.07, b, DH - 0.06, NZ - 0.03, C.steel);
    }
    box('metal', PX0, DH - 0.06, NZ - 0.1, PX1, DH + 0.24, NZ + 0.02, C.steel); // operator header
    hq('dark', DX0, 1214.95, DX1, NZ - 0.02, FY + 0.004, false); // walk-off mat
  }
  yield;
  // lobby flanks: counter back wall (west) with the bag-room doors and the United logo; the mural wall (east)
  wallRun('x', NZ, 1, WX, BW); wallRun('x', NZ, 1, BE, EX);
  wallRun('z', BW, 1, NZ, PZ0); door('z', BW, 1, 1218.8, 1219.8); door('z', BW, 1, 1225.0, 1226.0);
  panel('z', BW + 0.02, 1, 1220.6, 1224.2, 2.45, 3.05, A.uaLogo);
  solid(-1494.5, 1214.8, BW, PZ0, 0, DK + 0.2, 'concrete');
  wallRun('z', BE, -1, NZ, PZ0); door('z', BE, -1, 1229.0, 1229.95, 2.2, C.dgrey);
  vq('paint', 'z', BE - 0.006, -1, 1216.0, 1229.6, 0.08, 3.85, 0.5, C.black); // mural frame band
  // perf: the mural texture holds the image's two halves stacked (1024², MUV); one quad each
  img('mural', 'z', BE - 0.012, -1, 1216.2, 1222.8, 0.12, 3.75, MUV(0));
  img('mural', 'z', BE - 0.012, -1, 1222.8, 1229.4, 0.12, 3.75, MUV(1));
  solid(BE, 1214.8, -1471.5, PZ0, 0, DK + 0.2, 'concrete');
  yield;
  // gate lounge: west wall (window, service door, TV), east wall (staff door), south wall (apron windows, glass door)
  wallRun('z', WX, 1, PZ1, SZ, [{ u0: WWIN[0], u1: WWIN[1], y0: WWIN[2], y1: WWIN[3] }]);
  reveal('z', WX, 1, { u0: WWIN[0], u1: WWIN[1], y0: WWIN[2], y1: WWIN[3] }, WX - GWX + 0.02);
  mullions('z', GWX + 0.02, 1, WWIN[0], WWIN[1], WWIN[2], WWIN[3], 2);
  door('z', WX, 1, 1241.5, 1242.6, 2.25, C.dgrey);
  wallRun('z', EX, -1, PZ1, SZ); door('z', EX, -1, 1234.8, 1235.9, 2.25, C.dgrey);
  const sh = [...SWIN.map(([a, b, y0, y1]) => ({ u0: a, u1: b, y0, y1 })), { u0: SDOOR[0], u1: SDOOR[1], y0: 0, y1: SDOOR[2] }];
  wallRun('x', SZ, -1, WX, EX, sh);
  for (const h of sh) reveal('x', SZ, -1, h, GZ - SZ + 0.02);
  for (const [a, b, y0, y1, n] of SWIN) { mullions('x', GZ - 0.02, -1, a, b, y0, y1, n, [2.6]); box('paint', a - 0.02, y0 - 0.04, SZ - 0.06, b + 0.02, y0, GZ - 0.02, C.lgrey); }
  mullions('x', GZ - 0.02, -1, SDOOR[0], SDOOR[1], 0, SDOOR[2], 2, [2.1]);
  box('metal', SDOOR[0] + 0.2, 1.0, SZ + 0.02, SDOOR[0] + 0.75, 1.08, SZ + 0.08, C.chrome); box('metal', SDOOR[1] - 0.75, 1.0, SZ + 0.02, SDOOR[1] - 0.2, 1.08, SZ + 0.08, C.chrome); // push bars
  panel('x', SZ - 0.02, -1, SDOOR[0] + 0.55, SDOOR[1] - 0.55, 2.75, 2.97, A.exit, 'screen');

  yield;
  // ================================================================ partition (lobby / lounge) with the TSA opening
  const tsaH = { u0: TX0, u1: TX1, y0: 0, y1: TH };
  wallRun('x', PZ0, -1, BW, BE, [tsaH]); wallRun('x', PZ1, 1, WX, EX, [tsaH]);
  vq('wall', 'z', TX0, 1, PZ0, PZ1, 0, TH); vq('wall', 'z', TX1, -1, PZ0, PZ1, 0, TH); hq('wall', TX0, PZ0, TX1, PZ1, TH, true);
  solid(WX, PZ0, TX0, PZ1, 0, DK + 0.2); solid(TX1, PZ0, EX, PZ1, 0, DK + 0.2); solid(TX0, PZ0, TX1, PZ1, TH, DK + 0.2, 'concrete', true);
  panel('x', PZ0 - 0.015, -1, TX0 + 0.1, TX1 - 0.1, 3.15, 3.82, A.tsaWall);
  // lobby face: Baggage Claim doors (dark glazed pair), restroom; lounge face: restrooms, fountain, FIDS
  door('x', PZ0, -1, -1477.0, -1475.9, 2.3, C.dgrey); door('x', PZ0, -1, -1475.9, -1474.8, 2.3, C.dgrey);
  door('x', PZ1, 1, -1491.0, -1490.0); door('x', PZ1, 1, -1488.9, -1487.9);
  panel('x', PZ1 + 0.02, 1, -1489.75, -1489.25, 1.5, 2.0, A.men); panel('x', PZ1 + 0.02, 1, -1487.65, -1487.15, 1.5, 2.0, A.women);
  sbox('metal', -1486.7, 0.0, PZ1, -1486.2, 0.95, PZ1 + 0.42, 'metal', C.steel);
  for (const x0 of [-1478.7, -1476.9]) { box('paint', x0 - 0.04, 1.86, PZ1, x0 + 1.64, 2.74, PZ1 + 0.06, C.black); panel('x', PZ1 + 0.065, 1, x0, x0 + 1.6, 1.9, 2.7, A.fids, 'screen'); }

  yield;
  // ================================================================ TSA checkpoint: X-ray with roller tables, arch, exit lane
  {
    const xa = -1484.45, xb = -1483.35;
    box('paint', xa, 0, 1229.0, xb, 1.95, 1231.3, C.lgrey);
    for (const [z, s] of [[1228.985, -1], [1231.315, 1]]) vq('paint', 'x', z, s, xa + 0.18, xb - 0.18, 0.72, 1.42, 0.5, C.black);
    box('paint', xa - 0.02, 1.55, 1229.4, xb + 0.02, 1.9, 1230.9, C.blue);
    for (const [z0, z1] of [[1226.4, 1229.0], [1231.3, 1233.6]]) {
      box('metal', xa + 0.05, 0.74, z0, xb - 0.05, 0.8, z1, C.steel);
      for (const [x, z] of [[xa + 0.08, z0 + 0.1], [xb - 0.12, z0 + 0.1], [xa + 0.08, z1 - 0.14], [xb - 0.12, z1 - 0.14]]) box('metal', x, 0, z, x + 0.04, 0.74, z + 0.04, C.steel);
      for (let z = z0 + 0.1; z < z1; z += 0.12) box('metal', xa + 0.07, 0.8, z, xb - 0.07, 0.83, z + 0.05, C.chrome);
    }
    solid(TX0, 1229.0, xb, 1231.3, 0, 1.95, 'metal'); solid(xa, 1226.4, xb, 1229.0, 0, 0.85, 'metal'); solid(xa, 1231.3, xb, 1233.6, 0, 0.85, 'metal');
    // walk-through metal detector (1.1 m clear)
    for (const [a, b] of [[-1482.95, -1482.8], [-1481.7, -1481.55]]) { sbox('paint', a, 0, 1229.85, b, 2.2, 1230.45, 'metal', C.lgrey); box('paint', a - 0.005, 0.3, 1229.9, b + 0.005, 2.0, 1230.4, C.dgrey); }
    box('paint', -1482.95, 2.2, 1229.85, -1481.55, 2.45, 1230.45, C.lgrey);
    // officer podium beside the exit lane, on the lounge side
    sbox('paint', -1479.4, 0, 1231.2, -1478.6, 1.1, 1231.8, 'wood', C.char);
  }
  yield;
  // hanging signs (tan, rods to the joists)
  const hang = (x0, x1, z, y0, y1, r, both) => {
    box('paint', x0, y0, z - 0.04, x1, y1, z + 0.04, C.tan);
    panel('x', z - 0.045, -1, x0 + 0.02, x1 - 0.02, y0 + 0.02, y1 - 0.02, r);
    if (both) panel('x', z + 0.045, 1, x0 + 0.02, x1 - 0.02, y0 + 0.02, y1 - 0.02, r);
    for (const x of [x0 + 0.2, x1 - 0.2]) K.beam(B('dark'), [x, y1, z], [x, DK - 0.5, z], 0.015);
  };
  hang(-1482.4, -1480.4, 1226.2, 3.45, 3.86, A.tsa, true);
  hang(-1477.6, -1475.0, 1227.6, 3.45, 3.86, A.bag, false);
  hang(-1477.6, -1475.2, 1218.6, 3.45, 3.86, A.tsaR, false); // over the mural's north end (the lobby ref)
  // exit signs
  panel('x', NZ + 0.03, 1, DX0 + 0.6, DX1 - 0.6, 3.82, 4.02, A.exit, 'screen');

  yield;
  // ================================================================ lobby: United counters, kiosks, sign stand, stanchions
  {
    const xf = -1489.0, xb = -1489.7;
    for (const [z0, z1] of [[1217.6, 1221.4], [1222.4, 1226.2]]) {
      box('paint', xb, 0.08, z0, xf, 1.02, z1, C.char); box('paint', xb + 0.04, 0, z0 + 0.04, xf - 0.06, 0.08, z1 - 0.04, C.black);
      box('paint', xb - 0.05, 1.02, z0 - 0.02, xf + 0.08, 1.06, z1 + 0.02, C.white); // white top
      box('paint', xf - 0.02, 1.06, z0, xf + 0.1, 1.24, z1, C.white); // raised transaction ledge
      for (let z = z0 + 1.25; z < z1 - 0.3; z += 1.25) vq('paint', 'z', xf + 0.003, 1, z - 0.01, z + 0.01, 0.12, 1.0, 0.5, C.black);
      box('paint', xb - 0.4, 0.75, z0 + 0.6, xb - 0.05, 0.78, z1 - 0.6, C.lgrey); // back work shelf
    }
    box('paint', xb, 0, 1221.4, xf, 0.22, 1222.4, C.dgrey); box('metal', xb + 0.05, 0.22, 1221.45, xf - 0.05, 0.24, 1222.35, C.steel); // bag scale
    box('paint', xb - 0.3, 0.1, 1221.5, xb - 0.02, 0.45, 1222.3, C.belt);
    solid(xb - 0.05, 1217.58, xf + 0.1, 1226.22, 0, 1.24, 'wood');
    // monitors on the counters
    for (const z of [1218.9, 1220.4, 1223.7, 1225.2]) box('paint', xb + 0.12, 1.06, z - 0.22, xb + 0.16, 1.4, z + 0.22, C.black);
    yield;
    // kiosks
    for (const z of [1219.6, 1224.6]) {
      sbox('paint', -1487.7, 0, z - 0.26, -1487.2, 1.0, z + 0.26, 'metal', C.blue);
      box('paint', -1487.7, 1.0, z - 0.26, -1487.25, 1.5, z + 0.26, C.white);
      panel('z', -1487.245, 1, z - 0.18, z + 0.18, 1.06, 1.44, A.kiosk, 'screen');
    }
    // United baggage sign stand facing the entrance
    { const x = -1486.4, z = 1228.2;
      box('paint', x - 0.4, 0, z - 0.25, x + 0.4, 0.03, z + 0.25, C.black); box('paint', x - 0.02, 0.03, z - 0.02, x + 0.02, 0.9, z + 0.02, C.black);
      box('paint', x - 0.39, 0.88, z - 0.025, x + 0.39, 2.02, z + 0.025, C.black); panel('x', z - 0.03, -1, x - 0.36, x + 0.36, 0.91, 1.99, A.uaSign);
      solid(x - 0.4, z - 0.25, x + 0.4, z + 0.25, 0, 2.02, 'metal'); }
    // belt stanchions along the mural, an info stand at the end
    const xs = -1474.5, zs = [1217.2, 1219.7, 1222.2, 1224.7, 1227.2];
    for (const z of zs) { cylY('paint', xs, z, 0, 0.03, 0.17, 10, C.black); cylY('paint', xs, z, 0.03, 0.98, 0.03, 6, C.black); box('paint', xs - 0.04, 0.96, z - 0.04, xs + 0.04, 1.0, z + 0.04, C.chrome); }
    for (let i = 0; i + 1 < zs.length; i++) box('paint', xs - 0.012, 0.86, zs[i] + 0.03, xs + 0.012, 0.92, zs[i + 1] - 0.03, C.belt);
    solid(xs - 0.08, zs[0] - 0.08, xs + 0.08, zs[zs.length - 1] + 0.08, 0, 1.0, 'metal');
    { const x = -1475.8, z = 1228.8; cylY('paint', x, z, 0, 0.03, 0.17, 10, C.black); cylY('paint', x, z, 0.03, 1.15, 0.025, 6, C.black);
      box('paint', x - 0.27, 1.15, z - 0.02, x + 0.27, 1.85, z + 0.02, C.black); panel('x', z - 0.025, -1, x - 0.25, x + 0.25, 1.17, 1.83, A.rules); solid(x - 0.18, z - 0.18, x + 0.18, z + 0.18, 0, 1.85, 'metal'); }
    // bins
    for (const [x, z] of [[-1486.0, 1216.3], [-1490.6, 1231.0], [-1473.0, 1247.5]]) { cylY('paint', x, z, 0, 0.95, 0.24, 10, C.bin); disc('paint', x, z, 0.95, 0.24, 10, C.dgrey); solid(x - 0.24, z - 0.24, x + 0.24, z + 0.24, 0, 0.95, 'metal'); }
  }

  yield;
  // ================================================================ gate lounge: beam seating, TV, gate desk and sign
  {
    const Bs = B('seat'), pitch = 0.64;
    const bank = (x0, n, zc, face) => { // face +1: the seated passenger looks +z
      for (let i = 0; i < n; i++) {
        const cx = x0 + (i + 0.5) * pitch;
        box('seat', cx - 0.28, 0.42, zc - 0.24, cx + 0.28, 0.49, zc + 0.24);
        const zb = zc - face * 0.27; qn(Bs, [cx - 0.28, 0.5, zb], [cx + 0.28, 0.5, zb], [cx + 0.28, 0.98, zb - face * 0.06], [cx - 0.28, 0.98, zb - face * 0.06], [0, 0, face]);
        box('seat', cx - 0.28, 0.5, Math.min(zb, zb - face * 0.05), cx + 0.28, 0.96, Math.max(zb, zb - face * 0.05));
      }
      for (let i = 0; i <= n; i++) { const x = x0 + i * pitch; box('metal', x - 0.025, 0.36, zc - 0.05, x + 0.025, 0.66, zc + 0.02, C.chrome); box('metal', x - 0.03, 0.64, zc - 0.22, x + 0.03, 0.68, zc + 0.12, C.chrome); }
    };
    for (const zc of BANDS) for (const [x0, x1] of GROUPS) {
      const n = Math.floor((x1 - x0) / pitch), xs = x0 + ((x1 - x0) - n * pitch) / 2;
      bank(xs, n, zc - 0.36, -1); bank(xs, n, zc + 0.36, 1);
      box('metal', xs, 0.3, zc - 0.05, xs + n * pitch, 0.37, zc + 0.05, C.chrome); // beam
      for (let k = 0; k <= 3; k++) { const x = xs + 0.3 + ((n * pitch - 0.6) * k) / 3; box('metal', x - 0.04, 0.0, zc - 0.04, x + 0.04, 0.32, zc + 0.04, C.chrome); box('metal', x - 0.04, 0.0, zc - 0.62, x + 0.04, 0.05, zc + 0.62, C.chrome); }
      solid(xs - 0.05, zc - 0.66, xs + n * pitch + 0.05, zc + 0.66, 0, 0.85, 'metal');
      yield;
    }
    // accessible-seat markers: the west-end seat of the west group, north-facing row, front of the back (gate ref)
    { const x0 = GROUPS[0][0], x1 = GROUPS[0][1], n = Math.floor((x1 - x0) / pitch), xs = x0 + ((x1 - x0) - n * pitch) / 2, cx = xs + 0.5 * pitch;
      for (const zc of BANDS.slice(0, 2)) panel('x', zc - 0.36 + 0.27 - 0.004, -1, cx - 0.1, cx + 0.1, 0.64, 0.84, A.ada);
    }
    // TV on the west wall
    box('paint', WX, 1.88, 1236.5, WX + 0.07, 2.97, 1238.4, C.black); panel('z', WX + 0.075, 1, 1236.56, 1238.34, 1.93, 2.92, A.tv, 'screen');
    // gate desk by the airside door, the gate sign on a post
    box('paint', -1480.4, 0.08, 1246.5, -1477.8, 1.02, 1247.2, C.char); box('paint', -1480.45, 1.02, 1246.42, -1477.75, 1.06, 1247.25, C.white);
    box('paint', -1480.4, 1.06, 1246.42, -1477.8, 1.22, 1246.52, C.white); box('paint', -1480.36, 0, 1246.55, -1477.84, 0.08, 1247.15, C.black);
    box('paint', -1479.4, 1.06, 1246.85, -1479.0, 1.38, 1246.9, C.black);
    solid(-1480.45, 1246.42, -1477.75, 1247.25, 0, 1.22, 'wood');
    { const x = -1476.6, z = 1246.4; box('paint', x - 0.25, 0, z - 0.25, x + 0.25, 0.04, z + 0.25, C.black); box('paint', x - 0.04, 0.04, z - 0.04, x + 0.04, 1.55, z + 0.04, C.black);
      box('paint', x - 0.55, 1.55, z - 0.04, x + 0.55, 2.15, z + 0.04, C.black); panel('x', z - 0.045, -1, x - 0.52, x + 0.52, 1.58, 2.12, A.gate, 'screen'); panel('x', z + 0.045, 1, x - 0.52, x + 0.52, 1.58, 2.12, A.gate, 'screen');
      solid(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0, 2.15, 'metal'); }
  }

  yield;
  // ================================================================ lights (5), interior box, nav
  for (const z of [1219.6, 1226.4]) K.light(-1482.2, 3.9, z, { color: 0xf2f5ff, intensity: 28, distance: 15 });
  for (const [x, z] of [[-1488.2, 1236.0], [-1477.0, 1236.0], [-1482.6, 1244.0]]) K.light(x, 3.9, z, { color: 0xf2f5ff, intensity: 28, distance: 15 });
  K.interior({ x0: WX, z0: 1214.8, x1: EX, z1: SZ }, -0.3, DK + 0.1, { fog: 1.0 });
  if (!live) {
    K.navOpen.push([(DX0 + DX1) / 2, 1210.5, (DX0 + DX1) / 2, 1217.5, 1.6]);
    K.navOpen.push([-1480.5, 1217.5, -1480.5, 1234.5, 1.6], [-1484, 1222, -1477, 1222, 5], [-1483.2, 1234.5, -1483.2, 1246, 3]);
  }
}

// ---------------------------------------------------------------- module hook (airport-terminal.js)
/**
 * The Earhart Terminal lobby + gate lounge: colliders, light descriptors, interiorBoxes and navOpen now (dry kit at
 * baseY ab: all world), meshes in interior.build() (meshOnly kit at ab, parented under the terrainAware module group).
 * `glass` is the clear glazing the module swaps onto its portal / apron / lounge windows while the interior shows.
 */
export function airportTerminalInterior(ab = 0) {
  const materials = mats();
  const o = { baseY: ab, origin: [0, 0], yaw: 0, materials, name: 'airport-terminal-interior' };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, false, materials));
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  const out = { solids, boxes, interiorBoxes, lights, navOpen, group: null, tris: 0, draws: 0, glass: materials.glass };
  let building = null;
  out.interior = {
    anchor: [-1483, 1231], radius: 120, show: 8, see: 70,
    entrances: [[(DX0 + DX1) / 2, 1215.0, ab + 1.5], [-1478.5, GZ, ab + 1.8], [-1487.8, GZ, ab + 1.8], [GWX, 1233.35, ab + 1.8]],
    // warm (hotspots.js): paint the canvases a part per slice, then make the materials (and their textures)
    warm: [...TEXW, () => Object.values(materials)],
    // sliced build: ~3 ms a frame (+ one step); one build only (re-entry gets the same promise). perf: the merged buffers become meshes
    // in the slices too (niswonger-interior.js premesh)
    build: () => (building ??= (async () => {
      const K = createInterior({ ...o, meshOnly: true });
      const bufs = trackBufs(K);
      await runPlan((function* () { yield* plan(K, true, materials); yield* premesh(bufs); })(), 3);
      const { tris } = K.finish();
      K.group.traverse((m) => {
        if (!m.isMesh) return;
        m.castShadow = false; m.receiveShadow = false; // world: no sun-shadow streaks inside
        const mm = m.material; if (mm && mm !== materials.glass && mm !== materials.light && mm !== materials.screen) mm.userData.interior = true;
      });
      K.group.userData.tris = tris;
      out.group = K.group; out.tris = tris; out.draws = K.group.children.length;
      return { group: K.group };
    })()),
  };
  out.update = () => {};
  out.isShown = () => !!(out.group && out.group.visible && out.group.parent);
  out.noGrass = [[[-1494.5, 1214.8], [-1471.5, 1214.8], [-1471.5, 1248.6], [-1494.5, 1248.6]]];
  return out;
}
