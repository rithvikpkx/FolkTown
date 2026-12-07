// Class of 1950 Lecture Hall: walk-in concourse + tiered Lecture Hall 224 + upper lobby (team alt/academic-eng), laid out from
// the official FMS floor plans CL50 floors 1 + 2 (not committed; reference/floorplans/CL50). Plan -> world: X = x - 105.31,
// Z = 122.57 - y (metres; no rotation or mirror); the hall is symmetric about x -83.6.
// Lazy interior (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy). cl50Interior(ctx) runs plan() once on a DRY
// interior kit (colliders, interiorBoxes, navOpen, light descriptors) and returns build(), which re-runs plan() on a MESH-ONLY
// kit with the real materials the first time the camera comes near. plan() is deterministic.
// Frame: kit origin [0, 0], yaw 0 (local = world x/z), baseY 0 (cl50.js module ground). +z is south, the colonnade faces south.
// Spaces (plan room codes):
//  - floor 1: the SW / SE vestibules (1H01 / 1H03) inside the two glass door banks, each with a bronze + glass inner screen onto
//    the straight concourse 1H02 that runs across the building under the hall's top rows, with a column alcove (and the title)
//    under the tiers; offices 121 / 125 / 129 behind its south wall; the two side corridors running north along the hall's
//    splayed front walls to its lower front doors; a two-run stair in each corner well;
//  - Lecture Hall 224: stage + lectern + demo bench at the north wall, boards and a screen, 14 tiers on the plan's rake with
//    four seat blocks a row (blue seats, walnut tablet desks, kit seatRows), split-face tan CMU walls with the galaxy / Earth /
//    shuttle panels, a proscenium soffit and a coffered ceiling with downlights; a cross-aisle behind the top row;
//  - floor 2: the side lobbies over the corridors and the upper lobby behind the curved bronze curtain wall, which reaches the
//    hall's cross-aisle through the two rear alcoves either side of the projection booth.
import { CanvasTexture, LinearMipmapLinearFilter, MeshStandardMaterial, Path, RepeatWrapping, Shape, ShapeGeometry, SRGBColorSpace, Vector2 } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';

// heights (module ground 0; FL clears the memorial-mall pad): concourse floor + ceiling, concourse ceiling under the hall,
// alcove ceiling, vestibule ceiling, exterior arcade soffit, upper lobby floor + ceiling, stage soffit, hall ceiling, roof top
const FL = 0.34, CC = 3.7, CH = 3.2, AC = 2.9, VC = 3.5, SOFF = 4.0, UP = 4.6, UC = 7.9, SOFT = 7.8, HC = 9.4, TOP = 10.45;
// radii about the colonnade centre O: ground storefront (cl50.js R - D_GF), its inner face, upper glass + its collider
const RG = 42.4, RI = 42.08, RU = 45.2, RUC = 45.15;
const XWI = -105.0, XEI = -62.5; // inner faces of the exterior side walls (XW -105.3, XE -62.2)
// Lecture Hall 224 (plan): west wall centreline from the stage end to the rear (splayed front, straight side, chamfer, rear
// stub), mirrored about AX; stage + rear wall lines; the concourse under the top rows (alcove back, N + S faces, alcove sides)
const AX = -83.6, mx = (x) => 2 * AX - x;
const HW = [[-91.75, 89.55], [-98.47, 102.76], [-98.47, 110.1], [-95.54, 111.67], [-95.54, 114.75]], HE = HW.map(([x, z]) => [mx(x), z]);
const XH = -98.47, HZ0 = 89.55, HZR = 114.75;
const T0 = 96.6, TT = 1.157, TR = 0.30429, NR = 14; // tiers: first row front, tread, rise, rows (top row at the cross-aisle)
const ZA = T0 + 9 * TT, ZN = 108.68, ZS = 111.12, XA0 = -90.92, XA1 = -76.28;
const YL = FL + 2.13; // stair landing

