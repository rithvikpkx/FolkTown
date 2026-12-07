// Bechtel Innovation Design Center (Purdue BIDC, OSM way/693623661, ArcGIS #767, Shive-Hattery 2017)
// Flagship #4: 360° high-fidelity exterior + seamless walk-in 2-story High Bay Makerspace & 2nd-floor Design Studio mezzanine.
// build(G, zone) -> { id, replaces, footprints, clear, group, solids, boxes, interiorBoxes, lights, navOpen, stats, update }.
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
// alt/academic-eng round pass: own kit copy (photo-matched silver seam panels, horizontal-rib corrugated screen, red-brown
// running-bond brick with normal maps), full-width S light shelves, stair glass only on the SE brick return, better far LOD.
import { Kit, materials, brickRunTex, seamPanelTex, corrugTex } from './lib/alt-academic-eng-west-kit.js';
import { clearArchGlassMaterial, parallaxGlassMaterial } from './lib/glass.js';
import { createInterior } from './lib/interior-kit.js';
import { fillPoly } from './lib/common.js';
import { buildWalkTrees } from '../env/trees.js';

const ID = 'bechtel';
const RING = [
  [-416.5, -37.3], [-417.8, -37.3], [-417.9, -16.9], [-418.6, -16.9],
  [-418.7, -9.4], [-386.5, -9.3], [-386.5, -10.7], [-382.2, -10.7],
  [-382.2, -42.9], [-416.5, -43.0],
];
const H = 11.4, HF = 12.5, GB = 4.0, BAND = 4.8, FL2 = 8.1, BK = 1 / 2.4;
const VP = [-432, 4], VT = [-402, -18]; // hero viewpoint (photo 01, SW across 3rd St & Russell St)

