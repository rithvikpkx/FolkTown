// Honors College and Residences North (HCRN) interior: the north limestone portal lobby (cherry beam grid, limestone tile,
// reception desk, lounges, elevator core), the Collegiate Gothic Great Hall (brick piers between the 4 courtyard glass bays,
// 5 dark mahogany pilaster + curved bracket ribs, ring chandeliers, built-in bookcases, travertine floor, framed landscapes
// on the end walls, 42 tables / 168 slat-back chairs) and one residence corridor stub into the NW wing (closed dorm doors). References: reference/hifi-v2/interiors/honors/
// (honors-web-3.jpg dusk courtyard, honors-web-4.jpg Great Hall) and lobby-notes.md.
//
// Lazy (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy): plan() runs on a dry interior kit at load
// (colliders, light descriptors, interiorBoxes, navOpen) and on a mesh-only kit on first approach. It must stay
// deterministic. Frame: the honors module's own frame (world x/z, y 0 = the module base; the loader lifts both).
import { AddEquation, CustomBlending, DoubleSide, DstColorFactor, MeshBasicMaterial, MeshStandardMaterial, OneFactor } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { ashlarTex, textTex } from './g4-west-kit.js';
import { cv, ctex } from './g5-farwest-kit.js';
import { rng } from './common.js';

const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
const VEIL = { transparent: true, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: DstColorFactor, blendDst: OneFactor };
/** material map whose entries are only created when the mesh pass first asks for them (nothing at load) */
function lazyMats(defs) {
  const o = {}, c = {};
  for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) });
  return o;
}

// shared with honors.js (exterior openings that line up with the interior)
export const HONORS_INT = {
  N1: [-461.875, -459.625, 2.45],          // north portal doors: x0, x1, head (porch glass wall z 15.6)
  W1: [56.52, 58.48, 2.8],                 // Great Hall courtyard doors: z0, z1, head (bay 3 middle column, glass x -471.92)
  CD: [25.75, 27.75, 2.4],                 // lobby -> residence corridor opening in the bar's west wall: z0, z1, head
  PORTAL: [-463.05, -458.45, 3.88],        // hole in the north wall behind the portal porch: x0, x1, head
  // ground-floor windows that turn clear while the interior shows: the lobby's three outer walls + the Great Hall bays
  hero: (x, z) => (x > -472.3 && x < -449.9 && z > 16.1 && z < 38.5) || (x > -472.6 && x < -471.5 && z > 39.5 && z < 68.5),
};
const N1 = HONORS_INT.N1, W1 = HONORS_INT.W1;

const FY = 0.05, LH = 4.1, HH = 7.4, CH = 2.9, EB = 20.3, TOP = 30;
const X0 = -472.2, X1 = -450.0, LZ0 = 16.2, PZ = 38.6, HZ1 = 67.8;
const HX0 = -471.6, HX1 = -450.6;            // hall: brick pier faces (west), bookcase lining (east)
const CX0 = -486.0, CZ0 = 25.6, CZ1 = 27.9;  // corridor
const RIBS = [39.7, 47.0, 54.0, 61.0, 67.6];
const PIERS = [[38.75, 40.54], [46.46, 47.54], [53.46, 54.54], [60.46, 61.54], [67.46, 67.8]];
const CHZ = [43.35, 50.5, 57.5, 64.3];
const BK = 1 / 1.5;
const LI = 0.22, LZN = LZ0 + LI, LXW = X0 + LI, LXE = X1 - LI; // plaster linings 0.22 m inside the facade planes (glass at 0.18)
const SIGN = { font: 'bold 64px "Trajan Pro", Georgia, serif', color: '#d8c49a', spacing: 8, h: 96 };

