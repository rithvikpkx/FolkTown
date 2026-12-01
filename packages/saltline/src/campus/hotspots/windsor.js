// Windsor Halls (Purdue's 1930s-50s women's residence complex): Vawter, Warren, Wood, Shealy, Duhme + the dining wing, around the 2nd Street circle.
// build(G, zone) -> contract object.
// Form (tour-Windsor.jpg = from the circle looking west at Wood; reference/hifi/windsor/s-Windsor-Halls.jpg = Wood from the east; Street View 3rd St / circle;
//   GIS footprints 22-25, 228, 229, 651): Collegiate-Gothic / Tudor red-brick halls, each a crescent bar (two angled wings + a straight middle) with a
//   steep grey slate roof (eave ~10.6 m, ridge ~16.9 m), three floors of paired stone-mullioned casements with stone sills/lintels, a stone plinth and eave
//   course; big brick cross gables with stone coping, kneelers and finials on the wings; small stone gablets in the roof; tall brick chimneys; and the
//   signature entrance tower in the middle: a steep stone-coped gable over a 3-sided limestone oriel (2nd-3rd floors), arched door in a stone surround,
//   stone steps. The circle in front of Wood is a raised planter of cannas around a bronze seated reading figure, ringed by Purdue lanterns.
// m: measured (GIS rings, OSM, Street View at known pano positions); g: guessed.
import { CanvasTexture, DoubleSide, SRGBColorSpace } from 'three';
import { std } from './lib/common.js';
import { farTex, kit, pbr, upN } from './lib/g5-farwest-kit.js';
import data from './data/windsor.json';

const W = 13.4, EAVE = 10.6, RIDGE = 16.9; // m: GIS bar width; OSM height 16.9; eave from photo storey count (3 floors + attic)
const FLY = [1.2, 4.6, 8.0], WH = 1.9, WW = 1.5, PITCH = 3.3, PL = 0.8; // m: tour photo / SV window rhythm (g: exact sill heights)
const SB = [1 / 1.9, 1 / 0.95];
const TINT = [0.17, 0.2, 0.23];
// centre-line of each crescent bar (wing, middle, wing) and the side of the middle segment that carries the entrance tower (+1 = left of travel)
const HALLS = [
  ['vawter', [[-596, 38], [-574, 20], [-557, 20], [-535, 43]], -1], // m: SV 3rd St: tower faces north
  ['warren', [[-593, 67], [-571, 90.5], [-558, 90.5], [-534, 66]], 1],
  ['wood', [[-612, 76], [-634.8, 99.5], [-634.8, 116.5], [-614, 138]], -1], // m: tour photo, faces the circle
  ['shealy', [[-592, 151], [-571, 128.5], [-559, 128.5], [-535, 151]], -1],
  ['duhme', [[-593, 175], [-570, 198.5], [-558, 198.5], [-534, 175]], 1], // g: tower side
];
const CIRCLE = [-585.9, 109.4]; // m: OSM loop way/1038256420
const APPX = [[-627.5, 133.6], [-633.3, 141.9], [-619.9, 155.2], [-614.3, 149.6], [-622, 141.5]]; // m: GIS 23 appendix (flat-roofed link)
const GIS = (k) => data.gis[k].ring;

