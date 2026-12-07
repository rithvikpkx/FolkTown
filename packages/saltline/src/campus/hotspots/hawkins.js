// Hotspot: George A. Hawkins Hall (1968, graduate residence hall, ex Graduate House West; 430 W. Wood St). alt/dorms-north.
// Footprint: OSM way 117396585 (hifi-campus.json collider; 14 levels, 42.7 m, dark grey roof) split into its three volumes,
// read against the ESRI aerial (reference/alt/hawkins/hawkins-aerial-esri-grid.jpg):
//   * west slab (x 181-198, z 449-496): 9 room floors over a tall ground floor and a louvred mechanical top floor, pale membrane roof;
//   * central core (x 198-214, z 477-500): elevators / stairs / lounges, 11 floors, a brick penthouse and HVAC on its roof;
//   * east slab (x 214-229, z 481-546): the tall wing, 13 room floors + the louvred top floor, dark grey roof (OSM roof:colour).
// Elevations from the Purdue Housing photo (reference/alt/hawkins/hawkins-exterior-housing.jpg): orange-red brick, a slightly
// projecting brick pilaster between every window column, wide two-pane aluminium sliders, a top floor of white pyramid-hooded
// square vents over two thin concrete belts, a concrete band over the ground floor, plain brick corners and a flat parapet.
// Site: the curved concrete porte-cochere canopy (OSM: the arc of the building outline) that ties the west slab and the core
// entrance to the east slab, the horseshoe drop-off drive round a lawn island off the south street, walks to the west street
// and the south street, foundation beds, bikes, the service yard north of the east slab and the east walk along the lot.
// Units: metres, local y = 0 at the pad grade (the group sits at the terrain base).
import { BoxGeometry, DoubleSide, Mesh, MeshBasicMaterial } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { std, inPoly } from './lib/common.js';
import { kit, pbr, farTex } from './lib/g5-farwest-kit.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import {
  siteMats, membraneMat, brickTex, textTex, signQuad, terrainOf, drapeRibbon, drapePoly, campusLamp, trashCan, bench, bikeRow,
  condenser, car, dumpster, shrubLine, vCyl, rect,
} from './lib/alt-dorms-north-kit.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/hawkins.json';

export const ID = 'hawkins';
const VIEW = { x: 186, z: 556, yaw: -0.42 };
const PAD = rect(176, 444, 236, 504);
const SB = [1 / 2.4, 1 / 1.62]; // brickTex tile
const GF = 3.6, FL = 2.72; // ground floor height, typical floor
const M0 = 0.9, BAY = 2.7; // plain brick at the corners, target bay

// ---------- plan ----------
const WS = rect(181, 449.5, 198.3, 496.1);
const CORE = [[198.3, 479.6], [202.7, 479.6], [202.7, 476.5], [208.9, 476.5], [208.9, 479.6], [214, 479.6], [214, 497.2], [208.9, 497.2], [203.3, 497.2], [198.3, 497.2]];
const ES = rect(214, 481.3, 229.2, 545.6);
const VEST = rect(203.3, 497.2, 208.9, 500.6);
const top = (n, louvre) => (louvre ? GF + n * FL + FL + 0.75 : GF + n * FL + 1.4);
const VOLS = [
  { k: 'W', ring: WS, n: 9, louvre: true, roof: 'membrane' },
  { k: 'C', ring: CORE, n: 11, louvre: false, roof: 'membrane' },
  { k: 'E', ring: ES, n: 13, louvre: true, roof: 'darkroof' },
  { k: 'V', ring: VEST, vest: true },
];
for (const v of VOLS) { v.top = v.vest ? 3.85 : top(v.n, v.louvre); v.roofY = v.vest ? 3.85 : v.louvre ? v.top - 0.75 : v.top - 0.8; }
// the curved canopy (OSM outline, west end at the west slab, east end beside the east slab)
const CANOPY = [[203.4, 500.6], [202.8, 501.4], [201.9, 501.5], [199.2, 500.1], [196.2, 499], [192.6, 498.6], [188.5, 498.9], [189.4, 503.3], [193.2, 503.3], [196.5, 504], [199.5, 505.6], [202.1, 507.6], [204.3, 510.3], [205.6, 513.2], [206.4, 516.5], [206.4, 520.2], [210.9, 520.9], [211, 516.9], [210.6, 513.1], [209.4, 509.9], [207.8, 507.1], [207.7, 506.3], [207.9, 505.5], [208.9, 503.8], [209.1, 502.4], [208.9, 500.6]];
const CAN0 = 3.2, CAN1 = 3.9;
// horseshoe drop-off drive round a lawn island
const DC = [191, 521], DR = 12.5, DW = 6;
const ARM = [[DC[0] - DR, 521], [DC[0] - DR, 563]];
const YARD = [[214, 455], [239, 455], [239, 481.3], [214, 481.3]];
const ring = (c, r, n = 40) => Array.from({ length: n }, (_, i) => [c[0] + Math.cos((i / n) * Math.PI * 2) * r, c[1] + Math.sin((i / n) * Math.PI * 2) * r]);

