// First Street Towers kit (fst-west, fst-central, fst-east; team dorms-w helper). Lives in lib/ so the hotspot glob does not register it.
// Built on the g5 kit (K = kit(id, fstMats())). One `building(spec)` call draws a whole hall from a plan description:
//  - ring: [[x, z, tag, opts]...]: the wall plan; the tag of vertex i describes the edge i -> i+1:
//      'w' punched windows on the 3.1 m grid, 'h' gabled wing head (limestone strip with one tall window per floor), 'a' arm end (two window
//      columns), 's' stair slot (full-height glazing), 'p' plain brick, 'bay' wall hidden behind a limestone bay, '-' nothing (drawn by the caller)
//      opts: { y0, top, f0 (first storey with windows), n, pitch, mg, doors: [{u, w, h, canopy}] (u from the edge centre), skip(i, j) }
//  - blocks: pitched roof blocks [{ r: [x0, z0, x1, z1], ax: 'x'|'z' (ridge direction), top (eave = wall top), slope | ridge,
//      ends: { N|S|E|W: 'g' gable | 'h' hip } (missing end = open, for blocks that run into another roof), emit: [plane keys], clip: {key: rect},
//      gwin: { key: false } }]. The roof of a block is the lower envelope of its planes (side planes + hip planes) over its rectangle grown by
//      the eave overhang; overlapping blocks make the valleys by themselves. Coplanar neighbours are avoided with emit/clip.
//  - flats [{ r, y, ph }] (flat roofs, stair connectors), bays [{ c, n, hw, sd, y0, top, floors, door }] (limestone bays), walls (upper interior
//      walls above lower roofs: [{ a, b, n, y0, top }]), pipes [[x, z, top]] (+ automatic downpipes at re-entrant corners).
// Far LOD (beyond K's FAR): façade quads with a window-grid texture aligned to the near windows, roof planes, gable triangles, bay prisms.
import { ShapeUtils, Vector2, DoubleSide } from 'three';
import { std } from './common.js';
import { canvasTex } from './g7-extras-kit.js';
import { pbr } from './g5-farwest-kit.js';
import { upN } from './g5-farwest-kit.js';
import { slate } from './alt-dorms-w-tudor.js';
import { modernMats, SU, SV } from './alt-dorms-w-modern.js';

export const BRICK = [124, 82, 74]; // smooth mauve red-brown face brick (sampled from portal / flickr-48712066906: low saturation)
const lift = (m, e) => { if (m.emissive) m.emissive.setHex(e); return m; }; // small emissive floor (sky bounce) on a material

export function fstMats(o = {}) {
  return modernMats({ brick: o.brick ?? BRICK, seed: o.seed ?? 71, far: { wall: '#7c5048', win: '#3a4550', frame: '#d9d2bf', bay: 3.1, storey: o.storey ?? 3.0, ww: 1.36, wh: 2.0, sill: 0.8 } }, {
    roof: slate({ color: 0xf0ece6, rough: 0.82, ns: 0.8 }), // mid-grey slate-look shingles (meredith-s view, tower-review)
    bronze: std({ color: 0x3a3029, roughness: 0.55, metalness: 0.4 }), // dark bronze downspouts, sconces, door frames
    fascia: std({ color: 0x2f2d2b, roughness: 0.7 }),
    stone: lift(pbr('concrete034', { color: 0xfff3da, rough: 0.8, ns: 0.35 }), 0x3a362c), // lifted so the shaded north bays still read near-white (stock3)
    stoneR: pbr('concrete034', { color: 0xc4b8a2, rough: 0.85, ns: 0.35 }), // window reveals: the same limestone, darkened for the occlusion of a deep reveal // pale buff limestone bays and trim (exponent-stock3: reads near-white)
    farB: std({ color: 0x7a4e46, roughness: 0.95 }),
    sign: std({ map: letters('First Street Towers'), color: 0xf2f2f0, alphaTest: 0.5, side: DoubleSide, roughness: 0.4, metalness: 0.15, emissive: 0x8a8a88, emissiveIntensity: 0.6 }),
    warm: std({ color: 0x2c2620, emissive: 0x6e5532, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.2 }), // lit lobby glass
    ...(o.extra ?? {}),
  });
}

// individual sans-serif letters (white metal), transparent ground
export function letters(text, { w = 2048, h = 200, font = '600 168px "Frutiger", "Myriad Pro", "Segoe UI", Helvetica, Arial, sans-serif' } = {}) {
  return canvasTex(w, h, (g) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 8, w - 20); }, { repeat: false });
}

