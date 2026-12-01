// Purdue University Police (PUPD) patrol cars, generated in code. build(G, zone) -> { id, group, solids, update, stats }.
// Two units parked nose-to-tail at the west (right-hand, one-way southbound) kerb of Oval Drive between University Hall and Stone Hall, facing
// Memorial Mall: (1) 2011-14 Dodge Charger Pursuit K-9 unit "8" exactly as reference/desktop-campus-map/Research/exterior-references/tour-Police.jpg
// (black/white "panda": black nose, fenders, rear quarters, roof, trunk; white doors; black "POLICE" with gold outline, "PURDUE UNIVERSITY",
// silver/gold PUPD patrol badge, "8" + US flag on the front fender, "POLICE K-9" on the rear quarter, "CAUTION K-9" above the doors, K-9 screen in
// the rear-door glass, black steel wheels with chrome caps, push bar, red/blue lightbar); (2) 2016-19 Ford Police Interceptor Utility, unit "14",
// in the current white PUPD scheme (reference/hifi/props-police/pupd-site-tahoe-2023.jpg). Measured from the photo with the 3.05 m Charger wheelbase as scale (411 px/m); FPIU from Ford published dimensions.
// One draw call per vehicle type (body + wheels + parts sample one painted atlas, see lib/g7-vehicles.js). Near/far swap at 200 m.
import { Group } from 'three';
import { Buf } from './lib/common.js';
import { Atlas, archLine, archStations, box, emitter, loft, lodSwitch, pl, planePainter, pose, sidePainter, stations, tube, wheel, wheelFar } from './lib/g7-vehicles.js';

const MATS = {
  blk: { c: '#0b0c0f', r: 0.26, m: 0 }, wht: { c: '#ededea', r: 0.3, m: 0 }, glass: { c: '#1b2229', r: 0.06, m: 0.3 }, chrome: { c: '#d6d8da', r: 0.1, m: 1 },
  rubber: { c: '#1a1a1b', r: 0.92, m: 0 }, plastic: { c: '#151617', r: 0.62, m: 0 }, steelw: { c: '#131416', r: 0.38, m: 0.35 }, gold: { c: '#c9a457', r: 0.35, m: 0.45 },
  silver: { c: '#c3c6ca', r: 0.3, m: 0.85 }, lensR: { c: '#a3101a', r: 0.12, m: 0, e: '#5a0006' }, lensB: { c: '#1236b8', r: 0.12, m: 0, e: '#00104a' },
  lensC: { c: '#d9dee3', r: 0.08, m: 0.3 }, amber: { c: '#e08a12', r: 0.2, m: 0, e: '#2c1600' }, tail: { c: '#9e0d16', r: 0.15, m: 0, e: '#300004' },
  tailLed: { c: '#d0303a', r: 0.15, m: 0, e: '#4a0008' }, head: { c: '#c7ced6', r: 0.06, m: 0.7 }, dark: { c: '#050506', r: 0.8, m: 0 }, grey: { c: '#55595e', r: 0.5, m: 0.2 },
  shut: { c: '#3d3f42', r: 0.5, m: 0 }, mesh: { c: '#5c6066', r: 0.5, m: 0.4 }, plate: { c: '#f1f1ee', r: 0.5, m: 0 }, navy: { c: '#1d2a5a', r: 0.5, m: 0 }, flagR: { c: '#b3263a', r: 0.5, m: 0 },
  seal: { c: '#3c7a4a', r: 0.5, m: 0.1 }, sealB: { c: '#3b6ea8', r: 0.5, m: 0.1 },
};
const SW = ['blk', 'wht', 'glass', 'chrome', 'rubber', 'plastic', 'steelw', 'gold', 'silver', 'lensR', 'lensB', 'lensC', 'amber', 'tail', 'head', 'dark', 'grey', 'mesh'];

