// Slayter Center of Performing Arts (1965, Joseph Baker & Associates) — v2 Upgrade:
// - Clean terrainAware integration at the foot of the real USGS 3DEP LiDAR Slayter Hill amphitheater bowl ((-721, -510))
// - 23 slender twin-wave white acoustic steles in front of dark bronze-brown horizontal-slatted baffle wall
// - 5 walkable dark-nosed concrete stage steps ascending from orchestra apron onto stage deck
// - Cor-Ten weathered steel tripod box-girders on battered concrete pin-buttress footings + 48 radial suspension cables
// - Sleeker beveled hexagonal acoustic canopy with faceted dish soffit & recessed warm stage downlights
// - SE rear random-rubble fieldstone dressing-room bunker (h = 3.5 m) tucked into the hillside with recessed slate-blue steel double & single doors, bronze plaque & bench.
import { Color, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { Buf, fillPoly, inPoly, rng, std, tex } from './lib/common.js';
import { beam, box8, cnv, ct, cylY, drawCount, face, fband, fq, lathe, lines, lodSwitch, nrm, obox, prism, triN, wallHoles } from './lib/g6-north-kit.js';

const C = [-721, -510];
const S = nrm([0.79, 0, -0.61]), F = nrm([-0.61, 0, -0.79]);
const W = (a, b) => [C[0] + a * S[0] + b * F[0], C[1] + a * S[2] + b * F[2]];
const P = (a, b, y) => { const w = W(a, b); return [w[0], y, w[1]]; };
const dirW = (da, db) => { const x = da * S[0] + db * F[0], z = da * S[2] + db * F[2]; return Math.atan2(z, x); };
const QUAD = [[-747, -507.4], [-706.3, -534.2], [-696.2, -501.4], [-722.9, -486.2]];
const loc = ([x, z]) => { const dx = x - C[0], dz = z - C[1]; return [dx * S[0] + dz * S[2], dx * F[0] + dz * F[2]]; };
const QL = QUAD.map(loc);
const PLAT = 1.15, DECK = 1.28, BUNKER_H = 3.45;
const bF = (a) => QL[0][1] + ((a - QL[0][0]) / (QL[1][0] - QL[0][0])) * (QL[1][1] - QL[0][1]);
const NA = 11.0;
const DF = 3.5, STEP_RUN = 1.8;

function baffleTex() {
  // Dark bronze-brown horizontal-paneled acoustic baffle wall behind the white steles (photo 02)
  const [c, g] = cnv(256, 256);
  g.fillStyle = '#4e3120'; g.fillRect(0, 0, 256, 256);
  const R = rng(5);
  for (let y = 0; y < 256; y += 16) {
    g.fillStyle = y % 32 ? '#613c26' : '#4a2d1c';
    g.fillRect(0, y, 256, 13);
    g.fillStyle = '#24140c';
    g.fillRect(0, y + 13, 256, 3);
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(210,120,60,${0.04 + R() * 0.06})`;
    g.fillRect(R() * 256, R() * 256, 30 + R() * 60, 12);
  }
  return ct(c);
}

function slateDoorAtlasTex() {
  // Left half [0..0.5]: double door; right half [0.5..1]: single door (1 draw instead of 2)
  const [c, g] = cnv(512, 256);
  const paintDoor = (ox, isDouble) => {
    g.save();
    g.translate(ox, 0);
    g.fillStyle = '#6d7e8d'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#3f4c57'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 246);
    if (isDouble) {
      g.fillStyle = '#3a4650'; g.fillRect(124, 6, 8, 244);
      g.fillStyle = '#b4bcc2';
      g.fillRect(96, 126, 20, 8); g.fillRect(140, 126, 20, 8);
      g.strokeStyle = '#536270'; g.lineWidth = 4;
      g.strokeRect(20, 22, 92, 92); g.strokeRect(144, 22, 92, 92);
      g.strokeRect(20, 140, 92, 96); g.strokeRect(144, 140, 92, 96);
    } else {
      g.fillStyle = '#b4bcc2'; g.fillRect(198, 126, 24, 8);
      g.strokeStyle = '#536270'; g.lineWidth = 4;
      g.strokeRect(26, 22, 204, 92); g.strokeRect(26, 140, 204, 96);
    }
    g.restore();
  };
  paintDoor(0, true);
  paintDoor(256, false);
  return ct(c);
}

function bronzePlaqueTex() {
  const [c, g] = cnv(256, 160);
  g.fillStyle = '#4a3a28'; g.fillRect(0, 0, 256, 160);
  g.strokeStyle = '#b89b6a'; g.lineWidth = 8; g.strokeRect(8, 8, 240, 144);
  g.fillStyle = '#d8be8e'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 26px Georgia, serif'; g.fillText('SLAYTER CENTER', 128, 56);
  g.font = 'bold 18px Georgia, serif'; g.fillText('OF PERFORMING ARTS', 128, 92);
  g.font = '15px Georgia, serif'; g.fillText('DEDICATED 1965', 128, 124);
  return ct(c);
}

export async function build(G = {}, zone = {}) {
  void zone;
  const T = G.terrain || null;
  const baseY = T ? T.footprintBaseY(QUAD) : 0;
  // Flatten ONLY the stage/bunker footprint with a tight 2.5 m blend so the real LiDAR Slayter Hill bowl NW stays intact!
  if (T && T.flattenPoly) T.flattenPoly(QUAD, baseY, 2.5);

  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const fs = tex('hifi/slayter/fieldstone.jpg'), fsn = tex('hifi/slayter/fieldstone_n.jpg', { srgb: false });
  const M = {
    stone: std({ map: fs, normalMap: fsn, color: 0xffffff, emissive: 0x262624, roughness: 0.94 }),
    cap: std({ color: 0xe0dcd2, roughness: 0.84 }),
    grass: std({ map: tex('walk/grass-albedo.jpg'), color: 0xdce8a6, roughness: 1, ...POFF }),
    conc: std({ color: 0xb0aea7, roughness: 0.9 }),
    deck: std({ color: 0x918c85, roughness: 0.85 }),
    dark: std({ color: 0x2f3034, roughness: 0.78 }),
    corten: std({ color: 0x6b432b, roughness: 0.72, metalness: 0.28 }),
    fascia: std({ color: 0xe6e4de, roughness: 0.58, emissive: 0x22221e }),
    roofTop: std({ color: 0x7a766f, roughness: 0.82 }),
    dish: std({ color: 0xeeebe3, roughness: 0.72, emissive: 0x5c5952 }),
    light: new MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff0c4, emissiveIntensity: 1.8, side: DoubleSide }),
    stele: std({ color: 0xf5f3ed, roughness: 0.52, emissive: 0x242422 }),
    baffle: std({ map: baffleTex(), roughness: 0.82, metalness: 0.15 }),
    iron: std({ color: 0x18191b, roughness: 0.45, metalness: 0.65 }),
    foot: std({ color: 0x5c5d61, roughness: 0.84 }),
    doorAtlas: std({ map: slateDoorAtlasTex(), roughness: 0.48, metalness: 0.35 }),
    reveal: std({ color: 0x8e8a80, roughness: 0.92 }),
    plaque: std({ map: bronzePlaqueTex(), roughness: 0.5, metalness: 0.55 }),
    wood: std({ color: 0x7b5636, roughness: 0.78 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const near = new Group(), far = new Group();
  near.name = 'slayter-near'; far.name = 'slayter-far';

  // ---------- 1. Fieldstone Terrace Platform & SE Rear Dressing-Room Bunker (tucked into hillside down to y = -1.8 m) ----------
  const nl = [-NA, bF(-NA)], nr = [NA, bF(NA)];
  const ringL = [QL[0], nl, [-NA, DF], [NA, DF], nr, QL[1], QL[2], QL[3]];
  const ringW = ringL.map(([a, b]) => W(a, b));
  fillPoly(B.grass, ringW, PLAT + 0.01, 0.22);

  const wallSeg = (p0, p1, y0, y1, rail) => {
    const A0 = P(...p0, 0), A1 = P(...p1, 0), L = Math.hypot(A1[0] - A0[0], A1[2] - A0[2]);
    B.stone.q([A0[0], y0, A0[2]], [A1[0], y0, A1[2]], [A1[0], y1, A1[2]], [A0[0], y1, A0[2]], 1, 1, [[0, y0 / 1.6], [L / 1.6, y0 / 1.6], [L / 1.6, y1 / 1.6], [0, y1 / 1.6]]);
    const u = [(A1[0] - A0[0]) / L, (A1[2] - A0[2]) / L];
    obox(B.cap, [(A0[0] + A1[0]) / 2, (A0[2] + A1[2]) / 2], u, L / 2 + 0.14, 0.26, y1, y1 + 0.14);
    if (rail) {
      const n = Math.max(1, Math.round(L / 1.8));
      for (let i = 0; i <= n; i++) {
        const x = A0[0] + (A1[0] - A0[0]) * (i / n), z = A0[2] + (A1[2] - A0[2]) * (i / n);
        beam(B.iron, [x, y1 + 0.14, z], [x, y1 + 1.1, z], 0.05);
      }
      beam(B.iron, [A0[0], y1 + 1.1, A0[2]], [A1[0], y1 + 1.1, A1[2]], 0.06);
      beam(B.iron, [A0[0], y1 + 0.64, A0[2]], [A1[0], y1 + 0.64, A1[2]], 0.035);
    }
  };
  wallSeg(QL[0], nl, -1.6, PLAT, true);
  wallSeg(nr, QL[1], -1.6, PLAT, true);
  wallSeg(QL[1], QL[2], -1.8, PLAT, true);
  wallSeg(QL[3], QL[0], -1.8, PLAT, true);
  wallSeg(nl, [-NA, DF], 0.12, PLAT, true);
  wallSeg([NA, DF], nr, 0.12, PLAT, true);

  // SE Rear Random-Rubble Fieldstone Dressing-Room Bunker (QL[2] -> QL[3], facing SE toward Jischke Dr, photo 06!)
  {
    const seA = W(...QL[2]), seB = W(...QL[3]);
    const Fse = face(seA, seB, C), L = Fse.L;
    // Bunker mass behind the stage (depth 7.5 m tucked into rear half of platform, top y = BUNKER_H = 3.45 m)
    const bDepth = 7.2;
    const bRing = [
      seA, seB,
      [seB[0] - Fse.n[0] * bDepth, seB[1] - Fse.n[1] * bDepth],
      [seA[0] - Fse.n[0] * bDepth, seA[1] - Fse.n[1] * bDepth],
    ];
    // Cut recessed center double slate-blue steel loading door + 2 flanking single dressing-room doors!
    const mid = L * 0.5;
    const dblHole = { s0: mid - 1.0, s1: mid + 1.0, h0: 0.05, h1: 2.3, d: 0.55, frame: 0.12, sill: false };
    const sglHoles = [
      { s0: mid - 6.6, s1: mid - 5.62, h0: 0.05, h1: 2.2, d: 0.48, frame: 0.1, sill: false },
      { s0: mid + 5.62, s1: mid + 6.6, h0: 0.05, h1: 2.2, d: 0.48, frame: 0.1, sill: false },
    ];
    // Draw fieldstone SE bunker facade with recessed openings (frame only; door panels mapped into doorAtlas)
    wallHoles({ wall: B.stone, reveal: B.reveal, glass: B.doorAtlas, stone: B.cap, void: B.reveal }, Fse, 0, L, -1.8, BUNKER_H, [{ ...dblHole, glass: false }], { k: 1 / 1.6 });
    fq(B.doorAtlas, Fse, dblHole.s0, dblHole.s1, dblHole.h0, dblHole.h1, -dblHole.d + 0.03, 1, [[0, 0], [0.5, 0], [0.5, 1], [0, 1]]);
    // Overlay single slate-blue steel dressing-room doors cleanly inside their reveals
    for (const sh of sglHoles) {
      B.reveal.q(Fse.P(sh.s0, sh.h0, 0), Fse.P(sh.s0, sh.h0, -sh.d), Fse.P(sh.s0, sh.h1, -sh.d), Fse.P(sh.s0, sh.h1, 0), 2, 2);
      B.reveal.q(Fse.P(sh.s1, sh.h0, -sh.d), Fse.P(sh.s1, sh.h0, 0), Fse.P(sh.s1, sh.h1, 0), Fse.P(sh.s1, sh.h1, -sh.d), 2, 2);
      B.reveal.q(Fse.P(sh.s1, sh.h1, 0), Fse.P(sh.s0, sh.h1, 0), Fse.P(sh.s0, sh.h1, -sh.d), Fse.P(sh.s1, sh.h1, -sh.d), 2, 2);
      fq(B.doorAtlas, Fse, sh.s0, sh.s1, sh.h0, sh.h1, -sh.d + 0.03, 1, [[0.5, 0], [1, 0], [1, 1], [0.5, 1]]);
      fband(B.cap, Fse, sh.s0 - 0.1, sh.s1 + 0.1, sh.h1, sh.h1 + 0.14, 0, 0.08, 1);
    }
    // Limestone coping slab + black pipe safety rail along bunker roof edge
    fband(B.cap, Fse, -0.1, L + 0.1, BUNKER_H, BUNKER_H + 0.18, -0.25, 0.22, 1);
    // Side & back walls of rear bunker + grass/roof top
    const FsideA = face(bRing[3], bRing[0], bRing[1]);
    const FsideB = face(bRing[1], bRing[2], bRing[0]);
    const Fback = face(bRing[2], bRing[3], bRing[0]);
    for (const Fb of [FsideA, FsideB, Fback]) {
      fq(B.stone, Fb, 0, Fb.L, -1.8, BUNKER_H, 0, 1 / 1.6);
      fband(B.cap, Fb, 0, Fb.L, BUNKER_H, BUNKER_H + 0.18, -0.2, 0.18, 1);
    }
    fillPoly(B.roofTop, bRing, BUNKER_H + 0.02, 0.25);
    // Bronze dedication plaque & slatted wooden bench tucked against the SE fieldstone wall (photo 06)
    fq(B.plaque, Fse, mid + 2.0, mid + 3.1, 1.5, 2.2, 0.06, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const bp = Fse.P(mid + 3.1, 0, 0.65);
    obox(B.wood, [bp[0], bp[2]], [Fse.du, Fse.dv], 1.1, 0.26, 0.44, 0.5, 1, true);
    obox(B.wood, [bp[0] - Fse.n[0] * 0.22, bp[2] - Fse.n[1] * 0.22], [Fse.du, Fse.dv], 1.1, 0.05, 0.52, 0.88);
    for (const sOff of [-0.85, 0.85]) {
      const lp = Fse.P(mid + 3.1 + sOff, 0, 0.65);
      obox(B.iron, [lp[0], lp[2]], [Fse.du, Fse.dv], 0.05, 0.26, 0, 0.44);
    }
    // Concrete service walk along SE bunker doors
    const walkRing = [Fse.P(-1, 0, 0.05), Fse.P(L + 1, 0, 0.05), Fse.P(L + 1, 0, 2.6), Fse.P(-1, 0, 2.6)].map((p) => [p[0], p[2]]);
    prism(B.conc, walkRing, -0.3, 0.05, 0.5);
  }

  // ---------- 2. Concrete Orchestra Apron, 5 Walkable Dark-Nosed Stage Steps & Stage Deck ----------
  const apron = [[-NA, DF + STEP_RUN], [NA, DF + STEP_RUN], nr, nl].map(([a, b]) => W(a, b));
  prism(B.conc, apron, -0.4, 0.14, 0.5);

  const solids = [];
  const boxes = [];
  const addSolid = (poly, y0, y1, opts = {}) => solids.push({ poly, baseY: baseY + y0, topY: baseY + y1, surface: opts.surface || 'concrete', noNav: !!opts.noNav, noProxy: !!opts.noProxy });

  // 5 broad dark-nosed concrete stage steps (each 0.228 m rise -> smooth walk-up onto stage deck!)
  const NSTEPS = 5;
  for (let i = 0; i < NSTEPS; i++) {
    const b0 = DF + STEP_RUN - (i + 1) * (STEP_RUN / NSTEPS);
    const b1 = DF + STEP_RUN - i * (STEP_RUN / NSTEPS);
    const yTop = 0.14 + ((i + 1) / NSTEPS) * (DECK - 0.14);
    const stepPoly = [[-NA, b0], [NA, b0], [NA, b1], [-NA, b1]].map(([a, b]) => W(a, b));
    prism(B.deck, stepPoly, 0, yTop, 0.5);
    B.dark.q(P(-NA, b1 + 0.015, yTop - 0.07), P(NA, b1 + 0.015, yTop - 0.07), P(NA, b1 + 0.015, yTop), P(-NA, b1 + 0.015, yTop), 1, 1);
    addSolid(stepPoly, 0, yTop, { noNav: true, noProxy: true });
  }

  // Stage deck: straight front, curved back following the 23 steles
  const SC = [0, 4], SR = 14.2, TH = (62 * Math.PI) / 180;
  const deckL = [[-13.4, DF]];
  for (let i = 0; i <= 20; i++) {
    const t = -TH - 0.05 + ((2 * TH + 0.1) * i) / 20;
    deckL.push([SC[0] + (SR + 1.2) * Math.sin(t), SC[1] - (SR + 1.2) * Math.cos(t)]);
  }
  deckL.push([13.4, DF]);
  const deckW = deckL.map(([a, b]) => W(a, b));
  fillPoly(B.deck, deckW, DECK, 0.5);
  addSolid(deckW, 0, DECK, { noNav: true, noProxy: true });
  for (let i = 0; i < deckW.length; i++) {
    const p = deckW[i], q = deckW[(i + 1) % deckW.length];
    B.dark.q([p[0], 0.5, p[1]], [q[0], 0.5, q[1]], [q[0], DECK, q[1]], [p[0], DECK, p[1]], 1, 1);
  }

  // ---------- 3. 23 Twin-Wave Slender White Acoustic Steles + Dark Bronze-Brown Slatted Baffle Wall (photo 01, 02) ----------
  const NST = 23;
  for (let i = 0; i < NST; i++) {
    const u = i / (NST - 1); // 0..1 across the arc
    const t = -TH + 2 * TH * u;
    const a = SC[0] + SR * Math.sin(t), b = SC[1] - SR * Math.cos(t), w = W(a, b);
    // Authentic symmetric twin-peaked "M" / organ-pipe wave (dips gracefully in center ~5.3 m, peaks at outer thirds ~8.8 m)
    const sym = Math.abs(u * 2 - 1); // 0 center -> 1 ends
    const twinWave = Math.sin(sym * Math.PI * 0.85) * 2.6 + (1 - sym) * 0.35;
    const alt = (i % 2 === 0 ? 0.38 : -0.32);
    const h = 5.45 + twinWave + alt;
    const ang = dirW(Math.cos(t), Math.sin(t));
    lathe(B.stele, w[0], w[1], [
      [1.0, DECK],
      [0.92, DECK + h * 0.45],
      [0.74, DECK + h - 1.15],
      [0.58, DECK + h - 0.55],
      [0.34, DECK + h - 0.18],
      [0, DECK + h],
    ], 12, { sx: 0.46, sz: 0.18, ang });
  }
  // Curved dark bronze-brown horizontal-slatted acoustic baffle wall behind the steles
  for (let i = 0; i < 28; i++) {
    const t0 = -TH - 0.03 + ((2 * TH + 0.06) * i) / 28, t1 = -TH - 0.03 + ((2 * TH + 0.06) * (i + 1)) / 28, r = SR + 0.48;
    const p0 = [SC[0] + r * Math.sin(t0), SC[1] - r * Math.cos(t0)], p1 = [SC[0] + r * Math.sin(t1), SC[1] - r * Math.cos(t1)];
    B.baffle.q(P(...p0, DECK + 0.3), P(...p1, DECK + 0.3), P(...p1, DECK + 4.65), P(...p0, DECK + 4.65), 1, 1, [[0, 0], [1, 0], [1, 2.4], [0, 2.4]]);
  }

  // ---------- 4. Cor-Ten Steel Tripod Cable Buttresses, Pin Footings & Spire (photo 02, 03) ----------
  const APEX = 24.4, feet = [[-17.9, 6.7], [17.9, 6.7], [0, -13.4]], ap = P(0, 0, APEX);
  for (let fi = 0; fi < feet.length; fi++) {
    const [fa, fb] = feet[fi];
    const L = Math.hypot(fa, fb), da = -fa / L, db = -fb / L;
    const base = fi === 2 ? BUNKER_H : PLAT;
    const top = 1.85;
    const f = (s, t, y) => P(fa + da * s - db * t, fb + db * s + da * t, y);
    // Battered cast-concrete pin-jointed buttress pedestal
    box8(B.foot,
      [f(-1.7, -0.82, base - 0.4), f(1.4, -0.82, base - 0.4), f(1.4, 0.82, base - 0.4), f(-1.7, 0.82, base - 0.4)],
      [f(-1.6, -0.58, base + 0.55), f(0.95, -0.58, base + top), f(0.95, 0.58, base + top), f(-1.6, 0.58, base + 0.55)],
    );
    // Steel pin hinge bracket on top of concrete pedestal
    const p0 = P(fa + da * 0.2, fb + db * 0.2, base + top - 0.15);
    obox(B.iron, [p0[0], p0[2]], [S[0], S[2]], 0.45, 0.45, base + top - 0.35, base + top + 0.25);
    // Tapered Cor-Ten steel box-girder leg (two-segment tapered profile for crisp architectural silhouette)
    const midP = [(p0[0] + ap[0]) * 0.5, (p0[1] + APEX - 0.5) * 0.5, (p0[2] + ap[2]) * 0.5];
    beam(B.corten, p0, midP, 0.54, 0.86);
    beam(B.corten, midP, [ap[0], APEX - 0.55, ap[2]], 0.42, 0.66);
  }
  cylY(B.corten, ap[0], ap[2], 0.46, APEX - 1.15, APEX + 0.3, 12);
  obox(B.corten, [ap[0], ap[2]], [S[0], S[2]], 0.78, 0.78, APEX + 0.3, APEX + 0.52, 1, true);
  cylY(B.iron, ap[0], ap[2], 0.08, APEX + 0.52, APEX + 3.85, 8, 0.015);
  const COL = 21.6;
  lathe(B.cap, ap[0], ap[2], [[0.34, COL - 0.65], [0.68, COL - 0.15], [0.68, COL + 0.18], [0.32, COL + 0.52]], 16);

  // ---------- 5. Sleeker Beveled Hexagonal Acoustic Canopy, Faceted Dish Soffit & 48 Suspension Cables ----------
  const RC = [0, 0.3], TOP = 12.5, FB = 11.45, LOW = 10.55;
  const hexL = [[12.7, 8.5], [11.5, 9.9], [-11.5, 9.9], [-12.7, 8.5], [-6.6, -10.9], [6.6, -10.9]];
  const hexW = hexL.map(([a, b]) => W(a, b));
  prism(B.roofTop, hexW, TOP - 0.06, TOP, 0.25);
  for (let i = 0; i < 6; i++) {
    const p = hexW[i], q = hexW[(i + 1) % 6];
    B.fascia.q([p[0], FB, p[1]], [q[0], FB, q[1]], [q[0], TOP + 0.06, q[1]], [p[0], TOP + 0.06, p[1]], 1, 1);
  }
  const SUB = 5, perim = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < SUB; j++) {
    const p = hexL[i], q = hexL[(i + 1) % 6], s = j / SUB;
    perim.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]);
  }
  const TS = [1, 0.85, 0.68, 0.5, 0.32, 0.15, 0], yOf = (t) => FB - 0.02 - (FB - LOW) * (1 - t * t);
  const ptA = (k, t) => { const [a, b] = perim[k % perim.length]; return [RC[0] + (a - RC[0]) * t, RC[1] + (b - RC[1]) * t]; };
  const nOf = (k, t) => {
    const [a, b] = perim[k % perim.length], ra = a - RC[0], rb = b - RC[1], rl = Math.hypot(ra, rb) || 1;
    const sl = (2 * (FB - LOW) * t) / rl, d = W(RC[0] + ra / rl, RC[1] + rb / rl), c0 = W(...RC);
    return nrm([(d[0] - c0[0]) * sl, -1, (d[1] - c0[1]) * sl]);
  };
  for (let r = 0; r + 1 < TS.length; r++) for (let k = 0; k < perim.length; k++) {
    const t0 = TS[r], t1 = TS[r + 1];
    const A = P(...ptA(k, t0), yOf(t0)), Bq = P(...ptA(k + 1, t0), yOf(t0)), Cq = P(...ptA(k + 1, t1), yOf(t1)), D = P(...ptA(k, t1), yOf(t1));
    triN(B.dish, A, Bq, Cq, nOf(k, t0), nOf(k + 1, t0), nOf(k + 1, t1), [0, 0], [1, 0], [1, 1]);
    if (t1 > 0) triN(B.dish, A, Cq, D, nOf(k, t0), nOf(k + 1, t1), nOf(k, t1), [0, 0], [1, 1], [0, 1]);
  }
  for (const [t, n] of [[0.9, 30], [0.62, 18], [0.36, 10]]) {
    for (let i = 0; i < n; i++) {
      const kk = (i / n) * perim.length, k = Math.floor(kk), f = kk - k;
      const a0 = ptA(k, t), a1 = ptA(k + 1, t), a = a0[0] + (a1[0] - a0[0]) * f, b = a0[1] + (a1[1] - a0[1]) * f;
      const y = yOf(t) - 0.03, w = W(a, b);
      B.light.q([w[0] - 0.14, y, w[1] - 0.14], [w[0] + 0.14, y, w[1] - 0.14], [w[0] + 0.14, y, w[1] + 0.14], [w[0] - 0.14, y, w[1] + 0.14], 1, 1);
    }
  }
  // 48 radial stainless tension cables fanning from collar to canopy perimeter + upper radial ribs
  const cab = [];
  for (let i = 0; i < 48; i++) {
    const kk = (i / 48) * perim.length, k = Math.floor(kk), f = kk - k;
    const a0 = ptA(k, 0.94), a1 = ptA(k + 1, 0.94), a = a0[0] + (a1[0] - a0[0]) * f, b = a0[1] + (a1[1] - a0[1]) * f;
    const w = W(a, b), th = Math.atan2(w[1] - ap[2], w[0] - ap[0]);
    cab.push([[ap[0] + Math.cos(th) * 0.55, COL - 0.25, ap[2] + Math.sin(th) * 0.55], [w[0], TOP, w[1]]]);
  }
  near.add(lines(cab, 0xd0d4da));

  // ---------- 6. Flagpole, Stage Lights & Natural Low Juniper/Yew Foundation Shrubs ----------
  const fp = W(NA + 1.0, bF(NA + 1.0) - 0.6);
  cylY(B.iron, fp[0], fp[1], 0.075, PLAT, PLAT + 10.2, 8, 0.045);
  cylY(B.cap, fp[0], fp[1], 0.12, PLAT + 10.2, PLAT + 10.42, 8);
  for (const a of [-9.0, -3.0, 3.0, 9.0]) {
    const w = W(a, bF(a) - 1.2);
    obox(B.dark, w, [S[0], S[2]], 0.22, 0.22, 0.14, 0.58);
  }
  const shrubs = [], rs = rng(23);
  const along = (p, q, n, off) => {
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n;
      shrubs.push(W(p[0] + (q[0] - p[0]) * s + off[0] + (rs() - 0.5) * 0.4, p[1] + (q[1] - p[1]) * s + off[1] + (rs() - 0.5) * 0.4));
    }
  };
  along(QL[1], QL[2], 10, [1.5, 0.5]);
  along(QL[0], nl, 3, [0, 1.9]);
  const shG = new IcosahedronGeometry(0.75, 1);
  const shM = new InstancedMesh(shG, new MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, flatShading: true }), Math.max(1, shrubs.length));
  const m4 = new Matrix4(), q4 = new Quaternion(), cc = new Color();
  shrubs.forEach(([x, z], i) => {
    const sx = 0.75 + rs() * 0.65, sy = 0.55 + rs() * 0.45, sz = 0.75 + rs() * 0.65;
    const y0 = inPoly(x, z, QUAD) ? PLAT : 0;
    q4.setFromAxisAngle(new Vector3(0, 1, 0), rs() * Math.PI * 2);
    m4.compose(new Vector3(x, y0 + sy * 0.45, z), q4, new Vector3(sx, sy, sz));
    shM.setMatrixAt(i, m4);
    shM.setColorAt(i, cc.set(rs() < 0.5 ? 0x264829 : 0x34582e));
  });
  shM.castShadow = shM.receiveShadow = true;
  near.add(shM);

  let tris = 0;
  // Pack untextured matte concrete/stone/wood and light architectural steles/soffits into vertex-colored meshes
  const packedKeys = new Set();
  const packGroup = (keys, opts, cast = true) => {
    const active = keys.filter((k) => B[k]?.tris);
    if (!active.length) return;
    const out = new Buf(std({ color: 0xffffff, vertexColors: true, ...opts }), true);
    for (const k of active) {
      packedKeys.add(k);
      const src = B[k], col = src.mat.color;
      const vCount = src.p.length / 3;
      out.p.push(...src.p);
      out.n.push(...src.n);
      out.uv.push(...src.uv);
      for (let i = 0; i < vCount; i++) out.c.push(col.r, col.g, col.b);
      out.tris += src.tris;
    }
    const m = out.mesh();
    m.castShadow = cast;
    near.add(m);
    tris += out.tris;
  };
  packGroup(['conc', 'deck', 'dark', 'roofTop', 'foot', 'reveal', 'wood'], { roughness: 0.85 });
  packGroup(['cap', 'fascia', 'dish', 'stele'], { roughness: 0.65, emissive: 0x22221e });
  packGroup(['corten', 'iron'], { roughness: 0.62, metalness: 0.42 });

  const noShadowKeys = new Set(['grass', 'light', 'plaque']);
  for (const [k, b] of Object.entries(B)) {
    if (packedKeys.has(k) || !b.tris) continue;
    const m = b.mesh();
    if (noShadowKeys.has(k)) m.castShadow = false;
    near.add(m);
    tris += b.tris;
  }
  tris += shrubs.length * (shG.attributes.position.count / 3);

  // ---------- 7. Far LOD ----------
  const FM = { stone: std({ color: 0x8e8a80, roughness: 1 }), white: std({ color: 0xe8e6e0, roughness: 0.7 }), bronze: std({ color: 0x6b432b, roughness: 0.8 }), roof: std({ color: 0xd8d5ce, roughness: 0.8 }) };
  const FB_ = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  prism(FB_.stone, QUAD, -1.5, PLAT, 1);
  for (const [fa, fb] of feet) { const L = Math.hypot(fa, fb); beam(FB_.bronze, P(fa - (fa / L) * 0.2, fb - (fb / L) * 0.2, PLAT + 1.4), [ap[0], APEX, ap[2]], 0.6, 0.8); }
  for (let i = 0; i < 12; i++) {
    const t0 = -TH + (2 * TH * i) / 12, t1 = -TH + (2 * TH * (i + 1)) / 12;
    const p0 = [SC[0] + SR * Math.sin(t0), SC[1] - SR * Math.cos(t0)], p1 = [SC[0] + SR * Math.sin(t1), SC[1] - SR * Math.cos(t1)];
    FB_.white.q(P(...p0, DECK), P(...p1, DECK), P(...p1, DECK + 7.8), P(...p0, DECK + 7.8), 1, 1);
  }
  prism(FB_.roof, hexW, FB, TOP, 1, true, true);
  let farTris = 0;
  for (const b of Object.values(FB_)) if (b.tris) { far.add(b.mesh()); farTris += b.tris; }
  far.visible = false;

  // Physics solids: raised fieldstone flanking terrace wings + rear dressing-room bunker (leaving orchestra apron + 5 stage steps + stage deck walkable!)
  const leftWing = [QL[0], nl, [-NA, DF], [-13.4, DF], QL[3]].map(([a, b]) => W(a, b));
  const rightWing = [nr, QL[1], QL[2], [13.4, DF], [NA, DF]].map(([a, b]) => W(a, b));
  const rearBunker = [QL[2], QL[3], [QL[3][0], QL[3][1] + 7.2], [QL[2][0], QL[2][1] + 7.2]].map(([a, b]) => W(a, b));
  addSolid(leftWing, -1.8, PLAT + 1.0);
  addSolid(rightWing, -1.8, PLAT + 1.0);
  addSolid(rearBunker, -1.8, BUNKER_H);

  const group = new Group();
  group.name = 'slayter';
  group.position.set(0, baseY, 0);
  group.add(near, far);
  lodSwitch(group, near, far, C, 260);

  return {
    id: 'slayter',
    replaces: ['way/283275010', 'way/1193671969'],
    footprints: [QUAD],
    clear: [QUAD],
    terrainAware: true,
    group,
    solids,
    boxes,
    update() {},
    stats: { tris, farTris, drawsNear: drawCount(near), drawsFar: drawCount(far), centre: C, baseY },
  };
}
