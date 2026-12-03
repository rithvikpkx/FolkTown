// Ross-Ade Stadium (1924; 2003 West Tower, 2023 south end zone) — alt/athletics hero.
// build(G, zone) -> { id, group, terrainAware, solids, floor, clear, replaces, footprints, view, stats }.
// Built in a local frame aligned with Rohrman Field: origin = field centre, x across the field (east), z along it (south),
// y = height above the playing surface (group.position.y = Y0, the field's terrain height).
// The bowl is ONE row table shared by 52 pieces round a faceted rounded rectangle (front wall a 33 x b 64 m, corner r 14 m):
// every piece draws treads, risers, bench planks, aisle steps, vomitory notches, a fascia / parapet at its rim and its
// underside soffit (open concourse where the hill is lower than the stands). The terrain under the stands is carved below
// the treads, the field is flattened. Physics: shooter = one prism per piece-row (steps <= 0.41 m, walkable);
// walk mode (walk.js ignores solid heights) = a floor(x, z) hook instead. Refs: reference/alt/ross-ade (Commons 2021 aerial
// by Lectrician2, purduesports.com facility photos). Footprints: OSM ways 614516704, 1193765873, 1122575972, 1095763307-315.
import { DoubleSide, Group, MeshStandardMaterial } from 'three';
import { Buf, inPoly, rng, std } from './lib/common.js';
import { canvasTex, lodPump, sumTris, tube } from './lib/g7-extras-kit.js';
import {
  beam, blockText, boxL, brickTex, concreteTex, fillRing, flat4, frame, glassTex, hex, mix, motionP, panelTex, prismL, qn, shade, wall,
} from './lib/alt-athletics-kit.js';
import data from './data/ross-ade.json';

const ID = 'ross-ade';
const F = frame(data.C, data.yaw);
const D2R = Math.PI / 180;
const WALK = typeof location !== 'undefined' && /[?&]walk=1/.test(location.search);

// ------------------------------------------------------------------ row table (shared by every piece)
const CA = 21, NMAX = 64;
const RH = [], RD = [];
{ let h = 0.8, d = 0; for (let k = 0; k < NMAX; k++) { if (k) h += Math.min(0.41, 0.33 + 0.0016 * k); d += k === CA ? 2.2 : 0.85; RH[k] = h; RD[k] = d; } }
const D0 = (k) => (k > 0 ? RD[k - 1] : 0);
const rowAt = (d) => { let lo = 0, hi = NMAX - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (RD[m] > d) hi = m; else lo = m + 1; } return lo; };
// stair profile through the tread back edges (soffit = prof - 1.0, terrain carve = prof - 0.8)
const PROF_K = [0, 6, 12, CA - 1, CA, 30, 40, 50, NMAX - 1];
const prof = (d) => {
  if (d <= 0) return 0;
  let a = [0, 0];
  for (const k of PROF_K) { const b = [RD[k], RH[k]]; if (d <= b[0]) return a[1] + ((b[1] - a[1]) * (d - a[0])) / (b[0] - a[0]); a = b; }
  return a[1] + (d - a[0]) * 0.45;
};
const TER_N = 44, TER = RH[TER_N - 1]; // west stands end at the Tower club terrace
const XT = -79.2; // Tower front face (local x)

