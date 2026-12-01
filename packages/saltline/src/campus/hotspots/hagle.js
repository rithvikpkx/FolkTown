// Marc and Sharon Hagle Hall (Purdue HAGL, OSM way/960201468, opened 2022), generated in code. build(G, zone) -> { id, group, solids, update, stats }.
// Four-storey alumni centre at 3rd St / Russell St: limestone drum at the NW corner with curved three-tier glazing (the World's Largest Drum is
// shown inside; G7 owns that prop), a dark canopy roof rising toward the corner over a clerestory, a glass curtain strip with the "HAGLE HALL"
// entrance canopy on 3rd St, and a red brick block with a limestone ground storey, limestone belt course and cornice, grouped tall windows.
// Site: the triangle-patterned 3rd/Russell intersection, scored plaza, planting beds, Purdue lamp posts, a white fluted planter.
import { CanvasTexture, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { Kit, materials, ashlarTex } from './lib/g4-west-kit.js';
import { rng } from './lib/common.js';

const ID = 'hagle';
const RING = [[-410.2, 12.8], [-410.9, 11.8], [-412.6, 10.4], [-414.5, 10.2], [-416.2, 10.5], [-417.8, 11.3], [-418.9, 12.7], [-419.1, 27.7], [-420.3, 27.7], [-420.4, 38.2], [-385.0, 38.8], [-384.6, 13.2]];
const DC = [-414.4, 14.9], DR = 4.8; // limestone drum
const FL = [0, 4.8, 8.8, 12.8, 16.8], TOP = 17.8, BK = 1 / 0.8;

function triTex() { // 3rd/Russell intersection: light concrete with rows of charcoal triangles (alternating), 4 m tile
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = c.getContext('2d'), R = rng(5);
  g.fillStyle = '#d2cdc2'; g.fillRect(0, 0, 512, 512);
  const im = g.getImageData(0, 0, 512, 512), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0);
  g.fillStyle = '#55534f'; const n = 8, w = 512 / n;
  for (let r = 0; r < n; r++) for (let i = 0; i < n * 2; i++) { const x = (i * w) / 2, y = r * w, up = (i + r) % 2 === 0, m = 6; g.beginPath(); if (up) { g.moveTo(x + m, y + w - m); g.lineTo(x + w - m, y + w - m); g.lineTo(x + w / 2, y + m); } else { g.moveTo(x + m, y + m); g.lineTo(x + w - m, y + m); g.lineTo(x + w / 2, y + w - m); } if (up) g.fill(); }
  g.strokeStyle = 'rgba(60,58,54,.5)'; g.lineWidth = 2; g.strokeRect(0, 0, 512, 512);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function build(G = {}, zone = {}) {
  const POFF = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };
  const M = materials({
    lime: new MeshStandardMaterial({ side: DoubleSide, map: ashlarTex({ base: [206, 200, 186], tile: 4, bw: 1.33, bh: 1.0, seed: 17, vary: 12 }), roughness: 0.85 }),
    tri: new MeshStandardMaterial({ side: DoubleSide, map: triTex(), roughness: 0.95, ...POFF }),
    canopy: new MeshStandardMaterial({ side: DoubleSide, color: 0x34383d, metalness: 0.5, roughness: 0.45 }),
    soffit: new MeshStandardMaterial({ side: DoubleSide, color: 0x8e9398, metalness: 0.2, roughness: 0.55 }),
    mull: new MeshStandardMaterial({ side: DoubleSide, color: 0x7d8186, metalness: 0.5, roughness: 0.4 }),
    base: new MeshStandardMaterial({ side: DoubleSide, color: 0x6f6b66, roughness: 0.8 }),
  });
  M.brickBrown = M.brickBrown.clone(); M.brickBrown.color.setHex(0xc4d0f4); // photo: lighter orange-tan than the shared tint
  M.glassH = new MeshStandardMaterial({ side: DoubleSide, color: 0xb8d6f0, emissive: 0x1c3450, metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.45, depthWrite: false }); // drum + strip: light blue, see-through
  M.interiorH = new MeshStandardMaterial({ side: DoubleSide, color: 0xf0e2c4, emissive: 0x7a6440, roughness: 0.9 });
  M.glass = M.glass.clone(); M.glass.color.setHex(0x7fa2c2); M.glass.metalness = 0.6; // punched windows: lighter, bluer
  const k = new Kit(M), A = 0.25;

  // ---------- brick block faces: limestone ground storey, belts, cornice, grouped windows ----------
  // groups: [centre s, count, width] ; ground storefronts: [s0, s1]
  const WR = [[5.55, 8.45], [9.55, 12.35], [13.75, 16.3]]; // upper window rows (2nd, 3rd, 4th floors)
  const brickFace = (f, groups, store = [], doors = []) => {
    const holes = [], wins = [], piers = [];
    for (const [c, n, w = 0.95] of groups) { const gap = 0.36, tw = n * w + (n - 1) * gap; for (let i = 0; i < n; i++) { const s0 = c - tw / 2 + i * (w + gap); for (const [y0, y1] of WR) { holes.push([s0, y0, s0 + w, y1]); wins.push([s0, y0, s0 + w, y1, w > 1.1 ? 2 : 1, 0]); } } }
    for (const [s0, s1] of store) { holes.push([s0, 0.9, s1, 4.1]); wins.push([s0, 0.9, s1, 4.1, Math.max(2, Math.round((s1 - s0) / 1.2)), 1, true]); piers.push(s0, s1); }
    for (const [s0, s1] of doors) { holes.push([s0, 0, s1, 3.0]); wins.push([s0, 0, s1, 3.0, 2, 1, true]); piers.push(s0, s1); }
    k.wall('lime', f, 0, 4.8, A, holes);
    k.wall('brickBrown', f, 4.8, TOP - 1.0, BK, holes);
    for (const w of wins) {
      if (w[6]) k.win(f, w[0], w[1], w[2], w[3], { dep: 0.3, cols: w[4], rows: 1, rowsAt: [w[3] - 0.75], frame: 'mull', sill: null, rev: 'lime', interior: 0.5, glass: 'glass' });
      else k.win(f, w[0], w[1], w[2], w[3], { dep: 0.28, cols: w[4], rows: 1, rowsAt: [w[1] + 0.55, w[3] - 0.6], frame: 'mull', sill: 'lime', sillH: 0.16, sillO: 0.1, lintel: 'brickBrown', lintH: 0.24, rev: 'lime', interior: 0.4, glass: 'glass' });
    }
    // limestone base: dark granite plinth, deep water table, rusticated joints, piers flanking the storefronts, heavy belt with drip
    k.slab('base', f, -0.03, 0, f.L + 0.03, 0.25, 0, 0.12, 1);
    k.slab('lime', f, -0.03, 0.25, f.L + 0.03, 0.9, 0, 0.1, A);
    k.slab('lime', f, -0.03, 0.88, f.L + 0.03, 0.98, 0, 0.14, A);
    for (const y of [1.9, 2.95]) { let a = -0.02; for (const h of [...holes.filter((h) => h[1] < 4.2)].sort((p, q) => p[0] - q[0])) { if (h[0] > a + 0.05) k.slab('lime', f, a, y, h[0], y + 0.04, -0.02, 0.0, A); a = Math.max(a, h[2]); } if (f.L > a + 0.05) k.slab('lime', f, a, y, f.L + 0.02, y + 0.04, -0.02, 0.0, A); }
    for (const s of piers) k.slab('lime', f, s - 0.32, 0.98, s + 0.32, 4.45, 0, 0.1, A);
    k.slab('lime', f, -0.05, 4.45, f.L + 0.05, 4.8, 0, 0.12, A); // frieze over the storefronts
    k.slab('lime', f, -0.06, 4.8, f.L + 0.06, 5.3, 0, 0.2, A); // belt over the ground storey
    k.slab('lime', f, -0.04, 5.3, f.L + 0.04, 5.4, 0, 0.1, A);
    k.slab('lime', f, -0.04, 12.75, f.L + 0.04, 13.4, 0, 0.12, A); // band under the 4th floor
    k.slab('lime', f, -0.04, 13.4, f.L + 0.04, 13.5, 0, 0.05, A);
    k.slab('lime', f, -0.06, TOP - 1.0, f.L + 0.06, TOP - 0.25, -0.3, 0.36, A); // cornice
    k.slab('lime', f, -0.08, TOP - 0.25, f.L + 0.08, TOP, -0.3, 0.42, A); // coping
    k.slab('lime', f, -0.04, TOP - 1.3, f.L + 0.04, TOP - 1.0, 0, 0.18, A);
    k.slab('lime', f, -0.04, TOP - 1.5, f.L + 0.04, TOP - 1.42, 0, 0.08, A);
  };
  // north (3rd St) brick wing: s from the west end of the wing (x -405.9) eastward
  const NW = k.face([-405.9, 12.86], [-384.6, 13.2], RING);
  brickFace(NW, [[2.6, 2, 1.25], [7.6, 3], [13.0, 3], [18.4, 2]], [[5.2, 10.0], [11.2, 15.0], [16.2, 20.6]]);
  // east face along the service side
  const E = k.face([-384.6, 13.2], [-385.0, 38.8], RING); brickFace(E, [[3.5, 2], [9.5, 2], [15.5, 2], [21.5, 2]], [[2.0, 5.0], [8.0, 11.0]], [[18.0, 20.0]]);
  const S = k.face([-385.0, 38.8], [-420.4, 38.2], RING); brickFace(S, [[3.5, 2], [9.5, 2], [15.5, 3], [21.5, 2], [27.5, 2], [32.5, 2]], [], [[12.0, 14.0]]);
  const W3 = k.face([-420.4, 38.2], [-420.3, 27.7], RING); brickFace(W3, [[3.0, 2], [7.6, 2]], [[1.6, 4.4], [6.2, 9.0]]);
  const J = k.face([-420.3, 27.7], [-419.1, 27.7], RING); brickFace(J, []);
  // west (Russell St) between the drum and the jog: limestone pier zone by the drum, then brick
  const W2 = k.face([-419.15, 20.4], [-419.1, 27.7], RING); brickFace(W2, [[3.6, 2]], [[1.4, 5.8]]);
  const W1 = k.face([-419.2, 14.9], [-419.15, 20.4], RING);
  { const sw = [k.sAt(W1, -419.2, 17.2) - 0.75, k.sAt(W1, -419.2, 17.2) + 0.75].sort((a, b) => a - b), holes = [];
    for (const [y0, y1] of [[0.6, 4.2], [5.6, 8.4], [9.6, 12.4], [13.6, 16.2]]) holes.push([sw[0], y0, sw[1], y1]);
    k.wall('lime', W1, 0, TOP - 0.4, A, holes); for (const h of holes) k.win(W1, h[0], h[1], h[2], h[3], { dep: 0.25, cols: 2, rows: 2, frame: 'mull', sill: null, rev: 'lime', interior: 0.4 });
    k.slab('lime', W1, -0.04, TOP - 0.7, W1.L + 0.04, TOP - 0.4, 0, 0.15, A); }

  // ---------- glass curtain strip and entrance on 3rd St (x -410.1..-405.9) ----------
  const CS = k.face([-410.1, 12.8], [-405.9, 12.86], RING);
  { const yT = 19.9; k.quad(k.b('glassH'), CS, 0, 0, CS.L, yT, -0.3);
    k.quad(k.b('interiorH'), CS, 0, 0, CS.L, yT, -5);
    for (const y of [4.8, 8.8, 12.8, 16.8]) { const P = CS.P; k.b('white').q(P(0, y - 0.35, -0.4), P(CS.L, y - 0.35, -0.4), P(CS.L, y - 0.35, -5), P(0, y - 0.35, -5)); k.slab('dark', CS, 0, y - 0.35, CS.L, y, -0.7, -0.4, 1); }
    for (let i = 0; i <= 4; i++) { const s = (CS.L * i) / 4; k.slab('canopy', CS, s - 0.06, 0, s + 0.06, yT, -0.35, -0.05); }
    for (const y of [3.0, 4.8, 6.8, 8.8, 10.8, 12.8, 14.8, 16.8, yT - 0.1]) k.slab('canopy', CS, 0, y - 0.06, CS.L, y + 0.06, -0.35, -0.08);
    for (const s of [0, CS.L]) k.slab('lime', CS, s - 0.25, 0, s + 0.25, 0.6, -0.3, 0.02, A);
    // entrance canopy with the HAGLE HALL letters
    k.slab('canopy', CS, -0.3, 4.3, CS.L + 1.2, 4.95, -0.3, 1.9, 1); k.slab('soffit', CS, -0.3, 4.28, CS.L + 1.2, 4.3, -0.3, 1.9, 1);
    const p = CS.P(CS.L / 2 + 0.4, 5.32, 1.75); k.sign('HAGLE HALL', { x: p[0], y: p[1], z: p[2], n: CS.n, w: 4.6, opts: { font: 'bold 110px "Trajan Pro", "Times New Roman", serif', color: '#ecebe6', spacing: 22, h: 140 } }); }

  // ---------- limestone drum (arc 180..334 deg) with three tiers of curved glazing ----------
  const a0 = Math.PI, a1 = (334 / 180) * Math.PI, NS = 30, DT = 17.0;
  const glazed = (deg) => (deg > 204 && deg < 291 ? 'big' : deg > 183 && deg < 198 ? 'strip' : deg > 304 && deg < 326 ? 'strip' : null);
  for (let i = 0; i < NS; i++) {
    const t0 = a0 + ((a1 - a0) * i) / NS, t1 = a0 + ((a1 - a0) * (i + 1)) / NS, tm = (t0 + t1) / 2, deg = (tm * 180) / Math.PI;
    const p0 = [DC[0] + Math.cos(t0) * DR, DC[1] + Math.sin(t0) * DR], p1 = [DC[0] + Math.cos(t1) * DR, DC[1] + Math.sin(t1) * DR];
    let f = k.face(p0, p1); if (f.n[0] * Math.cos(tm) + f.n[1] * Math.sin(tm) < 0) f = k.face(p1, p0);
    const g = glazed(deg), L = f.L;
    if (g === 'big') {
      k.wall('lime', f, 0, DT, A, [[0, 0.55, L, 13.6]]);
      k.quad(k.b('glassH'), f, 0, 0.55, L, 13.6, -0.15);
      k.quad(k.b('interiorH'), f, 0, 0.55, L, 13.6, -3.5);
      for (const y of [4.8, 8.8, 12.8]) { const P = f.P; k.b('white').q(P(0, y - 0.35, -0.3), P(L, y - 0.35, -0.3), P(L, y - 0.35, -3.5), P(0, y - 0.35, -3.5)); k.slab('dark', f, 0, y - 0.35, L, y, -0.6, -0.3, 1); }
      if (i % 2 === 0) k.slab('mull', f, -0.04, 0.55, 0.04, 13.6, -0.18, 0.02);
      for (const y of [0.55, 3.6, 4.8, 6.9, 8.8, 10.9, 12.8, 13.55]) k.slab('mull', f, 0, y - 0.05, L, y + 0.05, -0.18, 0.0);
    } else if (g === 'strip') {
      const hs = [[0, 0.6, L, 4.2], [0, 5.6, L, 8.4], [0, 9.6, L, 12.4]];
      k.wall('lime', f, 0, DT, A, hs);
      for (const h of hs) { k.quad(k.b('glassH'), f, 0, h[1], L, h[3], -0.15); k.quad(k.b('interiorH'), f, 0, h[1], L, h[3], -3); k.slab('mull', f, 0, h[1], L, h[1] + 0.08, -0.18, 0); k.slab('mull', f, 0, h[3] - 0.08, L, h[3], -0.18, 0); k.slab('mull', f, 0, (h[1] + h[3]) / 2 + 0.6, L, (h[1] + h[3]) / 2 + 0.68, -0.18, 0); }
      if (i % 2 === 0) k.slab('mull', f, -0.04, 0.6, 0.04, 12.4, -0.18, 0.02);
    } else {
      k.wall('lime', f, 0, DT, A);
      // pilaster joints read as vertical reveals every 1.5 m on solid parts
    }
    k.slab('lime', f, -0.01, 0, L + 0.01, 0.55, 0, 0.06, A); // base course
    k.slab('lime', f, -0.01, DT - 0.5, L + 0.01, DT, -0.3, 0.12, A); // coping band
    k.slab('lime', f, -0.01, 13.6, L + 0.01, 13.85, 0, 0.06, A);
  }
  k.cyl('roofFlat', DC[0], DC[1], DR - 0.2, DT - 0.6, DT - 0.59, 30, { a0, a1, top: true });
  // clerestory glass ring above the drum, set back, up to the canopy
  { const pts = k.cyl('glassDark', DC[0], DC[1], DR - 0.6, DT, 20.4, 18, { a0, a1, top: false });
    for (let i = 0; i < pts.length; i += 2) k.box('mull', pts[i][0] - 0.05, DT, pts[i][1] - 0.05, pts[i][0] + 0.05, 20.4, pts[i][1] + 0.05); }
  // fill between the drum and the main block at the clerestory level
  k.box('glassDark', -419.0, DT, 14.9, -414.4, 20.4, 21.5);

  // ---------- dark canopy roof rising toward the corner ----------
  { const yAt = (x, z) => 19.35 + 3.4 * (0.55 * Math.min(1, Math.max(0, (-403.8 - x) / 17.4)) + 0.45 * Math.min(1, Math.max(0, (23.5 - z) / 14.3)));
    const C4 = [[-421.2, 9.2], [-403.8, 9.2], [-403.8, 23.5], [-421.2, 23.5]].map(([x, z]) => [x, yAt(x, z), z]);
    const top = k.b('canopy'), bot = k.b('soffit'), th = 0.85;
    top.q(C4[3], C4[2], C4[1], C4[0]); bot.q(C4[0].map((v, i) => (i === 1 ? v - th : v)), C4[1].map((v, i) => (i === 1 ? v - th : v)), C4[2].map((v, i) => (i === 1 ? v - th : v)), C4[3].map((v, i) => (i === 1 ? v - th : v)));
    for (let i = 0; i < 4; i++) { const a = C4[i], b = C4[(i + 1) % 4]; top.q(a, b, [b[0], b[1] - th, b[2]], [a[0], a[1] - th, a[2]]); }
    k.f('canopy').q(C4[3], C4[2], C4[1], C4[0]);
    // posts hidden in the glazing; soffit downlights
    for (let x = -420; x < -405; x += 3) for (let z = 10; z < 22; z += 3) { const y = yAt(x, z) - th - 0.02; k.box('lampGlass', x - 0.12, y - 0.02, z - 0.12, x + 0.12, y, z + 0.12); } }

  // ---------- roof ----------
  k.flat('roofFlat', [[-419.0, 12.8], [-384.6, 13.2], [-385.0, 38.8], [-420.4, 38.2], [-420.3, 27.7], [-419.1, 27.7]], TOP - 0.6, 0.3);
  k.box('alum', -400, TOP - 0.6, 22, -392, TOP + 1.8, 30); k.box('alum', -412, TOP - 0.6, 27, -406, TOP + 1.2, 34); k.box('dark', -390, TOP - 0.6, 32, -387, TOP + 2.4, 35);

  // ---------- site ----------
  k.flat('tri', [[-437.2, -6.2], [-423.8, -6.2], [-423.8, 8.6], [-437.2, 8.6]], 0.05, 0.25); // reaches the corner walk
  k.flat('walk', [[-424.0, 8.6], [-384.0, 8.6], [-384.0, 12.9], [-410.1, 12.8], [-414.5, 10.1], [-419.2, 12.7], [-419.2, 38.4], [-424.0, 38.4]], 0.035, 0.25);
  // planting beds in front of the brick wing (leave the sidewalk around (-402, 5) clear for G7's drum prop)
  k.flat('mulch', [[-399.6, 11.0], [-386.0, 11.2], [-386.0, 13.1], [-399.6, 12.95]], 0.045, 0.3);
  k.flat('mulch', [[-404.8, 11.0], [-401.4, 11.0], [-401.4, 12.9], [-404.8, 12.9]], 0.045, 0.3);
  { const sh = k.b('shrub'), R = rng(3); for (let x = -399; x < -386.5; x += 0.9) { const z = 12.0 + (R() - 0.5) * 0.4, r = 0.45 + R() * 0.2, h = 0.5 + R() * 0.3; k.prism('shrub', [[x - r, z - r * 0.8], [x + r, z - r * 0.8], [x + r * 0.7, z + r * 0.8], [x - r * 0.7, z + r * 0.8]], 0.04, h, 1); } void sh; }
  // white fluted round planters
  for (const [x, z] of [[-422.6, 11.2], [-423.0, 30.5]]) { k.cyl('white', x, z, 0.62, 0, 0.85, 16); k.cyl('white', x, z, 0.7, 0.85, 0.95, 16); k.cyl('shrub', x, z, 0.55, 0.95, 1.35, 10); }
  for (const [x, z] of [[-421.9, 9.4], [-391.5, 9.4], [-421.9, 24.0], [-421.9, 36.5]]) k.lamp(x, z, 4.6);

  // ---------- far LOD ----------
  k.prism('brickBrown', [[-419.0, 12.8], [-384.6, 13.2], [-385.0, 38.8], [-420.4, 38.2], [-420.3, 27.7], [-419.1, 27.7]], 0, TOP, BK, { far: true });
  k.cyl('lime', DC[0], DC[1], DR, 0, DT, 12, { a0, a1, far: true });
  k.cyl('glass', DC[0], DC[1], DR + 0.03, 0.6, 13.6, 4, { a0: (204 / 180) * Math.PI, a1: (291 / 180) * Math.PI, top: false, far: true });
  { const B = k.f('lime'); for (const f of [NW, E, S, W3, W2]) B.q(f.P(0, 0, 0.03), f.P(f.L, 0, 0.03), f.P(f.L, 4.8, 0.03), f.P(0, 4.8, 0.03)); k.f('glassDark').q(CS.P(0, 0, 0.03), CS.P(CS.L, 0, 0.03), CS.P(CS.L, 19.9, 0.03), CS.P(0, 19.9, 0.03)); }

  const { group, tris, trisFar, draws, drawsFar } = k.finish(ID, [-402, 25]);
  return { id: ID, group, solids: [RING], stats: { tris, trisFar, draws, drawsFar }, update() {} };
}
