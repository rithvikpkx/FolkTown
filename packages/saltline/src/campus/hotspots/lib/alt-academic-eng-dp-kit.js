// alt/academic-eng: Discovery Park / west research area building kit (coverage pass). Lives in lib/ so the hotspot glob skips it.
// One spec per OSM footprint (rings in ../data/alt-academic-eng-dp.json, CCW in (x,z), simplified from the zone colliders):
//   { id, top?, ph?, storey, ground?, wall, win, faces?(e) -> face style, doors?, piers?, pent?, rtu?, stacks?, roof?, extra?(ctx) }
// A face style is { strata: [{ y1, wall, win }], zones: [{ p: [[x,z],[x,z]], ...style }] }; or the short form { wall, win, gwall?, gwin? }
// (gwall/gwin: ground floor). Window types: punched { bay, w, h, sill, cols }, ribbon { h, sill, m }, curtain { bay, tint }, none.
// Every building is built in its own g5 kit (shared materials), then merged per material into spatial clusters with one near/far
// pump each (see dpModule); terrainAware: each sits on the median terrain under its footprint, walls skirt down to the lowest ground. Solids = the footprint ring from below grade to the parapet.
import { BoxGeometry, BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry } from 'three';
import { std, rng, inPoly } from './common.js';
import { kit, pbr, farTex, FORCE_FAR } from './g5-farwest-kit.js';
import { seamPanelTex, shingleTex, corrugTex, textTex } from './alt-academic-eng-west-kit.js';
import { terrainOf, drapePoly, drapeRibbon } from './alt-dorms-north-kit.js';
import DATA from '../data/alt-academic-eng-dp.json';

export { DATA };
export const area = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const [x0, z0] = r[i], [x1, z1] = r[(i + 1) % r.length]; s += x0 * z1 - x1 * z0; } return s / 2; };
export const ccw = (r) => (area(r) > 0 ? r : [...r].reverse());
export const cw = (r) => (area(r) < 0 ? r : [...r].reverse());

// nearest edge of a CCW ring to p: n = outward normal, e = along, t = 0..1 along the edge
export function nearestEdge(ring, [x, z]) {
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.5) continue;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (L * L))), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (!best || d < best.d) best = { i, d, a, b, L, t, n: [dz / L, -dx / L], e: [dx / L, dz / L] };
  }
  return best;
}
// concrete pad in front of a door (world xz)
export function padPoly(ring, door) {
  const ne = nearestEdge(ring, door.at), pw = door.pw ?? Math.max((door.w ?? 3.6) / 2 + 1.6, 3), pd = door.pd ?? 5;
  const c = [ne.a[0] + ne.e[0] * ne.t * ne.L, ne.a[1] + ne.e[1] * ne.t * ne.L], P = (s, o) => [c[0] + ne.e[0] * s + ne.n[0] * o, c[1] + ne.e[1] * s + ne.n[1] * o];
  return [P(-pw, -0.3), P(pw, -0.3), P(pw, pd), P(-pw, pd)];
}
const bboxOf = (pts) => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } return [x0, z0, x1, z1]; };
// static lod for a module of specs
export function dpLod(specs) {
  const pts = specs.flatMap((s) => DATA[s.id].ring), [x0, z0, x1, z1] = bboxOf(pts), centre = [(x0 + x1) / 2, (z0 + z1) / 2];
  const radius = Math.max(...pts.map(([x, z]) => Math.hypot(x - centre[0], z - centre[1]))) + 8;
  const clear = specs.flatMap((s) => [...(s.doors || []).map((d) => padPoly(ccw(DATA[s.id].ring), d)), ...(s.aprons || [])]);
  return { defer: true, centre, radius, replaces: [...new Set(specs.map((s) => s.id))], clear };
}

// ---------------------------------------------------------------- materials (shared by every dp module)
let MATS = null;
export const UV = { brick: [1 / 1.9, 1 / 0.95], brickD: [1 / 1.9, 1 / 0.95], brickO: [1 / 1.9, 1 / 0.95], buff: [1 / 1.9, 1 / 0.95], silver: [1 / 4.8, 1 / 4.8], wpanel: [1 / 4.8, 1 / 4.8], dpanel: [1 / 4.8, 1 / 4.8], corr: [1 / 4, 1 / 4], precast: [0.25, 0.25], stone: [0.25, 0.25], white: [1, 1], frame: [1, 1], red: [1, 1], ohd: [1, 1] };
const FARC = { brick: '#8c4838', brickD: '#6c3c30', brickO: '#9a5038', buff: '#bdb09a', silver: '#a6abb0', wpanel: '#cfd0cc', dpanel: '#5e6266', corr: '#a3a8ad', precast: '#cbc2ad', stone: '#cbbfa4', white: '#d6d6d0', frame: '#3a3e42' };
export function dpMats() {
  if (MATS) return MATS;
  const sp = (key, base, o = {}) => { const t = seamPanelTex({ key, base, tile: 4.8, pw: o.pw ?? 1.2, ph: o.ph ?? 0.6, px: 512, seed: o.seed ?? 5 }); return std({ map: t.map, normalMap: t.normal, roughness: o.rough ?? 0.45, metalness: o.metal ?? 0.45 }); };
  const cg = corrugTex({ key: 'dpc', base: [176, 180, 184], tile: 4, period: 0.2, horiz: false });
  MATS = {
    brick: pbr('bricks085', { color: 0xd49a88, ns: 0.9 }), // Discovery Park red brick
    brickD: pbr('bricks085', { color: 0xa47060, ns: 0.9 }), // darker brown-red (1960s labs)
    brickO: pbr('bricks085', { color: 0xe6a688, ns: 0.9 }), // orange-red (Herrick 1930s)
    buff: pbr('bricks085', { color: 0xe2dcd2, ns: 0.8 }), // desaturated: the red base texture read orange under 0xf4dcc0
    silver: sp('dps', [182, 186, 190], { pw: 1.2, ph: 0.6 }), // aluminium rainscreen
    wpanel: sp('dpw', [228, 228, 224], { pw: 1.6, ph: 1.2, metal: 0.2, rough: 0.5, seed: 9 }), // white composite panel
    dpanel: sp('dpd', [92, 96, 100], { pw: 1.2, ph: 0.6, seed: 11 }), // dark grey metal panel
    corr: std({ map: cg.map, normalMap: cg.normal, roughness: 0.5, metalness: 0.5 }),
    shingle: std({ map: shingleTex({ base: [112, 54, 44], seed: 21 }), roughness: 0.85 }), // red-brown asphalt shingle
    shingleG: std({ map: shingleTex({ base: [70, 68, 66], seed: 23 }), roughness: 0.85 }),
    tile: std({ map: shingleTex({ base: [158, 74, 46], seed: 25 }), roughness: 0.8 }), // red clay tile (reads as tile at range)
    metalG: sp('dpg', [92, 124, 104], { pw: 0.5, ph: 4.8, metal: 0.35, rough: 0.5, seed: 13 }), // green standing-seam roof
    gold: std({ color: 0xf2b415, roughness: 0.45, metalness: 0.2 }), // McDonald's arch / band yellow
    red: std({ color: 0x8e2c26, roughness: 0.5, metalness: 0.3 }), // painted metal fascia (fire station)
    ohd: std({ color: 0xe6e6e2, roughness: 0.6, metalness: 0.2 }), // overhead / roll-up doors
    signW: null,
  };
  return MATS;
}
// letters on a transparent quad (sign) — returns the material, aspect
// (cached by text + style: identical signs share one material, so merged clusters draw them in one call)
const SIGNS = new Map();
export function signMat(text, o = {}) {
  const font = o.font ?? 'bold 110px Helvetica, Arial, sans-serif', color = o.color ?? '#f2f0ea', spacing = o.spacing ?? 4, key = [text, font, color, spacing].join('|');
  if (!SIGNS.has(key)) { const { t, aspect } = textTex(text, { font, color, h: 150, pad: 10, spacing }); SIGNS.set(key, { m: std({ map: t, transparent: true, alphaTest: 0.4, roughness: 0.5, metalness: 0.3 }), aspect }); }
  return SIGNS.get(key);
}
// far-LOD façade material, cached by its farTex parameters (farTex is deterministic in them)
const FARW = new Map();
const farMat = (o) => { const key = JSON.stringify(o); if (!FARW.has(key)) FARW.set(key, std({ map: farTex(o), roughness: 0.9 })); return FARW.get(key); };