// ------------------------------------------------------------ vehicle definitions (x from rear bumper, metres)
const CHARGER = (() => {
  const L = 5.08, H = 1.55, ra = 1.05, fa = 4.1, wr0 = 0.365, ar = 0.425;
  const arches = [{ x: ra, y: wr0, r: ar }, { x: fa, y: wr0, r: ar }];
  const base = pl([[0, 0.42], [0.12, 0.36], [0.35, 0.3], [0.6, 0.27], [4.55, 0.25], [4.85, 0.2], [5.0, 0.22], [5.08, 0.34]]);
  const yt = pl([[0, 0.98], [0.05, 1.04], [0.15, 1.08], [0.76, 1.12], [1.05, 1.1], [1.4, 1.04], [1.7, 1.025], [3.3, 1.02], [3.5, 1.01], [4.0, 0.975], [4.6, 0.93], [4.92, 0.89], [5.02, 0.845], [5.08, 0.76]]);
  const yr = pl([[0.745, 0], [0.78, 1.16], [1.0, 1.27], [1.3, 1.375], [1.6, 1.44], [2.0, 1.468], [2.4, 1.475], [2.8, 1.462], [2.95, 1.43], [3.1, 1.34], [3.3, 1.2], [3.5, 1.035], [3.52, 0]]);
  const w = pl([[0, 0.89], [0.35, 0.935], [1.0, 0.955], [4.2, 0.955], [4.8, 0.93], [5.08, 0.87]]);
  const wrT = pl([[0.78, 0.8], [1.3, 0.7], [1.6, 0.665], [2.8, 0.665], [3.1, 0.72], [3.5, 0.86]]);
  const yb = archLine(base, arches);
  const prof = (x) => { const t = yt(x), r = yr(x), gh = r > t + 0.02, W = w(x); return { yb: yb(x), yt: t, yr: gh ? r : t, w: W, wg: W - 0.075, wr: gh ? wrT(x) : W - 0.075, rb: 0.08, rs: 0.06, rr: gh ? 0.09 : 0.02, crown: gh ? 0.028 : 0.035 }; };
  const extra = [0.745, 0.78, 1.0, 1.3, 1.6, 2.95, 3.1, 3.3, 3.5, 3.52, ...archStations(arches)];
  return { name: 'charger', L, H, W: 0.955, ra, fa, wr0, ar, arches, prof, extra, Rf: 0.32, Rr: 0.26, track: 0.915, tyreW: 0.225, rim: 0.229, roofY: 1.475, Hfr: 1.1 };
})();
const FPIU = (() => {
  const L = 5.04, H = 1.85, ra = 1.19, fa = 4.055, wr0 = 0.38, ar = 0.45;
  const arches = [{ x: ra, y: wr0, r: ar }, { x: fa, y: wr0, r: ar }];
  const base = pl([[0, 0.48], [0.15, 0.42], [0.45, 0.36], [0.8, 0.33], [4.5, 0.32], [4.85, 0.3], [5.0, 0.33], [5.04, 0.42]]);
  const yt = pl([[0, 1.02], [0.05, 1.1], [0.12, 1.15], [1.2, 1.17], [2.2, 1.15], [3.25, 1.125], [3.42, 1.12], [3.9, 1.085], [4.6, 1.045], [4.9, 1.0], [5.0, 0.95], [5.04, 0.86]]);
  const yr = pl([[0.1, 0], [0.12, 1.19], [0.2, 1.45], [0.3, 1.69], [0.42, 1.76], [0.7, 1.785], [2.0, 1.79], [2.65, 1.775], [2.85, 1.72], [3.1, 1.47], [3.42, 1.135], [3.44, 0]]);
  const w = pl([[0, 0.94], [0.3, 0.985], [1.0, 1.0], [4.2, 1.0], [4.8, 0.975], [5.04, 0.93]]);
  const wrT = pl([[0.12, 0.84], [0.4, 0.8], [2.7, 0.8], [3.1, 0.84], [3.42, 0.9]]);
  const yb = archLine(base, arches);
  const prof = (x) => { const t = yt(x), r = yr(x), gh = r > t + 0.02, W = w(x); return { yb: yb(x), yt: t, yr: gh ? r : t, w: W, wg: W - 0.07, wr: gh ? wrT(x) : W - 0.07, rb: 0.08, rs: 0.07, rr: gh ? 0.1 : 0.02, crown: gh ? 0.025 : 0.035 }; };
  const extra = [0.1, 0.12, 0.2, 0.3, 0.42, 2.65, 2.85, 3.1, 3.42, 3.44, ...archStations(arches)];
  return { name: 'fpiu', L, H, W: 1.0, ra, fa, wr0, ar, arches, prof, extra, Rf: 0.3, Rr: 0.2, track: 0.95, tyreW: 0.255, rim: 0.229, roofY: 1.79, Hfr: 1.85 };
})();

