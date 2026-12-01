// Black Cultural Center (Purdue BCC, OSM way/158620074, ArcGIS #279, Blackburn Architects 1999)
// Two-tone buff cast-stone ground storey + diamond-frieze red-brick upper storey on S & W wings, SE golden-buff cast-stone
// rotunda with 5 artwork banners & white octagonal lantern, freestanding South 3rd St 3/4-circular keyhole arch portal with
// 4 carved geometric medallions & twin cylindrical planters, and NE Great-Zimbabwe diaper-brick auditorium block.
import { CanvasTexture, DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from 'three';
import { Kit, materials, ashlarTex } from './lib/g4-west-kit.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import { inPoly } from './lib/common.js';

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
const H = 9.4, HT = 11.0, SPLIT = 4.65, BK = 1 / 1.5;
const tall = (x, z) => x > -458.6 && z < -24.6; // taller NE Great-Zimbabwe brick block

function bannerTex(seed) {
  const c = Object.assign(document.createElement('canvas'), { width: 192, height: 576 }), g = c.getContext('2d'), i = ((seed % 5) + 5) % 5;
  const BG = ['#9b1d20', '#5a2a88', '#1d6b3a', '#d9731a', '#1f4f9a'][i];
  const AC = ['#f2c230', '#f39c2b', '#f2c230', '#2b1608', '#f6d24a'][i];
  const FG = i === 3 ? '#fff4dc' : '#111';
  g.fillStyle = BG; g.fillRect(0, 0, 192, 576);
  g.fillStyle = '#fff'; g.font = 'bold 30px Arial'; g.textAlign = 'center';
  ['BLACK', 'CULTURAL', 'CENTER'].forEach((t, j) => g.fillText(t, 96, 44 + j * 34));
  g.fillStyle = AC; g.fillRect(16, 126, 160, 5);
  g.fillStyle = AC; g.beginPath(); g.arc(96, 270, 78, 0, 7); g.fill();
  g.fillStyle = FG; g.strokeStyle = FG; g.lineCap = 'round';
  const head = (x, y) => { g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); };
  const limb = (pts, w = 12) => { g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); for (const q of pts.slice(1)) g.lineTo(...q); g.stroke(); };
  if (i % 2 === 0) {
    head(88, 208); limb([[88, 226], [86, 292]], 22); limb([[86, 236], [116, 262], [124, 286]]); limb([[86, 236], [60, 262], [70, 286]]);
    g.beginPath(); g.ellipse(100, 300, 30, 9, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(72, 302); g.lineTo(128, 302); g.lineTo(112, 352); g.lineTo(88, 352); g.closePath(); g.fill();
    limb([[84, 292], [66, 336], [62, 362]], 14);
  } else {
    head(96, 204); limb([[96, 222], [96, 286]], 20); limb([[96, 232], [64, 206], [52, 176]]); limb([[96, 232], [130, 214], [146, 186]]);
    g.beginPath(); g.moveTo(80, 282); g.lineTo(112, 282); g.lineTo(134, 336); g.lineTo(58, 336); g.closePath(); g.fill();
    limb([[86, 334], [76, 366]], 12); limb([[106, 334], [124, 362]], 12);
  }
  const K = ['#f2c230', '#1d6b3a', '#9b1d20', '#111', '#d9731a'];
  for (let y = 392; y < 560; y += 14) for (let x = 0; x < 192; x += 24) { g.fillStyle = K[(x / 24 + y / 14 + i) % 5]; g.fillRect(x, y, 24, 14); }
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 12; x < 192; x += 24) g.fillRect(x, 392, 3, 168);
  g.fillStyle = BG; g.fillRect(0, 560, 192, 16);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

