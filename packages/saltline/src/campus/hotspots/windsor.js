// Windsor Halls (1930s–1950s Collegiate-Gothic / Tudor residence complex): Wood, Warren, Shealy, Vawter, Duhme + Windsor Dining Court.
// v2 360° street-level upgrade:
//  - Dark charcoal/black leaded-glass casement frames inside buff Indiana limestone surrounds & mullions + parallaxGlassMaterial dorm rooms.
//  - Variegated dark grey-green Tudor slate roofs, stepped Dutch/Flemish Indiana limestone gable copings with kneelers & finials, tall chimneys.
//  - Per-hall ground-truth differentiation:
//      * Wood Hall (West): East entrance tower with flat-fronted rectangular 3-bay 2-storey limestone oriel + twin gable windows, facing Circle.
//      * Warren & Shealy Halls: Circle entrance towers + East end-gables on 2nd St carrying 2-storey corbelled canted limestone bay windows!
//      * Vawter Hall (North, 3rd St): canted 2-storey oriel + monumental 2-flight 10-step concrete stair with 3 black iron railings + 1-storey bay!
//      * Duhme Hall (South, 1st St): canted 2-storey crenellated oriel with 3 carved limestone quatrefoil spandrels + louvered gable vent + 1-storey bay!
//  - Steep Tudor cross-gabled slate roofs on Windsor Dining Court (fixing v1's flat box) + West MacArthur Dr loading dock canopy & apron.
//  - Upgraded Circle limestone planter overflowing with flowering cannas & border blooms, bronze seated reader on octagonal stone pedestal,
//    and pink-blossoming crabapple trees framing Wood Hall.
import { CanvasTexture, DoubleSide, SRGBColorSpace } from 'three';
import { std } from './lib/common.js';
import { farTex, kit, markPlaza, pbr, upN } from './lib/g5-farwest-kit.js';
import data from './data/windsor.json';

const W = 13.4, EAVE = 10.6, RIDGE = 16.9;
const FLY = [1.2, 4.6, 8.0], WH = 1.9, WW = 1.5, PITCH = 3.3, PL = 0.85;
const SB = [1 / 1.9, 1 / 0.95];

const HALLS = [
  ['vawter', [[-596, 38], [-574, 20], [-557, 20], [-535, 43]], -1],     // North tower facing 3rd St (-Z)
  ['warren', [[-593, 67], [-571, 90.5], [-558, 90.5], [-534, 66]], 1],  // South tower facing Circle (+Z); East end at pts[3]
  ['wood', [[-612, 76], [-634.8, 99.5], [-634.8, 116.5], [-614, 138]], -1], // East tower facing Circle (+X)
  ['shealy', [[-592, 151], [-571, 128.5], [-559, 128.5], [-535, 151]], -1], // North tower facing Circle (-Z); East end at pts[3]
  ['duhme', [[-593, 175], [-570, 198.5], [-558, 198.5], [-534, 175]], 1],   // South tower facing 1st St (+Z)
];
const CIRCLE = [-585.9, 109.4];
const APPX = [[-627.5, 133.6], [-633.3, 141.9], [-619.9, 155.2], [-614.3, 149.6], [-622, 141.5]];
const GIS = (k) => data.gis[k].ring;

function cannaTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 256 }), g = c.getContext('2d');
  let s = 11; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 12; i++) {
    const a = (i / 11 - 0.5) * 1.15 + (R() - 0.5) * 0.2, len = 125 + R() * 72;
    g.save(); g.translate(64, 256); g.rotate(a);
    g.fillStyle = ['#3f5e2c', '#4f6d36', '#354f26'][i % 3];
    g.beginPath(); g.ellipse(0, -len / 2, 10 + R() * 5, len / 2, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(180,205,135,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len); g.stroke();
    g.restore();
  }
  for (let i = 0; i < 4; i++) {
    const x = 24 + R() * 80, y = 14 + R() * 54;
    g.strokeStyle = '#487a2e'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(64 + (x - 64) * 0.35, 205); g.stroke();
    for (let j = 0; j < 4; j++) {
      g.fillStyle = ['#d62828', '#f77f00', '#fcbf49', '#e63946'][(i + j) % 4];
      g.beginPath(); g.ellipse(x + (R() - 0.5) * 14, y + (R() - 0.5) * 14, 5.5, 8.0, R() * 3, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function build(G, zone) {
  const K = kit('windsor', {
    brick: pbr('bricks097', { color: 0xe4aa96, ns: 0.92 }),
    roof: pbr('roofingtiles003', { color: 0x5d6562, rough: 0.78, ns: 0.78 }), // variegated dark grey-green Tudor slate (02, 03)
    leaded: std({ color: 0x222529, roughness: 0.45, metalness: 0.5 }),        // dark charcoal/black leaded casement frames!
    oakDoor: std({ color: 0x3b271a, roughness: 0.65 }),                       // heavy Tudor oak door leaf
    plaqueBrass: std({ color: 0x9c7b38, roughness: 0.36, metalness: 0.78 }),  // hall brass wall plaques
    farW: std({ map: farTex({ wall: '#894435', win: '#2a323a', frame: '#dfd5c2', bay: PITCH, storey: 3.4, ww: WW, wh: WH, sill: 1.2 }), roughness: 0.9 }),
    bronze: std({ color: 0x4e3a26, roughness: 0.36, metalness: 0.76 }),
    canna: std({ map: cannaTex(), alphaTest: 0.48, side: DoubleSide, roughness: 0.82 }),
    bloomP: std({ color: 0x8e3b82, roughness: 0.88 }), // purple border annuals (02)
    bloomY: std({ color: 0xe6b422, roughness: 0.88 }), // gold border annuals (01)
  }, { glassOpts: { color: 0x6f8494, room: [3.3, 3.4, 4.8], lit: 0.58, blinds: 0.48, fresnel: 1.15, seed: 71 } });
  const { B, F } = K;

  // ---------- Helpers ----------
  // Tudor casement windows: smooth Indiana limestone reveal, sill, lintel & central mullion; DARK leaded-glass sash frames (NOT white!)
  const faceKit = (f) => {
    const holes = [], items = [];
    const win = (c, y0, w = WW, h = WH, cols = 2) => {
      const s0 = c - w / 2, s1 = c + w / 2;
      holes.push([s0, y0, s1, y0 + h]);
      items.push(() => {
        K.win(f, s0, y0, s1, y0 + h, {
          dep: 0.16, reveal: B.stone, frame: B.leaded, fw: 0.042, fd: 0.035,
          cols, rows: [y0 + h * 0.68], flatFrame: true, frameMullions: false,
          sill: { buf: B.stone, h: 0.16, o: 0.07, ext: 0.10 },
          lintel: { buf: B.stone, h: 0.22, o: 0.035, ext: 0.10 },
        });
        // Smooth Indiana limestone jamb quoins + central stone mullions
        K.blk(B.stone, f, s0 - 0.12, y0, s0, y0 + h, -0.02, 0.03);
        K.blk(B.stone, f, s1, y0, s1 + 0.12, y0 + h, -0.02, 0.03);
        for (let i = 1; i < cols; i++) {
          const s = s0 + (w * i) / cols, P = f.P, m0 = s - 0.065, m1 = s + 0.065;
          K.quad(B.stone, f, m0, y0, m1, y0 + h, -0.01);
          B.stone.q(P(m0, y0, -0.16), P(m0, y0, -0.01), P(m0, y0 + h, -0.01), P(m0, y0 + h, -0.16), 1, 1);
          B.stone.q(P(m1, y0, -0.01), P(m1, y0, -0.16), P(m1, y0 + h, -0.16), P(m1, y0 + h, -0.01), 1, 1);
        }
      });
    };
    const done = (y1, s0 = 0, s1 = f.L) => {
      K.wall(B.stone, f, s0, 0, s1, PL, holes, 0.5, 0.5);
      K.wall(B.brick, f, s0, PL, s1, y1, holes, SB[0], SB[1]);
      K.blk(B.stone, f, s0, PL - 0.12, s1, PL + 0.02, 0, 0.055);
      for (const it of items) it();
    };
    return { holes, items, win, done };
  };

  // Gable-triangle window (dark leaded sash + Indiana limestone surround & mullions)
  const flatWin = (f, c, y0, w, h, cols, isLouver = false) => {
    const s0 = c - w / 2, s1 = c + w / 2, y1 = y0 + h, yt = y0 + h * 0.68;
    if (isLouver) {
      K.quad(B.leaded, f, s0, y0, s1, y1, 0.03);
    } else {
      for (let i = 0; i < cols; i++) K.pane(f, s0 + (w * i) / cols, y0, s0 + (w * (i + 1)) / cols, y1, 0.03);
      K.blk(B.leaded, f, s0, yt - 0.035, s1, yt + 0.035, 0.02, 0.055);
    }
    K.blk(B.stone, f, s0 - 0.18, y0 - 0.18, s1 + 0.18, y0, -0.02, 0.12);
    K.blk(B.stone, f, s0 - 0.18, y1, s1 + 0.18, y1 + 0.22, -0.02, 0.10);
    K.blk(B.stone, f, s0 - 0.15, y0, s0, y1, -0.02, 0.10);
    K.blk(B.stone, f, s1, y0, s1 + 0.15, y1, -0.02, 0.10);
    for (let i = 1; i < cols; i++) {
      const s = s0 + (w * i) / cols;
      K.blk(B.stone, f, s - 0.065, y0, s + 0.065, y1, -0.02, 0.10);
    }
  };

  const slab = (buf, f, sa, ya, sb, yb, h, o0, o1) => {
    const P = f.P;
    buf.q(P(sa, ya, o1), P(sb, yb, o1), P(sb, yb + h, o1), P(sa, ya + h, o1), 1, 1);
    buf.q(P(sa, ya + h, o1), P(sb, yb + h, o1), P(sb, yb + h, o0), P(sa, ya + h, o0), 1, 1);
    buf.q(P(sa, ya, o0), P(sb, yb, o0), P(sb, yb, o1), P(sa, ya, o1), 1, 1);
  };

  // Indiana limestone gable coping with optional stepped Dutch/Flemish blocks, kneelers & pointed finial (02, 04, 05)
  const rake = (f, s0, s1, eave, ridge, o = 0, stepped = true) => {
    const m = (s0 + s1) / 2, k = (ridge - eave) / (m - s0), ex = 0.15, h = 0.34;
    slab(B.stone, f, s0 - ex, eave - ex * k, m, ridge, h, o - 0.05, o + 0.13);
    slab(B.stone, f, m, ridge, s1 + ex, eave - ex * k, h, o - 0.05, o + 0.13);
    if (stepped) {
      // Stepped Flemish limestone gable blocks & intermediate finial scroll (02, 05)!
      const nSteps = 5;
      for (let i = 1; i < nSteps; i++) {
        const t = i / nSteps, sw = (m - s0) * (1 - t), sy = eave + (ridge - eave) * t;
        K.blk(B.stone, f, m - sw - 0.18, sy, m - sw + 0.25, sy + 0.52, o - 0.05, o + 0.16);
        K.blk(B.stone, f, m + sw - 0.25, sy, m + sw + 0.18, sy + 0.52, o - 0.05, o + 0.16);
      }
    }
    K.blk(B.stone, f, s0 - 0.32, eave - 0.55, s0 + 0.48, eave + 0.14, o - 0.05, o + 0.20);
    K.blk(B.stone, f, s1 - 0.48, eave - 0.55, s1 + 0.32, eave + 0.14, o - 0.05, o + 0.20);
    const p = f.P(m, 0, o + 0.04);
    K.cyl(B.stone, p[0], p[2], 0.18, ridge + h - 0.05, ridge + h + 0.28, 4);
    K.cyl(B.stone, p[0], p[2], 0.13, ridge + h + 0.28, ridge + h + 1.10, 4, 0.02);
  };

  const triS = (buf, f, a, b, c, o) => {
    const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const [p, q] = cr >= 0 ? [b, c] : [c, b];
    buf.tri(f.P(a[0], a[1], o), f.P(p[0], p[1], o), f.P(q[0], q[1], o), [a[0] * 0.5, a[1] * 0.5], [p[0] * 0.5, p[1] * 0.5], [q[0] * 0.5, q[1] * 0.5]);
  };
  const qUp = (buf, a, b, c, d) => (upN(a, b, c) < 0 ? buf.q(d, c, b, a, 1, 1) : buf.q(a, b, c, d, 1, 1));

  // Reusable 2-storey corbelled Indiana limestone oriel bay window (canted or rectangular, with optional carved quatrefoils / crenellations)
  const buildOriel = (g, c, { rect = false, quatrefoils = false, crenellated = true, oy0 = 3.85, oy1 = 11.95, width = 3.1, depth = 1.35 } = {}) => {
    const P2 = (s, o) => { const p = g.P(s, 0, o); return [p[0], p[2]]; };
    const ob = width / 2, of = rect ? ob : width * 0.28;
    const poly = (k) => [P2(c - ob + (1 - k) * 0.45, 0), P2(c - of, depth * k), P2(c + of, depth * k), P2(c + ob - (1 - k) * 0.45, 0)];
    const O = P2(c, 0.25), pts = poly(1);
    for (let i = 0; i < 3; i++) {
      const a = pts[i], b = pts[i + 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const of2 = K.face(a, b, [mid[0] - O[0], mid[1] - O[1]]), w = of2.L, m = 0.20;
      const cols = i === 1 ? (rect ? 3 : 2) : 1;
      const hs = [[m, FLY[1], w - m, FLY[1] + WH], [m, FLY[2], w - m, FLY[2] + WH]];
      K.wall(B.stone, of2, 0, oy0, w, oy1, hs, 0.5, 0.5);
      for (const h of hs) {
        K.win(of2, h[0], h[1], h[2], h[3], {
          dep: 0.12, reveal: B.stone, frame: B.leaded, fw: 0.042, flatFrame: true, cols, rows: [h[1] + WH * 0.68],
        });
        for (let cl = 1; cl < cols; cl++) {
          const ms = h[0] + ((h[2] - h[0]) * cl) / cols;
          K.blk(B.stone, of2, ms - 0.055, h[1], ms + 0.055, h[3], -0.10, 0.01);
        }
      }
      for (const y of [FLY[1] - 0.24, FLY[2] - 0.24, oy1 - 0.28]) K.blk(B.stone, of2, -0.03, y, w + 0.03, y + 0.16, 0, 0.06);
      // Carved stone quatrefoil spandrel reliefs on Duhme (07-duhme-south-1st-st.jpg) & subtle recessed shields on others
      if (i === 1 && quatrefoils) {
        for (let q = 0; q < 3; q++) {
          const qs = m + 0.12 + q * ((w - 2 * m - 0.24) / 2);
          K.blk(B.stone, of2, qs - 0.18, FLY[1] + WH + 0.22, qs + 0.18, FLY[2] - 0.32, 0.0, 0.075);
          K.blk(B.dark, of2, qs - 0.09, FLY[1] + WH + 0.34, qs + 0.09, FLY[2] - 0.44, 0.075, 0.085);
        }
      }
      if (i === 1 && crenellated) {
        for (let j = 0; j < 3; j++) {
          const s = 0.08 + j * (w - 0.42) / 2;
          K.blk(B.stone, of2, s, oy1 + 0.55, s + 0.26, oy1 + 0.98, -0.28, 0.02);
        }
      }
    }
    // Moulded stepped limestone corbel brackets beneath the oriel (02, 04, 05, 07)
    for (const [k, y0, y1] of [[0.38, 3.05, 3.30], [0.68, 3.30, 3.58], [1.0, 3.58, oy0]]) {
      K.prism(B.stone, poly(k), y0, y1, 0.5, 0.5, { bottom: true });
    }
    K.prism(B.stone, poly(1), oy1, oy1 + 0.55, 0.5, 0.5);
  };

  // 1-storey canted limestone/brick bay window on Vawter North right flank (05) & Duhme South left flank (07)
  const buildOneStoreyBay = (f, c) => {
    const P2 = (s, o) => { const p = f.P(s, 0, o); return [p[0], p[2]]; };
    const pts = [P2(c - 1.35, 0), P2(c - 0.85, 1.05), P2(c + 0.85, 1.05), P2(c + 1.35, 0)];
    const O = P2(c, 0.2);
    for (let i = 0; i < 3; i++) {
      const a = pts[i], b = pts[i + 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const bf = K.face(a, b, [mid[0] - O[0], mid[1] - O[1]]), w = bf.L;
      K.wall(B.stone, bf, 0, 0, w, PL, [], 0.5, 0.5);
      K.wall(B.brick, bf, 0, PL, w, 3.85, [[0.18, 1.15, w - 0.18, 3.15]], SB[0], SB[1]);
      K.win(bf, 0.18, 1.15, w - 0.18, 3.15, {
        dep: 0.12, reveal: B.stone, frame: B.leaded, fw: 0.04, flatFrame: true, cols: i === 1 ? 2 : 1, rows: [2.5],
        sill: { buf: B.stone, h: 0.14, o: 0.06 }, lintel: { buf: B.stone, h: 0.2, o: 0.04 },
      });
    }
    K.prism(B.stone, pts, 3.85, 4.18, 0.5, 0.5);
  };

  const cross = (f, c) => {
    const D = 0.4, CR = 15.0, a = f.P(c, 0, D), b = f.P(c, 0, -6), m = f.P(c, 0, 0);
    K.bar([[a[0], a[2]], [b[0], b[2]]], 6.4, EAVE, CR, {
      ends: ['gable', 'none'], gableBuf: 'brick', gov: 0, ov: 0.3, su: SB[0], sv: SB[1],
      wallFn: (g, y0, y1, inf) => {
        if (inf.end === 0) {
          const fk = faceKit(g); for (const y of FLY) fk.win(g.L / 2, y, 2.6, WH, 3); fk.done(EAVE);
          K.blk(B.stone, g, -0.05, EAVE - 0.32, g.L + 0.05, EAVE, 0, 0.08);
          flatWin(g, g.L / 2, 11.3, 1.6, 1.7, 2);
          rake(g, 0, g.L, EAVE, CR, 0, true);
          return;
        }
        if (inf.side === undefined) return;
        const sa = g.at(a[0], a[2]), sm = g.at(m[0], m[2]), s0 = Math.min(sa, sm), s1 = Math.max(sa, sm);
        K.wall(B.stone, g, s0, 0, s1, PL, [], 0.5, 0.5); K.wall(B.brick, g, s0, PL, s1, EAVE, [], SB[0], SB[1]);
      },
    });
  };

  const gablet = (f, c) => {
    const a = f.P(c, 0, 0), b = f.P(c, 0, -4);
    K.bar([[a[0], a[2]], [b[0], b[2]]], 3.2, 12.4, 13.6, {
      ends: ['gable', 'none'], gableBuf: 'stone', gov: 0.15, ov: 0.2,
      wallFn: (g, y0, y1, inf) => {
        if (inf.end === 0) {
          K.wall(B.stone, g, 0, EAVE - 0.3, g.L, 12.4, [[0.75, 10.9, 2.45, 12.1]], 0.5, 0.5);
          K.win(g, 0.75, 10.9, 2.45, 12.1, { dep: 0.12, reveal: B.stone, frame: B.leaded, fw: 0.042, flatFrame: true, cols: 2 });
        } else if (inf.side !== undefined) K.wall(B.stone, g, 0, EAVE - 0.3, g.L, 12.4, [], 0.5, 0.5);
      },
    });
  };

  // Per-Hall Differentiated Tudor Entrance Tower Front (Wood, Vawter, Duhme, Warren, Shealy)
  const towerFront = (g, hallName) => {
    const fk = faceKit(g), L = g.L, c = L / 2;
    for (const y of FLY) { fk.win(1.55, y, 1.35, WH, 2); fk.win(L - 1.55, y, 1.35, WH, 2); }
    fk.win(1.65, 11.0, 0.95, 1.1, 1); fk.win(L - 1.65, 11.0, 0.95, 1.1, 1);
    const d0 = c - 0.82, d1 = c + 0.82, dt = 2.85;
    fk.holes.push([d0, 0, d1, dt]);
    fk.done(13);
    K.blk(B.stone, g, -0.05, 12.65, L + 0.05, 13, 0, 0.08);

    // Carved Indiana limestone Tudor four-centered arch doorway + heavy dark oak door + brass hall plaque + Tudor lantern
    K.win(g, d0, 0, d1, dt, { dep: 0.32, reveal: B.stone, fw: 0 });
    K.quad(B.oakDoor, g, d0, 0, d1, dt - 0.72, -0.28);
    const cy = dt - 0.72, r = 0.82, N = 6;
    for (const sd of [-1, 1]) {
      const corner = [c + sd * r, dt];
      for (let i = 0; i < N; i++) {
        const t0 = (i / N) * (Math.PI / 2), t1 = ((i + 1) / N) * (Math.PI / 2);
        triS(B.stone, g, corner, [c + sd * r * Math.sin(t0), cy + r * Math.cos(t0)], [c + sd * r * Math.sin(t1), cy + r * Math.cos(t1)], -0.26);
      }
    }
    for (let i = 0; i < N; i++) {
      const t0 = (i / N) * Math.PI, t1 = ((i + 1) / N) * Math.PI;
      triS(B.oakDoor, g, [c, cy], [c + r * Math.cos(t0), cy + r * Math.sin(t0)], [c + r * Math.cos(t1), cy + r * Math.sin(t1)], -0.28);
    }
    K.blk(B.stone, g, d0 - 0.36, 0, d0, dt + 0.35, 0, 0.14);
    K.blk(B.stone, g, d1, 0, d1 + 0.36, dt + 0.35, 0, 0.14);
    K.blk(B.stone, g, d0 - 0.46, dt + 0.35, d1 + 0.46, dt + 0.58, 0, 0.22);
    // Brass hall-name plaque + black Tudor wall lantern beside the arch (04, 05, 07)
    K.blk(B.plaqueBrass, g, d0 - 0.95, 1.45, d0 - 0.52, 1.78, 0, 0.04);
    K.blk(B.iron, g, d1 + 0.55, 2.05, d1 + 0.78, 2.55, 0.05, 0.28);
    K.blk(B.lampglass, g, d1 + 0.58, 2.12, d1 + 0.75, 2.44, 0.08, 0.25);

    // Per-Hall Staircase Geometry:
    if (hallName === 'vawter') {
      // Vawter North on 3rd St (05-vawter-north-3rd-st.jpg):
      // Monumental 2-flight, 10-step wide concrete stair (~5.8m wide) with intermediate landing, stepped limestone cheek blocks & 3 black iron railings!
      const sw = 2.9;
      // Upper 4 steps + landing
      K.blk(B.conc, g, c - sw, 0, c + sw, 0.68, 0, 2.8);
      for (let k = 0; k < 4; k++) {
        K.blk(B.conc, g, c - 2.1, 0.68 + k * 0.14, c + 2.1, 0.68 + (k + 1) * 0.14, 0, 1.4 - k * 0.32);
      }
      K.blk(B.stone, g, c - 2.6, 0, c - 2.1, 1.35, 0, 1.65);
      K.blk(B.stone, g, c + 2.1, 0, c + 2.6, 1.35, 0, 1.65);
      // Lower 6 wide concrete steps (o = 2.8..5.2m) + outer limestone cheek blocks + 3 black iron railings (left, center, right)!
      for (let k = 0; k < 6; k++) {
        K.blk(B.conc, g, c - sw, 0, c + sw, 0.68 - k * 0.11, 2.8, 3.18 + k * 0.38);
      }
      K.blk(B.stone, g, c - sw - 0.45, 0, c - sw, 0.82, 2.6, 5.25);
      K.blk(B.stone, g, c + sw, 0, c + sw + 0.45, 0.82, 2.6, 5.25);
      for (const rs of [c - sw + 0.08, c, c + sw - 0.08]) {
        // Sloped top rail + vertical balusters
        for (let b = 0; b < 6; b++) {
          const od = 2.85 + b * 0.42, by = 0.68 - b * 0.105;
          const p = g.P(rs, 0, od);
          K.cyl(B.iron, p[0], p[2], 0.02, by, by + 0.88, 4);
        }
        K.blk(B.iron, g, rs - 0.022, 0.92, rs + 0.022, 1.56, 2.8, 5.2);
      }
    } else {
      // Wood, Duhme, Warren, Shealy: 4 wide stone steps + low stone cheek blocks + black wrought-iron railings (04, 07)
      for (let k = 0; k < 4; k++) {
        K.blk(B.stone, g, c - 2.0, k * 0.14, c + 2.0, (k + 1) * 0.14, 0, 2.1 - 0.42 * k);
      }
      K.blk(B.stone, g, c - 2.35, 0, c - 2.0, 0.72, 0, 2.15);
      K.blk(B.stone, g, c + 2.0, 0, c + 2.35, 0.72, 0, 2.15);
      const railXs = hallName === 'duhme' ? [c - 1.92, c, c + 1.92] : [c - 1.92, c + 1.92];
      for (const rs of railXs) {
        K.blk(B.iron, g, rs - 0.02, 0.55, rs + 0.02, 1.25, 0.25, 2.05);
      }
    }

    // Per-Hall 2-Storey Limestone Oriel & Gable Fenestration (02, 04, 05, 07):
    if (hallName === 'wood') {
      // Wood Hall (02, 04): flat-fronted rectangular 3-bay 2-storey limestone oriel + twin stone-mullioned gable windows + limestone collar band!
      buildOriel(g, c, { rect: true, quatrefoils: false, crenellated: true, width: 3.4, depth: 1.25 });
      flatWin(g, c - 1.05, 13.6, 1.25, 1.65, 2);
      flatWin(g, c + 1.05, 13.6, 1.25, 1.65, 2);
      K.blk(B.stone, g, 1.6, 16.0, L - 1.6, 16.28, -0.02, 0.08); // limestone collar band in Wood's gable (02, 04)
      rake(g, 0, L, 13, 19, 0, false);
    } else if (hallName === 'duhme') {
      // Duhme Hall (07-duhme-south-1st-st.jpg): canted 2-storey crenellated oriel with 3 carved quatrefoil spandrels + dark louvered attic vent!
      buildOriel(g, c, { rect: false, quatrefoils: true, crenellated: true, width: 3.1, depth: 1.38 });
      flatWin(g, c, 13.8, 1.45, 1.85, 1, true); // dark louvered gable vent (07)
      rake(g, 0, L, 13, 19, 0, false);
    } else {
      // Vawter, Warren, Shealy: canted 2-storey limestone oriel + 3-light Tudor gable window + stepped Flemish gable coping (05)!
      buildOriel(g, c, { rect: false, quatrefoils: false, crenellated: false, width: 3.1, depth: 1.35 });
      flatWin(g, c, 13.8, 2.5, 2.0, 3);
      rake(g, 0, L, 13, 19, 0, true);
    }
  };

  const tower = (f, c, hallName) => {
    const a = f.P(c, 0, 0.65), b = f.P(c, 0, -W / 2 - 0.5);
    K.bar([[b[0], b[2]], [a[0], a[2]]], 9.2, 13, 19, {
      ends: ['gable', 'gable'], gableBuf: 'brick', gov: 0, ov: 0.3, su: SB[0], sv: SB[1], farWall: 'farW', fsu: 1 / PITCH, fsv: 1 / 3.4,
      wallFn: (g, y0, y1, inf) => {
        if (inf.end === 1) return towerFront(g, hallName);
        if (inf.end === 0) return rake(g, 0, g.L, 13, 19, 0, true);
        K.wall(B.stone, g, 0, 0, g.L, PL, [], 0.5, 0.5);
        K.wall(B.brick, g, 0, PL, g.L, 13, [], SB[0], SB[1]);
        K.blk(B.stone, g, 0, 12.65, g.L, 13, 0, 0.08);
      },
    });
  };

  const chimney = (x, z, a, y0 = RIDGE - 2.2) => {
    K.obox(B.brick, x, z, a, 0.90, 0.52, y0, RIDGE + 2.65);
    K.obox(B.stone, x, z, a, 1.04, 0.65, RIDGE + 2.65, RIDGE + 2.95);
    for (const u of [-0.40, 0.40]) K.cyl(B.dark, x + Math.cos(a) * u, z + Math.sin(a) * u, 0.14, RIDGE + 2.95, RIDGE + 3.45, 6, 0.11);
  };

  // ---------- Build the 5 Crescent Halls ----------
  for (const [name, pts, tsd] of HALLS) {
    const t1 = [pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]];
    const M = [(pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2];
    const Q = [(pts[0][0] + pts[3][0]) / 2, (pts[0][1] + pts[3][1]) / 2];
    const concave = Math.sign((Q[0] - M[0]) * -t1[1] + (Q[1] - M[1]) * t1[0]) || 1;
    const feats = (seg, side, L) => {
      if (seg === 1) return side === tsd ? [{ k: 'tower', c: L / 2 }] : [{ k: 'cross', c: L / 2 }];
      return side === concave
        ? [{ k: 'cross', c: 0.27 * L }, { k: 'gablet', c: 0.5 * L }, { k: 'cross', c: 0.74 * L }]
        : [{ k: 'gablet', c: 0.2 * L }, { k: 'cross', c: 0.5 * L }, { k: 'gablet', c: 0.8 * L }];
    };
    K.bar(pts, W, EAVE, RIDGE, {
      ends: ['gable', 'gable'], gableBuf: 'brick', farWall: 'farW', fsu: 1 / PITCH, fsv: 1 / 3.4,
      roof: 'roof', gov: 0, ov: 0.3, su: SB[0], sv: SB[1],
      wallFn: (f, y0, y1, inf) => {
        if (inf.end !== undefined) {
          // Bar end gable: CRUCIAL v2 upgrade (02-housing-hero-windsor.jpg):
          // East end-gables (inf.end === 1, facing East on 2nd St) of Warren Hall AND Shealy Hall carry
          // 2-storey corbelled canted Indiana limestone bay windows (oriels) + stepped Flemish gable copings!
          const hasEastOriel = inf.end === 1 && (name === 'warren' || name === 'shealy');
          const fk = faceKit(f);
          if (hasEastOriel) {
            fk.win(f.L / 2 - 3.6, FLY[0], 1.1, WH, 1); fk.win(f.L / 2 + 3.6, FLY[0], 1.1, WH, 1);
            fk.win(f.L / 2, FLY[0], 2.2, WH, 2);
            for (const y of [FLY[1], FLY[2]]) { fk.win(f.L / 2 - 3.6, y, 1.1, WH, 1); fk.win(f.L / 2 + 3.6, y, 1.1, WH, 1); }
          } else {
            for (const y of FLY) for (const d of [-2.9, 2.9]) fk.win(f.L / 2 + d, y);
          }
          fk.done(EAVE);
          K.blk(B.stone, f, -0.05, EAVE - 0.32, f.L + 0.05, EAVE, 0, 0.08);
          if (hasEastOriel) {
            buildOriel(f, f.L / 2, { rect: false, quatrefoils: true, crenellated: false, oy0: 3.85, oy1: 11.75, width: 3.0, depth: 1.25 });
            flatWin(f, f.L / 2, 12.3, 2.1, 1.85, 2);
          } else {
            flatWin(f, f.L / 2, 11.3, 2.4, 2.0, 3);
            flatWin(f, f.L / 2, 14.2, 0.9, 1.0, 1);
          }
          rake(f, 0, f.L, EAVE, RIDGE, 0, true);
          return;
        }
        const L = f.L, fs = feats(inf.seg, inf.side, L), fk = faceKit(f);
        const n = Math.max(1, Math.floor((L - 2.4) / PITCH) + 1), st = L / 2 - ((n - 1) * PITCH) / 2;
        const bays = Array.from({ length: n }, (_, i) => st + i * PITCH);
        for (const ft of fs) if (ft.k === 'gablet') ft.c = bays.reduce((p, q) => (Math.abs(q - ft.c) < Math.abs(p - ft.c) ? q : p), bays[0]);
        for (const c of bays) {
          if (fs.some((ft) => ft.k !== 'gablet' && Math.abs(c - ft.c) < (ft.k === 'tower' ? 5.6 : 3.4))) continue;
          for (const y of FLY) fk.win(c, y);
        }
        fk.done(EAVE);
        K.blk(B.stone, f, 0, EAVE - 0.32, L, EAVE, 0, 0.08);
        for (const ft of fs) {
          if (ft.k === 'cross') cross(f, ft.c);
          else if (ft.k === 'gablet') gablet(f, ft.c);
          else tower(f, ft.c, name);
        }
        // 1-storey canted bay windows on Vawter North NW flank (05 right) and Duhme South SW flank (07 left)
        if (name === 'vawter' && inf.seg === 0 && inf.side === -1) buildOneStoreyBay(f, L * 0.65);
        if (name === 'duhme' && inf.seg === 0 && inf.side === 1) buildOneStoreyBay(f, L * 0.65);
      },
    });
    for (const [i, j, e] of [[0, 1, 1.4], [1, 2, 0], [2, 1, 0], [3, 2, 1.4]]) {
      const p = pts[i], q = pts[j], L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
      chimney(p[0] + d[0] * e, p[1] + d[1] * e, Math.atan2(d[1], d[0]));
    }
  }

  // ---------- Windsor Dining Court (GIS #25 / #651, 08-west-macarthur-wood-rear-dining.jpg) ----------
  // Replaces v1's flat box with:
  //  1) 1-storey stone-coped Tudor brick courtyard link toward the Circle + student entrance
  //  2) Steep Tudor grey-slate cross-gabled dining hall roofs (E-W main ridge + N-S cross gables with stepped limestone copings!)
  //  3) West MacArthur Dr recessed flat-canopied truck loading dock & service apron (08)!
  const halls = ['22', '23', '24', '228', '229'].map(GIS);
  const inHall = (x, z) => halls.some((r) => K.inPoly(x, z, r));
  const D25 = GIS('25'), DH = 5.4;
  for (const f of K.ringFaces(D25, 0.05)) {
    const mid = f.P(f.L / 2, 0, 1.2);
    if (inHall(mid[0], mid[2])) continue;
    const isWestDock = f.n[0] < -0.7 && mid[0] < -609.5 && f.L > 7;
    const fk = faceKit(f);
    if (isWestDock) {
      // West truck loading dock bay & flat projecting canopy (08)!
      const d0 = 1.2, d1 = f.L - 1.2;
      fk.holes.push([d0, 0.05, d1, 3.85]);
      fk.done(DH + 0.5);
      K.blk(B.precast, f, d0, 0.02, d1, 0.95, -1.5, 0.45);
      K.blk(B.dark, f, d0, 0.95, d1, 3.85, -1.5, -1.35);
      K.blk(B.coping, f, d0 + 0.6, 0.95, d1 - 0.6, 3.55, -1.35, -1.25);
      K.blk(B.stone, f, -0.4, 3.85, f.L + 0.4, 4.25, -1.5, 2.2); // flat loading dock canopy (08)
    } else {
      if (f.L > 3.2) {
        const n = Math.floor((f.L - 1.4) / 3.6), st = f.L / 2 - ((n - 1) * 3.6) / 2;
        for (let i = 0; i < n; i++) fk.win(st + i * 3.6, 1.25, 1.65, 3.0, 2);
      }
      fk.done(DH + 0.5);
    }
    K.blk(B.stone, f, -0.02, DH + 0.32, f.L + 0.02, DH + 0.5, -0.05, 0.08);
    K.quad(F.farW, f, 0, 0, f.L, DH + 0.5, 0, 1 / PITCH, 1 / 3.4);
  }
  K.flatRoof(D25, DH, { ph: 0.5, t: 0.3, cop: 'stone' });

  // Steep Tudor Cross-Gabled Slate Dining Hall Volumes rising above D25 (08-west-macarthur-wood-rear-dining.jpg)!
  {
    const dEave = 6.2, dRidge = 12.6;
    // Main E-W Tudor Dining Hall slate gable bar
    const mainDine = K.bar([[-611.2, 56.5], [-585.5, 56.5]], 13.2, dEave, dRidge, {
      ends: ['gable', 'gable'], gableBuf: 'brick', roof: 'roof', gov: 0, ov: 0.35, su: SB[0], sv: SB[1],
      farWall: 'farW', fsu: 1 / PITCH, fsv: 1 / 3.4,
      wallFn: (g, y0, y1, inf) => {
        K.wall(B.brick, g, 0, DH, g.L, dEave, [], SB[0], SB[1]);
        K.blk(B.stone, g, -0.05, dEave - 0.28, g.L + 0.05, dEave, 0, 0.08);
        if (inf.end !== undefined) {
          flatWin(g, g.L / 2, 7.2, 2.4, 2.2, 3);
          rake(g, 0, g.L, dEave, dRidge, 0, true);
        }
      },
    });
    void mainDine;
    // Intersecting N-S Tudor Cross-Gable Wing (giving the multi-gable silhouette seen from MacArthur Dr in 08!)
    K.bar([[-598.8, 41.5], [-598.8, 71.5]], 11.4, dEave, 12.1, {
      ends: ['gable', 'gable'], gableBuf: 'brick', roof: 'roof', gov: 0, ov: 0.35, su: SB[0], sv: SB[1],
      farWall: 'farW', fsu: 1 / PITCH, fsv: 1 / 3.4,
      wallFn: (g, y0, y1, inf) => {
        K.wall(B.brick, g, 0, DH, g.L, dEave, [], SB[0], SB[1]);
        K.blk(B.stone, g, -0.05, dEave - 0.28, g.L + 0.05, dEave, 0, 0.08);
        if (inf.end !== undefined) {
          flatWin(g, g.L / 2, 7.1, 2.1, 2.0, 2);
          rake(g, 0, g.L, dEave, 12.1, 0, true);
        }
      },
    });
    chimney(-603.5, 56.5, 0, dRidge - 1.8);
  }

  for (const f of K.ringFaces(APPX, 0.05)) {
    const fk = faceKit(f);
    if (f.L > 5) {
      const n = Math.floor((f.L - 1.4) / 2.4);
      for (let i = 0; i < n; i++) fk.win(f.L / 2 + (i - (n - 1) / 2) * 2.4, 1.2, 1.4, 2.4, 2);
    }
    fk.done(4.5);
    K.quad(F.farW, f, 0, 0, f.L, 4.5, 0, 1 / PITCH, 1 / 3.4);
  }
  K.flatRoof(APPX, 4.5, { ph: 0.4, t: 0.25, cop: 'stone' });

  // ---------- Site: Windsor Circle Planter, Cannas, Bronze Seated Reader, Sidewalks & Flowering Crabapples ----------
  const C = [-588, 108];
  const [cx, cz] = CIRCLE, RP = 5.6, NC = 24, ang = (i) => (i / NC) * Math.PI * 2;
  const at = (r, a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];

  // Mark Windsor Circle roadway & sidewalks as plaza/road so zero grass blades clip through the circle curb!
  markPlaza(zone, 'windsor-circle-road', Array.from({ length: 24 }, (_, i) => [cx + Math.cos(ang(i)) * 15.5, cz + Math.sin(ang(i)) * 15.5]), 'road');
  markPlaza(zone, 'windsor-2nd-approach', [[-586, 95], [-524, 95], [-524, 124], [-586, 124]], 'road');
  markPlaza(zone, 'windsor-vawter-walk', [[-574, 4], [-557, 4], [-557, 21], [-574, 21]]);
  markPlaza(zone, 'windsor-duhme-walk', [[-574, 198], [-555, 198], [-555, 214], [-574, 214]]);
  const clearPolys = [
    [[-604, 91], [-524, 91], [-524, 128], [-604, 128]],
    [[-574, 6], [-557, 6], [-557, 21], [-574, 21]],
    [[-574, 198], [-555, 198], [-555, 214], [-574, 214]],
  ];

  K.paths(data, C, 125);
  // Clean asphalt Windsor Circle loop + concrete perimeter sidewalks + 2nd St sidewalks (02)
  K.fillPoly(B.asph, Array.from({ length: 28 }, (_, i) => [cx + Math.cos((i / 28) * 6.283) * 13.8, cz + Math.sin((i / 28) * 6.283) * 13.8]), 0.044, 0.35);
  K.ribbon(B.conc, [[-572, 96.5], [-524, 96.5]], 2.6, 0.052, 0.35);
  K.ribbon(B.conc, [[-572, 122.2], [-524, 122.2]], 2.6, 0.052, 0.35);
  // Vawter North & Duhme South concrete entry aprons + West Dining loading dock apron (05, 07, 08)
  K.fillPoly(B.conc, [[-570.5, 8.5], [-560.5, 8.5], [-560.5, 19.5], [-570.5, 19.5]], 0.052, 0.35);
  K.fillPoly(B.conc, [[-569.0, 199.0], [-559.0, 199.0], [-555.0, 209.5], [-571.0, 209.5]], 0.052, 0.35);
  K.fillPoly(B.asph, [[-628, 46], [-610.2, 46], [-610.2, 63], [-628, 63]], 0.045, 0.32);

  // Raised Indiana limestone Circle planter with overhanging bullnose coping (01, 04)
  K.cyl(B.stone, cx, cz, RP, 0, 0.40, NC);
  K.cyl(B.stone, cx, cz, RP + 0.10, 0.40, 0.50, NC);
  for (let i = 0; i < NC; i++) {
    const a0 = ang(i), a1 = ang(i + 1);
    qUp(B.stone, at(RP - 0.38, a0, 0.50), at(RP + 0.10, a0, 0.50), at(RP + 0.10, a1, 0.50), at(RP - 0.38, a1, 0.50));
  }
  K.fillPoly(B.mulch, Array.from({ length: NC }, (_, i) => [cx + Math.cos(ang(i)) * (RP - 0.35), cz + Math.sin(ang(i)) * (RP - 0.35)]), 0.42, 0.5);

  // Stepped octagonal Indiana limestone center pedestal + life-size bronze woman seated reading (01, 04)
  K.cyl(B.stone, cx, cz, 1.38, 0.38, 0.58, 8);
  K.cyl(B.stone, cx, cz, 1.12, 0.58, 0.92, 8);
  K.fillPoly(B.stone, Array.from({ length: 8 }, (_, i) => [cx + Math.cos((i / 8) * 6.283) * 1.18, cz + Math.sin((i / 8) * 6.283) * 1.18]), 0.92, 0.5);
  {
    const P3 = (u, v) => [cx + u, cz + v];
    const ob = (u, v, a, hw, hd, y0, y1, b = B.bronze) => { const p = P3(u, v); K.obox(b, p[0], p[1], a, hw, hd, y0, y1); };
    ob(0, 0, 0, 0.62, 0.42, 0.92, 1.02);        // bronze plinth
    ob(-0.18, 0, 0.25, 0.32, 0.28, 1.02, 1.40); // sculpted stone/bronze seat
    // Draped skirt & seated legs facing East (+u)
    ob(0.16, 0, 0, 0.32, 0.24, 1.04, 1.46);
    ob(0.42, -0.10, 0.08, 0.08, 0.09, 1.02, 1.42);
    ob(0.42, 0.10, -0.08, 0.08, 0.09, 1.02, 1.42);
    // Torso, shoulders, bowed head & hair bun reading open book in lap
    {
      const p = P3(-0.08, 0);
      K.cyl(B.bronze, p[0], p[1], 0.21, 1.40, 1.92, 10, 0.17);
      K.cyl(B.bronze, p[0] + 0.08, p[1], 0.075, 1.92, 2.02, 8);
      K.cyl(B.bronze, p[0] + 0.12, p[1], 0.125, 2.00, 2.22, 10, 0.10);
      K.cyl(B.bronze, p[0] + 0.02, p[1], 0.07, 2.12, 2.24, 8); // hair bun
    }
    ob(0.12, -0.18, -0.45, 0.20, 0.055, 1.56, 1.66);
    ob(0.12, 0.18, 0.45, 0.20, 0.055, 1.56, 1.66);
    ob(0.28, 0, 0.15, 0.15, 0.18, 1.48, 1.53); // open book in lap
  }

  // Overflowing colorful border flowers + dense concentric rings of red/orange/yellow flowering cannas (01, 04)
  {
    let s = 3; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    // Outer colorful annual border mounds inside limestone curb
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * 6.283, r = RP - 0.72, bx = cx + Math.cos(a) * r, bz = cz + Math.sin(a) * r;
      K.cyl(i % 2 ? B.bloomY : B.bloomP, bx, bz, 0.48, 0.42, 0.68, 6, 0.30);
    }
    // Dense flowering cannas (68 clumps, taller near the center pedestal)
    for (let i = 0; i < 68; i++) {
      const r = 1.45 + R() * 3.15, a = R() * 6.283, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const h = 1.35 - (r - 1.45) * 0.14 + R() * 0.35, w = h * 0.48, y0 = 0.42;
      const y1 = R() * 3.14;
      for (const yy of [y1, y1 + 1.57]) {
        const dx = (Math.cos(yy) * w) / 2, dz = (Math.sin(yy) * w) / 2;
        B.canna.q([x - dx, y0, z - dz], [x + dx, y0, z + dz], [x + dx, y0 + h, z + dz], [x - dx, y0 + h, z - dz], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    }
  }

  // Wrought-iron railings & campus trash receptacles at Warren/Shealy East circle corners (02 foreground!)
  for (const [tx, tz] of [[-566.5, 97.6], [-566.5, 121.2]]) {
    K.cyl(B.wood, tx, tz, 0.34, 0.05, 0.92, 8);
    K.cyl(B.iron, tx, tz, 0.36, 0.88, 0.96, 8);
    K.box(B.iron, tx - 3.2, 0.05, tz - 0.03, tx - 0.6, 0.92, tz + 0.03);
  }

  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; K.lamp(cx + Math.cos(a) * 13.4, cz + Math.sin(a) * 13.4); }
  for (const [x, z] of [[-602, 92], [-602, 127], [-570, 96], [-570, 123]]) K.lamp(x, z);

  const lines = HALLS.map((h) => h[1]);
  const trees = data.trees.filter(([x, z]) => (
    Math.hypot(x - C[0], z - C[1]) < 115 &&
    !inHall(x, z) &&
    !K.inPoly(x, z, D25) &&
    Math.hypot(x - cx, z - cz) > 15 &&
    !(x > -632 && x < -525 && z > 95 && z < 123) && // keep 2nd St -> Circle -> Wood Hall axial vista crystal clear!
    !lines.some((l) => K.distPath(x, z, l) < W / 2 + 1.8)
  ));
  // Flowering pink crabapple/pear trees flanking Wood Hall's courtyard (01, 02-housing-hero-windsor.jpg)!
  trees.push(
    [-618, 92.5, 'pear', 0.85], [-607, 86.5, 'pear', 0.80],
    [-618, 125.5, 'pear', 0.85], [-607, 131.5, 'pear', 0.80],
  );
  const BLOSSOM = ['#e59ab2', '#f0b8cb'];
  const species = { pear: { hold: 1, pal: { autumn: BLOSSOM, summer: BLOSSOM, spring: BLOSSOM, winter: BLOSSOM } } };

  const view = { x: -538.0, z: 109.4, yaw: 1.57 };
  return K.finish({
    solids: [...halls, D25, APPX],
    replaces: ['way/128488698', 'way/128488695', 'way/936763597'],
    clear: clearPolys,
    view,
    centre: C,
    trees,
    species,
    stats: {},
  });
}
