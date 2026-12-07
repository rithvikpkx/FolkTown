// Mackey Arena (1967; 2011 renovation and east wing) — Flagship #5 (360° Exterior + Seamless Walk-In Concourse & Sunken Keady Court).
// build(G, zone) -> { id, group, terrainAware, footprints, replaces, solids, boxes, interiorBoxes, lights, navOpen, clear, update, stats }.
// Exterior: 24-bay brick/limestone drum with 5-slot white louvered fluting bays, 96 true 3D raised standing-seam radial dome ribs,
// Morgan & Kate Burke Southwest Entrance (4-bay brick/limestone portico, vertical LED pier sconces, two-line exterior sign, 8 plaza bollards,
// recessed white-framed door banks with open walk-in center doors), East Wing colonnade & curved glass pavilion, vertical MACKEY blade sign,
// 3-storey NE "Motion P" glass entrance tower on Northwestern Ave, and North glass rotunda.
// Interior: 360° Outer Concourse Ring (local y = 0.0 m) with concession stands & trophy alcoves, 16 open Vomitory Portals, Mid-Bowl Walkway,
// 16 walkable radial aisle stairs (stepH = 0.20 m) descending to sunken Keady Court (local y = -5.20 m) via G.terrain.flattenPoly,
// regulation maple hardwood Keady Court with Block 'P' & basketball stanchions, Old Gold & Black lower/upper seating bowls,
// 48 white radial steel dome ribs + 2 compression rings, suspended circular lighting catwalk, and 4-sided center-hung LED jumbotron.
import { BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, fillPoly, inPoly, rng, std, tex } from './lib/common.js';
import { clearArchGlassMaterial, parallaxGlassMaterial } from './lib/glass.js';
import { createInterior } from './lib/interior-kit.js';
import {
  beam, boxRing, cnv, ct, cylY, drawCount, face, fband, fledge, fq,
  glassTex, lathe, lodSwitch, motionPTex, ngon, obox, prism, seamTex, wallHoles,
} from './lib/g6-north-kit.js';
import data from './data/mackey.json';

const C = [-178.1, -671.3];
const RW = 45.4, RF = 47.6, HB = 7.6, HW = 12.6, HD = 14.6, HF = 17.6, APEX = 25.4;
const DOME_TOP = 31.4; // exterior roof crown: the copper-tan dome reads above the fascia from the SW plaza (commons-mackey-02)
const COURT_Y = -5.2;
const E = data.expansion;
const BASE = [...E.slice(78, 93), ...E.slice(0, 24)];
const WING = E.slice(23, 79);
const PR = (r, a) => [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)];
const P3 = (r, a, y) => { const p = PR(r, a); return [p[0], y, p[1]]; };

function zoneAt(a) {
  for (const r of [48.5, 50, 52]) {
    const [x, z] = PR(r, a);
    if (inPoly(x, z, WING)) return 'W';
    if (inPoly(x, z, BASE)) return 'B';
  }
  return 'N';
}
function edgeFace(a, b, poly) {
  const F0 = face(a, b, C);
  const m = [(a[0] + b[0]) / 2 + F0.n[0] * 0.3, (a[1] + b[1]) / 2 + F0.n[1] * 0.3];
  return inPoly(m[0], m[1], poly) ? face(a, b, m) : F0;
}
const kFor = (L, t = 1.4) => Math.max(1, Math.round(L / t)) / L;
const domeExtY = (r) => {
  const r0 = RF - 0.3, rise = DOME_TOP - HF;
  return HF + 0.35 + (rise - 0.35) * Math.pow(Math.max(0, 1 - (r / r0) ** 2), 0.72);
};
const domeIntY = (r) => 17.35 + 7.45 * Math.pow(Math.max(0, 1 - (r / 46.8) ** 2), 0.75);

// ---- procedural architectural & arena textures ----
function swSignTex() {
  // commons-mackey-02: raised dark bronze letters straight on the canopy's brick fascia, MACKEY ARENA over SOUTHWEST ENTRANCE
  const [c, g] = cnv(1024, 256);
  g.clearRect(0, 0, 1024, 256);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const line = (txt, y, font, sp) => {
    g.font = font;
    if ('letterSpacing' in g) g.letterSpacing = sp;
    g.strokeStyle = 'rgba(214,200,176,0.9)'; g.lineWidth = 5; g.strokeText(txt, 512, y + 2); // lit lower edge of the raised letters
    g.fillStyle = '#2a2420'; g.fillText(txt, 512, y);
  };
  line('MACKEY ARENA', 92, 'bold 104px "Times New Roman", Georgia, serif', '6px');
  line('SOUTHWEST ENTRANCE', 196, 'bold 50px Arial, Helvetica, sans-serif', '5px');
  return ct(c);
}

function swHeaderTex() {
  const [c, g] = cnv(1024, 192);
  g.fillStyle = '#18202c'; g.fillRect(0, 0, 1024, 192);
  g.fillStyle = '#cfb991'; g.fillRect(0, 0, 1024, 8); g.fillRect(0, 184, 1024, 8);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#e5cf9e';
  g.font = 'bold 36px Arial, Helvetica, sans-serif';
  g.fillText('MORGAN & KATE BURKE SOUTHWEST ENTRANCE', 512, 74);
  g.fillStyle = '#cfb991';
  g.font = '600 24px Arial, Helvetica, sans-serif';
  g.fillText('FUNDED BY THE JOHN PURDUE CLUB', 512, 132);
  return ct(c);
}

function pylonTex() {
  const [c, g] = cnv(128, 512);
  g.fillStyle = '#efeee9'; g.fillRect(0, 0, 128, 512);
  g.fillStyle = '#cfb991'; g.fillRect(0, 0, 128, 12); g.fillRect(0, 500, 128, 12);
  g.fillStyle = '#1d1e20'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 64px Arial, Helvetica, sans-serif';
  [...'MACKEY'].forEach((ch, i) => g.fillText(ch, 64, 60 + i * 76));
  return ct(c);
}

function lawnTex() {
  // mown turf: fine speckle, faint mowing stripes (uv 0.25 per metre)
  const [c, g] = cnv(256, 256);
  const R = rng(61);
  g.fillStyle = '#56802f'; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 64) { g.fillStyle = (x / 64) % 2 ? 'rgba(255,255,220,0.05)' : 'rgba(0,30,0,0.05)'; g.fillRect(x, 0, 64, 256); }
  for (let i = 0; i < 9000; i++) {
    const v = R();
    g.fillStyle = v < 0.5 ? 'rgba(38,70,22,0.55)' : v < 0.85 ? 'rgba(110,150,60,0.5)' : 'rgba(150,170,90,0.45)';
    g.fillRect(R() * 256, R() * 256, 1, 2);
  }
  return ct(c);
}
function louverSlotTex() {
  // narrow dark-glass slit (commons-mackey-02): blue-grey glazing, sky sheen at the top, thin dark transoms
  const [c, g] = cnv(64, 256);
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#5d6b78'); gr.addColorStop(0.35, '#36404a'); gr.addColorStop(1, '#232a31');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(8, 0, 10, 256);
  g.fillStyle = '#1a1d21';
  for (const y of [62, 128, 194]) g.fillRect(0, y, 64, 3);
  g.strokeStyle = '#1a1d21'; g.lineWidth = 6; g.strokeRect(0, 0, 64, 256);
  return ct(c);
}

function keadyCourtTex() {
  // painted at half size (512 x 1024: 2.8 MB with mips, was 11.2 MB); the court lines are vector geometry (courtMarkings)
  const [c, g] = cnv(512, 1024);
  g.scale(0.5, 0.5);
  const R = rng(31);
  // glossy maple hardwood planks running along court length (v / y)
  g.fillStyle = '#d8aa64'; g.fillRect(0, 0, 1024, 2048);
  for (let x = 0; x < 1024; x += 16) {
    const shade = (R() - 0.5) * 20;
    g.fillStyle = `rgb(${216 + shade | 0}, ${169 + shade * 0.85 | 0}, ${100 + shade * 0.65 | 0})`;
    g.fillRect(x, 0, 15, 2048);
    g.fillStyle = 'rgba(110, 74, 34, 0.14)';
    g.fillRect(x + 15, 0, 1, 2048);
  }
  // matte-black baselines & sidelines border
  g.fillStyle = '#17181b';
  g.fillRect(0, 0, 1024, 96);
  g.fillRect(0, 1952, 1024, 96);
  // matte-black keys/lanes (regulation 5.8 m / 28.65 m = 20.2% of length; 4.9 m / 15.24 m = 32% of width)
  const kw = 328, kh = 414;
  g.fillStyle = '#1b1c20';
  g.fillRect(512 - kw / 2, 96, kw, kh);
  g.fillRect(512 - kw / 2, 1952 - kh, kw, kh);
  g.strokeStyle = '#cfb991'; g.lineWidth = 10;
  g.strokeRect(512 - kw / 2, 96, kw, kh);
  g.strokeRect(512 - kw / 2, 1952 - kh, kw, kh);
  // B1G marks inside keys
  g.fillStyle = '#e5e2da'; g.font = 'bold 58px Arial, Helvetica, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('B1G', 512, 320);
  g.save(); g.translate(512, 1728); g.rotate(Math.PI); g.fillText('B1G', 0, 0); g.restore();
  // BOILERMAKERS baselines
  g.fillStyle = '#cfb991'; g.font = 'bold 56px Georgia, serif';
  g.fillText('B O I L E R M A K E R S', 512, 50);
  g.save(); g.translate(512, 1998); g.rotate(Math.PI); g.fillText('B O I L E R M A K E R S', 0, 0); g.restore();
  // center-court Boilermaker Gold & Black Motion 'P'
  g.save();
  g.translate(512, 1024);
  g.scale(2.15, 2.15);
  g.transform(1, 0, -0.24, 1, 0, 0);
  g.beginPath();
  g.moveTo(-98, 76); g.lineTo(-10, 76); g.lineTo(-10, 44); g.lineTo(-32, 44);
  g.lineTo(-32, 18); g.lineTo(34, 18); g.quadraticCurveTo(96, 18, 96, -34);
  g.quadraticCurveTo(96, -84, 34, -84); g.lineTo(-82, -84); g.lineTo(-82, -52);
  g.lineTo(-62, -52); g.lineTo(-62, 44); g.lineTo(-98, 44); g.closePath();
  g.moveTo(-26, -50); g.lineTo(24, -50); g.quadraticCurveTo(52, -50, 52, -32);
  g.quadraticCurveTo(52, -14, 24, -14); g.lineTo(-26, -14); g.closePath();
  g.lineWidth = 22; g.strokeStyle = '#141518'; g.lineJoin = 'miter'; g.stroke();
  g.lineWidth = 9; g.strokeStyle = '#ffffff'; g.stroke();
  g.fillStyle = '#cfb991'; g.fill('evenodd');
  g.restore();
  // KEADY COURT signatures near center sidelines
  g.fillStyle = '#1b1c20'; g.font = 'italic bold 34px Georgia, serif';
  g.fillText('KEADY COURT', 512, 745);
  g.fillText('KEADY COURT', 512, 1305);
  return ct(c);
}

