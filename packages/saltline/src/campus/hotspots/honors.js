// Honors College and Residences, North (HCRN, OSM way/470285119) and South (HCRS, way/518434567), CSO Architects + Hanbury 2016.
// HCRN 6-storey brick gable bar + 2-storey Indiana limestone North portal with glowing pier sconces + 4-storey hip-roofed West wing
// with downspouts & flat dormers, East Russell St warm-lit commons storefronts & 5-storey glass bays, walkable central breezeway
// with twin 3-bay limestone porticos & 4 black steel bollards, West courtyard Honors Great Hall curtain wall & stone fire-pit plaza,
// and HCRS South gable with 1-storey precast-fascia covered loading dock.
// Interior (lib/honors-interior.js, lazy): the north portal lobby, the Great Hall and a residence corridor stub. The portal
// and courtyard doors are open, and the ground-floor windows of those rooms swap their parallax glass for clear glass while
// the interior is shown (update()).
import { DoubleSide, MeshStandardMaterial } from 'three';
import { Kit, materials, ashlarTex } from './lib/g4-west-kit.js';
import { parallaxGlassMaterial, clearArchGlassMaterial } from './lib/glass.js';
import { honorsInterior, HONORS_INT } from './lib/honors-interior.js';

const ID = 'honors';
const RN = [
  [-511.7, 34.5], [-508.9, 37.2], [-511.3, 39.7], [-505.1, 45.6], [-503.1, 43.5], [-501.6, 45],
  [-490.9, 33.9], [-484.8, 33.9], [-471.6, 33.8], [-471.6, 38.4], [-472.7, 38.4], [-472.6, 55.4],
  [-472.4, 71.6], [-471.3, 71.6], [-471.2, 75.9], [-491.1, 76.1], [-493.1, 74.1], [-501.6, 65.5],
  [-502.8, 66.8], [-504.8, 64.8], [-511.3, 71.2], [-509, 73.5], [-511.5, 75.9], [-503.6, 83.9],
  [-496.9, 90.6], [-483, 90.5], [-474, 90.4], [-474.1, 87.7], [-472.6, 87.7], [-470.8, 87.7],
  [-470.8, 93.6], [-466.5, 93.6], [-466.4, 99.4], [-465.4, 99.4], [-465.4, 100.1], [-460.4, 100.1],
  [-459, 100], [-455.2, 100], [-455.2, 99.3], [-453.8, 99.3], [-453.9, 94], [-449.6, 94],
  [-449.7, 85.3], [-449.1, 85.3], [-449.1, 79.5], [-449.1, 78.9], [-449.7, 78.9], [-449.9, 58.1],
  [-449.2, 58.1], [-449.2, 56.5], [-449.2, 51.7], [-449.9, 51.7], [-450, 44.1], [-450.1, 30.9],
  [-449.3, 30.9], [-449.4, 24.5], [-450.1, 24.5], [-450.1, 16], [-457.2, 16], [-457.2, 13.3],
  [-460.9, 13.3], [-464.3, 13.4], [-464.3, 16.3], [-471.3, 16.4], [-471.3, 21.4], [-475, 21.4],
  [-475, 19.6], [-489.5, 19.6], [-497.5, 19.7], [-509.9, 32.6],
];
const RS = [
  [-470.8, 133.5], [-472.8, 133.5], [-472.7, 150.2], [-466.1, 150.2], [-466, 166.8], [-466.7, 166.8],
  [-466.7, 173.1], [-466, 173.1], [-465.8, 193.8], [-466.7, 193.8], [-466.6, 200.5], [-465.8, 200.5],
  [-465.7, 204], [-470.6, 204.1], [-470.6, 214.4], [-448.9, 214.2], [-448.9, 213.8], [-449, 208.5],
  [-444.6, 208.5], [-444.6, 208.2], [-444.8, 185.8], [-446.9, 185.8], [-446.9, 181.2], [-444.9, 181.2],
  [-445, 159], [-445, 158.5], [-450.4, 158.5], [-450.4, 156.9], [-450.4, 149.9], [-449.6, 149.9],
  [-449.6, 148.8], [-449.7, 142], [-448.9, 142], [-448.9, 140.9], [-448.9, 137.7], [-448.9, 135.5],
  [-449.7, 135.5], [-449.8, 127.2], [-454.2, 127.2], [-454.3, 121.6], [-455.4, 121.6], [-455.4, 120.8],
  [-459, 120.8], [-460.4, 120.9], [-465.5, 120.9], [-465.5, 121.6], [-466.4, 121.6], [-466.4, 127.3],
  [-470.8, 127.3],
];
const BK = 1 / 1.5, A = 0.25;
// gaps in [0, L] -> the kept segments
const keep = (L, gaps) => {
  const g = gaps.map(([a, b]) => [Math.max(0, Math.min(a, b)), Math.min(L, Math.max(a, b))]).filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
  const out = []; let c = 0;
  for (const [a, b] of g) { if (a > c) out.push([c, a]); c = Math.max(c, b); }
  if (c < L) out.push([c, L]);
  return out;
};
const BAR = { gf: 4.3, fh: 3.1, nf: 5, pitch: 41 }, WING = { gf: 4.0, fh: 3.2, nf: 3, pitch: 40 };
const eaveOf = (o) => o.gf + o.fh * o.nf + 0.5;

