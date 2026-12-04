// Marc and Sharon Hagle Hall (Purdue HAGL, OSM way/960201468, Browning Day, 2022): home of Purdue Bands & Orchestras at
// 3rd St & Russell St. alt/academic-eng rebuild (docs/alt/academic-eng/hagle.md), from reference/hifi-v2/exteriors/hagle/.
// Massing: a 4-storey brick block (orange-brown running bond over a 4.5 m Indiana limestone ground storey, limestone band
// under L4, limestone frieze + cornice) with a NW limestone drum carrying an 8-column silver curtain wall (ground floor
// clear, showing the World's Largest Drum), a full-height glazed entry strip on 3rd St with the grey HAGLE HALL canopy, and a
// single thin dark roof plane that tilts up to a sharp prow over the drum (light soffit with downlights, glass clerestory
// under it). West (Russell St): recessed glazed slots with black box canopies and the "TAKE YOUR NEXT SMALL STEP" banner over
// a carved limestone panel. South/East: windows on L2 and L4 only (blind L3 rehearsal floor), louvred service enclosure,
// grey service door, full-height east stair slot. Site: triangle-paver raised intersection, walks, beds, planters, lamps.
import { DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, CylinderGeometry, BoxGeometry, Vector2 } from 'three';
import { Kit, materials, brickRunTex, stoneTex, seamPanelTex, triPaverTex, bandsBannerTex, carvedPanelTex, bigDrumHeadTex, louvreTex, plane3 } from './lib/alt-academic-eng-west-kit.js';
import { parallaxGlassMaterial, clearArchGlassMaterial } from './lib/glass.js';
import { rng, fillPoly } from './lib/common.js';
import { buildWalkTrees } from '../env/trees.js';

const ID = 'hagle';
const RING = [
  [-410.2, 12.8], [-410.9, 11.8], [-412.6, 10.4], [-414.5, 10.2], [-416.2, 10.5],
  [-417.8, 11.3], [-418.9, 12.7], [-419.1, 20.9], [-420.35, 20.9], [-420.4, 38.2],
  [-385.0, 38.8], [-384.6, 13.2],
];
// (OSM puts a 1.2 m jog in the west face at z 27.7; photos 06/07 show one straight banner block from the NW slot to the SW
// corner, standing ~1.2 m proud of the drum flank, so the jog is moved to the slot at z 20.9.)
const DC = [-414.4, 14.9], DR = 4.85, D2R = Math.PI / 180; // NW limestone drum centre & radius
const DT = 16.2; // drum stone top
// storey lines (photo 01 / 08): ground limestone storey + belt, L2-L4 windows, limestone band under L4, frieze + cornice
const Y = { st0: 0.5, st1: 3.7, b0: 4.1, b1: 4.5, l2: [4.85, 7.55], l3: [8.55, 11.25], bd0: 11.95, bd1: 12.45, l4: [12.85, 15.05], fr0: 15.5, fr1: 16.35, top: 16.8 };
const KB = 1 / 2.4, KL = 1 / 4.8; // uv scales: brick tile 2.4 m, stone tile 4.8 m
// prow roof plane: nearly level, rising gently to the NW prow and tucking under the brick wing's parapet at its east end
// (photo 01: the fascia meets the strip just below the wing cornice; photos 06/07: the edges read level, thin clerestory)
const RA = [-421.2, 18.35, 8.9], RB = [-406.0, 16.6, 11.0], RD = [-420.6, 17.95, 20.9];
const roofY = plane3(RA, RB, RD), RTH = 0.34;
const RC = [-406.0, roofY(-406.0, 17.6), 17.6];
const under = (x, z) => roofY(x, z) - RTH;