const mirKey = { x: { E: 'W', W: 'E' }, z: { N: 'S', S: 'N' } };
// mirror a building spec (or a part of it) about x = c (axis 'x') or z = c (axis 'z')
export function mirror(spec, axis, c) {
  const k = axis === 'x' ? 0 : 1, mp = (p) => { const q = [...p]; q[k] = 2 * c - p[k]; return q; };
  const mr = (r) => (k === 0 ? [2 * c - r[2], r[1], 2 * c - r[0], r[3]] : [r[0], 2 * c - r[3], r[2], 2 * c - r[1]]);
  const mk = (o) => (o ? Object.fromEntries(Object.entries(o).map(([key, v]) => [mirKey[axis][key] ?? key, v])) : o);
  const out = { ...spec };
  if (spec.ring) out.ring = spec.ring.map((p) => { const q = mp(p.slice(0, 2)); return [q[0], q[1], ...p.slice(2)]; });
  if (spec.blocks) out.blocks = spec.blocks.map((b) => ({ ...b, r: mr(b.r), ends: mk(b.ends), emit: b.emit?.map((e) => mirKey[axis][e] ?? e), clip: b.clip ? Object.fromEntries(Object.entries(b.clip).map(([key, r]) => [mirKey[axis][key] ?? key, mr(r)])) : undefined, gwin: mk(b.gwin) }));
  if (spec.flats) out.flats = spec.flats.map((f) => ({ ...f, r: mr(f.r) }));
  if (spec.bays) out.bays = spec.bays.map((b) => ({ ...b, c: mp(b.c), n: k === 0 ? [-b.n[0], b.n[1]] : [b.n[0], -b.n[1]] }));
  if (spec.walls) out.walls = spec.walls.map((w) => ({ ...w, a: mp(w.a), b: mp(w.b), n: k === 0 ? [-w.n[0], w.n[1]] : [w.n[0], -w.n[1]] }));
  if (spec.pipes) out.pipes = spec.pipes.map((p) => [...mp(p.slice(0, 2)), ...p.slice(2)]);
  if (spec.vents) out.vents = spec.vents.map(mp);
  return out;
}

// clip convex polygon [[x,z]] to f(x,z) <= 0 for linear f = [a, b, c] (a x + b z + c)
function clipLin(poly, [a, b, c]) {
  const out = [], v = (p) => a * p[0] + b * p[1] + c;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], vp = v(p), vq = v(q);
    if (vp <= 0) out.push(p);
    if ((vp < 0 && vq > 0) || (vp > 0 && vq < 0)) { const t = vp / (vp - vq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}
const clipRect = (poly, r) => [[-1, 0, r[0]], [1, 0, -r[2]], [0, -1, r[1]], [0, 1, -r[3]]].reduce((p, l) => (p.length ? clipLin(p, l) : p), poly);
const polyArea = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const [x0, z0] = r[i], [x1, z1] = r[(i + 1) % r.length]; s += x0 * z1 - x1 * z0; } return s / 2; };
const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

// bay half-profile (u along the wall from the bay centre, o outward), for a 4.25 m half-width bay: pier, glazed facet, fin, centre panel
const BAY = [[-4.25, 0, 'p'], [-4.1, 1.0, 'p'], [-3.5, 1.1, 'p'], [-3.3, 0.38, 'g'], [-1.15, 0.96, 'f'], [-1.35, 1.7, 'f'], [-0.8, 1.85, 'f'], [-0.63, 1.31, 'c']];

