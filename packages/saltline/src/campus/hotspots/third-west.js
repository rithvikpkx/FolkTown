// 3rd & West residence hall (OSM way/1324500897; SCB + ACC + Purdue Research Foundation, opened Aug 2025), generated in code.
// build(G, zone) -> { id, group, solids, update, stats }.
// Plan (OSM ring, campus frame): a spiral/"G" of 5-storey wings round two courtyards. The public north courtyard opens east onto
// McCutcheon Dr between the north wing's east end (x -1283.9) and the south block's NE corner (x -1275.5, z 36.9); the private
// south courtyard is joined to it by the 20 m gap at the west end of the glazed middle bar.
// Read from the SCB / Education Snapshots photos (reference/hifi/third-west/): the brick sign tower ("3rd & West", door 1401)
// stands at the south block's NE corner facing the plaza (north) with a narrow glass corner beside it; the full-height glass
// study-room stack is at the north wing's NE corner (3rd St x McCutcheon), next to a brick bay with a glazed top floor.
// Facades: cream panels with dark ribbon windows (5 x 1.3 m slots, some grey spandrels, PTAC louvre under each window) facing the
// streets and the north courtyard; cream panels with vertical dark window strips and a dark top floor in the south courtyard;
// Norman-brick end bays; a 4.4 m ground floor of brick with punched windows or recessed storefront; a dark band at 4.4-4.9 m;
// 4 x 3.1 m upper floors; dark coping at 17.3-17.75 m (LiDAR 13.3 m is a courtyard average; the photos show 5 storeys).
import { Group } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, fillPoly, ribbon, std, tex, rng } from './lib/common.js';
import { canvasTex, makeFace, fq, fRevS, fRevY, fBox, aBox, rBox, tube, vCyl, blob, lodPump, sumTris } from './lib/g7-extras-kit.js';

const ID = 'third-west';
const RING = [[-1383.4, 1.6], [-1382.5, 91.9], [-1275.0, 91.6], [-1275.5, 36.9], [-1305.7, 37.8], [-1347.2, 43.7], [-1345.9, 57.0], [-1306.0, 52.1], [-1291.9, 55.8], [-1291.4, 76.7], [-1368.3, 77.4], [-1367.4, 17.9], [-1283.9, 16.4], [-1283.7, 0.3]];
const C = [-1329, 46], FAR = 260;
const GF = 4.4, BAND = 4.9, FH = 3.1, NF = 4, ROOF = 17.3, COPE = 17.75, TOWER = 18.6;
const fy = (k) => BAND + k * FH; // floor k (0..3) of the upper floors
// facade zones per ring edge i (ring[i] -> ring[i+1]); s in metres along the edge, negative = from the end.
// t: P panel + ribbon windows, V panel + vertical window strips (dark top floor), B brick bay + glazed top floor, T brick sign tower, G glass stack
// g: ground floor  b brick + punched windows, s recessed storefront, l storefront with entrance doors
const Z = [
  [[0, 10, 'B', 'b'], [10, -10, 'P', 'b'], [-10, 0, 'B', 'b']], // e0 west face (no photos: mirrors the street faces)
  [[0, 10, 'B', 'b'], [10, -12, 'P', 'b'], [-12, 0, 'B', 'b']], // e1 south face; SE brick corner bay (scb-05 far left)
  [[0, 12, 'B', 'b'], [12, -14, 'P', 'b'], [-14, -1.6, 'P', 's'], [-1.6, 0, 'G', 's']], // e2 east face on McCutcheon (scb-06 left block)
  [[0, 1.6, 'G', 's'], [1.6, 11.2, 'T', 'l'], [11.2, 0, 'P', 's']], // e3 middle bar north face: glass corner, sign tower, amenity storefront
  [[0, 0, 'P', 's']], // e4 middle bar north face past the bend (folder photo, scb-13)
  [[0, 0, 'P', 's']], // e5 middle bar west end
  [[0, 0, 'V', 'b']], // e6 middle bar south face (es-0 right)
  [[0, 0, 'V', 'b']], // e7
  [[0, 0, 'V', 'b']], // e8 east wing, south courtyard side
  [[0, 44, 'V', 's'], [44, 0, 'V', 'b']], // e9 south wing, courtyard side: glazed amenity under an overhang (es-0 left)
  [[0, 21, 'V', 'b'], [21, 29, 'G', 'l'], [29, 0, 'V', 'b']], // e10 west wing inner face, glazed link at the courtyard gap
  [[0, 36, 'U', 'b'], [36, 44, 'B', 'l'], [44, 0, 'U', 's']], // e11 north wing, plaza side: white panels with vertical window strips (scb-06 right block, receding)
  [[0, 9.5, 'B', 'b'], [9.5, 0, 'G', 's']], // e12 north wing east end: brick bay with glazed top floor + glass study stack (scb-06/scb-05)
  [[0, 6.5, 'G', 's'], [6.5, -10, 'U', 'b'], [-10, 0, 'B', 'b']], // e13 north face on 3rd St: vertical strips (scb-05 right)
];

