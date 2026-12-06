// fields-corec (alt) shared helpers for the Third Street halls: krach, tss (Winifred Parker Hall), frieda-parker, honors.
// Lives in lib/ so the hotspot glob skips it. Builds on the g5 far-west kit (walls with holes, windows, curtain walls, flat roofs,
// site furniture, near/far LOD) and adds what the hero bar needs:
//   pgGlass()     parallax-interior window glass whose room grid is locked to the building's floor lines (the loader lifts the
//                 group onto the terrain, so the offset is read from the mesh's world matrix every frame);
//   K.store()     recessed see-through storefront with a modelled interior box (floor, lit ceiling, painted back wall, ends);
//   K.stairHall() see-through curtain-wall stair hall: slabs, lit ceilings, white zig-zag stairs, glass balustrades;
//   K.sign()      canvas lettering (opaque panel or cut letters), K.rtu(), K.bike()/K.bikeRow(), K.trash(), K.planter(), K.post();
//   K.withGlass() routes K.win/K.curtain panes into another glass material (e.g. a second floor-grid or office rooms);
//   finishH()     K.finish + glass alignment hook.
import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';
import { std, rng, tex } from './common.js';
import { kit } from './g5-farwest-kit.js';
import { parallaxGlassMaterial } from './glass.js';
import { canvasTex, sharedTex, tube, vCyl, rBox, blob } from './g7-extras-kit.js';

const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

// ---------------------------------------------------------------- materials
// parallax glass, rooms [w, storey, depth]; base = module-space y of a floor line (rooms repeat every storey from there)
export function pgGlass({ room = [3.6, 3.2, 4.5], base = 0, lit = 0.5, seed = 0, warm, cool, wall, floor, blinds = 0.8, color = 0x8d9fac, name } = {}) {
  const m = parallaxGlassMaterial({ room, lit, seed, warm, cool, wall, floor, blinds, color, name: name ?? 'afc_pg_glass' });
  const off = { value: new Vector3() }, inner = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    inner(s, r);
    s.uniforms.uPgOff = off;
    s.fragmentShader = s.fragmentShader.replace('uniform vec3 uPgRoom;', 'uniform vec3 uPgRoom; uniform vec3 uPgOff;').replace('pgInterior(vPgW, pgV, pgN)', 'pgInterior(vPgW - uPgOff, pgV, pgN)');
  };
  m.customProgramCacheKey = () => 'afc_pg_glass_v1';
  m.userData.pgAlign = { off, base };
  return m;
}
export const glassT = (o = {}) => std({ color: 0x33414a, roughness: 0.04, metalness: 0.55, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 1.6, ...o });