export async function build(G = {}) {
  const TT = terrainOf(G), T = TT.t;
  const baseY = T ? T.liftBase('alt-dn-hawkins', PAD) : 0;
  if (T) T.flattenPoly(PAD, baseY, 5);
  const hW = (x, z) => (T ? T.heightAt(x, z) : 0), yAt = (x, z) => hW(x, z) - baseY;
  const site = siteMats();
  const K = kit(ID, {
    ...site,
    brick: std({ map: brickTex({ seed: 1968, base: [166, 96, 80], jit: 22, dark: 0.18, light: 0.06, mortar: '#a3978a' }), roughness: 0.88 }),
    precast: pbr('concrete034', { color: 0xe6e0d2, rough: 0.85, ns: 0.4 }),
    cconc: pbr('concrete034', { color: 0xd9d4c8, rough: 0.9, ns: 0.5 }),
    coping: std({ color: 0xb9b6ae, roughness: 0.55, metalness: 0.35 }),
    vent: std({ color: 0xe4e2dc, roughness: 0.55, metalness: 0.15 }),
    alu: std({ color: 0xc9ccce, roughness: 0.4, metalness: 0.55 }),
    glass: parallaxGlassMaterial({ name: 'hawkins_glass', room: [2.7, 2.72, 4.4], lit: 0.4, seed: 1968, color: 0x8ea2b0, envMapIntensity: 1.0, params: { side: DoubleSide } }),
    membrane: membraneMat(),
    darkroof: (() => { const m = membraneMat().clone(); m.color.setHex(0x5a5c60); return m; })(),
    ohd: std({ color: 0xc4bfb2, roughness: 0.6, metalness: 0.3 }),
    letters: std({ map: textTex(1024, 256, [{ t: 'HAWKINS HALL', size: 120, y: 110, color: '#2a2622', font: 'Georgia, "Times New Roman", serif' }, { t: 'PURDUE UNIVERSITY RESIDENCES', size: 46, y: 200, color: '#2a2622', font: 'Georgia, serif' }], '#ddd6c6'), roughness: 0.7 }),
    farW: std({ map: farTex({ wall: "#a2604f", win: '#5c6e7c', frame: '#cfd0cc', bay: BAY, storey: FL, ww: 1.55, wh: 1.05, sill: 0.95, seed: 3 }), roughness: 0.9 }),
    farL: std({ map: farTex({ wall: "#a2604f", win: '#d8d6d0', frame: '#d8d6d0', bay: BAY, storey: FL, ww: 1.0, wh: 1.0, sill: 0.85, speckle: false }), roughness: 0.9 }),
    farB: std({ color: 0xa2604f, roughness: 0.9 }),
  }, { FAR: 250 });
  const { B, F, R } = K;
  const boxes = [];

  // ---------- coverage: parts of a face hidden by a neighbouring volume, and up to what height ----------
  const coverOf = (self, f) => {
    const cuts = new Set([0, f.L]);
    for (const v of VOLS) if (v !== self) for (const [x, z] of v.ring) { const s = f.at(x, z), p = f.P(s, 0, 0); if (s > 0.01 && s < f.L - 0.01 && Math.hypot(p[0] - x, p[2] - z) < 0.6) cuts.add(s); }
    const cs = [...cuts].sort((a, b) => a - b), out = [];
    for (let i = 0; i + 1 < cs.length; i++) {
      const p = f.P((cs[i] + cs[i + 1]) / 2, 0, 0.3); let h = 0;
      for (const v of VOLS) if (v !== self && inPoly(p[0], p[2], v.ring)) h = Math.max(h, v.top);
      const last = out[out.length - 1];
      if (last && last.h === h) last.s1 = cs[i + 1]; else out.push({ s0: cs[i], s1: cs[i + 1], h });
    }
    return out;
  };
  // far LOD quad with uv aligned to the bays (u = (s - M0) / bay) and floors (v = (y - GF) / FL)
  const farQ = (buf, f, s0, y0, s1, y1, bay, v0 = GF) => buf.q(f.P(s0, y0), f.P(s1, y0), f.P(s1, y1), f.P(s0, y1), 1, 1, [[(s0 - M0) / bay, (y0 - v0) / FL], [(s1 - M0) / bay, (y0 - v0) / FL], [(s1 - M0) / bay, (y1 - v0) / FL], [(s0 - M0) / bay, (y1 - v0) / FL]]);

  // ---------- the brick volumes ----------
  const doorsAt = { W: [[189.2, 496.1]], E: [[221.6, 545.6]] }; // secondary entrances (canopy end of the west slab, south end of the east slab)
  for (const v of VOLS) {
    if (v.vest) continue;
    const yL = v.louvre ? GF + v.n * FL : null, pilTop = v.louvre ? yL - 0.6 : v.top - 1.25;
    for (const f of K.ringFaces(v.ring, 0.5)) {
      const ivs = coverOf(v, f).filter((iv) => iv.h < v.top - 0.01);
      if (!ivs.length) continue;
      const free = (s0, s1, y) => ivs.some((iv) => s0 >= iv.s0 + 0.25 && s1 <= iv.s1 - 0.25 && y >= iv.h);
      const L = f.L, n = Math.max(1, Math.round((L - 2 * M0) / BAY)), bay = (L - 2 * M0) / n, ww = Math.min(1.55, bay - 0.8);
      const cs = Array.from({ length: n }, (_, k) => M0 + (k + 0.5) * bay);
      const holes = [], wins = [], doors = [], dock = [];
      // doors: the bay nearest a door point on this face
      for (const [x, z] of doorsAt[v.k] ?? []) {
        const s = f.at(x, z), p = f.P(s, 0, 0);
        if (Math.hypot(p[0] - x, p[2] - z) > 0.3) continue;
        const c = cs.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a));
        if (free(c - 1.0, c + 1.0, 0)) doors.push(c);
      }
      // loading dock: east slab north face, middle bay pair
      if (v.k === 'E' && f.n[1] < -0.9) dock.push(cs[Math.floor(n / 2)]);
      for (const c of cs) {
        if (doors.includes(c)) { holes.push([c - 1.0, 0, c + 1.0, 2.6]); continue; }
        if (dock.includes(c)) { holes.push([c - 1.5, 0, c + 1.5, 3.1]); continue; }
        if (free(c - ww / 2, c + ww / 2, 1.1)) { const r = [c - ww / 2, 1.1, c + ww / 2, 2.8]; holes.push(r); wins.push(r); }
      }
      for (let i = 1; i <= v.n; i++) {
        const y0 = GF + (i - 1) * FL + 0.95;
        for (const c of cs) if (free(c - ww / 2, c + ww / 2, y0)) { const r = [c - ww / 2, y0, c + ww / 2, y0 + 1.05]; holes.push(r); wins.push(r); }
      }
      for (const iv of ivs) {
        const y0 = Math.max(iv.h, 0.9);
        K.wall(B.brick, f, iv.s0, y0, iv.s1, v.top, holes, SB[0], SB[1]);
        if (iv.h < 0.9) K.wall(B.precast, f, iv.s0, iv.h, iv.s1, 0.9, holes, 0.5, 0.5);
        if (iv.h < 0.9) K.blk(B.precast, f, iv.s0, 0.75, iv.s1, 0.9, 0, 0.05); // water table
        if (iv.h < GF) K.blk(B.precast, f, iv.s0, GF - 0.28, iv.s1, GF, 0, 0.05); // band over the ground floor
        if (v.louvre && iv.h < yL) { K.blk(B.precast, f, iv.s0, yL - 0.5, iv.s1, yL - 0.38, 0, 0.05); K.blk(B.precast, f, iv.s0, yL - 0.06, iv.s1, yL + 0.14, 0, 0.07); }
        if (!v.louvre && iv.h < pilTop) K.blk(B.precast, f, iv.s0, pilTop, iv.s1, pilTop + 0.18, 0, 0.06);
        // far: brick base, window grid, louvre floor (or plain brick top)
        const fy0 = iv.h;
        if (fy0 < GF) farQ(F.farB, f, iv.s0, fy0, iv.s1, GF, bay);
        const yTopW = v.louvre ? yL : GF + v.n * FL;
        if (Math.max(fy0, GF) < yTopW) farQ(F.farW, f, iv.s0, Math.max(fy0, GF), iv.s1, yTopW, bay);
        if (v.louvre) farQ(F.farL, f, iv.s0, Math.max(fy0, yL), iv.s1, v.top, bay, yL);
        else farQ(F.farB, f, iv.s0, Math.max(fy0, yTopW), iv.s1, v.top, bay);
      }
      // pilasters between the window columns (ground-floor band to the belts)
      for (let k = 0; k <= n; k++) {
        const s = M0 + k * bay, iv = ivs.find((q) => s - 0.2 >= q.s0 && s + 0.2 <= q.s1); if (!iv) continue;
        const y0 = Math.max(GF, iv.h); if (y0 < pilTop) K.blk(B.brick, f, s - 0.2, y0, s + 0.2, pilTop, 0, 0.1, SB[0], SB[1]);
      }
      // windows: two-pane aluminium sliders
      for (const r of wins) K.win(f, r[0], r[1], r[2], r[3], { dep: 0.12, reveal: B.precast, frame: B.vent, cols: 2, fw: 0.075, flatFrame: true, blinds: 0 });
      // top floor: square vents with white pyramid hoods
      if (v.louvre) for (const c of cs) {
        const y0 = yL + 0.65, y1 = y0 + 1.25, hw = 0.65; if (!free(c - hw, c + hw, y0)) continue;
        const a = f.P(c - hw, y0, 0.01), b = f.P(c + hw, y0, 0.01), cc = f.P(c + hw, y1, 0.01), d = f.P(c - hw, y1, 0.01), ap = f.P(c, (y0 + y1) / 2, 0.28);
        B.vent.tri(a, b, ap, [0, 0], [1, 0], [0.5, 0.5]); B.vent.tri(b, cc, ap, [0, 0], [1, 0], [0.5, 0.5]); B.vent.tri(cc, d, ap, [0, 0], [1, 0], [0.5, 0.5]); B.vent.tri(d, a, ap, [0, 0], [1, 0], [0.5, 0.5]);
        K.blk(B.vent, f, c - hw - 0.06, y0 - 0.06, c + hw + 0.06, y0, 0, 0.06);
      }
      // doors and the dock
      for (const c of doors) {
        K.curtain(f, c - 1.0, 0, c + 1.0, 2.6, { dep: 0.25, mbuf: B.alu, xs: [c - 1.0, c, c + 1.0], rows: [2.1], mw: 0.07, md: 0.1, blinds: 0, reveal: B.precast });
        K.blk(B.cconc, f, c - 1.6, 2.6, c + 1.6, 2.85, 0, 1.6); // small flat hood
      }
      for (const c of dock) {
        K.quad(B.ohd, f, c - 1.5, 0, c + 1.5, 3.1, -0.15, 1, 1);
        for (let y = 0.4; y < 3.1; y += 0.5) K.blk(B.ohd, f, c - 1.5, y, c + 1.5, y + 0.04, -0.15, -0.1);
        K.blk(B.black, f, c - 1.75, 0.6, c - 1.5, 1.3, 0, 0.12); K.blk(B.black, f, c + 1.5, 0.6, c + 1.75, 1.3, 0, 0.12); // bumpers
      }
    }
    K.flatRoof(v.ring, v.roofY, { ph: v.top - v.roofY, t: 0.3, roof: v.roof, cop: 'coping', copO: 0.05 });
  }

  // ---------- entrance vestibule (glass), the canopy and its columns ----------
  for (const f of K.ringFaces(VEST, 0.5)) {
    if (coverOf(VOLS[3], f).every((iv) => iv.h > 0)) continue;
    const front = f.n[1] > 0.9;
    K.curtain(f, 0.12, 0, f.L - 0.12, CAN0, { dep: 0, mbuf: B.alu, bay: front ? 1.4 : 1.2, rows: [2.4], mw: 0.08, md: 0.12, blinds: 0, reveal: false });
  }
  K.prism(B.cconc, VEST, CAN0, CAN1, 0.5, 0.5, { bottom: true });
  K.prism(B.cconc, CANOPY, CAN0, CAN1, 0.5, 0.5, { bottom: true });
  K.prism(B.coping, CANOPY, CAN1, CAN1 + 0.06, 0.5, 0.5); // metal fascia cap
  const cols = [[190.6, 501.6], [196.2, 502.3], [204.6, 508.7], [207.5, 514.6], [208.2, 519.6]];
  for (const [x, z] of cols) { const y = yAt(x, z); K.cyl(B.cconc, x, z, 0.24, y, CAN0 - 0.6, 12); K.cyl(B.cconc, x, z, 0.24, CAN0 - 0.6, CAN0, 12, 0.55); }
  // the walk under the canopy, a step up from the drive
  drapePoly(B.conc, CANOPY, hW, baseY, 0.14, 0.3);
  drapePoly(B.conc, rect(198.3, 497.2, 214, 503), hW, baseY, 0.14, 0.3);

  // ---------- roofs: core penthouse + HVAC, east slab exhaust fans, west slab units ----------
  const C = VOLS[1], CR = C.roofY;
  { const px0 = 201.6, px1 = 211.2, pz0 = 481.2, pz1 = 492.4, pt = CR + 3.4;
    K.box(B.brick, px0, CR, pz0, px1, pt - 0.9, pz1, SB[0]);
    K.box(B.vent, px0 + 0.05, pt - 0.9, pz0 + 0.05, px1 - 0.05, pt - 0.15, pz1 - 0.05, 1);
    K.box(B.coping, px0 - 0.05, pt - 0.15, pz0 - 0.05, px1 + 0.05, pt, pz1 + 0.05, 1);
    for (const [x, z] of [[200.4, 494], [203.2, 494.6], [206.4, 494.6], [209.6, 494.6], [212.4, 494]]) condenser(B, x, CR, z, 1.6, 1.4, 1.3); }
  for (let i = 0; i < 8; i++) { const x = 219 + (i % 4) * 2.4, z = 493.5 + Math.floor(i / 4) * 2.6; vCyl(B.metal, x, z, 0.45, VOLS[2].roofY, VOLS[2].roofY + 0.7, 10); vCyl(B.vent, x, z, 0.5, VOLS[2].roofY + 0.7, VOLS[2].roofY + 0.85, 10, undefined, 0.15); }
  for (const [x, z] of [[189, 462], [189, 478]]) condenser(B, x, VOLS[0].roofY, z, 2.2, 1.6, 1.4);
  K.box(B.coping, 184, VOLS[0].roofY, 470, 186, VOLS[0].roofY + 1.6, 472, 1); // roof hatch / stair

  // ---------- site ----------
  // horseshoe drive round the island, the arm to the south street, curbs
  const loop = ring(DC, DR, 48); loop.push(loop[0]);
  drapeRibbon(B.asph, loop, DW, hW, baseY, 0.05, 0.3);
  drapeRibbon(B.asph, ARM, DW, hW, baseY, 0.05, 0.3);
  { const c0 = ring(DC, DR - DW / 2, 48); c0.push(c0[0]); drapeRibbon(B.conc, c0, 0.3, hW, baseY, 0.16, 0.5); }
  // the island: lawn, a mulch ring round the oak, low shrubs on the drop-off side
  drapePoly(B.lawn, ring(DC, DR - DW / 2 - 0.2, 40), hW, baseY, 0.04, 0.5);
  drapePoly(B.mulch, ring(DC, 2.2, 20), hW, baseY, 0.07, 0.5);
  drapePoly(B.mulch, ring([DC[0] + 4.6, DC[1] - 4.2], 1.6, 16), hW, baseY, 0.07, 0.5);
  shrubLine(B, Array.from({ length: 10 }, (_, i) => { const a = 0.9 + i * 0.3; return [DC[0] + Math.cos(a) * 7.4, DC[1] + Math.sin(a) * 7.4]; }), yAt, R, { gap: 0.95, r: 0.36, mats: [B.shrub, B.yew, B.shrub2] });
  drapePoly(B.mulch, Array.from({ length: 22 }, (_, i) => { const a = 0.75 + (i < 11 ? i : 21 - i) * 0.3, r = i < 11 ? 8.3 : 6.5; return [DC[0] + Math.cos(a) * r, DC[1] + Math.sin(a) * r]; }), hW, baseY, 0.06, 0.5);
    for (const sd of [-1, 1]) drapeRibbon(B.conc, [[ARM[0][0] + sd * (DW / 2 + 0.15), 531], [ARM[0][0] + sd * (DW / 2 + 0.15), 562.5]], 0.3, hW, baseY, 0.16, 0.5);
  // service yard north of the east slab, dumpsters
  drapePoly(B.asph, YARD, hW, baseY, 0.05, 0.3);
  for (const [i, col] of [[0, B.bikeG], [1, B.bikeB]]) dumpster(B, 232 + i * 2.4, yAt(232 + i * 2.4, 458), 458, 0, col);
  // walks: canopy west end to the west street, the diagonal, canopy east end to the south street, the east walk by the lot
  const WALKS = [
    [[[158, 501.2], [188.8, 501.2]], 2.4], [[[164, 488.5], [178, 500.2]], 2.0], [[[208.6, 521], [208.6, 562]], 2.4],
    [[[233.6, 456], [233.6, 562]], 3.0], [[[229.2, 541], [233.6, 541]], 2.0], [[[221.6, 545.6], [221.6, 552], [233.6, 552]], 2.0],
    [[[181, 496.1], [181, 498.6], [188.5, 499.6]], 1.8],
  ];
  for (const [pts, w] of WALKS) drapeRibbon(B.conc, pts, w, hW, baseY, 0.07, 0.3);
  // foundation beds (mulch + shrubs): west slab west face, east slab west face south of the canopy, east slab south face
  const beds = [rect(178.4, 452, 181, 494), rect(211.4, 523, 214, 544), rect(215, 545.6, 220.3, 547.4), rect(223, 545.6, 228.6, 547.4), rect(229.2, 484, 231, 538)];
  for (const b of beds) drapePoly(B.mulch, b, hW, baseY, 0.06, 0.35);
  shrubLine(B, [[179.5, 453], [179.5, 493]], yAt, R, { gap: 1.25, r: 0.55, mats: [B.shrub, B.shrub2, B.yew] });
  shrubLine(B, [[212.6, 524], [212.6, 543]], yAt, R, { gap: 1.2, r: 0.55, mats: [B.shrub, B.yew] });
  shrubLine(B, [[215.5, 546.5], [220, 546.5]], yAt, R, { gap: 1.1, r: 0.45 }); shrubLine(B, [[223.4, 546.5], [228.2, 546.5]], yAt, R, { gap: 1.1, r: 0.45 });
  shrubLine(B, [[230.1, 485], [230.1, 537]], yAt, R, { gap: 1.6, r: 0.5, mats: [B.shrub2, B.yew] });
  // lamps, benches, cans, bikes, cars at the drop-off, the hall sign at the drive entrance
  for (const [x, z] of [[174.5, 528], [174.5, 548], [174.5, 561], [186, 506.5], [207.5, 528], [206.5, 545], [212.2, 503.5], [236.2, 470], [236.2, 500], [236.2, 530], [236.2, 556], [170, 503.4]]) campusLamp(B, x, yAt(x, z), z);
  for (const [x, z, a] of [[199.5, 503.6, 0], [204.8, 512.6, -1.1]]) bench(B, x, yAt(x, z) + 0.14, z, a + Math.PI);
  for (const [x, z] of [[197.4, 503.1], [206.1, 516.4], [188.2, 503.8], [221.6, 552.9]]) trashCan(B, x, yAt(x, z) + 0.1, z);
  bikeRow(B, 182, 497.6, 187.6, 497.6, (x, z) => yAt(x, z) + 0.07, R, 0.75);
  drapePoly(B.conc, rect(211, 525, 214, 532), hW, baseY, 0.075, 0.3); bikeRow(B, 212.6, 525.5, 212.6, 531.5, (x, z) => yAt(x, z) + 0.08, R, 0.6);
  car(B, 196.5, yAt(196.5, 508.6) + 0.05, 508.6, 0.2, B.carWhite);
  car(B, 186.2, yAt(186.2, 509.6) + 0.05, 509.6, -0.45, B.carBlue);
  car(B, DC[0] - DR, yAt(DC[0] - DR, 547) + 0.05, 547, -Math.PI / 2, B.carSilver);
  { const x = 186.6, z = 559, y = yAt(x, z); K.box(B.brick, x - 1.4, y - 0.3, z - 0.3, x + 1.4, y + 1.25, z + 0.3, SB[0]); K.box(B.precast, x - 1.5, y + 1.25, z - 0.35, x + 1.5, y + 1.35, z + 0.35, 1);
    const f = K.face([x - 1.3, z + 0.31], [x + 1.3, z + 0.31], [0, 1]); signQuad(B.letters, f, 0, y + 0.2, 2.6, y + 1.15, 0); }

  // ---------- trees: the island, the photo's pine and maples off the east slab, the west lawn ----------
  const trees = [[191, 521, 'oak', 1.05], [186.5, 516.5, 'maple', 0.8], [195.6, 516.8, "spruce", 0.7], [188, 526, 'linden', 0.7],
    [205.5, 532, 'spruce', 0.95], [204.2, 541, 'maple', 0.95], [214.5, 556, 'locust', 0.85], [200, 553, 'oak', 0.9],
    [171, 470, 'oak', 1.0], [172, 486, 'maple', 0.9], [170, 455, 'locust', 0.9], [176.2, 506, 'linden', 0.75]];

  // ---------- assemble ----------
  const res = K.finish({ solids: [], centre: [205, 500], trees: [], stats: {} });
  const group = res.group; group.position.y = baseY;
  const tg = buildWalkTrees({ trees: trees.map(([x, z, sp, scale]) => ({ x, z, y: yAt(x, z), sp, scale })) });
  tg.name = 'props'; group.add(tg);
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.onBeforeRender = (r, sc, camera) => tg.update(camera); group.add(pump);
  const Sd = (poly, t, surface = 'brick') => ({ poly, baseY: baseY - 1.5, topY: baseY + t, surface });
  const solids = VOLS.map((v) => Sd(v.ring, v.top));
  const disc = ring(DC, DR + DW / 2 + 0.5, 24);
  const clear = [disc, rect(ARM[0][0] - 3.5, 521, ARM[0][0] + 3.5, 563), YARD, CANOPY, ...beds];
  // room-kit ground floor from the plan (auto mode): the vestibule and the two slab-end doors open
  return roomkit(null, LAYOUT, { baseY }).finish({ id: ID, group, solids, boxes, terrainAware: true, view: VIEW, clear, update() {}, stats: { ...res.stats, trees: trees.length, baseY: +baseY.toFixed(2) } }, { auto: true, stoops: false });
}
