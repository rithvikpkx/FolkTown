// Greater Lafayette CityBus (`props-citybus`): two 40-ft Gillig Low Floor Diesel-Electric Hybrid campus transit buses
// (`#1707` northbound at Beering Hall Stop on N. University St, `#6002` southbound at McCutcheon Hall Stop on McCutcheon Dr).
// v2 upgrades:
//  1. Gillig rounded royal-blue fiberglass forehead brow (#1D63B8) + 5 glowing 3D round amber roof marker LEDs (3 center + 2 outer),
//     2-piece split safety-glass windshield w/ center rubber gasket & dual upright pantograph wipers, high-mounted curb mirror arm.
//  2. Crisp dot-matrix amber "13  SILVER LOOP" front & curb-side LED route headers + bright yellow interior ADA grab stanchions,
//     farebox, steering wheel & grey header visible through windshield and clear bi-fold doors.
//  3. Recessed curbside 2-leaf bi-fold glazed front boarding & rear exit doors w/ yellow ADA handrails & kneeling ramp trim,
//     diagonal 3-round-lamp headlight clusters, thin brushed-stainless Sportworks folded 2-bike rack, and distinct #1707 / #6002 decals.
//  4. Campus stop & shelter sidewalk fix (06-beering-stop-shelter-university-st.jpg): returns `clear` + `markPlaza` at both stops so
//     hifi/street.js never drops a boxy shelter across the sidewalk and zero grass/speckles bleed onto the road; Beering gets its real
//     set-back black slatted park bench + trash bin behind an unobstructed concrete walk, and McCutcheon gets a curved-roof dark-bronze
//     campus transit shelter on its own dedicated concrete pad completely behind the sidewalk!
import { Group } from 'three';
import { Buf } from './lib/common.js';
import { markPlaza } from './lib/g7-extras-kit.js';
import {
  Atlas, archLine, archStations, box, contactShadows, emitter, lathe, loft, lodSwitch,
  pl, planePainter, pose, sidePainter, stations, tube, wheel, wheelFar,
} from './lib/g7-vehicles.js';

const MATS = {
  wht: { c: '#f4f5f3', r: 0.28, m: 0.02 },
  blue: { c: '#1d63b8', r: 0.28, m: 0.04 },
  logoB: { c: '#1b5cc0', r: 0.32, m: 0 },
  green: { c: '#3b9828', r: 0.34, m: 0 },
  red: { c: '#d41e2a', r: 0.34, m: 0 },
  sky: { c: '#a6ccf0', r: 0.30, m: 0 },
  skyD: { c: '#72a8df', r: 0.30, m: 0 },
  blk: { c: '#0d0e11', r: 0.36, m: 0.04 },
  bronze: { c: '#26211d', r: 0.42, m: 0.48 },
  poly: { c: '#485664', r: 0.14, m: 0.25 },
  glassT: { c: '#333e48', r: 0.08, m: 0.24 },
  glassF: { c: '#4d5b68', r: 0.08, m: 0.20 },
  dash: { c: '#23262b', r: 0.68, m: 0 },
  hdr: { c: '#8e939a', r: 0.65, m: 0 },
  seat: { c: '#2b3848', r: 0.78, m: 0 },
  pole: { c: '#ecc226', r: 0.34, m: 0.25, e: '#2a2000' },
  frame: { c: '#24262a', r: 0.38, m: 0.30 },
  rubber: { c: '#18191b', r: 0.90, m: 0 },
  plastic: { c: '#141517', r: 0.58, m: 0 },
  alu: { c: '#cfd3d8', r: 0.16, m: 0.96 },
  chrome: { c: '#e0e4e8', r: 0.09, m: 0.98 },
  dark: { c: '#050507', r: 0.86, m: 0 },
  grey: { c: '#686c72', r: 0.48, m: 0.30 },
  louvre: { c: '#383b40', r: 0.48, m: 0.38 },
  amber: { c: '#ff9e18', r: 0.16, m: 0, e: '#b85c00' },
  tail: { c: '#b00e18', r: 0.14, m: 0, e: '#4a0006' },
  lensC: { c: '#e6ebf0', r: 0.06, m: 0.58, e: '#22262c' },
  led: { c: '#ffa41b', r: 0.26, m: 0, e: '#e07c08' },
  sign: { c: '#060607', r: 0.28, m: 0 },
  galv: { c: '#9ea3a8', r: 0.38, m: 0.80 },
  conc: { c: '#c4c0b7', r: 0.88, m: 0 },
  plate: { c: '#f2f2ef', r: 0.48, m: 0 },
  navy: { c: '#1b2958', r: 0.48, m: 0 },
  steel: { c: '#c4c9cf', r: 0.22, m: 0.85 },
  ad: { c: '#1b5094', r: 0.38, m: 0 },
};

const SW = [
  'wht', 'blue', 'blk', 'bronze', 'poly', 'glassT', 'glassF', 'pole', 'rubber', 'plastic',
  'alu', 'chrome', 'dark', 'grey', 'amber', 'tail', 'lensC', 'conc', 'galv', 'frame', 'red', 'sky', 'steel',
];
const ROUTE = ['13', 'SILVER LOOP'];

const BUS = (() => {
  const L = 12.2, H = 3.0, W = 1.295, fa = 10.04, ra = fa - 7.21, wr0 = 0.50, ar = 0.60;
  const arches = [{ x: ra, y: wr0, r: ar + 0.02 }, { x: fa, y: wr0, r: ar }];
  const base = pl([[0, 0.42], [0.25, 0.36], [0.60, 0.32], [11.6, 0.30], [12.0, 0.31], [12.2, 0.34]]);
  const yb = archLine(base, arches);
  // Smoothly rounded Gillig fiberglass front forehead brow (x = 11.45..12.2, 01-gillig-1707-driver-34-tour.jpg!)
  const yr = pl([[0, 2.86], [0.14, 2.93], [0.34, 2.96], [11.45, 2.96], [11.78, 2.945], [12.02, 2.89], [12.14, 2.82], [12.20, 2.74]]);
  const yt = pl([[0, 2.68], [11.6, 2.70], [12.05, 2.64], [12.20, 2.56]]);
  const prof = (x) => ({
    yb: yb(x),
    yt: yt(x),
    yr: yr(x),
    w: W,
    wg: W - 0.010,
    wr: x > 11.5 ? W - 0.085 : W - 0.055,
    rb: 0.05,
    rs: 0.025,
    rr: x > 11.5 ? 0.22 : 0.17,
    crown: x > 11.5 ? 0.045 : 0.028,
  });
  const extra = [0.14, 0.34, 11.45, 11.78, 12.02, 12.14, ...archStations(arches, 16)];
  return { L, H, W, fa, ra, wr0, ar, arches, prof, extra, Rf: 0.26, Rr: 0.16, Hfr: 3.0 };
})();

