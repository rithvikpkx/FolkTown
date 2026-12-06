// Earhart Hall (1964) + Shreve Hall (1966): twin plans on First Street. Two 8-level red-brown brick slab towers (narrow
// full-height window strips: light aluminium two-light windows over mauve enamel spandrels, limestone base storey, ribbed
// grey metal penthouse) joined by a 2-storey front wing (square cast-stone piers, storefront under a continuous pink-beige
// canopy, ribbon windows, cream fascia), a tall centre hall with a glazed monitor, 1-storey side blocks and a north/south dock.
// Shared by earhart.js and shreve.js (alt/dorms-sw). Heights from USGS 3DEP LiDAR: towers 20.8, penthouses 25.8, front 7.0,
// hall 8.8, side blocks 4.6, monitor 10.5 (Earhart) / 11.4 (Shreve).
import { makeFace, fq, fBox, fRevS, fRevY, rBox, vCyl, tube, blob, fillPoly, ribbon, inPoly, inset, clipRect } from './alt-dorms-sw-kit.js';

export const ES = { TOWER: 20.5, TPH: 0.3, PENT: 25.8, FRONT: 7.0, HALL: 8.8, LOW: 4.6, GF: 3.0, FL: 2.45 };
export const SHARED_ES = [[-981.5, 0], [-864.5, 0], [-864.5, 208.6], [-981.5, 208.6]];
const sOn = (f, p) => (p[0] - f.A[0]) * f.u[0] + (p[1] - f.A[1]) * f.u[1];
const dOut = (f, p) => (p[0] - f.A[0]) * f.n[0] + (p[1] - f.A[1]) * f.n[1];
export const sameEdge = (f, a, b) => Math.hypot(f.A[0] - a[0], f.A[1] - a[1]) + Math.hypot(f.B[0] - b[0], f.B[1] - b[1]) < 1.2 || Math.hypot(f.A[0] - b[0], f.A[1] - b[1]) + Math.hypot(f.B[0] - a[0], f.B[1] - a[1]) < 1.2;
const onFace = (f, p, tol = 0.9) => { const s = sOn(f, p), d = Math.abs(dOut(f, p)); return s > -0.3 && s < f.L + 0.3 && d < tol ? s : null; };
export const PINK = [0.94, 0.8, 0.76]; // pink-beige fascia / canopy tint on the cream cast-stone material
const WINV = [1, 2, 3, 4, 5, 6, 7, 1, 3, 5, 7, 2, 0];

// stairs out from a face: landing (o 0..land) at nR*rise, then nR-1 steps outward; rails at the given s positions
export function stairs(K, f, s0, s1, land, nR, { rise = 0.16, run = 0.32, rails = [], mat = K.B.conc } = {}) {
  const H = nR * rise, B = K.B;
  if (land > 0) fBox(mat, f, s0, s1, -0.05, land, -0.3, H, 1 / 3);
  for (let i = 1; i < nR; i++) fBox(mat, f, s0, s1, land + (i - 1) * run, land + i * run, -0.3, H - i * rise, 1 / 3);
  const o1 = land + (nR - 1) * run;
  for (const s of rails) {
    const a = f.P(s, H + 0.9, land - 0.2), b = f.P(s, rise + 0.9, o1);
    tube(B.steel, a, b, 0.025, 6);
    const pa = f.P(s, 0, land - 0.2), pb = f.P(s, 0, o1);
    tube(B.steel, [pa[0], H, pa[2]], a, 0.022, 5); tube(B.steel, [pb[0], rise, pb[2]], b, 0.022, 5);
    if (land > 1.4) { const c = f.P(s, H + 0.9, 0.3); tube(B.steel, c, a, 0.025, 6); tube(B.steel, [c[0], H, c[2]], c, 0.022, 5); }
  }
  return H;
}

