// Mackey Arena (1967; 2011 renovation and east wing): the brick drum with limestone pilasters, tan fascia and low ribbed tan dome,
// the brick base wrapping the south and west with the SOUTHWEST ENTRANCE portico, and the long two-storey east wing running north to a glass rotunda.
// build(G, zone) -> { id, group, solids, update, stats }. World metres (x east, z south), y = 0 ground.
// Measured: drum = least-squares circle through OSM way/74144839 (centre (-178.1, -671.3), r 47.56 = the fascia/roof edge, residual 0.13 m);
// base and wing = OSM way/195521218 (heightLidar 12.6) split along the drum; drum top 23.6 (OSM heightLidar); clerestories and the wing outline from the Esri ortho.
// Heights from the Commons photos (Julian Herzog 2016_01/02): base ~7.6 m with thin limestone bands, drum to ~15 m, fascia ~3.4 m, dome rise ~4.7 m.
// Guessed: bay rhythm of the drum window groups (alternating), wing window rhythm, the north rotunda glazing, rooftop units, no interior.
import { Group } from 'three';
import { Buf, fillPoly, inPoly, rng, std, tex } from './lib/common.js';
import { cnv, ct, cylY, drawCount, face, fband, fledge, fq, glassTex, lathe, lodSwitch, ngon, obox, prism, seamTex, wallHoles, boxRing } from './lib/g6-north-kit.js';
import data from './data/mackey.json';

const C = [-178.1, -671.3];
const RW = 45.4, RF = 47.6, HB = 7.6, HW = 12.6, HD = 15.2, HF = 18.6, APEX = 23.3;
const E = data.expansion;
const BASE = [...E.slice(78, 93), ...E.slice(0, 24)], WING = E.slice(23, 79);
const PR = (r, a) => [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)];
const P3 = (r, a, y) => { const p = PR(r, a); return [p[0], y, p[1]]; };
// which roof meets the drum at angle a: W = east wing (12.6), B = base (7.6), N = drum stands on the ground (north arc)
function zoneAt(a) { for (const r of [48.5, 50, 52]) { const [x, z] = PR(r, a); if (inPoly(x, z, WING)) return 'W'; if (inPoly(x, z, BASE)) return 'B'; } return 'N'; }
// face of a polygon edge with its normal pointing out of the polygon
function edgeFace(a, b, poly) {
  const F0 = face(a, b, C), m = [(a[0] + b[0]) / 2 + F0.n[0] * 0.3, (a[1] + b[1]) / 2 + F0.n[1] * 0.3];
  return inPoly(m[0], m[1], poly) ? face(a, b, m) : F0;
}
const kFor = (L, t = 1.4) => Math.max(1, Math.round(L / t)) / L; // brick uv scale with a whole number of tiles per wall piece

function signTex() {
  const [c, g] = cnv(512, 128); g.fillStyle = '#d9cfb8'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#2e2620'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 58px "Times New Roman", Georgia, serif'; g.fillText('MACKEY ARENA', 256, 48);
  g.font = 'bold 30px Arial, Helvetica, sans-serif'; g.fillText('SOUTHWEST ENTRANCE', 256, 100);
  return ct(c);
}
function pylonTex() {
  const [c, g] = cnv(128, 512); g.fillStyle = '#1d1e20'; g.fillRect(0, 0, 128, 512);
  g.fillStyle = '#cfb991'; g.fillRect(0, 0, 128, 10); g.fillRect(0, 502, 128, 10);
  g.fillStyle = '#f2efe8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 64px Arial, Helvetica, sans-serif';
  [...'MACKEY'].forEach((ch, i) => g.fillText(ch, 64, 60 + i * 76));
  return ct(c);
}
function curtainTex() { // storefront / curtain wall: blue-grey glass, light mullions, 4 x 4 lites per tile
  const [c, g] = cnv(256, 256), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#7f97a6'); gr.addColorStop(1, '#3a4b57');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const R = rng(11); for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${0.04 + R() * 0.06})`; g.fillRect(R() * 256, 0, 10 + R() * 30, 256); }
  g.fillStyle = '#c9ccc8'; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 5, 256); g.fillRect(0, i * 64, 256, 5); }
  return ct(c);
}