// ------------------------------------------------------------ livery painting
// PUPD patrol badge: eagle, scalloped shield, gold seal ring with the State of Indiana seal, POLICE / PURDUE UNIVERSITY / PATROL (drawn in px at X, Y, height h)
function badge(A, X, Y, h) {
  const k = h / 100;
  A.each((g, st) => {
    g.translate(X, Y); g.scale(k, k);
    // eagle (spread wings) on top
    g.fillStyle = st('silver'); g.beginPath(); g.moveTo(0, -50); g.bezierCurveTo(-12, -58, -30, -56, -36, -48); g.lineTo(-20, -44); g.lineTo(-30, -40); g.lineTo(-10, -38); g.lineTo(0, -34); g.lineTo(10, -38); g.lineTo(30, -40); g.lineTo(20, -44); g.lineTo(36, -48); g.bezierCurveTo(30, -56, 12, -58, 0, -50); g.fill();
    // shield body with scalloped edge
    g.beginPath(); g.moveTo(-30, -38); g.quadraticCurveTo(0, -46, 30, -38); g.quadraticCurveTo(38, -20, 33, 0); g.quadraticCurveTo(36, 22, 26, 34); g.quadraticCurveTo(12, 44, 0, 50); g.quadraticCurveTo(-12, 44, -26, 34); g.quadraticCurveTo(-36, 22, -33, 0); g.quadraticCurveTo(-38, -20, -30, -38); g.closePath();
    g.fillStyle = st('silver'); g.fill(); g.lineWidth = 2.2; g.strokeStyle = st('grey'); g.stroke();
    // top banner POLICE, bottom banner PATROL (blue-grey enamel)
    g.fillStyle = st('navy'); g.fillRect(-20, -33, 40, 9); g.fillRect(-17, 31, 34, 8);
    g.fillStyle = st('silver'); g.font = 'bold 8px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLICE', 0, -28.3); g.font = 'bold 6.5px Arial, sans-serif'; g.fillText('PATROL', 0, 35.3);
    // gold ring + seal
    g.beginPath(); g.arc(0, 2, 22, 0, Math.PI * 2); g.fillStyle = st('gold'); g.fill();
    g.beginPath(); g.arc(0, 2, 15, 0, Math.PI * 2); g.fillStyle = st('sealB'); g.fill();
    g.beginPath(); g.moveTo(-15, 6); g.quadraticCurveTo(0, -2, 15, 6); g.lineTo(14, 9); g.arc(0, 2, 15, 0.45, Math.PI - 0.45); g.closePath(); g.fillStyle = st('seal'); g.fill();
    g.beginPath(); g.arc(4, -4, 3.5, 0, Math.PI * 2); g.fillStyle = st('gold'); g.fill(); // sun
    // ring text (approximate arc lettering)
    g.fillStyle = st('dark'); g.font = 'bold 5px Arial, sans-serif';
    const arcText = (s, r, a0, a1, flip) => { for (let i = 0; i < s.length; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / s.length; g.save(); g.translate(Math.cos(a) * r, 2 + Math.sin(a) * r); g.rotate(a + (flip ? -Math.PI / 2 : Math.PI / 2)); g.fillText(s[i], 0, 0); g.restore(); } };
    arcText('PURDUE UNIVERSITY', 18.5, Math.PI * 0.95, Math.PI * 0.05, true); arcText('STATE OF INDIANA', 18.5, -Math.PI * 0.92, -Math.PI * 0.08, false);
  });
}
function usFlag(A, S, x, y, w, h, flip) { // canton towards the rear on both sides (as photographed)
  for (let i = 0; i < 13; i++) S.rect(i % 2 ? 'wht' : 'flagR', x - w / 2, y + h / 2 - ((i + 1) * h) / 13, x + w / 2, y + h / 2 - (i * h) / 13);
  S.rect('navy', x - w / 2, y + h / 2 - (7 * h) / 13, x - w / 2 + w * 0.4, y + h / 2);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) S.circle('wht', x - w / 2 + w * 0.04 + c * w * 0.08, y + h / 2 - h * 0.06 - r * h * 0.12, h * 0.018);
}
function wheelFace(A, R) { // PUPD Charger: black steel wheel, 5 oval slots, silver rim lip, large chrome/silver hubcap with 5 lugs (photo)
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2, r = R.w / 2;
  A.fill('steelw', (g) => g.rect(R.x, R.y, R.w, R.h));
  A.stroke('silver', r * 0.07, (g) => g.arc(cx, cy, r * 0.94, 0, Math.PI * 2)); // bright rim lip
  A.stroke('grey', r * 0.03, (g) => g.arc(cx, cy, r * 0.86, 0, Math.PI * 2));
  A.stroke('dark', r * 0.02, (g) => g.arc(cx, cy, r * 0.8, 0, Math.PI * 2));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; A.fill('dark', (g) => g.ellipse(cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66, r * 0.13, r * 0.075, a + Math.PI / 2, 0, Math.PI * 2)); }
  A.fill('silver', (g) => g.arc(cx, cy, r * 0.5, 0, Math.PI * 2)); // hubcap
  A.stroke('grey', r * 0.03, (g) => g.arc(cx, cy, r * 0.5, 0, Math.PI * 2));
  A.fill('chrome', (g) => g.arc(cx, cy, r * 0.36, 0, Math.PI * 2));
  A.fill('silver', (g) => g.arc(cx, cy, r * 0.14, 0, Math.PI * 2));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.6; A.fill('grey', (g) => g.arc(cx + Math.cos(a) * r * 0.25, cy + Math.sin(a) * r * 0.25, r * 0.04, 0, Math.PI * 2)); }
}

