// Hovde Hall of Administration (HOVD): hero interior of the first (portico) floor, rebuilt from the campus floor plans
// (academic-core alt team, 7 Dec 2026). Frame: hovde.js local (x along the facade, -z = the front toward the fountain;
// facing +z, +x is the viewer's left), local y 0 = the porch / first floor (world PORCH 2.75 above the module base).
//   Behind the centre bronze door of the portico: the vestibule (tan marble lining, three bronze door pairs, a glazed
//     bronze screen with the centre pair open) -> the main hall (pale grey-green polished stone tiles, a walnut wainscot
//     about 1 m high, cream plaster, a flat white ceiling with fluorescent panels, a red-robed portrait: photo-based) ->
//     the cross corridor (offices 100 / 101 / 147 / 148 and the elevator, closed) -> two straight marble flights, one
//     each side, behind solid walnut-panelled parapets with a dark marble plinth (photo), up to closed second-floor doors
//     on landings at the corridor ends -> the rear hall toward the Elliott bridge (floor-to-ceiling walnut panelling,
//     cove light troughs, tan marble pilasters, glazed doors: photo) -> Conference Room 119 (fluted walnut panelling, a
//     long table, bowl pendants, blinds: styled after the archive photos of the Trustees' Room; its use is inferred).
// Plans are internal: only derived metres are used, and no occupant names. Layout, sources and what is photo / plan /
// inferred: reference/hifi-v2/interiors/hovde/layout-spec.md. Canvas textures (floor tiles, the atlas, contact shadows)
// are generated in code. Colliders, lights and nav come from a dry pass of the same plan (hovde.js); the meshes are built
// lazily (interior.build) in slices: hovdePlan is a generator that yields between rooms (interior-kit runPlan).
import { std } from './common.js';
import { ctex, cv, hasDOM, T } from './g3-southwest-kit.js';

/** plan constants (local metres, y from the first floor) */
const X = 3.7,
  VZ = -9.5,
  DZ = -6.9,
  HZ = -3.09,
  AZ = 0.3,
  SZ = 2.6,
  RZ = 9.05,
  AX = 12.77;
const ST0 = 3.77,
  ST1 = 9.47,
  CH = 3.35,
  F2 = 3.6,
  WC = 6.95,
  RX0 = 3.9,
  RX1 = 14.1,
  RZ0 = 3.19,
  CX0 = 9.4,
  CX1 = 11.6,
  CZ1 = 3.8;
const PZ = AZ + 0.3; // the stair parapets: z AZ..PZ
const RK = F2 / (ST1 - ST0); // flight slope
export const HVI = {
  X,
  VZ,
  DZ,
  HZ,
  AZ,
  SZ,
  RZ,
  AX,
  ST0,
  ST1,
  CH,
  F2,
  WC,
  RX0,
  RX1,
  RZ0,
  DOOR_HW: 0.74,
  DOOR_TOP: 2.4,
  /** floor-1 rooms (x0, z0, x1, z1): vestibule + main hall, cross corridor, stair wells (W, E), rear hall, room 119 */
  ROOMS: [
    [-X, VZ, X, HZ],
    [-AX, HZ, AX, AZ],
    [-AX, AZ, -X, SZ],
    [X, AZ, AX, SZ],
    [-X, AZ, X, RZ],
    [X, RZ0, CX0, RZ],
    [CX0, CZ1, CX1, RZ],
    [CX1, RZ0, RX1, RZ],
  ],
  /** the stair wells, open to WC */
  WELLS: [
    [-AX, AZ, -X, SZ],
    [X, AZ, AX, SZ],
  ],
};

