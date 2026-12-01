// CityBus (Greater Lafayette Public Transportation Corporation) 40-ft Gillig Low Floor diesel-electric hybrid, bus 1707, generated in code.
// build(G, zone) -> { id, group, solids, update, stats }.
// Reference: reference/desktop-campus-map/Research/exterior-references/tour-CityBus-1.jpg (bus 1707 at the downtown CityBus Center, driver side 3/4
// front) + reference/hifi/props-citybus/*. Livery: white body, blue roof cap + blue band above the windows with white "GREATER LAFAYETTE PUBLIC
// TRANSPORTATION CORPORATION", black tinted window band, sky-blue lower graphic with clouds and a white swoosh rising towards the rear, red CityBus bus
// icon over blue "CityBus" / green "HYBRID", white "CLEAN AIR ELECTRIC HYBRID" panel at the rear of the band, white hybrid roof pod over the rear
// half, amber LED destination sign, folded bike rack, black wrap bumper, polished aluminium wheels (duals at the rear).
// Dimensions: Gillig LF 40': body 12.2 m, width 2.59 m (102"), roof 2.96 m (116"), pod to ~3.36 m, wheelbase 7.21 m (284"), front overhang 2.16 m.
// Placed at two campus stops (the downtown CityBus Center is off-map): N University St in front of Beering Hall (north-bound kerb lane, door to
// the east kerb) and Mc Cutcheon Drive by McCutcheon Hall (south-bound kerb lane, door to the west kerb). Each stop gets a CityBus stop sign post.
// One atlas = one material for every bus + its sign; near/far swap at 220 m (see lib/g7-vehicles.js).
import { Group } from 'three';
import { Buf } from './lib/common.js';
import { Atlas, archLine, archStations, box, emitter, loft, lodSwitch, pl, planePainter, pose, sidePainter, stations, tube, wheel, wheelFar } from './lib/g7-vehicles.js';

const MATS = {
  wht: { c: '#f3f4f2', r: 0.3, m: 0 }, blue: { c: '#2e80d2', r: 0.3, m: 0 }, logoB: { c: '#1f63c4', r: 0.35, m: 0 }, green: { c: '#3d9a2a', r: 0.35, m: 0 },
  red: { c: '#d3202c', r: 0.35, m: 0 }, sky: { c: '#a9cdef', r: 0.32, m: 0 }, skyD: { c: '#78acdf', r: 0.32, m: 0 }, blk: { c: '#0c0d0f', r: 0.4, m: 0 },
  glassT: { c: '#3a444e', r: 0.1, m: 0.2 }, glassF: { c: '#56616b', r: 0.1, m: 0.15 }, dash: { c: '#26292d', r: 0.7, m: 0 }, seat: { c: '#2f3a48', r: 0.8, m: 0 }, pole: { c: '#d8b02a', r: 0.4, m: 0.2 }, frame: { c: '#2a2c2f', r: 0.4, m: 0.3 }, rubber: { c: '#19191a', r: 0.92, m: 0 },
  plastic: { c: '#141516', r: 0.6, m: 0 }, alu: { c: '#c9ccd0', r: 0.18, m: 1 }, chrome: { c: '#d8dadc', r: 0.1, m: 1 }, dark: { c: '#050506', r: 0.8, m: 0 },
  grey: { c: '#6b6f74', r: 0.5, m: 0.3 }, louvre: { c: '#3a3d41', r: 0.5, m: 0.4 }, amber: { c: '#f09a1a', r: 0.2, m: 0, e: '#5a3000' }, tail: { c: '#a30e18', r: 0.15, m: 0, e: '#300004' },
  lensC: { c: '#e2e6ea', r: 0.06, m: 0.6 }, led: { c: '#ffb43a', r: 0.3, m: 0, e: '#ff9d1e' }, sign: { c: '#050505', r: 0.3, m: 0 }, galv: { c: '#9da1a5', r: 0.4, m: 0.8 },
  conc: { c: '#b9b6ae', r: 0.9, m: 0 }, plate: { c: '#f1f1ee', r: 0.5, m: 0 }, navy: { c: '#1d2a5a', r: 0.5, m: 0 }, steel: { c: '#b4b9be', r: 0.32, m: 0.25 }, ad: { c: '#1d4f91', r: 0.4, m: 0 },
};
const SW = ['wht', 'blue', 'blk', 'glassT', 'rubber', 'plastic', 'alu', 'chrome', 'dark', 'grey', 'amber', 'tail', 'lensC', 'conc', 'galv', 'frame', 'red', 'sky', 'steel'];
const ROUTE = ['13', 'SILVER LOOP'];

