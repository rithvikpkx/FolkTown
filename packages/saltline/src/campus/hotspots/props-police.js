// Purdue University Police Department (PUPD) patrol cruisers parked nose-to-tail at the West (southbound) curb of Oval Drive
// between University Hall and Stone Hall, facing South (+Z) toward Memorial Mall.
// v2 upgrades:
//  1. Unit 8 — Dodge Charger Pursuit K-9 at (-71.78, 258.0): crisp panda black/white wrap, forward-assaulting 50-star US flag + "8"
//     on front fenders, full-color PUPD Eagle/Indiana-Seal door shield, gold-outlined "POLICE" + "PURDUE UNIVERSITY", "CAUTION K-9",
//     rear K-9 perforated window guard, sky-reflective glass with cab/MDT interior silhouette, sleek low-profile clear/blue Whelen
//     Liberty LED lightbar, Setina push bumper, racetrack LED tail bar, dual chrome exhausts & 5-slot black steel wheels w/ chrome caps.
//  2. Unit 08 — 2023 Chevy Tahoe PPV Slicktop at (-71.80, 251.3) (reference/hifi-v2/exteriors/props-police/03-pupd-site-car-alt1.jpg):
//     reshaped muscular high-hooded Tahoe PPV silhouette (5.35 m L × 2.06 m W × 1.92 m H, Ø 0.80 m 6-spoke silver alloy wheels, black
//     honeycomb Chevy bowtie grille + C-shaped LED DRLs, roof shark-fin antenna), gloss-white PUPD livery ("08" on upper fender, Eagle
//     Shield + gold-outlined "POLICE / PURDUE UNIVERSITY", tapered black-and-Old-Gold rear spear stripe), and authentic SLICKTOP LED
//     package (NO roof lightbar!): 5-module interior upper-windshield blue LED visor bar, dual blue recessed grille strobes, side-mirror
//     blue LED spotters, and continuous glowing red micro-LED running-board strip!
import { Group } from 'three';
import { Buf } from './lib/common.js';
import { markPlaza } from './lib/g7-extras-kit.js';
import {
  Atlas, archLine, archStations, box, contactShadows, emitter, loft, lodSwitch,
  pl, planePainter, pose, sidePainter, stations, tube, wheel, wheelFar,
} from './lib/g7-vehicles.js';

const MATS = {
  blk: { c: '#0a0b0e', r: 0.22, m: 0.04 },
  wht: { c: '#f2f4f6', r: 0.24, m: 0.03 },
  glass: { c: '#1f2b36', r: 0.05, m: 0.35 },
  cab: { c: '#14181e', r: 0.65, m: 0.05 },
  mdt: { c: '#4ca6ff', r: 0.2, m: 0, e: '#164888' },
  chrome: { c: '#dfe3e8', r: 0.09, m: 0.96 },
  rubber: { c: '#191a1c', r: 0.90, m: 0 },
  plastic: { c: '#141517', r: 0.58, m: 0.02 },
  steelw: { c: '#121316', r: 0.34, m: 0.42 },
  gold: { c: '#cfa858', r: 0.30, m: 0.55 },
  silver: { c: '#c8cdd3', r: 0.24, m: 0.88 },
  lensR: { c: '#c41422', r: 0.10, m: 0, e: '#8a0410' },
  lensB: { c: '#1854e8', r: 0.10, m: 0, e: '#0a38b8' },
  strobeB: { c: '#48a4ff', r: 0.08, m: 0, e: '#1f78ff' },
  strobeR: { c: '#ff3442', r: 0.10, m: 0, e: '#d81222' },
  lensC: { c: '#e4eaf0', r: 0.07, m: 0.28, e: '#22262c' },
  amber: { c: '#e89214', r: 0.18, m: 0, e: '#442000' },
  tail: { c: '#a80e18', r: 0.14, m: 0, e: '#3c0006' },
  tailLed: { c: '#e83440', r: 0.12, m: 0, e: '#70040e' },
  head: { c: '#d4dce4', r: 0.06, m: 0.65, e: '#242a32' },
  dark: { c: '#050507', r: 0.88, m: 0 },
  grey: { c: '#545960', r: 0.48, m: 0.22 },
  shut: { c: '#383b40', r: 0.5, m: 0 },
  mesh: { c: '#5c6168', r: 0.48, m: 0.42 },
  plate: { c: '#f2f2ef', r: 0.48, m: 0 },
  navy: { c: '#1b2958', r: 0.48, m: 0 },
  flagR: { c: '#b82438', r: 0.48, m: 0 },
  seal: { c: '#3b7b4a', r: 0.48, m: 0.1 },
  sealB: { c: '#386ca6', r: 0.48, m: 0.1 },
};

const SW = [
  'blk', 'wht', 'glass', 'chrome', 'rubber', 'plastic', 'steelw', 'gold', 'silver',
  'lensR', 'lensB', 'strobeB', 'strobeR', 'lensC', 'amber', 'tail', 'head', 'dark', 'grey', 'mesh',
];

// ------------------------------------------------------------ Vehicle Definitions (x from rear bumper, metres)
const CHARGER = (() => {
  const L = 5.08, H = 1.55, ra = 1.05, fa = 4.10, wr0 = 0.365, ar = 0.425;
  const arches = [{ x: ra, y: wr0, r: ar }, { x: fa, y: wr0, r: ar }];
  const base = pl([[0, 0.42], [0.12, 0.36], [0.35, 0.30], [0.60, 0.27], [4.55, 0.25], [4.85, 0.20], [5.00, 0.22], [5.08, 0.34]]);
  const yt = pl([[0, 0.98], [0.05, 1.04], [0.15, 1.08], [0.76, 1.12], [1.05, 1.10], [1.40, 1.04], [1.70, 1.025], [3.30, 1.02], [3.50, 1.01], [4.00, 0.975], [4.60, 0.93], [4.92, 0.89], [5.02, 0.845], [5.08, 0.76]]);
  const yr = pl([[0.745, 0], [0.78, 1.16], [1.00, 1.27], [1.30, 1.375], [1.60, 1.44], [2.00, 1.468], [2.40, 1.475], [2.80, 1.462], [2.95, 1.43], [3.10, 1.34], [3.30, 1.20], [3.50, 1.035], [3.52, 0]]);
  const w = pl([[0, 0.89], [0.35, 0.935], [1.00, 0.955], [4.20, 0.955], [4.80, 0.93], [5.08, 0.87]]);
  const wrT = pl([[0.78, 0.80], [1.30, 0.70], [1.60, 0.665], [2.80, 0.665], [3.10, 0.72], [3.50, 0.86]]);
  const yb = archLine(base, arches);
  const prof = (x) => {
    const t = yt(x), r = yr(x), gh = r > t + 0.02, W = w(x);
    return { yb: yb(x), yt: t, yr: gh ? r : t, w: W, wg: W - 0.075, wr: gh ? wrT(x) : W - 0.075, rb: 0.08, rs: 0.06, rr: gh ? 0.09 : 0.02, crown: gh ? 0.028 : 0.035 };
  };
  const extra = [0.745, 0.78, 1.0, 1.3, 1.6, 2.95, 3.1, 3.3, 3.5, 3.52, ...archStations(arches)];
  return { name: 'charger', L, H, W: 0.955, ra, fa, wr0, ar, arches, prof, extra, Rf: 0.32, Rr: 0.26, track: 0.915, tyreW: 0.225, rim: 0.229, roofY: 1.475, Hfr: 1.12 };
})();