const rect = (x0, z0, x1, z1) => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
const rectN = (x0, z0, x1, z1) =>
  rect(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rng = (seed) => {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

// ---- canvas textures (generated in code) ----
function aoTexture() {
  // contact shadow ramp: dark at v = 0, clear at v = 1
  const c = cv(4, 64),
    g = c.getContext('2d'),
    gr = g.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, 'rgba(20,16,12,0.42)');
  gr.addColorStop(0.35, 'rgba(20,16,12,0.16)');
  gr.addColorStop(1, 'rgba(20,16,12,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 64);
  const t = ctex(c);
  t.wrapS = t.wrapT = 1001; // ClampToEdgeWrapping
  return t;
}
/** polished pale grey-green stone tiles (photo-stair-1): 2 x 2 tiles of 0.61 m per repeat, soft veins, fine joints */
function tileTexture() {
  const c = cv(512, 512),
    g = c.getContext('2d'),
    r = rng(41);
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const x = i * 256,
        y = j * 256,
        v = r();
      g.fillStyle = v < 0.33 ? '#d3d6c6' : v < 0.66 ? '#cdd1c0' : '#d6d8ca';
      g.fillRect(x, y, 256, 256);
      for (let k = 0; k < 60; k++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '240,242,232' : '170,176,160'},0.10)`;
        g.beginPath();
        g.arc(x + r() * 256, y + r() * 256, 6 + r() * 22, 0, 7);
        g.fill();
      }
      g.lineCap = 'round';
      for (let k = 0; k < 7; k++) {
        // veins, roughly diagonal per tile
        g.strokeStyle = `rgba(${r() < 0.6 ? '150,156,140' : '238,240,230'},${0.18 + r() * 0.2})`;
        g.lineWidth = 0.6 + r() * 1.6;
        let px = x + r() * 256,
          py = y;
        g.beginPath();
        g.moveTo(px, py);
        for (let s = 0; s < 8; s++) {
          px += (r() - 0.35) * 46;
          py += 32;
          g.lineTo(Math.min(x + 255, Math.max(x, px)), Math.min(y + 256, py));
        }
        g.stroke();
      }
    }
  g.fillStyle = '#9da190';
  for (let k = 0; k <= 2; k++) {
    g.fillRect(k * 256 - 1.5, 0, 3, 512);
    g.fillRect(0, k * 256 - 1.5, 512, 3);
  }
  return ctex(c);
}

// one 512 x 512 atlas for the printed and painted things (one draw): portraits, flags, the directory, plaque, signs, EXIT
export const HV_ATLAS = {
  portrait: (i) => [(i % 5) * 102, Math.floor(i / 5) * 128, 102, 128], // 0-7 presidents, 8 John Purdue, 9 the red-robed portrait
  flag: (k) => [k * 128, 256, 128, 80], // US, Indiana, Purdue
  exit: [384, 256, 128, 54],
  directory: [0, 336, 256, 136],
  plaque: [256, 336, 256, 136],
  sign: (i) => [(i % 4) * 128, 472 + Math.floor(i / 4) * 20, 128, 20],
};
const SIGNS = [
  'CONFERENCE 119',
  '101',
  '148',
  '100',
  '147',
  'RESTROOMS',
  'ELEVATOR',
  'ELLIOTT HALL',
];
const SG = Object.fromEntries(SIGNS.map((t, i) => [t, HV_ATLAS.sign(i)]));
const PRES = [
  [
    'EMERSON E. WHITE',
    '1876–1883',
    { hair: '#a29c92', beard: 'full', bc: '#b4ada2', skin: '#d6ae90' },
  ],
  [
    'JAMES H. SMART',
    '1883–1900',
    { hair: '#3a2a1e', beard: 'full', bc: '#3e2c1e', skin: '#d8b08e' },
  ],
  [
    'WINTHROP E. STONE',
    '1900–1921',
    { hair: '#4a3a2a', beard: 'moustache', bc: '#4a3828', skin: '#dcb492' },
  ],
  [
    'EDWARD C. ELLIOTT',
    '1922–1945',
    { hair: '#a8a298', glasses: true, skin: '#d8b090', thin: true },
  ],
  ['FREDERICK L. HOVDE', '1946–1971', { hair: '#2e2620', skin: '#dcb290' }],
  ['ARTHUR G. HANSEN', '1971–1982', { hair: '#9c968e', glasses: true, skin: '#dab292' }],
  ['STEVEN C. BEERING', '1983–2000', { hair: '#ece8e0', glasses: true, skin: '#dcb496' }],
  ['MITCHELL E. DANIELS, JR.', '2013–2022', { hair: '#6e665c', bald: true, skin: '#deb898' }],
  ['JOHN PURDUE', '1802–1876', { hair: '#e8e4dc', side: true, skin: '#d8b090', old: true }],
  ['', '', { hair: '#8a847a', glasses: true, skin: '#dab292', robe: '#b8242a', full: true }], // full-length, academic robes (photo); the sitter is not named
];
// a full-length standing figure for a tall frame: painted in a virtual 102 x VH cell squeezed into 102 x 128, so a frame
// of aspect 102 / VH shows it in proportion (the red-robed portrait in the main hall: photo-tour-storyboard-2)
const FULL_VH = 228;
function fullLength(g, x, y, P) {
  const cx = 51,
    k = 128 / FULL_VH;
  g.save();
  g.beginPath();
  g.rect(x, y, 102, 128);
  g.clip();
  g.translate(x, y);
  g.scale(1, k);
  const bg = g.createLinearGradient(0, 0, 0, FULL_VH);
  bg.addColorStop(0, '#b8b2a0');
  bg.addColorStop(0.7, '#8e8670');
  bg.addColorStop(1, '#5a4e3a');
  g.fillStyle = bg;
  g.fillRect(0, 0, 102, FULL_VH);
  g.fillStyle = 'rgba(70,64,48,0.35)';
  g.fillRect(0, FULL_VH * 0.86, 102, FULL_VH * 0.14); // floor
  g.fillStyle = 'rgba(90,96,70,0.35)';
  g.beginPath();
  g.ellipse(14, 60, 22, 46, 0, 0, 7);
  g.ellipse(92, 80, 18, 40, 0, 0, 7);
  g.fill(); // foliage behind
  const robe = (col, l, r) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(cx - l[0], 58);
    g.quadraticCurveTo(cx - l[1], 120, cx - l[2], 214);
    g.lineTo(cx + r[2], 214);
    g.quadraticCurveTo(cx + r[1], 120, cx + r[0], 58);
    g.closePath();
    g.fill();
  };
  robe(P.robe, [17, 24, 30], [17, 24, 30]);
  const sh = g.createLinearGradient(cx - 30, 0, cx + 30, 0);
  sh.addColorStop(0, 'rgba(255,200,180,0.12)');
  sh.addColorStop(0.55, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(40,0,0,0.4)');
  g.fillStyle = sh;
  g.fillRect(cx - 32, 56, 64, 160);
  g.fillStyle = 'rgba(60,8,10,0.45)';
  for (const u of [-14, -4, 9, 19]) {
    g.beginPath();
    g.moveTo(cx + u * 0.6, 90);
    g.lineTo(cx + u - 1.5, 213);
    g.lineTo(cx + u + 1.5, 213);
    g.closePath();
    g.fill();
  } // folds
  g.fillStyle = '#141014';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx + s * 3, 62);
    g.lineTo(cx + s * 8, 62);
    g.lineTo(cx + s * 10, 213);
    g.lineTo(cx + s * 4, 213);
    g.closePath();
    g.fill();
  } // velvet facings
  g.fillStyle = P.robe;
  g.beginPath();
  g.ellipse(cx + 21, 104, 9, 30, -0.18, 0, 7);
  g.fill(); // bell sleeve, arm bent
  g.fillStyle = '#141014';
  for (const v of [96, 104]) g.fillRect(cx + 14, v, 13, 3); // sleeve chevrons
  g.fillStyle = '#121212';
  g.fillRect(cx + 9, 124, 18, 5);
  g.fillRect(cx + 16, 124, 2, 14); // the cap in hand, a tassel
  g.fillStyle = P.skin;
  g.beginPath();
  g.ellipse(cx + 12, 128, 3.5, 4, 0, 0, 7);
  g.fill();
  g.fillStyle = '#1a1410';
  g.beginPath();
  g.ellipse(cx - 9, 215, 7, 3, 0, 0, 7);
  g.ellipse(cx + 9, 215, 7, 3, 0, 0, 7);
  g.fill(); // shoes
  g.fillStyle = '#ece6d8';
  g.beginPath();
  g.moveTo(cx - 6, 56);
  g.lineTo(cx, 70);
  g.lineTo(cx + 6, 56);
  g.closePath();
  g.fill(); // collar
  g.fillStyle = '#b48a6a';
  g.fillRect(cx - 4, 48, 8, 9); // neck
  g.fillStyle = P.skin;
  g.beginPath();
  g.ellipse(cx, 38, 9, 12, 0, 0, 7);
  g.fill();
  g.fillStyle = 'rgba(255,236,214,0.35)';
  g.beginPath();
  g.ellipse(cx - 3, 35, 4, 6, 0, 0, 7);
  g.fill();
  g.fillStyle = P.hair;
  g.beginPath();
  g.ellipse(cx, 30, 9.5, 6, 0, Math.PI, 0);
  g.fill();
  g.fillRect(cx - 9.5, 29, 2.5, 8);
  g.fillRect(cx + 7, 29, 2.5, 8);
  g.fillStyle = '#2a1e16';
  g.fillRect(cx - 5, 37, 3, 1.5);
  g.fillRect(cx + 2, 37, 3, 1.5);
  if (P.glasses) {
    g.strokeStyle = 'rgba(30,24,18,0.9)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.ellipse(cx - 3.6, 37.6, 2.8, 2.2, 0, 0, 7);
    g.moveTo(cx + 6.4, 37.6);
    g.ellipse(cx + 3.6, 37.6, 2.8, 2.2, 0, 0, 7);
    g.stroke();
  }
  g.fillStyle = 'rgba(200,170,100,0.07)';
  g.fillRect(0, 0, 102, FULL_VH);
  g.restore();
}
function atlasTexture() {
  const c = cv(512, 512),
    g = c.getContext('2d');
  g.fillStyle = '#5a4630';
  g.fillRect(0, 0, 512, 512);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const ell = (x, y, rx, ry, col) => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  // ---- oil portraits: a dark ground, a lit bust, a gilt name band ----
  PRES.forEach(([name, yrs, P], i) => {
    const [x, y] = HV_ATLAS.portrait(i),
      cx = x + 51;
    if (P.full) {
      fullLength(g, x, y, P);
      return;
    }
    const gr = g.createRadialGradient(cx - 10, y + 40, 6, cx, y + 60, 78);
    gr.addColorStop(0, i % 2 ? '#6a5236' : '#5e5a40');
    gr.addColorStop(1, '#1a130c');
    g.fillStyle = gr;
    g.fillRect(x, y, 102, 128);
    g.fillStyle = P.robe ?? (P.old ? '#0e0c0a' : '#17130f'); // shoulders: a dark suit, or the robe
    g.beginPath();
    g.moveTo(x + 6, y + 112);
    g.quadraticCurveTo(x + 12, y + 76, cx, y + 72);
    g.quadraticCurveTo(x + 90, y + 76, x + 96, y + 112);
    g.closePath();
    g.fill();
    if (P.robe) {
      g.fillStyle = '#141014';
      g.fillRect(cx - 22, y + 76, 7, 36);
      g.fillRect(cx + 15, y + 76, 7, 36);
    } // velvet facings
    g.fillStyle = 'rgba(120,100,80,0.25)';
    g.beginPath();
    g.moveTo(x + 14, y + 104);
    g.quadraticCurveTo(x + 20, y + 82, cx - 8, y + 76);
    g.lineTo(cx - 4, y + 80);
    g.quadraticCurveTo(x + 24, y + 86, x + 20, y + 104);
    g.fill();
    g.fillStyle = '#ece6d8';
    g.beginPath();
    g.moveTo(cx - 10, y + 70);
    g.lineTo(cx, y + 92);
    g.lineTo(cx + 10, y + 70);
    g.closePath();
    g.fill();
    g.fillStyle =
      P.old || P.beard ? '#151210' : ['#5a1e1e', '#1e2e4a', '#3a2e1e', '#2a3a2a', '#4a1e2a'][i % 5];
    g.beginPath();
    g.moveTo(cx - 3, y + 74);
    g.lineTo(cx + 3, y + 74);
    g.lineTo(cx + 4, y + 92);
    g.lineTo(cx, y + 96);
    g.lineTo(cx - 4, y + 92);
    g.closePath();
    g.fill();
    g.fillStyle = '#b48a6a';
    g.fillRect(cx - 7, y + 58, 14, 14);
    ell(cx, y + 46, P.thin ? 13 : 15, 19, P.skin);
    ell(cx - 4, y + 42, 7, 9, 'rgba(255,236,214,0.35)');
    ell(cx + 9, y + 50, 5, 10, 'rgba(90,60,40,0.25)');
    g.fillStyle = P.hair;
    if (P.bald) {
      g.beginPath();
      g.ellipse(cx - 13, y + 42, 4, 9, 0, 0, 7);
      g.ellipse(cx + 13, y + 42, 4, 9, 0, 0, 7);
      g.fill();
    } else {
      g.beginPath();
      g.ellipse(cx, y + 33, 16, 10, 0, Math.PI, 0);
      g.fill();
      g.fillRect(cx - 16, y + 32, 4, 12);
      g.fillRect(cx + 12, y + 32, 4, 12);
    }
    if (P.side) {
      g.fillRect(cx - 16, y + 38, 5, 20);
      g.fillRect(cx + 11, y + 38, 5, 20);
      g.beginPath();
      g.ellipse(cx, y + 64, 12, 6, 0, 0, Math.PI);
      g.fill();
    }
    g.fillStyle = '#2a1e16';
    g.fillRect(cx - 8, y + 43, 4, 2);
    g.fillRect(cx + 4, y + 43, 4, 2);
    g.fillStyle = 'rgba(60,40,28,0.7)';
    g.fillRect(cx - 9, y + 39, 6, 1.5);
    g.fillRect(cx + 3, y + 39, 6, 1.5);
    g.fillStyle = 'rgba(120,70,60,0.7)';
    g.fillRect(cx - 4, y + 56, 8, 1.5);
    g.fillStyle = 'rgba(120,80,60,0.35)';
    g.fillRect(cx - 1, y + 45, 2, 7);
    if (P.beard === 'full') {
      g.fillStyle = P.bc;
      g.beginPath();
      g.moveTo(cx - 15, y + 46);
      g.quadraticCurveTo(cx - 14, y + 72, cx, y + 76);
      g.quadraticCurveTo(cx + 14, y + 72, cx + 15, y + 46);
      g.quadraticCurveTo(cx, y + 60, cx - 15, y + 46);
      g.fill();
    }
    if (P.beard) {
      g.fillStyle = P.bc;
      g.beginPath();
      g.ellipse(cx, y + 54, 8, 2.6, 0, 0, 7);
      g.fill();
    }
    if (P.glasses) {
      g.strokeStyle = 'rgba(30,24,18,0.9)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(cx - 6, y + 44, 4.5, 3.5, 0, 0, 7);
      g.moveTo(cx + 10.5, y + 44);
      g.ellipse(cx + 6, y + 44, 4.5, 3.5, 0, 0, 7);
      g.moveTo(cx - 1.5, y + 44);
      g.lineTo(cx + 1.5, y + 44);
      g.stroke();
    }
    g.fillStyle = 'rgba(200,170,100,0.06)';
    g.fillRect(x, y, 102, 128);
    const gb = g.createLinearGradient(0, y + 106, 0, y + 126);
    gb.addColorStop(0, '#d8b870');
    gb.addColorStop(0.5, '#a88440');
    gb.addColorStop(1, '#7a5e2a');
    g.fillStyle = gb;
    g.fillRect(x + 5, y + 106, 92, 19);
    g.fillStyle = '#2a1e0e';
    g.font = `bold ${name.length > 18 ? 7 : 8}px "Times New Roman", Georgia, serif`;
    g.fillText(name, cx, y + 112);
    g.font = '7px "Times New Roman", Georgia, serif';
    g.fillText(yrs, cx, y + 120.5);
  });
  // ---- flags (hoist at the left of each cell) ----
  {
    const [x, y] = HV_ATLAS.flag(0); // United States
    for (let k = 0; k < 13; k++) {
      g.fillStyle = k % 2 ? '#f4f0e8' : '#b2222c';
      g.fillRect(x, y + (k * 80) / 13, 128, 80 / 13 + 0.5);
    }
    g.fillStyle = '#2a2f5e';
    g.fillRect(x, y, 52, (80 * 7) / 13);
    g.fillStyle = '#f4f0e8';
    for (let j = 0; j < 9; j++)
      for (let k = 0; k < (j % 2 ? 5 : 6); k++)
        g.fillRect(x + 3 + k * 8.4 + (j % 2 ? 4.2 : 0), y + 2.5 + j * 4.5, 1.6, 1.6);
  }
  {
    const [x, y] = HV_ATLAS.flag(1); // Indiana: gold torch in a ring of stars on blue
    g.fillStyle = '#1f3a8a';
    g.fillRect(x, y, 128, 80);
    g.fillStyle = '#e0b84a';
    g.fillRect(x + 62, y + 36, 4, 26);
    g.beginPath();
    g.moveTo(x + 58, y + 36);
    g.lineTo(x + 70, y + 36);
    g.lineTo(x + 66, y + 42);
    g.lineTo(x + 62, y + 42);
    g.fill();
    g.beginPath();
    g.moveTo(x + 64, y + 20);
    g.quadraticCurveTo(x + 72, y + 30, x + 64, y + 35);
    g.quadraticCurveTo(x + 56, y + 30, x + 64, y + 20);
    g.fill();
    for (let k = 0; k < 13; k++) {
      const a = Math.PI * (0.95 + (1.1 * k) / 12);
      g.fillRect(x + 64 + Math.cos(a) * 26 - 1, y + 42 + Math.sin(a) * 22 - 1, 2.4, 2.4);
    }
    g.font = 'bold 9px Arial, Helvetica, sans-serif';
    g.fillText('INDIANA', x + 64, y + 10);
  }
  {
    const [x, y] = HV_ATLAS.flag(2); // Purdue: old gold on black
    g.fillStyle = '#121212';
    g.fillRect(x, y, 128, 80);
    g.fillStyle = '#cfb991';
    g.fillRect(x, y + 4, 128, 2);
    g.fillRect(x, y + 74, 128, 2);
    g.font = 'bold 40px Georgia, serif';
    g.fillText('P', x + 64, y + 34);
    g.font = 'bold 13px Georgia, serif';
    g.fillText('PURDUE', x + 64, y + 62);
  }
  {
    const [x, y, w, h] = HV_ATLAS.exit; // EXIT: red letters on a dark field
    g.fillStyle = '#120808';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#7a1010';
    g.lineWidth = 3;
    g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    g.fillStyle = '#ff2a1e';
    g.font = 'bold 34px Arial, Helvetica, sans-serif';
    g.fillText('EXIT', x + w / 2, y + h / 2 + 2);
  }
  // ---- directory: white letters on black felt in a walnut frame (rooms by plan number, no occupants) ----
  {
    const [x, y, w, h] = HV_ATLAS.directory;
    g.fillStyle = '#4a3220';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#18171a';
    g.fillRect(x + 6, y + 6, w - 12, h - 12);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let k = y + 8; k < y + h - 8; k += 5) g.fillRect(x + 6, k, w - 12, 1);
    g.fillStyle = '#f0ece2';
    g.font = 'bold 12px Arial, Helvetica, sans-serif';
    g.fillText('HOVDE HALL OF ADMINISTRATION', x + w / 2, y + 18);
    g.font = '10px Arial, Helvetica, sans-serif';
    g.textAlign = 'left';
    [
      ['FIRST FLOOR', ''],
      ['  OFFICES 100 – 148', ''],
      ['  CONFERENCE ROOM 119', 'NORTH-EAST'],
      ['  RESTROOMS', 'NORTH-WEST'],
      ['  ELEVATOR', 'EAST'],
      ['  ELLIOTT HALL BRIDGE', 'NORTH'],
      ['SECOND & THIRD FLOORS', 'STAIRS E / W'],
    ].forEach(([a, b], k) => {
      g.fillText(a, x + 16, y + 38 + k * 13);
      if (b) {
        g.textAlign = 'right';
        g.fillText(b, x + w - 16, y + 38 + k * 13);
        g.textAlign = 'left';
      }
    });
    g.textAlign = 'center';
  }
  // ---- cast-bronze dedication plaque ----
  {
    const [x, y, w, h] = HV_ATLAS.plaque,
      gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#8d6c3c');
    gr.addColorStop(0.5, '#6e522c');
    gr.addColorStop(1, '#4f3a1f');
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#c9a868';
    g.lineWidth = 3;
    g.strokeRect(x + 6, y + 6, w - 12, h - 12);
    const L = (t, yy, px) => {
      g.font = `600 ${px}px "Times New Roman", Georgia, serif`;
      g.fillStyle = '#3a2a14';
      g.fillText(t, x + w / 2 + 1, yy + 1);
      g.fillStyle = '#ecd298';
      g.fillText(t, x + w / 2, yy);
    };
    L('FREDERICK L. HOVDE HALL', y + 28, 17);
    L('OF ADMINISTRATION', y + 48, 14);
    g.fillStyle = '#c9a868';
    g.fillRect(x + 70, y + 62, w - 140, 2);
    L('EXECUTIVE BUILDING  ·  ERECTED 1937', y + 80, 11);
    L('WALTER SCHOLER, ARCHITECT', y + 96, 10);
    L('NAMED FOR FREDERICK L. HOVDE', y + 112, 10);
    L('PRESIDENT OF THE UNIVERSITY 1946–1971', y + 124, 9);
  }
  // ---- door signs: gilt letters on walnut ----
  for (const t of SIGNS) {
    const [x, y, w, h] = SG[t];
    g.fillStyle = '#3e2818';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#b08a48';
    g.fillRect(x + 1, y + 1, w - 2, 1);
    g.fillRect(x + 1, y + h - 2, w - 2, 1);
    g.font = `600 ${h - 7}px "Times New Roman", Georgia, serif`;
    g.fillStyle = '#e6c884';
    g.fillText(t, x + w / 2, y + h / 2 + 1);
  }
  return ctex(c);
}

const lazyMats = (defs) => {
  const o = {},
    c = {};
  for (const k of Object.keys(defs))
    Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) });
  return o;
};
const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
/** interior materials (lazy: each property builds its material and canvas on first read, so interior.warm can slice them) */
export function hovdeInteriorMats() {
  const m = (color, roughness = 0.85, o = {}) => {
    const s = std({ color, roughness, ...o });
    s.userData.interior = true;
    s.userData.lampLit = true;
    return s;
  };
  const mapped = (s, t, rx, ry = rx) => {
    if (t) {
      s.map = t;
      t.repeat.set(rx, ry);
    }
    return s;
  };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const canvas = (fn, base, rough, ei = 0, rx = 1, ry = 1, o = {}) => {
    const t = hasDOM ? fn() : null;
    const s = m(t ? 0xffffff : base, rough, {
      ...o,
      ...(ei > 0
        ? t
          ? { emissive: 0xffffff, emissiveIntensity: ei, emissiveMap: t }
          : { emissive: base, emissiveIntensity: 0.5 }
        : {}),
    });
    if (t) {
      s.map = t;
      t.repeat.set(rx, ry);
    }
    return s;
  };
  let marbleT = null,
    oakT = null;
  const mt = () => (marbleT ??= T('hifi/univ/marble.jpg')),
    ot = () => (oakT ??= T('hifi/univ/oak.jpg'));
  return lazyMats({
    // polished pale grey-green stone (photo): low env weight, the probe's lawn would tint it
    tile: () => canvas(tileTexture, 0xcfd3c4, 0.3, 0, 1 / 1.22, 1 / 1.22, { envMapIntensity: 0.3 }),
    marble: () =>
      mapped(
        m(0xffdcae, 0.3, { envMapIntensity: 0.15, emissive: 0xffd9a8, emissiveIntensity: 0.1 }),
        mt(),
        1,
        1 / 1.2,
      ),
    marbleT: () =>
      mapped(
        m(0xcdb89c, 0.3, { envMapIntensity: 0.15, emissive: 0xffd9a8, emissiveIntensity: 0.05 }),
        mt(),
        1 / 1.4,
        1 / 1.7,
      ), // tan / grey veined lining (photo)
    marbleD: () => mapped(m(0x4e3e34, 0.3, { envMapIntensity: 0.2 }), mt(), 1, 1 / 1.2),
    walnut: () => mapped(m(0xb07a40, 0.42), ot(), 1 / 1.2), // warm red-brown (photo-hall-walnut-1/2)
    atlas: () => canvas(atlasTexture, 0x5a4630, 0.6, 0.16),
    wall: () =>
      m(0xe8dcc6, 0.9, { emissive: 0xfff0dc, emissiveIntensity: 0.08, envMapIntensity: 0.35 }),
    ceil: () =>
      m(0xf4f0e6, 0.92, { emissive: 0xfff4e6, emissiveIntensity: 0.15, envMapIntensity: 0.2 }),
    trim: () =>
      m(0xece4d4, 0.65, { emissive: 0xfff0dc, emissiveIntensity: 0.07, envMapIntensity: 0.3 }),
    glassI: () =>
      m(0x1c2226, 0.12, { metalness: 0.5, emissive: 0x8a9298, emissiveIntensity: 0.12 }),
    // clear plate glass in the bronze doors (photo-entrance-doors-1, photo-hall-walnut-1): see-through
    glassV: () =>
      m(0xa8b4b2, 0.05, {
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        metalness: 0.2,
        envMapIntensity: 0.8,
      }),
    bronze: () => m(0x5a4128, 0.4, { metalness: 0.6 }),
    gilt: () => m(0xb08a48, 0.35, { metalness: 0.7 }),
    steel: () => m(0xa2a8ac, 0.3, { metalness: 0.75 }),
    day: () => emi(0xdfe6ea, 0.72),
    shade: () => emi(0xffe2b4, 1.4),
    tube: () => emi(0xf6f6f0, 1.15),
    runner: () => m(0x6e1c1e, 0.95, POFF),
    carpet: () => m(0x2c3550, 0.95),
    carpetG: () => m(0x3c4038, 0.95), // the rear hall's dark grey-green carpet (photo-tour-storyboard-2/3)
    leather: () => m(0x4a2018, 0.55),
    blind: () => m(0xf0e8d6, 0.7, { emissive: 0xfff4e0, emissiveIntensity: 0.45 }),
    aoS: () =>
      (() => {
        const s = m(0xffffff, 1, {
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        });
        const t = hasDOM ? aoTexture() : null;
        if (t) s.map = t;
        else s.opacity = 0.2;
        return s;
      })(),
  });
}

/**
 * The whole first floor on kit K (createInterior with hovde.js origin and yaw, baseY = PORCH). dry: colliders, lights, nav
 * only (the eager pass in hovde.js); otherwise geometry only (the lazy build). A generator: it yields between rooms.
 */
export function* hovdePlan(K, dry = false) {
  const SURF = 'stone';
  const B = (k) => K.buf(k);
  const qn = (k, a, b, c, d, n, uvs) => {
    if (dry) return;
    const Bf = B(k);
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs);
    else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
  };
  const tn = (k, a, b, c, n, ua = [a[0], a[2]], ub = [b[0], b[2]], uc = [c[0], c[2]]) => {
    if (dry) return;
    const Bf = B(k);
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.tri(a, b, c, ua, ub, uc);
    else Bf.tri(a, c, b, ua, uc, ub);
  };
  const bx = (k, x0, y0, z0, x1, y1, z1) => {
    if (!dry)
      K.box(
        B(k),
        (x0 + x1) / 2,
        (y0 + y1) / 2,
        (z0 + z1) / 2,
        Math.abs(x1 - x0),
        Math.abs(y1 - y0),
        Math.abs(z1 - z0),
      );
  };
  const fl = (k, x0, z0, x1, z1, y = 0) =>
    qn(
      k,
      [x0, y, z0],
      [x0, y, z1],
      [x1, y, z1],
      [x1, y, z0],
      [0, 1, 0],
      [
        [x0, z0],
        [x0, z1],
        [x1, z1],
        [x1, z0],
      ],
    );
  const ce = (k, x0, z0, x1, z1, y) =>
    qn(
      k,
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
      [0, -1, 0],
      [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ],
    );
  const col = (x0, z0, x1, z1, y0, y1, surface = 'wood', o = {}) =>
    K.collide(rectN(x0, z0, x1, z1), y0, y1, { surface, ...o });
  const cell = (k, cx, cy, cz, w, h, n, [x, y, cw, chh]) => {
    const r = [n[2], 0, -n[0]],
      hw = w / 2,
      hh = h / 2,
      P = (a, b) => [cx + r[0] * a, cy + b, cz + r[2] * a];
    const u0 = x / 512,
      u1 = (x + cw) / 512,
      v1 = 1 - y / 512,
      v0 = 1 - (y + chh) / 512;
    qn(k, P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), n, [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ]);
  };
  // contact darkening (aoS ramp, dark at the junction)
  const ao = (p0, p1, n, y, dir, h, off = 0.012, fw = 0) => {
    if (dry) return;
    const A = [p0[0] + n[0] * off, y, p0[1] + n[1] * off],
      Bp = [p1[0] + n[0] * off, y, p1[1] + n[1] * off],
      up = (p, d) => [p[0], p[1] + d, p[2]];
    if (h > 0)
      qn(
        'aoS',
        A,
        Bp,
        up(Bp, dir * h),
        up(A, dir * h),
        [n[0], 0, n[1]],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
      );
    if (fw > 0) {
      const yy = y + dir * 0.004,
        out = (p) => [p[0] + n[0] * fw, yy, p[2] + n[1] * fw];
      const a2 = [A[0], yy, A[2]],
        b2 = [Bp[0], yy, Bp[2]];
      qn(
        'aoS',
        a2,
        b2,
        out(b2),
        out(a2),
        [0, dir, 0],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
      );
    }
  };
  // box against an axis-aligned wall face: p0..p1 along the face, n ([x, z]) into the room, from off to off + dep, y0..y1
  const onWall = (k, p0, p1, n, y0, y1, dep, off = 0) => {
    const a = off,
      b = off + dep;
    bx(
      k,
      Math.min(p0[0], p1[0]) + Math.min(n[0] * a, n[0] * b),
      y0,
      Math.min(p0[1], p1[1]) + Math.min(n[1] * a, n[1] * b),
      Math.max(p0[0], p1[0]) + Math.max(n[0] * a, n[0] * b),
      y1,
      Math.max(p0[1], p1[1]) + Math.max(n[1] * a, n[1] * b),
    );
  };
  const runs = (a, b, cuts = []) => {
    const ax = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1,
      lo = Math.min(a[ax], b[ax]),
      hi = Math.max(a[ax], b[ax]),
      out = [];
    let at = lo;
    for (const [c0, c1] of [...cuts].sort((p, q) => p[0] - q[0])) {
      if (c0 > at + 0.02) out.push([at, Math.min(c0, hi)]);
      at = Math.max(at, c1);
    }
    if (hi > at + 0.02) out.push([at, hi]);
    return out.map(([s0, s1]) =>
      ax === 0
        ? [
            [s0, a[1]],
            [s1, a[1]],
          ]
        : [
            [a[0], s0],
            [a[0], s1],
          ],
    );
  };
  // a wall face on an axis-aligned line a -> b facing n, y0..y1, with rectangular holes [s0, s1, v0, v1] (s along the line)
  const wq = (k, a, b, n, y0, y1, holes = []) => {
    if (dry) return;
    const ax = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1,
      lo = Math.min(a[ax], b[ax]),
      hi = Math.max(a[ax], b[ax]);
    const P = (s, y) => (ax === 0 ? [s, y, a[1]] : [a[0], y, s]),
      N = [n[0], 0, n[1]];
    const br = [
      ...new Set([lo, hi, ...holes.flatMap((h) => [h[0], h[1]]).filter((v) => v > lo && v < hi)]),
    ].sort((p, q) => p - q);
    for (let i = 0; i + 1 < br.length; i++) {
      const s0 = br[i],
        s1 = br[i + 1],
        mid = (s0 + s1) / 2,
        h = holes.find((q) => mid > q[0] && mid < q[1]);
      const seg = (v0, v1) => {
        if (v1 - v0 > 1e-3)
          qn(k, P(s0, v0), P(s1, v0), P(s1, v1), P(s0, v1), N, [
            [s0, v0],
            [s1, v0],
            [s1, v1],
            [s0, v1],
          ]);
      };
      if (!h) seg(y0, y1);
      else {
        seg(y0, Math.max(y0, h[2]));
        seg(Math.min(y1, h[3]), y1);
      }
    }
  };
  // n-gon prism (vertical), sides + optional caps
  const prism = (k, cx, cz, r, n, y0, y1, o = {}) => {
    if (dry) return;
    const P = (i, y) => {
      const a = ((i % n) / n) * Math.PI * 2 + Math.PI / n;
      return [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r];
    };
    for (let i = 0; i < n; i++) {
      const am = ((i + 0.5) / n) * Math.PI * 2 + Math.PI / n,
        s0 = (i / n) * Math.PI * 2 * r,
        s1 = ((i + 1) / n) * Math.PI * 2 * r;
      if (o.sides !== false)
        qn(
          k,
          P(i, y0),
          P(i + 1, y0),
          P(i + 1, y1),
          P(i, y1),
          [Math.sin(am), 0, Math.cos(am)],
          [
            [s0, y0],
            [s1, y0],
            [s1, y1],
            [s0, y1],
          ],
        );
      if (o.top !== false) tn(k, [cx, y1, cz], P(i, y1), P(i + 1, y1), [0, 1, 0]);
      if (o.bot !== false) tn(k, [cx, y0, cz], P(i, y0), P(i + 1, y0), [0, -1, 0]);
    }
  };
  // a raking box along x (a parapet cap, a skirting): x xa..xb, bottom ya..yb (linear), height h, z z0..z1
  const rake = (k, xa, xb, ya, yb, h, z0, z1, ends = true) => {
    const P = (x, y, z) => [x, y, z],
      s = Math.sign(xb - xa) || 1;
    qn(k, P(xa, ya + h, z0), P(xb, yb + h, z0), P(xb, yb + h, z1), P(xa, ya + h, z1), [0, 1, 0]);
    qn(k, P(xa, ya, z0), P(xb, yb, z0), P(xb, yb, z1), P(xa, ya, z1), [0, -1, 0]);
    qn(k, P(xa, ya, z0), P(xb, yb, z0), P(xb, yb + h, z0), P(xa, ya + h, z0), [0, 0, -1]);
    qn(k, P(xa, ya, z1), P(xb, yb, z1), P(xb, yb + h, z1), P(xa, ya + h, z1), [0, 0, 1]);
    if (ends) {
      qn(k, P(xa, ya, z0), P(xa, ya, z1), P(xa, ya + h, z1), P(xa, ya + h, z0), [-s, 0, 0]);
      qn(k, P(xb, yb, z0), P(xb, yb, z1), P(xb, yb + h, z1), P(xb, yb + h, z0), [s, 0, 0]);
    }
  };
  // walnut wainscot (about 1.1 m, photo) on a dark marble base with stiles and a cap rail, floor contact shadow
  const wains = (a, b, n, y, cuts = []) => {
    for (const [p0, p1] of runs(a, b, cuts)) {
      onWall('marbleD', p0, p1, n, y, y + 0.14, 0.03);
      onWall('walnut', p0, p1, n, y + 0.14, y + 1.0, 0.02);
      onWall('walnut', p0, p1, n, y + 1.0, y + 1.1, 0.05);
      onWall('walnut', p0, p1, n, y + 0.93, y + 1.0, 0.032);
      const ax = Math.abs(p0[0] - p1[0]) > Math.abs(p0[1] - p1[1]) ? 0 : 1,
        L = Math.abs(p1[ax] - p0[ax]),
        cnt = Math.max(1, Math.round(L / 0.9)),
        lo = Math.min(p0[ax], p1[ax]);
      for (let k = 0; k <= cnt; k++) {
        const s = Math.min(Math.max(lo + (k * L) / cnt, lo + 0.03), lo + L - 0.03),
          q0 = [...p0],
          q1 = [...p1];
        q0[ax] = s - 0.03;
        q1[ax] = s + 0.03;
        onWall('walnut', q0, q1, n, y + 0.14, y + 0.93, 0.032);
      }
      ao(p0, p1, n, y, 1, 0.3, 0.035, 0.3);
    }
  };
  // floor-to-ceiling walnut panelling (photo: rear hall; archive: Trustees' Room): base, reeded stiles every `every` m
  const panel = (a, b, n, y0, y1, cuts = [], every = 1.2, reed = 0.05) => {
    for (const [p0, p1] of runs(a, b, cuts)) {
      onWall('marbleD', p0, p1, n, y0, y0 + 0.14, 0.03);
      const ax = Math.abs(p0[0] - p1[0]) > Math.abs(p0[1] - p1[1]) ? 0 : 1,
        L = Math.abs(p1[ax] - p0[ax]),
        cnt = Math.max(1, Math.round(L / every)),
        lo = Math.min(p0[ax], p1[ax]);
      for (let k = 1; k < cnt; k++) {
        const s = lo + (k * L) / cnt,
          q0 = [...p0],
          q1 = [...p1];
        q0[ax] = s - reed / 2;
        q1[ax] = s + reed / 2;
        onWall('walnut', q0, q1, n, y0 + 0.14, y1, 0.018);
      }
      onWall('walnut', p0, p1, n, y0 + 0.86, y0 + 0.9, 0.025); // a thin chair-rail bead
      ao(p0, p1, n, y0, 1, 0.3, 0.035, 0.3);
    }
  };
  // stepped cornice at ceiling height y, contact shadows under it and on the ceiling
  const cornice = (a, b, n, y, k = 'trim') => {
    onWall(k, a, b, n, y - 0.13, y, 0.15);
    onWall(k, a, b, n, y - 0.24, y - 0.13, 0.1);
    onWall(k, a, b, n, y - 0.33, y - 0.24, 0.06);
    ao(a, b, n, y - 0.33, -1, 0.4);
    ao(a, b, n, y, -1, 0, 0.15, 0.4);
  };
  // panelled walnut door (single or pair) with casing and plinths; o.transom: a glazed transom over it (photo); o.glazed:
  // glass in the upper panels; o.sign: an atlas sign, on the transom, or on a plate over the hood; o.hood: a cornice hood
  const door2 = (cx, cz, n, y0, w, h, o = {}) => {
    const t = [-n[1], n[0]],
      at = (s) => [cx + t[0] * s, cz + t[1] * s],
      hw = w / 2,
      cw = 0.14,
      tr = o.transom ? 0.4 : 0;
    const top = y0 + h + tr;
    onWall('walnut', at(-hw - cw), at(-hw), n, y0, top + cw, 0.045);
    onWall('walnut', at(hw), at(hw + cw), n, y0, top + cw, 0.045);
    onWall('walnut', at(-hw - cw), at(hw + cw), n, top, top + cw, 0.045);
    onWall('marbleD', at(-hw - cw - 0.01), at(-hw + 0.005), n, y0, y0 + 0.22, 0.055);
    onWall('marbleD', at(hw - 0.005), at(hw + cw + 0.01), n, y0, y0 + 0.22, 0.055);
    if (tr) {
      onWall('walnut', at(-hw), at(hw), n, y0 + h, y0 + h + 0.07, 0.04); // transom bar
      onWall('glassI', at(-hw), at(hw), n, y0 + h + 0.07, top, 0.012);
      if (w > 1.2) onWall('walnut', at(-0.025), at(0.025), n, y0 + h + 0.07, top, 0.03);
    }
    if (o.hood !== false) {
      onWall('walnut', at(-hw - cw - 0.05), at(hw + cw + 0.05), n, top + cw, top + cw + 0.08, 0.07);
    }
    const nl = w > 1.2 ? 2 : 1,
      lw = w / nl;
    for (let i = 0; i < nl; i++) {
      const s0 = -hw + i * lw;
      onWall('walnut', at(s0 + 0.004), at(s0 + lw - 0.004), n, y0, y0 + h, 0.03);
      onWall('walnut', at(s0 + 0.12), at(s0 + lw - 0.12), n, y0 + 0.18, y0 + 0.92, 0.016, 0.03);
      onWall(
        o.glazed ? 'glassI' : 'walnut',
        at(s0 + 0.12),
        at(s0 + lw - 0.12),
        n,
        y0 + 1.08,
        y0 + h - 0.18,
        o.glazed ? 0.006 : 0.016,
        0.03,
      );
      const ks = nl === 2 ? (i === 0 ? s0 + lw - 0.08 : s0 + 0.08) : s0 + lw - 0.1;
      onWall('gilt', at(ks - 0.03), at(ks + 0.03), n, y0 + 1.0, y0 + 1.06, 0.06, 0.03);
      onWall('gilt', at(ks - 0.02), at(ks + 0.02), n, y0 + 0.9, y0 + 1.16, 0.01, 0.03);
    }
    if (o.sign) {
      const sw = 0.62,
        sh = (sw * o.sign[3]) / o.sign[2];
      if (tr)
        cell(
          'atlas',
          cx + n[0] * 0.016,
          y0 + h + 0.07 + (tr - 0.07) / 2,
          cz + n[1] * 0.016,
          sw,
          sh,
          [n[0], 0, n[1]],
          o.sign,
        );
      else {
        const sy = top + cw + 0.2;
        onWall(
          'walnut',
          at(-sw / 2 - 0.03),
          at(sw / 2 + 0.03),
          n,
          sy - sh / 2 - 0.03,
          sy + sh / 2 + 0.03,
          0.02,
        );
        cell('atlas', cx + n[0] * 0.022, sy, cz + n[1] * 0.022, sw, sh, [n[0], 0, n[1]], o.sign);
      }
    }
  };
  // bronze-framed glazed door pair on a face (closed), with an optional transom (porch: photo-entrance-doors-1)
  const bronzePair = (cx, cz, n, w, h, glass, transom = 0) => {
    const t = [-n[1], n[0]],
      at = (u) => [cx + t[0] * u, cz + t[1] * u],
      hw = w / 2,
      F = 0.1;
    onWall('bronze', at(-hw - F), at(-hw), n, 0, h + transom + F, 0.04);
    onWall('bronze', at(hw), at(hw + F), n, 0, h + transom + F, 0.04);
    onWall('bronze', at(-hw - F), at(hw + F), n, h + transom, h + transom + F, 0.04);
    onWall('bronze', at(-hw), at(hw), n, 0, h, 0.02);
    onWall('bronze', at(-0.02), at(0.02), n, 0, h, 0.035);
    for (const u of [-hw / 2, hw / 2]) {
      onWall(glass, at(u - hw / 2 + 0.08), at(u + hw / 2 - 0.08), n, 0.32, h - 0.12, 0.024);
      onWall('gilt', at(u - hw / 2 + 0.04), at(u + hw / 2 - 0.04), n, 1.0, 1.05, 0.03, 0.03);
    }
    if (transom > 0) {
      onWall('bronze', at(-hw - F), at(hw + F), n, h, h + 0.12, 0.04);
      onWall(glass, at(-hw), at(hw), n, h + 0.12, h + transom, 0.018);
      for (let k = 1; k < 6; k++)
        onWall(
          'bronze',
          at(-hw + (w * k) / 6 - 0.012),
          at(-hw + (w * k) / 6 + 0.012),
          n,
          h + 0.12,
          h + transom,
          0.03,
        );
    }
  };
  // an open bronze-and-glass leaf standing perpendicular to its wall: x x0..x1 (thin), z z0..z1, with a thin collider
  const leafZ = (x0, x1, z0, z1, h) => {
    bx('bronze', x0, 0.01, z0, x1, h, z0 + 0.06);
    bx('bronze', x0, 0.01, z1 - 0.06, x1, h, z1);
    bx('bronze', x0, 0.01, z0 + 0.06, x1, 0.32, z1 - 0.06);
    bx('bronze', x0, h - 0.12, z0 + 0.06, x1, h, z1 - 0.06);
    for (const xf of [x0 - 0.002, x1 + 0.002])
      qn(
        'glassV',
        [xf, 0.32, z0 + 0.06],
        [xf, 0.32, z1 - 0.06],
        [xf, h - 0.12, z1 - 0.06],
        [xf, h - 0.12, z0 + 0.06],
        [xf < (x0 + x1) / 2 ? -1 : 1, 0, 0],
      );
    col(x0 - 0.01, z0, x1 + 0.01, z1, 0, h, 'metal');
  };
  // portrait in a gilt frame with a bronze slip; o.light: a picture light over it
  const portrait = (cx, cy, cz, n, w, h, i, light = true) => {
    const t = [-n[1], n[0]],
      at = (s) => [cx + t[0] * s, cz + t[1] * s],
      hw = w / 2,
      hh = h / 2,
      fw = Math.min(0.11, w * 0.13),
      sl = 0.02;
    onWall('walnut', at(-hw), at(hw), n, cy - hh, cy + hh, 0.03);
    onWall('gilt', at(-hw), at(hw), n, cy + hh - fw, cy + hh, 0.065);
    onWall('gilt', at(-hw), at(hw), n, cy - hh, cy - hh + fw, 0.065);
    onWall('gilt', at(-hw), at(-hw + fw), n, cy - hh + fw, cy + hh - fw, 0.065);
    onWall('gilt', at(hw - fw), at(hw), n, cy - hh + fw, cy + hh - fw, 0.065);
    const ih = hh - fw,
      iw = hw - fw;
    if (w > 0.5) {
      onWall('bronze', at(-iw), at(iw), n, cy + ih - sl, cy + ih, 0.045);
      onWall('bronze', at(-iw), at(iw), n, cy - ih, cy - ih + sl, 0.045);
      onWall('bronze', at(-iw), at(-iw + sl), n, cy - ih + sl, cy + ih - sl, 0.045);
      onWall('bronze', at(iw - sl), at(iw), n, cy - ih + sl, cy + ih - sl, 0.045);
    }
    const d = w > 0.5 ? sl : 0;
    cell(
      'atlas',
      cx + n[0] * 0.032,
      cy,
      cz + n[1] * 0.032,
      2 * (iw - d) + 0.004,
      2 * (ih - d) + 0.004,
      [n[0], 0, n[1]],
      HV_ATLAS.portrait(i),
    );
    if (!light) return;
    onWall('bronze', at(-0.035), at(0.035), n, cy + hh + 0.04, cy + hh + 0.16, 0.02);
    onWall('bronze', at(-0.02), at(0.02), n, cy + hh + 0.12, cy + hh + 0.15, 0.15, 0.02);
    onWall('bronze', at(-w * 0.34), at(w * 0.34), n, cy + hh + 0.1, cy + hh + 0.16, 0.07, 0.15);
    onWall('shade', at(-w * 0.32), at(w * 0.32), n, cy + hh + 0.088, cy + hh + 0.1, 0.05, 0.16);
  };
  // walnut bench (seat, end frames, stretcher), collider to the seat
  const bench = (x0, z0, x1, z1) => {
    bx('walnut', x0, 0.42, z0, x1, 0.47, z1);
    if (Math.abs(x1 - x0) > Math.abs(z1 - z0)) {
      for (const x of [x0 + 0.05, x1 - 0.11])
        bx('walnut', x, 0, z0 + 0.04, x + 0.06, 0.42, z1 - 0.04);
      bx('walnut', x0 + 0.08, 0.3, (z0 + z1) / 2 - 0.025, x1 - 0.08, 0.36, (z0 + z1) / 2 + 0.025);
    } else {
      for (const z of [z0 + 0.05, z1 - 0.11])
        bx('walnut', x0 + 0.04, 0, z, x1 - 0.04, 0.42, z + 0.06);
      bx('walnut', (x0 + x1) / 2 - 0.025, 0.3, z0 + 0.08, (x0 + x1) / 2 + 0.025, 0.36, z1 - 0.08);
    }
    col(x0, z0, x1, z1, 0, 0.47);
  };
  // flag on a bronze pole in a weighted base: pleated cloth draped from the pole toward dx (u = 0 at the hoist), facing -z
  const flag = (px, pz, k, dx, y0) => {
    prism('bronze', px, pz, 0.17, 12, y0, y0 + 0.05);
    prism('bronze', px, pz, 0.08, 8, y0 + 0.05, y0 + 0.16, { bot: false });
    prism('bronze', px, pz, 0.022, 6, y0 + 0.16, y0 + 2.55, { top: false, bot: false });
    prism('gilt', px, pz, 0.045, 8, y0 + 2.55, y0 + 2.6);
    prism('gilt', px, pz, 0.028, 6, y0 + 2.6, y0 + 2.74, { bot: false });
    if (!dry) {
      const [cx0, cy0, cw, chh] = HV_ATLAS.flag(k),
        u0 = cx0 / 512,
        u1 = (cx0 + cw) / 512,
        v1 = 1 - cy0 / 512,
        v0 = 1 - (cy0 + chh) / 512;
      const N = 6,
        Wd = 0.85,
        H = 1.35,
        top = (a) => y0 + 2.45 - 0.15 * a,
        zp = (j) => pz + (j % 2 ? 0.055 : -0.055) * (j === 0 ? 0.3 : 1);
      for (let j = 0; j < N; j++) {
        const a = j / N,
          b = (j + 1) / N,
          xa = px + dx * (0.03 + a * Wd),
          xb = px + dx * (0.03 + b * Wd);
        const ua = u0 + (u1 - u0) * a,
          ub = u0 + (u1 - u0) * b;
        qn(
          'atlas',
          [xa, top(a) - H, zp(j)],
          [xb, top(b) - H + 0.02 * b, zp(j + 1)],
          [xb, top(b), zp(j + 1)],
          [xa, top(a), zp(j)],
          [0, 0, -1],
          [
            [ua, v0],
            [ub, v0],
            [ub, v1],
            [ua, v1],
          ],
        );
      }
      bx('gilt', px - 0.012, y0 + 2.42, pz - 0.012, px + dx * 0.04, y0 + 2.47, pz + 0.012);
    }
    col(
      Math.min(px, px + dx * 0.9) - 0.2,
      pz - 0.2,
      Math.max(px, px + dx * 0.9) + 0.2,
      pz + 0.2,
      y0,
      y0 + 2.7,
      'metal',
    );
  };
  // window trim on a face: walnut casing, marble stool, a walnut apron under it
  const winTrim = (cx, cz, n, w, y0, y1, apron = 0) => {
    const t = [-n[1], n[0]],
      at = (s) => [cx + t[0] * s, cz + t[1] * s],
      hw = w / 2;
    onWall('walnut', at(-hw - 0.11), at(-hw), n, y0 - 0.02, y1 + 0.11, 0.035);
    onWall('walnut', at(hw), at(hw + 0.11), n, y0 - 0.02, y1 + 0.11, 0.035);
    onWall('walnut', at(-hw - 0.11), at(hw + 0.11), n, y1, y1 + 0.11, 0.035);
    onWall('marble', at(-hw - 0.15), at(hw + 0.15), n, y0 - 0.06, y0, 0.12);
    if (apron > 0) onWall('walnut', at(-hw - 0.11), at(hw + 0.11), n, y0 - apron, y0 - 0.06, 0.025);
  };
  // a flush fluorescent panel in a plaster frame (photo: the main hall's flat white ceiling)
  const tube = (cx, cz, sx, sz, y = CH) => {
    bx(
      'trim',
      cx - sx / 2 - 0.05,
      y - 0.035,
      cz - sz / 2 - 0.05,
      cx + sx / 2 + 0.05,
      y,
      cz + sz / 2 + 0.05,
    );
    ce('tube', cx - sx / 2, cz - sz / 2, cx + sx / 2, cz + sz / 2, y - 0.037);
  };
  const exitSign = (cx, cy, cz, n) => {
    const t = [-n[1], n[0]];
    onWall(
      'bronze',
      [cx - t[0] * 0.3, cz - t[1] * 0.3],
      [cx + t[0] * 0.3, cz + t[1] * 0.3],
      n,
      cy - 0.13,
      cy + 0.13,
      0.04,
    );
    cell(
      'atlas',
      cx + n[0] * 0.045,
      cy,
      cz + n[1] * 0.045,
      0.54,
      0.23,
      [n[0], 0, n[1]],
      HV_ATLAS.exit,
    );
  };
  const cut = (c, w) => [c - w / 2 - 0.16, c + w / 2 + 0.16];

  // =============================== floors, ceilings ===============================
  for (const [x0, z0, x1, z1] of HVI.ROOMS.slice(0, 4)) fl('tile', x0, z0, x1, z1, 0);
  {
    const [x0, z0, x1, z1] = HVI.ROOMS[4];
    fl('carpetG', x0, z0, x1, z1, 0);
  }
  fl('carpet', RX0, RZ0, RX1, RZ, 0);
  fl('tile', X, 6.0, RX0, 7.85, 0); // the conference-room doorway
  ce('ceil', -X, VZ, X, HZ, CH);
  ce('ceil', -AX, HZ, AX, AZ, CH);
  ce('ceil', -X, AZ, X, RZ, CH);
  ce('ceil', RX0, RZ0, RX1, RZ, CH);
  for (const s of [-1, 1]) ce('ceil', Math.min(s * X, s * AX), AZ, Math.max(s * X, s * AX), SZ, WC);
  yield;

  // =============================== perimeter faces ===============================
  // fin: 'w' plaster over the walnut wainscot (photo: hall, corridor, stair), 'p' walnut panelling (rear hall, 119),
  // 'm' tan marble lining (vestibule); cor: cornice material (null: none)
  const FACES = [
    // vestibule
    {
      a: [-X, VZ],
      b: [X, VZ],
      n: [0, 1],
      fin: 'm',
      holes: [[-0.74, 0.74, 0, 2.4]],
      cuts: [
        [-3.5, -1.62],
        [-0.95, 0.95],
        [1.62, 3.5],
      ],
    },
    { a: [-X, VZ], b: [-X, DZ - 0.07], n: [1, 0], fin: 'm' },
    { a: [X, VZ], b: [X, DZ - 0.07], n: [-1, 0], fin: 'm' },
    // main hall
    { a: [-X, DZ + 0.07], b: [-X, HZ], n: [1, 0], fin: 'w' },
    { a: [X, DZ + 0.07], b: [X, HZ], n: [-1, 0], fin: 'w' },
    // cross corridor
    { a: [-AX, HZ], b: [-X, HZ], n: [0, 1], fin: 'w', cuts: [cut(-7.6, 0.95)] },
    { a: [X, HZ], b: [AX, HZ], n: [0, 1], fin: 'w', cuts: [[4.6, 6.28], cut(9.5, 1.0)] },
    { a: [-AX, HZ], b: [-AX, AZ], n: [1, 0], fin: 'w', cuts: [cut(-0.75, 1.0)] },
    { a: [AX, HZ], b: [AX, AZ], n: [-1, 0], fin: 'w', cuts: [cut(-0.85, 1.0)] },
    // rear hall
    { a: [-X, SZ], b: [-X, RZ], n: [1, 0], fin: 'p', cor: null, cuts: [cut(3.83, 1.0)] },
    { a: [X, SZ], b: [X, RZ0], n: [-1, 0], fin: 'p', cor: null },
    {
      a: [-X, RZ],
      b: [X, RZ],
      n: [0, -1],
      fin: 'p',
      cor: null,
      cuts: [cut(-2.59, 0.98), [-1.42, 1.42], cut(2.55, 0.9)],
    },
    // conference room 119 (the west wall is the partition)
    { a: [RX0, RZ0], b: [CX0, RZ0], n: [0, 1], fin: 'p', cor: 'walnut', every: 0.6, reed: 0.04 },
    { a: [CX0, RZ0], b: [CX0, CZ1], n: [-1, 0], fin: 'p', cor: 'walnut', every: 0.6, reed: 0.04 },
    { a: [CX0, CZ1], b: [CX1, CZ1], n: [0, 1], fin: 'p', cor: 'walnut', every: 0.6, reed: 0.04 },
    { a: [CX1, RZ0], b: [CX1, CZ1], n: [1, 0], fin: 'p', cor: 'walnut', every: 0.6, reed: 0.04 },
    { a: [CX1, RZ0], b: [RX1, RZ0], n: [0, 1], fin: 'p', cor: 'walnut', every: 0.6, reed: 0.04 },
    {
      a: [RX1, RZ0],
      b: [RX1, RZ],
      n: [-1, 0],
      fin: 'p',
      cor: 'walnut',
      every: 0.6,
      reed: 0.04,
      cuts: [[4.95, 7.25]],
    },
    {
      a: [RX0, RZ],
      b: [RX1, RZ],
      n: [0, -1],
      fin: 'p',
      cor: 'walnut',
      every: 0.6,
      reed: 0.04,
      holes: [
        [8.31, 9.66, 0.6, 3.0],
        [11.28, 12.63, 0.6, 3.0],
      ],
      cuts: [
        [8.15, 9.82],
        [11.12, 12.79],
      ],
    },
  ];
  for (let i = 0; i < FACES.length; i++) {
    const f = FACES[i],
      mat = f.fin === 'w' ? 'wall' : f.fin === 'p' ? 'walnut' : 'marbleT';
    wq(mat, f.a, f.b, f.n, 0, CH, f.holes);
    if (f.fin === 'w') wains(f.a, f.b, f.n, 0, f.cuts);
    else if (f.fin === 'p')
      panel(f.a, f.b, f.n, 0, f.cor ? CH - 0.33 : CH - 0.3, f.cuts, f.every, f.reed);
    else {
      for (const [p0, p1] of runs(f.a, f.b, f.cuts)) {
        onWall('marbleD', p0, p1, f.n, 0, 0.18, 0.03);
        ao(p0, p1, f.n, 0, 1, 0.3, 0.035, 0.3);
      }
    }
    const cor = f.cor === undefined ? 'trim' : f.cor;
    if (cor) cornice(f.a, f.b, f.n, CH, cor);
    if (i % 5 === 4) yield;
  }
  yield;

  // =============================== vestibule ===============================
  // the centre door open (marble casing, the bronze leaves swung in against the reveals), the side pairs closed with
  // daylight in their panels and grille transoms (photo-entrance-doors-1), the walk-off mat, EXIT over the door
  for (const s of [-1, 1]) onWall('marbleT', [s * 0.74, VZ], [s * 0.92, VZ], [0, 1], 0, 2.58, 0.04);
  onWall('marbleT', [-0.92, VZ], [0.92, VZ], [0, 1], 2.4, 2.58, 0.04);
  for (const s of [-1, 1]) {
    leafZ(Math.min(s * 0.74, s * 0.79), Math.max(s * 0.74, s * 0.79), -9.48, -8.76, 2.38);
    bronzePair(s * 2.56, VZ, [0, 1], 1.48, 2.4, 'glassV', 0.7);
  }
  exitSign(0, 2.82, VZ, [0, 1]);
  {
    const m0 = -0.75,
      m1 = 0.75,
      z0 = VZ,
      z1 = -8.3,
      e = 0.04;
    fl('runner', m0 + e, z0, m1 - e, z1 - e, 0.006);
    for (const [x0, za, x1, zb] of [
      [m0, z1 - e, m1, z1],
      [m0, z0, m0 + e, z1 - e],
      [m1 - e, z0, m1, z1 - e],
    ])
      fl('bronze', x0, za, x1, zb, 0.008);
  }
  // the directory (west) and the dedication plaque (east)
  for (const [s, c] of [
    [-1, HV_ATLAS.directory],
    [1, HV_ATLAS.plaque],
  ]) {
    onWall(s < 0 ? 'walnut' : 'bronze', [s * X, -8.86], [s * X, -7.54], [-s, 0], 1.24, 1.96, 0.03);
    cell('atlas', s * (X - 0.032), 1.6, -8.2, 1.2, 0.64, [-s, 0, 0], c);
  }
  // inner screen: a marble-lined wall (photo-hall-walnut-1), the glazed bronze centre pair open into the vestibule,
  // closed glazed pairs either side, on both faces
  K.wallWithOpenings([-X, DZ], [X, DZ], {
    y1: CH,
    thick: 0.14,
    mat: 'marbleT',
    revealMat: 'marbleT',
    surface: SURF,
    doors: [{ u: X, width: 1.7, y1: 2.4 }],
  });
  for (const s of [-1, 1]) {
    leafZ(Math.min(s * 0.8, s * 0.85), Math.max(s * 0.8, s * 0.85), -7.82, DZ - 0.07, 2.36);
    for (const [zf, n] of [
      [DZ - 0.07, [0, -1]],
      [DZ + 0.07, [0, 1]],
    ])
      bronzePair(s * 2.66, zf, n, 1.38, 2.4, 'glassV', 0.5);
    onWall('bronze', [s * 0.85, DZ - 0.07], [s * 0.95, DZ - 0.07], [0, -1], 0, 2.5, 0.03);
    onWall('bronze', [s * 0.85, DZ + 0.07], [s * 0.95, DZ + 0.07], [0, 1], 0, 2.5, 0.03);
  }
  for (const zf of [DZ - 0.07, DZ + 0.07])
    onWall('bronze', [-0.95, zf], [0.95, zf], [0, zf < DZ ? -1 : 1], 2.4, 2.5, 0.03);
  // vestibule light: a bronze drum
  prism('bronze', 0, -8.2, 0.36, 12, CH - 0.32, CH - 0.28);
  prism('shade', 0, -8.2, 0.33, 12, CH - 0.55, CH - 0.32, { top: false });
  prism('bronze', 0, -8.2, 0.36, 12, CH - 0.58, CH - 0.55, { top: false });
  if (!dry) K.beam(B('bronze'), [0, CH, -8.2], [0, CH - 0.28, -8.2], 0.02);
  yield;

  // =============================== main hall ===============================
  // the red-robed portrait (photo) facing a president across the hall, each under a picture light; flags at the crossing
  portrait(-X, 2.05, -4.96, [1, 0], 1.0, 1.86, 9, false); // full-length, from the wainscot cap to the cornice (inner aspect ~ 102 / FULL_VH)
  portrait(X, 1.85, -4.96, [-1, 0], 0.95, 1.25, 4);
  flag(3.2, -3.5, 0, -1, 0);
  flag(-3.2, -3.5, 1, 1, 0);
  for (const z of [-5.95, -3.95]) tube(0, z, 0.6, 1.2);
  // tan marble piers at the hall / corridor corners (photo: marble-lined openings)
  for (const s of [-1, 1]) {
    const xi = s * (X - 0.15),
      xo = s * (X + 0.3);
    bx('marbleD', Math.min(xi, s * X) - 0.02 * s, 0, HZ - 0.32, Math.max(xi, s * X), 0.2, HZ);
    bx('marbleT', Math.min(xi, s * X), 0.2, HZ - 0.3, Math.max(xi, s * X), CH - 0.33, HZ);
    bx('marbleD', Math.min(s * X, xo), 0, HZ, Math.max(s * X, xo), 0.2, HZ + 0.17);
    bx('marbleT', Math.min(s * X, xo), 0.2, HZ, Math.max(s * X, xo), CH - 0.33, HZ + 0.15);
    col(Math.min(xi, xo), HZ - 0.32, Math.max(xi, xo), HZ + 0.17, 0, CH, SURF);
  }
  yield;

  // =============================== cross corridor ===============================
  door2(-7.6, HZ, [0, 1], 0, 0.95, 2.3, { transom: true, sign: SG['148'] });
  door2(9.5, HZ, [0, 1], 0, 1.0, 2.3, { transom: true, sign: SG['101'] });
  door2(-AX, -0.75, [1, 0], 0, 1.0, 2.3, { transom: true, sign: SG['147'] });
  door2(AX, -0.85, [-1, 0], 0, 1.0, 2.3, { transom: true, sign: SG['100'] });
  exitSign(-AX, 3.0, 1.45, [1, 0]);
  exitSign(AX, 3.0, 1.45, [-1, 0]);
  {
    // the elevator: steel doors in a tan marble surround (photo-hall-walnut-1), a call plate, the sign over it
    const ex = 5.44,
      n = [0, 1];
    onWall('marbleT', [ex - 0.84, HZ], [ex + 0.84, HZ], n, 0, 2.62, 0.05);
    onWall('steel', [ex - 0.53, HZ], [ex + 0.53, HZ], n, 0, 2.15, 0.06);
    onWall('bronze', [ex - 0.006, HZ], [ex + 0.006, HZ], n, 0, 2.15, 0.065);
    onWall('steel', [ex + 0.6, HZ], [ex + 0.72, HZ], n, 1.0, 1.25, 0.065);
    onWall('walnut', [ex - 0.34, HZ], [ex + 0.34, HZ], n, 2.72, 2.84, 0.02);
    cell('atlas', ex, 2.78, HZ + 0.022, 0.62, 0.097, [0, 0, 1], SG.ELEVATOR);
  }
  portrait(-10.2, 1.85, HZ, [0, 1], 0.62, 0.78, 0);
  portrait(-5.4, 1.85, HZ, [0, 1], 0.62, 0.78, 1);
  portrait(7.5, 1.85, HZ, [0, 1], 0.62, 0.78, 2);
  portrait(11.6, 1.85, HZ, [0, 1], 0.62, 0.78, 3);
  bench(-11.2, HZ, -9.2, HZ + 0.45);
  bench(10.6, HZ, 12.6, HZ + 0.45);
  for (const x of [-11, -8.2, -5.5, 5.5, 8.2, 11]) tube(x, -1.4, 0.6, 1.2);
  // the corridor's south edge over the stair wells: a plaster beam; the well openings off the rear hall: head beams
  for (const s of [-1, 1]) {
    bx('trim', Math.min(s * X, s * AX), CH - 0.3, 0.0, Math.max(s * X, s * AX), CH, AZ);
    col(s * X, 0.0, s * AX, AZ, CH - 0.3, CH, 'concrete', { noNav: true });
    bx(
      'trim',
      Math.min(s * (X - 0.15), s * (X + 0.15)),
      CH - 0.3,
      AZ,
      Math.max(s * (X - 0.15), s * (X + 0.15)),
      CH,
      SZ,
    );
    col(s * (X - 0.15), AZ, s * (X + 0.15), SZ, CH - 0.3, CH, 'concrete', { noNav: true });
  }
  yield;

  // =============================== stairs (W, E) ===============================
  for (const s of [-1, 1]) {
    const xa = s * ST0,
      xb = s * ST1,
      xe = s * AX,
      xw = s * X;
    K.stairs({
      x: xa,
      z: (PZ + SZ) / 2,
      dir: [s, 0],
      width: SZ - PZ,
      y0: 0,
      rise: F2,
      tread: (ST1 - ST0) / 20,
      maxStep: 0.18,
      rails: false,
      mat: 'marble',
      riserMat: 'marble',
      stringerMat: 'marbleD',
      surface: SURF,
    });
    // the solid walnut parapet (photo-stair-1): raking faces, a cap, panel stiles and a dark marble plinth on the corridor side
    const top = (x) => (Math.abs(x) - ST0) * RK + 0.95;
    qn(
      'walnut',
      [xa, 0, AZ],
      [xb, 0, AZ],
      [xb, F2 + 0.95, AZ],
      [xa, 0.95, AZ],
      [0, 0, -1],
      [
        [ST0, 0],
        [ST1, 0],
        [ST1, F2 + 0.95],
        [ST0, 0.95],
      ],
    );
    qn(
      'walnut',
      [xa, 0, PZ],
      [xb, F2, PZ],
      [xb, F2 + 0.95, PZ],
      [xa, 0.95, PZ],
      [0, 0, 1],
      [
        [ST0, 0],
        [ST1, F2],
        [ST1, F2 + 0.95],
        [ST0, 0.95],
      ],
    );
    qn(
      'walnut',
      [xb, 0, AZ],
      [xb, 0, PZ],
      [xb, F2, PZ],
      [xb, F2, AZ],
      [s, 0, 0],
      [
        [AZ, 0],
        [PZ, 0],
        [PZ, F2],
        [AZ, F2],
      ],
    );
    rake('walnut', xa - s * 0.04, xb, 0.95, F2 + 0.95, 0.07, AZ - 0.04, PZ + 0.04);
    onWall('marbleD', [xa, AZ], [xb, AZ], [0, -1], 0, 0.2, 0.03);
    for (let k = 1; k < 6; k++) {
      const x = s * (ST0 + (k * (ST1 - ST0)) / 6);
      onWall(
        'walnut',
        [x - 0.03, AZ],
        [x + 0.03, AZ],
        [0, -1],
        0.2,
        Math.min(CH - 0.32, top(x) - 0.12),
        0.02,
      );
    }
    if (!dry)
      for (let k = 1; k < 6; k++) {
        const x = s * (ST0 + (k * (ST1 - ST0)) / 6),
          yl = (Math.abs(x) - ST0) * RK + 0.18;
        bx('walnut', x - 0.03, yl, PZ, x + 0.03, top(x) - 0.12, PZ + 0.018);
      }
    for (let k = 0; k < 6; k++) {
      const ua = ST0 + (k * (ST1 - ST0)) / 6,
        ub = ST0 + ((k + 1) * (ST1 - ST0)) / 6;
      col(s * ua, AZ, s * ub, PZ, 0, (ub - ST0) * RK + 1.0);
    }
    // newels: a square walnut post at the foot (photo), one at the landing
    for (const [nx, ny0, nh] of [
      [s * (ST0 + 0.12), 0, 1.2],
      [s * (ST1 + 0.12), F2, 1.12],
    ]) {
      bx('marbleD', nx - 0.18, ny0, AZ - 0.03, nx + 0.18, ny0 + 0.2, PZ + 0.03);
      bx('walnut', nx - 0.16, ny0 + 0.2, AZ - 0.01, nx + 0.16, ny0 + nh - 0.08, PZ + 0.01);
      bx('walnut', nx - 0.19, ny0 + nh - 0.08, AZ - 0.04, nx + 0.19, ny0 + nh, PZ + 0.04);
      col(nx - 0.19, AZ - 0.04, nx + 0.19, PZ + 0.04, ny0, ny0 + nh, 'wood');
    }
    // the landing at the corridor end (second-floor level), a nook under it, the walnut guard on its open edge
    K.slab({ x0: Math.min(xb, xe), z0: AZ, x1: Math.max(xb, xe), z1: SZ }, F2, {
      thick: F2 - CH,
      mat: 'tile',
      soffit: 'ceil',
      edge: 'trim',
      surface: SURF,
    });
    bx('walnut', Math.min(xb, xe), F2, AZ, Math.max(xb, xe), F2 + 0.95, PZ);
    rake('walnut', xb, xe, F2 + 0.95, F2 + 0.95, 0.07, AZ - 0.04, PZ + 0.04);
    col(xb, AZ, xe, PZ, F2, F2 + 1.05, 'wood', { noNav: true });
    door2(xe, (AZ + SZ) / 2 + 0.15, [-s, 0], F2, 1.0, 2.3, { hood: false });
    yield;
    // the well: walls (wainscot at the nook and the landing, a raking skirting and a wall rail along the flight), the
    // fascia over the corridor, a beamed ceiling (photo-stair-1) and a drum pendant
    wq('wall', [xw, SZ], [xe, SZ], [0, -1], 0, WC);
    wq('wall', [xe, AZ], [xe, SZ], [-s, 0], 0, WC);
    wq('wall', [xw, AZ], [xw, SZ], [s, 0], CH, WC);
    wq('wall', [xw, AZ], [xe, AZ], [0, 1], CH, WC);
    wains([xb, SZ], [xe, SZ], [0, -1], 0);
    wains([xb, SZ], [xe, SZ], [0, -1], F2);
    wains([xe, AZ], [xe, SZ], [-s, 0], 0);
    wains([xe, AZ], [xe, SZ], [-s, 0], F2, [cut((AZ + SZ) / 2 + 0.15, 1.0)]);
    qn(
      'marbleD',
      [xa, 0, SZ - 0.012],
      [xb, F2, SZ - 0.012],
      [xb, F2 + 0.2, SZ - 0.012],
      [xa, 0.2, SZ - 0.012],
      [0, 0, -1],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
    );
    if (!dry) {
      K.beam(
        B('walnut'),
        [s * (ST0 + 0.1), 0.9 + 0.1 * RK, SZ - 0.07],
        [s * (ST1 - 0.05), 0.9 + (ST1 - ST0 - 0.05) * RK, SZ - 0.07],
        0.06,
      );
      for (const t of [0.1, 0.5, 0.9]) {
        const x = ST0 + 0.1 + (ST1 - ST0 - 0.15) * t,
          y = 0.9 + (x - ST0) * RK;
        K.beam(B('bronze'), [s * x, y - 0.06, SZ - 0.005], [s * x, y - 0.03, SZ - 0.07], 0.025);
      }
    }
    for (const f of [
      { a: [xw, SZ], b: [xe, SZ], n: [0, -1] },
      { a: [xe, AZ], b: [xe, SZ], n: [-s, 0] },
      { a: [xw, AZ], b: [xw, SZ], n: [s, 0] },
      { a: [xw, AZ], b: [xe, AZ], n: [0, 1] },
    ])
      cornice(f.a, f.b, f.n, WC);
    // beamed ceiling (photo-stair-1): cross beams with a stepped soffit, a perimeter band, so the coffers read deep
    for (const x of [5.2, 6.65, 9.55, 11.0]) {
      bx('trim', s * x - 0.17, WC - 0.14, AZ, s * x + 0.17, WC, SZ);
      bx('ceil', s * x - 0.12, WC - 0.42, AZ, s * x + 0.12, WC - 0.14, SZ);
    }
    for (const [z0, z1] of [
      [AZ, AZ + 0.22],
      [SZ - 0.22, SZ],
    ])
      bx('ceil', Math.min(xw, xe), WC - 0.36, z0, Math.max(xw, xe), WC, z1);
    bx('ceil', Math.min(xe, xe - s * 0.22), WC - 0.36, AZ, Math.max(xe, xe - s * 0.22), WC, SZ);
    bx(
      'trim',
      s * 8.1 - 0.32,
      WC - 0.05,
      (AZ + SZ) / 2 - 0.32,
      s * 8.1 + 0.32,
      WC,
      (AZ + SZ) / 2 + 0.32,
    ); // the pendant's ceiling rose
    {
      const px = s * 8.1,
        pz = (AZ + SZ) / 2;
      if (!dry) K.beam(B('bronze'), [px, WC, pz], [px, 5.45, pz], 0.02);
      prism('bronze', px, pz, 0.42, 12, 5.4, 5.45);
      prism('shade', px, pz, 0.39, 12, 5.0, 5.4, { top: false });
      prism('bronze', px, pz, 0.42, 12, 4.96, 5.0, { top: false });
    }
    bench(Math.min(s * 10.2, s * 12.2), SZ - 0.45, Math.max(s * 10.2, s * 12.2), SZ);
    yield;
  }

  // =============================== rear hall ===============================
  // walnut panelling to a cove-lit ceiling (photo), tan marble pilasters round the glazed bridge doors, the restrooms
  for (const s of [-1, 1]) {
    bx(
      'ceil',
      Math.min(s * (X - 0.55), s * X),
      CH - 0.3,
      SZ,
      Math.max(s * (X - 0.55), s * X),
      CH,
      RZ,
    );
    ce(
      'tube',
      Math.min(s * (X - 0.85), s * (X - 0.6)),
      SZ + 0.1,
      Math.max(s * (X - 0.85), s * (X - 0.6)),
      RZ - 0.1,
      CH - 0.004,
    );
    bx(
      'trim',
      Math.min(s * (X - 0.6), s * (X - 0.55)),
      CH - 0.38,
      SZ,
      Math.max(s * (X - 0.6), s * (X - 0.55)),
      CH - 0.28,
      RZ,
    );
  }
  for (const s of [-1, 1]) {
    const xa = s * 0.98,
      xb = s * 1.42,
      n = [0, -1];
    onWall(
      'marbleD',
      [Math.min(xa, xb) - 0.02, RZ],
      [Math.max(xa, xb) + 0.02, RZ],
      n,
      0,
      0.2,
      0.09,
    );
    onWall('marbleT', [Math.min(xa, xb), RZ], [Math.max(xa, xb), RZ], n, 0.2, CH - 0.3, 0.07);
    col(xa, RZ - 0.09, xb, RZ, 0, CH, SURF);
  }
  door2(-2.59, RZ, [0, -1], 0, 0.98, 2.3, { glazed: true });
  door2(0, RZ, [0, -1], 0, 1.72, 2.3, { glazed: true, transom: true, sign: SG['ELLIOTT HALL'] });
  door2(2.55, RZ, [0, -1], 0, 0.9, 2.3, { glazed: true });
  door2(-X, 3.83, [1, 0], 0, 1.0, 2.3, { sign: SG.RESTROOMS });
  portrait(-X, 1.85, 6.5, [1, 0], 0.62, 0.78, 5);
  portrait(-X, 1.85, 8.1, [1, 0], 0.62, 0.78, 6);
  bench(-X, 5.6, -X + 0.45, 7.4);
  onWall('bronze', [X, 4.2], [X, 5.4], [-1, 0], 1.3, 1.95, 0.03);
  cell('atlas', X - 0.032, 1.625, 4.8, 1.12, 0.6, [-1, 0, 0], HV_ATLAS.plaque);
  // marble piers at the well openings
  for (const s of [-1, 1]) {
    bx(
      'marbleT',
      Math.min(s * (X - 0.2), s * X),
      0.2,
      SZ - 0.02,
      Math.max(s * (X - 0.2), s * X),
      CH - 0.3,
      SZ + 0.42,
    );
    bx(
      'marbleD',
      Math.min(s * (X - 0.22), s * X),
      0,
      SZ - 0.04,
      Math.max(s * (X - 0.22), s * X),
      0.2,
      SZ + 0.44,
    );
    col(s * (X - 0.22), SZ - 0.04, s * X, SZ + 0.44, 0, CH, SURF);
  }
  // the conference room partition (walnut both faces) with its doorway, the leaves swung into the room
  K.wallWithOpenings([3.8, RZ0], [3.8, RZ], {
    y1: CH,
    thick: 0.2,
    mat: 'walnut',
    revealMat: 'walnut',
    surface: 'wood',
    doors: [{ u0: 6.0 - RZ0, u1: 7.85 - RZ0, y1: 2.4 }],
  });
  panel([X, RZ0], [X, 6.0], [-1, 0], 0, CH - 0.3);
  panel([X, 7.85], [X, RZ], [-1, 0], 0, CH - 0.3);
  door2(X, 6.925, [-1, 0], 0, 1.85, 2.4, { sign: SG['CONFERENCE 119'] });
  for (const [z0, z1] of [
    [6.0, 6.05],
    [7.8, 7.85],
  ]) {
    bx('walnut', RX0, 0.01, z0, RX0 + 0.9, 2.38, z1);
    col(RX0, z0 - 0.01, RX0 + 0.9, z1 + 0.01, 0, 2.4);
  }
  yield;

  // =============================== conference room 119 ===============================
  // windows on the north wall: reveals, daylight, blinds (archive photos), walnut casings
  for (const wx of [8.985, 11.955]) {
    const x0 = wx - 0.675,
      x1 = wx + 0.675,
      zr = RZ + 0.45;
    qn('walnut', [x0, 0.6, RZ], [x0, 0.6, zr], [x0, 3.0, zr], [x0, 3.0, RZ], [1, 0, 0]);
    qn('walnut', [x1, 0.6, RZ], [x1, 0.6, zr], [x1, 3.0, zr], [x1, 3.0, RZ], [-1, 0, 0]);
    ce('walnut', x0, RZ, x1, zr, 3.0);
    fl('marble', x0, RZ, x1, zr, 0.6);
    qn('day', [x0, 0.6, zr], [x1, 0.6, zr], [x1, 3.0, zr], [x0, 3.0, zr], [0, 0, -1]);
    bx('bronze', wx - 0.02, 0.6, zr - 0.04, wx + 0.02, 3.0, zr);
    bx('bronze', x0, 1.85, zr - 0.04, x1, 1.89, zr);
    for (let k = 0; k < 12; k++) {
      const y = 2.92 - k * 0.11;
      bx('blind', x0 + 0.03, y - 0.012, RZ + 0.08 + (k % 2) * 0.004, x1 - 0.03, y, RZ + 0.14);
    }
    bx('blind', x0 + 0.02, 2.93, RZ + 0.06, x1 - 0.02, 3.0, RZ + 0.16);
    bx('blind', x0 + 0.03, 1.56, RZ + 0.07, x1 - 0.03, 1.6, RZ + 0.15);
    winTrim(wx, RZ, [0, -1], 1.35, 0.6, 3.0, 0.5);
  }
  // the long table, leather chairs, a credenza with John Purdue over it, a frieze of portraits, the Purdue flag
  {
    const tx0 = 6.2,
      tx1 = 11.8,
      tz0 = 5.37,
      tz1 = 6.87;
    bx('walnut', tx0, 0.72, tz0, tx1, 0.77, tz1);
    bx('walnut', tx0 + 0.1, 0.62, tz0 + 0.1, tx1 - 0.1, 0.72, tz1 - 0.1);
    for (const x of [tx0 + 0.9, tx1 - 0.9]) {
      bx('walnut', x - 0.2, 0.05, (tz0 + tz1) / 2 - 0.3, x + 0.2, 0.62, (tz0 + tz1) / 2 + 0.3);
      bx('walnut', x - 0.35, 0, tz0 + 0.2, x + 0.35, 0.06, tz1 - 0.2);
    }
    col(tx0, tz0, tx1, tz1, 0, 0.77);
    if (!dry) {
      for (let k = 0; k < 6; k++) {
        const x = 6.7 + k * 0.92;
        K.chair(x, tz0 - 0.38, { yaw: Math.PI, mat: 'leather', legMat: 'walnut', w: 0.52 });
        K.chair(x, tz1 + 0.38, { yaw: 0, mat: 'leather', legMat: 'walnut', w: 0.52 });
      }
      K.chair(tx0 - 0.38, (tz0 + tz1) / 2, {
        yaw: -Math.PI / 2,
        mat: 'leather',
        legMat: 'walnut',
        w: 0.56,
      });
      K.chair(tx1 + 0.38, (tz0 + tz1) / 2, {
        yaw: Math.PI / 2,
        mat: 'leather',
        legMat: 'walnut',
        w: 0.56,
      });
    }
    col(6.4, tz0 - 0.62, 11.6, tz0, 0, 0.95);
    col(6.4, tz1, 11.6, tz1 + 0.62, 0, 0.95);
    col(tx0 - 0.62, 5.8, tx0, 6.44, 0, 0.95);
    col(tx1, 5.8, tx1 + 0.62, 6.44, 0, 0.95);
  }
  bx('walnut', RX1 - 0.5, 0, 5.0, RX1, 0.85, 7.2);
  bx('marbleD', RX1 - 0.52, 0.85, 4.98, RX1, 0.88, 7.22);
  for (let k = 0; k < 3; k++)
    bx('walnut', RX1 - 0.505, 0.12, 5.06 + k * 0.72, RX1 - 0.5, 0.78, 5.06 + k * 0.72 + 0.66);
  col(RX1 - 0.52, 4.98, RX1, 7.22, 0, 0.88);
  portrait(RX1, 1.95, 6.1, [-1, 0], 0.92, 1.18, 8);
  [4.5, 5.2, 5.9, 6.6, 7.3, 8.0].forEach((x, i) => {
    portrait(x, 2.45, RZ0, [0, 1], 0.34, 0.42, i, false);
  });
  [12.2, 12.9, 13.6].forEach((x, i) => {
    portrait(x, 2.45, RZ0, [0, 1], 0.34, 0.42, [6, 7, 3][i], false);
  });
  flag(4.5, 8.55, 2, 1, 0);
  // bowl pendants (archive photos)
  for (const px of [7.6, 10.4]) {
    const pz = 6.12;
    if (!dry) K.beam(B('bronze'), [px, CH, pz], [px, 2.55, pz], 0.02);
    prism('bronze', px, pz, 0.09, 8, CH - 0.04, CH);
    prism('shade', px, pz, 0.34, 12, 2.42, 2.55, { top: false });
    prism('shade', px, pz, 0.24, 12, 2.32, 2.42, { top: false });
    prism('bronze', px, pz, 0.36, 12, 2.53, 2.57, { top: false });
    prism('gilt', px, pz, 0.04, 6, 2.27, 2.32, { top: false });
  }
  yield;

  // =============================== lights ===============================
  K.light(0, 2.6, -8.2, { intensity: 8, distance: 8, color: 0xffe6c4 });
  K.light(0, 2.9, -4.96, { intensity: 12, distance: 10, color: 0xfff2e2 });
  for (const s of [-1, 1])
    K.light(s * 8.2, 2.9, -1.4, { intensity: 11, distance: 11, color: 0xfff2e2 });
  for (const s of [-1, 1])
    K.light(s * 8.1, 4.9, (AZ + SZ) / 2, { intensity: 11, distance: 10, color: 0xffe6c4 });
  K.light(0, 2.9, 5.6, { intensity: 12, distance: 11, color: 0xffeedc });
  K.light(9.0, 2.6, 6.12, { intensity: 12, distance: 10, color: 0xffe2b8 });
  K.lightPool(0, -4.96, 2.4, { intensity: 0.1 });
  K.lightPool(0, 5.6, 2.6, { intensity: 0.08, sx: 1.2 });
  K.lightPool(9.0, 6.12, 2.6, { intensity: 0.1, sx: 1.6 });
  for (const s of [-1, 1]) K.lightPool(s * 8.2, -1.4, 2.2, { intensity: 0.07, sx: 1.6 });
}