function paintCharger(A, V, reg) {
  const { L, H } = V;
  for (const flip of [false, true]) {
    const S = sidePainter(A, flip ? reg.left : reg.right, L, H, flip);
    S.rect('blk', 0, 0, L, H);
    // white doors + window surround (photo: rear door edge x 1.18, front door edge 3.50, roof rail white up to the roof)
    S.poly('wht', [[1.18, 0.275], [3.5, 0.275], [3.5, 0.97], [3.44, 1.04], [3.3, 1.12], [3.0, 1.4], [2.9, 1.46], [1.66, 1.46], [1.64, 1.42], [1.43, 1.29], [1.33, 1.13], [1.33, 1.035], [1.18, 1.035]]); // white follows the window trim (no strip on the C-pillar: it straddles the side/top projection seam)
    // glass
    const rw = [[1.36, 1.055], [2.165, 1.055], [2.165, 1.4], [1.66, 1.395], [1.46, 1.27], [1.36, 1.12]], fw = [[2.245, 1.055], [3.28, 1.055], [3.2, 1.13], [2.97, 1.385], [2.245, 1.41]];
    S.poly('blk', [[1.33, 1.035], [3.32, 1.035], [3.22, 1.15], [2.99, 1.41], [1.64, 1.42], [1.43, 1.29], [1.33, 1.13]]); // window trim
    S.poly('glass', rw); S.poly('glass', fw);
    S.clipDraw(rw, () => { for (let x = 1.3; x < 2.2; x += 0.028) S.line('mesh', 0.006, [[x, 1.0], [x + 0.2, 1.45]]); for (let x = 1.3; x < 2.4; x += 0.028) S.line('mesh', 0.006, [[x, 1.0], [x - 0.2, 1.45]]); });
    // shut lines, door bottom, handles
    for (const [x0, y1] of [[1.185, 1.0], [2.205, 1.035], [3.495, 0.97]]) S.line('shut', 0.006, [[x0, 0.29], [x0, y1]]);
    S.line('shut', 0.005, [[1.2, 0.3], [3.48, 0.3]]);
    for (const hx of [1.37, 2.47]) { S.rrect('shut', hx - 0.085, 0.89, hx + 0.085, 0.94, 0.02); S.rrect('wht', hx - 0.075, 0.895, hx + 0.075, 0.935, 0.016); S.line('shut', 0.004, [[hx - 0.06, 0.906], [hx + 0.06, 0.906]]); }
    // lettering
    S.text('blk', 'CAUTION K-9', 1.9, 0.965, 0.038, { w: 0.6, ls: 0.004 });
    S.text('blk', 'POLICE', 2.38, 0.705, 0.185, { w: 1.56, stroke: { key: 'gold', w: 0.022 } });
    S.text('blk', 'PURDUE UNIVERSITY', 2.4, 0.505, 0.064, { w: 1.48, ls: 0.035, font: 'Arial, "Helvetica Neue", sans-serif', weight: 700 });
    { const [X, Y] = S.P(3.335, 0.645); badge(A, X, Y, 0.42 * S.sy); }
    S.text('wht', '8', 3.62, 0.72, 0.1, { font: 'Arial, sans-serif', weight: 900 });
    usFlag(A, S, 3.62, 0.585, 0.14, 0.085, flip);
    S.text('wht', 'POLICE', 0.56, 0.965, 0.074, { w: 0.46 });
    S.text('wht', 'K-9', 0.56, 0.855, 0.072, { w: 0.22 });
    { const [X, Y] = S.P(1.03, 1.18); A.fill('gold', (g) => g.arc(X, Y, 0.035 * S.sy, 0, 7)); A.fill('silver', (g) => g.arc(X, Y, 0.026 * S.sy, 0, 7)); }
    // lamps wrapping onto the sides
    S.poly('tail', [[0, 0.86], [0.13, 0.87], [0.16, 1.0], [0.02, 1.02]]);
    S.poly('amber', [[4.93, 0.74], [5.07, 0.74], [5.07, 0.84], [4.95, 0.86]]);
    S.poly('head', [[4.78, 0.81], [5.0, 0.8], [5.07, 0.73], [4.9, 0.74]]);
    S.line('shut', 0.004, [[4.0, 0.98], [4.6, 0.93]]); // hood shut line
    // fuel door (right rear quarter) / side repeater
    if (!flip) S.circle('shut', 0.72, 0.88, 0.075), S.circle('blk', 0.72, 0.88, 0.07);
  }
  // top (plan): black with windshield + rear window glass
  const T = planePainter(A, reg.top, 0, L, -1, 1);
  T.rect('blk', 0, -1, L, 1);
  T.poly('glass', [[2.98, -0.6], [3.47, -0.79], [3.47, 0.79], [2.98, 0.6]]);
  T.poly('glass', [[0.82, -0.73], [1.5, -0.63], [1.5, 0.63], [0.82, 0.73]]);
  for (const s of [-1, 1]) T.poly('wht', [[1.72, s * 0.6], [2.92, s * 0.6], [2.92, s], [1.72, s]]); // white upper door frames curve over the roof rail (starts aft of the C-pillar's steep part, else a white sliver shows there)
  // front (a = -z, b = y)
  const F = planePainter(A, reg.front, -1, 1, 0, V.Hfr);
  F.rect('blk', -1, 0, 1, V.Hfr);
  for (const s of [-1, 1]) {
    F.poly('head', [[s * 0.5, 0.795], [s * 0.86, 0.79], [s * 0.92, 0.72], [s * 0.56, 0.665]]);
    F.circle('lensC', s * 0.62, 0.73, 0.04); F.circle('chrome', s * 0.76, 0.75, 0.032);
    F.poly('amber', [[s * 0.9, 0.73], [s * 0.95, 0.73], [s * 0.95, 0.82], [s * 0.9, 0.8]]);
    F.circle('lensC', s * 0.7, 0.4, 0.035);
  }
  F.rrect('plastic', -0.43, 0.56, 0.43, 0.78, 0.05);
  F.clipDraw([[-0.42, 0.57], [0.42, 0.57], [0.42, 0.77], [-0.42, 0.77]], () => { for (let a = -0.42; a < 0.43; a += 0.03) F.line('mesh', 0.005, [[a, 0.56], [a, 0.78]]); for (let b = 0.57; b < 0.78; b += 0.03) F.line('mesh', 0.005, [[-0.43, b], [0.43, b]]); });
  F.line('blk', 0.03, [[-0.43, 0.67], [0.43, 0.67]]); F.line('blk', 0.03, [[0, 0.56], [0, 0.78]]); // crosshair
  F.rrect('plastic', -0.55, 0.29, 0.55, 0.46, 0.04);
  F.clipDraw([[-0.54, 0.3], [0.54, 0.3], [0.54, 0.45], [-0.54, 0.45]], () => { for (let a = -0.54; a < 0.55; a += 0.025) F.line('mesh', 0.004, [[a, 0.29], [a + 0.05, 0.46]]); });
  // rear
  const R = planePainter(A, reg.rear, -1, 1, 0, V.Hfr);
  R.rect('blk', -1, 0, 1, V.Hfr);
  R.rrect('dark', -0.88, 0.855, 0.88, 0.995, 0.03); R.rrect('tail', -0.86, 0.865, 0.86, 0.985, 0.025);
  for (let a = -0.83; a <= 0.83; a += 0.024) R.circle('tailLed', a, 0.925, 0.007);
  R.rect('lensC', -0.12, 0.88, 0.12, 0.97);
  R.rect('plate', -0.155, 0.56, 0.155, 0.715); R.text('navy', 'INDIANA', 0, 0.695, 0.016, { font: 'Arial', weight: 700 }); R.text('navy', 'PD 8', 0, 0.625, 0.06, { font: 'Arial', weight: 700 });
  R.rect('plastic', -0.9, 0.24, 0.9, 0.42); R.line('shut', 0.004, [[-0.7, 0.8], [0.7, 0.8]]);
  R.text('silver', 'POLICE', 0, 0.79, 0.022, { font: 'Arial', weight: 700, ls: 0.004 });
}

