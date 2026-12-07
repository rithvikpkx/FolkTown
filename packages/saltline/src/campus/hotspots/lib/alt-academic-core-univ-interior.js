// University Hall ground floor + Student Commons: lazy interior (academic-core alt team, interiors phase, 7 Dec 2026).
// Plan in the hall's local frame (hotspots/university-hall.js: x east, z south, centre (-95.3, 224.3), yaw 0.005; the
// interior kit's toW with the same origin/yaw is university-hall.js W()). Layout from the official floor plans, finishes
// from the Commons / Overlook renderings: reference/hifi-v2/interiors/univ/layout-spec.md (plan / photo / inferred tags,
// deviations). The 1877 block is a centre hall with closed classroom ends:
//   Student Commons (F1 1.9): the two-storey void (x +-3.3) under an oak coffered ceiling (11.75) with four hero cast-iron
//     columns on the balcony edges, steel fascia beams, a cast-iron filigree railing; white marble, a patterned carpet under
//     the cafe tables, oak wainscot, tall windows in oak casings with the round-cornered surround bead; the full-height
//     feature wall closes the south side. West aisle: high oak counter; east aisle: oak slat ceiling, burgundy booths;
//     north-east bay beside a glass huddle room (136); the north-west lobby leads to the elevator and the stair.
//   F2 (6.6): the west corridor (2H02, glass conference room 217, study alcove 213) and the Academy Overlook (east) look
//     over the void; the north corridor (2H06) joins them past the stair head.
//   North / south: cross corridors (1H06 / 1H01) behind iron-and-glass screens to the pavilion vestibules (east doors);
//     the north-west stair (1S02) from the west door up to F2; classroom 129 (whiteboard, tablet chairs). Other rooms are
//     closed doors.
// Colliders: univShellSolids() turns the outline minus these rooms into the shell solids (university-hall.js), the dry
// pass of univPlan() adds stairs, partitions and furniture. Both passes walk one plan.
import { std, inPoly } from './common.js';
import { T, cv, ctex, hasDOM } from './g3-southwest-kit.js';
import { clearArchGlassMaterial } from './glass.js';
import { lathe } from './alt-academic-core-classical.js';

// elevations (local, module base 0): floor, Commons soffit, F2 floor, F2 ceiling, coffer recess, hall ceiling, stair
// ceiling, interior door head, exterior door head, F2 corridor ceiling, shell top
export const UI = { FL: 1.9, SOF: 6.2, F2: 6.6, CL: 11.2, REC: 11.75, HC: 5.6, SC: 10.9, DTI: 4.2, DT: 5.35, HC2: 10.3, TOP: 19.65 };
const { FL, SOF, F2, CL, REC, HC, SC, DTI, DT, HC2 } = UI;

// ---- rooms ----
const R = (id, x0, x1, z0, z1, y0, y1, o = {}) => ({ id, x0, x1, z0, z1, y0, y1, fl: 'marble', ...o });
export const UNIV_ROOMS = [
  // Student Commons (113)
  R('cv', -3.3, 3.3, -2.8, 6.0, FL, REC, { wains: 1, cof: 1 }),
  R('cw1', -8.75, -3.3, -2.8, 6.0, FL, SOF, { wains: 1 }),
  R('ce1', 3.3, 8.75, -2.8, 6.0, FL, SOF, { wains: 1, slat: 1 }),
  R('lob', -5.2, -3.3, -6.0, -2.8, FL, SOF, { wains: 1 }),
  R('bay', 3.4, 8.75, -6.0, -2.8, FL, SOF, { wains: 1 }),
  R('r136', 0, 3.2, -6.0, -3.0, FL, 4.8, { fl: 'cpt', cls: 1 }),
  R('g136', 3.2, 3.4, -5.8, -4.3, FL, FL + 2.7, { glass: 1 }),
  R('d136', 3.2, 3.4, -4.2, -3.3, FL, FL + 2.3, { door: 1 }),
  // F2: west corridor (2H02), Overlook (237 + 237.01), conference 217, study alcove 213, north corridor (2H06)
  R('bw', -6.6, -3.3, -6.0, 6.0, F2, CL, { wains: 1 }),
  R('be', 3.3, 8.75, -6.0, 6.0, F2, CL, { wains: 1 }),
  R('c217', -8.75, -6.8, -2.4, 2.1, F2, 9.9, { fl: 'cpt', cls: 1 }),
  R('g217', -6.8, -6.6, -1.25, 1.9, F2, F2 + 2.7, { glass: 1 }),
  R('d217', -6.8, -6.6, -2.25, -1.35, F2, F2 + 2.3, { door: 1 }),
  R('a213', -8.75, -6.6, 2.9, 6.0, F2, CL, { wains: 1 }),
  R('h26', -3.1, 5.3, -11.3, -7.9, F2, HC2, { wains: 1 }),
  R('h2e', 3.4, 5.3, -7.9, -6.5, F2, HC2, { wains: 1 }),
  R('o26', 3.6, 5.1, -6.5, -6.0, F2, F2 + 3.0, { door: 1 }),
  R('d26s', -3.3, -3.1, -9.4, -8.4, F2, F2 + 2.3, { door: 1 }),
  R('dS2', -4.9, -3.5, -6.5, -6.0, F2, F2 + 2.3, { door: 1 }),
  // north: corridor 1H06, vestibule 1H04, stair 1S02, classroom 129
  R('o6', 3.8, 5.6, -6.5, -6.0, FL, FL + 3.0, { door: 1 }),
  R('dls', -4.9, -3.5, -6.5, -6.0, FL, DTI, { door: 1 }),
  R('h6', -3.1, 6.5, -11.3, -7.9, FL, HC, { wains: 1 }),
  R('h6e', 3.4, 6.5, -7.9, -6.5, FL, HC, { wains: 1 }),
  R('sd4', 6.5, 6.7, -9.7, -8.1, FL, FL + 2.3, { door: 1, screen: 1 }),
  R('v4', 6.7, 10.35, -11.3, -6.5, FL, HC, { wains: 1 }),
  R('ed4', 10.35, 10.8, -9.65, -8.15, FL, DT, { ext: 1 }),
  R('st', -10.35, -3.3, -11.3, -6.5, FL, SC, {}),
  R('d6s', -3.3, -3.1, -9.4, -8.4, FL, DTI, { door: 1 }),
  R('edw', -10.8, -10.35, -9.65, -8.15, FL, DT, { ext: 1 }),
  R('c129', 0.25, 8.75, -21.15, -11.75, FL, HC, { fl: 'cpt', cls: 1 }),
  R('d129', 0.9, 1.9, -11.75, -11.3, FL, DTI, { door: 1 }),
  // south: corridor 1H01, vestibule 1H03
  R('o1w', -5.3, -3.4, 6.0, 6.5, FL, FL + 3.0, { door: 1 }),
  R('o1e', 3.85, 5.9, 6.0, 6.5, FL, FL + 3.0, { door: 1 }),
  R('h1w', -5.3, -3.4, 6.5, 7.9, FL, HC, { wains: 1 }),
  R('h1e', 3.4, 6.5, 6.5, 7.9, FL, HC, { wains: 1 }),
  R('h1', -5.3, 6.5, 7.9, 11.3, FL, HC, { wains: 1 }),
  R('sd3', 6.5, 6.7, 8.1, 9.7, FL, FL + 2.3, { door: 1, screen: 1 }),
  R('v3', 6.7, 10.35, 6.5, 11.3, FL, HC, { wains: 1 }),
  R('ed3', 10.35, 10.8, 8.15, 9.65, FL, DT, { ext: 1 }),
];

/**
 * Windows seen from inside (their exterior glass is see-through: university-hall.js glassC): ax 'x' | 'z' (the wall's
 * plane axis), o outer face, i inner face, u bay centre along the wall, f storey, w width, v0..v1 the square opening,
 * arch the exterior arch rise above v1 (backed by a plaster tympanum).
 */
