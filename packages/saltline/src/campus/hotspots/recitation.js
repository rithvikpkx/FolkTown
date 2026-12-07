// Recitation Building (1923, Robert Frost Daggett), renamed Helen B. Schleman Hall in December 2022. West side of Memorial Mall.
// build(G, zone) -> { id, group, solids, clear, footprints, replaces, floor, view, stats }. Hero exterior, academic-core (alt) team.
//
// Measurements (reference/alt/recitation: notes.md, 13 photos, aerial-esri; OSM way/117147167 = the eave outline; LiDAR deck 18.4 m):
//   local frame: x east (the Oval Drive front is +x), z south; centre (-96.52, 164.6), yaw 0.0207 (east face dx 0.58 over dz 28).
//   walls sit 1.2 m inside the OSM ring: end pavilions x -11.6..11.65, |z| 15.2..26.09; centre range east wall x 8.86 (pavilions
//   project 2.79 m), west side steps to x -10.03 (|z| 8.6..15.2) and x -8.42 (|z| < 8.6).
//   Three storeys of dark red-brown tapestry brick on a smooth limestone base; limestone belt course (4.3-4.95), olive-bronze
//   multi-light steel sash, limestone architrave, rosette frieze, big dentils and cornice under a 1.2 m dark eave (14.45).
//   One continuous hipped red clay barrel-tile ring (run 6.6 m, deck 18.45) with valleys at the re-entrant corners around a flat
//   membrane deck with three skylights. Corners are plain brick (no limestone corner pilasters).
//   East: pavilions 3 wide windows per floor; centre range 10 bays at 2.82 m with carved corbels on every pier; two limestone
//   porches under bays 1 and 10 (Ionic columns, "RECITATION BVILDING" frieze between wreath shields, dentils, low pediment,
//   attic block); the south porch carries the HELEN B. SCHLEMAN HALL panel. Flanks: 3 narrow bays between 4 brick pilaster strips.
//   West: flat-topped porch with a stone urn-baluster balcony under the tall round-arched stair window (keystone, tablet).
import { packPlain } from './lib/alt-academic-core-pack.js';
import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial } from 'three';
import { fillPoly, std, tex } from './lib/common.js';
import { Kit, T, pbr, flat, glassMat, parallaxGlass, wallEdges, lodRoot, cv, ctex, hasDOM, archHead, fanMuntins, shrubCluster, offsetRing } from './lib/g3-southwest-kit.js';
import { lathe, column } from './lib/alt-academic-core-classical.js';
import { spanishTileTexture, capRoll } from './lib/alt-academic-core-tile.js';
import { tileRing, prismX } from './lib/alt-academic-core-recitation-roof.js';
import { liftMaterial } from './lib/alt-academic-core-leaflift.js';
import { createInterior, runPlan } from './lib/interior-kit.js';
import { clearArchGlassMaterial } from './lib/glass.js';
import { recPlan, recInteriorMats, recShellSolids, REC } from './lib/alt-academic-core-recitation-interior.js';

const ID = 'recitation';
const OSM = 'way/117147167';
const C0 = -96.52, C1 = 164.6, TH = 0.0207, CO = Math.cos(TH), SI = Math.sin(TH);
const W = (x, z) => [C0 + x * CO + z * SI, C1 - x * SI + z * CO]; // local -> world (matches Group rotation.y = TH)
const L = (X, Z) => { const dx = X - C0, dz = Z - C1; return [dx * CO - dz * SI, dx * SI + dz * CO]; }; // world -> local
const FAR = 250;

// ---- plan (local) ----
const XE = 11.65, XC = 8.86, ZN = 26.09, ZP = 15.2, XWP = -11.6, XWS = -10.03, ZS = 8.6, XWC = -8.42;
const RING = [[XWP, -ZN], [XE, -ZN], [XE, -ZP], [XC, -ZP], [XC, ZP], [XE, ZP], [XE, ZN], [XWP, ZN], [XWP, ZP], [XWS, ZP], [XWS, ZS], [XWC, ZS],
  [XWC, -ZS], [XWS, -ZS], [XWS, -ZP], [XWP, -ZP]];
const OH = 1.2, EAVE_Y = 14.45, RUN = 6.6, SLOPE = 4.0 / 6.6;
// ---- elevations ----
const BASE = 1.2, BELT0 = 4.3, BELT1 = 4.95, ARC0 = 12.75, FRZ0 = 13.05, FRZ1 = 13.75, DEN1 = 14.0, COR1 = 14.3;
const GF = [1.35, 4.0], F2 = [5.4, 8.4], F3 = [9.4, 12.35]; // R2: windows enlarged to the photos (coordinator: larger sash)
const BAYS = [-12.69, -9.87, -7.05, -4.23, -1.41, 1.41, 4.23, 7.05, 9.87, 12.69];
const EP = [-12.69, 12.69], WPZ = 4.0; // east porch centres (z), west porch centre (z)
const BAR = { P: 0.3, A: 0.085, seg: 6 };

const rep = (m, sx, sy = sx) => { for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].repeat.set(sx, sy); return m; };