function jumbotronTex() {
  const [c, g] = cnv(512, 256);
  const gr = g.createLinearGradient(0, 0, 512, 256);
  gr.addColorStop(0, '#0f1014'); gr.addColorStop(0.5, '#1d1e24'); gr.addColorStop(1, '#0c0d10');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#cfb991'; g.lineWidth = 10; g.strokeRect(8, 8, 496, 240);
  // chevrons
  g.strokeStyle = 'rgba(207, 185, 145, 0.35)'; g.lineWidth = 8;
  for (const sx of [-1, 1]) {
    g.beginPath(); g.moveTo(256 + sx * 120, 32); g.lineTo(256 + sx * 175, 128); g.lineTo(256 + sx * 120, 224); g.stroke();
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#cfb991'; g.font = 'bold 34px Arial, Helvetica, sans-serif';
  g.fillText('PURDUE  84   —   62  GUEST', 256, 52);
  g.fillStyle = '#ffffff'; g.font = 'bold 96px Georgia, serif';
  g.fillText('P', 256, 138);
  g.fillStyle = '#e8d4a2'; g.font = 'bold 26px Arial, Helvetica, sans-serif';
  g.fillText('KEADY COURT  •  MACKEY ARENA', 256, 218);
  return c;
}

function jumbotronCrownTex() {
  const [c, g] = cnv(512, 128);
  g.fillStyle = '#141518'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#cfb991'; g.fillRect(0, 0, 512, 10); g.fillRect(0, 118, 512, 10);
  g.fillStyle = '#e5cf9e'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 46px Georgia, serif';
  g.fillText('PURDUE BOILERMAKERS', 256, 66);
  return ct(c);
}

function concourseSignTex(label) {
  const [c, g] = cnv(512, 128);
  g.fillStyle = '#16171a'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#cfb991'; g.fillRect(0, 0, 512, 12); g.fillRect(0, 116, 512, 12);
  g.fillStyle = '#f2e2ba'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 46px Arial, Helvetica, sans-serif';
  g.fillText(label, 256, 66, 476);
  return c;
}

function bannerTex(title, sub) {
  const [c, g] = cnv(128, 256);
  g.fillStyle = '#17181b'; g.fillRect(0, 0, 128, 256);
  g.strokeStyle = '#cfb991'; g.lineWidth = 8; g.strokeRect(6, 6, 116, 244);
  g.fillStyle = '#cfb991'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 42px Georgia, serif'; g.fillText(title, 64, 96);
  g.fillStyle = '#ffffff'; g.font = 'bold 22px Arial, sans-serif'; g.fillText(sub, 64, 176);
  return c;
}

// ---- Holloway Gymnasium (volleyball, ps-holloway-p00) ----
// volleyball floor: 16 x 30 m charcoal-navy surround, 9 x 18 m maple court, white lines, gold PURDUE on both side surrounds.
// mapped canvas right = local +x, canvas up = local -z; PURDUE reads from the east bleachers.
function hollowayCourtTex() {
  const W = 512, H = 1024, sx = W / 16, sz = H / 30;
  const [c, g] = cnv(W, H);
  const R = rng(57);
  g.fillStyle = '#262a33'; g.fillRect(0, 0, W, H);
  const cx0 = (16 - 9) / 2 * sx, cz0 = (30 - 18) / 2 * sz;
  g.fillStyle = '#d9b47a'; g.fillRect(cx0, cz0, 9 * sx, 18 * sz);
  for (let x = cx0; x < cx0 + 9 * sx; x += 6) {
    const s = (R() - 0.5) * 18;
    g.fillStyle = `rgb(${217 + s | 0},${180 + s * 0.85 | 0},${122 + s * 0.6 | 0})`; g.fillRect(x, cz0, 5, 18 * sz);
  }
  g.strokeStyle = '#f4f2ec'; g.lineWidth = 3;
  g.strokeRect(cx0, cz0, 9 * sx, 18 * sz);
  const mid = H / 2;
  g.beginPath(); g.moveTo(cx0, mid); g.lineTo(cx0 + 9 * sx, mid);
  for (const s of [-1, 1]) { g.moveTo(cx0, mid + s * 3 * sz); g.lineTo(cx0 + 9 * sx, mid + s * 3 * sz); }
  g.stroke();
  g.fillStyle = '#cfb991'; g.font = 'bold 150px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const x of [cx0 / 2, W - cx0 / 2]) { g.save(); g.translate(x, mid); g.rotate(-Math.PI / 2); g.scale(1, 0.62); g.fillText('PURDUE', 0, 0); g.restore(); }
  return ct(c);
}
function mapleTex() {
  const [c, g] = cnv(256, 256);
  const R = rng(58);
  for (let x = 0; x < 256; x += 16) {
    const s = (R() - 0.5) * 22;
    g.fillStyle = `rgb(${212 + s | 0},${172 + s * 0.85 | 0},${112 + s * 0.6 | 0})`; g.fillRect(x, 0, 16, 256);
    g.fillStyle = 'rgba(110,74,34,0.18)'; g.fillRect(x + 15, 0, 1, 256);
    const j = R() * 256; g.fillRect(x, j, 15, 1);
  }
  return ct(c);
}
function deckTex() {
  const [c, g] = cnv(64, 64);
  g.fillStyle = '#d9c69c'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#b9a477'; g.fillRect(0, 0, 64, 10);
  g.fillStyle = '#e6d6b0'; g.fillRect(0, 30, 64, 6);
  return ct(c);
}
function netTex() {
  const [c, g] = cnv(64, 64);
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(20,20,24,0.9)'; g.lineWidth = 2;
  for (let i = 0; i <= 64; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
  return ct(c);
}
function hollowayBoardTex() {
  const [c, g] = cnv(512, 192);
  g.fillStyle = '#0d0e12'; g.fillRect(0, 0, 512, 192);
  g.fillStyle = '#cfb991'; g.fillRect(0, 0, 512, 8); g.fillRect(0, 184, 512, 8);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.font = 'bold 30px Arial, Helvetica, sans-serif';
  g.fillText('PURDUE   2   SET 3   1   GUEST', 256, 44);
  g.fillStyle = '#cfb991'; g.font = 'bold 64px Georgia, serif'; g.fillText('P', 256, 108);
  g.fillStyle = '#e8d4a2'; g.font = 'bold 24px Arial, Helvetica, sans-serif'; g.fillText('HOLLOWAY GYMNASIUM', 256, 160);
  return c;
}

// One clamped 1024 x 640 canvas for the 7 banners, the two scoreboards and the two sign quads (perf: 11 interior
// textures -> 1, the banners one draw). Cells are [x, y, w, h] in canvas pixels; cellUV maps a quad's 0..1 UVs onto one.
const ATLAS_W = 1024, ATLAS_H = 640;
const BANNERS = [['BIG TEN', 'CHAMPIONS'], ['1969', 'FINAL FOUR'], ['NCAA', '2022'], ['NCAA', '2023'], ['16', 'ATKINSON'], ['20', 'CLEVELAND'], ['B1G', 'VOLLEYBALL']];
const CELL = { jumbotron: [0, 256, 512, 256], holloBoard: [512, 256, 512, 192], vomSign: [0, 512, 512, 128], holloSign: [512, 512, 512, 128] };
BANNERS.forEach((_, i) => { CELL[`ban${i}`] = [i * 128, 0, 128, 256]; });
const HOLLO_BAN = (n) => `ban${n + 1}`; // Holloway banners hb1..hb5 = BANNERS[2..6]
function cellUV(k) {
  const [x, y, w, h] = CELL[k], u0 = x / ATLAS_W, u1 = (x + w) / ATLAS_W, v0 = 1 - (y + h) / ATLAS_H, v1 = 1 - y / ATLAS_H;
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
}
function signAtlas() {
  const [c, g] = cnv(ATLAS_W, ATLAS_H);
  g.fillStyle = '#16171a'; g.fillRect(0, 0, ATLAS_W, ATLAS_H);
  BANNERS.forEach(([t, s], i) => { g.drawImage(bannerTex(t, s), i * 128, 0); });
  g.drawImage(jumbotronTex(), 0, 256);
  g.drawImage(hollowayBoardTex(), 512, 256);
  g.drawImage(concourseSignTex('KEADY COURT  •  VOMITORY'), 0, 512);
  g.drawImage(concourseSignTex('HOLLOWAY GYMNASIUM'), 512, 512);
  const t = ct(c);
  t.wrapS = t.wrapT = 1001; // ClampToEdgeWrapping
  return t;
}

export async function build(G = {}, zone = {}) {
  void zone;
  const T = G.terrain || null;
  const MACKEY_RING = data.ring;
  const concourseWorldY = T ? T.footprintBaseY(MACKEY_RING) : 0;

  const noGrass = []; // team world: paved polygons the grass tufts stay off (loader `noGrass`)
  // 1) Flatten outer arena pad + SW plaza + East Atrium to concourseWorldY so exterior doors meet grade flush
  if (T && T.flattenPoly) {
    const swPlazaPad = [
      ...E.slice(10, 26),
      [-110, -614], [-110, -708], [-155, -720],
      // road side held ~9 m east of the Wooden Dr centreline (OSM way 1315532361) so the 5 m blend falls on the plaza side
      // and the street keeps its graded bed (team world, Dec 2026; was [-230,-630] on the carriageway)
      [-216, -714], [-238, -680], [-225.2, -629.4], [-216.5, -613], [-212, -603], [-178, -598],
    ];
    T.flattenPoly(MACKEY_RING, concourseWorldY, 5);
    T.flattenPoly(BASE, concourseWorldY, 5);
    T.flattenPoly(WING, concourseWorldY, 5);
    T.flattenPoly(swPlazaPad, concourseWorldY, 5);
    // Holloway hall + lobby floors sit at grade: sink the terrain under them so it can't z-fight the maple
    T.flattenPoly([[-151, -756], [-121, -756], [-121, -702], [-132, -702], [-132, -714], [-151, -714]], concourseWorldY - 0.4, 0.8);
    // East Atrium slab (world x -142..-112.6, z -701..-617) was z-fighting the flattened grade: sink it under the floor,
    // inset 0.6 m so the blend stays under the slab and the doorways still meet grade
    T.flattenPoly([[-141.4, -700.4], [-113.2, -700.4], [-113.2, -617.6], [-141.4, -617.6]], concourseWorldY - 0.4, 0.5);
    // 2) CRITICAL: Lower terrain inside the inner arena bowl below sunken Keady Court (-5.2 m)
    const INNER_BOWL_POLY = ngon(C[0], C[1], 30.8, 36);
    T.flattenPoly(INNER_BOWL_POLY, concourseWorldY - 5.3, 1.5);
  }

  const brickT = tex('hifi/cary-quad/brick.jpg');
  const brickN = tex('hifi/cary-quad/brick_n.jpg', { srgb: false });
  const stoneT = tex('hifi/cary-quad/stone.jpg');

  const clearGlass = clearArchGlassMaterial({ name: 'mackey_clear_glass', tint: 0xd0e2dc, minAlpha: 0.12, maxAlpha: 0.78 });
  const pGlass = parallaxGlassMaterial({ name: 'mackey_parallax_glass', room: [4.2, 4.2, 5.5], lit: 0.62, seed: 55, color: 0x7c93a3 });

  const M = {
    brick: std({ map: brickT, normalMap: brickN, color: 0xd9ad98, roughness: 0.92 }),
    brickDark: std({ map: brickT, normalMap: brickN, color: 0xb68674, roughness: 0.94 }),
    stone: std({ map: stoneT, color: 0xffffff, emissive: 0x3c3830, roughness: 0.85 }), // pale cream limestone (commons-mackey-02)
    reveal: std({ color: 0xbdb3a0, roughness: 0.9 }),
    fascia: std({ color: 0xb8976f, emissive: 0x16110b, roughness: 0.65 }),
    soffit: std({ color: 0x6b665e, roughness: 0.82 }), // portico soffit reads dark in shade (commons-mackey-02)
    dome: std({ map: seamTex({ base: '#bc9670', seam: '#8a6a48', ribs: 12, seed: 7 }), color: 0xffffff, emissive: 0x1e160e, roughness: 0.46, metalness: 0.28 }),
    domeRib: std({ color: 0xead2ac, emissive: 0x241c12, roughness: 0.35, metalness: 0.35 }),
    arc: std({ color: 0x4a4641, roughness: 0.95 }),
    lamp: new MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff5dc, emissiveIntensity: 2.0, roughness: 0.3, side: DoubleSide }),
    slot: std({ map: louverSlotTex(), color: 0xb8c0c8, roughness: 0.9, metalness: 0, envMapIntensity: 0.15 }), // matte-ish so the SW sun doesn't wash the slits white
    doorFrame: std({ color: 0x5a5d61, roughness: 0.45, metalness: 0.4 }), // dark anodised frames (commons-mackey-02)
    curtain: pGlass,
    clearGlass,
    gravel: std({ color: 0x938f87, roughness: 1 }),
    roofW: std({ color: 0xdcdad4, roughness: 0.9 }),
    dark: std({ color: 0x1b1c1e, roughness: 0.55 }),
    void: std({ color: 0x141618, roughness: 1 }),
    metal: std({ color: 0xbcc0c4, roughness: 0.42, metalness: 0.6 }),
    gold: std({ color: 0xcfb991, roughness: 0.48, metalness: 0.25 }),
    mech: std({ color: 0xa6a6a2, roughness: 0.7 }),
    swSign: std({ map: swSignTex(), roughness: 0.55, metalness: 0.3, alphaTest: 0.35 }),
    swHeader: std({ map: swHeaderTex(), roughness: 0.55 }),
    pylon: std({ map: pylonTex(), roughness: 0.6 }),
    motionP: std({ map: motionPTex({ louvers: true }), roughness: 0.45, metalness: 0.35 }),
    plaqueP: std({ map: motionPTex({ bg: '#18191c', louvers: false, w: 256, h: 256 }), roughness: 0.5 }),
    plaza: std({ color: 0xd8cfc0, roughness: 0.92 }),
    paver: std({ color: 0x8c4b3b, roughness: 0.92 }), // red brick paver band at the forecourt curb
    trunk: std({ color: 0x5a4a3c, roughness: 0.95 }),
    lawn: std({ map: lawnTex(), roughness: 0.95 }),
    mulch: std({ color: 0x4a3426, roughness: 1 }),
    leaf: std({ color: 0x5c7a34, roughness: 0.9, flatShading: true }),
  };

  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const extGroup = new Group(); extGroup.name = 'mackey-exterior';
  extGroup.position.set(0, concourseWorldY, 0);
  const near = new Group(), far = new Group();
  near.name = 'mackey-near'; far.name = 'mackey-far';
  const WB = (glass) => ({ wall: B.brick, reveal: B.reveal, glass, stone: B.stone, void: B.void });
  const WBp = (glass) => ({ ...WB(glass), reveal: B.brickDark }); // portico recesses: shaded brick returns

  // ============================================================================
  // PART 1: 360° EXTERIOR (DRUM + 3D RIBBED DOME + SW PORTICO + EAST WING + NE MOTION-P TOWER)
  // ============================================================================

  // ---------- 1A. Upper Circular Arena Drum: 24 bays of 3 facets, 5 recessed brick fluting channels + white louvered slots ----------
  const NF = 72, DA = (Math.PI * 2) / NF;
  const y0At = (z) => (z === 'W' ? HW - 0.45 : z === 'B' ? HB - 0.4 : 0);
  for (let i = 0; i < NF; i++) {
    const a0 = -Math.PI + i * DA, a1 = a0 + DA, z = zoneAt(a0 + DA / 2);
    const y0 = Math.min(...[a0 + 0.004, a0 + DA / 2, a1 - 0.004].map((a) => y0At(zoneAt(a))));
    const F = face(PR(RW, a0), PR(RW, a1), C), L = F.L, k = 3 / L, bay = Math.floor(i / 3), j = i % 3;
    const holes = [];
    if (z !== 'W' && bay % 3 !== 0) {
      // commons-mackey-02: bays run plain brick, slits, slits between the tan pilasters; each slit bay has a dense group of
      // 7 narrow dark-glass strips from just above the base roof to ~0.9 m under the fascia soffit (spaced to clear facet joints)
      for (const d of [-2.25, -1.5, -0.75, 0, 0.75, 1.5, 2.25]) {
        const s = d - (j - 1) * L + L / 2;
        if (s - 0.18 < 0.05 || s + 0.18 > L - 0.05) continue;
        holes.push({ s0: s - 0.18, s1: s + 0.18, h0: HB + 0.1, h1: HD - 0.9, d: 0.22, frame: 0 });
      }
    }
    if (z === 'N') holes.push({ s0: L / 2 - 0.55, s1: L / 2 + 0.55, h0: 2.2, h1: 3.3, d: 0.22, frame: 0.1 });
    wallHoles({ ...WB(B.slot), reveal: B.brickDark }, F, 0, L, y0, HD, holes, { k });
    if (z !== 'W' && bay % 3 === 0) fband(B.stone, F, 0, L, HB + 0.55, HB + 0.88, 0, 0.1, 1 / 2.7);
    if (z === 'N') {
      fband(B.stone, F, 0, L, -1.5, 0.9, 0, 0.1, 1 / 2.7);
      fband(B.stone, F, 0, L, HB - 0.35, HB, 0, 0.9, 1 / 2.7);
    }
  }
  // Roof annuli & radial closing walls between drum and base/wing roofs
  const ang = (p) => Math.atan2(p[1] - C[1], p[0] - C[0]);
  const aB0 = ang(E[78]), aB1 = ang(E[0]) + Math.PI * 2, aW0 = ang(E[67]);
  for (const [s0, s1, yy, rb] of [[aB0, aB1, HB - 0.42, B.gravel], [aW0, aB0, HW - 0.47, B.roofW]]) {
    const n = Math.ceil((s1 - s0) / (Math.PI / 60));
    for (let m = 0; m < n; m++) {
      const b0 = s0 + ((s1 - s0) * m) / n, b1 = s0 + ((s1 - s0) * (m + 1)) / n;
      rb.q(P3(RW - 0.2, b0, yy), P3(RW - 0.2, b1, yy), P3(RF + 1.2, b1, yy), P3(RF + 1.2, b0, yy), 0.25, 0.25);
    }
  }
  for (const [p, dir, y0, y1] of [[E[0], -1, 0, HB], [E[67], 1, 0, HW], [E[78], -1, HB - 0.4, HW]]) {
    const a = ang(p), F = face(PR(RW - 0.1, a), p, PR(RW + 1, a + dir * 0.05)), L = F.L;
    fq(B.brick, F, 0, L, y0, y1, 0, kFor(L));
    fband(B.stone, F, 0, L, y1 - 0.6, y1, 0, 0.1, 1 / 2.7);
  }
  // 24 proud Indiana limestone pilasters
  for (let b = 0; b < 24; b++) {
    const a = -Math.PI + b * 15 * (Math.PI / 180);
    const y0 = Math.min(y0At(zoneAt(a - 0.02)), y0At(zoneAt(a + 0.02)));
    obox(B.stone, PR(RW + 0.24, a), [-Math.sin(a), Math.cos(a)], 0.56, 0.34, y0, HD, 1 / 2.7);
  }

  // ---------- 1B. Fascia Ring, Soffit, Dome Shell & 96 TRUE 3D Extruded Radial Exterior Dome Ribs ----------
  lathe(B.soffit, C[0], C[1], [[RW - 0.3, HD], [RF, HD]], 96);
  lathe(B.fascia, C[0], C[1], [[RF, HD], [RF, HF]], 96, { ku: 24, kv: 0.3 });
  lathe(B.fascia, C[0], C[1], [[RF, HF], [RF - 0.45, HF]], 96);
  lathe(B.stone, C[0], C[1], [[RF + 0.06, HD + 0.85], [RF + 0.06, HD + 1.02]], 96);
  lathe(B.dark, C[0], C[1], [[RF - 0.45, HF], [RF - 0.3, HF + 0.35]], 96);
  const domeRadii = [47.3, 46.5, 45.2, 43.2, 40.5, 37.0, 32.5, 27.0, 21.0, 14.5, 8.5, 2.5];
  lathe(B.dome, C[0], C[1], domeRadii.map((r) => [r, domeExtY(r)]), 96, { ku: 36, kv: 0.25 });
  // 96 light standing-seam radial ribs (they read as fine pale lines on the tan dome in commons-mackey-02) converging to the central oculus ring
  const ribRadii = [47.1, 43.5, 38.0, 31.0, 23.0, 14.5, 6.5, 2.7];
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    for (let s = 0; s + 1 < ribRadii.length; s++) {
      const rA = ribRadii[s], rB = ribRadii[s + 1];
      beam(B.domeRib, P3(rA, a, domeExtY(rA) + 0.14), P3(rB, a, domeExtY(rB) + 0.14), 0.16, 0.26);
    }
  }
  cylY(B.metal, C[0], C[1], 2.75, domeExtY(2.75) - 0.05, DOME_TOP + 0.4, 24, 2.4);
  cylY(B.metal, C[0], C[1], 0.65, DOME_TOP + 0.4, DOME_TOP + 0.8, 10, 0.4);

  // ---------- 1C. Lower Concourse Base Wrap & Hero Morgan & Kate Burke Southwest Main Entrance ----------
  fillPoly(B.gravel, BASE, HB - 0.35, 0.25);
  const baseBands = (F, L, H, skipPlinth = false) => {
    if (!skipPlinth) fband(B.stone, F, 0, L, -1.2, 1.1, 0, 0.1, 1 / 2.7);
    // 3 thin flush limestone horizontal pinstripes (photo 01, 08)
    for (const py of [4.2, 5.1, 5.95]) fband(B.stone, F, 0, L, py, py + 0.11, 0, 0.05, 1 / 2.7);
    // stepped 3-course Indiana limestone cornice parapet (y = 6.4..7.6 m)
    fband(B.stone, F, 0, L, H - 1.15, H - 0.72, 0, 0.09, 1 / 2.7);
    fband(B.stone, F, 0, L, H - 0.72, H - 0.34, 0, 0.14, 1 / 2.7);
    fband(B.stone, F, 0, L, H - 0.34, H, 0, 0.2, 1 / 2.7);
    fledge(B.stone, F, 0, L, H, -0.35, 0.2, 1 / 2.7);
  };

  // Helper: recessed white-framed aluminum door bank with OPEN center walk-in doors + transoms
  const buildSwDoorBank = (F, s0, s1, depth, leaves, openCenter) => {
    const w = s1 - s0, lw = w / leaves, hDoor = 2.45, hTot = 3.55;
    const o = -depth;
    // dark navy/gold interior fascia header above door bank (photo 08)
    fq(B.swHeader, F, s0, s1, hTot, 4.35, o + 0.04, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    // outer silver/white aluminum head & jamb rails
    fband(B.doorFrame, F, s0, s1, hTot - 0.1, hTot, o, o + 0.12, 1);
    fband(B.doorFrame, F, s0, s1, hDoor - 0.08, hDoor + 0.08, o, o + 0.1, 1);
    // soffit ceiling of recessed portico with round LED downlights
    fledge(B.soffit, F, s0 - 0.4, s1 + 0.4, 4.38, -depth - 0.2, 0.05, 0.5);
    for (let m = 0; m < 3; m++) {
      const sp = s0 + w * ((m + 0.5) / 3);
      fledge(B.lamp, F, sp - 0.22, sp + 0.22, 4.35, -depth * 0.55 - 0.22, -depth * 0.55 + 0.22, 1);
    }
    // vertical mullions + glazed leaves (skip glass on open center pair so players walk right in!)
    const mid0 = Math.floor((leaves - 2) / 2), mid1 = mid0 + 1;
    for (let m = 0; m <= leaves; m++) {
      const sm = s0 + m * lw;
      const isCenter = openCenter && m === mid0 + 1;
      if (!isCenter) fband(B.doorFrame, F, sm - 0.045, sm + 0.045, 0, hTot, o, o + 0.09, 1);
    }
    for (let m = 0; m < leaves; m++) {
      const a = s0 + m * lw + 0.05, b = s0 + (m + 1) * lw - 0.05;
      // transom glass always present
      fq(B.clearGlass, F, a, b, hDoor + 0.08, hTot - 0.1, o + 0.03, 1);
      const isOpen = openCenter && (m === mid0 || m === mid1);
      if (isOpen) {
        // door leaf swung 85 deg inward against jamb (visual open double doors)
        const hingeS = m === mid0 ? a : b;
        const swingDir = m === mid0 ? 1 : -1;
        const p0 = F.P(hingeS, 0.04, o), p1 = F.P(hingeS + swingDir * 0.12, 0.04, o - lw * 0.85);
        const p2 = F.P(hingeS + swingDir * 0.12, hDoor - 0.06, o - lw * 0.85), p3 = F.P(hingeS, hDoor - 0.06, o);
        B.clearGlass.q(p0, p1, p2, p3, 1, 1);
        beam(B.doorFrame, p0, p1, 0.06, 0.1); beam(B.doorFrame, p3, p2, 0.06, 0.1);
      } else {
        fq(B.clearGlass, F, a, b, 0.14, hDoor - 0.08, o + 0.03, 1);
        fband(B.doorFrame, F, a, b, 0, 0.14, o, o + 0.08, 1); // kick plate
        fband(B.doorFrame, F, a, b, 0.96, 1.04, o + 0.04, o + 0.1, 1); // push bar
      }
    }
  };

  const PO = 2.8; // SW portico canopy projection beyond the base wall (commons-mackey-02)
  let plazaPoly = null; // SW plaza paving (world [x,z]); also cleared of world trees
  const extColliders = []; // world [[x,z]..] polys, y0, y1 -> K.collide once the interior kit exists
  for (let i = 0; i < 23; i++) {
    const a = E[i], b = E[i + 1], F = edgeFace(a, b, BASE), L = F.L;
    if (L < 0.2) continue;
    const k = kFor(L), holes = [];
    let glass = B.curtain;
    if (i === 13) {
      // SW Portico Bay 1 (left 7-leaf bank, open walk-in center)
      holes.push({ s0: 0.75, s1: L - 0.75, h0: 0, h1: 4.38, d: 3.4, frame: 0, open: true });
      wallHoles(WBp(glass), F, 0, L, 0, HB, holes, { k });
      baseBands(F, L, HB, true);
      fband(B.stone, F, 0, 0.82, -1.2, 1.1, 0, 0.12, 1 / 2.7);
      fband(B.stone, F, L - 0.82, L, -1.2, 1.1, 0, 0.12, 1 / 2.7);
      // vertical white tubular LED sconce on pier
      fband(B.lamp, F, L - 0.48, L - 0.32, 1.65, 3.65, 0.05, 0.16, 1);
      buildSwDoorBank(F, 0.85, L - 0.85, 3.3, 7, true);
      fledge(B.plaza, F, 0, L, 0.02, -4.2, 0.2, 0.5);
    } else if (i === 14) {
      // SW Portico Bay 2 (center hero entrance with 2-line sign + 6-leaf door bank + open walk-in center!)
      holes.push({ s0: 0.7, s1: L - 0.7, h0: 0, h1: 4.38, d: 4.0, frame: 0, open: true });
      wallHoles(WBp(glass), F, 0, L, 0, HB, holes, { k });
      baseBands(F, L, HB, true);
      // Brick piers with limestone bases, necking band at y = 4.5 m, and vertical LED sconces!
      for (const [ps0, ps1, sx] of [[0, 0.75, 0.38], [L - 0.75, L, L - 0.38]]) {
        fband(B.stone, F, ps0, ps1, -1.2, 1.15, 0, 0.14, 1 / 2.7);
        fband(B.stone, F, ps0, ps1, 4.42, 4.68, 0, 0.14, 1 / 2.7);
        fband(B.lamp, F, sx - 0.08, sx + 0.08, 1.65, 3.65, 0.06, 0.17, 1);
      }
      // Two-line hero exterior sign on the projecting canopy fascia: MACKEY ARENA / MORGAN & KATE BURKE SOUTHWEST ENTRANCE
      fq(B.swSign, F, 0.55, L - 0.55, 4.95, 6.58, PO + 0.14, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      buildSwDoorBank(F, 0.78, L - 0.78, 3.9, 6, true);
      fledge(B.plaza, F, 0, L, 0.02, -4.8, 0.2, 0.5);
    } else if (i === 15) {
      // SW Portico Bay 3 (narrower right entry bay + open center double doors)
      holes.push({ s0: 0.45, s1: L - 0.45, h0: 0, h1: 4.38, d: 3.4, frame: 0, open: true });
      wallHoles(WBp(glass), F, 0, L, 0, HB, holes, { k });
      baseBands(F, L, HB, true);
      fband(B.stone, F, L - 0.55, L, -1.2, 1.15, 0, 0.14, 1 / 2.7);
      fband(B.lamp, F, L - 0.34, L - 0.18, 1.65, 3.65, 0.06, 0.17, 1);
      buildSwDoorBank(F, 0.5, L - 0.5, 3.3, 2, true);
      fledge(B.plaza, F, 0, L, 0.02, -4.2, 0.2, 0.5);
    } else {
      if (i === 8 || i === 11) {
        // West curved concourse egress black double doors with Motion-P plaques (photo 06)
        holes.push({ s0: L / 2 - 1.0, s1: L / 2 + 1.0, h0: 0, h1: 2.55, d: 0.3, frame: 0.12, sill: false, glass: false });
        fq(B.plaqueP, F, L / 2 - 0.55, L / 2 + 0.55, 2.85, 3.85, 0.06, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      } else if ((i >= 17 || i <= 6) && L > 5) { // window rhythm on the long west/north-west base walls too
        for (let s = 2.0; s + 1.6 < L - 1; s += 4.4) holes.push({ s0: s, s1: s + 1.6, h0: 1.35, h1: 4.05, d: 0.22, frame: 0.12 });
      }
      wallHoles(WB(glass), F, 0, L, 0, HB, holes, { k });
      baseBands(F, L, HB, false);
    }
  }
  // SW portico canopy: a flat brick-faced canopy projecting PO m over the recessed door banks, carried on brick piers
  // with limestone bases at each bay joint, deep dark soffit with downlights, limestone bands and coping (commons-mackey-02)
  for (let i = 13; i <= 15; i++) {
    const F = edgeFace(E[i], E[i + 1], BASE), L = F.L, k = kFor(L), yT = HB + 0.3;
    fband(B.brick, F, 0, L, 4.4, yT, 0, PO, k);
    fledge(B.soffit, F, 0, L, 4.37, 0, PO - 0.02, 0.5);
    for (let m = 0; m < Math.max(1, Math.round(L / 3)); m++) {
      const sp = (L * (m + 0.5)) / Math.max(1, Math.round(L / 3));
      fledge(B.lamp, F, sp - 0.2, sp + 0.2, 4.35, PO * 0.5 - 0.2, PO * 0.5 + 0.2, 1);
    }
    fband(B.stone, F, -0.02, L + 0.02, 4.4, 4.72, PO, PO + 0.1, 1 / 2.7);
    fband(B.stone, F, -0.02, L + 0.02, yT - 0.45, yT, PO - 0.05, PO + 0.18, 1 / 2.7);
    fledge(B.gravel, F, 0, L, yT + 0.01, 0, PO - 0.05, 0.25);
    if (i !== 14) for (const py of [5.25, 6.1]) fband(B.stone, F, 0, L, py, py + 0.11, PO, PO + 0.05, 1 / 2.7);
    const piers = i === 15 ? [0, L] : [0];
    for (const s of piers) {
      const p = F.P(s, 0, PO - 0.45), c = [p[0], p[2]], u = [F.du, F.dv];
      obox(B.brick, c, u, 0.48, 0.45, -1.2, 4.4, kFor(1));
      obox(B.stone, c, u, 0.54, 0.51, -1.2, 1.05, 1 / 2.7);
      obox(B.stone, c, u, 0.52, 0.49, 4.1, 4.4, 1 / 2.7);
      fq(B.lamp, F, s - 0.07, s + 0.07, 1.7, 3.6, PO + 0.01, 1);
      const w = [[-0.5, -0.47], [0.5, -0.47], [0.5, 0.47], [-0.5, 0.47]].map(([a, b]) => [c[0] + u[0] * a + F.n[0] * b, c[1] + u[1] * a + F.n[1] * b]);
      extColliders.push([w, -0.5, 4.4]);
    }
  }
  // 8 black cylindrical steel security bollards in front of SW Portico (photo 07) + SW plaza paving + bike racks
  {
    // chord across the convex portico arc: edgeFace would flip it inward, so orient straight off the arena centre
    const F = face(E[13], E[16], C);
    plazaPoly = [
      F.P(-3.5, 0, 0.1).filter((_, k) => k !== 1),
      F.P(F.L + 3.5, 0, 0.1).filter((_, k) => k !== 1),
      F.P(F.L + 7, 0, 17).filter((_, k) => k !== 1),
      F.P(-7, 0, 17).filter((_, k) => k !== 1),
    ];
    fillPoly(B.plaza, plazaPoly, 0.05, 0.25);
    noGrass.push(plazaPoly); // team world
    // commons-mackey-02: a deep open paved forecourt; the eight black bollards stand in one straight row along its street
    // edge, from the left canopy pier to past the right end of the canopy, behind a red paver band at the curb
    for (let m = 0; m < 8; m++) {
      const s = 0.2 * F.L + (m / 7) * (0.68 * F.L);
      const p = F.P(s, 0, 15.6);
      cylY(B.dark, p[0], p[2], 0.11, 0, 1.08, 10, 0.105);
      cylY(B.metal, p[0], p[2], 0.115, 1.08, 1.14, 10, 0.08);
      extColliders.push([[[p[0] - 0.13, p[2] - 0.13], [p[0] + 0.13, p[2] - 0.13], [p[0] + 0.13, p[2] + 0.13], [p[0] - 0.13, p[2] + 0.13]], -0.5, 1.1]);
    }
    {
      const ring = (s0, s1, o0, o1) => [F.P(s0, 0, o0), F.P(s1, 0, o0), F.P(s1, 0, o1), F.P(s0, 0, o1)].map((p) => [p[0], p[2]]);
      fillPoly(B.paver, ring(-1, F.L + 4, 16.3, 16.8), 0.08, 0.5);
      // two dark granite planter cubes beside the left canopy pier
      for (const s of [-1.2, 0.3]) {
        const p = F.P(s, 0, 5.2), u = [F.du, F.dv];
        obox(B.dark, [p[0], p[2]], u, 0.6, 0.45, 0, 0.62, 1);
      }
    }
    // U-loop bike racks along west concourse walk (photo 07)
    for (let m = 0; m < 5; m++) {
      const p = F.P(-4.5 + m * 1.1, 0, 3.2);
      cylY(B.dark, p[0] - 0.25, p[2], 0.03, 0, 0.78, 6);
      cylY(B.dark, p[0] + 0.25, p[2], 0.03, 0, 0.78, 6);
      beam(B.dark, [p[0] - 0.25, 0.78, p[2]], [p[0] + 0.25, 0.78, p[2]], 0.055);
    }
    const clearOf = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dz]) => !inPoly(x + dx, z + dz, BASE) && !inPoly(x + dx, z + dz, WING));
    // second rack row along the base wall east of the portico (commons-mackey-02 shows bikes both sides)
    for (let m = 0; m < 6; m++) {
      const s = F.L + 1.2 + m * 1.1;
      const p = F.P(s, 0, 3.2);
      if (!clearOf(p[0], p[2], 0.8)) continue;
      const q0 = F.P(s, 0, 2.7), q1 = F.P(s, 0, 3.7);
      cylY(B.dark, q0[0], q0[2], 0.03, 0, 0.78, 6);
      cylY(B.dark, q1[0], q1[2], 0.03, 0, 0.78, 6);
      beam(B.dark, [q0[0], 0.78, q0[2]], [q1[0], 0.78, q1[2]], 0.055);
    }
    // mown grass beds with a mulch edge and stone curbs flanking the forecourt (commons-mackey-02): a long one in front of the
    // base wall west of the plaza, a second east of it behind the last bollards
    for (const [sa, sb, oa, ob] of [[-12, -2.2, 6.6, 16.9], [0.93 * F.L, F.L + 8, 9, 15.25]]) {
      const ring = (s0, s1, o0, o1) => [F.P(s0, 0, o0), F.P(s1, 0, o0), F.P(s1, 0, o1), F.P(s0, 0, o1)].map((p) => [p[0], p[2]]);
      fillPoly(B.mulch, ring(sa, sb, oa, ob), 0.08, 0.5);
      fillPoly(B.lawn, ring(sa + 0.4, sb - 0.4, oa + 0.4, ob - 0.3), 0.1, 0.25);
      for (const [s0, s1, o0, o1] of [[sa, sb, oa - 0.15, oa], [sa, sb, ob, ob + 0.15], [sa - 0.15, sa, oa - 0.15, ob + 0.15], [sb, sb + 0.15, oa - 0.15, ob + 0.15]]) fillPoly(B.stone, ring(s0, s1, o0, o1), 0.13, 1 / 2.7);
    }
    // young street trees: the big sapling in the west bed, two by the bike racks, two east; the shared walk-tree species
    // (small ornamental pears, forced in leaf) so they match the campus trees instead of low-poly balls
    const young = [];
    for (const [s, o, sc] of [[-6.8, 12.2, 0.95], [-14, 6.2, 0.8], [-19.5, 5.2, 0.75], [F.L + 6.5, 12, 0.9], [F.L + 12, 10, 0.85]]) {
      const p = F.P(s, 0, o);
      if (!clearOf(p[0], p[2], 2)) continue;
      young.push({ x: p[0], z: p[2], y: 0, sp: 'pear', scale: sc });
      extColliders.push([[[p[0] - 0.15, p[2] - 0.15], [p[0] + 0.15, p[2] - 0.15], [p[0] + 0.15, p[2] + 0.15], [p[0] - 0.15, p[2] + 0.15]], -0.5, 3]);
    }
    const tg = buildWalkTrees({ trees: young });
    tg.name = 'mackey-young-trees'; extGroup.add(tg);
    const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    pump.frustumCulled = false; pump.onBeforeRender = (r, sc, camera) => tg.update(camera); extGroup.add(pump);
  }

  // ---------- 1D. East Wing (2-storey brick/limestone, open walk-in colonnade & pavilion, NE 3-storey Motion-P Tower, North Rotunda) ----------
  fillPoly(B.roofW, WING, HW - 0.4, 0.25);
  for (let i = 23; i <= 66; i++) {
    const a = E[i], b = E[i + 1], F = edgeFace(a, b, WING), L = F.L;
    if (L < 0.2) continue;
    // North Glass Rotunda (E[43..55])
    if (i >= 43 && i <= 55) {
      fq(B.stone, F, 0, L, -1.2, 0.65, 0.02, 1 / 2.7);
      fq(B.curtain, F, 0, L, 0.65, HW - 1.0, 0, 1 / 6);
      fq(B.stone, F, 0, L, HW - 1.0, HW, 0.02, 1 / 2.7);
      fledge(B.stone, F, 0, L, HW, -0.3, 0.02, 1 / 2.7);
      continue;
    }
    // East 2-storey curved glass lobby pavilion (E[32..36]) — open walk-in center doors on E[34]
    if (i >= 32 && i <= 36) {
      const HP = HW + 1.4;
      const isEntry = i === 34;
      if (isEntry) {
        fq(B.stone, F, 0, L / 2 - 2.2, -1.2, 0.5, 0.03, 1 / 2.7);
        fq(B.stone, F, L / 2 + 2.2, L, -1.2, 0.5, 0.03, 1 / 2.7);
        fq(B.clearGlass, F, 0, L / 2 - 2.2, 0.5, 5.0, 0, 1 / 4.5);
        fq(B.clearGlass, F, L / 2 + 2.2, L, 0.5, 5.0, 0, 1 / 4.5);
        fq(B.clearGlass, F, L / 2 - 2.2, L / 2 + 2.2, 3.4, 5.0, 0, 1 / 4.5);
        fband(B.doorFrame, F, L / 2 - 2.25, L / 2 + 2.25, 3.35, 3.5, 0, 0.1, 1);
      } else {
        fq(B.stone, F, 0, L, -1.2, 0.5, 0.03, 1 / 2.7);
        fq(B.clearGlass, F, 0, L, 0.5, 5.0, 0, 1 / 4.5);
      }
      fq(B.dark, F, 0, L, 5.0, 5.6, 0.04, 1);
      fq(B.curtain, F, 0, L, 5.6, HP - 0.7, 0, 1 / 4.5);
      fq(B.metal, F, 0, L, HP - 0.7, HP, 0.06, 1);
      fledge(B.metal, F, 0, L, HP, -0.4, 0.06, 1);
      fq(B.metal, F, L, 0, HP - 0.7, HP, -0.4, 1);
      continue;
    }
    const k = kFor(L), holes = [], nb = Math.round(L / 4.5);
    const arcade = i === 30 || i === 38;
    const seEntry = i === 24;
    if (arcade) {
      const n = Math.max(2, Math.round((L - 0.9) / 4.6)), w = (L - 0.9 * (n + 1)) / n;
      for (let m = 0; m < n; m++) {
        const isOpen = (i === 30 && (m === 2 || m === 3)) || (i === 38 && m === 1);
        holes.push({ s0: 0.9 + m * (w + 0.9), s1: 0.9 + m * (w + 0.9) + w, h0: 0, h1: 4.2, d: 3.0, frame: 0, sill: false, glass: true, open: isOpen });
      }
    } else if (seEntry && L > 6) {
      holes.push({ s0: L / 2 - 2.2, s1: L / 2 + 2.2, h0: 0, h1: 3.4, d: 0.4, frame: 0.14, sill: false, open: true });
    }
    if (L > 3) {
      for (let m = 0; m < nb; m++) {
        const c = (m + 0.5) * (L / nb);
        if (seEntry && Math.abs(c - L / 2) < 2.8) continue;
        if (m % 2 === 0) {
          if (!arcade) holes.push({ s0: c - 0.9, s1: c + 0.9, h0: 1.4, h1: 4.0 });
          holes.push({ s0: c - 0.9, s1: c + 0.9, h0: 6.2, h1: 10.3 });
        } else {
          for (const o of [-0.55, 0.55]) {
            if (!arcade) holes.push({ s0: c + o - 0.3, s1: c + o + 0.3, h0: 1.4, h1: 4.0, frame: 0.1 });
            holes.push({ s0: c + o - 0.3, s1: c + o + 0.3, h0: 6.2, h1: 10.3, frame: 0.1 });
          }
        }
      }
    }
    wallHoles(arcade ? { ...WB(B.curtain), reveal: B.arc } : WB(B.curtain), F, 0, L, 0, HW, holes, { k });
    if (arcade) for (const h of holes) if (h.h0 === 0) fledge(B.arc, F, h.s0, h.s1, 0.02, 0, -h.d + 0.01, 0.5);
    if (!arcade && !seEntry) fband(B.stone, F, 0, L, -1.2, 1.15, 0, 0.1, 1 / 2.7);
    else if (arcade) {
      for (const h of holes) if (h.h0 === 0) fband(B.stone, F, h.s0 - 0.9, h.s0, -1.2, 1.15, 0, 0.1, 1 / 2.7);
      fband(B.stone, F, L - 0.9, L, -1.2, 1.15, 0, 0.1, 1 / 2.7);
    }
    fband(B.stone, F, 0, L, 4.4, 5.5, 0, 0.13, 1 / 2.7);
    fband(B.stone, F, 0, L, HW - 1.75, HW - 1.5, 0, 0.06, 1 / 2.7);
    fband(B.stone, F, 0, L, HW - 1.0, HW, 0, 0.16, 1 / 2.7);
    fledge(B.stone, F, 0, L, HW, -0.35, 0.16, 1 / 2.7);
  }
  {
    const F = edgeFace(E[78], E[23], WING), L = F.L;
    fq(B.brick, F, 0, L, HB - 0.4, HW, 0, kFor(L));
    fband(B.stone, F, 0, L, HW - 0.6, HW, 0, 0.1, 1 / 2.7);
  }

  // ---------- 1E. NE 3-Storey "Motion P" Glass Entrance Tower on Northwestern Ave (photo 05) ----------
  {
    // Projects from E[39]->E[40] along Northwestern Ave around z = -732..-746
    const F39 = edgeFace(E[39], E[40], WING);
    const sMid = F39.L * 0.54, tw = 12.2, td = 3.2, th = 16.8;
    const tRing = [
      F39.P(sMid - tw / 2, 0, -0.4), F39.P(sMid + tw / 2, 0, -0.4),
      F39.P(sMid + tw / 2, 0, td), F39.P(sMid - tw / 2, 0, td),
    ].map((p) => [p[0], p[2]]);
    const Ffront = face(tRing[2], tRing[3], [tRing[0][0], tRing[0][1]]);
    const Fside1 = face(tRing[1], tRing[2], [tRing[0][0], tRing[0][1]]);
    const Fside2 = face(tRing[3], tRing[0], [tRing[1][0], tRing[1][1]]);
    // 3-storey silver-aluminum & glass curtain-wall stairwell cube
    for (const Ft of [Ffront, Fside1, Fside2]) {
      fq(B.stone, Ft, 0, Ft.L, -1.2, 0.4, 0.02, 1 / 2.7);
      fq(B.curtain, Ft, 0, Ft.L, 0.4, th - 0.85, 0, 1 / 4.2);
      fq(B.metal, Ft, 0, Ft.L, th - 0.85, th, 0.08, 1);
      fledge(B.metal, Ft, 0, Ft.L, th, -0.4, 0.08, 1);
      // vertical aluminum curtain-wall mullions
      const nm = Math.max(2, Math.round(Ft.L / 2.4));
      for (let m = 0; m <= nm; m++) fband(B.metal, Ft, (Ft.L * m) / nm - 0.08, (Ft.L * m) / nm + 0.08, 0.4, th - 0.85, 0, 0.12, 1);
      // floor spandrel bands
      for (const fy of [4.2, 9.6, 13.0]) fband(B.metal, Ft, 0, Ft.L, fy, fy + 0.25, 0, 0.12, 1);
    }
    fillPoly(B.roofW, tRing, th - 0.2, 0.25);
    // Giant 3.8 m gold-and-black Purdue Motion-P emblem on horizontal silver sunshade louvers (y = 5.4..9.4 m, photo 05)
    fq(B.motionP, Ffront, 0.8, Ffront.L - 0.8, 5.4, 9.5, 0.22, 1, [[1, 0], [0, 0], [0, 1], [1, 1]]);
    fband(B.metal, Ffront, 0.7, Ffront.L - 0.7, 5.25, 5.42, 0, 0.28, 1);
    fband(B.metal, Ffront, 0.7, Ffront.L - 0.7, 9.48, 9.65, 0, 0.28, 1);
    // Ground-floor double silver-framed glazed doors beneath the Motion-P
    fband(B.doorFrame, Ffront, Ffront.L / 2 - 2.0, Ffront.L / 2 + 2.0, 2.55, 2.7, 0.02, 0.14, 1);
    fband(B.doorFrame, Ffront, Ffront.L / 2 - 2.0, Ffront.L / 2 - 1.88, 0, 2.6, 0.02, 0.14, 1);
    fband(B.doorFrame, Ffront, Ffront.L / 2 + 1.88, Ffront.L / 2 + 2.0, 0, 2.6, 0.02, 0.14, 1);
    fband(B.doorFrame, Ffront, Ffront.L / 2 - 0.05, Ffront.L / 2 + 0.05, 0, 2.6, 0.02, 0.14, 1);
  }

  // Rooftop clerestories, mechanical units, vertical MACKEY blade sign, and street fence + lamps
  for (const r of [boxRing(-134.5, -786, -120, -777), boxRing(-129.8, -691.9, -116.3, -681.3), boxRing(-127.7, -646.9, -114.2, -640.8)]) {
    prism(B.curtain, r, HW - 0.4, 16, 1 / 6, false);
    fillPoly(B.roofW, r, 16, 0.25);
    prism(B.metal, r, 16, 16.4, 1, false);
  }
  const R = rng(17);
  for (let m = 0; m < 9; m++) {
    const x = -140 + R() * 14, z = -800 + m * 15 + R() * 4;
    if (!inPoly(x, z, WING) || !inPoly(x + 3, z + 2, WING)) continue;
    prism(B.mech, boxRing(x, z, x + 2 + R() * 2, z + 1.5 + R()), HW - 0.4, HW + 0.8 + R() * 0.8, 1);
  }
  {
    const z = -689.2, xa = -115.6, xb = -113.9, t = 0.12, uv = [[1, 0], [0, 0], [0, 1], [1, 1]];
    obox(B.metal, [(xa + xb) / 2, z], [1, 0], (xb - xa) / 2 + 0.05, t + 0.03, 4.3, 11.3);
    const S = face([xa, z - t - 0.04], [xb, z - t - 0.04], [(xa + xb) / 2, z]);
    const N = face([xb, z + t + 0.04], [xa, z + t + 0.04], [(xa + xb) / 2, z]);
    fq(B.pylon, S, 0.06, S.L - 0.06, 4.5, 11.1, 0, 1, uv);
    fq(B.pylon, N, 0.06, N.L - 0.06, 4.5, 11.1, 0, 1, uv);
  }
  {
    const fencePath = [[-128, -603], [-104.8, -603], [-104.8, -762]];
    for (let s = 0; s + 1 < fencePath.length; s++) {
      const [a, b] = [fencePath[s], fencePath[s + 1]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = Math.round(L / 2.4);
      for (let m = 0; m <= n; m++) {
        // leave wide opening on Northwestern Ave in front of South Colonnade / East Pavilion
        const p = [a[0] + u[0] * (L * m) / n, a[1] + u[1] * (L * m) / n];
        if (s === 1 && p[1] > -672 && p[1] < -634) continue;
        obox(B.dark, p, u, 0.045, 0.045, 0, 1.2);
        cylY(B.dark, p[0], p[1], 0.07, 1.2, 1.32, 4, 0);
      }
      if (s === 0) {
        for (const y of [0.25, 1.0]) obox(B.dark, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], u, L / 2, 0.025, y, y + 0.05);
      } else {
        for (const [za, zb] of [[-603, -634], [-672, -762]]) {
          for (const y of [0.25, 1.0]) obox(B.dark, [-104.8, (za + zb) / 2], [0, -1], Math.abs(zb - za) / 2, 0.025, y, y + 0.05);
        }
      }
    }
    for (const [x, z] of [[-120, -601.5], [-103.4, -612], [-103.4, -640], [-103.4, -668], [-103.4, -696], [-103.4, -724], [-103.4, -752]]) {
      cylY(B.dark, x, z, 0.2, 0, 0.6, 8, 0.12); cylY(B.dark, x, z, 0.08, 0.6, 3.6, 8, 0.06);
      obox(B.dark, [x, z], [1, 0], 0.22, 0.22, 3.6, 3.7);
      obox(B.lamp, [x, z], [1, 0], 0.17, 0.17, 3.7, 4.3);
      cylY(B.dark, x, z, 0.27, 4.3, 4.6, 8, 0.03);
    }
  }

  let extTris = 0;
  for (const b of Object.values(B)) if (b.tris) {
    const m = b.mesh();
    if (b.mat.transparent) { m.castShadow = false; m.renderOrder = 2; }
    near.add(m);
    extTris += b.tris;
  }

  // ---------- Far LOD ----------
  const FM = {
    brick: std({ color: 0x7e4636, roughness: 1 }), fascia: std({ color: 0xc8a57a, roughness: 0.8 }),
    dome: std({ color: 0xc6a07a, roughness: 0.6 }), roof: std({ color: 0xcac8c2, roughness: 1 }),
    glass: std({ color: 0x5f7684, roughness: 0.3 }),
  };
  const FB = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  cylY(FB.brick, C[0], C[1], RW, 0, HD, 32, RW, false);
  lathe(FB.fascia, C[0], C[1], [[RW, HD], [RF, HD]], 32);
  lathe(FB.fascia, C[0], C[1], [[RF, HD], [RF, HF]], 32);
  lathe(FB.dome, C[0], C[1], [[RF, HF], [44, domeExtY(44)], [33, domeExtY(33)], [14, domeExtY(14)], [0, DOME_TOP + 0.3]], 32);
  prism(FB.brick, BASE, 0, HB, 1, false); fillPoly(FB.roof, BASE, HB, 1);
  prism(FB.brick, WING, 0, HW, 1, false); fillPoly(FB.roof, WING, HW, 1);
  for (let i = 43; i <= 55; i++) { const F = edgeFace(E[i], E[i + 1], WING); fq(FB.glass, F, 0, F.L, 0.6, HW - 1, 0.03); }
  for (let i = 32; i <= 36; i++) { const F = edgeFace(E[i], E[i + 1], WING); fq(FB.glass, F, 0, F.L, 0.5, HW + 0.7, 0.03); }
  let farTris = 0;
  for (const b of Object.values(FB)) if (b.tris) { far.add(b.mesh()); farTris += b.tris; }
  far.visible = false;
  extGroup.add(near, far);

  // ============================================================================
  // PART 2: SEAMLESS WALK-IN INTERIOR (CONCOURSE RING, 16 VOMITORIES, BOWL, SUNKEN KEADY COURT, DOME RIBS & JUMBOTRON)
  // ============================================================================
  const courtMap = keadyCourtTex();
  const signs = signAtlas();
  const K = createInterior({
    baseY: concourseWorldY,
    origin: [C[0], C[1]],
    yaw: 0,
    name: 'mackey-interior',
    materials: {
      wall: std({ color: 0xddd7cb, roughness: 0.9 }),
      brickInt: std({ map: brickT, normalMap: brickN, color: 0xcf9b89, roughness: 0.92 }),
      floor: std({ color: 0xbdb9b1, roughness: 0.48 }), // speckled concourse terrazzo
      ceiling: std({ color: 0xded8cb, roughness: 0.95 }), // cream acoustic dome deck
      trim: std({ color: 0x303236, roughness: 0.85 }), // charcoal concrete bowl risers
      dark: std({ color: 0x1a1b1e, roughness: 0.65 }), // matte black court apron & seats
      gold: std({ color: 0xcfb991, roughness: 0.52 }), // Purdue Boilermaker Gold seats
      rib: std({ color: 0xedeae2, roughness: 0.5, metalness: 0.15 }), // 48 white steel dome ribs
      steel: std({ color: 0x6c727a, roughness: 0.42, metalness: 0.7 }),
      orange: std({ color: 0xe64d14, roughness: 0.35, metalness: 0.4 }),
      courtMaple: std({ map: courtMap, roughness: 0.24, metalness: 0.05 }),
      jumbotron: new MeshStandardMaterial({ map: signs, emissive: 0xffffff, emissiveMap: signs, emissiveIntensity: 0.95, roughness: 0.3, side: DoubleSide }), // one canvas for map + emissive
      jumboCrown: new MeshStandardMaterial({ map: jumbotronCrownTex(), emissive: 0x5a4c32, emissiveIntensity: 0.5, roughness: 0.45, side: DoubleSide }),
      concession: new MeshStandardMaterial({ map: ct(concourseSignTex('BOILERMAKER CONCESSIONS')), emissive: 0x443a24, emissiveIntensity: 0.5, roughness: 0.5, side: DoubleSide }),
      vomSign: new MeshStandardMaterial({ map: signs, emissive: 0x443a24, emissiveIntensity: 0.45, roughness: 0.5, side: DoubleSide }),
      banners: std({ map: signs, roughness: 0.75 }),
      glass: clearGlass,
      // Holloway Gymnasium
      holloCourt: std({ map: hollowayCourtTex(), roughness: 0.3 }),
      maple: std({ map: mapleTex(), roughness: 0.3 }),
      truss: std({ color: 0xcdb98e, roughness: 0.7, metalness: 0.1 }),
      deck: std({ map: deckTex(), roughness: 0.8 }),
      wainGold: std({ color: 0xc9a86c, roughness: 0.8 }),
      bandBlack: std({ color: 0x17181b, roughness: 0.75 }),
      duct: std({ color: 0xb8bcc0, roughness: 0.4, metalness: 0.6 }),
      net: new MeshStandardMaterial({ map: netTex(), transparent: true, alphaTest: 0.3, side: DoubleSide, roughness: 0.9 }),
      holloBoard: new MeshStandardMaterial({ map: signs, emissive: 0xffffff, emissiveMap: signs, emissiveIntensity: 0.9, roughness: 0.3, side: DoubleSide }), // one canvas for map + emissive
      holloSign: new MeshStandardMaterial({ map: signs, emissive: 0x443a24, emissiveIntensity: 0.5, roughness: 0.5, side: DoubleSide }),
      lamp: new MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e2, emissiveIntensity: 2.2, roughness: 0.4 }),
    },
  });

  const NSEC = 16;
  const SEC_DA = (Math.PI * 2) / NSEC;
  const LXY = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  const toLoc = ([wx, wz]) => [wx - C[0], wz - C[1]];

  // ---------- 2A. Sunken Keady Court Slab (local y = -5.20 m) + Regulation Court Markings + Stanchions + Scorer's Table ----------
  K.slab({ x0: -18.8, z0: -18.8, x1: 18.8, z1: 18.8 }, COURT_Y, { thick: 0.38, mat: 'dark', soffit: 'dark', edge: 'dark', surface: 'wood' });
  // Full textured maple hardwood Keady Court (28.65 m N-S x 15.24 m E-W)
  {
    const Bcm = K.buf('courtMaple');
    const cy = COURT_Y + 0.008;
    Bcm.q([-7.62, cy, -14.325], [-7.62, cy, 14.325], [7.62, cy, 14.325], [7.62, cy, -14.325], 1, 1, [[0, 0], [0, 1], [1, 1], [1, 0]]);
  }
  // Crisp vector court lines via interior-kit courtMarkings (skip duplicate floor quad)
  K.courtMarkings({ x0: -7.62, z0: -14.325, x1: 7.62, z1: 14.325 }, { y: COURT_Y + 0.012, sport: 'basketball', floor: false, lineMat: 'paint', accentMat: 'gold' });

  // Twin regulation basketball hoop stanchions, tempered glass backboards & orange rims
  for (const sg of [-1, 1]) {
    const baseZ = sg * 15.1, rimZ = sg * 12.75;
    K.box(K.buf('dark'), 0, COURT_Y + 0.65, baseZ, 1.15, 1.3, 1.65); // padded base
    K.beam(K.buf('steel'), [0, COURT_Y + 1.15, baseZ], [0, COURT_Y + 3.45, baseZ - sg * 0.45], 0.24);
    K.beam(K.buf('steel'), [0, COURT_Y + 3.45, baseZ - sg * 0.45], [0, COURT_Y + 3.45, rimZ + sg * 0.48], 0.22);
    // backboard (clear glass + white border frame + shooter's square)
    const bbZ = rimZ + sg * 0.42;
    K.box(K.buf('glass'), 0, COURT_Y + 3.55, bbZ, 1.83, 1.07, 0.04);
    K.box(K.buf('paint'), 0, COURT_Y + 3.04, bbZ, 1.86, 0.05, 0.06);
    K.box(K.buf('paint'), 0, COURT_Y + 4.08, bbZ, 1.86, 0.05, 0.06);
    K.box(K.buf('paint'), -0.9, COURT_Y + 3.55, bbZ, 0.05, 1.08, 0.06);
    K.box(K.buf('paint'), 0.9, COURT_Y + 3.55, bbZ, 0.05, 1.08, 0.06);
    // orange rim (10 ft = 3.05 m above court!) + white net
    const rimY = COURT_Y + 3.05;
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
      const r = 0.23;
      K.beam(K.buf('orange'), [Math.cos(a0) * r, rimY, rimZ + Math.sin(a0) * r], [Math.cos(a1) * r, rimY, rimZ + Math.sin(a1) * r], 0.025);
      K.beam(K.buf('paint'), [Math.cos(a0) * r, rimY, rimZ + Math.sin(a0) * r], [Math.cos(a0) * 0.14, rimY - 0.42, rimZ + Math.sin(a0) * 0.14], 0.014);
    }
    K.collide([[-0.65, baseZ - 0.85], [0.65, baseZ - 0.85], [0.65, baseZ + 0.85], [-0.65, baseZ + 0.85]], COURT_Y, COURT_Y + 1.35, { surface: 'concrete', noNav: true });
  }
  // Scorer's table & team benches along west sideline (x = -9.6 m)
  K.box(K.buf('dark'), -9.8, COURT_Y + 0.42, 0, 0.9, 0.84, 14.0);
  K.box(K.buf('jumboCrown'), -9.32, COURT_Y + 0.45, 0, 0.05, 0.65, 13.4);
  for (const bz of [-10.5, 10.5]) {
    K.box(K.buf('gold'), -10.2, COURT_Y + 0.28, bz, 0.65, 0.56, 5.2);
    K.collide([[-10.6, bz - 2.6], [-9.8, bz - 2.6], [-9.8, bz + 2.6], [-10.6, bz + 2.6]], COURT_Y, COURT_Y + 0.65, { surface: 'wood', noNav: true });
  }

  // ---------- 2B. Outer Concourse Ring (y = 0.0 m), 16 Open Vomitories, Mid-Bowl Walkway & 16 Walkable Radial Aisle Stairs ----------
  const Bfl = K.buf('floor'), Bce = K.buf('ceiling'), Btr = K.buf('trim'), Bgd = K.buf('gold'), Bdk = K.buf('dark');
  const Bgl = K.buf('glass'), Bst = K.buf('steel'), Bvc = K.buf('vomSign'), Bcn = K.buf('concession');
  const openOuterSections = new Set([0, 1, 4, 5, 15]); // SW Vestibule (4, 5) + East Pavilion Atrium (15, 0, 1)
  // team world (loader visibility): the concourse bays behind the open entrances are seen from outside through the SW doors
  // and the East atrium glass, so their floor, soffit, walls and column go in the always-drawn shell layer (K.shell); the
  // bowl, court, dome, Holloway and the closed bays are contents (K.group), which the loader hides at range.
  const [SBfl, SBce] = K.inShell(() => [K.buf('floor'), K.buf('ceiling')]);

  for (let k = 0; k < NSEC; k++) {
    const a0 = k * SEC_DA, a1 = (k + 1) * SEC_DA, am = (a0 + a1) * 0.5;
    const open = openOuterSections.has(k), inS = open ? K.inShell : (fn) => fn();
    // Concourse + Vomitory + Mid-Bowl Walkway floor wedge (r = 28.75..45.55, local y = 0.0 m)
    const wIn0 = LXY(28.75, a0), wIn1 = LXY(28.75, a1), wOut1 = LXY(45.55, a1), wOut0 = LXY(45.55, a0);
    (open ? SBfl : Bfl).q([wIn0[0], 0, wIn0[1]], [wOut0[0], 0, wOut0[1]], [wOut1[0], 0, wOut1[1]], [wIn1[0], 0, wIn1[1]], 0.25, 0.25);
    K.collide([wIn0, wOut0, wOut1, wIn1], -0.35, 0.0, { surface: 'concrete', noNav: true, noProxy: true });

    // Concourse ceiling soffit under Upper Seating Bowl (r = 35.8..45.4, y = 4.45 m)
    const cIn0 = LXY(35.8, a0), cIn1 = LXY(35.8, a1), cOut1 = LXY(45.4, a1), cOut0 = LXY(45.4, a0);
    (open ? SBce : Bce).q([cIn0[0], 4.45, cIn0[1]], [cIn1[0], 4.45, cIn1[1]], [cOut1[0], 4.45, cOut1[1]], [cOut0[0], 4.45, cOut0[1]], 0.25, 0.25);

    // Outer drum interior wall (r = 45.2 m) with wide open portals into SW Vestibule & East Atrium
    const oA = LXY(45.2, a0), oB = LXY(45.2, a1);
    const oDoors = openOuterSections.has(k) ? [{ u: Math.hypot(oB[0] - oA[0], oB[1] - oA[1]) / 2, width: 7.4, y0: 0, y1: 4.1 }] : [];
    inS(() => K.wallWithOpenings(oA, oB, { y0: 0, y1: 4.5, thick: 0.45, mat: 'brickInt', doors: oDoors }));

    // Inner concourse drum wall (r = 36.2 m) with open 3.2 m Vomitory Portal on EVERY section!
    const iA = LXY(36.2, a0), iB = LXY(36.2, a1);
    const iLen = Math.hypot(iB[0] - iA[0], iB[1] - iA[1]);
    inS(() => K.wallWithOpenings(iA, iB, { y0: 0, y1: 4.45, thick: 0.5, mat: 'wall', doors: [{ u: iLen / 2, width: 3.2, y0: 0, y1: 3.25 }] }));
    // Gold/Black Vomitory header sign above portal on concourse side
    const vs0 = LXY(36.52, am - 0.045), vs1 = LXY(36.52, am + 0.045);
    Bvc.q([vs0[0], 3.3, vs0[1]], [vs1[0], 3.3, vs1[1]], [vs1[0], 4.1, vs1[1]], [vs0[0], 4.1, vs0[1]], 1, 1, cellUV('vomSign'));

    // Structural concrete concourse column at r = 44.6 m
    const cp = LXY(44.5, a0);
    inS(() => K.column(cp[0], cp[1], { size: 0.7, y0: 0, y1: 4.45, mat: 'wall' }));

    // Concession counters & menu boards on non-entry outer concourse bays (even closed sections)
    if (!openOuterSections.has(k) && k % 2 === 0) {
      const ca = LXY(43.8, am - 0.075), cb = LXY(43.8, am + 0.075);
      const midC = [(ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2];
      const ry = Math.atan2(cb[0] - ca[0], cb[1] - ca[1]) - Math.PI / 2;
      K.box(Bdk, midC[0], 0.52, midC[1], 5.6, 1.04, 1.1, ry);
      K.box(Bst, midC[0], 1.06, midC[1], 5.8, 0.06, 1.25, ry);
      K.box(Bcn, midC[0], 3.25, midC[1], 5.4, 0.85, 0.16, ry);
      K.collide([LXY(44.6, am - 0.065), LXY(44.6, am + 0.065), LXY(43.1, am + 0.065), LXY(43.1, am - 0.065)], 0, 1.1, { surface: 'concrete', noNav: true });
    }

    // Walkable radial aisle staircase centered on EVERY vomitory (r = 17.3 -> 29.0, 26 steps x 0.20 m = 5.20 m exact!)
    const botP = LXY(17.3, am);
    K.stairs({
      x: botP[0], z: botP[1], dir: [Math.cos(am), Math.sin(am)],
      width: 2.0, y0: COURT_Y, rise: -COURT_Y, tread: 0.45, maxStep: 0.2,
      rails: true, solidUnder: false, mat: 'trim', riserMat: 'dark', stringerMat: 'dark', railMat: 'steel', surface: 'concrete',
    });
    // Nav corridor straight through vomitory and down stair to court
    K.navDisc(Math.cos(am) * 38.0, Math.sin(am) * 38.0, 2.2);
    K.navDisc(Math.cos(am) * 32.5, Math.sin(am) * 32.5, 1.8);
    K.navDisc(Math.cos(am) * 23.0, Math.sin(am) * 23.0, 1.4);

    // Lower Seating Bowl stepped wedges flanking each radial aisle (13 rows x 0.40 m rise = 5.20 m)
    const ROWS_LO = 13;
    const seatBuf = k % 2 === 0 ? Bgd : Bdk;
    for (const side of [-1, 1]) {
      const sa0 = side < 0 ? a0 + 0.008 : am + 0.065;
      const sa1 = side < 0 ? am - 0.065 : a1 - 0.008;
      for (let r = 0; r < ROWS_LO; r++) {
        const r0 = 17.4 + (r / ROWS_LO) * 11.4, r1 = 17.4 + ((r + 1) / ROWS_LO) * 11.4;
        const yBot = COURT_Y + r * 0.4, yTop = COURT_Y + (r + 1) * 0.4;
        const p0 = LXY(r0, sa0), p1 = LXY(r0, sa1), p2 = LXY(r1, sa1), p3 = LXY(r1, sa0);
        // riser + tread concrete
        Btr.q([p0[0], yBot, p0[1]], [p1[0], yBot, p1[1]], [p1[0], yTop, p1[1]], [p0[0], yTop, p0[1]], 1, 1);
        Btr.q([p0[0], yTop, p0[1]], [p3[0], yTop, p3[1]], [p2[0], yTop, p2[1]], [p1[0], yTop, p1[1]], 1, 1);
        // Old Gold / Black seat bench strip on each tier
        const rm = (r0 + r1) * 0.52, q0 = LXY(rm, sa0 + 0.006), q1 = LXY(rm, sa1 - 0.006), q2 = LXY(r1 - 0.08, sa1 - 0.006), q3 = LXY(r1 - 0.08, sa0 + 0.006);
        seatBuf.q([q0[0], yTop + 0.24, q0[1]], [q3[0], yTop + 0.24, q3[1]], [q2[0], yTop + 0.24, q2[1]], [q1[0], yTop + 0.24, q1[1]], 1, 1);
        seatBuf.q([q3[0], yTop + 0.05, q3[1]], [q2[0], yTop + 0.05, q2[1]], [q2[0], yTop + 0.52, q2[1]], [q3[0], yTop + 0.52, q3[1]], 1, 1);
        // solid tier collider (grouped every 2 rows for fast physics)
        if (r % 2 === 1 || r === ROWS_LO - 1) {
          const rc0 = 17.4 + (Math.max(0, r - 1) / ROWS_LO) * 11.4;
          K.collide([LXY(rc0, sa0), LXY(r1, sa0), LXY(r1, sa1), LXY(rc0, sa1)], COURT_Y, yTop, { surface: 'concrete', noNav: true, noProxy: true });
        }
      }
      // Mid-bowl clear glass safety rail along seating edge (leaves stair openings completely clear!)
      const g0 = LXY(28.85, sa0), g1 = LXY(28.85, sa1);
      Bgl.q([g0[0], 0.05, g0[1]], [g1[0], 0.05, g1[1]], [g1[0], 1.05, g1[1]], [g0[0], 1.05, g0[1]], 1, 1);
      K.beam(Bst, [g0[0], 1.08, g0[1]], [g1[0], 1.08, g1[1]], 0.06);
    }

    // Upper Seating Bowl (r = 31.2..44.6 m, rising steeply y = +0.8..+11.2 m cantilevered over Outer Concourse!)
    const ROWS_HI = 14;
    const hiSeat = k % 2 === 1 ? Bgd : Bdk;
    for (let r = 0; r < ROWS_HI; r++) {
      const r0 = 31.4 + (r / ROWS_HI) * 13.2, r1 = 31.4 + ((r + 1) / ROWS_HI) * 13.2;
      const yBot = 1.0 + r * (10.2 / ROWS_HI), yTop = 1.0 + (r + 1) * (10.2 / ROWS_HI);
      const u0 = a0 + 0.015, u1 = a1 - 0.015;
      const p0 = LXY(r0, u0), p1 = LXY(r0, u1), p2 = LXY(r1, u1), p3 = LXY(r1, u0);
      Btr.q([p0[0], yBot, p0[1]], [p1[0], yBot, p1[1]], [p1[0], yTop, p1[1]], [p0[0], yTop, p0[1]], 1, 1);
      Btr.q([p0[0], yTop, p0[1]], [p3[0], yTop, p3[1]], [p2[0], yTop, p2[1]], [p1[0], yTop, p1[1]], 1, 1);
      const q0 = LXY((r0 + r1) * 0.5, u0 + 0.01), q1 = LXY((r0 + r1) * 0.5, u1 - 0.01), q2 = LXY(r1 - 0.06, u1 - 0.01), q3 = LXY(r1 - 0.06, u0 + 0.01);
      hiSeat.q([q0[0], yTop + 0.26, q0[1]], [q3[0], yTop + 0.26, q3[1]], [q2[0], yTop + 0.26, q2[1]], [q1[0], yTop + 0.26, q1[1]], 1, 1);
    }
    // Upper drum interior wall behind top row (y = 11.2..14.8 m) + hanging banners
    const d0 = LXY(45.0, a0), d1 = LXY(45.0, a1);
    Bdk.q([d0[0], 11.1, d0[1]], [d1[0], 11.1, d1[1]], [d1[0], 14.8, d1[1]], [d0[0], 14.8, d0[1]], 0.2, 0.2);
    const banBuf = K.buf('banners'), banUV = cellUV(k % 2 === 0 ? 'ban0' : 'ban1');
    const b0 = LXY(44.2, am - 0.03), b1 = LXY(44.2, am + 0.03);
    banBuf.q([b0[0], 11.6, b0[1]], [b1[0], 11.6, b1[1]], [b1[0], 14.4, b1[1]], [b0[0], 14.4, b0[1]], 1, 1, banUV);
    // 4 corner ribbon/video boards
    if (k % 4 === 2) {
      const v0 = LXY(44.0, a0 + 0.04), v1 = LXY(44.0, a1 - 0.04);
      K.buf('jumbotron').q([v0[0], 11.8, v0[1]], [v1[0], 11.8, v1[1]], [v1[0], 14.2, v1[1]], [v0[0], 14.2, v0[1]], 1, 1, cellUV('jumbotron'));
    }

    // Concourse ceiling lights (every other section): soft lightPools on the concourse floor, no real lights (module light
    // budget 8, V-INT-022: the arena floods carry the concourse, as before through the bowl's open vomitories)
    if (k % 2 === 0) {
      const lp = LXY(40.5, am);
      K.lightPool(lp[0], lp[1], 3.4, { y: 0.012, color: 0xfff1dc, intensity: 0.16 });
    }
  }

  // ---------- 2C. SW Entrance Vestibule & East Pavilion Atrium (Walkable Floors, Open Perimeter Walls, Trophy Cases) ----------
  // SW Entrance Vestibule slab & ceiling (covers E[12..17] -> Outer Concourse Ring); all of 2C is shell (seen through glass)
  K.layer('shell');
  {
    const Bfl = SBfl, Bce = SBce, Bdk = K.buf('dark'), Bgl = K.buf('glass'), Bgd = K.buf('gold');
    const swPoly = [LXY(44.6, 1.5), LXY(44.6, 2.35), LXY(57.0, 2.35), LXY(57.0, 1.5)];
    Bfl.q([swPoly[0][0], 0, swPoly[0][1]], [swPoly[1][0], 0, swPoly[1][1]], [swPoly[2][0], 0, swPoly[2][1]], [swPoly[3][0], 0, swPoly[3][1]], 0.25, 0.25);
    K.collide(swPoly, -0.35, 0.0, { surface: 'concrete', noNav: true, noProxy: true });
    Bce.q([swPoly[0][0], 4.6, swPoly[0][1]], [swPoly[3][0], 4.6, swPoly[3][1]], [swPoly[2][0], 4.6, swPoly[2][1]], [swPoly[1][0], 4.6, swPoly[1][1]], 0.25, 0.25);
    // Boilermaker Hall of Fame trophy display cases flanking the SW Vestibule
    for (const angT of [1.66, 2.22]) {
      const tp = LXY(49.2, angT);
      K.box(Bdk, tp[0], 0.5, tp[1], 2.4, 1.0, 0.9, -angT);
      K.box(Bgl, tp[0], 1.65, tp[1], 2.3, 1.3, 0.8, -angT);
      K.box(Bgd, tp[0], 1.45, tp[1], 0.45, 0.7, 0.45, -angT); // gold trophy cup
      K.box(Bdk, tp[0], 2.38, tp[1], 2.45, 0.16, 0.92, -angT);
    }
    const lp = LXY(50.0, 1.88);
    K.light(lp[0], 4.1, lp[1], { color: 0xfff3de, intensity: 14, distance: 18 });
  }
  // East Pavilion Atrium slab (world x in [-142, -112], z in [-702, -616] -> local x in [36, 66], z in [-31, 55], includes (-135, -640)!)
  K.slab({ x0: 36.0, z0: -30.0, x1: 65.5, z1: 54.0 }, 0, { thick: 0.35, mat: 'floor', soffit: 'ceiling', edge: 'trim' });
  noGrass.push([[-142, -701], [-112.6, -701], [-112.6, -617], [-142, -617]]); // team world
  K.light(52, 8.5, 3, { color: 0xfff4e0, intensity: 24, distance: 36 }); // (one light for the atrium, was two; light budget 8)
  K.lightPool(52, 16, 4.5, { y: 0.012, color: 0xfff4e0, intensity: 0.12 }); K.lightPool(52, -10, 4.5, { y: 0.012, color: 0xfff4e0, intensity: 0.12 });
  K.layer('');

  // Perimeter physics walls for BASE (E[0..23]) and enterable East Atrium (E[23..39]), leaving ALL main entrances wide open!
  const wallSkipOpen = {
    13: { width: 5.0, y1: 3.5 }, // SW Portico Bay 1
    14: { width: 6.2, y1: 3.5 }, // SW Portico Bay 2 (Main Hero Entrance!)
    15: { width: 2.6, y1: 3.5 }, // SW Portico Bay 3
    24: { width: 5.0, y1: 3.5 }, // SE Plaza Doorway
    30: { width: 9.0, y1: 3.5 }, // East South Colonnade
    34: { width: 4.6, y1: 3.5 }, // East Curved Glass Pavilion
    38: { width: 4.6, y1: 3.5 }, // East North Colonnade
  };
  for (let i = 0; i < 39; i++) {
    const a = toLoc(E[i]), b = toLoc(E[i + 1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.3) continue;
    const op = wallSkipOpen[i];
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux;
    const h2 = 0.28, topH = i < 23 ? HB : HW;
    const segCol = (u0, u1, y0, y1, noNav = false) => {
      if (u1 - u0 < 0.15) return;
      const P2 = (u, s) => [a[0] + ux * u + nx * s * h2, a[1] + uz * u + nz * s * h2];
      K.collide([P2(u0, -1), P2(u1, -1), P2(u1, 1), P2(u0, 1)], y0, y1, { surface: 'concrete', noNav });
    };
    if (op && L > op.width + 0.4) {
      const u0 = (L - op.width) / 2, u1 = (L + op.width) / 2;
      segCol(0, u0, 0, topH);
      segCol(u1, L, 0, topH);
      segCol(u0, u1, op.y1, topH, true);
      const mid = [a[0] + ux * (L / 2), a[1] + uz * (L / 2)];
      K.navDisc(mid[0], mid[1], op.width * 0.6);
    } else {
      segCol(0, L, 0, topH);
    }
  }
  // Close north end of East Pavilion Atrium at z = -702 (separating from non-enterable North Practice Wing / Rotunda)
  const northWingPoly = [...E.slice(39, 68), [-161, -702], [-116.5, -702]];
  // ---------- 2E. Holloway Gymnasium (volleyball, ps-holloway-p00) in the north wing, reached from the East Atrium ----------
  // hall world x -151..-121, z -756..-714; lobby world x -132..-121, z -714..-702. The rest of the north wing stays solid:
  // northWingPoly clipped to the boxes around the hall and the lobby.
  {
    const clipHalf = (poly, f) => {
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
        if (fa >= 0) out.push(a);
        if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      }
      return out;
    };
    const clipBox = (poly, x0, x1, z0, z1) => [(p) => p[0] - x0, (p) => x1 - p[0], (p) => p[1] - z0, (p) => z1 - p[1]].reduce(clipHalf, poly);
    const BIG = 1e4;
    for (const piece of [
      clipBox(northWingPoly, -BIG, BIG, -BIG, -756),
      clipBox(northWingPoly, -BIG, -151, -756, -714),
      clipBox(northWingPoly, -121, BIG, -756, -714),
      clipBox(northWingPoly, -BIG, -132, -714, BIG),
      clipBox(northWingPoly, -121, BIG, -714, BIG),
    ]) if (piece.length >= 3) K.collide(piece.map(toLoc), -2, HW, { surface: 'concrete' });
  }
  {
    const HX0 = -151 - C[0], HX1 = -121 - C[0], HZ0 = -756 - C[1], HZ1 = -714 - C[1]; // local hall rect
    const LX0 = -132 - C[0], LZ0 = HZ1, LZ1 = -30.0; // lobby to the atrium slab
    const HH = 11.3, LH = 4.6;
    const hall = { x0: HX0, z0: HZ0, x1: HX1, z1: HZ1 };
    // floors: maple everywhere, the volleyball surround on top
    noGrass.push([[-151, -756], [-121, -756], [-121, -702], [-132, -702], [-132, -714], [-151, -714]]); // team world
    K.slab(hall, 0, { thick: 0.3, mat: 'maple', soffit: 'dark', edge: 'trim', surface: 'wood' });
    K.slab({ x0: LX0, z0: LZ0, x1: HX1, z1: LZ1 }, 0, { thick: 0.3, mat: 'floor', soffit: 'dark', edge: 'trim' });
    const XB = HX1 - 10.4; // bleacher front (13 rows x 0.8 m rising east to the wall)
    const CX = XB - 1.5 - 8, CZ = (HZ0 + HZ1) / 2; // surround centre
    {
      const x0 = CX - 8, x1 = CX + 8, z0 = CZ - 15, z1 = CZ + 15, y = 0.006;
      K.buf('holloCourt').q([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], 1, 1, [[0, 1], [0, 0], [1, 0], [1, 1]]);
    }
    // walls: white block, gold wainscot on the end and west walls, black band (photo), door to the lobby in the south wall
    const doorU = (LX0 + HX1) / 2 - HX0;
    K.wallWithOpenings([HX0, HZ1], [HX1, HZ1], { y1: HH, thick: 0.3, doors: [{ u: doorU, width: 6, y1: 3.6 }] });
    K.wallWithOpenings([HX0, HZ0], [HX1, HZ0], { y1: HH, thick: 0.3 });
    K.wallWithOpenings([HX0, HZ0], [HX0, HZ1], { y1: HH, thick: 0.3 });
    K.wallWithOpenings([HX1, HZ0], [HX1, HZ1], { y1: HH, thick: 0.3 });
    const Bwg = K.buf('wainGold'), Bbk = K.buf('bandBlack');
    const inset = 0.17, Lx = HX1 - HX0, Lz = HZ1 - HZ0;
    for (const [z, s] of [[HZ0 + inset, 1], [HZ1 - inset, -1]]) {
      void s;
      if (z > CZ) {
        // south wall: wainscot either side of the door
        const d0 = HX0 + doorU - 3.05, d1 = HX0 + doorU + 3.05;
        K.box(Bwg, (HX0 + d0) / 2, 1.5, z, d0 - HX0, 3.0, 0.04);
        K.box(Bwg, (d1 + HX1) / 2, 1.5, z, HX1 - d1, 3.0, 0.04);
        K.box(Bbk, (HX0 + d0) / 2, 3.3, z, d0 - HX0, 0.6, 0.04);
        K.box(Bbk, (d1 + HX1) / 2, 3.3, z, HX1 - d1, 0.6, 0.04);
        K.box(Bbk, (HX0 + HX1) / 2, 4.3, z, Lx, 1.4, 0.04);
      } else {
        K.box(Bwg, (HX0 + HX1) / 2, 1.5, z, Lx, 3.0, 0.04);
        K.box(Bbk, (HX0 + HX1) / 2, 4.6, z, Lx, 3.2, 0.04); // board + photo panel band
      }
    }
    K.box(Bwg, HX0 + inset, 1.5, CZ, 0.04, 3.0, Lz);
    K.box(Bbk, HX0 + inset, 3.6, CZ, 0.04, 1.2, Lz);
    K.box(Bbk, HX1 - inset, 6.4, CZ, 0.04, 1.2, Lz); // band over the bleachers
    // ceiling: tan corrugated deck on tan Warren trusses spanning east-west, two silver supply ducts, lamp rows
    K.buf('deck').q([HX0, HH, HZ0], [HX1, HH, HZ0], [HX1, HH, HZ1], [HX0, HH, HZ1], 1, 1, [[0, 0], [0, Lx / 0.3], [Lz / 0.3, Lx / 0.3], [Lz / 0.3, 0]]);
    K.trussBay(hall, HH - 2.0, { depth: 1.8, spacing: 6, mat: 'truss', member: 0.16 });
    const Bdu = K.buf('duct'), Blp = K.buf('lamp');
    for (const dx of [CX - 4, CX + 9]) K.box(Bdu, dx, HH - 2.6, CZ, 0.9, 0.9, Lz - 0.6);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) {
      const lx = HX0 + 4 + i * ((Lx - 8) / 3), lz = HZ0 + 3 + j * ((Lz - 6) / 6);
      K.box(Blp, lx, HH - 2.15, lz, 1.2, 0.12, 0.5);
    }
    for (const lz of [CZ - 7.5, CZ + 7.5]) K.light(CX, HH - 3, lz, { color: 0xfff6e6, intensity: 44, distance: 36, decay: 1.3 }); // 2 (was 4; light budget 8)
    for (const [lx, lz] of [[CX - 6, CZ - 9], [CX + 6, CZ - 9], [CX - 6, CZ + 9], [CX + 6, CZ + 9]]) K.lightPool(lx, lz, 4.5, { y: 0.012, color: 0xfff6e6, intensity: 0.1 });
    // telescoping bleachers on the east wall: 13 rows x 0.42 m, two aisle stairs
    const Bdr = K.buf('dark'), Bsp = K.buf('steel');
    const segs = [[HZ0 + 4.7, CZ - 6.7], [CZ - 5.5, CZ + 6.7], [CZ + 7.9, HZ1 - 4.7]];
    for (const [z0, z1] of segs) {
      for (let r = 0; r < 13; r++) {
        const xa = XB + r * 0.8, xb = xa + 0.8, top = (r + 1) * 0.42;
        K.box(Bdr, (xa + xb) / 2, top / 2, (z0 + z1) / 2, 0.8, top, z1 - z0);
        K.box(Bsp, xa + 0.22, top + 0.42, (z0 + z1) / 2, 0.32, 0.05, z1 - z0 - 0.1); // bench plank
        K.box(Bsp, xa + 0.22, top + 0.2, (z0 + z1) / 2, 0.06, 0.4, z1 - z0 - 0.1);
        K.collide([[xa, z0], [xb, z0], [xb, z1], [xa, z1]], 0, top, { surface: 'wood', noNav: true });
      }
      K.beam(Bsp, [HX1 - 0.4, 5.46 + 1.0, z0], [HX1 - 0.4, 5.46 + 1.0, z1], 0.06);
    }
    for (const az of [CZ - 6.1, CZ + 7.3]) {
      K.stairs({ x: XB, z: az, dir: [1, 0], width: 1.2, y0: 0, rise: 5.46, tread: 0.4, maxStep: 0.21, rails: false, mat: 'steel', riserMat: 'dark', stringerMat: 'dark', surface: 'wood' });
    }
    // net, posts, antennas, referee stand, team chairs along the west sideline
    {
      const nx0 = CX - 4.75, nx1 = CX + 4.75;
      K.buf('net').q([nx0, 1.43, CZ], [nx1, 1.43, CZ], [nx1, 2.43, CZ], [nx0, 2.43, CZ], 1, 1, [[0, 0], [9.5 * 1.25, 0], [9.5 * 1.25, 1.25], [0, 1.25]]);
      K.box(K.buf('paint'), CX, 2.4, CZ, 9.5, 0.07, 0.02);
      for (const px of [CX - 5.5, CX + 5.5]) {
        K.box(Bsp, px, 1.3, CZ, 0.12, 2.6, 0.12);
        K.box(Bdr, px, 0.6, CZ, 0.3, 1.2, 0.3); // padding
        K.collide([[px - 0.2, CZ - 0.2], [px + 0.2, CZ - 0.2], [px + 0.2, CZ + 0.2], [px - 0.2, CZ + 0.2]], 0, 2.6, { noNav: true });
      }
      for (const ax of [CX - 4.5, CX + 4.5]) K.box(K.buf('orange'), ax, 2.83, CZ, 0.03, 0.8, 0.03);
      const rx = CX - 6.1; // referee stand
      K.box(Bsp, rx, 0.9, CZ, 0.7, 1.8, 0.7);
      K.box(Bdr, rx, 1.85, CZ, 0.8, 0.1, 0.8);
      K.collide([[rx - 0.4, CZ - 0.4], [rx + 0.4, CZ - 0.4], [rx + 0.4, CZ + 0.4], [rx - 0.4, CZ + 0.4]], 0, 1.9, { noNav: true });
      for (let m = 0; m < 14; m++) {
        const z = CZ + (m < 7 ? -3 - m * 0.7 : 3 + (m - 7) * 0.7);
        K.box(Bdr, CX - 9.0, 0.45, z, 0.45, 0.06, 0.45);
        K.box(Bdr, CX - 9.2, 0.7, z, 0.06, 0.5, 0.45);
      }
    }
    // north end: video board on the black band between player panels (photo), banners above the bleachers
    {
      const z = HZ0 + inset + 0.04, y0 = 3.4, y1 = 6.0;
      K.box(Bdr, CX, (y0 + y1) / 2, z, 7.4, y1 - y0 + 0.3, 0.1);
      K.buf('holloBoard').q([CX - 3.5, y0, z + 0.06], [CX + 3.5, y0, z + 0.06], [CX + 3.5, y1, z + 0.06], [CX - 3.5, y1, z + 0.06], 1, 1, cellUV('holloBoard'));
      const keys = [HOLLO_BAN(5), HOLLO_BAN(3), HOLLO_BAN(4), HOLLO_BAN(5)];
      [-8.6, -6.0, 6.0, 8.6].forEach((dx, i) => {
        const x = CX + dx;
        K.buf('banners').q([x - 1.1, 3.2, z + 0.03], [x + 1.1, 3.2, z + 0.03], [x + 1.1, 6.1, z + 0.03], [x - 1.1, 6.1, z + 0.03], 1, 1, cellUV(keys[i]));
      });
      const bk = [HOLLO_BAN(1), HOLLO_BAN(2), HOLLO_BAN(3), HOLLO_BAN(4), HOLLO_BAN(5)];
      for (let m = 0; m < 12; m++) {
        const bz = HZ0 + 3 + m * ((Lz - 6) / 11), x = HX1 - inset - 0.05;
        K.buf('banners').q([x, 7.2, bz - 0.8], [x, 7.2, bz + 0.8], [x, 10.2, bz + 0.8], [x, 10.2, bz - 0.8], 1, 1, cellUV(bk[m % 5]));
      }
    }
    // lobby: walls, ceiling, sign over the hall doors and over the atrium opening
    K.wallWithOpenings([LX0, LZ1], [LX0, LZ0], { y1: LH, thick: 0.3 });
    K.wallWithOpenings([HX1, LZ1], [HX1, LZ0], { y1: LH, thick: 0.3 });
    K.buf('ceiling').q([LX0, LH, LZ0], [HX1, LH, LZ0], [HX1, LH, LZ1], [LX0, LH, LZ1], 0.25, 0.25);
    K.box(K.buf('wall'), (LX0 + HX1) / 2, (LH + HW - 0.4) / 2, LZ1, HX1 - LX0, HW - 0.4 - LH, 0.3);
    {
      const sx0 = HX0 + doorU - 3.6, sx1 = HX0 + doorU + 3.6, sz = HZ1 + 0.2;
      K.buf('holloSign').q([sx0, 3.7, sz], [sx1, 3.7, sz], [sx1, 4.5, sz], [sx0, 4.5, sz], 1, 1, cellUV('holloSign'));
      const az = LZ1 + 0.18, ax0 = LX0 + 1.2, ax1 = HX1 - 1.2;
      K.buf('holloSign').q([ax0, 3.75, az], [ax1, 3.75, az], [ax1, 4.55, az], [ax0, 4.55, az], 1, 1, cellUV('holloSign'));
    }
    K.lightPool((LX0 + HX1) / 2, (LZ0 + LZ1) / 2, 3.0, { y: 0.012, color: 0xfff3de, intensity: 0.2 }); // (lobby: a pool, no real light; budget 8)
    K.navDisc((LX0 + HX1) / 2, (LZ0 + LZ1) / 2, 4.5);
    K.navDisc(CX, CZ, 12);
    K.navDisc(CX, HZ1 - 2.5, 4);
    K.interior(hall, -0.5, HH + 0.4);
    K.interior({ x0: LX0, z0: LZ0, x1: HX1, z1: LZ1 }, -0.5, LH + 0.2);
  }

  // ---------- 2D. Iconic Interior Dome Ceiling, 48 White Radial Steel Ribs, 2 Compression Rings, Catwalk & 4-Sided Jumbotron ----------
  // Cream acoustic interior dome shell
  {
    const Bdom = K.buf('ceiling');
    const rSteps = [45.3, 41.5, 36.5, 30.0, 22.5, 14.5, 7.5, 2.5];
    const segs = 48;
    for (let j = 0; j < segs; j++) {
      const t0 = (j / segs) * Math.PI * 2, t1 = ((j + 1) / segs) * Math.PI * 2;
      for (let s = 0; s + 1 < rSteps.length; s++) {
        const rA = rSteps[s], rB = rSteps[s + 1], yA = domeIntY(rA), yB = domeIntY(rB);
        Bdom.q(
          [Math.cos(t0) * rA, yA, Math.sin(t0) * rA],
          [Math.cos(t0) * rB, yB, Math.sin(t0) * rB],
          [Math.cos(t1) * rB, yB, Math.sin(t1) * rB],
          [Math.cos(t1) * rA, yA, Math.sin(t1) * rA], 0.2, 0.2,
        );
      }
    }
    // 48 white curved radial steel I-beam ribs + 2 concentric structural compression rings
    const Brib = K.buf('rib');
    const ribPts = [45.1, 39.0, 32.5, 26.0, 19.5, 13.5, 7.8, 2.6];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      for (let s = 0; s + 1 < ribPts.length; s++) {
        const rA = ribPts[s], rB = ribPts[s + 1];
        K.beam(Brib, [Math.cos(a) * rA, domeIntY(rA) - 0.35, Math.sin(a) * rA], [Math.cos(a) * rB, domeIntY(rB) - 0.35, Math.sin(a) * rB], 0.28);
      }
    }
    for (const cr of [28.0, 13.5, 2.6]) {
      const cy = domeIntY(cr) - 0.45;
      for (let i = 0; i < 48; i++) {
        const a0 = (i / 48) * Math.PI * 2, a1 = ((i + 1) / 48) * Math.PI * 2;
        K.beam(Brib, [Math.cos(a0) * cr, cy, Math.sin(a0) * cr], [Math.cos(a1) * cr, cy, Math.sin(a1) * cr], cr > 5 ? 0.36 : 0.42);
      }
    }
  }
  // Suspended circular steel lighting catwalk ring (r = 14.5 m, y = 17.2 m) + 36 stadium downlight housings
  {
    const Bcat = K.buf('steel'), Blm = K.buf('light');
    for (let i = 0; i < 36; i++) {
      const a0 = (i / 36) * Math.PI * 2, a1 = ((i + 1) / 36) * Math.PI * 2, am = (a0 + a1) * 0.5;
      for (const rr of [13.8, 15.2]) {
        K.beam(Bcat, [Math.cos(a0) * rr, 17.2, Math.sin(a0) * rr], [Math.cos(a1) * rr, 17.2, Math.sin(a1) * rr], 0.16);
        K.beam(Bcat, [Math.cos(a0) * rr, 18.3, Math.sin(a0) * rr], [Math.cos(a1) * rr, 18.3, Math.sin(a1) * rr], 0.12);
      }
      if (i % 3 === 0) K.beam(Bcat, [Math.cos(a0) * 14.5, 18.3, Math.sin(a0) * 14.5], [Math.cos(a0) * 14.5, domeIntY(14.5) - 0.4, Math.sin(a0) * 14.5], 0.08);
      // downward arena spotlight housing
      K.box(Blm, Math.cos(am) * 14.5, 16.95, Math.sin(am) * 14.5, 0.5, 0.24, 0.5, -am);
    }
    // 4 high-intensity arena floodlights illuminating Keady Court and the bowl (the 4 dome bounce lights are gone, light budget 8:
    // the floods reach further instead, and the housings above stay emissive)
    for (const [lx, lz] of [[-9, -9], [9, -9], [9, 9], [-9, 9]]) {
      K.light(lx, 16.4, lz, { color: 0xfffaf0, intensity: 52, distance: 54, decay: 1.3 });
    }
  }
  // Center-Hung 4-Sided LED Jumbotron Scoreboard (y = 11.4..16.2 m directly over Keady Court)
  {
    const Bj = K.buf('jumbotron'), Bc = K.buf('jumboCrown'), BdkJ = K.buf('dark'), BstJ = K.buf('steel');
    const hw = 3.7, y0 = 11.4, y1 = 15.0;
    K.box(BdkJ, 0, (y0 + y1) / 2, 0, hw * 2 - 0.1, y1 - y0 - 0.05, hw * 2 - 0.1);
    // 4 glowing LED video screens
    const jUV = cellUV('jumbotron');
    Bj.q([-hw, y0, hw], [hw, y0, hw], [hw, y1, hw], [-hw, y1, hw], 1, 1, jUV);
    Bj.q([hw, y0, -hw], [-hw, y0, -hw], [-hw, y1, -hw], [hw, y1, -hw], 1, 1, jUV);
    Bj.q([hw, y0, hw], [hw, y0, -hw], [hw, y1, -hw], [hw, y1, hw], 1, 1, jUV);
    Bj.q([-hw, y0, -hw], [-hw, y0, hw], [-hw, y1, hw], [-hw, y1, -hw], 1, 1, jUV);
    // Upper octagonal black-and-gold "PURDUE BOILERMAKERS" fascia crown (y = 15.1..16.3 m)
    const cw = 4.2, cy0 = 15.15, cy1 = 16.35;
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2 + Math.PI / 8, a1 = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
      Bc.q([Math.cos(a0) * cw, cy0, Math.sin(a0) * cw], [Math.cos(a1) * cw, cy0, Math.sin(a1) * cw], [Math.cos(a1) * cw, cy1, Math.sin(a1) * cw], [Math.cos(a0) * cw, cy1, Math.sin(a0) * cw], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    // 4 steel suspension cables up to the dome oculus
    for (const [sx, sz] of [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]]) {
      K.beam(BstJ, [sx, cy1, sz], [sx * 0.7, domeIntY(2.6) - 0.2, sz * 0.7], 0.09);
    }
  }

  // Register camera containment interiorBoxes (arena drum + SW vestibule + East Pavilion Atrium)
  for (const [w, y0, y1] of extColliders) K.collide(w.map(([x, z]) => [x - C[0], z - C[1]]), y0, y1);
  K.interior({ x0: -46.5, z0: -46.5, x1: 46.5, z1: 46.5 }, COURT_Y - 0.5, APEX);
  K.interior({ x0: -35, z0: 42, x1: 10, z1: 58 }, -0.5, HB);
  K.interior({ x0: 36, z0: -32, x1: 66, z1: 55 }, -0.5, HW);

  const fin = K.finish();

  const group = new Group();
  group.name = 'mackey';
  group.add(extGroup, K.shell, K.group);
  // team world: the loader owns K.group's visibility when it takes `interior` (interior.owned); the shell follows the LOD
  const interior = {
    group: K.group, show: 25, see: 35, // see: the doorway bays are shell, so the bowl only shows through a vomitory up close
    entrances: [13, 14, 15, 24, 30, 34, 38].map((i) => [(E[i][0] + E[i + 1][0]) / 2, (E[i][1] + E[i + 1][1]) / 2]),
  };
  lodSwitch(group, near, far, C, 340, (_cam, isFar) => { if (!interior.owned) K.group.visible = !isFar; K.shell.visible = !isFar; });

  return {
    id: 'mackey',
    replaces: ['way/74144839', 'way/195521218'],
    footprints: [MACKEY_RING, BASE, WING],
    // + the lawn strip between the west drive and the drum's SW base: commons-mackey-02 shows only saplings and bike racks there
    clear: [MACKEY_RING, BASE, WING, plazaPoly, [[-221, -606], [-256, -652], [-250, -668], [-215, -640], [-205, -612]]],
    terrainAware: true,
    noGrass,
    group,
    solids: fin.solids,
    boxes: fin.boxes,
    interiorBoxes: fin.interiorBoxes,
    lights: fin.lights,
    navOpen: fin.navOpen,
    update() {},
    interior,
    // fast travel: the SW plaza on John R. Wooden Dr, facing the Burke Southwest Entrance
    view: { x: -226, z: -590, yaw: Math.atan2(-(-200 + 226), -(-624 + 590)) },
    stats: {
      tris: extTris + fin.tris,
      extTris,
      intTris: fin.tris - fin.shellTris,
      shellTris: fin.shellTris,
      farTris,
      drawsNear: drawCount(near) + drawCount(K.shell) + drawCount(K.group),
      drawsFar: drawCount(far),
      centre: C,
      concourseWorldY,
      courtWorldY: concourseWorldY + COURT_Y,
    },
  };
}