const BUS = (() => {
  const L = 12.2, H = 3.0, W = 1.295, fa = 10.04, ra = fa - 7.21, wr0 = 0.5, ar = 0.6;
  const arches = [{ x: ra, y: wr0, r: ar + 0.02 }, { x: fa, y: wr0, r: ar }];
  const base = pl([[0, 0.42], [0.25, 0.36], [0.6, 0.32], [11.6, 0.3], [12.0, 0.31], [12.2, 0.34]]);
  const yb = archLine(base, arches);
  const yr = pl([[0, 2.86], [0.12, 2.93], [0.3, 2.96], [11.75, 2.96], [11.95, 2.93], [12.1, 2.88], [12.2, 2.82]]);
  const yt = pl([[0, 2.7], [11.9, 2.72], [12.2, 2.7]]);
  const prof = (x) => ({ yb: yb(x), yt: yt(x), yr: yr(x), w: W, wg: W - 0.008, wr: W - 0.05, rb: 0.05, rs: 0.02, rr: 0.16, crown: 0.025 });
  const extra = [0.12, 0.3, 11.75, 11.95, 12.1, ...archStations(arches, 16)];
  return { L, H, W, fa, ra, wr0, ar, arches, prof, extra, Rf: 0.2, Rr: 0.16, Hfr: 3.0 };
})();

