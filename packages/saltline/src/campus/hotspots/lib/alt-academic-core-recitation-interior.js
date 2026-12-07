// Recitation Building (Schleman Hall) ground floor: lazy interior (academic-core alt team, interiors phase, 7 Dec 2026).
// Plan in the building's local frame (hotspots/recitation.js: x east, z south, centre (-96.52, 164.6), yaw 0.0207; the
// interior kit's toW with the same origin/yaw is recitation.js W()). Layout and finishes: reference/hifi-v2/interiors/
// recitation/layout-spec.md (photo / inferred tags, deviations). The building is a 1923 classroom block: a double-loaded
// north-south corridor (the spine) with cross corridors at both ends that run out to the two east porches:
//   F1 (0.39, the porch landing): terrazzo corridors with brass divider strips, oak-railed wainscot, plaster above, oak
//     doors with vision lites and room-number plaques; vestibules behind the east porch doors open through a bronze
//     glazed screen (doors + side lites + transom) into the cross corridors.
//   Classrooms 108 and 103 (east, behind the centre range windows) and 122 / 113 (the end pavilions, south / north
//     flank windows): VCT floors, slate boards, tablet-arm chairs, teacher desks. Other rooms stay closed doors.
//   Stairs: a two-flight stone stair beside each cross corridor (west of the spine) up to a short F2 corridor slice
//     (closed doors only).
// Colliders: recShellSolids() turns the outline minus these rooms into the shell solids (recitation.js), the dry pass of
// recPlan() adds stairs and furniture. Both passes walk one plan.
import { std, inPoly } from './common.js';
import { T, cv, ctex, hasDOM } from './g3-southwest-kit.js';
import { clearArchGlassMaterial } from './glass.js';

// elevations (local, module base 0): floor, ceiling, F2 floor, F2 ceiling, shell top, interior door head
export const REC = { FL: 0.39, CL: 4.15, F2: 4.65, CL2: 8.5, TOP: 18.45, DT: 2.59 };
const { FL, CL, F2, CL2, DT } = REC;
const GF0 = 1.35, GF1 = 4.0; // ground-floor window sill / head (recitation.js GF)

// ---- rooms (south half and singles; pair = a z-mirrored copy north) ----
const R = (id, x0, x1, z0, z1, y0, y1, o = {}) => ({ id, b: id, x0, x1, z0, z1, y0, y1, fl: 'terr', ...o });
const RD = [
  R('spine', -1.9, 1.9, -13.1, 13.1, FL, CL, { wains: 1 }),
  R('cross', -7.15, 6.3, 13.1, 16.36, FL, CL, { pair: 1, wains: 1 }),
  R('crossW', -9.68, -7.15, 11.7, 16.36, FL, CL, { pair: 1, wains: 1 }),
  R('vest', 6.5, 8.51, 11.25, 16.36, FL, CL, { pair: 1, wains: 1 }),
  R('stair', -6.97, -2.05, 9.7, 12.96, FL, CL2, { pair: 1, plain: 1 }),
  R('bay', -4.86, 4.84, 16.36, 19.53, FL, CL, { pair: 1, wains: 1 }),
  R('c122', -4.76, 4.74, 19.73, 25.74, FL, CL, { pair: 'c113', cls: 1, fl: 'vct' }),
  R('elev', 1.9, 3.8, 10.3, 12.9, FL, CL, { wains: 1 }),
  R('f2', -1.9, 1.9, -12.9, 12.9, F2, CL2, { wains: 1 }),
  R('c108', 2.1, 8.51, -10.1, 2.54, FL, CL, { cls: 1, fl: 'vct' }),
  R('c103', 2.1, 8.51, 2.74, 10.1, FL, CL, { cls: 1, fl: 'vct' }),
  R('d108', 1.9, 2.1, -9.1, -8.1, FL, DT, { door: 1 }),
  R('d103', 1.9, 2.1, 8.1, 9.1, FL, DT, { door: 1 }),
  R('d122', -0.475, 0.475, 19.53, 19.73, FL, DT, { door: 1, pair: 'd113' }),
  R('so1', -2.05, -1.9, 11.36, 12.96, FL, 3.0, { door: 1, pair: 1 }),
  R('so2', -2.05, -1.9, 9.7, 11.3, F2, F2 + 2.6, { door: 1, pair: 1 }),
  R('sd', 6.3, 6.5, 13.25, 14.85, FL, FL + 2.3, { door: 1, pair: 1, screen: 1 }),
  R('ed', 8.51, 8.86, 11.415, 13.965, FL, 2.68, { ext: 1, pair: 1 }),
];
export const REC_ROOMS = RD.flatMap((r) => {
  if (!r.pair) return [r];
  return [r, { ...r, id: r.pair === 1 ? r.id + 'N' : r.pair, z0: -r.z1, z1: -r.z0, n: true }];
});

/**
 * Shell solids: the outline `ring` (local) minus the rooms. Cells of the room-edge grid inside the ring are merged into
 * rectangles of equal room cover; each becomes a full-height solid (wall), or the floor under the rooms, the slabs
 * between storeys and the roof mass over them (projectile proxy from the ground).
 */