// ---------------------------------------------------------------- materials (build only: no textures load before)
// world: 6 textures at most: 3 canvases (floor, CMU, sign + space atlas) and the shared brick / brick-n / walnut files. Each canvas
// is painted in stages, one interior.warm item each (~2-3 ms on an M5), and wrapped as a texture once (cached for re-builds).
function staged(w, h, stages, { repeat = true } = {}) {
  let cv = null, g = null, i = 0, t = null;
  const step = () => {
    if (!cv) { cv = document.createElement('canvas'); cv.width = w; cv.height = h; g = cv.getContext('2d'); }
    if (i < stages.length) stages[i++](g, w, h);
  };
  return {
    warm: stages.map(() => step),
    tex: () => {
      while (i < stages.length || !cv) step();
      if (!t) {
        t = new CanvasTexture(cv); if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
        t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter;
      }
      return t;
    },
  };
}
const CMU = (() => { // split-face tan block, 0.4 x 0.2 m, running bond; canvas = 0.8 x 0.8 m
  const R = rng(1950);
  const grain = (g, w, h) => { // split-face grain, a third a stage
    for (let i = 0; i < 3000; i++) {
      const x = R() * w, y = R() * h, a = R();
      g.fillStyle = a < 0.5 ? `rgba(70,60,45,${0.1 + R() * 0.15})` : `rgba(255,248,230,${0.08 + R() * 0.14})`;
      g.fillRect(x, y, 1 + R() * 2.5, 1 + R() * 2);
    }
  };
  return staged(256, 256, [
    (g, w, h) => {
      g.fillStyle = '#8c8475'; g.fillRect(0, 0, w, h);
      for (let r = 0; r < 4; r++) {
        const off = (r % 2) * 64;
        for (let k = -1; k < 3; k++) {
          const x = k * 128 + off, y = r * 64, l = 168 + R() * 22;
          g.fillStyle = `rgb(${l | 0},${(l - 8) | 0},${(l - 26) | 0})`; g.fillRect(x + 2, y + 2, 124, 60);
        }
      }
      grain(g, w, h);
    },
    grain,
    (g, w, h) => { grain(g, w, h); g.fillStyle = 'rgba(0,0,0,0.18)'; for (let r = 0; r < 4; r++) g.fillRect(0, r * 64 + 61, w, 2); },
  ]);
})();
const FLOOR = (() => { // sealed concrete: faint trowel mottle, canvas = 3 x 3 m (cheap: ~260 soft blobs)
  const R = rng(51);
  const blobs = (g, w, h, n) => {
    for (let i = 0; i < n; i++) {
      const x = R() * w, y = R() * h, r = 8 + R() * 34, l = R() < 0.5 ? 175 : 245;
      g.fillStyle = `rgba(${l},${l},${l},${0.05 + R() * 0.06})`;
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * (0.5 + R() * 0.5), R() * 3, 0, Math.PI * 2); g.fill(); }
    }
  };
  return staged(256, 256, [(g, w, h) => { g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, w, h); blobs(g, w, h, 130); }, (g, w, h) => blobs(g, w, h, 130)]);
})();
// sign atlas (1024 x 1024): top half the wayfinding + slide rects below (title plaque, two hanging corridor signs, an exit sign,
// room plaques, the screen slide); rows 512..800 the galaxy / Earth / shuttle panels (SPV0..SPV1 in v)
const SIGN = {
  title: [0, 0, 1024, 128], sw: [0, 128, 512, 256], se: [512, 128, 1024, 256], exit: [0, 256, 512, 384],
  r121: [0, 384, 128, 512], r125: [128, 384, 256, 512], r129: [256, 384, 384, 512], r224: [384, 384, 512, 512], slide: [512, 256, 1024, 512],
  r224a: [0, 800, 128, 928], // the projection booth's plaque (row 800.. under the space panels)
};
const SPV0 = 1 - 800 / 1024, SPV1 = 1 - 512 / 1024;
const ATLAS = (() => {
  const R = rng(224), w = 1024, h = 288, pw = w / 3; // space panels: three framed panels, left to right: spiral galaxy, Earth from orbit, the Space Shuttle over the Earth limb
  const inSpace = (g, f) => { g.save(); g.translate(0, 512); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(); g.restore(); };
  const galaxyArm = (g, arm) => { // one spiral arm of the galaxy panel (a stage each)
    const cx = pw * 0.5, cy = h * 0.5;
    for (let i = 0; i < 1600; i++) {
      const t = R() * 4.2, a = t * 1.25 + arm * Math.PI, rr = 10 + t * 26 + (R() - 0.5) * 14;
      const x = cx + Math.cos(a) * rr * 1.25, y = cy + Math.sin(a) * rr * 0.62;
      g.fillStyle = R() < 0.25 ? `rgba(255,170,190,${0.4 + R() * 0.4})` : `rgba(170,200,255,${0.25 + R() * 0.5})`;
      g.fillRect(x, y, 1.5, 1.5);
    }
  };
  const arrow = (g, x, y, d) => { // solid white triangle, 30 px, pointing w / n / e
    const P = { w: [[-15, 0], [11, -14], [11, 14]], n: [[0, -15], [14, 11], [-14, 11]], e: [[15, 0], [-11, -14], [-11, 14]] }[d];
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x + P[0][0], y + P[0][1]); g.lineTo(x + P[1][0], y + P[1][1]); g.lineTo(x + P[2][0], y + P[2][1]); g.closePath(); g.fill();
  };
  const txt = (g, s, x, y, px, col = '#f4f1ea', al = 'center', wt = 600) => { g.font = `${wt} ${px}px Helvetica, Arial, sans-serif`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  return staged(1024, 1024, [
    () => {}, // the canvas itself (allocated by the first stage)
    (g) => {
      // title plaque: brushed bronze, cream letters
      g.fillStyle = '#4a3a2c'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#6a5440'; g.fillRect(6, 6, 1012, 116); g.fillStyle = '#4a3a2c'; g.fillRect(12, 12, 1000, 104);
      txt(g, 'CLASS OF 1950 LECTURE HALL', 512, 66, 62, '#efe2c4', 'center', 500);
    },
    (g) => {
      // hanging signs: charcoal, white text, Purdue gold arrows (drawn: arrow glyphs cost a font-fallback search)
      for (const [x0, l, r, al, ar] of [[0, 'STAIRS', 'HALL 224', 'w', 'n'], [512, 'HALL 224', 'STAIRS', 'n', 'e']]) {
        g.fillStyle = '#26292e'; g.fillRect(x0, 128, 512, 128); g.fillStyle = '#cfb991'; g.fillRect(x0, 236, 512, 8);
        arrow(g, x0 + 38, 186, al); txt(g, l, x0 + 64, 186, 34, '#ffffff', 'left');
        arrow(g, x0 + 474, 186, ar); txt(g, r, x0 + 448, 186, 34, '#ffffff', 'right');
      }
    },
    (g) => {
      g.fillStyle = '#26292e'; g.fillRect(0, 256, 512, 128); g.fillStyle = '#cfb991'; g.fillRect(0, 364, 512, 8);
      arrow(g, 40, 314, 'n'); txt(g, 'EXIT  \u00B7  ROOMS 121\u2013129', 276, 314, 40, '#ffffff');
      // room plaques
      for (const [n, x0] of [['121', 0], ['125', 128], ['129', 256], ['224', 384]]) { g.fillStyle = '#26292e'; g.fillRect(x0, 384, 128, 128); g.fillStyle = '#cfb991'; g.fillRect(x0 + 10, 492, 108, 6); txt(g, n, x0 + 64, 440, 54, '#ffffff', 'center', 700); }
      g.fillStyle = '#26292e'; g.fillRect(0, 800, 128, 128); g.fillStyle = '#cfb991'; g.fillRect(10, 908, 108, 6); txt(g, '224A', 64, 856, 42, '#ffffff', 'center', 700);
    },
    (g) => {
      // slide: title slide on the projection screen
      { const gr = g.createLinearGradient(0, 256, 0, 512); gr.addColorStop(0, '#f6f7f9'); gr.addColorStop(1, '#dfe4ea'); g.fillStyle = gr; g.fillRect(512, 256, 512, 256);
        g.fillStyle = '#000000'; g.fillRect(512, 256, 512, 38); g.fillStyle = '#cfb991'; g.fillRect(512, 294, 512, 6);
        txt(g, 'PURDUE UNIVERSITY', 532, 276, 20, '#cfb991', 'left', 700);
        txt(g, 'PHYS 17200', 768, 352, 44, '#1d1f24', 'center', 700); txt(g, 'Modern Mechanics', 768, 398, 30, '#30343b', 'center', 400);
        txt(g, 'Lecture 14: Angular Momentum', 768, 446, 22, '#4b525c', 'center', 400); }
    },
    (g) => inSpace(g, () => {
      const stars = (x0, n) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.7})`; g.fillRect(x0 + R() * pw, R() * h, R() < 0.9 ? 1 : 2, R() < 0.9 ? 1 : 2); } };
      for (let p = 0; p < 3; p++) { g.fillStyle = '#04060c'; g.fillRect(p * pw, 0, pw, h); stars(p * pw, 260); }
      // galaxy
      { const cx = pw * 0.5, cy = h * 0.5;
        const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 70); gr.addColorStop(0, 'rgba(255,240,205,1)'); gr.addColorStop(0.3, 'rgba(230,190,140,0.55)'); gr.addColorStop(1, 'rgba(60,70,140,0)');
        g.fillStyle = gr; g.fillRect(0, 0, pw, h);
        galaxyArm(g, 0); }
    }),
    (g) => inSpace(g, () => galaxyArm(g, 1)),
    (g) => inSpace(g, () => {
      // Earth
      { const cx = pw * 1.5, cy = h * 0.52, r = 112;
        const gr = g.createRadialGradient(cx - 35, cy - 35, 10, cx, cy, r); gr.addColorStop(0, '#5aa0e6'); gr.addColorStop(0.75, '#1d4f9a'); gr.addColorStop(1, '#0b2147');
        g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = gr; g.fill(); g.clip();
        for (let i = 0; i < 14; i++) { g.fillStyle = R() < 0.6 ? '#4f7a3a' : '#9b8758'; g.beginPath(); g.ellipse(cx - 70 + R() * 140, cy - 70 + R() * 140, 12 + R() * 30, 8 + R() * 18, R() * 3, 0, Math.PI * 2); g.fill(); }
        g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineCap = 'round';
        for (let i = 0; i < 22; i++) { g.lineWidth = 2 + R() * 6; g.beginPath(); const y = cy - r + R() * 2 * r, x = cx - r + R() * r; g.moveTo(x, y); g.quadraticCurveTo(x + 40 + R() * 40, y - 20 + R() * 40, x + 90 + R() * 80, y + (R() - 0.5) * 30); g.stroke(); }
        g.restore();
        g.strokeStyle = 'rgba(120,180,255,0.6)'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, r + 2, 0, Math.PI * 2); g.stroke(); }
      // shuttle over the limb
      { const x0 = pw * 2;
        const gr = g.createRadialGradient(x0 + pw / 2, h + 520, 520, x0 + pw / 2, h + 520, 600); gr.addColorStop(0, '#2f6fc0'); gr.addColorStop(0.9, '#9cc8ff'); gr.addColorStop(1, 'rgba(10,20,40,0)');
        g.fillStyle = gr; g.fillRect(x0, 0, pw, h);
        g.save(); g.translate(x0 + pw * 0.5, h * 0.42); g.rotate(-0.35);
        g.fillStyle = '#f2f2ee'; g.beginPath(); g.moveTo(-95, -12); g.lineTo(70, -12); g.quadraticCurveTo(100, 0, 70, 12); g.lineTo(-95, 12); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(-60, 10); g.lineTo(30, 10); g.lineTo(-40, 55); g.lineTo(-80, 55); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(-60, -10); g.lineTo(30, -10); g.lineTo(-40, -55); g.lineTo(-80, -55); g.closePath(); g.fill();
        g.fillStyle = '#26282c'; g.fillRect(-98, -9, 8, 18); g.beginPath(); g.moveTo(-90, -12); g.lineTo(-70, -12); g.lineTo(-92, -42); g.closePath(); g.fill();
        g.fillRect(-55, -7, 80, 14); g.fillStyle = '#d8d8d2'; g.fillRect(-50, -6, 70, 12); g.restore(); }
      // brushed aluminium frames
      g.strokeStyle = '#a9adb2'; g.lineWidth = 8; for (let p = 0; p < 3; p++) g.strokeRect(p * pw + 4, 4, pw - 8, h - 8);
    }),
  ], { repeat: false });
})();
const TEXW = [...FLOOR.warm, ...CMU.warm, ...ATLAS.warm];
function materials() {
  const rep = (t, k) => { t.repeat.set(k, k); return t; };
  const fl = rep(FLOOR.tex(), 1 / 3), sg = ATLAS.tex();
  const bm = rep(tex('walk/walc/brick-hifi.jpg'), 1 / 2.438), bn = rep(tex('walk/walc/brick-n.jpg', { srgb: false }), 1 / 2.438);
  const wn = rep(tex('hotspots/academic-eng/walnut.jpg'), 0.9);
  return {
    floor: std({ map: fl, color: 0xdcc6a2, roughness: 0.3, envMapIntensity: 0.4, emissive: 0x20170c }), // concourse + upper lobby: sealed light-taupe concrete
    hfloor: std({ map: fl, color: 0xcdb48a, roughness: 0.22, envMapIntensity: 0.6, emissive: 0x18130b }), // hall: smooth tan sealed concrete (the photo)
    brick: std({ map: bm, normalMap: bn, color: 0xf2d6c8, roughness: 0.9, emissive: 0x1e140f }),
    sign: std({ map: sg, emissiveMap: sg, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5 }),
    desk: std({ map: wn, color: 0x8e5236, roughness: 0.62, envMapIntensity: 0.35, emissive: 0x140804 }),
    cmu: std({ map: rep(CMU.tex(), 1 / 0.8), color: 0xf2e9d8, roughness: 0.95, emissive: 0x15120d }),
    plaster: std({ color: 0xf0e4d0, roughness: 0.92, emissive: 0x2c261d }),
    ceiling: std({ color: 0xf8f0e2, roughness: 0.95, emissive: 0x5a4c3c }),
    cceil: std({ color: 0xfaf0e0, roughness: 0.95, emissive: 0x8c7658 }), // concourse + upper lobby ceilings: warm bounce from the cans
    trim: std({ color: 0xb4ab9b, roughness: 0.8 }),
    walnut: std({ map: wn, color: 0xc29a7c, roughness: 0.5 }),
    wood: std({ color: 0x4a3324, roughness: 0.55 }),
    fabric: std({ color: 0x1a2440, roughness: 0.9 }),
    steel: std({ color: 0xb8bcc0, roughness: 0.35, metalness: 0.8 }),
    bronze: std({ color: 0x3a2e25, roughness: 0.38, metalness: 0.58 }),
    dark: std({ color: 0x2a2c30, roughness: 0.7 }),
    board: std({ color: 0x2b3a33, roughness: 0.85 }),
    screen: std({ color: 0xe6e6e2, roughness: 0.9, emissive: 0x3c3c3a }),
    space: std({ map: sg, roughness: 0.6, emissive: 0xffffff, emissiveMap: sg, emissiveIntensity: 0.3 }),
    light: new MeshStandardMaterial({ name: 'cl50_downlight', color: 0xffffff, emissive: 0xfff3e0, emissiveIntensity: 2.0, roughness: 0.4 }),
    glass: clearArchGlassMaterial({ name: 'cl50_clear_glass' }),
  };
}

// ---------------------------------------------------------------- geometry helpers
/** flat polygon (with holes) at y into bucket B, facing up (or down), uv = metres */
function fillShape(B, ring, holes, y, down = false) {
  const sh = new Shape(ring.map(([x, z]) => new Vector2(x, -z)));
  for (const h of holes || []) sh.holes.push(new Path(h.map(([x, z]) => new Vector2(x, -z))));
  const g = new ShapeGeometry(sh), p = g.attributes.position, ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(ix[i + k]), y, -p.getY(ix[i + k])]);
    const e1 = [v[1][0] - v[0][0], v[1][2] - v[0][2]], e2 = [v[2][0] - v[0][0], v[2][2] - v[0][2]], up = e1[1] * e2[0] - e1[0] * e2[1] > 0;
    const [a, b, c] = up !== down ? v : [v[0], v[2], v[1]];
    B.tri(a, b, c, [a[0], a[2]], [b[0], b[2]], [c[0], c[2]]);
  }
  g.dispose();
}
/** vertical quad a->b ([x,z]) from y0 to y1, uv metres */
const vq = (B, a, b, y0, y1) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[0, y0], [L, y0], [L, y1], [0, y1]]); };
/** vertical strip along a polyline */
const vstrip = (B, pts, y0, y1) => { let s = 0; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); B.q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[s, y0], [s + L, y0], [s + L, y1], [s, y1]]); s += L; } };
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };

/**
 * @param ctx { O: colonnade centre, thA, thB: ground wall ends (rad, at r RG), n: its segment count, doors: [[th0, th1]] door ranges }
 * @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior, seats }
 */
export function cl50Interior(ctx) {
  const o = { baseY: 0, origin: [0, 0], yaw: 0, name: 'cl50_interior', surface: 'concrete' };
  const D = createInterior({ ...o, dry: true });
  const seats = runPlan(plan(D, true, ctx)); // world: unsliced (colliders now)
  let warmM = null, building = null;
  const res = D.finish();
  const ap = (th, r) => [ctx.O[0] + r * Math.sin(th), ctx.O[1] + r * Math.cos(th)];
  const interior = {
    anchor: [-84, 106], radius: 120, show: 40,
    entrances: ctx.doors.map(([d0, d1]) => [...ap((d0 + d1) / 2, RG - 0.6), 1.2]),
    // world: canvas stages one per slice, then the materials, while approaching; the build in ~3 ms slices, once (re-entry: same promise)
    warm: [...TEXW, () => { warmM ??= materials(); }],
    build: () => (building ??= (async () => {
      const K = createInterior({ ...o, meshOnly: true, materials: warmM ?? materials() });
      warmM = null; await runPlan(plan(K, false, ctx), 3);
      const { tris } = K.finish();
      K.group.userData.tris = tris;
      K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // no sun shadow inside (collider-only shell)
      interior.built = K.group;
      return { group: K.group };
    })()),
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior, seats };
}

function* plan(K, dry, c) { // world: a generator (yields between sections), so the mesh pass is built ~6 ms a frame
  const B = (k) => K.buf(k);
  const W = { surface: 'concrete', noProxy: true }, WP = { surface: 'concrete' }, FLC = { noNav: true, surface: 'concrete' };
  const box = (x0, z0, x1, z1, y0, y1, op = WP) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, op);
  const ap = (th, r) => [c.O[0] + r * Math.sin(th), c.O[1] + r * Math.cos(th)];
  // atlas quad (SIGN rect) on a vertical face a->b ([x,z]; a on the viewer's left), y0..y1
  const signQ = (a, b, y0, y1, [px0, py0, px1, py1]) => { if (dry) return; const u0 = px0 / 1024, u1 = px1 / 1024, vt = 1 - py0 / 1024, vb = 1 - py1 / 1024;
    B('sign').q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 1, 1, [[u0, vb], [u1, vb], [u1, vt], [u0, vt]]); };
  const thX = (x, r) => Math.asin((x - c.O[0]) / r);
  const arcT = (r, t0, t1, n) => Array.from({ length: n + 1 }, (_, i) => ap(t0 + ((t1 - t0) * i) / n, r));
  const fx = (x0, y0, z0, x1, y1, z1, k) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); };
  const fill = (k, ring, y, down = false, holes = []) => { if (!dry) fillShape(B(k), ring, holes, y, down); };
  const face = (k, a, b, y0, y1) => { if (!dry) vq(B(k), a, b, y0, y1); };
  const wall = (a, b, y0, y1, mat, op = {}) => K.wallWithOpenings(a, b, { y0, y1, thick: 0.2, mat, revealMat: 'trim', caps: false, surface: 'concrete', ...op });
  // hall 224 west wall x at z (centreline); band(za, zb): the hall floor between its side walls (inner faces d off the centreline)
  const xAt = (z) => { for (let i = 0; i + 1 < HW.length; i++) { const [x0, z0] = HW[i], [x1, z1] = HW[i + 1]; if (z <= z1 || i === HW.length - 2) return x0 + ((x1 - x0) * (z - z0)) / (z1 - z0); } return XH; };
  const band = (za, zb, d = 0.15) => {
    const w = [[xAt(za) + d, za], ...HW.filter(([, z]) => z > za + 1e-3 && z < zb - 1e-3).map(([x, z]) => [x + d, z]), [xAt(zb) + d, zb]];
    return [...w, ...w.map(([x, z]) => [mx(x), z]).reverse()];
  };
  // closed door (dark frame, wood leaf, optional room plaque on the latch side) on the side sg of wall a->b, face d off its line
  const cdoor = (a, b, u, sg, y0, d = 0.1, plq = null, wd = 0.95) => {
    if (dry) return;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * sg, nz = ux * sg;
    const P = (v, e) => [a[0] + ux * v + nx * e, a[1] + uz * v + nz * e];
    vq(B('dark'), P(u - wd / 2 - 0.07, d + 0.006), P(u + wd / 2 + 0.07, d + 0.006), y0, y0 + 2.22);
    vq(B('wood'), P(u - wd / 2, d + 0.012), P(u + wd / 2, d + 0.012), y0, y0 + 2.15);
    if (plq) { const v = u + wd / 2 + 0.32, w = 0.13 * sg; signQ(P(v - w, d + 0.018), P(v + w, d + 0.018), y0 + 1.38, y0 + 1.64, SIGN[plq]); }
  };
  // dark wood leaves standing open (perpendicular to the wall, on side sg of a->b), dark frames, door threshold
  const leaves = (a, b, u, wd, y0, y1, sg) => {
    if (dry) return;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * sg, nz = ux * sg, lw = wd / 2 - 0.02;
    const ry = Math.atan2(nx, nz) - Math.PI / 2, ryw = Math.atan2(ux, uz) - Math.PI / 2;
    for (const e of [-1, 1]) {
      const j = [a[0] + ux * (u + (e * wd) / 2), a[1] + uz * (u + (e * wd) / 2)], cx = j[0] + nx * (0.15 + lw / 2) - ux * e * 0.03, cz = j[1] + nz * (0.15 + lw / 2) - uz * e * 0.03;
      K.box(B('wood'), cx, (y0 + y1) / 2, cz, lw, y1 - y0 - 0.02, 0.05, ry);
      const f = [j[0] + nx * 0.16 + ux * e * 0.04, j[1] + nz * 0.16 + uz * e * 0.04];
      K.box(B('dark'), f[0], (y0 + y1) / 2, f[1], 0.08, y1 - y0, 0.04, ryw);
    }
    const m = [a[0] + ux * u, a[1] + uz * u];
    K.box(B('dark'), m[0] + nx * 0.16, y1 + 0.04, m[1] + nz * 0.16, wd + 0.16, 0.08, 0.04, ryw);
    K.box(B('floor'), m[0], y0 + 0.002, m[1], wd, 0.004, 0.3, ryw);
  };
  const disc = (x, z, y, r = 0.14) => { if (dry) return; const Lt = B('light'); for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; Lt.tri([x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, 0], [0, 0], [0, 0]); } };
  const cans = (poly, y, x0, x1, z0, z1, st, m = 0.5, r = 0.12) => { for (let x = x0; x < x1; x += st) for (let z = z0; z < z1; z += st) if ([[0, 0], [m, m], [-m, -m], [m, -m], [-m, m]].every(([a, b]) => inPoly(x + a, z + b, poly))) disc(x, z, y - 0.006, r); };

  // ground storefront segments (same split as cl50.js nearKit): the SW + SE door banks open into the plan's vestibules
  const segs = [];
  for (let i = 0; i < c.n; i++) {
    const ta = c.thA + ((c.thB - c.thA) * i) / c.n, tb = c.thA + ((c.thB - c.thA) * (i + 1)) / c.n, tm = (ta + tb) / 2;
    segs.push({ ta, tb, tm, door: c.doors.some(([d0, d1]) => tm > d0 && tm < d1) });
  }
  const dW = segs.filter((s) => s.door && s.tm < 0), dE = segs.filter((s) => s.door && s.tm > 0);
  const tW0 = dW[0].ta, tW1 = dW[dW.length - 1].tb, tE0 = dE[0].ta, tE1 = dE[dE.length - 1].tb;
  const vW0 = ap(tW0, RI), vW1 = ap(tW1, RI), vE0 = ap(tE0, RI), vE1 = ap(tE1, RI); // vestibule corners on the storefront
  const tWi = thX(XWI, RI), tEi = thX(XEI, RI), tWu = thX(XWI, RU), tEu = thX(XEI, RU);
  const XHE = mx(XH), ARMW = [[-100.77, 107.6], [-100.77, 100.22], [-99.97, 100.22], [-99.97, 95.37], [-96.85, 95.37], [-96.85, HZ0]];
  const ARME = [[-66.43, 107.6], [-66.43, 101.7], [-66.63, 101.51], [-70.91, 93.09], [-71.71, 91.51], [-71.71, HZ0]];

  // ---------------------------------------------------------------- floor 1: floors, ceilings, floor colliders
  const FLR = [
    [-96.85, HZ0], [-91.75, HZ0], HW[1], [XH, ZN], [XA0, ZN], [XA0, ZA], [XA1, ZA], [XA1, ZN], [XHE, ZN], [XHE, 102.76], [mx(-91.75), HZ0],
    ...ARME.slice(1).reverse(), [-66.43, 101.89], [XEI, 101.89], ...arcT(RI, tEi, tWi, 24), [XWI, 101.89], [-100.77, 101.89], ...ARMW.slice(1, 5),
  ];
  fill('floor', FLR, FL);
  fill('hfloor', band(HZ0, ZN), FL);
  fill('cceil', [...ARMW, [-91.75, HZ0], HW[1], [XH, ZS], [XWI, ZS], [XWI, 107.6]], CC, true);
  fill('cceil', [...ARME, [mx(-91.75), HZ0], [XHE, 102.76], [XHE, ZS], [XEI, ZS], [XEI, 107.6]], CC, true);
  fill('cceil', [[XH, ZN], [XHE, ZN], [XHE, ZS], [XH, ZS]], CH, true);
  fill('cceil', [[XA0, ZA], [XA1, ZA], [XA1, ZN], [XA0, ZN]], AC, true);
  for (const x of [XH, XHE]) face('plaster', [x, ZN], [x, ZS], CH, CC);
  for (const [a, b] of [[vW0, vW1], [vE0, vE1]]) fill('cceil', [[a[0], ZS], [b[0], ZS], ...arcT(RI, a === vW0 ? tW1 : tE1, a === vW0 ? tW0 : tE0, 6)], VC, true);
  K.collide([[XWI - 0.3, 95.5], [XEI + 0.3, 95.5], ...arcT(RG, thX(XEI + 0.3, RG), thX(XWI - 0.3, RG), 16)], -0.3, FL, FLC);
  box(-97, HZ0 - 0.2, -69.6, 95.5, -0.3, FL, FLC);

  yield;
  // ---------------------------------------------------------------- storefront: glass door banks, vestibules, closed masses
  for (const s of segs) {
    const a = ap(s.ta, RI), b = ap(s.tb, RI);
    if (!s.door) { K.collide([a, b, ap(s.tb, RG + 0.02), ap(s.ta, RG + 0.02)], 0, SOFF, WP); continue; }
    // chord frame of the exterior opening (cl50.js: u 0.05..L-0.05, v 0.03..3.45, reveal depth 0.32)
    const A = ap(s.ta, RG), Bp = ap(s.tb, RG), L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), t = [Math.cos(s.tm), -Math.sin(s.tm)], n = [Math.sin(s.tm), Math.cos(s.tm)];
    const P = (u, d) => [A[0] + t[0] * u + n[0] * d, A[1] + t[1] * u + n[1] * d];
    if (!dry) {
      const Pl = B('plaster');
      vq(Pl, P(0, -0.32), P(L, -0.32), 3.45, VC); vq(Pl, P(0, -0.32), P(0.05, -0.32), FL, 3.45); vq(Pl, P(L - 0.05, -0.32), P(L, -0.32), FL, 3.45);
      vq(B('glass'), P(0.05, -0.3), P(L - 0.05, -0.3), 2.56, 3.45); // clear transom (the opaque parallax pane is in cl50.js's veil)
      const th = [P(0.05, -0.32), P(L - 0.05, -0.32), P(L - 0.05, 0), P(0.05, 0)]; // threshold at floor level
      vq(B('floor'), P(0.05, 0), P(L - 0.05, 0), 0, FL); // threshold riser up from the plaza paving
      B('floor').q([th[0][0], FL, th[0][1]], [th[1][0], FL, th[1][1]], [th[2][0], FL, th[2][1]], [th[3][0], FL, th[3][1]], 1, 1, th.map((p) => [p[0], p[1]]));
    }
    K.doubleGlassDoors(P(0.08, -0.2), P(L - 0.08, -0.2), { y0: FL, y1: 2.5, thick: 0.12, frameMat: 'bronze' });
    K.collide([P(0, -0.32), P(L, -0.32), P(L, 0.02), P(0, 0.02)], 2.5, SOFF, W);
    if (dry) K.navOpen.push([...ap(s.tm, 44), ...ap(s.tm, 40), 1.3]);
  }
  // vestibules 1H01 / 1H03: brick side walls, a bronze + glass inner screen with two door pairs onto the concourse
  for (const [a, b] of [[vW0, vW1], [vE0, vE1]]) {
    face('brick', [a[0], ZS], a, FL, VC); face('brick', [b[0], ZS], b, FL, VC);
    const L = b[0] - a[0], dws = [0.27 * L, 0.73 * L], wins = [], hw = 0.85;
    for (const [u0, u1] of [[0.05, dws[0] - hw - 0.05], [dws[0] + hw + 0.05, dws[1] - hw - 0.05], [dws[1] + hw + 0.05, L - 0.05]]) if (u1 - u0 > 0.15) wins.push({ u0, u1, y0: FL + 0.1, y1: FL + 2.7, glass: true });
    wall([a[0], ZS], [b[0], ZS], FL, VC, 'bronze', { thick: 0.12, frameMat: 'bronze', doors: dws.map((u) => ({ u, width: 1.7, y0: FL, y1: FL + 2.3, glass: true })), windows: wins });
    // cream bulkhead over the screen's window heads (render only; the screen's collider stays to VC): the concourse header and soffit land on it
    face('cceil', [a[0], ZS - 0.07], [b[0], ZS - 0.07], FL + 2.72, CC); face('plaster', [a[0], ZS + 0.07], [b[0], ZS + 0.07], FL + 2.72, VC);
    if (dry) K.navOpen.push([(a[0] + b[0]) / 2, ZS + 1.2, (a[0] + b[0]) / 2, ZS - 1.2, 2.2]);
  }
  // closed masses: SW corner rooms, offices 121-129 between the vestibules, SE corner rooms
  K.collide([[XWI - 0.3, ZS], [vW0[0], ZS], vW0, ...arcT(RG + 0.02, tW0, thX(XWI - 0.3, RG + 0.02), 4)], 0, SOFF, WP);
  K.collide([[vW1[0], ZS], [vE0[0], ZS], vE0, ...arcT(RG + 0.02, tE0, tW1, 14), vW1], 0, VC, WP);
  K.collide([[vE1[0], ZS], [XEI + 0.3, ZS], ...arcT(RG + 0.02, thX(XEI + 0.3, RG + 0.02), tE1, 4), vE1], 0, SOFF, WP);

  yield;
  // ---------------------------------------------------------------- concourse 1H02: S wall + office doors, N wall, alcove, columns
  face('brick', [XWI, ZS], [vW0[0], ZS], FL, CC); face('brick', [vE1[0], ZS], [XEI, ZS], FL, CC);
  face('brick', [vW1[0], ZS], [vE0[0], ZS], FL, CH);
  for (const [p, x] of [['r121', -94.6], ['r125', AX], ['r129', -72.6]]) cdoor([vW1[0], ZS], [vE0[0], ZS], x - vW1[0], -1, FL, 0, p);
  if (!dry) vq(B('dark'), [XWI, ZS - 0.01], [vW0[0], ZS - 0.01], FL, FL + 0.1);
  wall([XH, ZN], [XHE, ZN], FL, CH, 'plaster', { doors: [{ u: XA0 - XH + (XA1 - XA0) / 2, width: XA1 - XA0, y0: FL, y1: AC }] });
  // alcove 1H02A under the tiers: plaster sides + back, the building's title, two round columns
  face('plaster', [XA0, ZA], [XA0, ZN], FL, AC); face('plaster', [XA1, ZA], [XA1, ZN], FL, AC); face('plaster', [XA0, ZA + 0.01], [XA1, ZA + 0.01], FL, AC);
  box(XH, ZA - 0.1, XA0, ZN, 0, AC); box(XA1, ZA - 0.1, XHE, ZN, 0, AC); box(XA0, ZA - 0.1, XA1, ZA + 0.01, 0, AC);
  signQ([-88.6, ZA + 0.03], [-80.6, ZA + 0.03], 1.6, 2.6, SIGN.title);
  for (const x of [-86.64, -80.56]) { K.column(x, 108.06, { r: 0.3, seg: 16, y0: FL, y1: AC, mat: 'plaster', surface: 'concrete' }); fx(x - 0.36, AC - 0.12, 108.06 - 0.36, x + 0.36, AC, 108.06 + 0.36, 'trim'); }
  // hanging signs at the concourse ends
  for (const [x, kS] of [[-101.6, 'sw'], [-65.6, 'se']]) {
    const z = 109.9, hw = 1.2;
    fx(x - hw, 2.78, z - 0.03, x + hw, 3.4, z + 0.03, 'dark');
    signQ([x - hw, z + 0.035], [x + hw, z + 0.035], 2.8, 3.38, SIGN[kS]); // seen from the vestibules (facing -z)
    signQ([x + hw, z - 0.035], [x - hw, z - 0.035], 2.8, 3.38, SIGN.exit); // seen from the corridors (facing +z)
    for (const s of [-0.9, 0.9]) fx(x + s - 0.008, 3.4, z - 0.008, x + s + 0.008, CC, z + 0.008, 'steel');
  }

  yield;
  // ---------------------------------------------------------------- side corridors (arms) to the hall's front doors, N wall, masses
  for (let i = 0; i + 1 < ARMW.length; i++) wall(ARMW[i], ARMW[i + 1], FL, i === 0 ? UP : CC, 'plaster');
  for (let i = 0; i + 1 < ARME.length; i++) wall(ARME[i], ARME[i + 1], FL, i === 0 ? UP : CC, 'plaster');
  cdoor(ARMW[0], ARMW[1], 107.6 - 100.9, 1, FL); cdoor(ARMW[2], ARMW[3], 100.22 - 97.5, 1, FL); // 115, 113
  cdoor(ARME[2], ARME[3], 4.7, -1, FL); // 1U01
  { const NW = { thick: 0.3, mat: 'plaster', revealMat: 'trim', caps: false, surface: 'concrete' };
    K.wallWithOpenings([-96.85, 89.4], [-91.75, 89.4], { ...NW, y0: FL, y1: CC });
    K.wallWithOpenings([-91.75, 89.4], [mx(-91.75), 89.4], { ...NW, y0: FL, y1: HC, mat: 'cmu' });
    K.wallWithOpenings([mx(-91.75), 89.4], [-71.71, 89.4], { ...NW, y0: FL, y1: CC });
    cdoor([-96.85, 89.4], [-91.75, 89.4], 1.6, 1, FL, 0.15); cdoor([mx(-91.75), 89.4], [-71.71, 89.4], 2.2, 1, FL, 0.15); }
  if (!dry) for (const [x, zg] of [[XWI, ap(tWu, RU)[1]], [XEI, ap(tEu, RU)[1]]]) { vq(B('brick'), [x, 101.89], [x, zg], FL, UC); vq(B('dark'), [x, 107.6], [x, ZS], FL, FL + 0.1); }
  box(XWI - 0.3, 95.5, XWI, 118.2, 0, TOP); box(XEI, 95.5, XEI + 0.3, 118.2, 0, TOP); // exterior side walls
  box(XWI - 0.3, HZ0 - 0.3, -96.95, 95.47, 0, TOP); // west rooms N of the arm (wing)
  K.collide([[XWI - 0.3, 95.37], [-99.97, 95.37], [-99.97, 100.22], [-100.77, 100.22], [-100.77, 101.89], [XWI - 0.3, 101.89]], 0, TOP, WP); // rooms 113-117
  K.collide([[-96.85, HZ0 - 0.3], [-91.75, HZ0 - 0.3], [-97.93, 101.7], [-100.77, 101.7], [-100.77, 100.22], [-99.97, 100.22], [-99.97, 95.37], [-96.85, 95.37]], CC, TOP, WP); // 2nd floor over the W arm
  K.collide([[-66.43, 101.89], [XEI + 0.3, 101.89], [XEI + 0.3, 95.5], [-69.6, 95.5], [-69.6, HZ0], [-71.71, HZ0], [-71.71, 91.51], [-70.91, 93.09], [-66.63, 101.51], [-66.43, 101.7]], 0, TOP, WP); // 1U01
  K.collide([[mx(-91.75), HZ0 - 0.3], [-71.71, HZ0 - 0.3], [-71.71, 91.51], [-70.91, 93.09], [-66.63, 101.51], [-66.43, 101.7], [-69.27, 101.7]], CC, TOP, WP); // 2nd floor over the E arm
  box(XWI - 0.3, 95.5, XH, 101.7, CC, TOP); box(XHE, 95.5, XEI + 0.3, 101.7, CC, TOP); // 2nd-floor rooms N of the side lobbies
  box(-97, 86, -69.6, HZ0 - 0.3, 0, TOP); // behind the stage (rear block)
  K.collide(band(HZ0 - 0.3, HZR + 0.15, -0.3), HC, TOP, WP); // hall roof

  yield;
  // ---------------------------------------------------------------- stairs: two runs + landing in each corner well up to floor 2
  const st = { width: 1.8, tread: 0.3, maxStep: 0.21, mat: 'trim', riserMat: 'plaster', stringerMat: 'plaster', railMat: 'steel', surface: 'concrete' };
  for (const e of [-1, 1]) {
    const X = (x) => (e < 0 ? x : mx(x)), xo = e < 0 ? XWI : XEI, x1 = e < 0 ? XWI + 0.95 : XEI - 0.95, xin = X(-100.77);
    K.stairs({ ...st, x: x1, z: 107.6, dir: Math.PI, y0: FL, rise: YL - FL });
    const xc = X(-101.8), r2 = K.stairs({ ...st, x: xc, z: 104.3, dir: 0, y0: YL, rise: UP - YL, solidUnder: false, stringerMat: 'dark' }); // open steps
    const lx = [Math.min(xo, xin), Math.max(xo, xin)], ux = [Math.min(x1 + e * -0.9, xin), Math.max(x1 + e * -0.9, xin)];
    box(lx[0], 101.89, lx[1], 104.3, 0, YL); fx(lx[0], FL, 101.89, lx[1], YL - 0.03, 104.3, 'plaster'); fx(lx[0], YL - 0.03, 101.89, lx[1], YL, 104.3, 'trim'); // landing
    // under the upper run: a cream block store (dark base, trim cap) up to the landing level; above it the run is open
    box(ux[0], 104.3, ux[1], 107.6, 0, YL); fx(ux[0], FL, 104.3, ux[1], YL - 0.08, 107.6, 'cmu'); fx(ux[0] - 0.01, YL - 0.08, 104.3, ux[1] + 0.01, YL - 0.02, 107.62, 'trim');
    fx(ux[0] - 0.01, FL, 104.3, ux[1] + 0.01, FL + 0.1, 107.61, 'dark');
    K.railing([X(-103.15), 104.3], [X(-102.72), 104.3], { y0: YL, h: 1.0, mat: 'steel' }); // landing guard across the gap between the runs
    box(Math.min(X(-103.15), X(-103.11)), 104.3, Math.max(X(-103.15), X(-103.11)), 107.6, YL, YL + 1.0); // keeps the lower run off the block top
    if (!dry) { // upper run: plaster soffit under the steps, dark steel stringers (the open side's a deep fascia), guard mid-rails
      const h = r2.stepH, k = h / 0.3, n = r2.steps, z0 = 104.3, z1 = z0 + r2.length, ys = (u) => YL + h - 0.3 + u * k, yn = (u) => YL + h / 2 + u * k;
      B('plaster').q([xc - 0.9, ys(0), z0], [xc + 0.9, ys(0), z0], [xc + 0.9, ys(r2.length), z1], [xc - 0.9, ys(r2.length), z1]);
      for (const [s, t, y1] of [[e, 0.05, 0.12], [-e, 0.02, 0.06]]) {
        const xs = xc + s * (0.9 + (s === e ? 0.005 : 0) + t / 2), Dk = B('dark'), P = (dx, u, y) => [xs + dx * t / 2, y, z0 + u];
        for (const dx of [-1, 1]) Dk.q(P(dx, 0, ys(0) - 0.08), P(dx, r2.length, ys(r2.length) - 0.08), P(dx, r2.length, yn(r2.length) + h / 2 + y1), P(dx, 0, yn(0) + h / 2 + y1));
        Dk.q(P(-1, 0, yn(0) + h / 2 + y1), P(1, 0, yn(0) + h / 2 + y1), P(1, r2.length, yn(r2.length) + h / 2 + y1), P(-1, r2.length, yn(r2.length) + h / 2 + y1));
        Dk.q(P(-1, 0, ys(0) - 0.08), P(1, 0, ys(0) - 0.08), P(1, r2.length, ys(r2.length) - 0.08), P(-1, r2.length, ys(r2.length) - 0.08));
      }
      const xr = xc + e * 0.85, S = B('steel'), ua = 0.15, ub = (n - 0.5) * 0.3; // mid-rails under the kit's top rail (yn + 0.9) on the open side
      for (const f of [0.3, 0.6]) for (const dx of [-0.012, 0.012]) S.q([xr + dx, yn(ua) + f - 0.02, z0 + ua], [xr + dx, yn(ub) + f - 0.02, z0 + ub], [xr + dx, yn(ub) + f + 0.02, z0 + ub], [xr + dx, yn(ua) + f + 0.02, z0 + ua]);
    }
    face('brick', [lx[0], 101.89], [lx[1], 101.89], FL, UC);
    face('cmu', [xin + e * 0.104, 101.89], [xin + e * 0.104, 107.6], FL, UP); face('cmu', [xin - 0.1, 107.604], [xin + 0.1, 107.604], FL, CC); face('cmu', [xin, 107.604], [xin - e * 0.1, 107.604], CC, UP); // arm wall: block on the well face + its end
    face('plaster', [lx[0], 107.6], [lx[1], 107.6], CC, UP - 0.3); face('dark', [lx[0], 107.61], [lx[1], 107.61], UP - 0.3, UP + 0.02); // floor-2 slab edge + fascia over the well mouth
    K.railing([xin, 101.89], [xin, 107.6], { y0: UP, h: 1.0, mat: 'steel' });
    K.railing([xo, 107.6], [X(-102.7), 107.6], { y0: UP, h: 1.0, mat: 'steel' });
  }

  yield;
  // ---------------------------------------------------------------- floor 2: side lobbies + upper lobby behind the curtain wall
  const ARC2 = arcT(RU, tEu, tWu, 18);
  const UPF = [[-100.77, 101.7], [XH, 101.7], [XH, 110.1], [-95.54, 111.67], [-95.54, HZR], [-89.25, HZR], [-89.25, 117.34], [-77.94, 117.34], [-77.94, HZR],
    [mx(-95.54), HZR], [mx(-95.54), 111.67], [XHE, 110.1], [XHE, 101.7], [-66.43, 101.7], [-66.43, 107.6], [XEI, 107.6], ...ARC2, [XWI, 107.6], [-100.77, 107.6]];
  const UCP = [[XWI, 101.7], [XH, 101.7], [XH, 110.1], [-95.54, 111.67], [-95.54, HZR], [mx(-95.54), HZR], [mx(-95.54), 111.67], [XHE, 110.1], [XHE, 101.7], [XEI, 101.7], ...ARC2];
  fill('floor', UPF, UP); fill('cceil', UCP, UC, true);
  if (!dry) { const G = arcT(RU, tWu, tEu, 18); vstrip(B('glass'), G, 4.82, UC); vstrip(B('bronze'), G, UP, 4.82); }
  K.collide([[XWI, 107.6], [XH, 107.6], [XH, 110.1], [-95.54, 111.67], [-95.54, HZR], [mx(-95.54), HZR], [mx(-95.54), 111.67], [XHE, 110.1], [XHE, 107.6], [XEI, 107.6],
    ...arcT(RUC, thX(XEI, RUC), thX(XWI, RUC), 18)], SOFF, UP, FLC);
  box(-100.77, 101.7, XH, 107.6, SOFF, UP, FLC); box(XHE, 101.7, -66.43, 107.6, SOFF, UP, FLC);
  K.collide([[XWI, 101.7], [XEI, 101.7], ...arcT(RUC, thX(XEI, RUC), thX(XWI, RUC), 18)], UC, TOP, WP); // lobby roof
  // N walls of the side lobbies (room 216 doors), the rear alcoves + projection booth behind the hall's top row
  wall([-100.77, 101.7], [XH, 101.7], UP, UC, 'plaster'); wall([XHE, 101.7], [-66.43, 101.7], UP, UC, 'plaster');
  cdoor([-100.77, 101.7], [XH, 101.7], 1.15, 1, UP, 0.1, null, 0.9); cdoor([XHE, 101.7], [-66.43, 101.7], 1.15, 1, UP, 0.1, null, 0.9);
  wall([-89.25, HZR], [-89.25, 117.34], UP, UC, 'cmu', { doors: [{ u: 1.3, width: 1.4, y0: UP, y1: UP + 2.3 }] });
  wall([-77.94, HZR], [-77.94, 117.34], UP, UC, 'cmu', { doors: [{ u: 1.3, width: 1.4, y0: UP, y1: UP + 2.3 }] });
  leaves([-89.25, HZR], [-89.25, 117.34], 1.3, 1.4, UP, UP + 2.3, 1); leaves([-77.94, HZR], [-77.94, 117.34], 1.3, 1.4, UP, UP + 2.3, -1);
  wall([-86.69, HZR], [-86.69, 117.34], UP, UC, 'cmu'); wall([-80.5, HZR], [-80.5, 117.34], UP, UC, 'cmu');
  wall([-89.25, 117.34], [-77.94, 117.34], UP, UC, 'cmu');
  cdoor([-89.25, 117.34], [-77.94, 117.34], AX + 89.25, 1, UP, 0.1, 'r224a', 0.9); // projection booth 224A
  signQ([-89.368, 116.92], [-89.368, 117.18], UP + 1.38, UP + 1.64, SIGN.r224); signQ([-77.822, 117.18], [-77.822, 116.92], UP + 1.38, UP + 1.64, SIGN.r224);
  // lobby faces of the hall's rear wall + the alcove / booth block: dark base, trim crown (a: [x,z] start, b: end, sg: side, d: face offset, e0/e1: run-on)
  const strip = (a, b, sg, d, e0, e1, base = true) => {
    if (dry) return;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * sg * d, nz = ux * sg * d;
    const A = [a[0] - ux * e0 + nx, a[1] - uz * e0 + nz], Bq = [b[0] + ux * e1 + nx, b[1] + uz * e1 + nz];
    if (base) vq(B('dark'), A, Bq, UP, UP + 0.1);
    vq(B('trim'), A, Bq, UC - 0.14, UC);
  };
  for (const [P, sg] of [[HW, 1], [HE, -1]]) { strip(P[1], P[2], sg, 0.156, 0, 0.16); strip(P[2], P[3], sg, 0.156, 0.16, 0.16); strip(P[3], P[4], sg, 0.156, 0.16, 0.16); }
  strip([-95.54, HZR], [-89.35, HZR], 1, 0.156, 0.15, 0); strip([-77.84, HZR], [mx(-95.54), HZR], 1, 0.156, 0, 0.15);
  strip([-89.25, 117.34], [-77.94, 117.34], 1, 0.106, 0.1, 0.1);
  for (const [x, sg] of [[-89.25, 1], [-77.94, -1]]) {
    strip([x, HZR + 0.15], [x, 117.34], sg, 0.106, 0, 0.1, false);
    strip([x, HZR + 0.15], [x, 115.35], sg, 0.106, 0, 0); strip([x, 116.75], [x, 117.34], sg, 0.106, 0, 0.1);
  }
  for (const [x0, x1] of [[-89.25, -86.69], [-80.5, -77.94]]) { fill('floor', [[x0, HZR], [x1, HZR], [x1, 117.34], [x0, 117.34]], UP); fill('cceil', [[x0, HZR], [x1, HZR], [x1, 117.34], [x0, 117.34]], UP + 2.6, true); box(x0, HZR, x1, 117.34, UP + 2.6, TOP); }
  fill('dark', [[-86.69, HZR], [-80.5, HZR], [-80.5, 117.34], [-86.69, 117.34]], UP + 0.02); box(-86.69, HZR, -80.5, 117.34, UP, TOP); // booth
  for (const th of [-0.27, 0, 0.27]) { // benches along the glass
    const [x, z] = ap(th, 43.7), t = [Math.cos(th), -Math.sin(th)], n = [Math.sin(th), Math.cos(th)], hl = 1.2, hd = 0.25;
    const q = [[x - t[0] * hl - n[0] * hd, z - t[1] * hl - n[1] * hd], [x + t[0] * hl - n[0] * hd, z + t[1] * hl - n[1] * hd], [x + t[0] * hl + n[0] * hd, z + t[1] * hl + n[1] * hd], [x - t[0] * hl + n[0] * hd, z - t[1] * hl + n[1] * hd]];
    if (!dry) {
      K.box(B('walnut'), x, UP + 0.42, z, 2.4, 0.06, 0.5, Math.atan2(t[0], t[1]) - Math.PI / 2);
      for (const s of [-0.95, 0.95]) K.box(B('steel'), x + t[0] * s, UP + 0.2, z + t[1] * s, 0.06, 0.4, 0.42, Math.atan2(t[0], t[1]) - Math.PI / 2);
    }
    K.collide(q, UP, UP + 0.45, { surface: 'wood', noNav: true });
  }

  yield;
  // ---------------------------------------------------------------- Lecture Hall 224: CMU walls (the plan's splayed front + straight sides), doors
  const hw = { thick: 0.3, mat: 'cmu', revealMat: 'trim', caps: false, surface: 'concrete' }, FD = { u: 2.6, width: 1.8, y0: FL, y1: FL + 2.4 };
  for (const [P, sg] of [[HW, 1], [HE, -1]]) {
    const D0 = [P[0], P[1]];
    K.wallWithOpenings(D0[0], D0[1], { ...hw, y0: FL, y1: HC, doors: [FD] });
    leaves(D0[0], D0[1], FD.u, FD.width, FL, FL + 2.4, sg);
    { const L = Math.hypot(D0[1][0] - D0[0][0], D0[1][1] - D0[0][1]), ux = (D0[1][0] - D0[0][0]) / L, uz = (D0[1][1] - D0[0][1]) / L, nx = -uz * sg, nz = ux * sg, u = FD.u + 1.3;
      const c0 = [D0[0][0] + ux * u + nx * 0.17, D0[0][1] + uz * u + nz * 0.17], w = 0.13 * sg; // 224 plaque on the corridor face
      signQ([c0[0] - ux * w, c0[1] - uz * w], [c0[0] + ux * w, c0[1] + uz * w], FL + 1.38, FL + 1.64, SIGN.r224); }
    K.wallWithOpenings(P[1], [P[1][0], ZN], { ...hw, y0: FL, y1: HC });
    K.wallWithOpenings([P[1][0], ZN], P[2], { ...hw, y0: CH, y1: HC });
    K.wallWithOpenings(P[2], P[3], { ...hw, y0: VC, y1: HC }); K.wallWithOpenings(P[3], P[4], { ...hw, y0: VC, y1: HC });
  }
  K.wallWithOpenings([-95.54, HZR], [mx(-95.54), HZR], { ...hw, y0: UP, y1: HC, doors: [{ u: 7.52, width: 2.46, y0: UP, y1: UP + 2.6 }, { u: 16.37, width: 2.46, y0: UP, y1: UP + 2.6 }],
    windows: [{ u0: 8.95, u1: 14.94, y0: UP + 1.1, y1: UP + 2.1, glass: true }] });

  yield;
  // ---------------------------------------------------------------- stage, front wall (boards + screen), proscenium soffit, ceiling
  fx(-91.55, FL, HZ0, mx(-91.55), FL + 0.2, 91.55, 'wood');
  box(-91.55, HZ0, mx(-91.55), 91.55, FL, FL + 0.2, { surface: 'wood', noNav: true });
  if (!dry) {
    vq(B('dark'), [-90.7, 89.562], [-76.5, 89.562], 1.12, 2.62); vq(B('board'), [-90.6, 89.57], [-76.6, 89.57], 1.2, 2.55);
    vq(B('steel'), [-90.6, 89.58], [-76.6, 89.58], 1.12, 1.18);
    vq(B('dark'), [-88.7, 89.562], [-78.5, 89.562], 3.05, 3.15); vq(B('screen'), [-88.6, 89.57], [-78.6, 89.57], 3.15, 7.2);
    signQ([-87.7, 89.58], [-79.5, 89.58], 3.55, 6.8, SIGN.slide); // the projected slide (viewer faces -z: +x on the right)
    fx(-88.75, 7.2, 89.56, -78.45, 7.42, 89.82, 'dark'); // roller-screen housing
    fillShape(B('plaster'), band(HZ0, 95.9), [], SOFT, true); vq(B('plaster'), [xAt(95.9) + 0.15, 95.9], [mx(xAt(95.9) + 0.15), 95.9], SOFT, HC - 0.5);
  }
  // lectern (walnut body, dark sloped cap, monitor arm, gooseneck mic) + demo bench
  const LZ = 90.0;
  fx(-88.75, FL + 0.2, LZ, -87.75, FL + 1.3, LZ + 0.7, 'desk'); fx(-88.82, FL + 1.3, LZ - 0.05, -87.68, FL + 1.35, LZ + 0.77, 'dark');
  fx(-88.8, FL + 0.2, LZ + 0.68, -87.7, FL + 0.32, LZ + 0.75, 'dark');
  fx(-88.62, FL + 1.35, LZ + 0.13, -88.56, FL + 1.52, LZ + 0.19, 'dark'); fx(-88.9, FL + 1.52, LZ + 0.11, -88.28, FL + 1.9, LZ + 0.15, 'dark');
  fx(-87.98, FL + 1.35, LZ + 0.55, -87.95, FL + 1.75, LZ + 0.58, 'steel');
  box(-88.82, LZ - 0.05, -87.68, LZ + 0.77, FL + 0.2, FL + 1.35, { surface: 'wood', noNav: true });
  fx(-82.5, FL + 0.2, 90.3, -78.3, FL + 1.1, 91.1, 'walnut'); fx(-82.55, FL + 1.1, 90.25, -78.25, FL + 1.14, 91.15, 'dark');
  box(-82.55, 90.25, -78.25, 91.15, FL + 0.2, FL + 1.14, { surface: 'wood', noNav: true });
  const COF = [[-93.2, 99.2], [-74, 99.2], [-74, 112.6], [-93.2, 112.6]], HCP = band(95.9, HZR);
  fill('ceiling', HCP, HC - 0.5, true, [COF]); fill('ceiling', COF, HC, true);
  if (!dry) vstrip(B('plaster'), [...COF, COF[0]], HC - 0.5, HC);

  yield;
  // ---------------------------------------------------------------- seating: 14 tiers (FMS plan rake), 4 blocks a row, walnut tablet desks
  const yR = (i) => FL + i * TR, zR = (i) => T0 + i * TT;
  const baseAt = (z) => (z < ZA ? 0 : z < ZN ? AC : CH); // floor / alcove ceiling / concourse ceiling under the tiers
  const xa = (z) => -90.7 - (3.7 * (z - T0)) / 16.2; // side aisles splay with the walls
  let seats = 0;
  for (let i = 0; i < NR; i++) {
    const za = zR(i), zb = za + TT, y = yR(i), zm = (za + zb) / 2;
    if (i > 0) {
      fill('hfloor', band(za, zb), y);
      face('trim', [xAt(za) + 0.15, za], [mx(xAt(za) + 0.15), za], yR(i - 1), y);
      const cuts = [za, ...[ZA, ZN].filter((v) => v > za + 1e-3 && v < zb - 1e-3), zb];
      for (let k = 0; k + 1 < cuts.length; k++) K.collide(band(cuts[k], cuts[k + 1]), baseAt((cuts[k] + cuts[k + 1]) / 2), y, { surface: 'concrete', noNav: true });
    }
    const A = [[xa(zm), 1.1], [AX, 1.2], [mx(xa(zm)), 1.1]];
    if (i + 1 < NR) for (const [ac, aw] of A) { // aisle half steps
      const ty = y + TR / 2, z0 = zb - TT / 2;
      fx(ac - aw / 2, y, z0, ac + aw / 2, ty, zb, 'trim');
      box(ac - aw / 2, z0, ac + aw / 2, zb, baseAt((z0 + zb) / 2), ty, { surface: 'concrete', noNav: true });
    }
    const xL = Math.max(xAt(za), xAt(zb)) + 0.4, blocks = [[xL, A[0][0] - 0.55], [A[0][0] + 0.55, AX - 0.6], [AX + 0.6, A[2][0] - 0.55], [A[2][0] + 0.55, mx(xL)]];
    for (const [x0, x1] of blocks) {
      if (x1 - x0 < 0.7) continue;
      seats += K.seatRows({ x0, z0: za, x1, z1: zb }, { rows: 1, y0: y, tread: TT, rise: TR, aisles: [], dir: '+z', pitch: 0.65, seatMat: 'fabric', frameMat: 'desk', mat: 'hfloor', riserMat: 'trim' }).seats;
      if (!dry) { const Dk = B('desk'); K.box(Dk, (x0 + x1) / 2, y + 0.825, za + 0.17, x1 - x0 + 0.04, 0.05, 0.46); K.box(Dk, (x0 + x1) / 2, y + 0.76, za - 0.045, x1 - x0 + 0.04, 0.12, 0.03); }
    }
    if (i % 4 === 3) yield;
  }
  // cross-aisle behind the top row at the upper-lobby level (the alcove doors open onto it)
  { const zc = zR(NR); fill('hfloor', band(zc, HZR), UP); face('trim', [xAt(zc) + 0.15, zc], [mx(xAt(zc) + 0.15), zc], yR(NR - 1), UP);
    K.collide(band(zc, HZR), CH, UP, { surface: 'concrete' }); }

  yield;
  // ---------------------------------------------------------------- downlights, space panels (E wall), skirting
  if (!dry) {
    for (let x = -97.3; x < -69.9; x += 1.6) for (let z = 97.3; z < 114.4; z += 1.6) {
      if (!inPoly(x, z, HCP)) continue;
      const inC = x > -93.0 && x < -74.2 && z > 99.4 && z < 112.4, nearC = x > -93.6 && x < -73.6 && z > 98.8 && z < 113.0;
      if (inC) disc(x, z, HC - 0.006, 0.16); else if (!nearC) disc(x, z, HC - 0.506, 0.16);
    }
    for (let x = -90.2; x < -77; x += 2.2) { disc(x, 91.6, SOFT - 0.006); disc(x, 94.4, SOFT - 0.006); }
    // galaxy / Earth / shuttle panels (atlas thirds) high on the E wall, u towards +z as seen from the hall
    const Sp = B('space'), xe = XHE - 0.16;
    [[103.2, 105.6, 5.8, 8.0], [105.9, 107.5, 6.4, 7.75], [107.8, 110.0, 5.3, 7.0]].forEach(([za, zb, y0, y1], k) => {
      Sp.q([xe, y0, za], [xe, y0, zb], [xe, y1, zb], [xe, y1, za], 1, 1, [[k / 3, SPV0], [(k + 1) / 3, SPV0], [(k + 1) / 3, SPV1], [k / 3, SPV1]]);
      fx(xe + 0.005, y0 - 0.06, za - 0.06, xe + 0.015, y1 + 0.06, zb + 0.06, 'dark'); // standoff backer reveal
    });
  }
  cans([[XWI, 107.6], [XH, 107.6], [XH, ZS], [XWI, ZS]], CC, XWI + 0.9, XH, 108.2, ZS, 1.8, 0.4); cans([[XHE, 107.6], [XEI, 107.6], [XEI, ZS], [XHE, ZS]], CC, XHE + 0.9, XEI, 108.2, ZS, 1.8, 0.4);
  cans([[XH, ZN], [XHE, ZN], [XHE, ZS], [XH, ZS]], CH, XH + 1.2, XHE, ZN + 0.6, ZS, 2.0, 0.4);
  cans(UCP, UC, XWI + 0.9, XEI, 102.6, 121, 1.8, 0.6);
  for (const [x, z] of [[-99.6, 104.5], [-99.6, 98], [-95, 92.6], [-67.6, 104.5], [-69.4, 98], [-73.4, 92.6]]) disc(x, z, CC - 0.006, 0.12);

  yield;
  // ---------------------------------------------------------------- lights (8) + fake fill pools
  const lt = (x, y, z, i, d, color = 0xfff2e2) => K.light(x, y, z, { intensity: i, distance: d, color, decay: 1.6 });
  lt(-90, HC - 1.3, 99.5, 24, 20); lt(-77.2, HC - 1.3, 99.5, 24, 20); lt(AX, HC - 1.3, 108, 26, 22);
  lt(AX, SOFT - 0.8, 92, 18, 14);
  const WARM = 0xffdcb2; // concourse + upper lobby: warm 3000 K cans
  lt(-94.8, CH - 0.35, 109.9, 14, 14, WARM); lt(-72.4, CH - 0.35, 109.9, 14, 14, WARM);
  lt(-96.5, UC - 0.5, 115.5, 15, 15, WARM); lt(-70.7, UC - 0.5, 115.5, 15, 15, WARM);
  for (const [x, z, r] of [[-99.6, 104.5, 2.2], [-98.4, 97.8, 2.0], [-94.8, 92.6, 2.0], [-67.6, 104.5, 2.2], [-69.4, 97.8, 2.0], [-73.2, 92.6, 2.0],
    [-102.6, 109.6, 2.4], [-91, 109.9, 2.4], [AX, 108.4, 2.6], [-76.2, 109.9, 2.4], [-64.6, 109.6, 2.4], [(vW0[0] + vW1[0]) / 2, 113.2, 2.0], [(vE0[0] + vE1[0]) / 2, 113.2, 2.0]]) K.lightPool(x, z, r, { y: FL + 0.012, intensity: 0.26, color: WARM });
  for (const [x, z] of [[-101.6, 110.5], [-93, 117.5], [AX, 119.5], [-74.2, 117.5], [-65.6, 110.5]]) K.lightPool(x, z, 2.6, { y: UP + 0.012, intensity: 0.22, color: WARM });
  for (const x of [-89, AX, -78.2]) K.lightPool(x, 93.4, 2.2, { y: FL + 0.012, intensity: 0.2, sz: 0.6 }); // cans over the front floor

  yield;
  // ---------------------------------------------------------------- camera containment boxes, nav
  K.interior({ x0: XH - 0.2, z0: HZ0, x1: XHE + 0.2, z1: HZR + 0.15 }, 0, HC);
  K.interior({ x0: -89.3, z0: HZR, x1: -77.9, z1: 117.4 }, UP, UC);
  K.interior({ x0: XWI, z0: 107, x1: XEI, z1: ZS + 0.1 }, 0, CC);
  for (const [a, b] of [[vW0, vW1], [vE0, vE1]]) K.interior({ x0: a[0], z0: ZS, x1: b[0], z1: Math.min(a[1], b[1]) }, 0, VC);
  K.interior({ x0: -100.8, z0: HZ0, x1: -91.7, z1: 107.6 }, 0, CC); K.interior({ x0: -75.5, z0: HZ0, x1: -66.4, z1: 107.6 }, 0, CC);
  K.interior({ x0: XWI, z0: 101.89, x1: -100.77, z1: 107.6 }, 0, UC); K.interior({ x0: -66.43, z0: 101.89, x1: XEI, z1: 107.6 }, 0, UC);
  for (const [x0, x1] of [[XWI, XH], [XHE, XEI]]) K.interior({ x0, z0: 101.7, x1, z1: ap(thX(x0 === XWI ? XWI : XEI, RU), RU)[1] }, SOFF, UC);
  for (const [x0, x1] of [[XH, -89.25], [-77.94, XHE]]) K.interior({ x0, z0: 110, x1, z1: ap(thX(x0 === XH ? XH : XHE, RU), RU)[1] }, SOFF, UC);
  K.interior({ x0: -89.25, z0: 117.34, x1: -77.94, z1: ap(thX(-89.25, RU), RU)[1] }, SOFF, UC);
  if (dry) {
    K.navOpen.push([XWI + 1, 109.9, XEI - 1, 109.9, 2.0], [-99.6, 108.6, -99.6, 100.6, 1.8], [-99.6, 100.6, -98.2, 97.2, 1.6], [-98.2, 97.2, -94.8, 92.2, 1.6],
      [-67.6, 108.6, -67.6, 101.4, 1.8], [-67.6, 101.4, -73.2, 91.8, 1.6], [-90.5, 93.4, -76.7, 93.4, 2.4], [AX, 109.6, AX, 107.8, 3.0]);
    K.navDisc(-101.4, 112.4, 2.0); K.navDisc(-65.8, 112.4, 2.0);
  }
  return seats;
}
