// Roy L. Whistler Hall of Agricultural Research (WSLR), Purdue, 1980. Plain red-brown brick lab boxes with thin dark-red metal copings
// and almost no windows: a 10 m main block with high ribbon clerestories, a glazed skylight monitor along its east side and a brick
// penthouse; low (4.5-5 m) stepped pieces on the south-west; a tall entrance block over a recessed (cantilevered) south entrance; a
// low headhouse and a south-facing lean-to greenhouse at the south-east; a low connector (with a taller stair core) linking north to
// Pfendler Hall, with the east entrance in its east face; an open areaway along the middle of the west side.
// Plan from Purdue GIS (buildingidlong 31), squared in Pfendler's local frame; heights from 2018 Indiana LiDAR (roof 9.1, parapets 10.0,
// monitor 11.2, penthouse 12.6, connector 4.8 / 9.6, low pieces 4.4-5.3, greenhouse 6.7 falling to 3.2); 2023 IndianaMap orthophoto for
// the monitor, greenhouse and areaway. Detail from cdb arch31 (south entrance from the south-west). OSM way/117396619 (Pfendler +
// Whistler) is replaced by pfendler.js; this module draws the south half from the GIS line z ~442. Exteriors only, plus a shallow lobby
// behind the clear entrance doors.
import { kit, pbr, upN } from './lib/g5-farwest-kit.js';
import { std } from './lib/common.js';
import { canvasTex } from './lib/g7-extras-kit.js';
import { SU, SV } from './lib/alt-dorms-w-modern.js';
import { railing, leafMat, leafyShrubs } from './lib/alt-dorms-w-fh.js';
import { frame, slab, gableRoof, lobby } from './lib/alt-dorms-w-ag-east.js';
import { foliageMat, bushes } from './lib/alt-dorms-w-ag-south.js';

// GIS footprint (local u east, v south in Pfendler's frame), used as the collision solid
const GIS = [[30.81, 46.9], [15.26, 46.84], [4.8, 46.81], [4.85, 56.23], [-0.19, 56.25], [-0.08, 81.45], [5.48, 81.43], [5.57, 105.0], [-0.28, 105.02], [-0.23, 118.04], [1.87, 118.03], [1.88, 121.84], [9.16, 121.83], [9.17, 123.78], [14.29, 123.77], [14.29, 127.94], [13.44, 127.94], [13.45, 128.93], [14.11, 128.93], [14.14, 133.59], [30.25, 133.5], [30.23, 131.51], [30.89, 131.5], [30.88, 130.46], [30.28, 130.46], [30.25, 127.0], [30.9, 126.99], [30.9, 125.89], [30.22, 125.89], [30.22, 123.77], [30.86, 123.77]];

const GT = [0.28, 0.33, 0.38]; // sky-reflecting ribbon glass