function cannaTex() { // canna clump: broad green leaves + orange/yellow flower heads on a transparent canvas
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 256 }), g = c.getContext('2d');
  let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 1.1 + (R() - 0.5) * 0.2, len = 120 + R() * 70;
    g.save(); g.translate(64, 256); g.rotate(a);
    g.fillStyle = ['#4a5e34', '#56683a', '#40542e'][i % 3]; g.beginPath(); g.ellipse(0, -len / 2, 9 + R() * 4, len / 2, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(170,190,130,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len); g.stroke(); g.restore();
  }
  for (let i = 0; i < 2; i++) {
    const x = 34 + R() * 60, y = 14 + R() * 40;
    g.strokeStyle = '#4c7d31'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(64 + (x - 64) * 0.3, 200); g.stroke();
    for (let j = 0; j < 3; j++) { g.fillStyle = ['#d98a2a', '#e0a83e', '#c8702a'][j % 3]; g.beginPath(); g.ellipse(x + (R() - 0.5) * 10, y + (R() - 0.5) * 10, 4.5, 6.5, R() * 3, 0, Math.PI * 2); g.fill(); }
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function build(G, zone) {
  const K = kit('windsor', {
    brick: pbr('bricks097', { color: 0xe8b2a0, ns: 0.9 }),
    roof: pbr('roofingtiles003', { color: 0x6a6a6e, rough: 0.8, ns: 0.7 }), // grey slate
    farW: std({ map: farTex({ wall: '#8b4636', win: '#3a4450', frame: '#d9d2bf', bay: PITCH, storey: 3.4, ww: WW, wh: WH, sill: 1.2 }), roughness: 0.9 }),
    bronze: std({ color: 0x4d3b27, roughness: 0.45, metalness: 0.8 }),
    canna: std({ map: cannaTex(), alphaTest: 0.5, side: DoubleSide, roughness: 0.85 }),
  });
  const { B, F } = K;

  // ---------- helpers ----------
  // per-face hole list + deferred window items; done() draws stone plinth + brick wall with the holes, then the windows
  const faceKit = (f) => {
    const holes = [], items = [];
    const win = (c, y0, w = WW, h = WH, cols = 2) => {
      const s0 = c - w / 2, s1 = c + w / 2; holes.push([s0, y0, s1, y0 + h]);
      items.push(() => {
        K.win(f, s0, y0, s1, y0 + h, { dep: 0.16, reveal: B.stone, frame: B.white, fw: 0.045, fd: 0.04, cols, rows: [y0 + h * 0.7], flatFrame: true, frameMullions: false, sill: { buf: B.stone, h: 0.16, o: 0.07, ext: 0.1 }, lintel: { buf: B.stone, h: 0.22, o: 0.03, ext: 0.1 }, tint: TINT, blinds: 0.4 });
        for (let i = 1; i < cols; i++) { const s = s0 + (w * i) / cols; { const P = f.P, m0 = s - 0.07, m1 = s + 0.07; K.quad(B.stone, f, m0, y0, m1, y0 + h, -0.01); B.stone.q(P(m0, y0, -0.16), P(m0, y0, -0.01), P(m0, y0 + h, -0.01), P(m0, y0 + h, -0.16), 1, 1); B.stone.q(P(m1, y0, -0.01), P(m1, y0, -0.16), P(m1, y0 + h, -0.16), P(m1, y0 + h, -0.01), 1, 1); } } // stone mullion (photo): front + sides only (photo)
      });
    };
    const done = (y1, s0 = 0, s1 = f.L) => { K.wall(B.stone, f, s0, 0, s1, PL, holes, 0.5, 0.5); K.wall(B.brick, f, s0, PL, s1, y1, holes, SB[0], SB[1]); K.blk(B.stone, f, s0, PL - 0.12, s1, PL, 0, 0.05); for (const it of items) it(); };
    return { holes, items, win, done };
  };
  // window laid flat on a wall that has no hole (gable triangles): glass + stone surround/mullions + white transom
  const flatWin = (f, c, y0, w, h, cols) => {
    const s0 = c - w / 2, s1 = c + w / 2, y1 = y0 + h, yt = y0 + h * 0.7;
    for (let i = 0; i < cols; i++) K.pane(f, s0 + (w * i) / cols, y0, s0 + (w * (i + 1)) / cols, y1, 0.03, { tint: TINT, blinds: 0.25 });
    K.blk(B.stone, f, s0 - 0.18, y0 - 0.18, s1 + 0.18, y0, -0.02, 0.12); K.blk(B.stone, f, s0 - 0.18, y1, s1 + 0.18, y1 + 0.22, -0.02, 0.1);
    K.blk(B.stone, f, s0 - 0.15, y0, s0, y1, -0.02, 0.1); K.blk(B.stone, f, s1, y0, s1 + 0.15, y1, -0.02, 0.1);
    for (let i = 1; i < cols; i++) { const s = s0 + (w * i) / cols; K.blk(B.stone, f, s - 0.07, y0, s + 0.07, y1, -0.02, 0.1); }
    K.blk(B.white, f, s0, yt - 0.04, s1, yt + 0.04, 0.02, 0.06);
  };
  // sloped strip (gable coping) from (sa,ya) to (sb,yb), h thick, between o0 and o1
  const slab = (buf, f, sa, ya, sb, yb, h, o0, o1) => {
    const P = f.P;
    buf.q(P(sa, ya, o1), P(sb, yb, o1), P(sb, yb + h, o1), P(sa, ya + h, o1), 1, 1);
    buf.q(P(sa, ya + h, o1), P(sb, yb + h, o1), P(sb, yb + h, o0), P(sa, ya + h, o0), 1, 1);
    buf.q(P(sa, ya, o0), P(sb, yb, o0), P(sb, yb, o1), P(sa, ya, o1), 1, 1);
  };
  // stone coping on a gable spanning s0..s1 from eave to ridge, with kneelers at the feet and a finial at the apex (photos)
  const rake = (f, s0, s1, eave, ridge, o = 0) => {
    const m = (s0 + s1) / 2, k = (ridge - eave) / (m - s0), ex = 0.15, h = 0.34;
    slab(B.stone, f, s0 - ex, eave - ex * k, m, ridge, h, o - 0.05, o + 0.12); slab(B.stone, f, m, ridge, s1 + ex, eave - ex * k, h, o - 0.05, o + 0.12);
    K.blk(B.stone, f, s0 - 0.3, eave - 0.55, s0 + 0.45, eave + 0.1, o - 0.05, o + 0.18); K.blk(B.stone, f, s1 - 0.45, eave - 0.55, s1 + 0.3, eave + 0.1, o - 0.05, o + 0.18);
    const p = f.P(m, 0, o + 0.03); K.cyl(B.stone, p[0], p[2], 0.17, ridge + h - 0.05, ridge + h + 0.25, 4); K.cyl(B.stone, p[0], p[2], 0.12, ridge + h + 0.25, ridge + h + 1.0, 4, 0.02);
  };
  // fan of triangles in a face's (s,y) plane, auto-wound to face outward
  const triS = (buf, f, a, b, c, o) => { const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); const [p, q] = cr >= 0 ? [b, c] : [c, b]; buf.tri(f.P(a[0], a[1], o), f.P(p[0], p[1], o), f.P(q[0], q[1], o), [a[0] * 0.5, a[1] * 0.5], [p[0] * 0.5, p[1] * 0.5], [q[0] * 0.5, q[1] * 0.5]); };
  const qUp = (buf, a, b, c, d) => (upN(a, b, c) < 0 ? buf.q(d, c, b, a, 1, 1) : buf.q(a, b, c, d, 1, 1));
  const shift = (f, o) => { const a = f.P(0, 0, o), b = f.P(f.L, 0, o); return K.face([a[0], a[2]], [b[0], b[2]], f.n); };

  // big brick cross gable on a main face at s = c: front 0.4 m proud, 3-light windows on every floor, gable window, coping (photo)
  const cross = (f, c) => {
    const D = 0.4, CR = 15.0, a = f.P(c, 0, D), b = f.P(c, 0, -6), m = f.P(c, 0, 0);
    K.bar([[a[0], a[2]], [b[0], b[2]]], 6.4, EAVE, CR, {
      ends: ['gable', 'none'], gableBuf: 'brick', gov: 0, ov: 0.3, su: SB[0], sv: SB[1],
      wallFn: (g, y0, y1, inf) => {
        if (inf.end === 0) { const fk = faceKit(g); for (const y of FLY) fk.win(g.L / 2, y, 2.6, WH, 3); fk.done(EAVE); K.blk(B.stone, g, -0.05, EAVE - 0.32, g.L + 0.05, EAVE, 0, 0.08); flatWin(g, g.L / 2, 11.3, 1.6, 1.7, 2); rake(g, 0, g.L, EAVE, CR); return; }
        if (inf.side === undefined) return;
        const sa = g.at(a[0], a[2]), sm = g.at(m[0], m[2]), s0 = Math.min(sa, sm), s1 = Math.max(sa, sm); // only the 0.4 m return in front of the main wall
        K.wall(B.stone, g, s0, 0, s1, PL, [], 0.5, 0.5); K.wall(B.brick, g, s0, PL, s1, EAVE, [], SB[0], SB[1]);
      },
    });
  };
  // small stone gablet dormer in the roof at s = c (s-Windsor-Halls.jpg)
  const gablet = (f, c) => {
    const a = f.P(c, 0, 0), b = f.P(c, 0, -4);
    K.bar([[a[0], a[2]], [b[0], b[2]]], 3.2, 12.4, 13.6, {
      ends: ['gable', 'none'], gableBuf: 'stone', gov: 0.15, ov: 0.2,
      wallFn: (g, y0, y1, inf) => {
        if (inf.end === 0) { K.wall(B.stone, g, 0, EAVE - 0.3, g.L, 12.4, [[0.75, 10.9, 2.45, 12.1]], 0.5, 0.5); K.win(g, 0.75, 10.9, 2.45, 12.1, { dep: 0.12, reveal: B.stone, frame: B.white, fw: 0.045, flatFrame: true, cols: 2, tint: TINT, blinds: 0.3 }); }
        else if (inf.side !== undefined) K.wall(B.stone, g, 0, EAVE - 0.3, g.L, 12.4, [], 0.5, 0.5);
      },
    });
  };
  // entrance tower front (face of the tower bar's outer gable end, L = 9)
  const towerFront = (g) => {
    const fk = faceKit(g), L = g.L, c = L / 2;
    for (const y of FLY) { fk.win(1.65, y, 1.3, WH, 1); fk.win(L - 1.65, y, 1.3, WH, 1); }
    fk.win(1.65, 11.0, 1.3, 1.4, 1); fk.win(L - 1.65, 11.0, 1.3, 1.4, 1);
    const d0 = c - 0.75, d1 = c + 0.75, dt = 2.9; fk.holes.push([d0, 0, d1, dt]);
    fk.done(13);
    K.blk(B.stone, g, -0.05, 12.65, L + 0.05, 13, 0, 0.08);
    // arched door: dark timber leaf in a stone reveal, stone spandrels make the round head, stone surround + hood (SV 3rd St)
    K.win(g, d0, 0, d1, dt, { dep: 0.3, reveal: B.stone, fw: 0, blinds: 0, tint: [0.08, 0.07, 0.06] });
    K.quad(B.wood, g, d0, 0, d1, dt - 0.75, -0.27);
    const cy = dt - 0.75, r = 0.75, N = 6;
    for (const sd of [-1, 1]) { const corner = [c + sd * r, dt]; for (let i = 0; i < N; i++) { const t0 = (i / N) * (Math.PI / 2), t1 = ((i + 1) / N) * (Math.PI / 2); triS(B.stone, g, corner, [c + sd * r * Math.sin(t0), cy + r * Math.cos(t0)], [c + sd * r * Math.sin(t1), cy + r * Math.cos(t1)], -0.26); } }
    for (let i = 0; i < N; i++) { const t0 = (i / N) * Math.PI, t1 = ((i + 1) / N) * Math.PI; triS(B.wood, g, [c, cy], [c + r * Math.cos(t0), cy + r * Math.sin(t0)], [c + r * Math.cos(t1), cy + r * Math.sin(t1)], -0.27); }
    K.blk(B.stone, g, d0 - 0.35, 0, d0, dt + 0.35, 0, 0.14); K.blk(B.stone, g, d1, 0, d1 + 0.35, dt + 0.35, 0, 0.14); K.blk(B.stone, g, d0 - 0.45, dt + 0.35, d1 + 0.45, dt + 0.6, 0, 0.22);
    // 3 stone steps
    for (let k = 0; k < 3; k++) K.blk(B.stone, g, c - 1.6 - 0.25 * (2 - k), k * 0.16, c + 1.6 + 0.25 * (2 - k), (k + 1) * 0.16, 0, 1.6 - 0.45 * k);
    // 3-sided limestone oriel on a stepped corbel, 2 floors of windows, carved panel and crenellated parapet (tour photo, SV)
    const P2 = (s, o) => { const p = g.P(s, 0, o); return [p[0], p[2]]; };
    const ob = 1.5, of = 0.8, dp = 1.4, oy0 = 3.8, oy1 = 12.2;
    const poly = (k) => [P2(c - ob + (1 - k) * 0.5, 0), P2(c - of, dp * k), P2(c + of, dp * k), P2(c + ob - (1 - k) * 0.5, 0)];
    const O = P2(c, 0.3), pts = poly(1);
    for (let i = 0; i < 3; i++) {
      const a = pts[i], b = pts[i + 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], of2 = K.face(a, b, [mid[0] - O[0], mid[1] - O[1]]), w = of2.L, m = 0.22;
      const hs = [[m, FLY[1], w - m, FLY[1] + WH], [m, FLY[2], w - m, FLY[2] + WH]];
      K.wall(B.stone, of2, 0, oy0, w, oy1, hs, 0.5, 0.5);
      for (const h of hs) K.win(of2, h[0], h[1], h[2], h[3], { dep: 0.12, reveal: B.stone, frame: B.white, fw: 0.045, flatFrame: true, cols: i === 1 ? 2 : 1, rows: [h[1] + WH * 0.7], tint: TINT, blinds: 0.3 });
      for (const y of [FLY[1] - 0.25, FLY[2] - 0.25, oy1 - 0.3]) K.blk(B.stone, of2, -0.02, y, w + 0.02, y + 0.18, 0, 0.06); // string courses
      if (i === 1) for (let j = 0; j < 3; j++) { const s = 0.1 + j * (w - 0.45) / 2; K.blk(B.stone, of2, s, oy1 + 0.6, s + 0.25, oy1 + 1.05, -0.3, 0); }
    }
    for (const [k, y0, y1] of [[0.4, 3.0, 3.3], [0.7, 3.3, 3.55], [1, 3.55, oy0]]) K.prism(B.stone, poly(k), y0, y1, 0.5, 0.5, { bottom: true });
    K.prism(B.stone, poly(1), oy1, oy1 + 0.6, 0.5, 0.5);
    flatWin(g, c, 14.0, 2.6, 2.2, 3);
    rake(g, 0, L, 13, 19);
  };
  const tower = (f, c) => {
    const a = f.P(c, 0, 0.6), b = f.P(c, 0, -W / 2 - 0.5);
    K.bar([[b[0], b[2]], [a[0], a[2]]], 9, 13, 19, {
      ends: ['gable', 'gable'], gableBuf: 'brick', gov: 0, ov: 0.3, su: SB[0], sv: SB[1], farWall: 'farW', fsu: 1 / PITCH, fsv: 1 / 3.4,
      wallFn: (g, y0, y1, inf) => {
        if (inf.end === 1) return towerFront(g);
        if (inf.end === 0) return rake(g, 0, g.L, 13, 19);
        K.wall(B.stone, g, 0, 0, g.L, PL, [], 0.5, 0.5); K.wall(B.brick, g, 0, PL, g.L, 13, [], SB[0], SB[1]); K.blk(B.stone, g, 0, 12.65, g.L, 13, 0, 0.08);
      },
    });
  };
  const chimney = (x, z, a, y0 = RIDGE - 2) => {
    K.obox(B.brick, x, z, a, 0.85, 0.5, y0, RIDGE + 2.2); K.obox(B.stone, x, z, a, 0.97, 0.62, RIDGE + 2.2, RIDGE + 2.45);
    for (const u of [-0.38, 0.38]) K.cyl(B.dark, x + Math.cos(a) * u, z + Math.sin(a) * u, 0.13, RIDGE + 2.45, RIDGE + 2.95, 6, 0.11);
  };

  // ---------- the five halls ----------
  for (const [name, pts, tsd] of HALLS) {
    // concave (courtyard) side of the crescent
    const t1 = [pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]], M = [(pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2], Q = [(pts[0][0] + pts[3][0]) / 2, (pts[0][1] + pts[3][1]) / 2];
    const concave = Math.sign((Q[0] - M[0]) * -t1[1] + (Q[1] - M[1]) * t1[0]) || 1;
    const feats = (seg, side, L) => {
      if (seg === 1) return side === tsd ? [{ k: 'tower', c: L / 2 }] : [{ k: 'cross', c: L / 2 }];
      return side === concave ? [{ k: 'cross', c: 0.27 * L }, { k: 'gablet', c: 0.5 * L }, { k: 'cross', c: 0.74 * L }] : [{ k: 'gablet', c: 0.2 * L }, { k: 'cross', c: 0.5 * L }, { k: 'gablet', c: 0.8 * L }];
    };
    K.bar(pts, W, EAVE, RIDGE, {
      ends: ['gable', 'gable'], gableBuf: 'brick', farWall: 'farW', fsu: 1 / PITCH, fsv: 1 / 3.4, roof: 'roof', gov: 0, ov: 0.3, su: SB[0], sv: SB[1],
      wallFn: (f, y0, y1, inf) => {
        if (inf.end !== undefined) { // bar end gable: two windows per floor, 3-light gable window + attic light, coping
          const fk = faceKit(f); for (const y of FLY) for (const d of [-2.9, 2.9]) fk.win(f.L / 2 + d, y); fk.done(EAVE);
          K.blk(B.stone, f, -0.05, EAVE - 0.32, f.L + 0.05, EAVE, 0, 0.08); flatWin(f, f.L / 2, 11.3, 2.4, 2.0, 3); flatWin(f, f.L / 2, 14.2, 0.9, 1.0, 1); rake(f, 0, f.L, EAVE, RIDGE);
          return;
        }
        const L = f.L, fs = feats(inf.seg, inf.side, L), fk = faceKit(f);
        const n = Math.max(1, Math.floor((L - 2.4) / PITCH) + 1), st = L / 2 - ((n - 1) * PITCH) / 2, bays = Array.from({ length: n }, (_, i) => st + i * PITCH);
        for (const ft of fs) if (ft.k === 'gablet') ft.c = bays.reduce((p, q) => (Math.abs(q - ft.c) < Math.abs(p - ft.c) ? q : p), bays[0]);
        for (const c of bays) { if (fs.some((ft) => ft.k !== 'gablet' && Math.abs(c - ft.c) < (ft.k === 'tower' ? 5.6 : 3.4))) continue; for (const y of FLY) fk.win(c, y); }
        fk.done(EAVE);
        K.blk(B.stone, f, 0, EAVE - 0.32, L, EAVE, 0, 0.08); // stone eave course
        for (const ft of fs) (ft.k === 'cross' ? cross : ft.k === 'gablet' ? gablet : tower)(f, ft.c);
      },
    });
    // chimneys on the ridge at both bends and near both ends (photos)
    for (const [i, j, e] of [[0, 1, 1.4], [1, 2, 0], [2, 1, 0], [3, 2, 1.4]]) {
      const p = pts[i], q = pts[j], L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
      chimney(p[0] + d[0] * e, p[1] + d[1] * e, Math.atan2(d[1], d[0]));
    }
    void name;
  }

  // ---------- dining wing (GIS 25, with the taller hall 651 inside it) and Wood's flat-roofed link ----------
  const halls = ['22', '23', '24', '228', '229'].map(GIS);
  const inHall = (x, z) => halls.some((r) => K.inPoly(x, z, r));
  const D25 = GIS('25'), D651 = GIS('651'), DH = 5.5, HH = 7.5; // g: one tall storey; 651 rises 2 m higher
  for (const f of K.ringFaces(D25, 0.05)) {
    const mid = f.P(f.L / 2, 0, 1.2); if (inHall(mid[0], mid[2])) continue; // party walls with the halls
    const fk = faceKit(f);
    if (f.L > 3.2) { const n = Math.floor((f.L - 1.4) / 3.6), st = f.L / 2 - ((n - 1) * 3.6) / 2; for (let i = 0; i < n; i++) fk.win(st + i * 3.6, 1.3, 1.6, 3.0, 2); }
    fk.done(DH + 0.6); K.blk(B.stone, f, -0.02, DH + 0.45, f.L + 0.02, DH + 0.6, -0.05, 0.08);
    K.quad(F.farW, f, 0, 0, f.L, DH + 0.6, 0, 1 / PITCH, 1 / 3.4);
  }
  K.flatRoof(D25, DH, { ph: 0.6, t: 0.3, cop: 'stone' });
  for (const f of K.ringFaces(D651, 0.05)) {
    const mid = f.P(f.L / 2, 0, 1.2); if (inHall(mid[0], mid[2])) continue;
    K.wall(B.brick, f, 0, DH, f.L, HH + 0.6, [], SB[0], SB[1]); K.blk(B.stone, f, -0.02, HH + 0.45, f.L + 0.02, HH + 0.6, -0.05, 0.08);
    K.quad(F.farW, f, 0, DH, f.L, HH + 0.6, 0, 1 / PITCH, 1 / 3.4);
  }
  K.flatRoof(D651, HH, { ph: 0.6, t: 0.3, cop: 'stone' });
  for (const f of K.ringFaces(APPX, 0.05)) { const fk = faceKit(f); if (f.L > 5) { const n = Math.floor((f.L - 1.4) / 2.4); for (let i = 0; i < n; i++) fk.win(f.L / 2 + (i - (n - 1) / 2) * 2.4, 1.2, 1.4, 2.4, 2); } fk.done(4.5); K.quad(F.farW, f, 0, 0, f.L, 4.5, 0, 1 / PITCH, 1 / 3.4); }
  K.flatRoof(APPX, 4.5, { ph: 0.4, t: 0.25, cop: 'stone' });

  // ---------- site: paths, the circle planter with cannas and the bronze reading figure, lanterns, trees ----------
  const C = [-588, 108];
  K.paths(data, C, 120);
  const [cx, cz] = CIRCLE, RP = 5.6, NC = 28, ang = (i) => (i / NC) * Math.PI * 2, at = (r, a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  K.cyl(B.stone, cx, cz, RP, 0, 0.42, NC); // raised stone planter (photo)
  for (let i = 0; i < NC; i++) { const a0 = ang(i), a1 = ang(i + 1); qUp(B.stone, at(RP - 0.35, a0, 0.42), at(RP, a0, 0.42), at(RP, a1, 0.42), at(RP - 0.35, a1, 0.42)); }
  K.fillPoly(B.mulch, Array.from({ length: NC }, (_, i) => [cx + Math.cos(ang(i)) * (RP - 0.35), cz + Math.sin(ang(i)) * (RP - 0.35)]), 0.36, 0.5);
  K.cyl(B.stone, cx, cz, 1.15, 0.3, 0.8, 16); K.fillPoly(B.stone, Array.from({ length: 16 }, (_, i) => [cx + Math.cos((i / 16) * 6.283) * 1.15, cz + Math.sin((i / 16) * 6.283) * 1.15]), 0.8, 0.5);
  { // bronze figure seated on a rock, facing east, child in her lap, chin on hand (tour photo); local u = east, v = south
    const P3 = (u, v) => [cx + u, cz + v], ob = (u, v, a, hw, hd, y0, y1, b = B.bronze) => { const p = P3(u, v); K.obox(b, p[0], p[1], a, hw, hd, y0, y1); };
    ob(0, 0, 0, 0.55, 0.35, 0.8, 0.9); // bronze base slab
    ob(-0.15, 0, 0.3, 0.28, 0.24, 0.9, 1.22); // rock seat
    ob(0.15, -0.12, 0, 0.3, 0.09, 1.18, 1.32); ob(0.15, 0.12, 0, 0.3, 0.09, 1.18, 1.32); // thighs
    ob(0.43, -0.12, 0, 0.07, 0.08, 0.9, 1.25); ob(0.43, 0.12, 0, 0.07, 0.08, 0.9, 1.25); // shins
    { const p = P3(-0.12, 0); K.cyl(B.bronze, p[0], p[1], 0.2, 1.22, 1.72, 8, 0.15); K.cyl(B.bronze, p[0] + 0.06, p[1], 0.07, 1.72, 1.8, 6); K.cyl(B.bronze, p[0] + 0.08, p[1], 0.11, 1.8, 1.95, 8, 0.12); K.cyl(B.bronze, p[0] + 0.08, p[1], 0.12, 1.95, 2.06, 8, 0.05); }
    ob(0.1, -0.2, -0.6, 0.18, 0.05, 1.4, 1.48); ob(0.12, -0.08, 1.2, 0.05, 0.05, 1.48, 1.85); // arms: one across the lap, one up to the chin
    { const p = P3(0.2, 0.05); K.cyl(B.bronze, p[0], p[1], 0.12, 1.3, 1.55, 8, 0.1); K.cyl(B.bronze, p[0] + 0.02, p[1], 0.09, 1.55, 1.72, 8, 0.06); } // child
    ob(0.32, 0.12, 0.4, 0.12, 0.08, 1.33, 1.36); // open book
  }
  { // cannas: crossed alpha quads in two rings, taller at the back (photo)
    let s = 3; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 30; i++) {
      const r = 1.7 + R() * 3.4, a = R() * 6.283, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, h = 1.0 + R() * 0.6, w = h * 0.45, y0 = 0.36;
      const y1 = R() * 3.14; for (const yy of [y1, y1 + 1.57]) { const dx = Math.cos(yy) * w / 2, dz = Math.sin(yy) * w / 2; B.canna.q([x - dx, y0, z - dz], [x + dx, y0, z + dz], [x + dx, y0 + h, z + dz], [x - dx, y0 + h, z - dz], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    }
  }
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; K.lamp(cx + Math.cos(a) * 13, cz + Math.sin(a) * 13); }
  for (const [x, z] of [[-602, 92], [-602, 127], [-570, 96], [-570, 123]]) K.lamp(x, z);
  const lines = HALLS.map((h) => h[1]);
  const trees = data.trees.filter(([x, z]) => Math.hypot(x - C[0], z - C[1]) < 110 && !inHall(x, z) && !K.inPoly(x, z, D25) && Math.hypot(x - cx, z - cz) > 14 && !(x > -630 && x < -588 && z > 95 && z < 122) && !lines.some((l) => K.distPath(x, z, l) < W / 2 + 1.6));
  return K.finish({ solids: [...halls, D25], centre: C, trees, stats: {} });
}
