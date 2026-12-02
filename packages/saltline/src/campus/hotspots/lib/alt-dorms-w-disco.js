// Shared helpers for the Discovery Park hotspots (birck.js, bindley.js, discovery-fountain.js), team dorms-w. Lives in lib/ so the
// hotspot glob skips it. Built on the g5 kit (K = kit(id, mats)):
//  - canvas materials: silver aluminium rainscreen panels with strong joints (3 m tile), rusted weathering-steel tiles, chain-link fence
//  - skin(K, pieces): flat-roofed panel pieces with ribbon-window groups laid per free run of wall, rounded pilasters, glass curtain pieces,
//    typed openings (door / steel / dock / louvre from the ag-west pieceKit) and far quads
//  - site props: modern pole lamps, chain-link fences, lattice exhaust stacks, rust sign walls with lettering
//  - DISCO_TREES: campus trees (data/campus.json) around Discovery Park, replanted by each module inside its `clear`
import { DoubleSide } from 'three';
import { std, rng } from './common.js';
import { canvasTex, tube } from './g7-extras-kit.js';
import { farTex } from './g5-farwest-kit.js';
import { pieceKit, ringDist } from './alt-dorms-w-ag-west.js';

export const NOTREES = typeof location !== 'undefined' && /[?&]notrees=1/.test(location.search);
const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

export const DISCO_TREES = [[-761.4, 582.2], [-760.9, 568.7], [-740.7, 566.8], [-739.9, 577.0], [-735.0, 573.4], [-735.8, 569.2], [-736.2, 565.3], [-735.4, 562.6], [-770.7, 561.3], [-770.6, 555.2], [-771.0, 545.1], [-770.6, 533.4], [-744.6, 542.1], [-744.9, 530.3], [-746.8, 518.0], [-748.0, 506.8], [-749.7, 494.3], [-751.3, 481.6], [-752.6, 470.7], [-770.6, 478.2], [-770.2, 490.5], [-770.5, 501.9], [-770.7, 514.8], [-754.8, 456.9], [-755.3, 451.3], [-857.0, 452.1], [-844.8, 450.8], [-864.0, 453.1], [-873.9, 453.9], [-832.0, 480.0], [-827.0, 479.1], [-819.5, 478.9], [-820.5, 483.5], [-826.7, 484.7], [-831.8, 485.6], [-818.6, 489.9], [-830.8, 491.9], [-830.9, 498.0], [-826.3, 496.5], [-818.6, 496.7], [-853.9, 599.4], [-892.5, 561.6], [-891.3, 566.4], [-886.6, 572.1], [-880.6, 577.3], [-874.9, 578.3], [-869.7, 578.8], [-877.1, 568.2], [-870.7, 560.9], [-865.7, 562.4], [-860.5, 563.0], [-830.2, 585.8], [-823.5, 585.3], [-801.6, 572.8], [-797.6, 572.8], [-791.9, 575.6], [-770.4, 590.0], [-770.4, 581.1], [-770.6, 597.2], [-762.7, 594.1], [-739.4, 587.9], [-737.5, 555.2], [-737.7, 550.8], [-735.1, 549.9], [-735.3, 546.5], [-738.2, 547.4], [-880.2, 561.7], [-886.5, 562.0], [-885.9, 566.5], [-842.3, 574.3], [-932.5, 577.2], [-932.4, 572.5], [-931.9, 567.0], [-961.8, 571.7], [-944.5, 453.7], [-932.4, 452.0], [-923.5, 449.4], [-918.8, 460.0], [-922.5, 460.6], [-928.2, 461.0], [-934.8, 461.6], [-947.2, 463.1], [-967.3, 467.2], [-956.8, 488.0], [-957.4, 481.9], [-955.6, 500.2], [-953.4, 510.5], [-885.1, 446.4], [-858.3, 435.3], [-801.2, 436.5], [-793.6, 435.3], [-750.2, 426.0], [-749.5, 429.2], [-747.3, 425.8], [-745.1, 425.1], [-741.3, 424.8], [-743.6, 437.8], [-739.3, 437.4], [-969.7, 455.2], [-982.3, 456.8], [-981.4, 418.8], [-960.1, 428.3], [-943.3, 428.2], [-852.1, 411.3], [-885.5, 396.6], [-885.5, 419.5], [-807.7, 555.6], [-799.6, 555.4], [-807.6, 576.3], [-802.9, 584.9], [-816.4, 579.9], [-784.7, 594.5], [-784.4, 583.0]];