// ------------------------------------------------------------ painting helpers (map-only gradients / soft shapes)
const mapG = (A) => A.L[0].g;
function gradFill(A, path, stops, p0, p1, key) {
  A.each((g, st, l) => {
    g.beginPath(); path(g);
    if (l.kind === 'map') { const gr = g.createLinearGradient(p0[0], p0[1], p1[0], p1[1]); for (const [t, c] of stops) gr.addColorStop(t, c); g.fillStyle = gr; } else g.fillStyle = st(key);
    g.fill();
  });
}
const pathOf = (S, pts) => (g) => { pts.forEach((p, i) => { const [X, Y] = S.P(p[0], p[1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); };
const sample = (f, x0, x1, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return [x, f(x)]; });

// red CityBus icon: a stylised bus seen from the front, leaning, white windscreen stripes and lamps (centre X, Y px, height h px)
function busIcon(A, X, Y, h, sx = 1) {
  A.each((g, st) => {
    g.translate(X, Y); g.scale((h / 100) * sx, h / 100); g.rotate(-0.28);
    g.fillStyle = st('red'); g.beginPath(); g.moveTo(-34, -50); g.quadraticCurveTo(0, -60, 34, -50); g.lineTo(40, 34); g.quadraticCurveTo(0, 46, -40, 34); g.closePath(); g.fill();
    g.fillStyle = st('wht');
    for (let i = 0; i < 3; i++) { const y = -36 + i * 16; g.beginPath(); g.moveTo(-28, y); g.quadraticCurveTo(0, y - 7, 28, y); g.lineTo(29, y + 8); g.quadraticCurveTo(0, y + 1, -29, y + 8); g.closePath(); g.fill(); }
    g.beginPath(); g.arc(-24, 24, 5, 0, 7); g.arc(24, 24, 5, 0, 7); g.fill();
    g.fillRect(-14, 20, 28, 4);
    g.fillStyle = st('red'); g.fillRect(-36, 40, 14, 12); g.fillRect(22, 40, 14, 12); // wheels
  });
}
// "CityBus" wordmark (+ optional HYBRID) centred at px X, Y (cap centre), cap px, sx = horizontal px scale fix
function wordmark(A, X, Y, cap, w, hybrid) {
  A.text('logoB', 'CityBus', X, Y, cap, { w, font: '"Arial Rounded MT Bold", "Arial Black", Arial, sans-serif', weight: 900, ls: -cap * 0.03, stroke: hybrid ? { key: 'wht', w: cap * 0.06 } : undefined });
  if (hybrid) A.text('green', 'HYBRID', X + w * 0.18, Y + cap * 1.05, cap * 0.42, { w: w * 0.5, font: 'Arial, sans-serif', weight: 900, ls: cap * 0.05, italic: true, stroke: { key: 'wht', w: cap * 0.04 } });
}

function paintSides(A, V, reg) {
  const { L, H } = V;
  for (const flip of [false, true]) {
    const right = !flip, S = sidePainter(A, flip ? reg.left : reg.right, L, H, flip);
    S.rect('wht', 0, 0, L, H);
    // --- sky graphic: lower body from the rear to just ahead of the front wheel, deeper blue at the bottom, clouds above a white swoosh
    const winB = 1.4, swY = (x) => 1.1 + 0.26 * Math.sqrt(Math.max(0, (9.6 - x) / 9.2)), swT = (x) => 0.04 + 0.1 * Math.max(0, (x - 0.4) / 9.2);
    const skyTop = (x) => (x < 9.95 ? winB : winB - (winB - 0.3) * Math.sin((Math.min(1, (x - 9.95) / 0.8) * Math.PI) / 2));
    const skyPts = [[0, 0.3], ...sample(skyTop, 0, 10.75, 50), [10.75, 0.3]];
    { const [, y0] = S.P(0, winB), [, y1] = S.P(0, 0.3); gradFill(A, pathOf(S, skyPts), [[0, '#c4ddf5'], [0.4, '#93c0ec'], [1, '#4d8ed8']], [0, y0], [0, y1], 'sky'); }
    // clouds (map only), clipped to the sky above the swoosh
    S.clipDraw([...sample(skyTop, 0, 10.75, 30), ...sample((x) => swY(x) + swT(x) / 2, 10.75, 0, 30)], () => {
      const g = mapG(A);
      const clouds = [[1.0, 1.32, 0.9], [2.4, 1.36, 1.1], [3.9, 1.33, 0.8], [5.2, 1.36, 1.0], [6.6, 1.38, 0.7], [7.7, 1.35, 0.9], [8.9, 1.3, 0.6], [9.8, 1.25, 0.5]];
      for (const [cx, cy, s] of clouds) for (let k = 0; k < 5; k++) {
        const [X, Y] = S.P(cx + (k - 2) * 0.22 * s, cy + (k % 2) * 0.05); const r = (0.16 + (k % 3) * 0.05) * s * S.sy;
        const gr = g.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(X, Y, r * 1.6, r, 0, 0, 7); g.fill();
      }
    });
    // lower clouds below the swoosh (fainter)
    S.clipDraw([[0, 0.3], ...sample((x) => swY(x) - swT(x) / 2, 0, 10.6, 30), [10.6, 0.3]], () => {
      const g = mapG(A);
      for (const [cx, cy, s] of [[1.6, 0.75, 1.2], [3.6, 0.62, 1.4], [5.8, 0.7, 1.1], [8.2, 0.55, 1.0]]) {
        const [X, Y] = S.P(cx, cy), r = 0.28 * s * S.sy, gr = g.createRadialGradient(X, Y, 0, X, Y, r);
        gr.addColorStop(0, 'rgba(235,244,252,0.75)'); gr.addColorStop(1, 'rgba(235,244,252,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(X, Y, r * 2.2, r, 0, 0, 7); g.fill();
      }
    });
    // fade the sky to white towards the front (map only)
    { const g = mapG(A), [x0] = S.P(9.7, 0), [x1] = S.P(10.8, 0); g.save(); g.beginPath(); pathOf(S, skyPts)(g); g.clip(); const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, 'rgba(243,244,242,0)'); gr.addColorStop(1, 'rgba(243,244,242,1)'); g.fillStyle = gr; g.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0) + 2, A.H); g.restore(); }
    // white swoosh
    S.poly('wht', [...sample((x) => swY(x) + swT(x) / 2, 0.3, 9.6, 40), [9.75, 1.1], ...sample((x) => swY(x) - swT(x) / 2, 9.6, 0.3, 40)]);
    // --- window band (tinted), mullions, driver window
    const wx0 = right ? 0.4 : 1.05, wx1 = right ? 10.45 : 10.4;
    { const [, y0] = S.P(0, 2.5), [, y1] = S.P(0, winB); gradFill(A, pathOf(S, [[wx0, winB], [wx1, winB], [wx1, 2.5], [wx0, 2.5]]), [[0, '#9aa6b1'], [0.3, '#5f6b77'], [0.65, '#3a444e'], [1, '#2a3139']], [0, y0], [0, y1], 'glassT'); }
    for (let x = wx0 + 0.35; x < wx1 - 0.5; x += 0.8) S.rrect('seat', x, winB, x + 0.42, winB + 0.3, 0.07); // seat backs through the glass
    for (let x = wx0 + 1.42; x < wx1 - 0.3; x += 1.42) S.rect('frame', x - 0.025, winB, x + 0.025, 2.5);
    S.line('frame', 0.02, [[wx0, 2.0], [wx1, 2.0]]); // transom of the hopper windows
    if (!right) { // driver window + radiator louvre at the left rear
      S.rrect('frame', 10.52, 1.28, 11.86, 2.52, 0.05); S.rrect('glassF', 10.56, 1.32, 11.82, 2.48, 0.04); S.line('frame', 0.02, [[11.2, 1.32], [11.2, 2.48]]);
      S.rrect('louvre', 0.2, 1.45, 0.92, 2.35, 0.03); for (let y = 1.5; y < 2.33; y += 0.045) S.line('grey', 0.012, [[0.24, y], [0.88, y]]);
    } else { // curb side: front door (bi-fold, glass) + rear door (just ahead of the rear wheels) + side destination sign
      for (const [d0, d1] of [[10.72, 11.9], [3.95, 5.15]]) {
        S.rect('frame', d0, 0.33, d1, 2.52); const m = (d0 + d1) / 2;
        for (const [a, b] of [[d0 + 0.04, m - 0.015], [m + 0.015, d1 - 0.04]]) { S.rect('glassF', a, 0.42, b, 2.46); S.rect('frame', a, 1.0, b, 1.06); }
      }
      S.rect('sign', 9.2, 2.12, 10.35, 2.42); S.text('led', `${ROUTE[0]} ${ROUTE[1]}`, 9.775, 2.27, 0.1, { w: 1.0, font: '"Courier New", monospace', weight: 700 });
    }
    // --- blue band + roof cap
    S.rect('blue', 0, 2.5, L, H);
    S.text('wht', 'GREATER LAFAYETTE PUBLIC TRANSPORTATION CORPORATION', right ? 6.6 : 8.75, 2.645, 0.1, { w: 4.9, font: 'Arial, "Helvetica Neue", sans-serif', weight: 700 });
    S.rect('wht', 0.2, 2.53, 2.25, 2.77); S.text('blue', 'CLEAN AIR ELECTRIC HYBRID', 1.225, 2.65, 0.075, { w: 1.85, font: 'Arial, sans-serif', weight: 700 });
    // --- logo: red icon over CityBus / HYBRID, between the axles
    { const lx = right ? 7.1 : 6.6, [X, Y] = S.P(lx + (flip ? -0.42 : 0.42), 1.62); busIcon(A, X, Y, 0.86 * S.sy, S.sx / S.sy * (flip ? -1 : 1));
      const [X2, Y2] = S.P(lx, 0.98); wordmark(A, X2, Y2, 0.36 * S.sy, 1.85 * S.sx, true); }
    S.text('red', 'www.gocitybus.com', 1.35, 1.25, 0.045, { w: 0.9, font: 'Arial, sans-serif', weight: 700 });
    // --- arches (black rubber trim), rub rail, skirt edge, markers, fleet numbers
    for (const a of V.arches) S.line('blk', 0.05, sample((x) => a.y + Math.sqrt(Math.max(0, a.r * a.r - (x - a.x) ** 2)) + 0.025, a.x - a.r - 0.02, a.x + a.r + 0.02, 24));
    S.rect('blk', 0, 0.3, L, 0.37);
    for (const mx of [0.15, 6.4, 11.95]) S.rrect(mx > 1 ? 'amber' : 'tail', mx - 0.05, 0.45, mx + 0.05, 0.5, 0.01);
    S.rrect('amber', 11.95, 2.82, 12.08, 2.87, 0.01); S.rrect('tail', 0.08, 2.82, 0.2, 2.87, 0.01);
    S.text('blk', '1707', 11.35, 0.62, 0.07, { font: 'Arial, sans-serif', weight: 700 });
    S.text('wht', '1707', 0.75, 2.86, 0.07, { font: 'Arial, sans-serif', weight: 700 });
  }
}