const mapG = (A) => A.L[0].g;
function gradFill(A, path, stops, p0, p1, key) {
  A.each((g, st, l) => {
    g.beginPath();
    path(g);
    if (l.kind === 'map') {
      const gr = g.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
      for (const [t, c] of stops) gr.addColorStop(t, c);
      g.fillStyle = gr;
    } else {
      g.fillStyle = st(key);
    }
    g.fill();
  });
}
const pathOf = (S, pts) => (g) => {
  pts.forEach((p, i) => { const [X, Y] = S.P(p[0], p[1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
  g.closePath();
};
const sample = (f, x0, x1, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return [x, f(x)]; });

// Crisp dot-matrix pixel grid overlay over amber Luminator LED destination headers so they never read blurry!
function dotMatrixOverlay(A, p0, p1, stepPx = 3) {
  const g = mapG(A);
  const x0 = Math.min(p0[0], p1[0]), x1 = Math.max(p0[0], p1[0]);
  const y0 = Math.min(p0[1], p1[1]), y1 = Math.max(p0[1], p1[1]);
  g.save();
  g.fillStyle = 'rgba(6, 6, 7, 0.34)';
  for (let x = x0; x < x1; x += stepPx) g.fillRect(x, y0, 1, y1 - y0);
  for (let y = y0; y < y1; y += stepPx) g.fillRect(x0, y, x1 - x0, 1);
  g.restore();
}

function busIcon(A, X, Y, h, sx = 1) {
  A.each((g, st) => {
    g.translate(X, Y);
    g.scale((h / 100) * sx, h / 100);
    g.rotate(-0.28);
    g.fillStyle = st('red');
    g.beginPath();
    g.moveTo(-34, -50); g.quadraticCurveTo(0, -60, 34, -50); g.lineTo(40, 34); g.quadraticCurveTo(0, 46, -40, 34);
    g.closePath();
    g.fill();
    g.fillStyle = st('wht');
    for (let i = 0; i < 3; i++) {
      const y = -36 + i * 16;
      g.beginPath(); g.moveTo(-28, y); g.quadraticCurveTo(0, y - 7, 28, y); g.lineTo(29, y + 8); g.quadraticCurveTo(0, y + 1, -29, y + 8); g.closePath(); g.fill();
    }
    g.beginPath(); g.arc(-24, 24, 5, 0, 7); g.arc(24, 24, 5, 0, 7); g.fill();
    g.fillRect(-14, 20, 28, 4);
    g.fillStyle = st('red'); g.fillRect(-36, 40, 14, 12); g.fillRect(22, 40, 14, 12);
  });
}

function wordmark(A, X, Y, cap, w, hybrid) {
  A.text('logoB', 'CityBus', X, Y, cap, {
    w,
    font: '"Arial Rounded MT Bold", "Arial Black", Arial, sans-serif',
    weight: 900,
    ls: -cap * 0.03,
    stroke: hybrid ? { key: 'wht', w: cap * 0.06 } : undefined,
  });
  if (hybrid) {
    A.text('green', 'HYBRID', X + w * 0.18, Y + cap * 1.05, cap * 0.42, {
      w: w * 0.5,
      font: 'Arial, sans-serif',
      weight: 900,
      ls: cap * 0.05,
      italic: true,
      stroke: { key: 'wht', w: cap * 0.04 },
    });
  }
}

function paintSides(A, V, reg) {
  const { L, H } = V;
  for (const flip of [false, true]) {
    const right = !flip, S = sidePainter(A, flip ? reg.left : reg.right, L, H, flip);
    S.rect('wht', 0, 0, L, H);

    // Sky-blue cumulus cloud wrap + rising white swoosh arc (01, 02, 05)
    const winB = 1.38;
    const swY = (x) => 1.08 + 0.27 * Math.sqrt(Math.max(0, (9.6 - x) / 9.2));
    const swT = (x) => 0.045 + 0.105 * Math.max(0, (x - 0.4) / 9.2);
    const skyTop = (x) => (x < 9.95 ? winB : winB - (winB - 0.30) * Math.sin((Math.min(1, (x - 9.95) / 0.8) * Math.PI) / 2));
    const skyPts = [[0, 0.30], ...sample(skyTop, 0, 10.75, 50), [10.75, 0.30]];
    {
      const [, y0] = S.P(0, winB), [, y1] = S.P(0, 0.30);
      gradFill(A, pathOf(S, skyPts), [[0, '#c6e0f7'], [0.42, '#8fc0ee'], [1, '#4386d4']], [0, y0], [0, y1], 'sky');
    }
    S.clipDraw([...sample(skyTop, 0, 10.75, 30), ...sample((x) => swY(x) + swT(x) / 2, 10.75, 0, 30)], () => {
      const g = mapG(A);
      const clouds = [[1.0, 1.30, 0.9], [2.4, 1.34, 1.1], [3.9, 1.31, 0.8], [5.2, 1.34, 1.0], [6.6, 1.36, 0.7], [7.7, 1.33, 0.9], [8.9, 1.28, 0.6], [9.8, 1.23, 0.5]];
      for (const [cx, cy, s] of clouds) {
        for (let k = 0; k < 5; k++) {
          const [X, Y] = S.P(cx + (k - 2) * 0.22 * s, cy + (k % 2) * 0.05);
          const r = (0.16 + (k % 3) * 0.05) * s * S.sy;
          const gr = g.createRadialGradient(X, Y, 0, X, Y, r);
          gr.addColorStop(0, 'rgba(255,255,255,0.95)');
          gr.addColorStop(0.6, 'rgba(255,255,255,0.70)');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = gr;
          g.beginPath(); g.ellipse(X, Y, r * 1.6, r, 0, 0, 7); g.fill();
        }
      }
    });
    S.clipDraw([[0, 0.30], ...sample((x) => swY(x) - swT(x) / 2, 0, 10.6, 30), [10.6, 0.30]], () => {
      const g = mapG(A);
      for (const [cx, cy, s] of [[1.6, 0.75, 1.2], [3.6, 0.62, 1.4], [5.8, 0.70, 1.1], [8.2, 0.55, 1.0]]) {
        const [X, Y] = S.P(cx, cy), r = 0.28 * s * S.sy, gr = g.createRadialGradient(X, Y, 0, X, Y, r);
        gr.addColorStop(0, 'rgba(235,244,252,0.75)');
        gr.addColorStop(1, 'rgba(235,244,252,0)');
        g.fillStyle = gr;
        g.beginPath(); g.ellipse(X, Y, r * 2.2, r, 0, 0, 7); g.fill();
      }
    });
    {
      const g = mapG(A), [x0] = S.P(9.7, 0), [x1] = S.P(10.8, 0);
      g.save();
      g.beginPath(); pathOf(S, skyPts)(g); g.clip();
      const gr = g.createLinearGradient(x0, 0, x1, 0);
      gr.addColorStop(0, 'rgba(244,245,243,0)');
      gr.addColorStop(1, 'rgba(244,245,243,1)');
      g.fillStyle = gr;
      g.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0) + 2, A.H);
      g.restore();
    }
    S.poly('wht', [...sample((x) => swY(x) + swT(x) / 2, 0.3, 9.6, 40), [9.75, 1.08], ...sample((x) => swY(x) - swT(x) / 2, 9.6, 0.3, 40)]);

    // Continuous flush-bonded dark-tinted window band + interior seats & yellow vertical grab stanchions!
    const wx0 = right ? 0.42 : 1.06, wx1 = right ? 10.55 : 10.42;
    {
      const [, y0] = S.P(0, 2.48), [, y1] = S.P(0, winB);
      gradFill(A, pathOf(S, [[wx0, winB], [wx1, winB], [wx1, 2.48], [wx0, 2.48]]), [[0, '#8ea0b0'], [0.28, '#536270'], [0.65, '#333e48'], [1, '#242c34']], [0, y0], [0, y1], 'glassT');
    }
    for (let x = wx0 + 0.35; x < wx1 - 0.5; x += 0.82) S.rrect('seat', x, winB, x + 0.42, winB + 0.30, 0.07);
    for (let x = wx0 + 1.15; x < wx1 - 0.5; x += 1.64) S.rect('pole', x, winB + 0.04, x + 0.032, 2.40);

    if (!right) {
      // Driver-side: 7 frameless passenger bays + 2-part sliding driver signal window + rear radiator louver grille (01, 04)
      const bayW = (wx1 - wx0) / 7;
      for (let b = 1; b < 7; b++) S.rect('frame', wx0 + b * bayW - 0.022, winB, wx0 + b * bayW + 0.022, 2.48);
      S.line('frame', 0.018, [[wx0, 2.02], [wx1, 2.02]]);
      S.rrect('frame', 10.52, 1.28, 11.86, 2.48, 0.05);
      S.rrect('glassF', 10.56, 1.32, 11.82, 2.44, 0.04);
      S.rect('pole', 11.02, 1.34, 11.05, 2.42);
      S.line('frame', 0.022, [[11.20, 1.32], [11.20, 2.44]]);
      S.rrect('louvre', 0.20, 1.44, 0.94, 2.36, 0.03);
      for (let y = 1.49; y < 2.34; y += 0.045) S.line('grey', 0.012, [[0.24, y], [0.90, y]]);
    } else {
      // Curb-side: 5 passenger bays between doors + 2 aft of rear door + 2-leaf bi-fold boarding & exit doors (02, 03!)
      for (const mx of [1.90, 3.38, 6.22, 7.30, 8.38, 9.46]) S.rect('frame', mx - 0.022, winB, mx + 0.022, 2.48);
      S.line('frame', 0.018, [[wx0, 2.02], [wx1, 2.02]]);

      // Front 2-leaf inward-folding boarding door (10.70..11.88) & Rear 2-leaf exit door (3.92..5.14)
      for (const [d0, d1, isFront] of [[10.70, 11.88, true], [3.92, 5.14, false]]) {
        S.rect('blk', d0 - 0.02, 0.31, d1 + 0.02, 2.49);
        S.rect('frame', d0, 0.33, d1, 2.47);
        const m = (d0 + d1) / 2;
        // Black rubber center finger-guard seam
        S.rect('blk', m - 0.022, 0.34, m + 0.022, 2.46);
        for (const [a, b] of [[d0 + 0.045, m - 0.025], [m + 0.025, d1 - 0.045]]) {
          S.rect('glassF', a, isFront ? 0.42 : 0.72, b, 2.41);
          if (!isFront) S.rect('frame', a, 0.38, b, 0.70);
          // Yellow interior ADA boarding grab rails visible inside clear door lites! (02)
          S.line('pole', 0.026, [[a + 0.06, 0.55], [b - 0.06, 0.96]]);
          S.rect('frame', a, 1.02, b, 1.06);
        }
        if (isFront) {
          // Yellow ADA low-floor ramp edge + blue wheelchair / kneeling decal beside boarding door (02, 03)
          S.rect('pole', d0 + 0.03, 0.32, d1 - 0.03, 0.365);
          S.rrect('logoB', 10.48, 1.12, 10.64, 1.28, 0.02);
          S.circle('wht', 10.56, 1.20, 0.045);
        }
      }

      // Curb-side flush amber dot-matrix LED route readout right behind front door (02, 03!)
      S.rrect('sign', 9.32, 2.16, 10.48, 2.42, 0.02);
      S.text('led', `${ROUTE[0]}  ${ROUTE[1]}`, 9.90, 2.29, 0.11, { w: 1.04, font: '"Courier New", monospace', weight: 900 });
      dotMatrixOverlay(A, S.P(9.32, 2.42), S.P(10.48, 2.16), 3);
    }

    // Upper royal-blue band (#1D63B8) + white "GREATER LAFAYETTE..." + "CLEAN AIR ELECTRIC HYBRID" rear panel (01)
    S.rect('blue', 0, 2.48, L, H);
    S.text('wht', 'GREATER LAFAYETTE PUBLIC TRANSPORTATION CORPORATION', right ? 6.6 : 8.72, 2.64, 0.098, { w: 4.95, font: 'Arial, "Helvetica Neue", sans-serif', weight: 800 });
    S.rect('wht', 0.22, 2.52, 2.28, 2.77);
    S.text('logoB', 'CLEAN AIR ELECTRIC', 0.96, 2.645, 0.072, { w: 1.28, font: 'Arial, sans-serif', weight: 800 });
    S.text('green', 'HYBRID', 1.92, 2.645, 0.074, { w: 0.56, font: 'Arial, sans-serif', weight: 900, italic: true });

    // Red bus icon + CityBus / HYBRID wordmark between axles (01, 02)
    {
      const lx = right ? 7.10 : 6.60;
      const [X, Y] = S.P(lx + (flip ? -0.42 : 0.42), 1.60);
      busIcon(A, X, Y, 0.86 * S.sy, (S.sx / S.sy) * (flip ? -1 : 1));
      const [X2, Y2] = S.P(lx, 0.97);
      wordmark(A, X2, Y2, 0.36 * S.sy, 1.85 * S.sx, true);
    }
    S.text('red', 'www.gocitybus.com', 1.36, 1.25, 0.046, { w: 0.92, font: 'Arial, sans-serif', weight: 800 });

    // Rubber wheel-arch flares, lower rub rail & side marker LEDs (fleet numbers are applied per-bus via decals for #1707 & #6002!)
    for (const a of V.arches) {
      S.line('blk', 0.052, sample((x) => a.y + Math.sqrt(Math.max(0, a.r * a.r - (x - a.x) ** 2)) + 0.025, a.x - a.r - 0.02, a.x + a.r + 0.02, 24));
    }
    S.rect('blk', 0, 0.30, L, 0.37);
    for (const mx of [0.16, 6.40, 11.95]) S.rrect(mx > 1 ? 'amber' : 'tail', mx - 0.05, 0.45, mx + 0.05, 0.50, 0.01);
    S.rrect('amber', 11.30, 2.62, 11.40, 2.67, 0.01);
    S.rrect('tail', 0.08, 2.82, 0.19, 2.87, 0.01);
  }
}

function paintEnds(A, V, reg) {
  const W = V.W, L = V.L;
  const T = planePainter(A, reg.top, 0, L, -W, W);
  T.rect('wht', 0, -W, L, W);
  for (const s of [-1, 1]) T.rect('blue', 0, s * 1.06, L, s * W);
  T.rect('blue', L - 0.65, -W, L, W);
  for (const hx of [7.4, 9.3]) {
    T.rrect('grey', hx - 0.42, -0.42, hx + 0.42, 0.42, 0.05);
    T.rrect('wht', hx - 0.38, -0.38, hx + 0.38, 0.38, 0.05);
  }

  // Front elevation (a = -z: image left is curb/boarding side, image right is driver side, 01!)
  const F = planePainter(A, reg.front, -W, W, 0, V.Hfr);
  F.rect('wht', -W, 0, W, V.Hfr);
  // Smooth rounded Gillig royal-blue forehead cap (y = 2.68..3.00, dipping cleanly around destination sign)
  F.poly('blue', [[-W, 2.62], [W, 2.62], [W, V.Hfr], [-W, V.Hfr]]);
  F.rrect('blk', -1.14, 1.12, 1.14, 2.80, 0.12);

  // Split 2-pane curved safety-glass windshield + bright interior stanchions, grey header, farebox & steering wheel! (01!)
  {
    const [x0, y0] = F.P(0, 2.46), [, y1] = F.P(0, 1.16);
    gradFill(A, (g) => {
      const [a, b] = F.P(-1.09, 2.46), [c, d] = F.P(1.09, 1.16);
      g.roundRect(a, b, c - a, d - b, 0.09 * F.sy);
    }, [[0, '#b5c3d0'], [0.28, '#8796a4'], [0.68, '#586674'], [1, '#404c58']], [x0, y0], [x0, y1], 'glassF');
  }
  // Grey overhead interior destination bulkhead + dash + driver seat + steering wheel + bright yellow ADA stanchions + farebox!
  F.rect('hdr', -1.04, 2.30, 1.04, 2.45);
  F.rrect('dash', -1.06, 1.16, 1.06, 1.38, 0.04);
  F.rrect('seat', 0.34, 1.38, 0.88, 1.96, 0.08);
  F.rrect('dash', 0.42, 1.38, 0.80, 1.52, 0.03);
  {
    const [X, Y] = F.P(0.58, 1.52);
    A.stroke('dash', 0.025 * F.sy, (g) => g.ellipse(X, Y, 0.21 * F.sx, 0.065 * F.sy, 0, 0, 7));
  }
  // Bright yellow interior grab stanchions & farebox behind windshield (01, 02!)
  F.rect('pole', -0.66, 1.36, -0.625, 2.45);
  F.rect('pole', -0.22, 1.36, -0.185, 2.45);
  F.rect('pole', 0.16, 1.36, 0.195, 2.45);
  F.line('pole', 0.028, [[-0.66, 1.92], [-0.20, 1.92]]);
  F.rrect('dash', -0.10, 1.36, 0.14, 1.68, 0.02); // Diamond/Odyssey farebox
  F.rrect('chrome', -0.06, 1.60, 0.10, 1.66, 0.01);

  // Sky reflection streak + crisp vertical black rubber center split-windshield gasket (01!)
  {
    const g = mapG(A), [a, b] = F.P(-1.09, 2.46), [c, d] = F.P(1.09, 1.16);
    g.save();
    g.beginPath(); g.rect(a, b, c - a, d - b); g.clip();
    g.fillStyle = 'rgba(238,245,252,0.22)';
    const [p, q] = F.P(-0.24, 2.46), [r] = F.P(0.22, 2.46), [u, v] = F.P(-0.78, 1.16), [w] = F.P(-0.36, 1.16);
    g.beginPath(); g.moveTo(p, q); g.lineTo(r, q); g.lineTo(w, v); g.lineTo(u, v); g.closePath(); g.fill();
    g.restore();
  }
  F.rect('blk', -0.016, 1.15, 0.016, 2.47); // split windshield center rubber divider gasket!

  // Recessed black front LED destination sign w/ crisp dot-matrix amber "13  SILVER LOOP" (01!)
  F.rrect('sign', -1.04, 2.50, 1.04, 2.77, 0.03);
  F.text('led', ROUTE[0], -0.78, 2.635, 0.155, { font: '"Courier New", monospace', weight: 900 });
  F.text('led', ROUTE[1], 0.14, 2.635, 0.150, { w: 1.42, font: '"Courier New", monospace', weight: 900 });
  dotMatrixOverlay(A, F.P(-1.04, 2.77), F.P(1.04, 2.50), 3);

  // 5 round amber LED clearance lamps on blue forehead brow (3 clustered center + 2 outer corners, exact 01!)
  for (const a of [-0.98, -0.18, 0, 0.18, 0.98]) {
    F.circle('blk', a, 2.865, 0.036);
    F.circle('amber', a, 2.865, 0.026);
  }

  // Front lower apron: centered CityBus wordmark + DIAGONAL 3-round-lamp headlight/turn clusters (exact 01!)
  { const [X, Y] = F.P(-0.08, 0.90); wordmark(A, X, Y, 0.145 * F.sy, 0.86 * F.sx, false); }
  for (const s of [-1, 1]) {
    // Diagonal 3-lamp round arrangement stepping down-and-inward (01-gillig-1707-driver-34-tour.jpg!)
    F.circle('blk', s * 1.14, 0.87, 0.048);
    F.circle('amber', s * 1.14, 0.87, 0.038); // outer upper amber turn lamp
    F.circle('blk', s * 0.98, 0.77, 0.062);
    F.circle('lensC', s * 0.98, 0.77, 0.050); // mid low-beam projector
    F.circle('chrome', s * 0.98, 0.77, 0.026);
    F.circle('blk', s * 0.81, 0.69, 0.058);
    F.circle('lensC', s * 0.81, 0.69, 0.046); // inner lower high-beam
    F.circle('chrome', s * 0.81, 0.69, 0.022);
    // Small rectangular amber corner side-turn repeater at bumper line (01)
    F.rrect('amber', s > 0 ? 1.12 : -1.24, 0.59, s > 0 ? 1.24 : -1.12, 0.635, 0.01);
  }
  F.rect('blk', -W, 0, W, 0.55);

  // Rear elevation: louvered engine access door, 4-round-LED vertical tail stacks, high center brake bar & bumper (04, 05)
  const R = planePainter(A, reg.rear, -W, W, 0, V.Hfr);
  R.rect('wht', -W, 0, W, V.Hfr);
  R.rect('blue', -W, 2.50, W, V.Hfr);
  R.rrect('tail', -0.28, 2.84, 0.28, 2.89, 0.015); // high-mount center LED brake bar
  R.rrect('glassT', -0.95, 1.82, 0.95, 2.42, 0.06);
  R.rrect('ad', -1.04, 1.26, 1.04, 1.73, 0.04);
  {
    const [X, Y] = R.P(0.0, 1.495);
    A.text('wht', 'CityBus  •  www.gocitybus.com', X, Y, 0.095 * R.sy, { w: 1.75 * R.sx, font: 'Arial, sans-serif', weight: 800 });
  }
  R.rrect('grey', -0.94, 0.42, 0.94, 1.18, 0.03);
  R.rrect('wht', -0.91, 0.45, 0.91, 1.15, 0.03);
  for (let y = 0.54; y < 1.10; y += 0.048) {
    R.line('louvre', 0.018, [[-0.76, y], [-0.12, y]]);
    R.line('louvre', 0.018, [[0.12, y], [0.76, y]]);
  }
  for (const s of [-1, 1]) {
    R.rrect('blk', s * 1.03 - 0.10, 0.45, s * 1.03 + 0.10, 1.40, 0.05);
    for (const [y, k] of [[1.27, 'tail'], [1.06, 'tail'], [0.85, 'amber'], [0.63, 'lensC']]) {
      R.circle(k, s * 1.03, y, 0.075);
    }
  }
  R.rect('plate', -0.155, 0.29, 0.155, 0.43);
  R.text('navy', 'INDIANA', 0, 0.41, 0.016, { font: 'Arial', weight: 700 });
  R.text('navy', 'TRANSIT', 0, 0.345, 0.044, { font: 'Arial', weight: 800, w: 0.25 });
  R.rect('blk', -W, 0, W, 0.30);
}

function wheelFace(A, R) {
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2, r = R.w / 2;
  A.fill('alu', (g) => g.rect(R.x, R.y, R.w, R.h));
  A.stroke('grey', r * 0.04, (g) => g.arc(cx, cy, r * 0.93, 0, 7));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    A.fill('dark', (g) => g.ellipse(cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66, r * 0.12, r * 0.08, a + Math.PI / 2, 0, 7));
  }
  A.fill('grey', (g) => g.arc(cx, cy, r * 0.44, 0, 7));
  A.fill('chrome', (g) => g.arc(cx, cy, r * 0.40, 0, 7));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    A.fill('grey', (g) => g.arc(cx + Math.cos(a) * r * 0.31, cy + Math.sin(a) * r * 0.31, r * 0.04, 0, 7));
  }
  A.fill('alu', (g) => g.arc(cx, cy, r * 0.20, 0, 7));
  A.stroke('grey', r * 0.02, (g) => g.arc(cx, cy, r * 0.20, 0, 7));
}

