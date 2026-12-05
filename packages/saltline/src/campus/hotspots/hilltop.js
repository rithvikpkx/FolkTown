// Hotspot: Hilltop Apartments (Purdue University Residences graduate / family apartments on the hill north-west of Ross-Ade,
// along Ross Ade Drive and Hilltop Drive). alt/dorms-north.
// 32 buildings from the OSM footprints in hifi-campus.json (building=residential), in three generations read against the
// Purdue Housing photo (reference/alt/hilltop/hilltop-hero-housing.jpg) and the ESRI aerials (reference/alt/hilltop/*-aerial-esri.jpg):
//   * 1949 type (A, 23 buildings, white flat roofs on the aerial): two storeys of orange-red brick, a deep flat roof with a white
//     metal fascia overhang, a limestone belt course under the upper floor, limestone sills, white multi-pane casements (narrow
//     and triple), entries under a thin flat white canopy on two posts with the stepped "key" rail, a concrete stoop and steps;
//     plans are rectangles or stepped chains that follow the slope (each step its own floor level).
//   * 1957 type (B, 5 buildings, dark hip roofs on the aerial): two storeys of brick under a low hipped shingle roof.
//   * 1969 type (C, 5 buildings in the west): three storeys of brown brick under long dark gable roofs with brick party walls
//     through the roof (the light strips on the aerial); the two diagonal ones are staggered chains of three units.
// Site: walks from every entry to the nearest OSM walk or street, parked cars in the Hilltop Drive lot, the cul-de-sac and
// along Ross Ade Drive, lamps and a few trees by the entries. Streets, lawns and the existing campus trees are the world's.
// Units: metres, world coordinates (terrainAware: every building sits on its own terrain base; the group is at y = 0).
// Deferred (lod.defer): built after load when the camera comes near; one cluster per frame; each cluster swaps to a merged far
// mesh 260 m from its centre.
import { BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { std, fillPoly } from './lib/common.js';
import { kit, pbr, farTex, FORCE_FAR } from './lib/g5-farwest-kit.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import { siteMats, membraneMat, brickTex, terrainOf, drapeRibbon, campusLamp, car, carPaint, shrubLine, canvasTex, rng } from './lib/alt-dorms-north-kit.js';

export const ID = 'hilltop';
const VIEW = { x: -523, z: -722, yaw: -1.3 };
// [osm way, type, footprint]
const FP = [
  ['301842059', 'A', [[-548, -1006.5], [-553.3, -998.2], [-541.8, -991.2], [-540.3, -993.7], [-529.9, -987.7], [-525.2, -996.7], [-536.4, -1003.2], [-537.7, -1000.5]]],
  ['301842056', 'A', [[-576.6, -991.9], [-568.7, -964.2], [-559.1, -966.9], [-567, -994.6]]],
  ['301842058', 'A', [[-529.9, -962.1], [-535.3, -953.4], [-523.7, -946.4], [-522.1, -948.9], [-511.9, -942.8], [-510.4, -945.1], [-500.4, -939], [-495.1, -947.7], [-506.7, -954.4], [-508.1, -952.2], [-518.4, -958.3], [-519.9, -955.7]]],
  ['301842055', 'A', [[-580.4, -944.8], [-576.2, -935.4], [-570.1, -938.2], [-555.7, -944.8], [-550.1, -947.4], [-554.2, -956.4]]],
  ['301842057', 'A', [[-531.8, -928.6], [-538.7, -919.3], [-515.4, -902.1], [-508.5, -911.3]]],
  ['301842053', 'A', [[-553, -924.2], [-571.8, -904.9], [-563.3, -896.7], [-544.6, -916.1]]],
  ['301842049', 'A', [[-599.9, -895], [-615.7, -870.3], [-606.2, -864.2], [-590.4, -888.9]]],
  ['301842061', 'A', [[-514.2, -894.7], [-514.3, -863.2], [-504.3, -863.2], [-504.3, -871.9], [-504.3, -886.5], [-504.2, -894.7]]],
  ['301842051', 'A', [[-559.2, -879.6], [-568.1, -871.8], [-553.2, -854.8], [-549.9, -851], [-541, -858.9]]],
  ['301842858', 'A', [[-513.7, -853.9], [-513.6, -841.2], [-517.3, -841.2], [-517.2, -826.8], [-506.6, -826.8], [-506.6, -833.9], [-506.6, -838], [-503.2, -838.1], [-503.3, -846.3], [-503.3, -854]]],
  ['301842050', 'A', [[-592.4, -854.2], [-607.9, -830.6], [-598.7, -824.5], [-583.2, -848.1]]],
  ['301842060', 'A', [[-558.1, -830.8], [-544.6, -806.3], [-534.7, -811.7], [-548.2, -836.3]]],
  ['301842052', 'A', [[-609.2, -805.2], [-603.1, -794.4], [-578.2, -808.4], [-584.3, -819.2]]],
  ['301842859', 'A', [[-515.4, -815.5], [-515.3, -804.5], [-518, -804.5], [-518, -790.4], [-505.8, -790.4], [-505.9, -803], [-503.1, -803], [-503.2, -815.6]]],
  ['301842862', 'A', [[-557.1, -794.9], [-556.3, -779.7], [-553.4, -779.9], [-552.7, -766.7], [-548.2, -767], [-547.5, -755.2], [-537.5, -755.7], [-538.3, -770.9], [-541.9, -770.8], [-542.5, -782.2], [-545.1, -782], [-545.9, -795.5]]],
  ['301841846', 'A', [[-606.5, -777.9], [-612.7, -770.3], [-603.4, -762.7], [-605.3, -760.5], [-594.8, -752], [-588.5, -759.9], [-597.7, -767.1], [-595.9, -769.5]]],
  ['301842863', 'A', [[-513.8, -779.2], [-518.5, -765.5], [-522.2, -766.8], [-525.7, -756.7], [-527.5, -757.4], [-531.8, -745], [-521.5, -741.5], [-518.4, -750.4], [-516.2, -749.7], [-511.5, -763.1], [-509.2, -762.3], [-504.4, -775.9]]],
  ['301842860', 'A', [[-582.1, -749.9], [-575.8, -721.6], [-566, -723.6], [-572.2, -752]]],
  ['301841845', 'B', [[-623.4, -742.5], [-620.5, -723.6], [-607, -725.7], [-609.9, -744.6]]],
  ['301842864', 'A', [[-492.2, -754.4], [-499.8, -741.3], [-497.3, -739.9], [-502.9, -730.2], [-498.7, -727.8], [-504.4, -717.9], [-494.9, -712.5], [-487.6, -725.2], [-490.5, -726.9], [-485.1, -736.3], [-488.4, -738.3], [-482.4, -748.7]]],
  ['301842861', 'A', [[-560.3, -715.6], [-553.1, -688], [-543.5, -690.5], [-551.1, -718.5]]],
  ['301842866', 'A', [[-503.1, -703.6], [-502.3, -687.9], [-497.5, -688.2], [-496.9, -677.2], [-493.3, -677.4], [-492.8, -668.2], [-481.9, -668.8], [-482.4, -679.1], [-485.7, -678.9], [-486.3, -689.8], [-490.6, -689.6], [-491.4, -704.3]]],
  ['301842865', 'A', [[-533.8, -685.7], [-541.4, -677], [-531.1, -667.9], [-534, -664.6], [-527.2, -658.7], [-530.7, -654.6], [-518, -643.6], [-509.9, -652.9], [-521, -662.6], [-517.9, -666.2], [-526, -673.3], [-523.3, -676.5]]],
  ['301841839', 'S', [[-672.1, -860.8], [-688.7, -821.5], [-674.3, -815.4], [-670.4, -824.8], [-661.4, -846.2], [-657.8, -854.7]]],
  ['301841838', 'S', [[-699.1, -808.7], [-716.1, -771.2], [-701.3, -764.5], [-697, -773.9], [-687.5, -795], [-684.3, -802]]],
  ['301841841', 'B', [[-673.1, -776.6], [-674.8, -765.5], [-657.7, -762.7], [-655.9, -773.9]]],
  ['301841842', 'B', [[-642.9, -770.5], [-647.3, -759.5], [-628.7, -752.2], [-624.3, -763.2]]],
  ['301841840', 'C', [[-745.1, -738.2], [-744.3, -720.9], [-704, -722.8], [-704.8, -740.1]]],
  ['301841843', 'B', [[-672.7, -722.8], [-678.4, -711.5], [-661.8, -703.1], [-656.1, -714.4]]],
  ['301841844', 'B', [[-644.5, -712.4], [-643, -698.1], [-623.2, -700.3], [-624.8, -714.5]]],
  ['301842867', 'C', [[-744.7, -692.2], [-744.3, -675.7], [-703, -676.6], [-703.4, -693.1]]],
  ['301842868', 'C', [[-684.6, -679.8], [-684.6, -663.7], [-642.6, -663.9], [-642.6, -680]]],
];
// clusters (near / far swap per cluster; one cluster built per frame)
const CL = [[-545, -960], [-560, -850], [-535, -735], [-680, -800], [-690, -700]];
const FARD = 260;

// ---------- plan helpers ----------
const area2 = (r) => r.reduce((a, q, i) => { const n = r[(i + 1) % r.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0) / 2;
// drop near-colinear vertices (OSM splits long walls)
function simp(poly) {
  const r = poly.slice();
  for (let k = 0; k < 20 && r.length > 3; k++) {
    let hit = -1;
    for (let i = 0; i < r.length; i++) {
      const a = r[(i - 1 + r.length) % r.length], b = r[i], c = r[(i + 1) % r.length];
      const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
      if (lu < 0.4 || lv < 0.4 || (Math.abs(u[0] * v[1] - u[1] * v[0]) / (lu * lv) < 0.1 && u[0] * v[0] + u[1] * v[1] > 0)) { hit = i; break; }
    }
    if (hit < 0) break; r.splice(hit, 1);
  }
  return r;
}
// oriented rectangle along the longest edge
function orient(poly) {
  let best = 0, d = [1, 0];
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; } }
  const n = [-d[1], d[0]]; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of poly) { const u = x * d[0] + z * d[1], v = x * n[0] + z * n[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, c = [d[0] * cu + n[0] * cv, d[1] * cu + n[1] * cv];
  const P = (u, v) => [c[0] + d[0] * u + n[0] * v, c[1] + d[1] * u + n[1] * v];
  return { c, d, n, hl: (u1 - u0) / 2, hw: (v1 - v0) / 2, P };
}
const rectOf = (o, hl = o.hl, hw = o.hw) => [o.P(-hl, -hw), o.P(hl, -hw), o.P(hl, hw), o.P(-hl, hw)];
function outRing(ring, d) { // outward mitred offset (either winding)
  const sg = area2(ring) > 0 ? 1 : -1, n = ring.length;
  return ring.map((c, i) => {
    const p = ring[(i - 1 + n) % n], q = ring[(i + 1) % n];
    const d0 = [c[0] - p[0], c[1] - p[1]], d1 = [q[0] - c[0], q[1] - c[1]], l0 = Math.hypot(...d0), l1 = Math.hypot(...d1);
    const n0 = [d0[1] / l0 * sg, -d0[0] / l0 * sg], n1 = [d1[1] / l1 * sg, -d1[0] / l1 * sg];
    const m = [n0[0] + n1[0], n0[1] + n1[1]], lm = Math.hypot(...m) || 1, mm = [m[0] / lm, m[1] / lm], k = 1 / Math.max(0.35, mm[0] * n0[0] + mm[1] * n0[1]);
    return [c[0] + mm[0] * d * k, c[1] + mm[1] * d * k];
  });
}
const PLANS = FP.map(([id, type, poly]) => {
  const ring = type === 'A' ? simp(poly) : rectOf(orient(poly));
  return { id, type, poly, ring, o: orient(poly) };
});
const CLEAR = PLANS.map((p) => outRing(p.ring, p.type === 'A' ? 1.6 : 1.4));
export const lod = { defer: true, centre: [-615, -835], radius: 235, replaces: FP.map((f) => 'way/' + f[0]), clear: CLEAR };

// ---------- textures ----------
let _shingle = null;
const shingleTex = () => (_shingle ??= canvasTex(256, 256, (g, w, h) => { // asphalt 3-tab shingles, 2 x 2 m per tile (uv 0.5)
  const R = rng(57); g.fillStyle = '#3c3e41'; g.fillRect(0, 0, w, h);
  const rows = 14, tab = w / 6, rh = h / rows;
  for (let r = 0; r < rows; r++) for (let c = -1; c < 7; c++) {
    const v = 52 + R() * 26, x = c * tab + (r % 2 ? tab / 2 : 0); g.fillStyle = `rgb(${v | 0},${(v + 2) | 0},${(v + 5) | 0})`; g.fillRect(x + 1, r * rh + 1, tab - 2, rh - 1);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, r * rh + rh - 2, tab, 2);
  }
  for (let i = 0; i < 700; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.07)'; g.fillRect(R() * w, R() * h, 2, 1); }
}));

// ---------- dimensions (local y = 0 at the ground floor) ----------
const SB = [1 / 2.4, 1 / 1.62];
const A = { w1: [0.85, 2.45], w2: [3.85, 5.45], belt: [3.0, 3.26], wt: 6.35, fas: [6.35, 7.0], ov: 0.8, door: [1.7, 2.3], can: [2.72, 2.86] };
const Bt = { w1: [0.9, 2.4], w2: [3.7, 5.2], eave: 6.1, ov: 0.6, pitch: 0.36 };
const Ct = { rows: [[0.9, 2.3], [3.65, 5.05], [6.4, 7.8]], eave: 8.6, ov: 0.45, pitch: 0.47 };

export async function build(G = {}, zone = null) {
  const TT = terrainOf(G), hW = TT.h;
  const site = siteMats();
  const brickA = std({ map: brickTex({ seed: 1949, base: [184, 94, 68], jit: 18, dark: 0.1, light: 0.07, mortar: '#c9bdae' }), roughness: 0.88 });
  brickA.color.setRGB(1.9, 1.35, 1.0); const tintM = (m, r, g, b) => (m.color.setRGB(r, g, b), m);
  const K = kit(ID, {
    ...site,
    brickA,
    brickB: tintM(std({ map: brickTex({ seed: 1957, base: [150, 78, 60], jit: 22, dark: 0.18, light: 0.05, mortar: '#b8ad9f' }), roughness: 0.88 }), 1.6, 1.25, 1.0),
    brickC: tintM(std({ map: brickTex({ seed: 1969, base: [128, 72, 58], jit: 18, dark: 0.2, light: 0.05, mortar: '#a89e92' }), roughness: 0.9 }), 1.5, 1.2, 1.0),
    // round 5 (coordinator: the whites read blue-grey in shade): the albedos are warmed a touch and carry a faint warm emissive "bounce" term, so faces lit only
    //   by the blue sky read warm off-white like the photo instead of blue-grey (the sunlit faces barely change)
    stone: std({ color: 0xe8dcc2, roughness: 0.85, emissive: 0x3a2e1e, emissiveIntensity: 1 }), // round 3: a flat light limestone (the concrete034 map read slate-grey at the belt and sills)
    cconc: pbr('concrete034', { color: 0xd2cdc2, rough: 0.9, ns: 0.5 }),
    fascia: std({ color: 0xf1ede2, roughness: 0.45, metalness: 0.05, emissive: 0x463826, emissiveIntensity: 1 }),
    soffit: std({ color: 0xe8e3d6, roughness: 0.6, metalness: 0.02, emissive: 0x463826, emissiveIntensity: 1 }),
    wframe: std({ color: 0xf3efe3, roughness: 0.5, emissive: 0x463826, emissiveIntensity: 1 }),
    door: std({ color: 0xf6f2e7, roughness: 0.5, emissive: 0x463826, emissiveIntensity: 1 }),
    shingle: std({ map: shingleTex(), roughness: 0.92 }),
    glass: parallaxGlassMaterial({ name: 'hilltop_glass', room: [3, 2.6, 4], lit: 0.35, seed: 1949, color: 0x8b9aa6, envMapIntensity: 1.0, params: { side: DoubleSide } }),
    membrane: membraneMat(),
    farA: std({ map: farTex({ wall: '#a65a45', win: '#4c5862', frame: '#e8e6de', bay: 3.4, storey: 3.0, ww: 1.5, wh: 1.6, sill: 0.85, seed: 5 }), roughness: 0.9 }),
    farB: std({ map: farTex({ wall: '#935646', win: '#4c5862', frame: '#e2e0d8', bay: 3.2, storey: 2.8, ww: 1.2, wh: 1.5, sill: 0.9, seed: 6 }), roughness: 0.9 }),
    farC: std({ map: farTex({ wall: '#7e4c3e', win: '#4c5862', frame: '#dcdad2', bay: 3.2, storey: 2.75, ww: 1.4, wh: 1.4, sill: 0.9, seed: 7 }), roughness: 0.9 }),
    farBr: std({ color: 0x8e5242, roughness: 0.9 }),
  }, { FAR: FARD });
  // round 3 (hero photo): the bricks above are lifted with material colour multipliers (A 1.9/1.35/1.0, B and C less); the brick read dark and grey-brown in-game (shaded wall 60,51,53 against the photo's 101,73,54): lift and warm it, the 1957 / 1969 bricks less
  const { B, F, R } = K;
  const allBufs = () => [...Object.values(K.B), ...Object.values(K.F)];
  const mark = () => new Map(allBufs().map((b) => [b, b.p.length]));
  const lift = (m, dy) => { for (const b of allBufs()) { const s = m.get(b) ?? 0; for (let i = s + 1; i < b.p.length; i += 3) b.p[i] += dy; } };

  // walks / streets near the site (nearest point for the entry walks)
  const segs = [];
  for (const p of zone?.paths ?? []) {
    if (p.hw === 'steps') continue;
    const pts = p.points;
    for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]]; if (Math.max(a[0], b[0]) < -800 || Math.min(a[0], b[0]) > -420 || Math.max(a[1], b[1]) < -1060 || Math.min(a[1], b[1]) > -590) continue; segs.push([a, b, p.kind === 'road' ? (p.hw === 'service' ? 3 : 4.75) : 1]); }
  }
  const nearest = (x, z) => {
    let best = null, bd = Infinity;
    for (const [a, b, hw] of segs) { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)) : 0, px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - x, pz - z) - hw; if (d < bd) { bd = d; best = [px, pz, hw]; } }
    return best ? { p: [best[0], best[1]], d: bd, hw: best[2] } : null;
  };
  const inAnyClear = (x, z) => CLEAR.some((r) => K.inPoly(x, z, r));

  // ---------- window: white 6-over-6 sash units, limestone sill (round 4, coordinator: the photo's windows are white 6/6 sashes) ----------
  // each leaf is a double-hung unit: a white mullion between units, a meeting rail at mid height, 3 x 2 panes per sash
  const pane = (f, s0, y0, s1, y1, leaves, rows, sill = true) => {
    K.win(f, s0, y0, s1, y1, { dep: 0.13, reveal: B.cconc, frame: B.wframe, cols: 1, rows: [], fw: 0.09, flatFrame: true, blinds: 0.15, sill: sill ? { buf: B.stone, h: 0.1, ext: 0.07, o: 0.06 } : undefined });
    const o = -0.13 + 0.02 + 0.055, lw = (s1 - s0) / leaves, ym = (y0 + y1) / 2;
    for (let i = 1; i < leaves; i++) K.quad(B.wframe, f, s0 + lw * i - 0.05, y0, s0 + lw * i + 0.05, y1, o + 0.006); // mullion
    K.quad(B.wframe, f, s0, ym - 0.035, s1, ym + 0.035, o + 0.006); // meeting rails
    for (let i = 0; i < leaves; i++) for (const k of [1, 2]) { const s = s0 + lw * i + (lw * k) / 3; K.quad(B.wframe, f, s - 0.014, y0, s + 0.014, y1, o + 0.002); } // muntins: 3 columns
    for (const y of [(y0 + ym) / 2, (ym + y1) / 2]) K.quad(B.wframe, f, s0, y - 0.014, s1, y + 0.014, o + 0.004); // 2 rows per sash
  };
  // stoop + steps in front of a door at s (face f), local floor 0; gl(x, z) = local ground
  const stoop = (f, s, w, dep, gl, buf = B.cconc) => {
    const P0 = f.P(s, 0, dep), g0 = gl(P0[0], P0[2]);
    const yb = Math.min(-0.4, g0 - 0.3);
    K.blk(buf, f, s - w / 2, yb, s + w / 2, -0.02, 0, dep);
    const drop = -0.02 - g0, n = Math.max(0, Math.min(14, Math.round(drop / 0.17)));
    for (let i = 0; i < n; i++) { const y1 = -0.02 - (drop * (i + 1)) / (n + 1), o0 = dep + i * 0.3; K.blk(buf, f, s - w / 2 + 0.15, Math.min(yb, y1 - 0.5), s + w / 2 - 0.15, y1, o0, o0 + 0.3); }
    return f.P(s, 0, dep + n * 0.3 + 0.2);
  };
  // round 4 (coordinator, hero photo): a white panelled door with a glazed top, between glazed sidelights on wide openings
  const doorLeaves = (f, c, w, h) => {
    K.wall(B.cconc, f, c - w / 2, 0, c + w / 2, h, [], 1, 1, -0.14); // jamb back
    const side = w >= 1.4, lw = side ? Math.min(0.92, w - 0.7) : w - 0.08, d0 = c - lw / 2, d1 = c + lw / 2;
    K.quad(B.door, f, d0, 0.02, d1, h - 0.04, -0.12); // leaf
    K.quad(B.glass, f, d0 + 0.14, h * 0.6, d1 - 0.14, h - 0.2, -0.115, 1, 1, [0.25, 0.28, 0.32]); // glazed top
    K.quad(B.wframe, f, c - 0.015, h * 0.6, c + 0.015, h - 0.2, -0.11); K.quad(B.wframe, f, d0 + 0.14, (h * 0.6 + h - 0.2) / 2 - 0.015, d1 - 0.14, (h * 0.6 + h - 0.2) / 2 + 0.015, -0.11);
    for (const [y0, y1] of [[0.18, h * 0.3], [h * 0.34, h * 0.54]]) K.blk(B.door, f, d0 + 0.14, y0, d1 - 0.14, y1, -0.12, -0.1); // raised panels
    K.blk(B.metal, f, d1 - 0.16, 1.0, d1 - 0.08, 1.06, -0.12, -0.07); // handle
    if (side) for (const [a, b] of [[c - w / 2 + 0.05, d0 - 0.06], [d1 + 0.06, c + w / 2 - 0.05]]) { // sidelights: white frame, glass over a low panel
      K.quad(B.wframe, f, a, 0.02, b, h - 0.04, -0.125);
      K.quad(B.glass, f, a + 0.05, 0.75, b - 0.05, h - 0.12, -0.12, 1, 1, [0.25, 0.28, 0.32]);
      for (let y = 0.75 + (h - 0.87) / 4; y < h - 0.2; y += (h - 0.87) / 4) K.quad(B.wframe, f, a + 0.05, y - 0.014, b - 0.05, y + 0.014, -0.115);
    }
    if (side) for (const s of [d0 - 0.06, d1]) K.quad(B.wframe, f, s, 0.02, s + 0.06, h - 0.04, -0.118); // door frame posts
    // reveal
    const P = f.P; B.cconc.q(P(c - w / 2, 0, 0), P(c - w / 2, 0, -0.14), P(c - w / 2, h, -0.14), P(c - w / 2, h, 0), 1, 1); B.cconc.q(P(c + w / 2, 0, -0.14), P(c + w / 2, 0, 0), P(c + w / 2, h, 0), P(c + w / 2, h, -0.14), 1, 1);
    B.cconc.q(P(c - w / 2, h, 0), P(c - w / 2, h, -0.14), P(c + w / 2, h, -0.14), P(c + w / 2, h, 0), 1, 1);
  };
  // the 1949 entry canopy: thin flat white slab on two posts with the stepped key rail
  const canopy = (f, c, gl) => {
    const hw = 1.75, dep = 1.75, [y0, y1] = A.can;
    K.blk(B.fascia, f, c - hw, y0, c + hw, y1, 0, dep);
    for (const sd of [-1, 1]) {
      const s = c + sd * (hw - 0.12), p = f.P(s, 0, dep - 0.12), g = Math.min(-0.02, gl(p[0], p[2]));
      K.blk(B.wframe, f, s - 0.035, g, s + 0.035, y0, dep - 0.155, dep - 0.085);
      // stepped key rail beside the post: alternating horizontal / vertical flat bars, inward of the post
      let x = s, y = y0 - 0.25; const st = -sd * 0.16;
      for (let k = 0; k < 6 && y > 0.25; k++) { const x1 = x + (k % 2 ? -st : st); K.blk(B.wframe, f, Math.min(x, x1) - 0.015, y - 0.015, Math.max(x, x1) + 0.015, y + 0.015, dep - 0.135, dep - 0.105); K.blk(B.wframe, f, x1 - 0.015, y - 0.33, x1 + 0.015, y, dep - 0.135, dep - 0.105); x = x1; y -= 0.33; }
    }
    // light under the canopy
    const p = f.P(c, y0 - 0.02, 0.6); K.cyl(B.lamp, p[0], p[2], 0.12, y0 - 0.08, y0 - 0.01, 8);
  };

  // ---------- 1949 type ----------
  const buildA = (pl, fl, gl) => {
    const ring = pl.ring, faces = K.ringFaces(ring, 0.3), maxL = Math.max(...faces.map((f) => f.L));
    const yLow = Math.min(...ring.map(([x, z]) => gl(x, z))) - 0.35;
    const doors = [];
    let ndoor = 0;
    for (const f of faces) {
      const L = f.L, units = [], isDoor = L >= 12 && L >= 0.84 * maxL && ndoor < 2;
      if (isDoor) {
        ndoor++;
        units.push({ c: L / 2, k: 'd' });
        for (const [d, k] of [[2.75, 't'], [5.95, 'n'], [8.75, 't'], [11.9, 'n'], [14.6, 't']]) { const hw = k === 't' ? 1.13 : 0.4; if (d + hw + 0.9 <= L / 2) { units.push({ c: L / 2 - d, k }); units.push({ c: L / 2 + d, k }); } }
      } else if (L >= 13) {
        const n = Math.floor((L - 2) / 3.6), sp = (L - 2) / n;
        for (let i = 0; i < n; i++) units.push({ c: 1 + sp * (i + 0.5), k: (i + (n % 2 ? 0 : 1)) % 2 ? 'n' : 't' });
      } else if (L >= 7.5) { units.push({ c: L * 0.27, k: 'n' }, { c: L * 0.73, k: 'n' }); }
      else if (L >= 3.2) units.push({ c: L / 2, k: 'n' });
      const holes = [], wins = [];
      for (const u of units) {
        const hw = u.k === 't' ? 1.13 : u.k === 'n' ? 0.4 : A.door[0] / 2;
        if (u.k === 'd') { holes.push([u.c - hw, 0, u.c + hw, A.door[1]]); wins.push([u.c - 0.4, A.w2[0], u.c + 0.4, A.w2[1], 2]); continue; }
        for (const [y0, y1] of [A.w1, A.w2]) { holes.push([u.c - hw, y0, u.c + hw, y1]); wins.push([u.c - hw, y0, u.c + hw, y1, u.k === 't' ? 3 : 1]); }
      }
      for (const w of wins) if (!holes.some((h) => h[0] === w[0] && h[1] === w[1])) holes.push(w.slice(0, 4));
      K.wall(B.brickA, f, 0, yLow, L, A.wt, holes, SB[0], SB[1]);
      K.blk(B.stone, f, -0.05, A.belt[0], L + 0.05, A.belt[1], 0, 0.05);
      for (const w of wins) pane(f, w[0], w[1], w[2], w[3], w[4], 4);
      for (const u of units) if (u.k === 'd') {
        doorLeaves(f, u.c, A.door[0], A.door[1]);
        canopy(f, u.c, gl);
        doors.push({ f, front: stoop(f, u.c, 3.2, 1.75, gl) });
      }
      // far: brick-with-windows above the floor, plain brick below
      K.quad(F.farA, f, 0, 0, L, A.fas[0], 0, 1 / 3.4, 1 / 3.0);
      if (yLow < -0.05) K.quad(F.farBr, f, 0, yLow, L, 0, 0, 1, 1);
    }
    // deep flat roof with the white fascia overhang
    const out = outRing(ring, A.ov);
    fillPoly(B.membrane, out, A.fas[1], 0.5);
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length, a = ring[i], b = ring[j], p = out[i], q = out[j];
      const qd = [[a[0], A.fas[0], a[1]], [b[0], A.fas[0], b[1]], [q[0], A.fas[0], q[1]], [p[0], A.fas[0], p[1]]];
      const ny = (qd[1][2] - qd[0][2]) * (qd[2][0] - qd[0][0]) - (qd[1][0] - qd[0][0]) * (qd[2][2] - qd[0][2]);
      if (ny > 0) B.soffit.q(...qd, 0.5, 0.5); else B.soffit.q(qd[3], qd[2], qd[1], qd[0], 0.5, 0.5);
    }
    for (const f of K.ringFaces(out, 0.05)) { K.quad(B.fascia, f, 0, A.fas[0], f.L, A.fas[1]); K.quad(F.fascia, f, 0, A.fas[0], f.L, A.fas[1]); K.blk(B.coping, f, 0, A.fas[1] - 0.02, f.L, A.fas[1] + 0.05, -0.12, 0.02); }
    fillPoly(F.membrane, out, A.fas[1], 0.5);
    // roof drains / a vent or two
    const c = pl.o.c; K.box(B.metal, c[0] - 0.4, A.fas[1], c[1] - 0.4, c[0] + 0.4, A.fas[1] + 0.5, c[1] + 0.4, 1);
    return doors;
  };

  // ---------- 1957 type (hip) and 1969 type (gable) via K.bar ----------
  const winsOn = (f, L, rows, ww, leaves, panes, edge, opts = {}) => {
    const n = Math.max(1, Math.round((L - 2 * edge) / (opts.bay ?? 3.2))), bay = (L - 2 * edge) / n, holes = [], wins = [];
    const cs = Array.from({ length: n }, (_, k) => edge + (k + 0.5) * bay);
    const dset = new Set(opts.doors ?? []);
    for (const [i, c] of cs.entries()) {
      if (dset.has(i)) { holes.push([c - 0.5, 0, c + 0.5, 2.15]); for (const [y0, y1] of rows.slice(1)) { holes.push([c - ww / 4, y0 + 0.2, c + ww / 4, y1]); wins.push([c - ww / 4, y0 + 0.2, c + ww / 4, y1, 1]); } continue; }
      for (const [y0, y1] of rows) { holes.push([c - ww / 2, y0, c + ww / 2, y1]); wins.push([c - ww / 2, y0, c + ww / 2, y1, leaves]); }
    }
    return { holes, wins, cs, bay };
  };
  const buildBar = (pl, kind, fl, gl, units) => {
    const doors = [], T = kind === 'B' ? Bt : Ct, brick = kind === 'B' ? B.brickB : B.brickC, rows = kind === 'B' ? [Bt.w1, Bt.w2] : Ct.rows;
    const yLowAll = Math.min(...pl.ring.map(([x, z]) => gl(x, z))) - 0.35;
    for (const u of units) {
      const hw = u.hw, ridge = T.eave + hw * T.pitch;
      const ends = kind === 'B' ? ['hip', 'hip'] : ['gable', 'gable'];
      K.bar(u.pts, hw * 2, T.eave, ridge, {
        ends, roof: 'shingle', soffit: 'soffit', wall: brick, su: SB[0], sv: SB[1], ov: T.ov, gov: 0.35,
        wallFn: (f, y0, y1, info) => {
          const L = f.L, side = info.end === undefined;
          const ww = kind === 'B' ? 1.2 : 1.4;
          let dIdx = [];
          const w0 = winsOn(f, L, rows, ww, 2, 2, 0.9, { bay: kind === 'B' ? 3.4 : 3.2 });
          if (side && (u.doors ?? true)) { const n = w0.cs.length; dIdx = kind === 'B' ? [Math.floor(n / 2)] : n >= 6 ? [Math.floor(n * 0.25), Math.floor(n * 0.75)] : [Math.floor(n / 2)]; }
          const { holes, wins, cs } = side ? winsOn(f, L, rows, ww, 2, 2, 0.9, { bay: kind === 'B' ? 3.4 : 3.2, doors: dIdx }) : winsOn(f, L, rows, ww, 2, 2, 1.6, { bay: 4.2 });
          const yl = Math.min(yLowAll, Math.min(gl(f.P(0, 0)[0], f.P(0, 0)[2]), gl(f.P(L, 0)[0], f.P(L, 0)[2])) - 0.35);
          K.wall(brick, f, 0, yl, L, y1, holes, SB[0], SB[1]);
          K.blk(B.cconc, f, -0.04, yl, L + 0.04, 0.35, 0, 0.04); // concrete foundation band
          for (const w of wins) pane(f, w[0], w[1], w[2], w[3], w[4], 2);
          for (const i of dIdx) {
            const c = cs[i];
            doorLeaves(f, c, 1.0, 2.15);
            K.blk(B.cconc, f, c - 1.0, 2.35, c + 1.0, 2.5, 0, 1.1); // flat concrete hood
            doors.push({ f, front: stoop(f, c, 1.8, 1.2, gl) });
          }
          K.quad(kind === 'B' ? F.farB : F.farC, f, 0, 0, L, y1, 0, 1 / (kind === 'B' ? 3.2 : 3.2), 1 / (kind === 'B' ? 2.8 : 2.75));
          if (yl < -0.05) K.quad(F.farBr, f, 0, yl, L, 0, 0, 1, 1);
          if (!side && kind !== 'B') { const top = f.P(L / 2, ridge), l = f.P(0, y1), r2 = f.P(L, y1); F.farBr.tri(l, r2, top, [0, 0], [1, 0], [0.5, 1]); }
        },
      });
      // brick party walls through the roof (the light strips on the aerial)
      if (u.party) for (const t of u.party) {
        const a = u.pts[0], b = u.pts[u.pts.length - 1], d = [(b[0] - a[0]), (b[1] - a[1])], Lb = Math.hypot(...d), e = [d[0] / Lb, d[1] / Lb], nn = [-e[1], e[0]];
        const m = [a[0] + d[0] * t, a[1] + d[1] * t], th = 0.25, ext = hw + T.ov * 0.6, rs = T.pitch;
        for (const sd of [-1, 1]) {
          const P = (v, y, s) => [m[0] + e[0] * s * th + nn[0] * v, y, m[1] + e[1] * s * th + nn[1] * v];
          const yv = (v) => ridge - Math.abs(v) * rs + 0.3;
          const v0 = sd * ext;
          // faces on both sides of the wall (s = -1 / +1) as two quads per roof side
          for (const s of [-1, 1]) {
            const q = [P(0, T.eave - 0.4, s), P(v0, T.eave - 0.4, s), P(v0, yv(v0), s), P(0, yv(0), s)];
            const nx = (q[1][1] - q[0][1]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][1] - q[0][1]), nz = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]);
            const want = s * (e[0] * nx + e[1] * nz) > 0; (want ? B.brickC.q(...q, SB[0], SB[1]) : B.brickC.q(q[3], q[2], q[1], q[0], SB[0], SB[1]));
          }
          // cap
          const c4 = [P(0, yv(0), -1), P(v0, yv(v0), -1), P(v0, yv(v0), 1), P(0, yv(0), 1)];
          const up = (c4[1][2] - c4[0][2]) * (c4[2][0] - c4[0][0]) - (c4[1][0] - c4[0][0]) * (c4[2][2] - c4[0][2]);
          if (up > 0) B.coping.q(...c4); else B.coping.q(c4[3], c4[2], c4[1], c4[0]);
          // end face
          const e4 = [P(v0, T.eave - 0.4, -1), P(v0, T.eave - 0.4, 1), P(v0, yv(v0), 1), P(v0, yv(v0), -1)];
          const ox = (e4[1][1] - e4[0][1]) * (e4[2][2] - e4[0][2]) - (e4[1][2] - e4[0][2]) * (e4[2][1] - e4[0][1]), oz = (e4[1][0] - e4[0][0]) * (e4[2][1] - e4[0][1]) - (e4[1][1] - e4[0][1]) * (e4[2][0] - e4[0][0]);
          if (sd * (nn[0] * ox + nn[1] * oz) > 0) B.brickC.q(...e4, SB[0], SB[1]); else B.brickC.q(e4[3], e4[2], e4[1], e4[0], SB[0], SB[1]);
        }
      }
    }
    return doors;
  };

  // ---------- build, cluster by cluster ----------
  const root = new Group(); root.name = ID;
  const clusters = CL.map((c) => ({ c, near: new Group(), far: new Group(), tris: 0, trisFar: 0 }));
  for (const cl of clusters) { cl.far.visible = FORCE_FAR; cl.near.visible = !FORCE_FAR; root.add(cl.near, cl.far); }
  const flush = (cl) => {
    for (const b of Object.values(K.B)) if (b.p.length) { cl.tris += b.tris; cl.near.add(b.mesh()); b.p = []; b.n = []; b.uv = []; if (b.c) b.c = []; b.tris = 0; }
    for (const b of Object.values(K.F)) if (b.p.length) { cl.trisFar += b.tris; const m = b.mesh(); m.receiveShadow = false; cl.far.add(m); b.p = []; b.n = []; b.uv = []; if (b.c) b.c = []; b.tris = 0; }
  };
  const solids = [], trees = [], allDoors = [];
  const yieldF = () => new Promise((res) => { let done = false; const go = () => { if (!done) { done = true; res(); } }; if (typeof requestAnimationFrame === 'function') requestAnimationFrame(go); setTimeout(go, 40); });
  const byCl = clusters.map(() => []);
  for (const pl of PLANS) { let bi = 0, bd = Infinity; CL.forEach((c, i) => { const d = Math.hypot(pl.o.c[0] - c[0], pl.o.c[1] - c[1]); if (d < bd) { bd = d; bi = i; } }); byCl[bi].push(pl); }
  for (let ci = 0; ci < clusters.length; ci++) {
    if (ci) await yieldF();
    for (const pl of byCl[ci]) {
      // floor level: near the uphill grade (stepped chains of the 1949 type follow the slope one floor per step)
      const fl = TT.t ? TT.pct(pl.ring, 0.85) + 0.4 : 0.4;
      const gl = (x, z) => hW(x, z) - fl;
      const m = mark();
      let doors;
      if (pl.type === 'A') doors = buildA(pl, fl, gl);
      else if (pl.type === 'B') doors = buildBar(pl, 'B', fl, gl, [{ pts: [pl.o.P(-pl.o.hl, 0), pl.o.P(pl.o.hl, 0)], hw: pl.o.hw }]);
      else if (pl.type === 'C') doors = buildBar(pl, 'C', fl, gl, [{ pts: [pl.o.P(-pl.o.hl, 0), pl.o.P(pl.o.hl, 0)], hw: pl.o.hw, party: [0.25, 0.75] }]);
      else { // staggered chain of three 1969 units
        const o = pl.o, l3 = (2 * o.hl) / 3, hw = o.hw - 1.0;
        doors = buildBar(pl, 'C', fl, gl, [0, 1, 2].map((i) => { const v = (i % 2 ? 1 : -1) * 0.95, u0 = -o.hl + l3 * i, u1 = u0 + l3; return { pts: [o.P(u0, v), o.P(u1, v)], hw }; }));
      }
      lift(m, fl);
      for (const d of doors) allDoors.push({ ...d, fl });
      const top = pl.type === 'A' ? A.fas[1] : pl.type === 'B' ? Bt.eave + pl.o.hw * Bt.pitch : Ct.eave + pl.o.hw * Ct.pitch;
      solids.push({ poly: pl.type === 'A' ? pl.ring : rectOf(pl.o), baseY: Math.min(...pl.ring.map(([x, z]) => hW(x, z))) - 1.5, topY: fl + top, surface: 'brick' });
    }
    // site work for this cluster's entries (world y)
    for (const pl of byCl[ci]) void pl;
    const mine = allDoors.splice(0);
    for (const d of mine) {
      const fr = [d.front[0], d.front[2]], nb = nearest(fr[0], fr[1]);
      if (nb && nb.d > 0.6 && nb.d < 32) {
        const L = Math.hypot(nb.p[0] - fr[0], nb.p[1] - fr[1]), k = Math.max(0, (L - nb.hw + 0.3) / L), q = [fr[0] + (nb.p[0] - fr[0]) * k, fr[1] + (nb.p[1] - fr[1]) * k];
        drapeRibbon(B.conc, [fr, q], 1.4, hW, 0, 0.06, 0.3);
      }
      // a shrub either side of the entry, a tree out front now and then
      const f = d.f, s = f.at(fr[0], fr[1]);
      for (const sd of [-1, 1]) { const p = f.P(s + sd * 2.6, 0, 0.9); if (R() < 0.7) shrubLine(B, [[p[0], p[2]], [p[0] + f.e[0] * sd * 1.6, p[2] + f.e[1] * sd * 1.6]], (x, z) => hW(x, z), R, { gap: 0.9, r: 0.42, mats: [B.shrub, B.shrub2, B.yew] }); }
      if (R() < 0.45) { const p = f.P(s + (R() < 0.5 ? -7 : 7), 0, 7 + R() * 4); if (!inAnyClear(p[0], p[2]) && !(nearest(p[0], p[2])?.d < 1.5)) trees.push([p[0], p[2], ['maple', 'oak', 'linden', 'locust'][(R() * 4) | 0], 0.75 + R() * 0.3]); }
    }
    flush(clusters[ci]);
  }

  // ---------- parked cars, lamps (one more batch) ----------
  await yieldF();
  // round 4: glossy car paints from the kit (silver, white, grey and black dominate)
  const carAt = (x, z, yaw) => { if (inAnyClear(x, z)) return; const y = hW(x, z); car(B, x, y + 0.02, z, yaw, carPaint(B, R)); };
  const extra = { c: [-620, -800], near: new Group(), far: new Group(), tris: 0, trisFar: 0 };
  // Hilltop Drive lot (west of the 1949 loop): four rows heading east-west
  for (const x of [-655.5, -641.2, -636.6, -626.4]) for (let z = -852; z <= -804; z += 2.7) if (R() < 0.82) carAt(x, z, R() < 0.5 ? 0 : Math.PI);
  // cul-de-sac ring off Hilltop Drive
  for (let i = 0; i < 20; i++) { const a = -0.9 + (i / 20) * 5.0, r = 15.2; if (R() < 0.8) carAt(-645 + Math.cos(a) * r, -739 + Math.sin(a) * r, a + (R() < 0.5 ? 0 : Math.PI)); }
  // the rows along Hilltop Drive north of the 1969 blocks
  for (const z of [-757.6, -744.6]) for (let x = -742; x <= -668; x += 2.7) if (R() < 0.75) carAt(x, z, Math.PI / 2 + (R() < 0.5 ? 0 : Math.PI));
  // kerbside along Ross Ade Drive (the loop)
  { const road = [[-554, -937], [-567, -929], [-574, -923], [-581, -912], [-584, -901], [-584, -891], [-581, -876], [-572, -842], [-570, -829], [-569, -818], [-569, -784], [-567, -774]];
    for (let i = 0; i + 1 < road.length; i++) { const [a, b] = [road[i], road[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-e[1], e[0]];
      for (let s = 3; s < L; s += 6.2) if (R() < 0.55) { const sd = R() < 0.6 ? 1 : -1; carAt(a[0] + e[0] * s + n[0] * 3.4 * sd, a[1] + e[1] * s + n[1] * 3.4 * sd, Math.atan2(e[1], e[0])); } } }
  // lamps along the main walks
  for (const [x, z] of [[-560, -898], [-575, -860], [-562, -810], [-560, -770], [-534, -712], [-512, -680], [-600, -785], [-640, -788], [-676, -770], [-700, -760], [-660, -752], [-690, -700], [-600, -830], [-640, -720]]) if (!inAnyClear(x, z)) campusLamp(B, x, hW(x, z), z);
  flush(extra); root.add(extra.near);

  // ---------- trees, pump ----------
  const tg = buildWalkTrees({ trees: trees.map(([x, z, sp, scale]) => ({ x, z, y: hW(x, z), sp, scale })) });
  tg.name = 'props'; root.add(tg);
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.onBeforeRender = (r, sc, camera) => {
    if (!FORCE_FAR) for (const cl of clusters) { const d = Math.hypot(camera.position.x - cl.c[0], camera.position.z - cl.c[1]), f = d > FARD + (cl.far.visible ? -12 : 0); cl.far.visible = f; cl.near.visible = !f; }
    const dE = Math.hypot(camera.position.x - extra.c[0], camera.position.z - extra.c[1]); extra.near.visible = !FORCE_FAR && dE < FARD + 40;
    tg.update(camera);
  };
  root.add(pump);
  const tris = clusters.reduce((s, c) => s + c.tris, 0) + extra.tris, trisFar = clusters.reduce((s, c) => s + c.trisFar, 0);
  return {
    id: ID, group: root, solids, boxes: [], terrainAware: true, view: VIEW, clear: CLEAR, replaces: lod.replaces, update() {},
    stats: { tris, trisFar, trees: trees.length, buildings: PLANS.length, clusters: clusters.map((c) => [c.tris, c.trisFar]), props: extra.tris },
  };
}