// campus trees inside `clear`, clear of every `avoid` ring by gap and of `drop` circles [[x,z,r]], plus `extra` [[x,z,sp,scale]]
export function replantD(K, clear, avoid = [], { gap = 2.5, drop = [], extra = [], paths = [] } = {}) {
  const ok = ([x, z]) => K.inPoly(x, z, clear) && !avoid.some((r) => K.inPoly(x, z, r) || ringDist(x, z, r) < gap) && !drop.some(([a, b, rr]) => Math.hypot(x - a, z - b) < (rr ?? 1.5)) && !paths.some((p) => K.distPath(x, z, p) < 1.6);
  return [...DISCO_TREES.filter(ok), ...extra];
}

// silver aluminium rainscreen (cb125-*, cm-BRK-Wiki2): 3 x 3 m tile of 1.5 m wide x 0.75 m tall panels; dark open joints with a lit lower
// lip, a slight tone shift panel to panel and faint vertical streaks
export function silverTex(base = [138, 143, 148], seed = 3) {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(seed), pw = w / 2, ph = h / 4;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
      const k = 0.94 + R() * 0.1; g.fillStyle = `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`; g.fillRect(i * pw, j * ph, pw, ph);
      const gr = g.createLinearGradient(0, j * ph, 0, (j + 1) * ph); gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.05)'); g.fillStyle = gr; g.fillRect(i * pw, j * ph, pw, ph);
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.025)' : 'rgba(255,255,255,.03)'; g.fillRect(R() * w, 0, 2 + R() * 5, h); }
    for (let j = 0; j < 4; j++) { const y = j * ph; g.fillStyle = 'rgba(28,30,33,.85)'; g.fillRect(0, y, w, 6); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(0, y + 6, w, 3); }
    for (let i = 0; i < 2; i++) { const x = i * pw; g.fillStyle = 'rgba(28,30,33,.8)'; g.fillRect(x, 0, 5, h); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 5, 0, 2, h); }
  });
}
// weathering-steel tiles (cb125-4, cm-BRK-Wiki2): 6 m x 4.8 m tile of 1.2 x 0.8 m plates in mottled rust, copper and umber
export function rustTex(seed = 7) {
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(seed), cols = ['#6e3220', '#7c3a22', '#5a2a1c', '#8a4628', '#64301f', '#924e2c', '#4e261a', '#7a4430'], cw = w / 5, ch = h / 6;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) {
      g.fillStyle = cols[Math.floor(R() * cols.length)]; g.fillRect(i * cw, j * ch, cw, ch);
      for (let k = 0; k < 40; k++) { g.fillStyle = R() < 0.5 ? 'rgba(20,8,4,.12)' : 'rgba(190,110,60,.10)'; const r = 2 + R() * 9; g.beginPath(); g.arc(i * cw + R() * cw, j * ch + R() * ch, r, 0, 6.283); g.fill(); }
      g.fillStyle = 'rgba(20,10,6,.6)'; g.fillRect(i * cw, j * ch, cw, 3); g.fillRect(i * cw, j * ch, 3, ch);
    }
  });
}
// chain-link mesh, alpha cut-out (0.6 m tile)
export function fenceTex() {
  return canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(150,154,158,1)'; g.lineWidth = 2.2;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * w, 0); g.lineTo(i * w + w, h); g.stroke(); g.beginPath(); g.moveTo(i * w + w, 0); g.lineTo(i * w, h); g.stroke(); }
    for (const x of [w / 2]) { g.beginPath(); g.moveTo(x - w / 2, 0); g.lineTo(x + w / 2, h); g.stroke(); g.beginPath(); g.moveTo(x + w / 2, 0); g.lineTo(x - w / 2, h); g.stroke(); }
  });
}
// lettering card: light text on a transparent ground (sign walls); returns a material
export function letterMat(lines, { w = 1024, h = 256, font = 'bold 120px Helvetica, Arial, sans-serif', color = '#e8e2d4', glow = 0 } = {}) {
  const t = canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(([txt, f, y]) => { g.font = f ?? font; g.fillText(txt, w / 2, y * h); });
  }, { repeat: false });
  return std({ map: t, transparent: true, alphaTest: 0.3, roughness: 0.6, emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? t : null, emissiveIntensity: glow, ...POFF });
}