function stopSign(A, R) {
  const P = planePainter(A, R, -0.23, 0.23, 0, 0.66);
  P.rect('ad', -0.23, 0, 0.23, 0.66);
  P.rect('wht', -0.215, 0.015, 0.215, 0.645);
  P.rect('ad', -0.205, 0.025, 0.205, 0.635);
  {
    const [X, Y] = P.P(0.0, 0.53);
    busIcon(A, X - 0.12 * P.sx, Y, 0.10 * P.sy);
    A.text('wht', 'CityBus', X + 0.04 * P.sx, Y, 0.06 * P.sy, { w: 0.26 * P.sx, font: '"Arial Rounded MT Bold", "Arial Black", Arial, sans-serif' });
  }
  P.text('wht', 'BUS', 0, 0.38, 0.075, { font: 'Arial, sans-serif', weight: 900, w: 0.20 });
  P.text('wht', 'STOP', 0, 0.27, 0.075, { font: 'Arial, sans-serif', weight: 900, w: 0.28 });
  P.rect('wht', -0.18, 0.06, 0.18, 0.18);
  P.text('ad', `${ROUTE[0]}  ${ROUTE[1]}`, 0, 0.12, 0.045, { font: 'Arial, sans-serif', weight: 900, w: 0.33 });
}

function paintFleetDecal(A, R, num, bgKey, fgKey) {
  const P = planePainter(A, R, -0.20, 0.20, -0.07, 0.07);
  P.rect(bgKey, -0.20, -0.07, 0.20, 0.07);
  P.text(fgKey, num, 0, 0, 0.088, { font: 'Arial, sans-serif', weight: 900, w: 0.31 });
}

