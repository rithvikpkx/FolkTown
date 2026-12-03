// Flat-roofed brick residence-hall kit for the west group of team dorms-w: Meredith (1952), Meredith South (2020), First Street Towers
// (2009-10), Hanley (2011). Lives in lib/ so the hotspot glob does not register it. Built on the g5 kit (K = kit(id, modernMats())).
//  - facade(K, f, spec): one brick face with storeys of punched windows on a bay grid, cast-stone bands, plinth and coping, far quad
//  - westSite(K, spec): OSM walks partitioned among the west-group modules (nearest module centre), lamps, racks, benches, trees
import { std } from './common.js';
import { canvasTex } from './g7-extras-kit.js';
import { farTex } from './g5-farwest-kit.js';
import { brickTex } from './alt-dorms-w-tudor.js';
import { leafMat } from './alt-dorms-w-fh.js';
import data from '../data/alt-dorms-w.json';

export const BRK = [1.626, 1.084]; // brick tile (same as the Tudor kit: 8 bricks x 16 courses)
export const SU = 1 / BRK[0], SV = 1 / BRK[1];

export function modernMats(o = {}, extra = {}) {
  const fw = o.far ?? {};
  return {
    brick: std({ map: brickTex(o.seed ?? 21, o.brick ?? [150, 70, 50]), roughness: 0.92 }),
    farW: std({ map: farTex({ wall: fw.wall ?? '#9a4a36', win: fw.win ?? '#39434d', frame: fw.frame ?? '#e6e3da', bay: fw.bay ?? 3.1, storey: fw.storey ?? 3.15, ww: fw.ww ?? 2.0, wh: fw.wh ?? 1.5, sill: fw.sill ?? 0.9 }), roughness: 0.9 }),
    membrane: std({ color: 0xe2e2de, roughness: 0.9 }), // white TPO roofs (m-09, ms-20)
    coping: std({ color: 0xc4c8cc, roughness: 0.45, metalness: 0.55 }), // silver prefinished metal coping
    sash: std({ color: 0xeeeeea, roughness: 0.5, metalness: 0.1 }), // white vinyl / aluminium replacement frames
    signboard: std({ color: 0x1d2024, roughness: 0.6 }),
    leaf: leafMat({ base: [56, 86, 40], seed: 6 }), // foundation shrubs (leafyShrubs)
    ...extra,
  };
}

// text board texture: dark field, light serif capitals, thin inner border (Meredith / Meredith South monument signs)
export function signTex(text, { w = 1024, h = 384, bg = '#1f2226', fg = '#efe7cf', font = 'bold 150px Georgia, "Times New Roman", serif', border = '#efe7cf', sub } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(22, 22, w - 44, h - 44); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font; g.fillText(text, w / 2, sub ? h * 0.42 : h / 2 + 6);
    if (sub) { g.font = `bold ${Math.round(h * 0.13)}px Georgia, serif`; g.fillText(sub, w / 2, h * 0.75); }
  }, { repeat: false });
}