export const discoMats = () => ({
  silver: std({ map: silverTex(), roughness: 0.48, metalness: 0.3 }),
  silverL: std({ map: silverTex([160, 165, 170], 5), roughness: 0.45, metalness: 0.3 }), // paler panel (Bindley)
  pil: std({ color: 0x969ba0, roughness: 0.42, metalness: 0.4 }), // rounded corner pilasters
  mull: std({ color: 0xb2b6ba, roughness: 0.38, metalness: 0.6 }), // silver mullions
  cap: std({ color: 0x9ea3a8, roughness: 0.45, metalness: 0.5 }), // coping, canopies
  rust: std({ map: rustTex(), roughness: 0.85, metalness: 0.1 }),
  rustP: std({ color: 0x6a3420, roughness: 0.8, metalness: 0.15 }), // plain weathering steel (sign walls)
  bronze: std({ color: 0x8a8f94, roughness: 0.4, metalness: 0.6 }), // door frames (silver here; pieceKit calls it bronze)
  steeldoor: std({ color: 0x7c8186, roughness: 0.55, metalness: 0.35 }),
  dsash: std({ color: 0xb8bcbf, roughness: 0.5, metalness: 0.4 }), // overhead door slats
  sky: std({ color: 0x3c4852, roughness: 0.15, metalness: 0.6 }), // skylights
  gravel: std({ color: 0x9a9283, roughness: 1, ...POFF }),
  fence: std({ map: fenceTex(), alphaTest: 0.4, side: DoubleSide, roughness: 0.5, metalness: 0.5 }),
  duct: std({ color: 0xdcdcd6, roughness: 0.5, metalness: 0.2 }), // white ducts, silo
  unit: std({ color: 0xa4a7a6, roughness: 0.55, metalness: 0.25 }),
  lobby: std({ color: 0xd8d4c8, roughness: 0.7 }), // lobby walls behind entrance glass
  floorL: std({ color: 0x8c8a84, roughness: 0.5 }),
  farS: std({ map: farTex({ wall: '#8d9297', win: '#2f363c', frame: '#a9adb1', bay: 6.5, storey: 5, ww: 4.2, wh: 2.2, sill: 1.0, speckle: false }), roughness: 0.6, metalness: 0.2 }),
  farB: std({ color: 0x8d9297, roughness: 0.6, metalness: 0.2 }),
  farG: std({ map: farTex({ wall: '#9ea3a8', win: '#3c4a54', frame: '#9ea3a8', bay: 1.5, storey: 1.2, ww: 1.4, wh: 1.1, sill: 0.05, speckle: false }), roughness: 0.3, metalness: 0.5 }),
  farR: std({ color: 0x6e3624, roughness: 0.8 }),
});