// glazed entrance wall (light aluminium) on a raised floor yb: glass, mullions, door pairs, a shallow lobby box behind
export function glazed(K, f, s0, s1, yb, yt, { doors = [], dep = 0.3, dI = 5, inter = K.B.lobby, mw = 1.4 } = {}) {
  const B = K.B, o = -dep;
  fq(B.glassT, f, s0, yb + 0.12, s1, yt, o);
  fq(B.alum, f, s0, yb, s1, yb + 0.12, o + 0.02);
  fRevS(B.cream, f, s0, yb, yt, 0, o, 1 / 3); fRevS(B.cream, f, s1, yb, yt, 0, o, 1 / 3); fRevY(B.cream, f, s0, s1, yt, 0, o, 1 / 3);
  const n = Math.max(1, Math.round((s1 - s0) / mw)), w = (s1 - s0) / n;
  for (let i = 0; i <= n; i++) { const s = s0 + i * w; fBox(B.alum, f, s - 0.04, s + 0.04, o - 0.02, o + 0.06, yb, yt, 1); }
  fBox(B.alum, f, s0, s1, o - 0.02, o + 0.05, yt - 0.08, yt, 1); fBox(B.alum, f, s0, s1, o - 0.02, o + 0.05, yb + 2.35, yb + 2.43, 1);
  for (const c of doors) {
    for (const s of [c - 1.0, c, c + 1.0]) fBox(B.alum, f, s - 0.05, s + 0.05, o - 0.02, o + 0.08, yb, yb + 2.4, 1);
    fBox(B.steel, f, c - 0.7, c - 0.12, o + 0.08, o + 0.12, yb + 1.0, yb + 1.04, 1); fBox(B.steel, f, c + 0.12, c + 0.7, o + 0.08, o + 0.12, yb + 1.0, yb + 1.04, 1);
  }
  B.ifloor.q(f.P(s0, yb, 0), f.P(s1, yb, 0), f.P(s1, yb, -dI), f.P(s0, yb, -dI), 0.5, 0.5);
  const yc = yt + 0.05;
  B.ceil.q(f.P(s0, yc, -dI), f.P(s1, yc, -dI), f.P(s1, yc, o), f.P(s0, yc, o), 0.3, 0.3);
  fq(inter, f, s0, yb, s1, yc, -dI, 1 / 12, 1 / 4.2, yb);
  fRevS(inter, f, s0 + 0.01, yb, yc, o, -dI, 0.08); fRevS(inter, f, s1 - 0.01, yb, yc, o, -dI, 0.08);
}