// five campus landscapes in oils for the hall's end walls (3 x 2 cells of 512 x 352 drawing units), drawn in code at 2/3 scale
// (1024 x 470 canvas, 2.7 -> 1.3 MB) in three warm steps of 2 cells each (one pass was the module's ~10 ms build-slice spike):
// a() = cells 1-2, b() = cells 3-4, tex() = cells 5-6 + the texture (paints any cells the warm never reached)
function artPainter() {
  const c = cv(1024, 470), g = c.getContext('2d'), R = rng(404);
  g.scale(2 / 3, 2 / 3);
  let next = 0, tex = null;
  const P = [ // sky top, sky low, lawn, far lawn, brick, roof, tree
    ['#6f8fb8', '#e8d7b0', '#5e7a38', '#8a9a5a', '#8a4a34', '#4a3c38', '#2f4a26'],
    ['#3a4a78', '#e8a060', '#4a5a2c', '#6a6a3a', '#7a3e2c', '#3a302c', '#3a3a1e'],
    ['#8aa8c8', '#f0e6cc', '#6a8a3e', '#9aae64', '#94523a', '#504440', '#3e6a2e'],
    ['#9aa6b4', '#e6e2da', '#e8ecef', '#cfd6dc', '#7e4636', '#e6e8ea', '#4a4a44'],
    ['#7a98c0', '#f2d8a0', '#7a6a2a', '#a08a3a', '#8e4c36', '#463a36', '#a8521e'],
  ];
  const cells = (n) => { for (; next < n; next++) {
    const k = next;
    const ox = (k % 3) * 512, oy = Math.floor(k / 3) * 352, p = P[k % 5], H = 352, hz = oy + H * (0.5 + R() * 0.1);
    g.save(); g.beginPath(); g.rect(ox, oy, 512, H); g.clip();
    let gr = g.createLinearGradient(0, oy, 0, hz); gr.addColorStop(0, p[0]); gr.addColorStop(1, p[1]); g.fillStyle = gr; g.fillRect(ox, oy, 512, hz - oy);
    for (let i = 0; i < 7; i++) { g.globalAlpha = 0.25; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(ox + R() * 512, oy + 30 + R() * (hz - oy) * 0.5, 40 + R() * 70, 10 + R() * 14, 0, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // brick halls with gables and window rows along the horizon
    for (let x = ox - 20; x < ox + 512;) {
      const w = 70 + R() * 90, h = 50 + R() * 60, top = hz - h;
      g.fillStyle = p[4]; g.fillRect(x, top, w, h + 4);
      g.fillStyle = p[5]; g.beginPath(); g.moveTo(x - 4, top); g.lineTo(x + w / 2, top - 18 - R() * 22); g.lineTo(x + w + 4, top); g.fill();
      g.fillStyle = 'rgba(240,226,190,0.55)'; for (let yy = top + 10; yy < hz - 10; yy += 16) for (let xx = x + 8; xx < x + w - 8; xx += 13) g.fillRect(xx, yy, 6, 9);
      x += w + R() * 30;
    }
    gr = g.createLinearGradient(0, hz, 0, oy + H); gr.addColorStop(0, p[3]); gr.addColorStop(1, p[2]); g.fillStyle = gr; g.fillRect(ox, hz, 512, oy + H - hz);
    g.strokeStyle = 'rgba(225,210,180,0.8)'; g.lineWidth = 10; g.beginPath(); g.moveTo(ox + 256 + (R() - 0.5) * 200, oy + H); g.quadraticCurveTo(ox + 256, hz + 30, ox + 200 + R() * 120, hz + 2); g.stroke();
    for (let i = 0; i < 9; i++) { // trees: trunk + stippled crown
      const tx = ox + R() * 512, ty = hz + 6 + R() * 40, r = 18 + R() * 26;
      g.fillStyle = '#3a2a1e'; g.fillRect(tx - 2, ty - r * 0.6, 4, r * 0.9);
      for (let j = 0; j < 26; j++) { g.globalAlpha = 0.5 + R() * 0.4; g.fillStyle = j % 3 ? p[6] : p[3]; g.beginPath(); g.arc(tx + (R() - 0.5) * r * 1.4, ty - r * 0.9 + (R() - 0.5) * r * 1.1, 4 + R() * 7, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    for (let i = 0; i < 2500; i++) { g.globalAlpha = 0.07; g.fillStyle = R() < 0.5 ? '#000000' : '#ffffff'; g.fillRect(ox + R() * 512, oy + R() * H, 2 + R() * 6, 1 + R() * 2); }
    g.globalAlpha = 1; g.restore();
  } };
  return { a: () => cells(2), b: () => cells(4), tex: () => { if (!tex) { cells(6); tex = ctex(c); } return tex; } };
}

function* plan(K, live, wins) { // world: a generator (yields between rooms), so the mesh pass is built ~6 ms a frame
  const bx = (k, x0, y0, z0, x1, y1, z1) => K.box(K.buf(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
  const ceil = (k, x0, z0, x1, z1, y) => K.buf(k).q([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
  const C = (x0, z0, x1, z1, y0, y1, o) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);
  const brickBox = (x0, y0, z0, x1, y1, z1) => { // exterior brick (1.5 m texture repeat) on the 3 visible faces
    const B = K.buf('brickInt');
    B.q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], BK, BK);
    B.q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], BK, BK);
    B.q([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], BK, BK);
  };
  // plaster lining over the facade's inner face: plane x = c (ax 'x', runs along z) or z = c (ax 'z', runs along x) from a0 to a1,
  // holes [a0, a1, y0, y1] (the exterior windows), shallow trim reveals back toward the glass (dOut: the outside direction)
  const lining = (ax, c, a0, a1, y0, y1, holes, dOut) => {
    const P = (a, y, d = 0) => (ax === 'z' ? [a, y, c + d * dOut] : [c + d * dOut, y, a]);
    const Wb = K.buf('wall'), T = K.buf('trim');
    const hs = holes.map((h) => [Math.max(a0, h[0]), Math.min(a1, h[1]), Math.max(y0, h[2]), Math.min(y1, h[3])]).filter((h) => h[1] - h[0] > 0.01 && h[3] - h[2] > 0.01);
    const as = [...new Set([a0, a1, ...hs.flatMap((h) => [h[0], h[1]])])].sort((p, q) => p - q);
    const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [h[2], h[3]])])].sort((p, q) => p - q);
    for (let j = 0; j + 1 < ys.length; j++) {
      const cy = (ys[j] + ys[j + 1]) / 2; let st = null;
      for (let i = 0; i < as.length; i++) {
        const open = i + 1 < as.length && !hs.some((h) => (as[i] + as[i + 1]) / 2 > h[0] && (as[i] + as[i + 1]) / 2 < h[1] && cy > h[2] && cy < h[3]);
        if (open && st === null) st = as[i];
        if (!open && st !== null) { Wb.q(P(st, ys[j]), P(as[i], ys[j]), P(as[i], ys[j + 1]), P(st, ys[j + 1])); st = null; }
      }
    }
    for (const [h0, h1, v0, v1] of hs) {
      const D = 0.1;
      T.q(P(h0, v0), P(h0, v0, D), P(h0, v1, D), P(h0, v1)); T.q(P(h1, v0, D), P(h1, v0), P(h1, v1), P(h1, v1, D));
      T.q(P(h0, v1), P(h0, v1, D), P(h1, v1, D), P(h1, v1)); if (v0 > y0 + 0.01) T.q(P(h0, v0, D), P(h0, v0), P(h1, v0), P(h1, v0, D));
    }
  };
  // which exterior hero windows sit on which wall (honors.js records them as world rects)
  const onN = wins.filter((w) => Math.abs(w.z0 - LZ0) < 0.3 && Math.abs(w.z1 - LZ0) < 0.3).map((w) => [w.x0, w.x1, w.y0, w.y1]);
  const onE = wins.filter((w) => Math.abs(w.x0 - X1) < 0.3 && w.z1 < PZ).map((w) => [w.z0, w.z1, w.y0, w.y1]);
  const onW = wins.filter((w) => Math.abs(w.x0 - X0) < 0.3 && w.z1 < PZ).map((w) => [w.z0, w.z1, w.y0, w.y1]);

  // ================= floors, ceilings =================
  K.slab({ x0: X0, z0: LZ0, x1: X1, z1: PZ }, FY, { thick: 0.02, mat: 'floor' });            // limestone tile, lobby
  K.slab({ x0: X0, z0: PZ, x1: X1, z1: HZ1 }, FY, { thick: 0.02, mat: 'hallFloor' });        // warm travertine, Great Hall
  K.slab({ x0: -463.05, z0: 13.37, x1: -458.45, z1: LZ0 }, FY, { thick: 0.02, mat: 'floor' }); // portal porch
  K.slab({ x0: CX0, z0: CZ0, x1: X0, z1: CZ1 }, FY, { thick: 0.02, mat: 'carpet' });
  ceil('ceiling', X0, LZ0, X1, 38.45, LH);
  ceil('ceiling', X0, 38.75, HX1, HZ1, HH);
  ceil('ceiling', CX0, CZ0, X0, CZ1, CH);
  ceil('floor', -463.05, 15.45, -458.45, LZN, 3.88); // limestone soffit between the porch glass and the lobby

  yield;
  // ================= LOBBY =================
  // partition to the Great Hall: cased 3.6 m opening on the entry axis; lobby side carries the elevator core + stair door
  K.wallWithOpenings([X0, PZ], [X1, PZ], { y0: 0, y1: HH, thick: 0.3, mat: 'wall', revealMat: 'wood', doors: [{ u: 11.2, width: 3.6, y1: 3.4 }] });
  bx('wood', -463.0, FY, 38.4, -462.78, 3.6, 38.8); bx('wood', -459.22, FY, 38.4, -459.0, 3.6, 38.8); bx('wood', -463.0, 3.38, 38.4, -459.0, 3.6, 38.8);
  for (const ex of [-455, -452.5]) { // brushed steel elevator doors in bronze frames (closed)
    bx('steel', ex - 0.55, FY, 38.41, ex + 0.55, 2.25, 38.45);
    bx('dark', ex - 0.006, FY, 38.4, ex + 0.006, 2.25, 38.41);
    bx('bronze', ex - 0.7, FY, 38.39, ex - 0.55, 2.4, 38.45); bx('bronze', ex + 0.55, FY, 38.39, ex + 0.7, 2.4, 38.45); bx('bronze', ex - 0.7, 2.25, 38.39, ex + 0.7, 2.4, 38.45);
    bx('light', ex + 0.86, 1.05, 38.42, ex + 0.94, 1.2, 38.45);
  }
  bx('wood', -470.2, FY, 38.41, -469.2, 2.2, 38.45); bx('dark', -470.3, FY, 38.39, -470.2, 2.3, 38.45); bx('dark', -469.2, FY, 38.39, -469.1, 2.3, 38.45); bx('dark', -470.3, 2.2, 38.39, -469.1, 2.3, 38.45);
  bx('steel', -469.4, 1.0, 38.36, -469.3, 1.06, 38.41);
  yield;
  // plaster linings over the brick facade (north, west, east) with the exterior windows cut through
  lining('z', LZN, LXW, LXE, FY, LH, [...onN, [HONORS_INT.PORTAL[0], HONORS_INT.PORTAL[1], 0, HONORS_INT.PORTAL[2]]], -1);
  lining('x', LXW, LZN, 38.45, FY, LH, [...onW, [HONORS_INT.CD[0], HONORS_INT.CD[1], 0, HONORS_INT.CD[2]]], -1);
  for (const [a0, a1] of [[LZN, 24.3], [31.1, 38.45]]) lining('x', LXE, a0, a1, FY, LH, onE, 1);
  yield;
  // cherry wainscot (below the 0.72 m window sills) + crown rail (above the 3.85 m window heads)
  for (const [x0, x1] of [[LXW, -463.25], [-458.25, LXE]]) bx('wood', x0, FY, LZN, x1, 0.72, LZN + 0.04);
  for (const [z0, z1] of [[LZN, 25.6], [27.9, 38.45]]) bx('wood', LXW, FY, z0, LXW + 0.04, 0.72, z1);
  for (const [z0, z1] of [[LZN, 24.3], [31.1, 38.45]]) bx('wood', LXE - 0.04, FY, z0, LXE, 0.72, z1);
  for (const [x0, x1] of [[LXW, -470.35], [-469.05, -463.0], [-459.0, -455.75], [-454.25, -453.25], [-451.75, LXE]]) bx('wood', x0, FY, 38.41, x1, 0.72, 38.45);
  bx('wood', LXW, 3.88, LZN, LXE, LH, LZN + 0.07); bx('wood', LXW, 3.88, 38.38, LXE, LH, 38.45);
  bx('wood', LXW, 3.88, LZN, LXW + 0.07, LH, 38.45); bx('wood', LXE - 0.07, 3.88, LZN, LXE, LH, 38.45);
  yield;
  // limestone surround inside the portal + cherry casing of the corridor opening (through the wall to the lining)
  bx('floor', -463.25, FY, 16.2, -463.05, 3.88, LZN + 0.06); bx('floor', -458.45, FY, 16.2, -458.25, 3.88, LZN + 0.06); bx('floor', -463.25, 3.7, 16.2, -458.25, 3.95, LZN + 0.06);
  bx('wood', X0, FY, 25.6, LXW + 0.06, 2.52, 25.75); bx('wood', X0, FY, 27.75, LXW + 0.06, 2.52, 27.9); bx('wood', X0, 2.4, 25.6, LXW + 0.06, 2.56, 27.9);
  yield;
  // the north portal's glass door leaves, swung open into the lobby (bronze frames)
  for (const [hx, sg] of [[N1[0], 1], [N1[1], -1]]) {
    const x = hx + sg * 0.05, z0 = 15.66, z1 = z0 + (N1[1] - N1[0]) / 2 - 0.06;
    bx('bronze', x - 0.025, FY, z0, x + 0.025, N1[2] - 0.04, z0 + 0.07); bx('bronze', x - 0.025, FY, z1 - 0.07, x + 0.025, N1[2] - 0.04, z1);
    bx('bronze', x - 0.025, FY, z0, x + 0.025, FY + 0.22, z1); bx('bronze', x - 0.025, N1[2] - 0.12, z0, x + 0.025, N1[2] - 0.04, z1);
    bx('bronze', x - 0.03, 1.0, z1 - 0.3, x + 0.03, 1.04, z1 - 0.12);
    K.buf('glass').q([x, FY + 0.22, z0 + 0.07], [x, FY + 0.22, z1 - 0.07], [x, N1[2] - 0.12, z1 - 0.07], [x, N1[2] - 0.12, z0 + 0.07]);
  }
  yield;
  // cherry beam grid with downlights in the coffers
  const gx = [-468.5, -464.8, -461.1, -457.4, -453.7], gz = [19.9, 23.6, 27.3, 31.0, 34.7];
  for (const x of gx) bx('wood', x - 0.13, LH - 0.3, LZ0, x + 0.13, LH, 38.45);
  for (const z of gz) bx('wood', X0, LH - 0.3, z - 0.13, X1, LH, z + 0.13);
  const ex = [X0, ...gx, X1], ez = [LZ0, ...gz, 38.45];
  for (let i = 0; i + 1 < ex.length; i++) for (let j = 0; j + 1 < ez.length; j++) {
    const x = (ex[i] + ex[i + 1]) / 2, z = (ez[j] + ez[j + 1]) / 2;
    ceil('light', x - 0.11, z - 0.11, x + 0.11, z + 0.11, LH - 0.006);
    if ((i + j) % 2 === 0) K.lightPool(x, z, 1.7, { y: FY + 0.012, intensity: 0.12, color: 0xfff0d8 });
  }
  yield;
  // east bay lining with the cherry name wall + reception desk (limestone top) facing the entry axis
  K.wallWithOpenings([-450.25, 24.3], [-450.25, 31.1], { y1: LH, thick: 0.3, mat: 'wall' });
  bx('wood', -450.46, FY, 24.6, -450.4, 3.85, 30.8);
  if (live) {
    ['JOHN MARTINSON', 'HONORS COLLEGE'].forEach((txt, i) => {
      const { aspect } = textTex(txt, SIGN), h = 0.3, w = h * aspect, y = 3.05 - i * 0.42, z = 27.7, x = -450.475;
      K.buf(i ? 'sign2' : 'sign1').q([x, y - h / 2, z - w / 2], [x, y - h / 2, z + w / 2], [x, y + h / 2, z + w / 2], [x, y + h / 2, z - w / 2], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    });
  }
  K.counter([-454.2, 30.0], [-454.2, 25.4], { h: 1.05, depth: 0.75, mat: 'wood', topMat: 'floor', kickMat: 'dark' });
  K.counter([-452.0, 29.6], [-452.0, 25.8], { h: 0.76, depth: 0.6, mat: 'wood', topMat: 'wood', kickMat: 'dark' }); // back credenza
  yield;
  // two lounges on blue rugs, floor lamps
  for (const [lx, lz, yaw] of [[-466.6, 21.9, 0], [-466.6, 32.6, Math.PI], [-455.6, 20.4, 0]]) {
    bx('carpet', lx - 2.7, FY, lz - 2.2, lx + 2.7, FY + 0.012, lz + 2.2);
    K.loungeSeating(lx, lz, { yaw, mat: 'fabric', tableMat: 'wood' });
    for (const sx of [-1, 1]) K.lamp(lx + sx * 2.35, lz + (yaw ? 1.5 : -1.5), { h: 1.55, mat: 'bronze', lightMat: 'candle' });
  }

  yield;
  // ================= GREAT HALL =================
  for (const [z0, z1] of PIERS) brickBox(X0, FY, z0, HX0, HH, z1);
  yield;
  // framed campus landscapes over the end walls' wainscot (2 on the partition either side of the opening, 3 on the south
  // wall), each with a bronze picture light
  const art = (cell, xc, zf, sg, w, h, y0) => { // sg: +1 faces +z (north partition), -1 faces -z (south wall)
    bx('wood', xc - w / 2 - 0.12, y0 - 0.12, Math.min(zf, zf + sg * 0.08), xc + w / 2 + 0.12, y0 + h + 0.12, Math.max(zf, zf + sg * 0.08));
    bx('bronze', xc - w / 2 - 0.03, y0 - 0.03, Math.min(zf, zf + sg * 0.09), xc + w / 2 + 0.03, y0 + h + 0.03, Math.max(zf, zf + sg * 0.09));
    const z = zf + sg * 0.095, u0 = (cell % 3) / 3, v1 = 1 - Math.floor(cell / 3) * 0.5;
    if (live) K.buf('art').q([xc - sg * w / 2, y0, z], [xc + sg * w / 2, y0, z], [xc + sg * w / 2, y0 + h, z], [xc - sg * w / 2, y0 + h, z], 1, 1, [[u0, v1 - 0.5], [u0 + 1 / 3, v1 - 0.5], [u0 + 1 / 3, v1], [u0, v1]]);
    bx('bronze', xc - 0.03, y0 + h + 0.14, Math.min(zf, zf + sg * 0.3), xc + 0.03, y0 + h + 0.2, Math.max(zf, zf + sg * 0.3));
    bx('bronze', xc - w * 0.3, y0 + h + 0.12, Math.min(zf + sg * 0.26, zf + sg * 0.36), xc + w * 0.3, y0 + h + 0.2, Math.max(zf + sg * 0.26, zf + sg * 0.36));
    bx('candle', xc - w * 0.29, y0 + h + 0.1, Math.min(zf + sg * 0.27, zf + sg * 0.35), xc + w * 0.29, y0 + h + 0.12, Math.max(zf + sg * 0.27, zf + sg * 0.35));
  };
  art(0, -467.3, 38.75, 1, 3.2, 2.2, 3.3); art(1, -454.8, 38.75, 1, 3.2, 2.2, 3.3);
  art(3, -467.6, 67.8, -1, 2.9, 2.0, 3.4); art(2, -461.1, 67.8, -1, 3.8, 2.6, 3.1); art(4, -454.6, 67.8, -1, 2.9, 2.0, 3.4);
  yield;
  // east bookcase lining, south paneled wall, north face of the partition
  K.wallWithOpenings([-450.45, 38.75], [-450.45, HZ1], { y1: HH, thick: 0.3, mat: 'wall', caps: false });
  K.wallWithOpenings([X0, 67.925], [-450.3, 67.925], { y1: HH, thick: 0.25, mat: 'wall', caps: false });
  for (let i = 0; i + 1 < RIBS.length; i++) { K.bookshelves([HX1 - 0.01, RIBS[i] + 0.22], [HX1 - 0.01, RIBS[i + 1] - 0.22], { y0: FY, h: 2.75, depth: 0.34, shelves: 6, mat: 'wood' }); yield; } // world: a bay a slice
  bx('wood', HX1 - 0.42, FY + 2.75, RIBS[0], HX1, FY + 2.9, RIBS[4]);
  for (const [z0, z1, x0, x1] of [[67.74, 67.8, HX0, HX1], [38.75, 38.81, HX0, -463.0], [38.75, 38.81, -459.0, HX1]]) {
    bx('wood', x0, FY, z0, x1, 2.6, z1);
    bx('wood', x0, 2.6, z0 - (z0 > 60 ? 0.06 : 0), x1, 2.74, z1 + (z0 > 60 ? 0 : 0.06));
    for (let x = x0 + 0.75; x < x1 - 0.3; x += 1.5) bx('darkwood', x - 0.04, FY + 0.1, z0 > 60 ? z0 - 0.02 : z1, x + 0.04, 2.55, z0 > 60 ? z0 : z1 + 0.02);
  }
  yield;
  // 5 mahogany ribs: pilasters (plinth, capital), curved laminated brackets, transverse beams; headers + centre beam
  const xp = [HX0 + 0.175, HX1 - 0.175], W = K.buf('wood');
  for (const z of RIBS) {
    for (const [xc, sg] of [[xp[0], 1], [xp[1], -1]]) {
      const hw = sg > 0 ? 0.14 : 0.2, hb = hw + 0.05; // the west pilasters are slimmer so the brick piers read either side
      bx('wood', xc - 0.175, FY, z - hw, xc + 0.175, 4.6, z + hw);
      bx('wood', xc - 0.24, FY, z - hb - 0.01, xc + 0.24, 0.5, z + hb + 0.01);
      bx('wood', xc - 0.23, 4.42, z - hb, xc + 0.23, 4.64, z + hb);
      const R = 2.4, cx = xc + sg * R, n = 10;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI / 2, a1 = ((i + 1) / n) * Math.PI / 2;
        const p = [cx - sg * R * Math.cos(a0), 4.6 + R * Math.sin(a0)], q = [cx - sg * R * Math.cos(a1), 4.6 + R * Math.sin(a1)];
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / L * 0.03, dy = (q[1] - p[1]) / L * 0.03;
        K.beam(W, [p[0] - dx, p[1] - dy, z], [q[0] + dx, q[1] + dy, z], 0.36);
      }
    }
    bx('wood', HX0, 6.85, z - 0.2, HX1, HH, z + 0.2);
  }
  bx('wood', HX0, 6.85, 38.75, HX0 + 0.35, HH, HZ1); bx('wood', HX1 - 0.35, 6.85, 38.75, HX1, HH, HZ1);
  bx('wood', HX0, 6.85, 38.75, HX1, HH, 39.05); bx('wood', -461.15, 7.08, 38.75, -460.85, HH, HZ1);
  yield;
  // recessed round cans (web-4): a lamp disc in a white trim ring, 8 per bay between the ribs (emissive only, no lights)
  const can = (x, z) => {
    const n = 12, L = K.buf('light'), T = K.buf('trim');
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      L.q([x, HH - 0.008, z], [x, HH - 0.008, z], [x + c1 * 0.085, HH - 0.008, z + s1 * 0.085], [x + c0 * 0.085, HH - 0.008, z + s0 * 0.085]);
      T.q([x + c0 * 0.085, HH - 0.01, z + s0 * 0.085], [x + c1 * 0.085, HH - 0.01, z + s1 * 0.085], [x + c1 * 0.13, HH - 0.01, z + s1 * 0.13], [x + c0 * 0.13, HH - 0.01, z + s0 * 0.13]);
    }
  };
  for (let i = 0; i + 1 < RIBS.length; i++) for (const x of [-469.0, -465.2, -456.8, -453.0]) {
    const z = (RIBS[i] + RIBS[i + 1]) / 2;
    for (const dz of [-1.7, 1.7]) can(x, z + dz);
  }
  yield;
  // daylight through the courtyard bays: a multiply veil just inside the glass lifts the view out (the ref is exposed for
  // the room, so the courtyard reads bright); dst * (1 + veil)
  if (live) for (const w of wins) {
    if (!(w.z0 > PZ && Math.max(w.x0, w.x1) < -471)) continue;
    const x = HX0 - 0.2;
    K.buf('veil').q([x, w.y0, w.z0], [x, w.y0, w.z1], [x, w.y1, w.z1], [x, w.y1, w.z0]);
  }
  yield;
  // pilaster sconces (frosted cylinders) on the middle ribs
  for (const z of RIBS.slice(1, 4)) for (const [xf, sg] of [[HX0 + 0.35, 1], [HX1 - 0.35, -1]]) {
    const a = xf, b = xf + sg * 0.07, c = xf + sg * 0.2;
    bx('bronze', Math.min(a, b), 2.2, z - 0.05, Math.max(a, b), 3.0, z + 0.05);
    bx('candle', Math.min(b, c), 2.3, z - 0.075, Math.max(b, c), 2.88, z + 0.075);
  }
  yield;
  // bronze ring chandeliers with frosted candle globes
  const Bz = K.buf('bronze'), Cd = K.buf('candle');
  for (const cz of CHZ) {
    const cx = -461, y = 5.4, R = 0.9, n = 16;
    for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; K.box(Bz, cx + Math.sin(a) * R, y, cz + Math.cos(a) * R, 2 * R * Math.sin(Math.PI / n) + 0.02, 0.16, 0.05, a); }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R;
      K.box(Bz, x, y + 0.1, z, 0.1, 0.04, 0.1); K.box(Cd, x, y + 0.24, z, 0.075, 0.24, 0.075);
    }
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.3; K.beam(Bz, [cx + Math.sin(a) * R, y + 0.08, cz + Math.cos(a) * R], [cx, 6.35, cz], 0.022); }
    K.beam(Bz, [cx, 6.3, cz], [cx, HH, cz], 0.045); K.box(Bz, cx, HH - 0.03, cz, 0.28, 0.06, 0.28);
    K.lightPool(cx, cz, 3.6, { y: FY + 0.012, intensity: 0.2, color: 0xffd9a0 });
  }
  yield;
  // the courtyard doors (bay 3, middle column): glass leaves swung open into the hall
  for (const [hz, sg] of [[W1[0], 1], [W1[1], -1]]) {
    const z = hz + sg * 0.05, x0 = -471.86, x1 = x0 + (W1[1] - W1[0]) / 2 - 0.06;
    bx('bronze', x0, FY, z - 0.025, x0 + 0.07, W1[2] - 0.04, z + 0.025); bx('bronze', x1 - 0.07, FY, z - 0.025, x1, W1[2] - 0.04, z + 0.025);
    bx('bronze', x0, FY, z - 0.025, x1, FY + 0.22, z + 0.025); bx('bronze', x0, W1[2] - 0.12, z - 0.025, x1, W1[2] - 0.04, z + 0.025);
    bx('bronze', x1 - 0.3, 1.0, z - 0.03, x1 - 0.12, 1.04, z + 0.03);
    K.buf('glass').q([x0 + 0.07, FY + 0.22, z], [x1 - 0.07, FY + 0.22, z], [x1 - 0.07, W1[2] - 0.12, z], [x0 + 0.07, W1[2] - 0.12, z]);
  }
  yield;
  // dark espresso tables (1.8 x 0.9) with 4 slat-back chairs each, rows thinned with gaps between the tables and a wide
  // cross aisle to the courtyard doors (42 tables)
  const TX = [-469.2, -466.5, -463.8, -458.2, -455.5, -452.8], TZ = [41.6, 44.5, 47.4, 50.3, 53.2, 61.0, 63.9];
  const Dw = K.buf('darkwood');
  const chair = (x, z, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const b = (u, v, y, su, sy, sv) => K.box(Dw, x + u * c + v * s, y, z - u * s + v * c, su, sy, sv, yaw);
    b(0, 0, 0.455, 0.46, 0.05, 0.44);
    b(-0.2, -0.19, 0.215, 0.04, 0.43, 0.04); b(0.2, -0.19, 0.215, 0.04, 0.43, 0.04);
    b(-0.2, 0.2, 0.5, 0.045, 1.0, 0.045); b(0.2, 0.2, 0.5, 0.045, 1.0, 0.045);
    b(0, 0.2, 0.93, 0.4, 0.09, 0.03);
    for (const u of [-0.11, 0, 0.11]) b(u, 0.2, 0.69, 0.05, 0.4, 0.015);
    b(0, -0.19, 0.12, 0.4, 0.03, 0.025);
  };
  for (const x of TX) for (const z of TZ) {
    K.table(x, z, { w: 1.8, d: 0.9, yaw: Math.PI / 2, mat: 'darkwood', legMat: 'darkwood', chairs: 0 });
    for (const sx of [-1, 1]) for (const dz of [-0.45, 0.45]) chair(x + sx * 0.8, z + dz, sx > 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  yield;
  // ================= RESIDENCE CORRIDOR (NW wing, ground floor) =================
  K.wallWithOpenings([CX0, CZ0], [X0, CZ0], { y1: CH, thick: 0.2, mat: 'wall', caps: false });
  K.wallWithOpenings([X0, CZ1], [CX0, CZ1], { y1: CH, thick: 0.2, mat: 'wall', caps: false });
  K.wallWithOpenings([CX0, CZ1], [CX0, CZ0], { y1: CH, thick: 0.2, mat: 'wall', caps: false });
  for (const zf of [CZ0 + 0.1, CZ1 - 0.1]) bx('darkwood', CX0 + 0.1, FY, Math.min(zf, zf + (zf < 26 ? 0.02 : -0.02)), X0, 0.16, Math.max(zf, zf + (zf < 26 ? 0.02 : -0.02)));
  for (const dx of [-483.2, -479.4, -475.6]) for (const [zf, sg] of [[CZ0 + 0.1, 1], [CZ1 - 0.1, -1]]) {
    const z0 = Math.min(zf, zf + sg * 0.04), z1 = Math.max(zf, zf + sg * 0.04), f0 = Math.min(zf, zf + sg * 0.07), f1 = Math.max(zf, zf + sg * 0.07);
    bx('wood', dx - 0.46, FY, z0, dx + 0.46, 2.15, z1);                                 // solid door leaf (closed)
    bx('trim', dx - 0.54, FY, f0, dx - 0.46, 2.23, f1); bx('trim', dx + 0.46, FY, f0, dx + 0.54, 2.23, f1); bx('trim', dx - 0.54, 2.15, f0, dx + 0.54, 2.23, f1);
    const hz = zf + sg * 0.07; bx('steel', dx + 0.3, 1.0, Math.min(hz, hz + sg * 0.05), dx + 0.36, 1.06, Math.max(hz, hz + sg * 0.05)); // lever
    bx('bronze', dx + 0.62, 1.45, Math.min(zf, zf + sg * 0.015), dx + 0.82, 1.6, Math.max(zf, zf + sg * 0.015)); // room number plate
  }
  bx('steel', CX0 + 0.1, FY, 25.85, CX0 + 0.14, 2.2, 27.65); bx('dark', CX0 + 0.09, FY, 26.745, CX0 + 0.15, 2.2, 26.755); // fire doors (closed)
  for (const x of [-484.4, -481.3, -477.5, -473.9]) {
    ceil('light', x - 0.3, 26.45, x + 0.3, 27.05, CH - 0.006);
    K.lightPool(x, 26.75, 1.3, { y: FY + 0.012, intensity: 0.14, color: 0xfff3e0 });
  }

  yield;
  // ================= lights (8: the hifi/lights.js pool), camera boxes, nav =================
  for (const z of CHZ) K.light(-461, 5.15, z, { color: 0xffdca4, intensity: 19, distance: 17 });
  K.light(-466, 3.7, 25, { color: 0xfff0d8, intensity: 12, distance: 14 });
  K.light(-456, 3.7, 31, { color: 0xfff0d8, intensity: 12, distance: 14 });
  K.light(-479, 2.6, 26.75, { color: 0xfff3e0, intensity: 6, distance: 9 });
  K.light(-460.75, 3.6, 14.5, { color: 0xffe4b0, intensity: 8, distance: 9 });
  K.interior({ x0: X0, z0: LZ0, x1: X1, z1: PZ }, 0, LH);
  K.interior({ x0: -463.05, z0: 13.45, x1: -458.45, z1: LZ0 }, 0, 4.0);
  K.interior({ x0: X0, z0: PZ, x1: X1, z1: 68.0 }, 0, HH);
  K.interior({ x0: CX0, z0: CZ0, x1: X0, z1: CZ1 }, 0, CH);
  if (!live) {
    K.navOpen.push([-460.75, 11.5, -460.75, 19.0, 2.2], [-475.0, (W1[0] + W1[1]) / 2, -469.5, (W1[0] + W1[1]) / 2, 1.9], [-474.5, 26.75, -470.0, 26.75, 1.9]);

    // ================= shell colliders (replace the old full-height HCRN prism over these rooms) =================
    C(-472.6, 16.0, LXW, 25.75, -1, EB);                          // bar west wall + lining (lobby)
    C(-472.6, 25.75, LXW, 27.75, 2.4, EB, { noNav: true });       //   corridor opening lintel
    C(-472.6, 27.75, LXW, PZ, -1, EB);
    C(-472.5, PZ, -471.9, W1[0], -1, EB);                         // Great Hall glass bays / brick piers
    C(-472.5, W1[0], -471.9, W1[1], W1[2], EB, { noNav: true });  //   courtyard doors W1 lintel
    C(-472.5, W1[1], -471.9, 68.05, -1, EB);
    for (const [z0, z1] of PIERS) C(-471.9, z0, HX0, z1, -1, HH);
    C(LXE, 16.0, -449.1, PZ, -1, EB);                             // bar east wall + lining (Russell St), lobby
    C(-450.3, PZ, -449.1, 68.05, -1, EB);                         //   Great Hall (bookcase lining)
    C(-472.6, 15.9, -463.25, LZN, -1, EB); C(-458.25, 15.9, -449.1, LZN, -1, EB); // north wall + lining either side of the portal
    C(-464.3, 13.35, -463.05, 16.4, -1, EB); C(-458.45, 13.35, -457.2, 16.4, -1, EB); // portal piers
    C(-463.05, 13.35, -458.45, 16.4, 3.88, LH, { noNav: true });  // portal head over the porch (the bay above: up() below)
    C(-463.05, 15.35, -461.875, 15.7, -1, 3.88); C(-459.625, 15.35, -458.45, 15.7, -1, 3.88); // porch glass wall
    C(-461.875, 15.35, -459.625, 15.7, 2.45, 3.88, { noNav: true }); //   door head
    // upper floors as raised solids (not boxes) so the far proxy massing keeps the bar above the carved rooms
    const up = (x0, z0, x1, z1, y0, y1) => K.solids.push({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], baseY: y0, topY: y1, surface: 'concrete', noNav: true, noProxy: false });
    up(-472.6, 13.35, -449.1, PZ, LH, TOP);                       // upper floors over the lobby (and the portal bay)
    up(-472.6, PZ, -449.1, 68.05, HH, TOP);                       // over the Great Hall
    up(-486.2, 25.5, X0, 28.0, CH, 21);                           // over the corridor (wing ridge ~20.1)
  }
}