// ================= canvas textures =================
function speckle(g, w, h, n, seed, a = 0.06) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(60,50,40,${a * r()})` : `rgba(255,250,235,${a * r()})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
}
// porch frieze: incised Roman capitals "RECITATION BVILDING" between laurel-wreath shields (east-porch-inscription photo)
function inscTexture() {
  if (!hasDOM) return null;
  const w = 1024, h = 112, c = cv(w, h), g = c.getContext('2d');
  g.fillStyle = '#d8d1c0'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2500, 7);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 60px "Times New Roman", Times, Georgia, serif';
  if ('letterSpacing' in g) g.letterSpacing = '7px';
  const tx = 'RECITATION  BVILDING';
  g.fillStyle = 'rgba(255,252,242,0.85)'; g.fillText(tx, w / 2 + 2, h / 2 + 4);
  g.fillStyle = '#6f675a'; g.fillText(tx, w / 2, h / 2 + 2);
  for (const cx of [64, w - 64]) {
    // wreath: two arcs of leaves around an oval shield
    g.strokeStyle = '#8a8172'; g.lineWidth = 5;
    for (let k = 0; k < 14; k++) { const a = Math.PI * 0.6 + (k / 13) * Math.PI * 1.8, x = cx + Math.cos(a) * 34, y = h / 2 + Math.sin(a) * 42; g.beginPath(); g.ellipse(x, y, 5, 9, a, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = '#cbc3b1'; g.beginPath(); g.ellipse(cx, h / 2, 22, 30, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#a39a89'; g.lineWidth = 3; g.stroke();
    g.fillStyle = 'rgba(255,250,240,0.5)'; g.beginPath(); g.ellipse(cx - 5, h / 2 - 7, 9, 13, 0, 0, Math.PI * 2); g.fill();
  }
  return ctex(c);
}
// main frieze: smooth limestone with a carved rosette every half bay (window-bays-corbels-frieze photo)
function friezeTexture() {
  if (!hasDOM) return null;
  const w = 128, h = 64, c = cv(w, h), g = c.getContext('2d');
  g.fillStyle = '#dbd4c3'; g.fillRect(0, 0, w, h); speckle(g, w, h, 300, 11);
  const cx = w / 2, cy = h * 0.55;
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.fillStyle = '#bdb4a2'; g.beginPath(); g.ellipse(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, 4, 2.4, a, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#a99f8c'; g.beginPath(); g.arc(cx, cy, 2.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,250,240,0.6)'; g.fillRect(0, 0, w, 3);
  g.fillStyle = 'rgba(80,70,60,0.25)'; g.fillRect(0, h - 3, w, 3);
  return ctex(c);
}
function signTexture() {
  if (!hasDOM) return null;
  const w = 256, h = 192, c = cv(w, h), g = c.getContext('2d');
  g.fillStyle = '#141414'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#8a7a50'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#f2efe6'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 30px Helvetica, Arial, sans-serif'; g.fillText('HELEN B.', w / 2, 58); g.fillText('SCHLEMAN', w / 2, 96); g.fillText('HALL', w / 2, 134);
  g.font = '400 13px Helvetica, Arial, sans-serif'; g.fillStyle = '#c9b77a'; g.fillText('PURDUE UNIVERSITY', w / 2, 166);
  return ctex(c);
}
function decalTexture() { // door sticker: white panel, dark text (east-porch-closeup)
  if (!hasDOM) return null;
  const w = 256, h = 100, c = cv(w, h), g = c.getContext('2d');
  g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1d1d1f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 30px Helvetica, Arial, sans-serif';
  g.fillText('Recitation Building', w / 2, h / 2);
  return ctex(c);
}
// far LOD facade: one 2.85 m bay per u tile, -0.3..14.3 per v tile
function farFacadeTexture() {
  if (!hasDOM) return null;
  const H = 14.6, px = 64, py = 328, c = cv(px, py), g = c.getContext('2d'), Y = (y) => py * (1 - (y + 0.3) / H);
  g.fillStyle = '#5e3e39'; g.fillRect(0, 0, px, py);
  g.fillStyle = '#cfc8b6'; g.fillRect(0, Y(BASE), px, py - Y(BASE));
  const band = (a, b, col) => { g.fillStyle = col; g.fillRect(0, Y(b), px, Math.max(2, Y(a) - Y(b))); };
  band(BELT0, BELT1, '#d8d1bf'); band(ARC0, FRZ0, '#ddd6c5'); band(FRZ0, FRZ1, '#d2cab8'); band(FRZ1, DEN1, '#b9b09e'); band(DEN1, COR1, '#e2dbca');
  for (let x = 0; x < px; x += 7) { g.fillStyle = '#8e8676'; g.fillRect(x + 4, Y(DEN1) + 1, 3, Y(FRZ1) - Y(DEN1) - 2); }
  const win = (w, v0, v1) => {
    const ww = (w / 2.85) * px, x0 = (px - ww) / 2;
    g.fillStyle = '#ded7c6'; g.fillRect(x0 - 2, Y(v0), ww + 4, 3);
    g.fillStyle = '#d6d2c4'; g.fillRect(x0, Y(v1), ww, Y(v0) - Y(v1));
    g.fillStyle = '#34404a'; const n = 4, m = 5, gw = (ww - 2) / n, gh = (Y(v0) - Y(v1) - 2) / m;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) g.fillRect(x0 + 1.5 + i * gw, Y(v1) + 1.5 + j * gh, gw - 1.2, gh - 1.2);
  };
  win(2.0, ...GF); win(2.0, ...F2); win(2.0, ...F3);
  return ctex(c);
}

export async function build(G, zone) {
  // ================= materials =================
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const limePT = T('hifi/academic-core/limep-col.jpg'); limePT.repeat.set(1 / 2.5, 1 / 2.5);
  const hedgeT = tex('walk/grass-albedo.jpg'); hedgeT.repeat.set(1.1, 1.1);
  const farT = farFacadeTexture(); if (farT) { farT.repeat.set(1 / 2.85, 1 / 14.6); farT.offset.set(0, 0.3 / 14.6); }
  const frzT = friezeTexture(); if (frzT) { frzT.repeat.set(1 / 1.41, 1 / (FRZ1 - FRZ0)); frzT.offset.set(0, -FRZ0 / (FRZ1 - FRZ0)); }
  const M = {
    // the photos show a mid red-brown brick; without the lift the shaded faces read near-black brown
    brick: liftMaterial(rep(pbr('hifi/academic-core/brick', { ns: 0.9, color: 0xa8b4bc }), 1 / 1.4), { gain: 1.7, through: 0 }),
    // the photos show a warm cream Bedford limestone; unlifted the porch read grey-green
    limeP: liftMaterial(std({ map: limePT, roughness: 0.85, color: 0xffe9dd }), { gain: 1.3, through: 0.22 }), // R9: less sky gain, more neutral fill: warm cream (#d9d2c0) not green-grey
    frz: liftMaterial(std({ map: frzT, roughness: 0.85, color: 0xffeee6 }), { gain: 1.25, through: 0.2 }),
    insc: std({ map: inscTexture(), roughness: 0.85 }),
    sign: std({ map: signTexture(), roughness: 0.45, metalness: 0.1 }),
    decal: std({ map: decalTexture(), roughness: 0.4, ...POFF }),
    glass: parallaxGlass({ color: 0x7d8a92, room: [2.8, 3.4, 5.0], lit: 0.4, blinds: 0.35, fresnel: 1.2, seed: 71, name: 'rc_glass' }),
    sash: liftMaterial(flat(0xe6e2d6, { roughness: 0.55 }), { gain: 1.5, through: 0 }), // light painted muntins
    glassD: glassMat({ color: 0x1b2026, roughness: 0.1, metalness: 0.6 }),
    // door and transom glass: the windows' sky-reflecting tint, no blinds (east-porch-closeup)
    glassDoor: parallaxGlass({ color: 0x56616a, room: [2.4, 3.4, 6.0], lit: 0.05, blinds: 0, fresnel: 1.6, seed: 73, name: 'rc_doorglass' }), // R9: darker, barely lit inside
    frame: liftMaterial(flat(0x948e74, { roughness: 0.6, metalness: 0.1 }), { gain: 1.5, through: 0 }), // lighter olive-bronze outer frame
    frameD: flat(0x9a8660, { roughness: 0.55, metalness: 0.2 }),
    louvre: flat(0x8c8c88, { roughness: 0.7 }),
    tileB: std({ map: spanishTileTexture({ seed: 41, hue: [6, 16], sat: [40, 54], lit: [36, 48] }), roughness: 0.8 }),
    deck: flat(0x9d9b95, { roughness: 0.95 }),
    metal: flat(0x8d9092, { roughness: 0.5, metalness: 0.5 }),
    pull: liftMaterial(flat(0xd8d4c8, { roughness: 0.35, metalness: 0.3 }), { gain: 1.6, through: 0 }), // brushed door pulls
    skyG: glassMat({ color: 0x2a3138, roughness: 0.15, metalness: 0.5 }),
    copper: flat(0x3d2e27, { roughness: 0.6, metalness: 0.2 }),
    soffit: flat(0x3b2f27, { roughness: 0.9 }),
    iron: flat(0x1c1c1c, { roughness: 0.5, metalness: 0.4 }),
    hyd: flat(0xd9a21b, { roughness: 0.6 }),
    lampG: std({ color: 0xfff1d0, emissive: new Color(0x6a5a3a), roughness: 0.3 }),
    hedge: std({ map: hedgeT, color: 0x7f9a52, roughness: 1 }),
    mulch: std({ color: 0x3f2c20, roughness: 1, ...POFF }),
    conc: std({ color: 0xbdb8ae, roughness: 0.95, ...POFF }),
    pave: std({ color: 0xa8a197, roughness: 0.95, ...POFF }),
    farBrick: std({ map: farT, roughness: 0.95 }),
    corn: flat(0xddd6c6, { roughness: 0.8 }),
    tileF: flat(0x9a6250, { roughness: 0.85 }),
    roofF: flat(0x9a9892, { roughness: 0.95 }),
  };
  // enterable ground floor: glass into the built rooms (G = windows, T = east door transoms) swaps to clear while the
  // interior is shown; the east door leaves (E buckets) hide then (the interior draws them standing open)
  M.glassG = parallaxGlass({ color: 0x7d8a92, room: [2.8, 3.4, 5.0], lit: 0.4, blinds: 0.35, fresnel: 1.2, seed: 71, name: 'rc_glassG' });
  M.glassT = parallaxGlass({ color: 0x56616a, room: [2.4, 3.4, 6.0], lit: 0.05, blinds: 0, fresnel: 1.6, seed: 73, name: 'rc_doorglassT' });
  Object.assign(M, { frameE: M.frameD, pullE: M.pull, decalE: M.decal, glassE: M.glassDoor });
  const K = new Kit(M), F = new Kit(M), GK = new Kit(M);
  const solids = [];
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const Wr = (p) => p.map(([x, z]) => W(x, z));
  const near1 = (a, b) => Math.abs(a - b) < 0.02;

  // ================= brick facades =================
  const faceBox = (fc, mat, a0, a1, y0, y1, d0, d1, opt) => {
    const p0 = fc.plane + fc.n * d0, p1 = fc.plane + fc.n * d1, lo = Math.min(p0, p1), hi = Math.max(p0, p1);
    if (fc.fz) K.box(mat, Math.min(a0, a1), y0, lo, Math.max(a0, a1), y1, hi, opt); else K.box(mat, lo, y0, Math.min(a0, a1), hi, y1, Math.max(a0, a1), opt);
  };
  const corbel = (fc, c) => {
    faceBox(fc, 'limeP', c - 0.15, c + 0.15, 11.95, 12.2, 0, 0.1);
    faceBox(fc, 'limeP', c - 0.22, c + 0.22, 12.2, 12.55, 0, 0.17);
    faceBox(fc, 'limeP', c - 0.27, c + 0.27, 12.55, ARC0, 0, 0.24);
  };
  const faces = [];
  for (const e of wallEdges(RING)) {
    const fz = Math.abs(e.n[1]) > 0.5, ax = fz ? 0 : 1, plane = fz ? e.a[1] : e.a[0], n = Math.sign(fz ? e.n[1] : e.n[0]);
    const t = (e.b[ax] - e.a[ax]) / e.L, uOf = (c) => (c - e.a[ax]) * t, lo = Math.min(e.a[ax], e.b[ax]), hi = Math.max(e.a[ax], e.b[ax]);
    const fc = { e, fz, ax, plane, n, uOf, lo, hi, mid: (lo + hi) / 2, O: [], corb: [], pil: [] };
    if (fz && near1(Math.abs(plane), ZN)) fc.sec = 'flank';
    else if (!fz && near1(plane, XE)) fc.sec = 'pavE';
    else if (!fz && near1(plane, XWP)) fc.sec = 'pavW';
    else if (!fz && near1(plane, XC)) fc.sec = 'cenE';
    else if (!fz && near1(plane, XWS)) fc.sec = 'step';
    else if (!fz && near1(plane, XWC)) fc.sec = 'cenW';
    else if (fz && near1(Math.abs(plane), ZP) && lo > 0) fc.sec = 'retE';
    else fc.sec = 'stub';
    const all3 = (c, w, o = {}) => { for (const [v0, v1] of [GF, F2, F3]) fc.O.push({ c, w, v0, v1, ...o }); };
    const sg = Math.sign(fc.mid);
    switch (fc.sec) {
      case 'pavE': case 'pavW': for (const k of [-2.85, 0, 2.85]) all3(sg * 20.645 + k, 2.2); break;
      case 'retE': for (const [v0, v1] of [F2, F3]) fc.O.push({ c: 10.35, w: 0.8, v0, v1 }); break;
      case 'cenE':
        for (const b of BAYS) {
          fc.O.push({ c: b, w: 2.0, v0: F3[0], v1: F3[1] });
          fc.O.push(Math.abs(b) > 12 ? { c: b, w: 2.0, v0: 6.55, v1: F2[1] } : { c: b, w: 2.0, v0: F2[0], v1: F2[1] });
          if (Math.abs(b) < 8) fc.O.push({ c: b, w: 2.0, v0: GF[0], v1: GF[1], g: 1 });
          else if (Math.abs(b) < 11) fc.O.push({ c: Math.sign(b) * 9.52, w: 1.1, v0: GF[0], v1: GF[1], g: 1 });
          else fc.O.push({ c: b, w: 2.55, v0: 0.39, v1: 3.66, kind: 'door' }); // R9: doors + transom nearly fill the bay between the antae (east-porch-closeup)
        }
        for (let i = 0; i + 1 < BAYS.length; i++) fc.corb.push((BAYS[i] + BAYS[i + 1]) / 2);
        fc.corb.push(-ZP + 0.3, ZP - 0.3);
        break;
      case 'flank': for (const c of [-2.5, 0, 2.5]) all3(c, 1.3); for (const o of fc.O) if (o.v0 === GF[0]) o.g = 1; fc.pil = [-3.75, -1.25, 1.25, 3.75]; break;
      case 'step':
        for (const c of [10.45, 13.35]) for (const [v0, v1] of [GF, F2, F3]) fc.O.push({ c: sg * c, w: 2.0, v0, v1, kind: sg > 0 && c < 11 && v0 === GF[0] ? 'louvre' : undefined, g: c > 11 && v0 === GF[0] ? 1 : 0 });
        fc.corb = [8.9, 11.9, 14.9].map((c) => sg * c);
        break;
      case 'cenW':
        for (const c of [-6.3, -3.5, -0.7]) all3(c, 2.0);
        all3(7.2, 1.2);
        fc.O.push({ c: WPZ, w: 1.8, v0: 0.2, v1: 3.3, kind: 'door' }, { c: WPZ, w: 2.0, v0: 5.25, v1: 11.9, kind: 'arch' });
        fc.corb = [-8.15, -4.9, -2.1, 8.15]; fc.pil = [WPZ - 1.6, WPZ + 1.6];
        break;
      default: break;
    }
    faces.push(fc);
  }
  let nWin = 0;
  for (const fc of faces) {
    const { e } = fc, ops = [], arches = [], gaps = [], sashBars = [], doorBars = [];
    for (const o of fc.O) {
      const u = fc.uOf(o.c), hw = o.w / 2, H = o.v1 - o.v0;
      if (o.kind === 'door') {
        const dt = o.v0 + 2.29, lo = 0.3, hi = dt - o.v0 - 0.12, row = (hi - lo) / 4;
        // bronze double door, 2 x 4 lites per leaf, under a transom bar and one tall glazed transom (east-porch-closeup):
        // thin muntins from the wall op, stiles / rails / transom bar drawn heavier in front (doorBars below)
        const E = fc.sec === 'cenE'; // the east doors open into the vestibules: leaves (E buckets) and transom (glassT) split off
        if (E) {
          const vt = dt + 0.16, H1 = vt - o.v0;
          ops.push({ u0: u - hw, u1: u + hw, v0: o.v0, v1: vt, depth: 0.32, glass: null, frame: 'frameE', fw: 0.03, mull: [0.5],
            tran: [lo, lo + row, lo + 2 * row, lo + 3 * row, hi].map((v) => v / H1), recessMat: 'limeP', noSillFace: true, overlay: [{ mat: 'frameE', v0: o.v0, v1: o.v0 + 0.32, d: 0.02 }] });
          ops.push({ u0: u - hw, u1: u + hw, v0: vt, v1: o.v1, depth: 0.32, glass: 'glassT', frame: 'frameD', fw: 0.03, mull: [0.5], recessMat: 'limeP', noSillFace: true });
        } else {
          ops.push({ u0: u - hw, u1: u + hw, v0: o.v0, v1: o.v1, depth: 0.32, glass: 'glassDoor', frame: 'frameD', fw: 0.03, mull: [0.5], // R9: one centre bar through the transom (one big sheet per side); leaf muntins drawn below the transom bar
            tran: [lo, lo + row, lo + 2 * row, lo + 3 * row, hi, dt - o.v0 + 0.08].map((v) => v / H), recessMat: 'limeP', noSillFace: true, overlay: [{ mat: 'frameD', v0: o.v0, v1: o.v0 + 0.32, d: 0.02 }] });
        }
        gaps.push([o.c - hw - 0.02, o.c + hw + 0.02]);
        doorBars.push({ u0: u - hw, u1: u + hw, v0: o.v0, v1: o.v1, dt, E });
      } else if (o.kind === 'arch') {
        const vs = 10.9, rise = 1.0;
        ops.push({ u0: u - hw, u1: u + hw, v0: o.v0, v1: o.v1, depth: 0.24, glass: 'glass', frame: 'frame', fw: 0.05, mull: [0.2, 0.4, 0.6, 0.8], tran: [6.2, 7.2, 8.25, 8.65, 9.55, 10.25, vs].map((v) => (v - o.v0) / H), recessMat: 'limeP', overlay: [{ mat: 'frame', v0: 8.25, v1: 8.65, d: 0.02 }] });
        arches.push({ u0: u - hw, u1: u + hw, vs, rise, key: 0.34, tw: 0.28, depth: 0.24, c: o.c, v0: o.v0 });
      } else {
        // multi-light steel sash (window-bays-corbels-frieze): light muntins, 3 rows of lights over 2, a heavier olive-bronze
        // outer frame, centre mullion and meeting rail drawn in front of the muntins (sashBars below)
        const big = o.w > 1.5, lv = o.kind === 'louvre';
        ops.push({ u0: u - hw, u1: u + hw, v0: o.v0, v1: o.v1, depth: 0.22, glass: lv ? 'louvre' : o.g ? 'glassG' : 'glass', frame: lv ? 'frame' : 'sash', fw: lv ? 0.05 : 0.035,
          mull: lv ? [] : big ? [0.25, 0.5, 0.75] : [0.5], tran: lv ? [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] : [0.2, 0.4, 0.6, 0.8],
          recessMat: 'brick', sill: { mat: 'limeP', h: 0.12, out: 0.06, ext: 0.1 } });
        if (!lv) sashBars.push({ u0: u - hw, u1: u + hw, v0: o.v0, v1: o.v1, big });
        nWin++;
      }
    }
    const Wret = K.wall(e.a, e.b, { y0: -0.3, y1: ARC0, ops, mat: 'brick', su: 1, sv: 1, normal: e.n });
    { const F = K.b('frame'), d = -0.175, fw = 0.075;
      const bar = (u0, v0, u1, v1) => F.q(Wret.P(u0, v0, d), Wret.P(u1, v0, d), Wret.P(u1, v1, d), Wret.P(u0, v1, d));
      for (const s of sashBars) {
        bar(s.u0, s.v0, s.u1, s.v0 + fw); bar(s.u0, s.v1 - fw, s.u1, s.v1); bar(s.u0, s.v0, s.u0 + fw, s.v1); bar(s.u1 - fw, s.v0, s.u1, s.v1);
        const vm = s.v0 + (s.v1 - s.v0) * 0.4; bar(s.u0, vm - 0.04, s.u1, vm + 0.04); // meeting rail: 3 rows of lights over 2
        if (s.big) { const um = (s.u0 + s.u1) / 2; bar(um - 0.045, s.v0, um + 0.045, s.v1); }
      } }
    // door leaves: stiles, rails, meeting stiles and the transom bar in front of the thin muntins; white "Recitation Building" decal on the right leaf
    for (const s of doorBars) {
      const F = K.b('frameD'), FE = K.b(s.E ? 'frameE' : 'frameD'), d = -0.275, um = (s.u0 + s.u1) / 2, st = 0.11, of = 0.07;
      const bar = (u0, v0, u1, v1, B = F) => B.q(Wret.P(u0, v0, d), Wret.P(u1, v0, d), Wret.P(u1, v1, d), Wret.P(u0, v1, d));
      bar(s.u0, s.v0, s.u0 + of, s.v1); bar(s.u1 - of, s.v0, s.u1, s.v1); bar(s.u0, s.v1 - of, s.u1, s.v1); // opening frame
      for (const [a, b] of [[s.u0 + of, um], [um, s.u1 - of]]) { bar(a, s.v0, a + st, s.dt, FE); bar(b - st, s.v0, b, s.dt, FE); } // leaf stiles
      bar(s.u0 + of, s.v0, s.u1 - of, s.v0 + 0.3, FE); bar(s.u0 + of, s.dt - 0.12, s.u1 - of, s.dt, FE); // bottom and top rails
      bar(s.u0 + of, s.dt, s.u1 - of, s.dt + 0.16); // transom bar
      for (const lu of [(s.u0 + of + um) / 2, (um + s.u1 - of) / 2]) bar(lu - 0.0175, s.v0 + 0.3, lu + 0.0175, s.dt - 0.12, FE); // R9: leaf-centre muntins (2 lites wide per leaf) below the transom only
      if (s.E) { const G = K.b('glassE'), dg = -0.31; G.q(Wret.P(s.u0, s.v0, dg), Wret.P(s.u1, s.v0, dg), Wret.P(s.u1, s.dt, dg), Wret.P(s.u0, s.dt, dg), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
      { // brushed-metal vertical pull handles on the meeting stiles, standing 6 cm proud
        const M = K.b(s.E ? 'pullE' : 'pull'), pv0 = s.v0 + 0.85, pv1 = s.v0 + 1.85, df = -0.215, w = 0.04; // d is along the outward normal: the leaves sit at -0.275, so the pulls stand out at -0.215
        for (const pu of [um - st / 2 - w / 2, um + st / 2 - w / 2]) {
          M.q(Wret.P(pu, pv0, df), Wret.P(pu + w, pv0, df), Wret.P(pu + w, pv1, df), Wret.P(pu, pv1, df));
          for (const su of [pu, pu + w]) M.q(Wret.P(su, pv0, d), Wret.P(su, pv0, df), Wret.P(su, pv1, df), Wret.P(su, pv1, d));
          for (const sv of [pv0, pv1 - 0.03]) M.q(Wret.P(pu, sv, d), Wret.P(pu + w, sv, d), Wret.P(pu + w, sv, df), Wret.P(pu, sv, df));
        }
      }
      const D = K.b(s.E ? 'decalE' : 'decal'), u0 = um + st + 0.03, u1 = s.u1 - of - st - 0.03, v0 = 1.95, v1 = 2.1, dd = -0.29;
      D.q(Wret.P(u0, v0, dd), Wret.P(u1, v0, dd), Wret.P(u1, v1, dd), Wret.P(u0, v1, dd), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    for (const a of arches) {
      archHead(K, Wret, { ...a, mat: 'brick', trim: 'limeP', tout: 0.08, sv: 1, su: 1 });
      fanMuntins(K, Wret, { u0: a.u0, u1: a.u1, vs: a.vs, rise: a.rise, d: -0.2, mat: 'frame', fw: 0.04, rays: 6 });
      for (const sgn of [-1, 1]) faceBox(fc, 'limeP', a.c + sgn * 1.0, a.c + sgn * 1.28, a.v0 - 0.1, a.vs, 0, 0.08);
      faceBox(fc, 'limeP', a.c - 1.3, a.c + 1.3, a.v0 - 0.2, a.v0, 0, 0.1);
      faceBox(fc, 'limeP', a.c - 1.15, a.c + 1.15, 12.3, 12.72, 0, 0.06); // plain tablet under the architrave
    }
    // smooth limestone base facing + water table, broken at doors
    let segs = [[fc.lo - 0.1, fc.hi + 0.1]];
    for (const [g0, g1] of gaps) segs = segs.flatMap(([a, b]) => (g1 <= a || g0 >= b ? [[a, b]] : [[a, g0], [g1, b]].filter(([p, q]) => q - p > 0.05)));
    for (const [a, b] of segs) { faceBox(fc, 'limeP', a, b, -0.3, BASE - 0.08, 0, 0.05); faceBox(fc, 'limeP', a, b, BASE - 0.08, BASE + 0.06, 0, 0.09); }
    // corbels on the piers, brick pilaster strips (stone base block, corbel cap)
    for (const c of fc.corb) corbel(fc, c);
    for (const c of fc.pil) {
      faceBox(fc, 'brick', c - 0.25, c + 0.25, BELT1, ARC0, 0, 0.1);
      faceBox(fc, 'limeP', c - 0.3, c + 0.3, BELT1, BELT1 + 0.32, 0, 0.14);
      corbel(fc, c);
    }
    // big dentils under the cornice
    for (let c = fc.lo + 0.12; c <= fc.hi - 0.1; c += 0.3) faceBox(fc, 'limeP', c, c + 0.16, FRZ1 + 0.03, DEN1, 0, 0.18, { skip: ['top'] });
  }
  K.band('limeP', RING, BELT0, BELT1 - 0.1, 0.11, { s: 1 });
  K.band('limeP', RING, BELT1 - 0.1, BELT1, 0.15, { s: 1 });
  K.band('limeP', RING, ARC0, FRZ0, 0.07, { s: 1 });
  K.band('frz', RING, FRZ0, FRZ1, 0.04, { s: 1 });
  K.band('limeP', RING, FRZ1, DEN1, 0.02, { s: 1 });
  K.band('limeP', RING, DEN1, DEN1 + 0.12, 0.3, { s: 1 });
  K.band('limeP', RING, DEN1 + 0.12, COR1, 0.42, { s: 1 });

  // ================= eave, gutter, tile ring, deck =================
  const EAVE = offsetRing(RING, OH), R42 = offsetRing(RING, 0.42);
  const qDown = (B, a, b, c, d) => { const ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2]; if (uz * vx - ux * vz > 0) B.q(a, d, c, b); else B.q(a, b, c, d); };
  const soffit = (KK, y) => { const B = KK.b('soffit'); for (let i = 0; i < RING.length; i++) { const j = (i + 1) % RING.length; qDown(B, [R42[i][0], y, R42[i][1]], [R42[j][0], y, R42[j][1]], [EAVE[j][0], y, EAVE[j][1]], [EAVE[i][0], y, EAVE[i][1]]); } };
  soffit(K, COR1);
  K.band('soffit', EAVE, COR1, EAVE_Y, 0.0, { top: false, bottom: false, s: 1 });
  K.band('copper', EAVE, EAVE_Y - 0.2, EAVE_Y + 0.05, 0.14, { top: false, s: 1 });
  const roof = tileRing(K.b('tileB'), EAVE, { e: EAVE_Y, s: SLOPE, d: RUN, barrel: BAR });
  for (const [a, b] of roof.hips) capRoll(K.b('tileB'), a, b, 0.13);
  for (const [a, b] of roof.valleys) capRoll(K.b('copper'), [a[0], a[1] - 0.03, a[2]], [b[0], b[1] - 0.03, b[2]], 0.07, 3);
  for (let i = 0; i < roof.inner.length; i++) {
    const p = roof.inner[i], q = roof.inner[(i + 1) % roof.inner.length];
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.2) capRoll(K.b('tileB'), [p[0], roof.top, p[1]], [q[0], roof.top, q[1]], 0.13);
  }
  fillPoly(K.b('deck'), roof.inner, roof.top - 0.01, 1);
  // skylights (aerial: three low frames on the centre line) and small rooftop units
  for (const [z0, z1] of [[-18, -10.5], [-2, 5.5], [10, 16]]) {
    const x0 = -1.5, x1 = 1.9, y = roof.top;
    K.box('metal', x0, y - 0.02, z0, x1, y + 0.35, z1, { skip: ['bottom', 'top'] });
    K.box('skyG', x0 + 0.1, y + 0.35, z0 + 0.1, x1 - 0.1, y + 0.55, z1 - 0.1, { skip: ['bottom'] });
    for (let z = z0 + 0.9; z < z1 - 0.3; z += 0.9) K.box('metal', x0 + 0.1, y + 0.35, z - 0.03, x1 - 0.1, y + 0.58, z + 0.03, { skip: ['bottom'] });
  }
  for (const [x, z, w, d, h] of [[2.6, -22.5, 1.4, 1.1, 1.0], [-3.2, 21.8, 1.2, 1.2, 0.9], [3.1, 23.0, 0.8, 0.8, 0.7], [-2.6, -7.5, 0.7, 0.7, 0.6]]) {
    K.box('metal', x - w / 2, roof.top - 0.02, z - d / 2, x + w / 2, roof.top + h, z + d / 2, { skip: ['bottom'] });
  }

  // ================= downspouts (dark bronze) with a swan-neck to the gutter =================
  const SPOUTS = [[XC, -ZP + 0.14, 1, 0], [XC, ZP - 0.14, 1, 0], [10.9, -ZN, 0, -1], [-5.3, -ZN, 0, -1], [10.9, ZN, 0, 1], [-5.3, ZN, 0, 1],
    [XWS, -ZP + 0.14, -1, 0], [XWS, ZP - 0.14, -1, 0], [XWC, 6.15, -1, 0], [XWC, -ZS + 0.14, -1, 0]];
  for (const [px, pz, nx, nz] of SPOUTS) {
    const x = px + nx * 0.1, z = pz + nz * 0.1;
    K.box('copper', x - 0.065, 0.12, z - 0.065, x + 0.065, 13.1, z + 0.065, { skip: ['bottom'] });
    K.box('copper', x - 0.1, 0, z - 0.1, x + 0.1, 0.12, z + 0.1, { skip: ['bottom'] });
    for (const y of [3.0, 7.0, 11.0]) K.box('copper', x - 0.085, y, z - 0.085, x + 0.085, y + 0.08, z + 0.085);
    slantBar3(K, 'copper', [x, 13.05, z], [px + nx * (OH + 0.05), EAVE_Y - 0.1, pz + nz * (OH + 0.05)], 0.065);
  }

  // ================= porches =================
  const insc = K.b('insc');
  const porch = (s, xw, zc, o) => {
    const X = (d) => xw + s * d;
    const bx = (mat, d0, d1, y0, y1, z0, z1, opt) => K.box(mat, Math.min(X(d0), X(d1)), y0, Math.min(z0, z1), Math.max(X(d0), X(d1)), y1, Math.max(z0, z1), opt);
    const prism = (mat, pts, d0, d1) => prismX(K.b(mat), pts, Math.min(X(d0), X(d1)), Math.max(X(d0), X(d1)), { front: s > 0, back: s < 0 });
    const { PD, PHW, CD, CZ, D, yc, a1, f1 } = o;
    // stoop + door landing
    bx('limeP', 0, PD + 0.45, -0.3, 0.2, zc - PHW - 0.12, zc + PHW + 0.12);
    const lw = Math.max(1.25, o.dw / 2 + 0.06); if (o.land) bx('limeP', 0, 1.25, 0.2, o.land, zc - lw, zc + lw, { skip: ['bottom'] });
    if (o.land) bx('limeP', -0.36, 0, 0.2, o.land, zc - o.dw / 2, zc + o.dw / 2, { skip: ['bottom'] }); // R9: threshold slab in the door recess (ground showed through)
    // side piers / antae against the wall
    for (const sg of [-1, 1]) {
      bx('limeP', 0, 0.3, 0.2, yc, zc + sg * 1.25, zc + sg * (PHW - 0.05));
      bx('limeP', 0, 0.36, yc - 0.28, yc, zc + sg * 1.22, zc + sg * PHW);
    }
    // door surround
    const dw = o.dw / 2, dv = o.dv;
    const sw = Math.max(1.27, dw + 0.08); for (const sg of [-1, 1]) bx('limeP', 0, 0.07, o.land || 0.2, dv, zc + sg * dw, zc + sg * sw);
    bx('limeP', 0, 0.09, dv, dv + 0.32, zc - sw, zc + sw);
    bx('limeP', 0, 0.03, dv + 0.32, yc, zc - 1.27, zc + 1.27);
    // columns on square plinths, Ionic volutes for the east porches
    for (const sg of [-1, 1]) {
      const z = zc + sg * CZ, x = X(CD);
      bx('limeP', CD - 0.36, CD + 0.36, 0.2, 0.55, z - 0.36, z + 0.36, { skip: ['bottom'] });
      column(K, 'limeP', x, z, 0.55, yc, { D, plinth: 0, order: 'tuscan', n: 14 });
      if (o.ionic) for (const v of [-1, 1]) xCyl(K, 'limeP', x - 0.2, x + 0.2, z + v * 0.33, yc - 0.27, 0.11, 8);
      solids.push({ poly: Wr(rect(x - 0.38, z - 0.38, x + 0.38, z + 0.38)), topY: yc, noNav: true });
    }
    // entablature: architrave, inscribed frieze, guttae, dentils, corona
    bx('limeP', 0, PD - 0.05, yc, a1, zc - PHW + 0.05, zc + PHW - 0.05);
    bx('limeP', 0, PD - 0.1, a1, f1, zc - PHW + 0.1, zc + PHW - 0.1, { skip: [s > 0 ? 'px' : 'nx'] });
    { const x = X(PD - 0.1) + s * 0.004, z0 = zc - PHW + 0.1, z1 = zc + PHW - 0.1, A = [x, a1, s > 0 ? z1 : z0], B = [x, a1, s > 0 ? z0 : z1];
      insc.q(A, B, [B[0], f1, B[2]], [A[0], f1, A[2]], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    for (const zz of [-CZ, -0.52, 0.52, CZ]) bx('limeP', PD - 0.1, PD - 0.04, a1 - 0.09, a1, zc + zz - 0.17, zc + zz + 0.17);
    bx('limeP', 0, PD - 0.03, f1, f1 + 0.05, zc - PHW + 0.03, zc + PHW - 0.03);
    for (let z = zc - PHW + 0.12; z <= zc + PHW - 0.12; z += 0.14) bx('limeP', PD - 0.03, PD + 0.07, f1 + 0.05, f1 + 0.15, z - 0.04, z + 0.04, { skip: ['top'] });
    const ct = o.ct;
    bx('limeP', 0, PD + 0.18, f1 + 0.15, ct, zc - PHW - 0.1, zc + PHW + 0.1);
    if (o.pediment) {
      bx('limeP', 0, PD - 0.45, ct, ct + 1.07, zc - PHW + 0.03, zc + PHW - 0.03, { skip: ['bottom'] }); // attic block
      const rise = 0.81, hw = PHW + 0.1, th = 0.17;
      prism('limeP', [[zc - hw + 0.3, ct], [zc + hw - 0.3, ct], [zc, ct + rise - 0.2]], PD - 0.35, PD - 0.25);
      for (const sg of [-1, 1]) prism('limeP', [[zc + sg * hw, ct], [zc, ct + rise], [zc, ct + rise + th], [zc + sg * hw, ct + th]], PD - 0.35, PD + 0.16);
    }
    if (o.balcony) {
      const y0 = ct, fd = PD + 0.05, zb = PHW + 0.0, B = K.b('limeP');
      bx('limeP', fd - 0.14, fd + 0.14, y0, y0 + 0.15, zc - zb, zc + zb, { skip: ['bottom'] });
      bx('limeP', fd - 0.17, fd + 0.17, y0 + 0.77, y0 + 0.95, zc - zb - 0.03, zc + zb + 0.03);
      for (const sg of [-1, 1]) {
        bx('limeP', 0, fd, y0, y0 + 0.15, zc + sg * (zb - 0.14), zc + sg * (zb + 0.14), { skip: ['bottom'] });
        bx('limeP', 0, fd, y0 + 0.77, y0 + 0.95, zc + sg * (zb - 0.17), zc + sg * (zb + 0.17));
      }
      const baluster = (x, z) => lathe(B, x, z, [[0.07, y0 + 0.15], [0.05, y0 + 0.22], [0.09, y0 + 0.4], [0.1, y0 + 0.5], [0.05, y0 + 0.66], [0.04, y0 + 0.71], [0.08, y0 + 0.77]], 8, { crease: 0.6 });
      for (const [dd, zz] of [[fd, -zb], [fd, 0], [fd, zb], [0.2, -zb], [0.2, zb]]) bx('limeP', dd - 0.17, dd + 0.17, y0, y0 + 1.03, zc + zz - 0.17, zc + zz + 0.17, { skip: ['bottom'] });
      for (let z = -zb + 0.36; z <= zb - 0.35; z += 0.21) if (Math.abs(z) > 0.3) baluster(X(fd), zc + z);
      for (const sg of [-1, 1]) for (let d = 0.55; d <= fd - 0.3; d += 0.21) baluster(X(d), zc + sg * zb);
    }
    solids.push({ poly: Wr(rect(Math.min(X(0), X(0.36)), zc - PHW, Math.max(X(0), X(0.36)), zc - 1.22)), topY: yc }, { poly: Wr(rect(Math.min(X(0), X(0.36)), zc + 1.22, Math.max(X(0), X(0.36)), zc + PHW)), topY: yc });
    return { x0: Math.min(X(0), X(PD + 0.45)), x1: Math.max(X(0), X(PD + 0.45)), z0: zc - PHW - 0.12, z1: zc + PHW + 0.12, land: o.land ? [Math.min(X(0), X(1.25)), zc - 1.25, Math.max(X(0), X(1.25)), zc + 1.25, o.land] : null };
  };
  const PORCHES = [];
  for (const zc of EP) PORCHES.push(porch(1, XC, zc, { PD: 2.0, PHW: 2.15, CD: 1.62, CZ: 1.565, D: 0.56, yc: 4.24, a1: 4.5, f1: 4.95, ct: 5.25, land: 0.39, dw: 2.55, dv: 3.66, pediment: true, ionic: true }));
  PORCHES.push(porch(-1, XWC, WPZ, { PD: 1.9, PHW: 2.1, CD: 1.5, CZ: 1.5, D: 0.5, yc: 3.85, a1: 4.1, f1: 4.55, ct: BELT1, land: 0, dw: 1.8, dv: 3.3, balcony: true }));
  // HELEN B. SCHLEMAN HALL panel on the south porch's outer pier (se-corner-east-facade-2023)
  { const x = XC + 0.305, z0 = EP[1] + 1.3, z1 = EP[1] + 1.95, B = K.b('sign');
    B.q([x, 1.3, z1], [x, 1.3, z0], [x, 2.05, z0], [x, 2.05, z1], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }

  // ================= site =================
  const PADS = [], BEDS = [];
  // east: mulch beds along the base, short walks from the porches to the Oval Drive sidewalk, hydrant, bike racks
  BEDS.push(rect(XC, -10.3, XC + 1.8, 10.3), rect(XE, -ZN, XE + 1.4, -ZP), rect(XE, ZP, XE + 1.4, ZN));
  for (const zc of EP) PADS.push(rect(XC + 2.45, zc - 1.4, XE + 1.5, zc + 1.4));
  // west: paved terrace south of the porch with low limestone walls, an L-shaped seat wall in front, lamp post
  const TERR = [[-17.2, 6.3], [XWS, 6.3], [XWS, ZP], [XWP, ZP], [XWP, 17.2], [-17.2, 17.2]];
  PADS.push(TERR, rect(-17.2, 1.8, XWC - 2.35, 6.3));
  BEDS.push(rect(XWP - 1.3, -ZN, XWP, -ZP), rect(XWS - 1.6, -ZP + 0.2, XWS, -ZS - 0.2), rect(XWC - 4.3, -ZS + 0.2, XWC, -1.6), rect(XWP - 1.3, 17.6, XWP, ZN));
  for (const p of PADS) fillPoly(GK.b(p === TERR ? 'pave' : 'conc'), p, 0.03, 1);
  for (const b of BEDS) fillPoly(GK.b('mulch'), b, 0.035, 1);
  {
    let seed = 5;
    for (const b of BEDS) {
      const x0 = b[0][0], x1 = b[1][0], z0 = b[0][1], z1 = b[2][1], xc = (x0 + x1) / 2, nS = Math.max(2, Math.round((z1 - z0) / 1.7));
      for (let i = 0; i < nS; i++) shrubCluster(K, 'hedge', xc, z0 + ((i + 0.5) * (z1 - z0)) / nS, 0, Math.min(0.62, (x1 - x0) * 0.42), 0.7 + (i % 3) * 0.12, seed++);
    }
  }
  const lowWalls = [rect(-17.6, 10.4, -17.2, 17.6), rect(-17.6, 17.2, -12.0, 17.6), rect(-12.9, -1.5, -12.3, 1.4), rect(-12.9, -1.9, XWC - 4.3, -1.5)];
  for (const r of lowWalls) {
    K.box('limeP', r[0][0], 0, r[0][1], r[1][0], 0.45, r[2][1], { skip: ['bottom'] });
    K.box('limeP', r[0][0] - 0.04, 0.45, r[0][1] - 0.04, r[1][0] + 0.04, 0.52, r[2][1] + 0.04);
    solids.push({ poly: Wr(r), topY: 0.52 });
  }
  const lamp = (x, z) => {
    K.cyl('iron', x, z, 0.16, 0, 0.6, 8, { caps: true, r1: 0.1 });
    K.cyl('iron', x, z, 0.065, 0.6, 3.5, 8, { caps: false, r1: 0.05 });
    lathe(K.b('iron'), x, z, [[0.06, 3.45], [0.15, 3.55], [0.16, 3.6]], 8, { crease: 0.5 });
    lathe(K.b('lampG'), x, z, [[0.12, 3.6], [0.17, 3.95], [0.15, 4.2]], 8, { crease: 0.5 });
    lathe(K.b('iron'), x, z, [[0.19, 4.2], [0.12, 4.35], [0.02, 4.5], [0.001, 4.55]], 8, { crease: 0.5 });
    solids.push({ poly: Wr(rect(x - 0.2, z - 0.2, x + 0.2, z + 0.2)), topY: 4.5, noNav: true });
  };
  lamp(-14.4, 0.4);
  // fire hydrant at the south pavilion (se-corner photos)
  { const x = XE + 0.9, z = 20.0;
    K.cyl('hyd', x, z, 0.14, 0, 0.62, 10, { caps: false }); lathe(K.b('hyd'), x, z, [[0.16, 0.62], [0.13, 0.7], [0.06, 0.78], [0.001, 0.8]], 10, { crease: 0.6 });
    K.box('hyd', x - 0.22, 0.38, z - 0.05, x + 0.22, 0.46, z + 0.05); K.box('hyd', x - 0.05, 0.36, z - 0.2, x + 0.05, 0.48, z + 0.2);
    solids.push({ poly: Wr(rect(x - 0.2, z - 0.2, x + 0.2, z + 0.2)), topY: 0.8, noNav: true }); }
  // inverted-U bike racks along the south flank by the SE corner
  for (let x = 1.4; x <= 10.4; x += 0.9) {
    for (const z of [27.0, 27.9]) K.box('iron', x - 0.025, 0, z - 0.025, x + 0.025, 0.85, z + 0.025, { skip: ['bottom'] });
    K.box('iron', x - 0.025, 0.85, 26.975, x + 0.025, 0.9, 27.925);
  }
  solids.push({ poly: Wr(rect(1.3, 26.9, 10.5, 28.0)), topY: 0.9, noNav: true });

  // ================= far LOD =================
  F.ringWalls('farBrick', RING.slice().reverse(), -0.3, COR1, 1);
  F.band('corn', RING, DEN1, COR1, 0.42, { s: 1 });
  soffit(F, COR1);
  const roofF = tileRing(F.b('tileF'), EAVE, { e: EAVE_Y, s: SLOPE, d: RUN, barrel: null });
  fillPoly(F.b('roofF'), roofF.inner, roofF.top - 0.01, 1);
  for (const zc of EP) { F.box('corn', XC, -0.3, zc - 2.15, XC + 2.0, 5.25, zc + 2.15, { skip: ['bottom'] }); F.box('corn', XC, 5.25, zc - 2.1, XC + 1.55, 6.32, zc + 2.1, { skip: ['bottom'] }); }
  F.box('corn', XWC - 1.95, -0.3, WPZ - 2.1, XWC, BELT1 + 1.0, WPZ + 2.1, { skip: ['bottom'] });

  // ================= assemble =================
  packPlain(K, F, GK, /^(frameE|pullE|glassE|decalE)$/);
  const near = K.group(ID + ':near'), far = F.group(ID + ':far'), always = GK.group(ID + ':ground');
  for (const m of always.children) m.castShadow = false;
  const inner = new Group(); inner.name = ID + ':local'; inner.position.set(C0, 0, C1); inner.rotation.y = TH;
  const { root } = lodRoot(ID, near, far, [0, 0], FAR, always);
  const pump = root.children.find((c) => c.name === ID + ':lod'); root.remove(pump);
  inner.add(root);
  const group = new Group(); group.name = ID; group.add(inner);
  const pump2 = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump2.frustumCulled = false; pump2.name = ID + ':lod'; pump2.position.set(C0, 0, C1);
  const forceFar = typeof location !== 'undefined' && /[?&]far=1/.test(location.search || '');
  near.visible = !forceFar; far.visible = forceFar;
  pump2.onBeforeRender = (r, sc, camera) => {
    if (camera.isPerspectiveCamera && !forceFar) { const d = Math.hypot(camera.position.x - C0, camera.position.z - C1), isFar = d > FAR + (far.visible ? -15 : 0); near.visible = !isFar; far.visible = isFar; }
  };
  group.add(pump2);

  // ================= solids / clear / masks / floor =================
  const ringW = Wr(RING);
  // enterable ground floor (lib/alt-academic-core-recitation-interior.js): the footprint prism becomes the shell solids
  // (walls, floor/slab/roof mass around the built rooms); the east porch stoop + landing get step colliders (floor() too)
  for (const zc of EP) {
    solids.push({ poly: Wr(rect(XC, zc - 2.27, XC + 2.45, zc + 2.27)), topY: 0.2, noNav: true, noProxy: true });
    solids.push({ poly: Wr(rect(XC, zc - 1.275, XC + 1.25, zc + 1.275)), topY: REC.FL, noNav: true, noProxy: true });
  }
  solids.push(...recShellSolids(RING).map((s) => ({ ...s, poly: Wr(s.poly) })));
  const DK = createInterior({ baseY: 0, origin: [C0, C1], yaw: TH, dry: true, name: ID + '-interior' });
  runPlan(recPlan(DK, true)); // world: unsliced (colliders now)
  const dk = DK.finish();
  solids.push(...dk.solids);
  // world: the materials (canvas textures) ahead of the build (hotspots.js warmList), then the build in ~6 ms slices, once
  let warmM = null, building = null, built = null;
  const iwarm = () => { warmM ??= recInteriorMats(); };
  const ibuild = () => (building ??= (async () => {
    const IK = createInterior({ baseY: 0, origin: [C0, C1], yaw: TH, meshOnly: true, materials: warmM ?? recInteriorMats(), name: ID + '-interior' });
    warmM = null; await runPlan(recPlan(IK, false), 6);
    const { tris } = IK.finish();
    IK.group.userData.tris = tris;
    IK.group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    built = IK.group;
    return { group: IK.group };
  })());
  const ey = REC.FL + 1.5;
  const entrances = [[XC, -EP[1]], [XC, EP[1]], [XC, -4], [XC, 6.4], [0, -ZN], [0, ZN], [XWS, -13.35], [XWS, 13.35]].map(([x, z]) => [...W(x, z), ey]);
  const interior = { anchor: W(0, 0), radius: 90, show: 10, see: 50, entrances, warm: iwarm, build: ibuild };
  // exterior swap while the interior is shown: E buckets (the closed east door leaves) hide, the G/T glass goes clear
  let swap = null, swapped = false;
  const update = () => {
    if (!swap) {
      const by = (n) => near.children.filter((m) => m.name === ID + ':near:' + n);
      const clr = clearArchGlassMaterial({ tint: 0x9fb2b8, name: 'rc_clear', minAlpha: 0.2, maxAlpha: 0.82 }); // daylight: still reads as glass from outside
      swap = { hide: ['frameE', 'pullE', 'glassE', 'decalE'].flatMap(by), glass: ['glassG', 'glassT'].flatMap(by).map((m) => [m, m.material]), clr };
    }
    const on = !!(built && built.visible && built.parent);
    if (on === swapped) return;
    swapped = on;
    for (const m of swap.hide) m.visible = !on;
    for (const [m, mat] of swap.glass) m.material = on ? swap.clr : mat;
  };
  const clear = [ringW, ...PORCHES.map((p) => Wr(rect(p.x0 - 0.3, p.z0 - 0.3, p.x1 + 0.3, p.z1 + 0.3))), Wr(TERR), Wr(rect(-13.2, -2.2, XWC, 1.8))];
  if (zone && Array.isArray(zone.areas) && !zone.areas.some((a) => a && a.src === ID)) {
    [...PADS, ...BEDS].forEach((p, i) => zone.areas.push({ kind: 'plaza', id: `${ID}/pad-${i}`, src: ID, poly: Wr(p) }));
  }
  const floor = (X, Z) => {
    const [x, z] = L(X, Z);
    for (const p of PORCHES) {
      if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      if (p.land && x >= p.land[0] && x <= p.land[2] && z >= p.land[1] && z <= p.land[3]) return p.land[4];
      return 0.2;
    }
    return undefined;
  };

  const stats = { tris: near.userData.tris + always.userData.tris, draws: near.userData.draws + always.userData.draws, trisFar: far.userData.tris + always.userData.tris, drawsFar: far.userData.draws + always.userData.draws, windows: nWin };
  void G;
  const [vx, vz] = W(19.5, EP[1]), [tx, tz] = W(XC, EP[1]);
  return {
    id: ID, group, solids, interiorFog: 0.25, boxes: dk.boxes, interiorBoxes: dk.interiorBoxes, lights: dk.lights, navOpen: dk.navOpen, interior, covers: [ringW], update,
    clear, replaces: [OSM], footprints: [ringW], floor,
    view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, stats,
    noGrass: [...PADS, ...BEDS].map(Wr).concat([ringW]), // paving, beds and the (enterable) footprint: no grass tufts
  };
}

// horizontal cylinder along x (Ionic volute bolster seen end-on from the front), with end caps
function xCyl(K, mat, x0, x1, z, y, r, n = 8) {
  const B = K.b(mat);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, p = (x, a) => [x, y + Math.sin(a) * r, z + Math.cos(a) * r];
    B.q(p(x0, a0), p(x1, a0), p(x1, a1), p(x0, a1));
    B.tri([x1, y, z], p(x1, a1), p(x1, a0), [0, 0], [0, 0], [0, 0]); B.tri([x0, y, z], p(x0, a0), p(x0, a1), [0, 0], [0, 0], [0, 0]);
  }
}
// square bar from a to b ([x,y,z]), half-size r
function slantBar3(K, mat, a, b, r) {
  const B = K.b(mat), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], Ld = Math.hypot(...d) || 1, t = d.map((v) => v / Ld);
  let s = [t[2], 0, -t[0]]; const ls = Math.hypot(...s) || 1; s = s.map((v) => (v / ls) * r);
  const u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
  const off = (p, k1, k2) => [p[0] + s[0] * k1 + u[0] * k2, p[1] + s[1] * k1 + u[1] * k2, p[2] + s[2] * k1 + u[2] * k2];
  const ring = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 0]];
  for (let i = 0; i + 1 < ring.length; i++) { const [p, q] = [ring[i], ring[i + 1]]; B.q(off(a, p[0], p[1]), off(b, p[0], p[1]), off(b, q[0], q[1]), off(a, q[0], q[1])); }
}