export function buildTwin(K, cfg) {
  const { B, R } = K;
  const T = { tower: ES.TOWER + ES.TPH, pent: ES.PENT, front: ES.FRONT, hall: ES.HALL, low: ES.LOW, dock: ES.LOW, lantern: cfg.lantTop };
  const others = cfg.parts.map((p) => ({ ring: p.ring, top: p.top ?? T[p.t] }));
  const SPAN = cfg.spandrel; // far colour of the spandrels
  const FAR_BR = cfg.farBrick || '#86402f';
  const tint = (buf, col, fn) => { const o = buf.col; buf.col = col; fn(); buf.col = o; };
  const pick = () => WINV[(R() * WINV.length) | 0];

  // ------------------------------------------------------------------ tower window strip
  const strip = (f, c, W, yS, yT) => {
    const a = c - W / 2, b = c + W / 2, dep = 0.09, o = -dep;
    K.reveals(B.brick, f, a, yS, b, yT, dep);
    let yPrev = yS;
    for (let k = 1; k <= 7; k++) {
      const yb = ES.GF + (k - 1) * ES.FL, w0 = yb + 0.72, w1 = yb + 2.12;
      if (w0 < yS + 0.05 || w1 > yT - 0.05) continue;
      fq(B.spandrel, f, a, yPrev, b, w0, o, 1, 1);
      if (R() < 0.05) { // louvred vent panel instead of a window
        fq(B.dark, f, a, w0, b, w1, o - 0.02);
        for (let y = w0 + 0.1; y < w1 - 0.05; y += 0.12) fBox(B.alum, f, a + 0.03, b - 0.03, o - 0.01, o + 0.03, y, y + 0.03, 1);
      } else K.glassQ(f, a + 0.03, w0, b - 0.03, w1, o - 0.03, pick());
      const m = w0 + (w1 - w0) * 0.5;
      fq(B.alum, f, a, w0 - 0.04, b, w0 + 0.04, o + 0.012); fq(B.alum, f, a, w1 - 0.04, b, w1 + 0.04, o + 0.012); fq(B.alum, f, a, m - 0.025, b, m + 0.025, o + 0.012);
      yPrev = w1;
    }
    fq(B.spandrel, f, a, yPrev, b, yT, o);
    fBox(B.alum, f, a, a + 0.06, o, 0.015, yS, yT, 1); fBox(B.alum, f, b - 0.06, b, o, 0.015, yS, yT, 1);
  };
  // side door into the tower (raised base storey): glass pair, stoop with steps, small flat aluminium canopy
  const towerDoor = (f, s) => {
    const a = s - 0.95, b = s + 0.95, yb = 0.48, y1 = yb + 2.3;
    K.reveals(B.lime, f, a, yb, b, y1, 0.22);
    fq(B.glassT, f, a, yb + 0.1, b, y1, -0.22); fq(B.alum, f, a, yb, b, yb + 0.1, -0.2);
    for (const q of [a, s, b]) fBox(B.alum, f, q - 0.05, q + 0.05, -0.24, -0.16, yb, y1, 1);
    fBox(B.alum, f, a, b, -0.24, -0.16, y1 - 0.08, y1, 1);
    B.ifloor.q(f.P(a, yb, -0.22), f.P(b, yb, -0.22), f.P(b, yb, -3), f.P(a, yb, -3), 0.5, 0.5);
    fq(B.lobby, f, a, yb, b, yb + 2.6, -3, 1 / 12, 1 / 4.2, yb);
    K.canopy(f, s - 1.5, s + 1.5, 2.95, 1.5, { th: 0.18, mat: B.alum, lights: true });
    stairs(K, f, s - 1.4, s + 1.4, 1.3, 3, { rise: 0.16, run: 0.32, rails: [s - 1.3, s + 1.3] });
  };
  const towerFace = (p, f, r) => {
    const end = f.L < 20, TT = T.tower, y0 = r.h > 0 ? r.h - 0.2 : 0, W = end ? cfg.endStripW ?? 1.15 : 1.15, eIn = cfg.endStripIn ?? 1.75;
    let cs;
    if (end) { const dA = Math.abs(f.A[0] - cfg.cx), dB = Math.abs(f.B[0] - cfg.cx); cs = [dA > dB ? eIn : f.L - eIn]; }
    else cs = K.bays(0, f.L, 3.9, 1.2, Math.round).map((c, i) => c + Math.sin(i * 2.31 + 0.7) * 0.5);
    cs = cs.filter((c) => c - W / 2 > r.s0 + 0.25 && c + W / 2 < r.s1 - 0.25);
    const doors = (cfg.sideDoors || []).map((d) => onFace(f, d)).filter((s) => s !== null && s > r.s0 + 1 && s < r.s1 - 1);
    const yS = Math.max(y0, ES.GF), yT = TT - 0.45;
    K.wall(B.brick, f, r.s0, r.s1, yS, TT, cs.map((c) => [c - W / 2, yS, c + W / 2, yT]));
    for (const c of cs) strip(f, c, W, yS, yT);
    if (end && cfg.endStripLime) for (const c of cs) { // limestone surround: the end strip reads as a pale full-height band (photos 01, 05)
      const a = c - W / 2, b = c + W / 2, e = cfg.endStripLime;
      fBox(B.lime, f, a - e, a, -0.02, 0.06, yS, yT + 0.1, 1 / 1.5); fBox(B.lime, f, b, b + e, -0.02, 0.06, yS, yT + 0.1, 1 / 1.5);
      fBox(B.lime, f, a - e, b + e, -0.02, 0.06, yT, yT + 0.25, 1 / 1.5);
    }
    if (cfg.towerSign && sameEdge(f, cfg.towerSign.a, cfg.towerSign.b) && sOn(f, cfg.towerSign.at) > r.s0 && sOn(f, cfg.towerSign.at) < r.s1) {
      const sg = cfg.towerSign; K.sign(f, sOn(f, sg.at), sg.y, sg.text, sg.h, { o: 0.05, color: sg.color || '#b9b4ab', font: sg.font || 'Optima, "Gill Sans", Futura, sans-serif', weight: '500', spacing: 0.24 });
    }
    K.farFace(end ? 'es-end' : 'es-tw', end ? { wall: FAR_BR, wins: [] } : { wall: FAR_BR, wins: [[0.353, 0.295, 0, 1, SPAN], [0.37, 0.26, 0.29, 0.865, '#3d4752']] }, f, r.s0, r.s1, yS, TT, 3.9, ES.FL, 0);
    if (end && cs.length) K.farFace('es-endstrip', { wall: SPAN, wins: [[0.05, 0.9, 0.29, 0.865, '#3d4752']] }, f, cs[0] - W / 2, cs[0] + W / 2, yS, yT, W, ES.FL, 0.02);
    if (y0 < ES.GF) {
      const gw = cs.filter((c) => !doors.some((s) => Math.abs(s - c) < 1.9)).map((c) => [c - 0.6, 0.95, c + 0.6, 2.55]);
      const dh = doors.map((s) => [s - 0.95, 0.48, s + 0.95, 2.78]);
      K.wall(B.lime, f, r.s0, r.s1, y0, ES.GF, [...gw, ...dh], { bands: [[0, 0.5, [0.9, 0.88, 0.84]]] });
      for (const w of gw) K.window(f, w[0], w[1], w[2], w[3], { dep: 0.12, rev: B.lime, fr: B.alum, tr: (w[1] + w[3]) / 2, sill: B.lime, v: pick() });
      for (const s of doors) towerDoor(f, s);
      fBox(B.lime, f, r.s0, r.s1, -0.02, 0.06, ES.GF - 0.14, ES.GF + 0.04, 1 / 2.5);
      K.farFace('es-gf', { wall: '#cfc8ba', wins: [[0.36, 0.28, 0.3, 0.83, '#3a434c']] }, f, r.s0, r.s1, y0, ES.GF, 3.9, ES.GF, 0);
    }
  };
  const tower = (p) => {
    for (const { f, runs } of K.edgeRuns(p.ring, others)) for (const r of runs) if (r.h < T.tower) towerFace(p, f, r);
    K.roof(p.ring, ES.TOWER, { ph: ES.TPH, pw: 0.25, cope: B.alum, wallBuf: B.brick });
    K.farRoof(p.ring, T.tower);
  };
  const pent = (p) => {
    const n = p.ring.length;
    for (let i = 0; i < n; i++) { const f = makeFace(p.ring[i], p.ring[(i + 1) % n], p.ring); fq(B.metal, f, 0, ES.TOWER, f.L, ES.PENT - 0.2, 0, 1 / 0.9, 1 / 2); fBox(B.alum, f, -0.05, f.L + 0.05, -0.02, 0.08, ES.PENT - 0.25, ES.PENT, 1); }
    fillPoly(B.roof, p.ring, ES.PENT - 0.05, 0.3);
    K.farPrism('es-pent', { wall: '#aeb1b2', wins: [] }, p.ring, ES.TOWER, ES.PENT, 4, 5);
    const c = p.ring.reduce((a, q) => [a[0] + q[0] / n, a[1] + q[1] / n], [0, 0]);
    K.rtu(c[0], c[1] - 3, 1.8, 2.4, 1.0, ES.PENT - 0.05); vCyl(B.metal, c[0] + 1.2, c[1] + 4, 0.3, ES.PENT - 0.05, ES.PENT + 0.9, 8);
  };

  // ------------------------------------------------------------------ front wing
  // cfg.wing: { tint (panels/canopy), pier (pier tint), win: [y0, y1] upper ribbon, nm } (Shreve: grey metal panel, taller ribbon glazing)
  const WG = cfg.wing || {}, PK = WG.tint || PINK, PT = WG.pier || [1, 0.97, 0.93], WY = WG.win || [4.4, 6.0], WNM = WG.nm ?? 2;
  const FT = WG.fas || PT; // fascia tint (Shreve: flat dark grey)
  const FASC = (f, s0, s1) => { tint(B.cream, FT, () => fBox(B.cream, f, s0, s1, -0.05, 0.28, 6.3, ES.FRONT, 1 / 3)); fRevY(B.dark, f, s0, s1, 6.3, 0.27, 0.0, 1); };
  const canopy = (f, s0, s1, y, dep, th = 0.55, posts = []) => {
    tint(B.cream, PK, () => K.canopy(f, s0, s1, y, dep, { th, mat: B.cream, lights: true }));
    fBox(B.dark, f, s0, s1, dep - 0.02, dep + 0.02, y + th, y + th + 0.05, 1); // metal flashing
    for (const s of posts) tint(B.cream, PK, () => fBox(B.cream, f, s - 0.22, s + 0.22, dep - 0.62, dep - 0.18, 0, y, 1 / 3));
  };
  const SFR = WG.fr ? B[WG.fr] : B.alum; // storefront frame (Shreve: dark bronze)
  // interior (dorms-north, Earhart; opt-in, default off so Shreve is unchanged): cfg.open = { store: true } drops the fake room
  // behind the dining storefront (a real interior is there); cfg.vest.open does the same for the vestibule and opens its doors
  const SIN = cfg.open?.store ? null : cfg.inter;
  const store = (f, s0, s1, o) => {
    const n = Math.max(1, Math.round((s1 - s0) / 4.3)), w = (s1 - s0) / n, piers = Array.from({ length: n + 1 }, (_, i) => s0 + i * w);
    const wins = []; for (let i = 0; i < n; i++) wins.push([piers[i] + 0.3, WY[0], piers[i + 1] - 0.3, WY[1]]);
    tint(B.cream, PK, () => K.wall(B.cream, f, s0, s1, 3.2, 6.3, wins, { k: [1 / 3, 1 / 1.5] }));
    for (const q of wins) {
      K.window(f, q[0], q[1], q[2], q[3], { dep: 0.14, rev: B.cream, fr: B.frame, nm: WNM, sill: null, v: [5, 7, 1, 5][(R() * 4) | 0] });
      if (WG.dk) fq(B.glassT, f, q[0], q[1], q[2], q[3], -0.12); // tinted outer pane: the ribbon reads dark from outside (Shreve photo 01)
    }
    const o0 = B.cream.col; B.cream.col = PK; // storefront jambs and soffits in the panel colour
    for (let i = 0; i < n; i++) {
      const a = piers[i] + 0.3, b = piers[i + 1] - 0.3;
      if (o.vest && b > o.vest[0] && a < o.vest[1]) {
        if (a < o.vest[0] - 0.5) K.store(f, a, o.vest[0], 3.2, { doors: [], dep: 0.35, dI: 6, inter: SIN, fr: SFR, mw: 1.4, tr: 2.5, soffit: B.cream, jamb: B.cream, ends: [true, false] });
        if (b > o.vest[1] + 0.5) K.store(f, o.vest[1], b, 3.2, { doors: [], dep: 0.35, dI: 6, inter: SIN, fr: SFR, mw: 1.4, tr: 2.5, soffit: B.cream, jamb: B.cream, ends: [false, true] });
        continue;
      }
      const ds = (o.doors || []).filter((d) => d > a + 1 && d < b - 1);
      K.store(f, a, b, 3.2, { doors: ds, dep: 0.35, dI: 6, inter: SIN, fr: SFR, mw: 1.4, tr: 2.5, soffit: B.cream, jamb: B.cream });
    }
    B.cream.col = o0;
    for (const s of piers) tint(B.cream, PT, () => fBox(B.cream, f, s - 0.3, s + 0.3, -0.05, 0.32, 0, 6.3, 1 / 3));
    K.farFace('es-front' + (cfg.wing ? 'g' : ''), { wall: WG.far || '#d2c4b6', wins: [[0.07, 0.86, 0.63, 0.86, '#3a434c'], [0.07, 0.86, 0.02, 0.44, '#4a5560']] }, f, s0, s1, 0, ES.FRONT, w, ES.FRONT, 0.33);
  };
  const frontFace = (f, r) => {
    const segs = cfg.front.segs.map(([x0, x1, kind, o = {}]) => { const a = sOn(f, [x0, f.A[1]]), b = sOn(f, [x1, f.A[1]]); return { s0: Math.min(a, b), s1: Math.max(a, b), kind, o }; });
    const S = (x) => sOn(f, [x, f.A[1]]);
    for (const g of segs) {
      const { s0, s1, o } = g;
      if (g.kind === 'brick') {
        K.wall(B.brick, f, s0, s1, 0, 6.3, [], { bands: [[0, 0.45, B.lime]] });
        K.farFace('es-fbrick', { wall: FAR_BR, wins: [] }, f, s0, s1, 0, ES.FRONT, 4, ES.FRONT, 0.02);
      } else if (g.kind === 'pier') {
        tint(B.cream, PT, () => fBox(B.cream, f, s0, s1, -0.05, 0.3, 0, ES.FRONT - 0.7, 1 / 3));
        K.wall(B.brick, f, s0, s1, 0, 6.3, []);
        K.farFace('es-fpier', { wall: '#d8cfc2', wins: [] }, f, s0, s1, 0, ES.FRONT, 2, ES.FRONT, 0.32);
      } else if (g.kind === 'hall' || g.kind === 'gdoor') {
        const raised = g.kind === 'hall', nR = o.n || 5, yb = raised ? nR * 0.16 : 0.02, a = s0 + 0.35, b = s1 - 0.35, dS = S(o.door);
        K.wall(B.brick, f, s0, s1, 0, 6.3, [[a, yb, b, 3.2]], { bands: [[0, 0.45, B.lime]] });
        glazed(K, f, a, b, yb, 3.2, { doors: [dS], dep: 0.3, dI: 5, inter: B.lobby, mw: 1.3 });
        if (yb > 0.1) fBox(B.lime, f, a, b, -0.35, 0.02, 0, yb, 1 / 2.5);
        const cd = o.cdep ?? 2.8;
        canopy(f, s0 - 0.15, s1 + 0.15, 3.3, cd, 0.5, o.posts === false ? [] : [s0 + 0.35, s1 - 0.35]);
        if (raised && o.stairW) { const h = o.stairW / 2; stairs(K, f, dS - h, dS + h, o.land ?? 1.6, nR, { rails: [dS - h + 0.15, dS, dS + h - 0.15] }); }
        else if (raised) stairs(K, f, a + 0.1, b - 0.1, o.land ?? 1.6, nR, { rails: [a + 0.25, dS, b - 0.25] });
        // brick upper storey with one punched window over the entrance
        K.farFace('es-fhall', { wall: FAR_BR, wins: [[0.1, 0.8, 0.02, 0.45, '#46515c']] }, f, s0, s1, 0, ES.FRONT, s1 - s0, ES.FRONT, 0.02);
      } else if (g.kind === 'store') store(f, s0, s1, { vest: o.vest ? o.vest.map(S).sort((p, q) => p - q) : null, doors: (o.doors || []).map(S) });
      else if (g.kind === 'vbox') {
        // small glass vestibule pushed out of the front (Shreve east door)
        const d = o.dep ?? 2.7, dS = S(o.door);
        K.wall(B.brick, f, s0, s1, 0, 6.3, [[s0 + 0.2, 0, s1 - 0.2, 3.2]]);
        tint(B.cream, PK, () => K.wall(B.cream, f, s0, s1, 3.2, 6.3, [[s0 + 0.4, WY[0], s1 - 0.4, WY[1]]], { k: [1 / 3, 1 / 1.5] }));
        K.window(f, s0 + 0.4, WY[0], s1 - 0.4, WY[1], { dep: 0.14, rev: B.cream, fr: B.frame, nm: 1, sill: null, v: 5 });
        const P = (s, oo) => { const q = f.P(s, 0, oo); return [q[0], q[2]]; };
        const ring = [P(s0, 0), P(s1, 0), P(s1, d), P(s0, d)];
        for (let i = 1; i < 4; i++) {
          const g2 = makeFace(ring[i], ring[(i + 1) % 4], ring), front = i === 2;
          if (front) glazed(K, g2, 0.1, g2.L - 0.1, 0.02, 2.9, { doors: [g2.L / 2], dep: 0.1, dI: d - 0.2, inter: B.lobby, mw: 1.2 });
          else { fq(B.glassT, g2, 0.1, 0.12, g2.L - 0.1, 2.9, -0.05); for (const s of K.bays(0, g2.L, 1.2, 0, Math.round).concat([0.05, g2.L - 0.05])) fBox(B.alum, g2, s - 0.04, s + 0.04, -0.08, 0, 0, 2.9, 1); }
          tint(B.cream, PK, () => fBox(B.cream, g2, -0.1, g2.L + 0.1, -0.1, 0.12, 2.9, 3.5, 1 / 3));
        }
        fillPoly(B.roof, ring, 3.48, 0.3);
        K.farFace('es-fbrick', { wall: FAR_BR, wins: [] }, f, s0, s1, 0, ES.FRONT, 4, ES.FRONT, 0.02);
        void dS;
      }
    }
    if (cfg.front.canopy) { const [x0, x1, dep] = cfg.front.canopy, a = S(x0), b = S(x1); canopy(f, Math.min(a, b), Math.max(a, b), 3.2, dep, 0.6); }
    FASC(f, r.s0, r.s1);
  };
  const front = (p) => {
    for (const { f, runs } of K.edgeRuns(p.ring, others)) for (const r of runs) {
      if (r.h >= ES.FRONT) continue;
      if (sameEdge(f, cfg.front.edge[0], cfg.front.edge[1])) { frontFace(f, r); continue; }
      const y0 = r.h > 0 ? r.h - 0.2 : 0;
      K.wall(B.brick, f, r.s0, r.s1, y0, 6.3, []); FASC(f, r.s0, r.s1);
      K.farFace('es-fbrick', { wall: FAR_BR, wins: [] }, f, r.s0, r.s1, y0, ES.FRONT, 4, ES.FRONT, 0.02);
    }
    K.roof(p.ring, ES.FRONT - 0.35, { ph: 0.35, pw: 0.25, cope: B.cream, wallBuf: B.brick });
    K.farRoof(p.ring, ES.FRONT);
  };

  // ------------------------------------------------------------------ hall, side blocks, dock, monitor
  const brickFace = (f, r, top, { win = null, cope = true, farKey = 'es-brick', farWins = [] } = {}) => {
    const y0 = r.h > 0 ? r.h - 0.2 : 0, wins = [];
    if (win) for (const c of K.bays(r.s0, r.s1, win.period, 0.6)) { const s0 = Math.max(win.sill, y0 + 0.4); if (win.head - s0 > 0.8) wins.push([c - win.w / 2, s0, c + win.w / 2, win.head]); }
    K.wall(B.brick, f, r.s0, r.s1, y0, top, wins, { bands: y0 < 0.1 ? [[0, 0.45, B.lime]] : [] });
    for (const q of wins) K.window(f, q[0], q[1], q[2], q[3], { dep: 0.15, rev: B.brick, fr: B.frame, nm: win.nm ?? 1, sill: B.cream, v: [5, 7, 1][(R() * 3) | 0] });
    K.farFace(farKey, { wall: FAR_BR, wins: farWins }, f, r.s0, r.s1, y0, top, win ? win.period : 4, top - y0, 0.02);
    void cope;
  };
  const low = (p) => {
    const top = p.top ?? T[p.t];
    for (const { f, runs } of K.edgeRuns(p.ring, others)) for (const r of runs) {
      if (r.h >= top) continue;
      if (cfg.dockFace && sameEdge(f, cfg.dockFace[0], cfg.dockFace[1]) && r.h === 0) {
        const L = r.s1 - r.s0, a = r.s0 + (L - (2 * 3.0 + 1.2)) / 2;
        K.wall(B.brick, f, r.s0, r.s1, 0, top, [[a, 1.2, a + 2 * 3.0 + 1.2, 4.2], [r.s1 - 1.9, 0, r.s1 - 0.9, 2.3]], { bands: [[0, 0.45, B.lime]] });
        K.dock(f, a, 2, { dw: 3.0, gap: 1.2, deck: 1.2 });
        fq(B.glassT, f, r.s1 - 1.9, 0.02, r.s1 - 0.9, 2.3, -0.12); fBox(B.dark, f, r.s1 - 1.95, r.s1 - 0.85, -0.12, 0, 2.3, 2.4, 1);
        tint(B.cream, PINK, () => K.canopy(f, a - 0.6, a + 2 * 3.0 + 1.8, 4.25, 2.4, { th: 0.25, mat: B.metal, lights: false }));
        K.farFace('es-dock', { wall: FAR_BR, wins: [[0.15, 0.7, 0.26, 0.9, '#8c8f90']] }, f, r.s0, r.s1, 0, top, L, top, 0.02);
        continue;
      }
      if (p.t === 'hall') brickFace(f, r, top, { win: { period: 3.6, w: 1.8, sill: 5.3, head: 8.0, nm: 1 }, farKey: 'es-hall', farWins: [[0.25, 0.5, 0.6, 0.91, '#3a434c']] });
      else brickFace(f, r, top, { win: { period: 3.0, w: 2.1, sill: 1.0, head: 2.9, nm: 1 }, farKey: 'es-low', farWins: [[0.15, 0.7, 0.22, 0.63, '#3a434c']] });
    }
    K.roof(p.ring, top - 0.3, { ph: 0.3, pw: 0.25, cope: B.cream, wallBuf: B.brick });
    K.farRoof(p.ring, top);
  };
  const lantern = (p) => {
    const top = cfg.lantTop;
    for (const { f, runs } of K.edgeRuns(p.ring, others)) for (const r of runs) {
      const y0 = r.h - 0.2, L = r.s1 - r.s0;
      if (L > 8) {
        const g0 = Math.max(y0 + 0.3, top - 1.9), g1 = top - 0.55;
        K.wall(B.brick, f, r.s0, r.s1, y0, g0, []);
        fq(B.glass, f, r.s0 + 0.2, g0, r.s1 - 0.2, g1, -0.12, 0.02, 0.5);
        for (const s of K.bays(r.s0, r.s1, 1.5, 0, Math.round).concat([r.s0 + 0.2, r.s1 - 0.2])) fBox(B.frame, f, s - 0.05, s + 0.05, -0.12, 0.02, g0, g1, 1);
        fRevY(B.cream, f, r.s0, r.s1, g0, 0, -0.12, 1 / 3);
        tint(B.cream, [1, 0.97, 0.93], () => fBox(B.cream, f, r.s0, r.s1, -0.1, 0.12, g1, top, 1 / 3));
        K.farFace('es-lant', { wall: '#d8cfc2', wins: [[0, 1, 0.0, 0.7, '#3a434c']] }, f, r.s0, r.s1, g0, top, 3, top - g0, 0.02);
        K.farFace('es-brick', { wall: FAR_BR, wins: [] }, f, r.s0, r.s1, y0, g0, 4, g0 - y0, 0.02);
      } else {
        K.wall(B.brick, f, r.s0, r.s1, y0, top - 0.55, []);
        tint(B.cream, [1, 0.97, 0.93], () => fBox(B.cream, f, r.s0, r.s1, -0.1, 0.12, top - 0.55, top, 1 / 3));
        K.farFace('es-brick', { wall: FAR_BR, wins: [] }, f, r.s0, r.s1, y0, top, 4, top - y0, 0.02);
      }
    }
    fillPoly(B.roof, inset(p.ring, 0.05), top - 0.05, 0.3);
    K.farRoof(p.ring, top);
  };
  // dining vestibule (Earhart): glass box with door pairs under a deep cast-stone canopy carrying the bronze sign
  const vest = (v) => {
    const ring = v.ring, n = ring.length;
    // interior: with v.open (Earhart's real vestibule) the ceiling sits 15 mm under the canopy soffit, which is also at 3.12 (z-fight)
    fillPoly(B.ifloor, ring, 0.03, 0.5); fillPoly(B.ceil, ring, v.open ? 3.105 : 3.12, 0.3);
    for (let i = 0; i < n; i++) {
      const f = makeFace(ring[i], ring[(i + 1) % n], ring);
      if (sameEdge(f, v.back[0], v.back[1])) continue;
      if (f.L > 6) { const ds = K.bays(0.15, f.L - 0.15, 2.4, 0.2); K.store(f, 0.15, f.L - 0.15, 3.1, { doors: ds, dep: 0.12, dI: v.dI, inter: v.open ? null : B.dining, fr: B.alum, mw: 1.2, tr: 2.5, soffit: B.cream, jamb: B.alum, open: v.open ? ds : null }); }
      else { fq(B.glassT, f, 0.05, 0.12, f.L - 0.05, 3.1, 0); fq(B.alum, f, 0.05, 0.02, f.L - 0.05, 0.12, 0.02); for (const s of [0.05, f.L / 2, f.L - 0.05]) fBox(B.alum, f, s - 0.05, s + 0.05, -0.04, 0.04, 0, 3.1, 1); fBox(B.alum, f, 0, f.L, -0.04, 0.04, 2.45, 2.53, 1); }
    }
    const fF = cfg.frontFace, a = sOn(fF, [v.canopy[0], 0]), b = sOn(fF, [v.canopy[1], 0]), s0 = Math.min(a, b), s1 = Math.max(a, b), dep = v.canopy[2];
    tint(B.cream, PINK, () => K.canopy(fF, s0, s1, 3.12, dep, { th: 0.85, mat: B.cream, lights: true }));
    fBox(B.dark, fF, s0, s1, dep - 0.03, dep + 0.01, 3.97, 4.02, 1);
    if (v.sign) K.sign(fF, (s0 + s1) / 2, 3.4, v.sign, 0.3, { o: dep + 0.035, color: '#5e4733', font: 'Optima, Palatino, "Book Antiqua", Georgia, serif', weight: '600', spacing: 0.2 });
    K.farFace('es-vest', { wall: '#d8c6b6', wins: [] }, fF, s0, s1, 3.12, 3.97, s1 - s0, 0.85, dep + 0.02);
  };

  for (const p of cfg.parts) ({ tower, pent, front, hall: low, low, dock: low, lantern })[p.t](p);
  if (cfg.vest) vest(cfg.vest);
  // tower roof vents
  for (const p of cfg.parts.filter((q) => q.t === 'tower')) {
    const c = p.ring.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]);
    for (const dz of [-28, -22, 24, 30]) { vCyl(B.metal, c[0] + (dz % 3) * 1.5, c[1] + dz, 0.3, ES.TOWER, ES.TOWER + 0.9, 8); vCyl(B.dark, c[0] + (dz % 3) * 1.5, c[1] + dz, 0.4, ES.TOWER + 0.9, ES.TOWER + 1.0, 8); }
  }
  const solids = cfg.parts.filter((p) => p.t !== 'pent').map((p) => ({ poly: p.ring, top: p.t === 'tower' ? ES.PENT : p.top ?? T[p.t] }));
  return { others, solids };
}