// Raised dark-brick African diamond/chevron frieze band (photo 02 & 06)
function diamondFriezeTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 256 }), g = c.getContext('2d');
  g.fillStyle = '#8b4738'; g.fillRect(0, 0, 512, 256);
  // Horizontal brick mortar lines
  g.fillStyle = 'rgba(220,206,188,0.32)';
  for (let y = 0; y < 256; y += 16) g.fillRect(0, y, 512, 2);
  // Top & bottom dark header bands
  g.fillStyle = '#4c2b24'; g.fillRect(0, 8, 512, 16); g.fillRect(0, 232, 512, 16);
  // Raised dark-brown & warm-tan stepped diamonds + chevrons
  for (let x = 0; x < 512; x += 128) {
    const cx = x + 64, cy = 128;
    // shadow offset
    g.strokeStyle = 'rgba(26,14,12,0.75)'; g.lineWidth = 18;
    g.beginPath(); g.moveTo(cx, 32); g.lineTo(x + 120, cy); g.lineTo(cx, 224); g.lineTo(x + 8, cy); g.closePath(); g.stroke();
    // raised dark-clinker brick diamond
    g.strokeStyle = '#52322b'; g.lineWidth = 14;
    g.beginPath(); g.moveTo(cx, 28); g.lineTo(x + 118, cy - 3); g.lineTo(cx, 220); g.lineTo(x + 10, cy - 3); g.closePath(); g.stroke();
    // inner highlight diamond
    g.fillStyle = '#b46f56';
    g.beginPath(); g.moveTo(cx, 72); g.lineTo(cx + 34, cy); g.lineTo(cx, 184); g.lineTo(cx - 34, cy); g.closePath(); g.fill();
    g.fillStyle = '#3c211c';
    g.beginPath(); g.moveTo(cx, 98); g.lineTo(cx + 16, cy); g.lineTo(cx, 158); g.lineTo(cx - 16, cy); g.closePath(); g.fill();
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t;
}