// 2023 Chevy Tahoe PPV Slicktop (5.35 m L × 2.06 m W × 1.92 m H, Ø 0.80 m tires, tall muscular horizontal hood ~1.20 m, 03-pupd-site-car-alt1.jpg!)
const TAHOE = (() => {
  const L = 5.35, H = 1.94, ra = 1.18, fa = 4.25, wr0 = 0.402, ar = 0.478;
  const arches = [{ x: ra, y: wr0, r: ar }, { x: fa, y: wr0, r: ar }];
  const base = pl([[0, 0.46], [0.16, 0.40], [0.52, 0.35], [1.65, 0.33], [3.75, 0.33], [4.78, 0.34], [5.14, 0.36], [5.28, 0.40], [5.35, 0.46]]);
  // High muscular Tahoe hood (y ~ 1.17..1.23 m from cowl out to upright Chevy grille!)
  const yt = pl([
    [0, 1.12], [0.08, 1.18], [0.22, 1.24], [1.30, 1.23], [2.40, 1.22],
    [3.55, 1.215], [3.85, 1.21], [4.45, 1.195], [5.05, 1.165], [5.26, 1.12], [5.35, 1.02],
  ]);
  // Crisp raked windshield (3.16..3.80) + long flat SUV roofline (1.88 m) + forward-raked D-pillar / tailgate
  const yr = pl([
    [0.10, 0], [0.14, 1.26], [0.24, 1.56], [0.36, 1.82], [0.52, 1.875],
    [1.80, 1.885], [2.95, 1.875], [3.16, 1.82], [3.48, 1.52], [3.80, 1.225], [3.82, 0],
  ]);
  // Broad 2.06 m (half-width 1.03 m) Tahoe shoulders with subtle fender flare bulges over rear & front axles
  const w = pl([
    [0, 0.96], [0.35, 1.015], [0.85, 1.035], [1.50, 1.035], [2.60, 1.02],
    [3.85, 1.038], [4.65, 1.035], [5.12, 0.995], [5.35, 0.94],
  ]);
  const wrT = pl([[0.14, 0.86], [0.48, 0.83], [2.95, 0.83], [3.45, 0.87], [3.80, 0.93]]);
  const yb = archLine(base, arches);
  const prof = (x) => {
    const t = yt(x), r = yr(x), gh = r > t + 0.02, W = w(x);
    return { yb: yb(x), yt: t, yr: gh ? r : t, w: W, wg: W - 0.068, wr: gh ? wrT(x) : W - 0.068, rb: 0.075, rs: 0.065, rr: gh ? 0.095 : 0.025, crown: gh ? 0.024 : 0.032 };
  };
  const extra = [0.10, 0.14, 0.24, 0.36, 0.52, 2.95, 3.16, 3.48, 3.80, 3.82, ...archStations(arches)];
  return { name: 'tahoe', L, H, W: 1.035, ra, fa, wr0, ar, arches, prof, extra, Rf: 0.28, Rr: 0.20, track: 0.985, tyreW: 0.265, rim: 0.254, roofY: 1.885, Hfr: 1.94 };
})();

// ------------------------------------------------------------ Livery Painting Helpers
function paintGlassReflection(A, clipFn, p0, p1) {
  A.each((g, st, l) => {
    if (l.kind !== 'map') return;
    g.save();
    g.beginPath();
    clipFn(g);
    g.clip();
    const gr = g.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
    gr.addColorStop(0, 'rgba(168, 198, 226, 0.42)');
    gr.addColorStop(0.42, 'rgba(110, 142, 172, 0.18)');
    gr.addColorStop(0.55, 'rgba(20, 26, 34, 0.10)');
    gr.addColorStop(1, 'rgba(10, 14, 18, 0.35)');
    g.fillStyle = gr;
    g.fillRect(0, 0, A.W, A.H);
    g.restore();
  });
}

// PUPD Eagle & State-of-Indiana Patrol Shield
function badge(A, X, Y, h) {
  const k = h / 100;
  A.each((g, st) => {
    g.translate(X, Y);
    g.scale(k, k);
    g.fillStyle = st('gold');
    g.beginPath();
    g.moveTo(0, -52);
    g.bezierCurveTo(-13, -60, -32, -57, -38, -48);
    g.lineTo(-21, -44); g.lineTo(-31, -39); g.lineTo(-10, -37); g.lineTo(0, -33);
    g.lineTo(10, -37); g.lineTo(31, -39); g.lineTo(21, -44); g.lineTo(38, -48);
    g.bezierCurveTo(32, -57, 13, -60, 0, -52);
    g.fill();

    g.beginPath();
    g.moveTo(-31, -38);
    g.quadraticCurveTo(0, -47, 31, -38);
    g.quadraticCurveTo(39, -20, 34, 0);
    g.quadraticCurveTo(37, 22, 27, 35);
    g.quadraticCurveTo(12, 45, 0, 52);
    g.quadraticCurveTo(-12, 45, -27, 35);
    g.quadraticCurveTo(-37, 22, -34, 0);
    g.quadraticCurveTo(-39, -20, -31, -38);
    g.closePath();
    g.fillStyle = st('silver');
    g.fill();
    g.lineWidth = 2.6;
    g.strokeStyle = st('gold');
    g.stroke();

    g.fillStyle = st('navy');
    g.fillRect(-21, -33, 42, 9.5);
    g.fillRect(-18, 31, 36, 8.5);
    g.fillStyle = st('gold');
    g.font = 'bold 8.2px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('POLICE', 0, -28.2);
    g.font = 'bold 6.6px Arial, sans-serif';
    g.fillText('PATROL', 0, 35.3);

    g.beginPath(); g.arc(0, 2, 22.5, 0, Math.PI * 2); g.fillStyle = st('gold'); g.fill();
    g.beginPath(); g.arc(0, 2, 15.2, 0, Math.PI * 2); g.fillStyle = st('sealB'); g.fill();
    g.beginPath(); g.moveTo(-15, 6); g.quadraticCurveTo(0, -2, 15, 6); g.lineTo(14, 9); g.arc(0, 2, 15, 0.45, Math.PI - 0.45); g.closePath(); g.fillStyle = st('seal'); g.fill();
    g.beginPath(); g.arc(4, -4, 3.6, 0, Math.PI * 2); g.fillStyle = st('gold'); g.fill();

    g.fillStyle = st('dark');
    g.font = 'bold 5px Arial, sans-serif';
    const arcText = (s, r, a0, a1, fl) => {
      for (let i = 0; i < s.length; i++) {
        const a = a0 + ((a1 - a0) * (i + 0.5)) / s.length;
        g.save();
        g.translate(Math.cos(a) * r, 2 + Math.sin(a) * r);
        g.rotate(a + (fl ? -Math.PI / 2 : Math.PI / 2));
        g.fillText(s[i], 0, 0);
        g.restore();
      }
    };
    arcText('PURDUE UNIVERSITY', 18.6, Math.PI * 0.95, Math.PI * 0.05, true);
    arcText('STATE OF INDIANA', 18.6, -Math.PI * 0.92, -Math.PI * 0.08, false);
  });
}