function paintEnds(A, V, reg) {
  const W = V.W, L = V.L;
  // top (plan): white roof, blue roof-edge curves along both sides, blue front cap, escape hatches
  const T = planePainter(A, reg.top, 0, L, -W, W);
  T.rect('wht', 0, -W, L, W);
  for (const s of [-1, 1]) T.rect('blue', 0, s * 1.08, L, s * W);
  T.rect('blue', L - 0.45, -W, L, W);
  for (const hx of [7.4, 9.3]) T.rrect('grey', hx - 0.42, -0.42, hx + 0.42, 0.42, 0.05), T.rrect('wht', hx - 0.38, -0.38, hx + 0.38, 0.38, 0.05);
  // front (a = -z: the image left is the curb/door side)
  const F = planePainter(A, reg.front, -W, W, 0, V.Hfr);
  F.rect('wht', -W, 0, W, V.Hfr);
  F.rect('blue', -W, 2.78, W, V.Hfr);
  F.rrect('blk', -1.13, 1.1, 1.13, 2.8, 0.1);
  { const [x0, y0] = F.P(0, 2.48), [, y1] = F.P(0, 1.15); gradFill(A, (g) => { const [a, b] = F.P(-1.08, 2.48), [c, d] = F.P(1.08, 1.15); g.roundRect(a, b, c - a, d - b, 0.08 * F.sy); }, [[0, '#c6ced6'], [0.3, '#97a2ac'], [0.7, '#6e7984'], [1, '#55606a']], [x0, y0], [x0, y1], 'glassF'); }
  // interior seen through the windscreen (a > 0 = driver side): dash, driver seat + steering wheel, yellow stanchion, farebox
  F.rrect('dash', -1.06, 1.15, 1.06, 1.36, 0.04);
  F.rrect('seat', 0.32, 1.36, 0.86, 1.92, 0.08); F.rrect('dash', 0.4, 1.36, 0.78, 1.5, 0.03);
  { const [X, Y] = F.P(0.56, 1.5); A.stroke('dash', 0.022 * F.sy, (g) => g.ellipse(X, Y, 0.2 * F.sx, 0.06 * F.sy, 0, 0, 7)); }
  F.rect('pole', -0.62, 1.36, -0.595, 2.48); F.rect('pole', 0.12, 1.36, 0.145, 2.48); F.rrect('dash', -0.05, 1.36, 0.2, 1.62, 0.02);
  // diagonal sky reflection streak (map only)
  { const g = mapG(A), [a, b] = F.P(-1.08, 2.48), [c, d] = F.P(1.08, 1.15); g.save(); g.beginPath(); g.rect(a, b, c - a, d - b); g.clip(); g.fillStyle = 'rgba(235,242,248,0.22)'; const [p, q] = F.P(-0.2, 2.48), [r] = F.P(0.25, 2.48), [u, v] = F.P(-0.75, 1.15), [w] = F.P(-0.35, 1.15); g.beginPath(); g.moveTo(p, q); g.lineTo(r, q); g.lineTo(w, v); g.lineTo(u, v); g.closePath(); g.fill(); g.restore(); }
  F.line('frame', 0.012, [[0.02, 1.15], [0.02, 2.48]]);
  F.rect('sign', -1.0, 2.52, 1.0, 2.76);
  F.text('led', ROUTE[0], -0.8, 2.64, 0.13, { font: '"Courier New", monospace', weight: 700 });
  F.text('led', ROUTE[1], 0.12, 2.64, 0.13, { w: 1.35, font: '"Courier New", monospace', weight: 700 });
  for (const a of [-1.06, -0.2, 0, 0.2, 1.06]) F.rrect('amber', a - 0.05, 2.86, a + 0.05, 2.92, 0.015);
  // lower front: wordmark (curb side) + fleet number (driver side), lamp clusters, black lower valance
  { const [X, Y] = F.P(-0.42, 0.93); wordmark(A, X, Y, 0.13 * F.sy, 0.78 * F.sx, false); }
  F.text('logoB', '1707', 0.62, 0.93, 0.09, { font: 'Arial, sans-serif', weight: 900, w: 0.36 });
  for (const s of [-1, 1]) {
    F.rrect('blk', s > 0 ? 0.72 : -1.2, 0.68, s > 0 ? 1.2 : -0.72, 0.84, 0.05);
    F.circle('lensC', s * 0.83, 0.76, 0.055); F.circle('lensC', s * 0.98, 0.76, 0.055); F.circle('chrome', s * 0.83, 0.76, 0.03); F.circle('chrome', s * 0.98, 0.76, 0.03);
    F.circle('amber', s * 1.13, 0.76, 0.04);
  }
  F.rect('blk', -W, 0, W, 0.56);
  // rear (a = +z)
  const R = planePainter(A, reg.rear, -W, W, 0, V.Hfr);
  R.rect('wht', -W, 0, W, V.Hfr);
  R.rect('blue', -W, 2.5, W, V.Hfr);
  R.text('wht', '1707', 0, 2.68, 0.12, { font: 'Arial, sans-serif', weight: 900 });
  R.rrect('glassT', -0.95, 1.8, 0.95, 2.42, 0.06);
  // engine door with louvres + ad panel
  R.rrect('ad', -1.05, 1.25, 1.05, 1.72, 0.04);
  { const [X, Y] = R.P(0.05, 1.485); wordmark(A, X, Y, 0.14 * R.sy, 0.85 * R.sx, false); A.text('wht', 'CityBus', X, Y, 0.14 * R.sy, { w: 0.85 * R.sx, font: '"Arial Rounded MT Bold", "Arial Black", Arial, sans-serif', weight: 900 }); }
  R.rrect('grey', -0.95, 0.42, 0.95, 1.18, 0.03); R.rrect('wht', -0.92, 0.45, 0.92, 1.15, 0.03);
  for (let y = 0.55; y < 1.1; y += 0.05) R.line('louvre', 0.018, [[-0.7, y], [0.7, y]]);
  for (const s of [-1, 1]) { R.rrect('blk', s * 1.02 - 0.1, 0.45, s * 1.02 + 0.1, 1.38, 0.05); for (const [y, k] of [[1.25, 'tail'], [1.05, 'tail'], [0.85, 'amber'], [0.62, 'lensC']]) R.circle(k, s * 1.02, y, 0.075); }
  R.rect('plate', -0.155, 0.28, 0.155, 0.43); R.text('navy', 'INDIANA', 0, 0.41, 0.016, { font: 'Arial', weight: 700 }); R.text('navy', 'BUS 1707', 0, 0.345, 0.045, { font: 'Arial', weight: 700, w: 0.26 });
  R.rect('blk', -W, 0, W, 0.3);
}
function wheelFace(A, R) { // polished aluminium 10-hand-hole wheel, hub cap + 10 nuts
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2, r = R.w / 2;
  A.fill('alu', (g) => g.rect(R.x, R.y, R.w, R.h));
  A.stroke('grey', r * 0.04, (g) => g.arc(cx, cy, r * 0.93, 0, 7));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; A.fill('dark', (g) => g.ellipse(cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66, r * 0.12, r * 0.08, a + Math.PI / 2, 0, 7)); }
  A.fill('grey', (g) => g.arc(cx, cy, r * 0.44, 0, 7)); A.fill('chrome', (g) => g.arc(cx, cy, r * 0.4, 0, 7));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.31; A.fill('grey', (g) => g.arc(cx + Math.cos(a) * r * 0.31, cy + Math.sin(a) * r * 0.31, r * 0.04, 0, 7)); }
  A.fill('alu', (g) => g.arc(cx, cy, r * 0.2, 0, 7)); A.stroke('grey', r * 0.02, (g) => g.arc(cx, cy, r * 0.2, 0, 7));
}
function stopSign(A, R) { // CityBus stop plate: blue, white wordmark + red icon, BUS STOP, route tab
  const P = planePainter(A, R, -0.23, 0.23, 0, 0.66);
  P.rect('ad', -0.23, 0, 0.23, 0.66); P.rect('wht', -0.215, 0.015, 0.215, 0.645); P.rect('ad', -0.205, 0.025, 0.205, 0.635);
  { const [X, Y] = P.P(0.0, 0.53); busIcon(A, X - 0.12 * P.sx, Y, 0.1 * P.sy); A.text('wht', 'CityBus', X + 0.04 * P.sx, Y, 0.06 * P.sy, { w: 0.26 * P.sx, font: '"Arial Rounded MT Bold", "Arial Black", Arial, sans-serif' }); }
  P.text('wht', 'BUS', 0, 0.38, 0.075, { font: 'Arial, sans-serif', weight: 900, w: 0.2 });
  P.text('wht', 'STOP', 0, 0.27, 0.075, { font: 'Arial, sans-serif', weight: 900, w: 0.28 });
  P.rect('wht', -0.18, 0.06, 0.18, 0.18); P.text('ad', `${ROUTE[0]}  ${ROUTE[1]}`, 0, 0.12, 0.045, { font: 'Arial, sans-serif', weight: 900, w: 0.32 });
}