// ------------------------------------------------------------------ pieces
const A = 33, B = 64, R0 = 14, OX = 19, OZ = 50;
const PIECES = [], GROUP = {};
function side(g, a0, a1, n, N) { const p = { g, A0: a0, A1: a1, n0: n, n1: n, N, corner: false }; return p; }
function corner(g, ox, oz, f0, f1, N) {
  const a0 = f0 * D2R, a1 = f1 * D2R, n0 = [Math.cos(a0), Math.sin(a0)], n1 = [Math.cos(a1), Math.sin(a1)];
  return { g, O: [ox, oz], a0, a1, n0, n1, A0: [ox + R0 * n0[0], oz + R0 * n0[1]], A1: [ox + R0 * n1[0], oz + R0 * n1[1]], N, corner: true };
}
{
  const add = (g, list) => { GROUP[g] = list; list.forEach((p, i) => { p.i = i; p.name = g + i; PIECES.push(p); }); };
  add('E', Array.from({ length: 10 }, (_, i) => side('E', [A, -50 + 10 * i], [A, -40 + 10 * i], [1, 0], 62)));
  add('SE', [60, 56, 50, 44, 36, 0].map((N, i) => corner('SE', OX, OZ, 15 * i, 15 * i + 15, N)));
  add('S', Array.from({ length: 4 }, (_, i) => side('S', [OX - 9.5 * i, B], [OX - 9.5 * (i + 1), B], [0, 1], 28)));
  add('SW', [0, 30, 34, 38, 41, 44].map((N, i) => corner('SW', -OX, OZ, 90 + 15 * i, 105 + 15 * i, N)));
  add('W', Array.from({ length: 10 }, (_, i) => side('W', [-A, 50 - 10 * i], [-A, 40 - 10 * i], [-1, 0], TER_N)));
  add('NW', [44, 50, 56, 56, 56, 56].map((N, i) => corner('NW', -OX, -OZ, 180 + 15 * i, 195 + 15 * i, N)));
  add('N', Array.from({ length: 4 }, (_, i) => side('N', [-OX + 9.5 * i, -B], [-OX + 9.5 * (i + 1), -B], [0, -1], 56)));
  add('NE', [56, 56, 58, 60, 62, 62].map((N, i) => corner('NE', OX, -OZ, 270 + 15 * i, 285 + 15 * i, N)));
  for (const p of PIECES) {
    p.P = (t, d) => [(p.A0[0] + d * p.n0[0]) * (1 - t) + (p.A1[0] + d * p.n1[0]) * t, (p.A0[1] + d * p.n0[1]) * (1 - t) + (p.A1[1] + d * p.n1[1]) * t];
    p.L = (d) => { const a = p.P(0, d), b = p.P(1, d); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
    const L0 = p.L(0); p.u = [(p.A1[0] - p.A0[0]) / L0, (p.A1[1] - p.A0[1]) / L0];
    p.nm = [(p.n0[0] + p.n1[0]) / 2, (p.n0[1] + p.n1[1]) / 2]; const l = Math.hypot(...p.nm); p.nm = [p.nm[0] / l, p.nm[1] / l];
    p.terrace = p.g === 'W';
    p.notches = [];
  }
  // vomitories (open notches through rows CA+1..CA+6 onto the cross aisle) and the Tiller Tunnel (NE corner, field level)
  const vom = (p) => p.notches.push({ hw: 1.8, k0: CA + 1, k1: CA + 6, fy: RH[CA], kind: 'vom' });
  [0, 2, 4, 6, 8].forEach((i) => vom(GROUP.E[i])); [2, 5, 8].forEach((i) => vom(GROUP.W[i]));
  [0, 3].forEach((i) => vom(GROUP.N[i])); [1, 4].forEach((i) => { vom(GROUP.NE[i]); vom(GROUP.NW[i]); });
  GROUP.NE[3].notches.push({ hw: 3.0, k0: 0, k1: 7, fy: 0, kind: 'tunnel' });
}
const FIELD_RING = PIECES.map((p) => p.A0);

/** local (x, z) -> { field } | { p, t, d } */
function locate(x, z) {
  let p, t, d;
  if (Math.abs(z) <= 50) {
    d = Math.abs(x) - A; if (d < 0) return { field: true };
    if (x > 0) { const i = Math.min(9, Math.max(0, Math.floor((z + 50) / 10))); p = GROUP.E[i]; t = (z + 50 - 10 * i) / 10; }
    else { const i = Math.min(9, Math.max(0, Math.floor((50 - z) / 10))); p = GROUP.W[i]; t = (50 - z - 10 * i) / 10; }
  } else if (Math.abs(x) <= OX) {
    d = Math.abs(z) - B; if (d < 0) return { field: true };
    if (z > 0) { const i = Math.min(3, Math.max(0, Math.floor((OX - x) / 9.5))); p = GROUP.S[i]; t = (OX - x - 9.5 * i) / 9.5; }
    else { const i = Math.min(3, Math.max(0, Math.floor((x + OX) / 9.5))); p = GROUP.N[i]; t = (x + OX - 9.5 * i) / 9.5; }
  } else {
    const sx = Math.sign(x), sz = Math.sign(z), g = sz > 0 ? (sx > 0 ? 'SE' : 'SW') : (sx > 0 ? 'NE' : 'NW');
    const ox = sx * OX, oz = sz * OZ; let f = Math.atan2(z - oz, x - ox); if (f < 0) f += Math.PI * 2;
    const base = { SE: 0, SW: 90, NW: 180, NE: 270 }[g] * D2R;
    const i = Math.min(5, Math.max(0, Math.floor((f - base) / (15 * D2R)))); p = GROUP[g][i];
    const m = (p.a0 + p.a1) / 2, half = (p.a1 - p.a0) / 2;
    d = ((x - ox) * Math.cos(m) + (z - oz) * Math.sin(m)) / Math.cos(half) - R0;
    if (d < 0) return { field: true };
    const q0 = p.P(0, d), q1 = p.P(1, d), ex = q1[0] - q0[0], ez = q1[1] - q0[1];
    t = ((x - q0[0]) * ex + (z - q0[1]) * ez) / (ex * ex + ez * ez);
  }
  return { p, t, d };
}
function notchAt(p, t, d, k) {
  for (const n of p.notches) if (k >= n.k0 && k <= n.k1 && Math.abs(t - 0.5) * p.L(d) < n.hw) return n;
  return null;
}
const TERRACE = [[XT, -59.2], [XT, 52.3], [-71.5, 52.3], [-A - RD[TER_N - 1], 50], [-A - RD[TER_N - 1], -50], [-70.5, -59.2]];

// ------------------------------------------------------------------ textures
const PX = 16;
function fieldTex() {
  return canvasTex(66 * PX, 128 * PX, (g, W, H) => {
    const X = (x) => (x + 33) * PX, Y = (z) => (z + 64) * PX, SL = 24.38, GL = 45.72, EL = 54.86, YD = 0.9144;
    g.fillStyle = '#356628'; g.fillRect(0, 0, W, H);
    for (let i = -14; i < 14; i++) { g.fillStyle = i % 2 ? '#326226' : '#3c6f2e'; g.fillRect(0, Y(i * 5 * YD), W, 5 * YD * PX + 1); }
    const R = rng(9); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '20,50,12' : '120,160,70'},0.08)`; g.fillRect(R() * W, R() * H, 2, 2); }
    // end zones: black with gold / white wordmarks, readable from the field
    g.fillStyle = '#121212'; g.fillRect(X(-SL), Y(-EL), 2 * SL * PX, (EL - GL) * PX); g.fillRect(X(-SL), Y(GL), 2 * SL * PX, (EL - GL) * PX);
    const wm = { fill: '#cfb991', strokes: [['#ffffff', 18], ['#121212', 8]], spacing: 6 };
    blockText(g, 'PURDUE', X(0), Y(-(GL + EL) / 2), 34 * PX, 5.6 * PX, wm);
    g.save(); g.translate(X(0), Y((GL + EL) / 2)); g.rotate(Math.PI); blockText(g, 'BOILERMAKERS', 0, 0, 40 * PX, 4.6 * PX, wm); g.restore();
    g.fillStyle = '#fff'; const line = (x0, z0, x1, z1) => g.fillRect(X(x0), Y(z0), (x1 - x0) * PX, (z1 - z0) * PX);
    // boundaries (6 ft white border outside the sidelines / end lines), goal lines, yard lines, hashes
    line(-SL - 1.83, -EL - 1.83, SL + 1.83, -EL); line(-SL - 1.83, EL, SL + 1.83, EL + 1.83);
    line(-SL - 1.83, -EL, -SL, EL); line(SL, -EL, SL + 1.83, EL);
    for (let i = 0; i <= 20; i++) { const z = -GL + i * 5 * YD, w = i === 0 || i === 20 ? 0.2 : 0.12; line(-SL, z - w / 2, SL, z + w / 2); }
    for (let yd = 1; yd < 100; yd++) {
      if (yd % 5 === 0) continue; const z = -GL + yd * YD;
      for (const x of [-SL + 0.1, SL - 0.71, -6.1 - 0.3, 6.1 - 0.3]) line(x, z - 0.05, x + 0.61, z + 0.05);
    }
    // coaching boxes / team areas (dashed yellow limit lines between the 25s)
    g.fillStyle = '#e8d24a'; for (const s of [-1, 1]) for (let z = -GL + 25 * YD; z < GL - 25 * YD; z += 1.2) g.fillRect(X(s * (SL + 1.83 + 1.83)) - 2, Y(z), 4, 0.6 * PX);
    // numbers (1.83 m tall, tops 8.23 m in from the sideline, bottoms toward the sideline) + arrows toward the near goal line
    g.fillStyle = '#fff';
    const num = ['10', '20', '30', '40', '50', '40', '30', '20', '10'];
    for (let j = 0; j < 9; j++) {
      const z = -GL + (j + 1) * 10 * YD;
      for (const s of [-1, 1]) {
        const xc = s * (SL - 7.315);
        g.save(); g.translate(X(xc), Y(z)); g.rotate(s > 0 ? -Math.PI / 2 : Math.PI / 2);
        g.font = `900 ${2.4 * PX}px "Arial Black", "Helvetica Neue", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        const [a, b] = num[j]; const sp = 1.25 * PX; g.fillText(a, -sp, 0); g.fillText(b, sp, 0);
        if (j !== 4) { const dir = (j < 4 ? -1 : 1) * (s > 0 ? -1 : 1); g.beginPath(); g.moveTo(dir * 2.55 * PX, -0.75 * PX); g.lineTo(dir * 3.35 * PX, -0.55 * PX); g.lineTo(dir * 2.55 * PX, -0.35 * PX); g.fill(); }
        g.restore();
      }
    }
    // midfield Motion P and B1G logos at the 25s
    g.save(); g.translate(X(0), Y(0)); g.rotate(Math.PI / 2); motionP(g, 0, 0, 9.2 * PX); g.restore();
    for (const s of [-1, 1]) {
      g.save(); g.translate(X(0), Y(s * (GL - 20 * YD))); g.rotate(Math.PI / 2);
      blockText(g, 'B1G', 0, 0, 6 * PX, 2.6 * PX, { fill: '#ffffff', strokes: [['#1a1a1a', 10]] }); g.restore();
    }
    // sideline "PURDUE" wordmarks in the team-area surround
    for (const s of [-1, 1]) {
      g.save(); g.translate(X(s * (SL + 5.6)), Y(0)); g.rotate(s > 0 ? -Math.PI / 2 : Math.PI / 2);
      blockText(g, 'BOILERMAKERS', 0, 0, 30 * PX, 2.0 * PX, { fill: '#cfb991', strokes: [['#121212', 8]] }); g.restore();
    }
  }, { repeat: false, aniso: 16 });
}
// alpha sign atlas 2048 x 1024; rects in px [x0, y0, x1, y1]
const SG = {
  rossade: [0, 0, 2048, 190], rohrman: [0, 200, 1024, 320], boiler: [1024, 200, 2048, 320], P: [0, 330, 290, 620],
  tiller: [300, 330, 1290, 620], purdueW: [1300, 330, 2048, 620], tunnel: [0, 630, 1000, 760], purdueG: [1010, 630, 2048, 760],
  puTower: [0, 770, 1024, 880], raTower: [1024, 770, 2048, 880], raWhite: [0, 890, 1100, 1010], gate: [1110, 890, 1500, 1010], tix: [1510, 890, 2048, 1010],
  Pdark: [0, 1020, 290, 1280], raStack: [300, 1020, 1000, 1280],
  gates: [0, 1, 2, 3, 4, 5].map((i) => [1010 + (i % 3) * 345, 1025 + (i >= 3 ? 130 : 0), 1350 + (i % 3) * 345, 1145 + (i >= 3 ? 130 : 0)]),
};
function signTex() {
  return canvasTex(2048, 1280, (g) => {
    g.clearRect(0, 0, 2048, 1280);
    const gold = { fill: '#cfb991', strokes: [], spacing: 4 };
    blockText(g, 'ROSS-ADE STADIUM', 1024, 95, 1960, 150, gold);
    blockText(g, 'ROHRMAN FIELD', 512, 260, 980, 96, gold);
    blockText(g, 'BOILERMAKERS', 1536, 260, 980, 96, { fill: '#f3f0e6', strokes: [['#1b1b1b', 10]] });
    motionP(g, 145, 475, 260);
    blockText(g, 'TILLER', 795, 475, 960, 250, { fill: '#cfb991', strokes: [['#111', 16]] });
    blockText(g, 'PURDUE', 1674, 475, 730, 250, { fill: '#f4f1e8', strokes: [['#c9b27e', 10]] });
    blockText(g, 'TUNNEL', 500, 695, 960, 110, { fill: '#ffffff', strokes: [['#111', 10]] });
    blockText(g, 'PURDUE', 1529, 695, 1000, 110, gold);
    // Tower top fascia wordmarks (dark italic caps on the white band, gold keyline)
    const ital = { fill: '#1d1d1f', strokes: [['#cfb991', 6]], spacing: 3, font: 'italic 900 100px "Arial Black", "Helvetica Neue", Impact, sans-serif' };
    blockText(g, 'PURDUE UNIVERSITY', 512, 825, 990, 92, ital);
    blockText(g, 'ROSS-ADE STADIUM', 1536, 825, 990, 92, ital);
    // exterior wordmark on the dark metal wall (silver caps), gate letters, ticket windows
    blockText(g, 'ROSS-ADE STADIUM', 550, 950, 1080, 100, { fill: '#e9eaec', strokes: [['#9aa0a6', 4]], spacing: 6 });
    g.fillStyle = '#cfb991'; g.fillRect(1110, 890, 390, 120); blockText(g, 'GATE', 1305, 950, 360, 96, { fill: '#111' });
    g.fillStyle = '#121212'; g.fillRect(1510, 890, 538, 120); blockText(g, 'TICKETS', 1779, 950, 500, 90, { fill: '#cfb991' });
    // west wall Motion P: charcoal fill, white keyline, light grey outer (purduesports p15); stacked silver wordmark
    motionP(g, 145, 1150, 200, { gold: '#2f3338', black: '#a3afbc', white: '#dcdcd6', ow: 22, bw: 12, key: '#15181b', kw: 3 });
    const sil = { fill: '#eceded', strokes: [['#8f959b', 4]], spacing: 8 };
    blockText(g, 'ROSS-ADE', 650, 1085, 660, 110, sil);
    blockText(g, 'STADIUM', 650, 1215, 600, 110, sil);
    // lettered gate signs (gold panel, black caps)
    SG.gates.forEach((r, i) => { g.fillStyle = '#cfb991'; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); g.fillStyle = '#111'; g.fillRect(r[0] + 6, r[1] + 6, r[2] - r[0] - 12, 6); blockText(g, 'GATE ' + 'ABCDEF'[i], (r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + 4, r[2] - r[0] - 40, 84, { fill: '#111', spacing: 4 }); });
  }, { repeat: false });
}
// emissive atlas: board screen, ribbon boards, LED strips
const SC = { board: [0, 0, 1600, 600], ribbon: [0, 610, 2048, 700], ledW: [0, 720, 200, 800], ledG: [220, 720, 420, 800] };
function screenTex() {
  return canvasTex(2048, 1024, (g) => {
    g.fillStyle = '#050505'; g.fillRect(0, 0, 2048, 1024);
    // video board: game-day graphic
    const gr = g.createLinearGradient(0, 0, 0, 600); gr.addColorStop(0, '#1d1a14'); gr.addColorStop(1, '#050505');
    g.fillStyle = gr; g.fillRect(0, 0, 1600, 600);
    g.fillStyle = '#cfb991'; g.fillRect(0, 0, 1600, 14); g.fillRect(0, 586, 1600, 14);
    motionP(g, 300, 300, 400);
    blockText(g, 'PURDUE', 1000, 230, 900, 230, { fill: '#cfb991', strokes: [['#ffffff', 6]] });
    blockText(g, 'BOILERMAKERS', 1000, 410, 900, 90, { fill: '#ffffff' });
    g.fillStyle = '#cfb991'; g.fillRect(560, 480, 880, 6);
    // ribbon
    g.fillStyle = '#0b0b0b'; g.fillRect(0, 610, 2048, 90);
    for (let i = 0; i < 4; i++) blockText(g, i % 2 ? 'BOILER UP' : 'PURDUE', 256 + i * 512, 655, 380, 62, { fill: i % 2 ? '#ffffff' : '#cfb991' });
    g.fillStyle = '#fff8e6'; g.fillRect(0, 720, 200, 80); g.fillStyle = '#e6c37a'; g.fillRect(220, 720, 200, 80);
  }, { repeat: false });
}
const uvR = (r, W = 2048, H = 1024) => [[r[0] / W, 1 - r[3] / H], [r[2] / W, 1 - r[3] / H], [r[2] / W, 1 - r[1] / H], [r[0] / W, 1 - r[1] / H]];
/** sign plane centred at (cx, cz) facing n ([x,z], toward the viewer), w wide, y0..y1; atlas rect r */
function sign(buf, cx, cz, n, w, y0, y1, r, off = 0.06, W, H) {
  const rt = [n[1], -n[0]], a = [cx - (rt[0] * w) / 2 + n[0] * off, cz - (rt[1] * w) / 2 + n[1] * off], b = [cx + (rt[0] * w) / 2 + n[0] * off, cz + (rt[1] * w) / 2 + n[1] * off];
  qn(buf, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [n[0], 0, n[1]], uvR(r, W, H ?? 1280));
}

