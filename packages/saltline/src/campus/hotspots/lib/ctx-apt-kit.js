// Chauncey-side building kit (team context): one parametric exterior for the modern apartment blocks north of campus (Verve, hub,
// Rise, Campus Edge ...) and the brick civic blocks (Dauch). Lives in lib/ so the hotspot glob does not register it. Built on the
// g5 kit (lib/g5-farwest-kit.js): geometry merged per material, near/far swap at 170 m, solids = the mass rings.
//
//   export const build = () => building('verve', {
//     mats: { brick: brick([170, 98, 62]), grey: panel('#c9cbcb') ... },      // name -> { m, su, sv } (helpers below)
//     far: { wall, win, bay, storey },                                         // far-LOD facade (farTex)
//     masses: [{ ring, top, fh, bay, pod: { h, mat, store }, mat, win, style(c), courtyard, roof, bands }],
//     entrances: [{ at: [x, z], w, sign, canopy }], site: { apron, shrubs, trees, lamps }, replaces: ['way/...'],
//   });
//
// A mass is a vertical prism of storeys on a ring (any winding). Each face is cut into bays of ~`bay` m; style(c) picks per bay
// { mat, o (proud m), win: false | {w, h, sill, cols, n}, curtain, balc, wins: [{y0, y1, w, arch, cols, rows}] } from
// c = { fi, i, n, L, s0, s1, mid: [x, z], f, inner, j0 }. Faces that touch another mass of the same building are drawn only above
// that mass's top (wings sharing a split line, a podium deck between towers). `courtyard: d` hollows the mass d m in from the
// ring (inner walls rise from the podium top, a deck with a pool sits on the podium).
// pod.store may be a function (f) => bool (storefront glazing on some podium faces only, f.n = outward normal).
// curtain.y0: glass only from y0 up; below it the bay is wall with the bay's `wins` (y1 < y0) punched in (arches allowed).
// roof: { pitch: rise, mat: 'shingle', gable: bool, over: 0.45 } puts a hip (or gable) roof on a 4-point ring.
// extra(K, { B, F, uv }) runs before finish for free-form geometry (S.mats entries are available as B.<name> / F.<name>).
// Terrain: modules call useTerrain(G) right before building(); the building then places itself (terrainAware): base = median
// terrain round the mass rings, a pad (hull of the masses + apron + 0.3 m, plus any S.pad polygons) is flattened to it with a
// 2.5 m blend, a concrete plinth skirt runs down to the lowest ground under the walls, and trees sit on the terrain. This replaces
// the loader's axis-aligned bbox pad, which cut pits and cliffs into the Chauncey hillside where rotated blocks overlapped.
import { Path, Shape, ShapeGeometry, ShapeUtils, Vector2 } from 'three';
import { kit, farTex, upN } from './g5-farwest-kit.js';
import { DoubleSide } from 'three';
import { shingleTex } from './g4-west-kit.js';
import { std, inPoly, distSeg } from './common.js';
import { brickTex } from './alt-dorms-w-tudor.js';
import { buildWalkTrees } from '../../env/trees.js';
import { BoxGeometry, Mesh, MeshBasicMaterial } from 'three';
import { panelTex } from './alt-dorms-w-fh.js';
import { canvasTex } from './g7-extras-kit.js';

let TERR = null;
/** hand the module's G to the next building() call (build(G) { useTerrain(G); return building(...) }) */
export const useTerrain = (G) => { TERR = G?.terrain ?? null; };
const hull = (pts) => {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
};
const MEMO = new Map();
const memo = (k, f) => { if (!MEMO.has(k)) MEMO.set(k, f()); return MEMO.get(k); };

// ---------------------------------------------------------------- material helpers: { m, su, sv } (uv per metre)
export const brick = (rgb, { seed = 7, mortar = '#9c958c', rough = 0.9 } = {}) =>
  ({ m: std({ map: memo(`b${rgb}|${seed}|${mortar}`, () => brickTex(seed, rgb, mortar)), roughness: rough }), su: 1 / 1.626, sv: 1 / 1.084 });
export const panel = (bg, { joint, n = 2, pw = 1.5, ph = 1.5, rough = 0.6, metal = 0.1 } = {}) =>
  ({ m: std({ map: memo(`p${bg}|${joint}|${n}`, () => panelTex({ bg, joint: joint ?? shade(bg, -0.25), n })), roughness: rough, metalness: metal }), su: 1 / (n * pw), sv: 1 / (n * ph) });
export const shingles = (base = [62, 60, 60], { seed = 7 } = {}) => ({ m: std({ map: shingleTex({ base, seed }), roughness: 0.95, side: DoubleSide }), su: 0.5, sv: 0.5 });
export const flat = (hex, { rough = 0.7, metal = 0 } = {}) => ({ m: std({ color: hex, roughness: rough, metalness: metal }), su: 1, sv: 1 });
export function shade(hex, k) {
  const c = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return '#' + [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
}
// sign board texture: text on a field (or transparent with alpha when bg is null); vertical = letters stacked top to bottom
export function signMat(text, { w = 1024, h = 256, bg = '#202326', fg = '#f2efe6', font = 'bold 150px Helvetica, Arial, sans-serif', emissive = 0x000000, vertical = false } = {}) {
  if (vertical) [w, h] = [200, 200 * text.length];
  const t = canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } else g.clearRect(0, 0, w, h);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font;
    if (vertical) [...text].forEach((ch, i) => g.fillText(ch, w / 2, 200 * i + 106)); else g.fillText(text, w / 2, h / 2 + 4);
  }, { repeat: false });
  return std({ map: t, roughness: 0.6, transparent: !bg, alphaTest: bg ? 0 : 0.4, emissive, emissiveMap: emissive ? t : null });
}