function makeAtlas(V) {
  const A = new Atlas(1536, 1024, MATS), sh = 300;
  const reg = { right: A.region(0, 0, 1536, sh), left: A.region(0, sh, 1536, sh), top: A.region(0, 2 * sh, 1536, 110) };
  const y4 = 2 * sh + 110;
  reg.front = A.region(0, y4, 300, 1024 - y4);
  reg.rear = A.region(300, y4, 300, 1024 - y4);
  reg.wheel = A.region(608, y4 + 8, 150, 150);
  reg.sign = A.region(768, y4 + 8, 140, 200);
  // Per-coach fleet-number decal badges (#1707 at Beering, #6002 at McCutcheon!)
  reg.fleet = {
    '1707': { wht: A.region(608, y4 + 172, 144, 52), blue: A.region(608, y4 + 232, 144, 52) },
    '6002': { wht: A.region(764, y4 + 216, 144, 44), blue: A.region(764, y4 + 264, 144, 44) },
  };
  A.rect('wht', 0, 0, 1536, 1024);
  A.swatches(SW, 920, y4 + 8, 28);
  paintSides(A, V, reg);
  paintEnds(A, V, reg);
  wheelFace(A, reg.wheel);
  stopSign(A, reg.sign);
  for (const num of ['1707', '6002']) {
    paintFleetDecal(A, reg.fleet[num].wht, num, 'wht', 'logoB');
    paintFleetDecal(A, reg.fleet[num].blue, num, 'blue', 'wht');
  }
  return { A, reg };
}