// ------------------------------------------------------------------ build
export async function build(G = {}, zone = {}) {
  const T = G.terrain && !G.terrain.flat ? G.terrain : null;
  const W2 = (p) => F.w(p[0], p[1]);
  const pitchW = [[-24.4, -55], [24.4, -55], [24.4, 55], [-24.4, 55]].map(W2);
  const Y0 = T ? T.footprintBaseY(pitchW) : 0;
  const ter0 = (x, z) => { if (!T) return -0.6; const [X, Z] = F.w(x, z); return T.heightAt(X, Z) - Y0; };

  // ---- SE student gate stairs (OSM steps 1087563871 / 1087563876): twin straight flights between the Wooden Dr sidewalk
  // and the gate plaza (OSM 1087563885). Profile = flat segments [s0, s1, y] from the low end: landings + flights of <= 12 steps.
  const SE_W = 2.4;
  const SE_FL = [[[77.4, 105.7], [82.1, 83.0]], [[80.7, 106.5], [85.3, 83.9]]].map(([a, b]) => ({ a, b }));
  {
    const yA = (ter0(...SE_FL[0].a) + ter0(...SE_FL[1].a)) / 2, yB = (ter0(...SE_FL[0].b) + ter0(...SE_FL[1].b)) / 2;
    for (const f of SE_FL) {
      const lowA = yA <= yB, lo = lowA ? f.a : f.b, hi = lowA ? f.b : f.a, yLo = Math.min(yA, yB), yHi = Math.max(yA, yB);
      const L = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]), u = [(hi[0] - lo[0]) / L, (hi[1] - lo[1]) / L];
      const R = yHi - yLo, n = Math.max(2, Math.round(R / 0.155)), rise = R / n;
      let run = 0.36; if (n * run > L - 1) run = Math.max(0.26, (L - 1) / n);
      const nFl = Math.ceil(n / 12), land = Math.max(0, (L - n * run) / (nFl + 1)), segs = [];
      let s = 0, y = yLo, k = 0;
      for (let fl = 0; fl < nFl; fl++) {
        segs.push([s, s + land, y]); s += land;
        const m = Math.min(12, n - k); for (let i = 0; i < m; i++) { y += rise; segs.push([s, s + run, y]); s += run; k++; }
      }
      segs.push([s, L, yHi]);
      f.lo = lo; f.u = u; f.nrm = [-u[1], u[0]]; f.L = L; f.segs = segs; f.yLo = yLo; f.yHi = yHi;
      f.yAt = (sq) => { for (const g of segs) if (sq <= g[1]) return g[2]; return yHi; };
      f.P = (sq, t) => [lo[0] + u[0] * sq + f.nrm[0] * t, lo[1] + u[1] * sq + f.nrm[1] * t];
      f.loc = (x, z) => { const dx = x - lo[0], dz = z - lo[1]; return [dx * u[0] + dz * u[1], dx * f.nrm[0] + dz * f.nrm[1]]; };
    }
  }

  // ---- terrain: carve under the stands, flatten the field, open corners ramp out, Tiller Tunnel floor at field level
  if (T && T.heights) {
    const Hh = T.heights, { x0, z0, dx, dz, nx, nz } = T;
    // west apron: the DEM lumps along the Tower plinth (local x ~ -101) poked grass above the paved band; fit a straight
    // line h(z) to the ground 3..9 m out from the face and lay the strip planar, blending back to the DEM 12..20 m out
    const WA = { x: -101, z0: -60, z1: 66, a: 0, b: 0 };
    {
      let n = 0, sz = 0, sh = 0, szz = 0, szh = 0;
      for (let z = WA.z0 + 2; z <= WA.z1 - 2; z += 2) for (const e of [3, 6, 9]) {
        const h = ter0(WA.x - e, z); n++; sz += z; sh += h; szz += z * z; szh += z * h;
      }
      WA.b = (n * szh - sz * sh) / (n * szz - sz * sz); WA.a = (sh - WA.b * sz) / n;
    }
    const bb = [[-126, -128], [102, -128], [102, 108], [-126, 108]].map(W2);
    const xs = bb.map((p) => p[0]), zs = bb.map((p) => p[1]);
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - x0) / dx)), i1 = Math.min(nx - 1, Math.ceil((Math.max(...xs) - x0) / dx));
    const j0 = Math.max(0, Math.floor((Math.min(...zs) - z0) / dz)), j1 = Math.min(nz - 1, Math.ceil((Math.max(...zs) - z0) / dz));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const [lx, lz] = F.l(x0 + i * dx, z0 + j * dz);
      if (lx < -126 || lx > 102 || lz < -128 || lz > 108) continue;
      const k = j * nx + i;
      if (lx < -99 && lz > WA.z0 - 8 && lz < WA.z1 + 8) {
        const e = WA.x - lx, wz = Math.min(1, Math.max(0, Math.max(WA.z0 - lz, lz - WA.z1) / 8));
        const w = Math.max(wz, Math.min(1, Math.max(0, (e - 12) / 8))), hp = Y0 + WA.a + WA.b * lz;
        Hh[k] = hp * (1 - w) + Hh[k] * w;
        if (lx < -118) continue;
      } else if (lx < -118) continue;
      const L = locate(lx, lz);
      if (L.field) { Hh[k] = Y0; continue; }
      const { p, d, t } = L; let h = Hh[k];
      if (p.N === 0) { const w = Math.min(1, Math.max(0, (d - 2) / 26)); h = Y0 + (h - Y0) * w * w; }
      else if (d < RD[p.N - 1] + 1.5) {
        h = Math.min(h, Y0 + prof(Math.min(d, RD[p.N - 1])) - 0.8);
        if (d < 4) h = Math.min(h, Y0 - 0.1);
        for (const n of p.notches) if (n.kind === 'tunnel' && d < RD[n.k1] + 2 && Math.abs(t - 0.5) * p.L(d) < n.hw + 1.5) h = Y0 - 0.06;
      }
      if (inPoly(lx, lz, TERRACE)) h = Math.min(h, Y0 + TER - 0.8);
      for (const f of SE_FL) { // keep the ground under the gate stairs below the treads (2 m grid, bilinear: slope margin)
        const [sq, tq] = f.loc(lx, lz);
        if (sq > -1.5 && sq < f.L + 1.5 && Math.abs(tq) < SE_W / 2 + 2) h = Math.min(h, Y0 + f.yAt(Math.min(f.L, Math.max(0, sq - 2.2))) - 0.25);
      }
      Hh[k] = h;
    }
    // paved aprons inside the stadium outline but off the stands (the SW corner plaza south of the Tower, the open
    // south corners by the board, the strips behind the stands): the raw DEM lumps there read as a bumpy grey hill
    // (worse with vertical exaggeration), so relax them to a smooth membrane (Laplace, SOR) pinned to the
    // surrounding ground and the stand carve
    {
      const OUT = data.polys["way/614516704"], cells = [];
      for (let j = j0 + 1; j < j1; j++) for (let i = i0 + 1; i < i1; i++) {
        const [lx, lz] = F.l(x0 + i * dx, z0 + j * dz);
        if (!inPoly(lx, lz, OUT) || inPoly(lx, lz, TERRACE)) continue;
        if (lx < XT + 1 && Math.abs(lz) < 54) continue; // under the Tower
        const L = locate(lx, lz);
        if (L.field) continue;
        if (L.p.N > 0 && L.d < RD[L.p.N - 1] + 2.5) continue; // under a stand
        let st = false;
        for (const f of SE_FL) { const [sq, tq] = f.loc(lx, lz); if (sq > -4 && sq < f.L + 4 && Math.abs(tq) < SE_W / 2 + 4) st = true; }
        if (st) continue;
        cells.push(j * nx + i);
      }
      // the DEM grass mound just outside the SW corner (beside the corner plaza): relax the band <= 16 m outside the
      // outline south of the Tower with it, so the plaza runs out level instead of into a 4 m hump
      const segD = (x, z) => {
        let m = 1e9;
        for (let a = 0; a < OUT.length; a++) {
          const [ax, az] = OUT[a], [bx, bz] = OUT[(a + 1) % OUT.length], ex = bx - ax, ez = bz - az;
          const s = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
          m = Math.min(m, Math.hypot(x - ax - ex * s, z - az - ez * s));
        }
        return m;
      };
      const bm = [[-130, 50], [10, 50], [10, 128], [-130, 128]].map(W2), mx = bm.map((p) => p[0]), mz = bm.map((p) => p[1]);
      const mi0 = Math.max(1, Math.floor((Math.min(...mx) - x0) / dx)), mi1 = Math.min(nx - 2, Math.ceil((Math.max(...mx) - x0) / dx));
      const mj0 = Math.max(1, Math.floor((Math.min(...mz) - z0) / dz)), mj1 = Math.min(nz - 2, Math.ceil((Math.max(...mz) - z0) / dz));
      for (let j = mj0; j <= mj1; j++) for (let i = mi0; i <= mi1; i++) {
        const [lx, lz] = F.l(x0 + i * dx, z0 + j * dz);
        if (lz < 55 || lx > 0 || inPoly(lx, lz, OUT) || segD(lx, lz) > 16) continue;
        cells.push(j * nx + i);
      }
      for (let it = 0; it < 400; it++) for (const k of cells) {
        const v = (Hh[k - 1] + Hh[k + 1] + Hh[k - nx] + Hh[k + nx]) / 4;
        Hh[k] += 1.7 * (v - Hh[k]);
      }
    }
    T.flattenPoly(FIELD_RING.map(W2), Y0, 0.01); // clears the footprint cache
  }
  const ter = (x, z) => { if (!T) return -0.6; const [X, Z] = F.w(x, z); return T.heightAt(X, Z) - Y0; };

  // ---- materials
  const conc = concreteTex(3), M = {
    conc: std({ map: conc, vertexColors: true, roughness: 0.92 }),
    bench: std({ vertexColors: true, roughness: 0.5, metalness: 0.4 }),
    turf: new MeshStandardMaterial({ map: fieldTex(), roughness: 0.96 }),
    steel: std({ vertexColors: true, roughness: 0.55, metalness: 0.6 }),
    glass: std({ map: glassTex(3.0, 1, { tint: '#16212c', transom: 0.0, frame: '#5d666f' }), roughness: 0.1, metalness: 0.65, envMapIntensity: 1.1 }),
    panel: std({ map: panelTex('#e8e8e4', 1.5), vertexColors: true, roughness: 0.55, metalness: 0.15 }),
    brick: std({ map: brickTex(11, [146, 74, 54]), vertexColors: true, roughness: 0.9 }),
    sign: new MeshStandardMaterial({ map: signTex(), transparent: true, alphaTest: 0.4, roughness: 0.5, metalness: 0.2, side: DoubleSide, emissive: 0x2a2416, emissiveIntensity: 0.6 }),
  };
  const scr = screenTex();
  M.screen = new MeshStandardMaterial({ map: scr, emissiveMap: scr, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.4, side: DoubleSide });
  M.sign.map.anisotropy = 8;
  // tensile fabric: double sided with a self-lit floor so the underside reads bright white (translucent membrane) from the plaza
  M.tent = new MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.8, side: DoubleSide, emissive: 0x77746c, emissiveIntensity: 1.0 });
  const NB = {}; for (const k of ['conc', 'bench', 'steel', 'panel', 'brick']) NB[k] = new Buf(M[k], true);
  for (const k of ['turf', 'glass', 'sign', 'screen', 'tent']) NB[k] = new Buf(M[k]);
  const FB = { conc: new Buf(M.conc, true), turf: new Buf(M.turf), glass: new Buf(M.glass), screen: new Buf(M.screen), panel: new Buf(M.panel, true) };
  const c = {
    tread: hex('#98948c'), riser: hex('#75726c'), aisle: hex('#c9c5bb'), wallF: hex('#262626'), fascia: hex('#171717'), soffit: hex('#c2beb4'),
    steel: hex('#34373a'), steelL: hex('#8d9196'), alu: hex('#aeb3b8'), tan: hex('#c7a659'), white: hex('#ecebe6'), white2: hex('#dedcd5'),
    seat: hex('#232325'), dark: hex('#0d0d0e'), roof: hex('#e9e7e1'), brick: hex('#ffffff'), brick2: hex('#94503d'), yellow: hex('#f2cc1a'),
    tunnel: hex('#7b7f84'), conc2: hex('#bdb9b0'), pave: hex('#b5b0a6'), metal: hex('#55595e'), metalD: hex('#3b3e42'),
  };
  const solids = [];
  const wpoly = (ring) => ring.map(W2);
  const P3 = (p, t, d, y) => { const q = p.P(t, d); return [q[0], y, q[1]]; };
  const up = [0, 1, 0];

  // ---- field
  const fuv = (x, z) => [(x + 33) / 66, 1 - (z + 64) / 128];
  fillRing(NB.turf, FIELD_RING, 0.03, undefined, false, 1, fuv);
  fillRing(FB.turf, FIELD_RING, 0.03, undefined, false, 1, fuv);
  // goal posts (yellow, gooseneck on the end line)
  for (const s of [-1, 1]) {
    const ze = s * 54.86, zb = s * (54.86 + 1.8);
    tube(NB.steel, [0, 0, zb], [0, 3.05, zb], 0.17, 8, false, c.yellow);
    tube(NB.steel, [0, 3.05, zb], [0, 3.05, ze], 0.15, 6, false, c.yellow);
    tube(NB.steel, [-2.82, 3.05, ze], [2.82, 3.05, ze], 0.11, 6, false, c.yellow);
    for (const x of [-2.82, 2.82]) tube(NB.steel, [x, 3.05, ze], [x, 12.2, ze], 0.08, 6, false, c.yellow);
  }

  // ---- bowl
  // gold chairbacks between the 20s on both sidelines (lower bowl; west to the terrace), aluminium benches elsewhere,
  // each section a slightly different weathered tone so the bowl reads in sections
  const benchCol = (p, k) => {
    if ((p.g === 'W' && p.i >= 2 && p.i <= 7 && k > 1 && k < 40) || (p.g === 'E' && p.i >= 2 && p.i <= 7 && k > 1 && k < CA)) return c.tan;
    if (k > 1 && k < CA && ((p.g !== 'E' && p.g !== 'W' && (p.i + (p.corner ? 1 : 0)) % 2 === 0) || ((p.g === 'E' || p.g === 'W') && (p.i < 2 || p.i > 7)))) return c.seat;
    return shade(c.alu, 1 - 0.045 * ((p.i * 2 + p.g.length) % 3) - (k > CA ? 0.03 : 0));
  };
  for (let pi = 0; pi < PIECES.length; pi++) {
    const p = PIECES[pi], N = p.N; if (!N) continue;
    const prev = PIECES[(pi + PIECES.length - 1) % PIECES.length], next = PIECES[(pi + 1) % PIECES.length];
    const wantU0 = [-p.u[0], 0, -p.u[1]], wantU1 = [p.u[0], 0, p.u[1]], inward = [-p.nm[0], 0, -p.nm[1]];
    for (let k = 0; k < N; k++) {
      const d0 = D0(k), d1 = RD[k], h = RH[k], hp = k ? RH[k - 1] : -0.3, dm = (d0 + d1) / 2, Lm = p.L(dm);
      // segments of t minus notches
      let segs = [[0, 1, 'a', 'a']];
      for (const n of p.notches) if (k >= n.k0 && k <= n.k1) {
        const hw = n.hw / Lm, out = [];
        for (const s of segs) { if (s[0] < 0.5 - hw) out.push([s[0], 0.5 - hw, s[2], 'n']); if (s[1] > 0.5 + hw) out.push([0.5 + hw, s[1], 'n', s[3]]); }
        segs = out;
      }
      for (const [ta, tb, ea, eb] of segs) {
        qn(NB.conc, P3(p, ta, d0, h), P3(p, tb, d0, h), P3(p, tb, d1, h), P3(p, ta, d1, h), up, undefined, k === CA ? c.conc2 : c.tread);
        qn(NB.conc, P3(p, ta, d0, hp), P3(p, tb, d0, hp), P3(p, tb, d0, h), P3(p, ta, d0, h), inward, undefined, k ? c.riser : c.wallF);
        // bench plank (aisles at piece ends 0.6 m, notch edges 0.15 m)
        if (k !== CA && k > 0) {
          const ba = ta + (ea === 'a' ? 0.62 : 0.15) / Lm, bb = tb - (eb === 'a' ? 0.62 : 0.15) / Lm;
          if (bb > ba) {
            const y = h + 0.42, col = benchCol(p, k);
            qn(NB.bench, P3(p, ba, d0 + 0.38, y), P3(p, bb, d0 + 0.38, y), P3(p, bb, d0 + 0.74, y), P3(p, ba, d0 + 0.74, y), up, undefined, col);
            qn(NB.bench, P3(p, ba, d0 + 0.38, y - 0.12), P3(p, bb, d0 + 0.38, y - 0.12), P3(p, bb, d0 + 0.38, y), P3(p, ba, d0 + 0.38, y), inward, undefined, shade(col, 0.75));
            if (col === c.tan || col === c.seat) qn(NB.bench, P3(p, ba, d0 + 0.8, y + 0.02), P3(p, bb, d0 + 0.8, y + 0.02), P3(p, bb, d0 + 0.82, y + 0.42), P3(p, ba, d0 + 0.82, y + 0.42), inward, undefined, shade(col, 0.9));
          }
        }
        // aisle half-step (back half of the tread below, at mid height) at piece ends
        if (k > 0) for (const [e, t0, t1, want] of [[ea, ta, ta + 0.6 / Lm, wantU1], [eb, tb - 0.6 / Lm, tb, wantU0]]) {
          if (e !== 'a') continue;
          const ym = (hp + h) / 2, da = d0 - 0.42;
          qn(NB.conc, P3(p, t0, da, ym), P3(p, t1, da, ym), P3(p, t1, d0, ym), P3(p, t0, d0, ym), up, undefined, c.aisle);
          qn(NB.conc, P3(p, t0, da, ym + 0.006), P3(p, t1, da, ym + 0.006), P3(p, t1, da + 0.07, ym + 0.006), P3(p, t0, da + 0.07, ym + 0.006), up, undefined, c.yellow);
          qn(NB.conc, P3(p, t0, d0, h + 0.006), P3(p, t1, d0, h + 0.006), P3(p, t1, d0 + 0.07, h + 0.006), P3(p, t0, d0 + 0.07, h + 0.006), up, undefined, c.yellow);
          qn(NB.conc, P3(p, t0, da, hp), P3(p, t1, da, hp), P3(p, t1, da, ym), P3(p, t0, da, ym), inward, undefined, c.aisle);
          const te = want === wantU1 ? t1 : t0;
          qn(NB.conc, P3(p, te, da, hp), P3(p, te, d0, hp), P3(p, te, d0, ym), P3(p, te, da, ym), want, undefined, c.riser);
        }
        if (!WALK) solids.push({ poly: wpoly([p.P(ta, d0), p.P(tb, d0), p.P(tb, d1), p.P(ta, d1)]), baseY: Y0 + h - 1.2, topY: Y0 + h, noNav: true, noProxy: true });
      }
    }
    // black padded field wall (1.5 m) with a white cap, in front of the first row
    {
      const a0 = 0.6 / p.L(0), isTunnel = p.notches.some((n) => n.kind === 'tunnel');
      const spans = isTunnel ? [[a0, 0.5 - 3.4 / p.L(0)], [0.5 + 3.4 / p.L(0), 1 - a0]] : [[a0, 1 - a0]];
      for (const [ta, tb] of spans) {
        qn(NB.conc, P3(p, ta, -0.08, 0), P3(p, tb, -0.08, 0), P3(p, tb, -0.08, 1.5), P3(p, ta, -0.08, 1.5), inward, undefined, c.wallF);
        qn(NB.conc, P3(p, ta, -0.08, 1.5), P3(p, tb, -0.08, 1.5), P3(p, tb, 0.12, 1.5), P3(p, ta, 0.12, 1.5), up, undefined, c.white);
        solids.push({ poly: wpoly([p.P(ta, -0.1), p.P(tb, -0.1), p.P(tb, 0.12), p.P(ta, 0.12)]), topY: Y0 + 1.5, noProxy: true, noNav: true });
      }
    }
    // front aisle step blocks onto the field at both piece ends
    for (const [t0, t1] of [[0, 0.6 / p.L(0)], [1 - 0.6 / p.L(0), 1]]) {
      const isTunnel = p.notches.some((n) => n.kind === 'tunnel'); if (isTunnel && t0 > 0.3 && t1 < 0.7) continue;
      boxStrip(p, t0, t1, -0.5, 0, -0.1, 0.4, c.aisle);
      if (!WALK) solids.push({ poly: wpoly([p.P(t0, -0.5), p.P(t1, -0.5), p.P(t1, 0), p.P(t0, 0)]), baseY: Y0 + 0.31, topY: Y0 + 0.4, noNav: true, noProxy: true });
    }
    // notches: floors, side walls, dark mouths, tunnel portal
    for (const n of p.notches) {
      const dA = D0(n.k0), dB = RD[n.k1], L = p.L((dA + dB) / 2), hw = n.hw / L, t0 = 0.5 - hw, t1 = 0.5 + hw;
      const wallC = n.kind === 'tunnel' ? c.tunnel : c.riser;
      if (n.kind === 'vom') qn(NB.conc, P3(p, t0, dA, n.fy), P3(p, t1, dA, n.fy), P3(p, t1, dB, n.fy), P3(p, t0, dB, n.fy), up, undefined, c.conc2);
      else qn(NB.conc, P3(p, t0, -0.2, 0.02), P3(p, t1, -0.2, 0.02), P3(p, t1, dB + 0.1, 0.02), P3(p, t0, dB + 0.1, 0.02), up, undefined, c.conc2);
      for (let k = n.k0; k <= n.k1; k++) {
        const d0 = D0(k), d1 = RD[k];
        qn(NB.conc, P3(p, t0, d0, n.fy), P3(p, t0, d1, n.fy), P3(p, t0, d1, RH[k]), P3(p, t0, d0, RH[k]), wantU1, undefined, wallC);
        qn(NB.conc, P3(p, t1, d0, n.fy), P3(p, t1, d1, n.fy), P3(p, t1, d1, RH[k]), P3(p, t1, d0, RH[k]), wantU0, undefined, wallC);
      }
      qn(NB.conc, P3(p, t0, dB, n.fy), P3(p, t1, dB, n.fy), P3(p, t1, dB, RH[n.k1]), P3(p, t0, dB, RH[n.k1]), inward, undefined, c.dark);
      // safety rail along the vomitory sides
      if (n.kind === 'vom') for (const t of [t0, t1]) beam(NB.steel, P3(p, t, dA, RH[n.k0] + 0.95), P3(p, t, dB, RH[n.k1] + 0.95), 0.06, 0.06, c.steelL);
      const wpts = wpoly([p.P(t0, dB), p.P(t1, dB), p.P(t1, dB + 0.4), p.P(t0, dB + 0.4)]);
      solids.push({ poly: wpts, topY: Y0 + RH[n.k1 + 1], noProxy: true });
      if (n.kind === 'vom' && !WALK) solids.push({ poly: wpoly([p.P(t0, dA), p.P(t1, dA), p.P(t1, dB), p.P(t0, dB)]), baseY: Y0 + n.fy - 1.2, topY: Y0 + n.fy, noNav: true, noProxy: true });
      if (n.kind === 'tunnel') {
        // riveted grey portal frame + "TILLER / TUNNEL" over the mouth
        const ym = RH[n.k1], cx = p.P(0.5, dB), nI = [-p.nm[0], -p.nm[1]];
        for (const t of [t0 - 0.35 / L, t1 + 0.35 / L]) boxStrip(p, t - 0.3 / L, t + 0.3 / L, dB - 0.5, dB + 0.05, 0, ym + 3.2, c.tunnel);
        boxStrip(p, t0 - 0.65 / L, t1 + 0.65 / L, dB - 0.5, dB + 0.05, ym, ym + 3.2, c.tunnel);
        sign(NB.sign, cx[0] - p.nm[0] * 0.5, cx[1] - p.nm[1] * 0.5, nI, 7.2, ym + 1.05, ym + 3.0, SG.tiller);
        sign(NB.sign, cx[0] - p.nm[0] * 0.5, cx[1] - p.nm[1] * 0.5, nI, 4.6, ym + 0.25, ym + 0.95, SG.tunnel);
      }
    }
    // stepped end faces where the neighbour has fewer rows
    for (const [nb, te, want] of [[prev, 0, wantU0], [next, 1, wantU1]]) {
      for (let k = nb.N; k < N; k++) {
        const d0 = D0(k), d1 = RD[k], b0 = Math.min(ter(...p.P(te, d0)), prof(d0) - 1.0) - 0.4, b1 = Math.min(ter(...p.P(te, d1)), prof(d1) - 1.0) - 0.4;
        qn(NB.conc, P3(p, te, d0, b0), P3(p, te, d1, b1), P3(p, te, d1, RH[k]), P3(p, te, d0, RH[k]), want, undefined, c.riser);
      }
      if (nb.N < N) solids.push({ poly: wpoly([p.P(te, D0(nb.N)), p.P(te, RD[N - 1]), p.P(te + (te ? -1 : 1) * 0.3 / p.L(RD[N - 1]), RD[N - 1]), p.P(te + (te ? -1 : 1) * 0.3 / p.L(0), D0(nb.N))]), topY: Y0 + RH[N - 1] + 1.1, noProxy: true });
    }
    // rim: parapet / fascia / soffit / steel
    const dr = RD[N - 1], hr = RH[N - 1];
    if (p.terrace) {
      beam(NB.steel, P3(p, 0, dr - 0.1, hr + 1.0), P3(p, 1, dr - 0.1, hr + 1.0), 0.07, 0.07, c.steelL);
      for (const t of [0.25, 0.75]) beam(NB.steel, P3(p, t, dr - 0.1, hr), P3(p, t, dr - 0.1, hr + 1.0), 0.06, 0.06, c.steelL);
    } else {
      const top = hr + 1.1, fb = hr - 2.6;
      qn(NB.conc, P3(p, 0, dr, hr), P3(p, 1, dr, hr), P3(p, 1, dr, top), P3(p, 0, dr, top), inward, undefined, c.fascia);
      qn(NB.conc, P3(p, 0, dr, top), P3(p, 1, dr, top), P3(p, 1, dr + 0.4, top), P3(p, 0, dr + 0.4, top), up, undefined, c.fascia);
      qn(NB.conc, P3(p, 0, dr + 0.4, fb), P3(p, 1, dr + 0.4, fb), P3(p, 1, dr + 0.4, top), P3(p, 0, dr + 0.4, top), [p.nm[0], 0, p.nm[1]], undefined, c.fascia);
      qn(NB.conc, P3(p, 0, dr, fb), P3(p, 1, dr, fb), P3(p, 1, dr + 0.4, fb), P3(p, 0, dr + 0.4, fb), [0, -1, 0], undefined, c.fascia);
      // soffit (underside of the stands) from the rim down to the field
      qn(NB.conc, P3(p, 0, 2, prof(2) - 1.0), P3(p, 1, 2, prof(2) - 1.0), P3(p, 1, dr, fb), P3(p, 0, dr, fb), [0, -1, 0], undefined, c.soffit);
      // steel: columns at both piece ends (+ mid for long chords), raker beams under the soffit, cross bracing
      const Lr = p.L(dr), ts = Lr > 13 ? [0, 0.5] : [0];
      for (const t of ts) {
        const q = p.P(t, dr - 0.6), g0 = ter(q[0], q[1]);
        if (fb - g0 > 1.5) {
          beam(NB.steel, [q[0], g0 - 0.3, q[1]], [q[0], fb, q[1]], 0.55, 0.55, c.steel);
          const ds = Math.max(4, dr * 0.45); beam(NB.steel, P3(p, t, ds, prof(ds) - 1.25), P3(p, t, dr - 0.3, fb - 0.2), 0.45, 0.7, c.steel);
          const q2 = p.P(t, dr * 0.72), g2 = ter(q2[0], q2[1]), y2 = prof(dr * 0.72) - 1.3;
          if (y2 - g2 > 3) { beam(NB.steel, [q2[0], g2 - 0.3, q2[1]], [q2[0], y2, q2[1]], 0.4, 0.4, c.steel); beam(NB.steel, [q[0], g0 + 1, q[1]], [q2[0], y2 - 0.3, q2[1]], 0.18, 0.18, c.steel); }
        }
      }
      solids.push({ poly: wpoly([p.P(0, dr), p.P(1, dr), p.P(1, dr + 0.4), p.P(0, dr + 0.4)]), topY: Y0 + top });
    }
  }
  function boxStrip(p, t0, t1, da, db, y0, y1, col) {
    const a = [p.P(t0, da), p.P(t1, da), p.P(t1, db), p.P(t0, db)];
    qn(NB.conc, [a[0][0], y1, a[0][1]], [a[1][0], y1, a[1][1]], [a[2][0], y1, a[2][1]], [a[3][0], y1, a[3][1]], up, undefined, col);
    for (let i = 0; i < 4; i++) { const u = a[i], v = a[(i + 1) % 4], m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], ce = [(a[0][0] + a[2][0]) / 2, (a[0][1] + a[2][1]) / 2]; wall(NB.conc, u, v, y0, y1, [m[0] - ce[0], m[1] - ce[1]], 0.5, col); }
  }

  // ---- north fascia signage + inner ribbon boards
  {
    const n = [0, -1], dr = RD[55], hr = RH[55];
    sign(NB.sign, 0, -B - dr - 0.4, n, 30, hr - 1.95, hr + 0.75, SG.rossade);
    sign(NB.sign, 0, -B - dr - 0.4, n, 10.5, hr + 0.78, hr + 1.06, SG.rohrman, 0.07);
    for (const p of [GROUP.NE[2], GROUP.NW[3]]) { const q = p.P(0.5, RD[p.N - 1] + 0.4); sign(NB.sign, q[0], q[1], p.nm, 3.1, RH[p.N - 1] - 2.0, RH[p.N - 1] + 0.9, SG.P); }
    for (const p of [...GROUP.N, GROUP.NE[0], GROUP.NW[5], GROUP.S[1], GROUP.S[2]]) {
      const dr2 = RD[p.N - 1] - 0.03, hr2 = RH[p.N - 1], r = SC.ribbon, L = p.L(dr2), u0 = (p.i * 0.37) % 1;
      const uvs = [[u0 * 0.5, 1 - r[3] / 1024], [u0 * 0.5 + (L / 40) * 0.5, 1 - r[3] / 1024], [u0 * 0.5 + (L / 40) * 0.5, 1 - r[1] / 1024], [u0 * 0.5, 1 - r[1] / 1024]];
      qn(NB.screen, P3(p, 0, dr2, hr2 + 0.15), P3(p, 1, dr2, hr2 + 0.15), P3(p, 1, dr2, hr2 + 1.0), P3(p, 0, dr2, hr2 + 1.0), [-p.nm[0], 0, -p.nm[1]], uvs);
    }
  }

  // ---- west terrace (club concourse in front of the Tower)
  {
    fillRing(NB.conc, TERRACE, TER, c.conc2);
    for (const [a, b, n] of [[TERRACE[5], TERRACE[0], [0, -1]], [TERRACE[1], TERRACE[2], [0, 1]]]) {
      const ga = ter(...a), gb = ter(...b);
      qn(NB.conc, [a[0], Math.min(ga, gb) - 0.5, a[1]], [b[0], Math.min(ga, gb) - 0.5, b[1]], [b[0], TER, b[1]], [a[0], TER, a[1]], [n[0], 0, n[1]], undefined, c.riser);
    }
    if (!WALK) solids.push({ poly: wpoly(TERRACE), baseY: Y0 + TER - 1.2, topY: Y0 + TER, noNav: true, noProxy: true });
  }

  // ---- West Tower (2003): club, two suite levels, loge, press box, upper level; brick base on the west face
  const tw = buildTower(NB, FB, c, ter, TER);
  solids.push({ poly: wpoly(data.polys['way/1193765873']), topY: Y0 + tw.top });

  // ---- south video board + PURDUE letters
  {
    const zc = 103, w = 45.8, y0 = 14, y1 = 31.3, zf = zc - 0.75, zb = zc + 0.75;
    boxL(NB.steel, -w / 2 - 0.4, w / 2 + 0.4, y0 - 0.4, y1 + 0.4, zf, zb, c.steel, 0.5, { bottom: true });
    const r = SC.board, uv = uvR(r);
    qn(NB.screen, [w / 2, y0, zf - 0.02], [-w / 2, y0, zf - 0.02], [-w / 2, y1, zf - 0.02], [w / 2, y1, zf - 0.02], [0, 0, -1], uv);
    qn(FB.screen, [w / 2, y0, zf - 0.02], [-w / 2, y0, zf - 0.02], [-w / 2, y1, zf - 0.02], [w / 2, y1, zf - 0.02], [0, 0, -1], uv);
    sign(NB.sign, 0, zc, [0, -1], 21, y1 + 0.5, y1 + 4.6, SG.purdueW, 0.08);
    sign(NB.sign, 0, zc, [0, 1], 21, y1 + 0.5, y1 + 4.6, SG.purdueW, 0.08);
    beam(NB.steel, [-10.5, y1 + 0.4, zc], [10.5, y1 + 0.4, zc], 0.3, 0.3, c.steel);
    for (const x of [-13.5, 13.5]) {
      const g = ter(x, zc + 2.2); boxL(NB.steel, x - 1.1, x + 1.1, g - 0.5, y0 - 0.4, zc + 1.0, zc + 3.4, c.steel);
      solids.push({ poly: wpoly([[x - 1.1, zc + 1.0], [x + 1.1, zc + 1.0], [x + 1.1, zc + 3.4], [x - 1.1, zc + 3.4]]), topY: Y0 + y1 });
      boxL(FB.conc, x - 1.1, x + 1.1, g - 0.5, y0, zc + 1.0, zc + 3.4, c.steel, 0.5);
    }
    const gm = ter(0, zc + 2.2);
    for (let i = 0; i < 4; i++) { const x0 = -13.5 + i * 6.75, x1 = x0 + 6.75; beam(NB.steel, [x0, gm + 1, zc + 2.2], [x1, y0 - 0.6, zc + 2.2], 0.25, 0.25, c.steel); beam(NB.steel, [x1, gm + 1, zc + 2.2], [x0, y0 - 0.6, zc + 2.2], 0.25, 0.25, c.steel); }
    beam(NB.steel, [-13.5, y0 - 0.6, zc + 2.2], [13.5, y0 - 0.6, zc + 2.2], 0.4, 0.4, c.steel);
    // board back: panel ribs and three service catwalks with rails
    for (let x = -w / 2 + 1.15; x < w / 2; x += 2.3) beam(NB.steel, [x, y0 - 0.3, zb + 0.06], [x, y1 + 0.3, zb + 0.06], 0.12, 0.12, shade(c.steel, 0.8));
    for (const yc of [y0 + 3.6, y0 + 8.6, y0 + 13.6]) {
      boxL(NB.steel, -w / 2, w / 2, yc - 0.12, yc, zb, zb + 1.0, shade(c.steel, 0.7));
      beam(NB.steel, [-w / 2, yc + 1.05, zb + 0.95], [w / 2, yc + 1.05, zb + 0.95], 0.05, 0.05, c.steel);
      for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 12) beam(NB.steel, [x, yc, zb + 0.95], [x, yc + 1.05, zb + 0.95], 0.04, 0.04, c.steel);
    }
    boxL(FB.conc, -w / 2, w / 2, y0, y1, zf, zb, c.steel);
  }

  // ---- east light columns + continuous light bar, corner masts
  {
    const xb = 88.6, xt = 86.6, yt = 48;
    for (let i = 0; i < 8; i++) {
      const z = -56 + 16 * i, g = ter(xb, z);
      taper(NB.steel, [xb, g - 0.5, z], [xt, yt, z], 0.7, 1.0, 0.5, 0.6, c.steel);
      taper(FB.conc, [xb, g - 0.5, z], [xt, yt, z], 0.7, 1.0, 0.5, 0.6, c.steel);
      solids.push({ poly: wpoly([[xb - 0.5, z - 0.6], [xb + 0.5, z - 0.6], [xb + 0.5, z + 0.6], [xb - 0.5, z + 0.6]]), topY: Y0 + yt, noProxy: false });
    }
    boxL(NB.steel, xt - 0.45, xt + 0.45, yt - 2.2, yt + 0.2, -60, 60, c.steel, 0.5, { bottom: true });
    // light lattice: a slim chord under the light bar and X bracing in the top bay only (fpc photo, p01)
    {
      const xa = (y) => xb + (xt - xb) * (y / yt);
      for (let i = 0; i < 7; i++) {
        const za_ = -56 + 16 * i, zb_ = za_ + 16;
        beam(NB.steel, [xa(yt - 9), yt - 9, za_], [xa(yt - 9), yt - 9, zb_], 0.24, 0.24, c.steel);
        const ya = yt - 9, yb = yt - 2.2;
        beam(NB.steel, [xa(ya), ya, za_], [xa(yb), yb, zb_], 0.15, 0.15, c.steel);
        beam(NB.steel, [xa(yb), yb, za_], [xa(ya), ya, zb_], 0.15, 0.15, c.steel);
      }
    }
    boxL(FB.conc, xt - 0.45, xt + 0.45, yt - 2.2, yt + 0.2, -60, 60, c.steel);
    const r = SC.ledW, uv = uvR(r);
    for (let z = -59; z < 59; z += 4) qn(NB.screen, [xt - 0.47, yt - 2.0, z], [xt - 0.47, yt - 2.0, z + 3.4], [xt - 0.47, yt - 0.4, z + 3.4], [xt - 0.47, yt - 0.4, z], [-1, 0, 0], uv);
    for (const [x, z] of [[73, -104], [-73, -104], [57, 95], [-57, 95]]) {
      const g = ter(x, z), yt2 = 45, to = [-x, -z], l = Math.hypot(...to), n = [to[0] / l, to[1] / l];
      taper(NB.steel, [x, g - 0.5, z], [x, yt2, z], 0.9, 0.9, 0.55, 0.55, c.steel);
      taper(FB.conc, [x, g - 0.5, z], [x, yt2, z], 0.9, 0.9, 0.55, 0.55, c.steel);
      const rt = [n[1], -n[0]], hw = 3.2, a = [x - rt[0] * hw, z - rt[1] * hw], b = [x + rt[0] * hw, z + rt[1] * hw];
      qn(NB.steel, [a[0], yt2 - 1.5, a[1]], [b[0], yt2 - 1.5, b[1]], [b[0], yt2 + 1.6, b[1]], [a[0], yt2 + 1.6, a[1]], [-n[0], 0, -n[1]], undefined, c.steel);
      qn(NB.screen, [a[0] + n[0] * 0.05, yt2 - 1.3, a[1] + n[1] * 0.05], [b[0] + n[0] * 0.05, yt2 - 1.3, b[1] + n[1] * 0.05], [b[0] + n[0] * 0.05, yt2 + 1.4, b[1] + n[1] * 0.05], [a[0] + n[0] * 0.05, yt2 + 1.4, a[1] + n[1] * 0.05], [n[0], 0, n[1]], uv);
      solids.push({ poly: wpoly([[x - 0.6, z - 0.6], [x + 0.6, z - 0.6], [x + 0.6, z + 0.6], [x - 0.6, z + 0.6]]), topY: Y0 + yt2 });
    }
  }

  // ---- concourse buildings (OSM 1095763307-315): brick, white membrane roofs, HVAC, door bays; gate canopies
  const BLD = [307, 308, 309, 310, 311, 312, 313, 314, 315].map((n) => 'way/1095763' + n);
  for (const id of BLD) {
    const ring = data.polys[id], hs = ring.map(([x, z]) => ter(x, z)), gmin = Math.min(...hs), gmed = hs.slice().sort((a, b) => a - b)[hs.length >> 1];
    const top = gmed + (id.endsWith('309') ? 6.2 : 5.2);
    prismL(NB.brick, ring, gmin - 0.4, top - 0.7, c.brick, 0.5, { top: false });
    prismL(NB.panel, ring, top - 0.7, top, c.white2, 0.5, { top: false });
    fillRing(NB.panel, ring, top - 0.15, c.roof, false, 0.25);
    prismL(FB.conc, ring, gmin - 0.4, top, c.brick2, 0.5);
    // HVAC units
    const R = rng(id.length * 31 + +id.slice(-3)), cx = ring.reduce((s, q) => s + q[0], 0) / ring.length, cz = ring.reduce((s, q) => s + q[1], 0) / ring.length;
    for (let i = 0; i < 3; i++) { const x = cx + (R() - 0.5) * 6, z = cz + (R() - 0.5) * 6; if (inPoly(x, z, ring)) boxL(NB.steel, x - 1.2, x + 1.2, top - 0.15, top + 1.1, z - 0.8, z + 0.8, c.steelL); }
    // dark door bays on the longest edge facing away from the field
    let best = 0, bi = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]) * (Math.hypot(...m) > Math.hypot(cx, cz) ? 1.4 : 0.6); if (L > best) { best = L; bi = i; } }
    const a = ring[bi], b = ring[(bi + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    let n = [u[1], -u[0]]; const m = [(a[0] + b[0]) / 2 + n[0] * 0.5, (a[1] + b[1]) / 2 + n[1] * 0.5]; if (inPoly(m[0], m[1], ring)) n = [-n[0], -n[1]];
    // gate front: door bank (dark glass doors in white frames) under a steel canopy, GATE / TICKETS signs above
    const nD = Math.max(1, Math.floor((L - 4) / 3.2)), s0 = (L - nD * 3.2) / 2, at = (s, o = 0.05) => [a[0] + u[0] * s + n[0] * o, a[1] + u[1] * s + n[1] * o];
    const gd = ter(...at(L / 2));
    for (let i = 0; i < nD; i++) {
      const p0 = at(s0 + i * 3.2 + 0.3), p1 = at(s0 + i * 3.2 + 2.9);
      wall(NB.steel, p0, p1, gd - 0.3, gd + 2.7, n, 0.5, c.white2);
      wall(NB.steel, at(s0 + i * 3.2 + 0.42, 0.07), at(s0 + i * 3.2 + 2.78, 0.07), gd, gd + 2.58, n, 0.5, c.dark);
    }
    const ca = at(s0 - 0.4, 0), cb = at(L - s0 + 0.4, 0), cc = [cb[0] + n[0] * 2.2, cb[1] + n[1] * 2.2], cd = [ca[0] + n[0] * 2.2, ca[1] + n[1] * 2.2];
    const yc = gd + 3.3;
    qn(NB.steel, [ca[0], yc, ca[1]], [cb[0], yc, cb[1]], [cc[0], yc, cc[1]], [cd[0], yc, cd[1]], up, undefined, c.steel);
    qn(NB.steel, [ca[0], yc - 0.01, ca[1]], [cb[0], yc - 0.01, cb[1]], [cc[0], yc - 0.01, cc[1]], [cd[0], yc - 0.01, cd[1]], [0, -1, 0], undefined, c.steelL);
    wall(NB.steel, cd, cc, yc - 0.35, yc + 0.05, n, 0.5, c.steel);
    const sm = at(L / 2, 0.12), gi = BLD.indexOf(id);
    sign(NB.sign, sm[0], sm[1], n, 3.4, yc + 0.35, yc + 1.4, gi % 3 === 1 ? SG.tix : SG.gates[(gi - Math.floor((gi + 1) / 3)) % 6], 0.04);
    // brick piers every ~6 m on every face (buttressed look of the concourse buildings), concrete caps
    for (let e = 0; e < ring.length; e++) {
      const A2 = ring[e], B2 = ring[(e + 1) % ring.length], Le = Math.hypot(B2[0] - A2[0], B2[1] - A2[1]); if (Le < 4) continue;
      const ue = [(B2[0] - A2[0]) / Le, (B2[1] - A2[1]) / Le]; let ne = [ue[1], -ue[0]];
      const me = [(A2[0] + B2[0]) / 2 + ne[0] * 0.5, (A2[1] + B2[1]) / 2 + ne[1] * 0.5]; if (inPoly(me[0], me[1], ring)) ne = [-ne[0], -ne[1]];
      const np = Math.max(2, Math.round(Le / 6) + 1);
      if (e !== bi) for (let j = 0; j < np - 1; j++) { // window rhythm between the piers: white frame, dark glass, concrete sill
        const s1 = 0.4 + ((Le - 0.8) * (j + 0.5)) / (np - 1), hw = Math.min(1.1, ((Le - 0.8) / (np - 1)) / 2 - 0.9); if (hw < 0.4) continue;
        const q = [A2[0] + ue[0] * s1, A2[1] + ue[1] * s1], gw = ter(...q);
        if (gw + 1.1 < gmin - 0.2 || gw + 2.9 > top - 1.0) continue;
        const P = (o, d) => [q[0] + ue[0] * o + ne[0] * d, q[1] + ue[1] * o + ne[1] * d];
        wall(NB.steel, P(-hw - 0.1, 0.03), P(hw + 0.1, 0.03), gw + 1.0, gw + 2.9, ne, 0.5, c.white2);
        wall(NB.steel, P(-hw, 0.05), P(hw, 0.05), gw + 1.1, gw + 2.8, ne, 0.5, c.dark);
        wall(NB.steel, P(-0.03, 0.06), P(0.03, 0.06), gw + 1.1, gw + 2.8, ne, 0.5, c.white2);
        wall(NB.panel, P(-hw - 0.15, 0.12), P(hw + 0.15, 0.12), gw + 0.88, gw + 1.0, ne, 0.5, c.conc2);
      }
      for (let j = 0; j < np; j++) {
        const sp = 0.4 + ((Le - 0.8) * j) / (np - 1);
        if (e === bi && sp > s0 - 0.6 && sp < L - s0 + 0.6 && j > 0 && j < np - 1) continue; // keep the door bank clear
        const q = [A2[0] + ue[0] * sp, A2[1] + ue[1] * sp], hw = 0.4, dp = 0.32, gq0 = ter(...q) - 0.3;
        const f0 = [q[0] - ue[0] * hw + ne[0] * dp, q[1] - ue[1] * hw + ne[1] * dp], f1 = [q[0] + ue[0] * hw + ne[0] * dp, q[1] + ue[1] * hw + ne[1] * dp];
        const b0 = [q[0] - ue[0] * hw, q[1] - ue[1] * hw], b1 = [q[0] + ue[0] * hw, q[1] + ue[1] * hw];
        wall(NB.brick, f0, f1, gq0, top - 0.7, ne, 0.5, c.brick);
        wall(NB.brick, b0, f0, gq0, top - 0.7, [-ue[0], -ue[1]], 0.5, c.brick);
        wall(NB.brick, f1, b1, gq0, top - 0.7, ue, 0.5, c.brick);
        qn(NB.panel, [b0[0], top - 0.7, b0[1]], [b1[0], top - 0.7, b1[1]], [f1[0], top - 0.7, f1[1]], [f0[0], top - 0.7, f0[1]], up, undefined, c.conc2);
      }
    }
    solids.push({ poly: wpoly(ring), topY: Y0 + top });
  }
  // north gate: white tensile canopies (as photo) + BOILERMAKERS sign
  {
    for (const x of [-30, -16, 16, 30]) {
      const z = -146, g = ter(x, z);
      // saddle membrane: arched across x, dipping toward the middle along z (anticlastic), hems sag between the masts
      const NI = 10, NJ = 4, r = 4.3, Pm = (i, j) => {
        const a = (i / NI) * Math.PI, v = j / NJ * 2 - 1;
        return [x - r * Math.cos(a), g + 4.4 + Math.sin(a) * 1.7 - (1 - v * v) * 0.45 * Math.sin(a) + v * v * 0.15, z + v * 3.3];
      };
      for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) qn(NB.tent, Pm(i, j), Pm(i + 1, j), Pm(i + 1, j + 1), Pm(i, j + 1), up, undefined);
      for (const sx of [-4, 4]) for (const sz of [-2.8, 2.8]) beam(NB.steel, [x + sx, g, z + sz], [x + sx, g + 4.6, z + sz], 0.18, 0.18, c.steelL);
    }
    // sign stands proud of the gate building face (that face bulges to z -142.6 mid-span and hid the middle letters)
    const g = ter(0, -143.4); sign(NB.sign, 0, -143.4, [0, -1], 16, g + 4.4, g + 5.9, SG.boiler);
    for (const sx of [-7.6, 7.6]) beam(NB.steel, [sx, g, -143.3], [sx, g + 6.0, -143.3], 0.14, 0.14, c.steelL);
  }
  // north gate forecourt: paved out to the street (zone area below), a security bollard row on the street edge,
  // pedestrian lamps and low concrete planters with clipped shrubs; cleared of trees (`clear`)
  const PLAZA_N = [[-70, -122.3], [-63.5, -134], [-56, -146], [-48, -167.3], [41.6, -167.3], [39.6, -157.7], [42.1, -156], [35.9, -139.4], [35, -136.5],
    [22.4, -141.2], [9, -142.6], [8.7, -141.3], [-0.4, -142.2], [-10.3, -141.3], [-11.8, -141.1], [-12, -142.8], [-23.2, -141.2], [-35.6, -136.8],
    [-34.8, -133.9], [-40.3, -132.1], [-43.5, -138.3], [-52, -134.3]];
  {
    for (let x = -43; x <= 37; x += 2.2) {
      if (Math.abs(x + 23) < 2.5 || Math.abs(x - 23) < 2.5) continue; // two open lanes for service carts
      const z = -158.2, g = ter(x, z);
      tube(NB.steel, [x, g - 0.2, z], [x, g + 0.95, z], 0.12, 8, true, c.metalD);
      tube(NB.steel, [x, g + 0.82, z], [x, g + 0.88, z], 0.125, 8, false, c.steelL);
    }
    for (const x of [-38, -8, 8, 30]) {
      const z = -154, g = ter(x, z);
      tube(NB.steel, [x, g - 0.2, z], [x, g + 5.6, z], 0.08, 8, false, c.metalD);
      boxL(NB.steel, x - 0.28, x + 0.28, g + 0.0, g + 0.5, z - 0.28, z + 0.28, c.metalD); // base
      boxL(NB.panel, x - 0.32, x + 0.32, g + 5.6, g + 5.85, z - 0.32, z + 0.32, c.white, 0.5, { bottom: true });
    }
    for (const x of [-30, -1, 16]) {
      const z = -151.5, g = ter(x, z), y0 = g - 0.3;
      boxL(NB.conc, x - 2.4, x + 2.4, y0, g + 0.55, z - 0.8, z + 0.8, c.conc2);
      const R = rng(Math.round(x * 7 + 300));
      for (let i = 0; i < 6; i++) { const cx = x - 2.0 + i * 0.8, h = 0.35 + R() * 0.2; boxL(NB.conc, cx - 0.42, cx + 0.42, g + 0.5, g + 0.55 + h, z - 0.6, z + 0.6, shade(hex('#4b6a33'), 0.85 + R() * 0.3)); }
      solids.push({ poly: wpoly([[x - 2.4, z - 0.8], [x + 2.4, z - 0.8], [x + 2.4, z + 0.8], [x - 2.4, z + 0.8]]), topY: Y0 + g + 0.55 });
    }
  }
  // SE student gate stairs: treads and risers as solid blocks, stepped cheek walls, steel handrails on posts
  const stairClear = [];
  for (const f of SE_FL) {
    const hw = SE_W / 2, quad = (s0, s1, t0, t1) => [f.P(s0, t0), f.P(s1, t0), f.P(s1, t1), f.P(s0, t1)];
    const blk = (s0, s1, t0, t1, y1, col) => {
      const q = quad(s0, s1, t0, t1), y0 = Math.min(...q.map((p) => ter(...p))) - 0.3;
      qn(NB.conc, [q[0][0], y1, q[0][1]], [q[1][0], y1, q[1][1]], [q[2][0], y1, q[2][1]], [q[3][0], y1, q[3][1]], up, undefined, col);
      const sides = [[q[0], q[3], [-f.u[0], -f.u[1]]], [q[1], q[2], f.u], [q[0], q[1], [-f.nrm[0], -f.nrm[1]]], [q[3], q[2], f.nrm]];
      for (const [a, b, n] of sides) wall(NB.conc, a, b, y0, y1, n, 0.5, col);
    };
    for (const [s0, s1, y] of f.segs) {
      if (s1 - s0 < 0.02) continue;
      blk(s0, s1, -hw, hw, y, c.conc2);
      blk(s0, s1, -hw - 0.3, -hw, y + 0.32, c.pave); blk(s0, s1, hw, hw + 0.3, y + 0.32, c.pave);
      solids.push({ poly: wpoly(quad(s0, s1, -hw - 0.3, hw + 0.3)), topY: Y0 + y, noProxy: true });
    }
    for (const t of [-hw + 0.12, hw - 0.12]) {
      let prev = null;
      for (const [s0, s1, y] of f.segs) {
        if (s1 - s0 < 0.02) continue;
        const sm = (s0 + s1) / 2, q = f.P(sm, t), p = [q[0], y + 0.95, q[1]];
        if (prev) tube(NB.steel, prev, p, 0.025, 6, false, c.steelL);
        prev = p;
      }
      for (let sq = 0.3; sq < f.L; sq += 3.2) { const q = f.P(sq, t), y = f.yAt(sq); tube(NB.steel, [q[0], y, q[1]], [q[0], y + 0.95, q[1]], 0.022, 6, false, c.steelL); }
    }
    stairClear.push(wpoly(quad(-1, f.L + 1, -hw - 1, hw + 1)));
  }

  // ---- ground masks: no grass on the field or stadium paving (zone.areas is read by ground.getMask after the hotspots)
  if (zone && Array.isArray(zone.areas) && !zone.areas.some((a) => a && a.src === ID)) {
    zone.areas.push({ kind: 'plaza', id: ID + '/outline', src: ID, poly: wpoly(data.polys['way/614516704']) });
    zone.areas.push({ kind: 'plaza', id: ID + '/plaza-n', src: ID, poly: wpoly(PLAZA_N) });
  }

  // ---- assemble
  const near = new Group(), far = new Group();
  for (const b of Object.values(NB)) if (b.tris) near.add(b.mesh());
  for (const b of Object.values(FB)) if (b.tris) { const m = b.mesh(); m.castShadow = false; far.add(m); }
  // far bowl: one sloped quad + rim per piece (built into FB.conc above? no: here)
  {
    const fb = new Buf(M.conc, true);
    for (const p of PIECES) {
      if (!p.N) continue; const dr = RD[p.N - 1], hr = RH[p.N - 1];
      qn(fb, P3(p, 0, 0, 0.8), P3(p, 1, 0, 0.8), P3(p, 1, dr, hr), P3(p, 0, dr, hr), up, undefined, p.g === 'E' || p.g === 'W' ? mix(c.alu, c.tan, 0.3) : c.alu);
      if (!p.terrace) qn(fb, P3(p, 0, dr, Math.min(ter(...p.P(0, dr)), hr - 2.6)), P3(p, 1, dr, Math.min(ter(...p.P(1, dr)), hr - 2.6)), P3(p, 1, dr, hr + 1.1), P3(p, 0, dr, hr + 1.1), [p.nm[0], 0, p.nm[1]], undefined, p.g[0] === 'N' ? c.fascia : c.soffit);
    }
    far.add(fb.mesh());
    FB.bowl = fb;
  }
  far.visible = false;
  const group = new Group(); group.name = ID;
  const inner = new Group(); inner.position.set(data.C[0], Y0, data.C[1]); inner.rotation.y = data.yaw;
  inner.add(near, far); group.add(inner);
  group.add(lodPump(near, far, data.C, 330));

  // ---- walk-mode floor: stepped rows, terrace, notch floors, field
  const floor = (X, Z) => {
    const [x, z] = F.l(X, Z);
    if (x < -112 || x > 100 || z < -125 || z > 105) return undefined;
    if (inPoly(x, z, TERRACE)) return Y0 + TER;
    const L = locate(x, z);
    if (L.field) return Y0 + 0.03;
    const { p, t, d } = L; if (!p.N) return undefined;
    const k = rowAt(d); if (k >= p.N) return undefined;
    const n = notchAt(p, t, d, k); if (n) return Y0 + n.fy;
    return Y0 + RH[k];
  };

  const outline = wpoly(data.polys['way/614516704']);
  const trisNear = sumTris(NB), trisFar = sumTris(FB);
  const [vx, vz] = F.w(0, -190);
  return {
    id: ID, group, terrainAware: true, solids, floor: WALK ? floor : undefined,
    clear: [outline, wpoly(PLAZA_N), ...stairClear], footprints: [outline],
    replaces: ['way/1193765873', 'way/1122575972', ...BLD],
    view: { x: vx, z: vz, yaw: Math.atan2(-(data.C[0] - vx), -(data.C[1] - vz)) },
    update() {},
    stats: { tris: trisNear, trisFar, draws: near.children.length, drawsFar: far.children.length, solids: solids.length, Y0, centre: data.C },
  };
}