// ---------------------------------------------------------------- textures
function panelTex() { // 2.4 x 3.1 m cream fibre-cement/metal panel tile, horizontal joint at the floor line and at the window head
  return canvasTex(512, 660, (g, w, h) => {
    const R = rng(7); g.fillStyle = '#e6e5e0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const v = 200 + R() * 40 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 16},.10)`; g.fillRect(R() * w, R() * h, 2 + R() * 6, 2 + R() * 6); }
    g.fillStyle = '#9d988e'; g.fillRect(0, 0, w, 5); g.fillRect(0, h * 0.86, w, 3); g.fillRect(0, 0, 3, h);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 6, w, 2); g.fillRect(4, 0, 2, h);
  });
}
function brickTex() { // Norman brick 0.305 x 0.068 m courses (tile 2.44 x 1.63 m = 8 x 24), red-brown with flashed and pale units, light mortar
  return canvasTex(1024, 684, (g, w, h) => {
    const R = rng(21); g.fillStyle = '#9a9188'; g.fillRect(0, 0, w, h);
    const bw = w / 8, bh = h / 24;
    for (let r = 0; r < 24; r++) for (let k = -1; k < 9; k++) {
      const x = k * bw + (r % 2 ? bw / 2 : 0), q = R(), f = R(), dk = f < 0.16 ? 0.72 : f > 0.9 ? 1.16 : 1;
      g.fillStyle = `rgb(${(112 + q * 20) * dk | 0},${(93 + q * 15) * dk | 0},${(74 + q * 11) * dk | 0})`; g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
      g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x + 2, r * bh + bh - 5, bw - 4, 3);
    }
  });
}
function glassAtlas() { // 4 x 2 window interiors (blinds, curtains, lit/dark rooms) behind upper-floor glass
  return canvasTex(1024, 512, (g) => {
    const R = rng(3);
    for (let v = 0; v < 8; v++) {
      const x = (v % 4) * 256, y = (v >> 2) * 256, gr = g.createLinearGradient(0, y, 0, y + 256);
      gr.addColorStop(0, '#3d4650'); gr.addColorStop(1, '#1d2329'); g.fillStyle = gr; g.fillRect(x, y, 256, 256);
      if (v === 4 || v === 1) { g.fillStyle = 'rgba(255,214,150,.35)'; g.fillRect(x + 10, y + 120, 236, 136); g.fillStyle = 'rgba(255,240,210,.6)'; g.fillRect(x + 90, y + 6, 70, 8); }
      const blind = [0.95, 0.5, 0, 0, 0, 0.7, 0.2, 0][v];
      if (blind) { g.fillStyle = '#c9c3b6'; g.fillRect(x, y, 256, 256 * blind); g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 256 * blind; k += 7) g.fillRect(x, y + k, 256, 2); }
      if (v === 3 || v === 6) { for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(${200 + R() * 40 | 0},${190 + R() * 30 | 0},${170},.75)`; g.fillRect(x + (v === 3 ? k * 14 : 256 - (k + 1) * 14), y, 13, 256); } }
      g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.moveTo(x, y + 256); g.lineTo(x + 256, y + 40); g.lineTo(x + 256, y + 110); g.lineTo(x + 60, y + 256); g.fill();
    }
  }, { repeat: false });
}
function interiorTex() { // storefront back wall: lounge/amenity scene (yellow booths, bookshelf wallpaper, pendants), 8 m x 3.9 m
  return canvasTex(1024, 512, (g, w, h) => {
    const R = rng(13); g.fillStyle = '#6a6660'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b2b2e'; g.fillRect(380, 90, 300, 330); // bookshelf wallpaper room
    for (let r = 0; r < 6; r++) for (let k = 0; k < 9; k++) { g.fillStyle = R() < 0.5 ? '#f0efe9' : '#9a978f'; g.fillRect(392 + k * 32, 100 + r * 52, 26, 40); }
    g.fillStyle = '#9a7a46'; g.fillRect(40, 330, 260, 60); g.fillRect(720, 330, 220, 60); // yellow booths
    g.fillStyle = '#b3884f'; g.fillRect(60, 280, 260, 18); g.fillRect(740, 280, 220, 18);
    g.fillStyle = '#7a7a7e'; g.fillRect(345, 0, 26, h); g.fillRect(690, 0, 26, h); // concrete columns
    for (const x of [150, 560, 860]) { g.fillStyle = '#2a2a2c'; g.beginPath(); g.moveTo(x - 60, 120); g.lineTo(x + 60, 120); g.lineTo(x + 34, 60); g.lineTo(x - 34, 60); g.fill(); g.fillStyle = '#fff3d6'; g.fillRect(x - 50, 118, 100, 6); }
    g.fillStyle = '#8a6e52'; g.fillRect(0, 420, w, 92);
  });
}
function ceilTex() { return canvasTex(256, 256, (g) => { g.fillStyle = '#d9d7d2'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fffbe8'; for (const [x, y] of [[64, 64], [192, 192], [192, 64], [64, 192]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); } }); }
function studyTex() { // glass study stack: one floor (3.1 m) per tile: yellow walls, booth, pendant globe
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#e9e5dc'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#d8ad2c'; g.fillRect(0, 90, 512, 330);
    g.fillStyle = '#3b3b3f'; g.fillRect(0, 420, 512, 92); g.fillRect(250, 90, 12, 330);
    g.fillStyle = '#c99b3a'; g.fillRect(40, 300, 170, 60); g.fillRect(300, 300, 170, 60); g.fillStyle = '#8a6a44'; g.fillRect(90, 270, 70, 10); g.fillRect(350, 270, 70, 10);
    g.fillStyle = '#fff6dc'; for (const x of [125, 385]) { g.beginPath(); g.arc(x, 60, 26, 0, 7); g.fill(); }
  });
}
function signTex() { // "3rd & West": gold bracket box round a big "3", white "rd", gold "&", white "West"
  return canvasTex(1024, 768, (g) => {
    g.clearRect(0, 0, 1024, 768); const gold = '#f1b51c';
    g.strokeStyle = gold; g.lineWidth = 34; g.lineJoin = 'miter';
    g.beginPath(); g.moveTo(330, 70); g.lineTo(60, 70); g.lineTo(60, 430); g.lineTo(330, 430); g.stroke();
    g.fillStyle = gold; g.font = 'bold 400px Arial, Helvetica, sans-serif'; g.textBaseline = 'alphabetic'; g.fillText('3', 120, 420);
    g.fillStyle = '#ffffff'; g.font = 'bold 190px Arial, Helvetica, sans-serif'; g.fillText('rd', 360, 250);
    g.fillStyle = gold; g.fillText('&', 610, 250);
    g.fillStyle = '#ffffff'; g.font = 'bold 230px Arial, Helvetica, sans-serif'; g.fillText('West', 330, 470);
  }, { repeat: false });
}
function numTex() { return canvasTex(256, 64, (g) => { g.clearRect(0, 0, 256, 64); g.fillStyle = '#ffffff'; g.font = 'bold 44px Arial'; g.fillText('1401', 70, 48); }, { repeat: false }); }
function mulchTex() { return canvasTex(256, 256, (g) => { const R = rng(5); g.fillStyle = '#4a3326'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1600; i++) { const v = R(); g.fillStyle = `rgb(${60 + v * 50 | 0},${40 + v * 30 | 0},${28 + v * 20 | 0})`; g.fillRect(R() * 256, R() * 256, 2 + R() * 6, 1 + R() * 2); } }); }
function stoneTex() { return canvasTex(256, 256, (g) => { const R = rng(9); g.fillStyle = '#8f8b84'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { const v = 190 + R() * 60 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.beginPath(); g.ellipse(R() * 256, R() * 256, 5 + R() * 9, 4 + R() * 6, R() * 3, 0, 7); g.fill(); } }); }
function farTex(brick) { // far LOD facade: one 8.3 m bay x 17.75 m
  return canvasTex(256, 512, (g) => {
    const y = (m) => 512 - (m / COPE) * 512;
    g.fillStyle = brick ? '#76635a' : '#d9d2c4'; g.fillRect(0, 0, 256, 512);
    g.fillStyle = '#3b3e43'; g.fillRect(0, y(BAND), 256, y(GF) - y(BAND)); g.fillRect(0, 0, 256, y(ROOF));
    g.fillStyle = brick ? '#62524b' : '#2a3038'; g.fillRect(0, y(3.6), 256, y(0.6) - y(3.6));
    for (let k = 0; k < NF; k++) { g.fillStyle = '#2b3138'; g.fillRect(brick ? 70 : 14, y(fy(k) + 2.55), brick ? 60 : 200, y(fy(k) + 0.8) - y(fy(k) + 2.55)); }
    if (!brick) for (let k = 0; k < NF; k++) { g.fillStyle = '#6d7176'; g.fillRect(14 + 2 * 40, y(fy(k) + 2.55), 40, y(fy(k) + 0.8) - y(fy(k) + 2.55)); }
  });
}

// offset a closed ring inward by d (mitred), using each edge's outward normal
function inset(ring, d) {
  const n = ring.length, F = ring.map((a, i) => makeFace(a, ring[(i + 1) % n], ring));
  return ring.map((_, i) => {
    const f0 = F[(i - 1 + n) % n], f1 = F[i];
    const p0 = [f0.A[0] - f0.n[0] * d, f0.A[1] - f0.n[1] * d], p1 = [f1.A[0] - f1.n[0] * d, f1.A[1] - f1.n[1] * d];
    const den = f0.u[0] * f1.u[1] - f0.u[1] * f1.u[0]; if (Math.abs(den) < 1e-6) return p1;
    const t = ((p1[0] - p0[0]) * f1.u[1] - (p1[1] - p0[1]) * f1.u[0]) / den;
    return [p0[0] + f0.u[0] * t, p0[1] + f0.u[1] * t];
  });
}

export async function build(G, zone) {
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const M = {
    panel: std({ map: panelTex(), roughness: 0.82 }),
    brick: std({ map: brickTex(), roughness: 0.92 }),
    dark: std({ color: 0x3b3e43, roughness: 0.55, metalness: 0.35 }),
    frame: std({ color: 0x2b2e32, roughness: 0.45, metalness: 0.4 }),
    span: std({ color: 0x6c7075, roughness: 0.5, metalness: 0.3 }),
    louvre: std({ color: 0xb7b9b7, roughness: 0.6, metalness: 0.2 }),
    glass: std({ map: glassAtlas(), roughness: 0.06, metalness: 0.25, envMapIntensity: 1.4 }),
    glassT: std({ color: 0x3a4650, roughness: 0.04, metalness: 0.7, transparent: true, opacity: 0.6, depthWrite: false, envMapIntensity: 1.8 }),
    inter: std({ map: interiorTex(), color: 0xa8a49c, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.9 }),
    ceil: std({ map: ceilTex(), emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.9 }),
    study: std({ map: studyTex(), emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.9 }),
    ifloor: std({ color: 0xbfae94, roughness: 0.6 }),
    roof: std({ color: 0xa8a8a2, roughness: 0.95 }),
    sign: std({ map: signTex(), transparent: true, alphaTest: 0.4, roughness: 0.4, metalness: 0.3, emissive: 0x332200, ...POFF }),
    num: std({ map: numTex(), transparent: true, alphaTest: 0.4, ...POFF }),
    conc: std({ map: tex('walk/concrete-albedo.jpg'), roughness: 0.95, ...POFF }),
    pav: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xd09a86, roughness: 0.9, ...POFF }),
    lawn: std({ map: tex('walk/grass-albedo.jpg'), color: 0xc8d8a8, roughness: 1 }),
    mulch: std({ map: mulchTex(), roughness: 1, ...POFF }),
    stone: std({ map: stoneTex(), roughness: 0.9, ...POFF }),
    shrub: std({ color: 0x4d6b2e, roughness: 0.9 }),
    shrub2: std({ color: 0x6b7d36, roughness: 0.9 }),
    grass: std({ color: 0x9a9a5a, roughness: 0.95 }), // ornamental grasses / perennials
    bench: std({ color: 0xb9b5ab, roughness: 0.9 }),
    black: std({ color: 0x1d1e20, roughness: 0.5, metalness: 0.5 }),
    yellow: std({ color: 0xe8c021, roughness: 0.5, metalness: 0.3 }),
    lamp: std({ color: 0xfff4d8, emissive: 0xfff0c8, emissiveIntensity: 0.6 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const FM = { farP: std({ map: farTex(false), roughness: 0.85 }), farB: std({ map: farTex(true), roughness: 0.9 }), farR: M.roof };
  const F = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  const KP = [1 / 2.4, 1 / FH, BAND], KB = [1 / 2.44, 1 / 1.632, 0];
  const R = rng(1401);

  // wall with rectangular holes (cells of a grid; uv continuous): holes [s0,y0,s1,y1]
  const holey = (buf, f, s0, s1, y0, y1, holes, k, o = 0) => {
    const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > s0 && h[0] < s1);
    const xs = [...new Set([s0, s1, ...hs.flatMap((h) => [Math.max(s0, h[0]), Math.min(s1, h[2])])])].sort((a, b) => a - b);
    const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
      const cs = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      if (hs.some((h) => cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3])) continue;
      fq(buf, f, xs[i], ys[j], xs[i + 1], ys[j + 1], o, k[0], k[1], k[2]);
    }
  };
  // reveals of a recessed opening (depth dep) in material buf
  const reveals = (buf, f, s0, y0, s1, y1, dep, o = 0) => { fRevS(buf, f, s0, y0, y1, o, o - dep); fRevS(buf, f, s1, y0, y1, o, o - dep); fRevY(buf, f, s0, s1, y0, o, o - dep); fRevY(buf, f, s0, s1, y1, o, o - dep); };
  const gq = (f, s0, y0, s1, y1, o, v) => { const u0 = (v % 4) / 4 + 0.01, u1 = u0 + 0.23, v0 = (v >> 2) / 2 + 0.01, v1 = v0 + 0.48; B.glass.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); };
  // ribbon of window slots ('W' window with PTAC louvre, 'G' grey spandrel), slot width w, set in an opening of depth dep
  const ribbonWin = (f, s0, y0, y1, slots, w = 1.3, dep = 0.14, lv = 0.42) => {
    const s1 = s0 + slots.length * w, o = -dep;
    reveals(B.frame, f, s0, y0, s1, y1, dep);
    for (let i = 0; i < slots.length; i++) {
      const a = s0 + i * w, b = a + w;
      if (slots[i] === 'G') fq(B.span, f, a, y0, b, y1, o + 0.02);
      else {
        gq(f, a, y0 + lv, b, y1, o, R() * 8 | 0);
        if (lv) fq(B.louvre, f, a, y0, b, y0 + lv, o + 0.01);
        const m = a + w * 0.6; fq(B.frame, f, m - 0.025, y0 + lv, m + 0.025, y1, o + 0.03);
      }
      if (i) fq(B.frame, f, a - 0.04, y0, a + 0.04, y1, o + 0.04);
    }
    for (const [p, q] of [[y0, y0 + 0.06], [y1 - 0.06, y1]]) fq(B.frame, f, s0, p, s1, q, o + 0.04);
    fq(B.frame, f, s0, y0, s0 + 0.06, y1, o + 0.04); fq(B.frame, f, s1 - 0.06, y0, s1, y1, o + 0.04);
    fBox(B.frame, f, s0 - 0.03, s1 + 0.03, -0.02, 0.05, y0 - 0.06, y0, 1); // sill flashing
  };
  // recessed storefront (glass at -dep) with an interior box (floor, ceiling, back wall, ends) dI deep
  const store = (f, s0, s1, door, dep = 0.4, dI = 5.5, ends = [true, true]) => {
    const y0 = 0.02, y1 = 4.15, o = -dep;
    fq(B.glassT, f, s0, 0.25, s1, y1 - 0.05, o);
    fq(B.dark, f, s0, y0, s1, 0.25, o + 0.02); // kick plate
    fq(B.dark, f, s0, y1 - 0.05, s1, GF, 0); // header to the band
    fRevS(B.dark, f, s0, y0, GF, 0, o); fRevS(B.dark, f, s1, y0, GF, 0, o); fRevY(B.dark, f, s0, s1, y1 - 0.05, 0, o);
    const n = Math.max(1, Math.round((s1 - s0) / 1.6)), w = (s1 - s0) / n;
    for (let i = 0; i <= n; i++) { const s = s0 + i * w; fq(B.frame, f, s - 0.04, 0.25, s + 0.04, y1 - 0.05, o + 0.03); }
    fq(B.frame, f, s0, 3.05, s1, 3.13, o + 0.03); fq(B.frame, f, s0, 0.22, s1, 0.28, o + 0.03);
    if (door) { // pair of doors in the middle bay with push bars
      const c = (s0 + s1) / 2; fBox(B.frame, f, c - 1.05, c + 1.05, o - 0.02, o + 0.06, 2.4, 2.5, 1);
      for (const s of [c - 1.05, c, c + 1.05]) fBox(B.frame, f, s - 0.05, s + 0.05, o - 0.02, o + 0.06, 0.02, 2.45, 1);
      fBox(B.black, f, c - 0.9, c - 0.15, o + 0.06, o + 0.1, 1.0, 1.05, 1); fBox(B.black, f, c + 0.15, c + 0.9, o + 0.06, o + 0.1, 1.0, 1.05, 1);
    }
    fq(B.ifloor, f, s0, y0, s1, y0, o); // (degenerate guard)
    B.ifloor.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y0, -dI), f.P(s0, y0, -dI), 0.5, 0.5);
    B.ceil.q(f.P(s0, 3.9, o), f.P(s1, 3.9, o), f.P(s1, 3.9, -dI), f.P(s0, 3.9, -dI), 0.25, 0.25);
    fq(B.inter, f, s0, y0, s1, 3.9, -dI, 1 / 8, 1 / 3.9, y0);
    if (ends[0]) fRevS(B.inter, f, s0 + 0.01, y0, 3.9, o, -dI, 0.1);
    if (ends[1]) fRevS(B.inter, f, s1 - 0.01, y0, 3.9, o, -dI, 0.1);
  };
  const punched = (f, s0, y0, s1, y1, lv = 0.42) => ribbonWin(f, s0, y0, y1, 'W'.repeat(Math.max(1, Math.round((s1 - s0) / 1.3))), (s1 - s0) / Math.max(1, Math.round((s1 - s0) / 1.3)), 0.16, lv);

  const n = RING.length, faces = RING.map((a, i) => makeFace(a, RING[(i + 1) % n], RING));
  let signFace = null;
  faces.forEach((f, ei) => {
    const L = f.L, zones = Z[ei].map(([a, b, t, g]) => ({ s0: a < 0 ? L + a : a, s1: b <= 0 ? L + b : b, t, g }));
    zones.forEach((z, zi) => {
      const { s0, s1, t, g } = z, W = s1 - s0, holesU = [], holesG = [];
      const endL = zi > 0, endR = zi < zones.length - 1;
      // ---- ground floor
      if (g === 'b') {
        const nW = Math.max(1, Math.floor((W - 1.2) / 3.3)), pad = (W - nW * 3.3) / 2;
        for (let k = 0; k < nW; k++) { const a = s0 + pad + k * 3.3 + 1.0; holesG.push([a, 1.0, a + 1.3, 3.1]); }
        holey(B.brick, f, s0, s1, 0, GF, holesG, KB);
        for (const h of holesG) punched(f, h[0], h[1], h[2], h[3], 0.4);
        fBox(B.dark, f, s0, s1, 0, 0.06, GF - 0.25, GF - 0.18, 1); // soldier-course shadow line
      } else store(f, s0, s1, g === 'l', 0.4, 5.5, [!endL || zones[zi - 1].g === 'b', !endR || zones[zi + 1].g === 'b']);
      // ---- dark band
      fq(B.dark, f, s0, GF, s1, BAND, 0.08); fRevY(B.dark, f, s0, s1, GF, 0, 0.08); fRevY(B.dark, f, s0, s1, BAND, 0, 0.08);
      // ---- upper floors
      if (t === 'P') {
        const nG = Math.max(1, Math.floor((W - 0.9) / 8.3)), gw = 6.5, rest = W - nG * 8.3 + 1.8, pad = rest / 2;
        const pats = ['WWGWW', 'WWWGW', 'WGWWW', 'WWWWG', 'GWWWW'];
        const colPat = Array.from({ length: nG }, () => pats[R() * pats.length | 0]);
        for (let k = 0; k < NF; k++) for (let c = 0; c < nG; c++) { const a = s0 + pad + c * 8.3; holesU.push([a, fy(k) + 0.8, a + gw, fy(k) + 2.55, colPat[c]]); }
        // narrow windows in wide leftover margins
        if (pad > 2.6) for (let k = 0; k < NF; k++) for (const a of [s0 + pad / 2 - 0.65, s1 - pad / 2 - 0.65]) holesU.push([a, fy(k) + 0.8, a + 1.3, fy(k) + 2.55, 'W']);
        holey(B.panel, f, s0, s1, BAND, ROOF, holesU, KP);
        for (const h of holesU) ribbonWin(f, h[0], h[1], h[3], h[4].length === 1 || R() > 0.1 ? h[4] : 'WWWWW');
        if (endL) fq(B.dark, f, s0 - 0.25, BAND, s0 + 0.25, ROOF, 0.03); // vertical joint where zones meet
      } else if (t === 'V' || t === 'U') { // U: all-panel variant (north wing), V: dark top floor (south courtyard)
        const nS = Math.max(1, Math.floor((W - 1.0) / 3.6)), pad = (W - nS * 3.6) / 2 + 1.05;
        for (let c = 0; c < nS; c++) { const a = s0 + pad + c * 3.6; holesU.push([a, BAND + 0.3, a + 1.5, ROOF - 0.2]); }
        if (t === 'V') { holey(B.panel, f, s0, s1, BAND, fy(3), holesU, KP); holey(B.dark, f, s0, s1, fy(3), ROOF, holesU, [1, 1, 0]); fBox(B.dark, f, s0, s1, 0, 0.12, fy(3) - 0.12, fy(3), 1); }
        else holey(B.panel, f, s0, s1, BAND, ROOF, holesU, KP);
        for (const [a, y0, b, y1] of holesU) {
          reveals(B.dark, f, a, y0, b, y1, 0.26);
          fq(B.span, f, a, y0, b, y1, -0.26); // grey spandrels between the stacked windows (es-0), behind the window units
          for (let k = 0; k < NF; k++) ribbonWin({ ...f, P: (s, y, o) => f.P(s, y, o - 0.08) }, a + 0.2, fy(k) + 0.7, fy(k) + 2.6, 'W', 1.1, 0.1, 0.4);
        }
      } else if (t === 'B') {
        holesU.push([s0 + 0.01, fy(3) + 0.3, s1 - 0.01, ROOF - 0.15]);
        const cols = W > 7 ? [s0 + 1.0, s1 - 2.2] : [s0 + (W - 1.2) / 2];
        for (let k = 0; k < 3; k++) for (const a of cols) holesU.push([a, fy(k) + 0.7, a + 1.2, fy(k) + 2.6]);
        holey(B.brick, f, s0, s1, BAND, ROOF, holesU, KB);
        for (const h of holesU.slice(1)) punched(f, h[0], h[1], h[2], h[3], 0.4);
        const [a, y0, b, y1] = holesU[0]; // glazed top floor: curtain wall
        reveals(B.dark, f, a, y0, b, y1, 0.3); fq(B.glassT, f, a, y0, b, y1, -0.3);
        fq(B.study, f, a, y0, b, y1, -3.2, 1 / 6, 1 / FH, fy(3)); B.ceil.q(f.P(a, y1, -0.3), f.P(b, y1, -0.3), f.P(b, y1, -3.2), f.P(a, y1, -3.2), 0.25, 0.25); B.dark.q(f.P(a, y0, -0.3), f.P(b, y0, -0.3), f.P(b, y0, -3.2), f.P(a, y0, -3.2), 1, 1);
        const nm = Math.max(1, Math.round((b - a) / 1.5)); for (let i = 0; i <= nm; i++) { const s = a + ((b - a) * i) / nm; fq(B.frame, f, s - 0.04, y0, s + 0.04, y1, -0.27); }
        fq(B.frame, f, a, y0 + 0.9, b, y0 + 0.97, -0.27);
        fBox(B.brick, f, s0, s1, 0, 0.1, BAND, BAND + 0.3, 1); // brick plinth course over the band
      } else if (t === 'T') { // brick sign tower, proud by 0.25 m, rising to 18.6 m
        const o = 0.25;
        fq(B.brick, f, s0, BAND, s1, TOWER, o, KB[0], KB[1], 0); fRevS(B.brick, f, s0, BAND, TOWER, 0, o); fRevS(B.brick, f, s1, BAND, TOWER, 0, o);
        fBox(B.brick, f, s0, s1, -8, 0, COPE - 0.05, TOWER, 1); fBox(B.dark, f, s0 - 0.06, s1 + 0.06, -8.06, o + 0.06, TOWER - 0.18, TOWER + 0.05, 1);
        fRevY(B.brick, f, s0, s1, BAND, 0, o);
        signFace = { f, s0, s1, o };
      } else if (t === 'G') { // glass stack: curtain wall over floors 1-4, slabs and a lit study-room backdrop 3 m inside
        const a = s0, b = s1, y0 = BAND, y1 = ROOF, o = -0.12, dI = 3.0;
        fq(B.glassT, f, a, y0, b, y1, o);
        fq(B.study, f, a, y0, b, y1, -dI, 1 / 6, 1 / FH, BAND);
        for (let k = 0; k <= NF; k++) { const y = fy(k); fq(B.dark, f, a, y - 0.12, b, y + 0.34, 0.02); B.dark.q(f.P(a, y, o), f.P(b, y, o), f.P(b, y, -dI), f.P(a, y, -dI), 1, 1); }
        const nm = Math.max(1, Math.round((b - a) / 1.55)); for (let i = 0; i <= nm; i++) { const s = a + ((b - a) * i) / nm; fBox(B.frame, f, s - 0.05, s + 0.05, o, 0.06, y0, y1, 1); }
        if (!endL || zones[zi - 1].t !== 'G') fRevS(B.dark, f, a + 0.02, y0, y1, o, -dI);
        if (!endR || zones[zi + 1].t !== 'G') fRevS(B.dark, f, b - 0.02, y0, y1, o, -dI);
      }
      // ---- coping (dark metal), the tower has its own
      if (t !== 'T') { fq(B.dark, f, s0, ROOF, s1, COPE, 0.06); fRevY(B.dark, f, s0, s1, ROOF, 0, 0.06); }
      // ---- far LOD skin
      const fb = t === 'B' || t === 'T' ? F.farB : F.farP;
      fq(fb, f, s0, 0, s1, COPE, 0, 1 / 8.3, 1 / COPE, 0);
    });
  });
  // ---- sign "3rd & West" on the tower's plaza face, door number over the entrance
  if (signFace) {
    const { f, s0, s1, o } = signFace, w = Math.min(6.6, s1 - s0 - 1.4), a = s0 + 0.6, y0 = TOWER - 1.0 - w * 0.75;
    const UV = [[0, 0], [1, 0], [1, 1], [0, 1]]; // sign textures are clamped: uv 0..1 over the quad
    B.sign.q(f.P(a, y0, o + 0.03), f.P(a + w, y0, o + 0.03), f.P(a + w, y0 + w * 0.75, o + 0.03), f.P(a, y0 + w * 0.75, o + 0.03), 1, 1, UV);
    const c = (s0 + s1) / 2; B.num.q(f.P(c - 0.7, 2.62, -0.36), f.P(c + 0.7, 2.62, -0.36), f.P(c + 0.7, 2.97, -0.36), f.P(c - 0.7, 2.97, -0.36), 1, 1, UV);
  }
  // ---- roof: membrane inside a 0.3 m parapet, coping cap, rooftop units
  const inner = inset(RING, 0.3);
  fillPoly(B.roof, inner, ROOF + 0.05, 0.3); fillPoly(F.farR, RING, COPE, 0.3);
  inner.forEach((p, i) => { const q = inner[(i + 1) % n], a = RING[i], b = RING[(i + 1) % n];
    B.dark.q([p[0], ROOF + 0.05, p[1]], [q[0], ROOF + 0.05, q[1]], [q[0], COPE, q[1]], [p[0], COPE, p[1]], 1, 1);
    B.dark.q([a[0], COPE, a[1]], [b[0], COPE, b[1]], [q[0], COPE, q[1]], [p[0], COPE, p[1]], 1, 1); });
  for (const [x, z, w, d] of [[-1375, 30, 3.5, 2.4], [-1375, 60, 3.5, 2.4], [-1340, 9, 4, 2.6], [-1310, 8.5, 3, 2.4], [-1330, 85, 4, 2.6], [-1300, 84.5, 3, 2.4], [-1283, 70, 2.4, 3.5], [-1325, 47, 3, 2.2]]) {
    aBox(B.roof, x - w / 2, ROOF, z - d / 2, x + w / 2, ROOF + 1.5, z + d / 2, 0.5); aBox(F.farR, x - w / 2, COPE, z - d / 2, x + w / 2, ROOF + 1.5, z + d / 2, 0.5);
    aBox(B.dark, x - w / 2 + 0.3, ROOF + 1.5, z - 0.6, x - w / 2 + 1.5, ROOF + 1.7, z + 0.6, 1);
  }

  // ---------------------------------------------------------------- site
  const Y = 0.03;
  // lawn over both courtyards and the plaza (inner ring D..M closed along McCutcheon)
  const court = [...RING.slice(3, 13), [-1271, 16.4], [-1271, 36.9]];
  fillPoly(B.lawn, court, 0.015, 0.25);
  // entrance plaza (brick pavers) and the amenity patio along the middle bar (scb-13)
  fillPoly(B.pav, [[-1284, 16.6], [-1271, 16.6], [-1271, 36.7], [-1284, 37.1]], Y, 0.5);
  fillPoly(B.pav, [[-1284, 37.1], [-1305.7, 37.9], [-1333, 41.7], [-1334, 34.6], [-1306, 30.8], [-1284, 30.2]], Y, 0.5);
  // walks: plaza -> west through the courtyard -> gap -> south courtyard spine (folder photo, es-0)
  const walks = [[[[-1284, 24.5], [-1293, 23.4], [-1302, 24.0], [-1310, 25.6], [-1318, 26.4], [-1326, 25.8], [-1334, 27.6], [-1350, 32], [-1357, 41], [-1357, 58], [-1351, 66], [-1296, 66.3]], 2.8], [[[-1310, 25.6], [-1309, 22.5], [-1312, 19.6]], 2.2], [[[-1340, 29.5], [-1341, 25], [-1345, 19.8]], 2.2]];
  for (const [pts, w] of walks) ribbon(B.conc, pts, w, Y + 0.005, 0.4);
  // perimeter walks out to the street sidewalks at the entrances
  ribbon(B.conc, [[-1330, 1.0], [-1330, -6]], 2.4, Y, 0.4);
  ribbon(B.conc, [[-1383, 47], [-1390, 47]], 2.4, Y, 0.4);
  // planting beds (mulch) with shrubs, and white-stone dry creeks with stepping slabs
  const beds = [
    [[[-1285, 19.6], [-1292, 19.2], [-1299, 20.2], [-1306, 19.6]], 4.4], [[[-1314, 20.6], [-1321, 19.8], [-1328, 21.0], [-1336, 20.2]], 4.4], [[[-1348, 20.8], [-1356, 21.6], [-1364, 21.0]], 4.4],
    [[[-1286, 28.6], [-1294, 28.2], [-1302, 28.9], [-1310, 29.3], [-1320, 30.2], [-1331, 31.8]], 2.6], [[[-1336, 37], [-1352, 46], [-1352, 55]], 3.0],
    [[[-1296, 60.5], [-1345, 61.3]], 5.0], [[[-1296, 72.2], [-1364, 72.8]], 5.4], [[[-1361, 50], [-1362, 30]], 4.0],
  ];
  for (const [pts, w] of beds) ribbon(B.mulch, pts, w, Y + 0.002, 0.3);
  // foundation beds along the street faces
  const outerBeds = [[[[-1290, -1.4], [-1378, -0.1]], 2.6], [[[-1385.3, 8], [-1384.6, 86]], 2.6], [[[-1380, 93.6], [-1281, 93.4]], 2.6], [[[-1273.4, 58], [-1273.1, 88]], 2.4]];
  for (const [pts, w] of outerBeds) ribbon(B.mulch, pts, w, Y + 0.002, 0.3);
  const creeks = [[[-1318, 18.6], [-1321, 22], [-1319, 26], [-1323, 30], [-1321, 33.6]], [[-1300, 59.6], [-1312, 61.8], [-1324, 59.8], [-1338, 61.6]], [[-1345, 72.4], [-1332, 70.6], [-1318, 73], [-1304, 71.2]]];
  for (const c of creeks) ribbon(B.stone, c, 1.3, Y + 0.006, 0.4);
  for (const [x, z, yaw] of [[-1320, 24.8, 0.1], [-1321.5, 26.4, 0.1], [-1312, 64.0, 0], [-1314, 64.2, 0]]) rBox(B.bench, x, z, 0.9, 0.35, yaw, 0, 0.12, 1);
  // shrubs and perennials in every bed
  const segD = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const offWalk = (x, z) => { let d = 1e9; for (const [pts] of walks) for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segD(x, z, pts[i], pts[i + 1])); return d; };
  const shrubIn = (pts, w, dens) => { for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], Ls = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / Ls, nz = (x1 - x0) / Ls;
    for (let t = 0.4; t < Ls; t += dens * (0.7 + R() * 0.6)) { const off = (R() - 0.5) * (w - 0.6), x = x0 + ((x1 - x0) * t) / Ls + nx * off, z = z0 + ((z1 - z0) * t) / Ls + nz * off, r = 0.18 + R() * (w > 4 ? 0.34 : 0.24), k = R();
      if (offWalk(x, z) < 1.6 + r) continue;
      blob(k < 0.45 ? B.shrub : k < 0.8 ? B.shrub2 : B.grass, [x, r * 0.55, z], r, r * (k < 0.8 ? 0.8 : 1.5), r, R); } } };
  for (const [pts, w] of beds) { shrubIn(pts, w, w > 4 ? 0.2 : 0.32); if (w > 4) shrubIn(pts, w, 0.5); }
  for (const [pts, w] of outerBeds) shrubIn(pts, w, 0.8);
  // bistro tables + yellow chairs on the patio (scb-13), concrete bench blocks
  for (let i = 0; i < 9; i++) {
    const x = -1288 - i * 4.6 + (R() - 0.5), z = 33.4 + i * 0.32 + (R() - 0.5) * 1.5;
    vCyl(B.black, x, z, 0.035, 0, 0.72, 6); vCyl(B.black, x, z, 0.36, 0.72, 0.75, 12); vCyl(B.black, x, z, 0.25, 0, 0.03, 8);
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + R(), cx = x + Math.cos(a) * 0.62, cz = z + Math.sin(a) * 0.62;
      rBox(B.yellow, cx, cz, 0.21, 0.21, -a, 0.44, 0.47, 1);
      const bx = cx + Math.cos(a) * 0.2, bz = cz + Math.sin(a) * 0.2; rBox(B.yellow, bx, bz, 0.02, 0.2, -a, 0.47, 0.82, 1);
      for (const [dx, dz] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) vCyl(B.yellow, cx + dx, cz + dz, 0.012, 0, 0.45, 4); }
  }
  for (const [x, z, yaw] of [[-1296, 26.6, 0.02], [-1326, 28.4, 0.08], [-1356, 49, 1.57], [-1330, 66.3 + 1.9, 0], [-1280, 30.5, 1.57], [-1279.5, 21.5, 1.57]]) rBox(B.bench, x, z, 1.1, 0.32, yaw, 0, 0.45, 1);
  // lamps: tall plaza poles at the entrance (scb-05) and black post lights along the walks (scb-13)
  const pole = (x, z, h, r = 0.07) => { vCyl(B.black, x, z, r, 0, h, 8); vCyl(B.black, x, z, 0.26, h, h + 0.12, 12); vCyl(B.lamp, x, z, 0.22, h - 0.04, h, 12); };
  for (const [x, z] of [[-1274, 18.5], [-1278.5, 35], [-1300, 22]]) pole(x, z, 6.2, 0.09);
  for (const [x, z] of [[-1322, 23.3], [-1338, 29.4], [-1355, 36], [-1358.8, 52], [-1340, 67.9], [-1320, 64.6], [-1302, 67.9]]) { vCyl(B.black, x, z, 0.06, 0, 3.8, 8); vCyl(B.black, x, z, 0.13, 3.3, 3.9, 10); vCyl(B.lamp, x, z, 0.1, 3.4, 3.8, 10); }
  for (const [x, z] of [[-1286, 22.6], [-1286, 26.4], [-1305, 23.6], [-1305, 27.0]]) { vCyl(B.black, x, z, 0.08, 0, 0.9, 8); vCyl(B.lamp, x, z, 0.06, 0.75, 0.86, 8); }
  // bike racks with bikes along the south block's street face and by the north wing (scb-06)
  const bike = (x, z, yaw, col) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, y) => [x + c * u, y, z + s * u];
    for (const u of [-0.52, 0.52]) { // wheels: 12-gon tubes
      for (let k = 0; k < 12; k++) { const a0 = (k / 12) * Math.PI * 2, a1 = ((k + 1) / 12) * Math.PI * 2, r = 0.34;
        tube(B.black, P(u + Math.cos(a0) * r, 0.34 + Math.sin(a0) * r), P(u + Math.cos(a1) * r, 0.34 + Math.sin(a1) * r), 0.022, 4); }
    }
    for (const [a, b] of [[[-0.52, 0.34], [-0.05, 0.36]], [[-0.05, 0.36], [0.4, 0.78]], [[-0.05, 0.36], [-0.18, 0.84]], [[-0.18, 0.84], [0.4, 0.78]], [[0.4, 0.78], [0.52, 0.34]], [[-0.52, 0.34], [-0.18, 0.84]]]) tube(col, P(a[0], a[1]), P(b[0], b[1]), 0.022, 4);
    tube(B.black, P(0.4, 0.78), P(0.38, 0.98), 0.02, 4); const hx = [x + c * 0.38, z + s * 0.38]; tube(B.black, [hx[0] - s * 0.28, 0.98, hx[1] + c * 0.28], [hx[0] + s * 0.28, 0.98, hx[1] - c * 0.28], 0.018, 4);
    rBox(B.black, x + c * -0.2, z + s * -0.2, 0.13, 0.05, -yaw, 0.86, 0.92, 1);
  };
  const bikeCols = [B.black, B.span, B.yellow, B.frame, B.dark];
  for (let i = 0; i < 12; i++) { const z = 40.5 + i * 0.95; tube(B.black, [-1272.2, 0, z], [-1272.2, 0.85, z], 0.03, 6); if (R() < 0.75) bike(-1272.5 + (R() - 0.5) * 0.1, z + 0.3, Math.PI + (R() - 0.5) * 0.1, bikeCols[R() * 5 | 0]); }
  tube(B.black, [-1272.2, 0.85, 40.5], [-1272.2, 0.85, 51], 0.03, 6);
  for (let i = 0; i < 7; i++) { const z = 3 + i * 0.95; tube(B.black, [-1280.6, 0, z], [-1280.6, 0.85, z], 0.03, 6); if (R() < 0.8) bike(-1280.9, z + 0.3, Math.PI, bikeCols[R() * 5 | 0]); }
  // young trees (2025 planting): courtyards, plaza, street rows on 3rd St and McCutcheon
  const T = [
    [-1290, 20.5, 'linden'], [-1302, 20.6, 'pear'], [-1330, 21.2, 'linden'], [-1356, 21.4, 'maple'], [-1314, 30.9, 'pear'], [-1326, 32.6, 'locust'],
    [-1346, 41, 'linden'], [-1362, 38, 'maple'], [-1350, 52, 'pear'], [-1305, 61.6, 'locust'], [-1330, 60.8, 'linden'], [-1310, 73.2, 'pear'], [-1340, 72.4, 'maple'], [-1358, 73.4, 'linden'],
    [-1276, 25, 'pear'], [-1286.5, 33.5, 'linden'],
    ...[-1290, -1302, -1314, -1326, -1338, -1350, -1362, -1374].map((x) => [x, -4.2, 'linden']),
    ...[48, 60, 72, 84].map((z) => [-1270.2, z, 'maple']),
  ];
  const trees = buildWalkTrees({ trees: T.map(([x, z, sp]) => ({ x, z, sp, scale: 0.3 + R() * 0.07 })) }); // 2025 saplings, ~4-5 m
  trees.name = 'tw_trees';

  // ---------------------------------------------------------------- assemble
  const near = new Group(), far = new Group();
  for (const b of Object.values(B)) if (b.p.length) near.add(b.mesh());
  for (const b of Object.values(F)) if (b.p.length) far.add(b.mesh());
  far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera, isFar) => { trees.visible = !isFar || true; trees.update?.(camera); });
  group.add(near, far, pump, trees);
  const tris = sumTris(B), trisFar = sumTris(F);
  return { id: ID, group, solids: [RING.map(([x, z]) => [x, z])], update() {}, stats: { tris, trisFar, draws: near.children.length, drawsFar: far.children.length, trees: T.length } };
}