// 1980 modular face brick (arch31): even dark red-brown, little range, mortar close to the brick colour; same 8x16 course layout as brickTex
const wsBrick = () => canvasTex(1024, 683, (g, w, h) => {
  let sd = 77; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#5e4a44'; g.fillRect(0, 0, w, h);
  const bw = w / 8, bh = h / 16;
  for (let r = 0; r < 16; r++) for (let k = -1; k < 9; k++) {
    const x = k * bw + (r % 2 ? bw / 2 : 0), q = R(), f = R(), dk = f < 0.12 ? 0.82 : f > 0.9 ? 1.08 : 1;
    g.fillStyle = `rgb(${(116 + q * 16) * dk | 0},${(54 + q * 9) * dk | 0},${(47 + q * 8) * dk | 0})`;
    g.fillRect(x + 2.5, r * bh + 2.5, bw - 5, bh - 5);
    for (let s = 0; s < 5; s++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,220,200'},.06)`; g.fillRect(x + 4 + R() * (bw - 12), r * bh + 4 + R() * (bh - 10), 3 + R() * 6, 2); }
  }
});

export async function build() {
  const clear = std({ color: 0xa8b4ba, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.4, depthWrite: false });
  const K = kit('whistler', {
    brick: std({ map: wsBrick(), roughness: 0.9 }),
    cop: std({ color: 0x6c2824, roughness: 0.45, metalness: 0.35 }),
    frameD: std({ color: 0x2a2624, roughness: 0.45, metalness: 0.5 }),
    soffit: std({ color: 0xd4d0c8, roughness: 0.85 }),
    alu: std({ color: 0xc9ccce, roughness: 0.4, metalness: 0.6 }),
    ghG: std({ color: 0xd6dfe2, roughness: 0.3, metalness: 0.15 }),
    skyl: std({ color: 0x8fa6b8, roughness: 0.15, metalness: 0.5 }),
    louvre: std({ color: 0x5a5652, roughness: 0.6, metalness: 0.4 }),
    fixt: std({ color: 0xd8d8d4, roughness: 0.5 }),
    pave: pbr('concrete034', { color: 0xe0dcd4, rough: 0.9, ns: 0.4 }),
    bronze: std({ color: 0x2c2420, roughness: 0.4, metalness: 0.6 }),
    clear,
    lobbyW: std({ color: 0xcfc6b8, emissive: 0x5e5446, emissiveIntensity: 0.5, roughness: 0.8 }),
    lobbyC: std({ color: 0xf0ece4, emissive: 0x5a5448, emissiveIntensity: 0.5, roughness: 0.8 }),
    lobbyF: std({ color: 0x7c766e, emissive: 0x24221e, roughness: 0.3, metalness: 0.1 }),
    lamp: std({ color: 0xfff2d8, emissive: 0xffe2b0, emissiveIntensity: 1.3 }),
    leaf: leafMat({ base: [40, 74, 34], seed: 31 }),
    yew: foliageMat({ base: [78, 124, 44], seed: 33 }), yewT: leafMat({ base: [92, 140, 52], seed: 34 }), // clipped yews (arch31)
    farB: std({ color: 0x7c3c30, roughness: 0.95 }),
  }, { FAR: 250 });
  const { B } = K;
  leafyShrubs(K);
  const L = frame([-139.51, 394.85], 0.008569); // same frame as pfendler.js
  const F3 = (a, b, n) => K.face(L(...a), L(...b), L.n(...n));
  const P3 = (u, v, y) => { const p = L(u, v); return [p[0], y, p[1]]; };
  const vOf = (x, z) => -(x + 139.51) * Math.sin(0.008569) + (z - 394.85) * Math.cos(0.008569); // world -> local v

  // ---------- massing: pieces with flat roofs (h = parapet top; roof membrane 0.9 below on the 10 m block, 0.5 on low ones) ----------
  const PCS = [
    { r: [[4.8, 46.81], [11.5, 46.82], [11.5, 56.24], [4.85, 56.23]], h: 4.8 }, // connector west
    { r: [[11.5, 46.82], [20.0, 46.84], [20.0, 56.24], [11.5, 56.24]], h: 9.6 }, // stair core
    { r: [[20.0, 46.84], [30.81, 46.9], [30.81, 56.25], [20.0, 56.24]], h: 4.8 }, // connector east (east entrance)
    { r: [[-0.19, 56.25], [30.81, 56.25], [30.86, 120.0], [14.29, 120.0], [14.29, 123.77], [9.17, 123.78], [9.17, 118.0], [4.5, 118.0], [4.5, 105.0], [5.57, 105.0], [5.48, 81.43], [-0.08, 81.45]], h: 10.0, ph: 0.9 }, // main block + entrance block
    { r: [[-0.28, 105.02], [4.5, 105.0], [4.5, 118.0], [-0.23, 118.04]], h: 5.0 }, // west low
    { r: [[1.88, 118.0], [9.17, 118.0], [9.17, 121.84], [1.88, 121.84]], h: 4.5 }, // south-west low
    { r: [[14.29, 120.0], [30.86, 120.0], [30.86, 123.77], [14.29, 123.77]], h: 5.2 }, // greenhouse headhouse
    { r: [[19.5, 58.0], [24.0, 58.0], [24.0, 74.0], [19.5, 74.0]], h: 12.6, roofOnly: true }, // brick mechanical penthouse
  ];
  const GH = { u0: 14.29, u1: 30.6, v0: 123.77, v1: 133.5, yN: 6.8, yS: 3.2, knee: 0.8 };
  const GHP = { r: [[GH.u0, GH.v0], [GH.u1, GH.v0], [GH.u1, GH.v1], [GH.u0, GH.v1]], h: GH.yN };
  const PF = { r: [[15.26, 38.0], [31.5, 38.0], [31.5, 46.86], [15.26, 46.86]], h: 18.0 }; // Pfendler's lab block (neighbour only)
  const inP = (u, v, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [p, q] = r[j]; if ((b > v) !== (q > v) && u < ((p - a) * (v - b)) / (q - b) + a) c = !c; } return c; };
  const hAt = (u, v, self) => { let m = 0; for (const p of [...PCS, GHP, PF]) if (p !== self && inP(u, v, p.r)) m = Math.max(m, p.h); return m; };

  // openings, as wall segments in plan (a -> b) with a y range: ribbon clerestories, slit, storefront, porch, service door
  const FEAT = [
    { a: [10.25, 123.78], b: [14.05, 123.78], y0: 5.9, y1: 7.0, k: 'ribbon' },
    { a: [10.25, 123.78], b: [13.95, 123.78], y0: -0.5, y1: 3.0, k: 'porch' },
    { a: [14.45, 120.0], b: [30.3, 120.0], y0: 5.9, y1: 7.0, k: 'ribbon' },
    { a: [8.35, 121.84], b: [8.95, 121.84], y0: 0.0, y1: 3.75, k: 'slit' },
    { a: [-0.27, 106.2], b: [-0.24, 116.8], y0: 3.5, y1: 4.15, k: 'ribbon' },
    { a: [-0.18, 58.5], b: [-0.09, 79.5], y0: 6.9, y1: 7.85, k: 'ribbon' },
    { a: [5.49, 82.6], b: [5.56, 103.8], y0: 6.9, y1: 7.85, k: 'ribbon' },
    { a: [5.49, 83.0], b: [5.56, 103.4], y0: 0.9, y1: 2.5, k: 'ribbon' },
    { a: [30.82, 60.0], b: [30.83, 86.0], y0: 6.9, y1: 7.85, k: 'ribbon' },
    { a: [30.84, 92.0], b: [30.85, 116.5], y0: 6.9, y1: 7.85, k: 'ribbon' },
    { a: [30.81, 48.4], b: [30.81, 55.0], y0: -0.5, y1: 3.1, k: 'store' },
    { a: [30.86, 121.0], b: [30.86, 122.6], y0: -0.5, y1: 2.3, k: 'door' },
    { a: [30.85, 100.5], b: [30.85, 103.5], y0: -0.5, y1: 3.2, k: 'door' },
  ];
  const featsOn = (pa, pb, f) => {
    const dx = pb[0] - pa[0], dz = pb[1] - pa[1], len = Math.hypot(dx, dz), d = [dx / len, dz / len], out = [];
    for (const ft of FEAT) {
      const off = (p) => Math.abs((p[0] - pa[0]) * d[1] - (p[1] - pa[1]) * d[0]), pr = (p) => f.at(...L(...p)); // face s runs along f.e, not always pa -> pb
      if (off(ft.a) > 0.08 || off(ft.b) > 0.08) continue;
      let s0 = pr(ft.a), s1 = pr(ft.b); if (s0 > s1) [s0, s1] = [s1, s0];
      if (s1 < 0.2 || s0 > len - 0.2) continue;
      out.push({ ...ft, s0: Math.max(0.15, s0), s1: Math.min(len - 0.15, s1) });
    }
    return out;
  };

  // recessed south entrance under the tall block: brick reveals, soffit with downlights, storefront with clear doors, lobby behind
  const porch = (f, s0, s1, H = 3.3, D = 3.0) => {
    K.blk(B.brick, f, s0 - 0.3, -0.5, s0, H, -D, 0); K.blk(B.brick, f, s1, -0.5, s1 + 0.3, H, -D, 0);
    K.blk(B.soffit, f, s0, H, s1, H + 0.25, -D, 0.01);
    for (const o of [-0.9, -2.2]) for (const s of [s0 + 0.9, s1 - 0.9]) K.blk(B.lamp, f, s - 0.12, H - 0.02, s + 0.12, H, o - 0.12, o + 0.12);
    K.fillPoly(B.pave, [f.P(s0, 0, 0.01), f.P(s1, 0, 0.01), f.P(s1, 0, -D), f.P(s0, 0, -D)].map((p) => [p[0], p[2]]), 0.03, 0.4);
    const A = f.P(s0, 0, -D), Bp = f.P(s1, 0, -D);
    const g = K.face([A[0], A[2]], [Bp[0], Bp[2]], f.n), W = g.L, c = W / 2, dw = 0.95;
    K.pane(g, 0, 0, c - dw, 2.5, 0, { tint: [0.1, 0.11, 0.12], blinds: 0 }); K.pane(g, c + dw, 0, W, 2.5, 0, { tint: [0.1, 0.11, 0.12], blinds: 0 });
    K.pane(g, 0, 2.5, W, H, 0, { tint: [0.1, 0.11, 0.12], blinds: 0 });
    K.quad(B.clear, g, c - dw, 0, c + dw, 2.5, 0.01);
    for (const s of [0, c - dw, c, c + dw, W]) K.blk(B.bronze, g, s - 0.05, 0, s + 0.05, H, 0, 0.08);
    for (const y of [0.05, 2.5, H - 0.05]) K.blk(B.bronze, g, 0, y - 0.05, W, y + 0.05, 0, 0.08);
    for (const s of [c - 0.25, c + 0.25]) K.blk(B.alu, g, s - 0.02, 0.95, s + 0.02, 1.25, 0.08, 0.13); // pulls
    lobby(K, g, c - dw - 0.1, c + dw + 0.1, 0, 4.0, 3.0);
  };

  // ---------- walls: each piece edge, split into runs by the neighbour height behind it ----------
  for (const pc of PCS) {
    const r = pc.r, n = r.length, ph = pc.ph ?? 0.5;
    for (let i = 0; i < n; i++) {
      const a = r[i], b = r[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.05) continue;
      const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]; let nn = [d[1], -d[0]];
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (inP(mid[0] + nn[0] * 0.05, mid[1] + nn[1] * 0.05, r)) nn = [-nn[0], -nn[1]];
      const k = Math.max(1, Math.ceil(len / 0.5)), hs = Array.from({ length: k }, (_, j) => { const t = (j + 0.5) / k; return hAt(a[0] + d[0] * len * t + nn[0] * 0.3, a[1] + d[1] * len * t + nn[1] * 0.3, pc); });
      for (let j0 = 0; j0 < k;) {
        let j1 = j0; while (j1 + 1 < k && hs[j1 + 1] === hs[j0]) j1++;
        const hn = hs[j0], t0 = j0 / k, t1 = (j1 + 1) / k, pa = [a[0] + d[0] * len * t0, a[1] + d[1] * len * t0], pb = [a[0] + d[0] * len * t1, a[1] + d[1] * len * t1];
        j0 = j1 + 1;
        if (hn >= pc.h - 0.05) continue;
        const f = F3(pa, pb, nn), y0 = hn < 0.5 ? -0.5 : hn - 0.2;
        const fs = featsOn(pa, pb, f).filter((q) => q.y1 > y0 + 0.3), holes = fs.map((q) => [q.s0, Math.max(q.y0, y0), q.s1, q.y1]);
        K.wall(B.brick, f, 0, y0, f.L, pc.h, holes, SU, SV);
        K.blk(B.cop, f, -0.04, pc.h - 0.14, f.L + 0.04, pc.h + 0.02, 0, 0.05); // thin metal coping fascia
        for (const q of fs) {
          if (q.k === 'ribbon') K.win(f, q.s0, q.y0, q.s1, q.y1, { dep: 0.12, reveal: B.brick, frame: B.frameD, fw: 0.05, cols: Math.max(1, Math.round((q.s1 - q.s0) / 1.05)), blinds: 0.08, flatFrame: true, tint: GT });
          else if (q.k === 'slit') K.win(f, q.s0, q.y0, q.s1, q.y1, { dep: 0.12, reveal: B.brick, frame: B.frameD, fw: 0.05, cols: 1, rows: [2.3], blinds: 0, flatFrame: true, tint: [0.08, 0.09, 0.1] });
          else if (q.k === 'door') { K.quad(B.louvre, f, q.s0, 0, q.s1, q.y1, -0.1); K.blk(B.brick, f, q.s0 - 0.01, -0.5, q.s0, q.y1, -0.1, 0); K.blk(B.brick, f, q.s1, -0.5, q.s1 + 0.01, q.y1, -0.1, 0); K.blk(B.brick, f, q.s0, q.y1, q.s1, q.y1 + 0.01, -0.1, 0); K.blk(B.cop, f, q.s0 - 0.3, q.y1 + 0.1, q.s1 + 0.3, q.y1 + 0.22, 0, 0.9); }
          else if (q.k === 'store') { // east entrance: dark storefront, clear door pair in the middle, steel canopy
            K.curtain(f, q.s0, 0, q.s1, q.y1, { dep: 0.15, mbuf: B.frameD, reveal: B.brick, bay: 1.3, rows: [2.5], mw: 0.08, md: 0.1, blinds: 0 });
            const c = (q.s0 + q.s1) / 2; K.quad(B.clear, f, c - 0.9, 0, c + 0.9, 2.45, -0.12);
            K.blk(B.cop, f, q.s0 - 0.5, q.y1 + 0.15, q.s1 + 0.5, q.y1 + 0.35, 0, 1.6);
            lobby(K, f, c - 1.0, c + 1.0, 0, 3.8, 2.9);
          } else if (q.k === 'porch') porch(f, q.s0, q.s1, 3.0);
        }
      }
    }
    K.flatRoof(L.ring(r), pc.h - ph, { ph, t: 0.22, roof: 'membrane', cop: 'cop' });
    K.prism(K.F.farB, L.ring(r), pc.roofOnly ? 9.1 : 0, pc.h, 0.25, 0.25, { top: false });
  }
  // penthouse louvres, wall lamp and a projecting sign plate by the south entrance
  { const f = F3([24.0, 58.0], [24.0, 74.0], [1, 0]); K.blk(B.louvre, f, 2.0, 10.6, 14.0, 12.0, 0, 0.04); }
  { const f = F3([1.88, 121.84], [9.17, 121.84], [0, 1]); K.blk(B.fixt, f, 4.3, 2.85, 4.75, 3.2, 0, 0.18); }

  // ---------- skylight monitor along the east side of the main roof ----------
  {
    const r = L.ring([[24.8, 57.0], [27.8, 57.0], [27.8, 112.0], [24.8, 112.0]]);
    K.prism(B.cop, r, 9.1, 9.6, 1, 1, { top: false }); K.prism(B.skyl, r, 9.6, 10.4, 1, 1, { top: false });
    gableRoof(K, L, 24.8, 57.0, 27.8, 112.0, 'v', 10.4, 11.2, { roof: 'skyl', ov: 0.06, gable: B.cop, far: true });
    for (let v = 58.5; v < 111.5; v += 1.5) { const f = F3([24.8, v], [27.8, v], [0, -1]); slab(f, B.alu, 0, 10.42, 1.5, 11.22, 0.05, -0.04, 0.04); slab(f, B.alu, 1.5, 11.22, 3.0, 10.42, 0.05, -0.04, 0.04); }
  }
  // rooftop units on the 9.1 m roof
  for (const [u0, v0, u1, v1, h] of [[5.5, 60.0, 10.0, 64.5, 1.6], [7.0, 92.0, 11.5, 96.5, 1.4], [13.5, 84.0, 19.0, 91.0, 1.8], [16.0, 104.0, 20.0, 108.0, 1.2], [6.0, 70.0, 9.0, 76.0, 1.3], [13.0, 64.0, 16.0, 67.0, 0.9]]) K.prism(B.steel, L.ring([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), 9.1, 9.1 + h);

  // ---------- lean-to greenhouse: brick knee wall, whitened glazing on aluminium bars, glass roof falling to the south ----------
  {
    const { u0, u1, v0, v1, yN, yS, knee } = GH, yT = (v) => yN + ((v - v0) / (v1 - v0)) * (yS - yN);
    const sides = [[[u0, v1], [u1, v1], [0, 1]], [[u1, v0], [u1, v1], [1, 0]], [[u0, v0], [u0, v1], [-1, 0]]];
    for (const [a, b, nn] of sides) {
      const f = F3(a, b, nn), Lf = f.L, P = f.P, vAt = (s) => { const p = P(s, 0, 0); return vOf(p[0], p[2]); };
      K.wall(B.brick, f, 0, -0.5, Lf, knee, [], SU, SV); K.blk(B.cop, f, -0.03, knee, Lf + 0.03, knee + 0.08, 0, 0.08);
      const ya = yT(vAt(0)), yb = yT(vAt(Lf));
      B.ghG.q(P(0, knee + 0.08, -0.02), P(Lf, knee + 0.08, -0.02), P(Lf, yb, -0.02), P(0, ya, -0.02), 1, 1);
      for (let s = 0; s <= Lf + 0.01; s += Lf / Math.max(1, Math.round(Lf / 1.2))) { const y = yT(vAt(s)); K.blk(B.alu, f, s - 0.03, knee + 0.08, s + 0.03, y, -0.02, 0.05); }
      slab(f, B.alu, 0, ya + 0.02, Lf, yb + 0.02, 0.1, -0.02, 0.06);
    }
    let q = [P3(u0 - 0.06, v0, yN + 0.02), P3(u1 + 0.06, v0, yN + 0.02), P3(u1 + 0.06, v1 + 0.12, yS - 0.03), P3(u0 - 0.06, v1 + 0.12, yS - 0.03)];
    if (upN(q[0], q[1], q[2]) < 0) q = [q[1], q[0], q[3], q[2]];
    B.ghG.q(...q, 1, 1); K.F.ghG.q(...q, 1, 1);
    const nb = Math.round((u1 - u0) / 1.2);
    for (let i = 0; i <= nb; i++) { const u = u0 + ((u1 - u0) * i) / nb, f = F3([u, v0], [u, v1 + 0.1], [1, 0]), n0 = vOf(...f.a) < v0 + 1; slab(f, B.alu, 0, n0 ? yN + 0.08 : yS + 0.02, f.L, n0 ? yS + 0.02 : yN + 0.08, 0.07, -0.03, 0.03); }
    { const f = F3([u0, v0], [u1, v0], [0, -1]); K.wall(B.brick, f, 0, 5.0, f.L, yN + 0.2, [], SU, SV); K.blk(B.cop, f, -0.04, yN + 0.06, f.L + 0.04, yN + 0.22, 0, 0.05); }
    K.prism(K.F.farB, L.ring([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), 0, yS, 0.25, 0.25, { top: false });
  }

  // ---------- site: entrance walks and aprons, areaway wall and railing, foundation shrubs ----------
  const flat = (buf, r, y = 0.035, s = 0.3) => K.fillPoly(buf, L.ring(r), y, s);
  flat(B.pave, [[9.5, 123.78], [14.05, 123.78], [14.05, 135.0], [9.5, 135.0]]); // south entrance walk to the Ag Mall Dr sidewalk
  flat(B.pave, [[30.81, 47.6], [34.6, 47.6], [34.6, 55.8], [30.81, 55.8]]); // east entrance apron
  flat(B.conc, [[-0.19, 81.45], [5.48, 81.45], [5.57, 105.0], [-0.19, 105.0]], 0.03); // areaway floor (its 2.7 m depth is not modelled)
  {
    const r = [[-0.25, 81.5], [-0.25, 104.95]];
    const f = F3(r[0], r[1], [-1, 0]); K.blk(B.conc, f, 0, 0, f.L, 0.45, -0.25, 0);
    const p = (v) => P3(-0.38, v, 0.45); railing(K, [p(81.6), p(104.85)], { h: 1.0, gap: 1.5, mid: true, buf: B.steel, r: 0.025 });
  }
  // arch31: a continuous clipped yew hedge (~1 m, bright green) along the low south-west wall up to the entrance block, in a mulch bed
  // that wraps the west low piece; a young ornamental tree in front of the wall lamp; a spruce off the west corner. (arch31's big
  // Norway spruce east of the entrance walk has no room here: the GIS block runs to within ~3 m of the south sidewalk, so it is left out.)
  const YEWBED = [[-1.2, 118.04], [1.88, 118.04], [1.88, 121.84], [9.17, 121.84], [9.17, 124.4], [-1.2, 124.4]];
  flat(B.mulch, YEWBED, 0.025);
  bushes(B.yew, B.yewT, [0.4, 1.15, 1.9, 2.65, 3.4, 4.15, 4.9, 5.65, 6.4, 7.15, 7.9, 8.6].map((u, i) => L(u, 123.05 + (i % 2) * 0.12)), 0.62, 0.98);
  bushes(B.yew, B.yewT, [118.9, 119.7, 120.5, 121.3].map((v) => L(-0.6, v)), 0.55, 0.9);
  flat(B.mulch, [[30.86, 57.0], [32.2, 57.0], [32.2, 118.5], [30.86, 118.5]], 0.025);
  K.shrubs(Array.from({ length: 20 }, (_, i) => L(31.6, 58.5 + i * 3.0)), 0.55, 0.9);

  const solids = [L.ring(GIS)];
  const TREES = [[...L(4.6, 125.9), 'pear', 0.42], [...L(-4.2, 121.5), 'spruce', 0.7]];
  const h = K.finish({ solids, centre: [-125, 485], trees: TREES });
  const v = L(3.0, 133.0), t = L(11.5, 121.5);
  const CLEAR = L.ring([[-1.5, 56.0], [4.6, 56.0], [4.6, 47.0], [34.8, 47.0], [34.8, 56.0], [32.4, 56.0], [32.4, 135.0], [8.8, 135.0], [8.8, 123.3], [-1.5, 123.3]]);
  return { ...h, view: { x: v[0], z: v[1], yaw: Math.atan2(-(t[0] - v[0]), -(t[1] - v[1])) }, clear: [CLEAR], noGrass: [L.ring(YEWBED), L.ring([[9.5, 123.78], [14.05, 123.78], [14.05, 135.0], [9.5, 135.0]])] };
}