export function fstKit(K, P) {
  const { B, F } = K;
  const OV = P.ov ?? 0.3, Y0 = P.y0 ?? -0.4, FL = P.floors, ST = P.storey ?? 3.0;
  const shift = (f, d) => ({ ...f, P: (s, y, o = 0) => f.P(s, y, o + d) });
  // quad with a wanted facing (normal hint [x,y,z])
  const qd = (buf, a, b, c, d, n, uvs) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) buf.q(d, c, b, a, 1, 1, uvs && [uvs[3], uvs[2], uvs[1], uvs[0]]); else buf.q(a, b, c, d, 1, 1, uvs); };
  // polygon (with holes) in a face's (s, y) plane at offset o; flip = face inward
  const faceShape = (buf, f, outer, holes = [], o = 0, su = SU, sv = SV, flip = false) => {
    const tr = ShapeUtils.triangulateShape(outer.map(([s, y]) => new Vector2(s, y)), holes.map((h) => h.map(([s, y]) => new Vector2(s, y))));
    const all = [...outer, ...holes.flat()];
    for (const t of tr) {
      let [a, b, c] = t.map((i) => all[i]); const ar = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if ((ar < 0) !== flip) [b, c] = [c, b];
      buf.tri(f.P(a[0], a[1], o), f.P(b[0], b[1], o), f.P(c[0], c[1], o), [a[0] * su, a[1] * sv], [b[0] * su, b[1] * sv], [c[0] * su, c[1] * sv]);
    }
  };
  const rectHole = (s0, y0, s1, y1) => [[s0, y0], [s0, y1], [s1, y1], [s1, y0]];
  // far quad with the window texture aligned to the near grid (window centre at s = st + k * pitch)
  const farQuad = (buf, f, s0, y0, s1, y1, st = 0, pitch = 3.1) => { const u = (s) => (s - st) / pitch + 0.5, v = (y) => y / ST; buf.q(f.P(s0, y0), f.P(s1, y0), f.P(s1, y1), f.P(s0, y1), 1, 1, [[u(s0), v(y0)], [u(s1), v(y0)], [u(s1), v(y1)], [u(s0), v(y1)]]); };

  // ---------------------------------------------------------------- windows
  // standard punched window: glass 1.1 x 1.75 at FFL + 0.85, flat limestone surround (jambs, head, sill), white 2 x 3 sash
  const W = { w: 1.1, h: 1.75, sill: 0.85 };
  const punch = (f, c, F, holes, o = {}) => {
    const w = o.w ?? W.w, h = o.h ?? W.h, y = F + (o.sill ?? W.sill), s0 = c - w / 2, s1 = c + w / 2, y1 = y + h, fs = o.face ?? f;
    holes.push([s0, y, s1, y1]);
    K.win(fs, s0, y, s1, y1, { dep: (o.dep ?? 0.22) + (o.lift ?? 0), reveal: B.stoneR, frame: B.sash, fw: 0.06, fd: 0.04, cols: o.cols ?? 2, rows: (o.rows ?? [0.36, 0.68]).map((t) => y + h * t), flatFrame: true, tint: [0.2, 0.25, 0.3], blinds: 0.4 });
    const j = o.jamb ?? 0.13, sb = B.stone, d = o.lift ?? 0;
    K.blk(sb, fs, s0 - j, y, s0, y1, -0.02 - d, 0.06); K.blk(sb, fs, s1, y, s1 + j, y1, -0.02 - d, 0.06);
    K.blk(sb, fs, s0 - j - 0.03, y1, s1 + j + 0.03, y1 + (o.head ?? 0.26), -0.02 - d, 0.085); // limestone lintel
    K.blk(sb, fs, s0 - j - 0.06, y - 0.14, s1 + j + 0.06, y, -0.02 - d, 0.11); // projecting sill
  };
  // glazed aluminium door set with transom (dark bronze frames)
  const door = (f, c, w, h, holes, o = {}) => {
    holes.push([c - w / 2, 0, c + w / 2, h]);
    const cols = o.cols ?? Math.max(2, Math.round(w / 0.95));
    K.win(f, c - w / 2, 0, c + w / 2, h, { dep: o.dep ?? 0.2, reveal: o.reveal ?? B.stone, frame: B.bronze, fw: 0.07, fd: 0.05, cols, rows: [Math.min(h - 0.5, 2.3)], tint: [0.16, 0.18, 0.2], blinds: 0 });
    for (let i = 0; i < cols; i++) { const s = c - w / 2 + (w * (i + 0.5)) / cols; K.blk(B.steel, f, s - 0.2, 1.0, s + 0.2, 1.05, -(o.dep ?? 0.2) + 0.02, -(o.dep ?? 0.2) + 0.09); }
    if (o.canopy) { const cd = o.canopy; K.blk(B.coping, f, c - w / 2 - 0.6, h + 0.25, c + w / 2 + 0.6, h + 0.45, -0.02, cd); K.blk(B.fascia, f, c - w / 2 - 0.6, h + 0.18, c + w / 2 + 0.6, h + 0.25, cd - 0.08, cd); }
    if (o.pad !== false) { const pts = [f.P(c - w / 2 - 0.8, 0), f.P(c + w / 2 + 0.8, 0), f.P(c + w / 2 + 0.8, 0, 2.2), f.P(c - w / 2 - 0.8, 0, 2.2)].map((p) => [p[0], p[2]]); K.fillPoly(B.conc, pts, 0.07, 0.3); }
  };

  // ---------------------------------------------------------------- façade edges
  const bands = (f, s0, s1, y0, top, o = {}) => {
    const e = 0.06;
    if (y0 < 0.3 && o.base !== false) K.blk(B.stone, f, s0 - 0.04, y0, s1 + 0.04, 0.55, -0.02, 0.04);
    const f1 = FL[1]; if (o.band !== false && f1 > y0 + 0.5 && f1 + 0.5 < top) K.blk(B.stone, f, s0 - e, f1 + 0.15, s1 + e, f1 + 0.42, -0.02, 0.045);
    if (o.cornice !== false) K.blk(B.stone, f, s0 - 0.09, top - 0.42, s1 + 0.09, top, -0.02, 0.09);
  };
  const edge = (a, b, nOut, tag, o = {}, top) => {
    const f = K.face(a, b, nOut), L = f.L, y0 = o.y0 ?? Y0; top = o.top ?? top;
    if (tag === '-' || L < 0.05) return { f };
    if (tag === 'bay') { if (o.bayTop && o.bayTop < top) { K.wall(B.brick, f, 0, o.bayTop, L, top, [], SU, SV); K.blk(B.stone, f, -0.09, top - 0.42, L + 0.09, top, -0.02, 0.09); } F.farB && K.quad(F.farB, f, 0, y0, L, top); return { f }; }
    const holes = [], floors = FL.map((F0, j) => [F0, j]).filter(([F0, j]) => j >= (o.f0 ?? 0) && F0 + 2.75 <= top && F0 >= y0 - 0.01);
    let st = 0, pitch = o.pitch ?? 3.1, n = 0;
    const doors = o.doors ?? [];
    const dHit = (c, j) => j === 0 && doors.some((d) => Math.abs(L / 2 + (d.u ?? 0) - c) < (d.w ?? 2) / 2 + 0.75);
    if (tag === 'w' || tag === 'a') {
      const mg = o.mg ?? 0.85;
      if (tag === 'a') { n = 2; pitch = o.pitch ?? 3.1; } else n = o.n ?? Math.max(0, Math.floor((L - 2 * mg - 1.36) / pitch) + 1);
      if (n === 1 && !o.n && L < 2.6) n = 0;
      st = L / 2 - ((n - 1) * pitch) / 2;
      for (const [F0, j] of floors) for (let i = 0; i < n; i++) { const c = st + i * pitch; if (o.skip?.(i, j, n) || dHit(c, j)) continue; punch(f, c, F0, holes); }
      // peek: the storey below y0 whose window heads show above a lower roof (Central's mid bar above the community base)
      if (o.peek) for (const F0 of FL.filter((F1) => F1 < y0 - 0.01 && F1 + W.sill + W.h > y0 + 0.35)) for (let i = 0; i < n; i++) { const c = st + i * pitch, ya = y0 + 0.05; punch(f, c, ya - W.sill, holes, { sill: W.sill, h: F0 + W.sill + W.h - ya, rows: [0.5] }); }
    } else if (tag === 'h' && o.plain) { // gabled head with one column of wide paired windows and brick corner piers (Central's heads, exponent-stock2)
      const c = L / 2;
      for (const [F0, j] of floors) { if (dHit(c, j)) continue; punch(f, c, F0, holes, { w: 1.55, h: 1.9, sill: 0.75, cols: 2, rows: [0.33, 0.5, 0.75] }); }
      for (const u of o.flank ?? []) for (const [F0, j] of floors) { if (dHit(c + u, j)) continue; punch(f, c + u, F0, holes); }
      const pw = o.pw ?? 0.95; for (const [s0, s1] of [[0, pw], [L - pw, L]]) K.blk(B.brick, f, s0, y0, s1, top - 0.42, -0.02, 0.16, SU, SV);
    } else if (tag === 'h') { // limestone strip with one tall window per floor
      const c = L / 2, hw = o.sw ?? 0.95, fs = shift(f, 0.1);
      const sh = [];
      for (const [F0, j] of floors) { if (dHit(c, j)) continue; const y = F0 + 0.55, h = 2.3; sh.push([c - 0.6, y, c + 0.6, y + h]); }
      K.wall(B.stone, fs, c - hw, y0, c + hw, top - 0.42, sh, 0.5, 0.5);
      for (const s of [c - hw, c + hw]) { const sg = s < c ? -1 : 1; qd(B.stone, f.P(s, y0, 0), f.P(s, y0, 0.1), f.P(s, top - 0.42, 0.1), f.P(s, top - 0.42, 0), [...[f.n[0] * 0 + f.e[0] * sg, 0, f.e[1] * sg]]); }
      for (const [s0, y, s1, y1] of sh) {
        holes.push([s0, y, s1, y1]);
        K.win(fs, s0, y, s1, y1, { dep: 0.22, reveal: B.stoneR, frame: B.sash, fw: 0.055, fd: 0.03, cols: 2, rows: [y + 0.62, y + 1.35, y + 1.85], flatFrame: true, tint: [0.2, 0.25, 0.3], blinds: 0.35 });
        K.blk(B.stone, fs, s0 - 0.08, y - 0.14, s1 + 0.08, y, -0.02, 0.06); K.blk(B.stone, fs, s0 - 0.06, y1, s1 + 0.06, y1 + 0.12, -0.02, 0.03);
      }
      for (const [F0, j] of floors) if (j > 0) K.blk(B.stone, fs, c - hw - 0.02, F0 + 0.1, c + hw + 0.02, F0 + 0.3, -0.02, 0.05);
      n = 0;
      // flanking windows when the head is wide enough
      if (o.flank) for (const [F0, j] of floors) for (const u of o.flank) { if (dHit(c + u, j)) continue; punch(f, c + u, F0, holes); }
    } else if (tag === 's') { // stair slot: full-height glazing between brick piers
      const w = Math.min(L - 1.2, o.sw ?? 1.9), c = L / 2, ya = o.door ? 3.0 : 0.6, yb = top - 0.9;
      if (w > 0.6) {
        holes.push([c - w / 2, ya, c + w / 2, yb]);
        const rows = FL.filter((F0) => F0 > ya + 0.5 && F0 < yb - 0.5).flatMap((F0) => [F0 - 0.25, F0 + 0.35]);
        const spandrel = []; for (let k = 1; k < rows.length; k += 2) spandrel.push(k);
        K.curtain(f, c - w / 2, ya, c + w / 2, yb, { dep: 0.15, xs: [c - w / 2, c, c + w / 2], rows, spandrel, sbuf: B.stone, mbuf: B.sash, mw: 0.07, md: 0.08, reveal: B.stone, blinds: 0, tint: [0.18, 0.22, 0.26] });
        K.blk(B.stone, f, c - w / 2 - 0.12, yb, c + w / 2 + 0.12, yb + 0.25, -0.02, 0.06);
        if (o.door) door(f, c, Math.min(w, 1.9), 2.6, holes, { canopy: 1.2 });
      }
    }
    for (const d of doors) door(f, L / 2 + (d.u ?? 0), d.w ?? 2.0, d.h ?? 2.7, holes, d);
    K.wall(B.brick, f, 0, y0, L, top, holes, SU, SV);
    bands(f, 0, L, y0, top, o);
    if (F.farW) { if ((tag === 'w' || tag === 'a') && n > 0) { farQuad(F.farW, f, 0, y0, L, top, st, pitch); } else K.quad(F.farB, f, 0, y0, L, top); }
    return { f, n, st, pitch };
  };

  // ---------------------------------------------------------------- roofs
  const blockPlanes = (bk) => {
    const [x0, z0, x1, z1] = bk.r, ax = bk.ax, top = bk.top, hw = ax === 'z' ? (x1 - x0) / 2 : (z1 - z0) / 2, sl = bk.slope ?? (bk.ridge ? (bk.ridge - top) / hw : P.slope);
    const ends = bk.ends ?? {}, pl = {};
    if (ax === 'z') { pl.W = [sl, 0, top - sl * x0]; pl.E = [-sl, 0, top + sl * x1]; if (ends.N === 'h') pl.N = [0, sl, top - sl * z0]; if (ends.S === 'h') pl.S = [0, -sl, top + sl * z1]; }
    else { pl.N = [0, sl, top - sl * z0]; pl.S = [0, -sl, top + sl * z1]; if (ends.W === 'h') pl.W = [sl, 0, top - sl * x0]; if (ends.E === 'h') pl.E = [-sl, 0, top + sl * x1]; }
    const grow = (k) => (pl[k] ? OV : 0);
    const R = [x0 - grow('W'), z0 - grow('N'), x1 + grow('E'), z1 + grow('S')];
    return { pl, R, sl, hw, top, ridge: top + sl * hw };
  };
  const roofH = (bk, x, z) => { const { pl } = blockPlanes(bk); return Math.min(...Object.values(pl).map(([a, b, c]) => a * x + b * z + c)); };
  const roofBlock = (bk, all) => {
    const { pl, R, sl, top } = blockPlanes(bk), keys = Object.keys(pl), k2 = Math.sqrt(1 + sl * sl);
    for (const k of keys) {
      if (bk.emit && !bk.emit.includes(k)) continue;
      let poly = [[R[0], R[1]], [R[2], R[1]], [R[2], R[3]], [R[0], R[3]]];
      for (const j of keys) if (j !== k) { const [a, b, c] = pl[k], [d, e, g] = pl[j]; poly = poly.length ? clipLin(poly, [a - d, b - e, c - g]) : poly; }
      if (bk.clip?.[k]) poly = clipRect(poly, bk.clip[k]);
      if (poly.length < 3 || Math.abs(polyArea(poly)) < 1e-3) continue;
      const [a, b, c] = pl[k], gl = Math.hypot(a, b) || 1, g = [a / gl, b / gl], t = [-g[1], g[0]];
      const V = poly.map(([x, z]) => [x, a * x + b * z + c, z]), UV = poly.map(([x, z]) => [(x * t[0] + z * t[1]) * 0.5, (x * g[0] + z * g[1]) * k2 * 0.5]);
      for (let i = 1; i + 1 < V.length; i++) {
        let tri = [V[0], V[i], V[i + 1]], uv = [UV[0], UV[i], UV[i + 1]];
        if (upN(...tri) < 0) { tri = [tri[0], tri[2], tri[1]]; uv = [uv[0], uv[2], uv[1]]; }
        B.roof.tri(...tri, ...uv); F.roof.tri(...tri, ...uv);
      }
    }
    // fascia + boxed soffit along the eaves (skipped where a block of equal or greater height covers the eave)
    const [x0, z0, x1, z1] = bk.r, yo = top - OV * sl, others = all.filter((o) => o !== bk && o.top >= top - 0.01).map((o) => blockPlanes(o).R);
    const sides = { W: [[R[0], R[1]], [R[0], R[3]], [x0, R[1]], [x0, R[3]], [-1, 0]], E: [[R[2], R[1]], [R[2], R[3]], [x1, R[1]], [x1, R[3]], [1, 0]], N: [[R[0], R[1]], [R[2], R[1]], [R[0], z0], [R[2], z0], [0, -1]], S: [[R[0], R[3]], [R[2], R[3]], [R[0], z1], [R[2], z1], [0, 1]] };
    for (const k of keys) {
      if (bk.fascia === false || bk.noFascia?.includes(k)) continue;
      const [p0, p1, w0, w1, n] = sides[k], horiz = k === 'N' || k === 'S', c = horiz ? 0 : 1, lo = p0[c], hi = p1[c];
      let segs = [[lo, hi]];
      const cl = bk.clip?.[k]; if (cl) segs = [[Math.max(lo, horiz ? cl[0] : cl[1]), Math.min(hi, horiz ? cl[2] : cl[3])]];
      for (const r of others) {
        const fixed = horiz ? p0[1] : p0[0], inside = horiz ? fixed > r[1] - 0.01 && fixed < r[3] + 0.01 : fixed > r[0] - 0.01 && fixed < r[2] + 0.01;
        if (!inside) continue; const ra = horiz ? r[0] : r[1], rb = horiz ? r[2] : r[3];
        segs = segs.flatMap(([s, e]) => (rb <= s || ra >= e ? [[s, e]] : [...(ra > s ? [[s, ra]] : []), ...(rb < e ? [[rb, e]] : [])]));
      }
      for (const [s, e] of segs) {
        if (e - s < 0.05) continue;
        const P0 = horiz ? [s, p0[1]] : [p0[0], s], P1 = horiz ? [e, p0[1]] : [p0[0], e], Q0 = horiz ? [s, w0[1]] : [w0[0], s], Q1 = horiz ? [e, w0[1]] : [w0[0], e];
        qd(B.fascia, [P0[0], yo - 0.22, P0[1]], [P1[0], yo - 0.22, P1[1]], [P1[0], yo + 0.02, P1[1]], [P0[0], yo + 0.02, P0[1]], [n[0], 0, n[1]]);
        qd(B.fascia, [P0[0], yo - 0.22, P0[1]], [P1[0], yo - 0.22, P1[1]], [Q1[0], yo - 0.22, Q1[1]], [Q0[0], yo - 0.22, Q0[1]], [0, -1, 0]);
      }
    }
  };
  // coped brick gable on a block end
  const gable = (bk, key, o = {}) => {
    const { top, ridge } = blockPlanes(bk), [x0, z0, x1, z1] = bk.r;
    const ln = { N: [[x0, z0], [x1, z0], [0, -1]], S: [[x0, z1], [x1, z1], [0, 1]], W: [[x0, z0], [x0, z1], [-1, 0]], E: [[x1, z0], [x1, z1], [1, 0]] }[key];
    const f = K.face(ln[0], ln[1], ln[2]), L = f.L, sr = L / 2, cp = 0.32, t = 0.38, gh = ridge - top;
    const outer = [[0, top], [L, top], [L, top + cp], [sr, ridge + cp], [0, top + cp]];
    const holes = [];
    const gw = o.win ?? true;
    if (gw) { const ww = gw.w ?? 0.95, wy = top + (gw.y ?? Math.max(0.45, gh * 0.08)), wh = gw.h ?? Math.min(1.5, gh * 0.24); holes.push(rectHole(sr - ww / 2, wy, sr + ww / 2, wy + wh));
      K.win(f, sr - ww / 2, wy, sr + ww / 2, wy + wh, { dep: 0.12, reveal: B.stone, frame: B.sash, fw: 0.055, cols: 2, rows: [wy + wh * 0.5], flatFrame: true, tint: [0.2, 0.25, 0.3], blinds: 0.2 });
      K.blk(B.stone, f, sr - ww / 2 - 0.12, wy - 0.12, sr + ww / 2 + 0.12, wy, -0.02, 0.06); K.blk(B.stone, f, sr - ww / 2 - 0.1, wy + wh, sr + ww / 2 + 0.1, wy + wh + 0.16, -0.02, 0.04);
      for (const s of [sr - ww / 2 - 0.1, sr + ww / 2]) K.blk(B.stone, f, s, wy, s + 0.1, wy + wh, -0.02, 0.03); }
    faceShape(B.brick, f, outer, holes, 0);
    faceShape(B.brick, f, [[0, top], [L, top], [L, top + cp], [sr, ridge + cp], [0, top + cp]], [], -t, SU, SV, true);
    // rake copings, kneelers, apex
    const rake = (a, b) => { const h = 0.16, oF = 0.07, oB = -t - 0.05, pa = (o2, dy) => f.P(a[0], a[1] + dy, o2), pb = (o2, dy) => f.P(b[0], b[1] + dy, o2);
      qd(B.stone, pa(oF, h), pb(oF, h), pb(oB, h), pa(oB, h), [0, 1, 0]); qd(B.stone, pa(oF, -0.02), pb(oF, -0.02), pb(oF, h), pa(oF, h), [f.n[0], 0, f.n[1]]); qd(B.stone, pa(oB, -0.02), pb(oB, -0.02), pb(oB, h), pa(oB, h), [-f.n[0], 0, -f.n[1]]);
      qd(B.stone, pa(oF, -0.02), pb(oF, -0.02), pb(oB, -0.02), pa(oB, -0.02), [0, -1, 0]); };
    rake([-0.05, top + cp], [sr, ridge + cp]); rake([sr, ridge + cp], [L + 0.05, top + cp]);
    for (const s of [0, L]) { const sg = s ? -1 : 1, a = Math.min(s, s + sg * 0.55), b = Math.max(s, s + sg * 0.55), e = s ? 0.12 : -0.12; K.blk(B.stone, f, a + (s ? 0 : e), top - 0.42, b + (s ? e : 0), top + cp + 0.32, -t - 0.06, 0.1); qd(B.stone, f.P(a, top - 0.42, -t - 0.06), f.P(b, top - 0.42, -t - 0.06), f.P(b, top + cp + 0.32, -t - 0.06), f.P(a, top + cp + 0.32, -t - 0.06), [-f.n[0], 0, -f.n[1]]); }
    K.blk(B.stone, f, sr - 0.28, ridge + cp - 0.1, sr + 0.28, ridge + cp + 0.32, -t - 0.06, 0.1);
    // two thin stone bands across the triangle
    for (const fr of o.bands ?? [0.36, 0.6]) { const yb = top + cp + gh * fr, k = (yb + 0.12 - top - cp) / gh, sa = sr * k + 0.08, sb = L - sr * k - 0.08; if (sb > sa) K.blk(B.stone, f, sa, yb, sb, yb + 0.12, -0.02, 0.05); }
    F.farB.tri(...[f.P(0, top), f.P(L, top), f.P(sr, ridge + cp)].map((p) => p), [0, 0], [1, 0], [0.5, 1]);
    return f;
  };

  // ---------------------------------------------------------------- limestone bay
  const bay = (bs) => {
    const hw = bs.hw ?? 4.25, kU = hw / 4.25, kO = bs.sd ?? 1, n = bs.n, e = [-n[1], n[0]], c = bs.c, y0 = bs.y0 ?? Y0, top = bs.top;
    const half = BAY.map(([u, o, t]) => [u * kU, o * kO, t]);
    const prof = [...half, ...half.slice().reverse().map(([u, o], i, arr) => [-u, o, i + 1 < arr.length ? arr[i + 1][2] : 'p'])];
    const Wp = (u, o) => [c[0] + e[0] * u + n[0] * o, c[1] + e[1] * u + n[1] * o];
    const poly = prof.map(([u, o]) => Wp(u, o));
    const dts = { p: 0.4, g: 0, f: 0.8, c: 0.55 };
    const floors = (bs.floors ?? FL).filter((F0) => (F0 >= y0 - 0.01 || (bs.peek && F0 + 2.85 > y0 + 0.4)) && F0 + 2.6 < top);
    for (let i = 0; i + 1 < prof.length; i++) {
      const A = poly[i], Bq = poly[i + 1], typ = prof[i][2], mx = (A[0] + Bq[0]) / 2, mz = (A[1] + Bq[1]) / 2;
      let nn = [Bq[1] - A[1], -(Bq[0] - A[0])]; const l = Math.hypot(nn[0], nn[1]); if (l < 1e-3) continue; nn = [nn[0] / l, nn[1] / l];
      if (inPoly(mx + nn[0] * 0.02, mz + nn[1] * 0.02, poly)) nn = [-nn[0], -nn[1]];
      const f = K.face(A, Bq, nn), L = f.L, holes = [], yt = top + dts[typ];
      if (typ === 'g') {
        const mg = 0.1, mul = 0.16, ww = (L - 2 * mg - mul) / 2;
        for (const F0 of floors) {
          const isDoor = bs.door && F0 < 0.5, ya = isDoor ? 0 : Math.max(F0 + 0.42, y0 + 0.05), yb = isDoor ? 2.85 : F0 + 2.92;
          for (const s of [mg, mg + ww + mul]) {
            holes.push([s, ya, s + ww, yb]);
            if (isDoor) K.win(f, s, ya, s + ww, yb, { dep: 0.18, reveal: B.stone, frame: B.bronze, fw: 0.07, cols: 1, rows: [2.25], tint: [0.15, 0.17, 0.19], blinds: 0 });
            else K.win(f, s, ya, s + ww, yb, { dep: 0.32, reveal: B.stoneR, frame: B.sash, fw: 0.05, fd: 0.03, cols: 2, rows: [ya + (yb - ya) * 0.34, ya + (yb - ya) * 0.75], flatFrame: true, tint: [0.2, 0.25, 0.3], blinds: 0.35 });
          }
          if (!isDoor) { K.blk(B.stone, f, -0.02, F0 + 0.3, L + 0.02, F0 + 0.42, -0.02, 0.16); K.blk(B.stone, f, -0.02, F0 - 0.08, L + 0.02, F0 + 0.02, -0.02, 0.07); } // spandrel: sill drip + head band
          if (isDoor && bs.canopy !== false) { // flat canopy over the doors, two tie rods
            const cv = [f.P(-0.05, 0, 0), f.P(L + 0.05, 0, 0), f.P(L + 0.05, 0, 1.6), f.P(-0.05, 0, 1.6)].map((p) => [p[0], p[2]]);
            K.prism(B.coping, cv, 3.15, 3.38, 1, 1, { bottom: true });
            for (const s of [0.25, L - 0.25]) { const p = f.P(s, 4.1, 0), q = f.P(s, 3.38, 1.5); K.cyl(B.steel, (p[0] + q[0]) / 2, (p[2] + q[2]) / 2, 0.025, 3.38, 4.1, 4); }
            K.fillPoly(B.conc, [f.P(-0.6, 0, 0), f.P(L + 0.6, 0, 0), f.P(L + 0.6, 0, 3.2), f.P(-0.6, 0, 3.2)].map((p) => [p[0], p[2]]), 0.07, 0.3);
          }
        }
      } else if (typ === 'c' || typ === 'f') {
        for (const F0 of floors) if (F0 > 0.5) K.blk(B.stone, f, -0.02, F0 + 0.28, L + 0.02, F0 + 0.42, -0.02, typ === 'c' ? 0.11 : 0.08);
      }
      K.wall(B.stone, f, 0, y0, L, top, holes, 0.5, 0.5);
      if (y0 < 0.3) K.blk(B.stone, f, -0.03, y0, L + 0.03, 0.55, -0.02, 0.05);
      K.blk(B.stone, f, -0.06, top - 0.18, L + 0.06, top, -0.02, 0.06);
      if (yt > top + 0.01) { K.wall(B.stone, f, 0, top, L, yt, [], 0.5, 0.5); K.quad(B.stone, f, L, top, 0, yt, -0.3, 0.5, 0.5); K.blk(B.stone, f, -0.04, yt, L + 0.04, yt + 0.12, -0.34, 0.05); qd(B.stone, f.P(-0.04, yt, -0.34), f.P(L + 0.04, yt, -0.34), f.P(L + 0.04, yt + 0.12, -0.34), f.P(-0.04, yt + 0.12, -0.34), [-f.n[0], 0, -f.n[1]]); }
      else K.blk(B.stone, f, -0.05, top, L + 0.05, top + 0.12, -0.3, 0.06);
    }
    K.fillPoly(B.membrane, poly, top + 0.02, 0.5);
    K.prism(F.stone, poly, y0, top, 0.5, 0.5);
    return { poly };
  };

  // ---------------------------------------------------------------- small parts
  const pipe = (x, z, top, y0 = 0) => { K.box(B.bronze, x - 0.065, y0, z - 0.065, x + 0.065, top - 0.35, z + 0.065, 1); K.box(B.bronze, x - 0.13, top - 0.55, z - 0.13, x + 0.13, top - 0.25, z + 0.13, 1); K.box(B.bronze, x - 0.09, y0, z - 0.09, x + 0.09, y0 + 0.4, z + 0.09, 1); };
  const vent = (x, z, y) => { K.cyl(B.fascia, x, z, 0.07, y - 0.3, y + 0.45, 6); K.cyl(B.fascia, x, z, 0.1, y + 0.45, y + 0.5, 6); };
  const flat = (fl) => { const [x0, z0, x1, z1] = fl.r, ring = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; K.flatRoof(ring, fl.y, { ph: fl.ph ?? 0.55, t: 0.25, cop: 'stone', copO: 0.06 }); };

  // ---------------------------------------------------------------- whole building
  const building = (sp) => {
    const ring = sp.ring, n = ring.length, sg = polyArea(ring.map((p) => [p[0], p[1]])) > 0 ? 1 : -1, blocks = sp.blocks ?? [];
    const topAt = (x, z) => { let t = -1; for (const bk of blocks) { const [x0, z0, x1, z1] = bk.r; if (x > x0 - 0.01 && x < x1 + 0.01 && z > z0 - 0.01 && z < z1 + 0.01) t = Math.max(t, bk.top); } return t > 0 ? t : sp.top; };
    const edges = [];
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-3) continue;
      const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], nOut = [d[1] * sg, -d[0] * sg], mx = (a[0] + b[0]) / 2 - nOut[0] * 0.3, mz = (a[1] + b[1]) / 2 - nOut[1] * 0.3;
      const o = a[3] ?? {}, top = o.top ?? topAt(mx, mz);
      edges.push({ a, b, nOut, L, top, tag: a[2] ?? 'w', ...edge([a[0], a[1]], [b[0], b[1]], nOut, a[2] ?? 'w', o, top) });
    }
    for (const bk of blocks) { roofBlock(bk, blocks); for (const [k, v] of Object.entries(bk.ends ?? {})) if (v === 'g') gable(bk, k, { win: bk.gwin?.[k] ?? true, bands: bk.gbands }); }
    for (const fl of sp.flats ?? []) flat(fl);
    for (const bs of sp.bays ?? []) bay(bs);
    for (const w of sp.walls ?? []) { const f = K.face(w.a, w.b, w.n); K.wall(B.brick, f, 0, w.y0, f.L, w.top, [], SU, SV); K.blk(B.stone, f, -0.09, w.top - 0.42, f.L + 0.09, w.top, -0.02, 0.09); }
    // downpipes: re-entrant corners of the plan (both walls long), plus the spec's list
    for (let i = 0; i < edges.length; i++) {
      const e0 = edges[i], e1 = edges[(i + 1) % edges.length]; if (e0.b !== e1.a || e0.L < 1.6 || e1.L < 1.6) continue;
      const d0 = [(e0.b[0] - e0.a[0]) / e0.L, (e0.b[1] - e0.a[1]) / e0.L], d1 = [(e1.b[0] - e1.a[0]) / e1.L, (e1.b[1] - e1.a[1]) / e1.L], cr = (d0[0] * d1[1] - d0[1] * d1[0]) * sg;
      if (cr >= -0.3 || ['s', 'bay', '-'].includes(e0.tag) || ['s', 'bay', '-'].includes(e1.tag)) continue;
      const t = Math.min(e0.top, e1.top); if (t < 8) continue;
      pipe(e0.b[0] + (e0.nOut[0] + e1.nOut[0]) * 0.16, e0.b[1] + (e0.nOut[1] + e1.nOut[1]) * 0.16, t);
    }
    for (const [x, z, t] of sp.pipes ?? []) pipe(x, z, t);
    for (const [x, z] of sp.vents ?? []) { const bk = blocks.find((b) => x > b.r[0] && x < b.r[2] && z > b.r[1] && z < b.r[3]); if (bk) vent(x, z, Math.max(...blocks.filter((b) => x > b.r[0] - 0.3 && x < b.r[2] + 0.3 && z > b.r[1] - 0.3 && z < b.r[3] + 0.3).map((b) => roofH(b, x, z)))); }
    return { edges };
  };

  return { building, edge, bay, gable, roofBlock, blockPlanes, roofH, punch, door, pipe, vent, flat, faceShape, shift, qd, farQuad, bands, rectHole };
}