// 1536x1024 atlas (~8 MB with mips): side bands 1536 x 300 (126 px/m along, 100 px/m up), plan band, then front | rear | wheel | stop plate | swatches
function makeAtlas(V) {
  const A = new Atlas(1536, 1024, MATS), sh = 300;
  const reg = { right: A.region(0, 0, 1536, sh), left: A.region(0, sh, 1536, sh), top: A.region(0, 2 * sh, 1536, 110) };
  const y4 = 2 * sh + 110;
  reg.front = A.region(0, y4, 300, 1024 - y4); reg.rear = A.region(300, y4, 300, 1024 - y4); reg.wheel = A.region(608, y4 + 8, 150, 150); reg.sign = A.region(768, y4 + 8, 140, 200);
  A.rect('wht', 0, 0, 1536, 1024);
  A.swatches(SW, 920, y4 + 8, 32);
  paintSides(A, V, reg); paintEnds(A, V, reg); wheelFace(A, reg.wheel); stopSign(A, reg.sign);
  return { A, reg };
}

const off = (E, dx) => ({ tri: (a, b, c, ua, ub, uc) => E.tri([a[0] + dx, a[1], a[2]], [b[0] + dx, b[1], b[2]], [c[0] + dx, c[1], c[2]], ua, ub, uc) });
const quad = (E, a, b, c, d, R) => { E.tri(a, b, c, R.uv(0, 0), R.uv(1, 0), R.uv(1, 1)); E.tri(a, c, d, R.uv(0, 0), R.uv(1, 1), R.uv(0, 1)); };