function paintFPIU(A, V, reg) {
  // current PUPD scheme (reference/hifi/props-police/pupd-site-tahoe-2023.jpg, purdue.edu/ehps/police): white body, black window surround and lower
  // cladding, gold-outlined black POLICE over PURDUE UNIVERSITY on the front door behind a gold badge, black/gold sweep on the rear door + quarter,
  // unit number by the B-pillar, red LED running-board strip
  const { L, H } = V;
  for (const flip of [false, true]) {
    const S = sidePainter(A, flip ? reg.left : reg.right, L, H, flip);
    S.rect('wht', 0, 0, L, H);
    const qw = [[0.42, 1.21], [1.22, 1.21], [1.22, 1.68], [0.62, 1.68], [0.47, 1.5]], rw = [[1.42, 1.21], [2.27, 1.21], [2.27, 1.7], [1.42, 1.7]], fw = [[2.35, 1.21], [3.28, 1.21], [3.18, 1.32], [2.92, 1.67], [2.35, 1.7]];
    S.poly('blk', [[0.38, 1.19], [3.32, 1.19], [3.2, 1.34], [2.94, 1.7], [0.6, 1.71], [0.43, 1.5]]);
    S.poly('glass', qw); S.poly('glass', rw); S.poly('glass', fw);
    // lower cladding between the arches + bumper corners, red LED running-board strip
    S.rect('blk', 0, 0, L, 0.42); S.rect('blk', 1.6, 0.42, 3.5, 0.46);
    S.rect('tail', 1.75, 0.405, 3.4, 0.418);
    for (const [x0, y0, y1] of [[1.33, 0.46, 1.19], [2.31, 0.46, 1.19], [3.415, 0.46, 1.1]]) S.line('shut', 0.006, [[x0, y0], [x0, y1]]);
    for (const hx of [1.56, 2.55]) { S.rrect('shut', hx - 0.085, 1.07, hx + 0.085, 1.12, 0.02); S.rrect('blk', hx - 0.075, 1.075, hx + 0.075, 1.115, 0.016); }
    // black/gold sweep: from the B-pillar back over the rear door and quarter, rising slightly, tapering to the tail lamp
    const sweep = [[2.3, 0.62], [2.3, 1.04], [1.2, 1.08], [0.18, 1.13], [0.18, 1.02], [1.2, 0.93], [1.9, 0.78]];
    S.poly('gold', sweep.map(([x, y], k) => [x + (k < 2 ? 0.02 : 0), y + (k === 1 || k === 2 || k === 3 ? 0.02 : -0.02)]));
    S.poly('blk', sweep);
    S.text('wht', 'POLICE', 0.95, 1.035, 0.05, { w: 0.42 });
    // front door: badge, POLICE / PURDUE UNIVERSITY, unit number
    { const [X, Y] = S.P(3.17, 0.8); badge(A, X, Y, 0.34 * S.sy); }
    S.text('blk', 'POLICE', 2.66, 0.84, 0.15, { w: 0.92, stroke: { key: 'gold', w: 0.02 } });
    S.text('blk', 'PURDUE UNIVERSITY', 2.7, 0.665, 0.045, { w: 0.84, ls: 0.02, font: 'Arial, "Helvetica Neue", sans-serif', weight: 700 });
    S.text('blk', '14', 2.47, 1.1, 0.055, { font: 'Arial, sans-serif', weight: 900 });
    S.poly('tail', [[0, 1.0], [0.16, 1.02], [0.14, 1.32], [0, 1.33]]);
    S.poly('amber', [[4.86, 0.83], [5.03, 0.84], [5.03, 0.93], [4.88, 0.93]]);
    S.poly('head', [[4.62, 0.98], [4.95, 0.96], [5.03, 0.88], [4.8, 0.9]]);
    S.line('shut', 0.004, [[3.5, 1.11], [4.7, 1.04]]);
  }
  const T = planePainter(A, reg.top, 0, L, -1, 1);
  T.rect('wht', 0, -1, L, 1);
  T.poly('glass', [[2.88, -0.74], [3.4, -0.86], [3.4, 0.86], [2.88, 0.74]]);
  T.rect('glass', 0.05, -0.7, 0.4, 0.7);
  for (const s of [-1, 1]) T.poly('blk', [[0.3, s * 0.86], [2.88, s * 0.82], [2.88, s], [0.3, s]]); // black roof rails over the door tops
  const F = planePainter(A, reg.front, -1, 1, 0, V.Hfr);
  F.rect('wht', -1, 0, 1, V.Hfr);
  F.rect('blk', -1, 0, 1, 0.42);
  for (const s of [-1, 1]) {
    F.poly('blk', [[s * 0.46, 0.99], [s * 0.9, 0.98], [s * 0.95, 0.85], [s * 0.52, 0.82]]);
    F.poly('head', [[s * 0.48, 0.97], [s * 0.88, 0.96], [s * 0.93, 0.87], [s * 0.55, 0.84]]);
    F.circle('lensC', s * 0.62, 0.9, 0.035); F.circle('lensB', s * 0.76, 0.91, 0.03);
    F.circle('lensC', s * 0.72, 0.5, 0.04);
  }
  F.poly('plastic', [[-0.47, 0.96], [0.47, 0.96], [0.42, 0.66], [-0.42, 0.66]]);
  F.clipDraw([[-0.46, 0.95], [0.46, 0.95], [0.41, 0.67], [-0.41, 0.67]], () => { for (let b = 0.66; b < 0.97; b += 0.035) for (let a = -0.5 + ((b * 100) % 2 ? 0.02 : 0); a < 0.5; a += 0.04) F.rrect('mesh', a, b, a + 0.03, b + 0.024, 0.006); });
  F.rect('chrome', -0.47, 0.955, 0.47, 0.97); F.rect('chrome', -0.45, 0.8, 0.45, 0.815);
  F.rrect('plastic', -0.6, 0.38, 0.6, 0.56, 0.04); F.rect('grey', -0.4, 0.33, 0.4, 0.38);
  const R = planePainter(A, reg.rear, -1, 1, 0, V.Hfr);
  R.rect('wht', -1, 0, 1, V.Hfr);
  R.poly('blk', [[-0.78, 1.18], [0.78, 1.18], [0.7, 1.7], [-0.7, 1.7]]);
  R.poly('glass', [[-0.74, 1.22], [0.74, 1.22], [0.66, 1.66], [-0.66, 1.66]]);
  for (const s of [-1, 1]) R.poly('tail', [[s * 0.78, 1.0], [s * 0.94, 1.0], [s * 0.92, 1.34], [s * 0.76, 1.3]]);
  R.text('blk', 'POLICE', 0, 1.08, 0.075, { w: 0.6, stroke: { key: 'gold', w: 0.012 } });
  R.rect('plate', -0.155, 0.84, 0.155, 0.995); R.text('navy', 'INDIANA', 0, 0.975, 0.016, { font: 'Arial', weight: 700 }); R.text('navy', 'PD 14', 0, 0.905, 0.06, { font: 'Arial', weight: 700 });
  R.rect('blk', -1, 0, 1, 0.66); R.line('shut', 0.004, [[-0.8, 0.7], [0.8, 0.7]]);
  R.text('silver', 'POLICE INTERCEPTOR', 0, 0.75, 0.025, { font: 'Arial', weight: 700, ls: 0.004 });
}
// silver alloy (current PUPD units): 5 split spokes over a dark well, chrome cap
function alloyFace(A, R) {
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2, r = R.w / 2;
  A.fill('dark', (g) => g.rect(R.x, R.y, R.w, R.h));
  A.stroke('silver', r * 0.08, (g) => g.arc(cx, cy, r * 0.93, 0, 7));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + (i % 2 ? 0.08 : -0.08); A.fill('silver', (g) => { g.moveTo(cx + Math.cos(a - 0.09) * r * 0.3, cy + Math.sin(a - 0.09) * r * 0.3); g.lineTo(cx + Math.cos(a - 0.05) * r * 0.9, cy + Math.sin(a - 0.05) * r * 0.9); g.lineTo(cx + Math.cos(a + 0.05) * r * 0.9, cy + Math.sin(a + 0.05) * r * 0.9); g.lineTo(cx + Math.cos(a + 0.09) * r * 0.3, cy + Math.sin(a + 0.09) * r * 0.3); g.closePath(); }); }
  A.fill('silver', (g) => g.arc(cx, cy, r * 0.34, 0, 7)); A.fill('chrome', (g) => g.arc(cx, cy, r * 0.17, 0, 7));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; A.fill('grey', (g) => g.arc(cx + Math.cos(a) * r * 0.25, cy + Math.sin(a) * r * 0.25, r * 0.03, 0, 7)); }
}