const SW = (ax, o, i, u, f, w, arch = 0) => ({ ax, o, i, u, f, w, v0: f === 'f1' ? 2.45 : 6.75, v1: f === 'f1' ? 5.25 : 9.2, arch });
export const UNIV_SEE = [
  ...[-4.05, -1.35, 1.35, 4.05].map((z) => SW('x', 9.2, 8.75, z, 'f1', 1.15)),
  ...[-1.35, 1.35, 4.05].map((z) => SW('x', -9.2, -8.75, z, 'f1', 1.15)),
  ...[-4.05, -1.35, 1.35, 4.05].map((z) => SW('x', 9.2, 8.75, z, 'f2', 1.0, 0.5)),
  ...[-1.35, 1.35, 4.05].map((z) => SW('x', -9.2, -8.75, z, 'f2', 1.0, 0.5)),
  SW('x', -10.8, -10.35, -8.9, 'f2', 1.5, 0.75),
  ...[2.3, 6.9].map((x) => SW('z', -21.6, -21.15, x, 'f1', 1.15)),
  ...[-13.93, -17.0, -20.07].map((z) => SW('x', 9.2, 8.75, z, 'f1', 1.15)),
];

/**
 * Shell solids: the outline `ring` (local) minus the rooms. Cells of the room-edge grid inside the ring are merged into
 * rectangles of equal room cover; each becomes a full-height solid (wall), or the floor under the rooms, the slabs
 * between storeys and the roof mass over them (projectile proxy from the ground).
 */
export function univShellSolids(ring, rooms = UNIV_ROOMS) {
  const { TOP } = UI, r3 = (v) => Math.round(v * 1000) / 1000;
  const brk = (k0, k1, i) => [...new Set([...ring.map((p) => r3(p[i])), ...rooms.flatMap((r) => [r3(r[k0]), r3(r[k1])])])].sort((a, b) => a - b);
  const xs = brk('x0', 'x1', 0), zs = brk('z0', 'z1', 1);
  const cover = (x, z) => {
    const iv = rooms.filter((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1).map((r) => [r.y0, r.y1]).sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const v of iv) { const l = out[out.length - 1]; if (l && v[0] <= l[1] + 1e-6) l[1] = Math.max(l[1], v[1]); else out.push([...v]); }
    return out;
  };
  let open = new Map();
  const done = [];
  for (let j = 0; j + 1 < zs.length; j++) {
    const z0 = zs[j], z1 = zs[j + 1], zc = (z0 + z1) / 2, runs = [];
    for (let i = 0; i + 1 < xs.length; i++) {
      const x0 = xs[i], x1 = xs[i + 1], xc = (x0 + x1) / 2;
      if (!inPoly(xc, zc, ring)) continue;
      const iv = cover(xc, zc), sig = JSON.stringify(iv), l = runs[runs.length - 1];
      if (l && l.x1 === x0 && l.sig === sig) l.x1 = x1; else runs.push({ x0, x1, sig, iv });
    }
    const next = new Map();
    for (const r of runs) {
      const k = r.x0 + '|' + r.x1 + '|' + r.sig, o = open.get(k);
      if (o) { o.z1 = z1; next.set(k, o); open.delete(k); } else next.set(k, { ...r, z0, z1 });
    }
    for (const o of open.values()) done.push(o);
    open = next;
  }
  done.push(...open.values());
  const out = [];
  for (const c of done) {
    const poly = [[c.x0, c.z0], [c.x1, c.z0], [c.x1, c.z1], [c.x0, c.z1]], iv = c.iv;
    if (!iv.length) { out.push({ poly, topY: TOP }); continue; }
    out.push({ poly, topY: iv[0][0], noNav: true, noProxy: true });
    for (let k = 0; k + 1 < iv.length; k++) out.push({ poly, baseY: iv[k][1], topY: iv[k + 1][0], noNav: true, noProxy: true });
    out.push({ poly, baseY: iv[iv.length - 1][1], topY: TOP, noNav: true, proxyFrom: 0 });
  }
  return out;
}

// ---- face tables (room:side) ----
const OPEN = { // [u0, u1]: the iron-and-glass vestibule screens (whole wall line open FL..HC-0.1)
  'h6:E': [[-11.3, -7.9]], 'h6e:E': [[-7.9, -6.5]], 'v4:W': [[-11.3, -6.5]],
  'h1:E': [[7.9, 11.3]], 'h1e:E': [[6.5, 7.9]], 'v3:W': [[6.5, 11.3]],
};
const DECO = { // [u, label]: closed oak doors (ELEV: elevator doors)
  'cw1:N': [[-7.9, '119'], [-6.15, '121']],
  'lob:E': [[-4.45, 'ELEV']], 'bw:E': [[-4.45, 'ELEV']],
  'h6:N': [[-2.0, '127']], 'h26:N': [[-2.0, '227'], [2.4, '229']], 'h26:E': [[-9.6, '235']],
  'h1:S': [[-2.6, '107'], [2.2, '101']], 'h1:W': [[9.6, 'STAIR']],
};
const PLAQ = { 'h6:N': [[2.65, '129']], 'bay:W': [[-3.0, '136']], 'bw:W': [[-2.5, '217'], [2.5, '213']] }; // plaques by open doorways
const SIGNS = ['101', '107', '119', '121', '127', '129', '136', '213', '217', '227', '229', '235', 'STAIR'];

// ---- canvas textures ----
function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
// grey-green patterned carpet (one 1.2 m repeat): mottled ground, medallions and lattice
function carpetTexture() {
  const c = cv(256, 256), g = c.getContext('2d'), r = rnd(11);
  g.fillStyle = '#7f857b'; g.fillRect(0, 0, 256, 256);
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
  return ctex(c);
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
// 1024 x 512: top half 32 cells of 128 x 64 (room plaques, EXIT in cell 30, a clock in cell 31), bottom half two cork boards
function signAtlas() {
  const c = cv(1024, 512), g = c.getContext('2d'), r = rnd(31);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGNS.forEach((s, i) => {
    const x = (i % 8) * 128, y = Math.floor(i / 8) * 64;
    g.fillStyle = '#2d2a27'; g.fillRect(x, y, 128, 64);
    g.strokeStyle = '#b8964f'; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, 118, 54);
    g.fillStyle = '#efe6cf'; g.font = `bold ${s.length > 3 ? 26 : 34}px Arial, Helvetica, sans-serif`; g.fillText(s, x + 64, y + 34);
  });
  { // EXIT (cell 30)
    const x = 6 * 128, y = 3 * 64;
    g.fillStyle = '#f2efe8'; g.fillRect(x, y, 128, 64);
    g.strokeStyle = '#b8b2a6'; g.lineWidth = 3; g.strokeRect(x + 2, y + 2, 124, 60);
    g.fillStyle = '#d41c14'; g.font = 'bold 38px Arial, Helvetica, sans-serif'; g.fillText('EXIT', x + 64, y + 34);
  }
  { // clock (cell 31; the cell is 2:1, the plate square: draw squashed)
    g.save(); g.setTransform(2, 0, 0, 1, 7 * 128 + 64, 3 * 64 + 32);
    g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(0, 0, 31, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f6f3ea'; g.beginPath(); g.arc(0, 0, 28, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#222'; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.lineWidth = k % 3 ? 1 : 2.4; g.beginPath(); g.moveTo(Math.sin(a) * 22, -Math.cos(a) * 22); g.lineTo(Math.sin(a) * 26, -Math.cos(a) * 26); g.stroke(); }
    g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(5.2) * 14, -Math.cos(5.2) * 14); g.stroke();
    g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(1.1) * 22, -Math.cos(1.1) * 22); g.stroke();
    g.restore();
  }
  for (const x0 of [0, 512]) { // cork + pinned notes
    g.fillStyle = '#b48a5a'; g.fillRect(x0, 256, 512, 256);
    for (let i = 0; i < 4000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,60,30,0.25)' : 'rgba(230,200,150,0.2)'; g.fillRect(x0 + r() * 512, 256 + r() * 256, 2, 2); }
    const notes = ['#f4f1e6', '#f2e27a', '#9fd0e8', '#f4f1e6', '#f0b6b0', '#ffffff', '#c9e4a8'];
    for (let k = 0; k < 9; k++) {
      const w = 70 + r() * 70, h = 60 + r() * 90, x = x0 + 20 + r() * (512 - w - 40), y = 276 + r() * (256 - h - 40);
      g.fillStyle = notes[(k + (x0 ? 3 : 0)) % notes.length]; g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(40,40,50,0.55)'; for (let l = 0; l < 5; l++) g.fillRect(x + 8, y + 14 + l * 12, w * (0.4 + r() * 0.45), 3);
      g.fillStyle = ['#c0392b', '#2c6fbb', '#2a8a3a'][k % 3]; g.beginPath(); g.arc(x + w / 2, y + 6, 4, 0, Math.PI * 2); g.fill();
    }
  }
  return ctex(c);
}