// interior back-wall scenes (8 m x 4 m tile, u = 1/8 per m): furniture silhouettes, counters, pendants, menu boards
// world: interiorTex and ceilTex paint from (kind, seed) / nothing else, so identical calls share one canvas (sharedTex)
export function interiorTex(kind = 'lobby', seed = 1) {
  return sharedTex(`corec-halls:interior:${kind}:${seed}`, () => canvasTex(1024, 512, (g, w, h) => {
    const R = rng(seed * 31 + kind.length);
    const pal = {
      lobby: ['#d9d4c8', '#8a7a66', '#3d4a5a', '#b9893f'], lounge: ['#cfc6b4', '#5a6e7a', '#9a5a3a', '#d8b04a'], cafe: ['#c8b9a0', '#4a3428', '#2a5a3a', '#e0c890'],
      chick: ['#e9e2d6', '#c8102e', '#7a2a24', '#f2e8d0'], sub: ['#e6e0d2', '#1d3f8a', '#c8302a', '#f0e6c8'], study: ['#e4e0d6', '#b9893f', '#4a5a6a', '#d8b04a'],
      office: ['#dedad0', '#6a6e72', '#3b4a58', '#a89a7a'], atrium: ['#ecebe6', '#c9c7c0', '#8a8e92', '#b9a07a'], dining: ['#d6c8b0', '#6a4a30', '#a8742c', '#e8d8b0'],
    }[kind] ?? ['#d9d4c8', '#8a7a66', '#3d4a5a', '#b9893f'];
    g.fillStyle = pal[0]; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,250,235,.25)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, h - 70, w, 70); // floor shadow band
    const px = (m) => (m / 8) * w, py = (m) => h - (m / 4) * h; // metres -> px
    // columns / wall panels
    for (let x = 0.4 + R() * 1.5; x < 8; x += 2.6 + R() * 1.8) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(px(x), 0, px(0.35), h); }
    if (kind === 'chick' || kind === 'sub' || kind === 'cafe') {
      // menu boards over a long counter, pendants
      for (let i = 0; i < 4; i++) { const x = 0.6 + i * 1.8; g.fillStyle = kind === 'cafe' ? '#1e1e1c' : pal[1]; g.fillRect(px(x), py(3.6), px(1.5), py(2.6) - py(3.6)); g.fillStyle = 'rgba(255,255,255,.75)'; for (let k = 0; k < 6; k++) g.fillRect(px(x + 0.12), py(3.45 - k * 0.14), px(0.5 + R() * 0.6), 3); g.fillStyle = pal[3]; g.fillRect(px(x + 1.0), py(3.4), px(0.35), py(2.9) - py(3.4)); }
      g.fillStyle = pal[2]; g.fillRect(px(0.3), py(1.1), px(7.4), py(0) - py(1.1)); g.fillStyle = pal[1]; g.fillRect(px(0.3), py(1.1), px(7.4), 10);
      g.fillStyle = '#9a9a96'; for (let i = 0; i < 5; i++) g.fillRect(px(0.8 + i * 1.5), py(1.45), px(0.35), py(1.1) - py(1.45)); // registers / espresso
      g.fillStyle = 'rgba(40,30,20,.5)'; for (let i = 0; i < 6; i++) g.fillRect(px(0.4 + i * 1.3), py(2.4), px(0.9), py(1.9) - py(2.4)); // back shelves
      if (kind === 'chick') { g.fillStyle = pal[1]; g.font = `bold ${px(0.42)}px Georgia, serif`; g.fillText('Chick-fil-A', px(2.6), py(3.75)); }
      if (kind === 'sub') { g.fillStyle = pal[1]; g.font = `bold ${px(0.36)}px Arial`; g.fillText("JERSEY MIKE'S", px(2.4), py(3.75)); }
    } else if (kind === 'office' || kind === 'study') {
      for (let i = 0; i < 5; i++) { const x = 0.3 + i * 1.6; g.fillStyle = pal[2]; g.fillRect(px(x), py(1.2), px(1.3), py(0.75) - py(1.2)); g.fillStyle = '#2a2c30'; g.fillRect(px(x + 0.3), py(1.55), px(0.55), py(1.2) - py(1.55)); g.fillStyle = pal[1]; g.fillRect(px(x + 0.1), py(0.75), px(0.08), py(0) - py(0.75)); g.fillRect(px(x + 1.1), py(0.75), px(0.08), py(0) - py(0.75)); }
      g.fillStyle = 'rgba(70,60,50,.55)'; for (let i = 0; i < 3; i++) g.fillRect(px(0.5 + i * 2.8), py(3.1), px(1.6), py(2.2) - py(3.1)); // whiteboards / pinboards
      g.fillStyle = '#f4f2ea'; for (let i = 0; i < 3; i++) g.fillRect(px(0.6 + i * 2.8), py(3.0), px(1.4), py(2.3) - py(3.0));
    } else if (kind === 'atrium') {
      g.fillStyle = '#b5b2aa'; for (let i = 0; i < 4; i++) g.fillRect(0, py(i * 1.0 + 0.95), w, 4);
      g.fillStyle = 'rgba(120,110,95,.35)'; g.fillRect(px(5.6), py(3.2), px(1.8), py(0) - py(3.2)); // wood wall panel
      g.fillStyle = '#585e66'; g.fillRect(px(1.0), py(2.3), px(1.0), py(0) - py(2.3)); // lift doors
    } else { // lobby / lounge / dining: sofas, armchairs, tables, rug, art, reception desk
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(px(0.5), py(0.05), px(7), py(0) - py(0.05) + 8);
      for (let i = 0; i < 3; i++) { const x = 0.3 + i * 2.7 + R() * 0.4, c = R() < 0.5 ? pal[2] : pal[3]; g.fillStyle = c; g.fillRect(px(x), py(0.85), px(1.9), py(0.4) - py(0.85)); g.fillRect(px(x), py(0.85), px(0.18), py(0) - py(0.85)); g.fillRect(px(x + 1.72), py(0.85), px(0.18), py(0) - py(0.85)); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(px(x + 0.1), py(0.4), px(1.7), py(0.3) - py(0.4)); }
      for (let i = 0; i < 3; i++) { g.fillStyle = pal[1]; g.fillRect(px(1.9 + i * 2.6), py(0.5), px(0.6), py(0.45) - py(0.5)); g.fillRect(px(2.15 + i * 2.6), py(0.45), px(0.08), py(0) - py(0.45)); }
      g.fillStyle = 'rgba(30,30,30,.6)'; for (let i = 0; i < 2; i++) g.fillRect(px(1.2 + i * 4), py(3.0), px(1.4), py(2.0) - py(3.0)); // art / screens
      g.fillStyle = R() < 0.5 ? '#c96a3a' : '#3a7a9a'; g.fillRect(px(1.3), py(2.9), px(1.2), py(2.1) - py(2.9));
      if (kind === 'dining') { g.fillStyle = pal[1]; for (let i = 0; i < 6; i++) { g.fillRect(px(0.4 + i * 1.3), py(0.76), px(0.9), 8); g.fillRect(px(0.8 + i * 1.3), py(0.76), px(0.06), py(0) - py(0.76)); } }
    }
    // pendants / downlight glow at the top
    for (let x = 0.6; x < 8; x += 1.4) { g.fillStyle = 'rgba(255,240,205,.55)'; g.beginPath(); g.ellipse(px(x), py(3.82), px(0.18), 7, 0, 0, 7); g.fill(); }
  }));
}
export function ceilTex() { return sharedTex('corec-halls:ceil', () => canvasTex(256, 256, (g) => { g.fillStyle = '#dcdad4'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 2; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } g.fillStyle = '#fffbe8'; for (const [x, y] of [[64, 64], [192, 192], [192, 64], [64, 192]]) { g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); } })); }
// lettering: panel (bg colour) or cut letters (bg null -> alpha); w x h px; lines = [[text, sizeFrac, yFrac, font?, colour?]]
export function signTex(lines, { w = 1024, h = 128, fg = '#ffffff', bg = null, font = 'Helvetica, Arial, sans-serif', weight = '600', align = 'center', bar } = {}) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } else g.clearRect(0, 0, w, h);
  if (bar) { g.fillStyle = bar; g.fillRect(0, 0, w, h * 0.06); }
  for (const [t, s, y, f, col] of typeof lines === 'string' ? [[lines, 0.62, 0.55]] : lines) { g.fillStyle = col ?? fg; g.font = `${weight} ${Math.round(h * s)}px ${f ?? font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, align === 'left' ? w * 0.03 : w / 2, h * y); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
// brick: running-bond canvas (modular 0.203 x 0.0677 m + 10 mm joint -> tile 1.63 x 0.81 m = 8 x 12 courses) with per-unit colour scatter
export function brickTex({ base = [128, 58, 44], vary = 22, mortar = '#a59c92', dark = 0.14, light = 0.08, seed = 3 } = {}) {
  return canvasTex(1024, 512, (g, w, h) => {
    const R = rng(seed); g.fillStyle = mortar; g.fillRect(0, 0, w, h);
    const bw = w / 8, bh = h / 12;
    for (let r = 0; r < 12; r++) for (let k = -1; k < 9; k++) {
      const x = k * bw + (r % 2 ? bw / 2 : 0), q = R() - 0.5, f = R(), dk = f < dark ? 0.74 : f > 1 - light ? 1.15 : 1;
      g.fillStyle = `rgb(${(base[0] + q * vary) * dk | 0},${(base[1] + q * vary * 0.6) * dk | 0},${(base[2] + q * vary * 0.5) * dk | 0})`; g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
      g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x + 3, r * bh + bh - 7, bw - 6, 4); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x + 3, r * bh + 3, bw - 6, 3);
      for (let s = 0; s < 6; s++) { g.fillStyle = `rgba(0,0,0,${R() * 0.12})`; g.fillRect(x + 3 + R() * (bw - 10), r * bh + 3 + R() * (bh - 10), 3, 2); }
    }
  });
}
export function bumpBrick() { // matching normal-ish bump: mortar dark, faces light
  const t = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, w, h); const bw = w / 8, bh = h / 12; for (let r = 0; r < 12; r++) for (let k = -1; k < 9; k++) { const x = k * bw + (r % 2 ? bw / 2 : 0); g.fillStyle = '#d0d0d0'; g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4); } }, { srgb: false });
  return t;
}
// metal / fibre-cement panel tile (pw x ph m, one panel), light joint lines
export function panelTex({ col = '#d9d6cf', joint = '#9a968e', pw = 1.2, ph = 0.6, seed = 5 } = {}) {
  return canvasTex(512, Math.round(512 * ph / pw), (g, w, h) => { const R = rng(seed); g.fillStyle = col; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},.04)`; g.fillRect(R() * w, R() * h, 4 + R() * 12, 2 + R() * 6); } g.fillStyle = joint; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 5, w, 2); });
}