// flat fill of `outer` minus `hole` at height y, normal up (roof band round a courtyard)
function fillHoled(buf, outer, hole, y, s = 0.5) {
  const sh = new Shape(outer.map(([x, z]) => new Vector2(x, -z))); sh.holes.push(new Path(hole.map(([x, z]) => new Vector2(x, -z))));
  const g = new ShapeGeometry(sh), p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(ix[i + k]), y, -p.getY(ix[i + k])]);
    const e1 = [v[1][0] - v[0][0], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][2] - v[0][2]], up = e1[1] * e2[0] - e1[0] * e2[1] > 0;
    const [a, b, c] = up ? v : [v[0], v[2], v[1]];
    buf.tri(a, b, c, [a[0] * s, a[2] * s], [b[0] * s, b[2] * s], [c[0] * s, c[2] * s]);
  }
  g.dispose();
}
const area = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const [x0, z0] = r[i], [x1, z1] = r[(i + 1) % r.length]; s += x0 * z1 - x1 * z0; } return s / 2; };
const offF = (f, o) => (o ? { ...f, P: (s, y, oo = 0) => f.P(s, y, oo + o) } : f);
// points along edge i of ring (i -> i+1), `off` m outside it, every `step` m from t0 to (length - t1): street trees, lamps
export function edgePts(ring, i, { step = 10, off = 5, t0 = 5, t1 = 5, sp } = {}) {
  const sg = area(ring) > 0 ? 1 : -1, a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [d[1] * sg, -d[0] * sg], out = [];
  for (let t = t0; t <= L - t1 + 1e-6; t += step) out.push([a[0] + d[0] * t + n[0] * off, a[1] + d[1] * t + n[1] * off, ...(sp ? [sp] : [])]);
  return out;
}

// the band between an outer ring and a hole as hole-free polygons: triangulate, split the triangles at the hole's centre along
// the longer axis, and walk each half's boundary edges into loops
function bandPieces(outer, hole) {
  const P = [...outer, ...hole], tris = ShapeUtils.triangulateShape(outer.map(([x, z]) => new Vector2(x, z)), [hole.map(([x, z]) => new Vector2(x, z))]);
  const xs = hole.map((p) => p[0]), zs = hole.map((p) => p[1]), ax = Math.max(...xs) - Math.min(...xs) >= Math.max(...zs) - Math.min(...zs) ? 0 : 1;
  const cut = (ax ? Math.max(...zs) + Math.min(...zs) : Math.max(...xs) + Math.min(...xs)) / 2, out = [];
  for (const side of [0, 1]) {
    const grp = tris.filter((t) => ((P[t[0]][ax] + P[t[1]][ax] + P[t[2]][ax]) / 3 < cut ? 0 : 1) === side), cnt = new Map(), nxt = new Map();
    for (const t of grp) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = Math.min(a, b) + ',' + Math.max(a, b); cnt.set(key, (cnt.get(key) || 0) + 1); }
    for (const t of grp) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if (cnt.get(Math.min(a, b) + ',' + Math.max(a, b)) === 1) (nxt.get(a) ?? nxt.set(a, []).get(a)).push(b); }
    for (const [s0, l0] of nxt) while (l0.length) {
      const loop = [s0]; let v = l0.pop();
      while (v !== s0 && loop.length < 500) { loop.push(v); const l = nxt.get(v); if (!l || !l.length) break; v = l.pop(); }
      if (loop.length > 2) out.push(loop.map((i) => [P[i][0], P[i][1]]));
    }
  }
  return out;
}

