// Virginia C. Meredith Residence Hall (1952), 201 N Martin Jischke Dr. OSM way/128488696, Purdue GIS footprint (data/alt-dorms-w.json gis.mrdh).
// build(G, zone) -> contract object. Flat-roofed brick kit: lib/alt-dorms-w-modern.js (team dorms-w).
// Read from reference/alt/meredith/ (m-01 east porch and court, m-02 porch + sign + stair tower, m-05/m-06 SE wing over the lawn with the
// side door and exposed basement, m-09 roof seen from Meredith South, m-10..m-16 1950s aerials and elevations; notes.md) and USGS 3DEP LiDAR:
//  - X plan: a hub with four 13 m wide, ~45 m diagonal wings. The hub is a C of three-storey bars (north z 86.8-100.2, south z 113.6-130.9,
//    east x -776.5..-762.2) round a one-storey dining block (1Bowl / Sushi Boss) whose roof sits ~4 m above the west grade.
//  - Three storeys, floor-to-floor 3.15 m, ground floor ~1 m above the east lawn; parapet top 10.8 m (LiDAR roof 12.0 above the datum,
//    east lawn +1.2). Paired white replacement sashes on ~3.1 m bays; one continuous light cast-stone band under each row of windows;
//    silver prefinished coping; precast plinth with basement windows on the wings, where the ground falls away (m-05, m-06).
//  - East front: a 19 m porch on a 1 m concrete platform under a flat silver canopy on nine white round posts, steps down along the
//    face at both ends, white pipe rails, ground-floor lounge storefronts behind; the "MEREDITH HALL" ogee-topped board on two white posts
//    in the shrub bed (m-01, m-02); the brick stair tower in the NE re-entrant corner rises ~1.5 m above the roof with a recessed light
//    gridded precast panel and an overhanging white cap (m-01, m-02).
//  - Wing doors: white steel doors in precast surrounds up a 1 m stoop with pipe rails and a wall lamp (m-05).
//  - Roof: white membrane, four brick stair/elevator penthouses with concrete caps at the wing-hub junctions, brick stacks, units (m-09).
// Gaps: the west face of the hub, the dining block's west storefront and the NW/SW wing faces are not photographed (1950s aerials only):
// built to the same rhythm. Window counts per wing face are estimated (~3.2 m bays).
import { DoubleSide } from 'three';
import { std } from './lib/common.js';
import { canvasTex } from './lib/g7-extras-kit.js';
import { kit } from './lib/g5-farwest-kit.js';
import { modernMats, facade, westSite, picnic, SU, SV } from './lib/alt-dorms-w-modern.js';
import { fernMat, ferns, leafyShrubs } from './lib/alt-dorms-w-fh.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/meredith.json';

const p = [[-801.77, 100.22], [-801.78, 102.47], [-804.67, 102.48], [-804.64, 114.98], [-801.81, 114.96], [-801.84, 117.49], [-833.63, 149.72],
  [-824.27, 159.07], [-796.7, 130.86], [-771.77, 130.46], [-743.02, 158.61], [-733.85, 149.18], [-762.16, 120.99], [-762.32, 96.17],
  [-734.05, 67.44], [-743.35, 58.12], [-772.09, 86.76], [-796.03, 86.99], [-824.81, 58.65], [-834.14, 68.14]]; // GIS ring (z south)
const c1 = [-776.5, 100.22], c2 = [-776.5, 113.6], c3 = [-801.82, 113.6]; // inner corners of the C round the dining block (LiDAR)
const P = [...p.slice(5), p[0], c1, c2, c3]; // three-storey outline
const D = [p[0], p[1], p[2], p[3], p[4], c3, c2, c1]; // one-storey dining block
const TW = [[-762.32, 90.4], [-756.6, 90.4], [-756.6, 96.9], [-762.32, 96.9]]; // NE stair tower (LiDAR 12.3 m + cap)
const CEN = [-783, 108];
const FL = [1.0, 4.15, 7.3], TOP = 10.8;
const LONG = new Set([0, 2, 4, 6, 8, 10, 12, 14]), TIP = new Set([1, 5, 9, 13]), INNER = new Set([15, 16, 17]);
const PORCH = { x0: -762.16, x1: -758.86, z0: 100.2, z1: 119.0, h: 1.0, run: 1.8 }; // platform + a 6-riser stair off each end, along the face