const off = (E, dx) => ({ tri: (a, b, c, ua, ub, uc) => E.tri([a[0] + dx, a[1], a[2]], [b[0] + dx, b[1], b[2]], [c[0] + dx, c[1], c[2]], ua, ub, uc) });
const quad = (E, a, b, c, d, R) => {
  E.tri(a, b, c, R.uv(0, 0), R.uv(1, 0), R.uv(1, 1));
  E.tri(a, c, d, R.uv(0, 0), R.uv(1, 1), R.uv(0, 1));
};

// Build set-back campus stop amenities in bus-local coords (x forward, y up, z > 0 = curb side!)
function buildStopAmenities(E, EF, sw, reg, st) {
  const [sx, sz] = st.sign; // sign post in tree lawn / curb strip (z ≈ 1.85..2.05 m, leaving sidewalk z ≈ 2.3..4.9 m 100% clear!)
  const R = reg.sign;

  // 1) Clean unobstructed concrete sidewalk ribbon along the bus stop (z = 2.15..4.75 m, x = -2.2..14.4 m) + curb step!
  box(E, -2.2, 0.0, 1.65, 14.4, 0.12, 1.88, sw.conc); // concrete road curb face
  box(E, -2.2, 0.0, 2.15, 14.4, 0.032, 4.75, sw.conc); // 2.6 m wide unobstructed concrete sidewalk!
  // Boarding apron connecting front & rear bi-fold doors cleanly across the tree strip to the sidewalk
  box(E, 10.3, 0.0, 1.88, 12.2, 0.034, 2.18, sw.conc);
  box(E, 3.6, 0.0, 1.88, 5.4, 0.034, 2.18, sw.conc);

  // 2) Official CityBus BUS STOP — 13 SILVER LOOP sign post in the curb strip (never blocking the walk!)
  box(E, sx - 0.03, 0, sz - 0.03, sx + 0.03, 2.88, sz + 0.03, sw.galv);
  box(E, sx - 0.012, 2.02, sz - 0.23, sx + 0.012, 2.68, sz + 0.23, sw.galv);
  quad(E, [sx + 0.014, 2.02, sz + 0.23], [sx + 0.014, 2.02, sz - 0.23], [sx + 0.014, 2.68, sz - 0.23], [sx + 0.014, 2.68, sz + 0.23], R);
  quad(E, [sx - 0.014, 2.02, sz - 0.23], [sx - 0.014, 2.02, sz + 0.23], [sx - 0.014, 2.68, sz + 0.23], [sx - 0.014, 2.68, sz - 0.23], R);
  box(EF, sx - 0.04, 0, sz - 0.04, sx + 0.04, 2.88, sz + 0.04, sw.galv);
  box(EF, sx - 0.02, 2.02, sz - 0.23, sx + 0.02, 2.68, sz + 0.23, sw.blue);

  if (st.amenity === 'bench') {
    // Beering Stop (06-beering-stop-shelter-university-st.jpg!):
    // Set-back black slatted-metal campus park bench + round trash bin BEHIND the sidewalk (z = 4.95..5.65 m), facing the bus (-z)!
    const bx = 7.4, bz = 5.25;
    box(E, bx - 1.35, 0.0, 4.75, bx + 2.05, 0.035, 5.75, sw.conc); // dedicated rear bench pad behind sidewalk
    // Slatted black steel seat & backrest facing -z (toward street & bus)
    for (let s = 0; s < 6; s++) {
      const szSlat = bz - 0.18 + s * 0.072;
      box(E, bx - 0.95, 0.44, szSlat, bx + 0.95, 0.458, szSlat + 0.045, sw.blk);
      const bySlat = 0.50 + s * 0.072;
      box(E, bx - 0.95, bySlat, bz + 0.22 + s * 0.012, bx + 0.95, bySlat + 0.048, bz + 0.24 + s * 0.012, sw.blk);
    }
    for (const lx of [bx - 0.85, bx, bx + 0.85]) {
      box(E, lx - 0.025, 0.035, bz - 0.20, lx + 0.025, 0.44, bz - 0.15, sw.blk);
      box(E, lx - 0.025, 0.035, bz + 0.18, lx + 0.025, 0.92, bz + 0.26, sw.blk);
      box(E, lx - 0.025, 0.62, bz - 0.20, lx + 0.025, 0.65, bz + 0.24, sw.blk);
      box(E, lx - 0.022, 0.44, bz - 0.20, lx + 0.022, 0.62, bz - 0.16, sw.blk);
    }
    // Round dark-bronze slatted campus trash receptacle beside bench
    lathe(E, bx + 1.55, 0.035, bz, 1, [[0.28, 0], [0.28, 0.01]], 1, () => sw.blk); // noop guard; build cylinder via tube:
    tube(E, [bx + 1.55, 0.035, bz], [bx + 1.55, 0.88, bz], 0.26, sw.bronze, 12, true);
    tube(E, [bx + 1.55, 0.88, bz], [bx + 1.55, 0.98, bz], 0.28, sw.blk, 12, true);
  } else {
    // McCutcheon Stop (07): Curved-roof dark-bronze campus transit shelter on its own dedicated concrete pad
    // COMPLETELY BEHIND the sidewalk (z = 4.80..6.55 m, sidewalk is z = 2.15..4.75 m -> 100% clear walk!)
    const x0 = 5.4, x1 = 9.4, z0 = 4.85, z1 = 6.45;
    box(E, x0 - 0.35, 0.0, 4.75, x1 + 0.35, 0.04, z1 + 0.25, sw.conc);
    // 4 dark-bronze structural corner columns + mid rear column
    for (const cx of [x0, (x0 + x1) * 0.5, x1]) {
      box(E, cx - 0.045, 0.04, z1 - 0.09, cx + 0.045, 2.34, z1, sw.bronze);
    }
    for (const cx of [x0, x1]) {
      box(E, cx - 0.045, 0.04, z0, cx + 0.045, 2.30, z0 + 0.09, sw.bronze);
      box(E, cx - 0.04, 2.24, z0, cx + 0.04, 2.32, z1, sw.bronze);
    }
    box(E, x0, 2.26, z0, x1, 2.33, z0 + 0.08, sw.bronze);
    box(E, x0, 2.28, z1 - 0.08, x1, 2.35, z1, sw.bronze);
    // Tinted polycarbonate rear & side windscreens (framed in dark bronze, open front facing sidewalk!)
    box(E, x0 + 0.06, 0.28, z1 - 0.055, x1 - 0.06, 2.22, z1 - 0.035, sw.glassF);
    for (const cx of [x0 + 0.045, x1 - 0.045]) {
      box(E, cx - 0.01, 0.28, z0 + 0.12, cx + 0.01, 2.20, z1 - 0.08, sw.glassF);
    }
    // Arched / curved polycarbonate barrel roof canopy (8 chord segments across z = z0 - 0.22 .. z1 + 0.16)
    const archSegs = 8;
    for (let i = 0; i < archSegs; i++) {
      const t0 = i / archSegs, t1 = (i + 1) / archSegs;
      const za = (z0 - 0.22) + (z1 - z0 + 0.38) * t0, zb = (z0 - 0.22) + (z1 - z0 + 0.38) * t1;
      const ya = 2.30 + 0.28 * Math.sin(t0 * Math.PI), yb = 2.30 + 0.28 * Math.sin(t1 * Math.PI);
      const cTop = [[x0 - 0.16, ya + 0.04, za], [x1 + 0.16, ya + 0.04, za], [x1 + 0.16, yb + 0.04, zb], [x0 - 0.16, yb + 0.04, zb]];
      E.tri(cTop[0], cTop[2], cTop[1], sw.poly, sw.poly, sw.poly);
      E.tri(cTop[0], cTop[3], cTop[2], sw.poly, sw.poly, sw.poly);
      E.tri(cTop[0], cTop[1], cTop[2], sw.bronze, sw.bronze, sw.bronze);
      E.tri(cTop[0], cTop[2], cTop[3], sw.bronze, sw.bronze, sw.bronze);
    }
    // Interior dark-bronze waiting bench inside shelter
    box(E, x0 + 0.35, 0.44, z1 - 0.56, x1 - 0.35, 0.48, z1 - 0.16, sw.bronze);
    for (const lx of [x0 + 0.55, (x0 + x1) * 0.5, x1 - 0.55]) {
      box(E, lx - 0.03, 0.04, z1 - 0.52, lx + 0.03, 0.44, z1 - 0.20, sw.bronze);
    }
    box(EF, x0 - 0.1, 2.28, z0 - 0.15, x1 + 0.1, 2.54, z1 + 0.1, sw.bronze);
  }
}

