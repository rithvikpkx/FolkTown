// 3rd & West Apartments (OSM way/1324500897; Solomon Cordwell Buenz + ACC + PRF, opened Aug 2025).
// v2 360° street-level upgrade:
//  - Shared parallaxGlassMaterial & clearArchGlassMaterial across all residential windows, 5-storey charcoal entrance/stair towers,
//    NE study cube, sky lounges, and transparent ground-floor 1401 lobby & fitness storefront.
//  - West elevation on McCormick Rd (2026 ground truth): pale-buff Norman brick ground floor + cream composite panels L2–L4 +
//    dark charcoal L5 attic band, punctuated by 5-storey dark-taupe brick bays (charcoal metal L5) and TWO full-height 5-storey
//    charcoal-framed glass stair/entrance towers with resident doors, wide white concrete walks & buff precast bench blocks.
//  - South & North elevations (2026 ground truth): projecting dark-taupe Norman brick pavilions with raised horizontal ribbed/corrugated
//    relief brick spandrel bands, recessed full-height dark-glass hyphen slots, NE 4-tier recessed channel window slot + transformer box.
//  - High-contrast emissive Old-Gold & White "3rd & West" tower logo, "1401" lobby transom, card-reader post & dual waste bins.
//  - Courtyard river-cobble dry-creek bioswale spanned by 3 angular dark-charcoal steel footbridges + cantilevered amenity overhang.
import { Group } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, fillPoly, ribbon, std, tex, rng } from './lib/common.js';
import {
  aBox, blob, canvasTex, clearArchGlassMaterial, fBox, fq, fRevS, fRevY,
  lodPump, makeFace, markPlaza, parallaxGlassMaterial, rBox, sumTris, tube, vCyl,
} from './lib/g7-extras-kit.js';

const ID = 'third-west';
const RING = [
  [-1383.4, 1.6], [-1382.5, 91.9], [-1275.0, 91.6], [-1275.5, 36.9], [-1305.7, 37.8],
  [-1347.2, 43.7], [-1345.9, 57.0], [-1306.0, 52.1], [-1291.9, 55.8], [-1291.4, 76.7],
  [-1368.3, 77.4], [-1367.4, 17.9], [-1283.9, 16.4], [-1283.7, 0.3],
];
const C = [-1329, 46], FAR = 260;
const GF = 4.4, BAND = 4.85, FH = 3.1, NF = 4, ROOF = BAND + NF * FH, COPE = ROOF + 0.45, TOWER = 18.7;
const fy = (k) => BAND + k * FH;

// Facade zone codes per ring edge i:
//  Upper (t):
//    'P'  = cream composite panels L2-L5 + horizontal ribbon windows (East plaza / middle bar)
//    'W'  = cream composite panels L2-L4 + dark charcoal composite L5 attic + casement windows (West & South 2026)
//    'V'  = cream composite piers L2-L4 + vertical charcoal window-spandrel stacks + charcoal L5 (North 3rd St & South court)
//    'U'  = cream composite piers L2-L5 + vertical charcoal window-spandrel stacks (North plaza side)
//    'B'  = 4-storey taupe Norman brick + 5th-floor glazed sky lounge
//    'NE' = NE brick end bay: 4 aligned vertical slot windows in recessed grey metal channel + 5th-floor sky lounge (01, 02)
//    'BM' = 4-storey taupe Norman brick + 5th-floor vertically-seamed charcoal metal cap (West 07)
//    'BR' = projecting 5-storey taupe Norman brick with horizontal ribbed relief brick bands + charcoal metal L5 (South 04, 05)
//    'GW' = full-height 5-storey charcoal-framed parallaxGlassMaterial stair/entrance tower on McCormick Rd (West 07)
//    'H'  = narrow full-height recessed dark-framed glass hyphen slot (South 05 & North 08)
//    'G'  = full-height 5-storey glass study corner stack (NE corner & East sign-tower corner)
//    'T'  = 5.5-storey taupe Norman-brick "3rd & West" sign tower
//  Ground (g):
//    'b'  = taupe-brown Norman brick + punched windows
//    'br' = taupe-brown Norman brick with horizontal ribbed relief panels + punched windows (North 08 & South 05)
//    'p'  = pale-buff / cream-grey Norman brick (#C4BEB0) over 0.45m precast plinth + dark punched windows (West 07 & SW 04)
//    'w'  = West tower resident entrance storefront (charcoal 3-lite glass + left entry door + card reader)
//    's'  = full-height clear glass amenity/fitness storefront
//    'l'  = full-height clear glass lobby storefront with double entrance doors
//    'sc' = 1-storey cantilevered-overhang clear glass amenity bar (South courtyard 06)
const Z = [
  // e0: West face on McCormick Rd (90.3m, 04 & 07-west-mccormick-elevation.jpg)
  [[0, 9.5, 'BM', 'b'], [9.5, 25.5, 'W', 'p'], [25.5, 31.5, 'GW', 'w'], [31.5, 48.0, 'W', 'p'], [48.0, 56.5, 'BM', 'b'], [56.5, 62.5, 'GW', 'w'], [62.5, 80.5, 'W', 'p'], [80.5, 0, 'BR', 'p']],
  // e1: South face (107.5m, 04 & 05-se-south-elevation-mccutcheon-2026.jpg)
  [[0, 13.5, 'BR', 'p'], [13.5, 15.3, 'H', 's'], [15.3, 41.0, 'W', 'p'], [41.0, 54.0, 'BR', 'br'], [54.0, 55.8, 'H', 's'], [55.8, 82.0, 'W', 'b'], [82.0, 94.0, 'BR', 'br'], [94.0, 95.8, 'H', 's'], [95.8, 0, 'B', 'br']],
  // e2: East face on McCutcheon Dr (01, 02, 05)
  [[0, 12.0, 'BR', 'br'], [12.0, -14.0, 'P', 'b'], [-14.0, -1.8, 'P', 's'], [-1.8, 0, 'G', 's']],
  // e3: Middle bar North face onto East Public Plaza (glass corner, 1401 sign tower, clear fitness/lobby storefront, 01 & 03)
  [[0, 1.8, 'G', 's'], [1.8, 11.4, 'T', 'l'], [11.4, 0, 'P', 's']],
  // e4: Middle bar North face past bend (clear fitness/study storefront, 03)
  [[0, 0, 'P', 's']],
  // e5: Middle bar West end
  [[0, 0, 'P', 's']],
  // e6..e8: South courtyard faces
  [[0, 0, 'V', 'b']],
  [[0, 0, 'V', 'b']],
  [[0, 0, 'V', 'b']],
  // e9: South wing inner courtyard face — cantilevered clear glass amenity bar on east 44m (06-scb-07-exterior.jpg!)
  [[0, 44.0, 'V', 'sc'], [44.0, 0, 'V', 'b']],
  // e10: West wing inner face + glazed courtyard connector
  [[0, 21.0, 'V', 'b'], [21.0, 29.0, 'G', 'sc'], [29.0, 0, 'V', 'b']],
  // e11: North wing plaza side
  [[0, 36.0, 'U', 'b'], [36.0, 44.0, 'B', 'l'], [44.0, 0, 'U', 's']],
  // e12: North wing East end — NE brick bay with 4 aligned channel slots + 5-storey NE glass corner study stack with ground lobby door (01, 02)!
  [[0, 9.5, 'NE', 'b'], [9.5, 0, 'G', 'l']],
  // e13: North face on 3rd St (83.7m, 02 & 08-north-3rd-st-elevation.jpg)
  [[0, 6.8, 'G', 'l'], [6.8, 34.0, 'V', 'br'], [34.0, 35.8, 'H', 's'], [35.8, -11.0, 'V', 'br'], [-11.0, 0, 'BR', 'br']],
];