// glass curtain on face f from y0 to y1 (free-standing at o = 0 unless dep): silver mullions every bay, transoms every row
export function glassWall(K, f, s0, y0, s1, y1, { bay = 1.5, row = 1.2, dep = 0, tint = [0.2, 0.26, 0.29], blinds = 0.12, mw = 0.07, md = 0.14 } = {}) {
  const rows = []; for (let y = y0 + row; y < y1 - row * 0.4; y += row) rows.push(y);
  K.curtain(f, s0, y0, s1, y1, { dep, bay, rows, mbuf: K.B.mull, mw, md, tint, blinds, reveal: dep > 0 ? K.B.mull : false });
}

// pieces: [{ ring, top, kind: 'panel'|'glass'|'blank'|'rust'|'none', rows: [[y0,y1,every]], gw, bay, pil, glassFace(f), ops(f, c0), mat,
//            roofY, roof, cop, band (silver band at the top of glass), noRoof, far }]
export function skin(K, pieces, { win = {} } = {}) {
  const { B, F } = K;
  const { coverAt, opening } = pieceKit(K, pieces);
  const pilDone = new Set();
  const pilaster = (x, z, y0, y1, r = 0.42) => { const k = `${x.toFixed(1)},${z.toFixed(1)}`; if (pilDone.has(k)) return; pilDone.add(k); K.cyl(B.pil, x, z, r, y0, y1, 10); };
  const free = (f, s0, s1, y, self) => coverAt(f, (s0 + s1) / 2, self) < y && coverAt(f, s0 + 0.05, self) < y && coverAt(f, s1 - 0.05, self) < y;
  const runsOf = (f, y, self) => { const runs = []; let a = null; for (let s = 0; s <= f.L + 0.01; s += 0.25) { const ok = s < f.L && coverAt(f, s, self) < y; if (ok && a === null) a = s; if (!ok && a !== null) { runs.push([a, s]); a = null; } } return runs; };
  for (const pc of pieces) {
    if (pc.kind === 'none') continue;
    const top = pc.top, wallMat = B[pc.mat ?? (pc.kind === 'rust' ? 'rust' : 'silver')], su = pc.kind === 'rust' ? 1 / 6 : 1 / 3, sv = pc.kind === 'rust' ? 1 / 4.8 : 1 / 3;
    const y0w = pc.y0 ?? -0.3;
    for (const f of K.ringFaces(pc.ring, 0.2)) {
      const c0 = Math.min(coverAt(f, f.L * 0.1, pc.ring), coverAt(f, f.L / 2, pc.ring), coverAt(f, f.L * 0.9, pc.ring)); if (c0 >= top - 0.05) continue;
      const yb = c0 > 0 ? Math.max(y0w, c0 - 0.1) : y0w;
      if (pc.kind === 'glass' || pc.glassFace?.(f)) {
        const band = pc.band ?? 0.8;
        glassWall(K, f, 0, yb, f.L, top - band, { bay: pc.gbay ?? 1.5, row: pc.grow ?? 1.2, tint: pc.tint, blinds: pc.blinds ?? 0.12 });
        K.wall(B[pc.bandMat ?? 'silver'], f, 0, top - band, f.L, top, [], 1 / 3, 1 / 3);
        K.quad(F[pc.farGlass ?? 'farG'], f, 0, y0w, f.L, top, 0, 1 / 1.5, 1 / 1.2);
        continue;
      }
      // window groups per row, laid per free run of the wall
      const ops = [];
      if (pc.kind === 'panel') for (const [wy0, wy1, every = 1] of pc.rows ?? []) {
        const gw = pc.gw ?? 4.2, bay = pc.bay ?? 6.5;
        for (const [a0, b0] of runsOf(f, wy1 + 0.3, pc.ring)) {
          const a = a0 + (pc.margin ?? 1.2), b = b0 - (pc.margin ?? 1.2), n = Math.max(0, Math.floor((b - a - gw + bay) / bay)), st = (a + b) / 2 - ((n - 1) * bay + gw) / 2;
          for (let i = 0; i < n; i++) { if (i % every) continue; const s = st + i * bay; if (free(f, s, s + gw, wy1 + 0.3, pc.ring)) ops.push({ s0: s, y0: wy0, s1: s + gw, y1: wy1, t: 'rib' }); }
          if (pc.pil && n > 0 && b0 - a0 > 3) for (let i = 1; i < n; i += pc.pilEvery ?? 2) { const s = st + i * bay - (bay - gw) / 2, p = f.P(s, 0, 0); if (coverAt(f, s, pc.ring) < 1) pilaster(p[0], p[2], yb, top - 0.3, 0.36); }
        }
      }
      for (const o of pc.ops?.(f, c0) ?? []) if (o.y0 >= c0 - 0.01 || o.force) ops.push(o);
      const holes = ops.filter((o) => o.t !== 'curtainFree').map((o) => [o.s0, o.y0, o.s1, o.y1]);
      K.wall(wallMat, f, 0, yb, f.L, top, holes, su, sv);
      K.quad(F[pc.far ?? (pc.kind === 'rust' ? 'farR' : pc.rows?.length ? 'farS' : 'farB')], f, 0, y0w, f.L, top, 0, 1 / 6.5, 1 / 5);
      for (const o of ops) {
        if (o.t === 'rib') { const cols = Math.max(1, Math.round((o.s1 - o.s0) / (win.cw ?? 1.4))); K.win(f, o.s0, o.y0, o.s1, o.y1, { dep: 0.14, reveal: B.cap, frame: B.mull, fw: 0.07, cols, rows: o.y1 - o.y0 > 1.8 ? [o.y1 - 0.55] : [], tint: win.tint ?? [0.19, 0.24, 0.27], blinds: 0.35, flatFrame: true }); K.blk(B.cap, f, o.s0 - 0.05, o.y0 - 0.12, o.s1 + 0.05, o.y0, -0.02, 0.07); }
        else if (o.t === 'curtain' || o.t === 'curtainFree') glassWall(K, f, o.s0, o.y0, o.s1, o.y1, { dep: o.t === 'curtain' ? 0.15 : 0, bay: o.bay ?? 1.5, row: o.row ?? 1.2, tint: o.tint });
        else if (o.t === 'louvre') { K.win(f, o.s0, o.y0, o.s1, o.y1, { dep: 0.1, reveal: B.cap, fw: 0, blinds: 0, tint: [0.15, 0.15, 0.15] }); for (let y = o.y0 + 0.03; y < o.y1 - 0.05; y += 0.15) K.blk(B.cap, f, o.s0, y, o.s1, y + 0.07, -0.1, -0.02); }
        else opening(f, o, B.cap);
      }
      if (pc.pil && c0 < 1) for (const s of [0, f.L]) { const p = f.P(s, 0, 0); const inner = pieces.some((q) => q !== pc && q.top >= top - 0.5 && K.inPoly(p[0] + f.n[0] * 0.6, p[2] + f.n[1] * 0.6, q.ring)); if (!inner) pilaster(p[0], p[2], yb, top - 0.3); }
      pc.extra?.(f, c0);
    }
    if (!pc.noRoof) K.flatRoof(pc.ring, pc.roofY ?? top - 0.7, { ph: top - (pc.roofY ?? top - 0.7), t: 0.25, cop: pc.cop ?? 'cap', roof: pc.roof ?? 'membrane' });
  }
  return { coverAt, opening };
}