export async function build(G = {}, zone = {}) {
  void G; void zone;
  const brickT = tex('hifi/cary-quad/brick.jpg'), brickN = tex('hifi/cary-quad/brick_n.jpg', { srgb: false }), stoneT = tex('hifi/cary-quad/stone.jpg');
  const M = {
    brick: std({ map: brickT, normalMap: brickN, color: 0xe2b6a4, roughness: 0.92 }),
    stone: std({ map: stoneT, color: 0xf3ead6, emissive: 0x2a2620, roughness: 0.85 }),
    reveal: std({ color: 0xbdb3a0, roughness: 0.9 }),
    fascia: std({ color: 0xc8a57a, emissive: 0x1e170f, roughness: 0.65 }),
    soffit: std({ color: 0x9c8466, roughness: 0.8 }),
    dome: std({ map: seamTex({ base: '#c79f76', seam: '#946f4c', ribs: 8, seed: 7 }), roughness: 0.5, metalness: 0.25 }),
    slot: std({ map: glassTex({ n: 1, tr: 0, mullion: 0, frame: '#8a8478', seed: 5, w: 64, h: 256 }), roughness: 0.25, metalness: 0.3 }),
    door: std({ map: glassTex({ n: 2, tr: 0.8, mullion: 0.05, frame: '#3b3c3e', seed: 8 }), roughness: 0.2, metalness: 0.4 }),
    win: std({ map: glassTex({ n: 2, tr: 0.7, mullion: 0.06, frame: '#d6d0c2', seed: 9 }), roughness: 0.25, metalness: 0.3 }),
    curtain: std({ map: curtainTex(), roughness: 0.15, metalness: 0.5 }),
    gravel: std({ color: 0x938f87, roughness: 1 }),
    roofW: std({ color: 0xdcdad4, roughness: 0.9 }),
    dark: std({ color: 0x1b1c1e, roughness: 0.6 }),
    void: std({ color: 0x141618, roughness: 1 }),
    metal: std({ color: 0xb4b2ac, roughness: 0.5, metalness: 0.5 }),
    mech: std({ color: 0xa6a6a2, roughness: 0.7 }),
    sign: std({ map: signTex(), roughness: 0.7 }),
    pylon: std({ map: pylonTex(), roughness: 0.6 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const near = new Group(), far = new Group(); near.name = 'mackey-near'; far.name = 'mackey-far';
  const WB = (glass) => ({ wall: B.brick, reveal: B.reveal, glass, stone: B.stone, void: B.void });

  // ---------- drum: 24 bays (15 deg) of 3 flat facets, limestone pilasters between bays ----------
  const NF = 72, DA = (Math.PI * 2) / NF;
  const y0At = (z) => (z === 'W' ? HW - 0.45 : z === 'B' ? HB - 0.4 : 0);
  for (let i = 0; i < NF; i++) {
    const a0 = -Math.PI + i * DA, a1 = a0 + DA, z = zoneAt(a0 + DA / 2), y0 = y0At(z);
    const F = face(PR(RW, a0), PR(RW, a1), C), L = F.L, k = 3 / L, bay = Math.floor(i / 3), j = i % 3;
    const holes = [];
    if (z !== 'W') { // window group centred on the bay: 8 slots in even bays, 5 in odd bays, 1 m apart
      for (const d of bay % 2 === 0 ? [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5] : [-2, -1, 0, 1, 2]) {
        const s = d - (j - 1) * L + L / 2; if (s - 0.28 < 0.05 || s + 0.28 > L - 0.05) continue;
        holes.push({ s0: s - 0.27, s1: s + 0.27, h0: HB + 0.9, h1: HD - 1.5, d: 0.25, frame: 0 });
      }
    }
    if (z === 'N') holes.push({ s0: L / 2 - 0.5, s1: L / 2 + 0.5, h0: 2.2, h1: 3.2, d: 0.2, frame: 0.1 });
    wallHoles(WB(B.slot), F, 0, L, y0, HD, holes, { k });
    if (z !== 'W') fband(B.stone, F, 0, L, HB + 0.6, HB + 0.9, 0, 0.08, 1 / 2.7); // sill band under the slots
    if (z === 'N') { fband(B.stone, F, 0, L, 0, 0.8, 0, 0.08, 1 / 2.7); fband(B.stone, F, 0, L, HB - 0.35, HB, 0, 1.0, 1 / 2.7); }
    // roof annulus between the drum and the base / wing roofs (the OSM inner edges follow the fascia line)
    if (z !== 'N') { const yy = z === 'W' ? HW - 0.47 : HB - 0.42, rb = z === 'W' ? B.roofW : B.gravel; rb.q(P3(RW - 0.2, a0, yy), P3(RW - 0.2, a1, yy), P3(RF + 1.2, a1, yy), P3(RF + 1.2, a0, yy), 0.25, 0.25); }
  }
  for (let b = 0; b < 24; b++) {
    const a = -Math.PI + b * 15 * (Math.PI / 180), y0 = Math.min(y0At(zoneAt(a - 0.02)), y0At(zoneAt(a + 0.02)));
    obox(B.stone, PR(RW + 0.22, a), [-Math.sin(a), Math.cos(a)], 0.55, 0.3, y0, HD, 1 / 2.7);
  }
  // ---------- fascia band, soffit, dome, lantern ----------
  lathe(B.soffit, C[0], C[1], [[RW - 0.3, HD], [RF, HD]], 96);
  lathe(B.fascia, C[0], C[1], [[RF, HD], [RF, HF]], 96, { ku: 24, kv: 0.3 });
  lathe(B.fascia, C[0], C[1], [[RF, HF], [RF - 0.45, HF]], 96);
  lathe(B.stone, C[0], C[1], [[RF + 0.06, HD + 0.9], [RF + 0.06, HD + 1.05]], 96); // thin reveal line in the fascia (photo: a pale stripe)
  const r0 = RF - 0.3, rise = APEX - HF, RS = (r0 * r0 + rise * rise) / (2 * rise), yOf = (r) => APEX - RS + Math.sqrt(RS * RS - r * r);
  lathe(B.dome, C[0], C[1], [47.3, 43, 38, 32, 26, 20, 14, 8, 2.6].map((r) => [r, yOf(r)]), 96, { ku: 32, kv: 0.25 });
  cylY(B.metal, C[0], C[1], 2.6, yOf(2.6) - 0.05, APEX + 0.55, 16, 2.3); cylY(B.metal, C[0], C[1], 0.6, APEX + 0.55, APEX + 0.9, 8, 0.4);

  // ---------- base (south + west): brick, limestone water table and thin bands, coping; SW entrance portico ----------
  fillPoly(B.gravel, BASE, HB - 0.35, 0.25);
  const bands = (F, L, H) => { fband(B.stone, F, 0, L, 0, 0.9, 0, 0.07, 1 / 2.7); for (const y of [2.5, 3.7, 4.9]) fband(B.stone, F, 0, L, y, y + 0.12, 0, 0.03, 1 / 2.7); fband(B.stone, F, 0, L, H - 0.55, H, 0, 0.1, 1 / 2.7); fledge(B.stone, F, 0, L, H, -0.35, 0.1, 1 / 2.7); };
  for (let i = 0; i < 23; i++) {
    const a = E[i], b = E[i + 1], F = edgeFace(a, b, BASE), L = F.L; if (L < 0.2) continue;
    const k = kFor(L), holes = []; let glass = B.door;
    if (i === 13) { // doors left of the portico, under a limestone lintel
      const n = 3, w = 2.4, gap = (L - n * w) / (n + 1); for (let m = 0; m < n; m++) holes.push({ s0: gap + m * (w + gap), s1: gap + m * (w + gap) + w, h0: 0, h1: 3.3, d: 0.45, frame: 0.18, sill: false });
    } else if (i === 14 || i === 15) { // deep portico: open bays between brick piers, glass doors at the back
      const n = i === 14 ? 2 : 1, w = (L - 0.6 * (n + 1)) / n; for (let m = 0; m < n; m++) holes.push({ s0: 0.6 + m * (w + 0.6), s1: 0.6 + m * (w + 0.6) + w, h0: 0, h1: 4.3, d: 3.2, frame: 0 });
    } else if (L > 6 && i !== 16) { // occasional service door or window pair
      if (i === 8 || i === 11) holes.push({ s0: L / 2 - 0.9, s1: L / 2 + 0.9, h0: 0, h1: 2.7, d: 0.25, frame: 0.12, sill: false });
      else if (i >= 17) { glass = B.win; for (let s = 2.2; s + 1.6 < L - 1; s += 4.5) holes.push({ s0: s, s1: s + 1.6, h0: 1.2, h1: 4.6, d: 0.22, frame: 0.12 }); }
    }
    wallHoles(WB(glass), F, 0, L, 0, HB, holes, { k });
    bands(F, L, HB);
    if (i === 14) { fq(B.sign, F, L / 2 - 3.2, L / 2 + 3.2, 4.55, 5.85, 0.06, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    if (i === 14 || i === 15) for (const h of holes) fledge(B.reveal, F, h.s0, h.s1, 0.02, 0, -h.d + 0.01, 0.5); // portico floor
  }
  // bollards in front of the portico (photo 2016_02)
  { const F = edgeFace(E[14], E[16], BASE); for (let m = 0; m < 8; m++) { const p = F.P(-2 + m * 2.4, 0, 9.5 - m * 0.2); cylY(B.dark, p[0], p[2], 0.11, 0, 1.15, 8, 0.1); } }

  // ---------- east wing: two storeys, 12.6 m, bays of tall windows, glass rotunda at the north end, rooftop clerestories ----------
  fillPoly(B.roofW, WING, HW - 0.4, 0.25);
  for (let i = 23; i <= 66; i++) {
    const a = E[i], b = E[i + 1], F = edgeFace(a, b, WING), L = F.L; if (L < 0.2) continue;
    if (i >= 43 && i <= 55) { // rotunda curtain wall
      fq(B.stone, F, 0, L, 0, 0.6, 0.02, 1 / 2.7); fq(B.curtain, F, 0, L, 0.6, HW - 1.0, 0, 1 / 6); fq(B.stone, F, 0, L, HW - 1.0, HW, 0.02, 1 / 2.7); fledge(B.stone, F, 0, L, HW, -0.3, 0.02, 1 / 2.7);
      continue;
    }
    const k = kFor(L), holes = [], nb = Math.round(L / 4.5);
    if (L > 3) for (let m = 0; m < nb; m++) {
      const c = (m + 0.5) * (L / nb);
      if (m % 2 === 0) { holes.push({ s0: c - 0.9, s1: c + 0.9, h0: 1.0, h1: 4.0 }); holes.push({ s0: c - 0.9, s1: c + 0.9, h0: 6.0, h1: 10.4 }); }
      else for (const o of [-0.55, 0.55]) { holes.push({ s0: c + o - 0.3, s1: c + o + 0.3, h0: 1.0, h1: 4.0, frame: 0.1 }); holes.push({ s0: c + o - 0.3, s1: c + o + 0.3, h0: 6.0, h1: 10.4, frame: 0.1 }); }
    }
    wallHoles(WB(B.win), F, 0, L, 0, HW, holes, { k });
    fband(B.stone, F, 0, L, 0, 0.75, 0, 0.07, 1 / 2.7); fband(B.stone, F, 0, L, 4.6, 5.2, 0, 0.08, 1 / 2.7); fband(B.stone, F, 0, L, HW - 0.6, HW, 0, 0.1, 1 / 2.7); fledge(B.stone, F, 0, L, HW, -0.35, 0.1, 1 / 2.7);
  }
  { const F = edgeFace(E[78], E[23], WING), L = F.L; fq(B.brick, F, 0, L, HB - 0.4, HW, 0, kFor(L)); fband(B.stone, F, 0, L, HW - 0.6, HW, 0, 0.1, 1 / 2.7); }
  for (const r of [boxRing(-134.5, -786, -120, -777), boxRing(-129.8, -691.9, -116.3, -681.3), boxRing(-127.7, -646.9, -114.2, -640.8)]) {
    prism(B.curtain, r, HW - 0.4, 16, 1 / 6, false); fillPoly(B.roofW, r, 16, 0.25); prism(B.metal, r, 16, 16.4, 1, false);
  }
  const R = rng(17); // rooftop units
  for (let m = 0; m < 9; m++) { const x = -140 + R() * 14, z = -800 + m * 15 + R() * 4; if (!inPoly(x, z, WING) || !inPoly(x + 3, z + 2, WING)) continue; prism(B.mech, boxRing(x, z, x + 2 + R() * 2, z + 1.5 + R()), HW - 0.4, HW + 0.8 + R() * 0.8, 1); }
  // vertical MACKEY sign on the east facade (photo 2016_01)
  { const x = -112.6, z = -700; obox(B.dark, [x, z], [0, 1], 0.6, 0.18, 0, 1.2); obox(B.pylon, [x, z], [0, 1], 0.55, 0.15, 1.2, 7.2); }

  let tris = 0; for (const b of Object.values(B)) if (b.tris) { near.add(b.mesh()); tris += b.tris; }

  // ---------- far LOD: drum cylinder, fascia ring, dome cone, base and wing prisms ----------
  const FM = { brick: std({ color: 0x7e4636, roughness: 1 }), fascia: std({ color: 0xc8a57a, roughness: 0.8 }), dome: std({ color: 0xbf9a74, roughness: 0.6 }), roof: std({ color: 0xcac8c2, roughness: 1 }), glass: std({ color: 0x5f7684, roughness: 0.3 }) };
  const FB = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  cylY(FB.brick, C[0], C[1], RW, 0, HD, 32, RW, false);
  lathe(FB.fascia, C[0], C[1], [[RW, HD], [RF, HD]], 32); lathe(FB.fascia, C[0], C[1], [[RF, HD], [RF, HF]], 32);
  lathe(FB.dome, C[0], C[1], [[RF, HF], [32, yOf(32)], [14, yOf(14)], [0, APEX + 0.5]], 32);
  prism(FB.brick, BASE, 0, HB, 1, false); fillPoly(FB.roof, BASE, HB, 1);
  prism(FB.brick, WING, 0, HW, 1, false); fillPoly(FB.roof, WING, HW, 1);
  for (let i = 43; i <= 55; i++) { const F = edgeFace(E[i], E[i + 1], WING); fq(FB.glass, F, 0, F.L, 0.6, HW - 1, 0.03); }
  let farTris = 0; for (const b of Object.values(FB)) if (b.tris) { far.add(b.mesh()); farTris += b.tris; }
  far.visible = false;

  const group = new Group(); group.name = 'mackey'; group.add(near, far);
  lodSwitch(group, near, far, C, 300);
  const solids = [ngon(C[0], C[1], RW + 0.25, 48), BASE, WING];
  return { id: 'mackey', group, solids, update() {}, stats: { tris, farTris, drawsNear: drawCount(near), drawsFar: drawCount(far), centre: C } };
}
