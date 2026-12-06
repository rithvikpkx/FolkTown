// University Hall (1877, J. B. Kutz), Purdue's oldest building, the west edge of the Memorial Mall.
// build(G, zone) -> { id, group, solids, clear, footprints, replaces, floor, view, stats }. Hero exterior, academic-core (alt) team.
//
// Measurements (docs/alt/academic-core.md; OSM way/158307901 footprint, LiDAR 22.2 m, basement + 3 storeys; Commons photos
// reference/alt/univ 01-09, high-res crops of 06/07/08):
//   local frame: x east (the Oval Drive / Memorial Mall front is +x), z south; centre (-95.3, 224.3), yaw 0.005.
//   main block |x| <= 9.2, |z| <= 21.6; centre pavilions on both long faces project to |x| 10.8 at |z| 5.3..12.5.
//   Italianate: rock-faced limestone basement, water table, sill courses, red brick with brick pilasters at the corners and
//   pavilion edges, eared stone lintels (F1, F2 end bays), segmental heads (F3 end bays), round arches (centre + pavilions),
//   bracketed cream cornice (eave 17.65). Slate mansard over the centre with arched dormers, bell-curved mansard on the NE
//   pavilion, and the SE tower: brick shaft with paired lancets, crossed gables, slate spire with four lucarnes and a vane.
//   Entrances: east doors in both pavilions (landing + flight descending north along the facade), west door in the north pavilion.
import { packPlain } from './lib/alt-academic-core-pack.js';
import { BoxGeometry, Color, FrontSide, Group, Mesh, MeshBasicMaterial } from 'three';
import { fillPoly, std, tex } from './lib/common.js';
import { Kit, T, pbr, flat, glassMat, parallaxGlass, wallEdges, lodRoot, cv, ctex, hasDOM, archHead, shrubCluster } from './lib/g3-southwest-kit.js';
import { railing, lathe } from './lib/alt-academic-core-classical.js';
import { createInterior, runPlan } from './lib/interior-kit.js';
import { univPlan, univInteriorMats, UI } from './lib/alt-academic-core-univ-interior.js';

const ID = 'university-hall';
const OSM = 'way/158307901';
const C0 = -95.3, C1 = 224.3, TH = 0.005, CO = Math.cos(TH), SI = Math.sin(TH);
const W = (x, z) => [C0 + x * CO + z * SI, C1 - x * SI + z * CO]; // local -> world (matches Group rotation.y = TH)
const L = (X, Z) => { const dx = X - C0, dz = Z - C1; return [dx * CO - dz * SI, dx * SI + dz * CO]; }; // world -> local
const FAR = 250;

// ---- plan (local) ----
const XW = 9.2, XPV = 10.8, ZE = 21.6, ZP0 = 5.3, ZP1 = 12.5;
const RING = [[-XW, -ZE], [XW, -ZE], [XW, -ZP1], [XPV, -ZP1], [XPV, -ZP0], [XW, -ZP0], [XW, ZP0], [XPV, ZP0], [XPV, ZP1], [XW, ZP1], [XW, ZE],
  [-XW, ZE], [-XW, ZP1], [-XPV, ZP1], [-XPV, ZP0], [-XW, ZP0], [-XW, -ZP0], [-XPV, -ZP0], [-XPV, -ZP1], [-XW, -ZP1]];
// ---- elevations ----
const WT0 = 1.45, WT1 = 1.75, FL1 = 1.9, FRIEZE = 16.75, EAVE = 17.65;
const COURSES = [[WT0, WT1], [2.3, 2.45], [6.6, 6.75], [11.35, 11.5]];
const PCX = 8.9; // pavilion bay centre |z|
const DOORS = [{ sx: 1, z: -PCX }, { sx: 1, z: PCX }, { sx: -1, z: -PCX }];
const NR = 11, RS = FL1 / NR, TR = 0.28, LAND = 1.7, FW = 1.4;
// stairs: landing in front of each door, east flights descend along the facade toward the centre (photos 06, 07), the west one descends west
const STAIRS = DOORS.map((d) => {
  const lx0 = d.sx > 0 ? XPV : -XPV - LAND, lx1 = d.sx > 0 ? XPV + LAND : -XPV, lz0 = d.z - 1.0, lz1 = d.z + 1.0;
  if (d.sx > 0 && d.z > 0) return { ...d, dz: -1, land: [lx0, lz0, lx1, lz1], flight: [XPV + 0.15, lz0 - NR * TR, XPV + 0.15 + FW, lz0], axis: 'z' };
  if (d.sx > 0) return { ...d, dz: 1, land: [lx0, lz0, lx1, lz1], flight: [XPV + 0.15, lz1, XPV + 0.15 + FW, lz1 + NR * TR], axis: 'z' };
  return { ...d, land: [lx0, lz0, lx1, lz1], flight: [lx0 - NR * TR, d.z - FW / 2, lx0, d.z + FW / 2], axis: 'x' };
});
// tower (SE pavilion)
const TX0 = 5.8, TX1 = XPV, TZ0 = 6.2, TZ1 = 11.6, TW = 20.2, TE = 20.7, TG = 22.9, SPB = 22.2, SPA = 29.6;
const TCX = (TX0 + TX1) / 2, TCZ = (TZ0 + TZ1) / 2;
// NE pavilion bell mansard
const MP = [[3.0, -12.4], [10.7, -12.4], [10.7, -5.4], [3.0, -5.4]];
const MC = [[-XW + 0.15, -ZP0], [XW - 0.15, -ZP0], [XW - 0.15, ZP0], [-XW + 0.15, ZP0]];

// window types by section and floor: { w, v0, v1, arch: { vs, rise, key } | null, head }
const WIN = {
  end: { f1: { w: 1.15, v0: 2.45, v1: 5.25, head: true }, f2: { w: 1.15, v0: 6.75, v1: 9.75, head: true }, f3: { w: 1.15, v0: 11.5, v1: 14.4, arch: { vs: 14.1, rise: 0.3 } } },
  cen: { f1: { w: 1.15, v0: 2.45, v1: 5.25, head: true }, f2: { w: 1.0, v0: 6.75, v1: 9.7, arch: { vs: 9.2, rise: 0.5 } }, f3: { w: 1.0, v0: 11.5, v1: 14.35, arch: { vs: 13.85, rise: 0.5 } } },
  pav: { f1: { w: 1.5, v0: 2.45, v1: 5.25, head: true, mull: true }, f2: { w: 1.5, v0: 6.75, v1: 9.95, arch: { vs: 9.2, rise: 0.75, key: 0.24 }, mull: true }, f3: { w: 1.5, v0: 11.5, v1: 14.35, arch: { vs: 13.6, rise: 0.75, key: 0.24 }, mull: true } },
};