// ONE shared 1536x1024 atlas for both cars (one material): each car owns a 768-px column = right + left side bands at ~151 px/m,
// a plan band, then front | rear; the Charger column's spare strip holds both wheel faces and the shared solid swatches.
function makeAtlas(units) {
  const A = new Atlas(1536, 1024, MATS);
  A.rect('blk', 0, 0, 1536, 1024);
  const regs = units.map((u, i) => {
    const V = u.V, x0 = i * 768, sh = Math.round(V.H * 768 / V.L), fh = i === 0 ? 300 : 1024 - (2 * sh + 110);
    const reg = { right: A.region(x0, 0, 768, sh), left: A.region(x0, sh, 768, sh), top: A.region(x0, 2 * sh, 768, 110) };
    reg.front = A.region(x0, 2 * sh + 110, 384, fh); reg.rear = A.region(x0 + 384, 2 * sh + 110, 384, fh);
    return reg;
  });
  const ys = 2 * regs[0].right.h + 110 + 300 + 8; // strip under the Charger front/rear
  units.forEach((u, i) => { regs[i].wheel = A.region(i * 144, ys, 136, 136); });
  A.swatches(SW, 300, ys, 22);
  units.forEach((u, i) => { u.paint(A, u.V, regs[i]); (u.face ?? wheelFace)(A, regs[i].wheel); });
  return { A, regs };
}

