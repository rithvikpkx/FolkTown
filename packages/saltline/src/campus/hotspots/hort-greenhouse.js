// Horticulture greenhouses (HGRH) and the south part of the Jules Janick Horticulture Garden. OSM way/117396624 is one 6.6 m footprint for
// the whole complex; this module replaces it (and the garden gazebo, way/942297382) with the parts read from USGS 3DEP LiDAR
// (data/raw/alt-dorms-w/lidar-hort.npz) and the 2024 ortho:
//  - head house (hgrh-headhouse, hgrh-headhouse-bench): one storey of very dark purple-brown brick under a salmon clay-tile hip roof,
//    eave 4.0 m, E-W ridge 7.2 m, white fascia and gutter, small limestone corbels under the eave; on the north face a white arched
//    triple window, white double doors with 8-lite tops on a concrete step, a low white picket fence, tall white multi-pane windows,
//    a French door with a lantern, basement vents; a white board shed with a shingle roof by the doors; a steel flue near the ridge.
//  - connector glasshouse north of the head house (x -40.6..-30.5, N-S ridge 6.2 m), a flat-roofed brick service block (parapet 6.1 m)
//    with three glazed roof monitors, a low brick link (4.1 m) and a neck to the west range.
//  - glass ranges, ridge-and-furrow with E-W ridges (LiDAR: valleys every 9.5 m): west range x -72.9..-43 (6 bays, gutter 4.8, ridge 6.4),
//    east range x -21.6..8.3 (6 bays, gutter 4.5, ridge 6.4), south-east house (2 bays, gutter 4.2, ridge 5.8) on a glass link. Concrete
//    knee walls, white aluminium frames: gutters, ridge bars, rafters every ~3 m, glazing bars every ~0.6 m, purlins, ridge vents (some
//    open), gable mullions; clear glass shows posts, benches and plants inside.
//  - garden (hort-garden-pavilions, hort-garden-pergola): grey paver walks (OSM footways), dense beds, the stained timber gazebo with a
//    clay-tile roof and king-post trusses, the weathered timber pergola gate on Marsteller Street, benches, trees from the LiDAR.
// build(G, zone) -> contract object. Helpers: lib/alt-dorms-w-ag-south.js, lib/alt-dorms-w-fh.js.
import { kit, farTex } from './lib/g5-farwest-kit.js';
import { std, inPoly } from './lib/common.js';
import { clayTile, hipRoof, sconce, leafMat, leafyShrubs, fernMat, ferns } from './lib/alt-dorms-w-fh.js';
import { ventTex, setTex, hipCaps, gutters, bandBrickTex, NB_SU as SU, NB_SV as SV, flowerMats, flowerBeds, FLOWERS, foliageMat, domeShrubs } from './lib/alt-dorms-w-ag-south.js';

const NOTREES = typeof location !== 'undefined' && /[?&]notrees=1/.test(location.search);

const OSM = [[-44.77, 665.04], [-44.88, 678.94], [-28.94, 679.08], [-28.95, 681.5], [-46.87, 681.34], [-46.7, 660.46], [-58.11, 660.36], [-72.55, 660.24], [-72.86, 697.7], [-59.73, 697.81], [-59.76, 700.66], [-72.91, 700.55], [-73.42, 757.75], [-43.32, 758.01], [-42.81, 701.07], [-56.24, 700.95], [-56.21, 697.58], [-32.88, 697.79], [-25.07, 690.38], [-25.03, 684.65], [-21.64, 684.68], [-22.03, 741.58], [-8.83, 741.67], [-8.86, 745.45], [-19.82, 745.37], [-19.91, 758.95], [5.81, 759.12], [5.9, 745.75], [-5.49, 745.67], [-5.46, 741.48], [7.89, 741.58], [8.28, 684.79], [-5.19, 684.7], [-5.17, 682.23], [-25.1, 682.1], [-25.09, 678.92], [-8.85, 679.03], [-8.76, 665.44], [-26.65, 665.32], [-32.75, 665.29], [-32.75, 664.63], [-30.52, 664.65], [-30.44, 652.99], [-40.57, 652.93], [-40.62, 660.49], [-40.64, 664.58], [-38.42, 664.59], [-38.43, 665.1]];
const GAZ = [[-4.34, 666.12], [1.64, 666.22], [1.76, 658.49], [-1.21, 658.45], [-4.22, 658.4]];
const HH = [[-44.8, 665.0], [-8.8, 665.4], [-8.85, 679.0], [-44.9, 678.9]];
const BLOCK = [[-72.55, 660.24], [-46.7, 660.46], [-46.8, 679.0], [-25.08, 679.0], [-25.05, 690.38], [-32.88, 697.79], [-72.86, 697.7]];
const LINK = [[-25.1, 679.0], [-5.2, 679.0], [-5.2, 684.7], [-21.64, 684.7], [-21.64, 682.15], [-25.1, 682.15]];
const NECK = [[-59.75, 697.7], [-56.2, 697.7], [-56.2, 700.7], [-59.75, 700.7]];
const GARDEN = [[16.4, 646.0], [16.0, 672.5], [12.2, 674.6], [8.4, 679.9], [8.3, 684.75], [-5.2, 684.7], [-5.2, 679.05], [-8.85, 679.03], [-8.76, 665.44], [-30.5, 665.3], [-30.44, 652.99], [-40.57, 652.93], [-40.6, 660.48], [-58.1, 660.4], [-58.0, 651.3], [-41.8, 648.8], [-44.6, 646.5], [-17.0, 646.5], [-17.0, 646.0]];
const zN = (x) => 665.0 + ((x + 44.8) / 36) * 0.4; // head house north wall line
const EW = (u, y, v) => [u, y, v], NS = (u, y, v) => [v, y, u];