// one storey-gridded brick face.
// spec: floors [FFL...], top (parapet/coping top), bay (m) or n, margin, win {w, h, sill, cols, rows:[frac], tint}, skip(i, j) -> true to omit a
// window (j = storey index), door: [{s, w, h, y}] extra holes drawn by the caller, bands [[y0, y1, proud]], plinth {h, buf, basement:{y0,h,w}},
// coping {h, o}, s0/s1 (window zone), far: true
export function facade(K, f, sp) {
  const { B, F } = K, L = f.L, holes = [...(sp.holes ?? [])], wins = [];
  const w = sp.win?.w ?? 2.0, h = sp.win?.h ?? 1.5, sill = sp.win?.sill ?? 0.9, top = sp.top, y0 = sp.y0 ?? 0;
  const a = sp.s0 ?? 0, b = sp.s1 ?? L, mg = sp.margin ?? 1.2;
  const n = sp.n ?? Math.max(0, Math.floor((b - a - 2 * mg + (sp.bay ?? 3.1) - w) / (sp.bay ?? 3.1))), bay = n > 1 ? (sp.n ? (b - a - 2 * mg - w) / (n - 1) : sp.bay ?? 3.1) : 0;
  const st = (a + b) / 2 - ((n - 1) * bay) / 2;
  for (let j = 0; j < (sp.floors ?? []).length; j++) for (let i = 0; i < n; i++) {
    if (sp.skip?.(i, j, n)) continue;
    const c = (sp.at ? sp.at(i, n) : null) ?? st + i * bay, ww = sp.wAt?.(i, j, n) ?? w, yy = sp.floors[j] + sill;
    holes.push([c - ww / 2, yy, c + ww / 2, yy + h]); wins.push([c - ww / 2, yy, c + ww / 2, yy + h]);
  }
  const pl = sp.plinth;
  if (pl) for (let i = 0; pl.basement && i < n; i++) { if (pl.skipB?.(i, n)) continue; const c = st + i * bay, bw = pl.basement.w ?? w * 0.8; holes.push([c - bw / 2, pl.basement.y0, c + bw / 2, pl.basement.y0 + pl.basement.h]); wins.push([c - bw / 2, pl.basement.y0, c + bw / 2, pl.basement.y0 + pl.basement.h, 1]); }
  // brick above the plinth (or from y0), plinth in its own buffer
  const yb = pl ? pl.h : y0;
  K.wall(sp.brick ?? B.brick, f, 0, yb, L, top, holes, SU, SV);
  if (pl) K.wall(pl.buf ?? B.precast, f, 0, sp.under ?? -0.4, L, pl.h, holes, 0.5, 0.5, pl.o ?? 0.04);
  const fr = sp.frame ?? B.sash, tint = sp.win?.tint ?? [0.24, 0.28, 0.32];
  for (const [s0, y, s1, y1, bs] of wins) {
    const ww = s1 - s0, cols = bs ? 2 : sp.win?.cols ?? (ww > 1.4 ? 2 : 1), rows = bs ? [] : (sp.win?.rows ?? [0.5]).map((t) => y + (y1 - y) * t);
    K.win(f, s0, y, s1, y1, { dep: sp.win?.dep ?? 0.16, reveal: sp.reveal ?? B.brick, frame: fr, fw: sp.win?.fw ?? 0.07, fd: sp.win?.fd ?? 0.04, cols, rows, flatFrame: true, tint, blinds: sp.win?.blinds ?? 0.45 });
    if (sp.win?.sillStone !== false && !bs) K.blk(sp.sillBuf ?? B.precast, f, s0 - 0.05, y - 0.08, s1 + 0.05, y, -0.02, 0.06);
  }
  for (const [ya, yb2, o] of sp.bands ?? []) K.blk(sp.bandBuf ?? B.precast, f, -0.01, ya, L + 0.01, yb2, -0.02, o ?? 0.05);
  if (sp.coping !== false) { const c = sp.coping ?? {}; K.blk(B[c.buf ?? 'coping'], f, -(c.o ?? 0.15), top - (c.h ?? 0.3), L + (c.o ?? 0.15), top, -0.02, c.o ?? 0.15); }
  if (sp.far !== false) K.quad(F.farW, f, 0, 0, L, top, 0, 1 / (sp.fbay ?? sp.bay ?? 3.1), 1 / (sp.fstorey ?? 3.15));
  return { n, bay, st, holes };
}

