// Collegiate-Tudor residence hall kit for the Windsor Halls (Duhme 1934, Shealy 1937, Wood 1939, Vawter + Warren 1951), team dorms-w.
// Lives in lib/ so the hotspot glob does not register it. Built on the g5 kit (K = kit(id, tudorMats())).
//
// Read from the photos in reference/alt/windsor/ and reference/hifi/windsor/, the Purdue GIS footprints and USGS 3DEP LiDAR:
//  - each hall is a crescent: two wings at 45 deg and a straight middle, 13.0 m deep (middle 13.35 m), 3 floors + raised basement + attic
//  - red-brown tapestry brick, limestone water table / eave course / window surrounds with a stone mullion, dark leaded casements,
//    a dark slate-grey roof at ~43 deg; the last 4.27 m of every wing narrows to 11.27 m (GIS) and carries its own lower roof (LiDAR)
//    ending in a stone-coped parapet gable with kneelers and a finial
//  - 8.08 m cross gables proud 0.3 m with coped gables near the bends, small brick wall dormers along the wings, tall brick stacks
//  - the entrance pavilion fills the apex (convex) face of the middle: a 13 m coped gable over a canted 2-storey limestone oriel
//    corbelled over a Tudor-arch door (Duhme/Shealy/Warren/Vawter); Wood instead has a full-height canted stone bay on the concave
//    (circle) side behind a balustraded terrace.
// Heights per hall come from LiDAR (spec.eave / spec.ridge above local ground). GIS rings give the exact plan, walls follow them edge by edge.
import { DoubleSide } from 'three';
import { canvasTex, sharedTex } from './g7-extras-kit.js';
import { rng, std, tex } from './common.js';
import { farTex, pbr, upN } from './g5-farwest-kit.js';
import { leafMat } from './alt-dorms-w-fh.js';

// ---------------------------------------------------------------- materials
const BRK = [1.626, 1.084]; // brick tile: 8 bricks x 16 courses (203 x 68 mm modular)
export function brickTex(seed = 5, base = [114, 72, 52], mortar = '#a49c92') { // red-brown tapestry brick, dark flashed headers, light grey mortar (Duhme/Warren photos)
  // world: own seeded rng only, so identical calls (seed, base, mortar) share one canvas (sharedTex); leadTex likewise
  return sharedTex(`tudor:brick:${seed}:${base}:${mortar}`, () => canvasTex(1024, 683, (g, w, h) => {
    const R = rng(seed); g.fillStyle = mortar; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { const v = 150 + R() * 40 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 12},.25)`; g.fillRect(R() * w, R() * h, 2, 2); }
    const bw = w / 8, bh = h / 16;
    for (let r = 0; r < 16; r++) for (let k = -1; k < 9; k++) {
      const x = k * bw + (r % 2 ? bw / 2 : 0), q = R(), f = R();
      const dk = f < 0.16 ? 0.58 : f < 0.34 ? 0.8 : f > 0.9 ? 1.2 : 1, hue = (R() - 0.5) * 22;
      g.fillStyle = `rgb(${(base[0] + q * 30 + hue) * dk | 0},${(base[1] + q * 22) * dk | 0},${(base[2] + q * 18 - hue * 0.3) * dk | 0})`;
      g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
      g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x + 3, r * bh + bh - 7, bw - 6, 4);
      g.fillStyle = 'rgba(255,230,210,.06)'; g.fillRect(x + 3, r * bh + 3, bw - 6, 3);
      for (let s = 0; s < 6; s++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,220,200'},.08)`; g.fillRect(x + 4 + R() * (bw - 12), r * bh + 4 + R() * (bh - 10), 3 + R() * 6, 2); }
    }
  }));
}
function leadTex() { // leaded quarries, 1 m tile = 5 x 4 lights; white so the vertex colour (pane tint) shows through, dark cames
  return sharedTex('tudor:lead', () => canvasTex(256, 256, (g, w, h) => {
    const R = rng(3); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const v = 225 + R() * 30 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * w / 5 + 2, j * h / 4 + 2, w / 5 - 4, h / 4 - 4); }
    g.fillStyle = '#2a2a2a'; for (let i = 0; i <= 5; i++) g.fillRect(i * w / 5 - 2, 0, 4, h); for (let j = 0; j <= 4; j++) g.fillRect(0, j * h / 4 - 2, w, 4);
  }));
}
function louvreTex() { // timber louvre vent in the Duhme gable
  return canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#1d1c1a'; g.fillRect(0, 0, w, h); for (let j = 0; j < 12; j++) { g.fillStyle = '#5a5249'; g.fillRect(0, j * h / 12, w, h / 24); g.fillStyle = '#3a352f'; g.fillRect(0, j * h / 12 + h / 24, w, 2); } });
}
// Welsh-style grey slate (Poly Haven roof_slates_03, CC0, shared with academic-core's University Hall). Bar roofs carry uv = metres * 0.5,
// so rep 0.45 gives a ~4.4 m tile = ~0.16 m slate courses (photos: shealy-roof-replacement, duhme-courtyard). colour tints it per hall.
export function slate({ color = 0xffffff, rough = 0.8, ns = 0.9, rep = 0.45 } = {}) {
  const map = tex('hifi/academic-core/univ-slate-col.jpg'), nm = tex('hifi/academic-core/univ-slate-nrm.jpg', { srgb: false });
  for (const t of [map, nm]) t.repeat.set(rep, rep);
  const m = std({ map, normalMap: nm, color, roughness: rough }); m.normalScale.set(ns, -ns); return m;
}
export function tudorMats(extra = {}, o = {}) { // o.brick: base rgb of the brick (halls differ: Duhme browner, Wood redder)
  return {
    brick: std({ map: brickTex(o.seed ?? 5, o.brick), roughness: 0.92 }),
    roof: slate({ color: 0xece6dc }), // grey slate (Duhme, Shealy re-roofed 2024, Wood); the 1951 halls pass a darker tint
    glass: std({ map: leadTex(), vertexColors: true, roughness: 0.12, metalness: 0.55, envMapIntensity: 1.1 }),
    farW: std({ map: farTex({ wall: '#8a3f2e', win: '#2e3640', frame: '#cfc6ae', bay: 3.3, storey: 3.4, ww: 1.6, wh: 1.9, sill: 1.1 }), roughness: 0.9 }),
    frame: std({ color: 0x2c2a27, roughness: 0.5, metalness: 0.4 }), // dark bronze casements
    pipe: std({ color: 0x55603f, roughness: 0.5, metalness: 0.5 }), // weathered copper downpipes
    bronze: std({ color: 0x4d3b27, roughness: 0.45, metalness: 0.8 }),
    louvre: std({ map: louvreTex(), roughness: 0.8 }),
    doorw: std({ color: 0x3a2618, roughness: 0.6 }), // stained oak doors
    leaf: leafMat({ base: [50, 78, 38], seed: 4 }), // yew / boxwood foundation shrubs (leafyShrubs)
    ...extra,
  };
}