export async function build(G = {}, zone = {}) {
  void G; void zone;
  const clearGlass = clearArchGlassMaterial({ tint: 0xa9bcc6, minAlpha: 0.3, maxAlpha: 0.85, envMapIntensity: 2.1, name: 'bechtel_clear_glass' }) /* photo 06: daylight reads as reflective grey-blue */;
  // ground-floor storefront: low-reflection clear glass so the lit makerspace reads through it (coordinator: not a dark slab)
  const gfGlass = clearArchGlassMaterial({ tint: 0xe2eaee, minAlpha: 0.06, maxAlpha: 0.5, power: 4, envMapIntensity: 0.8, name: 'bechtel_gf_glass' });
  const stairGlass = parallaxGlassMaterial({ color: 0x6f8798, room: [3.2, 3.6, 4.5], lit: 0.62, strength: 0.95, fresnel: 1.2, seed: 71, name: 'bechtel_stair_glass' });
  const slotGlass = parallaxGlassMaterial({ color: 0x2a3138, room: [2.8, 3.8, 5.0], lit: 0.18, strength: 0.9, fresnel: 1.0, seed: 73, name: 'bechtel_slot_glass' }); // slots read charcoal in 03

  // photo-matched textures (02/03/04/05/06): bright silver composite rainscreen in 2.0 x 1.33 m panels with dark reveals,
  // charcoal grey pier panels, mid-grey horizontal-rib corrugated rooftop screen, red-brown modular brick with grey mortar
  const PAN = seamPanelTex({ key: 'bidcPanel', base: [204, 208, 212], tile: 4, pw: 2, ph: 4 / 3, vary: 5, seed: 6 });
  const PIER = seamPanelTex({ key: 'bidcPier', base: [62, 66, 72], tile: 4, pw: 1, ph: 1, vary: 4, seed: 9 });
  const COR = corrugTex({ key: 'bidcScreen', base: [148, 154, 160], tile: 4, period: 0.16, horiz: true, lap: 1 });
  const ENC = corrugTex({ key: 'bidcEncl', base: [212, 216, 218], tile: 4, period: 0.12, horiz: true, lap: 2 });
  const BRK = brickRunTex({ key: 'bidc', seed: 77, mortar: [150, 146, 140], pal: [[166, 84, 62], [150, 76, 56], [178, 96, 70], [140, 72, 54], [170, 90, 66], [156, 82, 60], [184, 104, 78], [134, 68, 52]] });
  const M = materials({
    redShrub: new MeshStandardMaterial({ color: 0x5e2c26, roughness: 1 }), // photo 03: red-leaf barberry bed
    brickDeep: new MeshStandardMaterial({ side: DoubleSide, map: BRK.map, normalMap: BRK.normal, roughness: 0.9 }),
    corrugated: new MeshStandardMaterial({ side: DoubleSide, map: COR.map, normalMap: COR.normal, metalness: 0.5, roughness: 0.42 }),
    encl: new MeshStandardMaterial({ side: DoubleSide, map: ENC.map, normalMap: ENC.normal, metalness: 0.35, roughness: 0.45 }),
    panelBig: new MeshStandardMaterial({ side: DoubleSide, map: PAN.map, normalMap: PAN.normal, metalness: 0.18, roughness: 0.42 }), // matte-silver composite (photos 02/03 read near-white, not sky-blue)
    pier: new MeshStandardMaterial({ side: DoubleSide, map: PIER.map, normalMap: PIER.normal, metalness: 0.35, roughness: 0.5 }),
    fasc: new MeshStandardMaterial({ side: DoubleSide, color: 0xd0d5da, metalness: 0.42, roughness: 0.34 }),
    stairFrame: new MeshStandardMaterial({ side: DoubleSide, color: 0x3a3e44, metalness: 0.45, roughness: 0.45 }),
    glassCw: clearGlass,
    glassGf: gfGlass,
    glassStair: stairGlass,
    glassSlot: slotGlass,
    woodPier: new MeshStandardMaterial({ side: DoubleSide, color: 0xb67e46, roughness: 0.65 }),
    charcoal: new MeshStandardMaterial({ side: DoubleSide, color: 0x2b2f34, metalness: 0.32, roughness: 0.55 }),
    galv: new MeshStandardMaterial({ side: DoubleSide, color: 0xaab0b6, metalness: 0.62, roughness: 0.38 }),
    screenGlow: new MeshStandardMaterial({ side: DoubleSide, color: 0x9be2f5, emissive: 0x2a88a8, emissiveIntensity: 1.4, roughness: 0.3 }),
  });
  M.duct = M.galv;
  M.screenDark = M.charcoal;
  M.panelBig.userData.campusProbe = true;
  M.corrugated.userData.campusProbe = true;
  M.fasc.userData.campusProbe = true;

  const k = new Kit(M), A = 0.25;
  const S = k.face([-418.7, -9.4], [-386.5, -9.3], RING); // South face on 3rd St, s = 0 at SW corner (-418.7, -9.4)
  const L = S.L; // ~32.2 m

  // ================================================================
  // 1. SOUTH SHOWCASE CURTAIN WALL & PROJECTING SW ENTRANCE VESTIBULE
  // ================================================================
  // SW charcoal corner pier (s: 0..1.3) + 5 recessed storefront bays east of vestibule (s: 6.2..30.2)
  const piers = [[0, 1.3], [6.2, 7.1], [12.0, 12.8], [17.8, 18.6], [23.6, 24.4], [29.4, 30.2]];
  for (const [a, b] of piers) k.slab('pier', S, a, 0, b, GB, -0.75, 0.04, A);

  // Projecting silver-framed SW glass entrance vestibule box (s: 1.3..6.2, projects +0.85 m onto sidewalk, open doorway s: 2.95..6.05!)
  {
    const vs0 = 1.3, vs1 = 6.2, vOut = 0.85, vH = 3.55, d0 = 3.0, d1 = 6.0; // doorway x ≈ -415.7..-412.7
    // Silver portal perimeter frame of vestibule box
    k.slab('fasc', S, vs0, vH - 0.22, vs1, vH, -0.1, vOut + 0.08, 1); // vestibule roof fascia
    k.slab('fasc', S, vs0, 0, vs0 + 0.14, vH, -0.1, vOut + 0.04, 1); // west vertical post
    k.slab('fasc', S, vs1 - 0.14, 0, vs1, vH, -0.1, vOut + 0.04, 1); // east vertical post
    k.slab('fasc', S, d0 - 0.08, 0, d0 + 0.04, vH - 0.22, vOut - 0.08, vOut + 0.04, 1); // door jamb post
    k.slab('alum', S, d0, 3.05, d1, 3.13, vOut - 0.08, vOut + 0.04, 1); // door head transom bar
    // Left (west) fixed vestibule glass pane + transom glass above doorway (doorway 0..3.05 left OPEN!)
    k.quad(k.b('glassGf'), S, vs0 + 0.14, 0.08, d0 - 0.08, vH - 0.22, vOut - 0.02);
    k.quad(k.b('glassCw'), S, d0 + 0.04, 3.13, vs1 - 0.14, vH - 0.22, vOut - 0.02);
    k.slab('alum', S, vs0 + 0.14, 0.04, d0 - 0.08, 0.12, vOut - 0.06, vOut + 0.02, 1);
    // Side returns of projecting vestibule box (west and east cheeks)
    for (const [ss, sg] of [[vs0 + 0.07, -1], [vs1 - 0.07, 1]]) {
      const pa = S.P(ss, 0, -0.05), pb = S.P(ss, 0, vOut);
      let sf = k.face([pa[0], pa[2]], [pb[0], pb[2]]);
      if (sf.n[0] * S.t[0] * sg + sf.n[1] * S.t[1] * sg < 0) sf = k.face([pb[0], pb[2]], [pa[0], pa[2]]);
      k.quad(k.b('glassGf'), sf, 0.05, 0.08, sf.L - 0.05, vH - 0.22, 0);
      k.slab('alum', sf, 0, 0.04, sf.L, 0.12, -0.04, 0.04, 1);
      k.slab('alum', sf, 0, 3.05, sf.L, 3.13, -0.04, 0.04, 1);
    }
    // Dark charcoal header between vestibule roof and sign band
    k.slab('charcoal', S, vs0, vH, vs1, GB, -0.15, 0.06, A);
    // Digital directory totem standing inside left pane of vestibule
    const tp = S.P(2.15, 0, 0.35);
    k.box('screenDark', tp[0] - 0.42, 0.03, tp[2] - 0.12, tp[0] + 0.42, 2.25, tp[2] + 0.12);
    k.box('screenGlow', tp[0] - 0.32, 1.05, tp[2] + 0.11, tp[0] + 0.32, 1.95, tp[2] + 0.14);
  }

  // 5 Recessed clear-glass storefront bays east of vestibule (s: 7.1..29.4) — completely transparent into makerspace!
  const storeBay = (s0, s1, cols) => {
    const o = -0.55;
    k.quad(k.b('glassGf'), S, s0, 0.06, s1, GB - 0.12, o);
    const fr = (a0, b0, a1, b1) => k.slab('alum', S, a0, b0, a1, b1, o - 0.05, o + 0.07);
    fr(s0, 0.02, s1, 0.10);
    fr(s0, 2.85, s1, 2.94);
    fr(s0, GB - 0.18, s1, GB - 0.08);
    for (let i = 0; i <= cols; i++) {
      const s = s0 + ((s1 - s0) * i) / cols;
      fr(s - 0.04, 0.02, s + 0.04, GB - 0.08);
    }
  };
  storeBay(7.1, 12.0, 3);
  storeBay(12.8, 17.8, 3);
  storeBay(18.6, 23.6, 3);
  storeBay(24.4, 29.4, 3);
  // Storefront overhang soffit
  {
    const B = k.b('charcoal'), P = S.P;
    B.q(P(6.2, GB - 0.12, 0.04), P(30.2, GB - 0.12, 0.04), P(30.2, GB - 0.12, -0.75), P(6.2, GB - 0.12, -0.75));
  }

  // Projecting silver brow trim, dark charcoal sign fascia band, crisp left-aligned raised letters
  k.slab('fasc', S, -0.55, GB - 0.10, 30.2, GB + 0.04, -0.15, 0.42, 1);
  k.slab('charcoal', S, 0, GB + 0.04, 30.2, BAND, -0.15, 0.14, 1);
  {
    const p = S.P(11.4, (GB + BAND) / 2 + 0.02, 0.17);
    k.sign('BECHTEL INNOVATION DESIGN CENTER', {
      x: p[0], y: p[1], z: p[2], n: S.n, w: 18.8,
      opts: { font: '500 112px Arial, Helvetica, sans-serif', color: '#e8ecf0', spacing: 38, h: 150 },
    });
  }

  // Upper 2-story transparent showcase curtain wall (y: 4.8..11.4 m): 8 major bays = 16 glass columns + interior glulam oak piers
  const cw = (f, s0, s1, bays = 8, fins = true) => {
    k.quad(k.b('glassCw'), f, s0, BAND, s1, H, 0.02);
    const fr = (a0, b0, a1, b1, d = 0.20) => k.slab('alum', f, a0, b0, a1, b1, -0.05, d);
    const cols = bays * 2;
    for (let i = 0; i <= cols; i++) {
      const s = s0 + ((s1 - s0) * i) / cols;
      const major = i % 2 === 0;
      const w = major ? 0.085 : 0.045;
      fr(s - w, BAND, s + w, H, major ? 0.28 : 0.16);
      if (major && fins && i > 0 && i < cols) {
        // Warm vertical oak/glulam interior piers directly behind structural mullions (photo 01)
        k.slab('woodPier', f, s - 0.24, BAND + 0.05, s + 0.24, H - 0.15, -0.82, -0.22, 0.5);
      }
    }
    for (const y of [BAND, 6.8, 10.2, H - 0.10]) fr(s0, y, s1, y + 0.09, 0.18);
    fr(s0, FL2 - 0.14, s1, FL2 + 0.14, 0.26); // heavy level-3 transom
  };
  cw(S, 0, 30.2, 8, true);

  // 3 tiers of projecting silver sunshade outriggers wrapping westernmost 2 structural bays on South face (photo 01)
  {
    const bw = 30.2 / 8;
    for (const bIdx of [0, 1]) {
      const a = bIdx * bw + 0.12, b = (bIdx + 1) * bw - 0.12;
      for (const y of [BAND + 0.15, 6.95, 9.25]) {
        // 4 open horizontal louvre blades projecting out 0.95 m
        for (let bl = 0; bl < 4; bl++) {
          const o = 0.30 + bl * 0.20;
          k.slab('fasc', S, a, y - 0.02, b, y + 0.04, o, o + 0.08);
        }
        // outrigger side brackets
        for (const s of [a, (a + b) / 2, b]) k.slab('fasc', S, s - 0.04, y - 0.08, s + 0.04, y + 0.06, 0.18, 1.04);
      }
    }
    // 2026 street view (06): slim continuous slatted light shelves across the remaining 6 bays at the two upper transoms
    for (const y of [6.86, 10.26]) {
      for (let bl = 0; bl < 3; bl++) { const o = 0.26 + bl * 0.17; k.slab('fasc', S, 2 * bw + 0.1, y - 0.015, 30.1, y + 0.035, o, o + 0.11); }
      for (let i = 2; i <= 8; i++) { const s = i * bw; k.slab('alum', S, s - 0.035, y - 0.1, s + 0.035, y + 0.04, 0.18, 0.8); }
    }
  }

  // East end silver composite column + vertical full-height glass reveal slot separating silver frame from SE brick tower
  k.slab('panelBig', S, 30.2, 0, L - 0.55, HF, -0.05, 0.32, A);
  k.quad(k.b('glassStair'), S, L - 0.55, 0.05, L, H + 0.4, -0.18);
  for (let y = 0.05; y <= H + 0.4; y += 2.2) k.slab('alum', S, L - 0.55, y - 0.04, L, y + 0.04, -0.22, -0.06);

  // Thick brushed-silver aluminium cornice fascia frame: a plumb 1.1 m band standing 0.45 m proud of the glass (photos: a flat
  // "picture frame" edge, not a canted one; the old 0.6 m outward cant read as a mansard from the street)
  const fascia = (f, s0, s1, ext = [0, 0]) => {
    const B = k.b('fasc'), P = f.P, a = s0 - ext[0], b = s1 + ext[1], o = 0.45;
    B.q(P(a, H, o), P(b, H, o), P(b, HF, o), P(a, HF, o)); // plumb front
    B.q(P(a, HF, o), P(b, HF, o), P(b, HF, -0.4), P(a, HF, -0.4)); // cap
    B.q(P(a, H, -0.05), P(b, H, -0.05), P(b, H, o), P(a, H, o)); // soffit
    for (const s of [a, b]) B.q(P(s, H, -0.05), P(s, H, o), P(s, HF, o), P(s, HF, -0.4));
  };
  fascia(S, -0.75, L - 0.55, [0, 0]);

  // ================================================================
  // 2. WEST RUSSELL ST FACADE: SW CURTAIN WALL + 9+7 STAGGERED SLOT RAINSCREEN + CLERESTORY + NW BRICK
  // ================================================================
  const W1 = k.face([-418.7, -9.4], [-418.6, -16.9], RING);
  const sw = k.sAt(W1, -418.7, -9.4) < 1 ? (s) => s : (s) => W1.L - s;
  {
    const s0 = Math.min(sw(0), sw(W1.L)), s1 = Math.max(sw(0), sw(W1.L));
    k.slab('pier', W1, s0, 0, s1, GB, -0.45, 0.04, A); // SW west charcoal ground pier
    k.slab('charcoal', W1, s0, GB, s1, BAND, -0.1, 0.14, 1);
    k.slab('fasc', W1, s0 - 0.55, GB - 0.10, s1, GB + 0.04, -0.15, 0.42, 1);
    cw(W1, s0, s1, 2, false);
    fascia(W1, s0, s1, [0.75, 0.25]);
    // 3 tiers of sunshade louvres wrapping SW corner onto west return
    const aa = sw(0.25), bb = sw(3.6), lo = Math.min(aa, bb), hi = Math.max(aa, bb);
    for (const y of [BAND + 0.15, 6.95, 9.25]) {
      for (let bl = 0; bl < 4; bl++) {
        const o = 0.30 + bl * 0.20;
        k.slab('fasc', W1, lo, y - 0.02, hi, y + 0.04, o, o + 0.08);
      }
      for (const s of [lo, (lo + hi) / 2, hi]) k.slab('fasc', W1, s - 0.04, y - 0.08, s + 0.04, y + 0.06, 0.18, 1.04);
    }
  }

  // Central West Russell St Silver Rainscreen Box (z: -16.9..-37.3, L = 20.4 m) — photo 03-west-russell-st-service-2026.jpg
  const W2 = k.face([-417.9, -16.9], [-417.8, -37.3], RING);
  {
    // Determine north/south orientation along W2
    const sSouth = k.sAt(W2, -417.9, -16.9);
    const fromS = sSouth < 1 ? (d) => d : (d) => W2.L - d;
    const slotW = 0.46;
    const holes = [];
    // 9 lower narrow vertical slot windows (Level 1, y: 0.45..4.15)
    for (let i = 0; i < 9; i++) {
      const sc = fromS(1.45 + i * 2.08);
      holes.push([sc - slotW / 2, 0.45, sc + slotW / 2, 4.15]);
    }
    // 7 staggered upper narrow vertical slot windows (Level 2, y: 4.35..8.00)
    for (let i = 0; i < 7; i++) {
      const sc = fromS(2.50 + i * 2.48);
      holes.push([sc - slotW / 2, 4.35, sc + slotW / 2, 8.00]);
    }
    // Full-height vertical glazed reveal slot at north end separating rainscreen from NW red-brick block
    const revA = Math.min(fromS(W2.L - 0.85), fromS(W2.L)), revB = Math.max(fromS(W2.L - 0.85), fromS(W2.L));
    holes.push([revA, 0.15, revB, H]);

    // 2-story brushed silver Alucobond rainscreen wall (0..8.25 m)
    k.wall('panelBig', W2, 0, 8.25, A, holes, 0.10);
    // Horizontal & vertical architectural panel reveal lines across the silver rainscreen
    for (let i = 1; i < 10; i++) {
      const s = fromS(i * 1.96);
      k.slab('dark', W2, s - 0.015, 0.15, s + 0.015, 8.25, 0.09, 0.115);
    }
    k.slab('dark', W2, 0, 4.22, W2.L - 0.85, 4.28, 0.09, 0.12); // mid-level panel seam
    k.slab('fasc', W2, 0, 8.15, W2.L, 8.32, -0.35, 0.14); // rainscreen cap ledge

    // Recessed slot windows (9 lower + 7 upper)
    for (let idx = 0; idx < 16; idx++) {
      const h = holes[idx];
      k.win(W2, h[0], h[1], h[2], h[3], { dep: 0.34, cols: 1, rows: 1, fw: 0.04, frame: 'dark', rev: 'charcoal', glass: 'glassSlot', sill: null });
    }
    // Vertical glazed reveal at north end
    k.win(W2, revA, 0.15, revB, H, { dep: 0.30, cols: 1, rows: 5, fw: 0.05, frame: 'alum', rev: 'dark', glass: 'glassStair', sill: null });

    // Continuous recessed 3rd-floor silver-mullioned clerestory ribbon (y: 8.32..11.25 m)
    const c0 = Math.min(fromS(0.2), fromS(W2.L - 0.9)), c1 = Math.max(fromS(0.2), fromS(W2.L - 0.9));
    k.quad(k.b('glassCw'), W2, c0, 8.32, c1, 11.25, -0.32);
    for (let i = 0; i <= 10; i++) {
      const s = c0 + ((c1 - c0) * i) / 10;
      k.slab('alum', W2, s - 0.045, 8.32, s + 0.045, 11.25, -0.36, -0.22);
    }
    for (const y of [8.35, 9.75, 11.20]) k.slab('alum', W2, c0, y - 0.04, c1, y + 0.04, -0.36, -0.22);
    // Clerestory silver parapet cap
    k.slab('fasc', W2, 0, 11.25, W2.L, 12.15, -0.40, -0.18, 1);
  }

  // Step returns between W1/W2 and W2/NW brick
  for (const [a, b] of [[[-418.6, -16.9], [-417.9, -16.9]], [[-417.8, -37.3], [-416.5, -37.3]]]) {
    const f = k.face(a, b, RING);
    k.wall('panelBig', f, 0, H + 0.7, A);
  }

  // ================================================================
  // 3. NORTH & NW BRICK + CORRUGATED SCREEN + TIE-ROD LOADING CANOPY + EXHAUST DUCT
  // ================================================================
  // NW West-facing red-brick bay (z: -37.3..-43.0) with corrugated metal rooftop screen
  {
    const nwW = k.face([-416.5, -37.3], [-416.5, -43.0], RING);
    k.wall('brickDeep', nwW, 0, 9.2, BK);
    k.slab('trim', nwW, 0, 0, nwW.L, 0.35, 0, 0.05, A);
    k.wall('corrugated', nwW, 9.2, 12.2, A, [], 0.08);
    k.slab('alum', nwW, -0.05, 12.15, nwW.L + 0.05, 12.32, -0.25, 0.14);
  }

  // North rear brick loading & service facade (z = -42.95, x = -416.5..-382.2) — photo 04-nw-loading-north-rear-2026.jpg
  {
    const N = k.face([-416.5, -43.0], [-382.2, -42.9], RING);
    // Station s = 0 at east or west? Compute explicitly from west (-416.5)
    const sWest = k.sAt(N, -416.5, -43.0);
    const fromW = sWest < 1 ? (d) => d : (d) => N.L - d;
    const rngS = (d0, d1) => { const a = fromW(d0), b = fromW(d1); return [Math.min(a, b), Math.max(a, b)]; };

    const [od0, od1] = rngS(6.0, 9.5); // BIDC-N1 open high-bay roll-up door (x: -410.5..-407.0)
    const [sd0, sd1] = rngS(11.0, 13.4); // adjacent hollow-metal double service door
    const [ed0, ed1] = rngS(28.0, 30.2); // NE receiving door
    const wins = [];
    for (const d of [14.5, 17.5, 20.5, 23.5, 26.5]) {
      const [w0, w1] = rngS(d - 0.75, d + 0.75);
      wins.push([w0, 5.4, w1, 7.8]);
    }
    const doors = [[od0, 0, od1, 3.8], [sd0, 0, sd1, 2.5], [ed0, 0, ed1, 2.5]];
    k.wall('brickDeep', N, 0, 9.2, BK, [...doors, ...wins]);
    k.wall('corrugated', N, 9.2, 12.2, A, [], 0.08); // continuous corrugated rooftop mechanical screen
    k.slab('alum', N, -0.05, 12.15, N.L + 0.05, 12.32, -0.25, 0.14);

    // Overhead roll-up door BIDC-N1: raised open (coiled ribbed shutter at top 3.45..4.05, walk-in clear below 3.45!)
    k.slab('galv', N, od0, 3.45, od1, 4.05, -0.22, 0.14, A);
    k.slab('dark', N, od0 - 0.12, 0, od0, 3.85, -0.18, 0.08);
    k.slab('dark', N, od1, 0, od1 + 0.12, 3.85, -0.18, 0.08);
    // Secondary service doors
    for (const [a, b] of [[sd0, sd1], [ed0, ed1]]) {
      k.quad(k.b('charcoal'), N, a, 0, b, 2.5, -0.14);
      k.slab('dark', N, a - 0.08, 2.5, b + 0.08, 2.72, 0, 0.10);
    }
    for (const w of wins) k.win(N, w[0], w[1], w[2], w[3], { dep: 0.18, cols: 2, rows: 2, sill: 'trim', glass: 'glassSlot' });

    // Cantilevered galvanized steel loading canopy (y = 3.85..4.12) stayed by diagonal steel tie-rods (photo 04)
    const [cn0, cn1] = rngS(5.2, 14.4);
    k.slab('galv', N, cn0, 3.85, cn1, 4.10, -0.05, 2.15, 1);
    for (let i = 0; i < 4; i++) {
      const s = cn0 + ((cn1 - cn0) * (i + 0.5)) / 4;
      const pWall = N.P(s, 5.45, 0.04), pTip = N.P(s, 4.08, 1.95);
      // Diagonal tie rod as a crisp thin steel prism
      const B = k.b('iron');
      const r = 0.035;
      B.q([pWall[0] - r, pWall[1], pWall[2]], [pWall[0] + r, pWall[1], pWall[2]], [pTip[0] + r, pTip[1], pTip[2]], [pTip[0] - r, pTip[1], pTip[2]]);
      B.q([pWall[0], pWall[1] - r, pWall[2]], [pWall[0], pWall[1] + r, pWall[2]], [pTip[0], pTip[1] + r, pTip[2]], [pTip[0], pTip[1] - r, pTip[2]]);
    }

    // Large exterior silver industrial exhaust / dust-collector duct on north rear (photo 04)
    const [dx] = rngS(4.1, 4.1);
    const dp = N.P(dx, 0, 0.95);
    k.cyl('duct', dp[0], dp[2], 0.42, 0.2, 7.6, 12);
    // Horizontal duct elbow turning back into the wall at y = 7.4 m
    const dpIn = N.P(dx, 0, -0.1);
    k.prism('duct', [[dp[0] - 0.36, dp[2]], [dp[0] + 0.36, dp[2]], [dpIn[0] + 0.36, dpIn[2]], [dpIn[0] - 0.36, dpIn[2]]], 7.0, 7.75, 1, { bottom: true });
    // Dust collector base housing
    k.box('galv', dp[0] - 0.85, 0, dp[2] - 0.75, dp[0] + 0.85, 2.8, dp[2] + 0.75);
  }

  // Corrugated metal fenced service/dumpster enclosure at NW corner + black U-loop bike racks (photo 04)
  {
    const ex0 = -416.8, ex1 = -411.2, ez0 = -46.8, ez1 = -43.6;
    const enc = [[ex0, ez0], [ex1, ez0], [ex1, ez1], [ex0, ez1]];
    for (let i = 0; i < 4; i++) {
      const f = k.face(enc[i], enc[(i + 1) % 4], enc);
      k.wall('encl', f, 0.05, 2.35, A);
      k.slab('alum', f, 0, 2.32, f.L, 2.42, -0.05, 0.05);
    }
    k.bikeRack(-416.5, -45.2, 0, 1, 5, 0.72);
  }

  // ================================================================
  // 4. SE 3-STOREY GLAZED CORNER STAIR TOWER & EAST BRICK FACADE (photo 05)
  // ================================================================
  {
    const j1 = k.face([-386.5, -9.3], [-386.5, -10.7], RING);
    k.wall('panelBig', j1, 0, HF, A);

    // SE brick return facing South (x: -386.5..-382.2, z = -10.7) with 3-storey 5-tier corner glass stair tower
    const seS = k.face([-386.5, -10.7], [-382.2, -10.7], RING);
    const sE0 = k.sAt(seS, -382.2, -10.7);
    const glS = sE0 > 2 ? [seS.L - 2.6, seS.L - 0.35] : [0.35, 2.6];
    // photo 05: one tall 9-tier dark-framed stair window in the S brick return, ending ~0.6 m under the coping
    k.wall('brickDeep', seS, 0, H + 0.4, BK, [[glS[0], 0.25, glS[1], H - 0.45]]);
    k.quad(k.b('glassStair'), seS, glS[0], 0.25, glS[1], H - 0.45, -0.16);
    for (let t = 0; t <= 9; t++) {
      const y = 0.25 + ((H - 0.7) * t) / 9;
      k.slab('stairFrame', seS, glS[0], y - 0.04, glS[1], y + 0.04, -0.2, 0.0);
    }
    k.slab('stairFrame', seS, glS[0] - 0.05, 0.25, glS[0] + 0.05, H - 0.45, -0.2, 0.02);
    k.slab('stairFrame', seS, glS[1] - 0.05, 0.25, glS[1] + 0.05, H - 0.45, -0.2, 0.02);
    k.slab('stairFrame', seS, (glS[0] + glS[1]) / 2 - 0.03, 0.25, (glS[0] + glS[1]) / 2 + 0.03, H - 0.45, -0.2, -0.04);
    k.slab('stairFrame', seS, glS[0] - 0.05, 0.12, glS[1] + 0.05, 0.25, -0.2, 0.06); // sill
    k.slab('alum', seS, -0.05, H + 0.35, seS.L + 0.05, H + 0.55, -0.25, 0.08); // metal coping

    // East brick wall (x = -382.2, z = -10.7..-42.9) — stair exit door + 3-slot tall window group + 2 north windows (photo 05)
    const E = k.face([-382.2, -10.7], [-382.2, -42.9], RING);
    const sAtS = k.sAt(E, -382.2, -10.7);
    const fromSE = sAtS < 1 ? (d) => d : (d) => E.L - d;
    const rngE = (d0, d1) => { const a = fromSE(d0), b = fromSE(d1); return [Math.min(a, b), Math.max(a, b)]; };

    const [d0, d1] = rngE(4.0, 5.8);     // SE stair exit door
    const slots = [9.2, 10.2, 11.2].map((d) => { const [a, b] = rngE(d - 0.32, d + 0.32); return [a, 5.6, b, 10.4]; }); // 3-slot tall window group
    const northWins = [22.0, 26.5].map((d) => { const [a, b] = rngE(d - 0.85, d + 0.85); return [a, 5.6, b, 8.2]; });
    const eHoles = [[d0, 0, d1, 2.4], ...slots, ...northWins];

    k.wall('brickDeep', E, 0, H + 0.4, BK, eHoles);
    // soldier-course band at the floor-2 line and a recessed brick plinth course
    k.slab('brickDeep', E, 0, 4.3, E.L, 4.52, 0, 0.03, BK);
    k.slab('pier', E, 0, 0, E.L, 0.4, 0, 0.03, A);
    k.win(E, d0, 0, d1, 2.4, { dep: 0.14, cols: 2, sill: null, glass: 'glassDark', frame: 'stairFrame' });
    for (const sl of slots) k.win(E, sl[0], sl[1], sl[2], sl[3], { dep: 0.2, cols: 1, rows: 3, sill: 'alum', glass: 'glassSlot', frame: 'stairFrame' });
    for (const w of northWins) k.win(E, w[0], w[1], w[2], w[3], { dep: 0.2, cols: 2, rows: 2, sill: 'alum', glass: 'glassSlot', frame: 'stairFrame' });
    k.slab('alum', E, -0.05, H + 0.35, E.L + 0.05, H + 0.55, -0.25, 0.08);
  }

  // ================================================================
  // 5. ROOF MEMBRANE & CLIPPED-HEXAGON CLERESTORY ROOF MONITOR
  // ================================================================
  // Leave the central High Bay clerestory hexagon OPEN underneath so daylight enters the High Bay!
  const MON = [[-408, -28.5], [-405, -34], [-388, -34], [-385, -28.5], [-388, -23], [-405, -23]];
  // Flat roof strips framing the monitor opening (x: -408..-385, z: -34..-23)
  k.flat('roofFlat', [[-418.7, -9.4], [-382.2, -9.4], [-382.2, -23.0], [-418.7, -23.0]], HF - 0.35, 0.3);
  k.flat('roofFlat', [[-416.5, -34.0], [-382.2, -34.0], [-382.2, -43.0], [-416.5, -43.0]], HF - 0.35, 0.3);
  k.flat('roofFlat', [[-417.8, -23.0], [-408.0, -23.0], [-408.0, -34.0], [-417.8, -34.0]], HF - 0.35, 0.3);
  k.flat('roofFlat', [[-385.0, -23.0], [-382.2, -23.0], [-382.2, -34.0], [-385.0, -34.0]], HF - 0.35, 0.3);
  // Clerestory monitor curb, clear glass ribbon, silver mullions & overhanging cap
  for (let i = 0; i < MON.length; i++) {
    const f = k.face(MON[i], MON[(i + 1) % MON.length], MON);
    k.wall('panelBig', f, HF - 0.35, HF + 0.55, A);
    k.quad(k.b('glassCw'), f, 0, HF + 0.55, f.L, HF + 1.95, 0);
    for (let s = 0; s <= f.L + 0.01; s += f.L / Math.max(1, Math.round(f.L / 1.6))) {
      k.slab('alum', f, s - 0.04, HF + 0.55, s + 0.04, HF + 1.95, -0.02, 0.08);
    }
  }
  k.prism('alum', MON.map(([x, z]) => [-396.5 + (x + 396.5) * 1.03, -28.5 + (z + 28.5) * 1.06]), HF + 1.95, HF + 2.28, 1, { bottom: true });
  k.box('alum', -415.8, HF - 0.35, -40.5, -409.5, HF + 1.5, -32.0);
  k.box('alum', -415.0, HF - 0.35, -28.0, -410.5, HF + 1.1, -21.5);

  // ================================================================
  // 6. SITE: SIDEWALK, PLANTING BEDS, SE EMERGENCY PHONE & HYDRANT, CLEAN LAMPS
  // ================================================================
  // Wide flush entry concrete walk around SW vestibule (zero obstacles in doorway path!)
  k.flat('walk', [S.P(-0.4, 0, -0.1), S.P(7.2, 0, -0.1), S.P(7.2, 0, 2.4), S.P(-0.4, 0, 2.4)].map((p) => [p[0], p[2]]), 0.03, 0.25);
  // South ornamental grass planting bed strictly east of vestibule (s: 7.5..29.6)
  k.flat('mulch', [S.P(7.5, 0, 0.05), S.P(29.8, 0, 0.05), S.P(29.8, 0, 1.55), S.P(7.5, 0, 1.55)].map((p) => [p[0], p[2]]), 0.025, 0.3);
  for (let s = 8.1; s < 29.3; s += 0.85) {
    const p = S.P(s, 0, 0.8 + Math.sin(s * 2.7) * 0.26);
    k.tuft(p[0], p[2], 0.42, s % 3 < 1.5 ? 0.78 : 0.62, 'grass');
  }
  // SE corner bed + blue-light emergency phone & yellow fire hydrant (photo 05)
  k.flat('mulch', [[-386.6, -10.6], [-382.2, -10.6], [-382.2, -8.8], [-386.6, -8.8]], 0.025, 0.3);
  // photos 01/06: the 3rd St sidewalk runs right up to the beds (street trees in grates), no grass verge
  k.flat('walk', [[-411.5, -7.75], [-382.2, -7.75], [-382.2, -6.2], [-411.5, -6.2]], 0.03, 0.25);
  // SW corner: the 3rd St sidewalk continues west past the vestibule apron to the Russell St crossing (was bare grass + tufts)
  k.flat('walk', [[-437.2, -9.3], [-411.5, -9.3], [-411.5, -6.2], [-437.2, -6.2]], 0.028, 0.25);
  k.flat('walk', [[-388.9, -9.3], [-386.6, -9.3], [-386.6, -7.75], [-388.9, -7.75]], 0.03, 0.25);
  // photo 03: Russell St sidewalk + a low red-leaf shrub bed against the silver west wall
  k.flat('walk', [[-424.0, -43.0], [-420.6, -43.0], [-420.6, -9.3], [-424.0, -9.3]], 0.03, 0.25);
  k.flat('mulch', [[-420.6, -37.0], [-418.0, -37.0], [-418.0, -13.0], [-420.6, -13.0]], 0.025, 0.3);
  for (let z = -36.4; z < -13.4; z += 0.9) {
    const r = 0.36 + Math.abs(Math.sin(z * 3.1)) * 0.12, h = 0.5 + Math.abs(Math.cos(z * 2.3)) * 0.25, x = -419.3;
    k.cyl('redShrub', x + Math.sin(z * 5.3) * 0.25, z, r + 0.12, 0.03, h, 7);
  }
  k.blueLightPhone(-384.2, -8.7);
  k.hydrant(-385.5, -9.2);
  // Street lamps placed cleanly at bay piers (never blocking hero camera center or doorway!)
  for (const [x, z] of [[-400.2, -6.5], [-387.8, -6.5], [-421.5, -22.5], [-421.5, -38.0]]) k.lamp(x, z, 4.2);
  // Twin black trash/recycling bins at SW Russell St corner (photo 01)
  k.box('charcoal', -419.5, 0, -10.8, -418.9, 1.02, -10.1);
  k.box('charcoal', -419.5, 0, -11.8, -418.9, 1.02, -11.1);

  // ================================================================
  // 7. SEAMLESS WALK-IN INTERIOR (High Bay Makerspace + 2nd-Floor Mezzanine)
  // ================================================================
  const localLightWarm = new MeshStandardMaterial({ side: DoubleSide, color: 0xfff8ea, emissive: 0xffecd0, emissiveIntensity: 2.0, roughness: 0.3 });
  const intMats = {
    ceiling: new MeshStandardMaterial({ side: DoubleSide, color: 0xf3ead8, emissive: 0x9a7448, emissiveIntensity: 0.85, roughness: 0.9 }), // lit soffits read warm through the glass
    floor: new MeshStandardMaterial({ side: DoubleSide, color: 0xb9bdbc, emissive: 0x2c2820, roughness: 0.38, metalness: 0.05 }), // sealed grey epoxy concrete
    carpet: new MeshStandardMaterial({ side: DoubleSide, color: 0x4b4f56, roughness: 0.94 }), // studio flecked charcoal carpet
    wall: new MeshStandardMaterial({ side: DoubleSide, color: 0xe8eaec, emissive: 0x4a4236, roughness: 0.88 }), // faked lit interior: no live lights reach it
    teal: new MeshStandardMaterial({ side: DoubleSide, color: 0x0c8fa3, emissive: 0x06505c, roughness: 0.82 }), // signature teal acoustic CMU / vestibule accent
    oak: new MeshStandardMaterial({ side: DoubleSide, color: 0xb47f47, emissive: 0x4a2a10, roughness: 0.65 }), // reclaimed oak portal cladding
    steel: new MeshStandardMaterial({ side: DoubleSide, color: 0x484f56, metalness: 0.62, roughness: 0.44 }), // raw hot-rolled steel columns
    crane: new MeshStandardMaterial({ side: DoubleSide, color: 0xeab818, metalness: 0.45, roughness: 0.36 }), // iconic safety-yellow gantry crane
    duct: new MeshStandardMaterial({ side: DoubleSide, color: 0xc2c6ca, metalness: 0.65, roughness: 0.32 }), // exposed galvanized spiral HVAC
    cloud: new MeshStandardMaterial({ side: DoubleSide, color: 0xeaecee, roughness: 0.85 }), // circular dropped white acoustic clouds
    truss: new MeshStandardMaterial({ side: DoubleSide, color: 0xe3e5e7, metalness: 0.35, roughness: 0.5 }), // white exposed bar joists
    cncWhite: new MeshStandardMaterial({ side: DoubleSide, color: 0xe4e6e8, metalness: 0.25, roughness: 0.42 }),
    cncRed: new MeshStandardMaterial({ side: DoubleSide, color: 0xb82622, metalness: 0.25, roughness: 0.45 }),
    toolBlue: new MeshStandardMaterial({ side: DoubleSide, color: 0x24568a, metalness: 0.45, roughness: 0.4 }),
    magenta: new MeshStandardMaterial({ side: DoubleSide, color: 0x9b2d64, roughness: 0.9 }), // 2nd-floor studio accent seating
    glass: clearGlass,
    lightWarm: localLightWarm,
    light: localLightWarm,
  };
  const K = createInterior({
    baseY: 0, origin: [0, 0], yaw: 0, name: 'bechtel_interior',
    materials: intMats,
  });

  // Shell layer (K.shell, always drawn with the near LOD): everything seen through the storefronts, the showcase curtain
  // wall and the clerestory (slabs, accent walls, partitions, stair, LED strips, crane, trusses, ducts, clouds, light bars).
  // The loose equipment and furniture (HERO 4 onward) is K.group, shown by the loader near the building. Colliders unchanged.
  K.layer('shell');
  // ---- Ground-floor walkable slab (y = 0.03 m, seamless flush threshold through SW vestibule!) ----
  K.slab({ x0: -418.4, z0: -42.8, x1: -382.4, z1: -9.4 }, 0.03, { thick: 0.30, mat: 'floor', soffit: 'dark' });
  // Vestibule apron slab extending out to z = -8.45 so SW walk-in has 0 gap
  K.slab({ x0: -417.5, z0: -9.5, x1: -412.4, z1: -8.45 }, 0.03, { thick: 0.30, mat: 'floor', soffit: 'dark' });
  // South Gallery dark charcoal carpet runner (decorative top layer, no collider needed)
  K.box(K.buf('carpet'), -399.5, 0.035, -12.6, 23.0, 0.01, 5.4);

  // ---- Outer Perimeter Physics Colliders (with OPEN SW Vestibule Doorway & Open North Roll-Up Door!) ----
  // Vestibule outer walls (open doorway x = -415.7..-412.7 at z = -8.55, y = 0..3.05!)
  K.collide([[-417.45, -9.55], [-417.25, -9.55], [-417.25, -8.50], [-417.45, -8.50]], 0, 3.6); // west cheek
  K.collide([[-417.45, -8.65], [-415.70, -8.65], [-415.70, -8.45], [-417.45, -8.45]], 0, 3.6); // south-left fixed pane
  K.collide([[-415.70, -8.65], [-412.70, -8.65], [-412.70, -8.45], [-415.70, -8.45]], 3.05, 3.6, { noNav: true }); // vestibule lintel
  K.collide([[-412.70, -9.55], [-412.45, -9.55], [-412.45, -8.50], [-412.70, -8.50]], 0, 3.6); // east cheek
  // Swung-open glass entrance doors at SW vestibule doorway
  K.doubleGlassDoors([-415.65, -8.55], [-412.75, -8.55], { y0: 0.03, y1: 3.02, thick: 0.22 });
  K.navOpen.push([-414.2, -6.5, -414.2, -12.5, 2.8]); // nav corridor straight through SW vestibule

  // Main South Curtain Wall colliders (open gap x = -415.7..-412.7 for y = 0..3.05 so capsule walks straight in!)
  K.collide([[-418.7, -9.60], [-415.7, -9.60], [-415.7, -9.30], [-418.7, -9.30]], 0, 11.4);
  K.collide([[-415.7, -9.60], [-412.7, -9.60], [-412.7, -9.30], [-415.7, -9.30]], 3.05, 11.4, { noNav: true });
  K.collide([[-412.7, -9.60], [-386.4, -9.60], [-386.4, -9.30], [-412.7, -9.30]], 0, 11.4);

  // West perimeter colliders
  K.collide([[-418.75, -16.95], [-418.45, -16.95], [-418.45, -9.35], [-418.75, -9.35]], 0, 11.4);
  K.collide([[-418.00, -37.35], [-417.65, -37.35], [-417.65, -16.85], [-418.00, -16.85]], 0, 11.4);
  K.collide([[-416.65, -43.00], [-416.35, -43.00], [-416.35, -37.25], [-416.65, -37.25]], 0, 11.4);

  // North perimeter colliders (with open High Bay roll-up doorway x = -410.5..-407.0, y = 0..3.45!)
  K.collide([[-416.55, -43.05], [-410.50, -43.05], [-410.50, -42.75], [-416.55, -42.75]], 0, 11.4);
  K.collide([[-410.50, -43.05], [-407.00, -43.05], [-407.00, -42.75], [-410.50, -42.75]], 3.45, 11.4, { noNav: true });
  K.collide([[-407.00, -43.05], [-382.15, -43.05], [-382.15, -42.75], [-407.00, -42.75]], 0, 11.4);
  K.navOpen.push([-408.75, -44.8, -408.75, -40.5, 3.2]);

  // East & SE perimeter colliders
  K.collide([[-382.45, -42.95], [-382.15, -42.95], [-382.15, -10.65], [-382.45, -10.65]], 0, 11.4);
  K.collide([[-386.60, -10.85], [-382.15, -10.85], [-382.15, -10.55], [-386.60, -10.55]], 0, 11.4);
  K.collide([[-386.65, -10.80], [-386.35, -10.80], [-386.35, -9.30], [-386.65, -9.30]], 0, 11.4);

  // ---- Interior Accent Walls & Ground-Floor Glazed Shop Partitions ----
  // Teal vestibule accent wall on SW west interior + bright teal perforated acoustic wall in 103 High Bay (photo N33)
  K.box(K.buf('teal'), -418.25, 2.25, -13.2, 0.16, 4.4, 6.4);
  K.box(K.buf('teal'), -417.50, 2.40, -23.5, 0.22, 4.7, 11.5);
  // Warm oak interior pier columns along South Gallery (photo N29)
  for (const x of [-404.2, -398.5, -392.8]) {
    K.box(K.buf('oak'), x, 2.25, -10.1, 0.50, 4.4, 0.65);
  }

  // Glazed partition wall between South Gallery (1H01) and Gene Haas Manufacturing (103) east of central stair
  K.wallWithOpenings([-402.5, -15.8], [-390.8, -15.8], {
    y0: 0.03, y1: 4.50, thick: 0.20, mat: 'wall', revealMat: 'steel',
    doors: [{ u: 5.8, width: 2.6, y1: 2.8, glass: true }],
    windows: [{ u: 2.1, width: 3.0, y0: 0.6, y1: 3.9 }, { u: 9.4, width: 3.0, y0: 0.6, y1: 3.9 }],
  });

  // Glazed Hot Work / Weld Cell (103B) along West wall of High Bay (open doorway facing East into High Bay)
  K.wallWithOpenings([-417.5, -27.2], [-412.2, -27.2], {
    y0: 0.03, y1: 4.20, thick: 0.18, mat: 'wall', revealMat: 'steel',
    windows: [{ u: 2.6, width: 3.4, y0: 0.9, y1: 3.6 }],
  });
  K.wallWithOpenings([-412.2, -27.2], [-412.2, -33.2], {
    y0: 0.03, y1: 4.20, thick: 0.18, mat: 'wall', revealMat: 'steel',
    doors: [{ u: 3.0, width: 2.4, y1: 2.7 }],
  });
  K.wallWithOpenings([-412.2, -33.2], [-417.5, -33.2], {
    y0: 0.03, y1: 4.20, thick: 0.18, mat: 'wall', revealMat: 'steel',
    windows: [{ u: 2.6, width: 3.4, y0: 0.9, y1: 3.6 }],
  });

  // Glazed East Spine Conference (122) & Shop Bays (x = -390.8, z = -10.8..-35.0)
  K.wallWithOpenings([-390.8, -10.8], [-390.8, -17.5], {
    y0: 0.03, y1: 4.50, thick: 0.18, mat: 'wall', revealMat: 'steel',
    doors: [{ u: 3.2, width: 2.2, y1: 2.6, glass: true }],
    windows: [{ u: 5.4, width: 1.8, y0: 0.6, y1: 3.9 }],
  });
  K.wallWithOpenings([-390.8, -17.5], [-382.5, -17.5], {
    y0: 0.03, y1: 4.50, thick: 0.18, mat: 'wall', revealMat: 'steel',
    windows: [{ u: 4.1, width: 4.6, y0: 0.8, y1: 3.8 }],
  });
  K.wallWithOpenings([-390.8, -22.5], [-390.8, -36.5], {
    y0: 0.03, y1: 4.50, thick: 0.18, mat: 'wall', revealMat: 'steel',
    doors: [{ u: 4.0, width: 2.4, y1: 2.7 }],
    windows: [{ u: 9.8, width: 4.8, y0: 0.8, y1: 3.8 }],
  });

  // ---- Structural Steel Column Grid (High Bay & Studio) ----
  const gridCols = [
    [-410.2, -22.8], [-401.8, -22.8], [-393.5, -22.8],
    [-410.2, -29.8], [-401.8, -29.8], [-393.5, -29.8],
    [-410.2, -36.8], [-401.8, -36.8], [-393.5, -36.8],
  ];
  for (const [cx, cz] of gridCols) {
    // Oak-clad lower column wrap in 103 Manufacturing (photo N33), raw steel rising to roof trusses
    K.column(cx, cz, { square: true, size: 0.44, y0: 0.03, y1: 4.5, mat: cz > -31 ? 'oak' : 'steel' });
    K.column(cx, cz, { square: true, size: 0.40, y0: 4.5, y1: 11.1, mat: 'steel' });
  }
  // Sculptural raw hot-rolled steel column triad on 2nd-floor studio near SW cloud (photo N20/N22)
  for (const [cx, cz] of [[-413.4, -14.8], [-413.4, -12.6], [-403.5, -14.0]]) {
    K.column(cx, cz, { square: true, size: 0.42, y0: 4.80, y1: 11.1, mat: 'steel' });
  }

  // ---- HERO ANGLED CENTRAL STAIRCASE (1S01) -> 2ND-FLOOR MEZZANINE OVERLOOK (y = 4.80 m) ----
  // Ascends from South Gallery (-410.5, -13.2, y=0.03) angled 30 deg clockwise from North up to (-406.90, -19.44, y=4.80)!
  const stAngle = (30 * Math.PI) / 180;
  const stDir = [Math.sin(stAngle), -Math.cos(stAngle)]; // [0.5, -0.8660]
  const st = K.stairs({
    x: -410.5, z: -13.2, dir: stDir, width: 2.6, y0: 0.03, rise: 4.77, tread: 0.30, maxStep: 0.20,
    mat: 'oak', riserMat: 'steel', stringerMat: 'steel', railMat: 'metal', solidUnder: false,
  });
  // Flush upper landing bridge at y = 4.80 m extending cleanly from top step (u = st.length) into the 2nd-floor mezzanine slab!
  {
    const fx = stDir[0], fz = stDir[1], rx = fz, rz = -fx; // matches interior-kit.js r = [f[1], -f[0]]
    const hw = 1.45, u0 = st.length, u1 = st.length + 1.85;
    const Lc = (u, sd) => [-410.5 + fx * u + rx * sd, -13.2 + fz * u + rz * sd];
    const p0 = Lc(u0, -hw), p1 = Lc(u1, -hw), p2 = Lc(u1, hw), p3 = Lc(u0, hw);
    const B = K.buf('carpet'), Cs = K.buf('ceiling');
    B.q([p0[0], 4.80, p0[1]], [p1[0], 4.80, p1[1]], [p2[0], 4.80, p2[1]], [p3[0], 4.80, p3[1]]);
    Cs.q([p0[0], 4.50, p0[1]], [p3[0], 4.50, p3[1]], [p2[0], 4.50, p2[1]], [p1[0], 4.50, p1[1]]);
    K.collide([p0, p1, p2, p3], 4.50, 4.80, { surface: 'concrete', noNav: true, noProxy: true });
    // Connect east edge of landing cleanly to the east mezzanine slab (strictly north of step 24!)
    K.slab({ x0: -406.2, z0: -21.8, x1: -404.8, z1: -20.15 }, 4.80, { thick: 0.30, mat: 'carpet', soffit: 'ceiling' });
  }

  // warm LED strips under the mezzanine soffit (y 4.5): the lit ground floor seen through the 3rd St storefronts
  for (const z of [-10.7, -13.5, -16.3, -19.1]) for (let x = -416.4; x < -384.5; x += 4.4) {
    if (x > -413.5 && x < -403.8 && z < -11.5) continue; // stair atrium hole
    K.box(K.buf('lightWarm'), x, 4.46, z, 2.6, 0.06, 0.32);
  }
  // ---- 2nd-Floor Mezzanine Slab (y = 4.80 m) with High Bay Void + Central Stair Atrium Cutout ----
  // South Design Studio Mezzanine (z: -21.8..-9.5) with stair atrium hole (x: -412.3..-405.0, z: -20.2..-12.0)
  K.slab({ x0: -418.3, z0: -21.8, x1: -382.5, z1: -9.5 }, 4.80, {
    thick: 0.30, mat: 'carpet', soffit: 'ceiling', edge: 'steel',
    holes: [{ x0: -412.3, z0: -20.2, x1: -405.0, z1: -12.0 }],
  });
  // East Prototyping & 3D-Printing Mezzanine Wing (x: -390.8..-382.5, z: -42.6..-21.8)
  K.slab({ x0: -390.8, z0: -42.6, x1: -382.5, z1: -21.8 }, 4.80, {
    thick: 0.30, mat: 'carpet', soffit: 'ceiling', edge: 'steel',
  });

  // ---- Tempered Glass Guardrails around High Bay Overlook & Stair Atrium (y = 4.80..5.90 m) ----
  const railSeg = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.1) return;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux;
    const G = K.buf('glass'), St = K.buf('metal');
    G.q([a[0], 4.85, a[1]], [b[0], 4.85, b[1]], [b[0], 5.82, b[1]], [a[0], 5.82, a[1]]);
    K.beam(St, [a[0], 5.88, a[1]], [b[0], 5.88, b[1]], 0.055); // stainless top handrail
    K.beam(St, [a[0], 4.84, a[1]], [b[0], 4.84, b[1]], 0.06); // base shoe
    const posts = Math.max(2, Math.round(L / 2.0));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts, px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t;
      K.beam(St, [px, 4.80, pz], [px, 5.88, pz], 0.04);
    }
    const h = 0.06;
    K.collide([
      [a[0] - nx * h, a[1] - nz * h], [b[0] - nx * h, b[1] - nz * h],
      [b[0] + nx * h, b[1] + nz * h], [a[0] + nx * h, a[1] + nz * h],
    ], 4.80, 5.90, { surface: 'metal', noNav: true, noProxy: true });
  };
  // High Bay overlook glass balcony railing (looking North down onto the CNC shop & yellow gantry crane!)
  railSeg([-417.6, -21.75], [-390.8, -21.75]);
  // East mezzanine overlook glass railing (looking West down onto the High Bay!)
  railSeg([-390.85, -21.8], [-390.85, -42.4]);
  // Stair atrium glass guardrails (West, South, and East sides — North side stays open for landing entry!)
  railSeg([-412.25, -20.15], [-412.25, -12.05]);
  railSeg([-412.25, -12.05], [-405.05, -12.05]);
  railSeg([-405.05, -12.05], [-405.05, -18.55]);

  // ---- HERO 1: ICONIC YELLOW OVERHEAD BRIDGE GANTRY CRANE (High Bay 103/137) ----
  {
    const St = K.buf('steel'), Cr = K.buf('crane'), Dk = K.buf('dark');
    // Longitudinal steel runway I-beams along West & East sides of the High Bay (y = 9.25 m)
    for (const rx of [-416.6, -391.4]) {
      K.box(St, rx, 9.25, -31.8, 0.36, 0.45, 20.6); // web + flanges
      K.box(St, rx, 9.52, -31.8, 0.14, 0.10, 20.6); // crane rail top
      // Support brackets into perimeter/grid columns
      for (const rz of [-22.8, -29.8, -36.8, -41.5]) {
        K.box(St, rx + (rx < -400 ? -0.45 : 0.45), 8.95, rz, 0.90, 0.35, 0.35);
      }
    }
    // Bright safety-yellow double-girder bridge spanning across the entire High Bay (x: -416.7..-391.3, z = -31.5)
    const cz = -31.5;
    K.box(Cr, -404.0, 9.95, cz - 0.55, 25.4, 0.72, 0.28); // North box girder
    K.box(Cr, -404.0, 9.95, cz + 0.55, 25.4, 0.72, 0.28); // South box girder
    // End-truck bogies riding on the runway rails
    for (const ex of [-416.6, -391.4]) K.box(Cr, ex, 9.72, cz, 0.55, 0.42, 2.2);
    // Yellow walkway grating & cross-bracing between girders
    for (let gx = -414; gx <= -394; gx += 4) K.box(Cr, gx, 10.22, cz, 0.20, 0.14, 1.1);
    // Motorized black hoist trolley + coiled cable + yellow/black hook block hanging over the High Bay
    const hx = -404.8;
    K.box(Dk, hx, 10.25, cz, 1.45, 0.55, 1.35); // trolley frame + winch drum
    K.box(Dk, hx, 9.65, cz, 0.55, 0.65, 0.55); // gear housing
    K.beam(Dk, [hx - 0.08, 9.35, cz], [hx - 0.08, 6.65, cz], 0.035); // hoist wire rope 1
    K.beam(Dk, [hx + 0.08, 9.35, cz], [hx + 0.08, 6.65, cz], 0.035); // hoist wire rope 2
    K.box(Cr, hx, 6.45, cz, 0.42, 0.48, 0.26); // safety-yellow pulley sheave block
    K.box(Dk, hx, 6.10, cz, 0.18, 0.26, 0.10); // forged steel hook
  }

  // ---- HERO 2: ROOF TRUSSES & EXPOSED SILVER SPIRAL HVAC DUCTS ----
  K.trussBay({ x0: -417.0, z0: -42.2, x1: -391.2, z1: -21.8 }, 10.35, { depth: 0.85, spacing: 5.1, mat: 'truss', member: 0.10 });
  K.trussBay({ x0: -417.5, z0: -21.2, x1: -383.0, z1: -10.2 }, 10.35, { depth: 0.80, spacing: 5.5, mat: 'truss', member: 0.09 });
  // Cylindrical galvanized silver spiral HVAC ducts (built as 10-sided octagonal/decagonal tubes!)
  const ductRun = (p0, p1, rad = 0.36) => {
    const B = K.buf('duct'), seg = 10;
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    const L = Math.hypot(dx, dy, dz); if (L < 0.05) return;
    const ux = dx / L, uy = dy / L, uz = dz / L;
    let rx = -uz, ry = 0, rz = ux;
    if (Math.hypot(rx, ry, rz) < 0.01) { rx = 1; ry = 0; rz = 0; }
    const rl = Math.hypot(rx, ry, rz); rx /= rl; ry /= rl; rz /= rl;
    const tx = ry * uz - rz * uy, ty = rz * ux - rx * uz, tz = rx * uy - ry * ux;
    const pt = (p, a) => [p[0] + (rx * Math.cos(a) + tx * Math.sin(a)) * rad, p[1] + (ry * Math.cos(a) + ty * Math.sin(a)) * rad, p[2] + (rz * Math.cos(a) + tz * Math.sin(a)) * rad];
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      B.q(pt(p0, a0), pt(p1, a0), pt(p1, a1), pt(p0, a1));
    }
  };
  ductRun([-415.5, 9.75, -12.0], [-385.0, 9.75, -12.0], 0.38); // South showcase spiral duct (photo 01 & N22)
  ductRun([-413.2, 9.85, -41.5], [-413.2, 9.85, -17.5], 0.36); // West High Bay duct (photo N33)
  ductRun([-394.8, 9.85, -41.5], [-394.8, 9.85, -17.5], 0.36); // East High Bay duct
  ductRun([-413.2, 9.85, -24.5], [-394.8, 9.85, -24.5], 0.30); // Cross-duct

  // ---- HERO 3: CIRCULAR DROPPED WHITE ACOUSTIC CEILING CLOUDS (2nd-floor studio, photo 01 & N20/N22) ----
  const addCloud = (cx, cz, rad = 4.2, yBot = 8.40, thick = 0.42) => {
    const B = K.buf('cloud'), Lm = K.buf('lightWarm'), seg = 24;
    const yTop = yBot + thick;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * rad, cz + Math.sin(a0) * rad], p1 = [cx + Math.cos(a1) * rad, cz + Math.sin(a1) * rad];
      B.q([p0[0], yBot, p0[1]], [p1[0], yBot, p1[1]], [p1[0], yTop, p1[1]], [p0[0], yTop, p0[1]]); // outer drum rim
      B.tri([cx, yBot, cz], [p1[0], yBot, p1[1]], [p0[0], yBot, p0[1]], [0, 0], [1, 0], [0, 1]); // soffit
      B.tri([cx, yTop, cz], [p0[0], yTop, p0[1]], [p1[0], yTop, p1[1]], [0, 0], [1, 0], [0, 1]); // top
    }
    // Recessed warm LED downlight discs on the cloud soffit
    for (let r = 1.6; r <= 3.3; r += 1.7) {
      const n = r < 2 ? 4 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        K.box(Lm, cx + Math.cos(a) * r, yBot - 0.015, cz + Math.sin(a) * r, 0.24, 0.02, 0.24);
      }
    }
  };
  addCloud(-410.0, -14.2, 4.1, 8.45, 0.42);
  addCloud(-396.2, -14.2, 4.3, 8.45, 0.42);

  K.layer('');
  // ---- HERO 4: MAKERSPACE WORKBENCHES, CNC ROUTER, 3D PRINTERS, LASER CUTTERS & SHOP EQUIPMENT ----
  // Rows of interior-kit makerspaceBench workbenches in Gene Haas Manufacturing (103) — generous aisles >= 2.5 m!
  K.makerspaceBench(-407.0, -25.8, { yaw: 0, len: 2.6 });
  K.makerspaceBench(-403.5, -25.8, { yaw: 0, len: 2.6 });
  K.makerspaceBench(-397.8, -25.8, { yaw: 0, len: 2.6 });
  K.makerspaceBench(-407.0, -33.5, { yaw: Math.PI, len: 2.6 });
  K.makerspaceBench(-397.8, -33.5, { yaw: Math.PI, len: 2.6 });
  K.makerspaceBench(-414.2, -38.0, { yaw: Math.PI / 2, len: 2.8 });

  // Haas CNC Gantry Router (3.2 x 2.2 m bed + gantry bridge + control pedestal, photo N33)
  {
    const cx = -409.5, cz = -20.5;
    K.box(K.buf('cncWhite'), cx, 0.55, cz, 3.2, 1.05, 2.2); // machine base
    K.box(K.buf('wood'), cx, 1.12, cz, 2.9, 0.08, 1.9);     // spoilboard bed
    K.box(K.buf('cncWhite'), cx - 0.3, 1.65, cz, 0.45, 1.10, 2.45); // moving gantry bridge
    K.box(K.buf('cncRed'), cx - 0.3, 2.15, cz, 0.48, 0.14, 2.48);   // Haas red stripe
    K.box(K.buf('dark'), cx + 1.85, 0.95, cz + 0.65, 0.55, 1.65, 0.50); // CNC control console
    K.collide([[cx - 1.65, cz - 1.15], [cx + 2.15, cz - 1.15], [cx + 2.15, cz + 1.15], [cx - 1.65, cz + 1.15]], 0.03, 1.5, { surface: 'metal' });
  }

  // Delta Table Saw + Blue Rolling Tool Chests (photo N33)
  {
    const sx = -414.2, sz = -21.2;
    K.box(K.buf('steel'), sx, 0.48, sz, 1.8, 0.90, 1.1);
    K.box(K.buf('dark'), sx, 0.95, sz, 1.9, 0.06, 1.2);
    K.collide([[sx - 0.95, sz - 0.6], [sx + 0.95, sz - 0.6], [sx + 0.95, sz + 0.6], [sx - 0.95, sz + 0.6]], 0.03, 1.0, { surface: 'metal' });
    // Blue rolling tool chests
    for (const [tx, tz] of [[-414.8, -24.5], [-400.2, -21.0], [-395.2, -29.8]]) {
      K.box(K.buf('toolBlue'), tx, 0.52, tz, 1.35, 0.96, 0.68);
      K.box(K.buf('wood'), tx, 1.03, tz, 1.40, 0.06, 0.72);
      K.collide([[tx - 0.70, tz - 0.36], [tx + 0.70, tz - 0.36], [tx + 0.70, tz + 0.36], [tx - 0.70, tz + 0.36]], 0.03, 1.06, { surface: 'metal' });
    }
  }

  // CNC / 3D-Printer / Laser-Cutter Enclosures (along East wall of High Bay & North-East shop)
  const addEnclosure = (ex, ez, w, d, h, yBase = 0.03) => {
    K.box(K.buf('dark'), ex, yBase + 0.45, ez, w, 0.90, d); // cabinet base
    K.box(K.buf('cncWhite'), ex, yBase + 0.90 + h * 0.5, ez, w - 0.06, h, d - 0.06); // enclosure body
    K.box(K.buf('glass'), ex - w * 0.48, yBase + 0.90 + h * 0.55, ez, 0.04, h * 0.72, d * 0.78); // clear front hood
    K.box(K.buf('light'), ex, yBase + 0.90 + h * 0.85, ez, w * 0.5, 0.05, d * 0.5); // interior build-chamber LED
    K.collide([[ex - w / 2, ez - d / 2], [ex + w / 2, ez - d / 2], [ex + w / 2, ez + d / 2], [ex - w / 2, ez + d / 2]], yBase, yBase + 0.90 + h, { surface: 'metal' });
  };
  addEnclosure(-392.2, -19.2, 1.3, 2.0, 0.95); // laser cutter 1
  addEnclosure(-392.2, -21.8, 1.3, 2.0, 0.95); // laser cutter 2
  addEnclosure(-392.2, -33.2, 1.2, 1.8, 1.05); // enclosed 3D printer bank 1
  addEnclosure(-392.2, -35.6, 1.2, 1.8, 1.05); // enclosed 3D printer bank 2

  // Check-in reception counter inside 103 near gallery entry (photo N33)
  {
    const rx = -402.0, rz = -17.6;
    K.box(K.buf('wall'), rx, 0.55, rz, 2.6, 1.04, 0.75);
    K.box(K.buf('oak'), rx, 1.09, rz, 2.68, 0.06, 0.82);
    K.collide([[rx - 1.34, rz - 0.41], [rx + 1.34, rz - 0.41], [rx + 1.34, rz + 0.41], [rx - 1.34, rz + 0.41]], 0.03, 1.12, { surface: 'wood' });
  }

  // South Gallery collaboration tables + SE Conference 122 table
  K.studyTables({ x0: -401.0, z0: -14.2, x1: -391.5, z1: -10.8 }, { cols: 2, rows: 1, tableW: 2.0, tableD: 0.95, gapX: 2.2 });
  K.studyTables({ x0: -389.4, z0: -16.2, x1: -383.6, z1: -12.0 }, { cols: 1, rows: 1, tableW: 3.4, tableD: 1.3, mat: 'oak' });

  // ---- 2nd-Floor Design Studio & East Prototyping Lab Furnishings (y = 4.80 m) ----
  const addStudioTable = (tx, tz, tw = 2.0, td = 1.0, accent = 'teal') => {
    const y = 4.80;
    K.box(K.buf('wall'), tx, y + 0.74, tz, tw, 0.05, td);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.box(K.buf('steel'), tx + sx * (tw / 2 - 0.08), y + 0.36, tz + sz * (td / 2 - 0.08), 0.05, 0.72, 0.05);
    for (const sz of [-1, 1]) for (const sx of [-0.45, 0.45]) {
      K.box(K.buf(accent), tx + sx * tw * 0.5, y + 0.45, tz + sz * (td / 2 + 0.35), 0.45, 0.06, 0.42);
      K.box(K.buf(accent), tx + sx * tw * 0.5, y + 0.74, tz + sz * (td / 2 + 0.54), 0.45, 0.52, 0.05);
    }
    K.collide([[tx - tw / 2, tz - td / 2], [tx + tw / 2, tz - td / 2], [tx + tw / 2, tz + td / 2], [tx - tw / 2, tz + td / 2]], y, y + 0.78, { surface: 'wood', noNav: true, noProxy: true });
  };
  addStudioTable(-415.2, -12.5, 2.2, 1.0, 'magenta');
  addStudioTable(-415.2, -17.5, 2.2, 1.0, 'teal');
  addStudioTable(-399.5, -13.0, 2.4, 1.1, 'teal');
  addStudioTable(-393.5, -13.0, 2.4, 1.1, 'magenta');
  addStudioTable(-396.5, -17.8, 2.4, 1.0, 'teal');
  // 2nd-floor East Prototyping Lab 3D printer enclosures
  addEnclosure(-384.2, -25.0, 1.3, 2.0, 0.90, 4.80);
  addEnclosure(-384.2, -29.0, 1.3, 2.0, 0.90, 4.80);
  addEnclosure(-384.2, -33.5, 1.3, 2.0, 0.90, 4.80);

  // ---- Suspended Linear LED Light Bars + PointLights ----
  for (const [lx, ly, lz, len] of [
    [-405.5, 4.15, -12.4, 4.2], [-395.5, 4.15, -12.4, 4.2],
    [-409.5, 8.65, -24.5, 6.0], [-398.5, 8.65, -24.5, 6.0],
    [-409.5, 8.65, -35.5, 6.0], [-398.5, 8.65, -35.5, 6.0],
  ]) {
    K.inShell(() => K.box(K.buf('light'), lx, ly, lz, len, 0.08, 0.14));
  }
  // Balanced interior lighting (visible within 55 m via hifi/hotspots.js)
  K.light(-414.2, 3.8, -11.8, { color: 0xfff2dc, intensity: 12, distance: 16 }); // SW vestibule warm entry glow
  K.light(-397.5, 3.9, -12.5, { color: 0xfff2dc, intensity: 14, distance: 18 }); // South Gallery
  K.light(-408.0, 8.4, -24.5, { color: 0xf4f8ff, intensity: 20, distance: 24 }); // High Bay 103
  K.light(-398.0, 8.4, -24.5, { color: 0xf4f8ff, intensity: 18, distance: 24 }); // High Bay 103 East
  K.light(-404.0, 11.8, -32.0, { color: 0xeaf3ff, intensity: 24, distance: 28 }); // Clerestory Monitor daylight fill
  K.light(-410.0, 8.1, -14.2, { color: 0xfff0d8, intensity: 16, distance: 18 }); // 2nd-floor SW cloud
  K.light(-396.2, 8.1, -14.2, { color: 0xfff0d8, intensity: 16, distance: 18 }); // 2nd-floor SE cloud
  K.light(-386.5, 8.0, -29.0, { color: 0xf4f8ff, intensity: 14, distance: 18 }); // 2nd-floor East Prototyping Lab

  // Register full interior camera containment box for interior env / rain masking
  K.interior({ x0: -418.4, z0: -42.8, x1: -382.4, z1: -9.4 }, 0, 12.2);

  // ================================================================
  // 8. FAR LOD
  // ================================================================
  // brick mass (N/E/NW) with corrugated screen band, silver W rainscreen + clerestory, S/W1 curtain wall, roof + monitor
  k.prism('brickDeep', RING, 0, 9.2, BK, { far: true, top: false });
  k.prism('corrugated', RING, 9.2, HF - 0.3, A, { far: true, top: false });
  fillPoly(k.f('roofFlat'), RING, HF - 0.3, 0.3);
  {
    const B = k.f('glassStair'), P = S.P, Pn = k.f('panelBig'), o = 0.06;
    const fq = (Bq, f, s0, y0, s1, y1) => k.quad(Bq, f, s0, y0, s1, y1, o, Bq === B ? 0.33 : A);
    B.q(P(1.3, BAND, 0.05), P(30.2, BAND, 0.05), P(30.2, H, 0.05), P(1.3, H, 0.05));
    B.q(P(1.3, 0, 0.05), P(30.2, 0, 0.05), P(30.2, GB, 0.05), P(1.3, GB, 0.05));
    k.f('charcoal').q(P(0, GB, 0.06), P(30.2, GB, 0.06), P(30.2, BAND, 0.06), P(0, BAND, 0.06));
    k.f('pier').q(P(0, 0, 0.06), P(1.3, 0, 0.06), P(1.3, GB, 0.06), P(0, GB, 0.06));
    fq(Pn, S, 0, H, L, HF - 0.3); fq(Pn, S, 30.2, 0, L, H); fq(Pn, S, 0, BAND, 1.3, H);
    fq(B, W1, 0, BAND, W1.L, H); fq(Pn, W1, 0, H, W1.L, HF - 0.3); fq(k.f('pier'), W1, 0, 0, W1.L, BAND);
    fq(Pn, W2, 0, 0, W2.L, 8.3); fq(B, W2, 0.2, 8.3, W2.L - 0.9, 11.25); fq(Pn, W2, 0, 11.25, W2.L, HF - 0.3);
  }
  k.prism('glassStair', MON, HF, HF + 1.95, 1, { far: true });

  // young street trees in grates (photos 01/03: thin ~5 m trees, not the mature canopy of the generic street rows)
  const trees = buildWalkTrees({ trees: [[-408.6, -6.9], [-393.0, -6.9], [-421.6, -18.0], [-421.6, -31.0]].map(([x, z], i) => ({ x, z, sp: i < 2 ? 'locust' : 'linden', scale: 0.4 + i * 0.015 })) });
  trees.name = 'bechtel_trees';
  const fin = K.finish();
  const packPlainMeshes = (parent, matSet, matOpts, castShadow) => {
    const pick = parent.children.filter(
      (m) => m.isMesh && matSet.has(m.material) && m.geometry && !m.geometry.index && m.geometry.attributes.position && m.geometry.attributes.normal && m.geometry.attributes.uv && m.position.lengthSq() === 0 && m.rotation.x === 0 && m.rotation.y === 0 && m.rotation.z === 0,
    );
    if (pick.length < 2) return;
    let total = 0;
    for (const m of pick) total += m.geometry.attributes.position.count;
    const pos = new Float32Array(total * 3), nrm = new Float32Array(total * 3), uv = new Float32Array(total * 2), col = new Float32Array(total * 3);
    let vo = 0;
    for (const m of pick) {
      const g = m.geometry, n = g.attributes.position.count, c = m.material.color;
      pos.set(g.attributes.position.array, vo * 3);
      nrm.set(g.attributes.normal.array, vo * 3);
      uv.set(g.attributes.uv.array, vo * 2);
      const srcCol = g.attributes.color?.array;
      for (let i = 0; i < n; i++) {
        const k = (vo + i) * 3;
        col[k] = srcCol ? srcCol[i * 3] * c.r : c.r;
        col[k + 1] = srcCol ? srcCol[i * 3 + 1] * c.g : c.g;
        col[k + 2] = srcCol ? srcCol[i * 3 + 2] * c.b : c.b;
      }
      vo += n;
      parent.remove(m);
      g.dispose();
    }
    const mg = new BufferGeometry();
    mg.setAttribute('position', new Float32BufferAttribute(pos, 3));
    mg.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
    mg.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    mg.setAttribute('color', new Float32BufferAttribute(col, 3));
    mg.computeBoundingSphere();
    const mm = new Mesh(mg, new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, ...matOpts }));
    mm.castShadow = castShadow;
    mm.receiveShadow = true;
    parent.add(mm);
  };
  // Pack untextured static material buckets & skip outdoor directional shadow casting on enclosed indoor geometry / flat decals
  packPlainMeshes(K.shell, new Set([intMats.steel, intMats.crane, intMats.duct, intMats.truss]), { metalness: 0.5, roughness: 0.42 }, false);
  packPlainMeshes(K.shell, new Set([intMats.carpet, intMats.cloud]), { roughness: 0.88 }, false);
  packPlainMeshes(K.group, new Set([intMats.cncWhite, intMats.cncRed, intMats.toolBlue, intMats.steel]), { metalness: 0.35, roughness: 0.43, userData: { interior: true } }, false);
  packPlainMeshes(K.group, new Set([intMats.oak, intMats.teal, intMats.magenta, intMats.wall]), { roughness: 0.82, emissive: 0x241c14, userData: { interior: true } }, false);
  for (const m of K.shell.children) {
    if (m.isMesh && m.material !== intMats.floor) m.castShadow = false;
  }
  for (const m of K.group.children) {
    if (m.isMesh) m.castShadow = false;
  }
  const extNoShadow = new Set([M.walk, M.mulch, M.grass, M.grassGreen, M.redShrub, M.screenGlow]);
  const { group, near, tris, trisFar, drawsFar } = k.finish(ID, [-400, -26], 250, (cam) => trees.update?.(cam));
  packPlainMeshes(near, new Set([M.charcoal, M.dark, M.stairFrame, M.frame, M.iron]), { metalness: 0.4, roughness: 0.52 }, true);
  packPlainMeshes(near, new Set([M.trim, M.roofFlat, M.woodPier, M.hydrant, M.wood]), { roughness: 0.8 }, true);
  for (const m of near.children) {
    if (m.isMesh && extNoShadow.has(m.material)) m.castShadow = false;
  }
  const nearDraws = near.children.filter((c) => c.isMesh).length;
  near.add(K.shell, K.group);
  group.add(trees);

  return {
    id: ID,
    replaces: ['way/693623661'],
    footprints: [RING],
    // own ground strips: 3rd St verge + Russell St verge (drops the generic mature street trees that hid the facades)
    clear: [RING, [[-438, -9.6], [-380, -9.6], [-380, -1.5], [-438, -1.5]], [[-427, -45], [-418.7, -45], [-418.7, -9.3], [-427, -9.3]]],
    // paving the near-camera grass tufts stay off: 3rd St sidewalk + vestibule apron, Russell St sidewalk, beds
    noGrass: [[[-437.6, -11.0], [-380.0, -11.0], [-380.0, -5.9], [-437.6, -5.9]], [[-424.4, -43.4], [-418.0, -43.4], [-418.0, -9.0], [-424.4, -9.0]]],
    group,
    solids: fin.solids,
    boxes: fin.boxes,
    interiorBoxes: fin.interiorBoxes,
    lights: fin.lights,
    navOpen: fin.navOpen,
    stats: { tris: tris + fin.tris, trisFar, draws: nearDraws + K.shell.children.length + K.group.children.length, drawsFar, interiorTris: fin.tris - fin.shellTris, shellTris: fin.shellTris },
    // loose equipment shown by the loader within 60 m, or through the SW vestibule / north roll-up door within 80 m
    interior: { group: K.group, show: 60, see: 80, entrances: [[-414.2, -8.55], [-408.75, -43.0]] },
    view: { x: VP[0], z: VP[1], yaw: Math.atan2(-(VT[0] - VP[0]), -(VT[1] - VP[1])) },
    update() {},
  };
}