// Forward-assaulting 50-star US flag (canton placed toward +x front nose on BOTH sides! 01-charger-k9-unit8-side-tour.jpg)
function usFlag(A, S, x, y, w, h) {
  for (let i = 0; i < 13; i++) {
    S.rect(i % 2 ? 'wht' : 'flagR', x - w / 2, y + h / 2 - ((i + 1) * h) / 13, x + w / 2, y + h / 2 - (i * h) / 13);
  }
  const cx0 = x + w / 2 - w * 0.42, cx1 = x + w / 2;
  S.rect('navy', cx0, y + h / 2 - (7 * h) / 13, cx1, y + h / 2);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      S.circle('wht', cx0 + w * 0.042 + c * w * 0.082, y + h / 2 - h * 0.065 - r * h * 0.115, h * 0.018);
    }
  }
}

function wheelFaceCharger(A, R) {
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2, r = R.w / 2;
  A.fill('steelw', (g) => g.rect(R.x, R.y, R.w, R.h));
  A.stroke('silver', r * 0.07, (g) => g.arc(cx, cy, r * 0.94, 0, Math.PI * 2));
  A.stroke('grey', r * 0.03, (g) => g.arc(cx, cy, r * 0.86, 0, Math.PI * 2));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    A.fill('dark', (g) => g.ellipse(cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66, r * 0.135, r * 0.078, a + Math.PI / 2, 0, Math.PI * 2));
  }
  A.fill('silver', (g) => g.arc(cx, cy, r * 0.49, 0, Math.PI * 2));
  A.stroke('grey', r * 0.03, (g) => g.arc(cx, cy, r * 0.49, 0, Math.PI * 2));
  A.fill('chrome', (g) => g.arc(cx, cy, r * 0.36, 0, Math.PI * 2));
  A.fill('silver', (g) => g.arc(cx, cy, r * 0.14, 0, Math.PI * 2));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.6;
    A.fill('grey', (g) => g.arc(cx + Math.cos(a) * r * 0.25, cy + Math.sin(a) * r * 0.25, r * 0.04, 0, Math.PI * 2));
  }
}

// 2023 Tahoe PPV 6-split-spoke machined silver alloy wheel (02, 03!)
function wheelFaceTahoe(A, R) {
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2, r = R.w / 2;
  A.fill('dark', (g) => g.rect(R.x, R.y, R.w, R.h));
  A.stroke('silver', r * 0.085, (g) => g.arc(cx, cy, r * 0.93, 0, Math.PI * 2));
  for (let i = 0; i < 12; i++) {
    const grp = Math.floor(i / 2), sub = i % 2 ? 0.095 : -0.095;
    const a = (grp / 6) * Math.PI * 2 + sub;
    A.fill('silver', (g) => {
      g.moveTo(cx + Math.cos(a - 0.075) * r * 0.28, cy + Math.sin(a - 0.075) * r * 0.28);
      g.lineTo(cx + Math.cos(a - 0.045) * r * 0.90, cy + Math.sin(a - 0.045) * r * 0.90);
      g.lineTo(cx + Math.cos(a + 0.045) * r * 0.90, cy + Math.sin(a + 0.045) * r * 0.90);
      g.lineTo(cx + Math.cos(a + 0.075) * r * 0.28, cy + Math.sin(a + 0.075) * r * 0.28);
      g.closePath();
    });
  }
  A.fill('silver', (g) => g.arc(cx, cy, r * 0.32, 0, Math.PI * 2));
  A.fill('chrome', (g) => g.arc(cx, cy, r * 0.16, 0, Math.PI * 2));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    A.fill('grey', (g) => g.arc(cx + Math.cos(a) * r * 0.23, cy + Math.sin(a) * r * 0.23, r * 0.03, 0, Math.PI * 2));
  }
}