function buildVehicle(V, A, reg, P, lod) {
  const near = new Buf(lod.mat), far = new Buf(lod.mat), E = emitter(near, P.T), EF = emitter(far, P.T), sw = A.sw;
  const uv = {
    side: (x, y, right) => (right ? reg.right.uv(x / V.L, Math.min(1, y / V.H)) : reg.left.uv(1 - x / V.L, Math.min(1, y / V.H))),
    top: (x, z) => reg.top.uv(x / V.L, (1 - z) / 2), front: (z, y) => reg.front.uv((1 - z) / 2, Math.min(1, y / V.Hfr)), rear: (z, y) => reg.rear.uv((z + 1) / 2, Math.min(1, y / V.Hfr)),
  };
  loft(E, { L: V.L, prof: V.prof, xs: stations(V.L, 0.06, V.extra), Rf: V.Rf, Rr: V.Rr, uv, arc: 3 });
  loft(EF, { L: V.L, prof: V.prof, xs: stations(V.L, 0.42, [...V.extra.slice(0, 10), ...archStations(V.arches, 4)], [0.04, 0.12]), Rf: V.Rf, Rr: V.Rr, uv, arc: 1 });
  // wheels + arch liners
  for (const ax of [V.ra, V.fa]) for (const s of [1, -1]) {
    wheel(E, ax, V.wr0, s * V.track, s, { R: V.wr0, rim: V.rim, width: V.tyreW, seg: 30, face: reg.wheel, Rface: V.rim, rubber: sw.rubber, dark: sw.dark });
    wheelFar(EF, ax, V.wr0, s * V.track, s, V.wr0, V.tyreW, V.name === 'fpiu' ? sw.silver : sw.grey, sw.rubber);
    const n = 14, r = V.ar - 0.004;
    for (let i = 0; i < n; i++) {
      const a0 = -0.15 + ((Math.PI + 0.3) * i) / n, a1 = -0.15 + ((Math.PI + 0.3) * (i + 1)) / n, p = (a, z) => [ax + Math.cos(a) * r, V.wr0 + Math.sin(a) * r, z];
      const zo = s * (V.W - 0.01), zi = s * (V.track - V.tyreW - 0.08);
      E.tri(p(a0, zo), p(a1, zo), p(a1, zi), sw.plastic, sw.plastic, sw.plastic); E.tri(p(a0, zo), p(a1, zi), p(a0, zi), sw.plastic, sw.plastic, sw.plastic);
    }
  }
  return { near, far, E, EF };
}