/**
 * Build-result fields for the honors module: eager colliders/lights/interiorBoxes/navOpen + the lazy `interior`.
 * brick: the exterior brick material (shared); glass: the clear glass used for the interior and the swapped hero windows.
 */
export function honorsInterior({ brick, glass, wins = [] }) {
  const art = artPainter();
  const materials = lazyMats({
    // floors at 256 px a 1 m tile (was 512): the 512 px speckle pass was the module's worst warm slice (~9 ms)
    floor: () => S({ map: ashlarTex({ base: [210, 204, 192], tile: 1, bw: 0.5, bh: 0.5, bond: 0, joint: 0.006, vary: 7, seed: 91, px: 256 }), roughness: 0.36, name: 'honors_int_limestone' }),
    // warm honed travertine: saturated base and a rougher finish so the courtyard sky does not wash it grey
    hallFloor: () => S({ map: ashlarTex({ base: [184, 140, 98], tile: 1, bw: 0.5, bh: 0.5, bond: 0, joint: 0.008, vary: 16, seed: 93, px: 256 }), roughness: 0.62, envMapIntensity: 0.6, name: 'honors_int_travertine' }),
    // the courtyard piers sit in the hall's shade: a little emissive from the brick map so they read red, not black (web-4)
    brickInt: () => S({ map: brick.map, normalMap: brick.normalMap, color: 0xffffff, emissiveMap: brick.map, emissive: 0x6a5048, emissiveIntensity: 1, roughness: 0.82, name: 'honors_int_brick' }),
    veil: () => new MeshBasicMaterial({ ...VEIL, color: 0xd4d4d0, name: 'honors_int_daylight_veil' }),
    art: () => S({ map: art.tex(), roughness: 0.6, name: 'honors_int_art' }),
    wall: () => S({ color: 0xece6da, roughness: 0.9, name: 'honors_int_plaster' }),
    ceiling: () => S({ color: 0xf1eee8, emissive: 0xfff4e6, emissiveIntensity: 0.12, roughness: 0.95, name: 'honors_int_ceiling' }), // emissive: bounce off the pale vault
    wood: () => S({ color: 0x88432a, roughness: 0.42, name: 'honors_int_mahogany' }),
    darkwood: () => S({ color: 0x67301f, roughness: 0.64, envMapIntensity: 0.28, name: 'honors_int_espresso' }), // cherry tables and chairs (web-4), not near-black
    brick: () => brick,
    bronze: () => S({ color: 0x4a4038, metalness: 0.6, roughness: 0.4, name: 'honors_int_bronze' }),
    candle: () => S({ color: 0xfff6e4, emissive: 0xffd9a0, emissiveIntensity: 1.8, roughness: 0.4, name: 'honors_int_candle' }),
    light: () => S({ color: 0xffffff, emissive: 0xfff1dc, emissiveIntensity: 2.0, roughness: 0.4, name: 'honors_int_downlight' }),
    carpet: () => S({ color: 0x2d3f5e, roughness: 0.98, name: 'honors_int_carpet' }),
    fabric: () => S({ color: 0x6a5644, roughness: 0.92, name: 'honors_int_upholstery' }),
    steel: () => S({ color: 0xa2a7ac, metalness: 0.75, roughness: 0.3, name: 'honors_int_steel' }),
    dark: () => S({ color: 0x24211f, roughness: 0.7, name: 'honors_int_dark' }),
    trim: () => S({ color: 0xd9d2c4, roughness: 0.8, name: 'honors_int_trim' }),
    glass: () => glass,
    sign1: () => S({ map: textTex('JOHN MARTINSON', SIGN).t, transparent: true, alphaTest: 0.3, roughness: 0.4, metalness: 0.5, name: 'honors_int_sign' }),
    sign2: () => S({ map: textTex('HONORS COLLEGE', SIGN).t, transparent: true, alphaTest: 0.3, roughness: 0.4, metalness: 0.5, name: 'honors_int_sign2' }),
  });
  const o = { baseY: 0, origin: [0, 0], yaw: 0, materials, name: 'honors-interior' };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, false, wins)); // world: unsliced (colliders now)
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  const out = { solids, boxes, interiorBoxes, lights, navOpen, group: null, tris: 0, draws: 0 };
  let building = null;
  out.interior = {
    anchor: [-461, 42], radius: 120, show: 40, see: 60, // see 90 -> 60 (world perf: no draws from inside Bechtel)
    // the portal doors, the lobby's street windows (north, Russell St), the courtyard doors and the Great Hall bays
    entrances: [[-460.75, 14.6, 1.6], [-467, 16.2, 2], [-454, 16.2, 2], [-450, 20, 2], [-450, 35, 2], [-472.2, 57.5, 2], [-472.2, 43.5, 3.5], [-472.2, 50.5, 3.5], [-472.2, 64.5, 3.5]],
    // world: the lazy materials (and their canvas textures) one per slice while the camera approaches (hotspots.js warmList)
    warm: [art.a, art.b, materials],
    // world: build in slices (~4 ms a frame, so a slice plus its last step stays under 8 ms); one build only (a re-entry gets the same promise)
    build: () => (building ??= (async () => {
      const K = createInterior({ ...o, meshOnly: true });
      await runPlan(plan(K, true, wins), 4);
      const { tris } = K.finish();
      // no sun-shadow casting: the shell shades the rooms, and 19 meshes in the cascades were +58 draws outside
      K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // world: no sun-shadow streaks inside
      K.group.userData.tris = tris;
      out.group = K.group; out.tris = tris; out.draws = K.group.children.length;
      return { group: K.group };
    })()),
  };
  // terrain sunk under the rooms (honors.js flattens these just below the floor)
  out.pads = [
    [[-462.9, 13.75], [-458.6, 13.75], [-458.6, 16.6], [-462.9, 16.6]],
    [[X0 + 0.35, 16.5], [X1 - 0.35, 16.5], [X1 - 0.35, HZ1 - 0.2], [X0 + 0.35, HZ1 - 0.2]],
    // the wing around the stub is solid building, so the pad runs a grid cell past the corridor walls
    [[CX0 + 0.2, CZ0 - 1.1], [X0 + 0.35, CZ0 - 1.1], [X0 + 0.35, CZ1 + 1.1], [CX0 + 0.2, CZ1 + 1.1]],
  ];
  out.noGrass = [
    [[X0, 13.4], [X1, 13.4], [X1, 68], [X0, 68]],
    [[CX0, CZ0], [X0, CZ0], [X0, CZ1], [CX0, CZ1]],
  ];
  return out;
}