// polygon with holes as a flat cap (Shape), y up
export function fillHoles(buf, ring, holes, y, s = 0.5) {
  const sh = new Shape(ring.map(([x, z]) => ({ x, y: -z })));
  for (const h of holes) sh.holes.push(new Shape(h.map(([x, z]) => ({ x, y: -z }))));
  const g = new ShapeGeometry(sh), p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [ix[i], ix[i + 1], ix[i + 2]].map((k) => [p.getX(k), y, -p.getY(k)]);
    buf.tri(v[0], v[2], v[1], [v[0][0] * s, v[0][2] * s], [v[2][0] * s, v[2][2] * s], [v[1][0] * s, v[1][2] * s]);
  }
  g.dispose();
}

// round glass drum (rotunda / roof lantern) from y0 to y1 at (x,z), radius r: curtain facets, white cap band, membrane roof
export function glassDrum({ K, B, F }, x, z, r, y0, y1, o = {}) {
  const n = o.n ?? 16, ring = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; ring.push([x + Math.cos(a) * r, z - Math.sin(a) * r]); }
  const pr = ccw(ring), band = o.band ?? 0.7;
  for (const f of K.ringFaces(pr)) K.curtain(f, 0, y0, f.L, y1 - band, { dep: 0, bay: f.L, rows: o.rows ?? [], tint: o.tint ?? [0.19, 0.29, 0.29], mbuf: B.white, md: 0.08, mw: 0.06 });
  K.prism(B[o.wall ?? 'white'], pr, y1 - band, y1, 1, 1, { topBuf: B.membrane }); K.prism(F.white, pr, y0, y1, 1, 1, { topBuf: F.membrane });
  return pr;
}

// hipped roof over any ring: slopes from the eave (overhang ov) up to the ring offset inward by d, flat cap over that
// (reads as a hip roof from the ground on houses; d is clamped by the caller to well under half the narrowest width)
export function hipRoof({ K, B, F, ring }, eave, rise, d, o = {}) {
  // shrink the inset until no inner edge flips (narrow wings of L/T plans would otherwise invert the slope)
  const flips = (r) => r.some((p, i) => { const j = (i + 1) % ring.length, q = r[j]; return (q[0] - p[0]) * (ring[j][0] - ring[i][0]) + (q[1] - p[1]) * (ring[j][1] - ring[i][1]) <= 0.01; });
  let inn = K.offsetRing(ring, d); const d0 = d;
  for (let n = 0; n < 8 && flips(inn); n++) { d *= 0.7; inn = K.offsetRing(ring, d); }
  rise *= d / d0;
  const m = o.mat ?? 'shingle', ov = o.ov ?? 0.5, out = K.offsetRing(ring, -ov), y1 = eave + rise, y0 = eave - ov * (rise / d);
  for (const buf of [B[m], F[m]]) {
    for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; buf.q([inn[i][0], y1, inn[i][1]], [inn[j][0], y1, inn[j][1]], [out[j][0], y0, out[j][1]], [out[i][0], y0, out[i][1]], 0.5, 0.5); }
    if (!o.cap) fillHoles(buf, inn, [], y1);
  }
  if (o.cap) { fillHoles(B[o.cap], inn, [], y1); fillHoles(F[o.cap], inn, [], y1); } // mansard ring around a flat membrane top
  for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; B[o.soffit ?? 'white'].q([out[i][0], y0, out[i][1]], [out[j][0], y0, out[j][1]], [ring[j][0], y0, ring[j][1]], [ring[i][0], y0, ring[i][1]], 1, 1); }
}

