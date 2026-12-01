// Marc and Sharon Hagle Hall (Purdue HAGL, OSM way/960201468, Browning Day 2022)
// Home of Purdue Bands & Orchestras: NW curved Indiana limestone drum with 6x6 glazed curtain wall & soaring asymmetrical
// dark charcoal prow canopy, North HAGLE HALL entrance canopy, West Russell St blind brick rehearsal pavilion with giant
// "TAKE YOUR NEXT SMALL STEP" Purdue Bands banner + carved limestone seal + twin door canopies, and South/East Level-3
// acoustic relief brick bands + East glazed stair slot + service enclosure.
import { CanvasTexture, DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from 'three';
import { Kit, materials, ashlarTex } from './lib/g4-west-kit.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import { rng } from './lib/common.js';

const ID = 'hagle';
const RING = [
  [-410.2, 12.8], [-410.9, 11.8], [-412.6, 10.4], [-414.5, 10.2], [-416.2, 10.5],
  [-417.8, 11.3], [-418.9, 12.7], [-419.1, 27.7], [-420.3, 27.7], [-420.4, 38.2],
  [-385.0, 38.8], [-384.6, 13.2],
];
const DC = [-414.4, 14.9], DR = 4.85; // NW limestone drum centre & radius
const TOP = 16.8, BK = 1 / 1.1;

function triTex() { // 3rd & Russell triangle paver intersection (photo 01)
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = c.getContext('2d'), R = rng(5);
  g.fillStyle = '#d4c9b4'; g.fillRect(0, 0, 512, 512);
  const im = g.getImageData(0, 0, 512, 512), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
  g.fillStyle = '#3e3f42';
  const n = 8, w = 512 / n;
  for (let r = 0; r < n; r++) for (let i = 0; i < n * 2; i++) {
    const x = (i * w) / 2, y = r * w, up = (i + r) % 2 === 0, m = 5;
    if (!up) continue;
    g.beginPath(); g.moveTo(x + m, y + w - m); g.lineTo(x + w - m, y + w - m); g.lineTo(x + w / 2, y + m); g.closePath(); g.fill();
  }
  g.strokeStyle = 'rgba(60,58,54,.45)'; g.lineWidth = 2; g.strokeRect(0, 0, 512, 512);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

// Giant vertical Purdue Bands & Orchestras "TAKE YOUR NEXT SMALL STEP" banner on West Russell St wall (photo 07)
function bandsBannerTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = c.getContext('2d');
  // Deep charcoal-gold gradient backdrop
  const bg = g.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, '#1e2024'); bg.addColorStop(0.55, '#3b372f'); bg.addColorStop(1, '#1a1b1f');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 512);
  // Subtle Boilermaker Gold diagonal sweep behind uniform
  g.fillStyle = 'rgba(207,185,145,0.22)';
  g.beginPath(); g.arc(140, 220, 175, 0, Math.PI * 2); g.fill();
  // Stylized marching band uniform shoulder & Boilermaker Gold P chest block on right half (photo 07)
  g.fillStyle = '#d6d0c0';
  g.beginPath(); g.moveTo(260, 175); g.lineTo(485, 130); g.lineTo(500, 480); g.lineTo(240, 480); g.closePath(); g.fill();
  g.fillStyle = '#232428';
  g.beginPath(); g.moveTo(285, 220); g.lineTo(475, 190); g.lineTo(485, 455); g.lineTo(270, 455); g.closePath(); g.fill();
  // Gold sash & iconic bold Purdue "P"
  g.strokeStyle = '#cfb991'; g.lineWidth = 18;
  g.beginPath(); g.moveTo(275, 445); g.lineTo(485, 360); g.stroke();
  g.fillStyle = '#18181a'; g.strokeStyle = '#cfb991'; g.lineWidth = 14;
  g.font = 'bold 170px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeText('P', 385, 330); g.fillText('P', 385, 330);
  // Chrome/gold band helmet silhouette at upper right
  const hg = g.createLinearGradient(290, 20, 440, 185);
  hg.addColorStop(0, '#9db2c4'); hg.addColorStop(0.45, '#e8eef2'); hg.addColorStop(1, '#4c4638');
  g.fillStyle = hg;
  g.beginPath(); g.ellipse(370, 115, 82, 72, -0.25, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#222'; g.lineWidth = 10; g.stroke();
  // Left-side crisp campaign typography: "TAKE YOUR NEXT SMALL STEP"
  g.textAlign = 'left'; g.fillStyle = '#f2efe8';
  g.font = 'bold 30px Arial, Helvetica, sans-serif'; g.fillText('TAKE', 54, 245);
  g.font = 'bold 28px Arial, Helvetica, sans-serif'; g.fillText('YOUR NEXT', 40, 282);
  g.fillStyle = '#ffffff';
  g.font = 'italic bold 60px Arial, Helvetica, sans-serif'; g.fillText('SMALL', 32, 348);
  g.fillStyle = '#cfb991';
  g.font = 'italic bold 66px Arial, Helvetica, sans-serif'; g.fillText('STEP', 44, 412);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

// Carved square Indiana limestone Purdue Bands & Orchestras relief seal (photo 07)
function bandsSealTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = c.getContext('2d');
  g.fillStyle = '#d4ccb9'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#9c937e'; g.lineWidth = 10; g.strokeRect(10, 10, 236, 236);
  g.strokeStyle = '#857d6a'; g.lineWidth = 5; g.strokeRect(24, 24, 208, 208);
  g.beginPath(); g.arc(128, 128, 78, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#a89f8a'; g.font = 'bold 88px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('P', 128, 134);
  g.font = 'bold 20px Arial, sans-serif'; g.fillStyle = '#7e7664';
  g.fillText('PURDUE BANDS', 128, 52); g.fillText('& ORCHESTRAS', 128, 212);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

// Horizontal dark-louvered trash/mechanical enclosure texture (photo 08)
function louverTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = c.getContext('2d');
  g.fillStyle = '#1c1e21'; g.fillRect(0, 0, 256, 256);
  for (let y = 4; y < 256; y += 16) { g.fillStyle = '#2f3237'; g.fillRect(0, y, 256, 9); }
  g.fillStyle = '#15171a'; g.fillRect(122, 0, 12, 256);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t;
}

export async function build(G = {}, zone = {}) {
  void G; void zone;
  const POFF = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };
  const drumGlass = parallaxGlassMaterial({
    color: 0x7694ae, room: [3.2, 4.1, 5.4], lit: 0.70,
    warm: [1.0, 0.82, 0.50], cool: [0.88, 0.92, 0.98], wall: [0.72, 0.62, 0.48],
    strength: 1.25, fresnel: 1.2, seed: 51, name: 'hagle_drum_parallax',
  });
  const winGlass = parallaxGlassMaterial({
    color: 0x627c92, room: [3.2, 4.0, 5.0], lit: 0.54,
    warm: [1.0, 0.80, 0.52], cool: [0.82, 0.90, 1.0], wall: [0.64, 0.60, 0.54],
    strength: 1.05, fresnel: 1.15, seed: 53, name: 'hagle_win_parallax',
  });
  const clereGlass = parallaxGlassMaterial({
    color: 0x4b6276, room: [3.6, 3.2, 5.5], lit: 0.65,
    warm: [1.0, 0.84, 0.56], wall: [0.68, 0.62, 0.54],
    strength: 1.15, fresnel: 1.3, seed: 59, name: 'hagle_clere_parallax',
  });

  const M = materials({
    lime: new MeshStandardMaterial({ side: DoubleSide, map: ashlarTex({ base: [221, 214, 199], tile: 4, bw: 1.33, bh: 0.95, seed: 17, vary: 10 }), roughness: 0.84 }),
    tri: new MeshStandardMaterial({ side: DoubleSide, map: triTex(), roughness: 0.95, ...POFF }),
    canopy: new MeshStandardMaterial({ side: DoubleSide, color: 0x282e34, metalness: 0.52, roughness: 0.40 }),
    soffit: new MeshStandardMaterial({ side: DoubleSide, color: 0x92979d, metalness: 0.25, roughness: 0.50 }),
    mull: new MeshStandardMaterial({ side: DoubleSide, color: 0x26303a, metalness: 0.55, roughness: 0.38 }),
    base: new MeshStandardMaterial({ side: DoubleSide, color: 0x5c5955, roughness: 0.82 }),
    bronze: new MeshStandardMaterial({ side: DoubleSide, color: 0x604c34, metalness: 0.6, roughness: 0.42 }),
    serviceDoor: new MeshStandardMaterial({ side: DoubleSide, color: 0x9ea2a6, metalness: 0.35, roughness: 0.55 }),
    louver: new MeshStandardMaterial({ side: DoubleSide, map: louverTex(), metalness: 0.4, roughness: 0.5 }),
    glassH: drumGlass,
    glass: winGlass,
    glassClere: clereGlass,
  });
  // Warm Purdue orange-red brick (photo 01, 07, 08)
  M.brickHagle = M.brickOrange.clone(); M.brickHagle.color.setHex(0xc88068);
  M.brickRelief = M.brickRed.clone(); M.brickRelief.color.setHex(0xa8604e);
  M.canopy.userData.campusProbe = true;

  const k = new Kit(M), A = 0.25;
  const WR_ALL = [[5.3, 8.2], [9.3, 12.1], [13.3, 15.8]]; // Levels 2, 3, 4
  const WR_ACOUSTIC = [[5.3, 8.2], [13.3, 15.8]]; // Levels 2 & 4 only (Level 3 is blind acoustic brick band!)

  // ================================================================
  // 1. BRICK & LIMESTONE FACADES (with Level-3 acoustic relief option)
  // ================================================================
  const brickFace = (f, groups, { store = [], doors = [], acousticL3 = false, glassSlot = null } = {}) => {
    const holes = [], wins = [], piers = [];
    const rows = acousticL3 ? WR_ACOUSTIC : WR_ALL;
    for (const [c, n, w = 0.92] of groups) {
      const gap = 0.32, tw = n * w + (n - 1) * gap;
      for (let i = 0; i < n; i++) {
        const s0 = c - tw / 2 + i * (w + gap);
        for (const [y0, y1] of rows) {
          holes.push([s0, y0, s0 + w, y1]);
          wins.push([s0, y0, s0 + w, y1, w > 1.1 ? 2 : 1, 0]);
        }
      }
    }
    for (const [s0, s1] of store) {
      holes.push([s0, 0.55, s1, 4.05]);
      wins.push([s0, 0.55, s1, 4.05, Math.max(2, Math.round((s1 - s0) / 1.15)), 1, true]);
      piers.push(s0, s1);
    }
    for (const [s0, s1] of doors) holes.push([s0, 0, s1, 2.35]);
    if (glassSlot) holes.push([glassSlot[0], 0.35, glassSlot[1], TOP - 0.65]);

    k.wall('lime', f, 0, 4.55, A, holes);
    k.wall('brickHagle', f, 4.55, TOP - 1.1, BK, holes);

    // Level-3 acoustic relief brick bands on blind rehearsal facades (photo 08!)
    if (acousticL3) {
      k.slab('brickRelief', f, 0, 8.75, f.L, 9.05, 0, 0.08, BK); // soldier course lower band
      k.slab('brickRelief', f, 0, 12.15, f.L, 12.45, 0, 0.08, BK); // soldier course upper band
      // Recessed/stepped acoustic brick pilaster panels across Level 3
      for (let s = 1.8; s < f.L - 1.8; s += 4.2) {
        if (glassSlot && s > glassSlot[0] - 1.0 && s < glassSlot[1] + 1.0) continue;
        k.slab('brickRelief', f, s - 0.22, 9.05, s + 0.22, 12.15, 0, 0.06, BK);
      }
    }

    for (const w of wins) {
      if (w[6]) {
        k.win(f, w[0], w[1], w[2], w[3], { dep: 0.28, cols: w[4], rowsAt: [w[3] - 0.72], frame: 'mull', sill: null, rev: 'lime', glass: 'glassH' });
      } else {
        k.win(f, w[0], w[1], w[2], w[3], { dep: 0.26, cols: w[4], rowsAt: [w[1] + 0.55, w[3] - 0.55], frame: 'mull', sill: 'lime', sillH: 0.14, sillO: 0.09, lintel: 'brickRelief', lintH: 0.24, rev: 'lime', glass: 'glass' });
      }
    }
    for (const [s0, s1] of doors) {
      // Flush painted light-grey hollow-metal double service doors (photo 08)
      k.quad(k.b('serviceDoor'), f, s0, 0.02, s1, 2.35, -0.14);
      k.slab('mull', f, (s0 + s1) / 2 - 0.03, 0.02, (s0 + s1) / 2 + 0.03, 2.35, -0.15, -0.09);
      k.slab('lime', f, s0 - 0.1, 2.35, s1 + 0.1, 2.55, 0, 0.05);
    }
    if (glassSlot) {
      // Full-height East glazed stair/corridor vertical slot (photo 08)
      k.win(f, glassSlot[0], 0.35, glassSlot[1], TOP - 0.65, { dep: 0.24, cols: 2, rows: 7, frame: 'mull', sill: null, rev: 'lime', glass: 'glassH' });
    }

    // Dark grey granite plinth, limestone water table, rusticated belt courses & cornice cap
    k.slab('base', f, -0.03, 0, f.L + 0.03, 0.42, 0, 0.11, 1);
    k.slab('lime', f, -0.03, 0.42, f.L + 0.03, 0.62, 0, 0.13, A);
    for (const s of piers) k.slab('lime', f, s - 0.28, 0.62, s + 0.28, 4.35, 0, 0.09, A);
    k.slab('lime', f, -0.05, 4.35, f.L + 0.05, 4.85, 0, 0.18, A); // heavy ground-storey belt course
    k.slab('lime', f, -0.04, 12.60, f.L + 0.04, 13.05, 0, 0.12, A); // Level-4 sill band
    k.slab('lime', f, -0.05, TOP - 1.15, f.L + 0.05, TOP - 0.25, -0.3, 0.26, A); // tall limestone frieze
    k.slab('lime', f, -0.08, TOP - 0.25, f.L + 0.08, TOP, -0.3, 0.36, A); // cornice coping
  };

  // North 3rd St brick wing (photo 01: 4 window groups: corner + 2-2-2 rhythm + 5-lite ground storefront!)
  const NW = k.face([-405.9, 12.86], [-384.6, 13.2], RING);
  brickFace(NW, [[2.3, 2, 1.18], [7.2, 3, 0.86], [12.4, 3, 0.86], [17.8, 2, 0.92]], { store: [[6.2, 13.2]] });
  // Small bronze donor/instrument relief plaques on limestone pedestals flanking north storefront (photo 01 & 03)
  for (const s of [5.4, 14.0]) {
    const p = NW.P(s, 0, 0.62);
    k.box('lime', p[0] - 0.28, 0.03, p[2] - 0.22, p[0] + 0.28, 1.08, p[2] + 0.22);
    k.box('bronze', p[0] - 0.24, 1.08, p[2] - 0.18, p[0] + 0.24, 1.56, p[2] + 0.18);
  }

  // East face: Level-3 acoustic relief brick band + East full-height vertical glazed stair slot (photo 08)
  const E = k.face([-384.6, 13.2], [-385.0, 38.8], RING);
  brickFace(E, [[7.8, 2], [13.5, 2], [19.8, 2]], { acousticL3: true, glassSlot: [2.4, 4.4] });

  // South face: Level-3 acoustic relief brick band + grey double service doors + black louvered enclosure (photo 08)
  const S = k.face([-385.0, 38.8], [-420.4, 38.2], RING);
  brickFace(S, [[4.2, 2], [10.4, 2], [16.5, 3], [22.8, 2], [29.4, 2]], { acousticL3: true, doors: [[5.6, 7.6]] });
  // Black horizontal-louvered trash/mechanical enclosure + bollards against South limestone base (photo 08)
  {
    const ea = S.P(9.0, 0, 0.05), eb = S.P(14.5, 0, 0.05), ec = S.P(14.5, 0, 2.45), ed = S.P(9.0, 0, 2.45);
    const enc = [[ea[0], ea[2]], [eb[0], eb[2]], [ec[0], ec[2]], [ed[0], ed[2]]];
    for (let i = 0; i < 4; i++) {
      const ef = k.face(enc[i], enc[(i + 1) % 4], enc);
      k.wall('louver', ef, 0.04, 2.25, 0.5);
      k.slab('canopy', ef, 0, 2.22, ef.L, 2.34, -0.04, 0.04);
    }
    for (const s of [8.2, 15.2, 17.5]) { const bp = S.P(s, 0, 3.2); k.bollard(bp[0], bp[2], 0.92); }
  }

  // ================================================================
  // 2. WEST RUSSELL ST ELEVATION: REHEARSAL PAVILION + GIANT BANDS BANNER + LIMESTONE SEAL + TWIN CANOPIES (photo 07)
  // ================================================================
  // Drum west flank limestone return (z: 14.9..19.2) with 3-tier vertical window column
  const W1 = k.face([-419.2, 14.9], [-419.15, 19.2], RING);
  {
    const sc = W1.L * 0.45, hs = [[sc - 0.72, 0.55, sc + 0.72, 4.0], [sc - 0.72, 5.3, sc + 0.72, 8.2], [sc - 0.72, 9.3, sc + 0.72, 12.1]];
    k.wall('lime', W1, 0, 15.4, A, hs);
    for (const h of hs) k.win(W1, h[0], h[1], h[2], h[3], { dep: 0.25, cols: 2, rows: 2, frame: 'mull', sill: null, rev: 'lime', glass: 'glassH' });
    k.slab('lime', W1, -0.04, 15.0, W1.L + 0.04, 15.4, -0.25, 0.14, A);
  }

  // Central West Russell St Pavilion (z: 19.2..27.7) — NW glazed slot + canopy + blind brick rehearsal wall + banner + carved seal (photo 07)
  const W2 = k.face([-419.15, 19.2], [-419.1, 27.7], RING);
  {
    const sNorth = k.sAt(W2, -419.15, 19.2);
    const fromN = sNorth < 1 ? (d) => d : (d) => W2.L - d;
    const rngW = (d0, d1) => { const a = fromN(d0), b = fromN(d1); return [Math.min(a, b), Math.max(a, b)]; };
    const [sl0, sl1] = rngW(0.1, 1.75); // NW vertical glazed entry slot
    k.wall('lime', W2, 0, 4.55, A, [[sl0, 0, sl1, 4.55]]);
    k.wall('brickHagle', W2, 4.55, TOP - 0.25, BK, [[sl0, 4.55, sl1, TOP - 0.25]]);
    // NW full-height vertical glazed entry slot + dark charcoal cantilevered door canopy (photo 07)
    k.win(W2, sl0, 0.04, sl1, TOP - 0.4, { dep: 0.35, cols: 2, rows: 6, frame: 'mull', sill: null, rev: 'lime', glass: 'glassH' });
    k.slab('canopy', W2, sl0 - 0.35, 3.55, sl1 + 0.45, 4.10, -0.25, 1.65, 1);
    k.slab('soffit', W2, sl0 - 0.35, 3.52, sl1 + 0.45, 3.56, -0.25, 1.65, 1);

    // Continuous limestone water table, belt & cornice on rehearsal box
    const [b0, b1] = rngW(1.75, W2.L);
    k.slab('base', W2, b0, 0, b1, 0.42, 0, 0.11, 1);
    k.slab('lime', W2, b0, 4.35, b1, 4.85, 0, 0.18, A);
    k.slab('lime', W2, b0, 12.95, b1, 13.40, 0, 0.14, A);
    k.slab('lime', W2, b0, TOP - 0.45, b1, TOP, -0.3, 0.28, A);

    // Giant vertical Purdue Bands & Orchestras "TAKE YOUR NEXT SMALL STEP" banner mounted on blind brick wall (photo 07!)
    const bc = (b0 + b1) / 2;
    const bp = W2.P(bc, 8.95, 0.14);
    const bMesh = new Mesh(new PlaneGeometry(5.6, 6.2), new MeshStandardMaterial({ map: bandsBannerTex(), roughness: 0.72 }));
    bMesh.position.set(bp[0], bp[1], bp[2]);
    bMesh.rotation.y = Math.atan2(W2.n[0], W2.n[1]);
    k.extra.push(bMesh);
    // Banner frame rails top & bottom
    k.slab('canopy', W2, bc - 2.85, 12.05, bc + 2.85, 12.15, 0, 0.16);
    k.slab('canopy', W2, bc - 2.85, 5.75, bc + 2.85, 5.85, 0, 0.16);

    // Carved square Indiana limestone Purdue Bands relief crest in limestone ground base below banner (photo 07)
    k.slab('lime', W2, bc - 1.15, 1.55, bc + 1.15, 3.85, 0, 0.08, A);
    const sp = W2.P(bc, 2.70, 0.10);
    const sMesh = new Mesh(new PlaneGeometry(2.05, 2.05), new MeshStandardMaterial({ map: bandsSealTex(), roughness: 0.84 }));
    sMesh.position.set(sp[0], sp[1], sp[2]);
    sMesh.rotation.y = Math.atan2(W2.n[0], W2.n[1]);
    k.extra.push(sMesh);
  }

  // Jog return & SW Russell St bay (z: 27.7..38.2) — SW glazed entry slot + second canopy + acoustic L3 brick bay (photo 07!)
  const J = k.face([-420.3, 27.7], [-419.1, 27.7], RING);
  brickFace(J, [], { acousticL3: true });
  const W3 = k.face([-420.4, 38.2], [-420.3, 27.7], RING);
  {
    const sN = k.sAt(W3, -420.3, 27.7);
    const fromN = sN < 1 ? (d) => d : (d) => W3.L - d;
    const rng3 = (d0, d1) => { const a = fromN(d0), b = fromN(d1); return [Math.min(a, b), Math.max(a, b)]; };
    const [sl0, sl1] = rng3(0.3, 2.05); // SW second recessed vertical glazed entry slot
    const gc1 = fromN(4.8), gc2 = fromN(8.0);
    brickFace(W3, [[gc1, 2], [gc2, 2]], { acousticL3: true, glassSlot: [sl0, sl1] });
    // Second dark charcoal cantilevered door canopy over SW entry slot (photo 07!)
    k.slab('canopy', W3, sl0 - 0.35, 3.55, sl1 + 0.45, 4.10, -0.25, 1.65, 1);
    k.slab('soffit', W3, sl0 - 0.35, 3.52, sl1 + 0.45, 3.56, -0.25, 1.65, 1);
  }

  // ================================================================
  // 3. NORTH GLAZED ENTRY STRIP + "HAGLE HALL" ENTRANCE CANOPY (photo 01 & 03)
  // ================================================================
  const CS = k.face([-410.1, 12.8], [-405.9, 12.86], RING);
  {
    const yT = 17.6;
    k.quad(k.b('glassH'), CS, 0, 0.04, CS.L, yT, -0.25);
    for (let i = 0; i <= 3; i++) {
      const s = (CS.L * i) / 3;
      k.slab('mull', CS, s - 0.06, 0, s + 0.06, yT, -0.30, -0.04);
    }
    for (const y of [2.4, 3.7, 4.8, 6.8, 8.8, 10.8, 12.8, 14.8, yT - 0.08]) {
      k.slab('mull', CS, 0, y - 0.055, CS.L, y + 0.055, -0.30, -0.06);
    }
    // Double dark charcoal glazed entrance doors centered in strip
    const dm = CS.L / 2;
    k.slab('canopy', CS, dm - 1.0, 0.02, dm - 0.90, 2.35, -0.28, -0.02);
    k.slab('canopy', CS, dm + 0.90, 0.02, dm + 1.0, 2.35, -0.28, -0.02);
    k.slab('canopy', CS, dm - 0.04, 0.02, dm + 0.04, 2.35, -0.28, -0.02);
    // Cantilevered dark charcoal "HAGLE HALL" entrance canopy (y: 3.65..4.20 m) + raised white letters above front edge!
    k.slab('canopy', CS, -0.35, 3.68, CS.L + 0.85, 4.22, -0.30, 2.15, 1);
    k.slab('soffit', CS, -0.35, 3.64, CS.L + 0.85, 3.68, -0.30, 2.15, 1);
    const p = CS.P(CS.L / 2 + 0.25, 4.52, 2.02);
    k.sign('HAGLE HALL', {
      x: p[0], y: p[1], z: p[2], n: CS.n, w: 4.5,
      opts: { font: 'bold 112px "Trajan Pro", "Times New Roman", serif', color: '#f4f3ee', spacing: 24, h: 142 },
    });
  }

  // ================================================================
  // 4. NW CURVED 6x6 GLAZED LIMESTONE DRUM + CLERESTORY + SOARING PROW CANOPY (photo 01 & 02)
  // ================================================================
  const a0 = Math.PI, a1 = (334 / 180) * Math.PI, NS = 30, DT = 15.2;
  const gStart = 204, gEnd = 294; // 90 deg curved 6-column curtain wall arc (15 deg per column = 6 columns!)
  for (let i = 0; i < NS; i++) {
    const t0 = a0 + ((a1 - a0) * i) / NS, t1 = a0 + ((a1 - a0) * (i + 1)) / NS;
    const tm = (t0 + t1) / 2, deg = (tm * 180) / Math.PI;
    const p0 = [DC[0] + Math.cos(t0) * DR, DC[1] + Math.sin(t0) * DR];
    const p1 = [DC[0] + Math.cos(t1) * DR, DC[1] + Math.sin(t1) * DR];
    let f = k.face(p0, p1);
    if (f.n[0] * Math.cos(tm) + f.n[1] * Math.sin(tm) < 0) f = k.face(p1, p0);
    const L = f.L;

    if (deg > gStart && deg < gEnd) {
      // 3-storey curved 6x6 dark-mullioned curtain wall with parallax interior glow!
      k.wall('lime', f, 0, DT, A, [[0, 0.55, L, 13.45]]);
      k.quad(k.b('glassH'), f, 0, 0.55, L, 13.45, -0.14);
      // 6 vertical column mullions (every 15 deg across the 90 deg arc)
      const colPhase = (deg - gStart) / 15;
      if (Math.abs(colPhase - Math.round(colPhase)) < 0.22) {
        k.slab('mull', f, -0.045, 0.55, 0.045, 13.45, -0.18, 0.02);
      }
      // 6 horizontal lites (7 transoms from y = 0.55 to 13.45)
      for (let r = 0; r <= 6; r++) {
        const y = 0.55 + ((13.45 - 0.55) * r) / 6;
        const heavy = r === 0 || r === 2 || r === 4 || r === 6;
        k.slab('mull', f, 0, y - (heavy ? 0.07 : 0.04), L, y + (heavy ? 0.07 : 0.04), -0.18, heavy ? 0.01 : -0.02);
      }
    } else if ((deg > 184 && deg < 198) || (deg > 304 && deg < 324)) {
      // Flanking 3-tier vertical limestone-framed window slots
      const hs = [[0, 0.55, L, 4.1], [0, 5.2, L, 8.2], [0, 9.2, L, 12.1]];
      k.wall('lime', f, 0, DT, A, hs);
      for (const h of hs) {
        k.quad(k.b('glassH'), f, 0, h[1], L, h[3], -0.14);
        k.slab('mull', f, 0, h[1], L, h[1] + 0.07, -0.18, 0);
        k.slab('mull', f, 0, h[3] - 0.07, L, h[3], -0.18, 0);
      }
    } else {
      k.wall('lime', f, 0, DT, A);
    }
    k.slab('base', f, -0.01, 0, L + 0.01, 0.42, 0, 0.07, 1);
    k.slab('lime', f, -0.01, 13.45, L + 0.01, 13.72, 0, 0.06, A);
    k.slab('lime', f, -0.01, DT - 0.45, L + 0.01, DT, -0.3, 0.12, A);
  }
  k.cyl('roofFlat', DC[0], DC[1], DR - 0.2, DT - 0.5, DT - 0.49, 30, { a0, a1, top: true });

  // Recessed 4th-floor clerestory glass drum above the limestone parapet
  {
    const pts = k.cyl('glassClere', DC[0], DC[1], DR - 0.55, DT, 18.2, 20, { a0, a1, top: false });
    for (let i = 0; i < pts.length; i += 2) k.box('mull', pts[i][0] - 0.05, DT, pts[i][1] - 0.05, pts[i][0] + 0.05, 18.2, pts[i][1] + 0.05);
    k.box('glassClere', -418.9, DT, 14.9, -414.4, 18.2, 20.6);
  }

  // Sleek soaring asymmetrical prow-shaped dark charcoal cantilevered corner roof (photo 01 & 02!)
  {
    // Pitches steeply upward toward the NW prow apex (-420.5, 9.2 -> y = 19.8 m) from the north strip (-405.2, 12.6 -> y = 17.5 m)
    const prowY = (x, z) => {
      const fx = Math.min(1, Math.max(0, (-405.2 - x) / 15.6));
      const fz = Math.min(1, Math.max(0, (21.5 - z) / 12.3));
      return 17.2 + 2.75 * (0.62 * fx + 0.38 * fz);
    };
    const P5 = [
      [-420.8, 9.1],  // sharp NW cantilevered prow apex!
      [-405.2, 11.4], // NE corner over north glazed strip
      [-405.2, 20.8], // SE interior anchor
      [-419.5, 21.4], // SW west anchor
    ].map(([x, z]) => [x, prowY(x, z), z]);
    const top = k.b('canopy'), bot = k.b('soffit'), th = 0.72;
    top.q(P5[3], P5[2], P5[1], P5[0]);
    bot.q(
      [P5[0][0], P5[0][1] - th, P5[0][2]],
      [P5[1][0], P5[1][1] - th, P5[1][2]],
      [P5[2][0], P5[2][1] - th, P5[2][2]],
      [P5[3][0], P5[3][1] - th, P5[3][2]],
    );
    for (let i = 0; i < 4; i++) {
      const a = P5[i], b = P5[(i + 1) % 4];
      top.q(a, b, [b[0], b[1] - th, b[2]], [a[0], a[1] - th, a[2]]);
    }
    k.f('canopy').q(P5[3], P5[2], P5[1], P5[0]);
    // Recessed soffit downlights under the overhanging prow (photo 02)
    for (const [x, z] of [[-419.2, 10.6], [-416.8, 10.8], [-414.2, 11.2], [-411.4, 11.6], [-408.2, 12.0], [-418.8, 13.6], [-418.8, 16.8]]) {
      const y = prowY(x, z) - th - 0.02;
      k.box('lampGlass', x - 0.13, y - 0.02, z - 0.13, x + 0.13, y, z + 0.13);
    }
  }

  // ================================================================
  // 5. ROOF & SITE HARDSCAPE (Triangle Plaza, Fluted Planters, Bike Racks, Blue-Light Phones)
  // ================================================================
  k.flat('roofFlat', [[-419.0, 12.8], [-384.6, 13.2], [-385.0, 38.8], [-420.4, 38.2], [-420.3, 27.7], [-419.1, 27.7]], TOP - 0.55, 0.3);
  k.box('alum', -400, TOP - 0.55, 22, -392, TOP + 1.6, 30);
  k.box('alum', -412, TOP - 0.55, 27, -406, TOP + 1.1, 34);

  // Triangle-paver 3rd & Russell intersection + scored plaza walk (NO grass bleed!)
  k.flat('tri', [[-437.2, -6.2], [-423.8, -6.2], [-423.8, 8.6], [-437.2, 8.6]], 0.05, 0.25);
  k.flat('walk', [[-424.0, 8.6], [-384.0, 8.6], [-384.0, 12.9], [-410.1, 12.8], [-414.5, 10.1], [-419.2, 12.7], [-419.2, 38.4], [-424.0, 38.4]], 0.035, 0.25);
  // Clipped low shrubs strictly inside planting beds along North brick wing
  k.flat('mulch', [[-399.6, 11.2], [-386.2, 11.3], [-386.2, 13.0], [-399.6, 12.9]], 0.04, 0.3);
  k.flat('mulch', [[-404.6, 11.2], [-401.6, 11.2], [-401.6, 12.8], [-404.6, 12.8]], 0.04, 0.3);
  {
    const R = rng(3);
    for (let x = -399.0; x < -386.8; x += 0.95) {
      const z = 12.1 + (R() - 0.5) * 0.25, r = 0.42 + R() * 0.14, h = 0.48 + R() * 0.22;
      k.prism('shrub', [[x - r, z - r * 0.75], [x + r, z - r * 0.75], [x + r * 0.75, z + r * 0.75], [x - r * 0.75, z + r * 0.75]], 0.04, h, 1);
    }
  }
  // 3 white fluted cylindrical planters along NW curb (photo 04), SE & SW blue-light phones + bike racks (photo 07 & 08)
  for (const [x, z] of [[-422.6, 11.0], [-422.8, 17.5], [-423.0, 30.2]]) {
    k.cyl('white', x, z, 0.58, 0, 0.85, 16);
    k.cyl('white', x, z, 0.66, 0.85, 0.94, 16);
    k.cyl('shrub', x, z, 0.50, 0.94, 1.32, 10);
  }
  k.blueLightPhone(-421.8, 28.8); // West Russell St phone (photo 07)
  k.bikeRack(-421.8, 32.8, 0, 1, 5, 0.72); // SW bike racks (photo 07)
  k.blueLightPhone(-383.6, 39.8); // SE corner blue-light phone (photo 08)
  k.bikeRack(-383.4, 34.0, 0, 1, 5, 0.75); // East bike racks (photo 08)
  for (const [x, z] of [[-421.9, 9.4], [-391.5, 9.4], [-421.9, 23.8], [-421.9, 36.8]]) k.lamp(x, z, 4.6);

  // ================================================================
  // 6. FAR LOD
  // ================================================================
  k.prism('brickHagle', [[-419.0, 12.8], [-384.6, 13.2], [-385.0, 38.8], [-420.4, 38.2], [-420.3, 27.7], [-419.1, 27.7]], 0, TOP, BK, { far: true });
  k.cyl('lime', DC[0], DC[1], DR, 0, DT, 12, { a0, a1, far: true });
  k.cyl('glassH', DC[0], DC[1], DR + 0.03, 0.6, 13.4, 4, { a0: (204 / 180) * Math.PI, a1: (294 / 180) * Math.PI, top: false, far: true });
  {
    const B = k.f('lime');
    for (const f of [NW, E, S, W3, W2]) B.q(f.P(0, 0, 0.03), f.P(f.L, 0, 0.03), f.P(f.L, 4.55, 0.03), f.P(0, 4.55, 0.03));
    k.f('glassH').q(CS.P(0, 0, 0.03), CS.P(CS.L, 0, 0.03), CS.P(CS.L, 17.6, 0.03), CS.P(0, 17.6, 0.03));
  }

  const { group, tris, trisFar, draws, drawsFar } = k.finish(ID, [-402, 25]);
  return { id: ID, replaces: ['way/960201468'], group, solids: [RING], clear: [RING], stats: { tris, trisFar, draws, drawsFar }, update() {} };
}