// ---------------------------------------------------------------- Procedural Textures
function panelTex() {
  return canvasTex(512, 660, (g, w, h) => {
    const R = rng(7); g.fillStyle = '#e5e3dc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = 205 + R() * 35 | 0; g.fillStyle = `rgba(${v},${v - 5},${v - 14},.09)`; g.fillRect(R() * w, R() * h, 3 + R() * 8, 3 + R() * 8); }
    g.fillStyle = '#9a958b'; g.fillRect(0, 0, w, 5); g.fillRect(0, h * 0.86, w, 3); g.fillRect(0, 0, 3, h);
    g.fillStyle = 'rgba(255,255,255,.38)'; g.fillRect(0, 6, w, 2); g.fillRect(4, 0, 2, h);
  });
}

function charcoalSeamTex() { // Level-5 dark charcoal composite / standing-seam metal panel (#43484E, 07)
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#41464c'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) {
      g.fillStyle = '#32363b'; g.fillRect(x, 0, 3, h);
      g.fillStyle = '#50565d'; g.fillRect(x + 3, 0, 2, h);
    }
    g.fillStyle = '#2d3136'; g.fillRect(0, 0, w, 4);
  });
}

function brickTex(pale = false, ribbed = false) {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(pale ? 43 : ribbed ? 67 : 21);
    g.fillStyle = pale ? '#aba498' : '#8d837a'; g.fillRect(0, 0, w, h);
    const bw = w / 6, bh = h / 20;
    for (let r = 0; r < 20; r++) {
      const rib = ribbed && r % 2 === 0;
      for (let k = -1; k < 7; k++) {
        const x = k * bw + (r % 2 ? bw / 2 : 0), q = R(), f = R();
        const dk = f < 0.16 ? 0.78 : f > 0.88 ? 1.14 : 1.0;
        const base = pale ? [196 + q * 16, 189 + q * 15, 174 + q * 14] : [114 + q * 20, 92 + q * 16, 78 + q * 12];
        const lift = rib ? 1.14 : 1.0;
        g.fillStyle = `rgb(${base[0] * dk * lift | 0},${base[1] * dk * lift | 0},${base[2] * dk * lift | 0})`;
        g.fillRect(x + 2, r * bh + 2, bw - 3, bh - 3);
        if (rib) {
          g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + 2, r * bh + 2, bw - 3, 3);
          g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 2, r * bh + bh - 4, bw - 3, 4);
        } else {
          g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(x + 2, r * bh + bh - 3, bw - 3, 2);
        }
      }
    }
  });
}

function interiorTex() {
  return canvasTex(1024, 512, (g, w, h) => {
    const R = rng(13); g.fillStyle = '#ddd7cb'; g.fillRect(0, 0, w, h);
    // Warm sunlit fitness & student lounge interior (03-storefront-lobby-scb13.jpg)
    g.fillStyle = '#2d3035'; g.fillRect(360, 70, 310, 350);
    for (let r = 0; r < 6; r++) for (let k = 0; k < 9; k++) { g.fillStyle = R() < 0.5 ? '#f4f2ec' : '#b89448'; g.fillRect(374 + k * 32, 84 + r * 52, 25, 38); }
    g.fillStyle = '#d4a134'; g.fillRect(40, 315, 265, 78); g.fillRect(710, 315, 240, 78); // warm gold lounge booths
    g.fillStyle = '#9e7440'; g.fillRect(60, 276, 245, 18); g.fillRect(730, 276, 220, 18);
    // Fitness cardio machine silhouettes on left/right
    for (let x = 75; x < 310; x += 58) { g.fillStyle = '#23262a'; g.fillRect(x, 240, 26, 95); g.fillStyle = '#7ad0f0'; g.fillRect(x + 4, 246, 18, 12); }
    g.fillStyle = '#8b8c90'; g.fillRect(330, 0, 24, h); g.fillRect(682, 0, 24, h);
    for (const x of [165, 515, 845]) {
      g.fillStyle = '#2a2c30'; g.fillRect(x - 52, 58, 104, 48);
      g.fillStyle = '#fff5d6'; g.fillRect(x - 48, 102, 96, 10);
    }
    g.fillStyle = '#a68866'; g.fillRect(0, 418, w, 94);
  });
}

function ceilTex() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#e4e1d8'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#fff9df';
    for (const [x, y] of [[64, 64], [192, 192], [192, 64], [64, 192]]) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
  });
}

function studyTex() {
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#eeeae0'; g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#e0b22c'; g.fillRect(0, 80, 512, 340);
    g.fillStyle = '#3b3d42'; g.fillRect(0, 420, 512, 92); g.fillRect(250, 80, 12, 340);
    g.fillStyle = '#c99b3a'; g.fillRect(40, 300, 170, 62); g.fillRect(300, 300, 170, 62);
    g.fillStyle = '#fff8de';
    for (const x of [125, 385]) { g.beginPath(); g.arc(x, 58, 28, 0, 7); g.fill(); }
  });
}

// High-contrast illuminated "3rd & West" tower sign: Old-Gold bracket + '3' + '&', crisp white 'rd' + 'West' (01)
function signTex() {
  return canvasTex(1024, 768, (g) => {
    g.clearRect(0, 0, 1024, 768);
    const gold = '#f6be24';
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 44; g.lineJoin = 'miter';
    g.beginPath(); g.moveTo(336, 74); g.lineTo(64, 74); g.lineTo(64, 436); g.lineTo(336, 436); g.stroke();
    g.strokeStyle = gold; g.lineWidth = 36;
    g.beginPath(); g.moveTo(332, 70); g.lineTo(60, 70); g.lineTo(60, 432); g.lineTo(332, 432); g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.font = 'bold 400px Arial, Helvetica, sans-serif'; g.textBaseline = 'alphabetic';
    g.fillText('3', 124, 424);
    g.fillStyle = gold; g.fillText('3', 118, 418);
    g.fillStyle = '#ffffff'; g.font = 'bold 192px Arial, Helvetica, sans-serif'; g.fillText('rd', 362, 250);
    g.fillStyle = gold; g.fillText('&', 612, 250);
    g.fillStyle = '#ffffff'; g.font = 'bold 236px Arial, Helvetica, sans-serif'; g.fillText('West', 330, 476);
  }, { repeat: false });
}

function numTex() {
  return canvasTex(256, 72, (g) => {
    g.clearRect(0, 0, 256, 72);
    g.fillStyle = '#ffffff'; g.font = 'bold 50px "Helvetica Neue", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('1401', 128, 38);
  }, { repeat: false });
}

function mulchTex() {
  return canvasTex(256, 256, (g) => {
    const R = rng(5); g.fillStyle = '#432e22'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 600; i++) { const v = R(); g.fillStyle = `rgb(${55 + v * 48 | 0},${36 + v * 28 | 0},${25 + v * 18 | 0})`; g.fillRect(R() * 256, R() * 256, 3 + R() * 7, 1 + R() * 2); }
  });
}

function stoneTex() { // River-cobble dry-creek bioswale stones (01, 03, 06)
  return canvasTex(256, 256, (g) => {
    const R = rng(9); g.fillStyle = '#9b968e'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 220; i++) {
      const v = 185 + R() * 64 | 0;
      g.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
      g.beginPath(); g.ellipse(R() * 256, R() * 256, 5 + R() * 9, 4 + R() * 6, R() * 3, 0, 7); g.fill();
      g.strokeStyle = 'rgba(60,56,50,0.35)'; g.lineWidth = 1.2; g.stroke();
    }
  });
}

