// University Hall Student Commons: lazy interior (academic-core alt team, interiors phase, 6 Dec 2026).
// Plan in the hall's local frame (hotspots/university-hall.js: x east, z south, centre (-95.3, 224.3), yaw 0.005; the
// interior kit's toW with the same origin/yaw is university-hall.js W()). The Commons fills the centre of the building
// between two partitions (z +-12.05) and out into the four centre pavilions (|x| 10.35 at |z| 5.75..12.05):
//   F1 (1.9): white marble (0.9 m tiles) with a grey-green patterned carpet under the cafe tables in the void; oak wainscot
//     with a cap rail; tall windows in oak casings with the round-cornered surround bead; brass sconces; three doors in the
//     pavilions (east x2, west x1) open to the exterior landings; oak slat ceiling under the west balcony.
//   Void (x +-4.2, z -6..12.05): two storeys to an oak coffered ceiling (11.75) in a white surround (11.2) with square
//     downlights; six hero cast-iron columns (after the reinstalled 1877 original: round shaft, bolted collar band, square
//     cap plate) on the balcony edges; the full-height feature wall at the south partition (dark panel, oak shelf grid,
//     plank "books", framed screen).
//   F2 balcony (6.6, slab 0.4): marble; steel fascia beams with brackets and a groove; cast-iron filigree railing (alpha
//     texture: bars + stadium loops) with a brass handrail; reached by an oak stair along the north edge of the void.
//   Partitions: oak-framed doorways (shallow vestibules, not enterable) with EXIT signs, F1 and F2.
//   Furniture: round white cafe tables with taupe chairs, a high oak counter with stools (east), burgundy high-back booths
//     and ottomans (west, F2), study desks (F2 east).
// References: reference/alt/univ/interior/ (Purdue-UniversityHall-StudentCommons.jpg, Purdue-University-Hall-Academy-
// Overlook.jpg, Purdue-UniversityHall-original-Column-reinstalled-2025.jpg; sources.txt). Colliders come from a dry pass
// of the same plan (university-hall.js).
import { std, fillPoly } from './common.js';
import { T, cv, ctex, hasDOM } from './g3-southwest-kit.js';
import { lathe } from './alt-academic-core-classical.js';

// elevations and plan (local, module base 0)
export const UI = {
  FL: 1.9, F2: 6.6, SOF: 6.2, CL: 11.2, REC: 11.75,
  XI: 8.75, XP: 10.35, ZP: 5.75, ZN: 12.05, // wall inner faces: centre block, pavilions, pavilion jogs, partitions
  VX: 4.2, VZ0: -6, // void: |x| < 4.2, z > -6
  DOOR_Z: 8.9, DOOR_W: 1.5, DOOR_TOP: 5.35,
};
export const UNIV_POLY = [[-10.35, -12.05], [10.35, -12.05], [10.35, -5.75], [8.75, -5.75], [8.75, 5.75], [10.35, 5.75], [10.35, 12.05],
  [-10.35, 12.05], [-10.35, 5.75], [-8.75, 5.75], [-8.75, -5.75], [-10.35, -5.75]];
/** the three exterior doors (pavilion fronts): east z -8.9 and +8.9, west z -8.9 */
export const UNIV_DOORS = [{ sx: 1, z: -8.9 }, { sx: 1, z: 8.9 }, { sx: -1, z: -8.9 }];

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

function exitTexture() {
  const c = cv(128, 54), g = c.getContext('2d');
  g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 128, 54);
  g.strokeStyle = '#b8b2a6'; g.lineWidth = 3; g.strokeRect(2, 2, 124, 50);
  g.fillStyle = '#d41c14'; g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('EXIT', 64, 29);
  return ctex(c);
}
// grey-green patterned carpet (one 1.2 m repeat): mottled ground, medallions and lattice
function carpetTexture() {
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#7f857b'; g.fillRect(0, 0, 256, 256);
  let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 3000; i++) { const v = (95 + r() * 60) | 0; g.fillStyle = `rgba(${v},${v + 5},${v - 4},0.22)`; g.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3); }
  g.lineCap = 'round';
  const medal = (x, y) => {
    g.strokeStyle = '#5d6359'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(x, y - 46); g.lineTo(x + 46, y); g.lineTo(x, y + 46); g.lineTo(x - 46, y); g.closePath(); g.stroke();
    g.strokeStyle = '#a3a89c'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 24, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#646a60'; g.lineWidth = 3;
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; g.beginPath(); g.arc(x + Math.cos(a) * 30, y + Math.sin(a) * 30, 10, a + 0.6, a + Math.PI * 1.6); g.stroke(); }
    g.fillStyle = '#9da296'; g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
  };
  for (const [x, y] of [[64, 64], [192, 192], [192, 64], [64, 192], [0, 0], [256, 0], [0, 256], [256, 256], [128, 128], [0, 128], [256, 128], [128, 0], [128, 256]]) {
    if ((x + y) % 128 === 0 && (x / 64) % 2 === 0) { g.strokeStyle = '#8c9286'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.stroke(); continue; }
    medal(x, y);
  }
  return ctex(c);
}
// cast-iron balcony filigree (1.2 m x 0.98 m per tile, alpha): rails, bars every 0.1 m, stadium loops on every other bar,
// a ring under each loop (the Overlook rendering)
function filigreeTexture() {
  const c = cv(256, 208), g = c.getContext('2d');
  g.clearRect(0, 0, 256, 208);
  g.fillStyle = '#ffffff'; g.strokeStyle = '#ffffff';
  g.fillRect(0, 0, 256, 7); g.fillRect(0, 196, 256, 12); g.fillRect(0, 178, 256, 4);
  for (let i = 0; i < 12; i++) g.fillRect(i * (256 / 12) + 8.6, 0, 4.5, 208);
  g.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const x = i * (256 / 6) + 10.9 + 256 / 24, w = 15, y0 = 30, y1 = 140;
    g.beginPath(); g.moveTo(x - w, y0 + w); g.arc(x, y0 + w, w, Math.PI, 0); g.lineTo(x + w, y1 - w); g.arc(x, y1 - w, w, 0, Math.PI); g.closePath(); g.stroke();
    g.beginPath(); g.arc(x, 160, 9, 0, Math.PI * 2); g.stroke();
  }
  const t = ctex(c); return t;
}
// feature-wall screen (WHY I CHOSE PURDUE loop)
function screenTexture() {
  const c = cv(512, 288), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 288); gr.addColorStop(0, '#2a3340'); gr.addColorStop(0.6, '#4d5866'); gr.addColorStop(1, '#1c2128');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 288);
  g.fillStyle = 'rgba(220,220,210,0.55)'; g.beginPath(); g.arc(390, 120, 70, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(120,120,115,0.6)'; g.beginPath(); g.arc(370, 100, 16, 0, Math.PI * 2); g.arc(410, 150, 10, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.font = 'bold 44px Arial, Helvetica, sans-serif'; g.textBaseline = 'middle';
  g.fillText('WHY I CHOSE', 30, 120); g.fillText('PURDUE', 30, 172);
  g.fillStyle = '#cfb991'; g.font = 'bold 22px Georgia, serif'; g.fillText('PURDUE UNIVERSITY', 300, 252);
  return ctex(c);
}