// far LOD facade: one 3.0 m bay per u tile, basement + 3 storeys up to the frieze per v tile
function farFacadeTexture() {
  if (!hasDOM) return null;
  const H = FRIEZE + 0.3, px = 64, py = 360, c = cv(px, py), g = c.getContext('2d'), Y = (y) => py * (1 - (y + 0.3) / H);
  g.fillStyle = '#9a4a34'; g.fillRect(0, 0, px, py);
  g.fillStyle = '#b9b3a6'; g.fillRect(0, Y(WT1), px, py - Y(WT1));
  g.fillStyle = '#ddd6c6'; for (const [a, b] of COURSES) g.fillRect(0, Y(b), px, Math.max(2, Y(a) - Y(b)));
  const win = (w, v0, v1, arch) => {
    const ww = (w / 3.0) * px, x0 = (px - ww) / 2;
    g.fillStyle = '#e6dfcd'; g.fillRect(x0 - 3, Y(v1) - 4, ww + 6, 5);
    g.fillStyle = '#2e3a44'; g.fillRect(x0, Y(v1), ww, Y(v0) - Y(v1));
    if (arch) { g.beginPath(); g.arc(px / 2, Y(v1) + 2, ww / 2, Math.PI, 0); g.fill(); }
    g.fillStyle = '#e6dfcd'; g.fillRect(x0, (Y(v0) + Y(v1)) / 2 - 1, ww, 2);
  };
  win(1.0, 0.35, 1.2); win(1.15, 2.45, 5.25); win(1.15, 6.75, 9.75); win(1.05, 11.5, 14.1, true);
  return ctex(c);
}

const rep = (m, sx, sy = sx) => { for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].repeat.set(sx, sy); return m; };