function paintCharger(A, V, reg) {
  const { L, H } = V;
  for (const flip of [false, true]) {
    const S = sidePainter(A, flip ? reg.left : reg.right, L, H, flip);
    S.rect('blk', 0, 0, L, H);
    // White front & rear doors + white upper door frames (01)
    S.poly('wht', [
      [1.18, 0.275], [3.50, 0.275], [3.50, 0.97], [3.44, 1.04], [3.30, 1.12],
      [3.00, 1.40], [2.90, 1.46], [1.66, 1.46], [1.64, 1.42], [1.43, 1.29], [1.33, 1.13], [1.33, 1.035], [1.18, 1.035],
    ]);
    const rw = [[1.36, 1.055], [2.165, 1.055], [2.165, 1.40], [1.66, 1.395], [1.46, 1.27], [1.36, 1.12]];
    const fw = [[2.245, 1.055], [3.28, 1.055], [3.20, 1.13], [2.97, 1.385], [2.245, 1.41]];
    S.poly('blk', [[1.33, 1.035], [3.32, 1.035], [3.22, 1.15], [2.99, 1.41], [1.64, 1.42], [1.43, 1.29], [1.33, 1.13]]);
    S.poly('glass', rw);
    S.poly('glass', fw);

    // Interior cab silhouette inside front window (seat headrest, steering wheel, glowing MDT laptop!)
    S.clipDraw(fw, () => {
      S.rrect('cab', 2.32, 1.05, 2.58, 1.30, 0.04);
      S.rrect('mdt', 2.86, 1.08, 2.98, 1.16, 0.01);
      S.line('cab', 0.025, [[3.04, 1.06], [2.95, 1.18]]);
    });
    // Sky reflection across side glass
    {
      const [, yTop] = S.P(2.5, 1.41), [, yBot] = S.P(2.5, 1.05);
      paintGlassReflection(A, (g) => {
        for (const poly of [rw, fw]) {
          poly.forEach((p, i) => { const [X, Y] = S.P(p[0], p[1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
          g.closePath();
        }
      }, [0, yTop], [0, yBot]);
    }
    // Perforated steel K-9 window guard mesh inside rear door glass (01)
    S.clipDraw(rw, () => {
      for (let x = 1.30; x < 2.22; x += 0.028) S.line('mesh', 0.006, [[x, 1.0], [x + 0.2, 1.45]]);
      for (let x = 1.30; x < 2.42; x += 0.028) S.line('mesh', 0.006, [[x, 1.0], [x - 0.2, 1.45]]);
    });

    for (const [x0, y1] of [[1.185, 1.00], [2.205, 1.035], [3.495, 0.97]]) S.line('shut', 0.006, [[x0, 0.29], [x0, y1]]);
    S.line('shut', 0.005, [[1.20, 0.30], [3.48, 0.30]]);
    for (const hx of [1.37, 2.47]) {
      S.rrect('shut', hx - 0.085, 0.89, hx + 0.085, 0.94, 0.02);
      S.rrect('wht', hx - 0.075, 0.895, hx + 0.075, 0.935, 0.016);
      S.line('shut', 0.004, [[hx - 0.06, 0.906], [hx + 0.06, 0.906]]);
    }

    // Crisp PUPD K-9 Unit 8 graphics (01-charger-k9-unit8-side-tour.jpg)
    S.text('blk', 'CAUTION K-9', 1.88, 0.968, 0.040, { w: 0.62, ls: 0.004 });
    S.text('blk', 'POLICE', 2.38, 0.705, 0.19, { w: 1.56, stroke: { key: 'gold', w: 0.024 } });
    S.text('blk', 'PURDUE UNIVERSITY', 2.40, 0.505, 0.064, { w: 1.48, ls: 0.035, font: 'Arial, "Helvetica Neue", sans-serif', weight: 800 });
    { const [X, Y] = S.P(3.335, 0.648); badge(A, X, Y, 0.43 * S.sy); }
    S.text('wht', '8', 3.63, 0.725, 0.105, { font: 'Arial, sans-serif', weight: 900 });
    usFlag(A, S, 3.63, 0.585, 0.145, 0.088);
    S.text('wht', 'POLICE', 0.56, 0.968, 0.075, { w: 0.47 });
    S.text('wht', 'K-9', 0.56, 0.855, 0.073, { w: 0.23 });
    {
      const [X, Y] = S.P(1.03, 1.18);
      A.fill('gold', (g) => g.arc(X, Y, 0.036 * S.sy, 0, 7));
      A.fill('silver', (g) => g.arc(X, Y, 0.026 * S.sy, 0, 7));
    }

    S.poly('tail', [[0, 0.86], [0.13, 0.87], [0.16, 1.0], [0.02, 1.02]]);
    S.poly('amber', [[4.93, 0.74], [5.07, 0.74], [5.07, 0.84], [4.95, 0.86]]);
    S.poly('head', [[4.78, 0.81], [5.00, 0.80], [5.07, 0.73], [4.90, 0.74]]);
    S.line('shut', 0.004, [[4.0, 0.98], [4.6, 0.93]]);
    if (!flip) {
      S.circle('shut', 0.72, 0.88, 0.075);
      S.circle('blk', 0.72, 0.88, 0.07);
    }
  }

  // Top plan: gloss black + windshield & rear window with interior cab seats/MDT visible through windshield!
  const T = planePainter(A, reg.top, 0, L, -1, 1);
  T.rect('blk', 0, -1, L, 1);
  const ws = [[2.98, -0.60], [3.47, -0.79], [3.47, 0.79], [2.98, 0.60]];
  T.poly('glass', ws);
  T.clipDraw(ws, () => {
    T.rrect('cab', 3.22, -0.72, 3.46, 0.72, 0.04); // dashboard
    T.rrect('cab', 3.00, -0.52, 3.16, -0.16, 0.04); // driver headrest
    T.rrect('cab', 3.00, 0.16, 3.16, 0.52, 0.04);  // passenger headrest
    T.rrect('mdt', 3.18, -0.06, 3.30, 0.14, 0.02); // MDT laptop glow
  });
  {
    const [x0] = T.P(2.98, 0), [x1] = T.P(3.47, 0);
    paintGlassReflection(A, (g) => {
      ws.forEach((p, i) => { const [X, Y] = T.P(p[0], p[1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
      g.closePath();
    }, [x0, 0], [x1, 0]);
  }
  T.poly('glass', [[0.82, -0.73], [1.50, -0.63], [1.50, 0.63], [0.82, 0.73]]);
  for (const s of [-1, 1]) T.poly('wht', [[1.72, s * 0.60], [2.92, s * 0.60], [2.92, s], [1.72, s]]);

  // Front fascia (Dodge crosshair grille + projector headlamps)
  const F = planePainter(A, reg.front, -1, 1, 0, V.Hfr);
  F.rect('blk', -1, 0, 1, V.Hfr);
  for (const s of [-1, 1]) {
    F.poly('head', [[s * 0.50, 0.795], [s * 0.86, 0.79], [s * 0.92, 0.72], [s * 0.56, 0.665]]);
    F.circle('lensC', s * 0.62, 0.73, 0.042);
    F.circle('chrome', s * 0.76, 0.75, 0.032);
    F.poly('amber', [[s * 0.90, 0.73], [s * 0.95, 0.73], [s * 0.95, 0.82], [s * 0.90, 0.80]]);
    F.circle('lensC', s * 0.70, 0.40, 0.035);
  }
  F.rrect('plastic', -0.43, 0.56, 0.43, 0.78, 0.05);
  F.clipDraw([[-0.42, 0.57], [0.42, 0.57], [0.42, 0.77], [-0.42, 0.77]], () => {
    for (let a = -0.42; a < 0.43; a += 0.03) F.line('mesh', 0.005, [[a, 0.56], [a, 0.78]]);
    for (let b = 0.57; b < 0.78; b += 0.03) F.line('mesh', 0.005, [[-0.43, b], [0.43, b]]);
  });
  F.line('blk', 0.03, [[-0.43, 0.67], [0.43, 0.67]]);
  F.line('blk', 0.03, [[0, 0.56], [0, 0.78]]);
  F.rrect('plastic', -0.55, 0.29, 0.55, 0.46, 0.04);

  // Rear fascia (Charger full-width red LED racetrack tail bar + Indiana Municipal POLICE plate)
  const R = planePainter(A, reg.rear, -1, 1, 0, V.Hfr);
  R.rect('blk', -1, 0, 1, V.Hfr);
  R.rrect('dark', -0.88, 0.855, 0.88, 0.995, 0.03);
  R.rrect('tail', -0.86, 0.865, 0.86, 0.985, 0.025);
  for (let a = -0.83; a <= 0.83; a += 0.024) R.circle('tailLed', a, 0.925, 0.0075);
  R.rect('lensC', -0.12, 0.88, 0.12, 0.97);
  R.rect('plate', -0.155, 0.56, 0.155, 0.715);
  R.text('navy', 'INDIANA', 0, 0.695, 0.016, { font: 'Arial', weight: 700 });
  R.text('navy', 'POLICE 8', 0, 0.625, 0.052, { font: 'Arial', weight: 800, w: 0.26 });
  R.rect('plastic', -0.90, 0.24, 0.90, 0.42);
  R.line('shut', 0.004, [[-0.70, 0.80], [0.70, 0.80]]);
  R.text('silver', 'CHARGER', -0.64, 0.79, 0.022, { font: 'Arial', weight: 700, ls: 0.003 });
}

// 2023 PUPD Chevy Tahoe PPV Slicktop Livery (Unit 08 — reference/hifi-v2/exteriors/props-police/03-pupd-site-car-alt1.jpg!)
function paintTahoe(A, V, reg) {
  const { L, H } = V;
  for (const flip of [false, true]) {
    const S = sidePainter(A, flip ? reg.left : reg.right, L, H, flip);
    S.rect('wht', 0, 0, L, H);

    // Side windows: blacked-out B/C/D pillars + quarter, rear door & front door glass (02, 03)
    const qw = [[0.38, 1.25], [1.34, 1.25], [1.34, 1.77], [0.56, 1.77], [0.42, 1.56]];
    const rw = [[1.52, 1.25], [2.46, 1.25], [2.46, 1.79], [1.52, 1.79]];
    const fw = [[2.55, 1.25], [3.62, 1.25], [3.50, 1.40], [3.16, 1.77], [2.55, 1.79]];
    S.poly('blk', [[0.34, 1.23], [3.66, 1.23], [3.52, 1.42], [3.18, 1.80], [0.54, 1.80], [0.38, 1.56]]);
    S.poly('glass', qw);
    S.poly('glass', rw);
    S.poly('glass', fw);

    // Cab interior hint inside front window + sky reflection across side glass
    S.clipDraw(fw, () => {
      S.rrect('cab', 2.64, 1.25, 2.92, 1.54, 0.04);
      S.rrect('mdt', 3.20, 1.28, 3.34, 1.38, 0.01);
    });
    {
      const [, yTop] = S.P(2.5, 1.79), [, yBot] = S.P(2.5, 1.25);
      paintGlassReflection(A, (g) => {
        for (const poly of [qw, rw, fw]) {
          poly.forEach((p, i) => { const [X, Y] = S.P(p[0], p[1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
          g.closePath();
        }
      }, [0, yTop], [0, yBot]);
    }

    // Black wheel-arch liners & lower running-board step + glowing red LED running-board strip (03!)
    S.rect('blk', 1.70, 0.28, 3.74, 0.38);
    for (let lx = 1.84; lx <= 3.60; lx += 0.28) {
      S.rrect('strobeR', lx - 0.06, 0.31, lx + 0.06, 0.345, 0.01);
    }

    // Crisp panel shut lines + white body-color door handles (03 shows white door handles!)
    for (const [x0, y0, y1] of [[1.44, 0.42, 1.23], [2.50, 0.42, 1.23], [3.74, 0.42, 1.18]]) {
      S.line('shut', 0.006, [[x0, y0], [x0, y1]]);
    }
    for (const hx of [1.68, 2.72]) {
      S.rrect('shut', hx - 0.09, 1.10, hx + 0.09, 1.15, 0.02);
      S.rrect('wht', hx - 0.08, 1.105, hx + 0.08, 1.145, 0.016);
    }

    // Tapered horizontal black-and-Old-Gold rear-door/quarter spear stripe (02, 03!)
    const spear = [[2.22, 0.88], [2.22, 1.03], [0.16, 1.09], [0.16, 0.99], [1.35, 0.92]];
    S.poly('gold', [[2.24, 0.855], [2.24, 1.05], [0.16, 1.11], [0.16, 0.97], [1.35, 0.895]]);
    S.poly('blk', spear);
    // Fine Old-Gold accent pin-stripe below spear
    S.line('gold', 0.014, [[2.22, 0.82], [1.32, 0.865]]);

    // Front door: large PUPD Eagle Shield ahead of gold-outlined "POLICE" / "PURDUE UNIVERSITY" + "08" on upper fender (03!)
    { const [X, Y] = S.P(3.44, 0.77); badge(A, X, Y, 0.38 * S.sy); }
    S.text('blk', 'POLICE', 2.77, 0.83, 0.165, { w: 0.98, stroke: { key: 'gold', w: 0.022 } });
    S.text('blk', 'PURDUE UNIVERSITY', 2.78, 0.655, 0.048, { w: 0.92, ls: 0.018, font: 'Arial, "Helvetica Neue", sans-serif', weight: 800 });
    S.text('blk', '08', 3.68, 1.09, 0.058, { font: 'Arial, sans-serif', weight: 900 });

    // Front fender amber side-marker on wheel arch lip + wrap headlamps/taillamps (03!)
    S.poly('amber', [[4.68, 0.71], [4.72, 0.79], [4.69, 0.80], [4.65, 0.72]]);
    S.poly('tail', [[0, 1.02], [0.15, 1.04], [0.13, 1.38], [0, 1.39]]);
    S.poly('head', [[4.88, 1.06], [5.28, 1.04], [5.33, 0.96], [4.98, 0.98]]);
    S.line('shut', 0.004, [[3.82, 1.20], [5.12, 1.15]]); // horizontal Tahoe hood shut line
  }

  // Top plan: gloss white slicktop roof + raked windshield with 5 glowing blue interior visor LEDs visible at top! (03!)
  const T = planePainter(A, reg.top, 0, L, -1, 1);
  T.rect('wht', 0, -1, L, 1);
  const ws = [[3.16, -0.78], [3.78, -0.90], [3.78, 0.90], [3.16, 0.78]];
  T.poly('glass', ws);
  T.clipDraw(ws, () => {
    T.rrect('cab', 3.50, -0.84, 3.77, 0.84, 0.04); // dashboard
    T.rrect('cab', 3.20, -0.58, 3.38, -0.18, 0.04);
    T.rrect('cab', 3.20, 0.18, 3.38, 0.58, 0.04);
    // 5 glowing electric-blue interior upper-windshield LED visor modules (03-pupd-site-car-alt1.jpg!)
    T.rrect('blk', 3.18, 0.06, 3.27, 0.64, 0.015);
    for (let k = 0; k < 5; k++) {
      T.circle('strobeB', 3.225, 0.11 + k * 0.115, 0.026);
    }
    T.rrect('blk', 3.18, -0.64, 3.27, -0.18, 0.015);
    for (let k = 0; k < 4; k++) {
      T.circle('strobeB', 3.225, -0.58 + k * 0.115, 0.024);
    }
  });
  {
    const [x0] = T.P(3.16, 0), [x1] = T.P(3.78, 0);
    paintGlassReflection(A, (g) => {
      ws.forEach((p, i) => { const [X, Y] = T.P(p[0], p[1]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
      g.closePath();
    }, [x0, 0], [x1, 0]);
  }
  T.rect('glass', 0.06, -0.74, 0.38, 0.74);
  for (const s of [-1, 1]) T.poly('blk', [[0.34, s * 0.88], [3.14, s * 0.84], [3.14, s], [0.34, s]]);

  // Front fascia: 2023 Chevy Tahoe wide black honeycomb grille + chrome crossbar + black Bowtie + C-shaped LED DRLs + dual blue grille strobes! (03, 04!)
  const F = planePainter(A, reg.front, -1, 1, 0, V.Hfr);
  F.rect('wht', -1, 0, 1, V.Hfr);
  // Lower black bumper skid insert + chrome trim
  F.poly('blk', [[-0.68, 0.28], [0.68, 0.28], [0.62, 0.56], [-0.62, 0.56]]);
  F.rect('chrome', -0.52, 0.44, 0.52, 0.47);
  // Wide Tahoe black honeycomb upper & main grille (z in -0.66..+0.66, y in 0.62..1.08)
  F.rrect('blk', -0.66, 0.62, 0.66, 1.09, 0.04);
  F.clipDraw([[-0.65, 0.63], [0.65, 0.63], [0.65, 1.08], [-0.65, 1.08]], () => {
    for (let b = 0.64; b < 1.08; b += 0.042) {
      for (let a = -0.64 + ((Math.round(b * 100) % 2) * 0.025); a < 0.64; a += 0.055) {
        F.rrect('grey', a, b, a + 0.04, b + 0.026, 0.008);
      }
    }
  });
  // Twin horizontal chrome bars across Tahoe grille + black Chevy Bowtie at center
  F.rect('chrome', -0.66, 0.94, 0.66, 0.975);
  F.rect('chrome', -0.66, 0.90, 0.66, 0.925);
  F.poly('gold', [[-0.11, 0.925], [-0.04, 0.925], [-0.04, 0.96], [0.04, 0.96], [0.04, 0.925], [0.11, 0.925], [0.09, 0.955], [0.04, 0.955], [0.04, 0.975], [-0.04, 0.975], [-0.04, 0.955], [-0.09, 0.955]]);
  F.rrect('blk', -0.09, 0.92, 0.09, 0.965, 0.008);
  // Dual glowing electric-blue recessed grille strobes in upper black grille slot (03!)
  for (const gz of [-0.44, -0.22, 0.22, 0.44]) {
    F.rrect('strobeB', gz - 0.055, 1.01, gz + 0.055, 1.055, 0.012);
  }
  // Slim upper LED headlamps + Tahoe C-shaped outer LED DRLs + corner air curtains (03, 04!)
  for (const s of [-1, 1]) {
    F.poly('blk', [[s * 0.64, 1.09], [s * 0.95, 1.07], [s * 0.96, 0.95], [s * 0.64, 0.95]]);
    F.poly('head', [[s * 0.65, 1.07], [s * 0.93, 1.055], [s * 0.94, 0.98], [s * 0.65, 0.98]]);
    F.circle('lensC', s * 0.74, 1.025, 0.028);
    F.circle('lensC', s * 0.86, 1.02, 0.026);
    // Signature Tahoe C-shaped LED DRL bracket framing outer grille/cheek
    F.line('lensC', 0.022, [[s * 0.66, 0.96], [s * 0.92, 0.95], [s * 0.94, 0.72], [s * 0.78, 0.70]]);
    F.poly('blk', [[s * 0.66, 0.72], [s * 0.92, 0.70], [s * 0.90, 0.54], [s * 0.68, 0.56]]);
  }

  // Rear tailgate: Tahoe vertical red LED tail lamps, black glass surround, gold-outlined "POLICE" & Indiana PD 08 plate
  const R = planePainter(A, reg.rear, -1, 1, 0, V.Hfr);
  R.rect('wht', -1, 0, 1, V.Hfr);
  R.poly('blk', [[-0.80, 1.24], [0.80, 1.24], [0.72, 1.79], [-0.72, 1.79]]);
  R.poly('glass', [[-0.76, 1.28], [0.76, 1.28], [0.68, 1.75], [-0.68, 1.75]]);
  for (const s of [-1, 1]) R.poly('tail', [[s * 0.80, 1.02], [s * 0.95, 1.02], [s * 0.93, 1.40], [s * 0.78, 1.36]]);
  R.text('blk', 'POLICE', 0, 1.12, 0.08, { w: 0.62, stroke: { key: 'gold', w: 0.013 } });
  R.rect('plate', -0.155, 0.86, 0.155, 1.015);
  R.text('navy', 'INDIANA', 0, 0.995, 0.016, { font: 'Arial', weight: 700 });
  R.text('navy', 'PD 08', 0, 0.925, 0.06, { font: 'Arial', weight: 800 });
  R.rect('blk', -1, 0, 1, 0.52);
  R.text('silver', 'TAHOE', -0.62, 0.76, 0.028, { font: 'Arial', weight: 800, ls: 0.005 });
}

function makeAtlas(units) {
  const A = new Atlas(1536, 1024, MATS);
  A.rect('blk', 0, 0, 1536, 1024);
  const regs = units.map((u, i) => {
    const V = u.V, x0 = i * 768, sh = Math.round((V.H * 768) / V.L), fh = i === 0 ? 300 : 1024 - (2 * sh + 110);
    const reg = { right: A.region(x0, 0, 768, sh), left: A.region(x0, sh, 768, sh), top: A.region(x0, 2 * sh, 768, 110) };
    reg.front = A.region(x0, 2 * sh + 110, 384, fh);
    reg.rear = A.region(x0 + 384, 2 * sh + 110, 384, fh);
    return reg;
  });
  const ys = 2 * regs[0].right.h + 110 + 300 + 8;
  units.forEach((u, i) => { regs[i].wheel = A.region(i * 144, ys, 136, 136); });
  A.swatches(SW, 300, ys, 22);
  units.forEach((u, i) => { u.paint(A, u.V, regs[i]); u.face(A, regs[i].wheel); });
  return { A, regs };
}

function buildVehicle(V, A, reg, P, lod) {
  const near = new Buf(lod.mat), far = new Buf(lod.mat), E = emitter(near, P.T), EF = emitter(far, P.T), sw = A.sw;
  const uv = {
    side: (x, y, right) => (right ? reg.right.uv(x / V.L, Math.min(1, y / V.H)) : reg.left.uv(1 - x / V.L, Math.min(1, y / V.H))),
    top: (x, z) => reg.top.uv(x / V.L, (1 - z) / 2),
    front: (z, y) => reg.front.uv((1 - z) / 2, Math.min(1, y / V.Hfr)),
    rear: (z, y) => reg.rear.uv((z + 1) / 2, Math.min(1, y / V.Hfr)),
  };
  loft(E, { L: V.L, prof: V.prof, xs: stations(V.L, 0.06, V.extra), Rf: V.Rf, Rr: V.Rr, uv, arc: 3 });
  loft(EF, { L: V.L, prof: V.prof, xs: stations(V.L, 0.42, [...V.extra.slice(0, 10), ...archStations(V.arches, 4)], [0.04, 0.12]), Rf: V.Rf, Rr: V.Rr, uv, arc: 1 });
  // Underbody + 4-wheel contact AO shadows on road asphalt
  contactShadows(E, V.L, V.W, [V.ra, V.fa], V.track, V.tyreW, sw.dark);

  for (const ax of [V.ra, V.fa]) {
    for (const s of [1, -1]) {
      wheel(E, ax, V.wr0, s * V.track, s, { R: V.wr0, rim: V.rim, width: V.tyreW, seg: 30, face: reg.wheel, Rface: V.rim, rubber: sw.rubber, dark: sw.dark });
      wheelFar(EF, ax, V.wr0, s * V.track, s, V.wr0, V.tyreW, V.name === 'tahoe' ? sw.silver : sw.grey, sw.rubber);
      const n = 14, r = V.ar - 0.004;
      for (let i = 0; i < n; i++) {
        const a0 = -0.15 + ((Math.PI + 0.3) * i) / n, a1 = -0.15 + ((Math.PI + 0.3) * (i + 1)) / n;
        const p = (a, z) => [ax + Math.cos(a) * r, V.wr0 + Math.sin(a) * r, z];
        const zo = s * (V.W - 0.01), zi = s * (V.track - V.tyreW - 0.08);
        E.tri(p(a0, zo), p(a1, zo), p(a1, zi), sw.plastic, sw.plastic, sw.plastic);
        E.tri(p(a0, zo), p(a1, zi), p(a0, zi), sw.plastic, sw.plastic, sw.plastic);
      }
    }
  }
  return { near, far, E, EF };
}

export async function build(G, zone) {
  const group = new Group();
  group.name = 'props-police';
  const solids = [], items = [];
  let tris = 0, trisFar = 0;

  // Oval Drive southbound west kerb lane between University Hall & Stone Hall
  const f = [0.2, 58.5];
  const units = [
    { V: CHARGER, paint: paintCharger, face: wheelFaceCharger, body: 'blk', c: [-71.78, 258.0] },
    { V: TAHOE, paint: paintTahoe, face: wheelFaceTahoe, body: 'wht', c: [-71.80, 251.1] },
  ];

  // Mask Oval Dr west curb & sidewalk apron so stray 3D grass tufts never poke through curb/asphalt (05!)
  const curbMask = [[-74.8, 246.5], [-68.6, 246.5], [-68.4, 263.0], [-74.6, 263.0]];
  markPlaza(zone, 'props-police-oval-curb', curbMask);

  const { A, regs } = makeAtlas(units), mat = A.material(), sw = A.sw;
  for (const [ui, u] of units.entries()) {
    const reg = regs[ui], V = u.V;
    const P = pose(u.c[0], u.c[1], f[0], f[1], V.L);
    const { near, far, E, EF } = buildVehicle(V, A, reg, P, { mat });
    const roof = V.roofY + 0.025;

    if (V.name === 'charger') {
      // --- Sleek Low-Profile Whelen Liberty Clear/Blue/Red LED Roof Lightbar (01-charger-k9-unit8-side-tour.jpg!) ---
      const lx = 2.18;
      for (const s of [-1, 1]) {
        box(E, lx - 0.09, roof - 0.035, s * 0.48 - 0.028, lx + 0.09, roof + 0.005, s * 0.48 + 0.028, sw.plastic);
      }
      // Thin aluminum base tray + top silver cap + clear outer housing w/ glowing internal LED modules
      box(E, lx - 0.135, roof + 0.005, -0.60, lx + 0.135, roof + 0.024, 0.60, sw.plastic);
      box(E, lx - 0.130, roof + 0.072, -0.59, lx + 0.130, roof + 0.084, 0.59, sw.silver);
      box(E, lx - 0.125, roof + 0.024, -0.59, lx + 0.125, roof + 0.072, -0.14, sw.lensR);
      box(E, lx - 0.125, roof + 0.024, -0.14, lx + 0.125, roof + 0.072, 0.14, sw.lensC);
      box(E, lx - 0.125, roof + 0.024, 0.14, lx + 0.125, roof + 0.072, 0.59, sw.strobeB);
      box(EF, lx - 0.14, roof, -0.60, lx + 0.14, roof + 0.08, 0.60, (k) => (k === 'r' || k === 't' ? sw.strobeB : sw.lensR));

      // Setina Push Bumper on Charger front nose + dual chrome exhausts + A-pillar spotlight + 3 antennas
      const px = V.L + 0.11, top = 0.89, bot = 0.28;
      for (const s of [-1, 1]) {
        tube(E, [px, bot, s * 0.33], [px, top, s * 0.33], 0.024, sw.plastic, 8);
        box(E, px + 0.018, bot + 0.14, s * 0.33 - 0.032, px + 0.055, top - 0.04, s * 0.33 + 0.032, sw.rubber);
        tube(E, [px, bot + 0.05, s * 0.33], [V.L - 0.14, bot + 0.05, s * 0.33], 0.019, sw.plastic, 6);
        tube(E, [px, top, s * 0.33], [px - 0.08, top, s * 0.33], 0.024, sw.plastic, 6);
        box(EF, px - 0.02, bot, s * 0.33 - 0.025, px + 0.03, top, s * 0.33 + 0.025, sw.plastic);
      }
      tube(E, [px, top - 0.02, -0.33], [px, top - 0.02, 0.33], 0.021, sw.plastic, 8);
      tube(E, [px, bot + 0.20, -0.33], [px, bot + 0.20, 0.33], 0.021, sw.plastic, 8);
      for (const [ax, az, h] of [[1.75, 0.15, 0.16], [1.85, -0.20, 0.08], [0.35, 0.0, 0.30]]) {
        tube(E, [ax, V.prof(ax).yr + 0.02, az], [ax, V.prof(ax).yr + 0.02 + h, az], 0.004, sw.plastic, 4, false);
      }
      const sx = 3.18, sy = 1.17;
      tube(E, [sx, sy, -(V.W - 0.12)], [sx, sy, -(V.W - 0.02)], 0.012, sw.chrome, 6);
      tube(E, [sx + 0.02, sy, -(V.W - 0.02)], [sx + 0.14, sy, -(V.W - 0.02)], 0.052, sw.chrome, 10);
      box(E, sx + 0.135, sy - 0.045, -(V.W + 0.03), sx + 0.145, sy + 0.045, -(V.W - 0.07), sw.lensC);
      for (const s of [-1, 1]) tube(E, [-0.03, 0.29, s * 0.55], [0.18, 0.29, s * 0.55], 0.04, sw.chrome, 10);
    } else {
      // --- 2023 PUPD Chevy Tahoe PPV SLICKTOP Package (03-pupd-site-car-alt1.jpg — NO external roof lightbar!) ---
      // 1) White body-color roof shark-fin GPS/LTE antenna above driver side windshield + rear low-profile puck
      box(E, 2.94, roof - 0.01, -0.44, 3.12, roof + 0.065, -0.38, sw.wht);
      box(E, 1.35, roof - 0.01, 0.0, 1.45, roof + 0.03, 0.06, sw.blk);
      // 2) 3D Interior upper-windshield 5-module glowing electric-blue LED visor bar (just proud at top of windshield!)
      for (let k = 0; k < 5; k++) {
        const vz = 0.10 + k * 0.105;
        box(E, 3.24, 1.785, vz - 0.032, 3.30, 1.815, vz + 0.032, sw.strobeB);
      }
      for (let k = 0; k < 4; k++) {
        const vz = -0.52 + k * 0.105;
        box(E, 3.24, 1.785, vz - 0.030, 3.30, 1.815, vz + 0.030, sw.strobeB);
      }
      // 3) 3D Dual glowing electric-blue recessed grille strobes in upper black Tahoe grille (03!)
      for (const gz of [-0.42, -0.21, 0.21, 0.42]) {
        box(E, V.L - 0.03, 1.005, gz - 0.048, V.L + 0.012, 1.042, gz + 0.048, sw.strobeB);
      }
      // 4) 3D Black molded side running boards + continuous glowing red micro-LED edge strip (03!)
      for (const s of [-1, 1]) {
        const zIn = s * (V.W - 0.08), zOut = s * (V.W + 0.035);
        const z0 = Math.min(zIn, zOut), z1 = Math.max(zIn, zOut);
        box(E, 1.74, 0.27, z0, 3.70, 0.32, z1, sw.plastic);
        const zLed0 = s > 0 ? z1 - 0.004 : z0 - 0.008, zLed1 = s > 0 ? z1 + 0.008 : z0 + 0.004;
        for (let lx = 1.84; lx <= 3.58; lx += 0.28) {
          box(E, lx - 0.055, 0.282, zLed0, lx + 0.055, 0.308, zLed1, sw.strobeR);
        }
      }
      // Rear integrated Tahoe upper hatch spoiler
      box(E, 0.16, 1.81, -0.76, 0.42, 1.86, 0.76, sw.wht);
    }

    // Side mirrors (Tahoe has white upper cap + glowing blue LED spotter at mirror base, exact 03!)
    const mx = V.name === 'charger' ? 3.28 : 3.54, my = V.name === 'charger' ? 1.03 : 1.24;
    for (const s of [-1, 1]) {
      const zArm0 = Math.min(s * (V.W - 0.08), s * (V.W + 0.04)), zArm1 = Math.max(s * (V.W - 0.08), s * (V.W + 0.04));
      const zCap0 = Math.min(s * (V.W + 0.02), s * (V.W + 0.21)), zCap1 = Math.max(s * (V.W + 0.02), s * (V.W + 0.21));
      box(E, mx - 0.05, my, zArm0, mx + 0.04, my + 0.04, zArm1, sw.blk);
      box(E, mx - 0.075, my + 0.02, zCap0, mx + 0.075, my + 0.155, zCap1, (k) => (k === 'b' ? sw.glass : sw[u.body]));
      if (V.name === 'tahoe') {
        // Side-mirror blue LED spotter (03!)
        box(E, mx - 0.01, my - 0.012, zArm0, mx + 0.055, my + 0.018, zArm1, sw.strobeB);
      }
    }

    // Parked cowl wipers
    const wx = V.name === 'charger' ? 3.45 : 3.74, wy = V.prof(wx).yt + 0.05;
    tube(E, [wx, wy, -0.72], [wx - 0.03, wy + 0.015, -0.05], 0.008, sw.plastic, 4);
    tube(E, [wx, wy, 0.0], [wx - 0.03, wy + 0.015, 0.64], 0.008, sw.plastic, 4);

    const mn = near.mesh(), mf = far.mesh();
    mn.name = V.name;
    mf.name = V.name + '-far';
    mf.visible = false;
    group.add(mn, mf);
    items.push({ near: mn, far: mf, x: u.c[0], z: u.c[1] });
    tris += near.tris;
    trisFar += far.tris;
    solids.push(P.foot(-0.02, V.L + (V.name === 'charger' ? 0.18 : 0.04), V.W + 0.04));
  }

  lodSwitch(group, items, 200);
  return {
    id: 'props-police',
    group,
    solids,
    clear: [curbMask],
    stats: { tris, trisFar, vehicles: units.length, draws: units.length, atlas: '1536x1024 shared' },
    update() {},
  };
}