// ------------------------------------------------------------------ site helpers shared by both halls
export function siteKit(K, { PAD, SITE, rings }) {
  const { B, R } = K;
  const inPad = (x, z) => inPoly(x, z, PAD);
  const inBldg = (x, z, m = 0) => rings.some((rg) => inPoly(x, z, rg) || (m > 0 && rg.some((q, i) => { const b = rg[(i + 1) % rg.length], f = makeFace(q, b), s = sOn(f, [x, z]); return s > -m && s < f.L + m && Math.abs(dOut(f, [x, z])) < m; })));
  const clip = (pts) => pts.filter(([x, z]) => inPad(x, z));
  const walks = (skip = () => false) => {
    for (const w of SITE.paths) { if (skip(w)) continue; const pts = clip(w.pts); if (pts.length < 2) continue; K.walk(pts, w.kind === 'sidewalk' ? 1.8 : w.kind === 'crossing' ? 3 : 2.0, B.conc, 0.07); }
  };
  const lamps = (extra = []) => {
    const out = [...extra];
    for (const w of SITE.paths) {
      const pts = clip(w.pts); if (pts.length < 2) continue;
      let acc = 10;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.01) continue;
        for (let t = 0; t < L; t += 1) { acc += 1; if (acc < 20) continue;
          const x = x0 + ((x1 - x0) * t) / L - ((z1 - z0) / L) * 1.7, z = z0 + ((z1 - z0) * t) / L + ((x1 - x0) / L) * 1.7;
          if (!inPad(x, z) || inBldg(x, z, 3) || out.some(([a, b]) => Math.hypot(a - x, b - z) < 15)) continue;
          out.push([x, z]); acc = 0; }
      }
    }
    for (const [x, z] of out) K.lamp(x, z);
    return out;
  };
  // keep(x, z): false drops a tree; an array [species, scale] overrides it (e.g. young street trees)
  const trees = (keep = () => true) => K.trees(SITE.trees.filter(([x, z]) => inPad(x, z) && !inBldg(x, z, 3) && keep(x, z)).map(([x, z]) => { const k = keep(x, z); return Array.isArray(k) ? [x, z, ...k] : [x, z]; }));
  // clipped foundation hedge along an exposed face, skipping door zones
  const hedgeAlong = (a, b, off, skipPts = [], h = 0.9) => {
    const f = makeFace(a, b), segs = []; let cur = null;
    for (let s = 0.6; s < f.L - 0.6; s += 0.5) {
      const p = f.P(s, 0, off), ok = !skipPts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[2]) < 3.2) && inPad(p[0], p[2]);
      if (ok) { if (!cur) cur = [[p[0], p[2]]]; else cur[1] = [p[0], p[2]]; } else if (cur) { if (cur[1]) segs.push(cur); cur = null; }
    }
    if (cur && cur[1]) segs.push(cur);
    for (const s of segs) { K.bed(s, 1.6, 0.06); K.hedge(s, 0.9, h); }
  };
  // textured, mottled lawns on the OSM grass areas (bounded by walks and buildings), clipped to the pad box; call after trees()
  const lawns = (extra = [], keep = () => true) => {
    const xs = PAD.map((p) => p[0]), zs = PAD.map((p) => p[1]);
    for (const g of [...SITE.grass.filter(keep), ...extra]) { const r = clipRect(g, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); if (r.length >= 3) K.lawnPoly(r); }
  };
  return { inPad, inBldg, walks, lamps, trees, hedgeAlong, clip, lawns, R, B };
}
