// Black Cultural Center (Purdue BCC, OSM way/158620074, ArcGIS #279, Blackburn Architects 1999)
// Two-tone buff cast-stone ground storey + diamond-frieze red-brick upper storey on S & W wings, SE golden-buff cast-stone
// rotunda with 5 artwork banners & white octagonal lantern, freestanding South 3rd St 3/4-circular keyhole arch portal with
// 4 carved geometric medallions & twin cylindrical planters, and NE Great-Zimbabwe diaper-brick auditorium block.
import { CanvasTexture, DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from 'three';
import { Kit, materials, ashlarTex } from './lib/g4-west-kit.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import { inPoly } from './lib/common.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/bcc.json';

const ID = 'bcc';
const RING = [
  [-477.8, -25.5], [-479.1, -25.6], [-479.2, -21], [-478, -20.9], [-478.2, -12.9],
  [-459.4, -12.4], [-459.3, -14.8], [-457.8, -14.8], [-456.3, -14.8], [-455.3, -13.3],
  [-452.8, -11.8], [-450.1, -11.9], [-447.9, -13], [-446.6, -15.5], [-446.3, -17.9],
  [-447.6, -20.4], [-448.6, -21], [-445.8, -25.3], [-443.8, -25.2], [-443.4, -39.5],
  [-456.1, -39.8], [-456.1, -38.6], [-457.1, -38.6], [-458.5, -38.6], [-458.5, -41],
  [-463.8, -41.1], [-463.9, -39.9], [-477.4, -40.3],
];
const DC = [-451.4, -16.9], DR = 5.4; // SE rotunda centre & radius
const H = 9.4, HT = 11.0, SPLIT = 4.65, BK = 1 / 1.5, FR0 = 7.6, FR1 = 8.8; // FR: diamond-net frieze band
const tall = (x, z) => x > -458.6 && z < -24.6; // taller NE Great-Zimbabwe brick block

// Rotunda artwork banners (photo 01: navy with a gold head panel carrying BLACK CULTURAL CENTER in black, a dancer figure on a
// gold disc, gold foot band; photo 02: one burnt-orange banner with a dark disc emblem)
function bannerTex(seed) {
  const c = Object.assign(document.createElement('canvas'), { width: 192, height: 576 }), g = c.getContext('2d'), i = ((seed % 5) + 5) % 5;
  const orange = i === 3, BG = orange ? '#c8641c' : ['#1c2756', '#22306a', '#1a2350', '#c8641c', '#1f2b60'][i], AC = '#e9b92c';
  g.fillStyle = BG; g.fillRect(0, 0, 192, 576);
  g.fillStyle = AC; g.fillRect(10, 10, 172, 120);
  g.fillStyle = '#141414'; g.font = 'bold 34px Arial'; g.textAlign = 'center';
  ['BLACK', 'CULTURAL', 'CENTER'].forEach((t, j) => g.fillText(t, 96, 48 + j * 36));
  g.fillStyle = orange ? '#3a1d0c' : AC; g.beginPath(); g.arc(96, 300, 70, 0, 7); g.fill();
  const FG = orange ? '#e9b92c' : '#141414'; g.fillStyle = FG; g.strokeStyle = FG; g.lineCap = 'round';
  const limb = (pts, w = 11) => { g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); for (const q of pts.slice(1)) g.lineTo(...q); g.stroke(); };
  if (orange) { g.beginPath(); g.ellipse(96, 300, 26, 48, 0, 0, 7); g.fill(); g.strokeStyle = '#c8641c'; limb([[96, 256], [96, 344]], 4); }
  else if (i % 2 === 0) { g.beginPath(); g.arc(90, 246, 13, 0, 7); g.fill(); limb([[90, 262], [92, 318]], 20); limb([[90, 272], [122, 252], [136, 228]]); limb([[90, 272], [60, 290], [52, 312]]); limb([[92, 316], [72, 352], [64, 372]], 13); limb([[92, 316], [118, 346], [134, 352]], 13); }
  else { g.beginPath(); g.arc(98, 244, 13, 0, 7); g.fill(); limb([[98, 260], [98, 316]], 20); limb([[98, 270], [64, 246], [56, 220]]); limb([[98, 270], [132, 250], [142, 222]]); g.beginPath(); g.moveTo(80, 312); g.lineTo(116, 312); g.lineTo(134, 362); g.lineTo(62, 362); g.closePath(); g.fill(); }
  g.fillStyle = AC; g.fillRect(10, 420, 172, 10); g.fillRect(10, 540, 172, 26);
  g.fillStyle = orange ? '#3a1d0c' : '#e9e2c8'; g.font = 'bold 22px Arial'; g.fillText('PURDUE', 96, 470); g.font = '18px Arial'; g.fillText('1970', 96, 500);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

// Diamond-net frieze (photo 02 / 06): thin crossed diagonals of darker brick, stepped one brick per course, between two darker
// header courses. Transparent decal laid over the ordinary brick so the brick and its mortar read through. Tile 1.2 x 1.2 m
// (16 courses of 75 mm), diamonds 0.6 m wide x 0.525 m tall, two rows in the band.
function latticeTex(y0) {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = c.getContext('2d'), CH = 32;
  let r = 7; const R = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const dark = (x, y, w, a) => { g.fillStyle = `rgba(${52 + R() * 16},${24 + R() * 8},${20 + R() * 6},${a})`; g.fillRect(x, y + 2, w, CH - 4); };
  for (let x = 0; x < 512; x += 52) { dark(x + 1, 0, 50, 0.55); dark(x + 1, 15 * CH, 50, 0.55); }
  for (let row = 1; row < 15; row++) {
    const yc = row * CH + CH / 2;
    for (let k = -1; k <= 2; k++) for (const sg of [1, -1]) {
      const x = sg * (128 * (yc - CH)) / 112 + k * 256;
      for (const xx of [x, x + 512, x - 512]) dark(Math.round(xx - 24), row * CH, 48, 0.62);
    }
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8;
  t.offset.y = -((y0 / 1.2) % 1); return t;
}

// NE auditorium block (photo 07): darker red-brown brick with a diaper of darker burnt headers in diagonal lines (2.4 m tile).
function diaperTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = c.getContext('2d'), CH = 16; // 32 courses of 75 mm
  let r = 11; const R = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < 32; row += 2) {
    const yc = row * CH + CH / 2;
    for (let k = -1; k <= 4; k++) for (const sg of [1, -1]) {
      const x = sg * (yc * 128) / 192 + k * 256;
      for (const xx of [x, x + 512, x - 512]) { g.fillStyle = `rgba(${40 + R() * 14},${20 + R() * 8},${18 + R() * 6},${0.5 + R() * 0.2})`; g.fillRect(Math.round(xx - 11), row * CH + 1, 22, CH - 2); }
    }
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t;
}

// Carved square African geometric cast-stone relief medallion for keyhole portal (photo 02)
function medallionTex(variant) {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d');
  g.fillStyle = '#d4c198'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#8b7650'; g.lineWidth = 6; g.strokeRect(6, 6, 116, 116);
  g.strokeStyle = '#6c5a3c'; g.lineWidth = 5;
  if (variant % 2 === 0) {
    // Concentric diamond & cross motif
    g.beginPath(); g.moveTo(64, 16); g.lineTo(112, 64); g.lineTo(64, 112); g.lineTo(16, 64); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(64, 34); g.lineTo(94, 64); g.lineTo(64, 94); g.lineTo(34, 64); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(64, 16); g.lineTo(64, 112); g.moveTo(16, 64); g.lineTo(112, 64); g.stroke();
  } else {
    // Stepped chevron / Adinkra geometric relief
    for (const s of [22, 40]) g.strokeRect(s, s, 128 - 2 * s, 128 - 2 * s);
    g.beginPath(); g.moveTo(22, 22); g.lineTo(106, 106); g.moveTo(106, 22); g.lineTo(22, 106); g.stroke();
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function build(G = {}, zone = {}) {
  void G; void zone;
  const bccWarmGlass = parallaxGlassMaterial({
    color: 0x6e6458, room: [3.2, 4.2, 5.2], lit: 0.72,
    warm: [1.0, 0.78, 0.44], cool: [0.95, 0.84, 0.62], wall: [0.68, 0.58, 0.46],
    strength: 1.25, fresnel: 1.05, seed: 41, name: 'bcc_parallax_warm',
  });
  const bccBronzeGlass = parallaxGlassMaterial({
    color: 0x4c4844, room: [2.8, 3.8, 4.8], lit: 0.55,
    warm: [1.0, 0.78, 0.48], cool: [0.85, 0.88, 0.92], wall: [0.62, 0.56, 0.48],
    strength: 1.05, fresnel: 1.15, seed: 43, name: 'bcc_parallax_bronze',
  });

  const M = materials({
    // ground storey: buff cast-stone units ~0.67 x 0.4 m with fine joints (photo 05), 4 m tile at k 0.25
    caststone: new MeshStandardMaterial({ side: DoubleSide, map: ashlarTex({ base: [214, 199, 164], tile: 4, bw: 4 / 6, bh: 0.4, joint: 0.006, seed: 12, vary: 7 }), roughness: 0.84 }),
    // rotunda: slightly warmer golden-buff square panels ~0.67 m (photo 01 / 02)
    rotunda: new MeshStandardMaterial({ side: DoubleSide, map: ashlarTex({ base: [212, 192, 150], tile: 4, bw: 4 / 6, bh: 4 / 6, joint: 0.005, seed: 13, vary: 6, bond: 0 }), roughness: 0.8 }),
    castDark: new MeshStandardMaterial({ side: DoubleSide, color: 0xb6a17a, roughness: 0.86 }),
    bronze: new MeshStandardMaterial({ side: DoubleSide, color: 0x3a2f28, metalness: 0.55, roughness: 0.42 }),
    mahogany: new MeshStandardMaterial({ side: DoubleSide, color: 0x4b2a1c, roughness: 0.52 }),
    lantern: new MeshStandardMaterial({ side: DoubleSide, color: 0xf2f0ea, roughness: 0.5 }),
    lattice: new MeshStandardMaterial({ side: DoubleSide, map: latticeTex(FR0), transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    diaper: new MeshStandardMaterial({ side: DoubleSide, map: diaperTex(), transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    sedumPink: new MeshStandardMaterial({ color: 0xc98a98, roughness: 0.95 }),
    sedumWhite: new MeshStandardMaterial({ color: 0xd9dcc0, roughness: 0.95 }),
    sedumLeaf: new MeshStandardMaterial({ color: 0x7d9a5c, roughness: 0.95 }),
    box: new MeshStandardMaterial({ color: 0x34502a, roughness: 0.95 }),
    shrubY: new MeshStandardMaterial({ color: 0x9aa84a, roughness: 0.95 }),
    planter: new MeshStandardMaterial({ side: DoubleSide, color: 0xa4a29c, roughness: 0.88 }),
    flowers: new MeshStandardMaterial({ side: DoubleSide, color: 0xe6be46, roughness: 0.92 }),
    glassWarm: bccWarmGlass,
    glassBronze: bccBronzeGlass,
  });
  M.brickNE = M.brickDeep.clone(); M.brickNE.color.setHex(0x9c6c62); // NE block: deeper, browner brick (photo 07)
  const k = new Kit(M);
  const sAt = (f, x, z) => (x - f.a[0]) * f.t[0] + (z - f.a[1]) * f.t[1];
  const near = (x, z, d) => Math.hypot(x - DC[0], z - DC[1]) < d;

  // Punched dark-bronze windows with cast-stone sills
  const punched = (f, holes) => {
    for (const h of holes) {
      k.win(f, h[0], h[1], h[2], h[3], { dep: 0.24, cols: h[4] ?? 1, rows: h[5] ?? 2, frame: 'bronze', rev: 'caststone', sill: 'caststone', sillH: 0.14, sillO: 0.08, glass: 'glassBronze' });
    }
  };

  // sloped weathering (wash) on top of a projecting course: from (y, o) up/back to (y + rise, 0)
  const wash = (key, f, s0, s1, y, o, rise) => k.b(key).q(f.P(s0, y, o), f.P(s1, y, o), f.P(s1, y + rise, 0), f.P(s0, y + rise, 0), 0.25, 0.25);
  // Two-tone wall for the South & West wings (photo 02 / 05 / 06): buff cast-stone ground storey (0..4.65 m) with raised vertical
  // pilaster strips every ~3.1 m and a projecting sloped water table, red-brick upper storey, diamond-net frieze decal in the brick
  // just under a thin cast-stone coping (no heavy cornice).
  const twoToneWall = (f, holes = []) => {
    k.wall('caststone', f, 0, SPLIT, 0.25, holes);
    const n = Math.max(1, Math.round(f.L / 3.1));
    for (let j = 0; j <= n; j++) {
      const s = Math.min(f.L - 0.09, Math.max(0.09, (f.L * j) / n));
      if (holes.some((h) => h[1] < SPLIT && s > h[0] - 0.3 && s < h[2] + 0.3)) continue;
      k.slab('caststone', f, s - 0.085, 0, s + 0.085, SPLIT - 0.2, 0, 0.045, 0.25);
    }
    k.slab('caststone', f, -0.02, SPLIT - 0.2, f.L + 0.02, SPLIT, 0, 0.1, 0.25);
    wash('caststone', f, -0.02, f.L + 0.02, SPLIT, 0.1, 0.1);
    k.wall('brickDeep', f, SPLIT, H - 0.12, BK, holes);
    k.wall('lattice', f, FR0, FR1, 1 / 1.2, holes, 0.004);
    k.slab('castDark', f, -0.03, H - 0.12, f.L + 0.03, H, -0.04, 0.035, 0.25);
  };
  // NE Russell St auditorium block (photo 01 / 03 / 07): windowless deep red-brown brick to grade with a diaper of burnt headers,
  // thin light coping only.
  const neWall = (f, y0, top) => {
    k.wall('brickNE', f, y0, top - 0.14, BK);
    k.wall('diaper', f, Math.max(y0, 0.35), top - 0.5, 1 / 2.4, [], 0.004);
    k.slab('castDark', f, -0.03, top - 0.14, f.L + 0.03, top, -0.04, 0.035, 0.25);
  };

  // ================================================================
  // 1. PERIMETER WALLS (skipping SE rotunda arc)
  // ================================================================
  for (let i = 0; i < RING.length; i++) {
    const a = RING[i], b = RING[(i + 1) % RING.length], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (near(mx, mz, 5.6)) continue;
    const f = k.face(a, b, RING), top = tall(mx, mz) ? HT : H, holes = [];
    const south = f.n[1] > 0.9 && mz > -13.5;
    const east = f.n[0] > 0.9 && mx > -444;
    const north = f.n[1] < -0.9;
    const west = f.n[0] < -0.9 && mx < -470;
    const westShaft = mx < -477.7 && mz > -26 && mz < -20.5; // projecting red-brick stair shaft on West wing (photo 06)

    // South 3rd St wing: buff cast-stone ground + red brick upper + diamond frieze + freestanding 3/4-circular keyhole portal
    if (south && f.L > 10) {
      // Narrow ground-floor windows in cast stone (photo 02 & 05) + small square upper windows under diamond frieze
      for (const x of [-476.2, -473.6, -470.8, -465.2, -462.4]) {
        const s = sAt(f, x, mz);
        if (Math.abs(x - -461.4) > 2.2) holes.push([s - 0.42, 1.05, s + 0.42, 3.35, 1, 2]);
      }
      for (const x of [-476.2, -473.4, -470.6, -467.8, -465.0, -462.2]) {
        const s = sAt(f, x, mz);
        holes.push([s - 0.48, 5.75, s + 0.48, 7.15, 1, 1]);
      }
      twoToneWall(f, holes);
      punched(f, holes);
      // Freestanding South 3rd St 3/4-circular keyhole arch portal just west of the entrance notch (photo 02)
      portal(f, sAt(f, -461.2, mz));
      continue;
    }

    // Main SE entrance notch beside the rotunda (x: -459.3..-456.3, z = -14.8, photo 02)
    if (f.L < 3.6 && mz > -15.5 && mz < -12) {
      if (f.n[1] > 0.9) {
        // Double dark-bronze/mahogany glazed doors (0..3.3 m), flush buff cast-stone spandrel (3.3..4.65 m), 2nd-floor curtain wall (4.65..9.0 m)
        k.wall('caststone', f, 0, H, 0.25, [[0.15, 0, f.L - 0.15, 3.30], [0.12, 4.65, f.L - 0.12, 9.00]]);
        // Ground-floor recessed dark-bronze entrance storefront + mahogany door stiles
        k.win(f, 0.15, 0, f.L - 0.15, 3.30, { dep: 0.26, cols: 3, rowsAt: [2.35], frame: 'bronze', sill: null, rev: 'caststone', glass: 'glassWarm' });
        const dm = f.L / 2;
        k.slab('mahogany', f, dm - 0.95, 0.04, dm - 0.85, 2.35, -0.24, -0.14);
        k.slab('mahogany', f, dm + 0.85, 0.04, dm + 0.95, 2.35, -0.24, -0.14);
        k.slab('mahogany', f, dm - 0.04, 0.04, dm + 0.04, 2.35, -0.24, -0.14);
        // 2nd-floor glazed hyphen curtain wall overlooking entrance
        k.win(f, 0.12, 4.65, f.L - 0.12, 9.00, { dep: 0.18, cols: 3, rows: 3, frame: 'bronze', sill: 'caststone', rev: 'caststone', glass: 'glassWarm' });
        k.slab('castDark', f, -0.03, H - 0.14, f.L + 0.03, H, -0.04, 0.035, 0.25);
      } else {
        k.wall('caststone', f, 0, H, 0.25);
        k.slab('castDark', f, -0.03, H - 0.14, f.L + 0.03, H, -0.04, 0.035, 0.25);
      }
      continue;
    }

    // West projecting full-height red-brick stair shaft (photo 06)
    if (westShaft) {
      const shaftHoles = (f.n[0] < -0.9 && f.L > 3) ? [[f.L / 2 - 0.48, 0, f.L / 2 + 0.48, 2.15]] : [];
      k.wall('brickDeep', f, 0, H + 0.35, BK, shaftHoles);
      for (const h of shaftHoles) {
        k.quad(k.b('bronze'), f, h[0], h[1], h[2], h[3], -0.12);
        k.slab('caststone', f, h[0] - 0.1, h[3], h[2] + 0.1, h[3] + 0.22, 0, 0.06);
      }
      k.slab('castDark', f, -0.03, H + 0.21, f.L + 0.03, H + 0.35, -0.04, 0.035, 0.25);
      continue;
    }

    // NE Russell St tall diaper-brick auditorium block (photo 01 / 03 / 07): windowless
    if (east || (top === HT && f.L > 1.5)) { neWall(f, 0, top); continue; }

    // West two-tone wing (photo 06: buff cast-stone ground + red brick 2nd floor + diamond frieze)
    if (west && f.L > 4.0) {
      const n = Math.max(2, Math.floor(f.L / 2.8)), step = f.L / n;
      for (let j = 0; j < n; j++) {
        const s = step * (j + 0.5);
        holes.push([s - 0.42, 1.05, s + 0.42, 3.35, 1, 2]);
        if (j % 2 === 0 || n <= 3) holes.push([s - 0.48, 5.75, s + 0.48, 7.15, 1, 1]);
      }
      twoToneWall(f, holes);
      punched(f, holes);
      continue;
    }

    // North rear elevation (photo 03 & 07): recessed secondary entry notch with cast-stone header + two-tone brick/caststone rear
    if (north && mx < -458 && mx > -464.5) {
      const dH = [[1.4, 0, 3.6, 2.55, 2, 1]];
      k.wall('brickDeep', f, 0, top, BK, dH);
      k.win(f, 1.4, 0, 3.6, 2.55, { dep: 0.22, cols: 2, rows: 1, frame: 'bronze', sill: null, rev: 'caststone', glass: 'glassWarm' });
      k.slab('caststone', f, 1.1, 2.55, 3.9, 3.15, 0, 0.12, 0.25); // cast-stone lintel accent above north entry
      k.slab('castDark', f, -0.03, top - 0.14, f.L + 0.03, top, -0.04, 0.035, 0.25);
      continue;
    }
    if (f.L > 4.5 && north) {
      const n = Math.max(1, Math.floor((f.L - 1.5) / 3.6)), step = f.L / n;
      for (let j = 0; j < n; j++) {
        const s = step * (j + 0.5);
        holes.push([s - 0.48, 1.05, s + 0.48, 3.35, 1, 2], [s - 0.48, 5.75, s + 0.48, 7.15, 1, 1]);
      }
      twoToneWall(f, holes);
      punched(f, holes);
      continue;
    }
    twoToneWall(f, holes);
  }

  // Step walls of the taller NE block above the main roof, plus the stepped brick pier at its SE corner (photo 01)
  for (const [a, b] of [[[-458.5, -38.6], [-458.5, -25.2]], [[-458.5, -25.2], [-445.6, -25.2]]]) {
    const f = k.face(a, b);
    const o = f.n[0] < 0 || f.n[1] > 0 ? f : k.face(b, a);
    neWall(o, H - 0.4, HT);
  }
  {
    const f = k.face([-445.8, -25.3], [-443.8, -25.2], RING), s = k.sAt(f, -445.2, -25.27);
    k.slab('brickNE', f, s - 0.55, 0, s + 0.55, HT + 0.35, 0, 0.32, BK);
    k.slab('brickNE', f, s - 0.42, HT + 0.35, s + 0.42, HT + 0.8, 0, 0.18, BK);
    k.slab('castDark', f, s - 0.46, HT + 0.8, s + 0.46, HT + 0.9, -0.02, 0.22, 0.25);
  }
  k.flat('roofFlat', RING, H - 0.3, 0.3);
  k.prism('roofFlat', [[-458.5, -38.6], [-443.6, -38.6], [-443.6, -25.2], [-458.5, -25.2]], HT - 0.3, HT - 0.29, 0.3, { top: true });
  k.box('dark', -470, H - 0.3, -36, -466, H + 1.1, -32);
  k.box('dark', -455, HT - 0.3, -35, -451.5, HT + 0.9, -31.5);

  // ================================================================
  // 2. FREESTANDING SOUTH 3RD ST 3/4-CIRCULAR KEYHOLE ARCH PORTAL + 4 MEDALLIONS + PLANTERS (photo 02)
  // ================================================================
  function portal(f, s) {
    const W2 = 2.45, thick = 0.68, outZ = 1.65; // freestanding portal wall standing proud of the 3rd St facade
    const R = 1.5, yc = 2.12, yTop = 5.95;
    const pf = k.sub(f, s - W2, s + W2);
    const cs = W2, P = pf.P, B = k.b('brickDeep');
    // Build front and back faces of freestanding brick wall with a 3/4-circular keyhole cutout!
    // Sweep full circle around (cs, yc) from base sill angle (-52° to +232° = 284° keyhole opening!)
    const seg = 24, aStart = (-62 * Math.PI) / 180, aEnd = (242 * Math.PI) / 180;
    const ySill = yc + R * Math.sin(aStart); // ~0.80 m: the circle is almost whole, a low cast-stone ledge closes its foot (photo 02)
    const sL = cs - R * Math.cos(aStart), sR = cs + R * Math.cos(aStart);

    // Solid upper header above the arch crown (yc + R .. yTop)
    k.slab('brickDeep', pf, 0, yc + R, W2 * 2, yTop, outZ - thick, outZ, BK);
    // Solid lower plinth cheeks left & right of threshold opening (0 .. ySill)
    k.slab('brickDeep', pf, 0, 0, sL, ySill, outZ - thick, outZ, BK);
    k.slab('brickDeep', pf, sR, 0, W2 * 2, ySill, outZ - thick, outZ, BK);
    // Curved cast-stone sill block at bottom of keyhole circle
    k.slab('caststone', pf, sL - 0.04, ySill - 0.14, sR + 0.04, ySill + 0.03, outZ - thick - 0.03, outZ + 0.03, 0.25);
    k.slab('brickDeep', pf, sL, 0, sR, ySill - 0.14, outZ - thick, outZ, BK);

    // Outer spandrel quads wrapping the 3/4-circular keyhole arch (front, back, and inner brick/stone barrel soffit!)
    for (let i = 0; i < seg; i++) {
      const t0 = aStart + ((aEnd - aStart) * i) / seg, t1 = aStart + ((aEnd - aStart) * (i + 1)) / seg;
      const x0 = cs + R * Math.cos(t0), y0 = yc + R * Math.sin(t0);
      const x1 = cs + R * Math.cos(t1), y1 = yc + R * Math.sin(t1);
      // Project each point outward radially to the outer rectangle boundary (x in [0, 2*W2], y in [ySill, yc+R])
      const outer = (ang) => {
        const dx = Math.cos(ang), dy = Math.sin(ang);
        const tx = dx > 1e-4 ? (W2 * 2 - cs) / dx : dx < -1e-4 ? -cs / dx : 1e5;
        const ty = dy > 1e-4 ? (yc + R - yc) / dy : dy < -1e-4 ? (ySill - yc) / dy : 1e5;
        const tt = Math.min(tx, ty);
        return [cs + dx * tt, yc + dy * tt];
      };
      const [ox0, oy0] = outer(t0), [ox1, oy1] = outer(t1);
      // Front spandrel brick face
      B.q(P(x0, y0, outZ), P(ox0, oy0, outZ), P(ox1, oy1, outZ), P(x1, y1, outZ), BK, BK);
      // Back spandrel brick face
      B.q(P(x1, y1, outZ - thick), P(ox1, oy1, outZ - thick), P(ox0, oy0, outZ - thick), P(x0, y0, outZ - thick), BK, BK);
      // Inner barrel reveal of the keyhole arch
      B.q(P(x0, y0, outZ), P(x1, y1, outZ), P(x1, y1, outZ - thick), P(x0, y0, outZ - thick), BK, BK);
    }
    // Outer side edges of the portal screen wall + heavy overhanging cast-stone coping cap
    for (const sx of [0, W2 * 2]) {
      B.q(P(sx, 0, outZ - thick), P(sx, 0, outZ), P(sx, yTop, outZ), P(sx, yTop, outZ - thick), BK, BK);
    }
    k.slab('caststone', pf, -0.07, yTop - 0.2, W2 * 2 + 0.07, yTop, outZ - thick - 0.07, outZ + 0.07, 0.25); // thin cast-stone coping

    // 4 small square cast-stone lattice tiles in a row just under the coping (photo 02: ~0.45 m, evenly spaced)
    for (let m = 0; m < 4; m++) {
      const ms = W2 * 2 * (m + 0.5) / 4, my = yTop - 0.62;
      k.slab('caststone', pf, ms - 0.23, my - 0.23, ms + 0.23, my + 0.23, outZ - 0.01, outZ + 0.03, 0.25);
      const mp = P(ms, my, outZ + 0.032);
      const mesh = new Mesh(new PlaneGeometry(0.42, 0.42), new MeshStandardMaterial({ map: medallionTex(m), roughness: 0.85 }));
      mesh.position.set(mp[0], mp[1], mp[2]);
      mesh.rotation.y = Math.atan2(pf.n[0], pf.n[1]);
      k.extra.push(mesh);
    }

    // Two grey concrete drum planters in front of the portal (photo 02): ~1.15 m across, 0.7 m tall, mounded yellow/white annuals,
    // a dark bronze fish sculpture rising from the west one
    [0.55, W2 * 2 - 0.85].forEach((ps, pi) => {
      const pp = P(ps, 0, outZ + 0.95), [x, z] = [pp[0], pp[2]];
      k.cyl('planter', x, z, 0.58, 0.0, 0.7, 20);
      k.cyl('planter', x, z, 0.61, 0.62, 0.7, 20);
      k.cyl('shrub', x, z, 0.53, 0.7, 0.8, 14);
      k.cyl('shrub', x, z, 0.42, 0.8, 0.9, 12);
      k.cyl('shrub', x, z, 0.26, 0.9, 0.96, 10);
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4, r = 0.12 + ((i * 37) % 11) / 11 * 0.4, fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r, fy = 0.96 - (r / 0.55) * 0.18;
        k.box(i % 3 ? 'flowers' : 'white', fx - 0.045, fy, fz - 0.045, fx + 0.045, fy + 0.07, fz + 0.045);
      }
      if (pi === 0) { // fish: tilted body, tail fins, on a short rod
        const t = pf.t, R2 = (c, L, W) => ({ c, u: t, L, W });
        k.cyl('bronze', x, z, 0.025, 0.9, 1.22, 6);
        k.obox('bronze', R2([x, z], 0.62, 0.1), 1.2, 1.48);
        k.obox('bronze', R2([x + t[0] * 0.05, z + t[1] * 0.05], 0.42, 0.12), 1.48, 1.56);
        k.obox('bronze', R2([x - t[0] * 0.38, z - t[1] * 0.38], 0.16, 0.06), 1.3, 1.64);
      }
    });
  }

  // ================================================================
  // 3. SE GOLDEN-BUFF CAST-STONE ROTUNDA + BANNERS + WHITE OCTAGONAL LANTERN (photo 01 & 04)
  // ================================================================
  const V = (deg, r = DR) => [DC[0] + Math.cos((deg * Math.PI) / 180) * r, DC[1] + Math.sin((deg * Math.PI) / 180) * r];
  const DT = 10.2;
  const OF = (p, q) => {
    const f = k.face(p, q), mx = (p[0] + q[0]) / 2 - DC[0], mz = (p[1] + q[1]) / 2 - DC[1];
    return f.n[0] * mx + f.n[1] * mz > 0 ? f : k.face(q, p);
  };
  const dBands = (o, x = 0) => {
    k.slab('rotunda', o, -0.03, 0, o.L + 0.03, 0.62, 0, 0.12 + x, 0.25);
    k.slab('rotunda', o, -0.03, 4.55, o.L + 0.03, 4.88, 0, 0.11 + x, 0.25);
    k.slab('rotunda', o, -0.03, 8.85, o.L + 0.03, 9.22, 0, 0.20 + x, 0.25);
    k.slab('rotunda', o, -0.03, DT - 0.34, o.L + 0.03, DT, -0.3, 0.10 + x, 0.25);
  };
  const sg = DR * (1 - Math.cos(Math.PI / 16));
  for (let d = -45; d < 180; d += 45) {
    for (const j of [0, 1, 6, 7]) {
      const o = OF(V(d + (45 * j) / 8), V(d + (45 * (j + 1)) / 8));
      k.wall('rotunda', o, 0, DT, 0.25);
      dBands(o, 0.02);
    }
    const o = OF(V(d + 11.25), V(d + 33.75)), m = o.L / 2;
    const lo = [m - 0.82, 0.90, m + 0.82, 3.85];
    const hi = [m - 0.95, 5.20, m + 0.95, 8.45];
    k.wall('rotunda', o, 0, DT, 0.25, [lo, hi]);
    // Dark-bronze T-mullioned 2x2 windows with warm parallax interior rooms!
    k.win(o, ...lo, { dep: 0.34, cols: 2, rowsAt: [3.15], sill: 'rotunda', rev: 'rotunda', glass: 'glassWarm', frame: 'bronze' });
    k.win(o, ...hi, { dep: 0.34, cols: 2, rowsAt: [7.55], sill: 'rotunda', rev: 'rotunda', glass: 'glassWarm', frame: 'bronze' });
    k.slab('rotunda', o, m - 1.18, 9.35, m + 1.18, 9.52, 0, 0.06 + sg, 0.25);
    k.slab('rotunda', o, m - 1.02, 0.64, m + 1.02, 0.72, 0, 0.05 + sg, 0.25);
    dBands(o, sg);
  }
  {
    const ring = [];
    for (let i = 0; i < 32; i++) ring.push(V((i / 32) * 360));
    k.flat('roofFlat', ring, DT - 0.35, 0.3);
  }

  // 6 stepped buttress pilasters with sloped shoulders, artwork banners & ground uplights
  for (let d = -45; d <= 180; d += 45) {
    const u = [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)], t = [-u[1], u[0]], c = V(d, DR);
    const pbox = (w, dp, y0, y1, out = 0) => {
      const cx = c[0] + u[0] * out, cz = c[1] + u[1] * out;
      k.prism('rotunda', [
        [cx - t[0] * w - u[0] * dp, cz - t[1] * w - u[1] * dp],
        [cx + t[0] * w - u[0] * dp, cz + t[1] * w - u[1] * dp],
        [cx + t[0] * w + u[0] * dp, cz + t[1] * w + u[1] * dp],
        [cx - t[0] * w + u[0] * dp, cz - t[1] * w + u[1] * dp],
      ], y0, y1, 0.25, { bottom: y0 > 0.05 });
    };
    // flat-faced pilaster to the parapet, a projecting corbel "shoulder" block with a stepped underside, then a narrower pier
    // standing ~1.2 m clear of the curved parapet with a thin cap (photo 01 / 02 / 04)
    pbox(0.6, 0.5, 0, 0.7, 0.26);
    pbox(0.5, 0.42, 0.7, 8.7, 0.24);
    pbox(0.55, 0.47, 4.55, 4.88, 0.26);
    pbox(0.53, 0.5, 8.7, 8.95, 0.32);
    pbox(0.56, 0.58, 8.95, 9.85, 0.4);
    pbox(0.44, 0.4, 9.85, 11.05, 0.2);
    pbox(0.49, 0.45, 11.05, 11.17, 0.2);
    // Low bronze landscape uplight fixture at pilaster base
    const g = V(d, DR + 0.96);
    k.box('bronze', g[0] - 0.14, 0, g[1] - 0.14, g[0] + 0.14, 0.32, g[1] + 0.14);
    // Double-sided artwork banners on street-facing pilasters
    if (d >= -45 && d <= 135) {
      const bc = V(d, DR + 1.62);
      const bmat = new MeshStandardMaterial({ map: bannerTex(d / 45 + 1), roughness: 0.8 });
      for (const flip of [0, Math.PI]) {
        const bm = new Mesh(new PlaneGeometry(0.95, 3.25), bmat);
        bm.position.set(bc[0] + t[0] * (flip ? -0.01 : 0.01), 7.15, bc[1] + t[1] * (flip ? -0.01 : 0.01));
        bm.rotation.y = Math.atan2(t[0], t[1]) + flip;
        k.extra.push(bm);
      }
      const ce = V(d, DR + 0.74);
      for (const by of [5.5, 8.75]) {
        k.prism('iron', [
          [ce[0] - 0.03, ce[1] - 0.03], [bc[0] + 0.03, bc[1] - 0.03],
          [bc[0] + 0.03, bc[1] + 0.03], [ce[0] - 0.03, ce[1] + 0.03],
        ], by, by + 0.06, 1);
      }
    }
  }

  // White octagonal clerestory roof lantern cupola centered over rotunda/hall
  {
    const c = [-456.8, -21.0], r = 2.45, ring = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      ring.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]);
    }
    k.prism('lantern', ring, H - 0.3, 10.65, 1);
    for (let i = 0; i < 8; i++) {
      const f = k.face(ring[i], ring[(i + 1) % 8], ring);
      k.quad(k.b('glassWarm'), f, 0.18, 10.65, f.L - 0.18, 12.15, 0);
    }
    for (let i = 0; i < 8; i++) {
      const a = ring[i];
      k.box('lantern', a[0] - 0.11, 10.65, a[1] - 0.11, a[0] + 0.11, 12.15, a[1] + 0.11);
    }
    const ring2 = ring.map(([x, z]) => [c[0] + (x - c[0]) * 1.10, c[1] + (z - c[1]) * 1.10]);
    k.prism('lantern', ring2, 12.15, 12.55, 1, { bottom: true });
    k.prism('lantern', ring.map(([x, z]) => [c[0] + (x - c[0]) * 0.78, c[1] + (z - c[1]) * 0.78]), 12.55, 13.05, 1);
  }

  // ================================================================
  // 4. SITE: 3rd St walks, sedum beds, boxwoods, lamps, bike racks
  // ================================================================
  // low sedum mound: leafy base + flower head (photo 02 pink, photo 05 white)
  const mound = (x, z, r, h, top) => { k.cyl('sedumLeaf', x, z, r, 0.02, h * 0.55, 7); k.cyl(top, x, z, r * 0.8, h * 0.55, h, 7); };
  // round clipped boxwood (photo 07)
  const boxwood = (x, z, r = 0.42) => { k.cyl('box', x, z, r, 0.03, 0.42, 8); k.cyl('box', x, z, r * 0.72, 0.42, 0.66, 8); };
  k.flat('walk', [[-463.2, -12.6], [-454.5, -12.6], [-454.5, -7.8], [-463.2, -7.8]], 0.035, 0.25);
  k.flat('walk', [[-459.4, -14.9], [-455.8, -14.9], [-455.8, -12.4], [-459.4, -12.4]], 0.04, 0.25);
  // South wing foundation bed (photo 05): white sedum mounds with upright green grasses every third plant
  k.flat('mulch', [[-478.2, -12.85], [-463.5, -12.55], [-463.5, -10.8], [-478.2, -10.9]], 0.025, 0.3);
  for (let i = 0, x = -477.5; x < -464.1; x += 0.82, i++) {
    const z = -11.75 + Math.sin(x * 2.1) * 0.22;
    if (i % 3 === 1) k.tuft(x, z, 0.3, 0.75, 'grassGreen'); else mound(x, z, 0.36, 0.32, 'sedumWhite');
  }
  // Curved pink sedum bed hugging the rotunda along the 3rd St walk (photo 02)
  {
    const a0 = -22, a1 = 128, ro = DR + 2.65, ri = DR + 0.85, ring = [];
    for (let d = a0; d <= a1; d += 6) { const p = V(d, ro); ring.push([p[0], Math.min(p[1], -9.6)]); }
    for (let d = a1; d >= a0; d -= 6) ring.push(V(d, ri));
    k.flat('mulch', ring, 0.026, 0.3);
    for (const [r, st, off] of [[DR + 1.25, 5.2, 0], [DR + 1.82, 4.6, 2.3], [DR + 2.32, 4.2, 1.1]]) {
      for (let d = a0 + 3 + off; d < a1 - 2; d += st) {
        const p = V(d, r);
        if (p[1] > -9.85 || inPoly(p[0], p[1], RING)) continue;
        const w = Math.sin(d * 3.7) > 0.72;
        mound(p[0], p[1], 0.36 + 0.07 * Math.sin(d * 1.3), 0.4 + 0.05 * Math.cos(d), w ? 'sedumWhite' : 'sedumPink');
      }
    }
  }
  // yellow-green spiraea shrub at the rotunda foot beside the notch entrance (photo 02)
  for (const [x, z, r] of [[-453.9, -11.3, 0.55]]) { k.cyl('shrubY', x, z, r, 0.03, 0.55, 8); k.cyl('shrubY', x, z, r * 0.7, 0.55, 0.85, 8); }
  // strip between the rotunda and the NE block
  k.flat('mulch', [[-446.6, -19.6], [-443.4, -19.6], [-443.4, -25.0], [-445.9, -25.0]], 0.025, 0.3);
  for (const [x, z] of [[-444.6, -20.6], [-444.2, -22.4], [-444.5, -24.1]]) mound(x, z, 0.38, 0.32, 'sedumWhite');
  // Russell St: row of round boxwoods along the windowless NE block (photo 07)
  k.flat('mulch', [[-443.25, -39.3], [-442.0, -39.3], [-442.0, -25.4], [-443.25, -25.4]], 0.025, 0.3);
  for (let z = -38.8; z < -25.6; z += 0.92) boxwood(-442.62, z);
  // North side: a short boxwood row along the west wing
  for (let x = -476.6; x < -465; x += 0.95) boxwood(x, -40.85 + (x + 477.4) * 0.0296, 0.38);
  k.blueLightPhone(-445.5, -10.5);
  k.bikeRack(-454.0, -41.5, 1, 0, 5, 0.8);
  for (const [x, z] of [[-463.8, -8.6], [-453.2, -8.6], [-441.3, -32.0], [-441.3, -41.2]]) k.lamp(x, z, 4.2);

  // ================================================================
  // 5. FAR LOD
  // ================================================================
  k.prism('caststone', RING, 0, SPLIT, 0.25, { far: true });
  k.prism('brickDeep', RING, SPLIT, H, BK, { far: true });
  k.prism('brickNE', [[-458.5, -38.6], [-443.6, -38.6], [-443.6, -25.2], [-458.5, -25.2]], H, HT, BK, { far: true });
  {
    const ring = [];
    for (let d = 0; d < 360; d += 22.5) ring.push(V(d, DR + 0.05));
    k.prism('rotunda', ring, 0, DT, 0.25, { far: true });
    for (let d = -45; d <= 180; d += 45) {
      const c = V(d, DR + 0.3);
      k.box('rotunda', c[0] - 0.5, 0, c[1] - 0.5, c[0] + 0.5, 11.15, c[1] + 0.5, 0.25, true);
    }
  }
  k.prism('lantern', [[-459.0, -23.2], [-454.6, -23.2], [-454.6, -18.8], [-459.0, -18.8]], H, 12.8, 1, { far: true });

  const { group, tris, trisFar, draws, drawsFar } = k.finish(ID, [-461, -26]);
  const out = { id: ID, replaces: ['way/158620074'], group, solids: [RING], clear: [RING], stats: { tris, trisFar, draws, drawsFar },
    view: { x: -436, z: -2, yaw: Math.atan2(-(-451.4 + 436), -(-16.9 + 2)) }, update() {} };
  // ground floor from the FMS plan (room kit, auto mode): entered through the main notch doors beside the rotunda
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(out, { auto: true, stoops: false });
}