export function recShellSolids(ring, rooms = REC_ROOMS) {
  const { TOP } = REC, r3 = (v) => Math.round(v * 1000) / 1000;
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

// ---- face tables (south / single rooms; a mirrored room reads its source room's table with N/S swapped, z negated) ----
const WIN = { // [u, width]: ground-floor windows (recitation.js GF bays) seen from inside
  'c108:E': [[-9.52, 1.1], [-7.05, 2], [-4.23, 2], [-1.41, 2], [1.41, 2]],
  'c103:E': [[4.23, 2], [7.05, 2], [9.52, 1.1]],
  'c122:S': [[-2.5, 1.3], [0, 1.3], [2.5, 1.3]],
  'crossW:W': [[13.35, 2]],
};
const OPEN = { // [u0, u1, v0, v1]: extra openings (the bronze screen, the porch door opening)
  'cross:E': [[13.1, 16.36, FL, CL - 0.1]],
  'vest:W': [[13.1, 16.36, FL, CL - 0.1]],
  'vest:E': [[11.415, 13.965, FL, 3.66]],
};
const DECO = { // [u, label | [south, north]]: closed oak doors (ELEV: elevator doors)
  'spine:W': [[-6, '116'], [6.2, '117']],
  'spine:E': [[-11.3, '110']],
  'cross:N': [[5.2, ['101', '111']]],
  'crossW:E': [[12.4, ['100H', '100K']]],
  'crossW:N': [[-8.4, ['120', '115']]],
  'bay:W': [[18, ['121', '114']]],
  'bay:E': [[18, ['123', '112']]],
  'elev:E': [[11.6, 'ELEV']],
  'f2:W': [[-7.8, '219'], [-4.6, '220'], [-1.5, '221'], [1.5, '222'], [4.6, '223'], [7.8, '224']],
  'f2:E': [[-8.2, '212'], [-4.7, '211'], [-1, '210'], [2.1, '208'], [5.1, '207'], [8.1, '206'], [11.4, 'ELEV']],
  'f2:N': [[0, '214']],
  'f2:S': [[0, '203']],
};
const SIGNS = ['101', '103', '108', '110', '111', '112', '113', '114', '115', '116', '117', '120', '121', '122', '123', '100H', '100K',
  '203', '206', '207', '208', '210', '211', '212', '214', '219', '220', '221', '222', '223', '224'];

// ---- canvas textures ----
function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function terrazzoTexture() { // 512 px = 2.4 m: warm grey ground, chips, brass divider strips every 1.2 m
  const c = cv(512, 512), g = c.getContext('2d'), r = rnd(19);
  g.fillStyle = '#c9c0ae'; g.fillRect(0, 0, 512, 512);
  const cols = ['#f1ece2', '#8d8576', '#a3654e', '#5f5a52', '#d9cfb8', '#b9ab8f'];
  for (let i = 0; i < 9000; i++) { g.fillStyle = cols[(r() * cols.length) | 0]; const s = 1 + r() * 3.5; g.fillRect(r() * 512, r() * 512, s, s * (0.6 + r() * 0.8)); }
  g.fillStyle = '#b08d4c'; g.fillRect(0, 0, 512, 3); g.fillRect(0, 256, 512, 3); g.fillRect(0, 0, 3, 512); g.fillRect(256, 0, 3, 512);
  return ctex(c);
}
function vctTexture() { // 256 px = 1.22 m: 4 x 4 vinyl composition tiles in two creams, speckled
  const c = cv(256, 256), g = c.getContext('2d'), r = rnd(23);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#d6cfbf' : '#c7bfae'; g.fillRect(i * 64, j * 64, 64, 64); }
  for (let i = 0; i < 2500; i++) { const v = (110 + r() * 110) | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 14},0.35)`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
  g.strokeStyle = 'rgba(90,84,72,0.35)'; g.lineWidth = 1;
  for (let k = 0; k <= 256; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); }
  return ctex(c);
}
function boardTexture() { // 512 x 256 = one 2.4 m stretch of slate: smudges and faint chalk
  const c = cv(512, 256), g = c.getContext('2d'), r = rnd(29);
  g.fillStyle = '#2e3833'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(200,205,198,${0.02 + r() * 0.04})`; g.beginPath(); g.ellipse(r() * 512, r() * 256, 20 + r() * 60, 8 + r() * 20, r() * 3, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = 'rgba(225,228,220,0.35)'; g.lineWidth = 2;
  for (let l = 0; l < 5; l++) { const y = 40 + l * 34; let x = 30 + r() * 40; g.beginPath(); g.moveTo(x, y); while (x < 300 + r() * 160) { x += 6 + r() * 10; g.lineTo(x, y + (r() - 0.5) * 6); } g.stroke(); }
  return ctex(c);
}
function signAtlas() { // 1024 x 512: top half 32 cells (room plaques, a clock in cell 31), bottom half two cork boards
  const c = cv(1024, 512), g = c.getContext('2d'), r = rnd(31);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGNS.forEach((s, i) => {
    const x = (i % 8) * 128, y = Math.floor(i / 8) * 64;
    g.fillStyle = '#3a3026'; g.fillRect(x, y, 128, 64);
    g.strokeStyle = '#b8964f'; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, 118, 54);
    g.fillStyle = '#efe6cf'; g.font = `bold ${s.length > 3 ? 30 : 34}px Arial, Helvetica, sans-serif`; g.fillText(s, x + 64, y + 34);
  });
  { // clock (the cell is 2:1, the plate square: draw squashed)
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
function exitTexture() {
  const c = cv(128, 54), g = c.getContext('2d');
  g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 128, 54);
  g.strokeStyle = '#b8b2a6'; g.lineWidth = 3; g.strokeRect(2, 2, 124, 50);
  g.fillStyle = '#d41c14'; g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('EXIT', 64, 29);
  return ctex(c);
}

/**
 * world: the lazy materials as warm steps (hotspots.js warmList: one item at a time, ~4 ms a frame). Each canvas texture is
 * its own step, then the materials; mats() returns them (made now if the warm never ran).
 */
export function recInteriorWarm() {
  const tx = {}, mk = { terr: terrazzoTexture, vct: vctTexture, board: boardTexture, sign: signAtlas, exit: exitTexture };
  let mats = null;
  const steps = hasDOM ? Object.keys(mk).map((k) => () => { tx[k] ??= mk[k](); }) : [];
  const make = () => (mats ??= recInteriorMats(tx));
  return { warm: [...steps, make], mats: make };
}

/** interior materials (lazy pass only): six own textures (terrazzo, VCT, oak, slate, sign atlas, EXIT); tx: textures made ahead */
export function recInteriorMats(tx = {}) {
  const m = (color, roughness = 0.85, o = {}) => { const s = std({ color, roughness, ...o }); s.userData.interior = true; s.userData.lampLit = true; return s; };
  const mapped = (s, t, rx, ry = rx) => { if (t) { s.map = t; t.repeat.set(rx, ry); } return s; };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const exitT = hasDOM ? (tx.exit ?? exitTexture()) : null;
  const exit = m(exitT ? 0xffffff : 0x5a0806, 0.6, exitT ? { emissive: 0xffffff, emissiveIntensity: 0.9, emissiveMap: exitT } : { emissive: 0x5a0806, emissiveIntensity: 0.5 });
  if (exitT) exit.map = exitT;
  const glass = clearArchGlassMaterial({ name: 'rc_int_glass', minAlpha: 0.08, maxAlpha: 0.6 });
  glass.userData.interior = true;
  return {
    terr: mapped(m(hasDOM ? 0xffffff : 0xc9c0ae, 0.35), hasDOM ? (tx.terr ?? terrazzoTexture()) : null, 1 / 2.4),
    vct: mapped(m(hasDOM ? 0xffffff : 0xcfc7b6, 0.55), hasDOM ? (tx.vct ?? vctTexture()) : null, 1 / 1.22),
    oak: mapped(m(0xe2bf98, 0.55), T('hifi/univ/oak.jpg'), 1 / 1.2),
    board: mapped(m(hasDOM ? 0xffffff : 0x2e3833, 0.9), hasDOM ? (tx.board ?? boardTexture()) : null, 1),
    sign: mapped(m(hasDOM ? 0xffffff : 0x6a5a44, 0.6), hasDOM ? (tx.sign ?? signAtlas()) : null, 1),
    exit,
    plaster: m(0xeee6d6, 0.9), wains: m(0xb9a888, 0.8), ceil: m(0xf4f1ea, 0.95),
    frame: m(0x948e74, 0.6, { metalness: 0.1 }), bronze: m(0x6b5a3e, 0.45, { metalness: 0.6 }), steel: m(0x9a9ea2, 0.4, { metalness: 0.6 }),
    dark: m(0x2a2826, 0.7), vis: m(0x1d2228, 0.12, { metalness: 0.4 }), light: emi(0xfff3e2, 2.0),
    seat: m(0x2e3a4a, 0.7), desk: m(0xcdb898, 0.5), stone: m(0xd8d1c0, 0.6), vend: emi(0x9fc4ea, 0.8), glass,
  };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The whole interior on kit K (createInterior with origin (C0, C1), yaw TH, base 0). dry: colliders, lights, nav only (the
 * eager pass in recitation.js); otherwise geometry only (the lazy build). Deterministic: both passes walk one plan.
 */
export function* recPlan(K, dry = false) { // world: a generator (yields between small steps: the lazy build runs in ~3 ms slices)
  const B = (k) => K.buf(k);
  const Q = (Bf, a, b, c, d, n, uvs) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs); else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]); };
  /** vertical quad p -> q (local [x,z]) from y0 to y1 facing n [nx,nz]; metre uvs */
  const Vq = (Bf, p, q, y0, y1, n, u0 = 0) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); Q(Bf, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [n[0], 0, n[1]], [[u0, y0], [u0 + L, y0], [u0 + L, y1], [u0, y1]]); };
  /** horizontal quad over four [x,z] points at y facing up (1) or down (-1) */
  const Hq = (Bf, a, b, c, d, y, up) => Q(Bf, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], [0, up, 0], [a, b, c, d]);
  const bx = (Bf, x0, y0, z0, x1, y1, z1) => K.box(Bf, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  /** flat plate centred at (x,y,z) facing [nx,nz], w x h, uv rect [u0,v0,u1,v1] */
  const plate = (Bf, x, y, z, nx, nz, w, h, uv = [0, 0, 1, 1]) => {
    const rx = (nz * w) / 2, rz = (-nx * w) / 2;
    Q(Bf, [x - rx, y - h / 2, z - rz], [x + rx, y - h / 2, z + rz], [x + rx, y + h / 2, z + rz], [x - rx, y + h / 2, z - rz], [nx, 0, nz],
      [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
  };
  const cell = (i) => { const u0 = (i % 8) / 8, v1 = 1 - Math.floor(i / 8) / 8; return [u0, v1 - 1 / 8, u0 + 1 / 8, v1]; };
  const PL = B('plaster'), OK = B('oak'), ST = B('steel'), BZ = B('bronze'), DKm = B('dark'), SG = B('sign'), FR = B('frame');
  const ROOMS = REC_ROOMS;

  // ======================= floors + ceilings =======================
  for (const r of ROOMS) {
    if (r.door || r.ext) continue;
    const a = [r.x0, r.z0], b = [r.x1, r.z0], c = [r.x1, r.z1], d = [r.x0, r.z1];
    Hq(B(r.fl), a, b, c, d, r.y0, 1);
    Hq(B('ceil'), a, b, c, d, r.y1, -1);
  }
  yield;

  // ======================= walls: plaster, windows, closed doors, wainscot =======================
  const face = (r, side) => {
    const ax = side === 'W' || side === 'E' ? 'x' : 'z';
    const c = side === 'W' ? r.x0 : side === 'E' ? r.x1 : side === 'N' ? r.z0 : r.z1;
    const s = side === 'W' || side === 'N' ? 1 : -1;
    const a0 = ax === 'x' ? r.z0 : r.x0, a1 = ax === 'x' ? r.z1 : r.x1, y0 = r.y0, y1 = r.y1;
    const n = ax === 'x' ? [s, 0] : [0, s], tu = ax === 'x' ? [0, 1] : [1, 0], ntu = [-tu[0], -tu[1]];
    const pt = (u, d = 0) => (ax === 'x' ? [c - s * d, u] : [u, c - s * d]);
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
    const ts = r.n && (side === 'N' || side === 'S') ? (side === 'N' ? 'S' : 'N') : side, key = r.b + ':' + ts;
    const mu = (u) => (r.n && ax === 'x' ? -u : u);
    for (const [u, w] of WIN[key] || []) ops.push({ u0: mu(u) - w / 2, u1: mu(u) + w / 2, v0: GF0, v1: GF1, d: 0.13, kind: 'win' });
    for (const [p, q, v0, v1] of OPEN[key] || []) ops.push({ u0: Math.min(mu(p), mu(q)), u1: Math.max(mu(p), mu(q)), v0, v1, kind: 'open' });
    const deco = (DECO[key] || []).map(([u, lab]) => ({ u: mu(u), lab: Array.isArray(lab) ? lab[r.n ? 1 : 0] : lab }));
    // plaster, banded around the openings
    const ys = [...new Set([y0, y1, ...ops.flatMap((o) => [o.v0, o.v1])])].filter((y) => y >= y0 - 1e-6 && y <= y1 + 1e-6).sort((p, q) => p - q);
    for (let i = 0; i + 1 < ys.length; i++) {
      const ya = ys[i], yb = ys[i + 1]; if (yb - ya < 1e-4) continue;
      const cut = ops.filter((o) => o.v0 <= ya + 1e-6 && o.v1 >= yb - 1e-6).map((o) => [o.u0, o.u1]).sort((p, q) => p[0] - q[0]);
      let u = a0; for (const [c0, c1] of cut) { if (c0 > u + 1e-4) Vq(PL, pt(u), pt(c0), ya, yb, n, u); u = Math.max(u, c1); }
      if (u < a1 - 1e-4) Vq(PL, pt(u), pt(a1), ya, yb, n, u);
    }
    // windows: plaster reveals to the glass line (the exterior sash shows through), oak stool, apron and casing, frame stop
    for (const o of ops) {
      if (o.kind !== 'win') continue;
      const d = o.d;
      Vq(PL, pt(o.u0), pt(o.u0, d), o.v0, o.v1, tu); Vq(PL, pt(o.u1), pt(o.u1, d), o.v0, o.v1, ntu);
      Hq(PL, pt(o.u0), pt(o.u1), pt(o.u1, d), pt(o.u0, d), o.v1, -1);
      wb(OK, o.u0 - 0.06, o.u1 + 0.06, o.v0 - 0.04, o.v0 + 0.01, -0.05, d - 0.02); // stool
      wb(OK, o.u0 - 0.04, o.u1 + 0.04, o.v0 - 0.16, o.v0 - 0.04, -0.02, 0); // apron
      wb(OK, o.u0 - 0.08, o.u0, o.v0 + 0.01, o.v1 + 0.08, -0.02, 0); wb(OK, o.u1, o.u1 + 0.08, o.v0 + 0.01, o.v1 + 0.08, -0.02, 0);
      wb(OK, o.u0 - 0.08, o.u1 + 0.08, o.v1, o.v1 + 0.08, -0.02, 0);
      wb(FR, o.u0, o.u0 + 0.04, o.v0, o.v1, d - 0.03, d); wb(FR, o.u1 - 0.04, o.u1, o.v0, o.v1, d - 0.03, d);
      wb(FR, o.u0, o.u1, o.v1 - 0.04, o.v1, d - 0.03, d); wb(FR, o.u0, o.u1, o.v0 + 0.01, o.v0 + 0.05, d - 0.03, d);
    }
    // closed doors: oak leaf in a casing, vision lite, lever, number plaque; elevator doors
    if (!dry) for (const dc of deco) {
      const u = dc.u, base = y0;
      if (dc.lab === 'ELEV') {
        wb(ST, u - 0.6, u + 0.6, base, base + 2.3, -0.03, 0);
        wb(ST, u - 0.52, u - 0.005, base, base + 2.18, -0.045, -0.03); wb(ST, u + 0.005, u + 0.52, base, base + 2.18, -0.045, -0.03);
        wb(DKm, u - 0.005, u + 0.005, base, base + 2.18, -0.04, -0.03);
        wb(ST, u + 0.72, u + 0.84, base + 1.0, base + 1.3, -0.015, 0);
        const p = pt(u + 0.78, -0.016); plate(B('light'), p[0], base + 1.18, p[1], n[0], n[1], 0.04, 0.04);
        continue;
      }
      const hw = 0.45, ht = 2.15;
      wb(OK, u - hw - 0.07, u - hw, base, base + ht + 0.07, -0.03, 0); wb(OK, u + hw, u + hw + 0.07, base, base + ht + 0.07, -0.03, 0);
      wb(OK, u - hw - 0.07, u + hw + 0.07, base + ht, base + ht + 0.07, -0.03, 0);
      wb(OK, u - hw, u + hw, base, base + ht, -0.02, -0.002);
      let p = pt(u, -0.022); plate(B('vis'), p[0], base + 1.55, p[1], n[0], n[1], 0.22, 0.65);
      wb(ST, u + hw - 0.16, u + hw - 0.06, base + 0.98, base + 1.02, -0.08, -0.02);
      const i = SIGNS.indexOf(dc.lab);
      if (i >= 0) { p = pt(u + 0.72, -0.012); plate(SG, p[0], base + 1.5, p[1], n[0], n[1], 0.22, 0.11, cell(i)); }
    }
    // wainscot (corridors): board, oak cap rail, dark base; classrooms: base only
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
        wb(DKm, sa, sb, base, base + 0.1, r.wains ? -0.025 : -0.015, 0);
        if (!r.wains) continue;
        const ws = wins.filter((w) => w[1] > sa && w[0] < sb).sort((p, q) => p[0] - q[0]);
        let v = sa;
        for (const [w0, w1, wv0] of ws) {
          const ca = Math.max(sa, w0), cb = Math.min(sb, w1);
          if (ca > v + 0.01) { wb(B('wains'), v, ca, base + 0.1, WT, -0.012, 0); wb(OK, v, ca, WT, WT + 0.05, -0.03, 0); }
          wb(B('wains'), ca, cb, base + 0.1, Math.min(WT, wv0 - 0.16), -0.012, 0);
          v = Math.max(v, cb);
        }
        if (sb > v + 0.01) { wb(B('wains'), v, sb, base + 0.1, WT, -0.012, 0); wb(OK, v, sb, WT, WT + 0.05, -0.03, 0); }
      }
    }
  };
  for (const r of ROOMS) {
    if (r.door || r.ext) continue;
    for (const side of ['W', 'E', 'N', 'S']) face(r, side);
    yield; // world: a room's four faces a step (the build runs ~3 ms slices)
  }
  yield;

  // ======================= doorways (jambs, head, threshold, casings) =======================
  for (const r of ROOMS) {
    if (!r.door || r.screen) continue;
    const thinX = r.x1 - r.x0 < r.z1 - r.z0;
    // along = the opening's width axis, across = through the wall
    const P = (a, c2) => (thinX ? [c2, a] : [a, c2]);
    const A0 = thinX ? r.z0 : r.x0, A1 = thinX ? r.z1 : r.x1, C0 = thinX ? r.x0 : r.z0, C1 = thinX ? r.x1 : r.z1;
    const ta = thinX ? [0, 1] : [1, 0];
    Vq(OK, P(A0, C0), P(A0, C1), r.y0, r.y1, ta); Vq(OK, P(A1, C0), P(A1, C1), r.y0, r.y1, [-ta[0], -ta[1]]);
    Hq(PL, P(A0, C0), P(A1, C0), P(A1, C1), P(A0, C1), r.y1, -1);
    Hq(B('stone'), P(A0, C0), P(A1, C0), P(A1, C1), P(A0, C1), r.y0 + 0.004, 1);
    const cb = (a0, a1, ya, yb, c0, c1) => { const p = P(a0, c0), q = P(a1, c1); bx(OK, Math.min(p[0], q[0]), ya, Math.min(p[1], q[1]), Math.max(p[0], q[0]), yb, Math.max(p[1], q[1])); };
    for (const [c0, c1] of [[C0 - 0.02, C0], [C1, C1 + 0.02]]) {
      cb(A0 - 0.08, A0, r.y0, r.y1 + 0.08, c0, c1); cb(A1, A1 + 0.08, r.y0, r.y1 + 0.08, c0, c1); cb(A0 - 0.08, A1 + 0.08, r.y1, r.y1 + 0.08, c0, c1);
    }
    yield;
  }
  yield;

  // ======================= vestibule screens, porch door openings, door leaves =======================
  for (const sz of [1, -1]) {
    const Z = (z) => sz * z, zr = (a, b) => [Math.min(Z(a), Z(b)), Math.max(Z(a), Z(b))];
    const xb = (Bf, x0, y0, za, x1, y1, zb) => { const [z0, z1] = zr(za, zb); bx(Bf, x0, y0, z0, x1, y1, z1); };
    // bronze screen between the cross corridor and the vestibule (x 6.3..6.5): door pair, two side lites, transom
    for (const [za, zb] of [[13.1, 13.25], [14.85, 14.95], [15.55, 15.65], [16.26, 16.36]]) xb(BZ, 6.3, FL, za, 6.5, CL - 0.1, zb);
    xb(BZ, 6.3, FL + 2.3, 13.25, 6.5, FL + 2.38, 16.26);
    xb(BZ, 6.3, CL - 0.16, 13.25, 6.5, CL - 0.1, 16.26);
    xb(BZ, 6.33, FL, 14.95, 6.47, FL + 0.25, 15.55); xb(BZ, 6.33, FL, 15.65, 6.47, FL + 0.25, 16.26);
    const GL = B('glass');
    for (const [za, zb] of [[14.95, 15.55], [15.65, 16.26]]) Vq(GL, [6.4, Z(za)], [6.4, Z(zb)], FL + 0.25, FL + 2.3, [1, 0]);
    Vq(GL, [6.4, Z(13.25)], [6.4, Z(16.26)], FL + 2.38, CL - 0.16, [1, 0]);
    Hq(PL, [6.3, Z(13.1)], [6.5, Z(13.1)], [6.5, Z(16.36)], [6.3, Z(16.36)], CL - 0.1, -1);
    xb(B('stone'), 6.3, FL, 13.25, 6.5, FL + 0.006, 14.85);
    // porch door opening: plaster liners from the vestibule face to the door frame, bronze transom bar
    xb(PL, 8.51, FL, 11.415, 8.56, 3.66, 11.435); xb(PL, 8.51, FL, 13.945, 8.56, 3.66, 13.965);
    Hq(PL, [8.51, Z(11.415)], [8.56, Z(11.415)], [8.56, Z(13.965)], [8.51, Z(13.965)], 3.66, -1);
    xb(BZ, 8.51, 2.68, 11.415, 8.56, 2.84, 13.965);
    if (dry) continue;
    // leaves standing open: hinge h [x,z], along unit dir, length L, y0..y1
    const leafBox = (Bf, h, dir, a0, a1, ya, yb, t0, t1) => { // a: along the leaf, t: across (normal)
      const nx = -dir[1], nz = dir[0], am = (a0 + a1) / 2, tm = (t0 + t1) / 2;
      K.box(Bf, h[0] + dir[0] * am + nx * tm, (ya + yb) / 2, h[1] + dir[1] * am + nz * tm, a1 - a0, yb - ya, t1 - t0, Math.atan2(-dir[1], dir[0]));
    };
    const glassLeaf = (h, dir, L, ya, yb) => {
      const t = 0.025;
      leafBox(BZ, h, dir, 0, 0.11, ya, yb, -t, t); leafBox(BZ, h, dir, L - 0.11, L, ya, yb, -t, t);
      leafBox(BZ, h, dir, 0.11, L - 0.11, ya, ya + 0.3, -t, t); leafBox(BZ, h, dir, 0.11, L - 0.11, yb - 0.12, yb, -t, t);
      leafBox(BZ, h, dir, L / 2 - 0.0175, L / 2 + 0.0175, ya + 0.3, yb - 0.12, -t * 0.6, t * 0.6);
      const p = [h[0] + dir[0] * 0.11, h[1] + dir[1] * 0.11], q = [h[0] + dir[0] * (L - 0.11), h[1] + dir[1] * (L - 0.11)];
      Vq(GL, p, q, ya + 0.3, yb - 0.12, [-dir[1], dir[0]]);
      for (const sd of [-1, 1]) leafBox(ST, h, dir, L - 0.1, L - 0.06, ya + 0.85, ya + 1.85, sd > 0 ? t : -t - 0.06, sd > 0 ? t + 0.06 : -t);
    };
    for (const sg of [-1, 1]) glassLeaf([8.88, Z(12.69 + sg * 1.155)], [1, 0], 1.2, FL, 2.68);
    glassLeaf([6.52, Z(13.27)], [1, 0], 0.8, FL, FL + 2.3); glassLeaf([6.52, Z(14.83)], [1, 0], 0.8, FL, FL + 2.3);
    yield;
  }
  if (!dry) { // oak leaves of the open classroom doors (into the rooms)
    const oakLeaf = (h, dir) => {
      const nx = -dir[1], nz = dir[0], ry = Math.atan2(-dir[1], dir[0]), at = (a, t) => [h[0] + dir[0] * a + nx * t, h[1] + dir[1] * a + nz * t];
      let p = at(0.475, 0); K.box(OK, p[0], FL + 1.075, p[1], 0.95, 2.15, 0.045, ry);
      for (const sd of [-1, 1]) {
        p = at(0.5, sd * 0.024); plate(B('vis'), p[0], FL + 1.55, p[1], nx * sd, nz * sd, 0.22, 0.65);
        p = at(0.86, sd * 0.05); K.box(ST, p[0], FL + 1.0, p[1], 0.1, 0.04, 0.05, ry);
      }
    };
    oakLeaf([2.12, -9.08], [1, 0]); oakLeaf([2.12, 9.08], [1, 0]); oakLeaf([0.43, 19.75], [0, 1]); oakLeaf([0.43, -19.75], [0, -1]);
  }
  yield;

  // ======================= stairs (two flights + landing, each end) =======================
  for (const sz of [1, -1]) {
    const Z = (z) => sz * z, zr = (a, b) => [Math.min(Z(a), Z(b)), Math.max(Z(a), Z(b))];
    const S = { width: 1.56, tread: 0.28, rise: 2.13, mat: 'stone', riserMat: 'stone', stringerMat: 'plaster', railMat: 'bronze' };
    K.stairs({ ...S, x: -2.05, z: Z(12.16), dir: [-1, 0], y0: FL });
    K.stairs({ ...S, x: -5.13, z: Z(10.5), dir: [1, 0], y0: 2.52 });
    const [l0, l1] = zr(9.7, 12.96);
    Hq(B('stone'), [-6.97, l0], [-5.13, l0], [-5.13, l1], [-6.97, l1], 2.52, 1);
    Vq(PL, [-5.13, l0], [-5.13, l1], FL, 2.52, [1, 0]);
    K.collide(rect(-6.97, l0, -5.13, l1), FL, 2.52, { noNav: true, surface: 'stone' });
    const [c0, c1] = zr(9.72, 11.28);
    K.collide(rect(-5.13, c0, -2.05, c1), FL, 2.52, { noNav: true, noProxy: true });
    Vq(PL, [-5.13, Z(11.28)], [-2.05, Z(11.28)], FL, 2.52, [0, sz]);
    yield;
  }
  yield;

  // ======================= classrooms =======================
  const SE = B('seat'), DS = B('desk');
  let ci = 0;
  const chair = (x, z, yaw0) => { // tablet-arm chair facing -z at yaw 0 (tablet on the right)
    const yaw = yaw0 + (((ci++ * 37) % 11) - 5) * 0.02, cs = Math.cos(yaw), sn = Math.sin(yaw), P = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
    let p = P(0, 0); K.box(SE, p[0], FL + 0.44, p[1], 0.44, 0.04, 0.42, yaw);
    p = P(0, 0.21); K.box(SE, p[0], FL + 0.7, p[1], 0.42, 0.34, 0.03, yaw);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p = P(u * 0.19, v * 0.18); K.box(ST, p[0], FL + 0.22, p[1], 0.022, 0.44, 0.022, yaw); }
    p = P(0.26, -0.1); K.box(DS, p[0], FL + 0.72, p[1], 0.24, 0.025, 0.45, yaw);
    p = P(0.26, 0.1); K.box(ST, p[0], FL + 0.585, p[1], 0.022, 0.25, 0.022, yaw);
  };
  const tdesk = (x, z, alongZ) => { // teacher desk 1.5 x 0.75, oak top, steel pedestals
    const hx = alongZ ? 0.375 : 0.75, hz = alongZ ? 0.75 : 0.375;
    bx(OK, x - hx, FL + 0.71, z - hz, x + hx, FL + 0.75, z + hz);
    if (alongZ) { bx(ST, x - 0.33, FL, z - 0.72, x + 0.33, FL + 0.71, z - 0.32); bx(ST, x - 0.33, FL, z + 0.32, x + 0.33, FL + 0.71, z + 0.72); }
    else { bx(ST, x - 0.72, FL, z - 0.33, x - 0.32, FL + 0.71, z + 0.33); bx(ST, x + 0.32, FL, z - 0.33, x + 0.72, FL + 0.71, z + 0.33); }
    K.collide(rect(x - hx, z - hz, x + hx, z + hz), FL, FL + 0.75, { surface: 'wood' });
  };
  // slate board with oak frame + chalk tray, projector screen case, clock above; on wall line c of axis ax, facing n
  const board = (ax, c, s, u0, u1) => {
    const n = ax === 'x' ? [s, 0] : [0, s], pt = (u, d) => (ax === 'x' ? [c - s * d, u] : [u, c - s * d]);
    const wb = (Bf, ua, ub, ya, yb, da, db) => { const p = pt(ua, da), q = pt(ub, db); bx(Bf, Math.min(p[0], q[0]), ya, Math.min(p[1], q[1]), Math.max(p[0], q[0]), yb, Math.max(p[1], q[1])); };
    const um = (u0 + u1) / 2, w = u1 - u0, y0 = FL + 0.85, y1 = FL + 2.05;
    let p = pt(um, -0.015); plate(B('board'), p[0], (y0 + y1) / 2, p[1], n[0], n[1], w, y1 - y0, [0, 0, w / 2.4, 1]);
    wb(OK, u0 - 0.06, u1 + 0.06, y0 - 0.06, y0, -0.03, 0); wb(OK, u0 - 0.06, u1 + 0.06, y1, y1 + 0.06, -0.03, 0);
    wb(OK, u0 - 0.06, u0, y0, y1, -0.03, 0); wb(OK, u1, u1 + 0.06, y0, y1, -0.03, 0);
    wb(OK, u0, u1, y0 - 0.04, y0, -0.09, -0.03);
    wb(ST, u0 + 0.2, u1 - 0.2, FL + 2.25, FL + 2.37, -0.12, 0);
    p = pt(um, -0.012); plate(SG, p[0], FL + 2.75, p[1], n[0], n[1], 0.32, 0.32, cell(31));
  };
  if (!dry) {
    board('z', -10.1, 1, 3.0, 7.6);
    for (let z = -7.2; z <= 1.35 + 1e-6; z += 0.95) { for (const x of [3.0, 3.8, 4.6, 6.0, 6.8, 7.6]) chair(x, z, 0); yield; }
    board('z', 10.1, -1, 3.0, 7.6);
    for (let z = 7.9; z >= 3.15 - 1e-6; z -= 0.95) { for (const x of [3.0, 3.8, 4.6, 6.0, 6.8, 7.6]) chair(x, z, Math.PI); yield; }
    for (const sz of [1, -1]) {
      board('x', -4.76, 1, sz > 0 ? 20.6 : -24.9, sz > 0 ? 24.9 : -20.6);
      for (let x = -3.0; x <= 3.65 + 1e-6; x += 0.95) { for (const z of [21.1, 21.9, 22.7, 23.9, 24.7]) chair(x, sz * z, Math.PI / 2); yield; }
    }
  }
  tdesk(5.3, -8.9, false); tdesk(5.3, 8.9, false); tdesk(-4.0, 22.7, true); tdesk(-4.0, -22.7, true);
  yield;

  // ======================= corridor furniture, signs =======================
  if (!dry) {
    const cork = (ax, c, s, um, half) => { // 1.6 x 0.8 cork board, oak frame
      const n = ax === 'x' ? [s, 0] : [0, s], pt = (u, d) => (ax === 'x' ? [c - s * d, u] : [u, c - s * d]);
      const wb = (ua, ub, ya, yb) => { const p = pt(ua, -0.03), q = pt(ub, 0); bx(OK, Math.min(p[0], q[0]), ya, Math.min(p[1], q[1]), Math.max(p[0], q[0]), yb, Math.max(p[1], q[1])); };
      const p = pt(um, -0.012); plate(SG, p[0], FL + 1.5, p[1], n[0], n[1], 1.6, 0.8, half ? [0.5, 0, 1, 0.5] : [0, 0, 0.5, 0.5]);
      wb(um - 0.84, um + 0.84, FL + 1.06, FL + 1.1); wb(um - 0.84, um + 0.84, FL + 1.9, FL + 1.94); wb(um - 0.84, um - 0.8, FL + 1.1, FL + 1.9); wb(um + 0.8, um + 0.84, FL + 1.1, FL + 1.9);
    };
    cork('x', -1.9, 1, 0, 0); cork('x', 1.9, -1, -3.0, 1); cork('x', 1.9, -1, 4.0, 0);
    for (const sz of [1, -1]) { // EXIT signs over the screen doors, both faces
      for (const sd of [-1, 1]) plate(B('exit'), 6.4 + sd * 0.016, CL - 0.35, sz * 14.05, sd, 0, 0.6, 0.25);
      bx(ST, 6.38, CL - 0.49, sz * 14.05 - 0.31, 6.42, CL - 0.21, sz * 14.05 + 0.31);
    }
  }
  bx(OK, -9.3, FL + 0.42, 15.85, -7.7, FL + 0.46, 16.25); bx(ST, -9.2, FL, 15.9, -9.1, FL + 0.42, 16.2); bx(ST, -7.9, FL, 15.9, -7.8, FL + 0.42, 16.2);
  K.collide(rect(-9.3, 15.85, -7.7, 16.25), FL, FL + 0.46, { surface: 'wood' });
  for (const [x0, x1] of [[-9.65, -8.75], [-8.65, -7.75]]) { // vending machines (north cross corridor)
    bx(DKm, x0, FL, -16.34, x1, FL + 1.83, -15.6);
    plate(B('vend'), (x0 + x1) / 2, FL + 1.15, -15.595, 0, 1, x1 - x0 - 0.12, 1.2);
    K.collide(rect(x0, -16.34, x1, -15.56), FL, FL + 1.83, { surface: 'metal' });
  }
  bx(ST, 1.55, FL + 0.78, 5.25, 1.9, FL + 0.98, 5.75); bx(ST, 1.7, FL + 0.2, 5.38, 1.9, FL + 0.78, 5.62); // drinking fountain
  K.collide(rect(1.55, 5.25, 1.9, 5.75), FL, FL + 0.98, { surface: 'metal' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.column(sx * 1.8, sz * 16.36, { size: 0.36, square: true, y0: FL, y1: CL, mat: 'plaster' });
  yield;

  // ======================= fixtures + fake light pools =======================
  if (!dry) {
    const FX = { w: 0.16, mat: 'light', housingMat: 'steel' };
    const strip = (x, z, y, alongX = false) => K.fixtureStrip(alongX ? [x - 0.6, z] : [x, z - 0.6], alongX ? [x + 0.6, z] : [x, z + 0.6], y - 0.06, FX);
    for (let z = -12; z <= 12 + 1e-6; z += 3) { strip(0, z, CL); strip(0, z, CL2); }
    yield;
    for (const sz of [1, -1]) {
      for (const x of [-6, -3, 3]) strip(x, sz * 14.73, CL, true);
      for (const x of [-2.4, 2.4]) strip(x, sz * 17.95, CL, true);
      strip(-8.4, sz * 14, CL); strip(7.5, sz * 13.8, CL); strip(-4.5, sz * 11.3, CL2, true);
      for (const z of [21.4, 24.0]) for (const x of [-3, 0, 3]) strip(x, sz * z, CL, true);
    }
    strip(2.85, 11.6, CL);
    for (const z of [-8.5, -5.5, -2.5, 0.5]) for (const x of [3.8, 6.8]) strip(x, z, CL);
    for (const z of [4.4, 7.4]) for (const x of [3.8, 6.8]) strip(x, z, CL);
    yield;
    const P1 = { y: FL + 0.012, color: 0xfff0dc, intensity: 0.14 }, P2 = { ...P1, y: F2 + 0.012 };
    for (let z = -12; z <= 12 + 1e-6; z += 3) { K.lightPool(0, z, 1.8, P1); K.lightPool(0, z, 1.8, P2); }
    for (const sz of [1, -1]) {
      for (const x of [-6, -3, 3]) K.lightPool(x, sz * 14.73, 1.9, P1);
      for (const x of [-2.4, 2.4]) K.lightPool(x, sz * 17.95, 2.0, P1);
      K.lightPool(-8.4, sz * 14, 1.6, P1); K.lightPool(7.5, sz * 13.8, 1.5, P1); K.lightPool(-6.05, sz * 11.3, 1.2, { ...P1, y: 2.532 });
      for (const z of [21.4, 24.0]) for (const x of [-3, 0, 3]) K.lightPool(x, sz * z, 1.9, P1);
    }
    K.lightPool(2.85, 11.6, 1.2, P1);
    for (const z of [-8.5, -5.5, -2.5, 0.5, 4.4, 7.4]) for (const x of [3.8, 6.8]) K.lightPool(x, z, 1.9, P1);
  }
  yield;

  // ======================= lights (8, warm white) + nav + containment =======================
  if (dry) {
    const W = 0xfff0dc;
    K.light(0, 3.7, 0, { intensity: 14, distance: 16, color: W });
    for (const sz of [1, -1]) { K.light(0, 3.7, sz * 15, { intensity: 12, distance: 14, color: W }); K.light(0, 3.7, sz * 22.7, { intensity: 12, distance: 12, color: W }); }
    K.light(5.3, 3.6, -4, { intensity: 12, distance: 12, color: W }); K.light(5.3, 3.6, 6.4, { intensity: 11, distance: 11, color: W });
    K.light(0, 8.0, 0, { intensity: 12, distance: 16, color: W });
    const nw = (ax, az, bx2, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx2, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
    for (const sz of [1, -1]) {
      nw(11, sz * 12.69, 7.4, sz * 12.69, 1.4); nw(7.4, sz * 12.69, 6.4, sz * 14.05, 1.0); nw(6.4, sz * 14.05, 0, sz * 14.7, 1.2);
      nw(-8.4, sz * 14.7, 6.3, sz * 14.7, 1.4); nw(0, sz * 14.7, 0, sz * 23, 0.9); nw(0, sz * 12.16, -2.5, sz * 12.16, 1.0);
      K.navDisc(0, sz * 22.7, 3);
    }
    nw(0, -14.7, 0, 14.7, 1.6); nw(0, -8.6, 5, -8.6, 0.9); nw(0, 8.6, 5, 8.6, 0.9);
    K.navDisc(5.3, -4, 3); K.navDisc(5.3, 6.4, 2.5);
    for (const r of ROOMS) if (!r.ext) K.interior({ x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 }, r.y0 - 0.4, r.y1 + 0.1);
  }
}