export async function build(G = {}, zone = {}) {
  void G; void zone;
  // Parallax glass tuned per zone: warm inviting commons/Great Hall, crisp reflective curtain bays, residential dorms
  const glassCommons = parallaxGlassMaterial({
    color: 0x726a60, room: [4.0, 4.3, 6.2], lit: 0.82,
    warm: [1.0, 0.80, 0.46], cool: [0.98, 0.86, 0.62], wall: [0.68, 0.56, 0.44], floor: [0.22, 0.16, 0.12],
    strength: 1.35, blinds: 0.2, fresnel: 1.05, seed: 81, name: 'honors_commons_glass',
  });
  // the same commons glass on the windows of the enterable rooms, as its own mesh (swapped for clear glass in update())
  const glassHero = parallaxGlassMaterial({
    color: 0x726a60, room: [4.0, 4.3, 6.2], lit: 0.82,
    warm: [1.0, 0.80, 0.46], cool: [0.98, 0.86, 0.62], wall: [0.68, 0.56, 0.44], floor: [0.22, 0.16, 0.12],
    strength: 1.35, blinds: 0.2, fresnel: 1.05, seed: 81, name: 'honors_commons_glass_hero',
  });
  // near-colourless and less reflective so the courtyard reads bright through the Great Hall bays (web-4)
  const heroClear = clearArchGlassMaterial({ name: 'honors_hero_clear_glass', tint: 0xeef2f0, envMapIntensity: 0.7, minAlpha: 0.03, maxAlpha: 0.45 });
  const glassBayMat = parallaxGlassMaterial({
    color: 0x628096, room: [3.2, 3.1, 5.2], lit: 0.62,
    warm: [1.0, 0.82, 0.54], cool: [0.84, 0.92, 1.0], wall: [0.66, 0.64, 0.58],
    strength: 1.12, blinds: 0.65, fresnel: 1.25, seed: 83, name: 'honors_bay_glass',
  });
  const glassWinMat = parallaxGlassMaterial({
    color: 0x526576, room: [2.8, 3.1, 4.5], lit: 0.48,
    warm: [1.0, 0.80, 0.52], cool: [0.80, 0.88, 0.98], wall: [0.62, 0.58, 0.54],
    strength: 0.95, blinds: 0.85, fresnel: 1.15, seed: 89, name: 'honors_win_glass',
  });

  const M = materials({
    stone: new MeshStandardMaterial({ side: DoubleSide, map: ashlarTex({ base: [222, 216, 204], tile: 4, bw: 1.2, bh: 0.6, seed: 19, vary: 8 }), roughness: 0.82 }),
    spandrel: new MeshStandardMaterial({ side: DoubleSide, color: 0xe4e2dc, roughness: 0.52, metalness: 0.15 }), // pale off-white/cream spandrels (photo 01)
    bronze: new MeshStandardMaterial({ side: DoubleSide, color: 0x35322e, metalness: 0.55, roughness: 0.42 }),
    heroFrame: new MeshStandardMaterial({ side: DoubleSide, color: 0x171513, metalness: 0.45, roughness: 0.5 }),
    precast: new MeshStandardMaterial({ side: DoubleSide, color: 0xd6d4ce, roughness: 0.78 }),
    sconce: new MeshStandardMaterial({ side: DoubleSide, color: 0xfff8e6, emissive: 0xffe4aa, emissiveIntensity: 2.0, roughness: 0.25 }),
    ember: new MeshStandardMaterial({ side: DoubleSide, color: 0xff8830, emissive: 0xd84c10, emissiveIntensity: 1.8, roughness: 0.6 }),
    brickBand: new MeshStandardMaterial({ side: DoubleSide, color: 0x8a483a, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    glass: glassWinMat,
    glassBay: glassBayMat,
    glassCommons,
    glassHero,
    _skip: glassCommons, // window glass drawn by hand (door panes left open); this bucket is dropped before finish
  });
  const k = new Kit(M);
  // ground-floor commons windows of the enterable rooms -> glassHero, recorded (world rects) for the interior's linings
  const heroWins = [], win0 = k.win.bind(k);
  k.win = (f, s0, y0, s1, y1, o = {}) => {
    if (o.glass === 'glassCommons') {
      const c = f.P((s0 + s1) / 2, (y0 + y1) / 2, 0);
      if (c[1] < 7.5 && HONORS_INT.hero(c[0], c[2])) {
        o = { ...o, glass: 'glassHero', frame: o.frame === 'bronze' ? 'heroFrame' : o.frame }; // near-black bronze mullions (web-4)
        const p0 = f.P(s0, 0, 0), p1 = f.P(s1, 0, 0);
        heroWins.push({ x0: Math.min(p0[0], p1[0]), x1: Math.max(p0[0], p1[0]), z0: Math.min(p0[2], p1[2]), z1: Math.max(p0[2], p1[2]), y0, y1 });
      }
    }
    return win0(f, s0, y0, s1, y1, o);
  };
  const R = (x0, x1, z0, z1, ax = 'z') => (ax === 'z'
    ? { c: [(x0 + x1) / 2, (z0 + z1) / 2], u: [0, 1], L: z1 - z0, W: x1 - x0 }
    : { c: [(x0 + x1) / 2, (z0 + z1) / 2], u: [1, 0], L: x1 - x0, W: z1 - z0 });
  const unit = (x, z) => { const l = Math.hypot(x, z); return [x / l, z / l]; };

  // ================================================================
  // 1. FACADE HELPER: punched residential windows, warm commons storefronts, downspouts
  // ================================================================
  // holes: extra wall holes [s0, y0, s1, y1]; wallGaps: s ranges another wall draws (no brick, no bands); bandGaps: no water table there
  function facade(f, o, { skip = [], pairs = false, y0 = 0, step = 3.3, ground = true, doors = [], warmGround = false, rhythm = null, downspouts = false, southService = false, holes: xh = [], wallGaps = [], bandGaps = [] } = {}) {
    const E = eaveOf(o), holes = [], wins = [];
    const free = (s0, s1) => !skip.some(([a, b]) => s1 > a - 0.3 && s0 < b + 0.3);
    if (f.L < 1.2) { k.wall('brickDeep', f, y0, E, BK); return; }

    if (rhythm) {
      // Custom asymmetric rhythm (e.g. HCRN 4-storey NW wing 3rd St face: single-single-paired-single-single + downspouts, photo 01!)
      const n = rhythm.length, bw = f.L / n;
      for (let i = 0; i < n; i++) {
        const c = bw * (i + 0.5), count = rhythm[i];
        if (downspouts && i > 0) k.slab('bronze', f, bw * i - 0.07, 0.05, bw * i + 0.07, E - 0.1, 0, 0.14);
        const offsets = count === 2 ? [-0.58, 0.58] : [0];
        for (const d of offsets) {
          const s0 = c + d - 0.46, s1 = c + d + 0.46;
          if (!free(s0, s1)) continue;
          for (let fl = 1; fl <= o.nf; fl++) {
            const yb = o.gf + o.fh * (fl - 1) + 0.82;
            holes.push([s0, yb, s1, yb + 1.78]);
            wins.push([s0, yb, s1, yb + 1.78, 1, false, 'glass']);
          }
        }
        if (ground) {
          const gw = Math.min(bw - 0.85, count === 2 ? 3.2 : 2.3);
          if (free(c - gw / 2, c + gw / 2)) {
            holes.push([c - gw / 2, 0.65, c + gw / 2, 3.55]);
            wins.push([c - gw / 2, 0.65, c + gw / 2, 3.55, count === 2 ? 3 : 2, false, 'glassCommons']);
          }
        }
      }
    } else if (southService) {
      // HCRS South gable end (photo 08): single - paired - single window columns on Levels 2..5, windowless brick ground floor!
      const cols = [
        [f.L * 0.22, 1.15, 1],
        [f.L * 0.50, 2.55, 2],
        [f.L * 0.78, 1.15, 1],
      ];
      for (const [c, w, nc] of cols) {
        for (let fl = 1; fl <= o.nf; fl++) {
          const yb = o.gf + o.fh * (fl - 1) + 0.82;
          holes.push([c - w / 2, yb, c + w / 2, yb + 1.80]);
          wins.push([c - w / 2, yb, c + w / 2, yb + 1.80, nc, false, 'glass']);
        }
      }
    } else if (pairs) {
      const n = Math.max(1, Math.floor(f.L / 4.6)), bw = f.L / n;
      for (let i = 0; i < n; i++) {
        const c = bw * (i + 0.5);
        if (i > 0) k.slab('brickDeep', f, bw * i - 0.30, 0.6, bw * i + 0.30, E - 0.3, 0, 0.14, BK);
        for (const d of [-0.67, 0.67]) {
          const s0 = c + d - 0.47, s1 = c + d + 0.47;
          if (!free(s0, s1)) continue;
          for (let fl = 0; fl <= o.nf; fl++) {
            const yb = fl ? o.gf + o.fh * (fl - 1) + 0.85 : 0.85, yt = fl ? yb + 1.75 : 3.25;
            holes.push([s0, yb, s1, yt]);
            wins.push([s0, yb, s1, yt, 1, false, fl === 0 ? 'glassCommons' : 'glass']);
          }
        }
      }
    } else {
      const n = Math.max(1, Math.round(f.L / step)), sp = f.L / n;
      for (let i = 0; i < n; i++) {
        const c = sp * (i + 0.5), w = 1.05;
        if (!free(c - w / 2, c + w / 2)) continue;
        for (let fl = 1; fl <= o.nf; fl++) {
          const yb = o.gf + o.fh * (fl - 1) + 0.85;
          holes.push([c - w / 2, yb, c + w / 2, yb + 1.75]);
          wins.push([c - w / 2, yb, c + w / 2, yb + 1.75, 1, false, 'glass']);
        }
        if (ground) {
          const gw = Math.min(sp - 0.65, warmGround ? 2.75 : 2.3);
          if (free(c - gw / 2, c + gw / 2)) {
            holes.push([c - gw / 2, 0.72, c + gw / 2, 3.85]);
            wins.push([c - gw / 2, 0.72, c + gw / 2, 3.85, warmGround ? 3 : 2, false, warmGround ? 'glassCommons' : 'glass']);
          }
        }
      }
    }
    for (const [s0, s1] of doors) {
      holes.push([s0, 0, s1, 3.0]);
      wins.push([s0, 0, s1, 3.0, 2, true, 'glassCommons']);
    }
    holes.push(...xh);
    if (!wallGaps.length) k.wall('brickDeep', f, y0, E, BK, holes);
    else for (const [a, b] of keep(f.L, wallGaps)) k.wall('brickDeep', k.sub(f, a, b), y0, E, BK, holes.map((h) => [h[0] - a, h[1], h[2] - a, h[3]]), 0, a);
    for (const w of wins) {
      k.win(f, w[0], w[1], w[2], w[3], {
        dep: 0.18, cols: w[4] || 1, rows: w[5] ? 1 : 2,
        rowsAt: w[4] >= 2 && !w[5] ? [w[3] - 0.72] : null,
        frame: 'bronze', sill: w[5] ? null : 'stone', lintel: 'stone', lintH: 0.22, glass: w[6] || 'glass',
      });
    }
    // Indiana limestone water table, ground belt course & eave frieze
    const ex = (a, b) => [a > 0 ? a : -0.03, b < f.L ? b : f.L + 0.03];
    for (const [a, b] of keep(f.L, [...wallGaps, ...bandGaps]).map(([a, b]) => ex(a, b))) k.slab('stone', f, a, Math.max(y0, 0), b, Math.max(y0, 0) + (southService ? 0.90 : 0.65), 0, 0.07, A);
    for (const [a, b] of keep(f.L, wallGaps).map(([a, b]) => ex(a, b))) k.slab('stone', f, a, o.gf - 0.05, b, o.gf + 0.30, 0, 0.10, A);
    k.slab('stone', f, -0.03, E - 0.55, f.L + 0.03, E - 0.22, 0, 0.09, A);
  }

  // ================================================================
  // 2. GLASS-BOX BAYS & MONUMENTAL 2-STOREY LIMESTONE NORTH PORTAL (photo 01 & 03)
  // ================================================================
  function glassBay(f, s0, s1, p, o, yTop, { base = 0, door = false } = {}) {
    const W = s1 - s0, fr = 0.42, P = f.P;
    const sub = k.sub(f, s0, s1, p);
    const fl = (i) => (i === 0 ? 0 : o.gf + o.fh * (i - 1));
    const yB = base ? fl(base) : 0;

    if (base === 2 && door) {
      // Monumental 2-storey smooth Indiana limestone North entrance portal with deep recessed porch & glowing pier sconces! (photo 01)
      const porchD = 2.0;
      const pierW = 1.25;
      // Two thick square Indiana limestone front portal piers (0..o.gf) + upper spandrel (o.gf..yB)
      k.slab('stone', f, s0, 0, s0 + pierW, yB, 0, p + 0.08, A);
      k.slab('stone', f, s1 - pierW, 0, s1, yB, 0, p + 0.08, A);
      // Horizontal limestone beam over porch + 2nd-floor large 3-lite limestone-framed window
      k.wall('stone', sub, o.gf - 0.35, yB, A, [[pierW - 0.15, o.gf + 0.35, W - pierW + 0.15, yB - 0.45]]);
      k.win(sub, pierW - 0.15, o.gf + 0.35, W - pierW + 0.15, yB - 0.45, { dep: 0.34, cols: 3, rowsAt: [yB - 1.2], frame: 'bronze', sill: 'stone', rev: 'stone', glass: 'glassCommons' });
      // Deep recessed warm-lit porch: back glazed entrance wall, stone ceiling soffit, floor apron
      // (the middle 2 of its 4 lites are the open entrance doors HONORS_INT.N1; their leaves stand open in the interior)
      const back = k.sub(f, s0 + pierW, s1 - pierW, p - porchD), gT = o.gf - 0.35, N1 = HONORS_INT.N1;
      const dS = [k.sAt(back, N1[0], back.a[1]), k.sAt(back, N1[1], back.a[1])].sort((a, b) => a - b);
      k.win(back, 0.05, 0.03, back.L - 0.05, gT, { dep: 0.15, colsAt: dS, rowsAt: [N1[2]], frame: 'bronze', sill: null, rev: 'stone', glass: '_skip' });
      const GH = k.b('glassHero');
      k.quad(GH, back, 0.05, 0.03, dS[0], gT, -0.15); k.quad(GH, back, dS[1], 0.03, back.L - 0.05, gT, -0.15); k.quad(GH, back, dS[0], N1[2], dS[1], gT, -0.15);
      // Porch ceiling & limestone soffit
      k.slab('stone', sub, pierW, o.gf - 0.42, W - pierW, o.gf - 0.30, -porchD, 0.06, A);
      // Vertical glowing white glass lantern sconces mounted on both front limestone piers! (photo 01)
      for (const sx of [pierW * 0.5, W - pierW * 0.5]) {
        k.slab('bronze', sub, sx - 0.12, 2.08, sx + 0.12, 2.74, 0.08, 0.14);
        k.slab('sconce', sub, sx - 0.09, 2.14, sx + 0.09, 2.68, 0.14, 0.22);
      }
      // Upper glass box limestone corner trim above 2nd floor
      k.slab('stone', f, s0, yB, s0 + fr, yTop, 0, p + 0.08, A);
      k.slab('stone', f, s1 - fr, yB, s1, yTop, 0, p + 0.08, A);
    } else {
      k.slab('stone', f, s0, 0, s0 + fr, yTop, 0, p + 0.08, A);
      k.slab('stone', f, s1 - fr, 0, s1, yTop, 0, p + 0.08, A);
      if (base) {
        k.wall('stone', sub, 0, yB, A, [[fr + 0.4, door ? 0 : 0.75, W - fr - 0.4, o.gf - 0.35]]);
        k.win(sub, fr + 0.4, door ? 0 : 0.75, W - fr - 0.4, o.gf - 0.35, { dep: 0.28, cols: 3, rowsAt: [2.65], frame: 'bronze', sill: null, rev: 'stone', glass: 'glassCommons' });
      }
    }

    // Upper 4-column dark-bronze curtain wall with pale off-white/cream metal spandrel bands (photo 01 & 03)
    const gT = yTop - 0.75;
    k.quad(k.b('glassBay'), sub, fr, yB, W - fr, gT, -0.10);
    // Crisp pale off-white/cream spandrel bands at every floor slab line!
    for (let i = Math.max(base, 1); i <= o.nf + 1; i++) {
      const y = fl(i);
      if (y >= gT) break;
      k.slab('spandrel', sub, fr, y - 0.38, W - fr, y + 0.38, -0.10, 0.04, A);
    }
    // 4-column dark-bronze mullion grid
    const nc = 4;
    for (let i = 0; i <= nc; i++) {
      const s = fr + ((W - 2 * fr) * i) / nc;
      k.slab('bronze', sub, s - 0.05, yB, s + 0.05, gT, -0.12, 0.03);
    }
    k.slab('stone', sub, 0, gT, W, yTop, -0.05, 0.08, A);

    // Glazed side returns of cantilevered bay
    for (const [s, sg] of [[s0, -1], [s1, 1]]) {
      const a = P(s, 0, 0), b = P(s, 0, p);
      let sf = k.face([a[0], a[2]], [b[0], b[2]]);
      if (sf.n[0] * f.t[0] * sg + sf.n[1] * f.t[1] * sg < 0) sf = k.face([b[0], b[2]], [a[0], a[2]]);
      const sideHoles = p > 1.0 ? [[0.25, yB + 0.15, sf.L - 0.25, gT - 0.15]] : [];
      if (base === 2 && door && p > 1.5) sideHoles.push([0.35, 0.05, sf.L - 0.45, o.gf - 0.45]);
      k.wall('stone', sf, 0, yTop, A, sideHoles);
      if (p > 1.0) {
        k.quad(k.b('glassBay'), sf, 0.25, yB + 0.15, sf.L - 0.25, gT - 0.15, -0.08);
        for (let i = Math.max(base, 1); i <= o.nf + 1; i++) {
          const y = fl(i);
          if (y >= gT) break;
          k.slab('spandrel', sf, 0.25, y - 0.38, sf.L - 0.25, y + 0.38, -0.08, 0.02, A);
        }
      }
      if (base === 2 && door && p > 1.5) k.quad(k.b('glassCommons'), sf, 0.35, 0.05, sf.L - 0.45, o.gf - 0.45, -0.12);
    }
    const c = [P(s0 - 0.08, 0, -0.5), P(s1 + 0.08, 0, -0.5), P(s1 + 0.08, 0, p + 0.14), P(s0 - 0.08, 0, p + 0.14)].map((q) => [q[0], q[2]]);
    k.prism('spandrel', c, yTop, yTop + 0.34, 1, { bottom: true });
    k.prism('glassBay', [P(s0, 0, 0), P(s1, 0, 0), P(s1, 0, p), P(s0, 0, p)].map((q) => [q[0], q[2]]), 0, yTop, 1, { far: true, top: false });
  }

  // ================================================================
  // 3. TWIN 3-BAY 1-STOREY INDIANA LIMESTONE BREEZEWAY PORTICOS (HCRN South & HCRS North, photo 07!)
  // ================================================================
  function breezewayPortico(f, s0, s1, proj = 3.2) {
    const W = s1 - s0, H1 = 4.45;
    const sub = k.sub(f, s0, s1, proj);
    const pierW = 0.78, bayW = (W - 4 * pierW) / 3;
    // 4 square smooth Indiana limestone colonnade piers forming 3 recessed entry bays (photo 07)
    for (let i = 0; i < 4; i++) {
      const px0 = i * (pierW + bayW), px1 = px0 + pierW;
      k.slab('stone', sub, px0, 0, px1, H1 - 0.95, -0.65, 0.06, A);
    }
    // Tall smooth Indiana limestone entablature / fascia across all 3 bays + coping cap
    k.slab('stone', sub, -0.08, H1 - 0.95, W + 0.08, H1, -proj - 0.1, 0.10, A);
    k.slab('stone', sub, -0.14, H1, W + 0.14, H1 + 0.22, -proj - 0.1, 0.16, A);
    // Side walls of portico box
    for (const [ss, sg] of [[s0, -1], [s1, 1]]) {
      const a = f.P(ss, 0, 0), b = f.P(ss, 0, proj);
      let sf = k.face([a[0], a[2]], [b[0], b[2]]);
      if (sf.n[0] * f.t[0] * sg + sf.n[1] * f.t[1] * sg < 0) sf = k.face([b[0], b[2]], [a[0], a[2]]);
      k.wall('stone', sf, 0, H1, A, [[0.5, 0.1, sf.L - 0.65, H1 - 0.95]]);
      k.win(sf, 0.5, 0.1, sf.L - 0.65, H1 - 0.95, { dep: 0.18, cols: 2, rows: 1, frame: 'bronze', sill: null, rev: 'stone', glass: 'glassCommons' });
    }
    // Recessed dark-bronze glazed entrance storefront & double doors set back inside the 3-bay portico
    const back = k.sub(f, s0 + 0.3, s1 - 0.3, proj - 1.35);
    k.win(back, 0, 0.03, back.L, H1 - 0.95, { dep: 0.14, cols: 6, rowsAt: [2.45], frame: 'bronze', sill: null, rev: 'stone', glass: 'glassCommons' });
    // Glowing recessed portico ceiling soffit
    k.slab('spandrel', sub, 0, H1 - 1.0, W, H1 - 0.94, -1.35, 0.04, A);
    // Flat roof over portico
    k.flat('roofFlat', [f.P(s0, 0, 0), f.P(s1, 0, 0), f.P(s1, 0, proj), f.P(s0, 0, proj)].map((q) => [q[0], q[2]]), H1 + 0.05, 0.3);
  }

  // ================================================================
  // 4. SECTION HELPER (Wings)
  // ================================================================
  function section(r, o, { ends = ['gable', 'gable'], sides = [{}, {}, {}, {}], dormers = null, top = Infinity }) {
    const E = eaveOf(o), ring = k.rring(r);
    for (let i = 0; i < 4; i++) {
      if (!sides[i]) continue;
      const f = k.face(ring[i], ring[(i + 1) % 4], ring);
      facade(f, o, sides[i]);
    }
    const rf = k.roof(r, { eave: E, pitch: o.pitch, ends, top, ov: 0.5, gov: 0.3, wall: 'brickDeep', wallK: BK, fascia: 'dark', mat: 'shingle' });
    if (dormers) {
      for (const sb of [-1, 1]) {
        const ds = dormers[sb < 0 ? 0 : 1];
        if (!ds) continue;
        for (const a of ds) k.dormer(r, rf, sb, a, dormers.w || 2.5, { eave: E, wh: 1.45, set: 0.85, clad: 'dark', cap: 'shingle', win: { frame: 'bronze', glass: 'glass' } });
      }
    }
    k.prism('brickDeep', ring, 0, E, BK, { far: true, top: false });
    return { E, rf, ring };
  }
  const along = (L, step, skip = []) => {
    const out = [];
    for (let a = -L / 2 + step / 2 + 1; a < L / 2 - 1; a += step) if (!skip.some(([p, q]) => a > p - 1.6 && a < q + 1.6)) out.push(a);
    return out;
  };

  // ================================================================
  // 5. HCRN (NORTH COMPLEX)
  // ================================================================
  const EB = eaveOf(BAR);
  {
    const r = R(-472.2, -450.0, 16.2, 93.8), L = r.L;
    const bayZ = [[24.5, 30.9], [51.7, 58.1], [78.9, 85.3]];
    const ring = k.rring(r), fE = k.face(ring[2], ring[3], ring), fW = k.face(ring[0], ring[1], ring);
    const east = fE.n[0] > 0 ? fE : fW, west = east === fE ? fW : fE;
    const sk = (f, zs) => zs.map(([z0, z1]) => [k.sAt(f, f.a[0], z0), k.sAt(f, f.a[0], z1)].sort((a, b) => a - b));
    const nF = k.face(ring[3], ring[0], ring), sF = k.face(ring[1], ring[2], ring);

    // East Russell St face with warm-lit ground-floor commons storefronts (photo 02 & 03!)
    facade(east, BAR, { skip: sk(east, bayZ), warmGround: true });
    // West courtyard face: skip wings AND skip double-height Honors Great Hall curtain wall (z: 40..68, lobby-notes.md!)
    const greatHallS = sk(west, [[40.0, 68.0]])[0];
    // (the wing-end walls and the Great Hall wall below draw those stretches themselves)
    facade(west, BAR, { skip: sk(west, [[19.0, 34.5], [40.0, 68.0], [75.5, 91.0]]), wallGaps: sk(west, [[19.0, 34.5], [40.0, 68.0], [75.5, 91.0]]) });
    // Double-height Honors Great Hall 4-bay glazed curtain wall overlooking West courtyard! (honors-web-3.jpg)
    {
      const ghF = k.sub(west, greatHallS[0], greatHallS[1]);
      // Upper dorm floors (Levels 3..6) above Great Hall double-height volume (y = 7.6..EB)
      const ghHoles = [];
      const nW = 8, sp = ghF.L / nW;
      for (let i = 0; i < nW; i++) {
        const c = sp * (i + 0.5);
        for (let fl = 2; fl <= BAR.nf; fl++) {
          const yb = BAR.gf + BAR.fh * (fl - 1) + 0.85;
          ghHoles.push([c - 0.52, yb, c + 0.52, yb + 1.75]);
        }
      }
      k.wall('brickDeep', ghF, 7.6, EB, BK, ghHoles);
      for (const h of ghHoles) k.win(ghF, h[0], h[1], h[2], h[3], { dep: 0.18, cols: 1, rows: 2, frame: 'bronze', sill: 'stone', lintel: 'stone', glass: 'glass' });
      // 4 massive double-height (0.05..7.5 m) warm-lit glazed Great Hall bays framed in limestone & brick piers!
      const bW = ghF.L / 4;
      k.wall('brickDeep', ghF, 0, 7.6, BK, [0, 1, 2, 3].map((i) => [i * bW + 0.55, 0.05, (i + 1) * bW - 0.55, 7.25]));
      const W1 = HONORS_INT.W1;
      for (let i = 0; i < 4; i++) {
        const a = i * bW + 0.55, b = (i + 1) * bW - 0.55, door = Math.abs(ghF.P((a + b) / 2, 0, 0)[2] - (W1[0] + W1[1]) / 2) < 1;
        k.win(ghF, a, 0.05, b, 7.25, { dep: 0.28, cols: 3, rowsAt: [W1[2], 5.2], frame: 'bronze', sill: null, lintel: 'stone', rev: 'stone', glass: door ? '_skip' : 'glassCommons' });
        if (door) { // bay 3: its lower middle lite is the open courtyard door pair (HONORS_INT.W1)
          const cs = [a, a + (b - a) / 3, a + (2 * (b - a)) / 3, b], rs = [0.05, W1[2], 5.2, 7.25];
          for (let j = 0; j < 3; j++) for (let r = 0; r < 3; r++) if (j !== 1 || r) k.quad(k.b('glassHero'), ghF, cs[j], rs[r], cs[j + 1], rs[r + 1], -0.28);
        }
      }
      k.slab('stone', ghF, -0.05, 7.35, ghF.L + 0.05, 7.75, 0, 0.14, A);
    }
    // West wall behind wings
    for (const [z0, z1] of [[19.0, 34.5], [75.5, 91.0]]) {
      const f = k.sub(west, ...[k.sAt(west, west.a[0], z0), k.sAt(west, west.a[0], z1)].sort((a, b) => a - b));
      const cd = z0 < 50 ? [[k.sAt(f, f.a[0], HONORS_INT.CD[0]), k.sAt(f, f.a[0], HONORS_INT.CD[1])].sort((a, b) => a - b)] : []; // lobby -> corridor opening
      k.wall('brickDeep', f, 0, EB, BK, cd.map(([a, b]) => [a, 0, b, HONORS_INT.CD[2]]));
    }

    // North 3rd St gable face: monumental 2-storey limestone portal + 4-storey glass bay + offset vertical limestone pier (photo 01)
    const nS = [k.sAt(nF, -464.3, nF.a[1]), k.sAt(nF, -457.2, nF.a[1])].sort((a, b) => a - b);
    const nP = [k.sAt(nF, HONORS_INT.PORTAL[0], nF.a[1]), k.sAt(nF, HONORS_INT.PORTAL[1], nF.a[1])].sort((a, b) => a - b); // portal -> lobby
    facade(nF, BAR, { skip: [[nS[0] - 0.3, nS[1] + 2.2]], step: 3.6, warmGround: true, holes: [[nP[0], 0, nP[1], HONORS_INT.PORTAL[2]]], bandGaps: [nP] });
    // South gable face facing central breezeway: upper dorm windows over 1-storey 3-bay limestone entrance portico (photo 07!)
    const sS = [k.sAt(sF, -465.4, sF.a[1]), k.sAt(sF, -455.2, sF.a[1])].sort((a, b) => a - b);
    facade(sF, BAR, { ground: false, step: 3.6 });
    breezewayPortico(sF, sS[0], sS[1], 5.6);

    const rf = k.roof(r, { eave: EB, pitch: BAR.pitch, ends: ['gable', 'gable'], ov: 0.5, gov: 0.35, wall: 'brickDeep', wallK: BK, fascia: 'stone', mat: 'shingle' });
    k.prism('brickDeep', ring, 0, EB, BK, { far: true, top: false });
    const aZ = (z) => z - r.c[1];
    const eastSb = east === fE ? 1 : -1;
    for (const sb of [-1, 1]) {
      const sk2 = (sb === eastSb ? bayZ : []).map(([a, b]) => [aZ(a), aZ(b)]);
      for (const a of along(L, 5.6, sk2)) k.dormer(r, rf, sb, a, 2.5, { eave: EB, wh: 1.45, set: 0.9, clad: 'dark', cap: 'shingle', win: { frame: 'bronze', glass: 'glass' } });
    }
    for (const [z0, z1] of bayZ) {
      const s = [k.sAt(east, east.a[0], z0), k.sAt(east, east.a[0], z1)].sort((a, b) => a - b);
      glassBay(east, s[0], s[1], 0.85, BAR, EB + 2.6);
    }
    glassBay(nF, nS[0], nS[1], 2.75, BAR, EB + 3.0, { base: 2, door: true });
    // Offset tall vertical Indiana limestone panel pier strip west of North portal bay (photo 01)
    k.slab('stone', nF, nS[1], 0, nS[1] + 2.1, EB - 0.6, 0, 0.32, A);

    // Smooth Indiana limestone gable parapet coping on both ends
    for (const e of [-1, 1]) {
      const tn = rf.tn, W2 = r.W / 2;
      for (const sb of [-1, 1]) {
        const p0 = k.rpt(r, e * (L / 2 + 0.2), sb * (W2 + 0.35)), p1 = k.rpt(r, e * (L / 2 + 0.2), 0);
        const y0 = EB - 0.2, y1 = EB + W2 * tn + 0.25;
        k.b('stone').q([p0[0], y0, p0[1]], [p1[0], y1, p1[1]], [p1[0], y1 + 0.48, p1[1]], [p0[0], y0 + 0.48, p0[1]]);
      }
    }
  }

  // HCRN 4-Storey NW Wing (3rd St face: single-single-paired-single-single rhythm + dark-bronze downspouts + 3 flat double dormers, photo 01!)
  {
    const r = R(-497.5, -472.2, 19.6, 33.9, 'x');
    const nwDormers = [-7.8, 0, 7.8]; // exactly 3 dark-grey flat-roofed double dormers (photo 01)
    section(r, WING, {
      ends: ['hip', 'gable'],
      sides: [{ rhythm: [1, 1, 2, 1, 1], downspouts: true }, null, { pairs: true }, null],
      dormers: { 0: nwDormers, 1: nwDormers, w: 3.1 },
    });
    const u = unit(-0.693, 0.721), E = [-506.45, 39.55], Ld = 20.5;
    const rd = { c: [E[0] - (u[0] * Ld) / 2, E[1] - (u[1] * Ld) / 2], u, L: Ld, W: 14.6 };
    section(rd, WING, { ends: ['hip', 'hip'], sides: [{ pairs: true }, { pairs: true }, { pairs: true }, null], dormers: { 0: along(Ld, 6.2), 1: along(Ld, 6.2), w: 2.4 } });
  }
  // HCRN 4-Storey SW Wing
  {
    const r = R(-496.9, -472.2, 76.0, 90.5, 'x');
    section(r, WING, { ends: ['hip', 'gable'], sides: [{ pairs: true }, null, { pairs: true }, null], dormers: { 0: along(r.L, 6.5), 1: along(r.L, 6.5), w: 2.5 } });
    const u = unit(-0.705, -0.709), E = [-506.9, 67.9], Ld = 23.0;
    const rd = { c: [E[0] - (u[0] * Ld) / 2, E[1] - (u[1] * Ld) / 2], u, L: Ld, W: 14.5 };
    section(rd, WING, { ends: ['hip', 'hip'], sides: [{ pairs: true }, { pairs: true }, { pairs: true }, null], dormers: { 0: along(Ld, 6.2), 1: along(Ld, 6.2), w: 2.4 } });
  }

  // ================================================================
  // 6. HCRS (SOUTH COMPLEX) + TWIN BREEZEWAY PORTICO + SOUTH COVERED LOADING DOCK (photo 04, 07, 08)
  // ================================================================
  const gableBar = (r, { nPortico = null, eBays = [], wBays = [], ends = ['gable', 'gable'], hide = [], southService = false }) => {
    const ring = k.rring(r), L = r.L, fs = [0, 1, 2, 3].map((i) => k.face(ring[i], ring[(i + 1) % 4], ring));
    const east = fs[0].n[0] > 0.5 ? fs[0] : fs[2], west = east === fs[0] ? fs[2] : fs[0], nF = fs[3], sF = fs[1];
    const zs = (f, list) => list.map(([z0, z1]) => [k.sAt(f, f.a[0], z0), k.sAt(f, f.a[0], z1)].sort((a, b) => a - b));
    const xs = (f, x0, x1) => [k.sAt(f, x0, f.a[1]), k.sAt(f, x1, f.a[1])].sort((a, b) => a - b);
    if (!hide.includes('e')) facade(east, BAR, { skip: zs(east, eBays), warmGround: true });
    if (!hide.includes('w')) facade(west, BAR, { skip: zs(west, wBays) });
    if (!hide.includes('n')) facade(nF, BAR, { ground: !nPortico, step: 3.6 });
    if (!hide.includes('s')) facade(sF, BAR, { step: 3.6, southService });
    const rf = k.roof(r, { eave: EB, pitch: BAR.pitch, ends, ov: 0.5, gov: 0.35, wall: 'brickDeep', wallK: BK, fascia: 'stone', mat: 'shingle' });
    k.prism('brickDeep', ring, 0, EB, BK, { far: true, top: false });
    const eastSb = east === fs[2] ? 1 : -1;
    for (const sb of [-1, 1]) {
      const sk2 = (sb === eastSb ? eBays : wBays).map(([a, b]) => [a - r.c[1], b - r.c[1]]);
      for (const a of along(L, 5.6, sk2)) k.dormer(r, rf, sb, a, 2.5, { eave: EB, wh: 1.45, set: 0.9, clad: 'dark', cap: 'shingle', win: { frame: 'bronze', glass: 'glass' } });
    }
    for (const [z0, z1] of eBays) { const s = zs(east, [[z0, z1]])[0]; glassBay(east, s[0], s[1], 0.85, BAR, EB + 2.6); }
    for (const [z0, z1] of wBays) { const s = zs(west, [[z0, z1]])[0]; glassBay(west, s[0], s[1], 0.75, BAR, EB + 2.6); }
    if (nPortico) { const s = xs(nF, nPortico[0], nPortico[1]); breezewayPortico(nF, s[0], s[1], nPortico[2]); }
    for (const e of [-1, 1]) {
      if (ends[e < 0 ? 0 : 1] !== 'gable') continue;
      const W2 = r.W / 2;
      for (const sb of [-1, 1]) {
        const p0 = k.rpt(r, e * (L / 2 + 0.2), sb * (W2 + 0.35)), p1 = k.rpt(r, e * (L / 2 + 0.2), 0);
        const y0 = EB - 0.2, y1 = EB + W2 * rf.tn + 0.25;
        k.b('stone').q([p0[0], y0, p0[1]], [p1[0], y1, p1[1]], [p1[0], y1 + 0.48, p1[1]], [p0[0], y0 + 0.48, p0[1]]);
      }
    }
  };
  // HCRS North bar with matching 1-storey 3-bay limestone breezeway portico facing HCRN South! (photo 07)
  gableBar(R(-470.8, -449.7, 127.2, 158.5), { nPortico: [-465.5, -455.3, 6.2], eBays: [[135.5, 142.0]], wBays: [] });
  k.prism('brickDeep', [[-472.8, 133.5], [-470.75, 133.5], [-470.75, 150.2], [-472.8, 150.2]], 0, EB - 0.4, BK, { far: false });
  {
    const f = k.face([-472.8, 133.5], [-472.8, 150.2]);
    const o = f.n[0] < 0 ? f : k.face([-472.8, 150.2], [-472.8, 133.5]);
    facade(o, BAR, {});
    k.flat('roofFlat', [[-472.8, 133.5], [-470.75, 133.5], [-470.75, 150.2], [-472.8, 150.2]], EB - 0.4, 0.3);
  }
  gableBar(R(-466.0, -444.9, 158.5, 204.2), { eBays: [[181.2, 185.8]], wBays: [[166.8, 173.1], [193.8, 200.5]], ends: ['gable', 'gable'] });
  gableBar(R(-470.6, -448.9, 204.0, 214.3), { ends: ['gable', 'gable'], hide: ['n'], southService: true });

  // HCRS South 1-storey precast-fascia covered loading dock canopy at SW corner (photo 08!)
  {
    const dx0 = -476.8, dx1 = -470.5, dz0 = 205.8, dz1 = 213.6;
    // Deep precast-fascia cantilevered dock roof (y = 3.75..4.65 m)
    k.box('precast', dx0, 3.75, dz0, dx1, 4.65, dz1);
    k.box('dark', dx0 + 0.1, 3.68, dz0 + 0.1, dx1, 3.75, dz1 - 0.1); // recessed shadow soffit
    // Back brick/concrete dock wall & steel support columns
    k.box('brickDeep', dx0, 0, dz0, dx1, 3.75, dz0 + 0.45, BK);
    k.box('dark', dx0 + 0.6, 0, dz0 + 0.45, dx1 - 0.4, 3.1, dz0 + 0.65); // roll-up loading bay door
    k.box('precast', dx0, 0, dz1 - 0.65, dx0 + 0.65, 3.75, dz1); // SW pier
    // Concrete service court pad & black protective bollards (photo 08)
    k.flat('walk', [[-478.0, 213.6], [-449.0, 213.6], [-449.0, 222.0], [-478.0, 222.0]], 0.035, 0.25);
    for (const [bx, bz] of [[-461.2, 216.2], [-459.4, 216.2], [-457.6, 216.2], [-455.8, 216.2], [-476.2, 215.2]]) {
      k.bollard(bx, bz, 0.92);
    }
  }

  // ================================================================
  // 7. SITE: MONUMENT SIGN, WALKABLE CENTRAL BREEZEWAY + 4 BOLLARDS, WEST COURTYARD FIRE PIT
  // ================================================================
  // 3rd / Russell Corner Monument Sign Wall — "HONORS COLLEGE AND RESIDENCES" (photo 03!)
  {
    const a = [-454.0, 8.9], b = [-444.2, 8.9];
    const f = k.face(b, a);
    const o = f.n[1] < 0 ? f : k.face(a, b);
    k.prism('brickDeep', [[a[0], a[1] - 0.26], [b[0], b[1] - 0.26], [b[0], b[1] + 0.26], [a[0], a[1] + 0.26]], 0, 1.08, BK);
    k.prism('stone', [[a[0] - 0.10, a[1] - 0.34], [b[0] + 0.10, b[1] - 0.34], [b[0] + 0.10, b[1] + 0.34], [a[0] - 0.10, a[1] + 0.34]], 1.08, 1.26, A, { bottom: true });
    const p = o.P(o.L / 2, 0.66, 0.28);
    k.sign('HONORS COLLEGE AND RESIDENCES', {
      x: p[0], y: p[1], z: p[2], n: o.n, w: 8.6,
      opts: { font: 'bold 104px "Trajan Pro", Georgia, serif', color: '#ede7da', spacing: 10, h: 148 },
    });
    // Low limestone seat wall & bike racks at 3rd & Russell plaza (photo 03)
    k.box('stone', -470.5, 0, 10.6, -464.8, 0.56, 11.2, A);
    k.bikeRack(-476.5, 13.8, 1, 0, 5, 0.8);
  }

  // Walkable Central E-W Pedestrian Breezeway Plaza (z: 100.1..120.8, x: -475..-442, photo 07!)
  k.flat('walk', [[-474.0, 100.2], [-442.5, 100.2], [-442.5, 120.7], [-474.0, 120.7]], 0.035, 0.25);
  // Signature red-brick accent pavement bands across the concrete breezeway (photo 07)
  for (const bx of [-447.8, -459.5, -470.2]) {
    k.flat('brickBand', [[bx - 0.45, 102.5], [bx + 0.45, 102.5], [bx + 0.45, 118.4], [bx - 0.45, 118.4]], 0.042, 0.5);
  }
  // 4 black steel security bollards gating the Russell St entrance to the central breezeway (photo 07!)
  for (const bz of [104.5, 108.5, 112.5, 116.5]) k.bollard(-443.8, bz, 0.96, 0.095);
  // Low Indiana limestone planter/seat walls flanking both sides of the breezeway (leaving central 11 m walk completely clear!)
  k.box('stone', -452.5, 0, 101.0, -445.5, 0.62, 103.6, A);
  k.box('shrub', -452.1, 0.62, 101.4, -445.9, 1.05, 103.2);
  k.box('stone', -452.5, 0, 117.3, -445.5, 0.62, 119.9, A);
  k.box('shrub', -452.1, 0.62, 117.7, -445.9, 1.05, 119.5);
  k.bikeRack(-468.5, 103.2, 1, 0, 5, 0.78);

  // North 3rd St entry walk & West Courtyard circular fire-pit plaza + curved walks (photo 05 & lobby-notes.md)
  k.flat('walk', [[-465.0, 8.6], [-456.5, 8.6], [-456.5, 13.35], [-465.0, 13.35]], 0.035);
  {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const a = -Math.PI / 2 + (i / 24) * Math.PI;
      pts.push([-474.5 - 18 * Math.cos(a), 55 + 18 * Math.sin(a)]);
    }
    k.ribbonQ('walk', pts, 2.4, 0.035);
  }
  // West courtyard circular patio with stone fire-pit ring + warm ember glow + curved limestone benches
  {
    const ring = [];
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; ring.push([-482 + Math.cos(a) * 5.2, 54 + Math.sin(a) * 5.2]); }
    k.flat('pave', ring, 0.04, 0.25);
    k.cyl('stone', -482, 54, 1.35, 0.04, 0.56, 16);
    k.cyl('ember', -482, 54, 0.92, 0.56, 0.64, 12); // glowing courtyard fire pit
    for (const [bx, bz] of [[-482, 50.2], [-482, 57.8]]) k.box('stone', bx - 1.6, 0.04, bz - 0.35, bx + 1.6, 0.52, bz + 0.35, A);
  }
  k.ribbonQ('walk', [[-482, 49], [-482, 37]], 2.0, 0.035);
  k.ribbonQ('walk', [[-482, 59], [-482, 73]], 2.0, 0.035);
  k.ribbonQ('walk', [[-477, (HONORS_INT.W1[0] + HONORS_INT.W1[1]) / 2], [-472.3, (HONORS_INT.W1[0] + HONORS_INT.W1[1]) / 2]], 2.6, 0.035); // to the courtyard doors
  for (const [x, z] of [[-466.5, 9.5], [-455.0, 9.5], [-443.0, 40], [-443.0, 75], [-443.0, 102.0], [-443.0, 118.8], [-443.0, 150], [-443.0, 190]]) k.lamp(x, z, 4.2);

  delete k.B._skip;
  const { group, near, tris, trisFar, draws, drawsFar } = k.finish(ID, [-470, 110], 260);
  const hero = near.children.filter((m) => m.isMesh && m.material === glassHero);
  for (const m of hero) { m.castShadow = false; m.renderOrder = 2; }

  // interior: lazy meshes, eager colliders. RN's prism is split around the lobby, the Great Hall and the corridor slot, whose
  // shells (walls, upper floors) the interior's colliders carry; footprints keeps the OSM massing dropped.
  const int = honorsInterior({ brick: M.brickDeep, glass: heroClear, wins: heroWins });
  // the loader lifts this sprawling module by the median terrain on its bbox outline and does not flatten under it; the ground
  // around HCRN stands ~0.2 m above the ground floor, so sink the terrain under the interior rooms below their floor slab
  const T = G.terrain;
  if (T && T.flattenPoly && !T.flat) for (const p of int.pads) {
    let lo = Infinity; const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 1) lo = Math.min(lo, T.heightAt(x, z));
    T.flattenPoly(p, lo - 0.6, 0.25);
  }
  const NW = [...RN.slice(0, 8), [-472.2, 33.85], [-472.2, 28.0], [-486.2, 28.0], [-486.2, 25.5], [-472.2, 25.5], [-472.2, 19.6], ...RN.slice(67)];
  const SW = [[-472.2, 76.0], ...RN.slice(15, 28), [-472.2, 87.7]];
  const BAR_S = [[-472.2, 68.05], [-472.2, 93.8], [-465.4, 93.8], [-465.4, 99.4], [-455.2, 99.4], [-455.2, 93.8], [-450.0, 93.8], [-450.0, 85.3], [-449.1, 85.3], [-449.1, 78.9], [-450.0, 78.9], [-450.0, 68.05]];
  let clearOn = false;
  return {
    id: ID, replaces: ['way/470285119', 'way/518434567'], group, footprints: [RN, RS],
    solids: [NW, SW, BAR_S, RS, ...int.solids], boxes: int.boxes, interiorBoxes: int.interiorBoxes, lights: int.lights, navOpen: int.navOpen,
    interior: int.interior, noGrass: int.noGrass, clear: [RN, RS], stats: { tris, trisFar, draws, drawsFar },
    update() { // hero windows: clear glass while the interior is shown (the loader owns its visibility), parallax rooms otherwise
      const on = !!(int.group && int.group.visible && int.group.parent);
      if (on === clearOn) return;
      clearOn = on;
      for (const m of hero) m.material = on ? heroClear : glassHero;
    },
  };
}