// Great-Zimbabwe variegated dark red-brown diaper/chevron brickwork on NE auditorium block (photo 01 & 07)
function zimbabweTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = c.getContext('2d');
  g.fillStyle = '#6c3a32'; g.fillRect(0, 0, 512, 512);
  // Brick courses with subtle variegated tones
  for (let row = 0; row < 32; row++) {
    const y = row * 16;
    for (let col = 0; col < 16; col++) {
      const x = col * 32 + (row % 2 ? 16 : 0);
      const v = ((row * 37 + col * 19) % 24) - 12;
      g.fillStyle = `rgb(${108 + v},${58 + Math.round(v * 0.6)},${50 + Math.round(v * 0.5)})`;
      g.fillRect(x % 512, y, 30, 14);
    }
  }
  // Subtle diaper/chevron relief bands
  g.strokeStyle = 'rgba(34,18,16,0.55)'; g.lineWidth = 10;
  for (let row = 0; row < 4; row++) {
    const yb = row * 128;
    for (let x = 0; x < 512; x += 128) {
      g.beginPath(); g.moveTo(x, yb + 64); g.lineTo(x + 64, yb + 12); g.lineTo(x + 128, yb + 64); g.lineTo(x + 64, yb + 116); g.closePath(); g.stroke();
    }
  }
  g.strokeStyle = 'rgba(154,98,82,0.55)'; g.lineWidth = 6;
  for (let row = 0; row < 4; row++) {
    const yb = row * 128 - 3;
    for (let x = 0; x < 512; x += 128) {
      g.beginPath(); g.moveTo(x, yb + 64); g.lineTo(x + 64, yb + 12); g.lineTo(x + 128, yb + 64); g.lineTo(x + 64, yb + 116); g.closePath(); g.stroke();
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
    caststone: new MeshStandardMaterial({ side: DoubleSide, map: ashlarTex({ base: [206, 185, 146], tile: 4, bw: 1.0, bh: 0.5, seed: 11, vary: 9 }), roughness: 0.84 }),
    castDark: new MeshStandardMaterial({ side: DoubleSide, color: 0xb6a17a, roughness: 0.86 }),
    bronze: new MeshStandardMaterial({ side: DoubleSide, color: 0x3a2f28, metalness: 0.55, roughness: 0.42 }),
    mahogany: new MeshStandardMaterial({ side: DoubleSide, color: 0x4b2a1c, roughness: 0.52 }),
    lantern: new MeshStandardMaterial({ side: DoubleSide, color: 0xf2f0ea, roughness: 0.5 }),
    frieze: new MeshStandardMaterial({ side: DoubleSide, map: diamondFriezeTex(), roughness: 0.88 }),
    zimbabwe: new MeshStandardMaterial({ side: DoubleSide, map: zimbabweTex(), roughness: 0.9 }),
    planter: new MeshStandardMaterial({ side: DoubleSide, color: 0xa4a29c, roughness: 0.88 }),
    flowers: new MeshStandardMaterial({ side: DoubleSide, color: 0xe6be46, roughness: 0.92 }),
    glassWarm: bccWarmGlass,
    glassBronze: bccBronzeGlass,
  });
  M.brickDark = M.brickDeep.clone(); M.brickDark.color.setHex(0x6e4842);
  const k = new Kit(M);
  const sAt = (f, x, z) => (x - f.a[0]) * f.t[0] + (z - f.a[1]) * f.t[1];
  const near = (x, z, d) => Math.hypot(x - DC[0], z - DC[1]) < d;

  // Punched dark-bronze windows with cast-stone sills
  const punched = (f, holes) => {
    for (const h of holes) {
      k.win(f, h[0], h[1], h[2], h[3], { dep: 0.24, cols: h[4] ?? 1, rows: h[5] ?? 2, frame: 'bronze', rev: 'caststone', sill: 'caststone', sillH: 0.14, sillO: 0.08, glass: 'glassBronze' });
    }
  };

  // Two-tone wall helper for South & West wings: buff cast-stone ground (0..4.65 m) + red-brick upper (4.65..9.4 m) + diamond frieze (7.55..8.95 m)!
  const twoToneWall = (f, holes = []) => {
    k.wall('caststone', f, 0, SPLIT, 0.25, holes);
    // Horizontal rusticated score bands on buff cast-stone ground storey (photo 05 & 06)
    k.slab('caststone', f, -0.02, 0, f.L + 0.02, 0.52, 0, 0.07, 0.25);
    k.slab('caststone', f, -0.02, SPLIT - 0.14, f.L + 0.02, SPLIT + 0.08, 0, 0.09, 0.25);
    // Upper red-brown brick (SPLIT..7.55) + raised dark-brick diamond/chevron frieze (7.55..8.98) + brick header & thin cast-stone coping
    k.wall('brickDeep', f, SPLIT, 7.55, BK, holes);
    k.wall('frieze', f, 7.55, 8.98, 1 / 1.43, holes, 0.03);
    k.wall('brickDeep', f, 8.98, H - 0.24, BK, holes);
    k.slab('caststone', f, -0.06, H - 0.24, f.L + 0.06, H, -0.32, 0.10, 0.25);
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
        k.slab('caststone', f, -0.06, H - 0.24, f.L + 0.06, H, -0.32, 0.10, 0.25);
      } else {
        k.wall('caststone', f, 0, H, 0.25);
        k.slab('caststone', f, -0.06, H - 0.24, f.L + 0.06, H, -0.32, 0.10, 0.25);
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
      k.slab('caststone', f, -0.06, H + 0.12, f.L + 0.06, H + 0.35, -0.3, 0.10, 0.25);
      continue;
    }

    // NE Russell St tall Great-Zimbabwe diaper-brick auditorium block (photo 01 & 07)
    if (east) {
      const sl = [4.4, 8.6].map((s) => [s - 0.32, 1.5, s + 0.32, 8.4]);
      k.wall('zimbabwe', f, 0, top, 1 / 2.2, sl);
      for (const s of [0.45, 2.8, 6.5, 10.2, f.L - 0.45]) k.slab('brickDark', f, s - 0.42, 0.55, s + 0.42, top - 0.32, 0, 0.20, BK);
      for (const s of [4.4, 8.6]) k.win(f, s - 0.32, 1.5, s + 0.32, 8.4, { dep: 0.20, cols: 1, rows: 4, frame: 'bronze', sill: 'caststone', glass: 'glassWarm' });
      k.slab('caststone', f, 0, 0, f.L, 0.55, 0, 0.08, 0.25);
      k.slab('caststone', f, -0.06, top - 0.32, f.L + 0.06, top, -0.32, 0.12, 0.25);
      continue;
    }
    if (top === HT && f.L > 1.5) {
      k.wall('zimbabwe', f, 0, top, 1 / 2.2);
      const n = Math.max(1, Math.round(f.L / 3.8));
      for (let j = 0; j <= n; j++) {
        const s = Math.min(f.L - 0.4, Math.max(0.4, (f.L * j) / n));
        k.slab('brickDark', f, s - 0.4, 0.55, s + 0.4, top - 0.32, 0, 0.18, BK);
      }
      k.slab('caststone', f, 0, 0, f.L, 0.55, 0, 0.08, 0.25);
      k.slab('caststone', f, -0.06, top - 0.32, f.L + 0.06, top, -0.32, 0.12, 0.25);
      continue;
    }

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
      k.slab('caststone', f, -0.06, top - 0.28, f.L + 0.06, top, -0.32, 0.10, 0.25);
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

  // Step walls of the taller NE Great-Zimbabwe block above main roof
  for (const [a, b] of [[[-458.5, -38.6], [-458.5, -25.2]], [[-458.5, -25.2], [-445.6, -25.2]]]) {
    const f = k.face(a, b);
    const o = f.n[0] < 0 || f.n[1] > 0 ? f : k.face(b, a);
    k.wall('zimbabwe', o, H - 0.4, HT, 1 / 2.2);
    k.slab('caststone', o, -0.06, HT - 0.32, o.L + 0.06, HT, -0.32, 0.10, 0.25);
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
    const R = 1.48, yc = 2.15, yTop = 6.25;
    const pf = k.sub(f, s - W2, s + W2);
    const cs = W2, P = pf.P, B = k.b('brickDeep');
    // Build front and back faces of freestanding brick wall with a 3/4-circular keyhole cutout!
    // Sweep full circle around (cs, yc) from base sill angle (-52° to +232° = 284° keyhole opening!)
    const seg = 24, aStart = (-52 * Math.PI) / 180, aEnd = (232 * Math.PI) / 180;
    const ySill = yc + R * Math.sin(aStart); // ~0.98 m (meets curved cast-stone threshold sill block!)
    const sL = cs - R * Math.cos(aStart), sR = cs + R * Math.cos(aStart);

    // Solid upper header above the arch crown (yc + R .. yTop)
    k.slab('brickDeep', pf, 0, yc + R, W2 * 2, yTop, outZ - thick, outZ, BK);
    // Solid lower plinth cheeks left & right of threshold opening (0 .. ySill)
    k.slab('brickDeep', pf, 0, 0, sL, ySill, outZ - thick, outZ, BK);
    k.slab('brickDeep', pf, sR, 0, W2 * 2, ySill, outZ - thick, outZ, BK);
    // Curved cast-stone sill block at bottom of keyhole circle
    k.slab('caststone', pf, sL - 0.08, 0, sR + 0.08, ySill + 0.04, outZ - thick - 0.04, outZ + 0.04, 0.25);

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
    k.slab('caststone', pf, -0.14, yTop - 0.32, W2 * 2 + 0.14, yTop + 0.06, outZ - thick - 0.14, outZ + 0.14, 0.25);

    // 4 square carved geometric cast-stone relief medallions in a horizontal row above the keyhole arch (photo 02)
    for (let m = 0; m < 4; m++) {
      const ms = 0.72 + m * 1.15, my = 4.95;
      k.slab('caststone', pf, ms - 0.34, my - 0.34, ms + 0.34, my + 0.34, outZ - 0.02, outZ + 0.07, 0.25);
      const mp = P(ms, my, outZ + 0.08);
      const mesh = new Mesh(new PlaneGeometry(0.62, 0.62), new MeshStandardMaterial({ map: medallionTex(m), roughness: 0.85 }));
      mesh.position.set(mp[0], mp[1], mp[2]);
      mesh.rotation.y = Math.atan2(pf.n[0], pf.n[1]);
      k.extra.push(mesh);
    }

    // Two large cylindrical grey concrete planters flanking the keyhole arch at grade (photo 02)
    for (const ps of [0.75, W2 * 2 - 0.75]) {
      const pp = P(ps, 0, outZ + 0.78);
      k.cyl('planter', pp[0], pp[2], 0.68, 0.02, 0.72, 16);
      k.cyl('shrub', pp[0], pp[2], 0.62, 0.70, 0.96, 12);
      k.cyl('flowers', pp[0], pp[2], 0.52, 0.92, 1.06, 10);
      k.box('bronze', pp[0] - 0.28, 0.98, pp[2] - 0.08, pp[0] + 0.28, 1.42, pp[2] + 0.08); // dark bronze leaf sculpture
    }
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
    k.slab('caststone', o, -0.03, 0, o.L + 0.03, 0.62, 0, 0.12 + x, 0.25);
    k.slab('caststone', o, -0.03, 4.55, o.L + 0.03, 4.88, 0, 0.11 + x, 0.25);
    k.slab('caststone', o, -0.03, 8.85, o.L + 0.03, 9.22, 0, 0.20 + x, 0.25);
    k.slab('caststone', o, -0.03, DT - 0.34, o.L + 0.03, DT, -0.3, 0.10 + x, 0.25);
  };
  const sg = DR * (1 - Math.cos(Math.PI / 16));
  for (let d = -45; d < 180; d += 45) {
    for (const j of [0, 1, 6, 7]) {
      const o = OF(V(d + (45 * j) / 8), V(d + (45 * (j + 1)) / 8));
      k.wall('caststone', o, 0, DT, 0.25);
      dBands(o, 0.02);
    }
    const o = OF(V(d + 11.25), V(d + 33.75)), m = o.L / 2;
    const lo = [m - 0.82, 0.90, m + 0.82, 3.85];
    const hi = [m - 0.95, 5.20, m + 0.95, 8.45];
    k.wall('caststone', o, 0, DT, 0.25, [lo, hi]);
    // Dark-bronze T-mullioned 2x2 windows with warm parallax interior rooms!
    k.win(o, ...lo, { dep: 0.34, cols: 2, rowsAt: [3.15], sill: 'caststone', rev: 'caststone', glass: 'glassWarm', frame: 'bronze' });
    k.win(o, ...hi, { dep: 0.34, cols: 2, rowsAt: [7.55], sill: 'caststone', rev: 'caststone', glass: 'glassWarm', frame: 'bronze' });
    k.slab('caststone', o, m - 1.18, 9.35, m + 1.18, 9.52, 0, 0.06 + sg, 0.25);
    k.slab('caststone', o, m - 1.02, 0.64, m + 1.02, 0.72, 0, 0.05 + sg, 0.25);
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
      k.prism('caststone', [
        [cx - t[0] * w - u[0] * dp, cz - t[1] * w - u[1] * dp],
        [cx + t[0] * w - u[0] * dp, cz + t[1] * w - u[1] * dp],
        [cx + t[0] * w + u[0] * dp, cz + t[1] * w + u[1] * dp],
        [cx - t[0] * w + u[0] * dp, cz - t[1] * w + u[1] * dp],
      ], y0, y1, 0.25, { bottom: y0 > 0.05 });
    };
    pbox(0.86, 0.64, 0, 0.78, 0.24);
    pbox(0.76, 0.54, 0.78, 8.20, 0.26); // lower buttress shaft up to 2nd-floor window head
    pbox(0.82, 0.58, 4.55, 4.92, 0.26);
    pbox(0.78, 0.58, 8.20, 9.25, 0.32); // chamfered shoulder block (photo 02 & 04)
    pbox(0.62, 0.44, 9.25, 11.15, 0.16); // stepped upper finial pier rising above parapet
    pbox(0.68, 0.48, 11.15, 11.42, 0.16); // cap
    // Low bronze landscape uplight fixture at pilaster base
    const g = V(d, DR + 0.96);
    k.box('bronze', g[0] - 0.14, 0, g[1] - 0.14, g[0] + 0.14, 0.32, g[1] + 0.14);
    // Double-sided artwork banners on street-facing pilasters
    if (d >= -45 && d <= 135) {
      const bc = V(d, DR + 1.48);
      const bmat = new MeshStandardMaterial({ map: bannerTex(d / 45 + 1), roughness: 0.8 });
      for (const flip of [0, Math.PI]) {
        const bm = new Mesh(new PlaneGeometry(0.95, 3.25), bmat);
        bm.position.set(bc[0] + t[0] * (flip ? -0.01 : 0.01), 7.1, bc[1] + t[1] * (flip ? -0.01 : 0.01));
        bm.rotation.y = Math.atan2(t[0], t[1]) + flip;
        k.extra.push(bm);
      }
      const ce = V(d, DR + 0.74);
      for (const by of [5.45, 8.78]) {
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
  // 4. SITE HARDSCAPE, CLEAN PLANTING BEDS (NO GRASS BLEED!), BOXWOODS, BIKE RACKS & LAMPS
  // ================================================================
  k.flat('walk', [[-463.2, -12.6], [-454.5, -12.6], [-454.5, -7.8], [-463.2, -7.8]], 0.035, 0.25);
  k.flat('walk', [[-459.4, -14.9], [-455.8, -14.9], [-455.8, -12.4], [-459.4, -12.4]], 0.04, 0.25);
  // Mulch planting beds strictly tucked beside the walls (zero tufts extending onto sidewalks!)
  k.flat('mulch', [[-478.2, -12.85], [-463.5, -12.55], [-463.5, -10.8], [-478.2, -10.9]], 0.025, 0.3);
  k.flat('mulch', [[-454.4, -11.6], [-446.6, -11.6], [-444.4, -15.8], [-444.4, -24.8], [-446.0, -25.0], [-446.2, -14.8], [-449.6, -11.9]], 0.025, 0.3);
  for (let x = -477.2; x < -464.5; x += 0.95) k.tuft(x, -11.8 + Math.sin(x * 2.1) * 0.2, 0.38, 0.72);
  for (let a = 0.08; a < 0.92; a += 0.08) {
    const p = V(-28 + a * 155, DR + 1.15);
    if (inPoly(p[0], p[1], RING) || p[1] > -10.4) continue;
    k.tuft(p[0], p[1], 0.36, 0.65, 'grassGreen');
  }
  // Low clipped boxwood foundation hedge along NE Russell St block (photo 03) + bike racks & blue-light phone (photo 04)
  k.box('shrub', -443.1, 0.04, -39.0, -442.2, 0.78, -25.6);
  k.blueLightPhone(-445.5, -10.5);
  k.bikeRack(-454.0, -41.5, 1, 0, 5, 0.8);
  for (const [x, z] of [[-463.8, -8.6], [-453.2, -8.6], [-441.5, -32.0]]) k.lamp(x, z, 4.2);

  // ================================================================
  // 5. FAR LOD
  // ================================================================
  k.prism('caststone', RING, 0, SPLIT, 0.25, { far: true });
  k.prism('brickDeep', RING, SPLIT, H, BK, { far: true });
  k.prism('zimbabwe', [[-458.5, -38.6], [-443.6, -38.6], [-443.6, -25.2], [-458.5, -25.2]], H, HT, 1 / 2.2, { far: true });
  {
    const ring = [];
    for (let d = 0; d < 360; d += 22.5) ring.push(V(d, DR + 0.05));
    k.prism('caststone', ring, 0, DT, 0.25, { far: true });
    for (let d = -45; d <= 180; d += 45) {
      const c = V(d, DR + 0.3);
      k.box('caststone', c[0] - 0.6, 0, c[1] - 0.6, c[0] + 0.6, 11.4, c[1] + 0.6, 0.25, true);
    }
  }
  k.prism('lantern', [[-459.0, -23.2], [-454.6, -23.2], [-454.6, -18.8], [-459.0, -18.8]], H, 12.8, 1, { far: true });

  const { group, tris, trisFar, draws, drawsFar } = k.finish(ID, [-461, -26]);
  return { id: ID, replaces: ['way/158620074'], group, solids: [RING], clear: [RING], stats: { tris, trisFar, draws, drawsFar }, update() {} };
}