// modern pole lamp: slim tapered pole with a flat rectangular head (cm-BRK-Wiki2)
export function poleLamp(K, x, z, a = 0, h = 6.0) {
  const { B } = K; K.cyl(B.iron, x, z, 0.16, 0, 0.35, 8, 0.12); K.cyl(B.iron, x, z, 0.075, 0.35, h, 8, 0.055);
  const c = Math.cos(a), s = Math.sin(a), hx = x + c * 0.3, hz = z + s * 0.3;
  K.obox(B.iron, hx, hz, a, 0.42, 0.16, h - 0.1, h + 0.06); K.obox(B.lampglass, hx, hz, a, 0.36, 0.12, h - 0.13, h - 0.1);
}
// chain-link fence along an open polyline: mesh panels and galvanised posts every ~3 m, top rail
export function fence(K, pts, h = 2.4) {
  const { B } = K;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 3));
    B.fence.q([ax, 0.05, az], [bx, 0.05, bz], [bx, h, bz], [ax, h, az], 1, 1, [[0, 0], [L / 0.6, 0], [L / 0.6, h / 0.6], [0, h / 0.6]]);
    tube(B.steel, [ax, h, az], [bx, h, bz], 0.025, 5);
    for (let k = 0; k <= n; k++) { if (k === n && i + 2 < pts.length) continue; const t = k / n; K.cyl(B.steel, ax + (bx - ax) * t, az + (bz - az) * t, 0.04, 0, h + 0.05, 6); }
  }
}
// lattice exhaust stack: steel flue(s) inside a square braced lattice tower (cb125-0/1). w = tower width, h = lattice top, hf = flue top
export function latticeStack(K, x, z, { w = 1.3, h = 20, hf = 22.5, flues = [[0, 0, 0.42]], step = 2.5 } = {}) {
  const { B } = K, d = w / 2, C = [[-d, -d], [d, -d], [d, d], [-d, d]];
  for (const [dx, dz, r] of flues) { K.cyl(B.steel, x + dx, z + dz, r, 0, hf, 10); K.cyl(B.iron, x + dx, z + dz, r + 0.04, hf - 0.4, hf, 10); }
  for (const [cx, cz] of C) K.box(B.steel, x + cx - 0.06, 0, z + cz - 0.06, x + cx + 0.06, h, z + cz + 0.06);
  for (let y = step; y <= h + 0.01; y += step) for (let i = 0; i < 4; i++) {
    const [ax, az] = C[i], [bx, bz] = C[(i + 1) % 4];
    tube(B.steel, [x + ax, y, z + az], [x + bx, y, z + bz], 0.04, 4);
    tube(B.steel, [x + ax, y - step, z + az], [x + bx, y, z + bz], 0.03, 4);
  }
}
// low weathering-steel sign wall with lettering on its face(s): centre x,z, yaw a (front faces +v), length L, height H
export function signWall(K, x, z, a, L, H, matName, { t = 0.3, both = false, light = true } = {}) {
  const { B } = K; K.obox(B.rustP, x, z, a, L / 2, t / 2, 0, H); K.obox(B.cap, x, z, a, L / 2 + 0.02, t / 2 + 0.02, H, H + 0.04);
  const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, z + s * u + c * v];
  for (const sd of both ? [1, -1] : [1]) {
    const v = sd * (t / 2 + 0.012), p0 = at(-sd * L * 0.46, v), p1 = at(sd * L * 0.46, v);
    B[matName].q([p0[0], H * 0.12, p0[1]], [p1[0], H * 0.12, p1[1]], [p1[0], H * 0.92, p1[1]], [p0[0], H * 0.92, p0[1]], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (light) for (const u of [-L * 0.3, L * 0.3]) { const q = at(u, sd * (t / 2 + 1.2)); K.box(B.lampglass, q[0] - 0.12, 0, q[1] - 0.12, q[0] + 0.12, 0.18, q[1] + 0.12); }
  }
}
// draw only the parts of a walk polyline that touch `clear` (keeps native walks outside it untouched)
export function walkIn(K, pts, w, clear, buf) {
  const b = buf ?? K.B.conc; let cur = [];
  const flush = () => { if (cur.length > 1) K.ribbon(b, cur, w, 0.05, 0.3); cur = []; };
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], c = pts[i + 1], m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], hit = [a, m, c].some(([x, z]) => K.inPoly(x, z, clear));
    if (hit) { if (!cur.length) cur.push(a); cur.push(c); } else flush();
  }
  flush();
}