export function building(id, S) {
  const mats = {}, UV = {};
  for (const [k, v] of Object.entries(S.mats || {})) { mats[k] = v.m; UV[k] = [v.su, v.sv]; }
  mats.farW = std({ map: farTex({ seed: id.length, ...(S.far || {}) }), roughness: 0.9 });
  if (S.farP) mats.farP = std({ map: farTex({ speckle: false, ...S.farP }), roughness: 0.6 });
  mats.green = std({ color: 0x5b7a3c, roughness: 1 }); mats.pool = std({ color: 0x3f9fb8, roughness: 0.15, metalness: 0.2 });
  mats.paver = std({ color: 0xb9b2a6, roughness: 0.9 });
  (S.entrances || []).forEach((e, k) => { if (e.sign) mats['sign' + k] = signMat(e.sign, e.signOpt); });
  (S.signs || []).forEach((s, k) => { mats['wsign' + k] = signMat(s.text, s.opt); });
  const K = kit(id, mats), { B, F } = K;
  const uv = (k) => UV[k] ?? [0.5, 0.5];
  const masses = S.masses.map((m) => {
    const r = { ...m, ring: area(m.ring) > 0 ? m.ring : [...m.ring].reverse() };
    if (m.roof?.pitch) r.roof = { ph: 0.35, ...m.roof }, r.coping = m.coping ?? false; // pitched roofs: no parapet, no coping
    return r;
  });
  const stats = { windows: 0 };
  // terrain: sample the ground round the walls before anything flattens it here
  const T = TERR && !TERR.flat && TERR.heightAt ? TERR : null; TERR = null;
  let baseY = 0, drop = 0;
  if (T) {
    const hs = [];
    for (const m of masses) for (let i = 0; i < m.ring.length; i++) {
      const a = m.ring[i], b = m.ring[(i + 1) % m.ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.min(64, Math.floor(L / 2)));
      for (let k = 0; k < n; k++) hs.push(T.heightAt(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n));
    }
    hs.sort((a, b) => a - b); baseY = hs[hs.length >> 1]; drop = Math.max(0, baseY - hs[0]);
    if (T.flattenPoly) {
      let hr = hull(masses.flatMap((m) => m.ring)); if (area(hr) < 0) hr = hr.reverse();
      let pad = K.offsetRing(hr, -((S.site?.apron ?? 2.5) + 0.3));
      // site.keepGrade: [[mass, edge], ...] faces on a street that runs above the pad: the pad is cut back 2.6 m inside the
      // wall so its 2.5 m blend ends at the face and the street keeps its own grade (the wall's foot is then buried)
      for (const [mi, ei] of S.site?.keepGrade || []) {
        const R = S.masses[mi].ring, a = R[ei], b = R[(ei + 1) % R.length], sg = area(R) > 0 ? 1 : -1, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = [((b[1] - a[1]) / L) * sg, (-(b[0] - a[0]) / L) * sg], s = (p) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] + 2.6, out = [];
        for (let i = 0; i < pad.length; i++) { // Sutherland-Hodgman against the half-plane s <= 0 (the pad is convex)
          const p = pad[i], q = pad[(i + 1) % pad.length], sp = s(p), sq = s(q);
          if (sp <= 0) out.push(p);
          if ((sp <= 0) !== (sq <= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
        }
        pad = out;
      }
      T.flattenPoly(pad, baseY, 2.5);
      for (const p of S.pad || []) T.flattenPoly(p, baseY, 2.5);
    }
    stats.baseY = +baseY.toFixed(2); stats.drop = +drop.toFixed(2);
  }

  // faces of a ring; flip = normals pointing into the ring (courtyard walls)
  const faces = (ring, flip) => {
    const sg = area(ring) > 0 ? 1 : -1, out = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) continue;
      const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [d[1] * sg * (flip ? -1 : 1), -d[0] * sg * (flip ? -1 : 1)];
      out.push(K.face(a, b, n));
    }
    return out;
  };
  // height up to which a face is hidden by another mass of this building (probe 0.6 m out at 3 points along the face)
  const hiddenTo = (m, f) => {
    let y = -1;
    for (const o of masses) {
      if (o === m) continue;
      const hits = [0.15, 0.5, 0.85].filter((t) => { const p = f.P(f.L * t, 0, 0.6); return inPoly(p[0], p[2], o.ring); }).length;
      if (hits >= 2) y = Math.max(y, o.top);
    }
    return y;
  };
  const ents = (S.entrances || []).map((e, k) => ({ ...e, k, w: e.w ?? 3.2, used: false }));
  const entOn = (f, m) => ents.filter((e) => !e.used && (e.mass === undefined || masses[e.mass] === m) && distSeg(e.at[0], e.at[1], [f.a[0], f.a[1]], [f.b[0], f.b[1]]) < 1.5);

  // ---------------------------------------------------------------- one face of one mass
  const facade = (m, f, fi, inner) => {
    const L = f.L, top = m.top, ph = m.roof?.ph ?? 1.1, fh = m.fh ?? 3.1, bay = m.bay ?? 3.2, pod = inner ? null : m.pod;
    const yHide = inner ? -1 : hiddenTo(m, f);
    if (yHide >= top - 0.05) return;
    const yP = inner ? (m.pod?.h ?? 0) : pod ? pod.h : 0; // tower walls start here
    const yA = Math.max(yP, yHide > 0 ? yHide : yP);
    const wantFar = !inner;
    // far LOD
    if (wantFar) {
      if (pod && yHide < pod.h && mats.farP) K.quad(F.farP, f, 0, Math.max(0, yHide), L, pod.h, 0, 1 / (pod.bay ?? bay), 1 / pod.h);
      K.quad(F.farW, f, 0, pod && mats.farP ? Math.max(pod.h, yHide) : Math.max(0, yHide), L, top, 0, 1 / bay, 1 / fh);
    }
    // podium
    const E = inner ? [] : entOn(f, m);
    if (pod && yHide < 0.5) podium(m, f, E);
    // tower bays
    if (top - ph - yA < 1.5) { const [su, sv] = uv(m.mat); K.wall(B[m.mat], f, 0, yA, L, top, [], su, sv); return; }
    const n = Math.max(1, Math.round(L / bay)), bw = L / n, floors = [];
    for (let y = yP; y + fh <= top - ph + 0.3; y += fh) if (y >= yA - 0.01) floors.push(y);
    const bays = [];
    for (let i = 0; i < n; i++) {
      const s0 = i * bw, s1 = s0 + bw, mp = f.P((s0 + s1) / 2, 0, 0);
      const st = (m.style && m.style({ fi, i, n, L, s0, s1, mid: [mp[0], mp[2]], f, inner, m })) || {};
      bays.push({ s0, s1, mat: st.mat ?? m.mat, o: st.o ?? 0, win: st.win === false ? null : { ...(m.win || {}), ...(st.win || {}) }, curtain: st.curtain, balc: st.balc, wins: st.wins, frame: st.frame, tint: st.tint });
    }
    // no podium: ground-floor entrances cut into the tower wall
    const doorHoles = [];
    if (!pod && !inner) for (const e of E) { const s = f.at(e.at[0], e.at[1]); e.used = true; doorHoles.push([s - e.w / 2, 0, s + e.w / 2, e.h ?? 3.0, e]); }
    // runs of equal (mat, o, curtain)
    for (let i = 0; i < n;) {
      let j = i; while (j + 1 < n && bays[j + 1].mat === bays[i].mat && bays[j + 1].o === bays[i].o && !!bays[j + 1].curtain === !!bays[i].curtain) j++;
      const b0 = bays[i], s0 = b0.s0, s1 = bays[j].s1, o = b0.o, ff = offF(f, o), mk = b0.mat, [su, sv] = uv(mk), buf = B[mk];
      const y0w = floors.length ? Math.min(yA, floors[0]) : yA;
      if (b0.curtain) {
        const cy1 = top - ph - 0.2, dIn = doorHoles.filter((d) => d[0] < s1 && d[2] > s0);
        let cy0 = y0w;
        if (b0.curtain.y0 != null && !dIn.length) { // glass from curtain.y0 up; below it a wall with the bays' own `wins` (y1 < y0)
          cy0 = b0.curtain.y0; const holes = [], ws = [];
          for (let b = i; b <= j; b++) for (const w of bays[b].wins || []) if (w.y1 < cy0 - 0.2) { const c = (bays[b].s0 + bays[b].s1) / 2; holes.push([c - w.w / 2, w.y0, c + w.w / 2, w.y1]); ws.push(w); }
          K.wall(buf, ff, s0, y0w, s1, cy0, holes, su, sv); if (pod == null && y0w <= 0.01) K.wall(buf, ff, s0, -0.8, s1, 0, [], su, sv);
          holes.forEach((h, k) => { const w = ws[k]; K.win(ff, h[0], h[1], h[2], h[3], { dep: 0.14, reveal: buf, frame: B[w.frame ?? 'frame'], fw: 0.06, cols: w.cols ?? 1, rows: (w.rows || []).map((t) => (t > 1 ? t : h[1] + (h[3] - h[1]) * t)), flatFrame: true, tint: [0.2, 0.25, 0.3], blinds: 0.35, sill: w.sillBuf ? { buf: B[w.sillBuf], h: 0.1, o: 0.06 } : undefined }); if (w.arch) archFill(buf, ff, h[0], h[2], h[3], su, sv); stats.windows++; });
        }
        if (dIn.length) { cy0 = Math.max(...dIn.map((d) => d[3])) + 0.6; K.wall(buf, ff, s0, -0.8, s1, cy0, dIn.map((d) => d.slice(0, 4)), su, sv); for (const d of dIn) door(ff, d[0], d[1], d[2], d[3], d[4], buf); }
        const rows = floors.filter((y) => y > cy0 + 0.5);
        K.curtain(ff, s0, cy0, s1, cy1, { dep: 0, reveal: false, bay: b0.curtain.bay ?? 1.25, rows, mw: 0.07, md: 0.12, mbuf: B[b0.curtain.mull ?? 'white'], tint: b0.curtain.tint ?? [0.22, 0.29, 0.34], spandrel: undefined, blinds: 0.2 });
        K.wall(buf, ff, s0, cy1, s1, top, [], su, sv); // parapet band above the glass
        stats.windows += floors.length;
      } else {
        const holes = [], ws = [];
        for (let b = i; b <= j; b++) {
          const B0 = bays[b];
          if (B0.wins) { for (const w of B0.wins) { const c = (B0.s0 + B0.s1) / 2, h = [c - w.w / 2, w.y0, c + w.w / 2, w.y1]; if (w.y0 < yA - 0.01 || doorHoles.some((d) => h[0] < d[2] + 0.3 && h[2] > d[0] - 0.3 && h[1] < d[3] + 0.3)) continue; holes.push(h); ws.push({ h, w, bay: B0 }); } continue; }
          if (!B0.win) continue;
          const W = B0.win, nw = W.n ?? 1, ww = W.w ?? Math.min(1.6, (B0.s1 - B0.s0) / nw - 0.7), wh = B0.balc ? 2.3 : W.h ?? 1.6, sill = B0.balc ? 0.1 : W.sill ?? 0.85, gap = W.gap ?? 0.35;
          for (const y of floors) {
            if (y + sill < (W.minY ?? -Infinity)) continue; // win.minY: no windows below it (a wall whose foot is buried)
            const y0 = y + sill, y1 = Math.min(y + sill + wh, y + fh - 0.25);
            for (let k = 0; k < nw; k++) {
              const c = (B0.s0 + B0.s1) / 2 + (k - (nw - 1) / 2) * (ww + gap), h = [c - ww / 2, y0, c + ww / 2, y1];
              if (doorHoles.some((d) => h[0] < d[2] + 0.3 && h[2] > d[0] - 0.3 && h[1] < d[3] + 0.3)) continue;
              holes.push(h); ws.push({ h, w: W, bay: B0 });
            }
          }
        }
        for (const d of doorHoles) if (d[0] < s1 && d[2] > s0) holes.push(d.slice(0, 4));
        K.wall(buf, ff, s0, y0w, s1, top, holes, su, sv);
        if (pod == null && !inner && y0w <= 0.01) K.wall(buf, ff, s0, -0.8, s1, 0, [], su, sv); // skirt into the slope
        for (const { h, w, bay: B0 } of ws) {
          const ww = h[2] - h[0], cols = w.cols ?? (ww > 1.7 ? 2 : 1), rows = (w.rows ?? (h[3] - h[1] > 2.2 ? [0.62] : [])).map((t) => (t > 1 ? t : h[1] + (h[3] - h[1]) * t));
          K.win(ff, h[0], h[1], h[2], h[3], { dep: w.dep ?? 0.14, reveal: buf, frame: B[B0.frame ?? w.frame ?? 'frame'], fw: 0.06, cols, rows, flatFrame: true, tint: B0.tint ?? w.tint ?? [0.2, 0.25, 0.3], blinds: w.blinds ?? 0.35,
            sill: w.sillBuf ? { buf: B[w.sillBuf], h: 0.1, o: 0.06 } : undefined, lintel: w.lintel ? { buf: B[w.lintel], h: 0.25, o: 0.04 } : undefined });
          if (w.arch) archFill(buf, ff, h[0], h[2], h[3], su, sv);
          stats.windows++;
        }
        // balconies: slab + rails on every floor above the first
        for (let b = i; b <= j; b++) if (bays[b].balc) for (const y of floors.slice(1)) {
          const a = bays[b].s0 + 0.25, c = bays[b].s1 - 0.25, d = bays[b].balc.d ?? 1.5, rb = B[bays[b].balc.rail ?? 'iron'];
          K.blk(B[bays[b].balc.slab ?? 'precast'], ff, a, y - 0.22, c, y, 0, d);
          for (const yy of [y + 0.98, y + 0.5]) K.blk(rb, ff, a, yy, c, yy + 0.05, d - 0.06, d);
          for (const s of [a, c - 0.05]) K.blk(rb, ff, s, y, s + 0.05, y + 1.03, 0.05, d);
        }
        for (const d of doorHoles) { const c = (d[0] + d[2]) / 2; if (c >= s0 && c < s1) door(ff, d[0], d[1], d[2], d[3], d[4], buf); }
      }
      if (o > 0) { // returns + cap of a proud run
        const P = f.P, cb = B[m.cap ?? 'coping'];
        buf.q(P(s0, y0w, 0), P(s0, y0w, o), P(s0, top, o), P(s0, top, 0), su, sv); buf.q(P(s1, y0w, o), P(s1, y0w, 0), P(s1, top, 0), P(s1, top, o), su, sv);
        cb.q(P(s0, top, 0), P(s1, top, 0), P(s1, top, o), P(s0, top, o)); buf.q(P(s0, y0w, o), P(s1, y0w, o), P(s1, y0w, 0), P(s0, y0w, 0));
      }
      i = j + 1;
    }
    for (const [ya, yb, o, mk] of m.bands || []) if (ya >= yA - 0.01) K.blk(B[mk ?? 'precast'], f, -0.02, ya, L + 0.02, yb, -0.02, o ?? 0.06);
    if (m.coping !== false) K.blk(B[m.cap ?? 'coping'], f, -0.06, top - 0.12, L + 0.06, top + 0.02, -0.02, 0.06);
  };
  // brick spandrels that turn a rectangular hole's top into a half-round arch (radius = half the width)
  const archFill = (buf, f, s0, s1, y1, su, sv) => {
    const r = (s1 - s0) / 2, c = s0 + r, ys = y1 - r, N = 6, P = (s, y) => f.P(s, y, 0);
    for (const sd of [-1, 1]) {
      const corner = [c + sd * r, y1];
      for (let k = 0; k < N; k++) {
        const a0 = (Math.PI / 2) * (k / N), a1 = (Math.PI / 2) * ((k + 1) / N);
        const p0 = [c + sd * r * Math.cos(a0), ys + r * Math.sin(a0)], p1 = [c + sd * r * Math.cos(a1), ys + r * Math.sin(a1)];
        buf.tri(P(...corner), P(...p0), P(...p1), [corner[0] * su, corner[1] * sv], [p0[0] * su, p0[1] * sv], [p1[0] * su, p1[1] * sv]);
      }
    }
  };
  // glazed entrance door set in hole [s0,y0,s1,y1], canopy + sign above
  const door = (f, s0, y0, s1, y1, e, reveal) => {
    const w = s1 - s0;
    K.win(f, s0, y0, s1, y1, { dep: 0.25, reveal, frame: B.frame, fw: 0.09, cols: Math.max(2, Math.round(w / 1.0)), rows: [y1 - 0.7], flatFrame: true, tint: [0.12, 0.15, 0.18], blinds: 0 });
    for (const s of [s0 + w / 2 - 0.04]) K.blk(B.steel, f, s - 0.02, y0 + 0.9, s + 0.06, y0 + 1.2, -0.25, -0.18);
    if (e.canopy !== false) { K.blk(B[e.canopyMat ?? 'frame'], f, s0 - 0.8, y1 + 0.15, s1 + 0.8, y1 + 0.45, 0, e.depth ?? 2.0); }
    if (e.sign) { const sw = Math.min(e.signW ?? w + 2, 9), sh = sw / 4, c = (s0 + s1) / 2, ys = y1 + 0.6, P = f.P; B['sign' + e.k].q(P(c - sw / 2, ys, 0.06), P(c + sw / 2, ys, 0.06), P(c + sw / 2, ys + sh, 0.06), P(c - sw / 2, ys + sh, 0.06), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    // walk from the door out over the apron
    const p = f.P((s0 + s1) / 2, 0, 0), q = f.P((s0 + s1) / 2, 0, (S.site?.apron ?? 2.5) + (e.walk ?? 3));
    K.ribbon(B.conc, [[p[0], p[2]], [q[0], q[2]]], w + 1.2, 0.06, 0.3);
  };
  // podium storey(s): storefront bays (or punched), band on top, entrances
  const podium = (m, f, E) => {
    const pod = m.pod, store = typeof pod.store === 'function' ? pod.store(f) : pod.store, L = f.L, mk = pod.mat ?? m.mat, [su, sv] = uv(mk), buf = B[mk], pb = pod.bay ?? 4.5, n = Math.max(1, Math.round(L / pb)), bw = L / n, holes = [], gl = [], dh = [];
    for (const e of E) { const s = f.at(e.at[0], e.at[1]); e.used = true; dh.push([Math.max(0.3, s - e.w / 2), 0, Math.min(L - 0.3, s + e.w / 2), Math.min(e.h ?? 3.2, pod.h - 0.8), e]); }
    for (let i = 0; i < n; i++) {
      const s0 = i * bw + (pod.pier ?? 0.35), s1 = (i + 1) * bw - (pod.pier ?? 0.35);
      if (dh.some((d) => s0 < d[2] + 0.4 && s1 > d[0] - 0.4)) {
        for (const d of dh) { // storefront either side of the door
          if (d[0] - 0.6 - s0 > 1.0 && d[0] < s1) { holes.push([s0, pod.sill ?? 0.25, d[0] - 0.6, pod.h - (pod.head ?? 0.9)]); gl.push(holes[holes.length - 1]); }
          if (s1 - d[2] - 0.6 > 1.0 && d[2] > s0) { holes.push([d[2] + 0.6, pod.sill ?? 0.25, s1, pod.h - (pod.head ?? 0.9)]); gl.push(holes[holes.length - 1]); }
        }
        continue;
      }
      if (store === false) { // punched windows on each podium storey
        const ph2 = pod.fh ?? pod.h; for (let y = 0; y + 1.5 < pod.h; y += ph2) { const h = [s0 + 0.4, y + 0.9, s1 - 0.4, Math.min(y + ph2 - 0.5, pod.h - 0.5)]; holes.push(h); gl.push(h); }
      } else { const h = [s0, pod.sill ?? 0.25, s1, pod.h - (pod.head ?? 0.9)]; holes.push(h); gl.push(h); }
    }
    for (const d of dh) holes.push(d.slice(0, 4));
    K.wall(buf, f, 0, -0.8, L, pod.h, holes, su, sv);
    for (const h of gl) {
      const tall = h[3] - h[1] > 4.5, rows = tall ? [h[1] + 3.0, h[1] + (h[3] - h[1]) * 0.75] : [h[1] + Math.min(2.7, (h[3] - h[1]) * 0.8)];
      K.win(f, h[0], h[1], h[2], h[3], { dep: 0.18, reveal: buf, frame: B[pod.frame ?? 'frame'], fw: 0.07, cols: Math.max(1, Math.round((h[2] - h[0]) / 1.5)), rows, flatFrame: true, tint: pod.tint ?? [0.26, 0.31, 0.34], blinds: 0.08 });
    }
    for (const d of dh) door(f, d[0], d[1], d[2], d[3], d[4], buf);
    if (pod.band !== false) K.blk(B[pod.band ?? 'coping'], f, -0.03, pod.h - 0.4, L + 0.03, pod.h, -0.02, pod.bandO ?? 0.15);
  };

  // ---------------------------------------------------------------- masses
  for (const m of masses) {
    const ph = m.roof?.ph ?? 1.1, yr = m.top - ph;
    faces(m.ring).forEach((f, fi) => facade(m, f, fi, false));
    if (m.courtyard) {
      // courtyard: a depth (offset of the ring) or an explicit inner ring [[x, z]...] for concave footprints
      const cd = Array.isArray(m.courtyard) ? 12 : m.courtyard, inner = Array.isArray(m.courtyard) ? m.courtyard : K.offsetRing(m.ring, cd), yd = m.pod?.h ?? 0;
      faces(inner, true).forEach((f, fi) => facade(m, f, fi, true));
      // roof as a band between the rings (membrane with a hole + parapet caps), deck + pool inside
      const o1 = K.offsetRing(m.ring, 0.3), i1 = K.offsetRing(inner, -0.3), Q = (A, y) => [A[0], y, A[1]];
      fillHoled(B.membrane, o1, i1, yr + 0.02, 0.5); fillHoled(F.membrane, m.ring, inner, m.top, 0.5);
      for (const [r, r1] of [[m.ring, o1], [inner, i1]]) for (let i = 0, N = r.length; i < N; i++) {
        const j = (i + 1) % N;
        B.coping.q(Q(r[i], m.top), Q(r[j], m.top), Q(r1[j], m.top), Q(r1[i], m.top));
        K.wallQ(B.membrane, r1[i], r1[j], yr, m.top, 0.5, 0.5);
      }
      K.fillPoly(B.paver, inner, yd + 0.03, 0.5);
      const pool = K.offsetRing(inner, Math.min(7, cd * 0.45));
      if (Math.abs(area(pool)) > 30) { const c = pool.reduce((a, p) => [a[0] + p[0] / pool.length, a[1] + p[1] / pool.length], [0, 0]), pl = pool.map(([x, z]) => [c[0] + (x - c[0]) * 0.55, c[1] + (z - c[1]) * 0.35]); K.fillPoly(B.pool, pl, yd + 0.06, 0.5); K.fillPoly(B.green, pool.map(([x, z]) => [c[0] + (x - c[0]) * 0.9, c[1] + (z - c[1]) * 0.8]), yd + 0.045, 0.5); }
    } else if (m.roof?.pitch) {
      pitched(m);
    } else if (m.roof?.deck) {
      K.fillPoly(B[m.roof.deck], K.offsetRing(m.ring, 0.25), yr + 0.07, 0.5); K.flatRoof(m.ring, yr, { ph, t: 0.25, roof: 'paver' });
    } else K.flatRoof(m.ring, yr, { ph, t: 0.3 });
    for (const [x, z, w, d, h, a = 0] of m.roof?.mech || []) K.obox(B[m.roof.mechMat ?? 'white'], x, z, a, w / 2, d / 2, yr, yr + h);
    for (const [x, z, s, h] of m.roof?.frames || []) frame(x, z, s, m.top, h, m.roof.frameMat ?? 'iron');
  }
  // hip or gable roof on a 4-point mass: roof: { pitch: rise m, mat, gable: bool, over: eave overhang m }. Ridge runs along the
  // longer pair of edges; gable ends get wall-material triangles. Roof material should be DoubleSide (eave soffits).
  function pitched(m) {
    const R = m.roof, r0 = m.ring, mk = R.mat ?? 'shingle', ov = R.over ?? 0.45, y0 = m.top, rise = R.pitch;
    if (r0.length !== 4) throw new Error(`${id}: pitched roof needs a 4-point ring`);
    const q = K.offsetRing(r0, -ov), D2 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = D2(r0[0], r0[1]) + D2(r0[2], r0[3]) >= D2(r0[1], r0[2]) + D2(r0[3], r0[0]) ? 0 : 1, I = (j) => (k + j) % 4;
    const [A, Bq, C, D] = [0, 1, 2, 3].map((j) => q[I(j)]), mid = (p, s) => [(p[0] + s[0]) / 2, (p[1] + s[1]) / 2];
    const m1 = mid(D, A), m2 = mid(Bq, C), len = D2(m1, m2), u = [(m2[0] - m1[0]) / len, (m2[1] - m1[1]) / len];
    const w = (D2(Bq, C) + D2(D, A)) / 2, ins = R.gable ? 0 : Math.min(w / 2, len / 2 - 0.05), yr = y0 + rise, ye = y0 - ov * (rise / (w / 2 - ov));
    const r1 = [m1[0] + u[0] * ins, m1[1] + u[1] * ins], r2 = [m2[0] - u[0] * ins, m2[1] - u[1] * ins];
    const P3 = (p, y) => [p[0], y, p[1]], slopeL = Math.hypot(w / 2, rise) / (w / 2);
    const UV = (p, y) => [(p[0] * u[0] + p[1] * u[1]) * 0.5, ((p[0] * -u[1] + p[1] * u[0]) * slopeL + y) * 0.5];
    const poly = (pts) => { // pts [[x,z,y]...] (3 or 4), forced to face up
      let P = pts.map(([x, z, y]) => P3([x, z], y)); if (upN(P[0], P[1], P[2]) < 0) P = P.reverse();
      const uvs = P.map((p) => UV([p[0], p[2]], p[1]));
      for (const buf of [B[mk], F[mk]]) { if (P.length === 4) buf.q(P[0], P[1], P[2], P[3], 1, 1, uvs); else buf.tri(P[0], P[1], P[2], uvs[0], uvs[1], uvs[2]); }
    };
    poly([[...A, ye], [...Bq, ye], [...r2, yr], [...r1, yr]]); poly([[...C, ye], [...D, ye], [...r1, yr], [...r2, yr]]);
    if (!R.gable) { poly([[...D, ye], [...A, ye], [...r1, yr]]); poly([[...Bq, ye], [...C, ye], [...r2, yr]]); return; }
    // gable ends: wall triangles on the two short edges of the ring
    const [su, sv] = uv(m.mat);
    for (const f of faces(r0)) {
      const isShort = [[I(3), I(0)], [I(1), I(2)]].some(([a, b]) => D2(f.a, r0[a]) + D2(f.b, r0[b]) < 0.2 || D2(f.a, r0[b]) + D2(f.b, r0[a]) < 0.2);
      if (!isShort) continue;
      const L = f.L, a = f.P(0, y0), b = f.P(L, y0), c = f.P(L / 2, yr - 0.15);
      B[m.mat].tri(a, b, c, [0, y0 * sv], [L * su, y0 * sv], [L / 2 * su, (yr - 0.15) * sv]);
      F.farW.tri(a, b, c, [0, 0], [L / 3.2, 0], [L / 6.4, rise / 3.1]);
    }
  }
  // open steel trellis frame (corner pergolas on the parapets)
  function frame(x, z, s, y0, h, mk) {
    const r = 0.09; for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.box(B[mk], x + dx * s / 2 - r, y0, z + dz * s / 2 - r, x + dx * s / 2 + r, y0 + h, z + dz * s / 2 + r);
    for (let k = -2; k <= 2; k++) K.box(B[mk], x - s / 2, y0 + h - 0.2, z + (k * s) / 5 - r, x + s / 2, y0 + h, z + (k * s) / 5 + r);
    for (const dz of [-1, 1]) K.box(B[mk], x - s / 2, y0 + h - 0.35, z + dz * s / 2 - r, x + s / 2, y0 + h - 0.2, z + dz * s / 2 + r);
  }

  // ---------------------------------------------------------------- site: apron, shrubs, trees, lamps
  const site = S.site || {}, apron = site.apron ?? 2.5;
  for (const m of masses) {
    if (m.noApron) continue;
    const out = K.offsetRing(m.ring, -apron), N = m.ring.length;
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = m.ring[i], b = m.ring[j]; B.conc.q([out[i][0], 0.04, out[i][1]], [out[j][0], 0.04, out[j][1]], [b[0], 0.04, b[1]], [a[0], 0.04, a[1]], 0.3, 0.3); }
  }
  if (site.shrubs !== false) {
    const pts = [];
    for (const m of masses) for (const f of faces(m.ring)) {
      if (f.L < 6 || hiddenTo(m, f) > 0.5) continue;
      for (let s = 1.5; s < f.L - 1.5; s += site.shrubStep ?? 2.6) {
        const p = f.P(s, 0, apron + 0.9);
        if (ents.some((e) => Math.hypot(e.at[0] - p[0], e.at[1] - p[2]) < e.w / 2 + 3)) continue;
        if (masses.some((o) => inPoly(p[0], p[2], o.ring))) continue;
        if ((site.shrubKeep ?? (() => true))(p[0], p[2], f)) pts.push([p[0], p[2]]);
      }
    }
    K.shrubs(pts, 0.55, 0.75);
  }
  for (const [x, z] of site.lamps || []) K.lamp(x, z);
  // wall signs: { text, at: [x, z] on a face, y0, w, h, opt } (opt.vertical for stacked letters)
  (S.signs || []).forEach((s, k) => {
    let best = null;
    for (const m of masses) for (const f of faces(m.ring)) { const d = distSeg(s.at[0], s.at[1], [f.a[0], f.a[1]], [f.b[0], f.b[1]]); if (!best || d < best.d) best = { d, f }; }
    const f = best.f, c = f.at(s.at[0], s.at[1]), P = f.P, o = s.o ?? 0.08;
    B['wsign' + k].q(P(c - s.w / 2, s.y0, o), P(c + s.w / 2, s.y0, o), P(c + s.w / 2, s.y0 + s.h, o), P(c - s.w / 2, s.y0 + s.h, o), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  });
  // colliders follow what is drawn: each mass is a prism to its own top (parapet or ridge), never to a taller neighbour's; a
  // courtyard mass is its podium (to the deck) plus the ring band round the court split in two pieces, so the court stays open
  function solidsOf(m) {
    const topY = m.top + (m.roof?.pitch ?? 0);
    if (!m.courtyard) return [{ poly: m.ring, topY }];
    const inner = Array.isArray(m.courtyard) ? m.courtyard : K.offsetRing(m.ring, m.courtyard), yd = m.pod?.h ?? 0;
    return [...(yd > 0.3 ? [{ poly: m.ring, topY: yd + 0.05 }] : []), ...bandPieces(m.ring, inner).map((poly) => ({ poly, topY }))];
  }
  if (S.extra) S.extra(K, { B, F, uv }); // free-form extras (construction fence, crane ...), near buffers B and far buffers F
  const all = masses.flatMap((m) => m.ring), xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
  const centre = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  if (!T) {
    const h = K.finish({ solids: masses.filter((m) => !m.noSolid).flatMap(solidsOf), centre, trees: site.trees || [], stats });
    return { ...h, replaces: S.replaces || [], ...(S.view ? { view: S.view } : {}) };
  }
  // plinth skirt down to the lowest ground under the walls (+0.6 m), near and far, in case a road bed or a neighbour's pad
  // later cuts below the base
  if (drop > 0.05) for (const m of masses) for (const f of faces(m.ring)) { K.quad(B.conc, f, 0, -drop - 0.6, f.L, 0.02, 0, 0.3, 0.3); K.quad(F.farW, f, 0, -drop - 0.6, f.L, 0.02, 0, 0, 0); }
  const solids = masses.filter((m) => !m.noSolid).flatMap(solidsOf).map((s) => ({ ...s, topY: s.topY + baseY, baseY: baseY - drop - 2 }));
  const h = K.finish({ solids, centre, trees: [], stats });
  h.group.position.y = baseY;
  const trees = site.trees || [];
  if (trees.length) {
    const tg = buildWalkTrees({ trees: trees.map(([x, z, sp, scale]) => ({ x, z, y: T.heightAt(x, z) - baseY, ...(sp ? { sp } : {}), ...(scale ? { scale } : {}) })) });
    if (tg) {
      tg.name = 'props'; h.group.add(tg); h.stats.trees = trees.length;
      const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
      pump.onBeforeRender = (r, sc, camera) => tg.update(camera); h.group.add(pump);
    }
  }
  return { ...h, terrainAware: true, replaces: S.replaces || [], ...(S.view ? { view: S.view } : {}) };
}
