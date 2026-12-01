// Black Cultural Center (Purdue BCC, OSM way/158620074, ArcGIS #279, 1997-99), generated in code. build(G, zone) -> { id, group, solids, update, stats }.
// Red-orange brick two-storey block (parapet ~9.4 m, taller NE block ~11 m on Russell St) with the cream cast-stone faceted rotunda at the
// 3rd St / Russell St corner (pilasters stepping above the parapet, two tiers of windows, banners), an arched brick portal with a cast-stone
// archivolt and medallion on the 3rd St face, the entrance in the notch beside the rotunda, and a white octagonal lantern on the roof.
import { CanvasTexture, DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from 'three';
import { Kit, materials, ashlarTex } from './lib/g4-west-kit.js';
import { inPoly } from './lib/common.js';

const ID = 'bcc';
const RING = [[-477.8, -25.5], [-479.1, -25.6], [-479.2, -21], [-478, -20.9], [-478.2, -12.9], [-459.4, -12.4], [-459.3, -14.8], [-457.8, -14.8], [-456.3, -14.8], [-455.3, -13.3], [-452.8, -11.8], [-450.1, -11.9], [-447.9, -13], [-446.6, -15.5], [-446.3, -17.9], [-447.6, -20.4], [-448.6, -21], [-445.8, -25.3], [-443.8, -25.2], [-443.4, -39.5], [-456.1, -39.8], [-456.1, -38.6], [-457.1, -38.6], [-458.5, -38.6], [-458.5, -41], [-463.8, -41.1], [-463.9, -39.9], [-477.4, -40.3]];
const DC = [-451.4, -16.9], DR = 5.4; // rotunda centre, octagon circumradius (vertices at multiples of 45 deg)
const H = 9.4, HT = 11.0, BK = 1 / 1.5; // parapet heights; brick uv scale (Bricks101 tile ~1.5 m)
const tall = (x, z) => x > -458.6 && z < -24.6; // the taller NE block

function bannerTex(seed) { // colourful artwork banners (photo: tour-BCC) - varied per pilaster: title, figure art, kente band
  const c = Object.assign(document.createElement('canvas'), { width: 192, height: 576 }), g = c.getContext('2d'), i = ((seed % 5) + 5) % 5;
  const BG = ['#9b1d20', '#5a2a88', '#1d6b3a', '#d9731a', '#1f4f9a'][i], AC = ['#f2c230', '#f39c2b', '#f2c230', '#2b1608', '#f6d24a'][i], FG = i === 3 ? '#fff4dc' : '#111';
  g.fillStyle = BG; g.fillRect(0, 0, 192, 576);
  g.fillStyle = '#fff'; g.font = 'bold 30px Arial'; g.textAlign = 'center';
  ['BLACK', 'CULTURAL', 'CENTER'].forEach((t, j) => g.fillText(t, 96, 44 + j * 34));
  g.fillStyle = AC; g.fillRect(16, 126, 160, 5);
  g.fillStyle = AC; g.beginPath(); g.arc(96, 270, 78, 0, 7); g.fill(); // sun disc behind the figure
  g.fillStyle = FG; g.strokeStyle = FG; g.lineCap = 'round';
  const head = (x, y) => { g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); };
  const limb = (pts, w = 12) => { g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); for (const q of pts.slice(1)) g.lineTo(...q); g.stroke(); };
  if (i % 2 === 0) { // drummer with a djembe
    head(88, 208); limb([[88, 226], [86, 292]], 22); limb([[86, 236], [116, 262], [124, 286]]); limb([[86, 236], [60, 262], [70, 286]]);
    g.beginPath(); g.ellipse(100, 300, 30, 9, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(72, 302); g.lineTo(128, 302); g.lineTo(112, 352); g.lineTo(88, 352); g.closePath(); g.fill();
    limb([[84, 292], [66, 336], [62, 362]], 14);
  } else { // dancer, arms raised
    head(96, 204); limb([[96, 222], [96, 286]], 20); limb([[96, 232], [64, 206], [52, 176]]); limb([[96, 232], [130, 214], [146, 186]]);
    g.beginPath(); g.moveTo(80, 282); g.lineTo(112, 282); g.lineTo(134, 336); g.lineTo(58, 336); g.closePath(); g.fill();
    limb([[86, 334], [76, 366]], 12); limb([[106, 334], [124, 362]], 12);
  }
  const K = ['#f2c230', '#1d6b3a', '#9b1d20', '#111', '#d9731a']; // kente band
  for (let y = 392; y < 560; y += 14) for (let x = 0; x < 192; x += 24) { g.fillStyle = K[(x / 24 + y / 14 + i) % 5]; g.fillRect(x, y, 24, 14); }
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 12; x < 192; x += 24) g.fillRect(x, 392, 3, 168);
  g.fillStyle = BG; g.fillRect(0, 560, 192, 16);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