// gabled roof over a 4-point ring (o.ring overrides the spec ring): ridge along the long axis, slopes in o.mat, gable
// triangles in o.gmat (the wall material). Any other ring falls back to hipRoof.
export function gableRoof(c, eave, rise, o = {}) {
  const { K, B, F } = c, r0 = ccw(o.ring ?? c.ring);
  if (r0.length !== 4) return hipRoof(c, eave, rise, 3, o);
  const len = (r, i) => Math.hypot(r[(i + 1) % 4][0] - r[i][0], r[(i + 1) % 4][1] - r[i][1]);
  const s = len(r0, 0) + len(r0, 2) < len(r0, 1) + len(r0, 3) ? 0 : 1, q = [0, 1, 2, 3].map((k) => r0[(k + s) % 4]); // q0q1, q2q3 short
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], A = mid(q[0], q[1]), C = mid(q[2], q[3]);
  const al = Math.hypot(C[0] - A[0], C[1] - A[1]), u = [(C[0] - A[0]) / al, (C[1] - A[1]) / al], w = (len(q, 0) + len(q, 2)) / 4;
  const ov = o.ov ?? 0.5, m = o.mat ?? 'shingle', g = o.gmat ?? 'white', out = K.offsetRing(q, -ov), y1 = eave + rise, y0 = eave - ov * (rise / w);
  const A2 = [A[0] - u[0] * ov, y1, A[1] - u[1] * ov], C2 = [C[0] + u[0] * ov, y1, C[1] + u[1] * ov], P = (p, y) => [p[0], y, p[1]];
  const [gu, gv] = UV[g] ?? [0.5, 0.5];
  for (const buf of [B[m], F[m]]) { buf.q(A2, C2, P(out[2], y0), P(out[1], y0), 0.5, 0.5); buf.q(C2, A2, P(out[0], y0), P(out[3], y0), 0.5, 0.5); }
  for (const buf of [B[g], F[g]]) { buf.q(P(A, y1), P(A, y1), P(q[1], eave), P(q[0], eave), gu, gv); buf.q(P(C, y1), P(C, y1), P(q[3], eave), P(q[2], eave), gu, gv); }
  B[o.soffit ?? 'white'].q(P(out[1], y0), P(out[2], y0), P(q[2], y0), P(q[1], y0), 1, 1); B[o.soffit ?? 'white'].q(P(out[3], y0), P(out[0], y0), P(q[0], y0), P(q[3], y0), 1, 1);
}

// ---------------------------------------------------------------- cheap archetypes for the coverage lists
// front edge of a ring: nearest to o.front [x,z], else the longest; w = depth behind it
function frontOf(ring, front) {
  let best = null;
  if (front) { const ne = nearestEdge(ring, front); best = { i: ne.i, a: ne.a, b: ne.b, L: ne.L }; }
  else for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!best || L > best.L) best = { i, a, b, L }; }
  const e = [(best.b[0] - best.a[0]) / best.L, (best.b[1] - best.a[1]) / best.L], n = [e[1], -e[0]]; let w = 0;
  for (const p of ring) w = Math.max(w, Math.abs((p[0] - best.a[0]) * e[1] - (p[1] - best.a[1]) * e[0]));
  return { ...best, e, n, w, mid: [(best.a[0] + best.b[0]) / 2, (best.a[1] + best.b[1]) / 2] };
}
// the edge most anti-parallel to f (the back of a bar), if it is long enough
function backOf(ring, f) {
  let best = null;
  for (let i = 0; i < ring.length; i++) { if (i === f.i) continue; const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); const dot = ((b[0] - a[0]) * f.e[0] + (b[1] - a[1]) * f.e[1]) / L; if (dot < -0.9 && L > f.L * 0.5 && (!best || L > best.L)) best = { a, b, L, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; }
  return best;
}
const APT_UP = ['wpanel', 'buff', 'silver', 'wpanel', 'buff'], APT_GR = ['brick', 'brickD', 'brickO', 'brickD', 'brick'];
// garden apartment block: brick ground floor, siding above, shingle hip (or flat with o.flat), entries mid-front and mid-back
// o: { levels, top, roof, flat, wall, up, front, sign }
export function gardenApt(id, k, o = {}) {
  const d = DATA[id], ring = ccw(d.ring), f = frontOf(ring, o.front), bk = backOf(ring, f), lidar = d.hsrc === 'lidar';
  const inset = Math.min(f.w * 0.3, 6), rise = o.flat ? 0 : Math.min(3.6, Math.max(1.8, inset * 0.55));
  const lv = o.levels ?? (lidar ? Math.max(2, Math.min(5, Math.round((d.top - rise - 0.6) / 3.0))) : 3), st = 3.0, eave = o.top ?? lv * st + 0.5;
  const gr = o.wall ?? APT_GR[k % APT_GR.length], up = o.up ?? APT_UP[k % APT_UP.length];
  const W = { t: 'punched', bay: 3.4, w: 1.4, h: 1.45, sill: 0.9, cols: 2, reveal: 'white', frame: 'white', sillBuf: 'precast' };
  const door = (p, walk) => ({ at: p, w: 1.8, h: 2.5, cmat: 'white', cd: 1.8, cw: 4.2, posts: true, pmat: 'white', pr: 0.12, ...(walk ? { walk: [walk] } : {}) });
  const doors = [door(f.mid, [f.mid[0] + f.n[0] * 10, f.mid[1] + f.n[1] * 10])]; if (bk && bk.L > 14) doors.push(door(bk.mid));
  return {
    id, top: eave, ph: o.flat ? 0.6 : 0, storey: st, ground: st, wall: up, roof: o.flat ? undefined : { t: 'none' }, tint: [0.14, 0.17, 0.2], seed: k * 17 + 5,
    win: W, faces: () => ({ strata: [{ y1: st, wall: gr, win: W }, { wall: up, win: W }] }), doors,
    plinth: { mat: 'precast', h: 0.4 }, cornice: { mat: 'white', h: 0.3, o: 0.08 }, ...(o.flat ? { rtu: 3 } : {}),
    ...(o.sign ? { signs: [{ text: o.sign, at: f.mid, y: st + 0.4, h: 0.45, o: 0.05 }] } : {}),
    ...(o.flat ? {} : { extra: (c) => hipRoof(c, c.top, rise, inset, { mat: o.roof ?? (k % 3 === 0 ? 'shingle' : 'shingleG'), ov: 0.5 }) }),
  };
}
const COM_W = ['brick', 'buff', 'dpanel', 'brickD', 'wpanel', 'silver'];
// small commercial / office / civic box: flat roof, storefront glass on the front ground floor (o.store !== false), punched
// windows elsewhere; o: { top, wall, front, store, sign, signColor, roll (bool: roll-up door at the back), hip (roof mat) }
export function smallCom(id, k, o = {}) {
  const d = DATA[id], ring = ccw(d.ring), f = frontOf(ring, o.front), lidar = d.hsrc === 'lidar';
  const top = o.top ?? (lidar ? Math.max(3.8, Math.min(12, d.top - 0.6)) : 4.8), wall = o.wall ?? COM_W[k % COM_W.length];
  const PW = { t: 'punched', bay: 3.6, w: 1.6, h: 1.5, sill: 1.0, reveal: 'precast' }, NONE = { t: 'none' };
  const STORE = { t: 'ribbon', h: 2.3, sill: 0.5, m: 1.2, mull: 2.2 }, g = Math.min(top, 4.0);
  const front = (e) => Math.abs(e.mid[0] - f.mid[0]) + Math.abs(e.mid[1] - f.mid[1]) < 0.5;
  const doors = [{ at: f.mid, w: 2.0, h: 2.6, cmat: 'silver', cd: 1.8, cw: 4.5, walk: [[f.mid[0] + f.n[0] * 8, f.mid[1] + f.n[1] * 8]] }];
  const bk = backOf(ring, f); if (o.roll && bk) doors.push({ at: bk.mid, w: 4.0, h: 3.6, cmat: 'corr', cd: 0.5, shrubs: false });
  return {
    id, top, ph: o.hip ? 0 : 0.7, storey: top > 6 ? top / Math.round(top / 3.6) : top, ground: g, wall, tint: [0.12, 0.16, 0.2], seed: k * 19 + 7,
    win: PW, faces: (e) => (front(e) && o.store !== false ? { strata: [{ y1: g, wall, win: STORE }, { wall, win: top > 6 ? PW : NONE }] } : null),
    doors, plinth: { mat: 'precast', h: 0.3 }, cornice: o.hip ? { mat: 'white', h: 0.3, o: 0.08 } : { mat: wall === 'dpanel' ? 'silver' : 'precast', h: 0.45, o: 0.08 }, ...(o.hip ? { roof: { t: 'none' } } : { rtu: 2 }),
    ...(o.sign ? { signs: [{ text: o.sign, at: f.mid, y: g + 0.3, h: 0.55, o: 0.06, ...(o.signColor ? { color: o.signColor } : {}) }] } : {}),
    ...(o.hip ? { extra: (c) => hipRoof(c, c.top, Math.min(3, f.w * 0.15), Math.min(f.w * 0.3, 5), { mat: o.hip, ov: 0.6 }) } : {}),
  };
}