function signTex() { // m-02: black board with an ogee top, cream serif capitals with a dark keyline, white routed border; transparent outside
  return canvasTex(1024, 384, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const shape = (i) => { g.beginPath(); g.moveTo(i, h - i); g.lineTo(i, 120 + i * 0.4); g.bezierCurveTo(w * 0.22, 120, w * 0.3, 18 + i, w / 2, 14 + i); g.bezierCurveTo(w * 0.7, 18 + i, w * 0.78, 120, w - i, 120 + i * 0.4); g.lineTo(w - i, h - i); g.closePath(); };
    g.fillStyle = '#f2f0ea'; shape(0); g.fill(); g.fillStyle = '#16191c'; shape(16); g.fill();
    g.strokeStyle = '#d9d4c4'; g.lineWidth = 5; shape(34); g.stroke();
    g.font = 'bold 112px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = '#3a3226'; g.strokeText('MEREDITH HALL', w / 2, h * 0.6); g.fillStyle = '#ece2c4'; g.fillText('MEREDITH HALL', w / 2, h * 0.6);
  }, { repeat: false });
}
function gridTex() { // light precast panel scored in a square grid (stair tower, m-01/m-02)
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e4e2dc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.035)' : 'rgba(255,255,255,.05)'; g.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
    g.fillStyle = 'rgba(120,118,110,.55)'; for (let k = 0; k <= 4; k++) { g.fillRect(k * 64 - 1, 0, 2, h); g.fillRect(0, k * 64 - 1, w, 2); }
  });
}