function latticeTex() { // raised diamond (diaper) brickwork on the dark NE block: light header lines with a shadow edge, transparent elsewhere
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = c.getContext('2d');
  const lines = (col, w, dy) => { g.strokeStyle = col; g.lineWidth = w; for (const ox of [-256, 0, 256]) { g.beginPath(); g.moveTo(ox, dy); g.lineTo(ox + 256, 256 + dy); g.moveTo(ox + 256, dy); g.lineTo(ox, 256 + dy); g.stroke(); } };
  lines('rgba(30,20,18,0.85)', 34, 9); lines('rgb(128,94,86)', 30, 0);
  g.fillStyle = 'rgba(70,50,46,0.6)'; for (let y = 4; y < 256; y += 16) g.fillRect(0, y, 256, 2); // brick coursing on the raised lines
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t;
}

export async function build(G = {}, zone = {}) {
  const M = materials({
    caststone: new MeshStandardMaterial({ side: DoubleSide, map: ashlarTex({ base: [214, 196, 154], tile: 4, bw: 0.8, bh: 0.4, seed: 11, vary: 8 }), roughness: 0.85 }),
    lantern: new MeshStandardMaterial({ side: DoubleSide, color: 0xf0eee8, roughness: 0.5 }),
  });
  M.brickDark = M.brickDeep.clone(); M.brickDark.color.setHex(0x5e5052); // the taller NE block is a darker, browner brick (photo: tour-BCC)
  M.lattice = new MeshStandardMaterial({ side: DoubleSide, map: latticeTex(), transparent: true, alphaTest: 0.35, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  M.glassWarm = new MeshStandardMaterial({ side: DoubleSide, color: 0xe8c890, emissive: 0x3a2208, metalness: 0.3, roughness: 0.08, envMap: M.glass.envMap, envMapIntensity: 0.5, transparent: true, opacity: 0.35, depthWrite: false }); // warm, see-through
  M.interior = M.interior.clone(); M.interior.color.setHex(0xffe2ae); M.interior.emissive.setHex(0xd8903a); // lit warm rooms behind the glass
  const LK = 1 / 1.7; // lattice tile 1.7 m
  const k = new Kit(M);
  const sAt = (f, x, z) => (x - f.a[0]) * f.t[0] + (z - f.a[1]) * f.t[1];
  const near = (x, z, d) => Math.hypot(x - DC[0], z - DC[1]) < d;

  // ---------- punched windows in brick: cast-stone sill + soldier lintel ----------
  const punched = (f, holes) => { for (const h of holes) k.win(f, h[0], h[1], h[2], h[3], { dep: 0.22, cols: h[4] ?? 2, rows: h[5] ?? 2, sill: 'caststone', lintel: 'caststone', lintH: 0.25, glass: 'glassWarm', interior: 0.95 }); };
  const bands = (f, top, s0 = 0, s1 = f.L) => { // plinth, belt course and coping
    k.slab('caststone', f, s0, 0, s1, 0.55, 0, 0.06, 0.25);
    k.slab('caststone', f, s0, 4.25, s1, 4.5, 0, 0.06, 0.25);
    k.slab('caststone', f, s0 - 0.06, top - 0.32, s1 + 0.06, top, -0.32, 0.1, 0.25);
  };

  // ---------- walls of the ring (rotunda edges skipped) ----------
  for (let i = 0; i < RING.length; i++) {
    const a = RING[i], b = RING[(i + 1) % RING.length], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (near(mx, mz, 5.6)) continue;
    const f = k.face(a, b, RING), top = tall(mx, mz) ? HT : H, holes = [];
    const south = f.n[1] > 0.9 && mz > -13.5, east = f.n[0] > 0.9 && mx > -444, north = f.n[1] < -0.9, west = f.n[0] < -0.9 && mx < -470;
    if (south && f.L > 10) { // 3rd St face: two window bays west of the portal, portal, a tall window by the entrance
      for (const x of [-476.4, -473.4]) { const s = sAt(f, x, mz); holes.push([s - 0.6, 1.1, s + 0.6, 3.5, 1, 2], [s - 0.6, 5.2, s + 0.6, 7.7, 1, 2]); }
      const s = sAt(f, -461.6, mz); holes.push([s - 0.7, 1.1, s + 0.7, 7.7, 1, 4]);
      const ps = sAt(f, -467.6, mz); // open the main wall behind the portal arch so its glazing shows
      k.wall('brickDeep', f, 0, top, BK, [...holes, [ps - 1.55, 0, ps + 1.55, 5.65]], 0); punched(f, holes); bands(f, top);
      portal(f, ps, top);
      continue;
    }
    if (f.L < 2.6 && mz > -15.5 && mz < -12) { // cheek and entrance: cream cast-stone surround, glazed doors
      if (f.n[1] > 0.9) { // entrance glazing facing 3rd St
        k.wall('caststone', f, 0, top, 0.25, [[0.15, 0, f.L - 0.15, 3.3]]);
        k.win(f, 0.15, 0, f.L - 0.15, 3.3, { dep: 0.15, cols: 2, rowsAt: [2.5], sill: null, rev: 'caststone', glass: 'glassDark', interior: 0.6 });
        k.slab('dark', f, -0.4, 3.3, f.L + 0.4, 3.55, 0, 1.4); // flat canopy
      } else k.wall('caststone', f, 0, top, 0.25);
      continue;
    }
    if (east) { // Russell St face of the tall block: blind dark brick with brick piers and two slit windows
      const sl = [4.25, 7.75].map((s) => [s - 0.35, 1.2, s + 0.35, 8.6]);
      k.wall('brickDark', f, 0, top, BK, sl); k.wall('lattice', f, 0.6, top - 0.35, LK, sl, 0.03);
      for (const s of [0.4, 2.5, 6.0, 9.5, f.L - 0.4]) k.slab('brickDark', f, s - 0.4, 0.55, s + 0.4, top - 0.32, 0, 0.18, BK);
      for (const s of [4.25, 7.75]) k.win(f, s - 0.35, 1.2, s + 0.35, 8.6, { dep: 0.15, cols: 1, rows: 4, sill: 'caststone', glass: 'glassWarm', interior: 0.95 });
      k.slab('caststone', f, 0, 0, f.L, 0.55, 0, 0.06, 0.25); k.slab('caststone', f, -0.06, top - 0.32, f.L + 0.06, top, -0.32, 0.1, 0.25); continue;
    }
    if (top === HT && f.L > 1.5) { // other faces of the tall dark block: brick piers, no belt course
      k.wall('brickDark', f, 0, top, BK); k.wall('lattice', f, 0.6, top - 0.35, LK, [], 0.03);
      const n = Math.max(1, Math.round(f.L / 3.5)); for (let j = 0; j <= n; j++) { const s = Math.min(f.L - 0.4, Math.max(0.4, (f.L * j) / n)); k.slab('brickDark', f, s - 0.4, 0.55, s + 0.4, top - 0.32, 0, 0.18, BK); }
      k.slab('caststone', f, 0, 0, f.L, 0.55, 0, 0.06, 0.25); k.slab('caststone', f, -0.06, top - 0.32, f.L + 0.06, top, -0.32, 0.1, 0.25); continue;
    }
    if (f.L > 4.5 && (north || west || f.n[1] > 0.5)) { // generic window rhythm
      const n = Math.max(1, Math.floor((f.L - 1.5) / 3.6)), step = f.L / n;
      for (let j = 0; j < n; j++) { const s = step * (j + 0.5); holes.push([s - 0.55, 1.1, s + 0.55, 3.5, 1, 2], [s - 0.55, 5.2, s + 0.55, 7.7, 1, 2]); }
      if (north && mx < -460 && mx > -464) holes.splice(0, holes.length, [1.4, 0, 3.8, 2.8, 2, 1]); // service doors
    }
    k.wall('brickDeep', f, 0, top, BK, holes); punched(f, holes); bands(f, top);
  }
  // step walls of the tall NE block above the main roof
  for (const [a, b] of [[[-458.5, -38.6], [-458.5, -25.2]], [[-458.5, -25.2], [-445.6, -25.2]]]) {
    const f = k.face(a, b); const o = f.n[0] < 0 || f.n[1] > 0 ? f : k.face(b, a);
    k.wall('brickDark', o, H - 0.4, HT, BK); k.wall('lattice', o, H, HT - 0.35, LK, [], 0.03); k.slab('caststone', o, -0.06, HT - 0.32, o.L + 0.06, HT, -0.32, 0.1, 0.25);
  }
  k.flat('roofFlat', RING, H - 0.3, 0.3);
  k.prism('roofFlat', [[-458.5, -38.6], [-443.6, -38.6], [-443.6, -25.2], [-458.5, -25.2]], HT - 0.3, HT - 0.29, 0.3, { top: true });
  k.box('dark', -470, H - 0.3, -36, -466, H + 1.1, -32); k.box('dark', -455, HT - 0.3, -35, -451.5, HT + 0.9, -31.5); // rooftop units

  // ---------- arched brick portal on 3rd St (centre s, on face f) ----------
  function portal(f, s, top) {
    const W2 = 2.5, D = 0.6, R = 1.55, ys = 4.1, yT = top + 0.6, B = k.b('brickDeep'), n = 14;
    f = k.sub(f, s - W2, s + W2); const cs = W2, P = f.P;
    // front with arched hole: wall with rect hole over the arch bbox, then fill above the semicircle
    k.wall('brickDeep', f, 0, yT, BK, [[cs - R, 0, cs + R, ys + R]], D, 0);
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI * (1 - i / n), a1 = Math.PI * (1 - (i + 1) / n), s0 = cs + R * Math.cos(a0), s1 = cs + R * Math.cos(a1);
      B.q(P(s0, ys + R * Math.sin(a0), D), P(s1, ys + R * Math.sin(a1), D), P(s1, ys + R, D), P(s0, ys + R, D), BK, BK, [[s0 * BK, (ys + R * Math.sin(a0)) * BK], [s1 * BK, (ys + R * Math.sin(a1)) * BK], [s1 * BK, (ys + R) * BK], [s0 * BK, (ys + R) * BK]]);
      // reveal of the arch (cast stone), glass fan and archivolt ring
      const C = k.b('caststone'), Gl = k.b('glassDark'), y0 = ys + R * Math.sin(a0), y1 = ys + R * Math.sin(a1);
      C.q(P(s0, y0, D + 0.01), P(s1, y1, D + 0.01), P(s1, y1, -0.3), P(s0, y0, -0.3));
      Gl.tri(P(cs, ys, -0.3), P(s1, y1, -0.3), P(s0, y0, -0.3), [0, 0], [1, 0], [0, 1]);
      const R2 = R + 0.45, t0 = cs + R2 * Math.cos(a0), t1 = cs + R2 * Math.cos(a1);
      C.q(P(s0, y0, D + 0.04), P(s1, y1, D + 0.04), P(t1, ys + R2 * Math.sin(a1), D + 0.04), P(t0, ys + R2 * Math.sin(a0), D + 0.04));
    }
    k.slab('caststone', f, cs - R - 0.45, 0.55, cs - R, ys, D, D + 0.04); k.slab('caststone', f, cs + R, 0.55, cs + R + 0.45, ys, D, D + 0.04); // jambs
    k.slab('caststone', f, cs - 0.25, ys + R - 0.05, cs + 0.25, ys + R + 0.55, D, D + 0.1); // keystone
    k.win(f, cs - R, 0, cs + R, ys, { dep: 0.3, cols: 3, rowsAt: [2.6], sill: null, rev: 'caststone', glass: 'glassWarm', interior: 0.95 });
    // side returns and top of the portal block
    for (const sg of [-1, 1]) { const sx = cs + sg * W2; B.q(P(sx, 0, 0), P(sx, 0, D), P(sx, yT, D), P(sx, yT, 0)); }
    k.slab('caststone', f, cs - W2 - 0.08, yT - 0.35, cs + W2 + 0.08, yT, -0.1, D + 0.1, 0.25);
    // medallion above the arch
    const mc = ys + R + 1.35, mr = 0.75, Cm = k.b('caststone'), Dk = k.b('dark');
    for (let i = 0; i < 16; i++) { const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2; Cm.q(P(cs + mr * Math.cos(a0), mc + mr * Math.sin(a0), D + 0.06), P(cs + mr * Math.cos(a1), mc + mr * Math.sin(a1), D + 0.06), P(cs + (mr + 0.25) * Math.cos(a1), mc + (mr + 0.25) * Math.sin(a1), D + 0.06), P(cs + (mr + 0.25) * Math.cos(a0), mc + (mr + 0.25) * Math.sin(a0), D + 0.06)); Dk.tri(P(cs, mc, D + 0.03), P(cs + mr * Math.cos(a0), mc + mr * Math.sin(a0), D + 0.03), P(cs + mr * Math.cos(a1), mc + mr * Math.sin(a1), D + 0.03), [0, 0], [1, 0], [0, 1]); }
  }

  // ---------- rotunda: curved cast-stone drum (R 5.4, -45..180 deg) in five bays between buttress pilasters ----------
  // each bay: curved wall segments at the sides, a flat window panel (chord) in the middle with two tiers of tall paired windows
  const V = (deg, r = DR) => [DC[0] + Math.cos((deg * Math.PI) / 180) * r, DC[1] + Math.sin((deg * Math.PI) / 180) * r];
  const DT = 10.4; // drum parapet top
  const OF = (p, q) => { const f = k.face(p, q), mx = (p[0] + q[0]) / 2 - DC[0], mz = (p[1] + q[1]) / 2 - DC[1]; return f.n[0] * mx + f.n[1] * mz > 0 ? f : k.face(q, p); };
  const dBands = (o, x = 0) => {
    k.slab('caststone', o, -0.03, 0, o.L + 0.03, 0.6, 0, 0.12 + x, 0.25); // plinth
    k.slab('caststone', o, -0.03, 4.6, o.L + 0.03, 4.9, 0, 0.1 + x, 0.25); // string course
    k.slab('caststone', o, -0.03, 8.85, o.L + 0.03, 9.25, 0, 0.2 + x, 0.25); // cornice
    k.slab('caststone', o, -0.03, DT - 0.35, o.L + 0.03, DT, -0.3, 0.1 + x, 0.25); // parapet coping
  };
  const sg = DR * (1 - Math.cos(Math.PI / 16));
  for (let d = -45; d < 180; d += 45) {
    for (const j of [0, 1, 6, 7]) { const o = OF(V(d + (45 * j) / 8), V(d + (45 * (j + 1)) / 8)); k.wall('caststone', o, 0, DT, 0.25); dBands(o, 0.02); }
    const o = OF(V(d + 11.25), V(d + 33.75)), m = o.L / 2;
    const lo = [m - 0.78, 0.9, m + 0.78, 4.1], hi = [m - 0.95, 5.3, m + 0.95, 8.55];
    k.wall('caststone', o, 0, DT, 0.25, [lo, hi]);
    k.win(o, ...lo, { dep: 0.35, cols: 2, rows: 3, sill: 'caststone', rev: 'caststone', glass: 'glassWarm', interior: 1, frame: 'iron' });
    k.win(o, ...hi, { dep: 0.35, cols: 2, rows: 2, sill: 'caststone', rev: 'caststone', glass: 'glassWarm', interior: 1, frame: 'iron' });
    k.slab('caststone', o, m - 1.15, 9.45, m + 1.15, 9.6, 0, 0.06 + sg, 0.25); // panel moulding over the upper window
    k.slab('caststone', o, m - 1.0, 0.62, m + 1.0, 0.7, 0, 0.05 + sg, 0.25); // apron under the lower window
    for (const [y0, y1] of [[4.98, 5.12]]) k.slab('caststone', o, m - 1.25, y0, m + 1.25, y1, 0, 0.04 + sg, 0.25);
    for (const x of [m - 1.25, m + 1.17]) k.slab('caststone', o, x, 0.7, x + 0.08, 4.6, 0, 0.04 + sg, 0.25); // panel margins framing the lower window
    for (const x of [m - 1.25, m + 1.17]) k.slab('caststone', o, x, 5.12, x + 0.08, 8.85, 0, 0.04 + sg, 0.25);
    for (const x of [m - 1.15, m + 1.07]) k.slab('caststone', o, x, 9.25, x + 0.08, 9.6, 0, 0.06 + sg, 0.25);
    dBands(o, sg);
  }
  { const ring = []; for (let i = 0; i < 32; i++) ring.push(V((i / 32) * 360)); k.flat('roofFlat', ring, DT - 0.35, 0.3); }
  // buttress pilasters at the bay joints: wide, deep, stepping back twice above the parapet, capped
  for (let d = -45; d <= 180; d += 45) {
    const u = [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)], t = [-u[1], u[0]], c = V(d, DR);
    const box = (w, dp, y0, y1, out = 0) => { const cx = c[0] + u[0] * out, cz = c[1] + u[1] * out; k.prism('caststone', [[cx - t[0] * w - u[0] * dp, cz - t[1] * w - u[1] * dp], [cx + t[0] * w - u[0] * dp, cz + t[1] * w - u[1] * dp], [cx + t[0] * w + u[0] * dp, cz + t[1] * w + u[1] * dp], [cx - t[0] * w + u[0] * dp, cz - t[1] * w + u[1] * dp]], y0, y1, 0.25, { bottom: y0 > 0.05 }); };
    box(0.86, 0.62, 0, 0.75, 0.24); // base
    box(0.76, 0.52, 0.75, DT + 0.25, 0.25); // shaft
    box(0.82, 0.58, 4.6, 4.95, 0.25); box(0.82, 0.58, 8.85, 9.3, 0.25); // bands carried across
    box(0.7, 0.46, DT + 0.25, 11.15, 0.22); // single setback above the parapet (photo: tour-BCC)
    box(0.76, 0.5, 11.15, 11.4, 0.22); // cap
    box(0.8, 0.56, 6.9, 7.0, 0.25); box(0.8, 0.56, 2.6, 2.7, 0.25); // rusticated joints across the shaft
    { const g = V(d, DR + 0.95); k.box('dark', g[0] - 0.18, 0, g[1] - 0.18, g[0] + 0.18, 0.28, g[1] + 0.18); } // ground uplight
    if (d >= -45 && d <= 135) { // banner on brackets on the street-facing pilasters (two back-to-back planes so text reads from both sides)
      const bc = V(d, DR + 1.45);
      const bmat = new MeshStandardMaterial({ map: bannerTex(d / 45 + 1), roughness: 0.8 });
      for (const flip of [0, Math.PI]) { const bm = new Mesh(new PlaneGeometry(1.0, 3.3), bmat); bm.position.set(bc[0] + t[0] * (flip ? -0.01 : 0.01), 7.15, bc[1] + t[1] * (flip ? -0.01 : 0.01)); bm.rotation.y = Math.atan2(t[0], t[1]) + flip; k.extra.push(bm); }
      k.box('iron', bc[0] - 0.03, 8.85, bc[1] - 0.03, bc[0] + 0.03, 8.92, bc[1] + 0.03);
      const ce = V(d, DR + 0.75); k.prism('iron', [[ce[0] - 0.03, ce[1] - 0.03], [bc[0] + 0.03, bc[1] - 0.03], [bc[0] + 0.03, bc[1] + 0.03], [ce[0] - 0.03, ce[1] + 0.03]], 8.85, 8.9, 1);
    }
  }

  // ---------- white octagonal roof lantern ----------
  { const c = [-461.5, -26.5], r = 2.3, ring = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; ring.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); }
    k.prism('lantern', ring, H - 0.3, 10.6, 1); 
    for (let i = 0; i < 8; i++) { const f = k.face(ring[i], ring[(i + 1) % 8], ring); k.quad(k.b('glassDark'), f, 0.2, 10.6, f.L - 0.2, 12.0, 0); }
    for (let i = 0; i < 8; i++) { const a = ring[i]; k.box('lantern', a[0] - 0.1, 10.6, a[1] - 0.1, a[0] + 0.1, 12.0, a[1] + 0.1); }
    const ring2 = ring.map(([x, z]) => [c[0] + (x - c[0]) * 1.08, c[1] + (z - c[1]) * 1.08]); k.prism('lantern', ring2, 12.0, 12.45, 1, { bottom: true });
    k.prism('lantern', ring.map(([x, z]) => [c[0] + (x - c[0]) * 0.8, c[1] + (z - c[1]) * 0.8]), 12.45, 12.9, 1); }

  // ---------- site: entrance walk, beds of ornamental grass, lamps ----------
  k.flat('walk', [[-461.2, -12.5], [-454.5, -12.5], [-454.5, -7.8], [-461.2, -7.8]], 0.035, 0.25);
  k.flat('walk', [[-459.3, -14.9], [-455.6, -14.9], [-455.6, -12.4], [-459.3, -12.4]], 0.04, 0.25);
  k.flat('mulch', [[-478.2, -12.85], [-461.2, -12.45], [-461.2, -10.3], [-478.2, -10.5]], 0.03, 0.3);
  k.flat('mulch', [[-454.5, -11.6], [-446, -11.6], [-443, -16], [-443, -25], [-445.2, -25.2], [-446, -21], [-445.8, -14.5], [-449.5, -11.9]], 0.03, 0.3);
  for (let x = -477.5; x < -462; x += 0.75) k.tuft(x, -11.5 + Math.sin(x * 2.3) * 0.35, 0.5, 1.0);
  for (let a = 0; a < 1; a += 0.06) { const p = V(-30 + a * 160, DR + 1.5 + Math.sin(a * 40) * 0.3); if (inPoly(p[0], p[1], RING)) continue; k.tuft(p[0], p[1], 0.5, 0.95); }
  for (const [x, z] of [[-462.5, -8.6], [-453.2, -8.6]]) k.lamp(x, z, 4.2);

  // ---------- far LOD ----------
  k.prism('brickDeep', RING, 0, H, BK, { far: true });
  k.prism('brickDeep', [[-458.5, -38.6], [-443.6, -38.6], [-443.6, -25.2], [-458.5, -25.2]], H, HT, BK, { far: true });
  { const ring = []; for (let d = 0; d < 360; d += 22.5) ring.push(V(d, DR + 0.05)); k.prism('caststone', ring, 0, DT, 0.25, { far: true });
    for (let d = -45; d <= 180; d += 45) { const c = V(d, DR + 0.3); k.box('caststone', c[0] - 0.6, 0, c[1] - 0.6, c[0] + 0.6, 11.4, c[1] + 0.6, 0.25, true); } }
  k.prism('lantern', [[-463.6, -28.6], [-459.4, -28.6], [-459.4, -24.4], [-463.6, -24.4]], H, 12.6, 1, { far: true });

  const { group, tris, trisFar, draws, drawsFar } = k.finish(ID, [-461, -26]);
  return { id: ID, group, solids: [RING], stats: { tris, trisFar, draws, drawsFar }, update() {} };
}