// box beam of width w (horizontal, across) and depth h along the 3D segment a-b (4 sides, no ends)
function beam(buf, a, b, w, h) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]); if (L < 1e-4) return;
  d[0] /= L; d[1] /= L; d[2] /= L;
  let s = [-d[2], 0, d[0]], ls = Math.hypot(s[0], s[2]); if (ls < 1e-3) { s = [1, 0, 0]; ls = 1; } s = [s[0] / ls, 0, s[2] / ls];
  const u = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
  const C = (p, i, j) => [p[0] + (s[0] * w * i + u[0] * h * j) / 2, p[1] + (s[1] * w * i + u[1] * h * j) / 2, p[2] + (s[2] * w * i + u[2] * h * j) / 2];
  const Q = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let k = 0; k < 4; k++) { const [i0, j0] = Q[k], [i1, j1] = Q[(k + 1) % 4]; buf.q(C(a, i0, j0), C(b, i0, j0), C(b, i1, j1), C(a, i1, j1), 1, 1); }
}
// solid strip of thickness t along the plan segment a-b
const slab = (K, buf, a, b, t, y0, y1, su = 1, sv = 1) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(-(b[1] - a[1]) / L) * t / 2, ((b[0] - a[0]) / L) * t / 2];
  K.prism(buf, [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], y0, y1, su, sv);
};

// ridge-and-furrow glasshouse in local (u along the ridges, v across the bays) mapped to world by P(u, y, v)
function range(K, o, plants) {
  const { B, F } = K, P = o.P, { u0, u1, v0, v1, n, gut, ridge } = o, y0 = o.y0 ?? 0, knee = o.knee ?? 0.8, yk = y0 + knee, bw = (v1 - v0) / n;
  const nr = Math.max(1, Math.round((u1 - u0) / 3)), ng = Math.max(2, Math.round((u1 - u0) / 0.62));
  const P2 = (u, v) => { const p = P(u, 0, v); return [p[0], p[2]]; };
  const roofY = (v) => { const j = Math.min(n - 1, Math.max(0, Math.floor((v - v0) / bw))), vm = v0 + (j + 0.5) * bw; return gut + (ridge - gut) * (1 - Math.abs(v - vm) / (bw / 2)); };
  const uAt = (k, m) => u0 + (k * (u1 - u0)) / m;
  for (let j = 0; j < n; j++) {
    const va = v0 + j * bw, vb = va + bw, vm = va + bw / 2;
    for (const vs of [va, vb]) { // the two slopes, gutter (vs) to ridge (vm)
      const q = [P(u0, gut, vs), P(u1, gut, vs), P(u1, ridge, vm), P(u0, ridge, vm)];
      B.gl.q(...q, 1, 1); F.fglass.q(...q, 1, 1);
      for (let k = 0; k <= nr; k++) beam(B.gf, P(uAt(k, nr), gut + 0.05, vs), P(uAt(k, nr), ridge + 0.05, vm), 0.07, 0.1);
      for (let k = 1; k < ng; k++) beam(B.gf, P(uAt(k, ng), gut + 0.03, vs), P(uAt(k, ng), ridge + 0.03, vm), 0.035, 0.045);
      beam(B.gf, P(u0, (gut + ridge) / 2 + 0.05, (vs + vm) / 2), P(u1, (gut + ridge) / 2 + 0.05, (vs + vm) / 2), 0.05, 0.07); // purlin
    }
    beam(B.gf, P(u0 - 0.05, ridge + 0.08, vm), P(u1 + 0.05, ridge + 0.08, vm), 0.14, 0.12); // ridge bar
    if (o.vents !== false) { // hinged ridge vents on the va slope between the rafters, every other one propped open
      const tv = va - vm, ty = gut - ridge, tl = Math.hypot(tv, ty), t = [tv / tl, ty / tl], nn = [t[1], -t[0]];
      for (let k = 0; k < nr; k++) {
        const ua = uAt(k, nr) + 0.12, ub = uAt(k + 1, nr) - 0.12, op = (k + j) % 2 === 0 ? 0.3 : 0, L = Math.min(1.0, tl * 0.4);
        const dv = (t[0] * Math.cos(op) + nn[0] * Math.sin(op)) * L, dy = (t[1] * Math.cos(op) + nn[1] * Math.sin(op)) * L, yh = ridge + 0.1;
        const q = [P(ua, yh + dy, vm + dv), P(ub, yh + dy, vm + dv), P(ub, yh, vm), P(ua, yh, vm)];
        B.gl.q(...q, 1, 1); beam(B.gf, q[0], q[1], 0.05, 0.05); beam(B.gf, q[0], q[3], 0.05, 0.05); beam(B.gf, q[1], q[2], 0.05, 0.05);
        if (op > 0) beam(B.gf, P((ua + ub) / 2, yh + dy, vm + dv), P((ua + ub) / 2, yh + t[1] * L, vm + t[0] * L), 0.03, 0.03);
      }
    }
  }
  for (let j = 0; j <= n; j++) { const v = v0 + j * bw; beam(B.gf, P(u0 - 0.12, gut - 0.05, v), P(u1 + 0.12, gut - 0.05, v), j === 0 || j === n ? 0.2 : 0.32, 0.17); } // gutters
  for (const u of [u0, u1]) for (let j = 0; j < n; j++) { // glazed gable ends
    const va = v0 + j * bw, vb = va + bw, vm = va + bw / 2, t = [P(u, gut, va), P(u, gut, vb), P(u, ridge, vm)];
    B.gl.tri(...t, [0, 0], [1, 0], [0.5, 1]); F.fglass.tri(...t, [0, 0], [1, 0], [0.5, 1]);
    beam(B.gf, P(u, gut, va), P(u, ridge + 0.05, vm), 0.09, 0.11); beam(B.gf, P(u, ridge + 0.05, vm), P(u, gut, vb), 0.09, 0.11);
    for (let v = va + 0.62; v < vb - 0.3; v += 0.62) beam(B.gf, P(u, gut, v), P(u, roofY(v), v), 0.045, 0.05);
  }
  const C4 = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  for (let i = 0; i < 4; i++) { // knee walls, glass walls, mullions, posts, rails
    if (o.skip?.includes(i)) continue;
    const [ua, va] = C4[i], [ub, vb] = C4[(i + 1) % 4], a = P2(ua, va), b = P2(ub, vb), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (knee > 0.01) { slab(K, B[o.kneeBuf ?? 'knee'], a, b, 0.26, y0, yk, 0.5, 0.5); slab(K, B.coping, a, b, 0.32, yk, yk + 0.05); }
    B.gl.q([a[0], yk, a[1]], [b[0], yk, b[1]], [b[0], gut, b[1]], [a[0], gut, a[1]], 1, 1);
    F.fglass.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], gut, b[1]], [a[0], gut, a[1]], 1, 1);
    const nm = Math.max(1, Math.round(L / 0.62)), ym = yk + (gut - yk) * 0.6;
    for (let k = 0; k <= nm; k++) { const t = k / nm, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, post = k % 5 === 0 || k === nm; beam(B.gf, [x, yk + 0.05, z], [x, gut, z], post ? 0.09 : 0.04, post ? 0.12 : 0.05); }
    beam(B.gf, [a[0], ym, a[1]], [b[0], ym, b[1]], 0.05, 0.06); beam(B.gf, [a[0], yk + 0.08, a[1]], [b[0], yk + 0.08, b[1]], 0.06, 0.08);
  }
  if (o.floor !== false) K.fillPoly(B.gfloor, C4.map(([u, v]) => P2(u, v)), y0 + 0.03, 0.5);
  for (let j = 1; j < n; j++) { const v = v0 + j * bw; for (let k = 0; k <= nr; k += 2) { const p = P(uAt(k, nr), y0, v); beam(B.gf, p, [p[0], gut - 0.12, p[2]], 0.1, 0.1); } } // posts under the valleys
  if (o.benches !== false) for (let j = 0; j < n; j++) { // growing benches with plants
    const vm = v0 + (j + 0.5) * bw, hw = Math.min(0.85, bw * 0.15);
    for (const dv of [-bw * 0.24, bw * 0.24]) {
      const bv = vm + dv, ua = u0 + 1.0, ub = u1 - 1.0;
      K.prism(B.bench, [P2(ua, bv - hw), P2(ub, bv - hw), P2(ub, bv + hw), P2(ua, bv + hw)], y0 + 0.72, y0 + 0.8, 0.5, 0.5);
      for (let u = ua + 0.3; u < ub; u += 2.6) for (const s of [-1, 1]) { const p = P(u, y0, bv + s * (hw - 0.1)); beam(B.dark, p, [p[0], y0 + 0.72, p[2]], 0.05, 0.05); }
      for (let u = ua + 0.4; u < ub - 0.2; u += 0.85) for (const s of [-1, 1]) {
        if (K.R() < 0.12) continue;
        const p = P2(u + (K.R() - 0.5) * 0.25, bv + s * hw * 0.5), r = K.R();
        const m = r < 0.38 ? 'leaf' : r < 0.66 ? 'fern' : r < 0.84 ? 'grass' : Object.keys(FLOWERS)[Math.floor(K.R() * 7)];
        (plants[m] ??= []).push([...p, y0 + 0.8]);
      }
    }
  }
}