function buildBus(V, A, reg, P, mat, signAt) {
  const near = new Buf(mat), far = new Buf(mat), E = emitter(near, P.T), EF = emitter(far, P.T), sw = A.sw, { L, W } = V;
  const uv = {
    side: (x, y, right) => (right ? reg.right.uv(x / L, Math.min(1, y / V.H)) : reg.left.uv(1 - x / L, Math.min(1, y / V.H))),
    top: (x, z) => reg.top.uv(x / L, (W - z) / (2 * W)), front: (z, y) => reg.front.uv((W - z) / (2 * W), Math.min(1, y / V.Hfr)), rear: (z, y) => reg.rear.uv((z + W) / (2 * W), Math.min(1, y / V.Hfr)),
  };
  loft(E, { L, prof: V.prof, xs: stations(L, 0.3, V.extra, [0.01, 0.03, 0.06, 0.1, 0.15, 0.2]), Rf: V.Rf, Rr: V.Rr, uv, arc: 4, topNy: 0.6 });
  loft(EF, { L, prof: V.prof, xs: stations(L, 1.5, [0.3, 11.75, ...archStations(V.arches, 4)], [0.06, 0.2]), Rf: V.Rf, Rr: V.Rr, uv, arc: 1, topNy: 0.6 });
  // hybrid roof pod (white fairing over the rear ~half of the roof) + front escape hatches
  const all = () => sw.wht, podUV = { side: all, top: all, front: all, rear: all };
  const podL = 5.7, podProf = pl([[0, 0.2], [0.2, 0.33], [0.4, 0.38], [podL - 0.8, 0.38], [podL - 0.25, 0.3], [podL, 0.12]]);
  loft(off(E, 0.18), { L: podL, prof: (x) => ({ yb: 2.86, yt: 2.98 + podProf(x) * 0.45, yr: 2.98 + podProf(x), w: 1.08, wg: 1.06, wr: 0.96, rb: 0.02, rs: 0.03, rr: 0.1, crown: 0.01 }), xs: stations(podL, 0.4, [0.2, 0.4, podL - 0.8, podL - 0.25]), Rf: 0.25, Rr: 0.12, uv: podUV, arc: 3 });
  box(EF, 0.2, 2.9, -1.06, 0.2 + podL, 3.34, 1.06, sw.wht);
  for (const hx of [7.4, 9.3]) box(E, hx - 0.4, 2.96, -0.4, hx + 0.4, 3.02, 0.4, sw.wht);
  // wheels: single front, dual rear; arch liners
  for (const s of [1, -1]) {
    wheel(E, V.fa, V.wr0, s * 1.2, s, { R: V.wr0, rim: 0.286, width: 0.28, seg: 32, face: reg.wheel, Rface: 0.286, rubber: sw.rubber, dark: sw.dark, dish: [[0.286, 0.01], [0.27, 0.03], [0.2, 0.06], [0.13, 0.04], [0.11, 0.0], [0.0001, -0.02]] });
    wheel(E, V.ra, V.wr0, s * 1.26, s, { R: V.wr0, rim: 0.286, width: 0.28, seg: 32, face: reg.wheel, Rface: 0.286, rubber: sw.rubber, dark: sw.dark, dish: [[0.286, 0.012], [0.27, 0.05], [0.2, 0.12], [0.13, 0.14], [0.0001, 0.13]] });
    wheel(E, V.ra, V.wr0, s * 0.96, s, { R: V.wr0, rim: 0.286, width: 0.28, seg: 24, face: reg.wheel, Rface: 0.286, rubber: sw.rubber, dark: sw.dark });
    wheelFar(EF, V.fa, V.wr0, s * 1.2, s, V.wr0, 0.28, sw.alu, sw.rubber); wheelFar(EF, V.ra, V.wr0, s * 1.26, s, V.wr0, 0.58, sw.alu, sw.rubber);
    for (const a of V.arches) {
      const n = 16, r = a.r - 0.005;
      for (let i = 0; i < n; i++) {
        const a0 = -0.1 + ((Math.PI + 0.2) * i) / n, a1 = -0.1 + ((Math.PI + 0.2) * (i + 1)) / n, p = (an, z) => [a.x + Math.cos(an) * r, a.y + Math.sin(an) * r, z];
        const zo = s * (W - 0.01), zi = s * 0.55;
        s > 0 ? (E.tri(p(a0, zo), p(a1, zo), p(a1, zi), sw.plastic, sw.plastic, sw.plastic), E.tri(p(a0, zo), p(a1, zi), p(a0, zi), sw.plastic, sw.plastic, sw.plastic))
              : (E.tri(p(a0, zo), p(a1, zi), p(a1, zo), sw.plastic, sw.plastic, sw.plastic), E.tri(p(a0, zo), p(a0, zi), p(a1, zi), sw.plastic, sw.plastic, sw.plastic));
      }
    }
  }
  // bumpers (black wrap), front valance step
  box(E, L - 0.08, 0.27, -1.2, L + 0.13, 0.56, 1.2, sw.blk); box(EF, L - 0.08, 0.27, -1.2, L + 0.13, 0.56, 1.2, sw.blk);
  for (const s of [-1, 1]) box(E, L - 0.45, 0.27, s > 0 ? 1.18 : -1.31, L - 0.02, 0.55, s > 0 ? 1.31 : -1.18, sw.blk);
  box(E, -0.12, 0.3, -1.2, 0.05, 0.6, 1.2, sw.blk);
  // folded bike rack (stainless) standing in front of the lower windscreen
  const bx = L + 0.16;
  for (const z of [-0.5, 0.5]) tube(E, [bx, 0.62, z], [bx, 1.42, z], 0.02, sw.steel, 6);
  tube(E, [bx, 1.42, -0.5], [bx, 1.42, 0.5], 0.02, sw.steel, 6); tube(E, [bx, 0.66, -0.5], [bx, 0.66, 0.5], 0.02, sw.steel, 6);
  for (const z of [-0.22, 0.24]) { box(E, bx - 0.01, 0.66, z - 0.05, bx + 0.07, 1.4, z + 0.05, sw.steel); tube(E, [bx + 0.05, 1.18, z], [bx + 0.2, 1.3, z], 0.015, sw.steel, 5); }
  for (const z of [-0.45, 0.45]) tube(E, [L + 0.1, 0.5, z], [bx, 0.66, z], 0.025, sw.steel, 6);
  box(EF, bx - 0.02, 0.62, -0.5, bx + 0.04, 1.42, 0.5, sw.steel);
  // wipers parked upright on the windscreen
  tube(E, [L + 0.015, 1.22, 0.55], [L + 0.015, 2.32, 0.62], 0.012, sw.plastic, 4); tube(E, [L + 0.015, 1.22, -0.35], [L + 0.015, 2.32, -0.3], 0.012, sw.plastic, 4);
  // mirrors: curb side on a long arm from the top front corner; driver side on a short arm below the window line
  tube(E, [L - 0.06, 2.62, 1.16], [L + 0.34, 2.5, 1.36], 0.02, sw.blk, 6); tube(E, [L + 0.34, 2.5, 1.36], [L + 0.34, 2.26, 1.36], 0.02, sw.blk, 6);
  box(E, L + 0.27, 1.84, 1.24, L + 0.41, 2.27, 1.5, (k) => (k === 'b' ? sw.glassT : sw.blk));
  tube(E, [L - 0.5, 1.96, -1.28], [L - 0.3, 1.96, -1.56], 0.02, sw.blk, 6);
  box(E, L - 0.36, 1.72, -1.72, L - 0.22, 2.1, -1.46, (k) => (k === 'b' ? sw.glassT : sw.blk));
  // roof antennas / marker lamp lenses (front top, 3D)
  for (const a of [-1.06, -0.2, 0, 0.2, 1.06]) box(E, L - 0.02, 2.86, -a - 0.05, L + 0.015, 2.92, -a + 0.05, sw.amber);
  tube(E, [8.5, 2.98, 0.3], [8.5, 3.12, 0.3], 0.01, sw.plastic, 4, false);
  // stop sign post (galvanised square post + double-sided plate) at the front door
  if (signAt) {
    const [sx, sz] = signAt, R = reg.sign;
    box(E, sx - 0.03, 0, sz - 0.03, sx + 0.03, 2.95, sz + 0.03, sw.galv);
    box(E, sx - 0.012, 2.05, sz - 0.23, sx + 0.012, 2.71, sz + 0.23, sw.galv);
    quad(E, [sx + 0.013, 2.05, sz + 0.23], [sx + 0.013, 2.05, sz - 0.23], [sx + 0.013, 2.71, sz - 0.23], [sx + 0.013, 2.71, sz + 0.23], R);
    quad(E, [sx - 0.013, 2.05, sz - 0.23], [sx - 0.013, 2.05, sz + 0.23], [sx - 0.013, 2.71, sz + 0.23], [sx - 0.013, 2.71, sz - 0.23], R);
    box(E, sx - 0.35, 0, sz - 0.35, sx + 0.35, 0.03, sz + 0.35, sw.conc);
    box(EF, sx - 0.04, 0, sz - 0.04, sx + 0.04, 2.95, sz + 0.04, sw.galv); box(EF, sx - 0.02, 2.05, sz - 0.23, sx + 0.02, 2.71, sz + 0.23, sw.blue);
  }
  return { near, far };
}