export async function build() {
  const K = kit('meredith', modernMats({ seed: 52, brick: [134, 58, 44], far: { wall: '#86402f', bay: 3.15, storey: 3.15, ww: 1.9, wh: 1.5, sill: 0.9 } }, {
    sign: std({ map: signTex(), alphaTest: 0.5, side: DoubleSide, roughness: 0.55 }),
    grid: std({ map: gridTex(), roughness: 0.85 }),
    door: std({ color: 0xf0efea, roughness: 0.45, metalness: 0.2 }),
    soffit: std({ color: 0xe8e8e4, roughness: 0.7 }),
    rtu: std({ color: 0xbfc1bf, roughness: 0.6, metalness: 0.35 }),
    sash: std({ color: 0xfafaf6, roughness: 0.45, metalness: 0.05, emissive: 0x3a3a38 }), // bright white frames even in shade (m-01, m-02)
    post: std({ color: 0xa7aaab, roughness: 0.4, metalness: 0.6 }), // thin grey steel porch posts (m-02)
    bush: fernMat({ base: [70, 96, 52], seed: 13 }), bush2: fernMat({ base: [128, 64, 48], seed: 17 }), // leafy shrubs; a burgundy-red one as in m-02
  }), { FAR: 250 }); leafyShrubs(K);
  const { B, F } = K;
  const decks = []; // walk-mode floors: {f, s0, s1, o0, o1, y(s,o)} in face frames, or world rects
  const steps = []; // physics for the drawn porch: platform, end flights, picket rail (relative to the module base)
  const col = (x0, z0, x1, z1, y0, y1) => steps.push({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], baseY: y0, topY: y1, surface: 'concrete', noProxy: true });
  const at = (f, x, z) => [(x - f.a[0]) * f.e[0] + (z - f.a[1]) * f.e[1], (x - f.a[0]) * f.n[0] + (z - f.a[1]) * f.n[1]];
  // thin straight tube between two 3D points (pipe rails), 4 sides
  const tube = (buf, a, b, r = 0.032) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), t = [d[0] / l, d[1] / l, d[2] / l];
    const u = Math.abs(t[1]) < 0.9 ? [-t[2], 0, t[0]] : [1, 0, 0], ul = Math.hypot(...u), e1 = u.map((v) => v / ul), e2 = [t[1] * e1[2] - t[2] * e1[1], t[2] * e1[0] - t[0] * e1[2], t[0] * e1[1] - t[1] * e1[0]];
    const ring = (c) => [0, 1, 2, 3].map((k) => { const an = (k / 4) * Math.PI * 2 + Math.PI / 4; return [0, 1, 2].map((i) => c[i] + (Math.cos(an) * e1[i] + Math.sin(an) * e2[i]) * r); });
    const A = ring(a), Bq = ring(b);
    for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4; buf.q(A[k], A[k1], Bq[k1], Bq[k], 1, 1); }
  };
  // pipe guard/hand rail along 3D points: posts every <=1.6 m, top rail at h and a mid rail
  const rail = (pts, h = 1.0, buf = B.sash, mid = true) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(L / 1.6));
      for (let k = 0; k <= n; k++) { if (k === 0 && i > 0) continue; const t = k / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t; K.cyl(buf, x, z, 0.032, y, y + h, 6); }
      tube(buf, [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]]);
      if (mid) tube(buf, [a[0], a[1] + h * 0.5, a[2]], [b[0], b[1] + h * 0.5, b[2]], 0.016);
    }
  };
  const bayGrid = (L, n, mg, w) => { const bay = n > 1 ? (L - 2 * mg - w) / (n - 1) : 0; return { bay, st: L / 2 - ((n - 1) * bay) / 2 }; };
  const WIN = { w: 1.9, h: 1.5, sill: 0.85, cols: 2, rows: [0.5], tint: [0.26, 0.3, 0.34], sillStone: false, blinds: 0.8, fw: 0.1, fd: 0.05 }; // chunky white sashes, curtains drawn (m-02)
  const BANDS = FL.map((y) => [y + 0.62, y + 0.85, 0.05]);
  const base = { floors: FL, top: TOP, win: WIN, bands: BANDS, coping: { h: 0.3, o: 0.12 }, bay: 3.2, fbay: 3.15 };
  const PL = { h: 1.0, basement: { y0: 0.12, h: 0.78, w: 1.7 } };

  // ---------------------------------------------------------------- three-storey bars and wings
  const faces = K.ringFaces(P);
  faces.forEach((f, i) => {
    if (LONG.has(i)) { // long wing faces: exposed basement on a precast plinth, one side door with a stoop
      const mg = 1.2, w = WIN.w, n = Math.floor((f.L - 2 * mg + 3.2 - w) / 3.2), { bay, st } = bayGrid(f.L, n, mg, w);
      const hub = Math.hypot(f.P(0, 0)[0] - CEN[0], f.P(0, 0)[2] - CEN[1]) < Math.hypot(f.P(f.L, 0)[0] - CEN[0], f.P(f.L, 0)[2] - CEN[1]) ? 0 : f.L;
      const want = hub === 0 ? 0.62 * f.L : 0.38 * f.L, di = Math.max(1, Math.min(n - 2, Math.round((want - st) / bay))), c = st + di * bay;
      facade(K, f, { ...base, n, margin: mg, bay, plinth: { ...PL, skipB: (k) => k === di }, skip: (k, j) => j === 0 && k === di, holes: [[c - 0.55, 1.0, c + 0.55, 3.2]] });
      sideDoor(f, c);
    } else if (TIP.has(i)) facade(K, f, { ...base, n: 3, margin: 3.0, plinth: PL });
    else if (i === 3 || i === 11) facade(K, f, { ...base, n: 8, margin: 0.8, win: { ...WIN, w: 2.0 }, plinth: { h: 0.55 } });
    else if (i === 7) { // east front behind the porch: lounge storefronts on the ground floor
      const { bay, st } = bayGrid(f.L, 8, 0.8, 2.0), sf = [];
      for (let k = 0; k < 8; k++) { const c = st + k * bay; sf.push([c - 1.25, 1.05, c + 1.25, 3.55]); }
      facade(K, f, { ...base, n: 8, margin: 0.8, win: { ...WIN, w: 2.0 }, plinth: { h: 0.55 }, skip: (k, j) => j === 0, holes: sf });
      sf.forEach(([s0, y0, s1, y1], k) => {
        const door = k === 2 || k === 5;
        K.win(f, s0, y0, s1, y1, { dep: 0.14, reveal: B.precast, frame: B.sash, fw: 0.07, fd: 0.04, cols: door ? 3 : 2, rows: [2.75], flatFrame: true, tint: [0.16, 0.18, 0.2], blinds: 0.15 });
        if (door) { const m = (s0 + s1) / 2; K.quad(B.sash, f, m - 0.03, y0, m + 0.03, 2.75, -0.08); K.quad(B.sash, f, m - 0.45, 2.0, m + 0.45, 2.06, -0.08); }
      });
    } else if (INNER.has(i)) facade(K, f, { ...base, y0: 4.0, margin: 1.0, skip: (k, j) => j === 0, bands: BANDS.slice(1) });
    else facade(K, f, { ...base, n: 0, plinth: { h: 0.55 } }); // 3.9 m return at the dining block
  });
  K.flatRoof(P, TOP - 0.35, { ph: 0.35, t: 0.3, copO: 0 });

  // white steel side door up a 1 m stoop: precast surround, transom light, wall lamp, five risers down the face, pipe rails (m-05)
  function sideDoor(f, c) {
    K.win(f, c - 0.55, 1.0, c + 0.55, 3.2, { dep: 0.14, reveal: B.precast, frame: B.sash, fw: 0.06, cols: 1, rows: [2.62], flatFrame: true, blinds: 0 });
    K.quad(B.door, f, c - 0.5, 1.0, c + 0.5, 2.6, -0.1); K.quad(B.glass, f, c - 0.12, 1.95, c + 0.12, 2.4, -0.095, 1, 1, [0.2, 0.22, 0.25]);
    K.blk(B.precast, f, c - 0.78, 1.0, c - 0.55, 3.45, -0.02, 0.07); K.blk(B.precast, f, c + 0.55, 1.0, c + 0.78, 3.45, -0.02, 0.07); K.blk(B.precast, f, c - 0.78, 3.2, c + 0.78, 3.45, -0.02, 0.07);
    K.blk(B.lampglass, f, c - 0.07, 3.62, c + 0.07, 3.86, 0, 0.14); K.blk(B.iron, f, c - 0.1, 3.86, c + 0.1, 3.92, 0, 0.17);
    const sd = f.L - c > c ? 1 : -1, s0 = c - 0.9, s1 = c + 0.9; // landing in front of the door, stair runs along the face away from the nearer end
    K.blk(B.precast, f, s0, -0.4, s1, 1.0, 0, 1.5);
    const sa = sd > 0 ? s1 : s0; for (let k = 1; k <= 4; k++) { const y = 1.0 - k * 0.2, e = sa + sd * 0.3 * k; K.blk(B.precast, f, Math.min(sa, e), -0.4, Math.max(sa, e), y, 0, 1.5); }
    const eEnd = sa + sd * 1.2; rail([f.P(sd > 0 ? s0 : s1, 1.0, 1.45), f.P(sa, 1.0, 1.45), f.P(eEnd, 0.2, 1.45)], 0.95);
    decks.push({ f, s0: Math.min(s0, eEnd), s1: Math.max(s1, eEnd), o0: 0, o1: 1.5, y: (s) => (s >= s0 && s <= s1 ? 1.0 : Math.max(0, 1.0 - Math.ceil(Math.abs(s - sa) / 0.3) * 0.2)) });
  }

  // ---------------------------------------------------------------- dining block (one storey; west storefront)
  const dF = K.ringFaces(D);
  dF.slice(0, 4).forEach((f, i) => {
    const holes = i === 2 ? [[0.8, 0.75, f.L - 0.8, 3.35]] : [];
    K.wall(B.brick, f, 0, 0.55, f.L, 4.4, holes, SU, SV); K.wall(B.precast, f, 0, -0.4, f.L, 0.55, holes, 0.5, 0.5, 0.04);
    K.blk(B.precast, f, -0.01, 3.55, f.L + 0.01, 3.75, -0.02, 0.05); K.blk(B.coping, f, -0.12, 4.15, f.L + 0.12, 4.4, -0.02, 0.12);
    if (i === 2) { K.curtain(f, 0.8, 0.75, f.L - 0.8, 3.35, { dep: 0.15, bay: 1.55, rows: [2.7], mbuf: B.sash, mw: 0.07, md: 0.1, reveal: B.precast, tint: [0.15, 0.17, 0.19], blinds: 0.1 }); }
    K.quad(F.brick, f, 0, 0, f.L, 4.4, 0, SU, SV);
  });
  K.flatRoof(D, 4.0, { ph: 0.4, t: 0.25, copO: 0 }); // far fill included
  for (const [x, z, a] of [[-792, 104.5, 0], [-786, 109.5, 0], [-781, 104.5, 0]]) { K.obox(B.rtu, x, z, a, 1.3, 0.8, 4.0, 5.2); K.obox(B.dark, x + 0.6, z, a, 0.45, 0.45, 5.2, 5.28); }
  K.obox(B.glass, -796.5, 108.5, 0, 1.6, 1.0, 4.0, 4.55); K.obox(B.sash, -796.5, 108.5, 0, 1.7, 1.1, 4.0, 4.15); // skylight

  // ---------------------------------------------------------------- roofscape: penthouses, stacks, units, vents (m-09)
  const ph = (x, z, a, hw, hd, y1) => { const c = Math.cos(a), s = Math.sin(a), q = (u, v) => [x + c * u - s * v, z + s * u + c * v], r = [q(-hw, -hd), q(hw, -hd), q(hw, hd), q(-hw, hd)];
    K.prism(B.brick, r, TOP - 0.4, y1, SU, SV, { top: false }); K.prism(B.precast, K.offsetRing(r, -0.12), y1, y1 + 0.28, 1, 1, { bottom: true }); K.prism(F.brick, r, TOP, y1 + 0.28, SU, SV); };
  for (const [x, z, a] of [[-801, 89.8, Math.PI / 4], [-771.2, 89.8, -Math.PI / 4], [-801, 127.8, -Math.PI / 4], [-771.2, 127.8, Math.PI / 4]]) ph(x, z, a, 3.0, 2.25, 13.7);
  for (const [x, z] of [[-786, 88.6], [-786, 129.3], [-818, 76], [-750, 140]]) K.box(B.brick, x - 0.6, TOP - 0.3, z - 0.75, x + 0.6, TOP + 1.7, z + 0.75, SU), K.box(B.precast, x - 0.7, TOP + 1.7, z - 0.85, x + 0.7, TOP + 1.85, z + 0.85);
  for (const [x, z, a] of [[-786, 93.5, 0], [-786, 124.2, 0], [-769.4, 102, Math.PI / 2], [-815.5, 140.5, -Math.PI / 4], [-752, 74, -Math.PI / 4]]) K.obox(B.rtu, x, z, a, 1.1, 0.7, TOP - 0.35, TOP + 0.75);
  const R = K.R; for (let i = 0; i < 26; i++) { // small exhaust vents / plumbing stacks along the corridor spines of the wings and bars
    const spines = [[p[5], p[6], p[7], p[8]], [p[9], p[10], p[11], p[12]], [p[13], p[14], p[15], p[16]], [p[17], p[18], p[19], p[0]]], sp = spines[i % 4], t = 0.12 + R() * 0.8;
    const m0 = [(sp[0][0] + sp[3][0]) / 2, (sp[0][1] + sp[3][1]) / 2], m1 = [(sp[1][0] + sp[2][0]) / 2, (sp[1][1] + sp[2][1]) / 2], x = m0[0] + (m1[0] - m0[0]) * t + (R() - 0.5) * 3, z = m0[1] + (m1[1] - m0[1]) * t + (R() - 0.5) * 3;
    K.cyl(B.steel, x, z, 0.12 + R() * 0.1, TOP - 0.35, TOP + 0.3 + R() * 0.4, 8);
  }

  // ---------------------------------------------------------------- NE stair tower: brick, gridded precast panel, white overhanging cap
  K.prism(B.brick, TW, 0.6, 12.3, SU, SV, { top: false }); K.prism(B.precast, K.offsetRing(TW, -0.04), 0, 0.6, 0.5, 0.5, { top: false });
  K.prism(B.soffit, K.offsetRing(TW, -0.3), 12.3, 12.68, 1, 1, { bottom: true }); K.prism(F.brick, TW, 0, 12.68, SU, SV);
  { const f = K.face([-756.6, 96.9], [-756.6, 90.4], [1, 0]), m = f.L / 2;
    K.quad(B.grid, f, m - 1.2, 4.0, m + 1.2, 11.4, 0.01, 1 / 2.4, 1 / 2.4);
    for (const [s0, y0, s1, y1] of [[m - 1.62, 3.6, m - 1.2, 11.82], [m + 1.2, 3.6, m + 1.62, 11.82], [m - 1.62, 3.6, m + 1.62, 4.0], [m - 1.62, 11.4, m + 1.62, 11.82]]) K.blk(B.precast, f, s0, y0, s1, y1, 0, 0.1); // limestone surround
    K.blk(B.precast, f, m - 1.75, 3.45, m + 1.75, 3.62, 0, 0.14); }

  // ---------------------------------------------------------------- east porch (m-01, m-02)
  { const { x0, x1, z0, z1, h, run } = PORCH;
    K.box(B.precast, x0, 0, z0, x1, h, z1);
    for (const [za, sd] of [[z0, -1], [z1, 1]]) { // six risers down along the face off each end
      for (let k = 1; k <= 5; k++) { const y = h - (k * h) / 6, zz = za + sd * 0.3 * k; K.box(B.precast, x0, 0, Math.min(za, zz), x1, y, Math.max(za, zz)); }
      const ze = za + sd * run; rail([[x1 - 0.1, h, za], [x1 - 0.1, h / 6, ze - sd * 0.3]], 0.95, B.sash, false); rail([[(x0 + x1) / 2, h, za], [(x0 + x1) / 2, h / 6, ze - sd * 0.3]], 0.95, B.sash, false);
    }
    rail([[x1 - 0.1, h, z0], [x1 - 0.1, h, z1]], 1.05);
    for (let z = z0 + 0.12; z < z1 - 0.05; z += 0.13) K.box(B.sash, x1 - 0.115, h + 0.06, z - 0.012, x1 - 0.085, h + 1.03, z + 0.012); // white pickets (m-02)
    K.box(B.sash, x1 - 0.13, h + 0.04, z0, x1 - 0.07, h + 0.08, z1); K.box(B.sash, x1 - 0.14, h + 1.02, z0, x1 - 0.06, h + 1.08, z1);
    K.box(B.coping, x0, 3.75, z0 - 0.4, x1 + 0.75, 4.2, z1 + 0.4); // deep canopy slab, tall silver fascia (m-02)
    B.soffit.q([x0, 3.745, z1 + 0.4], [x1 + 0.75, 3.745, z1 + 0.4], [x1 + 0.75, 3.745, z0 - 0.4], [x0, 3.745, z0 - 0.4], 1, 1);
    for (let k = 0; k < 9; k++) { const z = z0 + 0.5 + ((z1 - z0 - 1.0) * k) / 8; K.cyl(B.post, x1 - 0.25, z, 0.055, h, 3.75, 10); if (k < 8) K.cyl(B.lampglass, x0 + 1.5, z + (z1 - z0 - 1) / 16, 0.18, 3.7, 3.745, 10); }
    for (let k = 0; k < 7; k++) { const z = z0 + 2 + k * 2.4, x = x0 + 1.4; K.box(B.door, x - 0.32, h, z - 0.3, x + 0.32, h + 0.42, z + 0.3); K.box(B.door, x - 0.36, h + 0.42, z - 0.32, x - 0.28, h + 1.0, z + 0.32); } // white porch chairs
    K.fillPoly(B.mulch, [[x1, z0 + 0.4], [x1 + 2.4, z0 + 0.4], [x1 + 2.4, z1 - 0.4], [x1, z1 - 0.4]], 0.03, 0.5);
    const sh = []; for (let z = z0 + 1; z < z1 - 0.5; z += 1.3) if (Math.abs(z - 108.5) > 2.2) sh.push([x1 + 1.0, z]);
    ferns(B.bush, sh.filter((_, i) => i % 4 !== 1), { r: 0.75, h: 1.0, n: 12, w: 0.6 }); ferns(B.bush2, sh.filter((_, i) => i % 4 === 1), { r: 0.85, h: 1.5, n: 12, w: 0.6 });
    ferns(B.bush, sh.map(([x, z]) => [x + 0.15, z + 0.6]), { r: 0.55, h: 0.75, n: 9, w: 0.55 }); // filler between, so the bed reads as one mass
    decks.push({ rect: [x0, z0, x1, z1], y: () => h });
    col(x0, z0, x1, z1, -0.4, h);
    for (const [za, sd] of [[z0, -1], [z1, 1]]) for (let k = 1; k <= 5; k++) { const a = za + sd * 0.3 * (k - 1), b = za + sd * 0.3 * k; col(x0, Math.min(a, b), x1, Math.max(a, b), -0.4, h - (k * h) / 6); }
    col(x1 - 0.14, z0, x1 - 0.06, z1, h, h + 1.08);
    for (const [za, sd] of [[z0, -1], [z1, 1]]) decks.push({ rect: [x0, Math.min(za, za + sd * run), x1, Math.max(za, za + sd * run)], y: (x, z) => Math.max(0, h - Math.ceil(Math.abs(z - za) / 0.3) * (h / 6)) });
  }
  { // "MEREDITH HALL" board on two white posts in the bed in front of the porch (m-02)
    const x = -755.2, z = 108.5, hw = 1.3, y0 = 0.55, y1 = 1.52;
    B.sign.q([x, y0, z + hw], [x, y0, z - hw], [x, y1, z - hw], [x, y1, z + hw], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    B.sign.q([x - 0.06, y0, z - hw], [x - 0.06, y0, z + hw], [x - 0.06, y1, z + hw], [x - 0.06, y1, z - hw], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (const s of [-1, 1]) { K.box(B.door, x - 0.1, 0, z + s * (hw + 0.09) - 0.08, x + 0.04, 1.62, z + s * (hw + 0.09) + 0.08); K.box(B.door, x - 0.12, 1.62, z + s * (hw + 0.09) - 0.1, x + 0.06, 1.67, z + s * (hw + 0.09) + 0.1); }
    K.fillPoly(B.mulch, [[x - 1.2, z - 2.4], [x + 1.4, z - 2.4], [x + 1.4, z + 2.4], [x - 1.2, z + 2.4]], 0.035, 0.5);
  }

  // ---------------------------------------------------------------- grounds: walks, lamps, racks, benches, picnic tables, trees
  const site = westSite(K, { id: 'meredith', centre: CEN, r: 78, avoid: [P, D, TW],
    lamps: [[-748, 101], [-748, 116], [-741, 87], [-741, 130], [-812, 108], [-786, 76], [-786, 141]],
    racks: [[-747, 124, Math.PI / 4, 6], [-747, 93, -Math.PI / 4, 6], [-812, 121, Math.PI / 2, 5]],
    benches: [[-749, 108.5, -Math.PI / 2], [-760, 135, Math.PI / 4], [-760, 82, -Math.PI / 4]],
    noTree: [[-755, 108.5, 5]],
  });
  for (const [x, z, a] of [[-744.5, 136.5, Math.PI / 4], [-739.5, 132, Math.PI / 4], [-744.5, 80.5, -Math.PI / 4], [-739.5, 85, -Math.PI / 4], [-818, 130, -Math.PI / 4], [-818, 87, Math.PI / 4], [-789, 142, 0], [-789, 75, 0]]) picnic(K, x, z, a);

  const floor = (x, z) => {
    for (const d of decks) {
      if (d.rect) { const [a, b, c, e] = d.rect; if (x >= a && x <= c && z >= b && z <= e) return d.y(x, z); continue; }
      const [s, o] = at(d.f, x, z); if (s >= d.s0 && s <= d.s1 && o >= d.o0 && o <= d.o1) return d.y(s, o);
    }
    return undefined;
  };
  const h = K.finish({ solids: [P, D, TW, ...steps], centre: CEN, trees: site.trees, stats: {} });
  // room-kit ground floor from the plan (auto mode): the two porch storefront doors open, reached up the porch's end flights
  return roomkit(null, LAYOUT, { baseY: 0 }).finish({ ...h, floor, view: { x: -700, z: 108 }, replaces: ['way/128488696'] }, { auto: true, stoops: false });
}