// ---------------------------------------------------------------- kit
export function hallKit(id, mats = {}, opts = {}) {
  const ifl = std({ color: 0xb8a990, roughness: 0.55 });
  const K = kit(id, {
    glassT: glassT(), ceil: std({ map: ceilTex(), emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.9 }), ifloor: ifl,
    slab: std({ color: 0xe6e4de, roughness: 0.7 }), rail: std({ color: 0xbfc4c6, roughness: 0.3, metalness: 0.7 }),
    rtu: std({ color: 0xb9bcbc, roughness: 0.55, metalness: 0.35 }), duct: std({ color: 0x9da1a3, roughness: 0.5, metalness: 0.5 }),
    tire: std({ color: 0x151517, roughness: 0.8 }), bikeR: std({ color: 0x7a1d1d, roughness: 0.5, metalness: 0.3 }), bikeB: std({ color: 0x1f3d6a, roughness: 0.5, metalness: 0.3 }), bikeG: std({ color: 0x8c9196, roughness: 0.4, metalness: 0.5 }),
    pot: std({ color: 0x5b5f62, roughness: 0.8 }), lawnG: std({ map: tex('walk/grass-albedo-1k.jpg'), color: 0xbfd09a, roughness: 1, ...POFF }),
    pav: std({ map: tex('walk/pavers-albedo.jpg'), color: 0xc9a08c, roughness: 0.9, ...POFF }),
    ...mats,
  }, opts);
  const { B, F, R } = K;
  const inter = {};
  const interMat = (kind) => (inter[kind] ??= (K.M['i_' + kind] = std({ map: interiorTex(kind, Object.keys(inter).length + 1), color: 0xb0aca4, emissive: 0xffffff, emissiveIntensity: 0.28, roughness: 0.9 }), 'i_' + kind));
  const ib = (kind) => { const k = interMat(kind); return B[k]; };
  // K.kit's Buf proxy builds buffers from M; extra materials registered via K.M[...] before first use
  // route panes into another glass material for the duration of fn
  K.withGlass = (name, fn) => { const save = B.glass; B.glass = B[name]; try { fn(); } finally { B.glass = save; } };
  K.addMat = (name, m) => { K.M[name] = m; return B[name]; };

  // ---- see-through storefront: glass at o=-dep, interior box dI deep. opts: kick, bay|xs, rows, doors [s..], tex kind, ends [l,r], ceil y, frame buf, mw, md, reveal buf
  // openDoors: true -> each door pair (s-1..s+1, y0..y0+2.45) is a real opening: no glass, kick, mullion or low transom in it, the
  // two leaves drawn standing open ~90 deg inward against the jambs (an enterable lobby; the module supplies the colliders)
  K.store = (f, s0, s1, y0, y1, o = {}) => {
    const dep = o.dep ?? 0.35, dI = o.dI ?? 6, kick = o.kick ?? 0.2, fr = o.frame ?? B.frame, mw = o.mw ?? 0.07, md = o.md ?? 0.1, cy = o.ceil ?? y1, P = f.P, g = -dep;
    if (o.reveal !== false) { const rv = o.reveal ?? B.precast; rv.q(P(s0, y0, 0), P(s0, y0, g), P(s0, y1, g), P(s0, y1, 0), 1, 1); rv.q(P(s1, y0, g), P(s1, y0, 0), P(s1, y1, 0), P(s1, y1, g), 1, 1); rv.q(P(s0, y1, 0), P(s0, y1, g), P(s1, y1, g), P(s1, y1, 0), 1, 1); }
    const gaps = o.openDoors ? (o.doors ?? []).map((s) => [s - 1.0, s + 1.0]).sort((a, b) => a[0] - b[0]) : [];
    const runs = (a, b) => { const out = []; let c = a; for (const [g0, g1] of gaps) { if (g1 <= c || g0 >= b) continue; if (g0 > c) out.push([c, g0]); c = Math.max(c, g1); } if (b > c) out.push([c, b]); return out; };
    const inGap = (x) => gaps.some(([g0, g1]) => x > g0 + 0.01 && x < g1 - 0.01), hy = y0 + 2.45;
    for (const [a, b] of runs(s0, s1)) { K.quad(B.glassT, f, a, y0 + kick, b, y1, g); K.quad(fr, f, a, y0, b, y0 + kick, g + 0.01); }
    for (const [g0, g1] of gaps) K.quad(B.glassT, f, g0, hy, g1, y1, g); // glass over the open door heads
    const xs = o.xs ?? (() => { const n = Math.max(1, Math.round((s1 - s0) / (o.bay ?? 1.5))); return Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n); })();
    for (const x of xs) { if (inGap(x)) { K.blk(fr, f, Math.max(s0, x - mw / 2), hy, Math.min(s1, x + mw / 2), y1, g - 0.04, g + md); continue; } K.blk(fr, f, Math.max(s0, x - mw / 2), y0, Math.min(s1, x + mw / 2), y1, g - 0.04, g + md); }
    for (const y of [y0 + kick, ...(o.rows ?? []), y1]) for (const [a, b] of y < hy ? runs(s0, s1) : [[s0, s1]]) K.blk(fr, f, a, y - mw / 2, b, y + mw / 2, g - 0.04, g + md * 0.7);
    for (const s of o.doors ?? []) { // pair of doors centred at s: frame, centre stile, push bars
      K.blk(fr, f, s - 1.0, y0 + 2.35, s + 1.0, y0 + 2.45, g - 0.05, g + 0.08);
      if (o.openDoors) { // jambs + the two leaves swung in against them (glass, frame stiles and rails, a pull bar)
        for (const [d, sg] of [[-1.0, 1], [1.0, -1]]) {
          const j = s + d, h = j + sg * 0.08, lw = 0.95;
          K.blk(fr, f, j - 0.05, y0, j + 0.05, y0 + 2.4, g - 0.05, g + 0.08);
          B.glassT.q(P(h, y0 + 0.08, g - 0.04), P(h, y0 + 0.08, g - 0.04 - lw), P(h, y0 + 2.3, g - 0.04 - lw), P(h, y0 + 2.3, g - 0.04), 1, 1);
          for (const [ya, yb] of [[y0 + 0.02, y0 + 0.12], [y0 + 2.26, y0 + 2.34]]) K.blk(fr, f, h - 0.025, ya, h + 0.025, yb, g - 0.04 - lw, g - 0.04);
          K.blk(fr, f, h - 0.025, y0 + 0.02, h + 0.025, y0 + 2.34, g - 0.08 - lw, g - 0.04 - lw + 0.02);
          K.blk(B.steel, f, h + sg * 0.03, y0 + 0.9, h + sg * 0.06, y0 + 1.7, g - lw + 0.08, g - lw + 0.12);
        }
        continue;
      }
      for (const d of [-1.0, 0, 1.0]) K.blk(fr, f, s + d - 0.05, y0, s + d + 0.05, y0 + 2.4, g - 0.05, g + 0.08);
      for (const d of [-0.85, 0.15]) K.blk(B.steel, f, s + d, y0 + 1.0, s + d + 0.7, y0 + 1.05, g + 0.08, g + 0.13);
    }
    // interior
    const iw = ib(o.tex ?? 'lobby');
    if (o.floor !== false) B.ifloor.q(P(s0, y0 + 0.01, g), P(s1, y0 + 0.01, g), P(s1, y0 + 0.01, -dI), P(s0, y0 + 0.01, -dI), 0.5, 0.5);
    if (o.ceilQ !== false) B.ceil.q(P(s0, cy, -dI), P(s1, cy, -dI), P(s1, cy, g), P(s0, cy, g), 0.3, 0.3);
    const L = s1 - s0, rep = Math.max(1, Math.round(L / 8));
    if (o.back !== false) iw.q(P(s0, y0, -dI), P(s1, y0, -dI), P(s1, cy, -dI), P(s0, cy, -dI), 1, 1, [[0, 0], [rep, 0], [rep, 1], [0, 1]]);
    const ends = o.ends ?? [true, true];
    if (ends[0]) iw.q(P(s0 + 0.01, y0, g), P(s0 + 0.01, y0, -dI), P(s0 + 0.01, cy, -dI), P(s0 + 0.01, cy, g), 1, 1, [[0.1, 0], [0.4, 0], [0.4, 1], [0.1, 1]]);
    if (ends[1]) iw.q(P(s1 - 0.01, y0, -dI), P(s1 - 0.01, y0, g), P(s1 - 0.01, cy, g), P(s1 - 0.01, cy, -dI), 1, 1, [[0.6, 0], [0.9, 0], [0.9, 1], [0.6, 1]]);
    // a few freestanding pieces near the glass so the parallax reads: tables / counter blocks
    // furn: 'none' draws nothing but draws the same rng values, so a module that models its own lobby keeps its site jitter unchanged
    if (o.furn !== false) for (let s = s0 + 1.2 + R() * 1.5; s < s1 - 1; s += 2.6 + R() * 2.2) {
      const d = -dep - 1.4 - R() * 2.2, c = f.P(s, 0, d), k = R();
      if (o.furn === 'none') continue;
      if (k < 0.55) { vCyl(B.iron, c[0], c[2], 0.04, y0, y0 + 0.74, 6); vCyl(B.wood, c[0], c[2], 0.45, y0 + 0.72, y0 + 0.76, 10); }
      else K.blk(k < 0.8 ? B.wood : B.dark, f, s - 0.9, y0, s + 0.9, y0 + 0.45, d - 0.4, d + 0.4);
    }
  };

  // ---- curtain-wall stair hall: glass from s0..s1, y0..y1 at o=-dep; floor slabs at ys (module y), stairs zig-zag between them in a
  // band dS..dS+wS behind the glass; back wall at -dI with 'atrium' tex. o.flights: list of [sA, sB] (run along the face) alternating.
  // o.from: first flight index drawn (default 0: from the ground); o.floor: false skips the floor quad; o.backY0 / o.endY0 [west, east]:
  // bottoms of the back wall and end walls (default y0), so a module with a modelled lobby can open the hall into it.
  K.stairHall = (f, s0, s1, y0, y1, ys, o = {}) => {
    const dep = o.dep ?? 0.3, dI = o.dI ?? 6, P = f.P, g = -dep, iw = ib(o.tex ?? 'atrium'), by = o.backY0 ?? y0, ey = o.endY0 ?? [y0, y0];
    K.quad(B.glassT, f, s0, y0, s1, y1, g);
    if (o.floor !== false) B.ifloor.q(P(s0, y0 + 0.01, g), P(s1, y0 + 0.01, g), P(s1, y0 + 0.01, -dI), P(s0, y0 + 0.01, -dI), 0.5, 0.5);
    iw.q(P(s0, by, -dI), P(s1, by, -dI), P(s1, y1, -dI), P(s0, y1, -dI), 1, 1, [[0, (by - y0) / 4], [(s1 - s0) / 8, (by - y0) / 4], [(s1 - s0) / 8, (y1 - y0) / 4], [0, (y1 - y0) / 4]]);
    [s0 + 0.02, s1 - 0.02].forEach((s, i) => B.slab.q(P(s, ey[i], g), P(s, ey[i], -dI), P(s, y1, -dI), P(s, y1, g), 1, 1));
    // slabs: o.slabs = [[sFrom, sTo, oFront]] (module y at each ys), default one full-width slab up to the glass
    for (const [sl, sr, of] of o.slabs ?? [[o.slabFrom ?? s0, o.slabTo ?? s1, g - 0.05]]) for (const y of ys) { K.blk(B.slab, f, sl, y - 0.3, sr, y, -dI, of); B.ceil.q(P(sl, y - 0.31, -dI), P(sr, y - 0.31, -dI), P(sr, y - 0.31, of), P(sl, y - 0.31, of), 0.3, 0.3); }
    B.ceil.q(P(s0, y1 - 0.01, -dI), P(s1, y1 - 0.01, -dI), P(s1, y1 - 0.01, g), P(s0, y1 - 0.01, g), 0.3, 0.3);
    const lv = [y0, ...ys], dS = o.dS ?? 1.2, wS = o.wS ?? 1.3, sa = o.sa ?? s0 + 1.0, sb = o.sb ?? s1 - 1.0;
    if (o.single) { // one long flight per storey, alternating direction (zig-zag in elevation), all in one band dS..dS+wS behind the glass
      const d0 = -dep - dS, d1 = d0 - wS;
      for (let k = o.from ?? 0; k + 1 < lv.length; k++) {
        const ya = lv[k], yb = lv[k + 1], n = Math.max(8, Math.round((yb - ya) / 0.18)), [a, b] = k % 2 ? [sb, sa] : [sa, sb], run = (b - a) / n, rise = (yb - ya) / n;
        for (let i = 0; i < n; i++) { const s = a + run * i; K.blk(B.slab, f, Math.min(s, s + run), ya + rise * i, Math.max(s, s + run), ya + rise * (i + 1), d1, d0); }
        const T = 0.4; B.slab.q(P(a, ya - T, d0), P(b, yb - T, d0), P(b, yb - T, d1), P(a, ya - T, d1), 1, 1); B.slab.q(P(a, ya - T, d0), P(a, ya, d0), P(b, yb, d0), P(b, yb - T, d0), 1, 1);
        B.slab.q(P(b, yb - T, d1), P(b, yb, d1), P(a, ya, d1), P(a, ya - T, d1), 1, 1);
        for (const d of [d0 + 0.02, d1 - 0.02]) { B.glassT.q(P(a, ya, d), P(b, yb, d), P(b, yb + 1.05, d), P(a, ya + 1.05, d), 1, 1); tube(B.rail, P(a, ya + 1.05, d), P(b, yb + 1.05, d), 0.025, 6); }
      }
      return;
    }
    // stairs: between consecutive levels, two flights (up along +s then back along -s) with a mid landing
    const flight = (a, b, ya, yb, d0, d1) => { // a->b along s, rising ya->yb, depth band d0..d1 (negative o)
      const n = Math.max(6, Math.round((yb - ya) / 0.175)), run = (b - a) / n, rise = (yb - ya) / n;
      for (let i = 0; i < n; i++) { const s = a + run * i; K.blk(B.slab, f, Math.min(s, s + run), ya + rise * i, Math.max(s, s + run), ya + rise * (i + 1), d1, d0); }
      // sloped white stringer / soffit under the steps + glass balustrade with steel cap on the open side
      const T = 0.35; B.slab.q(P(a, ya - T, d0), P(b, yb - T, d0), P(b, yb - T, d1), P(a, ya - T, d1), 1, 1);
      B.slab.q(P(a, ya - T, d0), P(a, ya, d0), P(b, yb, d0), P(b, yb - T, d0), 1, 1);
      B.glassT.q(P(a, ya, d0 + 0.02), P(b, yb, d0 + 0.02), P(b, yb + 1.05, d0 + 0.02), P(a, ya + 1.05, d0 + 0.02), 1, 1);
      tube(B.rail, P(a, ya + 1.05, d0 + 0.02), P(b, yb + 1.05, d0 + 0.02), 0.025, 6);
    };
    for (let k = o.from ?? 0; k + 1 < lv.length; k++) {
      const ya = lv[k], yb = lv[k + 1], ym = (ya + yb) / 2, d0 = -dep - dS, d1 = d0 - wS, d2 = d1 - 0.1, d3 = d2 - wS;
      flight(sa, sb, ya, ym, d0, d1); K.blk(B.slab, f, sb, ym - 0.25, sb + 1.4, ym, d3, d0); // mid landing
      flight(sb, sa, ym, yb, d2, d3);
      if (sa > s0 + 1.3) K.blk(B.slab, f, sa - 1.4, yb - 0.25, sa, yb, d3, d0);
    }
  };

  // ---- face shifted by d along its normal (negative = recessed), same s/y frame
  K.offF = (f, d) => ({ ...f, P: (s, y, o = 0) => f.P(s, y, o + d) });
  // ---- sign quad on a face (texture uv 0..1), o: offset outward
  K.sign = (buf, f, s0, y0, s1, y1, o = 0.02) => buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  // ---- rooftop unit: casing, top fans, intake louvre band, curb
  K.rtu = (x, z, w, d, h = 1.6, a = 0) => {
    rBox(B.coping, x, z, w / 2 + 0.1, d / 2 + 0.1, a, 0, 0.25, 1); rBox(B.rtu, x, z, w / 2, d / 2, a, 0.25, h, 1);
    const c = Math.cos(a), s = Math.sin(a), nf = Math.max(1, Math.round(w / 1.4));
    for (let i = 0; i < nf; i++) { const u = -w / 2 + (i + 0.5) * (w / nf); vCyl(B.dark, x + c * u, z - s * u, Math.min(0.55, d * 0.35), h, h + 0.12, 10); vCyl(B.duct, x + c * u, z - s * u, 0.1, h + 0.1, h + 0.2, 6); }
    rBox(B.dark, x, z, w / 2 + 0.01, d / 2 + 0.01, a, 0.45, 0.85, 1);
  };
  // ---- bikes (after 3rd & West): 12-gon wheels, frame tubes, bars, saddle
  const bikeCols = () => [B.bikeR, B.bikeB, B.iron, B.bikeG, B.frame][R() * 5 | 0];
  K.bike = (x, z, yaw, col = bikeCols()) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, y) => [x + c * u, y, z + s * u];
    for (const u of [-0.52, 0.52]) for (let k = 0; k < 10; k++) { const a0 = (k / 10) * Math.PI * 2, a1 = ((k + 1) / 10) * Math.PI * 2, r = 0.34; tube(B.tire, P(u + Math.cos(a0) * r, 0.34 + Math.sin(a0) * r), P(u + Math.cos(a1) * r, 0.34 + Math.sin(a1) * r), 0.022, 4); }
    for (const [a, b] of [[[-0.52, 0.34], [-0.05, 0.36]], [[-0.05, 0.36], [0.4, 0.78]], [[-0.05, 0.36], [-0.18, 0.84]], [[-0.18, 0.84], [0.4, 0.78]], [[0.4, 0.78], [0.52, 0.34]], [[-0.52, 0.34], [-0.18, 0.84]]]) tube(col, P(a[0], a[1]), P(b[0], b[1]), 0.022, 4);
    tube(B.iron, P(0.4, 0.78), P(0.38, 0.98), 0.02, 4); const hx = [x + c * 0.38, z + s * 0.38]; tube(B.iron, [hx[0] - s * 0.28, 0.98, hx[1] + c * 0.28], [hx[0] + s * 0.28, 0.98, hx[1] - c * 0.28], 0.018, 4);
    rBox(B.iron, x + c * -0.2, z + s * -0.2, 0.13, 0.05, -yaw, 0.86, 0.92, 1);
  };
  // row of staple racks from (x0,z0) to (x1,z1), bikes parked perpendicular to the row with probability p
  K.bikeRow = (x0, z0, x1, z1, p = 0.6, gap = 0.95) => {
    const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, a = Math.atan2(uz, ux), n = Math.max(1, Math.floor(L / gap));
    for (let i = 0; i <= n; i++) { const x = x0 + ux * i * gap, z = z0 + uz * i * gap; K.rack(x, z, a + Math.PI / 2); if (R() < p) K.bike(x + ux * 0.3, z + uz * 0.3, a + Math.PI / 2 + (R() - 0.5) * 0.12); }
  };
  K.trash = (x, z) => { vCyl(B.iron, x, z, 0.32, 0, 0.95, 10); vCyl(B.iron, x, z, 0.36, 0.95, 1.05, 10); vCyl(B.dark, x, z, 0.2, 1.05, 1.07, 8); };
  K.planter = (x, z, w, d, h = 0.6, a = 0, shrub = true) => { rBox(B.precast, x, z, w / 2, d / 2, a, 0, h, 0.5); rBox(B.mulch, x, z, w / 2 - 0.08, d / 2 - 0.08, a, h, h + 0.01, 1); if (shrub) { const n = Math.max(1, Math.round((w * d) / 0.9)); const pts = []; for (let i = 0; i < n; i++) { const u = (R() - 0.5) * (w - 0.6), v = (R() - 0.5) * (d - 0.6), c = Math.cos(a), s = Math.sin(a); pts.push([x + c * u + s * v, z - s * u + c * v]); } for (const [px, pz] of pts) blob(B.shrub, [px, h + 0.3, pz], 0.42, 0.38, 0.42, R, [0.24, 0.38, 0.17]); } };
  K.post = (x, z, h = 3.6) => { vCyl(B.iron, x, z, 0.06, 0, h, 8); vCyl(B.iron, x, z, 0.14, h - 0.5, h, 10); vCyl(B.lampglass, x, z, 0.11, h - 0.45, h - 0.05, 10); };
  K.blob = (buf, p, rx, ry, rz, col) => blob(buf, p, rx, ry, rz, R, col);
  K.vCyl = vCyl; K.tube = tube; K.rBox = rBox;

  // ---- finish: K.finish + hook every parallax glass mesh to keep its room grid on the floor lines after the terrain lift
  K.finishH = (args) => {
    const res = K.finish(args);
    res.group.traverse((o) => {
      const al = o.isMesh && o.material?.userData?.pgAlign; if (!al) return;
      o.onBeforeRender = () => { al.off.value.set(0, o.matrixWorld.elements[13] + al.base, 0); };
    });
    return res;
  };
  return K;
}