// ---------------------------------------------------------------- kit
export function tudor(K) {
  const { B, F } = K;
  const SU = 1 / BRK[0], SV = 1 / BRK[1];
  const TINT = [0.16, 0.18, 0.2];
  const hyp = Math.hypot;

  // ---- small geometry helpers
  const slab = (buf, f, sa, ya, sb, yb, h, o0, o1) => { // sloped strip from (sa,ya) to (sb,yb), h thick, between o0 and o1
    const P = f.P;
    buf.q(P(sa, ya, o1), P(sb, yb, o1), P(sb, yb + h, o1), P(sa, ya + h, o1), 1, 1);
    buf.q(P(sa, ya + h, o1), P(sb, yb + h, o1), P(sb, yb + h, o0), P(sa, ya + h, o0), 1, 1);
    buf.q(P(sa, ya, o0), P(sb, yb, o0), P(sb, yb, o1), P(sa, ya, o1), 1, 1);
  };
  const triS = (buf, f, a, b, c, o, k = 0.5, kv = k) => { const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); const [p, q] = cr >= 0 ? [b, c] : [c, b]; buf.tri(f.P(a[0], a[1], o), f.P(p[0], p[1], o), f.P(q[0], q[1], o), [a[0] * k, a[1] * kv], [p[0] * k, p[1] * kv], [q[0] * k, q[1] * kv]); };
  const qUp = (buf, a, b, c, d) => (upN(a, b, c) < 0 ? buf.q(d, c, b, a, 1, 1) : buf.q(a, b, c, d, 1, 1));
  const finial = (x, z, y, h = 1.1, s = 0.2) => { K.cyl(B.stone, x, z, s, y, y + 0.3, 4); K.cyl(B.stone, x, z, s * 0.8, y + 0.3, y + 0.42, 4, s); K.cyl(B.stone, x, z, s * 0.7, y + 0.42, y + h, 4, 0.02); };
  const ball = (x, z, y, r = 0.2) => { K.cyl(B.stone, x, z, r * 0.6, y, y + r * 0.5, 6); K.cyl(B.stone, x, z, r * 0.6, y + r * 0.5, y + r * 1.2, 8, r); K.cyl(B.stone, x, z, r, y + r * 1.2, y + r * 2.2, 8, r * 0.3); };

  // ---- walls with punched stone-dressed windows. fk.win(c, y0, w, h, cols, opt) queues a window; fk.done(y0, y1) draws the brick.
  const faceKit = (f) => {
    const holes = [], items = [];
    const win = (c, y0, w = 1.5, h = 1.85, cols = 2, o = {}) => {
      const s0 = c - w / 2, s1 = c + w / 2, y1 = y0 + h; holes.push([s0, y0, s1, y1]);
      items.push(() => {
        const rows = o.transom === false ? [] : [y0 + h * (o.tr ?? 0.72)];
        K.win(f, s0, y0, s1, y1, { dep: 0.2, reveal: B.stone, frame: B.frame, fw: 0.05, fd: 0.03, cols, rows, flatFrame: true, frameMullions: false, tint: o.tint ?? TINT, blinds: o.blinds ?? 0.3 });
        const sw = o.sw ?? 0.16; // stone surround: jambs, head with label ends, sill
        K.blk(B.stone, f, s0 - sw, y0 - 0.02, s0, y1, -0.01, 0.06); K.blk(B.stone, f, s1, y0 - 0.02, s1 + sw, y1, -0.01, 0.06);
        K.blk(B.stone, f, s0 - sw - 0.04, y1, s1 + sw + 0.04, y1 + 0.24, -0.01, 0.08);
        K.blk(B.stone, f, s0 - sw - 0.02, y0 - 0.16, s1 + sw + 0.02, y0, -0.01, 0.1);
        for (let i = 1; i < cols; i++) { const s = s0 + (w * i) / cols; K.blk(B.stone, f, s - 0.09, y0, s + 0.09, y1, -0.2, 0.04); } // limestone mullions
        if (rows.length) K.blk(B.stone, f, s0, rows[0] - 0.07, s1, rows[0] + 0.07, -0.2, 0.03); // and transom
      });
    };
    const done = (y0, y1, s0 = 0, s1 = f.L) => { K.wall(B.brick, f, s0, y0, s1, y1, holes, SU, SV); for (const it of items) it(); };
    return { holes, items, win, done };
  };
  // window laid on a wall without a hole (gable triangles, oriel faces): glass + stone surround + mullions
  const flatWin = (f, c, y0, w, h, cols, o = 0) => {
    const s0 = c - w / 2, s1 = c + w / 2, y1 = y0 + h;
    for (let i = 0; i < cols; i++) K.pane(f, s0 + (w * i) / cols, y0, s0 + (w * (i + 1)) / cols, y1, o + 0.01, { tint: TINT, blinds: 0.2 });
    K.blk(B.stone, f, s0 - 0.18, y0 - 0.16, s1 + 0.18, y0, o - 0.02, o + 0.1); K.blk(B.stone, f, s0 - 0.2, y1, s1 + 0.2, y1 + 0.22, o - 0.02, o + 0.1);
    K.blk(B.stone, f, s0 - 0.16, y0, s0, y1, o - 0.02, o + 0.08); K.blk(B.stone, f, s1, y0, s1 + 0.16, y1, o - 0.02, o + 0.08);
    for (let i = 1; i < cols; i++) { const s = s0 + (w * i) / cols; K.blk(B.stone, f, s - 0.07, y0, s + 0.07, y1, o - 0.02, o + 0.06); }
  };
  // coped parapet gable on face f between s0 and s1: brick triangle from eave e to ridge r (+ hp parapet), stone coping, kneelers, finial
  const gable = (f, s0, s1, e, r, o = {}) => {
    const hp = o.hp ?? 0.35, m = (s0 + s1) / 2, k = (r - e) / (m - s0), off = o.o ?? 0;
    const pts = [[s0, e], [s1, e], [s1, e + hp], [m, r + hp], [s0, e + hp]];
    triS(B.brick, f, pts[0], pts[1], pts[3], off, SU, SV); triS(B.brick, f, pts[0], pts[3], pts[4], off, SU, SV); triS(B.brick, f, pts[1], pts[2], pts[3], off, SU, SV);
    // uv fix: brick uv in metres*SU/SV (triS uses k=1 -> metres, scale via SU/SV is ~0.6; acceptable)
    for (const [a, b] of [[[s0, e + hp], [m, r + hp]], [[m, r + hp], [s1, e + hp]]]) { // parapet back (roof side) + coping
      B.brick.q(f.P(b[0], b[1] - hp, off - 0.45), f.P(a[0], a[1] - hp, off - 0.45), f.P(a[0], a[1], off - 0.45), f.P(b[0], b[1], off - 0.45), SU, SV);
      slab(B.stone, f, a[0] - (a[0] < m ? 0.12 : -0.12), a[1] - (a[0] < m ? 0.12 * k : -0.12 * k), b[0] + (b[0] > m ? 0.12 : -0.12), b[1] + (b[0] > m ? -0.12 * k : 0.12 * k), 0.2, off - 0.55, off + 0.1);
    }
    if (o.kneel !== false) { K.blk(B.stone, f, s0 - 0.25, e - 0.45, s0 + 0.5, e + hp + 0.2, off - 0.5, off + 0.16); K.blk(B.stone, f, s1 - 0.5, e - 0.45, s1 + 0.25, e + hp + 0.2, off - 0.5, off + 0.16); }
    if (o.fin !== false) { const p = f.P(m, 0, off - 0.2); finial(p[0], p[2], r + hp + 0.15, o.finH ?? 1.2, 0.2); }
    if (o.far !== false) F.farW.tri(f.P(s0, e, off), f.P(s1, e, off), f.P(m, r, off), [0, 0], [1, 0], [0.5, 1]);
    if (o.shoulders) for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { // crow-stepped shoulders at the gable foot (Warren photo)
      const w = 0.42, a = sd < 0 ? s0 + 0.5 + i * w : s1 - 0.5 - (i + 1) * w, b = a + w, yt = e + hp + 0.2 + (i + 1) * w * k + 0.3;
      K.blk(B.brick, f, a, e + hp, b, yt, off - 0.45, off + 0.02, SU, SV); K.blk(B.stone, f, a - 0.05, yt, b + 0.05, yt + 0.14, off - 0.5, off + 0.1);
    }
    if (o.stepped) for (const sd of [-1, 1]) for (let i = 1; i <= 3; i++) { const s = m + sd * (m - s0) * (i / 4.2), y = r - (r - e) * (i / 4.2); K.blk(B.stone, f, s - 0.18, y + hp - 0.1, s + 0.18, y + hp + 0.35, off - 0.5, off + 0.14); }
  };
  const chimney = (x, z, a, y0, y1, wd = 1.5, dp = 0.75) => { // brick stack, stone band and cap, two clay pots (photos)
    K.obox(B.brick, x, z, a, wd / 2, dp / 2, y0, y1); K.obox(B.stone, x, z, a, wd / 2 + 0.07, dp / 2 + 0.07, y1 - 0.9, y1 - 0.75);
    K.obox(B.brick, x, z, a, wd / 2 + 0.05, dp / 2 + 0.05, y1 - 0.75, y1); K.obox(B.stone, x, z, a, wd / 2 + 0.1, dp / 2 + 0.1, y1, y1 + 0.18);
    for (const u of [-wd * 0.25, wd * 0.25]) K.cyl(B.brick, x + Math.cos(a) * u, z + Math.sin(a) * u, 0.15, y1 + 0.18, y1 + 0.6, 6, 0.13);
  };
  const lantern = (f, s, y, o = 0) => { // wall lantern on a bracket (Duhme / Shealy / Warren door)
    const p = f.P(s, 0, o + 0.35), q = f.P(s, 0, o + 0.08); K.obox(B.iron, (p[0] + q[0]) / 2, (p[2] + q[2]) / 2, Math.atan2(f.n[1], f.n[0]), 0.16, 0.025, y + 0.55, y + 0.6);
    K.cyl(B.iron, p[0], p[2], 0.14, y + 0.6, y + 0.68, 6, 0.06); K.cyl(B.lampglass, p[0], p[2], 0.12, y, y + 0.6, 6, 0.14); K.cyl(B.iron, p[0], p[2], 0.16, y - 0.06, y, 6, 0.08); K.cyl(B.iron, p[0], p[2], 0.17, y + 0.6, y + 0.72, 6, 0.03);
  };
  const handrail = (pts, h = 0.9) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], L = hyp(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 1.2)); for (let k = 0; k <= n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t; K.cyl(B.iron, x, z, 0.025, y, y + h, 4); } const d = [b[0] - a[0], b[2] - a[2]], m = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2]; const ang = Math.atan2(d[1], d[0]); const ym = (a[1] + b[1]) / 2 + h; K.obox(B.iron, m[0], m[1], ang, L / 2, 0.025, ym - 0.03, ym + 0.03); } };
  // Tudor (four-centred) arch door: hole [d0,y0,d1,y1]; stone surround, spandrels, oak leaves recessed dep (interior-ready opening)
  // o.open (dorms-north, Windsor dining interior): no pane, leaves or stile; the arch is a stone soffit through the reveal depth
  //   (spandrels at both faces), so the opening shows the interior built behind it
  const tudorDoor = (f, c, y0, w, h, o = {}) => {
    const d0 = c - w / 2, d1 = c + w / 2, dep = o.dep ?? 0.45, rise = Math.min(0.7, w * 0.4), ys = y0 + h - rise;
    K.win(f, d0, y0, d1, y0 + h, { dep, reveal: B.stone, fw: 0, blinds: 0, tint: [0.05, 0.05, 0.05], ...(o.open ? { cols: 0 } : {}) });
    if (o.open) {
      const N = 6, cp = (sd, t) => [c + sd * (w / 2) * Math.cos(t * Math.PI / 2), ys + rise * Math.sin(t * Math.PI / 2)];
      for (const sd of [-1, 1]) for (let i = 0; i < N; i++) {
        const p0 = cp(sd, i / N), p1 = cp(sd, (i + 1) / N);
        triS(B.stone, f, [c + sd * w / 2, y0 + h], p0, p1, -0.05); triS(B.stone, f, [c + sd * w / 2, y0 + h], p0, p1, -dep);
        B.stone.q(f.P(p0[0], p0[1], -0.05), f.P(p1[0], p1[1], -0.05), f.P(p1[0], p1[1], -dep), f.P(p0[0], p0[1], -dep), 1, 1); // arch soffit
      }
    } else K.quad(B.doorw, f, d0, y0, d1, ys, -dep + 0.04, 1, 1);
    const N = 6, cp = (sd, t) => [c + sd * (w / 2) * Math.cos(t * Math.PI / 2), ys + rise * Math.sin(t * Math.PI / 2)]; // quarter-ellipse each side
    if (!o.open) for (const sd of [-1, 1]) for (let i = 0; i < N; i++) {
      const p0 = cp(sd, i / N), p1 = cp(sd, (i + 1) / N);
      triS(B.stone, f, [c + sd * w / 2, y0 + h], p0, p1, -0.05); // spandrel above the curve
      triS(B.doorw, f, [c, ys], p0, p1, -dep + 0.04); // leaf under the curve
    }
    K.blk(B.stone, f, d0 - 0.4, y0, d0, y0 + h + 0.3, 0, 0.16); K.blk(B.stone, f, d1, y0, d1 + 0.4, y0 + h + 0.3, 0, 0.16);
    K.blk(B.stone, f, d0 - 0.5, y0 + h + 0.3, d1 + 0.5, y0 + h + 0.55, 0, 0.24); // hood mould
    K.blk(B.stone, f, d0 - 0.1, y0 + h, d1 + 0.1, y0 + h + 0.3, -0.05, 0.1);
    if (o.panel) K.blk(B.stone, f, c - 0.75, y0 + h + 0.6, c + 0.75, y0 + h + 1.25, 0, 0.12); // carved crest panel
    if (!o.open) K.quad(B.iron, f, c - 0.03, y0, c + 0.03, ys, -dep + 0.06); // meeting stile
  };
  // steps up to a door: n risers to height H, width w, in front of face f at s=c
  const steps = (f, c, H, w, n = 5, tread = 0.32) => { for (let k = 0; k < n; k++) K.blk(B.stone, f, c - w / 2, -0.4, c + w / 2, (H * (k + 1)) / n, 0, tread * (n - k)); };

  // ---------------------------------------------------------------- the hall
  // S: { ring, pts (4-point centre-line), w (per segment), eave, ridge, entry: { side: 'convex'|'concave', style: 'oriel'|'wood', top, gable: 'louvre'|'pair' },
  //      chims: [[x, z], ...], dormerSkip(seg, side, s) optional, bayWin: [[seg, side, t]], seed,
  //      openDoors (opt-in, dorms-north interiors): the apex entry door and the courtyard back door are drawn open (tudorDoor o.open)
  //      so an interior built behind them shows; the caller owns the colliders }
  function hall(S) {
    const pts = S.pts, n = pts.length, E = S.eave, R = S.ridge, ws = Array.isArray(S.w) ? S.w : [S.w, S.w, S.w];
    const Wm = Math.max(...ws), hw = Wm / 2, slope = (R - E) / hw;
    const FH = Math.min(3.75, Math.max(3.25, (E - 4.4) / 2)), FL = [1.35, 1.35 + FH, 1.35 + 2 * FH]; // sill heights
    const RND = rng(S.seed ?? 11);
    const seg = (i) => { const a = pts[i], b = pts[i + 1], L = hyp(b[0] - a[0], b[1] - a[1]); return { a, b, L, t: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }; };
    const SG = Array.from({ length: n - 1 }, (_, i) => seg(i));
    const near = (x, z) => { let best = null; SG.forEach((g, i) => { const u = (x - g.a[0]) * g.t[0] + (z - g.a[1]) * g.t[1], uc = Math.max(0, Math.min(g.L, u)), px = g.a[0] + g.t[0] * uc, pz = g.a[1] + g.t[1] * uc, d = hyp(x - px, z - pz); if (!best || d < best.d - 1e-6) best = { i, u, d, sd: Math.sign(g.t[0] * (z - g.a[1]) - g.t[1] * (x - g.a[0])) || 1 }; }); return best; };
    const M = [(pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2], Q = [(pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2], t1 = SG[1].t;
    const concave = Math.sign((Q[0] - M[0]) * -t1[1] + (Q[1] - M[1]) * t1[0]) || 1;
    const ENT = (Array.isArray(S.entry) ? S.entry : S.entry ? [S.entry] : []).map((e) => ({ ...e, sd: e.side === 'concave' ? concave : -concave })), entrySide = ENT[0]?.sd ?? -concave;
    const L1 = SG[1].L;
    // merge collinear ring edges
    const ring = []; { const r0 = S.ring.filter((p, i, a) => hyp(p[0] - a[(i + 1) % a.length][0], p[1] - a[(i + 1) % a.length][1]) > 0.02); for (let i = 0; i < r0.length; i++) { const p = r0[(i - 1 + r0.length) % r0.length], c = r0[i], q = r0[(i + 1) % r0.length]; const d0 = [c[0] - p[0], c[1] - p[1]], d1 = [q[0] - c[0], q[1] - c[1]]; const cr = Math.abs(d0[0] * d1[1] - d0[1] * d1[0]) / (hyp(...d0) * hyp(...d1)); const dot = d0[0] * d1[0] + d0[1] * d1[1]; if (cr < 0.02 && dot > 0) continue; ring.push(c); } }
    const faces = K.ringFaces(ring, 0.05).map((f) => {
      const m = f.P(f.L / 2, 0, 0), nr = near(m[0], m[2]), g = SG[nr.i], cos = Math.abs(f.e[0] * g.t[0] + f.e[1] * g.t[1]), off = nr.d - ws[nr.i] / 2;
      let k = 'ret';
      const atEnd = (nr.i === 0 && nr.u < 0.8) || (nr.i === n - 2 && nr.u > g.L - 0.8);
      const en = nr.i === 1 ? ENT.find((e) => e.sd === nr.sd) : null;
      if (en?.style === 'bay' && Math.abs(nr.u - L1 / 2) < 7.2 && off > -0.25) k = 'bayEntry';
      else if (cos > 0.92) k = en && f.L > 9 ? 'entry' : off > 0.15 && f.L >= 5 ? 'cross' : 'face';
      else if (atEnd && f.L > 6) k = 'end';
      return { f, k, seg: nr.i, side: nr.sd, off, u: nr.u, cos, en };
    });
    // recessed end bays (last 4.27 m of each wing at 11.27 m): length and width from the GIS
    const endBay = [0, n - 2].map((si, j) => {
      const ef = faces.find((q) => q.k === 'end' && q.seg === si && (j === 0 ? q.u < 1 : q.u > SG[si].L - 1)); if (!ef) return null;
      const rec = faces.filter((q) => q.k === 'face' && q.seg === si && q.off < -0.5 && (j === 0 ? q.u < 6 : q.u > SG[si].L - 6));
      if (!rec.length || ef.f.L > ws[si] - 0.8) return { Le: 0, we: ef.f.L, ef };
      return { Le: Math.max(...rec.map((q) => q.f.L)), we: ef.f.L, ef };
    });
    const out = { faces, E, R, FL, slope, hw, entrySide, concave };
    // ground bays / oriels requested as { seg (0 or 2), d: metres from the bend along the wing, side: 'convex'|'concave' }
    const spots = (key) => (S[key] || []).map((q) => { const g = SG[q.seg], bend = q.seg === 0 ? g.b : g.a, dir = q.seg === 0 ? [-g.t[0], -g.t[1]] : g.t, sd = q.side === 'concave' ? concave : -concave, nrm = [-g.t[1] * sd, g.t[0] * sd]; const r = [bend[0] + dir[0] * q.d + nrm[0] * ws[q.seg] / 2, bend[1] + dir[1] * q.d + nrm[1] * ws[q.seg] / 2]; r.q = q; return r; });
    const SP = { bays: spots('bays'), oriels: spots('oriels') };
    const BD = S.backDoor ? [M[0] - t1[1] * concave * ws[1] / 2, M[1] + t1[0] * concave * ws[1] / 2] : null; // courtyard door point
    const special = (key, F0, c) => SP[key].find(([x, z]) => { const p = F0.f.P(c, 0, 0); return Math.hypot(p[0] - x, p[2] - z) < 1.7; })?.q;

    // ---- per-face walls
    for (const F0 of faces) {
      const { f, k } = F0, L = f.L;
      F.farW && K.quad(F.farW, f, 0, -0.5, L, E, 0, 1 / 3.3, 1 / 3.4);
      if (k === 'ret') { // short returns and jogs: brick, eave course
        const fk = faceKit(f); if (L > 2.2 && F0.cos < 0.92) for (const y of FL) fk.win(L / 2, y, Math.min(1.1, L - 0.8), 1.85, 1); fk.done(-0.6, E);
        K.blk(B.stone, f, -0.02, E - 0.35, L + 0.02, E, 0, 0.1); K.blk(B.stone, f, -0.02, 0.85, L + 0.02, 1.05, 0, 0.06); continue;
      }
      if (k === 'face') {
        const fk = faceKit(f), P = 3.3, nb = L >= 2.4 ? Math.max(1, Math.floor((L - 1.7) / P) + 1) : 0, st = L / 2 - ((nb - 1) * P) / 2;
        let bays = Array.from({ length: nb }, (_, i) => st + i * P), ds = null;
        if (BD && F0.seg === 1) { const s0 = f.at(BD[0], BD[1]), p = f.P(s0, 0, 0); if (s0 > 1.2 && s0 < L - 1.2 && hyp(p[0] - BD[0], p[2] - BD[1]) < 1.2) { ds = s0; bays = bays.map((c) => c + (ds - st) - Math.round((ds - st) / P) * P).filter((c) => c > 0.85 && c < L - 0.85); } }
        const wing = F0.seg !== 1;
        bays.forEach((c, i) => {
          const isBay = special('bays', F0, c), isOr = special('oriels', F0, c), isDoor = ds !== null && Math.abs(c - ds) < 0.5;
          if (isDoor) fk.holes.push([c - 0.75, 0.95, c + 0.75, 0.95 + 2.75]);
          else if (isBay) bayWin(f, c, isBay.flat, isBay.roof); else fk.win(c, FL[0], 1.75, 2.0, 2, { blinds: 0.25 });
          if (isOr) oriel(f, c); else { fk.win(c, FL[1], 1.5, 1.85, 2); fk.win(c, FL[2], 1.5, 1.85, 2); }
          if (L > 2.8 && !isBay && !isDoor) fk.win(c, 0.12, 1.2, 0.62, 2, { transom: false, tint: [0.1, 0.1, 0.11], blinds: 0.1, sw: 0.12 }); // raised basement lights
          // wall dormers: every third bay of the long wing faces (Warren / Wood photos)
          if (wing && L > 8 && (i % 3 === 1) && !(S.dormerSkip && S.dormerSkip(F0.seg, F0.side, c))) dormer(f, c, E);
        });
        fk.done(-0.6, E);
        K.blk(B.stone, f, -0.02, E - 0.35, L + 0.02, E, 0, 0.1); K.blk(B.stone, f, -0.02, 0.85, L + 0.02, 1.05, 0, 0.06);
        if (ds !== null) { // courtyard door on the lobby axis: Tudor surround, five steps with iron rails, lantern (vawter-db-entrance-pavilion-no-oriel)
          tudorDoor(f, ds, 0.95, 1.5, 2.75, { panel: false, open: !!S.openDoors }); steps(f, ds, 0.95, 2.8, 5, 0.32);
          handrail([f.P(ds - 1.25, 0.95, 0.3), f.P(ds - 1.25, 0, 1.75)]); handrail([f.P(ds + 1.25, 0.95, 0.3), f.P(ds + 1.25, 0, 1.75)]); lantern(f, ds + 1.35, 2.95);
        }
        if (L > 6) K.obox(B.pipe, ...(() => { const p = f.P(0.35, 0, 0.1); return [p[0], p[2]]; })(), Math.atan2(f.e[1], f.e[0]), 0.06, 0.06, -0.3, E - 0.1);
        // end-bay roof cheek above a recessed face is handled by the end-bay bar
        continue;
      }
      if (k === 'cross') { // proud coped cross gable: two paired windows per floor, attic pair in the gable
        const fk = faceKit(f), c = L / 2, d = L > 7 ? 1.75 : 0;
        for (const y of FL) for (const s of d ? [c - d, c + d] : [c]) fk.win(s, y, y === FL[0] ? 1.75 : 1.5, y === FL[0] ? 2.0 : 1.85, 2);
        for (const s of d ? [c - d, c + d] : [c]) fk.win(s, 0.12, 1.2, 0.62, 2, { transom: false, tint: [0.1, 0.1, 0.11], blinds: 0.1, sw: 0.12 });
        fk.done(-0.6, E); K.blk(B.stone, f, -0.02, E - 0.35, L + 0.02, E, 0, 0.1); K.blk(B.stone, f, -0.02, 0.85, L + 0.02, 1.05, 0, 0.06);
        const xr = Math.min(R - 0.15, E + (L / 2) * 1.25);
        gable(f, 0, L, E, xr, { finH: 1.0 });
        flatWin(f, c, E + 0.45, 1.4, 1.5, 2);
        // roof: bar from the face to the centre-line
        const a = f.P(c, 0, 0.0), b = f.P(c, 0, -(F0.off + ws[F0.seg] / 2));
        K.bar([[a[0], a[2]], [b[0], b[2]]], L, E, xr, { ends: ['none', 'none'], ov: 0.35, wallFn: () => {}, roof: 'roof' });
        continue;
      }
      if (k === 'end') { // wing-end parapet gable over the narrowed end bay
        const fk = faceKit(f), c = L / 2, re = E + (L / 2) * slope;
        for (const y of FL) for (const s of [c - 2.6, c + 2.6]) fk.win(s, y, y === FL[0] ? 1.75 : 1.5, y === FL[0] ? 2.0 : 1.85, 2);
        for (const s of [c - 2.6, c + 2.6]) fk.win(s, 0.12, 1.2, 0.62, 2, { transom: false, tint: [0.1, 0.1, 0.11], blinds: 0.1, sw: 0.12 });
        fk.done(-0.6, E); K.blk(B.stone, f, -0.02, E - 0.35, L + 0.02, E, 0, 0.1); K.blk(B.stone, f, -0.02, 0.85, L + 0.02, 1.05, 0, 0.06);
        gable(f, 0, L, E, re, { finH: 0.9 });
        flatWin(f, c, E + 0.5, 1.5, 1.7, 2); flatWin(f, c, E + 3.0, 0.7, 0.9, 1);
        continue;
      }
      if (k === 'entry') entry(F0, F0.en);
    }
    for (const e of ENT) if (e.style === 'bay') bayEntry(faces.filter((q) => q.k === 'bayEntry' && q.en === e), e);

    // ---- main roof: middle bar trimmed by the end bays, plus the lower end-bay roofs
    const trim = (p, q, d) => { const L = hyp(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * d / L, p[1] + (q[1] - p[1]) * d / L]; };
    const mp = pts.map((p) => [...p]);
    if (endBay[0]?.Le) mp[0] = trim(pts[0], pts[1], endBay[0].Le);
    if (endBay[1]?.Le) mp[n - 1] = trim(pts[n - 1], pts[n - 2], endBay[1].Le);
    K.bar(mp, Wm, E, R, { ends: [endBay[0]?.Le ? 'gable' : 'none', endBay[1]?.Le ? 'gable' : 'none'], gableBuf: 'brick', ov: 0.35, wallFn: () => {}, roof: 'roof', su: SU, sv: SV });
    endBay.forEach((eb, j) => {
      if (!eb?.Le) return; const p0 = j === 0 ? pts[0] : pts[n - 1], p1 = j === 0 ? mp[0] : mp[n - 1];
      K.bar([p1, p0], eb.we, E, E + (eb.we / 2) * slope, { ends: ['none', 'none'], ov: 0.35, wallFn: () => {}, roof: 'roof' });
    });

    // ---- chimneys (LiDAR peaks): ridge stacks rise ~2 m over the ridge; stacks near the wall start low
    for (const c of S.chims || []) {
      const nr = near(c[0], c[1]), g = SG[nr.i], a = Math.atan2(g.t[1], g.t[0]), d = Math.min(nr.d, hw), ry = E + (hw - d) * slope;
      chimney(c[0], c[1], a + (c[2] ?? 0), ry - 1.2, Math.max(R + 1.6, ry + 2.2), c[3] ?? 1.5, 0.8);
    }

    // ---- wall dormer: brick front flush with the wall, small coped gable, attic casement pair, roofed back into the main roof
    function dormer(f, c, e) {
      const w = 2.7, ge = e + 1.35, gr = ge + 1.35, s0 = c - w / 2, s1 = c + w / 2;
      K.wall(B.brick, f, s0, e - 0.35, s1, ge, [[c - 0.7, e + 0.05, c + 0.7, e + 1.2]], SU, SV);
      K.win(f, c - 0.7, e + 0.05, c + 0.7, e + 1.2, { dep: 0.15, reveal: B.stone, frame: B.frame, fw: 0.05, flatFrame: true, cols: 2, tint: TINT, blinds: 0.3 });
      K.blk(B.stone, f, c - 0.85, e - 0.1, c + 0.85, e + 0.05, -0.01, 0.09); K.blk(B.stone, f, c - 0.88, e + 1.2, c + 0.88, e + 1.38, -0.01, 0.08);
      gable(f, s0, s1, ge, gr, { hp: 0.2, finH: 0.6, far: false });
      const a = f.P(c, 0, 0), b = f.P(c, 0, -2.6);
      K.bar([[a[0], a[2]], [b[0], b[2]]], w, ge, gr, { ends: ['none', 'none'], ov: 0.15, roof: 'roof', wallFn: (g, y0, y1, inf) => { if (inf.side !== undefined) K.wall(B.brick, g, 0, e - 0.4, g.L, ge, [], SU, SV); } });
    }

    // ---- canted stone oriel over floors 2-3 on face f at s=c: base 2*ob at the wall, front 2*of, depth dp; stepped corbel, panel band, cresting
    function oriel(f, c, o = {}) {
      const ob = o.ob ?? 1.6, of = o.of ?? 0.95, dp = o.dp ?? 0.85, cols = o.cols ?? 2, FL3 = FL[2] + (FL[2] - FL[1]), th = o.tiers === 3;
      const P2 = (s, oo) => { const p = f.P(s, 0, oo); return [p[0], p[2]]; };
      const oy0 = FL[1] - 0.75, oy1 = th ? FL3 + 1.55 + 0.55 : FL[2] + 1.85 + 0.55;
      const poly = (k) => [P2(c - ob + (1 - k) * 0.6, 0), P2(c - of + (1 - k) * 0.4, dp * k), P2(c + of - (1 - k) * 0.4, dp * k), P2(c + ob - (1 - k) * 0.6, 0)];
      const O = P2(c, -1), pp = poly(1);
      for (let i = 0; i < 3; i++) {
        const a = pp[i], b = pp[i + 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], g = K.face(a, b, [mid[0] - O[0], mid[1] - O[1]]), w = g.L, mg = 0.2;
        const hs = [[mg, FL[1], w - mg, FL[1] + 1.85], [mg, FL[2], w - mg, FL[2] + 1.85]], nc = i === 1 ? cols : 1;
        if (th) hs.push([mg, FL3, w - mg, FL3 + 1.55]);
        K.wall(B.stone, g, 0, oy0, w, oy1, hs, 0.5, 0.5);
        for (const h of hs) K.win(g, h[0], h[1], h[2], h[3], { dep: 0.12, reveal: B.stone, frame: B.frame, fw: 0.05, flatFrame: true, frameMullions: false, cols: nc, rows: [h[1] + (h[3] - h[1]) * 0.72], tint: TINT, blinds: 0.25 });
        for (let j = 1; j < nc; j++) { const s = mg + (w - 2 * mg) * j / nc; for (const h of hs) K.blk(B.stone, g, s - 0.06, h[1], s + 0.06, h[3], -0.12, 0.01); }
        for (const y of th ? [FL[1] - 0.2, FL[2] - 0.25, FL3 - 0.25] : [FL[1] - 0.2, FL[2] - 0.25]) K.blk(B.stone, g, -0.02, y, w + 0.02, y + 0.2, 0, 0.07);
        K.blk(B.stone, g, 0.1, FL[1] + 1.95, w - 0.1, FL[2] - 0.3, 0, 0.04); // carved panel band between the floors
        if (th) K.blk(B.stone, g, 0.1, FL[2] + 1.95, w - 0.1, FL3 - 0.3, 0, 0.04);
        const nb = i === 1 ? cols + 1 : 2; for (let j = 0; j < nb; j++) { const s = 0.2 + j * (w - 0.6) / Math.max(1, nb - 1); K.blk(B.stone, g, s, oy1 + 0.1, s + 0.2, oy1 + 0.42, -0.2, 0.02); } // cresting
      }
      for (const [k, y0, y1] of [[0.35, oy0 - 0.75, oy0 - 0.5], [0.6, oy0 - 0.5, oy0 - 0.25], [0.85, oy0 - 0.25, oy0]]) K.prism(B.stone, poly(k), y0, y1, 0.5, 0.5, { bottom: true });
      K.prism(B.stone, poly(1.04), oy1, oy1 + 0.12, 0.5, 0.5, { bottom: true });
    }
    // ---- one-storey canted limestone bay window on the ground floor with a small hipped slate roof (Duhme / Shealy photos)
    function bayWin(f, c, flat, roofK) {
      const RB = B[roofK ?? 'roof'];
      const ob = 1.5, of = 0.95, dp = 0.85, y1 = FL[0] + 2.0 + 0.45, P2 = (s, oo) => { const p = f.P(s, 0, oo); return [p[0], p[2]]; };
      const pp = [P2(c - ob, 0), P2(c - of, dp), P2(c + of, dp), P2(c + ob, 0)], O = P2(c, -1);
      for (let i = 0; i < 3; i++) {
        const a = pp[i], b = pp[i + 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], g = K.face(a, b, [mid[0] - O[0], mid[1] - O[1]]), w = g.L, mg = 0.18, nc = i === 1 ? 2 : 1;
        const h = [mg, FL[0], w - mg, FL[0] + 2.0];
        K.wall(B.stone, g, 0, -0.5, w, y1, [h], 0.5, 0.5);
        K.win(g, h[0], h[1], h[2], h[3], { dep: 0.1, reveal: B.stone, frame: B.frame, fw: 0.05, flatFrame: true, frameMullions: false, cols: nc, rows: [h[1] + 2.0 * 0.72], tint: TINT, blinds: 0.3 });
        if (nc > 1) K.blk(B.stone, g, w / 2 - 0.06, h[1], w / 2 + 0.06, h[3], -0.1, 0.01);
        K.blk(B.stone, g, -0.03, 0.85, w + 0.03, 1.05, 0, 0.06); K.blk(B.stone, g, -0.05, y1 - 0.25, w + 0.05, y1, 0, 0.1);
      }
      const rr = [P2(c - ob - 0.12, 0), P2(c - of - 0.08, dp + 0.14), P2(c + of + 0.08, dp + 0.14), P2(c + ob + 0.12, 0)].map((p) => [p[0], y1, p[1]]);
      if (flat) { // Wood: flat-topped bay with a carved stone parapet
        const pr = pp.map((p) => [p[0], p[1]]); K.fillPoly(B.membrane, pr, y1 - 0.05, 0.5);
        for (let i = 0; i < 3; i++) { const a = pp[i], b = pp[i + 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], g = K.face(a, b, [mid[0] - O[0], mid[1] - O[1]]); K.blk(B.stone, g, -0.05, y1, g.L + 0.05, y1 + 0.55, -0.22, 0.04); K.blk(B.stone, g, -0.08, y1 + 0.55, g.L + 0.08, y1 + 0.66, -0.26, 0.08); }
        return;
      }
      const yt = y1 + 0.95, w1 = f.P(c - 0.55, yt, 0), w2 = f.P(c + 0.55, yt, 0);
      const tri = (a, b, d) => (upN(a, b, d) < 0 ? RB.tri(b, a, d, [0, 0], [1, 0], [0.5, 1]) : RB.tri(a, b, d, [0, 0], [1, 0], [0.5, 1]));
      tri(rr[0], rr[1], w1); qUp(RB, rr[1], rr[2], w2, w1); tri(rr[2], rr[3], w2);
      K.prism(B.stone, [[rr[0][0], rr[0][2]], [rr[1][0], rr[1][2]], [rr[2][0], rr[2][2]], [rr[3][0], rr[3][2]]], y1 - 0.02, y1 + 0.06, 0.5, 0.5, { bottom: true, top: false });
    }

    // ---- Wood Hall's concave-side pavilion: full-height canted limestone bay (GIS edges) with the door, balustraded terrace, coped gable with a
    //      statue niche between two paired lights (wood-centre-tower-*.jpg, 1940s postcard). list = the pavilion's ring faces.
    function bayEntry(list, sty) {
      const g = SG[1], nrm = [-g.t[1] * sty.sd, g.t[0] * sty.sd], top = sty.top ?? R + 0.6;
      const fl = list.filter((q) => q.cos > 0.92 && q.f.L >= 2.5 && q.off < 0.8), bay = list.filter((q) => q.off >= 0.6 && q.f.L > 1.2);
      const pr = (p) => (p[0] - g.a[0]) * g.t[0] + (p[2] - g.a[1]) * g.t[1];
      const fe = fl.flatMap((q) => [q.f.P(0, 0, 0), q.f.P(q.f.L, 0, 0)]).sort((a, b) => pr(a) - pr(b)), A = fe[0], Bp = fe[fe.length - 1];
      const vf = K.face([A[0], A[2]], [Bp[0], Bp[2]], nrm), L = vf.L, c = L / 2, offV = fl.reduce((a, q) => a + q.off, 0) / fl.length;
      const bpts = bay.flatMap((q) => [q.f.P(0, 0, 0), q.f.P(q.f.L, 0, 0)]), bs = bpts.map((p) => vf.at(p[0], p[2])), bs0 = Math.min(...bs), bs1 = Math.max(...bs);
      const yb = E + 0.25, dy = 0.95;
      // flanking brick walls, one paired window per floor each side
      const fk = faceKit(vf), fc = [bs0 / 2, (bs1 + L) / 2];
      for (const s of fc) { for (const y of FL) fk.win(s, y, Math.min(1.5, bs0 - 0.9), 1.85, 2); fk.win(s, 0.12, 1.1, 0.62, 2, { transom: false, tint: [0.1, 0.1, 0.11], blinds: 0.1, sw: 0.12 }); }
      K.wall(B.brick, vf, 0, -0.6, bs0, E, fk.holes, SU, SV); K.wall(B.brick, vf, bs1, -0.6, L, E, fk.holes, SU, SV); for (const it of fk.items) it();
      for (const [s0, s1] of [[-0.02, bs0], [bs1, L + 0.02]]) { K.blk(B.stone, vf, s0, E - 0.35, s1, E, 0, 0.1); K.blk(B.stone, vf, s0, 0.85, s1, 1.05, 0, 0.06); }
      gable(vf, 0, L, E, top, { finH: 1.5, hp: 0.4 });
      for (const sd of [-1, 1]) flatWin(vf, c + sd * 2.0, E + 0.75, 1.5, 1.55, 2);
      K.blk(B.stone, vf, c - 0.5, E + 0.5, c + 0.5, E + 2.9, 0, 0.2); K.blk(B.stone, vf, c - 0.32, E + 0.75, c + 0.32, E + 2.45, 0.2, 0.22); // niche frame
      { const p = vf.P(c, 0, 0.12); K.cyl(B.stone, p[0], p[2], 0.2, E + 0.8, E + 2.2, 6, 0.14); K.cyl(B.stone, p[0], p[2], 0.11, E + 2.2, E + 2.45, 6, 0.08); } // statue
      // the canted bay: limestone, three floors, door in the front face, carved name bands, crested parapet with corner pinnacles
      const O = vf.P(c, 0, -2);
      for (const q of bay) {
        const f2 = q.f, w = f2.L, front = q.cos > 0.92, mg = 0.25, holes = [];
        for (const [j, y] of FL.entries()) if (!(front && j === 0)) holes.push([mg, y, w - mg, y + (j === 0 ? 2.0 : 1.85)]);
        if (front) holes.push([w / 2 - 0.8, dy, w / 2 + 0.8, dy + 2.9]);
        K.wall(B.stone, f2, 0, -0.6, w, yb, holes, 0.5, 0.5);
        for (const h of holes) if (h[1] !== dy) { const nc = front ? 3 : 1; K.win(f2, h[0], h[1], h[2], h[3], { dep: 0.14, reveal: B.stone, frame: B.frame, fw: 0.05, flatFrame: true, frameMullions: false, cols: nc, rows: [h[1] + (h[3] - h[1]) * 0.72], tint: TINT, blinds: 0.25 }); for (let j = 1; j < nc; j++) { const sx = h[0] + (h[2] - h[0]) * j / nc; K.blk(B.stone, f2, sx - 0.06, h[1], sx + 0.06, h[3], -0.14, 0.01); } }
        if (front) tudorDoor(f2, w / 2, dy, 1.6, 2.9, { panel: false });
        for (const y of [FL[1] - 0.75, FL[2] - 0.75]) { K.blk(B.stone, f2, -0.02, y, w + 0.02, y + 0.5, 0, 0.05); K.blk(B.stone, f2, -0.04, y + 0.5, w + 0.04, y + 0.62, 0, 0.09); } // carved name / crest bands
        K.blk(B.stone, f2, -0.04, yb - 0.1, w + 0.04, yb + 0.05, 0, 0.12);
        K.blk(B.stone, f2, 0, yb + 0.05, w, yb + 0.6, -0.25, 0.04);
        const nm = Math.max(2, Math.round(w / 0.7)); for (let j = 0; j < nm; j++) { const sx = 0.1 + j * (w - 0.4) / (nm - 1); K.blk(B.stone, f2, sx, yb + 0.6, sx + 0.2, yb + 0.85, -0.22, 0.02); }
        for (const s of [0, w]) { const p = f2.P(s, 0, -0.1); finial(p[0], p[2], yb + 0.6, 1.0, 0.16); }
      }
      { const ring2 = bpts.map((p) => [p[0], p[2]]).sort((a, b) => vf.at(a[0], a[1]) - vf.at(b[0], b[1])); const uq = ring2.filter((p, i) => !i || Math.hypot(p[0] - ring2[i - 1][0], p[1] - ring2[i - 1][1]) > 0.05); K.fillPoly(B.membrane, uq, yb - 0.05, 0.5); }
      // terrace in front: stone platform at door height, balustrade with ball-finial piers, steps at the front
      const bd = Math.max(...bay.map((q) => q.off)) - offV, td = bd + 2.4, s0 = bs0 - 1.8, s1 = bs1 + 1.8;
      const T4 = [vf.P(s0, 0, 0), vf.P(s1, 0, 0), vf.P(s1, 0, td), vf.P(s0, 0, td)].map((p) => [p[0], p[2]]);
      K.prism(B.stone, T4, -0.6, dy - 0.04, 0.5, 0.5, { top: false }); K.fillPoly(B.conc, T4, dy - 0.03, 0.4);
      const sw = 3.4, tf = K.face(T4[3], T4[2], nrm); // terrace front face, s along the front
      const bal = (a, b) => { const L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), n2 = Math.max(2, Math.round(L2 / 0.28)), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; K.obox(B.stone, m[0], m[1], ang, L2 / 2, 0.16, dy, dy + 0.15); K.obox(B.stone, m[0], m[1], ang, L2 / 2 + 0.02, 0.17, dy + 0.78, dy + 0.92); for (let i = 1; i < n2; i++) { const t = i / n2; K.cyl(B.stone, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.07, dy + 0.15, dy + 0.78, 5, 0.05); } };
      const pier = (p) => { K.obox(B.stone, p[0], p[1], Math.atan2(nrm[1], nrm[0]), 0.25, 0.25, dy - 0.05, dy + 1.05); ball(p[0], p[1], dy + 1.05, 0.2); };
      const at = (sx, o) => { const p = vf.P(sx, 0, o); return [p[0], p[2]]; };
      const cA = at(s0, 0.3), cB = at(s0, td - 0.2), cC = at(c - sw / 2 - 0.25, td - 0.2), cD = at(c + sw / 2 + 0.25, td - 0.2), cE = at(s1, td - 0.2), cF = at(s1, 0.3);
      bal(cA, cB); bal(cB, cC); bal(cD, cE); bal(cE, cF); for (const p of [cB, cC, cD, cE]) pier(p);
      steps(tf, tf.L / 2, dy, sw, 5, 0.33);
      for (const sd of [-1, 1]) lantern(vf, c + sd * (bs1 - bs0) / 2 + sd * 0.55, dy + 2.1);
      // pavilion roof back across the middle, hipped at the rear
      const a = vf.P(c, 0, 0), b = vf.P(c, 0, -(offV + ws[1] / 2) + 0.4);
      K.bar([[a[0], a[2]], [b[0], b[2]]], L, E, top, { ends: ['none', 'hip'], ov: 0.35, wallFn: () => {}, roof: 'roof' });
    }

    // ---- entrance pavilion on the apex face of the middle (V-halls): coped gable, canted oriel over a Tudor-arch door
    function entry(F0, sty) {
      const { f } = F0, L = f.L, c = L / 2, top = sty.top ?? R + 0.6;
      const fk = faceKit(f), dy = sty.dy ?? 0.95, dw = 1.5, dh = sty.dh ?? 2.75;
      for (const y of FL) for (const s of [c - 3.9, c + 3.9]) fk.win(s, y, 1.5, 1.85, 2);
      for (const s of [c - 3.9, c + 3.9]) fk.win(s, 0.12, 1.2, 0.62, 2, { transom: false, tint: [0.1, 0.1, 0.11], blinds: 0.1, sw: 0.12 });
      if (FL[2] + 1.85 + 0.45 + 0.75 < E - 0.3) fk.win(c + 1.9, FL[2] + 1.85 + 0.45, 0.8, 0.75, 1, { transom: false }); // small light beside the oriel head (Duhme)
      fk.holes.push([c - dw / 2, dy, c + dw / 2, dy + dh]);
      fk.done(-0.6, E);
      K.blk(B.stone, f, -0.02, E - 0.35, L + 0.02, E, 0, 0.1); K.blk(B.stone, f, -0.02, 0.85, L + 0.02, 1.05, 0, 0.06);
      gable(f, 0, L, E, top, { finH: 1.5, hp: 0.4, shoulders: !!sty.shoulders });
      const louv = (s, y, w, h) => { K.quad(B.louvre, f, s - w / 2, y, s + w / 2, y + h, 0.02); flatWin(f, s, y, w, h, 1, -0.05); };
      if (sty.gable === 'louvre') louv(c, top - 4.6, 1.3, 1.3);
      else if (sty.gable === 'pairHigh') { const y = FL[2] + (FL[2] - FL[1]) + 3.2; flatWin(f, c - 0.55, y, 0.8, 1.25, 2); flatWin(f, c + 0.55, y, 0.8, 1.25, 2); K.blk(B.stone, f, c - 0.25, y + 1.55, c + 0.25, y + 1.95, 0, 0.14); } // Warren: leaded pair above the oriel, carved shield
      else if (sty.gable === 'louvre2') { louv(c - 1.15, E + 0.7, 0.95, 1.45); louv(c + 1.15, E + 0.7, 0.95, 1.45); K.blk(B.stone, f, c - 0.4, E + 0.5, c + 0.4, E + 2.75, 0, 0.25); K.blk(B.stone, f, c - 0.25, E + 2.75, c + 0.25, E + 3.2, 0, 0.18); } // Warren: two louvres, carved niche + pinnacle
      else if (sty.gable === 'louvre3') { louv(c, E + 0.55, 1.5, 1.55); K.blk(B.stone, f, c - 0.06, E + 0.55, c + 0.06, E + 2.1, -0.05, 0.02); louv(c - 1.75, E + 0.55, 0.8, 1.55); louv(c + 1.75, E + 0.55, 0.8, 1.55); } // Vawter: three louvred lights
      else { flatWin(f, c - 1.1, E + 0.9, 1.2, 1.5, 2); flatWin(f, c + 1.1, E + 0.9, 1.2, 1.5, 2); K.blk(B.stone, f, c - 0.35, E + 0.6, c + 0.35, E + 2.9, 0, 0.25); }
      tudorDoor(f, c, dy, dw, dh, { panel: true, open: !!S.openDoors });
      if (sty.steps === 'broad') { // Vawter street front: upper flight with concrete cheek blocks onto a raised landing, broad lower flight to the walk
        const n1 = sty.n1 ?? 5, t1 = sty.t1 ?? 0.33, yl = sty.landing ?? 0.5, L1o = n1 * t1, Lo = sty.landLen ?? 4.5, n2 = sty.n2 ?? 4, t2 = sty.t2 ?? 0.36;
        for (let k = 0; k < n1; k++) K.blk(B.conc, f, c - 2.0, -0.4, c + 2.0, yl + ((dy - yl) * (k + 1)) / n1, 0, t1 * (n1 - k));
        K.blk(B.conc, f, c - 3.6, -0.4, c + 3.6, yl, 0, L1o + Lo);
        for (let k = 0; k < n2; k++) K.blk(B.conc, f, c - 3.6, -0.4, c + 3.6, (yl * (k + 1)) / n2, L1o + Lo, L1o + Lo + t2 * (n2 - k));
        // opt-in sty.foot / sty.footRise (interior: Vawter): extra treads below the base where the street falls away from the lift
        for (let k = 0, o0 = L1o + Lo + t2 * n2, fr = sty.footRise ?? 0.2; k < (sty.foot ?? 0); k++) K.blk(B.conc, f, c - 3.6, -0.4 - fr * (k + 2), c + 3.6, -0.05 - fr * k, o0 + t2 * k, o0 + t2 * (k + 1));
        for (const sd of [-1, 1]) { K.blk(B.conc, f, c + sd * 2.0 - (sd > 0 ? 0 : 0.7), -0.4, c + sd * 2.0 + (sd > 0 ? 0.7 : 0), dy + 0.15, 0, L1o + 0.4); K.blk(B.conc, f, c + sd * 3.6 - (sd > 0 ? 0 : 0.6), -0.4, c + sd * 3.6 + (sd > 0 ? 0.6 : 0), yl + 0.75, L1o + Lo - 0.6, L1o + Lo + t2 * n2); }
        const p = (s, y, o) => f.P(s, y, o);
        handrail([p(c - 0.9, dy, 0.3), p(c - 0.9, yl, L1o)]); handrail([p(c + 0.9, dy, 0.3), p(c + 0.9, yl, L1o)]);
        handrail([p(c - 1.6, yl, L1o + Lo), p(c - 1.6, 0, L1o + Lo + t2 * n2)]); handrail([p(c + 1.6, yl, L1o + Lo), p(c + 1.6, 0, L1o + Lo + t2 * n2)]);
      } else {
        steps(f, c, dy, 3.2, 5, 0.33);
        { const p = (s, y, o) => f.P(s, y, o); handrail([p(c - 1.45, dy, 0.3), p(c - 1.45, 0, 1.9)]); handrail([p(c + 1.45, dy, 0.3), p(c + 1.45, 0, 1.9)]); }
      }
      lantern(f, c + 1.55, dy + 2.0); K.blk(B.bronze, f, c - 2.55, dy + 1.2, c - 1.85, dy + 1.75, 0, 0.03); // bronze name plaque
      oriel(f, c, { ob: 2.1, of: 1.25, dp: 1.05, cols: 3, tiers: sty.tiers });
      if (sty.shrubs) for (const sd of [-1, 1]) { const pts = []; for (let s = c + sd * 2.9; Math.abs(s - c) < L / 2 - 0.4; s += sd * 1.15) { const p = f.P(s, 0, 0.95); pts.push([p[0], p[2]]); } K.shrubs(pts, 0.55, 0.9); } // foundation planting
      // pavilion roof: from the gable face back across the middle, hipped at the rear
      const a = f.P(c, 0, 0), b = f.P(c, 0, -(F0.off + ws[1]) + 0.4);
      K.bar([[a[0], a[2]], [b[0], b[2]]], L, E, top, { ends: ['none', 'hip'], ov: 0.35, wallFn: () => {}, roof: 'roof' });
    }
    return out;
  }

  return { hall, faceKit, flatWin, gable, slab, triS, qUp, finial, ball, chimney, lantern, handrail, tudorDoor, steps, SU, SV, TINT };
}