// parametric brick house / fraternity (Tower Acres, south-west rows): front = longest edge (or o.front = [x,z] near the street
// face), punched white-trim windows, hipped roof over the whole ring (hipRoof), white-columned porch with a walk out front.
// o: { wall, roof (material key), walls (palette by k), top, rise, porch: false }
const HOUSE_WALLS = ['brick', 'brickD', 'brickO', 'brick', 'brickD', 'buff'];
export function dpHouse(id, k, o = {}) {
  const d = DATA[id], ring = ccw(d.ring);
  let best = null;
  if (o.front) { const ne = nearestEdge(ring, o.front); best = { i: ne.i, a: ne.a, b: ne.b, L: ne.L }; }
  else for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!best || L > best.L) best = { i, a, b, L }; }
  const e = [(best.b[0] - best.a[0]) / best.L, (best.b[1] - best.a[1]) / best.L]; let w = 0;
  for (const p of ring) w = Math.max(w, Math.abs((p[0] - best.a[0]) * e[1] - (p[1] - best.a[1]) * e[0]));
  const lidar = d.hsrc === 'lidar' || d.hsrc === 'cover', T = o.top ?? d.top;
  const rise = o.rise ?? (lidar ? Math.min(4.5, Math.max(2.6, w * 0.22)) : 2.8);
  const eave = lidar || o.top ? Math.max(6.2, T - rise) : 6.4, storey = eave / Math.max(2, Math.round(eave / 3.2));
  const inset = Math.min(w * 0.3, 5.5, rise / 0.45);
  const mid = [(best.a[0] + best.b[0]) / 2, (best.a[1] + best.b[1]) / 2], wall = o.wall ?? HOUSE_WALLS[k % HOUSE_WALLS.length];
  const doors = o.porch === false ? [{ at: mid, w: 1.8, h: 2.5, cmat: 'white', cd: 1.4 }] : [{ at: mid, w: 2.0, h: 2.6, cmat: 'white', cd: 2.8, cw: 6.5, posts: true, pr: 0.2, pmat: 'white', pd: 6, walk: [[mid[0] + (best.b[1] - best.a[1]) / best.L * 14, mid[1] - (best.b[0] - best.a[0]) / best.L * 14]] }];
  return {
    id, top: eave, ph: 0, storey, ground: storey, wall, roof: { t: 'none' }, tint: [0.15, 0.17, 0.2], seed: k * 13 + 3,
    win: { t: 'punched', bay: 3.0, w: 1.2, h: Math.min(1.7, storey - 1.3), sill: 0.9, cols: 2, reveal: 'white', frame: 'white', sillBuf: 'precast' },
    doors, plinth: { mat: 'precast', h: 0.5 }, cornice: { mat: 'white', h: 0.3, o: 0.08 },
    extra: (c) => hipRoof(c, c.top, rise, inset, { mat: o.roof ?? (k % 3 === 1 ? 'shingleG' : 'shingle') }),
  };
}