/** tapered vertical-ish post from base centre a to top centre b; widths along local x (wx) and z (wz) */
function taper(buf, a, b, wx1, wx0, wz1, wz0, col) {
  const R = (p, wx, wz) => [[p[0] - wx / 2, p[1], p[2] - wz / 2], [p[0] + wx / 2, p[1], p[2] - wz / 2], [p[0] + wx / 2, p[1], p[2] + wz / 2], [p[0] - wx / 2, p[1], p[2] + wz / 2]];
  const lo = R(a, wx0, wz0), hi = R(b, wx1, wz1), ns = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; qn(buf, lo[i], lo[j], hi[j], hi[i], ns[i], undefined, col); }
  qn(buf, hi[0], hi[1], hi[2], hi[3], [0, 1, 0], undefined, col);
}

/** West Tower: front face at XT (facing +x, the field) from z -59.2 to 52.3, back at ~-100.7 */
function buildTower(NB, FB, c, ter, TER) {
  const z0 = -59.2, z1 = 52.3, za = -50, zb = 43.5, xb = -100.7, up = [0, 1, 0];
  const top = TER + 22.6, par = TER + 23.6;
  const gW = Math.min(ter(xb, -40), ter(xb, 0), ter(xb, 40)) - 0.6;
  const LV = [
    { y0: 0, y1: 4.4, set: 4.2, rows: 4 }, { y0: 4.4, y1: 8.0, set: 3.0, rows: 2 }, { y0: 8.0, y1: 11.6, set: 3.0, rows: 2 },
    { y0: 11.6, y1: 15.0, set: 1.6, rows: 0 }, { y0: 15.0, y1: 19.0, set: -1.2, rows: 0 }, { y0: 19.0, y1: 22.6, set: 0.6, rows: 0 },
  ];
  const gq = (buf, x, y0, y1, za_, zb_, n, bay = 3.0, k = 1) => qn(buf, [x, y0, za_], [x, y0, zb_], [x, y1, zb_], [x, y1, za_], [n, 0, 0], [[za_ / bay, 0], [zb_ / bay, 0], [zb_ / bay, k], [za_ / bay, k]]);
  for (const L of LV) {
    const Y0 = TER + L.y0, Y1 = TER + L.y1, xf = L.set < 0 ? XT - L.set : XT, xg = XT - Math.max(0, L.set), slab = Y0 + 0.55;
    // slab edge band
    qn(NB.panel, [xf, Y0, za], [xf, Y0, zb], [xf, slab, zb], [xf, slab, za], [1, 0, 0], undefined, c.white);
    qn(NB.panel, [xf, slab, za], [xf, slab, zb], [xg, slab, zb], [xg, slab, za], up, undefined, c.conc2);
    // glass wall (two mullion rhythms: wide on suites, narrow on press)
    gq(NB.glass, xg, slab, Y1, za, zb, 1, L.set < 0 ? 1.6 : 3.0);
    if (L.set > 0) {
      qn(NB.panel, [xf, Y1, za], [xf, Y1, zb], [xg, Y1, zb], [xg, Y1, za], [0, -1, 0], undefined, c.white2);
      // stepped seating on the balconies (dark chairbacks)
      for (let r = 0; r < L.rows; r++) {
        const xr = xf - 0.35 - r * 0.85, yf = slab + r * 0.38;
        if (r) qn(NB.conc, [xr + 0.85, yf - 0.38, za], [xr + 0.85, yf - 0.38, zb], [xr + 0.85, yf, zb], [xr + 0.85, yf, za], [1, 0, 0], undefined, c.riser);
        if (r) qn(NB.conc, [xr + 0.85, yf, za], [xr + 0.85, yf, zb], [xr - 0.85 * (r === L.rows - 1 ? 3 : 0), yf, zb], [xr - 0.85 * (r === L.rows - 1 ? 3 : 0), yf, za], up, undefined, c.conc2);
        qn(NB.bench, [xr, yf + 0.45, za + 0.6], [xr, yf + 0.45, zb - 0.6], [xr - 0.5, yf + 0.45, zb - 0.6], [xr - 0.5, yf + 0.45, za + 0.6], up, undefined, c.seat);
        qn(NB.bench, [xr, yf, za + 0.6], [xr, yf, zb - 0.6], [xr, yf + 0.45, zb - 0.6], [xr, yf + 0.45, za + 0.6], [1, 0, 0], undefined, c.seat);
        qn(NB.bench, [xr - 0.5, yf + 0.45, za + 0.6], [xr - 0.5, yf + 0.45, zb - 0.6], [xr - 0.6, yf + 1.0, zb - 0.6], [xr - 0.6, yf + 1.0, za + 0.6], [1, 0.3, 0], undefined, c.seat);
      }
      beam(NB.steel, [xf - 0.05, slab + 1.0, za], [xf - 0.05, slab + 1.0, zb], 0.06, 0.06, c.steelL);
      for (let z = za + 3; z < zb; z += 6) beam(NB.steel, [xf - 0.05, slab, z], [xf - 0.05, slab + 1.0, z], 0.05, 0.05, c.steelL);
    } else if (L.set < 0) {
      qn(NB.panel, [XT, Y0, za], [XT, Y0, zb], [xf, Y0, zb], [xf, Y0, za], [0, -1, 0], undefined, c.white2);
      qn(NB.panel, [XT, Y1, za], [XT, Y1, zb], [xf, Y1, zb], [xf, Y1, za], up, undefined, c.white);
    }
    gq(FB.glass, xg, slab, Y1, za, zb, 1);
  }
  // roof, parapet + LED strip
  qn(NB.panel, [XT, top, za], [XT, top, zb], [XT, par, zb], [XT, par, za], [1, 0, 0], undefined, c.white);
  qn(NB.screen, [XT + 0.03, top + 0.3, za], [XT + 0.03, top + 0.3, zb], [XT + 0.03, top + 0.7, zb], [XT + 0.03, top + 0.7, za], [1, 0, 0], uvR(SC.ledG));
  fillRing(NB.panel, [[XT, z0], [XT, z1], [xb, z1], [xb, z0]], top, c.roof, false, 0.25);
  for (const [x, z, w, d] of [[-88, -30, 6, 4], [-92, -5, 8, 6], [-87, 20, 5, 4]]) boxL(NB.steel, x - w / 2, x + w / 2, top, top + 2.2, z - d / 2, z + d / 2, c.steelL);
  // end stair cores: white, dark vertical slot (north + south faces and the field face)
  for (const [ca, cb, nz] of [[z0, za, -1], [zb, z1, 1]]) {
    boxL(NB.panel, XT - 0.0, XT + 0.6, TER - 0.2, par + 0.6, ca, cb, c.white, 0.5, { sides: 'nsew' });
    const zf = nz < 0 ? ca : cb, xs = XT - 4.5;
    // end faces: white stair core on the field side, the rest wraps the charcoal standing-seam metal of the street face
    qn(NB.panel, [XT, gW, zf], [xs - 2.5, gW, zf], [xs - 2.5, par, zf], [XT, par, zf], [0, 0, nz], undefined, c.white);
    qn(NB.panel, [xs - 2.5, gW, zf], [xb, gW, zf], [xb, par, zf], [xs - 2.5, par, zf], [0, 0, nz], undefined, c.metalD);
    for (let x = xs - 3.0; x > xb + 0.2; x -= 0.9) beam(NB.panel, [x, TER - 0.2, zf + nz * 0.04], [x, par - 0.1, zf + nz * 0.04], 0.08, 0.07, shade(c.metalD, 0.8));
    qn(NB.conc, [xs - 1.6, TER - 2, zf + nz * 0.04], [xs, TER - 2, zf + nz * 0.04], [xs, par - 0.6, zf + nz * 0.04], [xs - 1.6, par - 0.6, zf + nz * 0.04], [0, 0, nz], undefined, c.dark);
    // ribbon glass on the end faces
    for (const L of LV) { const ya = TER + L.y0 + 1.2, yb = TER + L.y1 - 0.5, zz = zf + nz * 0.05; qn(NB.glass, [xs - 2.5, ya, zz], [xb + 2, ya, zz], [xb + 2, yb, zz], [xs - 2.5, yb, zz], [0, 0, nz], [[0, 0], [5, 0], [5, 1], [0, 1]]); }
    // brick base on the end faces
    qn(NB.brick, [XT, gW, zf + nz * 0.03], [xb, gW, zf + nz * 0.03], [xb, TER - 0.2, zf + nz * 0.03], [XT, TER - 0.2, zf + nz * 0.03], [0, 0, nz], undefined, c.brick);
  }
  // west face: brick to the club level, light panels with ribbon windows above; the bump between z -13.2 and 6.9
  // west (street) face: brick base, charcoal standing-seam metal with deep glass ribbons; the centre bump is a solid
  // charcoal wall carrying the silver ROSS-ADE STADIUM wordmark over the Motion P (purduesports p15)
  // the whole street face is charcoal standing-seam metal down to a low brick plinth (purduesports p15); the suite
  // levels show as narrow recessed glass slots in the metal, not as pale bands
  // the plinth top follows the planar west apron (it climbs north along the street; steeper with vertical exaggeration)
  // so the brick always shows about 3 m above the paving instead of a fixed level buried at the high end
  const gN = ter(xb - 4, z0), gS = ter(xb - 4, z1);
  const gB = (z) => Math.min(TER - 0.2, Math.max(gW + 1.2, gN + ((z - z0) / (z1 - z0)) * (gS - gN) + 3.0));
  const wf = (x, za_, zb_, glass = true) => {
    const ba = gB(za_), bb = gB(zb_);
    qn(NB.brick, [x, gW, za_], [x, gW, zb_], [x, bb, zb_], [x, ba, za_], [-1, 0, 0], undefined, c.brick);
    qn(NB.brick, [x - 0.1, ba, za_], [x - 0.1, bb, zb_], [x - 0.1, bb + 0.3, zb_], [x - 0.1, ba + 0.3, za_], [-1, 0, 0], undefined, c.conc2); // cap
    qn(NB.panel, [x, ba, za_], [x, bb, zb_], [x, par, zb_], [x, par, za_], [-1, 0, 0], undefined, c.metalD);
    for (let z = za_ + 0.3; z < zb_ - 0.1; z += 0.9) beam(NB.panel, [x - 0.04, gB(z) + 0.3, z], [x - 0.04, par - 0.1, z], 0.07, 0.08, shade(c.metalD, 0.8)); // standing-seam ribs
    if (glass) for (const L of LV) {
      gq(NB.glass, x - 0.09, TER + L.y0 + 1.4, TER + L.y1 - 0.9, za_ + 3.0, zb_ - 3.0, -1, 1.6);
    }
  };
  wf(xb, z0, -13.2); wf(xb, 6.9, z1); wf(-105, -13.2, 6.9, false);
  sign(NB.sign, -105, -3.15, [-1, 0], 16.2, TER + 15.6, TER + 21.6, SG.raStack, 0.14);
  sign(NB.sign, -105, -3.15, [-1, 0], 14.5, TER + 1.6, TER + 14.6, SG.Pdark, 0.14);
  // field face top band with the two wordmarks (commons-ross-01)
  qn(NB.panel, [XT + 0.04, TER + 20.3, za], [XT + 0.04, TER + 20.3, zb], [XT + 0.04, top, zb], [XT + 0.04, top, za], [1, 0, 0], undefined, c.white);
  qn(FB.panel, [XT + 0.06, TER + 20.3, z0], [XT + 0.06, TER + 20.3, z1], [XT + 0.06, par, z1], [XT + 0.06, par, z0], [1, 0, 0], undefined, c.white);
  sign(NB.sign, XT, 22, [1, 0], 19, TER + 20.55, TER + 22.45, SG.puTower, 0.1);
  sign(NB.sign, XT, -26, [1, 0], 19, TER + 20.55, TER + 22.45, SG.raTower, 0.1);
  for (const [za_, nz] of [[-13.2, -1], [6.9, 1]]) {
    qn(NB.brick, [xb, gW, za_], [-105, gW, za_], [-105, gB(za_), za_], [xb, gB(za_), za_], [0, 0, nz], undefined, c.brick);
    qn(NB.panel, [xb, gB(za_), za_], [-105, gB(za_), za_], [-105, par, za_], [xb, par, za_], [0, 0, nz], undefined, c.metalD);
  }
  fillRing(NB.panel, [[xb, -13.2], [xb, 6.9], [-105, 6.9], [-105, -13.2]], par, c.roof);
  // far LOD tower
  boxL(FB.panel, xb, XT, gW, par, z0, z1, c.white2, 0.5, { top: false });
  fillRing(FB.panel, [[XT, z0], [XT, z1], [xb, z1], [xb, z0]], par, c.steelL, false, 0.25);
  qn(FB.panel, [xb - 0.05, gW, z1], [xb - 0.05, gW, z0], [xb - 0.05, gB(z0), z0], [xb - 0.05, gB(z1), z1], [-1, 0, 0], undefined, c.brick2);
  qn(FB.panel, [xb - 0.05, gB(z1), z1], [xb - 0.05, gB(z0), z0], [xb - 0.05, par, z0], [xb - 0.05, par, z1], [-1, 0, 0], undefined, c.metalD);
  boxL(FB.panel, -105, xb, gW, par, -13.2, 6.9, c.metalD, 0.5, { top: false });
  for (const [zf, nz] of [[z0, -1], [z1, 1]]) qn(FB.panel, [XT - 7, gW, zf + nz * 0.05], [xb, gW, zf + nz * 0.05], [xb, par, zf + nz * 0.05], [XT - 7, par, zf + nz * 0.05], [0, 0, nz], undefined, c.metalD);
  for (const L of LV) {
    gq(FB.glass, xb - 0.08, TER + L.y0 + 1.1, TER + L.y1 - 0.6, z0 + 2, z1 - 2, -1, 1.6);
    for (const [zf, nz] of [[z0, -1], [z1, 1]]) qn(FB.glass, [XT - 7, TER + L.y0 + 1.2, zf + nz * 0.08], [xb + 2, TER + L.y0 + 1.2, zf + nz * 0.08], [xb + 2, TER + L.y1 - 0.5, zf + nz * 0.08], [XT - 7, TER + L.y1 - 0.5, zf + nz * 0.08], [0, 0, nz], [[0, 0], [5, 0], [5, 1], [0, 1]]);
  }
  return { top: par };
}