export async function build(G = {}, zone = {}) {
  void G; void zone;
  const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const POFF = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };
  // photo-sampled colours: sunlit brick ~ (145,104,86), shaded (118,85,70); limestone warm grey-buff
  // round 6 (owner): warmer orange-red brick, cream limestone drum (the shaded NW faces read grey-blue under the noon sky)
  const BRK = brickRunTex({ key: 'hagle6b', seed: 41, mortar: [196, 186, 170], pal: [[216, 112, 64], [204, 102, 58], [226, 128, 74], [194, 96, 56], [212, 120, 70], [186, 92, 54], [230, 140, 88], [218, 108, 62], [200, 114, 70]] });
  const LIM = stoneTex({ key: 'hagleLime6', base: [224, 212, 188], tile: 4.8, bw: 1.6, bh: 0.8, seed: 17 });
  const DRM = stoneTex({ key: 'hagleDrum6b', base: [240, 230, 208], tile: 4.8, bw: 1.6, bh: 0.96, vary: 7, seed: 19 });
  const SOF = seamPanelTex({ key: 'hagleSoffit', base: [134, 138, 143], tile: 4.8, pw: 0.6, ph: 2.4, seed: 23 });
  const glass = (o) => parallaxGlassMaterial({ strength: 1.05, fresnel: 1.2, ...o });
  const M = materials({
    brick: S({ map: BRK.map, normalMap: BRK.normal, normalScale: new Vector2(0.9, 0.9), roughness: 0.9, emissive: 0x1c0a04 }),
    revB: S({ color: 0xa8684a, roughness: 0.9 }),
    lime: S({ map: LIM.map, normalMap: LIM.normal, normalScale: new Vector2(0.8, 0.8), roughness: 0.82, emissive: 0x16110a }),
    // a faint warm self-light keeps the shaded drum cream instead of sky-blue grey
    drumStone: S({ map: DRM.map, normalMap: DRM.normal, normalScale: new Vector2(0.7, 0.7), color: 0xfff6e6, roughness: 0.8, emissive: 0x50422a, emissiveMap: DRM.map }),
    limeTrim: S({ color: 0xe0d4ba, roughness: 0.8 }),
    mull: S({ color: 0xc8ced4, metalness: 0.55, roughness: 0.28 }), // silver curtain-wall frames (drum)
    mullD: S({ color: 0x41474d, metalness: 0.5, roughness: 0.4 }), // darker strip / clerestory frames
    frame: S({ color: 0x2b2e32, metalness: 0.45, roughness: 0.45 }), // charcoal punched-window frames
    spandrel: S({ color: 0x2e3338, metalness: 0.35, roughness: 0.5 }),
    glass: glass({ color: 0x4c6a88, room: [3.2, 4.0, 5.0], lit: 0.22, warm: [1.0, 0.82, 0.55], wall: [0.5, 0.5, 0.5], seed: 53, name: 'hagle_win_parallax' }),
    // round 6 (owner): brighter, more mirror-like sky-blue drum glass; the interior only glimmers through
    glassDrum: glass({ color: 0xa8d8ff, params: { metalness: 0.62, roughness: 0.02, emissive: 0x3d78b4 }, envMapIntensity: 3.4, room: [3.4, 4.2, 6.0], lit: 0.25, warm: [1.0, 0.83, 0.55], wall: [0.42, 0.46, 0.52], floor: [0.1, 0.11, 0.13], strength: 0.22, fresnel: 2.4, seed: 51, name: 'hagle_drum_parallax' }),
    glassStrip: glass({ color: 0x6f9fd0, params: { metalness: 0.5, roughness: 0.03, emissive: 0x1f4670 }, envMapIntensity: 2.6, room: [3.0, 4.2, 5.0], lit: 0.3, warm: [1.0, 0.84, 0.58], wall: [0.45, 0.47, 0.5], strength: 0.45, fresnel: 2.0, seed: 57, name: 'hagle_strip_parallax' }),
    glassClere: glass({ color: 0x34495c, room: [3.6, 3.2, 5.5], lit: 0.3, warm: [1.0, 0.84, 0.56], wall: [0.5, 0.5, 0.5], strength: 0.9, fresnel: 1.4, seed: 59, name: 'hagle_clere_parallax' }),
    glassStore: glass({ color: 0x5d7283, room: [3.6, 3.4, 6.0], lit: 0.45, warm: [1.0, 0.82, 0.52], wall: [0.66, 0.62, 0.56], strength: 1.1, seed: 61, name: 'hagle_store_parallax' }),
    glassClear: clearArchGlassMaterial({ tint: 0xc4d6de, minAlpha: 0.12, maxAlpha: 0.72, envMapIntensity: 1.4, name: 'hagle_clear_glass' }),
    roofTop: S({ color: 0x3b3e42, metalness: 0.35, roughness: 0.6 }),
    fascia: S({ color: 0x2a2e33, metalness: 0.55, roughness: 0.38 }),
    soffit: S({ map: SOF.map, normalMap: SOF.normal, metalness: 0.3, roughness: 0.5 }),
    canopyG: S({ color: 0x878c91, metalness: 0.5, roughness: 0.42 }), // HAGLE HALL canopy (grey metal panel box)
    canopyK: S({ color: 0x1d2024, metalness: 0.45, roughness: 0.45 }), // black box canopies (west slots)
    louvre: S({ map: louvreTex({ key: 'hagle' }), metalness: 0.4, roughness: 0.5 }),
    serviceDoor: S({ color: 0x9a9ea2, metalness: 0.35, roughness: 0.55 }),
    bronze: S({ color: 0x5e4a33, metalness: 0.65, roughness: 0.4 }),
    tri: S({ map: triPaverTex({ key: 'hagle', W: 13.4, H: 14.8, tri: 0.78 }), roughness: 0.95, ...POFF }),
    intFloor: S({ color: 0x8e8a84, roughness: 0.35, metalness: 0.05 }),
    intCeil: S({ color: 0xe6e2da, emissive: 0x4a463e, roughness: 0.9 }),
    intWall: S({ color: 0xd8cdb8, emissive: 0x2c261c, roughness: 0.85 }),
    intDark: S({ color: 0x2a2624, roughness: 0.7 }),
    drumShell: S({ color: 0x15161a, metalness: 0.5, roughness: 0.3 }),
    gold: S({ color: 0xc9a34e, metalness: 0.75, roughness: 0.35 }),
  });
  M.mull.userData.campusProbe = true; M.fascia.userData.campusProbe = true;
  const k = new Kit(M);
  const F = (a, b) => k.face(a, b, RING);
  const sx = (f, x, z) => k.sAt(f, x, z);
  const R = rng(7);

  // ================================================================================================================
  // 1. BRICK FACADES
  // ================================================================================================================
  const ROWS = { l2: Y.l2, l3: Y.l3, l4: Y.l4 };
  // groups: [centre s, count, width, gap, cols, rows[], bay]
  function facade(f, { groups = [], rows = ['l2', 'l3', 'l4'], store = [], doors = [], slot = null, blind = false, band = true } = {}) {
    const holes = [], wins = [];
    for (const [c, n, w = 0.95, gap = 0.8, cols = 1, rs = rows, bay = false] of groups) {
      const tw = n * w + (n - 1) * gap;
      for (let i = 0; i < n; i++) {
        const a = c - tw / 2 + i * (w + gap);
        for (const r of rs) { const [y0, y1] = ROWS[r]; holes.push([a, y0, a + w, y1]); wins.push([a, y0, a + w, y1, cols, bay]); }
      }
    }
    for (const [a, b] of store) holes.push([a, Y.st0, b, Y.st1]);
    for (const [a, b] of doors) holes.push([a, 0, b, 2.4]);
    if (slot) holes.push([slot[0], 0, slot[1], Y.top - 0.5]);
    k.wall('lime', f, 0, Y.b1, KL, holes);
    k.wall('brick', f, Y.b1, Y.fr0, KB, holes);
    k.wall('lime', f, Y.fr0, Y.top, KL, holes);
    for (const [a, y0, b, y1, cols, bay] of wins) {
      k.win(f, a, y0, b, y1, { dep: 0.22, cols, rowsAt: [y1 - 0.72], fw: 0.07, frame: 'frame', rev: 'revB', sill: 'limeTrim', sillH: 0.1, sillO: 0.06, glass: 'glass' });
      k.slab('brick', f, a - 0.1, y1, b + 0.1, y1 + 0.2, 0, 0.02, KB); // soldier-course head
      if (bay) { // projecting charcoal surround (3rd St wing, next to the glazed strip)
        k.slab('frame', f, a - 0.18, y0 - 0.18, a, y1 + 0.18, 0, 0.26); k.slab('frame', f, b, y0 - 0.18, b + 0.18, y1 + 0.18, 0, 0.26);
        k.slab('frame', f, a, y1, b, y1 + 0.18, 0, 0.26); k.slab('frame', f, a, y0 - 0.18, b, y0, 0, 0.26);
      }
    }
    for (const [a, b] of store) {
      k.win(f, a, Y.st0, b, Y.st1, { dep: 0.18, cols: Math.max(2, Math.round((b - a) / 1.3)), rowsAt: [Y.st1 - 0.8], fw: 0.07, frame: 'frame', rev: 'lime', sill: null, glass: 'glassStore' });
    }
    for (const [a, b] of doors) { // flush light-grey hollow-metal service doors (photo 08)
      k.quad(k.b('serviceDoor'), f, a, 0.02, b, 2.4, -0.1);
      k.slab('frame', f, a - 0.06, 0, a, 2.46, -0.1, 0.02); k.slab('frame', f, b, 0, b + 0.06, 2.46, -0.1, 0.02); k.slab('frame', f, a - 0.06, 2.4, b + 0.06, 2.46, -0.1, 0.02);
      k.slab('frame', f, (a + b) / 2 - 0.02, 0.02, (a + b) / 2 + 0.02, 2.4, -0.1, -0.08);
    }
    if (slot) { // full-height recessed glazed stair slot
      const [a, b] = slot;
      k.win(f, a, 0.05, b, Y.top - 0.5, { dep: 0.3, cols: 2, rowsAt: [4.3, 6.4, 8.45, 10.4, 12.55, 14.4], fw: 0.07, frame: 'mullD', rev: 'lime', sill: null, glass: 'glassStrip' });
      for (const y of [4.3, 8.45, 12.55]) k.slab('spandrel', f, a, y - 0.22, b, y + 0.22, -0.3, -0.24);
    }
    // trim: water table, ground-storey belt, L4 band, frieze, cornice (split around the slot)
    const spans = slot ? [[-0.03, slot[0]], [slot[1], f.L + 0.03]] : [[-0.03, f.L + 0.03]];
    for (const [a, b] of spans) {
      if (b - a < 0.05) continue;
      k.slab('lime', f, a, 0, b, 0.45, 0, 0.05, KL);
      k.slab('lime', f, a, Y.b0, b, Y.b1, 0, 0.12, KL);
      if (band) k.slab('lime', f, a, Y.bd0, b, Y.bd1, 0, 0.06, KL);
      k.slab('lime', f, a, Y.fr0, b, Y.fr1, 0, 0.07, KL);
      k.slab('lime', f, a - 0.05, Y.fr1, b + 0.05, Y.top, -0.28, 0.3, KL);
      if (blind) for (const y of [8.3, 11.35]) k.slab('brick', f, a, y, b, y + 0.2, 0, 0.03, KB); // corbelled courses on the blind L3
    }
  }

  // North wing on 3rd St (photo 01): E->W a pair, a run of four, then a 3-lite bay in a projecting charcoal frame next to the
  // glazed strip; two storefronts in the limestone ground storey with bronze pieces on pedestals.
  const NW = F([-405.9, 12.86], [-384.6, 13.2]);
  const nx = (x) => sx(NW, x, 13);
  facade(NW, {
    groups: [[nx(-391.4), 2, 0.95, 1.05], [nx(-398.2), 4, 0.95, 0.92], [nx(-403.8), 1, 2.3, 0, 3, ['l2', 'l3', 'l4'], true]],
    store: [[nx(-389.8), nx(-393.0)].sort((a, b) => a - b), [nx(-394.6), nx(-401.4)].sort((a, b) => a - b)],
  });
  for (const x of [-393.8, -402.2]) { // limestone pedestals with bronze instrument pieces (photo 01)
    const p = NW.P(nx(x), 0, 0.9);
    k.box('lime', p[0] - 0.3, 0, p[2] - 0.3, p[0] + 0.3, 1.0, p[2] + 0.3, KL);
    k.cyl('bronze', p[0], p[2], 0.22, 1.0, 1.55, 10); k.cyl('bronze', p[0], p[2], 0.12, 1.55, 1.95, 8);
  }

  // East face (photo 08): pairs on L2 + L4, blind L3, full-height stair slot near the NE corner
  const E = F([-384.6, 13.2], [-385.0, 38.8]);
  const ez = (z) => sx(E, -384.8, z);
  facade(E, { groups: [[ez(21.2), 2, 0.95, 0.75], [ez(28.2), 2, 0.95, 0.75], [ez(33.4), 2, 0.95, 0.75]], rows: ['l2', 'l4'], blind: true, slot: [ez(17.6), ez(15.6)].sort((a, b) => a - b) });

  // South face (photo 08): groups on L2 + L4, blind L3, grey service door, louvred enclosure, sconces, bollards; a full-height
  // glazed slot with a black box canopy near the SW corner (photo 07)
  const SF = F([-385.0, 38.8], [-420.4, 38.2]);
  const sxS = (x) => sx(SF, x, 38.5);
  const slotS = [sxS(-415.4), sxS(-417.1)].sort((a, b) => a - b);
  facade(SF, {
    groups: [[sxS(-391.0), 4, 0.95, 0.75], [sxS(-399.0), 4, 0.95, 0.75], [sxS(-406.6), 3, 0.95, 0.75], [sxS(-412.2), 3, 0.95, 0.75]],
    rows: ['l2', 'l4'], blind: true, doors: [[sxS(-387.4), sxS(-389.3)].sort((a, b) => a - b)], slot: slotS,
  });
  { // black horizontal-louvre trash / mechanical enclosure against the limestone base
    const a = sxS(-391.2), b = sxS(-398.0), s0 = Math.min(a, b), s1 = Math.max(a, b);
    const p = [SF.P(s0, 0, 0.05), SF.P(s1, 0, 0.05), SF.P(s1, 0, 2.45), SF.P(s0, 0, 2.45)].map((q) => [q[0], q[2]]);
    for (let i = 0; i < 4; i++) {
      if (i === 0) continue; // wall side
      const ef = k.face(p[i], p[(i + 1) % 4], p);
      k.wall('louvre', ef, 0.05, 2.3, 0.5);
      k.slab('canopyK', ef, -0.02, 2.26, ef.L + 0.02, 2.36, -0.04, 0.03);
      for (let s = 0; s <= ef.L + 1e-3; s += ef.L / Math.max(1, Math.round(ef.L / 1.8))) k.slab('canopyK', ef, s - 0.04, 0.0, s + 0.04, 2.3, -0.04, 0.03);
    }
    for (const x of [-390.2, -399.2]) { const q = SF.P(sxS(x), 0, 3.0); k.bollard(q[0], q[2], 0.95); }
    for (const x of [-386.3, -390.0]) { const q = SF.P(sxS(x), 3.1, 0.12); k.box('iron', q[0] - 0.12, 3.0, q[2] - 0.1, q[0] + 0.12, 3.35, q[2] + 0.1); }
  }

  // ================================================================================================================
  // 2. WEST (RUSSELL ST) ELEVATION (photo 07)
  // ================================================================================================================
  // Banner block (z 20.9..38.2, x -420.4): one straight brick block from the NW slot to the SW corner, ~1.2 m proud of the
  // drum flank; no windows (photo 07), the "TAKE YOUR NEXT SMALL STEP" banner over its northern two-thirds, a carved
  // limestone panel in the base under it, sconces. Its north return faces the NW slot.
  const W3 = F([-420.4, 38.2], [-420.35, 20.9]);
  const wz3 = (z) => sx(W3, -420.37, z);
  const canopyBox = (f, a, b) => { // black box canopy over a slot door
    k.slab('canopyK', f, a - 0.45, 3.45, b + 0.45, 4.05, -0.3, 1.7);
    for (const s of [a + 0.3, b - 0.3]) { const p = f.P(s, 3.44, 1.3); k.box('lampGlass', p[0] - 0.1, 3.42, p[2] - 0.1, p[0] + 0.1, 3.45, p[2] + 0.1); }
    k.quad(k.b('frame'), f, a + 0.1, 0.02, b - 0.1, 2.5, -0.26); // dark door leaf behind the slot glass
  };
  canopyBox(SF, slotS[0], slotS[1]);
  facade(W3, {});
  facade(F([-420.35, 20.9], [-419.1, 20.9]), {});
  {
    const bc = wz3(25.6), BW = 7.4, BH = 9.75, by0 = 4.8;
    const ban = new Mesh(new PlaneGeometry(BW, BH), new MeshStandardMaterial({ map: bandsBannerTex(), roughness: 0.75 }));
    const bp = W3.P(bc, by0 + BH / 2, 0.14); ban.position.set(bp[0], bp[1], bp[2]); ban.rotation.y = Math.atan2(W3.n[0], W3.n[1]); ban.castShadow = true; k.extra.push(ban);
    k.slab('canopyK', W3, bc - BW / 2 - 0.05, by0 + BH - 0.02, bc + BW / 2 + 0.05, by0 + BH + 0.08, 0, 0.18);
    k.slab('canopyK', W3, bc - BW / 2 - 0.05, by0 - 0.08, bc + BW / 2 + 0.05, by0, 0, 0.18);
    // carved limestone inscription panel in the base under the banner
    k.slab('limeTrim', W3, bc - 1.25, 1.75, bc + 1.25, 3.65, 0, 0.04);
    const cpm = new Mesh(new PlaneGeometry(2.3, 1.7), new MeshStandardMaterial({ map: carvedPanelTex(['PURDUE BANDS', '& ORCHESTRAS'], { key: 'hagleBands', base: [206, 198, 180] }), roughness: 0.85 }));
    const cp = W3.P(bc, 2.7, 0.045); cpm.position.set(cp[0], cp[1], cp[2]); cpm.rotation.y = Math.atan2(W3.n[0], W3.n[1]); k.extra.push(cpm);
    for (const z of [21.6, 29.6, 37.4]) { const q = W3.P(wz3(z), 3.1, 0.12); k.box('iron', q[0] - 0.12, 3.0, q[2] - 0.1, q[0] + 0.12, 3.35, q[2] + 0.1); } // sconces
  }
  // NW slot (z 19.2..20.9, x -419.1): recessed 0.6 m, glazed from the ground to the prow soffit, black box canopy
  const W2 = F([-419.1, 19.2], [-419.1, 20.9]);
  {
    const sTop = under(-419.1, 20.0) - 0.05;
    k.win(W2, 0, 0.04, W2.L, sTop, { dep: 0.6, cols: 2, rowsAt: [4.3, 6.4, 8.45, 10.4, 12.55, 14.5, 16.4].filter((y) => y < sTop - 0.3), fw: 0.07, frame: 'mullD', rev: 'lime', sill: null, glass: 'glassStrip' });
    for (const y of [4.3, 8.45, 12.55]) k.slab('spandrel', W2, 0, y - 0.22, W2.L, y + 0.22, -0.6, -0.54);
    canopyBox(W2, 0.1, W2.L - 0.1);
  }

  // W1 (z 12.7..19.2): straight limestone flank of the drum with one 2-lite window per floor (photo 07)
  const W1 = F([-419.15, 14.9], [-419.1, 19.2]);
  {
    const c = sx(W1, -419.1, 17.4), hs = [[c - 0.7, 0.55, c + 0.7, 3.75], [c - 0.7, Y.l2[0], c + 0.7, Y.l2[1]], [c - 0.7, Y.l3[0], c + 0.7, Y.l3[1]]];
    k.wall('drumStone', W1, 0, DT, KL, hs);
    for (const h of hs) k.win(W1, h[0], h[1], h[2], h[3], { dep: 0.2, cols: 2, rowsAt: [h[3] - 0.7], fw: 0.07, frame: 'mull', rev: 'lime', sill: null, glass: 'glassDrum' });
    k.slab('lime', W1, -0.02, 0, W1.L + 0.02, 0.45, 0, 0.05, KL);
    k.slab('lime', W1, -0.02, DT - 0.35, W1.L + 0.02, DT, -0.25, 0.1, KL);
  }

  // ================================================================================================================
  // 3. GLAZED ENTRY STRIP + HAGLE HALL CANOPY (photo 01, 03)
  // ================================================================================================================
  const CS = F([-410.1, 12.8], [-405.9, 12.86]);
  {
    const L = CS.L, yAt = (s) => { const p = CS.P(s, 0, 0); return under(p[0], p[2]) - 0.03; };
    const B = k.b('glassStrip'), P = CS.P;
    B.q(P(0, 0.04, -0.25), P(L, 0.04, -0.25), P(L, yAt(L), -0.25), P(0, yAt(0), -0.25));
    for (let i = 0; i <= 4; i++) { const s = Math.min(L - 0.04, Math.max(0.04, (L * i) / 4)); k.slab('mullD', CS, s - 0.045, 0, s + 0.045, yAt(s), -0.3, -0.18); }
    for (const y of [2.75, 6.4, 10.4, 14.4]) k.slab('mullD', CS, 0, y - 0.04, L, y + 0.04, -0.3, -0.2);
    for (const y of [4.3, 8.45, 12.55]) k.slab('spandrel', CS, 0, y - 0.25, L, y + 0.25, -0.3, -0.19);
    // reveals to the neighbouring limestone drum and brick wing
    k.quad(k.b('lime'), k.face(CS.P(0, 0, 0).filter((_, i) => i !== 1), CS.P(0, 0, -0.3).filter((_, i) => i !== 1)), 0, 0, 0.3, yAt(0), 0, KL);
    // entrance: double glass doors (dark frames) in the east half
    for (const [a, b] of [[0.45, 1.35], [1.35, 2.25]]) {
      k.slab('frame', CS, a, 0, a + 0.07, 2.45, -0.3, -0.2); k.slab('frame', CS, b - 0.07, 0, b, 2.45, -0.3, -0.2);
      k.slab('frame', CS, a, 2.38, b, 2.45, -0.3, -0.2); k.slab('frame', CS, a, 0, b, 0.12, -0.3, -0.2);
      k.slab('alum', CS, b - 0.2, 0.9, b - 0.15, 1.6, -0.2, -0.12);
    }
    // grey metal-panel canopy box with raised white HAGLE HALL letters standing on top
    k.slab('canopyG', CS, -0.85, 3.5, L + 0.3, 4.12, -0.3, 2.05);
    for (const s of [0.2, 1.4, 2.6, 3.8]) { const p = CS.P(s, 3.49, 1.2); k.box('lampGlass', p[0] - 0.09, 3.47, p[2] - 0.09, p[0] + 0.09, 3.5, p[2] + 0.09); }
    const p = CS.P(1.75, 4.12 + 0.24, 1.85);
    k.sign('HAGLE HALL', { x: p[0], y: p[1], z: p[2], n: CS.n, w: 4.3, opts: { font: 'bold 104px Helvetica, Arial, sans-serif', color: '#f4f4f2', spacing: 22, h: 128, pad: 6 }, mat: { metalness: 0.05, roughness: 0.4, emissive: 0x55554f } });
  }
  // brick return of the 3rd St wing above the prow roof (the wing parapet stands proud of the roof's low east edge)
  {
    const f = k.face([-405.9, 17.6], [-405.9, 12.86]);
    const ff = f.n[0] < 0 ? f : k.face([-405.9, 12.86], [-405.9, 17.6]);
    k.wall('brick', ff, under(-405.9, 15) - 0.2, Y.fr0, KB); k.wall('lime', ff, Y.fr0, Y.top, KL);
    k.slab('lime', ff, -0.05, Y.top - 0.08, ff.L + 0.05, Y.top, -0.28, 0.06, KL);
  }

  // ================================================================================================================
  // 4. NW LIMESTONE DRUM: 8-column silver curtain wall (205..310 deg), stone flanks with narrow windows, clear ground floor
  // ================================================================================================================
  const TR = [0.4, 1.7, 3.3, 4.6, 5.9, 7.2, 8.5, 9.7, 10.9, 12.0, 13.3], HEAVY = new Set([0.4, 4.6, 8.5, 13.3]);
  const GL0 = 0.4, GL1 = 13.3, REC = 0.12;
  const seg = (d0, d1, fn) => {
    const t0 = d0 * D2R, t1 = d1 * D2R, tm = (t0 + t1) / 2;
    const p0 = [DC[0] + Math.cos(t0) * DR, DC[1] + Math.sin(t0) * DR], p1 = [DC[0] + Math.cos(t1) * DR, DC[1] + Math.sin(t1) * DR];
    let f = k.face(p0, p1), u0 = DR * (t0 - Math.PI);
    if (f.n[0] * Math.cos(tm) + f.n[1] * Math.sin(tm) < 0) { f = k.face(p1, p0); u0 = DR * (2 * Math.PI - t1); }
    fn(f, u0, d0, d1);
  };
  const run = (a, b, n, fn) => { for (let i = 0; i < n; i++) seg(a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n, (f, u0, d0, d1) => fn(f, u0, d0, d1, i)); };
  const NWIN = [[0.55, 3.75], Y.l2, Y.l3];
  // west flank 180..205: narrow window column at 184..196 (3 x 4 deg)
  run(180, 205, 6, (f, u0, d0) => {
    const inWin = d0 >= 184 - 1e-6 && d0 < 196 - 1e-6;
    const hs = inWin ? NWIN.map(([y0, y1]) => [0, y0, f.L, y1]) : [];
    k.wall('drumStone', f, 0, DT, KL, hs, 0, u0);
    if (inWin) for (const [y0, y1] of NWIN) {
      k.quad(k.b('glassDrum'), f, 0, y0, f.L, y1, -0.18);
      k.slab('mull', f, 0, y0, f.L, y0 + 0.07, -0.2, -0.12); k.slab('mull', f, 0, y1 - 0.07, f.L, y1, -0.2, -0.12); k.slab('mull', f, 0, y1 - 0.77, f.L, y1 - 0.7, -0.2, -0.12);
      if (d0 === 184 || Math.abs(d0 - 192) < 1e-6) k.slab('mull', f, 0, y0, 0.06, y1, -0.2, -0.12);
      if (Math.abs(d0 - 192) < 1e-6) k.slab('mull', f, f.L - 0.06, y0, f.L, y1, -0.2, -0.12);
    }
  });
  // curtain wall 205..310: 8 columns x 2 segments
  run(205, 310, 16, (f, u0, d0, d1, i) => {
    k.wall('drumStone', f, 0, GL0, KL, [], 0, u0); k.wall('drumStone', f, GL1, DT, KL, [], 0, u0);
    k.quad(k.b('glassClear'), f, 0, GL0, f.L, 4.6, -REC);
    k.quad(k.b('glassDrum'), f, 0, 4.6, f.L, GL1, -REC);
    for (const y of TR) { const h = HEAVY.has(y) ? 0.1 : 0.055; k.slab('mull', f, -0.01, y - h, f.L + 0.01, y + h, -REC - 0.02, 0.04); }
    k.slab('mull', f, -0.06, GL0, 0.06, GL1, -REC - 0.03, i % 2 === 0 ? 0.12 : 0.06); // every segment: 16 visible columns of silver caps
    if (i === 15) k.slab('mull', f, f.L - 0.06, GL0, f.L + 0.02, GL1, -REC - 0.03, 0.05);
    if (i === 0) k.quad(k.b('drumStone'), k.face(f.P(0, 0, 0).filter((_, j) => j !== 1), f.P(0, 0, -REC).filter((_, j) => j !== 1)), 0, GL0, REC, GL1, 0, KL);
    if (i === 15) k.quad(k.b('drumStone'), k.face(f.P(f.L, 0, -REC).filter((_, j) => j !== 1), f.P(f.L, 0, 0).filter((_, j) => j !== 1)), 0, GL0, REC, GL1, 0, KL);
  });
  // north-east flank 310..334: solid stone
  run(310, 334, 4, (f, u0) => k.wall('drumStone', f, 0, DT, KL, [], 0, u0));
  // drum plinth + coping
  run(180, 334, 22, (f) => { k.slab('lime', f, -0.01, 0, f.L + 0.01, GL0, 0, 0.05, KL); k.slab('lime', f, -0.01, DT - 0.35, f.L + 0.01, DT, -0.25, 0.1, KL); });

  // ground-floor interior behind the clear glass: terrazzo floor, lit ceiling, back wall, and the World's Largest Drum
  {
    const pts = [];
    for (let i = 0; i <= 22; i++) { const t = (180 + (154 * i) / 22) * D2R; pts.push([DC[0] + Math.cos(t) * (DR - 0.15), DC[1] + Math.sin(t) * (DR - 0.15)]); }
    const back = [[-410.0, 13.6], [-419.0, 15.6]];
    const poly = [...pts, ...back];
    fillPoly(k.b('intFloor'), poly, 0.06, 0.5);
    fillPoly(k.b('intCeil'), poly, 4.45, 0.5);
    const bf = k.face(back[1], back[0]); const bwf = bf.n[0] * (DC[0] - (back[0][0] + back[1][0]) / 2) + bf.n[1] * (DC[1] - (back[0][1] + back[1][1]) / 2) > 0 ? bf : k.face(back[0], back[1]);
    k.wall('intWall', bwf, 0.06, 4.45, 1, [[bwf.L * 0.62, 0.06, bwf.L * 0.62 + 1.8, 2.6]]);
    k.quad(k.b('intDark'), bwf, bwf.L * 0.62, 0.06, bwf.L * 0.62 + 1.8, 2.6, -0.05);
    for (const [x, z] of [[-416.5, 12.6], [-414.4, 12.0], [-412.3, 12.4], [-417.2, 14.4], [-414.6, 14.0], [-412.0, 13.6]]) k.box('lampGlass', x - 0.25, 4.38, z - 0.25, x + 0.25, 4.44, z + 0.25);
    // World's Largest Drum (3.05 m head) on its cart, head facing the 3rd & Russell corner
    const ax = 226 * D2R, dc = [DC[0] + Math.cos(ax) * 1.7, DC[1] + Math.sin(ax) * 1.7];
    const head = new MeshStandardMaterial({ map: bigDrumHeadTex(), roughness: 0.6 });
    const drum = new Mesh(new CylinderGeometry(1.52, 1.52, 1.15, 40, 1, false), [M.drumShell, head, head]);
    drum.position.set(dc[0], 1.95, dc[1]); drum.rotation.order = 'YXZ'; drum.rotation.y = -ax + Math.PI / 2; drum.rotation.x = Math.PI / 2;
    drum.castShadow = true; k.extra.push(drum);
    const hoop = new Mesh(new CylinderGeometry(1.56, 1.56, 0.12, 40, 1, true), M.gold);
    for (const o of [-0.55, 0.55]) { const h = hoop.clone(); h.position.set(dc[0] + Math.cos(ax) * o, 1.95, dc[1] + Math.sin(ax) * o); h.rotation.copy(drum.rotation); k.extra.push(h); }
    const cart = new Mesh(new BoxGeometry(1.0, 0.3, 2.6), M.drumShell); cart.position.set(dc[0], 0.32, dc[1]); cart.rotation.y = -ax + Math.PI / 2; k.extra.push(cart);
  }

  // ================================================================================================================
  // 5. PROW ROOF PLANE + CLERESTORY
  // ================================================================================================================
  {
    const P4 = [RA, RB, RC, RD].map(([x, , z]) => [x, roofY(x, z), z]);
    const dn = (p) => [p[0], p[1] - RTH, p[2]];
    k.b('roofTop').q(P4[3], P4[2], P4[1], P4[0]);
    k.b('soffit').q(dn(P4[0]), dn(P4[1]), dn(P4[2]), dn(P4[3]), KL, KL);
    for (let i = 0; i < 4; i++) { const a = P4[i], b = P4[(i + 1) % 4]; k.b('fascia').q(a, b, dn(b), dn(a)); }
    k.f('roofTop').q(P4[3], P4[2], P4[1], P4[0]);
    for (let i = 0; i < 4; i++) { const a = P4[i], b = P4[(i + 1) % 4]; k.f('fascia').q(a, b, dn(b), dn(a)); }
    // round downlights in the soffit along the north and west overhangs
    const dl = [];
    for (let t = 0.1; t < 0.95; t += 0.12) dl.push([RA[0] + (RB[0] - RA[0]) * t, RA[2] + (RB[2] - RA[2]) * t + 0.9]);
    for (let t = 0.12; t < 0.95; t += 0.14) dl.push([RA[0] + (RD[0] - RA[0]) * t + 1.0, RA[2] + (RD[2] - RA[2]) * t]);
    for (const [x, z] of dl) { const y = under(x, z) - 0.02; k.cyl('lampGlass', x, z, 0.1, y - 0.02, y, 8); }
    // clerestory glass between the drum coping and the soffit (dark frames)
    const CR = DR - 0.3, B = k.b('glassClere');
    for (let i = 0; i < 22; i++) {
      const t0 = (180 + (154 * i) / 22) * D2R, t1 = (180 + (154 * (i + 1)) / 22) * D2R;
      const a = [DC[0] + Math.cos(t0) * CR, DC[1] + Math.sin(t0) * CR], b = [DC[0] + Math.cos(t1) * CR, DC[1] + Math.sin(t1) * CR];
      B.q([b[0], DT, b[1]], [a[0], DT, a[1]], [a[0], under(a[0], a[1]), a[1]], [b[0], under(b[0], b[1]), b[1]]); // wound to face outward
      if (i % 2 === 0) k.box('mullD', a[0] - 0.05, DT, a[1] - 0.05, a[0] + 0.05, under(a[0], a[1]), a[1] + 0.05);
    }
    // west edge over the flank (z 14.9..19.2) and south closure back to the brick wing
    const edge = (p, q, y0, mat = 'glassClere', step = 1.6) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / step));
      for (let i = 0; i < n; i++) {
        const a = [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n], b = [p[0] + ((q[0] - p[0]) * (i + 1)) / n, p[1] + ((q[1] - p[1]) * (i + 1)) / n];
        if (Math.min(under(a[0], a[1]), under(b[0], b[1])) < y0 + 0.08) continue;
        k.b(mat).q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], under(b[0], b[1]), b[1]], [a[0], under(a[0], a[1]), a[1]]);
        k.box('mullD', a[0] - 0.05, y0, a[1] - 0.05, a[0] + 0.05, under(a[0], a[1]), a[1] + 0.05);
      }
    };
    edge([-419.25, 14.9], [-419.2, 19.2], DT);
    edge([-419.1, 20.9], [-405.9, 17.6], Y.top - 0.55, 'glassClere', 2.2);
    k.slab('fascia', k.face([-419.1, 19.2], [-419.1, 20.9]), 0, DT - 0.2, 1.7, DT, 0, 0.05);
  }

  // ================================================================================================================
  // 6. MAIN ROOF, SITE
  // ================================================================================================================
  const MAINROOF = [[-405.9, 12.86], [-384.6, 13.2], [-385.0, 38.8], [-420.4, 38.2], [-420.35, 20.9], [-419.1, 20.9], [-405.9, 17.6]];
  k.flat('roofFlat', MAINROOF, Y.top - 0.55, 0.3);
  k.box('alum', -400, Y.top - 0.55, 22, -392, Y.top + 1.5, 30);
  k.box('alum', -412, Y.top - 0.55, 27, -406, Y.top + 1.0, 34);
  k.box('alum', -394, Y.top - 0.55, 16, -390, Y.top + 0.9, 19);
  // triangle-paver raised intersection of 3rd St & Russell St (photo 01): one texture over the whole field
  {
    const x0 = -437.2, x1 = -423.8, z0 = -6.2, z1 = 8.6, y = 0.05;
    k.b('tri').q([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  // walks hugging the building (north on 3rd St, west on Russell St) and planting beds along the 3rd St wing
  k.flat('walk', [[-423.8, 8.6], [-384.0, 8.6], [-384.0, 13.0], [-423.8, 13.0]], 0.035, 0.25);
  k.flat('walk', [[-423.8, 13.0], [-419.1, 13.0], [-419.1, 20.9], [-423.8, 20.9]], 0.035, 0.25);
  k.flat('walk', [[-423.8, 20.9], [-421.9, 20.9], [-421.9, 38.6], [-423.8, 38.6]], 0.035, 0.25);
  k.flat('walk', [[-421.9, 34.4], [-420.4, 34.4], [-420.4, 38.6], [-421.9, 38.6]], 0.035, 0.25);
  k.flat('walk', [[-385.0, 38.8], [-384.0, 38.8], [-384.0, 13.0], [-384.6, 13.0]], 0.035, 0.25);
  // photo 08: concrete service apron along the south face and round the SE corner (bollards, racks, blue-light phone)
  k.flat('walk', [[-421.9, 38.6], [-379.0, 38.6], [-379.0, 45.0], [-421.9, 45.0]], 0.035, 0.25);
  k.flat('walk', [[-384.0, 13.0], [-379.0, 13.0], [-379.0, 38.6], [-384.0, 38.6]], 0.035, 0.25);
  for (const x of [-381.0, -383.5, -386.0, -388.5]) k.cyl('alum', x, 44.4, 0.1, 0, 0.95, 8);
  for (const [a, b] of [[-386.0, -389.4], [-393.4, -394.2], [-401.8, -404.8]]) {
    k.flat('mulch', [[a, 11.5], [b, 11.5], [b, 12.95], [a, 12.95]], 0.045, 0.3);
    for (let x = Math.max(a, b) - 0.5; x > Math.min(a, b) + 0.3; x -= 0.85) {
      const z = 12.2 + (R() - 0.5) * 0.2, r = 0.38 + R() * 0.14, h = 0.45 + R() * 0.25;
      k.prism('shrub', [[x - r, z - r * 0.7], [x + r, z - r * 0.7], [x + r * 0.7, z + r * 0.7], [x - r * 0.7, z + r * 0.7]], 0.04, h, 1);
    }
  }
  // drum bed (photo 01: low shrubs around the base of the curtain wall)
  for (let d = 200; d <= 320; d += 9) { const t = d * D2R, x = DC[0] + Math.cos(t) * (DR + 0.75), z = DC[1] + Math.sin(t) * (DR + 0.75); if (z < 9.0) continue; k.cyl('shrub', x, z, 0.38, 0.03, 0.55, 7); }
  // west beds along Russell St with ornamental grasses
  k.flat('mulch', [[-421.9, 21.4], [-420.4, 21.4], [-420.4, 34.4], [-421.9, 34.4]], 0.045, 0.3);
  for (let z = 21.8; z < 34.0; z += 0.85) k.tuft(-421.15 + (R() - 0.5) * 0.5, z, 0.4, 0.75 + R() * 0.25, 'grass');
  // 3 white fluted planters at the NW corner (photo 04), phones, racks, lamps, bollards
  for (const [x, z] of [[-422.6, 10.2], [-422.8, 14.6], [-422.8, 18.6]]) {
    k.cyl('white', x, z, 0.56, 0, 0.82, 16); k.cyl('white', x, z, 0.64, 0.82, 0.92, 16); k.cyl('shrub', x, z, 0.5, 0.92, 1.3, 10);
  }
  k.blueLightPhone(-422.4, 35.4);
  k.bikeRack(-421.2, 36.9, 0, 1, 3, 0.75);
  k.blueLightPhone(-383.6, 39.6);
  k.bikeRack(-383.5, 33.2, 0, 1, 5, 0.75);
  for (const [x, z] of [[-390.6, 9.3], [-404.8, 9.3], [-423.0, 9.6], [-423.0, 23.0], [-423.0, 36.0]]) k.lamp(x, z, 4.6);
  const trees = buildWalkTrees({ trees: [[-386.4, 9.4], [-397.6, 9.4], [-423.3, 25.8], [-423.3, 32.4]].map(([x, z], i) => ({ x, z, sp: i < 2 ? 'locust' : 'linden', scale: 0.42 + R() * 0.06 })) });
  trees.name = 'hagle_trees';

  // ================================================================================================================
  // 7. FAR LOD (< 5k tris): brick box with limestone base band, drum, glass, roof plane
  // ================================================================================================================
  {
    const ring = [[-405.9, 12.86], [-384.6, 13.2], [-385.0, 38.8], [-420.4, 38.2], [-420.35, 20.9], [-419.1, 20.9], [-419.1, 14.9], [-410.1, 12.8]];
    k.prism('brick', ring, Y.b1, Y.top, KB, { far: true, top: false });
    k.prism('lime', ring, 0, Y.b1, KL, { far: true, top: false });
    fillPoly(k.f('roofFlat'), MAINROOF, Y.top - 0.55, 0.3);
    k.cyl('drumStone', DC[0], DC[1], DR, 0, DT, 14, { a0: Math.PI, a1: 334 * D2R, far: true, k: KL, top: false });
    k.cyl('glassDrum', DC[0], DC[1], DR + 0.05, GL0, GL1, 6, { a0: 310 * D2R, a1: 205 * D2R, top: false, far: true }); // reversed: FrontSide parallax glass faces out
    const Bf = k.f('glassStrip'); Bf.q(CS.P(0, 0, 0.03), CS.P(CS.L, 0, 0.03), CS.P(CS.L, 15.9, 0.03), CS.P(0, 15.9, 0.03));
    const Gf = k.f('glass');
    for (const [f, ys] of [[NW, [Y.l2, Y.l3, Y.l4]], [E, [Y.l2, Y.l4]], [SF, [Y.l2, Y.l4]]]) for (const [y0, y1] of ys) Gf.q(f.P(2, y0, 0.04), f.P(f.L - 2, y0, 0.04), f.P(f.L - 2, y1, 0.04), f.P(2, y1, 0.04), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    const bw = k.sub(W3, Math.min(wz3(21.9), wz3(29.3)), Math.max(wz3(21.9), wz3(29.3)), 0.06);
    k.f('canopyK').q(bw.P(0, 4.8, 0), bw.P(bw.L, 4.8, 0), bw.P(bw.L, 14.55, 0), bw.P(0, 14.55, 0));
  }

  const { group, tris, trisFar, draws, drawsFar } = k.finish(ID, [-402, 25], 250, (cam) => trees.update?.(cam));
  group.add(trees);
  const vp = [-431, -7], tg = [-410, 14]; // photo 01 viewpoint across the triangle-paver intersection
  return {
    id: ID, replaces: ['way/960201468'], group, solids: [RING], clear: [RING, [[-422, 38.2], [-378.5, 38.2], [-378.5, 45.5], [-422, 45.5]], [[-385, 12.8], [-378.5, 12.8], [-378.5, 38.8], [-385, 38.8]]],
    // paving the near-camera grass tufts stay off: triangle-paver intersection, every walk / apron round the building, NW corner
    noGrass: [[[-437.6, -9.6], [-423.4, -9.6], [-423.4, 9.0], [-437.6, 9.0]], [[-424.2, 8.2], [-383.6, 8.2], [-383.6, 13.4], [-424.2, 13.4]],
      [[-424.2, 13.0], [-418.9, 13.0], [-418.9, 38.8], [-424.2, 38.8]], [[-422.3, 38.2], [-378.6, 38.2], [-378.6, 45.4], [-422.3, 45.4]], [[-385.4, 12.6], [-378.6, 12.6], [-378.6, 38.8], [-385.4, 38.8]]],
    stats: { tris, trisFar, draws, drawsFar, trees: 4 },
    view: { x: vp[0], z: vp[1], yaw: Math.atan2(-(tg[0] - vp[0]), -(tg[1] - vp[1])) },
    update() {},
  };
}