function farTex(brick) {
  return canvasTex(256, 512, (g) => {
    const y = (m) => 512 - (m / COPE) * 512;
    g.fillStyle = brick ? '#6e5950' : '#e2ded4'; g.fillRect(0, 0, 256, 512);
    g.fillStyle = '#3f444a'; g.fillRect(0, y(BAND), 256, y(GF) - y(BAND)); g.fillRect(0, 0, 256, y(fy(3)));
    g.fillStyle = brick ? '#5e4c45' : '#bfb9ac'; g.fillRect(0, y(GF), 256, 512 - y(GF));
    for (let k = 0; k < NF; k++) {
      g.fillStyle = '#2b333c';
      g.fillRect(brick ? 64 : 18, y(fy(k) + 2.55), brick ? 64 : 196, y(fy(k) + 0.8) - y(fy(k) + 2.55));
    }
  });
}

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
  const sTex = signTex(), nTex = numTex();
  const M = {
    panel: std({ map: panelTex(), roughness: 0.80 }),
    charcoalL5: std({ map: charcoalSeamTex(), roughness: 0.56, metalness: 0.35 }),
    brick: std({ map: brickTex(false, false), roughness: 0.90 }),
    brickRib: std({ map: brickTex(false, true), roughness: 0.88 }),     // horizontal ribbed Norman brick (05, 08)!
    paleBrick: std({ map: brickTex(true, false), roughness: 0.88 }),    // West pale-buff Norman brick ground floor (#BFB9AC, 07)!
    plinth: std({ color: 0xd5cfc2, roughness: 0.86 }),                  // 0.45m precast plinth
    dark: std({ color: 0x3b4046, roughness: 0.52, metalness: 0.38 }),   // charcoal architectural trim & entrance tower surrounds
    frame: std({ color: 0x282b30, roughness: 0.42, metalness: 0.48 }),
    span: std({ color: 0x565b62, roughness: 0.48, metalness: 0.32 }),
    louvre: std({ color: 0xb2b5b4, roughness: 0.58, metalness: 0.25 }),
    // Shared parallaxGlassMaterial & clearArchGlassMaterial!
    glass: parallaxGlassMaterial({
      name: 'tw_apt_glass', color: 0x7e96a8, room: [3.2, 3.1, 4.8],
      lit: 0.62, blinds: 0.68, fresnel: 1.2, seed: 101, params: { side: 2 },
    }),
    towerGlass: parallaxGlassMaterial({
      name: 'tw_tower_glass', color: 0x8eaab8, room: [4.8, 3.1, 6.2],
      warm: [1.0, 0.85, 0.50], lit: 0.84, blinds: 0.10, fresnel: 1.28, strength: 1.2, seed: 109, params: { side: 2 },
    }),
    storeClear: clearArchGlassMaterial({
      name: 'tw_store_clear', tint: 0xcbe0de, minAlpha: 0.11, maxAlpha: 0.76,
    }),
    inter: std({ map: interiorTex(), color: 0xd8d3c8, emissive: 0xffffff, emissiveIntensity: 0.38, roughness: 0.88 }),
    ceil: std({ map: ceilTex(), emissive: 0xfff8e2, emissiveIntensity: 0.55, roughness: 0.85 }),
    study: std({ map: studyTex(), emissive: 0xfff3cc, emissiveIntensity: 0.42, roughness: 0.88 }),
    ifloor: std({ color: 0xc6b498, roughness: 0.58 }),
    roof: std({ color: 0xa8a8a2, roughness: 0.95 }),
    sign: std({ map: sTex, emissiveMap: sTex, emissive: 0xffffff, emissiveIntensity: 0.72, transparent: true, alphaTest: 0.35, roughness: 0.35, metalness: 0.25, ...POFF }),
    num: std({ map: nTex, emissiveMap: nTex, emissive: 0xffffff, emissiveIntensity: 0.65, transparent: true, alphaTest: 0.35, ...POFF }),
    conc: std({ map: tex('walk/concrete-albedo.jpg'), roughness: 0.94, ...POFF }),
    pav: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xd49c86, roughness: 0.88, ...POFF }),
    lawn: std({ map: tex('walk/grass-albedo.jpg'), color: 0xc4d6a4, roughness: 1 }),
    mulch: std({ map: mulchTex(), roughness: 1, ...POFF }),
    stone: std({ map: stoneTex(), roughness: 0.88, ...POFF }),
    bridgeDeck: std({ color: 0x6f5842, roughness: 0.82 }), // footbridge wood/composite planks
    transformer: std({ color: 0x2d5838, roughness: 0.52, metalness: 0.35 }), // NE green utility transformer box (02)
    shrub: std({ color: 0x4b6a2d, roughness: 0.9 }),
    shrub2: std({ color: 0x6a7d35, roughness: 0.9 }),
    grass: std({ color: 0x9a9a58, roughness: 0.95 }),
    bench: std({ color: 0xc8c3b6, roughness: 0.86 }),
    black: std({ color: 0x1d1f22, roughness: 0.48, metalness: 0.52 }),
    steel: std({ color: 0xb4bac0, roughness: 0.35, metalness: 0.82 }),
    yellow: std({ color: 0xe8c021, roughness: 0.48, metalness: 0.28 }),
    lamp: std({ color: 0xfff4d8, emissive: 0xfff0c8, emissiveIntensity: 0.75 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const FM = { farP: std({ map: farTex(false), roughness: 0.85 }), farB: std({ map: farTex(true), roughness: 0.9 }), farR: M.roof };
  const F = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  const KP = [1 / 2.4, 1 / FH, BAND], KB = [1 / 2.4, 1 / 1.6, 0];
  const R = rng(1401);

  const holey = (buf, f, s0, s1, y0, y1, holes, k, o = 0) => {
    const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > s0 && h[0] < s1);
    const xs = [...new Set([s0, s1, ...hs.flatMap((h) => [Math.max(s0, h[0]), Math.min(s1, h[2])])])].sort((a, b) => a - b);
    const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((a, b) => a - b);
    for (let j = 0; j + 1 < ys.length; j++) {
      let run = null;
      for (let i = 0; i + 1 < xs.length; i++) {
        const cs = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
        const solid = !hs.some((h) => cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3]);
        if (solid) run = run ?? xs[i];
        if ((!solid || i + 2 === xs.length) && run !== null) {
          fq(buf, f, run, ys[j], solid ? xs[i + 1] : xs[i], ys[j + 1], o, k[0], k[1], k[2]);
          run = null;
        }
      }
    }
  };
  const reveals = (buf, f, s0, y0, s1, y1, dep, o = 0) => {
    fRevS(buf, f, s0, y0, y1, o, o - dep); fRevS(buf, f, s1, y0, y1, o, o - dep);
    fRevY(buf, f, s0, s1, y0, o, o - dep); fRevY(buf, f, s0, s1, y1, o, o - dep);
  };

  // Parallax window panes (replaces 2D glassAtlas!)
  const gq = (f, s0, y0, s1, y1, o, gbuf = B.glass) => fq(gbuf, f, s0, y0, s1, y1, o);

  const ribbonWin = (f, s0, y0, y1, slots, w = 1.3, dep = 0.14, lv = 0.36) => {
    const s1 = s0 + slots.length * w, o = -dep;
    reveals(B.frame, f, s0, y0, s1, y1, dep);
    for (let i = 0; i < slots.length; i++) {
      const a = s0 + i * w, b = a + w;
      if (slots[i] === 'G') {
        fq(B.span, f, a, y0, b, y1, o + 0.02);
      } else {
        gq(f, a, y0 + lv, b, y1, o, B.glass);
        if (lv > 0) fq(B.louvre, f, a, y0, b, y0 + lv, o + 0.01);
        const m = a + w * 0.62;
        fq(B.frame, f, m - 0.025, y0 + lv, m + 0.025, y1, o + 0.03);
      }
      if (i) fq(B.frame, f, a - 0.04, y0, a + 0.04, y1, o + 0.04);
    }
    for (const [p, q] of [[y0, y0 + 0.06], [y1 - 0.06, y1]]) fq(B.frame, f, s0, p, s1, q, o + 0.04);
    fq(B.frame, f, s0, y0, s0 + 0.06, y1, o + 0.04); fq(B.frame, f, s1 - 0.06, y0, s1, y1, o + 0.04);
    fBox(B.frame, f, s0 - 0.03, s1 + 0.03, -0.02, 0.05, y0 - 0.06, y0, 1);
  };

  // 3D raised horizontal ribbed brick relief courses between window columns (05-se-south-elevation & 08-north-3rd-st!)
  const ribbedRelief = (buf, f, s0, s1, y0, y1, oBase = 0) => {
    if (s1 - s0 < 0.35) return;
    fq(B.brickRib, f, s0, y0, s1, y1, oBase + 0.025, KB[0], KB[1], 0);
    for (let y = y0 + 0.14; y < y1 - 0.08; y += 0.24) {
      fBox(buf, f, s0, s1, oBase, oBase + 0.065, y, y + 0.10, 0.5);
    }
  };

  // Full-height transparent ground-floor storefront (clearArchGlassMaterial revealing warm lit lounge/fitness interior, 03 & 06)
  const store = (f, s0, s1, door, dep = 0.4, dI = 5.5, ends = [true, true], cantOverhang = false) => {
    const y0 = 0.02, y1 = 4.22, o = -dep;
    fq(B.storeClear, f, s0, 0.22, s1, y1 - 0.04, o);
    fq(B.dark, f, s0, y0, s1, 0.22, o + 0.02);
    fq(B.dark, f, s0, y1 - 0.04, s1, GF, 0);
    fRevS(B.dark, f, s0, y0, GF, 0, o); fRevS(B.dark, f, s1, y0, GF, 0, o); fRevY(B.dark, f, s0, s1, y1 - 0.04, 0, o);
    const n = Math.max(1, Math.round((s1 - s0) / 1.65)), w = (s1 - s0) / n;
    for (let i = 0; i <= n; i++) { const s = s0 + i * w; fq(B.frame, f, s - 0.04, 0.22, s + 0.04, y1 - 0.04, o + 0.03); }
    fq(B.frame, f, s0, 2.48, s1, 2.55, o + 0.03);
    if (door) {
      const c = (s0 + s1) / 2;
      fBox(B.frame, f, c - 1.02, c + 1.02, o - 0.02, o + 0.07, 2.38, 2.48, 1);
      for (const s of [c - 1.02, c, c + 1.02]) fBox(B.frame, f, s - 0.05, s + 0.05, o - 0.02, o + 0.07, 0.02, 2.44, 1);
      fBox(B.steel, f, c - 0.85, c - 0.15, o + 0.07, o + 0.12, 1.0, 1.05, 1);
      fBox(B.steel, f, c + 0.15, c + 0.85, o + 0.07, o + 0.12, 1.0, 1.05, 1);
    }
    if (cantOverhang) {
      // 1-storey cantilevered dark metal overhang + glowing soffit lights (06-scb-07-exterior.jpg!)
      fBox(B.dark, f, s0 - 0.2, s1 + 0.2, o, 1.55, 4.18, 4.58, 1);
      for (let s = s0 + 1.5; s < s1 - 1.2; s += 3.2) {
        fBox(B.lamp, f, s - 0.12, s + 0.12, 0.45, 0.69, 4.16, 4.18, 1);
      }
    }
    B.ifloor.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y0, -dI), f.P(s0, y0, -dI), 0.5, 0.5);
    B.ceil.q(f.P(s0, 3.95, o), f.P(s1, 3.95, o), f.P(s1, 3.95, -dI), f.P(s0, 3.95, -dI), 0.25, 0.25);
    fq(B.inter, f, s0, y0, s1, 3.95, -dI, 1 / 8, 1 / 3.95, y0);
    if (ends[0]) fRevS(B.inter, f, s0 + 0.01, y0, 3.95, o, -dI, 0.1);
    if (ends[1]) fRevS(B.inter, f, s1 - 0.01, y0, 3.95, o, -dI, 0.1);
  };

  const punched = (f, s0, y0, s1, y1, lv = 0) => {
    const cnt = Math.max(1, Math.round((s1 - s0) / 1.25));
    ribbonWin(f, s0, y0, y1, 'W'.repeat(cnt), (s1 - s0) / cnt, 0.16, lv);
  };

  const n = RING.length, faces = RING.map((a, i) => makeFace(a, RING[(i + 1) % n], RING));
  let signFace = null;
  const westTowerPads = []; // record world entry positions of the two McCormick Rd 5-storey glass entrance towers (07)

  faces.forEach((f, ei) => {
    const L = f.L, zones = Z[ei].map(([a, b, t, g]) => ({ s0: a < 0 ? L + a : a, s1: b <= 0 ? L + b : b, t, g }));
    zones.forEach((z, zi) => {
      const { s0, s1, t, g } = z, W = s1 - s0, holesU = [], holesG = [];
      const endL = zi > 0, endR = zi < zones.length - 1;

      // ---- Ground Floor ----
      if (g === 'p') {
        // West & SW 2026 Ground Floor (07-west-mccormick-elevation.jpg):
        // Pale-buff Norman brick (#BFB9AC) over 0.45m precast plinth + alternating 2-lite / 3-lite dark casement windows + brown soldier top band!
        const pitch = 4.6, nW = Math.max(1, Math.floor((W - 1.0) / pitch)), pad = (W - nW * pitch) / 2;
        for (let k = 0; k < nW; k++) {
          const c = s0 + pad + (k + 0.5) * pitch, hw = k % 2 === 1 ? 1.55 : 1.05;
          holesG.push([c - hw, 0.95, c + hw, 3.05]);
        }
        fq(B.plinth, f, s0, 0, s1, 0.45, 0.02);
        holey(B.paleBrick, f, s0, s1, 0.45, GF - 0.32, holesG, KB);
        fq(B.brick, f, s0, GF - 0.32, s1, GF, 0.02, KB[0], KB[1], 0); // dark-brown brick soldier transition course under L2 panels (07!)
        for (const h of holesG) punched(f, h[0], h[1], h[2], h[3], 0);
      } else if (g === 'w') {
        // West 5-Storey Charcoal Glass Entrance Tower Base (07-west-mccormick-elevation.jpg):
        // Charcoal metal surround, 3-lite storefront with left resident glass door, card reader on left mullion!
        const oOut = 0.22, pad = 0.42, a = s0 + pad, b = s1 - pad;
        fBox(B.dark, f, s0, a, -0.1, oOut, 0, GF, 1);
        fBox(B.dark, f, b, s1, -0.1, oOut, 0, GF, 1);
        fBox(B.dark, f, s0, s1, -0.1, oOut, 3.25, BAND, 1); // charcoal metal sign/spandrel panel above entrance
        gq(f, a, 0.06, b, 3.25, 0.02, B.towerGlass);
        const xs3 = [a, a + (b - a) * 0.34, a + (b - a) * 0.67, b];
        for (const x of xs3) fBox(B.frame, f, x - 0.045, x + 0.045, 0, 0.10, 0.04, 3.25, 1);
        fBox(B.frame, f, a, b, 0, 0.10, 2.38, 2.46, 1);
        // Resident entrance door frame in leftmost bay + silver pull handle + black card reader on left jamb (07!)
        fBox(B.steel, f, xs3[1] - 0.18, xs3[1] - 0.12, 0.08, 0.15, 0.95, 1.35, 1);
        fBox(B.black, f, a - 0.24, a - 0.12, oOut, oOut + 0.04, 1.15, 1.36, 1);
        westTowerPads.push({ f, c: (s0 + s1) / 2 });
      } else if (g === 'b' || g === 'br') {
        const pitch = 3.8, nW = Math.max(1, Math.floor((W - 1.2) / pitch)), pad = (W - nW * pitch) / 2;
        for (let k = 0; k < nW; k++) {
          const a = s0 + pad + k * pitch + 0.9;
          holesG.push([a, 0.95, a + 1.9, 3.15]);
        }
        fq(B.plinth, f, s0, 0, s1, 0.42, 0.02);
        holey(B.brick, f, s0, s1, 0.42, GF, holesG, KB);
        for (const h of holesG) punched(f, h[0], h[1], h[2], h[3], 0);
        // Horizontal ribbed brick relief bands between ground-floor windows on North & South faces (05, 08)!
        if (g === 'br') {
          let prev = s0 + 0.15;
          for (const h of holesG) {
            if (h[0] - prev > 0.4) ribbedRelief(B.brick, f, prev, h[0] - 0.06, 0.95, 3.15, 0);
            prev = h[2] + 0.06;
          }
          if (s1 - 0.15 - prev > 0.4) ribbedRelief(B.brick, f, prev, s1 - 0.15, 0.95, 3.15, 0);
        }
        fBox(B.dark, f, s0, s1, 0, 0.06, GF - 0.22, GF - 0.14, 1);
      } else {
        // Clear architectural storefront ('s', 'l', 'sc')
        store(
          f, s0, s1, g === 'l' || g === 'sc', 0.4, 5.5,
          [!endL || ['b', 'br', 'p'].includes(zones[zi - 1].g), !endR || ['b', 'br', 'p'].includes(zones[zi + 1].g)],
          g === 'sc',
        );
      }

      // ---- Dark Fascia Band at y = 4.4..4.85m (except where full-height brick/glass towers run uninterrupted) ----
      if (!['GW', 'BR', 'BM', 'H'].includes(t)) {
        fq(B.dark, f, s0, GF, s1, BAND, 0.08);
        fRevY(B.dark, f, s0, s1, GF, 0, 0.08);
        fRevY(B.dark, f, s0, s1, BAND, 0, 0.08);
      }

      // ---- Upper Floors (Levels 2–5) ----
      if (t === 'P') {
        const nG = Math.max(1, Math.floor((W - 0.9) / 8.3)), gw = 6.5, rest = W - nG * 8.3 + 1.8, pad = rest / 2;
        const pats = ['WWGWW', 'WWWGW', 'WGWWW', 'WWWWG', 'GWWWW'];
        const colPat = Array.from({ length: nG }, () => pats[R() * pats.length | 0]);
        for (let k = 0; k < NF; k++) for (let c = 0; c < nG; c++) {
          const a = s0 + pad + c * 8.3;
          holesU.push([a, fy(k) + 0.8, a + gw, fy(k) + 2.55, colPat[c]]);
        }
        if (pad > 2.6) for (let k = 0; k < NF; k++) for (const a of [s0 + pad / 2 - 0.65, s1 - pad / 2 - 0.65]) {
          holesU.push([a, fy(k) + 0.8, a + 1.3, fy(k) + 2.55, 'W']);
        }
        holey(B.panel, f, s0, s1, BAND, ROOF, holesU, KP);
        for (const h of holesU) ribbonWin(f, h[0], h[1], h[3], h[4], 1.3, 0.14, 0.34);
        if (endL) fq(B.dark, f, s0 - 0.2, BAND, s0 + 0.2, ROOF, 0.03);
      } else if (t === 'W') {
        // West & South 2026 Three-Tier Residential Stack (04, 05, 07):
        // Levels 2–4 in cream composite rainscreen panels (#E5E3DC); Level 5 in dark charcoal composite panel attic (#43484E)!
        const pitch = 5.2, nC = Math.max(1, Math.floor((W - 0.8) / pitch)), pad = (W - nC * pitch) / 2;
        for (let k = 0; k < NF; k++) {
          for (let c = 0; c < nC; c++) {
            const ctr = s0 + pad + (c + 0.5) * pitch;
            const pat = c % 2 === 1 ? 'WWW' : 'WW';
            const hw = (pat.length * 1.18) / 2;
            holesU.push([ctr - hw, fy(k) + 0.72, ctr + hw, fy(k) + 2.58, pat]);
          }
        }
        holey(B.panel, f, s0, s1, GF, fy(3), holesU, KP);
        holey(B.charcoalL5, f, s0, s1, fy(3), ROOF, holesU, [1 / 2.4, 1 / FH, fy(3)]);
        fBox(B.dark, f, s0, s1, 0, 0.09, fy(3) - 0.08, fy(3) + 0.04, 1); // crisp L5 charcoal sill trim (07)
        for (const h of holesU) ribbonWin(f, h[0], h[1], h[3], h[4], 1.18, 0.14, 0);
      } else if (t === 'V' || t === 'U') {
        const nS = Math.max(1, Math.floor((W - 1.0) / 3.6)), pad = (W - nS * 3.6) / 2 + 1.05;
        for (let c = 0; c < nS; c++) { const a = s0 + pad + c * 3.6; holesU.push([a, BAND + 0.3, a + 1.5, ROOF - 0.2]); }
        if (t === 'V') {
          holey(B.panel, f, s0, s1, BAND, fy(3), holesU, KP);
          holey(B.charcoalL5, f, s0, s1, fy(3), ROOF, holesU, [1 / 2.4, 1 / FH, 0]);
          fBox(B.dark, f, s0, s1, 0, 0.12, fy(3) - 0.12, fy(3), 1);
        } else {
          holey(B.panel, f, s0, s1, BAND, ROOF, holesU, KP);
        }
        for (const [a, y0, b, y1] of holesU) {
          reveals(B.dark, f, a, y0, b, y1, 0.24);
          fq(B.span, f, a, y0, b, y1, -0.24);
          for (let k = 0; k < NF; k++) ribbonWin({ ...f, P: (s, y, o) => f.P(s, y, o - 0.08) }, a + 0.18, fy(k) + 0.7, fy(k) + 2.6, 'W', 1.14, 0.1, 0.32);
        }
      } else if (t === 'BM' || t === 'BR') {
        // Projecting 5-storey dark-taupe Norman brick pavilion (o = +0.22m) crowned with vertically-seamed charcoal metal at L5 (04, 05, 07)!
        // When t === 'BR' (South & North 2026 photos 04, 05, 08), includes signature raised horizontal ribbed/corrugated brick relief bands!
        const oOut = 0.22;
        const fProud = { ...f, P: (s, y, o = 0) => f.P(s, y, o + oOut) };
        const cols = W > 8.5 ? [[s0 + 0.9, s0 + 3.4], [s1 - 2.3, s1 - 0.9]] : [[s0 + (W - 2.4) / 2, s0 + (W + 2.4) / 2]];
        for (let k = 0; k < NF; k++) {
          for (const [a, b] of cols) holesU.push([a, fy(k) + 0.68, b, fy(k) + 2.58]);
        }
        holey(B.brick, fProud, s0, s1, GF, fy(3), holesU, KB);
        holey(B.charcoalL5, fProud, s0, s1, fy(3), ROOF, holesU, [1 / 2.4, 1 / FH, 0]);
        fRevS(B.brick, f, s0, 0, fy(3), 0, oOut); fRevS(B.brick, f, s1, 0, fy(3), 0, oOut);
        fRevS(B.charcoalL5, f, s0, fy(3), COPE, 0, oOut); fRevS(B.charcoalL5, f, s1, fy(3), COPE, 0, oOut);
        fBox(B.dark, fProud, s0 - 0.04, s1 + 0.04, -oOut, 0.08, fy(3) - 0.08, fy(3) + 0.04, 1);
        for (const h of holesU) punched(fProud, h[0], h[1], h[2], h[3], 0);
        if (t === 'BR' && cols.length === 2) {
          // Signature raised horizontal ribbed brick spandrel relief bands between window columns on every floor (05-se-south-elevation!)
          for (let k = 0; k < 3; k++) {
            ribbedRelief(B.brick, fProud, cols[0][1] + 0.06, cols[1][0] - 0.06, fy(k) + 0.68, fy(k) + 2.58, 0);
          }
        }
      } else if (t === 'GW') {
        // Full-height 5-Storey Charcoal-Framed ParallaxGlass Stair/Entrance Tower on McCormick Rd (07-west-mccormick-elevation.jpg)!
        const oOut = 0.22, pad = 0.42, a = s0 + pad, b = s1 - pad;
        fBox(B.dark, f, s0, a, -0.1, oOut, BAND, COPE + 0.18, 1);
        fBox(B.dark, f, b, s1, -0.1, oOut, BAND, COPE + 0.18, 1);
        fBox(B.dark, f, s0, s1, -0.1, oOut + 0.05, ROOF - 0.25, COPE + 0.18, 1);
        for (let k = 0; k < NF; k++) {
          const y0 = fy(k) + 0.15, y1 = fy(k) + FH - 0.28;
          gq(f, a, y0, b, y1, 0.04, B.towerGlass);
          fBox(B.dark, f, a, b, -0.02, oOut, y1, fy(k + 1) + 0.15, 1);
          // 3-lite charcoal grid + center operable hopper transom (07!)
          const xs3 = [a, a + (b - a) * 0.33, a + (b - a) * 0.67, b];
          for (const x of xs3) fBox(B.frame, f, x - 0.04, x + 0.04, 0.02, 0.12, y0, y1, 1);
          fBox(B.frame, f, xs3[1], xs3[2], 0.02, 0.11, y0 + 0.65, y0 + 0.72, 1);
          fBox(B.frame, f, xs3[1], xs3[2], 0.02, 0.11, y0 + 1.15, y0 + 1.22, 1);
          fBox(B.frame, f, a, b, 0.02, 0.11, y0 + 0.65, y0 + 0.71, 1);
        }
      } else if (t === 'H') {
        // Recessed Full-Height Dark-Framed Glass Hyphen Slot between stepped wings (05 & 08)!
        const dep = 0.65;
        reveals(B.dark, f, s0, 0.1, s1, ROOF, dep);
        gq(f, s0 + 0.08, BAND, s1 - 0.08, ROOF - 0.15, -dep + 0.04, B.towerGlass);
        for (let k = 0; k <= NF; k++) fBox(B.dark, f, s0, s1, -dep, -dep + 0.14, fy(k) - 0.12, fy(k) + 0.12, 1);
      } else if (t === 'NE') {
        // NE Brick End Wall (01, 02-ne-corner-glass-stack-scb05.jpg):
        // Single aligned vertical stack of 4 windows inside a continuous recessed dark-grey metal channel (L1-L4) + glazed L5 sky lounge!
        const ch0 = s0 + W * 0.42, ch1 = ch0 + 1.45;
        holesU.push([s0 + 0.02, fy(3) + 0.3, s1 - 0.02, ROOF - 0.15]); // L5 sky lounge
        holesU.push([ch0, BAND, ch1, fy(3)]);                          // continuous recessed vertical channel
        holey(B.brick, f, s0, s1, BAND, ROOF, holesU, KB);
        // Recessed grey metal channel & 4 aligned windows
        reveals(B.dark, f, ch0, 0.95, ch1, fy(3), 0.26);
        fq(B.span, f, ch0, 0.95, ch1, fy(3), -0.25);
        for (let k = 0; k < 3; k++) gq(f, ch0 + 0.1, fy(k) + 0.65, ch1 - 0.1, fy(k) + 2.55, -0.22, B.glass);
        // L5 glazed sky lounge
        const [a, y0, b, y1] = holesU[0];
        reveals(B.dark, f, a, y0, b, y1, 0.3);
        gq(f, a, y0, b, y1, -0.26, B.towerGlass);
        const nm = Math.max(1, Math.round((b - a) / 1.5));
        for (let i = 0; i <= nm; i++) { const s = a + ((b - a) * i) / nm; fq(B.frame, f, s - 0.04, y0, s + 0.04, y1, -0.22); }
      } else if (t === 'B') {
        holesU.push([s0 + 0.01, fy(3) + 0.3, s1 - 0.01, ROOF - 0.15]);
        const cols = W > 7 ? [s0 + 1.0, s1 - 2.2] : [s0 + (W - 1.2) / 2];
        for (let k = 0; k < 3; k++) for (const a of cols) holesU.push([a, fy(k) + 0.7, a + 1.2, fy(k) + 2.6]);
        holey(B.brick, f, s0, s1, BAND, ROOF, holesU, KB);
        for (const h of holesU.slice(1)) punched(f, h[0], h[1], h[2], h[3], 0.34);
        const [a, y0, b, y1] = holesU[0];
        reveals(B.dark, f, a, y0, b, y1, 0.3);
        gq(f, a, y0, b, y1, -0.26, B.towerGlass);
        const nm = Math.max(1, Math.round((b - a) / 1.5));
        for (let i = 0; i <= nm; i++) { const s = a + ((b - a) * i) / nm; fq(B.frame, f, s - 0.04, y0, s + 0.04, y1, -0.22); }
        fq(B.frame, f, a, y0 + 0.9, b, y0 + 0.97, -0.22);
        fBox(B.brick, f, s0, s1, 0, 0.1, BAND, BAND + 0.3, 1);
      } else if (t === 'T') {
        const o = 0.26;
        fq(B.brick, f, s0, BAND, s1, TOWER, o, KB[0], KB[1], 0);
        fRevS(B.brick, f, s0, BAND, TOWER, 0, o); fRevS(B.brick, f, s1, BAND, TOWER, 0, o);
        fBox(B.brick, f, s0, s1, -8, 0, COPE - 0.05, TOWER, 1);
        fBox(B.dark, f, s0 - 0.06, s1 + 0.06, -8.06, o + 0.06, TOWER - 0.18, TOWER + 0.06, 1);
        fRevY(B.brick, f, s0, s1, BAND, 0, o);
        signFace = { f, s0, s1, o };
      } else if (t === 'G') {
        // 5-storey Glass Study Stack (parallaxGlassMaterial yellow study rooms + charcoal floor bands & mullions, 02)
        const a = s0, b = s1, y0 = BAND, y1 = ROOF, o = -0.10;
        gq(f, a, y0, b, y1, o, B.towerGlass);
        for (let k = 0; k <= NF; k++) {
          const y = fy(k);
          fq(B.dark, f, a, y - 0.12, b, y + 0.32, 0.02);
        }
        const nm = Math.max(1, Math.round((b - a) / 1.55));
        for (let i = 0; i <= nm; i++) { const s = a + ((b - a) * i) / nm; fBox(B.frame, f, s - 0.05, s + 0.05, o, 0.06, y0, y1, 1); }
      }

      // ---- Coping ----
      if (t !== 'T' && t !== 'GW') {
        const co = t === 'BM' || t === 'BR' ? 0.28 : 0.06;
        fq(B.dark, f, s0, ROOF, s1, COPE, co);
        fRevY(B.dark, f, s0, s1, ROOF, 0, co);
      }
      const fb = ['B', 'BM', 'BR', 'NE', 'T'].includes(t) ? F.farB : F.farP;
      fq(fb, f, s0, 0, s1, COPE, 0, 1 / 8.3, 1 / COPE, 0);
    });
  });

  // ---- Illuminated "3rd & West" Tower Sign, "1401" Address Transom, Card-Reader Post & Dual Waste Bins (01) ----
  if (signFace) {
    const { f, s0, s1, o } = signFace, w = Math.min(6.8, s1 - s0 - 1.2), a = s0 + 0.55, y0 = TOWER - 0.95 - w * 0.75;
    const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
    B.sign.q(f.P(a, y0, o + 0.04), f.P(a + w, y0, o + 0.04), f.P(a + w, y0 + w * 0.75, o + 0.04), f.P(a, y0 + w * 0.75, o + 0.04), 1, 1, UV);
    const c = (s0 + s1) / 2;
    B.num.q(f.P(c - 0.75, 2.58, -0.34), f.P(c + 0.75, 2.58, -0.34), f.P(c + 0.75, 2.98, -0.34), f.P(c - 0.75, 2.98, -0.34), 1, 1, UV);
    // Stainless card-reader bollard & dual black trash/recycling bins outside Door 1401 (01)
    const cr = f.P(c - 1.45, 0, 1.45), bn = f.P(s1 - 0.8, 0, 0.95);
    aBox(B.steel, cr[0] - 0.06, 0.03, cr[2] - 0.06, cr[0] + 0.06, 1.08, cr[2] + 0.06, 1);
    aBox(B.black, bn[0] - 0.45, 0.03, bn[2] - 0.25, bn[0] + 0.45, 0.92, bn[2] + 0.25, 1);
  }

  // ---- Roof Membrane, Parapet & Rooftop Mechanical Units ----
  const inner = inset(RING, 0.3);
  fillPoly(B.roof, inner, ROOF + 0.05, 0.3); fillPoly(F.farR, RING, COPE, 0.3);
  inner.forEach((p, i) => {
    const q = inner[(i + 1) % n], a = RING[i], b = RING[(i + 1) % n];
    B.dark.q([p[0], ROOF + 0.05, p[1]], [q[0], ROOF + 0.05, q[1]], [q[0], COPE, q[1]], [p[0], COPE, p[1]], 1, 1);
    B.dark.q([a[0], COPE, a[1]], [b[0], COPE, b[1]], [q[0], COPE, q[1]], [p[0], COPE, p[1]], 1, 1);
  });
  for (const [x, z, w, d] of [[-1375, 30, 3.5, 2.4], [-1375, 60, 3.5, 2.4], [-1340, 9, 4, 2.6], [-1310, 8.5, 3, 2.4], [-1330, 85, 4, 2.6], [-1300, 84.5, 3, 2.4], [-1283, 70, 2.4, 3.5], [-1325, 47, 3, 2.2]]) {
    aBox(B.roof, x - w / 2, ROOF, z - d / 2, x + w / 2, ROOF + 1.5, z + d / 2, 0.5);
    aBox(F.farR, x - w / 2, COPE, z - d / 2, x + w / 2, ROOF + 1.5, z + d / 2, 0.5);
    aBox(B.dark, x - w / 2 + 0.3, ROOF + 1.5, z - 0.6, x - w / 2 + 1.5, ROOF + 1.7, z + 0.6, 1);
  }

  // ---------------------------------------------------------------- Site, Courtyards, Bioswale & Steel Footbridges
  const Y = 0.035;
  // Suppress 3D grass tufts across sidewalks, East Plaza & brick entry apron!
  markPlaza(zone, 'tw-east-plaza', [[-1285, 14], [-1267, 14], [-1267, 42], [-1285, 42]]);
  markPlaza(zone, 'tw-mccutcheon-walk', [[-1275.5, -2], [-1268.5, -2], [-1268.5, 95], [-1275.5, 95]]);
  markPlaza(zone, 'tw-west-mccormick-walk', [[-1392, 0], [-1382, 0], [-1382, 94], [-1392, 94]]);
  markPlaza(zone, 'tw-south-walk', [[-1388, 91], [-1272, 91], [-1272, 98], [-1388, 98]]);
  const clearPolys = [
    [[-1393, -7], [-1266, -7], [-1266, 99], [-1393, 99]],
  ];

  const court = [...RING.slice(3, 13), [-1271, 16.4], [-1271, 36.9]];
  fillPoly(B.lawn, court, 0.015, 0.25);

  // Brick-paver entrance plaza & amenity patio (01, 03)
  fillPoly(B.pav, [[-1284, 16.6], [-1271, 16.6], [-1271, 36.9], [-1284, 37.2]], Y, 0.5);
  fillPoly(B.pav, [[-1284, 37.2], [-1305.7, 37.9], [-1333, 41.7], [-1334, 34.6], [-1306, 30.8], [-1284, 30.2]], Y, 0.5);

  // Perimeter concrete street sidewalks (McCutcheon Dr East, 3rd St North, McCormick Rd West, South side)
  ribbon(B.conc, [[-1271.5, -4], [-1271.5, 95]], 2.6, Y, 0.4);
  ribbon(B.conc, [[-1386.8, 0], [-1386.8, 94]], 2.4, Y, 0.4);
  ribbon(B.conc, [[-1387, 95.5], [-1271.5, 95.5]], 2.4, Y, 0.4);
  ribbon(B.conc, [[-1387, -3.2], [-1271.5, -3.2]], 2.4, Y, 0.4);

  // West McCormick Rd Entrance Tower concrete walks + rectangular buff precast bench blocks (07-west-mccormick-elevation.jpg!)
  for (const { f, c } of westTowerPads) {
    const pIn = f.P(c, 0, 0.05), pOut = f.P(c, 0, 6.2), bp = f.P(c + 0.55, 0, 2.05);
    ribbon(B.conc, [[pIn[0], pIn[2]], [pOut[0], pOut[2]]], 3.6, Y + 0.008, 0.4);
    rBox(B.bench, bp[0], bp[2], 0.36, 1.15, 0, Y, Y + 0.48, 1); // buff precast bench block right in front of tower glass (07)!
  }

  // Green electrical transformer box screened by shrubs near NE corner (02-ne-corner-glass-stack-scb05.jpg!)
  aBox(B.conc, -1278.8, 0.02, 5.2, -1276.4, 0.14, 7.6, 1);
  aBox(B.transformer, -1278.5, 0.14, 5.5, -1276.7, 1.48, 7.3, 1);

  // Courtyard concrete walks
  const walks = [
    [[[-1284, 24.5], [-1293, 23.4], [-1302, 24.0], [-1310, 25.6], [-1318, 26.4], [-1326, 25.8], [-1334, 27.6], [-1350, 32], [-1357, 41], [-1357, 58], [-1351, 66], [-1296, 66.3]], 2.8],
    [[[-1310, 25.6], [-1309, 22.5], [-1312, 19.6]], 2.2],
    [[[-1340, 29.5], [-1341, 25], [-1345, 19.8]], 2.2],
  ];
  for (const [pts, w] of walks) ribbon(B.conc, pts, w, Y + 0.005, 0.4);

  // Mulched perennial beds + River-Cobble Dry-Creek Bioswale + 3 Low Angular Dark-Charcoal Steel Footbridges (01, 03, 06)!
  const beds = [
    [[[-1285, 19.6], [-1292, 19.2], [-1299, 20.2], [-1306, 19.6]], 4.4],
    [[[-1314, 20.6], [-1321, 19.8], [-1328, 21.0], [-1336, 20.2]], 4.4],
    [[[-1348, 20.8], [-1356, 21.6], [-1364, 21.0]], 4.4],
    [[[-1286, 28.6], [-1294, 28.2], [-1302, 28.9], [-1310, 29.3], [-1320, 30.2], [-1331, 31.8]], 2.8],
    [[[-1336, 37], [-1352, 46], [-1352, 55]], 3.0],
    [[[-1296, 60.5], [-1345, 61.3]], 5.0],
    [[[-1296, 72.2], [-1364, 72.8]], 5.4],
    [[[-1361, 50], [-1362, 30]], 4.0],
  ];
  for (const [pts, w] of beds) ribbon(B.mulch, pts, w, Y + 0.002, 0.3);

  const outerBeds = [
    [[[-1290, -1.0], [-1378, 0.2]], 2.2],
    [[[-1384.6, 8], [-1383.8, 86]], 2.2],
    [[[-1380, 93.2], [-1281, 93.0]], 2.2],
    [[[-1273.6, 58], [-1273.3, 88]], 2.0],
  ];
  for (const [pts, w] of outerBeds) ribbon(B.mulch, pts, w, Y + 0.002, 0.3);

  // Winding river-cobble dry-creek bioswale channels across North Plaza & South Courtyard (01, 03, 06)
  const creeks = [
    [[-1287, 27.6], [-1296, 28.8], [-1307, 27.9], [-1318, 26.2], [-1322, 31.2], [-1329, 33.4]],
    [[-1298, 59.8], [-1312, 62.2], [-1326, 59.8], [-1342, 61.8]],
    [[-1345, 72.4], [-1332, 70.6], [-1318, 73.0], [-1304, 71.2]],
  ];
  for (const c of creeks) {
    ribbon(B.stone, c, 2.05, Y + 0.008, 0.45);
    // Scattered accent river boulders along bioswale edges
    for (let i = 0; i < c.length; i++) {
      const [bx, bz] = c[i];
      blob(B.bench, [bx + (i % 2 ? 0.75 : -0.75), Y + 0.14, bz + 0.25], 0.28, 0.18, 0.24, R);
    }
  }

  // 3 Low Angular Dark-Charcoal Steel Pedestrian Footbridges spanning the cobble bioswale (01, 03, 06)!
  const steelBridge = (cx, cz, yaw, span = 3.8, wid = 2.1) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const P = (u, v) => [cx + u * c + v * s, cz - u * s + v * c];
    // Bridge deck planks
    rBox(B.bridgeDeck, cx, cz, wid / 2, span / 2, yaw, Y + 0.08, Y + 0.16, 0.8);
    // Low angular dark-charcoal steel side stringer curbs (characteristic SCB folded steel edge in 01, 03, 06!)
    for (const sd of [-1, 1]) {
      const sp = P(sd * (wid / 2 + 0.05), 0);
      rBox(B.dark, sp[0], sp[1], 0.06, span / 2 + 0.1, yaw, Y + 0.04, Y + 0.34, 1);
      rBox(B.black, sp[0], sp[1], 0.08, span / 2 + 0.1, yaw, Y + 0.34, Y + 0.38, 1);
    }
    // Concrete abutment sills
    for (const ed of [-1, 1]) {
      const ap = P(0, ed * (span / 2 + 0.18));
      rBox(B.conc, ap[0], ap[1], wid / 2 + 0.18, 0.22, yaw, Y, Y + 0.14, 1);
    }
  };
  steelBridge(-1295.5, 28.5, 0.12, 3.6, 2.2);  // East Plaza footbridge near Door 1401 (01, 03)
  steelBridge(-1318.2, 26.3, -0.25, 3.8, 2.4); // Mid-courtyard walk footbridge
  steelBridge(-1316.0, 61.2, 0.08, 4.0, 2.2);  // South courtyard bioswale footbridge (06)

  // Shrubs and ornamental grasses in planting beds
  const segD = (x, z, [ax, az], [bx, bz]) => {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  };
  const offWalk = (x, z) => {
    let d = 1e9;
    for (const [pts] of walks) for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, segD(x, z, pts[i], pts[i + 1]));
    return d;
  };
  const shrubIn = (pts, w, dens) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], Ls = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / Ls, nz = (x1 - x0) / Ls;
      for (let t = 0.5; t < Ls; t += dens * (0.75 + R() * 0.5)) {
        const off = (R() - 0.5) * (w - 0.6), x = x0 + ((x1 - x0) * t) / Ls + nx * off, z = z0 + ((z1 - z0) * t) / Ls + nz * off;
        const r = 0.20 + R() * (w > 4 ? 0.32 : 0.22), k = R();
        if (offWalk(x, z) < 1.7 + r) continue;
        blob(k < 0.45 ? B.shrub : k < 0.8 ? B.shrub2 : B.grass, [x, r * 0.55, z], r, r * (k < 0.8 ? 0.8 : 1.45), r, R);
      }
    }
  };
  for (const [pts, w] of beds) shrubIn(pts, w, w > 4 ? 0.38 : 0.48);
  for (const [pts, w] of outerBeds) shrubIn(pts, w, 0.9);
  // Screen shrubs around NE green transformer pad (02)
  for (const [sx, sz] of [[-1279.1, 5.8], [-1279.1, 6.9], [-1277.6, 4.9], [-1276.2, 5.8]]) {
    blob(B.shrub, [sx, 0.45, sz], 0.45, 0.55, 0.45, R);
  }

  // Bistro tables + yellow chairs on amenity patio (03) & precast bench blocks
  for (let i = 0; i < 8; i++) {
    const x = -1288.5 - i * 4.8 + (R() - 0.5) * 0.6, z = 33.6 + i * 0.3 + (R() - 0.5) * 1.1;
    vCyl(B.black, x, z, 0.035, 0, 0.72, 6); vCyl(B.black, x, z, 0.36, 0.72, 0.75, 10); vCyl(B.black, x, z, 0.24, 0, 0.03, 8);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + R(), cx = x + Math.cos(a) * 0.62, cz = z + Math.sin(a) * 0.62;
      rBox(B.yellow, cx, cz, 0.21, 0.21, -a, 0.44, 0.47, 1);
      const bx = cx + Math.cos(a) * 0.2, bz = cz + Math.sin(a) * 0.2;
      rBox(B.yellow, bx, bz, 0.02, 0.2, -a, 0.47, 0.82, 1);
      for (const [dx, dz] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) vCyl(B.yellow, cx + dx, cz + dz, 0.012, 0, 0.45, 4);
    }
  }
  for (const [x, z, yaw] of [[-1299, 25.8, 0.02], [-1326, 28.4, 0.08], [-1355.5, 49, 1.57], [-1330, 68.2, 0], [-1279.5, 22.0, 1.57]]) {
    rBox(B.bench, x, z, 1.1, 0.32, yaw, 0, 0.46, 1);
  }

  // Plaza & courtyard light poles
  const pole = (x, z, h, r = 0.07) => { vCyl(B.black, x, z, r, 0, h, 8); vCyl(B.black, x, z, 0.26, h, h + 0.12, 10); vCyl(B.lamp, x, z, 0.22, h - 0.04, h, 10); };
  for (const [x, z] of [[-1274, 18.5], [-1277.5, 35], [-1300, 22]]) pole(x, z, 6.2, 0.09);
  for (const [x, z] of [[-1322, 23.3], [-1338, 29.4], [-1355, 36], [-1358.8, 52], [-1340, 67.9], [-1320, 64.6], [-1302, 67.9]]) {
    vCyl(B.black, x, z, 0.06, 0, 3.8, 8); vCyl(B.black, x, z, 0.13, 3.3, 3.9, 8); vCyl(B.lamp, x, z, 0.1, 3.4, 3.8, 8);
  }

  // Bike racks along McCutcheon & NE corner
  for (let i = 0; i < 10; i++) {
    const z = 41.0 + i * 1.05;
    tube(B.black, [-1273.6, 0, z - 0.35], [-1273.6, 0.84, z - 0.35], 0.025, 6);
    tube(B.black, [-1273.6, 0, z + 0.35], [-1273.6, 0.84, z + 0.35], 0.025, 6);
    tube(B.black, [-1273.6, 0.84, z - 0.35], [-1273.6, 0.84, z + 0.35], 0.025, 6);
  }

  // Young 2025 sapling trees around courtyards, 3rd St, McCutcheon & McCormick
  const T = [
    [-1290, 20.5, 'linden'], [-1302, 20.6, 'pear'], [-1330, 21.2, 'linden'], [-1356, 21.4, 'maple'],
    [-1314, 30.9, 'pear'], [-1326, 32.6, 'locust'], [-1346, 41, 'linden'], [-1362, 38, 'maple'],
    [-1350, 52, 'pear'], [-1305, 61.6, 'locust'], [-1330, 60.8, 'linden'], [-1310, 73.2, 'pear'],
    [-1340, 72.4, 'maple'], [-1358, 73.4, 'linden'], [-1276, 25, 'pear'],
    ...[-1292, -1308, -1324, -1340, -1356, -1372].map((x) => [x, -5.0, 'linden']),
    ...[48, 62, 76].map((z) => [-1269.6, z, 'maple']),
    ...[18, 40, 72].map((z) => [-1389.2, z, 'locust']),
  ];
  const trees = buildWalkTrees({ trees: T.map(([x, z, sp]) => ({ x, z, sp, scale: 0.31 + R() * 0.06 })) });
  trees.name = 'tw_trees';

  // ---------------------------------------------------------------- Assemble
  const near = new Group(), far = new Group();
  for (const b of Object.values(B)) if (b.p.length) near.add(b.mesh());
  for (const b of Object.values(F)) if (b.p.length) far.add(b.mesh());
  far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera, isFar) => { trees.visible = !isFar || true; trees.update?.(camera); });
  group.add(near, far, pump, trees);
  const tris = sumTris(B), trisFar = sumTris(F);
  return {
    id: ID,
    group,
    solids: [RING.map(([x, z]) => [x, z])],
    replaces: ['way/1324500897'],
    clear: clearPolys,
    view: { x: -1255.0, z: 26.5, yaw: 1.54 },
    update() {},
    stats: { tris, trisFar, draws: near.children.length, drawsFar: far.children.length, trees: T.length },
  };
}