export async function build(G, zone) {
  const group = new Group(); group.name = 'props-police';
  const solids = [], items = [];
  let tris = 0, trisFar = 0;
  // Oval Drive (way/5334872, one-way southbound along x ~ -69.4 here, residential half-width 3.6 m): parking lane at the west (right-hand) kerb
  const f = [0.2, 58.5]; // segment (-69.4,251.8) -> (-69.2,310.3)
  const units = [
    { V: CHARGER, paint: paintCharger, c: [-71.78, 258.0] },
    { V: FPIU, paint: paintFPIU, face: alloyFace, body: 'wht', c: [-71.8, 251.3] },
  ];
  const { A, regs } = makeAtlas(units), mat = A.material(), sw = A.sw;
  for (const [ui, u] of units.entries()) {
    const reg = regs[ui], V = u.V;
    const P = pose(u.c[0], u.c[1], f[0], f[1], V.L);
    const { near, far, E, EF } = buildVehicle(V, A, reg, P, { mat });
    const roof = V.roofY + 0.025;
    // lightbar (photo: centred x 2.17 on the Charger, ~1.2 m wide, 0.1 m tall) - red driver side, blue passenger side, clear centre
    const lx = V.name === 'charger' ? 2.17 : 2.05;
    for (const s of [-1, 1]) box(E, lx - 0.1, roof - 0.04, s * 0.5 - 0.03, lx + 0.1, roof + 0.005, s * 0.5 + 0.03, sw.plastic);
    box(E, lx - 0.15, roof, -0.62, lx + 0.15, roof + 0.035, 0.62, sw.plastic);
    box(E, lx - 0.14, roof + 0.035, -0.6, lx + 0.14, roof + 0.105, -0.12, sw.lensR);
    box(E, lx - 0.14, roof + 0.035, -0.12, lx + 0.14, roof + 0.105, 0.12, sw.lensC);
    box(E, lx - 0.14, roof + 0.035, 0.12, lx + 0.14, roof + 0.105, 0.6, sw.lensB);
    box(EF, lx - 0.15, roof, -0.62, lx + 0.15, roof + 0.1, 0.62, (k) => (k === 'r' || k === 't' ? sw.lensB : sw.lensR));
    // mirrors (body colour: black on the fender line) with glass on the rear face
    const mx = V.name === 'charger' ? 3.28 : 3.22, my = V.name === 'charger' ? 1.03 : 1.15;
    for (const s of [-1, 1]) {
      box(E, mx - 0.05, my, s * (V.W - 0.08), mx + 0.04, my + 0.04, s * (V.W + 0.04), sw.blk);
      box(E, mx - 0.07, my + 0.02, s * (V.W + 0.02), mx + 0.07, my + 0.15, s * (V.W + 0.2), (k) => (k === 'b' ? sw.glass : sw[u.body ?? 'blk']));
    }
    // push bar: two uprights + two cross tubes + rubber pads, mounted under the bumper
    const px = V.L + 0.12, top = V.name === 'charger' ? 0.9 : 1.02, bot = V.name === 'charger' ? 0.28 : 0.36;
    for (const s of [-1, 1]) {
      tube(E, [px, bot, s * 0.33], [px, top, s * 0.33], 0.025, sw.plastic, 8);
      box(E, px + 0.02, bot + 0.15, s * 0.33 - 0.035, px + 0.06, top - 0.04, s * 0.33 + 0.035, sw.rubber);
      tube(E, [px, bot + 0.05, s * 0.33], [V.L - 0.15, bot + 0.05, s * 0.33], 0.02, sw.plastic, 6);
      tube(E, [px, top, s * 0.33], [px - 0.08, top + 0.0, s * 0.33], 0.025, sw.plastic, 6);
      box(EF, px - 0.02, bot, s * 0.33 - 0.025, px + 0.03, top, s * 0.33 + 0.025, sw.plastic);
    }
    tube(E, [px, top - 0.02, -0.33], [px, top - 0.02, 0.33], 0.022, sw.plastic, 8);
    tube(E, [px, bot + 0.2, -0.33], [px, bot + 0.2, 0.33], 0.022, sw.plastic, 8);
    // antennas on the roof / trunk
    for (const [ax, az, h] of V.name === 'charger' ? [[1.75, 0.15, 0.16], [1.85, -0.2, 0.08], [0.35, 0.0, 0.3]] : [[1.2, 0.15, 0.16], [1.3, -0.2, 0.08]]) tube(E, [ax, V.prof(ax).yr + 0.02, az], [ax, V.prof(ax).yr + 0.02 + h, az], 0.004, sw.plastic, 4, false);
    // A-pillar spotlight (driver side) and exhaust tips
    const sx = V.name === 'charger' ? 3.18 : 3.08, sy = V.name === 'charger' ? 1.17 : 1.33;
    tube(E, [sx, sy, -(V.W - 0.12)], [sx, sy, -(V.W - 0.02)], 0.012, sw.chrome, 6);
    tube(E, [sx + 0.02, sy, -(V.W - 0.02)], [sx + 0.14, sy, -(V.W - 0.02)], 0.055, (0, sw.chrome), 10);
    box(E, sx + 0.135, sy - 0.045, -(V.W + 0.03), sx + 0.145, sy + 0.045, -(V.W - 0.07), sw.lensC);
    if (V.name === 'charger') for (const s of [-1, 1]) tube(E, [-0.03, 0.29, s * 0.55], [0.18, 0.29, s * 0.55], 0.04, sw.chrome, 10);
    // wipers (parked on the cowl)
    const wx = V.name === 'charger' ? 3.45 : 3.37, wy = V.prof(wx).yt + 0.05;
    tube(E, [wx, wy, -0.7], [wx - 0.03, wy + 0.015, -0.05], 0.008, sw.plastic, 4);
    tube(E, [wx, wy, 0.0], [wx - 0.03, wy + 0.015, 0.62], 0.008, sw.plastic, 4);
    if (V.name === 'fpiu') { // rear spoiler over the hatch glass
      box(E, 0.18, 1.72, -0.72, 0.42, 1.76, 0.72, sw.blk);
    }
    const mn = near.mesh(), mf = far.mesh(); mn.name = V.name; mf.name = V.name + '-far'; mf.visible = false;
    group.add(mn, mf); items.push({ near: mn, far: mf, x: u.c[0], z: u.c[1] });
    tris += near.tris; trisFar += far.tris;
    solids.push(P.foot(-0.02, V.L + 0.18, V.W + 0.02));
  }
  lodSwitch(group, items, 200);
  return { id: 'props-police', group, solids, stats: { tris, trisFar, vehicles: units.length, draws: units.length, atlas: '1536x1024 shared' }, update() {} };
}