// ---------------------------------------------------------------- one building
function building(G, T, shared, spec, merge = false) {
  const d = DATA[spec.id], ring = ccw(spec.ring ?? d.ring), holes = (spec.holes ?? d.holes ?? []).map(cw), top = spec.top ?? d.top, ph = spec.ph ?? 0.9;
  const K = kit(spec.id, shared), { B, F } = K, R = rng((spec.seed ?? 7) + spec.id.length * 131);
  const hAt = T.h, base = spec.baseY ?? T.pct(ring, 0.5), yb = Math.min(-1.5, T.min(ring) - base - 0.4), wallTop = top + ph;
  const st = spec.storey ?? 4.2, g0 = spec.ground ?? st, floors = [];
  for (let y = 0; y < top - 2.6; y = y === 0 ? g0 : y + st) floors.push(y);
  const fTop = (k) => (k + 1 < floors.length ? floors[k + 1] : top);
  const W0 = spec.win ?? { t: 'punched' };
  const fw = W0.w ?? 1.6, fh = W0.h ?? 2.0;
  K.M.farW = farMat({ wall: FARC[spec.wall] ?? '#8c4838', win: '#2a3238', frame: '#c4c4be', bay: W0.bay ?? 3.2, storey: st, ww: W0.t === 'none' ? 0 : W0.t === 'ribbon' ? (W0.bay ?? 3.2) * 0.9 : fw, wh: W0.t === 'ribbon' ? W0.h ?? 1.6 : fh, sill: W0.sill ?? 0.9, seed: spec.id.length });
  const doors = (spec.doors || []).map((dd) => ({ w: 3.6, h: 3.1, ...dd, ne: nearestEdge(ring, dd.at) }));
  const solids = [{ poly: ring, baseY: base + yb, topY: base + wallTop, surface: spec.wall?.startsWith('brick') ? 'brick' : 'metal' }];
  const tint = spec.tint ?? [0.2, 0.27, 0.3];

  // style resolution: face style -> strata list [{ y0, y1, wall, win }]
  const strataOf = (sty) => {
    if (sty.strata) { let y = yb; return sty.strata.map((s) => { const o = { y0: y, y1: s.y1 ?? wallTop, wall: s.wall ?? spec.wall, win: s.win ?? W0 }; y = o.y1; return o; }); }
    const wall = sty.wall ?? spec.wall, win = sty.win ?? W0;
    if (sty.gwall || sty.gwin) return [{ y0: yb, y1: g0, wall: sty.gwall ?? wall, win: sty.gwin ?? win }, { y0: g0, y1: wallTop, wall, win }];
    return [{ y0: yb, y1: wallTop, wall, win }];
  };
  // draw one face section [s0, s1] of face f (face edge index ei) with a style
  const section = (f, s0, s1, sty, ei) => {
    const dz = doors.filter((dd) => dd.ne.i === ei).map((dd) => { const s = f.at(dd.ne.a[0] + dd.ne.e[0] * dd.ne.t * dd.ne.L, dd.ne.a[1] + dd.ne.e[1] * dd.ne.t * dd.ne.L); return { s, ...dd }; }).filter((dd) => dd.s > s0 - 0.5 && dd.s < s1 + 0.5);
    for (const S of strataOf(sty)) {
      const [su, sv] = UV[S.wall] ?? [0.5, 0.5], wb = B[S.wall], win = S.win, L = s1 - s0, holes = [];
      if (win.t === 'curtain') {
        const y0 = Math.max(0, S.y0), y1 = Math.min(top - 0.2, S.y1);
        if (y1 > y0 + 1) { holes.push([s0 + 0.15, y0, s1 - 0.15, y1]); K.curtain(f, s0 + 0.15, y0, s1 - 0.15, y1, { bay: win.bay ?? 1.6, dep: 0.15, rows: floors.filter((y) => y > y0 + 0.5 && y < y1 - 0.5), tint: win.tint ?? tint, mbuf: B[win.mbuf ?? 'white'], md: 0.14, mw: 0.07 }); }
      } else if (win.t !== 'none') {
        floors.forEach((fy, k) => {
          if (fy < S.y0 - 0.01 || fy >= S.y1 - 1) return;
          const sill = win.sill ?? 0.9, wy0 = fy + sill, wy1 = Math.min(fy + sill + (win.h ?? fh), fTop(k) - 0.35); if (wy1 < wy0 + 0.6) return;
          const free = (a, b) => !dz.some((dd) => b > dd.s - dd.w / 2 - 0.5 && a < dd.s + dd.w / 2 + 0.5) || fy > 0.5;
          if (win.t === 'ribbon') {
            const m = win.m ?? 0.8; if (L < 2 * m + 1.5) return;
            // split around doors on the ground floor
            let cuts = [[s0 + m, s1 - m]];
            if (fy < 0.5) for (const dd of dz) cuts = cuts.flatMap(([a, b]) => { const c0 = dd.s - dd.w / 2 - 0.6, c1 = dd.s + dd.w / 2 + 0.6; if (c1 <= a || c0 >= b) return [[a, b]]; return [[a, c0], [c1, b]].filter(([p, q]) => q - p > 1.2); });
            for (const [a, b] of cuts) { holes.push([a, wy0, b, wy1]); K.win(f, a, wy0, b, wy1, { dep: 0.15, cols: Math.max(1, Math.round((b - a) / (win.mull ?? 1.5))), reveal: B[win.reveal ?? 'frame'], frame: B[win.frame ?? 'frame'], fw: 0.06, flatFrame: true, tint: win.tint ?? tint, blinds: 0.3 }); }
          } else {
            const bay = win.bay ?? 3.2, w = win.w ?? fw, n = Math.floor((L - 0.6) / bay); if (n < 1 || L < w + 1) return;
            const m = (L - n * bay) / 2;
            for (let i = 0; i < n; i++) {
              const c = s0 + m + bay * (i + 0.5), a = c - w / 2, b = c + w / 2; if (!free(a, b)) continue;
              holes.push([a, wy0, b, wy1]);
              K.win(f, a, wy0, b, wy1, { dep: win.dep ?? 0.18, cols: win.cols ?? 1, rows: typeof win.rows === 'number' ? Array.from({ length: win.rows - 1 }, (_, k) => wy0 + ((wy1 - wy0) * (k + 1)) / win.rows) : win.rows, reveal: B[win.reveal ?? (S.wall.startsWith('brick') ? 'precast' : S.wall)], frame: B[win.frame ?? 'frame'], fw: 0.06, flatFrame: true, tint: win.tint ?? tint, blinds: 0.4, sill: win.sillBuf ? { buf: B[win.sillBuf], h: 0.12, o: 0.06 } : undefined });
            }
          }
        });
      }
      // doors in this stratum (ground floor)
      if (S.y0 < 0.5) for (const dd of dz) {
        const a = dd.s - dd.w / 2, b = dd.s + dd.w / 2;
        if (win.t !== 'curtain' || S.y1 < dd.h) holes.push([a, 0, b, dd.h]);
        K.curtain(f, a, 0, b, dd.h, { bay: dd.w / 2, dep: win.t === 'curtain' && S.y1 >= dd.h ? 0.06 : 0.25, rows: [dd.h - 0.7], tint: [0.12, 0.15, 0.17], mbuf: B[dd.frame ?? 'frame'], md: 0.1, mw: 0.09, blinds: 0 });
        if (dd.canopy !== false) {
          const cd = dd.cd ?? 2.4, cw2 = (dd.cw ?? dd.w + 2) / 2, cy = dd.h + 0.25, cb = B[dd.cmat ?? 'white'];
          K.blk(cb, f, dd.s - cw2, cy, dd.s + cw2, cy + (dd.ct ?? 0.4), 0, cd);
          if (dd.posts) for (const u of [-cw2 + 0.25, cw2 - 0.25]) { const p = f.P(dd.s + u, 0, cd - 0.3); K.cyl(B[dd.pmat ?? 'white'], p[0], p[2], dd.pr ?? 0.18, 0, cy, 10); }
        }
      }
      K.wall(wb, f, s0, S.y0, s1, S.y1, holes, su, sv);
    }
  };
  // faces
  const outer = ring.map((a, i) => ({ a, b: ring[(i + 1) % ring.length], i, hole: false }));
  const inner = holes.flatMap((h) => h.map((a, i) => ({ a, b: h[(i + 1) % h.length], i: -1, hole: true })));
  for (const E of [...outer, ...inner]) {
    const L = Math.hypot(E.b[0] - E.a[0], E.b[1] - E.a[1]); if (L < 0.05) continue;
    const n = [(E.b[1] - E.a[1]) / L, -(E.b[0] - E.a[0]) / L], f = K.face(E.a, E.b, n);
    const mid = [(E.a[0] + E.b[0]) / 2, (E.a[1] + E.b[1]) / 2], e = { i: E.i, L, mid, n, hole: E.hole, f };
    const sty = (spec.faces && spec.faces(e)) || {};
    const zones = (sty.zones || []).map((z) => { const s = z.p.map(([x, zz]) => Math.max(0, Math.min(L, f.at(x, zz)))).sort((p, q) => p - q); return { s0: s[0], s1: s[1], z }; }).filter((z) => z.s1 - z.s0 > 0.3).sort((p, q) => p.s0 - q.s0);
    let s = 0;
    for (const z of zones) { if (z.s0 > s + 0.05) section(f, s, z.s0, sty, E.i); section(f, z.s0, z.s1, { ...z.z, zones: undefined }, E.i); s = z.s1; }
    if (s < L - 0.05) section(f, s, L, sty, E.i);
    if (spec.plinth && !E.hole) { const pl = spec.plinth; let cuts = [[0, L]]; for (const dd of doors.filter((q) => q.ne.i === E.i)) { const c = f.at(dd.at[0], dd.at[1]); cuts = cuts.flatMap(([a, b]) => [[a, Math.min(b, c - dd.w / 2 - 0.1)], [Math.max(a, c + dd.w / 2 + 0.1), b]]).filter(([a, b]) => b - a > 0.2); } for (const [a, b] of cuts) K.blk(B[pl.mat ?? 'precast'], f, a, yb, b, pl.h ?? 0.6, 0, pl.o ?? 0.05, 0.25, 0.25); }
    if (spec.cornice && !E.hole) K.blk(B[spec.cornice.mat ?? 'white'], f, 0, wallTop - (spec.cornice.h ?? 0.5), L, wallTop, 0, spec.cornice.o ?? 0.12);
  }
  // roof
  const roof = spec.roof ?? { t: 'flat' };
  if (holes.length) {
    fillHoles(B.membrane, ring, holes, top + 0.02); fillHoles(F.membrane, ring, holes, wallTop);
    // parapet inner faces
    const inR = K.offsetRing(ring, 0.3); for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; K.wallQ(B.membrane, inR[i], inR[j], top, wallTop, 0.5, 0.5); B.coping.q([inR[i][0], wallTop, inR[i][1]], [inR[j][0], wallTop, inR[j][1]], [ring[j][0], wallTop, ring[j][1]], [ring[i][0], wallTop, ring[i][1]], 1, 1); }
  } else if (roof.t === 'flat') K.flatRoof(ring, top, { ph, t: 0.3 });
  else if (roof.t === 'none') { /* the extra() hook draws it */ }
  // far shell
  K.prism(F.farW, ring, yb, wallTop, 1 / (W0.bay ?? 3.2), 1 / st, { top: false });
  for (const h of holes) K.prism(F.farW, [...h].reverse(), yb, wallTop, 1 / (W0.bay ?? 3.2), 1 / st, { top: false });
  // roof plant: penthouses, rooftop units, stacks
  for (const p of spec.pent || []) {
    const pr = ccw(p.ring), h = p.h ?? 4, wk = p.wall ?? 'silver', [su, sv] = UV[wk] ?? [0.25, 0.25];
    K.prism(B[wk], pr, top, top + h, su, sv, { topBuf: B.membrane }); K.prism(F[wk], pr, top, top + h, su, sv, { topBuf: F.membrane });
    if (p.louvre) for (const f of K.ringFaces(pr, 2)) K.blk(B.dpanel, f, 0.6, top + 0.8, f.L - 0.6, top + h - 0.8, 0, 0.05);
  }
  if (spec.rtu) {
    const inn = K.offsetRing(ring, 4), n = typeof spec.rtu === 'number' ? spec.rtu : 0; let k = 0, tries = 0;
    const [x0, z0, x1, z1] = bboxOf(ring);
    while (k < n && tries++ < n * 40) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (!inPoly(x, z, inn) || holes.some((h) => inPoly(x, z, K.offsetRing(h, -3)))) continue; const w = 1.6 + R() * 2.4, dd = 1.4 + R() * 1.6, hh = 1.1 + R() * 0.9; K.obox(B.steel, x, z, spec.rtuYaw ?? 0, w / 2, dd / 2, top, top + hh); K.obox(F.steel, x, z, spec.rtuYaw ?? 0, w / 2, dd / 2, top, top + hh); k++; }
  }
  for (const [x, z, r = 0.45, h = 4] of spec.stacks || []) { K.cyl(B.steel, x, z, r, top, wallTop + h, 10); K.cyl(F.steel, x, z, r, top, wallTop + h, 6); }
  // brick piers / towers proud of the wall
  for (const p of spec.piers || []) {
    const ne = nearestEdge(ring, p.at), f = K.face(ne.a, ne.b, ne.n), s = f.at(p.at[0], p.at[1]), y1 = p.y1 ?? wallTop + 2, wk = p.wall ?? 'brick', [su, sv] = UV[wk];
    K.blk(B[wk], f, s - p.w / 2, yb, s + p.w / 2, y1, -1.0, p.o ?? 0.6, su, sv); K.blk(F[wk], f, s - p.w / 2, yb, s + p.w / 2, y1, -1.0, p.o ?? 0.6, su, sv);
    K.blk(B.coping, f, s - p.w / 2 - 0.05, y1, s + p.w / 2 + 0.05, y1 + 0.15, -1.0, (p.o ?? 0.6) + 0.05);
    if (p.sign) { const { m, aspect } = signMat(p.sign.text, p.sign); const sh = p.sign.h ?? 0.9, sw = Math.min(p.w - 0.4, sh * aspect), hgt = sw / aspect, y = p.sign.y ?? 3.5; const k2 = 'sign' + spec.id + s.toFixed(0); K.M[k2] = m; const q = (a, b2, c, dd2) => B[k2].q(a, b2, c, dd2, 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); const o = (p.o ?? 0.6) + 0.02; q(f.P(s - sw / 2, y, o), f.P(s + sw / 2, y, o), f.P(s + sw / 2, y + hgt, o), f.P(s - sw / 2, y + hgt, o)); }
  }
  for (const sg of spec.signs || []) {
    const ne = nearestEdge(ring, sg.at), f = K.face(ne.a, ne.b, ne.n), s = f.at(sg.at[0], sg.at[1]), { m, aspect } = signMat(sg.text, sg), h = sg.h ?? 0.6, w = h * aspect, k2 = 'sign' + sg.text.length + '_' + s.toFixed(0), o = sg.o ?? 0.04;
    K.M[k2] = m; B[k2].q(f.P(s - w / 2, sg.y, o), f.P(s + w / 2, sg.y, o), f.P(s + w / 2, sg.y + h, o), f.P(s - w / 2, sg.y + h, o), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  // site: door pads (+ optional walks), shrubs either side of each door
  const pads = [];
  for (const dd of doors) {
    const pp = padPoly(ring, dd); pads.push(pp); drapePoly(B.conc, pp, hAt, base, 0.05, 0.25);
    if (dd.walk) drapeRibbon(B.conc, [pp.slice(2).reduce((a, q) => [a[0] + q[0] / 2, a[1] + q[1] / 2], [0, 0]), ...dd.walk], dd.ww ?? 2.4, hAt, base, 0.045, 0.25);
    if (dd.shrubs !== false) { const ne = dd.ne, c = [ne.a[0] + ne.e[0] * ne.t * ne.L, ne.a[1] + ne.e[1] * ne.t * ne.L], pts = []; for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { const u = sd * ((dd.pw ?? Math.max(dd.w / 2 + 1.6, 3)) + 1.0 + k * 1.3), x = c[0] + ne.e[0] * u + ne.n[0] * 1.0, z = c[1] + ne.e[1] * u + ne.n[1] * 1.0; if (!inPoly(x, z, ring)) pts.push([x, z]); } const y = hAt(c[0], c[1]) - base; const g = K.B.shrub; const before = g.p.length; K.shrubs(pts, 0.55, 0.85); for (let i = before + 1; i < g.p.length; i += 3) g.p[i] += y; }
  }
  for (const ap of spec.aprons || []) { pads.push(ap); drapePoly(B.conc, ap, hAt, base, 0.05, 0.25); } // drives, service yards
  const ctx = { K, B, F, ring, holes, top, ph, wallTop, base, yb, st, g0, floors, hAt, R, solids, face: (i) => { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return K.face(a, b, [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]); } };
  if (spec.extra) spec.extra(ctx);
  const [x0, z0, x1, z1] = bboxOf(ring), centre = [(x0 + x1) / 2, (z0 + z1) / 2];
  if (merge) return { K, solids, pads, base, centre, bb: [x0, z0, x1, z1], far: spec.far ?? 190 }; // geometry stays in K's buffers (y relative to base)
  const res = K.finish({ solids, centre, FARD: spec.far ?? 190 });
  res.group.position.y = base;
  return { ...res, pads, base };
}

// a whole module: specs -> hotspot result (terrainAware, world coordinates; each building's group sits at its own base)
// merge (default): buildings are built exactly as before, each in its own kit, then their buffers are merged per material
// into spatial clusters (bbox half-diagonal <= clusterR m), one near/far pair per cluster. The cluster swaps to far at
// FARD = far + (largest building-centre offset from the cluster centre), so no building goes far nearer than it did alone.
// pack (default, merge only): plain untextured materials of one finish share one vertex-colour mesh (packPlain).
export async function dpModule(G, ID, specs, { view, lod, merge = true, clusterR = 100, pack = true } = {}) {
  const T = terrainOf(G), shared = kit(ID + '-mats', dpMats()).M, root = new Group(); root.name = ID;
  const solids = [], noGrass = [], stats = {}, built = [];
  for (const s of specs) {
    const b = building(G, T, shared, s, merge); solids.push(...b.solids); noGrass.push(...b.pads);
    if (merge) built.push(b); else { root.add(b.group); stats[s.id] = [b.stats.tris, b.stats.trisFar, b.stats.draws, b.stats.drawsFar]; }
    await new Promise((r) => setTimeout(r, 0));
  }
  const packs = PACKS; // finish key -> one vertex-colour material shared by every dp module (see packPlain)
  if (merge) for (const [i, c] of clusters(built, clusterR).entries()) { const r = mergeCluster(ID + '-c' + i, c, pack ? packs : null); root.add(r.group); stats[r.id] = r.stats; }
  return { id: ID, group: root, solids, boxes: [], terrainAware: true, view, clear: lod ? lod.clear : noGrass, noGrass, replaces: specs.map((s) => s.id), stats, update() {} };
}
// greedy spatial clustering of built buildings (same far distance only), in spec order
function clusters(items, R) {
  const cl = [];
  for (const it of items) {
    let best = null, bd = Infinity;
    for (const c of cl) {
      if (c.far !== it.far) continue;
      const bb = [Math.min(c.bb[0], it.bb[0]), Math.min(c.bb[1], it.bb[1]), Math.max(c.bb[2], it.bb[2]), Math.max(c.bb[3], it.bb[3])], h = Math.hypot(bb[2] - bb[0], bb[3] - bb[1]) / 2;
      if (h <= R && h < bd) { bd = h; best = c; best.nbb = bb; }
    }
    if (best) { best.bb = best.nbb; best.items.push(it); } else cl.push({ far: it.far, bb: it.bb.slice(), items: [it] });
  }
  return cl;
}
// Plain-material packing (same approach as academic-core's lib/alt-academic-core-pack.js packPlain): a plain untextured
// MeshStandardMaterial (no maps, opaque, not emissive, no shader hooks, not glass/lamp, not glossy enough for a reflection
// probe) is grouped with the others of the same finish (side, polygon offset, env intensity ...; roughness and metalness move
// per vertex, see packMat), and each group draws as one mesh whose material is a white
// clone with vertexColors. The colour moves into the vertices: material.color is already linear (three's colour management
// converts the sRGB hex on set) and vertex colours are read as linear, so white x vertex colour = the old colour exactly.
const own = (m, k) => Object.prototype.hasOwnProperty.call(m, k);
function plain(m) {
  if (!m || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.vertexColors || m.transparent || m.opacity !== 1 || m.alphaTest) return false;
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap', 'bumpMap', 'displacementMap', 'envMap', 'lightMap']) if (m[k]) return false;
  if (m.emissive && m.emissive.getHex() !== 0) return false;
  if (own(m, 'onBeforeCompile') || own(m, 'customProgramCacheKey') || (m.defines && Object.keys(m.defines).some((d) => d !== 'STANDARD'))) return false; // every MeshStandardMaterial defines STANDARD
  if (/glass|lamp|light|lit/i.test(m.name || '') || m.userData?.noPack || m.userData?.campusProbe || m.wireframe || m.flatShading) return false;
  if (m.roughness <= 0.35) return false; // probes.js gives glossy materials a per-material env probe: keep those as they were
  return true;
}
const finishKey = (m) => [m.side, m.envMapIntensity, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.depthWrite, m.depthTest, m.fog, m.toneMapped, m.shadowSide, m.dithering].join('|');
// The dp materials almost never share roughness AND metalness (frame 0.45/0.6, white 0.5/0.3, membrane 0.95/0, coping 0.5/0.5,
// iron 0.5/0.6, steel 0.4/0.8 ...), so exact-finish groups barely merge. The packed material therefore also takes roughness
// and metalness per vertex (attribute rm, flat per triangle, so the interpolated value is the material's value): the shader
// is MeshStandardMaterial's with only roughnessFactor/metalnessFactor read from the varying (packed materials have no maps).
// Its own roughness is 1 so probes.js (roughness <= 0.35) leaves it alone, as it left the plain materials.
const RM_KEY = 'ae-dp-pack-rm';
const PACKS = new Map();
// The hook is set once, when the material is made (before any scene assembly), with a fixed customProgramCacheKey: a later
// scene-level hook (night / lamp lighting) can wrap it (prev = m.onBeforeCompile; call prev(s, r) first) and extend the key.
function packMat(src, i) {
  const m = src.clone(); m.color.setRGB(1, 1, 1); m.vertexColors = true; m.roughness = 1; m.metalness = 0; m.name = 'ae_dp_pack_' + i; m.userData.campusProbe = false;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rm;\nvarying vec2 vRM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = rm;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;');
  };
  m.customProgramCacheKey = () => RM_KEY;
  return m;
}
// Map(material -> parts) -> same, with plain materials of one finish folded into a packed material (parts carry their colour)
function packPlain(byMat, packs) {
  const groups = new Map(), out = new Map();
  for (const [mat, parts] of byMat) {
    if (!plain(mat) || parts.some(({ b }) => b.c)) { out.set(mat, parts); continue; }
    const k = finishKey(mat); if (!groups.has(k)) groups.set(k, []); groups.get(k).push([mat, parts]);
  }
  for (const [k, list] of groups) {
    if (list.length < 2) { out.set(list[0][0], list[0][1]); continue; }
    if (!packs.has(k)) packs.set(k, packMat(list[0][0], packs.size));
    out.set(packs.get(k), list.flatMap(([mat, parts]) => parts.map((p) => ({ ...p, col: [mat.color.r, mat.color.g, mat.color.b], rm: [mat.roughness, mat.metalness] }))));
  }
  return out;
}
// one merged mesh per material from many Bufs, each lifted by its building's base (col: per-part vertex colour, packed meshes)
function mergedMesh(mat, parts) {
  let n = 0, tris = 0; for (const { b } of parts) { n += b.p.length; tris += b.tris; }
  const colored = parts.some(({ b, col }) => b.c || col), packed = parts.some(({ rm }) => rm), P = new Float32Array(n), N = new Float32Array(n), U = new Float32Array((n / 3) * 2), C = colored ? new Float32Array(n) : null, RM = packed ? new Float32Array((n / 3) * 2) : null;
  let o = 0, ou = 0;
  for (const { b, dy, col, rm } of parts) {
    const p = b.p; for (let i = 0; i < p.length; i += 3) { P[o + i] = p[i]; P[o + i + 1] = p[i + 1] + dy; P[o + i + 2] = p[i + 2]; }
    N.set(b.n, o); U.set(b.uv, ou);
    if (RM) for (let i = ou; i < ou + b.uv.length; i += 2) { RM[i] = rm[0]; RM[i + 1] = rm[1]; }
    if (C) { if (b.c) C.set(b.c, o); else if (col) for (let i = 0; i < p.length; i += 3) { C[o + i] = col[0]; C[o + i + 1] = col[1]; C[o + i + 2] = col[2]; } else C.fill(1, o, o + p.length); }
    o += p.length; ou += b.uv.length;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3)); g.setAttribute('uv', new BufferAttribute(U, 2));
  if (C) g.setAttribute('color', new BufferAttribute(C, 3));
  if (RM) g.setAttribute('rm', new BufferAttribute(RM, 2));
  g.computeBoundingSphere();
  const m = new Mesh(g, mat); m.castShadow = m.receiveShadow = true; return { m, tris };
}
function mergeCluster(id, c, packs) {
  const near = new Group(), far = new Group();
  let byN = new Map(), byF = new Map();
  const add = (map, b, dy) => { if (!b.p.length) return; if (!map.has(b.mat)) map.set(b.mat, []); map.get(b.mat).push({ b, dy }); };
  for (const it of c.items) {
    for (const k of Object.keys(it.K.B)) add(byN, it.K.B[k], it.base);
    for (const k of Object.keys(it.K.F)) add(byF, it.K.F[k], it.base);
    for (const [x, grp] of [[it.K.extraNear, near], [it.K.extraFar, far]]) if (x.children.length) { x.position.y = it.base; grp.add(x); }
  }
  let tris = 0, trisFar = 0;
  if (packs) { byN = packPlain(byN, packs); byF = packPlain(byF, packs); }
  for (const [mat, parts] of byN) { const r = mergedMesh(mat, parts); near.add(r.m); tris += r.tris; }
  for (const [mat, parts] of byF) { const r = mergedMesh(mat, parts); far.add(r.m); trisFar += r.tris; }
  const centre = [(c.bb[0] + c.bb[2]) / 2, (c.bb[1] + c.bb[3]) / 2], FARD = c.far + Math.max(...c.items.map((it) => Math.hypot(it.centre[0] - centre[0], it.centre[1] - centre[1])));
  const group = new Group(); group.name = id; near.name = id + '-near'; far.name = id + '-far'; group.add(near, far);
  far.visible = FORCE_FAR; near.visible = !FORCE_FAR;
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.onBeforeRender = (r, sc, camera) => { if (FORCE_FAR) return; const d = Math.hypot(camera.position.x - centre[0], camera.position.z - centre[1]), f = d > FARD + (far.visible ? -12 : 0); far.visible = f; near.visible = !f; };
  group.add(pump);
  return { id, group, stats: [tris, trisFar, near.children.length, far.children.length, c.items.length] };
}