export async function build() {
  const K = kit('hort-greenhouse', {
    leaf: leafMat({ base: [58, 88, 42], seed: 21 }), fern: fernMat({ base: [70, 104, 48], seed: 22 }), grass: fernMat({ base: [98, 128, 58], seed: 23 }), ...flowerMats(),
    brick: std({ map: bandBrickTex(117, [76, 48, 44], [58, 36, 34], '#857b72'), roughness: 0.92 }), // head house: very dark purple-brown
    brickR: std({ map: bandBrickTex(118, [118, 60, 46], [96, 48, 38], '#8f857b'), roughness: 0.92 }), // service block, link
    farW: std({ map: farTex({ wall: '#4e3330', win: '#2c3236', frame: '#e6e4dc', bay: 3.6, storey: 4.2, ww: 1.2, wh: 1.8, sill: 1.1 }), roughness: 0.9 }),
    farR: std({ map: farTex({ wall: '#764035', win: '#2c3236', frame: '#3a3c3e', bay: 3.6, storey: 6.1, ww: 1.5, wh: 2.2, sill: 2.0 }), roughness: 0.9 }),
    roof: clayTile(0xe2d2cc), cap: clayTile(0xc8b2aa),
    soffit: std({ color: 0xe6e3da, roughness: 0.7 }), fascia: std({ color: 0xefeee8, roughness: 0.5 }), trim: std({ color: 0xf1f0ea, roughness: 0.55 }),
    gl: std({ color: 0xdfeae8, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.3, depthWrite: false }),
    fglass: std({ color: 0xbfcccd, roughness: 0.25, metalness: 0.3 }),
    gf: std({ color: 0xe2e4e2, roughness: 0.45, metalness: 0.35 }), knee: std({ color: 0xb9b5ab, roughness: 0.9 }),
    gfloor: std({ color: 0x77726a, roughness: 1 }), bench: std({ color: 0x9da19f, roughness: 0.6, metalness: 0.5 }),
    stone: std({ color: 0xd6cdb8, roughness: 0.85 }), vent: std({ map: ventTex(), roughness: 0.8 }),
    pave: std({ map: setTex(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    shedw: std({ color: 0xece8dc, roughness: 0.8 }), shingle: std({ color: 0x5a4a40, roughness: 0.95 }),
    tim: std({ color: 0x6e4a32, roughness: 0.8 }), timD: std({ color: 0x5a3c28, roughness: 0.85 }), gtim: std({ color: 0xaa9f8c, roughness: 0.9 }), ivy: leafMat({ base: [50, 84, 36], seed: 61 }),
    mulch: std({ color: 0x6b4c36, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    teak: std({ color: 0x8a7458, roughness: 0.85 }), slab: std({ color: 0x8e8d88, roughness: 0.95 }),
    pot: std({ color: 0xb2623e, roughness: 0.85 }), solar: std({ color: 0x1c2740, roughness: 0.25, metalness: 0.5 }), sign: std({ color: 0x2c5da8, roughness: 0.5 }),
    bush: foliageMat({ base: [70, 102, 46], seed: 31 }),
  }, { FAR: 250 }); domeShrubs(K, 'bush', 'leaf');
  const { B, F } = K, plants = {};

  // ---------------------------------------------------------------- glass ranges
  range(K, { P: EW, u0: -72.9, u1: -43.0, v0: 700.6, v1: 757.9, n: 6, gut: 4.8, ridge: 6.4 }, plants); // west range
  range(K, { P: EW, u0: -21.64, u1: 8.28, v0: 684.7, v1: 741.6, n: 6, gut: 4.5, ridge: 6.4 }, plants); // east range
  range(K, { P: EW, u0: -19.85, u1: 5.85, v0: 745.45, v1: 759.0, n: 2, gut: 4.2, ridge: 5.8 }, plants); // south-east house
  range(K, { P: NS, u0: 741.6, u1: 745.45, v0: -8.85, v1: -5.47, n: 1, gut: 3.0, ridge: 3.9, benches: false, vents: false }, plants); // glass link
  range(K, { P: NS, u0: 653.0, u1: 665.0, v0: -40.6, v1: -30.5, n: 1, gut: 3.8, ridge: 6.2 }, plants); // connector glasshouse
  { const f = K.face([-40.6, 653.0], [-30.5, 653.0], [0, -1]), c = f.at(-35.55, 653); // its north door
    beam(B.gf, f.P(c - 0.8, 0.85, 0.02), f.P(c - 0.8, 2.35, 0.02), 0.1, 0.1); beam(B.gf, f.P(c + 0.8, 0.85, 0.02), f.P(c + 0.8, 2.35, 0.02), 0.1, 0.1); beam(B.gf, f.P(c - 0.8, 2.35, 0.02), f.P(c + 0.8, 2.35, 0.02), 0.1, 0.1);
    K.quad(B.gfloor, f, c - 0.75, 0.02, c + 0.75, 0.85, -0.14); K.obox(B.stone, f.P(c, 0, 0.6)[0], f.P(c, 0, 0.6)[2], 0, 1.1, 0.45, 0, 0.16); }
  // skylight monitors on the service block roof
  for (const [z0, z1] of [[663.0, 667.0], [672.0, 676.0], [686.0, 690.0]]) range(K, { P: EW, u0: -57.0, u1: -47.2, v0: z0, v1: z1, n: 1, gut: 5.85, ridge: 6.75, y0: 5.22, knee: 0.4, kneeBuf: 'coping', benches: false, floor: false }, plants);
  for (const [m, pts] of Object.entries(plants)) ferns(B[m], pts.map(([x, z]) => [x, z]), { r: 0.32, h: 0.42, n: 5, w: 0.3, y: pts[0][2] });

  // ---------------------------------------------------------------- service block, link, neck (flat roofs, brick)
  const flatBlock = (ring, top, ph, wins) => {
    K.flatRoof(ring, top, { ph, t: 0.3, roof: 'membrane', cop: 'coping' });
    for (const f of K.ringFaces(ring, 0.5)) {
      const L = f.L, ws = wins(f), holes = ws.map((w) => w.h);
      K.wall(B.brickR, f, 0, -0.3, L, top + ph, holes, SU, SV); K.quad(F.farR, f, 0, -0.3, L, top + ph, 0, 1 / 3.6, 1 / 6.1);
      K.blk(B.stone, f, -0.03, -0.3, L + 0.03, 0.45, 0, 0.05);
      for (const w of ws) w.draw(f);
    }
  };
  const winRow = (f, every, y0, y1, w, skip = []) => { const n = Math.floor((f.L - 1.2) / every), out = []; for (let i = 0; i < n; i++) { const c = (f.L - (n - 1) * every) / 2 + i * every; if (skip.some(([a, b]) => c > a && c < b)) continue; out.push({ h: [c - w / 2, y0, c + w / 2, y1], draw: (ff) => K.win(ff, c - w / 2, y0, c + w / 2, y1, { dep: 0.2, reveal: B.stone, frame: B.frame, fw: 0.06, cols: 2, rows: [y0 + (y1 - y0) * 0.6], tint: [0.2, 0.23, 0.25], blinds: 0.4, sill: { buf: B.stone, h: 0.1, o: 0.06 } }) }); } return out; };
  flatBlock(BLOCK, 5.2, 0.9, (f) => {
    const m = f.P(f.L / 2, 0, 0);
    if (Math.abs(m[0] + 46.75) < 0.6) return []; // faces the narrow slot west of the head house
    if (f.n[0] < -0.9) { // west face on Hort Drive: a loading door and a service door, high windows
      const c = f.L / 2, ws = winRow(f, 3.6, 2.4, 4.3, 1.5, [[c - 3.5, c + 3.5]]);
      ws.push({ h: [c - 1.8, 0, c + 1.8, 3.6], draw: (ff) => { K.quad(B.coping, ff, c - 1.8, 0, c + 1.8, 3.6, -0.15, 1, 1); for (let y = 0.3; y < 3.6; y += 0.3) K.blk(B.coping, ff, c - 1.8, y - 0.02, c + 1.8, y + 0.02, -0.15, -0.12); K.blk(B.stone, ff, c - 2.0, 3.6, c + 2.0, 3.85, 0, 0.08); } });
      ws.push({ h: [c + 2.6, 0, c + 3.6, 2.2], draw: (ff) => { K.quad(B.frame, ff, c + 2.6, 0, c + 3.6, 2.2, -0.1); K.blk(B.steel, ff, c + 3.4, 1.0, c + 3.45, 1.15, -0.1, -0.04); sconce(K, ff, c + 3.9, 2.6); } });
      return ws;
    }
    return f.L > 6 ? winRow(f, 3.6, 2.4, 4.3, 1.5) : [];
  });
  flatBlock(LINK, 4.1, 0.5, (f) => {
    if (f.n[0] > 0.9) { const c = f.L / 2; return [{ h: [c - 0.9, 0, c + 0.9, 2.4], draw: (ff) => K.win(ff, c - 0.9, 0, c + 0.9, 2.4, { dep: 0.15, reveal: B.stone, frame: B.frame, fw: 0.08, cols: 2, rows: [2.0], tint: [0.15, 0.17, 0.18], blinds: 0 }) }]; }
    return f.n[1] < -0.9 && f.L > 3 ? winRow(f, 3.4, 1.0, 2.6, 1.2) : [];
  });
  flatBlock(NECK, 4.0, 0.5, () => []);

  // ---------------------------------------------------------------- head house: hip roof first (wall top = soffit)
  const WALL = 4.25, hr = hipRoof(K, HH, { wall: WALL, slope: 0.5, ov: 0.6, inset: 6.95, fh: 0.22, rsu: 0.2 });
  const TOP = hr.ys + 0.02;
  hipCaps(K, HH, hr, B.cap, { r: 0.1 }); gutters(K, HH, hr, B.fascia, { h: 0.16, d: 0.14 });
  const roofAt = (z) => WALL + (z - zN(-20)) * 0.5; // north slope height
  { const y0 = roofAt(667.3) + 0.09, y1 = roofAt(668.5) + 0.09; B.solar.q([-19.2, y0, 667.3], [-17.6, y0, 667.3], [-17.6, y1, 668.5], [-19.2, y1, 668.5], 1, 1); } // the small solar panel (hort-garden-pavilions)
  K.cyl(B.steel, -21.5, 671.8, 0.2, 7.0, 9.2, 8); K.cyl(B.steel, -21.5, 671.8, 0.34, 9.2, 9.42, 8, 0.05); // flue
  // white windows and doors (hgrh-headhouse): K.win with white trim + muntins
  const mun = (f, s0, y0, s1, y1, nc, nr, dep) => { const o = -dep + 0.05; for (let i = 1; i < nc; i++) { const s = s0 + ((s1 - s0) * i) / nc; K.quad(B.trim, f, s - 0.02, y0, s + 0.02, y1, o); } for (let j = 1; j < nr; j++) { const y = y0 + ((y1 - y0) * j) / nr; K.quad(B.trim, f, s0, y - 0.02, s1, y + 0.02, o); } };
  const wwin = (f, s0, y0, s1, y1, units, mid) => { // double-hung units, 3x2 lights per sash
    K.win(f, s0, y0, s1, y1, { dep: 0.14, reveal: B.trim, frame: B.trim, fw: 0.09, cols: units, rows: [mid], tint: [0.18, 0.21, 0.22], blinds: 0.15, sill: { buf: B.stone, h: 0.08, o: 0.07, ext: 0.08 } });
    const w = (s1 - s0) / units; for (let i = 0; i < units; i++) { const a = s0 + i * w + 0.05, b = a + w - 0.1; mun(f, a, y0 + 0.05, b, mid, 3, 2, 0.14); mun(f, a, mid, b, y1 - 0.05, 3, 2, 0.14); }
  };
  const faces = K.ringFaces(HH, 0.5);
  for (const f of faces) {
    const L = f.L, N = f.n[1] < -0.9, E = f.n[0] > 0.9, S = f.n[1] > 0.9, at = (x) => f.at(x, zN(x)), holes = [], draw = [];
    if (N) {
      const cw = at(-12.8), cd = at(-18.0), cp = at(-23.6), cf = at(-26.6), cx = at(-42.7);
      holes.push([cw - 1.65, 1.25, cw + 1.65, 3.3], [cd - 1.0, 0.3, cd + 1.0, 2.6], [cp - 1.5, 1.1, cp + 1.5, 2.95], [cf - 0.75, 0.22, cf + 0.75, 2.55], [cx - 0.6, 1.1, cx + 0.6, 2.95]);
      draw.push(() => { // arched triple window: three double-hung units under a transom whose lights have segmental heads
        const s0 = cw - 1.65, s1 = cw + 1.65; K.win(f, s0, 1.25, s1, 3.3, { dep: 0.14, reveal: B.trim, frame: B.trim, fw: 0.1, cols: 3, rows: [2.05, 2.72], tint: [0.18, 0.21, 0.22], blinds: 0.1, sill: { buf: B.stone, h: 0.09, o: 0.08, ext: 0.1 } });
        const w = 3.3 / 3; for (let i = 0; i < 3; i++) { const a = s0 + i * w + 0.06, b = a + w - 0.12; mun(f, a, 1.3, b, 2.05, 3, 2, 0.14); mun(f, a, 2.05, b, 2.7, 3, 2, 0.14); mun(f, a, 2.74, b, 3.25, 3, 1, 0.14);
          // segmental head: white fill stepping down from the corners to the crown of each transom light
          for (let k = 0; k < 8; k++) { const t0 = k / 8, t1 = (k + 1) / 8, tm = (t0 + t1) / 2, yc = 3.0 + 0.24 * (1 - (2 * tm - 1) ** 2); K.quad(B.trim, f, a + (b - a) * t0, yc, a + (b - a) * t1, 3.27, -0.09); } }
      });
      draw.push(() => { // double doors, 8-lite tops (2 x 4 per leaf), raised white panels, concrete step
        const s0 = cd - 1.0, s1 = cd + 1.0; K.win(f, s0, 0.3, s1, 2.6, { dep: 0.12, reveal: B.trim, frame: B.trim, fw: 0.1, cols: 2, rows: [1.6], tint: [0.12, 0.13, 0.14], blinds: 0 });
        for (const [a, b] of [[s0 + 0.08, cd - 0.03], [cd + 0.03, s1 - 0.08]]) { K.quad(B.trim, f, a, 0.35, b, 1.6, -0.08); K.blk(B.trim, f, a + 0.12, 0.5, b - 0.12, 1.45, -0.08, -0.06); mun(f, a, 1.62, b, 2.5, 2, 4, 0.12); }
        K.blk(B.steel, f, cd + 0.1, 1.05, cd + 0.14, 1.2, -0.08, -0.03);
        const p = f.P(cd, 0, 0.55), ang = Math.atan2(f.e[1], f.e[0]); K.obox(B.stone, p[0], p[2], ang, 1.45, 0.55, 0, 0.3);
        K.quad(B.sign, f, cd + 1.25, 1.5, cd + 1.5, 1.75, 0.02); // small blue accessibility sign
      });
      draw.push(() => wwin(f, cp - 1.5, 1.1, cp + 1.5, 2.95, 3, 2.05));
      draw.push(() => { // French door with a lantern (hgrh-headhouse-bench)
        K.win(f, cf - 0.75, 0.22, cf + 0.75, 2.55, { dep: 0.12, reveal: B.trim, frame: B.trim, fw: 0.09, cols: 2, rows: [0.95], tint: [0.14, 0.16, 0.17], blinds: 0 });
        for (const [a, b] of [[cf - 0.7, cf - 0.02], [cf + 0.02, cf + 0.7]]) { K.quad(B.trim, f, a, 0.25, b, 0.95, -0.08); mun(f, a, 0.97, b, 2.5, 2, 3, 0.12); }
        sconce(K, f, cf - 0.95, 2.75); K.quad(B.vent, f, cp - 0.2, 0.32, cp + 1.3, 0.72, 0.012); const p = f.P(cf, 0, 0.45), ang = Math.atan2(f.e[1], f.e[0]); K.obox(B.stone, p[0], p[2], ang, 0.95, 0.45, 0, 0.2);
      });
      draw.push(() => wwin(f, cx - 0.6, 1.1, cx + 0.6, 2.95, 1, 2.05));
      for (const c of [cw, cp, cx]) draw.push(() => B.vent.q(f.P(c - 0.5, 0.12, 0.01), f.P(c + 0.5, 0.12, 0.01), f.P(c + 0.5, 0.52, 0.01), f.P(c - 0.5, 0.52, 0.01), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]));
    } else if (E) {
      for (const z of [668.6, 675.4]) { const c = f.at(-8.82, z); holes.push([c - 0.6, 1.1, c + 0.6, 2.95]); draw.push(() => wwin(f, c - 0.6, 1.1, c + 0.6, 2.95, 1, 2.05)); }
    }
    K.wall(B.brick, f, 0, -0.3, L, TOP, holes, SU, SV); K.quad(F.farW, f, 0, -0.3, L, TOP, 0, 1 / 3.6, 1 / 4.2);
    for (const d of draw) d();
    if (S) continue;
    K.blk(B.brick, f, -0.02, 0.98, L + 0.02, 1.08, 0, 0.035, SU, SV); // rowlock course
    for (let s = 1.2; s < L - 0.8; s += 3.3) K.blk(B.stone, f, s - 0.17, TOP - 0.42, s + 0.17, TOP - 0.1, 0, 0.12); // limestone corbels under the eave
  }
  // picket fence below the arched window, shed by the doors, pots, a bench at the west windows
  for (let x = -16.6; x <= -11.6; x += 0.15) K.obox(B.trim, x, zN(x) - 1.0, 0, 0.035, 0.012, 0, 0.82 + (Math.round((x + 16.6) / 0.15) % 2) * 0.04);
  for (const y of [0.22, 0.62]) K.obox(B.trim, -14.1, zN(-14.1) - 0.98, 0.011, 2.55, 0.02, y, y + 0.07);
  { const sh = K.bar([[-22.2, 663.0], [-19.5, 663.0]], 2.7, 2.1, 2.9, { wall: B.shedw, gableBuf: 'shedw', roof: 'shingle', soffit: 'shedw', ov: 0.2, gov: 0.15, rsu: 1.2, rsv: 1.2 });
    const e = sh.ends.find((q) => q.k === 1).f; K.quad(B.shedw, e, e.L / 2 - 0.5, 0.05, e.L / 2 + 0.5, 1.9, 0.03); K.blk(B.trim, e, e.L / 2 - 0.6, 0.05, e.L / 2 - 0.5, 1.95, 0.02, 0.05); K.blk(B.trim, e, e.L / 2 + 0.5, 0.05, e.L / 2 + 0.6, 1.95, 0.02, 0.05); K.blk(B.trim, e, e.L / 2 - 0.6, 1.9, e.L / 2 + 0.6, 2.0, 0.02, 0.05); K.blk(B.trim, e, 0, 0, 0.1, 2.1, 0.01, 0.04); K.blk(B.trim, e, e.L - 0.1, 0, e.L, 2.1, 0.01, 0.04); }
  for (const [x, z] of [[-19.0, 661.4], [-18.9, 662.2]]) { K.cyl(B.pot, x, z, 0.24, 0, 0.42, 8, 0.31); ferns(B.fPi, [[x, z]], { r: 0.35, h: 0.35, n: 6, w: 0.35, y: 0.42 }); }
  // the teak bench with a ring back (hgrh-headhouse-bench), stepping stones from the walk, petunia pots, a clipped yew and a vent grille
  { const x0 = -23.3, z0 = zN(-23.3) - 1.25, L = 1.7, a = Math.PI, ud = [Math.cos(a), -Math.sin(a)], fd = [Math.sin(a), Math.cos(a)], T = B.teak;
    const P = (u, v, y) => [x0 + ud[0] * u + fd[0] * v, y, z0 + ud[1] * u + fd[1] * v];
    for (const u of [-L / 2 + 0.05, L / 2 - 0.05]) { beam(T, P(u, 0.24, 0), P(u, 0.24, 0.66), 0.06, 0.06); beam(T, P(u, -0.22, 0), P(u, -0.27, 0.98), 0.06, 0.06); beam(T, P(u, -0.26, 0.66), P(u, 0.29, 0.66), 0.05, 0.06); }
    for (let v = -0.18; v <= 0.19; v += 0.09) beam(T, P(-L / 2 + 0.02, v, 0.44), P(L / 2 - 0.02, v, 0.44), 0.07, 0.03);
    for (const [y, vv] of [[0.52, -0.235], [0.95, -0.265]]) beam(T, P(-L / 2 + 0.05, vv, y), P(L / 2 - 0.05, vv, y), 0.06, 0.05);
    for (const uc of [-0.48, 0, 0.48]) { const yc = 0.735, r = 0.16, vv = -0.25; for (let k = 0; k < 10; k++) { const t0 = (k / 10) * 6.283, t1 = ((k + 1) / 10) * 6.283; beam(T, P(uc + Math.cos(t0) * r, vv, yc + Math.sin(t0) * r), P(uc + Math.cos(t1) * r, vv, yc + Math.sin(t1) * r), 0.03, 0.03); } beam(T, P(uc, vv, 0.53), P(uc, vv, yc - r), 0.03, 0.03); beam(T, P(uc, vv, yc + r), P(uc, vv, 0.94), 0.03, 0.03); }
    for (const uc of [-0.24, 0.24]) beam(T, P(uc, -0.25, 0.53), P(uc, -0.25, 0.94), 0.03, 0.03);
  }
  for (const [x, z, a] of [[-25.3, 661.5, 0.2], [-24.7, 661.95, -0.1], [-24.05, 662.3, 0.35], [-23.4, 662.65, 0.05], [-22.75, 662.45, -0.3], [-24.4, 662.95, 0.15], [-25.05, 662.55, -0.2]]) K.obox(B.slab, x, z, a, 0.32, 0.24, 0.02, 0.09);
  for (const [x, z] of [[-24.5, 664.55], [-25.95, 662.25]]) { K.cyl(B.pot, x, z, 0.22, 0, 0.38, 8, 0.28); ferns(B.fMa, [[x, z]], { r: 0.34, h: 0.3, n: 7, w: 0.45, y: 0.38 }); ferns(B.fPu, [[x + 0.05, z - 0.04]], { r: 0.25, h: 0.36, n: 5, w: 0.45, y: 0.38 }); }
  K.shrubs([[-25.35, 664.0]], 1.0, 1.7);

  // ---------------------------------------------------------------- the gazebo (way/942297382): stained timber, clay-tile gable roof, king-post trusses
  {
    const xc = -1.27, xw = -4.27, xe = 1.73, za = 658.42, zb = 666.17, E = 2.7, RG = 4.5, ov = 0.5, gov = 0.4, k = (RG - E) / 3.0, yo = E - ov * k;
    K.fillPoly(B.pave, [[xw - 0.4, za - 0.4], [xe + 0.4, za - 0.4], [xe + 0.4, zb + 0.4], [xw - 0.4, zb + 0.4]], 0.07, 0.5);
    const zs = [za + 0.3, (za + zb) / 2, zb - 0.3];
    for (const z of zs) for (const x of [xw + 0.3, xe - 0.3]) { K.obox(B.stone, x, z, 0, 0.17, 0.17, 0, 0.3); K.obox(B.tim, x, z, 0, 0.1, 0.1, 0.3, E); for (const dz of [-0.65, 0.65]) if (z + dz > za && z + dz < zb) beam(B.tim, [x, E - 0.75, z], [x, E - 0.15, z + dz], 0.08, 0.08); }
    for (const x of [xw + 0.3, xe - 0.3]) K.obox(B.tim, x, (za + zb) / 2, Math.PI / 2, (zb - za) / 2, 0.1, E - 0.22, E); // plates
    for (const z of zs) { // trusses: tie beam, king post, struts
      K.obox(B.tim, xc, z, 0, 3.05, 0.09, E - 0.2, E); K.obox(B.tim, xc, z, 0, 0.08, 0.08, E, RG - 0.1);
      for (const s of [-1, 1]) beam(B.tim, [xc, E + 0.15, z], [xc + s * 1.5, E + k * 1.5 - 0.05, z], 0.07, 0.07);
    }
    const ZA = za - gov, ZB = zb + gov, sl = Math.hypot(3.0 + ov, RG - yo);
    for (const s of [-1, 1]) { // roof planes (tile over, boards under), rafters, bargeboards
      const xo = xc + s * (3.0 + ov), q = [[xo, yo, ZA], [xo, yo, ZB], [xc, RG, ZB], [xc, RG, ZA]], q2 = q.map(([x, y, z]) => [x, y - 0.07, z]);
      B.roof.q(...q, 1, 1, [[0, 0], [(ZB - ZA) * 0.2, 0], [(ZB - ZA) * 0.2, sl * 0.2], [0, sl * 0.2]]); F.roof.q(...q, 1, 1);
      B.timD.q(...q2, 1, 1);
      for (let z = za; z <= zb + 0.01; z += 0.62) beam(B.tim, [xo + -s * 0.1, yo - 0.12, z], [xc, RG - 0.12, z], 0.06, 0.1);
      for (const z of [ZA, ZB]) beam(B.timD, [xo, yo - 0.05, z], [xc, RG - 0.02, z], 0.05, 0.24);
      beam(B.timD, [xo, yo - 0.1, ZA], [xo, yo - 0.1, ZB], 0.05, 0.2); // fascia
    }
    beam(B.cap, [xc, RG + 0.05, ZA], [xc, RG + 0.05, ZB], 0.22, 0.14);
    K.bench(xw + 0.75, (za + zb) / 2, Math.PI / 2 + Math.PI, 2.4); K.bench(xe - 0.75, (za + zb) / 2, Math.PI / 2, 2.4);
  }

  // ---------------------------------------------------------------- the pergola gate on Marsteller Street (hort-garden-pergola): weathered grey timber
  {
    const T = B.gtim, xf = 13.3, xb = 15.9, H1 = 2.55, H2 = 3.0, ZN = 664.9, ZM = 668.75, ZS = 672.6;
    K.fillPoly(B.pave, [[9.0, 663.8], [16.3, 663.8], [16.1, 673.2], [9.0, 673.2]], 0.065, 0.5);
    // ivy bed in front of the north bay, the bench in front of it
    const IVY = [[11.0, 664.2], [13.05, 664.2], [13.05, 668.3], [11.6, 668.3], [11.0, 667.4]];
    K.fillPoly(B.mulch, IVY, 0.08, 0.5);
    { const pts = []; for (let x = 11.25; x < 13.0; x += 0.42) for (let z = 664.45; z < 668.2; z += 0.42) if (inPoly(x, z, IVY)) pts.push([x + ((z * 7.3) % 0.16), z + ((x * 5.1) % 0.14)]); ferns(B.ivy, pts, { r: 0.34, h: 0.2, n: 7, w: 0.7, y: 0.08 }); }
    // posts: the north bay is lower than the south portal
    for (const x of [xf, xb]) { K.obox(T, x, ZN, 0, 0.09, 0.09, 0, H1); K.obox(T, x, ZM, 0, 0.1, 0.1, 0, H2); K.obox(T, x, ZS, 0, 0.1, 0.1, 0, H2); }
    for (const x of [xf, xb]) { K.obox(T, x, (ZN + ZM) / 2, Math.PI / 2, (ZM - ZN) / 2 + 0.15, 0.06, H1 - 0.2, H1); K.obox(T, x, (ZM + ZS) / 2, Math.PI / 2, (ZS - ZM) / 2 + 0.2, 0.07, H2 - 0.22, H2); }
    for (const [z, y] of [[ZN, H1], [ZM, H2], [ZS, H2]]) K.obox(T, (xf + xb) / 2, z, 0, 1.45, 0.06, y - 0.2, y);
    for (const z of [666.2, 667.5]) K.obox(T, (xf + xb) / 2, z, 0, 1.3, 0.04, H1 - 0.14, H1 - 0.02); // light top members
    for (const z of [670.0, 671.3]) K.obox(T, (xf + xb) / 2, z, 0, 1.3, 0.04, H2 - 0.16, H2 - 0.02);
    for (const [za, zb] of [[665.0, 668.65], [670.7, 672.5]]) { // slatted screens on the back line (the walk passes between them)
      for (let z = za + 0.05; z < zb; z += 0.15) K.obox(T, xb, z, 0, 0.018, 0.035, 0.32, 2.4);
      for (const [y0, y1] of [[0.22, 0.34], [1.36, 1.48], [2.3, 2.4]]) K.obox(T, xb - 0.06, (za + zb) / 2, Math.PI / 2, (zb - za) / 2, 0.03, y0, y1);
    }
    K.obox(T, (xf + xb) / 2 - 0.1, 666.8, 0, 1.25, 1.85, 0, 0.36); // low deck in the north bay
    for (let z = 665.1; z < 668.6; z += 0.16) K.obox(T, (xf + xb) / 2 - 0.1, z, 0, 1.25, 0.06, 0.36, 0.38);
    K.obox(T, xb - 0.45, 671.6, Math.PI / 2, 0.8, 0.22, 0.42, 0.48); K.obox(T, xb - 0.45, 671.0, 0, 0.2, 0.05, 0, 0.42); K.obox(T, xb - 0.45, 672.2, 0, 0.2, 0.05, 0, 0.42); // bench inside
    for (const z of [665.1, 666.6]) K.obox(B.stone, 10.2, z, 0, 0.17, 0.17, 0, 0.42); K.obox(B.gtim, 10.2, 665.85, Math.PI / 2, 1.05, 0.2, 0.42, 0.5); // concrete-and-timber bench
  }

  // ---------------------------------------------------------------- garden walks, beds, benches, lamps
  const GP = [
    [[[-1.6, 646.0], [-1.1, 649.8], [-1.1, 653.6], [-1.2, 658.0]], 2.0],
    [[[4.6, 646.0], [4.0, 647.2], [2.6, 649.0], [-1.1, 653.6], [-4.6, 655.5], [-8.6, 657.2], [-12.0, 658.2], [-26.6, 658.3]], 2.4],
    [[[-1.1, 653.6], [2.5, 655.8], [4.6, 658.0], [6.4, 660.4], [7.1, 661.8], [8.6, 664.7], [9.6, 667.2], [10.7, 668.3], [12.5, 668.9], [16.2, 669.1]], 2.2],
    [[[-26.6, 646.5], [-26.6, 658.3], [-26.65, 665.2]], 2.2],
    [[[7.2, 646.0], [8.5, 648.9], [9.2, 651.0], [9.4, 653.2], [9.1, 655.5], [8.2, 657.9], [6.4, 660.4]], 2.0],
  ];
  for (const [pts, w] of GP) K.ribbon(B.pave, pts, w, 0.06, 0.5);
  const WALK = [[-18.0, 664.6], [-18.0, 658.3]]; K.ribbon(B.conc, WALK, 2.4, 0.05, 0.3); // concrete walk from the double doors
  K.ribbon(B.conc, [[-8.8, 682.0], [-3.2, 682.0], [-1.2, 678.0], [-1.2, 666.3]], 1.8, 0.05, 0.3); // service walk to the link door
  const benches = [[-6.5, 652.5, Math.PI * 0.15], [6.8, 652.0, -Math.PI / 2], [-33.5, 656.0, Math.PI]];
  for (const [x, z, a] of benches) K.bench(x, z, a, 1.8);
  for (const [x, z] of [[-9.0, 655.0], [4.5, 664.0], [-30.0, 657.0]]) K.lamp(x, z, 4.0);
  const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  flowerBeds(K, GARDEN, [...GP, [WALK, 2.4], [[[-8.8, 682.0], [-3.2, 682.0], [-1.2, 678.0], [-1.2, 666.3]], 1.8]], {
    out: [K.offsetRing(GAZ, -0.7), box(8.8, 663.6, 16.4, 673.4), box(-22.5, 661.4, -19.2, 664.8), box(-19.6, 663.4, -16.4, 666), box(-27.6, 663.4, -25.6, 666), box(-24.4, 663.3, -22.2, 665.5), box(-25.7, 661.1, -22.3, 663.25), box(-26.4, 663.0, -24.4, 665.3), ...benches.map(([x, z]) => box(x - 1.3, z - 1.3, x + 1.3, z + 1.3)), box(-40.8, 652.2, -30.2, 654.4)],
    seed: 9, shrubP: 0.08, shs: [0.55, 0.85], greenP: 0.38, step: 1.0, fl: [0.5, 0.42, 9, 0.55], gr: [0.55, 0.6, 9, 0.45],
    names: ['fYe', 'fOr', 'fYe', 'fOr', 'fRe', 'fPi', 'fMa', 'fWh', 'fPu', 'fYe'],
  });
  const trees = NOTREES ? [] : [[-18.0, 652.0, 'oak', 1.25], [-24.5, 650.5, 'maple', 0.95], [-9.5, 660.5, 'linden', 0.9], [-52.0, 653.5, 'oak', 1.0], [12.6, 662.0, 'maple', 1.0], [13.0, 676.0, 'pear', 0.8], [-36.0, 648.6, 'pear', 0.8]];

  const h = K.finish({ solids: [OSM], centre: [-32, 705], trees, stats: {} });
  h.group.traverse((m) => { if (m.isMesh && m.material === B.gl.mat) { m.castShadow = false; m.renderOrder = 2; } });
  const vx = -11.5, vz = 646.5, tx = -2, tz = 672;
  return { ...h, view: { x: vx, z: vz, yaw: Math.atan2(-(tx - vx), -(tz - vz)) }, replaces: ['way/117396624', 'way/942297382'], clear: [GARDEN, box(-73.5, 697.5, -42.3, 701.2)] };
}