export async function build(G, zone) {
  // ================= materials =================
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const limePT = T('hifi/academic-core/limep-col.jpg'); limePT.repeat.set(1 / 2.5, 1 / 2.5);
  const slatePT = T('hifi/academic-core/univ-slatep-col.jpg'); slatePT.repeat.set(1 / 3, 1 / 3);
  const slatePN = T('hifi/academic-core/univ-slate-nrm.jpg', false); slatePN.repeat.set(1 / 3, 1 / 3);
  const hedgeT = tex('walk/grass-albedo.jpg'); hedgeT.repeat.set(1.1, 1.1);
  const farT = farFacadeTexture(); if (farT) farT.repeat.set(1 / 3.0, 1 / (FRIEZE + 0.3));
  const M = {
    brick: rep(pbr('hifi/academic-core/brick', { ns: 0.9, color: 0xdcc4b8 }), 1 / 1.4),
    rock: rep(pbr('hifi/academic-core/univ-rock', { noRough: true, roughness: 0.9, ns: 1.0, color: 0xe8e4dc }), 1 / 3),
    limeP: std({ map: limePT, roughness: 0.85, color: 0xf2eee4 }),
    corn: flat(0xe4dccb, { roughness: 0.7 }),
    slate: rep(pbr('hifi/academic-core/univ-slate', { noRough: true, roughness: 0.75, ns: 0.8 }), 1 / 3),
    slatep: std({ map: slatePT, normalMap: slatePN, roughness: 0.75 }),
    glass: parallaxGlass({ color: 0x7d8c96, room: [3.0, 3.6, 5.0], lit: 0.45, blinds: 0.7, fresnel: 1.2, seed: 53, name: 'univ_glass' }),
    // Commons windows (centre + pavilion F1/F2): front side only, so from inside the Commons the view goes out to the Mall
    glassC: parallaxGlass({ color: 0x7d8c96, room: [3.0, 3.6, 5.0], lit: 0.45, blinds: 0.7, fresnel: 1.2, seed: 53, name: 'univ_glassC', params: { side: FrontSide } }),
    glassD: glassMat({ color: 0x1b2026, roughness: 0.1, metalness: 0.6 }),
    door: flat(0xd9d4c6, { roughness: 0.6 }),
    louvre: flat(0x3a3d40, { roughness: 0.8 }),
    frame: flat(0xece8dc, { roughness: 0.6 }),
    iron: flat(0x1c1c1c, { roughness: 0.5, metalness: 0.4 }),
    bronze: flat(0x4a3a2a, { roughness: 0.45, metalness: 0.5 }),
    roofF: flat(0x4b4c4e, { roughness: 0.95 }),
    step: std({ map: limePT, roughness: 0.9, color: 0xd9d6cf }),
    conc: std({ color: 0xbdb8ae, roughness: 0.95, ...POFF }),
    lampG: std({ color: 0xfff1d0, emissive: new Color(0x6a5a3a), roughness: 0.3 }),
    hedge: std({ map: hedgeT, color: 0x86a05a, roughness: 1 }),
    mulch: std({ color: 0x3f2c20, roughness: 1, ...POFF }),
    farBrick: std({ map: farT, roughness: 0.95 }),
    farB: flat(0x9a4a34, { roughness: 0.95 }),
  };
  const K = new Kit(M), F = new Kit(M), GK = new Kit(M);
  const solids = [];
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const Wr = (p) => p.map(([x, z]) => W(x, z));

  // ================= brick facades =================
  const faceBox = (fc, mat, a0, a1, y0, y1, d0, d1) => {
    const p0 = fc.plane + fc.n * d0, p1 = fc.plane + fc.n * d1, lo = Math.min(p0, p1), hi = Math.max(p0, p1);
    if (fc.fz) K.box(mat, Math.min(a0, a1), y0, lo, Math.max(a0, a1), y1, hi); else K.box(mat, lo, y0, Math.min(a0, a1), hi, y1, Math.max(a0, a1));
  };
  const faces = [];
  for (const e of wallEdges(RING)) {
    const fz = Math.abs(e.n[1]) > 0.5, ax = fz ? 0 : 1, plane = fz ? e.a[1] : e.a[0], n = Math.sign(fz ? e.n[1] : e.n[0]);
    const t = (e.b[ax] - e.a[ax]) / e.L, uOf = (c) => (c - e.a[ax]) * t, lo = Math.min(e.a[ax], e.b[ax]), hi = Math.max(e.a[ax], e.b[ax]);
    const fc = { e, fz, ax, plane, n, uOf, lo, hi, bays: [], piers: [] };
    faces.push(fc);
    const mid = (lo + hi) / 2;
    if (fz && Math.abs(Math.abs(plane) - ZE) < 0.01) { fc.sec = 'end'; fc.bays = [-6.9, -2.3, 2.3, 6.9]; fc.piers = [lo + 0.4, hi - 0.4]; }
    else if (!fz && Math.abs(Math.abs(plane) - XPV) < 0.01) { fc.sec = 'pav'; fc.bays = [Math.sign(mid) * PCX]; fc.piers = [lo + 0.45, hi - 0.45]; }
    else if (!fz && Math.abs(Math.abs(plane) - XW) < 0.01) {
      if (hi <= ZP0 + 0.01 && lo >= -ZP0 - 0.01) { fc.sec = 'cen'; fc.bays = [-4.05, -1.35, 1.35, 4.05]; }
      else { fc.sec = 'end'; fc.bays = [13.93, 17.0, 20.07].map((z) => Math.sign(mid) * z); fc.piers = [lo + 0.4, hi - 0.4]; }
    } else fc.sec = 'side';
    fc.door = fc.sec === 'pav' ? DOORS.find((d) => Math.sign(plane) === d.sx && Math.sign(d.z) === Math.sign(mid)) : null;
  }
  const ARCHES = [];
  for (const fc of faces) {
    const { e } = fc, ops = [], bops = [], arches = [];
    for (const c of fc.bays) {
      const u = fc.uOf(c), W5 = WIN[fc.sec];
      if (!(fc.door && Math.abs(c - fc.door.z) < 0.01)) bops.push({ u0: u - 0.5, u1: u + 0.5, v0: 0.35, v1: 1.2, depth: 0.25, glass: 'glass', frame: 'frame', fw: 0.06, mull: [0.5], recessMat: 'limeP' });
      for (const k of ['f1', 'f2', 'f3']) {
        const f = W5[k];
        if (k === 'f1' && fc.door && Math.abs(c - fc.door.z) < 0.01) {
          const vs = 4.6, rise = 0.75;
          // open doorway into the Commons (lazy interior): frame + fanlight bar only
          ops.push({ u0: u - 0.75, u1: u + 0.75, v0: FL1, v1: vs + rise, depth: 0.4, glass: null, frame: 'frame', fw: 0.09, tran: [(vs - FL1) / (vs + rise - FL1)], recessMat: 'limeP', noSillFace: true });
          arches.push({ u0: u - 0.75, u1: u + 0.75, vs, rise, key: 0.28, tw: 0.24, depth: 0.4 });
          continue;
        }
        const hw = f.w / 2, h = f.v1 - f.v0;
        const tran = f.arch ? [(f.arch.vs - f.v0) / h, (f.arch.vs - f.v0) / 2 / h] : [0.5];
        const commons = (fc.sec === 'cen' || fc.sec === 'pav') && k !== 'f3';
        ops.push({ u0: u - hw, u1: u + hw, v0: f.v0, v1: f.v1, depth: 0.24, glass: commons ? 'glassC' : 'glass', frame: 'frame', fw: 0.06, mull: f.mull ? [0.5] : [], tran, recessMat: 'limeP',
          head: f.head ? { mat: 'limeP', h: 0.3, out: 0.07, ext: 0.16 } : undefined });
        if (f.arch) arches.push({ u0: u - hw, u1: u + hw, vs: f.arch.vs, rise: f.arch.rise, key: f.arch.key || 0, tw: f.arch.key ? 0.22 : 0.16, depth: 0.24 });
      }
    }
    K.wall(e.a, e.b, { y0: -0.3, y1: WT1, ops: bops, mat: 'rock', su: 1, sv: 1, normal: e.n });
    const Wret = K.wall(e.a, e.b, { y0: WT1, y1: FRIEZE, ops, mat: 'brick', su: 1, sv: 1, normal: e.n });
    for (const a of arches) archHead(K, Wret, { ...a, mat: 'brick', trim: 'limeP', tout: 0.06, sv: 1, su: 1 });
    ARCHES.push(arches.length);
    // brick pilasters
    for (const p of fc.piers) faceBox(fc, 'brick', p - 0.4, p + 0.4, WT1, FRIEZE, 0, 0.1);
    // stone courses (proud of the pilasters), broken at doors
    const gaps = fc.door ? [[fc.door.z - 0.75, fc.door.z + 0.75]] : [];
    for (const [y0, y1] of COURSES) {
      const d = y0 === WT0 ? 0.16 : 0.15;
      let segs = [[fc.lo - d, fc.hi + d]];
      if (y0 > FL1) for (const [g0, g1] of gaps) segs = segs.flatMap(([a, b]) => (g1 <= a || g0 >= b ? [[a, b]] : [[a, g0], [g1, b]].filter(([p, q]) => q - p > 0.05)));
      for (const [a, b] of segs) faceBox(fc, 'limeP', a, b, y0, y1, 0, d);
    }
    // cornice brackets: pairs over the pilasters, singles between the bays
    const br = (c) => {
      faceBox(fc, 'corn', c - 0.11, c + 0.11, 15.55, 15.75, 0, 0.16);
      faceBox(fc, 'corn', c - 0.11, c + 0.11, 15.75, 16.25, 0, 0.3);
      faceBox(fc, 'corn', c - 0.12, c + 0.12, 16.25, 16.75, 0, 0.62);
      faceBox(fc, 'corn', c - 0.13, c + 0.13, 16.75, 16.9, 0, 0.84);
    };
    if (fc.sec === 'side') br((fc.lo + fc.hi) / 2);
    else {
      for (const p of fc.piers) { if (p - 0.3 > fc.lo) br(p - 0.22); if (p + 0.3 < fc.hi) br(p + 0.22); }
      const bs = [...fc.bays].sort((a, b) => a - b);
      for (let i = 0; i + 1 < bs.length; i++) { const m = (bs[i] + bs[i + 1]) / 2; if (!fc.piers.some((p) => Math.abs(p - m) < 0.5)) br(m); }
      if (fc.sec === 'cen') { br(fc.lo + 0.35); br(fc.hi - 0.35); }
    }
  }
  // downpipes in the re-entrant corners at the pavilions
  for (const sx of [-1, 1]) for (const zp of [ZP0, ZP1]) for (const sz of [-1, 1]) {
    const z = sz * zp, off = (zp === ZP0 ? -1 : 1) * sz; // into the flat section
    const za = z + off * 0.03, zb = z + off * 0.17;
    K.box('iron', sx > 0 ? XW : -XW - 0.13, 0, Math.min(za, zb), sx > 0 ? XW + 0.13 : -XW, FRIEZE - 0.1, Math.max(za, zb));
  }
  // end faces: one downpipe on the centreline (photo 06, north face)
  for (const sz of [-1, 1]) K.box('iron', -0.08, 0, sz > 0 ? ZE : -ZE - 0.13, 0.08, FRIEZE - 0.1, sz > 0 ? ZE + 0.13 : -ZE);

  // ================= cornice + roofs =================
  K.band('corn', RING, FRIEZE, 16.9, 0.14, { s: 1 });
  K.band('corn', RING, 16.9, 17.45, 0.9, { s: 1 });
  K.band('corn', RING, 17.45, EAVE, 0.98, { s: 1 });
  K.hipRect('slate', -XW, -ZE, XW, ZE, EAVE, 0.22, { oh: 0.9, s: 1 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box('roofF', sx > 0 ? XW - 0.2 : -XPV, EAVE - 0.06, sz > 0 ? ZP0 : -ZP1, sx > 0 ? XPV : -XW + 0.2, EAVE + 0.01, sz > 0 ? ZP1 : -ZP0, { skip: ['bottom'] });
  // centre mansard
  const mc = K.hipRing('slatep', MC, EAVE, 1.1, 3.4, { oh: 0, capMat: 'roofF' });
  K.band('corn', mc.inner, mc.top - 0.02, mc.top + 0.12, 0.08, { s: 1 });
  // NE pavilion: bell mansard (three stacked skirts), cresting
  const m1 = K.hipRing('slatep', MP, EAVE, 0.25, 2.1, { oh: 0, capMat: null });
  const m2 = K.hipRing('slatep', m1.inner, m1.top, 0.55, 1.4, { oh: 0, capMat: null });
  const m3 = K.hipRing('slatep', m2.inner, m2.top, 1.0, 0.7, { oh: 0, capMat: 'roofF' });
  K.band('corn', m3.inner, m3.top - 0.02, m3.top + 0.14, 0.08, { s: 1 });
  {
    const ring = m3.inner, top = m3.top + 0.14;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], Ls = Math.hypot(b[0] - a[0], b[1] - a[1]), nP = Math.max(2, Math.round(Ls / 0.35));
      for (let k = 0; k < nP; k++) { const t = k / nP, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; K.box('iron', x - 0.02, top, z - 0.02, x + 0.02, top + (k % 4 === 0 ? 0.75 : 0.5), z + 0.02); }
      K.obox('iron', a, b, 0.03, top + 0.42, top + 0.46);
    }
  }
  // dormers: arched window in a cream surround, slate cheeks, small gabled roof
  const dormer = (ax, s, p, c, y0, { w = 1.3, h = 2.4, depth = 1.8 } = {}) => {
    const y1 = y0 + h, hw = w / 2, A = ax === 'x' ? [p, c - hw] : [c - hw, p], B = ax === 'x' ? [p, c + hw] : [c + hw, p], nrm = ax === 'x' ? [s, 0] : [0, s];
    const vs = y1 - 0.75, rise = 0.38, u0 = hw - 0.38, u1 = hw + 0.38, v0 = y0 + 0.35;
    const Wd = K.wall(A, B, { y0, y1, ops: [{ u0, u1, v0, v1: vs + rise, depth: 0.15, glass: 'glass', frame: 'frame', fw: 0.05, tran: [(vs - v0) / (vs + rise - v0), (vs - v0) / 2 / (vs + rise - v0)] }], mat: 'corn', normal: nrm });
    archHead(K, Wd, { u0, u1, vs, rise, mat: 'corn', trim: 'limeP', tw: 0.13, tout: 0.05, key: 0.15, depth: 0.15 });
    const back = p - s * depth, q0 = Math.min(p, back), q1 = Math.max(p, back);
    if (ax === 'x') {
      K.box('slatep', q0, y0, c - hw - 0.06, q1, y1, c - hw); K.box('slatep', q0, y0, c + hw, q1, y1, c + hw + 0.06);
      K.gableRect('slatep', q0, c - hw - 0.06, q1, c + hw + 0.06, y1, y1 + 0.6, 'x', { oh: 0.12, gableMat: 'corn', s: 1 });
    } else {
      K.box('slatep', c - hw - 0.06, y0, q0, c - hw, y1, q1); K.box('slatep', c + hw, y0, q0, c + hw + 0.06, y1, q1);
      K.gableRect('slatep', c - hw - 0.06, q0, c + hw + 0.06, q1, y1, y1 + 0.6, 'z', { oh: 0.12, gableMat: 'corn', s: 1 });
    }
  };
  for (const s of [-1, 1]) for (const z of [-2.7, 2.7]) dormer('x', s, s * (XW - 0.35), z, EAVE + 0.15);
  dormer('x', 1, 10.6, -PCX, EAVE + 0.2, { h: 2.2, depth: 1.2 });
  dormer('z', -1, -12.3, 6.85, EAVE + 0.2, { h: 2.2, depth: 1.2 });

  // ================= SE tower =================
  {
    const TR4 = rect(TX0, TZ0, TX1, TZ1);
    for (const e of wallEdges(TR4)) {
      const Lt = e.L, ops = [], heads = [];
      for (const du of [-0.42, 0.42]) { const u0 = Lt / 2 + du - 0.3, u1 = Lt / 2 + du + 0.3, vs = 19.0; ops.push({ u0, u1, v0: 17.95, v1: vs + 0.6 * 0.866, depth: 0.22, glass: 'glass', frame: 'frame', fw: 0.05, tran: [(vs - 17.95) / (vs + 0.52 - 17.95)] }); heads.push({ u0, u1, vs }); }
      const Wt = K.wall(e.a, e.b, { y0: EAVE - 0.3, y1: TW, ops, mat: 'brick', su: 1, sv: 1, normal: e.n });
      for (const hd of heads) pointedHead(K, Wt, { ...hd, mat: 'brick', depth: 0.22 });
      // stone sill + colonnette between the lancets, blind pointed frame around the pair
      const P = Wt.P, B = K.b('limeP'), u = Lt / 2;
      const quadF = (ua, va, ub, vb, d) => B.q(P(ua, va, d), P(ub, va, d), P(ub, vb, d), P(ua, vb, d));
      quadF(u - 0.85, 17.8, u + 0.85, 17.95, 0.08); quadF(u - 0.07, 17.95, u + 0.07, 19.0, 0.03);
      pointedTrim(K, Wt, { u0: u - 0.85, u1: u + 0.85, vs: 18.7, mat: 'limeP', tw: 0.1, tout: 0.05, vMax: TW - 0.05 });
    }
    // corner pilasters
    for (const [x, z] of TR4) K.box('brick', x - 0.32, EAVE - 0.3, z - 0.32, x + 0.32, TW, z + 0.32);
    K.band('limeP', TR4, 17.8, 17.95, 0.4, { s: 1 });
    K.band('corn', TR4, TW, 20.35, 0.42, { s: 1 });
    K.band('corn', TR4, 20.35, TE, 0.62, { s: 1 });
    for (const e of wallEdges(TR4)) { // paired brackets at the corners, single centre bracket
      const P = (u, y, d) => [e.a[0] + ((e.b[0] - e.a[0]) / e.L) * u + e.n[0] * d, y, e.a[1] + ((e.b[1] - e.a[1]) / e.L) * u + e.n[1] * d];
      for (const u of [0.25, 0.65, e.L / 2, e.L - 0.65, e.L - 0.25]) {
        const bx = (y0, y1, d) => { const a = P(u - 0.1, 0, d / 2), b = P(u + 0.1, 0, d / 2); K.obox('corn', [a[0], a[2]], [b[0], b[2]], d, y0, y1, { off: 0 }); };
        bx(19.55, 19.95, 0.18); bx(19.95, TW + 0.15, 0.55);
      }
    }
    // crossed gables with cream bargeboards
    K.gableRect('slate', TX0 - 0.3, TZ0 - 0.3, TX1 + 0.3, TZ1 + 0.3, TE, TG, 'z', { oh: 0.35, gableMat: 'brick', s: 1 });
    K.gableRect('slate', TX0 - 0.3, TZ0 - 0.3, TX1 + 0.3, TZ1 + 0.3, TE, TG, 'x', { oh: 0.35, gableMat: 'brick', s: 1 });
    {
      const x0 = TX0 - 0.3, x1 = TX1 + 0.3, z0 = TZ0 - 0.3, z1 = TZ1 + 0.3, oh = 0.35;
      const kz = (TG - TE) / ((x1 - x0) / 2), eoz = TE - kz * oh, kx = (TG - TE) / ((z1 - z0) / 2), eox = TE - kx * oh;
      for (const z of [z0 - oh + 0.06, z1 + oh - 0.06]) { slantBarXYZ(K, 'corn', [x0 - oh, eoz, z], [TCX, TG, z], 0.09); slantBarXYZ(K, 'corn', [x1 + oh, eoz, z], [TCX, TG, z], 0.09); }
      for (const x of [x0 - oh + 0.06, x1 + oh - 0.06]) { slantBarXYZ(K, 'corn', [x, eox, z0 - oh], [x, TG, TCZ], 0.09); slantBarXYZ(K, 'corn', [x, eox, z1 + oh], [x, TG, TCZ], 0.09); }
      // gable-peak finials
      for (const [x, z] of [[TCX, z0 - oh], [TCX, z1 + oh], [x0 - oh, TCZ], [x1 + oh, TCZ]]) K.box('corn', x - 0.08, TG - 0.1, z - 0.08, x + 0.08, TG + 0.45, z + 0.08);
    }
    // slate spire with flared foot
    const sp = (y) => (y < SPB + 0.8 ? 2.15 - ((y - SPB) / 0.8) * 0.4 : 1.75 * (1 - (y - SPB - 0.8) / (SPA - SPB - 0.8)));
    const ys = [SPB, SPB + 0.8, SPA];
    const Bs = K.b('slatep');
    for (let i = 0; i + 1 < ys.length; i++) {
      const ya = ys[i], yb = ys[i + 1], ra = sp(ya), rb = Math.max(0.001, sp(yb));
      const cs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      for (let k = 0; k < 4; k++) {
        const [ax1, az1] = cs[k], [bx1, bz1] = cs[(k + 1) % 4];
        const pa = (r, y, c) => [TCX + c[0] * r, y, TCZ + c[1] * r];
        const sl = Math.hypot(yb - ya, ra - rb);
        Bs.q(pa(ra, ya, [ax1, az1]), pa(ra, ya, [bx1, bz1]), pa(rb, yb, [bx1, bz1]), pa(rb, yb, [ax1, az1]), 1, 1, [[0, ya], [2 * ra, ya], [ra + rb, ya + sl], [ra - rb, ya + sl]]);
      }
    }
    // lucarnes on the four faces
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const y0 = 23.25, y1 = 24.75, hw = 0.42, dF = 1.95, dB = 1.0;
      const fx = TCX + nx * dF, fz = TCZ + nz * dF;
      const A = nx ? [fx, TCZ - hw] : [TCX - hw, fz], Bp = nx ? [fx, TCZ + hw] : [TCX + hw, fz];
      const vs = 24.25, u0 = hw - 0.26, u1 = hw + 0.26;
      const Wl = K.wall(A, Bp, { y0, y1, ops: [{ u0, u1, v0: y0 + 0.2, v1: vs + 0.3, depth: 0.12, glass: 'louvre', frame: 'corn', fw: 0.035, tran: [0.12, 0.24, 0.36, 0.48, 0.6, 0.72] }], mat: 'corn', normal: [nx, nz] });
      archHead(K, Wl, { u0, u1, vs, rise: 0.3, mat: 'corn', trim: 'limeP', tw: 0.1, tout: 0.04, depth: 0.12 });
      const bx0 = nx ? Math.min(TCX + nx * dB, fx) : TCX - hw - 0.05, bx1 = nx ? Math.max(TCX + nx * dB, fx) : TCX + hw + 0.05;
      const bz0 = nz ? Math.min(TCZ + nz * dB, fz) : TCZ - hw - 0.05, bz1 = nz ? Math.max(TCZ + nz * dB, fz) : TCZ + hw + 0.05;
      if (nx) { K.box('slatep', bx0, y0, bz0, bx1, y1, bz0 + 0.05); K.box('slatep', bx0, y0, bz1 - 0.05, bx1, y1, bz1); }
      else { K.box('slatep', bx0, y0, bz0, bx0 + 0.05, y1, bz1); K.box('slatep', bx1 - 0.05, y0, bz0, bx1, y1, bz1); }
      K.gableRect('slatep', bx0, bz0, bx1, bz1, y1, y1 + 0.55, nx ? 'x' : 'z', { oh: 0.1, gableMat: 'corn', s: 1 });
    }
    // finial + weathervane
    K.cyl('iron', TCX, TCZ, 0.05, SPA - 0.3, 31.3, 6, { caps: true });
    lathe(K.b('iron'), TCX, TCZ, [[0.001, 29.75], [0.14, 29.85], [0.16, 30.0], [0.12, 30.15], [0.001, 30.25]], 8, { crease: 0.5 });
    K.box('iron', TCX - 0.55, 30.7, TCZ - 0.015, TCX + 0.55, 30.74, TCZ + 0.015); K.box('iron', TCX - 0.015, 30.7, TCZ - 0.55, TCX + 0.015, 30.74, TCZ + 0.55);
    K.box('iron', TCX - 0.6, 30.95, TCZ - 0.02, TCX + 0.45, 31.15, TCZ + 0.02);
  }

  // ================= entrances =================
  for (const S of STAIRS) {
    const [lx0, lz0, lx1, lz1] = S.land, [fx0, fz0, fx1, fz1] = S.flight;
    K.box('step', lx0, -0.3, lz0, lx1, FL1, lz1);
    K.box('limeP', lx0 - 0.03, FL1 - 0.12, lz0 - 0.03, lx1 + 0.03, FL1 + 0.0, lz1 + 0.03, { skip: ['bottom'] });
    if (S.axis === 'z') {
      const up = S.dz < 0, zb = up ? fz0 : fz1, zt = up ? fz1 : fz0, zc = up ? lz1 - 0.04 : lz0 + 0.04; // flight foot, flight head, closed landing end
      K.steps('step', [(fx0 + fx1) / 2, zb], [0, up ? 1 : -1], FW, NR, RS, TR);
      const xo = fx1 + 0.04, xi = fx0 + 0.04;
      railing(K, 'iron', [xo, zb - S.dz * 0.1], [xo, zt], RS, { h: 0.95, dy: FL1 - RS, sp: 0.12 });
      railing(K, 'iron', [xi, zb - S.dz * 0.1], [xi, zt], RS, { h: 0.95, dy: FL1 - RS, sp: 0.12 });
      railing(K, 'iron', [lx1 - 0.04, lz0 + 0.04], [lx1 - 0.04, lz1 - 0.04], FL1, { h: 0.95, sp: 0.12 });
      railing(K, 'iron', [lx1 - 0.04, zc], [lx0, zc], FL1, { h: 0.95, sp: 0.12 });
      solids.push({ poly: Wr(rect(fx1, Math.min(fz0, lz0), fx1 + 0.1, Math.max(fz1, lz1))), topY: FL1 + 1.0 }, { poly: Wr(rect(lx0, zc - 0.06, lx1, zc + 0.06)), topY: FL1 + 1.0 });
    } else {
      K.steps('step', [fx0, (fz0 + fz1) / 2], [1, 0], FW, NR, RS, TR);
      for (const zr of [fz0 + 0.04, fz1 - 0.04]) railing(K, 'iron', [fx0 + 0.1, zr], [fx1, zr], RS, { h: 0.95, dy: FL1 - RS, sp: 0.12 });
      railing(K, 'iron', [lx0, lz0 + 0.04], [lx1, lz0 + 0.04], FL1, { h: 0.95, sp: 0.12 });
      railing(K, 'iron', [lx0, lz1 - 0.04], [lx1, lz1 - 0.04], FL1, { h: 0.95, sp: 0.12 });
      for (const [za, zb] of [[fz0, fz0 + 0.08], [fz1 - 0.08, fz1]]) solids.push({ poly: Wr(rect(fx0 + 0.1, za, fx1, zb)), topY: FL1 + 1.0 }); // flight rails
      for (const [za, zb] of [[lz0, lz0 + 0.08], [lz1 - 0.08, lz1]]) solids.push({ poly: Wr(rect(lx0, za, lx1, zb)), topY: FL1 + 1.0 }); // landing rails
    }
    // wall lanterns flanking the door
    const px = S.sx * XPV;
    for (const dz of [-1.08, 1.08]) {
      const z = S.z + dz, xa = px + S.sx * 0.04, xb = px + S.sx * 0.32;
      K.box('iron', Math.min(xa, xb), 3.55, z - 0.04, Math.max(xa, xb), 3.6, z + 0.04);
      K.box('iron', Math.min(xb - S.sx * 0.12, xb + S.sx * 0.12), 3.35, z - 0.12, Math.max(xb - S.sx * 0.12, xb + S.sx * 0.12), 3.38, z + 0.12);
      K.box('lampG', Math.min(xb - S.sx * 0.1, xb + S.sx * 0.1), 3.38, z - 0.1, Math.max(xb - S.sx * 0.1, xb + S.sx * 0.1), 3.7, z + 0.1);
      K.box('iron', Math.min(xb - S.sx * 0.13, xb + S.sx * 0.13), 3.7, z - 0.13, Math.max(xb - S.sx * 0.13, xb + S.sx * 0.13), 3.78, z + 0.13);
    }
  }
  // bronze plaque beside the tower door
  K.box('bronze', XPV, 3.0, PCX + 1.45, XPV + 0.04, 3.55, PCX + 1.95);
  // lamp posts by the stair feet (photo 07)
  const LAMPS = [[13.4, -4.1], [13.4, 4.1]];
  for (const [x, z] of LAMPS) {
    K.cyl('iron', x, z, 0.15, 0, 0.55, 8, { caps: true, r1: 0.1 });
    K.cyl('iron', x, z, 0.065, 0.55, 3.55, 8, { caps: false, r1: 0.05 });
    lathe(K.b('iron'), x, z, [[0.06, 3.5], [0.16, 3.62], [0.17, 3.66]], 8, { crease: 0.5 });
    lathe(K.b('lampG'), x, z, [[0.13, 3.66], [0.19, 3.95], [0.16, 4.15]], 8, { crease: 0.5 });
    lathe(K.b('iron'), x, z, [[0.18, 4.15], [0.12, 4.3], [0.02, 4.45], [0.001, 4.5]], 8, { crease: 0.5 });
    solids.push({ poly: Wr(rect(x - 0.2, z - 0.2, x + 0.2, z + 0.2)), topY: 4.5, noNav: true });
  }

  // ================= site: concrete aprons at the stair feet, foundation beds =================
  const PADS = [], BEDS = [];
  for (const S of STAIRS) {
    const [fx0, fz0, fx1] = S.flight, [lx0, lz0, lx1, lz1] = S.land;
    const fz1 = S.flight[3];
    if (S.axis === 'z' && S.dz < 0) PADS.push(rect(XPV, fz0 - 1.6, 18.4, Math.min(lz1, fz0 + 0.2)), rect(XPV, fz0 - 1.6, lx1 + 0.4, lz1 + 0.4));
    else if (S.axis === 'z') PADS.push(rect(XPV, Math.max(lz0, fz1 - 0.2), 18.4, fz1 + 1.6), rect(XPV, lz0 - 0.4, lx1 + 0.4, fz1 + 1.6));
    else PADS.push(rect(fx0 - 1.4, lz0 - 0.4, lx1, lz1 + 0.4));
    void fx1;
  }
  for (const p of PADS) fillPoly(GK.b('conc'), p, 0.03, 1);
  const bedZ = [[-21.6, -13.4], [-4.6, 4.4], [13.0, 21.6]];
  for (const [z0, z1] of bedZ) { const b = rect(XW, z0, XW + 1.5, z1); BEDS.push(b); fillPoly(GK.b('mulch'), b, 0.035, 1); }
  for (const [z0, z1] of [[-21.6, -13.0], [13.0, 21.6]]) { const b = rect(-XW - 1.3, z0, -XW, z1); BEDS.push(b); fillPoly(GK.b('mulch'), b, 0.035, 1); }
  {
    let seed = 3;
    for (const b of BEDS) {
      const x0 = b[0][0], x1 = b[1][0], z0 = b[0][1], z1 = b[2][1], xc = (x0 + x1) / 2, nS = Math.max(2, Math.round((z1 - z0) / 1.6));
      for (let i = 0; i < nS; i++) shrubCluster(K, 'hedge', xc, z0 + ((i + 0.5) * (z1 - z0)) / nS, 0, 0.62, 0.8 + (i % 3) * 0.12, seed++);
    }
  }

  // ================= far LOD =================
  F.ringWalls('farBrick', RING.slice().reverse(), -0.3, FRIEZE, 1);
  F.band('corn', RING, FRIEZE, EAVE, 0.9, { s: 1 });
  F.hipRect('slate', -XW, -ZE, XW, ZE, EAVE, 0.22, { oh: 0.9, s: 1 });
  F.hipRing('slatep', MC, EAVE, 1.1, 3.4, { oh: 0, capMat: 'roofF' });
  F.hipRing('slatep', MP, EAVE, 1.6, 4.3, { oh: 0, capMat: 'roofF' });
  F.box('farB', TX0, EAVE - 0.3, TZ0, TX1, TE, TZ1, { skip: ['bottom'] });
  F.gableRect('slate', TX0, TZ0, TX1, TZ1, TE, TG, 'z', { oh: 0.3, gableMat: 'farB', s: 1 });
  F.gableRect('slate', TX0, TZ0, TX1, TZ1, TE, TG, 'x', { oh: 0.3, gableMat: 'farB', s: 1 });
  {
    const B = F.b('slatep'), r = 1.9, cs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let k = 0; k < 4; k++) { const a = cs[k], b = cs[(k + 1) % 4]; B.tri([TCX + a[0] * r, SPB, TCZ + a[1] * r], [TCX + b[0] * r, SPB, TCZ + b[1] * r], [TCX, SPA, TCZ], [0, 0], [4, 0], [2, 7]); }
  }
  for (const S of STAIRS) F.box('step', S.land[0], -0.3, S.land[1], S.land[2], FL1, S.land[3], { skip: ['bottom'] });

  // ================= assemble =================
  packPlain(K, F, GK);
  const near = K.group(ID + ':near'), far = F.group(ID + ':far'), always = GK.group(ID + ':ground');
  for (const m of always.children) m.castShadow = false;
  const inner = new Group(); inner.name = ID + ':local'; inner.position.set(C0, 0, C1); inner.rotation.y = TH;
  const { root } = lodRoot(ID, near, far, [0, 0], FAR, always);
  const pump = root.children.find((c) => c.name === ID + ':lod'); root.remove(pump);
  inner.add(root);
  const group = new Group(); group.name = ID; group.add(inner);
  const pump2 = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump2.frustumCulled = false; pump2.name = ID + ':lod'; pump2.position.set(C0, 0, C1);
  const forceFar = typeof location !== 'undefined' && /[?&]far=1/.test(location.search || '');
  near.visible = !forceFar; far.visible = forceFar;
  pump2.onBeforeRender = (r, sc, camera) => {
    if (camera.isPerspectiveCamera && !forceFar) { const d = Math.hypot(camera.position.x - C0, camera.position.z - C1), isFar = d > FAR + (far.visible ? -15 : 0); near.visible = !isFar; far.visible = isFar; }
  };
  group.add(pump2);

  // ================= solids / clear / masks / floor =================
  const ringW = Wr(RING);
  // Enterable Student Commons (lazy interior, lib/alt-academic-core-univ-interior.js): the footprint prism is split into
  // explicit solids: the closed north and south ends (partitions at |z| 12.05), the Commons' outer walls (open at the three
  // pavilion doors, lintels above), the roof/attic over the Commons ceiling and the tower (proxyFrom 0 keeps the far proxy
  // closed). The interior's own colliders, lights, nav and containment come from a dry pass of the plan.
  const S = (poly, o = {}) => solids.push({ poly: Wr(poly), ...o });
  const RTOP = EAVE + 2.0, DT = UI.DOOR_TOP, DH = UI.DOOR_W / 2;
  for (const sz of [-1, 1]) S(sz > 0 ? rect(-XW, UI.ZN, XW, ZE) : rect(-XW, -ZE, XW, -UI.ZN), { topY: RTOP });
  for (const sx of [-1, 1]) {
    const xo = (a, b) => (sx > 0 ? [a, b] : [-b, -a]);
    { const [a, b] = xo(UI.XI, XW); S(rect(a, -UI.ZP, b, UI.ZP), { topY: EAVE }); } // centre wall
    for (const sz of [-1, 1]) {
      const zo = (a, b) => (sz > 0 ? [a, b] : [-b, -a]);
      const [ja, jb] = xo(XW, XPV), [pa, pb] = xo(UI.XP, XPV);
      { const [za, zb] = zo(ZP0, UI.ZP); S(rect(ja, za, jb, zb), { topY: EAVE }); } // pavilion jog
      { const [za, zb] = zo(UI.ZN, ZP1); S(rect(ja, za, jb, zb), { topY: EAVE }); } // pavilion end
      const door = DOORS.find((d) => d.sx === sx && Math.sign(d.z) === sz);
      const [fa, fb] = zo(ZP0, ZP1);
      if (!door) S(rect(pa, fa, pb, fb), { topY: EAVE });
      else {
        S(rect(pa, fa, pb, door.z - DH), { topY: EAVE }); S(rect(pa, door.z + DH, pb, fb), { topY: EAVE });
        S(rect(pa, door.z - DH, pb, door.z + DH), { baseY: DT, topY: EAVE, noNav: true }); // over the doorway
      }
    }
  }
  S(rect(-XPV, -UI.ZN, XPV, UI.ZN), { baseY: UI.CL + 0.1, topY: RTOP, proxyFrom: 0 }); // attic + roof over the Commons ceiling
  S(rect(TX0, TZ0, TX1, TZ1), { baseY: EAVE, topY: TG, proxyFrom: 0 }); // tower
  // entrance landings + flights get their own colliders (shooter mode climbs solids, not floor()); step i matches floor()
  for (const St of STAIRS) {
    const [lx0, lz0, lx1, lz1] = St.land, [fx0, fz0, fx1, fz1] = St.flight;
    S(rect(lx0, lz0, lx1, lz1), { topY: FL1 });
    for (let i = 0; i < NR; i++) {
      const y = (i + 1) * RS;
      if (St.axis === 'x') S(rect(fx0 + i * TR, fz0, fx0 + (i + 1) * TR, fz1), { topY: y });
      else if (St.dz < 0) S(rect(fx0, fz0 + i * TR, fx1, fz0 + (i + 1) * TR), { topY: y });
      else S(rect(fx0, fz1 - (i + 1) * TR, fx1, fz1 - i * TR), { topY: y });
    }
  }
  const DK = createInterior({ baseY: 0, origin: [C0, C1], yaw: TH, dry: true, name: ID + '-interior' });
  runPlan(univPlan(DK, true)); // world: unsliced (colliders now)
  const dk = DK.finish();
  // world: the materials (canvas textures) ahead of the build (hotspots.js warmList), then the build in ~6 ms slices, once
  let warmM = null, building = null;
  const iwarm = () => { warmM ??= univInteriorMats(); };
  const ibuild = () => (building ??= (async () => {
    const IK = createInterior({ baseY: 0, origin: [C0, C1], yaw: TH, meshOnly: true, materials: warmM ?? univInteriorMats(), name: ID + '-interior' });
    warmM = null; await runPlan(univPlan(IK, false), 6);
    const { tris } = IK.finish();
    IK.group.userData.tris = tris;
    IK.group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    return { group: IK.group };
  })());
  solids.push(...dk.solids);
  const interior = { anchor: W(0, 0), radius: 90, show: 10, see: 50, entrances: DOORS.map((d) => [...W(d.sx * 10.6, d.z), FL1 + 1.5]), warm: iwarm, build: ibuild };
  const clear = [ringW, ...STAIRS.map((S) => Wr(rect(Math.min(S.land[0], S.flight[0]) - 0.3, Math.min(S.land[1], S.flight[1]) - 0.3, Math.max(S.land[2], S.flight[2]) + 0.3, Math.max(S.land[3], S.flight[3]) + 0.3)))];
  if (zone && Array.isArray(zone.areas) && !zone.areas.some((a) => a && a.src === ID)) {
    [...PADS, ...BEDS].forEach((p, i) => zone.areas.push({ kind: 'plaza', id: `${ID}/pad-${i}`, src: ID, poly: Wr(p) }));
  }
  const floor = (X, Z) => {
    const [x, z] = L(X, Z);
    if (Math.abs(z) > 14 || Math.abs(x) < XPV - 0.01 || Math.abs(x) > XPV + LAND + NR * TR + 0.1) return undefined;
    for (const S of STAIRS) {
      const [lx0, lz0, lx1, lz1] = S.land, [fx0, fz0, fx1, fz1] = S.flight;
      if (x >= lx0 && x <= lx1 && z >= lz0 && z <= lz1) return FL1;
      if (x >= fx0 && x <= fx1 && z >= fz0 && z <= fz1) {
        const k = S.axis === 'z' ? Math.floor((S.dz < 0 ? z - fz0 : fz1 - z) / TR) + 1 : Math.floor((x - fx0) / TR) + 1;
        return Math.min(NR, Math.max(1, k)) * RS;
      }
    }
    return undefined;
  };

  const stats = { tris: near.userData.tris + always.userData.tris, draws: near.userData.draws + always.userData.draws, trisFar: far.userData.tris + always.userData.tris, drawsFar: far.userData.draws + always.userData.draws };
  void G;
  return {
    id: ID, group, solids, interiorFog: 0.25, boxes: dk.boxes, interiorBoxes: dk.interiorBoxes, lights: dk.lights, navOpen: dk.navOpen, interior, covers: [ringW],
    clear, replaces: [OSM], footprints: [ringW], floor,
    view: { x: W(34, 2)[0], z: W(34, 2)[1] }, stats,
    noGrass: [...PADS, ...BEDS].map(Wr).concat([ringW]), // paving, beds and the (enterable) footprint: no grass tufts
  };
}