function buildBus(V, A, reg, P, mat, st) {
  const near = new Buf(mat), far = new Buf(mat), E = emitter(near, P.T), EF = emitter(far, P.T), sw = A.sw, { L, W } = V;
  const uv = {
    side: (x, y, right) => (right ? reg.right.uv(x / L, Math.min(1, y / V.H)) : reg.left.uv(1 - x / L, Math.min(1, y / V.H))),
    top: (x, z) => reg.top.uv(x / L, (W - z) / (2 * W)),
    front: (z, y) => reg.front.uv((W - z) / (2 * W), Math.min(1, y / V.Hfr)),
    rear: (z, y) => reg.rear.uv((z + W) / (2 * W), Math.min(1, y / V.Hfr)),
  };
  loft(E, { L, prof: V.prof, xs: stations(L, 0.3, V.extra, [0.01, 0.03, 0.06, 0.1, 0.15, 0.2]), Rf: V.Rf, Rr: V.Rr, uv, arc: 4, topNy: 0.6 });
  loft(EF, { L, prof: V.prof, xs: stations(L, 1.5, [0.3, 11.75, ...archStations(V.arches, 4)], [0.06, 0.2]), Rf: V.Rf, Rr: V.Rr, uv, arc: 1, topNy: 0.6 });

  // Grounded underbody + wheel contact AO shadow patches
  contactShadows(E, L, W, [V.ra, V.fa], 1.24, 0.28, sw.dark);

  // Sleek beveled Allison/BAE Hybrid roof battery fairing over rear 60% of roof + front escape hatches (01!)
  const all = () => sw.wht, podUV = { side: all, top: all, front: all, rear: all };
  const podL = 6.8, podProf = pl([[0, 0.18], [0.25, 0.34], [0.55, 0.39], [podL - 1.1, 0.39], [podL - 0.35, 0.26], [podL, 0.06]]);
  loft(off(E, 0.22), {
    L: podL,
    prof: (x) => ({ yb: 2.86, yt: 2.98 + podProf(x) * 0.45, yr: 2.98 + podProf(x), w: 1.08, wg: 1.06, wr: 0.95, rb: 0.02, rs: 0.03, rr: 0.11, crown: 0.015 }),
    xs: stations(podL, 0.4, [0.25, 0.55, podL - 1.1, podL - 0.35]),
    Rf: 0.32,
    Rr: 0.14,
    uv: podUV,
    arc: 3,
  });
  box(EF, 0.22, 2.90, -1.06, 0.22 + podL, 3.35, 1.06, sw.wht);
  for (const hx of [7.8, 9.6]) box(E, hx - 0.40, 2.96, -0.40, hx + 0.40, 3.02, 0.40, sw.wht);

  // Per-coach fleet-number decal quads (#1707 at Beering, #6002 at McCutcheon!)
  const fl = reg.fleet[st.fleet];
  // 1) Front driver-cheek blue-on-white fleet badge (01: right beside CityBus wordmark at z = -0.62, y = 0.88)
  quad(E, [L + 0.008, 0.83, -0.44], [L + 0.008, 0.83, -0.80], [L + 0.008, 0.96, -0.80], [L + 0.008, 0.96, -0.44], fl.wht);
  // 2) Rear upper blue header white-on-blue fleet badge
  quad(E, [-0.008, 2.60, -0.22], [-0.008, 2.60, 0.22], [-0.008, 2.75, 0.22], [-0.008, 2.75, -0.22], fl.blue);
  // 3) Curb & driver side front-apron & rear-header fleet badges
  quad(E, [11.18, 0.56, W + 0.006], [11.52, 0.56, W + 0.006], [11.52, 0.68, W + 0.006], [11.18, 0.68, W + 0.006], fl.wht);
  quad(E, [11.52, 0.56, -(W + 0.006)], [11.18, 0.56, -(W + 0.006)], [11.18, 0.68, -(W + 0.006)], [11.52, 0.68, -(W + 0.006)], fl.wht);

  // 3D Curbside bi-fold door jamb reveals + yellow ADA grab rails right behind the clear boarding doors (02, 03)
  for (const [d0, d1] of [[10.70, 11.88], [3.92, 5.14]]) {
    box(E, d0 - 0.02, 0.32, W - 0.015, d0 + 0.02, 2.48, W + 0.012, sw.blk);
    box(E, d1 - 0.02, 0.32, W - 0.015, d1 + 0.02, 2.48, W + 0.012, sw.blk);
    box(E, d0, 2.45, W - 0.015, d1, 2.49, W + 0.014, sw.blk);
  }

  // Polished Alcoa 10-lug aluminum wheels (single front, dual rear) + arch liners
  for (const s of [1, -1]) {
    wheel(E, V.fa, V.wr0, s * 1.20, s, { R: V.wr0, rim: 0.286, width: 0.28, seg: 32, face: reg.wheel, Rface: 0.286, rubber: sw.rubber, dark: sw.dark, dish: [[0.286, 0.01], [0.27, 0.03], [0.20, 0.06], [0.13, 0.04], [0.11, 0.0], [0.0001, -0.02]] });
    wheel(E, V.ra, V.wr0, s * 1.26, s, { R: V.wr0, rim: 0.286, width: 0.28, seg: 32, face: reg.wheel, Rface: 0.286, rubber: sw.rubber, dark: sw.dark, dish: [[0.286, 0.012], [0.27, 0.05], [0.20, 0.12], [0.13, 0.14], [0.0001, 0.13]] });
    wheel(E, V.ra, V.wr0, s * 0.96, s, { R: V.wr0, rim: 0.286, width: 0.28, seg: 24, face: reg.wheel, Rface: 0.286, rubber: sw.rubber, dark: sw.dark });
    wheelFar(EF, V.fa, V.wr0, s * 1.20, s, V.wr0, 0.28, sw.alu, sw.rubber);
    wheelFar(EF, V.ra, V.wr0, s * 1.26, s, V.wr0, 0.58, sw.alu, sw.rubber);
    for (const a of V.arches) {
      const n = 16, r = a.r - 0.005;
      for (let i = 0; i < n; i++) {
        const a0 = -0.1 + ((Math.PI + 0.2) * i) / n, a1 = -0.1 + ((Math.PI + 0.2) * (i + 1)) / n;
        const p = (an, z) => [a.x + Math.cos(an) * r, a.y + Math.sin(an) * r, z];
        const zo = s * (W - 0.01), zi = s * 0.55;
        if (s > 0) {
          E.tri(p(a0, zo), p(a1, zo), p(a1, zi), sw.plastic, sw.plastic, sw.plastic);
          E.tri(p(a0, zo), p(a1, zi), p(a0, zi), sw.plastic, sw.plastic, sw.plastic);
        } else {
          E.tri(p(a0, zo), p(a1, zi), p(a1, zo), sw.plastic, sw.plastic, sw.plastic);
          E.tri(p(a0, zo), p(a0, zi), p(a1, zi), sw.plastic, sw.plastic, sw.plastic);
        }
      }
    }
  }

  // Wrap-around matte-black energy-absorbing front & rear bumpers
  box(E, L - 0.08, 0.27, -1.22, L + 0.13, 0.55, 1.22, sw.blk);
  box(EF, L - 0.08, 0.27, -1.22, L + 0.13, 0.55, 1.22, sw.blk);
  for (const s of [-1, 1]) box(E, L - 0.45, 0.27, s > 0 ? 1.18 : -1.31, L - 0.02, 0.54, s > 0 ? 1.31 : -1.18, sw.blk);
  box(E, -0.12, 0.30, -1.22, 0.05, 0.58, 1.22, sw.blk);

  // Crisp Thin Brushed-Stainless Sportworks Folded 2-Bike Rack on Front Apron (leaves CityBus & #1707/#6002 legible! 01!)
  const bx = L + 0.17;
  for (const z of [-0.52, 0.52]) {
    tube(E, [L + 0.08, 0.48, z * 0.72], [bx, 0.62, z], 0.016, sw.steel, 6); // bumper pivot bracket
    tube(E, [bx, 0.62, z], [bx + 0.02, 1.18, z], 0.013, sw.chrome, 6);        // thin stainless side hoop
  }
  tube(E, [bx + 0.02, 1.18, -0.52], [bx + 0.02, 1.18, 0.52], 0.013, sw.chrome, 6); // top folded bar (below windshield!)
  tube(E, [bx, 0.62, -0.52], [bx, 0.62, 0.52], 0.014, sw.steel, 6);                // bottom cradle bar
  for (const z of [-0.20, 0.20]) {
    tube(E, [bx + 0.005, 0.62, z - 0.035], [bx + 0.025, 1.16, z - 0.035], 0.009, sw.alu, 5); // wheel tray rails (open, not solid block!)
    tube(E, [bx + 0.005, 0.62, z + 0.035], [bx + 0.025, 1.16, z + 0.035], 0.009, sw.alu, 5);
    tube(E, [bx + 0.025, 1.02, z], [bx + 0.11, 1.14, z + 0.04], 0.010, sw.chrome, 5);        // spring support hook arm
  }
  box(EF, bx - 0.01, 0.62, -0.50, bx + 0.03, 1.16, 0.50, sw.steel);

  // Dual Upright Pantograph Windshield Wipers parked near center gasket (01-gillig-1707-driver-34-tour.jpg!)
  for (const s of [-1, 1]) {
    const zPivot = s * 0.48, zBlade = s * 0.34;
    tube(E, [L + 0.016, 1.18, zPivot], [L + 0.022, 1.66, zBlade], 0.009, sw.plastic, 4);
    tube(E, [L + 0.016, 1.18, zPivot - s * 0.045], [L + 0.022, 1.66, zBlade - s * 0.035], 0.007, sw.plastic, 4);
    tube(E, [L + 0.024, 1.30, zBlade], [L + 0.020, 2.26, zBlade], 0.011, sw.plastic, 4);
  }

  // Asymmetrical Gillig West-Coast Mirrors: high-mounted curb-side arm (clearing pedestrians at y ~ 2.2 m) + driver mirror (01, 02)
  tube(E, [L - 0.08, 2.62, 1.16], [L + 0.36, 2.48, 1.40], 0.020, sw.blk, 6);
  tube(E, [L + 0.36, 2.48, 1.40], [L + 0.36, 2.24, 1.40], 0.020, sw.blk, 6);
  box(E, L + 0.29, 1.86, 1.28, L + 0.43, 2.28, 1.52, (k) => (k === 'b' ? sw.glassT : sw.blk));

  tube(E, [L - 0.48, 1.96, -1.28], [L - 0.28, 1.96, -1.56], 0.020, sw.blk, 6);
  box(E, L - 0.35, 1.72, -1.70, L - 0.21, 2.12, -1.46, (k) => (k === 'b' ? sw.glassT : sw.blk));

  // 5 Glowing 3D Round Amber LED Roof Clearance Lamps on Gillig Forehead Brow (3 center + 2 outer, 01!)
  for (const z of [-0.98, -0.18, 0, 0.18, 0.98]) {
    tube(E, [L - 0.12, 2.865, z], [L - 0.065, 2.865, z], 0.030, sw.blk, 8, true);
    tube(E, [L - 0.075, 2.865, z], [L - 0.048, 2.865, z], 0.023, sw.amber, 8, true);
  }
  tube(E, [8.5, 2.98, 0.30], [8.5, 3.14, 0.30], 0.010, sw.plastic, 4, false);

  // Build set-back stop sidewalk, sign post & bench/shelter cleanly adjacent to sidewalk!
  buildStopAmenities(E, EF, sw, reg, st);

  return { near, far };
}