export async function build(G, zone) {
  const group = new Group(); group.name = 'props-citybus';
  const V = BUS, { A, reg } = makeAtlas(V), mat = A.material(), solids = [], items = [];
  let tris = 0, trisFar = 0;
  // stops: [centre x, z, forward x, z, sign position in bus-local (x from the rear, z to the right = curb side)]
  const stops = [
    // N University St (way/895395206, centreline x ~ -219.4, half-width 3.2) in front of Beering Hall, north-bound: east kerb x ~ -216.2
    { name: 'citybus-beering', c: [-217.65, 182.0], f: [0, -1], sign: [V.L - 0.5, 3.3] },
    // Mc Cutcheon Drive (way/5332202, x ~ -1260.4, half-width 3.6) by McCutcheon Hall, south-bound: west kerb x ~ -1264.0
    { name: 'citybus-mccutcheon', c: [-1262.55, 214.0], f: [0, 1], sign: [V.L - 0.5, 3.0] },
  ];
  for (const st of stops) {
    const P = pose(st.c[0], st.c[1], st.f[0], st.f[1], V.L);
    const { near, far } = buildBus(V, A, reg, P, mat, st.sign);
    const mn = near.mesh(), mf = far.mesh(); mn.name = st.name; mf.name = st.name + '-far'; mf.visible = false;
    group.add(mn, mf); items.push({ near: mn, far: mf, x: st.c[0], z: st.c[1] });
    tris += near.tris; trisFar += far.tris;
    solids.push(P.foot(-0.14, V.L + 0.42, V.W + 0.03));
    const [sx, sz] = st.sign, sp = P.T([sx, 0, sz]); solids.push([[sp[0] - 0.08, sp[2] - 0.08], [sp[0] + 0.08, sp[2] - 0.08], [sp[0] + 0.08, sp[2] + 0.08], [sp[0] - 0.08, sp[2] + 0.08]]);
  }
  lodSwitch(group, items, 220);
  return { id: 'props-citybus', group, solids, stats: { tris, trisFar, buses: stops.length, draws: stops.length, stopsAt: stops.map((s) => s.name) }, update() {} };
}