/** interior materials (lazy pass only: textures load on first approach) */
export function univInteriorMats() {
  const m = (color, roughness = 0.85, o = {}) => { const s = std({ color, roughness, ...o }); s.userData.interior = true; s.userData.lampLit = true; return s; };
  const mapped = (s, t, rx, ry = rx) => { if (t) { s.map = t; t.repeat.set(rx, ry); } return s; };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const canvasEmi = (fn, base, i, rx, ry) => {
    const t = hasDOM ? fn() : null;
    const s = m(t ? 0xffffff : base, 0.6, t ? { emissive: 0xffffff, emissiveIntensity: i, emissiveMap: t } : { emissive: base, emissiveIntensity: 0.5 });
    if (t) { s.map = t; t.repeat.set(rx, ry); }
    return s;
  };
  const oakT = T('hifi/univ/oak.jpg');
  const filT = hasDOM ? filigreeTexture() : null;
  const fil = m(0x3a3d40, 0.5, { metalness: 0.5 }); // dark painted cast iron (the Overlook rendering)
  if (filT) { fil.map = filT; fil.alphaTest = 0.5; }
  return {
    marble: mapped(m(0xffffff, 0.28), T('hifi/univ/marble.jpg'), 1 / 1.8),
    oak: mapped(m(0xf2d2b0, 0.55), oakT, 1 / 1.2),
    oakD: mapped(m(0xd2a47c, 0.6), oakT, 1 / 1.2),
    carpet: mapped(m(hasDOM ? 0xffffff : 0x7f857b, 0.97, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), hasDOM ? carpetTexture() : null, 1 / 1.2),
    plaster: m(0xf2eee6, 0.9), ceil: m(0xf7f6f2, 0.95), panel: m(0x3b3d3f, 0.85),
    iron: m(0x8a8d90, 0.42, { metalness: 0.55 }), filigree: fil, brass: m(0xb8924f, 0.35, { metalness: 0.75 }),
    light: emi(0xfff3e2, 2.0), shade: emi(0xffe4bc, 1.3),
    fabric: m(0x6c1f2e, 0.92), top: m(0xf0efea, 0.35), chairT: mapped(m(0x8a5e3e, 0.62), oakT, 1 / 0.6), chairT2: mapped(m(0x6a4630, 0.62), oakT, 1 / 0.6), dark: m(0x2c2c2e, 0.6),
    exit: canvasEmi(exitTexture, 0x5a0806, 0.9, 1 / 0.6, 1 / 0.25),
    screen: canvasEmi(screenTexture, 0x303a46, 1.1, 1, 1),
  };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// hero cast-iron column profiles (radius, y) per storey, bottom up: sleeve base, shaft, bolted collar band, flare under the
// square cap plate (the plates are boxes)
const COL_F1 = [[0.25, 1.9], [0.25, 2.02], [0.22, 2.07], [0.22, 2.5], [0.19, 2.56], [0.155, 2.64], [0.15, 4.3], [0.19, 4.33], [0.19, 4.42],
  [0.175, 4.45], [0.175, 4.6], [0.19, 4.63], [0.19, 4.72], [0.15, 4.76], [0.14, 5.45], [0.16, 5.58], [0.21, 5.74], [0.21, 5.77]];
const COL_F2 = [[0.22, 6.62], [0.22, 6.74], [0.19, 6.8], [0.14, 6.9], [0.14, 8.55], [0.175, 8.58], [0.175, 8.66], [0.165, 8.69], [0.165, 8.8],
  [0.175, 8.83], [0.175, 8.91], [0.14, 8.95], [0.13, 10.85], [0.15, 10.95], [0.2, 11.09], [0.2, 11.12]];

/**
 * The whole interior on kit K (createInterior with origin (C0, C1), yaw TH, base 0). dry: colliders, lights, nav only (the
 * eager pass in university-hall.js); otherwise geometry only (the lazy build). Deterministic: both passes walk one plan.
 */
export function* univPlan(K, dry = false) { // world: a generator (yields between sections: the lazy build runs in ~6 ms slices)
  const B = (k) => K.buf(k);
  const Q = (Bf, a, b, c, d, n, uvs) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs); else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]); };
  const Tn = (Bf, a, b, c, n) => { const ua = [a[0], a[2]], ub = [b[0], b[2]], uc = [c[0], c[2]]; if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.tri(a, b, c, ua, ub, uc); else Bf.tri(a, c, b, ua, uc, ub); };
  /** vertical quad p -> q (local [x,z]) from y0 to y1 facing n [nx,nz]; metre uvs */
  const Vq = (Bf, p, q, y0, y1, n, u0 = 0) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); Q(Bf, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [n[0], 0, n[1]], [[u0, y0], [u0 + L, y0], [u0 + L, y1], [u0, y1]]); };
  /** horizontal quad over four [x,z] points at y facing up (1) or down (-1) */
  const Hq = (Bf, a, b, c, d, y, up) => Q(Bf, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], [0, up, 0], [a, b, c, d]);
  const bx = (Bf, x0, y0, z0, x1, y1, z1) => K.box(Bf, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
  const { FL, F2, SOF, CL, REC, XI, XP, ZP, ZN, VX, VZ0 } = UI;
  const PL = B('plaster'), OK = B('oak'), BR = B('brass'), LT = B('light'), IR = B('iron'), PN = B('panel');

  // ======================= F1 floor (marble, carpet in the void, entry mats, door thresholds) =======================
  if (!dry) fillPoly(B('marble'), UNIV_POLY, FL, 1);
  for (const r of [[-XI, -ZN, XI, ZN], [XI, ZP, XP, ZN], [XI, -ZN, XP, -ZP], [-XP, ZP, -XI, ZN], [-XP, -ZN, -XI, -ZP]]) K.collide(rect(...r), -0.3, FL, { noNav: true, noProxy: true });
  const CA = B('carpet');
  Hq(CA, [-3.7, -3.0], [3.7, -3.0], [3.7, 11.0], [-3.7, 11.0], FL + 0.004, 1);
  for (const d of UNIV_DOORS) {
    const x0 = d.sx > 0 ? XP - 0.05 : -XP - 0.5, x1 = d.sx > 0 ? XP + 0.5 : -XP + 0.05;
    bx(B('marble'), x0, FL - 0.1, d.z - 0.75, x1, FL + 0.004, d.z + 0.75);
    K.collide(rect(x0, d.z - 0.75, x1, d.z + 0.75), -0.3, FL + 0.004, { noNav: true });
    const m0 = d.sx > 0 ? XP - 1.6 : -XP + 0.1, m1 = d.sx > 0 ? XP - 0.1 : -XP + 1.6;
    Hq(PN, [m0, d.z - 0.85], [m1, d.z - 0.85], [m1, d.z + 0.85], [m0, d.z + 0.85], FL + 0.005, 1);
  }

  yield;
  // ======================= F2 balcony slab + its carpets =======================
  K.slab({ x0: -XP, z0: -ZN, x1: XP, z1: ZN }, F2, { thick: F2 - SOF, holes: [{ x0: -VX, z0: VZ0, x1: VX, z1: ZN }, { x0: XI, z0: -ZP, x1: XP, z1: ZP }, { x0: -XP, z0: -ZP, x1: -XI, z1: ZP }], mat: 'marble', soffit: 'ceil', edge: 'iron' });
  Hq(CA, [-8.4, -5.4], [-5.0, -5.4], [-5.0, 5.4], [-8.4, 5.4], F2 + 0.004, 1);
  Hq(CA, [-3.4, -11.6], [3.4, -11.6], [3.4, -7.0], [-3.4, -7.0], F2 + 0.004, 1);
  yield;
  // oak slat ceiling under the west balcony (the Commons rendering, left) with two slot lights
  if (!dry) {
    for (let x = -8.62; x < -4.45; x += 0.16) bx(OK, x, SOF - 0.06, -5.6, x + 0.07, SOF - 0.005, 5.6);
    for (const x of [-7.6, -5.6]) K.fixtureStrip([x, -5.4], [x, 5.4], SOF - 0.065, { w: 0.06, mat: 'light', housing: false });
  }

  yield;
  // ======================= ceiling: white surround (11.2), oak coffered recess over the void (11.75) =======================
  const RX = 3.7, RZ0 = -5.5, RZ1 = 11.55;
  K.slab({ x0: -XP, z0: -ZN, x1: XP, z1: ZN }, CL + 0.1, { thick: 0.1, holes: [{ x0: -RX, z0: RZ0, x1: RX, z1: RZ1 }, { x0: XI, z0: -ZP, x1: XP, z1: ZP }, { x0: -XP, z0: -ZP, x1: -XI, z1: ZP }], mat: 'ceil', soffit: 'ceil', edge: 'oak' });
  Vq(OK, [-RX, RZ0], [RX, RZ0], CL + 0.1, REC, [0, 1]); Vq(OK, [-RX, RZ1], [RX, RZ1], CL + 0.1, REC, [0, -1]);
  Vq(OK, [-RX, RZ0], [-RX, RZ1], CL + 0.1, REC, [1, 0]); Vq(OK, [RX, RZ0], [RX, RZ1], CL + 0.1, REC, [-1, 0]);
  Hq(B('oakD'), [-RX, RZ0], [RX, RZ0], [RX, RZ1], [-RX, RZ1], REC, -1);
  const NCX = 5, NCZ = 11, CWX = (2 * RX) / NCX, CWZ = (RZ1 - RZ0) / NCZ;
  if (!dry) {
    for (let i = 1; i < NCX; i++) { const x = -RX + i * CWX; bx(OK, x - 0.08, REC - 0.3, RZ0, x + 0.08, REC, RZ1); }
    for (let j = 1; j < NCZ; j++) { const z = RZ0 + j * CWZ; bx(OK, -RX, REC - 0.3, z - 0.08, RX, REC, z + 0.08); }
    bx(OK, -RX - 0.12, CL - 0.04, RZ0 - 0.12, RX + 0.12, CL + 0.005, RZ0); bx(OK, -RX - 0.12, CL - 0.04, RZ1, RX + 0.12, CL + 0.005, RZ1 + 0.12);
    bx(OK, -RX - 0.12, CL - 0.04, RZ0, -RX, CL + 0.005, RZ1); bx(OK, RX, CL - 0.04, RZ0, RX + 0.12, CL + 0.005, RZ1);
    const sq = (x, z, y, r = 0.1) => Hq(LT, [x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r], y, -1);
    for (let i = 0; i < NCX; i++) for (let j = 0; j < NCZ; j++) if ((i + j) % 2 === 0) sq(-RX + (i + 0.5) * CWX, RZ0 + (j + 0.5) * CWZ, REC - 0.006, 0.08);
    const inside = (x, z, mg) => (Math.abs(x) <= XI - mg && Math.abs(z) <= ZN - mg) || (Math.abs(x) <= XP - mg && Math.abs(z) >= ZP + mg && Math.abs(z) <= ZN - mg);
    for (let x = -9.6; x <= 9.6 + 1e-6; x += 2.4) for (let z = -10.8; z <= 10.8 + 1e-6; z += 2.4) {
      if (!inside(x, z, 0.6)) continue;
      const inVoid = Math.abs(x) < VX + 0.3 && z > VZ0 - 0.3, inRec = Math.abs(x) < RX + 0.45 && z > RZ0 - 0.45 && z < RZ1 + 0.45;
      const inSlat = x < -4.4 && Math.abs(z) < 5.75;
      if (!inRec) sq(x, z, CL - 0.006);
      if (!inVoid && !inSlat) sq(x, z, SOF - 0.006);
    }
  }

  yield;
  // ======================= hero cast-iron columns + balcony edges =======================
  const FB0 = 5.85, FB1 = F2 + 0.02, RT = 7.6;
  for (const sx of [-1, 1]) for (const z of [-6, 0, 6]) {
    const x = sx * VX;
    if (!dry) {
      lathe(IR, x, z, COL_F1, 16, { crease: 0.6 }); lathe(IR, x, z, COL_F2, 16, { crease: 0.6 });
      bx(IR, x - 0.28, 5.77, z - 0.28, x + 0.28, FB0, z + 0.28); bx(IR, x - 0.25, 11.12, z - 0.25, x + 0.25, CL, z + 0.25);
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bx(PN, x + dx * 0.2 - 0.02, 5.765, z + dz * 0.2 - 0.02, x + dx * 0.2 + 0.02, 5.775, z + dz * 0.2 + 0.02); // bolt heads on the cap plate
    }
    K.collide(rect(x - 0.2, z - 0.2, x + 0.2, z + 0.2), FL, FB0, { surface: 'metal' });
    K.collide(rect(x - 0.2, z - 0.2, x + 0.2, z + 0.2), F2, CL, { surface: 'metal' });
  }
  { // steel fascia beams (west, east cut at the stair head, north) with a groove and brackets under them
    const beams = [[-VX - 0.15, VZ0 - 0.15, -VX + 0.15, ZN], [VX - 0.15, -4.35, VX + 0.15, ZN], [-VX - 0.15, VZ0 - 0.15, VX + 0.15, VZ0 + 0.15]];
    for (const [x0, z0, x1, z1] of beams) { bx(IR, x0, FB0, z0, x1, FB1, z1); K.collide(rect(x0, z0, x1, z1), FB0, FB1, { noNav: true, noProxy: true, surface: 'metal' }); }
    bx(PN, -VX + 0.15, 6.17, VZ0 + 0.15, -VX + 0.16, 6.26, ZN); bx(PN, VX - 0.16, 6.17, -4.35, VX - 0.15, 6.26, ZN);
    bx(PN, -VX + 0.15, 6.17, VZ0 + 0.15, VX - 0.15, 6.26, VZ0 + 0.16);
    if (!dry) {
      for (let z = VZ0 + 0.9; z < ZN - 0.4; z += 1.5) { bx(IR, -VX + 0.15, 5.55, z - 0.03, -VX + 0.3, FB0, z + 0.03); if (z > -4.2) bx(IR, VX - 0.3, 5.55, z - 0.03, VX - 0.15, FB0, z + 0.03); }
      for (let x = -VX + 1.2; x < VX - 0.5; x += 1.5) bx(IR, x - 0.03, 5.55, VZ0 + 0.15, x + 0.03, FB0, VZ0 + 0.3);
    }
  }
  { // filigree railing on the beams: alpha panel, iron posts every ~1.8 m, brass handrail; thin collider
    const FI = B('filigree');
    const rail = (a, b) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
      Q(FI, [a[0], FB1, a[1]], [b[0], FB1, b[1]], [b[0], RT, b[1]], [a[0], RT, a[1]], [n[0], 0, n[1]], [[0, 0], [L / 1.2, 0], [L / 1.2, 1], [0, 1]]);
      const ax = Math.abs(b[0] - a[0]) < 1e-6, h = 0.045;
      if (ax) bx(BR, a[0] - h, RT, Math.min(a[1], b[1]), a[0] + h, RT + 0.06, Math.max(a[1], b[1])); else bx(BR, Math.min(a[0], b[0]), RT, a[1] - h, Math.max(a[0], b[0]), RT + 0.06, a[1] + h);
      const np = Math.max(1, Math.round(L / 1.8));
      for (let i = 0; i <= np; i++) { const t = i / np, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; bx(B('dark'), x - 0.03, FB1, z - 0.03, x + 0.03, RT, z + 0.03); }
      const c = ax ? rect(a[0] - 0.06, Math.min(a[1], b[1]), a[0] + 0.06, Math.max(a[1], b[1])) : rect(Math.min(a[0], b[0]), a[1] - 0.06, Math.max(a[0], b[0]), a[1] + 0.06);
      K.collide(c, F2, RT + 0.06, { noNav: true, noProxy: true, surface: 'metal' });
    };
    rail([-VX + 0.05, VZ0 + 0.05], [-VX + 0.05, ZN]);
    rail([-VX + 0.05, VZ0 + 0.05], [VX - 0.05, VZ0 + 0.05]);
    rail([VX - 0.05, -4.3], [VX - 0.05, ZN]);
  }
  yield;
  // oak stair along the north edge of the void, up east onto the east balcony (24 x 0.196 m)
  K.stairs({ x: -3.0, z: -5.05, dir: [1, 0], width: 1.4, y0: FL, rise: F2 - FL, tread: 0.3, mat: 'oak', riserMat: 'plaster', stringerMat: 'iron', railMat: 'brass' });

  yield;
  // ======================= lining walls (plaster over oak wainscot, oak-cased windows + doors, vestibules) =======================
  const glassB = B('glass'), shade = B('shade'), exitB = B('exit');
  const lining = (ax, c, a0, a1, s, ops = []) => {
    const n = ax === 'x' ? [s, 0] : [0, s], tu = ax === 'x' ? [0, 1] : [1, 0];
    const pt = (u, d = 0) => (ax === 'x' ? [c - s * d, u] : [u, c - s * d]);
    const wb = (Bf, ua, ub, ya, yb, da, db) => { const p = pt(ua, da), q = pt(ub, db); bx(Bf, Math.min(p[0], q[0]), ya, Math.min(p[1], q[1]), Math.max(p[0], q[0]), yb, Math.max(p[1], q[1])); };
    const P3 = (u, y, d) => { const p = pt(u, d); return [p[0], y, p[1]]; };
    const ys = [...new Set([FL, CL, ...ops.flatMap((o) => [o.v0, o.v1])])].sort((p, q) => p - q);
    for (let i = 0; i + 1 < ys.length; i++) {
      const ya = ys[i], yb = ys[i + 1]; if (yb - ya < 1e-4) continue;
      const cut = ops.filter((o) => o.v0 <= ya + 1e-6 && o.v1 >= yb - 1e-6).map((o) => [o.u0, o.u1]).sort((p, q) => p[0] - q[0]);
      let u = a0; for (const [c0, c1] of cut) { if (c0 > u + 1e-4) Vq(PL, pt(u), pt(c0), ya, yb, n, u); u = Math.max(u, c1); }
      if (u < a1 - 1e-4) Vq(PL, pt(u), pt(a1), ya, yb, n, u);
    }
    for (const o of ops) {
      if (o.kind === 'open') continue;
      const R = o.kind === 'fake' ? PL : OK, d = o.d, cw = o.kind === 'win' ? 0.1 : 0.15;
      Vq(R, pt(o.u0), pt(o.u0, d), o.v0, o.v1, tu); Vq(R, pt(o.u1), pt(o.u1, d), o.v0, o.v1, [-tu[0], -tu[1]]);
      Hq(R, pt(o.u0), pt(o.u1), pt(o.u1, d), pt(o.u0, d), o.v1, -1);
      wb(OK, o.u0 - cw, o.u0, o.v0, o.v1 + cw, -0.035, 0); wb(OK, o.u1, o.u1 + cw, o.v0, o.v1 + cw, -0.035, 0); wb(OK, o.u0 - cw, o.u1 + cw, o.v1, o.v1 + cw, -0.035, 0);
      if (o.kind === 'win') {
        Hq(R, pt(o.u0), pt(o.u1), pt(o.u1, d), pt(o.u0, d), o.v0, 1);
        wb(OK, o.u0 - cw - 0.04, o.u1 + cw + 0.04, o.v0 - 0.05, o.v0 + 0.01, -0.08, 0.01); // stool
        Vq(glassB, pt(o.u0, d), pt(o.u1, d), o.v0, o.v1, n);
        if (!dry) { // round-cornered surround bead
          const off = 0.3, R2 = 0.3, ua = o.u0 - off, ub = o.u1 + off, vt = o.v1 + off, vb = o.v0 - 0.05, dd = -0.025, w = 0.045;
          K.beam(OK, P3(ua, vb, dd), P3(ua, vt - R2, dd), w); K.beam(OK, P3(ub, vb, dd), P3(ub, vt - R2, dd), w); K.beam(OK, P3(ua + R2, vt, dd), P3(ub - R2, vt, dd), w);
          for (let k = 0; k < 4; k++) {
            const t0 = (k / 4) * Math.PI / 2, t1 = ((k + 1) / 4) * Math.PI / 2;
            K.beam(OK, P3(ua + R2 - R2 * Math.cos(t0), vt - R2 + R2 * Math.sin(t0), dd), P3(ua + R2 - R2 * Math.cos(t1), vt - R2 + R2 * Math.sin(t1), dd), w);
            K.beam(OK, P3(ub - R2 + R2 * Math.cos(t0), vt - R2 + R2 * Math.sin(t0), dd), P3(ub - R2 + R2 * Math.cos(t1), vt - R2 + R2 * Math.sin(t1), dd), w);
          }
        }
      }
      if (o.kind === 'fake') { // shallow vestibule: back wall, marble floor, EXIT sign over the frame
        Vq(PL, pt(o.u0, d), pt(o.u1, d), o.v0, o.v1, n);
        Hq(B('marble'), pt(o.u0), pt(o.u1), pt(o.u1, d), pt(o.u0, d), o.v0 + 0.003, 1);
        const p = pt((o.u0 + o.u1) / 2, -0.06);
        K.box(exitB, p[0], o.v1 + 0.42, p[1], 0.6, 0.25, 0.06, ax === 'x' ? Math.PI / 2 : 0);
      }
    }
    for (const base of [FL, F2]) { // wainscot + cap rail (under the windows: up to the stool)
      const WT = base + 0.95, hits = ops.filter((o) => o.v0 < WT - 1e-3 && o.v1 > base + 1e-3).sort((p, q) => p.u0 - q.u0);
      const full = (ua, ub) => { if (ub - ua < 0.02) return; wb(OK, ua, ub, base, WT, -0.03, 0); wb(OK, ua, ub, WT, WT + 0.06, -0.06, 0); };
      let u = a0;
      for (const o of hits) {
        const g = o.kind === 'open' ? 0 : o.kind === 'win' ? 0.14 : 0.15;
        full(u, o.u0 - g);
        if (o.kind === 'win' && o.v0 - base > 0.1) wb(OK, o.u0 - g, o.u1 + g, base, o.v0 - 0.05, -0.03, 0);
        u = Math.max(u, o.u1 + g);
      }
      full(u, a1);
    }
  };
  const sconce = (ax, c, s, u, y) => {
    const pt = (d) => (ax === 'x' ? [c - s * d, u] : [u, c - s * d]);
    const a = pt(-0.02), b = pt(-0.24);
    const n = ax === 'x' ? [s, 0] : [0, s];
    bx(BR, Math.min(a[0], a[0] + n[0] * 0.02) - (ax === 'z' ? 0.06 : 0), y - 0.1, Math.min(a[1], a[1] + n[1] * 0.02) - (ax === 'x' ? 0.06 : 0), Math.max(a[0], a[0] + n[0] * 0.02) + (ax === 'z' ? 0.06 : 0), y + 0.1, Math.max(a[1], a[1] + n[1] * 0.02) + (ax === 'x' ? 0.06 : 0));
    K.beam(BR, [a[0], y, a[1]], [b[0], y + 0.1, b[1]], 0.025);
    K.box(shade, b[0], y + 0.24, b[1], 0.18, 0.18, 0.18);
  };
  const WIN1 = (u, w) => ({ u0: u - w / 2, u1: u + w / 2, v0: 2.45, v1: 5.25, d: 0.22, kind: 'win' });
  const WIN2 = (u, w) => ({ u0: u - w / 2, u1: u + w / 2, v0: 6.75, v1: 9.2, d: 0.22, kind: 'win' });
  const DOOR = (u) => ({ u0: u - UI.DOOR_W / 2, u1: u + UI.DOOR_W / 2, v0: FL, v1: UI.DOOR_TOP, d: 0.07, kind: 'door' });
  const FAKE = (u, base) => ({ u0: u - 0.7, u1: u + 0.7, v0: base, v1: base + 2.5, d: 1.2, kind: 'fake' });
  const CZ = [-4.05, -1.35, 1.35, 4.05];
  for (const s of [-1, 1]) {
    lining('x', s * XI, -ZP, ZP, -s, [...CZ.map((z) => WIN1(z, 1.15)), ...CZ.map((z) => WIN2(z, 1.0))]);
    if (!dry) for (const z of [-2.7, 0, 2.7]) { sconce('x', s * XI, -s, z, FL + 2.1); sconce('x', s * XI, -s, z, F2 + 2.0); }
    for (const sz of [-1, 1]) {
      const zc = sz * UI.DOOR_Z, door = UNIV_DOORS.some((d) => d.sx === s && d.z === zc);
      lining('x', s * XP, sz > 0 ? ZP : -ZN, sz > 0 ? ZN : -ZP, -s, [door ? DOOR(zc) : WIN1(zc, 1.5), WIN2(zc, 1.5)]);
      if (!dry) for (const dz of [-1.65, 1.65]) { sconce('x', s * XP, -s, zc + dz, FL + 2.1); sconce('x', s * XP, -s, zc + dz, F2 + 2.0); }
      lining('z', sz * ZP, s > 0 ? XI : -XP, s > 0 ? XP : -XI, sz, []); // pavilion jogs
    }
  }
  lining('z', ZN, -XP, XP, -1, [FAKE(-6.5, FL), FAKE(6.5, FL), FAKE(-6.5, F2), FAKE(6.5, F2), { u0: -VX, u1: VX, v0: FL, v1: CL, kind: 'open' }]);
  lining('z', -ZN, -XP, XP, 1, [FAKE(-6.5, FL), FAKE(0, FL), FAKE(6.5, FL), FAKE(-6.5, F2), FAKE(0, F2), FAKE(6.5, F2)]);

  yield;
  // ======================= feature wall (south partition, in the void) =======================
  {
    const z = ZN, X0 = -3.4, X1 = 3.4, Y0 = 2.95, Y1 = 10.5;
    Vq(PL, [-VX, z], [VX, z], FL, CL, [0, -1]);
    bx(OK, -VX, FL, z - 0.03, VX, FL + 0.95, z); bx(OK, -VX, FL + 0.95, z - 0.06, VX, FL + 1.01, z);
    Vq(PN, [X0, z - 0.02], [X1, z - 0.02], Y0, Y1, [0, -1]);
    const f = 0.16;
    bx(OK, X0 - f, Y0 - f, z - 0.09, X1 + f, Y0, z); bx(OK, X0 - f, Y1, z - 0.09, X1 + f, Y1 + f, z);
    bx(OK, X0 - f, Y0, z - 0.09, X0, Y1, z); bx(OK, X1, Y0, z - 0.09, X1 + f, Y1, z);
    for (const [y, xa, xb] of [[4.0, X0, -1.6], [4.0, 2.0, X1], [5.5, X0, X1], [7.0, -2.5, X1], [8.4, X0, 1.0], [9.4, -0.9, X1]]) bx(OK, xa, y - 0.04, z - 0.15, xb, y + 0.04, z - 0.02);
    for (const [x, ya, yb] of [[-1.6, Y0, 4.0], [2.0, Y0, 5.5], [-2.5, 5.5, Y1], [1.0, 7.0, Y1], [-0.9, 8.4, 9.4], [2.4, 7.0, 8.4]]) bx(OK, x - 0.04, ya, z - 0.15, x + 0.04, yb, z - 0.02);
    if (!dry) { // plank "books" standing and leaning on the shelves
      const plank = (x, y, h, lean) => K.beam(OK, [x, y, z - 0.09], [x + lean, y + h, z - 0.09], 0.1);
      for (let i = 0; i < 9; i++) plank(-0.05 + i * 0.11, 7.04, 1.1 + ((i * 7) % 3) * 0.08, 0);
      for (let i = 0; i < 7; i++) plank(-2.35 + i * 0.12, 8.44, 0.85, 0.28);
      for (let i = 0; i < 6; i++) plank(2.55 + i * 0.13, 5.54, 1.25, 0);
      for (let i = 0; i < 5; i++) plank(-3.3 + i * 0.12, 4.04, 1.2, -0.22);
      for (let i = 0; i < 6; i++) plank(-0.8 + i * 0.12, 9.44, 0.95, 0);
    }
    const sx0 = -1.4, sx1 = 1.4, sy0 = 2.4 + 0.95, sy1 = 4.95; // framed screen
    Q(B('screen'), [sx0, sy0, z - 0.06], [sx1, sy0, z - 0.06], [sx1, sy1, z - 0.06], [sx0, sy1, z - 0.06], [0, 0, -1], [[1, 0], [0, 0], [0, 1], [1, 1]]);
    bx(OK, sx0 - 0.2, sy0 - 0.2, z - 0.1, sx1 + 0.2, sy0, z - 0.02); bx(OK, sx0 - 0.2, sy1, z - 0.1, sx1 + 0.2, sy1 + 0.2, z - 0.02);
    bx(OK, sx0 - 0.2, sy0, z - 0.1, sx0, sy1, z - 0.02); bx(OK, sx1, sy0, z - 0.1, sx1 + 0.2, sy1, z - 0.02);
  }

  yield;
  // ======================= furniture =======================
  const CHS = [B('chairT'), B('chairT2')], DKm = B('dark'), TP = B('top'), FB = B('fabric');
  let ci = 0; // two walnut tones, a little yaw scatter (deterministic)
  const chairAt = (x, z, y, yaw0, o = {}) => {
    const CH = CHS[(ci * 7 + (ci >> 2)) % 2], yaw = yaw0 + (((ci++ * 37) % 11) - 5) * 0.035;
    const sh = y + (o.sh ?? 0.45), w = o.w ?? 0.44, cs = Math.cos(yaw), sn = Math.sin(yaw), P = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
    let p = P(0, 0); K.box(CH, p[0], sh, p[1], w, 0.05, 0.42, yaw);
    p = P(0, 0.2); K.box(CH, p[0], sh + 0.26, p[1], w, 0.34, 0.04, yaw);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p = P(u * (w / 2 - 0.03), v * 0.18); K.box(DKm, p[0], (y + sh) / 2, p[1], 0.025, sh - y, 0.025, yaw); }
  };
  const roundTable = (x, z, y, rot = 0, r = 0.45, n = 4) => {
    const h = y + 0.74;
    if (!dry) for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2, e0 = [x + Math.sin(a0) * r, z + Math.cos(a0) * r], e1 = [x + Math.sin(a1) * r, z + Math.cos(a1) * r];
      Tn(TP, [x, h, z], [e0[0], h, e0[1]], [e1[0], h, e1[1]], [0, 1, 0]);
      Vq(TP, e0, e1, h - 0.035, h, [Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)]);
    }
    bx(DKm, x - 0.04, y, z - 0.04, x + 0.04, h - 0.035, z + 0.04); bx(DKm, x - 0.24, y, z - 0.24, x + 0.24, y + 0.03, z + 0.24);
    for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; chairAt(x + Math.sin(a) * (r + 0.3), z + Math.cos(a) * (r + 0.3), y, a); }
    K.collide(rect(x - r, z - r, x + r, z + r), y, h + 0.02, { surface: 'wood' });
  };
  const desk = (x, z, y) => { // 1.6 x 0.8 oak study desk (long along x), two chairs each side
    const h = y + 0.74;
    bx(OK, x - 0.8, h - 0.04, z - 0.4, x + 0.8, h, z + 0.4);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bx(DKm, x + u * 0.74 - 0.02, y, z + v * 0.34 - 0.02, x + u * 0.74 + 0.02, h - 0.04, z + v * 0.34 + 0.02);
    for (const u of [-0.4, 0.4]) { chairAt(x + u, z - 0.72, y, Math.PI); chairAt(x + u, z + 0.72, y, 0); }
    K.collide(rect(x - 0.8, z - 0.4, x + 0.8, z + 0.4), y, h, { surface: 'wood' });
  };
  const booth = (x, z, y, yaw) => { // two burgundy high-back benches facing across an oak table
    const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
    for (const sv of [-1, 1]) {
      let p = P(0, sv * 0.78); K.box(FB, p[0], y + 0.22, p[1], 1.6, 0.44, 0.5, yaw);
      p = P(0, sv * 1.08); K.box(FB, p[0], y + 0.7, p[1], 1.7, 1.4, 0.14, yaw);
      p = P(0, sv * 0.98); K.box(FB, p[0], y + 0.72, p[1], 1.56, 0.5, 0.07, yaw);
    }
    let p = P(0, 0); K.box(OK, p[0], y + 0.72, p[1], 1.2, 0.04, 0.66, yaw); K.box(DKm, p[0], y + 0.35, p[1], 0.08, 0.7, 0.08, yaw);
    for (const su of [-1, 1]) { p = P(su * 0.84, 0); K.box(FB, p[0], y + 0.5, p[1], 0.04, 1.0, 2.3, yaw); }
    K.collide([P(-0.86, -1.15), P(0.86, -1.15), P(0.86, 1.15), P(-0.86, 1.15)], y, y + 1.4, { surface: 'wood' });
  };
  const ottoman = (x, z, y) => {
    if (!dry) lathe(FB, x, z, [[0.25, y], [0.25, y + 0.4], [0.23, y + 0.42], [0.001, y + 0.42]], 12, { crease: 0.5 });
    K.collide(rect(x - 0.25, z - 0.25, x + 0.25, z + 0.25), y, y + 0.42, { surface: 'wood' });
  };
  yield;
  // F1 cafe in the void: 8 round tables, staggered, 3 or 4 chairs (the Commons rendering is sparse)
  for (let j = 0; j < 4; j++) for (const i of [-1, 1]) roundTable(i * 2.0 + (j % 2 ? 0.5 : -0.5), -0.6 + j * 2.9, FL, (j + (i > 0 ? 1 : 0)) * 0.7, 0.45, ((i > 0 ? 1 : 0) + j) % 2 ? 3 : 4);
  roundTable(-1.6, -9.6, FL, Math.PI / 4); roundTable(1.6, -9.6, FL, 0); roundTable(7.0, -11.0, FL, Math.PI / 4); roundTable(7.0, -6.8, FL, 0);
  roundTable(6.6, 6.7, FL, Math.PI / 4); roundTable(6.6, 10.9, FL, 0); roundTable(-9.2, 7.1, FL, 0); roundTable(-6.4, 10.8, FL, Math.PI / 4);
  { // F1 east: high oak counter with stools both sides
    const y = FL, h = y + 1.05;
    bx(OK, 6.55, y, -4.5, 7.45, h - 0.05, 4.5); bx(PN, 6.62, y, -4.45, 7.38, y + 0.1, 4.45); bx(OK, 6.45, h - 0.05, -4.6, 7.55, h, 4.6);
    K.collide(rect(6.45, -4.6, 7.55, 4.6), y, h, { surface: 'wood' });
    for (let z = -4; z <= 4 + 1e-6; z += 1) { chairAt(6.0, z, y, -Math.PI / 2, { sh: 0.75, w: 0.4 }); chairAt(8.0, z, y, Math.PI / 2, { sh: 0.75, w: 0.4 }); }
  }
  booth(-6.4, -2.7, FL, 0); booth(-6.4, 2.7, FL, 0); booth(-7.0, -7.2, FL, Math.PI / 2); booth(-7.6, 9.0, FL, Math.PI / 2);
  for (const [x, z] of [[-6.9, -0.35], [-6.0, 0.35], [-7.6, 0.4], [-5.6, 10.9 - 2.2], [-9.6, -11.3], [-8.9, -11.3]]) ottoman(x, z, FL);
  yield;
  // F2: booths + ottomans west, desks east, lounge north, tables in the south pavilions
  booth(-6.6, -2.7, F2, 0); booth(-6.6, 2.7, F2, 0); booth(-7.4, -9.0, F2, Math.PI / 2);
  for (const [x, z] of [[-6.4, 0], [-7.3, 0.3], [-5.5, -0.3], [-9.4, 7.0], [-9.4, 7.7]]) ottoman(x, z, F2);
  for (const z of [-3.2, 0, 3.2]) desk(6.6, z, F2);
  desk(7.0, -9.8, F2); desk(7.0, -7.4, F2);
  roundTable(-2.0, -9.5, F2, 0); roundTable(2.0, -9.5, F2, Math.PI / 4); roundTable(-7.0, 9.6, F2, Math.PI / 4); roundTable(7.0, 9.0, F2, 0); roundTable(7.0, 6.9, F2, Math.PI / 4);

  yield;
  // ======================= fake light pools =======================
  if (!dry) {
    const P1 = { y: FL + 0.012, color: 0xfff0dc, intensity: 0.16 }, P2 = { y: F2 + 0.012, color: 0xfff0dc, intensity: 0.15 };
    K.lightPool(0, 4, 6.5, { ...P1, sx: 0.65, sz: 1.3, intensity: 0.14 });
    for (const x of [-6.5, 6.5]) for (const z of [-3, 3]) { K.lightPool(x, z, 2.6, P1); K.lightPool(x, z, 2.4, P2); }
    for (const [x, z] of [[0, -9], [-6.5, -9], [6.5, -9], [-6.8, 9], [6.8, 9]]) { K.lightPool(x, z, 3, P1); K.lightPool(x, z, 2.6, P2); }
  }

  yield;
  // ======================= lights (8, warm white) + nav + containment =======================
  if (dry) {
    const W = 0xfff0dc;
    K.light(0, 9.8, 3, { intensity: 26, distance: 24, color: W });
    K.light(0, 4.8, 5, { intensity: 14, distance: 14, color: W });
    K.light(6.6, 5.2, 0, { intensity: 12, distance: 14, color: W }); K.light(-6.6, 5.2, 0, { intensity: 12, distance: 14, color: W });
    K.light(0, 5.2, -9, { intensity: 14, distance: 16, color: W });
    K.light(6.6, 10.2, 2, { intensity: 12, distance: 14, color: W }); K.light(-6.6, 10.2, 2, { intensity: 12, distance: 14, color: W });
    K.light(0, 10.2, -9, { intensity: 14, distance: 16, color: W });
    K.navDisc(0, 4, 5); K.navDisc(0, -9, 3.5);
    const nw = (ax, az, bx2, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx2, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
    for (const d of UNIV_DOORS) nw(d.sx * 7.5, d.z, d.sx * 12.8, d.z, 1.4);
    nw(-3.6, -5.05, 4.8, -5.05, 1.2);
    K.interior({ x0: -XI, z0: -ZN, x1: XI, z1: ZN }, FL - 0.4, CL + 0.1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.interior({ x0: sx > 0 ? XI : -XP, z0: sz > 0 ? ZP : -ZN, x1: sx > 0 ? XP : -XI, z1: sz > 0 ? ZN : -ZP }, FL - 0.4, CL + 0.1);
  }
}