/**
 * world: the lazy materials as warm steps (hotspots.js warmList: one item at a time, ~4 ms a frame). Each canvas texture is
 * its own step, then the materials; mats() returns them (made now if the warm never ran).
 */
export function univInteriorWarm() {
  const tx = {}, mk = { carpet: carpetTexture, filigree: filigreeTexture, screen: screenTexture, sign: signAtlas };
  let mats = null;
  const steps = hasDOM ? Object.keys(mk).map((k) => () => { tx[k] ??= mk[k](); }) : [];
  const make = () => (mats ??= univInteriorMats(tx));
  return { warm: [...steps, make], mats: make };
}

/** interior materials (lazy pass only): six own textures (marble, oak, carpet, filigree, screen, sign atlas); tx: made ahead */
export function univInteriorMats(tx = {}) {
  const m = (color, roughness = 0.85, o = {}) => { const s = std({ color, roughness, ...o }); s.userData.interior = true; s.userData.lampLit = true; return s; };
  const mapped = (s, t, rx, ry = rx) => { if (t) { s.map = t; t.repeat.set(rx, ry); } return s; };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const get = (k, fn) => (hasDOM ? (tx[k] ?? fn()) : null);
  const canvasEmi = (t, base, i) => {
    const s = m(t ? 0xffffff : base, 0.6, t ? { emissive: 0xffffff, emissiveIntensity: i, emissiveMap: t } : { emissive: base, emissiveIntensity: 0.5 });
    if (t) s.map = t;
    return s;
  };
  const oakT = T('hifi/univ/oak.jpg'), signT = get('sign', signAtlas), filT = get('filigree', filigreeTexture);
  const fil = m(0xc9cbc8, 0.38, { metalness: 0.3 }); // pale nickel filigree (both renderings; brass cap rail on top)
  if (filT) { fil.map = filT; fil.alphaTest = 0.5; }
  const glass = clearArchGlassMaterial({ name: 'univ_int_glass', minAlpha: 0.08, maxAlpha: 0.6 });
  glass.userData.interior = true;
  return {
    marble: mapped(m(0xffffff, 0.28), T('hifi/univ/marble.jpg'), 1 / 1.8),
    oak: mapped(m(0xf2d2b0, 0.55), oakT, 1 / 1.2),
    oakD: mapped(m(0xd2a47c, 0.6), oakT, 1 / 1.2),
    carpet: mapped(m(hasDOM ? 0xffffff : 0x7f857b, 0.97, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), get('carpet', carpetTexture), 1 / 1.2),
    cpt: m(0x5c6266, 0.97), plaster: m(0xf2eee6, 0.9), ceil: m(0xf7f6f2, 0.95), panel: m(0x3b3d3f, 0.85),
    iron: m(0x8a8d90, 0.42, { metalness: 0.55 }), filigree: fil, column: m(0xbfc2c3, 0.5, { metalness: 0.15 }), nickel: m(0xc9cbc8, 0.38, { metalness: 0.3 }), brass: m(0xb8924f, 0.35, { metalness: 0.75 }),
    steel: m(0x9a9ea2, 0.4, { metalness: 0.6 }), vis: m(0x1d2228, 0.12, { metalness: 0.4 }), white: m(0xf4f5f2, 0.25),
    light: emi(0xfff3e2, 2.0), shade: emi(0xffe4bc, 1.3),
    fabric: m(0x6c1f2e, 0.92), top: m(0xf0efea, 0.35), chairT: mapped(m(0x8a5e3e, 0.62), oakT, 1 / 0.6), chairT2: mapped(m(0x6a4630, 0.62), oakT, 1 / 0.6),
    dark: m(0x2c2c2e, 0.6), seat: m(0x2e3a4a, 0.7), desk: m(0xcdb898, 0.5),
    sign: mapped(m(hasDOM ? 0xffffff : 0x4a4038, 0.6), signT, 1),
    exit: canvasEmi(signT, 0x5a0806, 0.9),
    screen: canvasEmi(get('screen', screenTexture), 0x303a46, 1.1),
    glass,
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
export function* univPlan(K, dry = false) { // world: a generator (yields between small steps: the lazy build runs in ~3 ms slices)
  const B = (k) => K.buf(k);
  const Q = (Bf, a, b, c, d, n, uvs) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs); else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]); };
  const Tn = (Bf, a, b, c, n) => { const ua = [a[0], a[2]], ub = [b[0], b[2]], uc = [c[0], c[2]]; if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.tri(a, b, c, ua, ub, uc); else Bf.tri(a, c, b, ua, uc, ub); };
  /** vertical quad p -> q (local [x,z]) from y0 to y1 facing n [nx,nz]; metre uvs */
  const Vq = (Bf, p, q, y0, y1, n, u0 = 0) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); Q(Bf, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [n[0], 0, n[1]], [[u0, y0], [u0 + L, y0], [u0 + L, y1], [u0, y1]]); };
  /** horizontal quad over four [x,z] points at y facing up (1) or down (-1) */
  const Hq = (Bf, a, b, c, d, y, up) => Q(Bf, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], [0, up, 0], [a, b, c, d]);
  const bx = (Bf, x0, y0, z0, x1, y1, z1) => K.box(Bf, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const HR = (Bf, x0, z0, x1, z1, y, up) => Hq(Bf, [x0, z0], [x1, z0], [x1, z1], [x0, z1], y, up);
  /** flat plate centred at (x,y,z) facing [nx,nz], w x h, uv rect [u0,v0,u1,v1] */
  const plate = (Bf, x, y, z, nx, nz, w, h, uv = [0, 0, 1, 1]) => {
    const rx = (nz * w) / 2, rz = (-nx * w) / 2;
    Q(Bf, [x - rx, y - h / 2, z - rz], [x + rx, y - h / 2, z + rz], [x + rx, y + h / 2, z + rz], [x - rx, y + h / 2, z - rz], [nx, 0, nz],
      [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
  };
  const cell = (i) => { const u0 = (i % 8) / 8, v1 = 1 - Math.floor(i / 8) / 8; return [u0, v1 - 1 / 8, u0 + 1 / 8, v1]; };
  const PL = B('plaster'), OK = B('oak'), BR = B('brass'), LT = B('light'), IR = B('iron'), PN = B('panel'), DKm = B('dark'), SG = B('sign'), ST = B('steel');
  const CM = B('column'), NI = B('nickel'); // Commons: satin-grey columns and fascias, nickel rail posts (the renderings)
  const MB = B('marble'), GL = B('glass');
  const ROOMS = UNIV_ROOMS;
  const sq = (x, z, y, r = 0.1) => Hq(LT, [x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r], y, -1); // square downlight

  // ======================= floors + ceilings =======================
  for (const r of ROOMS) {
    if (r.door || r.ext || r.glass) continue;
    HR(B(r.fl), r.x0, r.z0, r.x1, r.z1, r.y0, 1);
    if (!r.cof) HR(B('ceil'), r.x0, r.z0, r.x1, r.z1, r.y1, -1);
  }
  HR(B('carpet'), -3.0, -2.5, 3.0, 5.7, FL + 0.004, 1); // under the cafe tables (the Commons rendering)
  for (const [x0, z0, x1, z1] of [[8.6, -9.75, 10.2, -8.05], [8.6, 8.05, 10.2, 9.75], [-10.2, -9.55, -8.9, -8.25]]) HR(PN, x0, z0, x1, z1, FL + 0.005, 1); // entry mats
  yield;

  // ======================= walls: plaster, windows, closed doors, wainscot =======================
  const face = (r, side) => {
    const ax = side === 'W' || side === 'E' ? 'x' : 'z';
    const c = side === 'W' ? r.x0 : side === 'E' ? r.x1 : side === 'N' ? r.z0 : r.z1;
    const s = side === 'W' || side === 'N' ? 1 : -1;
    const a0 = ax === 'x' ? r.z0 : r.x0, a1 = ax === 'x' ? r.z1 : r.x1, y0 = r.y0, y1 = r.y1;
    const n = ax === 'x' ? [s, 0] : [0, s], tu = ax === 'x' ? [0, 1] : [1, 0], ntu = [-tu[0], -tu[1]];
    const pt = (u, d = 0) => (ax === 'x' ? [c - s * d, u] : [u, c - s * d]);
    const P3 = (u, y, d) => { const p = pt(u, d); return [p[0], y, p[1]]; };
    const wb = (Bf, ua, ub, ya, yb, da, db) => { const p = pt(ua, da), q = pt(ub, db); bx(Bf, Math.min(p[0], q[0]), ya, Math.min(p[1], q[1]), Math.max(p[0], q[0]), yb, Math.max(p[1], q[1])); };
    const ops = [];
    for (const o of ROOMS) { // neighbour rooms on the far side of this wall line: openings / doorways
      if (o === r) continue;
      const oc = side === 'W' ? o.x1 : side === 'E' ? o.x0 : side === 'N' ? o.z1 : o.z0;
      if (Math.abs(oc - c) > 1e-3) continue;
      const u0 = Math.max(a0, ax === 'x' ? o.z0 : o.x0), u1 = Math.min(a1, ax === 'x' ? o.z1 : o.x1), v0 = Math.max(y0, o.y0), v1 = Math.min(y1, o.y1);
      if (u1 - u0 < 0.01 || v1 - v0 < 0.01) continue;
      ops.push({ u0, u1, v0, v1, kind: o.door || o.ext ? 'door' : 'open' });
    }
    for (const w of UNIV_SEE) {
      if (w.ax !== ax || Math.abs(w.i - c) > 1e-3 || w.u - w.w / 2 < a0 || w.u + w.w / 2 > a1 || w.v0 < y0 || w.v1 > y1) continue;
      ops.push({ u0: w.u - w.w / 2, u1: w.u + w.w / 2, v0: w.v0, v1: w.v1, d: 0.21, arch: w.arch, kind: 'win' });
    }
    const key = r.id + ':' + side;
    for (const [p, q] of OPEN[key] || []) ops.push({ u0: p, u1: q, v0: y0, v1: HC - 0.1, kind: 'open' });
    const deco = (DECO[key] || []).map(([u, lab]) => ({ u, lab }));
    // plaster (oak round the coffer recess), banded around the openings
    const ys = [...new Set([y0, y1, ...(r.cof ? [CL] : []), ...ops.flatMap((o) => [o.v0, o.v1])])].filter((y) => y >= y0 - 1e-6 && y <= y1 + 1e-6).sort((p, q) => p - q);
    for (let i = 0; i + 1 < ys.length; i++) {
      const ya = ys[i], yb = ys[i + 1]; if (yb - ya < 1e-4) continue;
      const M = r.cof && ya >= CL - 1e-6 ? OK : PL;
      const cut = ops.filter((o) => o.v0 <= ya + 1e-6 && o.v1 >= yb - 1e-6).map((o) => [o.u0, o.u1]).sort((p, q) => p[0] - q[0]);
      let u = a0; for (const [c0, c1] of cut) { if (c0 > u + 1e-4) Vq(M, pt(u), pt(c0), ya, yb, n, u); u = Math.max(u, c1); }
      if (u < a1 - 1e-4) Vq(M, pt(u), pt(a1), ya, yb, n, u);
    }
    // windows: oak reveals to the glass line, stool + apron, casing, inner pane; the round-cornered surround bead (lazy)
    for (const o of ops) {
      if (o.kind !== 'win') continue;
      const d = o.d;
      Vq(OK, pt(o.u0), pt(o.u0, d), o.v0, o.v1, tu); Vq(OK, pt(o.u1), pt(o.u1, d), o.v0, o.v1, ntu);
      Hq(OK, pt(o.u0), pt(o.u1), pt(o.u1, d), pt(o.u0, d), o.v1, -1); Hq(OK, pt(o.u0), pt(o.u1), pt(o.u1, d), pt(o.u0, d), o.v0, 1);
      Vq(GL, pt(o.u0, d - 0.01), pt(o.u1, d - 0.01), o.v0, o.v1, n);
      if (o.arch) Vq(PL, pt(o.u0, d), pt(o.u1, d), o.v1, o.v1 + o.arch, [-n[0], -n[1]]); // tympanum behind the exterior arch glass
      const cw = 0.1;
      wb(OK, o.u0 - cw - 0.04, o.u1 + cw + 0.04, o.v0 - 0.05, o.v0 + 0.01, -0.08, 0.01); // stool
      wb(OK, o.u0 - cw, o.u1 + cw, o.v0 - 0.2, o.v0 - 0.05, -0.025, 0); // apron
      wb(OK, o.u0 - cw, o.u0, o.v0, o.v1 + cw, -0.035, 0); wb(OK, o.u1, o.u1 + cw, o.v0, o.v1 + cw, -0.035, 0); wb(OK, o.u0 - cw, o.u1 + cw, o.v1, o.v1 + cw, -0.035, 0);
      if (!dry && r.wains) {
        const off = 0.3, R2 = 0.3, ua = o.u0 - off, ub = o.u1 + off, vt = o.v1 + off, vb = o.v0 - 0.05, dd = -0.025, w = 0.045;
        if (vt < y1 - 0.05) {
          K.beam(OK, P3(ua, vb, dd), P3(ua, vt - R2, dd), w); K.beam(OK, P3(ub, vb, dd), P3(ub, vt - R2, dd), w); K.beam(OK, P3(ua + R2, vt, dd), P3(ub - R2, vt, dd), w);
          for (let k = 0; k < 4; k++) {
            const t0 = (k / 4) * Math.PI / 2, t1 = ((k + 1) / 4) * Math.PI / 2;
            K.beam(OK, P3(ua + R2 - R2 * Math.cos(t0), vt - R2 + R2 * Math.sin(t0), dd), P3(ua + R2 - R2 * Math.cos(t1), vt - R2 + R2 * Math.sin(t1), dd), w);
            K.beam(OK, P3(ub - R2 + R2 * Math.cos(t0), vt - R2 + R2 * Math.sin(t0), dd), P3(ub - R2 + R2 * Math.cos(t1), vt - R2 + R2 * Math.sin(t1), dd), w);
          }
        }
      }
    }
    // closed doors: oak leaf in a casing, vision lite, lever, number plaque; elevator doors
    if (!dry) {
      for (const dc of deco) {
        const u = dc.u, base = y0;
        if (dc.lab === 'ELEV') {
          wb(ST, u - 0.6, u + 0.6, base, base + 2.3, -0.03, 0);
          wb(ST, u - 0.52, u - 0.005, base, base + 2.18, -0.045, -0.03); wb(ST, u + 0.005, u + 0.52, base, base + 2.18, -0.045, -0.03);
          wb(DKm, u - 0.005, u + 0.005, base, base + 2.18, -0.04, -0.03);
          wb(ST, u + 0.72, u + 0.84, base + 1.0, base + 1.3, -0.015, 0);
          const p = pt(u + 0.78, -0.016); plate(LT, p[0], base + 1.18, p[1], n[0], n[1], 0.04, 0.04);
          continue;
        }
        const hw = 0.45, ht = 2.15;
        wb(OK, u - hw - 0.07, u - hw, base, base + ht + 0.07, -0.03, 0); wb(OK, u + hw, u + hw + 0.07, base, base + ht + 0.07, -0.03, 0);
        wb(OK, u - hw - 0.07, u + hw + 0.07, base + ht, base + ht + 0.07, -0.03, 0);
        wb(B('oakD'), u - hw, u + hw, base, base + ht, -0.02, -0.002);
        let p = pt(u, -0.022); plate(B('vis'), p[0], base + 1.55, p[1], n[0], n[1], 0.22, 0.65);
        wb(BR, u + hw - 0.16, u + hw - 0.06, base + 0.98, base + 1.02, -0.08, -0.02);
        const i = SIGNS.indexOf(dc.lab);
        if (i >= 0) { p = pt(u + 0.72, -0.012); plate(SG, p[0], base + 1.5, p[1], n[0], n[1], 0.22, 0.11, cell(i)); }
      }
      for (const [u, lab] of PLAQ[key] || []) { const p = pt(u, -0.012); plate(SG, p[0], y0 + 1.5, p[1], n[0], n[1], 0.22, 0.11, cell(SIGNS.indexOf(lab))); }
    }
    // oak wainscot + cap rail (halls, Commons); classrooms: a dark base only
    if (r.wains || r.cls) {
      const base = y0, WT = base + 0.95, hard = [], wins = [];
      for (const o of ops) {
        if (o.kind === 'win') { wins.push([o.u0 - 0.1, o.u1 + 0.1, o.v0]); continue; }
        if (o.v0 > base + 0.05) continue;
        const g = o.kind === 'open' ? 0 : 0.09; hard.push([o.u0 - g, o.u1 + g]);
      }
      for (const dc of deco) { const g = dc.lab === 'ELEV' ? 0.605 : 0.52 + 0.075; hard.push([dc.u - g, dc.u + g]); }
      hard.sort((p, q) => p[0] - q[0]);
      const spans = []; let u = a0;
      for (const [h0, h1] of hard) { if (h0 > u + 0.02) spans.push([u, Math.min(h0, a1)]); u = Math.max(u, h1); }
      if (u < a1 - 0.02) spans.push([u, a1]);
      for (const [sa, sb] of spans) {
        if (!r.wains) { wb(DKm, sa, sb, base, base + 0.1, -0.015, 0); continue; }
        const ws = wins.filter((w) => w[1] > sa && w[0] < sb).sort((p, q) => p[0] - q[0]);
        let v = sa;
        for (const [w0, w1, wv0] of ws) {
          const ca = Math.max(sa, w0), cb = Math.min(sb, w1);
          if (ca > v + 0.01) { wb(OK, v, ca, base, WT, -0.03, 0); wb(OK, v, ca, WT, WT + 0.06, -0.06, 0); }
          wb(OK, ca, cb, base, Math.min(WT, wv0 - 0.2), -0.03, 0);
          v = Math.max(v, cb);
        }
        if (sb > v + 0.01) { wb(OK, v, sb, base, WT, -0.03, 0); wb(OK, v, sb, WT, WT + 0.06, -0.06, 0); }
      }
    }
  };
  for (const r of ROOMS) {
    if (r.door || r.ext || r.glass) continue;
    for (const side of ['W', 'E', 'N', 'S']) face(r, side);
    yield; // world: a room's four faces a step (the build runs ~3 ms slices)
  }

  // ======================= doorways (jambs, head, threshold, casings), exterior door liners =======================
  for (const r of ROOMS) {
    if (!r.door || r.screen) continue;
    const thinX = r.x1 - r.x0 < r.z1 - r.z0;
    const P = (a, c2) => (thinX ? [c2, a] : [a, c2]);
    const A0 = thinX ? r.z0 : r.x0, A1 = thinX ? r.z1 : r.x1, C0 = thinX ? r.x0 : r.z0, C1 = thinX ? r.x1 : r.z1;
    const ta = thinX ? [0, 1] : [1, 0];
    Vq(OK, P(A0, C0), P(A0, C1), r.y0, r.y1, ta); Vq(OK, P(A1, C0), P(A1, C1), r.y0, r.y1, [-ta[0], -ta[1]]);
    Hq(PL, P(A0, C0), P(A1, C0), P(A1, C1), P(A0, C1), r.y1, -1);
    Hq(MB, P(A0, C0), P(A1, C0), P(A1, C1), P(A0, C1), r.y0 + 0.004, 1);
    const cb = (a0, a1, ya, yb, c0, c1) => { const p = P(a0, c0), q = P(a1, c1); bx(OK, Math.min(p[0], q[0]), ya, Math.min(p[1], q[1]), Math.max(p[0], q[0]), yb, Math.max(p[1], q[1])); };
    for (const [c0, c1] of [[C0 - 0.02, C0], [C1, C1 + 0.02]]) {
      cb(A0 - 0.08, A0, r.y0, r.y1 + 0.08, c0, c1); cb(A1, A1 + 0.08, r.y0, r.y1 + 0.08, c0, c1); cb(A0 - 0.08, A1 + 0.08, r.y1, r.y1 + 0.08, c0, c1);
    }
  }
  for (const r of ROOMS) { // pavilion doors: plaster liners to the exterior frame (0.4 deep), marble threshold out to the landing
    if (!r.ext) continue;
    const e = r.x0 > 0, xi = e ? r.x0 : r.x1, xo = e ? xi + 0.05 : xi - 0.05, xa = Math.min(xi, xo), xb2 = Math.max(xi, xo);
    bx(PL, xa, FL, r.z0, xb2, DT, r.z0 + 0.02); bx(PL, xa, FL, r.z1 - 0.02, xb2, DT, r.z1);
    HR(PL, xa, r.z0, xb2, r.z1, DT, -1);
    bx(MB, e ? r.x0 - 0.05 : r.x0 - 0.05, FL - 0.1, r.z0, e ? r.x1 + 0.05 : r.x1 + 0.05, FL + 0.004, r.z1);
  }
  yield;

  // ======================= glass partitions (huddle 136, conference 217) =======================
  for (const r of ROOMS) {
    if (!r.glass) continue;
    const xm = (r.x0 + r.x1) / 2;
    Vq(GL, [xm, r.z0], [xm, r.z1], r.y0 + 0.08, r.y1 - 0.05, [1, 0]);
    bx(DKm, r.x0 + 0.04, r.y0, r.z0, r.x1 - 0.04, r.y0 + 0.08, r.z1); bx(DKm, r.x0 + 0.04, r.y1 - 0.05, r.z0, r.x1 - 0.04, r.y1, r.z1);
    const np = Math.max(1, Math.round((r.z1 - r.z0) / 1.1));
    for (let i = 0; i <= np; i++) { const z = r.z0 + ((r.z1 - r.z0) * i) / np; bx(DKm, xm - 0.03, r.y0, Math.max(r.z0, z - 0.03), xm + 0.03, r.y1, Math.min(r.z1, z + 0.03)); }
    HR(PL, r.x0, r.z0, r.x1, r.z1, r.y1, -1);
    Vq(PL, [r.x0, r.z0], [r.x1, r.z0], r.y0, r.y1, [0, 1]); Vq(PL, [r.x0, r.z1], [r.x1, r.z1], r.y0, r.y1, [0, -1]);
    K.collide(rect(r.x0, r.z0, r.x1, r.z1), r.y0, r.y1, { surface: 'glass', noNav: true });
  }
  yield;

  // ======================= vestibule screens (iron + glass, a pair of glass doors standing open) =======================
  const leafBox = (Bf, h, dir, a0, a1, ya, yb, t0, t1) => { // a: along the leaf, t: across (normal)
    const nx = -dir[1], nz = dir[0], am = (a0 + a1) / 2, tm = (t0 + t1) / 2;
    K.box(Bf, h[0] + dir[0] * am + nx * tm, (ya + yb) / 2, h[1] + dir[1] * am + nz * tm, a1 - a0, yb - ya, t1 - t0, Math.atan2(-dir[1], dir[0]));
  };
  const glassLeaf = (h, dir, L, ya, yb) => {
    const t = 0.025;
    leafBox(IR, h, dir, 0, 0.1, ya, yb, -t, t); leafBox(IR, h, dir, L - 0.1, L, ya, yb, -t, t);
    leafBox(IR, h, dir, 0.1, L - 0.1, ya, ya + 0.25, -t, t); leafBox(IR, h, dir, 0.1, L - 0.1, yb - 0.1, yb, -t, t);
    const p = [h[0] + dir[0] * 0.1, h[1] + dir[1] * 0.1], q = [h[0] + dir[0] * (L - 0.1), h[1] + dir[1] * (L - 0.1)];
    Vq(GL, p, q, ya + 0.25, yb - 0.1, [-dir[1], dir[0]]);
    for (const sd of [-1, 1]) leafBox(BR, h, dir, L - 0.12, L - 0.08, ya + 0.85, ya + 1.85, sd > 0 ? t : -t - 0.05, sd > 0 ? t + 0.05 : -t);
  };
  for (const sz of [-1, 1]) {
    const za = sz < 0 ? -11.3 : 6.5, zb = sz < 0 ? -6.5 : 11.3, da = sz < 0 ? -9.7 : 8.1, db = sz < 0 ? -8.1 : 9.7, X0 = 6.5, X1 = 6.7, yT = FL + 2.3, yH = HC - 0.1;
    const m1 = (za + da) / 2, m2 = (db + zb) / 2;
    for (const [z0, z1] of [[za, za + 0.08], [m1 - 0.04, m1 + 0.04], [da - 0.1, da], [db, db + 0.1], [m2 - 0.04, m2 + 0.04], [zb - 0.08, zb]]) bx(IR, X0, FL, z0, X1, yH, z1);
    bx(IR, X0, yT, za, X1, yT + 0.08, zb); bx(IR, X0, yH - 0.06, za, X1, yH, zb);
    bx(IR, X0 + 0.03, FL, za, X1 - 0.03, FL + 0.25, da - 0.1); bx(IR, X0 + 0.03, FL, db + 0.1, X1 - 0.03, FL + 0.25, zb);
    Vq(GL, [6.6, za], [6.6, da], FL + 0.25, yT, [1, 0]); Vq(GL, [6.6, db], [6.6, zb], FL + 0.25, yT, [1, 0]);
    Vq(GL, [6.6, za], [6.6, zb], yT + 0.08, yH - 0.06, [1, 0]);
    HR(PL, X0, za, X1, zb, yH, -1);
    bx(MB, X0, FL, da, X1, FL + 0.006, db);
    if (!dry) {
      glassLeaf([6.72, da], [1, 0], 0.8, FL, yT); glassLeaf([6.72, db], [1, 0], 0.8, FL, yT);
      const ez = (da + db) / 2; // EXIT sign hung in the corridor before the screen, both faces
      for (const sd of [-1, 1]) plate(B('exit'), 6.2 + sd * 0.016, HC - 0.45, ez, sd, 0, 0.6, 0.3, cell(30));
      bx(ST, 6.18, HC - 0.61, ez - 0.31, 6.22, HC - 0.29, ez + 0.31); bx(ST, 6.19, HC - 0.29, ez - 0.01, 6.21, HC, ez + 0.01);
    }
    yield;
  }

  // ======================= Student Commons: columns, fascia beams, filigree railing, coffers, slat ceiling =======================
  const FB0 = 5.85, FB1 = F2 + 0.02, RT = 7.6, CX = 3.45;
  for (const sx of [-1, 1]) for (const z of [-2.65, 2.93]) {
    const x = sx * CX;
    if (!dry) {
      lathe(CM, x, z, COL_F1, 16, { crease: 0.6 }); lathe(CM, x, z, COL_F2, 16, { crease: 0.6 });
      bx(CM, x - 0.28, 5.77, z - 0.28, x + 0.28, FB0, z + 0.28); bx(CM, x - 0.25, 11.12, z - 0.25, x + 0.25, CL, z + 0.25);
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bx(PN, x + dx * 0.2 - 0.02, 5.765, z + dz * 0.2 - 0.02, x + dx * 0.2 + 0.02, 5.775, z + dz * 0.2 + 0.02); // bolt heads
    }
    K.collide(rect(x - 0.2, z - 0.2, x + 0.2, z + 0.2), FL, FB0, { surface: 'metal' });
    K.collide(rect(x - 0.2, z - 0.2, x + 0.2, z + 0.2), F2, CL, { surface: 'metal' });
  }
  for (const sx of [-1, 1]) { // steel fascia beams under the balcony edges (groove + brackets), filigree railing on top
    const x0 = sx > 0 ? 3.24 : -3.6, x1 = sx > 0 ? 3.6 : -3.24, xi = sx * 3.24;
    bx(CM, x0, FB0, -2.8, x1, FB1, 6.0);
    K.collide(rect(x0, -2.8, x1, 6.0), FB0, SOF, { noNav: true, noProxy: true, surface: 'metal' });
    bx(PN, Math.min(xi, xi - sx * 0.01), 6.17, -2.8, Math.max(xi, xi - sx * 0.01), 6.26, 6.0);
    if (!dry) for (let z = -1.9; z < 5.8; z += 1.5) bx(CM, sx > 0 ? 3.24 : -3.39, 5.55, z - 0.03, sx > 0 ? 3.39 : -3.24, FB0, z + 0.03);
  }
  bx(CM, -3.3, FB0, -2.84, 3.3, FB1, -2.8); // fascia plate across the north face
  {
    const FI = B('filigree');
    for (const sx of [-1, 1]) {
      const x = sx * 3.36, a = [x, -2.8], b = [x, 6.0], L = 8.8;
      Q(FI, [a[0], FB1, a[1]], [b[0], FB1, b[1]], [b[0], RT, b[1]], [a[0], RT, a[1]], [-sx, 0, 0], [[0, 0], [L / 1.2, 0], [L / 1.2, 1], [0, 1]]);
      Q(FI, [a[0], FB1, a[1]], [b[0], FB1, b[1]], [b[0], RT, b[1]], [a[0], RT, a[1]], [sx, 0, 0], [[0, 0], [L / 1.2, 0], [L / 1.2, 1], [0, 1]]);
      bx(BR, x - 0.045, RT, -2.8, x + 0.045, RT + 0.06, 6.0);
      for (let i = 0; i <= 5; i++) { const z = -2.8 + (L * i) / 5; bx(NI, x - 0.03, FB1, Math.max(-2.8, z - 0.03), x + 0.03, RT, Math.min(6.0, z + 0.03)); }
      K.collide(rect(x - 0.06, -2.8, x + 0.06, 6.0), F2 + 0.001, RT + 0.06, { noNav: true, noProxy: true, surface: 'metal' });
    }
  }
  yield;
  { // oak coffered recess over the void (5 x 7 cells, alternate square downlights), oak trim at the surround
    const RX = 3.3, RZ0 = -2.8, RZ1 = 6.0, NCX = 5, NCZ = 7, CWX = (2 * RX) / NCX, CWZ = (RZ1 - RZ0) / NCZ;
    HR(B('oakD'), -RX, RZ0, RX, RZ1, REC, -1);
    if (!dry) {
      for (let i = 1; i < NCX; i++) { const x = -RX + i * CWX; bx(OK, x - 0.08, REC - 0.3, RZ0, x + 0.08, REC, RZ1); }
      for (let j = 1; j < NCZ; j++) { const z = RZ0 + j * CWZ; bx(OK, -RX, REC - 0.3, z - 0.08, RX, REC, z + 0.08); }
      bx(OK, -RX - 0.12, CL - 0.04, RZ0, -RX, CL + 0.005, RZ1); bx(OK, RX, CL - 0.04, RZ0, RX + 0.12, CL + 0.005, RZ1);
      for (let i = 0; i < NCX; i++) for (let j = 0; j < NCZ; j++) if ((i + j) % 2 === 0) sq(-RX + (i + 0.5) * CWX, RZ0 + (j + 0.5) * CWZ, REC - 0.006, 0.08);
    }
  }
  if (!dry) { // oak slat ceiling over the east aisle (the Commons rendering) with two slot lights
    for (let x = 3.66; x < 8.6; x += 0.16) bx(OK, x, SOF - 0.06, -2.7, x + 0.07, SOF - 0.005, 5.9);
    for (const x of [5.0, 7.3]) K.fixtureStrip([x, -2.5], [x, 5.7], SOF - 0.065, { w: 0.06, mat: 'light', housing: false });
  }
  yield;

  // ======================= feature wall (south side of the void) =======================
  {
    const z = 6.0, X0 = -3.0, X1 = 3.0, Y0 = 2.95, Y1 = 10.5;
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
      for (let i = 0; i < 6; i++) plank(2.15 + i * 0.13, 5.54, 1.25, 0);
      for (let i = 0; i < 5; i++) plank(-2.9 + i * 0.12, 4.04, 1.2, -0.22);
      for (let i = 0; i < 6; i++) plank(-0.8 + i * 0.12, 9.44, 0.95, 0);
    }
    const sx0 = -1.4, sx1 = 1.4, sy0 = 3.35, sy1 = 4.95; // framed screen
    Q(B('screen'), [sx0, sy0, z - 0.06], [sx1, sy0, z - 0.06], [sx1, sy1, z - 0.06], [sx0, sy1, z - 0.06], [0, 0, -1], [[1, 0], [0, 0], [0, 1], [1, 1]]);
    bx(OK, sx0 - 0.2, sy0 - 0.2, z - 0.1, sx1 + 0.2, sy0, z - 0.02); bx(OK, sx0 - 0.2, sy1, z - 0.1, sx1 + 0.2, sy1 + 0.2, z - 0.02);
    bx(OK, sx0 - 0.2, sy0, z - 0.1, sx0, sy1, z - 0.02); bx(OK, sx1, sy0, z - 0.1, sx1 + 0.2, sy1, z - 0.02);
  }
  yield;

  // ======================= stair 1S02: 13 up west, mid landing over the west door, 11 up east to the F2 landing =======================
  {
    const SS = { width: 1.7, tread: 0.27, mat: 'marble', riserMat: 'plaster', stringerMat: 'plaster', railMat: 'iron', surface: 'stone' };
    K.stairs({ ...SS, x: -5.22, z: -7.4, dir: [-1, 0], y0: FL, rise: 2.55 }); // 13 x 0.196, top edge x -8.73
    K.stairs({ ...SS, x: -8.73, z: -10.4, dir: [1, 0], y0: 4.45, rise: 2.15, solidUnder: false }); // 11 x 0.195, top edge x -5.76
    Q(PL, [-8.73, 4.15, -11.25], [-5.76, 6.3, -11.25], [-5.76, 6.3, -9.55], [-8.73, 4.15, -9.55], [0.59, -0.81, 0]); // soffit under the upper flight
    for (const [x0, x1, top] of [[-10.35, -8.73, 4.45], [-5.76, -3.3, F2]]) { // landings: marble top, plaster soffit, edge
      HR(MB, x0, -11.3, x1, -6.5, top, 1); HR(PL, x0, -11.3, x1, -6.5, top - 0.3, -1);
      const xe = x0 < -9 ? x1 : x0;
      Vq(PL, [xe, -11.3], [xe, -6.5], top - 0.3, top, [x0 < -9 ? 1 : -1, 0]);
      K.collide(rect(x0, -11.3, x1, -6.5), top - 0.3, top, { noNav: true, surface: 'stone' });
    }
    K.railing([-8.71, -9.55], [-8.71, -8.25], { y0: 4.45, h: 0.95, mat: 'iron', every: 0.65 });
    K.railing([-5.74, -9.55], [-5.74, -6.55], { y0: F2, h: 1.0, mat: 'iron', every: 0.75 });
    if (!dry) for (const [x0, x1] of [[-8.73, -5.22]]) bx(BR, x0, FL + 2.55 + 0.9, -8.29, x1, FL + 2.55 + 0.95, -8.24); // well-side cap
  }
  yield;

  // ======================= furniture =======================
  const CHS = [B('chairT'), B('chairT2')], TP = B('top'), FB = B('fabric');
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
  // F1 Commons: cafe tables in the void (sparse, the rendering), counter west, booths east, a table in the bay
  for (const [x, z, rot, nc] of [[-1.9, -1.3, 0.3, 4], [1.8, -0.8, 0.9, 3], [-1.5, 1.7, 0.7, 4], [1.7, 2.3, 0, 4], [-1.9, 4.6, 1.2, 3], [1.3, 4.7, 0.4, 4]]) roundTable(x, z, FL, rot, 0.45, nc);
  yield;
  { // high oak counter (west aisle), stools both sides
    const y = FL, h = y + 1.05;
    bx(OK, -6.9, y, -1.8, -6.1, h - 0.05, 5.2); bx(PN, -6.83, y, -1.75, -6.17, y + 0.1, 5.15); bx(OK, -7.0, h - 0.05, -1.9, -6.0, h, 5.3);
    K.collide(rect(-7.0, -1.9, -6.0, 5.3), y, h, { surface: 'wood' });
    for (let z = -1.3; z <= 4.7 + 1e-6; z += 1) { chairAt(-7.5, z, y, Math.PI / 2, { sh: 0.75, w: 0.4 }); chairAt(-5.5, z, y, -Math.PI / 2, { sh: 0.75, w: 0.4 }); }
  }
  booth(6.0, -0.6, FL, 0); booth(6.0, 2.6, FL, 0);
  for (const [x, z] of [[7.7, 5.2], [8.25, 4.55]]) ottoman(x, z, FL);
  roundTable(7.0, -4.4, FL, 0.3, 0.45, 4);
  roundTable(1.6, -4.5, FL, Math.PI / 4, 0.5, 4); // huddle 136
  yield;
  // F2: Overlook booths + desks, study alcove desk, conference table
  booth(7.2, -3.6, F2, 0); booth(7.2, -0.6, F2, 0);
  desk(6.4, 2.2, F2); desk(6.4, 4.7, F2); desk(-7.65, 4.45, F2);
  for (const [x, z] of [[8.25, -5.45], [7.55, -5.5]]) ottoman(x, z, F2);
  { // conference 217: 0.75 x 2.4 table, three chairs each side
    const y = F2, h = y + 0.74;
    bx(OK, -8.15, h - 0.04, -1.35, -7.4, h, 1.05); bx(DKm, -7.83, y, -1.0, -7.72, h - 0.04, 0.7);
    K.collide(rect(-8.15, -1.35, -7.4, 1.05), y, h, { surface: 'wood' });
    for (const z of [-0.95, -0.15, 0.65]) { chairAt(-8.45, z, y, Math.PI / 2); chairAt(-7.1, z, y, -Math.PI / 2); }
  }
  yield;

  // ======================= classroom 129: whiteboard (west wall), tablet chairs, teacher desk =======================
  const SE = B('seat'), DS = B('desk');
  let cj = 0;
  const tchair = (x, z, yaw0) => { // tablet-arm chair facing -z at yaw 0 (tablet on the right)
    const yaw = yaw0 + (((cj++ * 37) % 11) - 5) * 0.02, cs = Math.cos(yaw), sn = Math.sin(yaw), P = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
    let p = P(0, 0); K.box(SE, p[0], FL + 0.44, p[1], 0.44, 0.04, 0.42, yaw);
    p = P(0, 0.21); K.box(SE, p[0], FL + 0.7, p[1], 0.42, 0.34, 0.03, yaw);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p = P(u * 0.19, v * 0.18); K.box(ST, p[0], FL + 0.22, p[1], 0.022, 0.44, 0.022, yaw); }
    p = P(0.26, -0.1); K.box(DS, p[0], FL + 0.72, p[1], 0.24, 0.025, 0.45, yaw);
    p = P(0.26, 0.1); K.box(ST, p[0], FL + 0.585, p[1], 0.022, 0.25, 0.022, yaw);
  };
  if (!dry) {
    const x = 0.25, z0 = -18.9, z1 = -14.1, y0 = FL + 0.85, y1 = FL + 2.05;
    plate(B('white'), x + 0.015, (y0 + y1) / 2, (z0 + z1) / 2, 1, 0, z1 - z0, y1 - y0);
    bx(ST, x, y0 - 0.04, z0 - 0.04, x + 0.03, y0, z1 + 0.04); bx(ST, x, y1, z0 - 0.04, x + 0.03, y1 + 0.04, z1 + 0.04);
    bx(ST, x, y0, z0 - 0.04, x + 0.03, y1, z0); bx(ST, x, y0, z1, x + 0.03, y1, z1 + 0.04);
    bx(ST, x, y0 - 0.06, z0 + 0.3, x + 0.09, y0 - 0.03, z1 - 0.3); // marker tray
    bx(ST, x, FL + 2.25, z0 + 0.2, x + 0.12, FL + 2.37, z1 - 0.2); // projector screen case
    plate(SG, x + 0.012, FL + 2.8, -16.5, 1, 0, 0.32, 0.32, cell(31));
    for (let xx = 3.0; xx <= 7.8 + 1e-6; xx += 0.95) { for (const z of [-19.6, -18.7, -17.8, -15.2, -14.3, -13.4]) tchair(xx, z, Math.PI / 2); yield; }
  }
  { // teacher desk 1.5 x 0.75 along z, oak top, steel pedestals
    const x = 1.6, z = -16.5;
    bx(OK, x - 0.375, FL + 0.71, z - 0.75, x + 0.375, FL + 0.75, z + 0.75);
    bx(ST, x - 0.33, FL, z - 0.72, x + 0.33, FL + 0.71, z - 0.32); bx(ST, x - 0.33, FL, z + 0.32, x + 0.33, FL + 0.71, z + 0.72);
    K.collide(rect(x - 0.375, z - 0.75, x + 0.375, z + 0.75), FL, FL + 0.75, { surface: 'wood' });
  }
  yield;

  // ======================= corridors: benches, cork boards, sconces =======================
  const bench = (x0, z0, x1, z1) => {
    bx(OK, x0, FL + 0.42, z0, x1, FL + 0.46, z1);
    const along = x1 - x0 > z1 - z0;
    for (const t of [0.1, 0.9]) { const xc = along ? x0 + (x1 - x0) * t : (x0 + x1) / 2, zc = along ? (z0 + z1) / 2 : z0 + (z1 - z0) * t; bx(ST, xc - 0.05, FL, zc - 0.15, xc + 0.05, FL + 0.42, zc + 0.15); }
    K.collide(rect(x0, z0, x1, z1), FL, FL + 0.46, { surface: 'wood' });
  };
  bench(3.2, -11.25, 4.8, -10.85); bench(4.0, 10.85, 5.6, 11.25);
  if (!dry) {
    const cork = (ax, c, s, um, y, half) => { // 1.6 x 0.8 cork board, oak frame
      const n = ax === 'x' ? [s, 0] : [0, s], pt = (u, d) => (ax === 'x' ? [c - s * d, u] : [u, c - s * d]);
      const wb = (ua, ub, ya, yb) => { const p = pt(ua, -0.03), q = pt(ub, 0); bx(OK, Math.min(p[0], q[0]), ya, Math.min(p[1], q[1]), Math.max(p[0], q[0]), yb, Math.max(p[1], q[1])); };
      const p = pt(um, -0.012); plate(SG, p[0], y + 1.5, p[1], n[0], n[1], 1.6, 0.8, half ? [0.5, 0, 1, 0.5] : [0, 0, 0.5, 0.5]);
      wb(um - 0.84, um + 0.84, y + 1.06, y + 1.1); wb(um - 0.84, um + 0.84, y + 1.9, y + 1.94); wb(um - 0.84, um - 0.8, y + 1.1, y + 1.9); wb(um + 0.8, um + 0.84, y + 1.1, y + 1.9);
    };
    cork('z', -7.9, -1, 0.2, FL, 0); cork('z', 7.9, 1, 0.2, FL, 1); cork('z', -7.9, -1, 0.5, F2, 1);
    const sconce = (ax, c, s, u, y) => {
      const pt = (d) => (ax === 'x' ? [c - s * d, u] : [u, c - s * d]);
      const a = pt(-0.02), b = pt(-0.24), w = 0.06;
      bx(BR, Math.min(a[0], pt(0)[0]) - (ax === 'z' ? w : 0), y - 0.1, Math.min(a[1], pt(0)[1]) - (ax === 'x' ? w : 0), Math.max(a[0], pt(0)[0]) + (ax === 'z' ? w : 0), y + 0.1, Math.max(a[1], pt(0)[1]) + (ax === 'x' ? w : 0));
      K.beam(BR, [a[0], y, a[1]], [b[0], y + 0.1, b[1]], 0.025);
      K.box(B('shade'), b[0], y + 0.24, b[1], 0.18, 0.18, 0.18);
    };
    for (const z of [0, 2.7]) { sconce('x', -8.75, 1, z, FL + 2.1); sconce('x', 8.75, -1, z, FL + 2.1); }
    for (const z of [-2.7, 0, 2.7]) sconce('x', 8.75, -1, z, F2 + 2.0);
    sconce('x', -8.75, 1, 0, F2 + 2.0);
  }
  yield;

  // ======================= fixtures + fake light pools =======================
  if (!dry) {
    const FX = { w: 0.14, mat: 'light', housingMat: 'steel' };
    const strip = (x, z, y, alongX = false) => K.fixtureStrip(alongX ? [x - 0.6, z] : [x, z - 0.6], alongX ? [x + 0.6, z] : [x, z + 0.6], y - 0.06, FX);
    for (const [x0, z0, x1, z1, y] of [[-8.75, -2.8, -3.3, 6.0, SOF], [-5.2, -6.0, -3.3, -2.8, SOF], [3.4, -6.0, 8.75, -2.8, SOF], [-6.6, -6.0, -3.3, 6.0, CL], [3.3, -6.0, 8.75, 6.0, CL], [-8.75, 2.9, -6.6, 6.0, CL]]) {
      for (let x = x0 + 1.2; x < x1 - 0.5; x += 2.4) for (let z = z0 + 1.2; z < z1 - 0.5; z += 2.4) sq(x, z, y - 0.006);
    }
    for (let x = -1.8; x <= 5.4 + 1e-6; x += 2.4) { strip(x, -9.6, HC, true); strip(x, 9.6, HC, true); strip(x, -9.6, HC2, true); }
    strip(-4.35, 7.2, HC); strip(4.9, -7.2, HC); strip(4.9, 7.2, HC); strip(4.35, -7.2, HC2);
    for (const z of [-10.2, -7.6]) { strip(8.5, z, HC, true); strip(8.5, -z, HC, true); }
    strip(-6.8, -8.9, SC, true); strip(-7.78, -0.2, 9.9); strip(1.6, -4.5, 4.8, true);
    for (const z of [-19.0, -16.4, -13.8]) for (const x of [2.6, 5.0, 7.4]) strip(x, z, HC, true);
    yield;
    const P1 = { y: FL + 0.012, color: 0xfff0dc, intensity: 0.15 }, P2 = { ...P1, y: F2 + 0.012 };
    K.lightPool(0, 1.6, 5.5, { ...P1, sx: 0.75, sz: 1.2, intensity: 0.14 });
    for (const z of [-1.2, 3.6]) { K.lightPool(-6.0, z, 2.6, P1); K.lightPool(6.0, z, 2.6, P1); K.lightPool(-4.95, z, 1.8, P2); K.lightPool(6.0, z, 2.6, P2); }
    K.lightPool(6.0, -4.4, 2.2, P1); K.lightPool(-4.25, -4.4, 1.4, P1); K.lightPool(6.0, -4.4, 2.2, P2);
    for (let x = -1.8; x <= 5.4 + 1e-6; x += 2.4) { K.lightPool(x, -9.6, 1.7, P1); K.lightPool(x, 9.6, 1.7, P1); K.lightPool(x, -9.6, 1.6, P2); }
    for (const z of [-8.9, 8.9]) K.lightPool(8.5, z, 2.0, P1);
    K.lightPool(-6.8, -8.9, 1.8, P1); K.lightPool(-4.5, -8.9, 1.5, P2);
    for (const z of [-19.0, -16.4, -13.8]) for (const x of [2.6, 5.0, 7.4]) K.lightPool(x, z, 1.7, P1);
  }
  yield;

  // ======================= lights (8, warm white) + nav + containment =======================
  if (dry) {
    const W = 0xfff0dc;
    K.light(0, 9.6, 1.6, { intensity: 26, distance: 22, color: W });
    K.light(-6.0, 5.3, 1.6, { intensity: 12, distance: 13, color: W }); K.light(6.0, 5.3, 1.6, { intensity: 12, distance: 13, color: W });
    K.light(6.0, 10.0, 0, { intensity: 12, distance: 14, color: W });
    K.light(1.6, 5.0, -9.6, { intensity: 12, distance: 14, color: W }); K.light(0.6, 5.0, 9.6, { intensity: 12, distance: 14, color: W });
    K.light(-6.8, 8.6, -8.9, { intensity: 12, distance: 14, color: W });
    K.light(4.5, 5.0, -16.4, { intensity: 12, distance: 13, color: W });
    const nw = (ax, az, bx2, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx2, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
    for (const sz of [-1, 1]) { nw(12.8, sz * 8.9, 4.7, sz * 8.9, 1.2); nw(4.7, sz * 8.9, 4.7, sz * 2.0, 1.2); }
    nw(-12.6, -8.9, -2.5, -8.9, 1.0); nw(-2.5, -8.9, 4.7, -8.9, 1.4);
    nw(-4.2, -2.0, -4.2, -7.4, 1.0);
    nw(1.4, -9.5, 1.4, -13.0, 0.8); K.navDisc(4.5, -16.4, 3.5);
    nw(-4.35, 5.0, -4.35, 9.6, 1.0); nw(-4.35, 9.6, 5.0, 9.6, 1.4);
    K.navDisc(0, 1.6, 3.5); K.navDisc(-6.0, 1.6, 2.5); K.navDisc(6.0, 1.6, 2.5);
    for (const r of ROOMS) if (!r.ext && !r.glass) K.interior({ x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 }, r.y0 - 0.4, r.y1 + 0.1);
  }
}