// ---------------------------------------------------------------- site
// west-group module centres: walks and trees go to the nearest module so nothing is drawn twice
const GROUP = { meredith: [-783, 108], 'meredith-south': [-773, 190], 'fst-west': [-954, 268], 'fst-central': [-888, 258], 'fst-east': [-824, 268], fowler: [-694, 266], hanley: [-746, 287] };
const own = (x, z) => { let b = null, bd = 1e9; for (const [k, c] of Object.entries(GROUP)) { const d = Math.hypot(x - c[0], z - c[1]); if (d < bd) { bd = d; b = k; } } return b; };
const ringDist = (x, z, rg) => { let m = 1e9; for (let i = 0; i < rg.length; i++) { const a = rg[i], b = rg[(i + 1) % rg.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };
export { ringDist };
// o.rect [x0, z0, x1, z1]: walks are cut to this rectangle and trees kept inside it, so the module's bounding box stays under the
// loader's 160 m diagonal and the whole module is lifted onto the terrain as one compact piece (hifi/hotspots.js liftModule).
export function westSite(K, o) {
  const C = o.centre, r = o.r ?? 60, R = o.rect, inR = (x, z, m = 0) => !R || (x >= R[0] + m && x <= R[2] - m && z >= R[1] + m && z <= R[3] - m);
  const inZone = (x, z) => Math.hypot(x - C[0], z - C[1]) < r && own(x, z) === o.id && !(o.clip && !o.clip(x, z)) && inR(x, z);
  const cut = (a, b) => { // Liang-Barsky clip of segment ab to the rect
    if (!R) return [a, b];
    let t0 = 0, t1 = 1; const dx = b[0] - a[0], dz = b[1] - a[1];
    for (const [p, q] of [[-dx, a[0] - R[0]], [dx, R[2] - a[0]], [-dz, a[1] - R[1]], [dz, R[3] - a[1]]]) {
      if (p === 0) { if (q < 0) return null; continue; }
      const t = q / p; if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; }
    }
    return t0 === 0 && t1 === 1 ? [a, b] : [[a[0] + dx * t0, a[1] + dz * t0], [a[0] + dx * t1, a[1] + dz * t1]];
  };
  const runs = [];
  for (const p of data.paths) {
    if (o.skipPath?.(p)) continue;
    let cur = null;
    for (let i = 0; i + 1 < p.points.length; i++) {
      const s = cut(p.points[i], p.points[i + 1]); if (!s) { cur = null; continue; }
      const [a, b] = s, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (Math.hypot(mx - C[0], mz - C[1]) < r && own(mx, mz) === o.id && !(o.clip && !o.clip(mx, mz))) {
        if (!cur || a !== p.points[i]) { cur = { ...p, points: [a] }; runs.push(cur); }
        cur.points.push(b); if (b !== p.points[i + 1]) cur = null;
      } else cur = null;
    }
  }
  K.paths({ paths: runs }, C, r + 40);
  for (const [x, z] of o.lamps || []) K.lamp(x, z);
  for (const [x, z, a, n] of o.racks || []) for (let i = 0; i < (n ?? 4); i++) { const d = (i - ((n ?? 4) - 1) / 2) * 0.9; K.rack(x + Math.cos(a) * d, z + Math.sin(a) * d, a + Math.PI / 2); }
  for (const [x, z, a, l] of o.benches || []) K.bench(x, z, a, l ?? 1.8);
  const rings = o.avoid || [];
  const trees = data.trees.filter(([x, z]) => inZone(x, z) && inR(x, z, o.treeInset ?? 4) && !rings.some((rg) => K.inPoly(x, z, rg) || ringDist(x, z, rg) < (o.treeGap ?? 3.0)) && !(o.noTree || []).some(([a, b, rr]) => Math.hypot(x - a, z - b) < rr));
  return { trees };
}

// concrete picnic table with attached benches (Meredith lawn, m-05)
export function picnic(K, x, z, a) {
  const { B } = K, c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, z + s * u + c * v];
  K.obox(B.precast, x, z, a, 0.9, 0.4, 0.72, 0.8); K.obox(B.precast, x, z, a, 0.12, 0.25, 0, 0.72);
  for (const v of [-0.75, 0.75]) { const p = at(0, v); K.obox(B.precast, p[0], p[1], a, 0.9, 0.16, 0.4, 0.47); for (const u of [-0.6, 0.6]) { const q = at(u, v); K.obox(B.precast, q[0], q[1], a, 0.08, 0.12, 0, 0.4); } }
}