// pointed (two-centred, equilateral) arch head for a rectangular opening cut by Kit.wall(): fills the spandrels up to the apex
function pointedHead(K, Wr, { u0, u1, vs, mat, depth = 0.2, n = 8 }) {
  const w = u1 - u0, uc = (u0 + u1) / 2, R = w, h = Math.sqrt(R * R - (w / 2) ** 2), vTop = vs + h, P = Wr.P, B = K.b(mat), pts = [];
  for (let i = 0; i <= n; i++) { const u = u0 + ((w / 2) * i) / n; pts.push([u, vs + Math.sqrt(Math.max(0, R * R - (u - u1) ** 2))]); }
  const col = (ua, va, ub, vb) => { B.q(P(ua, va, 0), P(ub, vb, 0), P(ub, vTop, 0), P(ua, vTop, 0)); if (depth > 0) B.q(P(ub, vb, 0), P(ua, va, 0), P(ua, va, -depth), P(ub, vb, -depth)); };
  for (let i = 0; i < n; i++) { const [ua, va] = pts[i], [ub, vb] = pts[i + 1]; col(ua, va, ub, vb); col(2 * uc - ub, vb, 2 * uc - ua, va); }
  return { vTop };
}
// raised stone label following a pointed arch (blind frame), clipped at vMax
function pointedTrim(K, Wr, { u0, u1, vs, mat, tw = 0.1, tout = 0.04, n = 8, vMax = Infinity }) {
  const w = u1 - u0, uc = (u0 + u1) / 2, P = Wr.P, B = K.b(mat);
  const arc = (R, cu) => { const out = []; for (let i = 0; i <= n; i++) { const u = cu === u1 ? u0 - (R - w) + ((uc - (u0 - (R - w))) * i) / n : 0; out.push([u, vs + Math.sqrt(Math.max(0, R * R - (u - cu) ** 2))]); } return out; };
  const inn = arc(w, u1), out = arc(w + tw, u1);
  for (let i = 0; i < n; i++) {
    const a = inn[i], b = inn[i + 1], c = out[i + 1], d = out[i];
    if (Math.max(a[1], b[1], c[1], d[1]) > vMax) continue;
    for (const m of [1, -1]) {
      const f = (p) => [m > 0 ? p[0] : 2 * uc - p[0], p[1]];
      const [A, Bq, Cq, D] = (m > 0 ? [a, b, c, d] : [b, a, d, c]).map(f);
      B.q(P(A[0], A[1], tout), P(Bq[0], Bq[1], tout), P(Cq[0], Cq[1], tout), P(D[0], D[1], tout));
    }
  }
  // jambs of the frame down to the sill
  B.q(P(u0 - tw, 17.95, tout), P(u0, 17.95, tout), P(u0, vs, tout), P(u0 - tw, vs, tout));
  B.q(P(u1, 17.95, tout), P(u1 + tw, 17.95, tout), P(u1 + tw, vs, tout), P(u1, vs, tout));
}
// rounded-ish roll (rake / ridge moulding) from a to b ([x,y,z]), half-size r
function slantBarXYZ(K, mat, a, b, r) {
  const B = K.b(mat), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], Ld = Math.hypot(...d) || 1, t = d.map((v) => v / Ld);
  let s = [t[2], 0, -t[0]]; const ls = Math.hypot(...s) || 1; s = s.map((v) => (v / ls) * r);
  const u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]];
  const off = (p, k1, k2) => [p[0] + s[0] * k1 + u[0] * k2, p[1] + s[1] * k1 + u[1] * k2, p[2] + s[2] * k1 + u[2] * k2];
  const ring = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 0]];
  for (let i = 0; i + 1 < ring.length; i++) { const [p, q] = [ring[i], ring[i + 1]]; B.q(off(a, p[0], p[1]), off(b, p[0], p[1]), off(b, q[0], q[1]), off(a, q[0], q[1])); }
}