export async function build(G, zone) {
  const group = new Group();
  group.name = 'props-citybus';
  const V = BUS, { A, reg } = makeAtlas(V), mat = A.material();
  const solids = [], clear = [], items = [];
  let tris = 0, trisFar = 0;

  const stops = [
    // Stop 1: Beering Hall on N. University St (northbound -Z, curb-side doors face East +X; fleet #1707, real slatted bench behind walk!)
    {
      name: 'citybus-beering',
      fleet: '1707',
      c: [-217.65, 182.0],
      f: [0, -1],
      sign: [V.L - 0.6, 1.98],
      amenity: 'bench',
      mask: [[-223.8, 168.0], [-210.8, 168.0], [-210.8, 196.0], [-223.8, 196.0]],
    },
    // Stop 2: McCutcheon Hall on McCutcheon Dr (southbound +Z, curb-side doors face West -X; fleet #6002, curved shelter behind walk!)
    {
      name: 'citybus-mccutcheon',
      fleet: '6002',
      c: [-1262.55, 214.0],
      f: [0, 1],
      sign: [V.L - 0.6, 1.98],
      amenity: 'shelter',
      mask: [[-1271.5, 200.0], [-1256.2, 200.0], [-1256.2, 228.0], [-1271.5, 228.0]],
    },
  ];

  for (const st of stops) {
    // Suppress auto-generated sidewalk-blocking boxy street.js shelter AND mask out road/walk grass speckles!
    markPlaza(zone, `props-${st.name}-corridor`, st.mask);
    clear.push(st.mask);

    const P = pose(st.c[0], st.c[1], st.f[0], st.f[1], V.L);
    const { near, far } = buildBus(V, A, reg, P, mat, st);
    const mn = near.mesh(), mf = far.mesh();
    mn.name = st.name;
    mf.name = st.name + '-far';
    mf.visible = false;
    group.add(mn, mf);
    items.push({ near: mn, far: mf, x: st.c[0], z: st.c[1] });
    tris += near.tris;
    trisFar += far.tris;

    // Physics collision footprints: bus body, sign post in curb strip, and set-back bench/shelter behind sidewalk!
    solids.push(P.foot(-0.14, V.L + 0.34, V.W + 0.03));
    const [sx, sz] = st.sign, sp = P.T([sx, 0, sz]);
    solids.push([[sp[0] - 0.08, sp[2] - 0.08], [sp[0] + 0.08, sp[2] - 0.08], [sp[0] + 0.08, sp[2] + 0.08], [sp[0] - 0.08, sp[2] + 0.08]]);
    if (st.amenity === 'bench') {
      const b0 = P.T([6.4, 0, 5.0]), b1 = P.T([8.4, 0, 5.55]);
      const xMin = Math.min(b0[0], b1[0]), xMax = Math.max(b0[0], b1[0]), zMin = Math.min(b0[2], b1[2]), zMax = Math.max(b0[2], b1[2]);
      solids.push([[xMin, zMin], [xMax, zMin], [xMax, zMax], [xMin, zMax]]);
    } else {
      // Shelter rear wall solid (front is open toward sidewalk!)
      const s0 = P.T([5.35, 0, 6.30]), s1 = P.T([9.45, 0, 6.50]);
      const xMin = Math.min(s0[0], s1[0]), xMax = Math.max(s0[0], s1[0]), zMin = Math.min(s0[2], s1[2]), zMax = Math.max(s0[2], s1[2]);
      solids.push([[xMin, zMin], [xMax, zMin], [xMax, zMax], [xMin, zMax]]);
    }
  }

  lodSwitch(group, items, 220);
  return {
    id: 'props-citybus',
    group,
    solids,
    clear,
    stats: { tris, trisFar, buses: stops.length, draws: stops.length, stopsAt: stops.map((s) => s.name) },
    update() {},
  };
}
